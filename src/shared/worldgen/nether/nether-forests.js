// ===== Crimson and warped forests =====
// Two Nether biomes chosen per column by their own noise (the Nether wastes stay everywhere else). Their surface rule
// turns exposed netherrack floors into nylium; the vegetation follows the vanilla features: huge fungi
// (HugeFungusFeature: stem 4-13 tall, doubled 1 in 12, thick 6% of the time, a hat of wart blocks with shroomlights
// and, for crimson, hanging weeping vines), the nether forest vegetation patches (crimson: roots 87, crimson fungus 11,
// warped fungus 1; warped: roots 85, warped fungus 13, crimson roots 1, crimson fungus 1, plus nether sprouts),
// weeping vines from the ceiling over wart-block blobs, and twisting vines from the floor. Everything here uses its
// own random stream, so the terrain, ores and structures of the Nether wastes are where they always were.
BIO.crimson_forest = BIOME('crimson_forest', { temp: 2, rain: false, grassDensity: 0, flowers: 0, nether: true, fog: 0x330303 });
BIO.warped_forest = BIOME('warped_forest', { temp: 2, rain: false, grassDensity: 0, flowers: 0, nether: true, fog: 0x1A051A });
BIO.nether_wastes.fog = 0x330808;
BIO.soul_sand_valley = BIOME('soul_sand_valley', { temp: 2, rain: false, grassDensity: 0, flowers: 0, nether: true, fog: 0x1B4745 });
BIO.basalt_deltas = BIOME('basalt_deltas', { temp: 2, rain: false, grassDensity: 0, flowers: 0, nether: true, fog: 0x685F70 });

const NetherForest = {
  // the per-column biome (also used by the main thread for fog, sounds and spawning when a chunk has no biome array)
  biomeAt(g, x, z) {
    const A = g._nfA || (g._nfA = new Perlin(hash32(g.s, 22))), Bn = g._nfB || (g._nfB = new Perlin(hash32(g.s, 23)));
    const c = A.noise2(x / 120, z / 120) + A.noise2(x / 37 + 91.7, z / 37 - 44.1) * 0.18;
    const w = Bn.noise2(x / 120 - 61.3, z / 120 + 27.9) + Bn.noise2(x / 37 + 12.5, z / 37 + 70.3) * 0.18;
    if (c > 0.16 && c >= w) return BIO.crimson_forest;
    if (w > 0.16) return BIO.warped_forest;
    // soul sand valleys and basalt deltas take part of what would otherwise be Nether wastes (their own noises)
    const Sn = g._nfS || (g._nfS = new Perlin(hash32(g.s, 24))), Dn = g._nfD || (g._nfD = new Perlin(hash32(g.s, 25)));
    const sv = Sn.noise2(x / 110 + 13.1, z / 110 - 7.9) + Sn.noise2(x / 33 - 4.2, z / 33 + 9.6) * 0.15;
    const dv = Dn.noise2(x / 100 - 31.7, z / 100 + 19.3) + Dn.noise2(x / 31 + 2.6, z / 31 - 15.1) * 0.15;
    if (sv > 0.2 && sv >= dv) return BIO.soul_sand_valley;
    if (dv > 0.22) return BIO.basalt_deltas;
    return BIO.nether_wastes;
  },
  // HugeFungusFeature.place (not planted: the stem may be thick, the hat may drop vines)
  huge(get, set, R, x, y, z, w, planted, inChunk) {
    const STEM = BID[w + '_stem'], HAT = BID[w === 'crimson' ? 'nether_wart_block' : 'warped_wart_block'], LIGHT = BID.shroomlight, VINE = BID.weeping_vines;
    const crimson = w === 'crimson';
    const ok = (xx, yy, zz) => { if (inChunk && (xx < 0 || xx > 15 || zz < 0 || zz > 15)) return false; if (yy < 1 || yy > 126) return false; const v = get(xx, yy, zz) & ID_MASK; return v === 0 || (BLOCKS[v].plant && !BLOCKS[v].fungus) || BLOCKS[v].netherVine || (BLOCKS[v].fungus && xx === x && yy === y && zz === z); };
    let height = 4 + R.int(10); if (R.int(12) === 0) height *= 2;
    if (y + height + 1 >= 127) return false;
    const thick = !planted && R() < 0.06;
    const sr = thick ? 1 : 0;
    for (let dx = -sr; dx <= sr; dx++) for (let dz = -sr; dz <= sr; dz++) {
      const corner = thick && Math.abs(dx) === sr && Math.abs(dz) === sr;
      for (let dy = 0; dy < height; dy++) { const X = x + dx, Y = y + dy, Z = z + dz; if (!ok(X, Y, Z)) continue; if (corner) { if (R() < 0.1) set(X, Y, Z, STEM); } else set(X, Y, Z, STEM); }
    }
    const vines = (X, Y, Z) => { // HugeFungusFeature.placeWeepingVines
      let n = 1 + R.int(5); if (R.int(7) === 0) n *= 2;
      for (let k = 0; k < n; k++) { const yy = Y - k; if (!ok(X, yy, Z) || (get(X, yy, Z) & ID_MASK) !== 0) { if (k) set(X, yy + 1, Z, mkb(VINE, 0)); return; } set(X, yy, Z, mkb(VINE, k === n - 1 ? 0 : 1)); }
    };
    const hatBlock = (X, Y, Z, decor, hat, vine) => {
      if (R() < decor) set(X, Y, Z, LIGHT);
      else if (R() < hat) { set(X, Y, Z, HAT); if (crimson && R() < vine && (get(X, Y - 1, Z) & ID_MASK) === 0) vines(X, Y - 1, Z); }
    };
    const hatStart = Math.min(R.int(1 + Math.floor(height / 3)) + 5, height), hatBottom = height - hatStart;
    for (let dy = hatBottom; dy <= height; dy++) {
      let r = dy < height - R.int(3) ? 2 : 1;
      if (hatStart > 8 && dy < hatBottom + 4) r = 3;
      if (thick) r++;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        const ex = dx === -r || dx === r, ez = dz === -r || dz === r;
        const inside = !ex && !ez && dy !== height, corner = ex && ez, bottom = dy < hatBottom + 3;
        const X = x + dx, Y = y + dy, Z = z + dz; if (!ok(X, Y, Z) || (get(X, Y, Z) & ID_MASK) === STEM) continue;
        if (bottom) { if (!inside) { if ((get(X, Y - 1, Z) & ID_MASK) === HAT) set(X, Y, Z, HAT); else if (R() < 0.15) { set(X, Y, Z, HAT); if (crimson && R() < 0.11 && (get(X, Y - 1, Z) & ID_MASK) === 0) vines(X, Y - 1, Z); } } }
        else if (inside) hatBlock(X, Y, Z, 0.1, 0.2, crimson ? 0.1 : 0);
        else if (corner) hatBlock(X, Y, Z, 0.01, 0.7, crimson ? 0.083 : 0);
        else hatBlock(X, Y, Z, 0.0005, 0.98, crimson ? 0.07 : 0);
      }
    }
    return true;
  },
};

