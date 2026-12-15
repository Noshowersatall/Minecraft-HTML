// ===== Mobs, round 3: shared kit =====
// Compact Java model definitions, high-resolution entity textures, the animal life cycle (growing up, love mode,
// breeding with the vanilla food lists), owners for tamed animals (TamableAnimal: sitting, FollowOwnerGoal with its
// 12-block teleport, OwnerHurtByTarget/OwnerHurtTarget), mobs that can be ridden (positionRider, riding poses),
// textured particles (hearts), extra texture layers per mob, and the biome spawn lists of vanilla's
// MobSpawnSettings for the new animals.

// JM(texSize, { name: [pivot, cubes, rotation?, parent?] }) with cubes [u, v, x, y, z, w, h, d, inflate?, mirror?]
function JM(tex, parts, yOffset) {
  const out = { tex, parts: {} };
  for (const k in parts) {
    const [p, cubes, r, parent] = parts[k];
    const P = { p: p.slice(), c: cubes.map(c => ({ uv: [c[0], c[1]], o: [c[2], c[3], c[4]], s: [c[5], c[6], c[7]], g: c[8] || 0, m: !!c[9] })) };
    if (r && (r[0] || r[1] || r[2])) P.r = r.slice(); if (parent) P.parent = parent;
    out.parts[k] = P;
  }
  if (yOffset !== undefined) out.yOffset = yOffset;
  return out;
}
// a copy of a model with every cube grown (armour, saddles, llama decor, collars)
function JMInflate(model, g, only) {
  const out = { tex: model.tex.slice(), parts: {} }; if (model.yOffset !== undefined) out.yOffset = model.yOffset;
  for (const k in model.parts) { const P = model.parts[k]; out.parts[k] = Object.assign({}, P, { c: (only && !only.includes(k)) ? [] : P.c.map(c => Object.assign({}, c, { g: (c.g || 0) + (typeof g === 'function' ? g(k, c) : g) })) }); }
  return out;
}
const RAD = Math.PI / 180;

