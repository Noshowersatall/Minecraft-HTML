// ===== Decor: the book on lecterns, banner patterns and the loom, item frames, leads =====
// LecternRenderer, BannerPattern / LoomMenu / BannerRenderer / BannerDuplicateRecipe / CauldronInteraction.BANNER,
// ItemFrame / ItemFrameRenderer, Leashable / LeashFenceKnotEntity.

// ---------- the open book on a lectern ----------
(function () {
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const tex = VBook.tex(r); if (!tex || !this.dim) return out;
      const cam = fr.cam; const m = M4.create(); const geom = buildModelGeometry(MODELS.book, VBook.pose(0, 0.1, 0.9, 1.2));
      const YR = { south: 0, west: 90, north: 180, east: 270 }, CW = { north: 'east', east: 'south', south: 'west', west: 'north' };
      for (const c of this.dim.chunks.values()) {
        if (!c.blockEntities || !c.blockEntities.size) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'lectern' || !be.items || !be.items[0]) continue;
          const { x, y, z } = be; if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > 48 * 48) continue;
          const v = this.dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.lectern) continue;
          const st = vanillaState(BLOCKS[BID.lectern], v); const f = (st && st.props && st.props.facing) || 'north';
          M4.identity(m); M4.t(m, 0.5, 1.0625, 0.5); M4.ry(m, -YR[CW[f]] * Math.PI / 180); M4.rz(m, 67.5 * Math.PI / 180); M4.t(m, 0, -0.125, 0); M4.s(m, -1, -1, 1);
          const L = this.dim.getLight(x, y + 1, z); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
          r.drawModel(geom, tex, m, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
        }
      }
    } catch (e) { if (!this._lbErr) { this._lbErr = true; console.warn('lectern book', e); } }
    return out;
  };
})();

