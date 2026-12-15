// ===== Armor stands =====
// ArmorStand: placed facing you (in steps of 45 degrees) where there is room; four armour slots (a carved pumpkin or a
// head goes on the head), put on and taken off by where you click (getClickedSlot / swapItem); two hits within 5 ticks
// or one arrow break it and drop it, fire burns it, explosions break it without dropping the stand. Dispensers place them
// and put armour on them. No arms or poses. Made as a mob with a brain that does nothing (MOB_TYPES.armor_stand).
(function () {
  const add = FeatureKit.item;
  add('armor_stand', 'Armor Stand', { maxStack: 16 }, ['stick', '#8a6a3a', '#a8844a', '#5a4020', '#8a6a3a', '#ffffff']);
  shaped('armor_stand', 1, ['SSS', ' S ', 'S_S'], { S: 'stick', _: 'smooth_stone_slab' });
  shaped('armor_stand', 1, ['SSS', ' S ', 'S_S'], { S: 'stick', _: 'smooth_stone_slab' });
  Object.assign(MOB_TEX, { armor_stand: ['entity/armorstand/wood.png'] });
  if (typeof SKIN_PAINTERS !== 'undefined') SKIN_PAINTERS.armor_stand = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#9a7a4a'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#7a5a30'; x.fillRect(0, 32, 48, 13); x.fillStyle = '#a8a8a8'; x.fillRect(0, 48, 20, 4); return c; };
  if (typeof MOB_SOUNDS !== 'undefined') MOB_SOUNDS.armor_stand = { hurt: 'entity.armor_stand.hit', death: 'entity.armor_stand.break' };
  FeatureKit.sounds(['entity.armor_stand.place', 'entity.armor_stand.break', 'entity.armor_stand.hit', 'entity.armor_stand.fall']);
  MODELS.armor_stand = { tex: [64, 64], yOffset: 1.501, parts: {
    head: { p: [0, 1, 0], c: [{ o: [-1, -7, -1], s: [2, 7, 2], uv: [0, 0] }] },
    body: { p: [0, 0, 0], c: [{ o: [-6, 0, -1.5], s: [12, 3, 3], uv: [0, 26] }] },
    rleg: { p: [-1.9, 12, 0], c: [{ o: [-1, 0, -1], s: [2, 11, 2], uv: [8, 0] }] },
    lleg: { p: [1.9, 12, 0], c: [{ o: [-1, 0, -1], s: [2, 11, 2], uv: [40, 16], m: true }] },
    rstick: { p: [0, 0, 0], c: [{ o: [-3, 3, -1], s: [2, 7, 2], uv: [16, 0] }] },
    lstick: { p: [0, 0, 0], c: [{ o: [1, 3, -1], s: [2, 7, 2], uv: [48, 16] }] },
    shoulder: { p: [0, 0, 0], c: [{ o: [-4, 10, -1], s: [8, 2, 2], uv: [0, 48] }] },
    base: { p: [0, 12, 0], c: [{ o: [-6, 11, -6], s: [12, 1, 12], uv: [0, 32] }] },
  } };
  const STAND_POSE = {}; // no arms (ShowArms is off for placed stands)
  MOB_TYPES.armor_stand = {
    hp: 20, speed: 0, w: 0.5, h: 1.975, noDrown: true, fireImmune: false, xp: [0, 0], drops: () => [], sounds: 'armor_stand',
    init(m) { m.armor = [null, null, null, null]; m.persistent = true; m.lastHit = -100; m.noAI = true; },
    save(m) { return { ar: m.armor }; },
    load(m, x) { m.armor = (x && Array.isArray(x.ar) ? x.ar : [null, null, null, null]).map(s => s && ITEMS[s.id] ? s : null); while (m.armor.length < 4) m.armor.push(null); m.bodyYaw = m.yaw; },
    brain(m) { m.vx = 0; m.vz = 0; m.target = null; m.wander = null; m.bodyYaw = m.yaw; m.headYawRel = 0; m.limbAmount = 0; },
    pose() { return STAND_POSE; },
    xform(m, mat, partial) { const f = (m.game.world.tickCount - (m.lastHit || -100)) + (partial || 0); if (f < 5) M4.ry(mat, Math.sin(f / 1.5 * Math.PI) * 3 * Math.PI / 180); },
  };
  const ArmorStands = window.ArmorStands = {
    slotFor(id) { const d = ITEMS[id]; if (!d) return -1; if (d.armor) return d.armor.slot; if (id === 'carved_pumpkin' || /_(head|skull)$/.test(id)) return 0; if (id === 'elytra') return 1; return -1; },
    equipSound(g, e, id) { const mat = (/^(leather|chainmail|iron|golden|diamond|netherite)_/.exec(id) || [])[1]; const k = mat && ARMOR_EQUIP[mat === 'golden' ? 'golden' : mat]; g.sound.play(k || 'item.armor.equip_generic', [e.x, e.y + 1, e.z], 1, 1, 'neutral'); },
    // ArmorStandItem.useOn: the space must be free of blocks and entities; it faces back toward you, in steps of 45 degrees
    place(g, dim, x, y, z, yaw) {
      const bb = [x + 0.25, y, z + 0.25, x + 0.75, y + 1.975, z + 0.75];
      for (let by = y; by <= y + 1; by++) { const v = dim.getBlock(x, by, z); const bx = blockCollision(v, null); if (v && BLOCKS[v & ID_MASK].solid && bx && bx.some(b => b[4] > 0)) return null; }
      for (const e of g.entities) { if (e.removed || e.dim !== dim.id || e.type === 'item' || e.type === 'xp') continue; const b = e.aabb(); if (b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2]) return null; }
      const m = new Mob(g, dim.id, x + 0.5, y, z + 0.5, 'armor_stand'); m.yaw = m.bodyYaw = m.pyaw = yaw; g.addEntity(m);
      g.sound.play('entity.armor_stand.place', [x + 0.5, y, z + 0.5], 0.75, 0.8, 'block'); return m;
    },
    drop(g, e, withItem) {
      if (withItem) g.spawnItem(e.dim, e.x, e.y + 0.5, e.z, makeStack('armor_stand', 1));
      for (let i = 0; i < 4; i++) if (e.armor[i]) { g.spawnItem(e.dim, e.x, e.y + 0.5 + (3 - i) * 0.4, e.z, e.armor[i]); e.armor[i] = null; }
      g.sound.play('entity.armor_stand.break', [e.x, e.y + 1, e.z], 1, 1, 'neutral');
      g.particles.colored(e.dim, e.x, e.y + e.h / 3, e.z, 0x9a7a4a, 12, 0.5, 0.1, 15);
      e.removed = true; e.dead = true;
    },
  };
  const mh2 = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) {
    if (this.mobType !== 'armor_stand') return mh2.apply(this, arguments);
    const g = this.game; if (this.removed || this.dead) return false;
    if (kind === 'void' || kind === 'kill') { ArmorStands.drop(g, this, false); return false; }
    if (kind === 'explosion' || kind === 'explosion_player') { ArmorStands.drop(g, this, false); return false; }
    if (kind === 'in_fire' || kind === 'campfire' || kind === 'lava') { if (this.fireTicks > 0) this.health -= 0.15; else this.fireTicks = 100; if (this.health <= 0.5) ArmorStands.drop(g, this, false); return false; }
    if (kind === 'fire' || kind === 'on_fire') { if (this.health > 0.5) { this.health -= 4; if (this.health <= 0.5) ArmorStands.drop(g, this, false); } return false; }
    const always = kind === 'arrow' || kind === 'trident' || kind === 'thrown' || kind === 'fireball' || kind === 'mob_projectile' || kind === 'wind_charge';
    const byPlayer = attacker && attacker.isPlayer && (kind === 'player' || kind === undefined || kind === 'melee');
    if (!always && !byPlayer) return false;
    if (attacker && attacker.isPlayer && attacker.creative) { ArmorStands.drop(g, this, false); return true; }
    const now = g.world.tickCount;
    if (now - (this.lastHit || -100) > 5 && !always) { this.lastHit = now; g.sound.play('entity.armor_stand.hit', [this.x, this.y + 1, this.z], 1, 1, 'neutral'); return true; }
    ArmorStands.drop(g, this, true); return true;
  };
  const ie3 = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (!(e && e.isMob && e.mobType === 'armor_stand')) return ie3.apply(this, arguments);
    const p = this.player; if (p.spectator) return false; if (stack && stack.id === 'name_tag') return ie3.apply(this, arguments);
    const hand = 'main'; let slot;
    if (stack) { slot = ArmorStands.slotFor(stack.id); if (slot < 0) return false; } // the hands are off without arms
    else {
      // ArmorStand.getClickedSlot from where the look ray meets it
      const [dx, dy, dz] = this.lookDir(); const ox = p.x, oy = p.y + p.eyeHeight(), oz = p.z; const b = e.aabb(); let t0 = 0, t1 = 10;
      for (const [o, d, lo, hi] of [[ox, dx, b[0], b[3]], [oy, dy, b[1], b[4]], [oz, dz, b[2], b[5]]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; continue; } let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
      if (t0 > t1) return false; const hy = oy + dy * t0 - e.y; const A = e.armor;
      if (hy >= 0.1 && hy < 0.55 && A[3]) slot = 3; else if (hy >= 0.9 && hy < 1.6 && A[1]) slot = 1; else if (hy >= 0.4 && hy < 1.2 && A[2]) slot = 2; else if (hy >= 1.6 && A[0]) slot = 0; else return false;
    }
    // ArmorStand.swapItem
    const cur = e.armor[slot];
    if (p.creative && !cur && stack) { e.armor[slot] = Object.assign({}, stack, { count: 1 }); ArmorStands.equipSound(this, e, stack.id); return true; }
    if (!stack || stack.count <= 1) { e.armor[slot] = stack ? Object.assign({}, stack) : null; p.inv[p.selected] = cur || null; if (stack) ArmorStands.equipSound(this, e, stack.id); return true; }
    if (cur) return false;
    e.armor[slot] = Object.assign({}, stack, { count: 1 }); stack.count--; ArmorStands.equipSound(this, e, stack.id); return true;
  };
  const ui4 = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (!stack || stack.id !== 'armor_stand') return ui4.apply(this, arguments);
    if (!hit || hit.face === 4) return false;
    const hd = BLOCKS[hit.v & ID_MASK]; let x = hit.x, y = hit.y, z = hit.z; if (!hd.replaceable) { const n = DIRS[hit.face]; x += n[0]; y += n[1]; z += n[2]; }
    const p = this.player; const step = Math.PI / 4; const yaw = Math.round((p.yaw + Math.PI) / step) * step;
    if (!ArmorStands.place(this, this.dim, x, y, z, yaw)) return false;
    this.consumeHeld(1, hand); this.swingHand(); return true;
  };
  // armour is drawn by the armour layer (e.armor); a pumpkin or head sits on the stick of the head (CustomHeadLayer)
  const rm2 = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const out = rm2.apply(this, arguments);
    if (e && e.mobType === 'armor_stand' && e.armor && e.armor[0] && !ITEMS[e.armor[0].id]?.armor) {
      try {
        const r = this.renderer; const gl = r.gl; const cam = fr.cam; const im = r.itemMesh(e.armor[0].id);
        const m = M4.create(); M4.ry(m, e.bodyYaw); M4.t(m, 0, 1.69, 0); const sc = (im.flat ? 0.4 : 0.625) * 0.8; if (im.vim) { applyDisplay(m, {}, false); M4.s(m, sc * im.scale, sc * im.scale, sc * im.scale); } else M4.s(m, sc * (im.scale || 1), sc * (im.scale || 1), sc * (im.scale || 1));
        r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE); r.drawCached(im, [x - cam.x, y - cam.y, z - cam.z], m, light); gl.enable(gl.CULL_FACE);
      } catch (er) { }
    }
    return out;
  };
  // dispensers place them and dress them
  const bh = Dispensers.behave;
  Dispensers.behave = function (game, dim, be, slot, s, it, f, fx, fy, fz, pos, take) {
    if (s && s.id === 'armor_stand') { // places one in front, facing away from the dispenser
      if (f === 4 || f === 5) return 'drop';
      if (!ArmorStands.place(game, dim, fx, fy, fz, Math.atan2(DIRS[f][0], DIRS[f][2]) + Math.PI)) return false;
      take(); return true;
    }
    if (s && ITEMS[s.id] && (ITEMS[s.id].armor || s.id === 'carved_pumpkin' || /_(head|skull)$/.test(s.id))) { // equip an armour stand in front
      const st = game.entities.find(e => e.isMob && e.mobType === 'armor_stand' && !e.removed && e.dim === dim.id && Math.floor(e.x) === fx && Math.floor(e.z) === fz && Math.abs(e.y - fy) < 1.5);
      const sl = st && ArmorStands.slotFor(s.id); if (st && sl >= 0 && !st.armor[sl]) { st.armor[sl] = Object.assign({}, s, { count: 1 }); take(); ArmorStands.equipSound(game, st, s.id); return true; }
    }
    return bh.apply(this, arguments);
  };
})();
