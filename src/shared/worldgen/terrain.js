// ===== World generation (original algorithm inspired by 1.18+ terrain shape; NOT bit-identical to Java) =====
class WorldGen {
  constructor(seedStr) {
    // generator key: "<seed>[|flat][|nostruct]" (world type and Generate Structures from the Create World screen)
    const parts = String(seedStr).split('|'); seedStr = parts[0];
    this.flat = parts.includes('flat'); this.structures = !parts.includes('nostruct');
    this.seedStr = seedStr;
    const s = seedTo32(seedStr);
    this.s = s;
    this.cont = new Octaves(hash32(s, 1), 5, 0.5);
    this.eros = new Octaves(hash32(s, 2), 4, 0.5);
    this.ridge = new Octaves(hash32(s, 3), 4, 0.5);
    this.temp = new Octaves(hash32(s, 4), 3, 0.5);
    this.hum = new Octaves(hash32(s, 5), 3, 0.5);
    this.detail = new Octaves(hash32(s, 6), 4, 0.5);
    this.river = new Octaves(hash32(s, 7), 3, 0.5);
    this.cave1 = new Octaves(hash32(s, 8), 2, 0.5);
    this.cave2 = new Octaves(hash32(s, 9), 2, 0.5);
    this.cheese = new Octaves(hash32(s, 10), 3, 0.5);
    this.caveMod = new Perlin(hash32(s, 11));
    this.patch = new Perlin(hash32(s, 12));
    this.nether = new Octaves(hash32(s, 20), 4, 0.5);
    this.nether2 = new Perlin(hash32(s, 21));
  }
  // Pure column sampler: returns {h, biome, tempV, humV}
  column(x, z, out) {
    if (this.flat) { out.h = -61; out.biome = BIO.plains; out.temp = 0.8; out.hum = 0.4; return out; }
    const C = this.cont.n2(x / 1400, z / 1400) * 1.6 + 0.08;
    const E = this.eros.n2(x / 700, z / 700) * 1.5;
    const Wn = this.ridge.n2(x / 380, z / 380);
    const ridge = 1 - Math.abs(Wn) * 2.2; // peaks where ~1
    const T = this.temp.n2(x / 1100, z / 1100) * 2.3;
    const H = this.hum.n2(x / 900 + 31.7, z / 900 - 17.3) * 2.2;
    const det = this.detail.n2(x / 90, z / 90);
    // continental base height spline
    let base;
    const cpts = [[-1.2, 18], [-0.6, 26], [-0.35, 40], [-0.18, 54], [-0.1, 61], [-0.04, 64], [0.1, 68], [0.35, 74], [0.6, 82], [1.2, 95]];
    if (C <= cpts[0][0]) base = cpts[0][1];
    else if (C >= cpts[cpts.length - 1][0]) base = cpts[cpts.length - 1][1];
    else for (let i = 1; i < cpts.length; i++) if (C < cpts[i][0]) { const a = cpts[i - 1], b = cpts[i]; base = lerp(a[1], b[1], smoothstep(0, 1, (C - a[0]) / (b[0] - a[0]))); break; }
    // mountains: low erosion + inland
    const inland = smoothstep(-0.12, 0.25, C);
    const mount = inland * smoothstep(0.05, -0.55, E);
    let h = base + det * (4 + 10 * mount + 4 * inland) + mount * (Math.max(0, ridge) * 120 + 25);
    // hills where erosion medium
    h += inland * smoothstep(0.4, -0.1, E) * (1 - mount) * (Math.max(0, ridge) * 18);
    // rivers
    const rv = Math.abs(this.river.n2(x / 520, z / 520));
    let riverF = 0;
    if (C > -0.16 && h < 110) {
      riverF = smoothstep(0.045, 0.012, rv) * smoothstep(-0.16, -0.06, C);
      if (riverF > 0) h = lerp(h, 57.5, riverF);
    }
    out.h = h; out.T = T; out.H = H; out.C = C; out.E = E; out.mount = mount; out.river = riverF;
    out.biome = this.pickBiome(h, T, H, C, E, mount, riverF, x, z);
    return out;
  }
  pickBiome(h, T, H, C, E, mount, riverF, x, z) {
    if (riverF > 0.5 && h < SEA_LEVEL) return T < -0.55 ? BIO.frozen_river : BIO.river;
    if (h < SEA_LEVEL - 1) {
      if (T < -0.55) return BIO.frozen_ocean;
      if (h < 38) return BIO.deep_ocean;
      if (T > 0.6) return BIO.warm_ocean;
      return BIO.ocean;
    }
    if (h < SEA_LEVEL + 3 && C < 0.02 && mount < 0.2) return T < -0.55 ? BIO.snowy_beach : (T > 0.6 && H < 0 ? BIO.desert : BIO.beach);
    if (h > 175) return T > 0.6 ? BIO.stony_peaks : BIO.jagged_peaks;
    if (h > 140) return T > 0.5 ? BIO.stony_peaks : BIO.snowy_slopes;
    if (h > 110 || mount > 0.45) return T < -0.4 ? BIO.snowy_slopes : (H > 0.15 && T < 0.3 ? BIO.meadow : BIO.windswept_hills);
    if (T < -0.45) return H > 0 ? BIO.snowy_taiga : BIO.snowy_plains;
    if (T < -0.12) return H > -0.15 ? BIO.taiga : BIO.plains;
    if (T < 0.35) {
      if (H < -0.35) return BIO.plains;
      if (H < -0.1) return (this.patch.noise2(x / 300, z / 300) > 0.25) ? BIO.flower_forest : BIO.plains;
      if (H < 0.15) return BIO.forest;
      if (H < 0.35) return BIO.birch_forest;
      if (h < 68 && H > 0.5) return BIO.swamp;
      return BIO.dark_forest;
    }
    if (T < 0.6) {
      if (H < -0.25) return BIO.savanna;
      if (H < 0.1) return BIO.plains;
      if (H < 0.35) return BIO.forest;
      if (h < 68 && H > 0.5) return BIO.swamp;
      return BIO.jungle;
    }
    if (H < 0.05) return BIO.desert;
    if (H < 0.35) return BIO.savanna;
    return BIO.jungle;
  }

