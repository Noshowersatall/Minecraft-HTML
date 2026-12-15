// ===== The mob spinning inside a monster spawner =====
// SpawnerRenderer.renderEntityInSpawner: the spawner's mob, scaled to 0.53125 (divided by its largest side when that is
// over 1 block), raised 0.4, turned by the spawner's spin (1000 / (delay + 200) degrees a tick while a player is within
// 16 blocks), lowered 0.2 and tipped back 30 degrees.
(function () {
  const dummies = new Map();
  const dummy = (g, type) => { let m = dummies.get(type); if (m && m.game === g) return m; m = new Mob(g, g.dim.id, 0, 0, 0, type); m.growAge = 0; m.noAI = true; m.persistent = true; m.isSpawnerDisplay = true; dummies.set(type, m); return m; };
  let lastT = 0;
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const now = performance.now(); const dt = Math.min(0.25, Math.max(0, (now - (lastT || now)) / 1000)); lastT = now;
      const dim = this.dim, p = this.player, cam = fr.cam; if (!dim || !p) return out;
      for (const c of dim.chunks.values()) {
        if (!c.blockEntities.size || Math.abs(c.cx * 16 + 8 - cam.x) > 72 || Math.abs(c.cz * 16 + 8 - cam.z) > 72) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'spawner' || !be.mob || !MOB_TYPES[be.mob] || !MODELS[be.mob]) continue;
          if ((dim.getBlock(be.x, be.y, be.z) & ID_MASK) !== BID.spawner) continue;
          const near = (p.x - be.x - 0.5) ** 2 + (p.y - be.y - 0.5) ** 2 + (p.z - be.z - 0.5) ** 2 <= 256 && !p.spectator;
          if (near && !UI.paused) be._spin = ((be._spin || 0) + dt * 20 * 1000 / ((be.delay > 0 ? be.delay : 20) + 200)) % 360;
          const m = dummy(this, be.mob); const T = MOB_TYPES[be.mob];
          const f = 0.53125 / Math.max(1, T.w || 0.6, T.h || 1.8);
          m.age = (m.age || 0); m.bodyYaw = m.pyaw = (be._spin || 0) * Math.PI / 180; m.headYaw = m.bodyYaw; m.headPitch = 0; m.hurtTime = 0; m.dead = false;
          m.xform = (M) => { M4.t(M, 0, -0.2, 0); M4.rx(M, -Math.PI / 6); M4.s(M, f, f, f); };
          const L = dim.getLight(be.x, be.y, be.z); const light = L < 0 ? [1, 0] : [Math.max((L >> 4) / 15, 0), (L & 15) / 15];
          this.renderMob(m, be.x + 0.5, be.y + 0.4, be.z + 0.5, fr, partial, light);
        }
      }
    } catch (e) { if (!this._spErr) { this._spErr = true; console.warn('spawner render', e); } }
    return out;
  };
})();
