// ===== Block registry =====
// Block value in chunk storage: Uint16 = id (low 10 bits) | meta << 10 (6 bits)
const ID_BITS = 10, ID_MASK = 1023, META_SHIFT = 10;
const BLOCKS = [];          // by numeric id
const BLOCK_BY_NAME = {};   // name -> def
// Facing convention: 0=north(-Z) 1=south(+Z) 2=west(-X) 3=east(+X) 4=down 5=up
const DIRS = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0]];
const OPP = [1, 0, 3, 2, 5, 4];

function B(name, p = {}) {
  const def = Object.assign({
    name, id: BLOCKS.length,
    model: 'cube', solid: true, opaque: true, render: 'solid',
    lightOpacity: undefined, light: 0, hardness: 1, resistance: undefined,
    tool: null, harvest: 0, requiresTool: false, sound: 'stone',
    tint: null, replaceable: false, gravity: false, drops: undefined,
    tex: name, cullSame: false, item: undefined, climbable: false, slip: 0.6,
  }, p);
  if (def.model !== 'cube' && p.opaque === undefined) def.opaque = false;
  if (def.render !== 'solid' && p.opaque === undefined) def.opaque = false;
  if (def.lightOpacity === undefined) def.lightOpacity = def.opaque ? 15 : 0;
  if (def.resistance === undefined) def.resistance = def.hardness < 0 ? 3600000 : def.hardness;
  if (def.item === undefined) def.item = name;
  def.fullCube = def.model === 'cube';
  BLOCKS.push(def); BLOCK_BY_NAME[name] = def;
  return def;
}
const ST = { tool: 'pickaxe', requiresTool: true, harvest: 1 };
const WOOD = { tool: 'axe', sound: 'wood' };

