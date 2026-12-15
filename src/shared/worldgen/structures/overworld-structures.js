// ===== Overworld structures: desert pyramids, jungle temples, igloos, shipwrecks, buried treasure, trail ruins =====
// Placement follows the vanilla structure sets (random spread: desert pyramid 32/8 salt 14357617, jungle temple 32/8
// salt 14357619, igloo 32/8 salt 14357618, shipwreck 24/4 salt 165745295, trail ruins 34/8 salt 83469867; buried
// treasure: 1% of beach chunks, at block 9,9 of the chunk) and their biomes. The desert pyramid and the jungle temple
// are ports of DesertPyramidPiece and JunglePyramidPiece (the pyramid's TNT room under the floor with its pressure
// plate and four chests, and the 1.20 cellar of sand with suspicious sand; the temple's tripwire arrow traps and the
// three-lever puzzle that opens the hidden chest room - the puzzle here is checked by the game rather than built from
// sticky pistons and redstone). Igloos, shipwrecks and trail ruins are drawn from rules in the shape of the vanilla
// templates (an igloo with its trapdoor, ladder shaft and basement with the two cells; a wooden hull with masts, the
// captain's cabin and the supply, map and treasure chests, sometimes only half a ship; buried rooms of terracotta and
// mud bricks full of gravel with suspicious gravel).
const OWS = {
  defs: [],
  seed(g) { return g.s2 !== undefined ? g.s2 : g.s; },
  layout(g, def, rx, rz) {
    const key = def.name + ':' + rx + ',' + rz; const C = g._ows || (g._ows = new Map()); if (C.has(key)) return C.get(key);
    const r = RNG(hash32(this.seed(g), rx, rz, def.salt));
    const ccx = rx * def.spacing + r.int(def.spacing - def.sep), ccz = rz * def.spacing + r.int(def.spacing - def.sep);
    let L = null; try { L = def.make(g, ccx, ccz, r); } catch (e) { console.warn(def.name, e); }
    if (L) { L.kind = def.name; L.def = def; }
    C.set(key, L); return L;
  },
  near(g, x0, z0, x1, z1) {
    const out = [];
    for (const def of this.defs) {
      const S = def.spacing * 16, m = def.reach || 48;
      for (let rx = Math.floor((x0 - m) / S); rx <= Math.floor((x1 + m) / S); rx++) for (let rz = Math.floor((z0 - m) / S); rz <= Math.floor((z1 + m) / S); rz++) {
        const L = this.layout(g, def, rx, rz); if (L && L.bb.x1 >= x0 && L.bb.x0 <= x1 && L.bb.z1 >= z0 && L.bb.z0 <= z1) out.push(L);
      }
    }
    return out;
  },
  // a writer for one structure in one chunk: local (x, y, z) inside a w x d box, rotated 0-3 quarter turns
  writer(c, L, be) {
    const { x0, y0, z0, w, d, rot } = L;
    const WX = (x, z) => rot === 0 ? x0 + x : rot === 1 ? x0 + (d - 1 - z) : rot === 2 ? x0 + (w - 1 - x) : x0 + z;
    const WZ = (x, z) => rot === 0 ? z0 + z : rot === 1 ? z0 + x : rot === 2 ? z0 + (d - 1 - z) : z0 + (w - 1 - x);
    const W = {
      WX, WZ,
      face(f) { const v = [[0, -1], [0, 1], [-1, 0], [1, 0]][f]; const t = rot === 0 ? v : rot === 1 ? [-v[1], v[0]] : rot === 2 ? [-v[0], -v[1]] : [v[1], -v[0]]; return t[1] < 0 ? 0 : t[1] > 0 ? 1 : t[0] < 0 ? 2 : 3; },
      in(x, z) { return c.inside(WX(x, z), WZ(x, z)); },
      set(x, y, z, v) { const X = WX(x, z), Z = WZ(x, z); if (c.inside(X, Z) && y0 + y > WORLD_MIN_Y) c.set(X, y0 + y, Z, v); },
      get(x, y, z) { const X = WX(x, z), Z = WZ(x, z); return c.inside(X, Z) ? c.get(X, y0 + y, Z) : -1; },
      rnd(x, y, z, k) { return c.rnd(WX(x, z), y0 + y, WZ(x, z), k || 0); },
      box(ax, ay, az, bx, by, bz, edge, inner) {
        for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) for (let z = az; z <= bz; z++) {
          if (!W.in(x, z)) continue; const e = y === ay || y === by || x === ax || x === bx || z === az || z === bz;
          let v = e || inner === undefined ? edge : inner; if (typeof v === 'function') v = v(x, y, z); if (v === undefined || v === null) continue; W.set(x, y, z, v);
        }
      },
      fill(ax, ay, az, bx, by, bz, v) { W.box(ax, ay, az, bx, by, bz, v, v); },
      down(x, y, z, v) { const X = WX(x, z), Z = WZ(x, z); if (!c.inside(X, Z)) return; for (let Y = y0 + y; Y > WORLD_MIN_Y + 1; Y--) { const b = c.get(X, Y, Z) & ID_MASK; if (b && !BLOCKS[b].fluid && !BLOCKS[b].replaceable) break; c.set(X, Y, Z, v); } },
      faced(id, f, extra) { return mkb(id, W.face(f) | (extra || 0)); },
      stairs(id, f, up) { return mkb(id, W.face(f) | (up ? 4 : 0)); },
      chest(x, y, z, f, loot) { const X = WX(x, z), Z = WZ(x, z), Y = y0 + y; if (!c.inside(X, Z)) return; c.set(X, Y, Z, mkb(BID.chest, W.face(f))); be.push({ type: 'chest', x: X, y: Y, z: Z, loot, lootSeed: hash32(X, Y, Z, 0x43485354) }); },
      dispenser(x, y, z, f, items) { const X = WX(x, z), Z = WZ(x, z), Y = y0 + y; if (!c.inside(X, Z)) return; c.set(X, Y, Z, mkb(BID.dispenser, W.face(f))); const it = new Array(9).fill(null); items.forEach((s, i) => it[i] = s); be.push({ type: 'dispenser', x: X, y: Y, z: Z, items: it }); },
      brushable(x, y, z, block, table) { const X = WX(x, z), Z = WZ(x, z), Y = y0 + y; if (!c.inside(X, Z)) return; c.set(X, Y, Z, BID[block]); be.push({ type: 'brushable', x: X, y: Y, z: Z, table, bseed: hash32(X, Y, Z, 0x42525348) }); },
      mob(x, y, z, mob) { const X = WX(x, z), Z = WZ(x, z), Y = y0 + y; if (!c.inside(X, Z)) return; be.push({ type: 'spawn_entity', kind: 'struct_mob', mob, x: X, y: Y, z: Z, ex: X + 0.5, ey: Y, ez: Z + 0.5 }); },
      be(x, y, z, o) { const X = WX(x, z), Z = WZ(x, z), Y = y0 + y; if (!c.inside(X, Z)) return; be.push(Object.assign({ x: X, y: Y, z: Z }, o)); },
      world(x, y, z) { return [WX(x, z), y0 + y, WZ(x, z)]; },
    };
    return W;
  },
  bbox(x0, z0, w, d, rot, pad) { const sw = rot & 1 ? d : w, sd = rot & 1 ? w : d; pad = pad || 0; return { x0: x0 - pad, z0: z0 - pad, x1: x0 + sw - 1 + pad, z1: z0 + sd - 1 + pad }; },
  avgHeight(g, x0, z0, w, d) { let s = 0, n = 0; for (const [a, b] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1], [w >> 1, d >> 1]]) { s += g.surfaceY(x0 + a, z0 + b); n++; } return Math.round(s / n); },
  apply(g, cx, cz, r) {
    const x0 = cx * 16, z0 = cz * 16; r.be = r.be || [];
    const c = structCtx(r, cx, cz, WORLD_MIN_Y);
    for (const L of this.near(g, x0, z0, x0 + 15, z0 + 15)) { try { const W = this.writer(c, L, r.be); L.def.draw(g, L, W, c, r.be); } catch (e) { console.warn(L.kind, e); } }
    try { BuriedTreasure.apply(g, cx, cz, c, r.be); } catch (e) { console.warn('buried treasure', e); }
  },
};
const OWB = (n) => BID[n];
const STONE_SEL = (W) => (x, y, z) => W.rnd(x, y, z, 11) < 0.4 ? BID.cobblestone : BID.mossy_cobblestone;

