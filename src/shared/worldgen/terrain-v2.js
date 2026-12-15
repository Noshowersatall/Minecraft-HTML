// ===== World generation, generator version 2 =====
// An original, deterministic approximation of the Minecraft Java 1.18+ (1.21.11) overworld pipeline:
//  - five climate noises (continentalness, erosion, weirdness -> peaks & valleys, temperature, humidity), domain-warped
//  - terrain height/amplitude from climate splines and a 3D density field interpolated over 4x8x4 cells (vanilla cell size)
//  - biome choice following the structure of vanilla OverworldBiomeBuilder (slices by weirdness, erosion and continentalness)
//  - surface rules, noise caves (cheese / spaghetti / noodle) plus legacy-style cave and canyon carvers, aquifers
//  - ore features (vanilla counts, sizes and height distributions), large copper/iron ore veins, underwater disks
//  - biome trees and vegetation, mineshafts, villages, ruined portals and monster rooms
// Every block is a pure function of (seed, position): features that cross chunk borders are re-derived from their
// origin in each chunk they touch, so chunks generate identically in any order. Java seeds are NOT reproduced.
const GEN_VERSION = 2;

// ---------- fast improved-Perlin noise (inlined gradients) ----------
const _G3X = new Float64Array([1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, 0, -1, 0]);
const _G3Y = new Float64Array([1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1]);
const _G3Z = new Float64Array([0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 1, 0, -1]);
const _G2X = new Float64Array([1, -1, 1, -1, 1.4142, -1.4142, 0, 0]);
const _G2Z = new Float64Array([1, 1, -1, -1, 0, 0, 1.4142, -1.4142]);
class FastPerlin {
  constructor(seed) {
    const r = RNG(seed); const p = new Uint8Array(512);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    this.p = p; this.ox = r() * 256; this.oy = r() * 256; this.oz = r() * 256;
  }
  n3(x, y, z) {
    x += this.ox; y += this.oy; z += this.oz;
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const p = this.p;
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const x1 = x - 1, y1 = y - 1, z1 = z - 1;
    let h = p[AA] & 15; const n000 = _G3X[h] * x + _G3Y[h] * y + _G3Z[h] * z;
    h = p[BA] & 15; const n100 = _G3X[h] * x1 + _G3Y[h] * y + _G3Z[h] * z;
    h = p[AB] & 15; const n010 = _G3X[h] * x + _G3Y[h] * y1 + _G3Z[h] * z;
    h = p[BB] & 15; const n110 = _G3X[h] * x1 + _G3Y[h] * y1 + _G3Z[h] * z;
    h = p[AA + 1] & 15; const n001 = _G3X[h] * x + _G3Y[h] * y + _G3Z[h] * z1;
    h = p[BA + 1] & 15; const n101 = _G3X[h] * x1 + _G3Y[h] * y + _G3Z[h] * z1;
    h = p[AB + 1] & 15; const n011 = _G3X[h] * x + _G3Y[h] * y1 + _G3Z[h] * z1;
    h = p[BB + 1] & 15; const n111 = _G3X[h] * x1 + _G3Y[h] * y1 + _G3Z[h] * z1;
    const a0 = n000 + u * (n100 - n000), a1 = n010 + u * (n110 - n010), a2 = n001 + u * (n101 - n001), a3 = n011 + u * (n111 - n011);
    const b0 = a0 + v * (a1 - a0), b1 = a2 + v * (a3 - a2);
    return b0 + w * (b1 - b0);
  }
  n2(x, z) {
    x += this.ox; z += this.oz;
    const fx = Math.floor(x), fz = Math.floor(z);
    const X = fx & 255, Z = fz & 255;
    x -= fx; z -= fz;
    const u = x * x * x * (x * (x * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const p = this.p; const x1 = x - 1, z1 = z - 1;
    let h = p[p[X] + Z] & 7; const n00 = _G2X[h] * x + _G2Z[h] * z;
    h = p[p[X + 1] + Z] & 7; const n10 = _G2X[h] * x1 + _G2Z[h] * z;
    h = p[p[X] + Z + 1] & 7; const n01 = _G2X[h] * x + _G2Z[h] * z1;
    h = p[p[X + 1] + Z + 1] & 7; const n11 = _G2X[h] * x1 + _G2Z[h] * z1;
    const a = n00 + u * (n10 - n00), b = n01 + u * (n11 - n01);
    return a + w * (b - a);
  }
}
// allocation-light PRNG (same mulberry32 sequence as RNG(), without per-instance closures) for hot feature loops
class Rand {
  constructor(seed) { this.s = seed >>> 0; }
  next() { this.s = (this.s + 0x6D2B79F5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
}
// octave sum, normalised so the result has a standard deviation of roughly 0.4 (vanilla climate parameters span about -1..1)
class FastOct {
  constructor(seed, octaves, persistence = 0.5) {
    this.L = []; this.A = []; let a = 1, sq = 0;
    for (let i = 0; i < octaves; i++) { this.L.push(new FastPerlin(hash32(seed, i, 0x0c7a, 31))); this.A.push(a); sq += a * a; a *= persistence; }
    this.k = 1.6 / Math.sqrt(sq); this.n = octaves;
  }
  n2(x, z) { let s = 0, f = 1; for (let i = 0; i < this.n; i++) { s += this.L[i].n2(x * f, z * f) * this.A[i]; f *= 2; } return s * this.k; }
  n3(x, y, z) { let s = 0, f = 1; for (let i = 0; i < this.n; i++) { s += this.L[i].n3(x * f, y * f, z * f) * this.A[i]; f *= 2; } return s * this.k; }
}
// octaves with explicit amplitudes from the lowest frequency up (like vanilla NormalNoise parameters), same normalisation
class AmpOct extends FastOct {
  constructor(seed, amps) { super(seed, amps.length); this.A = amps.map((a, i) => a * Math.pow(0.5, i)); let sq = 0; for (const a of this.A) sq += a * a; this.k = 1.6 / Math.sqrt(sq); }
}

// ---------- additional biomes (appended so the ids of existing biomes never change) ----------
(function addBiomes2() {
  const add = (name, p) => { if (!BIO[name]) BIO[name] = BIOME(name, p); };
  const SNOWG = { grass: 0x80B497, foliage: 0x60A17B };
  add('cold_ocean', { temp: 0.5, water: 0x3D57D6, grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 });
  add('lukewarm_ocean', { temp: 0.5, water: 0x45ADF2, grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 });
  add('deep_cold_ocean', { temp: 0.5, water: 0x3D57D6, grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 });
  add('deep_lukewarm_ocean', { temp: 0.5, water: 0x45ADF2, grass: 0x8EB971, foliage: 0x71A74D, grassDensity: 0, flowers: 0 });
  add('deep_frozen_ocean', Object.assign({ temp: 0.5, snow: true, water: 0x3938C9, grassDensity: 0, flowers: 0 }, SNOWG));
  add('stony_shore', { temp: 0.2, grass: 0x8AB689, foliage: 0x6DA36B, grassDensity: 0, flowers: 0 });
  add('old_growth_spruce_taiga', { temp: 0.25, grass: 0x86B87F, foliage: 0x68A55F, trees: 10, treeTypes: ['spruce'] });
  add('old_growth_pine_taiga', { temp: 0.3, grass: 0x86B87F, foliage: 0x68A55F, trees: 10, treeTypes: ['spruce'] });
  add('old_growth_birch_forest', { temp: 0.6, grass: 0x88BB67, foliage: 0x6BA941, trees: 10, treeTypes: ['birch'] });
  add('sparse_jungle', { temp: 0.95, grass: 0x64C73F, foliage: 0x3EB80F, trees: 2, treeTypes: ['jungle'] });
  add('savanna_plateau', { temp: 2, rain: false, grass: 0xBFB755, foliage: 0xAEA42A, trees: 1, treeTypes: ['acacia'] });
  add('windswept_savanna', { temp: 2, rain: false, grass: 0xBFB755, foliage: 0xAEA42A, trees: 2, treeTypes: ['acacia'] });
  add('windswept_forest', { temp: 0.2, grass: 0x8AB689, foliage: 0x6DA36B, trees: 3, treeTypes: ['spruce', 'oak'] });
  add('windswept_gravelly_hills', { temp: 0.2, grass: 0x8AB689, foliage: 0x6DA36B, trees: 0.1, treeTypes: ['spruce', 'oak'] });
  add('grove', Object.assign({ temp: -0.2, snow: true, trees: 10, treeTypes: ['spruce'] }, SNOWG));
  add('frozen_peaks', Object.assign({ temp: -0.7, snow: true, grassDensity: 0, flowers: 0 }, SNOWG));
  add('ice_spikes', Object.assign({ temp: 0, snow: true, grassDensity: 0, flowers: 0 }, SNOWG));
  add('badlands', { temp: 2, rain: false, grass: 0x90814D, foliage: 0x9E814D, water: 0x3F76E4, grassDensity: 0, flowers: 0 });
  add('wooded_badlands', { temp: 2, rain: false, grass: 0x90814D, foliage: 0x9E814D, trees: 5, treeTypes: ['oak'], grassDensity: 0.05, flowers: 0 });
  add('eroded_badlands', { temp: 2, rain: false, grass: 0x90814D, foliage: 0x9E814D, grassDensity: 0, flowers: 0 });
  // vanilla temperatures for the biomes that already existed (used for snow, ice and rain)
  const T = { ocean: 0.5, deep_ocean: 0.5, frozen_ocean: 0, warm_ocean: 0.5, river: 0.5, frozen_river: 0, beach: 0.8, snowy_beach: 0.05, plains: 0.8, sunflower_plains: 0.8, forest: 0.7, flower_forest: 0.7, birch_forest: 0.6, dark_forest: 0.7, taiga: 0.25, snowy_taiga: -0.5, snowy_plains: 0, desert: 2, savanna: 2, jungle: 0.95, swamp: 0.8, windswept_hills: 0.2, stony_peaks: 1, snowy_slopes: -0.3, jagged_peaks: -0.7, meadow: 0.5 };
  for (const k in T) if (BIO[k]) BIO[k].vtemp = T[k];
  for (const b of BIOMES) if (b.vtemp === undefined) b.vtemp = b.temp;
})();

// ---------- generation tables ----------
// trees per chunk (vanilla placed-feature counts) and weighted tree kinds
const TREES2 = {
  plains: [0.05, [['fancy_oak', 1], ['oak', 2]]], sunflower_plains: [0.05, [['fancy_oak', 1], ['oak', 2]]],
  forest: [10.1, [['birch', 2], ['fancy_oak', 1], ['oak', 7]]], flower_forest: [6.1, [['birch', 2], ['fancy_oak', 1], ['oak', 7]]],
  birch_forest: [10.1, [['birch', 1]]], old_growth_birch_forest: [10.1, [['tall_birch', 1]]],
  dark_forest: [16, [['dark_oak', 13], ['birch', 2], ['fancy_oak', 1], ['oak', 1]]],
  taiga: [10.1, [['pine', 1], ['spruce', 2]]], snowy_taiga: [10.1, [['pine', 1], ['spruce', 2]]],
  old_growth_spruce_taiga: [10.1, [['mega_spruce', 1], ['pine', 1], ['spruce', 1]]], old_growth_pine_taiga: [10.1, [['mega_pine', 1], ['pine', 1], ['spruce', 1]]],
  grove: [10.1, [['spruce', 1]]], snowy_plains: [0.1, [['spruce', 1]]], meadow: [0.01, [['fancy_oak', 1], ['tall_birch', 1]]],
  savanna: [1.1, [['acacia', 4], ['oak', 1]]], savanna_plateau: [1.1, [['acacia', 4], ['oak', 1]]], windswept_savanna: [2.1, [['acacia', 1]]],
  windswept_hills: [0.1, [['spruce', 6], ['fancy_oak', 1], ['oak', 3]]], windswept_gravelly_hills: [0.1, [['spruce', 6], ['fancy_oak', 1], ['oak', 3]]], windswept_forest: [3.1, [['spruce', 6], ['fancy_oak', 1], ['oak', 3]]],
  jungle: [50.1, [['fancy_oak', 1], ['jungle_bush', 5], ['big_jungle', 3], ['jungle', 1]]], sparse_jungle: [2.1, [['fancy_oak', 1], ['jungle_bush', 5], ['jungle', 4]]],
  swamp: [2.1, [['swamp_oak', 1]]], wooded_badlands: [5.1, [['oak', 1]]],
};
// per-column ground cover: [grass, flowers, flower list]
const GROUND2 = {
  plains: [0.3, 0.03, ['dandelion', 'poppy', 'azure_bluet', 'oxeye_daisy', 'cornflower', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip']], sunflower_plains: [0.35, 0.05, ['dandelion', 'poppy', 'azure_bluet', 'oxeye_daisy', 'cornflower', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip']],
  forest: [0.08, 0.02, ['dandelion', 'poppy', 'lily_of_the_valley']], flower_forest: [0.05, 0.25, ['dandelion', 'poppy', 'allium', 'azure_bluet', 'oxeye_daisy', 'cornflower', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'lily_of_the_valley']],
  birch_forest: [0.08, 0.02, ['dandelion', 'poppy']], old_growth_birch_forest: [0.08, 0.02, ['dandelion', 'poppy']], dark_forest: [0.05, 0.005, ['poppy']],
  taiga: [0.12, 0.004, ['dandelion', 'poppy']], snowy_taiga: [0.04, 0, []], old_growth_spruce_taiga: [0.15, 0, []], old_growth_pine_taiga: [0.15, 0, []], grove: [0.01, 0, []],
  snowy_plains: [0.02, 0, []], meadow: [0.45, 0.09, ['allium', 'azure_bluet', 'cornflower', 'oxeye_daisy', 'dandelion', 'poppy']],
  savanna: [0.4, 0.004, ['dandelion', 'poppy']], savanna_plateau: [0.4, 0.004, ['dandelion', 'poppy']], windswept_savanna: [0.3, 0, []],
  jungle: [0.25, 0.005, ['dandelion', 'poppy']], sparse_jungle: [0.25, 0.005, ['dandelion', 'poppy']], swamp: [0.1, 0.012, ['blue_orchid']],
  windswept_hills: [0.06, 0.004, ['dandelion', 'poppy']], windswept_forest: [0.06, 0.004, ['dandelion', 'poppy']], windswept_gravelly_hills: [0.04, 0, []],
  river: [0.04, 0, []], wooded_badlands: [0.05, 0, []], stony_shore: [0, 0, []],
};
const TERRACOTTA_BANDS = ['terracotta', 'orange_terracotta', 'terracotta', 'yellow_terracotta', 'terracotta', 'brown_terracotta', 'terracotta', 'red_terracotta', 'orange_terracotta', 'terracotta', 'white_terracotta', 'terracotta', 'light_gray_terracotta', 'orange_terracotta', 'terracotta', 'red_terracotta'];
const MOUNTAIN_BIOMES2 = new Set(['windswept_hills', 'windswept_forest', 'windswept_gravelly_hills', 'windswept_savanna', 'meadow', 'grove', 'snowy_slopes', 'jagged_peaks', 'frozen_peaks', 'stony_peaks']);

// ---------- biome builder (structure of vanilla OverworldBiomeBuilder; unavailable biomes use their nearest relative) ----------
const _B2 = (n) => BIO[n] || BIO.plains;
const MIDDLE2 = [['snowy_plains', 'snowy_plains', 'snowy_plains', 'snowy_taiga', 'snowy_taiga'], ['plains', 'plains', 'forest', 'taiga', 'old_growth_spruce_taiga'], ['flower_forest', 'plains', 'forest', 'birch_forest', 'dark_forest'], ['savanna', 'savanna', 'forest', 'jungle', 'jungle'], ['desert', 'desert', 'desert', 'desert', 'desert']];
const MIDDLE_VAR2 = [['ice_spikes', null, 'snowy_taiga', null, null], [null, null, null, null, 'old_growth_pine_taiga'], ['sunflower_plains', null, null, 'old_growth_birch_forest', null], [null, null, 'plains', 'sparse_jungle', 'jungle'], [null, null, null, null, null]];
const PLATEAU2 = [['snowy_plains', 'snowy_plains', 'snowy_plains', 'snowy_taiga', 'snowy_taiga'], ['meadow', 'meadow', 'forest', 'taiga', 'old_growth_spruce_taiga'], ['meadow', 'meadow', 'meadow', 'meadow', 'dark_forest'], ['savanna_plateau', 'savanna_plateau', 'forest', 'forest', 'jungle'], ['badlands', 'badlands', 'badlands', 'wooded_badlands', 'wooded_badlands']];
const PLATEAU_VAR2 = [['ice_spikes', null, null, null, null], ['meadow', null, 'meadow', 'meadow', 'old_growth_pine_taiga'], ['meadow', 'meadow', 'forest', 'birch_forest', null], [null, null, null, null, null], ['eroded_badlands', 'eroded_badlands', null, null, null]];
const SHATTERED2 = [['windswept_gravelly_hills', 'windswept_gravelly_hills', 'windswept_hills', 'windswept_forest', 'windswept_forest'], ['windswept_gravelly_hills', 'windswept_gravelly_hills', 'windswept_hills', 'windswept_forest', 'windswept_forest'], ['windswept_hills', 'windswept_hills', 'windswept_hills', 'windswept_forest', 'windswept_forest'], [null, null, null, null, null], [null, null, null, null, null]];
function bMiddle(t, h, w) { return (w >= 0 && MIDDLE_VAR2[t][h]) || MIDDLE2[t][h]; }
function bBadlands(h, w) { return h < 2 ? (w < 0 ? 'badlands' : 'eroded_badlands') : h < 3 ? 'badlands' : 'wooded_badlands'; }
function bMidOrBad(t, h, w) { return t === 4 ? bBadlands(h, w) : bMiddle(t, h, w); }
function bPlateau(t, h, w) { return (w >= 0 && PLATEAU_VAR2[t][h]) || PLATEAU2[t][h]; }
function bSlope(t, h, w) { return t >= 3 ? bPlateau(t, h, w) : h <= 1 ? 'snowy_slopes' : 'grove'; }
function bMidOrBadOrSlope(t, h, w) { return t === 0 ? bSlope(t, h, w) : bMidOrBad(t, h, w); }
function bPeak(t, h, w) { return t <= 2 ? (w < 0 ? 'jagged_peaks' : 'frozen_peaks') : t === 3 ? 'stony_peaks' : bBadlands(h, w); }
function bShattered(t, h, w) { return SHATTERED2[t][h] || bMiddle(t, h, w); }
function bBeach(t) { return t === 0 ? 'snowy_beach' : t === 4 ? 'desert' : 'beach'; }
function bWindSav(t, h, w, r) { return t > 1 && h < 4 && w >= 0 ? 'windswept_savanna' : r; }
function bShatteredCoast(t, h, w) { return bWindSav(t, h, w, w >= 0 ? bMiddle(t, h, w) : bBeach(t)); }
// C: continentalness, E: erosion, W: weirdness (signed); returns a biome name
function pickBiome2(T, H, C, E, W) {
  const t = T < -0.45 ? 0 : T < -0.15 ? 1 : T < 0.2 ? 2 : T < 0.55 ? 3 : 4;
  const h = H < -0.35 ? 0 : H < -0.1 ? 1 : H < 0.1 ? 2 : H < 0.3 ? 3 : 4;
  if (C < -0.19) {
    const deep = C < -0.455;
    return deep ? ['deep_frozen_ocean', 'deep_cold_ocean', 'deep_ocean', 'deep_lukewarm_ocean', 'warm_ocean'][t] : ['frozen_ocean', 'cold_ocean', 'ocean', 'lukewarm_ocean', 'warm_ocean'][t];
  }
  const e = E < -0.78 ? 0 : E < -0.375 ? 1 : E < -0.2222 ? 2 : E < 0.05 ? 3 : E < 0.45 ? 4 : E < 0.55 ? 5 : 6;
  const c = C < -0.11 ? 0 : C < 0.03 ? 1 : C < 0.3 ? 2 : 3; // coast, near, mid, far inland
  const a = Math.abs(W), w = W;
  const slice = a < 0.05 ? 'valley' : a < 0.26667 ? 'low' : a < 0.4 ? 'mid' : a < 0.56667 ? 'high' : a < 0.76667 ? 'peak' : a < 0.93333 ? 'high' : 'mid';
  const frozen = t === 0;
  switch (slice) {
    case 'valley':
      if (c >= 2 && e <= 1) return bMidOrBad(t, h, w);
      if (c === 0 && e <= 1) return w < 0 ? 'stony_shore' : frozen ? 'frozen_river' : 'river';
      if (e === 6 && c >= 1) return frozen ? 'frozen_river' : 'swamp';
      return frozen ? 'frozen_river' : 'river';
    case 'low':
      if (c === 0) return e <= 2 ? 'stony_shore' : e <= 4 ? bBeach(t) : e === 5 ? bShatteredCoast(t, h, w) : bBeach(t);
      if (e === 6) return t === 0 ? bMiddle(t, h, w) : 'swamp';
      if (e <= 1) return c === 1 ? bMidOrBad(t, h, w) : bMidOrBadOrSlope(t, h, w);
      if (e <= 3) return c === 1 ? bMiddle(t, h, w) : bMidOrBad(t, h, w);
      if (e === 4) return bMiddle(t, h, w);
      return c === 1 ? bWindSav(t, h, w, bMiddle(t, h, w)) : bMiddle(t, h, w);
    case 'mid':
      if (c === 0 && e <= 2) return 'stony_shore';
      if (e === 6) return c === 0 ? (w < 0 ? bBeach(t) : bMiddle(t, h, w)) : t === 0 ? bMiddle(t, h, w) : 'swamp';
      if (e === 0) return c === 0 ? bMiddle(t, h, w) : bSlope(t, h, w);
      if (e === 1) return c === 3 ? (t === 0 ? bSlope(t, h, w) : bPlateau(t, h, w)) : c === 0 ? bMiddle(t, h, w) : bMidOrBadOrSlope(t, h, w);
      if (e === 2) return c <= 1 ? bMiddle(t, h, w) : c === 2 ? bMidOrBad(t, h, w) : bPlateau(t, h, w);
      if (e === 3) return c <= 1 ? bMiddle(t, h, w) : bMidOrBad(t, h, w);
      if (e === 4) return c === 0 && w < 0 ? bBeach(t) : bMiddle(t, h, w);
      return c === 0 ? bShatteredCoast(t, h, w) : c === 1 ? bWindSav(t, h, w, bMiddle(t, h, w)) : bShattered(t, h, w);
    case 'high':
      if (e === 0) return c === 0 ? bMiddle(t, h, w) : c === 1 ? bSlope(t, h, w) : bPeak(t, h, w);
      if (e === 1) return c === 0 ? bMiddle(t, h, w) : c === 1 ? bMidOrBadOrSlope(t, h, w) : bSlope(t, h, w);
      if (e === 2) return c <= 1 ? bMiddle(t, h, w) : bPlateau(t, h, w);
      if (e === 3) return c <= 1 ? bMiddle(t, h, w) : c === 2 ? bMidOrBad(t, h, w) : bPlateau(t, h, w);
      if (e === 4 || e === 6) return bMiddle(t, h, w);
      return c <= 1 ? bWindSav(t, h, w, bShattered(t, h, w)) : bShattered(t, h, w);
    default: // peak
      if (e === 0) return bPeak(t, h, w);
      if (e === 1) return c <= 1 ? bMidOrBadOrSlope(t, h, w) : bPeak(t, h, w);
      if (e === 2) return c <= 1 ? bMiddle(t, h, w) : bPlateau(t, h, w);
      if (e === 3) return c <= 1 ? bMiddle(t, h, w) : c === 2 ? bMidOrBad(t, h, w) : bPlateau(t, h, w);
      if (e === 4 || e === 6) return bMiddle(t, h, w);
      return c <= 1 ? bWindSav(t, h, w, bShattered(t, h, w)) : bShattered(t, h, w);
  }
}
function lerpTable(x, pts) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x < pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return pts[pts.length - 1][1];
}
const BASE_H2 = [[-1.2, 18], [-0.6, 26], [-0.455, 33], [-0.3, 42], [-0.19, 50], [-0.16, 56], [-0.11, 62], [-0.05, 64], [0.03, 66], [0.3, 72], [0.6, 80], [1.0, 88]];
const NY2 = 49; // density nodes per column: y = -64, -56, ... 320
const KEY2 = (gx, gz) => (gx + 1048576) * 2097152 + (gz + 1048576);
const AQ_W = 32, AQ_H = 24;
const LOOT_PORTAL = 'ruined_portal';

class WorldGen2 extends WorldGen {
  constructor(key) {
    super(key);
    this.version = GEN_VERSION;
    const s = hash32(this.s, 0x2b2b, 7, 1);
    this.s2 = s;
    const N = (i, o, p) => new FastOct(hash32(s, i, 13, 17), o, p);
    const M = (i, amps) => new AmpOct(hash32(s, i, 13, 17), amps);
    // octave amplitudes as in the vanilla noise settings (continentalness, erosion, ridges, temperature, vegetation, offset)
    this.nShX = M(1, [1, 1, 1]); this.nShZ = M(2, [1, 1, 1]);
    this.nC = M(3, [1, 1, 2, 2, 2, 1, 1, 1, 1]); this.nE = M(4, [1, 1, 0, 1, 1]); this.nW = M(5, [1, 1, 1]); this.nT = M(6, [1.5, 0, 1]); this.nH = M(7, [1, 1]);
    this.nJag = N(8, 2); this.n3D = N(9, 3); this.nSurf = N(10, 3); this.nPatch = N(11, 2); this.nTempV = N(12, 2);
    this.nCheese = N(20, 3); this.nSpA = N(21, 2); this.nSpB = N(22, 2); this.nSpW = N(23, 2); this.nNoodA = N(24, 1); this.nNoodB = N(25, 1); this.nNoodT = N(26, 1); this.nEntr = N(27, 2);
    this.nVeinT = N(30, 1); this.nVeinA = N(31, 1); this.nVeinB = N(32, 1);
    this.nBand = N(33, 1);
    this.aqm = new Map(); this.c2 = new Map(); this.c3 = new Map(); this.carv = new Map(); this.vill = new Map(); this.mine = new Map(); this.surfCache = new Map();
  }
  // ---------- caches (bounded; values are pure, so clearing never changes results) ----------
  trim() {
    if (this.c2.size > 40000) this.c2.clear();
    if (this.c3.size > 2500) this.c3.clear(); // ~4 KB per node column: about 10 MB per worker at most
    if (this.carv.size > 3000) this.carv.clear();
    if (this.surfCache.size > 60000) this.surfCache.clear();
    if (this.vill.size > 64) this.vill.clear();
    if (this.mine.size > 4000) this.mine.clear();
    if (this.aqm.size > 50000) this.aqm.clear();
  }
  // ---------- climate and terrain shape at a 4-block node ----------
  node2(gx, gz) {
    const k = KEY2(gx, gz); let n = this.c2.get(k); if (n) return n;
    const x = gx * 4, z = gz * 4;
    const wx = x + this.nShX.n2(x / 64, z / 64) * 16, wz = z + this.nShZ.n2(x / 64, z / 64) * 16;
    const C = this.nC.n2(wx / 2048, wz / 2048) * 1.15 + 0.08;
    const E = this.nE.n2(wx / 2048, wz / 2048) * 0.95;
    const W = this.nW.n2(wx / 720, wz / 720);
    const T = this.nT.n2(wx / 4096, wz / 4096);
    const H = this.nH.n2(wx / 1024, wz / 1024);
    const PV = 1 - Math.abs(3 * Math.abs(W) - 2);
    // terrain height ("offset") and 3D noise amplitude ("factor"), shaped like the vanilla splines
    const base = lerpTable(C, BASE_H2);
    const land = smoothstep(-0.19, -0.11, C), inland = smoothstep(-0.11, 0.3, C), far = smoothstep(0.03, 0.45, C);
    // mountains where erosion is in the two lowest vanilla bands (e0, e1), rising with peaks-and-valleys (high/peak slices)
    const mtn = inland * (1 - smoothstep(-0.78, -0.375, E));
    const hill = land * (1 - mtn) * (1 - smoothstep(-0.375, 0.45, E));
    const plateau = far * (1 - mtn) * smoothstep(-0.5, -0.3, E) * (1 - smoothstep(-0.2, 0.05, E));
    const flat = land * smoothstep(0.4, 0.6, E);
    const pvUp = smoothstep(-0.3, 1, PV), pvMtn = smoothstep(-0.25, 1.05, PV);
    let h = base;
    h += mtn * (38 + 112 * pvMtn);
    h += hill * (5 + 26 * pvUp);
    h += plateau * (30 + 12 * pvUp);
    h += land * (1 - mtn) * 3 * PV;
    h = h + (62.5 + 1.5 * PV - h) * flat * 0.85;
    // peaks and valleys: weirdness close to zero carves river valleys (dry valleys in mountains)
    const rv = land * smoothstep(0.085, 0.025, Math.abs(W));
    const bed = 56 + 38 * mtn + 20 * plateau;
    if (h > bed) h = h + (bed - h) * rv;
    // jagged peaks
    const jag = mtn * smoothstep(0.35, 0.95, PV);
    if (jag > 0) { const j = 1 - Math.abs(this.nJag.n2(x / 48, z / 48)) * 1.8; if (j > 0) h += jag * j * 22; }
    const A = 2.5 + 3 * hill + 9 * mtn * (0.5 + 0.5 * pvUp) + 5 * plateau + 2 * (1 - land);
    n = new Float64Array([C, E, W, T, H, h, A * (1 - 0.75 * rv) * (1 - 0.7 * flat)]);
    this.c2.set(k, n); return n;
  }
  // bilinear climate at a block column: out = [C, E, W, T, H, h]
  clim(x, z, out) {
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4), fx = (x - gx * 4) / 4, fz = (z - gz * 4) / 4;
    const a = this.node2(gx, gz), b = this.node2(gx + 1, gz), c = this.node2(gx, gz + 1), d = this.node2(gx + 1, gz + 1);
    for (let i = 0; i < 6; i++) { const p = a[i] + (b[i] - a[i]) * fx, q = c[i] + (d[i] - c[i]) * fx; out[i] = p + (q - p) * fz; }
    return out;
  }
  biomeAt2(x, z) { const o = this._cl || (this._cl = new Float64Array(6)); this.clim(x, z, o); return _B2(pickBiome2(o[3], o[4], o[0], o[1], o[2])); }
  prelim(x, z) { const o = this._cl2 || (this._cl2 = new Float64Array(6)); return this.clim(x, z, o)[5]; }
  // ---------- 3D density nodes for one node column ----------
  node3(gx, gz) {
    const k = KEY2(gx, gz); let n = this.c3.get(k); if (n) return n;
    const nd = this.node2(gx, gz); const h = nd[5], A = nd[6];
    const x = gx * 4, z = gz * 4;
    const dens = new Float64Array(NY2);
    const top = Math.min(NY2 - 1, Math.ceil((h + A * 1.8 + 12 + 64) / 8));
    for (let iy = 0; iy < NY2; iy++) {
      const y = -64 + iy * 8;
      if (iy > top) { dens[iy] = -1 - (y - h); continue; }
      let d = h - y + A * this.n3D.n3(x / 90, y / 64, z / 90) * 1.25;
      if (y <= -56) d += (-48 - y) * 2; // always solid at the bottom
      dens[iy] = d;
    }
    n = { dens, cav: null, vein: null, top: Math.min(NY2 - 1, top + 1), gx, gz, h };
    this.c3.set(k, n); return n;
  }
  // cave and ore-vein noise fields of a node column, computed on first use
  fields(n) {
    if (n.cav) return n;
    const x = n.gx * 4, z = n.gz * 4, h = n.h;
    // cave fields (only below the surface; nodes above get neutral values)
    const cav = new Float64Array(NY2 * 8);
    const ctop = Math.min(NY2 - 1, Math.ceil((h + 70) / 8));
    for (let iy = 0; iy <= ctop; iy++) {
      const y = -64 + iy * 8, o = iy * 8;
      cav[o] = this.nCheese.n3(x / 120, y / 70, z / 120);
      cav[o + 1] = this.nSpA.n3(x / 70, y / 38, z / 70);
      cav[o + 2] = this.nSpB.n3(x / 70 + 100, y / 38, z / 70);
      cav[o + 3] = this.nSpW.n3(x / 140, y / 100, z / 140);
      cav[o + 4] = this.nNoodA.n3(x / 30, y / 22, z / 30);
      cav[o + 5] = this.nNoodB.n3(x / 30 + 50, y / 22, z / 30);
      cav[o + 6] = this.nNoodT.n3(x / 160, y / 90, z / 160);
      cav[o + 7] = this.nEntr.n3(x / 90, y / 60, z / 90);
    }
    for (let iy = ctop + 1; iy < NY2; iy++) { const o = iy * 8; cav[o] = -9; cav[o + 1] = cav[o + 2] = 9; cav[o + 4] = cav[o + 5] = 9; cav[o + 6] = -9; cav[o + 7] = -9; }
    // ore vein fields (y -64..56)
    const vein = new Float64Array(16 * 3);
    for (let iy = 0; iy < 16; iy++) { const y = -64 + iy * 8; vein[iy * 3] = this.nVeinT.n3(x / 140, y / 140, z / 140); vein[iy * 3 + 1] = this.nVeinA.n3(x / 40, y / 40, z / 40); vein[iy * 3 + 2] = this.nVeinB.n3(x / 40 + 77, y / 40, z / 40); }
    n.cav = cav; n.vein = vein; return n;
  }
  // trilinear density at a block (pure; the chunk generator uses exactly this arithmetic)
  dens(x, y, z) {
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4), iy = (y + 64) >> 3;
    const fx = (x - gx * 4) / 4, fz = (z - gz * 4) / 4, fy = ((y + 64) & 7) / 8;
    const a = this.node3(gx, gz).dens, b = this.node3(gx + 1, gz).dens, c = this.node3(gx, gz + 1).dens, d = this.node3(gx + 1, gz + 1).dens;
    return tri8(a[iy], b[iy], c[iy], d[iy], a[iy + 1], b[iy + 1], c[iy + 1], d[iy + 1], fx, fy, fz);
  }
  // highest solid terrain block of a column (before caves and features)
  surfaceY(x, z) {
    const k = KEY2(x, z); const c = this.surfCache.get(k); if (c !== undefined) return c;
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
    const fx = (x - gx * 4) / 4, fz = (z - gz * 4) / 4;
    const A = this.node3(gx, gz), B = this.node3(gx + 1, gz), C = this.node3(gx, gz + 1), D = this.node3(gx + 1, gz + 1);
    const a = A.dens, b = B.dens, cc = C.dens, d = D.dens;
    let res = WORLD_MIN_Y;
    const it = Math.min(NY2 - 2, Math.max(A.top, B.top, C.top, D.top));
    outer: for (let iy = it; iy >= 0; iy--) {
      if (Math.max(a[iy], b[iy], cc[iy], d[iy], a[iy + 1], b[iy + 1], cc[iy + 1], d[iy + 1]) <= 0) continue;
      for (let ly = 7; ly >= 0; ly--) {
        const v = tri8(a[iy], b[iy], cc[iy], d[iy], a[iy + 1], b[iy + 1], cc[iy + 1], d[iy + 1], fx, ly / 8, fz);
        if (v > 0) { res = -64 + iy * 8 + ly; break outer; }
      }
    }
    this.surfCache.set(k, res); return res;
  }
  // steepness as in vanilla's surface rules: height differences of the neighbouring columns, clamped inside the chunk
  steepAt(x, z) {
    const lx = x & 15, lz = z & 15, bx = x - lx, bz = z - lz;
    const hN = this.surfaceY(bx + lx, bz + Math.max(lz - 1, 0)), hS = this.surfaceY(bx + lx, bz + Math.min(lz + 1, 15));
    const hW = this.surfaceY(bx + Math.max(lx - 1, 0), bz + lz), hE = this.surfaceY(bx + Math.min(lx + 1, 15), bz + lz);
    return Math.max(Math.abs(hS - hN), Math.abs(hE - hW));
  }
  heightTemp(bio, x, y, z) { // vanilla Biome.getHeightAdjustedTemperature
    const t = bio.vtemp; if (y <= 80) return t;
    return t - (this.nTempV.n2(x / 8, z / 8) * 8 + y - 80) * 0.05 / 40;
  }
  // ---------- surface rules ----------
  // returns [top, filler, fillerDepth, under (sandstone/terracotta mode)] for a column whose top solid block is at y
  surfaceRule(bio, x, z, y, steep) {
    const n = bio.name; const sn = this.nSurf.n2(x / 32, z / 32);
    const depth = 3 + Math.floor(sn * 2.75 + 1.5 + (hash32(this.s2, x, z, 91) & 3) / 4);
    const water = y < SEA_LEVEL - 1;
    const G = BID.grass_block, D = BID.dirt, S = BID.stone;
    if (water) {
      if (/warm_ocean|lukewarm/.test(n)) return [BID.sand, BID.sand, depth, 1];
      if (n.includes('ocean')) return [BID.gravel, BID.gravel, depth, 0];
      if (n === 'desert' || n.includes('beach')) return [BID.sand, BID.sand, depth, 1];
      if (n.includes('badlands')) return [BID.red_sand, BID.red_sand, depth, 2];
      if (n === 'stony_shore' || n.includes('peaks') || n === 'snowy_slopes') return [S, S, 1, 0];
      return [D, D, depth, 0];
    }
    switch (n) {
      case 'desert': return [BID.sand, BID.sand, depth + 1, 1];
      case 'beach': case 'snowy_beach': return y <= SEA_LEVEL + 3 || steep < 4 ? [BID.sand, BID.sand, depth, 1] : [G, D, depth, 0];
      case 'stony_shore': return [S, S, 1, 0];
      case 'badlands': case 'eroded_badlands': return [BID.red_sand, BID.red_sand, 1, 2];
      case 'wooded_badlands': return y > 96 ? [sn > 0 ? BID.coarse_dirt : G, D, depth, 0] : [BID.red_sand, BID.red_sand, 1, 2];
      case 'stony_peaks': return [S, S, 1, 0];
      case 'jagged_peaks': return steep >= 4 ? [S, S, 1, 0] : [BID.snow_block, BID.snow_block, 2, 0];
      case 'frozen_peaks': return steep >= 4 ? [BID.packed_ice, BID.packed_ice, 1, 0] : sn > 0.35 ? [BID.packed_ice, BID.packed_ice, 2, 0] : [BID.snow_block, BID.snow_block, 2, 0];
      case 'snowy_slopes': return steep >= 4 ? [S, S, 1, 0] : [BID.snow_block, BID.snow_block, 2, 0];
      case 'grove': return [BID.snow_block, D, depth, 0];
      case 'ice_spikes': return [BID.snow_block, D, depth, 0];
      case 'windswept_gravelly_hills': return steep >= 5 ? [S, S, 1, 0] : sn > 0.05 ? [BID.gravel, BID.gravel, depth, 0] : sn > -0.2 ? [S, S, 1, 0] : [G, D, depth, 0];
      case 'windswept_hills': case 'windswept_forest': return steep >= 5 || sn > 0.3 ? [S, S, 1, 0] : [G, D, depth, 0];
      case 'windswept_savanna': return steep >= 5 || sn > 0.35 ? [S, S, 1, 0] : sn > 0.1 ? [BID.coarse_dirt, D, depth, 0] : [G, D, depth, 0];
      case 'savanna_plateau': return sn > 0.25 ? [BID.coarse_dirt, D, depth, 0] : [G, D, depth, 0];
      case 'old_growth_spruce_taiga': case 'old_growth_pine_taiga': return sn > 0.25 ? [BID.coarse_dirt, D, depth, 0] : sn > -0.1 ? [BID.podzol, D, depth, 0] : [G, D, depth, 0];
      case 'meadow': return [G, D, depth, 0];
      default: return [G, D, depth, 0];
    }
  }
  // top block of a column as generated (pure; used by features of neighbouring chunks)
  surfaceTop(x, z) {
    const y = this.surfaceY(x, z); const bio = this.biomeAt2(x, z);
    return [y, this.surfaceRule(bio, x, z, y, this.steepAt(x, z))[0], bio];
  }
  // ---------- caves ----------
  // noise caves at a block (pure). P: preliminary surface height of the column
  // horizontally interpolated profile of n fields at every node level of a column (same arithmetic as tri8)
  colProfile(f0, f1, f2, f3, n, fx, fz, out, levels) {
    for (let k = 0; k < levels * n; k++) { const x0 = f0[k] + (f1[k] - f0[k]) * fx, x1 = f2[k] + (f3[k] - f2[k]) * fx; out[k] = x0 + (x1 - x0) * fz; }
    return out;
  }
  // noise caves at a block (pure). cp: cave profile of the column, P: preliminary surface height of the column
  noiseCave(cp, y, P) {
    if (y < -58) return false;
    const below = P - y;
    if (P < SEA_LEVEL && below < 9) return false;
    const o = ((y + 64) >> 3) * 8, fy = ((y + 64) & 7) / 8;
    if (below < 10) { const e = cp[o + 7] + (cp[o + 15] - cp[o + 7]) * fy; if (e < 0.32) return false; } // openings only where the entrance noise allows
    // cheese caverns: large, mostly deep
    const thr = 0.58 + 0.2 * smoothstep(-20, 70, y) + (below < 20 ? 0.6 : 0);
    if (cp[o] + (cp[o + 8] - cp[o]) * fy > thr) return true;
    // spaghetti tunnels: where two noises are both near zero
    const wv = 0.045 + 0.03 * (cp[o + 3] + (cp[o + 11] - cp[o + 3]) * fy);
    const a = cp[o + 1] + (cp[o + 9] - cp[o + 1]) * fy;
    if (a < wv && a > -wv) { const b = cp[o + 2] + (cp[o + 10] - cp[o + 2]) * fy; if (b < wv * 1.2 && b > -wv * 1.2) return true; }
    // noodle caves: thin, below y 64 where their toggle is on
    if (y < 64 && cp[o + 6] + (cp[o + 14] - cp[o + 6]) * fy > 0.05) {
      const c = cp[o + 4] + (cp[o + 12] - cp[o + 4]) * fy; if (c < 0.035 && c > -0.035) { const d = cp[o + 5] + (cp[o + 13] - cp[o + 5]) * fy; if (d < 0.035 && d > -0.035) return true; }
    }
    return false;
  }
  // ---------- aquifers: each 32x24x32 cell has a jittered centre and a fluid level; a block belongs to the nearest centre
  // (irregular, Voronoi-like regions as in vanilla). Water next to a drier region keeps a stone barrier near the boundary.
  aqCell(ax, ay, az) {
    const key = ((ax + 65536) * 64 + ay) * 131072 + (az + 65536);
    let c = this.aqm.get(key); if (c) return c;
    const r = hash32(this.s2, ax, ay, az * 7 + 3), r2 = hash32(r, 5, 6, 7);
    const cx = ax * AQ_W + 3 + (r2 & 31) % (AQ_W - 6), cy = -64 + ay * AQ_H + 3 + ((r2 >>> 8) & 31) % (AQ_H - 6), cz = az * AQ_W + 3 + ((r2 >>> 16) & 31) % (AQ_W - 6);
    const yb = -64 + ay * AQ_H; let L;
    if (yb < -40) L = -55; // deep: lava below y -54, otherwise dry
    else {
      const P = this.prelim(cx, cz);
      if (P < SEA_LEVEL - 2) L = SEA_LEVEL - 1; // under oceans and rivers caves flood to sea level
      else if ((r & 255) > 80) L = -999; // dry
      else L = Math.min(yb + ((r >>> 8) % 20), P - 12);
    }
    c = new Float64Array([cx, cy, cz, L]); this.aqm.set(key, c); return c;
  }
  // [level of the nearest region, level of the second nearest, distance gap between them]
  aqAt(x, y, z) {
    const ax = Math.floor(x / AQ_W), ay = Math.floor((y + 64) / AQ_H), az = Math.floor(z / AQ_W);
    let d1 = 1e9, d2 = 1e9, L1 = -999, L2 = -999;
    for (let k = ay - 1; k <= ay + 1; k++) { if (k < 0 || k > 16) continue;
      for (let j = az - 1; j <= az + 1; j++) for (let i = ax - 1; i <= ax + 1; i++) {
        const c = this.aqCell(i, k, j); const dx = c[0] - x, dy = (c[1] - y) * 1.3, dz = c[2] - z; const d = dx * dx + dy * dy + dz * dz;
        if (d < d1) { d2 = d1; L2 = L1; d1 = d; L1 = c[3]; } else if (d < d2) { d2 = d; L2 = c[3]; }
      } }
    const o = this._aq || (this._aq = new Float64Array(3)); o[0] = L1; o[1] = L2; o[2] = Math.sqrt(d2) - Math.sqrt(d1); return o;
  }
  aqWet(x, y, z) { return y <= this.aqAt(x, y, z)[0]; }
  // fluid for a carved block: 0 air, water, lava, or -1 = keep solid (aquifer barrier)
  carveFluid(x, y, z) {
    if (y <= -55) return BID.lava;
    const a = this.aqAt(x, y, z);
    if (y > a[0]) return 0;
    if (y > a[1] && a[2] < 2.5) return -1;
    return BID.water;
  }
  // legacy-style cave and canyon carvers of one origin chunk: list of ellipsoids [x, y, z, r, ry, floor] (Float32)
  carvers(ocx, ocz) {
    const k = KEY2(ocx, ocz); let L = this.carv.get(k); if (L) return L;
    const r = RNG(hash32(this.s2, ocx, ocz, 501)); const out = [];
    const push = (x, y, z, rad, ry, fl) => { out.push(x, y, z, rad, ry, fl); };
    const tunnel = (seed, x, y, z, th, yaw, pitch, bi, bc, ys) => {
      const q = RNG(seed); let yv = 0, pv = 0;
      const branchAt = q.int(Math.max(1, bc >> 1)) + (bc >> 2); const steep = q.int(6) === 0;
      for (let i = bi; i < bc; i++) {
        const rad = 1.5 + Math.sin(Math.PI * i / bc) * th, ry = rad * ys;
        const cp = Math.cos(pitch); x += Math.cos(yaw) * cp; y += Math.sin(pitch); z += Math.sin(yaw) * cp;
        pitch *= steep ? 0.92 : 0.7; pitch += pv * 0.1; yaw += yv * 0.1;
        pv *= 0.9; yv *= 0.75; pv += (q() - q()) * q() * 2; yv += (q() - q()) * q() * 4;
        if (i === branchAt && th > 1) {
          tunnel(hash32(seed, i, 1, 9), x, y, z, q() * 0.5 + 0.5, yaw - Math.PI / 2, pitch / 3, i, bc, 1);
          tunnel(hash32(seed, i, 2, 9), x, y, z, q() * 0.5 + 0.5, yaw + Math.PI / 2, pitch / 3, i, bc, 1);
          return;
        }
        if (q.int(4) === 0) continue;
        push(x, y, z, rad, ry, -0.7);
      }
    };
    const MAXD = 112;
    if (r() < 0.15) { // "cave" carver (vanilla probability 0.15), plus the deeper "cave_extra_underground"
      const n = r.int(r.int(r.int(15) + 1) + 1);
      for (let i = 0; i < n; i++) {
        const x = ocx * 16 + r.int(16), y = -56 + r.int(r.int(236) + 1), z = ocz * 16 + r.int(16);
        let t = 1;
        if (r.int(4) === 0) { const th = 1 + r() * 6; push(x, y, z, 1.5 + th, (1.5 + th) * 0.5, -0.7); t += r.int(4); }
        for (let j = 0; j < t; j++) {
          const yaw = r() * Math.PI * 2, pitch = (r() - 0.5) / 4; let th = r() * 2 + r(); if (r.int(10) === 0) th *= r() * r() * 3 + 1;
          tunnel(hash32(this.s2, ocx * 977 + i, ocz, j), x, y, z, th, yaw, pitch, 0, MAXD - r.int(MAXD >> 2), 1);
        }
      }
    }
    if (r() < 0.07) { // cave_extra_underground: y 8 above bottom .. 47
      const x = ocx * 16 + r.int(16), y = -56 + r.int(104), z = ocz * 16 + r.int(16);
      tunnel(hash32(this.s2, ocx, ocz, 777), x, y, z, r() * 2 + r(), r() * Math.PI * 2, (r() - 0.5) / 4, 0, MAXD - r.int(MAXD >> 2), 1);
    }
    if (r() < 0.01) { // canyon (ravine)
      let x = ocx * 16 + r.int(16), y = 10 + r.int(58), z = ocz * 16 + r.int(16);
      let yaw = r() * Math.PI * 2, pitch = (r() - 0.5) / 4; const th = (r() * 2 + r()) * 2; const bc = MAXD - r.int(MAXD >> 2);
      const q = RNG(hash32(this.s2, ocx, ocz, 909)); let yv = 0, pv = 0;
      for (let i = 0; i < bc; i++) {
        const rad = 1.5 + Math.sin(Math.PI * i / bc) * th, ry = rad * 3;
        const cp = Math.cos(pitch); x += Math.cos(yaw) * cp; y += Math.sin(pitch); z += Math.sin(yaw) * cp;
        pitch *= 0.7; pitch += pv * 0.05; yaw += yv * 0.05; pv *= 0.8; yv *= 0.5; pv += (q() - q()) * q() * 2; yv += (q() - q()) * q() * 4;
        if (q.int(4) === 0) continue;
        push(x, y, z, rad, ry, -1);
      }
    }
    L = new Float32Array(out); this.carv.set(k, L); return L;
  }
  // ellipsoids from all origins within 8 chunks that touch a box
  carverList(x0, z0, x1, z1) {
    const res = []; const c0x = (x0 >> 4) - 8, c1x = (x1 >> 4) + 8, c0z = (z0 >> 4) - 8, c1z = (z1 >> 4) + 8;
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      const L = this.carvers(cx, cz);
      for (let i = 0; i < L.length; i += 6) { const r = L[i + 3]; if (L[i] + r < x0 || L[i] - r > x1 + 1 || L[i + 2] + r < z0 || L[i + 2] - r > z1 + 1) continue; res.push(L[i], L[i + 1], L[i + 2], r, L[i + 4], L[i + 5]); }
    }
    return res;
  }
  inCarver(list, x, y, z) {
    const bx = x + 0.5, by = y + 0.5, bz = z + 0.5;
    for (let i = 0; i < list.length; i += 6) {
      const r = list[i + 3]; const dx = (bx - list[i]) / r; if (dx > 1 || dx < -1) continue;
      const dz = (bz - list[i + 2]) / r; if (dz > 1 || dz < -1) continue;
      const dy = (by - list[i + 1]) / list[i + 4]; if (dy <= list[i + 5]) continue;
      if (dx * dx + dy * dy + dz * dz < 1) return true;
    }
    return false;
  }
  // is a block removed by caves? (pure, used to validate features whose origin lies in another chunk)
  carvedAt(x, y, z, clist) {
    if (y < -58) return false;
    const P = this.prelim(x, z);
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
    const c0 = this.fields(this.node3(gx, gz)).cav, c1 = this.fields(this.node3(gx + 1, gz)).cav, c2 = this.fields(this.node3(gx, gz + 1)).cav, c3 = this.fields(this.node3(gx + 1, gz + 1)).cav;
    const cp = this.colProfile(c0, c1, c2, c3, 8, (x - gx * 4) / 4, (z - gz * 4) / 4, this._cp || (this._cp = new Float64Array(NY2 * 8)), NY2);
    let carved = this.noiseCave(cp, y, P);
    if (!carved && !(P < SEA_LEVEL && y > P - 9) && this.inCarver(clist, x, y, z)) carved = true;
    return carved && this.carveFluid(x, y, z) !== -1;
  }

