// ===== Turning the camera from the keyboard (Look Left/Right/Up/Down, arrow keys by default) =====
// Not a Java Edition control. A MacBook trackpad stops reporting movement while keys are held (macOS palm rejection),
// so with W held the camera would not turn; these keys turn it at a steady rate scaled by Mouse Sensitivity.
(function () {
  const fr = Game.prototype.frame;
  Game.prototype.frame = function (now) {
    const last = this._klT || now; this._klT = now; const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    const p = this.player;
    if (p && this.world && !UI.screen && !p.dead && dt > 0) {
      const on = (id) => !!this.keys[KB.code(id)];
      const s = this.settings.sensitivity; const rate = (90 + s * 180) * Math.PI / 180; // 90-270 degrees a second
      const yaw = (on('lookLeft') ? 1 : 0) - (on('lookRight') ? 1 : 0), pitch = (on('lookUp') ? 1 : 0) - (on('lookDown') ? 1 : 0);
      if (yaw) p.yaw += yaw * rate * dt;
      if (pitch) p.pitch = clamp(p.pitch + pitch * rate * 0.7 * dt * (this.settings.invertMouse ? -1 : 1), -Math.PI / 2, Math.PI / 2);
    }
    return fr.call(this, now);
  };
})();