// ---------------- desert pyramid (DesertPyramidPiece, 21 x 15 x 21) ----------------
OWS.defs.push({
  name: 'desert_pyramid', salt: 14357617, spacing: 32, sep: 8,
  make(g, ccx, ccz, r) {
    const x = ccx * 16, z = ccz * 16; if (g.biomeAt2(x + 10, z + 10).name !== 'desert') return null;
    const rot = r.int(4); const y = this.ground(g, x, z) - r.int(3);
    if (y < SEA_LEVEL) return null;
    return { x0: x, y0: y, z0: z, w: 21, d: 21, rot, bb: OWS.bbox(x, z, 21, 21, rot), cellar: true };
  },
  ground(g, x, z) { return OWS.avgHeight(g, x, z, 21, 21); },
  draw(g, L, W) {
    const SS = BID.sandstone, CUT = BID.cut_sandstone, CH = BID.chiseled_sandstone, OR = BID.orange_terracotta, BL = BID.blue_terracotta, A = 0;
    const st = (f) => W.stairs(BID.sandstone_stairs, f);
    const w = 21, d = 21;
    W.fill(0, -4, 0, w - 1, 0, d - 1, SS);
    for (let i = 1; i <= 9; i++) { W.fill(i, i, i, w - 1 - i, i, d - 1 - i, SS); W.fill(i + 1, i, i + 1, w - 2 - i, i, d - 2 - i, A); }
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) W.down(x, -5, z, SS);
    // the two towers at the front corners
    W.box(0, 0, 0, 4, 9, 4, SS, A); W.fill(1, 10, 1, 3, 10, 3, SS);
    W.set(2, 10, 0, st(1)); W.set(2, 10, 4, st(0)); W.set(0, 10, 2, st(3)); W.set(4, 10, 2, st(2));
    W.box(w - 5, 0, 0, w - 1, 9, 4, SS, A); W.fill(w - 4, 10, 1, w - 2, 10, 3, SS);
    W.set(w - 3, 10, 0, st(1)); W.set(w - 3, 10, 4, st(0)); W.set(w - 5, 10, 2, st(3)); W.set(w - 1, 10, 2, st(2));
    // the entrance and the passages to the towers
    W.box(8, 0, 0, 12, 4, 4, SS, A); W.fill(9, 1, 0, 11, 3, 4, A);
    for (const [x, y] of [[9, 1], [9, 2], [9, 3], [10, 3], [11, 3], [11, 2], [11, 1]]) W.set(x, y, 1, CUT);
    W.box(4, 1, 1, 8, 3, 3, SS, A); W.fill(4, 1, 2, 8, 2, 2, A);
    W.box(12, 1, 1, 16, 3, 3, SS, A); W.fill(12, 1, 2, 16, 2, 2, A);
    // the hall: a ceiling with an opening, four pillars, the side galleries
    W.fill(5, 4, 5, w - 6, 4, d - 6, SS); W.fill(9, 4, 9, 11, 4, 11, A);
    for (const [x, z] of [[8, 8], [12, 8], [8, 12], [12, 12]]) W.fill(x, 1, z, x, 3, z, CUT);
    W.fill(1, 1, 5, 4, 4, 11, SS); W.fill(w - 5, 1, 5, w - 2, 4, 11, SS);
    W.fill(6, 7, 9, 6, 7, 11, SS); W.fill(w - 7, 7, 9, w - 7, 7, 11, SS);
    W.fill(5, 5, 9, 5, 7, 11, CUT); W.fill(w - 6, 5, 9, w - 6, 7, 11, CUT);
    for (const [x, y] of [[5, 5], [5, 6], [6, 6], [w - 6, 5], [w - 6, 6], [w - 7, 6]]) W.set(x, y, 10, A);
    W.fill(2, 4, 4, 2, 6, 4, A); W.fill(w - 3, 4, 4, w - 3, 6, 4, A);
    W.set(2, 4, 5, st(1)); W.set(2, 3, 4, st(1)); W.set(w - 3, 4, 5, st(1)); W.set(w - 3, 3, 4, st(1));
    W.fill(1, 1, 3, 2, 2, 3, SS); W.fill(w - 3, 1, 3, w - 2, 2, 3, SS);
    W.set(1, 1, 2, SS); W.set(w - 2, 1, 2, SS); W.set(1, 2, 2, BID.sandstone_slab); W.set(w - 2, 2, 2, BID.sandstone_slab);
    W.set(2, 1, 2, st(2)); W.set(w - 3, 1, 2, st(3));
    W.fill(4, 3, 5, 4, 3, 17, SS); W.fill(w - 5, 3, 5, w - 5, 3, 17, SS);
    W.fill(3, 1, 5, 4, 2, 16, A); W.fill(w - 6, 1, 5, w - 5, 2, 16, A);
    for (let z = 5; z <= 17; z += 2) { W.set(4, 1, z, CUT); W.set(4, 2, z, CH); W.set(w - 5, 1, z, CUT); W.set(w - 5, 2, z, CH); }
    // the floor pattern above the shaft
    for (const [x, z] of [[10, 7], [10, 8], [9, 9], [11, 9], [8, 10], [12, 10], [7, 10], [13, 10], [9, 11], [11, 11], [10, 12], [10, 13]]) W.set(x, 0, z, OR);
    W.set(10, 0, 10, BL);
    // the tower faces
    for (const x of [0, w - 1]) { const col = [[2, 1, CUT], [2, 2, OR], [2, 3, CUT], [3, 1, CUT], [3, 2, OR], [3, 3, CUT], [4, 1, OR], [4, 2, CH], [4, 3, OR], [5, 1, CUT], [5, 2, OR], [5, 3, CUT], [6, 1, OR], [6, 2, CH], [6, 3, OR], [7, 1, OR], [7, 2, OR], [7, 3, OR], [8, 1, CUT], [8, 2, CUT], [8, 3, CUT]]; for (const [y, z, v] of col) W.set(x, y, z, v); }
    for (const x of [2, w - 3]) { const col = [[2, -1, CUT], [2, 0, OR], [2, 1, CUT], [3, -1, CUT], [3, 0, OR], [3, 1, CUT], [4, -1, OR], [4, 0, CH], [4, 1, OR], [5, -1, CUT], [5, 0, OR], [5, 1, CUT], [6, -1, OR], [6, 0, CH], [6, 1, OR], [7, -1, OR], [7, 0, OR], [7, 1, OR], [8, -1, CUT], [8, 0, CUT], [8, 1, CUT]]; for (const [y, dx, v] of col) W.set(x + dx, y, 0, v); }
    W.fill(8, 4, 0, 12, 6, 0, CUT); W.set(8, 6, 0, A); W.set(12, 6, 0, A); W.set(9, 5, 0, OR); W.set(10, 5, 0, CH); W.set(11, 5, 0, OR);
    // the treasure room: TNT under a stone pressure plate, four chests in the side alcoves
    W.fill(8, -14, 8, 12, -11, 12, CUT); W.fill(8, -10, 8, 12, -10, 12, CH); W.fill(8, -9, 8, 12, -9, 12, CUT); W.fill(8, -8, 8, 12, -1, 12, SS);
    W.fill(9, -11, 9, 11, -1, 11, A);
    W.set(10, -11, 10, BID.stone_pressure_plate);
    W.fill(9, -13, 9, 11, -13, 11, BID.tnt);
    W.set(8, -11, 10, A); W.set(8, -10, 10, A); W.set(7, -10, 10, CH); W.set(7, -11, 10, CUT);
    W.set(12, -11, 10, A); W.set(12, -10, 10, A); W.set(13, -10, 10, CH); W.set(13, -11, 10, CUT);
    W.set(10, -11, 8, A); W.set(10, -10, 8, A); W.set(10, -10, 7, CH); W.set(10, -11, 7, CUT);
    W.set(10, -11, 12, A); W.set(10, -10, 12, A); W.set(10, -10, 13, CH); W.set(10, -11, 13, CUT);
    W.chest(8, -11, 10, 3, 'desert_pyramid'); W.chest(12, -11, 10, 2, 'desert_pyramid'); W.chest(10, -11, 8, 1, 'desert_pyramid'); W.chest(10, -11, 12, 0, 'desert_pyramid');
    // the cellar (1.20): stairs down from the east gallery into a room of sand with suspicious sand
    W.fill(13, -4, 13, 19, -4, 19, CUT); W.box(13, -4, 13, 19, 0, 19, CUT, A);
    W.fill(15, 0, 12, 16, 0, 13, A); W.set(15, -1, 12, st(0)); W.set(16, -1, 12, st(0)); W.fill(15, -1, 13, 16, -1, 13, A); W.set(15, -2, 13, st(0)); W.set(16, -2, 13, st(0)); W.set(15, -3, 14, st(0)); W.set(16, -3, 14, st(0));
    W.fill(14, -3, 15, 18, -2, 18, A); W.fill(14, -3, 15, 18, -3, 18, BID.sand); W.fill(14, -2, 17, 18, -2, 18, BID.sand);
    let n = 0; for (let i = 0; i < 40 && n < 5; i++) { const x = 14 + Math.floor(W.rnd(i, 0, 0, 77) * 5), z = 15 + Math.floor(W.rnd(i, 1, 0, 78) * 4), y = z >= 17 && W.rnd(i, 2, 0, 79) < 0.5 ? -2 : -3; if ((W.get(x, y, z) & ID_MASK) !== BID.sand) continue; W.brushable(x, y, z, 'suspicious_sand', 'desert_pyramid_archaeology'); n++; }
  },
});