// ---------- banner patterns ----------
// The loom offers these without a pattern item (#no_item_required, in registry order)
const BANNER_FREE = ['square_bottom_left', 'square_bottom_right', 'square_top_left', 'square_top_right', 'stripe_bottom', 'stripe_top', 'stripe_left', 'stripe_right', 'stripe_center', 'stripe_middle', 'stripe_downright', 'stripe_downleft', 'small_stripes', 'cross', 'straight_cross', 'triangle_bottom', 'triangle_top', 'triangles_bottom', 'triangles_top', 'diagonal_left', 'diagonal_up_right', 'diagonal_up_left', 'diagonal_right', 'circle', 'rhombus', 'half_vertical', 'half_horizontal', 'half_vertical_right', 'half_horizontal_bottom', 'border', 'gradient', 'gradient_up'];
// pattern items and what they unlock (the brand-logo and creature-face patterns are left out)
const BANNER_ITEMS = { flower_banner_pattern: 'flower', skull_banner_pattern: 'skull', globe_banner_pattern: 'globe', field_masoned_banner_pattern: 'bricks', bordure_indented_banner_pattern: 'curly_border', flow_banner_pattern: 'flow', guster_banner_pattern: 'guster' };
const BANNER_ALL = BANNER_FREE.concat(Object.values(BANNER_ITEMS));
const BannerPat = {
  img: {}, cache: new Map(),
  async load(A, files) {
    const T = 'assets/minecraft/textures/entity/banner/'; this.img = {}; this.cache.clear();
    for (const p of ['base'].concat(BANNER_ALL)) { const f = T + p + '.png'; if (files.has(f)) this.img[p] = await A.decodePNG(files.get(f)); }
  },
  tint(img, col) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height); const r = (col >> 16) & 255, g = (col >> 8) & 255, b = col & 255;
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i] * r / 255; d.data[i + 1] = d.data[i + 1] * g / 255; d.data[i + 2] = d.data[i + 2] * b / 255; }
    x.putImageData(d, 0, 0); return c;
  },
  // BannerRenderer.renderPatterns: the base layer in the banner colour, then each pattern tinted
  canvas(base, patterns) {
    const k = base + '|' + (patterns || []).map(p => p.p + ':' + p.c).join(','); if (this.cache.has(k)) return this.cache.get(k);
    const b = this.img.base; if (!b) return null;
    const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(this.tint(b, DYE_RGB[base]), 0, 0);
    for (const p of patterns || []) { const im = this.img[p.p]; if (im) x.drawImage(this.tint(im, DYE_RGB[p.c]), 0, 0, c.width, c.height); }
    this.cache.set(k, c); return c;
  },
  // the front of the flag (u 1-21, v 1-41 of the 64x64 sheet)
  front(base, patterns) { const c = this.canvas(base, patterns); if (!c) return null; const k = c.width / 64; const f = document.createElement('canvas'); f.width = 20 * k; f.height = 40 * k; f.getContext('2d').drawImage(c, k, k, 20 * k, 40 * k, 0, 0, 20 * k, 40 * k); return f; },
  name(p, c) { const k = 'block.minecraft.banner.' + p + '.' + c; const t = Tr(k); return t !== k ? t : titleCase(c) + ' ' + titleCase(p); },
  colorOf(id) { const m = /^(\w+)_banner$/.exec(id || ''); return m && COLORS.includes(m[1]) ? m[1] : null; },
};
MODELS.banner_flag = { tex: [64, 64], yOffset: 0, parts: { flag: { p: [0, -44, 0], c: [{ o: [-10, 0, -2], s: [20, 40, 1], uv: [0, 0], g: 0.12 }] } } };
(function () {
  const add = (id, look, name) => { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = look; const d = I(id, { maxStack: 1 }); d.name = name || 'Banner Pattern'; };
  for (const id of Object.keys(BANNER_ITEMS)) add(id, ['plate', '#e8e0c8', '#8a8a8a', '#a8a088']);
  if (ITEMS.oxeye_daisy || BID.oxeye_daisy !== undefined) shapeless('flower_banner_pattern', 1, ['paper', 'oxeye_daisy']);
  if (ITEMS.wither_skeleton_skull || BID.wither_skeleton_skull !== undefined) shapeless('skull_banner_pattern', 1, ['paper', 'wither_skeleton_skull']);
  shapeless('field_masoned_banner_pattern', 1, ['paper', 'bricks']);
  if (ITEMS.vine || BID.vine !== undefined) shapeless('bordure_indented_banner_pattern', 1, ['paper', 'vine']);
  if (!ITEMS.loom && BID.loom === undefined) console.warn('no loom block');
  // banner tooltips list the patterns; the description line of pattern items
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (BannerPat.colorOf(s.id) && s.patterns && s.patterns.length) for (const p of s.patterns) L.splice(L.length, 0, { text: BannerPat.name(p.p, p.c), color: '#aaaaaa' });
    const bp = BANNER_ITEMS[s.id]; if (bp) { const k = 'item.minecraft.' + s.id + '.desc'; L.splice(1, 0, { text: Tr(k) !== k ? Tr(k) : titleCase(bp), color: '#aaaaaa' }); }
    return L;
  };
  const si = sameItem; sameItem = function (a, b) { return si(a, b) && JSON.stringify(a.patterns || null) === JSON.stringify(b.patterns || null); };
  // icons of patterned banners
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    const col = s && BannerPat.colorOf(s.id); if (!col || !s.patterns || !s.patterns.length) return fs.call(this, s);
    const ck = s.id + '|bp:' + s.patterns.map(p => p.p + ':' + p.c).join(','); let c = this.cache.get(ck); if (c) return c;
    const base = fs.call(this, Object.assign({}, s, { patterns: undefined })); const f = BannerPat.front(col, s.patterns);
    c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (f) { const H = c.height * 0.88, W = H / 2; x.fillStyle = '#6b5434'; x.fillRect((c.width - W) / 2 - 1, c.height * 0.04, W + 2, c.height * 0.05); x.drawImage(f, (c.width - W) / 2, c.height * 0.09, W, H * 0.9); } else x.drawImage(base, 0, 0);
    this.cache.set(ck, c); return c;
  };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      await BannerPat.load(this, files);
      const T = 'assets/minecraft/textures/';
      if (files.has(T + 'gui/container/loom.png')) this.gui.c_loom = await this.decodePNG(files.get(T + 'gui/container/loom.png'));
      for (const [k, rel] of [['s_loom_pat', 'container/loom/pattern'], ['s_loom_sel', 'container/loom/pattern_selected'], ['s_loom_hl', 'container/loom/pattern_highlighted'], ['s_loom_scroll', 'container/loom/scroller'], ['s_loom_scroll_off', 'container/loom/scroller_disabled'], ['s_loom_err', 'container/loom/error'], ['s_slot_banner', 'container/slot/banner'], ['s_slot_dye', 'container/slot/dye'], ['s_slot_banner_pattern', 'container/slot/banner_pattern']]) {
        const f = T + 'gui/sprites/' + rel + '.png'; if (files.has(f)) this.gui[k] = await this.decodePNG(files.get(f));
      }
      for (const [k, rel] of [['frame_back', 'block/item_frame.png'], ['frame_back_glow', 'block/glow_item_frame.png'], ['frame_wood', 'block/birch_planks.png'], ['lead_knot', 'entity/lead_knot.png']]) if (files.has(T + rel)) this.gui[k] = await this.decodePNG(files.get(T + rel));
      if (VGUI.urls) delete VGUI.urls.loom;
      if (Icons.cache) for (const k of [...Icons.cache.keys()]) if (/\|bp:/.test(k)) Icons.cache.delete(k);
    } catch (e) { console.warn('banner textures', e); }
    return res;
  };
})();
// placed banners keep their patterns in a block entity
const Banners = {
  pending: null,
  be(dim, x, y, z) { const be = dim.getBE(x, y, z); return be && be.type === 'banner' ? be : null; },
};
(function () {
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const col = stack && BannerPat.colorOf(stack.id);
    const pat = col && stack.patterns && stack.patterns.length ? JSON.parse(JSON.stringify(stack.patterns)) : null;
    let tx, ty, tz;
    if (pat) { const hdef = BLOCKS[hit.v & ID_MASK]; const n = DIRS[hit.face]; tx = hit.x; ty = hit.y; tz = hit.z; if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava)) { tx += n[0]; ty += n[1]; tz += n[2]; } }
    const r = tp.call(this, hit, stack, hand);
    if (pat && (this.dim.getBlock(tx, ty, tz) & ID_MASK) === BID[col + '_banner']) this.dim.setBE(tx, ty, tz, { type: 'banner', x: tx, y: ty, z: tz, patterns: pat });
    return r;
  };
  // breaking keeps the patterns on the dropped banner
  const bb = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const be = Banners.be(this.dim, x, y, z); Banners.pending = be && be.patterns ? be.patterns : null;
    try { return bb.call(this, x, y, z, drops); } finally { Banners.pending = null; }
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, it, silk, fortune) { const out = gd(v, it, silk, fortune); if (Banners.pending) for (const s of out) if (BannerPat.colorOf(s.id)) s.patterns = JSON.parse(JSON.stringify(Banners.pending)); return out; };
  // drawing the patterned flag over the plain one
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const cam = fr.cam; if (!this.dim || !BannerPat.img.base) return out; const m = M4.create(); let geom = null;
      for (const c of this.dim.chunks.values()) {
        if (!c.blockEntities || !c.blockEntities.size) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'banner' || !be.patterns || !be.patterns.length) continue;
          const { x, y, z } = be; if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > 64 * 64) continue;
          const v = this.dim.getBlock(x, y, z); const col = BannerPat.colorOf(BLOCKS[v & ID_MASK].name); if (!col) continue;
          const meta = v >>> META_SHIFT; const wall = !!(meta & 16);
          const ang = wall ? -YROT_OF[meta & 3] * Math.PI / 180 : -(meta & 15) * 22.5 * Math.PI / 180;
          const cv = BannerPat.canvas(col, be.patterns); if (!cv) continue;
          const tex = r.entityTexture('banner|' + col + '|' + be.patterns.map(p => p.p + ':' + p.c).join(',') + '|' + (Assets.entityVersion || 0), cv);
          geom = geom || buildModelGeometry(MODELS.banner_flag, {});
          M4.identity(m); M4.ry(m, ang); if (wall) M4.t(m, 0, -0.3125, -0.4375); M4.s(m, -2 / 3, 2 / 3, -2 / 3);
          const L = this.dim.getLight(x, y, z); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
          r.drawModel(geom, tex, m, [x + 0.5 - cam.x, y + (wall ? -1 / 6 : 0) - cam.y, z + 0.5 - cam.z], light, fr, [1, 1, 1, 1], 0);
        }
      }
    } catch (e) { if (!this._bnErr) { this._bnErr = true; console.warn('banner patterns', e); } }
    return out;
  };
  // BannerDuplicateRecipe: a patterned banner and a blank one of the same colour; the original stays
  const sr = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    const it = grid.filter(Boolean);
    if (it.length === 2 && it.every(s => BannerPat.colorOf(s.id)) && it[0].id === it[1].id) {
      const src = it.find(s => s.patterns && s.patterns.length), blank = it.find(s => !s.patterns || !s.patterns.length);
      if (src && blank) return Object.assign(JSON.parse(JSON.stringify(src)), { count: 1 });
    }
    return sr.call(this, grid);
  };
  const tc = UI.takeCraft;
  UI.takeCraft = function (shift) {
    const grid = this.craftGrid; let keep = null, at = -1;
    if (grid) { const it = grid.filter(Boolean); if (it.length === 2 && it.every(s => BannerPat.colorOf(s.id)) && it.some(s => !s.patterns || !s.patterns.length)) { at = grid.findIndex(s => s && s.patterns && s.patterns.length); if (at >= 0) { keep = JSON.parse(JSON.stringify(grid[at])); keep.count = 1; } } }
    const out = tc.call(this, keep ? false : shift);
    if (keep && this.craftGrid && !this.craftGrid[at]) { this.craftGrid[at] = keep; this.refresh(); }
    return out;
  };
  // a water cauldron washes off the last pattern
  const cu = Cauldrons.use;
  Cauldrons.use = function (g, hit) {
    if ((hit.v & ID_MASK) === BID.water_cauldron) {
      const p = g.player;
      for (const hand of ['main', 'off']) {
        const s = hand === 'main' ? p.heldStack() : p.offhand;
        if (s && BannerPat.colorOf(s.id) && s.patterns && s.patterns.length) {
          const w = JSON.parse(JSON.stringify(s)); w.count = 1; w.patterns.pop(); if (!w.patterns.length) delete w.patterns;
          this.setLevel(g.dim, hit.x, hit.y, hit.z, this.level(hit.v) - 1); this.giveBack(g, hand, w); g.swingHand(); return true;
        }
      }
    }
    return cu.call(this, g, hit);
  };
})();

