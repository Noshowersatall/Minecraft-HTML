// ===== Chunk section mesher: greedy meshing for full cubes (merges only faces with identical texture/tint/light/AO),
// per-block geometry for everything else. Vertex = 20 bytes:
// i16 x,y,z (1/16 block) | i16 u,v (1/16 tex) | u16 layer | u8 sky*16, block*16, ao, shade | u8 r,g,b,flags
const VSTRIDE = 20;
const B_CUBE = new Uint8Array(1024), B_TRANSL = new Uint8Array(1024), B_CULLSAME = new Uint8Array(1024), B_NCULL = new Uint8Array(1024), B_LEAF = new Uint8Array(1024), B_TINT = new Uint8Array(1024);
for (const b of BLOCKS) { B_CUBE[b.id] = b.model === 'cube' ? 1 : 0; B_TRANSL[b.id] = b.render === 'translucent' ? 1 : 0; B_CULLSAME[b.id] = b.cullSame ? 1 : 0; B_NCULL[b.id] = (b.slab || b.soulSand || b.id === BID.farmland) ? 1 : 0; B_LEAF[b.id] = b.leaves ? 1 : 0; B_TINT[b.id] = b.tint ? 1 : 0; }
const ZERO3 = [0, 0, 0];
class MeshBuf {
  constructor(cap = 4096, ps = 256) { this.alloc(cap); this.n = 0; this.ps = ps; }
  alloc(cap) {
    const old = this.ab; this.cap = cap; this.ab = new ArrayBuffer(cap * VSTRIDE);
    this.i16 = new Int16Array(this.ab); this.u16 = new Uint16Array(this.ab); this.u8 = new Uint8Array(this.ab);
    if (old) this.u8.set(new Uint8Array(old));
  }
  reset() { this.n = 0; }
  v(x, y, z, u, v, layer, sky, blk, ao, shade, r, g, b, f) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const o = this.n * 10, ob = this.n * 20;
    const ps = this.ps; this.i16[o] = Math.round(x * ps); this.i16[o + 1] = Math.round(y * ps); this.i16[o + 2] = Math.round(z * ps);
    this.i16[o + 3] = Math.round(u * 256); this.i16[o + 4] = Math.round(v * 256); this.u16[o + 5] = layer;
    this.u8[ob + 12] = sky; this.u8[ob + 13] = blk; this.u8[ob + 14] = ao; this.u8[ob + 15] = shade;
    this.u8[ob + 16] = r; this.u8[ob + 17] = g; this.u8[ob + 18] = b; this.u8[ob + 19] = f;
    this.n++;
  }
  slice() { return new Uint8Array(this.ab, 0, this.n * VSTRIDE).slice(); }
}
// Face templates: corners BL, BR, TR, TL; right & up vectors
const FACE = [
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], r: [-1, 0, 0], u: [0, 1, 0], shade: 204 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], r: [1, 0, 0], u: [0, 1, 0], shade: 204 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], r: [0, 0, 1], u: [0, 1, 0], shade: 153 },
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], r: [0, 0, -1], u: [0, 1, 0], shade: 153 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], r: [1, 0, 0], u: [0, 0, 1], shade: 128 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], r: [1, 0, 0], u: [0, 0, -1], shade: 255 },
];
const AO_CORNER = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // BL BR TR TL in (right, up)
const PADW = 18, PADA = 18 * 18;
const pidx = (x, y, z) => ((y + 1) * PADA) + ((z + 1) * PADW) + (x + 1);

