// ===== Brewing: potions (drinkable, splash, lingering), the brewing stand, tipped arrows, effects on mobs, cauldrons =====
// Follows PotionBrewing.addVanillaMixes, the Potions registry (effect, duration, amplifier), ThrownSplashPotion /
// ThrownLingeringPotion / AreaEffectCloud, BrewingStandBlockEntity and the cauldron interactions (CauldronInteraction).

// ---------- effects added in 1.21 and the effect colours (MobEffect colour, used for potion tints and particles) ----------
Object.assign(EFFECTS, {
  wind_charged: { name: 'Wind Charged' }, weaving: { name: 'Weaving' }, oozing: { name: 'Oozing' }, infested: { name: 'Infested' },
});
const EFFECT_COLOR = {
  speed: 0x33EBFF, slowness: 0x8BAFE0, haste: 0xD9C043, mining_fatigue: 0x4A4217, strength: 0xFFC700, instant_health: 0xF82423, instant_damage: 0xA9656A,
  jump_boost: 0xFDFF84, nausea: 0x551D4A, regeneration: 0xCD5CAB, resistance: 0x9146F0, fire_resistance: 0xFF9900, water_breathing: 0x98DAC0,
  invisibility: 0xF6F6F6, blindness: 0x1F1F23, night_vision: 0xC2FF66, hunger: 0x587653, weakness: 0x484D48, poison: 0x87A363, wither: 0x736156,
  health_boost: 0xF87D23, absorption: 0x2552A5, saturation: 0xF82423, levitation: 0xCEFFFF, slow_falling: 0xF3CFB9, glowing: 0x94A061, luck: 0x59C106,
  wind_charged: 0xBDC9FF, weaving: 0x78695A, oozing: 0x99FFA3, infested: 0x8C9B8C,
};
const UNDEAD = new Set(['zombie', 'skeleton', 'drowned', 'wither_skeleton', 'zombie_villager', 'zombified_piglin', 'phantom', 'zoglin', 'husk', 'stray', 'skeleton_horse', 'zombie_horse', 'wither']);
const undeadMob = (m) => !!m && !m.isPlayer && UNDEAD.has(m.mobType);
const WATER_COLOR = 0x385DC6; // PotionContents.BASE_POTION_COLOR (-13083194)

// ---------- the potions (Potions): [effect, duration ticks, amplifier] ----------
const POTIONS = {
  water: [], mundane: [], thick: [], awkward: [],
  night_vision: [['night_vision', 3600, 0]], long_night_vision: [['night_vision', 9600, 0]],
  invisibility: [['invisibility', 3600, 0]], long_invisibility: [['invisibility', 9600, 0]],
  leaping: [['jump_boost', 3600, 0]], long_leaping: [['jump_boost', 9600, 0]], strong_leaping: [['jump_boost', 1800, 1]],
  fire_resistance: [['fire_resistance', 3600, 0]], long_fire_resistance: [['fire_resistance', 9600, 0]],
  swiftness: [['speed', 3600, 0]], long_swiftness: [['speed', 9600, 0]], strong_swiftness: [['speed', 1800, 1]],
  slowness: [['slowness', 1800, 0]], long_slowness: [['slowness', 4800, 0]], strong_slowness: [['slowness', 400, 3]],
  turtle_master: [['slowness', 400, 3], ['resistance', 400, 2]], long_turtle_master: [['slowness', 800, 3], ['resistance', 800, 2]], strong_turtle_master: [['slowness', 400, 5], ['resistance', 400, 3]],
  water_breathing: [['water_breathing', 3600, 0]], long_water_breathing: [['water_breathing', 9600, 0]],
  healing: [['instant_health', 1, 0]], strong_healing: [['instant_health', 1, 1]],
  harming: [['instant_damage', 1, 0]], strong_harming: [['instant_damage', 1, 1]],
  poison: [['poison', 900, 0]], long_poison: [['poison', 1800, 0]], strong_poison: [['poison', 432, 1]],
  regeneration: [['regeneration', 900, 0]], long_regeneration: [['regeneration', 1800, 0]], strong_regeneration: [['regeneration', 450, 1]],
  strength: [['strength', 3600, 0]], long_strength: [['strength', 9600, 0]], strong_strength: [['strength', 1800, 1]],
  weakness: [['weakness', 1800, 0]], long_weakness: [['weakness', 4800, 0]],
  luck: [['luck', 6000, 0]],
  slow_falling: [['slow_falling', 1800, 0]], long_slow_falling: [['slow_falling', 4800, 0]],
  wind_charged: [['wind_charged', 3600, 0]], weaving: [['weaving', 3600, 0]], oozing: [['oozing', 3600, 0]], infested: [['infested', 3600, 0]],
};
const POTION_ITEMS = ['potion', 'splash_potion', 'lingering_potion', 'tipped_arrow'];
const Potion = {
  base(p) { return String(p || 'water').replace(/^(long|strong)_/, ''); },
  of(s) { if (!s) return 'water'; if (s.potion && POTIONS[s.potion]) return s.potion; return s.id === 'splash_potion' ? 'weakness' : 'water'; }, // old saves: the creative splash potion was Weakness
  effects(p) { return POTIONS[p] || []; },
  // PotionContents.getColorOptional: effect colours weighted by amplifier + 1
  color(p) {
    const L = this.effects(p); if (!L.length) return WATER_COLOR;
    let r = 0, g = 0, b = 0, n = 0;
    for (const [id, , amp] of L) { const c = EFFECT_COLOR[id] || 0x7f7f7f; const k = amp + 1; r += ((c >> 16) & 255) * k; g += ((c >> 8) & 255) * k; b += (c & 255) * k; n += k; }
    return (Math.floor(r / n) << 16) | (Math.floor(g / n) << 8) | Math.floor(b / n);
  },
  stack(id, potion, n = 1) { return makeStack(id, n, { potion }); },
  isBottle(s) { return !!s && (s.id === 'potion' || s.id === 'splash_potion' || s.id === 'lingering_potion'); },
};
// English fallbacks when the pack's language file is missing (item.minecraft.potion.effect.*)
const POTION_EN = { water: 'Water Bottle', mundane: 'Mundane Potion', thick: 'Thick Potion', awkward: 'Awkward Potion', turtle_master: 'Potion of the Turtle Master' };
function potionName(id, potion) {
  const b = Potion.base(potion); const kind = id === 'potion' ? 'potion' : id;
  const k = 'item.minecraft.' + kind + '.effect.' + b; const t = Tr(k); if (t !== k) return t;
  const plain = (POTION_EN[b] || 'Potion of ' + titleCase(b)).replace(/^Potion of /, '');
  if (id === 'tipped_arrow') return b === 'water' ? 'Arrow of Splashing' : /^(mundane|thick|awkward)$/.test(b) ? 'Tipped Arrow' : 'Arrow of ' + plain.replace(/^the /, 'the ');
  const pre = id === 'splash_potion' ? 'Splash ' : id === 'lingering_potion' ? 'Lingering ' : '';
  if (b === 'water') return pre + 'Water Bottle';
  if (/^(mundane|thick|awkward)$/.test(b)) return pre + POTION_EN[b];
  return pre + 'Potion of ' + plain;
}
function effectDisplay(id, amp) {
  const k = 'effect.minecraft.' + id; let n = Tr(k); if (n === k) n = (EFFECTS[id] && EFFECTS[id].name) || titleCase(id);
  if (amp > 0) { const pk = 'potion.potency.' + amp; const lv = Tr(pk); n += ' ' + (lv !== pk ? lv : ['I', 'II', 'III', 'IV', 'V', 'VI'][amp] || String(amp + 1)); }
  return n;
}
function ticksToClock(t) { const s = Math.max(0, Math.floor(t / 20)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); }

