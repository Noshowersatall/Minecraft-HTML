// ===== Java Edition screens: title, world selection/creation/editing, confirmations, loading, pause, death =====
const MCVERSION = '1.21.11';
Object.assign(UI, {
  mcScreen: false,
  inWorld() { const g = this.game(); return !!(g && g.world && g.player); },
  mc(def, data) {
    // the resize event can arrive a frame late on a busy page: lay out for the window as it is now
    const g = Game.instance; if (g && (g._lastW !== window.innerWidth || g._lastH !== window.innerHeight)) g.onResize();
    this.mcScreen = true; return MC.show(def, data || this.data);
  },
  backToMenu() { this.open(this.inWorld() ? 'pause' : 'title'); },
  // SystemToast (toast/system sprite, yellow title + white message)
  toast(t, err) {
    const g = this.game(); const gs = GUI.cs; const dur = 5000 * ((g && g.settings.notificationTime) || 1);
    const box = el('div', { class: 'mctoast' + (err ? ' err' : '') }); const lines = String(t);
    const title = err ? 'Error' : (this._toastTitle || 'Notice');
    box.append(el('div', { class: 'tt' }, title), el('div', { class: 'tm' }, lines));
    box.style.transform = `scale(${gs})`;
    let host = document.getElementById('mctoasts'); if (!host) { host = el('div', { id: 'mctoasts' }); document.body.append(host); }
    host.append(box); setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 600); }, dur);
  },
  // GenericMessageScreen / progress screen
  showLoading(t, pct) {
    const l = document.getElementById('loading'); l.style.display = 'block'; l.classList.add('mcload');
    if (!l._built) { l.innerHTML = ''; l._bg = el('div', { class: 'mcbg' }); l._layer = el('div', { class: 'gui' }); l._msg = el('div', { class: 'mct' }); l._sub = el('div', { class: 'mct' }); l._map = el('canvas', { class: 'chunkmap', width: 100, height: 100 }); l._layer.append(l._msg, l._sub, l._map); l.append(l._bg, l._layer); l._built = true; }
    if (!l._painted || l._kind !== (this.inWorld() ? 'w' : 't')) { l._kind = this.inWorld() ? 'w' : 't'; l._bg.innerHTML = ''; const save = MC.bg; MC.bg = l._bg; MC.paintBg('dirtload'); MC.bg = save; l._painted = true; }
    GUI.compute(this.game().settings.guiScale);
    const L = l._layer; L.style.width = GUI.W + 'px'; L.style.height = GUI.H + 'px'; L.style.transform = `scale(${GUI.cs})`;
    l._msg.textContent = t; l._msg.style.left = GUI.W / 2 + 'px'; l._msg.style.top = (GUI.H / 2 - 50) + 'px'; l._msg.style.transform = 'translateX(-50%)';
    l._sub.textContent = pct !== undefined ? Tr('menu.preparingSpawn', Math.floor(pct)) : ''; l._sub.style.left = GUI.W / 2 + 'px'; l._sub.style.top = (GUI.H / 2 - 30) + 'px'; l._sub.style.transform = 'translateX(-50%)';
    l._map.style.display = this.chunkMap ? 'block' : 'none'; l._map.style.left = (GUI.W / 2 - 50) + 'px'; l._map.style.top = (GUI.H / 2 - 10) + 'px';
  },
  hideLoading() { const l = document.getElementById('loading'); l.style.display = 'none'; this.chunkMap = null; },
});

// ---------- splash texts ----------
const Splash = {
  pick() {
    const d = new Date(); const m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && day === 24) return 'Merry X-mas!'; if (m === 1 && day === 1) return 'Happy new year!'; if (m === 10 && day === 31) return 'OOoooOOOoooo! Spooky!';
    const L = Assets.splashes; if (!L || !L.length) return null;
    return L[Math.floor(Math.random() * L.length)];
  },
};

