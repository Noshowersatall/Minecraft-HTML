// ===== Zombie villagers, endermites, phantoms, breezes and armadillos =====
// ZombieVillagerModel with the biome-type and profession layers of the zombie_villager textures, villagers infected by
// zombies (50% on Normal, always on Hard), curing with Weakness and a golden apple (3-5 minutes of shaking, sped up by
// iron bars and beds, a cheaper discount from the cured villager); EndermiteModel and endermites from thrown pearls;
// PhantomModel with its glowing eyes, the insomnia spawner (72000 ticks without sleep), circling and swooping, burning
// at dawn, and the membranes; BreezeModel with its wind layer, long jumps, wind charges that knock things back (and
// the player's own wind charges), arrows bouncing off; ArmadilloModel rolling up when scared, scutes, brushing and
// spider-eye breeding.

// ---------- zombie villager ----------
MODELS.zombie_villager = JM([64, 64], {
  head: [[0, 0, 0], [[0, 0, -4, -10, -4, 8, 10, 8], [24, 0, -1, -3, -6, 2, 4, 2]]],
  hat: [[0, 0, 0], [[32, 0, -4, -10, -4, 8, 10, 8, 0.5]], null, 'head'],
  hat_rim: [[0, 0, 0], [[30, 47, -8, -8, -6, 16, 16, 1]], [-Math.PI / 2, 0, 0], 'hat'],
  body: [[0, 0, 0], [[16, 20, -4, 0, -3, 8, 12, 6], [0, 38, -4, 0, -3, 8, 20, 6, 0.05]]],
  rarm: [[-5, 2, 0], [[44, 22, -3, -2, -2, 4, 12, 4]]], larm: [[5, 2, 0], [[44, 22, -1, -2, -2, 4, 12, 4, 0, true]]],
  rleg: [[-2, 12, 0], [[0, 22, -2, 0, -2, 4, 12, 4]]], lleg: [[2, 12, 0], [[0, 22, -2, 0, -2, 4, 12, 4, 0, true]]],
});
ENTITY_TEX_PATHS.zombie_villager = ['entity/zombie_villager/zombie_villager.png'];
SKIN_PAINTERS.zombie_villager = () => paintModelSkin('zombie_villager', (name, c, face, x, y) => c.g ? null : name === 'body' ? ['#6a4a3a', 1, 16] : name.includes('leg') ? ['#4a3a2a', 1, 14] : ['#5a9a4a', 1, 18]);
const ZVTex = {
  img: {}, cache: {},
  async load(files, decode) {
    this.img = {}; this.cache = {}; const T = 'assets/minecraft/textures/entity/zombie_villager/';
    const get = async (rel) => { const p = T + rel + '.png'; return files.has(p) ? await decode(files.get(p)) : null; };
    this.img.base = await get('zombie_villager');
    for (const t of VILLAGER_TYPES) this.img['type/' + t] = await get('type/' + t);
    for (const p of PROFESSIONS.concat(['nitwit'])) this.img['profession/' + p] = await get('profession/' + p);
    for (let l = 1; l <= 5; l++) this.img['profession_level/' + LEVEL_NAMES[l]] = await get('profession_level/' + LEVEL_NAMES[l]);
  },
  // VillagerProfessionLayer with the zombie villager textures (hat rules from the villager metadata)
  skin(type, prof, level) {
    if (!this.img.base) return null;
    const key = type + '|' + prof + '|' + level; if (this.cache[key]) return { key: 'zv:' + key, canvas: this.cache[key] };
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const draw = (img, hideHat) => { if (!img) return; const t = document.createElement('canvas'); t.width = t.height = 64; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(img, 0, 0, 64, 64); if (hideHat) { tx.clearRect(32, 0, 32, 18); tx.clearRect(30, 47, 34, 17); } x.drawImage(t, 0, 0); };
    const th = VillagerTex.hat['type/' + type] || 'none', ph = prof !== 'none' ? (VillagerTex.hat['profession/' + prof] || 'none') : 'none';
    draw(this.img.base, false); draw(this.img['type/' + type], !(ph === 'none' || (ph === 'partial' && th !== 'full')));
    if (prof !== 'none') { draw(this.img['profession/' + prof], false); if (prof !== 'nitwit') draw(this.img['profession_level/' + LEVEL_NAMES[level || 1]], false); }
    this.cache[key] = c; return { key: 'zv:' + key, canvas: c };
  },
};
(function () { const ap = Assets.applyPack; Assets.applyPack = async function (g, files) { const r = await ap.call(this, g, files); try { await ZVTex.load(files, (b) => this.decodePNG(b)); } catch (e) { console.warn('zombie villager textures', e); } return r; }; })();
MOB_TYPES.zombie_villager = {
  hp: 20, speed: 0.23, w: 0.6, h: 1.95, hostile: true, burns: true, armor: 2, noDrown: true, sounds: 'zombie_villager', xp: [5, 5], attack: [2, 3, 4.5],
  drops: () => [['rotten_flesh', 0, 2]],
  init(m) { m.vtype = 'plains'; m.prof = 'none'; m.level = 1; m.offers = []; m.vxp = 0; m.gossip = {}; m.convert = 0; m.weakness = 0; },
  save(m) { return { ty: m.vtype, pr: m.prof, lv: m.level, of: m.offers && m.offers.length ? m.offers : undefined, xp: m.vxp || undefined, go: m.gossip, cv: m.convert || undefined, cb: m.curer || undefined, wk: m.weakness || undefined }; },
  load(m, x) { m.vtype = x.ty || 'plains'; m.prof = x.pr || 'none'; m.level = x.lv || 1; m.offers = Array.isArray(x.of) ? x.of : []; m.vxp = x.xp || 0; m.gossip = x.go || {}; m.convert = x.cv || 0; m.curer = x.cb || null; m.weakness = x.wk || 0; if (m.convert) m.persistent = true; },
  tickExtra(m) {
    if (m.dead) return; const g = m.game;
    if (m.weakness > 0) { m.weakness--; if (m.age % 6 === 0) g.particles.colored(m.dim, m.x, m.y + Math.random() * m.h, m.z, 0x484d48, 1, m.w, 0.02, 14, -0.003); }
    if (m.convert > 0) {
      m.shake = true;
      // ZombieVillager.getConversionProgress: iron bars and beds within 4 blocks speed it up (1 in 100 ticks each, up to 14)
      let k = 1;
      if (Math.random() < 0.01) { let n = 0; const dim = m.dimObj; for (let dx = -4; dx < 4 && n < 14; dx++) for (let dy = -4; dy < 4 && n < 14; dy++) for (let dz = -4; dz < 4 && n < 14; dz++) { const v = dim.getBlock(Math.floor(m.x) + dx, Math.floor(m.y) + dy, Math.floor(m.z) + dz) & ID_MASK; if (v === BID.iron_bars || BLOCKS[v].bed) { if (Math.random() < 0.3) k++; n++; } } }
      m.convert -= k;
      if (m.convert <= 0) cureZombieVillager(m);
    } else m.shake = false;
  },
  pose(m, sw, sw2, hp) {
    const atk = m.swing > 0 ? Math.sin((10 - m.swing) / 10 * Math.PI) * -0.6 : 0; if (m.swing > 0) m.swing--;
    return { rarm: { rx: -Math.PI / 2 + atk + Math.sin(m.age * 0.067) * 0.05 }, larm: { rx: -Math.PI / 2 + Math.sin(m.age * 0.067 + 1) * 0.05 }, rleg: { rx: sw * 0.5 }, lleg: { rx: sw2 * 0.5 }, head: { rx: hp } };
  },
  skin(m) { return ZVTex.skin(m.vtype || 'plains', m.prof || 'none', m.level || 1); },
};
MOB_SOUNDS.zombie_villager = { ambient: 'entity.zombie_villager.ambient', hurt: 'entity.zombie_villager.hurt', death: 'entity.zombie_villager.death', step: 'entity.zombie_villager.step' };
function cureZombieVillager(m) {
  const g = m.game; const v = new Mob(g, m.dim, m.x, m.y, m.z, 'villager');
  v.yaw = v.bodyYaw = m.yaw; v.vtype = m.vtype; v.prof = m.prof; v.level = m.level; v.offers = m.offers || []; v.vxp = m.vxp || 0; v.gossip = m.gossip || {}; v.growAge = m.growAge < 0 ? m.growAge : 0; if (v.growAge < 0) { v.w = v.T.w * 0.5; v.h = v.T.h * 0.5; }
  // the player who cured it: MAJOR_POSITIVE 20, MINOR_POSITIVE 25 (Villager.onReputationEventFrom ZOMBIE_VILLAGER_CURED)
  if (m.curer) { const go = v.gossip[m.curer] || (v.gossip[m.curer] = {}); go.MP = Math.min(100, (go.MP || 0) + 20); go.mp = Math.min(200, (go.mp || 0) + 25); }
  if (v.offers && v.offers.length && typeof Trading !== 'undefined' && Trading.topUp) Trading.topUp(v);
  g.addEntity(v); m.removed = true; m.dead = true;
  g.sound.play('entity.zombie_villager.converted', [m.x, m.y + 1, m.z], 1, 1, 'hostile');
}
(function () {
  // zombie villagers are 5 of the zombie's 100 weight in the overworld monster list
  const z = OVERWORLD_MONSTERS.find(e => e[0] === 'zombie'); if (z) z[1] = 95; OVERWORLD_MONSTERS.push(['zombie_villager', 5]);
  // a villager killed by a zombie may turn (Zombie.killedEntity: Normal 50%, Hard always)
  const T = MOB_TYPES.villager; const od = T.onDeath;
  T.onDeath = function (m, attacker, kind) {
    if (od) od.call(this, m, attacker, kind);
    const g = m.game; const d = g.world.difficulty;
    if (attacker && attacker.isMob && HOSTILE_TO_VILLAGERS.has(attacker.mobType) && (d === 3 || (d === 2 && Math.random() < 0.5))) {
      const z = new Mob(g, m.dim, m.x, m.y, m.z, 'zombie_villager'); z.yaw = z.bodyYaw = m.yaw; z.vtype = m.vtype; z.prof = m.prof; z.level = m.level; z.offers = m.offers; z.vxp = m.vxp; z.gossip = m.gossip; z.persistent = true;
      if (m.growAge < 0) { z.growAge = -24000 * 1000; z.w = z.T.w * 0.5; z.h = z.T.h * 0.5; }
      g.addEntity(z); m.removed = true;
      g.sound.play('entity.zombie_villager.converted', [m.x, m.y + 1, m.z], 1, 1, 'hostile');
    }
  };
  // curing: a golden apple given to a zombie villager with Weakness
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.isMob && e.mobType === 'zombie_villager' && !e.dead && stack && stack.id === 'golden_apple') {
      if (e.weakness > 0 && !e.convert) {
        this.consumeHeld(1); e.convert = 3600 + Math.floor(Math.random() * 2401); e.curer = Villagers.playerKey(this.player); e.weakness = 0; e.persistent = true; e.target = null;
        this.sound.play('entity.zombie_villager.cure', [e.x, e.y + 1, e.z], 1 + Math.random(), Math.random() * 0.7 + 0.3, 'hostile');
        return true;
      }
      return false;
    }
    return ie.call(this, e, stack);
  };
  // a curing zombie villager does not attack
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () { if (this.mobType === 'zombie_villager' && this.convert > 0) { this.moveSpeed = 0; this.target = null; return; } return ai.call(this); };
  // splash potions put their effect on mobs too (Weakness on zombie villagers)
  const imp = Thrown.prototype.impact;
  Thrown.prototype.impact = function (e) {
    if (this.kind === 'splash_potion' && this.effect === 'weakness') {
      for (const t of this.game.entities) {
        if (!t.isMob || t.dead || t.dim !== this.dim) continue;
        const d2 = (t.x - this.x) ** 2 + (t.y + t.h / 2 - this.y) ** 2 + (t.z - this.z) ** 2; if (d2 >= 16) continue;
        const prox = t === e ? 1 : 1 - Math.sqrt(d2) / 4; const dur = Math.floor(prox * 1800 + 0.5); if (dur > 20) t.weakness = Math.max(t.weakness || 0, dur);
      }
    }
    if (this.kind === 'ender_pearl' && this.owner && this.owner.isPlayer && Math.random() < 0.05 && this.game.world.rules.spawn_mobs !== false) {
      // ThrownEnderpearl.onHit: an endermite where the player was
      const o = this.owner; const em = new Mob(this.game, o.dim, o.x, o.y, o.z, 'endermite'); em.persistent = false; this.game.addEntity(em);
    }
    return imp.call(this, e);
  };
  // the player throws splash potions of Weakness (ThrowablePotionItem: velocity 0.5, pitch -20)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'splash_potion') {
      const p = this.player; const ey = p.y + p.eyeHeight() - 0.1; const pt = p.pitch + 20 * RAD;
      const fx = -Math.sin(p.yaw) * Math.cos(pt), fy = Math.sin(pt), fz = -Math.cos(p.yaw) * Math.cos(pt);
      const t = new Thrown(this, p.dim, p.x, ey, p.z, 'splash_potion', p); t.effect = 'weakness'; t.shoot(fx, fy, fz, 0.5, 1); t.vx += p.vx; t.vz += p.vz;
      this.addEntity(t); this.sound.play('entity.splash_potion.throw', [p.x, p.y + 1, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    if (stack && stack.id === 'wind_charge') {
      const p = this.player; if (p.cooldowns && p.cooldowns.wind_charge > 0) return false;
      const ey = p.y + p.eyeHeight() - 0.1; const fx = -Math.sin(p.yaw) * Math.cos(p.pitch), fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * Math.cos(p.pitch);
      const w = new WindCharge(this, p.dim, p.x + fx * 0.5, ey, p.z + fz * 0.5, fx, fy, fz, p, false); this.addEntity(w);
      this.sound.play('entity.wind_charge.throw', [p.x, p.y + 1, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      p.cooldowns = p.cooldowns || {}; p.cooldowns.wind_charge = 10;
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['converted', 'cure']) s.add('entity.zombie_villager.' + k); return s; };
})();

// ---------- endermite ----------
MODELS.endermite = (() => {
  const S = [[4, 3, 2], [6, 4, 5], [3, 3, 1], [1, 2, 1]], U = [[0, 0], [0, 5], [0, 14], [0, 18]]; const P = {}; let f = -3.5;
  for (let i = 0; i < 4; i++) { P['segment' + i] = [[0, 24 - S[i][1], f], [[U[i][0], U[i][1], S[i][0] * -0.5, 0, S[i][2] * -0.5, S[i][0], S[i][1], S[i][2]]]]; if (i < 3) f += (S[i][2] + S[i + 1][2]) * 0.5; }
  return JM([64, 32], P);
})();
ENTITY_TEX_PATHS.endermite = ['entity/endermite.png'];
SKIN_PAINTERS.endermite = () => paintModelSkin('endermite', () => ['#2a1a3a', 1, 22]);
MOB_TYPES.endermite = {
  hp: 8, speed: 0.25, w: 0.4, h: 0.3, hostile: true, sounds: 'endermite', xp: [3, 3], attack: [2, 2, 3], drops: () => [],
  init(m) { m.life = 0; m.persistent = false; },
  save(m) { return { l: m.life }; }, load(m, x) { m.life = x.l || 0; },
  tickExtra(m) {
    if (!m.persistent && ++m.life >= 2400) { m.removed = true; return; } // Endermite: despawns after 2 minutes
    if (Math.random() < 0.4) m.game.particles.colored(m.dim, m.x, m.y + 0.1, m.z, 0xb040e0, 1, 0.4, 0.05, 12, 0.002);
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const t = (m.age || 0) + (partial || 0); const P = {};
    for (let i = 0; i < 4; i++) P['segment' + i] = { ry: Math.cos(t * 0.9 + i * 0.15 * Math.PI) * Math.PI * 0.01 * (1 + Math.abs(i - 2)), dx: Math.sin(t * 0.9 + i * 0.15 * Math.PI) * Math.PI * 0.1 * Math.abs(i - 2) };
    return P;
  },
};
MOB_SOUNDS.endermite = { ambient: 'entity.endermite.ambient', hurt: 'entity.endermite.hurt', death: 'entity.endermite.death', step: 'entity.endermite.step' };
(function () {
  // endermen go after endermites (EnderMan: NearestAttackableTargetGoal<Endermite>)
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () {
    if (this.mobType === 'enderman' && !this.target && this.game.world.tickCount % 20 === this.eid % 20) { const em = AI.nearest(this, 16, e => e.mobType === 'endermite'); if (em) this.target = em; }
    return ai.call(this);
  };
})();

// ---------- phantom ----------
MODELS.phantom = JM([64, 64], {
  body: [[0, 0, 0], [[0, 8, -3, -2, -8, 5, 3, 9]], [-0.1, 0, 0]],
  tail_base: [[0, -2, 1], [[3, 20, -2, 0, 0, 3, 2, 6]], null, 'body'],
  tail_tip: [[0, 0.5, 6], [[4, 29, -1, 0, 0, 1, 1, 6]], null, 'tail_base'],
  left_wing_base: [[2, -2, -8], [[23, 12, 0, 0, 0, 6, 2, 9]], [0, 0, 0.1], 'body'],
  left_wing_tip: [[6, 0, 0], [[16, 24, 0, 0, 0, 13, 1, 9]], [0, 0, 0.1], 'left_wing_base'],
  right_wing_base: [[-3, -2, -8], [[23, 12, -6, 0, 0, 6, 2, 9, 0, true]], [0, 0, -0.1], 'body'],
  right_wing_tip: [[-6, 0, 0], [[16, 24, -13, 0, 0, 13, 1, 9, 0, true]], [0, 0, -0.1], 'right_wing_base'],
  head: [[0, 1, -7], [[0, 0, -4, -2, -5, 7, 3, 5]], [0.2, 0, 0], 'body'],
}, 0.1885);
ENTITY_TEX_PATHS.phantom = ['entity/phantom.png'];
MOB_TEX.phantom_eyes = ['entity/phantom_eyes.png'];
SKIN_PAINTERS.phantom = () => paintModelSkin('phantom', (name, c, face, x, y) => name === 'head' && face === 'front' && y === 1 && (x === 1 || x === 5) ? ['#40ff40', 1, 4] : ['#3a4a7a', 1, 22]);
MOB_TYPES.phantom = {
  hp: 20, speed: 0.1, w: 0.9, h: 0.5, hostile: true, flyer: true, noFall: true, burns: true, noDrown: true, sounds: 'phantom', xp: [5, 5],
  drops: (m) => m.lastAttackerPlayer > 0 ? [['phantom_membrane', 0, 1]] : [],
  init(m) { m.phase = 'circle'; m.anchor = null; m.circleAng = 0; m.circleR = 5 + Math.random() * 10; m.circleH = -4 + Math.random() * 9; m.circleDir = Math.random() < 0.5 ? 1 : -1; m.swoopCd = 20 + Math.floor(Math.random() * 60); m.size = 0; m.pitch = 0; m.persistent = false; },
  onHurt(m, amount, attacker) { if (attacker && attacker.isPlayer) m.target = attacker; return true; },
  brain(m, p, w) {
    const g = m.game; if (w.difficulty === 0) { m.removed = true; return; }
    if (!m.anchor) m.anchor = { x: m.x, y: m.y, z: m.z };
    let t = AI.validTarget(m, m.target, 64) && m.target.isPlayer ? m.target : null;
    if (!t && w.tickCount % 20 === m.eid % 20) t = AI.nearestPlayer(m, 64, q => q.survivalLike && m.canSee(q));
    m.target = t;
    // PhantomSweepAttackGoal stops near cats (and the phantom circles away)
    const cat = t ? AI.nearest(m, 16, e => e.mobType === 'cat', false) : null;
    let goal;
    if (t && m.phase === 'swoop' && !cat) {
      goal = { x: t.x, y: t.y + t.h * 0.5, z: t.z };
      const bb = t.aabb(), mb = m.aabb();
      if (bb[0] < mb[3] && bb[3] > mb[0] && bb[1] < mb[4] && bb[4] > mb[1] && bb[2] < mb[5] && bb[5] > mb[2]) {
        if (t.hurt(diffScaled(g, 6), 'mob', false, m)) g.sound.play('entity.phantom.bite', [m.x, m.y, m.z], 1, 1, 'hostile');
        m.phase = 'circle'; m.swoopCd = 60 + Math.floor(Math.random() * 60); m.anchor = { x: t.x, y: t.y + 20 + Math.random() * 10, z: t.z };
      } else if (m.y < t.y - 1 || m.hCollide) { m.phase = 'circle'; m.swoopCd = 40; }
    } else {
      m.phase = 'circle';
      if (t && (m.anchor.y < t.y + 10 || Math.hypot(m.anchor.x - t.x, m.anchor.z - t.z) > 24)) m.anchor = { x: t.x, y: t.y + 20 + Math.random() * 15, z: t.z };
      if (t && !cat && --m.swoopCd <= 0 && m.canSee(t)) { m.phase = 'swoop'; g.sound.play('entity.phantom.swoop', [m.x, m.y, m.z], 10, 0.95 + Math.random() * 0.1, 'hostile'); }
      // PhantomCircleAroundAnchorGoal
      m.circleAng += m.circleDir * 0.05 * (m.circleR ? 15 / m.circleR / 3 : 1);
      if (Math.random() < 0.004) { m.circleR = 5 + Math.random() * 10; m.circleH = -4 + Math.random() * 9; }
      if (Math.random() < 0.002) m.circleDir = -m.circleDir;
      goal = { x: m.anchor.x + Math.cos(m.circleAng) * m.circleR, y: m.anchor.y + m.circleH, z: m.anchor.z + Math.sin(m.circleAng) * m.circleR };
      if (cat) goal.y += 10;
    }
    // PhantomMoveControl: steer toward the goal at a speed that builds up
    const dx = goal.x - m.x, dy = goal.y - m.y, dz = goal.z - m.z; const hd = Math.hypot(dx, dz) || 1; const l = Math.hypot(dx, dy, dz) || 1;
    m.fly = Math.min(m.phase === 'swoop' ? 0.75 : 0.45, (m.fly || 0.1) + 0.01);
    const want = Math.atan2(-dx, -dz); let a = want - m.yaw; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; m.yaw += clamp(a, -0.07, 0.07);
    const vy = clamp(dy / l, -0.9, 0.9);
    m.vx += (-Math.sin(m.yaw) * m.fly - m.vx) * 0.15; m.vz += (-Math.cos(m.yaw) * m.fly - m.vz) * 0.15; m.vy += (vy * m.fly * 0.6 - m.vy) * 0.15;
    m.pitch = -Math.atan2(m.vy, Math.hypot(m.vx, m.vz));
    if (m.age % 35 === 0) g.sound.play('entity.phantom.flap', [m.x, m.y, m.z], 0.95 + Math.random() * 0.05, 0.95 + Math.random() * 0.05, 'hostile');
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const f = ((m.eid || 0) * 3 + (m.age || 0) + (partial || 0)) * 7.448451 * RAD; const wa = Math.cos(f) * 16 * RAD;
    const ta = -(5 + Math.cos(f * 2) * 5) * RAD;
    return { left_wing_base: { rz: wa - 0.1 }, left_wing_tip: { rz: wa - 0.1 }, right_wing_base: { rz: -wa + 0.1 }, right_wing_tip: { rz: -wa + 0.1 }, tail_base: { rx: ta }, tail_tip: { rx: ta } };
  },
  xform(m, M) { M4.t(M, 0, 0, 0.1875); M4.rx(M, -(m.pitch || 0)); },
  renderScale(m) { return 1 + 0.15 * (m.size || 0); },
  layers(m) { const e = mobTex('phantom_eyes'); return e ? [{ key: 'phantom_eyes', canvas: e, emissive: true }] : []; },
};
MOB_SOUNDS.phantom = { ambient: 'entity.phantom.ambient', hurt: 'entity.phantom.hurt', death: 'entity.phantom.death', step: null };
// PhantomSpawner: every 60-119 s at night, for players who have not slept for 3 days (72000 ticks)
(function () {
  const tk = Player.prototype.tick;
  Player.prototype.tick = function () { const r = tk.apply(this, arguments); if (!this.dead && !this.isNetPlayer && !(this.game && this.game.sleeping)) this.sinceRest = (this.sinceRest || 0) + 1; return r; };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const sl = this.sleeping && this.sleeping.t >= 99; const r = gt.apply(this, arguments);
    if (sl && !this.sleeping && this.player) this.player.sinceRest = 0; // slept through the night
    const w = this.world, p = this.player; if (!w || !p || p.dead) return r;
    if (p.dead) p.sinceRest = 0;
    this.phantomTimer = (this.phantomTimer ?? (1200 + Math.floor(Math.random() * 1200))) - 1;
    if (this.phantomTimer > 0) return r;
    this.phantomTimer = 1200 + Math.floor(Math.random() * 1200);
    if (!w.rules.spawn_mobs || w.difficulty === 0 || w.rules.do_insomnia === false || this.dim.id !== 0 || w.skyDarken() < 5 || !p.survivalLike) return r;
    const dim = this.dim; const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
    if (py < (w.meta && w.meta.worldType === 'flat' ? -63 : SEA_LEVEL) || dim.rainHeight(px, pz) > py + 1) return r;
    const local = [0, 1, 2, 3.5][w.difficulty] * (0.75 + (w.moonBrightness ? w.moonBrightness() : 0.5) * 0.5);
    if (!(local > Math.random() * 3)) return r;
    const ticks = p.sinceRest || 0; if (ticks < 72000 || Math.random() * ticks < 72000) return r;
    const n = 1 + Math.floor(Math.random() * (w.difficulty + 1));
    const x = px - 10 + Math.floor(Math.random() * 21), y = py + 20 + Math.floor(Math.random() * 15), z = pz - 10 + Math.floor(Math.random() * 21);
    for (let i = 0; i < n; i++) { const ph = new Mob(this, 0, x + 0.5, y, z + 0.5, 'phantom'); ph.anchor = { x, y, z }; this.addEntity(ph); }
    return r;
  };
  const pd = Game.prototype.playerData;
  Game.prototype.playerData = function () { const o = pd.call(this); if (this.player && this.player.sinceRest) o.sinceRest = this.player.sinceRest; return o; };
  const lpd = Game.prototype.loadPlayerData;
  Game.prototype.loadPlayerData = function (p, d) { const r = lpd.call(this, p, d); p.sinceRest = (d && d.sinceRest) || 0; return r; };
  const od = Game.prototype.onPlayerDeath;
  Game.prototype.onPlayerDeath = function () { if (this.player) this.player.sinceRest = 0; return od.apply(this, arguments); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['bite', 'flap', 'swoop']) s.add('entity.phantom.' + k); return s; };
})();

