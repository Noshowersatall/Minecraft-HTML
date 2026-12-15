// ===== WebGL2 renderer =====
const CHUNK_VS = `#version 300 es
in vec3 a_pos; in vec2 a_uv; in float a_layer; in vec4 a_light; in vec4 a_tint;
uniform mat4 u_proj, u_view, u_model; uniform vec3 u_offset; uniform vec2 u_lightOverride; uniform float u_time;
out vec3 v_uv; out vec2 v_light; out float v_ao; out float v_shade; out vec3 v_tint; out float v_dist; out float v_flags;
out vec3 v_rel; out float v_dynOk;
void main(){
  vec3 p = a_pos / 256.0; // positions and UVs are stored as int16 in 1/256 units (sub-pixel model geometry)
  vec4 wp = u_model * vec4(p, 1.0); wp.xyz += u_offset;
  float fl = a_tint.a;
  vec4 vp = u_view * wp; gl_Position = u_proj * vp;
  v_uv = vec3(a_uv / 256.0, a_layer);
  v_light = u_lightOverride.x >= 0.0 ? u_lightOverride : a_light.xy / 240.0;
  v_ao = a_light.z; v_shade = a_light.w / 255.0; v_tint = a_tint.rgb / 255.0; v_flags = fl;
  v_dist = length(wp.xz);
  v_rel = wp.xyz; v_dynOk = u_lightOverride.x >= 0.0 ? 0.0 : 1.0; // world-space geometry with baked light only
}`;
const CHUNK_FS = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler3D;
in vec3 v_uv; in vec2 v_light; in float v_ao; in float v_shade; in vec3 v_tint; in float v_dist; in float v_flags;
in vec3 v_rel; in float v_dynOk;
uniform sampler3D u_dyn; uniform vec3 u_dynOrigin; uniform float u_dynOn;
uniform sampler2DArray u_tex, u_tex2; uniform float u_skyDarken; uniform vec3 u_fogColor; uniform vec2 u_fog; uniform float u_gamma;
uniform float u_alphaMode; uniform float u_ambient; uniform vec4 u_color; uniform float u_flash;
uniform float u_portalLayer, u_portalLayer2, u_ptime; uniform vec2 u_vp; uniform sampler2D u_psky, u_pnoise;
out vec4 o;
float br(float l){ return l / (4.0 - 3.0 * l); }
const vec3 PCOL[16] = vec3[](vec3(0.022087, 0.098399, 0.110818), vec3(0.011892, 0.095924, 0.089485), vec3(0.027636, 0.101689, 0.100326), vec3(0.046564, 0.109883, 0.114838),
  vec3(0.064901, 0.117696, 0.097189), vec3(0.063761, 0.086895, 0.123646), vec3(0.084817, 0.111994, 0.166380), vec3(0.097489, 0.154120, 0.091064),
  vec3(0.106152, 0.131144, 0.195191), vec3(0.097721, 0.110188, 0.187229), vec3(0.133516, 0.138278, 0.148582), vec3(0.070006, 0.243332, 0.235792),
  vec3(0.196766, 0.142899, 0.214696), vec3(0.047281, 0.315338, 0.321970), vec3(0.204675, 0.390010, 0.302066), vec3(0.080955, 0.314821, 0.661491));