// ---- entity textures: keep higher-resolution skins (1.21.6+ ghast is 128x64 on a 64x32 layout) ----
(function () {
  const fe = Assets.fitEntity;
  Assets.fitEntity = function (type, cv) {
    const M = MODELS[type]; if (!M) return cv;
    const [TW, TH] = M.tex; const k = cv.width / TW;
    if (k >= 1 && Number.isInteger(k) && cv.height === TH * k) return cv;
    return fe.call(this, type, cv);
  };
})();
// extra entity textures (layers, variants): MOB_TEX[key] = [path, ...]; loaded into ENTITY_IMG[key] from the pack
const MOB_TEX = {};
function mobTex(key) { const c = ENTITY_IMG[key]; return c && c.imported ? c : null; }
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      const T = 'assets/minecraft/textures/';
      for (const key in MOB_TEX) for (const rel of MOB_TEX[key]) { if (!files.has(T + rel)) continue; ENTITY_IMG[key] = await this.decodePNG(files.get(T + rel)); ENTITY_IMG[key].imported = true; break; }
      // particle sprites used by the animals (heart, angry villager cloud) and the horse screen
      for (const n of ['heart', 'angry']) { const p = T + 'particle/' + n + '.png'; if (!files.has(p) || TEX.index['particle/' + n] !== undefined) continue; const c = await this.decodePNG(files.get(p)); texReg('particle/' + n, 'block'); TEX.src['particle/' + n] = { frames: [c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height)], frametime: 1 }; }
      for (const [k, rel] of [['c_horse', 'gui/container/horse.png']]) if (files.has(T + rel)) this.gui[k] = await this.decodePNG(files.get(T + rel));
      for (const [k, rel] of [['s_slot', 'container/slot'], ['s_slot_saddle', 'container/slot/saddle'], ['s_slot_horse_armor', 'container/slot/horse_armor'], ['s_slot_llama_armor', 'container/slot/llama_armor'], ['s_horse_chest', 'container/horse/chest_slots'],
        ['s_jump_bg', 'hud/jump_bar_background'], ['s_jump_cd', 'hud/jump_bar_cooldown'], ['s_jump_pr', 'hud/jump_bar_progress'], ['s_vh_full', 'hud/heart/vehicle_full'], ['s_vh_half', 'hud/heart/vehicle_half'], ['s_vh_cont', 'hud/heart/vehicle_container']]) {
        const p = T + 'gui/sprites/' + rel + '.png'; if (files.has(p)) this.gui[k] = await this.decodePNG(files.get(p));
      }
    } catch (e) { console.warn('mob textures', e); }
    return res;
  };
})();
// textured particles: Particles.sprite(dim, x, y, z, 'particle/heart', ...)
Particles.prototype.sprite = function (dim, x, y, z, name, n = 1, spread = 0.5, speed = 0.02, life = 20, g = 0, size = 0.12, fallbackColor = 0xff4060) {
  const layer = TEX.index[name];
  if (layer === undefined) return this.colored(dim, x, y, z, fallbackColor, n, spread, speed, life, g);
  for (let i = 0; i < n; i++) {
    if (this.list.length > 2000) return;
    this.list.push({ dim, x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * speed, vy: (Math.random() - 0.5) * speed + 0.02, vz: (Math.random() - 0.5) * speed, life, layer, u: 0, v: 0, uw: 1, size, g, tint: 0xFFFFFF, full: true });
  }
};
(function () {
  // full-texture particles (u/v span 1) and full brightness for hearts
  const r = Particles.prototype.render;
  Particles.prototype.render = function (renderer, fr, partial) {
    const full = this.list.filter(p => p.full); if (!full.length) return r.call(this, renderer, fr, partial);
    this.list = this.list.filter(p => !p.full); r.call(this, renderer, fr, partial); this.list = this.list.concat(full);
    const buf = this._fbuf || (this._fbuf = new MeshBuf(1024, 256)); buf.reset(); const cam = fr.cam; const dim = this.game.player.dim;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); const right = [cy, 0, -sy], up = [sy * sp, cp, cy * sp];
    for (const p of full) {
      if (p.dim !== dim) continue;
      const x = lerp(p.px === undefined ? p.x : p.px, p.x, partial) - cam.x, y = lerp(p.py === undefined ? p.y : p.py, p.y, partial) - cam.y, z = lerp(p.pz === undefined ? p.z : p.pz, p.z, partial) - cam.z; const s = p.size;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (right[0] * a + up[0] * b) * s, y + (right[1] * a + up[1] * b) * s, z + (right[2] * a + up[2] * b) * s]);
      Mesher.quad(buf, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], p.layer, 0xF0, 255, p.tint);
    }
    if (buf.n) { const gl = renderer.gl; gl.disable(gl.CULL_FACE); renderer.drawDynamic(buf, [0, 0, 0], this.model); gl.enable(gl.CULL_FACE); }
  };
})();
function hearts(m, n = 1) { m.game.particles.sprite(m.dim, m.x, m.y + m.h * 0.5 + 0.5, m.z, 'particle/heart', n, m.w * 2, 0.04, 16, -0.004, 0.1); }
function smokePuff(m, n = 7) { m.game.particles.colored(m.dim, m.x, m.y + m.h * 0.5 + 0.5, m.z, 0x6a6a6a, n, m.w * 2, 0.04, 16, -0.003); }

