// ===== Vanilla resource-pack support: blockstates, block/item models, item definitions, colormaps =====
// When the player imports their own Minecraft 1.21.11 client jar / assets ZIP, blocks and items are rendered from the
// pack's JSON (model inheritance, element rotations, variant x/y + uvlock, multipart, face UVs/rotation, cullface,
// tintindex) and its original PNGs. Without a pack the game keeps its built-in original art and hand-built models.
const FACING_NAMES = ['north', 'south', 'west', 'east', 'down', 'up'];
const DIR_BY_NAME = { north: 0, south: 1, west: 2, east: 3, down: 4, up: 5 };
const RAIL_SHAPES = ['north_south', 'east_west', 'ascending_east', 'ascending_west', 'ascending_north', 'ascending_south', 'south_east', 'south_west', 'north_west', 'north_east'];
// vanilla FaceInfo vertex order per face (unit cube corners) — vertex i receives UV corner (i + rotation/90) % 4
const VFACE = [
  [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], // north
  [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]], // south
  [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], // west
  [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]], // east
  [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], // down
  [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], // up
];
const DIR_VEC = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0]];
// default (and uvlock) UV projection of a point on a face, in texture pixels
function vProjUV(d, p) {
  switch (d) {
    case 0: return [16 - p[0], 16 - p[1]]; case 1: return [p[0], 16 - p[1]];
    case 2: return [p[2], 16 - p[1]]; case 3: return [16 - p[2], 16 - p[1]];
    case 4: return [p[0], 16 - p[2]]; default: return [p[0], p[2]];
  }
}
const VP = {
  active: false, files: null, jsonCache: new Map(), colormap: {}, missing: new Set(),
  has(path) { return !!(this.files && this.files.has('assets/minecraft/' + path)); },
  bytes(path) { return this.files ? this.files.get('assets/minecraft/' + path) : null; },
  json(path) {
    if (this.jsonCache.has(path)) return this.jsonCache.get(path);
    const b = this.bytes(path); let j = null;
    if (b) { try { j = JSON.parse(new TextDecoder().decode(b)); } catch (e) { console.warn('bad json', path, e); } }
    this.jsonCache.set(path, j); return j;
  },
  // 'minecraft:block/stone' -> 'block/stone'
  rl(id) { if (!id) return id; const s = String(id); const i = s.indexOf(':'); return i >= 0 ? s.slice(i + 1) : s; },
};

// ---------- model resolution ----------
const VModel = {
  cache: new Map(),
  resolve(id) {
    const key = VP.rl(id); if (this.cache.has(key)) return this.cache.get(key);
    const chain = []; let cur = key, guard = 0;
    while (cur && guard++ < 32) {
      if (cur === 'builtin/generated' || cur === 'builtin/entity') { chain.push({ builtin: cur }); break; }
      const j = VP.json('models/' + cur + '.json'); if (!j) { VP.missing.add('models/' + cur + '.json'); break; }
      chain.push(j); cur = j.parent ? VP.rl(j.parent) : null;
    }
    const m = { id: key, textures: {}, elements: null, ao: true, display: {}, gui_light: 'side', generated: false };
    for (let i = chain.length - 1; i >= 0; i--) {
      const j = chain[i];
      if (j.builtin === 'builtin/generated') { m.generated = true; continue; }
      if (j.textures) Object.assign(m.textures, j.textures);
      if (j.elements) m.elements = j.elements;
      if (j.ambientocclusion !== undefined) m.ao = j.ambientocclusion;
      if (j.display) for (const k in j.display) m.display[k] = j.display[k];
      if (j.gui_light) m.gui_light = j.gui_light;
    }
    if (m.elements) m.generated = false;
    this.cache.set(key, m); return m;
  },
  tex(m, ref) {
    let r = ref, guard = 0;
    while (r && r[0] === '#' && guard++ < 16) r = m.textures[r.slice(1)];
    return r && r[0] !== '#' ? VP.rl(r) : null;
  },
};

// ---------- texture registration (pack textures share layers with the legacy names where they are the same file) ----------
const VTex = {
  pending: new Set(),
  layerOf(path) { // 'block/stone' -> layer index (registered on demand during the scan phase)
    const i = TEX.index[path]; if (i !== undefined) return i;
    this.pending.add(path); return 0;
  },
};

