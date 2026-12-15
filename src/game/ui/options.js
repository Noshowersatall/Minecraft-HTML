// ===== Options screens (OptionsScreen and its sub-screens), statistics, key binds, language, resource packs =====
Object.assign(DEFAULT_SETTINGS, {
  showFps: false, graphicsPreset: 'fancy', maxFps: 260, inactivityFpsLimit: 'afk', cloudsMode: 'fast', cloudDistance: 12, particles: 'all', textureFiltering: 'none', maxAnisotropy: 2,
  entityDistance: 1, weatherRadius: 10, vignette: true, attackIndicator: 'crosshair', autosaveIndicator: true,
  catRecord: 1, catWeather: 1, catBlock: 1, catHostile: 1, catNeutral: 1, catPlayer: 1, catAmbient: 1, catVoice: 1, catUi: 1, musicFrequency: 'default', musicToast: 'pauseMenuAndToast', showSubtitles: false,
  toggleCrouch: false, toggleSprint: false, sprintWindow: 7, invertMouseX: false, mouseWheelSensitivity: 1, discreteScroll: false, rawInput: true, keys: {},
  chatVisibility: 'full', chatColors: true, chatOpacity: 1, textBgOpacity: 0.5, chatScale: 1, chatLineSpacing: 0, chatWidth: 1, chatHeightFocused: 1, chatHeightUnfocused: 0.4436, autoSuggest: true, reducedDebugInfo: false, chatDrafts: false,
  menuBlur: 5, textBackground: 'chat', notificationTime: 1, screenEffectScale: 1, fovEffectScale: 1, damageTilt: 1, glintSpeed: 0.5, glintStrength: 0.75, hideLightningFlash: false, panoramaSpeed: 1, hideSplashTexts: false, highContrastOutline: false,
  skin: { hat: true, jacket: true, left_sleeve: true, right_sleeve: true, left_pants_leg: true, right_pants_leg: true }, lang: 'en_us',
});
// lighter starting settings for laptops (made for a Mac): 30 fps, Fast graphics, shorter view distance, and the world
// drawn at half the Retina pixel density (the same sharpness as a non-Retina screen). Everything stays adjustable.
const PERF_DEFAULTS = { maxFps: 30, renderDistance: 6, simulationDistance: 5, graphicsPreset: 'fast', fancyLeaves: false, particles: 'decreased', weatherRadius: 5, cloudsMode: 'fast', cloudDistance: 8, entityDistance: 0.75, resScale: 0.5 };
Object.assign(DEFAULT_SETTINGS, PERF_DEFAULTS, { perfDefaults: 1 });
const OPT_W = 310;
// OptionsSubScreen: header 33 px with the title, scrolling OptionsList (rows of 25 px), footer with Done
function optionsScreen(c, d, title, rows, opts = {}) {
  const W = c.W, H = c.H; const cx = Math.floor(W / 2); const g = Game.instance;
  c.centered(13, title);
  c.listBg(33, H - 33); c.separators(33, H - 33);
  const RH = 25; const sb = c.scroll(0, 33, W, H - 66, rows.length * RH + 8, { sbx: cx + 160, offset: d.scroll || 0, onScroll: (o) => d.scroll = o });
  rows.forEach((row, i) => {
    const y = 4 + i * RH;
    if (row.header) { c.text(cx, y + 7, row.header, { center: true, parent: sb.inner }); return; }
    const items = Array.isArray(row) ? row : [row];
    if (items.length === 1 && !items[0].half) mk(items[0], cx - 155, y, OPT_W);
    else items.forEach((it, k) => it && mk(it, k === 0 ? cx - 155 : cx + 5, y, 150));
  });
  function mk(it, x, y, w) { const o = Object.assign({ parent: sb.inner }, it.o || {}); it.make(c, x, y, w, o); }
  const done = c.button(cx - 100, H - 27, 200, 20, Tr('gui.done'), () => { g.saveSettings(); (opts.back || (() => UI.open('options', d)))(); });
  return sb;
}
// option factories: each returns { make(c, x, y, w, o) }
const S = () => Game.instance.settings;
const changed = (fn) => () => { fn && fn(); Game.instance.saveSettings(); };
const OPT = {
  onoff: (label, key, after, o) => ({ o, make: (c, x, y, w, oo) => c.onOff(x, y, w, 20, label, () => S()[key], (v) => { S()[key] = v; after && after(v); Game.instance.saveSettings(); }, oo) }),
  cycle: (label, key, values, after, o) => ({ o, make: (c, x, y, w, oo) => c.cycle(x, y, w, 20, label, values, () => S()[key], (v) => { S()[key] = v; after && after(v); Game.instance.saveSettings(); }, oo) }),
  slider: (label, key, min, max, step, fmt, after, o) => ({ o, make: (c, x, y, w, oo) => c.slider(x, y, w, 20, label, min, max, step, () => S()[key], (v, fin) => { S()[key] = v; after && after(v, fin); if (fin) Game.instance.saveSettings(); }, (v) => fmt ? fmt(v) : Tr('options.generic_value', label, v), oo) }),
  button: (label, fn, o) => ({ o, make: (c, x, y, w, oo) => c.button(x, y, w, 20, label, fn, oo) }),
  off: (label, why, value) => ({ make: (c, x, y, w, oo) => c.button(x, y, w, 20, value !== undefined ? Tr('options.generic_value', label, value) : label, null, Object.assign({}, oo, { active: false, why })) }),
};
const pct = (label) => (v) => v <= 0 ? Tr('options.generic_value', label, Tr('options.off')) : Tr('options.percent_value', label, Math.round(v * 100));
const NA = 'Not available in this browser recreation.';
const markCustom = () => { S().graphicsPreset = 'custom'; };
const remesh = () => { const g = Game.instance; g.applySettings(); g.remeshAll(); };
// ---------- Options ----------
const OPTION_SCREENS = {};
OPTION_SCREENS.options = {
  bg: 'auto',
  escape(d) { Game.instance.saveSettings(); UI.backToMenu(); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2); const s = g.settings;
    c.centered(13, Tr('options.title'));
    const y0 = Math.max(42, Math.floor((H - 61 - 33) / 2) - 70 + 61 - 20);
    c.slider(cx - 155, y0 - 26, 150, 20, Tr('options.fov'), 30, 110, 1, () => s.fov, (v, fin) => { s.fov = v; if (fin) g.saveSettings(); }, (v) => Tr('options.generic_value', Tr('options.fov'), v === 70 ? Tr('options.fov.min') : v === 110 ? Tr('options.fov.max') : v));
    if (this.inWorld()) {
      const w = g.world; const locked = !!w.meta.difficultyLocked || !!w.meta.hardcore;
      const names = ['peaceful', 'easy', 'normal', 'hard'];
      if (w.meta.hardcore) c.button(cx + 5, y0 - 26, 150, 20, Tr('options.generic_value', Tr('options.difficulty'), Tr('options.difficulty.hardcore')), null, { active: false });
      else c.cycle(cx + 5, y0 - 26, 130, 20, Tr('options.difficulty'), names.map((n, i) => ({ v: i, label: Tr('options.difficulty.' + n) })), () => w.difficulty, (v) => { w.difficulty = v; w.meta.difficulty = v; }, { active: !locked, tipFor: (v) => Tr('options.difficulty.' + names[v] + '.info') });
      if (!w.meta.hardcore) c.icon(cx + 135, y0 - 26, 20, 20, locked ? 'w_locked' : 'w_unlocked', () => {
        if (locked) return;
        UI.open('confirm', { title: Tr('difficulty.lock.title'), msg: Tr('difficulty.lock.question', Tr('options.difficulty.' + names[w.difficulty])), onYes: () => { w.meta.difficultyLocked = true; UI.open('options', d); }, onNo: () => UI.open('options', d) });
      }, { iconSize: 20, tooltip: locked ? 'Difficulty is locked' : Tr('difficulty.lock.title'), active: !locked, alt: locked ? '\u{1F512}' : '\u{1F513}' });
    } else c.button(cx + 5, y0 - 26, 150, 20, Tr('options.online'), null, { active: false, why: 'Online options apply to multiplayer, which is not available.' });
    const L = [[Tr('options.skinCustomisation'), 'skin'], [Tr('options.sounds'), 'sounds'], [Tr('options.video'), 'video'], [Tr('options.controls'), 'controls'], [Tr('options.language'), 'language'], [Tr('options.chat'), 'chat'], [Tr('options.resourcepack'), 'packs'], [Tr('options.accessibility'), 'accessibility'], [Tr('options.telemetry'), null], [Tr('options.credits_and_attribution'), 'credits']];
    L.forEach(([lbl, scr], i) => { const x = i % 2 ? cx + 5 : cx - 155, y = y0 + 4 + Math.floor(i / 2) * 24; if (scr) c.button(x, y, 150, 20, lbl, () => UI.open(scr, { from: 'options' })); else c.button(x, y, 150, 20, lbl, null, { active: false, why: 'This recreation collects no telemetry data.' }); });
    c.separators(null, H - 33);
    c.button(cx - 100, H - 27, 200, 20, Tr('gui.done'), () => { g.saveSettings(); UI.backToMenu(); });
  },
};
OPTION_SCREENS.video = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('options'); },
  build(c, d) {
    const g = this.game(); const s = g.settings; const H = (k) => ({ header: Tr(k) });
    const presets = ['fast', 'fancy', 'fabulous', 'custom'].map(v => ({ v, label: Tr('options.graphics.' + v), disabled: v === 'custom' || v === 'fabulous' }));
    const applyPreset = (v) => { if (v === 'custom') return; s.fancyLeaves = v !== 'fast'; s.cloudsMode = 'fast'; s.clouds = true; s.particles = v === 'fast' ? 'decreased' : 'all'; s.smoothLighting = true; s.mipmaps = 4; s.entityDistance = 1; s.weatherRadius = v === 'fast' ? 5 : 10; remesh(); g.renderer.buildTextureArray(); UI.open('video', d); };
    const fs = !!document.fullscreenElement;
    const rows = [
      H('options.video.display.header'),
      [{ make: (c2, x, y, w, o) => c2.onOff(x, y, w, 20, Tr('options.fullscreen'), () => !!document.fullscreenElement, (v) => { try { if (v) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) { } }, o) }, OPT.off(Tr('options.vsync') === 'options.vsync' ? 'VSync' : Tr('options.vsync'), 'The browser always synchronises to the display.', Tr('options.on'))],
      [OPT.slider(Tr('options.framerateLimit'), 'maxFps', 10, 260, 10, (v) => Tr('options.generic_value', Tr('options.framerateLimit'), v >= 260 ? Tr('options.framerateLimit.max') : Tr('options.framerate', v))),
        OPT.cycle(Tr('options.inactivityFpsLimit') === 'options.inactivityFpsLimit' ? 'Reduce FPS when' : Tr('options.inactivityFpsLimit'), 'inactivityFpsLimit', [{ v: 'minimized', label: Tr('options.inactivityFpsLimit.minimized') }, { v: 'afk', label: Tr('options.inactivityFpsLimit.afk') }])],
      [OPT.slider(Tr('options.guiScale'), 'guiScale', 0, Math.max(1, GUI.max), 1, (v) => Tr('options.generic_value', Tr('options.guiScale'), v === 0 ? Tr('options.guiScale.auto') : v), (v, fin) => { if (fin) g.onResize(true); }),
        OPT.slider(Tr('options.gamma'), 'gamma', 0, 1, 0.01, (v) => Tr('options.generic_value', Tr('options.gamma'), v === 0 ? Tr('options.gamma.min') : v === 1 ? Tr('options.gamma.max') : v === 0.5 ? Tr('options.gamma.default') : '+' + Math.round(v * 100) + '%'))],
      [OPT.slider('Render Resolution', 'resScale', 0.25, 1, 0.05, (v) => 'Render Resolution: ' + Math.round(v * 100) + '%', () => g.applySettings(), { tooltip: 'Not a Java Edition option: renders the world at a lower resolution for speed.' })],
      H('options.video.quality.header'),
      [OPT.cycle(Tr('options.graphics.preset'), 'graphicsPreset', presets, applyPreset, { tooltip: Tr('options.graphics.preset.tooltip') !== 'options.graphics.preset.tooltip' ? Tr('options.graphics.preset.tooltip') : null })],
      [OPT.slider(Tr('options.renderDistance'), 'renderDistance', 2, 32, 1, (v) => Tr('options.generic_value', Tr('options.renderDistance'), Tr('options.chunks', v))),
        OPT.slider(Tr('options.simulationDistance') === 'options.simulationDistance' ? 'Simulation Distance' : Tr('options.simulationDistance'), 'simulationDistance', 5, 12, 1, (v) => (Tr('options.simulationDistance') === 'options.simulationDistance' ? 'Simulation Distance' : Tr('options.simulationDistance')) + ': ' + Tr('options.chunks', v))],
      [OPT.slider('Generation Distance', 'genExtra', 0, 6, 1, (v) => 'Generation Distance: ' + (v === 0 ? 'Render only' : 'Render +' + v), null, { tooltip: 'Not a Java Edition option: how many chunks beyond the render distance are generated in advance. Higher values make fast travel smoother but use more memory.' })],
      [OPT.onoff(Tr('options.ao'), 'smoothLighting', () => { markCustom(); remesh(); }), OPT.off(Tr('options.biomeBlendRadius') === 'options.biomeBlendRadius' ? 'Biome Blend' : Tr('options.biomeBlendRadius'), 'Biome colours are not blended between columns in this recreation.', Tr('options.off'))],
      [OPT.cycle(Tr('options.renderClouds'), 'cloudsMode', [{ v: 'fancy', label: Tr('options.clouds.fancy'), disabled: true }, { v: 'fast', label: Tr('options.clouds.fast') }, { v: 'off', label: Tr('options.off') }], (v) => { s.clouds = v !== 'off'; markCustom(); }, { tooltip: 'Fancy (3D) clouds are not implemented; clouds are drawn as the flat Fast layer.' }),
        OPT.slider(Tr('options.renderCloudsDistance') === 'options.renderCloudsDistance' ? 'Cloud Distance' : Tr('options.renderCloudsDistance'), 'cloudDistance', 2, 32, 1, (v) => Tr('options.generic_value', Tr('options.renderCloudsDistance'), Tr('options.chunks', v)))],
      [OPT.cycle(Tr('options.particles'), 'particles', ['all', 'decreased', 'minimal'].map(v => ({ v, label: Tr('options.particles.' + v) })), markCustom),
        OPT.slider(Tr('options.mipmapLevels'), 'mipmaps', 0, 4, 1, (v) => Tr('options.generic_value', Tr('options.mipmapLevels'), v === 0 ? Tr('options.off') : v), (v, fin) => { if (fin) { markCustom(); g.applySettings(); g.renderer.buildTextureArray(); } })],
      [OPT.cycle(Tr('options.textureFiltering'), 'textureFiltering', [{ v: 'none', label: Tr('options.textureFiltering.none') }, { v: 'rgss', label: Tr('options.textureFiltering.rgss'), disabled: true }, { v: 'anisotropic', label: Tr('options.textureFiltering.anisotropic') }], () => { markCustom(); g.renderer.applyFiltering && g.renderer.applyFiltering(); }),
        OPT.slider(Tr('options.maxAnisotropy'), 'maxAnisotropy', 1, 3, 1, (v) => Tr('options.generic_value', Tr('options.maxAnisotropy'), (1 << v) + 'x'), (v, fin) => { if (fin) g.renderer.applyFiltering && g.renderer.applyFiltering(); })],
      [OPT.onoff(Tr('options.cutoutLeaves'), 'fancyLeaves', () => { markCustom(); remesh(); g.renderer.buildTextureArray(); }), OPT.off(Tr('options.improvedTransparency') === 'options.improvedTransparency' ? 'Improved Transparency' : Tr('options.improvedTransparency'), NA, Tr('options.off'))],
      [OPT.off(Tr('options.entityShadows'), 'Entity shadows are not rendered by this recreation.', Tr('options.off')), OPT.slider(Tr('options.entityDistanceScaling'), 'entityDistance', 0.5, 5, 0.25, (v) => Tr('options.percent_value', Tr('options.entityDistanceScaling'), Math.round(v * 100)), markCustom)],
      [OPT.slider(Tr('options.weatherRadius'), 'weatherRadius', 3, 10, 1, (v) => Tr('options.generic_value', Tr('options.weatherRadius'), Tr('options.blocks', v)), markCustom), OPT.off(Tr('options.chunkFade'), 'Chunks appear without fading.', Tr('options.chunkFade.none'))],
      [OPT.off(Tr('options.prioritizeChunkUpdates'), 'Chunks are built on the main thread as they become ready.', Tr('options.prioritizeChunkUpdates.none'))],
      H('options.video.preferences.header'),
      [OPT.onoff(Tr('options.vignette'), 'vignette'), OPT.cycle(Tr('options.attackIndicator'), 'attackIndicator', [{ v: 'crosshair', label: Tr('options.attack.crosshair') }, { v: 'hotbar', label: Tr('options.attack.hotbar') }, { v: 'off', label: Tr('options.off') }])],
      [OPT.onoff(Tr('options.autosaveIndicator'), 'autosaveIndicator'), OPT.onoff('Show FPS', 'showFps', null, { tooltip: 'Not a Java Edition option: shows the frame rate in the corner (F3 also shows it).' })],
    ];
    optionsScreen(c, d, Tr('options.videoTitle'), rows, { back: () => UI.open('options') });
  },
};
OPTION_SCREENS.sounds = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('options'); },
  build(c, d) {
    const g = this.game();
    const vol = (cat, key) => OPT.slider(Tr('soundCategory.' + cat), key, 0, 1, 0.01, pct(Tr('soundCategory.' + cat)), () => { g.sound.applyVolumes(); if (key === 'volume') g.sound.setVolume(g.settings.volume); });
    const rows = [
      vol('master', 'volume'),
      [vol('music', 'music'), vol('record', 'catRecord')], [vol('weather', 'catWeather'), vol('block', 'catBlock')], [vol('hostile', 'catHostile'), vol('neutral', 'catNeutral')], [vol('player', 'catPlayer'), vol('ambient', 'catAmbient')], [vol('voice', 'catVoice'), vol('ui', 'catUi')],
      [OPT.cycle(Tr('options.music_frequency'), 'musicFrequency', ['default', 'frequent', 'constant'].map(v => ({ v, label: Tr('options.music_frequency.' + v) }))),
        OPT.cycle(Tr('options.musicToast'), 'musicToast', [{ v: 'never', label: Tr('options.musicToast.never') }, { v: 'pauseMenu', label: Tr('options.musicToast.pauseMenu') }, { v: 'pauseMenuAndToast', label: Tr('options.musicToast.pauseMenuAndToast') }])],
      [OPT.onoff(Tr('options.showSubtitles'), 'showSubtitles'), OPT.off(Tr('options.directionalAudio'), 'Positional audio uses stereo panning; HRTF is not available.', Tr('options.off'))],
      [OPT.off(Tr('options.audioDevice'), 'The browser chooses the audio output device.', Tr('options.audioDevice.default'))],
    ];
    optionsScreen(c, d, Tr('options.sounds.title'), rows, { back: () => UI.open('options') });
  },
};
OPTION_SCREENS.controls = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('options'); },
  build(c, d) {
    const hold = [{ v: false, label: Tr('options.key.hold') }, { v: true, label: Tr('options.key.toggle') }];
    const rows = [
      [OPT.button(Tr('options.mouse_settings'), () => UI.open('mouse')), OPT.button(Tr('controls.keybinds'), () => UI.open('keybinds'))],
      [OPT.cycle(Tr('key.sneak'), 'toggleCrouch', hold), OPT.cycle(Tr('key.sprint'), 'toggleSprint', hold)],
      [OPT.off(Tr('options.autoJump'), 'Auto-Jump is not implemented.', Tr('options.off')), OPT.off(Tr('options.operatorItemsTab'), 'Operator items (command blocks, etc.) are not in this game.', Tr('options.off'))],
      [OPT.slider(Tr('options.sprintWindow'), 'sprintWindow', 0, 10, 1, (v) => Tr('options.generic_value', Tr('options.sprintWindow'), v === 0 ? Tr('options.off') : v + ' ticks')), OPT.off(Tr('options.rotateWithMinecart'), 'The camera does not rotate with minecarts.', Tr('options.off'))],
    ];
    optionsScreen(c, d, Tr('controls.title') === 'controls.title' ? 'Controls' : Tr('controls.title'), rows, { back: () => UI.open('options') });
  },
};
OPTION_SCREENS.mouse = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('controls'); },
  build(c, d) {
    const sens = (v) => Tr('options.generic_value', Tr('options.sensitivity'), v === 0 ? Tr('options.sensitivity.min') : v === 1 ? Tr('options.sensitivity.max') : Math.round(v * 200) + '%');
    const rows = [
      [OPT.slider(Tr('options.sensitivity'), 'sensitivity', 0, 1, 0.005, sens), OPT.onoff(Tr('options.invertMouseX'), 'invertMouseX')],
      [OPT.onoff(Tr('options.invertMouseY'), 'invertMouse'), OPT.slider(Tr('options.mouseWheelSensitivity'), 'mouseWheelSensitivity', 0.01, 10, 0.01, (v) => Tr('options.generic_value', Tr('options.mouseWheelSensitivity'), v.toFixed(2)))],
      [OPT.onoff(Tr('options.discrete_mouse_scroll'), 'discreteScroll'), OPT.onoff(Tr('options.rawMouseInput'), 'rawInput', null, { tooltip: 'Uses unadjusted (raw) pointer movement when the browser supports it.' })],
      [OPT.off(Tr('options.touchscreen'), NA, Tr('options.off')), OPT.off(Tr('options.allowCursorChanges'), NA, Tr('options.on'))],
    ];
    optionsScreen(c, d, Tr('options.mouse_settings.title'), rows, { back: () => UI.open('controls') });
  },
};
OPTION_SCREENS.chat = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('options'); },
  build(c, d) {
    const px = (lbl, base) => (v) => Tr('options.pixel_value', lbl, Math.round(v * base));
    const rows = [
      [OPT.cycle(Tr('options.chat.visibility'), 'chatVisibility', ['full', 'system', 'hidden'].map(v => ({ v, label: Tr('options.chat.visibility.' + v) }))), OPT.onoff(Tr('options.chat.color'), 'chatColors')],
      [OPT.off(Tr('options.chat.links'), 'Chat links are not supported.', Tr('options.off')), OPT.off(Tr('options.chat.links.prompt'), 'Chat links are not supported.', Tr('options.off'))],
      [OPT.slider(Tr('options.chat.opacity'), 'chatOpacity', 0.1, 1, 0.01, (v) => Tr('options.percent_value', Tr('options.chat.opacity'), Math.round(v * 90 + 10))), OPT.slider(Tr('options.accessibility.text_background_opacity'), 'textBgOpacity', 0, 1, 0.01, (v) => Tr('options.percent_value', Tr('options.accessibility.text_background_opacity'), Math.round(v * 100)))],
      [OPT.slider(Tr('options.chat.scale'), 'chatScale', 0, 1, 0.01, pct(Tr('options.chat.scale'))), OPT.slider(Tr('options.chat.line_spacing'), 'chatLineSpacing', 0, 1, 0.01, (v) => Tr('options.percent_value', Tr('options.chat.line_spacing'), Math.round(v * 100)))],
      [OPT.off(Tr('options.chat.delay_none'), 'Messages are shown immediately.'), OPT.slider(Tr('options.chat.width'), 'chatWidth', 0, 1, 0.01, px(Tr('options.chat.width'), 0)) ],
      [OPT.slider(Tr('options.chat.height.focused'), 'chatHeightFocused', 0, 1, 0.01, (v) => Tr('options.pixel_value', Tr('options.chat.height.focused'), Math.round(v * 160 + 20))), OPT.slider(Tr('options.chat.height.unfocused'), 'chatHeightUnfocused', 0, 1, 0.01, (v) => Tr('options.pixel_value', Tr('options.chat.height.unfocused'), Math.round(v * 160 + 20)))],
      [OPT.off(Tr('options.narrator'), 'The narrator is not available.', Tr('options.narrator.off')), OPT.onoff(Tr('options.autoSuggestCommands'), 'autoSuggest')],
      [OPT.off(Tr('options.hideMatchedNames'), 'Only applies to multiplayer.', Tr('options.on')), OPT.onoff(Tr('options.reducedDebugInfo'), 'reducedDebugInfo')],
      [OPT.off(Tr('options.onlyShowSecureChat'), 'Only applies to multiplayer.', Tr('options.off')), OPT.onoff(Tr('options.chat.drafts'), 'chatDrafts')],
    ];
    // Chat width shows pixels like vanilla (40..320)
    rows[4][1] = OPT.slider(Tr('options.chat.width'), 'chatWidth', 0, 1, 0.01, (v) => Tr('options.pixel_value', Tr('options.chat.width'), Math.round(v * 280 + 40)));
    optionsScreen(c, d, Tr('options.chat.title'), rows, { back: () => UI.open('options') });
  },
};
OPTION_SCREENS.accessibility = {
  bg: 'auto', escape(d) { Game.instance.saveSettings(); d.from === 'title' ? UI.open('title') : UI.open('options'); },
  build(c, d) {
    const g = this.game();
    const pc = (lbl) => (v) => Tr('options.percent_value', lbl, Math.round(v * 100));
    const rows = [
      [OPT.off(Tr('options.narrator'), 'The narrator is not available.', Tr('options.narrator.off')), OPT.onoff(Tr('options.showSubtitles'), 'showSubtitles')],
      [OPT.off(Tr('options.accessibility.high_contrast'), 'No high-contrast resource pack is available.', Tr('options.off')), OPT.onoff(Tr('options.accessibility.high_contrast_block_outline'), 'highContrastOutline')],
      [OPT.off(Tr('options.autoJump'), 'Auto-Jump is not implemented.', Tr('options.off')), OPT.slider(Tr('options.accessibility.menu_background_blurriness'), 'menuBlur', 0, 10, 1, (v) => Tr('options.generic_value', Tr('options.accessibility.menu_background_blurriness'), v), (v, fin) => { if (fin) MC.rebuild(); })],
      [OPT.cycle(Tr('options.accessibility.text_background'), 'textBackground', [{ v: 'chat', label: Tr('options.accessibility.text_background.chat') }, { v: 'everywhere', label: Tr('options.accessibility.text_background.everywhere') }]),
        OPT.slider(Tr('options.accessibility.text_background_opacity'), 'textBgOpacity', 0, 1, 0.01, pc(Tr('options.accessibility.text_background_opacity')))],
      [OPT.slider(Tr('options.notifications.display_time'), 'notificationTime', 0.5, 10, 0.5, (v) => Tr('options.generic_value', Tr('options.notifications.display_time'), Tr('options.multiplier', v))), OPT.onoff(Tr('options.viewBobbing'), 'viewBobbing')],
      [OPT.slider(Tr('options.screenEffectScale'), 'screenEffectScale', 0, 1, 0.01, pc(Tr('options.screenEffectScale'))), OPT.slider(Tr('options.fovEffectScale'), 'fovEffectScale', 0, 1, 0.01, pc(Tr('options.fovEffectScale')))],
      [OPT.off(Tr('options.darknessEffectScale'), 'The Darkness effect is not in this game.', '100%'), OPT.slider(Tr('options.damageTiltStrength'), 'damageTilt', 0, 1, 0.01, pc(Tr('options.damageTiltStrength')))],
      [OPT.slider(Tr('options.glintSpeed'), 'glintSpeed', 0, 1, 0.01, pc(Tr('options.glintSpeed')), () => applyGlint()), OPT.slider(Tr('options.glintStrength'), 'glintStrength', 0, 1, 0.01, pc(Tr('options.glintStrength')), () => applyGlint())],
      [OPT.onoff(Tr('options.hideLightningFlashes'), 'hideLightningFlash'), OPT.off(Tr('options.darkMojangStudiosBackgroundColor'), 'There is no Mojang Studios loading screen in this recreation.', Tr('options.off'))],
      [OPT.slider(Tr('options.accessibility.panorama_speed'), 'panoramaSpeed', 0, 1, 0.01, pc(Tr('options.accessibility.panorama_speed'))), OPT.onoff(Tr('options.hideSplashTexts'), 'hideSplashTexts')],
      [OPT.off(Tr('options.accessibility.narrator_hotkey'), 'The narrator is not available.', Tr('options.off')), OPT.off(Tr('options.accessibility.link'), 'Opens a web page; not available offline.')],
    ];
    optionsScreen(c, d, Tr('options.accessibility.title'), rows, { back: () => d.from === 'title' ? UI.open('title') : UI.open('options') });
  },
};
function applyGlint() { const s = Game.instance.settings; document.documentElement.style.setProperty('--glint-speed', (s.glintSpeed > 0 ? 6 / (s.glintSpeed * 2) : 1e6) + 's'); document.documentElement.style.setProperty('--glint-alpha', s.glintStrength); }
OPTION_SCREENS.skin = {
  bg: 'auto', escape() { Game.instance.saveSettings(); UI.open('options'); },
  build(c, d) {
    const g = this.game(); const sk = g.settings.skin;
    const part = (k) => ({ make: (c2, x, y, w, o) => c2.onOff(x, y, w, 20, Tr('options.modelPart.' + k), () => sk[k] !== false, (v) => { sk[k] = v; g.saveSettings(); }, o) });
    const rows = [[OPT.off(Tr('options.modelPart.cape'), 'Capes are not available.', Tr('options.off')), part('jacket')], [part('left_sleeve'), part('right_sleeve')], [part('left_pants_leg'), part('right_pants_leg')], [part('hat'), OPT.off(Tr('options.mainHand'), 'Only the right main hand is implemented.', Tr('options.mainHand.right'))]];
    optionsScreen(c, d, Tr('options.skinCustomisation.title'), rows, { back: () => UI.open('options') });
  },
};
// ---------- Language (LanguageSelectScreen, with the 1.21.11 search box) ----------
OPTION_SCREENS.language = {
  bg: 'auto', escape(d) { d.from === 'title' ? UI.open('title') : UI.open('options'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(13, Tr('options.language.title'));
    const langs = (Lang.list && Lang.list.length ? Lang.list : [{ code: 'en_us', name: 'English', region: 'United States' }]);
    if (d.pick === undefined) d.pick = Lang.code;
    const se = c.edit(cx - 100, 33, 200, 20, d.q || '', (v) => { d.q = v; draw(); }, { hint: Tr('gui.language.search') === 'gui.language.search' ? 'Search...' : Tr('gui.language.search') });
    const top = 57, bot = H - 53; c.listBg(top, bot); c.separators(top, bot);
    const holder = el('div', {}); c.place(holder, 0, top, W, bot - top);
    const draw = () => {
      holder.innerHTML = ''; const q = (d.q || '').toLowerCase();
      const list = langs.filter(l => !q || (l.name + ' ' + l.region + ' ' + l.code).toLowerCase().includes(q));
      const sb = c.scroll(0, 0, W, bot - top, list.length * 18 + 4, { parent: holder, sbx: cx + 124 + 10 });
      list.forEach((l, i) => {
        const r = el('div', { class: 'lrow' + (l.code === d.pick ? ' sel' : ''), tabindex: 0 }, l.name + ' (' + l.region + ')'); r.style.left = (cx - 110) + 'px'; r.style.top = (2 + i * 18) + 'px'; r.style.width = '220px'; r.style.height = '18px';
        const pick = () => { d.pick = l.code; [...sb.inner.children].forEach(x => x.classList.toggle('sel', x === r)); };
        r.addEventListener('mousedown', pick); r.addEventListener('focus', pick); r.addEventListener('dblclick', () => apply()); r.addEventListener('keydown', (e) => { if (e.code === 'Enter') apply(); });
        sb.inner.append(r);
      });
    };
    draw();
    c.text(cx, H - 49, langs.length > 1 ? Tr('options.languageAccuracyWarning') : 'Import the full assets ZIP to add languages.', { center: true, color: '#a0a0a0' });
    const apply = async () => { if (d.pick !== Lang.code) { UI.showLoading(Tr('menu.working')); await Lang.set(g, d.pick); g.settings.lang = d.pick; g.saveSettings(); Icons.clear && Icons.clear(); UI.hideLoading(); } d.from === 'title' ? UI.open('title') : UI.open('options'); };
    c.button(cx - 155, H - 27, 150, 20, Tr('options.font') !== 'options.font' ? Tr('options.font') : 'Font Settings...', null, { active: false, why: 'The bitmap font from your resource pack is used.' });
    c.button(cx + 5, H - 27, 150, 20, Tr('gui.done'), apply);
  },
};
// ---------- Resource packs (PackSelectionScreen: Available / Selected) ----------
OPTION_SCREENS.packs = {
  bg: 'auto', escape() { UI.open('options'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(8, Tr('resourcePack.title'));
    c.text(cx, 20, Tr('pack.dropInfo') === 'pack.dropInfo' ? 'Import a .zip / .jar with the buttons below' : 'Import a .zip, .jar or assets folder with the buttons below', { center: true, color: '#808080' });
    const top = 48, bot = H - 64; c.listBg(top, bot); c.separators(top, bot);
    const lw = 200; const lx = cx - lw - 4, rx = cx + 4;
    c.text(lx + lw / 2, top + 4, Tr('pack.available.title'), { center: true }); c.text(rx + lw / 2, top + 4, Tr('pack.selected.title'), { center: true });
    const entry = (x, y, title, desc, icon, btns) => {
      const r = el('div', { class: 'prow' }); c.place(r, x, y, lw, 36);
      const ic = el('div', { class: 'picon' }); const u = icon || GSpr.url('unknown_pack'); if (u) ic.style.backgroundImage = `url(${u})`; r.append(ic, el('div', { class: 'mct pt' }, title), el('div', { class: 'mct pd' }, desc));
      return r;
    };
    let y = top + 16;
    const srcs = Assets.sources.length ? Assets.sources : (Assets.embeddedSrc ? ['Embedded assets'] : []);
    srcs.forEach((s, i) => entry(rx, y + i * 38, s, 'Imported assets', null));
    entry(rx, y + srcs.length * 38, 'Default', srcs.length ? 'Built-in fallback art (overridden)' : 'Built-in original placeholder art', null);
    const status = c.text(cx, bot + 4, Assets.summary().slice(0, 140), { center: true, color: '#a0a0a0', w: Math.min(W - 20, 420) });
    const jarIn = el('input', { type: 'file', accept: '.jar,.zip', multiple: true, style: 'display:none' }); c.layer.append(jarIn);
    const dirIn = el('input', { type: 'file', webkitdirectory: '', directory: '', multiple: true, style: 'display:none' }); c.layer.append(dirIn);
    const prog = (t) => { status.textContent = t; UI.showLoading(t); };
    jarIn.addEventListener('change', async () => { for (const f of jarIn.files) await Assets.importZip(g, f, prog); UI.hideLoading(); jarIn.value = ''; UI.open('packs', d); });
    dirIn.addEventListener('change', async () => { await Assets.importAssetsDir(g, dirIn.files, prog); UI.hideLoading(); dirIn.value = ''; UI.open('packs', d); });
    c.button(cx - 154, H - 52, 150, 20, 'Import Pack (.zip/.jar)...', () => jarIn.click(), { tooltip: 'Replaces "Open Pack Folder": choose your Minecraft 1.21.11 jar, assets ZIP or a resource pack.' });
    c.button(cx + 4, H - 52, 150, 20, 'Import Sounds Folder...', () => dirIn.click(), { tooltip: 'Choose your .minecraft/assets folder to import sounds and music.' });
    c.button(cx - 154, H - 28, 72, 20, 'Export...', async () => { try { await Assets.exportStandalone(g, (t) => status.textContent = t); } catch (e) { status.textContent = 'Export failed: ' + e.message; } }, { tooltip: 'Download a copy of this game with your imported assets embedded (for your own use).', active: !!(srcs.length) });
    c.button(cx - 76, H - 28, 72, 20, 'Remove', () => UI.open('confirm', { title: 'Remove imported assets?', msg: 'The game returns to its built-in placeholder art and synthesized sounds. Worlds are not affected.', yes: Tr('gui.proceed'), onYes: async () => { await Assets.clear(g); UI.open('packs', d); }, onNo: () => UI.open('packs', d) }), { active: !!Assets.sources.length });
    c.button(cx + 4, H - 28, 150, 20, Tr('gui.done'), () => UI.open('options'));
  },
};
for (const k in OPTION_SCREENS) UI['scr_' + k] = function (data) { const def = OPTION_SCREENS[k]; return this.mc(Object.assign({}, def, { bg: def.bg === 'auto' ? (this.inWorld() ? 'world' : 'panorama') : def.bg }), data || {}); };
