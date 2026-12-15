// ===== Round 2d: enchantments (table, books, anvil) and their gameplay effects =====
// java.util.Random port (48-bit LCG) so the enchanting algorithm runs exactly as written in vanilla
class JavaRandom {
  constructor(seed) { this.setSeed(seed); }
  setSeed(seed) { this.s = (BigInt.asIntN(64, BigInt(seed)) ^ 0x5DEECE66Dn) & ((1n << 48n) - 1n); }
  next(bits) { this.s = (this.s * 0x5DEECE66Dn + 0xBn) & ((1n << 48n) - 1n); return Number(BigInt.asIntN(32, this.s >> BigInt(48 - bits))); }
  nextInt(bound) {
    if (bound === undefined) return this.next(32);
    let r = this.next(31); const m = bound - 1;
    if ((bound & m) === 0) return Number((BigInt(bound) * BigInt(r)) >> 31n);
    for (let u = r; ((u - (r = u % bound) + m) | 0) < 0; u = this.next(31));
    return r;
  }
  nextFloat() { return this.next(24) / 16777216; }
}
// Vanilla enchantment definitions: max level, weight, min/max cost (base, per level above first), item category, exclusivity group, anvil cost
const ENCHANTS = {
  protection: ['Protection', 4, 10, [1, 11], [12, 11], 'armor', 'prot', 1],
  fire_protection: ['Fire Protection', 4, 5, [10, 8], [18, 8], 'armor', 'prot', 2],
  feather_falling: ['Feather Falling', 4, 5, [5, 6], [11, 6], 'boots', null, 2],
  blast_protection: ['Blast Protection', 4, 2, [5, 8], [13, 8], 'armor', 'prot', 4],
  projectile_protection: ['Projectile Protection', 4, 5, [3, 6], [9, 6], 'armor', 'prot', 2],
  respiration: ['Respiration', 3, 2, [10, 10], [40, 10], 'helmet', null, 4],
  aqua_affinity: ['Aqua Affinity', 1, 2, [1, 0], [41, 0], 'helmet', null, 4],
  thorns: ['Thorns', 3, 1, [10, 20], [60, 20], 'chestplate', null, 8, 'armor'],
  sharpness: ['Sharpness', 5, 10, [1, 11], [21, 11], 'sword', 'dmg', 1, 'sword_axe'],
  smite: ['Smite', 5, 5, [5, 8], [25, 8], 'sword', 'dmg', 2, 'sword_axe'],
  bane_of_arthropods: ['Bane of Arthropods', 5, 5, [5, 8], [25, 8], 'sword', 'dmg', 2, 'sword_axe'],
  knockback: ['Knockback', 2, 5, [5, 20], [55, 20], 'sword', null, 2],
  fire_aspect: ['Fire Aspect', 2, 2, [10, 20], [60, 20], 'sword', null, 4],
  looting: ['Looting', 3, 2, [15, 9], [65, 9], 'sword', null, 4],
  efficiency: ['Efficiency', 5, 10, [1, 10], [51, 10], 'mining', null, 1, 'mining_shears'],
  silk_touch: ['Silk Touch', 1, 1, [15, 0], [65, 0], 'mining', 'drops', 8],
  unbreaking: ['Unbreaking', 3, 5, [5, 8], [55, 8], 'durability', null, 2],
  fortune: ['Fortune', 3, 2, [15, 9], [65, 9], 'mining', 'drops', 4],
  power: ['Power', 5, 10, [1, 10], [16, 10], 'bow', null, 1],
  punch: ['Punch', 2, 2, [12, 20], [37, 20], 'bow', null, 4],
  flame: ['Flame', 1, 2, [20, 0], [50, 0], 'bow', null, 4],
  infinity: ['Infinity', 1, 1, [20, 0], [50, 0], 'bow', 'inf', 8],
};
const EN = (id) => ENCHANTS[id];
const encMin = (id, l) => EN(id)[3][0] + EN(id)[3][1] * (l - 1), encMax = (id, l) => EN(id)[4][0] + EN(id)[4][1] * (l - 1);
// enchantability (tools 1.21 ToolMaterial; armor 1.21 ArmorMaterials). Copper values are estimates (not verified).
const ENCH_VALUE = { wooden: 15, stone: 5, copper: 13, iron: 14, golden: 22, diamond: 10, netherite: 15, leather: 15, chainmail: 12, iron_a: 9, golden_a: 25, diamond_a: 10, netherite_a: 15, copper_a: 8 };
function enchantability(id) {
  const it = ITEMS[id]; if (!it) return 0;
  if (id === 'book' || id === 'bow') return 1;
  if (it.tool && it.tool.tier) return ENCH_VALUE[it.tool.tier] || 0;
  if (it.armor) { const mat = id.split('_')[0]; return ENCH_VALUE[mat + '_a'] || ENCH_VALUE[mat] || 0; }
  return 0;
}
function itemFits(cat, id) {
  const it = ITEMS[id]; if (!it) return false; const t = it.tool && it.tool.type; const a = it.armor;
  switch (cat) {
    case 'armor': return !!a; case 'helmet': return !!a && a.slot === 0; case 'chestplate': return !!a && a.slot === 1; case 'boots': return !!a && a.slot === 3;
    case 'sword': return t === 'sword'; case 'sword_axe': return t === 'sword' || t === 'axe';
    case 'mining': return t === 'pickaxe' || t === 'shovel' || t === 'axe' || t === 'hoe'; case 'mining_shears': return itemFits('mining', id) || id === 'shears';
    case 'durability': return !!it.durability; case 'bow': return id === 'bow';
  }
  return false;
}
const canTable = (ench, id) => id === 'book' || itemFits(EN(ench)[5], id);           // primary items (enchanting table)
const canApply = (ench, id) => itemFits(EN(ench)[8] || EN(ench)[5], id) || itemFits(EN(ench)[5], id); // supported items (anvil, /enchant)
const enGroups = (a) => [].concat(EN(a)[6] || []); // an exclusive set, or several (riptide)
const compatible = (a, b) => a !== b && !enGroups(a).some(g => enGroups(b).includes(g));
function enchLevel(stack, id) { return stack && stack.ench && stack.ench[id] || 0; }
function armorEnch(p, id, slotOnly) { let n = 0; for (let i = 0; i < 4; i++) { const a = p.armor[i]; if (a && a.ench && a.ench[id] && (slotOnly === undefined || slotOnly === i)) n += a.ench[id]; } return n; }
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
function enchName(id, l) { return EN(id)[0] + (EN(id)[1] === 1 && l === 1 ? '' : ' ' + (ROMAN[l] || l)); }

