// ===== Batch 11: plants and farming (vanilla rules) =====
// CropBlock: growth needs raw light >= 9 at the crop; on a random tick it grows with chance 1 / (floor(25 / points) + 1),
// points = 1 + its farmland (1 dry, 3 moist) + each of the 8 farmland around (the same, quartered), halved when the same
// crop is in both row directions or on a diagonal. Bone meal: +2..5 stages. BeetrootBlock: random ticks pass on 2 in 3;
// bone meal (2..5) / 3 stages, so 75% for one stage. StemBlock: the same chance; at age 7 a fruit grows on a random side
// (air, on farmland or dirt) and the stem attaches; bone meal +2..5 and, reaching 7, an immediate growth try; drops
// binomial(3, (age + 1) / 15) seeds (attached: 8/15). CocoaBlock: 1 in 5 per random tick, no light needed; bone meal +1;
// drops 3 beans when grown. SweetBerryBushBlock: 1 in 5 with light >= 9 above; picking gives 1-2 (+1 when grown) and
// sets age 1; bone meal +1 (a grown bush is picked instead); slows (0.8, 0.75) and pricks (1) moving creatures from age 1.
// VineBlock: 1 in 4 per random tick, at most 4 other vines in a 9x3x9 box, the vanilla spread rules. LilyPadBlock: on
// water sources or ice, broken by boats. DoublePlantBlock, TallFlowerBlock (bone meal drops a copy), TallGrassBlock (bone
// meal on short grass / fern). CactusBlock 1.21.5: at age 8 a flower grows on top with 10% (25% from three blocks high).
// Bushes, firefly bushes and tall dry grass spread to a free side with bone meal; short dry grass grows tall.
(function () {
  const WL = 32;
  const DIRT_TAG = () => new Set(['dirt', 'grass_block', 'podzol', 'coarse_dirt', 'mycelium', 'rooted_dirt', 'moss_block', 'pale_moss_block', 'mud', 'muddy_mangrove_roots'].map(n => BID[n]).filter(x => x !== undefined));
  let DIRT = null; const dirt = (id) => (DIRT || (DIRT = DIRT_TAG())).has(id);
  const JUNGLE = () => new Set(['jungle_log', 'jungle_wood', 'stripped_jungle_log', 'stripped_jungle_wood'].map(n => BID[n]).filter(x => x !== undefined));
  let JL = null; const jungle = (id) => (JL || (JL = JUNGLE())).has(id);
  const rawLight = (dim, x, y, z) => { const L = dim.getLight(x, y, z); return L < 0 ? 15 : Math.max(L >> 4, L & 15); };
  const r24 = () => 2 + Math.floor(Math.random() * 4); // Mth.nextInt(random, 2, 5)
  const isFull = (v) => { const id = v & ID_MASK; if (!id) return false; let b; try { b = blockCollision(v, () => 0); } catch (e) { return false; } return !!(b && b.some(q => q[0] <= 0 && q[1] <= 0 && q[2] <= 0 && q[3] >= 1 && q[4] >= 1 && q[5] >= 1)); };
  for (const n of ['pumpkin_stem', 'melon_stem', 'beetroots', 'cocoa', 'sweet_berry_bush', 'vine']) if (BID[n] !== undefined) B_RANDOM[BID[n]] = 1;
  // ---------- CropBlock.getGrowthSpeed ----------
  const growthSpeed = (dim, x, y, z, id) => {
    let f = 1;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const b = dim.getBlock(x + i, y - 1, z + j); let f1 = 0;
      if ((b & ID_MASK) === BID.farmland) f1 = ((b >>> META_SHIFT) & 7) > 0 ? 3 : 1;
      if (i || j) f1 /= 4; f += f1;
    }
    const is = (dx, dz) => (dim.getBlock(x + dx, y, z + dz) & ID_MASK) === id;
    const ew = is(-1, 0) || is(1, 0), ns = is(0, -1) || is(0, 1);
    if (ew && ns) f /= 2; else if (is(-1, -1) || is(1, -1) || is(1, 1) || is(-1, 1)) f /= 2;
    return f;
  };
  const growRoll = (f) => Math.floor(Math.random() * (Math.floor(25 / f) + 1)) === 0;
  window.PlantRules = { growthSpeed, growRoll, rawLight };
  // ---------- stems ----------
  const STEMS = { pumpkin: { stem: 'pumpkin_stem', att: 'attached_pumpkin_stem', fruit: 'pumpkin', seeds: 'pumpkin_seeds' }, melon: { stem: 'melon_stem', att: 'attached_melon_stem', fruit: 'melon', seeds: 'melon_seeds' } };
  const stemTick = (dim, x, y, z, v, def) => {
    if (rawLight(dim, x, y, z) < 9) return;
    if (!growRoll(growthSpeed(dim, x, y, z, def.id))) return;
    const age = (v >>> META_SHIFT) & 7; const S = STEMS[def.stem];
    if (age < 7) { dim.setBlock(x, y, z, mkb(def.id, age + 1)); return; }
    const d = Math.floor(Math.random() * 4); const tx = x + DIRS[d][0], tz = z + DIRS[d][2];
    const soil = dim.getBlock(tx, y - 1, tz) & ID_MASK; const at = dim.getBlock(tx, y, tz) & ID_MASK;
    if ((at === 0 || at === BID.cave_air) && (soil === BID.farmland || dirt(soil))) { dim.setBlock(tx, y, tz, BID[S.fruit]); dim.setBlock(x, y, z, mkb(BID[S.att], d)); }
  };
  // ---------- vines ----------
  const VBIT = [1, 2, 4, 8], UP = 16;
  const vineCanSupport = (dim, x, y, z, d, faces) => {
    if (d === 4) return isFull(dim.getBlock(x, y + 1, z));
    if (isFull(dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]))) return true;
    const a = dim.getBlock(x, y + 1, z); return (a & ID_MASK) === BID.vine && !!(((a >>> META_SHIFT) & 31) & VBIT[d]);
  };
  const vineFaces = (dim, x, y, z, m) => { let o = 0; for (let d = 0; d < 4; d++) if ((m & VBIT[d]) && vineCanSupport(dim, x, y, z, d)) o |= VBIT[d]; if ((m & UP) && vineCanSupport(dim, x, y, z, 4)) o |= UP; return o; };
  const canSpread = (dim, x, y, z) => { let j = 5; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 1; dy++) if ((dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK) === BID.vine) { if (--j <= 0) return false; } return true; };
  const acceptable = (dim, x, y, z, d) => isFull(dim.getBlock(x, y, z)); // MultifaceBlock.canAttachTo: a full face toward the vine
  const CW = [3, 2, 0, 1], CCW = [2, 3, 1, 0]; // clockwise / counter-clockwise of n, s, w, e
  const vineTick = (dim, x, y, z, v) => {
    const w = Game.instance && Game.instance.world; if (w && w.rules && w.rules.vines_spread === false) return;
    if (Math.random() >= 0.25) return;
    const m = (v >>> META_SHIFT) & 31; const dir = Math.floor(Math.random() * 6); // Direction.getRandom: down, up, n, s, w, e
    const D = [5, 4, 0, 1, 2, 3][dir]; // our face index: 4 = down, 5 = up
    if (D < 4 && !(m & VBIT[D])) {
      if (!canSpread(dim, x, y, z)) return;
      const tx = x + DIRS[D][0], tz = z + DIRS[D][2]; const tv = dim.getBlock(tx, y, tz);
      if ((tv & ID_MASK) === 0) {
        const d3 = CW[D], d4 = CCW[D]; const f3 = !!(m & VBIT[d3]), f4 = !!(m & VBIT[d4]);
        const p2 = [tx + DIRS[d3][0], y, tz + DIRS[d3][2]], p3 = [tx + DIRS[d4][0], y, tz + DIRS[d4][2]];
        if (f3 && acceptable(dim, ...p2, d3)) dim.setBlock(tx, y, tz, mkb(BID.vine, VBIT[d3]));
        else if (f4 && acceptable(dim, ...p3, d4)) dim.setBlock(tx, y, tz, mkb(BID.vine, VBIT[d4]));
        else {
          const d1 = OPP[D];
          if (f3 && (dim.getBlock(...p2) & ID_MASK) === 0 && acceptable(dim, x + DIRS[d3][0], y, z + DIRS[d3][2], d1)) dim.setBlock(...p2, mkb(BID.vine, VBIT[d1]));
          else if (f4 && (dim.getBlock(...p3) & ID_MASK) === 0 && acceptable(dim, x + DIRS[d4][0], y, z + DIRS[d4][2], d1)) dim.setBlock(...p3, mkb(BID.vine, VBIT[d1]));
          else if (Math.random() < 0.05 && acceptable(dim, tx, y + 1, tz, 4)) dim.setBlock(tx, y, tz, mkb(BID.vine, UP));
        }
      } else if (acceptable(dim, tx, y, tz, D)) dim.setBlock(x, y, z, mkb(BID.vine, m | VBIT[D]));
      return;
    }
    if (D === 5 && y < WORLD_MAX_Y) {
      if (vineCanSupport(dim, x, y, z, 4)) { dim.setBlock(x, y, z, mkb(BID.vine, m | UP)); return; }
      if ((dim.getBlock(x, y + 1, z) & ID_MASK) === 0) {
        if (!canSpread(dim, x, y, z)) return;
        let n = m & 15; for (let d = 0; d < 4; d++) if (Math.random() < 0.5 || !acceptable(dim, x + DIRS[d][0], y + 1, z + DIRS[d][2], d)) n &= ~VBIT[d];
        if (n & 15) dim.setBlock(x, y + 1, z, mkb(BID.vine, n));
        return;
      }
    }
    if (y > WORLD_MIN_Y) {
      const b = dim.getBlock(x, y - 1, z); const bid = b & ID_MASK;
      if (bid === 0 || bid === BID.vine) {
        const base = bid === 0 ? 0 : (b >>> META_SHIFT) & 31; let n = base;
        for (let d = 0; d < 4; d++) if (Math.random() < 0.5 && (m & VBIT[d])) n |= VBIT[d]; // copyRandomFaces
        if (n !== base && (n & 15)) dim.setBlock(x, y - 1, z, mkb(BID.vine, n));
      }
    }
  };
  // ---------- random ticks ----------
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    const m = v >>> META_SHIFT;
    if (def.crop && !def.crop.chance) {
      const max = def.crop.stages - 1; if ((m & 15) >= max) return;
      if (def.id === BID.beetroots && Math.floor(Math.random() * 3) === 0) return; // BeetrootBlock: 1 in 3 ticks skipped
      if (rawLight(dim, x, y, z) < 9) return;
      if (growRoll(growthSpeed(dim, x, y, z, def.id))) dim.setBlock(x, y, z, mkb(def.id, (m & 15) + 1));
      return;
    }
    if (def.stem) return stemTick(dim, x, y, z, v, def);
    if (def.cocoa) { const age = (m >> 2) & 3; if (age < 2 && Math.floor(Math.random() * 5) === 0) dim.setBlock(x, y, z, mkb(def.id, (m & 3) | ((age + 1) << 2))); return; }
    if (def.berryBush) { const age = m & 3; if (age < 3 && Math.floor(Math.random() * 5) === 0 && rawLight(dim, x, y + 1, z) >= 9) dim.setBlock(x, y, z, mkb(def.id, age + 1)); return; }
    if (def.vine) return vineTick(dim, x, y, z, v);
    if (def.id === BID.cactus && BID.cactus_flower !== undefined) {
      // CactusBlock.randomTick (1.21.5)
      if ((dim.getBlock(x, y + 1, z) & ID_MASK) !== 0) return;
      let i = 1; const j = m & 15;
      while ((dim.getBlock(x, y - i, z) & ID_MASK) === BID.cactus) { if (++i === 3 && j === 15) return; }
      if (j === 8 && cactusCanSurvive(dim, x, y + 1, z)) { if (Math.random() <= (i >= 3 ? 0.25 : 0.1)) dim.setBlock(x, y + 1, z, BID.cactus_flower); }
      else if (j === 15 && i < 3) { dim.setBlock(x, y + 1, z, BID.cactus); dim.setBlock(x, y, z, mkb(BID.cactus, 0), 1); return; }
      if (j < 15) dim.setBlock(x, y, z, mkb(BID.cactus, j + 1), 1);
      return;
    }
    return rt.apply(this, arguments);
  };
  const cactusCanSurvive = (dim, x, y, z) => { for (let d = 0; d < 4; d++) { const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]) & ID_MASK; if (B_SOLID[n] || BLOCKS[n].fluid === 'lava') return false; } const b = dim.getBlock(x, y - 1, z) & ID_MASK; return b === BID.cactus || b === BID.sand || b === BID.red_sand; };
  // ---------- support ----------
  const solidTop = (dim, x, y, z) => isFull(dim.getBlock(x, y, z));
  const waterSrc = (v) => { const d = BLOCKS[v & ID_MASK]; return (d.fluid === 'water' && (v >>> META_SHIFT) === 0) || (d.aqua && !d.fluid && aquaV(v)); };
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    const below = dim.getBlock(x, y - 1, z) & ID_MASK; const m = (v >>> META_SHIFT) & 31;
    if (def.stem || def.stemAttached || def.id === BID.beetroots) return below === BID.farmland;
    if (def.cocoa) { const d = DIRS[m & 3]; return jungle(dim.getBlock(x + d[0], y, z + d[2]) & ID_MASK); }
    if (def.berryBush || def.bush || def.fireflyBush) return dirt(below) || below === BID.farmland;
    if (def.vine) return true; // faces are checked on neighbour changes
    if (def.lilyPad) { const b = dim.getBlock(x, y - 1, z); return waterSrc(b) || below === BID.ice || below === BID.frosted_ice; }
    if (def.double) { if (m & 1) return (dim.getBlock(x, y - 1, z) & ID_MASK) === def.id && !(((dim.getBlock(x, y - 1, z)) >>> META_SHIFT) & 1); return dirt(below) || below === BID.farmland; } // the lower half also goes when its top does (neighbour update)
    if (def.flower && /tulip|lily_of_the_valley/.test(def.name)) return dirt(below) || below === BID.farmland;
    if (def.cactusFlower) return below === BID.cactus || below === BID.farmland || solidTop(dim, x, y - 1, z);
    if (def.leafLitter) return solidTop(dim, x, y - 1, z);
    if (def.name === 'wildflowers') return dirt(below) || below === BID.farmland;
    if (def.dryGrass) return dirt(below) || below === BID.sand || below === BID.red_sand || below === BID.suspicious_sand || below === BID.terracotta || /_terracotta$/.test(BLOCKS[below].name) && !/glazed/.test(BLOCKS[below].name) || below === BID.farmland;
    return sup.apply(this, arguments);
  };
  // stems lose their fruit; vines lose faces
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z, old, from) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; const m = (v >>> META_SHIFT) & 31;
    if (def.stemAttached) { const d = DIRS[m & 3]; const S = STEMS[def.stemAttached]; if ((dim.getBlock(x + d[0], y, z + d[2]) & ID_MASK) !== BID[S.fruit]) dim.setBlock(x, y, z, mkb(BID[S.stem], 7)); }
    else if (def.double && !(m & 1) && from === 4) { const a = dim.getBlock(x, y + 1, z); if ((a & ID_MASK) !== def.id || !((a >>> META_SHIFT) & 1)) { dim.setBlock(x, y, z, 0); return; } }
    else if (def.vine) { const n = vineFaces(dim, x, y, z, m); if (n !== m) { if (n) dim.setBlock(x, y, z, mkb(BID.vine, n)); else dim.setBlock(x, y, z, 0); return; } }
    return nc.apply(this, arguments);
  };
  // ---------- block states ----------
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.stem) return { name: n, props: { age: m & 7 } };
    if (def.stemAttached) return { name: n, props: { facing: FACING_NAMES[m & 3] } };
    if (def.cocoa) return { name: n, props: { age: (m >> 2) & 3, facing: FACING_NAMES[m & 3] } };
    if (def.berryBush) return { name: n, props: { age: m & 3 } };
    if (def.vine) return { name: n, props: { north: !!(m & 1), south: !!(m & 2), west: !!(m & 4), east: !!(m & 8), up: !!(m & 16) } };
    if (def.double) return { name: n, props: { half: m & 1 ? 'upper' : 'lower' } };
    if (def.leafLitter) return { name: n, props: { facing: FACING_NAMES[m & 3], segment_amount: ((m >> 2) & 3) + 1 } };
    return vs(def, v, get);
  };
  // ---------- shapes ----------
  const s = 1 / 16; const BX = (a) => a.map(q => q * s);
  // CocoaBlock shapes by facing (toward the log) and age
  const COCOA = {
    3: [[11, 7, 6, 15, 12, 10], [9, 5, 5, 15, 12, 11], [7, 3, 4, 15, 12, 12]], 2: [[1, 7, 6, 5, 12, 10], [1, 5, 5, 7, 12, 11], [1, 3, 4, 9, 12, 12]],
    0: [[6, 7, 1, 10, 12, 5], [5, 5, 1, 11, 12, 7], [4, 3, 1, 12, 12, 9]], 1: [[6, 7, 11, 10, 12, 15], [5, 5, 9, 11, 12, 15], [4, 3, 7, 12, 12, 15]],
  };
  const VINE_BOX = [BX([0, 0, 0, 16, 16, 1]), BX([0, 0, 15, 16, 16, 16]), BX([0, 0, 0, 1, 16, 16]), BX([15, 0, 0, 16, 16, 16])];
  const shapeOf = (def, m) => {
    if (def.cocoa) return [BX(COCOA[m & 3][Math.min(2, (m >> 2) & 3)])];
    if (def.lilyPad) return [BX([1, 0, 1, 15, 1.5, 15])];
    if (def.vine) { const o = []; for (let d = 0; d < 4; d++) if (m & VBIT[d]) o.push(VINE_BOX[d]); if (m & UP) o.push(BX([0, 15, 0, 16, 16, 16])); return o.length ? o : [BX([0, 0, 0, 16, 16, 1])]; }
    if (def.berryBush) return [(m & 3) === 0 ? BX([3, 0, 3, 13, 8, 13]) : (m & 3) < 3 ? BX([1, 0, 1, 15, 16, 15]) : BX([1, 0, 1, 15, 16, 15])];
    if (def.stem) return [BX([7, 0, 7, 9, 2 + (m & 7) * 2, 9])];
    if (def.stemAttached) return [BX([6, 0, 6, 10, 10, 10])];
    if (def.leafLitter) return [BX([0, 0, 0, 16, 1, 16])];
    if (def.double || def.bush || def.fireflyBush) return [BX([2, 0, 2, 14, 16, 14])];
    if (def.dryGrass === 1) return [BX([2, 0, 2, 14, 3, 14])];
    if (def.dryGrass === 2) return [BX([1, 0, 1, 15, 16, 15])];
    if (def.cactusFlower) return [BX([1, 0, 1, 15, 12, 15])];
    return null;
  };
  const bc = blockCollision;
  blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.cocoa || d.lilyPad) return shapeOf(d, (v >>> META_SHIFT) & 31); if (d.vine || d.stem || d.stemAttached || d.berryBush || d.double || d.bush || d.fireflyBush || d.dryGrass || d.cactusFlower || d.leafLitter) return null; return bc(v, get); };
  const bs = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; const sh = shapeOf(d, (v >>> META_SHIFT) & 31); if (sh) return sh; return bs(v, get); };
  // the plain look (no resource pack)
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const m = (v >>> META_SHIFT) & 31;
    if (def.cocoa || def.lilyPad || def.vine) {
      const out = []; const L = TL(def.cocoa ? 'cocoa_stage' + Math.min(2, (m >> 2) & 3) : def.tex);
      for (const b of shapeOf(def, m)) out.push({ from: [b[0] * 16, b[1] * 16, b[2] * 16], to: [b[3] * 16, b[4] * 16, b[5] * 16], faces: allFaces(L) });
      return out;
    }
    return bb(def, v, get);
  };
  // ---------- tints (BlockColors) ----------
  const vt = vTintFor;
  vTintFor = function (def, v, colors, x, z) {
    const n = def.name;
    if (def.stem) { const a = (v >>> META_SHIFT) & 7; return ((a * 32) << 16) | ((255 - a * 8) << 8) | (a * 4); }
    if (def.stemAttached) return 0xE0C71C;
    if (n === 'vine') return colors[(z * 16 + x) * 3 + 1];
    if (n === 'tall_grass' || n === 'large_fern' || n === 'bush' || n === 'wildflowers') return colors[(z * 16 + x) * 3];
    if (n === 'lily_pad') return 0x208030;
    if (n === 'leaf_litter') { const img = VP.colormap.dry_foliage; if (img) { const c = colormapAt(img, 0.8, 0.4); if (c >= 0) return c; } return 0xA37742; }
    return vt.apply(this, arguments);
  };
  // ---------- drops ----------
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT; const shears = tool && tool.id === 'shears';
    if (d.stem) { const n = binomial(3, ((m & 7) + 1) / 15); return n ? [makeStack(STEMS[d.stem].seeds, n)] : []; }
    if (d.stemAttached) { const n = binomial(3, 8 / 15); return n ? [makeStack(STEMS[d.stemAttached].seeds, n)] : []; }
    if (d.id === BID.beetroots) { if ((m & 3) >= 3) return [makeStack('beetroot', 1), makeStack('beetroot_seeds', 1 + binomial(3 + fortune, 0.5714286))]; return [makeStack('beetroot_seeds', 1)]; }
    if (d.id === BID.potatoes && (m & 7) >= 7) { const o = gd(v, tool, silk, fortune); if (Math.random() < 0.02) o.push(makeStack('poisonous_potato', 1)); return o; }
    if (d.cocoa) return [makeStack('cocoa_beans', ((m >> 2) & 3) >= 2 ? 3 : 1)];
    if (d.berryBush) { const a = m & 3; if (a === 3) return [makeStack('sweet_berries', 2 + Math.floor(Math.random() * (2 + fortune)))]; if (a === 2) return [makeStack('sweet_berries', 1 + Math.floor(Math.random() * (2 + fortune)))]; return []; }
    if (d.vine) return shears ? [makeStack('vine', 1)] : [];
    if (d.double) {
      if (m & 1) return [];
      if (d.flowerTall) return [makeStack(d.name, 1)];
      if (shears) return [makeStack(d.name === 'tall_grass' ? 'short_grass' : 'fern', 2)];
      return Math.random() < 0.125 ? [makeStack('wheat_seeds', 1)] : [];
    }
    if (d.bush || d.dryGrass) return (shears || silk) ? [makeStack(d.name, 1)] : [];
    if (d.name === 'wildflowers' || d.leafLitter) return [makeStack(d.name, ((m >> 2) & 3) + 1)];
    return gd(v, tool, silk, fortune);
  };
  // breaking the top of a double plant breaks the bottom (which drops, with the player's tool)
  const bba = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z) {
    const v = this.dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    if (d.double && ((v >>> META_SHIFT) & 1) && (this.dim.getBlock(x, y - 1, z) & ID_MASK) === d.id) { const r = bba.call(this, x, y - 1, z, ...[...arguments].slice(3)); if ((this.dim.getBlock(x, y, z) & ID_MASK) === d.id) this.dim.setBlock(x, y, z, 0); return r; }
    return bba.apply(this, arguments);
  };
  // ---------- placing ----------
  const freeAt = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; return !v || (d.replaceable && !d.fluid) || (d.fluid === 'water'); };
  const targetOf = (g, hit) => { const hd = BLOCKS[hit.v & ID_MASK]; if (hd.replaceable && !hd.fluid && !hd.double) return [hit.x, hit.y, hit.z, 5]; const n = DIRS[hit.face]; return [hit.x + n[0], hit.y + n[1], hit.z + n[2], hit.face]; };
  const SEEDS = { pumpkin_seeds: 'pumpkin_stem', melon_seeds: 'melon_stem', beetroot_seeds: 'beetroots' };
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const id = stack && stack.id; const dim = this.dim; const p = this.player;
    if (!id || p.gamemode === 'adventure') return tp.call(this, hit, stack, hand);
    const place = (x, y, z, v, sound) => { const def = BLOCKS[v & ID_MASK]; this.setPlaced(x, y, z, v, def, stack, hand); if (sound) this.sound.at(sound, x, y, z, 1, 1, 'block'); return true; };
    if (SEEDS[id]) { // farmland, top face
      if (hit.face !== 5 || (hit.v & ID_MASK) !== BID.farmland || dim.getBlock(hit.x, hit.y + 1, hit.z)) return false;
      return place(hit.x, hit.y + 1, hit.z, BID[SEEDS[id]], 'item.crop.plant');
    }
    if (id === 'sweet_berries') {
      if (hit.face !== 5 || !(dirt(hit.v & ID_MASK) || (hit.v & ID_MASK) === BID.farmland) || dim.getBlock(hit.x, hit.y + 1, hit.z)) return false;
      return place(hit.x, hit.y + 1, hit.z, BID.sweet_berry_bush);
    }
    if (id === 'cocoa_beans') {
      if (hit.face > 3 || !jungle(hit.v & ID_MASK)) return false;
      const n = DIRS[hit.face]; const tx = hit.x + n[0], tz = hit.z + n[2]; if (!freeAt(dim, tx, hit.y, tz) || BLOCKS[dim.getBlock(tx, hit.y, tz) & ID_MASK].fluid) return false;
      return place(tx, hit.y, tz, mkb(BID.cocoa, OPP[hit.face]));
    }
    if (id === 'lily_pad') return false; // placed on water (useItem)
    if (id === 'vine') {
      let [tx, ty, tz] = targetOf(this, hit); let bit = 0;
      if (hit.face < 4) bit = VBIT[OPP[hit.face]]; else if (hit.face === 4) bit = UP; else return false;
      if (!isFull(hit.v)) return false;
      const cur = dim.getBlock(tx, ty, tz);
      if ((cur & ID_MASK) === BID.vine) { const m = (cur >>> META_SHIFT) & 31; if (m & bit) return false; dim.setBlock(tx, ty, tz, mkb(BID.vine, m | bit)); if (!p.creative) this.consumeHeld(1, hand); this.sound.at('block.vine.place', tx, ty, tz, 1, 1, 'block'); this.swingHand(); return true; }
      if (cur && !BLOCKS[cur & ID_MASK].replaceable || BLOCKS[cur & ID_MASK].fluid) return false;
      return place(tx, ty, tz, mkb(BID.vine, bit));
    }
    const it = ITEMS[id]; const bdef = it && it.block && BLOCK_BY_NAME[it.block];
    if (bdef && bdef.double) {
      const [tx, ty, tz] = targetOf(this, hit); if (ty + 1 > WORLD_MAX_Y) return false;
      if (!freeAt(dim, tx, ty, tz) || !freeAt(dim, tx, ty + 1, tz) || BLOCKS[dim.getBlock(tx, ty, tz) & ID_MASK].fluid || BLOCKS[dim.getBlock(tx, ty + 1, tz) & ID_MASK].fluid) return false;
      const below = dim.getBlock(tx, ty - 1, tz) & ID_MASK; if (!(dirt(below) || below === BID.farmland)) return false;
      dim.setBlock(tx, ty + 1, tz, mkb(bdef.id, 1), 1); place(tx, ty, tz, bdef.id);
      if ((dim.getBlock(tx, ty, tz) & ID_MASK) !== bdef.id) dim.setBlock(tx, ty + 1, tz, 0); else dim.setBlock(tx, ty + 1, tz, mkb(bdef.id, 1));
      return true;
    }
    // more wildflowers / leaf litter on the same block
    if ((id === 'wildflowers' || id === 'leaf_litter') && (hit.v & ID_MASK) === BID[id]) { const m = hit.v >>> META_SHIFT; if (((m >> 2) & 3) === 3) return false; dim.setBlock(hit.x, hit.y, hit.z, mkb(BID[id], m + 4)); if (!p.creative) this.consumeHeld(1, hand); this.sound.at(id === 'leaf_litter' ? 'block.leaf_litter.place' : 'block.pink_petals.place', hit.x, hit.y, hit.z, 1, 1, 'block'); this.swingHand(); return true; }
    return tp.call(this, hit, stack, hand);
  };
  for (const n of ['wildflowers', 'leaf_litter']) if (BID[n] !== undefined) BLOCKS[BID[n]].placeMeta = (g, x, y, z, face, pf) => OPP[pf];
  // lily pads go on water (PlaceOnWaterBlockItem: a ray that stops at fluids)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'lily_pad' && this.player.gamemode !== 'adventure') {
      const h = this.raycast(this.reach(), true); if (!h) return false; const dim = this.dim;
      const b = dim.getBlock(h.x, h.y, h.z); const bid = b & ID_MASK;
      if (!(waterSrc(b) || bid === BID.ice || bid === BID.frosted_ice)) return false;
      if (dim.getBlock(h.x, h.y + 1, h.z)) return false;
      this.setPlaced(h.x, h.y + 1, h.z, BID.lily_pad, BLOCKS[BID.lily_pad], stack, hand); this.sound.at('block.lily_pad.place', h.x, h.y + 1, h.z, 1, 1, 'block'); this.swingHand(); return true;
    }
    return ui.apply(this, arguments);
  };
  // ---------- using: sweet berry bushes ----------
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const d = BLOCKS[hit.v & ID_MASK];
    if (d.berryBush && this.player.gamemode !== 'spectator') {
      const age = (hit.v >>> META_SHIFT) & 3; const held = this.player.heldStack(); const grown = age === 3;
      if (!grown && held && held.id === 'bone_meal') return false; // bone meal grows it instead
      if (age > 1) {
        const n = 1 + Math.floor(Math.random() * 2) + (grown ? 1 : 0);
        this.spawnItem(this.player.dim, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, makeStack('sweet_berries', n));
        this.sound.at('block.sweet_berry_bush.pick_berries', hit.x, hit.y, hit.z, 1, 0.8 + Math.random() * 0.4, 'block');
        this.dim.setBlock(hit.x, hit.y, hit.z, mkb(d.id, 1)); return true;
      }
    }
    return ib.call(this, hit);
  };
  // ---------- bone meal ----------
  const spreadTo = (dim, x, y, z, id) => { // BonemealableBlock.findSpreadableNeighbourPos
    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    for (const d of order) { const tx = x + DIRS[d][0], tz = z + DIRS[d][2]; if (dim.getBlock(tx, y, tz) & ID_MASK) continue; if (BlockLogic.isSupported(dim, tx, y, tz, id, BLOCKS[id & ID_MASK])) { dim.setBlock(tx, y, tz, id); return true; } }
    return false;
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    const fx = () => this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
    if (d.crop && !d.crop.chance) {
      const max = d.crop.stages - 1; const age = m & 15; if (age >= max) return false;
      const inc = d.id === BID.beetroots ? Math.floor(r24() / 3) : r24();
      if (inc) dim.setBlock(x, y, z, mkb(d.id, Math.min(max, age + inc))); fx(); return true;
    }
    if (d.crop && d.crop.chance) return false; // nether wart
    if (d.stem) { const age = m & 7; if (age >= 7) return false; const a = Math.min(7, age + r24()); dim.setBlock(x, y, z, mkb(d.id, a)); if (a === 7) stemTick(dim, x, y, z, mkb(d.id, 7), d); fx(); return true; }
    if (d.cocoa) { const age = (m >> 2) & 3; if (age >= 2) return false; dim.setBlock(x, y, z, mkb(d.id, (m & 3) | ((age + 1) << 2))); fx(); return true; }
    if (d.berryBush) { const age = m & 3; if (age >= 3) return false; dim.setBlock(x, y, z, mkb(d.id, age + 1)); fx(); return true; }
    if (d.id === BID.short_grass || d.id === BID.fern) { // TallGrassBlock
      if ((dim.getBlock(x, y + 1, z) & ID_MASK) !== 0) return false; const t = BID[d.id === BID.fern ? 'large_fern' : 'tall_grass'];
      dim.setBlock(x, y + 1, z, mkb(t, 1), 1); dim.setBlock(x, y, z, t); dim.setBlock(x, y + 1, z, mkb(t, 1)); fx(); return true;
    }
    if (d.double) { if (!d.flowerTall) return false; this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, makeStack(d.name, 1)); fx(); return true; }
    if (d.bush || d.fireflyBush) { if (!spreadTo(dim, x, y, z, d.id)) return true; fx(); return true; }
    if (d.dryGrass === 1) { dim.setBlock(x, y, z, BID.tall_dry_grass); fx(); return true; }
    if (d.dryGrass === 2) { spreadTo(dim, x, y, z, BID.short_dry_grass); fx(); return true; }
    if (d.name === 'wildflowers') { if (((m >> 2) & 3) < 3) dim.setBlock(x, y, z, mkb(d.id, m + 4)); else this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, makeStack('wildflowers', 1)); fx(); return true; }
    if (d.leafLitter) return false;
    return abm.apply(this, arguments);
  };
  // ---------- sweet berry bush thorns; boats break lily pads ----------
  const uf = Entity.prototype.updateFluids;
  Entity.prototype.updateFluids = function () {
    const r = uf.apply(this, arguments);
    const moved = this._bbx !== undefined && (Math.abs(this.x - this._bbx) >= 0.003 || Math.abs(this.z - this._bbz) >= 0.003); this._bbx = this.x; this._bbz = this.z;
    if (this.inBerry > 1 && moved && !this.removed && !this.dead) {
      const g = this.game || Game.instance;
      if (g && this === g.player) { if (!this.creative && this.gamemode !== 'spectator') this.hurt(1, 'sweetBerryBush'); }
      else if (this.T && typeof this.hurt === 'function') this.hurt(1, null, 'sweetBerryBush');
    }
    return r;
  };
  if (typeof Boat !== 'undefined') {
    const bt = Boat.prototype.tick;
    Boat.prototype.tick = function () {
      const r = bt.apply(this, arguments);
      try {
        const g = this.game; const dim = g.world && g.world.dims[this.dim]; if (!dim) return r; const b = this.aabb();
        for (let x = Math.floor(b[0]); x <= Math.floor(b[3]); x++) for (let y = Math.floor(b[1]); y <= Math.floor(b[4]); y++) for (let z = Math.floor(b[2]); z <= Math.floor(b[5]); z++) {
          if ((dim.getBlock(x, y, z) & ID_MASK) === BID.lily_pad && b[1] < y + 1.5 / 16) { dim.setBlock(x, y, z, 0); g.spawnItem(this.dim, x + 0.5, y + 0.2, z + 0.5, makeStack('lily_pad', 1)); g.sound.at('block.lily_pad.place', x, y, z, 0.6, 1.2, 'block'); }
        }
      } catch (e) { }
      return r;
    };
  }
  const dm = Game.prototype.deathMessage;
  Game.prototype.deathMessage = function (source, attacker) { if (source === 'sweetBerryBush') { const n = typeof Net !== 'undefined' && Net.active ? Net.name : 'Player'; return n + ' was poked to death by a sweet berry bush'; } return dm.apply(this, arguments); };
  // ---------- fireflies and their sounds (FireflyBushBlock.animateTick) ----------
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.particles || BID.firefly_bush === undefined) return r;
    const d = this.dim; const night = w.dayTime % 24000 > 12600 && w.dayTime % 24000 < 23400;
    for (let i = 0; i < 120; i++) {
      const x = Math.floor(p.x) + Math.floor(Math.random() * 33) - 16, y = Math.floor(p.y) + Math.floor(Math.random() * 17) - 8, z = Math.floor(p.z) + Math.floor(Math.random() * 33) - 16;
      if ((d.getBlock(x, y, z) & ID_MASK) !== BID.firefly_bush) continue;
      if (night && Math.floor(Math.random() * 30) === 0 && d.heightAt(x, z) <= y + 1) this.sound.at('block.firefly_bush.idle', x, y, z, 1, 1, 'ambient');
      if (rawLight(d, x, y, z) <= 13 && Math.random() <= 0.7) this.particles.colored(d.id, x + 0.5 + (Math.random() - 0.5) * 5, y + 0.5 + Math.random() * 2.5, z + 0.5 + (Math.random() - 0.5) * 5, 0xd8ff60, 1, 0.08, 0.004, 40, 0);
    }
    return r;
  };
  // ---------- items, food, recipes, fuel, compost, loot ----------
  const add = (id, props, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], props); return; } const it = I(id, props); texReg(id, 'item'); ITEM_LOOK[id] = look; if (name) it.name = name; };
  add('pumpkin_seeds', {}, ['seeds', '#e8d8a0', '#c8b070', '#f8f0c0']);
  add('melon_seeds', {}, ['seeds', '#3a2a1a', '#1a1208', '#5a4a3a']);
  add('beetroot_seeds', {}, ['seeds', '#c8b070', '#8a7040', '#e0d090']);
  add('beetroot', { food: { hunger: 1, sat: 1.2 } }, ['carrot', '#a02030', '#c04050', '#5a8a30']);
  add('beetroot_soup', { maxStack: 1, food: { hunger: 6, sat: 7.2 }, remainder: 'bowl' }, ['food', '#a02030', '#d05060', '#6a3a1a'], 'Beetroot Soup');
  add('cocoa_beans', {}, ['seeds', '#7a4a20', '#5a3010', '#9a6a3a']);
  add('poisonous_potato', { food: { hunger: 2, sat: 1.2, effects: [{ id: 'poison', dur: 100, amp: 0, chance: 0.6 }] } }, ['carrot', '#c0c060', '#909030', '#e0e090']);
  add('glow_ink_sac', {}, ['ball', '#40e0d0', '#80fff0', '#108080']);
  if (ITEMS.mushroom_stew && ITEMS.mushroom_stew.food) ITEMS.mushroom_stew.food.sat = 7.2; // vanilla 6 / 7.2
  for (const n of ['pumpkin_seeds', 'melon_seeds', 'beetroot_seeds', 'beetroot', 'cocoa_beans', 'poisonous_potato', 'vine', 'lily_pad', 'tall_grass', 'large_fern', 'sunflower', 'lilac', 'rose_bush', 'peony', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'lily_of_the_valley', 'bush', 'firefly_bush', 'cactus_flower', 'wildflowers', 'leaf_litter', 'short_dry_grass', 'tall_dry_grass', 'sweet_berries', 'glow_ink_sac']) if (ITEMS[n]) { ITEMS[n].flat = true; ITEMS[n].blockTex = false; if (!ITEMS[n].tex) ITEMS[n].tex = n; }
  for (const n of ['sunflower', 'lilac', 'rose_bush', 'peony', 'tall_grass', 'large_fern']) if (ITEMS[n]) ITEMS[n].tex = n === 'sunflower' ? 'sunflower_front' : n + '_top';
  // (the beetroot soup's bowl comes back through the item's remainder)
  shapeless('pumpkin_seeds', 4, ['pumpkin']); shapeless('melon_seeds', 1, ['melon_slice']);
  shapeless('beetroot_soup', 1, ['bowl', 'beetroot', 'beetroot', 'beetroot', 'beetroot', 'beetroot', 'beetroot']);
  const dye = (out, n, from) => { if (ITEMS[out] && ITEMS[from]) shapeless(out, n, [from]); };
  dye('red_dye', 1, 'beetroot'); dye('brown_dye', 1, 'cocoa_beans'); dye('red_dye', 1, 'red_tulip'); dye('orange_dye', 1, 'orange_tulip'); dye('light_gray_dye', 1, 'white_tulip'); dye('pink_dye', 1, 'pink_tulip');
  dye('white_dye', 1, 'lily_of_the_valley'); dye('yellow_dye', 2, 'sunflower'); dye('magenta_dye', 2, 'lilac'); dye('red_dye', 2, 'rose_bush'); dye('pink_dye', 2, 'peony'); dye('yellow_dye', 1, 'wildflowers'); dye('pink_dye', 1, 'cactus_flower');
  if (ITEMS.cookie) shaped('cookie', 8, ['WCW'], { W: 'wheat', C: 'cocoa_beans' });
  if (ITEMS.mossy_cobblestone) shapeless('mossy_cobblestone', 1, ['cobblestone', 'vine']);
  if (ITEMS.mossy_stone_bricks) shapeless('mossy_stone_bricks', 1, ['stone_bricks', 'vine']);
  for (const b of BLOCKS) if (b.leaves && ITEMS[b.name] && !SMELT[b.name]) SMELT[b.name] = ['leaf_litter', 0.1];
  for (const n of ['leaf_litter', 'short_dry_grass', 'tall_dry_grass', 'bush']) FUEL[n] = 100;
  const C = (c, ids) => { if (typeof COMPOST_CHANCE !== 'undefined') for (const id of ids) if (ITEMS[id]) COMPOST_CHANCE[id] = c; };
  C(0.3, ['pumpkin_seeds', 'melon_seeds', 'beetroot_seeds', 'sweet_berries', 'leaf_litter', 'short_dry_grass', 'bush', 'cactus_flower', 'wildflowers', 'firefly_bush']);
  C(0.5, ['vine', 'tall_grass', 'tall_dry_grass']);
  C(0.65, ['beetroot', 'cocoa_beans', 'lily_pad', 'large_fern', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'lily_of_the_valley', 'sunflower', 'lilac', 'rose_bush', 'peony']);
  C(1, ['beetroot_soup']);
  // chests/simple_dungeon and chests/abandoned_mineshaft: melon, pumpkin and beetroot seeds (2-4) fill their slots
  if (typeof LOOT_TABLES !== 'undefined') for (const k of ['simple_dungeon', 'abandoned_mineshaft']) {
    const pool = LOOT_TABLES[k] && LOOT_TABLES[k][1]; if (!pool) continue; const seeds = ['melon_seeds', 'pumpkin_seeds', 'beetroot_seeds']; let i = 0;
    pool.entries = pool.entries.map(e => (e[0] === null && e[1] === 10 && i < 3) ? [seeds[i++], 10, 2, 4] : e);
  }
  // sounds
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['block.sweet_berry_bush.pick_berries', 'block.lily_pad.place', 'block.firefly_bush.idle', 'item.crop.plant', 'block.vine.place', 'block.leaf_litter.place', 'block.pink_petals.place', 'entity.player.hurt_sweet_berry_bush']) s.add(k); return s; };
})();
