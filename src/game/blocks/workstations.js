// ===== Workstation screens: smithing table (netherite upgrade, armour trims), grindstone, stonecutter =====
// SmithingMenu / SmithingTransformRecipe / SmithingTrimRecipe, GrindstoneMenu.createResult, StonecutterMenu.

// ---------- smithing templates and trim data ----------
const TRIM_PATTERNS = ['coast', 'dune', 'eye', 'host', 'raiser', 'rib', 'sentry', 'shaper', 'silence', 'snout', 'spire', 'tide', 'vex', 'ward', 'wayfinder', 'wild', 'bolt', 'flow'];
// the block (or item) each template is duplicated with
const TRIM_DUP = { coast: 'cobblestone', dune: 'sandstone', eye: 'end_stone', host: 'terracotta', raiser: 'terracotta', rib: 'netherrack', sentry: 'cobblestone', shaper: 'terracotta', silence: 'cobbled_deepslate', snout: 'blackstone', spire: 'purpur_block', tide: 'prismarine', vex: 'cobblestone', ward: 'cobbled_deepslate', wayfinder: 'terracotta', wild: 'mossy_cobblestone', bolt: 'copper_block', flow: 'breeze_rod' };
// trim materials: the item, the palette file, the name colour (TrimMaterials)
const TRIM_MATERIALS = {
  quartz: ['quartz', 0xE3D4C4], iron: ['iron_ingot', 0xECECEC], netherite: ['netherite_ingot', 0x625859], redstone: ['redstone', 0x971607], copper: ['copper_ingot', 0xB4684D],
  gold: ['gold_ingot', 0xDEB12D], emerald: ['emerald', 0x11A036], diamond: ['diamond', 0x6EECD2], lapis: ['lapis_lazuli', 0x416E97], amethyst: ['amethyst_shard', 0x9A5CC6], resin: ['resin_brick', 0xFC7812],
};
// keep the trim palettes and overlays when a pack is imported (the game recolours them at runtime)
Assets.PACK_KEEP = new RegExp(Assets.PACK_KEEP.source.replace('textures\\/(block|item|colormap|entity|environment|gui|misc|particle)\\/', 'textures\\/(block|item|colormap|entity|environment|gui|misc|particle|trims)\\/'));
const trimMaterialOf = (id) => Object.keys(TRIM_MATERIALS).find(k => TRIM_MATERIALS[k][0] === id) || null;
const trTx = (k, fb) => { const v = Tr(k); return v === k ? fb : v; };
(function () {
  const add = (id, name) => { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = ['book', '#6a6a7a', '#9a9aaa', '#3a3a4a']; const d = I(id, {}); d.name = name; };
  add('netherite_upgrade_smithing_template', 'Smithing Template');
  for (const t of TRIM_PATTERNS) add(t + '_armor_trim_smithing_template', 'Smithing Template');
  // duplication: template + 7 diamonds around it + the material block
  shaped('netherite_upgrade_smithing_template', 2, ['DTD', 'DND', 'DDD'], { D: 'diamond', T: 'netherite_upgrade_smithing_template', N: 'netherrack' });
  for (const t of TRIM_PATTERNS) if (ITEMS[TRIM_DUP[t]] || BID[TRIM_DUP[t]] !== undefined) shaped(t + '_armor_trim_smithing_template', 2, ['DTD', 'DMD', 'DDD'], { D: 'diamond', T: t + '_armor_trim_smithing_template', M: TRIM_DUP[t] });
  // where they are found in the structures this game has: the spire template is already in end city treasure (1 in 15)
  if (LOOT_TABLES.nether_bridge) LOOT_TABLES.nether_bridge.push({ rolls: [1, 1], entries: [[null, 14], ['rib_armor_trim_smithing_template', 1]] });
  // the netherite upgrade template is in bastion chests (85_nether_forests.js)
  if (LOOT_TABLES.stronghold_corridor) LOOT_TABLES.stronghold_corridor.push({ rolls: [1, 1], entries: [[null, 9], ['eye_armor_trim_smithing_template', 1]] });
})();

