// ===== Villages, part 3: trading =====
// Trade pools from VillagerTrades (Java 1.21, without the experimental trade rebalance). Each level adds two offers picked
// at random from its pool (all of them when the pool has two or fewer). Offers whose items this game does not have yet are
// left out of the pools. Prices follow MerchantOffer.getCostA: base + max(0, floor(base * demand * multiplier)) + the
// reputation adjustment (-floor(reputation * multiplier)), at least 1. Restocking (WorkAtPoi) updates demand and resets uses.
// Villager XP levels: 10, 70, 150, 250. Every trade gives the player 3-6 XP (+5 when the villager levels up).
const B16 = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
// spec kinds: buy (items -> 1 emerald), sell (emeralds -> items), swap (items + emeralds -> items), ench (enchanted item),
// book (enchanted book for emeralds + a book)
const buy = (id, n, max, xp) => ({ k: 'buy', id, n, max, xp, mult: 0.05 });
const sell = (id, price, n, max, xp, mult = 0.05) => ({ k: 'sell', id, price, n, max, xp, mult });
const swap = (id, n, price, out, outN, max, xp) => ({ k: 'swap', id, n, price, out, outN, max, xp, mult: 0.05 });
const sellb = (id, price, bid, max, xp, mult = 0.2) => ({ k: 'sellb', id, price, bid, max, xp, mult }); // emeralds + an item (explorer maps)
const stew = (effect, dur) => ({ k: 'stew', effect, dur, max: 12, xp: 15, mult: 0.05 }); // SuspiciousStewForEmerald
const ench = (id, base, max, xp, mult = 0.2) => ({ k: 'ench', id, base, max, xp, mult });
const book = (xp) => ({ k: 'book', max: 12, xp, mult: 0.2 });
const TRADES = {
  farmer: [[buy('wheat', 20, 16, 2), buy('potato', 26, 16, 2), buy('carrot', 22, 16, 2), buy('beetroot', 15, 16, 2), sell('bread', 1, 6, 16, 1)],
    [buy('pumpkin', 6, 12, 10), sell('pumpkin_pie', 1, 4, 12, 5), sell('apple', 1, 4, 16, 5)],
    [sell('cookie', 3, 18, 12, 10), buy('melon', 4, 12, 20)],
    [sell('cake', 1, 1, 12, 15), stew('night_vision', 100), stew('jump_boost', 160), stew('weakness', 140), stew('blindness', 120), stew('poison', 280), stew('saturation', 7)],
    [sell('golden_carrot', 3, 3, 12, 30), sell('glistering_melon_slice', 4, 3, 12, 30)]],
  fisherman: [[buy('string', 20, 16, 2), buy('coal', 10, 16, 2), swap('cod', 6, 1, 'cooked_cod', 6, 16, 1), sell('cod_bucket', 3, 1, 16, 1)],
    [buy('cod', 15, 16, 10), swap('salmon', 6, 1, 'cooked_salmon', 6, 16, 5), sell('campfire', 2, 1, 12, 5)],
    [buy('salmon', 13, 16, 20), ench('fishing_rod', 3, 3, 10)],
    [buy('tropical_fish', 6, 12, 30)],
    [buy('pufferfish', 4, 12, 30), { k: 'boat', max: 12, xp: 30, mult: 0.05 }]],
  shepherd: [[buy('white_wool', 18, 16, 2), buy('brown_wool', 18, 16, 2), buy('black_wool', 18, 16, 2), buy('gray_wool', 18, 16, 2), sell('shears', 2, 1, 12, 1)],
    [...['black', 'gray', 'lime', 'light_blue', 'white'].map(c => buy(c + '_dye', 12, 16, 10)), ...B16.map(c => sell(c + '_wool', 1, 1, 16, 5)), ...B16.map(c => sell(c + '_carpet', 1, 4, 16, 5))],
    [...['red', 'light_gray', 'pink', 'yellow', 'orange'].map(c => buy(c + '_dye', 12, 16, 20)), ...B16.map(c => sell(c + '_bed', 3, 1, 12, 10))],
    [...['brown', 'purple', 'blue', 'green', 'magenta', 'cyan'].map(c => buy(c + '_dye', 12, 16, 30)), ...B16.map(c => sell(c + '_banner', 3, 1, 12, 15))],
    [sell('painting', 2, 3, 12, 30)]],
  fletcher: [[buy('stick', 32, 16, 2), sell('arrow', 1, 16, 12, 1), swap('gravel', 10, 1, 'flint', 10, 12, 1)],
    [buy('flint', 26, 12, 10), sell('bow', 2, 1, 12, 5)],
    [buy('string', 14, 16, 20), sell('crossbow', 3, 1, 12, 10)],
    [buy('feather', 24, 16, 30), ench('bow', 2, 3, 15, 0.05)],
    [buy('tripwire_hook', 8, 12, 30), ench('crossbow', 3, 3, 15, 0.05), swap('arrow', 5, 2, 'tipped_arrow', 5, 12, 30)]],
  librarian: [[buy('paper', 24, 16, 2), book(1), sell('bookshelf', 9, 1, 12, 1)],
    [buy('book', 4, 12, 10), book(5), sell('lantern', 1, 1, 12, 5)],
    [buy('ink_sac', 5, 12, 20), book(10), sell('glass', 1, 4, 12, 10)],
    [buy('writable_book', 2, 12, 30), book(15), sell('clock', 5, 1, 12, 15), sell('compass', 4, 1, 12, 15)],
    [sell('name_tag', 20, 1, 12, 30)]],
  cartographer: [[buy('paper', 24, 16, 2), sell('map', 7, 1, 12, 1)],
    [buy('glass_pane', 11, 16, 10), sellb('ocean_explorer_map', 13, 'compass', 12, 5)],
    [buy('compass', 1, 12, 20), sellb('woodland_explorer_map', 14, 'compass', 12, 10), sellb('trial_explorer_map', 12, 'compass', 12, 10)],
    [sell('item_frame', 7, 1, 12, 15), ...B16.map(c => sell(c + '_banner', 3, 1, 12, 15))],
    [sell('globe_banner_pattern', 8, 1, 12, 30)]],
  cleric: [[buy('rotten_flesh', 32, 16, 2), sell('redstone', 1, 2, 12, 1)],
    [buy('gold_ingot', 3, 12, 10), sell('lapis_lazuli', 1, 1, 12, 5)],
    [buy('rabbit_foot', 2, 12, 20), sell('glowstone', 4, 1, 12, 10)],
    [buy('turtle_scute', 4, 12, 30), buy('glass_bottle', 9, 12, 30), sell('ender_pearl', 5, 1, 12, 15)],
    [buy('nether_wart', 22, 12, 30), sell('experience_bottle', 3, 1, 12, 30)]],
  armorer: [[buy('coal', 15, 16, 2), sell('iron_leggings', 7, 1, 12, 1, 0.2), sell('iron_boots', 4, 1, 12, 1, 0.2), sell('iron_helmet', 5, 1, 12, 1, 0.2), sell('iron_chestplate', 9, 1, 12, 1, 0.2)],
    [buy('iron_ingot', 4, 12, 10), sell('bell', 36, 1, 12, 5, 0.2), sell('chainmail_boots', 1, 1, 12, 5, 0.2), sell('chainmail_leggings', 3, 1, 12, 5, 0.2)],
    [buy('lava_bucket', 1, 12, 20), buy('diamond', 1, 12, 20), sell('chainmail_helmet', 1, 1, 12, 10, 0.2), sell('chainmail_chestplate', 4, 1, 12, 10, 0.2), sell('shield', 5, 1, 12, 10, 0.2)],
    [ench('diamond_leggings', 14, 3, 15), ench('diamond_boots', 8, 3, 15)],
    [ench('diamond_helmet', 8, 3, 30), ench('diamond_chestplate', 16, 3, 30)]],
  weaponsmith: [[buy('coal', 15, 16, 2), sell('iron_axe', 3, 1, 12, 1, 0.2), ench('iron_sword', 2, 3, 1, 0.05)],
    [buy('iron_ingot', 4, 12, 10), sell('bell', 36, 1, 12, 5, 0.2)],
    [buy('flint', 24, 12, 20)],
    [buy('diamond', 1, 12, 30), ench('diamond_axe', 12, 3, 15)],
    [ench('diamond_sword', 8, 3, 30)]],
  toolsmith: [[buy('coal', 15, 16, 2), sell('stone_axe', 1, 1, 12, 1, 0.2), sell('stone_shovel', 1, 1, 12, 1, 0.2), sell('stone_pickaxe', 1, 1, 12, 1, 0.2), sell('stone_hoe', 1, 1, 12, 1, 0.2)],
    [buy('iron_ingot', 4, 12, 10), sell('bell', 36, 1, 12, 5, 0.2)],
    [buy('flint', 30, 12, 20), ench('iron_axe', 1, 3, 10), ench('iron_shovel', 2, 3, 10), ench('iron_pickaxe', 3, 3, 10), sell('diamond_hoe', 4, 1, 3, 10, 0.2)],
    [buy('diamond', 1, 12, 30), ench('diamond_axe', 12, 3, 15), ench('diamond_shovel', 5, 3, 15)],
    [ench('diamond_pickaxe', 13, 3, 30)]],
  butcher: [[buy('chicken', 14, 16, 2), buy('porkchop', 7, 16, 2), buy('rabbit', 4, 16, 2), sell('rabbit_stew', 1, 1, 12, 1)],
    [buy('coal', 15, 16, 2), sell('cooked_porkchop', 1, 5, 16, 5), sell('cooked_chicken', 1, 8, 16, 5)],
    [buy('mutton', 7, 16, 20), buy('beef', 10, 16, 20)],
    [buy('dried_kelp_block', 10, 12, 30)],
    [buy('sweet_berries', 10, 12, 30)]],
  leatherworker: [[buy('leather', 6, 16, 2), sell('leather_leggings', 3, 1, 12, 1, 0.2), sell('leather_chestplate', 7, 1, 12, 1, 0.2)],
    [buy('flint', 26, 12, 10), sell('leather_helmet', 5, 1, 12, 5, 0.2), sell('leather_boots', 4, 1, 12, 5, 0.2)],
    [buy('rabbit_hide', 9, 12, 20), sell('leather_chestplate', 7, 1, 12, 5, 0.2)],
    [buy('turtle_scute', 4, 12, 30), sell('leather_horse_armor', 6, 1, 12, 15, 0.2)],
    [sell('saddle', 6, 1, 12, 30, 0.2), sell('leather_helmet', 5, 1, 12, 30, 0.2)]],
  mason: [[buy('clay_ball', 10, 16, 2), sell('brick', 1, 10, 16, 1)],
    [buy('stone', 20, 16, 10), sell('chiseled_stone_bricks', 1, 4, 16, 5)],
    [buy('granite', 16, 16, 20), buy('andesite', 16, 16, 20), buy('diorite', 16, 16, 20), sell('polished_andesite', 1, 4, 16, 10), sell('polished_diorite', 1, 4, 16, 10), sell('polished_granite', 1, 4, 16, 10), sell('dripstone_block', 1, 4, 16, 10)],
    [buy('quartz', 12, 12, 30), ...B16.map(c => sell(c + '_terracotta', 1, 1, 12, 15)), ...B16.map(c => sell(c + '_glazed_terracotta', 1, 1, 12, 15))],
    [sell('quartz_pillar', 1, 1, 12, 30), sell('quartz_block', 1, 1, 12, 30)]],
};
const LEVEL_KEYS = ['', 'novice', 'apprentice', 'journeyman', 'expert', 'master'];
const Trading = {
  usable(spec, m) {
    switch (spec.k) {
      case 'buy': case 'sell': case 'ench': return !!ITEMS[spec.id];
      case 'swap': return !!ITEMS[spec.id] && !!ITEMS[spec.out];
      case 'sellb': return !!ITEMS[spec.id] && !!ITEMS[spec.bid];
      case 'stew': return !!ITEMS.suspicious_stew;
      case 'book': return !!ITEMS.enchanted_book && !!ITEMS.book;
      case 'boat': return !!ITEMS.oak_boat;
    }
    return false;
  },
  make(spec, m) {
    const o = { uses: 0, max: spec.max, xp: spec.xp, mult: spec.mult, demand: 0, special: 0 };
    const S = (id, n) => makeStack(id, n);
    switch (spec.k) {
      case 'buy': o.a = S(spec.id, spec.n); o.out = S('emerald', 1); break;
      case 'sell': o.a = S('emerald', spec.price); o.out = S(spec.id, spec.n); break;
      case 'swap': o.a = S('emerald', spec.price); o.b = S(spec.id, spec.n); o.out = S(spec.out, spec.outN); break; // ItemsAndEmeraldsToItems: emeralds first
      case 'sellb': o.a = S('emerald', spec.price); o.b = S(spec.bid, 1); o.out = S(spec.id, 1); break;
      case 'stew': o.a = S('emerald', 1); o.out = Object.assign(S('suspicious_stew', 1), { stew: { id: spec.effect, dur: spec.dur } }); break;
      case 'ench': { // EnchantedItemForEmeralds: enchantment level 5-19, price base + level (max 64)
        const lvl = 5 + Math.floor(Math.random() * 15); const st = S(spec.id, 1);
        const list = selectEnchantments(new JavaRandom((Math.random() * 4294967296) | 0), spec.id, lvl); if (list.length) { st.ench = {}; for (const [e, l] of list) st.ench[e] = l; }
        o.a = S('emerald', Math.min(spec.base + lvl, 64)); o.out = st; break;
      }
      case 'book': { // EnchantBookForEmeralds: random enchantment and level, 2 + random(5 + level*10) + 3*level emeralds (max 64), plus a book
        const ids = Object.keys(ENCHANTS); const e = ids[Math.floor(Math.random() * ids.length)]; const l = 1 + Math.floor(Math.random() * ENCHANTS[e][1]);
        o.a = S('emerald', Math.min(64, 2 + Math.floor(Math.random() * (5 + l * 10)) + 3 * l)); o.b = S('book', 1); o.out = { id: 'enchanted_book', count: 1, stored: { [e]: l } }; break;
      }
      case 'boat': { // EmeraldsForVillagerTypeItem: the boat of the villager's biome
        const w = { plains: 'oak', taiga: 'spruce', snow: 'spruce', desert: 'jungle', jungle: 'jungle', savanna: 'acacia', swamp: 'dark_oak' }[m.vtype] || 'oak';
        o.a = S(w + '_boat', 1); o.out = S('emerald', 1); break;
      }
    }
    return o;
  },
  addLevelOffers(m, level) {
    m.tv = 2;
    const pools = TRADES[m.prof]; if (!pools) return;
    const pool = (pools[level - 1] || []).filter(s => this.usable(s, m)); const pick = pool.slice();
    const n = Math.min(2, pick.length);
    for (let i = 0; i < n; i++) { const j = Math.floor(Math.random() * pick.length); const spec = pick.splice(j, 1)[0]; m.offers.push(this.make(spec, m)); }
  },
  // which pool entry an offer came from (for topping up villagers made before an item existed)
  sameSpec(s, o) {
    switch (s.k) {
      case 'buy': return o.a.id === s.id && o.out.id === 'emerald';
      case 'sell': case 'ench': case 'sellb': return o.out.id === s.id;
      case 'swap': return o.out.id === s.out;
      case 'book': return o.out.id === 'enchanted_book';
      case 'stew': return o.out.id === 'suspicious_stew' && o.out.stew && o.out.stew.id === s.effect;
      case 'boat': return /_boat$/.test(o.a.id);
    }
    return false;
  },
  // villagers that levelled up while their pools were missing items get the offers they should have had (once)
  topUp(m) {
    if ((m.tv || 0) >= 2) return; m.tv = 2; const pools = TRADES[m.prof]; if (!pools || !m.offers) return;
    for (let l = 1; l <= (m.level || 1); l++) {
      const pool = (pools[l - 1] || []).filter(sp => this.usable(sp, m));
      const have = pool.filter(sp => m.offers.some(o => this.sameSpec(sp, o))).length;
      const rest = pool.filter(sp => !m.offers.some(o => this.sameSpec(sp, o)));
      for (let need = Math.min(2, pool.length) - have; need > 0 && rest.length; need--) m.offers.push(this.make(rest.splice(Math.floor(Math.random() * rest.length), 1)[0], m));
    }
  },
  price(o) { const base = o.a.count; const j = Math.max(0, Math.floor(base * o.demand * o.mult)); return clamp(base + j + (o.special || 0), 1, itemMaxStack(o.a.id)); },
  outOfStock(o) { return o.uses >= o.max; },
  matches(req, s) { return !!s && s.id === req.id && !s.ench && !s.stored; },
  satisfied(o, a, b) { return this.matches(o.a, a) && a.count >= this.price(o) && (o.b ? this.matches(o.b, b) && b.count >= o.b.count : !b); },
  // MerchantContainer.updateSellItem: the selected offer if the payment fits it, else the first offer it fits
  offerFor(m, tmp, sel) {
    let a = tmp[0], b = tmp[1]; if (!a) { a = b; b = null; }
    if (!a) return -1;
    const o = m.offers[sel]; if (o && !this.outOfStock(o) && this.satisfied(o, a, b)) return sel;
    for (let i = 0; i < m.offers.length; i++) { const q = m.offers[i]; if (!this.outOfStock(q) && this.satisfied(q, a, b)) return i; }
    return -1;
  },
  applySpecial(m, pl) { const rep = Villager.reputation(m, pl); for (const o of m.offers) o.special = rep ? -Math.floor(rep * o.mult) : 0; },
  clearSpecial(m) { for (const o of m.offers) o.special = 0; },
  restock(m) {
    for (const o of m.offers) { o.demand = o.demand + o.uses - (o.max - o.uses); o.uses = 0; }
    m.restocks++; m.lastRestock = m.game.world.tickCount;
    m.game.particles.colored(m.dim, m.x, m.y + m.h + 0.2, m.z, 0x40e060, 4, 0.5, 0.02, 15, -0.01);
  },
  // the villager's side of a completed trade (Villager.rewardTradeXp / notifyTrade)
  traded(m, i, pl) {
    const o = m.offers[i]; if (!o) return; const g = m.game;
    o.uses++; m.vxp += o.xp;
    let orb = 3 + Math.floor(Math.random() * 4);
    if (m.level < 5 && m.vxp >= Villager.levelXp[m.level + 1]) { m.level++; this.addLevelOffers(m, m.level); orb += 5; g.particles.colored(m.dim, m.x, m.y + m.h * 0.7, m.z, 0x40e060, 12, 0.8, 0.04, 25, -0.01); }
    if (pl) { const k = Villagers.playerKey(pl); const go = m.gossip[k] || (m.gossip[k] = {}); go.tr = Math.min(25, (go.tr || 0) + 2); }
    g.spawnXP(m.dim, m.x, m.y + 0.5, m.z, orb);
    g.sound.play('entity.villager.yes', [m.x, m.y + 1.5, m.z], 1, SFX.voicePitch(false), 'neutral');
  },
};

