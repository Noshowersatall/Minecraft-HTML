// ===== Horses, donkeys, llamas and camels =====
// AbstractEquineModel / DonkeyModel / LlamaModel / CamelModel with the 1.21.5+ saddle and armour equipment layers,
// HorseRenderer (seven coats x five markings, scale 1.1), taming by riding (temper against max temper, bucking off),
// feeding (wheat, sugar, apples, hay, golden carrots and apples) for health, growth, temper and breeding, foal stats
// mixed from the parents, saddles, horse armour, chests on donkeys and llamas, carpets on llamas, riding with the jump
// bar (charge, release, 0.4 + 0.4 * power / 90), the HorseInventoryScreen, llama spit, and the camel's dash and sitting.

// ---------- models ----------
const HALF_PI = Math.PI / 2, P6 = Math.PI / 6;
MODELS.horse = JM([64, 64], {
  body: [[0, 11, 5], [[0, 32, -5, -8, -17, 10, 10, 22, 0.05]]],
  tail: [[0, -5, 2], [[42, 36, -1.5, 0, 0, 3, 14, 4]], [P6, 0, 0], 'body'],
  head_parts: [[0, 4, -12], [[0, 35, -2.05, -6, -2, 4, 12, 7]], [P6, 0, 0]],
  head: [[0, 0, 0], [[0, 13, -3, -11, -2, 6, 5, 7]], null, 'head_parts'],
  left_ear: [[0, 0, 0], [[19, 16, 0.55, -13, 4, 2, 3, 1, -0.001]], null, 'head'],
  right_ear: [[0, 0, 0], [[19, 16, -2.55, -13, 4, 2, 3, 1, -0.001]], null, 'head'],
  mane: [[0, 0, 0], [[56, 36, -1, -11, 5.01, 2, 16, 2]], null, 'head_parts'],
  upper_mouth: [[0, 0, 0], [[0, 25, -2, -11, -7, 4, 5, 5]], null, 'head_parts'],
  left_hind_leg: [[4, 14, 7], [[48, 21, -3, -1.01, -1, 4, 11, 4, 0, true]]],
  right_hind_leg: [[-4, 14, 7], [[48, 21, -1, -1.01, -1, 4, 11, 4]]],
  left_front_leg: [[4, 14, -10], [[48, 21, -3, -1.01, -1.9, 4, 11, 4, 0, true]]],
  right_front_leg: [[-4, 14, -10], [[48, 21, -1, -1.01, -1.9, 4, 11, 4]]],
});
// horse armour: the same mesh with CubeDeformation(0.1) on everything but the body, neck and ears
MODELS.horse_armor = JMInflate(MODELS.horse, (k) => ['body', 'head_parts', 'left_ear', 'right_ear'].includes(k) ? 0 : 0.1);
// the 1.21.5+ saddle equipment model (halter, noseband, bits, reins and the saddle itself)
const SADDLE_PARTS = {
  body: [[0, 11, 5], []], saddle: [[0, 0, 0], [[26, 0, -5, -8, -9, 10, 9, 9, 0.5]], null, 'body'],
  head_parts: [[0, 4, -12], [], [P6, 0, 0]],
  head: [[0, 0, 0], [[1, 1, -3, -11, -1.9, 6, 5, 6, 0.2]], null, 'head_parts'],
  upper_mouth: [[0, 0, 0], [[19, 0, -2, -11, -4, 4, 5, 2, 0.2]], null, 'head_parts'],
  left_bit: [[0, 0, 0], [[29, 5, 2, -9, -6, 1, 2, 2]], null, 'head_parts'], right_bit: [[0, 0, 0], [[29, 5, -3, -9, -6, 1, 2, 2]], null, 'head_parts'],
  left_rein: [[0, 0, 0], [[32, 2, 3.1, -6, -8, 0, 3, 16]], [-P6, 0, 0], 'head_parts'], right_rein: [[0, 0, 0], [[32, 2, -3.1, -6, -8, 0, 3, 16]], [-P6, 0, 0], 'head_parts'],
};
MODELS.horse_saddle = JM([64, 64], SADDLE_PARTS);
// DonkeyModel: long ears and the two chests
MODELS.donkey = JM([64, 64], Object.assign({}, {
  body: [[0, 11, 5], [[0, 32, -5, -8, -17, 10, 10, 22, 0.05]]],
  tail: [[0, -5, 2], [[42, 36, -1.5, 0, 0, 3, 14, 4]], [P6, 0, 0], 'body'],
  left_chest: [[6, -8, 0], [[26, 21, -4, 0, -2, 8, 8, 3]], [0, -HALF_PI, 0], 'body'],
  right_chest: [[-6, -8, 0], [[26, 21, -4, 0, -2, 8, 8, 3]], [0, HALF_PI, 0], 'body'],
  head_parts: [[0, 4, -12], [[0, 35, -2.05, -6, -2, 4, 12, 7]], [P6, 0, 0]],
  head: [[0, 0, 0], [[0, 13, -3, -11, -2, 6, 5, 7]], null, 'head_parts'],
  left_ear: [[1.25, -10, 4], [[0, 12, -1, -7, 0, 2, 7, 1]], [0.2617994, 0, 0.2617994], 'head'],
  right_ear: [[-1.25, -10, 4], [[0, 12, -1, -7, 0, 2, 7, 1]], [0.2617994, 0, -0.2617994], 'head'],
  mane: [[0, 0, 0], [[56, 36, -1, -11, 5.01, 2, 16, 2]], null, 'head_parts'],
  upper_mouth: [[0, 0, 0], [[0, 25, -2, -11, -7, 4, 5, 5]], null, 'head_parts'],
  left_hind_leg: [[4, 14, 7], [[48, 21, -3, -1.01, -1, 4, 11, 4, 0, true]]], right_hind_leg: [[-4, 14, 7], [[48, 21, -1, -1.01, -1, 4, 11, 4]]],
  left_front_leg: [[4, 14, -10], [[48, 21, -3, -1.01, -1.9, 4, 11, 4, 0, true]]], right_front_leg: [[-4, 14, -10], [[48, 21, -1, -1.01, -1.9, 4, 11, 4]]],
}));
MODELS.donkey_saddle = MODELS.horse_saddle;
MODELS.llama = JM([128, 64], {
  head: [[0, 7, -6], [[0, 0, -2, -14, -10, 4, 4, 9], [0, 14, -4, -16, -6, 8, 18, 6], [17, 0, -4, -19, -4, 3, 3, 2], [17, 0, 1, -19, -4, 3, 3, 2]]],
  body: [[0, 5, 2], [[29, 0, -6, -10, -7, 12, 18, 10]], [HALF_PI, 0, 0]],
  right_chest: [[-8.5, 3, 3], [[45, 28, -3, 0, 0, 8, 8, 3]], [0, HALF_PI, 0]],
  left_chest: [[5.5, 3, 3], [[45, 41, -3, 0, 0, 8, 8, 3]], [0, HALF_PI, 0]],
  right_hind_leg: [[-3.5, 10, 6], [[29, 29, -2, 0, -2, 4, 14, 4]]], left_hind_leg: [[3.5, 10, 6], [[29, 29, -2, 0, -2, 4, 14, 4]]],
  right_front_leg: [[-3.5, 10, -5], [[29, 29, -2, 0, -2, 4, 14, 4]]], left_front_leg: [[3.5, 10, -5], [[29, 29, -2, 0, -2, 4, 14, 4]]],
});
MODELS.llama_decor = JMInflate(MODELS.llama, 0.5);
MODELS.camel = JM([128, 128], {
  body: [[0, 4, 9.5], [[0, 25, -7.5, -12, -23.5, 15, 12, 27]]],
  hump: [[0, -12, -10], [[74, 0, -4.5, -5, -5.5, 9, 5, 11]], null, 'body'],
  tail: [[0, -9, 3.5], [[122, 0, -1.5, 0, 0, 3, 14, 0]], [0.0873, 0, 0], 'body'],
  head: [[0, -3, -19.5], [[60, 24, -3.5, -7, -15, 7, 8, 19], [21, 0, -3.5, -21, -15, 7, 14, 7], [50, 0, -2.5, -21, -21, 5, 5, 6]], null, 'body'],
  left_ear: [[3, -21, -9.5], [[45, 0, -0.5, 0.5, -1, 3, 1, 2]], null, 'head'],
  right_ear: [[-3, -21, -9.5], [[67, 0, -2.5, 0.5, -1, 3, 1, 2]], null, 'head'],
  left_hind_leg: [[4.9, 1, 9.5], [[58, 16, -2.5, 2, -2.5, 5, 21, 5]]], right_hind_leg: [[-4.9, 1, 9.5], [[94, 16, -2.5, 2, -2.5, 5, 21, 5]]],
  left_front_leg: [[4.9, 1, -10.5], [[0, 0, -2.5, 2, -2.5, 5, 21, 5]]], right_front_leg: [[-4.9, 1, -10.5], [[0, 26, -2.5, 2, -2.5, 5, 21, 5]]],
});
MODELS.camel_saddle = JM([128, 128], {
  body: [[0, 4, 9.5], []],
  saddle: [[0, 0, 0], [[74, 64, -4.5, -17, -15.5, 9, 5, 11, 0.1], [92, 114, -3.5, -20, -15.5, 7, 3, 11, 0.1], [0, 89, -7.5, -12, -23.5, 15, 12, 27, 0.1]], null, 'body'],
  head: [[0, -3, -19.5], [[21, 64, -3.5, -21, -15, 7, 14, 7, 0.1], [60, 87, -3.5, -7, -15, 7, 8, 19, 0.1], [50, 64, -2.5, -21, -21, 5, 5, 6, 0.1], [74, 70, 2.5, -19, -18, 1, 2, 2], [74, 70, -3.5, -19, -18, 1, 2, 2, 0, true]], null, 'body'],
  reins: [[0, 0, 0], [[98, 42, 3.51, -18, -17, 0, 7, 15], [98, 42, -3.51, -18, -17, 0, 7, 15], [84, 57, -3.5, -18, -2, 7, 7, 0]], null, 'head'],
});
// llama spit (LlamaSpitModel)
MODELS.llama_spit = JM([64, 32], { main: [[0, 0, 0], [[0, 0, -4, 0, 0, 2, 2, 2], [0, 0, 0, -4, 0, 2, 2, 2], [0, 0, 0, 0, -4, 2, 2, 2], [0, 0, 0, 0, 0, 2, 2, 2], [0, 0, 2, 0, 0, 2, 2, 2], [0, 0, 0, 2, 0, 2, 2, 2], [0, 0, 0, 0, 2, 2, 2, 2]]] }, 0);

