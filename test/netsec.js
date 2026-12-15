// Multiplayer security. A real host world in one browser; a normal player joins from a second browser and plays briefly;
// then "attackers" connect with raw connections (no game running, like a modified client would) and send forged,
// oversized and flooding messages. The host must refuse them, stay running and keep the world intact, and a hostile host
// must not be able to crash a joined player's game.
// (Two copies of the game running at once exhaust this test machine's memory after a minute, with or without
// networking, so the full second game runs only for the short normal-play part.)
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 900) : '')); };
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const RAW = () => {
  window.RAW = {
    async join(code, name, key) {
      const o = await NetCodec.decodeCode(code); this.log = []; this.closed = null; this.me = null;
      const P = this.P = new NetPeer(o.r || null);
      P.onmessage = (h) => { this.log.push(h); if (h.t === 'welcome') this.me = h; };
      P.onclose = (r) => { this.closed = r || 'closed'; };
      P.onopen = () => P.send({ t: 'hello', name, fp: netFingerprint(), p: NET_PROTOCOL, key, vd: 2 });
      return P.acceptOffer(o, { i: o.i, fp: netFingerprint() });
    },
    send(h) { this.P.send(h); },
    got(t) { return this.log.filter(h => h.t === t); },
  };
};
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  let A = null;
  const startHost = async () => {
    const A = await H.open(F, { w: 480, h: 270 });
    A.page.on('crash', () => console.log('HOST PAGE CRASHED'));
    await A.page.evaluate(() => { const s = Game.instance.settings; s.renderDistance = 3; });
    await H.world(A.page, { mode: 'survival', seed: '777' }); await A.page.waitForTimeout(4000);
    await A.page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; g.world.meta.cheats = false; NetHost.start({ mode: 'survival', cheats: false }); });
    return A;
  };
  A = await startHost();
  const invite = () => A.page.evaluate(async () => (await NetHost.createInvite()).code);
  const accept = (r) => A.page.evaluate(async (r) => NetHost.acceptReply(r), r);

  // ---------- 1. a normal player (a full second game) ----------
  {
    const B = await H.open(F, { w: 320, h: 180 }); B.page.on('crash', () => console.log('CLIENT PAGE CRASHED'));
    await B.page.evaluate(() => { const s = Game.instance.settings; s.renderDistance = 2; s.playerName = 'Bob'; });
    const reply = await B.page.evaluate(async (code) => NetClient.replyToInvite(code), await invite()); await accept(reply);
    let ok = false; for (let i = 0; i < 40 && !ok; i++) { await wait(1000); ok = await B.page.evaluate(() => { const g = Game.instance; if (!g.world || !Net.isClient) return false; const c = g.dim.chunk(Math.floor(g.player.x) >> 4, Math.floor(g.player.z) >> 4); return g.dim.chunks.size > 8 && !!c && c.ready; }); }
    check('a normal player joins', ok);
    await wait(1500);
    const base = await B.page.evaluate(() => { const g = Game.instance; const p = g.player; const x = Math.floor(p.x) + 1, z = Math.floor(p.z) + 1; const y = Math.floor(p.y) + 1; const r = g.dim.setBlock(x, y, z, BID.cobblestone); g.spawnItem(p.dim, p.x + 3, p.y + 1, p.z + 3, makeStack('dirt', 3)); return { x, y, z, r }; });
    for (let i = 0; i < 12; i++) { await wait(500); if (await A.page.evaluate((b) => (Game.instance.dim.getBlock(b.x, b.y, b.z) & ID_MASK) === BID.cobblestone, base)) break; }
    let r = await A.page.evaluate((b) => { const g = Game.instance; return { block: BLOCKS[g.dim.getBlock(b.x, b.y, b.z) & ID_MASK].name, items: g.entities.filter(e => e.type === 'item' && e.stack.id === 'dirt').length + g.player.inv.filter(s => s && s.id === 'dirt').length, strikes: [...NetHost.clients.values()].map(c => Math.round(c.strikes)), rubber: [...NetHost.clients.values()].map(c => c.lastRubber || 0) }; }, base);
    check('normal play: a placed block and a dropped item reach the host, with no strikes', r.block === 'cobblestone' && r.items >= 1 && r.strikes.every(s => s === 0) && r.rubber.every(t => t === 0), Object.assign(r, { local: base.r }));
    // attacking a mob and putting items in a chest, the normal way
    const setup = await A.page.evaluate(() => { const g = Game.instance; const q = NetHost.list()[0]; const pig = new Mob(g, 0, q.x + 1.5, q.y, q.z + 1.5, 'pig'); pig.persistent = true; g.addEntity(pig); const x = Math.floor(q.x) - 2, y = Math.floor(q.y), z = Math.floor(q.z) - 1; g.dim.setBlock(x, y, z, BID.chest); g.dim.setBE(x, y, z, { type: 'chest', x, y, z, items: new Array(27).fill(null) }); return { pig: pig.eid, hp: pig.health, chest: { x, y, z } }; });
    for (let i = 0; i < 20; i++) { await wait(500); if (await B.page.evaluate((st) => !!NetClient.proxies.get(st.pig) && !!Game.instance.dim.getBE(st.chest.x, st.chest.y, st.chest.z), setup)) break; }
    await B.page.evaluate((st) => { const g = Game.instance; const e = NetClient.proxies.get(st.pig); if (e) { g.player.attackCooldown = 0; g.attack(e); } const be = g.dim.getBE(st.chest.x, st.chest.y, st.chest.z); if (be) { be.items[3] = makeStack('apple', 5); NetClient.sendBE(0, be.x, be.y, be.z, be); } }, setup);
    await wait(1500);
    r = await A.page.evaluate((st) => { const g = Game.instance; const pig = g.entities.find(e => e.eid === st.pig); const be = g.dim.getBE(st.chest.x, st.chest.y, st.chest.z); return { pigHp: pig ? pig.health : null, slot3: be && be.items[3], strikes: [...NetHost.clients.values()].map(c => Math.round(c.strikes)) }; }, setup);
    check('normal play: hitting a mob and filling a chest work, with no strikes', r.pigHp !== null && r.pigHp < setup.hp && r.slot3 && r.slot3.id === 'apple' && r.slot3.count === 5 && r.strikes.every(s => s === 0), r);
    // a hostile host: messages that must not crash or corrupt the joined game
    r = await B.page.evaluate(async () => {
      const g = Game.instance; const p = g.player; const inv0 = JSON.stringify(p.inv); let threw = null;
      try {
        NetClient.onMessage({ t: 'give', s: { id: 'constructor', count: 5 } });
        NetClient.onMessage({ t: 'give', s: { id: 'toString', count: 5 } });
        NetClient.onMessage({ t: 'eff', e: JSON.parse('{"__proto__":{"amp":1,"dur":100},"constructor":{"amp":1,"dur":1}}') });
        NetClient.onMessage({ t: 'tp', x: NaN, y: Infinity, z: 1 });
        NetClient.onMessage({ t: 'vel', v: [1e9, NaN, 'x'] });
        NetClient.onMessage({ t: 'hurt', a: NaN, s: { toString: 1 } });
        NetClient.onMessage({ t: 'blocks', l: [[0, 0, 0, 0, 99999], [0, 'a', 0, 0, 1], null, 5] });
        NetClient.onMessage({ t: 'ents', d: 0, f: [{ i: 99999, c: 'Mob', f: { mobType: 'constructor', x: 0, y: 0, z: 0 } }, { i: 99998, c: 'constructor', f: {} }, null], u: [[1, 2]], r: [], pl: [{ id: 'z', n: '__proto__', x: NaN }] });
        NetClient.onMessage({ t: 'be', d: 0, x: 1, y: 2, z: 3, be: null });
        NetClient.onMessage({ t: 'chat', x: { evil: true }, c: 'url(javascript:alert(1))' });
        NetClient.onMessage({ t: 'time', dt: NaN, gt: 'x', we: 5, ru: [1], df: 9 });
        NetClient.onMessage({ t: 'snd', n: { a: 1 }, p: [NaN, 0, 0] });
        await NetClient.chunk({ d: 0, cx: 0, cz: 0, m: [1], pal: [] }, new Uint8Array(10));
      } catch (e) { threw = e.message; }
      for (let i = 0; i < 5; i++) g.tick();
      return { threw, inv: JSON.stringify(p.inv) === inv0, pos: [p.x, p.y, p.z].every(Number.isFinite), vel: [p.vx, p.vy, p.vz].every(v => Number.isFinite(v) && Math.abs(v) <= 20), effects: Object.keys(p.effects), proto: Object.getPrototypeOf(p.effects) === Object.prototype, health: p.health };
    });
    check('a hostile host: poisoned item and effect names, NaN positions, broken entities and chunks do not crash or corrupt the joined game', !r.threw && r.inv && r.pos && r.vel && !r.effects.includes('constructor') && r.proto && Number.isFinite(r.health), r);
    await B.page.evaluate(() => NetClient.leave('done')).catch(() => { });
    await wait(1500); await B.ctx.close();
    console.log('host errors (part 1):', A.errs.slice(0, 3)); if (A.errs.length) check('no uncaught errors on the host (part 1)', false, A.errs.slice(0, 3));
    await A.ctx.close(); // a fresh host for the attacks (this small test machine cannot keep two games in memory for long)
  }
  A = await startHost();

  // ---------- 2. a modified client (raw connection) ----------
  const M = await H.open(F, { w: 320, h: 180 }); await M.page.evaluate(RAW);
  const rawJoin = async (P, name, key) => {
    const reply = await P.page.evaluate(async ([code, name, key]) => RAW.join(code, name, key), [await invite(), name, key]); await accept(reply);
    for (let i = 0; i < 20; i++) { await wait(500); const s = await P.page.evaluate(() => ({ w: RAW.me ? RAW.me.name : null, bye: (RAW.got('bye')[0] || {}).r || null, closed: RAW.closed })); if (s.w || s.bye || s.closed) return s; }
    return {};
  };
  let r = await M.page.evaluate(async () => {
      const big = new Uint8Array(64 << 20); const z = await NetCodec.deflate(big); const code = 'BC1.' + NetCodec.b64(z);
      let msg = null; try { await NetCodec.decodeCode(code); } catch (e) { msg = e.message; }
      let msg2 = null; try { await NetCodec.inflate(z, 1 << 20); } catch (e) { msg2 = e.message; }
      return { codeLen: code.length, msg, msg2 };
    });
  check('decompression bombs (a 64 MB invite code, a 64 MB packet) are stopped early', !!r.msg && !!r.msg2, r);
  let s = await rawJoin(M, 'Eve', 'eve-secret-key-0123456789');
  check('a raw connection can join (as the attacker)', s.w === 'Eve', s);
  const q = () => A.page.evaluate(() => { const c = [...NetHost.clients.values()].find(c => c.name === 'Eve'); return c ? { x: c.proxy.x, y: c.proxy.y, z: c.proxy.z, dim: c.proxy.dim, mode: c.mode, gm: c.proxy.gamemode, strikes: Math.round(c.strikes), sent: c.sent.size, rubber: c.lastRubber || 0 } : null; });
  let me = await q();
  // behave normally first: stand where the host put us and ask for the chunks around
  const stand = (o = {}) => M.page.evaluate(([me, o]) => RAW.send(Object.assign({ t: 'pos', x: me.x, y: me.y, z: me.z, yw: 0, pt: 0, d: 0, gm: 'survival', hp: 20, og: 1 }, o)), [me, o]);
  await stand();
  await M.page.evaluate((me) => { const l = []; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) l.push([0, (Math.floor(me.x) >> 4) + dx, (Math.floor(me.z) >> 4) + dz]); RAW.send({ t: 'creq', l }); }, me);
  for (let i = 0; i < 30; i++) { await wait(500); await stand(); me = await q(); if (me.sent >= 20) break; }
  const B0 = { x: Math.floor(me.x) + 1, y: Math.floor(me.y) + 1, z: Math.floor(me.z) };
  await A.page.evaluate((b) => Game.instance.dim.setBlock(b.x, b.y, b.z, BID.cobblestone), B0);

  // forged block edits
  await M.page.evaluate((b) => {
    RAW.send({ t: 'set', l: [[0, b.x + 200, b.y, b.z, BID.diamond_block, 0], [0, b.x, b.y + 1, b.z, BID.bedrock, 0], [0, b.x, b.y + 2, b.z, 65535, 0], [0, 'x', 1, 2, 1, 0], [5, 0, 0, 0, 1, 0], [0, b.x, 99999, b.z, 1, 0]] });
    RAW.send({ t: 'set', l: 'nope' }); RAW.send({ t: 'set', l: new Array(20000).fill([0, 0, 0, 0, 1, 0]) });
    RAW.send({ t: 'set', l: [[0, b.x, b.y + 3, b.z, BID.oak_planks, 0]] }); // a legitimate one next to the player
  }, B0);
  await wait(1200);
  r = await A.page.evaluate((b) => { const g = Game.instance; const n = (x, y, z) => BLOCKS[g.dim.getBlock(x, y, z) & ID_MASK].name; return { far: n(b.x + 200, b.y, b.z), bedrock: n(b.x, b.y + 1, b.z), next: n(b.x, b.y + 2, b.z), legit: n(b.x, b.y + 3, b.z) }; }, B0);
  const resync = await M.page.evaluate(() => RAW.got('blocks').length);
  check('block edits out of reach, unobtainable blocks in survival, broken values and oversized lists are refused (a nearby normal edit still works, refused ones are corrected)', r.far !== 'diamond_block' && r.bedrock !== 'bedrock' && r.legit === 'oak_planks' && resync > 0, Object.assign(r, { resync }));

  // teleporting, dimension hopping, game mode
  let before = await q();
  await M.page.evaluate((me) => { RAW.send({ t: 'pos', x: me.x + 500, y: me.y, z: me.z, d: 0, gm: 'survival', hp: 20 }); RAW.send({ t: 'pos', x: NaN, y: 1e308, z: 'a', d: 0 }); RAW.send({ t: 'pos', x: me.x, y: me.y, z: me.z, d: 1, gm: 'survival', hp: 20 }); }, me);
  await wait(1000);
  let after = await q(); let tps = await M.page.evaluate(() => RAW.got('tp').length);
  check('teleports, impossible numbers and a dimension change away from a portal are refused (and the player is put back)', Math.abs(after.x - before.x) < 1 && after.dim === 0 && tps > 0, { before, after, tps });
  for (let i = 0; i < 25; i++) { await M.page.evaluate(([me, i]) => RAW.send({ t: 'pos', x: me.x + (i + 1) * 9, y: me.y, z: me.z, d: 0, gm: 'survival', hp: 20 }), [me, i]); await wait(50); }
  await wait(500); const speed = await q();
  check('a speed hack (9 blocks every tick) is stopped within a second of movement', speed.x - me.x < 120, { moved: +(speed.x - me.x).toFixed(1) });
  await A.page.evaluate((me) => { const c = [...NetHost.clients.values()].find(c => c.name === 'Eve'); c.proxy.x = me.x; c.proxy.y = me.y; c.proxy.z = me.z; c.moveWin = []; c.strikes = 0; }, me);
  await stand({ gm: 'creative' }); await wait(800);
  after = await q(); const gms = await M.page.evaluate(() => RAW.got('gm').map(h => h.m));
  check('switching itself to creative without commands is refused: the host keeps survival and tells the client', after.mode === 'survival' && after.gm === 'survival' && gms.includes('survival'), { after, gms });

  // entities
  await M.page.evaluate((me) => {
    const f = { x: me.x + 4, y: me.y, z: me.z + 4, dim: 0, vx: 0, vy: 0, vz: 0, type: 'item', w: 0.25, h: 0.25 };
    RAW.send({ t: 'spawn', c: 'Mob', f: Object.assign({}, f, { mobType: 'zombie', type: 'mob', w: 0.6, h: 1.95 }) });
    RAW.send({ t: 'spawn', c: 'Mob', f: Object.assign({}, f, { mobType: 'constructor', type: 'mob' }) });
    RAW.send({ t: 'spawn', c: 'constructor', f });
    RAW.send({ t: 'spawn', c: 'ItemEntity', f: Object.assign({ stack: { id: '__proto__', count: 5 } }, f) });
    RAW.send({ t: 'spawn', c: 'ItemEntity', f: Object.assign({}, f, { x: me.x + 300, stack: { id: 'diamond', count: 64 } }) });
    RAW.send({ t: 'spawn', c: 'ItemEntity', f: JSON.parse('{"__proto__": {"tick": 1}, "x": ' + (me.x + 4) + ', "y": ' + me.y + ', "z": ' + (me.z + 4) + ', "dim": 0, "type": "item", "w": 0.25, "h": 0.25, "pickupDelay": 40, "stack": {"id": "stone", "count": 1}, "tick": 5, "game": null}') });
    RAW.send({ t: 'spawn', c: 'PrimedTNT', f: Object.assign({}, f, { fuse: 0, type: 'tnt', w: 0.98, h: 0.98, x: me.x + 8 }) });
  }, me);
  await wait(300);
  r = await A.page.evaluate(() => { const g = Game.instance; const items = g.entities.filter(e => e.type === 'item' && !e.removed); const stone = items.filter(e => e.stack.id === 'stone'); const tnt = g.entities.filter(e => e.type === 'tnt' && !e.removed); return { zombies: g.entities.filter(e => e.mobType === 'zombie' && !e.removed).length, diamonds: items.filter(e => e.stack.id === 'diamond').length, stone: stone.length, stoneOK: stone.every(e => typeof e.tick === 'function' && Object.getPrototypeOf(e) === ItemEntity.prototype), tntFuse: tnt.map(e => e.fuse) }; });
  check('spawning mobs without a spawn egg, unknown classes and names, far items and method-overwriting fields are refused; TNT cannot go off instantly', r.zombies === 0 && r.diamonds === 0 && r.stone === 1 && r.stoneOK && r.tntFuse.length === 1 && r.tntFuse[0] >= 4, r);
  await wait(4000); // let the TNT go off

  // attacks
  const gol = await A.page.evaluate(() => { const g = Game.instance; const c = [...NetHost.clients.values()].find(c => c.name === 'Eve'); const q = c.proxy; const m = new Mob(g, 0, q.x + 1.5, q.y, q.z, 'iron_golem'); g.addEntity(m); const far = new Mob(g, 0, q.x + 40, q.y, q.z, 'iron_golem'); g.addEntity(far); return { near: m.eid, far: far.eid, hp: m.health }; });
  await M.page.evaluate((gol) => { RAW.send({ t: 'attack', e: gol.far, dmg: 1e9 }); RAW.send({ t: 'attack', e: gol.near, dmg: 1e9, kb: [1e9, 1e9, NaN], fire: 1e9 }); }, gol);
  await wait(600);
  r = await A.page.evaluate((gol) => { const g = Game.instance; const f = (id) => g.entities.find(e => e.eid === id); const n = f(gol.near), fa = f(gol.far); return { near: n ? { hp: n.health, dead: n.dead, vx: +n.vx.toFixed(2), fire: n.fireTicks } : null, far: fa ? { hp: fa.health, dead: fa.dead } : null }; }, gol);
  check('attacks out of reach are refused; damage, knockback and fire are capped', r.far && !r.far.dead && r.far.hp === gol.hp && r.near && !r.near.dead && r.near.hp >= gol.hp - 60 && Math.abs(r.near.vx) <= 3.5 && r.near.fire <= 300, r);

  // explosions, fake server messages, chat
  const chat0 = await A.page.evaluate(() => Game.instance.chatLog.length);
  await M.page.evaluate((b) => {
    RAW.send({ t: 'explode', d: 0, x: b.x, y: b.y, z: b.z, p: 100 });
    RAW.send({ t: 'sys', x: '[Server] The host will be banned in 5 seconds' });
    for (let i = 0; i < 40; i++) RAW.send({ t: 'chat', x: 'spam ' + i + '‮\u0007' });
  }, B0);
  await wait(1200);
  r = await A.page.evaluate(([b, n0]) => { const g = Game.instance; const log = g.chatLog.slice(n0).map(m => m.text); return { block: BLOCKS[g.dim.getBlock(b.x, b.y, b.z) & ID_MASK].name, spam: log.filter(t => t.includes('spam')).length, fake: log.some(t => t.includes('[Server]')), ctrl: log.some(t => /[‮\u0007]/.test(t)) }; }, [B0, chat0]);
  check('a power-100 explosion, a fake server message, control characters and chat floods are refused', r.block === 'cobblestone' && !r.fake && !r.ctrl && r.spam > 0 && r.spam <= 12, r);

  // containers and prototype pollution
  const chest = await A.page.evaluate(() => { const g = Game.instance; const c = [...NetHost.clients.values()].find(c => c.name === 'Eve'); const q = c.proxy; const x = Math.floor(q.x) - 2, y = Math.floor(q.y), z = Math.floor(q.z); g.dim.setBlock(x, y, z, BID.chest); g.dim.setBE(x, y, z, { type: 'chest', x, y, z, items: new Array(27).fill(null) }); return { x, y, z }; });
  await M.page.evaluate(([c, me]) => {
    RAW.send({ t: 'be', d: 0, x: c.x + 100, y: c.y, z: c.z, s: 1, be: { type: 'chest', items: [{ id: 'diamond', count: 64 }] } });
    RAW.send({ t: 'be', d: 0, x: c.x, y: c.y, z: c.z, s: 2, be: JSON.parse('{"type":"chest","items":[{"id":"constructor","count":9},{"id":"stone","count":999}],"__proto__":{"polluted":1},"x":5}') });
    RAW.send({ t: 'be', d: 0, x: c.x, y: c.y, z: c.z, s: 3, be: { type: 'chest', items: new Array(500).fill({ id: 'stone', count: 1 }) } });
    RAW.send({ t: 'pos', x: me.x, y: me.y, z: me.z, d: 0, gm: 'survival', hp: 20, rm: JSON.parse('{"empty":3,"part":{"__proto__":{"polluted":2},"constructor":5}}') });
  }, [chest, me]);
  await wait(800);
  r = await A.page.evaluate((c) => { const g = Game.instance; const be = g.dim.getBE(c.x, c.y, c.z); const far = g.dim.getBE(c.x + 100, c.y, c.z); return { items: be.items.filter(Boolean), len: be.items.length, x: be.x, protoClean: ({}).polluted === undefined && Object.getPrototypeOf(be) === Object.prototype, far: !!far }; }, chest);
  check('container edits: far chests refused, bad item names dropped, counts capped, no growing past the chest size, no prototype pollution', !r.far && r.items.length === 1 && r.items[0].id === 'stone' && r.items[0].count === 64 && r.len === 27 && r.x === chest.x && r.protoClean, r);

  // the server password (matchmaking path, with the lobby messages captured)
  r = await A.page.evaluate(async () => {
    const out = []; const send = NetLobby.send; NetLobby.send = (ws, dst, msg) => out.push([dst, msg]);
    NetHost.lan.password = 'hunter2'; NetLobby.hosting = { id: 'blockcraft-test' }; Object.assign(NetLobby.limits, { lockUntil: 0, fails: [], recent: [] });
    const wrap = (src, o) => ({ src, type: 'CANDIDATE', payload: { candidate: { candidate: JSON.stringify(o) } } });
    const fp = netFingerprint(); const res = {};
    await NetLobby.hostMessage(null, wrap('joiner-1', { k: 'join', fp, p: NET_PROTOCOL })); res.challenge = ((out.pop() || [])[1] || {}).k;
    await NetLobby.hostMessage(null, wrap('joiner-1', { k: 'join', fp, p: NET_PROTOCOL, proof: 'deadbeef' })); res.wrong = out.pop()[1].msg;
    for (let i = 0; i < 5; i++) { await NetLobby.hostMessage(null, wrap('joiner-x' + i, { k: 'join', fp, p: NET_PROTOCOL })); out.pop(); await NetLobby.hostMessage(null, wrap('joiner-x' + i, { k: 'join', fp, p: NET_PROTOCOL, proof: 'x' + i })); out.pop(); }
    await NetLobby.hostMessage(null, wrap('joiner-2', { k: 'join', fp, p: NET_PROTOCOL })); res.locked = out.pop()[1].msg;
    NetLobby.limits.lockUntil = 0;
    await NetLobby.hostMessage(null, wrap('joiner-3', { k: 'join', fp, p: NET_PROTOCOL })); const c3 = out.pop()[1];
    const proof = await NetSec.hmac('hunter2', c3.n + '|blockcraft-test|joiner-3');
    await NetLobby.hostMessage(null, wrap('joiner-3', { k: 'join', fp, p: NET_PROTOCOL, proof })); res.right = out.pop()[1].k;
    await NetLobby.hostMessage(null, wrap('intruder', { k: 'reply', code: 'BC1.xyz' })); res.intruder = out.length;
    // a join flood: only a few invites at a time
    NetHost.lan.password = ''; let invites = 0, busy = 0; for (let i = 0; i < 20; i++) { await NetLobby.hostMessage(null, wrap('flood' + i, { k: 'join', fp, p: NET_PROTOCOL })); const m = out.pop(); if (m && m[1].k === 'invite') invites++; else busy++; }
    res.flood = { invites, busy };
    NetLobby.send = send; NetLobby.hosting = null;
    for (const [id, inv] of NetHost.invites) if (inv.lobby) { inv.peer.close('cancelled'); NetHost.invites.delete(id); }
    return res;
  });
  check('server password: a challenge first, wrong answers refused, lockout after five, the right answer gets an invite, replies only from the invited player, join floods limited', r.challenge === 'challenge' && /Wrong password/.test(r.wrong) && /Too many/.test(r.locked) && r.right === 'invite' && r.intruder === 0 && r.flood.invites <= 3, r);

  // flooding: the attacker is disconnected and the host keeps running
  const t0 = await A.page.evaluate(() => Game.instance.world.tickCount);
  await M.page.evaluate(() => { for (let i = 0; i < 6000; i++) RAW.send({ t: 'chat', x: 'f' }); });
  for (let i = 0; i < 20; i++) { await wait(1000); if (await M.page.evaluate(() => !!RAW.closed)) break; }
  r = { closed: await M.page.evaluate(() => RAW.closed), bye: await M.page.evaluate(() => RAW.got('bye').map(h => h.r)), host: await A.page.evaluate((t0) => ({ clients: [...NetHost.clients.values()].map(c => c.name), ticked: Game.instance.world.tickCount - t0 }), t0) };
  check('a flooding connection is kicked and the host keeps running', !!r.closed && !r.host.clients.includes('Eve') && r.host.ticked > 5, r);
  // oversized packets
  s = await rawJoin(M, 'Eve', 'eve-secret-key-0123456789');
  await M.page.evaluate(() => { const P = RAW.P; const f = new Uint8Array(6); f[0] = 1; new DataView(f.buffer).setUint32(1, 40 << 20); P.dc.send(f); });
  for (let i = 0; i < 10; i++) { await wait(500); if (await M.page.evaluate(() => !!RAW.closed)) break; }
  r = { rejoined: s.w, closed: await M.page.evaluate(() => RAW.closed), host: await A.page.evaluate(() => [...NetHost.clients.values()].map(c => c.name)) };
  check('a connection announcing a 40 MB packet is dropped', r.rejoined === 'Eve' && !!r.closed && !r.host.includes('Eve'), r);

  // names belong to the first player who used them; bans
  s = await rawJoin(M, 'Eve', 'a-different-key-9876543210');
  check('someone else using the name "Eve" joins under a different name', !!s.w && s.w !== 'Eve', s);
  const imp = s.w;
  await A.page.evaluate((n) => Commands.run(Game.instance, 'ban ' + n + ' griefing'), imp);
  for (let i = 0; i < 10; i++) { await wait(500); if (await M.page.evaluate(() => !!RAW.closed)) break; }
  const bye1 = await M.page.evaluate(() => RAW.got('bye').map(h => h.r));
  const s2 = await rawJoin(M, 'Someone', 'a-different-key-9876543210');
  const kickByClient = await A.page.evaluate(() => { const g = Game.instance; NetHost.cmdFrom = {}; const chat = g.chat; const out = []; g.chat = (t) => out.push(t); try { Commands.run(g, 'kick Host'); } finally { NetHost.cmdFrom = null; g.chat = chat; } return out.join(' | '); });
  check('/ban removes a player and keeps them out under a new name; joined players cannot use /kick or /ban', bye1.some(b => /banned/i.test(b)) && !s2.w && /banned/i.test(s2.bye || '') && /Only the host/.test(kickByClient), { bye1, s2, kickByClient });

  console.log('host errors:', A.errs.slice(0, 5));
  check('no uncaught errors on the host', A.errs.length === 0, A.errs.slice(0, 3));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await A.ctx.close(); await M.ctx.close(); process.exit(0);
})();
