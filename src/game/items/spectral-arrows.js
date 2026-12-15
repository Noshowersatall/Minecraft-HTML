// ===== Spectral arrows =====
// SpectralArrow: Glowing for 200 ticks on what it hits, sparkles in flight, 4 glowstone dust around an arrow make 2. Shot from
// bows (Bows.ammo now also finds tipped and spectral arrows), crossbows and dispensers; tipped arrows fly from dispensers too
// and both use their own entity textures.
(function () {
  const add = FeatureKit.item;
  add('spectral_arrow', 'Spectral Arrow', {}, ['stick', '#8a6a3a', '#f0d040', '#5a4020', '#ffe070', '#ffffff']);
  shaped('spectral_arrow', 2, [' G ', 'GAG', ' G '], { G: 'glowstone_dust', A: 'arrow' });
  shaped('spectral_arrow', 2, [' G ', 'GAG', ' G '], { G: 'glowstone_dust', A: 'arrow' });
  Object.assign(MOB_TEX, { spectral_arrow_ent: ['entity/projectiles/spectral_arrow.png'], tipped_arrow_ent: ['entity/projectiles/tipped_arrow.png'] });
  FeatureKit.sounds(['entity.arrow.hit_player']);
  const am = Bows.ammo;
  Bows.ammo = function (p) {
    const ok = (s) => s && (s.id === 'arrow' || s.id === 'tipped_arrow' || s.id === 'spectral_arrow') && s.count > 0;
    if (ok(p.offhand)) return { s: p.offhand, slot: 'off' };
    for (let i = 0; i < p.inv.length; i++) if (ok(p.inv[i])) return { s: p.inv[i], slot: i };
    return am.call(this, p);
  };
  let curSpec = null;
  const rel = Game.prototype.releaseUse;
  Game.prototype.releaseUse = function () {
    const p = this.player; if (!p || !this.drawing) return rel.apply(this, arguments);
    const a0 = p.creative ? (p.offhand && p.offhand.id === 'spectral_arrow' ? { s: p.offhand, slot: 'off' } : null) : Bows.ammo(p);
    if (!a0 || a0.s.id !== 'spectral_arrow') return rel.apply(this, arguments);
    const d = this.drawing; this.drawing = null;
    let f = d.t / 20; f = (f * f + f * 2) / 3; if (f > 1) f = 1; if (f < 0.1) { this.eating = null; return; }
    const bow = p.heldStack();
    if (!p.creative) { a0.s.count--; if (a0.s.count <= 0) { if (a0.slot === 'off') p.offhand = null; else p.inv[a0.slot] = null; } }
    const [dx, dy, dz] = this.lookDir(); const sp = f * 3; const pw = enchLevel(bow, 'power');
    const a = new Arrow(this, p.dim, p.x, p.y + p.eyeHeight() - 0.1, p.z, dx * sp + p.vx, dy * sp + (p.onGround ? 0 : p.vy), dz * sp + p.vz, p, 2 + (pw ? 0.5 * pw + 0.5 : 0));
    a.punch = enchLevel(bow, 'punch'); a.flame = enchLevel(bow, 'flame') > 0; a.crit = f >= 1; a.pickup = !p.creative; a.spectral = true;
    this.addEntity(a);
    this.sound.play('entity.arrow.shoot', [p.x, p.y + 1, p.z], 1, 1 / (Math.random() * 0.4 + 1.2) + f * 0.5, 'player');
    this.damageHeld(1); this.eating = null;
  };
  const at = Arrow.prototype.tick;
  Arrow.prototype.tick = function () {
    if (!this.spectral) return at.call(this);
    if (this.stuck && this.pickup) {
      const p = this.game.player;
      if (!p.dead && p.dim === this.dim && Math.abs(p.x - this.x) < 1.2 && Math.abs(p.y + 0.9 - this.y) < 1.5 && Math.abs(p.z - this.z) < 1.2 && p.give(makeStack('spectral_arrow', 1)) === 0) { this.removed = true; this.game.sound.play('entity.item.pickup', [p.x, p.y, p.z], 0.2, 1.4 + Math.random() * 0.4, 'player'); return; }
    }
    const pk = this.pickup; this.pickup = false; curSpec = this;
    try { at.call(this); } finally { this.pickup = pk; curSpec = null; }
    // SpectralArrow.tick: instant_effect sparkles until it lands
    if (!this.stuck && !this.removed && this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y, this.z, 0xffffc0, 1, 0.05, 0.01, 10, 0);
  };
  const glowOn = (t) => { if (curSpec && !t.dead) MobFx.add(t, 'glowing', 200, 0, curSpec.shooter); };
  const mh = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) { const r = mh.call(this, amount, attacker, kind); if (r && kind === 'arrow') glowOn(this); return r; };
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source) { const r = ph.apply(this, arguments); if (r && source === 'arrow') glowOn(this); return r; };
  // dispensers: spectral and tipped arrows fly like arrows (SpectralArrowItem / TippedArrowItem as projectiles)
  // dispensers: spectral and tipped arrows fly like arrows (SpectralArrowItem / TippedArrowItem as projectiles)
  const bh = Dispensers.behave;
  Dispensers.behave = function (game, dim, be, slot, s, it, f, fx, fy, fz, pos, take) {
    if (s && (s.id === 'spectral_arrow' || s.id === 'tipped_arrow')) {
      const n0 = game.entities.length; const r = bh.call(this, game, dim, be, slot, Object.assign({}, s, { id: 'arrow' }), ITEMS.arrow, f, fx, fy, fz, pos, take);
      for (let i = n0; i < game.entities.length; i++) { const e = game.entities[i]; if (e.type === 'arrow') { if (s.id === 'spectral_arrow') e.spectral = true; else e.potion = Potion.of(s); } }
      return r;
    }
    return bh.apply(this, arguments);
  };
  // the spectral and tipped arrow textures
  const LOAD = TradeItemsRender.loadPack;
  TradeItemsRender.loadPack = async function (A, files) {
    await LOAD.call(this, A, files);
    try { const T = 'assets/minecraft/textures/entity/projectiles/'; for (const n of ['spectral_arrow', 'tipped_arrow']) if (files.has(T + n + '.png')) VSpecial.registerTiles('entity/projectiles/' + n, await A.decodePNG(files.get(T + n + '.png')), 32); } catch (e) { console.warn('arrow textures', e); }
  };
  const va = VEnt.arrow;
  VEnt.arrow = function (r, e) {
    const k = e.spectral ? 'entity/projectiles/spectral_arrow@0,0' : e.potion ? 'entity/projectiles/tipped_arrow@0,0' : null;
    const A = 'entity/projectiles/arrow@0,0';
    if (!k || TEX.index[k] === undefined) return va.apply(this, arguments);
    const save = TEX.index[A]; TEX.index[A] = TEX.index[k];
    try { return va.apply(this, arguments); } finally { TEX.index[A] = save; }
  };
})();
