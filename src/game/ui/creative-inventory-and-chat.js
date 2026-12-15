// ===== Creative inventory (CreativeModeInventoryScreen), item tooltips, chat screen =====
// creative tabs in vanilla order: [id, lang key, icon item, row, column, alignedRight]
const CTABS = [
  ['building', 'itemGroup.buildingBlocks', 'bricks', 'top', 0], ['colored', 'itemGroup.coloredBlocks', 'cyan_wool', 'top', 1], ['natural', 'itemGroup.natural', 'grass_block', 'top', 2],
  ['functional', 'itemGroup.functional', 'crafting_table', 'top', 3], ['redstone', 'itemGroup.redstone', 'redstone', 'top', 4], ['hotbar', 'itemGroup.hotbar', 'bookshelf', 'top', 5], ['search', 'itemGroup.search', 'compass', 'top', 6, true],
  ['tools', 'itemGroup.tools', 'diamond_pickaxe', 'bottom', 0], ['combat', 'itemGroup.combat', 'diamond_sword', 'bottom', 1], ['food', 'itemGroup.foodAndDrink', 'golden_apple', 'bottom', 2],
  ['ingredients', 'itemGroup.ingredients', 'iron_ingot', 'bottom', 3], ['eggs', 'itemGroup.spawnEggs', 'pig_spawn_egg', 'bottom', 4], ['inventory', 'itemGroup.inventory', 'chest', 'bottom', 6, true],
];
const CTAB_FB = { building: 'Building Blocks', colored: 'Colored Blocks', natural: 'Natural Blocks', functional: 'Functional Blocks', redstone: 'Redstone Blocks', hotbar: 'Saved Hotbars', search: 'Search Items', tools: 'Tools & Utilities', combat: 'Combat', food: 'Food & Drinks', ingredients: 'Ingredients', eggs: 'Spawn Eggs', inventory: 'Survival Inventory' };
const COLORS16 = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
function creativeTabsOf(id) {
  const it = ITEMS[id]; const b = it.block && BLOCK_BY_NAME[it.block]; const t = [];
  const colored = /_(wool|carpet|terracotta|concrete|concrete_powder|stained_glass|stained_glass_pane|bed|dye)$/.test(id) && COLORS16.some(c => id.startsWith(c + '_')) || id === 'terracotta' || id === 'glass' || id === 'glass_pane';
  if (/_spawn_egg$/.test(id)) return ['eggs'];
  if (colored && !/_dye$/.test(id)) t.push('colored');
  if (/_dye$/.test(id)) t.push('ingredients');
  if (it.food || ['cake', 'milk_bucket'].includes(id)) t.push('food');
  if (it.tool && it.tool.type !== 'sword' || ['flint_and_steel', 'shears', 'bucket', 'water_bucket', 'lava_bucket', 'milk_bucket', 'compass', 'clock', 'fishing_rod', 'minecart', 'saddle', 'lead'].includes(id) || /_boat$/.test(id)) t.push('tools');
  if ((it.tool && (it.tool.type === 'sword' || it.tool.type === 'axe')) || it.armor || ['bow', 'arrow', 'shield', 'crossbow', 'snowball', 'egg', 'ender_pearl', 'tnt'].includes(id)) t.push('combat');
  if (b) {
    if (b.redstone || b.piston || b.tnt || /rail$/.test(b.name) || ['lever', 'hopper', 'dropper', 'dispenser', 'observer', 'redstone_lamp', 'target', 'iron_door', 'iron_trapdoor', 'note_block'].includes(b.name) || /_(button|pressure_plate)$/.test(b.name) || (b.door && /oak|iron/.test(b.name)) || (b.trapdoor && /oak|iron/.test(b.name)) || /fence_gate$/.test(b.name) && b.name.startsWith('oak')) t.push('redstone');
    if (['crafting_table', 'furnace', 'chest', 'anvil', 'enchanting_table', 'bookshelf', 'ladder', 'torch', 'lantern', 'campfire', 'jukebox', 'smoker', 'blast_furnace', 'spawner', 'glowstone', 'sea_lantern'].includes(b.name) || b.bed || /^(redstone_)?torch$/.test(b.name)) t.push('functional');
    const nat = b.plant || b.leaves || b.sapling || /_ore$|^ore_/.test(b.name) || /_log$/.test(b.name) && !/stripped/.test(b.name) || ['dirt', 'grass_block', 'coarse_dirt', 'podzol', 'sand', 'red_sand', 'gravel', 'stone', 'deepslate', 'granite', 'diorite', 'andesite', 'snow', 'snow_block', 'ice', 'packed_ice', 'clay', 'netherrack', 'soul_sand', 'obsidian', 'bedrock', 'cactus', 'pumpkin', 'melon', 'magma_block', 'mycelium', 'farmland', 'gravel', 'water', 'lava', 'cobweb', 'sugar_cane'].includes(b.name);
    if (nat) t.push('natural');
    if (!colored && !b.plant && !b.leaves && !b.sapling && !/_ore$/.test(b.name) && (b.slab || b.stairs || b.wall || b.fence || /planks|bricks|_log$|_wood$|stone|cobble|sandstone|quartz|prismarine|deepslate|granite|diorite|andesite|tuff|copper|iron_block|gold_block|diamond_block|emerald_block|lapis_block|redstone_block|coal_block|netherite_block|glass$|iron_bars|chain|door|trapdoor|pillar|smooth|polished|chiseled|cut_/.test(b.name))) t.push('building');
  } else if (!t.length || ['stick', 'string', 'feather', 'gunpowder', 'leather', 'bone', 'bone_meal', 'wheat', 'sugar', 'paper', 'book', 'slime_ball', 'ender_pearl', 'blaze_rod', 'flint', 'clay_ball', 'brick', 'glowstone_dust', 'enchanted_book', 'experience_bottle'].includes(id) || /_ingot$|_nugget$|^raw_|_seeds$/.test(id) || ['coal', 'charcoal', 'diamond', 'emerald', 'lapis_lazuli', 'redstone', 'quartz', 'netherite_scrap'].includes(id)) {
    if (!/_seeds$/.test(id) || !t.length) t.push('ingredients');
  }
  if (id === 'redstone') t.push('redstone');
  if (/_seeds$/.test(id)) t.push('natural');
  if (!t.length) t.push(b ? 'building' : 'ingredients');
  return [...new Set(t)];
}
const CTAB_ITEMS = {};
function creativeItems(tab) {
  if (CTAB_ITEMS[tab]) return CTAB_ITEMS[tab];
  const list = ITEM_ORDER.filter(id => ITEMS[id] && !ITEMS[id].hidden && (tab === 'search' || creativeTabsOf(id).includes(tab)));
  return (CTAB_ITEMS[tab] = list);
}
const _domCreative = UI.scr_creative;
Object.assign(UI, {
  creativeTab: 'building',
  scr_creative() {
    if (!Assets.gui.ci_bg_items) return this.scr_creative_dom();
    const g = this.game(); const p = g.player; this.slotEls = []; this.craftGrid = null; this.mcScreen = false;
    const tab = this.creativeTab || 'building'; const IW = 195, IH = 136; this.creativeScroll = this.creativeScroll || 0;
    const px = (v) => `calc(${v}px * var(--gs))`;
    const bgKey = tab === 'search' ? 'ci_bg_search' : tab === 'inventory' ? 'ci_bg_inventory' : 'ci_bg_items';
    const bg = Assets.gui[bgKey]; const k = bg.width / 256; const cnv = document.createElement('canvas'); cnv.width = IW * k; cnv.height = IH * k; cnv.getContext('2d').drawImage(bg, 0, 0, IW * k, IH * k, 0, 0, IW * k, IH * k);
    const host = el('div', { class: 'ciwrap', style: `width:${px(IW)};height:${px(IH)};position:relative` });
    const win = el('div', { class: 'vwin ci', style: `width:${px(IW)};height:${px(IH)};background-image:url(${cnv.toDataURL()});left:0;top:0` });
    const at = (node, x, y, w, h, parent) => { node.style.position = 'absolute'; node.style.left = px(x); node.style.top = px(y); if (w !== undefined) node.style.width = px(w); if (h !== undefined) node.style.height = px(h); (parent || win).append(node); return node; };
    // tabs: unselected behind the background, the selected one in front of it
    const tabEls = [];
    for (const [id, lk, icon, row, col, right] of CTABS) {
      if (id === 'hotbar' && false) continue;
      const x = right ? IW - 27 * (7 - col) + 1 : 27 * col; const y = row === 'top' ? -28 : IH - 4; const sel = id === tab;
      const spr = 'ci_tab_' + row + '_' + (sel ? 'selected' : 'unselected') + '_' + (col + 1);
      const t = el('div', { class: 'citab' + (sel ? ' sel' : '') }); const u = VGUI.sprite(spr); if (u) t.style.backgroundImage = `url(${u})`;
      const IR = iconRes(); const ic = el('canvas', { width: IR, height: IR, class: 'ciicon' }); const iid = ITEMS[icon] ? icon : (id === 'search' ? 'compass' in ITEMS ? 'compass' : 'clock' in ITEMS ? 'clock' : 'book' : 'stone'); const ix = ic.getContext('2d'); ix.imageSmoothingEnabled = false; if (ITEMS[iid]) ix.drawImage(Icons.get(iid), 0, 0, IR, IR);
      t.append(ic); at(ic, 5, row === 'top' ? 9 : 7, 16, 16, t);
      at(t, x, y, 26, 32, host); t.style.zIndex = sel ? 3 : 0; win.style.zIndex = 1;
      const name = Tr(lk) !== lk ? Tr(lk) : CTAB_FB[id];
      t.addEventListener('mousedown', (e) => { e.preventDefault(); if (id === tab) return; this.creativeTab = id; this.creativeScroll = 0; this.creativeQuery = ''; this.open('creative'); });
      t.addEventListener('mouseenter', (e) => this.showCTip([name], e)); t.addEventListener('mouseleave', () => this.hideCTip());
      tabEls.push(t);
    }
    host.append(win);
    const lbl = el('div', { class: 'vlabel' }, tab === 'search' || tab === 'inventory' ? '' : (Tr(CTABS.find(x => x[0] === tab)[1]) !== CTABS.find(x => x[0] === tab)[1] ? Tr(CTABS.find(x => x[0] === tab)[1]) : CTAB_FB[tab])); at(lbl, 8, 6);
    if (tab === 'inventory') {
      // survival inventory tab: armor, offhand, destroy-item slot, inventory and the player model
      [[54, 6], [54, 33], [108, 6], [108, 33]].forEach(([x, y], i) => { const s = at(this.slotEl({ c: 'armor', i }, 'vslot armor a' + i), x - 1, y - 1, 18, 18); const u = VGUI.sprite('s_slot_a' + i); if (u) s.style.setProperty('--empty', `url(${u})`); });
      { const s = at(this.slotEl({ c: 'off' }, 'vslot offhand'), 35 - 1, 20 - 1, 18, 18); const u = VGUI.sprite('s_slot_off'); if (u) s.style.setProperty('--empty', `url(${u})`); }
      at(this.slotEl({ c: 'trash' }, 'vslot citrash'), 173 - 1, 112 - 1, 18, 18);
      for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 9; c2++) at(this.slotEl({ c: 'inv', i: 9 + r * 9 + c2 }, 'vslot'), 9 + c2 * 18 - 1, 54 + r * 18 - 1, 18, 18);
      const doll = el('canvas', { width: 64, height: 128, id: 'dollcv' }); doll.dataset.bw = 32; doll.dataset.bh = 43; doll.dataset.sc = 20; const dw = el('div', { class: 'vdoll' }, doll); at(dw, 73, 6, 32, 43);
    } else {
      // 9x5 item grid with scrollbar
      const items = tab === 'hotbar' ? null : creativeItems(tab);
      const q = (this.creativeQuery || '').toLowerCase();
      const list = tab === 'search' ? items.filter(id => !q || itemName(id).toLowerCase().includes(q) || id.includes(q)) : items;
      const rows = tab === 'hotbar' ? 9 : Math.ceil(list.length / 9); const maxScroll = Math.max(0, rows - 5);
      this.creativeScroll = clamp(this.creativeScroll, 0, maxScroll);
      const grid = [];
      for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 9; c2++) grid.push(at(this.slotEl({ c: 'cempty' }, 'vslot'), 9 + c2 * 18 - 1, 18 + r * 18 - 1, 18, 18));
      const fill = () => {
        for (let i = 0; i < 45; i++) {
          const r = Math.floor(i / 9) + this.creativeScroll, c2 = i % 9;
          if (tab === 'hotbar') { const row = Hotbars.rows && Hotbars.rows[r]; const st = row && row[c2]; grid[i]._ref = st ? { c: 'creative', id: st.id } : { c: 'cempty', hb: r }; }
          else { const id = list[r * 9 + c2]; grid[i]._ref = id ? { c: 'creative', id } : { c: 'cempty' }; }
        }
        const h = win.querySelector('.vslot:hover'); if (h) this.hover = h._ref;
        knob.style.top = px(18 + (maxScroll ? Math.round((112 - 15) * this.creativeScroll / maxScroll) : 0)); this.refresh();
      };
      const knob = el('div', { class: 'ciknob' }); const ku = VGUI.sprite(maxScroll ? 'ci_scroller' : 'ci_scroller_dis'); if (ku) knob.style.backgroundImage = `url(${ku})`; at(knob, 175, 18, 12, 15);
      const scrollTo = (v) => { this.creativeScroll = clamp(Math.round(v), 0, maxScroll); fill(); };
      win.addEventListener('wheel', (e) => { e.preventDefault(); scrollTo(this.creativeScroll + Math.sign(e.deltaY)); }, { passive: false });
      knob.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); const rc = win.getBoundingClientRect(); const gs = this.slotScale(); const mv = (ev) => { const y = (ev.clientY - rc.top) / gs - 18 - 7.5; scrollTo(y / (112 - 15) * maxScroll); }; const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); });
      if (tab === 'search') {
        const se = el('input', { class: 'cisearch', maxlength: 50, value: this.creativeQuery || '' }); at(se, 82, 6, 80, 9);
        se.addEventListener('input', () => { this.creativeQuery = se.value; this.creativeScroll = 0; const keep = se.selectionStart; this.open('creative'); const n = document.querySelector('.cisearch'); if (n) { n.focus(); n.setSelectionRange(keep, keep); } });
        se.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); this.close(); } });
        se.addEventListener('keyup', (e) => e.stopPropagation());
        setTimeout(() => se.focus(), 0);
      }
      fill();
    }
    // hotbar row
    for (let c2 = 0; c2 < 9; c2++) at(this.slotEl({ c: 'inv', i: c2 }, 'vslot'), 9 + c2 * 18 - 1, 112 - 1, 18, 18);
    const wrap = this.render(el('div', { class: 'cwrap' }, host), { dark: true, cls: 'inv' });
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap || e.target.classList.contains('cwrap')) this.dropCursor(e.button === 2); });
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mouseup', this._mu || (this._mu = (e) => this.endDrag(e)));
    this.refresh(); if (tab === 'inventory') this.updateDoll();
  },
  showCTip(lines, e) { this.hideCTip(); const t = this._ctip = buildTip(lines); document.body.append(t); placeTip(t, e); },
  hideCTip() { if (this._ctip) { this._ctip.remove(); this._ctip = null; } },
});
// keep the old DOM creative screen as the fallback when no pack is imported
UI.scr_creative_dom = function () { if (!['all', 'building', 'colored', 'natural', 'redstone', 'tools', 'food', 'survival'].includes(this.creativeTab)) this.creativeTab = 'all'; return _domCreative.call(this); };
// ---------- vanilla item tooltip ----------
function buildTip(lines) {
  const t = el('div', { class: 'gui mctipw' }); t.style.transform = `scale(${GUI.cs})`; t.style.width = 'auto'; t.style.height = 'auto';
  const tip = el('div', { class: 'mctip' }); const body = el('div', { class: 'tb' });
  for (const L of lines) { const o = typeof L === 'string' ? { text: L } : L; const d = el('div', {}, o.text || ' '); if (o.color) { d.style.color = o.color; d.style.setProperty('--sh', shadowOf(o.color)); } if (o.italic) d.style.fontStyle = 'italic'; body.append(d); }
  tip.append(el('div', { class: 'tbg' }), el('div', { class: 'tfr' }), body); t.append(tip);
  return t;
}
function placeTip(t, e) {
  const gs = GUI.cs; t.style.position = 'fixed'; t.style.zIndex = 70; t.style.pointerEvents = 'none'; t.style.transformOrigin = '0 0';
  const r = t.firstChild.getBoundingClientRect(); let x = e.clientX + 12 * gs, y = e.clientY - 12 * gs;
  if (x + r.width > window.innerWidth - 4) x = Math.max(4, e.clientX - 16 * gs - r.width); if (y + r.height > window.innerHeight - 4) y = window.innerHeight - 4 - r.height; if (y < 4) y = 4;
  t.style.left = Math.round(x) + 'px'; t.style.top = Math.round(y) + 'px';
}
const RARITY = { common: '#ffffff', uncommon: '#ffff55', rare: '#55ffff', epic: '#ff55ff' };
function itemTooltipLines(s) {
  const d = ITEMS[s.id]; const g = Game.instance; const adv = !!g.advancedTooltips;
  let rar = d.rarity || (['enchanted_golden_apple'].includes(s.id) ? 'epic' : ['golden_apple', 'experience_bottle', 'enchanted_book', 'totem_of_undying', 'nether_star'].includes(s.id) ? (s.id === 'golden_apple' ? 'rare' : 'uncommon') : 'common');
  if (s.ench && Object.keys(s.ench).length) rar = rar === 'common' || rar === 'uncommon' ? 'rare' : 'epic';
  const L = [{ text: itemName(s.id, s), color: RARITY[rar], italic: !!s.name }];
  for (const [k, l] of Object.entries(s.ench || s.stored || {})) if (ENCHANTS[k]) L.push({ text: enchName(k, l), color: ENCHANTS[k].curse ? '#ff5555' : '#aaaaaa' });
  if (d.attack || d.armor) {
    L.push({ text: '' });
    if (d.attack) { L.push({ text: Tr('item.modifiers.mainhand') !== 'item.modifiers.mainhand' ? Tr('item.modifiers.mainhand') : 'When in Main Hand:', color: '#aaaaaa' }); L.push({ text: ' ' + d.attack + ' ' + (Tr('attribute.name.attack_damage') !== 'attribute.name.attack_damage' ? Tr('attribute.name.attack_damage') : 'Attack Damage'), color: '#00aa00' }); L.push({ text: ' ' + d.attackSpeed + ' ' + (Tr('attribute.name.attack_speed') !== 'attribute.name.attack_speed' ? Tr('attribute.name.attack_speed') : 'Attack Speed'), color: '#00aa00' }); }
    if (d.armor) { const slot = ['head', 'chest', 'legs', 'feet'][d.armor.slot] || 'head'; const k = 'item.modifiers.' + slot; L.push({ text: Tr(k) !== k ? Tr(k) : 'When on body:', color: '#aaaaaa' }); L.push({ text: '+' + d.armor.points + ' ' + (Tr('attribute.name.armor') !== 'attribute.name.armor' ? Tr('attribute.name.armor') : 'Armor'), color: '#5555ff' }); }
  }
  if (adv) { if (d.durability) L.push({ text: Tr('item.durability', d.durability - (s.damage || 0), d.durability) !== 'item.durability' ? Tr('item.durability', d.durability - (s.damage || 0), d.durability) : 'Durability: ' + (d.durability - (s.damage || 0)) + ' / ' + d.durability }); L.push({ text: 'minecraft:' + s.id, color: '#555555' }); }
  return L;
}
(function () {
  const mm = UI.onMouseMove;
  UI.onMouseMove = function (e) {
    const r = mm.call(this, e);
    this.tooltip.style.display = 'none';
    if (this._itip) { this._itip.remove(); this._itip = null; }
    if (this.hover && this.screen && CONTAINER_SCREENS.includes(this.screen) && !this.game().player.cursor) {
      const s = this.get(this.hover); if (s) { const t = this._itip = buildTip(itemTooltipLines(s)); document.body.append(t); placeTip(t, e); }
    }
    return r;
  };
  const cl = UI.close; UI.close = function () { if (this._itip) { this._itip.remove(); this._itip = null; } this.hideCTip && this.hideCTip(); return cl.call(this); };
  const op = UI.open; UI.open = function (n, d) { if (this._itip) { this._itip.remove(); this._itip = null; } this.hideCTip && this.hideCTip(); return op.call(this, n, d); };
  // creative grid: clicking with an item on the cursor deletes it (vanilla); empty cells accept nothing else
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) { if (ref.c === 'cempty') { const p = this.game().player; p.cursor = null; this.refresh(); return; } return sc.call(this, ref, e); };
  const get = UI.get; UI.get = function (ref) { if (ref.c === 'cempty') return null; return get.call(this, ref); };
})();
// creative: typing in the search box never reaches game controls; the chat key jumps to the search tab (vanilla)
(function () {
  const hk = UI.handleKey;
  UI.handleKey = function (e, down) {
    if (this.screen === 'creative') {
      const ae = document.activeElement;
      if (ae && ae.classList && ae.classList.contains('cisearch')) { if (down && e.code === 'Escape') { e.preventDefault(); this.close(); } return true; }
      if (down && !Assets.gui.ci_bg_items && e.code === KB.code('chat')) { // built-in layout: the chat key focuses its search box
        const se = document.querySelector('.csearch'); if (se) { e.preventDefault(); this.creativeTab = 'search'; se.addEventListener('input', () => this.creativeQuery = se.value); se.focus(); return true; } }
      if (ae && ae.classList && ae.classList.contains('csearch')) { if (down && e.code === 'Escape') { e.preventDefault(); this.close(); } return true; }
      if (down && Assets.gui.ci_bg_items && this.creativeTab !== 'search' && e.code === KB.code('chat')) { e.preventDefault(); this.creativeTab = 'search'; this.creativeQuery = ''; this.creativeScroll = 0; this.open('creative'); return true; }
    }
    return hk.call(this, e, down);
  };
})();
// F3+H advanced tooltips
document.addEventListener('keydown', (e) => { const g = Game.instance; if (!g) return; if (e.code === 'KeyH' && g.keys && g.keys[KB.code('debugOverlay')]) { g.advancedTooltips = !g.advancedTooltips; g._f3used = true; g.chat('[Debug]: Advanced tooltips: ' + (g.advancedTooltips ? 'shown' : 'hidden'), '#ffff55'); } }, true);

