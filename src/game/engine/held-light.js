// ===== Held light: a torch (or any light block, or a lava bucket) in either hand lights up the area around the player =====
// Not in vanilla Java (it is in Bedrock Edition and in mods such as LambDynamicLights). The light spreads exactly like a
// placed block's: the item's light level at the player's body, one level less per block, stopped by opaque blocks and
// reduced by water, leaves and other partly transparent blocks. The result is a 32x32x32 volume around the player that
// the world shader samples, and entities, held items and the hand are lit by it too.
const DynLight = {
  N: 32, grid: new Uint8Array(32 * 32 * 32), origin: [0, 0, 0], level: 0, key: '', tex: null, dirty: false, ticks: 0,
  // light level an item gives off when held
  emission(st) {
    if (!st) return 0;
    if (st.id === 'lava_bucket') return 15;
    const it = ITEMS[st.id]; const def = it && it.block && BLOCK_BY_NAME[it.block];
    return def && def.light ? def.light : 0;
  },
  held(p) { return p && !p.dead && !p.spectator ? Math.max(this.emission(p.heldStack()), this.emission(p.offhand)) : 0; },
  // recompute when the source moves to another block, the item changes, or every few ticks (blocks around may change)
  update(g) {
    const p = g.player; const lv = this.held(p);
    if (!lv || !g.dim) { if (this.level) { this.level = 0; this.grid.fill(0); this.dirty = true; } return; }
    const sx = Math.floor(p.x), sy = Math.floor(p.y + Math.min(1, p.h * 0.6)), sz = Math.floor(p.z);
    const key = sx + ',' + sy + ',' + sz + ',' + lv + ',' + g.dim.id;
    if (key === this.key && ++this.ticks < 10) return;
    this.key = key; this.ticks = 0; this.level = lv;
    const N = this.N, H = N >> 1, G = this.grid; G.fill(0);
    const ox = sx - H, oy = sy - H, oz = sz - H; this.origin = [ox, oy, oz];
    const dim = g.dim; const op = (x, y, z) => blockLightOpacity(dim.getBlock(x, y, z));
    const idx = (x, y, z) => ((y * N) + z) * N + x;
    const q = this.q || (this.q = new Int32Array(N * N * N)); let qh = 0, qt = 0;
    const start = (x, y, z) => { // the body block, or the one above it when the body is inside a solid block
      if (op(ox + x, oy + y, oz + z) >= 15) return false;
      G[idx(x, y, z)] = lv; q[qt++] = idx(x, y, z); return true;
    };
    if (!start(H, H, H)) start(H, H + 1, H);
    while (qh < qt) {
      const i = q[qh++]; const l = G[i]; if (l <= 1) continue;
      const x = i % N, z = ((i / N) | 0) % N, y = (i / (N * N)) | 0;
      for (let d = 0; d < 6; d++) {
        const nx = x + (d === 0 ? -1 : d === 1 ? 1 : 0), ny = y + (d === 2 ? -1 : d === 3 ? 1 : 0), nz = z + (d === 4 ? -1 : d === 5 ? 1 : 0);
        if (nx < 0 || ny < 0 || nz < 0 || nx >= N || ny >= N || nz >= N) continue;
        const o = op(ox + nx, oy + ny, oz + nz); if (o >= 15) continue;
        const nl = l - Math.max(1, o); if (nl <= 0) continue;
        const j = idx(nx, ny, nz); if (G[j] >= nl) continue;
        G[j] = nl; q[qt++] = j;
      }
    }
    this.dirty = true;
  },
  // block light level of the held light at a block (0 outside the volume)
  at(x, y, z) {
    if (!this.level) return 0;
    const N = this.N; const lx = x - this.origin[0], ly = y - this.origin[1], lz = z - this.origin[2];
    if (lx < 0 || ly < 0 || lz < 0 || lx >= N || ly >= N || lz >= N) return 0;
    return this.grid[((ly * N) + lz) * N + lx];
  },
  // light value (sky<<4|block) with the held light added, for entities, dropped items and the hand
  light(dim, x, y, z) {
    const L = dim.getLight(x, y, z); const d = this.at(x, y, z); if (!d) return L;
    return L < 0 ? (0xF0 | d) : ((L & 0xF0) | Math.max(L & 15, d));
  },
  upload(r) {
    const gl = r.gl, N = this.N;
    if (!this.tex) {
      this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, this.tex);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE0); this.dirty = true;
    }
    if (!this.dirty) return; this.dirty = false;
    const px = new Uint8Array(this.grid.length); for (let i = 0; i < px.length; i++) px[i] = this.grid[i] * 17; // 0..15 -> 0..255
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RED, gl.UNSIGNED_BYTE, px);
    gl.activeTexture(gl.TEXTURE0);
  },
};
// world shader: bind the volume with every chunk draw (setChunkUniforms is called before all of them)
(function () {
  const R = Renderer.prototype; const set = R.setChunkUniforms;
  R.setChunkUniforms = function (fr) {
    set.call(this, fr); const gl = this.gl, P = this.chunkProg;
    const g = Game.instance; const on = DynLight.level > 0 && g && g.dim && fr && fr.cam && fr.dim === g.dim.id;
    if (!P.u.u_dynOn) return;
    gl.uniform1f(P.u.u_dynOn, on ? 1 : 0);
    // the 3D sampler always points at its own unit: two samplers of different types on one unit fail every draw
    DynLight.upload(this);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, DynLight.tex); gl.uniform1i(P.u.u_dyn, 3); gl.activeTexture(gl.TEXTURE0);
    if (on) {
      const o = DynLight.origin; gl.uniform3f(P.u.u_dynOrigin, o[0] - fr.cam.x, o[1] - fr.cam.y, o[2] - fr.cam.z);
    }
  };
  const tick = Game.prototype.tick;
  Game.prototype.tick = function () { const r = tick.apply(this, arguments); try { if (this.player && this.world) DynLight.update(this); } catch (e) { } return r; };
})();