// ---------- the loom (LoomScreen) ----------
CONTAINER_SCREENS.push('loom');
const Loom = {
  // the patterns on offer: the free ones, or the pattern item's own
  list(d) { const pi = d.tmp[2]; if (pi && BANNER_ITEMS[pi.id]) return [BANNER_ITEMS[pi.id]]; return d.tmp[0] && d.tmp[1] ? BANNER_FREE : []; },
  dyeColor(s) { const m = s && /^(\w+)_dye$/.exec(s.id); return m && COLORS.includes(m[1]) ? m[1] : null; },
  result(d) {
    const b = d.tmp[0], dye = d.tmp[1]; if (!b || !dye || !BannerPat.colorOf(b.id)) return null;
    const c = this.dyeColor(dye); if (!c) return null; const L = this.list(d); const p = L[d.sel]; if (!p) return null;
    if ((b.patterns || []).length >= 6) return null; // six layers at most
    const r = JSON.parse(JSON.stringify(b)); r.count = 1; r.patterns = (r.patterns || []).concat([{ p, c }]); return r;
  },
};
(function () {
  const VG = VGUI.bg;
  VGUI.bg = function (kind, rows) {
    if (kind !== 'loom') return VG.call(this, kind, rows);
    const img = Assets.gui.c_loom; if (!img) return null; if (this.urls.loom) return { url: this.urls.loom, h: 166 };
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 176 * k; c.height = 166 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 176 * k, 166 * k, 0, 0, 176 * k, 166 * k);
    this.urls.loom = c.toDataURL(); return { url: this.urls.loom, h: 166 };
  };
  const px = (v) => `calc(${v}px * var(--gs))`;
  UI.scr_loom = function (d) {
    this.slotEls = []; d.tmp = d.tmp || [null, null, null]; d.sel = d.sel ?? -1; d.scroll = d.scroll || 0;
    const grid = el('div'); this.loomGrid = grid; const scr = el('div'); this.loomScroll = scr; const prev = el('canvas', { width: 20, height: 40 }); this.loomPrev = prev; const err = el('div'); this.loomErr = err;
    Object.assign(prev.style, { imageRendering: 'pixelated', pointerEvents: 'none' }); Object.assign(scr.style, { backgroundSize: '100% 100%', imageRendering: 'pixelated', cursor: 'pointer' }); Object.assign(err.style, { backgroundSize: '100% 100%', imageRendering: 'pixelated', pointerEvents: 'none' });
    if (VGUI.enabled('loom')) {
      this.vanillaWindow('loom', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 13, y: 26, empty: 's_slot_banner' }, { ref: { c: 'tmp', i: 1 }, x: 33, y: 26, empty: 's_slot_dye' }, { ref: { c: 'tmp', i: 2 }, x: 23, y: 45, empty: 's_slot_banner_pattern' }, { ref: { c: 'ws' }, x: 143, y: 58, cls: 'result' }],
        title: trTx('container.loom', 'Loom'), titleX: 8, extras: [{ el: grid, x: 60, y: 13, w: 56, h: 56 }, { el: scr, x: 119, y: 13, w: 12, h: 15 }, { el: prev, x: 140, y: 8, w: 10, h: 20 }, { el: err, x: 140, y: 9, w: 17, h: 16 }] });
      grid.addEventListener('wheel', (e) => { e.preventDefault(); const rows = Math.max(0, Math.ceil(Loom.list(d).length / 4) - 4); d.scroll = Math.max(0, Math.min(rows, d.scroll + Math.sign(e.deltaY))); this.updateWS(); });
    } else { const row = el('div', { class: 'crow' }, this.slotEl({ c: 'tmp', i: 0 }), this.slotEl({ c: 'tmp', i: 1 }), this.slotEl({ c: 'tmp', i: 2 }), grid, prev, this.slotEl({ c: 'ws' })); this.containerWindow('Loom', row); }
    this.updateWS();
  };
  const uws = UI.updateWS;
  UI.updateWS = function () {
    if (this.screen !== 'loom') return uws.call(this);
    const d = this.data; const L = Loom.list(d); if (d.sel >= L.length) d.sel = -1; if (L.length === 1 && d.tmp[2]) d.sel = 0;
    const van = VGUI.enabled('loom'); const g = this.loomGrid; g.innerHTML = '';
    const b = d.tmp[0]; const dye = Loom.dyeColor(d.tmp[1]) || 'white'; const base = (b && BannerPat.colorOf(b.id)) === dye ? (dye === 'white' ? 'gray' : 'white') : (b && BannerPat.colorOf(b.id)) || 'white';
    const rows = Math.max(0, Math.ceil(L.length / 4) - 4); const start = (d.scroll || 0) * 4;
    for (let i = start; i < Math.min(L.length, start + 16); i++) {
      const k = i - start; const bt = el('div'); const f = BannerPat.front(base, [{ p: L[i], c: dye }]);
      const im = el('canvas', { width: 10, height: 20 }); if (f) { const x = im.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f, 0, 0, 10, 20); }
      if (van) {
        Object.assign(bt.style, { position: 'absolute', left: px((k % 4) * 14), top: px(Math.floor(k / 4) * 14), width: px(14), height: px(14), backgroundSize: '100% 100%', imageRendering: 'pixelated', cursor: 'pointer', overflow: 'hidden' });
        const u = VGUI.sprite(i === d.sel ? 's_loom_sel' : 's_loom_pat'); if (u) bt.style.backgroundImage = `url(${u})`;
        const hl = VGUI.sprite('s_loom_hl'); if (hl && i !== d.sel) { bt.addEventListener('mouseenter', () => bt.style.backgroundImage = `url(${hl})`); bt.addEventListener('mouseleave', () => { const u2 = VGUI.sprite('s_loom_pat'); if (u2) bt.style.backgroundImage = `url(${u2})`; }); }
        Object.assign(im.style, { position: 'absolute', left: px(4), top: px(2), width: px(5), height: px(10), imageRendering: 'pixelated', pointerEvents: 'none' });
      } else Object.assign(bt.style, { display: 'inline-block', width: '28px', height: '28px', border: i === d.sel ? '2px solid #fff' : '1px solid #555', cursor: 'pointer' }), Object.assign(im.style, { width: '12px', height: '24px' });
      bt.append(im); bt.title = BannerPat.name(L[i], dye);
      bt.addEventListener('mousedown', (e) => { e.stopPropagation(); d.sel = i; this.game().sound.play('ui.loom.select_pattern', null, 1, 1, 'master'); this.updateWS(); this.refresh(); });
      g.append(bt);
    }
    if (van && this.loomScroll) { const u = VGUI.sprite(rows > 0 ? 's_loom_scroll' : 's_loom_scroll_off'); if (u) this.loomScroll.style.backgroundImage = `url(${u})`; this.loomScroll.style.top = px(13 + (rows > 0 ? Math.round(41 * d.scroll / rows) : 0)); }
    // the preview of the result, or the error mark when the banner is full
    const r = Loom.result(d); const full = b && (b.patterns || []).length >= 6; const pc = this.loomPrev.getContext('2d'); pc.clearRect(0, 0, 20, 40);
    if (r && !full) { const f = BannerPat.front(BannerPat.colorOf(r.id), r.patterns); if (f) { pc.imageSmoothingEnabled = false; pc.drawImage(f, 0, 0, 20, 40); } }
    if (this.loomErr) { const u = VGUI.sprite('s_loom_err'); this.loomErr.style.display = full ? '' : 'none'; if (u) this.loomErr.style.backgroundImage = `url(${u})`; }
  };
  const wr = UI.wsResult;
  UI.wsResult = function () { if (this.screen === 'loom') return this.data && this.data.tmp ? Loom.result(this.data) : null; return wr.call(this); };
  const tw = UI.takeWS;
  UI.takeWS = function (shift) {
    if (this.screen !== 'loom') return tw.call(this, shift);
    const g = this.game(); const p = g.player; const d = this.data; const r = this.wsResult(); if (!r) return;
    if (shift) { if (p.give(Object.assign({}, r)) > 0) return; } else { if (p.cursor) return; p.cursor = r; }
    for (const i of [0, 1]) { const s = d.tmp[i]; if (s) { s.count--; if (s.count <= 0) d.tmp[i] = null; } }
    if (!d.tmp[0] || !d.tmp[1]) d.sel = -1;
    g.sound.play('ui.loom.take_result', null, 1, 1, 'block'); this.updateWS(); this.refresh();
  };
  const acc = UI.accepts;
  UI.accepts = function (ref, s) {
    if (this.screen === 'loom' && ref.c === 'tmp' && s) return ref.i === 0 ? !!BannerPat.colorOf(s.id) : ref.i === 1 ? !!Loom.dyeColor(s) : !!BANNER_ITEMS[s.id];
    return acc.call(this, ref, s);
  };
  const mf = UI.maxFor; UI.maxFor = function (ref, s) { if (this.screen === 'loom' && ref.c === 'tmp' && ref.i === 0) return 1; return mf.call(this, ref, s); };
  const qm = UI.quickMove;
  UI.quickMove = function (ref) {
    if (this.screen !== 'loom') return qm.call(this, ref);
    const p = this.game().player; const s = this.get(ref); if (!s) return;
    if (ref.c === 'inv') { for (const i of [0, 1, 2]) { const r = { c: 'tmp', i }; if (s.count <= 0 || !this.accepts(r, s)) continue; const t = this.get(r); const mx = Math.min(this.maxFor(r, s), itemMaxStack(s.id)); if (!t) { const k = Math.min(mx, s.count); this.set(r, Object.assign({}, s, { count: k })); s.count -= k; } else if (sameItem(t, s) && t.count < mx) { const k = Math.min(mx - t.count, s.count); t.count += k; s.count -= k; } } if (s.count <= 0) this.set(ref, null); }
    else { const left = p.give(Object.assign({}, s)); if (left > 0) s.count = left; else this.set(ref, null); }
    this.updateWS(); this.refresh();
  };
  const sc = UI.slotClick; UI.slotClick = function (ref, e) { const r = sc.call(this, ref, e); if (this.screen === 'loom') this.updateWS(); return r; };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) { if ((hit.v & ID_MASK) === BID.loom) { UI.open('loom', { tmp: [null, null, null], sel: -1, scroll: 0, pos: [hit.x, hit.y, hit.z] }); return true; } return ib.call(this, hit); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['ui.loom.take_result', 'ui.loom.select_pattern', 'entity.item_frame.place', 'entity.item_frame.add_item', 'entity.item_frame.rotate_item', 'entity.item_frame.remove_item', 'entity.item_frame.break', 'entity.glow_item_frame.place', 'entity.glow_item_frame.add_item', 'entity.glow_item_frame.rotate_item', 'entity.glow_item_frame.remove_item', 'entity.glow_item_frame.break', 'entity.leash_knot.place', 'entity.leash_knot.break', 'item.lead.tied', 'item.lead.untied', 'item.lead.break']) s.add(id); return s; };
})();

