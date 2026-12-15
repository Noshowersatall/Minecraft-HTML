// ===== Non-cube block models (boxes) and collision shapes =====
const FACE_ROT_Y = [3, 2, 0, 1, 4, 5]; // face index after a 90deg clockwise turn (seen from above): N->E, S->W, W->N, E->S
function rotBoxY(b, q) {
  for (let k = 0; k < q; k++) {
    const f = b.from, t = b.to;
    // (x,z) -> (16 - z, x)
    const ax = 16 - f[2], bx = 16 - t[2];
    b.from = [Math.min(ax, bx), f[1], Math.min(f[0], t[0])];
    b.to = [Math.max(ax, bx), t[1], Math.max(f[0], t[0])];
    const nf = new Array(6);
    for (let d = 0; d < 6; d++) nf[FACE_ROT_Y[d]] = b.faces[d];
    if (nf[5]) nf[5] = Object.assign({}, nf[5], { rot: ((nf[5].rot || 0) + 1) & 3 });
    if (nf[4]) nf[4] = Object.assign({}, nf[4], { rot: ((nf[4].rot || 0) + 3) & 3 });
    b.faces = nf;
  }
  return b;
}
// rotate about X so that north(-Z) points up (+Y): (y,z) -> (16 - z, y)
function rotBoxUp(b) {
  const f = b.from, t = b.to;
  const ay = 16 - f[2], by = 16 - t[2];
  b.from = [f[0], Math.min(ay, by), Math.min(f[1], t[1])];
  b.to = [t[0], Math.max(ay, by), Math.max(f[1], t[1])];
  const nf = new Array(6); // N->Up, Up->S, S->Down, Down->N
  nf[5] = b.faces[0]; nf[1] = b.faces[5]; nf[4] = b.faces[1]; nf[0] = b.faces[4];
  nf[2] = b.faces[2] && Object.assign({}, b.faces[2], { rot: ((b.faces[2].rot || 0) + 1) & 3 });
  nf[3] = b.faces[3] && Object.assign({}, b.faces[3], { rot: ((b.faces[3].rot || 0) + 3) & 3 });
  if (nf[1]) nf[1] = Object.assign({}, nf[1], { rot: ((nf[1].rot || 0) + 2) & 3 });
  b.faces = nf; b.from = b.from.map(v => v); return b;
}
function rotBoxDown(b) { rotBoxUp(b); rotBoxUp(b); return rotBoxUp(b); }
const FACING_Q = [0, 2, 3, 1]; // quarter turns from north for facing n,s,w,e
function orient(b, facing) { if (facing < 4) return rotBoxY(b, FACING_Q[facing]); if (facing === 5) return rotBoxUp(b); return rotBoxDown(b); }
function TL(n) { return TEX.index[n] !== undefined ? TEX.index[n] : 0; }
function allFaces(layer, extra) { const f = []; for (let d = 0; d < 6; d++) f.push(Object.assign({ layer }, extra || {})); return f; }
function texOf(def, key) { const t = def.tex; return typeof t === 'string' ? t : (t[key] || t.side || t.top); }