// ---------- the netherite chain: ancient debris -> scrap -> ingot (4 scrap + 4 gold) -> block ----------
(function () {
  const add = (id, name, look) => { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = look; const d = I(id, {}); d.name = name; };
  add('netherite_scrap', 'Netherite Scrap', ['egg', '#5a4a48', '#7a6a66', '#3a2a28']);
  add('netherite_ingot', 'Netherite Ingot', ['ingot', '#4a4446', '#6a6264', '#2a2426']);
  SMELT.ancient_debris = ['netherite_scrap', 2];
  shapeless('netherite_ingot', 1, ['netherite_scrap', 'netherite_scrap', 'netherite_scrap', 'netherite_scrap', 'gold_ingot', 'gold_ingot', 'gold_ingot', 'gold_ingot']);
  shaped('netherite_block', 1, ['III', 'III', 'III'], { I: 'netherite_ingot' }); shapeless('netherite_ingot', 9, ['netherite_block']);
  if (window.FURNACE_KIND && FURNACE_KIND.blast_furnace) { const ok = FURNACE_KIND.blast_furnace.ok; FURNACE_KIND.blast_furnace.ok = (id) => id === 'ancient_debris' || ok(id); }
})();

// tooltips: the template's two description lines; trimmed armour shows "Upgrade:" with the pattern and material
(function () {
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s); const G = '#aaaaaa', B = '#5555ff';
    const m = /^(\w+)_armor_trim_smithing_template$/.exec(s.id);
    if (m || s.id === 'netherite_upgrade_smithing_template') {
      const up = m ? trTx('trim_pattern.minecraft.' + m[1], titleCase(m[1]) + ' Armor Trim') : trTx('upgrade.minecraft.netherite_upgrade', 'Netherite Upgrade');
      const k = m ? 'armor_trim' : 'netherite_upgrade';
      L.splice(1, 0, { text: up, color: G }, { text: '' },
        { text: trTx('item.minecraft.smithing_template.applies_to', 'Applies to:'), color: G }, { text: ' ' + trTx('item.minecraft.smithing_template.' + k + '.applies_to', m ? 'Armor' : 'Diamond Equipment'), color: B },
        { text: trTx('item.minecraft.smithing_template.ingredients', 'Ingredients:'), color: G }, { text: ' ' + trTx('item.minecraft.smithing_template.' + k + '.ingredients', m ? 'Ingots & Crystals' : 'Netherite Ingot'), color: B });
    }
    if (s.trim && ITEMS[s.id] && ITEMS[s.id].armor) {
      const col = '#' + ((TRIM_MATERIALS[s.trim.material] || [0, 0xffffff])[1]).toString(16).padStart(6, '0');
      L.splice(1, 0, { text: trTx('item.minecraft.smithing_template.upgrade', 'Upgrade: ').trim(), color: G },
        { text: ' ' + trTx('trim_pattern.minecraft.' + s.trim.pattern, titleCase(s.trim.pattern) + ' Armor Trim'), color: col },
        { text: ' ' + trTx('trim_material.minecraft.' + s.trim.material, titleCase(s.trim.material) + ' Material'), color: col });
    }
    return L;
  };
  const si = sameItem;
  sameItem = function (a, b) { return si(a, b) && JSON.stringify(a.trim || null) === JSON.stringify(b.trim || null); };
})();

