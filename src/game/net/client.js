// ===== Multiplayer client: a replica of the host's world =====
// Terrain arrives from the host; the local game simulates only its own player. Local actions (placing, breaking,
// using blocks, spawning items/arrows, attacking) run as usual for instant feedback and are forwarded to the host,
// which runs the world (block logic, redstone, mobs, items, furnaces) and streams the results back.
const NET_HOST_CMDS = new Set(['time', 'weather', 'gamerule', 'difficulty', 'summon', 'setworldspawn', 'setblock', 'fill', 'clone']);
const NetClient = {
  peer: null, hostName: null, out: {}, spawnQ: [], reqMap: new Map(), pendingBlocks: new Map(), pendingBE: new Map(),
  proxies: new Map(), plist: [], others: new Map(), beSeq: 0, beUnacked: new Set(), beLast: new Map(), lastHeld: null, lastArmor: null, n: 0,
  players() { return [...this.others.values()]; },
  send(h, bin) { if (this.peer && this.peer.open) this.peer.send(h, bin); },
  queue(kind, row) { (this.out[kind] || (this.out[kind] = [])).push(row); },
  reset() { this.out = {}; this.spawnQ = []; this.reqMap.clear(); this.pendingBlocks.clear(); this.pendingBE.clear(); this.proxies.clear(); this.others.clear(); this.beUnacked.clear(); this.beLast.clear(); this.plist = []; this.lastHeld = null; this.lastArmor = null; this.lastSpawn = undefined; this.n = 0; },
  // ---------- joining ----------
  async replyToInvite(code, onStatus) {
    const o = await NetCodec.decodeCode(code);
    if (o.k !== 'offer') throw new Error('That is a reply code. Paste the invite code from the host.');
    if (o.p !== NET_PROTOCOL || o.fp !== netFingerprint()) throw new Error('The host is using a different version of the game file. Both players need the same Blockcraft HTML file.');
    if (this.peer) this.peer.close('replaced');
    this.reset();
    const peer = this.peer = new NetPeer(o.r || null); this.hostName = o.h || 'Host';
    peer.onopen = () => { onStatus && onStatus('connected'); this.send({ t: 'hello', name: Net.cleanName(Net.defaultName()), fp: netFingerprint(), p: NET_PROTOCOL, key: Net.key(), vd: Math.min(12, Game.instance.settings.renderDistance) }); };
    peer.onmessage = (h, bin) => this.onMessage(h, bin);
    peer.onclose = (r) => this.lost(r);
    return peer.acceptOffer(o, { i: o.i, fp: netFingerprint() });
  },
  async welcome(h) {
    const g = Game.instance; if (Net.isClient || g.world) return; // only once
    if (!h.meta || typeof h.meta !== 'object' || Array.isArray(h.meta)) return;
    const meta = {}; for (const k of ['seed', 'genVersion', 'worldType', 'structures', 'spawn', 'rules', 'difficulty', 'dayTime', 'gameTime', 'weather', 'hardcore', 'portals', 'cheats', 'name']) if (netOwn(h.meta, k)) meta[k] = h.meta[k];
    meta.seed = String(meta.seed == null ? '0' : meta.seed).slice(0, 40); meta.name = typeof meta.name === 'string' ? meta.name.slice(0, 64) : undefined;
    if (!Array.isArray(meta.portals)) meta.portals = []; meta.portals = meta.portals.slice(0, 2000).filter(p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.z) && (p.dim === 0 || p.dim === 1 || p.dim === 2));
    if (!meta.spawn || !Number.isFinite(meta.spawn.x) || !Number.isFinite(meta.spawn.y) || !Number.isFinite(meta.spawn.z)) meta.spawn = { x: 0, y: 100, z: 0 };
    if (!meta.rules || typeof meta.rules !== 'object' || Array.isArray(meta.rules)) delete meta.rules;
    if (h.player && (typeof h.player !== 'object' || Array.isArray(h.player))) h.player = null;
    h.mode = ['survival', 'creative', 'adventure', 'spectator'].includes(h.mode) ? h.mode : 'survival'; h.meta = meta;
    Net.role = 'client'; Net.name = Net.cleanName(h.name);
    const m = Object.assign({}, h.meta, { id: 'mp:' + Date.now().toString(36), name: h.meta.name || (this.hostName + "'s world"), version: SAVE_VERSION, player: h.player || null, gameMode: h.mode || 'survival', created: Date.now(), cheats: !!h.meta.cheats });
    this.hostName = Net.cleanName(h.host);
    UI.closeAll();
    await UI.playWorld(m);
    if (!g.world) return;
    g.chat('Connected to ' + h.host + "'s world", '#ffff55');
  },
  async leave(reason) {
    const g = Game.instance;
    if (g.world && Net.isClient) { this.send({ t: 'pdata', p: g.playerData() }); this.send({ t: 'bye', r: 'Left the game' }); }
    const p = this.peer; this.peer = null; Net.role = null;
    if (p) setTimeout(() => p.close('left'), 400);
    if (g.world) await g.exitWorld();
    this.reset();
    UI.open('title');
  },
  lost(reason) {
    if (this.peer && !this.peer.closed) return;
    const was = Net.isClient; this.peer = null;
    if (!was) {
      if ((UI.screen === 'join' || UI.screen === 'joincode') && UI.data && reason !== 'cancelled' && reason !== 'replaced') { UI.data.err = 'Could not connect (' + reason + '). If either of you is on school, work or public Wi-Fi, set up a relay server (Relay button), then try again.'; UI.data.status = null; UI.data.reply = null; UI.data.busy = false; UI.mc(SCREENS[UI.screen], UI.data); }
      return;
    }
    Net.role = null; const g = Game.instance;
    const done = () => { this.reset(); UI.open('disconnected', { reason: this._byeReason || reason || 'Connection lost' }); this._byeReason = null; };
    if (g.world) g.exitWorld().then(done, done); else done();
  },
  // ---------- messages from the host ----------
  onMessage(h, bin) {
    const g = Game.instance;
    if (h.t === 'welcome') return this.welcome(h);
    if (h.t === 'bye') { this._byeReason = typeof h.r === 'string' ? h.r.slice(0, 200) : null; return; }
    if (!g.world || !Net.isClient) return;
    // the host runs the world, but a broken or modified host still must not be able to crash this game:
    // numbers are checked, item and effect names are looked up in the game's own tables, and sizes are capped
    const num = (v, lo, hi, d = 0) => netNum(v, lo, hi, d); const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
    Net.applying++;
    try {
      switch (h.t) {
        case 'chunk': this.chunk(h, bin); break;
        case 'blocks': if (Array.isArray(h.l)) for (const r of h.l.slice(0, 65536)) if (Array.isArray(r)) this.applyBlock(r); break;
        case 'be': this.applyBE(h); break;
        case 'beack': this.beUnacked.delete(h.s); break;
        case 'ents': this.ents(h); break;
        case 'time': {
          const w = g.world; const dt = num(h.dt, 0, 24000, w.dayTime); if (Math.abs(w.dayTime - dt) > 20) w.dayTime = dt; w.tickCount = num(h.gt, 0, 1e15, w.tickCount);
          if (h.we && typeof h.we === 'object') w.weather = { rain: !!h.we.rain, thunder: !!h.we.thunder, t: num(h.we.t, 0, 1e9) };
          if (h.ru && typeof h.ru === 'object' && !Array.isArray(h.ru)) w.rules = h.ru; if ([0, 1, 2, 3].includes(h.df)) w.difficulty = h.df; w.meta.cheats = !!h.ch;
          if (g.sleeping && w.dayTime < 12000) { g.sleeping = null; g.chat('Good morning!', '#ccc'); }
          break;
        }
        case 'flash': g.world.lightningFlash = 6; break;
        case 'chat': g.chat(str(h.x, 512), typeof h.c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(h.c) ? h.c : undefined); break;
        case 'plist': this.plist = Array.isArray(h.l) ? h.l.slice(0, 64).map(n => Net.cleanName(n)) : []; break;
        case 'hurt': { const p = g.player; const att = Number.isInteger(h.e) && h.e ? (this.proxies.get(h.e) || null) : null; const an = typeof h.an === 'string' && netOwn(MOB_TYPES, h.an) ? h.an : null; p.hurt(num(h.a, 0, 1e6), str(h.s, 40) || 'generic', !!h.b, att || (an ? { mobType: an, isMob: true, x: p.x, y: p.y, z: p.z } : null)); break; }
        case 'give': {
          const p = g.player; const st = g.validStack(h.s); if (!st) break; const left = p.give(Object.assign({}, st));
          if (left < st.count) { g.sound.play('pop', null, 0.2, 1.4 + Math.random() * 0.6); }
          if (left > 0) { Net.applying--; try { g.spawnItem(p.dim, p.x, p.y + 0.5, p.z, Object.assign({}, st, { count: left })); } finally { Net.applying++; } }
          break;
        }
        case 'xp': g.player.addXP(num(h.n, 0, 1e6) | 0); g.sound.play('orb', null, 0.1, 0.5 + Math.random()); break;
        case 'xpl': g.player.addXPLevels(num(h.n, -1e4, 1e4) | 0); break;
        case 'heal': g.player.heal(num(h.n, 0, 1e4)); break;
        case 'vel': { if (!Array.isArray(h.v)) break; const p = g.player; p.vx += num(h.v[0], -10, 10); p.vy += num(h.v[1], -10, 10); p.vz += num(h.v[2], -10, 10); break; }
        case 'tp': {
          const p = g.player; if (![h.x, h.y, h.z].every(v => Number.isFinite(v) && Math.abs(v) < 3e7)) break;
          if ((h.d === 0 || h.d === 1 || h.d === 2) && h.d !== p.dim) { g.changeDimension(h.d, false, [h.x, h.y, h.z]).catch(e => console.warn(e)); break; }
          p.x = h.x; p.y = h.y; p.z = h.z; p.px = p.x; p.py = p.y; p.pz = p.z; p.fallDistance = 0; break;
        }
        case 'gm': { if (['survival', 'creative', 'adventure', 'spectator'].includes(h.m) && g.player.gamemode !== h.m) { const p = g.player; p.gamemode = h.m; if (h.m === 'survival' || h.m === 'adventure') p.flying = false; if (h.m === 'spectator') p.flying = true; g.chat('Your game mode is ' + h.m + ' (set by the host).', '#aaa'); } break; }
        case 'eff': { if (!h.e || typeof h.e !== 'object') break; const p = g.player; for (const k of Object.keys(h.e).slice(0, 64)) { if (!netOwn(EFFECTS, k)) continue; const e = h.e[k]; if (!e || typeof e !== 'object') continue; const ne = { amp: num(e.amp, 0, 255) | 0, dur: num(e.dur, -1, 1e7) | 0 }; for (const f of Object.keys(e)) if (!(f in ne) && f !== '__proto__' && (typeof e[f] === 'number' || typeof e[f] === 'boolean')) ne[f] = e[f]; const cur = p.effects[k]; if (!cur || cur.amp < ne.amp || cur.dur < ne.dur) p.effects[k] = ne; } break; }
        case 'fire': g.player.fireTicks = Math.max(g.player.fireTicks, num(h.n, 0, 2000) | 0); break;
        case 'snd': { if (typeof h.n !== 'string' || h.n.length > 80) break; const pos = Array.isArray(h.p) && h.p.length === 3 && h.p.every(Number.isFinite) ? h.p : null; g.sound.play(h.n, pos, num(h.v, 0, 16, 1), num(h.pi, 0, 4, 1), str(h.c, 16) || undefined); break; }
        case 'fx': {
          if (!(h.d === 0 || h.d === 1 || h.d === 2) || ![h.x, h.y, h.z].every(Number.isFinite)) break;
          if (h.k === 'break' && Number.isInteger(h.v) && BLOCKS[h.v & ID_MASK]) g.particles.blockBreak(h.d, h.x, h.y, h.z, h.v);
          else if (h.k === 'explode') g.particles.colored(h.d, h.x, h.y, h.z, 0xcccccc, 40, num(h.p, 0, 10, 4), 0.25, 30, -0.003);
          break;
        }
      }
    } finally { Net.applying--; }
  },
  // chunk payload: palette names + present sections (Uint16 palette indices), deflated
  async chunk(h, bin) {
    const g = Game.instance; const w = g.world; const k = h.d + ':' + chunkKey(h.cx, h.cz);
    const id = this.reqMap.get(k); if (!id || !w.pending.has(id)) return;
    if (!bin || !Array.isArray(h.m) || h.m.length !== SECTIONS || !Array.isArray(h.pal) || h.pal.length > 4096 || !h.pal.every(n => typeof n === 'string' && n.length < 80) || (h.be && !Array.isArray(h.be))) return;
    const n = h.m.filter(Boolean).length;
    let raw; try { raw = await NetCodec.inflate(bin, n * 8192); } catch (e) { console.warn('chunk inflate', e); return; }
    if (raw.length !== n * 8192) return;
    if (g.world !== w || !w.pending.has(id)) return;
    let o = 0; const secs = h.m.map(f => { if (!f) return null; const s = new Uint16Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + 8192)); o += 8192; return s; });
    const be = (h.be || []).slice(0, 4096).filter(b => b && typeof b === 'object' && Number.isInteger(b.x) && Number.isInteger(b.y) && Number.isInteger(b.z) && typeof b.type === 'string' && (b.x >> 4) === h.cx && (b.z >> 4) === h.cz);
    let dec; try { dec = decodeChunk({ f: CHUNK_FORMAT, palette: h.pal, sections: secs, be, ents: [] }); } catch (e) { console.warn('bad chunk from host', e); return; } if (!dec) return;
    const p = w.pending.get(id); p.saved = dec;
    const send = dec.sections.map(s => s ? new Uint16Array(s) : null);
    w.dispatch({ type: 'light', id, seed: w.genKey, dim: h.d, cx: h.cx, cz: h.cz, sections: send }, send.filter(s => s).map(s => s.buffer));
  },
  applyBlock(r) {
    const g = Game.instance; const [d, x, y, z, v] = r; if (!(d === 0 || d === 1 || d === 2) || !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z) || !Number.isInteger(v) || v < 0 || v > 0xffff || !BLOCKS[v & ID_MASK]) return;
    const D = g.world.dims[d]; if (!D) return;
    const c = D.chunk(x >> 4, z >> 4);
    if (!c || !c.ready) { const k = d + ':' + chunkKey(x >> 4, z >> 4); if (D.requested.has(chunkKey(x >> 4, z >> 4))) { let q = this.pendingBlocks.get(k); if (!q) { if (this.pendingBlocks.size > 4096) return; this.pendingBlocks.set(k, q = []); } if (q.length < 65536) q.push([d, x, y, z, v]); } return; }
    D.setBlock(x, y, z, v, 1);
  },
  applyBE(h) {
    const g = Game.instance; if (!(h.d === 0 || h.d === 1 || h.d === 2) || !Number.isInteger(h.x) || !Number.isInteger(h.y) || !Number.isInteger(h.z) || !h.be || typeof h.be !== 'object' || Array.isArray(h.be) || typeof h.be.type !== 'string') return;
    const D = g.world.dims[h.d]; if (!D) return;
    const c = D.chunk(h.x >> 4, h.z >> 4);
    if (!c || !c.ready) { const k = h.d + ':' + chunkKey(h.x >> 4, h.z >> 4); if (!D.requested.has(chunkKey(h.x >> 4, h.z >> 4))) return; let q = this.pendingBE.get(k); if (!q) { if (this.pendingBE.size > 4096) return; this.pendingBE.set(k, q = []); } if (q.length < 4096) q.push(h); return; }
    if (h.be.type === 'none') { c.blockEntities.delete(h.x + ',' + h.y + ',' + h.z); this.beLast.delete(h.d + ':' + h.x + ',' + h.y + ',' + h.z); if (UI.screen && UI.data && UI.data.be && UI.data.be.x === h.x && UI.data.be.y === h.y && UI.data.be.z === h.z) UI.close(); return; }
    if (Array.isArray(h.be.items)) h.be.items = h.be.items.slice(0, 64).map(s => s ? g.validStack(s) : null);
    const key = h.d + ':' + h.x + ',' + h.y + ',' + h.z; const cur = D.getBE(h.x, h.y, h.z);
    const editing = UI.data && UI.data.be === cur && cur && this.beUnacked.size;
    if (cur && cur.type === h.be.type) {
      for (const f of Object.keys(h.be)) { if (f === '__proto__' || f === 'constructor') continue; if (f === 'items') { if (editing) continue; if (!Array.isArray(h.be.items)) continue; if (!Array.isArray(cur.items)) cur.items = []; cur.items.length = h.be.items.length; for (let i = 0; i < h.be.items.length; i++) cur.items[i] = h.be.items[i]; } else cur[f] = h.be[f]; }
    } else { const o = {}; for (const f of Object.keys(h.be)) if (f !== '__proto__' && f !== 'constructor') o[f] = h.be[f]; o.x = h.x; o.y = h.y; o.z = h.z; D.setBE(h.x, h.y, h.z, o); }
    this.beLast.set(key, JSON.stringify(D.getBE(h.x, h.y, h.z)));
    if (UI.screen && UI.data && UI.data.be && UI.data.be === D.getBE(h.x, h.y, h.z)) UI.refresh();
  },
  sendBE(d, x, y, z, be) { const s = ++this.beSeq; this.beUnacked.add(s); this.beLast.set(d + ':' + x + ',' + y + ',' + z, JSON.stringify(be)); this.send({ t: 'be', d, x, y, z, be, s }); },
  // ---------- entities from the host ----------
  ents(h) {
    const g = Game.instance; const me = g.player;
    if (!Array.isArray(h.f) || !Array.isArray(h.u) || !Array.isArray(h.r) || !Array.isArray(h.pl)) return;
    h.f = h.f.slice(0, 2048); h.u = h.u.slice(0, 8192); h.pl = h.pl.slice(0, 64);
    for (const it of h.f) {
      if (!it || !Number.isInteger(it.i) || typeof it.c !== 'string') continue;
      if (!this.proxies.has(it.i) && this.proxies.size >= 8192) continue;
      const old = this.proxies.get(it.i);
      const e = netRebuild(g, it.c, it.f); if (!e) continue;
      e.netId = it.i; e.netProxy = true; e.tick = NetClient.proxyTick; e.hurt = NetClient.proxyHurt; e._t = [e.x, e.y, e.z];
      if (old) { e.x = old.x; e.y = old.y; e.z = old.z; e.px = old.px; e.py = old.py; e.pz = old.pz; e.limbSwing = old.limbSwing; e.prevLimb = old.prevLimb; e.age = old.age; e.bobOffset = old.bobOffset ?? e.bobOffset; old.removed = true; }
      this.proxies.set(it.i, e); g.entities.push(e);
    }
    for (const u of h.u) {
      if (!Array.isArray(u) || u.length < 13) continue; const e = this.proxies.get(u[0]); if (!e) continue;
      for (let i = 1; i <= 12; i++) if (!Number.isFinite(u[i])) u[i] = i === 9 || i === 10 ? -1 : 0;
      e._t = [u[1], u[2], u[3]]; e.yaw = u[4]; if (e.isMob) { e._by = u[5]; e.headYaw = u[6]; e.headPitch = u[7]; } else e.pitch = u[7];
      if (u[8] > e.hurtTime) e.hurtTime = u[8];
      if (u[9] >= 0) { if (!e.dead) { e.dead = true; e.deathTime = u[9]; } } else e.dead = false;
      if (u[10] !== -1) e.fuse = u[10]; e.fireTicks = u[11] ? 2 : 0;
      if (e.type === 'item' && u[12]) e.stack.count = u[12]; if (e.type === 'xp' && u[12]) e.value = u[12];
    }
    for (const id of h.r) { const e = this.proxies.get(id); if (e) { e.removed = true; this.proxies.delete(id); } }
    // other players
    const seen = new Set();
    for (const p of h.pl) {
      if (!p || typeof p !== 'object' || (typeof p.id !== 'string' && !Number.isInteger(p.id)) || ![p.x, p.y, p.z, p.yw, p.pt].every(Number.isFinite)) continue;
      p.n = Net.cleanName(p.n); p.hd = typeof p.hd === 'string' && netOwn(ITEMS, p.hd) ? p.hd : null; p.ar = Array.isArray(p.ar) ? p.ar.slice(0, 4).map(a => typeof a === 'string' && netOwn(ITEMS, a) ? a : null) : null;
      seen.add(p.id); let o = this.others.get(p.id);
      if (!o) { o = { id: p.id, name: p.n, x: p.x, y: p.y, z: p.z, px: p.x, py: p.y, pz: p.z, yaw: p.yw, pyaw: p.yw, pitch: p.pt, walkDist: 0, swingT: 0, dim: h.d }; this.others.set(p.id, o); }
      o._t = [p.x, p.y, p.z, p.yw, p.pt]; o.name = p.n; o.sneaking = p.sn; o.dead = p.dd; o.hurtTime = p.ht; o.held = p.hd; o.armorIds = p.ar; o.dim = h.d; o.spectator = p.sp; o.sleeping = p.sl;
      if (p.sw > 0 && o.swingT <= 0) o.swingT = 6;
    }
    for (const id of [...this.others.keys()]) if (!seen.has(id)) this.others.delete(id);
  },
  proxyTick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.bodyYaw !== undefined ? this.bodyYaw : this.yaw; this.prevLimb = this.limbSwing || 0; this.age = (this.age || 0) + 1;
    const t = this._t; if (t) { this.x += (t[0] - this.x) * 0.5; this.y += (t[1] - this.y) * 0.5; this.z += (t[2] - this.z) * 0.5; }
    if (this.isMob) {
      const dist = Math.hypot(this.x - this.px, this.z - this.pz);
      this.limbAmount = (this.limbAmount || 0) + (Math.min(1, dist * 4) - (this.limbAmount || 0)) * 0.4; this.limbSwing = (this.limbSwing || 0) + this.limbAmount;
      if (this._by !== undefined) { let dy = this._by - this.bodyYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; this.bodyYaw += dy * 0.5; }
      if (this.dead) this.deathTime = Math.min(19, (this.deathTime || 0) + 1);
    }
    if (this.hurtTime > 0) this.hurtTime--;
    if (this.type === 'item' && this.pickupDelay > 0) this.pickupDelay--;
  },
  proxyHurt(amount, attacker, kind) {
    if (this.dead) return false;
    NetClient.hurtLog.push({ amount, kind }); this.hurtTime = 10;
    if (this.isMob) Game.instance.sound.at(this.T.sounds + '_hurt', this.x, this.y, this.z, 0.8);
    return true;
  },
  hurtLog: [],
  tickOthers() {
    for (const o of this.others.values()) {
      o.px = o.x; o.py = o.y; o.pz = o.z; o.pyaw = o.yaw;
      const t = o._t; if (!t) continue;
      o.x += (t[0] - o.x) * 0.5; o.y += (t[1] - o.y) * 0.5; o.z += (t[2] - o.z) * 0.5;
      let dy = t[3] - o.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; o.yaw += dy * 0.5; o.pitch = t[4];
      o.walkDist += Math.min(1, Math.hypot(o.x - o.px, o.z - o.pz)) * 0.6;
      if (o.swingT > 0) o.swingT--;
    }
  },
  // ---------- per tick: local player -> host ----------
  afterTick() {
    const g = Game.instance; if (!g.world || !this.peer) return;
    this.n++;
    const p = g.player;
    const held = p.heldStack(); const hk = held ? JSON.stringify(held) : '';
    const ak = JSON.stringify(p.armor);
    const pos = { t: 'pos', x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: +p.z.toFixed(4), yw: +p.yaw.toFixed(4), pt: +p.pitch.toFixed(4), d: p.dim, sn: p.sneaking ? 1 : 0, dd: p.dead ? 1 : 0, gm: p.gamemode, hp: p.health, ht: p.hurtTime, sl: g.sleeping ? 1 : 0, og: p.onGround ? 1 : 0 };
    if (g.hand.swingT === 6) pos.sw = 1;
    if (hk !== this.lastHeld) { pos.hd = held || 0; this.lastHeld = hk; }
    if (ak !== this.lastArmor) { pos.ar = p.armor; this.lastArmor = ak; }
    if (this.n % 10 === 1) { let empty = 0; const part = {}; for (const s of p.inv) { if (!s) empty++; else { const m = itemMaxStack(s.id); if (s.count < m) part[s.id] = (part[s.id] || 0) + m - s.count; } } pos.rm = { empty, part }; pos.vd = Math.min(12, g.settings.renderDistance); }
    // the position goes first: the host checks block edits and new entities against where the player is now
    this.send(pos);
    // entities created by local actions (dropped items, arrows, thrown items, TNT, spawn eggs) are created by the host
    if (this.spawnQ.length) { for (const e of this.spawnQ) this.send({ t: 'spawn', c: e.constructor.name, f: netPlain(e) }); this.spawnQ = []; }
    for (const k in this.out) if (this.out[k].length) { this.send({ t: k, l: this.out[k] }); }
    this.out = {};
    // a new bed or respawn anchor is reported right away (the host accepts it only while the player is near it)
    const spk = JSON.stringify(p.spawn || null); if (spk !== this.lastSpawn) { this.lastSpawn = spk; if (this.n > 1) this.send({ t: 'pdata', p: g.playerData() }); }
    if (this.n % 100 === 50) this.send({ t: 'pdata', p: g.playerData() });
    // container edits
    if (UI.data && UI.data.be && this.n % 4 === 0) this.checkContainer();
    if (g.sleeping) g.sleeping.t = Math.min(g.sleeping.t, 98);
  },
  checkContainer() {
    const be = UI.data.be; const g = Game.instance; const d = g.player.dim;
    const key = d + ':' + be.x + ',' + be.y + ',' + be.z; const js = JSON.stringify(be);
    if (this.beLast.get(key) !== js) this.sendBE(d, be.x, be.y, be.z, be);
  },
  // block writes from the local player's actions: applied right away without block logic, and sent to the host
  setBlock(dim, orig, x, y, z, v, flags) {
    if (Net.applying) return orig.call(dim, x, y, z, v, (flags || 0) | 1);
    const r = orig.call(dim, x, y, z, v, (flags || 0) | 1);
    if (r) this.queue('set', [dim.id, x, y, z, v, flags || 0]);
    return r;
  },
};

