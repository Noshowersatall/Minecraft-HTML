// ===== Batch 11: plants in the world =====
// Jungle trees: vines up the trunks (TrunkVineDecorator, 2 in 3 per side), vines hanging from the leaves
// (LeaveVineDecorator, 1 in 4 per side, hanging up to 4 more blocks; swamp oaks the same, mangroves 1 in 8), cocoa on
// single-trunk jungle trees (CocoaDecorator, 1 tree in 5: each side of the bottom three logs 1 in 4, random age) and the
// jungle's 127 tries a chunk of wall vines between y 64 and 100. Swamps and mangrove swamps: 4 lily pad patches of
// 10 tries. Taigas: sweet berry bush patches (1 chunk in 32; old growth taigas 1 in 384) of 96 tries on grass, grown.
// Generated cacti get a flower on top 1 time in 4. The rest are close approximations of the vanilla placements: tall
// grass and large ferns, sunflowers in sunflower plains, lilacs, rose bushes and peonies in forests, bushes, firefly
// bushes by water, wildflowers in birch forests and meadows, leaf litter under forest trees, dry grass in deserts and
// badlands.
(function () {
  const full = (v) => { const id = v & ID_MASK; if (!id) return false; const d = BLOCKS[id]; return !!(d.leaves || (d.fullCube && d.solid)); };
  const air = (v) => (v & ID_MASK) === 0;
  const gen = WorldGen2.prototype.generate;
  WorldGen2.prototype.generate = function (dim, cx, cz) {
    const r = gen.call(this, dim, cx, cz);
    if (dim !== 0 || this.flat || BID.vine === undefined) return r;
    try {
      const c = structCtx(r, cx, cz, WORLD_MIN_Y); const R = RNG(hash32(this.seed !== undefined ? this.seed : this.s, cx, cz, 1111));
      const J = BID.jungle_log; const VB = [1, 2, 4, 8];
      // per column: the first block from the sky, and the ground under any tree
      const top = new Int16Array(256), ground = new Int16Array(256);
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const X = c.x0 + x, Z = c.z0 + z; let y = WORLD_MAX_Y;
        while (y > WORLD_MIN_Y && air(c.get(X, y, Z))) y--; top[z * 16 + x] = y;
        for (;;) { const id = c.get(X, y, Z) & ID_MASK; const d = BLOCKS[id]; if (y > WORLD_MIN_Y && (!id || d.leaves || /_log$|_wood$/.test(d.name) || (!d.solid && !d.fluid))) y--; else break; }
        ground[z * 16 + x] = y;
      }
      const bioAt = (x, z) => { const b = BIOMES[r.biomes[z * 16 + x]]; return b ? b.name : ''; };
      const setIf = (X, y, Z, v) => { if (c.inside(X, Z) && air(c.get(X, y, Z))) { c.set(X, y, Z, v); return true; } return false; };
      const hang = (X, y, Z, bit, max) => { if (!setIf(X, y, Z, mkb(BID.vine, bit))) return; for (let k = 1; k <= max && air(c.get(X, y - k, Z)); k++) c.set(X, y - k, Z, mkb(BID.vine, bit)); };
      // ---- trees: trunk vines, leaf vines, cocoa ----
      let anyTrees = false;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const n = bioAt(x, z); if (!/jungle|swamp/.test(n)) continue; anyTrees = true;
        const X = c.x0 + x, Z = c.z0 + z; const g = ground[z * 16 + x];
        // a jungle trunk standing on this column
        if ((c.get(X, g + 1, Z) & ID_MASK) === J) {
          let h = 0; while ((c.get(X, g + 1 + h, Z) & ID_MASK) === J) h++;
          if (h >= 4) {
            const mega = [0, 1, 2, 3].some(d => (c.inside(X + DIRS[d][0], Z + DIRS[d][2]) ? (c.get(X + DIRS[d][0], g + 1, Z + DIRS[d][2]) & ID_MASK) : 0) === J);
            for (let k = 0; k < h; k++) for (let d = 0; d < 4; d++) if (R() < 2 / 3) setIf(X + DIRS[d][0], g + 1 + k, Z + DIRS[d][2], mkb(BID.vine, VB[OPP[d]]));
            if (!mega && R() < 0.2) for (let k = 0; k < 3 && k < h; k++) for (let d = 0; d < 4; d++) if (R() <= 0.25) setIf(X + DIRS[d][0], g + 1 + k, Z + DIRS[d][2], mkb(BID.cocoa, OPP[d] | (R.int(3) << 2)));
          }
        }
      }
      if (anyTrees) {
        for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
          const n = bioAt(x, z); const p = /jungle/.test(n) || n === 'swamp' ? 0.25 : n === 'mangrove_swamp' ? 0.125 : 0; if (!p) continue;
          const X = c.x0 + x, Z = c.z0 + z;
          for (let y = top[z * 16 + x]; y > ground[z * 16 + x]; y--) {
            const id = c.get(X, y, Z) & ID_MASK; if (!BLOCKS[id].leaves) continue;
            for (let d = 0; d < 4; d++) if (R() < p) hang(X + DIRS[d][0], y, Z + DIRS[d][2], VB[OPP[d]], 4);
          }
        }
        // VinesFeature: 127 tries in the jungle, y 64-100, on any full side
        if (/jungle/.test(bioAt(8, 8))) for (let i = 0; i < 127; i++) {
          const X = c.x0 + R.int(16), Z = c.z0 + R.int(16), y = 64 + R.int(37); if (!air(c.get(X, y, Z))) continue;
          for (let d = 0; d < 4; d++) { const nx = X + DIRS[d][0], nz = Z + DIRS[d][2]; if (c.inside(nx, nz) && full(c.get(nx, y, nz))) { c.set(X, y, Z, mkb(BID.vine, VB[d])); break; } }
        }
      }
      // ---- lily pads ----
      const mid = bioAt(8, 8);
      if (mid === 'swamp' || mid === 'mangrove_swamp') for (let p = 0; p < 4; p++) {
        const ox = R.int(16), oz = R.int(16);
        for (let t = 0; t < 10; t++) {
          const x = ox + R.int(8) - R.int(8), z = oz + R.int(8) - R.int(8); if (x < 0 || z < 0 || x > 15 || z > 15) continue;
          const X = c.x0 + x, Z = c.z0 + z; const y = top[z * 16 + x]; const w = c.get(X, y, Z);
          if ((w & ID_MASK) === BID.water && (w >>> META_SHIFT) === 0 && air(c.get(X, y + 1, Z))) { c.set(X, y + 1, Z, BID.lily_pad); top[z * 16 + x] = y + 1; }
        }
      }
      // ---- sweet berry bushes ----
      const rare = /old_growth_(spruce|pine)_taiga/.test(mid), common = mid === 'taiga' || mid === 'snowy_taiga';
      if ((common && R.int(32) === 0) || (rare && R.int(384) === 0)) {
        const ox = R.int(16), oz = R.int(16);
        for (let t = 0; t < 96; t++) {
          const x = ox + R.int(8) - R.int(8), z = oz + R.int(8) - R.int(8); if (x < 0 || z < 0 || x > 15 || z > 15) continue;
          const X = c.x0 + x, Z = c.z0 + z; const y = ground[z * 16 + x];
          if ((c.get(X, y, Z) & ID_MASK) === BID.grass_block) { const a = c.get(X, y + 1, Z); if (air(a) || BLOCKS[a & ID_MASK].replaceable && !BLOCKS[a & ID_MASK].fluid) c.set(X, y + 1, Z, mkb(BID.sweet_berry_bush, 3)); }
        }
      }
      // ---- ground plants ----
      const forestFlowers = (mid === 'forest' && R.int(7) === 0) || mid === 'flower_forest' ? ['lilac', 'rose_bush', 'peony'][R.int(3)] : null;
      const ffx = R.int(16), ffz = R.int(16);
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const n = bioAt(x, z); const X = c.x0 + x, Z = c.z0 + z; const g = ground[z * 16 + x];
        const gv = c.get(X, g, Z) & ID_MASK; const av = c.get(X, g + 1, Z); const aid = av & ID_MASK;
        const canopy = top[z * 16 + x] > g + 1 && BLOCKS[c.get(X, top[z * 16 + x], Z) & ID_MASK].leaves;
        // a cactus flower on 1 cactus in 4
        if ((c.get(X, top[z * 16 + x], Z) & ID_MASK) === BID.cactus && R() < 0.25) { c.set(X, top[z * 16 + x] + 1, Z, BID.cactus_flower); continue; }
        // tall grass / large ferns (in place of short ones, when there is room)
        if ((aid === BID.short_grass || aid === BID.fern) && air(c.get(X, g + 2, Z))) {
          const ch = aid === BID.fern ? (/taiga|jungle/.test(n) ? 0.25 : 0.1) : (/savanna/.test(n) ? 0.25 : /plains|meadow/.test(n) ? 0.18 : /forest|jungle|taiga|windswept|swamp/.test(n) ? 0.1 : 0);
          if (R() < ch) { const t = BID[aid === BID.fern ? 'large_fern' : 'tall_grass']; c.set(X, g + 1, Z, t); c.set(X, g + 2, Z, mkb(t, 1)); continue; }
        }
        const free = air(av); const grass = gv === BID.grass_block;
        if (grass && free && air(c.get(X, g + 2, Z))) {
          if (n === 'sunflower_plains' && R() < 0.035) { c.set(X, g + 1, Z, BID.sunflower); c.set(X, g + 2, Z, mkb(BID.sunflower, 1)); continue; }
          if (forestFlowers && Math.abs(x - ffx) <= 3 && Math.abs(z - ffz) <= 3 && R() < 0.3) { c.set(X, g + 1, Z, BID[forestFlowers]); c.set(X, g + 2, Z, mkb(BID[forestFlowers], 1)); continue; }
        }
        if (!free) continue;
        if (grass && /birch_forest|meadow/.test(n) && R() < (n === 'meadow' ? 0.06 : 0.04)) { c.set(X, g + 1, Z, mkb(BID.wildflowers, R.int(4) | (R.int(4) << 2))); continue; }
        if (grass && canopy && /^(forest|dark_forest|wooded_badlands)$/.test(n) && R() < 0.12) { c.set(X, g + 1, Z, mkb(BID.leaf_litter, R.int(4) | (R.int(4) << 2))); continue; }
        if ((grass || gv === BID.dirt || gv === BID.mud) && /swamp|river|badlands/.test(n) && [0, 1, 2, 3].some(d => { const nx = X + DIRS[d][0], nz = Z + DIRS[d][2]; return c.inside(nx, nz) && (c.get(nx, g, nz) & ID_MASK) === BID.water; }) && R() < (/swamp/.test(n) ? 0.08 : 0.04)) { c.set(X, g + 1, Z, BID.firefly_bush); continue; }
        if (grass && /^(plains|sunflower_plains|forest|birch_forest|old_growth_birch_forest|windswept_hills|river)$/.test(n) && R() < 0.003) { c.set(X, g + 1, Z, BID.bush); continue; }
        if (/desert|badlands/.test(n) && (gv === BID.sand || gv === BID.red_sand || gv === BID.terracotta || /_terracotta$/.test(BLOCKS[gv].name)) && R() < 0.012) { c.set(X, g + 1, Z, R() < 0.3 ? BID.tall_dry_grass : BID.short_dry_grass); continue; }
      }
    } catch (e) { }
    return r;
  };
})();
