// ===== Mushroom fields, desert wells, fossils (generation) =====
// Mushroom fields: where continentalness falls below -1.05 (vanilla's rule; about 2% of the map, far out at sea). The
// sea floor there is raised into islands of mycelium, with huge red and brown mushrooms (HugeRedMushroomFeature /
// HugeBrownMushroomFeature) and small mushrooms. No hostile mob spawns there. Small mushrooms also grow in swamps,
// taigas, dark forests (with the odd huge one) and dark caves.
// Desert wells (DesertWellFeature): a sandstone well with water, a slab roof on four pillars, and suspicious sand with
// the desert_well_archaeology loot. Fossils (FossilFeature): a skeleton of bone blocks buried in deserts and swamps,
// sometimes with coal ore, below y 40-ish; deeper ones (below y 0) use diamond ore like vanilla's deepslate fossils.
BIO.mushroom_fields = BIOME('mushroom_fields', { grass: 0x55C93F, foliage: 0x2BBB0F, water: 0x3F76E4, temp: 0.9, grassDensity: 0, flowers: 0 }); BIO.mushroom_fields.vtemp = 0.9; BIO.mushroom_fields.noHostile = true;
(function () {
  const pb = pickBiome2;
  pickBiome2 = function (T, H, C, E, W) { if (C < -1.05) return 'mushroom_fields'; return pb(T, H, C, E, W); };
  const RED = () => BID.red_mushroom_block, BROWN = () => BID.brown_mushroom_block, STEM = () => BID.mushroom_stem;
  // HugeRedMushroomFeature: a stem 5-12 tall under a dome-shaped cap; HugeBrownMushroomFeature: a wide flat cap
  const hugeMushroom = (c, X, Y, Z, R, red) => {
    const h = 4 + R.int(3) + (R() < 0.08 ? 4 : 0);
    for (let k = 0; k < h; k++) { if (!c.inside(X, Z)) return; const id = c.get(X, Y + k, Z) & ID_MASK; if (id && !BLOCKS[id].replaceable && !BLOCKS[id].leaves) return; }
    for (let k = 0; k < h; k++) c.set(X, Y + k, Z, mkb(STEM(), 0b001111));
    const put = (x, y, z, faces, id) => { if (!c.inside(x, z)) return; const cur = c.get(x, y, z) & ID_MASK; if (cur && !BLOCKS[cur].replaceable && !BLOCKS[cur].leaves) return; c.set(x, y, z, mkb(id, faces)); };
    if (red) {
      const top = Y + h; const rad = 2;
      for (let dy = -3; dy <= 0; dy++) { const r = dy === 0 ? rad - 1 : rad; for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        const edge = Math.abs(dx) === r || Math.abs(dz) === r; if (dy < 0 && !edge) continue; if (dy < 0 && Math.abs(dx) === r && Math.abs(dz) === r) continue;
        let f = 0; if (dz === -r) f |= 1; if (dz === r) f |= 2; if (dx === -r) f |= 4; if (dx === r) f |= 8; if (dy === 0) f |= 32; put(X + dx, top + dy, Z + dz, f, RED());
      } }
    } else {
      const top = Y + h; const r = 3;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { if (Math.abs(dx) === r && Math.abs(dz) === r) continue; let f = 32; if (dz === -r || (Math.abs(dx) === r && dz < 0)) f |= 1; if (dz === r || (Math.abs(dx) === r && dz > 0)) f |= 2; if (dx === -r || (Math.abs(dz) === r && dx < 0)) f |= 4; if (dx === r || (Math.abs(dz) === r && dx > 0)) f |= 8; put(X + dx, top, Z + dz, f, BROWN()); }
    }
  };
  globalThis.HugeMushroom = hugeMushroom;
  const gen = WorldGen2.prototype.generate;
  WorldGen2.prototype.generate = function (dim, cx, cz) {
    const r = gen.call(this, dim, cx, cz);
    if (dim !== 0 || this.flat) return r;
    try {
      const c = structCtx(r, cx, cz, WORLD_MIN_Y); const R = RNG(hash32(this.s, cx, cz, 4242)); const o = this._mfC || (this._mfC = new Float64Array(6));
      const topOf = (X, Z) => { let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y && !B_SOLID[c.get(X, y, Z) & ID_MASK] && (c.get(X, y, Z) & ID_MASK) !== BID.water) y--; return y; };
      let anyMush = false;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const b = BIOMES[r.biomes[z * 16 + x]]; if (!b) continue; const X = c.x0 + x, Z = c.z0 + z; const n = b.name;
        if (n === 'mushroom_fields') {
          anyMush = true;
          // raise the sea floor into an island: higher the lower the continentalness
          this.clim(X, Z, o); const target = Math.min(SEA_LEVEL + 9, Math.floor(SEA_LEVEL - 2 + (-1.05 - o[0]) * 55));
          let y = topOf(X, Z); let floor = y; while (floor > WORLD_MIN_Y && (c.get(X, floor, Z) & ID_MASK) === BID.water) floor--;
          if (target > floor) for (let yy = floor + 1; yy <= target; yy++) c.set(X, yy, Z, BID.stone);
          const top = Math.max(floor, target);
          if (top >= SEA_LEVEL - 1) { for (let yy = top + 1; yy <= SEA_LEVEL + 12; yy++) { const id = c.get(X, yy, Z) & ID_MASK; if (id === BID.water || BLOCKS[id].aqua) c.set(X, yy, Z, 0); } }
          for (let k = 0; k < 4; k++) { const id = c.get(X, top - k, Z) & ID_MASK; if (id === BID.stone || id === BID.dirt || id === BID.sand || id === BID.gravel || id === BID.grass_block || id === BID.clay) c.set(X, top - k, Z, k === 0 ? (top >= SEA_LEVEL - 1 ? BID.mycelium : BID.dirt) : BID.dirt); }
        }
      }
      if (anyMush) for (let i = 0; i < 24; i++) {
        const x = R.int(16), z = R.int(16); const b = BIOMES[r.biomes[z * 16 + x]]; if (!b || b.name !== 'mushroom_fields') continue;
        const X = c.x0 + x, Z = c.z0 + z; const y = topOf(X, Z); if ((c.get(X, y, Z) & ID_MASK) !== BID.mycelium || (c.get(X, y + 1, Z) & ID_MASK)) continue;
        if (i < 2 && x >= 3 && x <= 12 && z >= 3 && z <= 12) hugeMushroom(c, X, y + 1, Z, R, R() < 0.5); else c.set(X, y + 1, Z, R() < 0.5 ? BID.red_mushroom : BID.brown_mushroom);
      }
      // small mushrooms elsewhere: swamps, taigas, dark forests (huge ones too), and dark caves
      for (let i = 0; i < 4; i++) {
        const x = R.int(16), z = R.int(16); const b = BIOMES[r.biomes[z * 16 + x]]; if (!b) continue; const X = c.x0 + x, Z = c.z0 + z;
        if (/swamp|taiga|dark_forest|old_growth/.test(b.name) && R() < 0.35) { const y = topOf(X, Z); const g0 = c.get(X, y, Z) & ID_MASK; if ((g0 === BID.grass_block || g0 === BID.podzol) && !(c.get(X, y + 1, Z) & ID_MASK)) { if (b.name === 'dark_forest' && i === 0 && R() < 0.3 && x >= 3 && x <= 12 && z >= 3 && z <= 12) hugeMushroom(c, X, y + 1, Z, R, R() < 0.5); else c.set(X, y + 1, Z, R() < 0.5 ? BID.red_mushroom : BID.brown_mushroom); } }
        // caves
        const yy = WORLD_MIN_Y + 8 + R.int(60); if (!(c.get(X, yy, Z) & ID_MASK) && (c.get(X, yy - 1, Z) & ID_MASK) === BID.stone && R() < 0.4) c.set(X, yy, Z, R() < 0.5 ? BID.red_mushroom : BID.brown_mushroom);
      }
      // fossils: deserts and swamps, 1 in 64 chunks
      const mid = BIOMES[r.biomes[8 * 16 + 8]];
      if (mid && /desert|swamp/.test(mid.name) && R() < 1 / 64) {
        const deep = R() < 0.3; const Y = deep ? -30 + R.int(20) : 20 + R.int(25); const along = R() < 0.5; const len = 5 + R.int(5); const ore = deep ? BID.diamond_ore : BID.coal_ore;
        const X0 = c.x0 + 3, Z0 = c.z0 + 3;
        const P = (x, y, z, v) => { if (!c.inside(x, z)) return; if (R() < 0.1) return; const id = c.get(x, y, z) & ID_MASK; if (!id || id === BID.water || id === BID.bedrock) return; c.set(x, y, z, R() < 0.1 && ore !== undefined ? ore : v); };
        for (let k = 0; k < len; k++) { // spine with ribs (FossilFeature's spine templates, simplified)
          const x = along ? X0 + k : X0 + 4, z = along ? Z0 + 4 : Z0 + k; P(x, Y, z, mkb(BID.bone_block, along ? 1 : 2));
          if (k % 2 === 1) for (let s = -1; s <= 1; s += 2) for (let j = 1; j <= 3; j++) { const rx = along ? x : x + s * Math.min(j, 2), rz = along ? z + s * Math.min(j, 2) : z; P(rx, Y + (j === 3 ? -1 : 0) + (j === 1 ? 1 : 0), rz, BID.bone_block); }
        }
        if (R() < 0.5) { const x = along ? X0 + len : X0 + 4, z = along ? Z0 + 4 : Z0 + len; for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) for (let dz = 0; dz < 3; dz++) if (dx !== 1 || dy !== 1) P(x + (along ? dx : dx - 1), Y + dy - 1, z + (along ? dz - 1 : dz), BID.bone_block); } // skull
      }
    } catch (e) { console.warn('world3', e); }
    return r;
  };
})();
// ---- desert wells ----
OWS.defs.push({
  name: 'desert_well', salt: 30010, spacing: 12, sep: 4,
  make(g, ccx, ccz, r) {
    if (r() > 0.25) return null; const x = ccx * 16 + 5, z = ccz * 16 + 5; if (g.biomeAt2(x + 2, z + 2).name !== 'desert') return null;
    const y = g.surfaceY(x + 2, z + 2); if (y < SEA_LEVEL) return null; return { x0: x, y0: y, z0: z, w: 5, d: 5, rot: 0, bb: { x0: x, z0: z, x1: x + 5, z1: z + 5 } };
  },
  draw(g, L, W) { // DesertWellFeature
    const SS = BID.sandstone, SL = BID.sandstone_slab;
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) { W.down(x, -1, z, SS); W.set(x, 0, z, SS); for (let y = 1; y <= 5; y++) W.set(x, y, z, 0); }
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) if (x === 0 || z === 0 || x === 4 || z === 4) W.set(x, 1, z, (x === 2 || z === 2) ? SL : SS);
    W.set(2, 0, 2, BID.water); W.set(1, 0, 2, BID.water); W.set(3, 0, 2, BID.water); W.set(2, 0, 1, BID.water); W.set(2, 0, 3, BID.water);
    W.set(2, -1, 2, BID.sandstone); W.brushable(2, -1, 2, 'suspicious_sand', 'desert_well_archaeology');
    for (const [x, z] of [[1, 1], [1, 3], [3, 1], [3, 3]]) for (let y = 1; y <= 3; y++) W.set(x, y, z, SS);
    for (let x = 1; x <= 3; x++) for (let z = 1; z <= 3; z++) W.set(x, 4, z, (x === 2 && z === 2) ? SS : SL);
  },
});