// ---------- baking ----------
function rotPoint(p, axis, ang, origin, rescale) {
  const c = Math.cos(ang), s = Math.sin(ang);
  let x = p[0] - origin[0], y = p[1] - origin[1], z = p[2] - origin[2];
  let nx = x, ny = y, nz = z;
  if (axis === 'x') { ny = y * c - z * s; nz = y * s + z * c; }
  else if (axis === 'y') { nx = x * c + z * s; nz = -x * s + z * c; }
  else { nx = x * c - y * s; ny = x * s + y * c; }
  if (rescale) { const k = 1 / Math.cos(ang); if (axis !== 'x') nx *= k; if (axis !== 'y') ny *= k; if (axis !== 'z') nz *= k; }
  return [nx + origin[0], ny + origin[1], nz + origin[2]];
}
// blockstate rotation: vanilla applies x first, then y (angles negated, right-handed)
function rotBlock(p, xr, yr) {
  let q = p;
  if (xr) q = rotPoint(q, 'x', -xr * Math.PI / 180, [8, 8, 8], false);
  if (yr) q = rotPoint(q, 'y', -yr * Math.PI / 180, [8, 8, 8], false);
  return q.map(v => Math.round(v * 1e5) / 1e5);
}
function rotDir(d, xr, yr) {
  if (d < 0) return d;
  const v = rotBlock([8 + DIR_VEC[d][0], 8 + DIR_VEC[d][1], 8 + DIR_VEC[d][2]], xr, yr).map(a => Math.round(a - 8));
  for (let i = 0; i < 6; i++) if (DIR_VEC[i][0] === v[0] && DIR_VEC[i][1] === v[1] && DIR_VEC[i][2] === v[2]) return i;
  return d;
}
function nearestDir(n) {
  let best = 5, bd = -2;
  for (let i = 0; i < 6; i++) { const t = DIR_VEC[i][0] * n[0] + DIR_VEC[i][1] * n[1] + DIR_VEC[i][2] * n[2]; if (t > bd) { bd = t; best = i; } }
  return [best, bd];
}
// bake a resolved model with blockstate rotation into a flat list of quads
function bakeModel(m, xr = 0, yr = 0, uvlock = false) {
  const quads = [];
  if (!m.elements) return quads;
  for (const el of m.elements) {
    const from = el.from, to = el.to; const R = el.rotation; const shade = el.shade !== false; const emit = el.light_emission || 0;
    for (const fname in el.faces) {
      const f = el.faces[fname]; const d = DIR_BY_NAME[fname]; if (d === undefined) continue;
      const texPath = VModel.tex(m, f.texture); if (!texPath) continue;
      let pts = VFACE[d].map(c => [c[0] ? to[0] : from[0], c[1] ? to[1] : from[1], c[2] ? to[2] : from[2]]);
      // per-vertex UVs from the face's uv rect and rotation
      const uv = f.uv || (() => { const a = vProjUV(d, pts[0]), b = vProjUV(d, pts[2]); return [a[0], a[1], b[0], b[1]]; })();
      const r = ((f.rotation || 0) / 90) & 3;
      const corners = [[uv[0], uv[1]], [uv[0], uv[3]], [uv[2], uv[3]], [uv[2], uv[1]]];
      let uvs = [0, 1, 2, 3].map(i => corners[(i + r) % 4]);
      if (R) { const a = R.angle * Math.PI / 180; pts = pts.map(p => rotPoint(p, R.axis, a, R.origin, R.rescale)); }
      let dir = d;
      if (R && R.angle) { // normal of a rotated element face
        const n0 = DIR_VEC[d]; const n = rotPoint([n0[0], n0[1], n0[2]], R.axis, R.angle * Math.PI / 180, [0, 0, 0], false);
        const [nd, dot] = nearestDir(n); dir = dot > 0.9999 ? nd : -1;
        var shadeDir = nd;
      }
      if (xr || yr) pts = pts.map(p => rotBlock(p, xr, yr));
      let fdir = dir >= 0 ? rotDir(dir, xr, yr) : -1;
      const sdir = rotDir(dir >= 0 ? dir : shadeDir, xr, yr);
      // uvlock: keep the texture aligned with the world by re-projecting from the rotated position (vanilla uvlock)
      if (uvlock && (xr || yr) && fdir >= 0) uvs = pts.map(p => vProjUV(fdir, p));
      const cull = f.cullface ? rotDir(DIR_BY_NAME[f.cullface], xr, yr) : -1;
      quads.push({ p: pts, uv: uvs, tex: texPath, layer: 0, tint: f.tintindex !== undefined ? f.tintindex : -1, cull, dir: fdir, sdir, shade, emit });
    }
  }
  return quads;
}

// ---------- blockstates ----------
const VState = {
  defs: new Map(), // block name -> parsed blockstate
  load(name) {
    if (this.defs.has(name)) return this.defs.get(name);
    const j = VP.json('blockstates/' + name + '.json'); let out = null;
    if (j && j.variants) {
      out = { variants: Object.entries(j.variants).map(([k, v]) => ({ cond: k === '' ? [] : k.split(',').map(s => s.split('=')), list: Array.isArray(v) ? v : [v] })) };
    } else if (j && j.multipart) out = { multipart: j.multipart.map(p => ({ when: p.when, list: Array.isArray(p.apply) ? p.apply : [p.apply] })) };
    this.defs.set(name, out); return out;
  },
  propMatch(props, k, v) { const have = props[k] !== undefined ? String(props[k]) : VDEFAULTS[k]; return String(v).split('|').includes(have); },
  when(props, w) {
    if (!w) return true;
    if (w.OR) return w.OR.some(c => this.when(props, c));
    if (w.AND) return w.AND.every(c => this.when(props, c));
    for (const k in w) if (!this.propMatch(props, k, w[k])) return false;
    return true;
  },
  // -> array of "slots", each a weighted list of {model,x,y,uvlock,weight}; multipart yields several slots
  select(name, props) {
    const s = this.load(name); if (!s) return null;
    if (s.variants) {
      for (const v of s.variants) if (v.cond.every(([k, val]) => this.propMatch(props, k, val))) return [v.list];
      return [s.variants[0].list];
    }
    const out = []; for (const p of s.multipart) if (this.when(props, p.when)) out.push(p.list);
    return out;
  },
};
const VDEFAULTS = { waterlogged: 'false', powered: 'false', lit: 'false', in_wall: 'false', locked: 'false', short: 'false', unstable: 'false', signal_fire: 'false', hanging: 'false', snowy: 'false', age: '0', stage: '0', triggered: 'false', enabled: 'true', extended: 'false', persistent: 'false', distance: '7', open: 'false', occupied: 'false', part: 'foot', attached: 'false', disarmed: 'false', has_record: 'false', north: 'false', south: 'false', east: 'false', west: 'false', up: 'false', down: 'false', moisture: '0', power: '0', level: '0', layers: '1', bites: '0', axis: 'y', type: 'bottom', half: 'bottom', shape: 'straight', face: 'wall', facing: 'north', hinge: 'left', mode: 'compare', delay: '1', note: '0', rotation: '0' };