// ---------------- jungle temple (JunglePyramidPiece, 12 x 10 x 15) ----------------
OWS.defs.push({
  name: 'jungle_pyramid', salt: 14357619, spacing: 32, sep: 8,
  make(g, ccx, ccz, r) {
    const x = ccx * 16, z = ccz * 16; if (!/^(jungle|sparse_jungle|bamboo_jungle)$/.test(g.biomeAt2(x + 6, z + 7).name)) return null;
    const rot = r.int(4); const y = OWS.avgHeight(g, x, z, 12, 15); if (y < SEA_LEVEL) return null;
    let code = 1 + r.int(7); return { x0: x, y0: y, z0: z, w: 12, d: 15, rot, bb: OWS.bbox(x, z, 12, 15, rot), code: [code & 1, (code >> 1) & 1, (code >> 2) & 1] };
  },
  draw(g, L, W) {
    const S = STONE_SEL(W), A = 0, CS = BID.cobblestone_stairs;
    const w = 12, d = 15; const st = (f) => W.stairs(CS, f);
    W.fill(0, -4, 0, w - 1, 0, d - 1, S);
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) W.down(x, -5, z, S);
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) for (let y = 1; y <= 10; y++) W.set(x, y, z, A);
    W.fill(2, 1, 2, 9, 2, 2, S); W.fill(2, 1, 12, 9, 2, 12, S); W.fill(2, 1, 3, 2, 2, 11, S); W.fill(9, 1, 3, 9, 2, 11, S);
    W.fill(1, 3, 1, 10, 6, 1, S); W.fill(1, 3, 13, 10, 6, 13, S); W.fill(1, 3, 2, 1, 6, 12, S); W.fill(10, 3, 2, 10, 6, 12, S);
    W.fill(2, 3, 2, 9, 3, 12, S); W.fill(2, 6, 2, 9, 6, 12, S); W.fill(3, 7, 3, 8, 7, 11, S); W.fill(4, 8, 4, 7, 8, 10, S);
    W.fill(3, 1, 3, 8, 2, 11, A); W.fill(4, 3, 6, 7, 3, 9, A); W.fill(2, 4, 2, 9, 5, 12, A); W.fill(4, 6, 5, 7, 6, 9, A); W.fill(5, 7, 6, 6, 7, 8, A);
    W.fill(5, 1, 2, 6, 2, 2, A); W.fill(5, 2, 12, 6, 2, 12, A); W.fill(5, 5, 1, 6, 5, 1, A); W.fill(5, 5, 13, 6, 5, 13, A);
    W.set(1, 5, 5, A); W.set(10, 5, 5, A); W.set(1, 5, 9, A); W.set(10, 5, 9, A);
    for (const z of [0, 14]) for (const x of [2, 4, 7, 9]) W.fill(x, 4, z, x, 5, z, S);
    W.fill(5, 6, 0, 6, 6, 0, S);
    for (const x of [0, 11]) { for (let z = 2; z <= 12; z += 2) W.fill(x, 4, z, x, 5, z, S); W.set(x, 6, 5, S(x, 6, 5)); W.set(x, 6, 9, S(x, 6, 9)); }
    for (const [x, z] of [[2, 2], [9, 2], [2, 12], [9, 12]]) W.fill(x, 7, z, x, 9, z, S);
    for (const [x, z] of [[4, 4], [7, 4], [4, 10], [7, 10]]) W.set(x, 9, z, S(x, 9, z));
    W.fill(5, 9, 7, 6, 9, 7, S);
    W.set(5, 9, 6, st(1)); W.set(6, 9, 6, st(1)); W.set(5, 9, 8, st(0)); W.set(6, 9, 8, st(0));
    for (let x = 4; x <= 7; x++) W.set(x, 0, 0, st(1));
    W.set(4, 1, 8, st(1)); W.set(4, 2, 9, st(1)); W.set(4, 3, 10, st(1)); W.set(7, 1, 8, st(1)); W.set(7, 2, 9, st(1)); W.set(7, 3, 10, st(1));
    W.set(4, 1, 9, S(4, 1, 9)); W.set(7, 1, 9, S(7, 1, 9)); W.fill(4, 1, 10, 7, 2, 10, S);
    W.fill(5, 4, 5, 6, 4, 5, S); W.set(4, 4, 5, st(3)); W.set(7, 4, 5, st(2));
    for (let k = 0; k < 4; k++) { W.set(5, -k, 6 + k, st(0)); W.set(6, -k, 6 + k, st(0)); W.fill(5, -k, 7 + k, 6, -k, 9 + k, A); }
    // the basement corridors
    W.fill(1, -3, 12, 10, -1, 13, A); W.fill(1, -3, 1, 3, -1, 13, A); W.fill(1, -3, 1, 9, -1, 5, A);
    for (let z = 3; z <= 13; z += 2) if (z !== 7 && z !== 9) W.fill(1, -3, z, 1, -2, z, S);
    for (let z = 2; z <= 12; z += 2) W.fill(1, -1, z, 3, -1, z, S);
    W.fill(2, -2, 1, 5, -2, 1, S); W.fill(7, -2, 1, 9, -2, 1, S); W.set(6, -3, 1, S(6, -3, 1)); W.set(6, -1, 1, S(6, -1, 1));
    W.fill(7, -2, 1, 7, -2, 1, A); W.fill(2, -2, 1, 2, -2, 1, S);
    // trap 1: a tripwire across the west corridor; the hooks strongly power the walls behind them and the dispensers on top fire across the wire
    const arrows = (k) => { const n = 2 + Math.floor(W.rnd(k, 0, 0, 91) * 6); return [{ id: 'arrow', count: n }]; };
    W.set(0, -3, 8, BID.mossy_cobblestone); W.set(4, -3, 8, BID.mossy_cobblestone);
    W.set(1, -3, 8, W.faced(BID.tripwire_hook, 3, 4)); W.set(3, -3, 8, W.faced(BID.tripwire_hook, 2, 4)); W.set(2, -3, 8, mkb(BID.tripwire, 2));
    W.dispenser(4, -2, 8, 2, arrows(1)); W.dispenser(0, -2, 8, 3, arrows(2));
    // trap 2: a tripwire across the north room in front of the main chest
    W.set(7, -3, 0, BID.mossy_cobblestone); W.set(7, -3, 6, BID.mossy_cobblestone);
    W.set(7, -3, 1, W.faced(BID.tripwire_hook, 1, 4)); W.set(7, -3, 5, W.faced(BID.tripwire_hook, 0, 4));
    for (let z = 2; z <= 4; z++) W.set(7, -3, z, mkb(BID.tripwire, 2));
    W.dispenser(7, -2, 0, 1, arrows(3)); W.dispenser(7, -2, 6, 0, arrows(4));
    W.fill(9, -1, 1, 9, -1, 5, S);
    W.chest(9, -3, 3, 2, 'jungle_temple');
    // the lever puzzle: three levers on chiseled stone bricks open the wall to the hidden chest room
    W.fill(8, -3, 8, 10, -1, 10, A); W.fill(8, -3, 11, 10, -1, 11, S); W.fill(8, -2, 11, 10, -2, 11, BID.chiseled_stone_bricks);
    for (let x = 8; x <= 10; x++) W.set(x, -2, 12, W.faced(BID.lever, 1));
    W.fill(7, -3, 8, 7, -1, 10, S); W.set(7, -3, 10, BID.mossy_cobblestone); W.set(7, -2, 10, BID.mossy_cobblestone);
    W.chest(9, -3, 9, 2, 'jungle_temple');
    W.be(9, -1, 11, { type: 'jungle_puzzle', levers: [8, 9, 10].map(x => W.world(x, -2, 12)), door: [W.world(7, -3, 10), W.world(7, -2, 10)], code: L.code, open: false });
  },
});