// ---------- opening the screen ----------
(function () {
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (!(e.isMob && e.mobType === 'villager') || e.dead) return ie.call(this, e, stack);
    if (stack && stack.id === 'villager_spawn_egg') return false;
    const p = this.player;
    if (e.sleep || e.growAge < 0 || !villagerHasWork(e) || !e.offers || !e.offers.length) {
      // shake head (Villager.setUnhappy)
      e.unhappy = 40; this.sound.play('entity.villager.no', [e.x, e.y + 1.5, e.z], 1, SFX.voicePitch(e.growAge < 0), 'neutral');
      return true;
    }
    if (this.isReplaying || (typeof NetHost !== 'undefined' && NetHost.replaying)) { e.trading = p; e.tradeUntil = this.world.tickCount + 1200; return true; }
    e.trading = p; e.tradeUntil = this.world.tickCount + 1200; e.path = null;
    Trading.applySpecial(e, p);
    UI.open('merchant', { m: e, tmp: [null, null], sel: 0, scroll: 0 });
    this.sound.play('entity.villager.trade', [e.x, e.y + 1.5, e.z], 1, SFX.voicePitch(false), 'neutral');
    return true;
  };
  // multiplayer: a joined player trades with the proxy and tells the host, which updates the real villager
  if (typeof NetHost !== 'undefined') {
    const om = NetHost.onMessage;
    NetHost.onMessage = function (c, h, bin) {
      if (h && h.t === 'vtrade') { const g = Game.instance; const e = g && g.entities.find(x => x.eid === h.e && !x.removed && x.mobType === 'villager'); if (e && c.proxy) Trading.traded(e, h.o | 0, c.proxy); return; }
      if (h && h.t === 'vtradeOpen') { const g = Game.instance; const e = g && g.entities.find(x => x.eid === h.e && !x.removed && x.mobType === 'villager'); if (e && c.proxy) { e.trading = c.proxy; e.tradeUntil = g.world.tickCount + (h.close ? 0 : 1200); } return; }
      return om.call(this, c, h, bin);
    };
  }
})();