const SCREENS = {};
// ---------- Title screen (TitleScreen) ----------
SCREENS.title = {
  bg: 'title',
  escape() { },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H;
    if (!d.splash && !g.settings.hideSplashTexts) d.splash = Splash.pick();
    const fade = !UI._titleShown; UI._titleShown = true;
    const wrap = el('div', { class: 'tfade' + (fade ? ' in' : '') }); c.place(wrap, 0, 0, W, H);
    const P = (n, x, y, w, h) => c.place(n, x, y, w, h, wrap);
    // logo (LogoRenderer: 256x44 at y=30, edition 128x14 below)
    if (Assets.gui.logo) { const lg = el('div', { class: 'mcimg' }); lg.style.backgroundImage = `url(${VGUI.sprite('logo')})`; lg.style.backgroundSize = '256px 64px'; lg.style.backgroundPosition = '0 0'; P(lg, Math.floor(W / 2) - 128, 30, 256, 44);
      if (Assets.gui.logo_edition) { const ed = el('div', { class: 'mcimg' }); ed.style.backgroundImage = `url(${VGUI.sprite('logo_edition')})`; ed.style.backgroundSize = '128px 16px'; P(ed, Math.floor(W / 2) - 64, 30 + 44 - 7, 128, 14); } }
    else { const t = el('div', { class: 'mct biglogo' }, 'BLOCKCRAFT'); P(t, Math.floor(W / 2), 34); }
    // splash (SplashRenderer)
    if (d.splash && !g.settings.hideSplashTexts) {
      const sp = el('div', { class: 'mct splash' }, d.splash); P(sp, Math.floor(W / 2) + 123, 69);
      c.tick(() => { const t = Date.now() % 1000; let f = 1.8 - Math.abs(Math.sin(t / 1000 * Math.PI * 2) * 0.1); f = f * 100 / (sp.firstChild ? sp.offsetWidth / 1 + 32 : 100); sp.style.transform = `rotate(-20deg) scale(${f}) translate(-50%, -8px)`; });
    }
    const l = Math.floor(H / 4) + 48; const x = Math.floor(W / 2) - 100;
    const btn = (y, label, fn, o = {}) => c.button(x, y, 200, 20, label, fn, Object.assign({ parent: wrap }, o));
    btn(l, Tr('menu.singleplayer'), () => UI.open('worlds', { fromTitle: true }));
    btn(l + 24, Tr('menu.multiplayer'), () => UI.open('join'));
    btn(l + 48, Tr('menu.online'), null, { active: false, why: 'Realms is not available in this offline browser recreation.' });
    const y2 = l + 72 + 12;
    c.icon(Math.floor(W / 2) - 124, y2, 20, 20, 'icon_language', () => UI.open('language', { from: 'title' }), { tooltip: Tr('options.language'), parent: wrap, alt: 'L' });
    c.button(Math.floor(W / 2) - 100, y2, 98, 20, Tr('menu.options'), () => UI.open('options', { from: 'title' }), { parent: wrap });
    c.button(Math.floor(W / 2) + 2, y2, 98, 20, Tr('menu.quit'), null, { parent: wrap, active: false, why: 'Close the browser tab to quit. Your worlds are saved in this browser.' });
    c.icon(Math.floor(W / 2) + 104, y2, 20, 20, 'icon_accessibility', () => UI.open('accessibility', { from: 'title' }), { tooltip: Tr('options.accessibility'), parent: wrap, alt: 'A' });
    // footer: version (left) and attribution link (right, opens Credits & Attribution like the copyright text)
    c.text(2, H - 10, 'Minecraft ' + MCVERSION + ' (browser recreation)', { parent: wrap });
    const cr = el('div', { class: 'mct link' }, 'Unofficial recreation. Not affiliated with Mojang.'); P(cr, W - 2, H - 10); cr.style.transform = 'translateX(-100%)'; cr.style.pointerEvents = 'auto';
    cr.addEventListener('click', () => UI.open('credits', { from: 'title' }));
    const nd = el('div', { class: 'mct' }, 'Not Made By Dimitri'); P(nd, W - 2, H - 20); nd.style.transform = 'translateX(-100%)';
    if (!Assets.sources.length && !Assets.embeddedSrc) c.text(Math.floor(W / 2), y2 + 30, 'Tip: import your own Minecraft 1.21.11 assets in Options → Resource Packs', { center: true, color: '#a0a0a0', parent: wrap });
  },
};
// ---------- Select World (SelectWorldScreen + WorldSelectionList) ----------
const fmtDate = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}, ${d.getHours() % 12 || 12}:${p(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`; };
SCREENS.worlds = {
  bg: 'panorama',
  escape() { UI.open('title'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(8, Tr('selectWorld.title'));
    const search = c.edit(cx - 100, 22, 200, 20, d.filter || '', (v) => { d.filter = v; draw(); }, { hint: Tr('selectWorld.search'), max: 32 });
    // import (not in the Java client: worlds are files there) sits beside the search box
    c.button(cx + 104, 22, 50, 20, 'Import...', () => fileIn.click(), { tooltip: 'Import a world file exported from this game (.bin)' });
    const fileIn = el('input', { type: 'file', accept: '.bin,.mcworld,application/octet-stream,*/*', style: 'display:none' }); c.layer.append(fileIn);
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files[0]; if (!f) return;
      try { UI.showLoading('Importing ' + f.name); const m = await g.storage.importWorld(f); UI.hideLoading(); UI._toastTitle = 'World imported'; UI.toast('Imported as "' + m.name + '"'); UI._toastTitle = null; d.sel = m.id; UI.open('worlds', d); }
      catch (e) { UI.hideLoading(); UI.toast('Import failed: ' + e.message + ' (no existing world was changed)', true); } finally { fileIn.value = ''; }
    });
    const top = 48, bot = H - 64;
    c.listBg(top, bot); c.separators(top, bot);
    const listBox = el('div', {}); c.place(listBox, 0, top, W, bot - top);
    const playB = c.button(cx - 154, H - 52, 150, 20, Tr('selectWorld.select'), () => play(), { active: false });
    c.button(cx + 4, H - 52, 150, 20, Tr('selectWorld.create'), () => UI.open('create', { back: 'worlds' }));
    const editB = c.button(cx - 154, H - 28, 72, 20, Tr('selectWorld.edit'), () => sel() && UI.open('editworld', { world: sel() }), { active: false });
    const delB = c.button(cx - 76, H - 28, 72, 20, Tr('selectWorld.delete'), () => { const w = sel(); if (!w) return; UI.open('confirm', { title: Tr('selectWorld.deleteQuestion'), msg: Tr('selectWorld.deleteWarning', w.name), yes: Tr('selectWorld.deleteButton'), no: Tr('gui.cancel'),
      onYes: async () => { UI.showLoading(Tr('menu.working')); try { await g.storage.deleteWorld(w.id); } catch (e) { UI.toast('Failed to delete world: ' + e.message, true); } UI.hideLoading(); d.sel = null; UI.open('worlds', d); }, onNo: () => UI.open('worlds', d) }); }, { active: false });
    const reB = c.button(cx + 4, H - 28, 72, 20, Tr('selectWorld.recreate'), () => { const w = sel(); if (w) UI.open('create', { back: 'worlds', from: w }); }, { active: false });
    c.button(cx + 82, H - 28, 72, 20, Tr('gui.back'), () => UI.open('title'));
    const sel = () => (d.worlds || []).find(w => w.id === d.sel);
    const play = () => { const w = sel(); if (w) UI.playWorld(w); };
    const draw = () => {
      listBox.innerHTML = ''; const all = d.worlds || []; const f = (d.filter || '').toLowerCase();
      const list = all.filter(w => !f || w.name.toLowerCase().includes(f) || w.id.toLowerCase().includes(f));
      const RH = 36, rowW = 270; const sb = c.scroll(0, 0, W, bot - top, list.length * RH + 4, { parent: listBox, sbx: cx + 124 + 14, offset: d.scroll || 0, onScroll: (o) => d.scroll = o });
      list.forEach((w, i) => {
        const row = el('div', { class: 'wrow' + (w.id === d.sel ? ' sel' : ''), tabindex: 0 }); const rl = cx - rowW / 2 + 2;
        row.style.left = (rl - 2) + 'px'; row.style.top = (i * RH + 2) + 'px'; row.style.width = rowW + 'px'; row.style.height = RH + 'px';
        const ic = el('div', { class: 'wicon' }); ic.style.backgroundImage = w.icon ? `url(${w.icon})` : (GSpr.url('unknown_server') ? `url(${GSpr.url('unknown_server')})` : 'none');
        const jn = el('div', { class: 'wjoin' }); const ju = GSpr.url('wl_join'), juh = GSpr.url('wl_join_hi'); if (ju) { jn.style.setProperty('--j', `url(${ju})`); jn.style.setProperty('--jh', `url(${juh || ju})`); } else jn.textContent = '▶';
        const modeKey = w.hardcore ? 'gameMode.hardcore' : 'gameMode.' + (w.gameMode || 'survival');
        const info = Tr(modeKey) + (w.cheats !== false && !w.hardcore ? ', ' + Tr('selectWorld.cheats') : '') + ', Version: ' + MCVERSION;
        row.append(ic, jn, el('div', { class: 'mct wn' }, w.name), el('div', { class: 'mct wl', style: '--sh:#202020' }, w.id + ' (' + fmtDate(w.lastPlayed || w.created) + ')'), el('div', { class: 'mct wl', style: 'top:21px;--sh:#202020' }, info));
        row.addEventListener('mousedown', (e) => { if (d.sel !== w.id) { d.sel = w.id; [...sb.inner.children].forEach(r => r.classList.toggle('sel', r === row)); upd(); } });
        row.addEventListener('dblclick', play); jn.addEventListener('click', (e) => { e.stopPropagation(); d.sel = w.id; play(); }); ic.addEventListener('click', (e) => { e.stopPropagation(); d.sel = w.id; play(); });
        row.addEventListener('focus', () => { d.sel = w.id; [...sb.inner.children].forEach(r => r.classList.toggle('sel', r === row)); upd(); });
        row.addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); play(); } if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const sib = e.code === 'ArrowDown' ? row.nextSibling : row.previousSibling; if (sib) sib.focus({ preventScroll: true }); } });
        sb.inner.append(row);
      });
      upd();
    };
    const upd = () => { const on = !!sel(); for (const b of [playB, editB, delB, reB]) b.setActive(on); };
    if (d.worlds) draw();
    else { c.centered(top + 20, Tr('selectWorld.loading_list') === 'selectWorld.loading_list' ? 'Loading World List' : Tr('selectWorld.loading_list'), { color: '#a0a0a0' }); g.storage.listWorlds().then(ws => { d.worlds = ws; const auto = d.fromTitle; d.fromTitle = false; if (UI.screen !== 'worlds') return; if (!ws.length && auto) { UI.open('create', { back: 'title' }); return; } UI.mc(SCREENS.worlds, d); }).catch(e => UI.toast('Could not read saves: ' + e.message, true)); }
    setTimeout(() => search.focus({ preventScroll: true }), 0);
  },
};
// ---------- Edit World (EditWorldScreen) ----------
SCREENS.editworld = {
  bg: 'panorama',
  escape(d) { UI.open('worlds', { sel: d.world.id }); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2); const w = d.world;
    if (d.name === undefined) d.name = w.name;
    let y = Math.max(20, Math.floor(H / 2) - 104);
    c.centered(y, Tr('selectWorld.edit.title')); y += 20;
    c.text(cx - 100, y, Tr('selectWorld.enterName'), { color: '#a0a0a0' }); y += 12;
    const nameB = c.edit(cx - 100, y, 200, 20, d.name, (v) => { d.name = v; saveB.setActive(v.trim().length > 0); }, { max: 32 }); y += 28;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.resetIcon'), async () => { delete w.icon; await g.storage.putWorld(w); UI.open('editworld', d); }, { active: !!w.icon }); y += 24;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.openFolder'), null, { active: false, why: 'Worlds are stored inside the browser (IndexedDB), not in a folder.' }); y += 24;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.backup'), async () => {
      try { UI.showLoading(Tr('menu.working')); const { blob, name } = await g.storage.exportWorld(w.id); const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); UI.hideLoading(); UI._toastTitle = Tr('selectWorld.edit.backupCreated', w.id); UI.toast(name + ' (' + (blob.size / 1048576).toFixed(2) + ' MB)'); UI._toastTitle = null; }
      catch (e) { UI.hideLoading(); UI.toast(Tr('selectWorld.edit.backupFailed') + ': ' + e.message, true); }
    }, { tooltip: 'Downloads a backup file of this world (import it again from Singleplayer)' }); y += 24;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.backupFolder'), null, { active: false, why: 'Backups are downloaded by your browser instead.' }); y += 24;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.optimize'), null, { active: false, why: 'Not needed: worlds are always saved in the current format.' }); y += 24;
    c.button(cx - 100, y, 200, 20, Tr('selectWorld.edit.export_worldgen_settings'), () => {
      const j = JSON.stringify({ seed: w.seed, world_type: w.worldType || 'normal', generate_structures: w.structures !== false, bonus_chest: !!w.bonusChest }, null, 2);
      el('a', { href: URL.createObjectURL(new Blob([j], { type: 'application/json' })), download: 'worldgen_settings_export.json' }).click();
    }); y += 28;
    const saveB = c.button(cx - 100, y, 98, 20, Tr('selectWorld.edit.save'), async () => { const n = d.name.trim(); if (!n) return; w.name = n; await g.storage.putWorld(w); UI.open('worlds', { sel: w.id }); });
    c.button(cx + 2, y, 98, 20, Tr('gui.cancel'), () => UI.open('worlds', { sel: w.id }));
    setTimeout(() => nameB.focus({ preventScroll: true }), 0);
  },
};
// ---------- Create New World (CreateWorldScreen with Game / World / More tabs) ----------
const GAME_MODES = ['survival', 'hardcore', 'creative'];
SCREENS.create = {
  bg: 'panorama',
  escape(d) { UI.open(d.back || 'worlds'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    if (!d.init) {
      d.init = true; const f = d.from;
      Object.assign(d, { tab: 0, name: f ? f.name : Tr('selectWorld.newWorld'), mode: f ? (f.hardcore ? 'hardcore' : (f.gameMode === 'creative' ? 'creative' : 'survival')) : 'survival', diff: f ? (f.difficulty ?? 2) : 2,
        cheats: f ? f.cheats !== false && !f.hardcore : false, cheatsTouched: !!f, seed: f ? String(f.seed) : '', type: f ? (f.worldType || 'normal') : 'normal', structures: f ? f.structures !== false : true, bonus: f ? !!f.bonusChest : false, rules: f && f.rules ? Object.assign({}, f.rules) : {} });
    }
    c.tabs(0, [Tr('createWorld.tab.game.title'), Tr('createWorld.tab.world.title'), Tr('createWorld.tab.more.title')], d.tab, (i) => { d.tab = i; UI.mc(SCREENS.create, d); });
    c.separators(null, H - 36);
    const create = async () => {
      const name = (d.name || '').trim() || Tr('selectWorld.newWorld');
      const seed = seedFromString(d.seed) || randomSeedString();
      const hard = d.mode === 'hardcore';
      const meta = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, seed, created: Date.now(), lastPlayed: Date.now(), version: SAVE_VERSION, genVersion: GEN_VERSION,
        gameMode: hard ? 'survival' : d.mode, hardcore: hard, difficulty: hard ? 3 : d.diff, cheats: hard ? false : !!d.cheats, worldType: d.type, structures: d.structures, bonusChest: d.bonus, dayTime: 0, gameTime: 0, rules: Object.keys(d.rules).length ? d.rules : undefined };
      try { await g.storage.putWorld(meta); } catch (e) { UI.toast('Could not create world: ' + e.message, true); return; }
      UI.playWorld(meta);
    };
    c.button(cx - 155, H - 28, 150, 20, Tr('selectWorld.create'), create);
    c.button(cx + 5, H - 28, 150, 20, Tr('gui.cancel'), () => UI.open(d.back || 'worlds'));
    const top = 24 + Math.max(8, Math.floor((H - 36 - 24 - 170) / 2));
    if (d.tab === 0) {
      c.text(cx - 104, top, Tr('selectWorld.enterName'), { color: '#e0e0e0' });
      const nm = c.edit(cx - 104, top + 12, 208, 20, d.name, (v) => d.name = v, { max: 32 });
      const modeVals = GAME_MODES.map(m => ({ v: m, label: Tr('selectWorld.gameMode.' + m) }));
      const info = c.text(cx, top + 66, '', { center: true, color: '#a0a0a0', w: 300 });
      const setInfo = () => { info.textContent = Tr('selectWorld.gameMode.' + d.mode + '.info'); };
      let diffB, cheatB;
      c.cycle(cx - 105, top + 40, 210, 20, Tr('selectWorld.gameMode'), modeVals, () => d.mode, (v) => { d.mode = v; if (!d.cheatsTouched) d.cheats = v === 'creative'; }, { after: () => UI.mc(SCREENS.create, d) });
      setInfo();
      const diffs = [0, 1, 2, 3].map(i => ({ v: i, label: Tr('options.difficulty.' + ['peaceful', 'easy', 'normal', 'hard'][i]) }));
      if (d.mode === 'hardcore') diffB = c.button(cx - 105, top + 96, 210, 20, Tr('options.generic_value', Tr('options.difficulty'), Tr('options.difficulty.hardcore')), null, { active: false });
      else diffB = c.cycle(cx - 105, top + 96, 210, 20, Tr('options.difficulty'), diffs, () => d.diff, (v) => d.diff = v, { tipFor: (v) => Tr('options.difficulty.' + ['peaceful', 'easy', 'normal', 'hard'][v] + '.info') });
      if (d.mode === 'hardcore') cheatB = c.button(cx - 105, top + 120, 210, 20, Tr('options.generic_value', Tr('selectWorld.allowCommands.new'), Tr('options.off')), null, { active: false });
      else cheatB = c.onOff(cx - 105, top + 120, 210, 20, Tr('selectWorld.allowCommands.new'), () => d.cheats, (v) => { d.cheats = v; d.cheatsTouched = true; }, { tooltip: Tr('selectWorld.allowCommands.info') });
      setTimeout(() => nm.focus({ preventScroll: true }), 0);
    } else if (d.tab === 1) {
      const types = [{ v: 'normal', label: Tr('generator.minecraft.normal') }, { v: 'flat', label: Tr('generator.minecraft.flat') }];
      c.cycle(cx - 155, top, 150, 20, Tr('selectWorld.mapType'), types, () => d.type, (v) => d.type = v);
      c.button(cx + 5, top, 150, 20, Tr('selectWorld.customizeType'), null, { active: false, why: 'World generation customization is not implemented.' });
      c.text(cx - 154, top + 32, Tr('selectWorld.enterSeed'), { color: '#a0a0a0' });
      const se = c.edit(cx - 154, top + 44, 308, 20, d.seed, (v) => d.seed = v, { hint: Tr('selectWorld.seedInfo'), max: 32 });
      c.onOff(cx - 155, top + 76, 150, 20, Tr('selectWorld.mapFeatures'), () => d.structures, (v) => d.structures = v, { tooltip: 'Dungeons (monster rooms); other structures are not generated by this recreation.' });
      c.onOff(cx + 5, top + 76, 150, 20, Tr('selectWorld.bonusItems'), () => d.bonus, (v) => d.bonus = v);
      c.text(cx, top + 108, 'The terrain generator is an original algorithm: seeds do not reproduce Java Edition terrain.', { center: true, color: '#707070', w: 310 });
    } else {
      c.button(cx - 105, top, 210, 20, Tr('selectWorld.gameRules'), () => UI.open('gamerules', { rules: d.rules, back: () => UI.mc(SCREENS.create, d), cur: 'create' }));
      c.button(cx - 105, top + 24, 210, 20, Tr('selectWorld.experiments'), null, { active: false, why: 'Experimental features are not available.' });
      c.button(cx - 105, top + 48, 210, 20, Tr('selectWorld.dataPacks'), null, { active: false, why: 'Data packs are not supported.' });
    }
  },
};
// ---------- Edit Game Rules (EditGameRulesScreen) ----------
const RULE_CATS = { player: ['keep_inventory', 'natural_health_regeneration', 'fall_damage', 'drowning_damage', 'fire_damage', 'immediate_respawn', 'respawn_radius', 'players_sleeping_percentage'],
  mobs: ['spawn_mobs', 'spawn_monsters', 'mob_griefing'], drops: ['block_drops', 'entity_drops', 'mob_drops'], updates: ['advance_time', 'advance_weather', 'random_tick_speed', 'fire_spread_radius_around_player', 'water_source_conversion', 'lava_source_conversion', 'tnt_explodes'],
  chat: ['show_death_messages', 'send_command_feedback'], misc: ['max_block_modifications'] };
const RULE_CAT_NAMES = { player: 'gamerule.category.player', mobs: 'gamerule.category.mobs', drops: 'gamerule.category.drops', updates: 'gamerule.category.updates', chat: 'gamerule.category.chat', misc: 'gamerule.category.misc' };
const RULE_CAT_FB = { player: 'Player', mobs: 'Mobs', drops: 'Drops', updates: 'World Updates', chat: 'Chat', misc: 'Miscellaneous' };
SCREENS.gamerules = {
  bg: 'panorama',
  escape(d) { d.back(); },
  build(c, d) {
    const W = c.W, H = c.H; const cx = Math.floor(W / 2); const rules = d.rules;
    c.centered(13, Tr('editGamerule.title') === 'editGamerule.title' ? 'Edit Game Rules' : Tr('editGamerule.title'));
    c.listBg(33, H - 33); c.separators(33, H - 33);
    const rows = []; for (const cat in RULE_CATS) { rows.push({ h: cat }); for (const r of RULE_CATS[cat]) if (GAMERULES[r]) rows.push({ r }); }
    const sb = c.scroll(0, 33, W, H - 66, rows.length * 24 + 8, { sbx: cx + 160, offset: d.scroll || 0, onScroll: (o) => d.scroll = o });
    rows.forEach((row, i) => {
      const y = 4 + i * 24;
      if (row.h) { const k = RULE_CAT_NAMES[row.h]; const s = Tr(k); c.text(cx, y + 6, s === k ? RULE_CAT_FB[row.h] : s, { center: true, color: '#ffff55', parent: sb.inner }); return; }
      const def = GAMERULES[row.r]; const key = 'gamerule.minecraft.' + row.r; const nm = Tr(key) === key ? row.r : Tr(key);
      const val = () => rules[row.r] !== undefined ? rules[row.r] : def.def;
      c.text(cx - 155, y + 6, nm, { parent: sb.inner });
      if (def.int) {
        const e = c.edit(cx + 61, y, 44, 20, String(val()), (v) => { const n = parseInt(v); if (/^-?\d+$/.test(v) && n >= def.int[0] && n <= def.int[1]) { rules[row.r] = n; e.style.color = ''; } else e.style.color = '#ff5555'; }, { parent: sb.inner, max: 10 });
      } else c.onOff(cx + 61, y, 44, 20, '', () => val(), (v) => rules[row.r] = v, { parent: sb.inner, valueOnly: true, tooltip: Tr('editGamerule.default', def.def ? Tr('options.on') : Tr('options.off')) });
    });
    c.button(cx - 155, H - 27, 150, 20, Tr('gui.done'), () => { d.apply && d.apply(rules); d.back(); });
    c.button(cx + 5, H - 27, 150, 20, Tr('gui.cancel'), () => d.back());
  },
};
// ---------- ConfirmScreen ----------
SCREENS.confirm = {
  bg: 'auto',
  escape(d) { d.onNo ? d.onNo() : UI.backToMenu(); },
  build(c, d) {
    const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(70, d.title || '');
    if (d.msg) c.text(cx, 90, d.msg, { center: true, w: Math.min(W - 50, 300) });
    const y = Math.floor(H / 6) + 96;
    const yb = c.button(cx - 155, y, 150, 20, d.yes || Tr('gui.yes'), () => d.onYes());
    c.button(cx + 5, y, 150, 20, d.no || Tr('gui.no'), () => d.onNo ? d.onNo() : UI.backToMenu());
    setTimeout(() => yb.focus({ preventScroll: true }), 0);
  },
};
// ---------- Pause menu (PauseScreen) ----------
SCREENS.pause = {
  bg: 'world',
  escape() { UI.close(); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    const gridH = 5 * 24 - 4; const y0 = Math.max(52, Math.floor((H - gridH) * 0.25) + 8);
    c.centered(Math.max(16, y0 - 26), Tr('menu.game'));
    const back = c.button(cx - 102, y0, 204, 20, Tr('menu.returnToGame'), () => UI.close());
    c.button(cx - 102, y0 + 24, 98, 20, Tr('gui.advancements'), () => UI.open('advancements', {}));
    c.button(cx + 4, y0 + 24, 98, 20, Tr('gui.stats'), () => UI.open('stats', { tab: 0 }));
    c.button(cx - 102, y0 + 48, 98, 20, Tr('menu.feedback'), null, { active: false, why: 'Feedback links need an internet connection and are not part of this recreation.' });
    c.button(cx + 4, y0 + 48, 98, 20, Tr('menu.playerReporting'), null, { active: false, why: 'Player reporting is a Mojang online service and is not available here.' });
    c.button(cx - 102, y0 + 72, 98, 20, Tr('menu.options'), () => UI.open('options', { from: 'pause' }));
    // Open to LAN (host), Invite Player... once the world is open, disabled for joined players
    if (Net.isClient) c.button(cx + 4, y0 + 72, 98, 20, Tr('menu.shareToLan'), null, { active: false, why: 'Only the host can invite players.' });
    else if (Net.isHost) c.button(cx + 4, y0 + 72, 98, 20, 'Your Server...', () => UI.open('invite'), { tooltip: 'Your server name and who is playing.' });
    else c.button(cx + 4, y0 + 72, 98, 20, Tr('menu.shareToLan'), () => UI.open('lan'), { tooltip: 'Let other players join this world by typing a server name.' });
    if (Net.isClient) c.button(cx - 102, y0 + 96, 204, 20, Tr('menu.disconnect') === 'menu.disconnect' ? 'Disconnect' : Tr('menu.disconnect'), async () => { await NetClient.leave(); });
    else c.button(cx - 102, y0 + 96, 204, 20, Tr('menu.returnToMenu'), async () => { await g.quitToTitle(); });
    // music toast in the pause menu (Music Toast: Pause Menu / Pause Menu and Toast)
    const M = g.sound.music; const mt = g.settings.musicToast || 'pauseMenuAndToast';
    if (M && M.el && M.track && mt !== 'never') { const nm = musicTitle(M.track); if (nm) { const ic = c.img(4, 4, 9, 9, 'icon_music'); c.text(16, 5, nm, { color: '#a0a0a0' }); } }
    setTimeout(() => back.focus({ preventScroll: true }), 0);
  },
};
function musicTitle(path) { const id = path.replace(/\.ogg$/, '').replace(/^music\//, 'music.').replace(/\//g, '.'); const k = id.replace(/^music\.game\.(nether\.[a-z_]+\.|creative\.|water\.|end\.)?/, 'music.game.'); const t = Tr(k); return t !== k ? t : (Tr(id) !== id ? Tr(id) : null); }
// ---------- Death screen (DeathScreen) ----------
SCREENS.death = {
  bg: 'none',
  escape() { },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2); const hard = !!(g.world && g.world.meta.hardcore);
    const grad = el('div', { class: 'deathgrad' }); c.place(grad, 0, 0, W, H);
    const t = el('div', { class: 'mct big2' }, Tr(hard ? 'deathScreen.title.hardcore' : 'deathScreen.title')); c.place(t, cx, 60); t.style.transform = 'translateX(-50%) scale(2)'; t.style.transformOrigin = '50% 0';
    if (d.msg) c.centered(85, d.msg);
    const sc = el('div', { class: 'mct' }); sc.innerHTML = ''; const lbl = Tr('deathScreen.score.value', '\u0000'); const [a, b] = lbl.split('\u0000'); sc.append(a, el('span', { style: 'color:#ffff55;--sh:#3f3f15' }, String(g.player.deathScore !== undefined ? g.player.deathScore : g.player.xpTotal)), b || ''); c.place(sc, cx, 100); sc.style.transform = 'translateX(-50%)';
    const y = Math.floor(H / 4) + 72;
    const b1 = c.button(cx - 100, y, 200, 20, Tr(hard ? 'deathScreen.spectate' : 'deathScreen.respawn'), () => { if (hard) { g.respawn(); g.player.gamemode = 'spectator'; g.player.flying = true; } else g.respawn(); }, { active: false });
    const b2 = c.button(cx - 100, y + 24, 200, 20, Tr('deathScreen.titleScreen'), () => {
      if (hard) { g.quitToTitle(); return; }
      UI.open('confirm', { title: Tr('deathScreen.quit.confirm'), yes: Tr('deathScreen.titleScreen'), no: Tr('deathScreen.respawn'), onYes: () => g.quitToTitle(), onNo: () => g.respawn() });
    }, { active: false });
    // buttons become active after 20 ticks, like vanilla
    const t0 = d.t0 || (d.t0 = performance.now()); const en = () => { b1.setActive(true); b2.setActive(true); };
    if (performance.now() - t0 >= 1000) en(); else setTimeout(() => { if (UI.screen === 'death') en(); }, 1000 - (performance.now() - t0));
  },
};
// ---------- Credits & Attribution ----------
SCREENS.credits = {
  bg: 'auto',
  escape(d) { UI.open(d.from === 'title' ? 'title' : 'options', d); },
  build(c, d) {
    const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(13, Tr('credits_and_attribution.screen.title') === 'credits_and_attribution.screen.title' ? 'Credits and Attribution' : Tr('credits_and_attribution.screen.title'));
    c.listBg(33, H - 33); c.separators(33, H - 33);
    const box = el('div', { class: 'mcabout' }); box.innerHTML = ABOUT_HTML + ASSET_HELP_HTML;
    const sb = c.scroll(0, 33, W, H - 66, 10, { sbx: cx + 160 });
    c.place(box, cx - 150, 6, 300, undefined, sb.inner);
    setTimeout(() => { const h = box.offsetHeight + 12; sb.inner.style.height = h + 'px'; const n = c.scroll; }, 0);
    c.button(cx - 100, H - 27, 200, 20, Tr('gui.done'), () => UI.open(d.from === 'title' ? 'title' : 'options', d));
    // re-create the scroll container once the text height is known
    setTimeout(() => { const h = box.offsetHeight + 12; if (h > H - 66 && !d.measured) { d.measured = h; UI.mc(SCREENS.credits, d); } }, 0);
    if (d.measured) { sb.remove(); const sb2 = c.scroll(0, 33, W, H - 66, d.measured, { sbx: cx + 160 }); c.place(box, cx - 150, 6, 300, undefined, sb2.inner); }
  },
};
// register: UI.open(name) -> scr_<name>
for (const k in SCREENS) UI['scr_' + k] = function (data) { const def = SCREENS[k]; const d = data || {}; if (def.bg === 'auto') def._bg = this.inWorld() ? 'world' : 'panorama'; return this.mc(Object.assign({}, def, { bg: def.bg === 'auto' ? (this.inWorld() ? 'world' : 'panorama') : def.bg }), d); };
