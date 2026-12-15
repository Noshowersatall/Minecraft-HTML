const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '42' });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; window.CMD = (s) => { const out = []; const c = g.chat; g.chat = (m) => out.push(m); try { Commands.run ? Commands.run(g, s) : Commands.execute(g, s); } finally { g.chat = c; } return out; }; });
  const goto = async (x, z, y) => {
    await page.evaluate(([x, z, y]) => { const p = Game.instance.player; p.flying = true; p.x = x + 0.5; p.z = z + 0.5; p.y = y || 100; p.vx = p.vy = p.vz = 0; }, [x, z, y]);
    for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); const ok = await page.evaluate(([x, z]) => { const d = Game.instance.dim; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = d.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c || !c.ready) return false; } return true; }, [x, z]); if (ok) break; }
    await page.waitForTimeout(1500);
  };
  const where = await page.evaluate(() => { const g = Game.instance; const o = {}; for (const k of ['desert_pyramid', 'jungle_pyramid', 'igloo', 'shipwreck', 'trail_ruins', 'village']) { const t = BlockLogic.Locate.find(g, k, 0, 0); o[k] = t && [t.x, t.z]; } return o; });
  const cmd = await page.evaluate(() => { const g = Game.instance; const out = []; const c = g.chat; g.chat = (m) => out.push(m); try { for (const k of Object.keys(Commands)) if (typeof Commands[k] === 'function' && /^(run|execute|exec|runCommand)$/.test(k)) { Commands[k](g, 'locate structure minecraft:igloo'); break; } } finally { g.chat = c; } return out; });
  check('/locate structure finds each structure', where.desert_pyramid && where.jungle_pyramid && where.igloo && where.shipwreck && where.trail_ruins && cmd.some(s => /nearest minecraft:igloo is at/.test(s)), { where, cmd });
  // ---- desert pyramid ----
  const L = (kind) => page.evaluate((kind) => { const g = Game.instance; const t = BlockLogic.Locate.find(g, kind, 0, 0); const wg = g.worldGen; const def = OWS.defs.find(d => d.name === kind); for (const L of OWS.near(wg, t.x - 40, t.z - 40, t.x + 40, t.z + 40)) if (L.kind === kind) return { x0: L.x0, y0: L.y0, z0: L.z0, rot: L.rot, w: L.w, d: L.d, code: L.code, basement: L.basement, depth: L.depth, part: L.part, rooms: L.rooms, beached: L.beached }; return null; }, kind);
  let P = await L('desert_pyramid'); await goto(P.x0 + 10, P.z0 + 10, P.y0 + 20);
  let r = await page.evaluate((P) => {
    const g = Game.instance; const d = g.dim; const loc = (x, y, z) => { const r = P.rot, w = P.w, dd = P.d; const X = r === 0 ? P.x0 + x : r === 1 ? P.x0 + (dd - 1 - z) : r === 2 ? P.x0 + (w - 1 - x) : P.x0 + z; const Z = r === 0 ? P.z0 + z : r === 1 ? P.z0 + x : r === 2 ? P.z0 + (dd - 1 - z) : P.z0 + (w - 1 - x); return [X, P.y0 + y, Z]; };
    window.LOC = loc; const n = (x, y, z) => BLOCKS[d.getBlock(...loc(x, y, z)) & ID_MASK].name;
    const chests = []; for (const [x, z] of [[8, 10], [12, 10], [10, 8], [10, 12]]) { const be = d.getBE(...loc(x, -11, z)); chests.push(be && (be.items || []).filter(Boolean).length); }
    let sus = 0; for (let x = 13; x <= 19; x++) for (let z = 13; z <= 19; z++) for (let y = -4; y <= 0; y++) if (n(x, y, z) === 'suspicious_sand') sus++;
    return { center: n(10, 0, 10), plate: n(10, -11, 10), tnt: n(10, -13, 10), tower: n(0, 5, 0), chests, sus };
  }, P);
  check('desert pyramid: blue terracotta over the shaft, a pressure plate over TNT, four loot chests, suspicious sand in the cellar', r.center === 'blue_terracotta' && r.plate === 'stone_pressure_plate' && r.tnt === 'tnt' && r.tower === 'sandstone' && r.chests.every(n => n > 0) && r.sus >= 3, r);
  await page.evaluate((P) => { const g = Game.instance; const p = g.player; const [X, Y, Z] = LOC(10, 6, -12); p.x = X + 0.5; p.y = Y; p.z = Z + 0.5; const [cx, , cz] = LOC(10, 0, 10); p.yaw = Math.atan2(-(cx - p.x), -(cz - p.z)); p.pitch = -0.2; T(2); }, P);
  await page.waitForTimeout(1500); await H.shot(page, 'ow_pyramid');
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const d = g.dim; const [X, Y, Z] = LOC(10, -11, 10); p.gamemode = 'survival'; p.flying = false; p.x = X + 0.5; p.y = Y; p.z = Z + 0.5; T(3); const plate = (d.getBlock(X, Y, Z) >>> META_SHIFT) & 1; const tnt = BLOCKS[d.getBlock(X, Y - 2, Z) & ID_MASK].name; const primed = g.entities.filter(e => e.type === 'tnt').length; for (const e of g.entities) if (e.type === 'tnt') e.removed = true; p.gamemode = 'creative'; p.flying = true; p.y += 30; return { plate, tnt, primed }; });
  check('stepping on the pressure plate lights the TNT', r.plate === 1 && r.primed >= 1, r);
  // ---- jungle temple ----
  P = await L('jungle_pyramid'); await goto(P.x0 + 6, P.z0 + 7, P.y0 + 20);
  r = await page.evaluate((P) => {
    const g = Game.instance; const d = g.dim; const loc = (x, y, z) => { const r = P.rot, w = P.w, dd = P.d; const X = r === 0 ? P.x0 + x : r === 1 ? P.x0 + (dd - 1 - z) : r === 2 ? P.x0 + (w - 1 - x) : P.x0 + z; const Z = r === 0 ? P.z0 + z : r === 1 ? P.z0 + x : r === 2 ? P.z0 + (dd - 1 - z) : P.z0 + (w - 1 - x); return [X, P.y0 + y, Z]; };
    window.LOC = loc; const n = (x, y, z) => BLOCKS[d.getBlock(...loc(x, y, z)) & ID_MASK].name; const m = (x, y, z) => d.getBlock(...loc(x, y, z)) >>> META_SHIFT;
    const hooks = [m(1, -3, 8), m(3, -3, 8)].map(v => !!(v & 4)); const disp = d.getBE(...loc(4, -2, 8)); const arrows0 = disp && disp.items.filter(Boolean).reduce((a, s) => a + s.count, 0);
    // walk into the tripwire
    const p = g.player; const [X, Y, Z] = loc(2, -3, 8); p.flying = false; p.x = X + 0.5; p.y = Y; p.z = Z + 0.5; T(2);
    const powered = [m(1, -3, 8), m(3, -3, 8)].map(v => !!(v & 8)); T(6); const flying = g.entities.filter(e => e.type === 'arrow').length; const arrows1 = disp.items.filter(Boolean).reduce((a, s) => a + s.count, 0);
    p.y += 30; p.flying = true; T(30); const off = !(m(1, -3, 8) & 8);
    for (const e of g.entities) if (e.type === 'arrow') e.removed = true;
    // the lever puzzle
    const be = d.getBE(...loc(9, -1, 11)); const code = be && be.code; const doorBefore = n(7, -3, 10);
    const hit = (x) => { const [X, Y, Z] = loc(x, -2, 12); return { x: X, y: Y, z: Z, v: d.getBlock(X, Y, Z), face: 1 }; };
    for (let i = 0; i < 3; i++) if (code[i]) g.interactBlock(hit(8 + i));
    const doorAfter = n(7, -3, 10); const hidden = d.getBE(...loc(9, -3, 9));
    // shears disarm a string
    const [wx, wy, wz] = loc(7, -3, 3); p.inv[0] = makeStack('shears', 1); p.selected = 0; g.breakBlockAt(wx, wy, wz, true); const after = [m(7, -3, 1), m(7, -3, 5)].map(v => v & 12);
    return { hooks, arrows0, powered, flying, arrows1, off, code, doorBefore, doorAfter, hidden: hidden && (hidden.items || []).filter(Boolean).length, after };
  }, P);
  check('jungle temple: stepping into the tripwire powers both hooks and the dispensers fire; it resets', r.hooks.every(Boolean) && r.powered.every(Boolean) && r.arrows1 < r.arrows0 && r.off, r);
  check('jungle temple: the right levers open the wall to the hidden chest; a string cut with shears just detaches the hooks', r.doorBefore === 'mossy_cobblestone' && r.doorAfter === 'air' && r.hidden > 0 && r.after.every(v => v === 0), r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const [X, Y, Z] = LOC(6, 5, -10); p.x = X + 0.5; p.y = Y; p.z = Z + 0.5; const [cx, , cz] = LOC(6, 0, 7); p.yaw = Math.atan2(-(cx - p.x), -(cz - p.z)); p.pitch = -0.15; T(2); });
  await page.waitForTimeout(1500); await H.shot(page, 'ow_jungle');
  // ---- igloo ----
  P = await L('igloo'); await goto(P.x0 + 3, P.z0 + 4, P.y0 + 10);
  r = await page.evaluate((P) => {
    const g = Game.instance; const d = g.dim; const loc = (x, y, z) => { const r = P.rot, w = P.w, dd = P.d; const X = r === 0 ? P.x0 + x : r === 1 ? P.x0 + (dd - 1 - z) : r === 2 ? P.x0 + (w - 1 - x) : P.x0 + z; const Z = r === 0 ? P.z0 + z : r === 1 ? P.z0 + x : r === 2 ? P.z0 + (dd - 1 - z) : P.z0 + (w - 1 - x); return [X, P.y0 + y, Z]; };
    window.LOC = loc; const n = (x, y, z) => BLOCKS[d.getBlock(...loc(x, y, z)) & ID_MASK].name;
    const mobs = {}; for (const e of g.entities) if (e.isMob && Math.abs(e.x - P.x0) < 20 && Math.abs(e.z - P.z0) < 20) mobs[e.mobType] = (mobs[e.mobType] || 0) + 1;
    const yb = -1 - P.depth; const ch = P.basement ? d.getBE(...loc(7, yb, 1)) : null; const br = P.basement ? d.getBE(...loc(-1, yb, 0)) : null;
    return { basement: P.basement, dome: n(3, 4, 3), bed: n(1, 0, 2), trap: n(3, -1, 3), chest: ch && (ch.items || []).filter(Boolean).map(s => s.id), brew: br && br.items[0] && br.items[0].potion, mobs };
  }, P);
  check('igloo: a snow dome with a bed; with a basement: trapdoor, chest with a golden apple, the weakness potion, a villager and a zombie villager', r.dome === 'snow_block' && r.bed === 'red_bed' && (!r.basement || (r.trap === 'oak_trapdoor' && r.chest.includes('golden_apple') && r.brew === 'weakness' && r.mobs.villager && r.mobs.zombie_villager)), r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const [X, Y, Z] = LOC(3, 3, 14); p.x = X + 0.5; p.y = Y; p.z = Z + 0.5; const [cx, , cz] = LOC(3, 0, 3); p.yaw = Math.atan2(-(cx - p.x), -(cz - p.z)); p.pitch = -0.25; T(2); });
  await page.waitForTimeout(1500); await H.shot(page, 'ow_igloo');
  // ---- shipwreck ----
  P = await L('shipwreck'); await goto(P.x0 + 4, P.z0 + 12, P.y0 + 12);
  r = await page.evaluate((P) => {
    const g = Game.instance; const d = g.dim; const out = []; const c = {};
    for (const ch of d.chunks.values()) for (const be of ch.blockEntities.values()) if (be.type === 'chest' && Math.abs(be.x - P.x0 - 4) < 30 && Math.abs(be.z - P.z0 - 13) < 30) out.push((be.items || []).filter(Boolean).map(s => s.id + (s.treasure ? '*' : '')));
    for (let x = -2; x < 30; x++) for (let z = -2; z < 30; z++) for (let y = -2; y < 20; y++) { const nm = BLOCKS[d.getBlock(P.x0 + x, P.y0 + y, P.z0 + z) & ID_MASK].name; if (/planks|_log|fence|chest/.test(nm)) c[nm] = (c[nm] || 0) + 1; }
    const p = g.player; p.x = P.x0 + 4 + (P.rot & 1 ? 0 : 12); p.z = P.z0 + 13 + (P.rot & 1 ? 12 : 0); p.y = P.y0 + 8; p.yaw = Math.atan2(-(P.x0 + 4 - p.x), -(P.z0 + 13 - p.z)); p.pitch = -0.3; T(2);
    return { part: P.part, beached: P.beached, chests: out, c };
  }, P);
  check('a shipwreck: a wooden hull with chests of shipwreck loot', Object.keys(r.c).some(k => /planks/.test(k)) && r.chests.length >= 1 && r.chests.some(x => x.length > 0), r);
  await page.waitForTimeout(1500); await H.shot(page, 'ow_shipwreck');
  // ---- trail ruins and brushing ----
  P = await L('trail_ruins'); await goto(P.rooms[0].x + 2, P.rooms[0].z + 2, P.rooms[0].yb + 20);
  r = await page.evaluate((P) => {
    const g = Game.instance; const d = g.dim; let sus = null, n = 0;
    for (const R of P.rooms) for (let x = R.x; x < R.x + R.w; x++) for (let z = R.z; z < R.z + R.d; z++) for (let y = R.yb; y <= R.yb + 2; y++) if ((d.getBlock(x, y, z) & ID_MASK) === BID.suspicious_gravel) { n++; if (!sus) sus = [x, y, z]; }
    if (!sus) return { n };
    const [x, y, z] = sus; for (let k = 1; k <= 4; k++) d.setBlock(x, y + k, z, 0);
    const p = g.player; p.gamemode = 'survival'; p.flying = false; p.x = x + 0.5; p.y = y + 1; p.z = z + 0.5 + 0.0; p.pitch = -Math.PI / 2 + 0.01; p.inv[0] = makeStack('brush', 1); p.selected = 0;
    g.mouse.r = true; const states = []; for (let i = 0; i < 60; i++) { g.tickUse(); g.world.tickCount++; if (i % 10 === 6) states.push((d.getBlock(x, y, z) >>> META_SHIFT) & 3); }
    const mid = BLOCKS[d.getBlock(x, y, z) & ID_MASK].name; const be = d.getBE(x, y, z); const item = be && be.item && be.item.id;
    for (let i = 0; i < 60; i++) { g.tickUse(); g.world.tickCount++; }
    g.mouse.r = false; const done = BLOCKS[d.getBlock(x, y, z) & ID_MASK].name; const drop = g.entities.filter(e => e.type === 'item').map(e => e.stack.id);
    const dmg = p.inv[0] && p.inv[0].damage; p.gamemode = 'creative';
    return { n, states, mid, item, done, drop, dmg };
  }, P);
  check('trail ruins: buried rooms with suspicious gravel; brushing it reveals an item in stages and leaves gravel', r.n >= 3 && r.mid === 'suspicious_gravel' && r.states[r.states.length - 1] >= 2 && r.done === 'gravel' && r.drop.includes(r.item) && r.dmg === 1, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; p.pitch = -0.6; p.y += 6; p.flying = true; T(2); });
  await H.shot(page, 'ow_ruins');
  // ---- tripwire building by hand ----
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x) + 6, y = Math.floor(p.y) + 20, z = Math.floor(p.z);
    for (let i = -1; i <= 5; i++) for (let k = -1; k <= 2; k++) d.setBlock(x + i, y + k, z, i === -1 || i === 5 ? BID.stone : 0);
    for (let i = -1; i <= 5; i++) d.setBlock(x + i, y - 1, z, BID.stone);
    p.gamemode = 'survival';
    g.tryPlace({ x: x - 1, y, z, v: BID.stone, face: 3, p: [x, y + 0.5, z + 0.5] }, makeStack('tripwire_hook', 1), 'main');
    g.tryPlace({ x: x + 5, y, z, v: BID.stone, face: 2, p: [x + 5, y + 0.5, z + 0.5] }, makeStack('tripwire_hook', 1), 'main');
    for (let i = 1; i <= 3; i++) g.tryPlace({ x: x + i, y: y - 1, z, v: BID.stone, face: 5, p: [x + i + 0.5, y, z + 0.5] }, makeStack('string', 1), 'main');
    const st = vanillaState(BLOCKS[BID.tripwire_hook], d.getBlock(x, y, z)).props, ws = vanillaState(BLOCKS[BID.tripwire], d.getBlock(x + 2, y, z), (a, b, c) => d.getBlock(x + 2 + a, y + b, z + c)).props;
    d.setBlock(x + 2, y + 1, z, 0); d.setBlock(x + 5, y + 1, z, BID.redstone_lamp);
    const it = new ItemEntity(g, d.id, x + 2.5, y + 0.05, z + 0.5, makeStack('stone', 1)); it.pickupDelay = 100; g.addEntity(it); it.vx = it.vy = it.vz = 0; T(20);
    const on = !!((d.getBlock(x, y, z) >>> META_SHIFT) & 8); const iy = it.y - y; it.removed = true; T(25); const offAfter = !((d.getBlock(x, y, z) >>> META_SHIFT) & 8);
    p.gamemode = 'creative';
    return { st, ws, on, offAfter, iy };
  });
  check('hand-built tripwire: two hooks and string attach; an item on the string clicks the hooks on, then off', r.st.attached === true && r.ws.attached === true && r.ws.east === true && r.ws.west === true && r.on && r.offAfter, r);
  // ---- buried treasure and the treasure map (another seed with a beach close by) ----
  await page.evaluate(async () => { await Game.instance.exitWorld(); });
  await page.waitForTimeout(1500);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '2024' });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  const bt = await page.evaluate(() => { const g = Game.instance; const t = BuriedTreasure.nearest(g.worldGen, 0, 0, 60); return t; });
  await goto(bt.x, bt.z, 90);
  r = await page.evaluate((bt) => {
    const g = Game.instance; const d = g.dim; let chest = null; for (let y = 120; y > 0; y--) if ((d.getBlock(bt.x, y, bt.z) & ID_MASK) === BID.chest) { chest = d.getBE(bt.x, y, bt.z); break; }
    const items = chest && (chest.items || []).filter(Boolean).map(s => s.id);
    // a map rolled near here points at it
    fillLoot; const be = { x: bt.x + 200, z: bt.z + 100, y: 60, loot: 'shipwreck_map', lootSeed: 5 }; fillLoot(be); const map = be.items.filter(Boolean).find(s => s.id === 'filled_map');
    const md = map && Maps.get(g, map.map); return { items, map: map && map.treasure, name: map && itemName('filled_map', map), target: md && md.targets && md.targets[0], bt };
  }, bt);
  check('buried treasure: a chest under the beach with the heart of the sea; shipwreck map chests hold a buried treasure map marked with an X there', r.items && r.items.includes('heart_of_the_sea') && r.map && r.name === 'Buried Treasure Map' && r.target && r.target.x === bt.x && r.target.z === bt.z, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const s = g.dim; for (const ch of s.chunks.values()) for (const be of ch.blockEntities.values()) {} ; const m = Object.keys(Maps.all(g)).pop(); p.inv[0] = makeStack('filled_map', 1, { map: +m, treasure: true }); p.selected = 0; p.offhand = null; p.pitch = 0; g.thirdPerson = 0; T(2); });
  await page.waitForTimeout(800); await H.shot(page, 'ow_map');
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