// ---------------- igloo (top piece, ladder shaft, basement) ----------------
OWS.defs.push({
  name: 'igloo', salt: 14357618, spacing: 32, sep: 8,
  make(g, ccx, ccz, r) {
    const x = ccx * 16 + 4, z = ccz * 16 + 4; if (!/^(snowy_plains|snowy_taiga|snowy_slopes|ice_spikes)$/.test(g.biomeAt2(x + 3, z + 4).name)) return null;
    const rot = r.int(4); let y = 1e9; for (const [a, b] of [[1, 1], [5, 1], [1, 6], [5, 6], [3, 3]]) y = Math.min(y, g.surfaceY(x + a, z + b));
    if (y < SEA_LEVEL) return null; y += 1;
    const basement = r() < 0.5, depth = 3 * (4 + r.int(8));
    return { x0: x, y0: y, z0: z, w: 7, d: 9, rot, bb: OWS.bbox(x, z, 7, 9, rot, 3), basement, depth };
  },
  draw(g, L, W) {
    const SN = BID.snow_block, A = 0;
    const dist = (x, z) => Math.hypot(x - 3, z - 3);
    for (let x = 0; x < 7; x++) for (let z = 0; z < 9; z++) for (let y = 0; y <= 5; y++) W.set(x, y, z, A);
    for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) if (dist(x, z) <= 3.6) { W.set(x, -1, z, SN); W.down(x, -2, z, BID.dirt); }
    const R = [3.6, 3.5, 3.1, 2.3];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) { const dd = dist(x, z); if (dd <= R[y] && dd > R[y] - 1.05) W.set(x, y, z, SN); }
    for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) if (dist(x, z) <= 1.6) W.set(x, 4, z, SN);
    // the entrance tunnel
    for (let z = 6; z <= 8; z++) { W.set(2, -1, z, SN); W.set(3, -1, z, SN); W.set(4, -1, z, SN); W.fill(2, 0, z, 2, 1, z, SN); W.fill(4, 0, z, 4, 1, z, SN); W.set(3, 2, z, SN); W.set(2, 2, z, z === 8 ? A : SN); W.set(4, 2, z, z === 8 ? A : SN); W.set(3, 0, z, A); W.set(3, 1, z, A); }
    W.set(0, 1, 3, BID.ice); W.set(6, 1, 3, BID.ice);
    // furniture
    W.set(1, 0, 2, mkb(BID.red_bed, W.face(0) | 4)); W.set(1, 0, 3, mkb(BID.red_bed, W.face(0)));
    W.set(5, 0, 2, BID.crafting_table); W.set(5, 0, 4, mkb(BID.furnace, W.face(2)));
    W.set(3, 0, 1, BID.redstone_torch);
    for (let x = 1; x <= 5; x++) for (let z = 1; z <= 5; z++) if (dist(x, z) <= 2.6 && !(W.get(x, 0, z) & ID_MASK)) W.set(x, 0, z, BID.white_carpet);
    if (!L.basement) return;
    // the trapdoor under the carpet, the ladder shaft and the basement
    W.set(3, -1, 3, mkb(BID.oak_trapdoor, W.face(1) | 8));
    const yb = -1 - L.depth;
    for (let y = yb + 4; y <= -2; y++) { for (let x = 2; x <= 4; x++) for (let z = 2; z <= 4; z++) W.set(x, y, z, x === 3 && z === 3 ? A : BID.stone_bricks); W.set(3, y, 3, W.faced(BID.ladder, 1)); }
    W.box(-2, yb - 1, -1, 8, yb + 4, 8, BID.stone_bricks, A);
    for (let y = yb; y <= yb + 3; y++) W.set(3, y, 3, A);
    W.set(3, yb + 3, 3, W.faced(BID.ladder, 1)); W.set(3, yb + 3, 2, BID.stone_bricks); W.set(3, yb + 2, 2, BID.stone_bricks); W.set(3, yb + 2, 3, W.faced(BID.ladder, 1)); W.set(3, yb + 1, 2, BID.stone_bricks); W.set(3, yb + 1, 3, W.faced(BID.ladder, 1)); W.set(3, yb, 2, BID.stone_bricks); W.set(3, yb, 3, W.faced(BID.ladder, 1));
    // cells with iron bars, a villager and a zombie villager
    for (const [a, b] of [[-1, 1], [5, 7]]) { for (let x = a; x <= b; x++) { W.set(x, yb, 5, BID.iron_bars); W.set(x, yb + 1, 5, BID.iron_bars); } }
    W.fill(2, yb, 6, 2, yb + 3, 7, BID.stone_bricks); W.fill(4, yb, 6, 4, yb + 3, 7, BID.stone_bricks);
    W.mob(0, yb, 6, 'villager'); W.mob(6, yb, 6, 'zombie_villager');
    W.be(-1, yb, 0, { type: 'brewing_stand', items: [{ id: 'splash_potion', count: 1, potion: 'weakness' }, null, null, null, null], fuel: 0, brewTime: 0, ingId: null });
    W.set(-1, yb, 0, BID.brewing_stand); W.set(0, yb, 0, BID.cauldron);
    W.chest(7, yb, 1, 2, 'igloo_chest');
    W.set(5, yb, 0, BID.torch); W.set(1, yb, 0, BID.torch);
  },
});

