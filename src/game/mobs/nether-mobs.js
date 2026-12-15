// ===== Nether mobs: ghasts, piglins, zombified piglins, hoglins, zoglins and magma cubes =====
// GhastModel (nine tentacles from Random(1660), scale 4.5) with the shooting face, GhastShootFireballGoal (warn at 10,
// fire at 20, cool down 40) and large fireballs you can bat back; PiglinModel (player body with snout, tusks and ears)
// for piglins and zombified piglins, gold-armour neutrality, admiring and bartering gold (piglin_bartering loot
// table), anger when gold is mined or containers are opened nearby, crossbows and golden swords, zombification out of
// the Nether; HoglinModel for hoglins and zoglins (the head toss and upward throw, crimson fungus breeding, turning
// into zoglins in the Overworld); MagmaCubeModel (eight sliding slices around a core), high jumps and splitting;
// and the nether_wastes spawn list (zombified piglin 100, ghast 50, piglin 15, magma cube 2, enderman 1).

// ---------- ghast ----------
MODELS.ghast = (() => {
  const P = { body: [[0, 17.6, 0], [[0, 0, -8, -8, -8, 16, 16, 16]]] };
  const LEN = [8, 9, 13, 11, 11, 10, 12, 12, 9]; // RandomSource.create(1660).nextInt(7) + 8 for each tentacle
  for (let i = 0; i < 9; i++) { const f = ((i % 3) - (Math.floor(i / 3) % 2) * 0.5 + 0.25) / 2 * 2 - 1, f1 = Math.floor(i / 3) / 2 * 2 - 1; P['tentacle' + i] = [[f * 5, 24.6, f1 * 5], [[0, 0, -1, 0, -1, 2, LEN[i], 2]]]; }
  return JM([64, 32], P);
})();
ENTITY_TEX_PATHS.ghast = ['entity/ghast/ghast.png'];
MOB_TEX.ghast_shooting = ['entity/ghast/ghast_shooting.png'];
SKIN_PAINTERS.ghast = () => paintModelSkin('ghast', (name, c, face, x, y, w, h) => name === 'body' && face === 'front' && ((y === 6 && (x === 4 || x === 11)) || (y === 11 && x >= 6 && x <= 9)) ? ['#606060', 1, 6] : ['#f0f0f0', 1, 10]);
MOB_TYPES.ghast = {
  hp: 10, speed: 0.1, w: 4, h: 4, hostile: true, flyer: true, noFall: true, fireImmune: true, noDrown: true, sounds: 'ghast', xp: [5, 5],
  drops: () => [['gunpowder', 0, 2], ['ghast_tear', 0, 1]],
  init(m) { m.charge = 0; m.floatTo = null; m.persistent = false; },
  onHurt(m, amount, attacker, kind) { if (kind === 'lava' || kind === 'fire' || kind === 'in_fire') return false; return true; },
  tickExtra(m) { m.fireTicks = 0; },
  renderScale() { return 4.5; },
  brain(m, p, w) {
    const g = m.game; if (w.difficulty === 0) { m.removed = true; return; }
    // NearestAttackableTargetGoal<Player> (vertical distance at most 4) with a follow range of 100
    let t = AI.validTarget(m, m.target, 100) && m.target.isPlayer ? m.target : null;
    if (!t && w.tickCount % 10 === m.eid % 10) t = AI.nearestPlayer(m, 64, q => q.survivalLike && Math.abs(q.y - m.y) <= 4 && m.canSee(q));
    m.target = t;
    // RandomFloatAroundGoal: a point within 16 blocks when the last one is reached or blocked
    const fl = m.floatTo; const d2 = fl ? (fl.x - m.x) ** 2 + (fl.y - m.y) ** 2 + (fl.z - m.z) ** 2 : 0;
    if (!fl || d2 < 1 || d2 > 3600 || Math.random() < 0.01) m.floatTo = { x: m.x + (Math.random() * 2 - 1) * 16, y: m.y + (Math.random() * 2 - 1) * 16, z: m.z + (Math.random() * 2 - 1) * 16 };
    // GhastMoveControl: accelerate 0.1 toward the point while the path is clear
    if (m.floatTo && (m.floatCheck = (m.floatCheck || 0) - 1) <= 0) {
      m.floatCheck = 2 + Math.floor(Math.random() * 5);
      let dx = m.floatTo.x - m.x, dy = m.floatTo.y - m.y, dz = m.floatTo.z - m.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      let clear = true; for (let i = 1; i < Math.ceil(l); i++) { const v = m.dimObj.getBlock(Math.floor(m.x + dx * i), Math.floor(m.y + 2 + dy * i), Math.floor(m.z + dz * i)); if (B_SOLID[v & ID_MASK]) { clear = false; break; } }
      if (clear) { m.vx += dx * 0.1; m.vy += dy * 0.1; m.vz += dz * 0.1; } else m.floatTo = null;
    }
    // GhastLookGoal + GhastShootFireballGoal
    if (t) {
      m.yaw = Math.atan2(-(t.x - m.x), -(t.z - m.z)); m.lookAt(t);
      if (m.distTo(t) < 64 && m.canSee(t)) {
        m.charge++;
        if (m.charge === 10) g.sound.play('entity.ghast.warn', [m.x, m.y + 2, m.z], 10, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
        if (m.charge === 20) {
          const lx = -Math.sin(m.yaw), lz = -Math.cos(m.yaw); const sx = m.x + lx * 4, sy = m.y + 2 + 0.5, sz = m.z + lz * 4;
          const fb = new LargeFireball(g, m.dim, sx, sy, sz, t.x - sx, t.y + t.h / 2 - sy, t.z - sz, m); g.addEntity(fb);
          g.sound.play('entity.ghast.shoot', [m.x, m.y + 2, m.z], 10, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
          m.charge = -40;
        }
      } else if (m.charge > 0) m.charge--;
    } else { if (m.charge > 0) m.charge--; const v = Math.hypot(m.vx, m.vz); if (v > 0.001) m.yaw = Math.atan2(-m.vx, -m.vz); }
    m.charging = m.charge > 10;
  },
  pose(m, sw, sw2, hp, ls, la, partial) { const t = (m.age || 0) + (partial || 0); const P = { body: {} }; for (let i = 0; i < 9; i++) P['tentacle' + i] = { rx: 0.2 * Math.sin(t * 0.3 + i) + 0.4 }; return P; },
  skin(m) { const c = m.charging ? mobTex('ghast_shooting') : null; return c ? { key: 'ghast_shooting', canvas: c } : null; },
};
MOB_SOUNDS.ghast = { ambient: 'entity.ghast.ambient', hurt: 'entity.ghast.hurt', death: 'entity.ghast.death', step: null };
// LargeFireball (explosion power 1 with fire), deflected by hitting it
class LargeFireball extends Entity {
  constructor(game, dim, x, y, z, dx, dy, dz, owner) {
    super(game, dim, x, y, z); this.type = 'thrown'; this.kind = 'fireball'; this.itemId = 'fire_charge'; this.itemScale = 7.5; this.fullBright = true; this.hittable = true;
    this.w = this.h = 1; const l = Math.hypot(dx, dy, dz) || 1; this.ax = dx / l * 0.1; this.ay = dy / l * 0.1; this.az = dz / l * 0.1; this.vx = this.vy = this.vz = 0; this.owner = owner; this.stepHeight = 0;
  }
  get tint() { return null; }
  aabb() { return [this.x - 0.5, this.y - 0.5, this.z - 0.5, this.x + 0.5, this.y + 0.5, this.z + 0.5]; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 600 || !this.dimObj.isLoaded(Math.floor(this.x), Math.floor(this.z))) { this.removed = true; return; }
    const dim = this.dimObj; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.25));
    for (let i = 0; i < n; i++) {
      this.x += this.vx / n; this.y += this.vy / n; this.z += this.vz / n;
      if (B_SOLID[dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)) & ID_MASK]) { this.explode(); return; }
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 3)) {
        if (e === this.owner && this.age < 25) continue; const bb = e.aabb();
        if (this.x > bb[0] - 0.5 && this.x < bb[3] + 0.5 && this.y > bb[1] - 0.5 && this.y < bb[4] + 0.5 && this.z > bb[2] - 0.5 && this.z < bb[5] + 0.5) {
          // a fireball sent back by a player kills the ghast (Ghast.hurt: isReflectedFireball -> 1000 damage)
          if (e.isMob && e.mobType === 'ghast' && this.owner && this.owner.isPlayer) e.hurt(1000, this.owner, 'fireball');
          else if (e.isPlayer) e.hurt(6, 'fireball', false, this.owner); else e.hurt(6, this.owner, 'fireball');
          this.explode(); return;
        }
      }
    }
    // AbstractHurtingProjectile: velocity += acceleration, then *0.95 (0.8 in water)
    const k = this.inWater ? 0.8 : 0.95; this.vx = (this.vx + this.ax) * k; this.vy = (this.vy + this.ay) * k; this.vz = (this.vz + this.az) * k;
    if (this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y, this.z, 0x3a3a3a, 1, 0.3, 0.01, 14, -0.002);
  }
  explode() {
    const g = this.game; this.removed = true; const grief = g.world.rules.mob_griefing;
    g.explode(this.dim, this.x, this.y, this.z, 1, this.owner || this, grief);
    if (grief) { const dim = g.world.dims[this.dim]; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) { if (Math.random() > 1 / 3) continue; const x = Math.floor(this.x) + dx, y = Math.floor(this.y) + dy, z = Math.floor(this.z) + dz; if (!(dim.getBlock(x, y, z) & ID_MASK) && B_FULL[dim.getBlock(x, y - 1, z) & ID_MASK] && Math.hypot(dx, dy, dz) <= 2.2) dim.setBlock(x, y, z, BID.fire); } }
  }
  // AbstractHurtingProjectile.hurt: hitting it turns it along the attacker's look
  hurt(amount, attacker) {
    if (!attacker || this.removed) return false;
    const pitch = attacker.pitch || 0, yaw = attacker.yaw || 0; const lx = -Math.sin(yaw) * Math.cos(pitch), ly = Math.sin(pitch), lz = -Math.cos(yaw) * Math.cos(pitch);
    this.vx = lx; this.vy = ly; this.vz = lz; this.ax = lx * 0.1; this.ay = ly * 0.1; this.az = lz * 0.1; this.owner = attacker; this.age = Math.min(this.age, 100);
    return true;
  }
}