// trimmed armour icons: the slot's trim overlay recoloured with the material palette (the game builds these at runtime from
// trims/color_palettes/trim_palette.png -> <material>.png; "_darker" palettes when the armour is of the same material)
const TrimTex = {
  pal: {}, items: {},
  async load(A, files) {
    const T = 'assets/minecraft/textures/';
    const img = async (rel) => { const f = T + rel; return files.has(f) ? await A.decodePNG(files.get(f)) : null; };
    const px = (c) => { if (!c) return null; const x = c.getContext('2d', { willReadFrequently: true }); return x.getImageData(0, 0, c.width, c.height).data; };
    this.key = px(await img('trims/color_palettes/trim_palette.png'));
    for (const k of Object.keys(TRIM_MATERIALS)) { for (const v of [k, k + '_darker']) { const d = px(await img('trims/color_palettes/' + v + '.png')); if (d) this.pal[v] = d; } }
    for (const sl of ['helmet', 'chestplate', 'leggings', 'boots']) { const c = await img('trims/items/' + sl + '_trim.png'); if (c) this.items[sl] = c; }
  },
  recolor(src, mat) {
    const key = this.key, pal = this.pal[mat]; if (!key || !pal || !src) return null;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      for (let k = 0; k < key.length / 4; k++) if (key[k * 4] === d.data[i] && key[k * 4 + 1] === d.data[i + 1] && key[k * 4 + 2] === d.data[i + 2]) { d.data[i] = pal[k * 4]; d.data[i + 1] = pal[k * 4 + 1]; d.data[i + 2] = pal[k * 4 + 2]; break; }
    }
    x.putImageData(d, 0, 0); return c;
  },
};
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      const T = 'assets/minecraft/textures/';
      for (const k of ['grindstone', 'smithing', 'stonecutter']) { const f = T + 'gui/container/' + k + '.png'; if (files.has(f)) this.gui['c_' + k] = await this.decodePNG(files.get(f)); }
      for (const [k, rel] of [['s_grind_error', 'container/grindstone/error'], ['s_smith_error', 'container/smithing/error'], ['s_sc_recipe', 'container/stonecutter/recipe'], ['s_sc_sel', 'container/stonecutter/recipe_selected'], ['s_sc_hl', 'container/stonecutter/recipe_highlighted'], ['s_sc_scroll', 'container/stonecutter/scroller'], ['s_sc_scroll_off', 'container/stonecutter/scroller_disabled'],
        ['s_slot_smithing_template_armor_trim', 'container/slot/smithing_template_armor_trim'], ['s_slot_smithing_template_netherite_upgrade', 'container/slot/smithing_template_netherite_upgrade'], ['s_slot_helmet', 'container/slot/helmet'], ['s_slot_sword', 'container/slot/sword'], ['s_slot_ingot', 'container/slot/ingot']]) {
        const f = T + 'gui/sprites/' + rel + '.png'; if (files.has(f)) this.gui[k] = await this.decodePNG(files.get(f));
      }
      await TrimTex.load(this, files);
      if (VGUI.urls) for (const k of ['grindstone', 'smithing', 'stonecutter']) delete VGUI.urls[k];
      if (Icons.cache) for (const k of [...Icons.cache.keys()]) if (/\|trim:/.test(k)) Icons.cache.delete(k);
    } catch (e) { console.warn('workstation textures', e); }
    return res;
  };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    if (!s || !s.trim || !ITEMS[s.id] || !ITEMS[s.id].armor) return fs.call(this, s);
    const ck = s.id + '|trim:' + s.trim.pattern + ':' + s.trim.material; let c = this.cache.get(ck); if (c) return c;
    const base = fs.call(this, Object.assign({}, s, { trim: undefined })); const sl = ['helmet', 'chestplate', 'leggings', 'boots'][ITEMS[s.id].armor.slot];
    const own = s.id.split('_')[0] === (s.trim.material === 'gold' ? 'golden' : s.trim.material);
    const ov = TrimTex.recolor(TrimTex.items[sl], s.trim.material + (own && TrimTex.pal[s.trim.material + '_darker'] ? '_darker' : ''));
    c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(base, 0, 0);
    if (ov) x.drawImage(ov, 0, 0, c.width, c.height);
    this.cache.set(ck, c); return c;
  };
})();

