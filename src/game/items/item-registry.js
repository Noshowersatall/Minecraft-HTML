// ===== Items =====
const ITEMS = {};      // id -> def
const ITEM_ORDER = []; // creative order
function titleCase(id) {
  return id.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
const NAME_OVERRIDES = {
  tnt: 'TNT', short_grass: 'Short Grass', cooked_beef: 'Steak', beef: 'Raw Beef', porkchop: 'Raw Porkchop', chicken: 'Raw Chicken', mutton: 'Raw Mutton',
  cooked_porkchop: 'Cooked Porkchop', wheat_seeds: 'Wheat Seeds', redstone: 'Redstone Dust', red_bed: 'Red Bed', nether_quartz_ore: 'Nether Quartz Ore', quartz: 'Nether Quartz',
  lapis_lazuli: 'Lapis Lazuli', grass_block: 'Grass Block', snow: 'Snow', water_bucket: 'Water Bucket', lava_bucket: 'Lava Bucket', milk_bucket: 'Milk Bucket',
};
function I(id, p = {}) {
  const def = Object.assign({ id, name: NAME_OVERRIDES[id] || titleCase(id), maxStack: 64, tex: id }, p);
  ITEMS[id] = def; ITEM_ORDER.push(id); return def;
}
// block items
for (const b of BLOCKS) {
  if (!b.item || b.item !== b.name) continue;
  if (b.name === 'piston_head' || b.name === 'nether_portal') continue;
  const p = { block: b.name, blockTex: true };
  if (b.door || b.bed) { p.maxStack = b.bed ? 1 : 64; p.blockTex = false; }
  if (b.model === 'cross' || b.model === 'torch' || b.name === 'ladder' || b.name === 'lever' || b.name === 'repeater' || b.door || b.bed || b.pane || b.lantern || b.campfire || b.rail || b.hopper || b.id === BID.comparator) p.flat = true;
  if (b.rail || b.hopper || b.id === BID.comparator) p.blockTex = false;
  I(b.name, p);
}
for (const b of BLOCKS) if (b.door && ITEMS[b.name]) ITEMS[b.name].tex = b.name;
ITEMS.red_bed.tex = 'red_bed'; ITEMS.lantern.tex = 'lantern_item'; ITEMS.campfire.tex = 'campfire_item'; ITEMS.glass_pane.tex = 'glass'; ITEMS.iron_bars.tex = 'iron_bars';
for (const b of BLOCKS) if (b.pane || b.lantern || b.campfire) ITEMS[b.name].blockTex = false;
ITEMS.repeater.tex = 'repeater_item'; ITEMS.hopper.tex = 'hopper_item'; ITEMS.comparator.tex = 'comparator_item'; ITEMS.lever.tex = 'lever'; ITEMS.ladder.tex = 'ladder';
ITEMS.sugar_cane.tex = 'sugar_cane_item';
ITEMS.snow.name = 'Snow';
const SIMPLE_ITEMS = ['stick', 'coal', 'charcoal', 'raw_iron', 'raw_gold', 'raw_copper', 'iron_ingot', 'gold_ingot', 'copper_ingot', 'iron_nugget', 'gold_nugget', 'diamond', 'emerald', 'lapis_lazuli', 'quartz', 'flint',
  'wheat', 'bone', 'bone_meal', 'string', 'feather', 'gunpowder', 'leather', 'glowstone_dust', 'clay_ball', 'brick', 'paper', 'book', 'snowball', 'egg', 'rotten_flesh', 'arrow', 'slime_ball', 'melon_slice', 'sugar', 'prismarine_crystals'];
for (const s of SIMPLE_ITEMS) I(s, s === 'snowball' || s === 'egg' ? { maxStack: 16 } : {});
I('redstone', { places: 'redstone_wire' });
for (const c of COLORS) I(c + '_dye');
I('wheat_seeds', { places: 'wheat', plantOn: 'farmland' });
// food: [hunger, saturation]
const FOODS = {
  apple: [4, 2.4], bread: [5, 6], carrot: [3, 3.6], potato: [1, 0.6], baked_potato: [5, 6], porkchop: [3, 1.8], cooked_porkchop: [8, 12.8],
  beef: [3, 1.8], cooked_beef: [8, 12.8], chicken: [2, 1.2], cooked_chicken: [6, 7.2], mutton: [2, 1.2], cooked_mutton: [6, 9.6], rotten_flesh: [4, 0.8],
  golden_apple: [4, 9.6], melon_slice: [2, 1.2], spider_eye: [2, 3.2],
};
for (const f in FOODS) {
  const p = { food: { hunger: FOODS[f][0], sat: FOODS[f][1] } };
  if (f === 'carrot') { p.places = 'carrots'; p.plantOn = 'farmland'; }
  if (f === 'potato') { p.places = 'potatoes'; p.plantOn = 'farmland'; }
  if (f === 'chicken') p.food.effects = [{ id: 'hunger', dur: 600, amp: 0, chance: 0.3 }];
  if (f === 'spider_eye') p.food.effects = [{ id: 'poison', dur: 100, amp: 0, chance: 1 }];
  if (f === 'rotten_flesh') p.food.effects = [{ id: 'hunger', dur: 600, amp: 0, chance: 0.8 }];
  if (f === 'golden_apple') p.food.effects = [{ id: 'regeneration', dur: 100, amp: 1, chance: 1 }, { id: 'absorption', dur: 2400, amp: 0, chance: 1 }], p.food.always = true;
  if (ITEMS[f]) Object.assign(ITEMS[f], p); else I(f, p);
}
ITEMS.melon_slice.food = { hunger: 2, sat: 1.2 };
// Tools. Java values: mining speed, durability, attack damage (total incl. base 1), attack speed
const TIERS = {
  wooden: { lvl: 1, speed: 2, dur: 59, mat: 'planks' }, stone: { lvl: 2, speed: 4, dur: 131, mat: 'stone_tool' }, copper: { lvl: 2, speed: 5, dur: 190, mat: 'copper_ingot' }, iron: { lvl: 3, speed: 6, dur: 250, mat: 'iron_ingot' },
  golden: { lvl: 1, speed: 12, dur: 32, mat: 'gold_ingot' }, diamond: { lvl: 4, speed: 8, dur: 1561, mat: 'diamond' }, netherite: { lvl: 5, speed: 9, dur: 2031, mat: null },
};
const TOOL_STATS = {
  sword: { copper: [5, 1.6], wooden: [4, 1.6], stone: [5, 1.6], iron: [6, 1.6], golden: [4, 1.6], diamond: [7, 1.6], netherite: [8, 1.6] },
  axe: { copper: [9, 0.8], wooden: [7, 0.8], stone: [9, 0.8], iron: [9, 0.9], golden: [7, 1.0], diamond: [9, 1.0], netherite: [10, 1.0] },
  pickaxe: { copper: [3, 1.2], wooden: [2, 1.2], stone: [3, 1.2], iron: [4, 1.2], golden: [2, 1.2], diamond: [5, 1.2], netherite: [6, 1.2] },
  shovel: { copper: [3.5, 1], wooden: [2.5, 1], stone: [3.5, 1], iron: [4.5, 1], golden: [2.5, 1], diamond: [5.5, 1], netherite: [6.5, 1] },
  hoe: { copper: [1, 2], wooden: [1, 1], stone: [1, 2], iron: [1, 3], golden: [1, 1], diamond: [1, 4], netherite: [1, 4] },
};
for (const tier in TIERS) for (const type of ['sword', 'pickaxe', 'axe', 'shovel', 'hoe']) {
  const [dmg, as] = TOOL_STATS[type][tier];
  I(tier + '_' + type, { maxStack: 1, tool: { type, tier, lvl: TIERS[tier].lvl, speed: TIERS[tier].speed }, durability: TIERS[tier].dur, attack: dmg, attackSpeed: as });
}
I('shears', { maxStack: 1, durability: 238, tool: { type: 'shears', lvl: 0, speed: 1 } });
I('flint_and_steel', { maxStack: 1, durability: 64 });
I('bow', { maxStack: 1, durability: 384 });
I('bucket', { maxStack: 16 }); I('water_bucket', { maxStack: 1, places: 'water' }); I('lava_bucket', { maxStack: 1, places: 'lava' }); I('milk_bucket', { maxStack: 1 });
// Armor: points [helmet, chest, legs, boots], toughness, durability multiplier
const ARMOR_MATS = { leather: [[1, 3, 2, 1], 0, 5], copper: [[2, 4, 3, 1], 0, 11], chainmail: [[2, 5, 4, 1], 0, 15], iron: [[2, 6, 5, 2], 0, 15], golden: [[2, 5, 3, 1], 0, 7], diamond: [[3, 8, 6, 3], 2, 33], netherite: [[3, 8, 6, 3], 3, 37] };
const ARMOR_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'], ARMOR_BASE_DUR = [11, 16, 15, 13];
for (const m in ARMOR_MATS) for (let i = 0; i < 4; i++) {
  I(m + '_' + ARMOR_SLOTS[i], { maxStack: 1, armor: { slot: i, points: ARMOR_MATS[m][0][i], toughness: ARMOR_MATS[m][1] }, durability: ARMOR_BASE_DUR[i] * ARMOR_MATS[m][2] });
}
// spawn eggs (creative)
I('ender_pearl', { maxStack: 16, throwable: 'ender_pearl' }); I('enchanted_book', { maxStack: 1 }); I('minecart', { maxStack: 1 });
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) I(w + '_boat', { maxStack: 1, boat: w }); I('glass_bottle'); ITEMS.snowball.throwable = 'snowball'; ITEMS.egg.throwable = 'egg';
for (const m of ['pig', 'cow', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'slime', 'witch', 'drowned']) I(m + '_spawn_egg', { spawnEgg: m, tex: 'spawn_egg' });

