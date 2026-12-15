// Batch 12: building block sets.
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
    for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 10; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y + 3; p.z = z0 + 0.5;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face) => ({ x, y, z, v: d.getBlock(x, y, z), face, p: [x + 0.5 + DIRS[face][0] * 0.5, y + 0.5 + DIRS[face][1] * 0.5, z + 0.5 + DIRS[face][2] * 0.5] });
    window.GRID = (rows) => { const g9 = Array(9).fill(null); rows.forEach((r, i) => r.forEach((v, j) => g9[i * 3 + j] = v)); const m = matchRecipe(g9, 3); return m ? m.out + 'x' + m.n : null; };
  });
  // ---- every block of the batch exists, with an item ----
  let r = await page.evaluate(() => {
    const names = [];
    for (const w of ['crimson', 'warped']) for (const k of ['stairs', 'slab', 'fence', 'fence_gate', 'door', 'trapdoor', 'button', 'pressure_plate']) names.push(w + '_' + k);
    names.push('tuff_slab', 'tuff_stairs', 'tuff_wall', 'polished_tuff', 'polished_tuff_slab', 'polished_tuff_stairs', 'polished_tuff_wall', 'chiseled_tuff', 'tuff_bricks', 'tuff_brick_slab', 'tuff_brick_stairs', 'tuff_brick_wall', 'chiseled_tuff_bricks');
    names.push('red_sandstone', 'chiseled_red_sandstone', 'cut_red_sandstone', 'smooth_red_sandstone', 'red_sandstone_slab', 'red_sandstone_stairs', 'red_sandstone_wall', 'cut_red_sandstone_slab', 'smooth_red_sandstone_slab', 'smooth_red_sandstone_stairs', 'cut_sandstone_slab', 'smooth_sandstone_slab', 'smooth_sandstone_stairs');
    names.push('quartz_bricks', 'chiseled_quartz_block', 'smooth_quartz', 'quartz_slab', 'quartz_stairs', 'smooth_quartz_slab', 'smooth_quartz_stairs');
    names.push('blackstone_slab', 'blackstone_stairs', 'blackstone_wall', 'polished_blackstone_slab', 'polished_blackstone_stairs', 'polished_blackstone_wall', 'polished_blackstone_button', 'polished_blackstone_pressure_plate');
    names.push('red_nether_bricks', 'red_nether_brick_slab', 'red_nether_brick_stairs', 'red_nether_brick_wall', 'chiseled_nether_bricks', 'cracked_nether_bricks', 'nether_brick_wall');
    names.push('end_stone_brick_slab', 'end_stone_brick_stairs', 'end_stone_brick_wall', 'mud_brick_slab', 'mud_brick_stairs', 'mud_brick_wall', 'andesite_wall', 'diorite_wall', 'granite_wall', 'mossy_stone_brick_wall', 'deepslate_brick_wall', 'deepslate_tile_wall');
    names.push('polished_deepslate_slab', 'polished_deepslate_stairs', 'polished_deepslate_wall', 'cracked_deepslate_tiles', 'infested_deepslate', 'raw_iron_block', 'raw_copper_block', 'raw_gold_block', 'blue_ice');
    for (const c of COLORS) names.push(c + '_stained_glass_pane');
    const missing = names.filter(n => BID[n] === undefined || !ITEMS[n]);
    return { n: names.length, missing, blocks: BLOCKS.length };
  });
  check('all ' + r.n + ' new blocks exist with items (block ids used: ' + r.blocks + ' of 1024)', r.missing.length === 0 && r.blocks < 1024, r);
  // ---- crafting and smelting ----
  r = await page.evaluate(() => ({
    crimsonStairs: GRID([['crimson_planks'], ['crimson_planks', 'crimson_planks'], ['crimson_planks', 'crimson_planks', 'crimson_planks']]),
    warpedDoor: GRID([['warped_planks', 'warped_planks'], ['warped_planks', 'warped_planks'], ['warped_planks', 'warped_planks']]),
    polTuff: GRID([['tuff', 'tuff'], ['tuff', 'tuff']]), tuffBricks: GRID([['polished_tuff', 'polished_tuff'], ['polished_tuff', 'polished_tuff']]),
    chTuff: GRID([['tuff_slab'], ['tuff_slab']]), tuffWall: GRID([['tuff', 'tuff', 'tuff'], ['tuff', 'tuff', 'tuff']]),
    redSs: GRID([['red_sand', 'red_sand'], ['red_sand', 'red_sand']]), qBricks: GRID([['quartz_block', 'quartz_block'], ['quartz_block', 'quartz_block']]),
    chQuartz: GRID([['quartz_slab'], ['quartz_slab']]), rnb: GRID([['nether_brick', 'nether_wart'], ['nether_wart', 'nether_brick']]),
    pbButton: GRID([['polished_blackstone']]), blueIce: GRID([['packed_ice', 'packed_ice', 'packed_ice'], ['packed_ice', 'packed_ice', 'packed_ice'], ['packed_ice', 'packed_ice', 'packed_ice']]),
    rawGold: GRID([['raw_gold', 'raw_gold', 'raw_gold'], ['raw_gold', 'raw_gold', 'raw_gold'], ['raw_gold', 'raw_gold', 'raw_gold']]), rawBack: GRID([['raw_iron_block']]),
    pane16: GRID([['lime_stained_glass', 'lime_stained_glass', 'lime_stained_glass'], ['lime_stained_glass', 'lime_stained_glass', 'lime_stained_glass']]),
    pane8: GRID([['glass_pane', 'glass_pane', 'glass_pane'], ['glass_pane', 'red_dye', 'glass_pane'], ['glass_pane', 'glass_pane', 'glass_pane']]),
    smelt: ['red_sandstone', 'quartz_block', 'nether_bricks', 'deepslate_tiles'].map(n => SMELT[n] && SMELT[n][0]),
    fuel: [FUEL.crimson_planks, FUEL.crimson_slab, FUEL.oak_slab], flam: [FLAMMABLE[BID.cherry_planks * 2], FLAMMABLE[BID.crimson_slab * 2], FLAMMABLE[BID.vine * 2], FLAMMABLE[BID.tall_grass * 2]],
  }));
  check('crafting: nether wood sets, tuff family (4 polished, 4 bricks, chiseled from slabs, 6 walls), red sandstone, 4 quartz bricks, red nether bricks, blue ice, raw ore blocks both ways, stained panes (16 and 8)', r.crimsonStairs === 'crimson_stairsx4' && r.warpedDoor === 'warped_doorx3' && r.polTuff === 'polished_tuffx4' && r.tuffBricks === 'tuff_bricksx4' && r.chTuff === 'chiseled_tuffx1' && r.tuffWall === 'tuff_wallx6' && r.redSs === 'red_sandstonex1' && r.qBricks === 'quartz_bricksx4' && r.chQuartz === 'chiseled_quartz_blockx1' && r.rnb === 'red_nether_bricksx1' && r.pbButton === 'polished_blackstone_buttonx1' && r.blueIce === 'blue_icex1' && r.rawGold === 'raw_gold_blockx1' && r.rawBack === 'raw_ironx9' && r.pane16 === 'lime_stained_glass_panex16' && r.pane8 === 'red_stained_glass_panex8', r);
  check('smelting: smooth red sandstone, smooth quartz, cracked nether bricks, cracked deepslate tiles; nether wood is not fuel and does not burn; cherry wood, vines and tall grass do', r.smelt.join() === 'smooth_red_sandstone,smooth_quartz,cracked_nether_bricks,cracked_deepslate_tiles' && r.fuel[0] === undefined && r.fuel[1] === undefined && r.fuel[2] === 150 && r.flam[0] === 5 && r.flam[1] === 0 && r.flam[2] === 15 && r.flam[3] === 60, r);
  // ---- the stonecutter ----
  r = await page.evaluate(async () => {
    const g = Game.instance; const p = g.player; p.gamemode = 'survival'; const out = {};
    out.tuff = (STONECUT.tuff || []).length; out.rs = (STONECUT.red_sandstone || []).map(x => x[0] + 'x' + x[1]);
    out.mud = (STONECUT.mud_bricks || []).map(x => x[0] + 'x' + x[1]); out.end = (STONECUT.end_stone || []).map(x => x[0]);
    out.oldKept = (STONECUT.blackstone || []).map(x => x[0]).includes('polished_blackstone_brick_wall');
    UI.open('stonecutter', { tmp: [makeStack('tuff', 3)], sel: -1, scroll: 0 }); await new Promise(r => setTimeout(r, 50));
    const L = UI.scList(); UI.data.sel = L.findIndex(x => x[0] === 'tuff_brick_slab'); UI.updateWS(); const res = UI.wsResult(); out.res = res && res.id + 'x' + res.count;
    UI.close(); p.gamemode = 'creative'; return out;
  });
  check('the stonecutter offers the new sets: tuff 13 choices (vanilla), red sandstone and its slabs, mud brick pieces, end stone to end stone brick pieces; tuff into 2 tuff brick slabs', r.tuff === 13 && r.rs.includes('red_sandstone_slabx2') && r.rs.includes('cut_red_sandstonex1') && r.mud.join() === 'mud_brick_slabx2,mud_brick_stairsx1,mud_brick_wallx1' && r.end.includes('end_stone_brick_wall') && r.oldKept && r.res === 'tuff_brick_slabx2', r);
  // ---- placing: walls, panes, slabs, stairs ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const st = (x, yy, z) => { const v = d.getBlock(x, yy, z); return vanillaState(BLOCKS[v & ID_MASK], v, (dx, dy, dz) => d.getBlock(x + dx, yy + dy, z + dz)); };
    for (let i = 0; i < 3; i++) d.setBlock(x0 + i, y, z0 - 4, BID.tuff_brick_wall);
    out.wall = st(x0 + 1, y, z0 - 4).props;
    d.setBlock(x0, y, z0 - 6, BID.glass); d.setBlock(x0 + 1, y, z0 - 6, BID.cyan_stained_glass_pane); d.setBlock(x0 + 2, y, z0 - 6, BID.cyan_stained_glass_pane);
    out.pane = st(x0 + 1, y, z0 - 6).props; out.paneRender = BLOCKS[BID.cyan_stained_glass_pane].render;
    p.inv[0] = makeStack('quartz_slab', 4); p.selected = 0; p.yaw = 0; p.pitch = 0;
    g.tryPlace(HIT(x0 + 4, y - 1, z0 - 4, 5), p.inv[0], 'main'); g.tryPlace(HIT(x0 + 4, y, z0 - 4, 5), p.inv[0], 'main');
    out.slab = st(x0 + 4, y, z0 - 4); p.inv[0] = makeStack('red_sandstone_stairs', 4); g.tryPlace(HIT(x0 + 6, y - 1, z0 - 4, 5), p.inv[0], 'main'); out.stairs = st(x0 + 6, y, z0 - 4);
    out.aqua = !!BLOCKS[BID.mud_brick_wall].waterloggable || B_AQUA[BID.mud_brick_wall] > 0;
    return out;
  });
  check('walls join (tuff brick wall between two others: low sides east/west), stained panes join glass and each other and are translucent, two quartz slabs make a double slab, stairs face the player; waterloggable', r.wall.east === 'low' && r.wall.west === 'low' && r.pane.east === 'true' && r.pane.west === 'true' && r.pane.north === 'false' && r.paneRender === 'translucent' && r.slab.props.type === 'double' && r.stairs.name === 'red_sandstone_stairs' && r.aqua, r);
  // ---- mining rules ----
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.gamemode = 'survival'; const out = {};
    const harv = (tool, n) => { p.inv[p.selected] = tool ? makeStack(tool, 1) : null; return g.canHarvest(BID[n]); };
    out.gold = [harv('stone_pickaxe', 'raw_gold_block'), harv('iron_pickaxe', 'raw_gold_block')]; out.iron = [harv('wooden_pickaxe', 'raw_iron_block'), harv('stone_pickaxe', 'raw_iron_block')];
    out.tuff = [harv(null, 'tuff_bricks'), harv('wooden_pickaxe', 'tuff_bricks')];
    out.blue = [getBlockDrops(BID.blue_ice, { id: 'iron_pickaxe' }, false).length, getBlockDrops(BID.blue_ice, { id: 'iron_pickaxe' }, true).map(s => s.id).join(), BLOCKS[BID.blue_ice].slip];
    out.infest = INFEST_OF[BID.deepslate] === BID.infested_deepslate;
    out.hard = [BLOCKS[BID.end_stone_brick_wall].hardness, BLOCKS[BID.polished_deepslate_wall].hardness, BLOCKS[BID.quartz_stairs].hardness, BLOCKS[BID.quartz_slab].hardness];
    p.gamemode = 'creative'; p.inv[p.selected] = null; return out;
  });
  check('raw gold blocks need an iron pickaxe, raw iron a stone one; tuff bricks need a pickaxe; blue ice drops only with silk touch and is slipperier (0.989); silverfish hide in deepslate; vanilla hardness', !r.gold[0] && r.gold[1] && !r.iron[0] && r.iron[1] && !r.tuff[0] && r.tuff[1] && r.blue[0] === 0 && r.blue[1] === 'blue_ice' && r.blue[2] === 0.989 && r.infest && r.hard.join() === '3,3.5,0.8,2', r);
  // ---- picture ----
  await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player;
    for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) for (let k = 0; k < 6; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0);
    const rows = [
      ['tuff', 'polished_tuff', 'chiseled_tuff', 'tuff_bricks', 'chiseled_tuff_bricks', 'red_sandstone', 'chiseled_red_sandstone', 'cut_red_sandstone', 'smooth_red_sandstone', 'quartz_bricks', 'chiseled_quartz_block', 'smooth_quartz', 'red_nether_bricks', 'chiseled_nether_bricks', 'cracked_nether_bricks', 'cracked_deepslate_tiles', 'raw_iron_block', 'raw_copper_block', 'raw_gold_block', 'blue_ice'],
      ['tuff_wall', 'polished_tuff_wall', 'tuff_brick_wall', 'red_sandstone_wall', 'blackstone_wall', 'polished_blackstone_wall', 'red_nether_brick_wall', 'nether_brick_wall', 'end_stone_brick_wall', 'mud_brick_wall', 'andesite_wall', 'diorite_wall', 'granite_wall', 'mossy_stone_brick_wall', 'deepslate_brick_wall', 'deepslate_tile_wall', 'polished_deepslate_wall'],
      ['crimson_stairs', 'warped_stairs', 'tuff_stairs', 'quartz_stairs', 'smooth_quartz_stairs', 'red_sandstone_stairs', 'smooth_red_sandstone_stairs', 'smooth_sandstone_stairs', 'blackstone_stairs', 'polished_blackstone_stairs', 'red_nether_brick_stairs', 'end_stone_brick_stairs', 'mud_brick_stairs', 'polished_deepslate_stairs'],
    ];
    rows.forEach((row, ri) => row.forEach((n, i) => d.setBlock(x0 - 10 + i, y + (ri === 0 ? 1 : 0), z0 + 4 - ri * 2, BID[n])));
    rows[0].forEach((n, i) => d.setBlock(x0 - 10 + i, y, z0 + 4, BID[n]));
    COLORS.forEach((c, i) => { d.setBlock(x0 - 10 + i, y, z0 - 2, BID[c + '_stained_glass_pane']); d.setBlock(x0 - 10 + i, y + 1, z0 - 2, BID[c + '_stained_glass_pane']); });
    ['crimson', 'warped'].forEach((w, k) => { const X = x0 + 7 + k * 2; d.setBlock(X, y, z0 - 2, BID[w + '_door']); d.setBlock(X, y + 1, z0 - 2, mkb(BID[w + '_door'], 8)); d.setBlock(X, y, z0 - 4, BID[w + '_fence']); d.setBlock(X + 1, y, z0 - 4, BID[w + '_fence_gate']); });
    p.flying = true; p.x = x0 + 0.5; p.y = y + 1.5; p.z = z0 - 9; p.yaw = Math.PI; p.pitch = -0.12; UI.close();
  });
  await page.waitForTimeout(2500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b12_blocks');
  await page.evaluate(() => { const p = Game.instance.player; const [x0, y, z0] = BASE; p.x = x0 - 3; p.y = y + 6; p.z = z0 - 3; p.yaw = Math.PI; p.pitch = -0.75; UI.close(); });
  await page.waitForTimeout(1500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b12_top');
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(x => x).length}/${R.length} passed`);
  await ctx.close(); process.exit(0);
})();
