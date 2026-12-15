// ===== The trident =====
// TridentItem / ThrownTrident: drawn for at least 10 ticks, then thrown at 2.5 blocks a tick for 8 damage and picked back
// up; Loyalty brings it back, Riptide launches the player in water or rain (and hits what it touches), Channeling calls
// lightning in a thunderstorm, Impaling adds 2.5 a level against water mobs (also in melee, game/core/game.js). Held as
// the 3D trident (TridentSpecialRenderer). Drowned may carry one (6.25 %), throw it every 40 ticks within 10 blocks and
// drop it (8.5 %). The Trident entity is synced in multiplayer through NET_EXTRA_CLASSES.
(function () {
  const rnd = FeatureKit.rnd;
  const hurtStack = FeatureKit.hurtHandStack;
  const add = FeatureKit.item;
  add('trident', 'Trident', { maxStack: 1, durability: 250, attack: 9, attackSpeed: 1.1 }, ['stick', '#3a8a7a', '#7adac0', '#20504a', '#5ab0a0', '#ffffff']);
  Object.assign(MOB_TEX, { trident: ['entity/trident.png'] });
  FeatureKit.sounds(['item.trident.throw', 'item.trident.hit', 'item.trident.hit_ground', 'item.trident.return', 'item.trident.riptide_1', 'item.trident.riptide_2', 'item.trident.riptide_3', 'item.trident.thunder', 'entity.drowned.shoot']);
  // ---------------- the enchantments ----------------
  Object.assign(ENCHANTS, {
    loyalty: ['Loyalty', 3, 5, [12, 7], [50, 0], 'trident', 'riptide_loyalty', 2],
    riptide: ['Riptide', 3, 2, [17, 7], [50, 0], 'trident', ['riptide_loyalty', 'riptide_channeling'], 4],
    channeling: ['Channeling', 1, 1, [25, 0], [50, 0], 'trident', 'riptide_channeling', 8],
    impaling: ['Impaling', 5, 2, [1, 8], [21, 8], 'trident', null, 4],
  });
  window.IMPALE_SENSITIVE = new Set(['guardian', 'elder_guardian', 'squid', 'glow_squid', 'dolphin', 'turtle', 'cod', 'salmon', 'pufferfish', 'tropical_fish', 'axolotl', 'tadpole']);
  const fits = itemFits; itemFits = function (cat, id) { if (cat === 'trident') return id === 'trident'; return fits(cat, id); };
  const en = enchantability; enchantability = function (id) { if (id === 'trident') return 1; return en(id); };
  // ---------------- the item in hand ----------------
  const LOAD = TradeItemsRender.loadPack;
  TradeItemsRender.loadPack = async function (A, files) {
    await LOAD.call(this, A, files);
    try { const P = 'assets/minecraft/textures/entity/trident.png'; if (files.has(P)) VSpecial.registerTiles('entity/trident', await A.decodePNG(files.get(P)), 32); } catch (e) { console.warn('trident texture', e); }
  };
  // the trident held or thrown in hand: TridentSpecialRenderer (the TridentModel, scale 1, -1, -1) with the display of
  // item/trident_in_hand or item/trident_throwing
  const TRIDENT_PARTS = [{ off: [0, 0, 0], cubes: [{ uv: [0, 6], o: [-0.5, 2, -0.5], s: [1, 25, 1] }, { uv: [4, 0], o: [-1.5, 0, -0.5], s: [3, 2, 1] }, { uv: [4, 3], o: [-2.5, -3, -0.5], s: [1, 4, 1] }, { uv: [0, 0], o: [-0.5, -4, -0.5], s: [1, 4, 1] }, { uv: [4, 3], o: [1.5, -3, -0.5], s: [1, 4, 1] }] }];
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    const ck = key ? id + '|' + key : id;
    if (!this.cache.has(ck) && TEX.index['entity/trident@0,0'] !== undefined) {
      const d = VItems.get(id, ctx, key);
      if (d && d.special === 'trident') {
        const m = VModel.resolve(d.model);
        const quads = tileSplitQuads(bakeModelParts(TRIDENT_PARTS, (q) => [q[0], -q[1], -q[2]]), 32, 32, 'entity/trident');
        for (const q of quads) { q.layer = VTex.layerOf(q.tex); q.color = 0xFFFFFF; }
        const r = quads.length ? { quads, display: m.display || {}, guiLight: m.gui_light || 'front', generated: false, layers: [], tint: () => 0xFFFFFF, model: d.model } : null;
        this.cache.set(ck, r); return r;
      }
    }
    return vg.apply(this, arguments);
  };
  // ---------------- the thrown trident ----------------
  const L = (s, k) => enchLevel(s, k);
  MODELS.trident_ent = { tex: [32, 32], yOffset: 0, parts: {
    pole: { p: [0, 0, 0], c: [{ o: [-0.5, 2, -0.5], s: [1, 25, 1], uv: [0, 6] }, { o: [-1.5, 0, -0.5], s: [3, 2, 1], uv: [4, 0] }, { o: [-2.5, -3, -0.5], s: [1, 4, 1], uv: [4, 3] }, { o: [-0.5, -4, -0.5], s: [1, 4, 1], uv: [0, 0] }, { o: [1.5, -3, -0.5], s: [1, 4, 1], uv: [4, 3], m: true }] },
  } };
  class Trident extends Entity {
    constructor(game, dim, x, y, z, vx, vy, vz, owner, stack) {
      super(game, dim, x, y, z); this.type = 'trident'; this.w = 0.5; this.h = 0.5; this.vx = vx; this.vy = vy; this.vz = vz; this.stepHeight = 0;
      this.owner = owner || null; this.stack = stack || makeStack('trident', 1); this.stuck = false; this.dealt = false; this.returning = false; this.groundTime = 0;
      this.pickup = owner && owner.isPlayer ? (owner.creative ? 'creative' : 'allowed') : 'no';
      this.yaw = Math.atan2(vx, vz); this.pitch = Math.atan2(vy, Math.hypot(vx, vz)); this.clientSideReturn = false;
    }
    get loyalty() { return L(this.stack, 'loyalty'); }
    ownerOK() { const o = this.owner; return o && !o.dead && !o.removed && o.dim === this.dim && !(o.isPlayer && o.spectator); }
    tick() {
      this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
      const g = this.game; const dim = this.dimObj; if (!dim.isLoaded(Math.floor(this.x), Math.floor(this.z))) return;
      // ThrownTrident.tick: Loyalty brings it back once it has hit something or landed
      if (this.stuck) { this.groundTime++; if (this.groundTime > 4) this.dealt = true; }
      const lo = this.loyalty;
      if (lo > 0 && (this.dealt || this.returning) && this.owner) {
        if (!this.ownerOK()) { if (this.pickup === 'allowed') g.spawnItem(this.dim, this.x, this.y + 0.1, this.z, this.stack); this.removed = true; return; }
        if (!this.returning) { this.returning = true; g.sound.play('item.trident.return', [this.x, this.y, this.z], 10, 1, 'neutral'); }
        this.stuck = false; const o = this.owner; const ex = o.x - this.x, ey = o.y + (o.eyeHeight ? o.eyeHeight() : 1.5) - this.y, ez = o.z - this.z;
        this.y += ey * 0.015 * lo; const l = Math.hypot(ex, ey, ez) || 1;
        this.vx = this.vx * 0.95 + ex / l * 0.05 * lo; this.vy = this.vy * 0.95 + ey / l * 0.05 * lo; this.vz = this.vz * 0.95 + ez / l * 0.05 * lo;
        this.x += this.vx; this.y += this.vy; this.z += this.vz;
        this.yaw = Math.atan2(this.vx, this.vz); this.pitch = Math.atan2(this.vy, Math.hypot(this.vx, this.vz));
        this.tryPickup(true); return;
      }
      if (this.stuck) {
        const [bx, by, bz] = this.stuckIn || [Math.floor(this.x), Math.floor(this.y - 0.1), Math.floor(this.z)];
        const bxs = blockCollision(dim.getBlock(bx, by, bz), null);
        if (!bxs || !bxs.length) { this.stuck = false; this.groundTime = 0; this.stuckIn = null; this.vx = this.vy = this.vz = 0; }
        else { this.tryPickup(false); if (this.pickup !== 'allowed' && this.groundTime > 1200) this.removed = true; return; }
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
      for (let i = 0; i < steps; i++) {
        const nx = this.x + this.vx / steps, ny = this.y + this.vy / steps, nz = this.z + this.vz / steps;
        const v = dim.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)); const boxes = blockCollision(v, null);
        if (boxes && boxes.some(b => { const lx = nx - Math.floor(nx), ly = ny - Math.floor(ny), lz = nz - Math.floor(nz); return lx >= b[0] && lx <= b[3] && ly >= b[1] && ly <= b[4] && lz >= b[2] && lz <= b[5]; })) {
          this.stuck = true; this.groundTime = 0; this.stuckIn = [Math.floor(nx), Math.floor(ny), Math.floor(nz)]; this.vx *= 0.05; this.vy *= 0.05; this.vz *= 0.05; g.sound.play('item.trident.hit_ground', [this.x, this.y, this.z], 1, 1, 'neutral'); return;
        }
        this.x = nx; this.y = ny; this.z = nz;
        if (!this.dealt) for (const e of g.livingEntitiesNear(this.dim, this.x, this.y, this.z, 2.5)) {
          if (e === this.owner && this.age < 5) continue; if (e.dead || e.removed || (e.isPlayer && e.spectator)) continue;
          const bb = e.aabb(); if (!(this.x > bb[0] - 0.25 && this.x < bb[3] + 0.25 && this.y > bb[1] - 0.25 && this.y < bb[4] + 0.25 && this.z > bb[2] - 0.25 && this.z < bb[5] + 0.25)) continue;
          // ThrownTrident.onHitEntity: 8 damage plus Impaling against water mobs; then it bounces back and falls
          let dmg = 8; const ip = L(this.stack, 'impaling'); if (ip && e.isMob && IMPALE_SENSITIVE.has(e.mobType)) dmg += 2.5 * ip;
          const hit = e.isPlayer ? e.hurt(dmg, 'trident', false, this.owner) : e.hurt(dmg, this.owner, 'trident');
          this.dealt = true;
          if (hit && L(this.stack, 'channeling') && g.world.weather && g.world.weather.thunder && this.dim === 0 && dim.heightAt(Math.floor(e.x), Math.floor(e.z)) < e.y + 0.5) {
            strikeAt(g, e.x, e.y, e.z); g.sound.play('item.trident.thunder', [e.x, e.y, e.z], 5, 1, 'neutral');
          }
          this.vx *= -0.01; this.vy *= -0.1; this.vz *= -0.01;
          g.sound.play('item.trident.hit', [this.x, this.y, this.z], 1, 1, 'neutral'); break;
        }
        if (this.dealt && i < steps - 1) break;
      }
      // ThrownTrident: water does not slow it (inertia 0.99, as in air)
      this.vx *= 0.99; this.vy *= 0.99; this.vz *= 0.99; this.vy -= 0.05;
      if (!this.dealt || Math.hypot(this.vx, this.vz) > 0.02) { this.yaw = Math.atan2(this.vx, this.vz); this.pitch = Math.atan2(this.vy, Math.hypot(this.vx, this.vz)); }
      if (this.y < WORLD_MIN_Y - 64) { if (this.loyalty > 0 && this.owner) { this.returning = true; this.dealt = true; } else this.removed = true; }
    }
    tryPickup(returning) {
      const p = this.game.player; if (!p || p.dead || p.dim !== this.dim) return;
      if (!(Math.abs(p.x - this.x) < 1.2 && Math.abs(p.y + 0.9 - this.y) < 1.5 && Math.abs(p.z - this.z) < 1.2)) return;
      if (returning && this.owner !== p) return;
      if (this.pickup === 'no' || (this.pickup === 'creative' && !p.creative)) { if (returning) this.removed = true; return; }
      if (this.pickup === 'creative' || p.give(this.stack) === 0) { this.removed = true; this.game.sound.play('entity.item.pickup', [p.x, p.y, p.z], 0.2, 1.4 + Math.random() * 0.4, 'player'); }
    }
  }
  window.Trident = Trident; NET_EXTRA_CLASSES.Trident = Trident;
  function strikeAt(g, x, y, z) { // a LightningBolt where Channeling calls it
    const d = g.world.dims[0]; const tx = Math.floor(x), ty = Math.floor(y), tz = Math.floor(z);
    if (!(d.getBlock(tx, ty, tz) & ID_MASK) && g.world.rules.fire_tick !== false && g.world.difficulty !== 0) d.setBlock(tx, ty, tz, BID.fire);
    for (const e of g.entities.concat([g.player])) { if (!e || e.dead || e.removed || e.dim !== 0 || e.type === 'trident') continue; if (Math.hypot(e.x - x, e.y - y, e.z - z) < 3) { if (e.isPlayer) e.hurt(5, 'lightning_bolt'); else if (e.hurt) e.hurt(5, null, 'lightning_bolt'); e.fireTicks = Math.max(e.fireTicks || 0, 160); } }
    g.world.lightningFlash = 6; if (typeof SFX !== 'undefined' && SFX.thunder) SFX.thunder(g, [x, y, z]);
    if (g.particles) for (let k = 0; k < 40; k++) g.particles.colored(0, x + (Math.random() - 0.5) * 0.4, y + k * 1.5, z + (Math.random() - 0.5) * 0.4, 0xe8f0ff, 2, 0.3, 0, 6);
  }
  const inWaterOrRain = (p) => p.inWater || BlockLogic.rainingAt(p.dimObj, Math.floor(p.x), Math.floor(p.y + p.h), Math.floor(p.z)) || BlockLogic.rainingAt(p.dimObj, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
  const ui2 = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (!stack || stack.id !== 'trident') return ui2.apply(this, arguments);
    const p = this.player;
    if ((stack.damage || 0) >= ITEMS.trident.durability - 1) return false; // TridentItem.isTooDamagedToUse
    if (L(stack, 'riptide') > 0 && !inWaterOrRain(p)) return false;
    this.tridentUse = { hand, t: 0 }; return true;
  };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const c = this.tridentUse; if (!c) return tu.apply(this, arguments);
    const p = this.player; const s = c.hand === 'off' ? p.offhand : p.heldStack();
    if (!s || s.id !== 'trident' || p.dead) { this.tridentUse = null; p.usingItem = false; return; }
    p.usingItem = true;
    if (this.mouse.r) { c.t++; return; }
    this.tridentUse = null; p.usingItem = false;
    if (c.t < 10) return;
    const rip = L(s, 'riptide');
    if (rip > 0 && !inWaterOrRain(p)) return;
    hurtStack(this, c.hand, 1);
    const [dx, dy, dz] = this.lookDir();
    if (rip === 0) {
      const g2 = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.0075; // Projectile.shoot inaccuracy 1.0
      const t = new Trident(this, p.dim, p.x, p.y + p.eyeHeight() - 0.1, p.z, (dx + g2()) * 2.5 + p.vx, (dy + g2()) * 2.5 + (p.onGround ? 0 : p.vy), (dz + g2()) * 2.5 + p.vz, p, Object.assign({}, s, { count: 1 }));
      this.addEntity(t);
      this.sound.play('item.trident.throw', [p.x, p.y + 1, p.z], 1, 1, 'player');
      if (!p.creative) { if (c.hand === 'off') p.offhand = null; else if (p.inv[p.selected] === s) p.inv[p.selected] = null; }
    } else {
      const f = 1.5 + 0.75 * (rip - 1); // trident_spin_attack_strength
      p.vx += dx * f; p.vy += dy * f; p.vz += dz * f; p.riptide = 20; p.riptideHit = false;
      if (p.onGround) { p.move(0, 1.1999999, 0); }
      this.sound.play('item.trident.riptide_' + Math.min(3, rip), [p.x, p.y + 1, p.z], 1, 1, 'player');
    }
  };
  // the riptide spin attack: 8 damage to the first thing it touches, then a bounce back (LivingEntity.checkAutoSpinAttack)
  const gtk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gtk.apply(this, arguments);
    const p = this.player;
    if (p && p.riptide > 0 && !p.dead) {
      p.riptide--; p.fallDistance = 0;
      const bb = p.aabb();
      for (const e of this.livingEntitiesNear(p.dim, p.x, p.y, p.z, 3)) {
        if (e === p || e.dead || e.isPlayer) continue; const b = e.aabb();
        if (b[0] < bb[3] + 0.2 && b[3] > bb[0] - 0.2 && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] + 0.2 && b[5] > bb[2] - 0.2) { e.hurt(8, p, 'player'); p.vx *= -0.2; p.vy *= -0.2; p.vz *= -0.2; p.riptide = 0; break; }
      }
      if (p.hCollide) p.riptide = 0;
    }
    return r;
  };
  // drawing it: the thrown trident (ThrownTridentRenderer) and the item in hand while it is away
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; const cam = fr.cam; const gl = r.gl;
      for (const e of this.entities) {
        if (e.type !== 'trident' || e.removed || e.dim !== fr.dim) continue;
        const x = lerp(e.px, e.x, partial), y = lerp(e.py, e.y, partial), z = lerp(e.pz, e.z, partial);
        if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > 96 * 96) continue;
        const Lt = DynLight.light(this.dim, Math.floor(x), Math.floor(y), Math.floor(z)); const light = Lt < 0 ? [1, 0] : [(Lt >> 4) / 15, (Lt & 15) / 15];
        const m = M4.create(); M4.ry(m, e.yaw - Math.PI / 2); M4.rz(m, e.pitch);
        const tex = mobTex('trident');
        if (tex) { M4.rz(m, -Math.PI / 2); r.drawModel(buildModelGeometry(MODELS.trident_ent, {}), r.entityTexture('trident|' + (Assets.entityVersion || 0), tex), m, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0); }
        else { const im = r.itemMesh('trident'); M4.rz(m, -Math.PI / 4); M4.t(m, -0.4, 0, 0); M4.s(m, 1.2 * im.scale, 1.2 * im.scale, 1.2 * im.scale); r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE); r.drawCached(im, [x - cam.x, y - cam.y, z - cam.z], m, light); gl.enable(gl.CULL_FACE); }
      }
    } catch (er) { if (!this._triErr) { this._triErr = true; console.warn('trident render', er); } }
    return out;
  };
  // saving
  const ser = Game.prototype.serializeEntity;
  Game.prototype.serializeEntity = function (e) {
    if (e && e.type === 'trident') return e.pickup === 'allowed' || e.loyalty > 0 ? { t: 'trident', x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, s: e.stack, st: e.stuck ? 1 : 0, pk: e.pickup, dd: e.dealt ? 1 : 0 } : null;
    return ser.call(this, e);
  };
  const sse = Game.prototype.spawnSavedEntities;
  Game.prototype.spawnSavedEntities = function (d, list) {
    sse.call(this, d, list);
    for (const s of list) {
      if (!s) continue;
      if (s.t === 'trident') { const st = this.validStack ? this.validStack(s.s) : s.s; if (!st) continue; const t = new Trident(this, d.id !== undefined ? d.id : 0, s.x, s.y, s.z, s.vx || 0, s.vy || 0, s.vz || 0, null, st); t.stuck = !!s.st; t.dealt = !!s.dd; t.pickup = s.pk || 'allowed'; if (t.loyalty > 0 && this.player) { t.owner = this.player; } this.addEntity(t); }
    }
  };
  // drowned with a trident (Drowned.populateDefaultEquipmentSlots: 6.25 %), its ranged attack (DrownedTridentAttackGoal:
  // every 40 ticks within 10 blocks) and the 8.5 % drop with random wear
  const DR = MOB_TYPES.drowned;
  if (DR) {
    const di = DR.init; DR.init = function (m) { if (di) di.call(this, m); if (Math.random() > 0.9 && rnd(16) < 10) m.heldId = 'trident'; };
    const ds = DR.save, dl = DR.load;
    DR.save = function (m) { const o = Object.assign({}, ds ? ds.call(this, m) : {}); if (m.heldId === 'trident') o.tri = 1; return o; };
    DR.load = function (m, x) { if (dl) dl.call(this, m, x); m.heldId = x && x.tri ? 'trident' : undefined; };
    const ca = DR.customAI;
    DR.customAI = function (m, p, w) {
      const r = ca.apply(this, arguments);
      if (m.heldId === 'trident') {
        m.tridentCd = (m.tridentCd || 20) - 1;
        const t = m.target;
        if (t && !t.dead && m.distTo(t) <= 10 && m.canSee(t)) {
          m.lookAt(t);
          if (m.tridentCd <= 0) {
            m.tridentCd = 40; const g = m.game; const ey = m.y + m.h * 0.85 - 0.1;
            const dx = t.x - m.x, dy = t.y + t.h / 3 - ey, dz = t.z - m.z; const hd = Math.hypot(dx, dz); const vy = dy + hd * 0.2; const l = Math.hypot(dx, vy, dz) || 1;
            const inacc = 14 - g.world.difficulty * 4; const gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.0075 * inacc;
            const tr2 = new Trident(g, m.dim, m.x, ey, m.z, (dx / l + gs()) * 1.6, (vy / l + gs()) * 1.6, (dz / l + gs()) * 1.6, m, makeStack('trident', 1));
            g.addEntity(tr2); g.sound.play('entity.drowned.shoot', [m.x, m.y + 1, m.z], 1, 1 / (Math.random() * 0.4 + 0.8), 'hostile'); m.swing = 6;
          }
        }
      }
      return r;
    };
    const od = DR.onDeath;
    DR.onDeath = function (m, attacker, kind) {
      if (od) od.apply(this, arguments);
      if (m.heldId === 'trident' && m.lastAttackerPlayer > 0 && m.game.world.rules.mob_drops) {
        const lt = attacker && attacker.isPlayer ? enchLevel(attacker.heldStack(), 'looting') : 0;
        if (Math.random() < 0.085 + 0.01 * lt) { const s = makeStack('trident', 1); const md = 250; s.damage = Math.min(md - 1, md - rnd(1 + rnd(md - 3))); m.game.spawnItem(m.dim, m.x, m.y + 0.5, m.z, s); }
      }
    };
  }
})();