// ---------- our block state -> vanilla block name + properties ----------
const VDYNAMIC = new Uint8Array(1024); // blocks whose vanilla state depends on neighbours
function vanillaState(def, v, get) {
  const m = v >>> META_SHIFT; const F = FACING_NAMES; let name = def.name; const p = {};
  const id = def.id;
  if (def.axisBlock) p.axis = ['y', 'x', 'z'][m & 3];
  else if (def.leaves) { p.persistent = m & 1 ? 'true' : 'false'; }
  else if (def.sapling) p.stage = m & 1;
  else if (id === BID.furnace) { p.facing = F[m & 3]; p.lit = !!(m & 4); }
  else if (def.facingBlock && !CHEST_LIKE[def.id]) p.facing = F[m & 3];
  else if (def.model === 'torch') {
    const w = m & 7; const red = def.redstone === 'torch';
    if (red) p.lit = !(m & 8);
    if (w) { name = red ? 'redstone_wall_torch' : 'wall_torch'; p.facing = F[OPP[w - 1]]; }
  } else if (def.snowLayer) p.layers = (m & 7) + 1;
  else if (id === BID.farmland) p.moisture = m & 7;
  else if (def.crop) p.age = Math.min(m, def.crop.stages - 1);
  else if (id === BID.nether_portal) p.axis = (m & 3) === 2 ? 'z' : 'x';
  else if (id === BID.redstone_lamp) p.lit = !!(m & 1);
  else if (def.slab) p.type = ['bottom', 'top', 'double'][m] || 'bottom';
  else if (def.stairs) { p.facing = F[m & 3]; p.half = m & 4 ? 'top' : 'bottom'; p.shape = get ? stairShape(def, v, get) : 'straight'; }
  else if (def.fence || def.pane) { for (let d = 0; d < 4; d++) p[F[d]] = get ? (def.fence ? connectsFence(def, get(DIRS[d][0], 0, DIRS[d][2]), d) : connectsPane(get(DIRS[d][0], 0, DIRS[d][2]), d)) : false; }
  else if (def.wall) Object.assign(p, get ? wallState(get) : { up: true });
  else if (def.gate) { p.facing = F[m & 3]; p.open = !!(m & 4); p.in_wall = false; }
  else if (def.door) { p.facing = F[m & 3]; p.open = !!(m & 4); p.half = m & 8 ? 'upper' : 'lower'; p.hinge = m & 16 ? 'right' : 'left'; }
  else if (def.trapdoor) { p.facing = F[m & 3]; p.open = !!(m & 4); p.half = m & 8 ? 'top' : 'bottom'; }
  else if (id === BID.ladder) p.facing = F[m & 3];
  else if (id === BID.lever || def.redstone === 'button') { const a = m & 7; p.face = a === 4 ? 'floor' : a === 5 ? 'ceiling' : 'wall'; p.facing = a < 4 ? F[a] : 'north'; p.powered = !!(m & 8); }
  else if (def.redstone === 'plate') p.powered = !!(m & 1);
  else if (id === BID.repeater) { p.facing = F[OPP[m & 3]]; p.delay = ((m >> 2) & 3) + 1; p.powered = !!(m & 16); }
  else if (id === BID.comparator) { p.facing = F[OPP[m & 3]]; p.mode = m & 4 ? 'subtract' : 'compare'; p.powered = !!(m & 8); }
  else if (def.piston) { p.facing = F[m & 7]; p.extended = !!(m & 8); }
  else if (def.pistonHead) { p.facing = F[m & 7]; p.type = m & 8 ? 'sticky' : 'normal'; p.short = false; }
  else if (id === BID.redstone_wire) Object.assign(p, wireState(m, get));
  else if (def.fire) Object.assign(p, get ? fireState(get) : {});
  else if (id === BID.grass_block || id === BID.podzol) { const a = get ? get(0, 1, 0) & ID_MASK : 0; p.snowy = a === BID.snow || a === BID.snow_block; }
  else if (def.lantern) p.hanging = !!(m & 1);
  else if (def.campfire) { p.lit = true; p.facing = 'north'; }
  else if (def.hopper) { p.facing = F[m & 7]; p.enabled = !(m & 8); }
  else if (id === BID.observer) { p.facing = F[m & 7]; p.powered = !!(m & 8); }
  else if (def.dispenser) { p.facing = F[m & 7]; p.triggered = !!(m & 8); }
  else if (def.rail) { if (def.rail === 'normal') p.shape = RAIL_SHAPES[m & 15] || 'north_south'; else { p.shape = RAIL_SHAPES[m & 7] || 'north_south'; p.powered = !!(m & 8); } }
  else if (def.anvil) p.facing = F[m & 3];
  else if (id === BID.cactus || id === BID.sugar_cane) p.age = 0;
  for (const k in p) if (typeof p[k] === 'boolean') p[k] = p[k] ? 'true' : 'false';
  return { name, props: p };
}
// vanilla StairBlock.getStairsShape
function stairShape(def, v, get) {
  const m = v >>> META_SHIFT; const f = m & 3, half = m & 4;
  const ccw = [2, 3, 1, 0]; // counter-clockwise of n,s,w,e (seen from above): n->w, s->e, w->s, e->n
  const isSt = (nv) => BLOCKS[nv & ID_MASK].stairs;
  const sameHalf = (nv) => ((nv >>> META_SHIFT) & 4) === half;
  const canTake = (dir) => { const n = get(DIRS[dir][0], 0, DIRS[dir][2]); return !isSt(n) || ((n >>> META_SHIFT) & 3) !== f || ((n >>> META_SHIFT) & 4) !== half; };
  const axis = (d) => d < 2 ? 0 : 1;
  const back = get(DIRS[f][0], 0, DIRS[f][2]);
  if (isSt(back) && sameHalf(back)) { const bf = (back >>> META_SHIFT) & 3; if (axis(bf) !== axis(f) && canTake(OPP[bf])) return bf === ccw[f] ? 'outer_left' : 'outer_right'; }
  const front = get(DIRS[OPP[f]][0], 0, DIRS[OPP[f]][2]);
  if (isSt(front) && sameHalf(front)) { const ff = (front >>> META_SHIFT) & 3; if (axis(ff) !== axis(f) && canTake(ff)) return ff === ccw[f] ? 'inner_left' : 'inner_right'; }
  return 'straight';
}
// vanilla WallBlock: post ("up") unless a straight run; side tall when the block above covers that side
function wallState(get) {
  const F = FACING_NAMES; const c = [0, 1, 2, 3].map(d => connectsWall(get(DIRS[d][0], 0, DIRS[d][2]), d));
  const above = get(0, 1, 0); const ad = BLOCKS[above & ID_MASK];
  const tallAbove = (d) => ad.fullCube && ad.opaque || ad.wall && connectsWall(get(DIRS[d][0], 1, DIRS[d][2]), d);
  const p = {};
  for (let d = 0; d < 4; d++) p[F[d]] = !c[d] ? 'none' : tallAbove(d) ? 'tall' : 'low';
  const straightNS = c[0] && c[1] && !c[2] && !c[3], straightEW = c[2] && c[3] && !c[0] && !c[1];
  p.up = !(straightNS || straightEW) || (ad.wall && !!(above & ID_MASK)) || (ad.fullCube && ad.opaque) || ad.lantern || ad.model === 'torch' ? 'true' : 'false';
  if ((straightNS || straightEW) && !(ad.wall || ad.lantern || ad.model === 'torch')) p.up = 'false';
  return p;
}
function wireState(m, get) {
  const F = FACING_NAMES; const p = { power: m & 15 };
  const c = get ? wireConnections(get) : [0, 0, 0, 0];
  const n = c.filter(Boolean).length;
  const val = (x) => x === 2 ? 'up' : x ? 'side' : 'none';
  for (let d = 0; d < 4; d++) p[F[d]] = val(c[d]);
  if (n === 0) for (let d = 0; d < 4; d++) p[F[d]] = 'side'; // isolated dust renders as a cross (vanilla default)
  else if (n === 1) { const d = c.findIndex(Boolean); if (!c[OPP[d]]) p[F[OPP[d]]] = 'side'; }
  return p;
}
function fireState(get) {
  const below = BLOCKS[get(0, -1, 0) & ID_MASK];
  const p = { age: 0 };
  if (below.fullCube && below.solid || FLAMMABLE[below.id * 2] > 0) return p;
  const fl = (dx, dy, dz) => FLAMMABLE[(get(dx, dy, dz) & ID_MASK) * 2] > 0;
  p.north = fl(0, 0, -1); p.south = fl(0, 0, 1); p.west = fl(-1, 0, 0); p.east = fl(1, 0, 0); p.up = fl(0, 1, 0);
  return p;
}