// ---- small AI helpers shared by the new mobs ----
const AI = {
  // RandomStrollGoal: now and then pick a point up to 10 blocks away on similar ground and walk there
  stroll(m, speed, range = 10, chance = 1 / 120) {
    if (!m.wander && Math.random() < chance) { const tx = m.x + (Math.random() - 0.5) * 2 * range, tz = m.z + (Math.random() - 0.5) * 2 * range; const h = m.dimObj.heightAt(Math.floor(tx), Math.floor(tz)); if (m.dim !== 0 || Math.abs(h + 1 - m.y) < 5) m.wander = { x: tx, z: tz, t: 200 }; }
    if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1) m.wander = null; else { m.steer(m.wander.x, m.wander.z, speed, true); return true; } }
    return false;
  },
  // PanicGoal
  panic(m, speed) {
    if (!(m.panic > 0)) return false; m.panic--;
    if (!m.wander || m.age % 20 === 0) m.wander = { x: m.x + (Math.random() - 0.5) * 10, z: m.z + (Math.random() - 0.5) * 10, t: 40 };
    m.steer(m.wander.x, m.wander.z, speed); return true;
  },
  // LookAtPlayerGoal / RandomLookAroundGoal (head yaw relative to the body is kept in m.headYawRel)
  look(m, range = 8) {
    const g = m.game; let best = null, bd = range * range;
    for (const p of Villagers.players(g, m.dim)) { const d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2 + (p.z - m.z) ** 2; if (d < bd) { bd = d; best = p; } }
    if (best && (m.lookT = (m.lookT || 0) - 1) < 0) { if (Math.random() < 0.02) m.lookT = 40 + (Math.random() * 40 | 0); }
    if (best && m.lookT > 0) { m.lookAt(best); const want = Math.atan2(-(best.x - m.x), -(best.z - m.z)); let d = want - m.bodyYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; m.headYawRel = clamp(d, -1.3, 1.3); }
    else { m.headPitch *= 0.9; m.headYawRel = (m.headYawRel || 0) * 0.9; }
  },
  face(m, e) { m.yaw = Math.atan2(-(e.x - m.x), -(e.z - m.z)); },
  // nearest living entity matching pred within r (players included when pred allows)
  nearest(m, r, pred, needSight = true) {
    let best = null, bd = r * r;
    for (const e of m.game.entities) { if (e === m || e.removed || e.dead || !e.isMob || e.dim !== m.dim || !pred(e)) continue; const d = (e.x - m.x) ** 2 + (e.y - m.y) ** 2 + (e.z - m.z) ** 2; if (d < bd && (!needSight || m.canSee(e))) { bd = d; best = e; } }
    return best;
  },
  nearestPlayer(m, r, pred) { let best = null, bd = r * r; for (const p of Villagers.players(m.game, m.dim)) { if (p.dead || p.spectator || (pred && !pred(p))) continue; const d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2 + (p.z - m.z) ** 2; if (d < bd) { bd = d; best = p; } } return best; },
  validTarget(m, t, r = 32) { return t && !t.dead && !t.removed && t.dim === m.dim && (!t.isPlayer || (t.survivalLike && !t.spectator && !(t.effects && t.effects.invisibility))) && m.distTo(t) < r; },
  // MeleeAttackGoal: chase and hit (damage, extra knockback)
  melee(m, t, speed, dmg, kb = 0.4) {
    m.lookAt(t); m.steer(t.x, t.z, speed);
    const hit = m.tryMelee(t, dmg);
    if (hit && kb !== 0.4) { const l = Math.hypot(t.x - m.x, t.z - m.z) || 1; t.vx += (t.x - m.x) / l * (kb - 0.4); t.vz += (t.z - m.z) / l * (kb - 0.4); }
    return hit;
  },
  // AvoidEntityGoal: run from e
  flee(m, e, speed) { const dx = m.x - e.x, dz = m.z - e.z, l = Math.hypot(dx, dz) || 1; m.steer(m.x + dx / l * 8, m.z + dz / l * 8, speed); },
  // the player holding one of these items, within 10 blocks (TemptGoal)
  tempter(m, items, r = 10) { return AI.nearestPlayer(m, r, p => { const h = p.heldStack ? p.heldStack() : null, o = p.offhand; return (h && items.includes(h.id)) || (o && items.includes(o.id)); }); },
};