// ---------- piglins and zombified piglins ----------
MODELS.piglin = JM([64, 64], {
  head: [[0, 0, 0], [[0, 0, -5, -8, -4, 10, 8, 8], [31, 1, -2, -4, -5, 4, 4, 1], [2, 4, 2, -2, -5, 1, 2, 1], [2, 0, -3, -2, -5, 1, 2, 1]]],
  left_ear: [[4.5, -6, 0], [[51, 6, 0, 0, -2, 1, 5, 4]], [0, 0, -Math.PI / 6], 'head'],
  right_ear: [[-4.5, -6, 0], [[39, 6, -1, 0, -2, 1, 5, 4]], [0, 0, Math.PI / 6], 'head'],
  body: [[0, 0, 0], [[16, 16, -4, 0, -2, 8, 12, 4], [16, 32, -4, 0, -2, 8, 12, 4, 0.25]]],
  rarm: [[-5, 2, 0], [[40, 16, -3, -2, -2, 4, 12, 4], [40, 32, -3, -2, -2, 4, 12, 4, 0.25]]],
  larm: [[5, 2, 0], [[32, 48, -1, -2, -2, 4, 12, 4], [48, 48, -1, -2, -2, 4, 12, 4, 0.25]]],
  rleg: [[-1.9, 12, 0], [[0, 16, -2, 0, -2, 4, 12, 4], [0, 32, -2, 0, -2, 4, 12, 4, 0.25]]],
  lleg: [[1.9, 12, 0], [[16, 48, -2, 0, -2, 4, 12, 4], [0, 48, -2, 0, -2, 4, 12, 4, 0.25]]],
});
MODELS.zombified_piglin = MODELS.piglin;
ENTITY_TEX_PATHS.piglin = ['entity/piglin/piglin.png'];
ENTITY_TEX_PATHS.zombified_piglin = ['entity/piglin/zombified_piglin.png'];
SKIN_PAINTERS.piglin = () => paintModelSkin('piglin', (name, c, face, x, y, w, h) => c.g ? null : name === 'body' ? ['#7a5a3a', 1, 16] : name.includes('leg') ? ['#5a4030', 1, 14] : ['#e8a8a0', 1, 16]);
SKIN_PAINTERS.zombified_piglin = () => paintModelSkin('zombified_piglin', (name, c, face, x, y, w, h) => c.g ? null : name === 'body' ? ['#6a5a3a', 1, 16] : (x + y) % 4 === 0 ? ['#5aa850', 1, 10] : ['#e0a0a0', 1, 16]);
const GOLD_ARMOR = new Set(['golden_helmet', 'golden_chestplate', 'golden_leggings', 'golden_boots']);
const PIGLIN_LOVED = new Set(['gold_ingot', 'gold_block', 'gold_nugget', 'raw_gold', 'raw_gold_block', 'gold_ore', 'nether_gold_ore', 'deepslate_gold_ore', 'golden_apple', 'golden_carrot', 'golden_sword', 'golden_pickaxe', 'golden_axe', 'golden_shovel', 'golden_hoe', 'golden_helmet', 'golden_chestplate', 'golden_leggings', 'golden_boots', 'glistering_melon_slice', 'clock', 'bell', 'golden_horse_armor', 'light_weighted_pressure_plate', 'gilded_blackstone', 'enchanted_golden_apple']);
const wearsGold = (p) => !!(p.armor && p.armor.some(a => a && GOLD_ARMOR.has(a.id)));
// loot table gameplay/piglin_bartering (entries this game lacks keep their weight and give nothing)
const BARTER = [['enchanted_book', 5, 1, 1, 'soul_speed'], ['iron_boots', 8, 1, 1, 'soul_speed'], [null, 8], [null, 8], [null, 10], ['iron_nugget', 10, 10, 36], ['ender_pearl', 10, 2, 4], ['string', 20, 3, 9], ['quartz', 20, 5, 12], ['obsidian', 40, 1, 1], ['crying_obsidian', 40, 1, 3], ['fire_charge', 40, 1, 1], ['leather', 40, 2, 4], ['soul_sand', 40, 2, 8], ['nether_brick', 40, 2, 8], ['spectral_arrow', 40, 6, 12], ['gravel', 40, 8, 16], ['blackstone', 40, 8, 16]];
function barterLoot() {
  const e = pickW(BARTER); if (!e[0] || !ITEMS[e[0]]) return null;
  const s = makeStack(e[0], e[2] + Math.floor(Math.random() * (e[3] - e[2] + 1)));
  if (e[4] && ENCHANTS && ENCHANTS[e[4]]) { if (e[0] === 'enchanted_book') s.stored = { [e[4]]: 1 + Math.floor(Math.random() * 3) }; else s.ench = { [e[4]]: 1 + Math.floor(Math.random() * 3) }; }
  return s;
}
function angerPiglins(g, p, dim, needSight) {
  for (const e of g.entities) if (e.isMob && e.mobType === 'piglin' && !e.dead && e.dim === dim && e.distTo(p) < 16 && (!needSight || e.canSee(p))) { e.anger = 600; e.target = p; if (Math.random() < 0.3) g.sound.play('entity.piglin.angry', [e.x, e.y + 1, e.z], 1, 1, 'hostile'); }
}
const PIGLIN_POSE = (m, sw, sw2, hp, ls, la, partial) => {
  const t = (m.age || 0) + (partial || 0); const f = t * 0.1 + ls * 0.5, f1 = 0.08 + la * 0.4;
  const P = { head: { rx: hp, ry: -(m.headYawRel || 0) }, left_ear: { rz: -Math.cos(f * 1.2) * f1 }, right_ear: { rz: Math.cos(f * 1.2) * f1 }, rleg: { rx: sw * 0.5 }, lleg: { rx: sw2 * 0.5 }, rarm: { rx: sw2 * 0.5 }, larm: { rx: sw * 0.5 }, body: {} };
  const atk = m.swing > 0 ? Math.sin((10 - m.swing) / 10 * Math.PI) : 0; if (m.swing > 0) m.swing--;
  if (m.mobType === 'zombified_piglin' && m.angry) { // AnimationUtils.animateZombieArms
    P.rarm.rx = -Math.PI / 2 + atk * -0.6 + Math.sin(t * 0.067) * 0.05; P.larm.rx = -Math.PI / 2 + Math.sin(t * 0.067 + 1) * 0.05; P.rarm.ry = -(0.1 - atk * 0.6); P.larm.ry = 0.1 - atk * 0.6;
  } else if (m.admire > 0) { P.head.rx = 0.5; P.head.ry = 0; P.larm.ry = 0.5; P.larm.rx = -0.9; } // PiglinArmPose.ADMIRING_ITEM (left arm, mirrored for the model)
  else if (m.heldId === 'crossbow' && m.target) { P.rarm.rx = -Math.PI / 2 + hp; P.rarm.ry = -0.3 - (m.headYawRel || 0); P.larm.rx = -Math.PI / 2 + hp; P.larm.ry = 0.6 - (m.headYawRel || 0); }
  else if (m.target && m.heldId) { P.rarm.rx = -Math.PI / 2 * 0.6 - atk * 1.2; P.larm.rx = -0.4; }
  else if (m.dance > 0) { P.head.rx = Math.sin(t * 0.6) * 0.2; P.rarm.rz = 2.5; P.larm.rz = -2.5 + Math.sin(t) * 0.3; }
  return P;
};
MOB_TYPES.piglin = {
  hp: 16, speed: 0.35, w: 0.6, h: 1.95, hostile: true, sounds: 'piglin', xp: [5, 5], attack: [5, 8, 12],
  drops: (m) => { const out = []; if (m.heldId && Math.random() < 0.085) out.push([m.heldId, 1, 1]); if (m.offhandItem) out.push([m.offhandItem.id, m.offhandItem.count, m.offhandItem.count]); return out; },
  init(m) {
    m.heldId = Math.random() < 0.5 ? 'crossbow' : 'golden_sword'; m.anger = 0; m.admire = 0; m.offhandItem = null; m.zombify = 0; m.persistent = false; m.reload = 0;
    if (Math.random() < 0.2) { m.growAge = -24000 * 1000; m.w = m.T.w * 0.5; m.h = m.T.h * 0.5; m.heldId = null; }
  },
  save(m) { return { h: m.heldId, a: m.anger || undefined, o: m.offhandItem || undefined, z: m.zombify || undefined }; },
  load(m, x) { m.heldId = x.h !== undefined ? x.h : m.heldId; m.anger = x.a || 0; m.offhandItem = x.o || null; m.zombify = x.z || 0; },
  onHurt(m, amount, attacker) {
    if (attacker && attacker.isPlayer) { m.anger = 600; m.target = attacker; m.admire = 0; for (const e of m.game.entities) if (e !== m && e.isMob && e.mobType === 'piglin' && !e.dead && e.distTo(m) < 16) { e.anger = 600; e.target = attacker; } }
    else if (attacker && attacker.isMob) m.target = attacker;
    return true;
  },
  tickExtra(m) {
    // PiglinAi: out of the Nether a piglin turns into a zombified piglin after 300 ticks
    if (m.dim !== 1 && !m.dead) { m.shake = true; if (++m.zombify > 300) zombifyPiglin(m); } else { m.shake = false; m.zombify = 0; }
    if (m.anger > 0) m.anger--;
  },
  brain(m, p, w) {
    const g = m.game; const T = m.T;
    if (w.difficulty === 0) { m.removed = true; return; }
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    if (m.dance > 0) m.dance--;
    // admiring gold: hold it for 120 ticks, then barter (gold ingot) or keep it
    if (m.admire > 0) {
      m.wander = null; m.moveSpeed = 0;
      if (--m.admire === 0) {
        const it = m.offhandItem; m.offhandItem = null;
        if (it && it.id === 'gold_ingot' && m.growAge >= 0) { const s = barterLoot(); if (s) { const tx = m.barterTo ? m.barterTo.x : m.x, tz = m.barterTo ? m.barterTo.z : m.z; const it2 = new ItemEntity(g, m.dim, m.x, m.y + 1, m.z, s); const dx = tx - m.x, dz = tz - m.z, l = Math.hypot(dx, dz) || 1; it2.vx = dx / l * 0.2; it2.vz = dz / l * 0.2; it2.vy = 0.2; g.addEntity(it2); } }
        else if (it) { m.kept = it; }
        g.sound.play('entity.piglin.ambient', [m.x, m.y + 1, m.z], 1, 1, 'hostile');
      }
      return;
    }
    // pick up gold items lying nearby (PiglinAi.wantsToPickup)
    if (w.tickCount % 5 === 0 && !m.target) {
      for (const it of g.entities) {
        if (it.type !== 'item' || it.removed || it.dim !== m.dim || !it.stack || !PIGLIN_LOVED.has(it.stack.id)) continue;
        const d = Math.hypot(it.x - m.x, it.y - m.y, it.z - m.z); if (d > 9) continue;
        if (d < 1.5) { const s = it.stack; m.offhandItem = makeStack(s.id, 1); s.count--; if (s.count <= 0) it.removed = true; m.admire = 120; m.barterTo = AI.nearestPlayer(m, 16); g.sound.play('entity.piglin.admiring_item', [m.x, m.y + 1, m.z], 1, 1, 'hostile'); return; }
        m.steer(it.x, it.z, T.speed * 0.6); m.lookAt(it); return;
      }
    }
    // targets: players without gold armour (adults), angry targets, wither skeletons
    let t = AI.validTarget(m, m.target, 24) ? m.target : null;
    if (t && t.isPlayer && m.anger <= 0 && wearsGold(t)) t = null;
    if (!t && m.growAge >= 0 && w.tickCount % 10 === m.eid % 10) {
      t = AI.nearestPlayer(m, 16, q => q.survivalLike && !wearsGold(q) && m.canSee(q)) || AI.nearest(m, 12, e => e.mobType === 'wither_skeleton');
    }
    if (m.growAge < 0) t = null;
    m.target = t;
    if (t) {
      if (m.heldId === 'crossbow') {
        const d = m.distTo(t); m.lookAt(t); AI.face(m, t);
        if (d > 8 || !m.canSee(t)) m.steer(t.x, t.z, T.speed * 0.9); else if (d < 4) AI.flee(m, t, T.speed);
        if (++m.reload > 25 && d < 16 && m.canSee(t)) { // CrossbowAttack: charge 25 ticks, then shoot
          m.reload = 0 - Math.floor(Math.random() * 20);
          const ey = m.y + m.eyeHeight() - 0.1; const tx = t.x - m.x, ty = t.y + t.h * 0.33 - ey, tz = t.z - m.z; const hd = Math.hypot(tx, tz);
          const vy = ty + hd * 0.2; const l = Math.hypot(tx, vy, tz) || 1; const inac = (14 - w.difficulty * 4) * 0.0075;
          g.addEntity(new Arrow(g, m.dim, m.x, ey, m.z, tx / l * 1.6 + (Math.random() - 0.5) * inac, vy / l * 1.6 + (Math.random() - 0.5) * inac, tz / l * 1.6 + (Math.random() - 0.5) * inac, m, 4));
          g.sound.play('item.crossbow.shoot', [m.x, m.y + 1.5, m.z], 1, 1 / (Math.random() * 0.4 + 0.8), 'hostile');
        }
        return;
      }
      AI.melee(m, t, T.speed * 1.0, m.T.attack[clamp(w.difficulty - 1, 0, 2)]);
      return;
    }
    // look at players holding gold (PiglinAi: isLovedItem in hand), wander, flee zombified piglins
    const holder = AI.tempter(m, [...PIGLIN_LOVED], 8);
    if (holder) { m.lookAt(holder); AI.face(m, holder); m.headYawRel = 0; if (m.distTo(holder) > 3) m.steer(holder.x, holder.z, T.speed * 0.5); return; }
    if (AI.stroll(m, T.speed * 0.6, 10, 1 / 100)) return;
    AI.look(m, 8);
  },
  pose: PIGLIN_POSE,
};
function zombifyPiglin(m) {
  const g = m.game; const z = new Mob(g, m.dim, m.x, m.y, m.z, 'zombified_piglin'); z.yaw = z.bodyYaw = m.yaw; z.heldId = m.heldId === 'crossbow' ? 'crossbow' : 'golden_sword'; z.growAge = m.growAge; z.w = m.w; z.h = m.h; z.persistent = m.persistent;
  g.addEntity(z); m.removed = true; m.dead = true; g.sound.play('entity.piglin.converted_to_zombified', [m.x, m.y + 1, m.z], 1, 1, 'hostile');
}
MOB_TYPES.zombified_piglin = {
  hp: 20, speed: 0.23, w: 0.6, h: 1.95, hostile: true, fireImmune: true, sounds: 'zombified_piglin', xp: [5, 5], armor: 2, attack: [5, 8, 12],
  drops: (m) => { const out = [['rotten_flesh', 0, 1], ['gold_nugget', 0, 1]]; if (m.lastAttackerPlayer > 0 && Math.random() < 0.025) out.push(['gold_ingot', 1, 1]); if (m.heldId && Math.random() < 0.085) out.push([m.heldId, 1, 1]); return out; },
  init(m) { m.heldId = 'golden_sword'; m.anger = 0; m.persistent = false; if (Math.random() < 0.05) { m.growAge = -24000 * 1000; m.w = m.T.w * 0.5; m.h = m.T.h * 0.5; } },
  save(m) { return { h: m.heldId, a: m.anger || undefined }; }, load(m, x) { m.heldId = x.h || 'golden_sword'; m.anger = x.a || 0; },
  onHurt(m, amount, attacker, kind) {
    if (kind === 'lava' || kind === 'fire' || kind === 'in_fire') return false;
    if (attacker && attacker.isPlayer && !attacker.creative) {
      // ZombifiedPiglin.alertOthers: every zombified piglin within 20 blocks gets angry for 20-39 seconds
      const t = 400 + Math.floor(Math.random() * 400);
      for (const e of m.game.entities) if (e.isMob && e.mobType === 'zombified_piglin' && !e.dead && e.dim === m.dim && e.distTo(m) < 20) { e.anger = Math.max(e.anger, t); e.target = attacker; }
      m.game.sound.play('entity.zombified_piglin.angry', [m.x, m.y + 1, m.z], 2, ((Math.random() - Math.random()) * 0.2 + 1) * 1.8, 'hostile');
    }
    return true;
  },
  tickExtra(m) { m.fireTicks = 0; if (m.anger > 0) m.anger--; },
  brain(m, p, w) {
    if (w.difficulty === 0) { m.removed = true; return; }
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    let t = m.anger > 0 && AI.validTarget(m, m.target, 32) ? m.target : null;
    m.target = t; m.angry = !!t;
    if (t) { AI.melee(m, t, m.T.speed * 1.0, m.T.attack[clamp(w.difficulty - 1, 0, 2)]); return; }
    if (AI.stroll(m, m.T.speed, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose: PIGLIN_POSE,
};
Object.assign(MOB_SOUNDS, {
  piglin: { ambient: 'entity.piglin.ambient', hurt: 'entity.piglin.hurt', death: 'entity.piglin.death', step: 'entity.piglin.step' },
  zombified_piglin: { ambient: 'entity.zombified_piglin.ambient', hurt: 'entity.zombified_piglin.hurt', death: 'entity.zombified_piglin.death', step: 'entity.zombie.step' },
});
(function () {
  const ms = SFX.mobSound;
  SFX.mobSound = function (e, kind) {
    if (e.mobType === 'piglin' && kind === 'ambient') return e.target ? 'entity.piglin.angry' : e.admire > 0 ? 'entity.piglin.admiring_item' : e.dance > 0 ? 'entity.piglin.celebrate' : 'entity.piglin.ambient';
    if (e.mobType === 'zombified_piglin' && kind === 'ambient' && e.angry) return 'entity.zombified_piglin.angry';
    if ((e.mobType === 'hoglin' || e.mobType === 'zoglin') && kind === 'ambient' && e.target) return 'entity.' + e.mobType + '.angry';
    return ms.call(this, e, kind);
  };
  // giving a piglin gold: right-click with a gold ingot (Piglin.mobInteract)
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.isMob && e.mobType === 'piglin' && !e.dead && stack && stack.id === 'gold_ingot' && e.growAge >= 0 && !e.admire && !(e.target && e.target.isPlayer)) {
      e.offhandItem = makeStack('gold_ingot', 1); this.consumeHeld(1); e.admire = 120; e.barterTo = this.player; e.wander = null;
      this.sound.play('entity.piglin.admiring_item', [e.x, e.y + 1, e.z], 1, 1, 'hostile'); return true;
    }
    return ie.call(this, e, stack);
  };
  // PiglinAi.angerNearbyPiglins: mining gold or opening containers near piglins
  const bb = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const v = this.dim.getBlock(x, y, z); const n = BLOCKS[v & ID_MASK].name;
    const r = bb.apply(this, arguments);
    if (/gold/.test(n) && (/ore|block/.test(n) || n === 'gilded_blackstone') && !this.player.creative) angerPiglins(this, this.player, this.dim.id, true);
    return r;
  };
  const op = UI.open;
  UI.open = function (name, data) {
    const r = op.call(this, name, data); const g = Game.instance;
    if ((name === 'chest' || name === 'dispenser' || name === 'hopper' || name === 'furnace') && g && g.player && !g.player.creative && data && data.be && data.be.x !== undefined) angerPiglins(g, g.player, g.dim.id, true);
    return r;
  };
  // the off-hand gold drawn in the piglin's (model) left hand while it admires it
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const r = rm.call(this, e, x, y, z, fr, partial, light);
    if (e.mobType === 'piglin' && e.offhandItem && VM.enabled && this._lastPose) {
      const cam = fr.cam; const m = M4.create(); M4.ry(m, e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw); if (e.growAge < 0) M4.s(m, 0.5, 0.5, 0.5);
      const swap = { parts: Object.assign({}, MODELS.piglin.parts, { rarm: MODELS.piglin.parts.larm }), tex: MODELS.piglin.tex };
      const pose = Object.assign({}, this._lastPose, { rarm: this._lastPose.larm });
      this.renderHeldItem(swap, pose, m, e.offhandItem.id, [x - cam.x, y - cam.y, z - cam.z], light, fr);
    }
    return r;
  };
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const k of ['admiring_item', 'angry', 'celebrate', 'converted_to_zombified', 'jealous', 'retreat']) s.add('entity.piglin.' + k);
    s.add('entity.zombified_piglin.angry'); s.add('item.crossbow.shoot'); s.add('entity.ghast.warn'); s.add('entity.ghast.shoot'); s.add('entity.ghast.scream');
    return s;
  };
})();

