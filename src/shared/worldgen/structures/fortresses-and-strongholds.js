// ===== Nether fortresses and strongholds (StructurePiece-style layouts, generated per chunk) =====
// A small port of the vanilla structure piece machinery: oriented bounding boxes (BoundingBox.orientBox), local-to-world
// coordinates and facings per orientation (StructurePiece.getWorldX/Z, mirror + rotation), weighted piece selection with
// place limits, collision checks and the pending-children queue. NetherFortressPieces (bridges, crossings, the blaze
// spawner throne, the castle with its corridors, balconies and the nether wart room) and StrongholdPieces (the spiral
// start, corridors, turns, stairs, crossings, prison halls, libraries and the portal room with its 12 frames, the
// silverfish spawner and the lava pool) follow their vanilla dimensions and block layouts. Fortresses use the
// nether_complexes placement (spacing 27, separation 4, fortress weight 2 of 5); strongholds the concentric rings
// (distance 32, spread 3, 128 of them). Layouts are deterministic per world seed, so every chunk agrees.
const SF = { N: 0, S: 1, W: 2, E: 3 };
const FACE_MAP = [[0, 1, 2, 3], [1, 0, 2, 3], [2, 3, 0, 1], [3, 2, 0, 1]]; // [orientation][local facing] -> world facing
function orientBox(x, y, z, ox, oy, oz, w, h, d, o) {
  if (o === SF.N) return { x0: x + ox, y0: y + oy, z0: z - d + 1 + oz, x1: x + w - 1 + ox, y1: y + h - 1 + oy, z1: z + oz };
  if (o === SF.W) return { x0: x - d + 1 + oz, y0: y + oy, z0: z + ox, x1: x + oz, y1: y + h - 1 + oy, z1: z + w - 1 + ox };
  if (o === SF.E) return { x0: x + oz, y0: y + oy, z0: z + ox, x1: x + d - 1 + oz, y1: y + h - 1 + oy, z1: z + w - 1 + ox };
  return { x0: x + ox, y0: y + oy, z0: z + oz, x1: x + w - 1 + ox, y1: y + h - 1 + oy, z1: z + d - 1 + oz };
}
const boxHit = (a, b) => a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0 && a.z0 <= b.z1 && a.z1 >= b.z0;
class SPiece {
  constructor(t, depth, box, o) { this.t = t; this.depth = depth; this.box = box; this.o = o; }
  wx(x, z) { const b = this.box; return this.o === SF.W ? b.x1 - z : this.o === SF.E ? b.x0 + z : b.x0 + x; }
  wy(y) { return this.box.y0 + y; }
  wz(x, z) { const b = this.box; return this.o === SF.N ? b.z1 - z : this.o === SF.S ? b.z0 + z : b.z0 + x; }
  f(local) { return FACE_MAP[this.o][local]; }
  // rendering into one chunk (ctx: inside(x,z), get(x,y,z), set(x,y,z,v), rnd(x,y,z,k))
  put(c, v, x, y, z) { const X = this.wx(x, z), Y = this.wy(y), Z = this.wz(x, z); if (c.inside(X, Z)) c.set(X, Y, Z, v); }
  getL(c, x, y, z) { const X = this.wx(x, z), Z = this.wz(x, z); return c.inside(X, Z) ? c.get(X, this.wy(y), Z) : -1; }
  fill(c, x0, y0, z0, x1, y1, z1, edge, inner, skipAir) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      if (skipAir && !(this.getL(c, x, y, z) & ID_MASK)) continue;
      const e = y === y0 || y === y1 || x === x0 || x === x1 || z === z0 || z === z1;
      this.put(c, e ? edge : (inner === undefined ? edge : inner), x, y, z);
    }
  }
  fillSel(c, x0, y0, z0, x1, y1, z1, skipAir, sel) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      if (skipAir && !(this.getL(c, x, y, z) & ID_MASK)) continue;
      const e = y === y0 || y === y1 || x === x0 || x === x1 || z === z0 || z === z1;
      this.put(c, sel(e, this.wx(x, z), this.wy(y), this.wz(x, z)), x, y, z);
    }
  }
  maybe(c, p, x, y, z, v) { const X = this.wx(x, z), Y = this.wy(y), Z = this.wz(x, z); if (c.inside(X, Z) && c.rnd(X, Y, Z, 7) < p) c.set(X, Y, Z, v); }
  // StructurePiece.fillColumnDown: replaces air and liquids downward until something solid
  colDown(c, v, x, y, z) {
    const X = this.wx(x, z), Z = this.wz(x, z); if (!c.inside(X, Z)) return;
    for (let Y = this.wy(y); Y > c.minY + 1; Y--) { const b = c.get(X, Y, Z) & ID_MASK; if (b && !BLOCKS[b].fluid) break; c.set(X, Y, Z, v); }
  }
  chest(c, x, y, z, loot, be, facing) {
    const X = this.wx(x, z), Y = this.wy(y), Z = this.wz(x, z); if (!c.inside(X, Z)) return false;
    c.set(X, Y, Z, mkb(BID.chest, facing === undefined ? 0 : facing)); be.push({ type: 'chest', x: X, y: Y, z: Z, loot, lootSeed: hash32(X, Y, Z, 0x43485354) });
    return true;
  }
  spawner(c, x, y, z, mob, be) { const X = this.wx(x, z), Y = this.wy(y), Z = this.wz(x, z); if (!c.inside(X, Z)) return; c.set(X, Y, Z, BID.spawner); be.push({ type: 'spawner', x: X, y: Y, z: Z, mob, delay: 20 }); }
}
// the per-chunk writing context for a generate() result
function structCtx(r, cx, cz, minY) {
  const x0 = cx * 16, z0 = cz * 16; const secs = r.sections;
  return {
    minY, x0, z0,
    inside: (x, z) => x >= x0 && x < x0 + 16 && z >= z0 && z < z0 + 16,
    get: (x, y, z) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0; const s = secs[(y - WORLD_MIN_Y) >> 4]; return s ? s[((y & 15) << 8) | ((z - z0) << 4) | (x - x0)] : 0; },
    set: (x, y, z, v) => { if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return; const si = (y - WORLD_MIN_Y) >> 4; const s = secs[si] || (secs[si] = new Uint16Array(4096)); s[((y & 15) << 8) | ((z - z0) << 4) | (x - x0)] = v; },
    rnd: (x, y, z, k) => hash32(x, y * 7 + k, z, 0x52414e44) / 4294967296,
  };
}
// weighted piece selection shared by both structures (StructurePieceWeight with place limits, minimum depths, "allow in row")
function pickWeighted(R, list, start, depth, x, y, z, o, make, okDepth) {
  let total = 0; for (const w of list) if (!w.max || w.n < w.max) total += w.w;
  if (total <= 0) return null;
  for (let tries = 0; tries < 5; tries++) {
    let k = R.int(total);
    for (const w of list) {
      if (w.max && w.n >= w.max) continue;
      k -= w.w; if (k >= 0) continue;
      if ((okDepth && !okDepth(w, depth)) || (w === start.prev && !w.row)) break;
      const p = make(w.t, x, y, z, o, depth); if (p) { w.n++; start.prev = w; return p; }
      break;
    }
  }
  return undefined;
}

