// ===== The End: terrain, end spikes, the exit podium, chorus plants, small islands and return gateways =====
// Terrain follows the 1.18+ end noise router: EndIslandDensityFunction (the 100 - distance * 8 main island and the
// outer islands where 2D simplex noise < -0.9 past 64 cells), plus a 3D base noise, the end slides (top: y 56 -> 312
// toward -23.4375; bottom: y 4 -> 32 toward -0.234375), interpolated over 8x4x8 cells. Features: SpikeFeature (ten
// obsidian pillars, two caged, bedrock + fire + an end crystal on top), EndPodiumFeature (the exit portal frame at the
// surface of 0,0), ChorusFlowerBlock.generatePlant in the end highlands, EndIslandFeature in the small end islands and
// END_GATEWAY_RETURN (rarity 1/700) in the highlands. Biomes are picked per chunk the way TheEndBiomeSource does.
BIO.the_end = BIOME('the_end', { temp: 0.5, rain: false, grassDensity: 0, flowers: 0, end: true, fog: 0xA080A0 });
BIO.end_highlands = BIOME('end_highlands', { temp: 0.5, rain: false, grassDensity: 0, flowers: 0, end: true, fog: 0xA080A0 });
BIO.end_midlands = BIOME('end_midlands', { temp: 0.5, rain: false, grassDensity: 0, flowers: 0, end: true, fog: 0xA080A0 });
BIO.small_end_islands = BIOME('small_end_islands', { temp: 0.5, rain: false, grassDensity: 0, flowers: 0, end: true, fog: 0xA080A0 });
BIO.end_barrens = BIOME('end_barrens', { temp: 0.5, rain: false, grassDensity: 0, flowers: 0, end: true, fog: 0xA080A0 });
const END_SPAWN = [100, 50, 0]; // ServerLevel.END_SPAWN_POINT

// 2D simplex noise (the shape of net.minecraft.world.level.levelgen.synth.SimplexNoise.getValue)
class Simplex2 {
  constructor(seed) {
    const r = RNG(seed); const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    this.xo = r() * 256; this.yo = r() * 256;
  }
  getValue(x, y) {
    const G = Simplex2.G; const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
    x += this.xo; y += this.yo;
    const s = (x + y) * F2; const i = Math.floor(x + s), j = Math.floor(y + s);
    const t = (i + j) * G2; const x0 = x - (i - t), y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255; const p = this.p;
    const c = (h, xx, yy) => { let tt = 0.5 - xx * xx - yy * yy; if (tt < 0) return 0; tt *= tt; const g = G[h % 12]; return tt * tt * (g[0] * xx + g[1] * yy); };
    return 70 * (c(p[ii + p[jj]], x0, y0) + c(p[ii + i1 + p[jj + j1]], x1, y1) + c(p[ii + 1 + p[jj + 1]], x2, y2));
  }
}
Simplex2.G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 1], [0, -1]];

