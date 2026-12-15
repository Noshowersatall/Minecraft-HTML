// ===== The rest of the enchantments and the crossbow =====
// Treasure enchantments (Mending, Frost Walker, Soul Speed, Swift Sneak, the two curses), Depth Strider, Sweeping Edge,
// and the crossbow with Quick Charge, Multishot and Piercing (CrossbowItem), which also fires firework rockets.

// [name, max level, weight, min cost [base, per level], max cost, primary items, exclusive group, anvil cost, supported items]
Object.assign(ENCHANTS, {
  depth_strider: ['Depth Strider', 3, 2, [10, 10], [25, 10], 'boots', 'boots_water', 4],
  frost_walker: ['Frost Walker', 2, 2, [10, 10], [25, 10], 'boots', 'boots_water', 4],
  soul_speed: ['Soul Speed', 3, 1, [10, 10], [25, 10], 'boots', null, 8],
  swift_sneak: ['Swift Sneak', 3, 1, [25, 25], [75, 25], 'leggings', null, 8],
  mending: ['Mending', 1, 2, [25, 25], [75, 25], 'durability', 'infinity_mending', 4],
  binding_curse: ['Curse of Binding', 1, 1, [25, 0], [50, 0], 'wearable', null, 8],
  vanishing_curse: ['Curse of Vanishing', 1, 1, [25, 0], [50, 0], 'vanishable', null, 8],
  sweeping_edge: ['Sweeping Edge', 3, 2, [5, 9], [20, 9], 'sword', null, 4],
  quick_charge: ['Quick Charge', 3, 5, [12, 20], [50, 0], 'crossbow', null, 2],
  multishot: ['Multishot', 1, 2, [20, 0], [50, 0], 'crossbow', 'xbow', 4],
  piercing: ['Piercing', 4, 10, [1, 10], [50, 0], 'crossbow', 'xbow', 1],
});
// Mending and Infinity cannot share an item (1.21 exclusive set)
ENCHANTS.infinity[6] = 'infinity_mending';
const TREASURE_ENCH = new Set(['frost_walker', 'soul_speed', 'swift_sneak', 'mending', 'binding_curse', 'vanishing_curse']);
const NOT_ON_RANDOM_LOOT = new Set(['soul_speed', 'swift_sneak']); // only from bastion and ancient city chests
for (const k of ['binding_curse', 'vanishing_curse']) ENCHANTS[k].curse = true;
(function () {
  const fits = itemFits;
  itemFits = function (cat, id) {
    const it = ITEMS[id];
    switch (cat) {
      case 'leggings': return !!(it && it.armor && it.armor.slot === 2);
      case 'crossbow': return id === 'crossbow';
      case 'wearable': return !!(it && it.armor) || id === 'elytra' || id === 'carved_pumpkin' || /_(head|skull)$/.test(id);
      case 'vanishable': return !!(it && it.durability) || id === 'compass' || id === 'recovery_compass' || id === 'carved_pumpkin' || /_(head|skull)$/.test(id);
    }
    return fits(cat, id);
  };
  const en = enchantability;
  enchantability = function (id) { if (id === 'crossbow') return 1; return en(id); };
  // tables never offer treasure; loot (enchant_with_levels on random loot) may, except Soul Speed and Swift Sneak
  const sel = selectEnchantments;
  selectEnchantments = function (r, id, level, treasure) {
    const saved = {};
    for (const k of TREASURE_ENCH) if (!treasure || NOT_ON_RANDOM_LOOT.has(k)) { saved[k] = ENCHANTS[k]; delete ENCHANTS[k]; }
    try { return sel(r, id, level); } finally { Object.assign(ENCHANTS, saved); }
  };
})();