const B_BER = new Uint8Array(4096); // blocks that also have a per-frame block-entity renderer
const Mesher = {
  P: new Uint16Array(18 * 18 * 18), L: new Uint8Array(18 * 18 * 18),
  solid: new MeshBuf(16384), trans: new MeshBuf(4096),
  maskKey: new Float64Array(256), maskTint: new Int32Array(256), maskAO: new Int32Array(256),
  fancyLeaves: true, smooth: true,
  tintCache: null,
  build(dimObj, chunk, sy) {
    const P = this.P, L = this.L;
    const fill = dimObj.fillPadded(chunk, sy, P, L);
    this.solid.reset(); this.trans.reset();
    if (!fill) { if (chunk.specials) chunk.specials[sy] = null; if (chunk.bers) chunk.bers[sy] = null; return null; }
    const cx = chunk.cx, cz = chunk.cz;
    const colors = dimObj.chunkColors(chunk);
    this.colors = colors;
    this.hasTransCube = false;
    { const sec = chunk.sections[sy]; for (let i = 0; i < 4096; i++) { const id = sec[i] & ID_MASK; if (B_TRANSL[id] && B_CUBE[id]) { this.hasTransCube = true; break; } } }
    this.vm = VM.enabled; this.ox = cx * 16; this.oy = WORLD_MIN_Y + sy * 16; this.oz = cz * 16;
    if (this.vm) { if (!this._memo) this._memo = new Uint8Array(4096); else this._memo.fill(0); VM.memo = this._memo; }
    this.greedy(sy);
    // per-block models
    const vm = this.vm, skip = VSKIP; const ET = BID.enchanting_table; let spec = null, ber = null;
    for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) { let pi = (y + 1) * PADA + (z + 1) * PADW + 1; for (let x = 0; x < 16; x++, pi++) {
      const v = P[pi]; const id = v & ID_MASK; if (!id) continue;
      if (id === ET) (spec || (spec = [])).push(this.ox + x, this.oy + y, this.oz + z);
      if (B_BER[id]) (ber || (ber = [])).push(this.ox + x, this.oy + y, this.oz + z);
      if (vm && !skip[id]) { this.vBlock(BLOCKS[id], v, x, y, z); continue; }
      if (B_CUBE[id]) continue;
      this.blockModel(BLOCKS[id], v, x, y, z, sy);
    } }
    // block-entity renderers that need a per-frame pass (enchanting table book)
    if (spec || (chunk.specials && chunk.specials[sy])) { if (!chunk.specials) chunk.specials = []; chunk.specials[sy] = spec; }
    if (ber || (chunk.bers && chunk.bers[sy])) { if (!chunk.bers) chunk.bers = []; chunk.bers[sy] = ber; }
    return { solid: this.solid.n ? this.solid.slice() : null, trans: this.trans.n ? this.trans.slice() : null, nSolid: this.solid.n, nTrans: this.trans.n };
  },
  tintFor(def, meta, x, z, face) {
    const t = def.tint; if (!t) return 0xFFFFFF;
    const c = this.colors;
    switch (t) {
      case 'grass_top': return face === 5 ? c[(z * 16 + x) * 3] : 0xFFFFFF;
      case 'grass': return c[(z * 16 + x) * 3];
      case 'foliage': return c[(z * 16 + x) * 3 + 1];
      case 'water': return c[(z * 16 + x) * 3 + 2];
      case 'birch': return 0x80A755;
      case 'spruce': return 0x619961;
    }
    return 0xFFFFFF;
  },
  faceLayer(def, v, face, x, y, z) {
    const meta = v >>> META_SHIFT;
    const tx = def.tex;
    let name;
    if (typeof tx === 'string') name = tx;
    else if (def.axisBlock) {
      const axis = meta & 3; // 0 y, 1 x, 2 z
      const endFace = axis === 0 ? (face >= 4) : axis === 1 ? (face === 2 || face === 3) : (face <= 1);
      name = endFace ? tx.end : tx.side;
    } else if (def.facingBlock && tx.front) {
      const f = meta & 3;
      if (face === 5) name = tx.top; else if (face === 4) name = tx.bottom || tx.top; else if (face === f) name = (meta & 4) && tx.front_on ? tx.front_on : tx.front; else name = tx.side;
    } else if (def.facing6) {
      const f = meta & 7; const vert = f >= 4;
      if (face === f) name = vert && tx.front_vertical ? tx.front_vertical : tx.front;
      else if (face === OPP[f]) name = tx.back ? ((meta & 8) && tx.back_on ? tx.back_on : tx.back) : (vert ? tx.top : tx.side);
      else if (vert) name = tx.back ? tx.side : tx.top;
      else name = face >= 4 ? tx.top : tx.side;
    } else if (def.id === BID.redstone_lamp) name = (meta & 1) ? tx.on : tx.all;
    else if (def.id === BID.farmland) name = face === 5 ? ((meta & 7) === 7 ? tx.top_moist : tx.top) : tx.side;
    else {
      if (face === 5) name = tx.top || tx.side; else if (face === 4) name = tx.bottom || tx.side;
      else name = tx[['north', 'south', 'west', 'east'][face]] || tx.side;
      if (def.id === BID.grass_block && face < 4) {
        const above = this.P[pidx(x, y + 1, z)] & ID_MASK;
        if (above === BID.snow || above === BID.snow_block) name = 'grass_block_snow';
      }
    }
    return TEX.index[name] !== undefined ? TEX.index[name] : 0;
  },
  culls(def, v, nv, face) {
    const nid = nv & ID_MASK;
    if (B_FULL[nid]) return true;
    if (def.cullSame && nid === def.id) return true;
    if (!this.fancyLeaves && def.leaves && BLOCKS[nid].leaves) return true;
    // slabs/stairs full faces
    const nd = BLOCKS[nid];
    if (nd.slab) { const m = nv >>> META_SHIFT; if (m === 2) return true; if (face === 5 && m === 0) return true; if (face === 4 && m === 1) return true; }
    if ((nd.id === BID.farmland || nd.id === BID.dirt_path) && face === 5) return false;
    if (nd.soulSand) return true;
    return false;
  },
  layerCache: null,
  layerOf(v, d) {
    let c = this.layerCache;
    if (!c) { c = this.layerCache = new Int16Array(65536 * 6).fill(-1); }
    const k = v * 6 + d; let l = c[k];
    if (l < 0) { l = c[k] = this.faceLayer(BLOCKS[v & ID_MASK], v, d, 0, 0, 0); }
    return l;
  },
  greedy(sy) {
    const P = this.P, L = this.L, smooth = this.smooth, fancy = this.fancyLeaves; const vm = this.vm;
    if (!this._get) { this._pick = []; this._get = (dx, dy, dz) => this.P[pidx(this._x + dx, this._y + dy, this._z + dz)]; }
    const keyA = this.maskKey, tintA = this.maskTint, aoA = this.maskAO;
    const sk = [0, 0, 0, 0], bk = [0, 0, 0, 0], ak = [0, 0, 0, 0];
    const GRASS = BID.grass_block, SNOW = BID.snow, SNOWB = BID.snow_block;
    for (let d = 0; d < 6; d++) {
      const F = FACE[d]; const n = F.n;
      const axis = n[0] ? 0 : n[1] ? 1 : 2;
      const ua = axis === 0 ? 2 : 0, va = axis === 1 ? 2 : 1;
      const nOff = n[0] + n[1] * PADA + n[2] * PADW;
      const rOff = F.r[0] + F.r[1] * PADA + F.r[2] * PADW, uOff = F.u[0] + F.u[1] * PADA + F.u[2] * PADW;
      const offA = [], offB = [];
      for (let q = 0; q < 4; q++) { offA.push(rOff * AO_CORNER[q][0]); offB.push(uOff * AO_CORNER[q][1]); }
      const passes = this.hasTransCube ? 2 : 1;
      for (let pass = 0; pass < passes; pass++) {
        const buf = pass ? this.trans : this.solid;
        for (let k = 0; k < 16; k++) {
          let any = false;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
            const mi = j * 16 + i;
            keyA[mi] = 0;
            const x = axis === 0 ? k : i, y = axis === 1 ? k : j, z = axis === 2 ? k : (axis === 0 ? i : j);
            const pi = (y + 1) * PADA + (z + 1) * PADW + x + 1;
            const v = P[pi]; const id = v & ID_MASK;
            if (!id || !B_CUBE[id] || B_TRANSL[id] !== pass) continue;
            const ni = pi + nOff; const nv = P[ni]; const nid = nv & ID_MASK;
            if (B_FULL[nid]) continue;
            if (nid === id && B_CULLSAME[id]) continue;
            if (B_NCULL[nid] && this.culls(BLOCKS[id], v, nv, d)) continue;
            if (!fancy && B_LEAF[id] && B_LEAF[nid]) continue;
            let layer, orient = 0, vtint = -1;
            if (vm && !VSKIP[id]) {
              this._x = x; this._y = y; this._z = z;
              const e = VM.entry(v, this._get); if (!e) continue;
              const o = VM.pick(e, this.ox + x, this.oy + y, this.oz + z, this._pick, (y << 8) | (z << 4) | x);
              if (o.length !== 1 || !o[0].faces[d]) continue;
              const fi = o[0].faces[d]; layer = fi.q.layer; orient = fi.orient; vtint = fi.q.tint >= 0 ? vTintFor(BLOCKS[id], v, this.colors, x, z) : 0xFFFFFF;
            } else {
              layer = this.layerOf(v, d);
              if (id === GRASS && d < 4) { const ab = P[pi + PADA] & ID_MASK; if (ab === SNOW || ab === SNOWB) layer = TEX.index.grass_block_snow; }
            }
            const nl = L[ni];
            if (smooth && !B_LIGHT[id]) {
              for (let q = 0; q < 4; q++) {
                const ia = ni + offA[q], ib = ni + offB[q], ic = ia + offB[q];
                const oa = B_FULL[P[ia] & ID_MASK], ob = B_FULL[P[ib] & ID_MASK], oc = B_FULL[P[ic] & ID_MASK];
                let ss = nl >> 4, bb = nl & 15, cnt = 1;
                if (!oa) { const l = L[ia]; ss += l >> 4; bb += l & 15; cnt++; }
                if (!ob) { const l = L[ib]; ss += l >> 4; bb += l & 15; cnt++; }
                if (!oc && !(oa && ob)) { const l = L[ic]; ss += l >> 4; bb += l & 15; cnt++; }
                sk[q] = ((ss * 16 / cnt) + 0.5) | 0; bk[q] = ((bb * 16 / cnt) + 0.5) | 0; ak[q] = (oa && ob) ? 0 : 3 - (oa + ob + oc);
              }
            } else {
              const s0 = (nl >> 4) * 16, b0 = Math.max(nl & 15, B_LIGHT[id]) * 16;
              sk[0] = sk[1] = sk[2] = sk[3] = s0; bk[0] = bk[1] = bk[2] = bk[3] = b0; ak[0] = ak[1] = ak[2] = ak[3] = 3;
            }
            keyA[mi] = layer + 1 + ((sk[0] >> 3) * 32 + (bk[0] >> 3)) * 4096 + ((sk[1] >> 3) * 32 + (bk[1] >> 3)) * 4194304 + ((sk[2] >> 3) * 32 + (bk[2] >> 3)) * 4294967296 + ((sk[3] >> 3) * 32 + (bk[3] >> 3)) * 4398046511104; // layer (12 bits) then four 10-bit light pairs
            aoA[mi] = ak[0] | (ak[1] << 2) | (ak[2] << 4) | (ak[3] << 6) | (orient << 8);
            tintA[mi] = vtint >= 0 ? vtint : B_TINT[id] ? this.tintFor(BLOCKS[id], 0, x, z, d) : 0xFFFFFF;
            any = true;
          }
          if (!any) continue;
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16;) {
            const mi = j * 16 + i; const key = keyA[mi];
            if (!key) { i++; continue; }
            const ao = aoA[mi], tint = tintA[mi];
            let w = 1;
            while (i + w < 16 && keyA[mi + w] === key && aoA[mi + w] === ao && tintA[mi + w] === tint) w++;
            let h = 1, ok = true;
            while (j + h < 16 && ok) {
              const row = (j + h) * 16 + i;
              for (let q = 0; q < w; q++) { const m2 = row + q; if (keyA[m2] !== key || aoA[m2] !== ao || tintA[m2] !== tint) { ok = false; break; } }
              if (ok) h++;
            }
            for (let hh = 0; hh < h; hh++) { const row = (j + hh) * 16 + i; for (let q = 0; q < w; q++) keyA[row + q] = 0; }
            this.emitQuad(buf, d, axis, ua, va, k, i, j, w, h, key, ao, tint);
            i += w;
          }
        }
      }
    }
  },
  emitQuad(buf, d, axis, ua, va, k, i, j, w, h, key, ao, tint) {
    const F = FACE[d];
    const layer = (key % 4096) - 1;
    let rest = Math.floor(key / 4096);
    const sky = [], blk = [], aos = [];
    for (let q = 0; q < 4; q++) { const cv = rest % 1024; rest = Math.floor(rest / 1024); sky.push(((cv >> 5) << 3) * 1.0 | 0); blk.push(((cv & 31) << 3) | 0); aos.push((ao >> (q * 2)) & 3); }
    // extents along right/up axes
    const rightAxis = F.r[0] ? 0 : F.r[1] ? 1 : 2;
    const ext = [0, 0, 0]; ext[ua] = w; ext[va] = h;
    const W = ext[rightAxis], H = ext[F.u[0] ? 0 : F.u[1] ? 1 : 2];
    let uvs = [[0, H], [W, H], [W, 0], [0, 0]];
    const oi = ao >> 8;
    if (oi) { const o = GREEDY_ORIENTS[oi]; uvs = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([rx, uy]) => [o.a0 + o.ar * rx * W + o.au * uy * H, o.b0 + o.br * rx * W + o.bu * uy * H]); }
    const r = (tint >> 16) & 255, g = (tint >> 8) & 255, b = tint & 255;
    const verts = [];
    for (let q = 0; q < 4; q++) {
      const t = F.c[q]; const p = [0, 0, 0];
      p[axis] = k + t[axis];
      p[ua] = i + (t[ua] ? w : 0);
      p[va] = j + (t[va] ? h : 0);
      verts.push(p);
    }
    const flip = (aos[0] + aos[2] + (sky[0] + sky[2]) / 64) < (aos[1] + aos[3] + (sky[1] + sky[3]) / 64);
    const order = flip ? [1, 2, 3, 0] : [0, 1, 2, 3];
    for (const q of order) buf.v(verts[q][0], verts[q][1], verts[q][2], uvs[q][0], uvs[q][1], layer, sky[q], blk[q], aos[q], F.shade, r, g, b, 0);
  },
  // ---- vanilla resource-pack models (per-block quads with smooth lighting/AO interpolated across the face) ----
  vBlock(def, v, x, y, z) {
    this._x = x; this._y = y; this._z = z;
    const e = VM.entry(v, this._get); if (!e) return;
    const opts = VM.pick(e, this.ox + x, this.oy + y, this.oz + z, this._pick2 || (this._pick2 = []), (y << 8) | (z << 4) | x);
    const off = this._off || (this._off = [0, 0, 0]); if (VOFFSET[def.id]) vOffset(def.id, this.ox + x, this.oz + z, off); else off[0] = off[1] = off[2] = 0;
    const cube = B_CUBE[def.id]; const buf = def.render === 'translucent' ? this.trans : this.solid;
    const ao = e.ao && this.smooth && !def.light;
    let tint = -1;
    for (const o of opts) for (const q of o.q) {
      if (cube && o.faces[q.dir] && o.faces[q.dir].q === q && opts.length === 1) continue; // handled by the greedy pass
      if (q.cull >= 0) { const n = DIR_VEC[q.cull]; const nv = this.P[pidx(x + n[0], y + n[1], z + n[2])]; if (nv && this.culls(def, v, nv, q.cull)) continue; }
      if (q.tint >= 0 && tint < 0) tint = vTintFor(def, v, this.colors, x, z);
      this.vQuad(buf, q, x, y, z, ao, q.tint >= 0 ? tint : 0xFFFFFF, def);
    }
  },
  vQuad(buf, q, x, y, z, ao, tint, def) {
    const P = this.P, L = this.L; const p = q.p, d = q.dir;
    const shade = q.shade ? FACE[q.sdir >= 0 ? q.sdir : 5].shade : 255;
    const r = (tint >> 16) & 255, g = (tint >> 8) & 255, b = tint & 255;
    const sk = this._sk || (this._sk = [0, 0, 0, 0]), bk = this._bk || (this._bk = [0, 0, 0, 0]), ak = this._ak || (this._ak = [0, 0, 0, 0]);
    let base = pidx(x, y, z);
    if (d >= 0) {
      const n = DIR_VEC[d]; const ax = n[0] ? 0 : n[1] ? 1 : 2; const edge = (n[ax] > 0) ? 16 : 0;
      const flush = Math.abs(p[0][ax] - edge) < 1e-3 && Math.abs(p[1][ax] - edge) < 1e-3 && Math.abs(p[2][ax] - edge) < 1e-3 && Math.abs(p[3][ax] - edge) < 1e-3;
      if (flush) base = pidx(x + n[0], y + n[1], z + n[2]);
    }
    const nl = L[base];
    if (d >= 0 && ao) {
      const F = FACE[d]; const rOff = F.r[0] + F.r[1] * PADA + F.r[2] * PADW, uOff = F.u[0] + F.u[1] * PADA + F.u[2] * PADW;
      for (let c = 0; c < 4; c++) {
        const ia = base + rOff * AO_CORNER[c][0], ib = base + uOff * AO_CORNER[c][1], ic = ia + uOff * AO_CORNER[c][1];
        const oa = B_FULL[P[ia] & ID_MASK], ob = B_FULL[P[ib] & ID_MASK], oc = B_FULL[P[ic] & ID_MASK];
        let ss = nl >> 4, bb = nl & 15, cnt = 1;
        if (!oa) { const l = L[ia]; ss += l >> 4; bb += l & 15; cnt++; }
        if (!ob) { const l = L[ib]; ss += l >> 4; bb += l & 15; cnt++; }
        if (!oc && !(oa && ob)) { const l = L[ic]; ss += l >> 4; bb += l & 15; cnt++; }
        sk[c] = ss * 16 / cnt; bk[c] = bb * 16 / cnt; ak[c] = (oa && ob) ? 0 : 3 - (oa + ob + oc);
      }
      // bilinear interpolation of the 4 corner values at each vertex (vanilla does this for partial faces)
      const ra = F.r[0] ? 0 : F.r[1] ? 1 : 2, ua = F.u[0] ? 0 : F.u[1] ? 1 : 2; const rs = F.r[ra] > 0, us = F.u[ua] > 0;
      const vs = this._vs || (this._vs = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]);
      for (let i = 0; i < 4; i++) {
        let rx = clamp(p[i][ra] / 16, 0, 1), uy = clamp(p[i][ua] / 16, 0, 1); if (!rs) rx = 1 - rx; if (!us) uy = 1 - uy;
        const w0 = (1 - rx) * (1 - uy), w1 = rx * (1 - uy), w2 = rx * uy, w3 = (1 - rx) * uy;
        vs[i][0] = (sk[0] * w0 + sk[1] * w1 + sk[2] * w2 + sk[3] * w3) | 0;
        vs[i][1] = (bk[0] * w0 + bk[1] * w1 + bk[2] * w2 + bk[3] * w3) | 0;
        vs[i][2] = Math.round(ak[0] * w0 + ak[1] * w1 + ak[2] * w2 + ak[3] * w3);
      }
      if (q.emit) for (let i = 0; i < 4; i++) vs[i][1] = Math.max(vs[i][1], q.emit * 16);
      const flip = (vs[0][2] + vs[2][2]) < (vs[1][2] + vs[3][2]);
      const order = flip ? [1, 2, 3, 0] : [0, 1, 2, 3];
      const of = this._off || ZERO3;
      for (const i of order) buf.v(x + p[i][0] / 16 + of[0], y + p[i][1] / 16 + of[1], z + p[i][2] / 16 + of[2], q.uv[i][0] / 16, q.uv[i][1] / 16, q.layer, vs[i][0], vs[i][1], vs[i][2], shade, r, g, b, 0);
      return;
    }
    // flat lighting (no AO): own cell, or the neighbour for faces on the block boundary
    const own = L[pidx(x, y, z)];
    const s0 = Math.max(nl >> 4, base !== pidx(x, y, z) ? 0 : own >> 4) * 16, b0 = Math.max(nl & 15, q.emit || 0, def.light && !B_FULL[def.id] ? 0 : 0) * 16;
    const of = this._off || ZERO3;
    for (let i = 0; i < 4; i++) buf.v(x + p[i][0] / 16 + of[0], y + p[i][1] / 16 + of[1], z + p[i][2] / 16 + of[2], q.uv[i][0] / 16, q.uv[i][1] / 16, q.layer, s0, b0, 3, shade, r, g, b, 0);
  },
  // ---- non-cube models
  cellLight(x, y, z) { return this.L[pidx(x, y, z)]; },
  quad(buf, pts, uvs, layer, light, shade, tint, flags = 0, double = false) {
    const sky = (light >> 4) * 16, blk = (light & 15) * 16;
    const r = (tint >> 16) & 255, g = (tint >> 8) & 255, b = tint & 255;
    for (let q = 0; q < 4; q++) buf.v(pts[q][0], pts[q][1], pts[q][2], uvs[q][0], uvs[q][1], layer, sky, blk, 3, shade, r, g, b, flags);
    if (double) for (let q = 3; q >= 0; q--) buf.v(pts[q][0], pts[q][1], pts[q][2], uvs[q][0], uvs[q][1], layer, sky, blk, 3, shade, r, g, b, flags);
  },
  // box in 1/16 units relative to block origin. faces: array[6] of {layer, uv:[u0,v0,u1,v1] (1/16), rot, tint} or null
  box(buf, ox, oy, oz, from, to, faces, light, rot, cullFn) {
    for (let d = 0; d < 6; d++) {
      const f = faces[d]; if (!f) continue;
      if (cullFn && cullFn(d)) continue;
      const F = FACE[d];
      const pts = F.c.map(c => [from[0] + (to[0] - from[0]) * c[0], from[1] + (to[1] - from[1]) * c[1], from[2] + (to[2] - from[2]) * c[2]]);
      let uv = f.uv;
      if (!uv) uv = autoUV(d, from, to);
      let uvs = [[uv[0], uv[3]], [uv[2], uv[3]], [uv[2], uv[1]], [uv[0], uv[1]]];
      if (f.rot) for (let k = 0; k < f.rot; k++) uvs = [uvs[3], uvs[0], uvs[1], uvs[2]];
      let shade = F.shade;
      let P2 = pts;
      if (rot) { P2 = pts.map(p => rot(p)); }
      if (rot && rot.normalShade) shade = rot.normalShade(d);
      const fl = f.light !== undefined ? f.light : light;
      this.quad(buf, P2.map(p => [ox + p[0] / 16, oy + p[1] / 16, oz + p[2] / 16]), uvs.map(u => [u[0] / 16, u[1] / 16]), f.layer, fl, shade, f.tint === undefined ? 0xFFFFFF : f.tint, 0, !!f.double);
    }
  },
  blockModel(def, v, x, y, z, sy) {
    const meta = v >>> META_SHIFT;
    const buf = def.render === 'translucent' ? this.trans : this.solid;
    const light = this.cellLight(x, y, z);
    const T = (n) => TEX.index[n] !== undefined ? TEX.index[n] : 0;
    switch (def.model) {
      case 'cross': {
        const layer = T(typeof def.tex === 'string' ? def.tex : def.tex.side);
        const tint = this.tintFor(def, meta, x, z, 0);
        const lt = Math.max(light, 0);
        const off = def.id === BID.sugar_cane ? 0 : 0;
        const s = 0.15, e = 0.85;
        this.quad(buf, [[x + s, y, z + s], [x + e, y, z + e], [x + e, y + 1, z + e], [x + s, y + 1, z + s]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, lt, 230, tint, 1, true);
        this.quad(buf, [[x + s, y, z + e], [x + e, y, z + s], [x + e, y + 1, z + s], [x + s, y + 1, z + e]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, lt, 230, tint, 1, true);
        return;
      }
      case 'crop': {
        const c = def.crop; const stage = Math.min(meta, c.stages - 1);
        const ts = c.texStages === c.stages ? stage : (stage === c.stages - 1 ? c.texStages - 1 : Math.min(c.texStages - 2, Math.floor(stage / 2)));
        const layer = T(c.tex + ts);
        const yb = y - 1 / 16;
        for (const p of [4 / 16, 12 / 16]) {
          this.quad(buf, [[x + p, yb, z], [x + p, yb, z + 1], [x + p, yb + 1, z + 1], [x + p, yb + 1, z]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, light, 230, 0xFFFFFF, 1, true);
          this.quad(buf, [[x, yb, z + p], [x + 1, yb, z + p], [x + 1, yb + 1, z + p], [x, yb + 1, z + p]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, light, 230, 0xFFFFFF, 1, true);
        }
        return;
      }
      case 'liquid': return this.liquid(def, v, x, y, z, light);
      case 'fire': {
        const layer = T((v >>> META_SHIFT) & 1 ? 'fire_1' : 'fire_0'); const L = (light & 0xF0) | 15;
        const e = 0.05, h = 1.4;
        const q = (pts) => this.quad(buf, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], layer, L, 255, 0xFFFFFF, 2, true);
        q([[x, y, z + e], [x + 1, y, z + e], [x + 1, y + h, z + e + 0.35], [x, y + h, z + e + 0.35]]);
        q([[x + 1, y, z + 1 - e], [x, y, z + 1 - e], [x, y + h, z + 1 - e - 0.35], [x + 1, y + h, z + 1 - e - 0.35]]);
        q([[x + e, y, z + 1], [x + e, y, z], [x + e + 0.35, y + h, z], [x + e + 0.35, y + h, z + 1]]);
        q([[x + 1 - e, y, z], [x + 1 - e, y, z + 1], [x + 1 - e - 0.35, y + h, z + 1], [x + 1 - e - 0.35, y + h, z]]);
        return;
      }
      case 'torch': return this.torch(def, v, x, y, z, light);
      case 'wire': return this.wire(def, v, x, y, z, light);
      case 'portal': {
        const layer = T('nether_portal'); const ax = meta & 3;
        if (ax === 2) this.quad(buf, [[x + 0.5, y, z], [x + 0.5, y, z + 1], [x + 0.5, y + 1, z + 1], [x + 0.5, y + 1, z]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, 0xFF, 255, 0xFFFFFF, 2, true);
        else this.quad(buf, [[x, y, z + 0.5], [x + 1, y, z + 0.5], [x + 1, y + 1, z + 0.5], [x, y + 1, z + 0.5]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, 0xFF, 255, 0xFFFFFF, 2, true);
        return;
      }
      case 'boxes': {
        const boxes = blockBoxes(def, v, (dx, dy, dz) => this.P[pidx(x + dx, y + dy, z + dz)]);
        for (const bx of boxes) {
          const cull = bx.cullOuter ? (d) => {
            const F = FACE[d]; const onEdge = (d === 0 && bx.from[2] === 0) || (d === 1 && bx.to[2] === 16) || (d === 2 && bx.from[0] === 0) || (d === 3 && bx.to[0] === 16) || (d === 4 && bx.from[1] === 0) || (d === 5 && bx.to[1] === 16);
            return onEdge && B_FULL[this.P[pidx(x + F.n[0], y + F.n[1], z + F.n[2])] & ID_MASK] === 1;
          } : null;
          // lighting: faces on the boundary use neighbour light
          const faces = bx.faces.map((f, d) => {
            if (!f) return f;
            const F = FACE[d];
            const onEdge = (d === 0 && bx.from[2] <= 0) || (d === 1 && bx.to[2] >= 16) || (d === 2 && bx.from[0] <= 0) || (d === 3 && bx.to[0] >= 16) || (d === 4 && bx.from[1] <= 0) || (d === 5 && bx.to[1] >= 16);
            if (onEdge && !bx.rot) { const nl = this.L[pidx(x + F.n[0], y + F.n[1], z + F.n[2])]; return Object.assign({}, f, { light: Math.max(nl & 0xF0, (nl & 15) > (light & 15) ? nl : light) & 0xF0 | Math.max(nl & 15, light & 15) }); }
            return f;
          });
          this.box(def.render === 'translucent' ? this.trans : this.solid, x, y, z, bx.from, bx.to, faces, Math.max(light, def.light ? (light & 0xF0) | def.light : 0), bx.rot, cull);
        }
        return;
      }
    }
  },
  liquid(def, v, x, y, z, light) {
    const P = this.P; const id = def.id;
    const meta = v >>> META_SHIFT;
    const buf = def.render === 'translucent' ? this.trans : this.solid;
    // waterlogged cells (kelp, seagrass, corals...) count as water source blocks
    const isW = id === BID.water; const sameV = (nv) => (nv & ID_MASK) === id || (isW && aquaV(nv));
    const same = (dx, dy, dz) => sameV(P[pidx(x + dx, y + dy, z + dz)]);
    const hAt = (dx, dz) => {
      const nv = P[pidx(x + dx, y, z + dz)];
      if (!sameV(nv)) return -1;
      if (sameV(P[pidx(x + dx, y + 1, z + dz)])) return 1;
      if ((nv & ID_MASK) !== id) return 8 / 9;
      const m = nv >>> META_SHIFT; const lvl = (m & 8) ? 0 : (m & 7);
      return (8 - lvl) / 9;
    };
    const cornerH = (sx, sz) => {
      // corner shared by cells (0,0),(sx,0),(0,sz),(sx,sz)
      let sum = 0, cnt = 0;
      for (const [dx, dz] of [[0, 0], [sx, 0], [0, sz], [sx, sz]]) {
        const h = hAt(dx, dz);
        if (h >= 1) return 1;
        if (h >= 0) { sum += h; cnt++; }
        else if (!B_SOLID[P[pidx(x + dx, y, z + dz)] & ID_MASK]) { cnt++; }
      }
      return cnt ? sum / cnt : 0.888;
    };
    const above = same(0, 1, 0);
    const h00 = above ? 1 : cornerH(-1, -1), h10 = above ? 1 : cornerH(1, -1), h11 = above ? 1 : cornerH(1, 1), h01 = above ? 1 : cornerH(-1, 1);
    const tint = def.tint ? this.tintFor(def, meta, x, z, 5) : 0xFFFFFF;
    const still = TEX.index[def.tex.still], flow = TEX.index[def.tex.flow];
    const lt = def.light ? (light & 0xF0) | 15 : light;
    const flag = id === BID.water ? 4 : 0;
    if (!above) {
      const topV = P[pidx(x, y + 1, z)];
      if (!B_FULL[topV & ID_MASK]) {
        const pts = [[x, y + h01, z + 1], [x + 1, y + h11, z + 1], [x + 1, y + h10, z], [x, y + h00, z]];
        const ll = this.L[pidx(x, y + 1, z)]; const L2 = def.light ? lt : Math.max(ll & 0xF0, light & 0xF0) | Math.max(ll & 15, light & 15);
        this.quad(buf, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], still, L2, 255, tint, flag, id === BID.water);
      }
    }
    // bottom
    const bv = P[pidx(x, y - 1, z)];
    if (!sameV(bv) && !B_FULL[bv & ID_MASK]) this.quad(buf, [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [[0, 1], [1, 1], [1, 0], [0, 0]], still, light, 128, tint, flag);
    // sides
    const sides = [[0, 0, -1, h10, h00, [[x + 1, y, z], [x, y, z]]], [1, 0, 1, h01, h11, [[x, y, z + 1], [x + 1, y, z + 1]]], [2, -1, 0, h00, h01, [[x, y, z], [x, y, z + 1]]], [3, 1, 0, h11, h10, [[x + 1, y, z + 1], [x + 1, y, z]]]];
    for (const [d, dx, dz, ha, hb, base] of sides) {
      const nv = P[pidx(x + dx, y, z + dz)];
      const nid = nv & ID_MASK;
      if (sameV(nv)) continue;
      if (B_FULL[nid] || (id === BID.water && nid === BID.ice)) continue;
      const ll = this.L[pidx(x + dx, y, z + dz)];
      const L2 = def.light ? lt : ll;
      const pts = [base[0], base[1], [base[1][0], y + hb, base[1][2]], [base[0][0], y + ha, base[0][2]]];
      this.quad(buf, pts, [[0, 1], [0.5, 1], [0.5, 1 - hb], [0, 1 - ha]], flow, L2, FACE[d].shade, tint, flag, id === BID.water);
    }
  },
  torch(def, v, x, y, z, light) {
    const meta = v >>> META_SHIFT;
    const red = def.id === BID.redstone_torch;
    const off = red && (meta & 8);
    const layer = TEX.index[red ? (off ? 'redstone_torch_off' : 'redstone_torch') : def.soulTorch ? 'soul_torch' : def.copperTorch ? 'copper_torch' : 'torch'];
    const wall = meta & 7; // 0 floor, 1..4 = attached to wall facing n,s,w,e (+1)
    const lt = Math.max(light & 15, off ? 0 : def.light) | (light & 0xF0);
    let rot = null;
    let from = [7, 0, 7], to = [9, 10, 9];
    if (wall) {
      // tilt away from the wall the torch is attached to
      const f = wall - 1; const dn = DIRS[f]; // direction toward the supporting wall
      const ang = 22.5 * Math.PI / 180;
      rot = (p) => {
        // translate so base sits near wall, then tilt
        let px = p[0] - 8, py = p[1], pz = p[2] - 8;
        // tilt around the horizontal axis perpendicular to dn: top moves away from wall
        const c = Math.cos(ang), s = Math.sin(ang);
        let ax = px, ay = py * c, az = pz;
        const away = py * s;
        ax -= dn[0] * away; az -= dn[2] * away;
        return [ax + 8 + dn[0] * 6.5, ay + 3.5, az + 8 + dn[2] * 6.5];
      };
    }
    const sideUV = [7, 6, 9, 16], topUV = [7, 6, 9, 8], botUV = [7, 14, 9, 16];
    const faces = [0, 1, 2, 3, 4, 5].map(d => ({ layer, uv: d === 5 ? topUV : d === 4 ? botUV : sideUV }));
    this.box(this.solid, x, y, z, from, to, faces, lt, rot);
  },
  wire(def, v, x, y, z, light) {
    const P = this.P; const power = (v >>> META_SHIFT) & 15;
    const f = power / 15;
    const r = Math.round(255 * (f * 0.6 + (f > 0 ? 0.4 : 0.3))), g = Math.round(255 * clamp(f * f * 0.7 - 0.5, 0, 1)), b = Math.round(255 * clamp(f * f * 0.6 - 0.7, 0, 1));
    const tint = (r << 16) | (g << 8) | b;
    const conn = wireConnections((dx, dy, dz) => P[pidx(x + dx, y + dy, z + dz)]);
    const dot = TEX.index.redstone_dust_dot, l0 = TEX.index.redstone_dust_line0, l1 = TEX.index.redstone_dust_line1;
    const yy = y + 0.25 / 16;
    const n = conn[0] || conn[1] ? 1 : 0, s2 = conn[2] || conn[3] ? 1 : 0;
    const cnt = conn.reduce((a, c) => a + (c ? 1 : 0), 0);
    const flat = (layer, u0, v0, u1, v1, x0, z0, x1, z1) => this.quad(this.solid, [[x + x0, yy, z + z1], [x + x1, yy, z + z1], [x + x1, yy, z + z0], [x + x0, yy, z + z0]], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], layer, light, 255, tint, 1, false);
    if (cnt === 0) { flat(dot, 0, 0, 1, 1, 0, 0, 1, 1); flat(l0, 0, 0, 1, 1, 0, 0, 1, 1); flat(l1, 0, 0, 1, 1, 0, 0, 1, 1); }
    else {
      const nsOnly = !(conn[2] || conn[3]), ewOnly = !(conn[0] || conn[1]);
      if (nsOnly) flat(l0, 0, 0, 1, 1, 0, 0, 1, 1);
      else if (ewOnly) flat(l1, 0, 0, 1, 1, 0, 0, 1, 1);
      else {
        flat(dot, 0, 0, 1, 1, 0, 0, 1, 1);
        if (conn[0]) flat(l0, 0, 0, 1, 0.5, 0, 0, 1, 0.5);
        if (conn[1]) flat(l0, 0, 0.5, 1, 1, 0, 0.5, 1, 1);
        if (conn[2]) flat(l1, 0, 0, 0.5, 1, 0, 0, 0.5, 1);
        if (conn[3]) flat(l1, 0.5, 0, 1, 1, 0.5, 0, 1, 1);
      }
    }
    // climbing up the side of a neighbour block
    for (let d = 0; d < 4; d++) {
      if (conn[d] !== 2) continue;
      const dn = DIRS[d]; const e = 0.25 / 16;
      const fx = dn[0] > 0 ? 1 - e : dn[0] < 0 ? e : 0, fz = dn[2] > 0 ? 1 - e : dn[2] < 0 ? e : 0;
      const pts = dn[0] ? [[x + fx, y, z], [x + fx, y, z + 1], [x + fx, y + 1, z + 1], [x + fx, y + 1, z]] : [[x, y, z + fz], [x + 1, y, z + fz], [x + 1, y + 1, z + fz], [x, y + 1, z + fz]];
      this.quad(this.solid, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], l0, light, 200, tint, 1, true);
    }
  },
};
function autoUV(d, from, to) {
  // default UV from box geometry (1/16 units), vanilla-like
  switch (d) {
    case 0: return [16 - to[0], 16 - to[1], 16 - from[0], 16 - from[1]];
    case 1: return [from[0], 16 - to[1], to[0], 16 - from[1]];
    case 2: return [from[2], 16 - to[1], to[2], 16 - from[1]];
    case 3: return [16 - to[2], 16 - to[1], 16 - from[2], 16 - from[1]];
    case 4: return [from[0], from[2], to[0], to[2]];
    case 5: return [from[0], from[2], to[0], to[2]];
  }
}
// redstone wire connectivity: returns [n,s,w,e] 0 none, 1 flat, 2 up the side
function wireConnections(get) {
  const res = [0, 0, 0, 0];
  const aboveSolid = B_FULL[get(0, 1, 0) & ID_MASK];
  for (let d = 0; d < 4; d++) {
    const [dx, , dz] = DIRS[d];
    const nv = get(dx, 0, dz), nid = nv & ID_MASK;
    if (connectsToWire(nid, nv, d)) { res[d] = 1; continue; }
    if (!aboveSolid && (get(dx, 1, dz) & ID_MASK) === BID.redstone_wire && B_FULL[nid]) { res[d] = 2; continue; }
    if (!B_FULL[nid] && (get(dx, -1, dz) & ID_MASK) === BID.redstone_wire) { res[d] = 1; continue; }
  }
  return res;
}
function connectsToWire(nid, nv, d) {
  if (nid === BID.redstone_wire || nid === BID.redstone_torch || nid === BID.lever || nid === BID.stone_button || nid === BID.oak_button || nid === BID.redstone_block || nid === BID.stone_pressure_plate) return true;
  if (nid === BID.repeater || nid === BID.comparator) { const f = (nv >>> META_SHIFT) & 3; return f === d || f === OPP[d]; }
  if (nid === BID.observer) return ((nv >>> META_SHIFT) & 7) === d;
  const nd = BLOCKS[nid]; if (nd.redstone === 'button' || nd.redstone === 'plate' || nd.rail === 'detector') return true;
  return false;
}