B('air', { model: 'none', solid: false, opaque: false, hardness: 0, replaceable: true, item: null, lightOpacity: 0 });
B('stone', Object.assign({ hardness: 1.5, resistance: 6, drops: 'cobblestone' }, ST));
B('granite', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('diorite', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('andesite', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('grass_block', { hardness: 0.6, tool: 'shovel', sound: 'grass', tex: { top: 'grass_block_top', bottom: 'dirt', side: 'grass_block_side' }, tint: 'grass_top', drops: 'dirt' });
B('dirt', { hardness: 0.5, tool: 'shovel', sound: 'gravel' });
B('coarse_dirt', { hardness: 0.5, tool: 'shovel', sound: 'gravel' });
B('podzol', { hardness: 0.5, tool: 'shovel', sound: 'gravel', tex: { top: 'podzol_top', bottom: 'dirt', side: 'podzol_side' }, drops: 'dirt' });
B('cobblestone', Object.assign({ hardness: 2, resistance: 6 }, ST));
B('mossy_cobblestone', Object.assign({ hardness: 2, resistance: 6 }, ST));
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) {
  B(w + '_planks', Object.assign({ hardness: 2, resistance: 3 }, WOOD));
}
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) {
  B(w + '_log', Object.assign({ hardness: 2, axisBlock: true, tex: { end: w + '_log_top', side: w + '_log' } }, WOOD)); // meta: axis 0=y 1=x 2=z
}
const LEAF_TINT = { oak: 'foliage', jungle: 'foliage', acacia: 'foliage', dark_oak: 'foliage', spruce: 'spruce', birch: 'birch' };
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) {
  // meta bit0: persistent (player placed), bits1-3: distance (unused -> decay check)
  B(w + '_leaves', { hardness: 0.2, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'hoe', sound: 'grass', tint: LEAF_TINT[w], leaves: true, drops: 'leaves' });
}
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) {
  B(w + '_sapling', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, sapling: w });
}
B('bedrock', { hardness: -1, resistance: 3600000, item: 'bedrock' });
B('sand', { hardness: 0.5, tool: 'shovel', sound: 'sand', gravity: true });
B('red_sand', { hardness: 0.5, tool: 'shovel', sound: 'sand', gravity: true });
B('gravel', { hardness: 0.6, tool: 'shovel', sound: 'gravel', gravity: true, drops: 'gravel' });
B('sandstone', Object.assign({ hardness: 0.8, tex: { top: 'sandstone_top', bottom: 'sandstone_bottom', side: 'sandstone' } }, ST));
B('clay', { hardness: 0.6, tool: 'shovel', sound: 'gravel', drops: 'clay_ball' });
// Fluids: meta 0 = source, 1..7 flowing level, bit 3 (8) = falling
B('water', { model: 'liquid', solid: false, opaque: false, render: 'translucent', lightOpacity: 1, hardness: 100, replaceable: true, fluid: 'water', tex: { still: 'water_still', flow: 'water_flow' }, tint: 'water', item: null, cullSame: true });
B('lava', { model: 'liquid', solid: false, opaque: false, render: 'solid', lightOpacity: 1, light: 15, hardness: 100, replaceable: true, fluid: 'lava', tex: { still: 'lava_still', flow: 'lava_flow' }, item: null, cullSame: true });
// Ores
const ORE_DEF = {
  coal: { harvest: 1, drop: 'coal', xp: [0, 2] }, copper: { harvest: 2, drop: 'raw_copper', xp: [0, 0], n: [2, 5] }, iron: { harvest: 2, drop: 'raw_iron', xp: [0, 0] },
  gold: { harvest: 3, drop: 'raw_gold', xp: [0, 0] }, redstone: { harvest: 3, drop: 'redstone', xp: [1, 5], n: [4, 5] }, lapis: { harvest: 2, drop: 'lapis_lazuli', xp: [2, 5], n: [4, 9] },
  diamond: { harvest: 3, drop: 'diamond', xp: [3, 7] }, emerald: { harvest: 3, drop: 'emerald', xp: [3, 7] },
};
for (const o in ORE_DEF) {
  const d = ORE_DEF[o];
  B(o + '_ore', { hardness: 3, resistance: 3, tool: 'pickaxe', requiresTool: true, harvest: d.harvest, drops: { ore: d.drop, n: d.n || [1, 1], xp: d.xp } });
  B('deepslate_' + o + '_ore', { hardness: 4.5, resistance: 3, tool: 'pickaxe', requiresTool: true, harvest: d.harvest, drops: { ore: d.drop, n: d.n || [1, 1], xp: d.xp }, sound: 'deepslate' });
}
B('nether_quartz_ore', { hardness: 3, resistance: 3, tool: 'pickaxe', requiresTool: true, harvest: 1, drops: { ore: 'quartz', n: [1, 1], xp: [2, 5] }, sound: 'netherrack' });
B('deepslate', Object.assign({ hardness: 3, resistance: 6, axisBlock: true, tex: { end: 'deepslate_top', side: 'deepslate' }, drops: 'cobbled_deepslate', sound: 'deepslate' }, ST));
B('cobbled_deepslate', Object.assign({ hardness: 3.5, resistance: 6, sound: 'deepslate' }, ST));
B('tuff', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('glass', { hardness: 0.3, render: 'cutout', opaque: false, lightOpacity: 0, sound: 'glass', drops: null, cullSame: true });
B('crafting_table', Object.assign({ hardness: 2.5, tex: { top: 'crafting_table_top', bottom: 'oak_planks', north: 'crafting_table_front', south: 'crafting_table_side', west: 'crafting_table_front', east: 'crafting_table_side' }, interact: 'crafting' }, WOOD));
// furnace meta: facing (0-3) | lit<<2
B('furnace', Object.assign({ hardness: 3.5, facingBlock: true, tex: { top: 'furnace_top', bottom: 'furnace_top', side: 'furnace_side', front: 'furnace_front', front_on: 'furnace_front_on' }, interact: 'furnace', blockEntity: 'furnace' }, ST));
B('chest', { model: 'boxes', hardness: 2.5, tool: 'axe', sound: 'wood', facingBlock: true, interact: 'chest', blockEntity: 'chest', tex: { top: 'chest_top', side: 'chest_side', front: 'chest_front' } });
// torch meta: 0 floor, 1..4 wall facing (attached to block in direction) n,s,w,e  (stored: 1+facing of wall it is on)
B('torch', { model: 'torch', solid: false, render: 'cutout', hardness: 0, light: 14, sound: 'wood' });
B('snow', { model: 'boxes', solid: false, hardness: 0.1, tool: 'shovel', requiresTool: true, harvest: 0, sound: 'snow', replaceable: true, drops: { item: 'snowball', n: [1, 1] }, tex: 'snow', snowLayer: true }); // single layer (meta: layers-1)
B('snow_block', { hardness: 0.2, tool: 'shovel', requiresTool: true, harvest: 0, sound: 'snow', tex: 'snow', drops: { item: 'snowball', n: [4, 4] } });
B('ice', { hardness: 0.5, render: 'translucent', opaque: false, lightOpacity: 1, tool: 'pickaxe', sound: 'glass', drops: null, slip: 0.98, cullSame: true });
B('packed_ice', { hardness: 0.5, tool: 'pickaxe', sound: 'glass', drops: null, slip: 0.98 });
B('cactus', { model: 'boxes', hardness: 0.4, sound: 'cloth', render: 'cutout', tex: { top: 'cactus_top', bottom: 'cactus_bottom', side: 'cactus_side' }, plant: true, damageTouch: 1 });
B('sugar_cane', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', tint: 'grass', plant: true });
B('dead_bush', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', replaceable: true, plant: true, drops: { item: 'stick', n: [0, 2] } });
B('short_grass', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', replaceable: true, tint: 'grass', plant: true, drops: { seeds: true } });
B('fern', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', replaceable: true, tint: 'grass', plant: true, drops: { seeds: true } });
for (const f of ['dandelion', 'poppy', 'cornflower', 'oxeye_daisy', 'azure_bluet', 'allium', 'blue_orchid']) {
  B(f, { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, flower: true });
}
B('cobweb', { model: 'cross', solid: false, render: 'cutout', hardness: 4, tool: 'sword', requiresTool: true, harvest: 0, drops: { item: 'string', n: [1, 1] }, web: true });
B('farmland', { model: 'boxes', hardness: 0.6, tool: 'shovel', sound: 'gravel', tex: { top: 'farmland', bottom: 'dirt', side: 'dirt', top_moist: 'farmland_moist' }, drops: 'dirt', lightOpacity: 0 }); // meta: moisture 0..7
// crops meta: age
B('wheat', { model: 'crop', solid: false, render: 'cutout', hardness: 0, sound: 'grass', crop: { stages: 8, tex: 'wheat_stage', texStages: 8, seed: 'wheat_seeds', produce: 'wheat' }, item: 'wheat_seeds' });
B('carrots', { model: 'crop', solid: false, render: 'cutout', hardness: 0, sound: 'grass', crop: { stages: 8, tex: 'carrots_stage', texStages: 4, seed: 'carrot', produce: 'carrot' }, item: 'carrot' });
B('potatoes', { model: 'crop', solid: false, render: 'cutout', hardness: 0, sound: 'grass', crop: { stages: 8, tex: 'potatoes_stage', texStages: 4, seed: 'potato', produce: 'potato' }, item: 'potato' });
B('obsidian', { hardness: 50, resistance: 1200, tool: 'pickaxe', requiresTool: true, harvest: 4 });
B('netherrack', Object.assign({ hardness: 0.4, sound: 'netherrack' }, ST));
B('glowstone', { hardness: 0.3, light: 15, sound: 'glass', drops: { item: 'glowstone_dust', n: [2, 4] } });
B('soul_sand', { hardness: 0.5, tool: 'shovel', sound: 'sand', collideHeight: 14 / 16, soulSand: true });
B('nether_portal', { model: 'portal', solid: false, render: 'translucent', hardness: -1, light: 11, item: null, tex: 'nether_portal' }); // meta: axis 1=x 2=z
B('bricks', Object.assign({ hardness: 2, resistance: 6 }, ST));
B('stone_bricks', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('smooth_stone', Object.assign({ hardness: 2, resistance: 6 }, ST));
B('bookshelf', Object.assign({ hardness: 1.5, tex: { top: 'oak_planks', bottom: 'oak_planks', side: 'bookshelf' }, drops: { item: 'book', n: [3, 3] } }, WOOD));
const COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
for (const c of COLORS) B(c + '_wool', { hardness: 0.8, sound: 'cloth', tool: 'shears' });
B('tnt', { hardness: 0, sound: 'grass', tex: { top: 'tnt_top', bottom: 'tnt_bottom', side: 'tnt_side' }, tnt: true });
for (const m of ['iron', 'gold', 'diamond', 'emerald', 'copper']) B(m + '_block', { hardness: m === 'gold' ? 3 : 5, resistance: 6, tool: 'pickaxe', requiresTool: true, harvest: m === 'iron' || m === 'copper' ? 2 : 3, sound: 'metal' });
B('coal_block', Object.assign({ hardness: 5, resistance: 6 }, ST));
B('lapis_block', { hardness: 3, resistance: 3, tool: 'pickaxe', requiresTool: true, harvest: 2 });
B('redstone_block', Object.assign({ hardness: 5, resistance: 6, power: 15, sound: 'metal' }, ST));
B('pumpkin', { hardness: 1, tool: 'axe', sound: 'wood', tex: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side' } });
B('hay_block', { hardness: 0.5, tool: 'hoe', sound: 'grass', axisBlock: true, tex: { end: 'hay_block_top', side: 'hay_block_side' } });
B('melon', { hardness: 1, tool: 'axe', sound: 'wood', tex: { top: 'melon_top', bottom: 'melon_top', side: 'melon_side' }, drops: { item: 'melon_slice', n: [3, 7] } });
// Redstone. wire meta: power 0..15
B('redstone_wire', { model: 'wire', solid: false, render: 'cutout', hardness: 0, sound: 'stone', item: 'redstone', redstone: 'wire' });
// redstone_torch meta: same as torch | lit<<3 (bit3 = OFF)
B('redstone_torch', { model: 'torch', solid: false, render: 'cutout', hardness: 0, light: 7, sound: 'wood', redstone: 'torch' });
// lever meta: facing attach (0..5 = attached to which face of support: 0 n wall..3 e wall,4 floor? see code) | powered bit 3
B('lever', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'stone', redstone: 'lever', interact: 'lever', tex: { base: 'cobblestone', handle: 'lever' } });
B('stone_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'stone', redstone: 'button', interact: 'button', tex: 'stone', buttonTicks: 20 });
B('oak_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', redstone: 'button', interact: 'button', tex: 'oak_planks', buttonTicks: 30 });
B('stone_pressure_plate', Object.assign({ model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, redstone: 'plate', tex: 'stone' }, ST));
B('redstone_lamp', { hardness: 0.3, sound: 'glass', redstone: 'lamp', tex: { all: 'redstone_lamp', on: 'redstone_lamp_on' } }); // meta bit0 lit
// repeater meta: facing(0-3) | (delay-1)<<2 | powered<<4
B('repeater', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'stone', redstone: 'repeater', interact: 'repeater', tex: { top: 'repeater', top_on: 'repeater_on', side: 'smooth_stone' } });
// piston meta: facing 0..5 | extended<<3
B('piston', { hardness: 1.5, tool: 'pickaxe', redstone: 'piston', piston: 'normal', tex: { top: 'piston_top', side: 'piston_side', bottom: 'piston_bottom', inner: 'piston_inner' }, model: 'boxes', opaqueWhenRetracted: true });
B('sticky_piston', { hardness: 1.5, tool: 'pickaxe', redstone: 'piston', piston: 'sticky', tex: { top: 'piston_top_sticky', side: 'piston_side', bottom: 'piston_bottom', inner: 'piston_inner' }, model: 'boxes', opaqueWhenRetracted: true });
B('piston_head', { model: 'boxes', hardness: 1.5, tool: 'pickaxe', item: null, pistonHead: true, tex: { top: 'piston_top', sticky: 'piston_top_sticky', side: 'piston_side' }, drops: null }); // meta facing | sticky<<3
B('ladder', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.4, tool: 'axe', sound: 'wood', climbable: true, facingBlock: true });
// door meta: facing(0-3) | open<<2 | upper<<3 | hingeRight<<4
B('oak_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', door: true, interact: 'door', tex: { top: 'oak_door_top', bottom: 'oak_door_bottom' } });
// trapdoor meta: facing(0-3) | open<<2 | top<<3
B('oak_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', trapdoor: true, interact: 'trapdoor', tex: 'oak_trapdoor' });
// slabs meta: 0 bottom 1 top 2 double
for (const [n, t, s] of [['oak_slab', 'oak_planks', WOOD], ['cobblestone_slab', 'cobblestone', ST], ['smooth_stone_slab', { top: 'smooth_stone', bottom: 'smooth_stone', side: 'smooth_stone_slab_side' }, ST], ['stone_brick_slab', 'stone_bricks', ST]]) {
  B(n, Object.assign({}, s, { model: 'boxes', hardness: 2, resistance: 6, slab: true, tex: t, lightOpacity: 0 }));
}
// stairs meta: facing(0-3) | upsideDown<<2
for (const [n, t, s] of [['oak_stairs', 'oak_planks', WOOD], ['cobblestone_stairs', 'cobblestone', ST], ['stone_brick_stairs', 'stone_bricks', ST]]) {
  B(n, Object.assign({}, s, { model: 'boxes', hardness: 2, resistance: 6, stairs: true, tex: t, lightOpacity: 0 }));
}
B('oak_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: 'oak_planks', lightOpacity: 0 }, WOOD));
// bed meta: facing(0-3) | head<<2
B('red_bed', { model: 'boxes', hardness: 0.2, sound: 'wood', bed: true, interact: 'bed', render: 'cutout', tex: { top: 'bed_top', side: 'bed_side', end: 'bed_end' } });
B('magma_block', Object.assign({ hardness: 0.5, light: 3, damageTop: 1 }, ST));

// ---- Round 2 additions: fire, full wood sets, stone variants, colored blocks, panes, walls, gates ----
// fire meta: age 0..15
B('spawner', { hardness: 5, resistance: 5, tool: 'pickaxe', requiresTool: true, harvest: 1, sound: 'metal', render: 'cutout', opaque: false, lightOpacity: 1, drops: { item: null, xp: [15, 43] }, blockEntity: 'spawner', item: 'spawner', tex: 'spawner' });
// ---- Round 2d: enchanting table, anvils (meta: facing 0-3) ----
B('enchanting_table', Object.assign({ model: 'boxes', hardness: 5, resistance: 1200, light: 7, interact: 'enchanting', lightOpacity: 0, tex: { top: 'enchanting_table_top', side: 'enchanting_table_side', bottom: 'enchanting_table_bottom' } }, ST));
for (const [n, t] of [['anvil', 'anvil_top'], ['chipped_anvil', 'chipped_anvil_top'], ['damaged_anvil', 'damaged_anvil_top']])
  B(n, Object.assign({ model: 'boxes', hardness: 5, resistance: 1200, gravity: true, anvil: true, interact: 'anvil', sound: 'metal', lightOpacity: 0, tex: { top: t, side: 'anvil' } }, ST));
// ---- Round 2c: redstone containers & components, rails ----
// observer meta: facing 0..5 (the side it watches) | powered<<3
B('observer', Object.assign({ hardness: 3, facing6: true, redstone: 'observer', tex: { front: 'observer_front', back: 'observer_back', back_on: 'observer_back_on', side: 'observer_side', top: 'observer_top' } }, ST));
// dropper / dispenser meta: facing 0..5 | triggered<<3
B('dropper', Object.assign({ hardness: 3.5, facing6: true, redstone: 'dispenser', dispenser: 'dropper', interact: 'dropper', blockEntity: 'dropper', tex: { front: 'dropper_front', front_vertical: 'dropper_front_vertical', side: 'furnace_side', top: 'furnace_top' } }, ST));
B('dispenser', Object.assign({ hardness: 3.5, facing6: true, redstone: 'dispenser', dispenser: 'dispenser', interact: 'dispenser', blockEntity: 'dispenser', tex: { front: 'dispenser_front', front_vertical: 'dispenser_front_vertical', side: 'furnace_side', top: 'furnace_top' } }, ST));
// hopper meta: output 0..3 horizontal, 4 down | disabled<<3
B('hopper', Object.assign({ model: 'boxes', hardness: 3, resistance: 4.8, hopper: true, interact: 'hopper', blockEntity: 'hopper', sound: 'metal', lightOpacity: 0, tex: 'hopper_outside' }, ST));
// comparator meta: facing(0-3) | subtract<<2 | powered<<3 ; output level kept in its block entity
B('comparator', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'stone', redstone: 'comparator', interact: 'comparator', blockEntity: 'comparator', tex: { top: 'comparator', top_on: 'comparator_on', side: 'smooth_stone' } });
// rails: meta = shape (vanilla RailShape order) ; powered/detector rails: shape(0..5) | powered<<3
B('rail', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.7, rail: 'normal', sound: 'metal', tex: 'rail' });
B('powered_rail', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.7, rail: 'powered', sound: 'metal', tex: 'powered_rail' });
B('detector_rail', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.7, rail: 'detector', redstone: 'detector', sound: 'metal', tex: 'detector_rail' });
B('fire', { model: 'fire', solid: false, opaque: false, render: 'cutout', hardness: 0, light: 15, replaceable: true, item: null, drops: null, tex: 'fire_0', fire: true });
const WOODS2 = ['spruce', 'birch', 'jungle', 'acacia', 'dark_oak'];
for (const w of WOODS2) {
  B(w + '_stairs', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, stairs: true, tex: w + '_planks', lightOpacity: 0 }));
  B(w + '_slab', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, slab: true, tex: w + '_planks', lightOpacity: 0 }));
  B(w + '_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: w + '_planks', lightOpacity: 0 }, WOOD));
  B(w + '_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', door: true, interact: 'door', tex: { top: w + '_door_top', bottom: w + '_door_bottom' } });
  B(w + '_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', trapdoor: true, interact: 'trapdoor', tex: w + '_trapdoor' });
  B(w + '_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', redstone: 'button', interact: 'button', tex: w + '_planks', buttonTicks: 30 });
}
for (const w of ['oak'].concat(WOODS2)) {
  B(w + '_fence_gate', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, gate: true, interact: 'gate', tex: w + '_planks', lightOpacity: 0, solid: true }, WOOD)); // meta facing | open<<2
  B(w + '_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'axe', sound: 'wood', redstone: 'plate', plateAll: true, tex: w + '_planks' });
}
B('iron_door', Object.assign({ model: 'boxes', render: 'cutout', hardness: 5, door: true, ironDoor: true, sound: 'metal', tex: { top: 'iron_door_top', bottom: 'iron_door_bottom' } }, ST));
B('iron_trapdoor', Object.assign({ model: 'boxes', render: 'cutout', hardness: 5, trapdoor: true, ironDoor: true, sound: 'metal', tex: 'iron_trapdoor' }, ST));
// stone family
for (const n of ['polished_granite', 'polished_diorite', 'polished_andesite', 'cracked_stone_bricks', 'mossy_stone_bricks', 'chiseled_stone_bricks', 'polished_deepslate', 'deepslate_bricks', 'deepslate_tiles', 'cracked_deepslate_bricks', 'chiseled_deepslate']) B(n, Object.assign({ hardness: n.includes('deepslate') ? 3.5 : 1.5, resistance: 6, sound: n.includes('deepslate') ? 'deepslate' : 'stone' }, ST));
B('cut_sandstone', Object.assign({ hardness: 0.8, tex: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'cut_sandstone' } }, ST));
B('chiseled_sandstone', Object.assign({ hardness: 0.8, tex: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'chiseled_sandstone' } }, ST));
B('smooth_sandstone', Object.assign({ hardness: 2, resistance: 6, tex: 'sandstone_top' }, ST));
B('terracotta', Object.assign({ hardness: 1.25, resistance: 4.2 }, ST));
const STAIR_SLAB_MATS = [['stone', 'stone', 1.5], ['brick', 'bricks', 2], ['sandstone', { top: 'sandstone_top', bottom: 'sandstone_bottom', side: 'sandstone' }, 0.8], ['mossy_cobblestone', 'mossy_cobblestone', 2], ['granite', 'granite', 1.5], ['diorite', 'diorite', 1.5], ['andesite', 'andesite', 1.5], ['polished_granite', 'polished_granite', 1.5], ['polished_diorite', 'polished_diorite', 1.5], ['polished_andesite', 'polished_andesite', 1.5], ['mossy_stone_brick', 'mossy_stone_bricks', 1.5], ['cobbled_deepslate', 'cobbled_deepslate', 3.5], ['deepslate_brick', 'deepslate_bricks', 3.5], ['deepslate_tile', 'deepslate_tiles', 3.5]];
for (const [n, t, h] of STAIR_SLAB_MATS) {
  B(n + '_stairs', Object.assign({}, ST, { model: 'boxes', hardness: h, resistance: 6, stairs: true, tex: typeof t === 'string' ? t : t.side, texFull: t, lightOpacity: 0 }));
  B(n + '_slab', Object.assign({}, ST, { model: 'boxes', hardness: h, resistance: 6, slab: true, tex: t, lightOpacity: 0 }));
}
for (const [n, t] of [['cobblestone_wall', 'cobblestone'], ['mossy_cobblestone_wall', 'mossy_cobblestone'], ['stone_brick_wall', 'stone_bricks'], ['brick_wall', 'bricks'], ['sandstone_wall', 'sandstone'], ['cobbled_deepslate_wall', 'cobbled_deepslate']])
  B(n, Object.assign({}, ST, { model: 'boxes', hardness: 2, resistance: 6, wall: true, tex: t, lightOpacity: 0 }));