// ---------- items ----------
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { delete ITEMS[id].throwable; Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; if (look) ITEM_LOOK[id] = look; return ITEMS[id]; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('potion', { maxStack: 1, potionItem: true, hidden: true }, ['bucket', '#385dc6', '#d0e8f0', '#8aa8b8'], 'Potion');
  add('splash_potion', { maxStack: 1, potionItem: true, hidden: true }, ['egg', '#385dc6', '#d0e8f0', '#8aa8b8'], 'Splash Potion');
  add('lingering_potion', { maxStack: 1, potionItem: true, hidden: true }, ['egg', '#385dc6', '#e0d0f0', '#8a88b8'], 'Lingering Potion');
  add('tipped_arrow', { maxStack: 64, potionItem: true, hidden: true }, ['stick', '#8a6a4a', '#c0c0c0', '#4a3a2a', '#385dc6'], 'Tipped Arrow');
  add('fermented_spider_eye', {}, ['egg', '#8a3a3a', '#d87a6a', '#4a1a1a'], 'Fermented Spider Eye');
  add('turtle_helmet', { maxStack: 1, armor: { slot: 0, points: 2, toughness: 0 }, durability: 275 }, ['helmet', '#4a9a3a', '#7ac85a', '#2a5a20'], 'Turtle Shell');
  if (!RECIPES.some(r => r.out === 'fermented_spider_eye')) shapeless('fermented_spider_eye', 1, ['spider_eye', 'brown_mushroom', 'sugar']);
  if (!RECIPES.some(r => r.out === 'glistering_melon_slice') && ITEMS.glistering_melon_slice) shaped('glistering_melon_slice', 1, ['NNN', 'NMN', 'NNN'], { N: 'gold_nugget', M: 'melon_slice' });
  if (!RECIPES.some(r => r.out === 'golden_carrot') && ITEMS.golden_carrot) shaped('golden_carrot', 1, ['NNN', 'NCN', 'NNN'], { N: 'gold_nugget', C: 'carrot' });
  if (!RECIPES.some(r => r.out === 'turtle_helmet')) shaped('turtle_helmet', 1, ['SSS', 'S S'], { S: 'turtle_scute' });
  if (!RECIPES.some(r => r.out === 'slime_block')) { shaped('slime_block', 1, ['SSS', 'SSS', 'SSS'], { S: 'slime_ball' }); shapeless('slime_ball', 9, ['slime_block']); }
  if (typeof repairMaterial === 'function') { const rm = repairMaterial; repairMaterial = function (id) { if (id === 'turtle_helmet') return 'turtle_scute'; return rm(id); }; }
  // creative inventory: one entry per potion (vanilla CreativeModeTabs.generatePotionEffectTypes); the base items stay hidden
  const order = Object.keys(POTIONS).filter(k => k !== 'luck' || true);
  for (const [id, tab] of [['potion', 'food'], ['splash_potion', 'food'], ['lingering_potion', 'food'], ['tipped_arrow', 'combat']]) {
    for (const pt of order) {
      if (id === 'tipped_arrow' && pt === 'water') continue;
      const k = id + '|' + pt; ITEMS[k] = { id: k, name: potionName(id, pt), maxStack: ITEMS[id].maxStack, tex: id, variantOf: id, potion: pt, ctab: tab }; ITEM_ORDER.push(k);
    }
  }
  const ms = makeStack;
  makeStack = function (id, count = 1, extra) { const d = ITEMS[id]; if (d && d.variantOf) return ms(d.variantOf, count, Object.assign({ potion: d.potion }, extra || {})); return ms(id, count, extra); };
  if (typeof creativeTabsOf === 'function') { const ct = creativeTabsOf; creativeTabsOf = function (id) { const d = ITEMS[id]; if (d && d.variantOf) return [d.ctab]; return ct(id); }; }
  const si = sameItem; sameItem = function (a, b) { return si(a, b) && (POTION_ITEMS.includes(a.id) ? Potion.of(a) === Potion.of(b) : true); };
  const iname = itemName; itemName = function (id, stack) {
    if (stack && stack.name) return stack.name;
    const d = ITEMS[id]; if (d && d.variantOf) return potionName(d.variantOf, d.potion);
    if (POTION_ITEMS.includes(id)) return potionName(id, Potion.of(stack || { id }));
    return iname(id, stack);
  };
})();

// ---------- item tint: the potion overlay / arrow head take the potion colour (ItemTintSource "potion") ----------
function potionTintKey(s) { return s && POTION_ITEMS.includes(s.id) ? 'pt' + Potion.color(Potion.of(s)) : null; }
(function () {
  const smk = stackMeshKey;
  stackMeshKey = function (s) { const k = potionTintKey(s); return k || smk(s); };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (!key || !/^pt\d+$/.test(key) || !POTION_ITEMS.includes(id)) return vg.call(this, id, ctx, key);
    const ck = id + '|' + key; if (this.cache.has(ck)) return this.cache.get(ck);
    const base = vg.call(this, id); if (!base) return base;
    const col = parseInt(key.slice(2)); const tint = (i) => i === 0 ? col : base.tint(i);
    const quads = this.extrude(VModel.resolve(base.model), tint); for (const q of quads) { q.layer = VTex.layerOf(q.tex); if (q.color === undefined) q.color = q.tint >= 0 ? tint(q.tint) : 0xFFFFFF; }
    const r = Object.assign({}, base, { quads, tint }); this.cache.set(ck, r); return r;
  };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    const k = potionTintKey(s); if (!k) return fs.call(this, s);
    const ck = s.id + '|' + k; let c = this.cache.get(ck); if (c) return c;
    const im = VM.enabled ? VItemModels.get(s.id, null, k) : null;
    if (im && im.generated) c = VIcons.sprite(im);
    else { c = document.createElement('canvas'); c.width = c.height = this.S || 32; const x = c.getContext('2d'); x.drawImage(Icons.get(s.id), 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.5; x.fillStyle = '#' + Potion.color(Potion.of(s)).toString(16).padStart(6, '0'); x.fillRect(0, c.height * 0.4, c.width, c.height * 0.6); }
    this.cache.set(ck, c); return c;
  };
  // the creative grid asks for icons by id: a potion variant draws as its stack
  const ig = Icons.get;
  Icons.get = function (id) { const d = ITEMS[id]; if (d && d.variantOf) return Icons.forStack(makeStack(id, 1)); return ig.call(this, id); };
  // meshes for thrown potions: "splash_potion#pt<colour>"
  const im = Renderer.prototype.itemMesh;
  Renderer.prototype.itemMesh = function (id, ctx, key) { if (typeof id === 'string' && id.includes('#')) { const [a, b] = id.split('#'); return im.call(this, a, ctx, b); } return im.call(this, id, ctx, key); };
})();

// ---------- tooltips (PotionContents.addPotionTooltip) ----------
(function () {
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (!POTION_ITEMS.includes(s.id)) return L;
    const p = Potion.of(s); const eff = Potion.effects(p); const scale = s.id === 'lingering_potion' ? 0.25 : s.id === 'tipped_arrow' ? 0.125 : 1;
    if (!eff.length) { const k = 'effect.none'; L.push({ text: Tr(k) !== k ? Tr(k) : 'No Effects', color: '#aaaaaa' }); return L; }
    const mods = [];
    for (const [id, dur, amp] of eff) {
      const good = !!(EFFECTS[id] && EFFECTS[id].good); let t = effectDisplay(id, amp);
      if (!(EFFECTS[id] && EFFECTS[id].instant)) t += ' (' + ticksToClock(Math.max(1, Math.floor(dur * scale))) + ')';
      L.push({ text: t, color: good ? '#5555ff' : '#ff5555' });
      const lv = amp + 1;
      if (id === 'speed') mods.push(['+' + (20 * lv) + '%', 'attribute.name.movement_speed', 'Speed', true]);
      if (id === 'slowness') mods.push(['-' + (15 * lv) + '%', 'attribute.name.movement_speed', 'Speed', false]);
      if (id === 'strength') mods.push(['+' + (3 * lv), 'attribute.name.attack_damage', 'Attack Damage', true]);
      if (id === 'weakness') mods.push(['-' + (4 * lv), 'attribute.name.attack_damage', 'Attack Damage', false]);
      if (id === 'resistance') { }
      if (id === 'luck') mods.push(['+' + lv, 'attribute.name.luck', 'Luck', true]);
    }
    if (mods.length) {
      L.push({ text: '' }); const k = 'potion.whenDrank'; L.push({ text: Tr(k) !== k ? Tr(k) : 'When Applied:', color: '#aa00aa' });
      for (const [v, ak, fb, good] of mods) { const n = Tr(ak) !== ak ? Tr(ak) : fb; L.push({ text: v + ' ' + n, color: good ? '#5555ff' : '#ff5555' }); }
    }
    return L;
  };
})();

