// Batch 14: candles, candle cakes, bundles, shelves, chest boats.
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 1000) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 0, seed: '4242' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = 150;
    for (let dx = -14; dx <= 14; dx++) for (let dz = -14; dz <= 14; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 10; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y + 5; p.z = z0 + 0.5;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face, px, py, pz) => ({ x, y, z, v: d.getBlock(x, y, z), face, p: [px !== undefined ? px : x + 0.5 + DIRS[face][0] * 0.5, py !== undefined ? py : y + 0.5 + DIRS[face][1] * 0.5, pz !== undefined ? pz : z + 0.5 + DIRS[face][2] * 0.5] });
    window.SOUNDS = []; const sa = g.sound.at.bind(g.sound); g.sound.at = function (n) { SOUNDS.push(n); return sa.apply(null, arguments); };
    window.GRID = (rows) => { const g9 = Array(9).fill(null); rows.forEach((r, i) => r.forEach((v, j) => g9[i * 3 + j] = v)); const m = matchRecipe(g9, 3); return m ? m.out + 'x' + m.n : null; };
  });
  // ---- candles ----
  let r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    p.gamemode = 'survival'; p.inv[0] = makeStack('red_candle', 5); p.selected = 0;
    const X = x0 - 8, Z = z0 - 8;
    g.tryPlace(HIT(X, y - 1, Z, 5), p.inv[0], 'main'); for (let i = 0; i < 4; i++) g.tryPlace(HIT(X, y, Z, 5), p.inv[0], 'main');
    const v = d.getBlock(X, y, Z); out.n = vanillaState(BLOCKS[v & ID_MASK], v).props.candles; out.left = p.inv[0].count;
    p.inv[1] = makeStack('flint_and_steel', 1); p.selected = 1; g.useItem(p.inv[1], HIT(X, y, Z, 5), 'main');
    out.lit = vanillaState(BLOCKS[d.getBlock(X, y, Z) & ID_MASK], d.getBlock(X, y, Z)).props.lit; out.light = blockLightEmission(d.getBlock(X, y, Z)); out.flint = p.inv[1] && p.inv[1].damage;
    T(2); out.blockLight = d.getLight(X, y, Z) & 15;
    p.selected = 2; g.interactBlock(HIT(X, y, Z, 5)); out.out = blockLightEmission(d.getBlock(X, y, Z)); out.snd = SOUNDS.includes('block.candle.extinguish');
    out.drops = getBlockDrops(d.getBlock(X, y, Z), null, false).map(s => s.id + 'x' + s.count).join();
    // water puts a lit candle out; a waterlogged candle cannot be lit
    d.setBlock(X + 2, y, Z, mkb(BID.candle, 4)); d.setBlock(X + 2, y, Z, mkb(BID.candle, 4 | 32)); T(1); out.wet = blockLightEmission(d.getBlock(X + 2, y, Z)); p.selected = 1; out.wetLight = g.useItem(p.inv[1], HIT(X + 2, y, Z, 5), 'main') && blockLightEmission(d.getBlock(X + 2, y, Z)) > 0;
    // candle cakes: a candle on an uneaten cake; lit; eating drops the candle and leaves a cake with a slice gone
    d.setBlock(X + 4, y, Z, BID.cake); p.inv[0] = makeStack('blue_candle', 1); p.selected = 0; g.tryPlace(HIT(X + 4, y, Z, 5), p.inv[0], 'main');
    out.cc = BLOCKS[d.getBlock(X + 4, y, Z) & ID_MASK].name; p.selected = 1; g.useItem(p.inv[1], HIT(X + 4, y, Z, 5), 'main'); out.ccLight = blockLightEmission(d.getBlock(X + 4, y, Z));
    p.food = 10; p.selected = 3; p.inv[3] = null; const es0 = new Set(g.entities); g.interactBlock(HIT(X + 4, y, Z, 5, X + 4.2, y + 0.5, Z + 0.2));
    out.eaten = [BLOCKS[d.getBlock(X + 4, y, Z) & ID_MASK].name, (d.getBlock(X + 4, y, Z) >>> META_SHIFT) & 7, p.food, g.entities.filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id).join()];
    d.setBlock(X + 6, y, Z, mkb(BID.cake, 2)); p.inv[0] = makeStack('candle', 1); p.selected = 0; out.bitten = g.tryPlace(HIT(X + 6, y, Z, 5), p.inv[0], 'main') && BLOCKS[d.getBlock(X + 6, y, Z) & ID_MASK].candleCake ? 'yes' : 'no';
    out.dye = GRID([['candle', 'lime_dye']]); out.box = blockCollision(mkb(BID.candle, 3), null)[0].map(q => Math.round(q * 16)).join();
    p.gamemode = 'creative'; return out;
  });
  check('candles: up to 4 on a block, lit by flint and steel (3 light per candle: 12), put out by hand, drop as many as there were; water puts them out and stops lighting; a candle on an uneaten cake makes a candle cake (light 3), eating it drops the candle and leaves a bitten cake; dye recipes', r.n === 4 && r.left === 1 && String(r.lit) === 'true' && r.light === 12 && r.flint === 1 && r.blockLight === 12 && r.out === 0 && r.snd && r.drops === 'red_candlex4' && r.wet === 0 && !r.wetLight && r.cc === 'blue_candle_cake' && r.ccLight === 3 && r.eaten[0] === 'cake' && r.eaten[1] === 1 && r.eaten[2] === 12 && r.eaten[3] === 'blue_candle' && r.bitten === 'no' && r.dye === 'lime_candlex1' && r.box === '5,0,5,11,6,10', r);
  // ---- bundles ----
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const out = {}; p.gamemode = 'survival';
    p.inv.fill(null); p.inv[9] = makeStack('bundle', 1); p.inv[10] = makeStack('stone', 40); p.inv[11] = makeStack('ender_pearl', 16); p.inv[12] = makeStack('diamond_sword', 1); p.inv[13] = makeStack('dirt', 64);
    UI.open('inventory'); const ev = (b) => ({ button: b, shiftKey: false });
    // pick the bundle up, click the stone with it (left): all 40 go in
    UI.slotClick({ c: 'inv', i: 9 }, ev(0)); UI.endDrag(ev(0)); out.onCursor = p.cursor && p.cursor.id;
    UI.slotClick({ c: 'inv', i: 10 }, ev(0)); out.after40 = [Bundles.weight(p.cursor), p.inv[10]];
    // 16 pearls weigh 4 each (stack 16): only 6 fit in the 24 left
    UI.slotClick({ c: 'inv', i: 11 }, ev(0)); out.pearls = [p.inv[11] && p.inv[11].count, Bundles.weight(p.cursor)];
    // full: a sword (weight 64) does not go in
    UI.slotClick({ c: 'inv', i: 12 }, ev(0)); out.sword = !!p.inv[12] && SOUNDS.includes('item.bundle.insert_fail');
    out.order = p.cursor.bundle.map(s => s.id + 'x' + s.count).join();
    // right-click an empty slot: the newest stack comes out
    UI.slotClick({ c: 'inv', i: 20 }, ev(2)); out.out1 = p.inv[20] && p.inv[20].id + 'x' + p.inv[20].count;
    // put the bundle down and take a stack out onto the cursor with right-click
    UI.slotClick({ c: 'inv', i: 9 }, ev(0)); UI.endDrag(ev(0)); out.placed = p.inv[9] && p.inv[9].id;
    UI.slotClick({ c: 'inv', i: 9 }, ev(2)); out.cursor2 = p.cursor && p.cursor.id + 'x' + p.cursor.count; p.inv[21] = p.cursor; p.cursor = null;
    // with an item on the cursor, left-click the bundle to put it in
    p.cursor = makeStack('dirt', 10); UI.slotClick({ c: 'inv', i: 9 }, ev(0)); out.dirt = [p.cursor, Bundles.weight(p.inv[9])];
    // a bundle in a bundle weighs 4 + its contents
    const b2 = makeStack('bundle', 1); b2.bundle = [makeStack('cobblestone', 8)]; const b3 = makeStack('bundle', 1); out.nested = [Bundles.insert(b3, b2), Bundles.weight(b3)];
    out.shulker = Bundles.insert(makeStack('bundle', 1), makeStack('shulker_box', 1));
    // dyeing keeps the contents
    UI.close(); UI.open('crafting'); UI.craftGrid = Array(9).fill(null); UI.craftGrid[0] = p.inv[9]; UI.craftGrid[1] = makeStack('red_dye', 1); const res = UI.craftResult(); out.dyed = res && res.id + ':' + (res.bundle || []).map(s => s.id + 'x' + s.count).join('/'); UI.craftGrid = Array(9).fill(null); UI.close();
    // using a bundle in hand throws its stacks out one at a time
    p.inv[0] = makeStack('bundle', 1); p.inv[0].bundle = [makeStack('stone', 3), makeStack('dirt', 2)]; p.selected = 0; const es0 = new Set(g.entities);
    g.useItem(p.inv[0], null, 'main'); g.useItem(p.inv[0], null, 'main'); out.thrown = g.entities.filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id + 'x' + e.stack.count).join(); out.empty = !p.inv[0].bundle;
    out.recipe = GRID([['string'], ['leather']]); out.stack = ITEMS.bundle.maxStack; out.colors = Object.keys(ITEMS).filter(k => /_bundle$/.test(k)).length;
    p.gamemode = 'creative'; return out;
  });
  check('bundles: hold a mixed stack worth 64 (stone weighs 1, pearls 4, a sword 64 does not fit); left-click puts in, right-click takes the newest stack out (to a slot or the cursor); a bundle inside weighs 4 + its contents; no shulker boxes; dyeing keeps the contents; using one in hand throws its stacks out; string over leather; 16 colours', r.onCursor === 'bundle' && r.after40[0] === 40 && r.after40[1] === null && r.pearls[0] === 10 && r.pearls[1] === 64 && r.sword && r.order === 'ender_pearlx6,stonex40' && r.out1 === 'ender_pearlx6' && r.placed === 'bundle' && r.cursor2 === 'stonex40' && r.dirt[0] === null && r.dirt[1] === 10 && r.nested[0] === 1 && r.nested[1] === 12 && r.shulker === 0 && r.dyed === 'red_bundle:dirtx10' && r.thrown === 'stonex3,dirtx2' && r.empty && r.recipe === 'bundlex1' && r.stack === 1 && r.colors === 16, r);
  // ---- shelves ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {}; p.gamemode = 'survival';
    const X = x0 - 1, Z = z0 + 6; p.yaw = 0; // looking north: the shelves face south
    p.inv.fill(null); p.inv[0] = makeStack('oak_shelf', 4); p.selected = 0;
    for (let i = 0; i < 4; i++) g.tryPlace(HIT(X + i, y - 1, Z, 5), p.inv[0], 'main');
    const st = (x) => vanillaState(BLOCKS[d.getBlock(x, y, Z) & ID_MASK], d.getBlock(x, y, Z), (a, b, c) => d.getBlock(x + a, y + b, Z + c)).props;
    out.facing = st(X).facing;
    // facing south, the viewer stands south looking north: left is west (x - 1). Slot 0 is the left third.
    const hitAt = (x, u) => HIT(x, y, Z, 1, x + u, y + 0.5, Z + 1);
    p.inv[0] = makeStack('diamond', 3); g.interactBlock(hitAt(X, 0.1)); out.placed = [d.getBE(X, y, Z).items[0] && d.getBE(X, y, Z).items[0].id, p.inv[0]];
    p.inv[0] = makeStack('emerald', 2); g.interactBlock(hitAt(X, 0.1)); out.swap = [d.getBE(X, y, Z).items[0].id, p.inv[0] && p.inv[0].id];
    g.interactBlock(hitAt(X, 0.9)); out.right = d.getBE(X, y, Z).items[2] && d.getBE(X, y, Z).items[2].id;
    out.analog = analogAt(d, X, y, Z); // left 1 + right 4
    p.inv[0] = null; g.interactBlock(hitAt(X, 0.9)); out.take = p.inv[0] && p.inv[0].id;
    // powered: three shelves side by side join and swap with the whole hotbar
    for (let i = 0; i < 4; i++) d.setBlock(X + i, y - 1, Z, BID.redstone_block); T(3);
    out.chain = [0, 1, 2, 3].map(i => st(X + i).side_chain).join(); out.powered = st(X).powered;
    for (let i = 0; i < 9; i++) p.inv[i] = makeStack('stone', i + 1);
    d.getBE(X, y, Z).items = [makeStack('apple', 1), null, makeStack('bread', 2)];
    g.interactBlock(hitAt(X + 1, 0.5));
    out.hotbar = p.inv.slice(0, 9).map(s => s ? s.id + s.count : '-').join(',');
    out.shelf0 = d.getBE(X, y, Z).items.map(s => s ? s.id + s.count : '-').join(',');
    // the fourth shelf on its own swaps with the 3 rightmost hotbar slots
    for (let i = 6; i < 9; i++) p.inv[i] = makeStack('gold_ingot', i); g.interactBlock(hitAt(X + 3, 0.5)); out.single = Shelves.get(d, X + 3, y, Z).items.map(s => s ? s.id + s.count : '-').join(',');
    out.snd = SOUNDS.includes('block.shelf.multi_swap') && SOUNDS.includes('block.shelf.place_item') && SOUNDS.includes('block.shelf.single_swap') && SOUNDS.includes('block.shelf.take_item') && SOUNDS.includes('block.shelf.activate');
    out.recipe = GRID([['stripped_cherry_log', 'stripped_cherry_log', 'stripped_cherry_log'], [], ['stripped_cherry_log', 'stripped_cherry_log', 'stripped_cherry_log']]);
    out.box = blockCollision(mkb(BID.oak_shelf, 0), null).length; out.burn = [FLAMMABLE[BID.oak_shelf * 2], FLAMMABLE[BID.warped_shelf * 2]];
    // breaking drops what it holds
    const es0 = new Set(g.entities); g.breakBlockAt(X, y, Z, true); out.dropped = g.entities.filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id).sort().join();
    p.gamemode = 'creative'; p.inv.fill(null); return out;
  });
  check('shelves: face the player; the slot is the third you click; an item goes on, swaps with the hand, comes off; comparator 1 + 4 for left and right; powered shelves of the same wood join in threes from the left (left, center, right, then unconnected) and swap with the whole hotbar; one alone swaps the 3 rightmost; 6 from 6 stripped logs; overworld wood burns; break drops the items', r.facing === 'south' && r.placed[0] === 'diamond' && r.placed[1] === null && r.swap[0] === 'emerald' && r.swap[1] === 'diamond' && r.right === 'diamond' && r.analog === 5 && r.take === 'diamond' && r.chain === 'left,center,right,unconnected' && String(r.powered) === 'true' && r.shelf0 === 'stone1,stone2,stone3' && r.hotbar.startsWith('apple1,-,bread2') && r.single === 'gold_ingot6,gold_ingot7,gold_ingot8' && r.snd && r.recipe === 'cherry_shelfx6' && r.box === 3 && r.burn[0] === 30 && r.burn[1] === 0 && r.dropped.length > 0, r);
  // ---- chest boats ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {}; p.gamemode = 'survival';
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) d.setBlock(x0 + dx + 8, y - 1, z0 + dz + 8, BID.water);
    p.inv[0] = makeStack('birch_chest_boat', 1); p.selected = 0; const es0 = new Set(g.entities);
    g.useItem(p.inv[0], HIT(x0 + 8, y - 1, z0 + 8, 5), 'main'); const b = g.entities.find(e => !es0.has(e) && e.type === 'boat'); out.boat = b && [b.chest, b.wood, b.dropItem, b.items.length];
    p.sneaking = true; g.interactEntity(b, null); out.open = UI.screen; UI.data.be.items[0] = makeStack('gold_ingot', 5); UI.close(); p.sneaking = false;
    out.saved = JSON.stringify(g.serializeEntity(b)).includes('gold_ingot');
    g.interactEntity(b, null); out.riding = p.vehicle === b; UI.open('inventory'); out.invKey = UI.screen + ':' + (UI.data && UI.data.be && UI.data.be.boat === b); UI.close();
    p.dismount && p.dismount();
    for (let i = 0; i < 8 && !b.removed; i++) { b.hurtTime = 0; b.hurt(20, p); }
    out.drops = g.entities.filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id).sort().join();
    out.recipe = GRID([['chest', 'oak_boat']]); out.raft = GRID([['bamboo_raft', 'chest']]); out.model = !!MODELS.chest_boat_birch && !!MODELS.chest_boat_bamboo;
    p.gamemode = 'creative'; return out;
  });
  check('chest boats: placed on water with a 27-slot chest; sneak-use opens it; contents are saved with the entity; riding, the inventory key opens the boat chest; broken, it drops the chest boat and its contents; boat + chest recipes (and the bamboo chest raft); models', r.boat && r.boat[0] === true && r.boat[1] === 'birch' && r.boat[2] === 'birch_chest_boat' && r.boat[3] === 27 && r.open === 'chest' && r.saved && r.riding && r.invKey === 'chest:true' && r.drops === 'birch_chest_boat,gold_ingot' && r.recipe === 'oak_chest_boatx1' && r.raft === 'bamboo_chest_raftx1' && r.model, r);
  // ---- picture ----
  await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player;
    for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 8; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    COLORS.slice(0, 8).forEach((c, i) => d.setBlock(x0 - 6 + i, y, z0 + 2, mkb(BID[c + '_candle'], (i & 3) | 4)));
    d.setBlock(x0 - 6, y, z0 + 4, mkb(BID.candle_cake, 1)); d.setBlock(x0 - 4, y, z0 + 4, BID.lime_candle_cake);
    for (let i = 0; i < 4; i++) { d.setBlock(x0 + i, y + 1, z0 + 5, mkb(BID.spruce_shelf, 0 | (i < 3 ? 4 : 0))); Shelves.get(d, x0 + i, y + 1, z0 + 5).items = [makeStack('diamond_sword', 1), makeStack('apple', 1), makeStack('oak_planks', 1)]; d.setBlock(x0 + i, y + 1, z0 + 6, BID.stone); }
    for (let dx = 0; dx < 5; dx++) for (let dz = 0; dz < 3; dz++) d.setBlock(x0 + 4 + dx, y - 1, z0 + 1 + dz, BID.water);
    const b = new Boat(g, d.id, x0 + 6.5, y - 0.1, z0 + 2.5, 'cherry'); makeChestBoat(b); g.addEntity(b);
    p.flying = true; p.x = x0 + 1.5; p.y = y + 2.4; p.z = z0 - 3.5; p.yaw = Math.PI; p.pitch = -0.35; UI.close();
  });
  await page.waitForTimeout(3000); await page.evaluate(() => UI.close());
  await H.shot(page, 'b14_blocks');
  r = await page.evaluate(() => { const p = Game.instance.player; const [x0, y, z0] = BASE; p.x = x0 + 1.5; p.y = y + 0.4; p.z = z0 + 2.2; p.yaw = Math.PI; p.pitch = 0.05; UI.close(); return { err: !!Game.instance._shelfErr }; });
  await page.waitForTimeout(1500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b14_shelves');
  check('shelf items render', !r.err, r);
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(x => x).length}/${R.length} passed`);
  await ctx.close(); process.exit(0);
})();