// ---------- textures ----------
const HORSE_COATS = ['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown'];
const HORSE_MARKS = ['none', 'white', 'whitefield', 'whitedots', 'blackdots'];
ENTITY_TEX_PATHS.horse = ['entity/horse/horse_brown.png'];
for (const c of HORSE_COATS) MOB_TEX['horse_' + c] = ['entity/horse/horse_' + c + '.png'];
for (const m of HORSE_MARKS.slice(1)) MOB_TEX['horse_markings_' + m] = ['entity/horse/horse_markings_' + m + '.png'];
ENTITY_TEX_PATHS.donkey = ['entity/horse/donkey.png'];
const LLAMA_VARIANTS = ['creamy', 'white', 'brown', 'gray'];
ENTITY_TEX_PATHS.llama = ['entity/llama/creamy.png'];
for (const v of LLAMA_VARIANTS) MOB_TEX['llama_' + v] = ['entity/llama/' + v + '.png'];
for (const c of COLORS) MOB_TEX['llama_decor_' + c] = ['entity/equipment/llama_body/' + c + '.png'];
ENTITY_TEX_PATHS.camel = ['entity/camel/camel.png'];
ENTITY_TEX_PATHS.llama_spit = ['entity/llama/spit.png'];
MOB_TEX.horse_saddle = ['entity/equipment/horse_saddle/saddle.png']; MOB_TEX.donkey_saddle = ['entity/equipment/donkey_saddle/saddle.png']; MOB_TEX.camel_saddle = ['entity/equipment/camel_saddle/saddle.png'];
for (const m of ['leather', 'copper', 'iron', 'gold', 'diamond', 'netherite']) MOB_TEX['horse_armor_' + m] = ['entity/equipment/horse_body/' + m + '.png'];
MOB_TEX.horse_armor_leather_overlay = ['entity/equipment/horse_body/leather_overlay.png'];
SKIN_PAINTERS.horse = () => paintModelSkin('horse', (name, c, face, x, y, w, h) => name === 'mane' ? ['#3a2618', 1, 10] : name.includes('leg') && y > h - 3 ? ['#2a1a10', 1, 8] : ['#7a5232', 1, 18]);
SKIN_PAINTERS.donkey = () => paintModelSkin('donkey', (name, c, face, x, y, w, h) => name.includes('chest') ? ['#8a6a3a', 1, 12] : name === 'upper_mouth' ? ['#c8c0b8', 1, 10] : ['#7a7068', 1, 18]);
SKIN_PAINTERS.llama = () => paintModelSkin('llama', (name, c) => name.includes('chest') ? ['#8a6a3a', 1, 12] : ['#e8dcc0', 1, 16]);
SKIN_PAINTERS.camel = () => paintModelSkin('camel', (name, c, face, x, y) => name === 'hump' ? ['#c89a5a', 1, 12] : ['#d8aa6a', 1, 16]);
SKIN_PAINTERS.llama_spit = () => paintModelSkin('llama_spit', () => ['#e8e8e8', 1, 8]);