// ---------- applying effects: players use Game.addEffect; mobs get their own small effect map ----------
const MobFx = {
  add(m, id, dur, amp, source) {
    if (!m || m.dead) return;
    if (m.isPlayer) { if (m.creative && EFFECTS[id] && !EFFECTS[id].good && !EFFECTS[id].instant) return; m.game.addEffect(m, id, dur, amp); return; }
    if (id === 'instant_health' || id === 'instant_damage') { this.instant(m, id, amp, 1, source); return; }
    if (EFFECTS[id] && EFFECTS[id].instant) return;
    if (id === 'poison' && (undeadMob(m) || m.mobType === 'spider' || m.mobType === 'cave_spider')) return; // undead and spiders ignore poison
    if (id === 'regeneration' && undeadMob(m)) return;
    m.effects = m.effects || {}; const cur = m.effects[id];
    if (!cur || cur.amp < amp || (cur.amp === amp && cur.dur < dur)) m.effects[id] = { amp, dur };
    if (id === 'weakness') m.weakness = Math.max(m.weakness || 0, dur); // zombie villager curing reads this
  },
  // InstantenousMobEffect.applyInstantenousEffect (undead swap healing and harming)
  instant(t, id, amp, prox, source) {
    const heal = (id === 'instant_health') !== undeadMob(t);
    if (heal) { const n = Math.floor(prox * (4 << amp) + 0.5); if (n <= 0) return; if (t.isPlayer) t.heal(n); else t.health = Math.min(t.maxHp || t.T.hp, t.health + n); }
    else { const n = Math.floor(prox * (6 << amp) + 0.5); if (n <= 0) return; if (t.isPlayer) t.hurt(n, 'magic', true, source); else t.hurt(n, source, 'magic'); }
  },
  apply(t, potion, scale, prox, source) {
    for (const [id, dur, amp] of Potion.effects(potion)) {
      if (EFFECTS[id] && EFFECTS[id].instant) { if (id === 'instant_health' || id === 'instant_damage') this.instant(t, id, amp, prox, source); else if (t.isPlayer) t.game.addEffect(t, id, 1, amp); continue; }
      const d = Math.floor(dur * scale * prox + 0.5); if (d > 20) this.add(t, id, d, amp, source);
    }
  },
  level(m, id) { const e = m.effects && m.effects[id]; return e ? e.amp + 1 : 0; },
};
// effects that act on death or when hurt, for players and mobs (WindChargedMobEffect, WeavingMobEffect, OozingMobEffect, InfestedMobEffect)
const DeathFx = {
  has(e, id) { return !!(e.effects && e.effects[id]); },
  onDeath(e) {
    const g = e.game; if (!g || !e.effects) return;
    if (this.has(e, 'wind_charged')) { const w = Object.create(WindCharge.prototype); Object.assign(w, { game: g, dim: e.dim, x: e.x, y: e.y + e.h * 0.5, z: e.z, breeze: true, removed: false }); try { w.burst(); } catch (er) { console.warn('wind charged', er); } }
    if (this.has(e, 'weaving')) {
      const dim = g.world.dims[e.dim]; const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z); const cand = [];
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) cand.push([bx + x, by + y, bz + z]);
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      let n = 2 + Math.floor(Math.random() * 2);
      for (const [x, y, z] of cand) { if (n <= 0) break; if ((dim.getBlock(x, y, z) & ID_MASK) !== 0) continue; if (!B_SOLID[dim.getBlock(x, y - 1, z) & ID_MASK] && Math.random() < 0.5) continue; dim.setBlock(x, y, z, mkb(BID.cobweb, 0)); n--; }
      g.sound.play('entity.generic.splash', [e.x, e.y, e.z], 0.2, 1.4, 'neutral');
    }
    if (this.has(e, 'oozing')) {
      let near = 0; for (const s of g.entities) if (s.isMob && s.mobType === 'slime' && !s.dead && s.dim === e.dim && s.distTo(e) < 2) near++;
      const n = Math.min(2, Math.max(0, 24 - near)); // the max_entity_cramming limit
      for (let i = 0; i < n; i++) { const s = new Mob(g, e.dim, e.x + (Math.random() - 0.5) * 0.5, e.y + 0.3, e.z + (Math.random() - 0.5) * 0.5, 'slime'); slimeSetSize(s, 2); g.addEntity(s); }
    }
  },
  onHurt(e) {
    if (!this.has(e, 'infested') || Math.random() >= 0.1) return;
    const g = e.game; const n = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) { const s = new Mob(g, e.dim, e.x, e.y + e.h * 0.5, e.z, 'silverfish'); const a = Math.random() * Math.PI * 2; s.vx = Math.cos(a) * 0.2; s.vz = Math.sin(a) * 0.2; s.vy = 0.2; g.addEntity(s); }
  },
};
(function () {
  // mob effects tick: damage over time, healing, movement, particles
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    const r = mt.call(this);
    const E = this.effects; if (!E || this.dead) return r;
    for (const id in E) {
      const e = E[id];
      if (id === 'poison') { const iv = Math.max(1, 25 >> e.amp); if (e.dur % iv === 0 && this.health > 1) this.hurt(1, null, 'magic'); }
      if (id === 'wither') { const iv = Math.max(1, 40 >> e.amp); if (e.dur % iv === 0) this.hurt(1, null, 'wither'); }
      if (id === 'regeneration') { const iv = Math.max(1, 50 >> e.amp); if (e.dur % iv === 0) this.health = Math.min(this.maxHp || this.T.hp, this.health + 1); }
      if (id === 'levitation') { this.vy += (0.05 * (e.amp + 1) - this.vy) * 0.2; this.fallDistance = 0; }
      if (id === 'slow_falling' && this.vy < -0.08) { this.vy = -0.08; this.fallDistance = 0; }
      if (id === 'fire_resistance' && this.fireTicks > 0 && !this.inLava) this.fireTicks = Math.min(this.fireTicks, 1);
      if (--e.dur <= 0) delete E[id];
    }
    if (this.age % 5 === 0 && !(E.invisibility)) { const ids = Object.keys(E); if (ids.length) { const c = EFFECT_COLOR[ids[Math.floor(Math.random() * ids.length)]] || 0x8080ff; this.game.particles.colored(this.dim, this.x, this.y + Math.random() * this.h, this.z, c, 1, this.w, 0.02, 16, -0.002); } }
    return r;
  };
  // speed and slowness scale the walking speed (MOVEMENT_SPEED modifiers: +20% / -15% per level)
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () { const r = ai.apply(this, arguments); if (this.effects && this.moveSpeed > 0) { const k = (1 + 0.2 * MobFx.level(this, 'speed')) * Math.max(0, 1 - 0.15 * MobFx.level(this, 'slowness')); this.moveSpeed *= k; } return r; };
  const mh = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) {
    if (this.effects && this.effects.fire_resistance && (kind === 'fire' || kind === 'lava' || kind === 'in_fire' || kind === 'hot_floor')) return false;
    if (this.effects && this.effects.resistance && kind !== 'void') amount *= Math.max(0, 1 - 0.2 * MobFx.level(this, 'resistance'));
    const r = mh.call(this, amount, attacker, kind);
    if (r && !this.dead) DeathFx.onHurt(this);
    return r;
  };
  const md = Mob.prototype.die;
  Mob.prototype.die = function (attacker, kind) { const r = md.call(this, attacker, kind); try { DeathFx.onDeath(this); } catch (e) { console.warn('death effects', e); } return r; };
  // invisible mobs are not drawn
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) { if (e && e.isMob && e.effects && e.effects.invisibility) return; return rm.call(this, e, x, y, z, fr, partial, light); };
  // players: the 1.21 effects on death and when hurt
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function () { const r = ph.apply(this, arguments); if (r && !this.dead) DeathFx.onHurt(this); return r; };
  const od = Game.prototype.onPlayerDeath;
  if (od) Game.prototype.onPlayerDeath = function () { try { DeathFx.onDeath(this.player); } catch (e) { console.warn('death effects', e); } return od.apply(this, arguments); };
  // the Turtle Shell gives Water Breathing for 10 seconds after the head leaves the water (TurtleHelmet / ItemStack.inventoryTick)
  const pt = Player.prototype.tick;
  Player.prototype.tick = function () {
    const r = pt.apply(this, arguments);
    if (this.armor && this.armor[0] && this.armor[0].id === 'turtle_helmet' && !this.eyeInWater && this.game) { const cur = this.effects.water_breathing; if (!cur || (cur.dur !== -1 && cur.dur < 200)) this.effects.water_breathing = { amp: 0, dur: 200, ambient: true }; }
    return r;
  };
})();

