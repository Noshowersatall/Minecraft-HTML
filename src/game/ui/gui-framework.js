// ===== Java-style GUI framework: GUI scale, scaled GUI-pixel layer, widgets, backgrounds, focus navigation =====
// Screens are laid out in GUI pixels exactly like the Java client (e.g. 200x20 buttons at width/2-100) inside a
// layer scaled by the vanilla integer GUI scale (computed from device pixels), so the pack's sprites and bitmap
// font stay pixel-sharp at every window size.

// ---------- language ----------
const Lang = {
  code: 'en_us', data: null, en: null, list: [],
  get(k) { const d = this.data; if (d && d[k] !== undefined) return d[k]; const e = this.en; if (e && e[k] !== undefined) return e[k]; return LANG_FALLBACK[k]; },
  async set(g, code) {
    this.code = code;
    if (code === 'en_us') { this.data = this.en; return true; }
    try { const b = await g.storage.assetGet('lang:' + code); if (!b) { this.data = this.en; return false; } this.data = JSON.parse(await b.text()); return true; } catch (e) { this.data = this.en; return false; }
  },
};
// Tr('key', args...) with Java-style %s / %1$s / %% formatting
function Tr(key, ...args) {
  let s = Lang.get(key); if (s === undefined) return key;
  if (!args.length) return s.replace(/%%/g, '%');
  let i = 0; return s.replace(/%(\d+\$)?([sd%])/g, (m, pos, t) => t === '%' ? '%' : String(pos ? args[parseInt(pos) - 1] : args[i++]));
}
// English labels used when no language file was imported (short UI labels; the pack's en_us.json replaces them)
const LANG_FALLBACK = {
  'menu.singleplayer': 'Singleplayer', 'menu.multiplayer': 'Multiplayer', 'menu.online': 'Minecraft Realms', 'menu.options': 'Options...', 'menu.quit': 'Quit Game',
  'menu.game': 'Game Menu', 'menu.paused': 'Game Paused', 'menu.returnToGame': 'Back to Game', 'menu.returnToMenu': 'Save and Quit to Title', 'menu.feedback': 'Feedback...', 'menu.shareToLan': 'Open to LAN',
  'menu.savingLevel': 'Saving world', 'menu.preparingSpawn': 'Preparing spawn area: %s%%', 'menu.working': 'Working...', 'menu.playerReporting': 'Player Reporting',
  'gui.advancements': 'Advancements', 'gui.stats': 'Statistics', 'gui.done': 'Done', 'gui.cancel': 'Cancel', 'gui.back': 'Back', 'gui.yes': 'Yes', 'gui.no': 'No', 'gui.proceed': 'Proceed', 'gui.toTitle': 'Back to Title Screen', 'gui.ok': 'OK',
  'selectWorld.title': 'Select World', 'selectWorld.search': 'search for worlds', 'selectWorld.select': 'Play Selected World', 'selectWorld.create': 'Create New World', 'selectWorld.edit': 'Edit', 'selectWorld.delete': 'Delete', 'selectWorld.recreate': 'Re-Create',
  'selectWorld.deleteQuestion': 'Are you sure you want to delete this world?', 'selectWorld.deleteWarning': "'%s' will be lost forever! (A long time!)", 'selectWorld.deleteButton': 'Delete',
  'selectWorld.enterName': 'World Name', 'selectWorld.enterSeed': 'Seed for the world generator', 'selectWorld.seedInfo': 'Leave blank for a random seed', 'selectWorld.newWorld': 'New World',
  'selectWorld.gameMode': 'Game Mode', 'selectWorld.gameMode.survival': 'Survival', 'selectWorld.gameMode.creative': 'Creative', 'selectWorld.gameMode.hardcore': 'Hardcore',
  'selectWorld.gameMode.survival.info': 'Gather resources, craft, gain levels, health and hunger.', 'selectWorld.gameMode.creative.info': 'Build and explore without limits: fly, unlimited resources.', 'selectWorld.gameMode.hardcore.info': 'Survival locked to Hard difficulty, with one life only.',
  'selectWorld.allowCommands.new': 'Allow Commands', 'selectWorld.allowCommands.info': 'Commands like /gamemode and /give.', 'selectWorld.mapType': 'World Type', 'selectWorld.mapFeatures': 'Generate Structures', 'selectWorld.bonusItems': 'Bonus Chest',
  'selectWorld.customizeType': 'Customize', 'selectWorld.gameRules': 'Game Rules', 'selectWorld.experiments': 'Experiments', 'selectWorld.dataPacks': 'Data Packs', 'selectWorld.cheats': 'Cheats', 'selectWorld.locked': 'Locked',
  'selectWorld.edit.title': 'Edit World', 'selectWorld.edit.resetIcon': 'Reset Icon', 'selectWorld.edit.openFolder': 'Open World Folder', 'selectWorld.edit.backup': 'Make Backup', 'selectWorld.edit.backupFolder': 'Open Backups Folder',
  'selectWorld.edit.optimize': 'Optimize World', 'selectWorld.edit.export_worldgen_settings': 'Export World Generation Settings', 'selectWorld.edit.save': 'Save', 'selectWorld.edit.backupCreated': 'Backed up: %s', 'selectWorld.edit.backupFailed': 'Backup failed',
  'createWorld.tab.game.title': 'Game', 'createWorld.tab.world.title': 'World', 'createWorld.tab.more.title': 'More', 'generator.minecraft.normal': 'Default', 'generator.minecraft.flat': 'Superflat',
  'gameMode.survival': 'Survival Mode', 'gameMode.creative': 'Creative Mode', 'gameMode.hardcore': 'Hardcore Mode', 'gameMode.adventure': 'Adventure Mode', 'gameMode.spectator': 'Spectator Mode',
  'options.difficulty': 'Difficulty', 'options.difficulty.peaceful': 'Peaceful', 'options.difficulty.easy': 'Easy', 'options.difficulty.normal': 'Normal', 'options.difficulty.hard': 'Hard', 'options.difficulty.hardcore': 'Hardcore',
  'deathScreen.title': 'You Died!', 'deathScreen.title.hardcore': 'Game Over!', 'deathScreen.respawn': 'Respawn', 'deathScreen.spectate': 'Spectate World', 'deathScreen.titleScreen': 'Title Screen', 'deathScreen.score.value': 'Score: %s', 'deathScreen.quit.confirm': 'Are you sure you want to quit?',
  'options.title': 'Options', 'options.fov': 'FOV', 'options.fov.min': 'Normal', 'options.fov.max': 'Quake Pro', 'options.online': 'Online...', 'options.skinCustomisation': 'Skin Customization...', 'options.sounds': 'Music & Sounds...', 'options.video': 'Video Settings...',
  'options.controls': 'Controls...', 'options.language': 'Language...', 'options.chat': 'Chat Settings...', 'options.resourcepack': 'Resource Packs...', 'options.accessibility': 'Accessibility Settings...', 'options.telemetry': 'Telemetry Data...', 'options.credits_and_attribution': 'Credits & Attribution...',
  'options.videoTitle': 'Video Settings', 'options.sounds.title': 'Music & Sound Options', 'options.chat.title': 'Chat Settings', 'options.accessibility.title': 'Accessibility Settings', 'options.language.title': 'Language', 'options.skinCustomisation.title': 'Skin Customization', 'options.mouse_settings.title': 'Mouse Settings',
  'options.on': 'ON', 'options.off': 'OFF', 'options.generic_value': '%s: %s', 'options.percent_value': '%s: %s%%', 'options.renderDistance': 'Render Distance', 'options.chunks': '%s Chunks', 'options.gamma': 'Brightness', 'options.gamma.min': 'Moody', 'options.gamma.max': 'Bright', 'options.gamma.default': 'Default',
  'options.guiScale': 'GUI Scale', 'options.guiScale.auto': 'Auto', 'options.ao': 'Smooth Lighting', 'options.sensitivity': 'Sensitivity', 'options.sensitivity.min': '*yawn*', 'options.sensitivity.max': 'HYPERSPEED!!!', 'options.viewBobbing': 'View Bobbing', 'options.renderClouds': 'Clouds',
  'options.clouds.fast': 'Fast', 'options.clouds.fancy': 'Fancy', 'options.mipmapLevels': 'Mipmap Levels', 'options.framerateLimit': 'Max Framerate', 'options.framerateLimit.max': 'Unlimited', 'options.framerate': '%s fps', 'options.fullscreen': 'Fullscreen',
  'options.particles': 'Particles', 'options.particles.all': 'All', 'options.particles.decreased': 'Decreased', 'options.particles.minimal': 'Minimal', 'options.attackIndicator': 'Attack Indicator', 'options.attack.crosshair': 'Crosshair', 'options.attack.hotbar': 'Hotbar',
  'options.graphics.preset': 'Preset', 'options.graphics.fast': 'Fast', 'options.graphics.fancy': 'Fancy', 'options.graphics.fabulous': 'Fabulous!', 'options.graphics.custom': 'Custom', 'options.cutoutLeaves': 'See-Through Leaves', 'options.vignette': 'Show Vignette',
  'options.video.display.header': 'Display', 'options.video.quality.header': 'Quality & Performance', 'options.video.preferences.header': 'Preferences', 'options.video.interface.header': 'Interface',
  'soundCategory.master': 'Master Volume', 'soundCategory.music': 'Music', 'soundCategory.record': 'Jukebox/Note Blocks', 'soundCategory.weather': 'Weather', 'soundCategory.block': 'Blocks', 'soundCategory.hostile': 'Hostile Mobs', 'soundCategory.neutral': 'Friendly Mobs', 'soundCategory.player': 'Players', 'soundCategory.ambient': 'Ambient/Environment', 'soundCategory.voice': 'Narrator/Voice', 'soundCategory.ui': 'UI',
  'options.showSubtitles': 'Closed Captions', 'controls.keybinds': 'Key Binds...', 'controls.keybinds.title': 'Key Binds', 'controls.reset': 'Reset', 'controls.resetAll': 'Reset Keys', 'options.mouse_settings': 'Mouse Settings...', 'options.invertMouse': 'Invert Mouse',
  'resourcePack.title': 'Select Resource Packs', 'pack.selected.title': 'Selected', 'pack.available.title': 'Available', 'stat.generalButton': 'General', 'stat.itemsButton': 'Items', 'stat.mobsButton': 'Mobs',
  'multiplayer.downloadingTerrain': 'Loading terrain...', 'connect.joining': 'Joining world...', 'createWorld.preparing': 'Preparing for world creation...', 'chat.queue': '[+%s pending line(s)]',
};
// ---------- GUI scale (Window.calculateScale on device pixels) ----------
const GUI = {
  vs: 2, cs: 2, W: 320, H: 240, max: 4,
  compute(setting) {
    const dpr = window.devicePixelRatio || 1; const fw = Math.floor(window.innerWidth * dpr), fh = Math.floor(window.innerHeight * dpr);
    let i = 1; while (i < fw && i < fh && fw / (i + 1) >= 320 && fh / (i + 1) >= 240) i++;
    this.max = i;
    const s = setting > 0 ? Math.min(setting, i) : i;
    this.vs = s; this.cs = s / dpr; this.W = Math.ceil(window.innerWidth / this.cs); this.H = Math.ceil(window.innerHeight / this.cs);
    return this.cs;
  },
};
// ---------- sprites ----------
const GSpr = {
  url(key) { return Assets.gui[key] ? VGUI.sprite(key) : null; },
  css(key) { const u = this.url(key); return u ? `url(${u})` : 'none'; },
};
// ---------- framework ----------
const MC = {
  cur: null, layer: null, bg: null, focusIdx: -1,
  // a screen definition: { name, build(ctx, data), bg: 'title'|'panorama'|'world'|'dirt'|'none', escape(data) }
  show(def, data) {
    const g = Game.instance; this.cur = def; this.data = data;
    UI.root.innerHTML = ''; UI.root.style.display = 'block';
    const scr = el('div', { class: 'screen mcs' });
    const bg = this.bg = el('div', { class: 'mcbg' }); scr.append(bg); this.paintBg(def.bg || 'panorama');
    const layer = this.layer = el('div', { class: 'gui' });
    layer.style.width = GUI.W + 'px'; layer.style.height = GUI.H + 'px'; layer.style.transform = `scale(${GUI.cs})`;
    scr.append(layer); UI.root.append(scr);
    this.tooltipEl = null; this.ticks = []; this.widgets = [];
    const ctx = this.ctx(layer);
    def.build.call(UI, ctx, data);
    this.fitTexts(layer);
    if (def.initFocus) { const f = layer.querySelector(def.initFocus); if (f) f.focus({ preventScroll: true }); }
    return layer;
  },
  rebuild() { if (this.cur && UI.mcScreen) { const a = document.activeElement; const id = a && a.dataset && a.dataset.fid; this.show(this.cur, this.data); if (id) { const f = this.layer.querySelector(`[data-fid="${id}"]`); if (f) f.focus({ preventScroll: true }); } } },
  // tile helpers
  tile(key, size) { const u = GSpr.url(key) || (Assets.gui[key] && VGUI.sprite(key)); return u ? `url(${u}) 0 0 / ${size}px ${size}px repeat` : null; },
  paintBg(kind) {
    const g = Game.instance; const bg = this.bg; bg.className = 'mcbg ' + kind; bg.innerHTML = ''; this.bgKind = kind;
    const blur = (g.settings.menuBlur ?? 5);
    if (kind === 'world') { // in-world menu: blurred game view + dark gradient (Screen.renderTransparentBackground)
      // a blurred still of the last frame (the world is paused behind these screens). A live CSS backdrop-filter over the
      // WebGL canvas flickers white on some GPUs (seen on macOS), so the blur is baked into a 2D canvas once.
      bg.style.backdropFilter = 'none'; bg.style.background = '#000';
      try {
        const src = g.canvas; const k = 0.25;
        // the canvas was resized (cleared) since the last frame: draw one now
        // (also when a frame was shown since the last copy: without a preserved drawing buffer it can only be read in the task that drew it)
        if (g.world && g.player && (g._renderedSize !== src.width + 'x' + src.height || !this._frame || this._frameN !== g._renderN)) g.render(1, performance.now());
        // keep a copy of the frame the menus opened over, reused while the world is not redrawn behind them
        if (!this._frame || this._frameN !== g._renderN) { const f = this._frame = document.createElement('canvas'); f.width = src.width; f.height = src.height; f.getContext('2d').drawImage(src, 0, 0); this._frameN = g._renderN; }
        const cv = document.createElement('canvas'); cv.className = 'mcsnap';
        cv.width = Math.max(1, Math.round(src.width * k)); cv.height = Math.max(1, Math.round(src.height * k));
        const x = cv.getContext('2d'); const r = blur * GUI.vs * 0.5 * k;
        if (r > 0) x.filter = `blur(${r}px)`;
        x.drawImage(this._frame, -2 * r, -2 * r, cv.width + 4 * r, cv.height + 4 * r);
        bg.append(cv);
      } catch (e) { }
      const sh = el('div', { class: 'mcshade' }); bg.append(sh);
      return;
    }
    if (kind === 'none') { bg.style.background = 'transparent'; return; }
    // panorama (out of world) + menu background tint
    Panorama.mount(bg, kind !== 'title' ? blur : 0);
    if (kind !== 'title') { const t = el('div', { class: 'mbgtile' }); const u = GSpr.url('menu_background'); t.style.background = u ? `url(${u}) 0 0 / ${32 * GUI.cs}px ${32 * GUI.cs}px repeat` : 'rgba(0,0,0,0.45)'; bg.append(t); }
  },
  fitTexts(root) {
    // vanilla scrolls labels that do not fit their button; we start a ping-pong marquee for those
    for (const s of root.querySelectorAll('.mcb > span, .mccyc > span, .mcs-slider > span > i')) {
      s.classList.remove('scroll'); const w = s.parentElement.clientWidth - (s.tagName === 'I' ? 0 : 4); const over = s.scrollWidth - w;
      if (over > 0) { s.classList.add('scroll'); s.style.setProperty('--over', -over + 'px'); s.style.animationDuration = Math.max(2, over / 10) + 's'; }
    }
  },
  ctx(layer) {
    const g = Game.instance; const self = this; let fid = 0;
    const place = (node, x, y, w, h, parent) => { node.style.left = x + 'px'; node.style.top = y + 'px'; if (w !== undefined) node.style.width = w + 'px'; if (h !== undefined) node.style.height = h + 'px'; (parent || layer).append(node); return node; };
    const tip = (node, text) => { if (!text) return; node.addEventListener('mouseenter', (e) => self.showTip(text, e)); node.addEventListener('mousemove', (e) => self.moveTip(e)); node.addEventListener('mouseleave', () => self.hideTip()); node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); self.showTip(text, { clientX: r.left, clientY: r.bottom + 4 }); }); node.addEventListener('blur', () => self.hideTip()); };
    const c = {
      W: GUI.W, H: GUI.H, layer, place, tip,
      text(x, y, s, o = {}) { const n = el('div', { class: 'mct' + (o.shadow === false ? ' ns' : '') + (o.cls ? ' ' + o.cls : '') }, s); if (o.color) { n.style.color = o.color; n.style.setProperty('--sh', shadowOf(o.color)); } if (o.center) { n.style.textAlign = 'center'; n.style.transform = 'translateX(-50%)'; } if (o.right) { n.style.transform = 'translateX(-100%)'; } if (o.w) { n.style.width = o.w + 'px'; n.style.whiteSpace = 'normal'; } return place(n, x, y, undefined, undefined, o.parent); },
      centered(y, s, o = {}) { return c.text(Math.floor(GUI.W / 2), y, s, Object.assign({ center: true }, o)); },
      button(x, y, w, h, label, fn, o = {}) {
        const b = el('button', { class: 'mcb' + (o.cls ? ' ' + o.cls : ''), 'data-fid': 'f' + (fid++) }, el('span', {}, label));
        // inactive buttons stay hoverable (for their explanation tooltip) but cannot be focused or pressed
        if (o.active === false) { b.classList.add('dis'); b.setAttribute('aria-disabled', 'true'); b.tabIndex = -1; }
        b.setActive = (on) => { b.classList.toggle('dis', !on); b.tabIndex = on ? 0 : -1; if (on) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); };
        b.addEventListener('click', (e) => { if (b.classList.contains('dis')) return; g.sound.play('ui.button.click', null, 0.25, 1, 'ui'); fn && fn(e, b); });
        if (o.tooltip) tip(b, o.tooltip); else if (o.why) tip(b, o.why);
        b.setLabel = (t) => { b.firstChild.textContent = t; };
        return place(b, x, y, w, h, o.parent);
      },
      // CycleButton: "Label: Value"; values: [{v, label}], get/set
      cycle(x, y, w, h, label, values, get, set, o = {}) {
        let idx = Math.max(0, values.findIndex(v => v.v === get()));
        const txt = () => o.valueOnly ? values[idx].label : Tr('options.generic_value', label, values[idx].label);
        const b = c.button(x, y, w, h, txt(), (e) => { if (o.locked) return; const dir = e && e.shiftKey ? -1 : 1; let n = idx; for (let k = 0; k < values.length; k++) { n = (n + dir + values.length) % values.length; if (!values[n].disabled) break; } idx = n; set(values[idx].v); b.setLabel(txt()); self.fitTexts(b.parentElement || layer); o.after && o.after(values[idx].v); if (o.tipFor) { self.hideTip(); } }, o);
        b.classList.add('mccyc');
        if (o.tipFor) tip(b, () => o.tipFor(values[idx].v));
        return b;
      },
      onOff(x, y, w, h, label, get, set, o = {}) { return c.cycle(x, y, w, h, label, [{ v: false, label: Tr('options.off') }, { v: true, label: Tr('options.on') }], () => !!get(), set, o); },
      // AbstractSliderButton: sprite track + 8x20 handle, drag / arrows, snaps to steps
      slider(x, y, w, h, label, min, max, step, get, set, fmt, o = {}) {
        const n = el('div', { class: 'mcs-slider', tabindex: 0, 'data-fid': 'f' + (fid++) }); const hd = el('div', { class: 'hd' }); const sp = el('span', {}); const tx = el('i', {}); sp.append(tx); n.append(hd, sp);
        let val = get();
        const snap = (v) => clamp(Math.round((v - min) / step) * step + min, min, max);
        const upd = () => { const f = max > min ? (val - min) / (max - min) : 0; hd.style.left = Math.round(f * (w - 8)) + 'px'; const nt = fmt ? fmt(val) : Tr('options.generic_value', label, val); if (tx.textContent !== nt) { tx.textContent = nt; if (n.isConnected) self.fitTexts(n); } };
        const apply = (v, final) => { const nv = snap(v); if (nv !== val || final) { val = nv; set(val, final); upd(); } };
        n.addEventListener('mousedown', (e) => {
          if (o.active === false) return; e.preventDefault(); n.focus({ preventScroll: true });
          const r = n.getBoundingClientRect(); const toV = (cx) => min + clamp((cx - r.left) / r.width * w - 4, 0, w - 8) / (w - 8) * (max - min);
          apply(toV(e.clientX)); const mv = (ev) => apply(toV(ev.clientX)); const up = (ev) => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); apply(toV(ev.clientX), true); g.sound.play('ui.button.click', null, 0.25, 1, 'ui'); };
          document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        });
        n.addEventListener('keydown', (e) => { if (o.active === false) return; if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); apply(val + (e.code === 'ArrowLeft' ? -step : step), true); } });
        if (o.active === false) { n.classList.add('dis'); if (o.why) tip(n, o.why); } else if (o.tooltip) tip(n, o.tooltip);
        n.refresh = () => { val = get(); upd(); };
        upd(); return place(n, x, y, w, h, o.parent);
      },
      edit(x, y, w, h, value, onInput, o = {}) {
        const n = el('input', { class: 'mce', value: value || '', maxlength: o.max || 32, spellcheck: 'false', autocomplete: 'off', 'data-fid': 'f' + (fid++) });
        if (o.hint) n.placeholder = o.hint;
        n.addEventListener('input', () => onInput && onInput(n.value));
        n.addEventListener('keydown', (e) => { if (e.code === 'Enter' && o.enter) { e.preventDefault(); o.enter(n.value); } });
        if (o.active === false) n.disabled = true;
        return place(n, x, y, w, h, o.parent);
      },
      icon(x, y, w, h, key, fn, o = {}) {
        const b = c.button(x, y, w, h, '', fn, o); b.classList.add('mci'); const u = GSpr.url(key);
        const im = el('i', {}); if (u) im.style.backgroundImage = `url(${u})`; else im.textContent = o.alt || '?';
        if (o.iconSize) { im.style.width = o.iconSize + 'px'; im.style.height = o.iconSize + 'px'; }
        b.append(im); return b;
      },
      img(x, y, w, h, key, o = {}) { const n = el('div', { class: 'mcimg' }); const u = typeof key === 'string' && key.startsWith('data:') ? key : GSpr.url(key); if (u) n.style.backgroundImage = `url(${u})`; return place(n, x, y, w, h, o.parent); },
      // scrollable list region with vanilla list background, separators and scrollbar
      scroll(x, y, w, h, contentH, o = {}) {
        const box = el('div', { class: 'mclist' + (UI.inWorld() ? ' iw' : '') }); place(box, x, y, w, h, o.parent);
        const inner = el('div', { class: 'mcli' }); box.append(inner); inner.style.height = contentH + 'px';
        const bar = el('div', { class: 'mcsb' }), knob = el('div', { class: 'mcsk' }); bar.append(knob);
        const sbx = o.sbx !== undefined ? o.sbx : w - 6; place(bar, sbx, 0, 6, h, box);
        let off = o.offset || 0; const maxOff = Math.max(0, contentH - h);
        const upd = () => { off = clamp(off, 0, maxOff); inner.style.transform = `translateY(${-off}px)`; bar.style.display = maxOff > 0 ? 'block' : 'none'; const kh = Math.max(32, Math.round(h * h / Math.max(contentH, 1))); knob.style.height = Math.min(h, kh) + 'px'; knob.style.top = (maxOff ? Math.round(off / maxOff * (h - Math.min(h, kh))) : 0) + 'px'; o.onScroll && o.onScroll(off); };
        box.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); off += Math.sign(e.deltaY) * (o.step || 18); upd(); }, { passive: false });
        knob.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); const y0 = e.clientY, o0 = off; const kh = knob.clientHeight; const mv = (ev) => { off = o0 + (ev.clientY - y0) / GUI.cs * maxOff / Math.max(1, h - kh); upd(); }; const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); });
        box.scrollToShow = (y0, y1) => { if (y0 < off) off = y0; else if (y1 > off + h) off = y1 - h; upd(); };
        box.inner = inner; box.getOffset = () => off; upd();
        // keep keyboard focus visible inside the list
        inner.addEventListener('focusin', (e) => { const t = e.target; const top = parseFloat(t.style.top || (t.parentElement && t.parentElement.style.top) || 0); box.scrollToShow(top, top + (t.offsetHeight || 20)); });
        return box;
      },
      // header/footer separators of HeaderAndFooterLayout
      separators(top, bottom) {
        const iw = UI.inWorld(); const hs = GSpr.url(iw ? 'inworld_header_separator' : 'header_separator'), fs = GSpr.url(iw ? 'inworld_footer_separator' : 'footer_separator');
        if (top !== null) { const a = el('div', { class: 'mcsep' }); if (hs) a.style.backgroundImage = `url(${hs})`; else a.style.background = 'rgba(0,0,0,0.6)'; place(a, 0, top - 2, GUI.W, 2); }
        if (bottom !== null) { const b2 = el('div', { class: 'mcsep' }); if (fs) b2.style.backgroundImage = `url(${fs})`; else b2.style.background = 'rgba(255,255,255,0.25)'; place(b2, 0, bottom, GUI.W, 2); }
      },
      listBg(y0, y1) { const n = el('div', { class: 'mclbg' + (UI.inWorld() ? ' iw' : '') }); const u = GSpr.url(UI.inWorld() ? 'inworld_menu_list_background' : 'menu_list_background'); if (u) n.style.backgroundImage = `url(${u})`; return place(n, 0, y0, GUI.W, y1 - y0); },
      // TabNavigationBar
      tabs(y, names, cur, onPick, w = GUI.W) {
        const tw = Math.min(130, Math.floor((Math.min(w, 400) - 0) / names.length)); const x0 = Math.floor((GUI.W - tw * names.length) / 2);
        const hb = el('div', { class: 'mctabbg' }); const u = GSpr.url('tab_header_background'); if (u) hb.style.backgroundImage = `url(${u})`; place(hb, 0, 0, GUI.W, 24);
        names.forEach((nm, i) => { const t = c.button(x0 + i * tw, y, tw, 24, nm, () => onPick(i), { cls: 'mctab' + (i === cur ? ' sel' : '') }); });
        self.tabNav = { n: names.length, cur, pick: onPick, owner: self.cur }; // Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+1..9 (TabNavigationBar)
      },
      tick(fn) { self.ticks.push(fn); },
    };
    return c;
  },
  // ---------- tooltips (sprite tooltip/background + tooltip/frame) ----------
  showTip(text, e) {
    this.hideTip(); const s = typeof text === 'function' ? text() : text; if (!s) return;
    const lines = Array.isArray(s) ? s : String(s).split('\n');
    const t = this.tooltipEl = el('div', { class: 'mctip' }); const body = el('div', { class: 'tb' });
    for (const L of lines) { const d = el('div', {}, typeof L === 'string' ? L : L.text); if (L.color) { d.style.color = L.color; d.style.setProperty('--sh', shadowOf(L.color)); } body.append(d); }
    t.append(el('div', { class: 'tbg' }), el('div', { class: 'tfr' }), body);
    (this.layer || document.body).append(t); this.moveTip(e);
  },
  moveTip(e) {
    const t = this.tooltipEl; if (!t || !this.layer) return;
    const r = this.layer.getBoundingClientRect(); let x = (e.clientX - r.left) / GUI.cs + 12, y = (e.clientY - r.top) / GUI.cs - 12;
    const w = t.offsetWidth, h = t.offsetHeight; if (x + w > GUI.W - 4) x = Math.max(4, x - 28 - w); if (y + h > GUI.H - 4) y = GUI.H - 4 - h; if (y < 4) y = 4;
    t.style.left = Math.round(x) + 'px'; t.style.top = Math.round(y) + 'px';
  },
  hideTip() { if (this.tooltipEl) { this.tooltipEl.remove(); this.tooltipEl = null; } },
  // ---------- keyboard navigation (Tab / arrows like the Java client's focus navigation) ----------
  focusables() { return this.layer ? [...this.layer.querySelectorAll('button, input, [tabindex]')].filter(n => !n.disabled && n.tabIndex >= 0 && !n.classList.contains('dis') && n.offsetParent !== null) : []; },
  navigate(dir) {
    const list = this.focusables(); if (!list.length) return;
    const a = document.activeElement; const cur = list.indexOf(a);
    if (cur < 0) { list[0].focus({ preventScroll: true }); return; }
    if (dir === 'next' || dir === 'prev') { const n = list[(cur + (dir === 'next' ? 1 : list.length - 1)) % list.length]; n.focus({ preventScroll: true }); return; }
    const r0 = a.getBoundingClientRect(); const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bd = Infinity;
    for (const n of list) {
      if (n === a) continue; const r = n.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const dx = x - cx, dy = y - cy;
      const ok = dir === 'up' ? dy < -2 : dir === 'down' ? dy > 2 : dir === 'left' ? dx < -2 : dx > 2; if (!ok) continue;
      const main = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx), cross = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      const d = main + cross * 2.5; if (d < bd) { bd = d; best = n; }
    }
    if (best) best.focus({ preventScroll: true });
  },
};
function shadowOf(col) { // vanilla text shadow = colour * 0.25
  const c = document.createElement('canvas').getContext('2d'); c.fillStyle = col; const h = c.fillStyle; if (h[0] !== '#') return '#3f3f3f';
  const v = parseInt(h.slice(1), 16); const r = ((v >> 16) & 255) >> 2, g = ((v >> 8) & 255) >> 2, b = (v & 255) >> 2; return `rgb(${r},${g},${b})`;
}
// ---------- title panorama: six cube faces in a CSS 3D cube (PanoramaRenderer: pitch 10 deg, slow yaw spin) ----------
const Panorama = {
  faces: null, // [6] data URLs (pack panorama if real, else captured from the player's last world)
  spin: 0, last: 0, node: null, raf: 0,
  available() { return !!(this.faces && this.faces.every(Boolean)); },
  mount(bg, blur) {
    const g = Game.instance;
    if (!this.available()) { const f = el('div', { class: 'panofb' }); bg.append(f); return; }
    const wrap = el('div', { class: 'pano' }); const cube = el('div', { class: 'cube' }); wrap.append(cube);
    const P = 1000; // perspective distance (px); face size 2P
    wrap.style.perspective = P + 'px';
    const T = [`translateZ(${-P}px)`, `rotateY(-90deg) translateZ(${-P}px)`, `rotateY(180deg) translateZ(${-P}px)`, `rotateY(90deg) translateZ(${-P}px)`, `rotateX(-90deg) translateZ(${-P}px)`, `rotateX(90deg) translateZ(${-P}px)`];
    this.faces.forEach((u, i) => { const f = el('div', { class: 'face' }); f.style.backgroundImage = `url(${u})`; f.style.width = f.style.height = 2 * P + 'px'; f.style.left = f.style.top = -P + 'px'; f.style.transform = T[i]; cube.append(f); });
    if (blur > 0) wrap.style.filter = `blur(${blur * GUI.cs * 0.5}px)`;
    bg.append(wrap); const ov = GSpr.url('panorama_overlay'); if (ov) { const o = el('div', { class: 'panoov' }); o.style.backgroundImage = `url(${ov})`; bg.append(o); }
    this.node = { wrap, cube };
    const fovScale = () => { const h = window.innerHeight; const fpx = h / 2 / Math.tan(85 / 2 * Math.PI / 180); wrap.style.perspective = fpx + 'px'; return fpx; };
    const step = (t) => {
      if (!this.node || !wrap.isConnected) { this.node = null; return; }
      const dt = this.last ? Math.min(100, t - this.last) : 0; this.last = t;
      this.spin = (this.spin + dt / 50 * 0.1 * (g.settings.panoramaSpeed ?? 1)) % 360;
      const fpx = fovScale(); const k = fpx / P; cube.style.transform = `translateZ(${fpx}px) scale3d(${k},${k},${k}) rotateX(-10deg) rotateY(${this.spin}deg)`;
      this.raf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(step);
  },
};