// ---------- stats and shared behaviour ----------
const EQUINE_FOOD = {
  horse: { wheat: [2, 20, 3], sugar: [1, 30, 3], hay_block: [20, 180, 0], apple: [3, 60, 3], golden_carrot: [4, 60, 5, true], golden_apple: [10, 240, 10, true], enchanted_golden_apple: [10, 240, 10, true], carrot: [3, 60, 3] },
  llama: { wheat: [2, 10, 3], hay_block: [10, 90, 6, true] },
  camel: { cactus: [2, 0, 0, true] },
};
EQUINE_FOOD.donkey = EQUINE_FOOD.horse;
const TEMPT = { horse: ['golden_carrot', 'golden_apple', 'enchanted_golden_apple'], donkey: ['golden_carrot', 'golden_apple', 'enchanted_golden_apple'], llama: ['wheat', 'hay_block'], camel: ['cactus'] };
// AbstractHorse.generateMaxHealth / generateSpeed / generateJumpStrength
function genHorseStats(m) {
  const R = Math.random;
  m.maxHp = 15 + Math.floor(R() * 8) + Math.floor(R() * 9); m.health = m.maxHp;
  m.hSpeed = (0.45 + R() * 0.3 + R() * 0.3 + R() * 0.3) * 0.25;
  m.jumpStr = 0.4 + R() * 0.2 + R() * 0.2 + R() * 0.2;
}
// AbstractHorse.createOffspringAttribute: the parents' mean pushed by a triangular random, folded back into range
function offAttr(a, b, lo, hi) {
  const span = hi - lo; let v = (a + b) / 2 + ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * span * 0.5;
  if (v < lo) v = lo + (lo - v); if (v > hi) v = hi - (v - hi); return clamp(v, lo, hi);
}
function equineMaxHp(m) { return m.maxHp || m.T.hp; }
const Equine = {
  init(m) {
    m.tame = false; m.temper = 0; m.items = new Array(2 + 15).fill(null); m.eatAnim = 0; m.standAnim = 0; m.eatO = 0; m.standO = 0; m.mouthAnim = 0; m.tailCounter = 0; m.eatTicks = 0; m.standTicks = 0; m.stepHeight = 1;
    genHorseStats(m);
  },
  save(m) { return { tm: m.tame ? 1 : 0, o: m.owner || undefined, te: m.temper || undefined, it: m.items.some(Boolean) ? m.items : undefined, mh: m.maxHp, sp: m.hSpeed, js: m.jumpStr, ch: m.chest ? 1 : undefined }; },
  load(m, x) {
    m.tame = !!x.tm; m.owner = x.o || null; m.temper = x.te || 0; if (Array.isArray(x.it)) { m.items = x.it.map(s => s && ITEMS[s.id] ? s : null); while (m.items.length < 17) m.items.push(null); }
    if (x.mh) m.maxHp = x.mh; if (x.sp) m.hSpeed = x.sp; if (x.js) m.jumpStr = x.js; m.chest = !!x.ch; if (m.tame) m.persistent = true;
  },
  saddled(m) { const s = m.items[0]; return !!(s && s.id === 'saddle'); },
  chestSlots(m) { return m.chest ? (m.mobType === 'llama' ? 3 * (m.strength || 3) : m.mobType === 'donkey' ? 15 : 0) : 0; },
  // RunAroundLikeCrazyGoal / AbstractHorse taming: every ~50 ticks with a player on board: random(maxTemper) < temper tames
  bucking(m, r) {
    if (!m.buckTo || m.age % 40 === 0) m.buckTo = { x: m.x + (Math.random() - 0.5) * 10, z: m.z + (Math.random() - 0.5) * 10 };
    m.steer(m.buckTo.x, m.buckTo.z, m.T.speed * 1.2);
    if (Math.random() < 1 / 50) {
      const maxT = m.mobType === 'llama' ? 30 : 100;
      if (Math.random() * maxT < m.temper) { Tame.tame(m, r); m.temper = maxT; return; }
      m.temper = Math.min(maxT, m.temper + 5);
      r.dismount(); m.passenger = null; Equine.rear(m); smokePuff(m);
      m.game.sound.play(m.mobType === 'llama' ? 'entity.llama.angry' : m.mobType === 'donkey' ? 'entity.donkey.angry' : 'entity.horse.angry', [m.x, m.y + 1, m.z], 1, 1, 'neutral');
    }
  },
  rear(m) { if (m.mobType === 'llama' || m.mobType === 'camel') return; m.standTicks = 20; },
  // AbstractHorse.travel with a controlling player: rider input, ridden speed, the charged jump
  ride(m, r) {
    const g = m.game; const inp = r.input || { f: 0, s: 0 };
    m.yaw = m.bodyYaw = r.yaw; m.headYawRel = 0;
    let fwd = inp.f * 0.98, strafe = -inp.s * 0.98 * 0.5; if (fwd <= 0) fwd *= 0.25;
    const sp = m.mobType === 'camel' ? 0.09 + (r.input.sprint && !(m.dashCd > 0) ? 0.1 : 0) : (m.hSpeed || m.T.speed);
    const below = m.dimObj.getBlock(Math.floor(m.x), Math.floor(m.y - 0.5), Math.floor(m.z)); const slip = m.onGround ? BLOCKS[below & ID_MASK].slip : 1;
    const acc = m.onGround ? sp * (0.21600002 / (slip * slip * slip)) : sp * 0.1;
    let l = Math.hypot(fwd, strafe); if (l > 1) { fwd /= l; strafe /= l; }
    if (l > 0.001) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); m.vx += (-s * fwd - c * strafe) * acc; m.vz += (-c * fwd + s * strafe) * acc; }
    // the jump requested by the rider's release of the jump key
    if (m.pendingJump > 0 && m.onGround) {
      const sc = m.pendingJump; m.pendingJump = 0;
      if (m.mobType === 'camel') Equine.dash(m, sc, fwd);
      else {
        const jb = r.effects && r.effects.jump_boost ? (r.effects.jump_boost.amp + 1) * 0.1 : 0;
        m.vy = m.jumpStr * sc + jb; m.jumping = true;
        if (fwd > 0) { m.vx += -Math.sin(m.yaw) * 0.4 * sc; m.vz += -Math.cos(m.yaw) * 0.4 * sc; }
        g.sound.play('entity.horse.jump', [m.x, m.y, m.z], 0.4, 1, 'neutral');
      }
    }
    if (m.onGround && m.jumping && m.vy <= 0) { m.jumping = false; if (m.mobType !== 'camel') g.sound.play('entity.horse.land', [m.x, m.y, m.z], 0.4, 1, 'neutral'); }
    m.moveSpeed = 0;
  },
  dash(m, sc, fwd) {
    if (m.dashCd > 0 || m.sitting) return;
    const dir = [-Math.sin(m.yaw), -Math.cos(m.yaw)];
    m.vx += dir[0] * 22.2222 * sc * 0.09 * 0.25; m.vz += dir[1] * 22.2222 * sc * 0.09 * 0.25; m.vy = 1.4285 * sc * 0.42;
    m.dashCd = 55; m.dashing = 10; m.game.sound.play('entity.camel.dash', [m.x, m.y, m.z], 1, 1, 'neutral');
  },
  // eating grass / rearing / tail swish while idle (AbstractHorse.tick: eatAnim, standAnim)
  anims(m) {
    m.eatO = m.eatAnim; m.standO = m.standAnim;
    if (m.eatTicks > 0) { m.eatTicks--; m.eatAnim = Math.min(1, m.eatAnim + (1 - m.eatAnim) * 0.4 + 0.05); } else m.eatAnim = Math.max(0, m.eatAnim + (0.8 * m.eatAnim * m.eatAnim * m.eatAnim - m.eatAnim) * 0.4 - 0.05);
    if (m.standTicks > 0) { m.standTicks--; m.standAnim = Math.min(1, m.standAnim + (1 - m.standAnim) * 0.4 + 0.05); m.eatTicks = 0; } else m.standAnim = Math.max(0, m.standAnim + (0.8 * m.standAnim * m.standAnim * m.standAnim - m.standAnim) * 0.4 - 0.05);
    if (m.tailCounter > 0 && ++m.tailCounter > 8) m.tailCounter = 0; else if (!m.tailCounter && Math.random() < 1 / 200) m.tailCounter = 1;
    if (m.dashCd > 0 && --m.dashCd === 0 && m.passenger) m.game.sound.play('entity.camel.dash_ready', [m.x, m.y, m.z], 1, 1, 'neutral');
    if (m.dashing > 0) m.dashing--;
  },
  brain(m, p, w) {
    const T = m.T; const r = m.passenger;
    Equine.anims(m);
    if (Animal.tick(m)) return;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    if (r && r.isPlayer) {
      m.wander = null;
      if (m.mobType === 'camel' && m.sitting && (Math.abs(r.input.f) > 0 || Math.abs(r.input.s) > 0 || r.input.jump)) Equine.standUp(m);
      if (!m.tame && m.mobType !== 'camel') return Equine.bucking(m, r);
      if (m.mobType !== 'llama' && Equine.saddled(m) && !m.sitting) return Equine.ride(m, r);
      if (m.mobType === 'llama') AI.stroll(m, T.speed * 0.7, 10, 1 / 120);
      return;
    }
    if (m.standTicks > 0) return;
    if (m.mobType === 'camel' && Equine.camelSit(m)) return;
    if (AI.panic(m, T.speed * 1.2)) return;
    if (m.mobType === 'llama' && Equine.llamaFight(m)) return;
    const tempt = TEMPT[m.mobType] ? AI.tempter(m, TEMPT[m.mobType], 10) : null;
    if (tempt) { m.lookAt(tempt); if (m.distTo(tempt) > 2.5) m.steer(tempt.x, tempt.z, T.speed * 1.25); else AI.face(m, tempt); return; }
    if (m.growAge < 0) { const par = AI.nearest(m, 8, e => e.mobType === m.mobType && e.growAge >= 0, false); if (par && m.distTo(par) > 3) { m.steer(par.x, par.z, T.speed); return; } }
    // eat grass now and then (EatBlockGoal-like: the horse's eating animation)
    if (!m.eatTicks && Math.random() < 1 / 300 && m.mobType !== 'camel' && ((m.dimObj.getBlock(Math.floor(m.x), Math.floor(m.y - 0.5), Math.floor(m.z)) & ID_MASK) === BID.grass_block)) { m.eatTicks = 40; m.wander = null; }
    if (m.eatTicks > 0) return;
    if (Math.random() < 1 / 1000 && m.mobType !== 'llama' && m.mobType !== 'camel') Equine.rear(m);
    if (AI.stroll(m, T.speed * 0.7, 10, 1 / 120)) return;
    AI.look(m, 6);
  },
  // LlamaAttackWolfGoal + HurtByTargetGoal with a RangedAttackGoal (spit every 40 ticks)
  llamaFight(m) {
    let t = AI.validTarget(m, m.target, 40) ? m.target : null;
    if (!t && !m.tame && m.game.world.tickCount % 20 === (m.eid % 20)) { const wolf = AI.nearest(m, 16, e => e.mobType === 'wolf' && !e.tame); if (wolf) t = wolf; }
    m.target = t; if (!t) return false;
    m.lookAt(t); const d = m.distTo(t);
    if (d > 8 || !m.canSee(t)) m.steer(t.x, t.z, m.T.speed * 1.25); else AI.face(m, t);
    if ((m.spitCd = (m.spitCd || 0) - 1) <= 0 && d < 20 && m.canSee(t)) { m.spitCd = 40; LlamaSpit.shoot(m, t); if (t.isMob && t.mobType === 'wolf' && Math.random() < 0.2) m.target = null; }
    return true;
  },
  camelSit(m) {
    if (m.sitting) { if (--m.sitTime <= 0 || m.panic > 0) Equine.standUp(m); return m.sitting; }
    if (Math.random() < 1 / 1600 && m.onGround && !m.inWater) { m.sitting = true; m.sitTime = 1200 + Math.floor(Math.random() * 1200); m.poseT = 0; m.wander = null; m.game.sound.play('entity.camel.sit', [m.x, m.y, m.z], 1, 1, 'neutral'); return true; }
    return false;
  },
  standUp(m) { if (!m.sitting) return; m.sitting = false; m.poseT = 0; m.game.sound.play('entity.camel.stand', [m.x, m.y, m.z], 1, 1, 'neutral'); },
  // AbstractEquineModel.setupAnim (eat, stand, tail swish, walk)
  pose(m, sw, sw2, hp, ls, la, partial) {
    const pt = partial || 0; const f4 = lerp(m.eatO || 0, m.eatAnim || 0, pt), f5 = lerp(m.standO || 0, m.standAnim || 0, pt), f6 = 1 - f5;
    const yawDeg = clamp(-(m.headYawRel || 0) / RAD, -20, 20); let f1 = hp; const f2 = Math.min(1, la), f3 = ls;
    if (f2 > 0.2) f1 += Math.cos(f3 * 0.8) * 0.15 * f2;
    const f8 = m.inWater ? 0.2 : 1; const f9 = Math.cos(f8 * f3 * 0.6662 + Math.PI); const f10 = f9 * 0.8 * f2;
    const f11 = (1 - Math.max(f5, f4)) * (P6 + f1 + (m.mouthAnim || 0) * Math.sin(m.age + pt) * 0.05);
    const P = {};
    P.head_parts = { rx: f5 * (0.2617994 + f1) + f4 * (2.1816616 + Math.sin(m.age + pt) * 0.05) + f11 - P6, ry: f5 * yawDeg * RAD + (1 - Math.max(f5, f4)) * yawDeg * RAD };
    const age = m.growAge < 0 ? 0.5 : 1;
    P.head_parts.dy = lerp(f4, lerp(f5, 0, -8 * age), 7 * age); P.head_parts.dz = lerp(f5, 0, -4 * age - (-12));
    if (f5 > 0) P.head_parts.dz = f5 * (-4 * age + 12);
    P.body = { rx: f5 * (-Math.PI / 4) };
    const f13 = 0.2617994 * f5; const f14 = Math.cos((m.age + pt) * 0.6 + Math.PI);
    const fy = -12 * age * f5, fz = 4 * age * f5;
    P.left_front_leg = { dy: fy, dz: fz, rx: (-Math.PI / 3 + f14) * f5 + f10 * f6 }; P.right_front_leg = { dy: fy, dz: fz, rx: (-Math.PI / 3 - f14) * f5 - f10 * f6 };
    P.left_hind_leg = { rx: f13 - f9 * 0.5 * f2 * f6 }; P.right_hind_leg = { rx: f13 + f9 * 0.5 * f2 * f6 };
    P.tail = { rx: f2 * 0.75, dy: f2 * age, dz: f2 * 2 * age, ry: m.tailCounter ? Math.cos((m.age + pt) * 0.7) : 0 };
    // reins only while ridden (EquineSaddleModel ridingParts)
    if (!m.passenger) { P.left_rein = { hidden: true }; P.right_rein = { hidden: true }; P.reins = { hidden: true }; }
    if (m.mobType === 'donkey' || m.mobType === 'llama') { if (!m.chest) { P.left_chest = { hidden: true }; P.right_chest = { hidden: true }; } }
    return P;
  },
};
const EQUINE_COMMON = {
  passive: true, xp: [1, 3], drops: () => [['leather', 0, 2]],
  canMate(a, b) { return a.tame && b.tame && !a.passenger && !b.passenger; },
  canLove(m) { return m.tame; },
  onHurt(m, amount, attacker, kind) {
    if (m.mobType === 'camel' && m.sitting) Equine.standUp(m);
    if (attacker && m.mobType === 'llama' && !(attacker.isPlayer && Tame.isOwner(m, attacker))) m.target = attacker;
    if (attacker && Math.random() < 0.3) Equine.rear(m);
    return true;
  },
  onDeath(m) { if (!m.game.world.rules.mob_drops) return; for (const s of m.items || []) if (s) m.game.spawnItem(m.dim, m.x, m.y + 0.5, m.z, s); if (m.chest) m.game.spawnItem(m.dim, m.x, m.y + 0.5, m.z, makeStack('chest', 1)); },
  brain: Equine.brain,
  tickExtra(m) { if (m.health > equineMaxHp(m)) m.health = equineMaxHp(m); if (m.passenger && m.passenger.isPlayer && m.game.world.tickCount % 2 === 0 && m.mobType !== 'camel' && Math.hypot(m.vx, m.vz) > 0.25 && m.onGround && m.age % 6 === 0) m.game.sound.play('entity.horse.gallop', [m.x, m.y, m.z], 0.15, 1, 'neutral'); },
};
MOB_TYPES.horse = Object.assign({}, EQUINE_COMMON, {
  hp: 15, speed: 0.225, w: 1.3965, h: 1.6, sounds: 'horse',
  init(m) { Equine.init(m); m.coat = HORSE_COATS[Math.floor(Math.random() * 7)]; m.marks = HORSE_MARKS[Math.floor(Math.random() * 5)]; },
  save(m) { return Object.assign(Equine.save(m), { co: m.coat, mk: m.marks }); },
  load(m, x) { Equine.load(m, x); if (HORSE_COATS.includes(x.co)) m.coat = x.co; if (HORSE_MARKS.includes(x.mk)) m.marks = x.mk; },
  inherit(baby, a, b) {
    const k = Math.floor(Math.random() * 9); baby.coat = k < 4 ? a.coat : k < 8 ? b.coat : HORSE_COATS[Math.floor(Math.random() * 7)];
    const j = Math.floor(Math.random() * 5); baby.marks = j < 2 ? a.marks : j < 4 ? b.marks : HORSE_MARKS[Math.floor(Math.random() * 5)];
    baby.maxHp = Math.round(offAttr(equineMaxHp(a), equineMaxHp(b), 15, 30)); baby.health = baby.maxHp; baby.hSpeed = offAttr(a.hSpeed, b.hSpeed, 0.1125, 0.3375); baby.jumpStr = offAttr(a.jumpStr, b.jumpStr, 0.4, 1.0);
  },
  pose: Equine.pose,
  renderScale() { return 1.1; },
  riderOffset(m) { return [0, 1.31875 - 0.6 + (m.standAnim || 0) * 0.3, 0]; }, // passengerAttachments(1.31875) minus the player's 0.6
  skin(m) { const c = mobTex('horse_' + (m.coat || 'brown')); return c ? { key: 'horse_' + m.coat, canvas: c } : null; },
  layers(m) {
    const L = []; const mk = m.marks && m.marks !== 'none' ? mobTex('horse_markings_' + m.marks) : null; if (mk) L.push({ key: 'horse_markings_' + m.marks, canvas: mk });
    const a = m.items[1]; const ad = a && ITEMS[a.id] && ITEMS[a.id].horseMat; if (ad && mobTex('horse_armor_' + ad)) { L.push({ key: 'horse_armor_' + ad, canvas: mobTex('horse_armor_' + ad), model: MODELS.horse_armor, color: ad === 'leather' ? tintRGBA(a.color || 0xA06540) : null }); if (ad === 'leather' && mobTex('horse_armor_leather_overlay')) L.push({ key: 'horse_armor_leather_overlay', canvas: mobTex('horse_armor_leather_overlay'), model: MODELS.horse_armor }); }
    if (Equine.saddled(m) && mobTex('horse_saddle')) L.push({ key: 'horse_saddle', canvas: mobTex('horse_saddle'), model: MODELS.horse_saddle });
    return L;
  },
});
MOB_TYPES.donkey = Object.assign({}, EQUINE_COMMON, {
  hp: 15, speed: 0.175, w: 1.3965, h: 1.5, sounds: 'donkey',
  init(m) { Equine.init(m); m.hSpeed = 0.175; m.jumpStr = 0.5; m.chest = false; },
  save: Equine.save, load(m, x) { Equine.load(m, x); m.hSpeed = 0.175; m.jumpStr = 0.5; },
  inherit(baby, a, b) { baby.maxHp = Math.round(offAttr(equineMaxHp(a), equineMaxHp(b), 15, 30)); baby.health = baby.maxHp; },
  pose: Equine.pose,
  renderScale() { return 0.87; },
  riderOffset(m) { return [0, 1.1125 - 0.6 + (m.standAnim || 0) * 0.3, 0]; },
  layers(m) { const s = mobTex('donkey_saddle'); return Equine.saddled(m) && s ? [{ key: 'donkey_saddle', canvas: s, model: MODELS.donkey_saddle }] : []; },
});
MOB_TYPES.llama = Object.assign({}, EQUINE_COMMON, {
  hp: 15, speed: 0.175, w: 0.9, h: 1.87, sounds: 'llama',
  init(m) { Equine.init(m); m.hSpeed = 0.175; m.jumpStr = 0.5; m.variant = LLAMA_VARIANTS[Math.floor(Math.random() * 4)]; m.strength = 1 + Math.floor(Math.random() * (Math.random() < 0.04 ? 5 : 3)); /* Llama.setRandomStrength */ m.chest = false; },
  groupInit(m, leader) { if (leader) m.variant = leader.variant; },
  save(m) { return Object.assign(Equine.save(m), { v: m.variant, st: m.strength }); },
  load(m, x) { Equine.load(m, x); m.variant = LLAMA_VARIANTS.includes(x.v) ? x.v : 'creamy'; m.strength = x.st || 3; m.hSpeed = 0.175; m.jumpStr = 0.5; },
  inherit(baby, a, b) { baby.variant = Math.random() < 0.5 ? a.variant : b.variant; baby.strength = Math.max(1, Math.min(5, Math.max(a.strength, b.strength) + (Math.random() < 0.03 ? 1 : 0))); baby.maxHp = Math.round(offAttr(equineMaxHp(a), equineMaxHp(b), 15, 30)); baby.health = baby.maxHp; },
  pose(m, sw, sw2, hp, ls, la) {
    const P = { head: { rx: hp, ry: -(m.headYawRel || 0) }, right_hind_leg: { rx: sw }, left_hind_leg: { rx: sw2 }, right_front_leg: { rx: sw2 }, left_front_leg: { rx: sw } };
    if (!m.chest) { P.left_chest = { hidden: true }; P.right_chest = { hidden: true }; }
    return P;
  },
  riderOffset(m) { return [0, 1.37 - 0.6, 0.3]; },
  skin(m) { const k = 'llama_' + (m.variant || 'creamy'); const c = mobTex(k); return c ? { key: k, canvas: c } : null; },
  layers(m) { const c = m.items[1]; const col = c && /_carpet$/.test(c.id) ? c.id.replace(/_carpet$/, '') : null; const t = col ? mobTex('llama_decor_' + col) : null; return t ? [{ key: 'llama_decor_' + col, canvas: t, model: MODELS.llama_decor }] : []; },
});
MOB_TYPES.camel = Object.assign({}, EQUINE_COMMON, {
  hp: 32, speed: 0.09, w: 1.7, h: 2.375, sounds: 'camel',
  init(m) { Equine.init(m); m.maxHp = 32; m.health = 32; m.hSpeed = 0.09; m.jumpStr = 0.42; m.tame = true; m.sitting = false; m.stepHeight = 1.5; m.dashCd = 0; },
  canMate(a, b) { return !a.passenger && !b.passenger; }, canLove() { return true; },
  save(m) { return Object.assign(Equine.save(m), { si: m.sitting ? 1 : undefined }); },
  load(m, x) { Equine.load(m, x); m.tame = true; m.maxHp = 32; m.hSpeed = 0.09; m.jumpStr = 0.42; m.sitting = !!x.si; m.sitTime = 600; },
  riderOffset(m) { return [0, m.sitting ? 0.15 : 1.35, 0.1]; },
  pose(m, sw, sw2, hp, ls, la, partial) {
    // CamelAnimation approximated: walk cycle, sitting with folded legs, dash with legs stretched, idle tail and ears
    const t = (m.age || 0) + (partial || 0); m.poseT = (m.poseT || 0) + 0;
    const P = { head: { rx: clamp(hp, -0.4, 0.5), ry: clamp(-(m.headYawRel || 0), -0.52, 0.52) }, tail: { rz: Math.sin(t * 0.05) * 0.15 }, left_ear: { rz: Math.sin(t * 0.11) * 0.1 }, right_ear: { rz: -Math.sin(t * 0.11) * 0.1 } };
    const swing = Math.cos(ls * 0.6662) * 0.9 * la, swing2 = Math.cos(ls * 0.6662 + Math.PI) * 0.9 * la;
    P.left_front_leg = { rx: swing2 }; P.right_hind_leg = { rx: swing2 }; P.right_front_leg = { rx: swing }; P.left_hind_leg = { rx: swing };
    if (m.dashing > 0) { P.left_front_leg.rx = P.right_front_leg.rx = -0.9; P.left_hind_leg.rx = P.right_hind_leg.rx = 0.9; P.head.rx -= 0.3; }
    if (m.sitting) {
      P.body = { dy: 19.5 }; P.head.rx = 0.2;
      P.left_front_leg = { dy: 19, dz: 1, rx: HALF_PI }; P.right_front_leg = { dy: 19, dz: 1, rx: HALF_PI };
      P.left_hind_leg = { dy: 19, dz: -1, rx: -HALF_PI }; P.right_hind_leg = { dy: 19, dz: -1, rx: -HALF_PI };
    }
    if (!m.passenger) P.reins = { hidden: true };
    return P;
  },
  layers(m) { const s = mobTex('camel_saddle'); return Equine.saddled(m) && s ? [{ key: 'camel_saddle', canvas: s, model: MODELS.camel_saddle }] : []; },
});
Object.assign(MOB_SOUNDS, {
  horse: { ambient: 'entity.horse.ambient', hurt: 'entity.horse.hurt', death: 'entity.horse.death', step: 'entity.horse.step' },
  donkey: { ambient: 'entity.donkey.ambient', hurt: 'entity.donkey.hurt', death: 'entity.donkey.death', step: 'entity.horse.step' },
  llama: { ambient: 'entity.llama.ambient', hurt: 'entity.llama.hurt', death: 'entity.llama.death', step: 'entity.llama.step' },
  camel: { ambient: 'entity.camel.ambient', hurt: 'entity.camel.hurt', death: 'entity.camel.death', step: 'entity.camel.step' },
});
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const k of ['angry', 'armor', 'breathe', 'eat', 'gallop', 'jump', 'land', 'saddle', 'step_wood']) s.add('entity.horse.' + k);
    for (const k of ['angry', 'chest', 'eat', 'jump']) s.add('entity.donkey.' + k);
    for (const k of ['angry', 'chest', 'eat', 'spit', 'swag']) s.add('entity.llama.' + k);
    for (const k of ['dash', 'dash_ready', 'eat', 'saddle', 'sit', 'stand', 'step_sand']) s.add('entity.camel.' + k);
    return s;
  };
})();

