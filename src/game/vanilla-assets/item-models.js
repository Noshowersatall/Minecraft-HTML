// ===== Vanilla item models: inventory icons (rendered from the model with its "gui" display transform),
// held / dropped item meshes (with firstperson_righthand / ground transforms), generated-sprite extrusion =====
const VItemModels = {
  cache: new Map(),
  // -> { quads (pixel space 0..16, with layer & tint colour), display, guiLight, generated }
  get(id, ctx, key) {
    const ck = key ? id + '|' + key : id;
    if (this.cache.has(ck)) return this.cache.get(ck);
    const d = VItems.get(id, ctx, key); let r = null;
    const chestT = d && d.special === 'chest' ? 'entity/chest/' + String(d.specialTex || 'normal').replace(/^.*[:\/]/, '') : null;
    const okSpecial = d && (!d.special || (VP.tiles && ((d.special === 'chest' && TEX.index[chestT + '@0,0'] !== undefined) || (d.special === 'bed' && /(^|\/)red$/.test(d.specialTex || 'red')))));
    if (d && okSpecial) {
      const m = VModel.resolve(d.model);
      const tint = (i) => i >= 0 && d.tints[i] ? VItems.tintColor(d.tints[i]) : 0xFFFFFF;
      let quads = [];
      if (d.special === 'chest') quads = VSpecial.chestQuads(1, { chestTex: chestT });
      else if (d.special === 'bed') quads = VSpecial.bedQuads(1, true, 0).concat(VSpecial.bedQuads(1, false, -1));
      else if (m.generated) quads = this.extrude(m, tint);
      else quads = bakeModel(m, 0, 0, false);
      for (const q of quads) { q.layer = VTex.layerOf(q.tex); if (q.color === undefined) q.color = q.tint >= 0 ? tint(q.tint) : 0xFFFFFF; }
      const layers = []; if (m.generated) for (let i = 0; i < 8; i++) layers.push(VModel.tex(m, '#layer' + i) || null);
      r = { quads, display: m.display || {}, guiLight: m.gui_light || 'side', generated: !!m.generated && !d.special, layers, tint, model: d.model };
      if (!quads.length) r = null;
    }
    this.cache.set(ck, r); return r;
  },
  // vanilla ItemModelGenerator: front/back faces plus 1-texel side faces wherever opacity changes
  extrude(m, tint) {
    const quads = [];
    for (let li = 0; li < 8; li++) {
      const tex = VModel.tex(m, '#layer' + li); if (!tex) continue;
      const src = TEX.src[tex] || TEX.src[tex.split('/').pop()]; const fr = src && src.frames[0];
      const z0 = 7.5, z1 = 8.5; const base = { tex, tint: li, cull: -1, shade: true, emit: 0 };
      quads.push(Object.assign({}, base, { p: [[0, 16, z1], [0, 0, z1], [16, 0, z1], [16, 16, z1]], uv: [[0, 0], [0, 16], [16, 16], [16, 0]], dir: 1, sdir: 1 }));
      quads.push(Object.assign({}, base, { p: [[16, 16, z0], [16, 0, z0], [0, 0, z0], [0, 16, z0]], uv: [[16, 0], [16, 16], [0, 16], [0, 0]], dir: 0, sdir: 0 }));
      if (!fr) continue;
      const W = fr.width, H = fr.height; const a = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : fr.data[(y * W + x) * 4 + 3];
      const k = 16 / W;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (a(x, y) === 0) continue;
        const X0 = x * k, X1 = (x + 1) * k, Y1 = 16 - y * k, Y0 = 16 - (y + 1) * k; const u0 = x * k, u1 = (x + 1) * k, v0 = y * k, v1 = (y + 1) * k;
        if (!a(x, y - 1)) quads.push(Object.assign({}, base, { p: [[X0, Y1, z0], [X0, Y1, z1], [X1, Y1, z1], [X1, Y1, z0]], uv: [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], dir: 5, sdir: 5 }));
        if (!a(x, y + 1)) quads.push(Object.assign({}, base, { p: [[X0, Y0, z1], [X0, Y0, z0], [X1, Y0, z0], [X1, Y0, z1]], uv: [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], dir: 4, sdir: 4 }));
        if (!a(x - 1, y)) quads.push(Object.assign({}, base, { p: [[X0, Y1, z0], [X0, Y0, z0], [X0, Y0, z1], [X0, Y1, z1]], uv: [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], dir: 2, sdir: 2 }));
        if (!a(x + 1, y)) quads.push(Object.assign({}, base, { p: [[X1, Y1, z1], [X1, Y0, z1], [X1, Y0, z0], [X1, Y1, z0]], uv: [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], dir: 3, sdir: 3 }));
      }
    }
    return quads;
  },
  // mesh for world rendering: positions centred (block units), shaded like vanilla item lighting
  fillBuf(buf, im) {
    for (const q of im.quads) {
      const shade = q.shade === false ? 255 : FACE[q.sdir >= 0 ? q.sdir : 5].shade; const c = q.color;
      for (let i = 0; i < 4; i++) buf.v(q.p[i][0] / 16 - 0.5, q.p[i][1] / 16 - 0.5, q.p[i][2] / 16 - 0.5, q.uv[i][0] / 16, q.uv[i][1] / 16, q.layer, 240, 240, 3, shade, (c >> 16) & 255, (c >> 8) & 255, c & 255, 0);
    }
  },
};
VItemModels.groundLift = function (im) {
  // ItemEntityRenderer lifts the item so the bottom of its ground-transformed bounding box sits 1/16 above the entity
  const m = M4.create(); applyDisplay(m, im.display.ground, false); let minY = Infinity;
  for (const q of im.quads) for (const p of q.p) { const x = p[0] / 16 - 0.5, y = p[1] / 16 - 0.5, z = p[2] / 16 - 0.5; minY = Math.min(minY, m[1] * x + m[5] * y + m[9] * z + m[13]); }
  return isFinite(minY) ? -minY + 0.0625 : 0.125;
};
// apply a vanilla ItemTransform (translation in pixels, rotation XYZ in degrees, scale)
function applyDisplay(m, t, left) {
  if (!t) return;
  const tr = t.translation || [0, 0, 0], ro = t.rotation || [0, 0, 0], sc = t.scale || [1, 1, 1];
  M4.t(m, (left ? -1 : 1) * clamp(tr[0], -80, 80) / 16, clamp(tr[1], -80, 80) / 16, clamp(tr[2], -80, 80) / 16);
  const D = Math.PI / 180;
  M4.rx(m, ro[0] * D); M4.ry(m, (left ? -1 : 1) * ro[1] * D); M4.rz(m, (left ? -1 : 1) * ro[2] * D);
  M4.s(m, sc[0], sc[1], sc[2]);
}