function blockBoxes(def, v, get) {
  const meta = v >>> META_SHIFT;
  const id = def.id;
  const out = [];
  const box = (from, to, faces, extra) => { const b = Object.assign({ from: from.slice(), to: to.slice(), faces }, extra || {}); out.push(b); return b; };
  if (CHEST_LIKE[id]) {
    const top = TL(id === BID.chest ? 'chest_top' : def.tex.top), side = TL(id === BID.chest ? 'chest_side' : def.tex.side), front = TL(id === BID.chest ? 'chest_front' : def.tex.front);
    orient(box([1, 0, 1], [15, 14, 15], [{ layer: front, uv: [1, 2, 15, 16] }, { layer: side, uv: [1, 2, 15, 16] }, { layer: side, uv: [1, 2, 15, 16] }, { layer: side, uv: [1, 2, 15, 16] }, { layer: top }, { layer: top }]), meta & 3);
  } else if (def.snowLayer) {
    const h = 2 * ((meta & 7) + 1);
    box([0, 0, 0], [16, h, 16], allFaces(TL('snow')), { cullOuter: true });
  } else if (id === BID.cactus) {
    const s = TL('cactus_side');
    box([1, 0, 1], [15, 16, 15], [{ layer: s, uv: [0, 0, 16, 16] }, { layer: s, uv: [0, 0, 16, 16] }, { layer: s, uv: [0, 0, 16, 16] }, { layer: s, uv: [0, 0, 16, 16] }, null, null]);
    box([0, 0, 0], [16, 16, 16], [null, null, null, null, { layer: TL('cactus_bottom') }, { layer: TL('cactus_top') }], { cullOuter: true });
  } else if (id === BID.dirt_path) {
    const top = TL('dirt_path_top'), side = TL('dirt_path_side'), dirt = TL('dirt');
    box([0, 0, 0], [16, 15, 16], [{ layer: side, uv: [0, 1, 16, 16] }, { layer: side, uv: [0, 1, 16, 16] }, { layer: side, uv: [0, 1, 16, 16] }, { layer: side, uv: [0, 1, 16, 16] }, { layer: dirt }, { layer: top }], { cullOuter: true });
  } else if (id === BID.farmland) {
    const top = TL((meta & 7) === 7 ? 'farmland_moist' : 'farmland'), dirt = TL('dirt');
    box([0, 0, 0], [16, 15, 16], [{ layer: dirt }, { layer: dirt }, { layer: dirt }, { layer: dirt }, { layer: dirt }, { layer: top }], { cullOuter: true });
  } else if (def.slab) {
    const t = def.tex;
    const top = TL(typeof t === 'string' ? t : t.top), bot = TL(typeof t === 'string' ? t : t.bottom), side = TL(typeof t === 'string' ? t : t.side);
    const f = [{ layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: bot }, { layer: top }];
    if (meta === 2) box([0, 0, 0], [16, 16, 16], f, { cullOuter: true });
    else if (meta === 1) box([0, 8, 0], [16, 16, 16], f, { cullOuter: true });
    else box([0, 0, 0], [16, 8, 16], f, { cullOuter: true });
  } else if (def.stairs) {
    const L = TL(def.tex); const up = meta & 4;
    box(up ? [0, 8, 0] : [0, 0, 0], up ? [16, 16, 16] : [16, 8, 16], allFaces(L), { cullOuter: true });
    orient(box(up ? [0, 0, 0] : [0, 8, 0], up ? [16, 8, 8] : [16, 16, 8], allFaces(L), { cullOuter: true }), meta & 3);
  } else if (def.fence) {
    const L = TL(def.tex);
    box([6, 0, 6], [10, 16, 10], allFaces(L));
    for (let d = 0; d < 4; d++) {
      if (!connectsFence(def, get(DIRS[d][0], 0, DIRS[d][2]), d)) continue;
      for (const [y0, y1] of [[6, 9], [12, 15]]) orient(box([7, y0, 0], [9, y1, 6], allFaces(L)), d);
    }
  } else if (def.wall) {
    const L = TL(def.tex);
    box([4, 0, 4], [12, 16, 12], allFaces(L), { cullOuter: true });
    const up = BLOCKS[get(0, 1, 0) & ID_MASK];
    for (let d = 0; d < 4; d++) {
      if (!connectsWall(get(DIRS[d][0], 0, DIRS[d][2]), d)) continue;
      orient(box([5, 0, 0], [11, up.wall || (up.fullCube && up.opaque) ? 16 : 14, 4], allFaces(L), { cullOuter: true }), d);
    }
  } else if (def.pane) {
    const L = TL(def.tex); const edge = TL(def.id === BID.glass_pane ? 'glass_pane_top' : def.tex);
    const conns = [0, 1, 2, 3].map(d => connectsPane(get(DIRS[d][0], 0, DIRS[d][2]), d));
    const pf = () => [{ layer: L }, { layer: L }, { layer: L }, { layer: L }, { layer: edge, uv: [7, 0, 9, 16] }, { layer: edge, uv: [7, 0, 9, 16] }];
    const post = box([7, 0, 7], [9, 16, 9], pf());
    if (!conns.some(Boolean)) post.faces = [{ layer: L, uv: [7, 0, 9, 16] }, { layer: L, uv: [7, 0, 9, 16] }, { layer: L, uv: [7, 0, 9, 16] }, { layer: L, uv: [7, 0, 9, 16] }, { layer: edge, uv: [7, 7, 9, 9] }, { layer: edge, uv: [7, 7, 9, 9] }];
    for (let d = 0; d < 4; d++) if (conns[d]) { const b = box([7, 0, 0], [9, 16, 7], [{ layer: edge, uv: [7, 0, 9, 16] }, null, { layer: L, uv: [0, 0, 7, 16] }, { layer: L, uv: [9, 0, 16, 16] }, { layer: edge, uv: [7, 0, 9, 7] }, { layer: edge, uv: [7, 0, 9, 7] }]); orient(b, d); }
  } else if (def.gate) {
    const L = TL(def.tex); const f = meta & 3, open = meta & 4;
    const parts = [box([0, 5, 7], [2, 16, 9], allFaces(L)), box([14, 5, 7], [16, 16, 9], allFaces(L))];
    if (!open) { parts.push(box([2, 6, 7], [14, 9, 9], allFaces(L)), box([2, 12, 7], [14, 15, 9], allFaces(L)), box([6, 9, 7], [10, 12, 9], allFaces(L))); }
    else { for (const x0 of [0, 14]) { parts.push(box([x0, 6, 9], [x0 + 2, 9, 13], allFaces(L)), box([x0, 12, 9], [x0 + 2, 15, 13], allFaces(L)), box([x0, 9, 13], [x0 + 2, 12, 15], allFaces(L))); } }
    for (const q of parts) orient(q, f);
  } else if (def.carpet) {
    box([0, 0, 0], [16, 1, 16], allFaces(TL(def.tex)), { cullOuter: true });
  } else if (def.lantern) {
    const L = TL('lantern'); const hang = meta & 1; const y0 = hang ? 1 : 0;
    box([5, y0, 5], [11, y0 + 7, 11], [{ layer: L, uv: [0, 2, 6, 9] }, { layer: L, uv: [0, 2, 6, 9] }, { layer: L, uv: [0, 2, 6, 9] }, { layer: L, uv: [0, 2, 6, 9] }, { layer: L, uv: [0, 9, 6, 15] }, { layer: L, uv: [0, 9, 6, 15] }]);
    box([6, y0 + 7, 6], [10, y0 + 9, 10], [{ layer: L, uv: [1, 0, 5, 2] }, { layer: L, uv: [1, 0, 5, 2] }, { layer: L, uv: [1, 0, 5, 2] }, { layer: L, uv: [1, 0, 5, 2] }, null, { layer: L, uv: [1, 10, 5, 14] }]);
    if (hang) box([7.5, 10, 7.5], [8.5, 16, 8.5], [{ layer: L, uv: [11, 1, 12, 7] }, { layer: L, uv: [11, 1, 12, 7] }, { layer: L, uv: [11, 1, 12, 7] }, { layer: L, uv: [11, 1, 12, 7] }, null, null]);
  } else if (def.campfire) {
    const L = TL('campfire_log'); const F = TL('fire_0');
    box([1, 0, 0], [5, 4, 16], allFaces(L)); box([11, 0, 0], [15, 4, 16], allFaces(L));
    box([0, 3, 1], [16, 7, 5], allFaces(L)); box([0, 3, 11], [16, 7, 15], allFaces(L));
    if (!(meta & 1)) { const fb = box([3, 1, 8], [13, 15, 8], [{ layer: F, double: true }, null, null, null, null, null]); const fb2 = box([8, 1, 3], [8, 15, 13], [null, null, { layer: F, double: true }, null, null, null]); fb.lit = fb2.lit = true; }
  } else if (id === BID.lever) {
    const attach = meta & 7, on = meta & 8;
    const base = TL('cobblestone'), handle = TL('lever');
    const parts = [box([5, 0, 4], [11, 3, 12], allFaces(base))];
    const h = box([7, 1, 7], [9, 11, 9], [{ layer: handle, uv: [7, 6, 9, 16] }, { layer: handle, uv: [7, 6, 9, 16] }, { layer: handle, uv: [7, 6, 9, 16] }, { layer: handle, uv: [7, 6, 9, 16] }, null, { layer: handle, uv: [7, 6, 9, 8] }]);
    const tilt = (on ? -1 : 1) * Math.PI / 4;
    h.rot = (p) => { const y = p[1] - 1, z = p[2] - 8; return [p[0], 1 + y * Math.cos(tilt) - z * Math.sin(tilt), 8 + y * Math.sin(tilt) + z * Math.cos(tilt)]; };
    if (attach < 4) wallMount(out, attach); else if (attach === 5) ceilingMount(out);
  } else if (def.redstone === 'button') {
    const L = TL(def.tex); const attach = meta & 7, pressed = meta & 8;
    box([5, 0, 6], [11, pressed ? 1 : 2, 10], allFaces(L));
    if (attach < 4) wallMount(out, attach); else if (attach === 5) ceilingMount(out);
  } else if (def.redstone === 'plate') {
    const L = TL(def.tex); box([1, 0, 1], [15, (meta & 1) ? 0.5 : 1, 15], allFaces(L));
  } else if (id === BID.repeater) {
    const on = meta & 16; const delay = ((meta >> 2) & 3) + 1;
    const top = TL(on ? 'repeater_on' : 'repeater'), side = TL('smooth_stone');
    const b = box([0, 0, 0], [16, 2, 16], [{ layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: top }], { cullOuter: true });
    const tl = TL(on ? 'redstone_torch' : 'redstone_torch_off');
    const tf = (z0) => [{ layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, null, { layer: tl, uv: [7, 6, 9, 8] }];
    const t1 = box([7, 2, 2], [9, 7, 4], tf()); // front torch (toward facing / output)
    const mz = 6 + (delay - 1) * 2;
    const t2 = box([7, 2, mz], [9, 7, mz + 2], tf());
    // model is built pointing north (output toward -Z)
    for (const q of [b, t1, t2]) orient(q, meta & 3);
  } else if (id === BID.ladder) {
    const L = TL('ladder');
    // attached to the wall in direction "facing" (block is on the opposite side of that wall). model: on south wall (z=16) when facing north
    const b = box([0, 0, 15.2], [16, 16, 16], [{ layer: L, double: true }, null, null, null, null, null]);
    orient(b, OPP[meta & 3]);
  } else if (def.door) {
    const upper = meta & 8, open = meta & 4, hinge = meta & 16, facing = meta & 3;
    const L = TL(upper ? def.tex.top : def.tex.bottom);
    let edge = OPP[facing];
    if (open) edge = hinge ? rotFacingCW(edge, 3) : rotFacingCW(edge, 1);
    const f = allFaces(L);
    const b = box([0, 0, 13], [16, 16, 16], f); // panel on south edge for edge=south(1)
    orient(b, OPP[edge]);
  } else if (def.trapdoor) {
    const L = TL(def.tex); const open = meta & 4, top = meta & 8, facing = meta & 3;
    if (!open) box(top ? [0, 13, 0] : [0, 0, 0], top ? [16, 16, 16] : [16, 3, 16], allFaces(L));
    else orient(box([0, 0, 13], [16, 16, 16], allFaces(L)), facing);
  } else if (def.bed) {
    const head = meta & 4; const top = TL('bed_top'), side = TL('bed_side'), end = TL('bed_end'), plank = TL('oak_planks');
    const b = box([0, 3, 0], [16, 9, 16], [{ layer: head ? end : side, uv: [0, 7, 16, 13] }, { layer: head ? side : end, uv: [0, 7, 16, 13] }, { layer: side, uv: [0, 7, 16, 13] }, { layer: side, uv: [0, 7, 16, 13] }, { layer: plank }, { layer: top, rot: head ? 0 : 2 }]);
    const legs = head ? [[0, 0], [13, 0]] : [[0, 13], [13, 13]];
    const lb = legs.map(([lx, lz]) => box([lx, 0, lz], [lx + 3, 3, lz + 3], allFaces(plank)));
    for (const q of [b, ...lb]) orient(q, meta & 3);
  } else if (def.piston) {
    const facing = meta & 7, ext = meta & 8;
    const top = TL(texOf(def, 'top')), side = TL('piston_side'), bottom = TL('piston_bottom'), inner = TL('piston_inner');
    // model facing north: front = face 0
    const sideF = { layer: side, rot: 2 };
    let b;
    if (!ext) b = box([0, 0, 0], [16, 16, 16], [{ layer: top }, { layer: bottom }, Object.assign({}, sideF, { rot: 3 }), Object.assign({}, sideF, { rot: 1 }), Object.assign({}, sideF, { rot: 0 }), Object.assign({}, sideF, { rot: 2 })], { cullOuter: true });
    else b = box([0, 0, 4], [16, 16, 16], [{ layer: inner }, { layer: bottom }, { layer: side, rot: 3, uv: [4, 0, 16, 16] }, { layer: side, rot: 1, uv: [0, 0, 12, 16] }, { layer: side, rot: 0, uv: [0, 4, 16, 16] }, { layer: side, rot: 2, uv: [0, 0, 16, 12] }]);
    orient(b, facing);
  } else if (id === BID.enchanting_table) {
    box([0, 0, 0], [16, 12, 16], [{ layer: TL('enchanting_table_side'), uv: [0, 4, 16, 16] }, { layer: TL('enchanting_table_side'), uv: [0, 4, 16, 16] }, { layer: TL('enchanting_table_side'), uv: [0, 4, 16, 16] }, { layer: TL('enchanting_table_side'), uv: [0, 4, 16, 16] }, { layer: TL('enchanting_table_bottom') }, { layer: TL('enchanting_table_top') }], { cullOuter: true });
  } else if (def.anvil) {
    const S = TL('anvil'), Tp = TL(def.tex.top);
    const parts = [box([2, 0, 2], [14, 4, 14], allFaces(S)), box([4, 4, 3], [12, 5, 13], allFaces(S)), box([6, 5, 4], [10, 10, 12], allFaces(S)),
      box([3, 10, 0], [13, 16, 16], [{ layer: S }, { layer: S }, { layer: S }, { layer: S }, { layer: S }, { layer: Tp, rot: 1 }])];
    for (const q of parts) orient(q, meta & 3);
  } else if (def.hopper) {
    const O = TL('hopper_outside'), I = TL('hopper_inside'), Tp = TL('hopper_top');
    box([0, 10, 0], [16, 11, 16], [{ layer: O }, { layer: O }, { layer: O }, { layer: O }, { layer: O }, { layer: I }]);
    box([0, 11, 0], [2, 16, 16], [{ layer: O }, { layer: O }, { layer: O }, { layer: I }, null, { layer: Tp }]);
    box([14, 11, 0], [16, 16, 16], [{ layer: O }, { layer: O }, { layer: I }, { layer: O }, null, { layer: Tp }]);
    box([2, 11, 0], [14, 16, 2], [{ layer: O }, { layer: I }, null, null, null, { layer: Tp }]);
    box([2, 11, 14], [14, 16, 16], [{ layer: I }, { layer: O }, null, null, null, { layer: Tp }]);
    box([4, 4, 4], [12, 10, 12], allFaces(O));
    const f = meta & 7;
    if (f === 4) box([6, 0, 6], [10, 4, 10], allFaces(O)); else orient(box([6, 4, 0], [10, 8, 4], allFaces(O)), f);
  } else if (id === BID.comparator) {
    const on = meta & 8, sub = meta & 4;
    const top = TL(on ? 'comparator_on' : 'comparator'), side = TL('smooth_stone');
    const b = box([0, 0, 0], [16, 2, 16], [{ layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: top }], { cullOuter: true });
    const tf = (lit) => { const tl = TL(lit ? 'redstone_torch' : 'redstone_torch_off'); return [{ layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, { layer: tl, uv: [7, 6, 9, 11] }, null, { layer: tl, uv: [7, 6, 9, 8] }]; };
    const parts = [b, box([4, 2, 11], [6, 7, 13], tf(on)), box([10, 2, 11], [12, 7, 13], tf(on)), box([7, 2, 2], [9, sub ? 5 : 4, 4], tf(sub))];
    for (const q of parts) orient(q, meta & 3);
  } else if (def.rail) {
    const shape = def.rail === 'normal' ? (meta & 15) : (meta & 7); const on = def.rail !== 'normal' && (meta & 8);
    const curved = shape >= 6;
    const L = TL(curved ? 'rail_corner' : (on ? def.tex + '_on' : def.tex));
    const rot = curved ? [0, 1, 2, 3][shape - 6] : (shape === 1 || shape === 2 || shape === 3 ? 1 : 0);
    const q = box([0, 1, 0], [16, 1, 16], [null, null, null, null, null, { layer: L, rot, double: true }]);
    if (shape >= 2 && shape <= 5) { // ascending: lift the quad towards the high side
      q.rot = (p) => { const [x, y, z] = p; const lift = shape === 2 ? x : shape === 3 ? 16 - x : shape === 4 ? 16 - z : z; return [x, y + lift, z]; };
    }
  } else if (def.pistonHead) {
    const facing = meta & 7, sticky = meta & 8;
    const top = TL(sticky ? 'piston_top_sticky' : 'piston_top'), side = TL('piston_side'), plank = TL('piston_top');
    const b1 = box([0, 0, 0], [16, 16, 4], [{ layer: top }, { layer: plank }, { layer: side, uv: [0, 0, 16, 4], rot: 3 }, { layer: side, uv: [0, 0, 16, 4], rot: 1 }, { layer: side, uv: [0, 0, 16, 4] }, { layer: side, uv: [0, 0, 16, 4], rot: 2 }]);
    const b2 = box([6, 6, 4], [10, 10, 16], allFaces(side, { uv: [0, 0, 16, 4] }));
    orient(b1, facing); orient(b2, facing);
  }
  return out;
}
function connectsFence(def, nv, d) {
  const nd = BLOCKS[nv & ID_MASK];
  if (nd.fence) return !!def.fence && (nd.name.includes('nether') === def.name.includes('nether'));
  if (nd.gate) { const f = (nv >>> META_SHIFT) & 3; return (f === 0 || f === 1) ? (d === 2 || d === 3) : (d === 0 || d === 1); }
  return nd.fullCube && nd.opaque && !nd.leaves;
}
function connectsWall(nv, d) { const nd = BLOCKS[nv & ID_MASK]; if (nd.wall || nd.pane) return true; if (nd.gate) { const f = (nv >>> META_SHIFT) & 3; return (f === 0 || f === 1) ? (d === 2 || d === 3) : (d === 0 || d === 1); } return nd.fullCube && nd.opaque && !nd.leaves; }
function connectsPane(nv, d) { const nd = BLOCKS[nv & ID_MASK]; return nd.pane || nd.wall || (nd.fullCube && (nd.opaque || nd.name === 'glass' || nd.name.endsWith('_stained_glass')) && !nd.leaves); }
function rotFacingCW(f, q) { const ring = [0, 3, 1, 2]; let i = ring.indexOf(f); return ring[(i + q) % 4]; }
// attach: 0..3 = on wall, button/lever sticks out toward facing (n,s,w,e) from the wall behind it
function wallMount(boxes, facing) {
  for (const b of boxes) {
    // floor model -> rotate so floor (-Y) becomes the south wall (+Z) for facing north
    const rot0 = b.rot;
    const f = b.from, t = b.to;
    // (y, z) -> (z, 16 - y)
    b.from = [f[0], Math.min(f[2], t[2]), 16 - t[1]]; b.to = [t[0], Math.max(f[2], t[2]), 16 - f[1]];
    const nf = new Array(6); nf[1] = b.faces[4]; nf[0] = b.faces[5]; nf[5] = b.faces[1]; nf[4] = b.faces[0]; nf[2] = b.faces[2]; nf[3] = b.faces[3];
    b.faces = nf;
    if (rot0) { b.rot = (p) => { const q = rot0([p[0], 16 - p[2], p[1]]); return [q[0], q[2], 16 - q[1]]; }; }
    orient(b, facing);
    if (b.rot && facing !== 0) { const r1 = b.rot; const q = FACING_Q[facing]; b.rot = (p) => { let a = [p[0], p[1], p[2]]; for (let k = 0; k < (4 - q) % 4; k++) a = [a[2], a[1], 16 - a[0]]; a = r1(a); for (let k = 0; k < q; k++) a = [16 - a[2], a[1], a[0]]; return a; }; }
  }
}
function ceilingMount(boxes) { for (const b of boxes) { const f = b.from, t = b.to; b.from = [f[0], 16 - t[1], f[2]]; b.to = [t[0], 16 - f[1], t[2]]; const nf = b.faces.slice(); nf[4] = b.faces[5]; nf[5] = b.faces[4]; b.faces = nf; if (b.rot) { const r0 = b.rot; b.rot = (p) => { const q = r0([p[0], 16 - p[1], p[2]]); return [q[0], 16 - q[1], q[2]]; }; } } }

// Collision boxes in block units [x0,y0,z0,x1,y1,z1]
const FULL_BOX = [[0, 0, 0, 1, 1, 1]];
function blockCollision(v, get) {
  const id = v & ID_MASK; if (!id) return null;
  const def = BLOCKS[id]; const meta = v >>> META_SHIFT;
  if (def.model === 'cube') { if (!def.solid) return null; if (def.collideHeight) return [[0, 0, 0, 1, def.collideHeight, 1]]; return FULL_BOX; }
  if (def.model !== 'boxes') return null;
  const s = 1 / 16;
  if (CHEST_LIKE[id]) return [[s, 0, s, 1 - s, 14 * s, 1 - s]];
  if (def.snowLayer) { const l = meta & 7; return l === 0 ? null : [[0, 0, 0, 1, l * 2 * s, 1]]; }
  if (id === BID.cactus) return [[s, 0, s, 1 - s, 15 * s, 1 - s]];
  if (id === BID.farmland || id === BID.dirt_path) return [[0, 0, 0, 1, 15 * s, 1]];
  if (def.slab) return meta === 2 ? FULL_BOX : meta === 1 ? [[0, 0.5, 0, 1, 1, 1]] : [[0, 0, 0, 1, 0.5, 1]];
  if (def.stairs) {
    const up = meta & 4; const f = meta & 3;
    const half = up ? [0, 0, 0, 1, 0.5, 1] : [0, 0.5, 0, 1, 1, 1];
    const base = up ? [0, 0.5, 0, 1, 1, 1] : [0, 0, 0, 1, 0.5, 1];
    if (f === 0) half[5] = 0.5; else if (f === 1) half[2] = 0.5; else if (f === 2) half[3] = 0.5; else half[0] = 0.5;
    return [base, half];
  }
  if (def.fence || def.wall || def.pane) {
    const lo = def.fence ? 6 : def.wall ? 4 : 7, hi = 16 - lo, H = def.pane ? 1 : 1.5;
    const conn = def.fence ? (nv, d) => connectsFence(def, nv, d) : def.wall ? connectsWall : connectsPane;
    const r = [[lo * s, 0, lo * s, hi * s, H, hi * s]];
    for (let d = 0; d < 4; d++) {
      const nv = get ? get(DIRS[d][0], 0, DIRS[d][2]) : 0;
      if (!conn(nv, d)) continue;
      const b = [lo * s, 0, lo * s, hi * s, H, hi * s];
      if (d === 0) b[2] = 0; else if (d === 1) b[5] = 1; else if (d === 2) b[0] = 0; else b[3] = 1;
      r.push(b);
    }
    return r;
  }
  if (id === BID.repeater || id === BID.comparator) return [[0, 0, 0, 1, 2 * s, 1]];
  if (id === BID.enchanting_table) return [[0, 0, 0, 1, 12 * s, 1]];
  if (def.anvil) { const ns = (meta & 3) < 2; return [[2 * s, 0, 2 * s, 14 * s, 4 * s, 14 * s], ns ? [3 * s, 4 * s, 4 * s, 13 * s, 10 * s, 12 * s] : [4 * s, 4 * s, 3 * s, 12 * s, 10 * s, 13 * s], ns ? [3 * s, 10 * s, 0, 13 * s, 1, 1] : [0, 10 * s, 3 * s, 1, 1, 13 * s]]; }
  if (def.hopper) return [[0, 10 * s, 0, 1, 11 * s, 1], [0, 11 * s, 0, 2 * s, 1, 1], [14 * s, 11 * s, 0, 1, 1, 1], [2 * s, 11 * s, 0, 14 * s, 1, 2 * s], [2 * s, 11 * s, 14 * s, 14 * s, 1, 1], [4 * s, 4 * s, 4 * s, 12 * s, 10 * s, 12 * s]];
  if (def.gate) { if (meta & 4) return null; const f = meta & 3; return [(f === 0 || f === 1) ? [0, 0, 6 * s, 1, 1.5, 10 * s] : [6 * s, 0, 0, 10 * s, 1.5, 1]]; }
  if (def.carpet) return [[0, 0, 0, 1, s, 1]];
  if (def.lantern) { const y0 = (meta & 1) ? s : 0; return [[5 * s, y0, 5 * s, 11 * s, y0 + 9 * s, 11 * s]]; }
  if (def.campfire) return [[0, 0, 0, 1, 7 * s, 1]];
  if (id === BID.ladder) { const f = meta & 3; return [[[0, 0, 13 * s, 1, 1, 1], [0, 0, 0, 1, 1, 3 * s], [13 * s, 0, 0, 1, 1, 1], [0, 0, 0, 3 * s, 1, 1]][f]]; }
  if (def.door) {
    const open = meta & 4, hinge = meta & 16, facing = meta & 3;
    let edge = OPP[facing]; if (open) edge = hinge ? rotFacingCW(edge, 3) : rotFacingCW(edge, 1);
    return [edgeBox(edge, 3 * s)];
  }
  if (def.trapdoor) {
    const open = meta & 4, top = meta & 8, facing = meta & 3;
    if (!open) return [top ? [0, 13 * s, 0, 1, 1, 1] : [0, 0, 0, 1, 3 * s, 1]];
    return [edgeBox(OPP[facing], 3 * s)];
  }
  if (def.bed) return [[0, 0, 0, 1, 9 * s, 1]];
  if (def.piston) {
    if (!(meta & 8)) return FULL_BOX;
    const f = meta & 7; const b = [0, 0, 0, 1, 1, 1];
    if (f === 0) b[2] = 4 * s; else if (f === 1) b[5] = 12 * s; else if (f === 2) b[0] = 4 * s; else if (f === 3) b[3] = 12 * s; else if (f === 4) b[1] = 4 * s; else b[4] = 12 * s;
    return [b];
  }
  if (def.pistonHead) {
    const f = meta & 7; const b = [0, 0, 0, 1, 1, 1];
    if (f === 0) b[5] = 4 * s; else if (f === 1) b[2] = 12 * s; else if (f === 2) b[3] = 4 * s; else if (f === 3) b[0] = 12 * s; else if (f === 4) b[4] = 4 * s; else b[1] = 12 * s;
    return [b];
  }
  return null;
}
function edgeBox(edge, t) {
  switch (edge) { case 0: return [0, 0, 0, 1, 1, t]; case 1: return [0, 0, 1 - t, 1, 1, 1]; case 2: return [0, 0, 0, t, 1, 1]; default: return [1 - t, 0, 0, 1, 1, 1]; }
}
// Selection (outline) shape: like collision but includes non-colliding blocks
function blockSelectionBoxes(v, get) {
  const id = v & ID_MASK; if (!id) return null;
  const def = BLOCKS[id]; const meta = v >>> META_SHIFT; const s = 1 / 16;
  if (def.fluid || def.fire) return null;
  const c = blockCollision(v, get);
  if (c && !def.fence && !def.wall && !def.gate && !def.hopper) return c;
  if (def.wall) return [[4 * s, 0, 4 * s, 12 * s, 1, 12 * s]];
  if (def.fence) return [[6 * s, 0, 6 * s, 10 * s, 1, 10 * s]];
  if (def.gate) { const f = meta & 3; return [(f === 0 || f === 1) ? [0, 5 * s, 6 * s, 1, 1, 10 * s] : [6 * s, 5 * s, 0, 10 * s, 1, 1]]; }
  if (def.fire) return null;
  if (def.model === 'cross') return def.flower || def.sapling ? [[5 * s, 0, 5 * s, 11 * s, (def.sapling ? 12 : 10) * s, 11 * s]] : [[2 * s, 0, 2 * s, 14 * s, (def.id === BID.sugar_cane ? 16 : 13) * s, 14 * s]];
  if (def.model === 'crop') return [[0, 0, 0, 1, (2 + Math.min(meta, 7) * 2) * s, 1]];
  if (def.model === 'torch') { const w = meta & 7; if (!w) return [[6 * s, 0, 6 * s, 10 * s, 10 * s, 10 * s]]; const d = DIRS[w - 1]; const cx = 0.5 + d[0] * 0.34, cz = 0.5 + d[2] * 0.34; return [[cx - 2.5 * s, 3 * s, cz - 2.5 * s, cx + 2.5 * s, 13 * s, cz + 2.5 * s]]; }
  if (def.model === 'wire') return [[0, 0, 0, 1, s, 1]];
  if (def.rail) { const sh = def.rail === 'normal' ? meta & 15 : meta & 7; return [[0, 0, 0, 1, (sh >= 2 && sh <= 5 ? 8 : 2) * s, 1]]; }
  if (def.hopper) return [[0, 10 * s, 0, 1, 1, 1], [4 * s, 4 * s, 4 * s, 12 * s, 10 * s, 12 * s]];
  if (def.snowLayer) return [[0, 0, 0, 1, ((meta & 7) + 1) * 2 * s, 1]];
  if (def.redstone === 'plate') return [[s, 0, s, 15 * s, s, 15 * s]];
  if (def.redstone === 'button' || id === BID.lever) {
    const attach = meta & 7; const isLever = id === BID.lever;
    const b = isLever ? [5 * s, 0, 4 * s, 11 * s, 6 * s, 12 * s] : [5 * s, 0, 6 * s, 11 * s, 2 * s, 10 * s];
    if (attach === 4) return [b];
    if (attach === 5) return [[b[0], 1 - b[4], b[2], b[3], 1 - b[1], b[5]]];
    // wall: rotate floor box to wall
    const w = [b[0], b[2], 1 - b[4], b[3], b[5], 1 - b[1]]; // facing north (on south wall)
    return [rotAABB(w, attach)];
  }
  if (def.model === 'portal') return (meta & 3) === 2 ? [[6 * s, 0, 0, 10 * s, 1, 1]] : [[0, 0, 6 * s, 1, 1, 10 * s]];
  return FULL_BOX;
}
function rotAABB(b, facing) {
  let [x0, y0, z0, x1, y1, z1] = b;
  const q = FACING_Q[facing];
  for (let k = 0; k < q; k++) { const nx0 = 1 - z1, nx1 = 1 - z0; z0 = x0; z1 = x1; x0 = nx0; x1 = nx1; }
  return [x0, y0, z0, x1, y1, z1];
}