const VSKIP = new Uint8Array(1024); for (const n of ['air', 'water', 'lava']) VSKIP[BID[n]] = 1;
for (const b of BLOCKS) if (b.fence || b.pane || b.wall || b.stairs || b.fire || b.id === BID.redstone_wire || b.id === BID.grass_block || b.id === BID.podzol) VDYNAMIC[b.id] = 1;
// ---------- baked block state cache ----------
// Each entry: { slots: [ { total, opts: [{w, q: quads, faces: [6] greedy face info}] } ] , ao }
const VM = {
  enabled: false, byV: null, byKey: new Map(), SKIP: new Set(['air', 'water', 'lava', 'chest', 'red_bed']),
  init() {
    this.byV = new Array(65536); this.byKey.clear(); VModel.cache.clear(); VState.defs.clear();
    VOFFSET.fill(0); for (const b of BLOCKS) { if (b.name === 'short_grass' || b.name === 'fern') VOFFSET[b.id] = 2; else if (b.flower || /^(tall_grass|large_fern|sunflower|lilac|rose_bush|peony)$/.test(b.name)) VOFFSET[b.id] = 1; }
  },
  keyOf(name, props) { return name + '|' + Object.keys(props).sort().map(k => k + '=' + props[k]).join(','); },
  entry(v, get) {
    const id = v & ID_MASK; const def = BLOCKS[id];
    if (CHEST_LIKE[id] || id === BID.red_bed) { let e = this.byV[v]; if (e === undefined) { e = this.byV[v] = VP.tiles ? VSpecial.entry(def, v) : null; } return e; }
    if (!VDYNAMIC[id]) { const e = this.byV[v]; if (e !== undefined) return e; }
    const st = vanillaState(def, v, VDYNAMIC[id] ? get : null);
    const key = this.keyOf(st.name, st.props);
    let e = this.byKey.get(key);
    if (e === undefined) { e = this.build(st); this.byKey.set(key, e); }
    if (!VDYNAMIC[id]) this.byV[v] = e;
    return e;
  },
  build(st) {
    const sel = VState.select(st.name, st.props); if (!sel || !sel.length) return null;
    const slots = []; let ao = true;
    for (const list of sel) {
      const opts = []; let total = 0;
      for (const vr of list) {
        const m = VModel.resolve(vr.model); if (m.ao === false) ao = false;
        const q = bakeModel(m, vr.x || 0, vr.y || 0, !!vr.uvlock);
        for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
        const w = vr.weight || 1; total += w; opts.push({ w, q, faces: greedyFaces(q) });
      }
      slots.push({ total, opts });
    }
    return { slots, ao };
  },
  // pick the weighted model of each slot for a world position
  // variant choice exactly like vanilla: Mth.getSeed(pos) seeds a LegacyRandom; weighted lists draw nextInt(totalWeight);
  // multipart draws one nextLong() and re-seeds every selected part with it
  memo: null, memoGen: 0,
  pick(e, x, y, z, out, li) {
    out.length = 0; let multi = false;
    for (let s = 0; s < e.slots.length; s++) if (e.slots[s].opts.length > 1) { multi = true; break; }
    if (!multi) { for (let s = 0; s < e.slots.length; s++) out.push(e.slots[s].opts[0]); return out; }
    const M = this.memo; if (M && li !== undefined && e.slots.length === 1 && M[li] > 0) { out.push(e.slots[0].opts[M[li] - 1]); return out; }
    VRand.setSeed(VRand.seedOf(x, y, z));
    const choose = (sl) => { let k = VRand.nextInt(sl.total); for (const op of sl.opts) { k -= op.w; if (k < 0) return op; } return sl.opts[0]; };
    if (e.slots.length === 1) { const o = choose(e.slots[0]); out.push(o); if (M && li !== undefined) M[li] = e.slots[0].opts.indexOf(o) + 1; return out; }
    const L = VRand.nextLong();
    for (let s = 0; s < e.slots.length; s++) { const sl = e.slots[s]; if (sl.opts.length === 1) { out.push(sl.opts[0]); continue; } VRand.setSeed(L); out.push(choose(sl)); }
    return out;
  },
};
// java.util.Random-compatible LCG (48-bit state kept as two 24-bit halves) + Mth.getSeed
const VRand = {
  hi: 0, lo: 0,
  seedOf(x, y, z) { let i = BigInt(Math.imul(x, 3129871)) ^ (BigInt(z) * 116129781n) ^ BigInt(y); i = BigInt.asIntN(64, i * i * 42317861n + i * 11n); return i >> 16n; },
  setSeed(s) { const t = (BigInt.asUintN(64, s) ^ 0x5DEECE66Dn) & 0xFFFFFFFFFFFFn; this.hi = Number(t >> 24n); this.lo = Number(t & 0xFFFFFFn); },
  next(bits) {
    const lo = this.lo * 0xECE66D + 0xB; const carry = Math.floor(lo / 16777216);
    this.hi = (this.hi * 0xECE66D + this.lo * 0x5DE + carry) % 16777216; this.lo = lo % 16777216;
    const v = Math.floor((this.hi * 16777216 + this.lo) / 2 ** (48 - bits));
    return bits === 32 && v >= 2147483648 ? v - 4294967296 : v;
  },
  nextInt(bound) {
    if ((bound & -bound) === bound) return Math.floor(bound * this.next(31) / 2147483648);
    let r = this.next(31); const m = bound - 1;
    for (let u = r; u - (r = u % bound) + m > 2147483647; u = this.next(31));
    return r;
  },
  nextLong() { const a = this.next(32), b = this.next(32); return BigInt.asIntN(64, (BigInt(a) << 32n) + BigInt(b)); },
};
// BlockBehaviour.OffsetType: random per-column offset of plants (1 = XZ, 2 = XYZ)
const VOFFSET = new Uint8Array(1024);
function vOffset(id, x, z, out) {
  const i = VRand.seedOf(x, 0, z); const t = VOFFSET[id];
  out[0] = clamp((Number(i & 15n) / 15 - 0.5) * 0.5, -0.25, 0.25);
  out[1] = t === 2 ? (Number((i >> 4n) & 15n) / 15 - 1) * 0.2 : 0;
  out[2] = clamp((Number((i >> 8n) & 15n) / 15 - 0.5) * 0.5, -0.25, 0.25);
  return out;
}
// For greedy meshing: a face qualifies when it is a single full, axis-aligned square on the block boundary whose UVs map
// the whole texture with one of the 8 rotations/mirrors. orient = [a0, ar, au, b0, br, bu] (uv = a0 + ar*right + au*up).
const GREEDY_ORIENTS = [];
function greedyFaces(quads) {
  const faces = [null, null, null, null, null, null], counts = [0, 0, 0, 0, 0, 0];
  for (const q of quads) if (q.cull >= 0) counts[q.cull]++;
  for (const q of quads) {
    const d = q.dir; if (d < 0 || q.cull !== d || counts[d] !== 1 || q.emit || !q.shade) continue;
    const F = FACE[d]; const pos = F.c.map(c => [c[0] * 16, c[1] * 16, c[2] * 16]);
    const uvAt = []; let ok = true;
    for (const cp of pos) { const i = q.p.findIndex(p => Math.abs(p[0] - cp[0]) < 1e-4 && Math.abs(p[1] - cp[1]) < 1e-4 && Math.abs(p[2] - cp[2]) < 1e-4); if (i < 0) { ok = false; break; } uvAt.push(q.uv[i]); }
    if (!ok) continue;
    if (!uvAt.every(u => (u[0] === 0 || u[0] === 16) && (u[1] === 0 || u[1] === 16))) continue;
    const BL = uvAt[0], BR = uvAt[1], TR = uvAt[2], TL = uvAt[3];
    const a0 = BL[0] / 16, ar = (BR[0] - BL[0]) / 16, au = (TL[0] - BL[0]) / 16, b0 = BL[1] / 16, br = (BR[1] - BL[1]) / 16, bu = (TL[1] - BL[1]) / 16;
    if (Math.abs(a0 + ar + au - TR[0] / 16) > 1e-6 || Math.abs(b0 + br + bu - TR[1] / 16) > 1e-6) continue;
    if (Math.abs(ar) + Math.abs(au) !== 1 || Math.abs(br) + Math.abs(bu) !== 1 || (ar && br)) continue;
    const key = [a0, ar, au, b0, br, bu].join(',');
    let oi = GREEDY_ORIENTS.findIndex(o => o.key === key); if (oi < 0) { GREEDY_ORIENTS.push({ key, a0, ar, au, b0, br, bu }); oi = GREEDY_ORIENTS.length - 1; }
    faces[d] = { q, orient: oi };
  }
  return faces;
}