const EndGen = {
  state(g) {
    if (g._end) return g._end;
    const s = g.s >>> 0;
    const E = g._end = {
      seed: s, simplex: new Simplex2(hash32(s, 17292, 0, 0x454e44)),
      b1: new Perlin(hash32(s, 1, 0x454e44, 3)), b2: new Perlin(hash32(s, 2, 0x454e44, 3)), b3: new Perlin(hash32(s, 3, 0x454e44, 3)),
      hv: new Map(), sx: new Map(), corner: new Map(), spikes: EndGen.spikes(s), podiumY: null,
    };
    return E;
  },
  // SpikeFeature.getSpikesForLevel: radius 42 ring, shuffled sizes; radius 2 + i/3, height 76 + 3i, cages on i = 1, 2
  spikes(seed) {
    const r = RNG(hash32(seed >>> 0, 0x5350494b, 0, 0) & 65535); const list = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = list[i]; list[i] = list[j]; list[j] = t; }
    const out = [];
    for (let j = 0; j < 10; j++) {
      const x = Math.floor(42 * Math.cos(2 * (-Math.PI + Math.PI / 10 * j))), z = Math.floor(42 * Math.sin(2 * (-Math.PI + Math.PI / 10 * j)));
      const i = list[j]; out.push({ x, z, r: 2 + Math.floor(i / 3), h: 76 + i * 3, guarded: i === 1 || i === 2 });
    }
    return out;
  },
  simplexAt(E, k1, l1) { const key = k1 * 65536 + l1; let v = E.sx.get(key); if (v === undefined) { if (E.sx.size > 400000) E.sx.clear(); v = E.simplex.getValue(k1, l1); E.sx.set(key, v); } return v; },
  // EndIslandDensityFunction.getHeightValue (x, z are block coordinates / 8, Java integer division)
  heightValue(E, x, z) {
    const key = x * 65536 + z; let f = E.hv.get(key); if (f !== undefined) return f;
    const i = Math.trunc(x / 2), j = Math.trunc(z / 2), k = x % 2, l = z % 2;
    f = clamp(100 - Math.sqrt(x * x + z * z) * 8, -100, 80);
    if ((Math.abs(i) + 12) ** 2 + (Math.abs(j) + 12) ** 2 > 4096) {
      for (let i1 = -12; i1 <= 12; i1++) for (let j1 = -12; j1 <= 12; j1++) {
        const k1 = i + i1, l1 = j + j1;
        if (k1 * k1 + l1 * l1 > 4096 && EndGen.simplexAt(E, k1, l1) < -0.9) {
          const f1 = (Math.abs(k1) * 3439 + Math.abs(l1) * 147) % 13 + 9;
          const f2 = k - i1 * 2, f3 = l - j1 * 2;
          const f4 = clamp(100 - Math.sqrt(f2 * f2 + f3 * f3) * f1, -100, 80);
          if (f4 > f) f = f4;
        }
      }
    }
    if (E.hv.size > 200000) E.hv.clear();
    E.hv.set(key, f); return f;
  },
  island(E, bx, bz) { return (EndGen.heightValue(E, Math.trunc(bx / 8), Math.trunc(bz / 8)) - 8) / 128; },
  // density at a cell corner (x, z multiples of 8, y a multiple of 4): sloped cheese, then the end slides
  cornerDensity(E, x, y, z) {
    const key = (x / 8 + 32768) * 4294967296 + (z / 8 + 32768) * 64 + (y >> 2);
    let d = E.corner.get(key); if (d !== undefined) return d;
    d = EndGen.island(E, x, z) + 0.5 * (0.55 * E.b1.noise3(x / 64, y / 128, z / 64) + 0.25 * E.b2.noise3(x / 32, y / 64, z / 32) + 0.12 * E.b3.noise3(x / 16, y / 32, z / 16));
    const t = clamp((312 - y) / 256, 0, 1); d = -23.4375 + t * (d + 23.4375);
    const tb = clamp((y - 4) / 28, 0, 1); d = -0.234375 + tb * (d + 0.234375);
    if (E.corner.size > 300000) E.corner.clear();
    E.corner.set(key, d); return d;
  },
  // the interpolated terrain density at any block (used by features that look outside their chunk)
  densAt(E, x, y, z) {
    if (y < 0 || y >= 128) return -1;
    const x0 = Math.floor(x / 8) * 8, z0 = Math.floor(z / 8) * 8, y0 = (y >> 2) << 2;
    const fx = (x - x0) / 8, fy = (y - y0) / 4, fz = (z - z0) / 8; const C = EndGen.cornerDensity;
    const a = lerp(lerp(C(E, x0, y0, z0), C(E, x0 + 8, y0, z0), fx), lerp(C(E, x0, y0, z0 + 8), C(E, x0 + 8, y0, z0 + 8), fx), fz);
    const b = lerp(lerp(C(E, x0, y0 + 4, z0), C(E, x0 + 8, y0 + 4, z0), fx), lerp(C(E, x0, y0 + 4, z0 + 8), C(E, x0 + 8, y0 + 4, z0 + 8), fx), fz);
    return lerp(a, b, fy);
  },
  topAt(E, x, z) { for (let y = 127; y >= 0; y--) if (EndGen.densAt(E, x, y, z) > 0) return y; return -1; },
  podiumY(E) { if (E.podiumY === null) { let y = EndGen.topAt(E, 0, 0); if (y < 0) y = 63; E.podiumY = y; } return E.podiumY; },
  // TheEndBiomeSource.getNoiseBiome: the_end within 64 chunks of 0,0, otherwise from the island density at the chunk middle
  biomeOf(E, cx, cz) {
    if (cx * cx + cz * cz <= 4096) return BIO.the_end;
    const d = EndGen.island(E, (cx * 2 + 1) * 8, (cz * 2 + 1) * 8);
    return d > 0.25 ? BIO.end_highlands : d >= -0.0625 ? BIO.end_midlands : d < -0.21875 ? BIO.small_end_islands : BIO.end_barrens;
  },
  biomes(g, cx, cz) { return new Uint8Array(256).fill(EndGen.biomeOf(EndGen.state(g), cx, cz).id); },

  generate(g, cx, cz) {
    const E = EndGen.state(g); const x0 = cx * 16, z0 = cz * 16;
    const sections = new Array(SECTIONS).fill(null);
    const ensure = (s) => sections[s] || (sections[s] = new Uint16Array(4096));
    const set = (x, y, z, v) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return; ensure((y - WORLD_MIN_Y) >> 4)[((y & 15) << 8) | (z << 4) | x] = v; };
    const get = (x, y, z) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0; const sec = sections[(y - WORLD_MIN_Y) >> 4]; return sec ? sec[((y & 15) << 8) | (z << 4) | x] : 0; };
    const ES = BID.end_stone;
    // terrain: 3x3 corner columns x 33 levels, trilinear inside each 8x4x8 cell
    const D = new Float64Array(3 * 3 * 33); let anyPos = false;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) {
      let maxIsl = EndGen.island(E, x0 + i * 8, z0 + k * 8);
      for (let j = 0; j < 33; j++) { const d = maxIsl < -0.47 ? -1 : EndGen.cornerDensity(E, x0 + i * 8, j * 4, z0 + k * 8); D[(k * 3 + i) * 33 + j] = d; if (d > 0) anyPos = true; }
    }
    if (anyPos) {
      for (let cz2 = 0; cz2 < 2; cz2++) for (let cx2 = 0; cx2 < 2; cx2++) for (let j = 0; j < 32; j++) {
        const c = (dx, dy, dz) => D[((cz2 + dz) * 3 + cx2 + dx) * 33 + j + dy];
        const c000 = c(0, 0, 0), c100 = c(1, 0, 0), c001 = c(0, 0, 1), c101 = c(1, 0, 1), c010 = c(0, 1, 0), c110 = c(1, 1, 0), c011 = c(0, 1, 1), c111 = c(1, 1, 1);
        if (Math.max(c000, c100, c001, c101, c010, c110, c011, c111) <= 0) continue;
        const full = Math.min(c000, c100, c001, c101, c010, c110, c011, c111) > 0;
        for (let ly = 0; ly < 4; ly++) {
          const fy = ly / 4, y = j * 4 + ly;
          for (let lz = 0; lz < 8; lz++) for (let lx = 0; lx < 8; lx++) {
            let solid = full;
            if (!full) { const fx = lx / 8, fz = lz / 8; solid = lerp(lerp(lerp(c000, c100, fx), lerp(c001, c101, fx), fz), lerp(lerp(c010, c110, fx), lerp(c011, c111, fx), fz), fy) > 0; }
            if (solid) set(cx2 * 8 + lx, y, cz2 * 8 + lz, ES);
          }
        }
      }
    }
    const be = [];
    const inC = (x, z) => x >= x0 && x < x0 + 16 && z >= z0 && z < z0 + 16;
    const S = (x, y, z, v) => { if (inC(x, z)) set(x - x0, y, z - z0, v); };
    const G = (x, y, z) => inC(x, z) ? get(x - x0, y, z - z0) : 0;
    // main island features
    if (Math.abs(cx) <= 4 && Math.abs(cz) <= 4) {
      for (const sp of E.spikes) {
        if (sp.x + sp.r + 2 < x0 || sp.x - sp.r - 2 > x0 + 15 || sp.z + sp.r + 2 < z0 || sp.z - sp.r - 2 > z0 + 15) continue;
        EndGen.spike(sp, S, inC);
        if (inC(sp.x, sp.z)) be.push({ type: 'spawn_entity', kind: 'end_crystal', x: sp.x, y: sp.h + 1, z: sp.z, ex: sp.x + 0.5, ey: sp.h + 1, ez: sp.z + 0.5, showBottom: true });
      }
      // EndPodiumFeature (inactive), origin at the surface of 0,0
      if (x0 <= 4 && x0 + 15 >= -4 && z0 <= 4 && z0 + 15 >= -4) EndGen.podium(EndGen.podiumY(E), false, S);
    }
    const biome = EndGen.biomeOf(E, cx, cz);
    // outer island features from origins in the 3x3 neighbourhood (each can reach up to 8 blocks out)
    if (cx * cx + cz * cz > 3600) {
      for (let oz = cz - 1; oz <= cz + 1; oz++) for (let ox = cx - 1; ox <= cx + 1; ox++) {
        const ob = EndGen.biomeOf(E, ox, oz); if (ob === BIO.the_end) continue;
        const r = RNG(hash32(E.seed, ox, oz, 0x43484f52));
        if (ob === BIO.end_highlands) {
          const n = r.int(5); // CountPlacement UniformInt(0, 4)
          for (let i = 0; i < n; i++) {
            const x = ox * 16 + r.int(16), z = oz * 16 + r.int(16); const seed = hash32(E.seed, x, z, 0x504c4e54);
            const y = EndGen.topAt(E, x, z); if (y < 0) continue;
            EndGen.chorusPlant(E, x, y + 1, z, RNG(seed), S, (px, py, pz) => EndGen.densAt(E, px, py, pz) > 0);
          }
          if (r.int(700) === 0) { // END_GATEWAY_RETURN
            const x = ox * 16 + r.int(16), z = oz * 16 + r.int(16); const y = EndGen.topAt(E, x, z);
            if (y >= 0) { const gy = y + 1 + 3 + r.int(7); EndGen.gateway(x, gy, z, S); if (inC(x, z)) be.push({ type: 'end_gateway', x, y: gy, z, exit: END_SPAWN.slice(), exact: true, age: 200 }); }
          }
        } else if (ob === BIO.small_end_islands && r.int(14) === 0) { // END_ISLAND_DECORATED: rarity 14, count 1 (+1 at 1/4)
          const n = r() < 0.25 ? 2 : 1;
          for (let i = 0; i < n; i++) { const x = ox * 16 + r.int(16), z = oz * 16 + r.int(16), y = 55 + r.int(16); EndGen.island2(x, y, z, RNG(hash32(E.seed, x, y, z)), S); }
        }
      }
    }
    for (let s = 0; s < SECTIONS; s++) { const sec = sections[s]; if (!sec) continue; let any = false; for (let i = 0; i < 4096; i++) if (sec[i]) { any = true; break; } if (!any) sections[s] = null; }
    return { sections, biomes: new Uint8Array(256).fill(biome.id), be };
  },
  // SpikeFeature.placeSpike (inC limits the column loop to one chunk when given)
  spike(sp, S, inC) {
    const r = sp.r;
    for (let x = sp.x - r; x <= sp.x + r; x++) for (let z = sp.z - r; z <= sp.z + r; z++) {
      if (inC && !inC(x, z)) continue;
      const inside = (x - sp.x) ** 2 + (z - sp.z) ** 2 <= r * r + 1;
      for (let y = 0; y <= sp.h + 10; y++) { if (inside && y < sp.h) S(x, y, z, BID.obsidian); else if (y > 65) S(x, y, z, 0); }
    }
    if (sp.guarded) for (let i1 = -2; i1 <= 2; i1++) for (let j1 = -2; j1 <= 2; j1++) for (let k1 = 0; k1 <= 3; k1++) if (Math.abs(i1) === 2 || Math.abs(j1) === 2 || k1 === 3) S(sp.x + i1, sp.h + k1, sp.z + j1, BID.iron_bars);
    S(sp.x, sp.h, sp.z, BID.bedrock); S(sp.x, sp.h + 1, sp.z, BID.fire);
  },
  // EndPodiumFeature: bedrock bowl with the portal (or air) inside, end stone rim below, a 4-high pillar and 4 torches
  podium(oy, active, S) {
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) for (let y = oy - 1; y <= oy + 32; y++) {
      const d2 = x * x + (y - oy) * (y - oy) + z * z; const inner = d2 < 6.25;
      if (!inner && d2 >= 12.25) continue;
      if (y < oy) S(x, y, z, inner ? BID.bedrock : BID.end_stone);
      else if (y > oy) S(x, y, z, 0);
      else S(x, y, z, inner ? (active ? BID.end_portal : 0) : BID.bedrock);
    }
    for (let i = 0; i < 4; i++) S(0, oy + i, 0, BID.bedrock);
    // wall torches facing out from the pillar (meta: DIRS index + 1 of the block they hang on)
    S(0, oy + 2, -1, mkb(BID.torch, 2)); S(0, oy + 2, 1, mkb(BID.torch, 1)); S(-1, oy + 2, 0, mkb(BID.torch, 4)); S(1, oy + 2, 0, mkb(BID.torch, 3));
  },
  // EndGatewayFeature: the gateway block in a bedrock shell, open on the gateway's own level
  gateway(x, y, z, S) {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -1; dz <= 1; dz++) {
      const fx = dx === 0, fy = dy === 0, fz = dz === 0, f3 = Math.abs(dy) === 2;
      let v = 0;
      if (fx && fy && fz) v = BID.end_gateway; else if (fy) v = 0; else if (f3 && fx && fz) v = BID.bedrock; else if ((fx || fz) && !f3) v = BID.bedrock;
      S(x + dx, y + dy, z + dz, v);
    }
  },
  // EndIslandFeature: shrinking discs of end stone going down
  island2(x, y, z, r, S) {
    let f = r.int(3) + 4;
    for (let i = 0; f > 0.5; i--) {
      for (let j = Math.floor(-f); j <= Math.ceil(f); j++) for (let k = Math.floor(-f); k <= Math.ceil(f); k++) if (j * j + k * k <= (f + 1) * (f + 1)) S(x + j, y + i, z + k, BID.end_stone);
      f -= r.int(2) + 0.5;
    }
  },
  // ChorusFlowerBlock.generatePlant / growTreeRecursive (max horizontal distance 8)
  chorusPlant(E, x, y, z, r, S, solid) {
    const placed = new Map(); const K = (a, b, c) => a + ',' + b + ',' + c;
    const empty = (a, b, c) => !placed.has(K(a, b, c)) && !solid(a, b, c);
    const put = (a, b, c, v) => { placed.set(K(a, b, c), v); };
    const H4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const allNeighborsEmpty = (a, b, c, except) => { for (let d = 0; d < 4; d++) { if (d === except) continue; if (!empty(a + H4[d][0], b, c + H4[d][1])) return false; } return true; };
    if (!solid(x, y - 1, z) || !empty(x, y, z)) return;
    put(x, y, z, BID.chorus_plant);
    const grow = (bx, by, bz, it) => {
      let i = r.int(4) + 1; if (it === 0) i++;
      for (let j = 0; j < i; j++) { if (!allNeighborsEmpty(bx, by + j + 1, bz, -1)) return; put(bx, by + j + 1, bz, BID.chorus_plant); put(bx, by + j, bz, BID.chorus_plant); }
      let flag = false;
      if (it < 4) {
        let l = r.int(4); if (it === 0) l++;
        for (let k = 0; k < l; k++) {
          const d = r.int(4); const nx = bx + H4[d][0], ny = by + i, nz = bz + H4[d][1]; const opp = d ^ 1;
          if (Math.abs(nx - x) < 8 && Math.abs(nz - z) < 8 && empty(nx, ny, nz) && empty(nx, ny - 1, nz) && allNeighborsEmpty(nx, ny, nz, opp)) {
            flag = true; put(nx, ny, nz, BID.chorus_plant); put(nx - H4[d][0], ny, nz - H4[d][1], BID.chorus_plant);
            grow(nx, ny, nz, it + 1);
          }
        }
      }
      if (!flag) put(bx, by + i, bz, mkb(BID.chorus_flower, 5));
    };
    grow(x, y, z, 0);
    for (const [k, v] of placed) { const [a, b, c] = k.split(',').map(Number); S(a, b, c, v); }
  },
};

// ---- hook the generators: dimension 2 is the End ----
(function () {
  for (const C of [WorldGen, WorldGen2]) {
    const gen = C.prototype.generate;
    C.prototype.generate = function (dim, cx, cz) { return dim === 2 ? EndGen.generate(this, cx, cz) : gen.call(this, dim, cx, cz); };
  }
  const bo = biomesOnly;
  biomesOnly = function (seed, dim, cx, cz) {
    if (dim !== 2) return bo(seed, dim, cx, cz);
    let g = GEN_CACHE[seed]; if (!g) { g = GEN_CACHE[seed] = makeWorldGen(seed); }
    return EndGen.biomes(g, cx, cz);
  };
})();