// ---------- hoglins and zoglins ----------
MODELS.hoglin = JM([128, 64], {
  body: [[0, 7, 0], [[1, 1, -8, -7, -13, 16, 14, 26]]],
  mane: [[0, -14, -5], [[90, 33, 0, 0, -9, 0, 10, 19, 0.001]], null, 'body'],
  head: [[0, 2, -12], [[61, 1, -7, -3, -19, 14, 6, 19]], [0.87266463, 0, 0]],
  right_ear: [[-6, -2, -3], [[1, 1, -6, -1, -2, 6, 1, 4]], [0, 0, -0.6981317], 'head'],
  left_ear: [[6, -2, -3], [[1, 6, 0, -1, -2, 6, 1, 4]], [0, 0, 0.6981317], 'head'],
  right_horn: [[-7, 2, -12], [[10, 13, -1, -11, -1, 2, 11, 2]], null, 'head'],
  left_horn: [[7, 2, -12], [[1, 13, -1, -11, -1, 2, 11, 2]], null, 'head'],
  right_front_leg: [[-4, 10, -8.5], [[66, 42, -3, 0, -3, 6, 14, 6]]], left_front_leg: [[4, 10, -8.5], [[41, 42, -3, 0, -3, 6, 14, 6]]],
  right_hind_leg: [[-5, 13, 10], [[21, 45, -2.5, 0, -2.5, 5, 11, 5]]], left_hind_leg: [[5, 13, 10], [[0, 45, -2.5, 0, -2.5, 5, 11, 5]]],
});
MODELS.zoglin = MODELS.hoglin;
ENTITY_TEX_PATHS.hoglin = ['entity/hoglin/hoglin.png'];
ENTITY_TEX_PATHS.zoglin = ['entity/hoglin/zoglin.png'];
SKIN_PAINTERS.hoglin = () => paintModelSkin('hoglin', (name, c) => name.includes('horn') ? ['#e8e0c8', 1, 10] : name === 'mane' ? ['#d8b070', 1, 14] : ['#b07050', 1, 18]);
SKIN_PAINTERS.zoglin = () => paintModelSkin('zoglin', (name, c) => name.includes('horn') ? ['#e8e0c8', 1, 10] : name === 'mane' ? ['#c8c0a0', 1, 14] : ['#c89a8a', 1, 18]);
function hoglinAttack(m, t, w) {
  // HoglinBase.hurtAndThrowTarget: adults deal half to full damage, then toss the target up and away
  const base = 6; const dmg = m.growAge < 0 ? base / 2 : base / 2 + Math.floor(Math.random() * base);
  const d = diffScaled(m.game, dmg);
  if (m.attackCooldown > 0) return; const bb = t.aabb();
  if ((m.x - t.x) ** 2 + (m.z - t.z) ** 2 > (m.w + t.w) ** 2 + 1 || m.y >= bb[4] || m.y + m.h <= bb[1]) return;
  m.attackCooldown = 40; m.attackAnim = 10;
  const hit = t.isPlayer ? t.hurt(d, 'mob', false, m) : t.hurt(d, m);
  m.game.sound.play('entity.' + m.mobType + '.attack', [m.x, m.y + 1, m.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
  if (hit && m.growAge >= 0) { const dx = t.x - m.x, dz = t.z - m.z, l = Math.hypot(dx, dz) || 1; const k = (Math.random() * 0.5 + 0.2); t.vx += dx / l * k * 1.2; t.vz += dz / l * k * 1.2; t.vy = Math.max(t.vy || 0, Math.random() * 0.5 + 0.3); }
}
const HOGLIN_POSE = (m, sw, sw2, hp, ls, la, partial) => {
  const P = { head: { ry: -(m.headYawRel || 0) }, right_ear: { rz: -la * Math.sin(ls) }, left_ear: { rz: la * Math.sin(ls) } };
  const ak = m.attackAnim || 0; if (ak > 0) { const f = 1 - Math.abs(10 - 2 * ak) / 10; P.head.rx = lerp(f, 0.87266463, -0.34906584) - 0.87266463; }
  const f2 = 1.2 * Math.min(1, la); P.right_front_leg = { rx: Math.cos(ls) * f2 }; P.left_front_leg = { rx: Math.cos(ls + Math.PI) * f2 }; P.right_hind_leg = { rx: P.left_front_leg.rx }; P.left_hind_leg = { rx: P.right_front_leg.rx };
  return P;
};
MOB_TYPES.hoglin = {
  hp: 40, speed: 0.3, w: 1.3964844, h: 1.4, hostile: true, sounds: 'hoglin', xp: [5, 5],
  drops: () => [['porkchop', 2, 4], ['leather', 0, 1]],
  canMate() { return true; }, canLove() { return true; },
  init(m) { m.zombify = 0; m.attackAnim = 0; m.persistent = false; if (Math.random() < 0.2) { m.growAge = -24000; m.w = m.T.w * 0.5; m.h = m.T.h * 0.5; } },
  save(m) { return { z: m.zombify || undefined }; }, load(m, x) { m.zombify = x.z || 0; },
  inherit(baby) { baby.persistent = true; },
  onHurt(m, amount, attacker) { if (attacker) { m.target = attacker; if (m.growAge < 0) m.panic = 100; for (const e of m.game.entities) if (e !== m && e.isMob && e.mobType === 'hoglin' && !e.dead && e.growAge >= 0 && e.distTo(m) < 16) e.target = attacker; } return true; },
  tickExtra(m) {
    if (m.attackAnim > 0) m.attackAnim--;
    if (m.dim !== 1 && !m.dead) { m.shake = true; if (++m.zombify > 300) { const g = m.game; const z = new Mob(g, m.dim, m.x, m.y, m.z, 'zoglin'); z.yaw = z.bodyYaw = m.yaw; z.growAge = m.growAge; z.w = m.w; z.h = m.h; g.addEntity(z); m.removed = true; m.dead = true; g.sound.play('entity.hoglin.converted_to_zombified', [m.x, m.y + 1, m.z], 1, 1, 'hostile'); } }
    else { m.shake = false; m.zombify = 0; }
  },
  brain(m, p, w) {
    if (w.difficulty === 0 && !m.persistent) { m.removed = true; return; }
    if (Animal.tick(m)) return;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    if (m.growAge < 0) { if (AI.panic(m, m.T.speed * 1.4)) return; const par = AI.nearest(m, 10, e => e.mobType === 'hoglin' && e.growAge >= 0, false); if (par && m.distTo(par) > 3) { m.steer(par.x, par.z, m.T.speed); return; } if (AI.stroll(m, m.T.speed * 0.4, 8)) return; return; }
    let t = AI.validTarget(m, m.target, 24) ? m.target : null;
    if (!t && w.tickCount % 10 === m.eid % 10 && w.difficulty > 0) t = AI.nearestPlayer(m, 16, q => q.survivalLike && m.canSee(q));
    m.target = t;
    if (t) { m.lookAt(t); m.steer(t.x, t.z, m.T.speed * 1.0); hoglinAttack(m, t, w); return; }
    const tempt = AI.tempter(m, ['crimson_fungus'], 10); if (tempt) { m.lookAt(tempt); if (m.distTo(tempt) > 2.5) m.steer(tempt.x, tempt.z, m.T.speed); return; }
    if (AI.stroll(m, m.T.speed * 0.4, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose: HOGLIN_POSE,
};
MOB_TYPES.zoglin = {
  hp: 40, speed: 0.3, w: 1.3964844, h: 1.4, hostile: true, sounds: 'zoglin', xp: [5, 5], burns: false,
  drops: () => [['rotten_flesh', 1, 3]],
  init(m) { m.attackAnim = 0; m.persistent = false; },
  onHurt(m, amount, attacker) { if (attacker && attacker.mobType !== 'zoglin') m.target = attacker; return true; },
  tickExtra(m) { if (m.attackAnim > 0) m.attackAnim--; },
  brain(m, p, w) {
    if (w.difficulty === 0) { m.removed = true; return; }
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    // Zoglin: attacks anything that is not a creeper or another zoglin
    let t = AI.validTarget(m, m.target, 24) ? m.target : null;
    if (!t && w.tickCount % 10 === m.eid % 10) t = AI.nearestPlayer(m, 16, q => q.survivalLike && m.canSee(q)) || AI.nearest(m, 16, e => e.mobType !== 'zoglin' && e.mobType !== 'creeper');
    m.target = t;
    if (t) { m.lookAt(t); m.steer(t.x, t.z, m.T.speed * 1.0); hoglinAttack(m, t, w); return; }
    if (AI.stroll(m, m.T.speed * 0.4, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose: HOGLIN_POSE,
};
Object.assign(MOB_SOUNDS, {
  hoglin: { ambient: 'entity.hoglin.ambient', hurt: 'entity.hoglin.hurt', death: 'entity.hoglin.death', step: 'entity.hoglin.step' },
  zoglin: { ambient: 'entity.zoglin.ambient', hurt: 'entity.zoglin.hurt', death: 'entity.zoglin.death', step: 'entity.zoglin.step' },
});
(function () {
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['angry', 'attack', 'converted_to_zombified', 'retreat']) s.add('entity.hoglin.' + k); for (const k of ['angry', 'attack']) s.add('entity.zoglin.' + k); return s; };
  // crimson fungus breeds hoglins
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) { if (e && e.isMob && e.mobType === 'hoglin' && stack && stack.id === 'crimson_fungus' && !e.dead) return Animal.feed(this, e, stack); return ie.call(this, e, stack); };
})();

// ---------- magma cube ----------
MODELS.magma_cube = (() => {
  const P = {}; const UV = [[0, 0], [0, 9], [0, 18], [0, 27], [32, 0], [32, 9], [32, 18], [32, 27]];
  for (let i = 0; i < 8; i++) P['cube' + i] = [[0, 0, 0], [[UV[i][0], UV[i][1], -4, 16 + i, -4, 8, 1, 8]]];
  P.inside_cube = [[0, 0, 0], [[24, 40, -2, 18, -2, 4, 4, 4]]];
  return JM([64, 64], P);
})();
ENTITY_TEX_PATHS.magma_cube = ['entity/slime/magmacube.png'];
SKIN_PAINTERS.magma_cube = () => paintModelSkin('magma_cube', (name, c, face, x, y) => name === 'inside_cube' ? ['#ff9a20', 1, 30] : ['#3a1008', 1, 20]);
MOB_TYPES.magma_cube = {
  hp: 1, speed: 0.2, w: 0.52, h: 0.52, hostile: true, fireImmune: true, noFall: true, noDrown: true, bright: true, sounds: 'magma_cube', needsDark: false,
  xp: (m) => [m.size, m.size], drops: (m) => m.size > 1 ? [['magma_cream', -2, 1]] : [],
  init(m) { slimeSetSize(m, 1 << Math.floor(Math.random() * 3)); m.jumpDelay = 10 + Math.floor(Math.random() * 20); m.squish = 0; m.squishO = 0; m.persistent = false; },
  save(m) { return { s: m.size }; }, load(m, x) { const hp = m.health; slimeSetSize(m, x.s || 1); m.health = hp; },
  onHurt(m, amount, attacker, kind) { if (kind === 'lava' || kind === 'fire' || kind === 'in_fire' || kind === 'fall') return false; return true; },
  tickExtra(m) { m.fireTicks = 0; },
  onDeath(m) {
    if (m.size <= 1) return; const n = 2 + Math.floor(Math.random() * 3), s = m.size >> 1;
    for (let i = 0; i < n; i++) { const c = new Mob(m.game, m.dim, m.x + ((i % 2) - 0.5) * s / 4, m.y + 0.5, m.z + ((i >> 1) - 0.5) * s / 4, 'magma_cube'); slimeSetSize(c, s); c.yaw = Math.random() * Math.PI * 2; m.game.addEntity(c); }
  },
  brain(m, p, w) {
    if (w.difficulty === 0) { m.removed = true; return; }
    const valid = !p.dead && p.dim === m.dim && p.survivalLike && !p.effects.invisibility;
    const target = valid && m.distTo(p) < 16 && (m.target === p || m.canSee(p)) ? p : null; m.target = target;
    if (target) { const want = Math.atan2(-(target.x - m.x), -(target.z - m.z)); let d = want - m.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; m.yaw += clamp(d, -0.17, 0.17); }
    else if (Math.random() < 0.0125) m.yaw = Math.random() * Math.PI * 2;
    m.squishO = m.squish; m.wantJump = false; m.moveSpeed = 0; const g = m.game;
    if (m.onGround) {
      if (m.landed === false) { m.landed = true; m.targetSquish = -0.5; g.sound.play(m.size <= 1 ? 'entity.magma_cube.squish_small' : 'entity.magma_cube.squish', [m.x, m.y, m.z], 0.4 * m.size, ((Math.random() - Math.random()) * 0.2 + 1) / 0.8, 'hostile'); g.particles.colored(m.dim, m.x, m.y + 0.1, m.z, 0xff6010, 3 * m.size, m.w, 0.08, 12); }
      if (--m.jumpDelay <= 0) {
        m.jumpDelay = (10 + Math.floor(Math.random() * 20)) * 4; if (target) m.jumpDelay = Math.floor(m.jumpDelay / 3);
        m.vy = 0.42 + m.size * 0.1; m.moveSpeed = 0.2 + 0.1 * m.size; m.landed = false; m.targetSquish = 1;
        const l = 0.2 * m.size * 0.5; m.vx += -Math.sin(m.yaw) * l; m.vz += -Math.cos(m.yaw) * l;
        g.sound.play('entity.magma_cube.jump', [m.x, m.y, m.z], 0.4 * m.size, ((Math.random() - Math.random()) * 0.2 + 1) * 0.8, 'hostile');
      } else { m.vx *= 0.5; m.vz *= 0.5; }
    } else m.moveSpeed = 0.2 + 0.1 * m.size;
    m.squish = (m.squish || 0) + ((m.targetSquish || 0) - (m.squish || 0)) * 0.5; m.targetSquish = (m.targetSquish || 0) * 0.6;
    // MagmaCube deals damage at every size: size + 2 (difficulty scaled)
    if (target && m.attackCooldown <= 0) {
      const bb = target.aabb(), mb = m.aabb();
      if (bb[0] < mb[3] + 0.1 && bb[3] > mb[0] - 0.1 && bb[1] < mb[4] && bb[4] > mb[1] && bb[2] < mb[5] + 0.1 && bb[5] > mb[2] - 0.1 && m.canSee(target)) { m.attackCooldown = 10; if (target.hurt(diffScaled(g, m.size + 2), 'mob', false, m)) g.sound.play('entity.slime.attack', [m.x, m.y, m.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'hostile'); }
    }
  },
  pose(m, sw, sw2, hp, ls, la, partial) { let f = lerp(m.squishO || 0, m.squish || 0, partial || 0); if (f < 0) f = 0; const P = {}; for (let i = 0; i < 8; i++) P['cube' + i] = { dy: -(4 - i) * f * 1.7 }; return P; },
  renderScale(m) { return m.size; },
  xform(m, M, partial) { const sq = lerp(m.squishO || 0, m.squish || 0, partial || 0) / (m.size * 0.5 + 1); const f1 = 1 / (sq + 1); M4.s(M, f1, 1 / f1, f1); },
};
MOB_SOUNDS.magma_cube = { ambient: null, hurt: 'entity.magma_cube.hurt', death: 'entity.magma_cube.death', step: null, small: { hurt: 'entity.magma_cube.hurt_small', death: 'entity.magma_cube.death_small' } };
(function () {
  const ms = SFX.mobSound;
  SFX.mobSound = function (e, kind) { if (e.mobType === 'magma_cube' && (e.size || 1) <= 1 && (kind === 'hurt' || kind === 'death')) return 'entity.magma_cube.' + kind + '_small'; return ms.call(this, e, kind); };
  const mv = SFX.mobVolume; SFX.mobVolume = function (e) { return e.mobType === 'magma_cube' ? 0.4 * (e.size || 1) : e.mobType === 'ghast' ? 5 : mv.call(this, e); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['jump', 'squish', 'squish_small', 'hurt_small', 'death_small']) s.add('entity.magma_cube.' + k); return s; };
  // magma cubes and slimes make their own landing sounds (no footsteps)
  const ms2 = Game.prototype.moveSounds;
  Game.prototype.moveSounds = function (e, dx, dy, dz) { if (e && (e.mobType === 'magma_cube' || e.mobType === 'ghast' || e.mobType === 'phantom')) return; return ms2.call(this, e, dx, dy, dz); };
})();

// ---------- Nether spawning (nether_wastes) and the fortress list with zombified piglins and magma cubes ----------
const NETHER_WASTES_MONSTERS = [['zombified_piglin', 100], ['ghast', 50], ['magma_cube', 2], ['enderman', 1], ['piglin', 15]];
(function () {
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) {
    if (dim.id === 1) {
      if (game.worldGen && typeof Fortress !== 'undefined' && Fortress.pieceAt(game.worldGen, x, y, z)) {
        const k = Math.random() * 28; return k < 10 ? 'blaze' : k < 15 ? 'zombified_piglin' : k < 23 ? 'wither_skeleton' : k < 25 ? 'skeleton' : 'magma_cube';
      }
      const below = dim.getBlock(x, y - 1, z) & ID_MASK; if (BID.nether_wart_block !== undefined && below === BID.nether_wart_block) return null;
      const t = pickW(NETHER_WASTES_MONSTERS)[0];
      if (t === 'ghast') {
        if (Math.random() >= 1 / 20) return null; // Ghast.checkGhastSpawnRules: random(20) == 0
        for (let dx = -2; dx <= 2; dx += 2) for (let dz = -2; dz <= 2; dz += 2) for (let dy = 0; dy < 4; dy++) { const v = dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK; if (B_SOLID[v] || BLOCKS[v].fluid) return null; }
      }
      return t;
    }
    return pm(game, dim, x, y, z, dark);
  };
  // the Nether ignores the darkness rule for these (its monster_spawn_block_light_limit is 15)
  const tk = MobSpawner.prototype.tick;
  MobSpawner.prototype.tick = function () {
    const g = this.game, w = g.world, p = g.player; const r = tk.call(this);
    if (!w || !p || p.dead || g.dim.id !== 1 || !w.rules.spawn_mobs || !w.rules.spawn_monsters || w.difficulty === 0 || w.tickCount % 20 !== 0) return r;
    const dim = g.dim; let hostile = 0; for (const e of g.entities) if (e.isMob && e.dim === 1 && !e.T.passive) hostile++;
    if (hostile >= 35) return r;
    for (let i = 0; i < 48; i++) {
      const ang = Math.random() * Math.PI * 2, dist = 24 + Math.random() * 56; const x = Math.floor(p.x + Math.cos(ang) * dist), z = Math.floor(p.z + Math.sin(ang) * dist);
      if (!dim.isLoaded(x, z)) continue; let y = 10 + Math.floor(Math.random() * 110);
      // NaturalSpawner tries every chunk every tick; this samples a column and drops to the floor below an air pocket
      if (B_SOLID[dim.getBlock(x, y, z) & ID_MASK]) continue;
      for (let k = 0; k < 24 && y > 6 && !B_SOLID[dim.getBlock(x, y - 1, z) & ID_MASK] && !BLOCKS[dim.getBlock(x, y - 1, z) & ID_MASK].fluid; k++) y--;
      const b0 = dim.getBlock(x, y - 1, z) & ID_MASK, b1 = dim.getBlock(x, y, z) & ID_MASK, b2 = dim.getBlock(x, y + 1, z) & ID_MASK;
      if (!B_FULL[b0] || b0 === BID.bedrock || B_SOLID[b1] || B_SOLID[b2] || BLOCKS[b1].fluid || BLOCKS[b2].fluid) continue;
      const t = pickMonster(g, dim, x, y, z, true); if (!t || !['zombified_piglin', 'ghast', 'magma_cube', 'piglin', 'hoglin', 'enderman', 'skeleton'].includes(t)) continue;
      // groups of up to 4 (MobSpawnSettings: min 4, max 4)
      for (let k = 0; k < (t === 'ghast' ? 1 : 1 + Math.floor(Math.random() * 4)); k++) { const sx = x + (k ? Math.floor(Math.random() * 5) - 2 : 0), sz = z + (k ? Math.floor(Math.random() * 5) - 2 : 0); if (k && (B_SOLID[dim.getBlock(sx, y, sz) & ID_MASK] || !B_FULL[dim.getBlock(sx, y - 1, sz) & ID_MASK])) continue; g.addEntity(new Mob(g, 1, sx + 0.5, y, sz + 0.5, t)); hostile++; }
      if (hostile >= 35) break;
    }
    return r;
  };
  // hitting projectiles that are not mobs (fireballs) deflects them
  const at = Game.prototype.attack;
  Game.prototype.attack = function (e) { if (e && e.hittable && !e.isMob) { e.hurt(1, this.player); this.player.attackTicker = 0; return; } return at.call(this, e); };
  const nr = netRebuild;
  netRebuild = function (game, cls, f) { if (cls !== 'LargeFireball') return nr(game, cls, f); const e = Object.create(LargeFireball.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; return e; };
})();
