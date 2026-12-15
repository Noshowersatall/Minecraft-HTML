// ===== Player: movement physics (Java constants), health, hunger, XP, effects, inventory =====
const EFFECTS = {
  speed: { name: 'Speed', good: true }, slowness: { name: 'Slowness' }, haste: { name: 'Haste', good: true }, mining_fatigue: { name: 'Mining Fatigue' },
  strength: { name: 'Strength', good: true }, instant_health: { name: 'Instant Health', good: true, instant: true }, instant_damage: { name: 'Instant Damage', instant: true },
  jump_boost: { name: 'Jump Boost', good: true }, nausea: { name: 'Nausea' }, regeneration: { name: 'Regeneration', good: true }, resistance: { name: 'Resistance', good: true },
  fire_resistance: { name: 'Fire Resistance', good: true }, water_breathing: { name: 'Water Breathing', good: true }, invisibility: { name: 'Invisibility', good: true },
  blindness: { name: 'Blindness' }, night_vision: { name: 'Night Vision', good: true }, hunger: { name: 'Hunger' }, weakness: { name: 'Weakness' }, poison: { name: 'Poison' },
  wither: { name: 'Wither' }, health_boost: { name: 'Health Boost', good: true }, absorption: { name: 'Absorption', good: true }, saturation: { name: 'Saturation', good: true, instant: true },
  levitation: { name: 'Levitation' }, slow_falling: { name: 'Slow Falling', good: true }, glowing: { name: 'Glowing' }, luck: { name: 'Luck', good: true },
};
class Player extends Entity {
  constructor(game, dim, x, y, z) {
    super(game, dim, x, y, z);
    this.w = 0.6; this.h = 1.8;
    this.health = 20; this.food = 20; this.saturation = 5; this.exhaustion = 0; this.foodTimer = 0;
    this.xpLevel = 0; this.xpProgress = 0; this.xpTotal = 0;
    this.air = 300; this.absorption = 0;
    this.gamemode = 'survival'; this.flying = false;
    this.inv = new Array(36).fill(null); this.armor = [null, null, null, null]; this.offhand = null;
    this.selected = 0; this.cursor = null; this.craft2 = new Array(4).fill(null);
    this.effects = {};
    this.hurtTime = 0; this.invuln = 0; this.lastHurt = 0;
    this.sprinting = false; this.sneaking = false; this.jumpTicks = 0;
    this.attackTicker = 100; this.spawn = null; this.deathCount = 0;
    this.input = { f: 0, s: 0, jump: false, sneak: false, sprint: false };
    this.walkDist = 0; this.prevWalkDist = 0; this.bob = 0; this.prevBob = 0;
    this.portalTime = 0; this.portalCooldown = 0;
  }
  eyeHeight() { return this.sneaking && !this.flying ? 1.27 : 1.62; }
  get creative() { return this.gamemode === 'creative'; }
  get spectator() { return this.gamemode === 'spectator'; }
  get survivalLike() { return this.gamemode === 'survival' || this.gamemode === 'adventure'; }
  heldStack() { return this.inv[this.selected]; }
  effectLevel(id) { const e = this.effects[id]; return e ? e.amp + 1 : 0; }
  // a non-finite position, velocity or rotation (a zero-length direction somewhere) would hide the whole world:
  // the view shows only the sky and white fog. Keep the last valid state and fall back to it.
  sanitize() {
    const F = Number.isFinite;
    if (F(this.x) && F(this.y) && F(this.z)) { this._good = [this.x, this.y, this.z]; }
    else { const g = this._good || (this.game.world && this.game.world.spawn ? [this.game.world.spawn.x + 0.5, this.game.world.spawn.y, this.game.world.spawn.z + 0.5] : [0.5, 100, 0.5]); console.warn('player position was invalid; restored', g); this.x = g[0]; this.y = g[1]; this.z = g[2]; this.px = this.x; this.py = this.y; this.pz = this.z; this.vx = this.vy = this.vz = 0; this.fallDistance = 0; }
    if (!(F(this.vx) && F(this.vy) && F(this.vz))) { this.vx = this.vy = this.vz = 0; }
    if (!F(this.yaw)) this.yaw = 0; if (!F(this.pitch)) this.pitch = 0; if (!F(this.fallDistance)) this.fallDistance = 0;
  }
  tick() {
    this.sanitize();
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw;
    this.prevWalkDist = this.walkDist; this.prevBob = this.bob;
    this.age++;
    if (this.dead) return;
    const dim = this.dimObj;
    if (!dim.isLoaded(Math.floor(this.x), Math.floor(this.z))) return; // wait for terrain
    this.attackTicker++;
    if (this.invuln > 0) this.invuln--;
    if (this.hurtTime > 0) this.hurtTime--;
    const inp = this.input;
    if (this.vehicle) {
      const v = this.vehicle;
      if (v.removed || v.dim !== this.dim || inp.sneak) this.dismount();
      else { this.sneaking = false; this.h = 1.8; this.sprinting = false; this.flying = false; this.updateFluids(); this.fallDistance = 0; this.bob *= 0.6; this.tickStatus(); return; }
    }
    // sneak height
    if (!this.flying && !this.spectator) {
      this.sneaking = inp.sneak;
      this.h = this.sneaking ? 1.5 : 1.8;
      if (!this.sneaking && this.wasSneakH) { const bb = this.aabb(); const boxes = this.collectBoxes(bb, []); if (boxes.some(b => b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2])) { this.sneaking = true; this.h = 1.5; } }
      this.wasSneakH = this.sneaking;
    } else { this.sneaking = false; this.h = 1.8; }
    this.updateFluids();
    // sprint state
    const canSprint = (this.food > 6 || this.creative || this.flying) && !this.sneaking && !this.effects.blindness;
    if (inp.sprint && inp.f > 0 && canSprint && !this.usingItem) this.sprinting = true;
    if (inp.f <= 0 || !canSprint || (this.hCollide && !this.flying) || this.usingItem) this.sprinting = false;
    this.travel();
    // walking distance (for bobbing & step sounds)
    const hd = Math.hypot(this.x - this.px, this.z - this.pz);
    if (this.onGround && !this.flying) { this.walkDist += hd * 0.6; this.bob += (Math.min(0.1, hd) - this.bob) * 0.4; } else this.bob *= 0.6;
    this.game.moveSounds(this, this.x - this.px, this.y - this.py, this.z - this.pz);
    if (this.inWater && hd > 0.01 && this.sprinting && this.age % 10 === 0) this.addExhaustion(0.01 * hd * 10);
    else if (this.sprinting && this.onGround) this.addExhaustion(0.1 * hd);
    else if (this.inWater) this.addExhaustion(0.01 * hd);
    this.tickStatus();
  }
  travel() {
    const inp = this.input;
    let f = inp.f * 0.98, s = inp.s * 0.98;
    // sneaking speed 0.3, Swift Sneak +0.15 per level (SNEAKING_SPEED attribute)
    if (this.sneaking && !this.flying) { const sk = Math.min(1, 0.3 + 0.15 * (typeof armorEnch === 'function' ? armorEnch(this, 'swift_sneak', 2) : 0)); f *= sk; s *= sk; }
    if (this.usingItem) { f *= 0.2; s *= 0.2; }
    if (this.spectator) { this.flying = true; }
    // Soul Speed on soul sand and soul soil: +0.03 * (1 + 0.35 * level) movement speed, and no slowdown
    const feetId = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.5), Math.floor(this.z)) & ID_MASK;
    const soulBlock = feetId === BID.soul_sand || (BID.soul_soil !== undefined && feetId === BID.soul_soil);
    const soulSpeed = soulBlock && this.onGround && typeof armorEnch === 'function' ? armorEnch(this, 'soul_speed', 3) : 0;
    this.soulSpeeding = soulSpeed > 0;
    const speedAttr = (0.1 + (soulSpeed ? 0.03 * (1 + 0.35 * soulSpeed) : 0)) * (1 + 0.2 * this.effectLevel('speed')) * Math.max(0, 1 - 0.15 * this.effectLevel('slowness'));
    const yaw = this.yaw;
    const accel = (amount) => {
      let l = f * f + s * s; if (l < 1e-4) return;
      l = Math.sqrt(l); if (l < 1) l = 1; l = amount / l;
      const ff = f * l, ss = s * l;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      // yaw 0 = looking toward -Z (north); forward = (-sin, -cos), right = (cos, -sin)
      this.vx += -sin * ff + cos * ss;
      this.vz += -cos * ff - sin * ss;
    };
    if (this.flying) {
      const fs = (this.sprinting ? 0.1 : 0.05);
      accel(fs * (this.onGround ? 1 : 1));
      if (inp.jump) this.vy += 0.15; if (inp.sneak) this.vy -= 0.15;
      if (this.spectator) { this.x += this.vx; this.y += this.vy; this.z += this.vz; this.onGround = false; }
      else this.move(this.vx, this.vy, this.vz);
      this.vx *= 0.91; this.vz *= 0.91; this.vy *= 0.6;
      if (this.onGround && !this.spectator && this.creative) this.flying = false;
      this.fallDistance = 0;
      return;
    }
    if (this.inWater || this.inLava) {
      const lava = this.inLava && !this.inWater;
      const y0 = this.y;
      // Depth Strider: water movement efficiency level/3 (halved off the ground) eases drag toward 0.546 and acceleration toward the walking speed
      let wDrag = lava ? 0.5 : (this.sprinting ? 0.9 : 0.8), wAcc = 0.02;
      const ds = lava || typeof armorEnch !== 'function' ? 0 : Math.min(3, armorEnch(this, 'depth_strider', 3)) / 3 * (this.onGround ? 1 : 0.5);
      if (ds > 0) { wDrag += (0.54600006 - wDrag) * ds; wAcc += (speedAttr * (this.sprinting ? 1.3 : 1) - wAcc) * ds; }
      accel(wAcc);
      if (inp.jump) this.vy += 0.04;
      if (inp.sneak) this.vy -= 0.04;
      this.sneakEdge = false;
      this.move(this.vx, this.vy, this.vz);
      const dragH = wDrag, dragV = lava ? 0.5 : 0.8;
      this.vx *= dragH; this.vz *= dragH; this.vy *= dragV;
      this.vy -= lava ? 0.02 : 0.005;
      // jump out of fluid onto a ledge
      if (this.hCollide) { const bb = this.aabb(this.x + this.vx, this.y + this.vy + 0.6, this.z + this.vz); const boxes = this.collectBoxes(bb, []); const free = !boxes.some(b => b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2]); if (free) this.vy = 0.3; }
      return;
    }
    // land / air
    const below = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.5), Math.floor(this.z));
    const slip = this.onGround ? BLOCKS[below & ID_MASK].slip : 1;
    const fr = slip * 0.91;
    if (this.onGround) {
      const sp = speedAttr * (this.sprinting ? 1.3 : 1);
      accel(sp * (0.21600002 / (slip * slip * slip)));
    } else accel(this.sprinting ? 0.026 : 0.02);
    // jumping
    if (this.jumpTicks > 0) this.jumpTicks--;
    if (inp.jump && this.onGround && this.jumpTicks === 0) {
      this.vy = 0.42 + 0.1 * this.effectLevel('jump_boost');
      if (this.sprinting) { this.vx += -Math.sin(this.yaw) * 0.2; this.vz += -Math.cos(this.yaw) * 0.2; this.addExhaustion(0.2); } else this.addExhaustion(0.05);
      this.jumpTicks = 10;
    }
    // ladders
    if (this.onClimbable) {
      this.vx = clamp(this.vx, -0.15, 0.15); this.vz = clamp(this.vz, -0.15, 0.15);
      this.vy = Math.max(this.vy, this.sneaking ? 0 : -0.15);
      this.fallDistance = 0;
    }
    this.sneakEdge = this.sneaking;
    this.move(this.vx, this.vy, this.vz);
    if (this.onClimbable && (this.hCollide || this.input.jump)) this.vy = 0.2;
    // gravity & drag
    if (this.effects.levitation) this.vy += (0.05 * this.effectLevel('levitation') - this.vy) * 0.2;
    else this.vy -= (this.effects.slow_falling && this.vy < 0 ? 0.01 : 0.08);
    this.vy *= 0.98;
    this.vx *= fr; this.vz *= fr;
    // block speed factor: soul sand slows to 0.4 unless Soul Speed (Block.getSpeedFactor)
    if (this.onGround && feetId === BID.soul_sand && !soulSpeed) { this.vx *= 0.4; this.vz *= 0.4; }
    if (Math.abs(this.vx) < 0.003) this.vx = 0; if (Math.abs(this.vz) < 0.003) this.vz = 0;
    if (this.effects.slow_falling) this.fallDistance = 0;
  }
  onLand(dist) {
    if (!this.survivalLike || !this.game.world.rules.fall_damage) return;
    const blk = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
    let dmg = Math.ceil(dist - 3 - this.effectLevel('jump_boost'));
    if ((blk & ID_MASK) === BID.hay_block) dmg = Math.ceil(dmg * 0.2);
    if (BLOCKS[blk & ID_MASK].bed) dmg = Math.ceil(dmg * 0.5);
    if (dmg > 0) { this.game.sound.play(dmg > 4 ? 'entity.player.big_fall' : 'entity.player.small_fall', [this.x, this.y, this.z], 1, 1, 'player'); SFX.block(this.game, 'fall', blk, Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z), 'player'); this.hurt(dmg, 'fall', true); }
  }
  addExhaustion(e) { if (this.survivalLike && this.game.world.difficulty >= 0) this.exhaustion = Math.min(40, this.exhaustion + e); }
  tickStatus() {
    const w = this.game.world; const rules = w.rules;
    if (this.cooldowns) for (const k in this.cooldowns) if (--this.cooldowns[k] <= 0) delete this.cooldowns[k];
    // effects
    for (const id in this.effects) {
      const e = this.effects[id];
      if (id === 'regeneration') { const iv = Math.max(1, 50 >> e.amp); if (e.dur % iv === 0) this.heal(1); }
      if (id === 'poison') { const iv = Math.max(1, 25 >> e.amp); if (e.dur % iv === 0 && this.health > 1) this.hurt(1, 'magic', true); }
      if (id === 'wither') { const iv = Math.max(1, 40 >> e.amp); if (e.dur % iv === 0) this.hurt(1, 'wither', true); }
      if (id === 'hunger') this.addExhaustion(0.005 * (e.amp + 1));
      if (id === 'saturation') { this.food = Math.min(20, this.food + e.amp + 1); this.saturation = Math.min(this.food, this.saturation + (e.amp + 1) * 2); }
      if (e.dur !== -1) { e.dur--; if (e.dur <= 0) { delete this.effects[id]; if (id === 'absorption') this.absorption = 0; } }
    }
    if (this.spectator) { this.air = 300; return; }
    // hunger
    const diff = w.difficulty;
    if (diff === 0 && this.age % 20 === 0) { if (this.health < 20) this.heal(1); if (this.food < 20 && this.age % 40 === 0) this.food++; }
    if (this.exhaustion > 4) { this.exhaustion -= 4; if (this.saturation > 0) this.saturation = Math.max(0, this.saturation - 1); else if (diff > 0) this.food = Math.max(0, this.food - 1); }
    if (this.survivalLike) {
      if (rules.natural_health_regeneration && this.saturation > 0 && this.food >= 20 && this.health < this.maxHealth()) {
        if (++this.foodTimer >= 10) { const s = Math.min(this.saturation, 6); this.heal(s / 6); this.addExhaustion(s); this.foodTimer = 0; }
      } else if (rules.natural_health_regeneration && this.food >= 18 && this.health < this.maxHealth()) {
        if (++this.foodTimer >= 80) { this.heal(1); this.addExhaustion(6); this.foodTimer = 0; }
      } else if (this.food <= 0) {
        if (++this.foodTimer >= 80) { if (this.health > 10 || diff >= 3 || (this.health > 1 && diff >= 2)) this.hurt(1, 'starve', true); this.foodTimer = 0; }
      } else this.foodTimer = 0;
    }
    // drowning
    if (this.eyeInWater && !this.effects.water_breathing && !this.creative) {
      { const rs = armorEnch(this, 'respiration', 0); if (!(rs > 0 && Math.floor(Math.random() * (rs + 1)) > 0)) this.air--; }
      if (this.air <= -20) { this.air = 0; if (rules.drowning_damage) this.hurt(2, 'drown', true); }
    } else if (this.air < 300) this.air = Math.min(300, this.air + 4);
    // lava / fire
    if (this.inLava && !this.creative) {
      if (!this.effects.fire_resistance && rules.fire_damage) this.hurt(4, 'lava');
      this.fireTicks = 300;
    }
    if ((this.inFire || this.onCampfire) && !this.creative && !this.spectator) {
      if (this.inFire) this.fireTicks = Math.max(this.fireTicks, 160);
      if (!this.effects.fire_resistance && rules.fire_damage) this.hurt(!this.inFire && this.onCampfire === 2 ? 2 : 1, this.inFire ? 'in_fire' : 'campfire');
    }
    if (this.inWater) { if (this.fireTicks > 0) this.game.sound.play('entity.generic.extinguish_fire', [this.x, this.y + 1, this.z], 0.7, 1.6 + (Math.random() - Math.random()) * 0.4, 'player'); this.fireTicks = 0; }
    if (this.fireTicks > 0) {
      this.fireTicks--;
      if (this.fireTicks % 20 === 0 && !this.effects.fire_resistance && !this.creative && rules.fire_damage) this.hurt(1, 'fire', true);
    }
    // magma & cactus
    const under = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.1), Math.floor(this.z));
    if ((under & ID_MASK) === BID.magma_block && !this.sneaking && this.onGround && !this.effects.fire_resistance) this.hurt(1, 'hot_floor');
    if (this.touchingBlock(BID.cactus)) this.hurt(1, 'cactus');
    // void
    if (this.y < WORLD_MIN_Y - 64) this.hurt(4, 'void', true);
  }
  touchingBlock(id) {
    const bb = this.aabb(); bb[0] -= 0.01; bb[2] -= 0.01; bb[3] += 0.01; bb[5] += 0.01; bb[1] -= 0.01;
    for (let x = Math.floor(bb[0]); x <= Math.floor(bb[3]); x++) for (let y = Math.floor(bb[1]); y <= Math.floor(bb[4]); y++) for (let z = Math.floor(bb[2]); z <= Math.floor(bb[5]); z++) {
      if ((this.dimObj.getBlock(x, y, z) & ID_MASK) !== id) continue;
      const bx = [x + 1 / 16, y, z + 1 / 16, x + 15 / 16, y + 1, z + 15 / 16];
      if (bb[0] < bx[3] && bb[3] > bx[0] && bb[1] < bx[4] && bb[4] > bx[1] && bb[2] < bx[5] && bb[5] > bx[2]) return true;
    }
    return false;
  }
  maxHealth() { return 20 + 4 * this.effectLevel('health_boost'); }
  heal(n) { if (this.dead) return; this.health = Math.min(this.maxHealth(), this.health + n); }
  armorPoints() { let p = 0, t = 0; for (const a of this.armor) if (a && ITEMS[a.id].armor) { p += ITEMS[a.id].armor.points; t += ITEMS[a.id].armor.toughness; } return [p, t]; }
  hurt(amount, source, bypassArmor, attacker) {
    if (this.dead || this.creative || this.spectator) { if (source !== 'void' && source !== 'kill') return false; if (this.spectator) return false; }
    if (source === 'kill') { this.health = 0; this.game.sound.play('entity.player.death', [this.x, this.y + 1, this.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'player'); this.die(source, attacker); return true; }
    const diff = this.game.world.difficulty;
    if (attacker && attacker.isMob) { if (diff === 0) amount = 0; else if (diff === 1) amount = Math.min(amount / 2 + 1, amount); else if (diff === 3) amount *= 1.5; }
    if (amount <= 0) return false;
    if (this.invuln > 10) { if (amount <= this.lastHurt) return false; const d = amount - this.lastHurt; this.lastHurt = amount; amount = d; }
    else { this.lastHurt = amount; this.invuln = 20; this.hurtTime = 10; }
    if (!bypassArmor) {
      const [pts, tough] = this.armorPoints();
      amount = amount * (1 - Math.min(20, Math.max(pts / 5, pts - 4 * amount / (tough + 8))) / 25);
      // armor durability
      for (let i = 0; i < 4; i++) { const a = this.armor[i]; const ub = enchLevel(a, 'unbreaking'); if (a && ITEMS[a.id].durability && !ITEMS[a.id].noHurtDamage && !(ub > 0 && Math.random() >= 0.6 && Math.floor(Math.random() * (ub + 1)) > 0)) { a.damage = (a.damage || 0) + Math.max(1, Math.floor(amount / 4)); if (a.damage >= ITEMS[a.id].durability) { this.armor[i] = null; this.game.sound && this.game.sound.play('break'); } } }
    }
    if (this.effects.resistance && source !== 'void') amount *= Math.max(0, 1 - 0.2 * this.effectLevel('resistance'));
    // enchantment protection factor (vanilla: Protection 1/level, specialised 2/level, Feather Falling 3/level, capped at 20 -> 80%)
    if (source !== 'void' && source !== 'starve' && source !== 'kill') {
      let epf = armorEnch(this, 'protection');
      if (['fire', 'in_fire', 'lava', 'campfire', 'hot_floor'].includes(source)) epf += 2 * armorEnch(this, 'fire_protection');
      if (source === 'explosion') epf += 2 * armorEnch(this, 'blast_protection');
      if (source === 'arrow' || source === 'thrown') epf += 2 * armorEnch(this, 'projectile_protection');
      if (source === 'fall') epf += 3 * armorEnch(this, 'feather_falling', 3);
      if (epf > 0) amount *= 1 - Math.min(20, epf) / 25;
    }
    if (attacker && attacker.isMob && !attacker.dead) { const th = armorEnch(this, 'thorns'); if (th && Math.random() < 0.15 * th) attacker.hurt(1 + Math.floor(Math.random() * 4), this, 'thorns'); }
    if (this.absorption > 0) { const a = Math.min(this.absorption, amount); this.absorption -= a; amount -= a; }
    this.addExhaustion(0.1);
    this.health -= amount;
    // LivingEntity: the death sound replaces the hurt sound on the killing blow; burning and drowning have their own hurt sounds
    this.game.sound.play(this.health <= 0 ? 'entity.player.death' : ['fire', 'in_fire', 'lava', 'campfire', 'hot_floor'].includes(source) ? 'entity.player.hurt_on_fire' : source === 'drown' ? 'entity.player.hurt_drown' : 'entity.player.hurt', [this.x, this.y + 1, this.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'player');
    this.game.onPlayerHurt && this.game.onPlayerHurt(amount, source);
    if (this.health <= 0) this.die(source, attacker);
    return true;
  }
  die(source, attacker) {
    if (this.dead) return;
    this.health = 0; this.dead = true; this.deathCount++; if (this.vehicle) this.dismount();
    this.game.onPlayerDeath(source, attacker);
  }
  // XP (Java formulas)
  xpToNext(l = this.xpLevel) { return l >= 30 ? 112 + (l - 30) * 9 : l >= 15 ? 37 + (l - 15) * 5 : 7 + l * 2; }
  addXP(n) {
    this.xpTotal = Math.max(0, this.xpTotal + n);
    this.xpProgress += n / this.xpToNext();
    while (this.xpProgress >= 1) { this.xpProgress = (this.xpProgress - 1) * this.xpToNext(); this.xpLevel++; this.xpProgress /= this.xpToNext(); if (this.xpLevel % 5 === 0 && (this.lastLevelUpAge === undefined || this.lastLevelUpAge < this.age - 100)) { this.lastLevelUpAge = this.age; this.game.sound.play('entity.player.levelup', [this.x, this.y + 1, this.z], (this.xpLevel > 30 ? 1 : this.xpLevel / 30) * 0.75, 1, 'player'); } }
    while (this.xpProgress < 0 && this.xpLevel > 0) { this.xpLevel--; this.xpProgress = 1 + this.xpProgress * 1; }
    if (this.xpProgress < 0) this.xpProgress = 0;
  }
  addXPLevels(n) { this.xpLevel = Math.max(0, this.xpLevel + n); }
  // inventory helpers
  give(stack) {
    // returns leftover count
    const max = itemMaxStack(stack.id);
    let n = stack.count;
    for (let pass = 0; pass < 2 && n > 0; pass++) for (let i = 0; i < 36 && n > 0; i++) {
      const s = this.inv[i];
      if (pass === 0 && s && sameItem(s, stack) && s.count < max) { const k = Math.min(n, max - s.count); s.count += k; n -= k; }
      if (pass === 1 && !s) { const k = Math.min(n, max); this.inv[i] = Object.assign({}, stack, { count: k }); n -= k; }
    }
    return n;
  }
  countItem(id) { let n = 0; for (const s of this.inv) if (s && s.id === id) n += s.count; return n; }
  attackStrength(partial = 0) {
    const it = this.heldStack(); const sp = it && ITEMS[it.id].attackSpeed ? ITEMS[it.id].attackSpeed : 4;
    const delay = 20 / (sp * (1 + 0.1 * this.effectLevel('haste')) * Math.max(0.1, 1 - 0.1 * this.effectLevel('mining_fatigue')));
    return clamp((this.attackTicker + partial + 0.5) / delay, 0, 1);
  }
}