// ======================= Nether fortress =======================
const Fortress = {
  // RandomSpreadStructurePlacement(27, 4) for nether_complexes; fortress weight 2 of 5 (bastions are the other 3)
  startIn(g, rx, rz) {
    const r = RNG(hash32(g.s >>> 0, rx, rz, 30084232));
    const cx = rx * 27 + r.int(23), cz = rz * 27 + r.int(23);
    return r.int(5) < 2 ? [cx, cz] : null;
  },
  layout(g, cx, cz) {
    const key = 'F' + cx + ',' + cz; const C = g._struct || (g._struct = new Map()); if (C.has(key)) return C.get(key);
    const R = RNG(hash32(g.s >>> 0, cx, cz, 0x4e425247));
    const bridge = [['bridge_straight', 30, 0, true], ['bridge_crossing', 10, 4], ['room_crossing', 10, 4], ['stairs_room', 10, 3], ['monster_throne', 5, 2], ['castle_entrance', 5, 1]].map(([t, w, max, row]) => ({ t, w, max, row: !!row, n: 0 }));
    const castle = [['corr', 25, 0, true], ['corr_crossing', 15, 5], ['corr_right', 5, 10], ['corr_left', 5, 10], ['corr_stairs', 10, 3, true], ['corr_balcony', 7, 2], ['stalk_room', 5, 2]].map(([t, w, max, row]) => ({ t, w, max, row: !!row, n: 0 }));
    const pieces = []; const pending = []; const o0 = R.int(4);
    const sx = cx * 16 + 2, sz = cz * 16 + 2;
    const start = new SPiece('bridge_crossing', 0, orientBox(sx, 64, sz, -8, -3, 0, 19, 10, 19, o0), o0); start.prev = null; pieces.push(start);
    const coll = (b) => pieces.some(p => boxHit(p.box, b));
    const DIMS = { bridge_straight: [-1, -3, 0, 5, 10, 19], bridge_crossing: [-8, -3, 0, 19, 10, 19], room_crossing: [-2, 0, 0, 7, 9, 7], stairs_room: [-2, 0, 0, 7, 11, 7], monster_throne: [-2, 0, 0, 7, 8, 9], castle_entrance: [-5, -3, 0, 13, 14, 13], corr: [-1, 0, 0, 5, 7, 5], corr_crossing: [-1, 0, 0, 5, 7, 5], corr_right: [-1, 0, 0, 5, 7, 5], corr_left: [-1, 0, 0, 5, 7, 5], corr_stairs: [-1, -7, 0, 5, 14, 10], corr_balcony: [-3, 0, 0, 9, 7, 9], stalk_room: [-5, -3, 0, 13, 14, 13], end_filler: [-1, -3, 0, 5, 10, 8] };
    const make = (t, x, y, z, o, depth) => { const d = DIMS[t]; const b = orientBox(x, y, z, d[0], d[1], d[2], d[3], d[4], d[5], o); if (b.y0 <= 10 || coll(b)) return null; const p = new SPiece(t, depth, b, o); p.seed = R.int(2147483647); if (t === 'corr_right' || t === 'corr_left') p.needChest = R.int(3) === 0; return p; };
    const add = (x, y, z, o, depth, isCastle) => {
      if (Math.abs(x - start.box.x0) > 112 || Math.abs(z - start.box.z0) > 112) { const f = make('end_filler', x, y, z, o, depth); if (f) { pieces.push(f); } return; }
      const list = isCastle ? castle : bridge;
      let p = depth + 1 <= 30 ? pickWeighted(R, list, start, depth + 1, x, y, z, o, make) : null;
      if (!p) p = make('end_filler', x, y, z, o, depth + 1);
      if (p) { pieces.push(p); pending.push(p); }
    };
    const fwd = (p, ox, oy, isC) => { const b = p.box, o = p.o; if (o === SF.N) add(b.x0 + ox, b.y0 + oy, b.z0 - 1, o, p.depth, isC); else if (o === SF.S) add(b.x0 + ox, b.y0 + oy, b.z1 + 1, o, p.depth, isC); else if (o === SF.W) add(b.x0 - 1, b.y0 + oy, b.z0 + ox, o, p.depth, isC); else add(b.x1 + 1, b.y0 + oy, b.z0 + ox, o, p.depth, isC); };
    const left = (p, oy, oxz, isC) => { const b = p.box, o = p.o; if (o === SF.N || o === SF.S) add(b.x0 - 1, b.y0 + oy, b.z0 + oxz, SF.W, p.depth, isC); else add(b.x0 + oxz, b.y0 + oy, b.z0 - 1, SF.N, p.depth, isC); };
    const right = (p, oy, oxz, isC) => { const b = p.box, o = p.o; if (o === SF.N || o === SF.S) add(b.x1 + 1, b.y0 + oy, b.z0 + oxz, SF.E, p.depth, isC); else add(b.x0 + oxz, b.y0 + oy, b.z1 + 1, SF.S, p.depth, isC); };
    const children = (p) => {
      switch (p.t) {
        case 'bridge_crossing': fwd(p, 8, 3, false); left(p, 3, 8, false); right(p, 3, 8, false); break;
        case 'bridge_straight': fwd(p, 1, 3, false); break;
        case 'room_crossing': fwd(p, 2, 0, false); left(p, 0, 2, false); right(p, 0, 2, false); break;
        case 'stairs_room': right(p, 6, 2, false); break;
        case 'castle_entrance': fwd(p, 5, 3, true); break;
        case 'corr': fwd(p, 1, 0, true); break;
        case 'corr_crossing': fwd(p, 1, 0, true); left(p, 0, 1, true); right(p, 0, 1, true); break;
        case 'corr_right': right(p, 0, 1, true); break;
        case 'corr_left': left(p, 0, 1, true); break;
        case 'corr_stairs': fwd(p, 1, 0, true); break;
        case 'corr_balcony': { const i = (p.o === SF.W || p.o === SF.N) ? 5 : 1; if (R.int(8) > 0) left(p, 0, i, true); if (R.int(8) > 0) right(p, 0, i, true); break; }
        case 'stalk_room': fwd(p, 5, 3, true); fwd(p, 5, 11, true); break;
      }
    };
    children(start);
    while (pending.length) { const p = pending.splice(R.int(pending.length), 1)[0]; children(p); }
    // StructurePiecesBuilder.moveInsideHeights(48, 70)
    let y0 = Infinity, y1 = -Infinity; for (const p of pieces) { y0 = Math.min(y0, p.box.y0); y1 = Math.max(y1, p.box.y1); }
    const span = 70 - 48 + 1 - (y1 - y0 + 1); const ny = span > 1 ? 48 + R.int(span) : 48; const dy = ny - y0;
    for (const p of pieces) { p.box.y0 += dy; p.box.y1 += dy; }
    let bb = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const p of pieces) { bb.x0 = Math.min(bb.x0, p.box.x0); bb.z0 = Math.min(bb.z0, p.box.z0); bb.x1 = Math.max(bb.x1, p.box.x1); bb.z1 = Math.max(bb.z1, p.box.z1); bb.y0 = Math.min(bb.y0, p.box.y0); bb.y1 = Math.max(bb.y1, p.box.y1); }
    const L = { pieces, bb }; C.set(key, L); return L;
  },
  near(g, x0, z0, x1, z1) {
    const out = []; const cx0 = Math.floor((x0 >> 4) - 9), cx1 = (x1 >> 4) + 9, cz0 = (z0 >> 4) - 9, cz1 = (z1 >> 4) + 9;
    for (let rx = Math.floor(cx0 / 27); rx <= Math.floor(cx1 / 27); rx++) for (let rz = Math.floor(cz0 / 27); rz <= Math.floor(cz1 / 27); rz++) {
      const s = this.startIn(g, rx, rz); if (!s) continue;
      const L = this.layout(g, s[0], s[1]); if (L.bb.x1 < x0 || L.bb.x0 > x1 || L.bb.z1 < z0 || L.bb.z0 > z1) continue;
      out.push(L);
    }
    return out;
  },
  // is (x, y, z) inside a fortress piece? (the fortress spawn list applies there)
  pieceAt(g, x, y, z) { for (const L of this.near(g, x, z, x, z)) for (const p of L.pieces) { const b = p.box; if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) return p; } return null; },
  apply(g, cx, cz, r) {
    const x0 = cx * 16, z0 = cz * 16; const Ls = this.near(g, x0, z0, x0 + 15, z0 + 15); if (!Ls.length) return;
    const c = structCtx(r, cx, cz, 0); r.be = r.be || [];
    for (const L of Ls) for (const p of L.pieces) { const b = p.box; if (b.x1 < x0 - 1 || b.x0 > x0 + 16 || b.z1 < z0 - 1 || b.z0 > z0 + 16) continue; this.draw(p, c, r.be); }
  },
  draw(p, c, be) {
    const NB = BID.nether_bricks, A = 0, F = BID.nether_brick_fence, LAVA = BID.lava;
    const B = (x0, y0, z0, x1, y1, z1, v) => p.fill(c, x0, y0, z0, x1, y1, z1, v);
    const down = (xs, zs) => { for (const x of xs) for (const z of zs) p.colDown(c, NB, x, -1, z); };
    const R = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
    switch (p.t) {
      case 'bridge_straight':
        B(0, 3, 0, 4, 4, 18, NB); B(1, 5, 0, 3, 7, 18, A); B(0, 5, 0, 0, 5, 18, NB); B(4, 5, 0, 4, 5, 18, NB);
        B(0, 2, 0, 4, 2, 5, NB); B(0, 2, 13, 4, 2, 18, NB); B(0, 0, 0, 4, 1, 3, NB); B(0, 0, 15, 4, 1, 18, NB);
        down(R(0, 4), [0, 1, 2, 16, 17, 18]);
        B(0, 1, 1, 0, 4, 1, F); B(0, 3, 4, 0, 4, 4, F); B(0, 3, 14, 0, 4, 14, F); B(0, 1, 17, 0, 4, 17, F);
        B(4, 1, 1, 4, 4, 1, F); B(4, 3, 4, 4, 4, 4, F); B(4, 3, 14, 4, 4, 14, F); B(4, 1, 17, 4, 4, 17, F);
        break;
      case 'end_filler': {
        const r = RNG(p.seed >>> 0);
        for (let i = 0; i <= 4; i++) for (let j = 3; j <= 4; j++) B(i, j, 0, i, j, r.int(8), NB);
        B(0, 5, 0, 0, 5, r.int(8), NB); B(4, 5, 0, 4, 5, r.int(8), NB);
        for (let i = 0; i <= 4; i++) B(i, 2, 0, i, 2, r.int(5), NB);
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 1; j++) B(i, j, 0, i, j, r.int(3), NB);
        break;
      }
      case 'bridge_crossing':
        B(7, 3, 0, 11, 4, 18, NB); B(0, 3, 7, 18, 4, 11, NB); B(8, 5, 0, 10, 7, 18, A); B(0, 5, 8, 18, 7, 10, A);
        B(7, 5, 0, 7, 5, 7, NB); B(7, 5, 11, 7, 5, 18, NB); B(11, 5, 0, 11, 5, 7, NB); B(11, 5, 11, 11, 5, 18, NB);
        B(0, 5, 7, 7, 5, 7, NB); B(11, 5, 7, 18, 5, 7, NB); B(0, 5, 11, 7, 5, 11, NB); B(11, 5, 11, 18, 5, 11, NB);
        B(7, 2, 0, 11, 2, 5, NB); B(7, 2, 13, 11, 2, 18, NB); B(7, 0, 0, 11, 1, 3, NB); B(7, 0, 15, 11, 1, 18, NB);
        down(R(7, 11), [0, 1, 2, 16, 17, 18]);
        B(0, 2, 7, 5, 2, 11, NB); B(13, 2, 7, 18, 2, 11, NB); B(0, 0, 7, 3, 1, 11, NB); B(15, 0, 7, 18, 1, 11, NB);
        down([0, 1, 2, 16, 17, 18], R(7, 11));
        break;
      case 'room_crossing':
        B(0, 0, 0, 6, 1, 6, NB); B(0, 2, 0, 6, 7, 6, A);
        B(0, 2, 0, 1, 6, 0, NB); B(0, 2, 6, 1, 6, 6, NB); B(5, 2, 0, 6, 6, 0, NB); B(5, 2, 6, 6, 6, 6, NB);
        B(0, 2, 0, 0, 6, 1, NB); B(0, 2, 5, 0, 6, 6, NB); B(6, 2, 0, 6, 6, 1, NB); B(6, 2, 5, 6, 6, 6, NB);
        B(2, 6, 0, 4, 6, 0, NB); B(2, 5, 0, 4, 5, 0, F); B(2, 6, 6, 4, 6, 6, NB); B(2, 5, 6, 4, 5, 6, F);
        B(0, 6, 2, 0, 6, 4, NB); B(0, 5, 2, 0, 5, 4, F); B(6, 6, 2, 6, 6, 4, NB); B(6, 5, 2, 6, 5, 4, F);
        down(R(0, 6), R(0, 6));
        break;
      case 'stairs_room':
        B(0, 0, 0, 6, 1, 6, NB); B(0, 2, 0, 6, 10, 6, A);
        B(0, 2, 0, 1, 8, 0, NB); B(5, 2, 0, 6, 8, 0, NB); B(0, 2, 1, 0, 8, 6, NB); B(6, 2, 1, 6, 8, 6, NB); B(1, 2, 6, 5, 8, 6, NB);
        B(0, 3, 2, 0, 5, 4, F); B(6, 3, 2, 6, 5, 2, F); B(6, 3, 4, 6, 5, 4, F);
        p.put(c, NB, 5, 2, 5); B(4, 2, 5, 4, 3, 5, NB); B(3, 2, 5, 3, 4, 5, NB); B(2, 2, 5, 2, 5, 5, NB); B(1, 2, 5, 1, 6, 5, NB);
        B(1, 7, 1, 5, 7, 4, NB); B(6, 8, 2, 6, 8, 4, A); B(2, 6, 0, 4, 8, 0, NB); B(2, 5, 0, 4, 5, 0, F);
        down(R(0, 6), R(0, 6));
        break;
      case 'monster_throne':
        B(0, 2, 0, 6, 7, 7, A); B(1, 0, 0, 5, 1, 7, NB); B(1, 2, 1, 5, 2, 7, NB); B(1, 3, 2, 5, 3, 7, NB); B(1, 4, 3, 5, 4, 7, NB);
        B(1, 2, 0, 1, 4, 2, NB); B(5, 2, 0, 5, 4, 2, NB); B(1, 5, 2, 1, 5, 3, NB); B(5, 5, 2, 5, 5, 3, NB);
        B(0, 5, 3, 0, 5, 8, NB); B(6, 5, 3, 6, 5, 8, NB); B(1, 5, 8, 5, 5, 8, NB);
        p.put(c, F, 1, 6, 3); p.put(c, F, 5, 6, 3); B(0, 6, 3, 0, 6, 8, F); B(6, 6, 3, 6, 6, 8, F); B(1, 6, 8, 5, 7, 8, F); B(2, 8, 8, 4, 8, 8, F);
        p.spawner(c, 3, 5, 5, 'blaze', be);
        down(R(0, 6), R(0, 6));
        break;
      case 'castle_entrance': case 'stalk_room': {
        B(0, 3, 0, 12, 4, 12, NB); B(0, 5, 0, 12, 13, 12, A);
        B(0, 5, 0, 1, 12, 12, NB); B(11, 5, 0, 12, 12, 12, NB); B(2, 5, 11, 4, 12, 12, NB); B(8, 5, 11, 10, 12, 12, NB); B(5, 9, 11, 7, 12, 12, NB);
        B(2, 5, 0, 4, 12, 1, NB); B(8, 5, 0, 10, 12, 1, NB); B(5, 9, 0, 7, 12, 1, NB); B(2, 11, 2, 10, 12, 10, NB);
        if (p.t === 'castle_entrance') B(5, 8, 0, 7, 8, 0, F);
        for (let i = 1; i <= 11; i += 2) {
          B(i, 10, 0, i, 11, 0, F); B(i, 10, 12, i, 11, 12, F); B(0, 10, i, 0, 11, i, F); B(12, 10, i, 12, 11, i, F);
          p.put(c, NB, i, 13, 0); p.put(c, NB, i, 13, 12); p.put(c, NB, 0, 13, i); p.put(c, NB, 12, 13, i);
          if (i !== 11) { p.put(c, F, i + 1, 13, 0); p.put(c, F, i + 1, 13, 12); p.put(c, F, 0, 13, i + 1); p.put(c, F, 12, 13, i + 1); }
        }
        p.put(c, F, 0, 13, 0); p.put(c, F, 0, 13, 12); p.put(c, F, 12, 13, 12); p.put(c, F, 12, 13, 0);
        if (p.t === 'castle_entrance') {
          for (let j = 3; j <= 9; j += 2) { B(1, 7, j, 1, 8, j, F); B(11, 7, j, 11, 8, j, F); }
          B(4, 2, 0, 8, 2, 12, NB); B(0, 2, 4, 12, 2, 8, NB); B(4, 0, 0, 8, 1, 3, NB); B(4, 0, 9, 8, 1, 12, NB); B(0, 0, 4, 3, 1, 8, NB); B(9, 0, 4, 12, 1, 8, NB);
          down(R(4, 8), [0, 1, 2, 10, 11, 12]); down([0, 1, 2, 10, 11, 12], R(4, 8));
          B(5, 5, 5, 7, 5, 7, NB); B(6, 1, 6, 6, 4, 6, A); p.put(c, NB, 6, 0, 6); p.put(c, LAVA, 6, 5, 6);
        } else {
          // CastleStalkRoom: stairs up to the far door and two soul sand beds of nether wart
          const st = (f) => mkb(BID.nether_brick_stairs, p.f(f));
          for (let j = 1; j <= 11; j += 2) { B(1, 7, j, 1, 8, j, F); B(11, 7, j, 11, 8, j, F); }
          for (let k = 0; k <= 6; k++) { const z = k + 4; for (let x = 5; x <= 7; x++) p.put(c, st(SF.N), x, 5 + k, z); if (z >= 5 && z <= 8) B(5, 5, z, 7, 5 + k - 1, z, NB); if (z >= 10) for (let y = 5; y <= 5 + k; y++) B(5, y, z, 7, y, z, NB); }
          B(4, 5, 2, 8, 5, 2, NB); B(4, 12, 2, 8, 12, 2, NB);
          B(5, 9, 9, 7, 9, 10, NB);
          B(3, 4, 4, 4, 4, 8, BID.soul_sand); B(8, 4, 4, 9, 4, 8, BID.soul_sand);
          for (let x of [3, 4, 8, 9]) for (let z = 4; z <= 8; z++) { const X = p.wx(x, z), Z = p.wz(x, z); if (c.inside(X, Z)) c.set(X, p.wy(5), Z, mkb(BID.nether_wart, Math.floor(c.rnd(X, 5, Z, 3) * 4))); }
          B(0, 0, 0, 12, 2, 12, NB);
          down(R(0, 12), R(0, 12));
        }
        break;
      }
      case 'corr': case 'corr_crossing': case 'corr_right': case 'corr_left':
        B(0, 0, 0, 4, 1, 4, NB); B(0, 2, 0, 4, 5, 4, A);
        if (p.t === 'corr') { B(0, 2, 0, 0, 5, 4, NB); B(4, 2, 0, 4, 5, 4, NB); B(0, 3, 1, 0, 4, 1, F); B(0, 3, 3, 0, 4, 3, F); B(4, 3, 1, 4, 4, 1, F); B(4, 3, 3, 4, 4, 3, F); }
        else if (p.t === 'corr_crossing') { B(0, 2, 0, 0, 5, 0, NB); B(4, 2, 0, 4, 5, 0, NB); B(0, 2, 4, 0, 5, 4, NB); B(4, 2, 4, 4, 5, 4, NB); }
        else if (p.t === 'corr_right') { B(0, 2, 0, 0, 5, 4, NB); B(0, 3, 1, 0, 4, 1, F); B(0, 3, 3, 0, 4, 3, F); B(4, 2, 0, 4, 5, 0, NB); B(1, 2, 4, 4, 5, 4, NB); B(1, 3, 4, 1, 4, 4, F); B(3, 3, 4, 3, 4, 4, F); if (p.needChest) p.chest(c, 1, 2, 3, 'nether_bridge', be); }
        else { B(4, 2, 0, 4, 5, 4, NB); B(4, 3, 1, 4, 4, 1, F); B(4, 3, 3, 4, 4, 3, F); B(0, 2, 0, 0, 5, 0, NB); B(0, 2, 4, 3, 5, 4, NB); B(1, 3, 4, 1, 4, 4, F); B(3, 3, 4, 3, 4, 4, F); if (p.needChest) p.chest(c, 3, 2, 3, 'nether_bridge', be); }
        B(0, 6, 0, 4, 6, 4, NB);
        down(R(0, 4), R(0, 4));
        break;
      case 'corr_stairs': {
        const st = mkb(BID.nether_brick_stairs, p.f(SF.S));
        for (let i = 0; i <= 9; i++) {
          const j = Math.max(1, 7 - i), k = Math.min(Math.max(j + 5, 14 - i), 13);
          B(0, 0, i, 4, j, i, NB); B(1, j + 1, i, 3, k - 1, i, A);
          if (i <= 6) { p.put(c, st, 1, j + 1, i); p.put(c, st, 2, j + 1, i); p.put(c, st, 3, j + 1, i); }
          B(0, k, i, 4, k, i, NB); B(0, j + 1, i, 0, k - 1, i, NB); B(4, j + 1, i, 4, k - 1, i, NB);
          if ((i & 1) === 0) { B(0, j + 2, i, 0, j + 3, i, F); B(4, j + 2, i, 4, j + 3, i, F); }
          for (let x = 0; x <= 4; x++) p.colDown(c, NB, x, -1, i);
        }
        break;
      }
      case 'corr_balcony':
        B(0, 0, 0, 8, 1, 8, NB); B(0, 2, 0, 8, 5, 8, A); B(0, 6, 0, 8, 6, 5, NB);
        B(0, 2, 0, 2, 5, 0, NB); B(6, 2, 0, 8, 5, 0, NB); B(1, 3, 0, 1, 4, 0, F); B(7, 3, 0, 7, 4, 0, F);
        B(0, 2, 4, 8, 2, 8, NB); B(1, 1, 4, 2, 2, 4, A); B(6, 1, 4, 7, 2, 4, A);
        B(1, 3, 8, 7, 3, 8, F); p.put(c, F, 0, 3, 8); p.put(c, F, 8, 3, 8); B(0, 3, 6, 0, 3, 7, F); B(8, 3, 6, 8, 3, 7, F);
        B(0, 3, 4, 0, 5, 5, NB); B(8, 3, 4, 8, 5, 5, NB); B(1, 3, 5, 2, 5, 5, NB); B(6, 3, 5, 7, 5, 5, NB); B(1, 4, 5, 1, 5, 5, F); B(7, 4, 5, 7, 5, 5, F);
        down(R(0, 8), R(0, 5));
        break;
    }
  },
};