// ---------------- shipwreck ----------------
OWS.defs.push({
  name: 'shipwreck', salt: 165745295, spacing: 24, sep: 4,
  make(g, ccx, ccz, r) {
    const x = ccx * 16, z = ccz * 16; const bn = g.biomeAt2(x + 8, z + 8).name;
    const beached = /^(beach|snowy_beach)$/.test(bn); if (!beached && !/ocean/.test(bn)) return null;
    const rot = r.int(4); const sf = g.surfaceY(x + 4, z + 12); if (!beached && sf >= SEA_LEVEL - 3) return null;
    const woods = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak']; const wood = woods[r.int(6)], wood2 = woods[r.int(6)];
    const part = r() < 0.6 ? 'full' : r() < 0.5 ? 'front' : 'back';
    return { x0: x, y0: sf - (beached ? 2 : 1), z0: z, w: 9, d: 26, rot, bb: OWS.bbox(x, z, 9, 26, rot), beached, wood, wood2, part, broken: r() < 0.45, mast1: 6 + r.int(6), mast2: 5 + r.int(7) };
  },
  draw(g, L, W) {
    const P = BID[L.wood + '_planks'], LOG = BID[L.wood2 + '_log'], FEN = BID[L.wood + '_fence'], SLAB = BID[L.wood + '_slab'], TD = BID[L.wood + '_trapdoor'];
    const len = 26, c = 4;
    const keep = (z) => L.part === 'full' || (L.part === 'front' ? z < 15 : z >= 11);
    const hole = (x, y, z) => L.broken && W.rnd(x, y, z, 21) < 0.16 || (L.part !== 'full' && (L.part === 'front' ? z >= 13 : z <= 12) && W.rnd(x, y, z, 22) < 0.5);
    const inner = (x, y, z) => { const [X, Y, Z] = W.world(x, y, z); return L.beached || Y >= SEA_LEVEL ? 0 : BID.water; };
    const hw0 = [1, 2, 3, 3, 3, 3];
    const halfW = (y, z) => { const cut = z < 13 ? Math.max(0, 4 - z) : Math.max(0, 2 - (len - 1 - z)); return hw0[Math.min(y, 5)] - cut; };
    for (let z = 0; z < len; z++) {
      if (!keep(z)) continue;
      for (let y = 0; y <= 5; y++) {
        const hw = halfW(y, z); if (hw < 0) continue;
        for (let dx = -hw; dx <= hw; dx++) {
          const x = c + dx; let v;
          const endWall = halfW(y, z - 1) < Math.abs(dx) || halfW(y, z + 1) < Math.abs(dx) || z === 0 || z === len - 1;
          if (y === 0) v = P;
          else if (y === 5) v = Math.abs(dx) === hw ? FEN : -1;
          else if (y === 4) v = Math.abs(dx) === hw ? LOG : (dx === 0 && z === 12 ? TD : P);
          else v = Math.abs(dx) === hw || endWall ? P : inner(x, y, z);
          if (v === -1) continue;
          if (v && v !== BID.water && hole(x, y, z)) v = inner(x, y, z);
          W.set(x, y, z, v);
        }
      }
      // above the deck: clear the terrain / water around the hull
      for (let y = 6; y <= 10; y++) for (let dx = -3; dx <= 3; dx++) if (W.in(c + dx, z) && (W.get(c + dx, y, z) & ID_MASK) && !BLOCKS[W.get(c + dx, y, z) & ID_MASK].fluid) W.set(c + dx, y, z, inner(c + dx, y, z));
    }
    // the captain's cabin at the stern
    if (keep(len - 4)) {
      for (let z = len - 7; z <= len - 2; z++) for (let y = 5; y <= 8; y++) for (let dx = -2; dx <= 2; dx++) {
        const x = c + dx; const wall = Math.abs(dx) === 2 || z === len - 7 || z === len - 2; let v;
        if (y === 8) v = SLAB; else if (wall) v = (Math.abs(dx) === 2 && (z === len - 7 || z === len - 2)) ? LOG : P; else v = inner(x, y, z);
        if (z === len - 7 && dx === 0 && (y === 5 || y === 6)) v = inner(x, y, z);
        if (y === 6 && Math.abs(dx) === 2 && z === len - 4) v = inner(x, y, z);
        if (v && v !== BID.water && v !== 0 && hole(x, y, z) && y > 5) v = inner(x, y, z);
        W.set(x, y, z, v);
      }
      W.chest(c + 1, 5, len - 3, 2, 'shipwreck_map');
    }
    // masts (broken off)
    if (keep(8)) for (let y = 1; y <= 4 + L.mast1; y++) W.set(c, y, 8, LOG);
    if (keep(16) && L.part !== 'front') for (let y = 1; y <= 4 + L.mast2; y++) W.set(c, y, 16, LOG);
    // the supply chest in the bow hold, the treasure chest amidships
    if (keep(4)) W.chest(c, 1, 4, 1, 'shipwreck_supply');
    if (keep(12)) W.chest(c + 1, 1, 12, 2, 'shipwreck_treasure');
  },
});

