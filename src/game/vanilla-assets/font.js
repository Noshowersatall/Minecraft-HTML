// ===== Minecraft bitmap font from the imported pack (font/include/default.json + textures/font/*.png) =====
// The bitmap glyphs are converted, pixel for pixel, into square TrueType outlines and registered with the FontFace
// API, so all HTML text (menus, container labels, chat, tooltips) uses the pack's own font. 1 em = 8 font pixels.
const VFont = {
  loaded: false, face: null,
  async build(files, pngFn) {
    const T = 'assets/minecraft/';
    const j = VP.json('font/include/default.json'); if (!j || !j.providers) return false;
    const glyphs = new Map(); // codepoint -> { adv, rects: [[x0, y0, x1, y1]] } in font pixels (y up from baseline)
    for (const p of j.providers) {
      if (VP.rl(p.type || '') !== 'bitmap' || !p.chars) continue;
      const file = T + 'textures/' + VP.rl(p.file); if (!files.has(file)) continue;
      const cv = await pngFn(file); const x = cv.getContext('2d', { willReadFrequently: true }); const img = x.getImageData(0, 0, cv.width, cv.height).data;
      const rows = p.chars.map(r => Array.from(r)); const cols = Math.max(...rows.map(r => r.length));
      const cw = Math.floor(cv.width / cols), ch = Math.floor(cv.height / rows.length); const H = p.height || 8, asc = p.ascent; const sc = H / ch;
      const opaque = (px, py) => img[(py * cv.width + px) * 4 + 3] > 0;
      rows.forEach((r, ri) => r.forEach((c, ci) => {
        const cp = c.codePointAt(0); if (!cp || glyphs.has(cp)) return;
        let w = 0; for (let gx = cw - 1; gx >= 0 && !w; gx--) for (let gy = 0; gy < ch; gy++) if (opaque(ci * cw + gx, ri * ch + gy)) { w = gx + 1; break; }
        const rects = [];
        for (let gy = 0; gy < ch; gy++) { let run = -1; for (let gx = 0; gx <= w; gx++) { const o = gx < w && opaque(ci * cw + gx, ri * ch + gy); if (o && run < 0) run = gx; if (!o && run >= 0) { rects.push([run * sc, asc - (gy + 1) * sc, gx * sc, asc - gy * sc]); run = -1; } } }
        glyphs.set(cp, { adv: Math.floor(0.5 + w * sc) + 1, rects });
      }));
    }
    if (!glyphs.size) return false;
    glyphs.set(32, { adv: 4, rects: [] });
    this.adv = new Map([...glyphs].map(([k, v]) => [k, v.adv])); if (typeof MCText !== 'undefined') MCText.obfPool = null;
    const ttf = this.ttf(glyphs);
    try {
      if (this.face) document.fonts.delete(this.face);
      const face = new FontFace('MCPack', ttf); await face.load(); document.fonts.add(face); this.face = face; this.loaded = true;
      document.documentElement.classList.add('mcfont');
    } catch (e) { console.warn('pack font rejected', e); return false; }
    return true;
  },
  clear() { if (this.face) { try { document.fonts.delete(this.face); } catch (e) { } } this.face = null; this.loaded = false; document.documentElement.classList.remove('mcfont'); },
  // ---- minimal TrueType writer: one rectangle contour per horizontal pixel run ----
  ttf(glyphs) {
    const U = 128; // font units per font pixel (unitsPerEm 1024 = 8 px)
    const cps = [...glyphs.keys()].filter(c => c <= 0xFFFF).sort((a, b) => a - b);
    const order = [null].concat(cps); // glyph 0 = .notdef
    const glyfParts = [], loca = [0]; let maxPts = 0, maxCont = 0, xMinAll = 0, yMinAll = 0, xMaxAll = 0, yMaxAll = 0, advMax = 0;
    const hmtx = [];
    for (const cp of order) {
      const g = cp === null ? { adv: 6, rects: [] } : glyphs.get(cp);
      const adv = Math.round(g.adv * U); advMax = Math.max(advMax, adv);
      if (!g.rects.length) { hmtx.push([adv, 0]); loca.push(loca[loca.length - 1]); continue; }
      const R = g.rects.map(r => r.map(v => Math.round(v * U)));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const r of R) { x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]); }
      xMinAll = Math.min(xMinAll, x0); yMinAll = Math.min(yMinAll, y0); xMaxAll = Math.max(xMaxAll, x1); yMaxAll = Math.max(yMaxAll, y1);
      const nc = R.length, np = nc * 4; maxPts = Math.max(maxPts, np); maxCont = Math.max(maxCont, nc);
      const b = []; const w16 = (v) => b.push((v >> 8) & 255, v & 255);
      w16(nc); w16(x0); w16(y0); w16(x1); w16(y1);
      for (let i = 0; i < nc; i++) w16(i * 4 + 3);
      w16(0); // instructions
      for (let i = 0; i < np; i++) b.push(1); // on-curve, 16-bit deltas
      const pts = []; for (const [a, c, d, e] of R) pts.push([a, c], [a, e], [d, e], [d, c]); // clockwise
      let px = 0; for (const p of pts) { w16(p[0] - px); px = p[0]; }
      let py = 0; for (const p of pts) { w16(p[1] - py); py = p[1]; }
      while (b.length % 4) b.push(0);
      glyfParts.push(b); loca.push(loca[loca.length - 1] + b.length);
      hmtx.push([adv, x0]);
    }
    const glyf = new Uint8Array(loca[loca.length - 1]); { let o = 0; for (const p of glyfParts) { glyf.set(p, o); o += p.length; } }
    const n = order.length;
    const W = (size) => { const dv = new DataView(new ArrayBuffer(size)); let o = 0; return { dv, u8: (v) => { dv.setUint8(o, v); o += 1; }, u16: (v) => { dv.setUint16(o, v); o += 2; }, i16: (v) => { dv.setInt16(o, v); o += 2; }, u32: (v) => { dv.setUint32(o, v >>> 0); o += 4; }, pos: () => o, buf: () => new Uint8Array(dv.buffer) }; };
    const head = W(54); head.u32(0x00010000); head.u32(0x00010000); head.u32(0); head.u32(0x5F0F3CF5); head.u16(0x000B); head.u16(1024);
    head.u32(0); head.u32(0); head.u32(0); head.u32(0); head.i16(xMinAll); head.i16(yMinAll); head.i16(xMaxAll); head.i16(yMaxAll); head.u16(0); head.u16(8); head.i16(2); head.i16(1); head.i16(0);
    const asc = 7 * U + 2 * U, desc = -(2 * U);
    const hhea = W(36); hhea.u32(0x00010000); hhea.i16(asc); hhea.i16(desc); hhea.i16(0); hhea.u16(advMax); hhea.i16(0); hhea.i16(0); hhea.i16(xMaxAll); hhea.i16(1); hhea.i16(0); hhea.i16(0); for (let i = 0; i < 5; i++) hhea.i16(0); hhea.u16(n);
    const maxp = W(32); maxp.u32(0x00010000); maxp.u16(n); maxp.u16(maxPts); maxp.u16(maxCont); maxp.u16(0); maxp.u16(0); maxp.u16(2); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0);
    const hm = W(n * 4); for (const [a, l] of hmtx) { hm.u16(a); hm.i16(l); }
    const lc = W(loca.length * 4); for (const v of loca) lc.u32(v);
    // cmap format 4, one segment per code point
    const segs = cps.map((c, i) => [c, c, i + 1]).concat([[0xFFFF, 0xFFFF, 0]]); const sc2 = segs.length * 2;
    const cm = W(12 + 16 + segs.length * 8); cm.u16(0); cm.u16(1); cm.u16(3); cm.u16(1); cm.u32(12);
    cm.u16(4); cm.u16(16 + segs.length * 8); cm.u16(0); cm.u16(sc2); const es = Math.floor(Math.log2(segs.length)); cm.u16(2 * 2 ** es); cm.u16(es); cm.u16(sc2 - 2 * 2 ** es);
    for (const s of segs) cm.u16(s[1]); cm.u16(0); for (const s of segs) cm.u16(s[0]); for (const s of segs) cm.u16(s[0] === 0xFFFF ? 1 : (s[2] - s[0]) & 0xFFFF); for (const s of segs) cm.u16(0);
    const os2 = W(96); os2.u16(4); os2.i16(Math.round(advMax / 2)); os2.u16(400); os2.u16(5); os2.u16(0); for (let i = 0; i < 4; i++) os2.i16(256); for (let i = 0; i < 4; i++) os2.i16(256); os2.i16(64); os2.i16(400); os2.i16(0);
    for (let i = 0; i < 10; i++) os2.u8(0); for (let i = 0; i < 4; i++) os2.u32(0); os2.u32(0x4D435046); os2.u16(0x40); os2.u16(cps[0]); os2.u16(Math.min(0xFFFF, cps[cps.length - 1]));
    os2.i16(asc); os2.i16(desc); os2.i16(0); os2.u16(asc); os2.u16(-desc); os2.u32(1); os2.u32(0); os2.i16(5 * U); os2.i16(7 * U); os2.u16(0); os2.u16(32); os2.u16(0);
    const names = [[1, 'MCPack'], [2, 'Regular'], [4, 'MCPack'], [6, 'MCPack-Regular']]; const strs = names.map(([, s]) => [...s].flatMap(ch => [0, ch.charCodeAt(0)]));
    const nm = W(6 + names.length * 12 + strs.reduce((a, s) => a + s.length, 0)); nm.u16(0); nm.u16(names.length); nm.u16(6 + names.length * 12); let so = 0;
    names.forEach(([id], i) => { nm.u16(3); nm.u16(1); nm.u16(0x409); nm.u16(id); nm.u16(strs[i].length); nm.u16(so); so += strs[i].length; }); for (const s of strs) for (const v of s) nm.u8(v);
    const post = W(32); post.u32(0x00030000); for (let i = 0; i < 7; i++) post.u32(0);
    const tables = { 'OS/2': os2.buf(), cmap: cm.buf(), glyf, head: head.buf(), hhea: hhea.buf(), hmtx: hm.buf(), loca: lc.buf(), maxp: maxp.buf(), name: nm.buf(), post: post.buf() };
    const tags = Object.keys(tables).sort(); const nt = tags.length; let off = 12 + nt * 16; const pad = (l) => (l + 3) & ~3;
    const total = off + tags.reduce((a, t) => a + pad(tables[t].length), 0); const out = new Uint8Array(total); const dv = new DataView(out.buffer);
    const es2 = Math.floor(Math.log2(nt)); dv.setUint32(0, 0x00010000); dv.setUint16(4, nt); dv.setUint16(6, 16 * 2 ** es2); dv.setUint16(8, es2); dv.setUint16(10, nt * 16 - 16 * 2 ** es2);
    const sum = (u) => { let s = 0; const p = new Uint8Array(pad(u.length)); p.set(u); const d = new DataView(p.buffer); for (let i = 0; i < p.length; i += 4) s = (s + d.getUint32(i)) >>> 0; return s; };
    let headOff = 0;
    tags.forEach((t, i) => { const d = tables[t]; for (let k = 0; k < 4; k++) dv.setUint8(12 + i * 16 + k, t.charCodeAt(k)); dv.setUint32(12 + i * 16 + 4, sum(d)); dv.setUint32(12 + i * 16 + 8, off); dv.setUint32(12 + i * 16 + 12, d.length); out.set(d, off); if (t === 'head') headOff = off; off += pad(d.length); });
    dv.setUint32(headOff + 8, (0xB1B0AFBA - sum(out)) >>> 0);
    return out.buffer;
  },
};