vec3 endPortal(int layers){ // the vanilla end_portal shader: end_sky plus parallax layers of end_portal.png in screen space
  vec2 s = gl_FragCoord.xy / u_vp;
  vec3 col = texture(u_psky, s).rgb * PCOL[0];
  for (int i = 0; i < 16; i++) {
    if (i >= layers) break;
    float l = float(i + 1); float r = radians((l * l * 4321.0 + l * 9.0) * 2.0); float k = (4.5 - l / 4.0) * 2.0;
    vec2 p = k * vec2(s.x * cos(r) - s.y * sin(r), s.x * sin(r) + s.y * cos(r));
    p += vec2(17.0 / l, (2.0 + l / 1.5) * (u_ptime * 1.5));
    col += texture(u_pnoise, p * 0.5 + 0.25).rgb * PCOL[i];
  }
  return col;
}
void main(){
  if (u_portalLayer >= 0.0 && (abs(v_uv.z - u_portalLayer) < 0.5 || abs(v_uv.z - u_portalLayer2) < 0.5)) {
    vec3 pc = endPortal(abs(v_uv.z - u_portalLayer) < 0.5 ? 15 : 16);
    float pf = clamp((v_dist - u_fog.x) / max(1.0, u_fog.y - u_fog.x), 0.0, 1.0);
    o = vec4(mix(pc, u_fogColor, pf), 1.0); return;
  }
  // layers past 2048 live in a second array (MAX_ARRAY_TEXTURE_LAYERS is 2048 on most GPUs); gradients are taken
  // outside the branch so mipmapping stays correct
  vec2 gx = dFdx(v_uv.xy), gy = dFdy(v_uv.xy);
  vec4 c = v_uv.z >= 2047.5 ? textureGrad(u_tex2, vec3(v_uv.xy, v_uv.z - 2048.0), gx, gy) : textureGrad(u_tex, v_uv, gx, gy);
  if (u_alphaMode < 0.5) { if (c.a < 0.5) discard; c.a = 1.0; }
  else if (c.a < 0.004) discard;
  c.rgb *= v_tint; c *= u_color;
  float sl = clamp((v_light.x * 15.0 - u_skyDarken) / 15.0, 0.0, 1.0);
  float bl = v_light.y;
  if (u_dynOn > 0.5 && v_dynOk > 0.5) { // light from a torch held by the player, sampled half a block out from the face
    vec3 n = normalize(cross(dFdx(v_rel), dFdy(v_rel)));
    if (dot(n, v_rel) > 0.0) n = -n;
    bl = max(bl, texture(u_dyn, ((v_rel + n * 0.5 - u_dynOrigin) / 32.0).xzy).r); // the volume is stored x, z, y
  }
  float s = br(sl), b = br(bl);
  vec3 sc = vec3(s) * mix(vec3(0.62, 0.66, 0.9), vec3(1.0), clamp(1.0 - u_skyDarken / 11.0, 0.0, 1.0));
  vec3 bc = b * vec3(1.0, 0.86 + 0.14 * b, 0.68 + 0.32 * b);
  vec3 l = max(max(sc, bc), vec3(u_ambient));
  l = mix(l, 1.0 - pow(1.0 - l, vec3(4.0)), u_gamma);
  l = max(l, vec3(0.025)) + u_flash;
  float ao = mix(0.52, 1.0, v_ao / 3.0);
  c.rgb *= l * ao * v_shade;
  float f = clamp((v_dist - u_fog.x) / max(1.0, u_fog.y - u_fog.x), 0.0, 1.0);
  c.rgb = mix(c.rgb, u_fogColor, f);
  o = c;
}`;
const ENT_VS = `#version 300 es
in vec3 a_pos; in vec2 a_uv; in vec3 a_norm;
uniform mat4 u_proj, u_view, u_model; uniform vec3 u_offset;
out vec2 v_uv; out float v_shade; out float v_dist;
void main(){
  vec4 wp = u_model * vec4(a_pos, 1.0); wp.xyz += u_offset;
  gl_Position = u_proj * (u_view * wp);
  v_uv = a_uv;
  vec3 n = normalize(mat3(u_model) * a_norm);
  v_shade = 0.6 + 0.4 * max(0.0, n.y) + 0.2 * abs(n.z) * 0.5 - 0.25 * max(0.0, -n.y);
  v_dist = length(wp.xz);
}`;
const ENT_FS = `#version 300 es
precision highp float;
in vec2 v_uv; in float v_shade; in float v_dist;
uniform sampler2D u_tex; uniform vec2 u_light; uniform float u_skyDarken; uniform vec3 u_fogColor; uniform vec2 u_fog; uniform float u_gamma; uniform float u_ambient; uniform vec4 u_tint; uniform float u_hurt;
out vec4 o;
float br(float l){ return l / (4.0 - 3.0 * l); }
void main(){
  vec4 c = texture(u_tex, v_uv);
  if (c.a < 0.1) discard;
  if (u_hurt < -0.5) { o = vec4(u_tint.rgb, u_tint.a); return; } // flat silhouette (the Glowing outline)
  c.rgb *= u_tint.rgb;
  float sl = clamp((u_light.x * 15.0 - u_skyDarken) / 15.0, 0.0, 1.0);
  vec3 l = max(max(vec3(br(sl)), br(u_light.y) * vec3(1.0, 0.9, 0.8)), vec3(u_ambient));
  l = mix(l, 1.0 - pow(1.0 - l, vec3(4.0)), u_gamma); l = max(l, vec3(0.03));
  c.rgb *= l * v_shade;
  c.rgb = mix(c.rgb, vec3(1.0, 0.0, 0.0), u_hurt * 0.5);
  float f = clamp((v_dist - u_fog.x) / max(1.0, u_fog.y - u_fog.x), 0.0, 1.0);
  c.rgb = mix(c.rgb, u_fogColor, f);
  o = vec4(c.rgb, c.a * u_tint.a);
}`;
const COL_VS = `#version 300 es
in vec3 a_pos; in vec4 a_col; uniform mat4 u_proj, u_view, u_model; out vec4 v_col; out vec3 v_p;
void main(){ vec4 wp = u_model * vec4(a_pos,1.0); gl_Position = u_proj * (u_view * wp); v_col = a_col; v_p = a_pos; }`;
const COL_FS = `#version 300 es
precision highp float; in vec4 v_col; in vec3 v_p; out vec4 o; uniform vec4 u_mul; void main(){ o = v_col * u_mul; }`;
const SPR_VS = `#version 300 es
in vec3 a_pos; in vec2 a_uv; uniform mat4 u_proj, u_view, u_model; out vec2 v_uv;
void main(){ gl_Position = u_proj * (u_view * (u_model * vec4(a_pos,1.0))); v_uv = a_uv; }`;
const SPR_FS = `#version 300 es
precision highp float; in vec2 v_uv; uniform sampler2D u_tex; uniform vec4 u_mul; out vec4 o; void main(){ vec4 c = texture(u_tex, v_uv) * u_mul; if (c.a < 0.01) discard; o = c; }`;

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); // the default swap path: preserving the buffer sends every frame through an extra copy that Chrome on macOS sometimes fails to display (white screen, 'Invalid mailbox')
    if (!gl) throw new Error('WebGL 2 is not available in this browser.');
    this.gl = gl;
    this.chunkProg = this.program(CHUNK_VS, CHUNK_FS);
    this.entProg = this.program(ENT_VS, ENT_FS);
    this.colProg = this.program(COL_VS, COL_FS);
    this.sprProg = this.program(SPR_VS, SPR_FS);
    this.proj = M4.create(); this.view = M4.create(); this.ident = M4.create();
    // shared quad index buffer
    const maxQuads = 1 << 17;
    const idx = new Uint32Array(maxQuads * 6);
    for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) { idx[i] = v; idx[i + 1] = v + 1; idx[i + 2] = v + 2; idx[i + 3] = v; idx[i + 4] = v + 2; idx[i + 5] = v + 3; }
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.dyn = { vao: gl.createVertexArray(), buf: gl.createBuffer() }; this.setupChunkVAO(this.dyn.vao, this.dyn.buf);
    this.colBuf = gl.createBuffer(); this.colVao = gl.createVertexArray();
    gl.bindVertexArray(this.colVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    this.entBuf = gl.createBuffer(); this.entVao = gl.createVertexArray();
    gl.bindVertexArray(this.entVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.entBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bindVertexArray(null);
    this.sprBuf = gl.createBuffer(); this.sprVao = gl.createVertexArray();
    gl.bindVertexArray(this.sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    this.itemMeshCache = new Map();
    this.entityTex = {};
    this.stats = { drawCalls: 0, sections: 0, tris: 0 };
    this.mipmaps = 4;
    this.envTex = {};
  }
  program(vs, fs) {
    const gl = this.gl;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a_pos'); gl.bindAttribLocation(p, 1, 'a_uv'); gl.bindAttribLocation(p, 2, 'a_layer'); gl.bindAttribLocation(p, 3, 'a_light'); gl.bindAttribLocation(p, 4, 'a_tint');
    gl.bindAttribLocation(p, 1, 'a_col'); gl.bindAttribLocation(p, 2, 'a_norm');
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }
  setupChunkVAO(vao, buf) {
    const gl = this.gl;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, VSTRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.SHORT, false, VSTRIDE, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, false, VSTRIDE, 10);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, VSTRIDE, 12);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, VSTRIDE, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bindVertexArray(null);
  }
  // ---- textures ----
  buildTextureArray() {
    const gl = this.gl;
    let size = 16;
    for (const n of TEX.names) { const s = TEX.src[n]; if (s && s.frames[0]) size = Math.max(size, Math.min(256, s.frames[0].width)); }
    this.texSize = size;
    const layers = TEX.names.length;
    if (this.texArr) gl.deleteTexture(this.texArr); if (this.texArr2) gl.deleteTexture(this.texArr2);
    const levels = Math.max(1, Math.min(this.mipmaps, Math.log2(size)) + 1);
    // two arrays: layers 0-2047 and 2048 on (a one-layer placeholder when there are no more)
    const n1 = Math.min(layers, 2048), n2 = Math.max(1, layers - 2048);
    this.texArr2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr2); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, n2);
    const t = gl.createTexture(); this.texArr = t;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, n1);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false;
    this.animLayers = [];
    for (let i = 0; i < layers; i++) {
      const name = TEX.names[i];
      const src = TEX.src[name];
      const nf = src ? src.frames.length : 1;
      const lvls = [];
      for (let f = 0; f < (nf > 1 ? nf : 1); f++) lvls.push(this.mipChain(this.layerImage(name, f, ctx, size), levels));
      this.uploadLayer(i, lvls[0]);
      if (nf > 1) {
        const times = src.times && src.times.length === nf ? src.times : new Array(nf).fill(src.frametime || 2);
        const period = times.reduce((a, b) => a + b, 0);
        this.animLayers.push({ layer: i, name, frame: -1, n: nf, times, period, interpolate: !!src.interpolate, lvls, size, levels, raw: src.interpolate ? [...Array(nf).keys()].map(f => this.layerImage(name, f, ctx, size)) : null });
      }
    }
    for (const tx of [this.texArr, this.texArr2]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tx);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.NEAREST_MIPMAP_LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, levels - 1);
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr);
    this.texLevels = levels;
    this.itemMeshCache.clear(); this.applyFiltering();
  }
  // Texture Filtering: None (nearest) or Anisotropic (EXT_texture_filter_anisotropic, 2^Max Anisotropy samples)
  applyFiltering() {
    const gl = this.gl; const s = (Game.instance && Game.instance.settings) || {}; if (!this.texArr) return;
    const ext = this._aniso !== undefined ? this._aniso : (this._aniso = gl.getExtension('EXT_texture_filter_anisotropic') || null);
    if (!ext) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr);
    const max = gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
    const an = s.textureFiltering === 'anisotropic' ? Math.min(max, 1 << (s.maxAnisotropy || 1)) : 1;
    gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, an);
    if (this.texArr2) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr2); gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, an); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); }
  }
  layerImage(name, f, ctx, size) {
    const src = TEX.src[name];
    ctx.clearRect(0, 0, size, size);
    if (!src) return ctx.getImageData(0, 0, size, size);
    const fr = src.frames[f % src.frames.length];
    const tmp = this._tmpCanvas || (this._tmpCanvas = document.createElement('canvas'));
    tmp.width = fr.width; tmp.height = fr.height; tmp.getContext('2d').putImageData(fr, 0, 0);
    ctx.drawImage(tmp, 0, 0, size, size);
    if (name === 'grass_block_side') {
      // composite the tinted overlay (fixed plains green; vanilla tints per biome)
      const ov = TEX.src.grass_block_side_overlay;
      if (ov) {
        const o = ov.frames[0]; const t2 = document.createElement('canvas'); t2.width = o.width; t2.height = o.height;
        const c2 = t2.getContext('2d'); c2.putImageData(o, 0, 0);
        const id = c2.getImageData(0, 0, o.width, o.height); const d = id.data;
        for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * 0x91 / 255; d[i + 1] = d[i + 1] * 0xBD / 255; d[i + 2] = d[i + 2] * 0x59 / 255; }
        c2.putImageData(id, 0, 0); ctx.drawImage(t2, 0, 0, size, size);
      }
    }
    if (!this.fancyLeaves && /_leaves$/.test(name)) {
      const id = ctx.getImageData(0, 0, size, size); const d = id.data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 128) { d[i] = 40; d[i + 1] = 40; d[i + 2] = 40; d[i + 3] = 255; }
      return id;
    }
    return ctx.getImageData(0, 0, size, size);
  }
  // box-filtered mip chain (alpha-weighted so cutout textures keep their shape)
  mipChain(img, levels) {
    const out = [img]; let cur = img;
    for (let l = 1; l < levels; l++) {
      const w = Math.max(1, cur.width >> 1), h = Math.max(1, cur.height >> 1);
      const d = new ImageData(w, h); const s = cur.data, o = d.data, W = cur.width;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const i = ((y * 2 + dy) * W + (x * 2 + dx)) * 4; const al = s[i + 3];
          r += s[i] * al; g += s[i + 1] * al; b += s[i + 2] * al; a += al; if (al > 127) n++;
        }
        const j = (y * w + x) * 4;
        if (a > 0) { o[j] = r / a; o[j + 1] = g / a; o[j + 2] = b / a; }
        o[j + 3] = n >= 2 ? 255 : (a / 4 > 200 ? 255 : (n ? 140 : a / 4));
      }
      out.push(d); cur = d;
    }
    return out;
  }
  animateTextures(tick) {
    if (!this.animLayers || !this.animLayers.length) return;
    const gl = this.gl;
    let bound = false;
    for (const a of this.animLayers) {
      // locate the frame (per-frame times from .mcmeta) and the position inside it
      let t = tick % a.period, f = 0; while (t >= a.times[f]) { t -= a.times[f]; f++; }
      let lv;
      if (a.interpolate) { // vanilla blends each frame towards the next over its duration
        const key = f * 1000 + t; if (key === a.frame) continue; a.frame = key;
        const A = a.raw[f].data, B = a.raw[(f + 1) % a.n].data, k = t / a.times[f];
        const img = new ImageData(a.size, a.size); const o = img.data;
        for (let i = 0; i < o.length; i++) o[i] = A[i] + (B[i] - A[i]) * k;
        lv = this.mipChain(img, a.levels);
      } else { if (f === a.frame) continue; a.frame = f; lv = a.lvls[f]; }
      bound = true; this.uploadLayer(a.layer, lv);
    }
  }
  // upload a layer's mip chain into whichever array holds it (the array stays bound afterwards)
  uploadLayer(layer, lv) {
    const gl = this.gl; const second = layer >= 2048; gl.bindTexture(gl.TEXTURE_2D_ARRAY, second ? this.texArr2 : this.texArr);
    const li = second ? layer - 2048 : layer;
    for (let l = 0; l < lv.length; l++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, li, lv[l].width, lv[l].height, 1, gl.RGBA, gl.UNSIGNED_BYTE, lv[l]);
  }
  makeTexture2D(img, repeat) {
    const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }
  // ---- chunk meshes ----
  uploadSection(chunk, sy, res) {
    const gl = this.gl;
    let m = chunk.meshes[sy];
    if (!res || (!res.solid && !res.trans)) { if (m) this.freeSection(chunk, sy); return; }
    if (!m) m = chunk.meshes[sy] = { s: null, t: null };
    const up = (slot, data, n) => {
      if (!data) { if (m[slot]) { gl.deleteBuffer(m[slot].buf); gl.deleteVertexArray(m[slot].vao); m[slot] = null; } return; }
      if (!m[slot]) { const vao = gl.createVertexArray(), buf = gl.createBuffer(); this.setupChunkVAO(vao, buf); m[slot] = { vao, buf, n: 0 }; }
      gl.bindBuffer(gl.ARRAY_BUFFER, m[slot].buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      m[slot].n = n;
    };
    up('s', res.solid, res.nSolid); up('t', res.trans, res.nTrans);
  }
  freeSection(chunk, sy) {
    const gl = this.gl; const m = chunk.meshes[sy]; if (!m) return;
    for (const k of ['s', 't']) if (m[k]) { gl.deleteBuffer(m[k].buf); gl.deleteVertexArray(m[k].vao); }
    chunk.meshes[sy] = null;
  }
  freeChunk(chunk) { for (let i = 0; i < SECTIONS; i++) this.freeSection(chunk, i); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * (this.resScale || 1);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  setChunkUniforms(fr) {
    const gl = this.gl, P = this.chunkProg;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view);
    gl.uniformMatrix4fv(P.u.u_model, false, this.ident);
    gl.uniform1f(P.u.u_skyDarken, fr.skyDarken); gl.uniform3fv(P.u.u_fogColor, fr.fogColor); gl.uniform2f(P.u.u_fog, fr.fogStart, fr.fogEnd);
    gl.uniform1f(P.u.u_gamma, fr.gamma); gl.uniform1f(P.u.u_ambient, fr.ambient); gl.uniform4f(P.u.u_color, 1, 1, 1, 1);
    gl.uniform2f(P.u.u_lightOverride, -1, -1); gl.uniform1f(P.u.u_flash, fr.flash || 0);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr2); gl.uniform1i(P.u.u_tex2, 6);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.uniform1i(P.u.u_tex, 0);
  }
  // fr: frame params {cam:{x,y,z,yaw,pitch}, fov, dim, renderDist,...}
  renderWorld(fr, dim) {
    const gl = this.gl; this.resize();
    const W = this.forceVP || this.canvas.width, H = this.forceVP || this.canvas.height; // forceVP: square viewport for panorama capture
    gl.viewport(0, 0, W, H);
    const far = Math.max(256, fr.renderDist * 16 * 1.8 + 64);
    M4.perspective(this.proj, fr.fov * Math.PI / 180, W / H, 0.05, far);
    M4.identity(this.view);
    if (fr.roll) M4.rz(this.view, fr.roll);
    M4.rx(this.view, -fr.cam.pitch); M4.ry(this.view, -fr.cam.yaw);
    if (fr.bob) { /* applied by caller through cam offsets */ }
    const vp = M4.mul(new Float32Array(16), this.proj, this.view);
    const planes = M4.frustumPlanes(vp);
    gl.clearColor(fr.fogColor[0], fr.fogColor[1], fr.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.stats.drawCalls = 0; this.stats.sections = 0; this.stats.tris = 0;
    this.drawSky(fr);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    gl.disable(gl.BLEND); gl.depthMask(true);
    this.setChunkUniforms(fr);
    const P = this.chunkProg;
    gl.uniform1f(P.u.u_alphaMode, 0);
    const cx = fr.cam.x, cy = fr.cam.y, cz = fr.cam.z;
    const pcx = Math.floor(cx / 16), pcz = Math.floor(cz / 16);
    const R = fr.renderDist;
    const visible = [];
    for (const c of dim.chunks.values()) {
      if (Math.abs(c.cx - pcx) > R || Math.abs(c.cz - pcz) > R) continue;
      const x0 = c.cx * 16 - cx, z0 = c.cz * 16 - cz;
      for (let sy = 0; sy < SECTIONS; sy++) {
        const m = c.meshes[sy]; if (!m) continue;
        const y0 = WORLD_MIN_Y + sy * 16 - cy;
        if (!aabbInFrustum(planes, x0, y0, z0, x0 + 16, y0 + 16, z0 + 16)) continue;
        visible.push({ m, x0, y0, z0, d: (x0 + 8) * (x0 + 8) + (y0 + 8) * (y0 + 8) + (z0 + 8) * (z0 + 8) });
      }
    }
    visible.sort((a, b) => a.d - b.d);
    for (const v of visible) {
      if (!v.m.s) continue;
      gl.uniform3f(P.u.u_offset, v.x0, v.y0, v.z0);
      gl.bindVertexArray(v.m.s.vao);
      gl.drawElements(gl.TRIANGLES, v.m.s.n / 4 * 6, gl.UNSIGNED_INT, 0);
      this.stats.drawCalls++; this.stats.sections++; this.stats.tris += v.m.s.n / 2;
    }
    this.visibleTrans = visible;
    this.planes = planes;
  }
  renderTranslucent(fr) {
    const gl = this.gl, P = this.chunkProg;
    this.setChunkUniforms(fr);
    gl.uniform1f(P.u.u_alphaMode, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    const vis = this.visibleTrans || [];
    for (let i = vis.length - 1; i >= 0; i--) {
      const v = vis[i]; if (!v.m.t) continue;
      gl.uniform3f(P.u.u_offset, v.x0, v.y0, v.z0);
      gl.bindVertexArray(v.m.t.vao);
      gl.drawElements(gl.TRIANGLES, v.m.t.n / 4 * 6, gl.UNSIGNED_INT, 0);
      this.stats.drawCalls++;
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
  // immediate dynamic mesh using chunk shader (particles, dropped items, crack overlay ...)
  drawDynamic(buf, offset, model, opts = {}) {
    if (!buf.n) return;
    const gl = this.gl, P = this.chunkProg; gl.useProgram(P.p);
    gl.uniform3f(P.u.u_offset, offset[0], offset[1], offset[2]);
    gl.uniformMatrix4fv(P.u.u_model, false, model || this.ident);
    gl.uniform2f(P.u.u_lightOverride, opts.light ? opts.light[0] : -1, opts.light ? opts.light[1] : -1);
    gl.uniform4fv(P.u.u_color, opts.color || [1, 1, 1, 1]);
    gl.bindVertexArray(this.dyn.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf.ab, 0, buf.n * VSTRIDE), gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES, buf.n / 4 * 6, gl.UNSIGNED_INT, 0);
    this.stats.drawCalls++;
  }
  drawCached(mesh, offset, model, light, color) {
    const gl = this.gl, P = this.chunkProg; gl.useProgram(P.p);
    gl.uniform3f(P.u.u_offset, offset[0], offset[1], offset[2]);
    gl.uniformMatrix4fv(P.u.u_model, false, model || this.ident);
    gl.uniform2f(P.u.u_lightOverride, light ? light[0] : -1, light ? light[1] : -1);
    gl.uniform4fv(P.u.u_color, color || [1, 1, 1, 1]);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.n / 4 * 6, gl.UNSIGNED_INT, 0);
    this.stats.drawCalls++;
  }
  // cube or flat-sprite mesh for an item, centered at origin, size 1
  itemMesh(id, ctx, key) {
    const ck = key ? id + '|' + key : id;
    let m = this.itemMeshCache.get(ck); if (m) return m;
    const buf = new MeshBuf(64, 1024);
    let im = null;
    if (VM.enabled) { try { im = VItemModels.get(id, ctx, key); } catch (e) { console.warn('item model', id, e); im = null; } }
    if (im) { VItemModels.fillBuf(buf, im); buf.flat = im.generated; } else buildItemGeometry(buf, id);
    const gl = this.gl; const vao = gl.createVertexArray(), b = gl.createBuffer(); this.setupChunkVAO(vao, b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, buf.slice(), gl.STATIC_DRAW);
    m = { vao, buf: b, n: buf.n, flat: buf.flat, scale: 0.25, vim: im, groundLift: im ? VItemModels.groundLift(im) : 0 };
    this.itemMeshCache.set(ck, m); return m;
  }
  // ---- lines ----
  drawLines(verts, color, model, depth = true) {
    const gl = this.gl, P = this.colProg; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, model || this.ident);
    gl.uniform4f(P.u.u_mul, 1, 1, 1, 1);
    const data = new Float32Array(verts.length / 3 * 7);
    for (let i = 0, j = 0; i < verts.length; i += 3, j += 7) { data[j] = verts[i]; data[j + 1] = verts[i + 1]; data[j + 2] = verts[i + 2]; data[j + 3] = color[0]; data[j + 4] = color[1]; data[j + 5] = color[2]; data[j + 6] = color[3]; }
    gl.bindVertexArray(this.colVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (!depth) gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.LINES, 0, verts.length / 3);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  }
  drawColorTris(data, n, model, mode) {
    const gl = this.gl, P = this.colProg; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, model || this.ident);
    gl.uniform4f(P.u.u_mul, 1, 1, 1, 1);
    gl.bindVertexArray(this.colVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.drawArrays(mode === undefined ? gl.TRIANGLES : mode, 0, n);
  }
  // ---- sky ----
  drawSky(fr) {
    if (fr.dim !== 0 || fr.underwater) return;
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    // gradient dome: horizon = fog color, zenith = sky color
    const sc = fr.skyColor, fc = fr.fogColor;
    const verts = []; const N = 16;
    const push = (x, y, z, c, a = 1) => verts.push(x, y, z, c[0], c[1], c[2], a);
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
      const r = 100;
      push(0, 60, 0, sc); push(Math.cos(a1) * r, 8, Math.sin(a1) * r, sc); push(Math.cos(a0) * r, 8, Math.sin(a0) * r, sc);
      push(Math.cos(a0) * r, 8, Math.sin(a0) * r, sc); push(Math.cos(a1) * r, 8, Math.sin(a1) * r, sc); push(Math.cos(a1) * r, -10, Math.sin(a1) * r, fc);
      push(Math.cos(a0) * r, 8, Math.sin(a0) * r, sc); push(Math.cos(a1) * r, -10, Math.sin(a1) * r, fc); push(Math.cos(a0) * r, -10, Math.sin(a0) * r, fc);
    }
    // sunrise/sunset glow
    if (fr.sunrise) {
      const sr = fr.sunrise; const dir = fr.sunAngleSin > 0 ? 1 : -1;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N - 0.5) * Math.PI, a1 = ((i + 1) / N - 0.5) * Math.PI;
        const r = 100;
        push(dir * 100, 2, 0, sr, sr[3]); push(dir * r * Math.cos(a0) * 0.6 + dir * 40, 30 * Math.cos(a0 * 2) * 0 + 25, r * Math.sin(a0), sr, 0); push(dir * r * Math.cos(a1) * 0.6 + dir * 40, 25, r * Math.sin(a1), sr, 0);
      }
    }
    const model = M4.create();
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawColorTris(new Float32Array(verts), verts.length / 7, model);
    // stars
    if (fr.starBrightness > 0.01) {
      if (!this.starData) {
        const r = RNG(10842); const sv = [];
        for (let i = 0; i < 1500; i++) {
          let x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1; const l = Math.hypot(x, y, z); if (l > 1 || l < 0.01) continue; x /= l; y /= l; z /= l;
          const s = 0.15 + r() * 0.1; const px = x * 100, py = y * 100, pz = z * 100;
          // small quad facing center
          const up = Math.abs(y) > 0.9 ? [1, 0, 0] : [0, 1, 0];
          const ax = [up[1] * z - up[2] * y, up[2] * x - up[0] * z, up[0] * y - up[1] * x]; const al = Math.hypot(...ax); ax[0] /= al; ax[1] /= al; ax[2] /= al;
          const bx = [y * ax[2] - z * ax[1], z * ax[0] - x * ax[2], x * ax[1] - y * ax[0]];
          const c = (sx, sy) => sv.push(px + (ax[0] * sx + bx[0] * sy) * s * 2, py + (ax[1] * sx + bx[1] * sy) * s * 2, pz + (ax[2] * sx + bx[2] * sy) * s * 2, 1, 1, 1, 1);
          c(-1, -1); c(1, -1); c(1, 1); c(-1, -1); c(1, 1); c(-1, 1);
        }
        this.starData = new Float32Array(sv);
      }
      const P = this.colProg;
      const m = M4.create(); M4.rx(m, fr.celestial * Math.PI * 2);
      gl.useProgram(P.p); gl.uniform4f(P.u.u_mul, 1, 1, 1, fr.starBrightness);
      gl.uniformMatrix4fv(P.u.u_model, false, m);
      gl.bindVertexArray(this.colVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf); gl.bufferData(gl.ARRAY_BUFFER, this.starData, gl.STREAM_DRAW);
      gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view);
      gl.drawArrays(gl.TRIANGLES, 0, this.starData.length / 7);
    }
    // sun & moon
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const m = M4.create(); M4.ry(m, -Math.PI / 2); M4.rx(m, fr.celestial * Math.PI * 2);
    const rainF = 1 - fr.rain;
    this.drawSprite(this.envTex.sun, m, [0, 100, 0], 30, [0, 0, 1, 1], [1, 1, 1, rainF]);
    const ph = fr.moonPhase; const u = (ph % 4) / 4, v = Math.floor(ph / 4) / 2;
    const m2 = M4.create(); M4.ry(m2, -Math.PI / 2); M4.rx(m2, fr.celestial * Math.PI * 2 + Math.PI);
    this.drawSprite(this.envTex.moon, m2, [0, 100, 0], 20, [u, v, u + 0.25, v + 0.5], [1, 1, 1, rainF]);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  }
  drawSprite(tex, model, center, size, uv, mul) {
    if (!tex) return;
    const gl = this.gl, P = this.sprProg; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, model);
    gl.uniform4fv(P.u.u_mul, mul);
    const h = size / 2, [x, y, z] = center;
    const d = new Float32Array([x - h, y, z - h, uv[0], uv[1], x + h, y, z - h, uv[2], uv[1], x + h, y, z + h, uv[2], uv[3], x - h, y, z - h, uv[0], uv[1], x + h, y, z + h, uv[2], uv[3], x - h, y, z + h, uv[0], uv[3]]);
    gl.bindVertexArray(this.sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.u_tex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  drawClouds(fr) {
    if (fr.dim !== 0 || !this.envTex.clouds || fr.clouds === 0) return;
    const gl = this.gl, P = this.sprProg; gl.useProgram(P.p);
    const cloudY = 192.33 - fr.cam.y;
    const scale = 12; // blocks per texel
    const span = Math.max(((Game.instance && Game.instance.settings.cloudDistance) || 12) * 16, 64); // Cloud Distance (chunks)
    const texSize = this.cloudSize || 256;
    const off = fr.cloudOffset; // blocks moved
    const u0 = (fr.cam.x - span + off) / (scale * texSize), u1 = (fr.cam.x + span + off) / (scale * texSize);
    const v0 = (fr.cam.z - span) / (scale * texSize), v1 = (fr.cam.z + span) / (scale * texSize);
    const d = new Float32Array([-span, cloudY, -span, u0, v0, span, cloudY, -span, u1, v0, span, cloudY, span, u1, v1, -span, cloudY, -span, u0, v0, span, cloudY, span, u1, v1, -span, cloudY, span, u0, v1]);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, this.ident);
    const b = fr.cloudBrightness; gl.uniform4f(P.u.u_mul, b, b, b * 1.02, 0.8);
    gl.bindVertexArray(this.sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.envTex.clouds); gl.uniform1i(P.u.u_tex, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  // ---- entity models ----
  entityTexture(key, img) {
    if (this.entityTex[key]) return this.entityTex[key];
    const t = this.makeTexture2D(img, false); this.entityTex[key] = t; return t;
  }
  drawModel(geom, tex, model, offset, light, fr, tint, hurt) {
    const gl = this.gl, P = this.entProg; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, model);
    gl.uniform3f(P.u.u_offset, offset[0], offset[1], offset[2]);
    gl.uniform2f(P.u.u_light, light[0], light[1]); gl.uniform1f(P.u.u_skyDarken, fr.skyDarken); gl.uniform3fv(P.u.u_fogColor, fr.fogColor); gl.uniform2f(P.u.u_fog, fr.fogStart, fr.fogEnd);
    gl.uniform1f(P.u.u_gamma, fr.gamma); gl.uniform1f(P.u.u_ambient, fr.ambient); gl.uniform4fv(P.u.u_tint, tint || [1, 1, 1, 1]); gl.uniform1f(P.u.u_hurt, hurt || 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.u_tex, 0);
    gl.bindVertexArray(this.entVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.entBuf); gl.bufferData(gl.ARRAY_BUFFER, geom, gl.STREAM_DRAW);
    gl.disable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, geom.length / 8 / 4 * 6, gl.UNSIGNED_INT, 0);
    gl.enable(gl.CULL_FACE);
    this.stats.drawCalls++;
  }
}
// Item geometry: blocks as small cubes (or block model), items as extruded flat sprite
function buildItemGeometry(buf, id) {
  const it = ITEMS[id];
  const full = [0xF0, 0xF0];
  if (it && it.block && it.blockTex && !it.flat) {
    const def = BLOCK_BY_NAME[it.block];
    const v = mkb(def.id, def.axisBlock ? 0 : def.facingBlock ? 0 : 0);
    if (def.model === 'cube') {
      for (let d = 0; d < 6; d++) {
        const F = FACE[d]; const layer = Mesher.faceLayer(def, v, d === 0 ? 0 : d, 0, 0, 0);
        const tint = def.tint && def.tint !== 'grass_top' ? (def.tint === 'birch' ? 0x80A755 : def.tint === 'spruce' ? 0x619961 : def.tint === 'water' ? 0x3F76E4 : 0x77AB2F) : (def.tint === 'grass_top' && d === 5 ? 0x91BD59 : 0xFFFFFF);
        const pts = F.c.map(c => [c[0] - 0.5, c[1] - 0.5, c[2] - 0.5]);
        Mesher.quad(buf, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], layer, 0xFF, F.shade, tint);
      }
      return;
    }
    if (def.model === 'boxes') {
      const boxes = blockBoxes(def, mkb(def.id, def.slab ? 0 : 0), () => 0);
      for (const bx of boxes) Mesher.box(buf, -0.5, -0.5, -0.5, bx.from, bx.to, bx.faces, 0xFF, bx.rot);
      return;
    }
  }
  // flat item: extruded sprite (front/back quads + edge pixels approximated by thin sides)
  buf.flat = true;
  let texName = it ? it.tex : id;
  if (it && it.block && (it.flat || !it.blockTex)) { const def = BLOCK_BY_NAME[it.block]; if (def && it.blockTex !== false && TEX.index[it.tex] === undefined) texName = typeof def.tex === 'string' ? def.tex : (def.tex.side || def.tex.top); }
  if (TEX.index[texName] === undefined && it && it.block) { const def = BLOCK_BY_NAME[it.block]; texName = typeof def.tex === 'string' ? def.tex : Object.values(def.tex)[0]; }
  const layer = TEX.index[texName] !== undefined ? TEX.index[texName] : 0;
  let tint = 0xFFFFFF;
  if (it && it.block) { const def = BLOCK_BY_NAME[it.block]; if (def && def.tint === 'grass') tint = 0x91BD59; if (def && def.tint === 'foliage') tint = 0x77AB2F; }
  const t = 1 / 32;
  Mesher.quad(buf, [[-0.5, -0.5, t], [0.5, -0.5, t], [0.5, 0.5, t], [-0.5, 0.5, t]], [[0, 1], [1, 1], [1, 0], [0, 0]], layer, 0xFF, 255, tint);
  Mesher.quad(buf, [[0.5, -0.5, -t], [-0.5, -0.5, -t], [-0.5, 0.5, -t], [0.5, 0.5, -t]], [[1, 1], [0, 1], [0, 0], [1, 0]], layer, 0xFF, 200, tint);
  // extrusion: thin alpha-tested slices through every texel row and column
  for (let i = 0; i < 16; i++) {
    const y = 0.5 - i / 16 - 1 / 32; const v0 = i / 16, v1 = (i + 1) / 16;
    Mesher.quad(buf, [[-0.5, y, -t], [0.5, y, -t], [0.5, y, t], [-0.5, y, t]], [[0, v1], [1, v1], [1, v0], [0, v0]], layer, 0xFF, 220, tint, 0, true);
    const x = -0.5 + i / 16 + 1 / 32; const u0 = i / 16, u1 = (i + 1) / 16;
    Mesher.quad(buf, [[x, -0.5, t], [x, -0.5, -t], [x, 0.5, -t], [x, 0.5, t]], [[u0, 1], [u1, 1], [u1, 0], [u0, 0]], layer, 0xFF, 170, tint, 0, true);
  }
}