// soul sand valleys (SoulSandValley surface rule: soul sand and soul soil floors; basalt pillars, nether fossils of bone
// blocks, patches of soul fire on soul soil) and basalt deltas (basalt and blackstone surfaces, lava deltas rimmed with
// magma blocks, small basalt columns). Their own random stream, like the forests.
NetherForest.valleyDeltas = function (g, cx, cz, get, set, biomes) {
  const R = RNG(hash32(g.s, cx, cz, 1733)); const NR = BID.netherrack, x0 = cx * 16, z0 = cz * 16;
  const kind = (x, z) => { const b = biomes[(z << 4) | x]; return b === BIO.soul_sand_valley.id ? 'soul' : b === BIO.basalt_deltas.id ? 'delta' : null; };
  const SN = g._nfS2 || (g._nfS2 = new Perlin(hash32(g.s, 26)));
  const floors = { soul: [], delta: [] };
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const k = kind(x, z); if (!k) continue;
    for (let y = 31; y < 122; y++) {
      const v = get(x, y, z) & ID_MASK; if (v !== NR) continue;
      const up = get(x, y + 1, z) & ID_MASK, dn = get(x, y - 1, z) & ID_MASK;
      const n = SN.noise3 ? SN.noise3((x0 + x) / 8, y / 8, (z0 + z) / 8) : SN.noise2((x0 + x) / 8 + y * 0.37, (z0 + z) / 8);
      if (k === 'soul') { if (up === 0) { set(x, y, z, n > 0.02 ? BID.soul_soil : BID.soul_sand); floors.soul.push([x, y, z]); for (let d = 1; d <= 3; d++) if ((get(x, y - d, z) & ID_MASK) === NR) set(x, y - d, z, n > 0.12 ? BID.soul_soil : BID.soul_sand); } else if (dn === 0) set(x, y, z, BID.soul_sand); }
      else { if (up === 0 || dn === 0) { set(x, y, z, n > 0.15 ? BID.blackstone : BID.basalt); if (up === 0) { floors.delta.push([x, y, z]); if ((get(x, y - 1, z) & ID_MASK) === NR) set(x, y - 1, z, BID.basalt); } } }
    }
  }
  // soul sand valley: basalt pillars from the floor to the ceiling, nether fossils, soul fire
  for (let i = 0; i < 2 && floors.soul.length; i++) {
    if (R() < 0.5) continue; const [x, y, z] = floors.soul[R.int(floors.soul.length)];
    let top = y + 1; while (top < 126 && !(get(x, top, z) & ID_MASK)) top++; if (top >= 126 || top - y > 40) continue;
    for (let yy = y + 1; yy < top; yy++) set(x, yy, z, BID.basalt);
  }
  if (floors.soul.length && R() < 0.35) { // NetherFossilFeature: a ribcage of bone blocks half buried in the floor
    const [x, y, z] = floors.soul[R.int(floors.soul.length)]; const along = R() < 0.5; const len = 3 + R.int(4), h = 2 + R.int(3);
    for (let k = 0; k < len; k++) {
      const ax = along ? x + k : x, az = along ? z : z + k; if (ax > 15 || az > 15) break;
      set(ax, y, az, mkb(BID.bone_block, along ? 1 : 2));
      if (k % 2 === 0) for (let s = -1; s <= 1; s += 2) for (let j = 1; j <= h; j++) { const rx = along ? ax : ax + s * (j === h ? 1 : 2), rz = along ? az + s * (j === h ? 1 : 2) : az; if (rx < 0 || rx > 15 || rz < 0 || rz > 15) continue; if (!(get(rx, y + j, rz) & ID_MASK)) set(rx, y + j, rz, BID.bone_block); }
    }
  }
  for (const [x, y, z] of floors.soul) if ((get(x, y, z) & ID_MASK) === BID.soul_soil && !(get(x, y + 1, z) & ID_MASK) && R() < 0.02) set(x, y + 1, z, BID.soul_fire);
  // basalt deltas: lava deltas with magma rims, small basalt columns
  for (let i = 0; i < 8 && floors.delta.length; i++) {
    const [x, y, z] = floors.delta[R.int(floors.delta.length)]; const r = 1 + R.int(3);
    for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) {
      const X = x + dx, Z = z + dz; if (X < 1 || X > 14 || Z < 1 || Z > 14) continue; const d = Math.hypot(dx, dz) + R() * 0.6;
      const v = get(X, y, Z) & ID_MASK; if (v !== BID.basalt && v !== BID.blackstone) continue; if (get(X, y + 1, Z) & ID_MASK) continue;
      if (d <= r) { let ok = true; for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = get(X + ex, y, Z + ez) & ID_MASK; if (!n || n === BID.lava && false) ok = false; } if (ok && (get(X, y - 1, Z) & ID_MASK)) set(X, y, Z, BID.lava); }
      else if (d <= r + 1.2) set(X, y, Z, BID.magma_block);
    }
  }
  for (let i = 0; i < 6 && floors.delta.length; i++) {
    const [x, y, z] = floors.delta[R.int(floors.delta.length)]; const h = 1 + R.int(R() < 0.2 ? 6 : 3);
    for (let j = 1; j <= h && !(get(x, y + j, z) & ID_MASK); j++) set(x, y + j, z, BID.basalt);
  }
};
WorldGen.prototype.netherDecorate = function (cx, cz, get, set) {
  const x0 = cx * 16, z0 = cz * 16; const biomes = new Uint8Array(256);
  let any = false, other = false;
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const b = NetherForest.biomeAt(this, x0 + x, z0 + z); biomes[(z << 4) | x] = b.id; if (b === BIO.crimson_forest || b === BIO.warped_forest) any = true; else if (b !== BIO.nether_wastes) other = true; }
  if (other) NetherForest.valleyDeltas(this, cx, cz, get, set, biomes);
  if (!any) return biomes;
  const R = RNG(hash32(this.s, cx, cz, 1601));
  const NR = BID.netherrack, AIR = 0;
  const kind = (x, z) => { const b = biomes[(z << 4) | x]; return b === BIO.crimson_forest.id ? 'crimson' : b === BIO.warped_forest.id ? 'warped' : null; };
  const floors = []; // [x, y, z, kind]
  // surface: exposed netherrack floors become nylium
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const w = kind(x, z); if (!w) continue; const NY = BID[w + '_nylium'];
    for (let y = 31; y < 122; y++) if ((get(x, y, z) & ID_MASK) === NR && (get(x, y + 1, z) & ID_MASK) === AIR) { set(x, y, z, NY); floors.push([x, y, z, w]); }
  }
  // huge fungi (vanilla count 8 per chunk on nylium floors; here they are kept inside the chunk, so up to 6 of 30 tries)
  for (let i = 0, placed = 0; i < 30 && placed < 6 && floors.length; i++) {
    const f = floors[R.int(floors.length)]; const [x, y, z, w] = f; if (x < 4 || x > 11 || z < 4 || z > 11) continue;
    if ((get(x, y + 1, z) & ID_MASK) !== AIR) continue;
    if (NetherForest.huge(get, set, R, x, y + 1, z, w, false, true)) placed++;
  }
  // vegetation patches
  for (const [x, y, z, w] of floors) {
    if ((get(x, y + 1, z) & ID_MASK) !== AIR) continue; const k = R();
    let v = 0;
    if (w === 'crimson') { if (k < 0.22) { const q = R() * 99; v = q < 87 ? BID.crimson_roots : q < 98 ? BID.crimson_fungus : BID.warped_fungus; } }
    else if (k < 0.2) { const q = R() * 100; v = q < 85 ? BID.warped_roots : q < 98 ? BID.warped_fungus : q < 99 ? BID.crimson_roots : BID.crimson_fungus; }
    else if (k < 0.3) v = BID.nether_sprouts;
    else if (k < 0.318) { // twisting vines (TwistingVinesFeature: 1-8 tall columns)
      let n = 1 + R.int(8); let yy = y + 1; for (let j = 0; j < n; j++) { if ((get(x, yy + j + 1, z) & ID_MASK) !== AIR || yy + j > 125) { n = j + 1; break; } }
      for (let j = 0; j < n; j++) set(x, yy + j, z, mkb(BID.twisting_vines, j === n - 1 ? 0 : 1));
      continue;
    }
    if (v) set(x, y + 1, z, v);
  }
  // crimson ceilings: wart-block blobs with weeping vines (WeepingVinesFeature)
  for (let i = 0; i < 10; i++) {
    const x = 1 + R.int(14), z = 1 + R.int(14); if (kind(x, z) !== 'crimson') continue;
    let y = 40 + R.int(80); for (; y < 124; y++) if ((get(x, y, z) & ID_MASK) === AIR && (get(x, y + 1, z) & ID_MASK) === NR) break;
    if (y >= 124) continue;
    set(x, y, z, BID.nether_wart_block);
    for (let k = 0; k < 60; k++) { const xx = x + R.int(5) - 2, yy = y - R.int(2), zz = z + R.int(5) - 2; if (xx < 0 || xx > 15 || zz < 0 || zz > 15) continue; if ((get(xx, yy, zz) & ID_MASK) !== AIR) continue; let n = 0; for (const d of DIRS) { const v = get(xx + d[0], yy + d[1], zz + d[2]) & ID_MASK; if (v === NR || v === BID.nether_wart_block) n++; } if (n === 1) set(xx, yy, zz, BID.nether_wart_block); }
    for (let k = 0; k < 40; k++) {
      const xx = x + R.int(7) - 3, zz = z + R.int(7) - 3, yy = y - R.int(3); if (xx < 0 || xx > 15 || zz < 0 || zz > 15) continue;
      if ((get(xx, yy, zz) & ID_MASK) !== AIR) continue; const above = get(xx, yy + 1, zz) & ID_MASK; if (above !== NR && above !== BID.nether_wart_block) continue;
      let n = 1 + R.int(6); if (R.int(8) === 0) n *= 2;
      let j = 0; for (; j < n; j++) if ((get(xx, yy - j, zz) & ID_MASK) !== AIR || yy - j < 32) break;
      for (let q = 0; q < j; q++) set(xx, yy - q, zz, mkb(BID.weeping_vines, q === j - 1 ? 0 : 1));
    }
  }
  return biomes;
};
