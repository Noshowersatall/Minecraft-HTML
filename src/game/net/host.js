// ===== Multiplayer host: the local world is authoritative; joined players are simulated as NetPlayer proxies =====
// A proxy is a Player object the world's AI, explosions, pressure plates and item pickup can see. Damage, items, XP,
// knockback and teleports aimed at it are forwarded to the player who owns it; that player's game applies them.
class NetPlayer extends Player {
  constructor(game, client, dim, x, y, z) {
    super(game, dim, x, y, z);
    this.isPlayer = true; this.isNetPlayer = true; this.client = client; this.name = client.name;
    this.walkDist = 0; this.swingT = 0; this.sleepingNet = false; this.room = { empty: 36, part: {} };
    this.net = { x, y, z };
  }
  hurt(amount, source, bypassArmor, attacker) {
    if (this.dead || this.creative || this.spectator || NetHost.replaying) return false;
    NetHost.send(this.client, { t: 'hurt', a: amount, s: source || 'generic', b: !!bypassArmor, e: attacker && attacker.eid ? attacker.eid : 0, an: attacker && attacker.mobType ? attacker.mobType : attacker && attacker.name ? attacker.name : null });
    return true;
  }
  give(stack) {
    if (NetHost.replaying || !stack) return 0;
    NetHost.send(this.client, { t: 'give', s: stack }); return 0;
  }
  addXP(n) { if (!NetHost.replaying && n > 0) NetHost.send(this.client, { t: 'xp', n }); }
  addXPLevels(n) { if (!NetHost.replaying) NetHost.send(this.client, { t: 'xpl', n }); }
  heal(n) { if (!NetHost.replaying) NetHost.send(this.client, { t: 'heal', n }); }
  addExhaustion() { }
  tick() { }
  // can this proxy take the stack (from the client's last reported free space)?
  canTake(st) { return this.room.empty > 0 || (this.room.part[st.id] || 0) > 0; }
}
const NetHost = {
  clients: new Map(), invites: new Map(), seq: 0, tickN: 0, replaying: false, from: null,
  lan: { mode: 'survival', cheats: false },
  list() { return [...this.clients.values()].filter(c => c.proxy).map(c => c.proxy); },
  proxiesIn(dimId) { return this.list().filter(q => q.dim === dimId); },
  send(c, h, bin) { if (c && c.peer && c.peer.open) c.peer.send(h, bin); },
  broadcast(h, except) { for (const c of this.clients.values()) if (c !== except && c.ready) this.send(c, h); },
  // ---------- opening the world ----------
  start(opts) {
    const g = Game.instance;
    Net.role = 'host'; Net.name = Net.cleanName(Net.defaultName());
    this.lan = { mode: opts.mode || 'survival', cheats: !!opts.cheats, password: String(opts.password || ''), max: clamp((opts.max | 0) || 8, 1, 32) };
    g.chat('Local game hosted. Friends join from Multiplayer by typing your server name (Game Menu > Your Server).');
  },
  stop(reason) {
    for (const c of this.clients.values()) { this.send(c, { t: 'bye', r: reason || 'Server closed' }); this.savePlayer(c); const p = c.peer; setTimeout(() => p.close('Server closed'), 300); }
    for (const inv of this.invites.values()) inv.peer.close('cancelled');
    this.clients.clear(); this.invites.clear();
    if (Net.role === 'host') Net.role = null;
  },
  async createInvite() {
    const id = 'i' + (++this.seq) + Math.random().toString(36).slice(2, 6);
    const peer = new NetPeer(); const inv = { id, peer, created: Date.now() }; this.invites.set(id, inv);
    peer.onopen = () => this.onPeerOpen(inv);
    peer.onclose = (r) => {
      this.invites.delete(id);
      if (r !== 'cancelled' && UI.screen === 'invitecode' && UI.data && UI.data.inv === inv) { UI.data.err = 'Could not connect (' + r + '). Make sure you are on the same network (or both online) and try a new invite code.'; UI.data.status = null; UI.data.inv = null; UI.data.fresh = true; UI.mc(SCREENS.invitecode, UI.data); }
    };
    const relay = NetRelay.forInvite(); // the joining player connects through the same relay
    inv.code = await peer.makeOffer(Object.assign({ i: id, h: Net.name, fp: netFingerprint() }, relay ? { r: relay } : {}));
    this.lastInvite = inv;
    return inv;
  },
  async acceptReply(code) {
    const a = await NetCodec.decodeCode(code);
    if (a.k !== 'answer') throw new Error('That is an invite code. Paste the reply code your friend sends back.');
    const inv = this.invites.get(a.i); if (!inv) throw new Error('This reply belongs to a different or expired invite. Create a new invite.');
    if (a.fp !== netFingerprint()) throw new Error('Your friend is using a different version of the game file.');
    await inv.peer.acceptAnswer(a); return inv;
  },
  onPeerOpen(inv) {
    this.invites.delete(inv.id);
    const c = { id: inv.id, peer: inv.peer, name: null, proxy: null, ready: false, want: new Map(), sent: new Set(), known: new Map(), blocks: [], beSeen: new Map(), lastPos: 0, rl: {}, strikes: 0, mode: this.lan.mode };
    // joined players send small messages; a packet over 2 MB, or more than 3 MB / 400 packets a second, disconnects them
    c.peer.limit({ maxPacket: 2 << 20, bps: 3 << 20, mps: 400 });
    c.helloTimer = setTimeout(() => { if (!c.ready && !c.peer.closed) c.peer.close('No hello'); }, 15000);
    this.clients.set(c.id, c);
    c.peer.onmessage = (h, bin) => this.onMessage(c, h, bin);
    c.peer.onclose = (r) => this.drop(c, r);
    UI.netChanged && UI.netChanged();
  },
  drop(c, reason) {
    if (!this.clients.has(c.id)) return;
    this.clients.delete(c.id); this.savePlayer(c);
    if (c.proxy) { c.proxy.dead = true; c.proxy.removed = true; } // mobs stop targeting the player who left
    const g = Game.instance;
    clearTimeout(c.helloTimer);
    if (c.name && c.ready && g.world && !c.kicked) { const m = c.name + ' left the game'; g.chat(m, '#ffff55'); this.broadcast({ t: 'chat', x: m, c: '#ffff55' }); }
    else if (c.kicked && c.name && g.world) this.broadcast({ t: 'chat', x: c.name + ' was kicked from the game', c: '#ffff55' });
    this.sendPlayerList(); UI.netChanged && UI.netChanged();
  },
  // the saved record keeps the client's inventory and stats, but the position, dimension and game mode the host saw
  savePlayer(c) {
    const g = Game.instance; if (!c.name || !c.ready || !g.world) return; const m = g.world.meta; m.players = m.players || {};
    const q = c.proxy; const base = c.pdata && typeof c.pdata === 'object' ? c.pdata : {};
    m.players[c.name] = Object.assign({}, base, q ? { x: q.x, y: q.y, z: q.z, dim: q.dim } : {}, { gamemode: c.mode, hostMode: c.mode, spawnOK: c.spawnOK || null });
  },
  // ---------- abuse limits ----------
  // A joined player's game could be modified, so nothing it sends is trusted: every message is rate limited, and every
  // number, name and position is checked before the world uses it. Breaking the rules costs "strikes"; strikes fade
  // over time, and a player who collects too many is kicked. Rejected block edits are answered with the real blocks, so a
  // client whose prediction was refused (or that lagged) sees the true world again.
  //            [per second, burst]  (for set/sched/creq/cdrop the count is rows, not messages)
  RATES: { pos: [40, 100], set: [3000, 8000], sched: [2000, 4000], be: [30, 60], spawn: [30, 60], attack: [25, 50], useEnt: [20, 40], cmd: [4, 10], chat: [2, 8], sys: [1, 4], pdata: [1, 4], explode: [3, 6], portal: [2, 6], creq: [2000, 4000], cdrop: [4000, 8000], bye: [1, 2] },
  MAX_STRIKES: 300,
  allow(c, kind, n = 1) {
    const R = this.RATES[kind]; if (!R) return false; const now = performance.now();
    const b = c.rl[kind] || (c.rl[kind] = { v: R[1], t: now }); b.v = Math.min(R[1], b.v + (now - b.t) / 1000 * R[0]); b.t = now;
    if (b.v < n) { this.strike(c, 'flooding (' + kind + ')', 2); return false; }
    b.v -= n; return true;
  },
  strike(c, why, w = 1) {
    const now = performance.now(); c.strikes = Math.max(0, (c.strikes || 0) - (now - (c.strikeT || now)) / 1000 * 10) + w; c.strikeT = now;
    if (!c.warned || now - c.warned > 10000) { c.warned = now; console.warn('net: ' + (c.name || 'a joining player') + ': ' + why); }
    if (c.strikes > this.MAX_STRIKES) this.kick(c, 'Kicked by the server: ' + why);
  },
  kick(c, reason) {
    if (c.kicked) return; c.kicked = true; this.send(c, { t: 'bye', r: reason }); c.kickReason = reason;
    const p = c.peer; setTimeout(() => p.close(reason), 300);
    const g = Game.instance; if (g.world && c.name) g.chat(c.name + ' was kicked (' + reason.replace(/^Kicked[^:]*: /, '') + ')', '#ffff55');
  },
  MODES: ['survival', 'creative', 'adventure', 'spectator'],
  // blocks a survival or adventure player cannot have
  NO_SURVIVAL: new Set(['bedrock', 'budding_amethyst', 'end_portal_frame', 'spawner', 'end_gateway', 'barrier', 'command_block', 'structure_block', 'jigsaw', 'light', 'reinforced_deepslate']),
  // mobs a player's own actions create without a spawn egg (golems built from blocks, silverfish from infested blocks)
  FREE_MOBS: new Set(['iron_golem', 'snow_golem', 'silverfish', 'armor_stand']),
  fin(v) { return typeof v === 'number' && Number.isFinite(v); },
  int(v, lo, hi) { return Number.isInteger(v) && v >= lo && v <= hi; },
  okBlock(v) { return Number.isInteger(v) && v >= 0 && v <= 0xffff && !!BLOCKS[v & ID_MASK]; },
  okY(y) { return Number.isInteger(y) && y >= WORLD_MIN_Y && y <= WORLD_MAX_Y; },
  okXZ(v) { return Number.isInteger(v) && Math.abs(v) <= 30000000; },
  near(q, x, y, z, R, RY) { return Math.abs(x + 0.5 - q.x) <= R && Math.abs(z + 0.5 - q.z) <= R && Math.abs(y + 0.5 - (q.y + 1.62)) <= (RY || R); },
  sentChunk(c, d, x, z) { return c.sent.has(d + ':' + chunkKey(x >> 4, z >> 4)); },
  cheats() { return !!this.lan.cheats; },
  str(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, '').slice(0, max) : ''; },
  plainSize(v, max) { try { const s = JSON.stringify(v); return s !== undefined && s.length <= max; } catch (e) { return false; } },
  // a portal block within reach (for a dimension change)
  nearBlock(dim, q, test, R = 3) {
    const D = Game.instance.world.dims[dim]; if (!D) return false; const bx = Math.floor(q.x), by = Math.floor(q.y), bz = Math.floor(q.z);
    for (let y = by - R; y <= by + R + 1; y++) for (let x = bx - R; x <= bx + R; x++) for (let z = bz - R; z <= bz + R; z++) { const c = D.chunk(x >> 4, z >> 4); if (!c || !c.ready) continue; if (test(BLOCKS[D.getBlock(x, y, z) & ID_MASK])) return true; }
    return false;
  },
  // put the player back where the host last saw them (a refused move)
  rubberBand(c, why) {
    const q = c.proxy; const now = performance.now();
    if (now > (c.grace || 0)) this.strike(c, why, 3);
    if (!c.lastRubber || now - c.lastRubber > 300) { c.lastRubber = now; this.send(c, { t: 'tp', x: q.x, y: q.y, z: q.z, d: q.dim }); c.grace = now + 1500; }
  },
  resync(c, rows) { const g = Game.instance; for (const r of rows) { const D = g.world.dims[r[0]]; if (D && this.sentChunk(c, r[0], r[1], r[3])) c.blocks.push([r[0], r[1], r[2], r[3], D.getBlock(r[1], r[2], r[3])]); } },
  // ---------- messages from a joined player ----------
  onMessage(c, h, bin) {
    const g = Game.instance; if (!g.world || c.kicked) return;
    if (h.t === 'hello') { if (c.helloSeen) return; c.helloSeen = true; this.hello(c, h).catch(e => { console.warn('hello', e); c.peer.close('bad hello'); }); return; }
    if (!c.ready) return;
    const q = c.proxy; const dim = (d) => g.world.dims[d] || null;
    const L = (n) => Array.isArray(h.l) && h.l.length <= n ? h.l : null;
    this.from = c;
    try {
      switch (h.t) {
        case 'pos': { if (this.allow(c, 'pos')) this.pos(c, q, h); break; }
        case 'creq': {
          const l = L(4096); if (!l || !this.allow(c, 'creq', l.length)) break; const R = (c.vd || 6) + 3;
          const pcx = Math.floor(q.x) >> 4, pcz = Math.floor(q.z) >> 4;
          for (const r of l) { if (!Array.isArray(r)) continue; const [d, cx, cz] = r; if (d !== q.dim || !this.int(cx, -2e6, 2e6) || !this.int(cz, -2e6, 2e6) || Math.abs(cx - pcx) > R || Math.abs(cz - pcz) > R) continue; const k = d + ':' + chunkKey(cx, cz); if (!c.sent.has(k) && c.want.size < 4000) c.want.set(k, [d, cx, cz]); }
          break;
        }
        case 'cdrop': { const l = L(8192); if (!l || !this.allow(c, 'cdrop', l.length)) break; for (const r of l) { if (!Array.isArray(r)) continue; const [d, cx, cz] = r; if (!this.int(d, 0, 2) || !this.int(cx, -2e6, 2e6) || !this.int(cz, -2e6, 2e6)) continue; const k = d + ':' + chunkKey(cx, cz); c.sent.delete(k); c.want.delete(k); } break; }
        case 'set': {
          const l = L(8192); if (!l || !this.allow(c, 'set', l.length)) break;
          const mode = c.mode, free = this.cheats() || mode === 'creative';
          const sp = g.player, sd = g.dim; g.player = q; const bad = [];
          try {
            for (const r of l) {
              if (!Array.isArray(r)) continue; const [d, x, y, z, v, fl] = r;
              if (d !== q.dim || !this.okXZ(x) || !this.okXZ(z) || !this.okY(y) || !this.okBlock(v)) { this.strike(c, 'bad block edit', 2); continue; }
              const D = dim(d); if (!D || !this.sentChunk(c, d, x, z)) continue;
              const old = D.getBlock(x, y, z);
              let ok = !q.dead && mode !== 'spectator' && this.near(q, x, y, z, 20, 40);
              if (ok && mode === 'adventure' && !this.cheats() && (old & ID_MASK) !== (v & ID_MASK)) ok = false; // adventure: only use blocks (doors, levers)
              if (ok && !free && (old & ID_MASK) !== (v & ID_MASK) && this.NO_SURVIVAL.has(BLOCKS[v & ID_MASK].name)) ok = false;
              if (!ok) { bad.push(r); this.strike(c, 'block edit out of reach or not allowed', 1); continue; }
              g.dim = D; D.setBlock(x, y, z, v, (Number.isInteger(fl) ? fl : 0) & 6);
            }
          } finally { g.player = sp; g.dim = sd; }
          if (bad.length) this.resync(c, bad.slice(0, 512));
          break;
        }
        case 'sched': {
          const l = L(4096); if (!l || !this.allow(c, 'sched', l.length)) break;
          for (const r of l) {
            if (!Array.isArray(r)) continue; const [d, x, y, z, delay, kind] = r;
            if (d !== q.dim || !this.okXZ(x) || !this.okXZ(z) || !this.okY(y) || !this.int(delay, 0, 2400) || !(kind == null || (typeof kind === 'string' && /^[a-z_]{1,24}$/.test(kind)))) { this.strike(c, 'bad scheduled tick', 2); continue; }
            if (!this.near(q, x, y, z, 20, 40) || !this.sentChunk(c, d, x, z)) continue;
            const D = dim(d); if (D) D.scheduleTick(x, y, z, delay, kind == null ? undefined : kind);
          }
          break;
        }
        case 'be': { if (this.allow(c, 'be')) this.be(c, q, h); break; }
        case 'spawn': { this.spawn(c, q, h); break; }
        case 'attack': {
          if (!this.allow(c, 'attack') || q.dead || c.mode === 'spectator') break;
          const e = Number.isInteger(h.e) ? g.entities.find(x => x.eid === h.e && !x.removed) : null; if (!e || e.dim !== q.dim) break;
          if (Math.hypot(e.x - q.x, e.y + (e.h || 1) / 2 - (q.y + 1.62), e.z - q.z) > 8 + (e.w || 1)) { this.strike(c, 'attack out of reach', 3); break; }
          const held = q.inv[0]; const cap = held && held.id === 'mace' ? 2000 : 60;
          const dmg = HostNum(h.dmg, 0, cap);
          const sp = g.player; g.player = q;
          try {
            const hit = e.hurt(dmg, q, 'player');
            if (hit && Array.isArray(h.kb)) { e.vx += HostNum(h.kb[0], -3, 3); e.vy = Math.min(0.4, e.vy + HostNum(h.kb[1], -3, 3)); e.vz += HostNum(h.kb[2], -3, 3); }
            if (hit && h.fire) e.fireTicks = Math.max(e.fireTicks || 0, HostNum(h.fire, 0, 300) | 0);
          } finally { g.player = sp; }
          break;
        }
        case 'useEnt': {
          if (!this.allow(c, 'useEnt') || q.dead || c.mode === 'spectator') break;
          const e = Number.isInteger(h.e) ? g.entities.find(x => x.eid === h.e && !x.removed) : null; if (!e || e.isVehicle || e.dim !== q.dim) break;
          if (Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) > 8 + (e.w || 1)) { this.strike(c, 'use out of reach', 3); break; }
          const sp = g.player, sd = g.dim; g.player = q; g.dim = dim(e.dim) || sd; this.replaying = true;
          const st = h.s ? g.validStack(h.s) : null; q.inv[0] = st; q.selected = 0;
          try { g.interactEntity(e, st); } finally { this.replaying = false; g.player = sp; g.dim = sd; }
          break;
        }
        case 'cmd': {
          if (!this.allow(c, 'cmd')) break; const text = this.str(h.x, 256); if (!text) break;
          const sp = g.player, sd = g.dim; const out = []; const chat = g.chat; g.player = q; g.dim = dim(q.dim) || sd;
          g.chat = (text, color) => { if (out.length < 50) out.push({ x: text, c: color }); };
          const ch = g.world.meta.cheats; g.world.meta.cheats = this.lan.cheats; // Allow Commands chosen when opening to LAN
          this.cmdFrom = c;
          try { Commands.run(g, text); } finally { this.cmdFrom = null; g.chat = chat; g.player = sp; g.dim = sd; g.world.meta.cheats = ch; }
          for (const o of out) this.send(c, { t: 'chat', x: o.x, c: o.c });
          break;
        }
        case 'chat': { if (!this.allow(c, 'chat')) { this.send(c, { t: 'chat', x: 'You are sending messages too quickly.', c: '#ff5555' }); break; } const x = this.str(h.x, 256).trim(); if (!x) break; const m = '<' + c.name + '> ' + x; g.chat(m); this.broadcast({ t: 'chat', x: m }); break; }
        case 'sys': {
          // only the player's own death message: it has to start with their name, and keeps the usual colour
          if (!this.allow(c, 'sys')) break; const m = this.str(h.x, 256); if (!m.startsWith(c.name + ' ')) { this.strike(c, 'fake system message', 5); break; }
          g.chat(m); this.broadcast({ t: 'chat', x: m }, c); break;
        }
        case 'pdata': {
          if (!this.allow(c, 'pdata')) break;
          if (!h.p || typeof h.p !== 'object' || Array.isArray(h.p) || !this.plainSize(h.p, 262144)) { this.strike(c, 'bad player data', 5); break; }
          c.pdata = h.p;
          // a new respawn point counts only if the player is standing near it when the host hears about it (bed, anchor)
          const S = h.p.spawn; if (S && typeof S === 'object' && this.fin(S.x) && this.fin(S.y) && this.fin(S.z) && (S.dim || 0) === q.dim && Math.hypot(S.x - q.x, S.y - q.y, S.z - q.z) < 48) c.spawnOK = { x: S.x, y: S.y, z: S.z, dim: q.dim };
          break;
        }
        case 'explode': {
          if (!this.allow(c, 'explode') || q.dead) break;
          if (h.d !== q.dim || !this.fin(h.x) || !this.fin(h.y) || !this.fin(h.z) || !this.fin(h.p) || h.p <= 0 || h.p > 5.5 || Math.hypot(h.x - q.x, h.y - q.y, h.z - q.z) > 12) { this.strike(c, 'explosion not allowed', 10); break; }
          const sp = g.player; g.player = q; try { g.explode(h.d, h.x, h.y, h.z, h.p, null); } finally { g.player = sp; } break;
        }
        case 'portal': {
          if (!this.allow(c, 'portal')) break; const P = h.p; if (!P || typeof P !== 'object') break;
          if (!this.int(P.dim, 0, 2) || !this.okXZ(P.x) || !this.okXZ(P.z) || !this.okY(P.y)) { this.strike(c, 'bad portal', 2); break; }
          const rec = { dim: P.dim, x: P.x, y: P.y, z: P.z, axis: P.axis === 0 || P.axis === 1 ? P.axis : 1 };
          const w = g.world; if (w.portals.length < 2000 && !w.portals.some(p => p.dim === rec.dim && p.x === rec.x && p.y === rec.y && p.z === rec.z)) w.portals.push(rec); break;
        }
        case 'bye': c.peer.close(this.str(h.r, 100) || 'Disconnected'); break;
        default: this.strike(c, 'unknown message', 2);
      }
    } finally { this.from = null; }
  },
  // movement: finite numbers, the right game mode, no teleporting or flying faster than the game allows (unless commands
  // are on, where /tp runs on the player's own machine), dimension changes only next to a portal or after dying
  pos(c, q, h) {
    const g = Game.instance; const now = performance.now(); const fin = this.fin;
    if (!fin(h.x) || !fin(h.y) || !fin(h.z) || Math.abs(h.x) > 3e7 || Math.abs(h.z) > 3e7 || h.y < -2048 || h.y > 2048) { this.strike(c, 'bad position', 5); return; }
    // game mode: the host decides it. A host command that changed the proxy's mode is passed on.
    if (q.gamemode !== c.mode) { if (this.MODES.includes(q.gamemode)) { c.mode = q.gamemode; this.send(c, { t: 'gm', m: c.mode }); } }
    const claimed = this.MODES.includes(h.gm) ? h.gm : c.mode;
    if (claimed !== c.mode) { if (this.cheats()) c.mode = claimed; else if (now - (c.gmSent || 0) > 1000) { c.gmSent = now; this.send(c, { t: 'gm', m: c.mode }); this.strike(c, 'game mode change without commands', 5); } }
    q.gamemode = c.mode;
    const nd = this.int(h.d, 0, 2) ? h.d : q.dim; const wasDead = q.dead; const dead = !!h.dd;
    const free = this.cheats();
    let ok = true;
    if (!c.placed) {
      // the joining player's game picks its own spot near the world spawn (or where it left off): accept the first
      // position if it is near where the host expected them
      const sp = Game.instance.world.spawn || { x: 0, z: 0 };
      if (nd === q.dim && (Math.hypot(h.x - q.x, h.z - q.z) < 48 || (!c.pdata && nd === 0 && Math.hypot(h.x - sp.x, h.z - sp.z) < 96))) c.placed = true;
      else ok = false;
    } else if (nd !== q.dim) {
      const respawn = wasDead && !dead;
      const portal = this.nearBlock(q.dim, q, (b) => b.name === 'nether_portal' || b.name === 'end_portal' || b.name === 'end_gateway');
      if (!(free || (respawn && this.respawnOK(c, nd, h)) || portal)) ok = false;
    } else if (!free && wasDead && !dead) {
      if (!this.respawnOK(c, nd, h)) ok = false;
    } else if (!free) {
      const dist = Math.hypot(h.x - q.x, h.y - q.y, h.z - q.z);
      const boost = now < (c.boostT || 0) ? c.boost : 0; // knockback the host gave them
      const spec = c.mode === 'spectator';
      const step = (spec ? 24 : 16) + boost * 2; // 16: a chorus-fruit hop (up to 8 blocks on each axis)
      const win = c.moveWin || (c.moveWin = []); win.push(dist); if (win.length > 20) win.shift();
      const sum = win.reduce((a, b) => a + b, 0);
      if (dist > step || sum > (spec ? 400 : 110) + boost * 40) { ok = false; win.pop(); }
    }
    if (!ok) { if (!c.placed) c.placed = true; this.rubberBand(c, nd !== q.dim ? 'changing dimension away from a portal' : 'moving too fast'); return; }
    q.px = q.x; q.py = q.y; q.pz = q.z; q.pyaw = q.yaw;
    if (nd !== q.dim) { q.dim = nd; c.sent.clear(); c.want.clear(); c.known.clear(); c.moveWin = []; }
    const dx = h.x - q.x, dz = h.z - q.z; q.walkDist += Math.min(1, Math.hypot(dx, dz)) * 0.6;
    q.x = q.net.x = h.x; q.y = q.net.y = h.y; q.z = q.net.z = h.z; q.yaw = HostNum(h.yw, -1e4, 1e4); q.pitch = HostNum(h.pt, -4, 4); q.sneaking = !!h.sn; q.h = h.sn ? 1.5 : 1.8;
    q.dead = dead; q.health = HostNum(h.hp, 0, 2048, 20); q.hurtTime = HostNum(h.ht, 0, 20) | 0; q.sleepingNet = !!h.sl; q.onGround = !!h.og;
    if (h.sw) q.swingT = 6;
    if (h.hd !== undefined) { q.inv[0] = h.hd ? g.validStack(h.hd) : null; q.selected = 0; }
    if (Array.isArray(h.ar) && h.ar.length <= 4) q.armor = [0, 1, 2, 3].map(i => h.ar[i] ? g.validStack(h.ar[i]) : null);
    if (h.rm && typeof h.rm === 'object') { const part = {}; let n = 0; if (h.rm.part && typeof h.rm.part === 'object') for (const k of Object.keys(h.rm.part)) { if (n++ > 64) break; if (netOwn(ITEMS, k)) part[k] = HostNum(h.rm.part[k], 0, 2304) | 0; } q.room = { empty: HostNum(h.rm.empty, 0, 36) | 0, part }; }
    if (h.vd) c.vd = clamp(h.vd | 0, 2, 12);
  },
  // after dying, a player comes back at the world spawn or at the bed / respawn anchor the host saw them set
  respawnOK(c, d, h) {
    const w = Game.instance.world; const sp = w.spawn || { x: 0, z: 0 };
    if (d === 0 && Math.hypot(h.x - sp.x, h.z - sp.z) < 96) return true;
    const S = c.spawnOK; return !!(S && S.dim === d && Math.hypot(h.x - S.x, h.y - S.y, h.z - S.z) < 12);
  },
  // container edits: within reach, the same kind of block entity, items checked, no new fields that the game would
  // later use as code (types and names are checked against the game's own tables)
  BE_SKIP: new Set(['x', 'y', 'z', 'type', '__proto__', 'constructor', 'prototype']),
  be(c, q, h) {
    const g = Game.instance; const D = g.world.dims[h.d];
    const nb = h.be; const x = h.x, y = h.y, z = h.z;
    const ack = () => this.send(c, { t: 'beack', s: h.s });
    if (!D || h.d !== q.dim || !this.okXZ(x) || !this.okXZ(z) || !this.okY(y) || !nb || typeof nb !== 'object' || Array.isArray(nb) || !this.plainSize(nb, 65536)) { this.strike(c, 'bad container edit', 3); return ack(); }
    const resend = () => { const cur = D.getBE(x, y, z); this.send(c, { t: 'be', d: h.d, x, y, z, be: cur || { type: 'none', x, y, z } }); };
    if (q.dead || c.mode === 'spectator' || !this.sentChunk(c, h.d, x, z) || !this.near(q, x, y, z, 10)) { this.strike(c, 'container out of reach', 2); resend(); return ack(); }
    const cur = D.getBE(x, y, z); const def = BLOCKS[D.getBlock(x, y, z) & ID_MASK];
    if (typeof nb.type !== 'string' || !/^[a-z_]{1,32}$/.test(nb.type)) { this.strike(c, 'bad container type', 3); return ack(); }
    if (nb.type === 'spawner' && c.mode !== 'creative' && !this.cheats()) { resend(); return ack(); }
    const maxItems = Math.max(cur && Array.isArray(cur.items) ? cur.items.length : 0, (typeof CONTAINER_SLOTS !== 'undefined' && netOwn(CONTAINER_SLOTS, nb.type)) ? CONTAINER_SLOTS[nb.type] : 0, 27);
    const clean = (k, v) => {
      if (k === 'items') { if (!Array.isArray(v) || v.length > maxItems) return undefined; return v.map(s => s ? g.validStack(s) : null); }
      if (k === 'item') return v ? g.validStack(v) : null;
      if (k === 'mob') return netOwn(MOB_TYPES, v) ? v : undefined;
      if (v === null || typeof v === 'boolean') return v;
      if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
      if (typeof v === 'string') return v.length <= 256 ? v : undefined;
      if (typeof v === 'object' && this.plainSize(v, 8192)) return JSON.parse(JSON.stringify(v));
      return undefined;
    };
    if (cur && cur.type === nb.type) {
      for (const k of Object.keys(nb)) {
        if (this.BE_SKIP.has(k) || k[0] === '_') continue;
        if ((cur.type === 'furnace' && (k === 'burn' || k === 'burnTotal' || k === 'cook')) || (cur.type === 'brewing_stand' && (k === 'brew' || k === 'fuel'))) continue; // progress is the host's
        if (cur.type === 'spawner' && c.mode !== 'creative' && !this.cheats()) continue;
        const v = clean(k, nb[k]); if (v === undefined) continue;
        if (k === 'items' && Array.isArray(cur.items)) { const n = Math.max(cur.items.length, v.length); cur.items.length = n; for (let i = 0; i < n; i++) cur.items[i] = v[i] || null; } else cur[k] = v;
      }
      const ch = D.chunk(x >> 4, z >> 4); if (ch) ch.modified = true;
    } else if (!cur && (def.blockEntity ? def.blockEntity === nb.type : def.id !== 0)) {
      const o = { type: nb.type, x, y, z }; for (const k of Object.keys(nb)) { if (this.BE_SKIP.has(k) || k[0] === '_') continue; const v = clean(k, nb[k]); if (v !== undefined) o[k] = v; }
      D.setBE(x, y, z, o);
    } else { resend(); return ack(); }
    c.beSeen.set(h.d + ':' + x + ',' + y + ',' + z, JSON.stringify(D.getBE(x, y, z) || null));
    ack();
    if (UI.screen && UI.data && UI.data.be === cur) UI.refresh();
  },
  // entities a player's own actions create (dropped items, arrows, thrown items, primed TNT, spawn eggs, boats)
  SPAWN_COST: { ItemEntity: 1, Arrow: 1, Thrown: 1, Trident: 1, XPOrb: 1, FallingBlock: 2, PrimedTNT: 6, Mob: 6, Minecart: 6, Boat: 6 },
  spawn(c, q, h) {
    const g = Game.instance; const cost = netOwn(this.SPAWN_COST, h.c) ? this.SPAWN_COST[h.c] : 0;
    if (!cost) { this.strike(c, 'unknown entity', 5); return; }
    if (!this.allow(c, 'spawn', cost) || q.dead || c.mode === 'spectator') return;
    const e = netRebuild(g, h.c, h.f); if (!e) { this.strike(c, 'bad entity', 3); return; }
    if (e.dim !== q.dim || Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) > 16) { this.strike(c, 'entity out of reach', 3); return; }
    if (h.c === 'Mob' && c.mode !== 'creative' && !this.cheats() && !this.FREE_MOBS.has(e.mobType)) { this.strike(c, 'spawning mobs without a spawn egg', 5); return; }
    if (h.c === 'PrimedTNT') e.fuse = Math.max(10, e.fuse);
    if (h.c === 'XPOrb' && c.mode !== 'creative' && !this.cheats()) e.value = Math.min(e.value, 100);
    if (e.type === 'arrow') e.shooter = q; if (e.type === 'thrown' || e.type === 'trident') e.owner = q;
    g.addEntity(e);
  },
  async hello(c, h) {
    const g = Game.instance; const w = g.world;
    const no = (r) => { this.send(c, { t: 'bye', r }); setTimeout(() => c.peer.close(r), 300); };
    if (h.fp !== netFingerprint() || h.p !== NET_PROTOCOL) return no('Incompatible game version: use the same Blockcraft file as the host.');
    if (this.list().length >= (this.lan.max || 8)) return no('The server is full (' + (this.lan.max || 8) + ' players).');
    // the player's private key proves a name belongs to them: the first player to use a name on this world keeps it
    const key = typeof h.key === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(h.key) ? h.key : null;
    const kh = key ? await NetSec.sha256hex('blockcraft-player:' + key) : null;
    if (!g.world || g.world !== w || c.peer.closed) return;
    const m = w.meta; m.playerKeys = m.playerKeys || {}; m.bans = m.bans || [];
    let name = Net.cleanName(h.name);
    if (m.bans.some(b => (kh && b.key === kh) || b.name.toLowerCase() === name.toLowerCase())) return no('You are banned from this server.');
    const owned = (n) => netOwn(m.playerKeys, n) && m.playerKeys[n] !== kh;
    const taken = (n) => n === Net.name || owned(n) || [...this.clients.values()].some(o => o !== c && o.name === n);
    let note = null;
    if (taken(name)) { const was = name; let k = 2; while (taken(name.slice(0, 14) + k)) k++; name = name.slice(0, 14) + k; note = owned(was) ? 'The name ' + was + ' belongs to another player on this server, so you joined as ' + name + '.' : null; }
    if (kh && !netOwn(m.playerKeys, name)) m.playerKeys[name] = kh;
    c.name = name; c.keyHash = kh; c.vd = clamp(h.vd | 0 || 6, 2, 12);
    const saved = netOwn(m.players || {}, name) ? m.players[name] : null;
    const sp = w.spawn || { x: 0, y: 100, z: 0 };
    const okNum = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 3e7;
    const d = saved && this.int(saved.dim, 0, 2) ? saved.dim : 0;
    const at = saved && okNum(saved.x) && okNum(saved.y) && okNum(saved.z) ? [saved.x, saved.y, saved.z] : [sp.x + 0.5, sp.y, sp.z + 0.5];
    const proxy = c.proxy = new NetPlayer(g, c, d, at[0], at[1], at[2]);
    c.mode = saved && this.MODES.includes(saved.hostMode) ? saved.hostMode : this.lan.mode;
    proxy.gamemode = c.mode;
    c.pdata = saved || null; c.spawnOK = saved && saved.spawnOK && typeof saved.spawnOK === 'object' ? saved.spawnOK : null; c.ready = true; clearTimeout(c.helloTimer);
    const player = saved ? Object.assign({}, saved, { gamemode: c.mode, x: at[0], y: at[1], z: at[2], dim: d }) : null;
    this.send(c, { t: 'welcome', name, host: Net.name, p: NET_PROTOCOL,
      meta: { seed: w.seed, genVersion: m.genVersion, worldType: m.worldType, structures: m.structures, spawn: w.spawn, rules: w.rules, difficulty: w.difficulty, dayTime: w.dayTime, gameTime: w.tickCount, weather: w.weather, hardcore: !!m.hardcore, portals: w.portals, cheats: this.lan.cheats, name: m.name },
      player, mode: c.mode });
    if (note) this.send(c, { t: 'chat', x: note, c: '#ffaa00' });
    const msg = name + ' joined the game'; g.chat(msg, '#ffff55'); this.broadcast({ t: 'chat', x: msg, c: '#ffff55' }, c);
    this.sendPlayerList(); UI.netChanged && UI.netChanged();
  },
  sendPlayerList() { const names = Net.allNames(); this.broadcast({ t: 'plist', l: names }); },
  // ---------- per tick: world -> joined players ----------
  afterTick() {
    const g = Game.instance; if (!g.world || !this.clients.size) return;
    this.tickN++;
    for (const c of this.clients.values()) {
      if (!c.ready || !c.peer.open) continue;
      const q = c.proxy;
      // knockback / teleports / effects applied to the proxy by the world
      if (Math.abs(q.vx) + Math.abs(q.vy) + Math.abs(q.vz) > 1e-4) { const m = Math.hypot(q.vx, q.vy, q.vz); this.send(c, { t: 'vel', v: [q.vx, q.vy, q.vz] }); q.vx = q.vy = q.vz = 0; const now = performance.now(); c.boost = Math.max(now < (c.boostT || 0) ? c.boost : 0, m); c.boostT = now + 3000; }
      if (Math.abs(q.x - q.net.x) > 0.01 || Math.abs(q.y - q.net.y) > 0.01 || Math.abs(q.z - q.net.z) > 0.01) { this.send(c, { t: 'tp', x: q.x, y: q.y, z: q.z }); q.net = { x: q.x, y: q.y, z: q.z }; c.grace = performance.now() + 1500; c.moveWin = []; }
      const ek = Object.keys(q.effects); if (ek.length) { this.send(c, { t: 'eff', e: q.effects }); q.effects = {}; }
      if (q.fireTicks > 0) { this.send(c, { t: 'fire', n: q.fireTicks }); q.fireTicks = 0; }
      this.pickup(c);
      if (c.blocks.length) { this.send(c, { t: 'blocks', l: c.blocks }); c.blocks = []; }
      this.sendChunks(c);
      if ((this.tickN & 1) === 0) this.sendEntities(c);
      if (this.tickN % 10 === 3) this.sendBEs(c);
    }
    if (this.tickN % 20 === 0) { const w = g.world; this.broadcast({ t: 'time', dt: w.dayTime, gt: w.tickCount, we: w.weather, rl: w.rainLevel, tl: w.thunderLevel, ru: w.rules, df: w.difficulty, ch: this.lan.cheats }); }
    if (g.world.lightningFlash === 6) this.broadcast({ t: 'flash' });
  },
  pickup(c) {
    const g = Game.instance; const q = c.proxy; if (q.dead || q.spectator) return;
    const bb = q.aabb(); bb[0] -= 1; bb[2] -= 1; bb[3] += 1; bb[5] += 1; bb[1] -= 0.5; bb[4] += 0.5;
    for (const e of g.entities) {
      if (e.type !== 'item' || e.removed || e.pickupDelay > 0 || e.dim !== q.dim) continue;
      if (e.x < bb[0] || e.x > bb[3] || e.y < bb[1] || e.y > bb[4] || e.z < bb[2] || e.z > bb[5]) continue;
      if (!q.canTake(e.stack)) continue;
      this.send(c, { t: 'give', s: e.stack, pk: [e.x, e.y, e.z] }); e.removed = true;
      if (q.room.empty > 0) q.room.empty--; // until the next report
      g.sound.at('pop', e.x, e.y, e.z, 0.2, 1.4 + Math.random() * 0.6);
    }
  },
  async sendChunks(c) {
    if (!c.want.size) return;
    // keep the channel clear for block updates, entities and chat: chunks only go out when little is queued
    if ((c.inflight || 0) > 4 || c.peer.queue.length > 8 || (c.peer.dc && c.peer.dc.bufferedAmount > 262144)) return;
    const g = Game.instance; const q = c.proxy; const pcx = Math.floor(q.x) >> 4, pcz = Math.floor(q.z) >> 4;
    const ready = [];
    for (const [k, [d, cx, cz]] of c.want) {
      const D = g.world.dims[d]; const ch = D && D.chunk(cx, cz);
      if (ch && ch.ready) ready.push({ k, d, ch, dist: (cx - pcx) ** 2 + (cz - pcz) ** 2 });
    }
    ready.sort((a, b) => a.dist - b.dist);
    for (const r of ready.slice(0, 4)) {
      c.want.delete(r.k); c.sent.add(r.k);
      const enc = encodeChunk(r.ch); const mask = enc.sections.map(s => s ? 1 : 0);
      const n = mask.reduce((a, b) => a + b, 0); const raw = new Uint8Array(n * 8192); let o = 0;
      for (const s of enc.sections) if (s) { raw.set(new Uint8Array(s.buffer, s.byteOffset, 8192), o); o += 8192; }
      const hdr = { t: 'chunk', d: r.d, cx: r.ch.cx, cz: r.ch.cz, pal: enc.palette, m: mask, be: enc.be };
      c.inflight = (c.inflight || 0) + 1;
      NetCodec.deflate(raw).then(z => this.send(c, hdr, z)).catch(e => console.warn('chunk send', e)).finally(() => c.inflight--);
    }
  },
  // entity snapshots: full plain copies for new entities (and every 2 s), compact updates otherwise
  sendEntities(c) {
    const g = Game.instance; const q = c.proxy; const R = 96;
    const full = [], upd = [], seen = new Set();
    for (const e of g.entities) {
      if (e.removed || e.dim !== q.dim || Math.abs(e.x - q.x) > R || Math.abs(e.z - q.z) > R) continue;
      const k = e.chunkKeyNet = (e.dim + ':' + chunkKey(Math.floor(e.x) >> 4, Math.floor(e.z) >> 4)); if (!c.sent.has(k)) continue;
      seen.add(e.eid);
      const last = c.known.get(e.eid);
      if (last === undefined || (this.tickN - last) >= 40) { full.push({ i: e.eid, c: e.constructor.name, f: netPlain(e) }); c.known.set(e.eid, this.tickN); }
      else upd.push([e.eid, +e.x.toFixed(3), +e.y.toFixed(3), +e.z.toFixed(3), +(e.yaw || 0).toFixed(3), +(e.bodyYaw ?? e.yaw ?? 0).toFixed(3), +(e.headYaw || 0).toFixed(3), +(e.headPitch || e.pitch || 0).toFixed(3), e.hurtTime || 0, e.dead ? (e.deathTime || 0) : -1, e.fuse ?? -1, e.fireTicks > 0 ? 1 : 0, e.type === 'item' ? e.stack.count : e.type === 'xp' ? e.value : 0]);
    }
    const gone = []; for (const id of c.known.keys()) if (!seen.has(id)) { gone.push(id); c.known.delete(id); }
    // the other players this client can see
    const pl = [];
    const me = g.localPlayer || g.player;
    const add = (id, name, p, sw, held, armor) => { if (p.dim !== q.dim) return; pl.push({ id, n: name, x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), yw: +p.yaw.toFixed(3), pt: +p.pitch.toFixed(3), sn: !!p.sneaking, dd: !!p.dead, ht: p.hurtTime || 0, sw: sw, hd: held ? held.id : null, ar: armor ? armor.map(a => a ? a.id : null) : null, sp: !!p.spectator, sl: !!(p.sleepingNet || (p === me && g.sleeping)) }); };
    if (me) add('h', Net.name, me, g.hand && g.hand.swingT > 0 ? g.hand.swingT : 0, me.heldStack(), me.armor);
    for (const o of this.clients.values()) if (o !== c && o.ready && o.proxy) add(o.id, o.name, o.proxy, o.proxy.swingT, o.proxy.inv[0], o.proxy.armor);
    for (const o of this.clients.values()) if (o.proxy && o.proxy.swingT > 0 && o === c) o.proxy.swingT--;
    if (full.length || upd.length || gone.length || pl.length) this.send(c, { t: 'ents', d: q.dim, f: full, u: upd, r: gone, pl });
  },
  // block entities near the player that changed on the host (furnace progress, hopper transfers, other players)
  sendBEs(c) {
    const g = Game.instance; const q = c.proxy; const D = g.world.dims[q.dim]; const R = 12;
    const cx0 = (Math.floor(q.x) - R) >> 4, cx1 = (Math.floor(q.x) + R) >> 4, cz0 = (Math.floor(q.z) - R) >> 4, cz1 = (Math.floor(q.z) + R) >> 4;
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const ch = D.chunk(cx, cz); if (!ch || !c.sent.has(q.dim + ':' + chunkKey(cx, cz))) continue;
      for (const be of ch.blockEntities.values()) {
        if (Math.abs(be.x - q.x) > R || Math.abs(be.z - q.z) > R) continue;
        const k = q.dim + ':' + be.x + ',' + be.y + ',' + be.z; const js = JSON.stringify(be);
        if (c.beSeen.get(k) !== js) { c.beSeen.set(k, js); this.send(c, { t: 'be', d: q.dim, x: be.x, y: be.y, z: be.z, be }); }
      }
    }
  },
  // the night is skipped when every player is asleep
  sleepCheck() {
    const g = Game.instance; if (!g.sleeping) return;
    const all = this.list().filter(q => !q.spectator);
    if (all.some(q => !q.sleepingNet)) { if (g.sleeping.t >= 99) g.sleeping.t = 99; }
  },
  blockChanged(dim, x, y, z, v) {
    const k = dim.id + ':' + chunkKey(x >> 4, z >> 4);
    for (const c of this.clients.values()) if (c.ready && c.sent.has(k)) c.blocks.push([dim.id, x, y, z, v]);
  },
  beSet(dim, x, y, z, be) {
    const k = dim.id + ':' + chunkKey(x >> 4, z >> 4);
    for (const c of this.clients.values()) if (c.ready && c !== this.from && c.sent.has(k)) { c.beSeen.set(dim.id + ':' + x + ',' + y + ',' + z, JSON.stringify(be)); this.send(c, { t: 'be', d: dim.id, x, y, z, be }); }
  },
  sound(name, pos, vol, pitch, cat) {
    const g = Game.instance; if (!g.world || !pos) return;
    const d = (g.dim || {}).id;
    for (const c of this.clients.values()) {
      if (!c.ready || c === this.from || !c.proxy || c.proxy.dim !== d) continue;
      if (Math.hypot(pos[0] - c.proxy.x, pos[1] - c.proxy.y, pos[2] - c.proxy.z) > Math.max(48, 16 * (vol || 1))) continue;
      this.send(c, { t: 'snd', n: name, p: pos.map(v => +v.toFixed(2)), v: vol, pi: pitch, c: cat });
    }
  },
  fx(h, dimId, x, z) { for (const c of this.clients.values()) if (c.ready && c !== this.from && c.proxy && c.proxy.dim === dimId && Math.abs(c.proxy.x - x) < 64 && Math.abs(c.proxy.z - z) < 64) this.send(c, h); },
};

