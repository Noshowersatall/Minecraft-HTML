// ===== Storage and rails: double chests, shields, minecarts with a chest / hopper / TNT, activator rails =====
// ChestBlock (ChestType LEFT/RIGHT, CompoundContainer), ShieldItem / LivingEntity.isDamageSourceBlocked,
// MinecartChest / MinecartHopper / MinecartTNT, PoweredRailBlock (activator).

// ---------- double chests ----------
// the open/close sound of a chest or copper chest (by oxidation stage)
function chestSound(v, what) { const d = BLOCKS[v & ID_MASK]; if (d.copperKind !== 'chest') return 'block.chest.' + what; return 'block.copper_chest' + ['', '', '_weathered', '_oxidized'][d.copperStage] + '.' + what; }
// chest meta: facing in bits 0-1 (north, south, west, east), type in bits 2-3 (0 single, 1 left, 2 right)
const ChestPair = {
  V: [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]], CW: [3, 2, 0, 1], CCW: [2, 3, 1, 0],
  type(v) { return ((v >>> META_SHIFT) >> 2) & 3; },
  facing(v) { return (v >>> META_SHIFT) & 3; },
  // the other half: a LEFT chest's partner is clockwise of its facing, a RIGHT chest's counter-clockwise
  partner(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); if (!CHEST_LIKE[v & ID_MASK]) return null; const t = this.type(v); if (!t) return null;
    const f = this.facing(v); const d = this.V[t === 1 ? this.CW[f] : this.CCW[f]]; const px = x + d[0], pz = z + d[2];
    const pv = dim.getBlock(px, y, pz);
    if (CHEST_LIKE[pv & ID_MASK] !== CHEST_LIKE[v & ID_MASK] || this.facing(pv) !== f || this.type(pv) !== 3 - t) return null;
    return { x: px, y, z: pz, v: pv, t: 3 - t };
  },
  set(dim, x, y, z, f, t) { const o = dim.getBlock(x, y, z); const id = CHEST_LIKE[o & ID_MASK] ? (o & ID_MASK) : BID.chest; dim.setBlock(x, y, z, mkb(id, (f & 3) | (t << 2) | ((o >>> META_SHIFT) & 32)), 3); },
  be(dim, x, y, z) { let be = dim.getBE(x, y, z); if (!be) { be = { type: 'chest', x, y, z, items: new Array(27).fill(null) }; dim.setBE(x, y, z, be); } return be; },
  // CompoundContainer: the RIGHT half's slots first
  combined(dim, x, y, z) {
    const p = this.partner(dim, x, y, z); if (!p) return null;
    const me = this.be(dim, x, y, z), other = this.be(dim, p.x, p.y, p.z);
    const first = this.type(dim.getBlock(x, y, z)) === 2 ? me : other, second = first === me ? other : me;
    const items = new Proxy([], {
      get(t, k) { if (k === 'length') return 54; const i = typeof k === 'string' && /^\d+$/.test(k) ? +k : null; if (i !== null) return i < 27 ? first.items[i] : second.items[i - 27];
        if (k === Symbol.iterator) return function* () { for (let i = 0; i < 54; i++) yield i < 27 ? first.items[i] : second.items[i - 27]; };
        const arr = first.items.concat(second.items); const f = arr[k]; return typeof f === 'function' ? f.bind(arr) : f; },
      set(t, k, val) { const i = +k; if (i < 27) first.items[i] = val; else second.items[i - 27] = val; return true; },
    });
    return { type: 'chest', double: true, x: first.x, y: first.y, z: first.z, parts: [first, second], items };
  },
};
(function () {
  // placing next to a single chest facing the same way joins them (ChestBlock.getStateForPlacement; sneaking keeps it single)
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (!stack || !CHEST_LIKE[BID[stack.id]] || CHEST_LIKE[BID[stack.id]] === 4) return tp.call(this, hit, stack, hand); // ender chests never pair
    const hdef = BLOCKS[hit.v & ID_MASK]; const n = DIRS[hit.face]; let tx = hit.x, ty = hit.y, tz = hit.z;
    if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava)) { tx += n[0]; ty += n[1]; tz += n[2]; }
    const r = tp.call(this, hit, stack, hand);
    const dim = this.dim; const v = dim.getBlock(tx, ty, tz);
    if (r && CHEST_LIKE[v & ID_MASK] && !this.player.sneaking) {
      const f = ChestPair.facing(v);
      for (const [t, dirs] of [[1, ChestPair.CW], [2, ChestPair.CCW]]) {
        const d = ChestPair.V[dirs[f]]; const pv = dim.getBlock(tx + d[0], ty, tz + d[2]);
        if (CHEST_LIKE[pv & ID_MASK] === CHEST_LIKE[v & ID_MASK] && ChestPair.facing(pv) === f && ChestPair.type(pv) === 0) { ChestPair.set(dim, tx, ty, tz, f, t); ChestPair.set(dim, tx + d[0], ty, tz + d[2], f, 3 - t); break; }
      }
    }
    return r;
  };
  // breaking one half leaves the other single
  const bb = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const p = ChestPair.partner(this.dim, x, y, z);
    const r = bb.call(this, x, y, z, drops);
    if (p && !CHEST_LIKE[this.dim.getBlock(x, y, z) & ID_MASK]) ChestPair.set(this.dim, p.x, p.y, p.z, ChestPair.facing(p.v), 0);
    return r;
  };
  // opening: both halves must be free above
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    if (CHEST_LIKE[hit.v & ID_MASK] && ChestPair.type(hit.v)) {
      const dim = this.dim; const p = ChestPair.partner(dim, hit.x, hit.y, hit.z);
      if (!p) { ChestPair.set(dim, hit.x, hit.y, hit.z, ChestPair.facing(hit.v), 0); return ib.call(this, { ...hit, v: dim.getBlock(hit.x, hit.y, hit.z) }); }
      if (B_FULL[dim.getBlock(hit.x, hit.y + 1, hit.z) & ID_MASK] || B_FULL[dim.getBlock(p.x, p.y + 1, p.z) & ID_MASK]) return true;
      const be = ChestPair.combined(dim, hit.x, hit.y, hit.z);
      for (const c of [[hit.x, hit.z], [p.x, p.z]]) { const ch = dim.chunk(c[0] >> 4, c[1] >> 4); if (ch) ch.modified = true; }
      UI.open('chest', { be }); this.sound.at(chestSound(hit.v, 'open'), (hit.x + p.x) / 2, hit.y, (hit.z + p.z) / 2, 0.5, Math.random() * 0.1 + 0.9); return true;
    }
    return ib.call(this, hit);
  };
  // the 54-slot screen (ContainerScreen with six rows)
  const sc = UI.scr_chest;
  UI.scr_chest = function (d) {
    if (!d.be || !d.be.double) return sc.call(this, d);
    this.slotEls = []; const title = (() => { const k = 'container.chestDouble'; return Tr(k) !== k ? Tr(k) : 'Large Chest'; })();
    if (VGUI.enabled('generic_54')) { const slots = []; for (let i = 0; i < 54; i++) slots.push({ ref: { c: 'be', i }, x: 8 + (i % 9) * 18, y: 18 + Math.floor(i / 9) * 18 }); this.vanillaWindow('generic_54', { rows: 6, slots, title }); }
    else { const g = el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(9,var(--slot))' }); for (let i = 0; i < 54; i++) g.append(this.slotEl({ c: 'be', i })); this.containerWindow(title, g); }
  };
  // hoppers and comparators see the whole double chest
  const ca = containerAt;
  containerAt = function (dim, x, y, z) { const v = dim.getBlock(x, y, z); if (CHEST_LIKE[v & ID_MASK] && ChestPair.type(v)) { const c = ChestPair.combined(dim, x, y, z); if (c) return c; } return ca(dim, x, y, z); };
  const mbe = markBE;
  markBE = function (dim, be) { if (be && be.double) { for (const p of be.parts) mbe(dim, p); return; } return mbe(dim, be); };
  // block state, shape and the halves' models
  const vs = vanillaState;
  vanillaState = function (def, v, get) { if (CHEST_LIKE[def.id]) { const m = v >>> META_SHIFT; return { name: def.name, props: { facing: FACING_NAMES[m & 3], type: ['single', 'left', 'right'][(m >> 2) & 3] || 'single', waterlogged: 'false' } }; } return vs(def, v, get); };
  const bc = blockCollision;
  blockCollision = function (v, get) {
    if (CHEST_LIKE[v & ID_MASK]) { const t = ChestPair.type(v); if (t) { const f = ChestPair.facing(v); const d = ChestPair.V[t === 1 ? ChestPair.CW[f] : ChestPair.CCW[f]]; const s = 1 / 16; const b = [s, 0, s, 1 - s, 14 * s, 1 - s]; if (d[0] < 0) b[0] = 0; if (d[0] > 0) b[3] = 1; if (d[2] < 0) b[2] = 0; if (d[2] > 0) b[5] = 1; return [b]; } }
    return bc(v, get);
  };
  // ChestModel double halves (DOUBLE_CHEST_LEFT / RIGHT): 15 wide, the lock at the seam
  VSpecial.chestHalf = {
    1: [{ off: [0, 0, 0], cubes: [{ uv: [0, 19], o: [0, 0, 1], s: [15, 10, 14] }] }, { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [0, 0, 0], s: [15, 5, 14] }] }, { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [0, -2, 14], s: [1, 4, 1] }] }],
    2: [{ off: [0, 0, 0], cubes: [{ uv: [0, 19], o: [1, 0, 1], s: [15, 10, 14] }] }, { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [1, 0, 0], s: [15, 5, 14] }] }, { off: [0, 9, 1], cubes: [{ uv: [0, 0], o: [15, -2, 14], s: [1, 4, 1] }] }],
  };
  const en = VSpecial.entry;
  VSpecial.entry = function (def, v) {
    const t = CHEST_LIKE[def.id] ? ChestPair.type(v) : 0; const base = def.chestTex || 'entity/chest/normal';
    if (!t || TEX.index[base + '_left@0,0'] === undefined) return en.call(this, def, v);
    const yr = YROT_OF[ChestPair.facing(v)] * Math.PI / 180;
    const q = tileSplitQuads(bakeModelParts(this.chestHalf[t], (p) => rotPoint([p[0], p[1], p[2]], 'y', -yr, [0.5, 0.5, 0.5], false)), 64, 64, base + (t === 1 ? '_left' : '_right'));
    for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    return { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: true };
  };
})();

