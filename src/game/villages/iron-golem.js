// ===== Villages, part 4: the iron golem =====
// IronGolem: 100 health, never takes fall damage or knockback, guards villages against monsters (not creepers) and players
// the villagers hate (reputation -100 or lower), hits for attackDamage/2 + random(attackDamage) (attack damage 15) and
// throws its target up 0.4, cracks as it loses health, is repaired with iron ingots (+25), offers villagers a poppy,
// and drops 3-5 iron ingots and 0-2 poppies. Built ones (iron blocks in a T with a carved pumpkin or jack o'lantern on
// top) never attack players.

// IronGolemModel (128x128)
MODELS.iron_golem = { tex: [128, 128], parts: {
  head: { p: [0, -7, -2], c: [{ o: [-4, -12, -5.5], s: [8, 10, 8], uv: [0, 0] }, { o: [-1, -5, -7.5], s: [2, 4, 2], uv: [24, 0] }] },
  body: { p: [0, -7, 0], c: [{ o: [-9, -2, -6], s: [18, 12, 11], uv: [0, 40] }, { o: [-4.5, 10, -3], s: [9, 5, 6], uv: [0, 70], g: 0.5 }] },
  right_arm: { p: [0, -7, 0], c: [{ o: [-13, -2.5, -3], s: [4, 30, 6], uv: [60, 21] }] },
  left_arm: { p: [0, -7, 0], c: [{ o: [9, -2.5, -3], s: [4, 30, 6], uv: [60, 58] }] },
  right_leg: { p: [-4, 11, 0], c: [{ o: [-3.5, -3, -3], s: [6, 16, 5], uv: [37, 0] }] },
  left_leg: { p: [5, 11, 0], c: [{ o: [-3.5, -3, -3], s: [6, 16, 5], uv: [60, 0], m: true }] },
} };
const triangleWave = (x, p) => (Math.abs((((x % p) + p) % p) - p * 0.5) - p * 0.25) / (p * 0.25);
MOB_TYPES.iron_golem = {
  hp: 100, speed: 0.25, w: 1.4, h: 2.7, passive: false, village: true, noDrown: true, sounds: 'iron_golem', xp: [0, 0], kbResist: true,
  drops: () => [['iron_ingot', 3, 5], ['poppy', 0, 2]],
  init(m) { m.persistent = true; m.atk = 0; m.flower = 0; m.playerCreated = false; m.lookYaw = m.yaw; },
  save(m) { return m.playerCreated ? { pc: 1 } : undefined; }, load(m, x) { m.playerCreated = !!(x && x.pc); },
  skin(m) { const f = m.health / 100; return VillagerTex.golem(f < 0.25 ? 'high' : f < 0.5 ? 'medium' : f < 0.75 ? 'low' : null); },
  onHurt(m, amount, attacker, kind) {
    if (kind === 'fall' || kind === 'drown') return false;
    const step = (h) => h < 25 ? 3 : h < 50 ? 2 : h < 75 ? 1 : 0; // IronGolem.hurt: entity.iron_golem.damage when it cracks further
    if (!(m.invuln > 10) && step(m.health - amount) > step(m.health)) m.game.sound.play('entity.iron_golem.damage', [m.x, m.y + 1, m.z], 1, 1, 'neutral');
    if (attacker && attacker.isPlayer && m.playerCreated) { m.hurtByPlayer = false; }
    return true;
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const P = { head: { rx: hp, ry: -(m.headYawRel || 0) }, right_leg: { rx: -1.5 * triangleWave(ls, 13) * la }, left_leg: { rx: 1.5 * triangleWave(ls, 13) * la } };
    if (m.atk > 0) { const t = m.atk - (partial || 0); P.right_arm = { rx: -2 + 1.5 * triangleWave(t, 10) }; P.left_arm = { rx: -2 + 1.5 * triangleWave(t, 10) }; }
    else if (m.flower > 0) { P.right_arm = { rx: -0.8 + 0.025 * triangleWave(m.flower, 70) }; P.left_arm = { rx: 0 }; }
    else { P.right_arm = { rx: (-0.2 + 1.5 * triangleWave(ls, 13)) * la }; P.left_arm = { rx: (-0.2 - 1.5 * triangleWave(ls, 13)) * la }; }
    return P;
  },
  brain(m, p, w) { Golem.brain(m, w); },
};
const Golem = {
  validTarget(m, e) {
    if (!e || e.dead || e.removed || e.dim !== m.dim) return false;
    if (e.isPlayer) return !m.playerCreated && e.survivalLike && !e.spectator && !(e.effects && e.effects.invisibility) && m.distTo(e) < 32;
    return e.isMob && m.distTo(e) < 32;
  },
  brain(m, w) {
    const g = m.game; const t = w.tickCount;
    if (m.atk > 0) m.atk--; if (m.flower > 0) m.flower--; if (m.attackCooldown > 0) m.attackCooldown--;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    let tg = this.validTarget(m, m.target) ? m.target : null;
    if (tg && tg.isPlayer && m.playerCreated) tg = null;
    if (!tg && (t + m.eid) % 10 === 0) tg = this.findTarget(m);
    m.target = tg;
    if (tg) {
      Villager.lookAt(m, tg);
      const dx = tg.x - m.x, dz = tg.z - m.z; const want = Math.atan2(-dx, -dz); let d = want - m.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      m.yaw += clamp(d, -0.5, 0.5);
      const reach = (m.w * 2) ** 2 + tg.w; const bb = tg.aabb();
      if (dx * dx + dz * dz > reach * 0.6) { m.moveSpeed = 0.25; if (m.hCollide && m.onGround) m.wantJump = true; }
      if (m.attackCooldown <= 0 && dx * dx + dz * dz <= reach + 0.5 && m.y < bb[4] && m.y + m.h > bb[1]) this.attack(m, tg);
      return;
    }
    // offer a villager a poppy now and then (OfferFlowerGoal)
    if (!m.flower && Math.random() < 1 / 8000) { const v = g.entities.find(e => e.isMob && e.mobType === 'villager' && e.dim === m.dim && !e.dead && e.distTo(m) < 6); if (v) { m.flower = 400; Villager.lookAt(m, v); } }
    if (m.flower > 0) return;
    // stroll around the village (RandomStrollInVillageGoal: towards the nearest bell when far from it)
    if (!m.wander && Math.random() < 1 / 120) {
      const bell = Villagers.findPoi(m.dim, m.x, m.y, m.z, 3, 48);
      const cx = bell && Math.hypot(bell.x - m.x, bell.z - m.z) > 16 ? bell.x : m.x, cz = bell && Math.hypot(bell.x - m.x, bell.z - m.z) > 16 ? bell.z : m.z;
      m.wander = { x: cx + (Math.random() - 0.5) * 20, z: cz + (Math.random() - 0.5) * 20, t: 300 };
    }
    if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1.5) m.wander = null; else m.steer(m.wander.x, m.wander.z, 0.15, true); }
    else Villager.lookAround(m);
  },
  findTarget(m) {
    const g = m.game; let best = null, bd = 16 * 16;
    // monsters (NearestAttackableTargetGoal<Mob>: Enemy and not a creeper), within 16 blocks and in sight
    for (const e of g.entities) {
      if (!e.isMob || e.dead || e.dim !== m.dim || !e.T.hostile || e.T.creeper || e.mobType === 'creeper') continue;
      const d = (e.x - m.x) ** 2 + (e.y - m.y) ** 2 + (e.z - m.z) ** 2; if (d < bd && m.canSee(e)) { bd = d; best = e; }
    }
    if (best) return best;
    if (m.playerCreated) return null;
    // DefendVillageTargetGoal: players whose reputation with a villager near the golem is -100 or lower
    for (const pl of Villagers.players(g, m.dim)) {
      if (!this.validTarget(m, pl) || m.distTo(pl) > 16) continue;
      for (const v of g.entities) if (v.isMob && v.mobType === 'villager' && v.dim === m.dim && !v.dead && Math.abs(v.x - m.x) < 10 && Math.abs(v.y - m.y) < 8 && Math.abs(v.z - m.z) < 10 && Villager.reputation(v, pl) <= -100) return pl;
    }
    return null;
  },
  attack(m, tg) {
    m.attackCooldown = 20; m.atk = 10;
    const ad = 15; let dmg = ad / 2 + Math.floor(Math.random() * ad);
    if (tg.isPlayer) { const dif = m.game.world.difficulty; dmg = dif === 0 ? 0 : dif === 1 ? Math.min(dmg / 2 + 1, dmg) : dif === 3 ? dmg * 1.5 : dmg; }
    const hit = tg.isPlayer ? tg.hurt(dmg, 'mob', false, m) : tg.hurt(dmg, m);
    if (hit) tg.vy = Math.max(tg.vy, 0) + 0.4;
    m.game.sound.play('entity.iron_golem.attack', [m.x, m.y + 1, m.z], 1, 1, 'neutral');
  },
};
// knockback resistance 1: velocity added by hits between ticks is undone
(function () {
  const tick = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    if (this.T && this.T.kbResist && this._lv && !this.dead) { this.vx = this._lv[0]; this.vz = this._lv[2]; if (this.vy > this._lv[1]) this.vy = this._lv[1]; }
    const r = tick.call(this);
    if (this.T && this.T.kbResist) this._lv = [this.vx, this.vy, this.vz];
    return r;
  };
  const ol = Mob.prototype.onLand;
  Mob.prototype.onLand = function (dist) { if (this.mobType === 'iron_golem') return; return ol.call(this, dist); };
  // repairing with iron ingots, villagers' trade screen (62_trading.js wraps this too)
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e.isMob && e.mobType === 'iron_golem' && stack && stack.id === 'iron_ingot' && !e.dead) {
      if (e.health >= 100) return false;
      e.health = Math.min(100, e.health + 25); this.consumeHeld(1);
      this.sound.play('entity.iron_golem.repair', [e.x, e.y + 1, e.z], 1, 1 + (Math.random() - Math.random()) * 0.2, 'neutral');
      return true;
    }
    return ie.call(this, e, stack);
  };
  // building a golem: a carved pumpkin or jack o'lantern placed on a T of four iron blocks with air in the lower corners
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (x, y, z, v, def, stack, hand) {
    const r = sp.apply(this, arguments);
    if ((def.id === BID.carved_pumpkin || def.id === BID.jack_o_lantern)) { try { Golem.tryBuild(this, this.dim, x, y, z); } catch (e) { console.warn('golem build', e); } }
    return r;
  };
})();
Golem.tryBuild = function (g, dim, x, y, z) {
  const iron = (a, b, c) => (dim.getBlock(a, b, c) & ID_MASK) === BID.iron_block;
  const air = (a, b, c) => !(dim.getBlock(a, b, c) & ID_MASK);
  if (!iron(x, y - 1, z) || !iron(x, y - 2, z)) return false;
  for (const [ax, az] of [[1, 0], [0, 1]]) {
    if (!iron(x + ax, y - 1, z + az) || !iron(x - ax, y - 1, z - az)) continue;
    if (!air(x + ax, y - 2, z + az) || !air(x - ax, y - 2, z - az)) continue;
    for (const [bx, by, bz] of [[x, y, z], [x, y - 1, z], [x, y - 2, z], [x + ax, y - 1, z + az], [x - ax, y - 1, z - az]]) { dim.setBlock(bx, by, bz, 0); g.particles.colored(dim.id, bx + 0.5, by + 0.5, bz + 0.5, 0xd8d8d8, 6, 0.8, 0.05, 15); }
    const m = new Mob(g, dim.id, x + 0.5, y - 2 + 0.05, z + 0.5, 'iron_golem'); m.playerCreated = true;
    const pf = g.playerFacing(); m.yaw = m.bodyYaw = [0, Math.PI, Math.PI / 2, -Math.PI / 2][OPP[pf]] || 0; g.addEntity(m);
    return true;
  }
  return false;
};