// Fuel burn times in ticks (Java)
const FUEL = { coal: 1600, charcoal: 1600, coal_block: 16000, lava_bucket: 20000, stick: 100, bow: 300, crafting_table: 300, chest: 300, bookshelf: 300, ladder: 300, oak_door: 200, oak_trapdoor: 300, oak_fence: 300, oak_slab: 150, oak_stairs: 300, dead_bush: 100, white_wool: 100, oak_button: 100, wheat: 0 };
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) { FUEL[w + '_planks'] = 300; FUEL[w + '_log'] = 300; FUEL[w + '_sapling'] = 100; FUEL[w + '_slab'] = 150; FUEL[w + '_stairs'] = 300; FUEL[w + '_fence'] = 300; FUEL[w + '_fence_gate'] = 300; FUEL[w + '_door'] = 200; FUEL[w + '_trapdoor'] = 300; FUEL[w + '_button'] = 100; FUEL[w + '_pressure_plate'] = 300; FUEL[w + '_boat'] = 1200; }
for (const c of COLORS) FUEL[c + '_carpet'] = 67;
for (const t of ['sword', 'pickaxe', 'axe', 'shovel', 'hoe']) FUEL['wooden_' + t] = 200;
for (const c of COLORS) FUEL[c + '_wool'] = 100;
// Smelting: input -> [output, xp]
const SMELT = {
  raw_iron: ['iron_ingot', 0.7], iron_ore: ['iron_ingot', 0.7], deepslate_iron_ore: ['iron_ingot', 0.7], raw_gold: ['gold_ingot', 1], gold_ore: ['gold_ingot', 1], deepslate_gold_ore: ['gold_ingot', 1],
  raw_copper: ['copper_ingot', 0.7], copper_ore: ['copper_ingot', 0.7], sand: ['glass', 0.1], red_sand: ['glass', 0.1], cobblestone: ['stone', 0.1], stone: ['smooth_stone', 0.1], cobbled_deepslate: ['deepslate', 0.1],
  beef: ['cooked_beef', 0.35], porkchop: ['cooked_porkchop', 0.35], chicken: ['cooked_chicken', 0.35], mutton: ['cooked_mutton', 0.35], potato: ['baked_potato', 0.35],
  clay_ball: ['brick', 0.3], coal_ore: ['coal', 0.1], deepslate_coal_ore: ['coal', 0.1], diamond_ore: ['diamond', 1], deepslate_diamond_ore: ['diamond', 1], emerald_ore: ['emerald', 1],
  lapis_ore: ['lapis_lazuli', 0.2], redstone_ore: ['redstone', 0.7], nether_quartz_ore: ['quartz', 0.2], cactus: ['green_dye', 1], wet_sponge: null,
};
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) SMELT[w + '_log'] = ['charcoal', 0.15];
delete SMELT.wet_sponge;
SMELT.cactus = ['green_dye', 1]; SMELT.clay = ['terracotta', 0.35]; SMELT.stone_bricks = ['cracked_stone_bricks', 0.1]; SMELT.sandstone = ['smooth_sandstone', 0.1]; SMELT.deepslate_bricks = ['cracked_deepslate_bricks', 0.1];