// ---------- recipes ----------
const Smithing = {
  isTemplate(s) { return !!s && (s.id === 'netherite_upgrade_smithing_template' || /_armor_trim_smithing_template$/.test(s.id)); },
  result(t, b, a) {
    if (!t || !b || !a) return null;
    if (t.id === 'netherite_upgrade_smithing_template') {
      const m = /^diamond_(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|spear)$/.exec(b.id);
      if (!m || a.id !== 'netherite_ingot' || !ITEMS['netherite_' + m[1]]) return null;
      return Object.assign({}, b, { id: 'netherite_' + m[1], count: 1 });
    }
    const pm = /^(\w+)_armor_trim_smithing_template$/.exec(t.id); if (!pm) return null;
    const it = ITEMS[b.id]; if (!it || !it.armor) return null;
    const mat = trimMaterialOf(a.id); if (!mat) return null;
    if (b.trim && b.trim.pattern === pm[1] && b.trim.material === mat) return null;
    return Object.assign({}, b, { count: 1, trim: { pattern: pm[1], material: mat } });
  },
};
const Grindstone = {
  // GrindstoneMenu.createResult
  result(a, b) {
    if (!a && !b) return null;
    if (a && b) {
      if (a.id !== b.id || !ITEMS[a.id] || !ITEMS[a.id].durability || itemMaxStack(a.id) !== 1) return null;
      const max = ITEMS[a.id].durability; const rem = (max - (a.damage || 0)) + (max - (b.damage || 0)) + Math.floor(max * 5 / 100);
      const out = Object.assign({}, a, { count: 1, damage: Math.max(0, max - rem) }); delete out.name; this.strip(out, [a, b]); return out;
    }
    const s = a || b; if (!this.hasRemovable(s)) return null;
    const out = Object.assign({}, s, { count: 1 }); this.strip(out, [s]);
    if (out.id === 'enchanted_book' && (!out.stored || !Object.keys(out.stored).length)) { const bk = makeStack('book', 1); if (s.name) bk.name = s.name; return bk; }
    return out;
  },
  hasRemovable(s) { const E = Object.assign({}, s.ench || {}, s.stored || {}); return Object.keys(E).some(k => !(ENCHANTS[k] && ENCHANTS[k].curse)); },
  strip(out, srcs) {
    const keep = (m) => { const r = {}; for (const k in m || {}) if (ENCHANTS[k] && ENCHANTS[k].curse) r[k] = m[k]; return r; };
    const curses = {}; for (const s of srcs) Object.assign(curses, keep(s.ench), keep(s.stored));
    if (out.id === 'enchanted_book') { out.stored = curses; delete out.ench; } else { if (Object.keys(curses).length) out.ench = curses; else delete out.ench; }
    let rc = 0; for (let i = 0; i < Object.keys(curses).length; i++) rc = rc * 2 + 1; if (rc) out.repairCost = rc; else delete out.repairCost;
  },
  // getExperienceAmount: the minimum costs of the removed enchantments, half of it plus a random part
  xp(srcs) {
    let n = 0; for (const s of srcs) if (s) for (const [k, l] of Object.entries(Object.assign({}, s.ench || {}, s.stored || {}))) if (ENCHANTS[k] && !ENCHANTS[k].curse) n += encMin(k, l);
    if (!n) return 0; const h = Math.ceil(n / 2); return h + Math.floor(Math.random() * h);
  },
};
// stonecutting recipes, derived from the stone-family crafting recipes (slabs, stairs, walls, polished, bricks, cut, chiseled, pillars)
const STONECUT = {};
function buildStonecut() {
  const isStone = (id) => { const b = BID[id]; if (b === undefined) return false; const d = BLOCKS[b]; return d.tool === 'pickaxe' && !d.jobSite && !d.blockEntity && !d.interact; };
  const direct = {}; // from -> [[to, count]]
  const put = (from, to, n) => { if (from === to) return; (direct[from] = direct[from] || []); const e = direct[from].find(x => x[0] === to); if (e) e[1] = Math.max(e[1], n); else direct[from].push([to, n]); };
  for (const r of RECIPES) {
    if (r.type !== 'shaped' || !r.key) continue;
    const ks = Object.keys(r.key); if (ks.length !== 1) continue; const m = r.key[ks[0]]; if (typeof m !== 'string' || m[0] === '#') continue;
    if (!isStone(m) || !isStone(r.out)) continue;
    const used = r.pattern.join('').split('').filter(ch => ch === ks[0]).length; if (!used) continue;
    let n = Math.max(1, Math.floor(r.n / used));
    if (/^(cut_copper|exposed_cut_copper|weathered_cut_copper|oxidized_cut_copper|waxed_.*cut_copper)$/.test(r.out) && /copper$/.test(m)) n = 4;
    if (/_slab$/.test(m)) { const full = Object.keys(BID).find(k => RECIPES.some(q => q.out === m && q.key && Object.values(q.key)[0] === k)); if (full) put(full, r.out, 1); continue; }
    put(m, r.out, n);
  }
  // follow one-to-one conversions (stone -> stone bricks -> stone brick stairs...)
  const isPart = (id) => /_(slab|stairs|wall)$/.test(id);
  for (const from of Object.keys(direct)) {
    const out = new Map(); const seen = new Set([from]); const q = [[from, 1]];
    while (q.length) {
      const [cur, mul] = q.shift();
      for (const [to, n] of direct[cur] || []) {
        if (seen.has(to)) continue; seen.add(to); out.set(to, Math.max(out.get(to) || 0, n * mul));
        if (!isPart(to) && n === 1 || /cut_copper$/.test(to)) q.push([to, n * mul]);
      }
    }
    STONECUT[from] = [...out.entries()].filter(([to]) => ITEMS[to] || BID[to] !== undefined).sort((a, b) => (ITEM_ORDER.indexOf(a[0]) - ITEM_ORDER.indexOf(b[0])) || a[0].localeCompare(b[0]));
  }
}
buildStonecut();