const HostNum = (v, lo, hi, dflt = 0) => netNum(v, lo, hi, dflt);
// ---------- engine hooks while hosting ----------
(function () {
  const G = Game.prototype;
  const nearest = (g, e) => { let best = null, bd = Infinity; const me = g.localPlayer || g.player; const cand = [me].concat(NetHost.list()); for (const q of cand) { if (!q || q.dim !== e.dim || q.dead) continue; const d = (q.x - e.x) ** 2 + (q.y - e.y) ** 2 + (q.z - e.z) ** 2; if (d < bd) { bd = d; best = q; } } return best; };
  const tickEntity = G.tickEntity, dimActive = G.dimActive, tickOtherDims = G.tickOtherDims, simCenters = G.simCenters, extraPlayers = G.extraPlayers;
  G.tickEntity = function (e) {
    if (!Net.isHost || !NetHost.clients.size) return tickEntity.call(this, e);
    const me = this.player; const q = nearest(this, e);
    if ((!q || q === me) && e.dim === me.dim) return e.tick();
    const sp = this.player, sd = this.dim; if (q) this.player = q; this.dim = this.world.dims[e.dim];
    try { e.tick(); } finally { this.player = sp; this.dim = sd; }
  };
  G.dimActive = function (d) { return Net.isHost ? NetHost.proxiesIn(d).length > 0 : dimActive.call(this, d); };
  G.tickOtherDims = function () {
    if (!Net.isHost) return tickOtherDims.call(this);
    for (const D of this.world.dims) {
      if (D === this.dim) continue; const qs = NetHost.proxiesIn(D.id); if (!qs.length) continue;
      const sp = this.player, sd = this.dim; this.player = qs[0]; this.dim = D;
      try { this.world.tickDim(D); } finally { this.player = sp; this.dim = sd; }
    }
  };
  G.simCenters = function (dim) { const base = simCenters.call(this, dim); if (!Net.isHost) return base; const me = this.localPlayer || this.player; const out = me && me.dim === dim.id ? [me] : []; return out.concat(NetHost.proxiesIn(dim.id)); };
  G.extraPlayers = function (dimId) { return Net.isHost ? NetHost.proxiesIn(dimId).filter(q => !q.dead) : extraPlayers.call(this, dimId); };
  G.nearestPlayerDist = function (e) { const q = nearest(this, e); return q ? Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z) : Infinity; };
  // per tick: mob spawning around joined players, then push the changes out
  const tick = G.tick;
  G.tick = function () {
    // the night is skipped only when every player is asleep
    if (Net.isHost && this.sleeping && NetHost.list().some(q => !q.sleepingNet && !q.spectator)) this.sleeping.t = Math.min(this.sleeping.t, 98);
    tick.call(this);
    if (!Net.isHost || !NetHost.clients.size) return;
    for (const q of NetHost.list()) {
      if (q.dead || q.spectator) continue;
      const sp = this.player, sd = this.dim; this.player = q; this.dim = this.world.dims[q.dim];
      try { this.mobs.tick(); } finally { this.player = sp; this.dim = sd; }
    }
    NetHost.afterTick();
  };
  // LAN worlds keep running behind menus (vanilla)
  const pg = UI.pausesGame;
  UI.pausesGame = function () { if (Net.active) return false; return pg.call(this); };
  // block changes and block entities
  const setBlock = Dimension.prototype.setBlock;
  Dimension.prototype.setBlock = function (x, y, z, v, flags) {
    if (Net.isClient) return NetClient.setBlock(this, setBlock, x, y, z, v, flags);
    const r = setBlock.call(this, x, y, z, v, flags);
    if (r && Net.isHost && NetHost.clients.size) NetHost.blockChanged(this, x, y, z, v);
    return r;
  };
  const setBE = Dimension.prototype.setBE;
  Dimension.prototype.setBE = function (x, y, z, be) {
    const r = setBE.call(this, x, y, z, be);
    if (Net.isHost && NetHost.clients.size) NetHost.beSet(this, x, y, z, be);
    else if (Net.isClient && !Net.applying) NetClient.sendBE(this.id, x, y, z, be);
    return r;
  };
  const sched = Dimension.prototype.scheduleTick;
  Dimension.prototype.scheduleTick = function (x, y, z, delay, kind) {
    if (Net.isClient && !Net.applying) { NetClient.queue('sched', [this.id, x, y, z, delay, kind]); return; }
    return sched.call(this, x, y, z, delay, kind);
  };
  // sounds and block-break particles reach nearby joined players
  const play = Sound.prototype.play;
  Sound.prototype.play = function (name, pos, vol, pitch, cat) {
    if (Net.isHost && pos && !this._local && NetHost.clients.size) NetHost.sound(name, pos, vol, pitch, cat);
    return play.call(this, name, pos, vol, pitch, cat);
  };
  const bb = Particles.prototype.blockBreak;
  Particles.prototype.blockBreak = function (dim, x, y, z, v) {
    if (Net.isHost && NetHost.clients.size) NetHost.fx({ t: 'fx', k: 'break', d: dim, x, y, z, v }, dim, x, z);
    return bb.call(this, dim, x, y, z, v);
  };
  const explode = G.explode;
  G.explode = function (dimId, x, y, z, power, source, griefing) {
    if (Net.isClient && !Net.applying) { NetClient.send({ t: 'explode', d: dimId, x, y, z, p: power }); return; }
    if (Net.isHost && NetHost.clients.size) NetHost.fx({ t: 'fx', k: 'explode', d: dimId, x, y, z, p: power }, dimId, x, z);
    return explode.call(this, dimId, x, y, z, power, source, griefing);
  };
  // joined players' data is saved with the world
  const wm = G.worldMeta;
  G.worldMeta = function () {
    if (Net.isHost) for (const c of NetHost.clients.values()) NetHost.savePlayer(c);
    return wm.call(this);
  };
  // chunk streaming around every player (the host's own render distance + each joined player's view distance)
  const us = World.prototype.updateStreaming;
  World.prototype.updateStreaming = function (dim, px, pz, renderDist) {
    if (!Net.isHost || !NetHost.clients.size) return us.call(this, dim, px, pz, renderDist);
    const g = this.game; const me = g.localPlayer || g.player;
    const centers = [];
    if (dim.id === me.dim) centers.push([Math.floor(px / 16), Math.floor(pz / 16), renderDist]);
    for (const c of NetHost.clients.values()) if (c.proxy && c.proxy.dim === dim.id) centers.push([Math.floor(c.proxy.x / 16), Math.floor(c.proxy.z / 16), c.vd || 6]);
    // other dimensions with joined players stream too
    if (!this._streamingOthers) { this._streamingOthers = true; try { for (const D of this.dims) if (D !== dim && NetHost.proxiesIn(D.id).length) this.updateStreaming(D, 0, 0, 0); } finally { this._streamingOthers = false; } }
    const maxOut = Math.max(4, this.workers.length * 3);
    for (const [pcx, pcz, rd] of centers) {
      const R = rd + 1;
      for (let r = 0; r <= R && this.outstanding() < maxOut; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (dim.requested.has(chunkKey(pcx + dx, pcz + dz))) continue;
        if (this.outstanding() >= maxOut) break;
        this.requestChunk(dim, pcx + dx, pcz + dz);
      }
    }
    const far = (cx, cz) => !centers.some(([pcx, pcz, rd]) => Math.abs(cx - pcx) <= rd + 3 && Math.abs(cz - pcz) <= rd + 3);
    const toSave = [];
    for (const [key, c] of dim.chunks) {
      if (!far(c.cx, c.cz)) continue;
      g.collectChunkEntities(dim, c);
      if (c.modified || c.entityData && c.entityData.length || c.wasSaved && c.entityDirty) toSave.push(c);
      g.renderer.freeChunk(c); dim.chunks.delete(key); dim.requested.delete(key); dim.lastChunk = null;
      for (const cl of NetHost.clients.values()) cl.sent.delete(dim.id + ':' + key);
    }
    for (const key of [...dim.requested]) {
      if (dim.chunks.has(key)) continue; const cx = keyCX(key), cz = keyCZ(key);
      if (far(cx, cz)) { dim.requested.delete(key); for (const [id, p] of this.pending) if (p.dim === dim.id && p.cx === cx && p.cz === cz) this.pending.delete(id); }
    }
    if (toSave.length) g.storage.saveChunks(this.id, dim.id, toSave.map(c => encodeChunk(c)));
  };
  // a dimension change by the host keeps dimensions that joined players are still in
  const ud = World.prototype.unloadDimension;
  World.prototype.unloadDimension = function (dim) { if (Net.isHost && NetHost.proxiesIn(dim.id).length) return this.game.saveWorld('dimension'); return ud.call(this, dim); };
})();