B('glass_pane', { model: 'boxes', hardness: 0.3, render: 'cutout', sound: 'glass', pane: true, tex: 'glass', drops: null, lightOpacity: 0 });
B('iron_bars', Object.assign({ model: 'boxes', hardness: 5, render: 'cutout', pane: true, tex: 'iron_bars', sound: 'metal', lightOpacity: 0 }, ST));
for (const c of COLORS) {
  B(c + '_stained_glass', { hardness: 0.3, render: 'translucent', opaque: false, lightOpacity: 0, sound: 'glass', drops: null, cullSame: true });
  B(c + '_terracotta', Object.assign({ hardness: 1.25, resistance: 4.2 }, ST));
  B(c + '_concrete', Object.assign({ hardness: 1.8 }, ST));
  B(c + '_concrete_powder', { hardness: 0.5, tool: 'shovel', sound: 'sand', gravity: true, concretePowder: c });
  B(c + '_carpet', { model: 'boxes', hardness: 0.1, sound: 'cloth', carpet: true, tex: c + '_wool', lightOpacity: 0 });
}
B('jack_o_lantern', { hardness: 1, tool: 'axe', sound: 'wood', light: 15, facingBlock: true, tex: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side', front: 'jack_o_lantern' } });
B('carved_pumpkin', { hardness: 1, tool: 'axe', sound: 'wood', facingBlock: true, tex: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side', front: 'carved_pumpkin' } });
B('sea_lantern', { hardness: 0.3, light: 15, sound: 'glass', drops: { item: 'prismarine_crystals', n: [2, 3] } });
B('lantern', { model: 'boxes', solid: true, hardness: 3.5, light: 15, render: 'cutout', tool: 'pickaxe', sound: 'metal', lantern: true, tex: 'lantern' }); // meta 1 = hanging
B('campfire', { model: 'boxes', hardness: 2, light: 15, render: 'cutout', tool: 'axe', sound: 'wood', campfire: true, tex: 'campfire_log', drops: { item: 'charcoal', n: [2, 2] }, lightOpacity: 0 });
// world generation (generator version 2): village paths and ruined-portal frames
B('dirt_path', { model: 'boxes', hardness: 0.65, tool: 'shovel', sound: 'grass', tex: { top: 'dirt_path_top', bottom: 'dirt', side: 'dirt_path_side' }, drops: 'dirt', lightOpacity: 0 });
B('crying_obsidian', { hardness: 50, resistance: 1200, tool: 'pickaxe', requiresTool: true, harvest: 4, light: 10 });
// ---- villages: villager job sites (POI blocks) and the bell. Hardness/tools from vanilla Blocks.java ----
// composter meta: level 0-8 | barrel meta: facing 0-5 (like a dispenser) | smoker, blast furnace: facing | lit<<2 (like the furnace)
// lectern, loom, stonecutter: facing | grindstone: facing | face<<2 (0 floor, 1 wall, 2 ceiling) | bell: facing | attachment<<2 (0 floor, 1 ceiling, 2 single wall, 3 double wall)
B('composter', { model: 'boxes', hardness: 0.6, tool: 'axe', sound: 'wood', jobSite: 'farmer', interact: 'composter', tex: { top: 'composter_top', bottom: 'composter_bottom', side: 'composter_side' }, lightOpacity: 0 });
B('barrel', { hardness: 2.5, tool: 'axe', sound: 'wood', facing6: true, jobSite: 'fisherman', interact: 'barrel', blockEntity: 'chest', tex: { front: 'barrel_top', back: 'barrel_bottom', side: 'barrel_side', top: 'barrel_side' } });
B('smoker', Object.assign({ hardness: 3.5, facingBlock: true, furnaceLike: 'smoker', jobSite: 'butcher', interact: 'furnace', blockEntity: 'furnace', tex: { top: 'smoker_top', bottom: 'smoker_bottom', side: 'smoker_side', front: 'smoker_front', front_on: 'smoker_front_on' } }, ST));
B('blast_furnace', Object.assign({ hardness: 3.5, facingBlock: true, furnaceLike: 'blast_furnace', jobSite: 'armorer', interact: 'furnace', blockEntity: 'furnace', tex: { top: 'blast_furnace_top', bottom: 'blast_furnace_top', side: 'blast_furnace_side', front: 'blast_furnace_front', front_on: 'blast_furnace_front_on' } }, ST));
B('lectern', { model: 'boxes', hardness: 2.5, tool: 'axe', sound: 'wood', facingBlock: true, jobSite: 'librarian', tex: { top: 'lectern_top', bottom: 'oak_planks', side: 'lectern_sides', front: 'lectern_front', base: 'lectern_base' }, lightOpacity: 0 });
B('cartography_table', { hardness: 2.5, tool: 'axe', sound: 'wood', jobSite: 'cartographer', tex: { top: 'cartography_table_top', bottom: 'dark_oak_planks', north: 'cartography_table_side3', south: 'cartography_table_side1', west: 'cartography_table_side2', east: 'cartography_table_side3', side: 'cartography_table_side1' } });
B('brewing_stand', Object.assign({ model: 'boxes', hardness: 0.5, light: 1, render: 'cutout', jobSite: 'cleric', sound: 'metal', tex: { top: 'brewing_stand', side: 'brewing_stand', base: 'brewing_stand_base' }, lightOpacity: 0 }, ST));
B('fletching_table', { hardness: 2.5, tool: 'axe', sound: 'wood', jobSite: 'fletcher', tex: { top: 'fletching_table_top', bottom: 'birch_planks', north: 'fletching_table_front', south: 'fletching_table_front', west: 'fletching_table_side', east: 'fletching_table_side', side: 'fletching_table_side' } });
B('loom', { hardness: 2.5, tool: 'axe', sound: 'wood', facingBlock: true, jobSite: 'shepherd', tex: { top: 'loom_top', bottom: 'loom_bottom', side: 'loom_side', front: 'loom_front' } });
B('stonecutter', Object.assign({ model: 'boxes', hardness: 3.5, facingBlock: true, jobSite: 'mason', render: 'cutout', tex: { top: 'stonecutter_top', bottom: 'stonecutter_bottom', side: 'stonecutter_side', saw: 'stonecutter_saw' }, lightOpacity: 0 }, ST));
B('grindstone', Object.assign({ model: 'boxes', hardness: 2, resistance: 6, jobSite: 'weaponsmith', tex: { side: 'grindstone_side', round: 'grindstone_round', pivot: 'grindstone_pivot', leg: 'dark_oak_log' }, lightOpacity: 0 }, ST));
B('smithing_table', { hardness: 2.5, tool: 'axe', sound: 'wood', jobSite: 'toolsmith', tex: { top: 'smithing_table_top', bottom: 'smithing_table_bottom', north: 'smithing_table_front', south: 'smithing_table_front', west: 'smithing_table_side', east: 'smithing_table_side', side: 'smithing_table_side' } });
B('cauldron', Object.assign({ model: 'boxes', hardness: 2, jobSite: 'leatherworker', sound: 'metal', tex: { top: 'cauldron_top', bottom: 'cauldron_bottom', side: 'cauldron_side', inner: 'cauldron_inner' }, lightOpacity: 0 }, ST));
B('bell', Object.assign({ model: 'boxes', hardness: 5, interact: 'bell', sound: 'metal', tex: { top: 'bell_top', bottom: 'bell_bottom', side: 'bell_side', body: 'bell_body', bar: 'dark_oak_planks', post: 'stone' }, lightOpacity: 0 }, ST));

// ---- items villagers trade: the other 15 beds, banners, glazed terracotta, quartz, dripstone, dried kelp, cake ----
for (const c of COLORS) if (c !== 'red') B(c + '_bed', { model: 'boxes', hardness: 0.2, sound: 'wood', bed: true, interact: 'bed', render: 'cutout', tex: { top: 'bed_top_' + c, side: 'bed_side_' + c, end: 'bed_end_' + c } });
// banner meta: standing rotation 0-15, or wall (bit 4) with facing in bits 0-1
for (const c of COLORS) B(c + '_banner', { model: 'boxes', solid: false, hardness: 1, tool: 'axe', sound: 'wood', banner: c, render: 'cutout', tex: { flag: c + '_wool', pole: 'oak_planks' }, lightOpacity: 0 });
for (const c of COLORS) B(c + '_glazed_terracotta', Object.assign({ hardness: 1.4, facingBlock: true, tex: c + '_glazed_terracotta' }, ST));
B('quartz_block', Object.assign({ hardness: 0.8, tex: { top: 'quartz_block_top', bottom: 'quartz_block_bottom', side: 'quartz_block_side' } }, ST));
B('quartz_pillar', Object.assign({ hardness: 0.8, axisBlock: true, tex: { end: 'quartz_pillar_top', side: 'quartz_pillar' } }, ST));
B('dripstone_block', Object.assign({ hardness: 1.5, resistance: 1, sound: 'stone' }, ST));
B('dried_kelp_block', { hardness: 0.5, resistance: 2.5, tool: 'hoe', sound: 'grass', tex: { top: 'dried_kelp_top', bottom: 'dried_kelp_bottom', side: 'dried_kelp_side' } });
B('cake', { model: 'boxes', hardness: 0.5, sound: 'cloth', interact: 'cake', drops: null, tex: { top: 'cake_top', side: 'cake_side', bottom: 'cake_bottom', inner: 'cake_inner' }, lightOpacity: 0 }); // meta: bites 0-6

// ---- the End, Nether fortresses and strongholds ----
B('end_stone', Object.assign({ hardness: 3, resistance: 9 }, ST));
B('end_stone_bricks', Object.assign({ hardness: 3, resistance: 9 }, ST));
// end portal frame meta: facing 0-3 | eye<<2
B('end_portal_frame', { model: 'boxes', hardness: -1, resistance: 3600000, light: 1, sound: 'glass', endFrame: true, facingBlock: true, tex: { top: 'end_portal_frame_top', side: 'end_portal_frame_side', bottom: 'end_stone', eye: 'end_portal_frame_eye' }, lightOpacity: 0, item: 'end_portal_frame' });
B('end_portal', { model: 'boxes', solid: false, hardness: -1, resistance: 3600000, light: 15, render: 'cutout', endPortal: true, tex: 'end_portal_fallback', item: null, lightOpacity: 0, drops: null });
B('end_gateway', { model: 'boxes', solid: false, hardness: -1, resistance: 3600000, light: 15, render: 'cutout', endPortal: true, tex: 'end_portal_fallback', item: null, lightOpacity: 0, drops: null });
B('dragon_egg', { model: 'boxes', hardness: 3, resistance: 9, light: 1, gravity: true, sound: 'stone', tex: 'dragon_egg', lightOpacity: 0 });
B('chorus_plant', { model: 'boxes', hardness: 0.4, tool: 'axe', sound: 'wood', chorus: 'plant', tex: 'chorus_plant', lightOpacity: 0, drops: { item: 'chorus_fruit', n: [0, 1] } });
B('chorus_flower', { model: 'boxes', hardness: 0.4, tool: 'axe', sound: 'wood', chorus: 'flower', tex: { top: 'chorus_flower', dead: 'chorus_flower_dead' }, lightOpacity: 0 }); // meta: age 0-5
B('nether_bricks', Object.assign({ hardness: 2, resistance: 6, sound: 'nether_bricks' }, ST));
B('nether_brick_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 6, fence: true, netherFence: true, tex: 'nether_bricks', lightOpacity: 0, sound: 'nether_bricks' }, ST));
B('nether_brick_stairs', Object.assign({}, ST, { model: 'boxes', hardness: 2, resistance: 6, stairs: true, tex: 'nether_bricks', texFull: 'nether_bricks', lightOpacity: 0, sound: 'nether_bricks' }));
B('nether_brick_slab', Object.assign({}, ST, { model: 'boxes', hardness: 2, resistance: 6, slab: true, tex: 'nether_bricks', lightOpacity: 0, sound: 'nether_bricks' }));
B('nether_wart', { model: 'crop', solid: false, render: 'cutout', hardness: 0, sound: 'nether_wart', crop: { stages: 4, tex: 'nether_wart_stage', texStages: 3, seed: 'nether_wart', produce: 'nether_wart', soil: 'soul_sand', chance: 0.1 }, item: 'nether_wart' });
for (const [n, base] of [['infested_stone', 'stone'], ['infested_cobblestone', 'cobblestone'], ['infested_stone_bricks', 'stone_bricks'], ['infested_mossy_stone_bricks', 'mossy_stone_bricks'], ['infested_cracked_stone_bricks', 'cracked_stone_bricks']])
  B(n, { hardness: 0.75, resistance: 0.75, sound: 'stone', infested: base, tex: base, drops: null });

// ---- End cities ----
B('purpur_block', Object.assign({ hardness: 1.5, resistance: 6 }, ST));
B('purpur_pillar', Object.assign({ hardness: 1.5, resistance: 6, axisBlock: true, tex: { end: 'purpur_pillar_top', side: 'purpur_pillar' } }, ST));
B('purpur_stairs', Object.assign({}, ST, { model: 'boxes', hardness: 1.5, resistance: 6, stairs: true, tex: 'purpur_block', texFull: 'purpur_block', lightOpacity: 0 }));
B('purpur_slab', Object.assign({}, ST, { model: 'boxes', hardness: 2, resistance: 6, slab: true, tex: 'purpur_block', lightOpacity: 0 }));
B('end_rod', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0, light: 14, lightOpacity: 0, facing6: true, sound: 'wood', tex: 'end_rod' }); // meta: DIRS index it points to
B('shulker_box', { model: 'boxes', hardness: 2, opaque: false, lightOpacity: 0, render: 'cutout', sound: 'stone', interact: 'shulker_box', blockEntity: 'chest', tex: 'shulker_box', drops: null, facing6: true, shulkerBox: '' });
for (const c of COLORS) B(c + '_shulker_box', { model: 'boxes', hardness: 2, opaque: false, lightOpacity: 0, render: 'cutout', sound: 'stone', interact: 'shulker_box', blockEntity: 'chest', tex: c + '_shulker_box', drops: null, facing6: true, shulkerBox: c });
// mob heads: SkullBlock (meta bits 0-3 rotation, bit 4 powered) and WallSkullBlock (bits 0-1 facing, bit 4 powered)
B('dragon_head', { model: 'boxes', hardness: 1, opaque: false, lightOpacity: 0, render: 'cutout', sound: 'stone', tex: 'dragon_head', redstone: 'skull', skull: 'dragon' });
B('dragon_wall_head', { model: 'boxes', hardness: 1, opaque: false, lightOpacity: 0, render: 'cutout', sound: 'stone', tex: 'dragon_head', redstone: 'skull', skull: 'dragon', wallSkull: true, item: 'dragon_head' });

// ---- brewing: filled cauldrons (LayeredCauldronBlock level 1-3 in meta; lava has no level) and the slime block ----
B('water_cauldron', Object.assign({ model: 'boxes', hardness: 2, jobSite: 'leatherworker', filledCauldron: 'water', sound: 'metal', tint: 'water', item: 'cauldron', drops: 'cauldron', tex: { top: 'cauldron_top', bottom: 'cauldron_bottom', side: 'cauldron_side', inner: 'cauldron_inner', content: 'water_still' }, lightOpacity: 0 }, ST));
B('lava_cauldron', Object.assign({ model: 'boxes', hardness: 2, jobSite: 'leatherworker', filledCauldron: 'lava', sound: 'metal', light: 15, item: 'cauldron', drops: 'cauldron', tex: { top: 'cauldron_top', bottom: 'cauldron_bottom', side: 'cauldron_side', inner: 'cauldron_inner', content: 'lava_still' }, lightOpacity: 0 }, ST));
B('slime_block', { hardness: 0, sound: 'slime_block', render: 'translucent', opaque: false, lightOpacity: 1, slip: 0.8, bouncy: true, tex: 'slime_block' });

B('frosted_ice', { hardness: 0.5, sound: 'glass', render: 'translucent', opaque: false, lightOpacity: 2, slip: 0.98, drops: null, frostedIce: true, tex: 'frosted_ice_0' });
B('ancient_debris', { hardness: 30, resistance: 1200, tool: 'pickaxe', requiresTool: true, harvest: 4, sound: 'stone', tex: { top: 'ancient_debris_top', bottom: 'ancient_debris_top', side: 'ancient_debris_side' } });
B('netherite_block', { hardness: 50, resistance: 1200, tool: 'pickaxe', requiresTool: true, harvest: 4, sound: 'stone' });
B('activator_rail', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.7, rail: 'activator', sound: 'metal', tex: 'activator_rail' });
// ---- crimson and warped forests: nylium, stems (meta: axis), planks, fungi, roots, sprouts, wart blocks, shroomlight,
// weeping vines (grow down) and twisting vines (grow up); vine meta bit 0 = the "plant" body piece, bits 1-5 = age ----
for (const w of ['crimson', 'warped']) {
  B(w + '_nylium', Object.assign({ hardness: 0.4, sound: 'netherrack', vsound: 'nylium', drops: 'netherrack', nylium: w, tex: { top: w + '_nylium', bottom: 'netherrack', side: w + '_nylium_side' } }, ST));
  B(w + '_stem', { hardness: 2, tool: 'axe', sound: 'wood', vsound: 'stem', axisBlock: true, tex: { end: w + '_stem_top', side: w + '_stem' } });
  B(w + '_planks', { hardness: 2, resistance: 3, tool: 'axe', sound: 'wood', vsound: 'nether_wood' });
  B(w + '_fungus', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'fungus', plant: true, fungus: w });
  B(w + '_roots', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'roots', plant: true, replaceable: true, netherPlant: true });
}
B('nether_sprouts', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'nether_sprouts', plant: true, replaceable: true, netherPlant: true, drops: null });
B('nether_wart_block', { hardness: 1, tool: 'hoe', sound: 'grass', vsound: 'wart_block' });
B('warped_wart_block', { hardness: 1, tool: 'hoe', sound: 'grass', vsound: 'wart_block' });
B('shroomlight', { hardness: 1, tool: 'hoe', light: 15, sound: 'grass', vsound: 'shroomlight' });
B('weeping_vines', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'weeping_vines', climbable: true, netherVine: -1, drops: null });
B('twisting_vines', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'weeping_vines', climbable: true, netherVine: 1, drops: null });
// ---- bastion remnants: blackstone family, basalt, iron chain (meta: axis) ----
B('blackstone', Object.assign({ hardness: 1.5, resistance: 6, tex: { top: 'blackstone_top', bottom: 'blackstone_top', side: 'blackstone' } }, ST));
B('gilded_blackstone', Object.assign({ hardness: 1.5, resistance: 6, vsound: 'gilded_blackstone', drops: { gilded: true } }, ST));
for (const n of ['polished_blackstone', 'polished_blackstone_bricks', 'cracked_polished_blackstone_bricks', 'chiseled_polished_blackstone']) B(n, Object.assign({ hardness: n === 'polished_blackstone' ? 2 : 1.5, resistance: 6 }, ST));
B('polished_blackstone_brick_stairs', Object.assign({}, ST, { model: 'boxes', hardness: 1.5, resistance: 6, stairs: true, tex: 'polished_blackstone_bricks', texFull: 'polished_blackstone_bricks', lightOpacity: 0 }));
B('polished_blackstone_brick_slab', Object.assign({}, ST, { model: 'boxes', hardness: 2, resistance: 6, slab: true, tex: 'polished_blackstone_bricks', lightOpacity: 0 }));
B('polished_blackstone_brick_wall', Object.assign({}, ST, { model: 'boxes', hardness: 1.5, resistance: 6, wall: true, tex: 'polished_blackstone_bricks', lightOpacity: 0 }));
B('basalt', Object.assign({ hardness: 1.25, resistance: 4.2, vsound: 'basalt', axisBlock: true, tex: { end: 'basalt_top', side: 'basalt_side' } }, ST));
B('polished_basalt', Object.assign({ hardness: 1.25, resistance: 4.2, vsound: 'basalt', axisBlock: true, tex: { end: 'polished_basalt_top', side: 'polished_basalt_side' } }, ST));
B('iron_chain', Object.assign({ model: 'boxes', solid: true, render: 'cutout', hardness: 5, resistance: 6, sound: 'metal', vsound: 'chain', axisBlock: true, chain: true, lightOpacity: 0, tex: 'iron_chain' }, ST));
// ---- archaeology and temple traps: suspicious sand / gravel (meta: dusted 0-3; the hidden item is a block entity),
// tripwire (meta: powered 1 | attached 2 | disarmed 4) and tripwire hooks (meta: facing 0-3 | attached 4 | powered 8) ----
B('suspicious_sand', { hardness: 0.25, tool: 'shovel', sound: 'sand', vsound: 'suspicious_sand', gravity: true, suspicious: 'sand', drops: null, tex: 'suspicious_sand_0' });
B('suspicious_gravel', { hardness: 0.25, tool: 'shovel', sound: 'gravel', vsound: 'suspicious_gravel', gravity: true, suspicious: 'gravel', drops: null, tex: 'suspicious_gravel_0' });
B('tripwire', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'grass', item: 'string', drops: { item: 'string', n: [1, 1] }, tripwire: true, lightOpacity: 0, tex: 'tripwire' });
B('tripwire_hook', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'wood', tripwireHook: true, redstone: 'hook', lightOpacity: 0, tex: 'tripwire_hook' });
B('mud_bricks', Object.assign({ hardness: 1.5, resistance: 3, vsound: 'mud_bricks' }, ST));
// ---- soul sand valleys: soul soil, bone blocks (meta: axis), soul fire; decorated pots (meta: facing; sherds in the block entity) ----
B('soul_soil', { hardness: 0.5, tool: 'shovel', sound: 'sand', vsound: 'soul_soil' });
B('bone_block', Object.assign({ hardness: 2, vsound: 'bone_block', axisBlock: true, tex: { end: 'bone_block_top', side: 'bone_block_side' } }, ST));
B('soul_fire', { model: 'fire', solid: false, opaque: false, render: 'cutout', hardness: 0, light: 10, replaceable: true, item: null, drops: null, tex: 'soul_fire_0', fire: true, soulFire: true });
B('decorated_pot', { model: 'boxes', solid: true, opaque: false, hardness: 0, render: 'cutout', sound: 'stone', vsound: 'decorated_pot', lightOpacity: 0, drops: null, pot: true, facingBlock: true, tex: 'terracotta' });

