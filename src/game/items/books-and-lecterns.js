// ===== Books: the Book and Quill editor, signing, written books, copying, and the lectern =====
// BookEditScreen / BookSignScreen / BookViewScreen (gui/book.png), WrittenBookItem generations, BookCloningRecipe, LecternBlock.

(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) return ITEMS[id]; texReg(id, 'item'); ITEM_LOOK[id] = look; const d = I(id, p); d.name = name; return d; };
  add('written_book', { maxStack: 16 }, ['book', '#7a4a2a', '#c09050', '#3a2010'], 'Written Book');
  if (ITEMS.writable_book) ITEMS.writable_book.maxStack = 1;
  const iname = itemName;
  itemName = function (id, s) { if (id === 'written_book' && s && s.title && !s.name) return s.title; return iname(id, s); };
  // tooltips: "by <author>" and the generation
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (s.id === 'written_book') {
      const G = '#aaaaaa'; const by = trTx('book.byAuthor', 'by %1$s').replace('%1$s', s.author || '?').replace('%s', s.author || '?');
      const gen = ['book.generation.0', 'book.generation.1', 'book.generation.2', 'book.generation.3'][s.generation || 0]; const gfb = ['Original', 'Copy of original', 'Copy of a copy', 'Tattered'][s.generation || 0];
      L.splice(1, 0, { text: by, color: G }, { text: trTx(gen, gfb), color: G });
    }
    return L;
  };
  // the enchantment glint on written books (vanilla shows it)
  // BookCloningRecipe: one written book (original or copy of original) and any number of book and quills
  const sr = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    const items = grid.filter(Boolean); const wb = items.filter(s => s.id === 'written_book'); const blank = items.filter(s => s.id === 'writable_book');
    if (wb.length === 1 && blank.length >= 1 && wb.length + blank.length === items.length && (wb[0].generation || 0) < 2)
      return Object.assign(JSON.parse(JSON.stringify(wb[0])), { count: blank.length, generation: (wb[0].generation || 0) + 1 });
    return sr.call(this, grid);
  };
  // the original stays in the grid (crafting remainder)
  const tc = UI.takeCraft;
  UI.takeCraft = function (shift) {
    const grid = this.craftGrid; let keep = null, at = -1;
    if (grid) { const r = SpecialRecipes.match(grid); if (r && r.id === 'written_book' && grid.some(s => s && s.id === 'writable_book')) { at = grid.findIndex(s => s && s.id === 'written_book'); keep = JSON.parse(JSON.stringify(grid[at])); keep.count = 1; } }
    const out = tc.call(this, keep ? false : shift);
    if (keep && this.craftGrid && !this.craftGrid[at]) { this.craftGrid[at] = keep; this.refresh(); }
    return out;
  };
})();