// ---------------- trail ruins ----------------
OWS.defs.push({
  name: 'trail_ruins', salt: 83469867, spacing: 34, sep: 8, reach: 64,
  make(g, ccx, ccz, r) {
    const cx = ccx * 16 + 8, cz = ccz * 16 + 8; if (!/^(taiga|snowy_taiga|old_growth_pine_taiga|old_growth_spruce_taiga|old_growth_birch_forest|jungle)$/.test(g.biomeAt2(cx, cz).name)) return null;
    const sy = g.surfaceY(cx, cz); if (sy < SEA_LEVEL) return null;
    const rooms = []; const n = 3 + r.int(3);
    for (let i = 0; i < n; i++) { const w = 5 + r.int(5), d = 5 + r.int(5); rooms.push({ x: cx + r.int(25) - 12 - (w >> 1), z: cz + r.int(25) - 12 - (d >> 1), w, d, h: 4 + r.int(4), yb: sy - 9 + r.int(4), rare: r.int(4) === 0 }); }
    const x0 = cx - 24, z0 = cz - 24;
    return { x0, y0: 0, z0, w: 48, d: 48, rot: 0, bb: { x0, z0, x1: x0 + 47, z1: z0 + 47 }, rooms, sy };
  },
  draw(g, L, W, c) {
    const pal = ['terracotta', 'brown_terracotta', 'light_gray_terracotta', 'red_terracotta', 'white_terracotta', 'yellow_terracotta', 'orange_terracotta', 'bricks', 'mud_bricks', 'mud_bricks', 'mud_bricks', 'cobblestone'].map(n => BID[n]).filter(v => v !== undefined);
    for (const R of L.rooms) {
      const ox = R.x - L.x0, oz = R.z - L.z0;
      for (let x = 0; x < R.w; x++) for (let z = 0; z < R.d; z++) {
        if (!W.in(ox + x, oz + z)) continue;
        const edge = x === 0 || z === 0 || x === R.w - 1 || z === R.d - 1;
        const [X, , Z] = W.world(ox + x, 0, oz + z); const top = g.surfaceY(X, Z);
        W.set(ox + x, R.yb - 1, oz + z, W.rnd(ox + x, R.yb - 1, oz + z, 1) < 0.5 ? BID.gravel : pal[Math.floor(W.rnd(ox + x, R.yb - 1, oz + z, 2) * pal.length)]);
        for (let y = R.yb; y <= R.yb + R.h; y++) {
          if (edge) { if (y > R.yb + R.h - Math.floor(W.rnd(ox + x, 0, oz + z, 3) * 3)) continue; W.set(ox + x, y, oz + z, pal[Math.floor(W.rnd(ox + x, y, oz + z, 4) * pal.length)]); continue; }
          if (y > Math.min(R.yb + R.h - 1, top - 1)) continue;
          if (y <= R.yb + 2 && W.rnd(ox + x, y, oz + z, 5) < 0.12) { W.brushable(ox + x, y, oz + z, 'suspicious_gravel', R.rare && W.rnd(ox + x, y, oz + z, 6) < 0.5 ? 'trail_ruins_archaeology_rare' : 'trail_ruins_archaeology_common'); continue; }
          W.set(ox + x, y, oz + z, W.rnd(ox + x, y, oz + z, 7) < 0.75 ? BID.gravel : BID.dirt);
        }
      }
    }
  },
});