// ---------- engine hooks for joined players ----------
(function () {
  const G = Game.prototype;
  // terrain comes from the host
  const rq = World.prototype.requestChunk;
  World.prototype.requestChunk = function (dim, cx, cz) {
    if (!Net.isClient) return rq.call(this, dim, cx, cz);
    const key = chunkKey(cx, cz); if (dim.requested.has(key)) return;
    dim.requested.add(key);
    const id = ++this.reqId; this.pending.set(id, { dim: dim.id, cx, cz, net: true });
    NetClient.reqMap.set(dim.id + ':' + key, id); NetClient.queue('creq', [dim.id, cx, cz]);
  };
  // requests in flight are not counted against the generator limit (the host paces chunk sending)
  const outstanding = World.prototype.outstanding;
  World.prototype.outstanding = function () { if (!Net.isClient) return outstanding.call(this); let n = 0; for (const p of this.pending.values()) if (!p.net || p.saved) n++; return Math.min(n, 2); };
  const us = World.prototype.updateStreaming;
  World.prototype.updateStreaming = function (dim, px, pz, rd) {
    if (!Net.isClient) return us.call(this, dim, px, pz, rd);
    const before = new Set(dim.requested);
    us.call(this, dim, px, pz, rd);
    const drop = [];
    for (const key of before) if (!dim.requested.has(key)) { drop.push([dim.id, keyCX(key), keyCZ(key)]); const k = dim.id + ':' + key; NetClient.reqMap.delete(k); NetClient.pendingBlocks.delete(k); NetClient.pendingBE.delete(k); }
    if (drop.length) NetClient.send({ t: 'cdrop', l: drop });
  };
  const integrate = World.prototype.integrate;
  World.prototype.integrate = function (ms) {
    const r = integrate.call(this, ms);
    if (Net.isClient && (NetClient.pendingBlocks.size || NetClient.pendingBE.size)) {
      Net.applying++;
      try {
        for (const [k, q] of NetClient.pendingBlocks) { const [d, key] = k.split(':'); const D = this.dims[+d]; const c = D && D.chunks.get(+key); if (c && c.ready) { NetClient.pendingBlocks.delete(k); for (const row of q) D.setBlock(row[1], row[2], row[3], row[4], 1); } }
        for (const [k, q] of NetClient.pendingBE) { const [d, key] = k.split(':'); const D = this.dims[+d]; const c = D && D.chunks.get(+key); if (c && c.ready) { NetClient.pendingBE.delete(k); for (const h of q) NetClient.applyBE(h); } }
      } finally { Net.applying--; }
    }
    return r;
  };
  // the host runs the world: a joined player's copy only keeps time moving between updates
  const wt = World.prototype.tick;
  World.prototype.tick = function (dim) {
    if (!Net.isClient) return wt.call(this, dim);
    this.tickCount++; if (this.rules.advance_time) this.dayTime = (this.dayTime + 1) % 24000;
    const w = this.weather; this.rainLevel = clamp(this.rainLevel + (w.rain ? 0.01 : -0.01), 0, 1); this.thunderLevel = clamp(this.thunderLevel + (w.rain && w.thunder ? 0.01 : -0.01), 0, 1);
    if (this.lightningFlash > 0) this.lightningFlash--;
  };
  const ms = MobSpawner.prototype.tick; MobSpawner.prototype.tick = function () { if (Net.isClient) return; return ms.call(this); };
  const mi = MobSpawner.prototype.initialSpawn; MobSpawner.prototype.initialSpawn = function (d, c) { if (Net.isClient) return; return mi.call(this, d, c); };
  const pu = G.pickupItems; G.pickupItems = function () { if (Net.isClient) return; return pu.call(this); };
  const cp = G.checkPlates; G.checkPlates = function () { if (!Net.isClient) return cp.call(this); const es = this.entities; this.entities = []; try { cp.call(this); } finally { this.entities = es; } };
  // entities: joined players never simulate the world's entities; their own new entities go to the host
  const add = G.addEntity;
  G.addEntity = function (e) {
    if (!Net.isClient || e.netProxy || Net.applying) return add.call(this, e);
    if (!Net.suppressSpawns) NetClient.spawnQ.push(e);
    return e;
  };
  const tick = G.tick;
  G.tick = function () {
    tick.call(this);
    if (Net.isClient) { NetClient.tickOthers(); NetClient.afterTick(); }
  };
  // attacking: damage and knockback are computed locally, the host applies them to the real mob
  const attack = G.attack;
  G.attack = function (e) {
    if (!Net.isClient || !e.netProxy) return attack.call(this, e);
    const v0 = [e.vx || 0, e.vy || 0, e.vz || 0], f0 = e.fireTicks || 0; NetClient.hurtLog = [];
    const r = attack.call(this, e);
    const h = NetClient.hurtLog[0];
    if (h) NetClient.send({ t: 'attack', e: e.netId, dmg: h.amount, kb: [(e.vx || 0) - v0[0], (e.vy || 0) - v0[1], (e.vz || 0) - v0[2]], fire: (e.fireTicks || 0) > f0 ? e.fireTicks : 0 });
    e.vx = v0[0]; e.vy = v0[1]; e.vz = v0[2]; NetClient.hurtLog = [];
    return r;
  };
  // using items on mobs (breeding, shearing, milking): predicted locally for the inventory, performed by the host
  const ie = G.interactEntity;
  G.interactEntity = function (e, stack) {
    if (!Net.isClient || !e.netProxy) return ie.call(this, e, stack);
    if (e.isVehicle) { this.chat('Riding boats and minecarts is only available to the host in multiplayer.', '#aaa'); return true; }
    const copy = stack ? JSON.parse(JSON.stringify(stack)) : null;
    Net.suppressSpawns++; let r; try { r = ie.call(this, e, stack); } finally { Net.suppressSpawns--; }
    if (r) NetClient.send({ t: 'useEnt', e: e.netId, s: copy });
    return r;
  };
  // commands that change the world run on the host; the rest (give, gamemode, tp, effect...) run locally
  const run = Commands.run;
  Commands.run = function (g, input) {
    if (Net.isClient && !Net.applying) {
      const name = String(input).trim().split(/\s+/)[0].replace(/^minecraft:/, '');
      if (NET_HOST_CMDS.has(name) || (name === 'kill' && /@e|@a|@r|@n/.test(input))) {
        if (g.world && g.world.meta.cheats === false && !NOCHEAT_CMDS.has(name)) return run.call(this, g, input);
        NetClient.send({ t: 'cmd', x: String(input) }); return true;
      }
    }
    return run.call(this, g, input);
  };
  // the player's own death message reaches everyone
  const opd = G.onPlayerDeath;
  G.onPlayerDeath = function (source, attacker, silent) {
    if (Net.active && !silent && this.world.rules.show_death_messages) { const m = this.deathMessage(source, attacker); if (Net.isClient) NetClient.send({ t: 'sys', x: m }); else NetHost.broadcast({ t: 'chat', x: m }); }
    return opd.call(this, source, attacker, silent);
  };
  // portals built by joined players are remembered by the host
  const pap = G.placeAtPortal;
  G.placeAtPortal = function (dimId, tx, tz) { const n = this.world.portals.length; const r = pap.call(this, dimId, tx, tz); if (Net.isClient && this.world.portals.length > n) NetClient.send({ t: 'portal', p: this.world.portals[this.world.portals.length - 1] }); return r; };
  // nothing of a joined world is written to this browser's storage
  const mp = (id) => typeof id === 'string' && id.startsWith('mp:');
  const S = Storage.prototype;
  const sc = S.saveChunks; S.saveChunks = function (wid, d, list) { if (mp(wid)) return Promise.resolve(); return sc.call(this, wid, d, list); };
  const lc = S.loadChunk; S.loadChunk = function (wid, d, cx, cz) { if (mp(wid)) return Promise.resolve(null); return lc.call(this, wid, d, cx, cz); };
  const sa = S.saveAll; S.saveAll = function (meta, batches) { if (meta && mp(meta.id)) return Promise.resolve(); return sa.call(this, meta, batches); };
  const pw = S.putWorld; S.putWorld = function (meta) { if (meta && mp(meta.id)) return Promise.resolve(); return pw.call(this, meta); };
  // the local player object, even while the host simulates a mob near a joined player
  const sw = G.startWorld;
  G.startWorld = async function (meta) { const r = await sw.call(this, meta); this.localPlayer = this.player; return r; };
  const ew = G.exitWorld;
  G.exitWorld = async function () {
    if (Net.isHost) NetHost.stop('Server closed');
    const r = await ew.call(this); this.localPlayer = null; return r;
  };
})();