// ---------- ChatScreen: input bar and command suggestions in GUI pixels ----------
(function () {
  const oc = UI.openChat;
  UI.openChat = function (prefix) {
    const g = this.game(); const s = g.settings;
    if (s.chatDrafts && this._chatDraft && !prefix) prefix = this._chatDraft;
    oc.call(this, prefix); const t0 = performance.now();
    const input = this.root.querySelector('.chatinput'), sugg = this.root.querySelector('.suggest'), err = this.root.querySelector('.cmderr'); if (!input) return;
    const L = el('div', { class: 'gui chatgui' }); L.style.width = GUI.W + 'px'; L.style.height = GUI.H + 'px'; L.style.transform = `scale(${GUI.cs})`;
    input.className = 'chatinput mcchat'; sugg.className = 'suggest mcsugg'; err.className = 'cmderr mcerr';
    L.append(sugg, err, input); this.root.innerHTML = ''; this.root.append(L);
    if (!s.autoSuggest) { const ob = new MutationObserver(() => { if (!this._tabbing) sugg.style.display = 'none'; }); ob.observe(sugg, { childList: true }); sugg.style.display = 'none'; input.addEventListener('keydown', (e) => { if (e.code === 'Tab') sugg.style.display = ''; }); }
    // place suggestions above the argument being typed (CommandSuggestions)
    const fontW = (txt) => { const c = (UI._mcx || (UI._mcx = document.createElement('canvas').getContext('2d'))); c.font = `8px ${VFont.loaded ? '"MCPack",' : ''}monospace`; return c.measureText(txt).width; };
    const pos = () => { const v = input.value; const at = v.lastIndexOf(' ', input.selectionStart - 1) + 1; sugg.style.left = Math.min(GUI.W - 120, 4 + fontW(v.slice(0, at))) + 'px'; };
    // the key that opened chat (T or /) must not also be typed into it (vanilla ignores that character)
    input.addEventListener('beforeinput', (e) => { if (performance.now() - t0 < 150 && e.inputType === 'insertText' && e.data && e.data.length === 1 && input.value === (prefix || '')) e.preventDefault(); });
    input.addEventListener('input', pos); input.addEventListener('keyup', pos); pos();
    input.addEventListener('keydown', (e) => { if (e.code === 'Escape' && s.chatDrafts) this._chatDraft = input.value; if (e.code === 'Enter') this._chatDraft = ''; }, true);
  };
})();