// ---------- drinking (PotionItem: 32 ticks, the bottle comes back) ----------
(function () {
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const p = this.player;
    if (stack && stack.id === 'potion') { this.eating = { hand, t: 0, total: 32, id: 'potion', drink: true, potionDrink: true }; return true; }
    if (stack && (stack.id === 'splash_potion' || stack.id === 'lingering_potion')) {
      // ThrowablePotionItem: shot at 0.5 velocity, 20 degrees above the look direction
      const ey = p.y + p.eyeHeight() - 0.1; const ptc = p.pitch + 20 * RAD;
      const fx = -Math.sin(p.yaw) * Math.cos(ptc), fy = Math.sin(ptc), fz = -Math.cos(p.yaw) * Math.cos(ptc);
      const t = new Thrown(this, p.dim, p.x, ey, p.z, 'potion_throw', p); t.potion = Potion.of(stack); t.lingering = stack.id === 'lingering_potion'; t.grav = 0.05;
      t.itemId = stack.id + '#pt' + Potion.color(t.potion);
      t.shoot(fx, fy, fz, 0.5, 1); t.vx += p.vx; t.vz += p.vz; if (!p.onGround) t.vy += p.vy;
      this.addEntity(t); this.sound.play(t.lingering ? 'entity.lingering_potion.throw' : 'entity.splash_potion.throw', [p.x, p.y + 1, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    if (stack && stack.id === 'glass_bottle') {
      if (ui.call(this, stack, hit, hand)) return true; // dragon's breath first
      // BottleItem.use: fill from a water source
      const fh = this.raycast(this.reach(), true);
      if (fh && BLOCKS[fh.v & ID_MASK].fluid === 'water') {
        this.sound.play('item.bottle.fill', [p.x, p.y + 1, p.z], 1, 1, 'neutral'); Cauldrons.giveBack(this, hand, Potion.stack('potion', 'water')); return true;
      }
      return false;
    }
    if (stack && stack.id === 'bow' && !p.creative && p.countItem('arrow') <= 0 && Bows.ammo(p)) { this.drawing = { hand, t: 0 }; return true; }
    return ui.call(this, stack, hit, hand);
  };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const e = this.eating; if (!e || !e.potionDrink) return tu.apply(this, arguments);
    const p = this.player; if (this.useCooldown > 0) this.useCooldown--; p.usingItem = true;
    const st = e.hand === 'main' ? p.heldStack() : p.offhand;
    if (!st || st.id !== 'potion' || !this.mouse.r) { this.eating = null; p.usingItem = false; return; }
    e.t++;
    if (e.t % 4 === 0 && e.t > 6) this.sound.play('entity.generic.drink', [p.x, p.y + 1, p.z], 0.5, Math.random() * 0.1 + 0.9, 'player');
    if (e.t >= e.total) {
      for (const [id, dur, amp] of Potion.effects(Potion.of(st))) this.addEffect(p, id, dur, amp);
      if (!p.creative) { if (st.count > 1) { st.count--; const b = makeStack('glass_bottle', 1); if (p.give(b) > 0) this.throwItem(b); } else { if (e.hand === 'main') p.inv[p.selected] = makeStack('glass_bottle', 1); else p.offhand = makeStack('glass_bottle', 1); } }
      this.eating = null; this.useCooldown = 4; p.usingItem = false;
    }
  };
})();

// ---------- thrown potions: splash and lingering ----------
class PotionCloud extends AreaCloud {
  // AreaEffectCloud from ThrownLingeringPotion: radius 3, shrinks to nothing over 30 s, -0.5 radius per entity affected
  constructor(game, dim, x, y, z, potion, owner) { super(game, dim, x, y, z, 3, 600, -3 / 600, owner, 10); this.type = 'potion_cloud'; this.potion = potion; this.color = Potion.color(potion); }
  tick() {
    this.age++; const g = this.game;
    if (this.age >= this.wait + this.duration) { this.removed = true; return; }
    const waiting = this.age < this.wait;
    if (!waiting) { this.radius += this.perTick; if (this.radius < 0.5) { this.removed = true; return; } }
    const n = waiting ? 2 : Math.ceil(Math.PI * this.radius * this.radius * 0.5);
    for (let i = 0; i < Math.min(n, 30); i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.radius; g.particles.colored(this.dim, this.x + Math.cos(a) * r, this.y + 0.1, this.z + Math.sin(a) * r, this.color, 1, 0.05, 0.01, 18, -0.0005); }
    if (waiting || this.age % 5 !== 0 || !Potion.effects(this.potion).length) return;
    for (const e of g.livingEntitiesNear(this.dim, this.x, this.y, this.z, this.radius + 1)) {
      if (e.isDragonPart || e.type === 'end_crystal') continue;
      const k = e.isPlayer ? 'p' + (e.netId || e.name || 'local') : e.eid; if ((this.victims[k] || -1) > this.age) continue;
      if ((e.x - this.x) ** 2 + (e.z - this.z) ** 2 > this.radius * this.radius) continue;
      const bb = e.aabb(); if (bb[1] > this.y + 0.5 || bb[4] < this.y) continue;
      this.victims[k] = this.age + 20;
      for (const [id, dur, amp] of Potion.effects(this.potion)) {
        if (EFFECTS[id] && EFFECTS[id].instant) { if (id === 'instant_health' || id === 'instant_damage') MobFx.instant(e, id, amp, 0.5, this.owner); continue; }
        MobFx.add(e, id, Math.max(1, Math.floor(dur / 4)), amp, this.owner);
      }
      this.radius -= 0.5; if (this.radius < 0.5) { this.removed = true; return; }
    }
  }
}
(function () {
  const imp = Thrown.prototype.impact;
  Thrown.prototype.impact = function (e) {
    if (this.kind !== 'potion_throw') return imp.call(this, e);
    const g = this.game; this.removed = true; const col = Potion.color(this.potion);
    // LevelEvent 2002 / 2007: the glass breaks, coloured particles burst out
    g.sound.play('entity.splash_potion.break', [this.x, this.y, this.z], 1, Math.random() * 0.1 + 0.9, 'neutral');
    g.particles.colored(this.dim, this.x, this.y, this.z, col, 40, 1.5, 0.15, 25, -0.002);
    g.particles.colored(this.dim, this.x, this.y, this.z, 0xd8e8f0, 8, 0.3, 0.1, 14);
    if (this.potion === 'water') { PotionSplash.water(this, e); return; }
    if (this.lingering) { g.addEntity(new PotionCloud(g, this.dim, this.x, this.y, this.z, this.potion, this.owner)); return; }
    for (const t of g.livingEntitiesNear(this.dim, this.x, this.y, this.z, 6)) {
      if (t.isDragonPart || t.type === 'end_crystal') continue;
      const d2 = (t.x - this.x) ** 2 + (t.y + t.h / 2 - this.y) ** 2 + (t.z - this.z) ** 2; if (d2 >= 16) continue;
      const prox = t === e ? 1 : 1 - Math.sqrt(d2) / 4;
      MobFx.apply(t, this.potion, 1, prox, this.owner);
    }
  };
})();
const PotionSplash = {
  // ThrownSplashPotion.applyWater: put out fires and burning entities; water hurts endermen and blazes
  water(t, hit) {
    const g = t.game; const dim = g.world.dims[t.dim];
    for (const e of g.livingEntitiesNear(t.dim, t.x, t.y, t.z, 5)) {
      if (Math.abs(e.x - t.x) > 4 || Math.abs(e.z - t.z) > 4 || Math.abs(e.y - t.y) > 2.5) continue;
      if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 + (e.z - t.z) ** 2 >= 16) continue;
      if (e.fireTicks > 0) e.fireTicks = 0;
      if (e.isMob && (e.mobType === 'enderman' || e.mobType === 'blaze')) e.hurt(1, t.owner, 'magic');
    }
    const bx = Math.floor(t.x), by = Math.floor(t.y), bz = Math.floor(t.z);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
      const x = bx + dx, y = by + dy, z = bz + dz; const v = dim.getBlock(x, y, z) & ID_MASK;
      if (v === BID.fire || (BID.soul_fire !== undefined && v === BID.soul_fire)) { dim.setBlock(x, y, z, 0); g.sound.at('block.fire.extinguish', x, y, z, 0.5, 2.6); }
      else if (BID.campfire !== undefined && v === BID.campfire) { const m = dim.getBlock(x, y, z) >>> META_SHIFT; if (m & 4) dim.setBlock(x, y, z, mkb(v, m & ~4)); }
    }
  },
};