// ======================= Strongholds =======================
const Stronghold = {
  // ConcentricRingsStructurePlacement(distance 32, spread 3, count 128)
  starts(g) {
    if (g._sh) return g._sh;
    const r = RNG(hash32(g.s >>> 0, 0x5354524e, 0, 0)); const out = [];
    let d0 = r() * Math.PI * 2, l = 0, i1 = 0, k = 3; const dist = 32, count = 128;
    for (let j1 = 0; j1 < count; j1++) {
      const d1 = 4 * dist + dist * i1 * 6 + (r() - 0.5) * dist * 2.5;
      out.push([Math.round(Math.cos(d0) * d1), Math.round(Math.sin(d0) * d1)]);
      d0 += Math.PI * 2 / k; l++;
      if (l === k) { i1++; l = 0; k += Math.floor(2 * k / (i1 + 1)); k = Math.min(k, count - j1 - 1); d0 += r() * Math.PI * 2; }
    }
    return (g._sh = out);
  },
  nearest(g, x, z) { let best = null, bd = Infinity; for (const [cx, cz] of this.starts(g)) { const d = (cx * 16 + 8 - x) ** 2 + (cz * 16 + 8 - z) ** 2; if (d < bd) { bd = d; best = [cx * 16 + 8, cz * 16 + 8]; } } return best; },
  layout(g, cx, cz) {
    const key = 'S' + cx + ',' + cz; const C = g._struct || (g._struct = new Map()); if (C.has(key)) return C.get(key);
    let L = null;
    for (let attempt = 0; attempt < 30 && !L; attempt++) L = this.tryLayout(g, cx, cz, attempt);
    C.set(key, L); return L;
  },
  tryLayout(g, cx, cz, attempt) {
    const R = RNG(hash32(g.s >>> 0, cx, cz, 0x53480000 + attempt));
    const W = [['straight', 40, 0], ['prison', 5, 5], ['left', 20, 0], ['right', 20, 0], ['room', 10, 6], ['straight_stairs', 5, 5], ['stairs', 5, 5], ['five', 5, 4], ['chest', 5, 4], ['library', 10, 2, 5], ['portal', 20, 1, 6]].map(([t, w, max, minD]) => ({ t, w, max, minD: minD || 0, n: 0, row: false }));
    const pieces = []; const pending = []; const o0 = R.int(4);
    const sx = cx * 16 + 2, sz = cz * 16 + 2;
    const doorT = () => { const i = R.int(5); return i === 2 ? 'wood' : i === 3 ? 'grates' : i === 4 ? 'iron' : 'opening'; };
    const start = new SPiece('stairs', 0, orientBox(sx, 64, sz, 0, 0, 0, 5, 11, 5, o0), o0); start.door = 'opening'; start.source = true; start.prev = null; pieces.push(start);
    let portal = null; let imposed = null;
    const coll = (b) => pieces.find(p => boxHit(p.box, b));
    const DIMS = { straight: [-1, -1, 0, 5, 5, 7], prison: [-1, -1, 0, 9, 5, 11], left: [-1, -1, 0, 5, 5, 5], right: [-1, -1, 0, 5, 5, 5], room: [-4, -1, 0, 11, 7, 11], straight_stairs: [-1, -7, 0, 5, 11, 8], stairs: [-1, -7, 0, 5, 11, 5], five: [-4, -3, 0, 10, 9, 11], chest: [-1, -1, 0, 5, 5, 7], library: [-4, -1, 0, 14, 11, 15], portal: [-4, -1, 0, 11, 8, 16] };
    const make = (t, x, y, z, o, depth) => {
      const d = DIMS[t]; let b = orientBox(x, y, z, d[0], d[1], d[2], d[3], d[4], d[5], o);
      if (b.y0 <= 10 || coll(b)) { if (t !== 'library') return null; b = orientBox(x, y, z, -4, -1, 0, 14, 6, 15, o); if (b.y0 <= 10 || coll(b)) return null; }
      const p = new SPiece(t, depth, b, o); p.door = doorT(); p.seed = R.int(2147483647);
      if (t === 'straight') { p.leftC = R.int(2) === 0; p.rightC = R.int(2) === 0; }
      if (t === 'room') p.kind = R.int(5);
      if (t === 'five') { p.ll = R() < 0.5; p.lh = R() < 0.5; p.rl = R() < 0.5; p.rh = R.int(3) > 0; }
      if (t === 'library') p.tall = b.y1 - b.y0 + 1 > 6;
      return p;
    };
    const filler = (x, y, z, o) => {
      let b = orientBox(x, y, z, -1, -1, 0, 5, 5, 4, o); const sp = coll(b); if (!sp) return null;
      if (sp.box.y0 === b.y0) for (let j = 2; j >= 1; j--) { b = orientBox(x, y, z, -1, -1, 0, 5, 5, j, o); if (!boxHit(sp.box, b)) return orientBox(x, y, z, -1, -1, 0, 5, 5, j + 1, o); }
      return null;
    };
    const add = (x, y, z, o, depth) => {
      if (depth > 50) return;
      if (Math.abs(x - start.box.x0) > 112 || Math.abs(z - start.box.z0) > 112) return;
      let p = null;
      if (imposed) { p = make(imposed, x, y, z, o, depth + 1); imposed = null; }
      if (!p) { if (!W.some(w => !w.max || w.n < w.max)) return; p = pickWeighted(R, W, start, depth + 1, x, y, z, o, make, (w, dd) => dd >= w.minD && (w.t !== 'portal' || dd > 5) && (w.t !== 'library' || dd > 4)); }
      if (!p) { const b = filler(x, y, z, o); if (b && b.y0 > 1) { p = new SPiece('filler', depth + 1, b, o); } }
      if (p) { pieces.push(p); pending.push(p); if (p.t === 'portal') portal = p; }
    };
    const fwd = (p, ox, oy) => { const b = p.box, o = p.o; if (o === SF.N) add(b.x0 + ox, b.y0 + oy, b.z0 - 1, o, p.depth); else if (o === SF.S) add(b.x0 + ox, b.y0 + oy, b.z1 + 1, o, p.depth); else if (o === SF.W) add(b.x0 - 1, b.y0 + oy, b.z0 + ox, o, p.depth); else add(b.x1 + 1, b.y0 + oy, b.z0 + ox, o, p.depth); };
    const left = (p, oy, oxz) => { const b = p.box, o = p.o; if (o === SF.N || o === SF.S) add(b.x0 - 1, b.y0 + oy, b.z0 + oxz, SF.W, p.depth); else add(b.x0 + oxz, b.y0 + oy, b.z0 - 1, SF.N, p.depth); };
    const right = (p, oy, oxz) => { const b = p.box, o = p.o; if (o === SF.N || o === SF.S) add(b.x1 + 1, b.y0 + oy, b.z0 + oxz, SF.E, p.depth); else add(b.x0 + oxz, b.y0 + oy, b.z1 + 1, SF.S, p.depth); };
    const children = (p) => {
      switch (p.t) {
        case 'stairs': if (p.source) imposed = 'five'; fwd(p, 1, 1); break;
        case 'straight': fwd(p, 1, 1); if (p.leftC) left(p, 1, 2); if (p.rightC) right(p, 1, 2); break;
        case 'chest': case 'straight_stairs': case 'prison': fwd(p, 1, 1); break;
        case 'left': if (p.o !== SF.N && p.o !== SF.E) right(p, 1, 1); else left(p, 1, 1); break;
        case 'right': if (p.o !== SF.N && p.o !== SF.E) left(p, 1, 1); else right(p, 1, 1); break;
        case 'room': fwd(p, 4, 1); left(p, 1, 4); right(p, 1, 4); break;
        case 'five': { let i = 3, j = 5; if (p.o === SF.W || p.o === SF.N) { i = 8 - i; j = 8 - j; } fwd(p, 5, 1); if (p.ll) left(p, i, 1); if (p.lh) left(p, j, 7); if (p.rl) right(p, i, 1); if (p.rh) right(p, j, 7); break; }
      }
    };
    children(start);
    while (pending.length) { const p = pending.splice(R.int(pending.length), 1)[0]; children(p); }
    if (!portal) return null;
    // StructurePiecesBuilder.moveBelowSeaLevel(63, -64, random, 10)
    let y0 = Infinity, y1 = -Infinity; for (const p of pieces) { y0 = Math.min(y0, p.box.y0); y1 = Math.max(y1, p.box.y1); }
    const i = SEA_LEVEL - 10; let j = (y1 - y0 + 1) + WORLD_MIN_Y + 1; if (j < i) j += R.int(i - j); const dy = j - y1;
    for (const p of pieces) { p.box.y0 += dy; p.box.y1 += dy; }
    const bb = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    for (const p of pieces) { bb.x0 = Math.min(bb.x0, p.box.x0); bb.z0 = Math.min(bb.z0, p.box.z0); bb.x1 = Math.max(bb.x1, p.box.x1); bb.z1 = Math.max(bb.z1, p.box.z1); }
    // the 12 frames: each has an eye with a 10% chance (all 12 lights the portal)
    const er = RNG(portal.seed >>> 0); portal.eyes = []; for (let k = 0; k < 12; k++) portal.eyes.push(er() > 0.9);
    return { pieces, bb, portal, start };
  },
  near(g, x0, z0, x1, z1) {
    const out = [];
    for (const [cx, cz] of this.starts(g)) {
      const bx = cx * 16, bz = cz * 16; if (bx + 140 < x0 || bx - 130 > x1 || bz + 140 < z0 || bz - 130 > z1) continue;
      const L = this.layout(g, cx, cz); if (!L || L.bb.x1 < x0 || L.bb.x0 > x1 || L.bb.z1 < z0 || L.bb.z0 > z1) continue;
      out.push(L);
    }
    return out;
  },
  apply(g, cx, cz, r) {
    const x0 = cx * 16, z0 = cz * 16; const Ls = this.near(g, x0, z0, x0 + 15, z0 + 15); if (!Ls.length) return;
    const c = structCtx(r, cx, cz, WORLD_MIN_Y); r.be = r.be || [];
    for (const L of Ls) for (const p of L.pieces) { const b = p.box; if (b.x1 < x0 || b.x0 > x0 + 15 || b.z1 < z0 || b.z0 > z0 + 15) continue; this.draw(p, c, r.be); }
  },
  // StrongholdPieces.SmoothStoneSelector: walls are 20% cracked, 30% mossy, 5% infested, else stone bricks; inside is air
  sel(c) { return (edge, x, y, z) => { if (!edge) return 0; const f = c.rnd(x, y, z, 11); return f < 0.2 ? BID.cracked_stone_bricks : f < 0.5 ? BID.mossy_stone_bricks : f < 0.55 ? BID.infested_stone_bricks : BID.stone_bricks; }; },
  door(p, c, type, x, y, z) {
    const SB = BID.stone_bricks;
    if (type === 'opening') { p.fill(c, x, y, z, x + 2, y + 2, z, 0); return; }
    if (type === 'grates') { p.put(c, 0, x + 1, y, z); p.put(c, 0, x + 1, y + 1, z); for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0]]) p.put(c, BID.iron_bars, x + a, y + b, z); return; }
    for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0]]) p.put(c, SB, x + a, y + b, z);
    const df = p.f(SF.N); // DoorBlock facing north in local space
    if (type === 'wood') { p.put(c, mkb(BID.oak_door, df), x + 1, y, z); p.put(c, mkb(BID.oak_door, df | 8), x + 1, y + 1, z); }
    else { p.put(c, mkb(BID.iron_door, df), x + 1, y, z); p.put(c, mkb(BID.iron_door, df | 8), x + 1, y + 1, z); p.put(c, mkb(BID.stone_button, p.f(SF.N)), x + 2, y + 1, z + 1); p.put(c, mkb(BID.stone_button, p.f(SF.S)), x + 2, y + 1, z - 1); }
  },
  draw(p, c, be) {
    const S = this.sel(c); const A = 0, SB = BID.stone_bricks, SLAB = BID.smooth_stone_slab;
    const box = (x0, y0, z0, x1, y1, z1, v) => p.fill(c, x0, y0, z0, x1, y1, z1, v);
    const wt = (facing) => mkb(BID.torch, OPP[p.f(facing)] + 1); // a wall torch facing that way hangs on the opposite block
    switch (p.t) {
      case 'stairs':
        p.fillSel(c, 0, 0, 0, 4, 10, 4, true, S); this.door(p, c, p.door, 1, 7, 0); this.door(p, c, 'opening', 1, 1, 4);
        for (const [v, x, y, z] of [[SB, 2, 6, 1], [SB, 1, 5, 1], [SLAB, 1, 6, 1], [SB, 1, 5, 2], [SB, 1, 4, 3], [SLAB, 1, 5, 3], [SB, 2, 4, 3], [SB, 3, 3, 3], [SLAB, 3, 4, 3], [SB, 3, 3, 2], [SB, 3, 2, 1], [SLAB, 3, 3, 1], [SB, 2, 2, 1], [SB, 1, 1, 1], [SLAB, 1, 2, 1], [SB, 1, 1, 2], [SLAB, 1, 1, 3]]) p.put(c, v, x, y, z);
        break;
      case 'straight':
        p.fillSel(c, 0, 0, 0, 4, 4, 6, true, S); this.door(p, c, p.door, 1, 1, 0); this.door(p, c, 'opening', 1, 1, 6);
        p.maybe(c, 0.1, 1, 2, 1, wt(SF.E)); p.maybe(c, 0.1, 3, 2, 1, wt(SF.W)); p.maybe(c, 0.1, 1, 2, 5, wt(SF.E)); p.maybe(c, 0.1, 3, 2, 5, wt(SF.W));
        if (p.leftC) box(0, 1, 2, 0, 3, 4, A); if (p.rightC) box(4, 1, 2, 4, 3, 4, A);
        break;
      case 'chest':
        p.fillSel(c, 0, 0, 0, 4, 4, 6, true, S); this.door(p, c, p.door, 1, 1, 0); this.door(p, c, 'opening', 1, 1, 6);
        box(3, 1, 2, 3, 1, 4, SB); p.put(c, SLAB, 3, 1, 1); p.put(c, SLAB, 3, 1, 5); p.put(c, SLAB, 3, 2, 2); p.put(c, SLAB, 3, 2, 4);
        for (let i = 2; i <= 4; i++) p.put(c, SLAB, 2, 1, i);
        p.chest(c, 3, 2, 3, 'stronghold_corridor', be);
        break;
      case 'straight_stairs': {
        p.fillSel(c, 0, 0, 0, 4, 10, 7, true, S); this.door(p, c, p.door, 1, 7, 0); this.door(p, c, 'opening', 1, 1, 7);
        const st = mkb(BID.cobblestone_stairs, p.f(SF.S));
        for (let i = 0; i < 6; i++) { for (let x = 1; x <= 3; x++) p.put(c, st, x, 6 - i, 1 + i); if (i < 5) for (let x = 1; x <= 3; x++) p.put(c, SB, x, 5 - i, 1 + i); }
        break;
      }
      case 'left': case 'right': {
        p.fillSel(c, 0, 0, 0, 4, 4, 4, true, S); this.door(p, c, p.door, 1, 1, 0);
        const flip = p.o !== SF.N && p.o !== SF.E; const openRight = (p.t === 'left') === flip;
        if (openRight) box(4, 1, 1, 4, 3, 3, A); else box(0, 1, 1, 0, 3, 3, A);
        break;
      }
      case 'prison':
        p.fillSel(c, 0, 0, 0, 8, 4, 10, true, S); this.door(p, c, p.door, 1, 1, 0); box(1, 1, 10, 3, 3, 10, A);
        p.fillSel(c, 4, 1, 1, 4, 3, 1, false, S); p.fillSel(c, 4, 1, 3, 4, 3, 3, false, S); p.fillSel(c, 4, 1, 7, 4, 3, 7, false, S); p.fillSel(c, 4, 1, 9, 4, 3, 9, false, S);
        for (let i = 1; i <= 3; i++) { for (const z of [4, 5, 6]) p.put(c, BID.iron_bars, 4, i, z); for (const x of [5, 6, 7]) p.put(c, BID.iron_bars, x, i, 5); }
        p.put(c, BID.iron_bars, 4, 3, 2); p.put(c, BID.iron_bars, 4, 3, 8);
        { const df = p.f(SF.W); p.put(c, mkb(BID.iron_door, df), 4, 1, 2); p.put(c, mkb(BID.iron_door, df | 8), 4, 2, 2); p.put(c, mkb(BID.iron_door, df), 4, 1, 8); p.put(c, mkb(BID.iron_door, df | 8), 4, 2, 8); }
        break;
      case 'room': {
        p.fillSel(c, 0, 0, 0, 10, 6, 10, true, S); this.door(p, c, p.door, 4, 1, 0);
        box(4, 1, 10, 6, 3, 10, A); box(0, 1, 4, 0, 3, 6, A); box(10, 1, 4, 10, 3, 6, A);
        if (p.kind === 0) {
          for (let y = 1; y <= 3; y++) p.put(c, SB, 5, y, 5);
          p.put(c, wt(SF.W), 4, 3, 5); p.put(c, wt(SF.E), 6, 3, 5); p.put(c, wt(SF.S), 5, 3, 4); p.put(c, wt(SF.N), 5, 3, 6);
          for (const [x, z] of [[4, 4], [4, 5], [4, 6], [6, 4], [6, 5], [6, 6], [5, 4], [5, 6]]) p.put(c, SLAB, x, 1, z);
        } else if (p.kind === 1) {
          for (let i = 0; i < 5; i++) { p.put(c, SB, 3, 1, 3 + i); p.put(c, SB, 7, 1, 3 + i); p.put(c, SB, 3 + i, 1, 3); p.put(c, SB, 3 + i, 1, 7); }
          for (let y = 1; y <= 3; y++) p.put(c, SB, 5, y, 5); p.put(c, BID.water, 5, 4, 5);
        } else if (p.kind === 2) {
          const CB = BID.cobblestone;
          for (let j = 1; j <= 9; j++) { p.put(c, CB, 1, 3, j); p.put(c, CB, 9, 3, j); p.put(c, CB, j, 3, 1); p.put(c, CB, j, 3, 9); }
          for (const [x, y, z] of [[5, 1, 4], [5, 1, 6], [5, 3, 4], [5, 3, 6], [4, 1, 5], [6, 1, 5], [4, 3, 5], [6, 3, 5]]) p.put(c, CB, x, y, z);
          for (let k = 1; k <= 3; k++) { p.put(c, CB, 4, k, 4); p.put(c, CB, 6, k, 4); p.put(c, CB, 4, k, 6); p.put(c, CB, 6, k, 6); }
          p.put(c, BID.torch, 5, 3, 5);
          for (let l = 2; l <= 8; l++) { p.put(c, BID.oak_planks, 2, 3, l); p.put(c, BID.oak_planks, 3, 3, l); if (l <= 3 || l >= 7) for (const x of [4, 5, 6]) p.put(c, BID.oak_planks, x, 3, l); p.put(c, BID.oak_planks, 7, 3, l); p.put(c, BID.oak_planks, 8, 3, l); }
          const lad = mkb(BID.ladder, p.f(SF.W)); for (let y = 1; y <= 3; y++) p.put(c, lad, 9, y, 3);
          p.chest(c, 3, 4, 8, 'stronghold_crossing', be);
        }
        break;
      }
      case 'five': {
        p.fillSel(c, 0, 0, 0, 9, 8, 10, true, S); this.door(p, c, p.door, 4, 3, 0);
        if (p.ll) box(0, 3, 1, 0, 5, 3, A); if (p.rl) box(9, 3, 1, 9, 5, 3, A); if (p.lh) box(0, 5, 7, 0, 7, 9, A); if (p.rh) box(9, 5, 7, 9, 7, 9, A);
        box(5, 1, 10, 7, 3, 10, A);
        p.fillSel(c, 1, 2, 1, 8, 2, 6, false, S); p.fillSel(c, 4, 1, 5, 4, 4, 9, false, S); p.fillSel(c, 8, 1, 5, 8, 4, 9, false, S); p.fillSel(c, 1, 4, 7, 3, 4, 9, false, S); p.fillSel(c, 1, 3, 5, 3, 3, 6, false, S);
        box(1, 3, 4, 3, 3, 4, SLAB); box(1, 4, 6, 3, 4, 6, SLAB); p.fillSel(c, 5, 1, 7, 7, 1, 8, false, S); box(5, 1, 9, 7, 1, 9, SLAB); box(5, 2, 7, 7, 2, 7, SLAB);
        box(4, 5, 7, 4, 5, 9, SLAB); box(8, 5, 7, 8, 5, 9, SLAB); box(5, 5, 7, 7, 5, 9, mkb(SLAB, 2)); p.put(c, wt(SF.S), 6, 5, 6);
        break;
      }
      case 'library': {
        const h = p.tall ? 11 : 6; const PL = BID.oak_planks, BS = BID.bookshelf, FN = BID.oak_fence;
        p.fillSel(c, 0, 0, 0, 13, h - 1, 14, true, S); this.door(p, c, p.door, 4, 1, 0);
        for (let x = 2; x <= 11; x++) for (let y = 1; y <= 4; y++) for (let z = 1; z <= 13; z++) { const X = p.wx(x, z), Y = p.wy(y), Z = p.wz(x, z); if (c.inside(X, Z) && c.rnd(X, Y, Z, 13) < 0.07) c.set(X, Y, Z, BID.cobweb); }
        for (let l = 1; l <= 13; l++) {
          const v = (l - 1) % 4 === 0 ? PL : BS;
          box(1, 1, l, 1, 4, l, v); box(12, 1, l, 12, 4, l, v);
          if ((l - 1) % 4 === 0) { p.put(c, wt(SF.E), 2, 3, l); p.put(c, wt(SF.W), 11, 3, l); }
          if (p.tall) { box(1, 6, l, 1, 9, l, v); box(12, 6, l, 12, 9, l, v); }
        }
        for (let l = 3; l < 12; l += 2) { box(3, 1, l, 4, 3, l, BS); box(6, 1, l, 7, 3, l, BS); box(9, 1, l, 10, 3, l, BS); }
        if (p.tall) {
          box(1, 5, 1, 3, 5, 13, PL); box(10, 5, 1, 12, 5, 13, PL); box(4, 5, 1, 9, 5, 2, PL); box(4, 5, 12, 9, 5, 13, PL);
          p.put(c, PL, 9, 5, 11); p.put(c, PL, 8, 5, 11); p.put(c, PL, 9, 5, 10);
          box(3, 6, 3, 3, 6, 11, FN); box(10, 6, 3, 10, 6, 9, FN); box(4, 6, 2, 9, 6, 2, FN); box(4, 6, 12, 7, 6, 12, FN);
          p.put(c, FN, 3, 6, 2); p.put(c, FN, 3, 6, 12); p.put(c, FN, 10, 6, 2);
          for (let i = 0; i <= 2; i++) { p.put(c, FN, 8 + i, 6, 12 - i); if (i !== 2) p.put(c, FN, 8 + i, 6, 11 - i); }
          const lad = mkb(BID.ladder, p.f(SF.S)); for (let y = 1; y <= 7; y++) p.put(c, lad, 10, y, 13);
          for (const [x, y, z] of [[6, 9, 7], [7, 9, 7], [6, 8, 7], [7, 8, 7], [6, 7, 7], [7, 7, 7], [5, 7, 7], [8, 7, 7], [6, 7, 6], [6, 7, 8], [7, 7, 6], [7, 7, 8]]) p.put(c, FN, x, y, z);
          for (const [x, y, z] of [[5, 8, 7], [8, 8, 7], [6, 8, 6], [6, 8, 8], [7, 8, 6], [7, 8, 8]]) p.put(c, BID.torch, x, y, z);
        }
        p.chest(c, 3, 3, 5, 'stronghold_library', be);
        if (p.tall) { p.put(c, A, 12, 9, 1); p.chest(c, 12, 8, 1, 'stronghold_library', be); }
        break;
      }
      case 'filler': {
        const steps = (p.o === SF.N || p.o === SF.S) ? p.box.z1 - p.box.z0 + 1 : p.box.x1 - p.box.x0 + 1;
        for (let i = 0; i < steps; i++) { for (let x = 0; x <= 4; x++) { p.put(c, SB, x, 0, i); p.put(c, SB, x, 4, i); } for (let j = 1; j <= 3; j++) { p.put(c, SB, 0, j, i); p.put(c, 0, 1, j, i); p.put(c, 0, 2, j, i); p.put(c, 0, 3, j, i); p.put(c, SB, 4, j, i); } }
        break;
      }
      case 'portal': {
        p.fillSel(c, 0, 0, 0, 10, 7, 15, false, S); this.door(p, c, 'grates', 4, 1, 0);
        p.fillSel(c, 1, 6, 1, 1, 6, 14, false, S); p.fillSel(c, 9, 6, 1, 9, 6, 14, false, S); p.fillSel(c, 2, 6, 1, 8, 6, 2, false, S); p.fillSel(c, 2, 6, 14, 8, 6, 14, false, S);
        p.fillSel(c, 1, 1, 1, 2, 1, 4, false, S); p.fillSel(c, 8, 1, 1, 9, 1, 4, false, S);
        box(1, 1, 1, 1, 1, 3, BID.lava); box(9, 1, 1, 9, 1, 3, BID.lava);
        p.fillSel(c, 3, 1, 8, 7, 1, 12, false, S); box(4, 1, 9, 6, 1, 11, BID.lava);
        for (let j = 3; j < 14; j += 2) { box(0, 3, j, 0, 4, j, BID.iron_bars); box(10, 3, j, 10, 4, j, BID.iron_bars); }
        for (let k = 2; k < 9; k += 2) box(k, 3, 15, k, 4, 15, BID.iron_bars);
        const st = mkb(BID.stone_brick_stairs, p.f(SF.N));
        p.fillSel(c, 4, 1, 5, 6, 1, 7, false, S); p.fillSel(c, 4, 2, 6, 6, 2, 7, false, S); p.fillSel(c, 4, 3, 7, 6, 3, 7, false, S);
        for (let l = 4; l <= 6; l++) { p.put(c, st, l, 1, 4); p.put(c, st, l, 2, 5); p.put(c, st, l, 3, 6); }
        const E = p.eyes || []; const fr = (f, i) => mkb(BID.end_portal_frame, p.f(f) | (E[i] ? 4 : 0));
        p.put(c, fr(SF.N, 0), 4, 3, 8); p.put(c, fr(SF.N, 1), 5, 3, 8); p.put(c, fr(SF.N, 2), 6, 3, 8);
        p.put(c, fr(SF.S, 3), 4, 3, 12); p.put(c, fr(SF.S, 4), 5, 3, 12); p.put(c, fr(SF.S, 5), 6, 3, 12);
        p.put(c, fr(SF.E, 6), 3, 3, 9); p.put(c, fr(SF.E, 7), 3, 3, 10); p.put(c, fr(SF.E, 8), 3, 3, 11);
        p.put(c, fr(SF.W, 9), 7, 3, 9); p.put(c, fr(SF.W, 10), 7, 3, 10); p.put(c, fr(SF.W, 11), 7, 3, 11);
        if (E.length === 12 && E.every(Boolean)) box(4, 3, 9, 6, 3, 11, BID.end_portal);
        p.spawner(c, 5, 3, 6, 'silverfish', be);
        break;
      }
    }
  },
};

// ---- hook the generators ----
(function () {
  const gn = WorldGen.prototype.generateNether;
  WorldGen.prototype.generateNether = function (cx, cz) {
    const r = gn.call(this, cx, cz);
    if (this.structures && !this.flat) try { Fortress.apply(this, cx, cz, r); } catch (e) { console.warn('fortress', e); }
    return r;
  };
  for (const C of [WorldGen, WorldGen2]) {
    const gen = C.prototype.generate;
    C.prototype.generate = function (dim, cx, cz) {
      const r = gen.call(this, dim, cx, cz);
      if (dim === 0 && this.structures && !this.flat && (C === WorldGen2 || !(this instanceof WorldGen2))) try { Stronghold.apply(this, cx, cz, r); } catch (e) { console.warn('stronghold', e); }
      return r;
    };
  }
})();
