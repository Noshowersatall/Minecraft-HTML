// ===== Ocean life and the cave biomes (generation) =====
// Oceans: seagrass (SeagrassFeature) in every ocean and river, kelp (KelpFeature: columns of kelp_plant topped by kelp,
// up to the surface) in ocean and deep ocean, coral reefs (CoralTree/Claw/Mushroom features, simplified) with coral,
// coral fans and sea pickles in warm oceans.
// Caves: amethyst geodes (GeodeFeature: smooth basalt, calcite, amethyst with budding amethyst and its buds), dripstone
// caves (dripstone blocks, stalactites and stalagmites of pointed dripstone) and lush caves (moss floors with moss carpets,
// azaleas and grass, clay pools with dripleaves, cave vines with glow berries, spore blossoms, hanging roots under
// rooted dirt; an azalea tree above them). Glow lichen grows on cave walls everywhere. The cave biomes are picked by
// their own noises, deep below the surface (vanilla puts them in the 3D biome map; this game's biome map is 2D).
const Life = {
  noise(g, k) { const key = '_life' + k; return g[key] || (g[key] = new Perlin(hash32(g.seed !== undefined ? g.seed : g.s, 300 + k))); },
  caveKind(g, x, z) {
    const a = this.noise(g, 1).noise2(x / 180 + 5.3, z / 180 - 2.1), b = this.noise(g, 2).noise2(x / 170 - 9.7, z / 170 + 4.4);
    if (a > 0.3 && a >= b) return 'lush'; if (b > 0.3) return 'dripstone'; return null;
  },
  ocean(g, cx, cz, r) {
    const c = structCtx(r, cx, cz, WORLD_MIN_Y); const R = RNG(hash32(g.seed !== undefined ? g.seed : g.s, cx, cz, 5151));
    const W = BID.water;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const bio = BIOMES[r.biomes[z * 16 + x]]; if (!bio) continue; const n = bio.name;
      const oceanish = /ocean|river/.test(n); if (!oceanish) continue;
      const X = c.x0 + x, Z = c.z0 + z;
      let y = SEA_LEVEL - 1; while (y > WORLD_MIN_Y + 2 && (c.get(X, y, Z) & ID_MASK) === W) y--;
      const floor = c.get(X, y, Z) & ID_MASK; if (y >= SEA_LEVEL - 2 || !B_SOLID[floor] || floor === BID.ice) continue;
      const depth = SEA_LEVEL - 1 - y; const above = y + 1;
      if ((c.get(X, above, Z) & ID_MASK) !== W) continue;
      if (n === 'warm_ocean') {
        const reef = this.noise(g, 3).noise2(X / 24, Z / 24) > 0.05;
        if (reef && depth >= 3 && R() < 0.12) { this.coral(c, X, above, Z, R, depth); continue; }
        if (R() < 0.05) { c.set(X, above, Z, mkb(BID.sea_pickle, 32 | R.int(4))); continue; }
        if (R() < 0.3) c.set(X, above, Z, BID.seagrass);
        continue;
      }
      if (/^(deep_)?(cold_|lukewarm_)?ocean$/.test(n) && depth >= 3 && R() < 0.07 && this.noise(g, 4).noise2(X / 40, Z / 40) > -0.1) {
        const h = Math.min(depth - 1, 1 + R.int(Math.max(1, Math.min(depth, 24)))); // grows towards the surface
        for (let k = 0; k < h - 1; k++) c.set(X, above + k, Z, BID.kelp_plant);
        c.set(X, above + h - 1, Z, mkb(BID.kelp, Math.min(25, 14 + R.int(10)))); continue;
      }
      const sg = /river/.test(n) ? 0.25 : /frozen/.test(n) ? 0.1 : /lukewarm/.test(n) ? 0.6 : 0.4;
      if (R() < sg) {
        if (R() < 0.2 && (c.get(X, above + 1, Z) & ID_MASK) === W && depth >= 3) { c.set(X, above, Z, BID.tall_seagrass); c.set(X, above + 1, Z, mkb(BID.tall_seagrass, 1)); }
        else c.set(X, above, Z, BID.seagrass);
      }
    }
  },
  CORALS: ['tube', 'brain', 'bubble', 'fire', 'horn'],
  // a small coral formation: a mushroom cap, a claw or a tree of one coral colour, decorated with coral and fans
  coral(c, X, Y, Z, R, depth) {
    const col = this.CORALS[R.int(5)]; const BLK = BID[col + '_coral_block'];
    const inside = (x, z) => c.inside(x, z); const W = BID.water;
    const placed = [];
    const put = (x, y, z) => { if (!inside(x, z) || y >= SEA_LEVEL - 1) return; const v = c.get(x, y, z) & ID_MASK; if (v !== W && v !== BID.seagrass) return; c.set(x, y, z, BLK); placed.push([x, y, z]); };
    const kind = R.int(3); const h = Math.min(depth - 2, 2 + R.int(3));
    if (kind === 0) { for (let y = 0; y < h; y++) put(X, Y + y, Z); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (R() < 0.8) put(X + dx, Y + h, Z + dz); }
    else if (kind === 1) { put(X, Y, Z); for (let k = 0; k < 4; k++) if (R() < 0.7) { const d = DIRS[k]; for (let s = 1; s <= 2; s++) put(X + d[0] * s, Y + s - 1, Z + d[2] * s); put(X + d[0] * 2, Y + 2, Z + d[2] * 2); } }
    else { for (let y = 0; y < h; y++) put(X, Y + y, Z); for (let k = 0; k < 4; k++) if (R() < 0.6) { const d = DIRS[k]; put(X + d[0], Y + h - 1, Z + d[2]); put(X + d[0], Y + h, Z + d[2]); } }
    // decoration: coral or fans on top, fans on the sides, sea pickles
    for (const [x, y, z] of placed) {
      if ((c.get(x, y + 1, z) & ID_MASK) === W && R() < 0.35) { const t = R(); c.set(x, y + 1, z, t < 0.05 ? mkb(BID.sea_pickle, 32 | R.int(4)) : t < 0.55 ? mkb(BID[col + '_coral'], 32) : mkb(BID[col + '_coral_fan'], 32)); }
      for (let k = 0; k < 4; k++) { if (R() >= 0.2) continue; const d = DIRS[k]; const nx = x + d[0], nz = z + d[2]; if (!inside(nx, nz) || (c.get(nx, y, nz) & ID_MASK) !== W) continue; c.set(nx, y, nz, mkb(BID[col + '_coral_fan'], 32 | (k + 1))); }
    }
  },
  // ---- caves ----
  caves(g, cx, cz, r) {
    const c = structCtx(r, cx, cz, WORLD_MIN_Y); const R = RNG(hash32(g.seed !== undefined ? g.seed : g.s, cx, cz, 7272));
    const ST = BID.stone, DS = BID.deepslate !== undefined ? BID.deepslate : -1, TUFF = BID.tuff !== undefined ? BID.tuff : -1;
    const rock = (v) => { const id = v & ID_MASK; return id === ST || id === DS || id === TUFF || id === BID.granite || id === BID.diorite || id === BID.andesite || id === BID.dirt || id === BID.gravel; };
    // the highest y of each column's cave decoration: well below the surface
    const top = new Int16Array(256); for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !B_SOLID[c.get(c.x0 + x, y, c.z0 + z) & ID_MASK]) y--; top[z * 16 + x] = y - 10; }
    const kind = this.caveKind(g, c.x0 + 8, c.z0 + 8);
    const lushTree = [];
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const X = c.x0 + x, Z = c.z0 + z; const T = top[z * 16 + x];
      for (let y = WORLD_MIN_Y + 6; y < T; y++) {
        if (c.get(X, y, Z) & ID_MASK) continue; // cave air only
        const below = c.get(X, y - 1, Z), above = c.get(X, y + 1, Z);
        const fl = rock(below), ce = rock(above);
        if (kind === 'dripstone') {
          if (fl && R() < 0.35) c.set(X, y - 1, Z, BID.dripstone_block);
          if (ce && R() < 0.35) c.set(X, y + 1, Z, BID.dripstone_block);
          if (fl && R() < 0.06) { const n = 1 + R.int(4); for (let k = 0; k < n && !(c.get(X, y + k, Z) & ID_MASK); k++) c.set(X, y + k, Z, BID.pointed_dripstone); c.set(X, y - 1, Z, BID.dripstone_block); }
          else if (ce && R() < 0.08) { const n = 1 + R.int(5); for (let k = 0; k < n && !(c.get(X, y - k, Z) & ID_MASK); k++) c.set(X, y - k, Z, mkb(BID.pointed_dripstone, 1)); c.set(X, y + 1, Z, BID.dripstone_block); }
        } else if (kind === 'lush') {
          if (fl) {
            c.set(X, y - 1, Z, BID.moss_block);
            const t = R();
            if (t < 0.07) c.set(X, y, Z, BID.moss_carpet);
            else if (t < 0.17 && BID.short_grass !== undefined) c.set(X, y, Z, BID.short_grass);
            else if (t < 0.19) c.set(X, y, Z, R() < 0.5 ? BID.azalea : BID.flowering_azalea);
            else if (t < 0.205 && (c.get(X, y + 1, Z) & ID_MASK) === 0) { c.set(X, y - 1, Z, BID.clay !== undefined ? BID.clay : BID.moss_block); c.set(X, y, Z, mkb(BID.small_dripleaf, R.int(4))); c.set(X, y + 1, Z, mkb(BID.small_dripleaf, 4 | R.int(4))); }
            else if (t < 0.215) { const f = R.int(4); let h = 1 + R.int(3), k = 0; for (; k < h && !(c.get(X, y + k + 1, Z) & ID_MASK); k++) c.set(X, y + k, Z, mkb(BID.big_dripleaf_stem, f)); c.set(X, y + k, Z, mkb(BID.big_dripleaf, f)); }
          }
          if (ce) {
            if (R() < 0.5) c.set(X, y + 1, Z, BID.moss_block);
            const t = R();
            if (t < 0.12) { const n = 1 + R.int(7); let k = 0; for (; k < n - 1 && !(c.get(X, y - k - 1, Z) & ID_MASK) && !(c.get(X, y - k - 2, Z) & ID_MASK); k++) c.set(X, y - k, Z, mkb(BID.cave_vines_plant, R() < 0.11 ? 1 : 0)); c.set(X, y - k, Z, mkb(BID.cave_vines, R() < 0.11 ? 1 : 0)); }
            else if (t < 0.125) c.set(X, y, Z, BID.spore_blossom);
            else if (t < 0.14) { c.set(X, y + 1, Z, BID.rooted_dirt); c.set(X, y, Z, BID.hanging_roots); }
          }
          if (fl && R() < 0.0015 && x > 2 && x < 13 && z > 2 && z < 13) lushTree.push([X, Z]);
        }
        // glow lichen on cave walls (all caves, rare)
        if (!fl && !ce && R() < (kind === 'lush' ? 0.03 : 0.006)) {
          let faces = 0; for (let d = 0; d < 4; d++) if (rock(c.get(X + DIRS[d][0], y, Z + DIRS[d][2]))) { const nx = x + DIRS[d][0], nz = z + DIRS[d][2]; if (nx >= 0 && nx < 16 && nz >= 0 && nz < 16) faces |= 1 << d; }
          if (faces) c.set(X, y, Z, mkb(BID.glow_lichen, faces));
        }
      }
    }
    // an azalea tree on the surface above a lush cave, with rooted dirt down to it
    if (lushTree.length && R() < 0.5) {
      const [X, Z] = lushTree[0]; let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !B_SOLID[c.get(X, y, Z) & ID_MASK]) y--;
      const g0 = c.get(X, y, Z) & ID_MASK;
      if ((g0 === BID.grass_block || g0 === BID.dirt) && y > SEA_LEVEL) {
        for (let k = 0; k < 6; k++) if ((c.get(X, y - k, Z) & ID_MASK) && rock(c.get(X, y - k, Z)) || (c.get(X, y - k, Z) & ID_MASK) === BID.dirt || k === 0) c.set(X, y - k, Z, BID.rooted_dirt);
        this.azaleaTree(c, X, y + 1, Z, R);
      }
    }
    // an amethyst geode: rare, deep, whole inside this chunk
    if (R() < 1 / 24) {
      const rad = 4 + R.int(2); const X = c.x0 + 8, Z = c.z0 + 8; const Y = WORLD_MIN_Y + 10 + R.int(70);
      if (Y < top[8 * 16 + 8] - rad - 4) this.geode(c, X, Y, Z, rad, R);
    }
  },
  azaleaTree(c, X, Y, Z, R) {
    const h = 4 + R.int(2); const LOG = BID.oak_log;
    for (let k = 0; k < h; k++) c.set(X, Y + k, Z, LOG);
    for (let dy = h - 2; dy <= h + 1; dy++) { const rr = dy >= h + 1 ? 1 : 2; for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) {
      if (Math.abs(dx) === rr && Math.abs(dz) === rr && R() < 0.6) continue; const x = X + dx, z = Z + dz; if (!c.inside(x, z)) continue;
      if (c.get(x, Y + dy, z) & ID_MASK) continue; c.set(x, Y + dy, z, mkb(R() < 0.25 ? BID.flowering_azalea_leaves : BID.azalea_leaves, 0));
    } }
  },
  geode(c, X, Y, Z, rad, R) {
    const BUDS = [BID.small_amethyst_bud, BID.medium_amethyst_bud, BID.large_amethyst_bud, BID.amethyst_cluster];
    const budding = [];
    for (let dx = -rad - 2; dx <= rad + 2; dx++) for (let dy = -rad - 2; dy <= rad + 2; dy++) for (let dz = -rad - 2; dz <= rad + 2; dz++) {
      const x = X + dx, y = Y + dy, z = Z + dz; if (!c.inside(x, z)) continue;
      const d = Math.sqrt(dx * dx + dy * dy * 1.1 + dz * dz) + (c.rnd(x, y, z, 3) - 0.5) * 0.6;
      if (d <= rad - 1) c.set(x, y, z, 0);
      else if (d <= rad) { if (c.rnd(x, y, z, 4) < 0.083) { c.set(x, y, z, BID.budding_amethyst); budding.push([x, y, z]); } else c.set(x, y, z, BID.amethyst_block); }
      else if (d <= rad + 1) c.set(x, y, z, BID.calcite);
      else if (d <= rad + 2) { if ((c.get(x, y, z) & ID_MASK) !== 0 || dy < 0) c.set(x, y, z, BID.smooth_basalt); }
    }
    for (const [x, y, z] of budding) for (let f = 0; f < 6; f++) {
      if (R() >= 0.35) continue; const D = DIRS[f]; const nx = x + D[0], ny = y + D[1], nz = z + D[2];
      if (!c.inside(nx, nz) || (c.get(nx, ny, nz) & ID_MASK) !== 0) continue; c.set(nx, ny, nz, mkb(BUDS[R.int(4)], f));
    }
  },
};
(function () {
  const gen = WorldGen2.prototype.generate;
  WorldGen2.prototype.generate = function (dim, cx, cz) {
    const r = gen.call(this, dim, cx, cz);
    if (dim === 0 && !this.flat) {
      try { Life.ocean(this, cx, cz, r); } catch (e) { console.warn('ocean life', e); }
      try { Life.caves(this, cx, cz, r); } catch (e) { console.warn('caves', e); }
    }
    return r;
  };
})();
