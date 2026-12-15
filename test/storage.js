const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 600) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 2 });
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true;
    window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    window.spawn = (t, dx, dz) => { const p = g.player; const x = p.x + dx, z = p.z + dz; const m = new Mob(g, p.dim, x, g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1, z, t); m.persistent = true; g.addEntity(m); return m; };
  });
  // --- double chests ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const x = Math.floor(p.x) - 1, y = Math.floor(p.y), z = Math.floor(p.z) - 3;
    p.yaw = 0; p.pitch = -0.3; // facing north: the chests face the player (south)
    const place = (xx) => { p.inv[0] = makeStack('chest', 1); p.selected = 0; return g.tryPlace({ x: xx, y: y - 1, z, v: dim.getBlock(xx, y - 1, z), face: 5, p: [xx + 0.5, y, z + 0.5] }, p.inv[0], 'main'); };
    place(x); place(x + 1);
    const a = dim.getBlock(x, y, z), b = dim.getBlock(x + 1, y, z);
    const types = [ChestPair.type(a), ChestPair.type(b)], faces = [ChestPair.facing(a), ChestPair.facing(b)];
    g.interactBlock({ x, y, z, v: a, face: 1 }); const scr = UI.screen, n = UI.data.be.items.length, dbl = UI.data.be.double, slots = document.querySelectorAll('.vslot').length;
    UI.data.be.items[0] = makeStack('diamond', 5); UI.data.be.items[40] = makeStack('emerald', 3);
    const firstHalf = ChestPair.be(dim, ...(ChestPair.type(a) === 2 ? [x, y, z] : [x + 1, y, z])).items[0], second = ChestPair.be(dim, ...(ChestPair.type(a) === 2 ? [x + 1, y, z] : [x, y, z])).items[13];
    const st = vanillaState(BLOCKS[BID.chest], a).props;
    window.CH = [x, y, z];
    return { types, faces, scr, n, dbl, slots, first: firstHalf && firstHalf.id, second: second && second.id, st };
  });
  check('two chests side by side join: left and right halves, one 54-slot screen spread over both', r.types.sort().join() === '1,2' && r.faces[0] === r.faces[1] && r.scr === 'chest' && r.n === 54 && r.dbl && r.slots >= 90 && r.first === 'diamond' && r.second === 'emerald', r);
  await H.shot(page, 'storage_dchest_ui');
  await page.evaluate(() => { UI.close(); if (UI.screen) UI.close(); T(2); });
  await H.shot(page, 'storage_dchest');
  r = await page.evaluate(() => {
    const g = Game.instance; const dim = g.dim; const [x, y, z] = CH;
    // a hopper under one half fills from the whole chest
    dim.setBlock(x + 1, y - 1, z, mkb(BID.hopper, 0)); const hb = containerAt(dim, x + 1, y - 1, z); T(200); const pulled = (hb.items.filter(Boolean).reduce((a, s) => a + s.count, 0));
    g.breakBlockAt(x, y, z, true); const left = ChestPair.type(dim.getBlock(x + 1, y, z));
    return { pulled, left };
  });
  check('a hopper pulls from the double chest; breaking one half leaves a single chest', r.pulled >= 5 && r.left === 0, r);
  // --- shields ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob) e.removed = true;
    p.inv.fill(null); p.offhand = makeStack('shield', 1); p.health = 20; p.yaw = 0; // facing north (-z)
    const zz = spawn('zombie', 0, -1.5); zz.noAI = true;
    g.mouse.r = true; g.useItem(p.offhand, null, 'off'); for (let i = 0; i < 6; i++) g.tickUse();
    const up = Shield.blocking(p);
    const z0 = zz.vz; const blocked = !p.hurt(5, 'mob', false, zz); const hp1 = p.health, dmg = p.offhand && p.offhand.damage, kb = zz.vz - z0;
    // from behind it goes through
    zz.z = p.z + 1.5; const hit = p.hurt(5, 'mob', false, zz); const hp2 = p.health;
    // fall damage is never blocked
    const fall = p.hurt(2, 'fall', false, null);
    g.mouse.r = false; g.tickUse(); const down = !Shield.blocking(p);
    const key = stackMeshKey(p.offhand); const im = VItemModels.get('shield', null, 'blocking');
    return { up, blocked, hp1, dmg, kb, hit, hp2, fall, down, key, quads: im && im.quads && im.quads.length };
  });
  check('a raised shield blocks hits from in front (durability 1 + damage, knockback), not from behind or falls', r.up && r.blocked && r.hp1 === 20 && r.dmg === 6 && r.kb < 0 && r.hit && r.hp2 < 20 && r.down && r.quads > 0, r);
  r = await page.evaluate(() => {
    const grid = [makeStack('shield', 1), Object.assign(makeStack('red_banner', 1), { patterns: [{ p: 'cross', c: 'white' }] })];
    const out = SpecialRecipes.match(grid); return { base: out && out.baseColor, pat: out && out.patterns && out.patterns[0].p, tip: out && itemTooltipLines(out).map(l => l.text), icon: !!(out && Icons.forStack(out)) };
  });
  check('shield + banner: the shield takes the banner colour and patterns', r.base === 'red' && r.pat === 'cross' && r.tip.some(t => /Red/.test(t)) && r.icon, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob) e.removed = true; p.offhand = makeStack('shield', 1); p.inv[0] = makeStack('iron_sword', 1); p.selected = 0; g.mouse.r = true; g.useItem(p.offhand, null, 'off'); for (let i = 0; i < 6; i++) g.tickUse(); });
  await H.shot(page, 'storage_shield');
  await page.evaluate(() => { const g = Game.instance; g.mouse.r = false; g.tickUse(); });
  // --- minecarts with a chest, a hopper, TNT; activator rails ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const y = Math.floor(p.y), z0 = Math.floor(p.z) + 3, x0 = Math.floor(p.x) - 4;
    for (let i = 0; i < 9; i++) dim.setBlock(x0 + i, y, z0, mkb(BID.rail, 1));
    const put = (id, i) => { p.inv[0] = makeStack(id, 1); p.selected = 0; g.useItem(p.inv[0], { x: x0 + i, y, z: z0, v: dim.getBlock(x0 + i, y, z0), face: 5 }, 'main'); return g.entities.filter(e => e.type === 'minecart').pop(); };
    const cc = put('chest_minecart', 1), hc = put('hopper_minecart', 4), tc = put('tnt_minecart', 7);
    g.interactEntity(cc, null); const scr = UI.screen; UI.data.be.items[3] = makeStack('gold_ingot', 7); UI.close(); if (UI.screen) UI.close();
    // the hopper cart picks up an item lying on its rail
    const it = new ItemEntity(g, p.dim, hc.x, hc.y + 0.3, hc.z, makeStack('apple', 2)); it.pickupDelay = 0; g.addEntity(it); T(10);
    const picked = hc.items.some(s => s && s.id === 'apple');
    const saved = g.serializeEntity(cc);
    return { kinds: [cc.kind, hc.kind, tc.kind], scr, saved: saved && saved.k + ':' + (saved.it && saved.it[3] && saved.it[3].id), picked, x0, y, z0 };
  });
  check('chest, hopper and TNT minecarts place on rails; the chest cart opens and saves its items; the hopper cart picks up items', r.kinds.join() === 'chest,hopper,tnt' && r.scr === 'chest' && r.saved === 'chest:gold_ingot' && r.picked, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; p.yaw = Math.PI; p.pitch = -0.4; T(2); });
  await H.shot(page, 'storage_carts');
  r = await page.evaluate(({ x0, y, z0 }) => {
    const g = Game.instance; const dim = g.dim; const tc = g.entities.find(e => e.type === 'minecart' && e.kind === 'tnt');
    // an activator rail under the TNT cart, powered by a redstone block
    const ax = Math.floor(tc.x); dim.setBlock(ax, y, z0, mkb(BID.activator_rail, 1)); dim.setBlock(ax, y - 1, z0, mkb(BID.redstone_block, 0)); RS.update(dim, ax, y, z0);
    const on = !!((dim.getBlock(ax, y, z0) >>> META_SHIFT) & 8); T(2); const fuse = tc.fuse; const st = vanillaState(BLOCKS[BID.activator_rail], dim.getBlock(ax, y, z0)).props;
    T(90); return { on, fuse, gone: tc.removed, st };
  }, r);
  check('activator rail: powered by redstone, it lights the TNT cart, which explodes', r.on && r.fuse > 70 && r.gone && (r.st.powered === true || r.st.powered === 'true'), r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
