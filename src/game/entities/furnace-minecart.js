// ===== The furnace minecart =====
// MinecartFurnace: coal or charcoal adds 3600 ticks of fuel (up to 32000); while it burns the cart pushes itself away
// from where you stood, following the track around curves, at most 0.2 blocks a tick (0.15 in water), smoking.
(function () {
  const add = FeatureKit.item;
  add('furnace_minecart', 'Minecart with Furnace', { maxStack: 1 }, ['bucket', '#5a5a5a', '#8a8a8a', '#3a3a3a', '#000', '#e08a30']);
  shapeless('furnace_minecart', 1, ['furnace', 'minecart']);
  shapeless('furnace_minecart', 1, ['furnace', 'minecart']);
  FeatureKit.sounds(['entity.minecart.inside']);
  CART_KINDS.furnace = { item: 'furnace_minecart', block: 'furnace', slots: 0 };
  const ie2 = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.type === 'minecart' && e.kind === 'furnace') {
      // MinecartFurnace.interact: coal or charcoal adds 3600 ticks (up to 32000); then it pushes away from you
      const p = this.player;
      if (stack && (stack.id === 'coal' || stack.id === 'charcoal') && (e.fuel || 0) + 3600 <= 32000) { if (!p.creative) this.consumeHeld(1); e.fuel = (e.fuel || 0) + 3600; }
      if ((e.fuel || 0) > 0) { const dx = e.x - p.x, dz = e.z - p.z; const l = Math.hypot(dx, dz) || 1; e.push = [dx / l, dz / l]; }
      return true;
    }
    return ie2.apply(this, arguments);
  };
  const mct = Minecart.prototype.tick;
  Minecart.prototype.tick = function () {
    if (this.kind === 'furnace' && !this.removed) {
      if (this.fuel > 0) { this.fuel--; if (this.fuel <= 0) this.push = null; }
      const P = this.push;
      if (P && this.fuel > 0) {
        // calculateNewPushAlong: the push follows the cart around curves
        const sp = Math.hypot(this.vx, this.vz); if (sp > 0.03) { const d = (P[0] * this.vx + P[1] * this.vz) >= 0 ? 1 : -1; P[0] = this.vx / sp * d; P[1] = this.vz / sp * d; }
        this.vx = this.vx * 0.8 + P[0]; this.vz = this.vz * 0.8 + P[1];
        const lim = this.inWater ? 0.15 : 0.2; const s2 = Math.hypot(this.vx, this.vz); if (s2 > lim) { this.vx *= lim / s2; this.vz *= lim / s2; }
        if (Math.random() < 0.25) this.game.particles.colored(this.dim, this.x, this.y + 0.8, this.z, 0x5a5a5a, 1, 0.1, 0.05, 30, -0.02);
      } else { this.vx *= 0.98; this.vz *= 0.98; }
    }
    return mct.apply(this, arguments);
  };
  // saving its fuel and push
  const ser = Game.prototype.serializeEntity;
  Game.prototype.serializeEntity = function (e) {
    const s = ser.call(this, e);
    if (s && e.type === 'minecart' && e.kind === 'furnace') { s.fl = e.fuel || 0; s.pu = e.push ? [e.push[0], e.push[1]] : null; }
    return s;
  };
  const sse = Game.prototype.spawnSavedEntities;
  Game.prototype.spawnSavedEntities = function (d, list) {
    const n0 = this.entities.length; sse.call(this, d, list);
    const carts = this.entities.slice(n0).filter(e => e.type === 'minecart'); let k = 0;
    for (const s of list) { if (s && s.t === 'minecart') { const c = carts[k++]; if (c && c.kind === 'furnace') { c.fuel = s.fl || 0; c.push = s.pu || null; } } }
  };
})();
