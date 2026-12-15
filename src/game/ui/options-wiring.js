// ===== remaining option wiring: Particles, Music toast, settings migration =====
// Particles: All / Decreased (about two in three effect particles) / Minimal (block-breaking particles only)
(function () {
  const lvl = () => (Game.instance && Game.instance.settings.particles) || 'all';
  for (const k of Object.getOwnPropertyNames(Particles.prototype)) {
    if (['constructor', 'tick', 'render', 'blockBreak', 'hitFace'].includes(k) || typeof Particles.prototype[k] !== 'function') continue;
    const f = Particles.prototype[k];
    Particles.prototype[k] = function (...a) {
      const L = lvl(); if (L === 'minimal') return;
      const n0 = this.list.length; const r = f.apply(this, a);
      if (L === 'decreased' && this.list.length > n0) { const added = this.list.splice(n0); for (let i = 0; i < added.length; i++) if (i % 3 !== 2) this.list.push(added[i]); }
      return r;
    };
  }
})();
// Music toast (1.21.11 "Music Toast"): a now_playing toast when a track starts, if set to "Pause Menu and Toast"
UI.nowPlaying = function (path) {
  const g = this.game(); if (!g || g.settings.musicToast !== 'pauseMenuAndToast') return;
  const name = musicTitle(path); if (!name) return;
  const gs = GUI.cs; const box = el('div', { class: 'mctoast np' });
  const ic = el('div', { class: 'npi' }); const u = VGUI.sprite('icon_music'); if (u) ic.style.backgroundImage = `url(${u})`;
  const bgu = VGUI.sprite('toast_now_playing'); if (bgu) box.style.setProperty('--np', `url(${bgu})`);
  box.append(ic, el('div', { class: 'tm' }, name)); box.style.transform = `scale(${gs})`;
  let host = document.getElementById('mctoasts'); if (!host) { host = el('div', { id: 'mctoasts' }); document.body.append(host); }
  host.append(box); setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 600); }, 5000 * (g.settings.notificationTime || 1));
};
// settings saved by older builds: Fancy clouds are not implemented, Fabulous is not offered
(function () {
  const init = Game.prototype.init;
  Game.prototype.init = async function () {
    await init.call(this); const s = this.settings;
    if (s.cloudsMode === 'fancy') s.cloudsMode = s.clouds === false ? 'off' : 'fast';
    if (s.graphicsPreset === 'fabulous') s.graphicsPreset = 'fancy';
    if (s.textureFiltering === 'rgss') s.textureFiltering = 'none';
    try { this.renderer.applyFiltering(); } catch (e) { }
  };
})();