// ---------------- buried treasure (1% of beach chunks) ----------------
const BuriedTreasure = {
  at(g, cx, cz) {
    if (hash32(OWS.seed(g), cx, cz, 10387320) / 4294967296 >= 0.01) return null;
    const x = cx * 16 + 9, z = cz * 16 + 9; if (!/^(beach|snowy_beach)$/.test(g.biomeAt2(x, z).name)) return null;
    return { x, z };
  },
  nearest(g, x, z, maxR = 50) {
    const cx0 = x >> 4, cz0 = z >> 4;
    for (let r = 0; r <= maxR; r++) { let best = null, bd = 1e18; for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const t = this.at(g, cx0 + dx, cz0 + dz); if (!t) continue; const dd = (t.x - x) ** 2 + (t.z - z) ** 2; if (dd < bd) { bd = dd; best = t; } } if (best) return best; }
    return null;
  },
  apply(g, cx, cz, c, be) {
    const t = this.at(g, cx, cz); if (!t) return;
    let y = WORLD_MAX_Y; while (y > WORLD_MIN_Y + 5 && !(c.get(t.x, y, t.z) & ID_MASK)) y--; // the top block
    while (y > WORLD_MIN_Y + 5 && BLOCKS[c.get(t.x, y, t.z) & ID_MASK].fluid) y--;
    const Y = y - 2; c.set(t.x, Y, t.z, mkb(BID.chest, 0)); be.push({ type: 'chest', x: t.x, y: Y, z: t.z, loot: 'buried_treasure', lootSeed: hash32(t.x, Y, t.z, 0x42545245) });
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { const X = t.x + dx, Z = t.z + dz; if (!c.inside(X, Z)) continue; const b = c.get(X, Y + dy, Z) & ID_MASK; if (!b || BLOCKS[b].fluid) c.set(X, Y + dy, Z, BID.sandstone); }
  },
};

// ---- hook the overworld generator ----
(function () {
  if (typeof WorldGen2 === 'undefined') return;
  const gen = WorldGen2.prototype.generate;
  WorldGen2.prototype.generate = function (dim, cx, cz) {
    const r = gen.call(this, dim, cx, cz);
    if (dim === 0 && this.structures && !this.flat) try { OWS.apply(this, cx, cz, r); } catch (e) { console.warn('ow structures', e); }
    return r;
  };
  // trees and the spawn point keep off the footprints
  const bf = WorldGen2.prototype.blockedFor;
  WorldGen2.prototype.blockedFor = function (x, z, margin) {
    if (bf.call(this, x, z, margin)) return true; if (!this.structures) return false;
    for (const L of OWS.near(this, x - margin, z - margin, x + margin, z + margin)) { if (L.kind === 'shipwreck' || L.kind === 'ocean_ruin') continue; if (L.kind === 'trail_ruins') { for (const R of L.rooms) if (x >= R.x - margin && x < R.x + R.w + margin && z >= R.z - margin && z < R.z + R.d + margin) return true; continue; } if (x >= L.bb.x0 - margin && x <= L.bb.x1 + margin && z >= L.bb.z0 - margin && z <= L.bb.z1 + margin) return true; }
    return false;
  };
})();

