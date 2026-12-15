// ===== Container screens drawn with the imported vanilla GUI textures (gui/container/*.png) =====
// When the pack provides a container background, the screen is laid out at the vanilla pixel coordinates
// (176-px-wide windows, slots at their vanilla positions, scaled by the GUI scale). Without it the DOM layout is used.
const VGUI = {
  urls: {},
  sprite(key) { const c = Assets.gui[key]; if (!c) return null; return this.urls[key] || (this.urls[key] = c.toDataURL()); },
  // background canvas for a screen: crop the window region (vanilla textures are 256x256 per 1x; HD packs scale)
  bg(kind, rows) {
    const img = Assets.gui['c_' + kind]; if (!img) return null;
    const key = kind + (rows || ''); if (this.urls[key]) return { url: this.urls[key], h: this.urls[key + ':h'] };
    const k = img.width / 256; const W = 176; let H = { inventory: 166, crafting_table: 166, furnace: 166, dispenser: 166, hopper: 133, enchanting_table: 166, anvil: 166 }[kind] || 166;
    const c = document.createElement('canvas'); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (kind === 'generic_54') { // ContainerScreen: top part for the rows, then the player-inventory part
      const top = rows * 18 + 17; H = top + 96; c.width = W * k; c.height = H * k;
      x.drawImage(img, 0, 0, W * k, top * k, 0, 0, W * k, top * k); x.drawImage(img, 0, 126 * k, W * k, 96 * k, 0, top * k, W * k, 96 * k);
    } else { c.width = W * k; c.height = H * k; x.drawImage(img, 0, 0, W * k, H * k, 0, 0, W * k, H * k); }
    this.urls[key] = c.toDataURL(); this.urls[key + ':h'] = H; return { url: this.urls[key], h: H };
  },
  enabled(kind) { return !!Assets.gui['c_' + kind]; },
  // nine-slice widget sprites (buttons, text fields, sliders) exposed to CSS as border-image sources
  applyRoot() {
    const R = document.documentElement.style; const on = !!Assets.gui.w_button;
    document.documentElement.classList.toggle('mcgui', on);
    for (const [k, v, b] of [['w_button', '--w-button', 3], ['w_button_hi', '--w-button-hi', 3], ['w_button_dis', '--w-button-dis', 3], ['w_text', '--w-text', 1], ['w_text_hi', '--w-text-hi', 1], ['w_slider', '--w-slider', 3], ['w_slider_hi', '--w-slider-hi', 3]]) {
      const c = Assets.gui[k]; if (!c || !on) { R.removeProperty(v); continue; }
      R.setProperty(v, `url(${this.sprite(k)}) ${b * c.width / 200} fill`);
    }
    for (const [k, v] of [['w_handle', '--w-handle'], ['w_handle_hi', '--w-handle-hi']]) { if (on && Assets.gui[k]) R.setProperty(v, `url(${this.sprite(k)})`); else R.removeProperty(v); }
    // other nine-slice sprites: border in image pixels scaled from the sprite's declared size
    for (const [k, v] of [['w_tab', '--w-tab'], ['w_tab_hi', '--w-tab-hi'], ['w_tab_sel', '--w-tab-sel'], ['w_tab_sel_hi', '--w-tab-sel-hi'], ['w_tip_bg', '--w-tip-bg'], ['w_tip_fr', '--w-tip-fr'], ['w_scroller', '--w-scroller'], ['w_scroller_bg', '--w-scroller-bg'], ['toast_system', '--w-toast']]) {
      const c = Assets.gui[k]; const m = Assets.guiMeta && Assets.guiMeta[k]; if (!c || !on) { R.removeProperty(v); continue; }
      const k2 = m && m.width ? c.width / m.width : 1; const b = m && m.border !== undefined ? m.border : 0;
      const sl = typeof b === 'number' ? `${b * k2}` : `${(b.top || 0) * k2} ${(b.right || 0) * k2} ${(b.bottom || 0) * k2} ${(b.left || 0) * k2}`;
      R.setProperty(v, `url(${this.sprite(k)}) ${sl} fill`);
    }
  },
};
Object.assign(UI, {
  // slots: [{ ref, x, y, cls }] (x, y = vanilla item position; the 18px frame starts one pixel up-left)
  vanillaWindow(kind, opt) {
    const g = this.game(); const bg = VGUI.bg(kind, opt.rows); const H = bg.h;
    const px = (v) => `calc(${v}px * var(--gs))`;
    const win = el('div', { class: 'vwin', style: `width:${px(176)};height:${px(H)};background-image:url(${bg.url})` });
    const at = (node, x, y, w, h) => { node.style.position = 'absolute'; node.style.left = px(x); node.style.top = px(y); if (w !== undefined) node.style.width = px(w); if (h !== undefined) node.style.height = px(h); win.append(node); return node; };
    for (const s of opt.slots) {
      const node = at(this.slotEl(s.ref, 'vslot ' + (s.cls || '')), s.x - 1, s.y - 1, 18, 18);
      if (s.empty) { const u = VGUI.sprite(s.empty); if (u) node.style.setProperty('--empty', `url(${u})`); }
    }
    const tr = (k, fb) => { const v = typeof Tr === 'function' ? Tr(k) : k; return v === k ? fb : v; };
    const TK = { Crafting: 'container.crafting', Chest: 'container.chest', 'Large Chest': 'container.chestDouble', Furnace: 'container.furnace', Dispenser: 'container.dispenser', Dropper: 'container.dropper', Hopper: 'container.hopper', Enchant: 'container.enchant', Repair: 'container.repair', 'Repair & Name': 'container.repair' };
    if (opt.title !== undefined && TK[opt.title]) opt.title = tr(TK[opt.title], opt.title);
    if (opt.title !== undefined) { const t = at(el('div', { class: 'vlabel' }, opt.title), opt.titleCenter ? 0 : (opt.titleX !== undefined ? opt.titleX : 8), opt.titleY !== undefined ? opt.titleY : 6, opt.titleCenter ? 176 : undefined); if (opt.titleCenter) t.style.textAlign = 'center'; }
    if (opt.invLabel !== false) at(el('div', { class: 'vlabel' }, tr('container.inventory', 'Inventory')), 8, H - 94);
    // player inventory + hotbar
    const iy = opt.invY !== undefined ? opt.invY : H - 82;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) at(this.slotEl({ c: 'inv', i: 9 + r * 9 + c }, 'vslot'), 8 + c * 18 - 1, iy + r * 18 - 1, 18, 18);
    for (let c = 0; c < 9; c++) at(this.slotEl({ c: 'inv', i: c }, 'vslot'), 8 + c * 18 - 1, iy + 58 - 1, 18, 18);
    if (opt.extras) for (const e of opt.extras) at(e.el, e.x, e.y, e.w, e.h);
    const wrap = this.render(el('div', { class: 'cwrap' }, win), { dark: true, cls: 'inv' });
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap || e.target.classList.contains('cwrap')) this.dropCursor(e.button === 2); });
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mouseup', this._mu || (this._mu = (e) => this.endDrag(e)));
    this.refresh();
    return win;
  },
});
// wrap the DOM screens: use the vanilla layout when the pack supplied that container texture
(function () {
  const orig = {};
  for (const k of ['scr_inventory', 'scr_crafting', 'scr_furnace', 'scr_chest', 'scr_dispenser', 'scr_hopper', 'scr_enchanting', 'scr_anvil']) orig[k] = UI[k];
  const sprite = (key, cls) => { const u = VGUI.sprite(key); const d = el('div', { class: cls || '' }); if (u) d.style.backgroundImage = `url(${u})`; return d; };
  UI.scr_inventory = function (d) {
    if (!VGUI.enabled('inventory')) return orig.scr_inventory.call(this, d);
    const p = this.game().player; this.slotEls = []; this.craftSize = 2; this.craftGrid = p.craft2;
    const slots = [0, 1, 2, 3].map(i => ({ ref: { c: 'armor', i }, x: 8, y: 8 + i * 18, cls: 'armor a' + i, empty: 's_slot_a' + i }));
    slots.push({ ref: { c: 'off' }, x: 77, y: 62, cls: 'offhand', empty: 's_slot_off' });
    for (let i = 0; i < 4; i++) slots.push({ ref: { c: 'craft', i }, x: 98 + (i % 2) * 18, y: 18 + (i >> 1) * 18 });
    slots.push({ ref: { c: 'result' }, x: 154, y: 28, cls: 'result' });
    const doll = el('div', { class: 'vdoll' }, el('canvas', { width: 64, height: 128, id: 'dollcv' }));
    this.vanillaWindow('inventory', { slots, title: 'Crafting', titleX: 97, titleY: 8, invLabel: false, extras: [{ el: doll, x: 26, y: 8, w: 49, h: 70 }] });
  };
  UI.scr_crafting = function (d) {
    if (!VGUI.enabled('crafting_table')) return orig.scr_crafting.call(this, d);
    this.slotEls = []; this.craftSize = 3; this.craftGrid = this.craft3 = new Array(9).fill(null);
    const slots = []; for (let i = 0; i < 9; i++) slots.push({ ref: { c: 'craft', i }, x: 30 + (i % 3) * 18, y: 17 + Math.floor(i / 3) * 18 });
    slots.push({ ref: { c: 'result' }, x: 124, y: 35, cls: 'result' });
    this.vanillaWindow('crafting_table', { slots, title: 'Crafting', titleX: 29 });
  };
  UI.scr_furnace = function (d) {
    if (!VGUI.enabled('furnace')) return orig.scr_furnace.call(this, d);
    this.slotEls = [];
    const flame = sprite('s_furnace_lit', 'vflame'), prog = sprite('s_furnace_burn', 'vprog');
    const fbox = el('div', { class: 'vclip' }, flame), pbox = el('div', { class: 'vclip' }, prog);
    this.vanillaWindow('furnace', { slots: [{ ref: { c: 'be', i: 0 }, x: 56, y: 17 }, { ref: { c: 'be', i: 1 }, x: 56, y: 53 }, { ref: { c: 'be', i: 2 }, x: 116, y: 35, cls: 'result' }], title: 'Furnace', titleCenter: true, extras: [{ el: fbox, x: 56, y: 36, w: 14, h: 14 }, { el: pbox, x: 79, y: 34, w: 24, h: 16 }] });
    this.furnaceEls = { prog, flame, vanilla: true };
  };
  UI.scr_chest = function (d) {
    if (!VGUI.enabled('generic_54')) return orig.scr_chest.call(this, d);
    this.slotEls = []; const slots = []; for (let i = 0; i < 27; i++) slots.push({ ref: { c: 'be', i }, x: 8 + (i % 9) * 18, y: 18 + Math.floor(i / 9) * 18 });
    this.vanillaWindow('generic_54', { rows: 3, slots, title: 'Chest' });
  };
  UI.scr_dispenser = function (d) {
    if (!VGUI.enabled('dispenser')) return orig.scr_dispenser.call(this, d);
    this.slotEls = []; const slots = []; for (let i = 0; i < 9; i++) slots.push({ ref: { c: 'be', i }, x: 62 + (i % 3) * 18, y: 17 + Math.floor(i / 3) * 18 });
    this.vanillaWindow('dispenser', { slots, title: d.title || 'Dispenser', titleCenter: true });
  };
  UI.scr_hopper = function (d) {
    if (!VGUI.enabled('hopper')) return orig.scr_hopper.call(this, d);
    this.slotEls = []; const slots = []; for (let i = 0; i < 5; i++) slots.push({ ref: { c: 'be', i }, x: 44 + i * 18, y: 20 });
    this.vanillaWindow('hopper', { slots, title: 'Hopper', invY: 51 });
  };
  UI.scr_enchanting = function (d) {
    if (!VGUI.enabled('enchanting_table')) return orig.scr_enchanting.call(this, d);
    this.slotEls = []; d.tmp = d.tmp || [null, null];
    const btns = el('div', { class: 'enchbtns vench' }); this.enchEls = { btns };
    for (const [v, k] of [['--es', 's_ench_slot'], ['--esd', 's_ench_slot_dis'], ['--esh', 's_ench_slot_hi'], ['--l1', 's_ench_l1'], ['--l2', 's_ench_l2'], ['--l3', 's_ench_l3'], ['--l1d', 's_ench_l1d'], ['--l2d', 's_ench_l2d'], ['--l3d', 's_ench_l3d']]) { const u = VGUI.sprite(k); if (u) btns.style.setProperty(v, `url(${u})`); }
    const book = el('canvas', { class: 'vbook' }); this.enchEls.book = book; VBookGui.reset();
    this.vanillaWindow('enchanting_table', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 15, y: 47 }, { ref: { c: 'tmp', i: 1 }, x: 35, y: 47, empty: 's_slot_lapis' }], title: 'Enchant', extras: [{ el: book, x: VBookGui.X0, y: VBookGui.Y0, w: VBookGui.W, h: VBookGui.H }, { el: btns, x: 60, y: 14, w: 108, h: 57 }] });
    this.updateEnchanting();
  };
  UI.scr_anvil = function (d) {
    if (!VGUI.enabled('anvil')) return orig.scr_anvil.call(this, d);
    this.slotEls = []; d.tmp = d.tmp || [null, null];
    const nameIn = el('input', { class: 'mcinput anvname vanv', maxlength: 50, placeholder: '' });
    const tf = VGUI.sprite('s_anvil_text'); if (tf) nameIn.style.backgroundImage = `url(${tf})`;
    nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') this.close(); });
    nameIn.addEventListener('input', () => { d.name = nameIn.value; this.updateAnvil(); });
    const costEl = el('div', { class: 'anvcost vcost' }); this.anvilEls = { nameIn, costEl };
    this.vanillaWindow('anvil', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 27, y: 47 }, { ref: { c: 'tmp', i: 1 }, x: 76, y: 47 }, { ref: { c: 'anvil' }, x: 134, y: 47, cls: 'result' }], title: d.title || 'Repair & Name', titleX: 60, extras: [{ el: nameIn, x: 59, y: 20, w: 110, h: 16 }, { el: costEl, x: 8, y: 69, w: 160, h: 12 }] });
    this.updateAnvil();
  };
  // furnace indicators drawn with the vanilla sprites
  const tick = UI.tickUI;
  UI.tickUI = function () {
    if (this.screen === 'enchanting' && this.enchEls && this.enchEls.book && this.data) {
      const d = this.data; const offered = !!(d.tmp && d.tmp[0] && this.enchEls.btns.querySelector('.enchopt:not(:empty) .enchcost:not(:empty)'));
      VBookGui.tick(d.tmp && d.tmp[0], offered); try { VBookGui.render(this.enchEls.book); } catch (e) { console.warn('book', e); }
      return;
    }
    if (this.screen === 'furnace' && this.furnaceEls && this.furnaceEls.vanilla) {
      const be = this.data.be; const lit = be.burn > 0 ? Math.ceil(be.burn / Math.max(1, be.burnTotal) * 13) + 1 : 0;
      this.furnaceEls.flame.style.height = `calc(${lit}px * var(--gs))`;
      this.furnaceEls.prog.style.width = `calc(${Math.ceil((be.cook || 0) / (be.cookTotal || 200) * 24)}px * var(--gs))`;
      this.refresh(); return;
    }
    return tick.call(this);
  };
})();
// ---- inventory player model (InventoryScreen.renderEntityInInventoryFollowsMouse): 3D, scale 30, turns towards the mouse ----
const VDoll = {
  fb: null, w: 0, h: 0, layers: [],
  render(cv, mx, my) {
    const g = Game.instance; const r = g && g.renderer; if (!r || !g.player) return false;
    const gl = r.gl; const gs = UI.slotScale(); const BW = +cv.dataset.bw || 49, BH = +cv.dataset.bh || 70, SC = +cv.dataset.sc || 30; const W = Math.round(BW * gs), H = Math.round(BH * gs);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (!this.fb || this.w !== W || this.h !== H) {
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tex); gl.deleteRenderbuffer(this.depth); }
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      this.w = W; this.h = H;
    }
    // mouse offset from the box centre in GUI pixels (vanilla uses the centre of the 49x70 area, eyes slightly higher)
    const fx = Math.atan((BW / 2 - mx) / 40), fy = Math.atan((BH / 2 - 18 - my) / 40); const D = Math.PI / 180;
    const pose = { head: { ry: -fx * 20 * D, rx: -fy * 20 * D }, body: {}, rarm: {}, larm: {}, rleg: {}, lleg: {} };
    const PM = playerModel(); const geom = buildModelGeometry({ tex: PM.tex, parts: PM.parts }, pose);
    const tex = r.entityTexture('player' + (Assets.entityVersion || 0), entitySkin('player'));
    const saveP = r.proj.slice(), saveV = r.view.slice();
    M4.ortho(r.proj, -BW / 2, BW / 2, -BH / 2, BH / 2, -100, 100); M4.identity(r.view);
    const m = M4.create(); M4.s(m, SC, SC, SC); M4.rx(m, fy * 20 * D); M4.ry(m, Math.PI + fx * 20 * D); M4.t(m, 0, -(1.8 / 2 + 0.0625), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const dfr = { skyDarken: 0, fogColor: [0, 0, 0], fogStart: 1e4, fogEnd: 2e4, gamma: 0.5, ambient: 0 };
    r.drawModel(geom, tex, m, [0, 0, 0], [1, 1], dfr, [1, 1, 1, 1], 0);
    for (const f of VDoll.layers) { try { f(r, m, pose, dfr); } catch (e) { console.warn('doll layer', e); } } // armor-like layers: wings, a worn head
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, r.canvas.width, r.canvas.height);
    r.proj.set(saveP); r.view.set(saveV);
    const x = cv.getContext('2d'); const id = x.createImageData(W, H);
    for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    x.putImageData(id, 0, 0); return true;
  },
};
(function () {
  const orig = UI.updateDoll;
  UI.updateDoll = function () {
    const cv = document.getElementById('dollcv');
    if (cv && cv.closest('.vwin')) { const rc = cv.getBoundingClientRect(); const gs = this.slotScale(); const mx = ((this.mx || 0) - rc.left) / gs, my = ((this.my || 0) - rc.top) / gs; try { if (VDoll.render(cv, mx, my)) return; } catch (e) { console.warn('doll', e); } }
    return orig.call(this);
  };
  const mm = UI.onMouseMove;
  UI.onMouseMove = function (e) { const r = mm.call(this, e); if (this.screen === 'inventory' && !this._dollQ) { this._dollQ = true; requestAnimationFrame(() => { this._dollQ = false; this.updateDoll(); }); } return r; };
})();