// ---- the animal life cycle (AgeableMob + Animal): growing up, love mode, breeding ----
const Animal = {
  // returns true when breeding took over this tick
  tick(m) {
    const T = m.T;
    if (m.growAge < 0) { if (++m.growAge === 0) { m.w = T.w; m.h = T.h; if (T.grewUp) T.grewUp(m); } }
    if (m.breedCooldown > 0) m.breedCooldown--;
    if (m.love > 0) {
      m.love--;
      if (m.age % 10 === 0) hearts(m, 1);
      if (m.sitting) return false;
      let mate = null, md = 8;
      for (const e of m.game.entities) if (e !== m && e.isMob && !e.dead && e.dim === m.dim && e.love > 0 && (e.mobType === m.mobType || (T.mates && T.mates.includes(e.mobType))) && (!T.canMate || T.canMate(m, e))) { const d = m.distTo(e); if (d < md) { md = d; mate = e; } }
      if (mate) {
        if (md > (m.w + mate.w) * 0.5 + 0.9) { m.lookAt(mate); m.steer(mate.x, mate.z, T.speed); return true; }
        this.breed(m, mate); return true;
      }
    }
    return false;
  },
  breed(a, b) {
    const g = a.game, T = a.T;
    a.love = 0; b.love = 0; a.breedCooldown = b.breedCooldown = 6000;
    const type = T.offspring ? T.offspring(a, b) : a.mobType;
    const baby = new Mob(g, a.dim, (a.x + b.x) / 2, a.y, (a.z + b.z) / 2, type);
    baby.growAge = -24000; baby.w = baby.T.w * 0.5; baby.h = baby.T.h * 0.5; baby.persistent = true; baby.yaw = baby.bodyYaw = a.yaw;
    if (baby.T.inherit) baby.T.inherit(baby, a, b);
    g.addEntity(baby);
    if (g.world.rules.mob_drops !== false) g.spawnXP(a.dim, a.x, a.y + 0.5, a.z, 1 + (Math.random() * 7 | 0));
    return baby;
  },
  // feed a breeding item: babies grow 10% of the remaining time; adults enter love mode (or heal, for tamed ones)
  feed(g, m, stack) {
    const T = m.T; if (m.dead) return false;
    if (m.growAge < 0) { m.growAge = Math.min(0, m.growAge + Math.floor(-m.growAge / 10)); g.consumeHeld(1); g.particles.colored(m.dim, m.x, m.y + m.h, m.z, 0x60e060, 4, m.w, 0.05, 15); return true; }
    if (m.love <= 0 && m.breedCooldown <= 0 && (!T.canLove || T.canLove(m))) { m.love = 600; g.consumeHeld(1); hearts(m, 3); return true; }
    return false;
  },
};

// ---- owners (TamableAnimal) ----
const Tame = {
  key(p) { return Villagers.playerKey(p); },
  owner(m) { if (!m.owner) return null; for (const p of Villagers.players(m.game, m.dim)) if (Tame.key(p) === m.owner) return p; return null; },
  isOwner(m, p) { return !!m.owner && !!p && Tame.key(p) === m.owner; },
  tame(m, p) { m.owner = Tame.key(p); m.tame = true; m.persistent = true; m.target = null; m.wander = null; hearts(m, 7); },
  // FollowOwnerGoal: start 10, stop 2, teleport beside the owner from 12 blocks
  follow(m, speed, start = 10, stop = 2) {
    if (m.sitting) return false;
    const o = Tame.owner(m); if (!o || o.spectator || o.dead) return false;
    const d = m.distTo(o);
    if (d >= 12 && !o.flying && Tame.teleportNear(m, o)) return true;
    if (m.followingOwner ? d > stop : d > start) { m.followingOwner = true; m.lookAt(o); m.steer(o.x, o.z, speed); return true; }
    m.followingOwner = false; return false;
  },
  teleportNear(m, o) {
    const dim = m.dimObj;
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(o.x) + Math.floor(Math.random() * 7) - 3, z = Math.floor(o.z) + Math.floor(Math.random() * 7) - 3; const y = Math.floor(o.y) + Math.floor(Math.random() * 3) - 1;
      if (Math.abs(x - o.x) < 2 && Math.abs(z - o.z) < 2) continue;
      const below = dim.getBlock(x, y - 1, z) & ID_MASK; if (!B_SOLID[below] || BLOCKS[below].leaves) continue;
      let ok = true; for (let h = 0; h < Math.ceil(m.h); h++) { const v = dim.getBlock(x, y + h, z) & ID_MASK; if (B_SOLID[v] || BLOCKS[v].fluid) ok = false; } if (!ok) continue;
      m.x = x + 0.5; m.y = y; m.z = z + 0.5; m.px = m.x; m.py = m.y; m.pz = m.z; m.vx = m.vy = m.vz = 0; m.wander = null; return true;
    }
    return false;
  },
  // OwnerHurtByTargetGoal + OwnerHurtTargetGoal: whatever hurt the owner, or whatever the owner hurt
  ownerTarget(m, allow) {
    const o = Tame.owner(m); if (!o) return null;
    for (const t of [o.lastHurtBy, o.lastHurtMob]) if (t && !t.dead && !t.removed && t.dim === m.dim && t !== m && (!allow || allow(t)) && !(t.isMob && t.tame && t.owner === m.owner) && m.distTo(t) < 24) return t;
    return null;
  },
  save(m) { return m.owner ? { o: m.owner, s: m.sitting ? 1 : 0 } : undefined; },
  load(m, x) { if (x && x.o) { m.owner = x.o; m.tame = true; m.sitting = !!x.s; m.persistent = true; } },
};
(function () {
  // remember who the player hurt and who hurt the player (for tamed animals; LivingEntity.lastHurtMob / lastHurtByMob)
  const at = Game.prototype.attack;
  Game.prototype.attack = function (e) { const p = this.player; if (e && e.isMob) { p.lastHurtMob = e; p.lastHurtMobT = this.world.tickCount; } return at.call(this, e); };
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source, bypass, attacker) { const r = ph.apply(this, arguments); if (r && attacker && attacker.isMob) { this.lastHurtBy = attacker; this.lastHurtByT = this.game && this.game.world ? this.game.world.tickCount : 0; } return r; };
  // forget them after 5 seconds (vanilla keeps the timestamp for 100 ticks)
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    const t = this.world ? this.world.tickCount : 0;
    for (const p of [this.player].concat(this.extraPlayers ? this.extraPlayers(this.player ? this.player.dim : 0) : [])) {
      if (!p) continue;
      if (p.lastHurtMob && (t - (p.lastHurtMobT || 0) > 100 || p.lastHurtMob.dead)) p.lastHurtMob = null;
      if (p.lastHurtBy && (t - (p.lastHurtByT || 0) > 100 || p.lastHurtBy.dead)) p.lastHurtBy = null;
    }
    return r;
  };
})();