// ---- batch 5: ocean life, caves, Nether extras ----
// "aqua" blocks hold water in the same cell (vanilla waterlogging): 1 = always (kelp, seagrass, bubble columns),
// 2 = when state bit 32 is set (corals, coral fans, sea pickles). The cell renders and behaves as a water source.
const AQ = { solid: false, render: 'cutout', hardness: 0, sound: 'wet_grass', vsound: 'wet_grass', replaceable: false, lightOpacity: 1, aqua: 1, drops: null };
B('kelp', Object.assign({}, AQ, { model: 'cross', item: 'kelp', vsound: 'wet_grass', kelp: true })); // meta: age 0-25
B('kelp_plant', Object.assign({}, AQ, { model: 'cross', item: 'kelp', kelp: true }));
B('seagrass', Object.assign({}, AQ, { model: 'cross', replaceable: true, seagrass: true, item: 'seagrass' }));
B('tall_seagrass', Object.assign({}, AQ, { model: 'cross', replaceable: true, seagrass: true, tex: 'tall_seagrass_bottom', item: null })); // meta 1 = upper
B('sea_pickle', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'slime', vsound: 'slime_block', lightOpacity: 1, aqua: 2, seaPickle: true, drops: null }); // meta: count-1 (0-3) | 32 waterlogged
B('bubble_column', Object.assign({}, AQ, { model: 'none', bubble: true, item: null, tex: 'water_still' })); // meta 1 = drag down (magma)
for (const c of ['tube', 'brain', 'bubble', 'fire', 'horn']) {
  B(c + '_coral_block', Object.assign({ hardness: 1.5, resistance: 6, sound: 'coral', vsound: 'coral_block', coralBlock: c, drops: 'dead_' + c + '_coral_block' }, ST));
  B('dead_' + c + '_coral_block', Object.assign({ hardness: 1.5, resistance: 6, coralBlock: c, dead: true }, ST));
  B(c + '_coral', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'wet_grass', vsound: 'wet_grass', lightOpacity: 1, aqua: 2, coral: c, drops: null });
  B('dead_' + c + '_coral', Object.assign({ model: 'cross', solid: false, render: 'cutout', hardness: 0, lightOpacity: 1, aqua: 2, coral: c, dead: true, drops: null }, ST, { harvest: 0 }));
  B(c + '_coral_fan', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'wet_grass', vsound: 'wet_grass', lightOpacity: 1, aqua: 2, coral: c, fan: true, drops: null }); // meta: 0 floor, 1-4 wall facing+1 | 32
  B('dead_' + c + '_coral_fan', Object.assign({ model: 'cross', solid: false, render: 'cutout', hardness: 0, lightOpacity: 1, aqua: 2, coral: c, fan: true, dead: true, drops: null }, ST, { harvest: 0 }));
}
B('flower_pot', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0, sound: 'stone', lightOpacity: 0, flowerPot: true, drops: null }); // meta: index into POT_PLANTS
B('amethyst_block', { hardness: 1.5, tool: 'pickaxe', sound: 'amethyst', vsound: 'amethyst_block', amethyst: true });
B('budding_amethyst', { hardness: 1.5, tool: 'pickaxe', sound: 'amethyst', vsound: 'amethyst_block', drops: null, amethyst: true, pushDestroy: true });
for (const [n, l] of [['small_amethyst_bud', 1], ['medium_amethyst_bud', 2], ['large_amethyst_bud', 4], ['amethyst_cluster', 5]])
  B(n, { model: 'boxes', solid: false, render: 'cutout', hardness: 1.5, tool: 'pickaxe', sound: 'amethyst', vsound: n === 'amethyst_cluster' ? 'amethyst_cluster' : n, light: l, lightOpacity: 0, amethystBud: n, drops: null }); // meta: facing 0-5 (DIRS)