// ---------- shields ----------
const Shield = {
  // LivingEntity.isBlocking: the shield is up 5 ticks after starting to use it
  blocking(p) { return !!(p.shieldUse && p.shieldUse.t >= 5); },
  stackOf(p) { const h = p.shieldUse && p.shieldUse.hand; return h === 'off' ? p.offhand : h === 'main' ? p.heldStack() : null; },
  // damage that a raised shield stops when it comes from in front (DamageTypeTags.BYPASSES_SHIELD covers the rest)
  blockable: new Set(['mob', 'player', 'arrow', 'trident', 'explosion', 'fireball', 'thrown', 'sonic', 'mob_projectile', 'firework', 'wind_charge']),
};
(function () {
  if (ITEMS.shield) ITEMS.shield.maxStack = 1;
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'shield') { const p = this.player; if (p.shieldCooldown > 0) return false; p.shieldUse = { hand, t: 0 }; return true; }
    return ui.call(this, stack, hit, hand);
  };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const p = this.player; const u = p && p.shieldUse;
    if (u) {
      const s = Shield.stackOf(p);
      if (!s || s.id !== 'shield' || !this.mouse.r || p.dead || UI.screen || p.shieldCooldown > 0) { p.shieldUse = null; p.usingItem = false; }
      else { u.t++; p.usingItem = true; if (this.useCooldown > 0) this.useCooldown--; return; }
    }
    return tu.apply(this, arguments);
  };
  const pt = Player.prototype.tick;
  Player.prototype.tick = function () { if (this.shieldCooldown > 0) this.shieldCooldown--; return pt.apply(this, arguments); };
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source, bypass, attacker) {
    if (Shield.blocking(this) && !bypass && amount > 0 && Shield.blockable.has(source)) {
      // only from in front: the direction to the source against the look direction, flat (isDamageSourceBlocked)
      const sx = attacker ? attacker.x : null, sz = attacker ? attacker.z : null;
      let front = true;
      if (sx !== null) { const lx = -Math.sin(this.yaw), lz = -Math.cos(this.yaw); let dx = this.x - sx, dz = this.z - sz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; front = dx * lx + dz * lz < 0; }
      if (front) {
        const g = this.game; const s = Shield.stackOf(this);
        // ShieldItem: 1 + floor(damage) durability when the hit does 3 or more
        if (amount >= 3 && s && !this.creative) {
          s.damage = (s.damage || 0) + 1 + Math.floor(amount);
          if (s.damage >= ITEMS.shield.durability) { if (this.shieldUse.hand === 'off') this.offhand = null; else this.inv[this.selected] = null; this.shieldUse = null; g.sound.play('item.shield.break', [this.x, this.y + 1, this.z], 0.8, 0.8 + Math.random() * 0.4, 'player'); return false; }
        }
        g.sound.play('item.shield.block', [this.x, this.y + 1, this.z], 1, 0.8 + Math.random() * 0.4, 'player');
        // a melee attacker is knocked back (LivingEntity.blockUsingShield)
        if (attacker && attacker.isMob && (source === 'mob' || source === 'player') && !attacker.dead) { let dx = attacker.x - this.x, dz = attacker.z - this.z; const l = Math.hypot(dx, dz) || 1; attacker.vx += dx / l * 0.5; attacker.vz += dz / l * 0.5; attacker.vy = Math.max(attacker.vy, 0.2); }
        return false;
      }
    }
    return ph.apply(this, arguments);
  };
  // axes disable a raised shield for 5 seconds (Player.disableShield) when a player with an axe hits a blocking player
  const ph2 = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source, bypass, attacker) {
    if (Shield.blocking(this) && attacker && attacker.isPlayer && attacker !== this) { const w = attacker.heldStack && attacker.heldStack(); if (w && /_axe$/.test(w.id)) { this.shieldCooldown = 100; this.shieldUse = null; this.game.sound.play('item.shield.break', [this.x, this.y + 1, this.z], 0.8, 0.8 + Math.random() * 0.4, 'player'); } }
    return ph2.apply(this, arguments);
  };
  // the held shield: ShieldModel (plate 12x22x1, handle 2x6x6) with the shield texture, the blocking pose while raised
  const shieldParts = [{ off: [0, 0, 0], cubes: [{ uv: [0, 0], o: [-6, -11, -2], s: [12, 22, 1] }] }, { off: [0, 0, 0], cubes: [{ uv: [26, 0], o: [-1, -3, -1], s: [2, 6, 6] }] }];
  // VItems.get only describes the model; the shield's quads are built here like the chest's special model
  const vmg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id !== 'shield' || TEX.index['entity/shield_base_nopattern@0,0'] === undefined) return vmg.call(this, id, ctx, key);
    const blocking = !!(ctx && ctx.using) || key === 'blocking'; const ck = 'shield|' + (blocking ? 'b' : 'n');
    if (this.cache.has(ck)) return this.cache.get(ck);
    const m = VModel.resolve(blocking ? 'item/shield_blocking' : 'item/shield');
    // ShieldSpecialRenderer: scale(1, -1, -1), the model parts around the item model's origin
    const quads = tileSplitQuads(bakeModelParts(shieldParts, (p) => [p[0], -p[1], -p[2]]), 64, 64, 'entity/shield_base_nopattern');
    for (const q of quads) { q.layer = VTex.layerOf(q.tex); if (q.color === undefined) q.color = 0xFFFFFF; }
    const r = { quads, display: (m && m.display) || {}, guiLight: (m && m.gui_light) || 'front', generated: false, layers: [], tint: () => 0xFFFFFF, model: blocking ? 'item/shield_blocking' : 'item/shield' };
    this.cache.set(ck, r); return r;
  };
  const smk = stackMeshKey;
  stackMeshKey = function (s) { if (s && s.id === 'shield') { const g = Game.instance; const p = g && g.player; if (p && Shield.blocking(p) && Shield.stackOf(p) === s) return 'blocking'; return null; } return smk(s); };
  // shield + banner: the banner's colour and patterns go on the shield (ShieldDecorationRecipe)
  const sr = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    const it = grid.filter(Boolean);
    if (it.length === 2) { const sh = it.find(s => s.id === 'shield'), b = it.find(s => BannerPat.colorOf(s.id)); if (sh && b && !sh.baseColor) return Object.assign(JSON.parse(JSON.stringify(sh)), { count: 1, baseColor: BannerPat.colorOf(b.id), patterns: b.patterns ? JSON.parse(JSON.stringify(b.patterns)) : undefined }); }
    return sr.call(this, grid);
  };
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (s.id === 'shield' && s.baseColor) { L.splice(1, 0, { text: trTx('color.minecraft.' + s.baseColor, titleCase(s.baseColor)), color: '#aaaaaa' }); for (const p of s.patterns || []) L.push({ text: BannerPat.name(p.p, p.c), color: '#aaaaaa' }); }
    return L;
  };
  // the decorated shield's icon shows its banner face
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    if (!s || s.id !== 'shield') return fs.call(this, s);
    if (!s.baseColor) return Icons.get('shield');
    const ck = 'shield|' + s.baseColor + '|' + (s.patterns || []).map(p => p.p + ':' + p.c).join(','); let c = this.cache.get(ck); if (c) return c;
    const base = Icons.get('shield'); const f = BannerPat.front(s.baseColor, s.patterns);
    c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(base, 0, 0);
    if (f) { const W = c.width * 0.42, H = c.height * 0.72; x.drawImage(f, 0, 0, f.width, f.height * 0.55, (c.width - W) / 2, c.height * 0.12, W, H); }
    this.cache.set(ck, c); return c;
  };
  const si = sameItem; sameItem = function (a, b) { return si(a, b) && (a.baseColor || null) === (b.baseColor || null); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['item.shield.block', 'item.shield.break', 'entity.tnt.primed', 'entity.minecart.riding']) s.add(id); return s; };
})();

