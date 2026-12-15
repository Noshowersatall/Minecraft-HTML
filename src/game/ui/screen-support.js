// ===== Game-side support for the Java-style screens: quitting, panorama capture, bonus chest, frame limits, hotbars =====
function drawChunkMap() {
  const l = document.getElementById('loading'); const m = UI.chunkMap; if (!l || !l._map || !m) return;
  const R = m.R + 2, N = 2 * R + 1, S = Math.max(2, Math.floor(100 / N)); const cv = l._map; cv.width = cv.height = N * S; cv.style.width = cv.style.height = N * S + 'px';
  const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const c = m.dim.chunk(m.pcx + dx, m.pcz + dz);
    // LevelLoadingScreen colours: full = white, generating = grey, not started = dark grey
    x.fillStyle = c && c.ready ? '#ffffff' : c ? '#999999' : '#545454';
    x.fillRect((dx + R) * S, (dz + R) * S, S, S);
  }
}
Object.assign(Game.prototype, {
  // Save and Quit to Title: remember the view as the title-screen panorama, show "Saving world", then return to the title
  async quitToTitle() {
    try { if (!Assets.packPanorama && this.world && this.player && !this.player.dead) await this.capturePanorama(); } catch (e) { console.warn('panorama', e); }
    await this.exitWorld();
    UI.open('title');
  },
  // like the Java client's panorama screenshot: six 90-degree views around the player
  async capturePanorama() {
    const r = this.renderer; const gl = r.gl; const p = this.player; if (!r || !p) return;
    const S = Math.min(512, r.canvas.width, r.canvas.height); if (S < 64) return;
    const out = []; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    const yaw0 = p.yaw, pitch0 = p.pitch; const views = [[0, 0], [-Math.PI / 2, 0], [Math.PI, 0], [Math.PI / 2, 0], [0, Math.PI / 2], [0, -Math.PI / 2]];
    const hide = this.hideHud; this.hideHud = true;
    for (const [dy, pt] of views) {
      const fr = this.frameParams(1); fr.cam.yaw = yaw0 + dy; fr.cam.pitch = pt; fr.fov = 90; fr.roll = 0;
      r.forceVP = S; r.renderWorld(fr, this.dim); this.renderEntities(fr, 1); r.renderTranslucent(fr); r.drawClouds(fr); r.forceVP = 0;
      x.clearRect(0, 0, 256, 256); x.drawImage(r.canvas, 0, r.canvas.height - S, S, S, 0, 0, 256, 256); out.push(cv.toDataURL('image/jpeg', 0.85));
    }
    this.hideHud = hide;
    Assets.capturedPanorama = out; if (!Assets.packPanorama) Panorama.faces = out;
    try { await this.storage.assetPut('meta:panorama', out); } catch (e) { }
  },
  // Bonus Chest feature: a chest with starter loot next to spawn, lit by four torches
  placeBonusChest(p) {
    const d = this.dim; const bx = Math.floor(p.x), bz = Math.floor(p.z);
    for (let t = 0; t < 40; t++) {
      const x = bx + Math.floor(Math.random() * 7) - 3, z = bz + Math.floor(Math.random() * 7) - 3; if (x === bx && z === bz) continue;
      const y = d.heightAt(x, z) + 1; if (y < -60) continue; const below = BLOCKS[d.getBlock(x, y - 1, z) & ID_MASK]; if (!below.solid || below.leaves || d.getBlock(x, y, z)) continue;
      d.setBlock(x, y, z, mkb(BID.chest, 0), 1);
      const items = new Array(27).fill(null); const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)); const put = (s) => { let i; do { i = Math.floor(Math.random() * 27); } while (items[i]); items[i] = s; };
      put(makeStack('stick', R(1, 12))); put(makeStack('oak_planks', R(1, 12))); put(makeStack(['oak_log', 'birch_log', 'spruce_log'][R(0, 2)], R(1, 3)));
      put(makeStack(Math.random() < 0.5 ? 'wooden_axe' : 'stone_axe', 1)); put(makeStack(Math.random() < 0.5 ? 'wooden_pickaxe' : 'stone_pickaxe', 1));
      put(makeStack('apple', R(1, 2))); put(makeStack('bread', R(1, 2))); if (ITEMS.salmon) put(makeStack('salmon', R(1, 2)));
      d.setBE(x, y, z, { type: 'chest', x, y, z, items: items.map(s => s && ITEMS[s.id] ? s : null) });
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = x + ax, tz = z + az; const ty = d.heightAt(tx, tz) + 1; if (Math.abs(ty - y) <= 1 && !d.getBlock(tx, ty, tz) && B_SOLID[d.getBlock(tx, ty - 1, tz) & ID_MASK]) d.setBlock(tx, ty, tz, mkb(BID.torch, 0), 1); }
      return true;
    }
    return false;
  },
});
// Max Framerate and "Reduce FPS when" (AFK: 30 fps after a minute without input; Minimized: browsers already throttle hidden tabs)
(function () {
  const fr = Game.prototype.frame;
  Game.prototype.frame = function (now) {
    const s = this.settings; let cap = s.maxFps >= 260 ? 0 : s.maxFps;
    if (s.inactivityFpsLimit === 'afk' && this.world && now - (this.afkT || now) > 60000) cap = cap ? Math.min(cap, 30) : 30;
    if (!this.world) cap = cap ? Math.min(cap, 60) : 60; // menus run at 60 fps like the Java client's menu framerate limit
    if (cap && this._lastDrawn && now - this._lastDrawn < 1000 / cap - 2) { requestAnimationFrame((t) => this.frame(t)); return; }
    this._lastDrawn = now;
    return fr.call(this, now);
  };
})();
// saved hotbars (Creative: Save/Load Hotbar Activator + number key)
const Hotbars = {
  rows: null,
  async init(g) { try { this.rows = (await g.storage.kvGet('hotbars')) || []; } catch (e) { this.rows = []; } },
  save(n, p) { const g = Game.instance; if (!this.rows) this.rows = []; this.rows[n] = p.inv.slice(0, 9).map(s => s ? Object.assign({}, s) : null); g.storage.kvSet('hotbars', this.rows).catch(() => { }); g.actionbar = { text: 'Saved toolbar ' + (n + 1), t: performance.now() }; },
  load(n, p) { const r = this.rows && this.rows[n]; if (!r) return; for (let i = 0; i < 9; i++) p.inv[i] = r[i] ? Object.assign({}, r[i]) : null; },
};
// Allow Commands: worlds created with commands off only accept the commands any player may use
const NOCHEAT_CMDS = new Set(['help', 'me', 'msg', 'tell', 'w', 'list', 'random', 'trigger', 'teammsg', 'tm']);
(function () {
  const allowed = (g, name) => !(g.world && g.world.meta.cheats === false) || NOCHEAT_CMDS.has(name);
  const run = Commands.run;
  Commands.run = function (g, input) {
    const name = String(input).trim().split(/\s+/)[0].replace(/^minecraft:/, '');
    if (!allowed(g, name)) { g.chat('Unknown or incomplete command, see below for error', '#f55'); g.chat(input.split(' ')[0] + '<--[HERE]', '#f55'); return false; }
    return run.call(this, g, input);
  };
  const sug = Commands.suggest;
  Commands.suggest = function (g, input, cursor) {
    const r = sug.call(this, g, input, cursor);
    if (g.world && g.world.meta.cheats === false) { if (!/\s/.test(input.slice(0, Math.max(0, cursor)))) r.list = r.list.filter(n => NOCHEAT_CMDS.has(n)); else if (!allowed(g, input.trim().split(/\s+/)[0])) { r.list = []; r.usage = ''; } }
    return r;
  };
})();
// startup: language, saved hotbars, captured panorama
(function () {
  const init = Game.prototype.init;
  Game.prototype.init = async function () {
    await init.call(this);
    try {
      const all = await this.storage.assetsAll();
      Lang.list = all['meta:langs'] || [];
      if (Lang.en && !Lang.list.some(l => l.code === 'en_us')) Lang.list.unshift({ code: 'en_us', name: Lang.en['language.name'] || 'English', region: Lang.en['language.region'] || 'United States' });
      Lang.list.sort((a, b) => a.name.localeCompare(b.name));
      if (all['meta:panorama']) { Assets.capturedPanorama = all['meta:panorama']; if (!Assets.packPanorama) Panorama.faces = Assets.capturedPanorama; }
      await Lang.set(this, this.settings.lang || 'en_us');
    } catch (e) { console.warn('ui init', e); }
    await Hotbars.init(this);
    applyGlint();
  };
})();