// ---- vanilla EnchantmentHelper.getEnchantmentCost / selectEnchantment ----
function enchantCost(r, slot, shelves, id) {
  if (enchantability(id) <= 0) return 0; if (shelves > 15) shelves = 15;
  const j = r.nextInt(8) + 1 + (shelves >> 1) + r.nextInt(shelves + 1);
  if (slot === 0) return Math.max(Math.floor(j / 3), 1);
  return slot === 1 ? Math.floor(j * 2 / 3) + 1 : Math.max(j, shelves * 2);
}
function weightedPick(r, list) { const total = list.reduce((a, e) => a + EN(e[0])[2], 0); if (total <= 0) return null; let k = r.nextInt(total); for (const e of list) { k -= EN(e[0])[2]; if (k < 0) return e; } return null; }
function selectEnchantments(r, id, level) {
  const out = []; const e = enchantability(id); if (e <= 0) return out;
  level += 1 + r.nextInt(Math.floor(e / 4) + 1) + r.nextInt(Math.floor(e / 4) + 1);
  const f = (r.nextFloat() + r.nextFloat() - 1) * 0.15;
  level = Math.max(1, Math.round(level + level * f));
  let avail = [];
  for (const en in ENCHANTS) { if (!canTable(en, id)) continue; for (let l = EN(en)[1]; l >= 1; l--) if (level >= encMin(en, l) && level <= encMax(en, l)) { avail.push([en, l]); break; } }
  if (avail.length) {
    const first = weightedPick(r, avail); if (first) out.push(first);
    while (r.nextInt(50) <= level) {
      if (out.length) { const last = out[out.length - 1][0]; avail = avail.filter(a => compatible(a[0], last)); }
      if (!avail.length) break;
      const nx = weightedPick(r, avail); if (nx) out.push(nx);
      level = Math.floor(level / 2);
    }
  }
  return out;
}
// vanilla EnchantingTableBlock.BOOKSHELF_OFFSETS: 5x5 ring at the table's level and one above, with air in between
function countBookshelves(dim, x, y, z) {
  let n = 0;
  for (let dy = 0; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
    if ((dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK) !== BID.bookshelf) continue;
    const mid = dim.getBlock(x + Math.trunc(dx / 2), y + dy, z + Math.trunc(dz / 2));
    if (!(mid & ID_MASK) || BLOCKS[mid & ID_MASK].replaceable) n++;
  }
  return Math.min(15, n);
}
const Enchanting = {
  options(p, stack, shelves) {
    const opts = [null, null, null];
    if (!stack || enchantability(stack.id) <= 0 || stack.ench && Object.keys(stack.ench).length || stack.count !== 1) return opts;
    const r = new JavaRandom(p.enchSeed || 0);
    const costs = [0, 1, 2].map(j => { const c = enchantCost(r, j, shelves, stack.id); return c < j + 1 ? 0 : c; });
    for (let j = 0; j < 3; j++) {
      if (!costs[j]) continue;
      const list = this.listFor(p, stack.id, j, costs[j]);
      if (list.length) { const clue = list[r.nextInt(list.length)]; opts[j] = { cost: costs[j], clue, list }; }
    }
    return opts;
  },
  listFor(p, id, slot, cost) {
    const r = new JavaRandom((p.enchSeed || 0) + slot); const list = selectEnchantments(r, id, cost);
    if (id === 'book' && list.length > 1) list.splice(r.nextInt(list.length), 1);
    return list;
  },
  apply(p, tmp, slot, shelves) {
    const stack = tmp[0]; const lapis = tmp[1]; const o = this.options(p, stack, shelves)[slot]; if (!o) return false;
    if (!p.creative && (p.xpLevel < o.cost || p.xpLevel < slot + 1 || !lapis || lapis.count < slot + 1)) return false;
    const ench = {}; for (const [e, l] of o.list) ench[e] = l;
    if (stack.id === 'book') tmp[0] = { id: 'enchanted_book', count: 1, stored: ench }; else stack.ench = ench;
    if (!p.creative) { p.xpLevel = Math.max(0, p.xpLevel - (slot + 1)); if (!p.xpLevel) p.xpProgress = 0; lapis.count -= slot + 1; if (lapis.count <= 0) tmp[1] = null; }
    p.enchSeed = (Math.random() * 4294967296) | 0;
    return true;
  },
};