// ---- mobs that can be ridden ----
Mob.prototype.positionRider = function () {
  const r = this.passenger; if (!r) return;
  const T = this.T; const off = T.riderOffset ? T.riderOffset(this) : [0, this.h * 0.75, 0];
  const c = Math.cos(this.bodyYaw), s = Math.sin(this.bodyYaw);
  r.x = this.x + off[0] * c + off[2] * s; r.y = this.y + off[1]; r.z = this.z - off[0] * s + off[2] * c;
  r.vx = r.vy = r.vz = 0; r.fallDistance = 0;
};
(function () {
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    if (this.passenger && (this.passenger.removed || this.passenger.dead || this.passenger.vehicle !== this)) this.passenger = null;
    const r = mt.call(this);
    if (this.passenger) { if (this.dead) this.passenger.dismount(); else this.positionRider(); }
    return r;
  };
  // riding pose for the player model (HumanoidModel: riding)
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    if (e.mobType === 'player' && typeof e.pose === 'function' && this.player && this.player.vehicle && e.bodyYaw === this.player.yaw && !e._rid) {
      const p0 = e.pose; const self = this;
      e = Object.assign({}, e, { _rid: true, sneaking: false, pose: (pt) => { const P = p0(pt); P.rarm = Object.assign({}, P.rarm, { rx: (P.rarm && P.rarm.rx || 0) * 0.3 - Math.PI / 5 }); P.larm = Object.assign({}, P.larm, { rx: (P.larm && P.larm.rx || 0) * 0.3 - Math.PI / 5 }); P.rleg = { rx: -1.4137167, ry: Math.PI / 10, rz: 0.07853982 }; P.lleg = { rx: -1.4137167, ry: -Math.PI / 10, rz: -0.07853982 }; return P; } });
      const v = this.player.vehicle; if (v.isMob) { const pv = v.pyaw !== undefined ? lerp(v.pyaw, v.bodyYaw, partial) : v.bodyYaw; e.bodyYaw = pv; e.pyaw = pv; }
    }
    return rm.call(this, e, x, y, z, fr, partial, light);
  };
})();