B('calcite', Object.assign({ hardness: 0.75, vsound: 'calcite' }, ST));
B('smooth_basalt', Object.assign({ hardness: 1.25, resistance: 4.2, vsound: 'basalt' }, ST));
B('tinted_glass', { hardness: 0.3, render: 'cutout', opaque: false, lightOpacity: 15, sound: 'glass', vsound: 'amethyst_block', cullSame: true });
B('dripstone_block', Object.assign({ hardness: 1.5, resistance: 1, vsound: 'dripstone_block' }, ST));
B('pointed_dripstone', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 1.5, resistance: 3, tool: 'pickaxe', vsound: 'pointed_dripstone', lightOpacity: 0, dripstone: true, tex: 'pointed_dripstone_up_tip' }); // meta 1 = hanging (down)
B('moss_block', { hardness: 0.1, tool: 'hoe', sound: 'grass', vsound: 'moss' });
B('moss_carpet', { model: 'boxes', solid: true, opaque: false, hardness: 0.1, sound: 'grass', vsound: 'moss_carpet', lightOpacity: 0, carpetLike: true, tex: 'moss_block' });
B('rooted_dirt', { hardness: 0.5, tool: 'shovel', sound: 'gravel', vsound: 'rooted_dirt' });
B('hanging_roots', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'hanging_roots', replaceable: true, drops: null });
B('azalea', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'azalea', lightOpacity: 0, azalea: 1, tex: 'azalea_top' });
B('flowering_azalea', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'flowering_azalea', lightOpacity: 0, azalea: 2, tex: 'flowering_azalea_top' });
B('azalea_leaves', { hardness: 0.2, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'hoe', sound: 'grass', vsound: 'azalea_leaves', leaves: true, drops: 'leaves' });
B('flowering_azalea_leaves', { hardness: 0.2, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'hoe', sound: 'grass', vsound: 'azalea_leaves', leaves: true, drops: 'leaves' });
B('cave_vines', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'cave_vines', climbable: true, caveVines: true, item: 'glow_berries', drops: null }); // meta 1 = berries
B('cave_vines_plant', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'cave_vines', climbable: true, caveVines: true, item: 'glow_berries', drops: null });
B('spore_blossom', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'spore_blossom' });
B('glow_lichen', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.2, sound: 'grass', vsound: 'vine', replaceable: true, light: 7, lightOpacity: 0, lichen: true, drops: null }); // meta: faces bit d (DIRS order)
B('big_dripleaf', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0.1, tool: 'axe', sound: 'grass', vsound: 'big_dripleaf', lightOpacity: 0, dripleaf: 'big', tex: 'big_dripleaf_top' }); // meta: facing | tilt << 2
B('big_dripleaf_stem', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.1, tool: 'axe', sound: 'grass', vsound: 'big_dripleaf', lightOpacity: 0, dripleaf: 'stem', item: 'big_dripleaf', drops: 'big_dripleaf', tex: 'big_dripleaf_stem' });
B('small_dripleaf', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'small_dripleaf', lightOpacity: 0, dripleaf: 'small', drops: null, tex: 'small_dripleaf_top' }); // meta: facing | 4 upper
B('soul_torch', { model: 'torch', solid: false, render: 'cutout', hardness: 0, light: 10, sound: 'wood', soulTorch: true });
B('soul_lantern', { model: 'boxes', solid: true, hardness: 3.5, light: 10, render: 'cutout', tool: 'pickaxe', sound: 'metal', lantern: true, tex: 'soul_lantern' });
B('soul_campfire', { model: 'boxes', hardness: 2, light: 10, render: 'cutout', tool: 'axe', sound: 'wood', campfire: true, soulCampfire: true, tex: 'campfire_log', drops: { item: 'soul_soil', n: [1, 1] }, lightOpacity: 0 });
B('respawn_anchor', Object.assign({ hardness: 50, resistance: 1200, harvest: 4, anchor: true, tex: { top: 'respawn_anchor_top_off', bottom: 'respawn_anchor_bottom', side: 'respawn_anchor_side0' } }, ST)); // meta: charges 0-4
B('lodestone', Object.assign({ hardness: 3.5, vsound: 'lodestone', tex: { top: 'lodestone_top', bottom: 'lodestone_top', side: 'lodestone_side' } }, ST));
const POT_PLANTS = ['', 'dandelion', 'poppy', 'blue_orchid', 'allium', 'azure_bluet', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley', 'wither_rose', 'torchflower', 'oak_sapling', 'spruce_sapling', 'birch_sapling', 'jungle_sapling', 'acacia_sapling', 'dark_oak_sapling', 'cherry_sapling', 'mangrove_propagule', 'pale_oak_sapling', 'red_mushroom', 'brown_mushroom', 'fern', 'dead_bush', 'cactus', 'bamboo', 'crimson_fungus', 'warped_fungus', 'crimson_roots', 'warped_roots', 'azalea', 'flowering_azalea', 'open_eyeblossom', 'closed_eyeblossom'];

// ---- batch 6: copper (four oxidation stages), lightning rods, the crafter ----
const COPPER_STAGES = ['', 'exposed_', 'weathered_', 'oxidized_'];
COPPER_STAGES.forEach((st, i) => {
  const C = Object.assign({ hardness: 3, resistance: 6, sound: 'copper', vsound: 'copper', copperStage: i, copperBase: st }, ST);
  if (i) B(st + 'copper', Object.assign({}, C, { copperKind: 'block' })); else Object.assign(BLOCKS.find(b => b.name === 'copper_block'), { copperStage: 0, copperBase: '', copperKind: 'block', sound: 'copper', vsound: 'copper' });
  B(st + 'cut_copper', Object.assign({}, C, { copperKind: 'cut' }));
  B(st + 'chiseled_copper', Object.assign({}, C, { copperKind: 'chiseled' }));
  B(st + 'copper_grate', Object.assign({}, C, { copperKind: 'grate', render: 'cutout', opaque: false, lightOpacity: 0, vsound: 'copper_grate' }));
  B(st + 'cut_copper_stairs', Object.assign({}, C, { copperKind: 'stairs', model: 'boxes', stairs: true, tex: st + 'cut_copper', lightOpacity: 0 }));
  B(st + 'cut_copper_slab', Object.assign({}, C, { copperKind: 'slab', model: 'boxes', slab: true, tex: st + 'cut_copper', lightOpacity: 0 }));
  B(st + 'copper_door', Object.assign({}, C, { copperKind: 'door', model: 'boxes', render: 'cutout', door: true, interact: 'door', vsound: 'copper', tex: { top: st + 'copper_door_top', bottom: st + 'copper_door_bottom' } }));
  B(st + 'copper_trapdoor', Object.assign({}, C, { copperKind: 'trapdoor', model: 'boxes', render: 'cutout', trapdoor: true, interact: 'trapdoor', tex: st + 'copper_trapdoor' }));
  B(st + 'copper_bulb', Object.assign({}, C, { copperKind: 'bulb', redstone: 'bulb', vsound: 'copper_bulb', tex: st + 'copper_bulb' })); // meta: lit 1 | powered 2
});
B('lightning_rod', Object.assign({ model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 3, resistance: 6, sound: 'copper', vsound: 'copper', lightOpacity: 0, rod: true, redstone: 'rod', tex: 'lightning_rod' }, ST)); // meta: facing 0-5 | powered 8
B('crafter', Object.assign({ hardness: 1.5, resistance: 3.5, sound: 'metal', crafterBlock: true, redstone: 'crafter', blockEntity: 'crafter', interact: 'crafter', tex: { top: 'crafter_top', bottom: 'crafter_bottom', side: 'crafter_west' } }, ST)); // meta: facing 0-5 | triggered 8 | crafting 16

// ---- batch 6: cherry and mangrove wood, mud, pink petals; sculk ----
for (const w of ['cherry', 'mangrove']) {
  B(w + '_log', Object.assign({ hardness: 2, axisBlock: true, tex: { end: w + '_log_top', side: w + '_log' } }, WOOD));
  B(w + '_planks', Object.assign({ hardness: 2, resistance: 3 }, WOOD));
  B(w + '_leaves', { hardness: 0.2, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'hoe', sound: 'grass', vsound: w === 'cherry' ? 'cherry_leaves' : undefined, tint: w === 'mangrove' ? 'foliage' : null, leaves: true, drops: 'leaves', newWood: w });
  B(w === 'mangrove' ? 'mangrove_propagule' : 'cherry_sapling', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, sapling: w });
  B(w + '_stairs', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, stairs: true, tex: w + '_planks', lightOpacity: 0 }));
  B(w + '_slab', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, slab: true, tex: w + '_planks', lightOpacity: 0 }));
  B(w + '_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: w + '_planks', lightOpacity: 0 }, WOOD));
  B(w + '_fence_gate', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, gate: true, interact: 'gate', tex: w + '_planks', lightOpacity: 0, solid: true }, WOOD));
  B(w + '_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', door: true, interact: 'door', tex: { top: w + '_door_top', bottom: w + '_door_bottom' } });
  B(w + '_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', trapdoor: true, interact: 'trapdoor', tex: w + '_trapdoor' });
  B(w + '_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', redstone: 'button', interact: 'button', tex: w + '_planks', buttonTicks: 30 });
  B(w + '_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'axe', sound: 'wood', redstone: 'plate', plateAll: true, tex: w + '_planks' });
}
B('pink_petals', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'pink_petals', replaceable: false, lightOpacity: 0, petals: true, drops: null }); // meta: facing | (count-1) << 2
B('mud', { hardness: 0.5, tool: 'shovel', sound: 'gravel', vsound: 'mud' });
B('packed_mud', { hardness: 1, resistance: 3, sound: 'stone', vsound: 'packed_mud' });
B('mangrove_roots', { hardness: 0.7, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'axe', sound: 'wood', vsound: 'mangrove_roots' });
B('muddy_mangrove_roots', { hardness: 0.7, tool: 'shovel', sound: 'gravel', vsound: 'muddy_mangrove_roots', axisBlock: true, tex: { end: 'muddy_mangrove_roots_top', side: 'muddy_mangrove_roots_side' } });
B('sculk', { hardness: 0.2, tool: 'hoe', sound: 'stone', vsound: 'sculk', drops: null, sculk: true });
B('sculk_vein', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.2, tool: 'hoe', sound: 'stone', vsound: 'sculk_vein', replaceable: true, lightOpacity: 0, lichen: true, sculkVein: true, drops: null }); // meta: faces
B('sculk_sensor', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 1.5, tool: 'hoe', sound: 'stone', vsound: 'sculk_sensor', light: 1, lightOpacity: 0, sculkSensor: true, redstone: 'sensor' }); // meta: phase 0 inactive 1 active 2 cooldown | power << 2
B('sculk_catalyst', { hardness: 3, tool: 'hoe', sound: 'stone', vsound: 'sculk_catalyst', light: 6, drops: null, catalyst: true }); // meta 1 = bloom
B('sculk_shrieker', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 3, tool: 'hoe', sound: 'stone', vsound: 'sculk_shrieker', lightOpacity: 0, shrieker: true, drops: null }); // meta 1 = shrieking, 2 = can_summon