// ---------- tipped arrows: shot from bows, the effect at 1/8 duration on hit (Arrow.doPostHurtEffects) ----------
const Bows = {
  // Player.getProjectile: offhand first, then the hotbar and inventory in order
  ammo(p) {
    const ok = (s) => s && (s.id === 'arrow' || s.id === 'tipped_arrow') && s.count > 0;
    if (ok(p.offhand)) return { s: p.offhand, slot: 'off' };
    for (let i = 0; i < p.inv.length; i++) if (ok(p.inv[i])) return { s: p.inv[i], slot: i };
    return null;
  },
};
(function () {
  let curArrow = null;
  const rel = Game.prototype.releaseUse;
  Game.prototype.releaseUse = function () {
    const p = this.player; if (!p || !this.drawing) return rel.apply(this, arguments);
    const am = p.creative ? (p.offhand && p.offhand.id === 'tipped_arrow' ? { s: p.offhand, slot: 'off' } : null) : Bows.ammo(p);
    if (!am || am.s.id !== 'tipped_arrow') return rel.apply(this, arguments);
    // the same as the bow release in the game, with the tipped arrow taken from the chosen slot
    const d = this.drawing; this.drawing = null;
    let f = d.t / 20; f = (f * f + f * 2) / 3; if (f > 1) f = 1; if (f < 0.1) { this.eating = null; return; }
    const bow = p.heldStack(); const inf = false; // Infinity never applies to tipped arrows
    const potion = Potion.of(am.s);
    if (!p.creative) { am.s.count--; if (am.s.count <= 0) { if (am.slot === 'off') p.offhand = null; else p.inv[am.slot] = null; } }
    const [dx, dy, dz] = this.lookDir(); const sp = f * 3; const pw = enchLevel(bow, 'power');
    const a = new Arrow(this, p.dim, p.x, p.y + p.eyeHeight() - 0.1, p.z, dx * sp + p.vx, dy * sp + (p.onGround ? 0 : p.vy), dz * sp + p.vz, p, 2 + (pw ? 0.5 * pw + 0.5 : 0));
    a.punch = enchLevel(bow, 'punch'); a.flame = enchLevel(bow, 'flame') > 0; a.crit = f >= 1; a.pickup = !p.creative && !inf; a.potion = potion;
    this.addEntity(a);
    this.sound.play('entity.arrow.shoot', [p.x, p.y + 1, p.z], 1, 1 / (Math.random() * 0.4 + 1.2) + f * 0.5, 'player');
    this.damageHeld(1); this.eating = null;
  };
  const at = Arrow.prototype.tick;
  Arrow.prototype.tick = function () {
    if (!this.potion) return at.call(this);
    // picking up gives the tipped arrow back
    if (this.stuck && this.pickup) {
      const p = this.game.player;
      if (!p.dead && p.dim === this.dim && Math.abs(p.x - this.x) < 1.2 && Math.abs(p.y + 0.9 - this.y) < 1.5 && Math.abs(p.z - this.z) < 1.2 && p.give(Potion.stack('tipped_arrow', this.potion)) === 0) { this.removed = true; this.game.sound.play('entity.item.pickup', [p.x, p.y, p.z], 0.2, 1.4 + Math.random() * 0.4, 'player'); return; }
    }
    const pk = this.pickup; this.pickup = false; curArrow = this;
    try { at.call(this); } finally { this.pickup = pk; curArrow = null; }
    if (!this.stuck && !this.removed && this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y, this.z, Potion.color(this.potion), 1, 0.05, 0.01, 12, 0);
    // AbstractArrow: a stuck tipped arrow loses its effect after 600 ticks... the particles stop (inGroundTime); kept simple
  };
  const hitWith = (t, r) => { if (r && curArrow && curArrow.potion && !t.dead) for (const [id, dur, amp] of Potion.effects(curArrow.potion)) MobFx.add(t, id, Math.max(1, Math.floor(dur / 8)), amp, curArrow.shooter); };
  const mh = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) { const r = mh.call(this, amount, attacker, kind); if (kind === 'arrow') hitWith(this, r); return r; };
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source) { const r = ph.apply(this, arguments); if (source === 'arrow') hitWith(this, r); return r; };
  // TippedArrowRecipe: eight arrows around a lingering potion
  const sr = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    if (grid.length === 9 && grid[4] && grid[4].id === 'lingering_potion' && grid.every((s, i) => i === 4 || (s && s.id === 'arrow'))) return Potion.stack('tipped_arrow', Potion.of(grid[4]), 8);
    return sr.call(this, grid);
  };
  // multiplayer clients rebuild the cloud
  const nr = netRebuild;
  netRebuild = function (game, cls, f) {
    if (cls !== 'PotionCloud') return nr(game, cls, f);
    const e = Object.create(PotionCloud.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; e.victims = {}; return e;
  };
})();