// ---------- the merchant screen (MerchantScreen: 276 x 166, trade list on the left) ----------
CONTAINER_SCREENS.push('merchant');
(function () {
  const W = 276, H = 166;
  const px = (v) => `calc(${v}px * var(--gs))`;
  const bgURL = () => {
    if (VGUI.urls.villager) return VGUI.urls.villager;
    const img = Assets.gui.c_villager; const c = document.createElement('canvas'); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (img) { const k = img.width / 512; c.width = W * k; c.height = H * k; x.drawImage(img, 0, 0, W * k, H * k, 0, 0, W * k, H * k); }
    else { // placeholder in the vanilla colours and positions
      c.width = W; c.height = H; x.fillStyle = '#c6c6c6'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, 2); x.fillRect(0, 0, 2, H); x.fillStyle = '#555555'; x.fillRect(W - 2, 0, 2, H); x.fillRect(0, H - 2, W, 2);
      const slot = (sx, sy, big) => { const s = big ? 26 : 18; const o = big ? 5 : 1; x.fillStyle = '#373737'; x.fillRect(sx - o, sy - o, s, 1); x.fillRect(sx - o, sy - o, 1, s); x.fillStyle = '#ffffff'; x.fillRect(sx - o, sy - o + s - 1, s, 1); x.fillRect(sx - o + s - 1, sy - o, 1, s); x.fillStyle = '#8b8b8b'; x.fillRect(sx - o + 1, sy - o + 1, s - 2, s - 2); };
      slot(136, 37); slot(162, 37); slot(220, 37, true);
      for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 9; c2++) slot(108 + c2 * 18, 84 + r * 18); for (let c2 = 0; c2 < 9; c2++) slot(108 + c2 * 18, 142);
      x.fillStyle = '#8b8b8b'; x.fillRect(4, 17, 90, 142); x.fillStyle = '#555555'; x.fillRect(94, 18, 6, 139);
      x.fillStyle = '#8b8b8b'; x.beginPath(); x.moveTo(186, 40); x.lineTo(200, 40); x.lineTo(200, 36); x.lineTo(208, 44); x.lineTo(200, 52); x.lineTo(200, 48); x.lineTo(186, 48); x.fill();
    }
    return (VGUI.urls.villager = c.toDataURL());
  };
  const icon = (s, size) => { const R = iconRes(); const cv = el('canvas', { width: R, height: R, class: 'vtitem' }); if (s && ITEMS[s.id]) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(Icons.forStack ? Icons.forStack(s) : Icons.get(s.id), 0, 0, R, R); } return cv; };
  Object.assign(UI, {
    scr_merchant(d) {
      const g = this.game(); const m = d.m; this.slotEls = []; d.tmp = d.tmp || [null, null];
      const win = el('div', { class: 'vwin vmerchant', style: `width:${px(W)};height:${px(H)};background-image:url(${bgURL()})` });
      const at = (node, x, y, w, h) => { node.style.position = 'absolute'; node.style.left = px(x); node.style.top = px(y); if (w !== undefined) node.style.width = px(w); if (h !== undefined) node.style.height = px(h); win.append(node); return node; };
      const tr = (k, fb) => { const v = Tr(k); return v === k ? fb : v; };
      const prof = tr('entity.minecraft.villager.' + m.prof, titleCase(m.prof));
      const title = m.level >= 1 && m.level <= 5 ? prof + ' - ' + tr('merchant.level.' + m.level, titleCase(LEVEL_KEYS[m.level])) : prof;
      const tl = at(el('div', { class: 'vlabel vmtitle' }, title), 98, 6, 178); tl.style.textAlign = 'center'; d.titleFor = (lv) => lv >= 1 && lv <= 5 ? prof + ' - ' + tr('merchant.level.' + lv, titleCase(LEVEL_KEYS[lv])) : prof;
      const tl2 = at(el('div', { class: 'vlabel' }, tr('merchant.trades', 'Trades')), 5, 6, 96); tl2.style.textAlign = 'center';
      at(el('div', { class: 'vlabel' }, tr('container.inventory', 'Inventory')), 107, 72);
      // payment and result slots, player inventory
      at(this.slotEl({ c: 'tmp', i: 0 }, 'vslot'), 135, 36, 18, 18); at(this.slotEl({ c: 'tmp', i: 1 }, 'vslot'), 161, 36, 18, 18); at(this.slotEl({ c: 'trade' }, 'vslot result'), 219, 36, 18, 18);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) at(this.slotEl({ c: 'inv', i: 9 + r * 9 + c }, 'vslot'), 108 + c * 18 - 1, 84 + r * 18 - 1, 18, 18);
      for (let c = 0; c < 9; c++) at(this.slotEl({ c: 'inv', i: c }, 'vslot'), 108 + c * 18 - 1, 142 - 1, 18, 18);
      // experience bar
      const xpb = at(el('div', { class: 'vxpbar' }), 136, 16, 102, 5); const xpc = el('div', { class: 'vxpcur' }); xpb.append(xpc);
      const sp = (k) => VGUI.sprite(k);
      if (sp('v_experience_bar_background')) xpb.style.backgroundImage = `url(${sp('v_experience_bar_background')})`;
      if (sp('v_experience_bar_current')) xpc.style.backgroundImage = `url(${sp('v_experience_bar_current')})`;
      const oos = at(el('div', { class: 'voos' }), 182, 35, 28, 21); if (sp('v_out_of_stock')) oos.style.backgroundImage = `url(${sp('v_out_of_stock')})`; else oos.textContent = '✕';
      const list = at(el('div', { class: 'vtrades' }), 5, 18, 88, 140);
      const scroller = at(el('div', { class: 'vscroller' }), 94, 18, 6, 27); if (sp('v_scroller')) scroller.style.backgroundImage = `url(${sp('v_scroller')})`;
      this.merchEls = { list, xpb, xpc, oos, scroller, win };
      win.addEventListener('wheel', (e) => { e.preventDefault(); const n = m.offers.length; if (n <= 7) return; d.scroll = clamp((d.scroll || 0) + Math.sign(e.deltaY), 0, n - 7); this.updateMerchant(); }, { passive: false });
      const wrap = this.render(el('div', { class: 'cwrap' }, win), { dark: true, cls: 'inv' });
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap || e.target.classList.contains('cwrap')) this.dropCursor(e.button === 2); });
      wrap.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('mouseup', this._mu || (this._mu = (e) => this.endDrag(e)));
      if (Net.isClient && m.netId !== undefined) NetClient.send({ t: 'vtradeOpen', e: m.netId });
      this.updateMerchant(); this.refresh();
    },
    updateMerchant() {
      const d = this.data; const m = d.m; const E = this.merchEls; if (!E) return;
      const sp = (k) => VGUI.sprite(k);
      E.list.innerHTML = '';
      const n = m.offers.length; const s0 = n > 7 ? clamp(d.scroll || 0, 0, n - 7) : 0;
      for (let i = s0; i < Math.min(n, s0 + 7); i++) {
        const o = m.offers[i]; const out = Trading.outOfStock(o);
        const b = el('button', { class: 'vtrade' + (i === d.sel ? ' sel' : '') + (out ? ' oos' : '') });
        b.style.top = px((i - s0) * 20);
        const price = Trading.price(o);
        const cost = makeStack(o.a.id, price);
        const addItem = (s, x, ref, strike) => {
          const box = el('div', { class: 'vtslot' }, icon(s)); box.style.left = px(x); box.style.top = px(1);
          if (s.count > 1 || strike) box.append(el('span', { class: 'cnt' }, String(s.count)));
          if (strike && sp('v_discount_strikethrough')) { const st = el('div', { class: 'vstrike' }); st.style.backgroundImage = `url(${sp('v_discount_strikethrough')})`; box.append(st); }
          box.addEventListener('mouseenter', () => { this.hover = ref; }); box.addEventListener('mouseleave', () => { if (this.hover === ref) this.hover = null; });
          b.append(box);
        };
        if (price !== o.a.count) { addItem(makeStack(o.a.id, o.a.count), 2, { c: 'offer', i, k: 'base' }, true); addItem(cost, 14, { c: 'offer', i, k: 'a' }); }
        else addItem(cost, 5, { c: 'offer', i, k: 'a' });
        if (o.b) addItem(o.b, 35, { c: 'offer', i, k: 'b' });
        const arr = el('div', { class: 'vtarrow' }); arr.style.left = px(55); arr.style.top = px(4); const ak = out ? 'v_trade_arrow_out_of_stock' : 'v_trade_arrow'; if (sp(ak)) arr.style.backgroundImage = `url(${sp(ak)})`; else arr.textContent = out ? '✕' : '➜';
        b.append(arr);
        addItem(o.out, 68, { c: 'offer', i, k: 'out' });
        b.addEventListener('click', () => { d.sel = i; this.fillTrade(i); this.updateMerchant(); this.refresh(); this.game().sound.play('ui.button.click', null, 0.25, 1, 'master'); });
        E.list.append(b);
      }
      E.scroller.style.display = n > 7 ? '' : 'none';
      if (n > 7) E.scroller.style.top = px(18 + Math.round((139 - 27) * s0 / (n - 7)));
      // XP bar (villagers below master)
      const L = Villager.levelXp; const lv = m.level;
      E.xpb.style.display = lv < 5 ? '' : 'none';
      if (lv < 5) { const f = clamp((m.vxp - L[lv]) / (L[lv + 1] - L[lv]), 0, 1); E.xpc.style.width = (f * 100) + '%'; }
      const tt = E.win.querySelector('.vmtitle'); if (tt && d.titleFor) tt.textContent = d.titleFor(lv);
      const sel = m.offers[d.sel]; E.oos.style.display = sel && Trading.outOfStock(sel) ? '' : 'none';
    },
    // MerchantMenu.tryMoveItems: payments go back to the inventory, then the offer's items are taken from it
    fillTrade(i) {
      const g = this.game(); const p = g.player; const d = this.data; const o = d.m.offers[i]; if (!o) return;
      for (let k = 0; k < 2; k++) { const s = d.tmp[k]; if (s) { const l = p.give(s); d.tmp[k] = l ? Object.assign({}, s, { count: l }) : null; } }
      if (d.tmp[0] || d.tmp[1]) return;
      const pull = (req, slot) => {
        if (!req) return; const max = itemMaxStack(req.id); let have = null;
        for (let j = 0; j < 36 && (!have || have.count < max); j++) { const s = p.inv[j]; if (!Trading.matches(req, s)) continue; const k = Math.min(max - (have ? have.count : 0), s.count); if (!have) have = Object.assign({}, s, { count: 0 }); have.count += k; s.count -= k; if (s.count <= 0) p.inv[j] = null; }
        d.tmp[slot] = have;
      };
      pull(o.a, 0); pull(o.b, 1);
    },
    tradeIndex() { const d = this.data; return d && d.m ? Trading.offerFor(d.m, d.tmp, d.sel) : -1; },
    takeTrade(shift) {
      const g = this.game(); const p = g.player; const d = this.data; const m = d.m; let n = 0;
      do {
        const i = this.tradeIndex(); if (i < 0) break; const o = m.offers[i];
        const res = JSON.parse(JSON.stringify(o.out));
        if (shift) { if (p.give(Object.assign({}, res)) > 0) break; }
        else { if (p.cursor && (!sameItem(p.cursor, res) || p.cursor.count + res.count > itemMaxStack(res.id))) break; if (p.cursor) p.cursor.count += res.count; else p.cursor = res; }
        let a = 0, b = 1; if (!d.tmp[0]) { a = 1; b = 0; }
        d.tmp[a].count -= Trading.price(o); if (d.tmp[a].count <= 0) d.tmp[a] = null;
        if (o.b && d.tmp[b]) { d.tmp[b].count -= o.b.count; if (d.tmp[b].count <= 0) d.tmp[b] = null; }
        if (Net.isClient && m.netId !== undefined) { o.uses++; NetClient.send({ t: 'vtrade', e: m.netId, o: i }); g.sound.play('entity.villager.yes', [m.x, m.y + 1.5, m.z], 1, 1, 'neutral'); }
        else Trading.traded(m, i, p);
        if (typeof Stats !== 'undefined') Stats.add(p, 'custom', 'traded_with_villager');
        n++;
      } while (shift && n < 64);
      this.updateMerchant();
    },
  });
  // slot plumbing for the merchant screen
  const get = UI.get, accepts = UI.accepts, click = UI.slotClick, qm = UI.quickMove, ca = UI.collectAll, sh = UI.swapHotbar, so = UI.swapOffhand, dfs = UI.dropFromSlot, close = UI.close;
  UI.get = function (ref) {
    if (ref.c === 'trade') { const i = this.tradeIndex(); return i >= 0 ? this.data.m.offers[i].out : null; }
    if (ref.c === 'offer') { const o = this.data && this.data.m && this.data.m.offers[ref.i]; if (!o) return null; return ref.k === 'a' ? makeStack(o.a.id, Trading.price(o)) : ref.k === 'base' ? o.a : ref.k === 'b' ? o.b : o.out; }
    return get.call(this, ref);
  };
  UI.accepts = function (ref, s) { if (ref.c === 'trade' || ref.c === 'offer') return false; return accepts.call(this, ref, s); };
  UI.slotClick = function (ref, e) {
    if (ref.c === 'trade') { if (e.button === 0 || e.button === 2) { this.takeTrade(e.shiftKey); this.refresh(); } return; }
    if (ref.c === 'offer') return;
    return click.call(this, ref, e);
  };
  UI.quickMove = function (ref) {
    if (this.screen === 'merchant' && ref.c === 'inv') {
      const s = this.get(ref); if (!s) return; const o = this.data.m.offers[this.data.sel];
      for (const k of [0, 1]) { const req = o && (k === 0 ? o.a : o.b); const t = this.data.tmp[k]; if (!req || !Trading.matches(req, s)) continue; if (t && !sameItem(t, s)) continue; const max = itemMaxStack(s.id); const n = Math.min(max - (t ? t.count : 0), s.count); if (n <= 0) continue; if (t) t.count += n; else this.data.tmp[k] = Object.assign({}, s, { count: n }); s.count -= n; }
      if (s.count <= 0) this.set(ref, null); else return qm.call(this, ref);
      return;
    }
    return qm.call(this, ref);
  };
  UI.collectAll = function (ref) { const keep = this.slotEls; this.slotEls = keep.filter(d => d._ref.c !== 'trade' && d._ref.c !== 'offer'); try { return ca.call(this, ref); } finally { this.slotEls = keep; } };
  UI.swapHotbar = function (ref, n) { if (ref.c === 'trade' || ref.c === 'offer') return; return sh.call(this, ref, n); };
  UI.swapOffhand = function (ref) { if (ref.c === 'trade' || ref.c === 'offer') return; return so.call(this, ref); };
  UI.dropFromSlot = function (ref, all) { if (ref.c === 'trade' || ref.c === 'offer') return; return dfs.call(this, ref, all); };
  UI.close = function () {
    if (this.screen === 'merchant' && this.data && this.data.m) { const m = this.data.m; Trading.clearSpecial(m); m.trading = null; if (Net.isClient && m.netId !== undefined) NetClient.send({ t: 'vtradeOpen', e: m.netId, close: 1 }); }
    return close.apply(this, arguments);
  };
  const ti = UI.tickUI;
  UI.tickUI = function () { const r = ti.apply(this, arguments); if (this.screen === 'merchant' && this.data && this.data.m && (this.data.m.dead || this.data.m.removed)) this.close(); return r; };
})();