// ---------- inventory icons rendered with WebGL from the model ----------
// item icons are rendered at the size a 16-pixel GUI slot really has on screen (GUI scale x device pixel ratio), like
// the Java client draws 3D block items straight into the screen: sharp edges instead of a small picture blown up
function iconRes() { const v = (typeof GUI !== 'undefined' && GUI.vs) || 2; return Math.max(32, Math.min(128, Math.round(16 * v))); }
const VIcons = {
  S: 32, cache: new Map(), gl: null,
  init(r) {
    const want = iconRes();
    if (this.prog && this.fbS === want) return true;
    if (this.prog) { // the slot size changed (window, GUI scale or display): new framebuffer, icons rendered again
      const gl = r.gl; gl.deleteTexture(this.fbTex); gl.deleteRenderbuffer(this.depth); gl.deleteFramebuffer(this.fb);
      this.S = this.fbS = want; this.makeFb(gl); this.cache.clear(); if (typeof Icons !== 'undefined') Icons.cache.clear(); return true;
    }
    this.S = this.fbS = want;
    const gl = r.gl; this.r = r;
    const vs = `#version 300 es
in vec3 i_pos; in vec3 i_uv; in vec4 i_col; uniform mat4 u_m; out vec3 v_uv; out vec4 v_col;
void main(){ gl_Position = u_m * vec4(i_pos, 1.0); v_uv = i_uv; v_col = i_col; }`;
    const fs = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec3 v_uv; in vec4 v_col; uniform sampler2DArray u_tex, u_tex2; out vec4 o;
void main(){ vec4 c = v_uv.z >= 2047.5 ? textureLod(u_tex2, vec3(v_uv.xy, v_uv.z - 2048.0), 0.0) : textureLod(u_tex, v_uv, 0.0); if (c.a < 0.1) discard; o = vec4(c.rgb * v_col.rgb, c.a); }`;
    this.prog = r.program(vs, fs);
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const P = this.prog.p; const st = 10 * 4;
    const at = (n, sz, off) => { const l = gl.getAttribLocation(P, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, st, off); };
    at("i_pos", 3, 0); at("i_uv", 3, 12); at("i_col", 4, 24);
    gl.bindVertexArray(null);
    this.makeFb(gl);
    return true;
  },
  makeFb(gl) {
    this.fbTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.fbTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.S, this.S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.S, this.S);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fbTex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  // flat sprite icon (generated item models with the default gui transform): draw the layers 1:1, tinted per layer
  sprite(im) {
    const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    im.layers.forEach((tex, li) => {
      if (!tex) return;
      const src = TEX.src[tex] || TEX.src[tex.split('/').pop()]; if (!src) return; const fr = src.frames[0];
      const t = document.createElement('canvas'); t.width = fr.width; t.height = fr.height; const tx = t.getContext('2d');
      const id = new ImageData(new Uint8ClampedArray(fr.data), fr.width, fr.height); const col = im.tint(li);
      if (col !== 0xFFFFFF) for (let i = 0; i < id.data.length; i += 4) { id.data[i] = id.data[i] * (col >> 16) / 255; id.data[i + 1] = id.data[i + 1] * ((col >> 8) & 255) / 255; id.data[i + 2] = id.data[i + 2] * (col & 255) / 255; }
      tx.putImageData(id, 0, 0); x.drawImage(t, 0, 0, 16, 16);
    });
    return c;
  },
  get(id) {
    const r = Game.instance && Game.instance.renderer; if (r && this.prog && this.fbS !== iconRes()) this.init(r);
    let c = this.cache.get(id); if (c) return c;
    const ds = itemHasDisplaySelect(id); const im = ds ? VItemModels.get(id, { display: 'gui' }, 'gui') : VItemModels.get(id); if (!im) return null;
    const gui = im.display.gui;
    if (im.generated && !gui) c = this.sprite(im);
    else c = this.render(im, gui);
    this.cache.set(id, c); return c;
  },
  render(im, gui) {
    const r = Game.instance && Game.instance.renderer; if (!r || !this.init(r)) return null;
    const gl = r.gl; const S = this.S;
    // GuiGraphics: centre, scale 16 (y up), model display "gui" transform, model offset -0.5
    const m = M4.create(); M4.ortho(m, -0.5, 0.5, -0.5, 0.5, -10, 10);
    applyDisplay(m, gui, false);
    M4.t(m, -0.5, -0.5, -0.5);
    const data = []; const flat = im.guiLight === 'front';
    const rot = M4.create(); applyDisplay(rot, gui ? { rotation: gui.rotation } : null, false);
    for (const q of im.quads) {
      let sh = 1;
      if (!flat && q.shade !== false) { const n = DIR_VEC[q.sdir >= 0 ? q.sdir : 5]; const wn = [rot[0] * n[0] + rot[4] * n[1] + rot[8] * n[2], rot[1] * n[0] + rot[5] * n[1] + rot[9] * n[2], rot[2] * n[0] + rot[6] * n[1] + rot[10] * n[2]]; sh = this.light(wn); }
      const c = q.color; const cr = ((c >> 16) & 255) / 255 * sh, cg = ((c >> 8) & 255) / 255 * sh, cb = (c & 255) / 255 * sh;
      for (const i of [0, 1, 2, 0, 2, 3]) { const p = q.p[i]; data.push(p[0] / 16, p[1] / 16, p[2] / 16, q.uv[i][0] / 16, q.uv[i][1] / 16, q.layer, cr, cg, cb, 1); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, S, S);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog.p); gl.uniformMatrix4fv(this.prog.u.u_m, false, m);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.texArr2); gl.uniform1i(this.prog.u.u_tex2, 6); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.texArr); gl.uniform1i(this.prog.u.u_tex, 0);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 10);
    const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, r.canvas.width, r.canvas.height); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const id = x.createImageData(S, S);
    for (let y = 0; y < S; y++) id.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); // flip rows
    x.putImageData(id, 0, 0); return c;
  },
  // 3D inventory icon shading (view space, y up, z toward viewer): top face full, the face turned to the
  // viewer's left lighter than the one to the right. Calibrated to the look of vanilla icons, not its exact light vectors.
  light(n) { return 0.4 + 0.6 * clamp(1.043 * n[1] + 0.3 * n[2] - 0.236 * n[0] - 0.053, 0, 1); },
};

// texture layer of a block state's "particle" texture (break / hit particles), or -1 when unavailable
function vParticleLayer(v) {
  if (!VM.enabled) return -1;
  try {
    const def = BLOCKS[v & ID_MASK]; if (VSKIP[def.id]) return -1;
    if (CHEST_LIKE[def.id] || def.id === BID.red_bed) { const t = VModel.tex(VModel.resolve(def.id === BID.red_bed ? 'block/red_bed' : 'block/' + def.name), '#particle'); return t && TEX.index[t] !== undefined ? TEX.index[t] : -1; }
    const st = vanillaState(def, v, null); const sel = VState.select(st.name, st.props); if (!sel || !sel.length) return -1;
    const ref = sel[0][0]; const t = VModel.tex(VModel.resolve(VP.rl(ref.model)), '#particle');
    return t && TEX.index[t] !== undefined ? TEX.index[t] : -1;
  } catch (e) { return -1; }
}
