// ===== Enchanting table book (BookModel + EnchantingTableBlockEntity animation), with the pack's enchanting_table_book.png =====
// Model parts in ModelPart units (1/16 block, y down), from BookModel.createBodyLayer.
MODELS.book = { tex: [64, 32], yOffset: 0, parts: {
  left_lid: { p: [0, 0, -1], c: [{ o: [-6, -5, -0.005], s: [6, 10, 0.005], uv: [0, 0] }] },
  right_lid: { p: [0, 0, 1], c: [{ o: [0, -5, -0.005], s: [6, 10, 0.005], uv: [16, 0] }] },
  seam: { p: [0, 0, 0], r: [0, Math.PI / 2, 0], c: [{ o: [-1, -5, 0], s: [2, 10, 0.005], uv: [12, 0] }] },
  left_pages: { p: [0, 0, 0], c: [{ o: [0, -4, -0.99], s: [5, 8, 1], uv: [0, 10] }] },
  right_pages: { p: [0, 0, 0], c: [{ o: [0, -4, -0.01], s: [5, 8, 1], uv: [12, 10] }] },
  flip_page1: { p: [0, 0, 0], c: [{ o: [0, -4, 0], s: [5, 8, 0.005], uv: [24, 10] }] },
  flip_page2: { p: [0, 0, 0], c: [{ o: [0, -4, 0], s: [5, 8, 0.005], uv: [24, 10] }] },
} };
const VBook = {
  states: new Map(),
  // BookModel.setupAnim
  pose(time, rightFlip, leftFlip, open) {
    const f = (Math.sin(time * 0.02) * 0.1 + 1.25) * open; const sx = Math.sin(f);
    return { left_lid: { ry: Math.PI + f }, right_lid: { ry: -f }, left_pages: { ry: f, dx: sx }, right_pages: { ry: -f, dx: sx },
      flip_page1: { ry: f - f * 2 * rightFlip, dx: sx }, flip_page2: { ry: f - f * 2 * leftFlip, dx: sx } };
  },
  frac(v) { return v - Math.floor(v); },
  // EnchantingTableBlockEntity.bookAnimationTick
  tick(game) {
    const p = game.player; if (!p || !game.dim) return;
    const seen = new Set();
    for (const c of game.dim.chunks.values()) {
      if (!c.specials) continue;
      for (const L of c.specials) if (L) for (let i = 0; i < L.length; i += 3) {
        const x = L[i], y = L[i + 1], z = L[i + 2]; const k = x + ',' + y + ',' + z; seen.add(k);
        if ((x - p.x) ** 2 + (z - p.z) ** 2 > 64 * 64) continue;
        let s = this.states.get(k); if (!s) { s = { time: 0, flip: 0, oFlip: 0, flipT: 0, flipA: 0, open: 0, oOpen: 0, rot: 0, oRot: 0, tRot: 0 }; this.states.set(k, s); }
        s.oOpen = s.open; s.oRot = s.rot;
        const dx = p.x - (x + 0.5), dy = p.y - (y + 0.5), dz = p.z - (z + 0.5);
        if (dx * dx + dy * dy + dz * dz <= 9 && !p.spectator) {
          s.tRot = Math.atan2(dz, dx); s.open += 0.1;
          if (s.open < 0.5 || Math.random() * 40 < 1) { const f1 = s.flipT; do { s.flipT += Math.floor(Math.random() * 4) - Math.floor(Math.random() * 4); } while (f1 === s.flipT); }
        } else { s.tRot += 0.02; s.open -= 0.1; }
        const wrap = (a) => { while (a >= Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
        s.rot = wrap(s.rot); s.tRot = wrap(s.tRot); s.rot += wrap(s.tRot - s.rot) * 0.4;
        s.open = clamp(s.open, 0, 1); s.time++;
        s.oFlip = s.flip; const f = clamp((s.flipT - s.flip) * 0.4, -0.2, 0.2); s.flipA += (f - s.flipA) * 0.9; s.flip += s.flipA;
      }
    }
    for (const k of this.states.keys()) if (!seen.has(k)) this.states.delete(k);
  },
  tex(r) { return ENTITY_IMG.book && ENTITY_IMG.book.imported ? r.entityTexture('book' + (Assets.entityVersion || 0), ENTITY_IMG.book) : null; },
  geom(time, flip, open) {
    const f4 = this.frac(flip + 0.25) * 1.6 - 0.3, f5 = this.frac(flip + 0.75) * 1.6 - 0.3;
    return buildModelGeometry(MODELS.book, this.pose(time, clamp(f4, 0, 1), clamp(f5, 0, 1), open));
  },
  // EnchantTableRenderer
  render(game, fr, partial) {
    const r = game.renderer; const tex = this.tex(r); if (!tex || !this.states.size) return;
    const cam = fr.cam; const m = M4.create();
    for (const [k, s] of this.states) {
      const [x, y, z] = k.split(',').map(Number); if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > (fr.renderDist * 16) ** 2) continue;
      if (r.planes && !aabbInFrustum(r.planes, x - cam.x, y - cam.y, z - cam.z, x + 1 - cam.x, y + 2 - cam.y, z + 1 - cam.z)) continue;
      const t = s.time + partial; let d = s.rot - s.oRot; while (d >= Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      M4.identity(m); M4.t(m, 0.5, 0.75 + 0.1 + Math.sin(t * 0.1) * 0.01, 0.5); M4.ry(m, -(s.oRot + d * partial)); M4.rz(m, 80 * Math.PI / 180);
      M4.s(m, -1, -1, 1); // ModelPart space (geometry is emitted in entity space by buildModelGeometry)
      const L = game.dim.getLight(x, y + 1, z); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      r.drawModel(this.geom(t, lerp(s.oFlip, s.flip, partial), lerp(s.oOpen, s.open, partial)), tex, m, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
    }
  },
};

// EnchantmentScreen book: opens while enchantments are offered, flips pages when the item changes
const VBookGui = {
  st: null, fb: null,
  reset() { this.st = { open: 0, oOpen: 0, flip: 0, oFlip: 0, flipT: 0, flipA: 0, last: null }; },
  tick(item, offered) {
    const s = this.st || (this.reset(), this.st);
    if (item !== s.last) { s.last = item; do { s.flipT += Math.floor(Math.random() * 4) - Math.floor(Math.random() * 4); } while (s.flip <= s.flipT + 1 && s.flip >= s.flipT - 1); }
    s.oFlip = s.flip; s.oOpen = s.open; s.open = clamp(s.open + (offered ? 0.2 : -0.2), 0, 1);
    const f1 = clamp((s.flipT - s.flip) * 0.4, -0.2, 0.2); s.flipA += (f1 - s.flipA) * 0.9; s.flip += s.flipA;
  },
  // canvas covers window pixels [X0, X0+W) x [Y0, Y0+H)
  X0: 8, Y0: 2, W: 50, H: 56,
  render(cv) {
    const g = Game.instance; const r = g && g.renderer; const tex = r && VBook.tex(r); if (!tex || !this.st) return false;
    const gl = r.gl; const gs = UI.slotScale(); const W = Math.round(this.W * gs), H = Math.round(this.H * gs);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (!this.fb || this.w !== W || this.h !== H) {
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tx); gl.deleteRenderbuffer(this.depth); }
      this.tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tx, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      this.w = W; this.h = H;
    }
    const s = this.st; const open = s.open, flip = s.flip; const D = Math.PI / 180;
    // GUI space is y-down: ortho over the canvas window region, then flip y
    const saveP = r.proj.slice(), saveV = r.view.slice();
    M4.ortho(r.proj, this.X0, this.X0 + this.W, -(this.Y0 + this.H), -this.Y0, -200, 200); M4.identity(r.view);
    const m = M4.create(); M4.s(m, 1, -1, 1);
    M4.t(m, 33, 31, 0); M4.s(m, -40, 40, 40); M4.rx(m, 25 * D); M4.t(m, (1 - open) * 0.2, (1 - open) * 0.1, (1 - open) * 0.25);
    M4.ry(m, (-(1 - open) * 90 - 90) * D); M4.rx(m, Math.PI);
    M4.s(m, -1, -1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    r.drawModel(VBook.geom(0, flip, open), tex, m, [0, 0, 0], [1, 1], { skyDarken: 0, fogColor: [0, 0, 0], fogStart: 1e4, fogEnd: 2e4, gamma: 0.5, ambient: 0 }, [1, 1, 1, 1], 0);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, r.canvas.width, r.canvas.height); r.proj.set(saveP); r.view.set(saveV);
    const x = cv.getContext('2d'); const id = x.createImageData(W, H);
    for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    x.putImageData(id, 0, 0); return true;
  },
};