// ---- extra texture layers drawn over a mob (collars, markings, saddles, armour, decor, eyes) ----
// T.layers(m) -> [{ key, canvas, model?, color?, emissive?, pose? }]
(function () {
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const T = e.T || MOB_TYPES[e.mobType];
    const base = rm.call(this, e, x, y, z, fr, partial, light);
    if (!T || !T.layers || e.mobType === 'player') return base;
    const r = this.renderer; const cam = fr.cam; const L = T.layers(e, partial); if (!L || !L.length) return base;
    const pose = this._lastPose || e.pose(partial);
    const m = M4.create(); const yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw; M4.ry(m, yaw);
    if (T.xform) T.xform(e, m, partial); if (e.xform) e.xform(m, partial);
    if (e.dead && e.deathTime !== undefined) { const t = Math.min(1, (e.deathTime + partial) / 20 * 1.6); M4.rz(m, Math.sqrt(t) * Math.PI / 2); }
    if (e.growAge < 0) M4.s(m, 0.5, 0.5, 0.5);
    if (T.renderScale) { const sc = T.renderScale(e); M4.s(m, sc, sc, sc); }
    if (e.shake) M4.t(m, Math.sin(e.age * 3.1) * 0.03, 0, 0);
    const hurt = (e.hurtTime > 0 || e.dead) ? 1 : 0; const pos = [x - cam.x, y - cam.y, z - cam.z]; const gl = r.gl;
    for (const l of L) {
      if (!l || !l.canvas) continue;
      const model = l.model || MODELS[e.mobType]; const geom = buildModelGeometry(model, l.pose || pose);
      const tex = r.entityTexture(l.key + '|' + (Assets.entityVersion || 0), l.canvas);
      const blend = l.translucent || l.emissive; const hadBlend = gl.isEnabled(gl.BLEND);
      if (blend) { gl.enable(gl.BLEND); if (l.emissive) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      r.drawModel(geom, tex, m, pos, l.emissive ? [1, 1] : light, fr, l.color || [1, 1, 1, 1], l.emissive ? 0 : hurt);
      if (blend) { gl.depthMask(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (!hadBlend) gl.disable(gl.BLEND); }
    }
    return base;
  };
  // remember the pose the base pass computed so layers move with it (poses may advance animation counters)
  const pm = Mob.prototype.pose;
  Mob.prototype.pose = function (partial) { const P = pm.call(this, partial); if (this.game) this.game._lastPose = P; return P; };
})();
// dye colours as render tints (DyeColor.getTextureDiffuseColor)
const DYE_TINT = { white: 0xF9FFFE, orange: 0xF9801D, magenta: 0xC74EBD, light_blue: 0x3AB3DA, yellow: 0xFED83D, lime: 0x80C71F, pink: 0xF38BAA, gray: 0x474F52, light_gray: 0x9D9D97, cyan: 0x169C9C, purple: 0x8932B8, blue: 0x3C44AA, brown: 0x835432, green: 0x5E7C16, red: 0xB02E26, black: 0x1D1D21 };
function tintRGBA(c, a = 1) { return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, a]; }

// ---- items for the new mobs ----
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; if (look) ITEM_LOOK[id] = look; return ITEMS[id]; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('saddle', { maxStack: 1 }, ['plate', '#8a5a2a', '#b07a40', '#4a2a10'], 'Saddle');
  for (const [m, n, c] of [['leather', 'Leather', '#a0653a'], ['copper', 'Copper', '#c8784a'], ['iron', 'Iron', '#d8d8d8'], ['golden', 'Golden', '#f0d040'], ['diamond', 'Diamond', '#4ae0d0'], ['netherite', 'Netherite', '#4a4040']])
    add(m + '_horse_armor', { maxStack: 1, horseArmor: { leather: 3, copper: 4, iron: 5, golden: 7, diamond: 11, netherite: 19 }[m], horseMat: m === 'golden' ? 'gold' : m }, ['chestplate', c, '#ffffff', '#3a3a3a'], n + ' Horse Armor');
  add('wolf_armor', { maxStack: 1, durability: 64, wolfArmor: true }, ['chestplate', '#a87a5a', '#d0a070', '#5a3a20'], 'Wolf Armor');
  add('armadillo_scute', {}, ['gem', '#8a5a4a', '#c88a6a', '#4a2a20'], 'Armadillo Scute');
  add('phantom_membrane', {}, ['lump', '#c8c0a8', '#f0e8d0', '#7a7060'], 'Phantom Membrane');
  add('ghast_tear', {}, ['gem', '#d8e8f0', '#ffffff', '#8aa0b0'], 'Ghast Tear');
  add('breeze_rod', {}, ['stick', '#a8b8f0', '#e0e8ff', '#5060a0', '#a8b8f0'], 'Breeze Rod');
  add('wind_charge', { maxStack: 64, throwable: 'wind_charge' }, ['ball', '#c8d8f8', '#ffffff', '#7080b0'], 'Wind Charge');
  add('crimson_fungus', {}, ['ball', '#a02030', '#d04050', '#501018'], 'Crimson Fungus');
  // a splash potion of Weakness (the potion that starts curing a zombie villager); brewing is not in this game yet
  add('splash_potion', { maxStack: 1, throwable: 'splash_potion' }, ['egg', '#484d48', '#c8d0c8', '#202420'], 'Splash Potion of Weakness');
  for (const n of ['wolf', 'cat', 'horse', 'donkey', 'llama', 'camel', 'ghast', 'piglin', 'zombified_piglin', 'hoglin', 'zoglin', 'magma_cube', 'zombie_villager', 'endermite', 'phantom', 'breeze', 'armadillo']) if (!ITEMS[n + '_spawn_egg']) I(n + '_spawn_egg', { spawnEgg: n, tex: 'spawn_egg' });
  // recipes (1.21.5+ saddle; wolf armour from six scutes; leather horse armour)
  if (!RECIPES.some(r => r.out === 'saddle')) shaped('saddle', 1, [' L ', 'LIL'], { L: 'leather', I: 'iron_ingot' });
  if (!RECIPES.some(r => r.out === 'wolf_armor')) shaped('wolf_armor', 1, ['S  ', 'SSS', 'S S'], { S: 'armadillo_scute' });
  if (!RECIPES.some(r => r.out === 'leather_horse_armor')) shaped('leather_horse_armor', 1, ['L L', 'LLL', 'L L'], { L: 'leather' });
  if (!RECIPES.some(r => r.out === 'wind_charge')) shapeless('wind_charge', 4, ['breeze_rod']);
  // elytra are repaired with phantom membranes, wolf armour with armadillo scutes (anvil)
  if (typeof repairMaterial === 'function') { const rm = repairMaterial; repairMaterial = function (id) { if (id === 'elytra') return 'phantom_membrane'; if (id === 'wolf_armor') return 'armadillo_scute'; return rm(id); }; }
  // loot entries the game used to leave empty: saddles and horse armour (chests/simple_dungeon pool 1)
  const sd = LOOT_TABLES.simple_dungeon && LOOT_TABLES.simple_dungeon[0];
  if (sd && sd.entries.length === 11) { sd.entries[0] = ['saddle', 20]; sd.entries[7] = ['golden_horse_armor', 10]; sd.entries[8] = ['iron_horse_armor', 15]; sd.entries[9] = ['diamond_horse_armor', 5]; }
})();