// ---------- the screens ----------
const BookGui = {
  W: 192, H: 192, LINES: 14, MAXCH: 1024, MAXPAGES: 100,
  pageSpr(dir, hl) { return VGUI.sprite('s_page_' + dir + (hl ? '_hl' : '')); },
};
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      const T = 'assets/minecraft/textures/';
      if (files.has(T + 'gui/book.png')) this.gui.c_book = await this.decodePNG(files.get(T + 'gui/book.png'));
      for (const [k, rel] of [['s_page_forward', 'widget/page_forward'], ['s_page_forward_hl', 'widget/page_forward_highlighted'], ['s_page_backward', 'widget/page_backward'], ['s_page_backward_hl', 'widget/page_backward_highlighted']]) {
        const f = T + 'gui/sprites/' + rel + '.png'; if (files.has(f)) this.gui[k] = await this.decodePNG(files.get(f));
      }
      if (VGUI.urls) delete VGUI.urls.book;
    } catch (e) { console.warn('book textures', e); }
    return res;
  };
  const px = (v) => `calc(${v}px * var(--gs))`;
  const bookBg = () => {
    const img = Assets.gui.c_book; if (!img) return null; if (VGUI.urls.book) return VGUI.urls.book;
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 192 * k; c.height = 192 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 192 * k, 192 * k, 0, 0, 192 * k, 192 * k);
    return (VGUI.urls.book = c.toDataURL());
  };
  const mcBtn = (label, fn, w = 98) => { const b = el('button', { class: 'mcbtn vbtn' }, label); b.style.width = px(w); b.style.height = px(20); b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
  // the book page (text area x 36, y 30, 114 wide, 14 lines of 9 px) with the page arrows and indicator
  const frame = (ui, opts) => {
    const at = (node, x, y, w, h) => { node.style.position = 'absolute'; node.style.left = px(x); node.style.top = px(y); if (w !== undefined) node.style.width = px(w); if (h !== undefined) node.style.height = px(h); return node; };
    const bg = bookBg();
    const win = el('div', { class: 'vwin bookwin', style: `width:${px(192)};height:${px(192)};${bg ? `background-image:url(${bg});background-size:100% 100%;image-rendering:pixelated;` : 'background:#f4ecd8;border:2px solid #6a4a2a;'}position:relative` });
    const ind = at(el('div', { class: 'vlabel bookind', style: 'color:#000;text-align:right;white-space:nowrap' }), 36, 16, 112);
    const back = at(el('div', { class: 'bookarrow' }), 43, 157, 23, 13), fwd = at(el('div', { class: 'bookarrow' }), 116, 157, 23, 13);
    for (const [b, d] of [[back, 'backward'], [fwd, 'forward']]) {
      Object.assign(b.style, { backgroundSize: '100% 100%', imageRendering: 'pixelated', cursor: 'pointer' });
      const set = (hl) => { const u = BookGui.pageSpr(d, hl); b.style.backgroundImage = u ? `url(${u})` : ''; if (!u) b.textContent = d === 'forward' ? '>' : '<'; };
      set(false); b.addEventListener('mouseenter', () => set(true)); b.addEventListener('mouseleave', () => set(false));
      b.addEventListener('mousedown', (e) => { e.stopPropagation(); opts.turn(d === 'forward' ? 1 : -1); });
    }
    win.append(ind, back, fwd);
    const btnRow = el('div', { style: `display:flex;gap:${px(4)};justify-content:center;margin-top:${px(4)}` });
    const wrap = ui.render(el('div', { class: 'cwrap', style: 'flex-direction:column' }, win, btnRow), { dark: true, cls: 'bookscr' });
    wrap.addEventListener('wheel', (e) => { e.preventDefault(); opts.turn(e.deltaY > 0 ? 1 : -1); });
    return { win, ind, back, fwd, btnRow, at };
  };
  const pageText = (k, n, of) => trTx('book.pageIndicator', 'Page %1$s of %2$s').replace('%1$s', k).replace('%2$s', of).replace(/%s/, k).replace(/%s/, of);

  // --- reading: written books, and books on lecterns ---
  UI.scr_book_view = function (d) {
    const pages = d.pages && d.pages.length ? d.pages : [''];
    d.page = Math.max(0, Math.min(pages.length - 1, d.page || 0));
    const f = frame(this, { turn: (k) => { const np = Math.max(0, Math.min(pages.length - 1, d.page + k)); if (np !== d.page) { d.page = np; this.game().sound.play('item.book.page_turn', null, 1, 1, 'master'); if (d.lectern) { d.lectern.page = np; Lectern.changed(this.game(), d.lectern); } show(); } } });
    const text = f.at(el('div', { class: 'vlabel booktext', style: 'color:#000;white-space:pre-wrap;word-wrap:break-word;overflow:hidden;line-height:calc(9px * var(--gs))' }), 36, 30, 114, 126);
    f.win.append(text);
    const show = () => { text.textContent = pages[d.page] || ''; f.ind.textContent = pageText(d.page + 1, pages.length, pages.length); f.back.style.visibility = d.page > 0 ? '' : 'hidden'; f.fwd.style.visibility = d.page < pages.length - 1 ? '' : 'hidden'; };
    if (d.lectern) { f.btnRow.append(mcBtn(trTx('gui.done', 'Done'), () => this.close()), mcBtn(trTx('lectern.take_book', 'Take Book'), () => { Lectern.take(this.game(), d.lectern); this.close(); })); }
    else f.btnRow.append(mcBtn(trTx('gui.done', 'Done'), () => this.close(), 200));
    show();
  };
  // --- writing ---
  UI.scr_book_edit = function (d) {
    const g = this.game(); const s = d.stack; s.pages = s.pages && s.pages.length ? s.pages : [''];
    d.page = Math.max(0, Math.min(s.pages.length - 1, d.page || 0));
    const f = frame(this, { turn: (k) => {
      let np = d.page + k; if (np < 0) return;
      if (np >= s.pages.length) { if (s.pages.length >= BookGui.MAXPAGES || !s.pages[s.pages.length - 1]) return; s.pages.push(''); }
      d.page = np; g.sound.play('item.book.page_turn', null, 1, 1, 'master'); show();
    } });
    const ta = f.at(el('textarea', { class: 'vlabel booktext', spellcheck: 'false', style: 'color:#000;background:transparent;border:none;outline:none;resize:none;overflow:hidden;padding:0;margin:0;line-height:calc(9px * var(--gs));white-space:pre-wrap' }), 36, 30, 114, 126);
    f.win.append(ta);
    let last = '';
    ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') { save(); this.close(); } if (e.code === 'PageDown') f.fwd.dispatchEvent(new MouseEvent('mousedown')); if (e.code === 'PageUp') f.back.dispatchEvent(new MouseEvent('mousedown')); });
    ta.addEventListener('input', () => {
      // the page holds at most 1024 characters and 14 lines
      if (ta.value.length > BookGui.MAXCH || ta.scrollHeight > ta.clientHeight + 2) { const pos = ta.selectionStart - (ta.value.length - last.length); ta.value = last; ta.selectionStart = ta.selectionEnd = Math.max(0, pos); return; }
      last = ta.value; s.pages[d.page] = ta.value;
    });
    const save = () => { while (s.pages.length > 1 && !s.pages[s.pages.length - 1]) s.pages.pop(); };
    const show = () => { ta.value = last = s.pages[d.page] || ''; f.ind.textContent = pageText(d.page + 1, s.pages.length, s.pages.length); f.back.style.visibility = d.page > 0 ? '' : 'hidden'; f.fwd.style.visibility = s.pages.length < BookGui.MAXPAGES ? '' : (d.page < s.pages.length - 1 ? '' : 'hidden'); setTimeout(() => ta.focus(), 0); };
    f.btnRow.append(mcBtn(trTx('book.signButton', 'Sign'), () => { save(); this.open('book_sign', { stack: s, hand: d.hand }); }), mcBtn(trTx('gui.done', 'Done'), () => { save(); this.close(); }));
    show();
  };
  UI.scr_book_sign = function (d) {
    const g = this.game(); const s = d.stack; const author = (g.settings && g.settings.username) || g.player.name || 'Player';
    const f = frame(this, { turn: () => {} }); f.back.style.display = f.fwd.style.display = 'none'; f.ind.textContent = '';
    const head = f.at(el('div', { class: 'vlabel', style: 'color:#000;text-align:center' }, trTx('book.editTitle', 'Enter Book Title:')), 36, 34, 114);
    const inp = f.at(el('input', { class: 'vlabel', maxlength: 32, spellcheck: 'false', style: 'color:#000;background:transparent;border:none;outline:none;text-align:center;padding:0' }), 36, 50, 114, 10);
    const by = f.at(el('div', { class: 'vlabel', style: 'color:#444;text-align:center' }, trTx('book.byAuthor', 'by %1$s').replace('%1$s', author).replace('%s', author)), 36, 60, 114);
    const warn = f.at(el('div', { class: 'vlabel', style: 'color:#000;text-align:center;white-space:normal;line-height:calc(9px * var(--gs))' }, trTx('book.finalizeWarning', 'Note! When you sign the book, it will no longer be editable.')), 36, 82, 114);
    f.win.append(head, inp, by, warn);
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') this.close(); if (e.code === 'Enter' && inp.value.trim()) sign(); });
    const sign = () => {
      const p = g.player; const title = inp.value.trim(); if (!title) return;
      const w = { id: 'written_book', count: 1, title, author, pages: (s.pages || ['']).slice(), generation: 0 };
      if (d.hand === 'off') p.offhand = w; else { const i = p.inv.indexOf(s); if (i >= 0) p.inv[i] = w; else p.inv[p.selected] = w; }
      this.close();
    };
    const fin = mcBtn(trTx('book.finalizeButton', 'Sign and Close'), sign); const can = mcBtn(trTx('gui.cancel', 'Cancel'), () => this.open('book_edit', { stack: s, hand: d.hand }));
    f.btnRow.append(fin, can);
    const upd = () => { fin.disabled = !inp.value.trim(); }; inp.addEventListener('input', upd); upd(); setTimeout(() => inp.focus(), 0);
  };
  // using the books
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'writable_book') { UI.open('book_edit', { stack, hand, page: 0 }); return true; }
    if (stack && stack.id === 'written_book') { UI.open('book_view', { pages: stack.pages || [''], page: 0 }); return true; }
    return ui.call(this, stack, hit, hand);
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['item.book.page_turn', 'item.book.put']) s.add(id); return s; };
})();