// ---- anvil (vanilla AnvilMenu.createResult) ----
const REPAIR_MATS = { wooden: '#planks', stone: '#stone_tool', copper: 'copper_ingot', iron: 'iron_ingot', golden: 'gold_ingot', diamond: 'diamond', netherite: 'netherite_ingot', leather: 'leather', chainmail: 'iron_ingot' };
function repairMaterial(id) { const it = ITEMS[id]; if (!it || !it.durability) return null; const mat = it.tool ? it.tool.tier : it.armor ? id.split('_')[0] : null; return REPAIR_MATS[mat] || null; }
function matches(spec, id) { return spec && (spec[0] === '#' ? (TAGS[spec.slice(1)] || []).includes(id) : spec === id); }
const Anvil = {
  compute(left, right, name, creative) {
    if (!left) return null;
    const out = JSON.parse(JSON.stringify(left)); const it = ITEMS[left.id];
    let cost = 0, renameCost = 0, materialUsed = 0;
    const prior = (left.repairCost || 0) + (right ? right.repairCost || 0 : 0);
    const lEnch = left.id === 'enchanted_book' ? (out.stored = out.stored || {}) : (out.ench = out.ench || {});
    if (right) {
      const isBook = right.id === 'enchanted_book';
      if (it.durability && matches(repairMaterial(left.id), right.id)) {
        let dmg = left.damage || 0; let l = Math.min(dmg, Math.floor(it.durability / 4)); if (l <= 0) return null;
        let m = 0; for (; l > 0 && m < right.count; m++) { dmg -= l; cost++; l = Math.min(dmg, Math.floor(it.durability / 4)); }
        out.damage = dmg; materialUsed = m;
      } else {
        if (!isBook && (left.id !== right.id || !it.durability)) return null;
        if (it.durability && !isBook) {
          const a = it.durability - (left.damage || 0), b = it.durability - (right.damage || 0); const n = b + Math.floor(it.durability * 12 / 100);
          const nd = Math.max(0, it.durability - (a + n)); if (nd < (out.damage || 0)) { out.damage = nd; cost += 2; }
        }
        const rEnch = (isBook ? right.stored : right.ench) || {};
        let anyOk = false, anyBad = false;
        for (const e in rEnch) {
          if (!ENCHANTS[e]) continue;
          const q = lEnch[e] || 0; let lv = rEnch[e]; lv = q === lv ? lv + 1 : Math.max(lv, q);
          let ok = left.id === 'enchanted_book' || canApply(e, left.id) || creative;
          for (const o in lEnch) if (o !== e && !compatible(e, o)) { ok = false; cost++; }
          if (!ok) { anyBad = true; continue; }
          anyOk = true; lv = Math.min(lv, EN(e)[1]); lEnch[e] = lv;
          let s = EN(e)[7]; if (isBook) s = Math.max(1, Math.floor(s / 2));
          cost += s * lv; if (left.count > 1) cost = 40;
        }
        if (anyBad && !anyOk) return null;
      }
    }
    const cur = left.name || '';
    if (name !== undefined && name !== cur && !(name === '' && !left.name)) { renameCost = 1; cost += 1; if (name === '') delete out.name; else out.name = name.slice(0, 50); }
    let total = prior + cost; if (cost <= 0) return null;
    if (renameCost === cost && renameCost > 0 && total >= 40) total = 39;
    const tooExpensive = total >= 40 && !creative;
    out.repairCost = Math.max(left.repairCost || 0, right ? right.repairCost || 0 : 0) * 2 + 1;
    if (!Object.keys(lEnch).length) { delete out.ench; delete out.stored; }
    return { result: out, cost: total, materialUsed, tooExpensive };
  },
};

