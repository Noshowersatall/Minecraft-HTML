// ===== Sound hooks: footsteps and swimming, mob voices, attacks, equipment, ambience, weather, vehicles, listener =====
Object.assign(SFX, {
  // lightning: thunder heard everywhere (volume 10000) from a point near the player, impact only close to the bolt
  thunder(g, pos) {
    const p = g.localPlayer || g.player; if (!p) return;
    const q = pos || [p.x + (SR() - 0.5) * 160, p.y + 30, p.z + (SR() - 0.5) * 160];
    g.sound.play('entity.lightning_bolt.thunder', q, 10000, 0.8 + SR() * 0.2, 'weather');
    if (pos) g.sound.play('entity.lightning_bolt.impact', q, 2, 0.5 + SR() * 0.2, 'weather');
  },
});
// sounds that each client produces for itself (ambience, weather) are not relayed to other players
Sound.prototype.playLocal = function (...a) { this._local = true; try { return this.play(...a); } finally { this._local = false; } };
(function () {
  const G = Game.prototype;
  // ---- Entity.move: footsteps every 1/0.6 blocks of movement, swim strokes in water, a splash when entering water ----
  G.moveSounds = function (e, dx, dy, dz) {
    if (e.vehicle || (e.isPlayer && e.spectator)) return;
    if (!e.onClimbable) dy = 0;
    e.moveDist = (e.moveDist || 0) + Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.6;
    const was = !!e._wasInWater; e._wasInWater = e.inWater;
    if (e.inWater && !was && e.age > 1) {
      const f = Math.min(1, Math.sqrt(e.vx * e.vx * 0.2 + e.vy * e.vy + e.vz * e.vz * 0.2) * 0.2);
      const id = e.isPlayer ? (f < 0.25 ? 'entity.player.splash' : 'entity.player.splash.high_speed') : MOB_HOSTILE(e) ? 'entity.hostile.splash' : 'entity.generic.splash';
      this.sound.play(id, [e.x, e.y, e.z], f, 1 + (SR() - SR()) * 0.4, e.isPlayer ? 'player' : MOB_HOSTILE(e) ? 'hostile' : 'neutral');
    }
    if (e.moveDist <= (e.nextStep || 0)) return;
    const dim = e.dimObj || this.dim; const below = dim.getBlock(Math.floor(e.x), Math.floor(e.y - 0.2), Math.floor(e.z));
    if (!below && !e.inWater) return;
    e.nextStep = Math.floor(e.moveDist) + 1;
    if (e.inWater) {
      const f1 = Math.min(1, Math.sqrt(e.vx * e.vx * 0.2 + e.vy * e.vy + e.vz * e.vz * 0.2) * 0.35);
      const id = e.isPlayer ? 'entity.player.swim' : MOB_HOSTILE(e) ? 'entity.hostile.swim' : 'entity.generic.swim';
      if (!(e.isMob && e.mobType === 'drowned')) this.sound.play(id, [e.x, e.y, e.z], f1, 1 + (SR() - SR()) * 0.4, e.isPlayer ? 'player' : MOB_HOSTILE(e) ? 'hostile' : 'neutral');
    } else if (e.onGround || e.onClimbable) this.stepSound(e);
  };
  // ---- mobs: ambient voices on vanilla's timer, footsteps, swimming ----
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    const r = mt.call(this);
    if (this.netProxy || this.removed) return r;
    if (!this.dead) {
      if (this.ambientSoundTime === undefined) this.ambientSoundTime = 0;
      if (Math.random() * 1000 < this.ambientSoundTime++) { this.ambientSoundTime = -80; SFX.playMob(this, 'ambient'); } // Mob.baseTick
      if (this.mobType !== 'slime') this.game.moveSounds(this, this.x - this.px, this.y - this.py, this.z - this.pz);
    }
    return r;
  };
  // ---- Player.attack: knockback, crit, strong or weak hit, or no damage ----
  const attack = G.attack;
  G.attack = function (e) {
    const p = this.player; const strong = p.attackStrength(0.5) > 0.9; const sprint = p.sprinting;
    const crit = strong && p.fallDistance > 0 && !p.onGround && !p.onClimbable && !p.inWater && !p.effects.blindness && !p.sprinting && !e.isVehicle;
    const pos = [p.x, p.y + 1, p.z];
    if (sprint && strong) this.sound.play('entity.player.attack.knockback', pos, 1, 1, 'player');
    let hit = false; const h0 = e.hurt;
    e.hurt = function (...a) { const r = h0.apply(this, a); hit = hit || !!r; return r; };
    try { attack.call(this, e); } finally { if (e.hurt !== h0) { if (Object.prototype.hasOwnProperty.call(e, 'hurt') && h0 === Object.getPrototypeOf(e).hurt) delete e.hurt; else e.hurt = h0; } }
    const kind = this._attackKind; this._attackKind = null;
    this.sound.play(!hit ? 'entity.player.attack.nodamage' : kind === 'sweep' ? 'entity.player.attack.sweep' : crit ? 'entity.player.attack.crit' : strong ? 'entity.player.attack.strong' : 'entity.player.attack.weak', pos, 1, 1, 'player');
  };
  // ---- equipping armour in the inventory (LivingEntity.onEquipItem) ----
  const set = UI.set;
  UI.set = function (ref, s) {
    const p = this.game().player; const before = ref.c === 'armor' ? p.armor[ref.i] : null;
    const r = set.call(this, ref, s);
    if (ref.c === 'armor' && s && (!before || before.id !== s.id)) { const id = armorEquipSound(s.id); if (id) this.game().sound.play(id, [p.x, p.y + 1, p.z], 1, 1, 'player'); }
    return r;
  };
  // ---- per tick, for the local player: underwater and biome ambience, cave mood, rain, block ambience, vehicles ----
  const tick = G.tick;
  G.tick = function () {
    tick.call(this);
    try { SFX.ambience(this); } catch (err) { console.warn('ambience', err); }
  };
  // the audio listener follows the camera every frame
  const render = G.render;
  G.render = function (partial, now) {
    const r = render.call(this, partial, now); const fr = this.lastFrameParams;
    if (fr && fr.cam) this.sound.updateListener(fr.cam.x, fr.cam.y, fr.cam.z, fr.cam.yaw, fr.cam.pitch || 0);
    return r;
  };
  // leaving a world stops its loops
  const ew = G.exitWorld;
  G.exitWorld = async function () { this.sound.stopAllLoops(); SFX.amb = null; return ew.call(this); };
})();
SFX.ambience = function (g) {
  const p = g.localPlayer || g.player; if (!p || !g.world) return;
  const S = g.sound; const A = SFX.amb || (SFX.amb = { under: false, fade: 0, mood: 0, rainT: 0, delay: 0, biomeFade: 0, carts: new Map() });
  const dim = g.dim; const R = SR;
  // underwater: enter/exit sounds, the fading loop and its random additions (UnderwaterAmbientSoundHandler)
  const under = !!p.eyeInWater && !p.dead;
  if (under !== A.under) { S.playLocal(under ? 'ambient.underwater.enter' : 'ambient.underwater.exit', null, 1, 1, 'ambient'); A.under = under; }
  A.fade = clamp(A.fade + (under ? 1 : -1), 0, 40);
  if (A.fade > 0) S.loop('underwater', 'ambient.underwater.loop', A.fade / 40, 1, 'ambient'); else S.stopLoop('underwater');
  if (under && --A.delay <= 0) { const f = R(); const id = f < 1e-4 ? 'ambient.underwater.loop.additions.ultra_rare' : f < 0.001 ? 'ambient.underwater.loop.additions.rare' : f < 0.01 ? 'ambient.underwater.loop.additions' : null; if (id) { A.delay = 0; S.playLocal(id, null, 1, 1, 'ambient'); } }
  // biome ambience: the Nether wastes loop, additions and mood; overworld biomes only have the cave mood
  // (BiomeAmbientSoundsHandler: each Nether biome's loop fades in and out on its own as you cross between them)
  const nether = dim.id === 1;
  let nb = null; if (nether) { const b = dim.biomeAt(Math.floor(p.x), Math.floor(p.z)); nb = b && /^(crimson_forest|warped_forest|soul_sand_valley|basalt_deltas)$/.test(b.name) ? b.name : 'nether_wastes'; }
  const F = A.fades || (A.fades = {});
  for (const k of ['nether_wastes', 'crimson_forest', 'warped_forest', 'soul_sand_valley', 'basalt_deltas']) { F[k] = clamp((F[k] || 0) + (nb === k ? 1 : -1), 0, 40); if (F[k] > 0) S.loop('biome:' + k, 'ambient.' + k + '.loop', F[k] / 40, 1, 'ambient'); else S.stopLoop('biome:' + k); }
  if (nether && R() < 0.0111) S.playLocal('ambient.' + nb + '.additions', null, 1, 1, 'ambient');
  // mood (AmbientMoodSettings: 6000-tick darkness counter, 8-block search, sound 2 blocks beyond the sampled spot)
  if (!p.dead) {
    const ex = 8, ey = p.y + p.eyeHeight();
    const bx = Math.floor(p.x + Math.floor(R() * 17) - ex), by = Math.floor(ey + Math.floor(R() * 17) - ex), bz = Math.floor(p.z + Math.floor(R() * 17) - ex);
    const L = dim.getLight(bx, by, bz);
    if (L >= 0 && !(dim.getBlock(bx, by, bz) & ID_MASK)) {
      const sky = dim.hasSky ? (L >> 4) : 0, blk = L & 15;
      if (sky > 0) A.mood -= sky / 15 * 0.001; else A.mood -= (blk - 1) / 6000;
    }
    if (A.mood >= 1) {
      const dx = bx + 0.5 - p.x, dy = by + 0.5 - ey, dz = bz + 0.5 - p.z; const d = Math.hypot(dx, dy, dz) || 1; const k = (d + 2) / d;
      S.playLocal(nether ? 'ambient.' + nb + '.mood' : 'ambient.cave', [p.x + dx * k, ey + dy * k, p.z + dz * k], 1, 1, 'ambient'); A.mood = 0;
    } else A.mood = Math.max(A.mood, 0);
  }
  // rain (WeatherEffectRenderer.tickRainParticles): a random rain-hit spot near the camera, every few ticks
  const w = g.world; const rl = w.rainLevel;
  if (rl > 0 && dim.id === 0) {
    const cam = g.lastFrameParams ? g.lastFrameParams.cam : { x: p.x, y: p.y + 1.6, z: p.z };
    let hit = null; const n = Math.floor(100 * rl * rl);
    for (let j = 0; j < n; j++) {
      const x = Math.floor(cam.x) + Math.floor(R() * 21) - 10, z = Math.floor(cam.z) + Math.floor(R() * 21) - 10;
      const h = dim.rainHeight(x, z); if (h < -999 || h > cam.y + 10 || h < cam.y - 10) continue;
      const bio = dim.biomeAt(x, z); if (!bio.rain || bio.snow || bio.temp < 0.15) continue;
      hit = [x, h - 1, z];
    }
    if (hit && Math.floor(R() * 3) < A.rainT++) {
      A.rainT = 0;
      const covered = dim.rainHeight(Math.floor(cam.x), Math.floor(cam.z)) > Math.floor(cam.y);
      if (hit[1] > cam.y + 1 && covered) S.playLocal('weather.rain.above', [hit[0] + 0.5, hit[1] + 0.5, hit[2] + 0.5], 0.1, 0.5, 'weather');
      else S.playLocal('weather.rain', [hit[0] + 0.5, hit[1] + 0.5, hit[2] + 0.5], 0.2, 1, 'weather');
    }
  }
  // block ambience (ClientLevel.animateTick: 667 random blocks within 16 and 667 within 32 each tick)
  const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
  for (let j = 0; j < 1334; j++) {
    const rr = j & 1 ? 32 : 16;
    const x = px + Math.floor(R() * rr) - Math.floor(R() * rr), y = py + Math.floor(R() * rr) - Math.floor(R() * rr), z = pz + Math.floor(R() * rr) - Math.floor(R() * rr);
    const v = dim.getBlock(x, y, z); if (!v) continue; const id = v & ID_MASK; const d = BLOCKS[id];
    if (d.fire) { if (Math.floor(R() * 24) === 0) S.playLocal('block.fire.ambient', [x + 0.5, y + 0.5, z + 0.5], 1 + R(), R() * 0.7 + 0.3, 'block'); }
    else if (d.fluid === 'lava') {
      if (!(dim.getBlock(x, y + 1, z) & ID_MASK)) {
        if (Math.floor(R() * 100) === 0) S.playLocal('block.lava.pop', [x + R(), y + 1, z + R()], 0.2 + R() * 0.2, 0.9 + R() * 0.15, 'block');
        if (Math.floor(R() * 200) === 0) S.playLocal('block.lava.ambient', [x + 0.5, y + 0.5, z + 0.5], 0.2 + R() * 0.2, 0.9 + R() * 0.15, 'block');
      }
    } else if (d.fluid === 'water') {
      const m = v >>> META_SHIFT; if (m !== 0 && !(m & 8) && Math.floor(R() * 64) === 0) S.playLocal('block.water.ambient', [x + 0.5, y + 0.5, z + 0.5], R() * 0.25 + 0.75, R() + 0.5, 'block');
    } else if (id === BID.nether_portal) { if (Math.floor(R() * 100) === 0) S.playLocal('block.portal.ambient', [x + 0.5, y + 0.5, z + 0.5], 0.5, R() * 0.4 + 0.8, 'block'); }
    else if (id === BID.furnace) { if (((v >>> META_SHIFT) & 4) && R() < 0.1) S.playLocal('block.furnace.fire_crackle', [x + 0.5, y, z + 0.5], 1, 1, 'block'); }
    else if (d.campfire) { if (Math.floor(R() * 10) === 0) S.playLocal('block.campfire.crackle', [x + 0.5, y + 0.5, z + 0.5], 0.5 + R(), R() * 0.7 + 0.6, 'block'); }
  }
  // minecarts rolling (MinecartSoundInstance) and the rider's inside sound; boat paddles
  const seen = new Set();
  for (const e of g.entities) {
    if (e.removed || e.dim !== p.dim) continue;
    if (e.type === 'minecart') {
      const f = Math.hypot(e.vx || (e.x - e.px), e.vz || (e.z - e.pz)); const k = 'cart' + (e.netId || e.eid); seen.add(k);
      const vol = f >= 0.01 ? lerp(0, 0.7, clamp(f, 0, 0.5) / 0.5) : 0, pitch = f >= 0.01 ? lerp(0.7, 1, clamp(f, 0, 0.5) / 0.5) : 0.7;
      if (Math.hypot(e.x - p.x, e.z - p.z) < 24) S.loop(k, 'entity.minecart.riding', vol, pitch, 'neutral', [e.x, e.y, e.z]); else S.stopLoop(k);
      if (p.vehicle === e) { seen.add('cartin'); S.loop('cartin', 'entity.minecart.inside', clamp(f, 0, 1) * 0.75, 1, 'neutral'); }
    } else if (e.type === 'boat' && e.passenger && !e.netProxy) {
      const P2 = Math.PI * 2; const now = (e.paddle || 0) % P2, prev = (e._lastPaddle ?? now);
      if (now < prev) { const id = e.status === 'water' ? 'entity.boat.paddle_water' : e.status === 'land' ? 'entity.boat.paddle_land' : null; if (id) for (const side of [-1, 1]) S.play(id, [e.x - Math.cos(e.yaw) * side, e.y, e.z + Math.sin(e.yaw) * side], 1, 0.8 + 0.4 * R(), 'neutral'); }
      e._lastPaddle = now;
    }
  }
  for (const k of [...S.loops.keys()]) if ((k.startsWith('cart')) && !seen.has(k)) S.stopLoop(k);
};
// loops that follow a moving source (minecarts) update their position
(function () {
  const sl = Sound.prototype.setLoop;
  Sound.prototype.setLoop = function (key, vol, pitch, pos) { sl.call(this, key, vol, pitch, pos); const L = this.loops.get(key); if (L && L.node && L.node.pn && pos) { const t = this.ctx.currentTime; if (L.node.pn.positionX) { L.node.pn.positionX.setTargetAtTime(pos[0], t, 0.05); L.node.pn.positionY.setTargetAtTime(pos[1], t, 0.05); L.node.pn.positionZ.setTargetAtTime(pos[2], t, 0.05); } else L.node.pn.setPosition(pos[0], pos[1], pos[2]); } };
})();