  // ---------- chunk generation ----------
  generate(dim, cx, cz) {
    if (dim === 1) return this.generateNether(cx, cz);
    if (this.flat) return this.generateFlat(cx, cz);
    this.trim();
    const x0 = cx * 16, z0 = cz * 16;
    const sections = new Array(SECTIONS).fill(null);
    const ensure = (s) => sections[s] || (sections[s] = new Uint16Array(4096));
    const set = (x, y, z, v) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return; ensure((y - WORLD_MIN_Y) >> 4)[((y & 15) << 8) | (z << 4) | x] = v; };
    const get = (x, y, z) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0; const sec = sections[(y - WORLD_MIN_Y) >> 4]; return sec ? sec[((y & 15) << 8) | (z << 4) | x] : 0; };
    const biomes = new Uint8Array(256), heights = new Int16Array(256), tops = new Uint16Array(256), Ps = new Float64Array(256);
    const cl = new Float64Array(6);
    const STONE = BID.stone, DEEP = BID.deepslate, WATER = BID.water, BED = BID.bedrock;
    const gx0 = cx * 4, gz0 = cz * 4;
    const N3 = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) N3.push(this.fields(this.node3(gx0 + i, gz0 + j)));
    // --- terrain: density, bedrock, deepslate, stone, sea water
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = x0 + x, wz = z0 + z;
      this.clim(wx, wz, cl); Ps[z * 16 + x] = cl[5];
      biomes[z * 16 + x] = _B2(pickBiome2(cl[3], cl[4], cl[0], cl[1], cl[2])).id;
      const i = x >> 2, j = z >> 2, fx = (x & 3) / 4, fz = (z & 3) / 4;
      const A = N3[j * 5 + i], B = N3[j * 5 + i + 1], C = N3[(j + 1) * 5 + i], D = N3[(j + 1) * 5 + i + 1];
      const a = A.dens, b = B.dens, c = C.dens, d = D.dens;
      const it = Math.min(NY2 - 2, Math.max(A.top, B.top, C.top, D.top));
      let top = WORLD_MIN_Y;
      for (let iy = it; iy >= 0; iy--) {
        const yb = -64 + iy * 8;
        const mx = Math.max(a[iy], b[iy], c[iy], d[iy], a[iy + 1], b[iy + 1], c[iy + 1], d[iy + 1]);
        const mn = Math.min(a[iy], b[iy], c[iy], d[iy], a[iy + 1], b[iy + 1], c[iy + 1], d[iy + 1]);
        for (let ly = 7; ly >= 0; ly--) {
          const y = yb + ly;
          let solid;
          if (mx <= 0) solid = false; else if (mn > 0) solid = true;
          else solid = tri8(a[iy], b[iy], c[iy], d[iy], a[iy + 1], b[iy + 1], c[iy + 1], d[iy + 1], fx, ly / 8, fz) > 0;
          if (solid) {
            if (top === WORLD_MIN_Y) top = y;
            let v;
            if (y <= WORLD_MIN_Y + 4 && (y === WORLD_MIN_Y || (hash32(this.s2, wx, y, wz) & 1023) < (WORLD_MIN_Y + 5 - y) * 205)) v = BED;
            else if (y < 0 || (y < 8 && (hash32(this.s2, wx, y, wz * 3) & 1023) < (8 - y) * 128)) v = DEEP;
            else v = STONE;
            ensure((y + 64) >> 4)[((y & 15) << 8) | (z << 4) | x] = v;
          } else if (y < SEA_LEVEL) ensure((y + 64) >> 4)[((y & 15) << 8) | (z << 4) | x] = WATER;
        }
      }
      heights[z * 16 + x] = top;
      this.surfCache.set(KEY2(wx, wz), top); // same arithmetic as surfaceY(), so the pure query sees the same value
    }
    // --- surface rules (top run, plus exposed floors above the preliminary surface)
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = x0 + x, wz = z0 + z, h = heights[z * 16 + x]; if (h <= WORLD_MIN_Y + 5) continue;
      const bio = BIOMES[biomes[z * 16 + x]]; const P = Ps[z * 16 + x];
      const steep = this.steepAt(wx, wz);
      let first = true;
      for (let y = h; y > Math.max(WORLD_MIN_Y + 5, Math.min(h, P) - 12); y--) {
        const v = get(x, y, z) & ID_MASK; if (v !== STONE && v !== DEEP) continue;
        const above = get(x, y + 1, z) & ID_MASK; if (above !== 0 && above !== WATER) continue;
        if (!first && y < P - 4) continue;
        const R = this.surfaceRule(bio, wx, wz, y, steep);
        let d = 0;
        for (let yy = y; yy > y - R[2] && yy > WORLD_MIN_Y + 4; yy--, d++) {
          const cur = get(x, yy, z) & ID_MASK; if (cur !== STONE && cur !== DEEP) break;
          if (R[3] === 2) set(x, yy, z, d === 0 ? R[0] : BID[TERRACOTTA_BANDS[((yy + Math.round(this.nBand.n2(wx / 64, wz / 64) * 3)) % 16 + 16) % 16]]);
          else set(x, yy, z, d === 0 ? R[0] : R[1]);
        }
        if (R[3] === 1) for (let k = 0; k < 4 + (hash32(this.s2, wx, wz, 5) & 3); k++, d++) { const yy = y - d; const cur = get(x, yy, z) & ID_MASK; if (cur !== STONE) break; set(x, yy, z, BID.sandstone); }
        if (R[3] === 2) for (let k = 0; k < 40; k++, d++) { const yy = y - d; if (yy < 56) break; const cur = get(x, yy, z) & ID_MASK; if (cur !== STONE) break; set(x, yy, z, BID[TERRACOTTA_BANDS[((yy + Math.round(this.nBand.n2(wx / 64, wz / 64) * 3)) % 16 + 16) % 16]]); }
        // SurfaceRules: sand and red sand that would sit over air (an overhang) are sandstone and red sandstone (ON_CEILING)
        if ((R[0] === BID.sand || R[0] === BID.red_sand) && (get(x, y, z) & ID_MASK) === R[0] && !(get(x, y - 1, z) & ID_MASK)) set(x, y, z, R[0] === BID.sand ? BID.sandstone : (BID.red_sandstone !== undefined ? BID.red_sandstone : R[0]));
        if (first) tops[z * 16 + x] = R[0];
        first = false;
      }
    }
    // --- caves: noise caves + carvers, filled by aquifers (water) and lava below y -54
    const clist = this.carverList(x0 - 16, z0 - 16, x0 + 31, z0 + 31);
    const own = []; for (let i = 0; i < clist.length; i += 6) { const r = clist[i + 3]; if (clist[i] + r < x0 || clist[i] - r > x0 + 16 || clist[i + 2] + r < z0 || clist[i + 2] - r > z0 + 16) continue; for (let k = 0; k < 6; k++) own.push(clist[i + k]); }
    const carvedTop = new Uint8Array(256); const cpBuf = new Float64Array(NY2 * 8);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = x0 + x, wz = z0 + z, h = heights[z * 16 + x], P = Ps[z * 16 + x];
      const i = x >> 2, j = z >> 2, fx = (x & 3) / 4, fz = (z & 3) / 4;
      const cp = this.colProfile(N3[j * 5 + i].cav, N3[j * 5 + i + 1].cav, N3[(j + 1) * 5 + i].cav, N3[(j + 1) * 5 + i + 1].cav, 8, fx, fz, cpBuf, Math.min(NY2, ((h + 64) >> 3) + 2));
      const yTop = Math.min(h, WORLD_MAX_Y);
      const oceanCol = P < SEA_LEVEL;
      for (let y = -58; y <= yTop; y++) {
        const cur = get(x, y, z) & ID_MASK; if (cur === 0 || cur === WATER || cur === BED) continue;
        let carve = this.noiseCave(cp, y, P);
        if (!carve && own.length && !(oceanCol && y > P - 9)) carve = this.inCarver(own, wx, y, wz);
        if (!carve) continue;
        const f = this.carveFluid(wx, y, wz); if (f === -1) continue;
        set(x, y, z, f);
        if (y === h) carvedTop[z * 16 + x] = 1;
      }
    }
    // --- ore veins (large copper / iron veins, y -60..50)
    const vp = new Float64Array(16 * 3);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = x >> 2, j = z >> 2, fx = (x & 3) / 4, fz = (z & 3) / 4;
      this.colProfile(N3[j * 5 + i].vein, N3[j * 5 + i + 1].vein, N3[(j + 1) * 5 + i].vein, N3[(j + 1) * 5 + i + 1].vein, 3, fx, fz, vp, 15);
      for (let y = -60; y <= 50; y++) {
        const o = ((y + 64) >> 3) * 3, fy = ((y + 64) & 7) / 8;
        const T = vp[o] + (vp[o + 3] - vp[o]) * fy;
        const copper = T > 0; const lo = copper ? 0 : -60, hi = copper ? 50 : -8;
        if (y < lo || y > hi) continue;
        const edge = Math.min(y - lo, hi - y); const need = 0.42 + (edge < 20 ? (20 - edge) * 0.02 : 0);
        if (T < need && T > -need) continue;
        const ra = vp[o + 1] + (vp[o + 4] - vp[o + 1]) * fy; if (ra > 0.1 || ra < -0.1) continue;
        const rb = vp[o + 2] + (vp[o + 5] - vp[o + 2]) * fy; if (rb > 0.1 || rb < -0.1) continue;
        const cur = get(x, y, z) & ID_MASK; if (cur !== STONE && cur !== DEEP) continue;
        const r = hash32(this.s2, x0 + x, y, z0 + z) & 1023;
        if (r < 280) set(x, y, z, copper ? (cur === DEEP ? BID.deepslate_copper_ore : BID.copper_ore) : (cur === DEEP ? BID.deepslate_iron_ore : BID.iron_ore));
        else set(x, y, z, copper ? BID.granite : BID.tuff);
      }
    }
    // --- ore features and underground deposits (origins in the 3x3 neighbourhood)
    this.ores(cx, cz, get, set, sections, ensure);
    // --- underwater disks of sand, clay and gravel
    this.disks(cx, cz, get, set, heights);
    // --- structures
    const be = [];
    const blocked = []; // footprints features must avoid (pure, so neighbouring chunks agree)
    if (this.structures) {
      this.mineshafts(cx, cz, get, set, be);
      this.villages(cx, cz, get, set, be);
      this.ruinedPortal(cx, cz, get, set, be);
      this.dungeons(cx, cz, sections, set, get, be);
    }
    // --- trees, vegetation and small features
    this.decorate2(cx, cz, get, set, heights, biomes, clist);
    // --- carved surface: dirt exposed where caves removed the top block becomes the top material again
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      if (!carvedTop[z * 16 + x]) continue;
      for (let y = heights[z * 16 + x] - 1; y > heights[z * 16 + x] - 8; y--) {
        const v = get(x, y, z) & ID_MASK; if (v === 0) continue;
        if (v === BID.dirt && !(get(x, y + 1, z) & ID_MASK) && y >= SEA_LEVEL - 1 && tops[z * 16 + x] === BID.grass_block) set(x, y, z, BID.grass_block);
        break;
      }
    }
    // --- snow and ice (vanilla freeze_top_layer), using the height-adjusted temperature
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const bio = BIOMES[biomes[z * 16 + x]]; const wx = x0 + x, wz = z0 + z;
      if (bio.vtemp >= 0.15 && heights[z * 16 + x] <= 80) continue;
      let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !(get(x, y, z) & ID_MASK)) y--;
      if (y <= WORLD_MIN_Y || this.heightTemp(bio, wx, y + 1, wz) >= 0.15) continue;
      const tv = get(x, y, z), tid = tv & ID_MASK, td = BLOCKS[tid];
      if (tid === WATER) { if ((tv >>> META_SHIFT) === 0) set(x, y, z, BID.ice); continue; }
      if (tid === BID.lava || tid === BID.ice || tid === BID.packed_ice) continue;
      if (td.plant && !td.solid) { if (BLOCKS[get(x, y - 1, z) & ID_MASK].fullCube) set(x, y, z, BID.snow); continue; }
      if (td.leaves || (td.solid && td.fullCube)) set(x, y + 1, z, BID.snow);
    }
    for (let s = 0; s < SECTIONS; s++) {
      const sec = sections[s]; if (!sec) continue;
      let any = false; for (let i = 0; i < 4096; i++) if (sec[i]) { any = true; break; }
      if (!any) sections[s] = null;
    }
    return { sections, biomes, be };
  }

  // ---------- ore features (vanilla OreFeature shape; counts, sizes and heights of 1.18+ placed features) ----------
  ores(cx, cz, get, set, sections, ensure) {
    const x0 = cx * 16, z0 = cz * 16;
    const STONE = BID.stone, DEEP = BID.deepslate, GRAN = BID.granite, DIOR = BID.diorite, ANDE = BID.andesite, TUFF = BID.tuff;
    const rr = new Rand(0);
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      const bioName = this.biomeAt2(ncx * 16 + 8, ncz * 16 + 8).name;
      let fi = 0;
      const place = (name, count, size, ymin, ymax, tri, discard) => {
        const fseed = hash32(this.s2, ncx, ncz, 1000 + (fi++));
        const n = typeof count === 'function' ? count(RNG(fseed)) : count;
        const reach = size / 8 + (size / 16 * 2 + 1) / 2 + 2;
        // block ids resolved once per feature (string work per voxel is slow)
        const kind = name.endsWith('_ore') ? 1 : (name === 'granite' || name === 'diorite' || name === 'andesite') ? 2 : name === 'tuff' ? 3 : 0;
        const idS = BID[name], idD = kind === 1 ? BID['deepslate_' + name] : idS;
        for (let i = 0; i < n; i++) {
          const r = rr; r.s = hash32(fseed, i, 7, 11);
          const ox = ncx * 16 + r.int(16), oz = ncz * 16 + r.int(16);
          if (ox + reach < x0 || ox - reach > x0 + 15 || oz + reach < z0 || oz - reach > z0 + 15) continue;
          let oy; if (tri) { const k = ymax - ymin, m = k >> 1; oy = ymin + r.int(k - m + 1) + r.int(m + 1); } else oy = ymin + r.int(ymax - ymin + 1);
          if (oy - reach > WORLD_MAX_Y || oy + reach < WORLD_MIN_Y) continue;
          const f = r.next() * Math.PI, g = size / 8, sx = Math.sin(f) * g, sz = Math.cos(f) * g;
          const ax = ox + sx, bx = ox - sx, az = oz + sz, bz = oz - sz, ay = oy + r.int(3) - 2, by = oy + r.int(3) - 2;
          const dr = discard ? hash32(this.s2, ox, oy, oz) : 0;
          for (let s = 0; s < size; s++) {
            const t = s / size; const q = r.next() * size / 16; const rad = ((Math.sin(Math.PI * t) + 1) * q + 1) / 2;
            const px = ax + (bx - ax) * t, py = ay + (by - ay) * t, pz = az + (bz - az) * t;
            const lx0 = Math.max(x0, Math.floor(px - rad)), lx1 = Math.min(x0 + 15, Math.floor(px + rad));
            const lz0 = Math.max(z0, Math.floor(pz - rad)), lz1 = Math.min(z0 + 15, Math.floor(pz + rad));
            if (lx0 > lx1 || lz0 > lz1) continue;
            const y0 = Math.max(WORLD_MIN_Y + 1, Math.floor(py - rad)), y1 = Math.min(WORLD_MAX_Y, Math.floor(py + rad));
            for (let y = y0; y <= y1; y++) { const dy = (y + 0.5 - py) / rad; if (dy * dy >= 1) continue; const sec = sections[(y + 64) >> 4]; if (!sec) continue;
              for (let wx = lx0; wx <= lx1; wx++) { const dx = (wx + 0.5 - px) / rad; const rem = 1 - dx * dx - dy * dy; if (rem <= 0) continue;
                // the z span of the sphere in this row (same test as dx*dx + dy*dy + dz*dz < 1)
                const sp = Math.sqrt(rem) * rad; const za = Math.max(lz0, Math.ceil(pz - sp - 0.5)), zb = Math.min(lz1, Math.floor(pz + sp - 0.5));
                for (let wz = za; wz <= zb; wz++) { const dz = (wz + 0.5 - pz) / rad; if (dx * dx + dy * dy + dz * dz >= 1) continue;
                  const lx = wx - x0, lz = wz - z0; const si = ((y & 15) << 8) | (lz << 4) | lx; const cur = sec[si] & ID_MASK;
                  const isS = cur === STONE || cur === GRAN || cur === DIOR || cur === ANDE, isD = cur === DEEP || cur === TUFF;
                  if (!isS && !isD) continue;
                  if (discard && ((hash32(dr, wx, y, wz) & 1023) < discard * 1024)) {
                    let air = false; for (let d = 0; d < 6 && !air; d++) { const ax2 = lx + DIRS[d][0], az2 = lz + DIRS[d][2]; if (ax2 < 0 || ax2 > 15 || az2 < 0 || az2 > 15) continue; if (!(get(ax2, y + DIRS[d][1], az2) & ID_MASK)) air = true; }
                    if (air) continue;
                  }
                  if (kind === 1) sec[si] = isD ? idD : idS;
                  else if (kind === 2) { if (isS) sec[si] = idS; }
                  else if (kind === 3) { if (cur === STONE || isD) sec[si] = idS; }
                  else sec[si] = idS;
                }
              }
            }
          }
        }
      };
      const rare = (n) => (r) => r.int(n) === 0 ? 1 : 0;
      // deposits
      place('dirt', 7, 33, 0, 160, false, 0); place('gravel', 14, 33, -64, 319, false, 0);
      place('granite', rare(6), 64, 64, 128, false, 0); place('granite', 2, 64, 0, 60, false, 0);
      place('diorite', rare(6), 64, 64, 128, false, 0); place('diorite', 2, 64, 0, 60, false, 0);
      place('andesite', rare(6), 64, 64, 128, false, 0); place('andesite', 2, 64, 0, 60, false, 0);
      place('tuff', 2, 64, -64, 0, false, 0);
      // ores
      place('coal_ore', 30, 17, 136, 319, false, 0); place('coal_ore', 20, 17, 0, 192, true, 0.5);
      place('iron_ore', 90, 9, 80, 384, true, 0); place('iron_ore', 10, 9, -24, 56, true, 0); place('iron_ore', 10, 4, -64, 72, false, 0);
      place('gold_ore', 4, 9, -64, 32, true, 0.5); place('gold_ore', (r) => r.int(2), 9, -64, -48, false, 0);
      if (bioName.includes('badlands')) place('gold_ore', 50, 9, 32, 256, false, 0);
      place('redstone_ore', 4, 8, -64, 15, false, 0); place('redstone_ore', 8, 8, -96, -32, true, 0);
      place('diamond_ore', 7, 4, -144, 16, true, 0.5); place('diamond_ore', rare(9), 12, -144, 16, true, 0.7);
      place('diamond_ore', 4, 8, -144, 16, true, 1); place('diamond_ore', 2, 8, -64, -4, false, 0.5);
      place('lapis_ore', 2, 7, -32, 32, true, 0); place('lapis_ore', 4, 7, -64, 64, false, 1);
      place('copper_ore', 16, 10, -16, 112, true, 0);
      if (MOUNTAIN_BIOMES2.has(bioName)) place('emerald_ore', 100, 3, -16, 480, true, 0);
    }
  }
  // sand / clay / gravel disks on river, swamp and ocean floors (vanilla disk features)
  disks(cx, cz, get, set, heights) {
    const x0 = cx * 16, z0 = cz * 16;
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      const r = RNG(hash32(this.s2, ncx, ncz, 1200));
      const spec = [['sand', 3, 2, 6], ['clay', 1, 2, 3], ['gravel', 1, 2, 5]];
      for (const [name, count, rmin, rmax] of spec) for (let i = 0; i < count; i++) {
        const ox = ncx * 16 + r.int(16), oz = ncz * 16 + r.int(16), rad = rmin + r.int(rmax - rmin + 1);
        if (ox + rad < x0 || ox - rad > x0 + 15 || oz + rad < z0 || oz - rad > z0 + 15) continue;
        const oy = this.surfaceY(ox, oz); if (oy >= SEA_LEVEL - 1) continue;
        for (let z = Math.max(z0, oz - rad); z <= Math.min(z0 + 15, oz + rad); z++) for (let x = Math.max(x0, ox - rad); x <= Math.min(x0 + 15, ox + rad); x++) {
          if ((x - ox) * (x - ox) + (z - oz) * (z - oz) > rad * rad) continue;
          const lx = x - x0, lz = z - z0;
          for (let y = oy + 2; y >= oy - 2; y--) {
            const cur = get(lx, y, lz) & ID_MASK;
            if ((cur === BID.dirt || cur === BID.grass_block || cur === BID.sand || cur === BID.gravel || cur === BID.clay) && (get(lx, y + 1, lz) & ID_MASK) === BID.water) set(lx, y, lz, BID[name]);
          }
        }
      }
    }
  }

  // ---------- trees and vegetation ----------
  // candidate trees of one chunk with their validity decided purely from the seed
  trees2(ncx, ncz, clist) {
    const bio = this.biomeAt2(ncx * 16 + 8, ncz * 16 + 8);
    const cfg = TREES2[bio.name]; if (!cfg) return [];
    const r = RNG(hash32(this.s2, ncx, ncz, 300));
    let n = Math.floor(cfg[0]); if (r() < cfg[0] - n) n++;
    const dn = this.nPatch.n2(ncx / 6, ncz / 6); if (cfg[0] > 3) n = Math.round(n * (0.75 + 0.5 * (dn + 0.5)));
    const tot = cfg[1].reduce((a, b) => a + b[1], 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = ncx * 16 + r.int(16), z = ncz * 16 + r.int(16);
      let k = r() * tot, type = cfg[1][0][0]; for (const [t, w] of cfg[1]) { k -= w; if (k < 0) { type = t; break; } }
      const seed = hash32(this.s2, x, z, 4);
      const [y, top, b2] = this.surfaceTop(x, z);
      if (y < SEA_LEVEL - 1 || !TREES2[b2.name]) continue;
      if (top !== BID.grass_block && top !== BID.dirt && top !== BID.podzol && top !== BID.coarse_dirt && !(top === BID.snow_block && b2.name === 'grove')) continue;
      if (this.carvedAt(x, y, z, clist) || this.carvedAt(x, y - 1, z, clist)) continue;
      if (this.blockedFor(x, z, 3) || this.mineBlocked(x, y, z)) continue;
      const big = type === 'big_jungle' || type === 'dark_oak' || type === 'mega_spruce' || type === 'mega_pine';
      if (big) { let ok = true; for (const [dx, dz] of [[1, 0], [0, 1], [1, 1]]) { if (this.surfaceY(x + dx, z + dz) !== y || this.carvedAt(x + dx, y, z + dz, clist)) ok = false; } if (!ok) continue; }
      out.push({ x, y: y + 1, z, type, seed });
    }
    return out;
  }
  decorate2(cx, cz, get, set, heights, biomes, clist) {
    const x0 = cx * 16, z0 = cz * 16;
    // boulders, ice spikes (features that may cross borders, origins in the 3x3 neighbourhood)
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      const bn = this.biomeAt2(ncx * 16 + 8, ncz * 16 + 8).name; const r = RNG(hash32(this.s2, ncx, ncz, 310));
      if (bn === 'old_growth_spruce_taiga' || bn === 'old_growth_pine_taiga') for (let i = 0; i < 2; i++) {
        const ox = ncx * 16 + r.int(16), oz = ncz * 16 + r.int(16); if (r() > 0.5) continue;
        const oy = this.surfaceY(ox, oz); if (oy < SEA_LEVEL) continue;
        for (let k = 0; k < 3; k++) { const bx = ox + r.int(3) - 1, by = oy + r.int(2), bz = oz + r.int(3) - 1, rr = 1 + r() * 1.2;
          for (let y = Math.floor(by - rr); y <= by + rr; y++) for (let z = Math.floor(bz - rr); z <= bz + rr; z++) for (let x = Math.floor(bx - rr); x <= bx + rr; x++) {
            if (x < x0 || x > x0 + 15 || z < z0 || z > z0 + 15) continue; if ((x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2 > rr * rr) continue;
            const cur = get(x - x0, y, z - z0) & ID_MASK; if (cur === BID.water || cur === BID.bedrock) continue;
            set(x - x0, y, z - z0, BID.mossy_cobblestone);
          } }
      }
      if (bn === 'ice_spikes') for (let i = 0; i < 3; i++) {
        const ox = ncx * 16 + r.int(16), oz = ncz * 16 + r.int(16); const oy = this.surfaceY(ox, oz) + 1;
        const huge = r.int(60) === 0; const hgt = huge ? 30 + r.int(20) : 7 + r.int(8); const rad = huge ? 3 : 1 + r.int(2);
        for (let dy = -2; dy < hgt; dy++) { const f = 1 - Math.max(0, dy) / hgt; const rr = rad * f + 0.3;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
            if (dx * dx + dz * dz > rr * rr) continue; const x = ox + dx, z = oz + dz; if (x < x0 || x > x0 + 15 || z < z0 || z > z0 + 15) continue;
            const y = oy + dy; const cur = get(x - x0, y, z - z0) & ID_MASK; if (cur !== 0 && cur !== BID.snow && cur !== BID.snow_block && cur !== BID.dirt && cur !== BID.grass_block) continue;
            set(x - x0, y, z - z0, BID.packed_ice);
          } }
      }
    }
    // trees, applied in one global order (by origin chunk, then index) so overlaps resolve identically in every chunk
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      for (const t of this.trees2(ncx, ncz, clist)) {
        if (t.x < x0 - 8 || t.x > x0 + 23 || t.z < z0 - 8 || t.z > z0 + 23) continue;
        this.placeTree2(t, x0, z0, set, get);
      }
    }
    // ground cover (own chunk only)
    const rng = RNG(hash32(this.s2, cx, cz, 320));
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = heights[z * 16 + x]; const bio = BIOMES[biomes[z * 16 + x]];
      const topV = get(x, h, z) & ID_MASK, above = get(x, h + 1, z) & ID_MASK;
      const r1 = rng(), r2 = rng();
      if (above !== 0) continue;
      const wx = x0 + x, wz = z0 + z; const gc = GROUND2[bio.name];
      if (topV === BID.grass_block || topV === BID.podzol || topV === BID.coarse_dirt && bio.name.includes('badlands')) {
        if (gc && r1 < gc[1] && gc[2].length && topV === BID.grass_block) {
          const list = gc[2]; const f = bio.name === 'flower_forest' || bio.name === 'meadow' ? list[Math.abs(Math.floor(this.nPatch.n2(wx / 12, wz / 12) * 20)) % list.length] : list[Math.floor(r2 * list.length)];
          set(x, h + 1, z, BID[f]);
        } else if (gc && r1 < gc[1] + gc[0]) {
          const fern = /taiga|jungle|grove/.test(bio.name) && r2 < 0.4;
          set(x, h + 1, z, fern ? BID.fern : BID.short_grass);
        } else if (r1 > 0.9996 && /plains|forest|taiga|meadow/.test(bio.name)) set(x, h + 1, z, BID.pumpkin);
        else if (r1 > 0.997 && /jungle/.test(bio.name)) set(x, h + 1, z, BID.melon);
      } else if ((topV === BID.sand || topV === BID.red_sand) && (bio.name === 'desert' || bio.name.includes('badlands'))) {
        if (r1 < 0.0035) {
          let ok = true; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx < 0 || xx > 15 || zz < 0 || zz > 15 || (get(xx, h + 1, zz) & ID_MASK)) ok = false; }
          if (ok) { const n = 1 + Math.floor(r2 * 3); for (let i = 1; i <= n; i++) set(x, h + i, z, BID.cactus); }
        } else if (r1 < 0.012) set(x, h + 1, z, BID.dead_bush);
      } else if (topV === BID.terracotta || BLOCKS[topV].name.endsWith('_terracotta')) { if (r1 < 0.004) set(x, h + 1, z, BID.dead_bush); }
      // sugar cane beside water
      if ((topV === BID.grass_block || topV === BID.sand || topV === BID.dirt || topV === BID.red_sand) && h >= SEA_LEVEL - 1 && h <= SEA_LEVEL + 1 && r2 < (bio.name === 'swamp' ? 0.2 : 0.07)) {
        let water = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx >= 0 && xx < 16 && zz >= 0 && zz < 16 && (get(xx, h, zz) & ID_MASK) === BID.water) water = true; }
        if (water && !(get(x, h + 1, z) & ID_MASK)) { const n = 1 + Math.floor(r1 * 1000) % 3; for (let i = 1; i <= n; i++) set(x, h + i, z, BID.sugar_cane); }
      }
    }
  }
  // tree shapes following the vanilla trunk and foliage placers (straight/fancy/forking/giant trunks; blob, spruce, pine, mega-pine, acacia, dark-oak and jungle foliage)
  placeTree2(t, x0, z0, set, get) {
    const r = RNG(t.seed);
    const W = { oak: 'oak', fancy_oak: 'oak', swamp_oak: 'oak', birch: 'birch', tall_birch: 'birch', spruce: 'spruce', pine: 'spruce', mega_spruce: 'spruce', mega_pine: 'spruce', jungle: 'jungle', big_jungle: 'jungle', jungle_bush: 'jungle', acacia: 'acacia', dark_oak: 'dark_oak' }[t.type] || 'oak';
    const log = BID[(t.type === 'jungle_bush' ? 'jungle' : W) + '_log'], leaf = BID[W + '_leaves'];
    const logX = mkb(log, 1), logZ = mkb(log, 2);
    const P = (wx, wy, wz, v, force) => {
      const lx = wx - x0, lz = wz - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || wy < WORLD_MIN_Y || wy > WORLD_MAX_Y) return;
      const cur = get(lx, wy, lz) & ID_MASK; const d = BLOCKS[cur];
      if (force) { if (cur === 0 || d.leaves || d.replaceable && cur !== BID.water && cur !== BID.lava || d.plant || cur === BID.snow) set(lx, wy, lz, v); }
      else if (cur === 0 || (d.replaceable && cur !== BID.water && cur !== BID.lava && !d.leaves) || cur === BID.snow) set(lx, wy, lz, v);
    };
    const dirt = (wx, wz) => { const lx = wx - x0, lz = wz - z0; if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) { const c = get(lx, t.y - 1, lz) & ID_MASK; if (c === BID.grass_block || c === BID.podzol || c === BID.snow_block) set(lx, t.y - 1, lz, BID.dirt); } };
    // BlobFoliagePlacer: layers offset..offset-height, radius max(radius - 1 - i/2, 0) with random corner skipping
    const blob = (cx, cy, cz, radius, height, offset) => {
      for (let i = offset; i >= offset - height; i--) {
        const R = Math.max(radius - 1 - Math.trunc(i / 2), 0);
        for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
          if (Math.abs(dx) === R && Math.abs(dz) === R && R > 0 && (r.int(2) === 0 || i === offset)) continue;
          P(cx + dx, cy + i, cz + dz, leaf);
        }
      }
    };
    const { x, y, z } = t;
    switch (t.type) {
      case 'oak': case 'birch': case 'tall_birch': case 'jungle': case 'swamp_oak': {
        const hgt = t.type === 'oak' ? 4 + r.int(3) : t.type === 'birch' ? 5 + r.int(3) : t.type === 'tall_birch' ? 5 + r.int(3) + r.int(7) : t.type === 'swamp_oak' ? 5 + r.int(4) : 4 + r.int(9);
        for (let i = 0; i < hgt; i++) P(x, y + i, z, log, true);
        blob(x, y + hgt, z, t.type === 'swamp_oak' ? 3 : 2, 3, 0);
        dirt(x, z); break;
      }
      case 'jungle_bush': { P(x, y, z, log, true); for (let dy = 0; dy <= 2; dy++) { const R = 2 - dy; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) { if (Math.abs(dx) === R && Math.abs(dz) === R && R > 0 && r.int(2) === 0) continue; P(x + dx, y + dy, z + dz, leaf); } } dirt(x, z); break; }
      case 'fancy_oak': {
        // FancyTrunkPlacer: tall trunk with branches ending in spherical leaf clusters
        const hgt = 3 + r.int(12) + 2; const top = y + hgt;
        const clusters = [[x, top, z]];
        const nb = Math.max(1, Math.floor(1.382 + Math.pow(hgt / 13, 2)));
        for (let yy = hgt - 4; yy >= Math.floor(hgt * 0.3); yy--) for (let k = 0; k < nb; k++) {
          const ang = r() * Math.PI * 2, len = (hgt * 0.4) * (0.5 + r() * 0.6) * (1 - Math.abs(yy - hgt * 0.6) / hgt);
          const ex = Math.round(x + Math.cos(ang) * len), ez = Math.round(z + Math.sin(ang) * len), ey = y + yy + 1;
          clusters.push([ex, ey, ez]);
          const steps = Math.max(Math.abs(ex - x), Math.abs(ez - z));
          const by = Math.max(y + Math.floor(hgt * 0.3), ey - Math.round(len * 0.3));
          for (let s = 1; s <= steps; s++) { const px = Math.round(x + (ex - x) * s / steps), pz = Math.round(z + (ez - z) * s / steps), py = Math.round(by + (ey - by) * s / steps); P(px, py, pz, Math.abs(ex - x) > Math.abs(ez - z) ? logX : logZ, true); }
        }
        for (const [cx2, cy2, cz2] of clusters) for (let dy = 0; dy < 5; dy++) { const R = dy === 0 || dy === 4 ? 2 : 3; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) { if (dx * dx + dz * dz > R * R - 0.5) continue; P(cx2 + dx, cy2 + dy - 1, cz2 + dz, leaf); } }
        for (let i = 0; i < hgt; i++) P(x, y + i, z, log, true);
        dirt(x, z); break;
      }
      case 'spruce': {
        // StraightTrunkPlacer(5, 2, 1) + SpruceFoliagePlacer(radius 2-3, offset 0-2, trunk cut 1-2)
        const hgt = 5 + r.int(3) + r.int(2), radius = 2 + r.int(2), offset = r.int(3), fh = Math.max(4, hgt - 1 - r.int(2));
        let i = r.int(2), j = 1, k = 0; const top = y + hgt;
        for (let l = offset; l >= -fh; l--) {
          for (let dx = -i; dx <= i; dx++) for (let dz = -i; dz <= i; dz++) { if (i > 0 && Math.abs(dx) === i && Math.abs(dz) === i) continue; P(x + dx, top + l, z + dz, leaf); }
          if (i >= j) { i = k; k = 1; j = Math.min(j + 1, radius); } else i++;
        }
        for (let q = 0; q < hgt; q++) P(x, y + q, z, log, true);
        dirt(x, z); break;
      }
      case 'pine': {
        // StraightTrunkPlacer(6, 4, 0) + PineFoliagePlacer(radius 1, offset 1, height 3-4)
        const hgt = 6 + r.int(5), fh = 3 + r.int(2), radius = 1 + r.int(2), offset = 1; let i = 0; const top = y + hgt;
        for (let l = offset; l >= offset - fh; l--) {
          for (let dx = -i; dx <= i; dx++) for (let dz = -i; dz <= i; dz++) { if (i > 0 && Math.abs(dx) === i && Math.abs(dz) === i) continue; P(x + dx, top + l, z + dz, leaf); }
          if (i >= 1 && l === offset - fh + 1) i--; else if (i < radius) i++;
        }
        for (let q = 0; q < hgt; q++) P(x, y + q, z, log, true);
        dirt(x, z); break;
      }
      case 'mega_spruce': case 'mega_pine': {
        const hgt = 13 + r.int(2) + r.int(14);
        const crown = t.type === 'mega_pine' ? 3 + r.int(3) : 13 + r.int(4);
        for (let yy = y + hgt; yy >= y + hgt - crown; yy--) {
          const d = y + hgt - yy; const R = Math.min(t.type === 'mega_pine' ? 3 : 4, Math.floor(Math.sqrt(d * 1.3)) + (d > 2 && d % 2 ? 1 : 0));
          // radius 0 is the 2x2 cap over the 2x2 trunk (the tip leaves above rest on it)
          for (let dx = -R; dx <= R + 1; dx++) for (let dz = -R; dz <= R + 1; dz++) { const ex = dx - 0.5, ez = dz - 0.5; if (R > 0 && ex * ex + ez * ez > (R + 0.5) * (R + 0.5)) continue; P(x + dx, yy, z + dz, leaf); }
        }
        P(x, y + hgt + 1, z, leaf); P(x + 1, y + hgt + 1, z + 1, leaf);
        for (let i = 0; i < hgt; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y + i, z + dz, log, true);
        for (let dz = -2; dz <= 3; dz++) for (let dx = -2; dx <= 3; dx++) { if (r.int(3)) continue; const lx = x + dx - x0, lz = z + dz - z0; if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16 && (get(lx, y - 1, lz) & ID_MASK) === BID.grass_block) set(lx, y - 1, lz, BID.podzol); }
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dirt(x + dx, z + dz);
        break;
      }
      case 'big_jungle': {
        const hgt = 10 + r.int(20);
        for (let dy = -2; dy <= 1; dy++) { const R = dy < 0 ? 4 : 3 - dy; for (let dx = -R; dx <= R + 1; dx++) for (let dz = -R; dz <= R + 1; dz++) { const ex = dx - 0.5, ez = dz - 0.5; if (ex * ex + ez * ez > (R + 0.6) * (R + 0.6)) continue; P(x + dx, y + hgt + dy, z + dz, leaf); } }
        for (let b = 0; b < 3; b++) {
          const by = y + hgt - 4 - r.int(6) - b * 3; if (by <= y + 3) break; const ang = r() * Math.PI * 2;
          const ex = x + Math.round(Math.cos(ang) * 3), ez = z + Math.round(Math.sin(ang) * 3);
          for (let s = 1; s <= 3; s++) P(Math.round(x + (ex - x) * s / 3), by + (s > 1 ? 1 : 0), Math.round(z + (ez - z) * s / 3), Math.abs(ex - x) > Math.abs(ez - z) ? logX : logZ, true);
          for (let dy = 0; dy <= 1; dy++) { const R = 2 - dy; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) if (Math.abs(dx) + Math.abs(dz) <= R + 1) P(ex + dx, by + 1 + dy, ez + dz, leaf); }
        }
        for (let i = 0; i < hgt; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y + i, z + dz, log, true);
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dirt(x + dx, z + dz);
        break;
      }
      case 'dark_oak': {
        // DarkOakTrunkPlacer + DarkOakFoliagePlacer: 2x2 trunk leaning one way, wide flat crown
        const hgt = 6 + r.int(3) + r.int(2); const dir = r.int(4); const lean = hgt - r.int(4); let lx = x, lz = z;
        for (let i = 0; i < hgt; i++) { if (i >= lean && r.int(3) && i < hgt - 1) { lx += DIRS[dir][0]; lz += DIRS[dir][2]; } for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(lx + dx, y + i, lz + dz, log, true); }
        const ty = y + hgt;
        for (let dy = -1; dy <= 1; dy++) { const R = dy === 1 ? 2 : 3; for (let dx = -R; dx <= R + 1; dx++) for (let dz = -R; dz <= R + 1; dz++) { const ex = dx - 0.5, ez = dz - 0.5; if (ex * ex + ez * ez > (R + 0.7) * (R + 0.7)) continue; P(lx + dx, ty + dy, lz + dz, leaf); } }
        for (let k = 0; k < 4; k++) { const bx = lx + r.int(4) - 1, bz = lz + r.int(4) - 1; for (let dy = -2; dy <= -1; dy++) P(bx, ty + dy, bz, log, true); }
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dirt(x + dx, z + dz);
        break;
      }
      case 'acacia': {
        // ForkingTrunkPlacer + AcaciaFoliagePlacer
        const hgt = 5 + r.int(3) + r.int(3); const dir = r.int(4); const bendAt = hgt - r.int(4) - 1; const bendLen = 3 - r.int(3);
        let px = x, pz = z, top = y;
        for (let i = 0; i < hgt; i++) { if (i >= bendAt && i < bendAt + bendLen) { px += DIRS[dir][0]; pz += DIRS[dir][2]; } P(px, y + i, pz, log, true); top = y + i; }
        const canopy = (cx2, cy2, cz2) => { for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue; if (Math.abs(dx) + Math.abs(dz) > 5) continue; P(cx2 + dx, cy2, cz2 + dz, leaf); } for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(cx2 + dx, cy2 + 1, cz2 + dz, leaf); };
        canopy(px, top + 1, pz);
        if (r.int(3)) { const d2 = (dir + 1 + r.int(3)) & 3; if (d2 !== dir) { let qx = x, qz = z; const start = bendAt - 1 - r.int(2); const len = 1 + r.int(3); let qy = y + start; for (let i = 0; i < len + 1; i++) { qx += DIRS[d2][0]; qz += DIRS[d2][2]; qy++; P(qx, qy, qz, log, true); } canopy(qx, qy + 1, qz); } }
        dirt(x, z); break;
      }
    }
    return true;
  }
  // growTree (saplings) uses the same shapes
  placeTree(t, x0, z0, set, get) { const tt = Object.assign({}, t); if (tt.type === 'oak' && RNG(t.seed)() < 0.1) tt.type = 'fancy_oak'; return this.placeTree2(tt, x0, z0, set, get); }

  // ---------- structure footprints that trees, spawn and other features must avoid ----------
  blockedFor(x, z, margin) {
    if (!this.structures) return false;
    for (const v of this.villagesNear(x - 80, z - 80, x + 80, z + 80)) for (const p of v.pieces.concat(v.streets)) if (x >= p.x0 - margin && x <= p.x1 + margin && z >= p.z0 - margin && z <= p.z1 + margin) return true;
    const rp = this.portalAt(Math.floor(x / 16 / 40), Math.floor(z / 16 / 40)); // region of this column
    if (rp && x >= rp.x0 - margin && x <= rp.x1 + margin && z >= rp.z0 - margin && z <= rp.z1 + margin) return true;
    return false;
  }

  mineBlocked(x, y, z) {
    if (!this.structures) return false;
    for (let ccz = (z >> 4) - 6; ccz <= (z >> 4) + 6; ccz++) for (let ccx = (x >> 4) - 6; ccx <= (x >> 4) + 6; ccx++) {
      const m = this.mineshaftAt(ccx, ccz); if (!m || x < m.x0 - 1 || x > m.x1 + 1 || z < m.z0 - 1 || z > m.z1 + 1) continue;
      for (const p of m.pieces) if (x >= p.x0 - 1 && x <= p.x1 + 1 && z >= p.z0 - 1 && z <= p.z1 + 1 && y >= p.y0 - 2 && y <= p.y1 + 2) return true;
    }
    return false;
  }
  // ---------- villages ----------
  // vanilla placement: spacing 34, separation 8 chunks (random spread), salt 10387312
  villageAt(rx, rz) {
    const k = KEY2(rx, rz); if (this.vill.has(k)) return this.vill.get(k);
    const r = RNG(hash32(this.s2, rx, rz, 10387312));
    const ccx = rx * 34 + r.int(26), ccz = rz * 34 + r.int(26);
    const cx = ccx * 16 + 8, cz = ccz * 16 + 8;
    const bn = this.biomeAt2(cx, cz).name;
    const style = (bn === 'plains' || bn === 'sunflower_plains' || bn === 'meadow') ? 'plains' : bn === 'desert' ? 'desert' : (bn === 'savanna' || bn === 'savanna_plateau') ? 'savanna' : bn === 'taiga' ? 'taiga' : bn === 'snowy_plains' ? 'snowy' : null;
    let v = null;
    const cy = this.surfaceY(cx, cz);
    if (this.structures && style && cy >= SEA_LEVEL) {
      let lo = cy, hi = cy; for (let a = 0; a < 8; a++) { const yy = this.surfaceY(cx + Math.round(Math.cos(a * Math.PI / 4) * 24), cz + Math.round(Math.sin(a * Math.PI / 4) * 24)); lo = Math.min(lo, yy); hi = Math.max(hi, yy); }
      if (hi - lo <= 22 && lo >= SEA_LEVEL - 1) v = this.layoutVillage(r, cx, cy, cz, style);
    }
    this.vill.set(k, v); return v;
  }
  villagesNear(x0, z0, x1, z1) {
    const out = []; const R = 34 * 16;
    for (let rz = Math.floor((z0 - 100) / R); rz <= Math.floor((z1 + 100) / R); rz++) for (let rx = Math.floor((x0 - 100) / R); rx <= Math.floor((x1 + 100) / R); rx++) {
      const v = this.villageAt(rx, rz); if (v && v.x1 >= x0 && v.x0 <= x1 && v.z1 >= z0 && v.z0 <= z1) out.push(v);
    }
    return out;
  }
  layoutVillage(r, cx, cy, cz, style) {
    const pieces = []; const streets = [];
    const overlaps = (a) => pieces.some(p => a.x0 <= p.x1 + 1 && a.x1 >= p.x0 - 1 && a.z0 <= p.z1 + 1 && a.z1 >= p.z0 - 1) || streets.some(s => a.x0 <= s.x1 && a.x1 >= s.x0 && a.z0 <= s.z1 && a.z1 >= s.z0);
    // meeting point: a well
    pieces.push({ kind: 'well', x0: cx - 2, z0: cz - 2, x1: cx + 3, z1: cz + 3, y: this.surfaceY(cx, cz), door: 0 });
    const addStreet = (sx, sz, dir, len, depth) => {
      const d = DIRS[dir]; const ex = sx + d[0] * len, ez = sz + d[2] * len;
      const s = { x0: Math.min(sx, ex) - (d[0] ? 0 : 1), x1: Math.max(sx, ex) + (d[0] ? 0 : 1), z0: Math.min(sz, ez) - (d[2] ? 0 : 1), z1: Math.max(sz, ez) + (d[2] ? 0 : 1) };
      streets.push(s);
      // plots on both sides
      for (let along = 4; along < len - 2; along += 0) {
        let placed = false;
        for (const side of [1, -1]) {
          const kindR = r(); const kind = kindR < 0.34 ? 'small_house' : kindR < 0.6 ? 'house' : kindR < 0.72 ? 'big_house' : kindR < 0.87 ? 'farm' : kindR < 0.95 ? 'lamp' : 'pen';
          const [w, dd] = { small_house: [5, 5], house: [7, 6], big_house: [9, 7], farm: [9, 7], lamp: [1, 1], pen: [7, 7] }[kind];
          const perp = dir < 2 ? [side, 0] : [0, side]; // dir 0/1 is along z
          const ax = sx + d[0] * (along + (w >> 1)), az = sz + d[2] * (along + (w >> 1));
          const off = 2 + (dd >> 1);
          const bx = ax + perp[0] * off, bz = az + perp[1] * off;
          const hwX = dir < 2 ? dd >> 1 : w >> 1, hwZ = dir < 2 ? w >> 1 : dd >> 1;
          const p = { kind, x0: bx - hwX, x1: bx - hwX + (dir < 2 ? dd : w) - 1, z0: bz - hwZ, z1: bz - hwZ + (dir < 2 ? w : dd) - 1, door: dir < 2 ? (side > 0 ? 2 : 3) : (side > 0 ? 0 : 1) };
          // door faces the street: door direction = from the house towards the street
          p.door = dir < 2 ? (side > 0 ? 2 : 3) : (side > 0 ? 0 : 1);
          if (overlaps(p)) continue;
          const yc = this.surfaceY(bx, bz); let lo = yc, hi = yc;
          for (const [qx, qz] of [[p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1]]) { const yy = this.surfaceY(qx, qz); lo = Math.min(lo, yy); hi = Math.max(hi, yy); }
          if (yc < SEA_LEVEL || lo < SEA_LEVEL - 1 || hi - lo > 6) continue;
          p.y = yc; p.seed = hash32(this.s2, bx, bz, 4242); pieces.push(p); placed = true;
        }
        along += placed ? 10 : 4;
      }
      if (depth < 2) {
        if (r() < 0.75) { const nd = dir < 2 ? 2 + r.int(2) : r.int(2); addStreet(ex, ez, nd, 14 + r.int(16), depth + 1); }
        if (r() < 0.4) { const at = 8 + r.int(Math.max(1, len - 12)); const nd = dir < 2 ? 2 + r.int(2) : r.int(2); addStreet(sx + d[0] * at, sz + d[2] * at, nd, 12 + r.int(14), depth + 1); }
      }
    };
    for (let dir = 0; dir < 4; dir++) if (dir === 0 || r() < 0.8) addStreet(cx + (dir === 3 ? 4 : dir === 2 ? -3 : 0), cz + (dir === 1 ? 4 : dir === 0 ? -3 : 0), dir, 16 + r.int(20), 0);
    let x0 = cx, x1 = cx, z0 = cz, z1 = cz;
    for (const a of pieces.concat(streets)) { x0 = Math.min(x0, a.x0); x1 = Math.max(x1, a.x1); z0 = Math.min(z0, a.z0); z1 = Math.max(z1, a.z1); }
    return { style, cx, cy, cz, pieces, streets, x0: x0 - 2, x1: x1 + 2, z0: z0 - 2, z1: z1 + 2 };
  }
  villages(cx, cz, get, set, be) {
    const x0 = cx * 16, z0 = cz * 16;
    for (const v of this.villagesNear(x0, z0, x0 + 15, z0 + 15)) {
      const S = VILLAGE_STYLES[v.style];
      // streets: dirt path on the terrain surface, plank bridges over water
      for (const s of v.streets) for (let z = Math.max(z0, s.z0); z <= Math.min(z0 + 15, s.z1); z++) for (let x = Math.max(x0, s.x0); x <= Math.min(x0 + 15, s.x1); x++) {
        if (v.pieces.some(p => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1)) continue;
        const lx = x - x0, lz = z - z0; let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !B_SOLID[get(lx, y, lz) & ID_MASK] && (get(lx, y, lz) & ID_MASK) !== BID.water) y--;
        const cur = get(lx, y, lz) & ID_MASK;
        if (cur === BID.water) { set(lx, y, lz, BID[S.planks]); continue; }
        if (BLOCKS[cur].leaves || cur === BID[S.log]) continue;
        set(lx, y, lz, S.path === 'dirt_path' ? BID.dirt_path : BID[S.path]);
        for (let k = 1; k <= 2; k++) { const a = get(lx, y + k, lz) & ID_MASK; if (a && (BLOCKS[a].plant || BLOCKS[a].replaceable || a === BID.snow)) set(lx, y + k, lz, 0); }
      }
      for (const p of v.pieces) {
        if (p.x1 < x0 || p.x0 > x0 + 15 || p.z1 < z0 || p.z0 > z0 + 15) continue;
        buildVillagePiece(this, p, S, x0, z0, get, set, be);
      }
    }
  }

  // ---------- mineshafts (structure of vanilla MineshaftPieces: room, corridors with supports, crossings, stairs) ----------
  mineshaftAt(ccx, ccz) {
    const k = KEY2(ccx, ccz); if (this.mine.has(k)) return this.mine.get(k);
    let m = null;
    const r = RNG(hash32(this.s2, ccx, ccz, 0x6d696e65));
    if (r() < 0.004) {
      const P = this.prelim(ccx * 16 + 8, ccz * 16 + 8);
      const bad = this.biomeAt2(ccx * 16 + 8, ccz * 16 + 8).name.includes('badlands');
      const y = -40 + r.int(Math.max(1, Math.min(80, Math.floor(P) - 10 + 40)));
      const pieces = [];
      const room = { t: 'room', x0: ccx * 16 + 2, y0: y, z0: ccz * 16 + 2, x1: ccx * 16 + 2 + 7 + r.int(6), y1: y + 4 + r.int(6), z1: ccz * 16 + 2 + 7 + r.int(6) };
      pieces.push(room);
      const sx = room.x0, sz = room.z0;
      const coll = (b) => pieces.some(p => b.x0 <= p.x1 && b.x1 >= p.x0 && b.y0 <= p.y1 && b.y1 >= p.y0 && b.z0 <= p.z1 && b.z1 >= p.z0);
      const grow = (x, y, z, dir, depth) => {
        if (depth > 8 || Math.abs(x - sx) > 80 || Math.abs(z - sz) > 80 || y < -58) return;
        const k2 = r.int(100); let b, t;
        const d = DIRS[dir];
        const box = (len, h, w) => { // box starting at (x,y,z) going `dir`, width w centred
          const hw = w >> 1; const ex = x + d[0] * (len - 1), ez = z + d[2] * (len - 1);
          return { x0: Math.min(x, ex) - (d[0] ? 0 : hw), x1: Math.max(x, ex) + (d[0] ? 0 : hw), y0: y, y1: y + h - 1, z0: Math.min(z, ez) - (d[2] ? 0 : hw), z1: Math.max(z, ez) + (d[2] ? 0 : hw) };
        };
        if (k2 < 70) { const n = 2 + r.int(3); b = box(n * 5, 3, 3); t = 'corridor'; b.rails = r.int(3) === 0; b.spider = r.int(23) === 0; b.n = n; }
        else if (k2 < 80) { b = box(9, 8, 3); b.y0 = y - 5; b.y1 = y + 2; t = 'stairs'; }
        else { b = box(5, r.int(4) === 0 ? 7 : 3, 5); t = 'crossing'; }
        if (coll(b)) return;
        // pieces in water (aquifers or below oceans) are skipped, like vanilla's liquid check
        const mx = (b.x0 + b.x1) >> 1, mz = (b.z0 + b.z1) >> 1, my = b.y1 + 1;
        if (this.aqWet(mx, my, mz) || this.prelim(mx, mz) < my + 4) return;
        b.t = t; b.dir = dir; b.seed = hash32(this.s2, b.x0, b.y0, b.z0); pieces.push(b);
        const endX = d[0] > 0 ? b.x1 + 1 : d[0] < 0 ? b.x0 - 1 : x, endZ = d[2] > 0 ? b.z1 + 1 : d[2] < 0 ? b.z0 - 1 : z;
        const ny = t === 'stairs' ? y - 5 : y;
        if (t === 'crossing') {
          const cxm = (b.x0 + b.x1) >> 1, czm = (b.z0 + b.z1) >> 1;
          for (const nd of [dir, dir < 2 ? 2 : 0, dir < 2 ? 3 : 1]) { const dd = DIRS[nd]; grow(cxm + dd[0] * 3, y, czm + dd[2] * 3, nd, depth + 1); }
        } else {
          const k3 = r.int(4);
          if (k3 === 0 && t === 'corridor') { const nd = dir < 2 ? 2 + r.int(2) : r.int(2); const dd = DIRS[nd]; const mxx = d[0] > 0 ? b.x1 - 1 : d[0] < 0 ? b.x0 + 1 : x, mzz = d[2] > 0 ? b.z1 - 1 : d[2] < 0 ? b.z0 + 1 : z; grow(mxx + dd[0] * 2, ny, mzz + dd[2] * 2, nd, depth + 1); }
          else grow(endX, ny, endZ, dir, depth + 1);
          if (t === 'corridor' && r.int(3) === 0) { const nd = dir < 2 ? 2 + r.int(2) : r.int(2); const dd = DIRS[nd]; const at = 2 + r.int(Math.max(1, b.n * 5 - 4)); grow(x + d[0] * at + dd[0] * 2, y, z + d[2] * at + dd[2] * 2, nd, depth + 1); }
        }
      };
      // exits from the room on each side
      for (let dir = 0; dir < 4; dir++) {
        const along = dir < 2 ? room.x0 + 1 + r.int(Math.max(1, room.x1 - room.x0 - 2)) : room.z0 + 1 + r.int(Math.max(1, room.z1 - room.z0 - 2));
        const ex = dir < 2 ? along : dir === 2 ? room.x0 - 1 : room.x1 + 1, ez = dir < 2 ? (dir === 0 ? room.z0 - 1 : room.z1 + 1) : along;
        grow(ex, room.y0 + 1, ez, dir, 1);
      }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of pieces) { x0 = Math.min(x0, p.x0); x1 = Math.max(x1, p.x1); z0 = Math.min(z0, p.z0); z1 = Math.max(z1, p.z1); }
      m = { pieces, x0, x1, z0, z1, wood: bad ? 'dark_oak' : 'oak' };
    }
    this.mine.set(k, m); return m;
  }
  mineshafts(cx, cz, get, set, be) {
    const x0 = cx * 16, z0 = cz * 16;
    for (let ccz = cz - 6; ccz <= cz + 6; ccz++) for (let ccx = cx - 6; ccx <= cx + 6; ccx++) {
      const m = this.mineshaftAt(ccx, ccz); if (!m || m.x1 < x0 || m.x0 > x0 + 15 || m.z1 < z0 || m.z0 > z0 + 15) continue;
      const planks = BID[m.wood + '_planks'], fence = BID[m.wood + '_fence'];
      const inC = (x, z) => x >= x0 && x <= x0 + 15 && z >= z0 && z <= z0 + 15;
      const S = (x, y, z, v) => { if (inC(x, z) && (get(x - x0, y, z - z0) & ID_MASK) !== BID.bedrock) set(x - x0, y, z - z0, v); };
      const G = (x, y, z) => inC(x, z) ? get(x - x0, y, z - z0) & ID_MASK : 1;
      for (const p of m.pieces) {
        if (p.x1 < x0 || p.x0 > x0 + 15 || p.z1 < z0 || p.z0 > z0 + 15) continue;
        const H = (x, y, z, k) => hash32(p.seed, x, y * 31 + k, z) / 4294967296;
        if (p.t === 'room') {
          for (let y = p.y0; y <= p.y1; y++) for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) S(x, y, z, y === p.y0 ? BID.dirt : 0);
          continue;
        }
        if (p.t === 'stairs') {
          const d = DIRS[p.dir];
          for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
            const along = d[0] ? (d[0] > 0 ? x - p.x0 : p.x1 - x) : (d[2] > 0 ? z - p.z0 : p.z1 - z);
            const fl = along < 2 ? p.y1 - 2 : along > 6 ? p.y0 : p.y1 - 2 - (along - 2);
            for (let y = fl; y <= fl + 2; y++) S(x, y, z, 0);
            if (!B_SOLID[G(x, fl - 1, z)]) S(x, fl - 1, z, planks);
          }
          continue;
        }
        for (let y = p.y0; y <= p.y1; y++) for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
          if (p.t === 'crossing' && p.y1 - p.y0 > 3 && y === p.y0 + 3 && !(x === p.x0 || x === p.x1 || z === p.z0 || z === p.z1)) { S(x, y, z, planks); continue; }
          S(x, y, z, 0);
        }
        // floor bridges where the corridor crosses caves
        for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) { const b = G(x, p.y0 - 1, z); if (b === 0 || b === BID.water || b === BID.lava) S(x, p.y0 - 1, z, planks); }
        if (p.t === 'crossing') { if (p.y1 - p.y0 > 3) for (const [qx, qz] of [[p.x0 + 1, p.z0 + 1], [p.x1 - 1, p.z0 + 1], [p.x0 + 1, p.z1 - 1], [p.x1 - 1, p.z1 - 1]]) for (let y = p.y0; y <= p.y1; y++) S(qx, y, qz, planks); continue; }
        // corridor: supports every 5 blocks, rails, cobwebs, chests, rare cave-spider room (spawner)
        const d = DIRS[p.dir]; const len = p.n * 5;
        for (let i = 0; i < len; i++) {
          const bx = d[0] ? (d[0] > 0 ? p.x0 + i : p.x1 - i) : (p.x0 + p.x1) >> 1, bz = d[2] ? (d[2] > 0 ? p.z0 + i : p.z1 - i) : (p.z0 + p.z1) >> 1;
          const sx = d[0] ? 0 : 1, sz = d[2] ? 0 : 1; // perpendicular axis
          if (i % 5 === 2) { S(bx - sx, p.y0, bz - sz, fence); S(bx - sx, p.y0 + 1, bz - sz, fence); S(bx + sx, p.y0, bz + sz, fence); S(bx + sx, p.y0 + 1, bz + sz, fence); for (let k = -1; k <= 1; k++) S(bx + sx * k, p.y0 + 2, bz + sz * k, planks); }
          else for (let k = -1; k <= 1; k++) { if (H(bx + sx * k, p.y0 + 2, bz + sz * k, 1) < (p.spider ? 0.6 : 0.08)) S(bx + sx * k, p.y0 + 2, bz + sz * k, BID.cobweb); }
          if (p.rails && H(bx, p.y0, bz, 2) < 0.7 && i % 5 !== 2) S(bx, p.y0, bz, mkb(BID.rail, d[0] ? 1 : 0));
          if (i % 5 !== 2 && H(bx, p.y0, bz, 3) < 0.01) { const k = H(bx, p.y0, bz, 4) < 0.5 ? -1 : 1; const qx = bx + sx * k, qz = bz + sz * k; if (inC(qx, qz)) { S(qx, p.y0, qz, mkb(BID.chest, 0)); be.push({ type: 'chest', x: qx, y: p.y0, z: qz, loot: 'abandoned_mineshaft', lootSeed: hash32(this.s2, qx, p.y0, qz) }); } }
          if (p.spider && i === (len >> 1) && inC(bx, bz)) { S(bx, p.y0, bz, BID.spawner); be.push({ type: 'spawner', x: bx, y: p.y0, z: bz, mob: 'spider', delay: 20 }); }
        }
      }
    }
  }

  // ---------- ruined portals (spacing 40, separation 15 chunks); kept inside their chunk ----------
  portalAt(rx, rz) {
    const k = KEY2(rx + 300000, rz); if (this.mine.has(k)) return this.mine.get(k);
    let p = null;
    const r = RNG(hash32(this.s2, rx, rz, 34222645));
    const ccx = rx * 40 + r.int(25), ccz = rz * 40 + r.int(25);
    if (this.structures) {
      const ox = ccx * 16 + 4 + r.int(4), oz = ccz * 16 + 4 + r.int(4);
      const bio = this.biomeAt2(ox + 3, oz + 3); const y = this.surfaceY(ox + 3, oz + 3);
      const under = r() < 0.3 && y > -20; const flat = r() < 0.25;
      p = { ccx, ccz, x0: ccx * 16 + 1, x1: ccx * 16 + 14, z0: ccz * 16 + 1, z1: ccz * 16 + 14, ox, oz, y: under && y > SEA_LEVEL ? y - 3 - r.int(4) : y + 1, axisX: r() < 0.5, flat, seed: hash32(this.s2, ccx, ccz, 51), mossy: bio.name.includes('jungle') || bio.name === 'swamp', desert: bio.name === 'desert' };
    }
    this.mine.set(k, p); return p;
  }
  ruinedPortal(cx, cz, get, set, be) {
    const p = this.portalAt(Math.floor(cx / 40), Math.floor(cz / 40)); if (!p || p.ccx !== cx || p.ccz !== cz) return;
    const x0 = cx * 16, z0 = cz * 16; const R = (k) => hash32(p.seed, k, 3, 7) / 4294967296;
    let n = 0; const S = (x, y, z, v) => { const lx = x - x0, lz = z - z0; if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < WORLD_MIN_Y + 1) return; set(lx, y, lz, v); };
    const Gt = (x, y, z) => get(x - x0, y, z - z0) & ID_MASK;
    const fy = p.y;
    // netherrack and magma patch around the base, replacing the surface
    for (let dz = -4; dz <= 7; dz++) for (let dx = -4; dx <= 7; dx++) {
      const x = p.ox + dx, z = p.oz + dz; const dist = Math.hypot(dx - 1.5, dz - 1.5); if (R(n++) * 5.5 < dist - 1) continue;
      let y = fy + 3; while (y > fy - 6 && !B_SOLID[Gt(x, y, z)]) y--;
      if (y <= fy - 6) continue;
      const v = R(n++); S(x, y, z, v < 0.08 ? BID.magma_block : v < 0.16 && !p.desert ? (p.mossy ? BID.mossy_cobblestone : BID.cobblestone) : BID.netherrack);
      if (v > 0.985 && !(Gt(x, y + 1, z))) S(x, y + 1, z, BID.fire);
    }
    // the frame: 4 wide, 5 tall (standing, or fallen flat), with gaps and crying obsidian
    for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) {
      const edge = a === 0 || a === 3 || b === 0 || b === 4; const x = p.flat ? p.ox + a : p.axisX ? p.ox + a : p.ox + 1, z = p.flat ? p.oz + b : p.axisX ? p.oz + 1 : p.oz + a, y = p.flat ? fy : fy + b;
      if (!edge) { if (!p.flat) S(x, y, z, 0); continue; }
      const v = R(n++); if (v < 0.18) continue;
      S(x, y, z, v < 0.3 ? BID.crying_obsidian : BID.obsidian);
      if (p.flat) for (let k = 1; k < 4; k++) S(x, fy - k, z, BID.netherrack);
    }
    if (!p.flat) for (let a = -1; a <= 4; a++) { const x = p.axisX ? p.ox + a : p.ox + 1, z = p.axisX ? p.oz + 1 : p.oz + a; if (!B_SOLID[Gt(x, fy - 1, z)]) S(x, fy - 1, z, BID.netherrack); }
    // chest and the occasional gold block
    const chx = p.ox + (p.axisX ? 1 : 3), chz = p.oz + (p.axisX ? 3 : 1);
    S(chx, fy, chz, mkb(BID.chest, p.axisX ? 1 : 3)); be.push({ type: 'chest', x: chx, y: fy, z: chz, loot: LOOT_PORTAL, lootSeed: hash32(this.s2, chx, fy, chz) });
    if (R(n++) < 0.4) { const gx = p.ox + (p.axisX ? 3 : -1), gz = p.oz + (p.axisX ? -1 : 3); S(gx, fy, gz, BID.gold_block); }
    if (!p.desert && R(n++) < 0.3) S(p.ox - 2, fy - 1, p.oz + 2, BID.lava);
  }

  // ---------- spawn point: solid, dry, open ground near the origin, outside trees and structures ----------
  findSpawn() {
    if (this.flat) return { x: 0, y: -60, z: 0 };
    const cache = new Map(); let checks = 0;
    for (let rad = 0; rad <= 2048; rad += 16) {
      const steps = rad === 0 ? 1 : Math.max(8, Math.round(rad / 6));
      for (let a = 0; a < steps; a++) {
        const x = Math.round(Math.cos(a / steps * Math.PI * 2) * rad), z = Math.round(Math.sin(a / steps * Math.PI * 2) * rad);
        const [y, top, bio] = this.surfaceTop(x, z);
        if (y < SEA_LEVEL || y > 150) continue;
        if (/ocean|river|peaks|slopes|stony_shore/.test(bio.name)) continue;
        if (!(top === BID.grass_block || top === BID.sand || top === BID.snow_block || top === BID.podzol || top === BID.coarse_dirt || top === BID.red_sand)) continue;
        if (this.steepAt(x, z) > 2) continue;
        const cl = this.carverList(x - 1, z - 1, x + 1, z + 1);
        let bad = false;
        for (let dz = -1; dz <= 1 && !bad; dz++) for (let dx = -1; dx <= 1 && !bad; dx++) { const yy = this.surfaceY(x + dx, z + dz); if (Math.abs(yy - y) > 1) bad = true; for (let k = 0; k < 3 && !bad; k++) if (this.carvedAt(x + dx, yy - k, z + dz, cl)) bad = true; }
        if (bad || this.blockedFor(x, z, 4)) continue;
        // no tree trunk or canopy on the spot
        for (let ncz = (z >> 4) - 1; ncz <= (z >> 4) + 1 && !bad; ncz++) for (let ncx = (x >> 4) - 1; ncx <= (x >> 4) + 1 && !bad; ncx++) for (const t of this.trees2(ncx, ncz, cl)) if (Math.abs(t.x - x) <= 4 && Math.abs(t.z - z) <= 4) { bad = true; break; }
        if (bad) continue;
        if (checks++ < 48 && !this.spawnBlocksOk(x, y + 1, z, cache)) continue;
        return { x, y: y + 1, z };
      }
    }
    return { x: 0, y: Math.max(SEA_LEVEL + 1, this.surfaceY(0, 0) + 1), z: 0 };
  }
  // the chosen spot checked against the generated blocks: boulders and ice spikes are placed after the surface,
  // so the column sampler alone cannot see them. Solid dry ground below, two blocks of air, no lava close by.
  spawnBlocksOk(x, y, z, cache) {
    const at = (bx, by, bz) => {
      const cx = bx >> 4, cz = bz >> 4, k = cx + ',' + cz; let r = cache.get(k); if (!r) { r = this.generate(0, cx, cz); cache.set(k, r); }
      const sec = r.sections[(by - WORLD_MIN_Y) >> 4]; return sec ? sec[(((by - WORLD_MIN_Y) & 15) << 8) | ((bz & 15) << 4) | (bx & 15)] & ID_MASK : 0;
    };
    const below = BLOCKS[at(x, y - 1, z)];
    if (!below.solid || below.fluid || below.leaves || /_log$/.test(below.name)) return false;
    for (let dy = 0; dy <= 1; dy++) { const b = BLOCKS[at(x, y + dy, z)]; if (b.solid || b.fluid) return false; }
    for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (BLOCKS[at(x + dx, y + dy, z + dz)].fluid === 'lava') return false;
    return true;
  }
  // biome ids of a chunk (used when a saved chunk is loaded)
  biomesFor(cx, cz) { if (this.flat) return new Uint8Array(256).fill(BIO.plains.id); const b = new Uint8Array(256); for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) b[z * 16 + x] = this.biomeAt2(cx * 16 + x, cz * 16 + z).id; return b; }
  column(x, z, out) { if (this.flat) return super.column(x, z, out); const [y, , bio] = this.surfaceTop(x, z); out.h = y; out.biome = bio; return out; }
}
function tri8(a, b, c, d, e, f, g, h, fx, fy, fz) {
  const x0 = a + (b - a) * fx, x1 = c + (d - c) * fx, x2 = e + (f - e) * fx, x3 = g + (h - g) * fx;
  const z0 = x0 + (x1 - x0) * fz, z1 = x2 + (x3 - x2) * fz;
  return z0 + (z1 - z0) * fy;
}