// ---------- item frames: glow item frames and maps shown in frames (the frames themselves are in 68_endcity) ----------
(function () {
  texReg('glow_item_frame');
  if (!ITEMS.glow_item_frame) { texReg('glow_item_frame', 'item'); ITEM_LOOK.glow_item_frame = ['plate', '#d8c070', '#f8e8a0', '#987830']; const d = I('glow_item_frame', {}); d.name = 'Glow Item Frame'; }
  if (ITEMS.glow_ink_sac && !RECIPES.some(r => r.out === 'glow_item_frame')) shapeless('glow_item_frame', 1, ['item_frame', 'glow_ink_sac']);
  const snd = (e, ev) => e.game.sound.play('entity.' + (e.glow ? 'glow_item_frame' : 'item_frame') + '.' + ev, [e.x, e.y, e.z], 1, 1, 'block');
  // placing a glow frame: the same rules as the plain one
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'glow_item_frame' && hit && hit.face !== undefined) {
      const p = this.player; const n = DIRS[hit.face]; const x = hit.x + n[0], y = hit.y + n[1], z = hit.z + n[2];
      if (!B_SOLID[hit.v & ID_MASK] || B_SOLID[this.dim.getBlock(x, y, z) & ID_MASK]) return false;
      for (const e of this.entities) if (e.type === 'item_frame' && !e.removed && e.dim === p.dim && e.bx === x && e.by === y && e.bz === z && e.facing === hit.face) return false;
      const f = new ItemFrame(this, p.dim, x, y, z, hit.face); f.glow = true; this.addEntity(f); snd(f, 'place');
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
  // glow frames drop themselves and use their own sounds
  const da = ItemFrame.prototype.dropAll;
  ItemFrame.prototype.dropAll = function (withFrame) {
    if (!this.glow) return da.call(this, withFrame);
    const g = this.game; this.removed = true; snd(this, 'break');
    if (g.player.creative && g.player.dim === this.dim && g.player.distTo(this) < 8) return;
    if (this.item) g.spawnItem(this.dim, this.x, this.y, this.z, this.item);
    if (withFrame) g.spawnItem(this.dim, this.x, this.y, this.z, makeStack('glow_item_frame', 1));
  };
  const se = Game.prototype.serializeEntity;
  Game.prototype.serializeEntity = function (e) { const s = se.call(this, e); if (s && e.type === 'item_frame' && e.glow) s.gl = 1; return s; };
  const ss = Game.prototype.spawnSavedEntities;
  Game.prototype.spawnSavedEntities = function (d, list) {
    const n0 = this.entities.length; ss.call(this, d, list);
    const frames = this.entities.slice(n0).filter(e => e.type === 'item_frame'); let k = 0;
    for (const s of list) if (s && s.t === 'item_frame' && s.b) { const f = frames[k++]; if (f && s.gl) f.glow = true; }
    // mobs tied to fences get their knots back
    const mobs = this.entities.slice(n0).filter(e => e.isMob); let j = 0;
    for (const s of list) { if (!s || !MOB_TYPES[s.t]) continue; const m = mobs[j++]; if (m && s.lk) Leash.tie(this, m, Leash.knotAt(this, d.id, s.lk[0], s.lk[1], s.lk[2])); }
  };
  // drawing: glow frames with their own back and full brightness; a map fills the frame (ItemFrameRenderer with MAP)
  MODELS.frame_map = { tex: [16, 16], yOffset: 0, parts: { b: { p: [0, 0, 0], c: [{ o: [-8, -8, 0], s: [16, 16, 0], uv: [0, 0] }] } } };
  const fr0 = EndCityRender.frame;
  EndCityRender.frame = function (g, e, fr, light) {
    const isMap = e.item && e.item.id === 'filled_map' && e.item.map !== undefined;
    if (e.glow) light = [1, 1];
    if (!isMap) {
      if (!e.glow) return fr0.call(this, g, e, fr, light);
      // the glow frame: draw with the glow back by swapping the texture lookup for this call
      const lo = VTex.layerOf; const tl = window.TL;
      VTex.layerOf = (n) => lo.call(VTex, n === 'block/item_frame' ? 'block/glow_item_frame' : n);
      if (tl) window.TL = (n) => tl(n === 'item_frame' ? 'glow_item_frame' : n);
      try { return fr0.call(this, g, e, fr, light); } finally { VTex.layerOf = lo; if (tl) window.TL = tl; }
    }
    const r = g.renderer; const cam = fr.cam; const gl = r.gl;
    const d = Maps.get(g, e.item.map); if (!d) return;
    const mc = Maps.canvas(d); const tex = r.entityTexture('mapframe|' + e.item.map + '|' + (d._ver || 0), mc);
    const D = DIRS[e.facing]; const k = 0.5 - 1 / 16 - 0.002; const m = M4.create();
    if (e.facing < 4) M4.ry(m, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][e.facing] + Math.PI); else M4.rx(m, e.facing === 5 ? -Math.PI / 2 : Math.PI / 2);
    M4.rz(m, -(e.rot % 4) * Math.PI / 2); M4.s(m, -1, -1, 1);
    gl.disable(gl.CULL_FACE);
    r.drawModel(buildModelGeometry(MODELS.frame_map, {}), tex, m, [e.bx + 0.5 - D[0] * k - cam.x, e.by + 0.5 - D[1] * k - cam.y, e.bz + 0.5 - D[2] * k - cam.z], light, fr, [1, 1, 1, 1], 0);
    gl.enable(gl.CULL_FACE);
  };
  // a framed map keeps updating its texture as the map fills in
  const mc = Maps.canvas;
  Maps.canvas = function (d) { const was = d.dirty || !d._cv; const c = mc.call(this, d); if (was) d._ver = (d._ver || 0) + 1; return c; };
})();