// ---------- effects ----------
(function () {
  // Mending: experience orbs repair a random damaged Mending item (2 durability per point); what is left goes to the player
  let orbPickup = false;
  const xt = XPOrb.prototype.tick;
  XPOrb.prototype.tick = function () { orbPickup = true; try { return xt.call(this); } finally { orbPickup = false; } };
  const ax = Player.prototype.addXP;
  Player.prototype.addXP = function (n) {
    if (orbPickup && n > 0) {
      for (let guard = 0; guard < 8 && n > 0; guard++) {
        const cands = [];
        const chk = (s) => { if (s && s.ench && s.ench.mending && ITEMS[s.id] && ITEMS[s.id].durability && (s.damage || 0) > 0) cands.push(s); };
        for (let i = 0; i < 4; i++) chk(this.armor[i]); chk(this.heldStack()); chk(this.offhand);
        if (!cands.length) break;
        const s = cands[Math.floor(Math.random() * cands.length)];
        const fix = Math.min(n * 2, s.damage); s.damage -= fix; n -= Math.ceil(fix / 2);
      }
      if (n <= 0) return;
    }
    return ax.call(this, n);
  };
  // Curse of Vanishing: the item is gone when its holder dies (unless keepInventory)
  const od = Game.prototype.onPlayerDeath;
  if (od) Game.prototype.onPlayerDeath = function () {
    const p = this.player;
    if (p && !this.world.rules.keep_inventory) {
      const v = (s) => s && s.ench && s.ench.vanishing_curse;
      for (let i = 0; i < p.inv.length; i++) if (v(p.inv[i])) p.inv[i] = null;
      for (let i = 0; i < 4; i++) if (v(p.armor[i])) p.armor[i] = null;
      if (v(p.offhand)) p.offhand = null; if (v(p.cursor)) p.cursor = null;
    }
    return od.apply(this, arguments);
  };
  // Curse of Binding: armour can't be taken off outside creative
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) {
    if (ref && ref.c === 'armor') { const p = this.game().player; const s = p.armor[ref.i]; if (s && s.ench && s.ench.binding_curse && !p.creative) { this.refresh(); return; } }
    return sc.call(this, ref, e);
  };
  // Frost Walker: freezes still water around the feet into frosted ice, and keeps magma blocks from burning
  const pt = Player.prototype.tick;
  Player.prototype.tick = function () {
    const r = pt.apply(this, arguments);
    const fw = this.armor && this.armor[3] && enchLevel(this.armor[3], 'frost_walker');
    if (fw && this.onGround && !this.spectator && this.game) FrostWalker.freeze(this.game, this.dimObj, this, fw);
    if (this.soulSpeeding && this.game && (Math.abs(this.vx) + Math.abs(this.vz)) > 0.01) {
      if (Math.random() < 0.3) this.game.particles.colored(this.dim, this.x + (Math.random() - 0.5) * this.w, this.y + 0.1, this.z + (Math.random() - 0.5) * this.w, 0x6ad0d8, 1, 0.1, 0.02, 20, 0.002);
      if (Math.random() < 0.04 && this.survivalLike) { const b = this.armor[3]; b.damage = (b.damage || 0) + 1; if (b.damage >= ITEMS[b.id].durability) { this.armor[3] = null; this.game.sound.play('entity.item.break', [this.x, this.y, this.z], 0.8, 1, 'player'); } }
      if (this.age % 8 === 0) this.game.sound.play('particle.soul_escape', [this.x, this.y, this.z], 0.6, 0.6 + Math.random() * 0.4, 'player');
    }
    return r;
  };
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source) {
    if (source === 'hot_floor' && this.armor && this.armor[3] && enchLevel(this.armor[3], 'frost_walker')) return false;
    return ph.apply(this, arguments);
  };
})();
const FrostWalker = {
  active: new Map(), // "dim,x,y,z" -> {dim, x, y, z}
  // FrostWalkerEnchantment / ReplaceDisk: radius min(16, 2 + level) under the feet, still water with air above
  freeze(g, dim, p, lv) {
    const R = Math.min(16, 2 + lv); const y = Math.floor(p.y - 0.5); const cx = Math.floor(p.x), cz = Math.floor(p.z);
    for (let x = cx - R; x <= cx + R; x++) for (let z = cz - R; z <= cz + R; z++) {
      if ((x + 0.5 - p.x) ** 2 + (z + 0.5 - p.z) ** 2 > R * R) continue;
      const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.water || (v >>> META_SHIFT) !== 0) continue;
      if ((dim.getBlock(x, y + 1, z) & ID_MASK) !== 0) continue;
      if (g.entities.some(e => e.isMob && !e.dead && e.dim === dim.id && Math.floor(e.x) === x && Math.floor(e.y) === y && Math.floor(e.z) === z)) continue;
      dim.setBlock(x, y, z, mkb(BID.frosted_ice, 0)); this.active.set(dim.id + ',' + x + ',' + y + ',' + z, { dim: dim.id, x, y, z, next: 20 + Math.floor(Math.random() * 21) });
    }
  },
  // FrostedIceBlock: every 20-40 ticks it ages if it is bright or few frosted neighbours remain; at age 3 it melts
  tick(g) {
    for (const [k, f] of this.active) {
      const dim = g.world.dims[f.dim]; if (!dim) { this.active.delete(k); continue; }
      const v = dim.getBlock(f.x, f.y, f.z); if ((v & ID_MASK) !== BID.frosted_ice) { this.active.delete(k); continue; }
      if (--f.next > 0) continue; f.next = 20 + Math.floor(Math.random() * 21);
      let nb = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((dim.getBlock(f.x + dx, f.y, f.z + dz) & ID_MASK) === BID.frosted_ice) nb++;
      if (Math.random() < 1 / 3 || nb < 4) {
        const age = (v >>> META_SHIFT) & 3;
        if (age < 3) dim.setBlock(f.x, f.y, f.z, mkb(BID.frosted_ice, age + 1));
        else { dim.setBlock(f.x, f.y, f.z, mkb(BID.water, 0)); this.active.delete(k); }
      }
    }
  },
};
(function () {
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); if (this.world) try { FrostWalker.tick(this); } catch (e) { console.warn('frost walker', e); } return r; };
  const vs = vanillaState;
  vanillaState = function (def, v, get) { if (def.id === BID.frosted_ice) return { name: 'frosted_ice', props: { age: String((v >>> META_SHIFT) & 3) } }; return vs(def, v, get); };
})();

