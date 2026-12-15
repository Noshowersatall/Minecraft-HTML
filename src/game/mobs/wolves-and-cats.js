// ===== Wolves and cats =====
// WolfModel / WolfRenderer (nine biome variants with tame and angry textures, the dyed collar, wolf armour with its
// crack overlays, the darker wet coat and the shake), taming with bones (1 in 3), sitting, following and defending the
// owner, begging, hunting sheep and skeletons, 40 health when tamed, the 1.21.5 sound variants, breeding with meat.
// CatModel (OcelotModel layout) / CatRenderer: eleven variants and the dyed collar, cats in villages, taming with raw
// cod or salmon, sitting, morning gifts, and creepers and phantoms keeping away from cats.

// ---------- wolf ----------
MODELS.wolf = JM([64, 32], {
  head: [[-1, 13.5, -7], []],
  real_head: [[0, 0, 0], [[0, 0, -2, -3, -2, 6, 6, 4], [16, 14, -2, -5, 0, 2, 2, 1], [16, 14, 2, -5, 0, 2, 2, 1], [0, 10, -0.5, -0.001, -5, 3, 3, 4]], null, 'head'],
  body: [[0, 14, 2], [[18, 14, -3, -2, -3, 6, 9, 6]], [Math.PI / 2, 0, 0]],
  upper_body: [[-1, 14, -3], [[21, 0, -3, -3, -3, 8, 6, 7]], [Math.PI / 2, 0, 0]],
  right_hind_leg: [[-2.5, 16, 7], [[0, 18, 0, 0, -1, 2, 8, 2]]], left_hind_leg: [[0.5, 16, 7], [[0, 18, 0, 0, -1, 2, 8, 2]]],
  right_front_leg: [[-2.5, 16, -4], [[0, 18, 0, 0, -1, 2, 8, 2]]], left_front_leg: [[0.5, 16, -4], [[0, 18, 0, 0, -1, 2, 8, 2]]],
  tail: [[-1, 12, 8], [], [Math.PI / 5, 0, 0]],
  real_tail: [[0, 0, 0], [[9, 18, 0, 0, -1, 2, 8, 2]], null, 'tail'],
});
MODELS.wolf_armor = JMInflate(MODELS.wolf, 0.2);
const WOLF_VARIANTS = ['pale', 'ashen', 'black', 'chestnut', 'rusty', 'snowy', 'spotted', 'striped', 'woods'];
const WOLF_SOUNDS = ['classic', 'puglin', 'sad', 'angry', 'grumpy', 'big', 'cute'];
ENTITY_TEX_PATHS.wolf = ['entity/wolf/wolf.png'];
for (const v of WOLF_VARIANTS) for (const s of ['', '_tame', '_angry']) MOB_TEX['wolf_' + v + s] = ['entity/wolf/wolf' + (v === 'pale' ? '' : '_' + v) + s + '.png'];
MOB_TEX.wolf_collar = ['entity/wolf/wolf_collar.png'];
MOB_TEX.wolf_armor = ['entity/equipment/wolf_body/armadillo_scute.png'];
for (const k of ['low', 'medium', 'high']) MOB_TEX['wolf_armor_' + k] = ['entity/wolf/wolf_armor_crackiness_' + k + '.png'];
const WOLF_FOOD = ['beef', 'cooked_beef', 'porkchop', 'cooked_porkchop', 'chicken', 'cooked_chicken', 'mutton', 'cooked_mutton', 'rabbit', 'cooked_rabbit', 'rotten_flesh'];
const WOLF_PREY = new Set(['sheep', 'rabbit', 'fox']);
const SKELETONS = new Set(['skeleton', 'wither_skeleton', 'stray', 'bogged']);
SKIN_PAINTERS.wolf = () => paintModelSkin('wolf', (name, c, face, x, y, w, h) => {
  if (name === 'real_head' && c.uv[0] === 0 && c.uv[1] === 10) return ['#bcb2a8', 1, 12];
  if (name === 'real_head' && face === 'front' && c.uv[1] === 0 && y === 2 && (x === 1 || x === w - 2)) return ['#202020', 1, 2];
  return [name === 'upper_body' ? '#d8d2cc' : '#cfc8c2', 1, 18];
});
function wolfMaxHp(m) { return m.tame ? 40 : 8; }
MOB_TYPES.wolf = {
  hp: 8, speed: 0.3, w: 0.6, h: 0.85, passive: true, sounds: 'wolf', xp: [1, 3], drops: () => [],
  mates: [], canMate(a, b) { return a.tame && b.tame && !a.sitting && !b.sitting; },
  canLove(m) { return m.tame; },
  init(m) { m.variant = 'pale'; m.collar = 'red'; m.sitting = false; m.anger = 0; m.shake = 0; m.wetShade = 1; m.interest = 0; m.soundVariant = WOLF_SOUNDS[Math.floor(Math.random() * WOLF_SOUNDS.length)]; m.armor = null; },
  setVariant(m, v) { m.variant = v; },
  groupInit(m, leader) { if (leader) m.variant = leader.variant; },
  inherit(baby, a, b) { baby.variant = Math.random() < 0.5 ? a.variant : b.variant; if (a.tame) { baby.owner = a.owner; baby.tame = true; baby.health = 40; } baby.soundVariant = Math.random() < 0.5 ? a.soundVariant : b.soundVariant; },
  save(m) { return Object.assign({ v: m.variant, c: m.collar, sv: m.soundVariant, a: m.armor || undefined, ag: m.anger || undefined }, Tame.save(m) || {}); },
  load(m, x) { m.variant = WOLF_VARIANTS.includes(x.v) ? x.v : 'pale'; m.collar = x.c || 'red'; m.soundVariant = x.sv || 'classic'; m.armor = x.a || null; m.anger = x.ag || 0; Tame.load(m, x); },
  onHurt(m, amount, attacker, kind) {
    if (m.armor && kind !== 'magic' && kind !== 'starve' && kind !== 'drown' && kind !== 'void') {
      // WolfArmor: absorbs the damage while it lasts (durability loss = damage, cracking sounds at the thresholds)
      const ITM = ITEMS.wolf_armor; const before = m.armor.damage || 0; m.armor.damage = before + Math.max(1, Math.ceil(amount));
      const g = m.game; const q = (d) => Math.floor(4 * d / ITM.durability);
      if (m.armor.damage >= ITM.durability) { m.armor = null; g.sound.play('item.wolf_armor.break', [m.x, m.y, m.z], 1, 1, 'neutral'); }
      else { g.sound.play(q(m.armor.damage) > q(before) ? 'item.wolf_armor.crack' : 'item.wolf_armor.damage', [m.x, m.y, m.z], 1, 1, 'neutral'); }
      m.hurtTime = 10; m.invuln = 20; return false;
    }
    if (m.sitting && attacker) m.sitting = false;
    if (attacker && !(m.tame && attacker.isPlayer && Tame.isOwner(m, attacker))) {
      if (!m.tame || !attacker.isPlayer) m.target = attacker;
      if (!m.tame && attacker.isPlayer) { m.anger = 400 + Math.floor(Math.random() * 380); for (const e of m.game.entities) if (e !== m && e.isMob && e.mobType === 'wolf' && !e.tame && !e.dead && e.distTo(m) < 10) { e.target = attacker; e.anger = m.anger; } }
    }
    return true;
  },
  tickExtra(m) {
    const g = m.game; const dim = m.dimObj; const w = g.world;
    // wet coat and the shake (Wolf.aiStep: isShaking, shakeAnim 0..2 in 0.05 steps)
    const wet = m.inWater || (dim.id === 0 && w.weather.rain && dim.biomeAt(Math.floor(m.x), Math.floor(m.z)).rain !== false && dim.rainHeight(Math.floor(m.x), Math.floor(m.z)) <= Math.floor(m.y + m.h));
    if (wet) { m.isWet = true; m.shaking = false; m.shakeAnim = 0; }
    else if (m.isWet && !m.shaking && m.onGround) { m.shaking = true; m.shakeAnim = 0; m.shakeO = 0; g.sound.play(SFX.mobSound(m, 'shake') || 'entity.wolf.shake', [m.x, m.y, m.z], 0.4, (Math.random() - Math.random()) * 0.2 + 1, 'neutral'); }
    if (m.shaking) {
      m.shakeO = m.shakeAnim; m.shakeAnim += 0.05;
      if (m.shakeO >= 2) { m.isWet = false; m.shaking = false; m.shakeO = 0; m.shakeAnim = 0; }
      if (m.shakeAnim > 0.4) g.particles.colored(m.dim, m.x, m.y + 0.8, m.z, 0x4a6ad8, 2, m.w * 2, 0.15, 10, 0.03);
    }
    // health follows tamed state (vanilla sets the max health attribute to 40 on taming)
    const mx = wolfMaxHp(m); if (m.health > mx) m.health = mx;
    if (m.anger > 0) m.anger--;
  },
  brain(m, p, w) {
    const T = m.T; const g = m.game;
    if (Animal.tick(m)) return;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    // begging: tilt the head at a player holding a bone or meat (BegGoal)
    const beg = AI.nearestPlayer(m, 8, q => { const h = q.heldStack(); return h && (h.id === 'bone' && !m.tame || WOLF_FOOD.includes(h.id)); });
    m.interestTarget = beg ? 1 : 0;
    // targets
    let t = AI.validTarget(m, m.target, 24) ? m.target : null;
    if (t && t.isPlayer && (Tame.isOwner(m, t) || (!m.tame && m.anger <= 0 && t !== m.target))) t = null;
    if (t && t.isPlayer && !m.tame && m.anger <= 0) t = null;
    if (m.tame && !m.sitting) { const ot = Tame.ownerTarget(m, e => !(e.mobType === 'creeper' || e.mobType === 'ghast') && !(e.isPlayer)); if (ot) t = ot; }
    if (!t && !m.sitting && w.tickCount % 10 === (m.eid % 10)) {
      const sk = AI.nearest(m, 16, e => SKELETONS.has(e.mobType)); if (sk) t = sk;
      else if (!m.tame && Math.random() < 0.65) { const prey = AI.nearest(m, 16, e => WOLF_PREY.has(e.mobType)); if (prey) t = prey; }
    }
    if (t && t.isPlayer && w.difficulty === 0) t = null;
    m.target = t; m.angry = !!t && (m.anger > 0 || !m.tame);
    if (m.sitting) { m.wander = null; AI.look(m, 8); return; }
    // wild wolves keep away from llamas
    if (!m.tame) { const ll = AI.nearest(m, 12, e => e.mobType === 'llama' || e.mobType === 'trader_llama', false); if (ll && !t) { AI.flee(m, ll, T.speed * 1.5); return; } }
    if (t) {
      const d = m.distTo(t);
      // LeapAtTargetGoal(0.4)
      if (m.onGround && d > 2 && d < 4 && Math.random() < 0.2) { const l = Math.hypot(t.x - m.x, t.z - m.z) || 1; m.vx += (t.x - m.x) / l * 0.4 * 0.5 + m.vx * 0.2; m.vz += (t.z - m.z) / l * 0.4 * 0.5 + m.vz * 0.2; m.vy = 0.4; }
      AI.melee(m, t, T.speed * 1.0, 4);
      return;
    }
    if (m.tame && Tame.follow(m, T.speed * 1.0)) return;
    if (beg && m.distTo(beg) < 8) { m.lookAt(beg); AI.face(m, beg); m.headYawRel = 0; return; }
    if (AI.stroll(m, T.speed, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const P = { head: { rx: hp, ry: -(m.headYawRel || 0) }, real_head: {}, real_tail: {} };
    // Wolf.getTailAngle: tamed tails droop with lost health
    const tailAng = m.angry ? 1.5393804 : m.tame ? (0.55 - (40 - m.health) * 0.02) * Math.PI : Math.PI / 5;
    P.tail = { rx: tailAng - Math.PI / 5, ry: m.angry ? 0 : Math.cos(ls * 0.6662) * 1.4 * la };
    const roll = (o) => { if (!m.shaking) return 0; const sa = lerp(m.shakeO || 0, m.shakeAnim || 0, partial || 0); let f = (sa + o) / 1.8; f = clamp(f, 0, 1); return Math.sin(f * Math.PI) * Math.sin(f * Math.PI * 11) * 0.15 * Math.PI; };
    m.interest = (m.interest || 0) + ((m.interestTarget ? 1 : 0) - (m.interest || 0)) * 0.2;
    P.real_head.rz = m.interest * 0.15 * Math.PI + roll(0); P.upper_body = { rz: roll(-0.08) }; P.body = { rz: roll(-0.16) }; P.real_tail.rz = roll(-0.2);
    if (m.sitting) {
      const B = MODELS.wolf.parts;
      P.upper_body = Object.assign(P.upper_body, { dx: -1 - B.upper_body.p[0], dy: 16 - B.upper_body.p[1], dz: -3 - B.upper_body.p[2], rx: 2 * Math.PI / 5 - Math.PI / 2 });
      P.body = Object.assign(P.body, { dy: 18 - 14, dz: 0 - 2, rx: Math.PI / 4 - Math.PI / 2 });
      P.tail.dy = 21 - 12; P.tail.dz = 6 - 8;
      P.right_hind_leg = { dy: 22.7 - 16, dz: 2 - 7, rx: Math.PI * 1.5 }; P.left_hind_leg = { dy: 22.7 - 16, dz: 2 - 7, rx: Math.PI * 1.5 };
      P.right_front_leg = { dx: 0.01, dy: 17 - 16, rx: 5.811947 }; P.left_front_leg = { dx: 0.01, dy: 17 - 16, rx: 5.811947 };
    } else {
      P.right_hind_leg = { rx: Math.cos(ls * 0.6662) * 1.4 * la }; P.left_hind_leg = { rx: Math.cos(ls * 0.6662 + Math.PI) * 1.4 * la };
      P.right_front_leg = { rx: Math.cos(ls * 0.6662 + Math.PI) * 1.4 * la }; P.left_front_leg = { rx: Math.cos(ls * 0.6662) * 1.4 * la };
    }
    return P;
  },
  skin(m) {
    const k = 'wolf_' + (m.variant || 'pale') + (m.tame ? '_tame' : m.angry ? '_angry' : ''); const c = mobTex(k);
    return c ? { key: k, canvas: c } : null;
  },
  layers(m) {
    const L = [];
    const col = mobTex('wolf_collar'); if (m.tame && col) L.push({ key: 'wolf_collar', canvas: col, color: tintRGBA(DYE_TINT[m.collar] || DYE_TINT.red) });
    if (m.armor) {
      const a = mobTex('wolf_armor'); if (a) L.push({ key: 'wolf_armor', canvas: a, model: MODELS.wolf_armor });
      const d = (m.armor.damage || 0) / ITEMS.wolf_armor.durability; const ck = d >= 0.75 ? 'high' : d >= 0.5 ? 'medium' : d >= 0.25 ? 'low' : null;
      if (ck && mobTex('wolf_armor_' + ck)) L.push({ key: 'wolf_armor_' + ck, canvas: mobTex('wolf_armor_' + ck), model: MODELS.wolf_armor, translucent: true });
    }
    return L;
  },
};
MOB_SOUNDS.wolf = { ambient: 'entity.wolf.ambient', hurt: 'entity.wolf.hurt', death: 'entity.wolf.death', step: 'entity.wolf.step' };
(function () {
  // Wolf.getAmbientSound + the 1.21.5 wolf sound variants
  const ms = SFX.mobSound;
  SFX.mobSound = function (e, kind) {
    if (e.mobType !== 'wolf') return ms.call(this, e, kind);
    if (kind === 'step') return 'entity.wolf.step';
    if (kind === 'shake') return 'entity.wolf.shake';
    const v = e.soundVariant && e.soundVariant !== 'classic' ? 'entity.wolf_' + e.soundVariant : 'entity.wolf';
    if (kind === 'ambient') { if (e.angry) return v + '.growl'; if (Math.random() < 1 / 3) return e.tame && e.health < 20 ? v + '.whine' : v + '.pant'; return v + '.ambient'; }
    return v + '.' + kind;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const v of WOLF_SOUNDS) for (const k of ['ambient', 'death', 'growl', 'hurt', 'pant', 'whine']) s.add((v === 'classic' ? 'entity.wolf.' : 'entity.wolf_' + v + '.') + k); s.add('entity.wolf.shake'); s.add('entity.wolf.step'); return s; };
})();

// ---------- cat ----------
MODELS.cat = JM([64, 32], {
  head: [[0, 15, -9], [[0, 0, -2.5, -2, -3, 5, 4, 5], [0, 24, -1.5, -0.001, -4, 3, 2, 2], [0, 10, -2, -3, 0, 1, 1, 2], [6, 10, 1, -3, 0, 1, 1, 2]]],
  body: [[0, 12, -10], [[20, 0, -2, 3, -8, 4, 16, 6]], [Math.PI / 2, 0, 0]],
  tail1: [[0, 15, 8], [[0, 15, -0.5, 0, 0, 1, 8, 1]], [0.9, 0, 0]],
  tail2: [[0, 20, 14], [[4, 15, -0.5, 0, 0, 1, 8, 1]]],
  left_hind_leg: [[1.1, 18, 5], [[8, 13, -1, 0, 1, 2, 6, 2]]], right_hind_leg: [[-1.1, 18, 5], [[8, 13, -1, 0, 1, 2, 6, 2]]],
  left_front_leg: [[1.2, 14.1, -5], [[40, 0, -1, 0, 0, 2, 10, 2]]], right_front_leg: [[-1.2, 14.1, -5], [[40, 0, -1, 0, 0, 2, 10, 2]]],
});
MODELS.cat_collar = JMInflate(MODELS.cat, 0.01);
const CAT_VARIANTS = ['tabby', 'black', 'red', 'siamese', 'british_shorthair', 'calico', 'persian', 'ragdoll', 'white', 'jellie', 'all_black'];
ENTITY_TEX_PATHS.cat = ['entity/cat/tabby.png'];
for (const v of CAT_VARIANTS) MOB_TEX['cat_' + v] = ['entity/cat/' + v + '.png'];
MOB_TEX.cat_collar = ['entity/cat/cat_collar.png'];
const CAT_FOOD = ['cod', 'salmon'];
SKIN_PAINTERS.cat = () => paintModelSkin('cat', (name, c, face, x, y, w, h) => {
  if (name === 'head' && c.uv[1] === 24) return ['#e8c8b0', 1, 10];
  if (name === 'head' && face === 'front' && c.uv[1] === 0 && y === 1 && (x === 1 || x === w - 2)) return ['#3ab040', 1, 2];
  return [(x + y) % 3 === 0 ? '#8a6a4a' : '#b89070', 1, 16];
});
MOB_TYPES.cat = {
  hp: 10, speed: 0.3, w: 0.6, h: 0.7, passive: true, sounds: 'cat', xp: [1, 3], drops: () => [['string', 0, 2]],
  canMate(a, b) { return a.tame && b.tame; }, canLove(m) { return m.tame; },
  init(m) { m.variant = CAT_VARIANTS[Math.floor(Math.random() * 10)]; m.collar = 'red'; m.sitting = false; },
  setVariant(m, v) { m.variant = v; },
  inherit(baby, a, b) { baby.variant = Math.random() < 0.5 ? a.variant : b.variant; if (a.tame) { baby.owner = a.owner; baby.tame = true; } },
  save(m) { return Object.assign({ v: m.variant, c: m.collar }, Tame.save(m) || {}); },
  load(m, x) { m.variant = CAT_VARIANTS.includes(x.v) ? x.v : 'tabby'; m.collar = x.c || 'red'; Tame.load(m, x); },
  onHurt(m, amount, attacker) { if (m.sitting && attacker) m.sitting = false; if (attacker && !m.tame) m.panic = 60; return true; },
  brain(m, p, w) {
    const T = m.T;
    if (Animal.tick(m)) return;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    m.state = 'walk';
    if (m.sitting) { m.wander = null; m.state = 'sit'; AI.look(m, 8); return; }
    if (AI.panic(m, T.speed * 2)) { m.state = 'sprint'; return; }
    // tamed: hunt nothing, follow the owner; untamed: tempted by fish, shy of everyone else, hunts rabbits
    if (m.tame) { if (Tame.follow(m, T.speed * 1.0)) return; }
    else {
      const tempt = AI.tempter(m, CAT_FOOD, 10);
      if (tempt) {
        // CatTemptGoal: comes closer while the player stands still, runs from a player who moves fast
        const moving = Math.hypot(tempt.x - tempt.px, tempt.z - tempt.pz) > 0.08;
        m.lookAt(tempt); m.state = 'crouch';
        if (moving && m.distTo(tempt) < 6) { AI.flee(m, tempt, T.speed * 1.33); m.state = 'sprint'; return; }
        if (m.distTo(tempt) > 2.5) m.steer(tempt.x, tempt.z, T.speed * 0.5); else AI.face(m, tempt);
        return;
      }
      const pl = AI.nearestPlayer(m, 16, q => !q.creative); // CatAvoidEntityGoal (player, 16 blocks, 0.8 / 1.33)
      if (pl && m.distTo(pl) < 7) { AI.flee(m, pl, T.speed * (m.distTo(pl) < 4 ? 1.33 : 0.8)); m.state = m.distTo(pl) < 4 ? 'sprint' : 'walk'; return; }
      const rb = AI.nearest(m, 10, e => e.mobType === 'rabbit'); if (rb) { m.state = 'sprint'; AI.melee(m, rb, T.speed * 1.2, 3); return; }
    }
    if (AI.stroll(m, T.speed * 0.8, 10, 1 / 120)) return;
    AI.look(m, 8);
  },
  pose(m, sw, sw2, hp, ls, la) {
    const B = MODELS.cat.parts; const st = m.sitting ? 'sit' : (m.state || 'walk');
    const P = { head: { rx: hp, ry: -(m.headYawRel || 0) }, body: {}, tail1: {}, tail2: {}, left_front_leg: {}, right_front_leg: {}, left_hind_leg: {}, right_hind_leg: {} };
    // OcelotModel.setupAnim (positions are offsets from the model's resting pivots)
    if (st === 'crouch') { P.body.dy = 1; P.head.dy = 2; P.tail1.dy = 1; P.tail2.dy = -4; P.tail2.dz = 2; P.tail1.rx = Math.PI / 2 - 0.9; P.tail2.rx = Math.PI / 2; }
    else if (st === 'sprint') { P.tail2.dy = B.tail1.p[1] - B.tail2.p[1]; P.tail2.dz = 2; P.tail1.rx = Math.PI / 2 - 0.9; P.tail2.rx = Math.PI / 2; }
    if (st !== 'sit') {
      const g = la;
      if (st === 'sprint') {
        P.left_hind_leg.rx = Math.cos(ls * 0.6662) * g; P.right_hind_leg.rx = Math.cos(ls * 0.6662 + 0.3) * g;
        P.left_front_leg.rx = Math.cos(ls * 0.6662 + Math.PI + 0.3) * g; P.right_front_leg.rx = Math.cos(ls * 0.6662 + Math.PI) * g;
        P.tail2.rx = 1.7278761 + Math.PI / 10 * Math.cos(ls) * g;
      } else {
        P.left_hind_leg.rx = Math.cos(ls * 0.6662) * g; P.right_hind_leg.rx = Math.cos(ls * 0.6662 + Math.PI) * g;
        P.left_front_leg.rx = Math.cos(ls * 0.6662 + Math.PI) * g; P.right_front_leg.rx = Math.cos(ls * 0.6662) * g;
        P.tail2.rx = (st === 'crouch' ? 1.7278761 + Math.PI / 4 * Math.cos(ls) * g : 1.7278761 + 0.47123894 * Math.cos(ls) * g);
      }
    } else {
      // CatModel sitting
      P.body.rx = Math.PI / 4 - Math.PI / 2; P.body.dy = -4; P.body.dz = 5; P.head.dy = -3.3; P.head.dz = 1;
      P.tail1.dy = 8; P.tail1.dz = -2; P.tail2.dy = 2; P.tail2.dz = -0.8; P.tail1.rx = 1.7278761 - 0.9; P.tail2.rx = 2.670354;
      for (const k of ['left_front_leg', 'right_front_leg']) { P[k].rx = -0.15707964; P[k].dy = 2; P[k].dz = -2; }
      for (const k of ['left_hind_leg', 'right_hind_leg']) { P[k].rx = -Math.PI / 2; P[k].dy = 3; P[k].dz = 4; }
    }
    return P;
  },
  skin(m) { const k = 'cat_' + (m.variant || 'tabby'); const c = mobTex(k); return c ? { key: k, canvas: c } : null; },
  layers(m) { const c = mobTex('cat_collar'); return m.tame && c ? [{ key: 'cat_collar', canvas: c, model: MODELS.cat_collar, color: tintRGBA(DYE_TINT[m.collar] || DYE_TINT.red) }] : []; },
};
MOB_SOUNDS.cat = { ambient: 'entity.cat.ambient', hurt: 'entity.cat.hurt', death: 'entity.cat.death', step: null };
(function () {
  const ms = SFX.mobSound;
  SFX.mobSound = function (e, kind) {
    if (e.mobType === 'cat' && kind === 'ambient') { if (!e.tame) return 'entity.cat.stray_ambient'; if (e.love > 0) return 'entity.cat.purr'; return Math.random() < 0.25 ? 'entity.cat.purreow' : 'entity.cat.ambient'; }
    return ms.call(this, e, kind);
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['ambient', 'beg_for_food', 'death', 'eat', 'hiss', 'hurt', 'purr', 'purreow', 'stray_ambient']) s.add('entity.cat.' + k); return s; };
})();

