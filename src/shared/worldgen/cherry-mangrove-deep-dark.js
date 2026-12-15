// ===== Cherry groves, mangrove swamps, the deep dark (generation) =====
// Cherry groves take the place of meadows where the weirdness is positive, cool and not humid (vanilla: plateau
// variant); cherry trees (CherryTrunkPlacer branches, CherryFoliagePlacer canopies) with pink petals on the grass.
// Mangrove swamps replace swamps in hot climates: a mud floor, mangrove trees standing in the water on arching roots.
// The deep dark: cave floors and walls below y 0 in its own noise regions are covered with sculk and sculk veins, with
// sculk sensors, catalysts and shriekers. There is no warden and no ancient city.
BIO.cherry_grove = BIOME('cherry_grove', { grass: 0xB6DB61, foliage: 0xB6DB61, water: 0x5DB7EF, temp: 0.5, grassDensity: 0.3, flowers: 0 });
BIO.mangrove_swamp = BIOME('mangrove_swamp', { grass: 0x6A7039, foliage: 0x8DB127, water: 0x3A7A6A, temp: 0.8, grassDensity: 0.05, flowers: 0 });
BIO.cherry_grove.vtemp = 0.5; BIO.mangrove_swamp.vtemp = 0.8; BIO.cherry_grove.rain = true; BIO.mangrove_swamp.rain = true;
BIO.pale_garden = BIOME('pale_garden', { grass: 0x778272, foliage: 0x878D76, water: 0x76889D, temp: 0.7, grassDensity: 0.15, flowers: 0 }); BIO.pale_garden.vtemp = 0.7;
BIO.bamboo_jungle = BIOME('bamboo_jungle', { grass: BIO.jungle ? BIO.jungle.grass : 0x59C93C, foliage: BIO.jungle ? BIO.jungle.foliage : 0x30BB0B, water: 0x3F76E4, temp: 0.95, grassDensity: 0.3, flowers: 0.01 }); BIO.bamboo_jungle.vtemp = 0.95;
TREES2.pale_garden = [10.1, [['pale_oak', 1]]];
TREES2.bamboo_jungle = TREES2.jungle ? [Math.max(1, TREES2.jungle[0] * 0.3), TREES2.jungle[1]] : [3.1, [['jungle', 1]]];
TREES2.cherry_grove = [3.1, [['cherry', 1]]];
(function () {
  const pb = pickBiome2;
  pickBiome2 = function (T, H, C, E, W) {
    const r = pb(T, H, C, E, W);
    if (r === 'meadow' && W > 0 && H < 0.1 && T < 0.2) return 'cherry_grove';
    if (r === 'swamp' && T >= 0.2) return 'mangrove_swamp';
    if (r === 'dark_forest' && W < -0.15) return 'pale_garden';
    if (r === 'jungle' && W > 0.1) return 'bamboo_jungle';
    return r;
  };
  // cherry trees
  const pt = WorldGen2.prototype.placeTree2;
  WorldGen2.prototype.placeTree2 = function (t, x0, z0, set, get) {
    if (t.type === 'pale_oak') { const map = { [BID.dark_oak_log]: BID.pale_oak_log, [BID.dark_oak_leaves]: BID.pale_oak_leaves }; return pt.call(this, Object.assign({}, t, { type: 'dark_oak' }), x0, z0, (lx, y, lz, v) => set(lx, y, lz, (map[v & ID_MASK] !== undefined ? map[v & ID_MASK] : v & ID_MASK) | (v & ~ID_MASK)), get); }
    if (t.type !== 'cherry') return pt.apply(this, arguments);
    const r = RNG(t.seed); const LOG = BID.cherry_log, LV = BID.cherry_leaves;
    const P = (wx, wy, wz, v, force) => {
      const lx = wx - x0, lz = wz - z0; if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || wy < WORLD_MIN_Y || wy > WORLD_MAX_Y) return;
      const cur = get(lx, wy, lz) & ID_MASK; const d = BLOCKS[cur];
      if (cur === 0 || (d.replaceable && cur !== BID.water && cur !== BID.lava) || d.plant || (force && d.leaves) || cur === BID.pink_petals) set(lx, wy, lz, v);
    };
    { const lx = t.x - x0, lz = t.z - z0; if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16 && (get(lx, t.y - 1, lz) & ID_MASK) === BID.grass_block) set(lx, t.y - 1, lz, BID.dirt); }
    const h = 4 + r.int(3);
    for (let k = 0; k < h; k++) P(t.x, t.y + k, t.z, LOG, true);
    const canopy = (cx, cy, cz) => { // CherryFoliagePlacer: a wide flat canopy with hanging leaves
      for (let dy = -1; dy <= 2; dy++) { const rad = dy === 2 ? 2 : dy === -1 ? 3 : 4; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
        const dd = dx * dx + dz * dz; if (dd > rad * rad + 1 || (dd > (rad - 1) * (rad - 1) + 1 && r() < 0.35)) continue; P(cx + dx, cy + dy, cz + dz, mkb(LV, 0));
        if (dy === -1 && r() < 0.12) P(cx + dx, cy - 2, cz + dz, mkb(LV, 0));
      } }
    };
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; const nb = 1 + r.int(2); const used = new Set();
    for (let b = 0; b < nb; b++) {
      let di = r.int(4); while (used.has(di)) di = (di + 1) & 3; used.add(di); const [dx, dz] = dirs[di];
      const len = 2 + r.int(2); let x = t.x, y = t.y + h - 2 - r.int(2), z = t.z;
      for (let k = 1; k <= len; k++) { x += dx; z += dz; if (k > 1) y++; P(x, y, z, mkb(LOG, dx ? 1 : 2), true); }
      P(x, y + 1, z, LOG, true); canopy(x, y + 2, z);
    }
    if (nb === 1 || r() < 0.5) canopy(t.x, t.y + h, t.z);
    return true;
  };
  // decoration after the terrain: pink petals, mangrove swamps, the deep dark
  const DD = {
    noise(g) { return g._ddN || (g._ddN = new Perlin(hash32(g.seed !== undefined ? g.seed : g.s, 333))); },
    at(g, x, z) { return this.noise(g).noise2(x / 140 + 7.7, z / 140 - 3.3) > 0.32; },
  };
  globalThis.DeepDark = DD;
  const gen = WorldGen2.prototype.generate;
  WorldGen2.prototype.generate = function (dim, cx, cz) {
    const r = gen.call(this, dim, cx, cz);
    if (dim !== 0 || this.flat) return r;
    try {
      const c = structCtx(r, cx, cz, WORLD_MIN_Y); const R = RNG(hash32(this.seed !== undefined ? this.seed : this.s, cx, cz, 8181));
      const topOf = (X, Z) => { let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !B_SOLID[c.get(X, y, Z) & ID_MASK] && (c.get(X, y, Z) & ID_MASK) !== BID.water) y--; return y; };
      // mangrove swamps: flood the low ground first (the floor sits just under sea level), so trees placed later stand in water
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const b = BIOMES[r.biomes[z * 16 + x]]; if (!b || b.name !== 'mangrove_swamp') continue; const X = c.x0 + x, Z = c.z0 + z;
        let y = topOf(X, Z); for (;;) { const id = c.get(X, y, Z) & ID_MASK; if (id === BID.water || BLOCKS[id].leaves || /_log$/.test(BLOCKS[id].name) || (!B_SOLID[id] && id)) y--; else break; }
        if (y >= SEA_LEVEL - 1 && y <= SEA_LEVEL + 2) { for (let yy = SEA_LEVEL - 1; yy <= y + 8; yy++) { const id = c.get(X, yy, Z) & ID_MASK; if (yy <= SEA_LEVEL - 1) c.set(X, yy, Z, BID.water); else if (id && !BLOCKS[id].leaves) c.set(X, yy, Z, 0); } c.set(X, SEA_LEVEL - 2, Z, BID.mud); }
      }
      let mangroves = 0;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const b = BIOMES[r.biomes[z * 16 + x]]; if (!b) continue; const X = c.x0 + x, Z = c.z0 + z;
        if (b.name === 'cherry_grove') {
          const y = topOf(X, Z); const ab = c.get(X, y + 1, Z) & ID_MASK; if ((c.get(X, y, Z) & ID_MASK) !== BID.grass_block || (ab && !BLOCKS[ab].replaceable)) continue;
          if (R() < 0.12) c.set(X, y + 1, Z, mkb(BID.pink_petals, R.int(4) | (R.int(4) << 2)));
        } else if (b.name === 'pale_garden') {
          // pale moss patches, carpets, eyeblossoms; pale hanging moss under the canopy
          let y = topOf(X, Z); while (y > WORLD_MIN_Y && BLOCKS[c.get(X, y, Z) & ID_MASK].leaves) { if (!(c.get(X, y - 1, Z) & ID_MASK) && R() < 0.15) { const n = 1 + R.int(3); for (let k = 1; k <= n && !(c.get(X, y - k, Z) & ID_MASK); k++) c.set(X, y - k, Z, mkb(BID.pale_hanging_moss, k === n ? 1 : 0)); } y--; while (y > WORLD_MIN_Y && !(c.get(X, y, Z) & ID_MASK)) y--; }
          if ((c.get(X, y, Z) & ID_MASK) === BID.grass_block) {
            const n = this._pgN || (this._pgN = new Perlin(hash32(this.s, 909))); if (n.noise2(X / 9, Z / 9) > 0.15) c.set(X, y, Z, BID.pale_moss_block);
            const ab = c.get(X, y + 1, Z) & ID_MASK; if (!ab || BLOCKS[ab].replaceable) { const t2 = R(); if (t2 < 0.08 && (c.get(X, y, Z) & ID_MASK) === BID.pale_moss_block) c.set(X, y + 1, Z, BID.pale_moss_carpet); else if (t2 < 0.095) c.set(X, y + 1, Z, BID.closed_eyeblossom); }
          }
        } else if (b.name === 'bamboo_jungle') {
          let y = topOf(X, Z); while (y > SEA_LEVEL && (BLOCKS[c.get(X, y, Z) & ID_MASK].leaves || !(c.get(X, y, Z) & ID_MASK))) y--; const g0 = c.get(X, y, Z) & ID_MASK; if ((g0 !== BID.grass_block && g0 !== BID.podzol) || y < SEA_LEVEL) continue;
          const n = this._bjN || (this._bjN = new Perlin(hash32(this.s, 910))); const dens = n.noise2(X / 12, Z / 12);
          if (dens > -0.35 && R() < 0.22 + dens * 0.3) {
            if (BID.podzol !== undefined) c.set(X, y, Z, BID.podzol);
            const ab = c.get(X, y + 1, Z) & ID_MASK; if (ab && !BLOCKS[ab].replaceable) continue;
            const h = 5 + R.int(11); let k = 0; for (; k < h && !(c.get(X, y + 1 + k, Z) & ID_MASK) || k === 0; k++) { const fromTop = h - 1 - k; const leaves = fromTop === 0 || fromTop === 1 ? 2 : fromTop === 2 ? 1 : 0; c.set(X, y + 1 + k, Z, mkb(BID.bamboo, (h > 10 ? 1 : 0) | (leaves << 1) | (fromTop === 0 ? 8 : 0))); }
          }
        } else if (b.name === 'mangrove_swamp') {
          let y = topOf(X, Z); while ((c.get(X, y, Z) & ID_MASK) === BID.water) y--;
          const id = c.get(X, y, Z) & ID_MASK;
          if (id === BID.grass_block || id === BID.dirt || id === BID.sand || id === BID.clay || id === BID.gravel) { c.set(X, y, Z, BID.mud); if ((c.get(X, y - 1, Z) & ID_MASK) === BID.dirt) c.set(X, y - 1, Z, BID.mud); }
          if (x >= 3 && x <= 12 && z >= 3 && z <= 12 && mangroves < 3 && R() < 0.015) { this.mangrove(c, X, y + 1, Z, R); mangroves++; }
        }
      }
      // the deep dark
      if (DD.at(this, c.x0 + 8, c.z0 + 8)) {
        const rock = (v) => { const id = v & ID_MASK; return id === BID.stone || id === BID.deepslate || id === BID.tuff || id === BID.granite || id === BID.diorite || id === BID.andesite || id === BID.gravel; };
        for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) for (let y = WORLD_MIN_Y + 4; y < -2; y++) {
          const X = c.x0 + x, Z = c.z0 + z; if (c.get(X, y, Z) & ID_MASK) continue;
          const below = c.get(X, y - 1, Z), above = c.get(X, y + 1, Z);
          if (rock(below) && R() < 0.75) {
            c.set(X, y - 1, Z, BID.sculk); const t = R();
            if (t < 0.012) c.set(X, y, Z, BID.sculk_sensor);
            else if (t < 0.014) { c.set(X, y - 1, Z, BID.sculk_catalyst); }
            else if (t < 0.0165) c.set(X, y, Z, mkb(BID.sculk_shrieker, 2));
          }
          if (rock(above) && R() < 0.4) c.set(X, y + 1, Z, BID.sculk);
          if (!(c.get(X, y, Z) & ID_MASK) && R() < 0.12) { let f = 0; for (let d = 0; d < 6; d++) { const D = DIRS[d]; const nx = x + D[0], nz = z + D[2]; if (nx < 0 || nx > 15 || nz < 0 || nz > 15) continue; if (rock(c.get(X + D[0], y + D[1], Z + D[2]))) f |= 1 << d; } if (f) c.set(X, y, Z, mkb(BID.sculk_vein, f)); }
        }
      }
    } catch (e) { console.warn('biomes2', e); }
    return r;
  };
  // a mangrove tree (UpwardsBranchingTrunkPlacer + MangroveRootPlacer, simplified): arching roots into the mud,
  // a trunk lifted above the water, a broad canopy with hanging propagules
  WorldGen2.prototype.mangrove = function (c, X, Y, Z, R) {
    const LOG = BID.mangrove_log, LV = BID.mangrove_leaves, ROOT = BID.mangrove_roots;
    const free = (x, y, z) => { if (!c.inside(x, z)) return false; const id = c.get(x, y, z) & ID_MASK; return !id || id === BID.water || BLOCKS[id].replaceable || BLOCKS[id].aqua; };
    const lift = 2 + R.int(2); const h = 5 + R.int(3);
    // roots: four arches from the trunk base out and down into the mud
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      if (R() < 0.25) continue; let x = X, z = Z;
      for (let k = 0; k <= lift + 1; k++) { const y = Y + lift - k; if (k > 0 && k % 2 === 1) { x += dx; z += dz; } if (!c.inside(x, z)) break; const id = c.get(x, y, z) & ID_MASK;
        if (id === BID.mud) { c.set(x, y, z, BID.muddy_mangrove_roots); break; } if (free(x, y, z)) c.set(x, y, z, ROOT); else break; }
    }
    for (let k = lift; k < lift + h; k++) if (free(X, Y + k, Z)) c.set(X, Y + k, Z, LOG);
    const top = Y + lift + h;
    for (let dy = -2; dy <= 1; dy++) { const rad = dy === 1 ? 2 : 3; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
      if (dx * dx + dz * dz > rad * rad + 1 || R() < 0.12) continue; const x = X + dx, y = top + dy, z = Z + dz; if (!free(x, y, z) || (dx === 0 && dz === 0 && dy < 0)) continue;
      c.set(x, y, z, LV); if (dy === -2 && R() < 0.15 && free(x, y - 1, z)) c.set(x, y - 1, z, mkb(BID.mangrove_propagule, 1));
    } }
  };
})();
