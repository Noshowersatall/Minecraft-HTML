// ===== Icebergs and blue ice in frozen oceans (generation) =====
// iceberg_packed (1 in 16 frozen-ocean chunks) and iceberg_blue (1 in 200) after IcebergFeature: a mound above sea level
// whose radius shrinks with height, snow on its upper part, and a deeper base under the water; blue_ice (BlueIceFeature,
// 0..19 tries per chunk at y 30..61) grows clusters of blue ice in the water against packed ice. Their own random
// streams, so the rest of the world is generated exactly as before.
(function () {
  if (typeof WorldGen2 === 'undefined') return;
  const ok = (v) => { const id = v & ID_MASK; return id === 0 || id === BID.water || id === BID.ice || id === BID.snow_block || id === BID.snow; };
  function iceberg(gen, r, ox, oz, main, x0, z0, get, set) {
    const S = SEA_LEVEL; // the first air layer above the water
    const ellipse = r() > 0.7; const ang = r() * Math.PI * 2;
    let H = ellipse ? 6 + r.int(6) : 3 + r.int(15); if (!ellipse && r() > 0.9) H += 7 + r.int(19);
    const depth = Math.min(H + r.int(11), 18); const rad = Math.min(H + r.int(7) - r.int(5), 11);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const snowy = r() > 0.7; const snowFrom = H * (snowy ? 0.45 : 0.6);
    const inShape = (dx, dz, rr) => { if (rr <= 0) return false; if (!ellipse) return dx * dx + dz * dz <= rr * rr + 0.5; const u = dx * ca + dz * sa, w = -dx * sa + dz * ca; return (u * u) / (rr * rr * 1.6) + (w * w) / (rr * rr * 0.6) <= 1; };
    const R = 12;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const x = ox + dx, z = oz + dz; if (x < x0 || x > x0 + 15 || z < z0 || z > z0 + 15) continue;
      const lx = x - x0, lz = z - z0; const jit = ((hash32(gen.s2, x, z, 1502) & 255) / 255) * 0.8;
      // above the water: the radius shrinks with height (heightDependentRadiusRound / Ellipse)
      for (let y = 0; y < H; y++) {
        const f = ellipse ? (1 - y * y / H) * rad : (1 - y * y / (H * 3)) * rad; const rr = Math.ceil(f / 2) + jit;
        if (!inShape(dx, dz, rr)) continue;
        const cur = get(lx, S + y, lz); if (!ok(cur)) continue;
        const top = y >= snowFrom && ((hash32(gen.s2, x, S + y, z) & 63) > 2);
        set(lx, S + y, lz, top ? BID.snow_block : main);
      }
      // below: a steeper base (heightDependentRadiusSteep)
      for (let y = 1; y <= depth; y++) {
        const rr = Math.ceil((1 - y / (depth * 1.25)) * rad / 2) + jit; if (!inShape(dx, dz, rr)) continue;
        const cur = get(lx, S - y, lz); const id = cur & ID_MASK; if (id !== BID.water && id !== BID.ice && id !== 0) break;
        set(lx, S - y, lz, main);
      }
    }
  }
  const dc = WorldGen2.prototype.decorate2;
  WorldGen2.prototype.decorate2 = function (cx, cz, get, set, heights, biomes, clist) {
    const out = dc.apply(this, arguments);
    try {
      if (BID.blue_ice === undefined) return out;
      const x0 = cx * 16, z0 = cz * 16;
      for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
        const bn = this.biomeAt2(ncx * 16 + 8, ncz * 16 + 8).name; if (bn !== 'frozen_ocean' && bn !== 'deep_frozen_ocean') continue;
        const r = RNG(hash32(this.s2, ncx, ncz, 1501));
        const packed = r.int(16) === 0, blue = r.int(200) === 0;
        const ox = ncx * 16 + r.int(16), oz = ncz * 16 + r.int(16);
        if (this.surfaceY(ox, oz) > SEA_LEVEL - 4) continue; // needs open water
        if (packed) iceberg(this, r, ox, oz, BID.packed_ice, x0, z0, get, set);
        if (blue) iceberg(this, r, ox, oz, BID.blue_ice, x0, z0, get, set);
      }
      // BlueIceFeature: clusters in the water against packed ice (origins in this chunk; the cluster stays in it)
      const bn = this.biomeAt2(x0 + 8, z0 + 8).name;
      if (bn === 'frozen_ocean' || bn === 'deep_frozen_ocean') {
        const r = RNG(hash32(this.s2, cx, cz, 1503)); const tries = r.int(20);
        const W = BID.water, P = BID.packed_ice, BI = BID.blue_ice, I = BID.ice;
        const at = (x, y, z) => (x < 0 || x > 15 || z < 0 || z > 15) ? -1 : get(x, y, z) & ID_MASK;
        for (let t = 0; t < tries; t++) {
          const x = r.int(16), z = r.int(16), y = 30 + r.int(32);
          if (y > SEA_LEVEL - 2) continue;
          if (at(x, y, z) !== W && at(x, y - 1, z) !== W) continue;
          if (![[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => at(x + a, y + b, z + c) === P)) continue;
          set(x, y, z, BI);
          for (let i = 0; i < 200; i++) {
            const j = r.int(5) - r.int(6); let k = 3; if (j < 2) k += Math.trunc(j / 2); if (k < 1) continue;
            const px = x + r.int(k) - r.int(k), py = y + j, pz = z + r.int(k) - r.int(k); const c = at(px, py, pz);
            if (c !== 0 && c !== W && c !== P && c !== I) continue;
            if (DIRS.some(d => at(px + d[0], py + d[1], pz + d[2]) === BI)) set(px, py, pz, BI);
          }
        }
      }
    } catch (e) { }
    return out;
  };
})();