  generate(dim, cx, cz) {
    if (dim === 1) return this.generateNether(cx, cz);
    if (this.flat) return this.generateFlat(cx, cz);
    const x0 = cx * 16, z0 = cz * 16;
    const col = {};
    // heights for 18x18 (margin 1) to compute slope
    const HH = new Float32Array(18 * 18);
    const biomes = new Uint8Array(256), heights = new Int16Array(256);
    for (let dz = -1; dz <= 16; dz++) for (let dx = -1; dx <= 16; dx++) {
      this.column(x0 + dx, z0 + dz, col);
      HH[(dz + 1) * 18 + dx + 1] = col.h;
      if (dx >= 0 && dx < 16 && dz >= 0 && dz < 16) { biomes[dz * 16 + dx] = col.biome.id; heights[dz * 16 + dx] = Math.floor(col.h); }
    }
    let maxH = SEA_LEVEL;
    for (let i = 0; i < 256; i++) if (heights[i] > maxH) maxH = heights[i];
    const topSection = Math.min(SECTIONS - 1, ((maxH + 40) - WORLD_MIN_Y) >> 4);
    const sections = new Array(SECTIONS).fill(null);
    for (let s = 0; s <= topSection; s++) sections[s] = new Uint16Array(4096);
    const set = (x, y, z, v) => { const s = (y - WORLD_MIN_Y) >> 4; const sec = sections[s]; if (sec) sec[((y & 15) << 8) | (z << 4) | x] = v; };
    const get = (x, y, z) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0; const sec = sections[(y - WORLD_MIN_Y) >> 4]; return sec ? sec[((y & 15) << 8) | (z << 4) | x] : 0; };
    const rng = RNG(hash32(this.s, cx, cz, 1));
    const STONE = BID.stone, DEEP = BID.deepslate, WATER = BID.water, BEDROCK = BID.bedrock;
    // --- terrain columns
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = heights[z * 16 + x];
      const bio = BIOMES[biomes[z * 16 + x]];
      const slope = Math.max(Math.abs(HH[(z + 1) * 18 + x + 2] - HH[(z + 1) * 18 + x]), Math.abs(HH[(z + 2) * 18 + x + 1] - HH[z * 18 + x + 1]));
      for (let y = WORLD_MIN_Y; y <= h; y++) {
        let v;
        if (y <= WORLD_MIN_Y + 4 && (y === WORLD_MIN_Y || rng() < (WORLD_MIN_Y + 5 - y) / 5)) v = BEDROCK;
        else if (y < 0 || (y < 8 && rng() < (8 - y) / 8)) v = mkb(DEEP, 0);
        else v = STONE;
        set(x, y, z, v);
      }
      // surface
      const under = h < SEA_LEVEL - 1;
      const bname = bio.name;
      let top = BID.grass_block, fill = BID.dirt, depth = 3 + ((rng() * 2) | 0);
      if (bname === 'desert') { top = BID.sand; fill = BID.sand; depth = 4; }
      else if (bname === 'beach' || bname === 'snowy_beach') { top = BID.sand; fill = BID.sand; depth = 4; if (slope > 2.5) { top = STONE; fill = STONE; } }
      else if (bname === 'stony_peaks') { top = STONE; fill = STONE; }
      else if (bname === 'jagged_peaks' || bname === 'snowy_slopes') { top = slope > 3 ? STONE : BID.snow_block; fill = slope > 3 ? STONE : BID.snow_block; depth = 2; }
      else if (bname === 'windswept_hills' && slope > 2.2) { top = STONE; fill = STONE; }
      else if (slope > 4.5 && h > 90) { top = STONE; fill = STONE; }
      else if (bname === 'taiga' || bname === 'snowy_taiga') { if (this.patch.noise2((x0 + x) / 12, (z0 + z) / 12) > 0.25) top = BID.podzol; }
      else if (bname === 'savanna' && this.patch.noise2((x0 + x) / 10, (z0 + z) / 10) > 0.45) top = BID.coarse_dirt;
      if (under) {
        const pn = this.patch.noise2((x0 + x) / 16, (z0 + z) / 16);
        if (bname === 'deep_ocean' || pn > 0.3) { top = BID.gravel; fill = BID.gravel; }
        else if (pn < -0.35 && h > 40) { top = BID.clay; fill = BID.clay; depth = 2; }
        else if (bname === 'warm_ocean' || h > SEA_LEVEL - 6 || pn < 0) { top = BID.sand; fill = BID.sand; }
        else { top = BID.dirt; fill = BID.dirt; }
      } else if (h <= SEA_LEVEL && (bname === 'river' || bname === 'frozen_river')) { top = BID.sand; fill = BID.sand; }
      for (let d = 0; d < depth; d++) {
        const y = h - d; if (y <= WORLD_MIN_Y + 4) break;
        set(x, y, z, d === 0 ? top : fill);
      }
      if (top === BID.sand && bname === 'desert') for (let d = depth; d < depth + 3; d++) set(x, h - d, z, BID.sandstone);
      if (top === BID.sand && (bname === 'beach')) set(x, h - depth, z, BID.sandstone);
      // water
      for (let y = h + 1; y <= SEA_LEVEL; y++) set(x, y, z, WATER);
      if (bio.snow && h < SEA_LEVEL && (bname.indexOf('frozen') >= 0)) set(x, SEA_LEVEL, z, BID.ice);
    }
    // --- stone variety + ore blobs (origins in 3x3 neighbourhood, deterministic per chunk)
    const replaceable = (v) => { const id = v & ID_MASK; return id === STONE || id === BID.granite || id === BID.diorite || id === BID.andesite || id === BID.tuff || id === DEEP; };
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      const r = RNG(hash32(this.s, ncx, ncz, 2));
      const bx = ncx * 16 - x0, bz = ncz * 16 - z0;
      const blob = (name, count, size, ymin, ymax, tri) => {
        for (let i = 0; i < count; i++) {
          const ox = bx + r.int(16), oz = bz + r.int(16);
          let oy;
          if (tri) oy = Math.round(ymin + (ymax - ymin) * (r() + r()) / 2); else oy = r.range(ymin, ymax);
          const n = size;
          // ellipsoid blob
          const rad = Math.max(0.6, Math.cbrt(n) * 0.62);
          const rx = rad * (0.7 + r() * 0.6), ry = rad * (0.6 + r() * 0.5), rz = rad * (0.7 + r() * 0.6);
          const sx = (r() - 0.5) * 0.6, sz = (r() - 0.5) * 0.6;
          if (ox + rx + 2 < 0 || ox - rx - 2 > 15 || oz + rz + 2 < 0 || oz - rz - 2 > 15) continue;
          const minx = Math.max(0, Math.floor(ox - rx - 1)), maxx = Math.min(15, Math.ceil(ox + rx + 1));
          const minz = Math.max(0, Math.floor(oz - rz - 1)), maxz = Math.min(15, Math.ceil(oz + rz + 1));
          const miny = Math.max(WORLD_MIN_Y + 1, Math.floor(oy - ry - 1)), maxy = Math.min(WORLD_MAX_Y, Math.ceil(oy + ry + 1));
          const hr = RNG(hash32(this.s, ncx * 31 + i, ncz, oy));
          for (let y = miny; y <= maxy; y++) for (let z = minz; z <= maxz; z++) for (let x = minx; x <= maxx; x++) {
            const dx = (x - ox) / rx - sx * (y - oy) / ry, dy = (y - oy) / ry, dz = (z - oz) / rz - sz * (y - oy) / ry;
            if (dx * dx + dy * dy + dz * dz > 1 + (hr() - 0.5) * 0.5) continue;
            const cur = get(x, y, z);
            if (!replaceable(cur)) continue;
            let nm = name;
            if (name.endsWith('_ore')) { if ((cur & ID_MASK) === DEEP) nm = 'deepslate_' + name; }
            else if (name === 'tuff' && y > 0) continue;
            set(x, y, z, BID[nm]);
          }
        }
      };
      blob('granite', 1, 64, 0, 80, false); blob('diorite', 1, 64, 0, 80, false); blob('andesite', 1, 64, 0, 80, false);
      blob('tuff', 1, 64, -64, 0, false);
      blob('dirt', 1, 33, 0, 120, false); blob('gravel', 1, 33, -64, 120, false);
      blob('coal_ore', 16, 17, 0, 192, true); blob('coal_ore', 6, 17, 136, 256, false);
      blob('iron_ore', 10, 9, -24, 56, true); blob('iron_ore', 10, 9, 80, 384, true); blob('iron_ore', 2, 4, -64, 72, false);
      blob('copper_ore', 16, 10, -16, 112, true);
      blob('gold_ore', 4, 9, -64, 32, true); blob('gold_ore', 1, 9, -64, -48, false);
      blob('redstone_ore', 4, 8, -64, 15, false); blob('redstone_ore', 8, 8, -96, -32, true);
      blob('diamond_ore', 7, 4, -144, 16, true); blob('diamond_ore', r() < 1 / 9 ? 1 : 0, 12, -144, 16, true);
      blob('lapis_ore', 2, 7, -32, 32, true); blob('lapis_ore', 4, 7, -64, 64, false);
    }
    // emerald in mountains (own chunk only, single blocks)
    for (let i = 0; i < 6; i++) {
      const x = rng.int(16), z = rng.int(16), y = Math.round(-16 + 200 * (rng() + rng()) / 2);
      const bn = BIOMES[biomes[z * 16 + x]].name;
      if ((bn === 'windswept_hills' || bn.indexOf('peaks') >= 0 || bn === 'snowy_slopes' || bn === 'meadow') && replaceable(get(x, y, z))) set(x, y, z, (get(x, y, z) & ID_MASK) === DEEP ? BID.deepslate_emerald_ore : BID.emerald_ore);
    }
    // --- caves (noise sampled on a coarse grid and trilinearly interpolated)
    this.carveCaves(x0, z0, heights, biomes, sections, set, get);
    // --- dungeons (monster rooms), after caves so they can open into them
    const be = [];
    if (this.structures) this.dungeons(cx, cz, sections, set, get, be);
    // --- vegetation and trees
    this.decorate(cx, cz, x0, z0, heights, biomes, sections, set, get, rng);
    // trim empty sections
    for (let s = 0; s < SECTIONS; s++) {
      const sec = sections[s]; if (!sec) continue;
      let any = false; for (let i = 0; i < 4096; i++) if (sec[i]) { any = true; break; }
      if (!any) sections[s] = null;
    }
    return { sections, biomes, be };
  }

  // Superflat, Classic preset: bedrock, 2 dirt, grass block (y -64..-61), plains biome
  generateFlat(cx, cz) {
    const sections = new Array(SECTIONS).fill(null); const sec = sections[0] = new Uint16Array(4096);
    const L = [BID.bedrock, BID.dirt, BID.dirt, BID.grass_block];
    for (let y = 0; y < 4; y++) for (let i = 0; i < 256; i++) sec[(y << 8) | i] = L[y];
    return { sections, biomes: new Uint8Array(256).fill(BIO.plains.id), be: [] };
  }
  // Monster rooms, following the structure of vanilla MonsterRoomFeature: 7x7..9x9 room, floor & ceiling must be solid,
  // 1-5 wall openings, cobblestone/mossy shell, up to 2 chests against walls, spawner (skeleton/zombie/zombie/spider).
  // Simplification: rooms are kept inside one chunk (vanilla features may cross chunk borders).
  dungeons(cx, cz, sections, set, get, be) {
    const r = RNG(hash32(this.s, cx, cz, 77));
    const solid = (v) => { const d = BLOCKS[v & ID_MASK]; return d.solid && !d.fluid && d.id !== 0; };
    const attempts = [];
    for (let i = 0; i < 10; i++) attempts.push(r.range(0, 200));     // monster_room: uniform(0, top) - most land above ground and fail
    for (let i = 0; i < 4; i++) attempts.push(r.range(-58, -1));     // monster_room_deep: uniform(above_bottom(6), -1)
    for (const oy of attempts) {
      const ox = 4 + r.int(8), oz = 4 + r.int(8);
      const xr = r.int(2) + 2, zr = r.int(2) + 2;
      if (oy - 1 <= WORLD_MIN_Y) continue;
      let holes = 0, okRoom = true;
      for (let x = -xr - 1; x <= xr + 1 && okRoom; x++) for (let y = -1; y <= 4 && okRoom; y++) for (let z = -zr - 1; z <= zr + 1; z++) {
        const v = get(ox + x, oy + y, oz + z);
        if ((y === -1 || y === 4) && !solid(v)) { okRoom = false; break; }
        if ((x === -xr - 1 || x === xr + 1 || z === -zr - 1 || z === zr + 1) && y === 0 && !(v & ID_MASK) && !(get(ox + x, oy + 1, oz + z) & ID_MASK)) holes++;
      }
      if (!okRoom || holes < 1 || holes > 5) continue;
      for (let x = -xr - 1; x <= xr + 1; x++) for (let y = 3; y >= -1; y--) for (let z = -zr - 1; z <= zr + 1; z++) {
        const X = ox + x, Y = oy + y, Z = oz + z;
        if (x !== -xr - 1 && y !== -1 && z !== -zr - 1 && x !== xr + 1 && y !== 4 && z !== zr + 1) { set(X, Y, Z, 0); continue; }
        if (Y >= WORLD_MIN_Y && !solid(get(X, Y - 1, Z))) set(X, Y, Z, 0);
        else if (solid(get(X, Y, Z))) set(X, Y, Z, (y === -1 && r.int(4) !== 0) ? BID.mossy_cobblestone : BID.cobblestone);
      }
      for (let k = 0; k < 2; k++) for (let t = 0; t < 3; t++) {
        const X = ox + r.int(xr * 2 + 1) - xr, Z = oz + r.int(zr * 2 + 1) - zr;
        if (get(X, oy, Z) & ID_MASK) continue;
        let n = 0, wall = -1;
        for (let d = 0; d < 4; d++) if (solid(get(X + DIRS[d][0], oy, Z + DIRS[d][2]))) { n++; wall = d; }
        if (n !== 1) continue;
        set(X, oy, Z, mkb(BID.chest, OPP[wall]));
        be.push({ type: 'chest', x: cx * 16 + X, y: oy, z: cz * 16 + Z, loot: 'simple_dungeon', lootSeed: hash32(this.s, cx * 16 + X, oy, cz * 16 + Z) });
        break;
      }
      set(ox, oy, oz, BID.spawner);
      be.push({ type: 'spawner', x: cx * 16 + ox, y: oy, z: cz * 16 + oz, mob: ['skeleton', 'zombie', 'zombie', 'spider'][r.int(4)], delay: 20 });
    }
  }
  carveCaves(x0, z0, heights, biomes, sections, set, get) {
    const YS = 4; // y grid step
    const ny = Math.ceil((WORLD_HEIGHT) / YS) + 1;
    let maxH = -64; for (let i = 0; i < 256; i++) maxH = Math.max(maxH, heights[i]);
    const yTop = Math.min(WORLD_MAX_Y, maxH + 2);
    const nyUse = Math.ceil((yTop - WORLD_MIN_Y) / YS) + 1;
    const G = 5, grid1 = new Float32Array(G * G * nyUse), grid2 = new Float32Array(G * G * nyUse), grid3 = new Float32Array(G * G * nyUse);
    for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) for (let gy = 0; gy < nyUse; gy++) {
      const wx = x0 + gx * 4, wz = z0 + gz * 4, wy = WORLD_MIN_Y + gy * YS;
      const i = (gz * G + gx) * nyUse + gy;
      grid1[i] = this.cave1.n3(wx / 70, wy / 42, wz / 70);
      grid2[i] = this.cave2.n3(wx / 70, wy / 42, wz / 70);
      grid3[i] = this.cheese.n3(wx / 110, wy / 60, wz / 110);
    }
    const LAVA = BID.lava, AIRV = 0;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = heights[z * 16 + x];
      const ocean = h < SEA_LEVEL;
      const ylim = ocean ? h - 6 : h + 1;
      const gx = x >> 2, gz = z >> 2, fx = (x & 3) / 4, fz = (z & 3) / 4;
      const i00 = (gz * G + gx) * nyUse, i10 = (gz * G + gx + 1) * nyUse, i01 = ((gz + 1) * G + gx) * nyUse, i11 = ((gz + 1) * G + gx + 1) * nyUse;
      for (let y = WORLD_MIN_Y + 5; y <= ylim; y++) {
        const gyf = (y - WORLD_MIN_Y) / YS; const gy = Math.floor(gyf), fy = gyf - gy;
        const tri = (g) => {
          const a = lerp(lerp(g[i00 + gy], g[i10 + gy], fx), lerp(g[i01 + gy], g[i11 + gy], fx), fz);
          const b = lerp(lerp(g[i00 + gy + 1], g[i10 + gy + 1], fx), lerp(g[i01 + gy + 1], g[i11 + gy + 1], fx), fz);
          return lerp(a, b, fy);
        };
        const n1 = tri(grid1), n2 = tri(grid2);
        // spaghetti tunnels: intersection of two noise zero-surfaces
        const depthFade = y > h - 4 ? 0.6 : 1; // fewer openings at the very surface
        const t = 0.055 * depthFade;
        let carve = Math.abs(n1) < t && Math.abs(n2) < t * 1.3;
        if (!carve) {
          const ch = tri(grid3);
          // cheese caverns, mostly deep
          const thr = 0.42 + smoothstep(-40, 50, y) * 0.25 + (y > h - 12 ? 0.3 : 0);
          carve = ch > thr;
        }
        if (!carve) continue;
        const cur = get(x, y, z) & ID_MASK;
        if (cur === BID.bedrock || cur === BID.water || cur === 0) continue;
        // don't open a hole under water
        if (y >= h - 1 && ocean) continue;
        set(x, y, z, y <= -55 ? LAVA : AIRV);
        // grass below a removed dirt? keep simple: if we carved the top block, dirt below becomes grass when exposed
      }
      // fix: if surface carved, convert newly exposed dirt to grass
    }
  }

  // tree placement for a chunk position (deterministic), returns list of {x,z,type}
  treesFor(ncx, ncz) {
    const r = RNG(hash32(this.s, ncx, ncz, 3));
    const col = {};
    const cxw = ncx * 16 + 8, czw = ncz * 16 + 8;
    this.column(cxw, czw, col);
    const bio = col.biome;
    let count = bio.trees;
    // variation in density
    const dn = this.patch.noise2(cxw / 200, czw / 200);
    count = count * (0.6 + 0.8 * (dn + 0.5));
    let n = Math.floor(count); if (r() < count - n) n++;
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = ncx * 16 + r.int(16), z = ncz * 16 + r.int(16);
      this.column(x, z, col);
      const h = Math.floor(col.h);
      if (h < SEA_LEVEL || col.biome.trees <= 0) { r(); continue; }
      const types = col.biome.treeTypes;
      out.push({ x, z, y: h + 1, type: types[r.int(types.length)], seed: hash32(this.s, x, z, 4) });
    }
    return out;
  }

  placeTree(t, x0, z0, set, get, inChunk) {
    const r = RNG(t.seed);
    const LOGS = { oak: 'oak_log', birch: 'birch_log', spruce: 'spruce_log', jungle: 'jungle_log', big_jungle: 'jungle_log', acacia: 'acacia_log', dark_oak: 'dark_oak_log', swamp_oak: 'oak_log' };
    const LEAVES = { oak: 'oak_leaves', birch: 'birch_leaves', spruce: 'spruce_leaves', jungle: 'jungle_leaves', big_jungle: 'jungle_leaves', acacia: 'acacia_leaves', dark_oak: 'dark_oak_leaves', swamp_oak: 'oak_leaves' };
    const log = BID[LOGS[t.type]], leaf = BID[LEAVES[t.type]];
    const P = (wx, wy, wz, v, force) => {
      const lx = wx - x0, lz = wz - z0;
      if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || wy < WORLD_MIN_Y || wy > WORLD_MAX_Y) return;
      const cur = get(lx, wy, lz) & ID_MASK;
      if (force) { if (cur === 0 || BLOCKS[cur].leaves || BLOCKS[cur].replaceable || BLOCKS[cur].plant || cur === BID.grass_block || cur === BID.dirt) set(lx, wy, lz, v); }
      else if (cur === 0 || BLOCKS[cur].replaceable && cur !== BID.water) set(lx, wy, lz, v);
    };
    const { x, y, z } = t;
    // require valid soil in own chunk
    if (inChunk) {
      const below = get(x - x0, y - 1, z - z0) & ID_MASK;
      if (below !== BID.grass_block && below !== BID.dirt && below !== BID.podzol && below !== BID.coarse_dirt) return false;
      const at = get(x - x0, y, z - z0) & ID_MASK;
      if (at !== 0 && !BLOCKS[at].replaceable) return false;
    }
    const blob = (cx, cy, cz, rad, corners) => {
      for (let dy = 0; dy < rad.length; dy++) {
        const R = rad[dy];
        for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
          if (Math.abs(dx) === R && Math.abs(dz) === R && R > 0 && (corners === 0 || (corners === 1 && r() < 0.5) || dy === rad.length - 1)) continue;
          P(cx + dx, cy + dy, cz + dz, leaf);
        }
      }
    };
    const setDirt = (wx, wz) => { const lx = wx - x0, lz = wz - z0; if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) { const c = get(lx, y - 1, lz) & ID_MASK; if (c === BID.grass_block) set(lx, y - 1, lz, BID.dirt); } };
    switch (t.type) {
      case 'oak': case 'birch': case 'swamp_oak': {
        const hgt = (t.type === 'birch' ? 5 : 4) + r.int(3);
        blob(x, y + hgt - 3, z, [2, 2, 1, 1], 1);
        for (let i = 0; i < hgt; i++) P(x, y + i, z, log, true);
        if (t.type === 'swamp_oak') blob(x, y + hgt - 3, z, [3, 3], 2);
        setDirt(x, z);
        break;
      }
      case 'spruce': {
        const hgt = 7 + r.int(4);
        const bare = 1 + r.int(2);
        let rad = 0; let maxR = 2 + r.int(2);
        for (let yy = y + hgt; yy >= y + bare; yy--) {
          for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
            if (Math.abs(dx) + Math.abs(dz) > rad + (rad > 1 ? 1 : 0) && rad > 0) continue;
            P(x + dx, yy, z + dz, leaf);
          }
          rad = rad >= maxR ? 1 : rad + 1;
        }
        P(x, y + hgt + 1, z, leaf);
        for (let i = 0; i < hgt; i++) P(x, y + i, z, log, true);
        setDirt(x, z);
        break;
      }
      case 'jungle': {
        const hgt = 5 + r.int(6);
        blob(x, y + hgt - 3, z, [2, 2, 1, 1], 1);
        for (let i = 0; i < hgt; i++) P(x, y + i, z, log, true);
        setDirt(x, z);
        break;
      }
      case 'big_jungle': {
        const hgt = 14 + r.int(10);
        for (let dy = -2; dy <= 1; dy++) {
          const R = dy < 0 ? 4 : 3 - dy;
          for (let dx = -R; dx <= R + 1; dx++) for (let dz = -R; dz <= R + 1; dz++) {
            const ddx = dx - 0.5, ddz = dz - 0.5; if (ddx * ddx + ddz * ddz > (R + 0.6) * (R + 0.6)) continue;
            P(x + dx, y + hgt + dy, z + dz, leaf);
          }
        }
        for (let i = 0; i < hgt; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y + i, z + dz, log, true);
        // side branches canopy
        for (let b = 0; b < 3; b++) {
          const by = y + hgt - 4 - r.int(6) - b * 2; const ang = r() * Math.PI * 2;
          const bx = x + Math.round(Math.cos(ang) * 3), bz = z + Math.round(Math.sin(ang) * 3);
          blob(bx, by, bz, [2, 1], 1);
        }
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) setDirt(x + dx, z + dz);
        break;
      }
      case 'dark_oak': {
        const hgt = 6 + r.int(3);
        for (let dy = -1; dy <= 1; dy++) {
          const R = dy === 1 ? 2 : 3;
          for (let dx = -R; dx <= R + 1; dx++) for (let dz = -R; dz <= R + 1; dz++) {
            const ddx = dx - 0.5, ddz = dz - 0.5; if (ddx * ddx + ddz * ddz > (R + 0.7) * (R + 0.7)) continue;
            P(x + dx, y + hgt + dy, z + dz, leaf);
          }
        }
        for (let i = 0; i < hgt; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y + i, z + dz, log, true);
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) setDirt(x + dx, z + dz);
        break;
      }
      case 'acacia': {
        const hgt = 5 + r.int(3);
        const dir = r.int(4); const [ddx, ddz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][dir];
        let px = x, pz = z, py = y;
        const bendAt = hgt - 1 - r.int(3);
        for (let i = 0; i < hgt; i++) {
          if (i >= bendAt) { px += ddx; pz += ddz; }
          P(px, py + i, pz, mkb(log, 0), true);
        }
        const ty = py + hgt;
        for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { if (Math.abs(dx) + Math.abs(dz) > 4) continue; P(px + dx, ty - 1, pz + dz, leaf); }
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(px + dx, ty, pz + dz, leaf);
        setDirt(x, z);
        break;
      }
    }
    return true;
  }

  decorate(cx, cz, x0, z0, heights, biomes, sections, set, get, rng) {
    // Trees (including overlap from neighbouring chunks)
    for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
      const trees = this.treesFor(ncx, ncz);
      for (const t of trees) {
        const own = ncx === cx && ncz === cz;
        // for neighbouring trees verify soil using the pure column function (surface block type)
        if (!own) {
          const col = {}; this.column(t.x, t.z, col);
          const bn = col.biome.name;
          if (bn === 'desert' || bn === 'beach' || bn.indexOf('ocean') >= 0 || bn.indexOf('peaks') >= 0 || bn === 'snowy_slopes') continue;
          // check slope rule replicated: stone surfaces skip
          if (Math.floor(col.h) !== t.y - 1) continue;
          if (!this.soilOK(t.x, t.z, t.y - 1)) continue;
        } else if (!this.soilOK(t.x, t.z, t.y - 1)) continue;
        this.placeTree(t, x0, z0, set, get, own);
      }
    }
    // ground plants (own chunk only)
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = heights[z * 16 + x];
      const bio = BIOMES[biomes[z * 16 + x]];
      const topV = get(x, h, z) & ID_MASK, above = get(x, h + 1, z) & ID_MASK;
      if (above !== 0) continue;
      const wx = x0 + x, wz = z0 + z;
      if (topV === BID.grass_block || topV === BID.podzol) {
        const rr = rng();
        if (rr < bio.flowers) {
          let f;
          if (bio === BIO.flower_forest || bio === BIO.meadow) f = ['dandelion', 'poppy', 'cornflower', 'oxeye_daisy', 'azure_bluet', 'allium'][Math.abs(Math.floor(this.patch.noise2(wx / 9, wz / 9) * 12)) % 6];
          else if (bio === BIO.swamp) f = 'blue_orchid';
          else f = rng() < 0.5 ? 'dandelion' : 'poppy';
          set(x, h + 1, z, BID[f]);
        } else if (rr < bio.flowers + bio.grassDensity) {
          set(x, h + 1, z, (bio === BIO.taiga || bio === BIO.snowy_taiga || bio === BIO.jungle) && rng() < 0.4 ? BID.fern : BID.short_grass);
        } else if (bio === BIO.plains && rng() < 0.0006) set(x, h + 1, z, BID.pumpkin);
        else if (bio === BIO.jungle && rng() < 0.002) set(x, h + 1, z, BID.melon);
      } else if (topV === BID.sand && bio === BIO.desert) {
        const rr = rng();
        if (rr < 0.004) {
          // cactus needs free sides
          let ok = true; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx < 0 || xx > 15 || zz < 0 || zz > 15) { ok = false; break; } if ((get(xx, h + 1, zz) & ID_MASK) !== 0) ok = false; }
          if (ok) { const n = 1 + rng.int(3); for (let i = 1; i <= n; i++) set(x, h + i, z, BID.cactus); }
        } else if (rr < 0.012) set(x, h + 1, z, BID.dead_bush);
      }
      // sugar cane next to water
      if ((topV === BID.grass_block || topV === BID.sand || topV === BID.dirt) && h === SEA_LEVEL && rng() < 0.08) {
        let water = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx >= 0 && xx < 16 && zz >= 0 && zz < 16 && (get(xx, h, zz) & ID_MASK) === BID.water) water = true; }
        if (water) { const n = 1 + rng.int(3); for (let i = 1; i <= n; i++) set(x, h + i, z, BID.sugar_cane); }
      }
      // snow cover
      if (bio.snow) {
        const tv = get(x, h, z) & ID_MASK;
        let y = h + 1; while ((get(x, y, z) & ID_MASK) !== 0 && y < h + 40) y++;
        const below = get(x, y - 1, z) & ID_MASK;
        if (below !== 0 && below !== BID.water && below !== BID.ice && below !== BID.lava && BLOCKS[below].solid && BLOCKS[below].fullCube) set(x, y, z, BID.snow);
        else if (BLOCKS[below].plant && !BLOCKS[below].solid) { set(x, y - 1, z, BID.snow); }
        if (tv === BID.water && h >= SEA_LEVEL - 1) set(x, SEA_LEVEL, z, BID.ice);
      }
    }
    // water surface ice in frozen rivers / snowy
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const bio = BIOMES[biomes[z * 16 + x]];
      if (bio.snow && (get(x, SEA_LEVEL, z) & ID_MASK) === BID.water) set(x, SEA_LEVEL, z, BID.ice);
    }
    // exposed dirt under carved surfaces -> grass
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = heights[z * 16 + x];
      for (let y = h; y > h - 6; y--) {
        const v = get(x, y, z) & ID_MASK;
        if (v === 0) continue;
        if (v === BID.dirt && (get(x, y + 1, z) & ID_MASK) === 0 && y >= SEA_LEVEL) set(x, y, z, BID.grass_block);
        break;
      }
    }
  }
  soilOK(x, z, y) {
    // replicate the surface block decision cheaply: reject if slope high (stone) or caves at the soil block
    const c = {};
    const h1 = this.column(x + 1, z, c).h, h2 = this.column(x - 1, z, c).h, h3 = this.column(x, z + 1, c).h, h4 = this.column(x, z - 1, c).h;
    const slope = Math.max(Math.abs(h1 - h2), Math.abs(h3 - h4));
    if (slope > 2.2) return false;
    return true;
  }

  generateNether(cx, cz) {
    const x0 = cx * 16, z0 = cz * 16;
    const sections = new Array(SECTIONS).fill(null);
    const s0 = (0 - WORLD_MIN_Y) >> 4; // section index of y=0
    for (let s = s0; s < s0 + 8; s++) sections[s] = new Uint16Array(4096);
    const set = (x, y, z, v) => { const sec = sections[(y - WORLD_MIN_Y) >> 4]; if (sec) sec[((y & 15) << 8) | (z << 4) | x] = v; };
    const get = (x, y, z) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0; const sec = sections[(y - WORLD_MIN_Y) >> 4]; return sec ? sec[((y & 15) << 8) | (z << 4) | x] : 0; };
    const rng = RNG(hash32(this.s, cx, cz, 101));
    // coarse density grid
    const G = 5, YS = 8, NY = 17;
    const dens = new Float32Array(G * G * NY);
    for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) for (let gy = 0; gy < NY; gy++) {
      const wx = x0 + gx * 4, wz = z0 + gz * 4, wy = gy * YS;
      let d = this.nether.n3(wx / 90, wy / 55, wz / 90) * 1.4;
      // solid near floor and ceiling
      const fl = (32 - wy) / 22, ce = (wy - 100) / 18;
      d += Math.max(0, fl) * 1.2 + Math.max(0, ce) * 1.4 - 0.22;
      dens[(gz * G + gx) * NY + gy] = d;
    }
    const NR = BID.netherrack, LAVA = BID.lava, BED = BID.bedrock;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const gx = x >> 2, gz = z >> 2, fx = (x & 3) / 4, fz = (z & 3) / 4;
      const i00 = (gz * G + gx) * NY, i10 = (gz * G + gx + 1) * NY, i01 = ((gz + 1) * G + gx) * NY, i11 = ((gz + 1) * G + gx + 1) * NY;
      for (let y = 0; y < 128; y++) {
        let v = 0;
        if (y === 0 || y === 127 || (y < 5 && rng() < (5 - y) / 5) || (y > 122 && rng() < (y - 122) / 5)) v = BED;
        else {
          const gyf = y / YS; const gy = Math.min(NY - 2, Math.floor(gyf)), fy = gyf - gy;
          const a = lerp(lerp(dens[i00 + gy], dens[i10 + gy], fx), lerp(dens[i01 + gy], dens[i11 + gy], fx), fz);
          const b = lerp(lerp(dens[i00 + gy + 1], dens[i10 + gy + 1], fx), lerp(dens[i01 + gy + 1], dens[i11 + gy + 1], fx), fz);
          const d = lerp(a, b, fy);
          if (d > 0) v = NR; else if (y <= 31) v = LAVA;
        }
        if (v) set(x, y, z, v);
      }
    }
    // soul sand + gravel patches near lava level, glowstone, quartz
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const pn = this.nether2.noise2((x0 + x) / 14, (z0 + z) / 14);
      for (let y = 26; y < 40; y++) {
        if ((get(x, y, z) & ID_MASK) === NR && (get(x, y + 1, z) & ID_MASK) === 0) {
          if (pn > 0.28) { set(x, y, z, BID.soul_sand); if ((get(x, y - 1, z) & ID_MASK) === NR) set(x, y - 1, z, BID.soul_sand); }
          else if (pn < -0.35) set(x, y, z, BID.gravel);
        }
      }
    }
    for (let i = 0; i < 16; i++) { // quartz
      const x = rng.int(16), y = 10 + rng.int(108), z = rng.int(16);
      for (let k = 0; k < 6; k++) { const xx = clamp(x + rng.range(-1, 1), 0, 15), yy = y + rng.range(-1, 1), zz = clamp(z + rng.range(-1, 1), 0, 15); if ((get(xx, yy, zz) & ID_MASK) === NR) set(xx, yy, zz, BID.nether_quartz_ore); }
    }
    { // ancient debris: a large vein (y 8-24, peaking at 16) and a small one (y 8-119), never touching air; own random stream
      const r2 = RNG(hash32(this.s, cx, cz, 977));
      const hidden = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => { const xx = x + a, zz = z + c; if (xx < 0 || xx > 15 || zz < 0 || zz > 15) return true; return (get(xx, y + b, zz) & ID_MASK) !== 0; });
      const vein = (x, y, z, n) => { for (let k = 0; k < n; k++) { const xx = clamp(x + r2.range(-1, 1), 0, 15), yy = y + r2.range(-1, 1), zz = clamp(z + r2.range(-1, 1), 0, 15); const v = get(xx, yy, zz) & ID_MASK; if ((v === NR || v === BID.basalt || v === BID.blackstone) && hidden(xx, yy, zz)) set(xx, yy, zz, BID.ancient_debris); } };
      vein(r2.int(16), 8 + r2.int(9) + r2.int(9), r2.int(16), 3);
      vein(r2.int(16), 8 + r2.int(112), r2.int(16), 2);
    }
    for (let i = 0; i < 4; i++) { // magma
      const x = rng.int(16), y = 27 + rng.int(10), z = rng.int(16);
      if ((get(x, y, z) & ID_MASK) === NR) set(x, y, z, BID.magma_block);
    }
    if (rng() < 0.6) { // glowstone cluster hanging from ceiling
      const x = 2 + rng.int(12), z = 2 + rng.int(12);
      let y = 120; while (y > 40 && !((get(x, y, z) & ID_MASK) === 0 && (get(x, y + 1, z) & ID_MASK) === NR)) y--;
      if (y > 40) {
        set(x, y, z, BID.glowstone);
        for (let k = 0; k < 120; k++) {
          const xx = clamp(x + rng.range(-3, 3), 0, 15), yy = y - rng.int(8), zz = clamp(z + rng.range(-3, 3), 0, 15);
          if ((get(xx, yy, zz) & ID_MASK) !== 0) continue;
          let n = 0; for (const d of DIRS) { const ax = xx + d[0], ay = yy + d[1], az = zz + d[2]; if (ax >= 0 && ax < 16 && az >= 0 && az < 16 && (get(ax, ay, az) & ID_MASK) === BID.glowstone) n++; }
          if (n === 1) set(xx, yy, zz, BID.glowstone);
        }
      }
    }
    const biomes = this.netherDecorate ? this.netherDecorate(cx, cz, get, set) : new Uint8Array(256).fill(BIO.nether_wastes.id);
    for (let s = 0; s < SECTIONS; s++) { const sec = sections[s]; if (!sec) continue; let any = false; for (let i = 0; i < 4096; i++) if (sec[i]) { any = true; break; } if (!any) sections[s] = null; }
    return { sections, biomes };
  }
}
