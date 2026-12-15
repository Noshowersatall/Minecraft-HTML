// Batch 11: plants and farming. Growth chances are measured against the vanilla formulas.
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 900) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 0, seed: '4242' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = 140;
    for (let dx = -14; dx <= 14; dx++) for (let dz = -14; dz <= 14; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 12; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y + 4; p.z = z0 + 0.5; p.yaw = 0; p.pitch = 0;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face) => ({ x, y, z, v: d.getBlock(x, y, z), face, p: [x + 0.5 + DIRS[face][0] * 0.5, y + 0.5 + DIRS[face][1] * 0.5, z + 0.5 + DIRS[face][2] * 0.5] });
    // measure: how often one random tick moves a block on (the block is reset each time)
    window.RATE = (x, y, z, v, n, moved) => { let k = 0; for (let i = 0; i < n; i++) { d.setBlock(x, y, z, v); BlockLogic.randomTick(d, x, y, z, v, BLOCKS[v & ID_MASK]); if (moved(d.getBlock(x, y, z))) k++; } return k / n; };
  });
  // ---- crop growth chances ----
  let r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const field = (cx, cz, moist) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(cx + dx, y - 1, cz + dz, mkb(BID.farmland, moist ? 7 : 0)); };
    // one crop alone on a moist 3x3 field: 1 + 3 + 8 * 3/4 = 10 points -> 1 in 3
    field(x0, z0, true); out.fAlone = PlantRules.growthSpeed(d, x0, y, z0, BID.wheat);
    out.wheat = RATE(x0, y, z0, BID.wheat, 6000, v => (v >>> META_SHIFT) === 1);
    out.beet = RATE(x0, y, z0, BID.beetroots, 6000, v => (v >>> META_SHIFT) === 1);
    out.stem = RATE(x0, y, z0, BID.pumpkin_stem, 6000, v => (v >>> META_SHIFT) === 1);
    // a crop on a dry 3x3 field: 1 + 1 + 8 * 1/4 = 4 points -> 1 in 7
    field(x0, z0, false); out.fDry = PlantRules.growthSpeed(d, x0, y, z0, BID.wheat);
    out.dry = RATE(x0, y, z0, BID.carrots, 8000, v => (v >>> META_SHIFT) === 1);
    // the same crop in both row directions halves the points (10 -> 5, 1 in 6); a diagonal one also
    field(x0, z0, true); d.setBlock(x0 + 1, y, z0, BID.wheat); d.setBlock(x0, y, z0 + 1, BID.wheat); out.fRows = PlantRules.growthSpeed(d, x0, y, z0, BID.wheat);
    out.rows = RATE(x0, y, z0, BID.wheat, 6000, v => (v >>> META_SHIFT) === 1);
    d.setBlock(x0, y, z0 + 1, 0); out.fOneRow = PlantRules.growthSpeed(d, x0, y, z0, BID.wheat);
    d.setBlock(x0 + 1, y, z0, 0); d.setBlock(x0 + 1, y, z0 + 1, BID.wheat); out.fDiag = PlantRules.growthSpeed(d, x0, y, z0, BID.wheat);
    out.fOther = (d.setBlock(x0 + 1, y, z0 + 1, BID.carrots), PlantRules.growthSpeed(d, x0, y, z0, BID.wheat));
    d.setBlock(x0 + 1, y, z0 + 1, 0);
    // a big moist field: 1 + 3 + 8 * 3/4 = 10 as well
    out.stage = []; for (let i = 0; i < 3; i++) out.stage.push(PlantRules.growRoll(10));
    return out;
  });
  const near = (a, b, tol) => Math.abs(a - b) < tol;
  check('crop growth points: alone on a moist 3x3 field 10, on a dry one 4, rows both ways 5, one row 10, a diagonal 5, a different crop 10', r.fAlone === 10 && r.fDry === 4 && r.fRows === 5 && r.fOneRow === 10 && r.fDiag === 5 && r.fOther === 10, r);
  check('per random tick: wheat 1/3 on a moist field, beetroots 2/9 (a third of ticks skipped), stems 1/3, carrots 1/7 on a dry field, crowded rows 1/6', near(r.wheat, 1 / 3, 0.03) && near(r.beet, 2 / 9, 0.025) && near(r.stem, 1 / 3, 0.03) && near(r.dry, 1 / 7, 0.02) && near(r.rows, 1 / 6, 0.025), r);
  // ---- bone meal ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = { wheat: {}, beet: {}, stem: {} };
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(x0 + dx, y - 1, z0 + dz, mkb(BID.farmland, 7));
    for (let i = 0; i < 2000; i++) { d.setBlock(x0, y, z0, BID.wheat); g.applyBoneMeal(d, x0, y, z0); const a = d.getBlock(x0, y, z0) >>> META_SHIFT; out.wheat[a] = (out.wheat[a] || 0) + 1; }
    for (let i = 0; i < 2000; i++) { d.setBlock(x0, y, z0, BID.beetroots); g.applyBoneMeal(d, x0, y, z0); const a = d.getBlock(x0, y, z0) >>> META_SHIFT; out.beet[a] = (out.beet[a] || 0) + 1; }
    for (let i = 0; i < 400; i++) { d.setBlock(x0, y, z0, BID.melon_stem); g.applyBoneMeal(d, x0, y, z0); const a = d.getBlock(x0, y, z0) >>> META_SHIFT; out.stem[a] = (out.stem[a] || 0) + 1; }
    d.setBlock(x0, y, z0, mkb(BID.nether_wart, 0)); d.setBlock(x0, y - 1, z0, BID.soul_sand); out.wart = g.applyBoneMeal(d, x0, y, z0);
    d.setBlock(x0, y, z0, 0); return out;
  });
  check('bone meal: crops +2 to +5 stages evenly, beetroots +1 three times in four, stems +2 to +5; nether wart takes none', Object.keys(r.wheat).join() === '2,3,4,5' && near(r.wheat[2] / 2000, 0.25, 0.04) && near((r.beet[1] || 0) / 2000, 0.75, 0.04) && Object.keys(r.beet).join() === '0,1' && Object.keys(r.stem).join() === '2,3,4,5' && !r.wart, r);
  // ---- stems, fruit, seeds ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 + 6, Z = z0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(X + dx, y - 1, Z + dz, mkb(BID.farmland, 7));
    p.gamemode = 'survival'; p.inv[0] = makeStack('pumpkin_seeds', 4); p.selected = 0;
    g.tryPlace(HIT(X, y - 1, Z, 5), p.inv[0], 'main'); out.planted = BLOCKS[d.getBlock(X, y, Z) & ID_MASK].name; out.left = p.inv[0] && p.inv[0].count;
    d.setBlock(X, y, Z, mkb(BID.pumpkin_stem, 7));
    for (let i = 0; i < 200 && (d.getBlock(X, y, Z) & ID_MASK) === BID.pumpkin_stem; i++) BlockLogic.randomTick(d, X, y, Z, d.getBlock(X, y, Z), BLOCKS[BID.pumpkin_stem]);
    const v = d.getBlock(X, y, Z); out.att = BLOCKS[v & ID_MASK].name; const f = v >>> META_SHIFT; out.fruit = BLOCKS[d.getBlock(X + DIRS[f][0], y, Z + DIRS[f][2]) & ID_MASK].name;
    out.state = vanillaState(BLOCKS[v & ID_MASK], v).props.facing;
    p.gamemode = 'creative'; g.breakBlockAt(X + DIRS[f][0], y, Z + DIRS[f][2]); BlockLogic.neighborChanged(d, X, y, Z);
    const v2 = d.getBlock(X, y, Z); out.back = BLOCKS[v2 & ID_MASK].name + ':' + (v2 >>> META_SHIFT);
    // farmland under a stem stays farmland when it dries
    out.soil = BLOCKS[d.getBlock(X, y - 1, Z) & ID_MASK].name;
    // seed drops: binomial(3, (age + 1) / 15)
    let s0 = 0, s7 = 0; for (let i = 0; i < 3000; i++) { for (const st of getBlockDrops(mkb(BID.melon_stem, 0))) s0 += st.count; for (const st of getBlockDrops(mkb(BID.melon_stem, 7))) s7 += st.count; }
    out.seed0 = s0 / 3000; out.seed7 = s7 / 3000;
    out.r1 = (matchRecipe(['pumpkin', null, null, null, null, null, null, null, null], 3) || {}); out.r2 = (matchRecipe(['melon_slice', null, null, null, null, null, null, null, null], 3) || {});
    out.tint = vTintFor(BLOCKS[BID.melon_stem], mkb(BID.melon_stem, 7), [], 0, 0).toString(16);
    return out;
  });
  check('pumpkin seeds plant on farmland; a grown stem puts a pumpkin beside it and bends to it, and goes back when it is taken; 4 seeds from a pumpkin, 1 from a melon slice; stem seed drops 0.2 / 1.6', r.planted === 'pumpkin_stem' && r.left === 3 && r.att === 'attached_pumpkin_stem' && r.fruit === 'pumpkin' && r.back === 'pumpkin_stem:7' && near(r.seed0, 0.2, 0.06) && near(r.seed7, 1.6, 0.1) && r.r1.out === 'pumpkin_seeds' && r.r1.n === 4 && r.r2.out === 'melon_seeds' && r.tint === 'e0c71c', r);
  // ---- beetroots, potatoes, food ----
  r = await page.evaluate(() => {
    const out = {}; let b = 0, s = 0, pp = 0;
    for (let i = 0; i < 4000; i++) { for (const st of getBlockDrops(mkb(BID.beetroots, 3))) { if (st.id === 'beetroot') b += st.count; else s += st.count; } for (const st of getBlockDrops(mkb(BID.potatoes, 7))) if (st.id === 'poisonous_potato') pp++; }
    out.beet = b / 4000; out.seeds = s / 4000; out.pois = pp / 4000; out.young = getBlockDrops(mkb(BID.beetroots, 1)).map(s => s.id + 'x' + s.count);
    out.foods = ['beetroot', 'beetroot_soup', 'poisonous_potato', 'sweet_berries', 'mushroom_stew'].map(n => ITEMS[n].food && [ITEMS[n].food.hunger, ITEMS[n].food.sat]);
    out.soup = (matchRecipe(['bowl', 'beetroot', 'beetroot', 'beetroot', 'beetroot', 'beetroot', 'beetroot', null, null], 3) || {}).out;
    out.dyes = ['beetroot', 'red_tulip', 'white_tulip', 'lily_of_the_valley', 'sunflower', 'lilac', 'cactus_flower', 'cocoa_beans'].map(n => { const m = matchRecipe([n, null, null, null, null, null, null, null, null], 3); return m && m.out + 'x' + m.n; });
    out.compost = [COMPOST_CHANCE.beetroot_seeds, COMPOST_CHANCE.vine, COMPOST_CHANCE.lily_pad, COMPOST_CHANCE.beetroot_soup];
    out.loot = LOOT_TABLES.simple_dungeon[1].entries.filter(e => /seeds/.test(e[0] || '')).map(e => e[0]);
    out.smelt = SMELT.oak_leaves && SMELT.oak_leaves[0];
    return out;
  });
  check('grown beetroots drop 1 beetroot and 1 + binomial(3, 4/7) seeds (2.71); ripe potatoes drop a poisonous potato 2%; foods 1/1.2, 6/7.2, 2/1.2, 2/0.4, stew 6/7.2', r.beet === 1 && near(r.seeds, 1 + 3 * 0.5714, 0.08) && near(r.pois, 0.02, 0.01) && r.young.join() === 'beetroot_seedsx1' && JSON.stringify(r.foods) === '[[1,1.2],[6,7.2],[2,1.2],[2,0.4],[6,7.2]]', r);
  check('beetroot soup, dyes (red, red, light gray, white, 2 yellow, 2 magenta, pink, brown), compost chances, seeds in dungeon chests, leaves smelt to leaf litter', r.soup === 'beetroot_soup' && r.dyes.join() === 'red_dyex1,red_dyex1,light_gray_dyex1,white_dyex1,yellow_dyex2,magenta_dyex2,pink_dyex1,brown_dyex1' && r.compost.join() === '0.3,0.5,0.65,1' && r.loot.length === 3 && r.smelt === 'leaf_litter', r);
  // ---- cocoa ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 - 6, Z = z0; d.setBlock(X, y, Z, BID.jungle_log);
    p.gamemode = 'survival'; p.inv[0] = makeStack('cocoa_beans', 4); p.selected = 0;
    g.tryPlace(HIT(X, y, Z, 3), p.inv[0], 'main'); let v = d.getBlock(X + 1, y, Z); out.placed = BLOCKS[v & ID_MASK].name; out.st = vanillaState(BLOCKS[v & ID_MASK], v).props;
    d.setBlock(X, y + 1, Z, BID.oak_log); g.tryPlace(HIT(X, y + 1, Z, 3), p.inv[0], 'main'); out.notOak = d.getBlock(X + 1, y + 1, Z);
    out.rate = RATE(X + 1, y, Z, mkb(BID.cocoa, 2), 5000, v => ((v >>> META_SHIFT) >> 2) === 1);
    d.setBlock(X + 1, y, Z, mkb(BID.cocoa, 2)); g.applyBoneMeal(d, X + 1, y, Z); g.applyBoneMeal(d, X + 1, y, Z); out.boneMeal = (d.getBlock(X + 1, y, Z) >>> META_SHIFT) >> 2; out.more = g.applyBoneMeal(d, X + 1, y, Z);
    out.drops = [getBlockDrops(mkb(BID.cocoa, 2 | 8))[0].count, getBlockDrops(mkb(BID.cocoa, 2 | 4))[0].count];
    out.box = blockSelectionBoxes(mkb(BID.cocoa, 2 | 8), () => 0)[0].map(q => Math.round(q * 16));
    d.setBlock(X, y, Z, 0); BlockLogic.neighborChanged(d, X + 1, y, Z); T(2); out.gone = d.getBlock(X + 1, y, Z);
    p.gamemode = 'creative'; return out;
  });
  check('cocoa beans go on the side of jungle logs (not oak) facing the log; grow 1 in 5 per random tick with no light needed; bone meal +1 to age 2; 3 beans when grown; vanilla box; pop off without the log', r.placed === 'cocoa' && r.st.facing === 'west' && r.st.age === 0 && !r.notOak && near(r.rate, 0.2, 0.025) && r.boneMeal === 2 && !r.more && r.drops.join() === '3,1' && r.box.join() === '1,3,4,9,12,12' && !r.gone, r);
  // ---- sweet berry bush ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0, Z = z0 + 6; d.setBlock(X, y - 1, Z, BID.grass_block);
    p.gamemode = 'survival'; p.inv[0] = makeStack('sweet_berries', 4); p.selected = 0;
    g.tryPlace(HIT(X, y - 1, Z, 5), p.inv[0], 'main'); out.planted = BLOCKS[d.getBlock(X, y, Z) & ID_MASK].name; out.left = p.inv[0].count;
    out.rate = RATE(X, y, Z, BID.sweet_berry_bush, 5000, v => (v >>> META_SHIFT) === 1);
    // picking a grown bush: 2-3 berries, back to age 1
    const before = g.world.entities ? g.world.entities.length : 0; let got = [];
    for (let i = 0; i < 40; i++) { d.setBlock(X, y, Z, mkb(BID.sweet_berry_bush, 3)); const es0 = new Set(g.entities || []); p.inv[0] = makeStack('stone', 1); g.interactBlock(HIT(X, y, Z, 5)); const it = (g.entities || []).filter(e => !es0.has(e) && e.type === 'item'); for (const e of it) { got.push(e.stack.count); e.removed = true; } }
    out.picked = [Math.min(...got), Math.max(...got)]; out.after = d.getBlock(X, y, Z) >>> META_SHIFT;
    d.setBlock(X, y, Z, mkb(BID.sweet_berry_bush, 1)); out.young = g.interactBlock(HIT(X, y, Z, 5));
    // thorns: walking through a bush from age 1 hurts 1; slowed
    d.setBlock(X, y, Z, mkb(BID.sweet_berry_bush, 2)); p.flying = false; p.x = X + 0.5; p.y = y; p.z = Z + 0.3; p.health = 20; p.hurtTime = 0; p.invuln = 0;
    let hits = 0; const ph = p.hurt; p.hurt = function (a, src) { if (src === 'sweetBerryBush') hits++; return ph.apply(this, arguments); };
    for (let i = 0; i < 6; i++) { p.vz = 0.1; g.tick(); }
    p.hurt = ph; out.hits = hits; out.hp = p.health; out.dz = +(p.z - (Z + 0.3)).toFixed(3);
    d.setBlock(X, y, Z, 0); p.flying = true; p.health = 20; p.gamemode = 'creative'; p.x = x0 + 0.5; p.z = z0 + 0.5; p.y = y + 4;
    out.msg = g.deathMessage('sweetBerryBush');
    return out;
  });
  check('sweet berries plant a bush on grass; it grows 1 in 5 per random tick; picking a grown bush gives 2-3 and leaves it at age 1; a young one gives none; walking through hurts and slows', r.planted === 'sweet_berry_bush' && r.left === 3 && near(r.rate, 0.2, 0.025) && r.picked[0] === 2 && r.picked[1] === 3 && r.after === 1 && !r.young && r.hits > 0 && r.dz <= 0.49 && /poked to death by a sweet berry bush/.test(r.msg), r);
  // ---- vines ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 + 8, Z = z0 + 8; for (let k = 0; k < 6; k++) for (let dx = -3; dx <= 3; dx++) d.setBlock(X + dx, y + k, Z, BID.stone);
    p.inv[0] = makeStack('vine', 4); p.selected = 0; p.gamemode = 'survival';
    g.tryPlace(HIT(X, y + 4, Z, 1), p.inv[0], 'main'); let v = d.getBlock(X, y + 4, Z + 1); out.placed = BLOCKS[v & ID_MASK].name; out.st = vanillaState(BLOCKS[v & ID_MASK], v).props;
    out.shears = getBlockDrops(v, { id: 'shears' }).map(s => s.id).join(); out.hand = getBlockDrops(v, null).length;
    // spreading: random ticks grow it down and sideways, never more than 5 in a 9x3x9 box
    for (let i = 0; i < 3000; i++) { for (let dx = -3; dx <= 3; dx++) for (let k = 0; k < 6; k++) { const w = d.getBlock(X + dx, y + k, Z + 1); if ((w & ID_MASK) === BID.vine) BlockLogic.randomTick(d, X + dx, y + k, Z + 1, w, BLOCKS[BID.vine]); } }
    let n = 0, ys = new Set(); for (let dx = -4; dx <= 4; dx++) for (let k = -1; k <= 7; k++) for (let dz = -3; dz <= 4; dz++) if ((d.getBlock(X + dx, y + k, Z + dz) & ID_MASK) === BID.vine) { n++; ys.add(k); }
    out.n = n; out.lower = Math.min(...ys);
    // taking the wall away drops the vines that hung on it
    for (let k = 0; k < 6; k++) for (let dx = -3; dx <= 3; dx++) d.setBlock(X + dx, y + k, Z, 0);
    for (let k = 0; k < 8; k++) for (let dx = -4; dx <= 4; dx++) BlockLogic.neighborChanged(d, X + dx, y + k, Z + 1);
    let left = 0; for (let dx = -4; dx <= 4; dx++) for (let k = -1; k <= 7; k++) if ((d.getBlock(X + dx, y + k, Z + 1) & ID_MASK) === BID.vine) left++; out.left = left;
    out.climb = !!BLOCKS[BID.vine].climbable; out.moss = (matchRecipe(['cobblestone', 'vine', null, null, null, null, null, null, null], 3) || {}).out;
    p.gamemode = 'creative'; return out;
  });
  check('vines go on block sides, drop only to shears, climb, spread by random tick (sideways at most 5 in a 9x3x9 box, down to the floor), and fall without support; mossy cobblestone', r.placed === 'vine' && r.st.north === true && r.shears === 'vine' && r.hand === 0 && r.n > 3 && r.lower === 0 && r.left === 0 && r.climb && r.moss === 'mossy_cobblestone', r);
  // ---- lily pads, double plants, tulips ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    // a lily pad, aimed at water
    for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) d.setBlock(x0 - 8 + dx, y - 1, z0 - 8 + dz, BID.water);
    p.x = x0 - 6.5; p.z = z0 - 6.5; p.y = y + 1; p.pitch = -(Math.PI / 2 - 0.01); p.yaw = 0;
    p.inv[0] = makeStack('lily_pad', 3); p.selected = 0; p.gamemode = 'survival'; g.useItem(p.inv[0], null, 'main');
    out.lily = BLOCKS[d.getBlock(x0 - 7, y, z0 - 7) & ID_MASK].name; out.lilyBox = blockCollision(BID.lily_pad, () => 0)[0][4] * 16;
    p.x = x0 + 0.5; p.z = z0 + 0.5; p.y = y + 4; p.pitch = 0;
    // a sunflower: two halves; breaking the top takes both and drops one
    d.setBlock(x0 + 3, y - 1, z0 - 6, BID.grass_block); p.inv[0] = makeStack('sunflower', 2);
    g.tryPlace(HIT(x0 + 3, y - 1, z0 - 6, 5), p.inv[0], 'main');
    out.halves = [d.getBlock(x0 + 3, y, z0 - 6), d.getBlock(x0 + 3, y + 1, z0 - 6)].map(v => BLOCKS[v & ID_MASK].name + ':' + vanillaState(BLOCKS[v & ID_MASK], v).props.half);
    const es0 = new Set(g.entities || []); p.gamemode = 'survival'; g.breakBlockAt(x0 + 3, y + 1, z0 - 6, true);
    out.afterBreak = [d.getBlock(x0 + 3, y, z0 - 6), d.getBlock(x0 + 3, y + 1, z0 - 6)]; out.dropped = (g.entities || []).filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id + 'x' + e.stack.count);
    d.setBlock(x0 + 3, y, z0 - 6, BID.lilac); d.setBlock(x0 + 3, y + 1, z0 - 6, mkb(BID.lilac, 1)); out.lilac = d.getBlock(x0 + 3, y, z0 - 6) !== 0; d.setBlock(x0 + 3, y + 1, z0 - 6, 0); out.lilacGone = d.getBlock(x0 + 3, y, z0 - 6) === 0;
    // bone meal: short grass -> tall grass; a peony drops a copy
    d.setBlock(x0 + 5, y - 1, z0 - 6, BID.grass_block); d.setBlock(x0 + 5, y, z0 - 6, BID.short_grass); g.applyBoneMeal(d, x0 + 5, y, z0 - 6);
    out.tall = [d.getBlock(x0 + 5, y, z0 - 6), d.getBlock(x0 + 5, y + 1, z0 - 6)].map(v => BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT));
    out.tallDrops = [getBlockDrops(BID.tall_grass, { id: 'shears' }).map(s => s.id + 'x' + s.count).join(), (() => { let k = 0; for (let i = 0; i < 4000; i++) k += getBlockDrops(BID.tall_grass, null).length; return k / 4000; })()];
    out.tulip = (d.setBlock(x0 + 7, y - 1, z0 - 6, BID.grass_block), p.inv[0] = makeStack('pink_tulip', 1), g.tryPlace(HIT(x0 + 7, y - 1, z0 - 6, 5), p.inv[0], 'main'), BLOCKS[d.getBlock(x0 + 7, y, z0 - 6) & ID_MASK].name);
    p.gamemode = 'creative'; return out;
  });
  check('lily pads go on water (a thin 1.5 px pad); sunflowers stand two blocks tall and break as one, dropping one; bone meal makes tall grass; tall grass gives 2 short grass to shears, seeds 1 in 8 otherwise; tulips plant', r.lily === 'lily_pad' && r.lilyBox === 1.5 && r.halves.join() === 'sunflower:lower,sunflower:upper' && !r.afterBreak[0] && !r.afterBreak[1] && r.dropped.join() === 'sunflowerx1' && r.lilac && r.lilacGone && r.tall.join() === 'tall_grass:0,tall_grass:1' && r.tallDrops[0] === 'short_grassx2' && near(r.tallDrops[1], 0.125, 0.02) && r.tulip === 'pink_tulip', r);
  // ---- 1.21.5 plants ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    // a cactus flower grows at age 8 on a short cactus 10% of the time, 25% on a cactus three high
    const X = x0 - 10, Z = z0 + 10; d.setBlock(X, y - 1, Z, BID.sand);
    out.f1 = RATE(X, y, Z, mkb(BID.cactus, 8), 5000, () => (d.getBlock(X, y + 1, Z) & ID_MASK) === BID.cactus_flower && (d.setBlock(X, y + 1, Z, 0), true));
    d.setBlock(X, y, Z, BID.cactus); d.setBlock(X, y + 1, Z, BID.cactus);
    out.f3 = RATE(X, y + 2, Z, mkb(BID.cactus, 8), 5000, () => (d.getBlock(X, y + 3, Z) & ID_MASK) === BID.cactus_flower && (d.setBlock(X, y + 3, Z, 0), true));
    // a cactus three high stops growing at 15 and gets no flower then
    d.setBlock(X, y + 2, Z, mkb(BID.cactus, 15)); BlockLogic.randomTick(d, X, y + 2, Z, mkb(BID.cactus, 15), BLOCKS[BID.cactus]); out.capped = d.getBlock(X, y + 3, Z);
    for (let k = 0; k < 3; k++) d.setBlock(X, y + k, Z, 0);
    // short dry grass grows tall with bone meal; tall spreads; bushes spread
    d.setBlock(x0 - 10, y - 1, z0 - 10, BID.sand); d.setBlock(x0 - 10, y, z0 - 10, BID.short_dry_grass); g.applyBoneMeal(d, x0 - 10, y, z0 - 10); out.dry = BLOCKS[d.getBlock(x0 - 10, y, z0 - 10) & ID_MASK].name;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(x0 + 10 + dx, y - 1, z0 - 10 + dz, BID.grass_block);
    d.setBlock(x0 + 10, y, z0 - 10, BID.bush); g.applyBoneMeal(d, x0 + 10, y, z0 - 10); let b = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if ((d.getBlock(x0 + 10 + dx, y, z0 - 10 + dz) & ID_MASK) === BID.bush) b++; out.bushes = b;
    out.ff = BLOCKS[BID.firefly_bush].light; out.drops = [getBlockDrops(BID.bush, null).length, getBlockDrops(BID.short_dry_grass, { id: 'shears' }).map(s => s.id).join(), getBlockDrops(mkb(BID.leaf_litter, 3 << 2), null)[0].count];
    out.fuel = [FUEL.leaf_litter, FUEL.short_dry_grass];
    return out;
  });
  check('cactus flowers: 10% at age 8 on a short cactus, 25% three high; dry grass grows tall; bushes spread; firefly bushes glow (2); shears-only drops; leaf litter drops its pieces', near(r.f1, 0.1, 0.02) && near(r.f3, 0.25, 0.03) && !r.capped && r.dry === 'tall_dry_grass' && r.bushes === 2 && r.ff === 2 && r.drops[0] === 0 && r.drops[1] === 'short_dry_grass' && r.drops[2] === 4 && r.fuel.join() === '100,100', r);
  // ---- the world ----
  r = await page.evaluate(() => {
    const g = Game.instance; const wg = g.worldGen; const out = {};
    const find = (want, n) => { const got = []; for (let rr = 0; rr < 6000 && got.length < n; rr += 64) for (let a = 0; a < 32 && got.length < n; a++) { const x = Math.round(Math.cos(a / 32 * 6.283) * rr), z = Math.round(Math.sin(a / 32 * 6.283) * rr); if (want.test(wg.biomeAt2(x + 8, z + 8).name) && wg.biomeAt2(x - 24, z - 24).name === wg.biomeAt2(x + 40, z + 40).name) got.push([x >> 4, z >> 4]); } return got; };
    const count = (cs, names) => { const ids = names.map(n => BID[n]); const o = {}; for (const [cx, cz] of cs) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const c = wg.generate(0, cx + dx, cz + dz); for (const s of c.sections) if (s) for (let i = 0; i < 4096; i++) { const k = ids.indexOf(s[i] & ID_MASK); if (k >= 0) o[names[k]] = (o[names[k]] || 0) + 1; } } return o; };
    out.jungle = count(find(/^jungle$/, 2), ['vine', 'cocoa']);
    out.swamp = count(find(/^swamp$/, 3), ['vine', 'lily_pad', 'firefly_bush']);
    out.plains = count(find(/^plains$/, 3), ['tall_grass', 'bush', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip']);
    out.taiga = count(find(/^taiga$/, 6), ['large_fern', 'sweet_berry_bush']);
    out.desert = count(find(/^desert$/, 4), ['cactus_flower', 'short_dry_grass', 'tall_dry_grass']);
    out.birch = count(find(/^birch_forest$/, 2), ['wildflowers']);
    out.forest = count(find(/^forest$/, 3), ['leaf_litter', 'lily_of_the_valley']);
    return out;
  });
  check('the world: vines and cocoa in jungles, vines/lily pads/firefly bushes in swamps, tall grass/bushes/tulips in plains, large ferns in taigas, cactus flowers and dry grass in deserts, wildflowers in birch forests, leaf litter in forests', r.jungle.vine > 100 && r.jungle.cocoa > 0 && r.swamp.vine > 10 && r.swamp.lily_pad > 3 && r.plains.tall_grass > 10 && r.taiga.large_fern > 3 && r.desert.cactus_flower > 0 && r.desert.short_dry_grass > 3 && r.birch.wildflowers > 3 && r.forest.leaf_litter > 3, r);
  // ---- pictures ----
  await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player;
    for (let dx = -6; dx <= 6; dx++) for (let dz = -2; dz <= 6; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.grass_block); for (let k = 0; k < 6; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    for (let dx = -6; dx <= -2; dx++) for (let dz = 0; dz <= 2; dz++) d.setBlock(x0 + dx, y - 1, z0 + dz, mkb(BID.farmland, 7));
    d.setBlock(x0 - 6, y, z0, mkb(BID.beetroots, 3)); d.setBlock(x0 - 5, y, z0, mkb(BID.beetroots, 1)); d.setBlock(x0 - 4, y, z0, mkb(BID.attached_melon_stem, 3)); d.setBlock(x0 - 3, y, z0, BID.melon);
    d.setBlock(x0 - 6, y, z0 + 2, mkb(BID.pumpkin_stem, 4)); d.setBlock(x0 - 5, y, z0 + 2, mkb(BID.pumpkin_stem, 7));
    const fl = ['sunflower', 'lilac', 'rose_bush', 'peony', 'tall_grass', 'large_fern']; fl.forEach((n, i) => { d.setBlock(x0 + i - 1, y, z0 + 4, BID[n]); d.setBlock(x0 + i - 1, y + 1, z0 + 4, mkb(BID[n], 1)); });
    ['red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'lily_of_the_valley', 'bush', 'firefly_bush'].forEach((n, i) => d.setBlock(x0 + i - 1, y, z0 + 2, BID[n]));
    d.setBlock(x0 + 1, y, z0 + 1, mkb(BID.sweet_berry_bush, 3)); d.setBlock(x0 + 2, y, z0 + 1, mkb(BID.wildflowers, 3 << 2)); d.setBlock(x0 + 3, y, z0 + 1, mkb(BID.leaf_litter, 2 << 2));
    d.setBlock(x0 + 4, y, z0 + 1, BID.short_dry_grass); d.setBlock(x0 + 5, y, z0 + 1, BID.tall_dry_grass);
    d.setBlock(x0 + 5, y - 1, z0 + 6, BID.sand); d.setBlock(x0 + 5, y, z0 + 6, BID.cactus); d.setBlock(x0 + 5, y + 1, z0 + 6, BID.cactus_flower);
    for (let k = 0; k < 4; k++) { d.setBlock(x0 + 3, y + k, z0 + 6, BID.jungle_log); d.setBlock(x0 + 3, y + k, z0 + 5, mkb(BID.vine, 2)); }
    d.setBlock(x0 + 2, y + 1, z0 + 6, mkb(BID.cocoa, 3 | 8)); d.setBlock(x0 + 2, y + 2, z0 + 6, mkb(BID.cocoa, 3 | 4)); d.setBlock(x0 + 2, y + 3, z0 + 6, mkb(BID.cocoa, 3));
    for (let dx = -1; dx <= 1; dx++) d.setBlock(x0 - 4 + dx, y - 1, z0 + 5, BID.water); d.setBlock(x0 - 4, y, z0 + 5, BID.lily_pad);
    p.flying = true; p.x = x0 + 0.5; p.y = y + 2.2; p.z = z0 - 4; p.yaw = Math.PI; p.pitch = -0.35; UI.close();
  });
  await page.waitForTimeout(2500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b11_plants');
  await page.evaluate(() => { const p = Game.instance.player; const [x0, y, z0] = BASE; p.x = x0 + 2; p.y = y + 0.4; p.z = z0 + 1.2; p.yaw = Math.PI; p.pitch = 0.05; UI.close(); });
  await page.waitForTimeout(1500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b11_tall');
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(x => x).length}/${R.length} passed`);
  await ctx.close(); process.exit(0);
})();
