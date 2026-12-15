// ===== Signs and hanging signs =====
// StandingSignBlock / WallSignBlock / CeilingHangingSignBlock / WallHangingSignBlock, SignBlockEntity (front and back
// text: four lines, a dye colour, glowing), SignRenderer / HangingSignRenderer (the board from entity/signs/<wood>.png
// and entity/signs/hanging/<wood>.png, meshed with the chunk; the text drawn on top), SignEditScreen. Dye recolours the
// side you look at, a glow ink sac makes it glow, an ink sac undoes that. Waxing needs honeycomb, which the game does not
// have (no bees), so signs can always be edited.
const SignText = {
  DYE: { white: 0xF0F0F0, orange: 0xFF681F, magenta: 0xFF00FF, light_blue: 0x9AC0CD, yellow: 0xFFFF00, lime: 0xBFFF00, pink: 0xFF69B4, gray: 0x808080, light_gray: 0xD3D3D3, cyan: 0x00FFFF, purple: 0xA020F0, blue: 0x0000FF, brown: 0x8B4513, green: 0x00FF00, red: 0xFF0000, black: 0x000000 },
  blank() { return { lines: ['', '', '', ''], color: 'black', glow: false }; },
  newBE(x, y, z) { return { type: 'sign', x, y, z, front: this.blank(), back: this.blank() }; },
  side(be, s) { const t = be[s]; if (!t || typeof t !== 'object' || !Array.isArray(t.lines)) be[s] = this.blank(); const o = be[s]; while (o.lines.length < 4) o.lines.push(''); o.lines.length = 4; o.lines = o.lines.map(l => typeof l === 'string' ? l.slice(0, 80) : ''); if (!netOwn(this.DYE, o.color)) o.color = 'black'; o.glow = !!o.glow; return o; },
  hanging(def) { return def.sign === 'hanging' || def.sign === 'wall_hanging'; },
  // the text area in font pixels: SignRenderer 90 wide, 10 per line; HangingSignRenderer 60 wide, 9 per line
  dims(def) { return this.hanging(def) ? { w: 60, lh: 9 } : { w: 90, lh: 10 }; },
  measure: null,
  width(text) { if (!this.measure) { const c = document.createElement('canvas').getContext('2d'); this.measure = c; } HUDX.font(this.measure); return this.measure.measureText(text).width; },
  fit(text, max) { let t = String(text || ''); while (t && this.width(t) > max) t = t.slice(0, -1); return t; },
  // the front of the board from the pack's sign sheet (for the edit screen), or null without a pack
  boards: new Map(),
  boardURL(def) {
    const hang = this.hanging(def); const path = (hang ? 'entity/signs/hanging/' : 'entity/signs/') + def.signWood;
    if (this.boards.has(path)) return this.boards.get(path);
    let url = null;
    try {
      if (TEX.src[path + '@0,0']) {
        const sheet = document.createElement('canvas'); const k = TEX.src[path + '@0,0'].frames[0].width / 16; sheet.width = 64 * k; sheet.height = 32 * k; const sc = sheet.getContext('2d');
        for (let tu = 0; tu < 4; tu++) for (let tv = 0; tv < 2; tv++) { const t = TEX.src[path + '@' + tu + ',' + tv]; if (t) sc.putImageData(t.frames[0], tu * 16 * k, tv * 16 * k); }
        const [u, v, w, h] = hang ? [2, 14, 14, 10] : [2, 2, 24, 12];
        const out = document.createElement('canvas'); out.width = w * k; out.height = h * k; out.getContext('2d').drawImage(sheet, u * k, v * k, w * k, h * k, 0, 0, w * k, h * k);
        url = out.toDataURL();
      }
    } catch (e) { url = null; }
    this.boards.set(path, url); return url;
  },
  rgb(n) { return 'rgb(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ')'; },
  dark(n) { return (Math.floor(((n >> 16) & 255) * 0.4) << 16) | (Math.floor(((n >> 8) & 255) * 0.4) << 8) | Math.floor((n & 255) * 0.4); },
  // SignRenderer.renderSignText: plain text in the dye colour darkened to 40%; glowing text in the full colour with an
  // outline in the dark colour (black glowing text is drawn in a warm white)
  canvas(def, t) {
    const D = this.dims(def); const S = 4; const cv = document.createElement('canvas'); cv.width = D.w * S; cv.height = D.lh * 4 * S;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.save(); c.scale(S, S); HUDX.font(c);
    const base = this.DYE[t.color] || 0; const dark = this.dark(base);
    const fill = t.glow ? (t.color === 'black' ? 0xF0EBCC : base) : dark;
    for (let i = 0; i < 4; i++) {
      const s = t.lines[i]; if (!s) continue; const w = c.measureText(s).width; const x = (D.w - w) / 2, y = i * D.lh;
      if (t.glow) { c.fillStyle = this.rgb(dark); for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) c.fillText(s, x + dx, y + dy); }
      c.fillStyle = this.rgb(fill); c.fillText(s, x, y);
    }
    c.restore(); return cv;
  },
};
(function () {
  const isSign = (v) => !!BLOCKS[v & ID_MASK].sign;
  const WL = 32;
  // ---------- block states ----------
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    if (!def.sign) return vs(def, v, get);
    const m = v >>> META_SHIFT; const wl = !!(m & WL);
    if (def.sign === 'standing') return { name: def.name, props: { rotation: m & 15, waterlogged: wl } };
    if (def.sign === 'hanging') return { name: def.name, props: { rotation: m & 15, attached: !!(m & 16), waterlogged: wl } };
    return { name: def.name, props: { facing: FACING_NAMES[m & 3], waterlogged: wl } };
  };
  // ---------- where each kind sits (model space of the renderers, block units) ----------
  // yRot as in SignRenderer / HangingSignRenderer: -rotation*22.5 degrees, or -toYRot(facing)
  const yRotOf = (def, m) => (def.sign === 'standing' || def.sign === 'hanging') ? -(m & 15) * 22.5 : -YROT_OF[m & 3];
  // model point (pixels, entity model axes) -> block point (block units)
  const xformFor = (def, m) => {
    const a = yRotOf(def, m) * Math.PI / 180;
    const hang = SignText.hanging(def); const wall = def.sign === 'wall';
    return (p) => {
      // scale: signs 2/3 (y and z flipped), hanging signs 1 (y and z flipped)
      const k = hang ? 1 : 2 / 3; let q = [p[0] * k, -p[1] * k, -p[2] * k];
      if (hang) q[1] -= 0.3125; else if (wall) { q[1] -= 0.3125; q[2] -= 0.4375; }
      q = rotPoint(q, 'y', a, [0, 0, 0], false);
      return [q[0] + 0.5, q[1] + (hang ? 0.9375 : 0.5), q[2] + 0.5];
    };
  };
  // SignModel / HangingSignModel parts (pixels)
  const PARTS = {
    sign: [{ off: [0, 0, 0], cubes: [{ uv: [0, 0], o: [-12, -14, -1], s: [24, 12, 2] }] }],
    stick: [{ off: [0, 0, 0], cubes: [{ uv: [0, 14], o: [-1, -2, -1], s: [2, 14, 2] }] }],
    board: [{ off: [0, 0, 0], cubes: [{ uv: [0, 12], o: [-7, 0, -1], s: [14, 10, 2] }] }],
    plank: [{ off: [0, 0, 0], cubes: [{ uv: [0, 0], o: [-8, -6, -2], s: [16, 2, 4] }] }],
    chains: [-5, 5].flatMap(x => [{ off: [x, -6, 0], rot: [0, -Math.PI / 4, 0], cubes: [{ uv: [0, 6], o: [-1.5, 0, 0], s: [3, 6, 0] }] }, { off: [x, -6, 0], rot: [0, Math.PI / 4, 0], cubes: [{ uv: [6, 6], o: [-1.5, 0, 0], s: [3, 6, 0] }] }]),
    vchains: [{ off: [0, 0, 0], cubes: [{ uv: [14, 6], o: [-6, -6, 0], s: [12, 6, 0] }] }],
  };
  const partsFor = (def, m) => {
    if (def.sign === 'standing') return PARTS.sign.concat(PARTS.stick);
    if (def.sign === 'wall') return PARTS.sign;
    if (def.sign === 'wall_hanging') return PARTS.board.concat(PARTS.plank, PARTS.chains);
    return PARTS.board.concat(m & 16 ? PARTS.vchains : PARTS.chains);
  };
  const texOf = (def) => (SignText.hanging(def) ? 'entity/signs/hanging/' : 'entity/signs/') + def.signWood;
  // the board in the chunk mesh, from the entity sheet's tiles
  const entry = VM.entry;
  VM.entry = function (v, get) {
    const def = BLOCKS[v & ID_MASK]; if (!def.sign) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    const path = texOf(def); if (TEX.index[path + '@0,0'] === undefined) { e = null; this.byV[v] = e; return e; }
    const m = (v >>> META_SHIFT) & 31; const xf = xformFor(def, m);
    const q = tileSplitQuads(bakeModelParts(partsFor(def, m), xf), 64, 32, path);
    for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    e = { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: false }; this.byV[v] = e; return e;
  };
  // ---------- shapes ----------
  const s = 1 / 16; const B = (a) => a.map(n => n * s);
  // a box given for a sign facing north, turned to the facing (n, s, w, e)
  const turn = (b, f) => { const [x0, y0, z0, x1, y1, z1] = b; if (f === 0) return b; if (f === 1) return [1 - x1, y0, 1 - z1, 1 - x0, y1, 1 - z0]; if (f === 2) return [z0, y0, 1 - x1, z1, y1, 1 - x0]; return [1 - z1, y0, x0, 1 - z0, y1, x1]; };
  const ROT_FACING = (r) => [1, 2, 0, 3][Math.round((r & 15) / 4) & 3]; // rotation 0 faces south, 4 west, 8 north, 12 east
  const selBoxes = (def, m) => {
    if (def.sign === 'standing') return [B([4, 0, 4, 12, 16, 12])];
    if (def.sign === 'wall') return [turn(B([0, 4.5, 14, 16, 12.5, 16]), m & 3)];
    if (def.sign === 'hanging') return [B([3, 0, 3, 13, 16, 13])];
    const f = m & 3; return [turn(B([0, 14, 6, 16, 16, 10]), f), turn(B([1, 0, 7, 15, 10, 9]), f)];
  };
  const bc = blockCollision; blockCollision = function (v, get) { if (isSign(v)) return null; return bc(v, get); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.sign) return selBoxes(d, (v >>> META_SHIFT) & 31); return bs(v, get); };
  // the plain (no resource pack) look: boxes of the planks, turned to the nearest quarter
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (!def.sign) return bb(def, v, get);
    const m = (v >>> META_SHIFT) & 31; const L = TL(def.tex); const out = [];
    const box = (from, to, f) => { const b = { from, to, faces: allFaces(L) }; orient(b, f); out.push(b); };
    if (def.sign === 'standing') { const f = ROT_FACING(m); box([0, 9.33, 7.33], [16, 16, 8.67], f); box([7.33, 0, 7.33], [8.67, 9.33, 8.67], f); }
    else if (def.sign === 'wall') box([0, 4.5, 14.67], [16, 12.5, 16], m & 3);
    else if (def.sign === 'hanging') { const f = ROT_FACING(m); box([1, 0, 7], [15, 10, 9], f); box([2.5, 10, 7.5], [3.5, 16, 8.5], f); box([12.5, 10, 7.5], [13.5, 16, 8.5], f); }
    else { const f = m & 3; box([1, 0, 7], [15, 10, 9], f); box([0, 14, 6], [16, 16, 10], f); box([2.5, 10, 7.5], [3.5, 14, 8.5], f); box([12.5, 10, 7.5], [13.5, 14, 8.5], f); }
    return out;
  };
  // ---------- support ----------
  const solidAt = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; return v !== 0 && !d.replaceable && !d.fluid; };
  const hangOK = (dim, x, y, z, f) => { // WallHangingSignBlock.canSurvive: something to hang from on one side
    const cw = [3, 2, 0, 1][f], ccw = [2, 3, 1, 0][f]; // clockwise / counter-clockwise of n, s, w, e
    for (const d of [cw, ccw]) { const n = DIRS[d]; const nv = dim.getBlock(x + n[0], y, z + n[2]); const nd = BLOCKS[nv & ID_MASK]; if (solidAt(dim, x + n[0], y, z + n[2]) && (!nd.sign || nd.sign === 'wall_hanging')) return true; }
    return false;
  };
  const supported = (dim, x, y, z, v) => {
    const d = BLOCKS[v & ID_MASK]; const m = (v >>> META_SHIFT) & 31;
    if (d.sign === 'standing') return solidAt(dim, x, y - 1, z);
    if (d.sign === 'wall') { const b = DIRS[OPP[m & 3]]; return solidAt(dim, x + b[0], y, z + b[2]); }
    if (d.sign === 'hanging') return solidAt(dim, x, y + 1, z);
    return hangOK(dim, x, y, z, m & 3);
  };
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) { if (def && def.sign) return supported(dim, x, y, z, v); return sup.apply(this, arguments); };
  // ---------- placing ----------
  const yawDeg = (p) => ((p.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const it = stack && ITEMS[stack.id]; const base = it && BLOCK_BY_NAME[it.block]; if (!base || !base.sign) return tp.call(this, hit, stack, hand);
    const p = this.player; const dim = this.dim; if (p.gamemode === 'adventure') return false;
    const w = base.signWood; const hdef = BLOCKS[hit.v & ID_MASK]; const n = DIRS[hit.face];
    let tx = hit.x, ty = hit.y, tz = hit.z; let face = hit.face;
    if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava)) { tx += n[0]; ty += n[1]; tz += n[2]; } else face = 5;
    if (ty < WORLD_MIN_Y || ty > WORLD_MAX_Y) return false;
    const cur = dim.getBlock(tx, ty, tz); if (cur && !BLOCKS[cur & ID_MASK].replaceable) return false;
    const look = this.playerFacing(); let v = 0;
    const tries = [];
    if (base.sign === 'standing') {
      if (face === 5) tries.push(mkb(BID[w + '_sign'], Math.round(-yawDeg(p) / 22.5) & 15));
      else if (face < 4) tries.push(mkb(BID[w + '_wall_sign'], face));
    } else {
      // HangingSignItem: under a block it hangs from the ceiling (sneaking or a narrow block above: the V chain and any
      // angle; otherwise square to the player), against a wall it hangs from a beam running along the wall
      if (face === 4) {
        const above = dim.getBlock(tx, ty + 1, tz); const ad = BLOCKS[above & ID_MASK];
        const attached = p.sneaking || !(ad.fullCube || ad.model === 'cube');
        const rot = attached ? Math.round(-yawDeg(p) / 22.5) & 15 : [8, 0, 4, 12][OPP[look]] ;
        tries.push(mkb(BID[w + '_hanging_sign'], rot | (attached ? 16 : 0)));
      }
      const cands = face < 4 ? [OPP[look], look].filter(f => (f < 2) !== (face < 2)) : [OPP[look], look, [2, 3, 1, 0][look], [3, 2, 0, 1][look]];
      for (const f of cands) tries.push(mkb(BID[w + '_wall_hanging_sign'], f));
    }
    for (const t of tries) if (BLOCKS[t & ID_MASK] && supported(dim, tx, ty, tz, t)) { v = t; break; }
    if (!v) return false;
    const def = BLOCKS[v & ID_MASK];
    this.setPlaced(tx, ty, tz, v, def, stack, hand);
    if ((dim.getBlock(tx, ty, tz) & ID_MASK) !== def.id) return true;
    const be = SignText.newBE(tx, ty, tz); dim.setBE(tx, ty, tz, be);
    if (!this.player.sneaking || true) setTimeout(() => { if (!UI.screen && this.world) UI.open('sign', { be, side: 'front', def: def.name }); }, 0);
    return true;
  };
  // ---------- using a sign: edit, dye, glow ----------
  // which side the player is in front of (SignBlockEntity.isFacingFrontText)
  const frontNormal = (def, m) => { const a = yRotOf(def, m) * Math.PI / 180; const q = rotPoint([0, 0, 1], 'y', a, [0, 0, 0], false); return q; };
  const sideFor = (g, x, y, z, v) => { const def = BLOCKS[v & ID_MASK]; const nrm = frontNormal(def, (v >>> META_SHIFT) & 31); const p = g.player; return (p.x - (x + 0.5)) * nrm[0] + (p.z - (z + 0.5)) * nrm[2] >= 0 ? 'front' : 'back'; };
  const sync = (g, be) => { if (typeof Net !== 'undefined' && Net.isClient) NetClient.sendBE(g.player.dim, be.x, be.y, be.z, be); else { const ch = g.dim.chunk(be.x >> 4, be.z >> 4); if (ch) ch.modified = true; } };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const def = BLOCKS[hit.v & ID_MASK]; if (!def.sign) return ib.call(this, hit);
    const dim = this.dim; let be = dim.getBE(hit.x, hit.y, hit.z); if (!be || be.type !== 'sign') { be = SignText.newBE(hit.x, hit.y, hit.z); dim.setBE(hit.x, hit.y, hit.z, be); }
    const side = sideFor(this, hit.x, hit.y, hit.z, hit.v); const t = SignText.side(be, side); SignText.side(be, side === 'front' ? 'back' : 'front');
    const p = this.player; const held = p.heldStack();
    if (p.gamemode === 'adventure' || p.gamemode === 'spectator') return true;
    const dm = held && /^(\w+)_dye$/.exec(held.id);
    if (dm && netOwn(SignText.DYE, dm[1])) {
      if (t.color === dm[1] || !t.lines.some(Boolean)) return false;
      t.color = dm[1]; this.sound.at('item.dye.use', hit.x, hit.y, hit.z, 1, 1, 'block'); this.consumeHeld(1); this.swingHand(); sync(this, be); return true;
    }
    if (held && (held.id === 'glow_ink_sac' || held.id === 'ink_sac')) {
      const glow = held.id === 'glow_ink_sac'; if (t.glow === glow || !t.lines.some(Boolean)) return false;
      t.glow = glow; this.sound.at(glow ? 'item.glow_ink_sac.use' : 'item.ink_sac.use', hit.x, hit.y, hit.z, 1, 1, 'block'); this.consumeHeld(1); this.swingHand(); sync(this, be); return true;
    }
    UI.open('sign', { be, side, def: def.name });
    return true;
  };
  // ---------- the edit screen ----------
  SCREENS.sign = {
    bg: 'world', escape() { UI.close(); },
    build(c, d) {
      const W = c.W, H = c.H; const cx = Math.floor(W / 2); const def = BID[d.def] !== undefined ? BLOCKS[BID[d.def]] : BLOCKS[BID.oak_sign];
      const t = SignText.side(d.be, d.side || 'front'); const D = SignText.dims(def);
      const hang = SignText.hanging(def); const k = hang ? 'hanging_sign.edit' : 'sign.edit'; const title = Tr(k) !== k ? Tr(k) : hang ? 'Edit Hanging Sign Message' : 'Edit Sign Message';
      c.centered(40, title);
      const top = Math.floor(H / 2) - 50; const fw = hang ? 130 : 190;
      const inputs = []; const url = SignText.boardURL(def);
      const ink = SignText.rgb(t.glow ? (t.color === 'black' ? 0xF0EBCC : SignText.DYE[t.color]) : SignText.dark(SignText.DYE[t.color] || 0));
      if (url) { const bw = hang ? 154 : 216, bh = hang ? 110 : 108; const b = el('div', { style: `position:absolute;background:url(${url}) 0 0/100% 100%;image-rendering:pixelated;box-shadow:0 2px 8px rgba(0,0,0,.6)` }); c.place(b, cx - bw / 2, top - Math.floor((bh - 86) / 2), bw, bh); }
      for (let i = 0; i < 4; i++) {
        const inp = c.edit(cx - fw / 2, top + i * 22, fw, 20, t.lines[i], (val) => { const f = SignText.fit(val, D.w); if (f !== val) inp.value = f; t.lines[i] = f; if (UI.data && UI.data.be) UI.data.be._edited = Date.now(); }, { max: 80, enter: () => { if (i < 3) inputs[i + 1].focus(); else UI.close(); } });
        inp.style.textAlign = 'center'; if (url) { inp.style.background = 'transparent'; inp.style.border = 'none'; inp.style.boxShadow = 'none'; inp.style.color = ink; inp.style.textShadow = t.glow ? '0 0 2px ' + SignText.rgb(SignText.dark(SignText.DYE[t.color] || 0)) : 'none'; inp.style.outline = 'none'; inp.style.caretColor = ink; } inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && i < 3) { e.preventDefault(); inputs[i + 1].focus(); } if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); inputs[i - 1].focus(); } });
        inputs.push(inp);
      }
      c.button(cx - 100, H - 52, 200, 20, Tr('gui.done') !== 'gui.done' ? Tr('gui.done') : 'Done', () => UI.close());
      setTimeout(() => { if (inputs[0]) inputs[0].focus({ preventScroll: true }); }, 0);
    },
  };
  UI.scr_sign = function (data) { return this.mc(SCREENS.sign, data || {}); };
  const cl = UI.close;
  UI.close = function () {
    if (this.screen === 'sign' && this.data && this.data.be) { const g = this.game(); const be = this.data.be; delete be._edited; if (g && g.world) sync(g, be); }
    return cl.apply(this, arguments);
  };
  const pg = UI.pausesGame; UI.pausesGame = function () { if (this.screen === 'sign') return false; return pg.apply(this, arguments); };
  // ---------- the text in the world ----------
  // a flat quad (positions in block units relative to the block corner) with the text canvas on it
  const quad = (pts, n) => { const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; const out = []; for (let i = 0; i < 4; i++) out.push(pts[i][0], pts[i][1], pts[i][2], uv[i][0], uv[i][1], n[0], n[1], n[2]); return new Float32Array(out); };
  const geomCache = new Map();
  const textGeom = (def, m, side) => {
    const key = def.sign + '|' + m + '|' + side; let gm = geomCache.get(key); if (gm) return gm;
    const D = SignText.dims(def); const hang = SignText.hanging(def);
    // translateSignText: (0, 0.3333, 0.0467) at 1/96 per font pixel; hanging (0, -0.32, 0.063) at 0.9/64
    const f = hang ? 0.9 * 0.015625 : 0.6666667 * 0.015625; const ox = 0, oy = hang ? -0.32 : 0.33333334, oz = hang ? 0.063 : 0.046666667;
    const hw = D.w / 2 * f, hh = D.lh * 2 * f;
    const a = yRotOf(def, m) * Math.PI / 180 + (side === 'back' ? Math.PI : 0);
    const wall = def.sign === 'wall';
    const place = (lx, ly) => {
      let q = [ox + lx, oy + ly, oz];
      q = rotPoint(q, 'y', a, [0, 0, 0], false);
      // translateSign: the block centre (signs 0.5 up; hanging 0.9375 then down 0.3125; wall signs back against the wall)
      let w = [0, 0, 0]; if (wall) w = rotPoint([0, -0.3125, -0.4375], 'y', yRotOf(def, m) * Math.PI / 180, [0, 0, 0], false); else if (hang) w = [0, -0.3125, 0];
      return [q[0] + w[0] + 0.5, q[1] + w[1] + (hang ? 0.9375 : 0.5), q[2] + w[2] + 0.5];
    };
    const n = rotPoint([0, 0, 1], 'y', a, [0, 0, 0], false);
    gm = quad([place(-hw, hh), place(hw, hh), place(hw, -hh), place(-hw, -hh)], n); geomCache.set(key, gm); return gm;
  };
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const cam = fr.cam; if (!this.dim) return out; const I4 = M4.create(); M4.identity(I4);
      for (const c of this.dim.chunks.values()) {
        if (!c.blockEntities || !c.blockEntities.size) continue;
        const ccx = c.cx * 16 + 8, ccz = c.cz * 16 + 8; if ((ccx - cam.x) ** 2 + (ccz - cam.z) ** 2 > 72 * 72) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'sign') continue; const { x, y, z } = be; if ((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > 48 * 48) continue;
          const v = this.dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; if (!def.sign) continue; const m = (v >>> META_SHIFT) & 31;
          for (const side of ['front', 'back']) {
            const t = be[side]; if (!t || !Array.isArray(t.lines) || !t.lines.some(Boolean)) continue;
            const key = 'sign|' + (SignText.hanging(def) ? 'h' : 's') + '|' + t.color + '|' + (t.glow ? 1 : 0) + '|' + t.lines.join('\n') + '|' + (VFont.loaded ? 1 : 0);
            const tex = r.entityTexture(key, r.entityTex[key] ? null : SignText.canvas(def, SignText.side({ s: t }, 's')));
            const L = this.dim.getLight(x, y, z); const light = t.glow ? [1, 1] : (L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15]);
            r.drawModel(textGeom(def, m, side), tex, I4, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
          }
        }
      }
    } catch (e) { if (!this._sgErr) { this._sgErr = true; console.warn('sign text', e); } }
    return out;
  };
  // ---------- items, recipes, fuel, sounds ----------
  for (const w of SIGN_WOODS) {
    for (const n of [w + '_sign', w + '_hanging_sign']) { const it = ITEMS[n]; if (!it) continue; it.maxStack = 16; it.flat = true; it.blockTex = false; it.tex = n; }
    const P = w + '_planks'; const logs = w === 'bamboo' ? 'stripped_bamboo_block' : (w === 'crimson' || w === 'warped') ? 'stripped_' + w + '_stem' : 'stripped_' + w + '_log';
    if (ITEMS[P]) shaped(w + '_sign', 3, ['PPP', 'PPP', ' S '], { P, S: 'stick' });
    const chain = ITEMS.iron_chain ? 'iron_chain' : null;
    if (ITEMS[logs] && chain) shaped(w + '_hanging_sign', 6, ['C C', 'LLL', 'LLL'], { C: chain, L: logs });
    if (!(w === 'crimson' || w === 'warped')) { FUEL[w + '_sign'] = 200; FUEL[w + '_hanging_sign'] = 200; }
  }
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['item.dye.use', 'item.glow_ink_sac.use', 'item.ink_sac.use']) s.add(k); return s; };
})();