// ---- batch 7: pale garden, bamboo, scaffolding, copper lights and bars ----
{
  const w = 'pale_oak';
  B(w + '_log', Object.assign({ hardness: 2, axisBlock: true, tex: { end: w + '_log_top', side: w + '_log' } }, WOOD));
  B(w + '_planks', Object.assign({ hardness: 2, resistance: 3 }, WOOD));
  B(w + '_leaves', { hardness: 0.2, render: 'cutout', opaque: false, lightOpacity: 1, tool: 'hoe', sound: 'grass', leaves: true, drops: 'leaves', newWood: w });
  B(w + '_sapling', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, sapling: w });
  for (const [k, m] of [['planks', w + '_planks']]) {
    B(w + '_stairs', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, stairs: true, tex: m, lightOpacity: 0 }));
    B(w + '_slab', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, slab: true, tex: m, lightOpacity: 0 }));
  }
  B(w + '_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: w + '_planks', lightOpacity: 0 }, WOOD));
  B(w + '_fence_gate', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, gate: true, interact: 'gate', tex: w + '_planks', lightOpacity: 0, solid: true }, WOOD));
  B(w + '_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', door: true, interact: 'door', tex: { top: w + '_door_top', bottom: w + '_door_bottom' } });
  B(w + '_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', trapdoor: true, interact: 'trapdoor', tex: w + '_trapdoor' });
  B(w + '_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', redstone: 'button', interact: 'button', tex: w + '_planks', buttonTicks: 30 });
  B(w + '_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'axe', sound: 'wood', redstone: 'plate', plateAll: true, tex: w + '_planks' });
}
B('pale_moss_block', { hardness: 0.1, tool: 'hoe', sound: 'grass', vsound: 'moss' });
B('pale_moss_carpet', { model: 'boxes', solid: true, opaque: false, hardness: 0.1, sound: 'grass', vsound: 'moss_carpet', lightOpacity: 0, carpetLike: true, paleCarpet: true, tex: 'pale_moss_carpet' });
B('pale_hanging_moss', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'moss_carpet', replaceable: true, hangingMoss: true, drops: null }); // meta 1 = tip
B('open_eyeblossom', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, flower: true, eyeblossom: 'open', light: 0 });
B('closed_eyeblossom', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, flower: true, eyeblossom: 'closed' });
B('bamboo', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 1, tool: 'axe', sound: 'bamboo', vsound: 'bamboo', lightOpacity: 0, bamboo: true, tex: 'bamboo_stalk', item: 'bamboo' }); // meta: age 1 | leaves (0 none 1 small 2 large) << 1 | stage 8
B('bamboo_sapling', { model: 'cross', solid: false, render: 'cutout', hardness: 1, sound: 'bamboo', vsound: 'bamboo_sapling', bambooSapling: true, item: 'bamboo', drops: 'bamboo', tex: 'bamboo_stage0' });
B('bamboo_block', Object.assign({ hardness: 2, axisBlock: true, tex: { end: 'bamboo_block_top', side: 'bamboo_block' }, vsound: 'bamboo_wood' }, WOOD));
B('bamboo_planks', Object.assign({ hardness: 2, resistance: 3, vsound: 'bamboo_wood' }, WOOD));
B('bamboo_mosaic', Object.assign({ hardness: 2, resistance: 3, vsound: 'bamboo_wood' }, WOOD));
for (const [n, t] of [['bamboo', 'bamboo_planks'], ['bamboo_mosaic', 'bamboo_mosaic']]) {
  B(n + '_stairs', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, stairs: true, tex: t, lightOpacity: 0, vsound: 'bamboo_wood' }));
  B(n + '_slab', Object.assign({}, WOOD, { model: 'boxes', hardness: 2, resistance: 3, slab: true, tex: t, lightOpacity: 0, vsound: 'bamboo_wood' }));
}
B('bamboo_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: 'bamboo_planks', lightOpacity: 0, vsound: 'bamboo_wood' }, WOOD));
B('bamboo_fence_gate', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, gate: true, interact: 'gate', tex: 'bamboo_planks', lightOpacity: 0, solid: true, vsound: 'bamboo_wood' }, WOOD));
B('bamboo_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', vsound: 'bamboo_wood', door: true, interact: 'door', tex: { top: 'bamboo_door_top', bottom: 'bamboo_door_bottom' } });
B('bamboo_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', vsound: 'bamboo_wood', trapdoor: true, interact: 'trapdoor', tex: 'bamboo_trapdoor' });
B('bamboo_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', redstone: 'button', interact: 'button', tex: 'bamboo_planks', buttonTicks: 30 });
B('bamboo_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'axe', sound: 'wood', redstone: 'plate', plateAll: true, tex: 'bamboo_planks' });
B('scaffolding', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 0, sound: 'scaffolding', vsound: 'scaffolding', lightOpacity: 0, scaffolding: true, climbable: true, tex: 'scaffolding_side' }); // meta: distance 0-7 | bottom 8
B('copper_torch', { model: 'torch', solid: false, render: 'cutout', hardness: 0, light: 14, sound: 'wood', copperTorch: true });
COPPER_STAGES.forEach((st, i) => {
  const C = Object.assign({ copperStage: i, copperBase: st }, ST);
  B(st + 'copper_lantern', Object.assign({}, C, { copperKind: 'lantern', model: 'boxes', solid: true, hardness: 3.5, light: 15, render: 'cutout', sound: 'lantern', lantern: true, tex: st + 'copper_lantern' }));
  B(st + 'copper_bars', Object.assign({}, C, { copperKind: 'bars', model: 'boxes', hardness: 5, render: 'cutout', pane: true, tex: st + 'copper_bars', sound: 'copper', vsound: 'copper', lightOpacity: 0 }));
  B(st + 'copper_chain', Object.assign({}, C, { copperKind: 'chain', model: 'boxes', solid: true, opaque: false, hardness: 5, render: 'cutout', sound: 'chain', vsound: 'chain', lightOpacity: 0, chain: true, axisBlock: true, tex: st + 'copper_chain' }));
});

