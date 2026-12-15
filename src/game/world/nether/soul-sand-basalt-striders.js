// ===== Soul sand valleys, basalt deltas, soul fire and striders =====
// Soul fire (SoulFireBlock: only on soul sand or soul soil, light 10, does not spread; flint and steel or fire on a soul
// block makes it), the two biomes' spawn lists (soul sand valley: skeleton 20, ghast 50, enderman 1; basalt deltas:
// ghast 40, magma cube 100) and striders (StriderModel; walk on lava, shiver and turn purple out of it, hurt by water;
// tempted and bred with warped fungus; saddle them and steer with a warped fungus on a stick, whose use gives a boost of
// 140-980 ticks; 2-5 string). Striders spawn on the lava sea in every Nether biome but basalt deltas.
(function () {
  // ---- sounds ----
  for (const k of ['soul_soil', 'bone_block', 'decorated_pot']) if (!SOUND_TYPES[k]) { const t = SOUND_TYPES[k] = { vol: 1, pitch: 1 }; for (const a of ['break', 'step', 'place', 'hit', 'fall']) t[a] = 'block.' + k + '.' + a; }
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['ambient', 'happy', 'retreat', 'hurt', 'death', 'step', 'step_lava', 'eat', 'saddle']) s.add('entity.strider.' + k); for (const k of ['break', 'shatter', 'insert', 'insert_fail', 'hit', 'place', 'step']) s.add('block.decorated_pot.' + k); s.add('item.flintandsteel.use'); return s; };

  // ---- soul fire ----
  const isSoul = (v) => { const id = v & ID_MASK; return id === BID.soul_sand || id === BID.soul_soil; };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments);
    if ((v & ID_MASK) === BID.fire && isSoul(dim.getBlock(x, y - 1, z))) dim.setBlock(x, y, z, BID.soul_fire);
    return r;
  };
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) { if (def.soulFire) return isSoul(dim.getBlock(x, y - 1, z)); return sup.call(this, dim, x, y, z, v, def); };

  // ---- spawning in the two biomes ----
  const SOUL = [['skeleton', 20], ['ghast', 50], ['enderman', 1]], DELTAS = [['ghast', 40], ['magma_cube', 100]];
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) {
    if (dim.id === 1 && !(game.worldGen && typeof Fortress !== 'undefined' && Fortress.pieceAt(game.worldGen, x, y, z))) {
      const b = dim.biomeAt(x, z);
      if (b === BIO.soul_sand_valley) return pickW(SOUL)[0];
      if (b === BIO.basalt_deltas) return pickW(DELTAS)[0];
    }
    return pm(game, dim, x, y, z, dark);
  };

  // ---- the strider ----
  MODELS.strider = JM([64, 128], {
    right_leg: [[-4, 8, 0], [[0, 32, -2, 0, -2, 4, 16, 4]]],
    left_leg: [[4, 8, 0], [[0, 55, -2, 0, -2, 4, 16, 4]]],
    body: [[0, 1, 0], [[0, 0, -8, -6, -8, 16, 14, 16]]],
    right_bottom_bristle: [[-8, 4, -8], [[16, 65, -12, 0, 0, 12, 0, 16, 0, true]], [0, 0, 1.2217305], 'body'],
    right_middle_bristle: [[-8, -1, -8], [[16, 49, -12, 0, 0, 12, 0, 16, 0, true]], [0, 0, 1.134464], 'body'],
    right_top_bristle: [[-8, -5, -8], [[16, 33, -12, 0, 0, 12, 0, 16, 0, true]], [0, 0, 0.87266463], 'body'],
    left_top_bristle: [[8, -6, -8], [[16, 33, 0, 0, 0, 12, 0, 16]], [0, 0, -0.87266463], 'body'],
    left_middle_bristle: [[8, -2, -8], [[16, 49, 0, 0, 0, 12, 0, 16]], [0, 0, -1.134464], 'body'],
    left_bottom_bristle: [[8, 3, -8], [[16, 65, 0, 0, 0, 12, 0, 16]], [0, 0, -1.2217305], 'body'],
  });
  ENTITY_TEX_PATHS.strider = ['entity/strider/strider.png'];
  MOB_TEX.strider_cold = ['entity/strider/strider_cold.png'];
  MOB_TEX.strider_saddle = ['entity/equipment/strider_saddle/saddle.png', 'entity/strider/strider_saddle.png'];
  SKIN_PAINTERS.strider = () => paintModelSkin('strider', (name) => name.includes('bristle') ? ['#e8c8a0', 1, 10] : name.includes('leg') ? ['#6a2830', 1, 14] : ['#9a3440', 1, 18]);
  const onLava = (m) => { const d = m.dimObj; const x = Math.floor(m.x), z = Math.floor(m.z); for (const y of [Math.floor(m.y - 0.2), Math.floor(m.y)]) if ((d.getBlock(x, y, z) & ID_MASK) === BID.lava) return true; return false; };
  // StriderModel.setupAnim
  const STRIDER_POSE = (m, sw, sw2, hp, ls, la, partial) => {
    const f = Math.min(la, 0.25); const age = (m.age || 0) + partial; const P = {};
    P.body = { rz: 0.1 * Math.sin(ls * 1.5) * 4 * f, dy: -2 * Math.sin(ls * 1.5 * 0.5) * 2 * f * 0 };
    P.right_leg = { rx: Math.sin(ls * 1.5 * 0.5) * 2 * f, rz: 0.17453292 * Math.cos(ls * 1.5 * 0.5) * f };
    P.left_leg = { rx: Math.sin(ls * 1.5 * 0.5 + Math.PI) * 2 * f, rz: 0.17453292 * Math.cos(ls * 1.5 * 0.5) * f };
    const b = (k, base, sgn) => { P[k] = { rz: sgn * (0.1 * Math.sin(age * 0.4 + ls * 1.5) + (base ? 0 : 0)) }; };
    b('right_top_bristle', 0, 1); b('right_middle_bristle', 0, 1); b('right_bottom_bristle', 0, 1); b('left_top_bristle', 0, -1); b('left_middle_bristle', 0, -1); b('left_bottom_bristle', 0, -1);
    return P;
  };
  MOB_TYPES.strider = {
    hp: 20, speed: 0.175, w: 0.9, h: 1.7, passive: true, fireImmune: true, noDrown: true, sounds: 'strider', xp: [1, 3],
    drops: () => [['string', 2, 5]], canMate() { return true; }, canLove() { return true; },
    init(m) { m.saddled = false; m.boost = 0; m.cold = false; if (Math.random() < 0.05) { m.growAge = -24000; m.w = m.T.w * 0.5; m.h = m.T.h * 0.5; } },
    save(m) { return { sa: m.saddled ? 1 : undefined }; }, load(m, x) { m.saddled = !!x.sa; },
    inherit(baby) { baby.persistent = true; },
    riderOffset(m) { return [0, m.h - 0.19, 0]; },
    skin(m) { const c = m.cold && mobTex('strider_cold'); return c ? { key: 'strider_cold', canvas: c } : null; },
    layers(m) { const s = m.saddled && mobTex('strider_saddle'); return s ? [{ key: 'strider_saddle', canvas: s }] : []; },
    pose: STRIDER_POSE,
    tickExtra(m) {
      const lava = onLava(m) || m.inLava; m.cold = !lava && !(m.passenger && m.passenger.vehicle === m && onLava(m)); m.shake = m.cold && !m.passenger;
      if (m.inWater && m.age % 10 === 0) m.hurt(1, null, 'water');
      if (m.boost > 0) m.boost--;
      if (lava && m.age % 8 === 0 && (Math.abs(m.vx) + Math.abs(m.vz)) > 0.02) m.game.sound.play('entity.strider.step_lava', [m.x, m.y, m.z], 0.6, 1, 'neutral');
    },
    brain(m, p, w) {
      const r = m.passenger;
      if (r && r.isPlayer) {
        m.wander = null; m.target = null;
        const st = (r.heldStack && r.heldStack()) || null, off = r.offhand;
        if ((st && st.id === 'warped_fungus_on_a_stick') || (off && off.id === 'warped_fungus_on_a_stick')) {
          m.yaw = m.bodyYaw = r.yaw; m.headYawRel = 0;
          const base = m.cold ? 0.175 * 0.35 : 0.175 * 0.55 * 2.2; const tot = m.boostTotal || 1; const sp = base * (m.boost > 0 ? 1 + 1.15 * Math.sin((tot - m.boost) / tot * Math.PI) : 1);
          const s = Math.sin(m.yaw), c = Math.cos(m.yaw); m.vx = -s * sp; m.vz = -c * sp; m.moveSpeed = 0;
          if (m.hCollide && !onLava(m)) m.wantJump = true;
        }
        return;
      }
      if (Animal.tick(m)) return;
      const tempt = AI.tempter(m, ['warped_fungus', 'warped_fungus_on_a_stick'], 10); if (tempt) { m.lookAt(tempt); if (m.distTo(tempt) > 2.5) m.steer(tempt.x, tempt.z, m.T.speed * 1.4); return; }
      // look for lava when cold (Strider: the GoToLava goal)
      if (m.cold && w.tickCount % 20 === m.eid % 20) { const d = m.dimObj; let best = null; for (let i = 0; i < 24; i++) { const x = Math.floor(m.x) + Math.floor(Math.random() * 17) - 8, z = Math.floor(m.z) + Math.floor(Math.random() * 17) - 8; for (let dy = -3; dy <= 2; dy++) { const y = Math.floor(m.y) + dy; if ((d.getBlock(x, y, z) & ID_MASK) === BID.lava && !(d.getBlock(x, y + 1, z) & ID_MASK)) { best = [x + 0.5, z + 0.5]; break; } } if (best) break; } m.lavaGoal = best; }
      if (m.cold && m.lavaGoal) { m.steer(m.lavaGoal[0], m.lavaGoal[1], m.T.speed * 1.2); return; }
      if (AI.stroll(m, m.T.speed * 0.8, 10, 1 / 60)) return;
      AI.look(m, 8);
    },
  };
  BREED_FOOD.strider = ['warped_fungus'];
  if (!ITEMS.strider_spawn_egg) I('strider_spawn_egg', { spawnEgg: 'strider', tex: 'spawn_egg' });
  // standing on lava: the top of a lava block with no lava above is ground for a strider (Strider.canStandOnFluid)
  const cb = Entity.prototype.collectBoxes;
  Entity.prototype.collectBoxes = function (bb, out) {
    const r = cb.call(this, bb, out);
    if (this.isMob && this.mobType === 'strider') {
      const dim = this.dimObj; const x0 = Math.floor(bb[0]), x1 = Math.floor(bb[3] - 1e-7), z0 = Math.floor(bb[2]), z1 = Math.floor(bb[5] - 1e-7), y0 = Math.floor(bb[1]) - 1, y1 = Math.floor(bb[4] - 1e-7);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) if ((dim.getBlock(x, y, z) & ID_MASK) === BID.lava && (dim.getBlock(x, y + 1, z) & ID_MASK) !== BID.lava) out.push([x, y, z, x + 1, y + 1, z + 1]);
    }
    return r;
  };
  // saddling, riding, the boost
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.isMob && e.mobType === 'strider' && !e.dead) {
      const p = this.player;
      if (stack && stack.id === 'saddle' && !e.saddled && e.growAge >= 0) { e.saddled = true; e.persistent = true; if (!p.creative) this.consumeHeld(1); this.sound.play('entity.strider.saddle', [e.x, e.y + 1, e.z], 0.5, 1, 'neutral'); return true; }
      if (stack && stack.id === 'warped_fungus') return Animal.feed(this, e, stack);
      if (e.saddled && !e.passenger && !p.sneaking && e.growAge >= 0) { if (p.mount(e)) { e.wander = null; return true; } }
    }
    return ie.apply(this, arguments);
  };
  add('warped_fungus_on_a_stick', 'Warped Fungus on a Stick', { maxStack: 1, durability: 100 }, ['stick', '#3a7a78', '#5ad0c0', '#20403e', '#7a5a30']);
  shaped('warped_fungus_on_a_stick', 1, ['R ', ' F'], { R: 'fishing_rod', F: 'warped_fungus' });
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const p = this.player; const v = p && p.vehicle;
    if (stack && stack.id === 'warped_fungus_on_a_stick' && v && v.isMob && v.mobType === 'strider') {
      if (v.boost > 0) return false;
      v.boost = v.boostTotal = 140 + Math.floor(Math.random() * 841); if (!p.creative) this.damageHeld(1);
      return true;
    }
    return ui.apply(this, arguments);
  };
  // striders spawn on the lava sea near the player
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || p.dead || this.dim.id !== 1 || !w.rules.spawn_mobs || w.tickCount % 60 !== 23) return r;
    let n = 0; for (const e of this.entities) if (e.isMob && e.mobType === 'strider' && e.dim === 1) n++; if (n >= 6) return r;
    const d = this.dim; const a = Math.random() * Math.PI * 2, dist = 24 + Math.random() * 40; const x = Math.floor(p.x + Math.cos(a) * dist), z = Math.floor(p.z + Math.sin(a) * dist);
    if (!d.isLoaded(x, z)) return r; const b = d.biomeAt(x, z); if (b === BIO.basalt_deltas) return r;
    for (let y = 40; y > 20; y--) if ((d.getBlock(x, y, z) & ID_MASK) === BID.lava && !(d.getBlock(x, y + 1, z) & ID_MASK) && !(d.getBlock(x, y + 2, z) & ID_MASK)) {
      const k = 1 + (Math.random() < 0.3 ? 1 : 0); for (let i = 0; i < k; i++) { const m = new Mob(this, 1, x + 0.5 + i * 0.6, y + 1, z + 0.5, 'strider'); this.addEntity(m); }
      break;
    }
    return r;
  };
  function add(id, name, p, look) { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = look; const d = I(id, p || {}); d.name = name; }
})();
