// Batch 13: redstone and utility blocks.
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 1000) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 0, seed: '4242' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; g.world.rules.advance_time = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = 150;
    for (let dx = -16; dx <= 16; dx++) for (let dz = -16; dz <= 16; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 14; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y + 6; p.z = z0 + 0.5;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face, px, py, pz) => ({ x, y, z, v: d.getBlock(x, y, z), face, p: [px !== undefined ? px : x + 0.5 + DIRS[face][0] * 0.5, py !== undefined ? py : y + 0.5 + DIRS[face][1] * 0.5, pz !== undefined ? pz : z + 0.5 + DIRS[face][2] * 0.5] });
    window.SOUNDS = []; const sa = g.sound.at.bind(g.sound); g.sound.at = function (n) { SOUNDS.push(n); return sa.apply(null, arguments); };
    window.GRID = (rows) => { const g9 = Array(9).fill(null); rows.forEach((r, i) => r.forEach((v, j) => g9[i * 3 + j] = v)); const m = matchRecipe(g9, 3); return m ? m.out + 'x' + m.n : null; };
  });
  // ---- blocks, items, recipes ----
  let r = await page.evaluate(() => {
    const names = ['note_block', 'jukebox', 'daylight_detector', 'target', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate', 'trapped_chest', 'ender_chest', 'calibrated_sculk_sensor', 'chiseled_bookshelf'];
    const discs = Object.keys(ITEMS).filter(k => k.startsWith('music_disc_'));
    return {
      missing: names.filter(n => !ITEMS[n] || BID[n] === undefined), discs: discs.length, stack: ITEMS.music_disc_cat.maxStack,
      recipes: [GRID([['oak_planks', 'oak_planks', 'oak_planks'], ['oak_planks', 'redstone', 'oak_planks'], ['oak_planks', 'oak_planks', 'oak_planks']]), GRID([['birch_planks', 'birch_planks', 'birch_planks'], ['birch_planks', 'diamond', 'birch_planks'], ['birch_planks', 'birch_planks', 'birch_planks']]),
        GRID([['glass', 'glass', 'glass'], ['quartz', 'quartz', 'quartz'], ['oak_slab', 'oak_slab', 'oak_slab']]), GRID([[null, 'redstone'], ['redstone', 'hay_block', 'redstone'], [null, 'redstone']]), GRID([['gold_ingot', 'gold_ingot']]), GRID([['iron_ingot', 'iron_ingot']]),
        GRID([['chest', 'tripwire_hook']]), GRID([['obsidian', 'obsidian', 'obsidian'], ['obsidian', 'ender_eye', 'obsidian'], ['obsidian', 'obsidian', 'obsidian']]), GRID([[null, 'amethyst_shard'], ['amethyst_shard', 'sculk_sensor', 'amethyst_shard']]),
        GRID([['oak_planks', 'oak_planks', 'oak_planks'], ['oak_slab', 'oak_slab', 'oak_slab'], ['oak_planks', 'oak_planks', 'oak_planks']])],
      loot: LOOT_TABLES.simple_dungeon[0].entries.filter(e => /disc/.test(e[0] || '')).map(e => e[0] + ':' + e[1]).join(), pig: LOOT_TABLES.bastion_other[0].entries.some(e => e[0] === 'music_disc_pigstep'),
      sounds: [blockSetSound(BLOCKS[BID.crimson_button], 'button', 'click_on'), blockSetSound(BLOCKS[BID.iron_door], 'door', 'open'), blockSetSound(BLOCKS[BID.cherry_fence_gate], 'fence_gate', 'open'), blockSetSound(BLOCKS[BID.polished_blackstone_pressure_plate], 'pressure_plate', 'click_on'), blockSetSound(BLOCKS[BID.light_weighted_pressure_plate], 'pressure_plate', 'click_on'), blockSetSound(BLOCKS[BID.bamboo_trapdoor], 'trapdoor', 'close')],
    };
  });
  check('10 new blocks and 21 music discs (stack 1); vanilla recipes; discs in dungeon (otherside 2, 13 15, cat 15) and bastion loot; the vanilla button/plate/door/gate sound per material', r.missing.length === 0 && r.discs === 21 && r.stack === 1 && r.recipes.join() === 'note_blockx1,jukeboxx1,daylight_detectorx1,targetx1,light_weighted_pressure_platex1,heavy_weighted_pressure_platex1,trapped_chestx1,ender_chestx1,calibrated_sculk_sensorx1,chiseled_bookshelfx1' && r.loot === 'music_disc_otherside:2,music_disc_13:15,music_disc_cat:15' && r.pig && r.sounds.join() === 'block.nether_wood_button.click_on,block.iron_door.open,block.cherry_wood_fence_gate.open,block.stone_pressure_plate.click_on,block.metal_pressure_plate.click_on,block.bamboo_wood_trapdoor.close', r);
  // ---- note blocks ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const X = x0 - 10, Z = z0 - 10; const inst = {};
    for (const b of ['dirt', 'stone', 'sand', 'glass', 'oak_planks', 'gold_block', 'clay', 'packed_ice', 'white_wool', 'bone_block', 'iron_block', 'soul_sand', 'pumpkin', 'emerald_block', 'hay_block', 'glowstone', 'deepslate', 'crimson_planks', 'copper_block']) { d.setBlock(X, y, Z, BID[b]); d.setBlock(X, y + 1, Z, BID.note_block); const v = d.getBlock(X, y + 1, Z); inst[b] = vanillaState(BLOCKS[BID.note_block], v, (a, b2, c) => d.getBlock(X + a, y + 1 + b2, Z + c)).props.instrument; }
    out.inst = inst;
    d.setBlock(X, y, Z, BID.stone); d.setBlock(X, y + 1, Z, BID.note_block); SOUNDS.length = 0;
    g.interactBlock(HIT(X, y + 1, Z, 5)); g.interactBlock(HIT(X, y + 1, Z, 5)); out.note = d.getBlock(X, y + 1, Z) >>> META_SHIFT; out.s1 = SOUNDS.slice();
    for (let i = 0; i < 23; i++) g.interactBlock(HIT(X, y + 1, Z, 5)); out.wrap = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 31;
    // redstone: plays on the rising edge only
    SOUNDS.length = 0; d.setBlock(X + 1, y + 1, Z, BID.redstone_block); T(2); const a = SOUNDS.filter(s => s.startsWith('block.note_block')).length; out.powered = !!((d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 32);
    d.setBlock(X, y + 1, Z - 1, BID.stone); T(2); out.again = SOUNDS.filter(s => s.startsWith('block.note_block')).length - a; out.first = a;
    d.setBlock(X + 1, y + 1, Z, 0); T(2); out.unpowered = !((d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 32);
    // nothing with a block on top
    d.setBlock(X, y + 2, Z, BID.stone); SOUNDS.length = 0; g.interactBlock(HIT(X, y + 1, Z, 1)); out.blocked = SOUNDS.filter(s => s.startsWith('block.note_block')).length;
    d.setBlock(X, y + 2, Z, BID.dragon_head !== undefined ? BID.dragon_head : 0); SOUNDS.length = 0; NoteBlocks.play(d, X, y + 1, Z); out.head = SOUNDS.join();
    return out;
  });
  const I = r.inst;
  check('note blocks: instruments from the block below (harp, basedrum, snare, hat, bass, bell, flute, chime, guitar, xylophone, iron xylophone, cow bell, didgeridoo, bit, banjo, pling); right-click raises the note (wraps at 25); plays once per redstone rising edge; silent under a block; a dragon head imitates the dragon', I.dirt === 'harp' && I.stone === 'basedrum' && I.sand === 'snare' && I.glass === 'hat' && I.oak_planks === 'bass' && I.gold_block === 'bell' && I.clay === 'flute' && I.packed_ice === 'chime' && I.white_wool === 'guitar' && I.bone_block === 'xylophone' && I.iron_block === 'iron_xylophone' && I.soul_sand === 'cow_bell' && I.pumpkin === 'didgeridoo' && I.emerald_block === 'bit' && I.hay_block === 'banjo' && I.glowstone === 'pling' && I.deepslate === 'basedrum' && I.crimson_planks === 'bass' && I.copper_block === 'harp' && r.note === 2 && r.s1.includes('block.note_block.basedrum') && r.wrap === 0 && r.first === 1 && r.again === 0 && r.powered && r.unpowered && r.blocked === 0 && r.head === 'block.note_block.imitate.ender_dragon', r);
  // ---- jukeboxes ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 - 6, Z = z0 - 10; d.setBlock(X, y, Z, BID.jukebox); p.gamemode = 'survival'; p.inv[0] = makeStack('music_disc_cat', 1); p.selected = 0;
    g.interactBlock(HIT(X, y, Z, 5)); const be = d.getBE(X, y, Z);
    out.has = (d.getBlock(X, y, Z) >>> META_SHIFT) & 1; out.playing = be.playing; out.left = !!p.inv[0]; out.weak = RS.weakFrom(d, X, y, Z, 0); out.analog = analogAt(d, X, y, Z); out.bar = (g.actionbar || {}).text;
    // the song ends after its length (cat: 185 s); the comparator still reads the disc
    be.t = 185 * 20 + 18; T(3); out.after = [be.playing, RS.weakFrom(d, X, y, Z, 0), analogAt(d, X, y, Z)];
    const es0 = new Set(g.entities); g.interactBlock(HIT(X, y, Z, 5)); out.ejected = g.entities.filter(e => !es0.has(e) && e.type === 'item').map(e => e.stack.id).join(); out.empty = !be.items[0] && !((d.getBlock(X, y, Z) >>> META_SHIFT) & 1);
    for (const e of g.entities) if (!es0.has(e)) e.removed = true;
    // a hopper puts a disc in, and it plays
    d.setBlock(X, y + 1, Z, mkb(BID.hopper, 4)); T(1); const hb = containerAt(d, X, y + 1, Z); hb.items[0] = makeStack('music_disc_5', 1); hb.items[1] = makeStack('stone', 3); T(12);
    out.hopper = [be.items[0] && be.items[0].id, be.playing, analogAt(d, X, y, Z), hb.items[1] && hb.items[1].count];
    p.gamemode = 'creative'; p.inv[0] = null; return out;
  });
  check('jukeboxes: a disc goes in and plays (has_record, a redstone signal of 15, "Now Playing"), the comparator reads the disc (cat 2), the song ends after its length (signal off, the comparator still reads it), clicking ejects it; a hopper inserts discs only (5 reads 15)', r.has === 1 && r.playing && !r.left && r.weak === 15 && r.analog === 2 && /cat/.test(r.bar || '') && r.after[0] === false && r.after[1] === 0 && r.after[2] === 2 && r.ejected === 'music_disc_cat' && r.empty && r.hopper[0] === 'music_disc_5' && r.hopper[1] === true && r.hopper[2] === 15 && r.hopper[3] === 3, r);
  r = await page.evaluate(async () => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const X = x0 - 6, Z = z0 - 8; d.setBlock(X, y, Z, BID.jukebox); const be = Jukebox.get(d, X, y, Z);
    const base = Jukebox.audio.size; be.items[0] = makeStack('music_disc_pigstep', 1); Jukebox.start(d, be); await new Promise(r => setTimeout(r, 900));
    const out = { files: !!(g.sound.music && g.sound.music.files.has('records/pigstep.ogg')), records: g.sound.music ? [...g.sound.music.files.keys()].filter(k => k.startsWith('records/')).length : 0, audio: [...Jukebox.audio.keys()].filter(k => k.includes('#pigstep#')).length };
    be.items[0] = null; Jukebox.sync(d, be); await new Promise(r => setTimeout(r, 600)); out.stopped = [...Jukebox.audio.keys()].filter(k => k.includes('#pigstep#')).length; d.setBlock(X, y, Z, 0); for (const a of Jukebox.audio.values()) { try { a.el.pause(); } catch (e) { } } return out;
  });
  r.self = await page.evaluate(() => SELF_HTML.includes('<script id="shared-src">') && SELF_HTML.length < 8e6);
  check('the 21 records are in the assets build and a playing jukebox streams its record (stopped when the disc goes)', r.files && r.records === 21 && r.audio === 1 && r.stopped === 0 && r.self, r);
  // ---- daylight detectors ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const w = g.world; const out = {};
    const X = x0 - 2, Z = z0 - 10; d.setBlock(X, y, Z, BID.daylight_detector); T(1);
    const at = (t) => { w.dayTime = t; Daylight.update(g, d, X, y, Z); return (d.getBlock(X, y, Z) >>> META_SHIFT) & 15; };
    out.noon = at(6000); out.midnight = at(18000); out.morning = at(1000); out.evening = at(11000);
    g.interactBlock(HIT(X, y, Z, 5)); out.inv = !!((d.getBlock(X, y, Z) >>> META_SHIFT) & 16); out.invMid = at(18000); out.invNoon = at(6000);
    g.interactBlock(HIT(X, y, Z, 5)); w.dayTime = 6000; d.setBlock(X, y, Z, mkb(BID.daylight_detector, 0)); T(21); out.ticked = (d.getBlock(X, y, Z) >>> META_SHIFT) & 15;
    out.be = !!d.getBE(X, y, Z); out.box = blockSelectionBoxes(d.getBlock(X, y, Z), () => 0)[0][4] * 16;
    // the vanilla formula, for the morning value
    const sky = 15 - Math.floor((() => { w.dayTime = 1000; return w.skyDarken(); })()); let f = w.celestialAngle(1000) * Math.PI * 2; const f1 = f < Math.PI ? 0 : Math.PI * 2; f += (f1 - f) * 0.2; out.expMorning = Math.max(0, Math.min(15, Math.round(sky * Math.cos(f))));
    w.dayTime = 6000; return out;
  });
  check('daylight detectors: 15 at noon, 0 at midnight, the vanilla curve in between; inverted (right-click): 15 minus the sky light (11 at midnight, 0 at noon); updated every 20 ticks; 6 px tall', r.noon === 15 && r.midnight === 0 && r.morning === r.expMorning && r.morning > 0 && r.morning < 15 && r.evening > 0 && r.inv && r.invMid === 11 && r.invNoon === 0 && r.ticked === 15 && r.be && r.box === 6, r);
  // ---- targets ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const X = x0 + 2, Z = z0 - 10; d.setBlock(X, y + 1, Z, BID.target);
    Target.hit(g, d, X, y + 1, Z, X + 0.5, y + 1.5, Z, 0, true); out.centre = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15; T(19); out.at19 = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15; T(2); out.at21 = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15;
    Target.hit(g, d, X, y + 1, Z, X + 0.97, y + 1.97, Z, 0, false); out.edge = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15; T(9); out.snow = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15;
    Target.hit(g, d, X, y + 1, Z, X + 0.75, y + 1.5, Z, 0, false); out.mid = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15; T(9);
    // a real arrow flying into it
    const a = new Arrow(g, d.id, X + 0.5, y + 1.5, Z - 4, 0, 0, 1.5, null, 2); g.addEntity(a); T(6); out.arrow = (d.getBlock(X, y + 1, Z) >>> META_SHIFT) & 15; a.removed = true;
    out.lamp = (() => { d.setBlock(X + 1, y + 1, Z, BID.redstone_lamp); T(2); return (d.getBlock(X + 1, y + 1, Z) >>> META_SHIFT) & 1; })();
    return out;
  });
  check('target blocks: 15 for a hit in the centre, 1 at the edge, 8 halfway; arrows hold it 20 ticks, other projectiles 8; a real arrow lights it and powers a lamp', r.centre === 15 && r.at19 === 15 && r.at21 === 0 && r.edge === 1 && r.snow === 0 && r.mid === 8 && r.arrow >= 10 && r.lamp === 1, r);
  // ---- weighted pressure plates ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const L = [x0 + 6, y, z0 - 10], Hh = [x0 + 8, y, z0 - 10]; d.setBlock(...L, BID.light_weighted_pressure_plate); d.setBlock(...Hh, BID.heavy_weighted_pressure_plate);
    const drop = (pos, n) => { const es = []; for (let i = 0; i < n; i++) { const e = new ItemEntity(g, d.id, pos[0] + 0.5, pos[1] + 0.05, pos[2] + 0.5, makeStack('stone', 1)); e.pickupDelay = 9999; e.noMerge = true; e.age = 0; g.addEntity(e); es.push(e); } return es; };
    const a = drop(L, 5), b = drop(Hh, 25); T(3);
    out.light = (d.getBlock(...L) >>> META_SHIFT) & 15; out.heavy = (d.getBlock(...Hh) >>> META_SHIFT) & 15;
    for (const e of a.concat(b)) e.removed = true; T(12); out.off = [(d.getBlock(...L) >>> META_SHIFT) & 15, (d.getBlock(...Hh) >>> META_SHIFT) & 15];
    const c = drop(L, 20); T(3); out.cap = (d.getBlock(...L) >>> META_SHIFT) & 15; for (const e of c) e.removed = true; T(12);
    out.snd = SOUNDS.includes('block.metal_pressure_plate.click_on') && SOUNDS.includes('block.metal_pressure_plate.click_off');
    return out;
  });
  check('weighted plates: light = number of entities (5 items: 5, capped at 15), heavy = entities / 10 rounded up (25: 3); off again 10 ticks after they leave; metal click sounds', r.light === 5 && r.heavy === 3 && r.off.join() === '0,0' && r.cap === 15 && r.snd, r);
  // ---- trapped chests and ender chests ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 + 10, Z = z0 - 10; d.setBlock(X, y, Z, BID.trapped_chest); d.setBlock(X + 1, y, Z, BID.redstone_lamp);
    g.interactBlock(HIT(X, y, Z, 5)); T(1); out.open = UI.screen; out.weak = RS.weakFrom(d, X, y, Z, 3); out.strong = RS.strongFrom(d, X, y, Z, 4); out.lamp = (d.getBlock(X + 1, y, Z) >>> META_SHIFT) & 1;
    UI.close(); T(6); out.closed = [RS.weakFrom(d, X, y, Z, 3), (d.getBlock(X + 1, y, Z) >>> META_SHIFT) & 1];
    // ender chests: one inventory for the player, wherever it is opened
    d.setBlock(X, y, Z + 3, BID.ender_chest); d.setBlock(X + 3, y, Z + 3, BID.ender_chest);
    g.interactBlock(HIT(X, y, Z + 3, 5)); out.e1 = UI.screen; UI.data.be.items[4] = makeStack('diamond', 7); UI.close();
    g.interactBlock(HIT(X + 3, y, Z + 3, 5)); out.e2 = UI.data && UI.data.be.items[4] && UI.data.be.items[4].count; UI.close();
    out.pdata = (g.playerData().ender || [])[4]; out.drops = [getBlockDrops(BID.ender_chest, { id: 'diamond_pickaxe' }, false).map(s => s.id + 'x' + s.count).join(), getBlockDrops(BID.ender_chest, { id: 'diamond_pickaxe' }, true).map(s => s.id).join()];
    out.light = BLOCKS[BID.ender_chest].light; out.sounds = SOUNDS.includes('block.ender_chest.open') && SOUNDS.includes('block.ender_chest.close');
    // ender chests next to each other do not pair; trapped chests pair with trapped only
    p.inv[0] = makeStack('ender_chest', 2); p.selected = 0; g.tryPlace(HIT(X + 4, y - 1, Z + 3, 5), p.inv[0], 'main'); out.pair = vanillaState(BLOCKS[BID.ender_chest], d.getBlock(X + 3, y, Z + 3)).props.type;
    return out;
  });
  check('trapped chests: power while open (1 viewer: weak 1, strong 1 downward, a lamp beside lights), off when closed; ender chests: the same 27 slots from any ender chest, saved with the player, 8 obsidian without silk touch, light 7, own sounds, never paired', r.open === 'chest' && r.weak === 1 && r.strong === 1 && r.lamp === 1 && r.closed.join() === '0,0' && r.e1 === 'chest' && r.e2 === 7 && r.pdata && r.pdata.id === 'diamond' && r.drops[0] === 'obsidianx8' && r.drops[1] === 'ender_chest' && r.light === 7 && r.sounds && r.pair === 'single', r);
  // ---- calibrated sculk sensors and vibrations ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 - 10, Z = z0 + 4; p.yaw = 0; // looking north: the amethyst side faces the player (south)
    p.inv[0] = makeStack('calibrated_sculk_sensor', 1); p.selected = 0; g.tryPlace(HIT(X, y - 1, Z, 5), p.inv[0], 'main');
    out.facing = vanillaState(BLOCKS[BID.calibrated_sculk_sensor], d.getBlock(X, y, Z)).props.facing;
    d.setBlock(X + 3, y, Z, BID.sculk_sensor); Sculk.scan(g);
    const fire = (fx, fz, freq) => { Vibes.emit(g, d, fx + 0.5, y + 0.5, fz + 0.5, freq, false); T(16); };
    const reset = () => { for (const [a, b] of [[X, Z], [X + 3, Z]]) { const v = d.getBlock(a, y, b); d.setBlock(a, y, b, mkb(v & ID_MASK, (v >>> META_SHIFT) & ~3)); } Vibes.pending.length = 0; };
    // no input: any frequency, 16 blocks; the plain sensor hears 8
    fire(X, Z - 12, 13); out.far = [(d.getBlock(X, y, Z) >>> META_SHIFT) & 3, (d.getBlock(X + 3, y, Z) >>> META_SHIFT) & 3]; reset(); T(30);
    // travel time: one tick per block
    Vibes.emit(g, d, X + 0.5, y + 0.5, Z - 9.5, 13, false); T(5); out.early = (d.getBlock(X, y, Z) >>> META_SHIFT) & 3; T(6); out.arrived = (d.getBlock(X, y, Z) >>> META_SHIFT) & 3; out.power = RS.weakFrom(d, X, y, Z, 2); out.noOut = RS.weakFrom(d, X, y, Z, 1); out.comp = analogAt(d, X, y, Z); T(30); reset();
    // calibrated: a signal of 13 on the amethyst side (south) lets only frequency 13 through
    d.setBlock(X, y, Z + 4, BID.redstone_block); for (const k of [3, 2, 1]) d.setBlock(X, y, Z + k, BID.redstone_wire); T(3); reset(); T(30); reset(); out.input = Vibes.inputOf(d, X, y, Z, 1);
    fire(X, Z - 4, 12); out.f12 = (d.getBlock(X, y, Z) >>> META_SHIFT) & 3; reset(); T(30);
    fire(X, Z - 4, 13); out.f13 = (d.getBlock(X, y, Z) >>> META_SHIFT) & 3; reset(); T(30); for (const k of [1, 2, 3, 4]) d.setBlock(X, y, Z + k, 0); T(2);
    // wool between blocks the vibration; steps on wool make none
    for (let dx = -1; dx <= 1; dx++) for (let k = 0; k < 3; k++) d.setBlock(X + dx, y + k, Z - 2, BID.white_wool);
    reset(); T(30); reset();
    fire(X, Z - 5, 13); out.wool = (d.getBlock(X, y, Z) >>> META_SHIFT) & 3; reset(); for (let dx = -1; dx <= 1; dx++) for (let k = 0; k < 3; k++) d.setBlock(X + dx, y + k, Z - 2, 0); T(30);
    d.setBlock(X, y - 1, Z - 3, BID.white_wool); out.step = Sculk.vibrate(g, X + 0.5, y, Z - 2.5, true); d.setBlock(X, y - 1, Z - 3, BID.stone); Vibes.pending.length = 0;
    // frequencies of block changes
    out.freq = [Vibes.blockFreq(0, BID.stone), Vibes.blockFreq(BID.stone, 0), Vibes.blockFreq(BID.stone, BID.dirt), Vibes.blockFreq(mkb(BID.oak_door, 0), mkb(BID.oak_door, 4)), Vibes.blockFreq(mkb(BID.oak_door, 4), mkb(BID.oak_door, 0)), Vibes.blockFreq(mkb(BID.lever, 0), mkb(BID.lever, 8))];
    out.drops = [getBlockDrops(BID.calibrated_sculk_sensor, null, false).length, getBlockDrops(BID.calibrated_sculk_sensor, null, true).map(s => s.id).join()];
    return out;
  });
  check('calibrated sculk sensors: amethyst side toward the player; 16 block range (a plain sensor 8); vibrations travel a block a tick; output by distance on every side but the input, comparator = frequency; an input of 13 lets only frequency 13 through; wool blocks vibrations and silences steps; place 13, break 12, change 11, open 10, close 9; silk touch only', r.facing === 'south' && r.far[0] === 1 && r.far[1] === 0 && r.early === 0 && r.arrived === 1 && r.power === 15 - Math.floor(15 * 10 / 16) && r.noOut === 0 && r.comp === 13 && r.input === 13 && r.f12 === 0 && r.f13 > 0 && r.wool === 0 && r.step === false && r.freq.join() === '13,12,11,10,9,10' && r.drops[0] === 0 && r.drops[1] === 'calibrated_sculk_sensor', r);
  // ---- chiseled bookshelves ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 - 4, Z = z0 + 4; p.yaw = 0; p.inv[0] = makeStack('chiseled_bookshelf', 1); p.selected = 0; p.gamemode = 'survival';
    g.tryPlace(HIT(X, y - 1, Z, 5), p.inv[0], 'main'); const v = d.getBlock(X, y, Z); out.facing = vanillaState(BLOCKS[v & ID_MASK], v).props.facing;
    // facing south: the front is at z + 1; left to right as you look at it is x = 0 .. 1
    p.inv[0] = makeStack('book', 3); p.inv[1] = makeStack('enchanted_book', 1);
    const hitAt = (u, h) => HIT(X, y, Z, 1, X + u, y + h, Z + 1);
    g.interactBlock(hitAt(0.1, 0.8)); out.s0 = !!d.getBE(X, y, Z).items[0]; out.c0 = analogAt(d, X, y, Z);
    g.interactBlock(hitAt(0.9, 0.2)); out.s5 = !!d.getBE(X, y, Z).items[5]; out.c5 = analogAt(d, X, y, Z); out.left = p.inv[0].count;
    p.selected = 1; g.interactBlock(hitAt(0.5, 0.2)); out.s4 = d.getBE(X, y, Z).items[4] && d.getBE(X, y, Z).items[4].id;
    const st = vanillaState(BLOCKS[d.getBlock(X, y, Z) & ID_MASK], d.getBlock(X, y, Z)).props; out.slots = [0, 1, 2, 3, 4, 5].map(i => st['slot_' + i + '_occupied'] ? 1 : 0).join('');
    p.selected = 2; g.interactBlock(hitAt(0.1, 0.8)); out.took = p.inv[0] && p.inv[0].count; out.c0b = analogAt(d, X, y, Z);
    out.side = g.interactBlock(HIT(X, y, Z, 3)); // not the front
    // a hopper below takes books out
    d.setBlock(X, y - 1, Z, mkb(BID.hopper, 0)); T(30); const hb = containerAt(d, X, y - 1, Z); out.hopper = hb.items.filter(Boolean).map(s => s.id).sort().join();
    out.drop = getBlockDrops(d.getBlock(X, y, Z), null, false).map(s => s.id).join(); out.snd = SOUNDS.includes('block.chiseled_bookshelf.insert') && SOUNDS.includes('block.chiseled_bookshelf.insert.enchanted') && SOUNDS.includes('block.chiseled_bookshelf.pickup');
    p.gamemode = 'creative'; p.selected = 0; return out;
  });
  check('chiseled bookshelves: face the player; the slot is where you click on the front (top left 0, bottom right 5); books go in and come out; comparator = last slot used + 1; the block state shows the slots; hoppers take books; drops itself', r.facing === 'south' && r.s0 && r.c0 === 1 && r.s5 && r.c5 === 6 && r.left === 1 && r.s4 === 'enchanted_book' && r.slots === '100011' && r.took === 2 && r.c0b === 1 && r.side === false && r.hopper === 'book,enchanted_book' && r.drop === 'chiseled_bookshelf' && r.snd, r);
  // ---- comparators read every analog block ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const A = (n, m) => { d.setBlock(x0, y + 8, z0, m === undefined ? BID[n] : mkb(BID[n], m)); return analogAt(d, x0, y + 8, z0); };
    out.cake = A('cake'); out.cake3 = A('cake', 3); out.comp = A('composter', 5); out.frame = [A('end_portal_frame', 0), A('end_portal_frame', 4)]; out.anchor = A('respawn_anchor', 2);
    const wc = BID.water_cauldron; out.cauldron = wc !== undefined ? (d.setBlock(x0, y + 8, z0, mkb(wc, 2)), analogAt(d, x0, y + 8, z0)) : 'n/a';
    out.stone = A('stone');
    // a real comparator behind a block reading a chest two blocks back
    const X = x0 + 4, Z = z0 + 8; d.setBlock(X, y, Z, BID.chest); const be = containerAt(d, X, y, Z); for (let i = 0; i < 27; i++) be.items[i] = makeStack('stone', 64);
    d.setBlock(X, y, Z + 1, BID.stone); d.setBlock(X, y, Z + 2, mkb(BID.comparator, 1)); T(6); const cb = d.getBE(X, y, Z + 2); out.through = cb && cb.out;
    return out;
  });
  check('comparators read cake (14, 8 after 3 bites), composters, end portal frames (eye 15), respawn anchors (2 charges: 7), cauldrons, a full chest through a block (15); plain blocks are not analog', r.cake === 14 && r.cake3 === 8 && r.comp === 5 && r.frame.join() === '0,15' && r.anchor === 7 && (r.cauldron === 2 || r.cauldron === 'n/a') && r.stone === null && r.through === 15, r);
  // ---- repeater locking, quasi-connectivity, slime blocks, bells ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    // repeater B (facing south, output +z) locked by powered repeater A pointing into its west side
    const X = x0 + 8, Z = z0 + 2;
    d.setBlock(X, y, Z, mkb(BID.repeater, 1)); d.setBlock(X - 1, y, Z, mkb(BID.repeater, 3 | 16)); d.setBlock(X - 2, y, Z, BID.redstone_block); T(4);
    out.lockState = vanillaState(BLOCKS[BID.repeater], d.getBlock(X, y, Z), (a, b, c) => d.getBlock(X + a, y + b, Z + c)).props.locked;
    d.setBlock(X, y, Z - 1, BID.redstone_block); T(6); out.lockedOut = !!((d.getBlock(X, y, Z) >>> META_SHIFT) & 16);
    d.setBlock(X - 2, y, Z, 0); T(6); out.unlockedOut = !!((d.getBlock(X, y, Z) >>> META_SHIFT) & 16);
    // quasi-connectivity: power beside the space above a piston moves it, after a block update
    const PX = x0 - 12, PZ = z0 + 10; d.setBlock(PX, y, PZ, mkb(BID.piston, 1)); d.setBlock(PX + 1, y + 1, PZ, BID.redstone_block); T(3); out.qcBefore = !!((d.getBlock(PX, y, PZ) >>> META_SHIFT) & 8);
    d.setBlock(PX - 1, y, PZ, BID.stone); T(3); out.qcAfter = !!((d.getBlock(PX, y, PZ) >>> META_SHIFT) & 8);
    // slime: a piston pushes a slime block and the stone stuck to its side moves too
    const SX = x0 - 12, SZ = z0 - 2, sy0 = y; { const y = sy0 + 4; d.setBlock(SX, y, SZ, mkb(BID.piston, 1)); d.setBlock(SX, y, SZ + 1, BID.slime_block); d.setBlock(SX + 1, y, SZ + 1, BID.stone); d.setBlock(SX, y + 1, SZ + 1, BID.oak_planks);
    d.setBlock(SX - 1, y, SZ, BID.redstone_block); T(3);
    out.slime = [d.getBlock(SX, y, SZ + 2) & ID_MASK, d.getBlock(SX + 1, y, SZ + 2) & ID_MASK, d.getBlock(SX, y + 1, SZ + 2) & ID_MASK, d.getBlock(SX + 1, y, SZ + 1) & ID_MASK].map(i => BLOCKS[i].name).join();
    // a sticky piston pulls the whole slime structure back
    d.setBlock(SX - 1, y, SZ, 0); T(3);
    const SX2 = x0 - 8, SZ2 = z0 - 2; d.setBlock(SX2, y, SZ2, mkb(BID.sticky_piston, 1)); d.setBlock(SX2, y, SZ2 + 1, BID.slime_block); d.setBlock(SX2 + 1, y, SZ2 + 1, BID.stone);
    d.setBlock(SX2 - 1, y, SZ2, BID.redstone_block); T(3); d.setBlock(SX2 - 1, y, SZ2, 0); T(3);
    out.pull = [d.getBlock(SX2, y, SZ2 + 1) & ID_MASK, d.getBlock(SX2 + 1, y, SZ2 + 1) & ID_MASK].map(i => BLOCKS[i].name).join(); }
    // more than 12 blocks: the piston does not move
    const LX = x0 + 12, LZ = z0 - 14; d.setBlock(LX, y, LZ, mkb(BID.piston, 1)); for (let i = 1; i <= 13; i++) d.setBlock(LX, y, LZ + i, BID.stone); d.setBlock(LX - 1, y, LZ, BID.redstone_block); T(3); out.limit = !!((d.getBlock(LX, y, LZ) >>> META_SHIFT) & 8);
    d.setBlock(LX, y, LZ + 13, 0); d.setBlock(LX + 1, y, LZ, BID.stone); T(3); out.twelve = !!((d.getBlock(LX, y, LZ) >>> META_SHIFT) & 8) && (d.getBlock(LX, y, LZ + 13) & ID_MASK) === BID.stone;
    // glazed terracotta is not pulled by a sticky piston
    // bells ring on redstone
    SOUNDS.length = 0; d.setBlock(x0 + 12, y, z0 + 10, BID.bell); d.setBlock(x0 + 13, y, z0 + 10, BID.redstone_block); T(2); out.bell = SOUNDS.filter(s => s === 'block.bell.use').length;
    return out;
  });
  check('repeaters lock (the locked state shows, the output holds), pistons get quasi-connectivity (moved after a block update), slime blocks carry what sticks to them both ways, 12 blocks is the push limit, bells ring on a rising redstone edge', String(r.lockState) === 'true' && r.lockedOut === false && r.unlockedOut === true && r.qcBefore === false && r.qcAfter === true && r.slime === 'slime_block,stone,oak_planks,air' && r.pull === 'slime_block,stone' && r.limit === false && r.twelve === true && r.bell === 1, r);
  // ---- creepers killed by skeletons drop a disc ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; let got = 0;
    for (let i = 0; i < 5; i++) { const c = new Mob(g, d.id, x0 + 0.5, y, z0 + 6.5, 'creeper'); g.addEntity(c); const s = new Mob(g, d.id, x0 + 3.5, y, z0 + 6.5, 'skeleton'); g.addEntity(s); const es0 = new Set(g.entities); c.hurt(100, s, 'arrow'); got += g.entities.filter(e => !es0.has(e) && e.type === 'item' && /^music_disc_/.test(e.stack.id)).length; c.removed = s.removed = true; }
    return { got };
  });
  check('a creeper killed by a skeleton drops a C418 disc', r.got === 5, r);
  // ---- picture ----
  await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player;
    for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) for (let k = 0; k < 8; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0);
    const row = ['note_block', 'jukebox', 'daylight_detector', 'target', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate', 'trapped_chest', 'ender_chest', 'calibrated_sculk_sensor'];
    row.forEach((n, i) => d.setBlock(x0 - 8 + i * 2, y, z0 + 3, BID[n]));
    d.setBlock(x0 - 6, y, z0 + 3, mkb(BID.jukebox, 1)); d.setBlock(x0 - 4, y, z0 + 5, mkb(BID.daylight_detector, 16));
    d.setBlock(x0 + 10, y, z0 + 3, mkb(BID.chiseled_bookshelf_south !== undefined ? BID.chiseled_bookshelf_south : BID.chiseled_bookshelf, 0b100101));
    d.setBlock(x0 + 10, y + 1, z0 + 3, mkb(BID.chiseled_bookshelf_south !== undefined ? BID.chiseled_bookshelf_south : BID.chiseled_bookshelf, 0b111111));
    d.setBlock(x0 + 8, y, z0 + 5, mkb(BID.repeater, 1)); d.setBlock(x0 + 7, y, z0 + 5, mkb(BID.repeater, 3 | 16));
    p.flying = true; p.x = x0 + 1.5; p.y = y + 2.5; p.z = z0 + 11.5; p.yaw = 0; p.pitch = -0.45; UI.close();
  });
  await page.waitForTimeout(2500); await page.evaluate(() => UI.close());
  await H.shot(page, 'b13_blocks');
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(x => x).length}/${R.length} passed`);
  await ctx.close(); process.exit(0);
})();