// ===== Recipes =====
const TAGS = {
  planks: ['oak_planks', 'spruce_planks', 'birch_planks', 'jungle_planks', 'acacia_planks', 'dark_oak_planks'],
  stone_tool: ['cobblestone', 'cobbled_deepslate'],
  coals: ['coal', 'charcoal'],
  wool: COLORS.map(c => c + '_wool'),
  logs: ['oak_log', 'spruce_log', 'birch_log', 'jungle_log', 'acacia_log', 'dark_oak_log'],
};
const RECIPES = [];
function shaped(out, n, pattern, key) { RECIPES.push({ type: 'shaped', out, n, pattern, key }); }
function shapeless(out, n, ings) { RECIPES.push({ type: 'shapeless', out, n, ings }); }
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) shapeless(w + '_planks', 4, [w + '_log']);
shaped('stick', 4, ['P', 'P'], { P: '#planks' });
shaped('crafting_table', 1, ['PP', 'PP'], { P: '#planks' });
shaped('furnace', 1, ['CCC', 'C C', 'CCC'], { C: '#stone_tool' });
shaped('chest', 1, ['PPP', 'P P', 'PPP'], { P: '#planks' });
shaped('torch', 4, ['C', 'S'], { C: '#coals', S: 'stick' });
for (const tier of ['wooden', 'stone', 'copper', 'iron', 'golden', 'diamond']) {
  const M = tier === 'wooden' ? '#planks' : tier === 'stone' ? '#stone_tool' : TIERS[tier].mat;
  shaped(tier + '_pickaxe', 1, ['MMM', ' S ', ' S '], { M, S: 'stick' });
  shaped(tier + '_axe', 1, ['MM', 'MS', ' S'], { M, S: 'stick' });
  shaped(tier + '_shovel', 1, ['M', 'S', 'S'], { M, S: 'stick' });
  shaped(tier + '_hoe', 1, ['MM', ' S', ' S'], { M, S: 'stick' });
  shaped(tier + '_sword', 1, ['M', 'M', 'S'], { M, S: 'stick' });
}
for (const [m, mat] of [['leather', 'leather'], ['copper', 'copper_ingot'], ['iron', 'iron_ingot'], ['golden', 'gold_ingot'], ['diamond', 'diamond']]) {
  shaped(m + '_helmet', 1, ['MMM', 'M M'], { M: mat });
  shaped(m + '_chestplate', 1, ['M M', 'MMM', 'MMM'], { M: mat });
  shaped(m + '_leggings', 1, ['MMM', 'M M', 'M M'], { M: mat });
  shaped(m + '_boots', 1, ['M M', 'M M'], { M: mat });
}
shaped('bread', 1, ['WWW'], { W: 'wheat' });
for (const [blk, it] of [['iron_block', 'iron_ingot'], ['gold_block', 'gold_ingot'], ['diamond_block', 'diamond'], ['emerald_block', 'emerald'], ['coal_block', 'coal'], ['lapis_block', 'lapis_lazuli'], ['redstone_block', 'redstone'], ['copper_block', 'copper_ingot'], ['hay_block', 'wheat']]) {
  shaped(blk, 1, ['MMM', 'MMM', 'MMM'], { M: it }); shapeless(it, 9, [blk]);
}
shaped('iron_ingot', 1, ['NNN', 'NNN', 'NNN'], { N: 'iron_nugget' }); shapeless('iron_nugget', 9, ['iron_ingot']);
shaped('gold_ingot', 1, ['NNN', 'NNN', 'NNN'], { N: 'gold_nugget' }); shapeless('gold_nugget', 9, ['gold_ingot']);
shaped('bucket', 1, ['I I', ' I '], { I: 'iron_ingot' });
shapeless('flint_and_steel', 1, ['iron_ingot', 'flint']);
shaped('shears', 1, [' I', 'I '], { I: 'iron_ingot' });
shaped('bow', 1, [' SX', 'S X', ' SX'], { S: 'stick', X: 'string' });
shaped('arrow', 4, ['F', 'S', 'E'], { F: 'flint', S: 'stick', E: 'feather' });
shaped('ladder', 3, ['S S', 'SSS', 'S S'], { S: 'stick' });
shaped('oak_door', 3, ['PP', 'PP', 'PP'], { P: 'oak_planks' });
shaped('oak_trapdoor', 2, ['PPP', 'PPP'], { P: 'oak_planks' });
shaped('oak_fence', 3, ['PSP', 'PSP'], { P: 'oak_planks', S: 'stick' });
for (const [slab, m] of [['oak_slab', 'oak_planks'], ['cobblestone_slab', 'cobblestone'], ['smooth_stone_slab', 'smooth_stone'], ['stone_brick_slab', 'stone_bricks']]) shaped(slab, 6, ['MMM'], { M: m });
for (const [st, m] of [['oak_stairs', 'oak_planks'], ['cobblestone_stairs', 'cobblestone'], ['stone_brick_stairs', 'stone_bricks']]) shaped(st, 4, ['M  ', 'MM ', 'MMM'], { M: m });
shaped('stone_bricks', 4, ['SS', 'SS'], { S: 'stone' });
shaped('bricks', 1, ['BB', 'BB'], { B: 'brick' });
shaped('sandstone', 1, ['SS', 'SS'], { S: 'sand' });
shaped('glowstone', 1, ['GG', 'GG'], { G: 'glowstone_dust' });
shaped('snow_block', 1, ['SS', 'SS'], { S: 'snowball' });
shaped('snow', 6, ['SSS'], { S: 'snow_block' });
shaped('clay', 1, ['CC', 'CC'], { C: 'clay_ball' });
shaped('white_wool', 1, ['SS', 'SS'], { S: 'string' });
shaped('tnt', 1, ['GSG', 'SGS', 'GSG'], { G: 'gunpowder', S: 'sand' });
shaped('bookshelf', 1, ['PPP', 'BBB', 'PPP'], { P: '#planks', B: 'book' });
shapeless('book', 1, ['paper', 'paper', 'paper', 'leather']);
shaped('paper', 3, ['SSS'], { S: 'sugar_cane' });
shapeless('sugar', 1, ['sugar_cane']);
shaped('red_bed', 1, ['WWW', 'PPP'], { W: '#wool', P: '#planks' });
shaped('redstone_torch', 1, ['R', 'S'], { R: 'redstone', S: 'stick' });
shaped('lever', 1, ['S', 'C'], { S: 'stick', C: 'cobblestone' });
shapeless('stone_button', 1, ['stone']);
shapeless('oak_button', 1, ['oak_planks']);
shaped('stone_pressure_plate', 1, ['SS'], { S: 'stone' });
shaped('redstone_lamp', 1, [' R ', 'RGR', ' R '], { R: 'redstone', G: 'glowstone' });
shaped('repeater', 1, ['TRT', 'SSS'], { T: 'redstone_torch', R: 'redstone', S: 'stone' });
shaped('piston', 1, ['PPP', 'CIC', 'CRC'], { P: '#planks', C: 'cobblestone', I: 'iron_ingot', R: 'redstone' });
shapeless('sticky_piston', 1, ['slime_ball', 'piston']);
shapeless('bone_meal', 3, ['bone']);
shaped('golden_apple', 1, ['GGG', 'GAG', 'GGG'], { G: 'gold_ingot', A: 'apple' });
shaped('melon', 1, ['MMM', 'MMM', 'MMM'], { M: 'melon_slice' });