// ---------- the brewing stand (BrewingStandBlockEntity): bottles 0-2, ingredient 3, fuel 4 ----------
const BREW = {
  mixes: [], containerMixes: [['potion', 'gunpowder', 'splash_potion'], ['splash_potion', 'dragon_breath', 'lingering_potion']],
  add(from, ing, to) { this.mixes.push([from, ing, to]); },
  isIngredient(id) { return this.mixes.some(m => m[1] === id) || this.containerMixes.some(m => m[1] === id); },
  hasMix(bottle, ing) {
    if (!Potion.isBottle(bottle)) return false;
    if (this.containerMixes.some(m => m[0] === bottle.id && m[1] === ing.id)) return true;
    const p = Potion.of(bottle); return this.mixes.some(m => m[0] === p && m[1] === ing.id);
  },
  mix(ing, bottle) {
    if (!Potion.isBottle(bottle)) return bottle;
    const p = Potion.of(bottle);
    const cm = this.containerMixes.find(m => m[0] === bottle.id && m[1] === ing.id); if (cm) return Object.assign({}, bottle, { id: cm[2], potion: p });
    const m = this.mixes.find(m => m[0] === p && m[1] === ing.id); if (m) return Object.assign({}, bottle, { potion: m[2] });
    return bottle;
  },
};
(function () {
  const A = (a, i, b) => BREW.add(a, i, b);
  // PotionBrewing.addVanillaMixes (1.21)
  for (const i of ['glistering_melon_slice', 'ghast_tear', 'rabbit_foot', 'blaze_powder', 'spider_eye', 'sugar', 'magma_cream', 'redstone']) A('water', i, 'mundane');
  A('water', 'glowstone_dust', 'thick'); A('water', 'nether_wart', 'awkward');
  A('awkward', 'breeze_rod', 'wind_charged'); A('awkward', 'slime_block', 'oozing'); A('awkward', 'stone', 'infested'); A('awkward', 'cobweb', 'weaving');
  A('awkward', 'golden_carrot', 'night_vision'); A('night_vision', 'redstone', 'long_night_vision');
  A('night_vision', 'fermented_spider_eye', 'invisibility'); A('long_night_vision', 'fermented_spider_eye', 'long_invisibility'); A('invisibility', 'redstone', 'long_invisibility');
  A('awkward', 'magma_cream', 'fire_resistance'); A('fire_resistance', 'redstone', 'long_fire_resistance');
  A('awkward', 'rabbit_foot', 'leaping'); A('leaping', 'redstone', 'long_leaping'); A('leaping', 'glowstone_dust', 'strong_leaping');
  A('leaping', 'fermented_spider_eye', 'slowness'); A('long_leaping', 'fermented_spider_eye', 'long_slowness');
  A('slowness', 'redstone', 'long_slowness'); A('slowness', 'glowstone_dust', 'strong_slowness');
  A('awkward', 'turtle_helmet', 'turtle_master'); A('turtle_master', 'redstone', 'long_turtle_master'); A('turtle_master', 'glowstone_dust', 'strong_turtle_master');
  A('swiftness', 'fermented_spider_eye', 'slowness'); A('long_swiftness', 'fermented_spider_eye', 'long_slowness');
  A('awkward', 'sugar', 'swiftness'); A('swiftness', 'redstone', 'long_swiftness'); A('swiftness', 'glowstone_dust', 'strong_swiftness');
  A('awkward', 'pufferfish', 'water_breathing'); A('water_breathing', 'redstone', 'long_water_breathing');
  A('awkward', 'glistering_melon_slice', 'healing'); A('healing', 'glowstone_dust', 'strong_healing');
  A('healing', 'fermented_spider_eye', 'harming'); A('strong_healing', 'fermented_spider_eye', 'strong_harming'); A('harming', 'glowstone_dust', 'strong_harming');
  A('poison', 'fermented_spider_eye', 'harming'); A('long_poison', 'fermented_spider_eye', 'harming'); A('strong_poison', 'fermented_spider_eye', 'strong_harming');
  A('awkward', 'spider_eye', 'poison'); A('poison', 'redstone', 'long_poison'); A('poison', 'glowstone_dust', 'strong_poison');
  A('awkward', 'ghast_tear', 'regeneration'); A('regeneration', 'redstone', 'long_regeneration'); A('regeneration', 'glowstone_dust', 'strong_regeneration');
  A('awkward', 'blaze_powder', 'strength'); A('strength', 'redstone', 'long_strength'); A('strength', 'glowstone_dust', 'strong_strength');
  A('water', 'fermented_spider_eye', 'weakness'); A('weakness', 'redstone', 'long_weakness');
  A('awkward', 'phantom_membrane', 'slow_falling'); A('slow_falling', 'redstone', 'long_slow_falling');
})();
const BrewingStands = {
  make(x, y, z) { return { type: 'brewing_stand', x, y, z, items: [null, null, null, null, null], fuel: 0, brewTime: 0, ingId: null }; },
  get(dim, x, y, z) { let be = dim.getBE(x, y, z); if (!be || be.type !== 'brewing_stand') { be = this.make(x, y, z); dim.setBE(x, y, z, be); } if (!be.items || be.items.length < 5) be.items = (be.items || []).concat([null, null, null, null, null]).slice(0, 5); if (be.fuel === undefined) be.fuel = 0; if (be.brewTime === undefined) be.brewTime = 0; return be; },
  canBrew(be) { const ing = be.items[3]; if (!ing || !BREW.isIngredient(ing.id)) return false; for (let i = 0; i < 3; i++) if (BREW.hasMix(be.items[i], ing)) return true; return false; },
  tick(g, dim, be) {
    const it = be.items; let changed = false;
    if (be.fuel <= 0 && it[4] && it[4].id === 'blaze_powder') { be.fuel = 20; it[4].count--; if (it[4].count <= 0) it[4] = null; changed = true; }
    const brewable = this.canBrew(be);
    if (be.brewTime > 0) {
      be.brewTime--;
      const ing = it[3];
      if (be.brewTime === 0 && brewable) { this.brew(g, dim, be); changed = true; }
      else if (!brewable || !ing || ing.id !== be.ingId) { be.brewTime = 0; changed = true; }
    } else if (brewable && be.fuel > 0) { be.fuel--; be.brewTime = 400; be.ingId = it[3].id; changed = true; }
    // has_bottle_0..2 in the block meta
    const bits = (it[0] ? 1 : 0) | (it[1] ? 2 : 0) | (it[2] ? 4 : 0); const v = dim.getBlock(be.x, be.y, be.z);
    if ((v & ID_MASK) === BID.brewing_stand && ((v >>> META_SHIFT) & 7) !== bits) dim.setBlock(be.x, be.y, be.z, mkb(BID.brewing_stand, bits), 4);
    if (changed) { const c = dim.chunk(be.x >> 4, be.z >> 4); if (c) c.modified = true; }
  },
  brew(g, dim, be) {
    const it = be.items; const ing = it[3];
    for (let i = 0; i < 3; i++) it[i] = BREW.mix(ing, it[i]);
    ing.count--; if (ing.count <= 0) it[3] = null;
    if (ing.id === 'dragon_breath') { const rem = makeStack('glass_bottle', 1); if (!it[3]) it[3] = rem; else g.spawnItem(dim.id, be.x + 0.5, be.y + 0.5, be.z + 0.5, rem); } // the crafting remainder
    g.sound.at('block.brewing_stand.brew', be.x, be.y, be.z, 1, 1);
  },
};
(function () {
  const def = BLOCKS[BID.brewing_stand]; def.blockEntity = 'brewing_stand';
  if (typeof CONTAINER_SLOTS !== 'undefined') CONTAINER_SLOTS.brewing_stand = 5;
  // hoppers: down into the ingredient slot, from the sides into the bottles or the fuel slot; bottles come out of the bottom
  const is = insertSlots;
  insertSlots = function (be, dir, id) {
    if (be.type !== 'brewing_stand') return is(be, dir, id);
    if (dir === 4) return BREW.isIngredient(id) ? [3] : [];
    if (id === 'blaze_powder') return [4];
    if (POTION_ITEMS.includes(id) && id !== 'tipped_arrow' || id === 'glass_bottle') return [0, 1, 2].filter(i => !be.items[i]);
    return [];
  };
  const es = extractSlots;
  extractSlots = function (be) { if (be.type !== 'brewing_stand') return es(be); return [0, 1, 2]; };
  // tick every brewing stand in the loaded chunks around the player
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    if (typeof Net !== 'undefined' && Net.isClient) return r;
    const p = this.player, dim = this.dim; if (!p || !dim || !this.world) return r;
    const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
    for (const c of dim.chunks.values()) {
      if (!c.blockEntities || !c.blockEntities.size || Math.abs(c.cx - pcx) > 10 || Math.abs(c.cz - pcz) > 10) continue;
      for (const be of c.blockEntities.values()) if (be.type === 'brewing_stand') { try { BrewingStands.tick(this, dim, BrewingStands.get(dim, be.x, be.y, be.z)); } catch (e) { console.warn('brewing', e); } }
    }
    if (UI.screen === 'brewing' && UI.data && UI.data.be) { const b = UI.data.be; if ((dim.getBlock(b.x, b.y, b.z) & ID_MASK) !== BID.brewing_stand || Math.hypot(b.x + 0.5 - p.x, b.z + 0.5 - p.z) > 8) UI.close(); }
    return r;
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const id = hit.v & ID_MASK;
    if (id === BID.brewing_stand) { const be = BrewingStands.get(this.dim, hit.x, hit.y, hit.z); UI.open('brewing', { be }); return true; }
    if (id === BID.cauldron || id === BID.water_cauldron || id === BID.lava_cauldron) { if (Cauldrons.use(this, hit)) return true; }
    return ib.call(this, hit);
  };
  // block states: has_bottle_N from the meta
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const id = def.id; const m = v >>> META_SHIFT;
    if (id === BID.brewing_stand) return { name: 'brewing_stand', props: { has_bottle_0: (m & 1) ? 'true' : 'false', has_bottle_1: (m & 2) ? 'true' : 'false', has_bottle_2: (m & 4) ? 'true' : 'false' } };
    if (id === BID.water_cauldron) return { name: 'water_cauldron', props: { level: String(Math.max(1, Math.min(3, m || 3))) } };
    if (id === BID.lava_cauldron) return { name: 'lava_cauldron', props: {} };
    return vs(def, v, get);
  };
})();