// ---- UI screens ----
Object.assign(UI, {
  scr_enchanting(d) {
    const g = this.game(); const p = g.player; this.slotEls = []; d.tmp = d.tmp || [null, null];
    const item = this.slotEl({ c: 'tmp', i: 0 }), lapis = this.slotEl({ c: 'tmp', i: 1 });
    const btns = el('div', { class: 'enchbtns' });
    this.enchEls = { btns };
    const top = el('div', { class: 'enchwrap' }, el('div', { class: 'enchslots' }, item, lapis), btns);
    this.containerWindow('Enchant', top);
    this.updateEnchanting();
  },
  updateEnchanting() {
    const g = this.game(); const p = g.player; const d = this.data; if (!this.enchEls) return;
    const shelves = countBookshelves(g.dim, d.pos[0], d.pos[1], d.pos[2]); d.shelves = shelves;
    const opts = Enchanting.options(p, d.tmp[0], shelves); const btns = this.enchEls.btns; btns.innerHTML = '';
    opts.forEach((o, j) => {
      const afford = o && (p.creative || (p.xpLevel >= o.cost && d.tmp[1] && d.tmp[1].count >= j + 1));
      const label = o ? `${enchName(o.clue[0], o.clue[1])} . . . ?` : '';
      const b = el('button', { class: 'enchopt' + (afford ? '' : ' off') }, el('span', { class: 'enchlbl' }, label), el('span', { class: 'enchcost' }, o ? String(o.cost) : ''));
      b.title = o ? `${j + 1} lapis lazuli, ${j + 1} enchantment level${j ? 's' : ''}; requires level ${o.cost}` : '';
      b.addEventListener('click', () => { if (!afford) return; if (Enchanting.apply(p, d.tmp, j, shelves)) { { const q = d.pos || [p.x, p.y, p.z]; g.sound.at('block.enchantment_table.use', q[0], q[1], q[2], 1, Math.random() * 0.1 + 0.9); } this.refresh(); this.updateEnchanting(); } });
      btns.append(b);
    });
  },
  scr_anvil(d) {
    const g = this.game(); this.slotEls = []; d.tmp = d.tmp || [null, null];
    const nameIn = el('input', { class: 'mcinput anvname', maxlength: 50, placeholder: '' });
    nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') this.close(); });
    nameIn.addEventListener('input', () => { d.name = nameIn.value; this.updateAnvil(); });
    const costEl = el('div', { class: 'anvcost' });
    this.anvilEls = { nameIn, costEl };
    const top = el('div', { class: 'anvwrap' }, nameIn, el('div', { class: 'crow' }, this.slotEl({ c: 'tmp', i: 0 }), el('div', { class: 'arrow' }, '+'), this.slotEl({ c: 'tmp', i: 1 }), el('div', { class: 'arrow' }, '➜'), this.slotEl({ c: 'anvil' }, 'result')), costEl);
    this.containerWindow(d.title || 'Repair & Name', top);
    this.updateAnvil();
  },
  updateAnvil() {
    const g = this.game(); const p = g.player; const d = this.data; if (!this.anvilEls) return;
    if (d.tmp[0] && d.lastLeft !== d.tmp[0]) { d.lastLeft = d.tmp[0]; d.name = d.tmp[0].name || ''; this.anvilEls.nameIn.value = d.name; }
    if (!d.tmp[0]) { d.lastLeft = null; this.anvilEls.nameIn.value = ''; d.name = undefined; }
    d.res = Anvil.compute(d.tmp[0], d.tmp[1], d.name, p.creative);
    const c = this.anvilEls.costEl;
    if (!d.res) c.textContent = ''; else if (d.res.tooExpensive) { c.textContent = 'Too Expensive!'; c.className = 'anvcost bad'; }
    else { c.textContent = 'Enchantment Cost: ' + d.res.cost; c.className = 'anvcost' + (p.creative || p.xpLevel >= d.res.cost ? '' : ' bad'); }
    this.refresh();
  },
  takeAnvil() {
    const g = this.game(); const p = g.player; const d = this.data; const r = d.res;
    if (!r || r.tooExpensive || (!p.creative && p.xpLevel < r.cost) || p.cursor) return;
    p.cursor = r.result;
    if (!p.creative) { p.xpLevel -= r.cost; if (!p.xpLevel) p.xpProgress = 0; }
    d.tmp[0] = null;
    if (r.materialUsed) { d.tmp[1].count -= r.materialUsed; if (d.tmp[1].count <= 0) d.tmp[1] = null; } else d.tmp[1] = null;
    d.name = undefined; d.res = null;
    // 12% chance to damage the anvil (vanilla)
    const [x, y, z] = d.pos; const v = g.dim.getBlock(x, y, z);
    let destroyed = false;
    if (!p.creative && BLOCKS[v & ID_MASK].anvil && Math.random() < 0.12) {
      const next = { anvil: 'chipped_anvil', chipped_anvil: 'damaged_anvil', damaged_anvil: null }[BLOCKS[v & ID_MASK].name];
      if (next) g.dim.setBlock(x, y, z, mkb(BID[next], v >>> META_SHIFT)); else { g.dim.setBlock(x, y, z, 0); g.sound.at('block.anvil.destroy', x, y, z, 1, Math.random() * 0.1 + 0.9); destroyed = true; }
    }
    if (!destroyed) g.sound.at('block.anvil.use', x, y, z, 1, Math.random() * 0.1 + 0.9); // levelEvent 1030 (1029 when it breaks)
    this.updateAnvil();
  },
});
