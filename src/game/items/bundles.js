// ===== Bundles =====
// BundleItem / BundleContents (1.21.2+): a mixed stack worth 64, items weigh 64 / their stack size, a bundle inside weighs
// 4 + its contents, no shulker boxes; left-click puts in, right-click takes the selected stack out, the wheel picks it,
// the tooltip shows the contents and a fullness bar, using one in hand empties it, dyed bundles keep their contents.
(function () {
  const G = () => Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const BUNDLES = ['bundle'].concat(COLORS.map(c => c + '_bundle'));
  for (const id of BUNDLES) if (!ITEMS[id]) { I(id, { maxStack: 1, bundle: true }); texReg(id, 'item'); ITEM_LOOK[id] = ['ball', '#8a5a2a', '#a8763c', '#5a3a1a']; }
  const isBundle = (s) => !!(s && ITEMS[s.id] && ITEMS[s.id].bundle);
  const weightOf = (s) => isBundle(s) ? 4 + contentWeight(s) : 64 / itemMaxStack(s.id); // in 64ths of a bundle
  const contentWeight = (b) => (b.bundle || []).reduce((a, s) => a + weightOf(s) * s.count, 0);
  const canGoIn = (s) => !!s && !/shulker_box$/.test(s.id) && !(ITEMS[s.id] && ITEMS[s.id].noBundle);
  const Bundles = window.Bundles = {
    weight: contentWeight,
    // BundleContents.Mutable.tryInsert: as much as fits; the stack goes to the front
    insert(b, s) {
      if (!canGoIn(s) || s === b) return 0; const w = weightOf(s); const free = 64 - contentWeight(b); const n = Math.min(s.count, Math.floor(free / w + 1e-9)); if (n <= 0) return 0;
      const L = b.bundle || (b.bundle = []);
      const i = L.findIndex(q => sameItem(q, s) && q.count < itemMaxStack(q.id));
      let k = n;
      if (i >= 0) { const q = L.splice(i, 1)[0]; const add = Math.min(k, itemMaxStack(q.id) - q.count); q.count += add; L.unshift(q); k -= add; }
      if (k > 0) L.unshift(Object.assign({}, s, { count: k }));
      s.count -= n; b.sel = -1; return n;
    },
    removeOne(b) { const L = b.bundle || []; if (!L.length) return null; const i = b.sel >= 0 && b.sel < L.length ? b.sel : 0; const s = L.splice(i, 1)[0]; b.sel = -1; if (!L.length) delete b.bundle; return s; },
    sound(kind) { const g = G(); const p = g && g.player; if (p) g.sound.at('item.bundle.' + kind, p.x, p.y + 1, p.z, 0.8, 0.8 + Math.random() * 0.4, 'player'); },
  };
  // inventory clicks (BundleItem.overrideStackedOnOther / overrideOtherStackedOnMe)
  const NO_BUNDLE_REF = new Set(['creative', 'cempty', 'result', 'trash', 'anvil']);
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) {
    const p = this.game().player; const right = e.button === 2;
    if (!e.shiftKey && e.button !== 1 && !NO_BUNDLE_REF.has(ref.c)) {
      const s = this.get(ref); const c = p.cursor;
      if (isBundle(c) && (!s || !isBundle(s) || !right)) {
        if (!right && s) { const n = Bundles.insert(c, s); if (n) { this.set(ref, s.count > 0 ? s : null); Bundles.sound('insert'); } else Bundles.sound('insert_fail'); this.refresh(); return; }
        if (right && !s && c.bundle && c.bundle.length) { if (!this.accepts(ref, c.bundle[0])) { this.refresh(); return; } const t = Bundles.removeOne(c); this.set(ref, t); Bundles.sound('remove_one'); this.refresh(); return; }
      }
      if (isBundle(s) && !(isBundle(c) && !right)) {
        if (!right && c) { const n = Bundles.insert(s, c); if (n) { if (c.count <= 0) p.cursor = null; Bundles.sound('insert'); } else Bundles.sound('insert_fail'); this.refresh(); return; }
        if (right && !c && s.bundle && s.bundle.length) { p.cursor = Bundles.removeOne(s); Bundles.sound('remove_one'); this.refresh(); return; }
      }
    }
    return sc.call(this, ref, e);
  };
  // the wheel picks the stack to take out
  window.addEventListener('wheel', (e) => {
    try { if (!UI.screen || !UI.hover || !CONTAINER_SCREENS.includes(UI.screen)) return; const s = UI.get(UI.hover); if (!isBundle(s) || !s.bundle || !s.bundle.length) return; e.preventDefault(); const n = s.bundle.length; s.sel = ((s.sel >= 0 ? s.sel : -1) + (e.deltaY > 0 ? 1 : -1) + n + 1) % (n + 1) - 1; if (s.sel < 0) s.sel = e.deltaY > 0 ? 0 : n - 1; UI.onMouseMove(e); } catch (er) { }
  }, { passive: false });
  // the tooltip shows what is inside, with the fullness bar
  const mm = UI.onMouseMove;
  UI.onMouseMove = function (e) {
    const r = mm.apply(this, arguments);
    try {
      const s = this._itip && this.hover && this.get(this.hover);
      if (isBundle(s)) {
        const body = this._itip.querySelector('.tb'); const box = el('div', { style: 'display:grid;grid-template-columns:repeat(4,18px);gap:1px;margin:3px 0' });
        const L = s.bundle || [];
        L.slice(0, 12).forEach((q, i) => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(Icons.forStack ? Icons.forStack(q) : Icons.get(q.id), 0, 0, 16, 16); const cell = el('div', { style: 'position:relative;width:18px;height:18px;background:' + (i === s.sel ? '#ffffff60' : '#00000040') }); cell.append(c); if (q.count > 1) cell.append(el('span', { style: 'position:absolute;right:0;bottom:-2px;font-size:8px' }, String(q.count))); box.append(cell); });
        const w = contentWeight(s); const bar = el('div', { style: 'height:6px;border:1px solid #000;background:#373737;margin-top:2px;position:relative' }); const fill = el('div', { style: `position:absolute;left:0;top:0;bottom:0;width:${Math.min(100, w / 64 * 100)}%;background:${w >= 64 ? '#ff5555' : '#7086ff'}` }); bar.append(fill);
        const note = !L.length ? el('div', { style: 'color:#aaaaaa' }, typeof Tr === 'function' && Tr('item.minecraft.bundle.empty.description') !== 'item.minecraft.bundle.empty.description' ? Tr('item.minecraft.bundle.empty.description') : 'Can hold a mixed stack of items') : el('div', { style: 'color:#aaaaaa' }, (w >= 64 ? (Tr('item.minecraft.bundle.full') !== 'item.minecraft.bundle.full' ? Tr('item.minecraft.bundle.full') : 'Full') : Math.round(w) + '/64') + (L.length > 12 ? '  +' + (L.length - 12) : ''));
        body.append(box, bar, note); placeTip(this._itip, e);
      }
    } catch (er) { }
    return r;
  };
  // the fullness bar on the slot (blue, red when full)
  const rf = UI.refresh;
  UI.refresh = function () {
    const r = rf.apply(this, arguments);
    try { for (const d of this.slotEls || []) { const s = this.get(d._ref); let b = d.querySelector('.bbar'); if (isBundle(s) && s.bundle && s.bundle.length) { const w = contentWeight(s); if (!b) { b = el('span', { class: 'dur bbar' }, el('i')); d.append(b); } b.firstChild.style.width = (Math.min(13, 1 + 12 * w / 64) / 13 * 100) + '%'; b.firstChild.style.background = w >= 64 ? '#ff5555' : '#7086ff'; } else if (b) b.remove(); } } catch (e) { }
    return r;
  };
  // dyeing a bundle keeps what is in it
  const cr = UI.craftResult;
  UI.craftResult = function () { const r = cr.apply(this, arguments); if (r && isBundle(r) && this.craftGrid) { const src = this.craftGrid.find(isBundle); if (src && src.bundle) r.bundle = src.bundle.map(q => Object.assign({}, q)); } return r; };
  // in hand, a bundle empties itself (BundleItem.use / dropContentsOnUse)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (isBundle(stack)) { const s = Bundles.removeOne(stack); if (!s) return false; this.throwItem(s); Bundles.sound('drop_contents'); this.swingHand(); return true; }
    return ui.apply(this, arguments);
  };
  // recipes
  shaped('bundle', 1, ['S', 'L'], { S: 'string', L: 'leather' });
  for (const c of COLORS) for (const b of BUNDLES) if (b !== c + '_bundle') shapeless(c + '_bundle', 1, [b, c + '_dye']);
  FeatureKit.sounds(['item.bundle.drop_contents', 'item.bundle.insert', 'item.bundle.insert_fail', 'item.bundle.remove_one']);
})();