// ---- Round 2d recipes ----
shaped('enchanting_table', 1, [' B ', 'DOD', 'OOO'], { B: 'book', D: 'diamond', O: 'obsidian' });
shaped('anvil', 1, ['BBB', ' I ', 'III'], { B: 'iron_block', I: 'iron_ingot' });
// ---- Round 2c recipes ----
shaped('hopper', 1, ['I I', 'ICI', ' I '], { I: 'iron_ingot', C: 'chest' });
shaped('dropper', 1, ['CCC', 'C C', 'CRC'], { C: 'cobblestone', R: 'redstone' });
shaped('dispenser', 1, ['CCC', 'CBC', 'CRC'], { C: 'cobblestone', B: 'bow', R: 'redstone' });
shaped('observer', 1, ['CCC', 'RRQ', 'CCC'], { C: 'cobblestone', R: 'redstone', Q: 'quartz' });
shaped('comparator', 1, [' T ', 'TQT', 'SSS'], { T: 'redstone_torch', Q: 'quartz', S: 'stone' });
shaped('rail', 16, ['I I', 'ISI', 'I I'], { I: 'iron_ingot', S: 'stick' });
shaped('powered_rail', 6, ['G G', 'GSG', 'GRG'], { G: 'gold_ingot', S: 'stick', R: 'redstone' });
shaped('detector_rail', 6, ['I I', 'IPI', 'IRI'], { I: 'iron_ingot', P: 'stone_pressure_plate', R: 'redstone' });
shaped('minecart', 1, ['I I', 'III'], { I: 'iron_ingot' });
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) shaped(w + '_boat', 1, ['P P', 'PPP'], { P: w + '_planks' });
// ---- Round 2 recipes ----
TAGS.wooden_doors = []; 
for (const w of ['spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) {
  const P = w + '_planks';
  shaped(w + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: P }); shaped(w + '_slab', 6, ['MMM'], { M: P });
  shaped(w + '_fence', 3, ['PSP', 'PSP'], { P, S: 'stick' }); shaped(w + '_door', 3, ['PP', 'PP', 'PP'], { P }); shaped(w + '_trapdoor', 2, ['PPP', 'PPP'], { P });
  shapeless(w + '_button', 1, [P]);
}
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']) { shaped(w + '_fence_gate', 1, ['SPS', 'SPS'], { P: w + '_planks', S: 'stick' }); shaped(w + '_pressure_plate', 1, ['PP'], { P: w + '_planks' }); }
shaped('iron_door', 3, ['II', 'II', 'II'], { I: 'iron_ingot' }); shaped('iron_trapdoor', 1, ['II', 'II'], { I: 'iron_ingot' });
for (const [n, m] of [['stone', 'stone'], ['brick', 'bricks'], ['sandstone', 'sandstone'], ['mossy_cobblestone', 'mossy_cobblestone'], ['granite', 'granite'], ['diorite', 'diorite'], ['andesite', 'andesite'], ['polished_granite', 'polished_granite'], ['polished_diorite', 'polished_diorite'], ['polished_andesite', 'polished_andesite'], ['mossy_stone_brick', 'mossy_stone_bricks'], ['cobbled_deepslate', 'cobbled_deepslate'], ['deepslate_brick', 'deepslate_bricks'], ['deepslate_tile', 'deepslate_tiles']]) {
  shaped(n + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: m }); shaped(n + '_slab', 6, ['MMM'], { M: m });
}
for (const [n, m] of [['cobblestone_wall', 'cobblestone'], ['mossy_cobblestone_wall', 'mossy_cobblestone'], ['stone_brick_wall', 'stone_bricks'], ['brick_wall', 'bricks'], ['sandstone_wall', 'sandstone'], ['cobbled_deepslate_wall', 'cobbled_deepslate']]) shaped(n, 6, ['MMM', 'MMM'], { M: m });
for (const [n, m] of [['polished_granite', 'granite'], ['polished_diorite', 'diorite'], ['polished_andesite', 'andesite'], ['polished_deepslate', 'cobbled_deepslate'], ['deepslate_bricks', 'polished_deepslate'], ['deepslate_tiles', 'deepslate_bricks'], ['cut_sandstone', 'sandstone']]) shaped(n, 4, ['MM', 'MM'], { M: m });
shaped('chiseled_stone_bricks', 1, ['M', 'M'], { M: 'stone_brick_slab' }); shaped('chiseled_sandstone', 1, ['M', 'M'], { M: 'sandstone_slab' }); shaped('chiseled_deepslate', 1, ['M', 'M'], { M: 'cobbled_deepslate_slab' });
shaped('granite', 1, ['DQ'], { D: 'diorite', Q: 'quartz' }); shapeless('andesite', 2, ['diorite', 'cobblestone']); shaped('diorite', 2, ['CQ', 'QC'], { C: 'cobblestone', Q: 'quartz' });
shaped('glass_pane', 16, ['GGG', 'GGG'], { G: 'glass' }); shaped('iron_bars', 16, ['III', 'III'], { I: 'iron_ingot' });
shaped('lantern', 1, ['NNN', 'NTN', 'NNN'], { N: 'iron_nugget', T: 'torch' });
shaped('campfire', 1, [' S ', 'SCS', 'LLL'], { S: 'stick', C: '#coals', L: '#logs' });
shapeless('jack_o_lantern', 1, ['carved_pumpkin', 'torch']);
// dyes
shapeless('white_dye', 1, ['bone_meal']); shapeless('yellow_dye', 1, ['dandelion']); shapeless('red_dye', 1, ['poppy']); shapeless('blue_dye', 1, ['cornflower']); shapeless('blue_dye', 1, ['lapis_lazuli']);
shapeless('light_blue_dye', 1, ['blue_orchid']); shapeless('magenta_dye', 1, ['allium']); shapeless('light_gray_dye', 1, ['azure_bluet']); shapeless('light_gray_dye', 1, ['oxeye_daisy']);
shapeless('orange_dye', 2, ['red_dye', 'yellow_dye']); shapeless('light_blue_dye', 2, ['blue_dye', 'white_dye']); shapeless('pink_dye', 2, ['red_dye', 'white_dye']); shapeless('gray_dye', 2, ['black_dye', 'white_dye']);
shapeless('light_gray_dye', 2, ['gray_dye', 'white_dye']); shapeless('light_gray_dye', 3, ['black_dye', 'white_dye', 'white_dye']); shapeless('cyan_dye', 2, ['blue_dye', 'green_dye']); shapeless('purple_dye', 2, ['red_dye', 'blue_dye']);
shapeless('magenta_dye', 2, ['purple_dye', 'pink_dye']); shapeless('lime_dye', 2, ['green_dye', 'white_dye']);
TAGS.dyes = COLORS.map(c => c + '_dye');
for (const c of COLORS) {
  shapeless(c + '_wool', 1, [c + '_dye', '#wool']);
  shaped(c + '_stained_glass', 8, ['GGG', 'GDG', 'GGG'], { G: 'glass', D: c + '_dye' });
  shaped(c + '_terracotta', 8, ['TTT', 'TDT', 'TTT'], { T: 'terracotta', D: c + '_dye' });
  shapeless(c + '_concrete_powder', 8, [c + '_dye', 'sand', 'sand', 'sand', 'sand', 'gravel', 'gravel', 'gravel', 'gravel']);
  shaped(c + '_carpet', 3, ['WW'], { W: c + '_wool' });
}
function ingMatches(spec, itemId) {
  if (!spec) return !itemId;
  if (!itemId) return false;
  if (spec[0] === '#') return TAGS[spec.slice(1)].includes(itemId);
  return spec === itemId;
}
// grid: array of item ids or null, w x h (2 or 3)
function matchRecipe(grid, w) {
  // trim
  let minx = w, miny = w, maxx = -1, maxy = -1;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  if (maxx < 0) return null;
  const gw = maxx - minx + 1, gh = maxy - miny + 1;
  const items = [];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) items.push(grid[y * w + x]);
  for (const r of RECIPES) {
    if (r.type === 'shaped') {
      const rh = r.pattern.length, rw = Math.max(...r.pattern.map(s => s.length));
      if (rw !== gw || rh !== gh) continue;
      for (const mirror of [false, true]) {
        let ok = true;
        for (let y = 0; y < rh && ok; y++) for (let x = 0; x < rw && ok; x++) {
          const ch = (r.pattern[y][mirror ? rw - 1 - x : x] || ' ');
          const spec = ch === ' ' ? null : r.key[ch];
          if (!ingMatches(spec, grid[(y + miny) * w + x + minx])) ok = false;
        }
        if (ok) return { out: r.out, n: r.n, recipe: r };
      }
    } else {
      if (r.ings.length !== items.length) continue;
      const left = items.slice(); let ok = true;
      for (const ing of r.ings) { const i = left.findIndex(it => ingMatches(ing, it)); if (i < 0) { ok = false; break; } left.splice(i, 1); }
      if (ok) return { out: r.out, n: r.n, recipe: r };
    }
  }
  return null;
}
// remove recipes whose output item doesn't exist (safety)
for (let i = RECIPES.length - 1; i >= 0; i--) if (!ITEMS[RECIPES[i].out]) RECIPES.splice(i, 1);
for (const k in SMELT) if (!ITEMS[k] || !ITEMS[SMELT[k][0]]) delete SMELT[k];

function itemMaxStack(id) { const d = ITEMS[id]; return d ? d.maxStack : 64; }
function makeStack(id, count = 1, extra) { const s = { id, count }; const d = ITEMS[id]; if (d && d.durability) s.damage = 0; if (extra) Object.assign(s, extra); return s; }
function sameItem(a, b) { return a && b && a.id === b.id && (a.damage || 0) === (b.damage || 0) && !ITEMS[a.id].durability && (a.name || '') === (b.name || '') && JSON.stringify(a.ench || a.stored || null) === JSON.stringify(b.ench || b.stored || null); }