// ---------- breeze and wind charges ----------
MODELS.breeze = JM([32, 32], {
  body: [[0, 0, 0], []],
  rods: [[0, 8, 0], [], null, 'body'],
  rod_1: [[2.5981, -3, 1.5], [[0, 17, -1, 0, -3, 2, 8, 2]], [-2.7489, -1.0472, 3.1416], 'rods'],
  rod_2: [[-2.5981, -3, 1.5], [[0, 17, -1, 0, -3, 2, 8, 2]], [-2.7489, 1.0472, -3.1416], 'rods'],
  rod_3: [[0, -3, -3], [[0, 17, -1, 0, -3, 2, 8, 2]], [0.3927, 0, 0], 'rods'],
  head: [[0, 4, 0], [[4, 24, -5, -5, -4.2, 10, 3, 4], [0, 0, -4, -8, -4, 8, 8, 8]], null, 'body'],
});
MODELS.breeze_eyes = JM([32, 32], { body: [[0, 0, 0], []], head: [[0, 4, 0], [[4, 24, -5, -5, -4.2, 10, 3, 4], [0, 0, -4, -8, -4, 8, 8, 8]], null, 'body'] });
MODELS.breeze_wind = JM([128, 128], {
  wind_bottom: [[0, 24, 0], [[1, 83, -2.5, -7, -2.5, 5, 7, 5]]],
  wind_mid: [[0, -7, 0], [[74, 28, -6, -6, -6, 12, 6, 12], [78, 32, -4, -6, -4, 8, 6, 8], [49, 71, -2.5, -6, -2.5, 5, 6, 5]], null, 'wind_bottom'],
  wind_top: [[0, -6, 0], [[0, 0, -9, -8, -9, 18, 8, 18], [6, 6, -6, -8, -6, 12, 8, 12], [105, 57, -2.5, -8, -2.5, 5, 8, 5]], null, 'wind_mid'],
});
ENTITY_TEX_PATHS.breeze = ['entity/breeze/breeze.png'];
MOB_TEX.breeze_wind = ['entity/breeze/breeze_wind.png']; MOB_TEX.breeze_eyes = ['entity/breeze/breeze_eyes.png'];
SKIN_PAINTERS.breeze = () => paintModelSkin('breeze', (name, c, face, x, y) => name.startsWith('rod') ? ['#a0b8f0', 1, 16] : ['#c8d8ff', 1, 18]);
MOB_TYPES.breeze = {
  hp: 30, speed: 0.63, w: 0.6, h: 1.77, hostile: true, noFall: true, sounds: 'breeze', xp: [10, 10],
  drops: (m) => m.lastAttackerPlayer > 0 ? [['breeze_rod', 1, 2]] : [],
  init(m) { m.shootT = 0; m.jumpCd = 40; m.persistent = false; },
  onHurt(m, amount, attacker, kind) { if (kind === 'arrow' || kind === 'thrown') { m.game.sound.play('entity.breeze.deflect', [m.x, m.y + 1, m.z], 1, 1, 'hostile'); return false; } if (attacker) m.target = attacker; return true; },
  brain(m, p, w) {
    const g = m.game; if (w.difficulty === 0) { m.removed = true; return; }
    let t = AI.validTarget(m, m.target, 24) ? m.target : null;
    if (!t && w.tickCount % 10 === m.eid % 10) t = AI.nearestPlayer(m, 24, q => q.survivalLike && m.canSee(q));
    m.target = t;
    if (!t) { m.state = 'idle'; if (AI.stroll(m, 0.1, 8, 1 / 100)) return; AI.look(m, 8); if (m.onGround && Math.random() < 0.003) g.sound.play('entity.breeze.idle_ground', [m.x, m.y, m.z], 1, 1, 'hostile'); return; }
    m.lookAt(t); AI.face(m, t); const d = m.distTo(t);
    // Shoot: inhale for 20 ticks then fire a wind charge, every ~2 s while in sight and within 24 blocks
    if (m.canSee(t) && d < 24 && d > 2) {
      m.shootT++;
      if (m.shootT === 1) { g.sound.play('entity.breeze.inhale', [m.x, m.y, m.z], 1, 1, 'hostile'); m.state = 'inhale'; }
      if (m.shootT === 20) {
        const sx = m.x, sy = m.y + 1.1, sz = m.z; const dx = t.x - sx, dy = t.y + t.h * 0.5 - sy, dz = t.z - sz; const inac = (5 - w.difficulty * 4) * 0.0075;
        const l = Math.hypot(dx, dy, dz) || 1; g.addEntity(new WindCharge(g, m.dim, sx, sy, sz, dx / l + (Math.random() - 0.5) * inac, dy / l + (Math.random() - 0.5) * inac, dz / l + (Math.random() - 0.5) * inac, m, true));
        g.sound.play('entity.breeze.shoot', [m.x, m.y, m.z], 1.5, 1, 'hostile'); m.state = 'shoot';
      }
      if (m.shootT > 45) m.shootT = 0;
    } else m.shootT = 0;
    // LongJump: leap toward or away from the target
    if (--m.jumpCd <= 0 && m.onGround) {
      m.jumpCd = 40 + Math.floor(Math.random() * 60); const away = d < 4; const ang = Math.atan2(t.z - m.z, t.x - m.x) + (Math.random() - 0.5) * 1.2 + (away ? Math.PI : 0);
      const pw = 0.4 + Math.random() * 0.3; m.vx += Math.cos(ang) * pw; m.vz += Math.sin(ang) * pw; m.vy = 0.7 + Math.random() * 0.3;
      g.sound.play('entity.breeze.jump', [m.x, m.y, m.z], 1, 1, 'hostile'); m.state = 'jump';
    }
    if (m.onGround && m.state === 'jump') { m.state = 'idle'; g.sound.play('entity.breeze.land', [m.x, m.y, m.z], 1, 1, 'hostile'); }
    if (d > 6) m.steer(t.x, t.z, 0.1);
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const t = (m.age || 0) + (partial || 0);
    return { head: { rx: hp * 0.5, dy: Math.sin(t * 0.1) * 0.5 }, rods: { ry: t * 0.2 }, body: {} };
  },
  layers(m, partial) {
    const t = (m.age || 0) + (partial || 0); const L = [];
    const wd = mobTex('breeze_wind'); if (wd) L.push({ key: 'breeze_wind', canvas: wd, model: MODELS.breeze_wind, translucent: true, pose: { wind_bottom: { ry: t * 0.1 }, wind_mid: { ry: -t * 0.15, dx: Math.sin(t * 0.15) * 0.8 }, wind_top: { ry: t * 0.2, dx: Math.sin(t * 0.1) * 1.2 } } });
    const ey = mobTex('breeze_eyes'); if (ey) L.push({ key: 'breeze_eyes', canvas: ey, model: MODELS.breeze_eyes, emissive: true });
    return L;
  },
};
MOB_SOUNDS.breeze = { ambient: 'entity.breeze.idle_air', hurt: 'entity.breeze.hurt', death: 'entity.breeze.death', step: null };
// WindCharge / BreezeWindCharge: a projectile that bursts into a knock-back wind explosion
MODELS.wind_charge = JM([64, 32], { wind: [[0, 0, 0], [[15, 20, -4, -1, -1, 8, 2, 2], [0, 9, -1, -1, -4, 2, 2, 8], [0, 0, -1, -4, -1, 2, 8, 2]]], wind_charge: [[0, 0, 0], [[0, 22, -1, -1, -1, 2, 2, 2]]] }, 0);
ENTITY_TEX_PATHS.wind_charge = ['entity/projectiles/wind_charge.png'];
SKIN_PAINTERS.wind_charge = () => paintModelSkin('wind_charge', () => ['#d8e8ff', 0.8, 10]);
class WindCharge extends Entity {
  constructor(game, dim, x, y, z, dx, dy, dz, owner, breeze) { super(game, dim, x, y, z); this.type = 'wind_charge'; this.owner = owner; this.breeze = !!breeze; this.w = this.h = 0.3125; const sp = breeze ? 0.7 : 1.5; this.vx = dx * sp; this.vy = dy * sp; this.vz = dz * sp; this.stepHeight = 0; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 200) { this.removed = true; return; }
    const dim = this.dimObj; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
    for (let i = 0; i < n; i++) {
      this.x += this.vx / n; this.y += this.vy / n; this.z += this.vz / n;
      const v = dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z));
      if (B_SOLID[v & ID_MASK] || BLOCKS[v & ID_MASK].door || BLOCKS[v & ID_MASK].interact === 'lever' || BLOCKS[v & ID_MASK].interact === 'button') { this.x -= this.vx / n; this.y -= this.vy / n; this.z -= this.vz / n; this.burst(); return; }
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 1.5)) {
        if (e === this.owner && this.age < 5) continue; const bb = e.aabb();
        if (this.x > bb[0] - 0.15 && this.x < bb[3] + 0.15 && this.y > bb[1] - 0.15 && this.y < bb[4] + 0.15 && this.z > bb[2] - 0.15 && this.z < bb[5] + 0.15) {
          if (e.isMob && e.mobType === 'breeze' && this.breeze) continue;
          if (e.isPlayer) e.hurt(1, 'mob', false, this.owner); else e.hurt(1, this.owner, 'thrown');
          this.burst(); return;
        }
      }
    }
    if (this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y, this.z, 0xe0e8ff, 1, 0.2, 0.02, 10, 0);
  }
  // WindCharge explosion: radius 1.2 (player) / 3 (breeze), knocking entities away and up; toggles doors, levers, buttons
  burst() {
    const g = this.game; this.removed = true; const R = this.breeze ? 3 : 1.2; const K = this.breeze ? 1.1 : 1.22;
    g.sound.play('entity.wind_charge.wind_burst', [this.x, this.y, this.z], 1, 1, 'neutral'); g.particles.colored(this.dim, this.x, this.y, this.z, 0xf0f4ff, 24, R, 0.2, 14, 0);
    const list = g.livingEntitiesNear(this.dim, this.x, this.y, this.z, R * 2 + 2).concat(g.entities.filter(e => e.type === 'item' && e.dim === this.dim));
    for (const e of list) {
      const dx = e.x - this.x, dy = e.y + (e.h || 0.5) * 0.5 - this.y, dz = e.z - this.z; const d = Math.hypot(dx, dy, dz); const rr = R * 2; if (d > rr) continue;
      const imp = (1 - d / rr) * K * 1.6; const l = d || 1; let ux = dx / l, uy = dy / l + 0.6, uz = dz / l; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      e.vx = (e.vx || 0) + ux * imp; e.vy = Math.max(e.vy || 0, 0) + uy * imp; e.vz = (e.vz || 0) + uz * imp;
      if (e.isPlayer) { e.fallDistance = -Math.max(0, uy * imp) * Math.max(0, uy * imp) / 0.16 - 1; if (e.onGround) e.onGround = false; }
    }
    // blocks: doors, trapdoors, fence gates, levers and buttons react to the burst
    const dim = this.dimObj; const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z); const rb = Math.ceil(R);
    for (let x = bx - rb; x <= bx + rb; x++) for (let y = by - rb; y <= by + rb; y++) for (let z = bz - rb; z <= bz + rb; z++) {
      if ((x + 0.5 - this.x) ** 2 + (y + 0.5 - this.y) ** 2 + (z + 0.5 - this.z) ** 2 > R * R + 1) continue;
      const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const meta = v >>> META_SHIFT; if (!v) continue;
      if ((d.door || d.trapdoor) && !/iron/.test(d.name)) { if (d.door && (meta & 8)) continue; setDoorOpen(dim, x, y, z, !(meta & 4)); }
      else if (d.interact === 'gate') dim.setBlock(x, y, z, mkb(d.id, meta ^ 4));
      else if (d.interact === 'lever') dim.setBlock(x, y, z, mkb(d.id, meta ^ 8));
      else if (d.interact === 'button' && !(meta & 8)) { dim.setBlock(x, y, z, mkb(d.id, meta | 8)); dim.scheduleTick(x, y, z, d.buttonTicks, 'button'); }
    }
  }
}
(function () {
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const r = re.apply(this, arguments); const R = this.renderer; const cam = fr.cam;
    for (const e of this.entities) {
      if (e.type !== 'wind_charge' || e.removed || e.dim !== this.player.dim) continue;
      const [x, y, z] = this.entityInterp(e, partial); const tex = R.entityTexture('wind_charge' + (Assets.entityVersion || 0), entitySkin('wind_charge'));
      const m = M4.create(); M4.ry(m, (e.age + partial) * 0.3); M4.s(m, 1.25, 1.25, 1.25);
      const gl = R.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      R.drawModel(buildModelGeometry(MODELS.wind_charge, { wind: { ry: (e.age + partial) * 0.4 } }), tex, m, [x - cam.x, y - cam.y + 0.15, z - cam.z], [1, 1], fr, [1, 1, 1, 1], 0);
    }
    return r;
  };
  const nr = netRebuild;
  netRebuild = function (game, cls, f) { if (cls !== 'WindCharge') return nr(game, cls, f); const e = Object.create(WindCharge.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; return e; };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['charge', 'deflect', 'idle_air', 'idle_ground', 'inhale', 'jump', 'land', 'shoot', 'slide', 'whirl', 'wind_burst']) s.add('entity.breeze.' + k); return s; };
})();