// ---------- leads ----------
class LeashKnot extends Entity {
  constructor(game, dim, bx, by, bz) { super(game, dim, bx + 0.5, by + 0.375, bz + 0.5); this.type = 'leash_knot'; this.bx = bx; this.by = by; this.bz = bz; this.hittable = true; this.w = 0.375; this.h = 0.5; this.check = 0; }
  aabb() { return [this.x - 0.1875, this.y - 0.25, this.z - 0.1875, this.x + 0.1875, this.y + 0.25, this.z + 0.1875]; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (++this.check >= 20) { this.check = 0; const v = this.dimObj.getBlock(this.bx, this.by, this.bz); if (!BLOCKS[v & ID_MASK].fence) this.untie(true); else if (!Leash.tiedTo(this.game, this).length && this.age > 40) { this.removed = true; } }
  }
  untie(drop) { const g = this.game; for (const m of Leash.tiedTo(g, this)) Leash.drop(g, m, drop); this.game.sound.play('entity.leash_knot.break', [this.x, this.y, this.z], 1, 1, 'neutral'); this.removed = true; }
}
const Leash = {
  // which mobs take a lead (Leashable): animals, golems, hoglins and zoglins; not villagers or monsters
  can(m) { if (!m || !m.isMob || m.dead || m.leash) return false; const t = m.mobType; if (t === 'villager' || t === 'wandering_trader' || t === 'zombie_villager') return false; return !!(m.T.passive || /^(iron_golem|snow_golem|hoglin|zoglin)$/.test(t)) && !(m.T.hostile && !/^(hoglin|zoglin)$/.test(t)); },
  tie(g, m, holder) { if (!m || !holder) return; m.leash = holder; m.persistent = true; },
  drop(g, m, give) { if (!m.leash) return; m.leash = null; if (give) g.spawnItem(m.dim, m.x, m.y + 0.5, m.z, makeStack('lead', 1)); },
  tiedTo(g, holder) { return g.entities.filter(e => e.isMob && !e.removed && e.leash === holder); },
  knotAt(g, dim, x, y, z) { let k = g.entities.find(e => e.type === 'leash_knot' && !e.removed && e.dim === dim && e.bx === x && e.by === y && e.bz === z); if (!k) { k = new LeashKnot(g, dim, x, y, z); g.addEntity(k); } return k; },
  holderPos(g, h, partial) {
    if (h.type === 'leash_knot') return [h.x, h.y, h.z];
    // the holder's hand
    const yaw = h.bodyYaw ?? h.yaw; const x = lerp(h.px ?? h.x, h.x, partial), y = lerp(h.py ?? h.y, h.y, partial), z = lerp(h.pz ?? h.z, h.z, partial);
    return [x - Math.cos(yaw) * 0.35 - Math.sin(yaw) * 0.3, y + (h.isPlayer ? (h.sneaking ? 1.0 : 1.2) : h.h * 0.7), z + Math.sin(yaw) * 0.35 - Math.cos(yaw) * 0.3];
  },
};
(function () {
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    const p = this.player;
    if (e && e.isMob && e.leash) {
      // using a leashed mob takes the lead off (or ties a held one to this player)
      if (e.leash === p || e.leash.type === 'leash_knot') { Leash.drop(this, e, !p.creative); this.sound.play('item.lead.untied', [e.x, e.y, e.z], 1, 1, 'neutral'); this.swingHand(); return true; }
    }
    if (stack && stack.id === 'lead' && Leash.can(e)) {
      Leash.tie(this, e, p); if (!p.creative) this.consumeHeld(1); this.sound.play('item.lead.tied', [e.x, e.y, e.z], 1, 1, 'neutral'); this.swingHand(); return true;
    }
    return ie.call(this, e, stack);
  };
  const at = Game.prototype.attack;
  Game.prototype.attack = function (e) { if (e && e.type === 'leash_knot') { e.untie(true); this.swingHand(); return; } return at.call(this, e); };
  // a fence takes the mobs the player is leading (LeadItem.bindPlayerMobs)
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    if (BLOCKS[hit.v & ID_MASK].fence) {
      const led = Leash.tiedTo(this, this.player).filter(m => m.dim === this.player.dim && m.distTo(this.player) < 7);
      if (led.length) { const k = Leash.knotAt(this, this.player.dim, hit.x, hit.y, hit.z); for (const m of led) Leash.tie(this, m, k); this.sound.play('entity.leash_knot.place', [hit.x + 0.5, hit.y + 0.5, hit.z + 0.5], 1, 1, 'neutral'); this.swingHand(); return true; }
    }
    return ib.call(this, hit);
  };
  // Leashable.tickLeash: break beyond 10 blocks, pull back beyond 6, walk after the holder
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    const r = mt.call(this);
    const h = this.leash; if (!h || this.dead) return r;
    if (h.removed || h.dead || h.dim !== this.dim) { Leash.drop(this.game, this, !h.removed || h.type === 'leash_knot'); return r; }
    const [hx, hy, hz] = Leash.holderPos(this.game, h, 1); const dx = hx - this.x, dy = hy - this.y, dz = hz - this.z; const f = Math.hypot(dx, dy, dz);
    if (f > 10) { Leash.drop(this.game, this, true); this.game.sound.play('item.lead.break', [this.x, this.y, this.z], 1, 1, 'neutral'); return r; }
    if (f > 6) { const ux = dx / f, uy = dy / f, uz = dz / f; this.vx += Math.sign(ux) * ux * ux * 0.4; this.vy += Math.sign(uy) * uy * uy * 0.4 * 0.25; this.vz += Math.sign(uz) * uz * uz * 0.4; }
    else if (f > 3 && this.steer && !this.noAI) { this.steer(hx, hz, 1.0); }
    return r;
  };
  const ser = Mob.prototype.serialize;
  Mob.prototype.serialize = function () { const s = ser.call(this); if (this.leash && this.leash.type === 'leash_knot') s.lk = [this.leash.bx, this.leash.by, this.leash.bz]; return s; };
  // a mob dying or despawning drops its lead
  const md = Mob.prototype.die;
  Mob.prototype.die = function () { if (this.leash) Leash.drop(this.game, this, true); return md.apply(this, arguments); };
  // drawing: the lead as a sagging rope, the knot as its small model
  MODELS.lead_knot = { tex: [32, 32], yOffset: 0, parts: { knot: { p: [0, 0, 0], c: [{ o: [-3, -8, -3], s: [6, 8, 6], uv: [0, 0] }] } } };
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const cam = fr.cam; const kn = Assets.gui.lead_knot;
      for (const e of this.entities) {
        if (e.removed || e.dim !== fr.dim) continue;
        if (e.type === 'leash_knot' && kn) {
          const m = M4.create(); M4.s(m, -1, -1, 1); const L = this.dim.getLight(e.bx, e.by, e.bz); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
          r.drawModel(buildModelGeometry(MODELS.lead_knot, {}), r.entityTexture('lead_knot|' + (Assets.entityVersion || 0), kn), m, [e.x - cam.x, e.y - 0.25 + 0.5 - cam.y, e.z - cam.z], light, fr, [1, 1, 1, 1], 0);
        }
        if (!e.isMob || !e.leash) continue;
        const [hx, hy, hz] = Leash.holderPos(this, e.leash, partial);
        const yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw;
        const mx = lerp(e.px ?? e.x, e.x, partial) - Math.sin(yaw) * e.w * 0.4, my = lerp(e.py ?? e.y, e.y, partial) + e.h * 0.7, mz = lerp(e.pz ?? e.z, e.z, partial) - Math.cos(yaw) * e.w * 0.4;
        // LeashRenderer: 24 segments; y follows (t^2 + t) / 2
        const L = []; const dx = hx - mx, dy = hy - my, dz = hz - mz; const N = 24;
        for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; L.push(mx + dx * a - cam.x, my + dy * (a * a + a) * 0.5 - cam.y, mz + dz * a - cam.z, mx + dx * b - cam.x, my + dy * (b * b + b) * 0.5 - cam.y, mz + dz * b - cam.z); }
        r.drawLines(L, [0.42, 0.29, 0.16, 1], r.ident);
      }
    } catch (er) { if (!this._leErr) { this._leErr = true; console.warn('leads', er); } }
    return out;
  };
  if (!ITEMS.lead) { texReg('lead', 'item'); ITEM_LOOK.lead = ['string', '#8a6a3a', '#c8a070', '#4a3010']; const d = I('lead', {}); d.name = 'Lead'; }
  if (!RECIPES.some(rr => rr.out === 'lead')) shaped('lead', 2, ['SS ', 'SB ', '  S'], { S: 'string', B: 'slime_ball' });
})();

// ---------- name tags: the name over a named mob when the crosshair is on it ----------
(function () {
  const tag = { el: null };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    try {
      if (!tag.el) { tag.el = document.createElement('div'); tag.el.className = 'nametag vlabel'; Object.assign(tag.el.style, { position: 'fixed', left: '50%', top: '38%', transform: 'translateX(-50%)', background: 'rgba(0,0,0,0.25)', color: '#fff', padding: '1px 4px', pointerEvents: 'none', zIndex: 4, display: 'none', fontSize: '16px' }); document.body.append(tag.el); }
      const h = !UI.screen && this.player && !this.player.dead ? this.raycastEntity(Math.max(6, this.reach ? this.reach() : 5) + 10) : null;
      const e = h && h.e; if (e && e.isMob && e.customName) { tag.el.textContent = e.customName; tag.el.style.display = ''; } else tag.el.style.display = 'none';
    } catch (er) { }
    return r;
  };
})();