// ---------- biome colours from the pack's colormaps ----------
const BIOME_CLIMATE = { // vanilla temperature / downfall used for grass & foliage colormaps
  ocean: [0.5, 0.5], deep_ocean: [0.5, 0.5], frozen_ocean: [0, 0.5], warm_ocean: [0.5, 0.5], river: [0.5, 0.5], frozen_river: [0, 0.5], beach: [0.8, 0.4], snowy_beach: [0.05, 0.3],
  plains: [0.8, 0.4], sunflower_plains: [0.8, 0.4], forest: [0.7, 0.8], flower_forest: [0.7, 0.8], birch_forest: [0.6, 0.6], dark_forest: [0.7, 0.8], taiga: [0.25, 0.8], snowy_taiga: [-0.5, 0.4],
  snowy_plains: [0, 0.5], desert: [2, 0], savanna: [2, 0], jungle: [0.95, 0.9], swamp: [0.8, 0.9], windswept_hills: [0.2, 0.3], stony_peaks: [1, 0.3], snowy_slopes: [-0.3, 0.9], jagged_peaks: [-0.7, 0.9], meadow: [0.5, 0.8], nether_wastes: [2, 0],
  cold_ocean: [0.5, 0.5], lukewarm_ocean: [0.5, 0.5], deep_cold_ocean: [0.5, 0.5], deep_lukewarm_ocean: [0.5, 0.5], deep_frozen_ocean: [0.5, 0.5], stony_shore: [0.2, 0.3],
  old_growth_spruce_taiga: [0.25, 0.8], old_growth_pine_taiga: [0.3, 0.8], old_growth_birch_forest: [0.6, 0.6], sparse_jungle: [0.95, 0.8], savanna_plateau: [2, 0], windswept_savanna: [2, 0],
  windswept_forest: [0.2, 0.3], windswept_gravelly_hills: [0.2, 0.3], grove: [-0.2, 0.8], frozen_peaks: [-0.7, 0.9], ice_spikes: [0, 0.5], badlands: [2, 0], wooded_badlands: [2, 0], eroded_badlands: [2, 0],
};
function colormapAt(img, temp, down) {
  if (!img) return -1;
  const t = clamp(temp, 0, 1), d = clamp(down, 0, 1) * t;
  const i = Math.floor((1 - t) * 255), j = Math.floor((1 - d) * 255);
  const o = (j * img.width + i) * 4; const p = img.data;
  return (p[o] << 16) | (p[o + 1] << 8) | p[o + 2];
}
function vanillaBiomeColors(b) {
  const c = BIOME_CLIMATE[b.name] || [b.temp, 0.4];
  let grass = colormapAt(VP.colormap.grass, c[0], c[1]), foliage = colormapAt(VP.colormap.foliage, c[0], c[1]);
  if (grass < 0) grass = b.grass; if (foliage < 0) foliage = b.foliage;
  if (b.name === 'swamp') { grass = 0x6A7039; foliage = 0x6A7039; }
  if (b.name.includes('badlands')) { grass = 0x90814D; foliage = 0x9E814D; }
  if (b.name === 'dark_forest') grass = (((grass & 0xFEFEFE) + 0x28340A) >> 1);
  return { grass, foliage };
}
function vTintFor(def, v, colors, x, z) {
  // vanilla BlockColors
  const n = def.name;
  if (n === 'birch_leaves') return 0x80A755;
  if (n === 'spruce_leaves') return 0x619961;
  if (n === 'cherry_leaves' || n === 'azalea_leaves' || n === 'flowering_azalea_leaves' || n === 'pale_oak_leaves') return 0xFFFFFF;
  if (def.leaves) return colors[(z * 16 + x) * 3 + 1];
  if (n === 'grass_block' || n === 'short_grass' || n === 'fern' || n === 'sugar_cane') return colors[(z * 16 + x) * 3];
  if (n === 'redstone_wire') { const f = ((v >>> META_SHIFT) & 15) / 15; const r = Math.round(255 * (f * 0.6 + (f > 0 ? 0.4 : 0.3))), g = Math.round(255 * clamp(f * f * 0.7 - 0.5, 0, 1)), b = Math.round(255 * clamp(f * f * 0.6 - 0.7, 0, 1)); return (r << 16) | (g << 8) | b; }
  return 0xFFFFFF;
}