// ---------- interactions: taming, sitting, feeding, dyeing collars, wolf armour ----------
(function () {
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    const p = this.player; if (!(e.isMob && (e.mobType === 'wolf' || e.mobType === 'cat')) || e.dead) return ie.call(this, e, stack);
    const wolf = e.mobType === 'wolf'; const food = wolf ? WOLF_FOOD : CAT_FOOD; const id = stack ? stack.id : null;
    if (!e.tame) {
      const tamer = wolf ? id === 'bone' && !e.angry : CAT_FOOD.includes(id);
      if (tamer) {
        this.consumeHeld(1);
        { if (Math.random() < 1 / 3) { Tame.tame(e, p); e.sitting = true; e.health = wolf ? 40 : e.T.hp; e.wander = null; e.panic = 0; if (!wolf) this.sound.play('entity.cat.eat', [e.x, e.y, e.z], 1, 1, 'neutral'); } else smokePuff(e); }
        return true;
      }
      if (!wolf && CAT_FOOD.includes(id) && e.growAge < 0) return Animal.feed(this, e, stack);
      return false;
    }
    // tamed
    if (id && food.includes(id) && (e.health < (wolf ? 40 : e.T.hp))) {
      const f = ITEMS[id].food; e.health = Math.min(wolf ? 40 : e.T.hp, e.health + (f ? f.hunger : 2)); this.consumeHeld(1);
      this.sound.play(wolf ? 'entity.generic.eat' : 'entity.cat.eat', [e.x, e.y, e.z], 1, 1, 'neutral'); return true;
    }
    if (id && food.includes(id) && (e.love <= 0 || e.growAge < 0)) return Animal.feed(this, e, stack);
    if (!Tame.isOwner(e, p)) return false;
    if (id && /_dye$/.test(id) && DYE_TINT[id.replace(/_dye$/, '')]) { const c = id.replace(/_dye$/, ''); if (e.collar !== c) { e.collar = c; this.consumeHeld(1); return true; } }
    if (wolf && id === 'wolf_armor' && !e.armor && e.growAge >= 0) { e.armor = Object.assign({}, stack); delete e.armor.count; e.armor.damage = stack.damage || 0; this.consumeHeld(1); this.sound.play('item.armor.equip_wolf', [e.x, e.y, e.z], 1, 1, 'neutral'); return true; }
    if (wolf && id === 'shears' && e.armor && !p.sneaking) { const a = makeStack('wolf_armor', 1); a.damage = e.armor.damage || 0; e.armor = null; this.spawnItem(e.dim, e.x, e.y + 0.5, e.z, a); this.sound.play('item.wolf_armor.unequip' in {} ? 'item.wolf_armor.unequip' : 'item.armor.equip_wolf', [e.x, e.y, e.z], 1, 1, 'neutral'); this.damageHeld(1); return true; }
    if (wolf && id === 'armadillo_scute' && e.armor && (e.armor.damage || 0) > 0) { e.armor.damage = Math.max(0, e.armor.damage - Math.floor(ITEMS.wolf_armor.durability * 0.125)); this.consumeHeld(1); this.sound.play('item.wolf_armor.repair', [e.x, e.y, e.z], 1, 1, 'neutral'); return true; }
    e.sitting = !e.sitting; e.target = null; e.wander = null; e.vx = e.vz = 0;
    return true;
  };
  // creepers keep 6 blocks away from cats, unless they are already about to explode (Creeper: AvoidEntityGoal<Cat>)
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () {
    if (this.mobType === 'creeper' && !(this.fuse > 0) && !this.dead && this.game.world.tickCount % 2 === 0) {
      const cat = AI.nearest(this, 6, e => e.mobType === 'cat', false);
      if (cat) { this.moveSpeed = 0; AI.flee(this, cat, this.T.speed * (this.distTo(cat) < 3 ? 1.2 : 1)); this.fuse = -1; return; }
    }
    return ai.call(this);
  };
  // the morning gift (CatRelaxOnOwnerGoal: 70% chance after the owner slept, cat_morning_gift loot table)
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const was = this.sleeping && this.sleeping.t >= 99 ? this.sleeping.pos : null;
    const r = gt.apply(this, arguments);
    if (was && !this.sleeping) {
      for (const c of this.entities) if (c.isMob && c.mobType === 'cat' && c.tame && !c.sitting && Tame.isOwner(c, this.player) && c.dim === this.player.dim && Math.hypot(c.x - was[0], c.z - was[2]) < 12) {
        c.x = was[0] + 0.5 + (Math.random() - 0.5); c.z = was[2] + 0.5 + (Math.random() - 0.5); c.y = was[1] + 0.6;
        if (Math.random() < 0.7) { const pool = [['rabbit_hide', 10], ['rabbit_foot', 10], ['chicken', 10], ['feather', 10], ['rotten_flesh', 10], ['string', 10], ['phantom_membrane', 2]]; const e = pickW(pool); if (ITEMS[e[0]]) this.spawnItem(c.dim, c.x, c.y + 0.3, c.z, makeStack(e[0], 1)); }
      }
    }
    return r;
  };
})();
// cats in villages (CatSpawner: every 1200 ticks, near the player, a village with beds and fewer than 5 cats)
(function () {
  const tk = MobSpawner.prototype.tick;
  MobSpawner.prototype.tick = function () {
    const r = tk.call(this); const g = this.game, w = g.world, p = g.player;
    if (!w || !p || p.dead || g.dim.id !== 0 || !w.rules.spawn_mobs || w.tickCount % 1200 !== 600) return r;
    const dim = g.dim; const x = Math.floor(p.x + (Math.random() - 0.5) * 48), z = Math.floor(p.z + (Math.random() - 0.5) * 48);
    if (!dim.isLoaded(x, z)) return r;
    let villagers = 0, cats = 0; for (const e of g.entities) if (e.isMob && e.dim === 0 && Math.hypot(e.x - x, e.z - z) < 48) { if (e.mobType === 'villager') villagers++; if (e.mobType === 'cat') cats++; }
    if (villagers < 4 || cats >= 5) return r;
    const y = dim.heightAt(x, z); const v = dim.getBlock(x, y + 1, z) & ID_MASK; if (B_SOLID[v] || !B_SOLID[dim.getBlock(x, y, z) & ID_MASK]) return r;
    const c = new Mob(g, 0, x + 0.5, y + 1, z + 0.5, 'cat'); c.persistent = true; g.addEntity(c);
    return r;
  };
})();