// ---- batch 8: mushroom fields; waterlogging of ordinary blocks ----
B('mycelium', { hardness: 0.6, tool: 'shovel', sound: 'grass', vsound: 'grass', mycelium: true, drops: 'dirt', tex: { top: 'mycelium_top', bottom: 'dirt', side: 'mycelium_side' } });
B('red_mushroom', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, mushroom: 'red' });
B('brown_mushroom', { model: 'cross', solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true, mushroom: 'brown', light: 1 });
B('red_mushroom_block', { hardness: 0.2, tool: 'axe', sound: 'wood', hugeMushroom: 'red', drops: null }); // meta: the six faces that show the cap (DIRS bits)
B('brown_mushroom_block', { hardness: 0.2, tool: 'axe', sound: 'wood', hugeMushroom: 'brown', drops: null });
B('mushroom_stem', { hardness: 0.2, tool: 'axe', sound: 'wood', hugeMushroom: 'stem', drops: null });
// ---- batch 10: stripped logs and wood, signs and hanging signs, copper chests ----
const LOG_WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak'];
const SIGN_WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak', 'bamboo', 'crimson', 'warped'];
const vsoundOf = (n) => { const d = BLOCKS.find(b => b.name === n); return d ? d.vsound : undefined; };
for (const w of LOG_WOODS) {
  const vs = vsoundOf(w + '_planks');
  B('stripped_' + w + '_log', Object.assign({ hardness: 2, axisBlock: true, vsound: vs, tex: { end: 'stripped_' + w + '_log_top', side: 'stripped_' + w + '_log' } }, WOOD));
  B(w + '_wood', Object.assign({ hardness: 2, axisBlock: true, vsound: vs, tex: { end: w + '_log', side: w + '_log' } }, WOOD));
  B('stripped_' + w + '_wood', Object.assign({ hardness: 2, axisBlock: true, vsound: vs, tex: { end: 'stripped_' + w + '_log', side: 'stripped_' + w + '_log' } }, WOOD));
}
for (const w of ['crimson', 'warped']) {
  const N = { hardness: 2, tool: 'axe', sound: 'wood', vsound: 'stem', axisBlock: true };
  B('stripped_' + w + '_stem', Object.assign({}, N, { tex: { end: 'stripped_' + w + '_stem_top', side: 'stripped_' + w + '_stem' } }));
  B(w + '_hyphae', Object.assign({}, N, { tex: { end: w + '_stem', side: w + '_stem' } }));
  B('stripped_' + w + '_hyphae', Object.assign({}, N, { tex: { end: 'stripped_' + w + '_stem', side: 'stripped_' + w + '_stem' } }));
}
B('stripped_bamboo_block', Object.assign({ hardness: 2, axisBlock: true, vsound: 'bamboo_wood', tex: { end: 'stripped_bamboo_block_top', side: 'stripped_bamboo_block' } }, WOOD));
// signs: standing (meta: rotation 0-15), wall (meta: facing 0-3), hanging from a ceiling (meta: rotation 0-15, 16 = attached:
// the V-shaped chain), hanging on a wall (meta: facing 0-3). The text lives in a 'sign' block entity.
for (const w of SIGN_WOODS) {
  const nether = w === 'crimson' || w === 'warped';
  const S = { model: 'boxes', solid: false, opaque: false, render: 'cutout', hardness: 1, tool: 'axe', sound: 'wood', vsound: vsoundOf(w + '_planks'), lightOpacity: 0, blockEntity: 'sign', signWood: w, tex: w + '_planks' };
  const HS = Object.assign({}, S, { vsound: nether ? 'nether_wood_hanging_sign' : w === 'bamboo' ? 'bamboo_wood_hanging_sign' : w === 'cherry' ? 'cherry_wood_hanging_sign' : 'hanging_sign' });
  B(w + '_sign', Object.assign({}, S, { sign: 'standing' }));
  B(w + '_wall_sign', Object.assign({}, S, { sign: 'wall', item: w + '_sign' }));
  B(w + '_hanging_sign', Object.assign({}, HS, { sign: 'hanging' }));
  B(w + '_wall_hanging_sign', Object.assign({}, HS, { sign: 'wall_hanging', item: w + '_hanging_sign' }));
}
// copper chests (1.21.9): chests that weather like copper; meta as the chest's (facing, single/left/right)
['', 'exposed_', 'weathered_', 'oxidized_'].forEach((st, i) => {
  const t = i ? st + 'copper' : 'copper_block';
  B(st + 'copper_chest', { model: 'boxes', hardness: 3, resistance: 6, tool: 'pickaxe', sound: 'copper', vsound: 'copper', facingBlock: true, interact: 'chest', blockEntity: 'chest', copperKind: 'chest', copperStage: i, copperBase: st, chestTex: 'entity/chest/copper' + ['', '_exposed', '_weathered', '_oxidized'][i], tex: { top: t, side: t, front: t } });
});
// ---- batch 11: plants and farming ----
const P0 = { solid: false, render: 'cutout', hardness: 0, sound: 'grass', plant: true };
// StemBlock (meta: age 0-7) and AttachedStemBlock (meta: facing of the fruit)
B('pumpkin_stem', Object.assign({}, P0, { model: 'cross', sound: 'wood', vsound: 'stem', stem: 'pumpkin', tex: 'pumpkin_stem', item: 'pumpkin_seeds', drops: null }));
B('melon_stem', Object.assign({}, P0, { model: 'cross', sound: 'wood', vsound: 'stem', stem: 'melon', tex: 'melon_stem', item: 'melon_seeds', drops: null }));
B('attached_pumpkin_stem', Object.assign({}, P0, { model: 'cross', sound: 'wood', vsound: 'stem', stemAttached: 'pumpkin', tex: 'attached_pumpkin_stem', item: 'pumpkin_seeds', drops: null }));
B('attached_melon_stem', Object.assign({}, P0, { model: 'cross', sound: 'wood', vsound: 'stem', stemAttached: 'melon', tex: 'attached_melon_stem', item: 'melon_seeds', drops: null }));
B('beetroots', { model: 'crop', solid: false, render: 'cutout', hardness: 0, sound: 'grass', crop: { stages: 4, tex: 'beetroots_stage', texStages: 4, seed: 'beetroot_seeds', produce: 'beetroot' }, item: 'beetroot_seeds' });
// CocoaBlock (meta: facing toward the log | age << 2)
B('cocoa', { model: 'boxes', solid: false, opaque: false, render: 'cutout', hardness: 0.2, resistance: 3, tool: 'axe', sound: 'wood', cocoa: true, tex: 'cocoa_stage2', item: 'cocoa_beans', drops: null, lightOpacity: 0 });
// SweetBerryBushBlock (meta: age 0-3)
B('sweet_berry_bush', Object.assign({}, P0, { model: 'cross', vsound: 'sweet_berry_bush', berryBush: true, tex: 'sweet_berry_bush_stage3', item: 'sweet_berries', drops: null }));
// VineBlock (meta: faces north 1, south 2, west 4, east 8, up 16)
B('vine', { model: 'boxes', solid: false, opaque: false, render: 'cutout', hardness: 0.2, sound: 'grass', vsound: 'vine', climbable: true, replaceable: true, vine: true, tint: 'foliage', tex: 'vine', drops: null, lightOpacity: 0 });
B('lily_pad', { model: 'boxes', solid: false, opaque: false, render: 'cutout', hardness: 0, sound: 'grass', lilyPad: true, tex: 'lily_pad', lightOpacity: 0 });
// DoublePlantBlock / TallFlowerBlock (meta bit 0: upper half)
for (const [n, t] of [['tall_grass', 'grass'], ['large_fern', 'grass'], ['sunflower'], ['lilac'], ['rose_bush'], ['peony']]) B(n, Object.assign({}, P0, { model: 'cross', double: true, replaceable: !!t, tint: t, tex: n + '_bottom', flowerTall: !t }));
for (const f of ['red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'lily_of_the_valley']) B(f, Object.assign({}, P0, { model: 'cross', flower: true }));
// 1.21.5: bush, firefly bush, cactus flower, wildflowers, leaf litter, dry grass
B('bush', Object.assign({}, P0, { model: 'cross', tint: 'grass', bush: true }));
B('firefly_bush', Object.assign({}, P0, { model: 'cross', fireflyBush: true, light: 2 }));
B('cactus_flower', Object.assign({}, P0, { model: 'cross', sound: 'grass', vsound: 'cactus_flower', cactusFlower: true }));
B('wildflowers', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'pink_petals', replaceable: false, lightOpacity: 0, petals: true, tint: 'grass', drops: null });
B('leaf_litter', { model: 'boxes', solid: false, render: 'cutout', hardness: 0, sound: 'grass', vsound: 'leaf_litter', replaceable: true, lightOpacity: 0, petals: true, leafLitter: true, drops: null });
B('short_dry_grass', Object.assign({}, P0, { model: 'cross', replaceable: true, dryGrass: 1, drops: null }));
B('tall_dry_grass', Object.assign({}, P0, { model: 'cross', replaceable: true, dryGrass: 2, drops: null }));
// blocks that work as chests: 1 = the chest, 2 = copper chests (halves join within the same family)
// ---- batch 12: building block sets ----
{
  const NW = { tool: 'axe', sound: 'wood', vsound: 'nether_wood' }; // nether wood: not flammable
  for (const w of ['crimson', 'warped']) {
    B(w + '_stairs', Object.assign({}, NW, { model: 'boxes', hardness: 2, resistance: 3, stairs: true, tex: w + '_planks', lightOpacity: 0 }));
    B(w + '_slab', Object.assign({}, NW, { model: 'boxes', hardness: 2, resistance: 3, slab: true, tex: w + '_planks', lightOpacity: 0 }));
    B(w + '_fence', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, fence: true, tex: w + '_planks', lightOpacity: 0 }, NW));
    B(w + '_fence_gate', Object.assign({ model: 'boxes', hardness: 2, resistance: 3, gate: true, interact: 'gate', tex: w + '_planks', lightOpacity: 0, solid: true }, NW));
    B(w + '_door', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', vsound: 'nether_wood', door: true, interact: 'door', tex: { top: w + '_door_top', bottom: w + '_door_bottom' } });
    B(w + '_trapdoor', { model: 'boxes', render: 'cutout', hardness: 3, tool: 'axe', sound: 'wood', vsound: 'nether_wood', trapdoor: true, interact: 'trapdoor', tex: w + '_trapdoor' });
    B(w + '_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'wood', vsound: 'nether_wood', redstone: 'button', interact: 'button', tex: w + '_planks', buttonTicks: 30 });
    B(w + '_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'axe', sound: 'wood', vsound: 'nether_wood', redstone: 'plate', plateAll: true, tex: w + '_planks' });
  }
  const full = (n, h, r, p) => B(n, Object.assign({ hardness: h, resistance: r }, ST, p || {}));
  const stairs = (n, t, h, r, p) => B(n + '_stairs', Object.assign({}, ST, { model: 'boxes', hardness: h, resistance: r, stairs: true, tex: typeof t === 'string' ? t : t.side, texFull: t, lightOpacity: 0 }, p || {}));
  const slab = (n, t, h, r, p) => B(n + '_slab', Object.assign({}, ST, { model: 'boxes', hardness: h, resistance: r, slab: true, tex: t, lightOpacity: 0 }, p || {}));
  const wall = (n, t, h, r, p) => B(n + '_wall', Object.assign({}, ST, { model: 'boxes', hardness: h, resistance: r, wall: true, tex: typeof t === 'string' ? t : t.side, lightOpacity: 0 }, p || {}));
  const set3 = (n, t, h, r, p) => { slab(n, t, h, r, p); stairs(n, t, h, r, p); wall(n, t, h, r, p); };
  // tuff (1.21): tuff, polished tuff and tuff bricks, each with slab, stairs and wall; chiseled tuff and chiseled tuff bricks
  set3('tuff', 'tuff', 1.5, 6, { vsound: 'tuff' });
  full('polished_tuff', 1.5, 6, { vsound: 'polished_tuff' }); set3('polished_tuff', 'polished_tuff', 1.5, 6, { vsound: 'polished_tuff' });
  full('chiseled_tuff', 1.5, 6, { vsound: 'tuff', tex: { top: 'chiseled_tuff_top', bottom: 'chiseled_tuff_top', side: 'chiseled_tuff' } });
  full('tuff_bricks', 1.5, 6, { vsound: 'tuff_bricks' }); set3('tuff_brick', 'tuff_bricks', 1.5, 6, { vsound: 'tuff_bricks' });
  full('chiseled_tuff_bricks', 1.5, 6, { vsound: 'tuff_bricks', tex: { top: 'chiseled_tuff_bricks_top', bottom: 'chiseled_tuff_bricks_top', side: 'chiseled_tuff_bricks' } });
  // red sandstone
  const RS = { top: 'red_sandstone_top', bottom: 'red_sandstone_bottom', side: 'red_sandstone' };
  full('red_sandstone', 0.8, 0.8, { tex: RS });
  full('chiseled_red_sandstone', 0.8, 0.8, { tex: { top: 'red_sandstone_top', bottom: 'red_sandstone_top', side: 'chiseled_red_sandstone' } });
  full('cut_red_sandstone', 0.8, 0.8, { tex: { top: 'red_sandstone_top', bottom: 'red_sandstone_top', side: 'cut_red_sandstone' } });
  full('smooth_red_sandstone', 2, 6, { tex: 'red_sandstone_top' });
  slab('red_sandstone', RS, 2, 6); stairs('red_sandstone', RS, 0.8, 0.8); wall('red_sandstone', RS, 0.8, 0.8);
  slab('cut_red_sandstone', { top: 'red_sandstone_top', bottom: 'red_sandstone_top', side: 'cut_red_sandstone' }, 2, 6);
  slab('smooth_red_sandstone', 'red_sandstone_top', 2, 6); stairs('smooth_red_sandstone', 'red_sandstone_top', 2, 6);
  slab('cut_sandstone', { top: 'sandstone_top', bottom: 'sandstone_top', side: 'cut_sandstone' }, 2, 6);
  slab('smooth_sandstone', 'sandstone_top', 2, 6); stairs('smooth_sandstone', 'sandstone_top', 2, 6);
  // quartz
  const QZ = { top: 'quartz_block_top', bottom: 'quartz_block_top', side: 'quartz_block_side' };
  full('quartz_bricks', 0.8, 0.8); full('chiseled_quartz_block', 0.8, 0.8, { tex: { top: 'chiseled_quartz_block_top', bottom: 'chiseled_quartz_block_top', side: 'chiseled_quartz_block' } });
  full('smooth_quartz', 2, 6, { tex: 'quartz_block_bottom' });
  slab('quartz', QZ, 2, 6); stairs('quartz', QZ, 0.8, 0.8); slab('smooth_quartz', 'quartz_block_bottom', 2, 6); stairs('smooth_quartz', 'quartz_block_bottom', 2, 6);
  // blackstone and polished blackstone
  const BS = { top: 'blackstone_top', bottom: 'blackstone_top', side: 'blackstone' };
  slab('blackstone', BS, 2, 6); stairs('blackstone', BS, 1.5, 6); wall('blackstone', BS, 1.5, 6);
  set3('polished_blackstone', 'polished_blackstone', 2, 6);
  B('polished_blackstone_button', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, sound: 'stone', redstone: 'button', interact: 'button', tex: 'polished_blackstone', buttonTicks: 20 });
  B('polished_blackstone_pressure_plate', Object.assign({ model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, redstone: 'plate', tex: 'polished_blackstone' }, ST));
  // nether bricks
  const NB = { vsound: 'nether_bricks' };
  full('red_nether_bricks', 2, 6, NB); set3('red_nether_brick', 'red_nether_bricks', 2, 6, NB);
  full('chiseled_nether_bricks', 2, 6, NB); full('cracked_nether_bricks', 2, 6, NB); wall('nether_brick', 'nether_bricks', 2, 6, NB);
  // end stone bricks, mud bricks
  set3('end_stone_brick', 'end_stone_bricks', 3, 9);
  set3('mud_brick', 'mud_bricks', 1.5, 3, { vsound: 'mud_bricks' });
  // the missing walls
  wall('andesite', 'andesite', 1.5, 6); wall('diorite', 'diorite', 1.5, 6); wall('granite', 'granite', 1.5, 6); wall('mossy_stone_brick', 'mossy_stone_bricks', 1.5, 6);
  wall('deepslate_brick', 'deepslate_bricks', 3.5, 6); wall('deepslate_tile', 'deepslate_tiles', 3.5, 6);
  set3('polished_deepslate', 'polished_deepslate', 3.5, 6); full('cracked_deepslate_tiles', 3.5, 6, { sound: 'deepslate' });
  B('infested_deepslate', { hardness: 1.5, resistance: 0.75, sound: 'deepslate', infested: 'deepslate', axisBlock: true, tex: { end: 'deepslate_top', side: 'deepslate' }, drops: null });
  // stained glass panes
  for (const c of COLORS) B(c + '_stained_glass_pane', { model: 'boxes', hardness: 0.3, render: 'translucent', opaque: false, sound: 'glass', pane: true, tex: c + '_stained_glass', drops: null, lightOpacity: 0 });
  // raw ore blocks, blue ice
  B('raw_iron_block', { hardness: 5, resistance: 6, tool: 'pickaxe', requiresTool: true, harvest: 2 });
  B('raw_copper_block', { hardness: 5, resistance: 6, tool: 'pickaxe', requiresTool: true, harvest: 2 });
  B('raw_gold_block', { hardness: 5, resistance: 6, tool: 'pickaxe', requiresTool: true, harvest: 3 });
  B('blue_ice', { hardness: 2.8, resistance: 2.8, tool: 'pickaxe', sound: 'glass', drops: null, slip: 0.989 });
}
// ---- batch 13: redstone and utility blocks ----
B('note_block', { hardness: 0.8, tool: 'axe', sound: 'wood', redstone: 'noteblock', interact: 'note_block', noteBlock: true, tex: 'note_block' }); // meta: note 0-24 | powered 32
B('jukebox', { hardness: 2, resistance: 6, tool: 'axe', sound: 'wood', redstone: 'jukebox', interact: 'jukebox', blockEntity: 'jukebox', tex: { top: 'jukebox_top', bottom: 'jukebox_side', side: 'jukebox_side' } }); // meta: has_record 1
B('daylight_detector', { model: 'boxes', hardness: 0.2, tool: 'axe', sound: 'wood', opaque: false, lightOpacity: 0, redstone: 'daylight', interact: 'daylight', daylight: true, immovable: true, tex: { top: 'daylight_detector_top', bottom: 'daylight_detector_side', side: 'daylight_detector_side' } }); // meta: power 0-15 | inverted 16
B('target', { hardness: 0.5, tool: 'hoe', sound: 'grass', redstone: 'target', targetBlock: true, tex: { top: 'target_top', bottom: 'target_top', side: 'target_side' } }); // meta: power 0-15
B('light_weighted_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'pickaxe', requiresTool: true, harvest: 1, sound: 'metal', redstone: 'plate', weight: 15, tex: 'gold_block' }); // meta: power 0-15
B('heavy_weighted_pressure_plate', { model: 'boxes', solid: false, render: 'cutout', hardness: 0.5, tool: 'pickaxe', requiresTool: true, harvest: 1, sound: 'metal', redstone: 'plate', weight: 150, tex: 'iron_block' });
B('trapped_chest', { model: 'boxes', hardness: 2.5, tool: 'axe', sound: 'wood', facingBlock: true, interact: 'chest', blockEntity: 'chest', redstone: 'trapped', chestTex: 'entity/chest/trapped', tex: { top: 'chest_top', side: 'chest_side', front: 'chest_front' } });
B('ender_chest', { model: 'boxes', hardness: 22.5, resistance: 600, tool: 'pickaxe', requiresTool: true, harvest: 1, sound: 'stone', facingBlock: true, interact: 'ender_chest', enderChest: true, immovable: true, light: 7, chestTex: 'entity/chest/ender', drops: null, tex: { top: 'obsidian', side: 'obsidian', front: 'obsidian' } });
B('calibrated_sculk_sensor', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 1.5, tool: 'hoe', sound: 'stone', vsound: 'sculk_sensor', light: 1, lightOpacity: 0, calibrated: true, redstone: 'csensor', immovable: true, drops: null, tex: { top: 'calibrated_sculk_sensor_top', bottom: 'sculk_sensor_bottom', side: 'sculk_sensor_side' } }); // meta: phase 0-2 | facing << 2
// chiseled bookshelf: one id per facing (the six slots fill the meta bits)
['', '_south', '_west', '_east'].forEach((sfx, f) => B('chiseled_bookshelf' + sfx, { hardness: 1.5, tool: 'axe', sound: 'wood', vsound: 'chiseled_bookshelf', cbook: f, blockEntity: 'chiseled_bookshelf', item: 'chiseled_bookshelf', interact: 'chiseled_bookshelf', drops: null, tex: { top: 'chiseled_bookshelf_top', bottom: 'chiseled_bookshelf_top', side: 'chiseled_bookshelf_side' } }));
// ---- batch 14: candles, candle cakes, shelves ----
for (const c of [''].concat(COLORS.map(k => k + '_'))) {
  B(c + 'candle', { model: 'boxes', solid: false, opaque: false, render: 'cutout', hardness: 0.1, sound: 'cloth', vsound: 'candle', candle: true, light: 12, lightOpacity: 0, tex: c + 'candle', drops: null }); // meta: candles-1 | lit 4 | waterlogged 32
  B(c + 'candle_cake', { model: 'boxes', solid: true, opaque: false, hardness: 0.5, sound: 'cloth', candleCake: c + 'candle', item: 'cake', light: 3, lightOpacity: 0, drops: null, tex: { top: 'cake_top', side: 'cake_side', bottom: 'cake_bottom' } }); // meta: lit 1
}
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak', 'bamboo', 'crimson', 'warped'])
  B(w + '_shelf', { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 2, resistance: 3, tool: 'axe', sound: 'wood', vsound: 'shelf', shelf: w, blockEntity: 'shelf', lightOpacity: 0, tex: w + '_shelf' }); // meta: facing | powered 4 | waterlogged 32
// ---- batch 15: sponges, powder snow, nether gold ore, weathering lightning rods ----
B('sponge', { hardness: 0.6, tool: 'hoe', sound: 'grass', vsound: 'sponge', sponge: 1 });
B('wet_sponge', { hardness: 0.6, tool: 'hoe', sound: 'grass', vsound: 'wet_sponge', sponge: 2 });
// PowderSnowBlock: a cube you sink into (collision is per entity, see 99_pbatch15); no drops, picked up with a bucket
B('powder_snow', { solid: false, opaque: false, lightOpacity: 1, cullSame: true, hardness: 0.25, tool: 'shovel', sound: 'snow', vsound: 'powder_snow', powder: true, drops: null, item: 'powder_snow_bucket' });
B('nether_gold_ore', { hardness: 3, resistance: 3, tool: 'pickaxe', requiresTool: true, harvest: 0, sound: 'netherrack', vsound: 'nether_gold_ore', drops: { ore: 'gold_nugget', n: [2, 6], xp: [0, 1] } });
{ const rod = BLOCKS.find(b => b.name === 'lightning_rod'); Object.assign(rod, { copperKind: 'rod', copperStage: 0, copperBase: '' });
  ['exposed_', 'weathered_', 'oxidized_'].forEach((st, i) => B(st + 'lightning_rod', Object.assign({}, ST, { model: 'boxes', solid: true, opaque: false, render: 'cutout', hardness: 3, resistance: 6, sound: 'copper', vsound: 'copper', lightOpacity: 0, rod: true, redstone: 'rod', tex: st + 'lightning_rod', copperKind: 'rod', copperStage: i + 1, copperBase: st }))); }
const CHEST_LIKE = new Uint8Array(1024); for (const b of BLOCKS) if (b.name === 'chest') CHEST_LIKE[b.id] = 1; else if (b.copperKind === 'chest') CHEST_LIKE[b.id] = 2; else if (b.name === 'trapped_chest') CHEST_LIKE[b.id] = 3; else if (b.name === 'ender_chest') CHEST_LIKE[b.id] = 4;
for (const b of BLOCKS) if (b.sign || CHEST_LIKE[b.id] || b.calibrated || b.candle || b.shelf) { b.aqua = 2; b.waterloggable = true; }
// vanilla waterloggable shapes: state bit 32 holds the water (see aquaV)
for (const b of BLOCKS) if (!b.aqua && (b.stairs || b.slab || b.fence || b.pane || b.wall || b.trapdoor || b.name === 'ladder' || b.lantern || b.chain || b.rod || b.scaffolding || b.amethystBud || b.dripstone || b.dripleaf || b.copperKind === 'grate' || b.pot || b.name === 'hanging_roots' || b.name === 'mangrove_roots' || b.shrieker)) { b.aqua = 2; b.waterloggable = true; }
const B_AQUA = new Uint8Array(1024); for (const b of BLOCKS) if (b.aqua) B_AQUA[b.id] = b.aqua;
// does this block value hold water in its cell (waterlogged)?
function aquaV(v) { const a = B_AQUA[v & ID_MASK]; return a === 1 || (a === 2 && ((v >>> META_SHIFT) & 32) !== 0); }
const AIR = 0;
function isShulkerBox(id) { const d = BLOCKS[id]; return !!d && d.shulkerBox !== undefined; }
const BID = {}; for (const b of BLOCKS) BID[b.name] = b.id;
// Fast property tables
const B_OPAQUE = new Uint8Array(1024), B_SOLID = new Uint8Array(1024), B_LIGHT = new Uint8Array(1024), B_LOPAC = new Uint8Array(1024), B_FULL = new Uint8Array(1024);
for (const b of BLOCKS) {
  B_OPAQUE[b.id] = b.opaque ? 1 : 0; B_SOLID[b.id] = b.solid ? 1 : 0; B_LIGHT[b.id] = b.light; B_LOPAC[b.id] = b.lightOpacity; B_FULL[b.id] = b.fullCube && b.opaque ? 1 : 0;
}
function bid(v) { return v & ID_MASK; }
function bmeta(v) { return v >>> META_SHIFT; }
function mkb(id, meta) { return id | (meta << META_SHIFT); }
// Some blocks change light emission/opacity based on state
function blockLightEmission(v) {
  const id = v & ID_MASK;
  if (id === BID.redstone_torch) return (bmeta(v) & 8) ? 0 : 7;
  if (id === BID.redstone_lamp) return (bmeta(v) & 1) ? 15 : 0;
  if (id === BID.furnace || id === BID.smoker || id === BID.blast_furnace) return (bmeta(v) & 4) ? 13 : 0;
  if (BLOCKS[id].copperKind === 'bulb') return (bmeta(v) & 1) ? [15, 12, 8, 4][BLOCKS[id].copperStage] : 0;
  if (id === BID.sea_pickle) return (bmeta(v) & 32) ? 3 + 3 * (bmeta(v) & 3) : 0;
  if (id === BID.respawn_anchor) return [0, 3, 7, 11, 15][Math.min(4, bmeta(v) & 7)];
  if (id === BID.cave_vines || id === BID.cave_vines_plant) return (bmeta(v) & 1) ? 14 : 0;
  if (BLOCKS[id].candle) return (bmeta(v) & 4) ? 3 * ((bmeta(v) & 3) + 1) : 0; // 3 per lit candle
  if (BLOCKS[id].candleCake) return (bmeta(v) & 1) ? 3 : 0;
  return B_LIGHT[id];
}
function blockLightOpacity(v) {
  const id = v & ID_MASK;
  if (BLOCKS[id].slab) return (bmeta(v) === 2) ? 15 : 0;
  return B_LOPAC[id];
}

// Fire behaviour: [encouragement (catch chance), flammability (burn chance)] — vanilla FireBlock values
const FLAMMABLE = new Uint8Array(1024 * 2);
(function () {
  const set = (pred, e, f) => { for (const b of BLOCKS) if (pred(b)) { FLAMMABLE[b.id * 2] = e; FLAMMABLE[b.id * 2 + 1] = f; } };
  const wood = (b) => /^(oak|spruce|birch|jungle|acacia|dark_oak|cherry|mangrove|pale_oak|bamboo|bamboo_mosaic)_(planks|slab|stairs|fence|fence_gate|door|trapdoor|pressure_plate|button)$/.test(b.name);
  set(b => wood(b) && !/door|button|plate/.test(b.name), 5, 20);
  set(b => /_log$|_wood$|^bamboo_block$|^stripped_bamboo_block$/.test(b.name) && !/crimson|warped/.test(b.name), 5, 5);
  set(b => b.leaves, 30, 60);
  set(b => /_wool$/.test(b.name) || /_carpet$/.test(b.name), 30, 60);
  set(b => b.name === 'bookshelf', 30, 20);
  set(b => b.name === 'tnt', 15, 100);
  set(b => ['short_grass', 'fern', 'dead_bush', 'tall_grass', 'large_fern', 'sweet_berry_bush', 'bush', 'firefly_bush', 'cactus_flower', 'wildflowers', 'leaf_litter', 'short_dry_grass', 'tall_dry_grass'].includes(b.name) || b.flower || b.flowerTall, 60, 100);
  set(b => b.name === 'vine', 15, 100);
  set(b => b.name === 'target', 15, 20); set(b => b.shelf && b.shelf !== 'crimson' && b.shelf !== 'warped', 30, 20); set(b => b.cbook !== undefined, 30, 20);
  set(b => b.name === 'hay_block', 60, 20);
  set(b => b.name === 'coal_block', 5, 5);
})();