// ---------- the crossbow ----------
const Crossbow = {
  chargeTicks(s) { return Math.max(0, 25 - 5 * enchLevel(s, 'quick_charge')); },
  // ammo: a firework rocket in the off hand first, then arrows from the inventory (Player.getProjectile)
  ammo(p) {
    if (p.offhand && p.offhand.id === 'firework_rocket') return { s: p.offhand, slot: 'off' };
    const ok = (s) => s && (s.id === 'arrow' || s.id === 'tipped_arrow' || s.id === 'spectral_arrow') && s.count > 0;
    if (ok(p.offhand)) return { s: p.offhand, slot: 'off' };
    for (let i = 0; i < p.inv.length; i++) if (ok(p.inv[i])) return { s: p.inv[i], slot: i };
    return null;
  },
  chargeType(s) { const c = s && s.charged; if (!c || !c.length) return null; return c[0].id === 'firework_rocket' ? 'rocket' : 'arrow'; },
  load(g, p, s) {
    const am = this.ammo(p); let proj;
    if (!am) { if (!p.creative) return false; proj = makeStack('arrow', 1); }
    else { proj = Object.assign({}, am.s, { count: 1 }); if (!p.creative) { am.s.count--; if (am.s.count <= 0) { if (am.slot === 'off') p.offhand = null; else p.inv[am.slot] = null; } } }
    const n = enchLevel(s, 'multishot') ? 3 : 1;
    s.charged = []; for (let i = 0; i < n; i++) s.charged.push(Object.assign({}, proj, { extra: i > 0 }));
    return true;
  },
  // CrossbowItem.performShooting: arrows at 3.15 (rockets 1.6), multishot spread -10/0/+10 degrees
  shoot(g, p, s, hand) {
    const list = s.charged || []; s.charged = null; if (!list.length) return;
    const [dx, dy, dz] = g.lookDir();
    const angles = list.length === 3 ? [0, -10, 10] : [0];
    list.forEach((pr, i) => {
      // rotate the look vector around the vertical axis
      const a = (angles[i] || 0) * RAD; const c = Math.cos(a), sn = Math.sin(a);
      const hx = dx * c + dz * sn, hz = -dx * sn + dz * c;
      const ey = p.y + p.eyeHeight() - 0.15;
      if (pr.id === 'firework_rocket') {
        const r = new FireworkRocket(g, p.dim, p.x, ey, p.z, pr.flight || 1, null, pr.explosions || pr.explosion || (pr.fireworks && pr.fireworks.explosions));
        r.shot = true; r.owner = p; const sp = 1.6; r.vx = hx * sp; r.vy = dy * sp; r.vz = hz * sp; g.addEntity(r);
      } else {
        const sp = 3.15; const ar = new Arrow(g, p.dim, p.x, ey, p.z, hx * sp, dy * sp, hz * sp, p, 2);
        ar.crit = false; ar.pickup = !p.creative && !pr.extra; ar.piercing = enchLevel(s, 'piercing'); ar.pierced = new Set(); ar.fromCrossbow = true;
        if (pr.id === 'tipped_arrow') ar.potion = Potion.of(pr);
        if (pr.id === 'spectral_arrow') ar.spectral = true;
        g.addEntity(ar);
      }
      g.sound.play('item.crossbow.shoot', [p.x, p.y + 1, p.z], 1, 1 / (Math.random() * 0.5 + 1.8) + (i === 0 ? 0 : (i === 1 ? -0.1 : 0.1)) + 0.5, 'player');
    });
    if (!p.creative) { if (hand === 'main') g.damageHeld(list.length === 3 ? 3 : 1); }
  },
};
(function () {
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (!stack || stack.id !== 'crossbow') return ui.call(this, stack, hit, hand);
    const p = this.player;
    if (stack.charged && stack.charged.length) { Crossbow.shoot(this, p, stack, hand); this.swingHand(); this.useCooldown = 4; return true; }
    if (!Crossbow.ammo(p) && !p.creative) return false;
    this.xbCharge = { hand, t: 0, total: Crossbow.chargeTicks(stack), stage: 0, qc: enchLevel(stack, 'quick_charge') };
    return true;
  };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const c = this.xbCharge; if (!c) return tu.apply(this, arguments);
    const p = this.player; const s = c.hand === 'main' ? p.heldStack() : p.offhand;
    if (!s || s.id !== 'crossbow') { this.xbCharge = null; p.usingItem = false; return; }
    p.usingItem = true;
    if (this.mouse.r) {
      c.t++;
      const f = c.t / Math.max(1, c.total);
      // CrossbowItem.onUseTick: start sound at 20 %, middle at 50 %
      if (f >= 0.2 && c.stage === 0) { c.stage = 1; this.sound.play(c.qc ? 'item.crossbow.quick_charge_' + Math.min(3, c.qc) : 'item.crossbow.loading_start', [p.x, p.y + 1, p.z], 0.5, 1, 'player'); }
      if (f >= 0.5 && c.stage === 1 && !c.qc) { c.stage = 2; this.sound.play('item.crossbow.loading_middle', [p.x, p.y + 1, p.z], 0.5, 1, 'player'); }
      return;
    }
    // released: loaded when fully drawn
    this.xbCharge = null; p.usingItem = false;
    if (c.t >= c.total && Crossbow.load(this, p, s)) this.sound.play('item.crossbow.loading_end', [p.x, p.y + 1, p.z], 1, 1 / (Math.random() * 0.5 + 1) + 0.2, 'player');
  };
  // held model: charged (arrow / rocket) and pulling stages
  const rid = resolveItemDef;
  resolveItemDef = function (node, ctx) {
    if (node && VP.rl(node.type || '') === 'select' && VP.rl(node.property || '') === 'charge_type') {
      const want = ctx && ctx.charge; const cs = (node.cases || []).find(c => [].concat(c.when).includes(want));
      return cs ? resolveItemDef(cs.model, ctx) : resolveItemDef(node.fallback, ctx);
    }
    if (node && VP.rl(node.type || '') === 'range_dispatch' && VP.rl(node.property || '') === 'crossbow/pull') {
      const val = ctx && ctx.pull !== undefined ? ctx.pull : 0; let best = null, bt = -Infinity;
      for (const e of node.entries || []) if (e.threshold <= val && e.threshold > bt) { bt = e.threshold; best = e.model; }
      return best ? resolveItemDef(best, ctx) : resolveItemDef(node.fallback, ctx);
    }
    return rid(node, ctx);
  };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id === 'crossbow' && key && /^xb_/.test(key)) {
      const c = {}; if (key === 'xb_arrow' || key === 'xb_rocket') c.charge = key.slice(3); else { c.using = true; c.pull = parseInt(key.slice(4)) / 100; }
      return vg.call(this, id, Object.assign({}, ctx || {}, c), key);
    }
    return vg.call(this, id, ctx, key);
  };
  const smk = stackMeshKey;
  stackMeshKey = function (s) {
    if (s && s.id === 'crossbow') {
      const t = Crossbow.chargeType(s); if (t) return 'xb_' + t;
      const g = Game.instance; const c = g && g.xbCharge; const p = g && g.player;
      if (c && p && (c.hand === 'main' ? p.heldStack() : p.offhand) === s) { const f = Math.min(1, c.t / Math.max(1, c.total)); return 'xb_p' + (f >= 1 ? 100 : f >= 0.58 ? 58 : 0); }
    }
    return smk(s);
  };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    const t = s && s.id === 'crossbow' && Crossbow.chargeType(s);
    if (t && VM.enabled) { const ck = 'crossbow|' + t; let c = this.cache.get(ck); if (!c) { const im = VItemModels.get('crossbow', null, 'xb_' + t); if (im && im.generated) { c = VIcons.sprite(im); this.cache.set(ck, c); } } if (c) return c; }
    return fs.call(this, s);
  };
  // tooltip: "Projectile: [Arrow]"
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (s.id === 'crossbow' && s.charged && s.charged.length) { const k = 'item.minecraft.crossbow.projectile'; const lab = Tr(k) !== k ? Tr(k) : 'Projectile:'; L.splice(1, 0, { text: lab + ' [' + itemName(s.charged[0].id, s.charged[0]) + ']', color: '#ffffff' }); }
    return L;
  };
  // Piercing: the arrow passes through up to level + 1 entities (hits each once) and is not slowed
  const at = Arrow.prototype.tick;
  Arrow.prototype.tick = function () {
    if (!this.piercing) return at.call(this);
    const g = this.game; const self = this;
    const lv = g.livingEntitiesNear; let hits = 0;
    g.livingEntitiesNear = function () { const L = lv.apply(this, arguments); return L.filter(e => !self.pierced.has(e)); };
    const mh = Mob.prototype.hurt; let lastHit = null;
    Mob.prototype.hurt = function (a, b, k) { const r = mh.call(this, a, b, k); if (k === 'arrow' && b === self.shooter) { lastHit = this; } return r; };
    const vx = this.vx, vy = this.vy, vz = this.vz;
    try { at.call(this); } finally { g.livingEntitiesNear = lv; Mob.prototype.hurt = mh; }
    if (lastHit) { this.pierced.add(lastHit); hits = this.pierced.size; if (hits <= this.piercing && this.removed && !this.stuck) { this.removed = false; this.vx = vx; this.vy = vy; this.vz = vz; } }
  };
  // crossbow rockets fly straight and burst on whatever they hit (FireworkRocketEntity shot at an angle)
  const ft = FireworkRocket.prototype.tick;
  FireworkRocket.prototype.tick = function () {
    if (!this.shot) return ft.call(this);
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++; this.life = (this.life || 0) + 1;
    const g = this.game; const dim = this.dimObj;
    const steps = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.25));
    for (let i = 0; i < steps; i++) {
      this.x += this.vx / steps; this.y += this.vy / steps; this.z += this.vz / steps;
      const v = dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)); if (B_SOLID[v & ID_MASK]) { this.life = this.lifetime; break; }
      if (g.livingEntitiesNear(this.dim, this.x, this.y, this.z, 2).some(e => e !== this.owner && !e.dead && (() => { const b = e.aabb(); return this.x > b[0] && this.x < b[3] && this.y > b[1] && this.y < b[4] && this.z > b[2] && this.z < b[5]; })())) { this.life = this.lifetime; break; }
    }
    if (this.age % 2 === 0) g.particles.colored(this.dim, this.x, this.y, this.z, 0xffeeaa, 1, 0.05, 0.02, 10);
    if (this.life >= this.lifetime) { this.shot = false; this.rider = null; this.life = this.lifetime; this.vx = this.vy = this.vz = 0; return ft.call(this); }
  };
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['item.crossbow.loading_start', 'item.crossbow.loading_middle', 'item.crossbow.loading_end', 'item.crossbow.quick_charge_1', 'item.crossbow.quick_charge_2', 'item.crossbow.quick_charge_3', 'item.crossbow.shoot', 'item.crossbow.hit', 'particle.soul_escape', 'entity.player.attack.sweep']) s.add(id);
    return s;
  };
})();