// ---------- minecarts with a chest, a hopper or TNT ----------
const CART_KINDS = { chest: { item: 'chest_minecart', block: 'chest', slots: 27 }, hopper: { item: 'hopper_minecart', block: 'hopper', slots: 5 }, tnt: { item: 'tnt_minecart', block: 'tnt', slots: 0 } };
(function () {
  const add = (id, name) => { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = ['plate', '#7a7a80', '#a8a8b0', '#4a4a50']; const d = I(id, { maxStack: 1 }); d.name = name; };
  add('chest_minecart', 'Minecart with Chest'); add('hopper_minecart', 'Minecart with Hopper'); add('tnt_minecart', 'Minecart with TNT');
  if (!ITEMS.activator_rail && BID.activator_rail !== undefined) { /* block item made by the block registry */ }
  shapeless('chest_minecart', 1, ['chest', 'minecart']); shapeless('hopper_minecart', 1, ['hopper', 'minecart']); shapeless('tnt_minecart', 1, ['tnt', 'minecart']);
  shaped('activator_rail', 6, ['ISI', 'IRI', 'ISI'], { I: 'iron_ingot', S: 'stick', R: 'redstone_torch' });
  const kindOf = (id) => Object.keys(CART_KINDS).find(k => CART_KINDS[k].item === id);
  // placing on a rail, like the plain minecart
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const k = stack && kindOf(stack.id);
    if (k && hit && BLOCKS[hit.v & ID_MASK].rail) {
      const sh = Rails.shape(hit.v); const asc = sh >= 2 && sh <= 5;
      const c = new Minecart(this, this.player.dim, hit.x + 0.5, hit.y + 0.0625 + (asc ? 0.5 : 0), hit.z + 0.5); Carts.setKind(c, k);
      this.addEntity(c); this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
})();
const Carts = {
  setKind(c, k) { c.kind = k; c.dropItem = CART_KINDS[k].item; if (CART_KINDS[k].slots) c.items = c.items || new Array(CART_KINDS[k].slots).fill(null); c.enabled = true; c.cooldown = 0; c.fuse = -1; },
  // the cart as a container for screens, hoppers and comparators
  asBE(c) { return { type: c.kind === 'hopper' ? 'hopper' : 'chest', x: Math.floor(c.x), y: Math.floor(c.y), z: Math.floor(c.z), items: c.items, cart: c }; },
  near(g, dim, x, y, z) { return g.entities.find(e => e.type === 'minecart' && e.items && !e.removed && e.dim === dim && Math.abs(e.x - (x + 0.5)) < 0.75 && Math.abs(e.z - (z + 0.5)) < 0.75 && e.y > y - 0.5 && e.y < y + 1); },
  explode(c, power) { if (c.removed) return; c.removed = true; const g = c.game; const sp = Math.hypot(c.vx, c.vz); g.explode(c.dim, c.x, c.y, c.z, 4 + Math.random() * 1.5 * Math.min(5, Math.sqrt(sp * sp)) * (power || 1), c); },
};
(function () {
  // right-clicking opens the chest or hopper (no riding)
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.type === 'minecart' && e.kind) {
      if (e.items) { UI.open(e.kind === 'hopper' ? 'hopper' : 'chest', { be: Carts.asBE(e) }); if (e.kind === 'chest') this.sound.play('block.chest.open', [e.x, e.y, e.z], 0.5, 1, 'block'); return true; }
      if (e.kind === 'tnt' && stack && (stack.id === 'flint_and_steel' || stack.id === 'fire_charge')) { e.fuse = 80; this.sound.play('entity.tnt.primed', [e.x, e.y, e.z], 1, 1, 'block'); this.swingHand(); return true; }
      return false;
    }
    return ie.call(this, e, stack);
  };
  // breaking drops the cart item and the contents; a TNT cart going fast explodes
  const hu = Vehicle.prototype.hurt;
  Vehicle.prototype.hurt = function (amount, attacker, kind) {
    if (this.type !== 'minecart' || !this.kind) return hu.call(this, amount, attacker, kind);
    if (this.kind === 'tnt' && (kind === 'fire' || kind === 'explosion' || kind === 'arrow_fire' || (attacker && attacker.flame))) { Carts.explode(this, 1); return true; }
    const r = hu.call(this, amount, attacker, kind);
    if (this.removed && this.items) { const g = this.game; if (!(attacker && attacker.isPlayer && attacker.creative)) for (const s of this.items) if (s) g.spawnItem(this.dim, this.x, this.y + 0.3, this.z, s); this.items = this.items.map(() => null); if (UI.data && UI.data.be && UI.data.be.cart === this) UI.close(); }
    if (this.removed && this.kind === 'tnt' && Math.hypot(this.vx, this.vz) > 0.3 && !(attacker && attacker.isPlayer && attacker.creative)) Carts.explode(this, 1);
    return r;
  };
  // per tick: activator rails, the hopper's pick-up, the TNT fuse
  const mt = Minecart.prototype.tick;
  Minecart.prototype.tick = function () {
    const r = mt.call(this); if (this.removed) return r;
    const dim = this.dimObj; let bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z); if (Rails.isRail(dim.getBlock(bx, by - 1, bz))) by--;
    const rv = dim.getBlock(bx, by, bz); const onAct = BLOCKS[rv & ID_MASK].rail === 'activator'; const powered = onAct && !!((rv >>> META_SHIFT) & 8);
    // AbstractMinecart.activateMinecart: riders are thrown off; TNT is lit; a hopper cart stops (enabled = !powered)
    if (onAct) {
      if (powered && this.passenger && !this.kind) { const p = this.passenger; p.dismount && p.dismount(); if (p.isMob) { p.vehicle = null; this.passenger = null; } }
      if (this.kind === 'tnt' && powered && this.fuse < 0) { this.fuse = 80; this.game.sound.play('entity.tnt.primed', [this.x, this.y, this.z], 1, 1, 'block'); }
      if (this.kind === 'hopper') this.enabled = !powered;
    }
    if (this.kind === 'tnt' && this.fuse >= 0) { if (this.fuse % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y + 0.9, this.z, 0x888888, 1, 0.05, 0.02, 10); if (--this.fuse <= 0) Carts.explode(this, 1); }
    if (this.kind === 'hopper' && this.enabled) {
      if (this.cooldown > 0) this.cooldown--;
      if (this.cooldown <= 0) {
        // MinecartHopper.suckInItems: from a container above, then item entities in its box
        const be = Carts.asBE(this); const above = containerAt(dim, Math.floor(this.x), Math.floor(this.y) + 1, Math.floor(this.z));
        let moved = false;
        if (above) for (const i of extractSlots(above)) { const s = above.items[i]; if (!s) continue; if (insertInto(be, s, 1, 4) === 1) { s.count--; if (s.count <= 0) above.items[i] = null; markBE(dim, above); moved = true; break; } }
        if (!moved) for (const e of this.game.entities) {
          if (e.type !== 'item' || e.removed || e.dim !== this.dim || e.pickupDelay > 0) continue;
          if (Math.abs(e.x - this.x) > 1 || Math.abs(e.z - this.z) > 1 || e.y < this.y - 0.5 || e.y > this.y + 1.2) continue;
          const n = insertInto(be, e.stack, e.stack.count, 4); if (n > 0) { e.stack.count -= n; if (e.stack.count <= 0) e.removed = true; moved = true; }
        }
        if (moved) this.cooldown = 4;
      }
    }
    return r;
  };
  // hoppers pull from and push into cart containers over and under them
  const pull = Hoppers.pull;
  Hoppers.pull = function (game, dim, be) {
    if (containerAt(dim, be.x, be.y + 1, be.z)) return pull.call(this, game, dim, be);
    const c = Carts.near(game, dim.id, be.x, be.y + 1, be.z);
    if (c) { const src = Carts.asBE(c); for (const i of extractSlots(src)) { const s = src.items[i]; if (!s) continue; if (insertInto(be, s, 1, 4) === 1) { s.count--; if (s.count <= 0) src.items[i] = null; return true; } } return false; }
    return pull.call(this, game, dim, be);
  };
  const push = Hoppers.push;
  Hoppers.push = function (dim, be, f) {
    const d = f === 4 ? 4 : f; const tx = be.x + DIRS[d][0], ty = be.y + DIRS[d][1], tz = be.z + DIRS[d][2];
    if (!containerAt(dim, tx, ty, tz)) {
      const c = Carts.near(BlockLogic.game || Game.instance, dim.id, tx, ty, tz);
      if (c) { const t = Carts.asBE(c); for (let i = 0; i < be.items.length; i++) { const s = be.items[i]; if (!s) continue; if (insertInto(t, s, 1, d) === 1) { s.count--; if (s.count <= 0) be.items[i] = null; return true; } } return false; }
    }
    return push.call(this, dim, be, f);
  };
  // comparators read a cart on a detector rail (DetectorRailBlock.getAnalogOutputSignal)
  // saving
  const se = Game.prototype.serializeEntity;
  Game.prototype.serializeEntity = function (e) { const s = se.call(this, e); if (s && e.type === 'minecart' && e.kind) { s.k = e.kind; if (e.items) s.it = e.items; if (e.fuse >= 0) s.fu = e.fuse; } return s; };
  const ss = Game.prototype.spawnSavedEntities;
  Game.prototype.spawnSavedEntities = function (d, list) {
    const n0 = this.entities.length; ss.call(this, d, list);
    const carts = this.entities.slice(n0).filter(e => e.type === 'minecart'); let k = 0;
    for (const s of list) if (s && s.t === 'minecart') { const c = carts[k++]; if (c && s.k && CART_KINDS[s.k]) { Carts.setKind(c, s.k); if (s.it) c.items = s.it.map(x => x && ITEMS[x.id] ? x : null); if (s.fu >= 0) c.fuse = s.fu; } }
  };
  // drawing the block inside (MinecartRenderer.renderMinecartContents: 0.75 size, raised 6/16)
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const gl = r.gl; const cam = fr.cam;
      for (const e of this.entities) {
        if (e.type !== 'minecart' || !e.kind || e.removed || e.dim !== fr.dim) continue;
        const x = lerp(e.px, e.x, partial), y = lerp(e.py, e.y, partial), z = lerp(e.pz, e.z, partial);
        const L = this.dim.getLight(Math.floor(x), Math.floor(y + 0.5), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
        const im = r.itemMesh(CART_KINDS[e.kind].block); let yw = e.yaw, py = e.pyaw; while (yw - py > Math.PI) py += Math.PI * 2; while (py - yw > Math.PI) py -= Math.PI * 2; yw = lerp(py, yw, partial);
        const m = M4.create(); M4.ry(m, yw); M4.rz(m, e.pitch || 0); M4.t(m, 0, 0.375 + 0.375 * 0.5 - 0.0625, 0);
        let sc = 0.75; if (e.kind === 'tnt' && e.fuse >= 0 && e.fuse < 10) sc *= 1 + (1 - e.fuse / 10) * 0.3;
        if (im.vim) { applyDisplay(m, {}, false); M4.s(m, sc * im.scale, sc * im.scale, sc * im.scale); } else M4.s(m, sc * (im.scale || 1), sc * (im.scale || 1), sc * (im.scale || 1));
        r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE);
        r.drawCached(im, [x - cam.x, y - cam.y, z - cam.z], m, (e.kind === 'tnt' && e.fuse >= 0 && (e.fuse / 5 | 0) % 2 === 0) ? [1, 1] : light); gl.enable(gl.CULL_FACE);
      }
    } catch (er) { if (!this._mcErr) { this._mcErr = true; console.warn('minecart contents', er); } }
    return out;
  };
  // the screens close if the cart moves away
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); const b = UI.data && UI.data.be; if (b && b.cart && this.player && (b.cart.removed || b.cart.distTo(this.player) > 8)) UI.close(); return r; };
})();
