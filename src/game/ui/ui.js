// ===== Menus, inventories and chat (DOM) =====
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs) { if (k === 'style') e.style.cssText = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (k === 'class') e.className = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const btn = (label, fn, cls) => el('button', { class: 'mcbtn ' + (cls || ''), onclick: (e) => { Game.instance.sound.play('ui.button.click', null, 0.25, 1, 'ui'); fn(e); } }, label);
const CONTAINER_SCREENS = ['inventory', 'creative', 'crafting', 'furnace', 'chest', 'dispenser', 'hopper', 'enchanting', 'anvil'];
const UI = {
  screen: null, data: null, root: null, stack: [],
  init() { this.root = document.getElementById('ui'); this.tooltip = document.getElementById('tooltip'); this.cursorEl = document.getElementById('cursorItem'); document.addEventListener('mousemove', (e) => this.onMouseMove(e)); },
  // menus pause the singleplayer simulation; inventories, chat and the death screen do not (like Screen.isPauseScreen)
  pausesGame() { return !!this.screen && !CONTAINER_SCREENS.includes(this.screen) && !['chat', 'death', 'loading'].includes(this.screen); },
  game() { return Game.instance; },
  render(content, opts = {}) {
    this.root.innerHTML = '';
    const bg = el('div', { class: 'screen ' + (opts.dark === false ? '' : 'dark') + ' ' + (opts.cls || '') });
    bg.append(content); this.root.append(bg); this.root.style.display = 'block';
    return bg;
  },
  open(name, data) {
    const g = this.game();
    if (this.screen && this.screen !== name && CONTAINER_SCREENS.includes(this.screen)) this.closeContainer();
    this.screen = name; this.data = data || {}; this.mcScreen = false; if (typeof MC !== 'undefined') { MC.hideTip(); MC.cur = null; }
    if (document.pointerLockElement) document.exitPointerLock();
    const f = this['scr_' + name]; if (f) f.call(this, this.data);
    if (g.mouse) { g.mouse.l = g.mouse.r = false; }
  },
  close() {
    const g = this.game();
    if (this.screen) this._closedAt = performance.now(); // the pointer-lock handler must not take this close for a pause
    if (CONTAINER_SCREENS.includes(this.screen)) this.closeContainer();
    if (this.screen === 'chest' && this.data.be && !this.data.be.shulker) g.sound.at(g.dim && typeof chestSound === 'function' ? chestSound(g.dim.getBlock(this.data.be.x, this.data.be.y, this.data.be.z), 'close') : 'block.chest.close', this.data.be.x, this.data.be.y, this.data.be.z, 0.5, Math.random() * 0.1 + 0.9);
    // mcScreen also goes: while it is set with the in-world menu background, the world is not redrawn (the menu shows a still)
    this.screen = null; this.data = null; this.mcScreen = false; this.root.innerHTML = ''; this.root.style.display = 'none'; this.tooltip.style.display = 'none'; this.cursorEl.style.display = 'none';
    g.keys = {};
    if (g.running && g.player && !g.player.dead) g.lockPointer('close');
  },
  closeAll() { this.screen = null; this.mcScreen = false; this.root.innerHTML = ''; this.root.style.display = 'none'; this.tooltip.style.display = 'none'; },
  showLoading(t) { const l = document.getElementById('loading'); l.style.display = 'flex'; l.querySelector('.msg').textContent = t; },
  hideLoading() { document.getElementById('loading').style.display = 'none'; },
  toast(t, err) { const d = el('div', { class: 'toast' + (err ? ' err' : '') }, t); document.body.append(d); setTimeout(() => d.remove(), 5000); },
  handleKey(e, down) {
    const g = this.game();
    if (!this.screen) return false;
    if (this.screen === 'chat') { if (down && e.code === 'Escape') { this.close(); e.preventDefault(); } return true; }
    if (!down) return true;
    if (this.mcScreen && MC.cur) {
      const ae = document.activeElement; const inInput = ae && ae.tagName === 'INPUT';
      if (e.code === 'Escape') { e.preventDefault(); MC.cur.escape ? MC.cur.escape.call(this, this.data) : this.backToMenu(); return true; }
      const tn = MC.tabNav && MC.tabNav.owner === MC.cur ? MC.tabNav : null;
      if (tn && e.ctrlKey && (e.code === 'Tab' || /^Digit[1-9]$/.test(e.code))) { e.preventDefault(); const i = e.code === 'Tab' ? (tn.cur + (e.shiftKey ? tn.n - 1 : 1)) % tn.n : +e.code.slice(5) - 1; if (i < tn.n && i !== tn.cur) tn.pick(i); return true; }
      if (e.code === 'Tab') { e.preventDefault(); MC.navigate(e.shiftKey ? 'prev' : 'next'); return true; }
      const arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (arrows[e.code]) {
        if (inInput && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return true;
        if (ae && ae.classList && ae.classList.contains('mcs-slider') && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return true;
        e.preventDefault(); MC.navigate(arrows[e.code]); return true;
      }
      return true;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.screen === 'title') return true;
      if (this.screen === 'death') return true;
      if (this.screen === 'options' || this.screen === 'assets' || this.screen === 'controls') { this.open(g.running ? 'pause' : 'title'); return true; }
      if (this.screen === 'worlds' || this.screen === 'create') { this.open('title'); return true; }
      this.close(); return true;
    }
    if (CONTAINER_SCREENS.includes(this.screen)) {
      if ((e.code === KB.code('inventory')) && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { this.close(); return true; }
      if (this.hover) { for (let n = 0; n < 9; n++) if (e.code === KB.code('hotbar' + (n + 1))) { this.swapHotbar(this.hover, n); return true; } }
      if (this.hover && e.code === KB.code('drop') && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { this.dropFromSlot(this.hover, e.ctrlKey); return true; }
      if (this.hover && e.code === KB.code('swapOffhand')) { this.swapOffhand(this.hover); return true; }
    }
    return true;
  },
  // ---------- title / worlds ----------
  scr_title() {
    const g = this.game();
    const box = el('div', { class: 'menu' },
      el('div', { class: 'logo' }, 'BLOCKCRAFT', el('span', { class: 'sub' }, 'Minecraft Java 1.21.11 recreation · unofficial')),
      btn('Singleplayer', () => this.open('worlds')),
      btn('Options...', () => this.open('options')),
      btn('Import Textures & Sounds...', () => this.open('assets')),
      btn('About / Limitations', () => this.open('about')),
      el('div', { class: 'foot' }, 'Unofficial fan recreation. Not affiliated with Mojang or Microsoft. No Minecraft code or assets are included.'));
    this.render(box, { cls: 'title' });
  },
  async scr_worlds() {
    const g = this.game();
    const list = el('div', { class: 'worldlist' }, 'Loading...');
    let selected = null;
    const playB = btn('Play Selected World', async () => { if (selected) this.playWorld(selected); }), delB = btn('Delete', () => { if (selected) this.confirm('Are you sure you want to delete "' + selected.name + '"?', "'" + selected.name + "' will be lost forever! (A long time!)", async () => { await g.storage.deleteWorld(selected.id); this.open('worlds'); }); }),
      expB = btn('Export', async () => { if (!selected) return; try { UI.showLoading('Exporting...'); const { blob, name } = await g.storage.exportWorld(selected.id); const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); UI.toast('Exported ' + name + ' (' + Math.round(blob.size / 1024) + ' KB)'); } catch (e) { UI.toast('Export failed: ' + e.message, true); } finally { UI.hideLoading(); } });
    const fileIn = el('input', { type: 'file', accept: '.bin,.mcworld,application/octet-stream,*/*', style: 'display:none', onchange: async () => {
      const f = fileIn.files[0]; if (!f) return;
      try { UI.showLoading('Importing ' + f.name + '...'); const m = await g.storage.importWorld(f); UI.toast('Imported as "' + m.name + '"'); this.open('worlds'); }
      catch (e) { UI.toast('Import failed: ' + e.message + ' (no existing world was changed)', true); }
      finally { UI.hideLoading(); fileIn.value = ''; }
    } });
    const setSel = (w, row) => { selected = w; for (const r of list.children) r.classList.remove('sel'); row.classList.add('sel'); [playB, delB, expB].forEach(b => b.disabled = false); };
    [playB, delB, expB].forEach(b => b.disabled = true);
    const box = el('div', { class: 'menu wide' }, el('h2', {}, 'Select World'), list,
      el('div', { class: 'row' }, playB, btn('Create New World', () => this.open('create'))),
      el('div', { class: 'row' }, delB, expB, btn('Import World File', () => fileIn.click()), btn('Back', () => this.open('title'))), fileIn,
      el('div', { class: 'note', id: 'storageNote' }));
    this.render(box);
    let worlds = [];
    try { worlds = await g.storage.listWorlds(); } catch (e) { list.textContent = 'Could not read saves: ' + e.message; return; }
    list.innerHTML = '';
    if (!worlds.length) list.append(el('div', { class: 'empty' }, 'No worlds yet. Create one!'));
    for (const w of worlds) {
      const row = el('div', { class: 'wrow', onclick: () => setSel(w, row), ondblclick: () => this.playWorld(w) },
        el('div', { class: 'wname' }, w.name), el('div', { class: 'wsub' }, `${new Date(w.lastPlayed || w.created).toLocaleString()} · ${titleCase(w.gameMode || 'survival')} Mode · seed ${w.seed}`));
      list.append(row);
    }
    const est = await g.storage.estimate();
    const note = document.getElementById('storageNote');
    if (note && est) note.textContent = `Browser storage used: ${(est.usage / 1048576).toFixed(1)} MB of ~${(est.quota / 1048576).toFixed(0)} MB quota. Export worlds to keep backups outside the browser.`;
  },
  async playWorld(w) {
    const g = this.game();
    if ((w.version || 0) > SAVE_VERSION) { UI.toast('This world was saved by a newer version and cannot be opened.', true); return; }
    try { await g.startWorld(w); } catch (e) { console.error(e); UI.hideLoading(); UI.toast('Failed to load world: ' + e.message, true); this.open('worlds'); }
  },
  scr_create() {
    const g = this.game();
    const name = el('input', { class: 'mcinput', value: 'New World', maxlength: 40 });
    const seed = el('input', { class: 'mcinput', placeholder: 'Leave blank for a random seed' });
    let mode = 'survival', diff = 2;
    const modeB = btn('Game Mode: Survival', () => { mode = mode === 'survival' ? 'creative' : mode === 'creative' ? 'adventure' : 'survival'; modeB.textContent = 'Game Mode: ' + titleCase(mode); });
    const DIFF = ['Peaceful', 'Easy', 'Normal', 'Hard'];
    const diffB = btn('Difficulty: Normal', () => { diff = (diff + 1) % 4; diffB.textContent = 'Difficulty: ' + DIFF[diff]; });
    const box = el('div', { class: 'menu' }, el('h2', {}, 'Create New World'),
      el('label', {}, 'World Name'), name, el('label', {}, 'Seed for the world generator'), seed,
      modeB, diffB,
      el('div', { class: 'note' }, 'Seeds use the same parsing rules as Java Edition (numbers or text), but this generator is an original algorithm: the same seed will NOT produce the same terrain as Java Edition.'),
      el('div', { class: 'row' }, btn('Create New World', async () => {
        const s = seedFromString(seed.value) || randomSeedString();
        const meta = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.value.trim() || 'New World', seed: s, created: Date.now(), lastPlayed: Date.now(), version: SAVE_VERSION, genVersion: GEN_VERSION, gameMode: mode, difficulty: diff, dayTime: 0, gameTime: 0 };
        try { await g.storage.putWorld(meta); } catch (e) { UI.toast('Could not create world: ' + e.message, true); return; }
        this.playWorld(meta);
      }), btn('Cancel', () => this.open('worlds'))));
    this.render(box); name.select();
  },
  confirm(title, sub, yes) {
    const prev = this.screen;
    this.screen = 'confirm';
    this.render(el('div', { class: 'menu' }, el('h2', {}, title), el('p', {}, sub), el('div', { class: 'row' }, btn('Delete', () => { yes(); }), btn('Cancel', () => this.open(prev)))));
  },
  scr_about() {
    this.render(el('div', { class: 'menu wide scroll' }, el('h2', {}, 'About this recreation'), el('div', { class: 'about', html: ABOUT_HTML }), btn('Back', () => this.open('title'))));
  },
  // ---------- options ----------
  scr_options() {
    const g = this.game(); const s = g.settings;
    const slider = (label, key, min, max, step, fmt, onchange) => {
      const lab = el('span', {}, label + ': ' + fmt(s[key]));
      const inp = el('input', { type: 'range', min, max, step, value: s[key], oninput: () => { s[key] = +inp.value; lab.textContent = label + ': ' + fmt(s[key]); onchange && onchange(); g.saveSettings(); } });
      return el('div', { class: 'slider' }, lab, inp);
    };
    const toggle = (label, key, onchange, names = ['OFF', 'ON']) => {
      const b = btn(label + ': ' + names[s[key] ? 1 : 0], () => { s[key] = !s[key]; b.textContent = label + ': ' + names[s[key] ? 1 : 0]; onchange && onchange(); g.saveSettings(); }); return b;
    };
    const remesh = () => { g.applySettings(); g.remeshAll(); };
    const box = el('div', { class: 'menu wide scroll' }, el('h2', {}, 'Options'),
      el('div', { class: 'grid2' },
        slider('Render Distance', 'renderDistance', 2, 32, 1, v => v + ' chunks'),
        slider('FOV', 'fov', 30, 110, 1, v => v === 70 ? 'Normal' : v === 110 ? 'Quake Pro' : v),
        slider('Mouse Sensitivity', 'sensitivity', 0, 1, 0.01, v => Math.round(v * 200) + '%'),
        slider('Brightness', 'gamma', 0, 1, 0.01, v => v === 0 ? 'Moody' : v === 1 ? 'Bright' : Math.round(v * 100) + '%'),
        slider('GUI Scale', 'guiScale', 0, 4, 1, v => v === 0 ? 'Auto' : v, () => g.onResize()),
        slider('Master Volume', 'volume', 0, 1, 0.01, v => Math.round(v * 100) + '%', () => g.sound.setVolume(s.volume)),
        slider('Music', 'music', 0, 1, 0.01, v => v <= 0 ? 'OFF' : Math.round(v * 100) + '%', () => {}),
        slider('Resolution Scale', 'resScale', 0.25, 1, 0.05, v => Math.round(v * 100) + '%', () => g.applySettings()),
        slider('Mipmap Levels', 'mipmaps', 0, 4, 1, v => v, () => { g.applySettings(); g.renderer.buildTextureArray(); }),
        slider('Autosave Interval', 'autosaveSeconds', 0, 300, 10, v => v === 0 ? 'OFF' : v + ' s'),
        toggle('Smooth Lighting', 'smoothLighting', remesh),
        toggle('Graphics', 'fancyLeaves', () => { remesh(); g.renderer.buildTextureArray(); }, ['Fast', 'Fancy']),
        toggle('Clouds', 'clouds'), toggle('View Bobbing', 'viewBobbing'), toggle('Show FPS', 'showFps'), toggle('Invert Mouse', 'invertMouse'),
        btn('Controls...', () => this.open('controls'))),
      btn('Done', () => this.open(g.running ? 'pause' : 'title')));
    this.render(box);
  },
  scr_controls() {
    const rows = [['W A S D', 'Move'], ['Space', 'Jump / swim up (double-tap: fly in Creative)'], ['Left Shift', 'Sneak / fly down'], ['Left Ctrl or double-tap W', 'Sprint'], ['Left mouse', 'Attack / break'], ['Right mouse', 'Use item / place block'], ['Middle mouse', 'Pick block'],
      ['Mouse wheel / 1-9', 'Select hotbar slot'], ['E', 'Inventory'], ['Q / Ctrl+Q', 'Drop item / stack'], ['F', 'Swap item with offhand'], ['T or Enter', 'Chat'], ['/', 'Command'], ['Esc', 'Pause menu'], ['F1', 'Hide HUD'], ['F2', 'Screenshot (download)'], ['F3', 'Debug screen'], ['F5', 'Change perspective'],
      ['Vehicles', 'Right-click a minecart or boat to ride · Shift: get out · Boat: W/S row, A/D turn · Minecart: W pushes when stopped'],
      ['In inventories', 'Left: take/place stack · Right: split/place one · Shift-click: quick move · Drag: spread items · Double-click: collect · 1-9/F over a slot: swap']];
    this.render(el('div', { class: 'menu wide scroll' }, el('h2', {}, 'Controls (fixed bindings)'), el('table', { class: 'keys' }, rows.map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, v)))), btn('Done', () => this.open('options'))));
  },
  scr_assets() {
    const g = this.game();
    const status = el('div', { class: 'status' }, Assets.summary());
    const jarIn = el('input', { type: 'file', accept: '.jar,.zip', multiple: true, style: 'display:none', onchange: async () => { for (const f of jarIn.files) { await Assets.importZip(g, f, (t) => status.textContent = t); } status.textContent = Assets.summary(); jarIn.value = ''; } });
    const dirIn = el('input', { type: 'file', webkitdirectory: '', directory: '', multiple: true, style: 'display:none', onchange: async () => { await Assets.importAssetsDir(g, dirIn.files, (t) => status.textContent = t); status.textContent = Assets.summary(); dirIn.value = ''; } });
    const box = el('div', { class: 'menu wide scroll' }, el('h2', {}, 'Import Textures & Sounds'),
      el('div', { class: 'about', html: ASSET_HELP_HTML }),
      el('div', { class: 'row' }, btn('Import .jar / resource pack .zip', () => jarIn.click()), btn('Import sounds from .minecraft/assets folder', () => dirIn.click())),
      el('div', { class: 'row' }, btn('Export standalone HTML with these assets', async () => { try { await Assets.exportStandalone(g, (t) => status.textContent = t); } catch (e) { status.textContent = 'Export failed: ' + e.message; } }), btn('Remove imported assets (use built-in art)', async () => { await Assets.clear(g); status.textContent = Assets.summary() + (Assets.embeddedSrc ? ' (This file has assets embedded; they load again on the next start.)' : ''); })),
      el('div', { class: 'row' }, btn('Done', () => this.open(g.running ? 'pause' : 'title'))),
      status, jarIn, dirIn);
    this.render(box);
  },
  // ---------- in-game screens ----------
  scr_pause() {
    const g = this.game();
    const st = el('div', { class: 'note' }, g.saveStatus || '');
    const box = el('div', { class: 'menu' }, el('h2', {}, 'Game Menu'),
      btn('Back to Game', () => this.close()),
      btn('Options...', () => this.open('options')),
      btn('Textures & Sounds...', () => this.open('assets')),
      btn('Save Now', async () => { st.textContent = 'Saving...'; await g.saveWorld('manual'); st.textContent = g.saveStatus; }),
      btn('Export World Backup', async () => { await g.saveWorld('export'); try { const { blob, name } = await g.storage.exportWorld(g.world.id); el('a', { href: URL.createObjectURL(blob), download: name }).click(); st.textContent = 'Exported ' + name; } catch (e) { st.textContent = 'Export failed: ' + e.message; } }),
      btn('Save and Quit to Title', async () => { await g.exitWorld(); this.open('title'); }), st);
    this.render(box, { cls: 'pause' });
  },
  scr_death(d) {
    const g = this.game();
    const box = el('div', { class: 'menu death' }, el('h1', {}, 'You Died!'), el('p', {}, d.msg || ''), el('p', {}, 'Score: ' + g.player.xpTotal),
      btn('Respawn', () => g.respawn()), btn('Title Screen', async () => { await g.exitWorld(); this.open('title'); }));
    this.render(box, { cls: 'deathbg' });
  },
  openChat(prefix) {
    const g = this.game();
    this.open('chat');
    const input = el('input', { class: 'chatinput', value: prefix, autocomplete: 'off', spellcheck: 'false' });
    const sugg = el('div', { class: 'suggest' });
    const err = el('div', { class: 'cmderr' });
    const wrap = el('div', { class: 'chatwrap' }, sugg, err, input);
    this.root.innerHTML = ''; this.root.append(wrap); this.root.style.display = 'block';
    let hist = (this.history || (this.history = [])), hi = hist.length;
    let tabState = null;
    const update = () => {
      const v = input.value; err.textContent = ''; sugg.innerHTML = '';
      if (v.startsWith('/')) {
        const res = Commands.suggest(g, v.slice(1), input.selectionStart - 1);
        if (res.list.length) { for (const s of res.list.slice(0, 10)) sugg.append(el('div', { class: 'sg' + (tabState && tabState.list[tabState.i] === s ? ' on' : '') }, s)); }
        if (res.usage) sugg.append(el('div', { class: 'usage' }, res.usage));
        const chk = Commands.check(g, v.slice(1)); if (chk) err.textContent = chk;
      }
    };
    input.addEventListener('input', () => { tabState = null; update(); });
    input.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (this.screen === 'chat') this.close(); return; }
      if (e.code === 'Enter') { e.preventDefault(); const v = input.value.trim(); if (v) { hist.push(v); if (v.startsWith('/')) Commands.run(g, v.slice(1)); else this.sendChat(v); } if (this.screen === 'chat') this.close(); }
      else if (e.code === 'Tab') {
        e.preventDefault();
        if (!input.value.startsWith('/')) return;
        if (!tabState) { const res = Commands.suggest(g, input.value.slice(1), input.selectionStart - 1); if (!res.list.length) return; tabState = { list: res.list, i: 0, start: res.start + 1, base: input.value }; }
        else tabState.i = (tabState.i + (e.shiftKey ? tabState.list.length - 1 : 1)) % tabState.list.length;
        const b = tabState.base; input.value = b.slice(0, tabState.start) + tabState.list[tabState.i];
        input.setSelectionRange(input.value.length, input.value.length);
        const keep = tabState; update(); tabState = keep;
        sugg.querySelectorAll('.sg').forEach((d, k) => d.classList.toggle('on', k === tabState.i));
      }
      else if (e.code === 'ArrowUp') { e.preventDefault(); if (hi > 0) { hi--; input.value = hist[hi]; update(); } }
      else if (e.code === 'ArrowDown') { e.preventDefault(); if (hi < hist.length - 1) { hi++; input.value = hist[hi]; } else { hi = hist.length; input.value = ''; } update(); }
      e.stopPropagation();
    });
    input.addEventListener('keyup', (e) => e.stopPropagation());
    setTimeout(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); update(); }, 0);
  },
  chatUpdated() { },
  // plain chat lines: shown locally in singleplayer; multiplayer routes them through the host to every player
  sendChat(v) {
    const g = this.game();
    if (typeof Net !== 'undefined' && Net.isClient) { NetClient.send({ t: 'chat', x: v }); return; }
    const m = '<' + (typeof Net !== 'undefined' && Net.active ? Net.name : 'Player') + '> ' + v; g.chat(m);
    if (typeof Net !== 'undefined' && Net.isHost) NetHost.broadcast({ t: 'chat', x: m });
  },
  // ---------- inventories ----------
  slotEl(ref, cls) {
    const g = this.game();
    const d = el('div', { class: 'slot ' + (cls || '') });
    const R = iconRes(); const cv = el('canvas', { width: R, height: R }); d.append(cv);
    d._ref = ref;
    d.addEventListener('mousedown', (e) => { e.preventDefault(); this.mx = e.clientX; this.my = e.clientY; this.slotClick(d._ref, e); });
    d.addEventListener('mouseenter', () => { this.hover = d._ref; this.dragEnter(d._ref); });
    d.addEventListener('mouseleave', () => { if (this.hover === d._ref) this.hover = null; });
    d.addEventListener('dblclick', (e) => { if (e.button === 0) this.collectAll(d._ref); });
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    this.slotEls.push(d);
    return d;
  },
  invGrid(start, count, cols) { const g = el('div', { class: 'sgrid', style: `grid-template-columns:repeat(${cols},var(--slot))` }); for (let i = 0; i < count; i++) g.append(this.slotEl({ c: 'inv', i: start + i })); return g; },
  playerInvSection() { return el('div', { class: 'pinv' }, this.invGrid(9, 27, 9), el('div', { style: 'height:calc(var(--slot)*0.25)' }), this.invGrid(0, 9, 9)); },
  containerWindow(title, top) {
    const win = el('div', { class: 'container' }, el('div', { class: 'ctitle' }, title), top, el('div', { class: 'ctitle' }, 'Inventory'), this.playerInvSection());
    const wrap = this.render(el('div', { class: 'cwrap' }, win), { dark: true, cls: 'inv' });
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap || e.target.classList.contains('cwrap')) this.dropCursor(e.button === 2); });
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mouseup', this._mu || (this._mu = (e) => this.endDrag(e)));
    this.refresh();
    return win;
  },
  scr_inventory() {
    const g = this.game(); const p = g.player; this.slotEls = []; this.craftSize = 2; this.craftGrid = p.craft2;
    const armor = el('div', { class: 'armorcol' }, [0, 1, 2, 3].map(i => this.slotEl({ c: 'armor', i }, 'armor a' + i)));
    const off = this.slotEl({ c: 'off' }, 'offhand');
    const doll = el('div', { class: 'doll' }, el('canvas', { width: 64, height: 128, id: 'dollcv' }));
    const craft = el('div', { class: 'craft2' }, el('div', { class: 'small' }, 'Crafting'), el('div', { class: 'crow' }, el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(2,var(--slot))' }, [0, 1, 2, 3].map(i => this.slotEl({ c: 'craft', i }))), el('div', { class: 'arrow' }, '➜'), this.slotEl({ c: 'result' }, 'result')));
    const top = el('div', { class: 'invtop' }, armor, doll, el('div', { class: 'offcol' }, off), craft);
    this.containerWindow('', top);
  },
  scr_crafting(d) {
    const g = this.game(); this.slotEls = []; this.craftSize = 3; this.craftGrid = this.craft3 = new Array(9).fill(null);
    const top = el('div', { class: 'crow big' }, el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(3,var(--slot))' }, [...Array(9).keys()].map(i => this.slotEl({ c: 'craft', i }))), el('div', { class: 'arrow' }, '➜'), this.slotEl({ c: 'result' }, 'result big'));
    this.containerWindow('Crafting', top);
  },
  scr_furnace(d) {
    this.slotEls = []; const be = d.be;
    const prog = el('div', { class: 'fprog' }), flame = el('div', { class: 'fflame' });
    const top = el('div', { class: 'furn' }, el('div', { class: 'fcol' }, this.slotEl({ c: 'be', i: 0 }), flame, this.slotEl({ c: 'be', i: 1 })), el('div', { class: 'farrow' }, prog), this.slotEl({ c: 'be', i: 2 }, 'result big'));
    this.containerWindow('Furnace', top);
    this.furnaceEls = { prog, flame };
  },
  scr_chest(d) {
    this.slotEls = [];
    const g = el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(9,var(--slot))' }); for (let i = 0; i < 27; i++) g.append(this.slotEl({ c: 'be', i }));
    this.containerWindow('Chest', g);
  },
  scr_dispenser(d) {
    this.slotEls = [];
    const g = el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(3,var(--slot));margin:0 auto' }); for (let i = 0; i < 9; i++) g.append(this.slotEl({ c: 'be', i }));
    this.containerWindow(d.title || 'Dispenser', el('div', { style: 'display:flex;justify-content:center' }, g));
  },
  scr_hopper(d) {
    this.slotEls = [];
    const g = el('div', { class: 'sgrid', style: 'grid-template-columns:repeat(5,var(--slot));margin:0 auto' }); for (let i = 0; i < 5; i++) g.append(this.slotEl({ c: 'be', i }));
    this.containerWindow('Hopper', el('div', { style: 'display:flex;justify-content:center' }, g));
  },
  scr_creative() {
    const g = this.game(); this.slotEls = []; this.craftGrid = null;
    const search = el('input', { class: 'mcinput csearch', placeholder: 'Search items...' });
    const grid = el('div', { class: 'sgrid cgrid', style: 'grid-template-columns:repeat(9,var(--slot))' });
    const TABS = { all: 'All', building: 'Building', colored: 'Colored', natural: 'Natural', redstone: 'Redstone', tools: 'Tools & Combat', food: 'Food & Ingredients', survival: 'Survival Inventory' };
    let tab = this.creativeTab || 'all';
    const cat = (id) => { const it = ITEMS[id]; const b = it.block && BLOCK_BY_NAME[it.block]; if (/_(dye|wool|stained_glass|concrete|concrete_powder|carpet)$/.test(id) || /^(white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black)_terracotta$/.test(id) || id === 'terracotta') return 'colored'; if (it.tool || it.armor || id === 'bow' || id === 'arrow' || id.includes('bucket') || id === 'flint_and_steel' || id === 'shears') return 'tools'; if (b && (b.redstone || b.piston || b.tnt || b.door || b.trapdoor) || id === 'redstone' || id === 'repeater') return 'redstone'; if (it.food || !it.block) return 'food'; if (b && (b.plant || b.leaves || b.name.endsWith('_log') || b.name.includes('ore') || ['dirt', 'grass_block', 'sand', 'gravel', 'stone', 'snow', 'ice', 'clay', 'netherrack', 'soul_sand', 'glowstone', 'obsidian', 'podzol', 'coarse_dirt', 'red_sand', 'packed_ice', 'snow_block', 'cactus', 'pumpkin', 'melon', 'bedrock', 'magma_block'].includes(b.name))) return 'natural'; return 'building'; };
    const tabsEl = el('div', { class: 'ctabs' });
    const fill = () => {
      grid.innerHTML = ''; this.slotEls = this.slotEls.filter(s => s._ref.c !== 'creative');
      const q = search.value.trim().toLowerCase();
      for (const id of ITEM_ORDER) {
        const it = ITEMS[id];
        if (q ? !(it.name.toLowerCase().includes(q) || id.includes(q)) : (tab !== 'all' && cat(id) !== tab)) continue;
        grid.append(this.slotEl({ c: 'creative', id }));
      }
      this.refresh();
    };
    for (const k in TABS) tabsEl.append(btn(TABS[k], () => { if (k === 'survival') { this.creativeTab = 'all'; this.open('inventory'); return; } tab = this.creativeTab = k; search.value = ''; fill(); tabsEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === TABS[k])); }, k === tab ? 'on small' : 'small'));
    search.addEventListener('input', fill);
    search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') this.close(); });
    const trash = this.slotEl({ c: 'trash' }, 'trash');
    const win = el('div', { class: 'container creative' }, tabsEl, search, el('div', { class: 'cscroll' }, grid), el('div', { class: 'ctitle' }, 'Hotbar'), el('div', { class: 'crow' }, this.invGrid(0, 9, 9), trash));
    const wrap = this.render(el('div', { class: 'cwrap' }, win), { dark: true, cls: 'inv' });
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap || e.target.classList.contains('cwrap')) this.dropCursor(e.button === 2); });
    document.addEventListener('mouseup', this._mu || (this._mu = (e) => this.endDrag(e)));
    fill();
  },
  // container access
  get(ref) {
    const g = this.game(); const p = g.player;
    switch (ref.c) {
      case 'inv': return p.inv[ref.i]; case 'armor': return p.armor[ref.i]; case 'off': return p.offhand;
      case 'craft': return this.craftGrid[ref.i]; case 'result': return this.craftResult(); case 'be': return this.data.be.items[ref.i];
      case 'tmp': return this.data.tmp[ref.i]; case 'anvil': return this.data.res && !this.data.res.tooExpensive ? this.data.res.result : null;
      case 'creative': return makeStack(ref.id, itemMaxStack(ref.id)); case 'trash': return null;
    }
  },
  set(ref, s) {
    const g = this.game(); const p = g.player; if (s && s.count <= 0) s = null;
    switch (ref.c) {
      case 'inv': p.inv[ref.i] = s; break; case 'armor': p.armor[ref.i] = s; break; case 'off': p.offhand = s; break;
      case 'craft': this.craftGrid[ref.i] = s; break; case 'tmp': this.data.tmp[ref.i] = s; break; case 'be': this.data.be.items[ref.i] = s; { const c = g.dim.chunk(this.data.be.x >> 4, this.data.be.z >> 4); if (c) c.modified = true; } break;
    }
  },
  accepts(ref, s) {
    if (!s) return true;
    if (ref.c === 'armor') { const a = ITEMS[s.id].armor; return !!a && a.slot === ref.i || (ref.i === 0 && s.id === 'pumpkin'); }
    if (ref.c === 'result' || ref.c === 'creative' || ref.c === 'anvil') return false;
    if (ref.c === 'tmp' && this.screen === 'enchanting') return ref.i === 1 ? s.id === 'lapis_lazuli' : true;
    if (ref.c === 'be' && this.screen === 'furnace') { if (ref.i === 2) return false; if (ref.i === 1) return !!FUEL[s.id] || s.id === 'bucket' && false; }
    return true;
  },
  maxFor(ref, s) { return ref.c === 'armor' || (ref.c === 'tmp' && this.screen === 'enchanting' && ref.i === 0) ? 1 : itemMaxStack(s.id); },
  craftResult() { if (!this.craftGrid) return null; const m = matchRecipe(this.craftGrid.map(s => s ? s.id : null), this.craftSize); return m ? makeStack(m.out, m.n) : null; },
  takeCraft(shift) {
    const g = this.game(); const p = g.player;
    let crafted = 0, lastR = null;
    do {
      const r = this.craftResult(); if (!r) break; lastR = r;
      if (shift) { if (p.give(Object.assign({}, r)) > 0) { break; } }
      else {
        if (p.cursor && (!sameItem(p.cursor, r) || p.cursor.count + r.count > itemMaxStack(r.id))) break;
        if (p.cursor) p.cursor.count += r.count; else p.cursor = r;
      }
      for (let i = 0; i < this.craftGrid.length; i++) { const s = this.craftGrid[i]; if (!s) continue; s.count--; if (s.count <= 0) this.craftGrid[i] = null; }
      crafted++;
    } while (shift && crafted < 64);
    if (crafted) { const r1 = lastR; if (r1 && typeof Stats !== 'undefined') Stats.add(p, 'crafted', r1.id, r1.count * crafted); }
  },
  slotClick(ref, e) {
    const g = this.game(); const p = g.player; const right = e.button === 2, shift = e.shiftKey;
    if (e.button === 1) { if (p.creative && !p.cursor) { const s = this.get(ref); if (s) p.cursor = makeStack(s.id, itemMaxStack(s.id)); } this.refresh(); return; }
    if (ref.c === 'trash') { if (shift) { p.inv.fill(null); } p.cursor = null; this.refresh(); return; }
    if (ref.c === 'creative') {
      const base = makeStack(ref.id, 1);
      if (p.cursor && !shift) { p.cursor = null; }
      else if (shift) { const s = makeStack(ref.id, itemMaxStack(ref.id)); p.give(s); }
      else p.cursor = makeStack(ref.id, right ? 1 : itemMaxStack(ref.id));
      this.refresh(); return;
    }
    if (ref.c === 'result') { this.takeCraft(shift); this.refresh(); return; }
    if (ref.c === 'anvil') { const had = p.cursor; this.takeAnvil(); if (shift && p.cursor && p.cursor !== had) { const l = p.give(p.cursor); p.cursor = l ? Object.assign({}, p.cursor, { count: l }) : null; } this.refresh(); return; }
    if (shift) { this.quickMove(ref); this.refresh(); return; }
    // begin drag if cursor holds items
    if (p.cursor && !this.drag) { this.drag = { right, slots: [ref], start: Object.assign({}, p.cursor), moved: false }; }
    const s = this.get(ref);
    if (!p.cursor) {
      if (!s) return;
      if (ref.c === 'be' && this.screen === 'furnace' && ref.i === 2) { const be = this.data.be; if (be.xp) { g.spawnXP(p.dim, p.x, p.y + 0.5, p.z, Math.floor(be.xp) + (Math.random() < be.xp % 1 ? 1 : 0)); be.xp = 0; } }
      if (right) { const k = Math.ceil(s.count / 2); p.cursor = Object.assign({}, s, { count: k }); s.count -= k; this.set(ref, s.count ? s : null); }
      else { p.cursor = s; this.set(ref, null); }
      this.drag = null;
    }
    // placing is applied on mouseup (to support drag-splitting); single-slot click handled in endDrag
    this.refresh();
  },
  dragEnter(ref) {
    const g = this.game(); const p = g.player; if (!this.drag || !p.cursor) return;
    if (this.drag.slots.some(r => r.c === ref.c && r.i === ref.i)) return;
    if (!this.accepts(ref, p.cursor) || ref.c === 'creative' || ref.c === 'result' || ref.c === 'trash') return;
    const s = this.get(ref); if (s && !sameItem(s, p.cursor)) return;
    this.drag.slots.push(ref); this.drag.moved = true;
    this.highlightDrag();
  },
  highlightDrag() { for (const d of this.slotEls) d.classList.toggle('drag', !!(this.drag && this.drag.moved && this.drag.slots.some(r => r.c === d._ref.c && r.i === d._ref.i))); },
  endDrag(e) {
    const g = this.game(); const p = g.player; const d = this.drag; this.drag = null;
    if (!d || !p || !p.cursor) { this.highlightDrag(); return; }
    if (d.slots.length === 1 || !d.moved) {
      // single click placement
      const ref = d.slots[0]; const s = this.get(ref); const c = p.cursor;
      if (!this.accepts(ref, c)) { this.refresh(); return; }
      const max = this.maxFor(ref, c);
      if (d.right) {
        if (!s) { this.set(ref, Object.assign({}, c, { count: 1 })); c.count--; }
        else if (sameItem(s, c) && s.count < max) { s.count++; c.count--; }
        else if (!sameItem(s, c)) { this.set(ref, c); p.cursor = s; }
      } else {
        if (!s) { const k = Math.min(max, c.count); this.set(ref, Object.assign({}, c, { count: k })); c.count -= k; }
        else if (sameItem(s, c)) { const k = Math.min(max - s.count, c.count); s.count += k; c.count -= k; }
        else if (c.count <= max) { this.set(ref, c); p.cursor = s; }
      }
      if (p.cursor && p.cursor.count <= 0) p.cursor = null;
    } else {
      const n = d.slots.length; const total = d.start.count;
      const per = d.right ? 1 : Math.floor(total / n);
      if (per >= 1) {
        let used = 0;
        for (const ref of d.slots) {
          const s = this.get(ref); const max = this.maxFor(ref, d.start);
          const k = Math.min(per, max - (s ? s.count : 0), total - used); if (k <= 0) continue;
          if (s) s.count += k; else this.set(ref, Object.assign({}, d.start, { count: k }));
          used += k;
        }
        p.cursor.count = total - used; if (p.cursor.count <= 0) p.cursor = null;
      }
    }
    this.highlightDrag(); this.refresh();
  },
  quickMove(ref) {
    const g = this.game(); const p = g.player; const s = this.get(ref); if (!s) return;
    const tryInto = (refs) => {
      for (const pass of [0, 1]) for (const r of refs) {
        if (!s.count) return;
        if (!this.accepts(r, s)) continue;
        const t = this.get(r); const max = this.maxFor(r, s);
        if (pass === 0 && t && sameItem(t, s) && t.count < max) { const k = Math.min(max - t.count, s.count); t.count += k; s.count -= k; }
        if (pass === 1 && !t) { const k = Math.min(max, s.count); this.set(r, Object.assign({}, s, { count: k })); s.count -= k; }
      }
    };
    const inv = (a, b) => { const r = []; for (let i = a; i < b; i++) r.push({ c: 'inv', i }); return r; };
    if (ref.c === 'inv') {
      if (this.screen === 'chest' || this.screen === 'dispenser' || this.screen === 'hopper') tryInto([...Array(this.data.be.items.length).keys()].map(i => ({ c: 'be', i })));
      else if (this.screen === 'furnace') { if (SMELT[s.id]) tryInto([{ c: 'be', i: 0 }]); else if (FUEL[s.id]) tryInto([{ c: 'be', i: 1 }]); else tryInto(ref.i < 9 ? inv(9, 36) : inv(0, 9)); }
      else if (this.screen === 'enchanting') { if (s.id === 'lapis_lazuli') tryInto([{ c: 'tmp', i: 1 }]); else if (!this.data.tmp[0]) { this.data.tmp[0] = Object.assign({}, s, { count: 1 }); s.count--; } }
      else if (this.screen === 'anvil') tryInto([{ c: 'tmp', i: 0 }, { c: 'tmp', i: 1 }]);
      else if (ITEMS[s.id].armor && (this.screen === 'inventory') && !p.armor[ITEMS[s.id].armor.slot]) tryInto([{ c: 'armor', i: ITEMS[s.id].armor.slot }]);
      else tryInto(ref.i < 9 ? inv(9, 36) : inv(0, 9));
    } else tryInto(inv(9, 36).concat(inv(0, 9)).reverse().reverse());
    if (s.count <= 0) this.set(ref, null);
  },
  collectAll(ref) {
    const p = this.game().player; const c = p.cursor; if (!c) return;
    const max = itemMaxStack(c.id);
    for (const d of this.slotEls) {
      const r = d._ref; if (r.c === 'result' || r.c === 'creative' || r.c === 'trash') continue;
      const s = this.get(r); if (!s || !sameItem(s, c)) continue;
      const k = Math.min(max - c.count, s.count); c.count += k; s.count -= k; if (s.count <= 0) this.set(r, null);
      if (c.count >= max) break;
    }
    this.refresh();
  },
  swapHotbar(ref, n) {
    const p = this.game().player; if (ref.c === 'creative') { p.inv[n] = makeStack(ref.id, itemMaxStack(ref.id)); this.refresh(); return; }
    if (ref.c === 'result') return;
    const a = this.get(ref), b = p.inv[n]; if (b && !this.accepts(ref, b)) return;
    this.set(ref, b); p.inv[n] = a; this.refresh();
  },
  swapOffhand(ref) { const p = this.game().player; if (ref.c === 'creative' || ref.c === 'result') return; const a = this.get(ref); this.set(ref, p.offhand); p.offhand = a; this.refresh(); },
  dropFromSlot(ref, all) {
    const g = this.game(); const s = this.get(ref); if (!s) return;
    if (ref.c === 'creative') { g.throwItem(makeStack(ref.id, all ? itemMaxStack(ref.id) : 1)); return; }
    if (ref.c === 'result') return;
    const n = all ? s.count : 1; g.throwItem(Object.assign({}, s, { count: n })); s.count -= n; if (s.count <= 0) this.set(ref, null); this.refresh();
  },
  dropCursor(one) {
    const g = this.game(); const p = g.player; if (!p.cursor) return;
    if (one) { g.throwItem(Object.assign({}, p.cursor, { count: 1 })); p.cursor.count--; if (p.cursor.count <= 0) p.cursor = null; }
    else { g.throwItem(p.cursor); p.cursor = null; }
    this.refresh();
  },
  closeContainer() {
    const g = this.game(); const p = g.player; if (!p) return;
    if (this.craftGrid) for (let i = 0; i < this.craftGrid.length; i++) { const s = this.craftGrid[i]; if (s) { const l = p.give(s); if (l) g.throwItem(Object.assign({}, s, { count: l })); this.craftGrid[i] = null; } }
    if (p.cursor) { const l = p.give(p.cursor); if (l) g.throwItem(Object.assign({}, p.cursor, { count: l })); p.cursor = null; }
    if (this.data && this.data.tmp) for (let i = 0; i < this.data.tmp.length; i++) { const s = this.data.tmp[i]; if (s) { const l = p.give(s); if (l) g.throwItem(Object.assign({}, s, { count: l })); this.data.tmp[i] = null; } }
    this.craftGrid = null; this.drag = null;
  },
  refresh() {
    if (!this.slotEls) return;
    const g = this.game(); const p = g.player; if (!p) return;
    if (!this._inUpd && (this.screen === 'anvil' || this.screen === 'enchanting')) { this._inUpd = true; try { if (this.screen === 'anvil') this.updateAnvil(); else this.updateEnchanting(); } finally { this._inUpd = false; } }
    for (const d of this.slotEls) {
      const s = this.get(d._ref); const cv = d.firstChild; const R = iconRes(); if (cv.width !== R) cv.width = cv.height = R; const x = cv.getContext('2d');
      x.clearRect(0, 0, R, R);
      if (s) { x.imageSmoothingEnabled = false; x.drawImage(Icons.forStack ? Icons.forStack(s) : Icons.get(s.id), 0, 0, R, R); }
      let cnt = d.querySelector('.cnt'); if (!cnt) { cnt = el('span', { class: 'cnt' }); d.append(cnt); }
      cnt.textContent = s && s.count > 1 && d._ref.c !== 'creative' ? s.count : '';
      d.classList.toggle('glint', !!(s && (s.ench || s.stored || (ITEMS[s.id] && ITEMS[s.id].foil))));
      d.classList.toggle('has', !!s);
      let dur = d.querySelector('.dur'); const def = s && ITEMS[s.id];
      if (s && def.durability && s.damage > 0) { if (!dur) { dur = el('span', { class: 'dur' }, el('i')); d.append(dur); } const f = 1 - s.damage / def.durability; dur.firstChild.style.width = (f * 100) + '%'; dur.firstChild.style.background = `hsl(${Math.round(f * 120)},100%,50%)`; } else if (dur) dur.remove();
    }
    // cursor
    const c = this.cursorEl;
    if (p.cursor) {
      c.style.display = 'block'; if (this.mx !== undefined) this.placeCursor(this.mx, this.my); // at the mouse right away, not where it was last shown
      const cv = c.querySelector('canvas'); const R = iconRes(); if (cv.width !== R) cv.width = cv.height = R; const x = cv.getContext('2d'); x.clearRect(0, 0, R, R); x.imageSmoothingEnabled = false; x.drawImage(Icons.forStack ? Icons.forStack(p.cursor) : Icons.get(p.cursor.id), 0, 0, R, R);
      c.querySelector('.cnt').textContent = p.cursor.count > 1 ? p.cursor.count : '';
    } else c.style.display = 'none';
    this.updateDoll();
  },
  updateDoll() {
    const cv = document.getElementById('dollcv'); if (!cv) return;
    const x = cv.getContext('2d'); x.clearRect(0, 0, 64, 128); x.imageSmoothingEnabled = false;
    const sk = entitySkin('player');
    // simple front view from the skin's front faces
    x.drawImage(sk, 8, 8, 8, 8, 16, 4, 32, 32); x.drawImage(sk, 20, 20, 8, 12, 16, 36, 32, 48); x.drawImage(sk, 44, 20, 4, 12, 0, 36, 16, 48); x.drawImage(sk, 44, 20, 4, 12, 48, 36, 16, 48);
    x.drawImage(sk, 4, 20, 4, 12, 16, 84, 16, 40); x.drawImage(sk, 4, 20, 4, 12, 32, 84, 16, 40);
  },
  // the carried item is centred on the mouse pointer (AbstractContainerScreen renders it at mouse - 8)
  placeCursor(x, y) { const c = this.cursorEl; const w = c.offsetWidth || 32 * this.slotScale(), h = c.offsetHeight || w; c.style.left = (x - w / 2) + 'px'; c.style.top = (y - h / 2) + 'px'; },
  onMouseMove(e) {
    this.mx = e.clientX; this.my = e.clientY;
    if (this.cursorEl.style.display === 'block') this.placeCursor(e.clientX, e.clientY);
    // tooltip
    const t = this.tooltip;
    if (this.hover && this.screen && CONTAINER_SCREENS.includes(this.screen) && !this.game().player.cursor) {
      const s = this.get(this.hover);
      if (s) {
        const d = ITEMS[s.id];
        t.innerHTML = '';
        t.append(el('div', { class: 'tname' + (s.ench || s.stored ? ' tench' : '') }, s.name ? s.name : d.name));
        for (const [k, l] of Object.entries(s.ench || s.stored || {})) if (ENCHANTS[k]) t.append(el('div', { class: 'tsub' }, enchName(k, l)));
        if (d.durability) t.append(el('div', { class: 'tsub' }, 'Durability: ' + (d.durability - (s.damage || 0)) + ' / ' + d.durability));
        if (d.food) t.append(el('div', { class: 'tsub' }, 'Restores ' + d.food.hunger / 2 + ' hunger'));
        if (d.attack) t.append(el('div', { class: 'tblue' }, d.attack + ' Attack Damage'), el('div', { class: 'tblue' }, d.attackSpeed + ' Attack Speed'));
        if (d.armor) t.append(el('div', { class: 'tblue' }, '+' + d.armor.points + ' Armor'));
        t.append(el('div', { class: 'tid' }, 'minecraft:' + s.id));
        t.style.display = 'block'; t.style.left = (e.clientX + 14) + 'px'; t.style.top = (e.clientY - 20) + 'px';
      } else t.style.display = 'none';
    } else t.style.display = 'none';
  },
  slotScale() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gs')) || 2; },
  tickUI() {
    if (this.screen === 'furnace' && this.furnaceEls) {
      const be = this.data.be; this.furnaceEls.prog.style.width = Math.round((be.cook || 0) / (be.cookTotal || 200) * 100) + '%';
      this.furnaceEls.flame.style.opacity = be.burn > 0 ? 0.3 + 0.7 * (be.burn / Math.max(1, be.burnTotal)) : 0;
      this.furnaceEls.flame.style.height = be.burn > 0 ? Math.round(be.burn / Math.max(1, be.burnTotal) * 100) + '%' : '0%';
      this.refresh();
    }
    if (this.screen === 'chest' || this.screen === 'inventory' || this.screen === 'crafting') { /* nothing dynamic */ }
  },
};
const ABOUT_HTML = `<p>This is an original, from-scratch browser recreation of Minecraft Java Edition gameplay, aiming at version 1.21.11 behaviour where practical. It is <b>not</b> a perfect or complete recreation and contains no Mojang code or assets.</p>
<p><b>Implemented:</b> seeded terrain with 25 biomes, caves, ores, trees, rivers, oceans and dungeons (monster rooms with spawners and loot chests); chunked WebGL2 rendering with greedy meshing, smooth lighting and frustum culling; sky &amp; block light; day/night, rain/snow/thunder; Survival, Creative, Adventure and Spectator modes; Java movement constants; block breaking with tool speeds and harvest levels (including the 1.21.9 copper tools and armor); drops and XP; about 345 blocks including full wood sets, stone variants, 16-colour wool/glass/terracotta/concrete/carpet, walls, panes, fence gates, lanterns and campfires; inventory, crafting (2x2 and 3x3), furnaces, chests, hoppers, droppers and dispensers; enchanting tables (vanilla cost and selection algorithm), enchanted books, anvils (combine, repair, rename) and the effects of 22 enchantments; health, hunger, saturation, armor, fall/drowning/lava/fire damage, death and respawn; beds; fire that spreads and burns (with the 1.21.11 fire_spread_radius_around_player rule); mobs (pig, cow, sheep, chicken, zombie, drowned, skeleton, creeper, spider, enderman, slime, witch); wolves and cats (taming, sitting, following and defending their owner, dyed collars, wolf armour, the biome variants and the 1.21.5 wolf sound variants, cats in villages and their morning gifts); horses, donkeys, llamas and camels (taming by riding, saddles, horse armour, chests, llama carpets and spit, the jump bar, the camel's dash and sitting, foals that mix their parents' stats, the horse inventory screen); ghasts and their fireballs (which can be batted back), piglins (gold armour, admiring and bartering gold, crossbows, zombification), zombified piglins, hoglins and zoglins, magma cubes; zombie villagers (infection and curing with Weakness and a golden apple), endermites, phantoms (insomnia), breezes and wind charges, armadillos (rolling up, scutes, brushing); brewing (the brewing stand with blaze-powder fuel and every vanilla mix, drinkable, splash and lingering potions with their clouds, tipped arrows, the 1.21 Wind Charged, Weaving, Oozing and Infested effects, effects on mobs, the Turtle Shell); cauldrons that hold water or lava (buckets, bottles, rain, washing dyed shulker boxes, putting out burning mobs and players); slime blocks; shields (blocking from the front, knockback, durability, axes disabling them, banner colours and patterns on the icon), double chests (54 slots, hoppers see both halves), minecarts with a chest, a hopper or TNT, activator rails (throwing riders off, lighting TNT carts, stopping hopper carts); the loom and banner patterns (all but the brand-logo and creature-face ones; patterns show on placed banners and banner icons, copy with a blank banner and wash off in a cauldron), glow item frames and maps in item frames, leads (tying animals, fence knots, pulling, snapping) and name tags shown when you look at a named mob, the open book on lecterns; the smithing table (netherite upgrades, all 18 armour trims shown on icons and worn armour; templates duplicate with diamonds and are found in end cities, fortresses, strongholds and bastions, which hold the netherite upgrade template), the grindstone, the stonecutter (recipes derived from the stone families), the cartography table (zoom out, copy, lock), maps (filled around you, saved with the world, held in your hands), working compasses, recovery compasses and clocks, books and quills (writing, signing, copying), lecterns (pages, Take Book, redstone pulse), advancements (the five vanilla tabs for everything this game has, with the toasts, chat announcements, /advancement and the L key; Adventuring Time, Monsters Hunted, Two by Two, A Balanced Diet and A Furious Cocktail count only the biomes, mobs, animals, foods and effects that exist here), statistics with sortable item columns, the mob spinning in spawners, banner patterns on the 3D shield; desert pyramids (the TNT room under the floor and the sand cellar), jungle temples (tripwire arrow traps and the three-lever hidden room, the lever puzzle checked by the game rather than built from pistons), igloos with their basements, shipwrecks with treasure maps, buried treasure and trail ruins (placed like vanilla; igloos, shipwrecks and trail ruins drawn from rules in the shape of the vanilla templates), brushing suspicious sand and gravel for pottery sherds and other finds, tripwires and hooks, /locate structure, arrow keys to turn the camera (for a MacBook trackpad, which macOS ignores while keys are held); crimson and warped forests (nylium, huge fungi that also grow from bone meal, roots, sprouts, weeping and twisting vines, wart blocks and shroomlights, each biome's fog, spores, ambient sounds and spawns, hoglins backing away from warped fungus); bastion remnants (placed like vanilla, but a smaller rule-built blackstone bastion rather than the vanilla jigsaw templates, in three kinds: housing, hoglin stable and treasure room, with the vanilla bastion loot, magma cube spawners in the treasure room, and piglins and hoglins); blackstone, basalt and iron chains; ancient debris in the Nether and the netherite chain (scrap, ingots, blocks, items that survive lava), worn armour drawn on the player; fishing (casting, the bobber with bite timing and open-water treasure, the vanilla fish, junk and treasure tables, Luck of the Sea and Lure, hooking and pulling mobs); crossbows (charging, Quick Charge, Multishot, Piercing, firework rockets from the off hand); Mending, Frost Walker (frosted ice), Depth Strider, Soul Speed (and the soul-sand slowdown), Swift Sneak, Sweeping Edge and the curses of Binding and Vanishing; farming, breeding and egg laying; villages with villagers (biome types, the 13 professions and nitwits, job sites claimed like points of interest, the daily work/meet/sleep schedule with beds and doors, panic, gossip and reputation, breeding) and trading (the Java 1.21 trade pools, prices with demand and reputation, villager levels and restocking); iron golems (built or summoned by villagers, defending villages); composters, barrels, smokers, blast furnaces, bells and the other job-site blocks; water and lava flow; redstone dust, torches, repeaters, comparators, observers, levers, buttons, pressure plates, lamps, pistons, TNT, doors, gates; rails, powered and detector rails, minecarts, boats; snowballs, eggs and ender pearls; the Nether with portals, nether fortresses (blazes, wither skeletons, nether wart) and strongholds (silverfish, libraries, the end portal room); eyes of ender; The End (the main island with its obsidian spikes and end crystals, the Ender Dragon fight with its vanilla phases, the exit portal, the dragon egg, end gateways to the outer islands with chorus plants, respawning the dragon with four crystals; end cities with their towers, bridges, loot rooms and end ships, shulkers and shulker bullets, shulker boxes, elytra gliding, firework rockets and firework stars (all five shapes, trails, twinkle and fade), item frames, purpur, end rods, dragon heads and the 16 dyed shulker boxes; the End Poem and the credits, read from your own assets); chat and commands (including /enchant); IndexedDB saves with export/import. With your own Java 1.21.11 assets imported (Options → Textures &amp; Sounds) blocks and items are rendered from the vanilla blockstate, model and item-definition JSON with the original PNGs; without them, original placeholder art is used. Soul sand valleys (soul sand and soul soil, basalt pillars, bone-block fossils, soul fire, falling ash, skeletons and ghasts) and basalt deltas (basalt, blackstone, lava deltas rimmed with magma, white ash, magma cubes), with their fog, ambience and the Hot Tourist Destinations advancement; striders (walking on lava, shivering and purple off it, hurt by water, saddles, steering with a warped fungus on a stick and its boost, breeding with warped fungus, This Boat Has Legs and Feels Like Home); decorated pots (the diamond recipe of bricks and sherds, each sherd's picture on its side, holding a stack, wobbling, shattering into sherds or dropping whole, Careful Restoration); ocean ruins (cold stone-brick and warm sandstone ruins and clusters, loot chests, suspicious sand and gravel with their archaeology loot, drowned) and swamp huts (a witch and a black cat), all findable with /locate. Room for 1023 block types (older saves convert on load). Ocean life: kelp forests that grow, seagrass, coral reefs in five colours with coral fans and sea pickles in warm oceans (corals die out of water), bubble columns over soul sand and magma, and flower pots for every pottable plant. Caves: amethyst geodes with growing buds, the spyglass and tinted glass; dripstone caves with pointed dripstone in all five thicknesses (stalagmites double fall damage); lush caves with moss, azaleas and azalea trees, cave vines and glow berries, spore blossoms, dripleaves that tilt, hanging roots and glow lichen. Soul torches, soul lanterns and soul campfires; the respawn anchor (charge with glowstone, respawn in the Nether, explodes elsewhere); the lodestone and lodestone compasses; spears in seven tiers with the jab and the charge; with their advancements. Room for 4096 textures (two texture arrays). Copper in four oxidation stages (blocks, cut, chiseled, grates, stairs, slabs, doors, trapdoors, copper bulbs) that weathers over time and scrapes back with an axe; lightning rods that catch lightning, give a redstone pulse and clean the copper they stand on; lightning strikes in thunderstorms; the crafter. Cherry groves (cherry trees, falling petals, pink petals) and mangrove swamps (mud, mangrove trees on roots, propagules), with their full wood sets, mud and packed mud; the deep dark's sculk, sculk veins, sculk sensors (heard footsteps and blocks give a redstone signal), shriekers and catalysts that spread sculk where mobs die. Dripstone dripping into cauldrons and growing longer, Lunge, spears on zombies and piglins, soul campfires burning harder. Pale gardens (pale oaks, pale moss, pale hanging moss, eyeblossoms that open at night) and bamboo jungles (bamboo that grows, scaffolding you can stand on, climb and sneak down through), with the pale oak and bamboo wood sets; flooded mangrove swamps; copper torches, copper lanterns, bars and chains that weather; copper nuggets; cherry, mangrove and pale oak boats.</p>
<p><b>Also implemented:</b> the mushroom fields biome (mycelium islands far out at sea, huge red and brown mushrooms, no hostile mob spawns, mycelium spreading and spores, mushroom stew, huge mushrooms from bone meal); desert wells (with suspicious sand) and buried fossils in deserts and swamps; waterlogging of ordinary blocks (slabs, stairs, fences, walls, panes, trapdoors, ladders, lanterns, chains, rods, scaffolding, amethyst buds, dripstone, dripleaves, grates, pots and more: placing them in water keeps the water, buckets fill and empty them, breaking them leaves the water, and you swim in them); dripping stalactites growing stalagmites up from the floor; importing Minecraft Java worlds saved by 1.16 or newer (a .zip of the world folder or the folder itself: blocks with their states, chests and other containers with their items and enchantments, the player's position, inventory, armour, health, food and XP, the seed, game mode, spawn and time; blocks this game lacks become air and are listed); internet multiplayer (server names and invite codes connect browsers directly over the internet with WebRTC; strict networks that block direct connections need a TURN relay server, set with the Relay button on the Multiplayer screen); multiplayer protection: the host checks everything joined players send (reach and distance for block edits, containers, attacks and new entities, movement speed and teleporting, dimension changes only at portals, the game mode decided by the host, damage and explosion caps, chat and fake system messages), rate limits and size limits on every message with kicking for flooding, a private key per player so nobody can take over another player's name and inventory, an optional server password checked by challenge and response (the password never crosses the matchmaking server; five wrong tries lock it for a minute), limits on join requests, a maximum player count, and /kick, /ban, /pardon and /banlist for the host; a joined game likewise refuses malformed data from a host.</p>
<p><b>Also implemented (batch 10):</b> signs and hanging signs in every wood (standing, on walls, hanging from ceilings and from wall beams; front and back text written in an edit screen; dye colours, glow ink sacs and ink sacs; they drop when their support goes; signs from Java worlds keep their text); stripping logs, wood, stems, hyphae and bamboo blocks with an axe, with wood and hyphae blocks; the bamboo raft; copper chests that weather in four stages, join into double chests and are scraped back with an axe; the crafter's slot toggles (disabled slots take no items and count for comparators); water flowing out of waterlogged blocks (not through full faces), and waterlogged chests and signs. Signs cannot be waxed (no honeycomb without bees).</p>
<p><b>Also implemented (batch 11, plants and farming):</b> pumpkin and melon seeds and stems (a grown stem puts its fruit on a free side on farmland or dirt and bends toward it, and goes back when the fruit is taken); beetroots, beetroot seeds and beetroot soup; cocoa beans on jungle logs; sweet berry bushes (picking, thorns that slow and hurt); vines (climbable, spreading by the vanilla rules, shears only); lily pads (placed on water, broken by boats); tall grass, large ferns, sunflowers, lilacs, rose bushes and peonies; the four tulips and lily of the valley; and the 1.21.5 plants: bushes, firefly bushes (light, fireflies, night sound), wildflowers, leaf litter, cactus flowers and short and tall dry grass. Growth follows the vanilla code: crops and stems grow with chance 1 / (floor(25 / points) + 1) from the farmland around them, halved for crowded rows and diagonals, and need light 9; beetroots skip a third of their random ticks; cocoa grows 1 in 5 per random tick, berry bushes 1 in 5 with light 9; cactus flowers grow at age 8 (10%, or 25% on a cactus three high). Bone meal is vanilla too (+2 to +5 stages for crops, about +1 for beetroots, short grass to tall grass, tall flowers drop a copy, bushes spread). Also the poisonous potato, glow ink sacs as an item, the vanilla dyes, compost chances, fuel, seeds in dungeon and mineshaft chests, leaves smelting into leaf litter, and mushroom stew's saturation fixed to 7.2. In the world: vines and cocoa on jungle trees (vanilla decorator chances), vines in swamps, lily pads, sweet berry patches in taigas, beetroots in village farms, cactus flowers on a quarter of cacti; tall grass, large ferns, double flowers, bushes, firefly bushes, wildflowers, leaf litter and dry grass use close approximations of the vanilla placements.</p>
<p><b>Also implemented (batch 12, building block sets):</b> the crimson and warped wood sets (stairs, slabs, fences, fence gates, doors, trapdoors, buttons, pressure plates; not flammable and not furnace fuel, like vanilla); the tuff family (tuff, polished tuff and tuff bricks with slabs, stairs and walls; chiseled tuff and chiseled tuff bricks); red sandstone (plain, chiseled, cut, smooth, with slabs, stairs and a wall) and the missing sandstone slabs and stairs; quartz bricks, chiseled and smooth quartz, quartz slabs and stairs; blackstone and polished blackstone slabs, stairs and walls, the polished blackstone button and pressure plate; red nether bricks with slabs, stairs and a wall, chiseled and cracked nether bricks, the nether brick wall; end stone brick and mud brick slabs, stairs and walls; andesite, diorite, granite, mossy stone brick, deepslate brick and deepslate tile walls; polished deepslate pieces and cracked deepslate tiles; infested deepslate; the 16 stained glass panes; raw iron, copper and gold blocks; blue ice. All with their vanilla crafting, smelting and stonecutter recipes, hardness and tools. Red sandstone generates where badlands red sand would float, as in vanilla (rare). Blue ice is craftable and, since batch 15, generates in icebergs. Also: cherry, mangrove, pale oak and bamboo wood now burn, and the new tall plants and vines are flammable.</p>
<p><b>Also implemented (batch 13, redstone and utility blocks):</b> note blocks (the 16 instruments chosen by the block below, 25 notes, right-click to tune, played on a hit and on a rising redstone edge, a dragon head on top imitates the dragon); jukeboxes and all 21 music discs (the records play from your imported assets, louder the closer you are, up to 64 blocks; background music waits; "Now Playing"; a redstone signal of 15 while playing; comparators read the disc value; hoppers insert and remove discs; creepers killed by skeletons drop the C418 discs; discs in dungeon, stronghold and bastion chests); daylight detectors (the vanilla formula every 20 ticks, inverted mode); target blocks (signal by how close to the centre a projectile lands, 20 ticks for arrows and 8 for other projectiles); light and heavy weighted pressure plates (by number of entities); trapped chests (power while open, strong downward); ender chests (one inventory per player, saved with the player); calibrated sculk sensors (16-block range, frequency filter on the amethyst side); chiseled bookshelves (six slots chosen by where you click, comparator = last slot used, hoppers). Redstone also gained: vibration frequencies for sculk sensors (block place 13, break 12, change 11, open 10, close 9, eat 8, damage 7, projectile landing 2, step 1, death and explosion 15) with travel time and wool blocking; comparators reading cake, cauldrons, composters, end portal frames, respawn anchors, lecterns, decorated pots, jukeboxes, bookshelves, sculk sensors and item frames, also through a block; repeater locking; piston quasi-connectivity; slime blocks moving whole structures (the vanilla 12-block structure rules) and launching entities; bells ringing on redstone; the per-material button, pressure plate, door, trapdoor and fence gate sounds. Approximations: in multiplayer, a trapped chest only counts the host player, and other players hear a record only within 12 blocks of the jukebox. Allays and parrots do not react to records, because neither mob is in the game. The "Tears" and "Lava Chicken" discs and the 5 / Relic / Creator / Precipice sources (ancient cities, trail ruins, trial chambers) are not obtainable except in Creative.</p>
<p><b>Also implemented (batch 14):</b> candles in 17 colours (1-4 per block, 3 light per lit candle, lit with flint and steel, fire charges or burning arrows, put out by hand or water, flickering flames and smoke) and the 17 candle cakes (eating one drops the candle); bundles in 17 colours (a mixed stack worth 64: items weigh 64 / their stack size, a bundle inside weighs 4 + its contents, left-click to put in, right-click to take the selected stack out, the mouse wheel picks it, the tooltip shows the contents and how full it is, using a bundle in hand empties it, dyeing keeps the contents); shelves for all 12 woods (three slots that swap with your hand, items shown on the shelf, comparator 1 / 2 / 4 per filled slot; when powered, up to three side-by-side shelves of the same wood join and swap with the rightmost 3, 6 or 9 hotbar slots); chest boats for every wood and the bamboo chest raft (27 slots, opened by sneak-using it or with the inventory key while riding; breaking one drops the chest boat and its contents). Candles cannot be crafted in survival: the recipe needs honeycomb, which comes from bees, and bees are not in the game. Hoppers do not reach chest boats, and in multiplayer a chest boat's chest is only kept on the host.</p>
<p><b>Also implemented (batch 15):</b> armor stands (placed facing you, armour, pumpkins and the dragon head put on and taken off by where you click, two quick hits or one arrow break them, fire burns them, explosions break them without dropping the stand, dispensers place them and dress them); spectral arrows (Glowing for 10 seconds, shown as a white outline and through walls, from bows, crossbows and dispensers; tipped arrows now fly from dispensers and show their own texture); the enchanted golden apple (Regeneration II, Absorption IV, Resistance and Fire Resistance; found in dungeon, mineshaft, desert pyramid and ruined portal chests, not craftable, like vanilla); sponges (soak up water up to 6 blocks away and 65 blocks in all, then turn wet; a wet sponge dries at once in the Nether and in a furnace); powder snow and the powder snow bucket (you sink in unless you wear leather boots, you are slowed, after 7 seconds inside you freeze and take damage every 2 seconds unless you wear leather armour, a frosty overlay, burning things melt it; it generates in patches on snowy slopes and groves); nether gold ore (2-6 gold nuggets, angers piglins); lightning rods that weather like copper and are scraped back with an axe; the trident (thrown after 10 ticks of drawing, 8 damage, held as the 3D trident; Loyalty brings it back, Riptide launches you in water or rain, Channeling calls lightning in a thunderstorm, Impaling hurts water mobs more; drowned may carry one, throw it and drop it); the carrot on a stick (saddle a pig, ride and steer it, boost it for 7 durability; it wears out into a fishing rod; shears take a saddle back off pigs and striders); the furnace minecart (coal or charcoal gives 3 minutes of push); icebergs of packed ice and blue ice in frozen oceans. Not done: sponges only come from creative mode (no ocean monuments), armor stand arms and poses (the /data editing of them), skeletons turning into strays in powder snow (there are no strays), powder snow in cauldrons and from dispensers, frozen hearts, and the lit look of a running furnace minecart. In multiplayer a trident thrown by a joined player is not picked back up by them.</p>
<p><b>Not implemented (honest list):</b> advancements for things the game does not have (raids, trial chambers, the Wither, beacons, sniffers, axolotls, parrots and the rest), mob heads other than the dragon head, mules, raids and wandering traders, trial chambers (breezes spawn from eggs only), ocean monuments, the creaking and its heart (the pale garden has no creaking), pandas, the warden and the darkness effect (shriekers only shriek), waxing copper (no honeycomb without bees), the trial chambers' vaults, sniffers and their eggs, mansions, trial chambers and ancient cities, trades for items the game does not have yet, many other mobs (foxes, rabbits, bees, axolotls, the 1.21.11 nautiluses and camel husks), biome-blended world generation identical to Java, saving worlds back to Java format (Java worlds can be imported, not exported), Java world entities and biomes (imports bring blocks, containers, the player and level settings only), full anti-cheat for multiplayer (each player's inventory is kept by their own game, so a modified game can still give itself items in survival; the host only refuses what it can check: reach, speed, mode, damage and impossible values), encryption beyond WebRTC's own (connections are already encrypted end to end by the browser). Terrain uses an original generator modelled on the 1.18+ pipeline (climate noises, 3D density, noise caves, aquifers, ore veins, vanilla biome rules, villages, mineshafts, ruined portals), so seeds do not reproduce Java Edition worlds (and areas you never explored in an imported Java world are filled by this generator, so they can meet the imported terrain at a seam); worlds created before generator version 2 keep their original terrain (slime chunks use the vanilla formula, though). Some numbers are approximations (mob AI and pathfinding, leaf decay, explosion exposure, copper axe/shovel/hoe and helmet/leggings/boots stats, copper enchantability, rail auto-shaping in unusual layouts, the spear charge's timings, the Lunge enchantment's push, the cherry, mangrove and deep dark regions (from noise layered over the climate biome map), lightning only during thunder near the player, the shapes of coral reefs, the caves' cave-biome regions, which are picked by 2D noise rather than the 3D biome map,).</p>`;
const ASSET_HELP_HTML = `<p>You can use textures, models and sounds from <b>your own</b> copy of Minecraft Java 1.21.11. Everything is processed locally in this browser tab and stored in this browser's IndexedDB — nothing is uploaded, and the game never loads assets from the internet.</p>
<ul><li><b>Client .jar</b> (<code>.minecraft/versions/1.21.11/1.21.11.jar</code>), an <b>assets ZIP</b> extracted from it, or a <b>resource pack .zip</b>: when the pack contains vanilla <code>blockstates/</code> and <code>models/</code> JSON, blocks are built from those models (parents, texture references, element rotations, face UVs, uvlock, variants and multipart, tint indexes, cullfaces) and items from <code>items/*.json</code> definitions with their display transforms (inventory, first-person, dropped). Textures are used as-is, with <code>.mcmeta</code> animation, cutout/translucent transparency and the grass/foliage colormaps for biome tinting. Chests and beds use the entity textures. Mob skins, sun/moon/clouds, HUD and container GUI textures, widget sprites (buttons, sliders, text fields) and the bitmap font are imported too. If the archive has <code>sounds.json</code> (the full assets ZIP does), sound events play the vanilla files with their weights, volumes and pitches, and the background music tracks are stored and streamed by situation (menu, biome, creative, Nether, underwater) with vanilla delays.</li>
<li><b>.minecraft/assets folder</b>: Java Edition keeps sounds outside the jar in hashed files. Choose the <code>assets</code> folder; the importer reads <code>indexes/*.json</code> and loads only the sounds this game uses from <code>objects/</code>.</li>
<li><b>Export standalone HTML</b> writes a copy of this game with the imported visual pack embedded, so it starts with your textures on any browser offline. The copy contains your asset files — it is for your own use, not for sharing.</li></ul>
<p>Not supported: shaders, language files, unifont (only the bitmap font sheets are used), entity models beyond the mobs implemented here, OptiFine/CIT features, block-entity renderers other than chests, beds, banners, shulker boxes, signs, the dragon head and the enchanting-table book.</p>`;