// ---------- the brewing stand screen (BrewingStandScreen) ----------
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      const T = 'assets/minecraft/textures/';
      if (files.has(T + 'gui/container/brewing_stand.png')) this.gui.c_brewing_stand = await this.decodePNG(files.get(T + 'gui/container/brewing_stand.png'));
      for (const [k, rel] of [['s_brew_progress', 'container/brewing_stand/brew_progress'], ['s_brew_bubbles', 'container/brewing_stand/bubbles'], ['s_brew_fuel', 'container/brewing_stand/fuel_length'], ['s_slot_potion', 'container/slot/potion'], ['s_slot_brewing_fuel', 'container/slot/brewing_fuel']]) {
        const f = T + 'gui/sprites/' + rel + '.png'; if (files.has(f)) this.gui[k] = await this.decodePNG(files.get(f));
      }
      if (VGUI.urls) { delete VGUI.urls.brewing_stand; }
    } catch (e) { console.warn('brewing textures', e); }
    return res;
  };
})();
CONTAINER_SCREENS.push('brewing');
(function () {
  const VG = VGUI.bg;
  VGUI.bg = function (kind, rows) {
    if (kind !== 'brewing_stand') return VG.call(this, kind, rows);
    const img = Assets.gui.c_brewing_stand; if (!img) return null; if (this.urls.brewing_stand) return { url: this.urls.brewing_stand, h: 166 };
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 176 * k; c.height = 166 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 176 * k, 166 * k, 0, 0, 176 * k, 166 * k);
    this.urls.brewing_stand = c.toDataURL(); return { url: this.urls.brewing_stand, h: 166 };
  };
  const px = (v) => `calc(${v}px * var(--gs))`;
  // a sprite in a clipping box: fill 'down' (arrow), 'up' (bubbles) or 'right' (fuel)
  const clip = (key, W, H) => { const u = VGUI.sprite(key); const box = el('div', { class: 'vbclip' }); box.style.overflow = 'hidden'; const inner = el('div'); Object.assign(inner.style, { position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), backgroundSize: '100% 100%', imageRendering: 'pixelated' }); if (u) inner.style.backgroundImage = `url(${u})`; box.append(inner); return { box, inner }; };
  UI.scr_brewing = function (d) {
    this.slotEls = [];
    if (VGUI.enabled('brewing_stand')) {
      const arrow = clip('s_brew_progress', 9, 28), bub = clip('s_brew_bubbles', 12, 29), fuel = clip('s_brew_fuel', 18, 4);
      this.brewEls = { arrow, bub, fuel };
      this.vanillaWindow('brewing_stand', {
        slots: [{ ref: { c: 'be', i: 0 }, x: 56, y: 51, empty: 's_slot_potion' }, { ref: { c: 'be', i: 1 }, x: 79, y: 58, empty: 's_slot_potion' }, { ref: { c: 'be', i: 2 }, x: 102, y: 51, empty: 's_slot_potion' },
          { ref: { c: 'be', i: 3 }, x: 79, y: 17 }, { ref: { c: 'be', i: 4 }, x: 17, y: 17, empty: 's_slot_brewing_fuel' }],
        title: (() => { const k = 'container.brewing'; return Tr(k) !== k ? Tr(k) : 'Brewing Stand'; })(), titleCenter: true,
        extras: [{ el: arrow.box, x: 97, y: 16, w: 9, h: 0 }, { el: bub.box, x: 63, y: 14, w: 12, h: 0 }, { el: fuel.box, x: 60, y: 44, w: 0, h: 4 }],
      });
    } else {
      this.brewEls = null;
      const bar = el('div', { class: 'brewbar', style: 'height:6px;background:#333;margin:4px 0;position:relative' }); const fill = el('div', { style: 'height:100%;width:0;background:#e0a020' }); bar.append(fill);
      const fb = el('div', { style: 'height:4px;background:#333;margin:2px 0' }); const ff = el('div', { style: 'height:100%;width:0;background:#c04040' }); fb.append(ff);
      this.brewDom = { fill, ff };
      const top = el('div', { class: 'crow' }, el('div', { class: 'fcol' }, this.slotEl({ c: 'be', i: 4 }), fb), el('div', { class: 'fcol' }, this.slotEl({ c: 'be', i: 3 }), bar, el('div', { class: 'crow' }, this.slotEl({ c: 'be', i: 0 }), this.slotEl({ c: 'be', i: 1 }), this.slotEl({ c: 'be', i: 2 }))));
      this.containerWindow('Brewing Stand', top);
    }
    this.updateBrewing();
  };
  const BUBBLES = [29, 24, 20, 16, 11, 6, 0];
  UI.updateBrewing = function () {
    const be = this.data && this.data.be; if (!be) return;
    if (this.brewEls) {
      const { arrow, bub, fuel } = this.brewEls;
      const fw = Math.max(0, Math.min(18, Math.floor((18 * be.fuel + 20 - 1) / 20)));
      fuel.box.style.width = px(fw);
      if (be.brewTime > 0) {
        const ah = Math.floor(28 * (1 - be.brewTime / 400)); arrow.box.style.height = px(ah);
        const bh = BUBBLES[Math.floor(be.brewTime / 2) % 7]; bub.box.style.top = px(14 + 29 - bh); bub.box.style.height = px(bh); bub.inner.style.top = px(-(29 - bh));
      } else { arrow.box.style.height = px(0); bub.box.style.height = px(0); }
    } else if (this.brewDom) { this.brewDom.fill.style.width = be.brewTime > 0 ? Math.round(100 * (1 - be.brewTime / 400)) + '%' : '0'; this.brewDom.ff.style.width = Math.round(be.fuel / 20 * 100) + '%'; }
  };
  const tick = UI.tickUI;
  UI.tickUI = function () { if (this.screen === 'brewing') { this.updateBrewing(); this.refresh(); return; } return tick.call(this); };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); if (UI.screen === 'brewing') UI.tickUI(); return r; };
  const acc = UI.accepts;
  UI.accepts = function (ref, s) {
    if (this.screen === 'brewing' && ref.c === 'be' && s) {
      if (ref.i < 3) return Potion.isBottle(s) || s.id === 'glass_bottle';
      if (ref.i === 3) return BREW.isIngredient(s.id);
      if (ref.i === 4) return s.id === 'blaze_powder';
    }
    return acc.call(this, ref, s);
  };
  const mf = UI.maxFor;
  UI.maxFor = function (ref, s) { if (this.screen === 'brewing' && ref.c === 'be' && ref.i < 3) return 1; return mf.call(this, ref, s); };
  const qm = UI.quickMove;
  UI.quickMove = function (ref) {
    if (this.screen !== 'brewing') return qm.call(this, ref);
    const p = this.game().player; const s = this.get(ref); if (!s) return;
    if (ref.c === 'inv') {
      // BrewingStandMenu.quickMoveStack: fuel, then ingredient, then the bottle slots
      const put = (i) => { const r = { c: 'be', i }; if (!this.accepts(r, s)) return; const t = this.get(r); const mx = Math.min(this.maxFor(r, s), itemMaxStack(s.id));
        if (!t) { const k = Math.min(mx, s.count); this.set(r, Object.assign({}, s, { count: k })); s.count -= k; } else if (sameItem(t, s) && t.count < mx) { const k = Math.min(mx - t.count, s.count); t.count += k; s.count -= k; } };
      if (s.id === 'blaze_powder') put(4);
      if (s.count > 0 && BREW.isIngredient(s.id)) put(3);
      if (s.count > 0 && (Potion.isBottle(s) || s.id === 'glass_bottle')) for (let i = 0; i < 3 && s.count > 0; i++) put(i);
      if (s.count <= 0) this.set(ref, null); this.refresh(); return;
    }
    const left = p.give(Object.assign({}, s)); if (left > 0) s.count = left; else this.set(ref, null); this.refresh();
  };
})();