// ---------- scan: everything our blocks/items can show -> textures to register ----------
const VScan = {
  // enumerate every model a blockstate file can reference
  blockModels(name) {
    const s = VState.load(name); const out = [];
    if (!s) return out;
    const lists = s.variants ? s.variants.map(v => v.list) : s.multipart.map(p => p.list);
    for (const l of lists) for (const vr of l) out.push(VP.rl(vr.model));
    return out;
  },
  modelTextures(id, set) {
    const m = VModel.resolve(id);
    if (m.generated) { for (let i = 0; i < 8; i++) { const t = VModel.tex(m, '#layer' + i); if (t) set.add(t); } return; }
    if (m.elements) for (const el of m.elements) for (const k in el.faces) { const t = VModel.tex(m, el.faces[k].texture); if (t) set.add(t); }
    const pt = VModel.tex(m, '#particle'); if (pt) set.add(pt);
  },
};
// --- item definitions (items/*.json): resolve to a model id + tints, taking the default branch of conditions/selects
// ctx (optional): { using: bool, useTicks: n } selects the matching branch for use-dependent models (bow pulling, etc.)
function resolveItemDef(node, ctx) {
  if (!node) return null;
  const R = (n) => resolveItemDef(n, ctx);
  switch (VP.rl(node.type)) {
    case 'model': return { model: VP.rl(node.model), tints: node.tints || [] };
    case 'condition': {
      const prop = VP.rl(node.property || '');
      if (ctx && prop === 'using_item') return ctx.using ? (R(node.on_true) || R(node.on_false)) : (R(node.on_false) || R(node.on_true));
      return R(node.on_false) || R(node.on_true);
    }
    case 'select': {
      // display context: the GUI / ground / item-frame model where the definition has one (spears, spyglass, trident)
      if (ctx && ctx.display && VP.rl(node.property || '') === 'display_context' && node.cases) for (const c of node.cases) { const w = Array.isArray(c.when) ? c.when : [c.when]; if (w.includes(ctx.display)) return R(c.model); }
      return R(node.fallback) || (node.cases && node.cases.length ? R(node.cases[0].model) : null);
    }
    case 'range_dispatch': {
      const prop = VP.rl(node.property || '');
      if (ctx && prop === 'use_duration' && node.entries) {
        const val = (ctx.useTicks || 0) * (node.scale !== undefined ? node.scale : 1); let best = null, bt = -Infinity;
        for (const e of node.entries) if (e.threshold <= val && e.threshold > bt) { bt = e.threshold; best = e.model; }
        return best ? R(best) : (R(node.fallback) || null);
      }
      return R(node.fallback) || (node.entries && node.entries.length ? R(node.entries[0].model) : null);
    }
    case 'special': return { model: VP.rl(node.base), tints: [], special: node.model && VP.rl(node.model.type), specialTex: node.model && node.model.texture ? VP.rl(node.model.texture) : null };
    case 'composite': return R((node.models || [])[0]);
    case 'bundle/selected_item': return null;
  }
  return null;
}
const _IDS = new Map();
function itemHasDisplaySelect(id) { if (_IDS.has(id)) return _IDS.get(id); const r = _itemHasDisplaySelect(id); if (VP.files) _IDS.set(id, r); return r; }
function _itemHasDisplaySelect(id) { try { const j = VP.json('items/' + id + '.json'); return !!(j && j.model && VP.rl(j.model.type || '') === 'select' && VP.rl(j.model.property || '') === 'display_context'); } catch (e) { return false; } }
const VItems = {
  defs: new Map(),
  get(id, ctx, key) {
    const k = key ? id + '|' + key : id;
    if (this.defs.has(k)) return this.defs.get(k);
    const j = VP.json('items/' + id + '.json'); const r = j ? resolveItemDef(j.model, ctx) : null;
    this.defs.set(k, r); return r;
  },
  tintColor(t) {
    if (!t) return 0xFFFFFF;
    switch (VP.rl(t.type)) {
      case 'constant': return t.value & 0xFFFFFF;
      case 'dye': case 'firework': case 'potion': case 'map_color': case 'team': case 'custom_model_data': return (t.default !== undefined ? t.default : -1) & 0xFFFFFF;
      case 'grass': { const c = colormapAt(VP.colormap.grass, t.temperature, t.downfall); return c < 0 ? 0x91BD59 : c; }
    }
    return 0xFFFFFF;
  },
};

