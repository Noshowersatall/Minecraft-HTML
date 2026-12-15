const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 600) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 0 });
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true;
    window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    window.spawn = (t, dx, dz) => { const p = g.player; const x = p.x + dx, z = p.z + dz; const m = new Mob(g, p.dim, x, g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1, z, t); m.persistent = true; g.addEntity(m); return m; };
  });
  // --- loom ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const x = Math.floor(p.x) + 3, y = Math.floor(p.y), z = Math.floor(p.z);
    g.dim.setBlock(x, y, z, mkb(BID.loom, 0)); g.interactBlock({ x, y, z, v: g.dim.getBlock(x, y, z), face: 1 }); const scr = UI.screen;
    const d = UI.data; p.inv.fill(null); p.inv[0] = makeStack('white_banner', 2); p.inv[1] = makeStack('red_dye', 4); p.inv[2] = makeStack('flower_banner_pattern', 1);
    UI.quickMove({ c: 'inv', i: 0 }); UI.quickMove({ c: 'inv', i: 1 });
    const free = Loom.list(d).length; d.sel = Loom.list(d).indexOf('stripe_center'); UI.updateWS();
    UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: false }); const b1 = p.cursor; p.cursor = null;
    d.tmp[0] = JSON.parse(JSON.stringify(b1)); UI.quickMove({ c: 'inv', i: 2 }); UI.updateWS(); const withItem = Loom.list(d);
    UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: false }); const b2 = p.cursor; p.cursor = null;
    const buttons = document.querySelectorAll('.vwin div[title]').length;
    const tip = itemTooltipLines(b2).map(l => l.text);
    const noBrand = !BANNER_ALL.includes('mojang') && !BANNER_ALL.includes('creeper') && !BANNER_ALL.includes('piglin');
    return { scr, free, withItem, b1: b1 && b1.patterns, b2: b2 && b2.patterns, tip, noBrand, keptPattern: !!d.tmp[2] };
  });
  check('loom: free patterns without an item, the pattern item\'s own with one; layers stack; the pattern item stays', r.scr === 'loom' && r.free === 32 && r.withItem.length === 1 && r.withItem[0] === 'flower' && r.b2 && r.b2.length === 2 && r.b2[1].p === 'flower' && r.tip.some(t => /Pale Dog|Red/.test(t)) && r.noBrand && r.keptPattern, r);
  await page.evaluate(() => { const d = UI.data; d.tmp = [makeStack('white_banner', 1), makeStack('blue_dye', 1), null]; d.sel = 5; UI.updateWS(); UI.refresh(); });
  await H.shot(page, 'decor_loom');
  await page.evaluate(() => { UI.close(); if (UI.screen) UI.close(); });
  // --- placing, drawing and breaking a patterned banner ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const bx = Math.floor(p.x), by = Math.floor(p.y) - 1, bz = Math.floor(p.z) - 3;
    const st = makeStack('white_banner', 1); st.patterns = [{ p: 'stripe_center', c: 'red' }, { p: 'border', c: 'black' }, { p: 'gradient', c: 'blue' }];
    p.inv[0] = st; p.selected = 0; p.yaw = Math.PI; p.pitch = 0;
    g.tryPlace({ x: bx, y: by, z: bz, v: dim.getBlock(bx, by, bz), face: 5, p: [bx + 0.5, by + 1, bz + 0.5] }, st, 'main');
    const be = Banners.be(dim, bx, by + 1, bz); const placed = BLOCKS[dim.getBlock(bx, by + 1, bz) & ID_MASK].name;
    // a plain banner beside it for comparison
    dim.setBlock(bx + 2, by + 1, bz, mkb(BID.white_banner, 8));
    window.BANNER_AT = [bx, by + 1, bz];
    return { placed, be: be && be.patterns.length };
  });
  check('a patterned banner places with its patterns', r.placed === 'white_banner' && r.be === 3, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; p.yaw = 0; p.pitch = -0.1; p.z += 0; T(5); });
  await H.shot(page, 'decor_banner');
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const [x, y, z] = BANNER_AT; const n0 = g.entities.filter(e => e.type === 'item').length;
    g.breakBlockAt(x, y, z, true); const drop = g.entities.filter(e => e.type === 'item' && e.stack.id === 'white_banner').pop();
    // copying and washing
    const src = Object.assign({}, drop.stack, { count: 1 }); const copy = SpecialRecipes.match([src, makeStack('white_banner', 1)]);
    const cx = Math.floor(p.x) - 3, cy = Math.floor(p.y), cz = Math.floor(p.z); g.dim.setBlock(cx, cy, cz, mkb(BID.water_cauldron, 3)); p.inv[0] = JSON.parse(JSON.stringify(src)); p.selected = 0;
    g.interactBlock({ x: cx, y: cy, z: cz, v: g.dim.getBlock(cx, cy, cz), face: 1 });
    return { drop: drop && drop.stack.patterns && drop.stack.patterns.length, copy: copy && copy.patterns && copy.patterns.length, washed: p.inv[0] && (p.inv[0].patterns || []).length, level: Cauldrons.level(g.dim.getBlock(cx, cy, cz)) };
  });
  check('breaking keeps the patterns; copying with a blank banner; a cauldron washes off the top layer', r.drop === 3 && r.copy === 3 && r.washed === 2 && r.level === 2, r);
  // --- lectern book drawn, glow frame, map in a frame ---
  await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; for (const e of g.entities) if (e.type === 'item') e.removed = true; const [bnx, bny, bnz] = BANNER_AT; dim.setBlock(bnx + 2, bny, bnz, 0);
    const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z) - 4;
    dim.setBlock(x - 1, y, z, mkb(BID.lectern, 0)); const be = Lectern.get(dim, x - 1, y, z); be.items[0] = { id: 'written_book', count: 1, title: 'T', author: 'A', pages: ['x'] }; Lectern.setHasBook(dim, be);
    for (let dx = 1; dx <= 3; dx++) for (let dy = 0; dy <= 2; dy++) dim.setBlock(x + dx, y + dy, z - 1, mkb(BID.stone, 0));
    // a glow frame with a diamond, a plain frame with a map
    p.inv[0] = makeStack('glow_item_frame', 1); p.selected = 0; g.useItem(p.inv[0], { x: x + 1, y: y + 1, z: z - 1, v: dim.getBlock(x + 1, y + 1, z - 1), face: 1 }, 'main');
    const gf = g.entities.find(e => e.type === 'item_frame' && e.glow); if (gf) g.interactEntity(gf, makeStack('diamond', 1));
    const mid = Maps.create(g, p.x, p.z, 0, p.dim); const md = Maps.get(g, mid); for (let i = 0; i < 128 * 128; i++) md.px[i] = Maps.rgb565(((i >> 7) * 2) << 16 | ((i & 127) * 2) << 8 | 0x40); md.dirty = true;
    p.inv[0] = makeStack('item_frame', 1); g.useItem(p.inv[0], { x: x + 3, y: y + 1, z: z - 1, v: dim.getBlock(x + 3, y + 1, z - 1), face: 1 }, 'main');
    const mf = g.entities.find(e => e.type === 'item_frame' && !e.glow); if (mf) g.interactEntity(mf, makeStack('filled_map', 1, { map: mid }));
    p.yaw = 0; p.pitch = -0.15; T(3);
    window.FR = { glow: !!gf, gitem: gf && gf.item && gf.item.id, map: mf && mf.item && mf.item.id };
  });
  await H.shot(page, 'decor_frames');
  r = await page.evaluate(() => { const g = Game.instance; const s = g.serializeEntity(g.entities.find(e => e.type === 'item_frame' && e.glow)); return Object.assign({}, FR, { saved: s && s.gl, err: [g._lbErr, g._bnErr, g._frErr, g._leErr].filter(Boolean) }); });
  check('glow item frame places and holds an item, saves as glow; a map goes in a frame', r.glow && r.gitem === 'diamond' && r.map === 'filled_map' && r.saved === 1 && !r.err.length, r);
  // --- leads ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob) e.removed = true; T(1);
    const c = spawn('cow', 2, 2); p.inv[0] = makeStack('lead', 2); p.selected = 0; g.interactEntity(c, p.inv[0]);
    const tied = c.leash === p; const leads = p.inv[0] && p.inv[0].count;
    p.x += 8; T(40); const dist = Math.hypot(c.x - p.x, c.z - p.z);
    const fx = Math.floor(p.x) + 2, fy = Math.floor(p.y), fz = Math.floor(p.z); g.dim.setBlock(fx, fy, fz, mkb(BID.oak_fence, 0)); c.x = fx + 1.5; c.z = fz + 0.5; c.y = fy;
    g.interactBlock({ x: fx, y: fy, z: fz, v: g.dim.getBlock(fx, fy, fz), face: 1 }); const knot = c.leash && c.leash.type;
    const saved = g.serializeEntity(c);
    c.x = fx + 20; T(2); const snapped = !c.leash; const dropped = g.entities.some(e => e.type === 'item' && e.stack.id === 'lead');
    const v = spawn('villager', -2, 0); const villagerOk = Leash.can(v);
    const n = spawn('pig', 0, 2); n.customName = 'Bacon';
    return { tied, leads, dist, knot, lk: saved && saved.lk, snapped, dropped, villagerOk };
  });
  check('leads: tie an animal, it follows when pulled, ties to a fence knot (saved), snaps beyond 10 blocks; villagers refuse', r.tied && r.leads === 1 && r.dist < 7.5 && r.knot === 'leash_knot' && r.lk && r.snapped && r.dropped && !r.villagerOk, r);
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const n = g.entities.find(e => e.customName === 'Bacon'); p.x = n.x; p.z = n.z + 3; p.yaw = 0; p.pitch = -0.35; T(2); const el = document.querySelector('.nametag'); return { shown: el && el.style.display !== 'none', text: el && el.textContent }; });
  check('a named mob shows its name when looked at', r.shown && r.text === 'Bacon', r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
