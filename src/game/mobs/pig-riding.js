// ===== Saddled pigs and the carrot on a stick =====
// A saddle on a pig, then ride it (right-click; not while holding its food); holding a carrot on a stick steers it
// (Pig.getRiddenSpeed: 0.25 x 0.225), and using the stick boosts it for 140-980 ticks for 7 durability; a worn-out stick
// turns into a fishing rod. Pigs and striders drop their saddle when they die; shears take it off (1.21.6).
(function () {
  const rnd = FeatureKit.rnd;
  const hurtStack = FeatureKit.hurtHandStack;
  const add = FeatureKit.item;
  add('carrot_on_a_stick', 'Carrot on a Stick', { maxStack: 1, durability: 25 }, ['stick', '#8a6a3a', '#ff8a20', '#5a4020', '#7a5a30']);
  shaped('carrot_on_a_stick', 1, ['R ', ' C'], { R: 'fishing_rod', C: 'carrot' });
  shaped('carrot_on_a_stick', 1, ['R ', ' C'], { R: 'fishing_rod', C: 'carrot' });
  Object.assign(MOB_TEX, { pig_saddle: ['entity/equipment/pig_saddle/saddle.png', 'entity/pig/pig_saddle.png'] });
  FeatureKit.sounds(['entity.pig.saddle', 'item.saddle.unequip']);
  MODELS.pig_saddle = JMInflate(MODELS.pig, 0.5);
  const PIG = MOB_TYPES.pig;
  { const ps = PIG.save, pl = PIG.load; PIG.save = function (m) { const o = Object.assign({}, ps ? ps.call(this, m) : {}); if (m.saddled) o.sa = 1; return o; }; PIG.load = function (m, x) { if (pl) pl.call(this, m, x); m.saddled = !!(x && x.sa); }; }
  PIG.riderOffset = (m) => [0, m.h - 0.18, 0];
  { const pls = PIG.layers; PIG.layers = function (m) { const L0 = pls ? pls.call(this, m) : []; const s = m.saddled && mobTex('pig_saddle'); return s ? L0.concat([{ key: 'pig_saddle', canvas: s, model: MODELS.pig_saddle }]) : L0; }; }
  for (const T of [PIG, MOB_TYPES.strider].filter(Boolean)) { const od = T.onDeath; T.onDeath = function (m) { if (od) od.apply(this, arguments); if (m.saddled && m.game.world.rules.mob_drops) { m.game.spawnItem(m.dim, m.x, m.y + 0.5, m.z, makeStack('saddle', 1)); m.saddled = false; } }; }
  const holding = (r, id) => { const st = r.heldStack ? r.heldStack() : null; return (st && st.id === id) || (r.offhand && r.offhand.id === id); };
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () {
    const r = ai.apply(this, arguments);
    if (this.mobType === 'pig') {
      const rd = this.passenger;
      if (rd && rd.isPlayer && this.saddled && holding(rd, 'carrot_on_a_stick')) {
        // Pig.getRiddenSpeed: 0.25 * 0.225 * the boost factor, steered by the rider's look
        this.wander = null; this.target = null; this.panic = 0;
        this.yaw = this.bodyYaw = rd.yaw; this.headYawRel = 0;
        const tot = this.boostTotal || 1; const sp = 0.25 * 0.225 * 2.2 * (this.boost > 0 ? 1 + 1.15 * Math.sin((tot - this.boost) / tot * Math.PI) : 1);
        this.vx = -Math.sin(this.yaw) * sp; this.vz = -Math.cos(this.yaw) * sp; this.moveSpeed = 0;
        if (this.hCollide && this.onGround) this.wantJump = true;
      }
      if (this.boost > 0) this.boost--;
    }
    return r;
  };
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    const p = this.player;
    if (e && e.isMob && !e.dead && (e.mobType === 'pig' || e.mobType === 'strider')) {
      // shears take a saddle off (1.21.6)
      if (stack && stack.id === 'shears' && e.saddled && !e.passenger && !p.sneaking) { e.saddled = false; this.spawnItem(e.dim, e.x, e.y + 0.5, e.z, makeStack('saddle', 1)); this.sound.play('item.saddle.unequip', [e.x, e.y + 0.5, e.z], 1, 1, 'neutral'); this.damageHeld(1); return true; }
      if (e.mobType === 'pig') {
        if (stack && stack.id === 'saddle' && !e.saddled && e.growAge >= 0) { e.saddled = true; e.persistent = true; this.consumeHeld(1); this.sound.play('entity.pig.saddle', [e.x, e.y + 0.5, e.z], 0.5, 1, 'neutral'); return true; }
        const food = stack && BREED_FOOD.pig && BREED_FOOD.pig.concat(['beetroot']).includes(stack.id);
        if (!food && e.saddled && !e.passenger && !p.sneaking && e.growAge >= 0 && !p.vehicle) { if (p.mount(e)) { e.wander = null; return true; } }
      }
    }
    return ie.apply(this, arguments);
  };
  const ui3 = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const p = this.player; const v = p && p.vehicle;
    if (stack && stack.id === 'carrot_on_a_stick') {
      if (v && v.isMob && v.mobType === 'pig' && v.saddled) {
        if (v.boost > 0) return false;
        v.boost = v.boostTotal = 140 + rnd(841); hurtStack(this, hand, 7, 'fishing_rod'); this.swingHand(); return true;
      }
      return false;
    }
    return ui3.apply(this, arguments);
  };
})();