// ---------- llama spit ----------
class LlamaSpit extends Entity {
  constructor(game, dim, x, y, z, owner) { super(game, dim, x, y, z); this.type = 'llama_spit'; this.owner = owner; this.w = this.h = 0.25; this.stepHeight = 0; }
  static shoot(m, t) {
    const g = m.game; const y = m.y + m.h * 0.85 - 0.1; const s = new LlamaSpit(g, m.dim, m.x - Math.sin(m.bodyYaw) * 0.3, y, m.z - Math.cos(m.bodyYaw) * 0.3, m);
    const dx = t.x - s.x, dy = t.y + t.h * 0.33 - s.y, dz = t.z - s.z; const hd = Math.hypot(dx, dz) * 0.2;
    Thrown.prototype.shoot.call(s, dx, dy + hd, dz, 1.5, 10); g.addEntity(s);
    g.sound.play('entity.llama.spit', [m.x, m.y, m.z], 1, 1 + (Math.random() - Math.random()) * 0.2, 'neutral');
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 200) { this.removed = true; return; }
    const dim = this.dimObj; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
    for (let i = 0; i < n; i++) {
      this.x += this.vx / n; this.y += this.vy / n; this.z += this.vz / n;
      if (B_SOLID[dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)) & ID_MASK]) { this.removed = true; return; }
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 1.5)) {
        if (e === this.owner) continue; const bb = e.aabb();
        if (this.x > bb[0] - 0.1 && this.x < bb[3] + 0.1 && this.y > bb[1] - 0.1 && this.y < bb[4] + 0.1 && this.z > bb[2] - 0.1 && this.z < bb[5] + 0.1) { if (e.isPlayer) e.hurt(1, 'mob', false, this.owner); else e.hurt(1, this.owner, 'mob'); this.removed = true; return; }
      }
    }
    this.vx *= 0.99; this.vy *= 0.99; this.vz *= 0.99; this.vy -= 0.06;
    if (this.inWater) this.removed = true;
  }
}
(function () {
  // spit is drawn with LlamaSpitModel
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const r = re.apply(this, arguments);
    const R = this.renderer; const cam = fr.cam;
    for (const e of this.entities) {
      if (e.type !== 'llama_spit' || e.removed || e.dim !== this.player.dim) continue;
      const [x, y, z] = this.entityInterp(e, partial); const L = this.dim.getLight(Math.floor(x), Math.floor(y), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      const tex = R.entityTexture('llama_spit' + (Assets.entityVersion || 0), entitySkin('llama_spit'));
      const m = M4.create(); M4.ry(m, Math.atan2(-e.vx, -e.vz));
      R.drawModel(buildModelGeometry(MODELS.llama_spit, {}), tex, m, [x - cam.x, y - cam.y + 0.1, z - cam.z], light, fr, [1, 1, 1, 1], 0);
    }
    return r;
  };
  const nr = netRebuild;
  netRebuild = function (game, cls, f) { if (cls !== 'LlamaSpit') return nr(game, cls, f); const e = Object.create(LlamaSpit.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; return e; };
})();

// ---------- interactions: feeding, mounting, saddles, armour, chests, carpets, the inventory ----------
(function () {
  const isEq = (e) => e && e.isMob && ['horse', 'donkey', 'llama', 'camel'].includes(e.mobType);
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (!isEq(e) || e.dead) return ie.call(this, e, stack);
    const p = this.player; const id = stack ? stack.id : null; const T = e.T; const snd = (k) => this.sound.play(k, [e.x, e.y + 1, e.z], 1, 1, 'neutral');
    if (p.vehicle === e) return false;
    // AbstractHorse.handleEating
    const F = EQUINE_FOOD[e.mobType] && id ? EQUINE_FOOD[e.mobType][id] : null;
    if (F && (!p.sneaking || !e.tame)) {
      const [heal, grow, temper, love] = F; let used = false;
      if (e.health < equineMaxHp(e) && heal > 0) { e.health = Math.min(equineMaxHp(e), e.health + heal); used = true; }
      if (e.growAge < 0 && grow > 0) { e.growAge = Math.min(0, e.growAge + grow * 20); used = true; this.particles.colored(e.dim, e.x, e.y + e.h, e.z, 0x60e060, 4, e.w, 0.05, 15); }
      if (temper > 0 && !e.tame && e.mobType !== 'camel' && e.temper < (e.mobType === 'llama' ? 30 : 100)) { e.temper = Math.min(e.mobType === 'llama' ? 30 : 100, e.temper + temper); used = true; }
      if (love && e.tame && e.growAge >= 0 && e.love <= 0 && e.breedCooldown <= 0 && !e.passenger) { e.love = 600; hearts(e, 3); used = true; }
      if (used) { this.consumeHeld(1); snd(e.mobType === 'camel' ? 'entity.camel.eat' : e.mobType === 'llama' ? 'entity.llama.eat' : e.mobType === 'donkey' ? 'entity.donkey.eat' : 'entity.horse.eat'); e.eatTicks = e.mobType === 'camel' ? 0 : 20; return true; }
    }
    if (e.growAge < 0) return false;
    // equipment by right-click (tamed adults)
    if (e.tame && id === 'saddle' && e.mobType !== 'llama' && !Equine.saddled(e)) { e.items[0] = makeStack('saddle', 1); this.consumeHeld(1); snd(e.mobType === 'camel' ? 'entity.camel.saddle' : 'entity.horse.saddle'); return true; }
    if (e.tame && e.mobType === 'horse' && id && ITEMS[id].horseArmor && !e.items[1]) { e.items[1] = Object.assign({}, stack, { count: 1 }); this.consumeHeld(1); snd('entity.horse.armor'); return true; }
    if (e.tame && e.mobType === 'llama' && id && /_carpet$/.test(id) && COLORS.includes(id.replace(/_carpet$/, '')) && !e.items[1]) { e.items[1] = makeStack(id, 1); this.consumeHeld(1); snd('entity.llama.swag'); return true; }
    if (e.tame && (e.mobType === 'donkey' || e.mobType === 'llama') && id === 'chest' && !e.chest) { e.chest = true; this.consumeHeld(1); snd(e.mobType === 'llama' ? 'entity.llama.chest' : 'entity.donkey.chest'); return true; }
    if (p.sneaking && e.tame && e.mobType !== 'camel') { Equine.openInventory(this, e); return true; }
    if (p.sneaking && e.mobType === 'camel' && Equine.saddled(e)) { Equine.openInventory(this, e); return true; }
    if (e.passenger) return false;
    if (e.mobType === 'camel' && !Equine.saddled(e)) return false; // camels need a saddle to be ridden
    // mount (untamed horses buck; a tamed horse with no saddle can be sat on but not steered)
    if (p.mount(e)) { e.wander = null; if (!e.tame) e.temper = e.temper || 0; return true; }
    return false;
  };
  // mobs are vehicles for the player's mount/dismount and rider positioning
  const pm = Player.prototype.mount;
  Player.prototype.mount = function (v) { const r = pm.call(this, v); if (r && v.isMob) { v.positionRider(); this.yaw = v.bodyYaw; } return r; };
})();
// horse armour reduces damage (the armour attribute of the equipped body armour)
(function () {
  const h = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) {
    const a = this.items && this.mobType === 'horse' && this.items[1] && ITEMS[this.items[1].id] ? ITEMS[this.items[1].id].horseArmor || 0 : 0;
    if (a && kind !== 'magic' && kind !== 'fall' && kind !== 'drown' && kind !== 'void') amount *= 1 - Math.min(20, Math.max(a / 5, a - 4 * amount / 8)) / 25;
    // the rider shares a fall (AbstractHorse.causeFallDamage: (distance * 0.5 - 3) for both)
    return h.call(this, amount, attacker, kind);
  };
  const ol = Mob.prototype.onLand;
  Mob.prototype.onLand = function (dist) {
    if (this.items && ['horse', 'donkey', 'llama', 'camel'].includes(this.mobType)) {
      const d = Math.ceil(dist * 0.5 - 3); if (d > 0) { this.hurt(d, null, 'fall'); const r = this.passenger; if (r && r.isPlayer && r.survivalLike) r.hurt(d, 'fall', false); this.game.sound.play('entity.horse.land', [this.x, this.y, this.z], 0.4, 1, 'neutral'); }
      return;
    }
    return ol.call(this, dist);
  };
})();