// ---------- block-entity models (chest, bed): vanilla ModelPart cubes baked into block space ----------
// Their textures are 64x64 entity sheets; they are cut into 16px tiles (texture-array layers) and every quad is split
// along tile borders, so the original PNG is sampled 1:1 without an atlas.
function mpMul(a, b) { const r = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j]; return r; }
function mpRot(axis, a) { const c = Math.cos(a), s = Math.sin(a); return axis === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 'y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]; }
function mpApply(m, p) { return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]; }
// parts: [{ off:[x,y,z] px, rot:[x,y,z] rad, cubes: [{ uv:[u,v], o:[x,y,z], s:[w,h,d] }] }] ; xform(p in block units) -> block units
function bakeModelParts(parts, xform) {
  const out = [];
  for (const P of parts) {
    const R = mpMul(mpMul(mpRot('z', P.rot ? P.rot[2] : 0), mpRot('y', P.rot ? P.rot[1] : 0)), mpRot('x', P.rot ? P.rot[0] : 0));
    for (const c of P.cubes) {
      const [x0, y0, z0] = c.o, [w, h, d] = c.s, x1 = x0 + w, y1 = y0 + h, z1 = z0 + d;
      const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
        .map(p => { const q = mpApply(R, p); return xform([(q[0] + P.off[0]) / 16, (q[1] + P.off[1]) / 16, (q[2] + P.off[2]) / 16]).map(a => a * 16); });
      const [u, v] = c.uv; const f0 = u, f1 = u + d, f2 = u + d + w, f3 = u + d + w + w, f4 = u + d + w + d, f5 = u + d + w + d + w, g0 = v, g1 = v + d, g2 = v + d + h;
      for (const [vi, U0, V0, U1, V1] of [[[5, 4, 0, 1], f1, g0, f2, g1], [[2, 3, 7, 6], f2, g1, f3, g0], [[0, 4, 7, 3], f0, g1, f1, g2], [[1, 0, 3, 2], f1, g1, f2, g2], [[5, 1, 2, 6], f2, g1, f4, g2], [[4, 5, 6, 7], f4, g1, f5, g2]]) {
        const pts = vi.map(i => V[i]);
        // normal from geometry (block space) for shading/AO
        const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const nl = Math.hypot(n[0], n[1], n[2]); if (nl < 1e-9) continue;
        const [nd, dot] = nearestDir([n[0] / nl, n[1] / nl, n[2] / nl]);
        out.push({ p: pts.map(p => p.map(a => Math.round(a * 1e4) / 1e4)), uv: [[U1, V0], [U0, V0], [U0, V1], [U1, V1]], dir: dot > 0.999 ? nd : -1, sdir: nd });
      }
    }
  }
  return out;
}
// split a quad (affine uv) into pieces along 16px texture tiles; returns quads with tile-local uv and tile index
function tileSplitQuads(quads, texW, texH, texPath) {
  const out = [];
  for (const q of quads) {
    const us = q.uv.map(a => a[0]), vs = q.uv.map(a => a[1]);
    const umin = Math.min(...us), umax = Math.max(...us), vmin = Math.min(...vs), vmax = Math.max(...vs);
    if (umax - umin < 1e-6 || vmax - vmin < 1e-6) continue;
    // affine map from (u,v) to position, using vertex 0 and its two neighbours
    const P0 = q.p[0], P1 = q.p[1], P3 = q.p[3], A = q.uv[0], B = q.uv[1], C = q.uv[3];
    const du1 = B[0] - A[0], dv1 = B[1] - A[1], du3 = C[0] - A[0], dv3 = C[1] - A[1]; const det = du1 * dv3 - du3 * dv1; if (Math.abs(det) < 1e-9) continue;
    const posAt = (u, v) => { const a = u - A[0], b = v - A[1]; const s = (a * dv3 - du3 * b) / det, t = (du1 * b - a * dv1) / det; return [0, 1, 2].map(k => P0[k] + s * (P1[k] - P0[k]) + t * (P3[k] - P0[k])); };
    for (let tu = Math.floor(umin / 16); tu * 16 < umax - 1e-6; tu++) for (let tv = Math.floor(vmin / 16); tv * 16 < vmax - 1e-6; tv++) {
      const cu0 = Math.max(umin, tu * 16), cu1 = Math.min(umax, tu * 16 + 16), cv0 = Math.max(vmin, tv * 16), cv1 = Math.min(vmax, tv * 16 + 16);
      if (cu1 - cu0 < 1e-6 || cv1 - cv0 < 1e-6) continue;
      const uv = q.uv.map(([u, v]) => [Math.abs(u - umin) < 1e-6 ? cu0 : cu1, Math.abs(v - vmin) < 1e-6 ? cv0 : cv1]);
      out.push(Object.assign({}, q, { p: uv.map(([u, v]) => posAt(u, v)), uv: uv.map(([u, v]) => [u - tu * 16, v - tv * 16]), tex: texPath + '@' + tu + ',' + tv, tint: -1, cull: -1, shade: true, emit: 0 }));
    }
  }
  return out;
}
const YROT_OF = [180, 0, 90, 270]; // Direction.toYRot for north, south, west, east
const VSpecial = {
  chestParts: [
    { off: [0, 0, 0], cubes: [{ uv: [0, 19], o: [1, 0, 1], s: [14, 10, 14] }] },
    { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [1, 0, 0], s: [14, 5, 14] }] },
    { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [7, -2, 14], s: [2, 4, 1] }] },
  ],
  bedHead: [
    { off: [0, 0, 0], cubes: [{ uv: [0, 0], o: [0, 0, 0], s: [16, 16, 6] }] },
    { off: [0, 0, 0], rot: [Math.PI / 2, 0, Math.PI / 2], cubes: [{ uv: [50, 6], o: [0, 6, 0], s: [3, 3, 3] }] },
    { off: [0, 0, 0], rot: [Math.PI / 2, 0, Math.PI], cubes: [{ uv: [50, 18], o: [-16, 6, 0], s: [3, 3, 3] }] },
  ],
  bedFoot: [
    { off: [0, 0, 0], cubes: [{ uv: [0, 22], o: [0, 0, 0], s: [16, 16, 6] }] },
    { off: [0, 0, 0], rot: [Math.PI / 2, 0, 0], cubes: [{ uv: [50, 0], o: [0, 6, -16], s: [3, 3, 3] }] },
    { off: [0, 0, 0], rot: [Math.PI / 2, 0, Math.PI * 1.5], cubes: [{ uv: [50, 12], o: [-16, 6, -16], s: [3, 3, 3] }] },
  ],
  // vanilla swaps in the Christmas chest on 24-26 December (local time)
  chestTex() { const d = new Date(); return VP.christmas && d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26 ? 'entity/chest/christmas' : 'entity/chest/normal'; },
  chestQuads(facing, def) { // ChestRenderer: rotate around the block centre by -toYRot(facing)
    const yr = YROT_OF[facing] * Math.PI / 180;
    return tileSplitQuads(bakeModelParts(this.chestParts, (p) => { const q = rotPoint([p[0], p[1], p[2]], 'y', -yr, [0.5, 0.5, 0.5], false); return q; }), 64, 64, def && def.chestTex && TEX.index[def.chestTex + '@0,0'] !== undefined ? def.chestTex : this.chestTex());
  },
  bedQuads(facing, head, zOff = 0) { // BedRenderer.renderPiece: T(0,0.5625,0) Rx(90) T(.5,.5,.5) Rz(180+yRot) T(-.5,-.5,-.5)
    const yr = (180 + YROT_OF[facing]) * Math.PI / 180;
    const xf = (p) => { let q = rotPoint([p[0], p[1], p[2]], 'z', yr, [0.5, 0.5, 0.5], false); q = rotPoint(q, 'x', Math.PI / 2, [0, 0, 0], false); return [q[0], q[1] + 0.5625, q[2] + zOff]; };
    return tileSplitQuads(bakeModelParts(head ? this.bedHead : this.bedFoot, xf), 64, 64, 'entity/bed/red');
  },
  // register 4x4 tiles of a 64x64 entity sheet as texture layers
  // The texture array holds at most 2048 layers (MAX_ARRAY_TEXTURE_LAYERS on most GPUs), so a tile that is empty or the
  // same as one already registered shares that tile's layer instead of taking a new one. opts.only limits the tiles,
  // opts.noDedupe keeps every tile its own layer (for sheets that are redrawn at run time).
  registerTiles(path, canvas, sheet = 64, opts = {}) {
    const n = sheet / 16; const k = canvas.width / sheet; const S = Math.round(16 * k); const x = canvas.getContext('2d', { willReadFrequently: true });
    const D = TEX._tileDedupe || (TEX._tileDedupe = new Map());
    for (let tu = 0; tu < n; tu++) for (let tv = 0; tv < n; tv++) {
      if (opts.only && !opts.only.some(([a, b]) => a === tu && b === tv)) continue;
      const name = path + '@' + tu + ',' + tv; const img = x.getImageData(tu * S, tv * S, S, S);
      if (!opts.noDedupe && TEX.index[name] === undefined) {
        const d = img.data; let a = 0, h = d.length; for (let i = 3; i < d.length; i += 4) a |= d[i];
        if (a) for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0; else h = 'empty' + d.length;
        const list = D.get(h) || []; let canon = null;
        for (const c of list) { const ci = TEX.index[c]; const cs = TEX.src[c]; if (ci === undefined || TEX.names[ci] !== c || !cs) continue; const cd = cs.frames[0].data; if (cd.length !== d.length) continue; let same = true; for (let i = 0; i < d.length; i++) if (cd[i] !== d[i]) { same = false; break; } if (same) { canon = c; break; } }
        if (canon) { TEX.index[name] = TEX.index[canon]; TEX.kind[name] = 'block'; continue; }
        list.push(name); D.set(h, list);
      }
      texReg(name, 'block'); TEX.src[name] = { frames: [img], frametime: 1 };
    }
  },
  entry(def, v) {
    const m = v >>> META_SHIFT; let q;
    if (CHEST_LIKE[def.id]) q = this.chestQuads(m & 3, def);
    else q = this.bedQuads(m & 3, !!(m & 4));
    for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    return { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: true };
  },
};