// ---------------- ocean ruins (OceanRuinPieces) ----------------
// Warm ruins (sandstone) in warm oceans, cold ruins (stone bricks, mossy and cracked) in the other oceans. One ruin per
// region: 70% a small one, otherwise a big one, which 90% of the time has a cluster of small ones around it. Each is
// placed with integrity 0.8-0.9 (missing blocks), sits on the sea floor, and holds a loot chest (underwater_ruin_small /
// _big) and suspicious sand or gravel (ocean_ruin_warm/cold_archaeology). Drowned wait inside the big ones.
OWS.defs.push({
  name: 'ocean_ruin', salt: 14357621, spacing: 20, sep: 8, reach: 40,
  make(g, ccx, ccz, r) {
    const x = ccx * 16 + 4, z = ccz * 16 + 4; const bn = g.biomeAt2(x + 6, z + 6).name; if (!/ocean/.test(bn) || bn === 'frozen_ocean' && r() < 0.5) return null;
    const warm = /warm/.test(bn); const big = r() >= 0.7;
    const ruins = []; const one = (px, pz, isBig) => {
      const w = isBig ? 12 : 7, d = isBig ? 12 : 7; const y = g.surfaceY(px + (w >> 1), pz + (d >> 1)); if (y >= SEA_LEVEL - 3) return;
      ruins.push({ x0: px, z0: pz, w, d, y, big: isBig, rot: r.int(4), integ: isBig ? 0.9 : 0.8, shape: r.int(4) });
    };
    one(x, z, big);
    if (big && r() < 0.9) for (let i = 0, n = 4 + r.int(5); i < n; i++) { const a = r() * Math.PI * 2, dd = 14 + r() * 10; one(Math.round(x + 2 + Math.cos(a) * dd), Math.round(z + 2 + Math.sin(a) * dd), false); }
    if (!ruins.length) return null;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of ruins) { x0 = Math.min(x0, q.x0); z0 = Math.min(z0, q.z0); x1 = Math.max(x1, q.x0 + q.w); z1 = Math.max(z1, q.z0 + q.d); }
    const R0 = ruins[0];
    return { x0: R0.x0, y0: R0.y, z0: R0.z0, w: R0.w, d: R0.d, rot: 0, bb: { x0, z0, x1, z1 }, warm, ruins };
  },
  draw(g, L, W0, c, be) {
    const warm = L.warm;
    const pick = (W, x, y, z) => {
      const k = W.rnd(x, y, z, 5);
      if (warm) return k < 0.12 ? BID.cut_sandstone : k < 0.2 ? BID.chiseled_sandstone : BID.sandstone;
      return k < 0.3 ? BID.mossy_stone_bricks : k < 0.45 ? BID.cracked_stone_bricks : BID.stone_bricks;
    };
    L.ruins.forEach((q, qi) => {
      const W = OWS.writer(c, { x0: q.x0, y0: q.y, z0: q.z0, w: q.w, d: q.d, rot: q.rot }, be);
      const keep = (x, y, z) => W.rnd(x, y, z, 7) < q.integ;
      const put = (x, y, z, v) => { if (!keep(x, y, z)) return; const cur = W.get(x, y, z); if (cur < 0) return; W.set(x, y, z, v === undefined ? pick(W, x, y, z) : v); };
      const water = (x, y, z) => { const cur = W.get(x, y, z); if (cur >= 0 && (cur & ID_MASK) !== BID.chest) W.set(x, y, z, BID.water); };
      const n = q.w - 1;
      // foundation on the sea floor
      for (let x = 0; x <= n; x++) for (let z = 0; z <= n; z++) { put(x, 0, z); W.down(x, -1, z, warm ? BID.sandstone : BID.gravel); }
      if (!q.big) {
        // a small house: four walls of varying height, a doorway, sometimes a roof edge
        const h = 2 + (q.shape & 1) + (q.shape >> 1);
        for (let y = 1; y <= h; y++) for (let x = 0; x <= n; x++) for (let z = 0; z <= n; z++) {
          const edge = x === 0 || z === 0 || x === n || z === n; if (!edge) { water(x, y, z); continue; }
          if (z === 0 && x === 3 && y <= 2) { water(x, y, z); continue; }
          if (y === h && (x + z + q.shape) % 3 === 0) continue;
          put(x, y, z);
        }
        if (q.shape === 3) for (let x = 0; x <= n; x++) for (let z = 0; z <= n; z++) if (x === 0 || z === 0 || x === n || z === n || W.rnd(x, h + 1, z, 9) < 0.3) put(x, h + 1, z, warm ? BID.sandstone_slab : BID.stone_brick_slab);
        W.chest(1 + (q.shape & 1) * 4, 1, 5, 0, 'underwater_ruin_small');
        if (W.rnd(2, 0, 2, 11) < 0.7) W.brushable(2 + (q.shape >> 1) * 2, 0, 2, warm ? 'suspicious_sand' : 'suspicious_gravel', warm ? 'ocean_ruin_warm_archaeology' : 'ocean_ruin_cold_archaeology');
      } else {
        // a big ruin: an outer ring of broken walls with pillars, an inner hall with a raised floor
        for (let y = 1; y <= 5; y++) for (let x = 0; x <= n; x++) for (let z = 0; z <= n; z++) {
          const outer = x === 0 || z === 0 || x === n || z === n, inner = (x === 3 || z === 3 || x === n - 3 || z === n - 3) && x >= 3 && z >= 3 && x <= n - 3 && z <= n - 3;
          const pillar = (x % 4 === 0 || x === n) && (z % 4 === 0 || z === n) && outer;
          const gap = (x === 5 || x === 6) && (z === 0 || z === 3) && y <= 3 || (z === 5 || z === 6) && (x === n || x === n - 3) && y <= 2;
          if (gap) { water(x, y, z); continue; }
          if (pillar && y <= 5) put(x, y, z, warm ? BID.cut_sandstone : BID.chiseled_stone_bricks);
          else if (outer && y <= 3 - ((x + z) % 2)) put(x, y, z);
          else if (inner && y <= 4) put(x, y, z);
          else water(x, y, z);
        }
        for (let x = 4; x <= n - 4; x++) for (let z = 4; z <= n - 4; z++) put(x, 1, z, warm ? BID.smooth_sandstone : BID.stone_bricks);
        if (!warm) { put(1, 1, 1, BID.magma_block); put(n - 1, 1, n - 1, BID.magma_block); }
        W.chest(5, 2, 6, 1, 'underwater_ruin_big');
        for (const [x, z] of [[2, 6], [9, 2], [6, 9]]) if (W.rnd(x, 0, z, 12) < 0.6) W.brushable(x, 0, z, warm ? 'suspicious_sand' : 'suspicious_gravel', warm ? 'ocean_ruin_warm_archaeology' : 'ocean_ruin_cold_archaeology');
        if (qi === 0) { W.mob(5, 2, 4, 'drowned'); W.mob(7, 2, 7, 'drowned'); }
      }
    });
  },
});

// ---------------- swamp hut (SwampHutPiece) ----------------
OWS.defs.push({
  name: 'swamp_hut', salt: 14357620, spacing: 32, sep: 8,
  make(g, ccx, ccz, r) {
    const x = ccx * 16 + 4, z = ccz * 16 + 4; if (g.biomeAt2(x + 3, z + 4).name !== 'swamp') return null;
    const rot = r.int(4); let y = 0; for (const [a, b] of [[1, 2], [5, 2], [1, 7], [5, 7]]) y = Math.max(y, g.surfaceY(x + a, z + b));
    y = Math.max(y, SEA_LEVEL - 1);
    return { x0: x, y0: y + 1, z0: z, w: 7, d: 9, rot, bb: OWS.bbox(x, z, 7, 9, rot) };
  },
  draw(g, L, W) {
    const P = BID.spruce_planks, LOG = BID.oak_log, F = BID.oak_fence, ST = BID.spruce_stairs;
    W.fill(0, 1, 0, 6, 6, 8, 0);
    W.fill(1, 1, 1, 5, 1, 7, P); W.fill(1, 4, 2, 5, 4, 7, P); W.fill(2, 1, 0, 4, 1, 0, P);
    W.fill(2, 2, 2, 3, 3, 2, P); W.fill(1, 2, 3, 1, 3, 6, P); W.fill(5, 2, 3, 5, 3, 6, P); W.fill(2, 2, 7, 4, 3, 7, P);
    for (const [x, z] of [[1, 2], [5, 2], [1, 7], [5, 7]]) { W.fill(x, 0, z, x, 3, z, LOG); W.down(x, -1, z, LOG); }
    W.set(2, 3, 2, F); W.set(3, 3, 7, F); W.set(1, 3, 4, 0); W.set(5, 3, 4, 0); W.set(5, 3, 5, 0);
    W.set(3, 2, 6, BID.crafting_table); W.set(4, 2, 6, BID.cauldron); W.set(1, 3, 5, mkb(BID.flower_pot, POT_PLANTS.indexOf('red_mushroom')));
    W.set(1, 2, 1, F); W.set(5, 2, 1, F);
    for (let x = 0; x <= 6; x++) { W.set(x, 4, 1, W.stairs(ST, 0)); W.set(x, 4, 8, W.stairs(ST, 1)); }
    for (let z = 2; z <= 7; z++) { W.set(0, 4, z, W.stairs(ST, 3)); W.set(6, 4, z, W.stairs(ST, 2)); }
    W.mob(2, 2, 5, 'witch');
    W.mob(3, 2, 4, 'cat');
  },
});
