// Batch 10: stripped logs and wood, signs and hanging signs, the bamboo raft, copper chests, the crafter's slot toggles,
// water flowing out of waterlogged blocks and waterlogged chests.
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 800) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 0, seed: '4242' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = 140;
    for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 10; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y; p.z = z0 + 0.5; p.yaw = 0; p.pitch = 0;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face) => ({ x, y, z, v: d.getBlock(x, y, z), face, p: [x + 0.5 + DIRS[face][0] * 0.5, y + 0.5 + DIRS[face][1] * 0.5, z + 0.5 + DIRS[face][2] * 0.5] });
  });
  // ---- stripping ----
  let r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; p.gamemode = 'survival';
    const out = {};
    for (const [n, i] of [['oak_log', 0], ['cherry_log', 1], ['crimson_stem', 2], ['bamboo_block', 3], ['pale_oak_wood', 4]]) {
      d.setBlock(x0 + i, y, z0 - 3, mkb(BID[n], 1)); const axe = makeStack('iron_axe', 1); p.inv[0] = axe; p.selected = 0;
      g.useItem(axe, HIT(x0 + i, y, z0 - 3, 5), 'main'); const v = d.getBlock(x0 + i, y, z0 - 3); out[n] = BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT);
    }
    out.axeDamage = p.inv[0] && p.inv[0].damage;
    const grid = (ids) => matchRecipe(ids, 3);
    out.planks = (grid(['stripped_oak_log', null, null, null, null, null, null, null, null]) || {}).out;
    out.wood = (grid(['oak_log', 'oak_log', null, 'oak_log', 'oak_log', null, null, null, null]) || {}).out;
    out.hyphae = (grid(['warped_stem', 'warped_stem', null, 'warped_stem', 'warped_stem', null, null, null, null]) || {}).out;
    p.gamemode = 'creative'; return out;
  });
  check('an axe strips logs, wood, stems and bamboo blocks (keeping the axis); wood and hyphae recipes; stripped logs make planks', r.oak_log === 'stripped_oak_log:1' && r.cherry_log === 'stripped_cherry_log:1' && r.crimson_stem === 'stripped_crimson_stem:1' && r.bamboo_block === 'stripped_bamboo_block:1' && r.pale_oak_wood === 'stripped_pale_oak_wood:1' && r.axeDamage >= 1 && r.planks === 'oak_planks' && r.wood === 'oak_wood' && r.hyphae === 'warped_hyphae', r);

  // ---- signs ----
  r = await page.evaluate(async () => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    // a standing sign on the floor, the player looking north: it faces south (rotation 0)
    p.yaw = 0; p.x = x0 + 0.5; p.z = z0 + 3.5;
    p.inv[0] = makeStack('oak_sign', 4); p.selected = 0;
    g.tryPlace(HIT(x0, y - 1, z0, 5), p.inv[0], 'main');
    let v = d.getBlock(x0, y, z0); out.standing = BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT);
    await new Promise(r => setTimeout(r, 50)); out.screen = UI.screen;
    const inputs = [...document.querySelectorAll('input')].filter(i => i.offsetParent !== null);
    out.inputs = inputs.length;
    const type = (i, text) => { inputs[i].value = text; inputs[i].dispatchEvent(new Event('input', { bubbles: true })); };
    type(0, 'Welcome to'); type(1, 'BLOCKCRAFT'); type(2, 'a very very long line that cannot possibly fit on one sign'); type(3, '<3');
    UI.close();
    const be = d.getBE(x0, y, z0); out.text = be && be.front.lines; out.fitted = be && SignText.width(be.front.lines[2]) <= 90;
    // a wall sign on the side of a block
    d.setBlock(x0 + 3, y, z0, BID.stone); p.inv[0] = makeStack('spruce_sign', 4);
    g.tryPlace(HIT(x0 + 3, y, z0, 1), p.inv[0], 'main'); UI.close();
    v = d.getBlock(x0 + 3, y, z0 + 1); out.wall = BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT);
    // a hanging sign under a block, and one against a wall
    d.setBlock(x0 - 3, y + 3, z0, BID.oak_planks); p.inv[0] = makeStack('cherry_hanging_sign', 4);
    g.tryPlace(HIT(x0 - 3, y + 3, z0, 4), p.inv[0], 'main'); UI.close();
    v = d.getBlock(x0 - 3, y + 2, z0); out.hanging = BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT);
    d.setBlock(x0 + 6, y + 1, z0, BID.stone); p.inv[0] = makeStack('crimson_hanging_sign', 4); p.yaw = 0;
    g.tryPlace(HIT(x0 + 6, y + 1, z0, 2), p.inv[0], 'main'); UI.close();
    v = d.getBlock(x0 + 5, y + 1, z0); out.wallHanging = BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT);
    // dye and glow ink on the front of the standing sign
    p.gamemode = 'survival'; p.inv[0] = makeStack('red_dye', 3); g.interactBlock(HIT(x0, y, z0, 1));
    p.inv[0] = makeStack('glow_ink_sac', 3); g.interactBlock(HIT(x0, y, z0, 1)); p.gamemode = 'creative';
    out.color = be.front.color; out.glow = be.front.glow; out.used = p.inv[0] && p.inv[0].count;
    // from behind, the back side is edited
    p.z = z0 - 3; p.yaw = Math.PI; p.inv[0] = null; g.interactBlock(HIT(x0, y, z0, 0)); out.backSide = UI.data && UI.data.side; UI.close();
    // the wall sign falls when its block goes
    d.setBlock(x0 + 3, y, z0, 0); T(2); out.wallAfter = BLOCKS[d.getBlock(x0 + 3, y, z0 + 1) & ID_MASK].name;
    out.drop = g.entities.some(e => e.type === 'item' && !e.removed && e.stack.id === 'spruce_sign');
    out.sel = blockSelectionBoxes(d.getBlock(x0, y, z0), () => 0); out.coll = blockCollision(d.getBlock(x0, y, z0), () => 0);
    out.recipes = { sign: (matchRecipe(['oak_planks', 'oak_planks', 'oak_planks', 'oak_planks', 'oak_planks', 'oak_planks', null, 'stick', null], 3) || {}).out, hanging: (matchRecipe(['iron_chain', null, 'iron_chain', 'stripped_oak_log', 'stripped_oak_log', 'stripped_oak_log', 'stripped_oak_log', 'stripped_oak_log', 'stripped_oak_log'], 3) || {}).out };
    p.x = x0 + 0.5; p.y = y + 0.5; p.z = z0 + 4.5; p.yaw = 0; p.pitch = -0.05;
    return out;
  });
  await page.waitForTimeout(800); await page.evaluate(() => { if (UI.screen) UI.close(); }); await page.waitForTimeout(1500); await page.evaluate(() => { if (UI.screen) UI.close(); }); await H.shot(page, 'b10_signs');
  check('signs: standing (rotation from the player), wall, hanging from a ceiling and from a wall; the editor writes four lines that fit; dye and glow ink; the back side; signs fall with their support; recipes', r.standing === 'oak_sign:0' && r.screen === 'sign' && r.inputs === 4 && r.text && r.text[0] === 'Welcome to' && r.text[1] === 'BLOCKCRAFT' && r.fitted && r.text[2].length < 40 && r.wall === 'spruce_wall_sign:1' && /^cherry_hanging_sign:/.test(r.hanging) && /^crimson_wall_hanging_sign:[0-3]$/.test(r.wallHanging) && r.color === 'red' && r.glow === true && r.used === 2 && r.backSide === 'back' && r.wallAfter === 'air' && r.drop && r.sel && r.sel.length && r.coll === null && r.recipes.sign === 'oak_sign' && r.recipes.hanging === 'oak_hanging_sign', r);

  // ---- the bamboo raft ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    for (let dx = -2; dx <= 2; dx++) for (let dz = 5; dz <= 9; dz++) d.setBlock(x0 + dx, y - 1, z0 + dz, BID.water);
    const st = makeStack('bamboo_raft', 1); g.player.inv[0] = st; g.player.selected = 0;
    const n0 = g.entities.length; g.useItem(st, HIT(x0, y - 1, z0 + 7, 5), 'main');
    const b = g.entities.find(e => e.type === 'boat' && e.wood === 'bamboo'); out.placed = !!b; out.drop = b && b.dropItem;
    out.recipe = (matchRecipe(['bamboo_planks', null, 'bamboo_planks', 'bamboo_planks', 'bamboo_planks', 'bamboo_planks', null, null, null], 3) || {}).out;
    out.model = !!MODELS.boat_bamboo && MODELS.boat_bamboo === MODELS.raft;
    return out;
  });
  check('the bamboo raft: crafted from bamboo planks, placed on water as a raft, drops itself', r.placed && r.drop === 'bamboo_raft' && r.recipe === 'bamboo_raft' && r.model, r);

  // ---- copper chests ----
  r = await page.evaluate(async () => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    p.x = x0 - 5.5; p.z = z0 + 0.5; p.yaw = 0;
    p.inv[0] = makeStack('copper_chest', 4);
    g.tryPlace(HIT(x0 - 6, y - 1, z0 - 4, 5), p.inv[0], 'main'); g.tryPlace(HIT(x0 - 5, y - 1, z0 - 4, 5), p.inv[0], 'main');
    p.inv[0] = makeStack('chest', 4); g.tryPlace(HIT(x0 - 4, y - 1, z0 - 4, 5), p.inv[0], 'main');
    const a = d.getBlock(x0 - 6, y, z0 - 4), b = d.getBlock(x0 - 5, y, z0 - 4), c = d.getBlock(x0 - 4, y, z0 - 4);
    out.pair = [ChestPair.type(a), ChestPair.type(b), ChestPair.type(c)]; out.names = [a, b, c].map(v => BLOCKS[v & ID_MASK].name);
    g.interactBlock(HIT(x0 - 6, y, z0 - 4, 5)); out.ui = UI.screen; out.slots = UI.data && UI.data.be && UI.data.be.items.length;
    if (UI.data && UI.data.be) UI.data.be.items[40] = makeStack('diamond', 3); UI.close();
    // weathering keeps the pair and the items; an axe scrapes it back
    for (let i = 0; i < 4000 && (d.getBlock(x0 - 6, y, z0 - 4) & ID_MASK) === BID.copper_chest; i++) BlockLogic.randomTick(d, x0 - 6, y, z0 - 4, d.getBlock(x0 - 6, y, z0 - 4), BLOCKS[d.getBlock(x0 - 6, y, z0 - 4) & ID_MASK]);
    const w = d.getBlock(x0 - 6, y, z0 - 4); out.weathered = BLOCKS[w & ID_MASK].name; out.stillPair = !!ChestPair.partner(d, x0 - 6, y, z0 - 4);
    const be = containerAt(d, x0 - 6, y, z0 - 4); out.items = be && be.items.filter(Boolean).map(s => s.id + 'x' + s.count);
    const axe = makeStack('iron_axe', 1); p.inv[0] = axe; g.useItem(axe, HIT(x0 - 6, y, z0 - 4, 5), 'main'); out.scraped = BLOCKS[d.getBlock(x0 - 6, y, z0 - 4) & ID_MASK].name;
    out.recipe = (matchRecipe(['copper_ingot', 'copper_ingot', 'copper_ingot', 'copper_ingot', 'chest', 'copper_ingot', 'copper_ingot', 'copper_ingot', 'copper_ingot'], 3) || {}).out;
    out.sound = chestSound(mkb(BID.weathered_copper_chest, 0), 'open');
    // a chest placed in water keeps the water
    for (let dz = 3; dz <= 4; dz++) d.setBlock(x0 - 8, y, z0 + dz, BID.water);
    p.inv[0] = makeStack('oxidized_copper_chest', 1); g.tryPlace(HIT(x0 - 8, y - 1, z0 + 3, 5), p.inv[0], 'main');
    out.wl = aquaV(d.getBlock(x0 - 8, y, z0 + 3)); out.wlState = vanillaState(BLOCKS[d.getBlock(x0 - 8, y, z0 + 3) & ID_MASK], d.getBlock(x0 - 8, y, z0 + 3)).props;
    p.x = x0 - 5; p.y = y + 1.5; p.z = z0 + 0.5; p.yaw = 0; p.pitch = -0.3;
    return out;
  });
  await page.waitForTimeout(800); await page.evaluate(() => { if (UI.screen) UI.close(); }); await page.waitForTimeout(1200); await page.evaluate(() => { if (UI.screen) UI.close(); }); await H.shot(page, 'b10_copper_chests');
  check('copper chests: open as chests, two make a double chest (not with a plain chest), weathering keeps the pair and the items, an axe scrapes them, the recipe, stage sounds, waterlogged', r.pair[0] && r.pair[1] && r.pair[0] !== r.pair[1] && r.pair[2] === 0 && r.ui === 'chest' && r.slots === 54 && r.weathered === 'exposed_copper_chest' && r.stillPair && r.items && r.items.includes('diamondx3') && r.scraped === 'copper_chest' && r.recipe === 'copper_chest' && r.sound === 'block.copper_chest_weathered.open' && r.wl && r.wlState.waterlogged === true, r);

  // ---- the crafter's slot toggles ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    d.setBlock(x0 + 8, y, z0 - 6, mkb(BID.crafter, 0)); g.interactBlock(HIT(x0 + 8, y, z0 - 6, 5));
    const be = UI.data.be; out.screen = UI.screen;
    UI.slotClick({ c: 'be', i: 4 }, { button: 0, shiftKey: false }); out.disabled = be.disabled && be.disabled[4];
    out.cls = [...document.querySelectorAll('.slot.crafter-off')].length;
    // a hopper above fills the other slots, not the disabled one
    out.slots = insertSlots(be, 4, 'stone');
    out.signal = containerSignal(be);
    UI.slotClick({ c: 'be', i: 4 }, { button: 0, shiftKey: false }); out.enabledAgain = !be.disabled[4];
    UI.slotClick({ c: 'be', i: 0 }, { button: 0, shiftKey: false }); UI.close();
    return out;
  });
  check('the crafter: clicking an empty slot disables it (crossed out), hoppers skip it, comparators count it, clicking again enables it', r.screen === 'dispenser' && r.disabled === true && r.cls >= 1 && !r.slots.includes(4) && r.slots.length === 8 && r.signal === 1 && r.enabledAgain, r);

  // ---- water flowing out of waterlogged blocks ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const X = x0 + 4, Z = z0 + 6;
    d.setBlock(X, y + 3, Z, BID.stone);
    d.setBlock(X, y + 2, Z, mkb(BID.oak_fence, 32)); // a waterlogged fence in the air
    d.setBlock(X - 3, y + 2, Z - 3, mkb(BID.oak_slab, 0 | 32)); d.setBlock(X - 3, y + 1, Z - 3, 0); // a waterlogged bottom slab
    for (let i = 0; i < 120; i++) g.tick();
    const n = (x, yy, z) => BLOCKS[d.getBlock(x, yy, z) & ID_MASK].name;
    out.fenceDown = n(X, y + 1, Z); out.fenceSide = n(X + 1, y + 2, Z); out.slabDown = n(X - 3, y + 1, Z - 3); out.slabSide = n(X - 2, y + 2, Z - 3);
    // removing the water from the fence (a bucket) dries the flow up again
    d.setBlock(X, y + 2, Z, mkb(BID.oak_fence, 0)); for (let i = 0; i < 200; i++) g.tick(); out.dried = n(X + 1, y + 2, Z);
    return out;
  });
  check('water flows out of waterlogged blocks (but not through a full face, like the bottom of a slab), and dries up when they are emptied', r.fenceDown === 'water' && r.fenceSide === 'water' && r.slabDown !== 'water' && r.slabSide === 'water' && r.dried !== 'water', r);

  // ---- saving: signs, rafts, copper chests survive a reload ----
  r = await page.evaluate(async () => {
    const g = Game.instance; const [x0, y, z0] = BASE; await g.saveWorld(); const id = g.world.meta.id;
    const data = await g.storage.loadChunk(id, 0, x0 >> 4, z0 >> 4); const be = (data.be || []).find(b => b.type === 'sign');
    return { sign: be && be.front && be.front.lines[1], color: be && be.front.color };
  });
  check('signs keep their text when saved', r.sign === 'BLOCKCRAFT' && r.color === 'red', r);
  console.log('errors:', errs.slice(0, 5));
  check('no errors', errs.length === 0, errs.slice(0, 3));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