// ---------- armadillo ----------
MODELS.armadillo = JM([64, 64], {
  body: [[0, 21, 4], [[0, 20, -4, -7, -10, 8, 8, 12, 0.3], [0, 40, -4, -7, -10, 8, 8, 12]]],
  tail: [[0, -3, 1], [[44, 53, -0.5, -0.0865, 0.0933, 1, 6, 1]], [0.5061, 0, 0], 'body'],
  head: [[0, -2, -11], [], null, 'body'],
  head_cube: [[0, 0, 0], [[43, 15, -1.5, -1, -1, 3, 5, 2]], [-0.3927, 0, 0], 'head'],
  right_ear: [[-1, -1, 0], [[43, 10, -2, -3, 0, 2, 5, 0]], [0.1886, -0.3864, -0.0718], 'head'],
  left_ear: [[1, -1, 0], [[47, 10, 0, -3, 0, 2, 5, 0]], [0.1886, 0.3864, 0.0718], 'head'],
  right_hind_leg: [[-2, 21, 4], [[51, 31, -1, 0, -1, 2, 3, 2]]], left_hind_leg: [[2, 21, 4], [[42, 31, -1, 0, -1, 2, 3, 2]]],
  right_front_leg: [[-2, 21, -4], [[51, 43, -1, 0, -1, 2, 3, 2]]], left_front_leg: [[2, 21, -4], [[42, 43, -1, 0, -1, 2, 3, 2]]],
  cube: [[0, 24, 0], [[0, 0, -5, -10, -6, 10, 10, 10]]],
});
ENTITY_TEX_PATHS.armadillo = ['entity/armadillo.png'];
SKIN_PAINTERS.armadillo = () => paintModelSkin('armadillo', (name, c) => name === 'cube' ? ['#8a5a4a', 1, 18] : c.g ? ['#9a6a5a', 1, 18] : ['#c89a8a', 1, 14]);
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); return; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; };
  add('brush', { maxStack: 1, durability: 64 }, ['stick', '#c8a060', '#e8c890', '#6a4a20', '#d0d0d0'], 'Brush');
  if (!RECIPES.some(r => r.out === 'brush')) shaped('brush', 1, ['F', 'C', 'S'], { F: 'feather', C: 'copper_ingot', S: 'stick' });
})();
function armadilloScared(m) {
  // Armadillo.isScaredBy: an undead mob, or a player who is sprinting or riding, within 7 blocks; or recently hurt
  if (m.hurtRecently > 0) return true;
  for (const q of Villagers.players(m.game, m.dim)) if (!q.spectator && m.distTo(q) < 7 && (q.sprinting || q.vehicle)) return true;
  return !!AI.nearest(m, 7, e => isUndead(e) || e.mobType === 'zombie_villager' || e.mobType === 'phantom' || e.mobType === 'zombified_piglin' || e.mobType === 'zoglin', false);
}
MOB_TYPES.armadillo = {
  hp: 12, speed: 0.14, w: 0.7, h: 0.65, passive: true, sounds: 'armadillo', xp: [1, 3], drops: () => [],
  canLove() { return true; },
  init(m) { m.roll = 'idle'; m.rollT = 0; m.scuteTime = 6000 + Math.floor(Math.random() * 6000); m.hurtRecently = 0; },
  save(m) { return { st: m.scuteTime }; }, load(m, x) { m.scuteTime = x.st || 6000; },
  onHurt(m, amount, attacker, kind) {
    m.hurtRecently = 80;
    if (m.roll === 'scared' || m.roll === 'rolling') { // ArmadilloAi: a rolled-up armadillo takes (damage - 1) / 2
      const red = (amount - 1) / 2; m.game.sound.play('entity.armadillo.hurt_reduced', [m.x, m.y, m.z], 1, 1, 'neutral');
      if (red <= 0) { m.hurtTime = 10; m.invuln = 20; return false; }
      m.health -= red - amount; // Mob.hurt subtracts the full amount next; leave the reduced amount
      return true;
    }
    if (m.roll === 'idle') { m.roll = 'rolling'; m.rollT = 0; m.game.sound.play('entity.armadillo.roll', [m.x, m.y, m.z], 1, 1, 'neutral'); }
    return true;
  },
  tickExtra(m) {
    if (m.hurtRecently > 0) m.hurtRecently--;
    if (m.growAge >= 0 && --m.scuteTime <= 0) { m.scuteTime = 6000 + Math.floor(Math.random() * 6000); m.game.spawnItem(m.dim, m.x, m.y + 0.3, m.z, makeStack('armadillo_scute', 1)); m.game.sound.play('entity.armadillo.scute_drop', [m.x, m.y, m.z], 1, 1, 'neutral'); }
  },
  brain(m, p, w) {
    const T = m.T; const g = m.game; m.rollT++;
    const scared = armadilloScared(m);
    // ArmadilloState: IDLE -> ROLLING (10 ticks) -> SCARED; SCARED -> UNROLLING (peeks, then 30 ticks) when safe
    if (m.roll === 'idle' && scared && m.onGround) { m.roll = 'rolling'; m.rollT = 0; g.sound.play('entity.armadillo.roll', [m.x, m.y, m.z], 1, 1, 'neutral'); }
    if (m.roll === 'rolling' && m.rollT >= 10) { m.roll = 'scared'; m.rollT = 0; g.sound.play('entity.armadillo.land', [m.x, m.y, m.z], 1, 1, 'neutral'); }
    if (m.roll === 'scared' && !scared && m.rollT > 60) { m.roll = 'unrolling'; m.rollT = 0; g.sound.play('entity.armadillo.unroll_start', [m.x, m.y, m.z], 1, 1, 'neutral'); }
    if (m.roll === 'scared' && m.rollT % 50 === 25 && !scared) g.sound.play('entity.armadillo.peek', [m.x, m.y, m.z], 1, 1, 'neutral');
    if (m.roll === 'unrolling') { if (scared) { m.roll = 'scared'; m.rollT = 0; } else if (m.rollT >= 30) { m.roll = 'idle'; m.rollT = 0; g.sound.play('entity.armadillo.unroll_finish', [m.x, m.y, m.z], 1, 1, 'neutral'); } }
    if (m.roll !== 'idle') { m.wander = null; m.moveSpeed = 0; return; }
    if (Animal.tick(m)) return;
    if (AI.panic(m, T.speed * 2)) return;
    const tempt = AI.tempter(m, ['spider_eye'], 10); if (tempt) { m.lookAt(tempt); if (m.distTo(tempt) > 2) m.steer(tempt.x, tempt.z, T.speed * 1.25); return; }
    if (m.growAge < 0) { const par = AI.nearest(m, 8, e => e.mobType === 'armadillo' && e.growAge >= 0, false); if (par && m.distTo(par) > 3) { m.steer(par.x, par.z, T.speed * 1.25); return; } }
    if (AI.stroll(m, T.speed, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const rolled = m.roll === 'scared' || (m.roll === 'rolling' && m.rollT > 4) || (m.roll === 'unrolling' && m.rollT < 20);
    if (rolled) {
      const P = { body: { hidden: true }, right_hind_leg: { hidden: true }, left_hind_leg: { hidden: true }, right_front_leg: { hidden: true }, left_front_leg: { hidden: true }, cube: {} };
      if (m.roll === 'scared' && m.rollT % 50 > 20 && m.rollT % 50 < 30) P.cube.rx = Math.sin(m.rollT) * 0.05; // peek
      return P;
    }
    const a = Math.cos(ls * 1.2) * 0.8 * la, b = Math.cos(ls * 1.2 + Math.PI) * 0.8 * la;
    return { cube: { hidden: true }, head: { rx: clamp(hp, -0.4, 0.4), ry: clamp(-(m.headYawRel || 0), -0.5, 0.5) }, right_hind_leg: { rx: a }, left_front_leg: { rx: a }, left_hind_leg: { rx: b }, right_front_leg: { rx: b }, tail: { ry: Math.sin(ls * 0.6) * 0.3 * la } };
  },
};
MOB_SOUNDS.armadillo = { ambient: 'entity.armadillo.ambient', hurt: 'entity.armadillo.hurt', death: 'entity.armadillo.death', step: 'entity.armadillo.step' };
(function () {
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.isMob && e.mobType === 'armadillo' && !e.dead) {
      if (stack && stack.id === 'spider_eye') return Animal.feed(this, e, stack);
      if (stack && stack.id === 'brush' && e.growAge >= 0 && e.roll === 'idle') { this.spawnItem(e.dim, e.x, e.y + 0.3, e.z, makeStack('armadillo_scute', 1)); this.damageHeld(16); this.sound.play('entity.armadillo.brush', [e.x, e.y, e.z], 1, 1, 'neutral'); return true; }
    }
    return ie.call(this, e, stack);
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['brush', 'eat', 'hurt_reduced', 'land', 'peek', 'roll', 'scute_drop', 'unroll_finish', 'unroll_start']) s.add('entity.armadillo.' + k); return s; };
})();

// ---------- creative names for the spawn eggs and the About screen ----------
(function () {
  const NAMES = { zombified_piglin: 'Zombified Piglin', magma_cube: 'Magma Cube', zombie_villager: 'Zombie Villager' };
  for (const k in NAMES) if (ITEMS[k + '_spawn_egg']) ITEMS[k + '_spawn_egg'].name = NAMES[k] + ' Spawn Egg';
})();