// ---------- riding input: the jump bar (LocalPlayer.aiStep with a PlayerRideableJumping vehicle) ----------
(function () {
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const p = this.player; const v = p && p.vehicle;
    if (v && v.isMob && v.items && (v.mobType !== 'llama') && Equine.saddled(v) && v.tame !== false) {
      const j = !!p.input.jump; const J = this.rideJump || (this.rideJump = { was: false, ticks: 0, scale: 0 });
      if (J.ticks < 0) { J.ticks++; if (J.ticks === 0) J.scale = 0; }
      if (J.was && !j) { const power = Math.floor(J.scale * 100); if (power > 0) v.pendingJump = power >= 90 ? 1 : 0.4 + 0.4 * power / 90; J.ticks = -10; }
      else if (!J.was && j) { J.ticks = 0; J.scale = 0; }
      else if (J.was && j && J.ticks >= 0) { J.ticks++; J.scale = J.ticks < 10 ? J.ticks * 0.1 : 0.8 + 2 / (J.ticks - 9) * 0.1; }
      if (v.mobType === 'camel' && v.dashCd > 0) { J.scale = 0; }
      J.was = j; p.input.jump = false; // the jump key drives the mount, not the rider
    } else if (this.rideJump) { this.rideJump.was = false; this.rideJump.scale = 0; }
    return gt.apply(this, arguments);
  };
  // HUD: jump bar in place of the experience bar, the mount's hearts in place of the food bar
  const dr = HUDX.draw;
  HUDX.draw = function (g, fr, partial) {
    const v = g.player && g.player.vehicle;
    if (!v || !v.isMob || !v.items || g.hideHud) return dr.call(this, g, fr, partial);
    const p = g.player; const xpBar = !!(v.mobType !== 'llama' && Equine.saddled(v));
    this.hideFood = true; // the mount's hearts take the food row (Gui.renderPlayerHealth with a living vehicle)
    let r; try { r = dr.call(this, g, fr, partial); } finally { this.hideFood = false; }
    if (!p.survivalLike) return r;
    const c = g.hctx; const k = GUI.vs; const W = g.hud.width, H = g.hud.height; const GW = Math.ceil(W / k), GH = Math.ceil(H / k); const cx = Math.floor(GW / 2);
    c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = false;
    if (UI.screen && UI.screen !== 'chat') return r;
    // vehicle hearts (Gui.renderVehicleHealth): up to 10 per row, right side
    const max = Math.min(30, Math.ceil(equineMaxHp(v) / 2)); const hp = Math.ceil(v.health);
    for (let i = 0; i < max; i++) {
      const row = Math.floor(i / 10), col = i % 10; const x = cx + 91 - col * 8 - 9, y = GH - 39 - row * 10;
      const cont = Assets.gui.s_vh_cont, full = Assets.gui.s_vh_full, half = Assets.gui.s_vh_half;
      if (cont) c.drawImage(cont, x, y, 9, 9); else { c.fillStyle = '#300'; c.fillRect(x, y, 9, 9); }
      if (i * 2 + 1 < hp) { if (full) c.drawImage(full, x, y, 9, 9); else { c.fillStyle = '#e8d0a0'; c.fillRect(x + 1, y + 1, 7, 7); } }
      else if (i * 2 + 1 === hp) { if (half) c.drawImage(half, x, y, 9, 9); else { c.fillStyle = '#e8d0a0'; c.fillRect(x + 1, y + 1, 4, 7); } }
    }
    if (xpBar) { // Gui.renderJumpMeter
      const J = g.rideJump || { scale: 0 }; const x = cx - 91, y = GH - 32 + 3;
      const bg = Assets.gui.s_jump_bg, pr = Assets.gui.s_jump_pr, cd = Assets.gui.s_jump_cd;
      c.clearRect(x, y, 182, 5);
      if (v.mobType === 'camel' && v.dashCd > 0) { if (cd) c.drawImage(cd, x, y, 182, 5); else { c.fillStyle = '#555'; c.fillRect(x, y, 182, 5); } }
      else { if (bg) c.drawImage(bg, x, y, 182, 5); else { c.fillStyle = '#333'; c.fillRect(x, y, 182, 5); } const w = Math.floor(J.scale * 183); if (w > 0) { if (pr) c.drawImage(pr, 0, 0, pr.width * w / 182, pr.height, x, y, w, 5); else { c.fillStyle = '#c8a040'; c.fillRect(x, y, w, 5); } } }
    }
    return r;
  };
})();