// ---------- the lectern: holds a book, opened to its page; turning pages sends a redstone pulse ----------
const Lectern = {
  get(dim, x, y, z) { let be = dim.getBE(x, y, z); if (!be || be.type !== 'lectern') { be = { type: 'lectern', x, y, z, items: [null], page: 0 }; dim.setBE(x, y, z, be); } if (!be.items) be.items = [null]; return be; },
  setHasBook(dim, be) { const v = dim.getBlock(be.x, be.y, be.z); if ((v & ID_MASK) !== BID.lectern) return; const m = v >>> META_SHIFT; const want = be.items[0] ? (m | 4) : (m & ~4); if (want !== m) dim.setBlock(be.x, be.y, be.z, mkb(BID.lectern, want), 4); },
  take(g, be) { const p = g.player; const b = be.items[0]; if (!b) return; be.items[0] = null; be.page = 0; if (p.give(b) > 0) g.spawnItem(p.dim, be.x + 0.5, be.y + 1.1, be.z + 0.5, b); this.setHasBook(g.dim, be); },
  // LecternBlock.signalPageChange: powered for 2 game ticks
  changed(g, be) { be.pulse = 2; const v = g.dim.getBlock(be.x, be.y, be.z); g.dim.setBlock(be.x, be.y, be.z, mkb(BID.lectern, (v >>> META_SHIFT) | 8), 3); if (typeof g.dim.notifyNeighbors === 'function') g.dim.notifyNeighbors(be.x, be.y, be.z); },
};
(function () {
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    if ((hit.v & ID_MASK) === BID.lectern) {
      const p = this.player; const be = Lectern.get(this.dim, hit.x, hit.y, hit.z);
      if (be.items[0]) { UI.open('book_view', { pages: be.items[0].pages || [''], page: be.page || 0, lectern: be }); return true; }
      for (const hand of ['main', 'off']) {
        const s = hand === 'main' ? p.heldStack() : p.offhand;
        if (s && (s.id === 'writable_book' || s.id === 'written_book')) {
          be.items[0] = Object.assign({}, s, { count: 1 }); be.page = 0; if (!p.creative) { s.count--; if (s.count <= 0) { if (hand === 'main') p.inv[p.selected] = null; else p.offhand = null; } }
          Lectern.setHasBook(this.dim, be); this.sound.at('item.book.put', hit.x, hit.y, hit.z, 1, 1); this.swingHand(); return true;
        }
      }
      return false;
    }
    return ib.call(this, hit);
  };
  // the pulse ends after two ticks
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    if (UI.data && UI.data.lectern) { const be = UI.data.lectern; if (be.pulse > 0 && --be.pulse === 0) { const v = this.dim.getBlock(be.x, be.y, be.z); if ((v & ID_MASK) === BID.lectern) this.dim.setBlock(be.x, be.y, be.z, mkb(BID.lectern, (v >>> META_SHIFT) & ~8), 3); } }
    return r;
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    if (def.id === BID.lectern) { const r = vs(def, v, get); const m = v >>> META_SHIFT; return { name: 'lectern', props: Object.assign({}, r && r.props, { has_book: (m & 4) ? 'true' : 'false', powered: (m & 8) ? 'true' : 'false' }) }; }
    return vs(def, v, get);
  };
  // redstone: a lectern whose page was just turned is a power source (weak, all sides)
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.lectern) return ((v >>> META_SHIFT) & 8) ? 15 : 0; return wf.call(this, dim, x, y, z, d); };
})();