// ---------- the screens ----------
CONTAINER_SCREENS.push('smithing', 'grindstone', 'stonecutter');
(function () {
  const VG = VGUI.bg;
  VGUI.bg = function (kind, rows) {
    if (!['grindstone', 'smithing', 'stonecutter'].includes(kind)) return VG.call(this, kind, rows);
    const img = Assets.gui['c_' + kind]; if (!img) return null; if (this.urls[kind]) return { url: this.urls[kind], h: 166 };
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 176 * k; c.height = 166 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 176 * k, 166 * k, 0, 0, 176 * k, 166 * k);
    this.urls[kind] = c.toDataURL(); return { url: this.urls[kind], h: 166 };
  };
  const px = (v) => `calc(${v}px * var(--gs))`;
  const spr = (key, W, H) => { const d = el('div'); const u = VGUI.sprite(key); Object.assign(d.style, { width: px(W), height: px(H), backgroundSize: '100% 100%', imageRendering: 'pixelated', pointerEvents: 'none' }); if (u) d.style.backgroundImage = `url(${u})`; return d; };
  const title = (k, fb) => trTx(k, fb);
  const fallback = (ui, name, slots, extra) => { const row = el('div', { class: 'crow' }, ...slots.map(r => ui.slotEl(r)), ...(extra ? [extra] : [])); ui.containerWindow(name, row); };

  UI.scr_smithing = function (d) {
    this.slotEls = []; d.tmp = d.tmp || [null, null, null];
    if (VGUI.enabled('smithing')) {
      const err = spr('s_smith_error', 28, 21); this.wsErr = err;
      this.vanillaWindow('smithing', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 8, y: 48, empty: 's_slot_smithing_template_armor_trim' }, { ref: { c: 'tmp', i: 1 }, x: 26, y: 48, empty: 's_slot_helmet' }, { ref: { c: 'tmp', i: 2 }, x: 44, y: 48, empty: 's_slot_ingot' }, { ref: { c: 'ws' }, x: 98, y: 48, cls: 'result' }],
        title: title('container.upgrade', 'Upgrade Gear'), titleX: 44, titleY: 15, extras: [{ el: err, x: 65, y: 46, w: 28, h: 21 }] });
    } else { this.wsErr = null; fallback(this, 'Upgrade Gear', [{ c: 'tmp', i: 0 }, { c: 'tmp', i: 1 }, { c: 'tmp', i: 2 }, { c: 'ws' }]); }
    this.updateWS();
  };
  UI.scr_grindstone = function (d) {
    this.slotEls = []; d.tmp = d.tmp || [null, null];
    if (VGUI.enabled('grindstone')) {
      const err = spr('s_grind_error', 28, 21); this.wsErr = err;
      this.vanillaWindow('grindstone', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 49, y: 19 }, { ref: { c: 'tmp', i: 1 }, x: 49, y: 40 }, { ref: { c: 'ws' }, x: 129, y: 34, cls: 'result' }],
        title: title('container.grindstone_title', 'Repair & Disenchant'), titleX: 8, extras: [{ el: err, x: 92, y: 31, w: 28, h: 21 }] });
    } else { this.wsErr = null; fallback(this, 'Repair & Disenchant', [{ c: 'tmp', i: 0 }, { c: 'tmp', i: 1 }, { c: 'ws' }]); }
    this.updateWS();
  };
  UI.scr_stonecutter = function (d) {
    this.slotEls = []; d.tmp = d.tmp || [null]; d.sel = d.sel ?? -1; d.scroll = d.scroll || 0;
    const grid = el('div', { class: 'scgrid' }); this.scGrid = grid;
    const scr = el('div'); this.scScroll = scr;
    if (VGUI.enabled('stonecutter')) {
      Object.assign(grid.style, { position: 'absolute' }); Object.assign(scr.style, { backgroundSize: '100% 100%', imageRendering: 'pixelated', cursor: 'pointer' });
      this.vanillaWindow('stonecutter', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 20, y: 33 }, { ref: { c: 'ws' }, x: 143, y: 33, cls: 'result' }],
        title: title('container.stonecutter', 'Stonecutter'), titleX: 8, extras: [{ el: grid, x: 52, y: 14, w: 64, h: 54 }, { el: scr, x: 119, y: 15, w: 12, h: 15 }] });
      // wheel and drag on the scroller
      grid.addEventListener('wheel', (e) => { e.preventDefault(); this.scScrollBy(Math.sign(e.deltaY)); });
      scr.addEventListener('mousedown', (e) => { e.stopPropagation(); const y0 = e.clientY, s0 = d.scroll; const unit = scr.parentElement.getBoundingClientRect().height / 166 * 41; const mv = (ev) => { const rows = this.scRows(); d.scroll = Math.max(0, Math.min(rows, Math.round(s0 + (ev.clientY - y0) / unit * rows))); this.updateWS(); }; const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); });
    } else fallback(this, 'Stonecutter', [{ c: 'tmp', i: 0 }, { c: 'ws' }], grid);
    this.updateWS();
  };
  UI.scRows = function () { const list = this.scList(); return Math.max(0, Math.ceil(list.length / 4) - 3); };
  UI.scScrollBy = function (n) { const d = this.data; d.scroll = Math.max(0, Math.min(this.scRows(), (d.scroll || 0) + n)); this.updateWS(); };
  UI.scList = function () { const s = this.data && this.data.tmp && this.data.tmp[0]; return s ? (STONECUT[s.id] || []) : []; };
  UI.wsResult = function () {
    const d = this.data; if (!d || !d.tmp) return null;
    if (this.screen === 'smithing') return Smithing.result(d.tmp[0], d.tmp[1], d.tmp[2]);
    if (this.screen === 'grindstone') return Grindstone.result(d.tmp[0], d.tmp[1]);
    if (this.screen === 'stonecutter') { const L = this.scList(); const r = L[d.sel]; return r ? makeStack(r[0], r[1]) : null; }
    return null;
  };
  UI.updateWS = function () {
    const d = this.data; if (!d) return;
    if (this.wsErr) {
      let bad = false;
      if (this.screen === 'smithing') bad = !!(d.tmp[0] && d.tmp[1] && d.tmp[2]) && !this.wsResult();
      if (this.screen === 'grindstone') bad = !!(d.tmp[0] || d.tmp[1]) && !this.wsResult();
      this.wsErr.style.display = bad ? '' : 'none';
    }
    if (this.screen === 'stonecutter' && this.scGrid) {
      const L = this.scList(); if (d.sel >= L.length) d.sel = -1; const g = this.scGrid; g.innerHTML = ''; const van = VGUI.enabled('stonecutter');
      const start = (d.scroll || 0) * 4;
      for (let i = start; i < Math.min(L.length, start + 12); i++) {
        const k = i - start; const [id, n] = L[i]; const st = makeStack(id, n);
        const b = el('div', { class: 'scbtn' }); const ic = Icons.forStack(st); const img = el('img', { src: ic.toDataURL ? ic.toDataURL() : '' });
        if (van) {
          Object.assign(b.style, { position: 'absolute', left: px((k % 4) * 16), top: px(Math.floor(k / 4) * 18), width: px(16), height: px(18), backgroundSize: '100% 100%', imageRendering: 'pixelated', cursor: 'pointer' });
          const u = VGUI.sprite(i === d.sel ? 's_sc_sel' : 's_sc_recipe'); if (u) b.style.backgroundImage = `url(${u})`;
          const hl = VGUI.sprite('s_sc_hl'); if (hl && i !== d.sel) { b.addEventListener('mouseenter', () => b.style.backgroundImage = `url(${hl})`); b.addEventListener('mouseleave', () => { const u2 = VGUI.sprite('s_sc_recipe'); if (u2) b.style.backgroundImage = `url(${u2})`; }); }
          Object.assign(img.style, { position: 'absolute', left: '0', top: px(1), width: px(16), height: px(16), imageRendering: 'pixelated', pointerEvents: 'none' });
        } else Object.assign(b.style, { display: 'inline-block', width: '32px', height: '32px', border: i === d.sel ? '2px solid #fff' : '1px solid #555', margin: '1px', cursor: 'pointer' }), Object.assign(img.style, { width: '28px', height: '28px' });
        b.append(img); b.title = itemName(id, st) + (n > 1 ? ' x' + n : '');
        b.addEventListener('mousedown', (e) => { e.stopPropagation(); d.sel = i; this.game().sound.play('ui.stonecutter.select_recipe', null, 1, 1, 'master'); this.updateWS(); this.refresh(); });
        g.append(b);
      }
      if (this.scScroll && van) { const rows = this.scRows(); const u = VGUI.sprite(rows > 0 ? 's_sc_scroll' : 's_sc_scroll_off'); if (u) this.scScroll.style.backgroundImage = `url(${u})`; this.scScroll.style.top = px(15 + (rows > 0 ? Math.round(41 * (d.scroll || 0) / rows) : 0)); }
    }
  };
  const get = UI.get;
  UI.get = function (ref) { if (ref.c === 'ws') return this.wsResult(); return get.call(this, ref); };
  const acc = UI.accepts;
  UI.accepts = function (ref, s) {
    if (ref.c === 'ws') return false;
    if (ref.c === 'tmp' && s) {
      if (this.screen === 'smithing') { if (ref.i === 0) return Smithing.isTemplate(s); if (ref.i === 1) return !!(ITEMS[s.id] && (ITEMS[s.id].armor || /^diamond_/.test(s.id))); if (ref.i === 2) return s.id === 'netherite_ingot' || !!trimMaterialOf(s.id); }
      if (this.screen === 'grindstone') return !!(ITEMS[s.id] && (ITEMS[s.id].durability || s.id === 'enchanted_book'));
      if (this.screen === 'stonecutter') return true;
    }
    return acc.call(this, ref, s);
  };
  const mf = UI.maxFor;
  UI.maxFor = function (ref, s) { if (ref.c === 'tmp' && this.screen === 'grindstone') return 1; return mf.call(this, ref, s); };
  // taking the result
  UI.takeWS = function (shift) {
    const g = this.game(); const p = g.player; const d = this.data; const r = this.wsResult(); if (!r) return;
    const give = () => { if (shift) { const l = p.give(Object.assign({}, r)); if (l) return false; return true; } if (p.cursor) { if (!sameItem(p.cursor, r) || p.cursor.count + r.count > itemMaxStack(r.id)) return false; p.cursor.count += r.count; return true; } p.cursor = Object.assign({}, r); return true; };
    const use = (i) => { const s = d.tmp[i]; if (!s) return; s.count--; if (s.count <= 0) d.tmp[i] = null; };
    if (this.screen === 'smithing') { if (!give()) return; use(0); use(1); use(2); g.sound.play('block.smithing_table.use', null, 1, 1, 'block'); }
    else if (this.screen === 'grindstone') { const xp = Grindstone.xp([d.tmp[0], d.tmp[1]]); if (!give()) return; d.tmp[0] = null; d.tmp[1] = null; if (xp > 0) g.spawnXP(p.dim, p.x, p.y + 0.5, p.z, xp); g.sound.play('block.grindstone.use', null, 1, 1, 'block'); }
    else if (this.screen === 'stonecutter') {
      if (shift) { let k = 0; while (this.wsResult() && k++ < 64) { const rr = this.wsResult(); const l = p.give(Object.assign({}, rr)); if (l) break; use(0); } }
      else { if (!give()) return; use(0); }
      g.sound.play('ui.stonecutter.take_result', null, 1, 1, 'block');
    }
    this.updateWS(); this.refresh();
  };
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) {
    if (ref && ref.c === 'ws') { this.takeWS(e.shiftKey); return; }
    const r = sc.call(this, ref, e);
    if (['smithing', 'grindstone', 'stonecutter'].includes(this.screen)) { if (this.screen === 'stonecutter' && ref.c === 'tmp') { const s = this.data.tmp[0]; if (!s || s.id !== this.data.lastIn) { this.data.lastIn = s && s.id; this.data.sel = -1; this.data.scroll = 0; } } this.updateWS(); }
    return r;
  };
  const qm = UI.quickMove;
  UI.quickMove = function (ref) {
    if (!['smithing', 'grindstone', 'stonecutter'].includes(this.screen)) return qm.call(this, ref);
    const p = this.game().player; const s = this.get(ref); if (!s) return;
    if (ref.c === 'inv') {
      const n = this.data.tmp.length;
      for (let i = 0; i < n && s.count > 0; i++) {
        const r = { c: 'tmp', i }; if (!this.accepts(r, s)) continue; const t = this.get(r); const mx = Math.min(this.maxFor(r, s), itemMaxStack(s.id));
        if (!t) { const k = Math.min(mx, s.count); this.set(r, Object.assign({}, s, { count: k })); s.count -= k; } else if (sameItem(t, s) && t.count < mx) { const k = Math.min(mx - t.count, s.count); t.count += k; s.count -= k; }
      }
      if (s.count <= 0) this.set(ref, null);
    } else { const left = p.give(Object.assign({}, s)); if (left > 0) s.count = left; else this.set(ref, null); }
    if (this.screen === 'stonecutter') { const t = this.data.tmp[0]; if (!t || t.id !== this.data.lastIn) { this.data.lastIn = t && t.id; this.data.sel = -1; this.data.scroll = 0; } }
    this.updateWS(); this.refresh();
  };
  // opening them
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const id = hit.v & ID_MASK;
    if (id === BID.smithing_table) { UI.open('smithing', { tmp: [null, null, null], pos: [hit.x, hit.y, hit.z] }); return true; }
    if (id === BID.grindstone) { UI.open('grindstone', { tmp: [null, null], pos: [hit.x, hit.y, hit.z] }); return true; }
    if (id === BID.stonecutter) { UI.open('stonecutter', { tmp: [null], sel: -1, scroll: 0, pos: [hit.x, hit.y, hit.z] }); return true; }
    return ib.call(this, hit);
  };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    if (['smithing', 'grindstone', 'stonecutter'].includes(UI.screen) && UI.data && UI.data.pos && this.player) {
      const [x, y, z] = UI.data.pos; const want = { smithing: BID.smithing_table, grindstone: BID.grindstone, stonecutter: BID.stonecutter }[UI.screen];
      if ((this.dim.getBlock(x, y, z) & ID_MASK) !== want || Math.hypot(x + 0.5 - this.player.x, y + 0.5 - this.player.y, z + 0.5 - this.player.z) > 8) UI.close();
    }
    return r;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['block.smithing_table.use', 'block.grindstone.use', 'ui.stonecutter.take_result', 'ui.stonecutter.select_recipe', 'item.armor.equip_netherite']) s.add(id); return s; };
})();