// ---------- the horse inventory screen (HorseInventoryScreen / HorseInventoryMenu) ----------
CONTAINER_SCREENS.push('horse');
Equine.openInventory = function (g, m) {
  const be = { items: m.items, x: Math.floor(m.x), y: Math.floor(m.y), z: Math.floor(m.z), mob: m };
  UI.open('horse', { be, m });
};
(function () {
  const VG = VGUI.bg;
  VGUI.bg = function (kind, rows) {
    if (kind !== 'horse') return VG.call(this, kind, rows);
    const img = Assets.gui.c_horse; if (!img) return null; if (this.urls.horse) return { url: this.urls.horse, h: 166 };
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 176 * k; c.height = 166 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 176 * k, 166 * k, 0, 0, 176 * k, 166 * k);
    this.urls.horse = c.toDataURL(); return { url: this.urls.horse, h: 166 };
  };
  const nameOf = (m) => m.customName || Tr('entity.minecraft.' + m.mobType) !== 'entity.minecraft.' + m.mobType && Tr('entity.minecraft.' + m.mobType) || titleCase(m.mobType);
  UI.scr_horse = function (d) {
    const m = d.m; this.slotEls = []; const n = Equine.chestSlots(m);
    const slotOk = { 0: m.mobType !== 'llama', 1: m.mobType === 'horse' || m.mobType === 'llama' };
    if (VGUI.enabled('horse')) {
      const slots = [];
      if (slotOk[0]) slots.push({ ref: { c: 'be', i: 0 }, x: 8, y: 18, empty: 's_slot_saddle' });
      if (slotOk[1]) slots.push({ ref: { c: 'be', i: 1 }, x: 8, y: 36, empty: m.mobType === 'llama' ? 's_slot_llama_armor' : 's_slot_horse_armor' });
      const cols = 5, rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) slots.push({ ref: { c: 'be', i: 2 + i }, x: 80 + (i % cols) * 18, y: 18 + Math.floor(i / cols) * 18 });
      const doll = el('canvas', { class: 'vhdoll', width: 104, height: 104 }); this.horseDoll = doll;
      const win = this.vanillaWindow('horse', { slots, title: nameOf(m), extras: [{ el: doll, x: 26, y: 18, w: 52, h: 52 }] });
      // HorseInventoryScreen.renderBg: the slot frames for saddle and body armour and the chest grid, under the slots
      const px = (v) => `calc(${v}px * var(--gs))`;
      const under = (key, x, y, w, h, bw, bh) => { const u = VGUI.sprite(key); if (!u) return; const d = el('div', { class: 'vhunder' }); Object.assign(d.style, { position: 'absolute', left: px(x), top: px(y), width: px(w), height: px(h), backgroundImage: `url(${u})`, backgroundSize: `${px(bw || w)} ${px(bh || h)}`, backgroundRepeat: 'no-repeat', imageRendering: 'pixelated', pointerEvents: 'none' }); win.prepend(d); };
      if (n > 0) under('s_horse_chest', 79, 17, cols * 18, rows * 18, 90, 54);
      if (slotOk[0]) under('s_slot', 7, 17, 18, 18); if (slotOk[1]) under('s_slot', 7, 35, 18, 18);
    } else {
      const top = el('div', { class: 'crow' }, el('div', { class: 'fcol' }, slotOk[0] ? this.slotEl({ c: 'be', i: 0 }) : '', slotOk[1] ? this.slotEl({ c: 'be', i: 1 }) : ''), n ? el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(5,var(--slot))' }, [...Array(n).keys()].map(i => this.slotEl({ c: 'be', i: 2 + i }))) : '');
      this.containerWindow(nameOf(m), top);
    }
    HorseDoll.draw(this, m);
  };
  const acc = UI.accepts;
  UI.accepts = function (ref, s) {
    if (this.screen === 'horse' && ref.c === 'be' && s) {
      const m = this.data.m;
      if (ref.i === 0) return s.id === 'saddle' && m.mobType !== 'llama';
      if (ref.i === 1) return m.mobType === 'horse' ? !!ITEMS[s.id].horseArmor : m.mobType === 'llama' ? /_carpet$/.test(s.id) : false;
      return ref.i - 2 < Equine.chestSlots(m);
    }
    return acc.call(this, ref, s);
  };
  const mf = UI.maxFor;
  UI.maxFor = function (ref, s) { if (this.screen === 'horse' && ref.c === 'be' && ref.i < 2) return 1; return mf.call(this, ref, s); };
  const qm = UI.quickMove;
  UI.quickMove = function (ref) {
    if (this.screen !== 'horse') return qm.call(this, ref);
    const p = this.game().player; const s = this.get(ref); if (!s) return;
    if (ref.c === 'inv') {
      const m = this.data.m; const targets = [0, 1].map(i => ({ c: 'be', i })).filter(r => this.accepts(r, s) && !this.get(r));
      if (targets.length) { const r = targets[0]; this.set(r, Object.assign({}, s, { count: 1 })); s.count--; if (s.count <= 0) this.set(ref, null); this.refresh(); return; }
      for (let i = 0; i < Equine.chestSlots(m) && s.count > 0; i++) { const r = { c: 'be', i: 2 + i }; const t = this.get(r); const mx = itemMaxStack(s.id); if (t && sameItem(t, s) && t.count < mx) { const k = Math.min(mx - t.count, s.count); t.count += k; s.count -= k; } }
      for (let i = 0; i < Equine.chestSlots(m) && s.count > 0; i++) { const r = { c: 'be', i: 2 + i }; if (!this.get(r)) { this.set(r, Object.assign({}, s)); s.count = 0; } }
      if (s.count <= 0) this.set(ref, null); this.refresh(); return;
    }
    const left = p.give(Object.assign({}, s)); if (left > 0) s.count = left; else this.set(ref, null); this.refresh();
  };
  const st = UI.set;
  UI.set = function (ref, s) {
    const r = st.call(this, ref, s);
    if (this.screen === 'horse' && ref.c === 'be') { const m = this.data.m; if (ref.i === 0 && s && s.id === 'saddle') Game.instance.sound.play(m.mobType === 'camel' ? 'entity.camel.saddle' : 'entity.horse.saddle', [m.x, m.y, m.z], 0.5, 1, 'neutral'); if (ref.i === 1 && s && ITEMS[s.id].horseArmor) Game.instance.sound.play('entity.horse.armor', [m.x, m.y, m.z], 0.5, 1, 'neutral'); }
    return r;
  };
  // a mount that goes away closes its screen; E while riding opens it (vanilla: the inventory key opens the mount's)
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); if (UI.screen === 'horse' && UI.data && UI.data.m && (UI.data.m.dead || UI.data.m.removed || UI.data.m.distTo(this.player) > 8)) UI.close(); else if (UI.screen === 'horse') HorseDoll.draw(UI, UI.data.m); return r; };
  const op = UI.open;
  UI.open = function (name, data) {
    const g = Game.instance; const v = g && g.player && g.player.vehicle;
    if (name === 'inventory' && v && v.isMob && v.items && (v.tame || v.mobType === 'camel') && (v.mobType !== 'camel' || Equine.saddled(v))) return Equine.openInventory(g, v);
    return op.call(this, name, data);
  };
})();
// the mount drawn in the screen (renderEntityInInventoryFollowsMouse: 52x52 box, scale 17, turns toward the mouse)
const HorseDoll = {
  fb: null, w: 0, h: 0,
  draw(ui, m) {
    const cv = ui.horseDoll; if (!cv || !cv.isConnected || !m) return;
    const g = Game.instance; const r = g && g.renderer; if (!r) return;
    try { this.render(r, cv, m, ui); } catch (e) { console.warn('horse doll', e); }
  },
  render(r, cv, m, ui) {
    const gl = r.gl; const gs = UI.slotScale(); const BW = 52, BH = 52, SC = 17; const W = Math.round(BW * gs), H = Math.round(BH * gs);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (!this.fb || this.w !== W || this.h !== H) {
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tex); gl.deleteRenderbuffer(this.depth); }
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      this.w = W; this.h = H;
    }
    const rc = cv.getBoundingClientRect(); const mx = ((ui.mx || 0) - rc.left) / gs, my = ((ui.my || 0) - rc.top) / gs;
    const fx = Math.atan((BW / 2 - mx) / 40), fy = Math.atan((BH / 2 - my) / 40); const D = Math.PI / 180;
    const T = m.T; const save = { hy: m.headYawRel, hp: m.headPitch, la: m.limbAmount };
    m.headYawRel = clamp(fx * 20 * D, -0.6, 0.6); m.headPitch = -fy * 20 * D; m.limbAmount = 0;
    const pose = m.pose(0); m.headYawRel = save.hy; m.headPitch = save.hp; m.limbAmount = save.la;
    const sk = T.skin ? T.skin(m) : null; const tex = sk ? r.entityTexture(sk.key + '|' + (Assets.entityVersion || 0), sk.canvas) : r.entityTexture(m.mobType + (Assets.entityVersion || 0), entitySkin(m.mobType));
    const saveP = r.proj.slice(), saveV = r.view.slice();
    M4.ortho(r.proj, -BW / 2, BW / 2, -BH / 2, BH / 2, -200, 200); M4.identity(r.view);
    const sc = SC * (T.renderScale ? T.renderScale(m) : 1) * (m.growAge < 0 ? 0.5 : 1);
    const mm = M4.create(); M4.rx(mm, fy * 20 * D); M4.ry(mm, Math.PI + fx * 20 * D + Math.PI / 6); M4.s(mm, sc, sc, sc); M4.t(mm, 0, -(m.h / 2 / (T.renderScale ? T.renderScale(m) : 1)), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const dfr = { skyDarken: 0, fogColor: [0, 0, 0], fogStart: 1e4, fogEnd: 2e4, gamma: 0.5, ambient: 0 };
    r.drawModel(buildModelGeometry(MODELS[m.mobType], pose), tex, mm, [0, 0, 0], [1, 1], dfr, [1, 1, 1, 1], 0);
    for (const l of (T.layers ? T.layers(m) : [])) if (l && l.canvas) r.drawModel(buildModelGeometry(l.model || MODELS[m.mobType], pose), r.entityTexture(l.key + '|' + (Assets.entityVersion || 0), l.canvas), mm, [0, 0, 0], [1, 1], dfr, l.color || [1, 1, 1, 1], 0);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, r.canvas.width, r.canvas.height); r.proj.set(saveP); r.view.set(saveV);
    const x = cv.getContext('2d'); const id = x.createImageData(W, H);
    for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    x.putImageData(id, 0, 0);
  },
};