// ---- natural spawning: the creature lists of the new animals (MobSpawnSettings, weight / group size) ----
const CREATURE_SPAWNS = {
  plains: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['horse', 5, 2, 6], ['donkey', 1, 1, 3]],
  sunflower_plains: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['horse', 5, 2, 6], ['donkey', 1, 1, 3]],
  savanna: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['horse', 1, 2, 6], ['donkey', 1, 1, 1], ['armadillo', 10, 2, 3]],
  savanna_plateau: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['horse', 1, 2, 6], ['donkey', 1, 1, 1], ['llama', 8, 4, 4], ['wolf', 8, 4, 8, 'spotted'], ['armadillo', 10, 2, 3]],
  windswept_savanna: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['horse', 1, 2, 6], ['donkey', 1, 1, 1]],
  badlands: [['armadillo', 6, 1, 2]], eroded_badlands: [['armadillo', 6, 1, 2]],
  wooded_badlands: [['armadillo', 6, 1, 2], ['wolf', 2, 4, 8, 'striped']],
  windswept_hills: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['llama', 5, 4, 6]],
  windswept_gravelly_hills: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['llama', 5, 4, 6]],
  windswept_forest: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['llama', 5, 4, 6]],
  meadow: [['donkey', 1, 1, 2], ['sheep', 2, 2, 6]],
  forest: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['wolf', 5, 4, 4, 'woods']],
  flower_forest: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4]],
  taiga: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['wolf', 8, 4, 4, 'pale']],
  snowy_taiga: [['wolf', 8, 4, 4, 'ashen']],
  old_growth_pine_taiga: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['wolf', 8, 4, 4, 'black']],
  old_growth_spruce_taiga: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['wolf', 8, 4, 4, 'chestnut']],
  grove: [['wolf', 8, 4, 4, 'snowy']],
  sparse_jungle: [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4], ['wolf', 8, 2, 4, 'rusty']],
};
const FARM_ANIMALS = [['sheep', 12, 4, 4], ['pig', 10, 4, 4], ['chicken', 10, 4, 4], ['cow', 8, 4, 4]];
function creatureList(bn) {
  if (CREATURE_SPAWNS[bn]) return CREATURE_SPAWNS[bn];
  if (/ocean|beach|river|desert|peaks|slopes|stony|ice_spikes|snowy_beach/.test(bn)) return [];
  return FARM_ANIMALS;
}
function pickW(list) { const tot = list.reduce((a, e) => a + e[1], 0); let k = Math.random() * tot; for (const e of list) { k -= e[1]; if (k < 0) return e; } return list[0]; }
// spawn a group of an animal near (x, z) on grass/sand/snow tops
function spawnGroup(g, dim, entry, cx, cz) {
  const [type, , lo, hi, variant] = entry; const n = lo + Math.floor(Math.random() * (hi - lo + 1)); const made = [];
  const T = MOB_TYPES[type]; if (!T) return made;
  for (let i = 0; i < n * 3 && made.length < n; i++) {
    const x = cx + Math.floor((Math.random() - 0.5) * 10), z = cz + Math.floor((Math.random() - 0.5) * 10);
    if (!dim.isLoaded(x, z)) continue;
    const y = dim.heightAt(x, z); const top = dim.getBlock(x, y, z) & ID_MASK;
    const okGround = T.spawnOn ? T.spawnOn.includes(top) : (top === BID.grass_block || (BID.snow_block !== undefined && top === BID.snow_block) || (BID.podzol !== undefined && top === BID.podzol) || (BID.coarse_dirt !== undefined && top === BID.coarse_dirt) || (BID.dirt !== undefined && top === BID.dirt));
    if (!okGround) continue;
    let free = true; for (let h = 1; h <= Math.ceil(T.h); h++) { const v = dim.getBlock(x, y + h, z) & ID_MASK; if (B_SOLID[v] || BLOCKS[v].fluid) free = false; } if (!free) continue;
    const m = new Mob(g, dim.id, x + 0.5, y + 1, z + 0.5, type); m.persistent = true;
    if (variant && T.setVariant) T.setVariant(m, variant);
    if (T.groupInit) T.groupInit(m, made[0] || null);
    g.addEntity(m); made.push(m);
  }
  return made;
}
(function () {
  // MobSpawner: chunk generation spawns use the biome's creature list (NaturalSpawner.spawnMobsForChunkGeneration)
  MobSpawner.prototype.initialSpawn = function (dim, c) {
    const g = this.game, w = g.world; if (!w.rules.spawn_mobs || dim.id !== 0) return;
    if (Math.random() > 0.1) return;
    const bio = BIOMES[c.biomes[136]]; if (!bio) return;
    const list = creatureList(bio.name); if (!list.length) return;
    spawnGroup(g, dim, pickW(list), c.cx * 16 + 8, c.cz * 16 + 8);
  };
  // occasional respawn of animals around the player in daylight (the game's stand-in for persistent creature spawning)
  const tk = MobSpawner.prototype.tick;
  MobSpawner.prototype.tick = function () {
    const g = this.game, w = g.world, p = g.player;
    const r = tk.call(this);
    if (!w || !p || p.dead || !w.rules.spawn_mobs || w.tickCount % 400 !== 7 || g.dim.id !== 0) return r;
    const dim = g.dim; let passive = 0; for (const e of g.entities) if (e.isMob && e.dim === 0 && e.T.passive && !e.T.village) passive++;
    if (passive >= 12) return r;
    const ang = Math.random() * Math.PI * 2, dist = 32 + Math.random() * 40; const x = Math.floor(p.x + Math.cos(ang) * dist), z = Math.floor(p.z + Math.sin(ang) * dist);
    if (!dim.isLoaded(x, z)) return r;
    const y = dim.heightAt(x, z); if (((dim.getLight(x, y + 1, z) >> 4) || 0) < 9) return r;
    const list = creatureList(dim.biomeAt(x, z).name).filter(e => !['pig', 'cow', 'sheep', 'chicken'].includes(e[0]));
    if (list.length && Math.random() < 0.5) spawnGroup(g, dim, pickW(list), x, z);
    return r;
  };
})();

// ---- shared sounds for the new mobs ----
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['item.armor.equip_wolf', 'item.wolf_armor.break', 'item.wolf_armor.crack', 'item.wolf_armor.damage', 'item.wolf_armor.repair', 'item.horse_armor.unequip', 'item.llama_carpet.unequip', 'item.saddle.unequip', 'entity.generic.eat', 'entity.wind_charge.throw', 'entity.wind_charge.wind_burst']) s.add(id);
    return s;
  };
})();