// ---------- village building styles and pieces ----------
const VILLAGE_STYLES = {
  plains: { planks: 'oak_planks', log: 'oak_log', stairs: 'oak_stairs', door: 'oak_door', fence: 'oak_fence', found: 'cobblestone', roof: 'oak_stairs', roofFill: 'oak_planks', path: 'dirt_path', glass: 'glass_pane', floor: 'oak_planks' },
  taiga: { planks: 'spruce_planks', log: 'spruce_log', stairs: 'spruce_stairs', door: 'spruce_door', fence: 'spruce_fence', found: 'cobblestone', roof: 'spruce_stairs', roofFill: 'spruce_planks', path: 'dirt_path', glass: 'glass_pane', floor: 'spruce_planks' },
  snowy: { planks: 'spruce_planks', log: 'spruce_log', stairs: 'spruce_stairs', door: 'spruce_door', fence: 'spruce_fence', found: 'snow_block', roof: 'spruce_stairs', roofFill: 'spruce_planks', path: 'dirt_path', glass: 'glass_pane', floor: 'spruce_planks' },
  savanna: { planks: 'acacia_planks', log: 'acacia_log', stairs: 'acacia_stairs', door: 'acacia_door', fence: 'acacia_fence', found: 'orange_terracotta', roof: 'acacia_slab', roofFill: 'acacia_planks', path: 'dirt_path', glass: 'glass_pane', floor: 'acacia_planks', flat: true },
  desert: { planks: 'cut_sandstone', log: 'smooth_sandstone', stairs: 'sandstone_stairs', door: 'oak_door', fence: 'sandstone_wall', found: 'sandstone', roof: 'sandstone_slab', roofFill: 'smooth_sandstone', path: 'smooth_sandstone', glass: 'glass_pane', floor: 'smooth_sandstone', flat: true },
};
// builds the part of a village piece that lies inside the chunk (every decision is a function of position and the piece seed)
function buildVillagePiece(gen, p, S, x0, z0, get, set, be) {
  const B = (n) => BID[n];
  const inC = (x, z) => x >= x0 && x <= x0 + 15 && z >= z0 && z <= z0 + 15;
  const put = (x, y, z, v) => { if (inC(x, z) && y > WORLD_MIN_Y && y <= WORLD_MAX_Y) set(x - x0, y, z - z0, v); };
  const at = (x, y, z) => inC(x, z) ? get(x - x0, y, z - z0) & ID_MASK : 0;
  const H = (x, y, z, k) => hash32(p.seed, x, y * 13 + k, z) / 4294967296;
  const y = p.y;
  // foundation down to the ground and air above the footprint
  const foundation = (top) => {
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
      if (!inC(x, z)) continue;
      for (let yy = y + 1; yy <= y + top; yy++) put(x, yy, z, 0);
      for (let yy = y - 1; yy > y - 14; yy--) { const c = at(x, yy, z); if (B_SOLID[c] && !BLOCKS[c].leaves) break; put(x, yy, z, B(S.found)); }
    }
  };
  const door = p.door; // direction from the house towards the street
  const dd = DIRS[door];
  const doorPos = () => { const mx = (p.x0 + p.x1) >> 1, mz = (p.z0 + p.z1) >> 1; return [dd[0] > 0 ? p.x1 : dd[0] < 0 ? p.x0 : mx, dd[2] > 0 ? p.z1 : dd[2] < 0 ? p.z0 : mz]; };
  if (p.kind === 'well') {
    foundation(5);
    const cx = p.x0 + 1, cz = p.z0 + 1; // inner 4x4 at x0+1..x0+4
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) put(x, y, z, B(S.path === 'dirt_path' ? 'dirt_path' : S.path));
    for (let z = cz; z < cz + 4; z++) for (let x = cx; x < cx + 4; x++) {
      const rim = x === cx || x === cx + 3 || z === cz || z === cz + 3;
      put(x, y, z, rim ? B('cobblestone') : B('water')); put(x, y - 1, z, B('cobblestone')); if (!rim) { put(x, y - 1, z, B('water')); put(x, y - 2, z, B('cobblestone')); }
      if (rim) put(x, y + 1, z, (x === cx || x === cx + 3) && (z === cz || z === cz + 3) ? B(S.fence) : 0);
      if ((x === cx || x === cx + 3) && (z === cz || z === cz + 3)) put(x, y + 2, z, B(S.fence));
      put(x, y + 3, z, B('cobblestone'));
    }
    put(cx + 1, y + 4, cz + 1, mkb(B('bell'), 0)); // the meeting point's bell (vanilla villages hang one at the meeting point)
    return;
  }
  if (p.kind === 'lamp') {
    foundation(4); const x = p.x0, z = p.z0;
    put(x, y, z, B('cobblestone')); put(x, y + 1, z, B(S.fence)); put(x, y + 2, z, B(S.fence)); put(x, y + 3, z, B('cobblestone')); put(x, y + 4, z, mkb(B('torch'), 0));
    return;
  }
  if (p.kind === 'pen') {
    foundation(3);
    const [gx, gz] = doorPos();
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
      const edge = x === p.x0 || x === p.x1 || z === p.z0 || z === p.z1;
      put(x, y, z, B('grass_block'));
      if (edge) put(x, y + 1, z, x === gx && z === gz ? mkb(B(S.fence === 'sandstone_wall' ? 'oak_fence_gate' : S.fence.replace('_fence', '_fence_gate')), door) : B(S.fence));
      else if (H(x, y, z, 1) < 0.12) put(x, y + 1, z, B('short_grass'));
    }
    return;
  }
  if (p.kind === 'farm') {
    foundation(3);
    const along = door < 2; // rows run toward the street
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
      const edge = x === p.x0 || x === p.x1 || z === p.z0 || z === p.z1;
      const mid = along ? x === ((p.x0 + p.x1) >> 1) : z === ((p.z0 + p.z1) >> 1);
      if (edge) { put(x, y, z, mkb(B(S.log === 'smooth_sandstone' ? 'oak_log' : S.log), along ? (x === p.x0 || x === p.x1 ? 2 : 1) : (z === p.z0 || z === p.z1 ? 1 : 2))); continue; }
      if (mid) { put(x, y, z, B('water')); put(x, y - 1, z, B('dirt')); continue; }
      put(x, y, z, mkb(B('farmland'), 7));
      const crop = H(x, y, z, 2); const beet = BID.beetroots !== undefined && H(x, y, z, 4) < (S.log === 'smooth_sandstone' ? 0.2 : 0.05); // village farms: beetroots 20% (desert), 5% (others)
      if (beet) put(x, y + 1, z, mkb(BID.beetroots, Math.floor(H(x, y, z, 3) * 4))); else put(x, y + 1, z, mkb(B(crop < 0.7 ? 'wheat' : crop < 0.85 ? 'carrots' : 'potatoes'), Math.floor(H(x, y, z, 3) * 8)));
    }
    return;
  }
  // houses
  const hgt = p.kind === 'big_house' ? 4 : 3;
  const wD = p.x1 - p.x0, dD = p.z1 - p.z0; const ridgeAlongX = wD >= dD;
  const roofH = S.flat ? 1 : Math.floor((ridgeAlongX ? dD : wD) / 2) + 2;
  foundation(hgt + roofH + 2);
  const [dx, dz] = doorPos();
  for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) {
    const edgeX = x === p.x0 || x === p.x1, edgeZ = z === p.z0 || z === p.z1, corner = edgeX && edgeZ;
    put(x, y, z, corner ? B(S.log === 'smooth_sandstone' ? 'smooth_sandstone' : S.log) : edgeX || edgeZ ? B(S.found) : B(S.floor));
    for (let k = 1; k <= hgt; k++) {
      if (!(edgeX || edgeZ)) { put(x, y + k, z, 0); continue; }
      let v = corner ? B(S.log) : B(S.planks);
      const win = k === 2 && !corner && ((edgeX && ((z - p.z0) % 2 === 0) && z !== p.z0 + 1 && z !== p.z1 - 1) || (edgeZ && ((x - p.x0) % 2 === 0) && x !== p.x0 + 1 && x !== p.x1 - 1));
      if (win && !(x === dx && z === dz)) v = B(S.glass);
      put(x, y + k, z, v);
    }
  }
  // door (lower and upper half), facing out of the house towards the street
  const facing = OPP[door];
  put(dx, y + 1, dz, mkb(B(S.door), facing)); put(dx, y + 2, dz, mkb(B(S.door), facing | 8));
  put(dx + dd[0], y, dz + dd[2], B(S.path === 'dirt_path' ? 'dirt_path' : S.path));
  // roof: ceiling over the walls, then stairs from the eaves up to the ridge (gable ends filled)
  const ry = y + hgt + 1;
  if (S.flat) {
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) put(x, ry, z, B(S.roofFill));
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) if (x === p.x0 || x === p.x1 || z === p.z0 || z === p.z1) put(x, ry + 1, z, B(S.roof));
  } else {
    for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) put(x, ry, z, B(S.planks));
    const lo = ridgeAlongX ? p.z0 - 1 : p.x0 - 1, hi = ridgeAlongX ? p.z1 + 1 : p.x1 + 1;
    const a0 = ridgeAlongX ? p.x0 - 1 : p.z0 - 1, a1 = ridgeAlongX ? p.x1 + 1 : p.z1 + 1, g0 = ridgeAlongX ? p.x0 : p.z0, g1 = ridgeAlongX ? p.x1 : p.z1;
    const XY = (a, q) => ridgeAlongX ? [a, q] : [q, a];
    for (let k = 0; lo + k <= hi - k; k++) {
      const yy = ry + k;
      for (let a = a0; a <= a1; a++) {
        if (lo + k === hi - k) { const [x, z] = XY(a, lo + k); put(x, yy, z, B(S.roofFill)); continue; }
        const [xA, zA] = XY(a, lo + k), [xB, zB] = XY(a, hi - k);
        put(xA, yy, zA, mkb(B(S.roof), ridgeAlongX ? 1 : 3)); put(xB, yy, zB, mkb(B(S.roof), ridgeAlongX ? 0 : 2));
        if (k > 0 && (a === g0 || a === g1)) for (let q = lo + k + 1; q < hi - k; q++) { const [x, z] = XY(a, q); put(x, yy, z, B(S.roofFill)); }
      }
    }
  }
  // furniture: bed, then a chest, a villager job site or a crafting table, and a lantern
  const F = villageFurniture(p, dx, dz);
  if (F.bed) {
    const [bx, bz, hz, bdir] = F.bed;
    put(bx, y + 1, bz, mkb(B('red_bed'), bdir)); put(bx, y + 1, hz, mkb(B('red_bed'), bdir | 4));
    if (F.q) {
      const [qx, qz] = F.q;
      if (H(2, 2, 2, 9) < 0.35) { put(qx, y + 1, qz, mkb(B('chest'), 0)); if (inC(qx, qz)) be.push({ type: 'chest', x: qx, y: y + 1, z: qz, loot: 'village_house', lootSeed: hash32(gen.s2, qx, y + 1, qz) }); }
      else if (H(4, 4, 4, 9) < 0.8) { const js = VILLAGE_JOB_SITES[Math.floor(H(5, 5, 5, 9) * VILLAGE_JOB_SITES.length)]; put(qx, y + 1, qz, mkb(B(js), js === 'barrel' ? 5 : (BLOCKS[B(js)].facingBlock ? OPP[door] : 0))); }
      else put(qx, y + 1, qz, B('crafting_table'));
    }
  }
  if (F.lamp) { const [lx, lz] = F.lamp; if (!at(lx, y + 1, lz)) put(lx, y + 1, lz, mkb(B('lantern'), 0)); }
}
// job sites placed in village houses (vanilla villages have a building for each profession; here a house gets one)
const VILLAGE_JOB_SITES = ['composter', 'barrel', 'smoker', 'blast_furnace', 'lectern', 'cartography_table', 'brewing_stand', 'fletching_table', 'loom', 'stonecutter', 'grindstone', 'smithing_table', 'cauldron'];
// where a village house keeps its bed (foot x, foot z, head z, facing), its second corner and its lantern; shared by
// generation and by the main thread, which places the house's villager next to that bed
function villageFurniture(p, dx, dz) {
  if (dx === undefined) { const dd = DIRS[p.door], mx = (p.x0 + p.x1) >> 1, mz = (p.z0 + p.z1) >> 1; dx = dd[0] > 0 ? p.x1 : dd[0] < 0 ? p.x0 : mx; dz = dd[2] > 0 ? p.z1 : dd[2] < 0 ? p.z0 : mz; }
  const H = (x, y, z, k) => hash32(p.seed, x, y * 13 + k, z) / 4294967296;
  const ix0 = p.x0 + 1, ix1 = p.x1 - 1, iz0 = p.z0 + 1, iz1 = p.z1 - 1;
  const corner = [[ix0, iz0], [ix1, iz0], [ix0, iz1], [ix1, iz1]].filter(([x, z]) => Math.abs(x - dx) + Math.abs(z - dz) > 2);
  const out = { bed: null, q: null, lamp: corner.length > 2 ? corner[corner.length - 1] : null };
  if (corner.length && iz1 - iz0 >= 1 && ix1 - ix0 >= 1) {
    const [bx, bz] = corner[Math.floor(H(1, 1, 1, 9) * corner.length)];
    const bdir = bz === iz0 ? 1 : 0; out.bed = [bx, bz, bz + (bdir === 1 ? 1 : -1), bdir];
    const rest = corner.filter(([x, z]) => !(x === bx && z === bz)); if (rest.length) out.q = rest[0];
  }
  return out;
}

// generator factory: "<seed>|g2" selects version 2; plain keys keep the original generator (existing worlds)
function makeWorldGen(key) { return String(key).split('|').includes('g2') ? new WorldGen2(key) : new WorldGen(key); }