// ---------- cauldrons: water (levels 1-3), lava; buckets, bottles, rain, washing, putting out fires ----------
const Cauldrons = {
  giveBack(g, hand, item) {
    const p = g.player; if (p.creative) { if (!p.inv.some(s => s && s.id === item.id && sameItem(s, item))) { if (p.give(item) > 0) g.throwItem(item); } return; }
    const st = hand === 'main' ? p.heldStack() : p.offhand;
    if (st && st.count === 1) { if (hand === 'main') p.inv[p.selected] = item; else p.offhand = item; return; }
    if (st) st.count--; if (p.give(item) > 0) g.throwItem(item);
  },
  level(v) { const id = v & ID_MASK; if (id === BID.water_cauldron) return Math.max(1, Math.min(3, (v >>> META_SHIFT) || 3)); return 0; },
  setLevel(dim, x, y, z, n) { dim.setBlock(x, y, z, n <= 0 ? mkb(BID.cauldron, 0) : mkb(BID.water_cauldron, Math.min(3, n))); },
  use(g, hit) {
    const p = g.player; const dim = g.dim; const { x, y, z, v } = hit; const id = v & ID_MASK;
    for (const hand of ['main', 'off']) {
      const s = hand === 'main' ? p.heldStack() : p.offhand; if (!s) continue;
      const done = (snd) => { if (snd) g.sound.at(snd, x, y, z, 1, 1); g.swingHand(); return true; };
      if (id === BID.cauldron) {
        if (s.id === 'water_bucket') { this.setLevel(dim, x, y, z, 3); this.giveBack(g, hand, makeStack('bucket', 1)); return done('item.bucket.empty'); }
        if (s.id === 'lava_bucket') { dim.setBlock(x, y, z, mkb(BID.lava_cauldron, 0)); this.giveBack(g, hand, makeStack('bucket', 1)); return done('item.bucket.empty_lava'); }
        if (s.id === 'potion' && Potion.of(s) === 'water') { this.setLevel(dim, x, y, z, 1); this.giveBack(g, hand, makeStack('glass_bottle', 1)); return done('item.bottle.empty'); }
      } else if (id === BID.water_cauldron) {
        const lv = this.level(v);
        if (s.id === 'bucket' && lv === 3) { this.setLevel(dim, x, y, z, 0); this.giveBack(g, hand, makeStack('water_bucket', 1)); return done('item.bucket.fill'); }
        if (s.id === 'water_bucket') { this.setLevel(dim, x, y, z, 3); this.giveBack(g, hand, makeStack('bucket', 1)); return done('item.bucket.empty'); }
        if (s.id === 'glass_bottle') { this.setLevel(dim, x, y, z, lv - 1); this.giveBack(g, hand, Potion.stack('potion', 'water')); return done('item.bottle.fill'); }
        if (s.id === 'potion' && Potion.of(s) === 'water' && lv < 3) { this.setLevel(dim, x, y, z, lv + 1); this.giveBack(g, hand, makeStack('glass_bottle', 1)); return done('item.bottle.empty'); }
        // CauldronInteraction.SHULKER_BOX: wash the dye out, keeping the contents
        if (BID[s.id] !== undefined && isShulkerBox(BID[s.id]) && s.id !== 'shulker_box') { const w = Object.assign({}, s, { id: 'shulker_box', count: 1 }); this.setLevel(dim, x, y, z, lv - 1); this.giveBack(g, hand, w); return done(null); }
      } else if (id === BID.lava_cauldron) {
        if (s.id === 'bucket') { dim.setBlock(x, y, z, mkb(BID.cauldron, 0)); this.giveBack(g, hand, makeStack('lava_bucket', 1)); return done('item.bucket.fill_lava'); }
      }
    }
    return false;
  },
  // entities inside a filled cauldron: water puts out fire (and uses a level), lava burns (AbstractCauldronBlock.entityInside)
  entities(g) {
    const dim = g.dim; if (!dim) return;
    const list = [g.player].concat(g.entities.filter(e => e.isMob && e.dim === dim.id && !e.dead));
    for (const e of list) {
      if (!e || e.dead) continue; const x = Math.floor(e.x), y = Math.floor(e.y + 0.05), z = Math.floor(e.z);
      const v = dim.getBlock(x, y, z); const id = v & ID_MASK;
      if (id === BID.water_cauldron) { const top = y + (6 + 3 * this.level(v)) / 16; if (e.y < top && e.fireTicks > 0) { e.fireTicks = 0; this.setLevel(dim, x, y, z, this.level(v) - 1); } }
      else if (id === BID.lava_cauldron && e.y < y + 15 / 16) {
        if (e.isPlayer) { if (!e.creative && !e.spectator && !e.effects.fire_resistance) { e.hurt(4, 'lava', false); e.fireTicks = Math.max(e.fireTicks || 0, 300); } }
        else { e.hurt(4, null, 'lava'); e.fireTicks = Math.max(e.fireTicks || 0, 300); }
      }
    }
  },
  // rain slowly fills cauldrons open to the sky (CauldronBlock.handlePrecipitation: 5% per precipitation tick)
  rain(g) {
    const w = g.world; if (!w.weather || !w.weather.rain || g.dim.id !== 0) return;
    const dim = g.dim; const p = g.player; const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
    for (const c of dim.chunks.values()) {
      if (Math.abs(c.cx - pcx) > 6 || Math.abs(c.cz - pcz) > 6 || Math.random() >= 1 / 16) continue;
      const x = c.cx * 16 + Math.floor(Math.random() * 16), z = c.cz * 16 + Math.floor(Math.random() * 16);
      const y = dim.rainHeight(x, z) - 1; const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (id !== BID.cauldron && id !== BID.water_cauldron) continue;
      const b = dim.biomeAt(x, z); if (!b || /desert|savanna|badlands|snowy|frozen|ice|grove|peaks/.test(b.name)) continue;
      if (Math.random() < 0.05) { const lv = this.level(v); if (lv < 3) this.setLevel(dim, x, y, z, lv + 1); }
    }
  },
};
(function () {
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    if (typeof Net !== 'undefined' && Net.isClient) return r;
    if (!this.world || !this.player || !this.dim) return r;
    try { Cauldrons.entities(this); Cauldrons.rain(this); } catch (e) { if (!this._cErr) { this._cErr = true; console.warn('cauldrons', e); } }
    return r;
  };
  // the placeholder mesher draws a filled cauldron as the cauldron with its contents
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.id !== BID.water_cauldron && def.id !== BID.lava_cauldron) return bb(def, v, get);
    const out = bb(BLOCKS[BID.cauldron], mkb(BID.cauldron, 0), get) || [];
    const h = def.id === BID.lava_cauldron ? 15 : 6 + 3 * Cauldrons.level(v);
    out.push({ from: [2, 4, 2], to: [14, h, 14], faces: [null, null, null, null, null, { layer: TL(texOf(def, 'content')), tint: def.id === BID.water_cauldron }] });
    return out;
  };
  const bc = blockCollision;
  blockCollision = function (v, get) { const id = v & ID_MASK; if (id === BID.water_cauldron || id === BID.lava_cauldron) return bc(mkb(BID.cauldron, 0), get); return bc(v, get); };
  // BlockColors: the water in a cauldron takes the biome water colour
  const vt = vTintFor;
  vTintFor = function (def, v, colors, x, z) { if (def.id === BID.water_cauldron) return colors[(z * 16 + x) * 3 + 2]; return vt(def, v, colors, x, z); };
  // breaking a filled cauldron drops the cauldron; picking it in creative gives the cauldron
  BLOCKS[BID.water_cauldron].item = 'cauldron'; BLOCKS[BID.lava_cauldron].item = 'cauldron';
})();

// ---------- slime blocks: bounce, no fall damage, slow walking (SlimeBlock) ----------
(function () {
  if (typeof SOUND_TYPES !== 'undefined') { SOUND_TYPES.slime_block = { vol: 1, pitch: 1 }; for (const a of ['break', 'step', 'place', 'hit', 'fall']) SOUND_TYPES.slime_block[a] = 'block.slime_block.' + a; }
  if (typeof blockSoundType === 'function') { const bst = blockSoundType; blockSoundType = function (v) { if ((v & ID_MASK) === BID.slime_block) return SOUND_TYPES.slime_block; return bst(v); }; }
  const onSlime = (e) => (e.dimObj.getBlock(Math.floor(e.x), Math.floor(e.y - 0.2), Math.floor(e.z)) & ID_MASK) === BID.slime_block;
  const pl = Player.prototype.onLand;
  Player.prototype.onLand = function (dist) { if (onSlime(this) && !this.sneaking) { this.bounceNext = true; return; } return pl.call(this, dist); };
  const ml = Mob.prototype.onLand;
  Mob.prototype.onLand = function (dist) { if (onSlime(this)) { this.bounceNext = true; return; } return ml.call(this, dist); };
  // keep the falling speed to bounce it back up on the next tick
  for (const C of [Player, Mob]) {
    const tk = C.prototype.tick;
    C.prototype.tick = function () {
      const vy0 = this.vy; const r = tk.apply(this, arguments);
      if (this.bounceNext) { this.bounceNext = false; if (vy0 < -0.1 && !(this.isPlayer && this.sneaking)) { this.vy = -vy0 * (this.isPlayer ? 1 : 0.8); this.onGround = false; } }
      if (this.onGround && onSlime(this) && Math.abs(this.vy) < 0.1 && !(this.isPlayer && this.sneaking)) { const k = 0.4 + Math.abs(this.vy) * 0.2; this.vx *= k; this.vz *= k; }
      return r;
    };
  }
})();

// ---------- sounds ----------
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['block.brewing_stand.brew', 'item.bottle.fill', 'item.bottle.empty', 'item.bottle.fill_dragonbreath', 'entity.generic.drink', 'entity.splash_potion.break', 'entity.splash_potion.throw', 'entity.lingering_potion.throw',
      'item.bucket.fill', 'item.bucket.empty', 'item.bucket.fill_lava', 'item.bucket.empty_lava', 'item.armor.equip_turtle', 'entity.generic.splash',
      'block.slime_block.break', 'block.slime_block.step', 'block.slime_block.place', 'block.slime_block.hit', 'block.slime_block.fall']) s.add(id);
    return s;
  };
})();
