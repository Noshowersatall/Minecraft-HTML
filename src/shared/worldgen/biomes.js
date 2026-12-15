// ===== Biomes =====
// Colors are approximations of the vanilla biome tints (hex RGB).
const BIOMES = [];
function BIOME(name, p) { const b = Object.assign({ id: BIOMES.length, name, temp: 0.8, rain: true, snow: false, grass: 0x91BD59, foliage: 0x77AB2F, water: 0x3F76E4, trees: 0, treeTypes: ['oak'], grassDensity: 0.1, flowers: 0.01 }, p); BIOMES.push(b); return b; }
const BIO = {
  ocean: BIOME('ocean', { grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 }),
  deep_ocean: BIOME('deep_ocean', { grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 }),
  frozen_ocean: BIOME('frozen_ocean', { temp: 0, snow: true, grass: 0x80B497, foliage: 0x60A17B, water: 0x3938C9, grassDensity: 0, flowers: 0 }),
  warm_ocean: BIOME('warm_ocean', { water: 0x43D5EE, grassDensity: 0, flowers: 0 }),
  river: BIOME('river', { grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0.05 }),
  frozen_river: BIOME('frozen_river', { temp: 0, snow: true, grass: 0x80B497, foliage: 0x60A17B, water: 0x3938C9 }),
  beach: BIOME('beach', { grassDensity: 0, flowers: 0 }),
  snowy_beach: BIOME('snowy_beach', { temp: 0.05, snow: true, grass: 0x83B593, foliage: 0x64A278, grassDensity: 0, flowers: 0 }),
  plains: BIOME('plains', { trees: 0.04, grassDensity: 0.25, flowers: 0.02 }),
  sunflower_plains: BIOME('sunflower_plains', { trees: 0.04, grassDensity: 0.3, flowers: 0.05 }),
  forest: BIOME('forest', { temp: 0.7, grass: 0x79C05A, foliage: 0x59AE30, trees: 9, treeTypes: ['oak', 'oak', 'oak', 'birch'], grassDensity: 0.08, flowers: 0.015 }),
  flower_forest: BIOME('flower_forest', { temp: 0.7, grass: 0x79C05A, foliage: 0x59AE30, trees: 5, treeTypes: ['oak', 'birch'], grassDensity: 0.05, flowers: 0.15 }),
  birch_forest: BIOME('birch_forest', { temp: 0.6, grass: 0x88BB67, foliage: 0x6BA941, trees: 9, treeTypes: ['birch'], grassDensity: 0.08, flowers: 0.015 }),
  dark_forest: BIOME('dark_forest', { temp: 0.7, grass: 0x507A32, foliage: 0x59AE30, trees: 14, treeTypes: ['dark_oak', 'dark_oak', 'dark_oak', 'oak', 'birch'], grassDensity: 0.05, flowers: 0.005 }),
  taiga: BIOME('taiga', { temp: 0.25, grass: 0x86B783, foliage: 0x68A464, trees: 9, treeTypes: ['spruce'], grassDensity: 0.1, flowers: 0.003 }),
  snowy_taiga: BIOME('snowy_taiga', { temp: -0.5, snow: true, grass: 0x80B497, foliage: 0x60A17B, water: 0x3D57D6, trees: 6, treeTypes: ['spruce'], grassDensity: 0.03, flowers: 0 }),
  snowy_plains: BIOME('snowy_plains', { temp: 0, snow: true, grass: 0x80B497, foliage: 0x60A17B, trees: 0.15, treeTypes: ['spruce'], grassDensity: 0.01, flowers: 0 }),
  desert: BIOME('desert', { temp: 2, rain: false, grass: 0xBFB755, foliage: 0xAEA42A, grassDensity: 0, flowers: 0 }),
  savanna: BIOME('savanna', { temp: 2, rain: false, grass: 0xBFB755, foliage: 0xAEA42A, trees: 0.8, treeTypes: ['acacia', 'acacia', 'oak'], grassDensity: 0.35, flowers: 0.002 }),
  jungle: BIOME('jungle', { temp: 0.95, grass: 0x59C93C, foliage: 0x30BB0B, trees: 20, treeTypes: ['jungle', 'jungle', 'jungle', 'big_jungle', 'oak'], grassDensity: 0.25, flowers: 0.005 }),
  swamp: BIOME('swamp', { grass: 0x6A7039, foliage: 0x6A7039, water: 0x617B64, trees: 2, treeTypes: ['swamp_oak'], grassDensity: 0.1, flowers: 0.005 }),
  windswept_hills: BIOME('windswept_hills', { temp: 0.2, grass: 0x8AB689, foliage: 0x6DA36B, trees: 0.6, treeTypes: ['spruce', 'oak'], grassDensity: 0.05, flowers: 0.002 }),
  stony_peaks: BIOME('stony_peaks', { temp: 1, grass: 0x9ABE4B, foliage: 0x82AC1E, grassDensity: 0, flowers: 0 }),
  snowy_slopes: BIOME('snowy_slopes', { temp: -0.3, snow: true, grass: 0x80B497, foliage: 0x60A17B, grassDensity: 0, flowers: 0 }),
  jagged_peaks: BIOME('jagged_peaks', { temp: -0.7, snow: true, grass: 0x80B497, foliage: 0x60A17B, grassDensity: 0, flowers: 0 }),
  meadow: BIOME('meadow', { temp: 0.5, grass: 0x83BB6D, foliage: 0x63A948, trees: 0.1, treeTypes: ['birch', 'oak'], grassDensity: 0.4, flowers: 0.08 }),
  nether_wastes: BIOME('nether_wastes', { temp: 2, rain: false, grassDensity: 0, flowers: 0 }),
};
