// ===== Game: main loop, input, interaction, HUD, entities =====
const DEFAULT_SETTINGS = { renderDistance: 8, simulationDistance: 6, genExtra: 1, fov: 70, sensitivity: 0.5, gamma: 0.5, guiScale: 0, smoothLighting: true, fancyLeaves: true, clouds: true, viewBobbing: true, showFps: true, mipmaps: 4, volume: 0.8, music: 1, resScale: 1, invertMouse: false, autosaveSeconds: 30 };
class Game {
  constructor() {
    Game.instance = this;
    this.canvas = document.getElementById('gl');
    this.hud = document.getElementById('hud'); this.hctx = this.hud.getContext('2d');
    this.settings = Object.assign({}, DEFAULT_SETTINGS);
    this.renderer = new Renderer(this.canvas);
    this.sound = new Sound(this);
    this.storage = new Storage();
    this.particles = new Particles(this);
    this.mobs = new MobSpawner(this);
    BlockLogic.game = this;
    this.entities = [];
    this.keys = {}; this.mouse = { l: false, r: false };
    this.world = null; this.player = null; this.dim = null;
    this.running = false; this.paused = true;
    this.fps = 0; this.frameCount = 0; this.fpsTime = 0; this.frameTimes = [];
    this.tickAcc = 0; this.lastFrame = performance.now();
    this.mining = null; this.useCooldown = 0; this.breakCooldown = 0;
    this.chatLog = []; this.showDebug = false; this.hideHud = false; this.thirdPerson = 0;
    this.lastAutosave = 0; this.saveStatus = '';
    this.hand = { swing: 0, swingT: 0, equip: 1, lastItem: null };
    this.lastJumpPress = 0; this.lastFwdPress = 0;
    this.meshStats = { ms: 0, n: 0 };
    this.bindInput();
    window.addEventListener('resize', () => this.onResize()); this.onResize();
  }
  async init() {
    await this.storage.open();
    const s = await this.storage.kvGet('settings'); if (s) Object.assign(this.settings, s);
    // settings saved before the lighter defaults existed are switched to them once; later choices are kept
    if (s && !s.perfDefaults) { Object.assign(this.settings, PERF_DEFAULTS, { perfDefaults: 1 }); this.saveSettings(); }
    this.applySettings();
    buildFallbackTextures();
    try { await Assets.loadSaved(this); } catch (e) { console.warn('asset restore failed', e); }
    this.renderer.buildTextureArray();
    this.buildEnvTextures();
    requestAnimationFrame((t) => this.frame(t));
  }
  applySettings() {
    const s = this.settings;
    Mesher.smooth = s.smoothLighting; Mesher.fancyLeaves = s.fancyLeaves;
    this.renderer.fancyLeaves = s.fancyLeaves; this.renderer.mipmaps = s.mipmaps; this.renderer.resScale = s.resScale;
    this.sound.setVolume(s.volume);
    this.onResize();
  }
  saveSettings() { this.storage.kvSet('settings', this.settings).catch(() => { }); }
  remeshAll() { if (!this.world) return; for (const d of this.world.dims) for (const c of d.chunks.values()) c.dirty = 0xFFFFFF; }
  buildEnvTextures() {
    const r = this.renderer;
    const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
    const imp = Assets.env;
    r.envTex.sun = r.makeTexture2D(imp.sun || mk(32, 32, (x) => { x.fillStyle = '#fff8c0'; x.fillRect(8, 8, 16, 16); x.fillStyle = '#ffffff'; x.fillRect(10, 10, 12, 12); }));
    r.envTex.moon = r.makeTexture2D(imp.moon || mk(128, 64, (x) => { for (let i = 0; i < 8; i++) { const ox = (i % 4) * 32, oy = Math.floor(i / 4) * 32; x.fillStyle = '#e8e8f0'; x.fillRect(ox + 10, oy + 10, 12, 12); x.fillStyle = 'rgba(0,0,0,0.9)'; const ph = i <= 4 ? i : 8 - i; const cw = Math.round(12 * ph / 4); if (i < 4) x.fillRect(ox + 10, oy + 10, cw, 12); else if (i > 4) x.fillRect(ox + 22 - cw, oy + 10, cw, 12); else x.fillRect(ox + 10, oy + 10, 12, 12); x.fillStyle = '#c8c8d0'; x.fillRect(ox + 13, oy + 13, 2, 2); x.fillRect(ox + 17, oy + 17, 3, 2); } }));
    let cl = imp.clouds;
    if (!cl) cl = mk(256, 256, (x, w, h) => { const p = new Perlin(42); const id = x.createImageData(w, h); for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const n = p.noise2(xx / 9, y / 9) + 0.5 * p.noise2(xx / 4.5, y / 4.5); const on = n > 0.25; const i = (y * w + xx) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = 255; id.data[i + 3] = on ? 230 : 0; } x.putImageData(id, 0, 0); });
    r.cloudSize = cl.width;
    r.envTex.clouds = r.makeTexture2D(cl, true);
  }
  onResize() {
    const dpr = window.devicePixelRatio || 1; this._lastW = window.innerWidth; this._lastH = window.innerHeight;
    this.hud.width = Math.floor(window.innerWidth * dpr); this.hud.height = Math.floor(window.innerHeight * dpr);
    // Java GUI scale: largest integer scale with at least 320x240 GUI pixels, computed on device pixels
    this.guiScale = GUI.compute(this.settings.guiScale || 0);
    this.dpr = dpr;
    document.documentElement.style.setProperty('--gs', this.guiScale);
    if (typeof UI !== 'undefined' && UI.mcScreen && this._lastGuiKey !== GUI.W + 'x' + GUI.H + '@' + GUI.cs) MC.rebuild();
    this._lastGuiKey = GUI.W + 'x' + GUI.H + '@' + GUI.cs;
  }
  // ---------- world lifecycle ----------
  async startWorld(meta) {
    UI.closeAll(); UI.screen = 'loading'; UI.showLoading(Tr('connect.joining'));
    this.world = new World(this, meta); this.world.seed = meta.seed;
    this.worldGen = makeWorldGen(this.world.genKey);
    this.entities = []; this.particles.list = []; this.chatLog = [];
    const pd = meta.player;
    const dimId = pd ? pd.dim || 0 : 0;
    this.dim = this.world.dims[dimId];
    let sx, sy, sz;
    if (!meta.spawn) { meta.spawn = this.findSpawn(); this.world.spawn = meta.spawn; }
    if (pd) { sx = pd.x; sy = pd.y; sz = pd.z; } else { sx = meta.spawn.x + 0.5; sy = meta.spawn.y; sz = meta.spawn.z + 0.5; }
    const p = this.player = new Player(this, dimId, sx, sy, sz);
    p.isPlayer = true;
    p.needsGround = !pd || pd.needsGround;
    if (pd) this.loadPlayerData(p, pd); else { p.gamemode = meta.gameMode || 'survival'; }
    this.running = true; this.paused = false;
    this.lastAutosave = performance.now();
    // wait for nearby chunks
    const t0 = performance.now();
    await new Promise(res => {
      const check = () => {
        this.world.updateStreaming(this.dim, p.x, p.z, Math.min(3, this.settings.renderDistance));
        this.world.integrate(30);
        const c = this.dim.chunk(Math.floor(p.x) >> 4, Math.floor(p.z) >> 4);
        let ready = c && c.ready && this.dim.neighborsReady(c);
        // LevelLoadingScreen: progress over the chunks around spawn, plus the chunk status map
        const R = Math.min(3, this.settings.renderDistance); const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4; let n = 0, tot = 0;
        for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { tot++; const cc = this.dim.chunk(pcx + dx, pcz + dz); if (cc && cc.ready) n++; }
        UI.chunkMap = { R, pcx, pcz, dim: this.dim }; UI.showLoading(Tr('multiplayer.downloadingTerrain'), Math.min(100, n / tot * 100)); drawChunkMap();
        if (ready || performance.now() - t0 > 20000) res(); else setTimeout(check, 30);
      };
      check();
    });
    if (p.needsGround) this.placeOnGround(p);
    if (!pd && meta.bonusChest) this.placeBonusChest(p);
    UI.hideLoading();
    UI.closeAll(); UI.screen = null;
    this.chat('Loaded world "' + meta.name + '"' + (this.world.workerMode === 'main-thread' ? ' (worker threads unavailable: generating on main thread)' : ''), '#aaa');
    this.lockPointer();
  }
  findSpawn() {
    const g = this.worldGen && this.worldGen.findSpawn ? this.worldGen : makeWorldGen(this.world.genKey);
    if (g.findSpawn) return g.findSpawn();
    const col = {};
    for (let r = 0; r < 4000; r += 16) for (let a = 0; a < 8; a++) {
      const x = Math.round(Math.cos(a / 8 * Math.PI * 2) * r), z = Math.round(Math.sin(a / 8 * Math.PI * 2) * r);
      g.column(x, z, col);
      const bn = col.biome.name;
      if (col.h > SEA_LEVEL + 1 && col.h < 110 && !bn.includes('ocean') && bn !== 'river' && !bn.includes('peaks') && bn !== 'snowy_slopes') return { x, y: Math.floor(col.h) + 1, z };
    }
    return { x: 0, y: 100, z: 0 };
  }
  placeOnGround(p) {
    let x = Math.floor(p.x), z = Math.floor(p.z);
    if (this.dim.id === 0) {
      // prefer a nearby column whose surface is solid ground (not leaves or fluids), like vanilla spawn selection
      outer: for (let r = 0; r <= 16; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !this.dim.isLoaded(x + dx, z + dz)) continue;
        const h = this.dim.heightAt(x + dx, z + dz); const top = BLOCKS[this.dim.getBlock(x + dx, h, z + dz) & ID_MASK];
        if (top.solid && !top.leaves && !top.fluid && h > -1000) { x += dx; z += dz; p.x = x + 0.5; p.z = z + 0.5; break outer; }
      }
    }
    let h = this.dim.heightAt(x, z);
    if (this.dim.id === 1) { // nether: find an air pocket
      for (let y = 32; y < 120; y++) if (!B_SOLID[this.dim.getBlock(x, y, z) & ID_MASK] && !B_SOLID[this.dim.getBlock(x, y + 1, z) & ID_MASK] && B_SOLID[this.dim.getBlock(x, y - 1, z) & ID_MASK]) { h = y - 1; break; }
    }
    if (h > -1000) { p.y = h + 1; p.vy = 0; p.fallDistance = 0; }
    p.needsGround = false;
  }
  loadPlayerData(p, d) {
    p.yaw = d.yaw || 0; p.pitch = d.pitch || 0; p.health = d.health ?? 20; p.food = d.food ?? 20; p.saturation = d.saturation ?? 5; p.exhaustion = d.exhaustion || 0;
    p.xpLevel = d.xpLevel || 0; p.xpProgress = d.xpProgress || 0; p.xpTotal = d.xpTotal || 0; p.air = d.air ?? 300; p.fireTicks = d.fireTicks || 0; p.enchSeed = d.enchSeed !== undefined ? d.enchSeed | 0 : (Math.random() * 4294967296) | 0;
    p.gamemode = d.gamemode || 'survival'; p.flying = !!d.flying; p.selected = d.selected || 0;
    p.inv = (d.inv || []).concat(new Array(36).fill(null)).slice(0, 36).map(s => this.validStack(s));
    p.armor = (d.armor || [null, null, null, null]).map(s => this.validStack(s)); p.offhand = this.validStack(d.offhand);
    p.effects = d.effects || {}; p.spawn = d.spawn || null; p.absorption = d.absorption || 0; p.vx = d.vx || 0; p.vy = d.vy || 0; p.vz = d.vz || 0; p.fallDistance = d.fallDistance || 0;
    if (p.health <= 0) { p.dead = true; setTimeout(() => this.onPlayerDeath('unknown', null, true), 50); }
  }
  validStack(s) {
    if (!s || !ITEMS[s.id] || !(s.count > 0)) return null;
    const o = { id: s.id, count: Math.min(s.count, itemMaxStack(s.id)), damage: s.damage };
    const ench = (m) => { if (!m || typeof m !== 'object') return undefined; const r = {}; for (const k in m) if (ENCHANTS[k] && m[k] > 0) r[k] = Math.min(255, m[k] | 0); return Object.keys(r).length ? r : undefined; };
    if (s.ench) o.ench = ench(s.ench); if (s.stored) o.stored = ench(s.stored);
    if (typeof s.name === 'string' && s.name) o.name = s.name.slice(0, 50);
    if (s.repairCost > 0) o.repairCost = s.repairCost | 0;
    return o;
  }
  playerData() {
    const p = this.player;
    return { x: p.x, y: p.y, z: p.z, dim: p.dim, yaw: p.yaw, pitch: p.pitch, vx: p.vx, vy: p.vy, vz: p.vz, fallDistance: p.fallDistance, health: p.health, food: p.food, saturation: p.saturation, exhaustion: p.exhaustion,
      xpLevel: p.xpLevel, xpProgress: p.xpProgress, xpTotal: p.xpTotal, air: p.air, fireTicks: p.fireTicks, enchSeed: p.enchSeed, gamemode: p.gamemode, flying: p.flying, selected: p.selected,
      inv: p.inv, armor: p.armor, offhand: p.offhand, effects: p.effects, spawn: p.spawn, absorption: p.absorption };
  }
  worldMeta() {
    const w = this.world; const m = w.meta;
    m.version = SAVE_VERSION; m.dayTime = w.dayTime; m.gameTime = w.tickCount; m.weather = w.weather; m.rules = w.rules; m.difficulty = w.difficulty;
    m.spawn = w.spawn; m.portals = w.portals; m.lastPlayed = Date.now(); m.player = this.playerData();
    m.gameMode = this.player.gamemode;
    return JSON.parse(JSON.stringify(m));
  }
  // Save everything (meta + modified chunks with entities) in a single transaction
  async saveWorld(reason) {
    if (!this.world || this.saving) return;
    this.saving = true;
    const t0 = performance.now();
    try {
      const batches = [];
      for (const d of this.world.dims) {
        const list = [];
        for (const c of d.chunks.values()) {
          if (c.unsure) continue; // its stored copy could not be read: never overwrite it
          const had = c.entityData && c.entityData.length;
          this.snapshotChunkEntities(d, c);
          if (c.modified || (c.entityData && c.entityData.length) || had) { list.push(encodeChunk(c)); c.modified = false; c.wasSaved = true; }
        }
        if (list.length) batches.push({ dim: d.id, list });
      }
      await this.storage.saveAll(this.worldMeta(), batches);
      this.saveStatus = 'Saved (' + reason + ') in ' + Math.round(performance.now() - t0) + ' ms';
      this.lastSaveTime = performance.now();
    } catch (e) {
      console.error(e); this.saveStatus = 'SAVE FAILED: ' + (e && e.message); this.chat('Save failed: ' + (e && e.message) + '. Your previous save is unchanged.', '#f55');
    } finally { this.saving = false; }
  }
  snapshotChunkEntities(d, c) {
    const x0 = c.cx * 16, z0 = c.cz * 16; const out = [];
    for (const e of this.entities) {
      if (e.removed || e.dim !== d.id || e.dead) continue;
      if (e.x < x0 || e.x >= x0 + 16 || e.z < z0 || e.z >= z0 + 16) continue;
      const s = this.serializeEntity(e); if (s) out.push(s);
    }
    c.entityData = out;
  }
  serializeEntity(e) {
    if (e.isMob) return e.serialize();
    if (e.type === 'item') return { t: 'item', x: e.x, y: e.y, z: e.z, s: e.stack, age: e.age };
    if (e.type === 'falling') return { t: 'falling', x: e.x, y: e.y, z: e.z, b: BLOCKS[e.block & ID_MASK].name, m: e.block >>> META_SHIFT };
    if (e.type === 'tnt') return { t: 'tnt', x: e.x, y: e.y, z: e.z, f: e.fuse };
    if (e.type === 'xp') return { t: 'xp', x: e.x, y: e.y, z: e.z, v: e.value };
    if (e.type === 'minecart') return { t: 'minecart', x: e.x, y: e.y, z: e.z, vx: e.vx, vz: e.vz };
    if (e.type === 'boat') return e.chest ? { t: 'boat', w: e.wood, x: e.x, y: e.y, z: e.z, yaw: e.yaw, chest: e.items } : { t: 'boat', w: e.wood, x: e.x, y: e.y, z: e.z, yaw: e.yaw };
    return null;
  }
  collectChunkEntities(d, c) {
    // on unload: serialize entities in chunk and remove them from the active list
    this.snapshotChunkEntities(d, c);
    const x0 = c.cx * 16, z0 = c.cz * 16;
    for (const e of this.entities) if (e.dim === d.id && !e.isPlayer && e.x >= x0 && e.x < x0 + 16 && e.z >= z0 && e.z < z0 + 16) e.removed = true;
    if (c.entityData.length) c.modified = true;
  }
  spawnSavedEntities(d, list) {
    for (const s of list) {
      let e = null;
      try {
        if (s.t === 'item' && s.s && ITEMS[s.s.id]) { e = new ItemEntity(this, d.id, s.x, s.y, s.z, this.validStack(s.s)); e.vx = e.vy = e.vz = 0; e.age = s.age || 0; e.pickupDelay = 0; }
        else if (s.t === 'falling' && BID[s.b] !== undefined) { e = new FallingBlock(this, d.id, 0, s.y, 0, mkb(BID[s.b], s.m || 0)); e.x = s.x; e.z = s.z; }
        else if (s.t === 'tnt') { e = new PrimedTNT(this, d.id, 0, s.y, 0, s.f); e.x = s.x; e.z = s.z; e.vx = e.vz = 0; e.vy = 0; }
        else if (s.t === 'xp') e = new XPOrb(this, d.id, s.x, s.y, s.z, s.v);
        else if (s.t === 'minecart') { e = new Minecart(this, d.id, s.x, s.y, s.z); e.vx = s.vx || 0; e.vz = s.vz || 0; }
        else if (s.t === 'boat') { e = new Boat(this, d.id, s.x, s.y, s.z, BOAT_WOODS.includes(s.w) ? s.w : 'oak'); e.yaw = s.yaw || 0; if (Array.isArray(s.chest) && typeof makeChestBoat === 'function') { makeChestBoat(e); e.items = s.chest.slice(0, 27).map(q => q && ITEMS[q.id] ? this.validStack(q) : null); while (e.items.length < 27) e.items.push(null); } }
        else if (MOB_TYPES[s.t]) { e = new Mob(this, d.id, s.x, s.y, s.z, s.t); e.yaw = e.bodyYaw = s.yaw || 0; e.health = s.hp ?? e.health; e.sheared = !!s.sh; e.persistent = !!s.p || e.T.passive; if (s.ga) { e.growAge = s.ga; e.w = e.T.w * 0.5; e.h = e.T.h * 0.5; } if (s.x2 && e.T.load) e.T.load(e, s.x2); }
      } catch (err) { console.warn('bad entity', s, err); }
      if (e && e.stack !== null) this.addEntity(e);
    }
  }
  async exitWorld() {
    if (!this.world) return;
    this.running = false;
    UI.closeAll(); UI.screen = 'loading'; UI.showLoading(Tr('menu.savingLevel'));
    if (this.player) Stats.add(this.player, 'custom', 'leave_game');
    await this.saveWorld('quit');
    this.world.terminate();
    for (const d of this.world.dims) for (const c of d.chunks.values()) this.renderer.freeChunk(c);
    this.world = null; this.player = null; this.dim = null; this.entities = [];
    UI.hideLoading();
  }
  // ---------- input ----------
  bindInput() {
    const c = this.canvas;
    document.addEventListener('keydown', (e) => this.onKey(e, true));
    document.addEventListener('keyup', (e) => this.onKey(e, false));
    c.addEventListener('mousedown', (e) => {
      if (!this.running) return;
      if (document.pointerLockElement !== c) { if (!UI.screen) { this._escHeld = false; this._lastLockReq = 0; this.lockPointer('click'); } return; }
      this.sound.ensure();
      const code = 'Mouse' + e.button; if (e.button === 1) e.preventDefault();
      this.keys[code] = true; this.onBinding(code, true, e);
    });
    document.addEventListener('mouseup', (e) => { const code = 'Mouse' + e.button; this.keys[code] = false; if (KB.is('attack', code)) { this.mouse.l = false; this.mining = null; } if (KB.is('use', code)) { this.mouse.r = false; this.releaseUse(); } });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== c || !this.player) return;
      const s = this.settings.sensitivity; const f = (s * 0.6 + 0.2); const k = f * f * f * 8 * 0.15 * Math.PI / 180;
      this.afkT = performance.now();
      this.player.yaw -= e.movementX * k * (this.settings.invertMouseX ? -1 : 1);
      this.player.pitch = clamp(this.player.pitch - e.movementY * k * (this.settings.invertMouse ? -1 : 1), -Math.PI / 2, Math.PI / 2);
    });
    c.addEventListener('wheel', (e) => {
      if (!this.player || UI.screen) return; e.preventDefault();
      // a Mac trackpad's two-finger click (right click) also sends scroll events when the fingers move a little; while the
      // use button is held (placing, eating, drawing a bow) they would switch the hotbar slot mid-action, so ignore them
      if (this.mouse.r || this.eating || this.drawing) { this._scrollAcc = 0; return; }
      // Scroll Sensitivity / Discrete Scrolling (MouseHandler.onScroll)
      const s = this.settings; const amt = (s.discreteScroll ? Math.sign(e.deltaY) : e.deltaY / 100) * (s.mouseWheelSensitivity || 1);
      this._scrollAcc = (this._scrollAcc || 0) + amt; const n = this._scrollAcc > 0 ? Math.floor(this._scrollAcc) : Math.ceil(this._scrollAcc); if (!n) return; this._scrollAcc -= n;
      this.player.selected = ((this.player.selected + n) % 9 + 9) % 9;
    }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const now = performance.now();
      // a lock requested before a menu opened can be granted after it: release it so the menu stays clickable
      if (document.pointerLockElement === c && UI.screen) { try { document.exitPointerLock(); } catch (e) { } return; }
      if (document.pointerLockElement === c) { this._lockedAt = now; return; }
      if (!this.running || UI.screen || !this.player || this.player.dead) return;
      this.mouse.l = this.mouse.r = false;
      // The mouse was let go while playing. Right after a screen was closed (the lock taken back by that close, or a lock
      // that only just came back), this is the browser bouncing the same Escape press that closed the screen (Chrome and
      // Safari on macOS do), not the player asking for the Game Menu: take the mouse back instead.
      const bounce = now < (this._relockUntil || 0);
      if (bounce && (this._relockTries || 0) < 3) { this._relockTries = (this._relockTries || 0) + 1; this._lastLockReq = 0; setTimeout(() => { if (!UI.screen && !document.pointerLockElement) this.lockPointer('relock'); }, 120); return; }
      UI.open('pause');
    });
    // Escape acts on the press only, like the Java client (GLFW_PRESS, never GLFW_REPEAT): a held key auto-repeats, and the
    // repeat used to arrive after a crafting table or chest had closed and open the Game Menu
    window.addEventListener('keydown', (e) => { if (e.code !== 'Escape') return; if (e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return; } this._escHeld = true; if (UI.screen) this._escMenuAt = performance.now(); }, true);
    window.addEventListener('keyup', (e) => { if (e.code !== 'Escape') return; this._escHeld = false; if (this._lockAfterEsc) { this._lockAfterEsc = false; setTimeout(() => this.lockPointer('afterEsc'), 120); } }, true);
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.l = this.mouse.r = false; this._escHeld = false; this._lockAfterEsc = false; });
    // a refused capture (browsers refuse for a moment after the player leaves it) must not block the next click's retry
    document.addEventListener('pointerlockerror', () => { this._lastLockReq = 0; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.world) this.saveWorld('hidden'); });
    window.addEventListener('beforeunload', () => { if (this.world) this.saveWorld('unload'); });
  }
  lockPointer(why) {
    if (UI.screen || !this.running) return;
    // Closing a screen takes the mouse back at once. When Escape closed it, that waits until the key is released (and a
    // moment more): taken while Escape is still down, browsers on macOS count the same press as "leave pointer lock".
    // For a few seconds after, a lost lock is taken back instead of opening the Game Menu (see pointerlockchange).
    if (why === 'close' || why === 'afterEsc') { this._relockUntil = performance.now() + 2500; if (why === 'close') this._relockTries = 0; }
    if (this._escHeld) { this._lockAfterEsc = true; return; }
    const now = performance.now(); if (!why && now - (this._lastLockReq || 0) < 1200) return; this._lastLockReq = now;
    const quiet = (r) => { if (r && r.catch) r.catch(() => { }); };
    try { const r = this.canvas.requestPointerLock(this.settings.rawInput ? { unadjustedMovement: true } : undefined); if (r && r.catch) r.catch((err) => { if (err && err.name === 'NotSupportedError') { try { quiet(this.canvas.requestPointerLock()); } catch (e) { } } }); }
    catch (e) { try { quiet(this.canvas.requestPointerLock()); } catch (e2) { } }
  }
  onKey(e, down) {
    if (down) this.afkT = performance.now();
    if (down && KB.is('fullscreen', e.code) && !e.repeat) { e.preventDefault(); try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (err) { } return; }
    if (UI.handleKey(e, down)) return;
    if (!this.running || !this.player) return;
    // Escape opens the Game Menu (when the browser delivers it, e.g. without pointer lock) and releases the pointer
    if (down && e.code === 'Escape' && !UI.screen && !this.player.dead && performance.now() - (UI._closedAt || -1e9) < 400) { e.preventDefault(); return; } // the same press bouncing back
    if (down && e.code === 'Escape' && !UI.screen && !this.player.dead) { e.preventDefault(); this.keys = {}; this.mouse.l = this.mouse.r = false; UI.open('pause'); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (err) { } return; }
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'F1', 'F3', 'F5', 'Tab', 'Slash', 'Quote'].includes(code) || /^F\d+$/.test(code)) e.preventDefault();
    if (down && e.repeat) { this.keys[code] = true; return; }
    this.keys[code] = down;
    this.onBinding(code, down, e);
  }
  // dispatch a key or mouse button to every action bound to it
  onBinding(code, down, e) {
    const p = this.player; if (!p) return;
    for (const id of KB.actionsFor(code)) {
      if (!down) { if (id === 'forward') this.doubleTapSprint = false; if (id === 'attack') { this.mouse.l = false; this.mining = null; } if (id === 'use') { this.mouse.r = false; this.releaseUse(); } continue; }
      const now = performance.now();
      switch (id) {
        case 'jump': if (now - this.lastJumpPress < 300 && (p.creative || p.spectator)) { p.flying = !p.flying || p.spectator; p.vy = 0; } this.lastJumpPress = now; break;
        case 'forward': if (this.settings.sprintWindow > 0 && now - this.lastFwdPress < this.settings.sprintWindow * 50) this.doubleTapSprint = true; this.lastFwdPress = now; break;
        case 'sneak': if (this.settings.toggleCrouch) this.crouchToggled = !this.crouchToggled; break;
        case 'sprint': if (this.settings.toggleSprint) this.sprintToggled = !this.sprintToggled; break;
        case 'attack': this.mouse.l = true; this.onLeftClick(); break;
        case 'use': this.mouse.r = true; this.useCooldown = 0; this.onRightClick(); break;
        case 'pickItem': this.pickBlock(); break;
        case 'inventory': UI.open(p.creative ? 'creative' : 'inventory'); break;
        case 'drop': this.dropHeld(e && e.ctrlKey); break;
        case 'swapOffhand': { const a = p.inv[p.selected]; p.inv[p.selected] = p.offhand; p.offhand = a; break; }
        case 'chat': if (e) e.preventDefault(); if (this.settings.chatVisibility !== 'hidden') UI.openChat(''); break;
        case 'command': if (e) e.preventDefault(); if (this.settings.chatVisibility !== 'hidden') UI.openChat('/'); break;
        case 'toggleGui': this.hideHud = !this.hideHud; break;
        case 'screenshot': this.screenshot(); break;
        case 'debugOverlay': this.showDebug = !this.showDebug; break;
        case 'togglePerspective': this.thirdPerson = (this.thirdPerson + 1) % 3; break;
        default:
          if (id.startsWith('hotbar')) {
            const n = +id.slice(6) - 1;
            if (p.creative && this.keys[KB.code('saveToolbar')]) { Hotbars.save(n, p); break; }
            if (p.creative && this.keys[KB.code('loadToolbar')]) { Hotbars.load(n, p); break; }
            p.selected = n;
          }
      }
    }
  }
  screenshot() {
    this.pendingScreenshot = true;
  }
  updateInput() {
    const p = this.player; const k = this.keys;
    const ui = !!UI.screen;
    const on = (id) => !!k[KB.code(id)];
    const chatOpen = UI.screen === 'chat';
    p.input.f = ui ? 0 : (on('forward') ? 1 : 0) - (on('back') ? 1 : 0);
    p.input.s = ui ? 0 : (on('right') ? 1 : 0) - (on('left') ? 1 : 0);
    p.input.jump = !ui && on('jump');
    // toggle modes keep their state while a screen is open (like the Java client)
    p.input.sneak = this.settings.toggleCrouch ? !!this.crouchToggled && (!ui || chatOpen) : !ui && on('sneak');
    p.input.sprint = (this.settings.toggleSprint ? !!this.sprintToggled : !ui && on('sprint')) || (!ui && !!this.doubleTapSprint);
  }
  // ---------- raycasting ----------
  eyePos() { const p = this.player; return [p.x, p.y + p.eyeHeight(), p.z]; }
  lookDir() { const p = this.player; const cp = Math.cos(p.pitch); return [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp]; }
  reach() { return this.player.creative ? 5 : 4.5; }
  raycast(maxD, fluids) {
    const [ox, oy, oz] = this.eyePos(); const [dx, dy, dz] = this.lookDir();
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const tdx = Math.abs(1 / dx), tdy = Math.abs(1 / dy), tdz = Math.abs(1 / dz);
    let tx = dx > 0 ? (x + 1 - ox) * tdx : (ox - x) * tdx, ty = dy > 0 ? (y + 1 - oy) * tdy : (oy - y) * tdy, tz = dz > 0 ? (z + 1 - oz) * tdz : (oz - z) * tdz;
    if (!isFinite(tx)) tx = Infinity; if (!isFinite(ty)) ty = Infinity; if (!isFinite(tz)) tz = Infinity;
    const dim = this.dim;
    for (let i = 0; i < 64; i++) {
      const v = dim.getBlock(x, y, z);
      if (v) {
        const def = BLOCKS[v & ID_MASK];
        if (def.fluid) {
          if (fluids && (v >>> META_SHIFT) === 0) { const hit = this.rayBox(ox, oy, oz, dx, dy, dz, [x, y, z, x + 1, y + 1, z + 1]); if (hit && hit.t <= maxD) return { x, y, z, face: hit.face, t: hit.t, v, p: hit.p }; }
        } else {
          const boxes = blockSelectionBoxes(v, (a, b, c) => dim.getBlock(x + a, y + b, z + c));
          if (boxes) {
            let best = null;
            for (const b of boxes) { const hit = this.rayBox(ox, oy, oz, dx, dy, dz, [x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]); if (hit && (!best || hit.t < best.t)) best = hit; }
            if (best && best.t <= maxD) return { x, y, z, face: best.face, t: best.t, v, p: best.p };
          }
        }
      }
      if (tx < ty && tx < tz) { if (tx > maxD) break; x += sx; tx += tdx; } else if (ty < tz) { if (ty > maxD) break; y += sy; ty += tdy; } else { if (tz > maxD) break; z += sz; tz += tdz; }
    }
    return null;
  }
  rayBox(ox, oy, oz, dx, dy, dz, b) {
    let tmin = -Infinity, tmax = Infinity, face = -1;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; }
      let t1 = (b[a] - o[a]) / d[a], t2 = (b[a + 3] - o[a]) / d[a];
      let f1 = a === 0 ? 2 : a === 1 ? 4 : 0, f2 = a === 0 ? 3 : a === 1 ? 5 : 1;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; const f = f1; f1 = f2; f2 = f; }
      if (t1 > tmin) { tmin = t1; face = f1; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    if (tmax < 0) return null;
    const t = Math.max(0, tmin);
    return { t, face, p: [ox + dx * t, oy + dy * t, oz + dz * t] };
  }
  raycastEntity(maxD) {
    const [ox, oy, oz] = this.eyePos(); const [dx, dy, dz] = this.lookDir();
    let best = null;
    for (const e of this.entities) {
      if (e.removed || e.dim !== this.player.dim || !(e.isMob || e.isVehicle || e.hittable) || e.dead || e === this.player.vehicle) continue;
      if (Math.abs(e.x - ox) > maxD + 3 || Math.abs(e.z - oz) > maxD + 3) continue;
      const b = e.aabb(); b[0] -= 0.1; b[2] -= 0.1; b[3] += 0.1; b[5] += 0.1;
      const h = this.rayBox(ox, oy, oz, dx, dy, dz, b);
      if (h && h.t <= maxD && (!best || h.t < best.t)) best = { e, t: h.t };
    }
    return best;
  }
  // ---------- actions ----------
  onLeftClick() {
    const p = this.player; if (p.dead || p.spectator) return;
    this.swingHand();
    const eh = this.raycastEntity(p.creative ? 5 : 3);
    const bh = this.raycast(this.reach());
    if (eh && (!bh || eh.t < bh.t)) { this.attack(eh.e); return; }
    p.attackTicker = 0;
    if (bh && p.creative) this.creativeBreak(bh);
  }
  attack(e) {
    const p = this.player; const it = p.heldStack(); const def = it && ITEMS[it.id];
    if (e.isVehicle) { const c = p.attackStrength(0.5); e.hurt(Math.max(0.2, (def && def.attack ? def.attack : 1) * (0.2 + c * c * 0.8)), p); p.attackTicker = 0; return; }
    // Player.attack (Java 1.21): attribute damage (item value includes the base 1) with Strength/Weakness, scaled by the
    // attack cooldown; enchantment damage is scaled by the cooldown only; a critical hit multiplies the base part by 1.5
    // before the enchantment damage is added
    let dmg = def && def.attack ? def.attack : 1;
    dmg += 3 * p.effectLevel('strength') - 4 * p.effectLevel('weakness');
    const c = p.attackStrength(0.5);
    dmg *= 0.2 + c * c * 0.8;
    const sweepBase = dmg; // Sweeping Edge: SWEEPING_DAMAGE_RATIO = level / (level + 1)
    const enchBonus = (t) => { let b = 0; const sh = enchLevel(it, 'sharpness'), sm = enchLevel(it, 'smite'), ba = enchLevel(it, 'bane_of_arthropods');
      if (sh) b += 0.5 * sh + 0.5; if (sm && t.isMob && isUndead(t)) b += 2.5 * sm; if (ba && t.mobType === 'spider') b += 2.5 * ba; const ip = enchLevel(it, 'impaling'); if (ip && t.isMob && typeof IMPALE_SENSITIVE !== 'undefined' && IMPALE_SENSITIVE.has(t.mobType)) b += 2.5 * ip; return b; };
    const strong = c > 0.9, sprintHit = p.sprinting && strong;
    const crit = strong && p.fallDistance > 0 && !p.onGround && !p.onClimbable && !p.inWater && !p.effects.blindness && !p.vehicle && !p.sprinting;
    if (crit) { dmg *= 1.5; this.particles.colored(p.dim, e.x, e.y + e.h * 0.7, e.z, 0xffffff, 10, e.w, 0.2, 10); }
    dmg += enchBonus(e) * c;
    // sweep attack: a fully charged sword hit, not critical, not a sprint hit, on the ground and barely moving
    // (walkDist - walkDistO < movement speed)
    const speedAttr = 0.1 * (1 + 0.2 * p.effectLevel('speed'));
    const sweep = strong && !crit && !sprintHit && p.onGround && (p.walkDist - p.prevWalkDist) < speedAttr && !!(def && def.tool && def.tool.type === 'sword');
    this._attackKind = sweep ? 'sweep' : crit ? 'crit' : strong ? 'strong' : 'weak';
    const hit = e.hurt(dmg, p, 'player');
    if (hit && sweep) {
      // every other living entity within the target's box grown by (1, 0.25, 1) and within 3 blocks of the player takes
      // 1 + sweeping damage ratio (Sweeping Edge) * damage, plus its enchantment damage times the cooldown
      const bb = e.aabb(); const yaw = p.yaw;
      for (const o of this.entities) {
        if (o === e || o.removed || o.dead || !o.isMob || o.dim !== p.dim) continue;
        const ob = o.aabb(); if (ob[3] < bb[0] - 1 || ob[0] > bb[3] + 1 || ob[4] < bb[1] - 0.25 || ob[1] > bb[4] + 0.25 || ob[5] < bb[2] - 1 || ob[2] > bb[5] + 1) continue;
        if ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 + (o.z - p.z) ** 2 >= 9) continue;
        const swl = enchLevel(it, 'sweeping_edge'); const ratio = swl ? swl / (swl + 1) : 0;
        if (o.hurt(1 + ratio * sweepBase + enchBonus(o) * c, p, 'player')) { o.vx = o.vx / 2 - Math.sin(yaw) * 0.4; o.vz = o.vz / 2 - Math.cos(yaw) * 0.4; if (o.onGround) o.vy = Math.min(0.4, o.vy / 2 + 0.4); }
      }
      this.particles.colored(p.dim, p.x - Math.sin(yaw) * 1.2, p.y + p.h * 0.6, p.z - Math.cos(yaw) * 1.2, 0xdddddd, 8, 0.8, 0.02, 8);
      this.sound.play('entity.player.attack.sweep', [p.x, p.y + 1, p.z], 1, 1, 'player');
    }
    if (hit) {
      const kb = (p.sprinting && c > 0.9 ? 1 : 0) * 0.5 + 0.4 + 0.5 * enchLevel(it, 'knockback');
      { const fa = enchLevel(it, 'fire_aspect'); if (fa && !e.dead) e.fireTicks = Math.max(e.fireTicks || 0, fa * 80); }
      e.vx += -Math.sin(p.yaw) * kb * 0.5 + (e.x - p.x) * 0.05; e.vz += -Math.cos(p.yaw) * kb * 0.5 + (e.z - p.z) * 0.05; e.vy = Math.min(0.4, e.vy + 0.36);
      if (p.sprinting && c > 0.9) { p.sprinting = false; p.vx *= 0.6; p.vz *= 0.6; }
      p.addExhaustion(0.1);
      if (it && def.durability && p.survivalLike) this.damageHeld(def.tool && def.tool.type === 'sword' ? 1 : 2);
    }
    p.attackTicker = 0;
  }
  damageHeld(n) {
    const p = this.player; const it = p.heldStack(); if (!it || !ITEMS[it.id].durability || p.creative) return;
    { const ub = enchLevel(it, 'unbreaking'); if (ub > 0) { let k = 0; for (let i = 0; i < n; i++) if (Math.floor(Math.random() * (ub + 1)) === 0) k++; n = k; } }
    it.damage = (it.damage || 0) + n;
    if (it.damage >= ITEMS[it.id].durability) { p.inv[p.selected] = null; this.sound.play('entity.item.break', [p.x, p.y + 1, p.z], 0.8, 0.8 + Math.random() * 0.4, 'player'); }
  }
  creativeBreak(hit) {
    const p = this.player; const it = p.heldStack();
    if (it && ITEMS[it.id].tool && ITEMS[it.id].tool.type === 'sword') return;
    if (this.breakCooldown > 0) return;
    this.breakBlockAt(hit.x, hit.y, hit.z, false);
    this.breakCooldown = 5;
  }
  breakSpeed(v) {
    const p = this.player; const def = BLOCKS[v & ID_MASK]; const it = p.heldStack(); const tool = it && ITEMS[it.id].tool;
    let speed = 1;
    if (tool) {
      if (tool.type === 'sword' && def.web) speed = 15; // swords break cobwebs at 15 whatever their tier
      else if (tool.type === def.tool) speed = tool.speed;
      else if (tool.type === 'shears' && (def.leaves || def.web)) speed = 15; else if (tool.type === 'shears' && def.name.endsWith('_wool')) speed = 5;
      // swords: 15 on cobwebs, 1.5 on the sword-efficient blocks (leaves, plants, melons and pumpkins; not cactus)
      else if (tool.type === 'sword') speed = def.web ? 15 : (def.leaves || (def.plant && def.name !== 'cactus') || /^(melon|pumpkin|carved_pumpkin|jack_o_lantern)$/.test(def.name) ? 1.5 : 1);
    } else if (def.tool === 'shears' && false) speed = 1;
    { const ef = enchLevel(it, 'efficiency'); if (ef > 0 && speed > 1) speed += ef * ef + 1; }
    if (p.effects.haste) speed *= 1 + 0.2 * p.effectLevel('haste');
    if (p.effects.mining_fatigue) speed *= [1, 0.3, 0.09, 0.0027, 0.00081][Math.min(4, p.effectLevel('mining_fatigue'))];
    if (p.eyeInWater && !armorEnch(p, 'aqua_affinity', 0)) speed /= 5;
    if (!p.onGround && !p.flying) speed /= 5;
    return speed;
  }
  canHarvest(v) {
    const def = BLOCKS[v & ID_MASK]; if (!def.requiresTool) return true;
    const it = this.player.heldStack(); const tool = it && ITEMS[it.id].tool; if (!tool) return false;
    if (def.tool === 'shears') return tool.type === 'shears';
    if (def.web) return tool.type === 'sword' || tool.type === 'shears';
    return tool.type === def.tool && tool.lvl >= def.harvest;
  }
  breakProgressPerTick(v) {
    const def = BLOCKS[v & ID_MASK]; if (def.hardness < 0) return 0; if (def.hardness === 0) return 1;
    return this.breakSpeed(v) / def.hardness / (this.canHarvest(v) ? 30 : 100);
  }
  breakBlockAt(x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; if (!v) return;
    const p = this.player;
    this.particles.blockBreak(p.dim, x, y, z, v);
    SFX.block(this, 'break', v, x, y, z);
    if (def.door) { const m = v >>> META_SHIFT; const oy = (m & 8) ? y - 1 : y + 1; if ((dim.getBlock(x, oy, z) & ID_MASK) === def.id) dim.setBlock(x, oy, z, 0, 1); }
    if (def.bed) { const m = v >>> META_SHIFT; const dn = DIRS[m & 3]; const s = (m & 4) ? -1 : 1; const ox = x + dn[0] * s, oz = z + dn[2] * s; if ((dim.getBlock(ox, y, oz) & ID_MASK) === def.id) dim.setBlock(ox, y, oz, 0, 1); }
    if (def.piston && ((v >>> META_SHIFT) & 8)) { const dn = DIRS[(v >>> META_SHIFT) & 7]; if ((dim.getBlock(x + dn[0], y + dn[1], z + dn[2]) & ID_MASK) === BID.piston_head) dim.setBlock(x + dn[0], y + dn[1], z + dn[2], 0, 1); }
    if (def.pistonHead) { const dn = DIRS[(v >>> META_SHIFT) & 7]; const bv = dim.getBlock(x - dn[0], y - dn[1], z - dn[2]); if (BLOCKS[bv & ID_MASK].piston) { dim.setBlock(x - dn[0], y - dn[1], z - dn[2], 0, 1); if (drops) this.spawnItem(p.dim, x - dn[0] + 0.5, y - dn[1] + 0.5, z - dn[2] + 0.5, makeStack(BLOCKS[bv & ID_MASK].name, 1)); } }
    BlockLogic.dropContainer(dim, x, y, z);
    const ice = (v & ID_MASK) === BID.ice;
    dim.setBlock(x, y, z, ice && drops && !enchLevel(p.heldStack(), 'silk_touch') && dim.id === 0 && (dim.getBlock(x, y - 1, z) & ID_MASK) && !this.player.creative ? mkb(BID.water, 0) : 0);
    if (drops && this.world.rules.block_drops) {
      const it = p.heldStack();
      if (this.canHarvest(v)) {
        for (const s of getBlockDrops(v, it, enchLevel(it, 'silk_touch') > 0, enchLevel(it, 'fortune'))) this.spawnItem(p.dim, x + 0.5, y + 0.3, z + 0.5, s);
        const xp = enchLevel(it, 'silk_touch') ? 0 : blockXP(v); if (xp > 0) this.spawnXP(p.dim, x + 0.5, y + 0.5, z + 0.5, xp);
      }
    }
    // a block that does not break instantly costs a tool 1 durability, a sword 2
    if (drops) { p.addExhaustion(0.005); if (def.hardness > 0) { const ht = p.heldStack(); const tt = ht && ITEMS[ht.id] && ITEMS[ht.id].tool; this.damageHeld(tt && tt.type === 'sword' ? 2 : 1); } }
  }
  tickMining() {
    const p = this.player;
    if (this.breakCooldown > 0) this.breakCooldown--;
    if (!this.mouse.l || p.dead || UI.screen || p.spectator) { this.mining = null; return; }
    const hit = this.raycast(this.reach());
    if (hit && hit.face !== undefined) {
      // punching the face a fire sits on puts it out (vanilla Level.extinguishFire)
      const n = DIRS[hit.face]; const fx = hit.x + n[0], fy = hit.y + n[1], fz = hit.z + n[2];
      if ((this.dim.getBlock(fx, fy, fz) & ID_MASK) === BID.fire) { this.dim.setBlock(fx, fy, fz, 0); this.sound.at('block.fire.extinguish', fx, fy, fz, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); this.swingHand(); this.breakCooldown = 5; this.mining = null; return; }
    }
    if (p.creative) { if (hit && this.breakCooldown === 0) this.creativeBreak(hit); return; }
    if (!hit) { this.mining = null; return; }
    if (this.raycastEntity(3) && this.raycastEntity(3).t < hit.t) { this.mining = null; return; }
    if (!this.mining || this.mining.x !== hit.x || this.mining.y !== hit.y || this.mining.z !== hit.z || this.mining.v !== hit.v) {
      this.mining = { x: hit.x, y: hit.y, z: hit.z, v: hit.v, progress: 0, ticks: 0 };
      if (this.breakCooldown > 0) { this.mining.wait = this.breakCooldown; }
    }
    const m = this.mining;
    if (this.breakCooldown > 0) return;
    const per = this.breakProgressPerTick(hit.v);
    m.progress += per; m.ticks++;
    if (m.ticks % 4 === 1) { SFX.block(this, 'hit', hit.v, hit.x, hit.y, hit.z); this.particles.hitFace(p.dim, hit.x, hit.y, hit.z, hit.face, hit.v); this.swingHand(); }
    if (m.progress >= 1) {
      this.breakBlockAt(hit.x, hit.y, hit.z, true);
      this.mining = null; this.breakCooldown = per >= 1 ? 0 : 6;
    }
  }
  swingHand() { if (this.hand.swingT <= 0 || this.hand.swingT > 3) this.hand.swingT = 6; }
  pickBlock() {
    const p = this.player; const hit = this.raycast(this.reach()); if (!hit) return;
    const def = BLOCKS[hit.v & ID_MASK]; let id = def.item; if (def.crop) id = def.crop.seed; if (def.id === BID.redstone_wire) id = 'redstone';
    if (!id || !ITEMS[id]) return;
    for (let i = 0; i < 9; i++) if (p.inv[i] && p.inv[i].id === id) { p.selected = i; return; }
    if (p.creative) {
      let slot = p.inv[p.selected] ? p.inv.findIndex((s, i) => i < 9 && !s) : p.selected; if (slot < 0) slot = p.selected;
      p.inv[slot] = makeStack(id, 1); p.selected = slot;
    } else {
      const j = p.inv.findIndex((s, i) => i >= 9 && s && s.id === id);
      if (j >= 0) { const t = p.inv[p.selected]; p.inv[p.selected] = p.inv[j]; p.inv[j] = t; }
    }
  }
  dropHeld(all) {
    const p = this.player; const s = p.inv[p.selected]; if (!s) return;
    const n = all ? s.count : 1;
    const d = Object.assign({}, s, { count: n }); s.count -= n; if (s.count <= 0) p.inv[p.selected] = null;
    this.throwItem(d);
    this.swingHand();
  }
  throwItem(stack) {
    const p = this.player; const [dx, dy, dz] = this.lookDir();
    const e = new ItemEntity(this, p.dim, p.x, p.y + p.eyeHeight() - 0.3, p.z, stack);
    e.vx = dx * 0.3 + (Math.random() - 0.5) * 0.02; e.vy = dy * 0.3 + 0.1; e.vz = dz * 0.3 + (Math.random() - 0.5) * 0.02; e.pickupDelay = 40;
    this.addEntity(e);
  }
  onRightClick() {
    const p = this.player; if (p.dead || UI.screen || p.spectator) return;
    if (this.useCooldown > 0) return;
    this.useCooldown = 4;
    const stack = p.heldStack(); const def = stack && ITEMS[stack.id];
    const needFluids = stack && (stack.id === 'bucket' || !!ITEMS[stack.id].boat);
    const hit = this.raycast(this.reach(), needFluids);
    // entity interaction
    const eh = this.raycastEntity(p.creative ? 5 : 3);
    if (eh && (!hit || eh.t < hit.t)) { if (this.interactEntity(eh.e, stack)) { this.swingHand(); return; } }
    if (hit && !p.sneaking || (hit && p.sneaking && !stack)) { if (this.interactBlock(hit)) { this.swingHand(); return; } }
    for (const hand of ['main', 'off']) {
      const st = hand === 'main' ? p.heldStack() : p.offhand;
      if (!st) continue;
      if (hit && this.tryPlace(hit, st, hand)) { this.swingHand(); return; }
      if (this.useItem(st, hit, hand)) return;
    }
  }
  interactEntity(e, stack) {
    const p = this.player;
    if (e.isVehicle) { if (p.sneaking || e.passenger || p.vehicle) return false; return p.mount(e); }
    if (stack && BREED_FOOD[e.mobType] && BREED_FOOD[e.mobType].includes(stack.id) && !e.dead) {
      if (e.growAge < 0) { e.growAge = Math.min(0, e.growAge + 2400); this.consumeHeld(1); return true; }
      if (e.love <= 0 && e.breedCooldown <= 0) { e.love = 600; this.consumeHeld(1); return true; }
    }
    if (e.mobType === 'sheep' && stack && stack.id === 'shears' && !e.sheared) {
      e.sheared = true; const n = 1 + (Math.random() * 3 | 0); this.spawnItem(e.dim, e.x, e.y + 1, e.z, makeStack('white_wool', n)); this.damageHeld(1); this.sound.play('entity.sheep.shear', [e.x, e.y + 0.5, e.z], 1, 1, 'player'); return true;
    }
    if (e.mobType === 'cow' && stack && stack.id === 'bucket') { this.consumeHeld(1); this.sound.play('entity.cow.milk', [p.x, p.y + 1, p.z], 1, 1, 'player'); const r = makeStack('milk_bucket', 1); if (p.creative || p.give(r) > 0) { if (!p.creative) this.throwItem(r); } return true; }
    return false;
  }
  consumeHeld(n, hand = 'main') { const p = this.player; if (p.creative) return; const st = hand === 'main' ? p.inv[p.selected] : p.offhand; if (!st) return; st.count -= n; if (st.count <= 0) { if (hand === 'main') p.inv[p.selected] = null; else p.offhand = null; } }
  interactBlock(hit) {
    const p = this.player; const dim = this.dim; const v = hit.v; const def = BLOCKS[v & ID_MASK]; const meta = v >>> META_SHIFT;
    switch (def.interact) {
      case 'crafting': UI.open('crafting', { pos: [hit.x, hit.y, hit.z] }); return true;
      case 'furnace': { let be = dim.getBE(hit.x, hit.y, hit.z); if (!be) { be = { type: 'furnace', x: hit.x, y: hit.y, z: hit.z, items: [null, null, null], burn: 0, burnTotal: 0, cook: 0 }; dim.setBE(hit.x, hit.y, hit.z, be); } UI.open('furnace', { be }); return true; }
      case 'chest': { if (B_FULL[dim.getBlock(hit.x, hit.y + 1, hit.z) & ID_MASK]) return true; { const ch = dim.chunk(hit.x >> 4, hit.z >> 4); if (ch) ch.modified = true; } let be = dim.getBE(hit.x, hit.y, hit.z); if (!be) { be = { type: 'chest', x: hit.x, y: hit.y, z: hit.z, items: new Array(27).fill(null) }; dim.setBE(hit.x, hit.y, hit.z, be); } UI.open('chest', { be }); this.sound.at(typeof chestSound === 'function' ? chestSound(v, 'open') : 'block.chest.open', hit.x, hit.y, hit.z, 0.5, Math.random() * 0.1 + 0.9); return true; }
      case 'door': case 'trapdoor': setDoorOpen(dim, hit.x, hit.y, hit.z, !(meta & 4)); return true;
      case 'dropper': case 'dispenser': { const be = containerAt(dim, hit.x, hit.y, hit.z); UI.open('dispenser', { be, title: def.interact === 'dropper' ? 'Dropper' : 'Dispenser' }); return true; }
      case 'hopper': { const be = containerAt(dim, hit.x, hit.y, hit.z); UI.open('hopper', { be }); return true; }
      case 'enchanting': UI.open('enchanting', { pos: [hit.x, hit.y, hit.z] }); return true;
      case 'anvil': UI.open('anvil', { pos: [hit.x, hit.y, hit.z] }); return true;
      case 'comparator': { dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, meta ^ 4)); dim.scheduleTick(hit.x, hit.y, hit.z, 2, 'comparator'); this.sound.at('block.comparator.click', hit.x, hit.y, hit.z, 0.3, (meta & 4) ? 0.5 : 0.55); return true; }
      case 'gate': {
        let m = meta;
        if (!(m & 4)) { // opening: swing away from the player (vanilla FenceGateBlock.useWithoutItem)
          const f = m & 3; const fdir = DIRS[f]; const pf = this.playerFacing();
          if (pf === OPP[f]) m = (m & ~3) | pf; m |= 4;
        } else m &= ~4;
        dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, m)); this.sound.at(blockSetSound(def, 'fence_gate', (m & 4) ? 'open' : 'close'), hit.x, hit.y, hit.z, 1, Math.random() * 0.1 + 0.9); return true;
      }
      case 'lever': dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, meta ^ 8)); this.sound.at('block.lever.click', hit.x, hit.y, hit.z, 0.3, (meta & 8) ? 0.5 : 0.6); return true;
      case 'button': if (!(meta & 8)) { dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, meta | 8)); dim.scheduleTick(hit.x, hit.y, hit.z, def.buttonTicks, 'button'); this.sound.at(blockSetSound(def, 'button', 'click_on'), hit.x, hit.y, hit.z); } return true;
      case 'repeater': { const d = ((meta >> 2) + 1) & 3; dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, (meta & ~12) | (d << 2))); return true; }
      case 'bed': return this.useBed(hit);
    }
    if (def.tnt && p.heldStack() && p.heldStack().id === 'flint_and_steel') { dim.setBlock(hit.x, hit.y, hit.z, 0); this.spawnTNT(dim, hit.x, hit.y, hit.z, 80); this.damageHeld(1); return true; }
    return false;
  }
  useBed(hit) {
    const p = this.player; const w = this.world;
    if (this.dim.id !== 0) { this.dim.setBlock(hit.x, hit.y, hit.z, 0); this.explode(this.dim.id, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 5, null); return true; }
    const meta = hit.v >>> META_SHIFT; const head = (meta & 4) ? [hit.x, hit.y, hit.z] : [hit.x + DIRS[meta & 3][0], hit.y, hit.z + DIRS[meta & 3][2]];
    p.spawn = { x: head[0], y: head[1], z: head[2], dim: 0 };
    const night = w.dayTime >= 12542 && w.dayTime <= 23459;
    if (!night && !w.weather.thunder) { this.chat('Respawn point set'); this.chat('You can only sleep at night or during thunderstorms', '#ccc'); return true; }
    for (const e of this.entities) if (e.isMob && !e.T.passive && !e.T.village && Math.abs(e.x - hit.x) < 8 && Math.abs(e.y - hit.y) < 5 && Math.abs(e.z - hit.z) < 8) { this.chat('You may not rest now; there are monsters nearby', '#ccc'); return true; }
    this.chat('Respawn point set');
    this.sleeping = { t: 0, pos: head };
    return true;
  }
  playerFacing() { const p = this.player; const a = ((p.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); const q = Math.round(a / (Math.PI / 2)) & 3; return [0, 2, 1, 3][q]; } // n,w,s,e by yaw
  tryPlace(hit, stack, hand) {
    const p = this.player; const dim = this.dim; const it = ITEMS[stack.id];
    let blockName = it.block || it.places;
    if (!blockName || it.food && !it.places) return false;
    if (it.id === 'water_bucket' || it.id === 'lava_bucket') return false; // handled by useItem
    if (p.gamemode === 'adventure') return false;
    const def = BLOCK_BY_NAME[blockName]; if (!def) return false;
    // target position
    const hv = hit.v; const hdef = BLOCKS[hv & ID_MASK];
    let tx = hit.x, ty = hit.y, tz = hit.z;
    const n = DIRS[hit.face];
    // stacking slabs / snow layers in place
    if (def.slab && hdef.id === def.id && (hv >>> META_SHIFT) !== 2) {
      const m = hv >>> META_SHIFT;
      if ((m === 0 && hit.face === 5) || (m === 1 && hit.face === 4)) { this.setPlaced(tx, ty, tz, mkb(def.id, 2), def, stack, hand); return true; }
    }
    if (def.snowLayer && hdef.snowLayer && hit.face === 5) { const l = (hv >>> META_SHIFT) & 7; if (l < 7) { this.setPlaced(tx, ty, tz, mkb(def.id, l + 1), def, stack, hand); return true; } this.setPlaced(tx, ty, tz, BID.snow_block, BLOCKS[BID.snow_block], stack, hand); return true; }
    if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava) || (hdef.snowLayer && ((hv >>> META_SHIFT) & 7) > 0)) { tx += n[0]; ty += n[1]; tz += n[2]; }
    if (ty < WORLD_MIN_Y || ty > WORLD_MAX_Y) return false;
    const cur = dim.getBlock(tx, ty, tz); const cdef = BLOCKS[cur & ID_MASK];
    if (cur && !cdef.replaceable) {
      if (def.slab && cdef.id === def.id && (cur >>> META_SHIFT) !== 2) { this.setPlaced(tx, ty, tz, mkb(def.id, 2), def, stack, hand); return true; }
      return false;
    }
    let meta = 0; const face = hit.face; const fy = hit.p[1] - Math.floor(hit.p[1]);
    const pf = this.playerFacing();
    if (def.axisBlock) meta = face >= 4 ? 0 : face >= 2 ? 1 : 2;
    else if (def.facingBlock && def.id !== BID.ladder) meta = OPP[pf];
    else if (def.stairs) { meta = pf | ((face === 4 || (face < 4 && fy > 0.5)) ? 4 : 0); }
    else if (def.slab) meta = (face === 4 || (face < 4 && fy > 0.5)) ? 1 : 0;
    else if (def.model === 'torch') { if (face === 4) return false; meta = face === 5 ? 0 : 1 + OPP[face]; }
    else if (def.redstone === 'button' || def.id === BID.lever) meta = face === 5 ? 4 : face === 4 ? 5 : face;
    else if (def.id === BID.ladder) { if (face >= 4) return false; meta = face; }
    else if (def.id === BID.repeater) meta = pf;
    else if (def.piston) meta = p.pitch < -0.8 ? 5 : p.pitch > 0.8 ? 4 : OPP[pf];
    else if (def.trapdoor) meta = pf | ((face === 4 || (face < 4 && fy > 0.5)) ? 8 : 0);
    else if (def.leaves) meta = 1;
    else if (def.gate || def.id === BID.comparator) meta = pf;
    else if (def.id === BID.observer) meta = p.pitch < -0.8 ? 4 : p.pitch > 0.8 ? 5 : pf;
    else if (def.dispenser) meta = p.pitch < -0.8 ? 5 : p.pitch > 0.8 ? 4 : OPP[pf];
    else if (def.hopper) meta = face >= 4 ? 4 : OPP[face];
    else if (def.rail) meta = (pf === 2 || pf === 3) ? 1 : 0;
    else if (def.anvil) meta = rotFacingCW(pf, 1);
    else if (def.lantern) meta = face === 4 ? 1 : 0;
    else if (def.id === BID.end_rod) { const b = dim.getBlock(tx - n[0], ty - n[1], tz - n[2]); meta = (b & ID_MASK) === BID.end_rod && ((b >>> META_SHIFT) & 7) === face ? OPP[face] : face; } // EndRodBlock.getStateForPlacement
    else if (def.shulkerBox !== undefined) meta = face;
    if (def.placeMeta) { const pm = def.placeMeta(this, tx, ty, tz, face, pf, cur, meta, hit); if (pm === false) return false; meta = pm; }
    // support / placement rules
    const v = mkb(def.id, meta);
    if (it.plantOn) { if ((dim.getBlock(tx, ty - 1, tz) & ID_MASK) !== BID[it.plantOn]) return false; }
    if (!BlockLogic.isSupported(dim, tx, ty, tz, v, def)) {
      if (def.model === 'torch' && face < 4) { // try floor instead
        if (!BlockLogic.isSupported(dim, tx, ty, tz, mkb(def.id, 0), def)) return false; meta = 0;
      } else if (def.lantern && BlockLogic.isSupported(dim, tx, ty, tz, mkb(def.id, meta ^ 1), def)) { meta ^= 1;
      } else if (!def.door && !def.bed) return false;
    }
    // multi-block
    if (def.door) {
      if (!BlockLogic.supportSolid(dim, tx, ty - 1, tz, 5)) return false;
      const up = dim.getBlock(tx, ty + 1, tz); if (up && !BLOCKS[up & ID_MASK].replaceable) return false;
      meta = pf;
      // hinge: right if a door is to the left
      const left = DIRS[rotFacingCW(pf, 3)]; const ld = dim.getBlock(tx + left[0], ty, tz + left[2]);
      const hinge = (ld & ID_MASK) === def.id ? 16 : 0;
      if (!this.entityFree(tx, ty, tz, [[0, 0, 0, 1, 2, 1]])) return false;
      dim.setBlock(tx, ty + 1, tz, mkb(def.id, meta | hinge | 8), 1);
      this.setPlaced(tx, ty, tz, mkb(def.id, meta | hinge), def, stack, hand);
      return true;
    }
    if (def.bed) {
      if (!BlockLogic.supportSolid(dim, tx, ty - 1, tz, 5)) return false;
      const d = DIRS[pf]; const hx = tx + d[0], hz = tz + d[2];
      const hv2 = dim.getBlock(hx, ty, hz); if (hv2 && !BLOCKS[hv2 & ID_MASK].replaceable) return false;
      if (!BlockLogic.supportSolid(dim, hx, ty - 1, hz, 5)) return false;
      dim.setBlock(hx, ty, hz, mkb(def.id, pf | 4), 1);
      this.setPlaced(tx, ty, tz, mkb(def.id, pf), def, stack, hand);
      return true;
    }
    const final = mkb(def.id, meta);
    const coll = blockCollision(final, (a, b, c) => dim.getBlock(tx + a, ty + b, tz + c));
    if (coll && !this.entityFree(tx, ty, tz, coll)) return false;
    this.setPlaced(tx, ty, tz, final, def, stack, hand);
    if (def.id === BID.redstone_wire) RS.recomputeWire(dim, tx, ty, tz);
    return true;
  }
  entityFree(x, y, z, boxes) {
    for (const b of boxes) {
      const bb = [x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]];
      if (!this.player.spectator && this.player.intersects(bb)) return false;
      for (const e of this.entities) if (!e.removed && (e.isMob || e.type === 'falling' || e.type === 'tnt') && e.dim === this.player.dim && e.intersects(bb)) return false;
    }
    return true;
  }
  setPlaced(x, y, z, v, def, stack, hand) {
    const dim = this.dim;
    dim.setBlock(x, y, z, v);
    SFX.block(this, 'place', v, x, y, z);
    this.consumeHeld(1, hand);
    if (def.tnt === undefined && def.redstone) RS.update(dim, x, y, z);
  }
  useItem(stack, hit, hand) {
    const p = this.player; const it = ITEMS[stack.id]; const dim = this.dim;
    if (it.food) {
      if (p.food < 20 || it.food.always || p.creative) { this.eating = { hand, t: 0, total: 32, id: stack.id }; return true; }
      return false;
    }
    if (stack.id === 'milk_bucket') { this.eating = { hand, t: 0, total: 32, id: stack.id, drink: true }; return true; }
    if (stack.id === 'bow') { if (p.creative || p.countItem('arrow') > 0) { this.drawing = { hand, t: 0 }; return true; } return false; }
    if (it.armor) { const s = it.armor.slot; const old = p.armor[s]; p.armor[s] = Object.assign({}, stack, { count: 1 }); if (hand === 'main') p.inv[p.selected] = old; else p.offhand = old; { const eq = armorEquipSound(stack.id); if (eq) this.sound.play(eq, [p.x, p.y + 1, p.z], 1, 1, 'player'); } return true; }
    if (it.spawnEgg && hit && (hit.v & ID_MASK) === BID.spawner) { if (!p.creative) return false; const be = this.dim.getBE(hit.x, hit.y, hit.z) || { type: 'spawner', x: hit.x, y: hit.y, z: hit.z }; be.mob = it.spawnEgg; be.delay = 20; this.dim.setBE(hit.x, hit.y, hit.z, be); return true; }
    if (stack.id === 'minecart' && hit && BLOCKS[hit.v & ID_MASK].rail) {
      const sh = Rails.shape(hit.v); const c = new Minecart(this, p.dim, hit.x + 0.5, hit.y + 0.0625 + (sh >= 2 && sh <= 5 ? 0.5 : 0), hit.z + 0.5); c.yaw = (sh === 1 || sh === 2 || sh === 3) ? 0 : Math.PI / 2; this.addEntity(c); this.consumeHeld(1, hand); return true;
    }
    if (it.boat && hit) {
      const hd = BLOCKS[hit.v & ID_MASK]; let bx, by, bz;
      if (hd.fluid === 'water' || hit.face === 5) { bx = hit.p ? hit.p[0] : hit.x + 0.5; by = hd.fluid ? hit.y + 0.9 : (hit.p ? hit.p[1] : hit.y + 1); bz = hit.p ? hit.p[2] : hit.z + 0.5; }
      else { const n = DIRS[hit.face]; bx = hit.x + n[0] + 0.5; by = hit.y + n[1]; bz = hit.z + n[2] + 0.5; }
      const b = new Boat(this, p.dim, bx, by, bz, it.boat); b.yaw = p.yaw;
      const bb = b.aabb(); if (b.collectBoxes(bb, []).some(q => q[0] < bb[3] && q[3] > bb[0] && q[1] < bb[4] - 0.01 && q[4] > bb[1] + 0.01 && q[2] < bb[5] && q[5] > bb[2])) return false;
      this.addEntity(b); this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    if (it.throwable) {
      if (p.cooldowns && p.cooldowns[stack.id] > 0) return false;
      const ey = p.y + p.eyeHeight() - 0.1; const fx = -Math.sin(p.yaw) * Math.cos(p.pitch), fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * Math.cos(p.pitch);
      const t = new Thrown(this, p.dim, p.x, ey, p.z, it.throwable, p); t.shoot(fx, fy, fz, 1.5, 1); t.vx += p.vx; t.vz += p.vz; if (!p.onGround) t.vy += p.vy;
      this.addEntity(t); this.sound.play({ snowball: 'entity.snowball.throw', egg: 'entity.egg.throw', ender_pearl: 'entity.ender_pearl.throw', splash_potion: 'entity.splash_potion.throw' }[it.throwable] || 'entity.snowball.throw', [p.x, p.y + 1, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      if (stack.id === 'ender_pearl') { p.cooldowns = p.cooldowns || {}; p.cooldowns.ender_pearl = 20; }
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    if (it.spawnEgg && hit) { const n = DIRS[hit.face]; const m = new Mob(this, p.dim, hit.x + n[0] + 0.5, hit.y + n[1], hit.z + n[2] + 0.5, it.spawnEgg); m.persistent = true; this.addEntity(m); this.consumeHeld(1, hand); return true; }
    if (!hit) return false;
    const hdef = BLOCKS[hit.v & ID_MASK];
    if (stack.id === 'bucket') {
      if (hdef.fluid && (hit.v >>> META_SHIFT) === 0) {
        dim.setBlock(hit.x, hit.y, hit.z, 0);
        const filled = makeStack(hdef.fluid + '_bucket', 1);
        if (!p.creative) { if (stack.count === 1) { if (hand === 'main') p.inv[p.selected] = filled; else p.offhand = filled; } else { stack.count--; if (p.give(filled) > 0) this.throwItem(filled); } }
        this.sound.play(hdef.fluid === 'lava' ? 'item.bucket.fill_lava' : 'item.bucket.fill', [p.x, p.y + 1, p.z], 1, 1, 'player'); return true;
      }
      return false;
    }
    if (stack.id === 'water_bucket' || stack.id === 'lava_bucket') {
      const n = DIRS[hit.face]; let tx = hit.x, ty = hit.y, tz = hit.z;
      if (!hdef.replaceable || hdef.fluid) { tx += n[0]; ty += n[1]; tz += n[2]; }
      const cur = dim.getBlock(tx, ty, tz); const cd = BLOCKS[cur & ID_MASK];
      if (cur && !cd.replaceable && !cd.fluid && !(BlockLogic.canFlowInto(cur, 0))) return false;
      if (stack.id === 'water_bucket' && dim.id === 1) { this.sound.at('block.fire.extinguish', tx, ty, tz, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); }
      else {
        if (cur && !cd.fluid) for (const s of getBlockDrops(cur, null, false)) this.spawnItem(p.dim, tx + 0.5, ty + 0.5, tz + 0.5, s);
        dim.setBlock(tx, ty, tz, mkb(stack.id === 'water_bucket' ? BID.water : BID.lava, 0));
      }
      if (!p.creative) { if (hand === 'main') p.inv[p.selected] = makeStack('bucket', 1); else p.offhand = makeStack('bucket', 1); }
      if (!(stack.id === 'water_bucket' && dim.id === 1)) this.sound.at(stack.id === 'lava_bucket' ? 'item.bucket.empty_lava' : 'item.bucket.empty', tx, ty, tz); return true;
    }
    if (stack.id === 'shears' && hdef.id === BID.pumpkin && hit.face < 4) {
      dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.carved_pumpkin, hit.face)); this.sound.at('block.pumpkin.carve', hit.x, hit.y, hit.z); this.damageHeld(1); this.swingHand(); return true;
    }
    if (stack.id === 'flint_and_steel') {
      const n = DIRS[hit.face];
      if (!BlockLogic.ignite(dim, hit.x, hit.y, hit.z, hit.face)) return false;
      this.sound.at('item.flintandsteel.use', hit.x, hit.y, hit.z, 1, Math.random() * 0.4 + 0.8, 'block'); this.damageHeld(1); this.swingHand(); return true;
    }
    if (it.tool && it.tool.type === 'hoe' && hit.face !== 4) {
      if ((hdef.id === BID.grass_block || hdef.id === BID.dirt || hdef.id === BID.coarse_dirt) && !dim.getBlock(hit.x, hit.y + 1, hit.z)) {
        dim.setBlock(hit.x, hit.y, hit.z, hdef.id === BID.coarse_dirt ? BID.dirt : BID.farmland); this.sound.at('item.hoe.till', hit.x, hit.y, hit.z, 1, 1, 'block'); this.damageHeld(1); this.swingHand(); return true;
      }
    }
    if (it.tool && it.tool.type === 'shovel' && hdef.id === BID.grass_block && hit.face !== 4 && !dim.getBlock(hit.x, hit.y + 1, hit.z)) return false;
    if (stack.id === 'bone_meal') {
      if (!this.applyBoneMeal(dim, hit.x, hit.y, hit.z)) return false;
      this.sound.at('item.bone_meal.use', hit.x, hit.y, hit.z, 1, 1, 'block');
      this.consumeHeld(1, hand); return true;
    }
    return false;
  }
  applyBoneMeal(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const hdef = BLOCKS[v & ID_MASK]; const meta = v >>> META_SHIFT;
    if (hdef.crop && meta < hdef.crop.stages - 1) { dim.setBlock(x, y, z, mkb(hdef.id, Math.min(hdef.crop.stages - 1, meta + 2 + (Math.random() * 3 | 0)))); }
    else if (hdef.sapling) { if (Math.random() < 0.45) BlockLogic.growTree(dim, x, y, z, hdef.sapling); }
    else if (hdef.id === BID.grass_block) { for (let i = 0; i < 40; i++) { const xx = x + Math.round((Math.random() - 0.5) * 7), zz = z + Math.round((Math.random() - 0.5) * 7); for (let yy = y - 1; yy <= y + 1; yy++) if ((dim.getBlock(xx, yy, zz) & ID_MASK) === BID.grass_block && !dim.getBlock(xx, yy + 1, zz)) { dim.setBlock(xx, yy + 1, zz, Math.random() < 0.85 ? BID.short_grass : (Math.random() < 0.5 ? BID.dandelion : BID.poppy)); break; } } }
    else return false;
    this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
    return true;
  }
  releaseUse() {
    const p = this.player; if (!p) return;
    if (this.drawing) {
      const d = this.drawing; this.drawing = null;
      let f = d.t / 20; f = (f * f + f * 2) / 3; if (f > 1) f = 1; if (f < 0.1) return;
      const bow = p.heldStack(); const inf = enchLevel(bow, 'infinity') > 0;
      if (!p.creative) { const i = p.inv.findIndex(s => s && s.id === 'arrow'); if (i < 0) return; if (!inf) { p.inv[i].count--; if (p.inv[i].count <= 0) p.inv[i] = null; } }
      const [dx, dy, dz] = this.lookDir(); const sp = f * 3;
      const pw = enchLevel(bow, 'power');
      const a = new Arrow(this, p.dim, p.x, p.y + p.eyeHeight() - 0.1, p.z, dx * sp + p.vx, dy * sp + (p.onGround ? 0 : p.vy), dz * sp + p.vz, p, 2 + (pw ? 0.5 * pw + 0.5 : 0));
      a.punch = enchLevel(bow, 'punch'); a.flame = enchLevel(bow, 'flame') > 0; a.crit = f >= 1; // BowItem: a full draw shoots a critical arrow
      a.pickup = !p.creative && !inf; this.addEntity(a);
      this.sound.play('entity.arrow.shoot', [p.x, p.y + 1, p.z], 1, 1 / (Math.random() * 0.4 + 1.2) + f * 0.5, 'player');
      this.damageHeld(1);
    }
    this.eating = null;
  }
  tickUse() {
    const p = this.player;
    if (this.useCooldown > 0) this.useCooldown--;
    if (this.mouse.r && !this.eating && !this.drawing && this.useCooldown === 0 && !UI.screen) this.onRightClick();
    p.usingItem = !!(this.eating || this.drawing);
    if (this.drawing) { this.drawing.t++; if (!this.mouse.r) this.releaseUse(); }
    if (this.eating) {
      const e = this.eating; const st = e.hand === 'main' ? p.heldStack() : p.offhand;
      if (!st || st.id !== e.id || !this.mouse.r) { this.eating = null; return; }
      e.t++;
      if (e.t % 4 === 0 && e.t > 6) { if (e.drink) this.sound.play('entity.generic.drink', [p.x, p.y + 1, p.z], 0.5, Math.random() * 0.1 + 0.9, 'player'); else this.sound.play('entity.generic.eat', [p.x, p.y + 1, p.z], 0.5 + 0.5 * (Math.random() * 2 | 0), (Math.random() - Math.random()) * 0.2 + 1, 'player'); }
      if (e.t >= e.total) {
        if (e.drink) { p.effects = {}; if (!p.creative) { if (e.hand === 'main') p.inv[p.selected] = makeStack('bucket', 1); else p.offhand = makeStack('bucket', 1); } }
        else {
          const f = ITEMS[e.id].food; p.food = Math.min(20, p.food + f.hunger); p.saturation = Math.min(p.food, p.saturation + f.hunger * f.sat / f.hunger);
          p.saturation = Math.min(p.food, p.saturation);
          for (const ef of f.effects || []) if (Math.random() < ef.chance) this.addEffect(p, ef.id, ef.dur, ef.amp);
          this.consumeHeld(1, e.hand); if (!e.drink) this.sound.play('entity.player.burp', [p.x, p.y + 1, p.z], 0.5, Math.random() * 0.1 + 0.9, 'player');
        }
        this.eating = null; this.useCooldown = 4;
      }
    }
  }
  addEffect(p, id, dur, amp) {
    if (EFFECTS[id].instant) {
      if (id === 'instant_health') p.heal(4 << amp); else if (id === 'instant_damage') p.hurt(6 << amp, 'magic', true); else if (id === 'saturation') { p.food = Math.min(20, p.food + amp + 1); p.saturation = Math.min(p.food, p.saturation + 2 * (amp + 1)); }
      return;
    }
    const cur = p.effects[id];
    if (!cur || cur.amp < amp || (cur.amp === amp && cur.dur < dur && cur.dur !== -1)) p.effects[id] = { amp, dur };
    if (id === 'absorption') p.absorption = Math.max(p.absorption, 4 * (amp + 1));
  }
  // ---------- portals ----------
  tryLightPortal(x, y, z) {
    const dim = this.dim; if (dim.id === 1 || dim.id === 0) {
      for (const axis of [1, 2]) {
        const dx = axis === 1 ? 1 : 0, dz = axis === 2 ? 1 : 0;
        if (dim.getBlock(x, y, z)) continue;
        // find bottom
        let by = y; while (by > y - 22 && !dim.getBlock(x, by - 1, z)) by--;
        if ((dim.getBlock(x, by - 1, z) & ID_MASK) !== BID.obsidian) continue;
        let lx = x; while (lx > x - 22 * dx - 22 * dz && !dim.getBlock(lx - dx * 1, by, z - dz * (x === lx ? 0 : 0))) { if (dx) lx--; else break; }
        // generic scan along axis
        let a0 = 0; while (a0 > -22 && !dim.getBlock(x + (a0 - 1) * dx, by, z + (a0 - 1) * dz)) a0--;
        if ((dim.getBlock(x + (a0 - 1) * dx, by, z + (a0 - 1) * dz) & ID_MASK) !== BID.obsidian) continue;
        let a1 = 0; while (a1 < 22 && !dim.getBlock(x + (a1 + 1) * dx, by, z + (a1 + 1) * dz)) a1++;
        if ((dim.getBlock(x + (a1 + 1) * dx, by, z + (a1 + 1) * dz) & ID_MASK) !== BID.obsidian) continue;
        const width = a1 - a0 + 1; if (width < 2 || width > 21) continue;
        let h = 0; while (h < 22 && !dim.getBlock(x + a0 * dx, by + h, z + a0 * dz)) h++;
        if (h < 3 || h > 21) continue;
        // validate frame & interior
        let ok = true;
        for (let a = a0; a <= a1 && ok; a++) {
          if ((dim.getBlock(x + a * dx, by - 1, z + a * dz) & ID_MASK) !== BID.obsidian || (dim.getBlock(x + a * dx, by + h, z + a * dz) & ID_MASK) !== BID.obsidian) ok = false;
          for (let yy = by; yy < by + h && ok; yy++) if (dim.getBlock(x + a * dx, yy, z + a * dz)) ok = false;
        }
        for (let yy = by; yy < by + h && ok; yy++) if ((dim.getBlock(x + (a0 - 1) * dx, yy, z + (a0 - 1) * dz) & ID_MASK) !== BID.obsidian || (dim.getBlock(x + (a1 + 1) * dx, yy, z + (a1 + 1) * dz) & ID_MASK) !== BID.obsidian) ok = false;
        if (!ok) continue;
        for (let a = a0; a <= a1; a++) for (let yy = by; yy < by + h; yy++) dim.setBlock(x + a * dx, yy, z + a * dz, mkb(BID.nether_portal, axis), 1);
        this.world.portals.push({ dim: dim.id, x: x + a0 * dx, y: by, z: z + a0 * dz, axis });
        return true;
      }
    }
    return false;
  }
  tickPortal() {
    const p = this.player; if (p.dead) return;
    const v = this.dim.getBlock(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z));
    if ((v & ID_MASK) === BID.nether_portal && !p.spectator) {
      if (p.portalCooldown > 0) return;
      p.portalTime++;
      if (p.portalTime === 1) this.sound.play('block.portal.trigger', null, 0.25, Math.random() * 0.4 + 0.8, 'ambient');
      if (p.portalTime >= (p.creative ? 1 : 80)) { p.portalTime = 0; p.portalCooldown = 100; this.changeDimension(this.dim.id === 0 ? 1 : 0, true); }
    } else { p.portalTime = Math.max(0, p.portalTime - 4); if (p.portalCooldown > 0) p.portalCooldown--; }
  }
  async changeDimension(to, viaPortal, pos) {
    const p = this.player; const from = this.dim.id;
    if (p.vehicle) p.dismount();
    if (from === to && !pos) return;
    UI.showLoading(Tr('multiplayer.downloadingTerrain'));
    await this.saveWorld('dimension');
    for (const e of this.entities) if (e.dim === from && !this.dimActive(from)) e.removed = true;
    this.entities = this.entities.filter(e => !e.removed);
    await this.world.unloadDimension(this.dim);
    let tx = p.x, ty = p.y, tz = p.z;
    if (viaPortal) { const s = to === 1 ? 1 / 8 : 8; tx = Math.floor(p.x * s) + 0.5; tz = Math.floor(p.z * s) + 0.5; }
    if (pos) { tx = pos[0]; ty = pos[1]; tz = pos[2]; }
    this.dim = this.world.dims[to]; p.dim = to; p.x = tx; p.z = tz; p.y = ty; p.vx = p.vy = p.vz = 0; p.fallDistance = 0;
    this.mining = null;
    // wait for chunks
    await new Promise(res => { const t0 = performance.now(); const check = () => { this.world.updateStreaming(this.dim, p.x, p.z, Math.min(3, this.settings.renderDistance)); this.world.integrate(30); const c = this.dim.chunk(Math.floor(p.x) >> 4, Math.floor(p.z) >> 4); if ((c && c.ready && this.dim.neighborsReady(c)) || performance.now() - t0 > 20000) res(); else setTimeout(check, 30); }; check(); });
    if (viaPortal) this.placeAtPortal(to, tx, tz);
    else if (!pos) this.placeOnGround(p);
    UI.hideLoading(); if (viaPortal) this.sound.play('block.portal.travel', null, 0.25, Math.random() * 0.4 + 0.8, 'ambient');
  }
  placeAtPortal(dimId, tx, tz) {
    const p = this.player; const dim = this.dim; const range = dimId === 1 ? 16 : 128;
    let best = null, bd = Infinity;
    for (const pt of this.world.portals) { if (pt.dim !== dimId) continue; const d = Math.hypot(pt.x - tx, pt.z - tz); if (d < range && d < bd && (dim.getBlock(pt.x, pt.y, pt.z) & ID_MASK) === BID.nether_portal) { bd = d; best = pt; } }
    if (best) { p.x = best.x + 0.5; p.y = best.y; p.z = best.z + 0.5; return; }
    // build a new portal (2x3 interior, obsidian frame, platform)
    const x = Math.floor(tx), z = Math.floor(tz);
    let y = -1;
    if (dimId === 1) { for (let yy = 32; yy < 118; yy++) { let ok = true; for (let a = -1; a <= 2 && ok; a++) for (let h = 0; h < 4 && ok; h++) if (B_SOLID[dim.getBlock(x + a, yy + h, z) & ID_MASK] || BLOCKS[dim.getBlock(x + a, yy + h, z) & ID_MASK].fluid) ok = false; if (ok) { y = yy; break; } } if (y < 0) y = 70; }
    else { y = Math.max(SEA_LEVEL + 1, dim.heightAt(x, z) + 1); }
    for (let a = -1; a <= 2; a++) for (let d = -1; d <= 1; d++) { dim.setBlock(x + a, y - 1, z + d, BID.obsidian, 1); for (let h = 0; h < 4; h++) if (d !== 0) dim.setBlock(x + a, y + h, z + d, 0, 1); }
    for (let a = -1; a <= 2; a++) for (let h = -1; h <= 3; h++) { const frame = a === -1 || a === 2 || h === -1 || h === 3; dim.setBlock(x + a, y + h, z, frame ? BID.obsidian : mkb(BID.nether_portal, 1), 1); }
    this.world.portals.push({ dim: dimId, x, y, z, axis: 1 });
    p.x = x + 0.5; p.y = y; p.z = z + 0.5 + 1; p.portalCooldown = 100;
  }
  // ---------- entities ----------
  addEntity(e) { this.entities.push(e); return e; }
  spawnItem(dim, x, y, z, stack) { if (!stack || stack.count <= 0) return; const e = new ItemEntity(this, typeof dim === 'number' ? dim : dim.id, x, y, z, stack); this.addEntity(e); }
  spawnXP(dim, x, y, z, n) { while (n > 0) { const v = n >= 17 ? 17 : n >= 7 ? 7 : n >= 3 ? 3 : 1; n -= v; this.addEntity(new XPOrb(this, typeof dim === 'number' ? dim : dim.id, x, y, z, v)); } }
  spawnFallingBlock(dim, x, y, z, v) { this.addEntity(new FallingBlock(this, dim.id, x, y, z, v)); }
  spawnTNT(dim, x, y, z, fuse) { this.addEntity(new PrimedTNT(this, typeof dim === 'number' ? dim : dim.id, x, y, z, fuse)); this.sound.at('entity.tnt.primed', x, y, z, 1, 1, 'block'); }
  entitiesInBox(dim, x0, y0, z0, x1, y1, z1) { const bb = [x0, y0, z0, x1, y1, z1]; const out = []; if (this.player.dim === dim.id && !this.player.spectator && this.player.intersects(bb)) out.push(this.player); for (const q of this.extraPlayers(dim.id)) if (!q.spectator && !q.dead && q.intersects(bb)) out.push(q); for (const e of this.entities) if (!e.removed && e.dim === dim.id && (e.isMob || e.type === 'item') && e.intersects(bb)) out.push(e); return out; }
  livingEntitiesNear(dim, x, y, z, r) { const out = []; const p = this.player; if (p.dim === dim && !p.dead && Math.abs(p.x - x) < r && Math.abs(p.y + 0.9 - y) < r + 1 && Math.abs(p.z - z) < r) out.push(p); for (const q of this.extraPlayers(dim)) if (!q.dead && !q.spectator && Math.abs(q.x - x) < r && Math.abs(q.y + 0.9 - y) < r + 1 && Math.abs(q.z - z) < r) out.push(q); for (const e of this.entities) if (e.isMob && !e.dead && e.dim === dim && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r + 1 && Math.abs(e.z - z) < r) out.push(e); return out; }
  pushEntities(dim, x, y, z, dn) { const bb = [x, y, z, x + 1, y + 1, z + 1]; for (const e of this.entitiesInBox(dim, ...bb)) { e.x += dn[0] * 0.6; e.y += Math.max(0, dn[1]) * 0.6; e.z += dn[2] * 0.6; } }
  stepSound(e) {
    // Entity.playStepSound: the SoundType step event at 0.15 x its volume (mobs with their own step sound use that instead)
    const [v, x, y, z] = SFX.footBlock(this, e); const d = BLOCKS[v & ID_MASK]; if (!v || d.fluid) return;
    if (e.isMob) { const id = SFX.mobSound(e, 'step'); if (id) { this.sound.play(id, [e.x, e.y, e.z], 0.15, 1); return; } }
    const t = blockSoundType(v); this.sound.play(t.step, [e.x, e.y, e.z], t.vol * 0.15, t.pitch, e.isMob ? (MOB_HOSTILE(e) ? 'hostile' : 'neutral') : 'player');
  }
  explode(dimId, x, y, z, power, source, griefing = true) {
    const dim = this.world.dims[dimId];
    this.sound.play('entity.generic.explode', [x, y, z], 4, (1 + (Math.random() - Math.random()) * 0.2) * 0.7, 'block');
    this.particles.colored(dimId, x, y, z, 0xcccccc, 40, power, 0.25, 30, -0.003);
    const destroy = new Set(); const R = RNG(Math.random() * 1e9);
    if (griefing && !(source && source.inWater) && !BLOCKS[dim.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) & ID_MASK].fluid) {
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) for (let k = 0; k < 16; k++) {
        if (i !== 0 && i !== 15 && j !== 0 && j !== 15 && k !== 0 && k !== 15) continue;
        let dx = i / 15 * 2 - 1, dy = j / 15 * 2 - 1, dz = k / 15 * 2 - 1; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
        let f = power * (0.7 + R() * 0.6); let px = x, py = y, pz = z;
        for (; f > 0; f -= 0.22500001) {
          const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz);
          const v = dim.getBlock(bx, by, bz);
          if (v) { const d = BLOCKS[v & ID_MASK]; f -= ((d.fluid ? 100 : d.resistance) + 0.3) * 0.3; }
          if (f > 0 && v && by >= WORLD_MIN_Y) destroy.add(bx + ',' + by + ',' + bz);
          px += dx * 0.3; py += dy * 0.3; pz += dz * 0.3;
        }
      }
    }
    const rules = this.world.rules;
    for (const k of destroy) {
      const [bx, by, bz] = k.split(',').map(Number); const v = dim.getBlock(bx, by, bz); const d = BLOCKS[v & ID_MASK];
      if (!v || d.hardness < 0) continue;
      if (d.tnt) { dim.setBlock(bx, by, bz, 0, 1); this.addEntity(new PrimedTNT(this, dimId, bx, by, bz, 10 + (Math.random() * 20 | 0))); continue; }
      BlockLogic.dropContainer(dim, bx, by, bz);
      dim.setBlock(bx, by, bz, 0);
      if (rules.block_drops && Math.random() < 1 / power) for (const s of getBlockDrops(v, null, false)) this.spawnItem(dimId, bx + 0.5, by + 0.5, bz + 0.5, s);
    }
    // entity damage
    const P2 = power * 2;
    const targets = this.livingEntitiesNear(dimId, x, y, z, P2 + 1).concat(this.entities.filter(e => e.type === 'item' && e.dim === dimId && Math.hypot(e.x - x, e.y - y, e.z - z) < P2));
    for (const e of targets) {
      if (e === source) continue;
      const d = Math.hypot(e.x - x, e.y + (e.eyeHeight ? e.eyeHeight() : 0) - y, e.z - z); const ratio = Math.hypot(e.x - x, e.y - y, e.z - z) / P2; if (ratio > 1) continue;
      // exposure: sample points of the AABB
      const bb = e.aabb(); let seen = 0, tot = 0;
      for (let a = 0; a <= 1; a += 0.5) for (let b = 0; b <= 1; b += 0.5) for (let c = 0; c <= 1; c += 0.5) {
        tot++; const sx = lerp(bb[0], bb[3], a), sy = lerp(bb[1], bb[4], b), sz = lerp(bb[2], bb[5], c);
        const n = Math.ceil(Math.hypot(sx - x, sy - y, sz - z) * 2); let blocked = false;
        for (let s = 1; s < n; s++) { const t = s / n; if (B_FULL[dim.getBlock(Math.floor(x + (sx - x) * t), Math.floor(y + (sy - y) * t), Math.floor(z + (sz - z) * t)) & ID_MASK]) { blocked = true; break; } }
        if (!blocked) seen++;
      }
      const exposure = seen / tot; const impact = (1 - ratio) * exposure;
      const dmg = Math.floor((impact * impact + impact) / 2 * 7 * P2 + 1);
      if (e.type === 'item') { if (impact > 0) e.removed = true; continue; }
      if (e.isPlayer) e.hurt(dmg, 'explosion', false, source && source.isMob ? source : null); else e.hurt(dmg, null, 'explosion');
      const l = d || 1; e.vx += (e.x - x) / l * impact; e.vy += (e.y + 1 - y) / l * impact; e.vz += (e.z - z) / l * impact;
    }
  }
  onPlayerHurt(amount, source) { this.hurtFlash = 10; this.hurtTilt = 1; }
  deathMessage(source, attacker) {
    const n = typeof Net !== 'undefined' && Net.active ? Net.name : 'Player';
    const by = attacker && attacker.mobType ? titleCase(attacker.mobType) : null;
    switch (source) {
      case 'fall': return n + ' hit the ground too hard'; case 'lava': return n + ' tried to swim in lava'; case 'fire': return n + ' burned to death'; case 'in_fire': return n + ' went up in flames'; case 'anvil': return n + ' was squashed by a falling anvil'; case 'campfire': return n + ' went up in flames'; case 'drown': return n + ' drowned';
      case 'starve': return n + ' starved to death'; case 'void': return n + ' fell out of the world'; case 'explosion': return by ? n + ' was blown up by ' + by : n + ' blew up';
      case 'cactus': return n + ' was pricked to death'; case 'arrow': return n + ' was shot by ' + (by || 'Arrow'); case 'mob': return n + ' was slain by ' + by; case 'kill': return n + ' was killed'; // death.attack.genericKill (1.19.4+)
      case 'magic': return n + ' was killed by magic'; case 'hot_floor': return n + ' discovered the floor was lava'; case 'wither': return n + ' withered away';
    }
    return n + ' died';
  }
  onPlayerDeath(source, attacker, silent) {
    const p = this.player; const w = this.world;
    const msg = this.deathMessage(source, attacker);
    if (!silent && w.rules.show_death_messages) this.chat(msg);
    this.lastDeathMsg = msg;
    if (!w.rules.keep_inventory && !silent) {
      const all = p.inv.concat(p.armor, [p.offhand]);
      for (const s of all) if (s) { const e = new ItemEntity(this, p.dim, p.x, p.y + 1, p.z, s); e.vx = (Math.random() - 0.5) * 0.5; e.vz = (Math.random() - 0.5) * 0.5; e.pickupDelay = 40; this.addEntity(e); }
      p.inv.fill(null); p.armor = [null, null, null, null]; p.offhand = null;
      const xp = Math.min(100, p.xpLevel * 7); if (xp > 0) this.spawnXP(p.dim, p.x, p.y + 0.5, p.z, xp);
      p.xpLevel = 0; p.xpProgress = 0; p.xpTotal = 0;
    }
    this.mining = null; this.eating = null; this.drawing = null;
    document.exitPointerLock && document.exitPointerLock();
    if (w.rules.immediate_respawn) this.respawn(); else UI.open('death', { msg });
  }
  async respawn() {
    const p = this.player; const w = this.world;
    let sp = p.spawn; let target = null;
    if (sp) {
      // bed must still exist
      const bdim = sp.dim || 0;
      if (bdim === this.dim.id && this.dim.isLoaded(sp.x, sp.z)) { const v = this.dim.getBlock(sp.x, sp.y, sp.z); if (!BLOCKS[v & ID_MASK].bed && !sp.forced) { this.chat('You have no home bed or charged respawn anchor, or it was obstructed', '#ccc'); sp = null; p.spawn = null; } }
    }
    if (sp) target = [sp.x + 0.5, sp.y + 0.6, sp.z + 0.5];
    else { const r = w.rules.respawn_radius; const ws = w.spawn; target = [ws.x + 0.5 + (p.survivalLike ? Math.round((Math.random() - 0.5) * 2 * Math.min(r, 10)) : 0), ws.y, ws.z + 0.5 + (p.survivalLike ? Math.round((Math.random() - 0.5) * 2 * Math.min(r, 10)) : 0)]; }
    p.dead = false; p.health = p.maxHealth(); p.food = 20; p.saturation = 5; p.exhaustion = 0; p.air = 300; p.fireTicks = 0; p.effects = {}; p.absorption = 0;
    p.vx = p.vy = p.vz = 0; p.fallDistance = 0; p.invuln = 60;
    UI.closeAll();
    if (this.dim.id !== ((sp && sp.dim) || 0)) await this.changeDimension((sp && sp.dim) || 0, false, target);
    else { p.x = target[0]; p.y = target[1]; p.z = target[2]; }
    if (!sp) p.needsGround = true;
    this.lockPointer();
  }
  // ---------- chat ----------
  chat(text, color) { this.chatLog.push({ text, color: color || '#fff', t: performance.now() }); if (this.chatLog.length > 100) this.chatLog.shift(); UI.chatUpdated && UI.chatUpdated(); }
  // ---------- main loop ----------
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(250, now - this.lastFrame); this.lastFrame = now;
    this.frameTimes.push(dt); if (this.frameTimes.length > 120) this.frameTimes.shift();
    this.frameCount++;
    if (now - this.fpsTime >= 1000) { this.fps = Math.round(this.frameCount * 1000 / (now - this.fpsTime)); this.frameCount = 0; this.fpsTime = now; }
    if (!this.world || !this.player) { this.renderMenuBackground(now); return; }
    const p = this.player;
    // ticks (20 TPS)
    const paused = UI.screen && UI.pausesGame();
    if (!paused) {
      this.tickAcc += dt;
      let n = 0;
      while (this.tickAcc >= 50 && n < 5) { this.tick(); this.tickAcc -= 50; n++; }
      if (n === 5) this.tickAcc = 0;
    }
    const partial = paused ? 1 : clamp(this.tickAcc / 50, 0, 1);
    // streaming + integration + meshing
    this.world.updateStreaming(this.dim, p.x, p.z, this.settings.renderDistance);
    this.world.integrate(4);
    this.meshDirty(6);
    // menus with the in-world background show a still of the last frame, so the world is not redrawn behind them
    if (!(UI.mcScreen && typeof MC !== 'undefined' && MC.bgKind === 'world')) this.render(partial, now);
    if (this.settings.autosaveSeconds > 0 && now - this.lastAutosave > this.settings.autosaveSeconds * 1000 && !this.saving) { this.lastAutosave = now; this.saveWorld('autosave'); }
  }
  meshDirty(budget) {
    const t0 = performance.now(); const p = this.player;
    const pcx = Math.floor(p.x / 16), pcz = Math.floor(p.z / 16);
    const R = this.settings.renderDistance;
    const list = [];
    for (const c of this.dim.chunks.values()) if (c.dirty && Math.abs(c.cx - pcx) <= R && Math.abs(c.cz - pcz) <= R) list.push(c);
    if (!list.length) return;
    list.sort((a, b) => ((a.cx - pcx) ** 2 + (a.cz - pcz) ** 2) - ((b.cx - pcx) ** 2 + (b.cz - pcz) ** 2));
    const psy = (Math.floor(p.y) - WORLD_MIN_Y) >> 4;
    let n = 0;
    for (const c of list) {
      if (!this.dim.neighborsReady(c)) continue;
      // nearest sections first
      const order = []; for (let sy = 0; sy < SECTIONS; sy++) if (c.dirty & (1 << sy)) order.push(sy);
      order.sort((a, b) => Math.abs(a - psy) - Math.abs(b - psy));
      for (const sy of order) {
        c.dirty &= ~(1 << sy);
        const res = Mesher.build(this.dim, c, sy);
        this.renderer.uploadSection(c, sy, res);
        n++;
        if (performance.now() - t0 > budget && n > 0 && !(Math.abs(c.cx - pcx) <= 1 && Math.abs(c.cz - pcz) <= 1)) { this.meshStats.n += n; this.meshStats.ms += performance.now() - t0; return; }
      }
    }
    this.meshStats.n += n; this.meshStats.ms += performance.now() - t0;
  }
  tick() {
    const p = this.player; const w = this.world;
    this.updateInput();
    if (p.needsGround && this.dim.isLoaded(Math.floor(p.x), Math.floor(p.z))) this.placeOnGround(p);
    w.tick(this.dim);
    this.tickOtherDims();
    p.tick();
    if (!p.dead) { this.tickMining(); this.tickUse(); this.tickPortal(); this.pickupItems(); this.checkPlates(); }
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.hand.swingT > 0) this.hand.swingT--;
    // sleeping
    if (this.sleeping) {
      this.sleeping.t++;
      const v = this.dim.getBlock(...this.sleeping.pos);
      if (!BLOCKS[v & ID_MASK].bed || p.dead) this.sleeping = null;
      else if (this.sleeping.t >= 100) { w.dayTime = 0; w.weather.rain = false; w.weather.thunder = false; w.weather.clearTime = 0; w.rainLevel = 0; w.thunderLevel = 0; this.sleeping = null; this.chat('Good morning!', '#ccc'); }
    }
    for (const e of this.entities) if (!e.removed && (e.dim === p.dim || this.dimActive(e.dim))) this.tickEntity(e);
    this.entities = this.entities.filter(e => !e.removed);
    this.mobs.tick();
    this.particles.tick();
    if (ENTITY_IMG.book && ENTITY_IMG.book.imported) VBook.tick(this);
    if (UI.screen === 'furnace' || UI.screen === 'enchanting') UI.tickUI();
    // ambient mob sounds
    // (mob voices are timed per mob: see Mob.tick in 57_sfxhooks.js)
    // hand item change animation
    const held = p.heldStack(); const key = held ? held.id : null;
    if (key !== this.hand.lastItem) { this.hand.equip = 0; this.hand.lastItem = key; }
    this.hand.equip = Math.min(1, this.hand.equip + 0.25);
  }
  // simulation hooks: singleplayer simulates the player's dimension only; multiplayer hosts extend these
  tickOtherDims() { }
  dimActive(d) { return false; }
  tickEntity(e) { e.tick(); if (!e.isPlayer && !(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z))) { if (e.passenger) e.passenger.vehicle = null; e.removed = true; } }
  simCenters(dim) { const p = this.player; return p && p.dim === dim.id ? [p] : []; }
  extraPlayers(dimId) { return []; }
  listener() { return this.localPlayer || this.player; }
  pickupItems() {
    const p = this.player; if (p.spectator) return;
    const bb = p.aabb(); bb[0] -= 1; bb[2] -= 1; bb[3] += 1; bb[5] += 1; bb[1] -= 0.5; bb[4] += 0.5;
    for (const e of this.entities) {
      if (e.type !== 'item' || e.removed || e.pickupDelay > 0 || e.dim !== p.dim) continue;
      if (e.x < bb[0] || e.x > bb[3] || e.y < bb[1] || e.y > bb[4] || e.z < bb[2] || e.z > bb[5]) continue;
      const before = e.stack.count; const left = p.give(e.stack);
      if (left < before) { this.sound.play('entity.item.pickup', [e.x, e.y, e.z], 0.2, ((Math.random() - Math.random()) * 0.7 + 1) * 2, 'player'); this.pickupAnim = { e, t: 0 }; }
      if (left === 0) e.removed = true; else e.stack.count = left;
    }
  }
  checkPlates() {
    // pressure plates under entities
    const check = (e) => {
      const x = Math.floor(e.x), y = Math.floor(e.y + 0.01), z = Math.floor(e.z);
      const v = this.dim.getBlock(x, y, z);
      const d = BLOCKS[v & ID_MASK];
      if (d.redstone === 'plate' && (d.plateAll || e.type !== 'item') && !((v >>> META_SHIFT) & 1)) { this.dim.setBlock(x, y, z, mkb(d.id, 1)); this.dim.scheduleTick(x, y, z, 20, 'plate'); this.sound.at(blockSetSound(d, 'pressure_plate', 'click_on'), x, y, z); }
    };
    if (!this.player.spectator) check(this.player);
    for (const e of this.entities) if ((e.isMob && !e.dead || e.type === 'item' && !e.removed) && e.dim === this.player.dim) check(e);
  }
  // ---------- rendering ----------
  frameParams(partial) {
    const p = this.player; const w = this.world; const s = this.settings;
    if (p.sanitize && !(Number.isFinite(p.x + p.y + p.z + p.px + p.py + p.pz + p.yaw + p.pitch))) { p.sanitize(); p.px = p.x; p.py = p.y; p.pz = p.z; }
    if (!Number.isFinite(w.dayTime)) w.dayTime = 6000;
    let x = lerp(p.px, p.x, partial), y = lerp(p.py, p.y, partial) + p.eyeHeight(), z = lerp(p.pz, p.z, partial);
    let yaw = p.yaw, pitch = p.pitch, roll = 0;
    if (this.sleeping) { y = this.sleeping.pos[1] + 0.7; }
    if (s.viewBobbing && !this.thirdPerson && !p.flying) {
      const wd = lerp(p.prevWalkDist, p.walkDist, partial); const b = lerp(p.prevBob, p.bob, partial);
      y += -Math.abs(Math.cos(wd * Math.PI)) * b * 0.5 + b * 0.25; roll = Math.sin(wd * Math.PI) * b * 0.05;
      x += Math.sin(wd * Math.PI) * b * 0.25 * Math.cos(yaw); z += -Math.sin(wd * Math.PI) * b * 0.25 * Math.sin(yaw);
    }
    if (this.hurtFlash > 0) roll += Math.sin(this.hurtFlash / 10 * Math.PI) * 0.12 * (s.damageTilt ?? 1);
    if (this.thirdPerson) {
      const [dx, dy, dz] = this.lookDir(); let dist = 4;
      const sgn = this.thirdPerson === 1 ? -1 : 1;
      for (let t = 0.1; t <= 4; t += 0.1) { const v = this.dim.getBlock(Math.floor(x + dx * t * sgn), Math.floor(y + dy * t * sgn), Math.floor(z + dz * t * sgn)); if (B_OPAQUE[v & ID_MASK]) { dist = Math.max(0.2, t - 0.3); break; } }
      x += dx * dist * sgn; y += dy * dist * sgn; z += dz * dist * sgn;
      if (this.thirdPerson === 2) { yaw += Math.PI; pitch = -pitch; }
    }
    const dimId = this.dim.id;
    const skyDarken = dimId === 0 ? w.skyDarken() : 15;
    const ca = w.celestialAngle();
    const bright = clamp(Math.cos(ca * Math.PI * 2) * 2 + 0.5, 0, 1);
    let sky = [0.47 * bright, 0.65 * bright, 1.0 * bright];
    let fog = [0.75 * bright + 0.02, 0.85 * bright + 0.02, 1.0 * bright + 0.04];
    const rain = w.rainLevel, thunder = w.thunderLevel;
    if (dimId === 0 && rain > 0) { const g = (v) => v * (1 - rain * 0.75) + (v * 0.3 + 0.59 * v * 0.0) * rain * 0.6; sky = sky.map(g); fog = fog.map(g); }
    if (thunder > 0) { sky = sky.map(v => v * (1 - thunder * 0.5)); fog = fog.map(v => v * (1 - thunder * 0.5)); }
    let sunrise = null;
    const sa = Math.cos(ca * Math.PI * 2);
    if (sa > -0.4 && sa < 0.4 && dimId === 0) { const f = (sa / 0.4) * 0.5 + 0.5; let a = 1 - (1 - Math.sin(f * Math.PI)) * 0.99; a *= a; sunrise = [f * 0.3 + 0.7, f * f * 0.7 + 0.2, 0.2, a * (1 - rain)]; fog = fog.map((v, i) => lerp(v, sunrise[i], a * 0.35 * (1 - rain))); }
    if (dimId === 1) { fog = [0.2, 0.03, 0.03]; sky = fog; }
    let fogStart = s.renderDistance * 16 * 0.75, fogEnd = s.renderDistance * 16 - 2;
    const underwater = p.eyeInWater && !this.thirdPerson, inLava = p.eyeInLava && !this.thirdPerson;
    if (underwater) { const c = this.dim.chunkColors ? 0 : 0; fog = [0.05, 0.15 * Math.max(0.3, bright), 0.45 * Math.max(0.3, bright)]; fogStart = 0; fogEnd = 48; }
    if (inLava) { fog = [0.6, 0.1, 0.0]; fogStart = 0; fogEnd = 1.5; }
    if (dimId === 1 && !inLava) { fogEnd = Math.min(fogEnd, 160); fogStart = Math.min(fogStart, fogEnd * 0.3); }
    if (p.effects.blindness) { fog = [0, 0, 0]; fogStart = 0; fogEnd = 5; }
    const nv = p.effects.night_vision ? 1 : 0;
    const fe = s.fovEffectScale ?? 1; let fov = s.fov * (1 + ((p.sprinting ? 0.15 : 0) + (p.flying && p.sprinting ? 0.1 : 0)) * fe);
    if (this.drawing) fov *= 1 - Math.min(1, this.drawing.t / 20) * 0.15 * fe;
    if (underwater) fov *= 0.86;
    if (!Number.isFinite(fov)) fov = 70;
    this.curFov = lerp(Number.isFinite(this.curFov) ? this.curFov : fov, fov, 0.3);
    return {
      cam: { x, y, z, yaw, pitch }, roll, fov: this.curFov, dim: dimId, renderDist: s.renderDistance, skyDarken: nv ? 0 : (dimId === 1 ? 15 : skyDarken), skyColor: sky, fogColor: fog, fogStart, fogEnd,
      gamma: s.gamma, ambient: dimId === 1 ? 0.1 + nv * 0.6 : nv * 0.7, celestial: ca, starBrightness: dimId === 0 ? clamp(1 - (Math.cos(ca * Math.PI * 2) * 2 + 0.25), 0, 1) * 0.5 * (1 - rain) : 0,
      moonPhase: w.moonPhase(), rain, sunrise, sunAngleSin: Math.sin(ca * Math.PI * 2), underwater, cloudOffset: (w.tickCount + partial) * 0.03, clouds: s.clouds ? 1 : 0, cloudBrightness: clamp(bright * 0.9 + 0.1, 0.1, 1) * (1 - rain * 0.5),
      flash: w.lightningFlash > 0 && !s.hideLightningFlash ? 0.3 : 0,
    };
  }
  render(partial, now) {
    const r = this.renderer; const gl = r.gl; const p = this.player; this._renderedSize = this.canvas.width + 'x' + this.canvas.height; this._renderN = (this._renderN || 0) + 1;
    this.renderer.animateTextures(this.world.tickCount);
    const fr = this.frameParams(partial); this.lastFrameParams = fr;
    r.renderWorld(fr, this.dim);
    this.renderEntities(fr, partial);
    this.renderBlockOverlays(fr);
    this.renderCrack(fr);
    VBook.render(this, fr, partial);
    this.particles.render(r, fr, partial);
    r.renderTranslucent(fr);
    r.drawClouds(fr);
    this.renderWeather(fr, partial);
    if (!this.thirdPerson && !this.hideHud && !p.dead && !p.spectator) this.renderHand(fr, partial);
    if (this.pendingScreenshot) { this.pendingScreenshot = false; this.canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'screenshot-' + new Date().toISOString().replace(/[:.]/g, '-') + '.png'; a.click(); this.chat('Saved screenshot as ' + a.download); }); }
    HUD.draw(this, fr, partial);
  }
  renderMenuBackground(now) {
    const gl = this.renderer.gl; this.renderer.resize();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.18, 0.2, 0.28, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const c = this.hctx; c.clearRect(0, 0, this.hud.width, this.hud.height);
  }
  entityInterp(e, partial) { return [lerp(e.px, e.x, partial), lerp(e.py, e.y, partial), lerp(e.pz, e.z, partial)]; }
  renderEntities(fr, partial) {
    const r = this.renderer; const gl = r.gl; const cam = fr.cam; const p = this.player;
    r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0);
    const model = new Float32Array(16);
    const D = Math.min(fr.renderDist * 16, 64 * (this.settings.entityDistance || 1)) ** 2;
    for (const e of this.entities) {
      if (e.dim !== p.dim || e.removed) continue;
      const [x, y, z] = this.entityInterp(e, partial);
      if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > D) continue;
      if (r.planes && !aabbInFrustum(r.planes, x - cam.x - 2, y - cam.y - 1, z - cam.z - 2, x - cam.x + 2, y - cam.y + 3, z - cam.z + 2)) continue;
      const L = DynLight.light(this.dim, Math.floor(x), Math.floor(y + 0.3), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      if (e.type === 'item') {
        const smk = typeof stackMeshKey === 'function' ? stackMeshKey(e.stack) : undefined; const m = !smk && itemHasDisplaySelect(e.stack.id) ? r.itemMesh(e.stack.id, { display: 'ground' }, 'ground') : r.itemMesh(e.stack.id, null, smk); const t = (this.world.tickCount + partial + e.bobOffset * 20);
        if (m.vim) { this.renderVanillaDrop(m, e, t, x, y, z, fr, light); continue; }
        M4.identity(model); M4.t(model, 0, Math.sin(t / 10 + e.bobOffset) * 0.1 + 0.1 + (m.flat ? 0.15 : 0.125), 0); M4.ry(model, t / 20 + e.bobOffset);
        const sc = m.flat ? 0.5 : 0.25; M4.s(model, sc * m.scale, sc * m.scale, sc * m.scale);
        r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE);
        const n = Math.min(e.stack.count > 32 ? 4 : e.stack.count > 16 ? 3 : e.stack.count > 1 ? 2 : 1, 4);
        for (let i = 0; i < n; i++) { const off = [x - cam.x + (i ? (i * 0.07) : 0), y - cam.y + (i ? i * 0.05 : 0), z - cam.z + (i ? -(i * 0.05) : 0)]; r.drawCached(m, off, model, light); }
        gl.enable(gl.CULL_FACE);
      } else if (e.type === 'falling' || e.type === 'tnt') {
        const id = e.type === 'tnt' ? 'tnt' : BLOCKS[e.block & ID_MASK].item;
        if (!id || !ITEMS[id]) continue;
        const m = r.itemMesh(id);
        M4.identity(model); M4.t(model, 0, 0.5, 0);
        let sc = 1; if (e.type === 'tnt' && e.fuse < 10) sc = 1 + (1 - e.fuse / 10) * 0.2;
        M4.s(model, sc * m.scale * 0.98, sc * m.scale * 0.98, sc * m.scale * 0.98);
        r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0);
        const flash = e.type === 'tnt' && Math.floor(e.fuse / 5) % 2 === 0;
        r.drawCached(m, [x - cam.x, y - cam.y, z - cam.z], model, flash ? [1, 1] : light, flash ? [1.6, 1.6, 1.6, 1] : null);
      } else if (e.type === 'arrow') {
        if (VM.enabled) { r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); if (VEnt.arrow(r, e, x, y, z, cam, light)) continue; }
        const m = r.itemMesh('arrow');
        M4.identity(model); M4.ry(model, e.yaw - Math.PI / 2); M4.rz(model, e.pitch - Math.PI / 4); M4.s(model, 0.5 * m.scale, 0.5 * m.scale, 0.5 * m.scale);
        gl.disable(gl.CULL_FACE); r.drawCached(m, [x - cam.x, y - cam.y, z - cam.z], model, light); gl.enable(gl.CULL_FACE);
      } else if (e.type === 'xp') {
        if (VM.enabled) { r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); if (VEnt.xp(r, e, x, y, z, cam, partial, light)) continue; }
        const m = r.itemMesh('emerald');
        M4.identity(model); M4.ry(model, -cam.yaw); M4.s(model, 0.3 * m.scale, 0.3 * m.scale, 0.3 * m.scale);
        gl.disable(gl.CULL_FACE); r.drawCached(m, [x - cam.x, y - cam.y + 0.1, z - cam.z], model, [1, 1], [0.6 + 0.4 * Math.sin(e.age * 0.3), 1, 0.3, 1]); gl.enable(gl.CULL_FACE);
      } else if (e.type === 'thrown') {
        const m = r.itemMesh(e.itemId);
        const isc = 0.4 * (e.itemScale || 1); M4.identity(model); M4.ry(model, -cam.yaw); M4.s(model, isc * m.scale, isc * m.scale, isc * m.scale);
        r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0);
        gl.disable(gl.CULL_FACE); r.drawCached(m, [x - cam.x, y - cam.y + (e.itemLift || 0), z - cam.z], model, e.fullBright ? [1, 1] : light, e.tint || null); gl.enable(gl.CULL_FACE);
      } else if (e.isVehicle) {
        const key = e.type === 'boat' ? (e.chest ? 'chest_boat_' : 'boat_') + e.wood : 'minecart'; const mdl = MODELS[key] || MODELS['boat_' + e.wood];
        const pa = e.paddle || 0; const geom = buildModelGeometry(mdl, e.type === 'boat' ? { lpaddle: { rx: Math.sin(pa) * 0.4 }, rpaddle: { rx: Math.sin(pa) * 0.4 } } : {});
        const tex = r.entityTexture(key + (Assets.entityVersion || 0), entitySkin(key));
        const mm = M4.create(); let yw = e.yaw, py = e.pyaw; while (yw - py > Math.PI) py += Math.PI * 2; while (py - yw > Math.PI) py -= Math.PI * 2; yw = lerp(py, yw, partial);
        if (e.type === 'boat') M4.ry(mm, yw - Math.PI / 2); else { M4.ry(mm, yw); M4.rz(mm, e.pitch || 0); }
        if (e.hurtTime > 0) M4.rx(mm, Math.sin(e.hurtTime) * e.hurtTime * e.damage / 10 / 40 * 0.3);
        r.drawModel(geom, tex, mm, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
      } else if (e.isMob) {
        this.renderMob(e, x, y, z, fr, partial, light);
        if (e.carried) { // enderman carrying a block
          const id = BLOCKS[e.carried & ID_MASK].item; if (id && ITEMS[id]) { const m = r.itemMesh(id); const yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw; M4.identity(model); M4.ry(model, yaw); M4.t(model, 0, 1.55, -0.55); M4.s(model, 0.5 * m.scale, 0.5 * m.scale, 0.5 * m.scale); r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); r.drawCached(m, [x - cam.x, y - cam.y, z - cam.z], model, light); }
        }
      }
    }
    // player in third person
    if (this.thirdPerson && !p.dead && !p.spectator) {
      const [x, y, z] = this.entityInterp(p, partial);
      const L = DynLight.light(this.dim, Math.floor(x), Math.floor(y + 0.3), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      this.renderMob({ mobType: 'player', bodyYaw: p.yaw, pyaw: p.pyaw, headPitch: -p.pitch, pose: () => { const ls = p.walkDist * 2.5, la = Math.min(1, p.bob * 8); const sw = Math.cos(ls) * 1.4 * la; return { rarm: { rx: -sw * 0.5 - (this.hand.swingT > 0 ? Math.sin((6 - this.hand.swingT) / 6 * Math.PI) : 0) }, larm: { rx: sw * 0.5 }, rleg: { rx: sw * 0.5 }, lleg: { rx: -sw * 0.5 }, head: { rx: p.fallFlying && p.fallFlyTicks > 4 ? -Math.PI / 4 : -p.pitch }, body: {} }; }, hurtTime: p.hurtTime, sneaking: p.sneaking, heldId: p.heldStack() ? p.heldStack().id : null, elytra: !!(p.armor[1] && p.armor[1].id === 'elytra'), helmet: p.armor[0] ? p.armor[0].id : null, fallFlying: !!p.fallFlying, glide: p.fallFlying ? { ticks: p.fallFlyTicks || 0, pitch: p.pitch } : null, vel: [p.vx, p.vy, p.vz] }, x, y, z, fr, partial, light);
    }
  }
  renderMob(e, x, y, z, fr, partial, light) {
    const r = this.renderer; const cam = fr.cam;
    const model = e.mobType === 'player' ? playerModel() : MODELS[e.mobType]; const pose = e.pose(partial);
    const T = MOB_TYPES[e.mobType]; const tp = T && T.translucentParts;
    if (tp) for (const k of tp) pose[k] = Object.assign({}, pose[k], { hidden: true });
    const geom = buildModelGeometry(model, pose);
    const sk = T && T.skin ? T.skin(e) : null;
    const tex = sk ? r.entityTexture(sk.key + '|' + (Assets.entityVersion || 0), sk.canvas) : r.entityTexture(e.mobType + (Assets.entityVersion || 0), entitySkin(e.mobType));
    const m = M4.create();
    let yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw;
    M4.ry(m, yaw);
    if (T && T.xform) T.xform(e, m, partial);
    if (e.xform) e.xform(m, partial);
    if (e.dead && e.deathTime !== undefined) { const t = Math.min(1, (e.deathTime + partial) / 20 * 1.6); M4.rz(m, Math.sqrt(t) * Math.PI / 2); }
    if (e.mobType === 'creeper' && e.fuse > 0) { const f = 1 + Math.min(1, (e.fuse + partial) / 30) * 0.15 * (1 + Math.sin(e.fuse) * 0.1); M4.s(m, f, f, f); }
    if (e.sneaking) M4.t(m, 0, -0.15, 0);
    if (e.growAge < 0) M4.s(m, 0.5, 0.5, 0.5);
    if (T && T.renderScale) { const sc = T.renderScale(e); M4.s(m, sc, sc, sc); }
    if (e.shake) M4.t(m, Math.sin(e.age * 3.1) * 0.03, 0, 0);
    const flash = e.mobType === 'creeper' && e.fuse > 0 && Math.floor(e.fuse / 2) % 2 === 0;
    const sheared = e.mobType === 'sheep' && e.sheared;
    const woolTex = e.mobType === 'sheep' && ENTITY_IMG.sheep_wool && ENTITY_IMG.sheep_wool.imported && ENTITY_IMG.sheep && ENTITY_IMG.sheep.imported;
    if (woolTex) { // imported 1.21 textures: skin model + separate wool layer (SheepWoolLayer)
      const hurt = (e.hurtTime > 0 || e.dead) ? 1 : 0; const pos = [x - cam.x, y - cam.y, z - cam.z];
      r.drawModel(buildModelGeometry(MODELS.sheep_base, pose), tex, m, pos, light, fr, [1, 1, 1, 1], hurt);
      if (ENTITY_IMG.sheep_under && ENTITY_IMG.sheep_under.imported) r.drawModel(buildModelGeometry(MODELS.sheep_under, pose), r.entityTexture('sheep_under' + (Assets.entityVersion || 0), ENTITY_IMG.sheep_under), m, pos, light, fr, [1, 1, 1, 1], hurt);
      if (!sheared) r.drawModel(buildModelGeometry(MODELS.sheep_fur, pose), r.entityTexture('sheep_wool' + (Assets.entityVersion || 0), ENTITY_IMG.sheep_wool), m, pos, light, fr, [1, 1, 1, 1], hurt);
      return;
    }
    r.drawModel(geom, tex, m, [x - cam.x, y - cam.y, z - cam.z], light, fr, sheared ? [0.85, 0.75, 0.65, 1] : flash ? [2, 2, 2, 1] : [1, 1, 1, 1], (e.hurtTime > 0 || e.dead) ? 1 : 0);
    const heldId = e.heldId !== undefined ? e.heldId : (e.mobType === 'skeleton' ? 'bow' : null);
    if (heldId && VM.enabled && model.parts.rarm) this.renderHeldItem(model, pose, m, heldId, [x - cam.x, y - cam.y, z - cam.z], light, fr);
    if (tp) { // translucent outer layer (slime): second pass with blending, after the opaque inside
      const only = {}; for (const k in model.parts) only[k] = { hidden: !tp.includes(k) };
      const g2 = buildModelGeometry(model, only); const gl = r.gl; const hadBlend = gl.isEnabled(gl.BLEND);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      r.drawModel(g2, tex, m, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], (e.hurtTime > 0 || e.dead) ? 1 : 0);
      gl.depthMask(true); if (!hadBlend) gl.disable(gl.BLEND);
    }
  }
  renderBlockOverlays(fr) {
    const r = this.renderer; const gl = r.gl; const p = this.player; const cam = fr.cam;
    if (p.dead || this.hideHud) return;
    const hit = UI.screen ? null : this.raycast(this.reach(), p.heldStack() && p.heldStack().id === 'bucket');
    this.lookHit = hit;
    if (hit && !p.spectator) {
      const boxes = blockSelectionBoxes(hit.v, (a, b, c) => this.dim.getBlock(hit.x + a, hit.y + b, hit.z + c)) || FULL_BOX;
      const lines = [];
      for (const b of boxes) {
        const e = 0.002; const x0 = hit.x + b[0] - e - cam.x, y0 = hit.y + b[1] - e - cam.y, z0 = hit.z + b[2] - e - cam.z, x1 = hit.x + b[3] + e - cam.x, y1 = hit.y + b[4] + e - cam.y, z1 = hit.z + b[5] + e - cam.z;
        const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
        for (const [a, bb] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) lines.push(...c[a], ...c[bb]);
      }
      const vm = r.view; // view is rotation-only; positions are camera-relative
      if (this.settings.highContrastOutline) { // a white outline drawn over a thicker black one
        for (const k of [-0.004, 0.004]) r.drawLines(lines.map((v, i) => v + (i % 3 === 1 ? k : 0)), [0, 0, 0, 1], r.ident);
        r.drawLines(lines, [1, 1, 1, 1], r.ident);
      } else r.drawLines(lines, [0, 0, 0, 0.4], r.ident);
    }
  }
  // ModelBakery.DESTRUCTION_STAGES: destroy_stage_0..9 by (int)(progress * 10), drawn over the block model with the
  // crumbling blend (DST_COLOR, SRC_COLOR) and texture coordinates projected from the block's own geometry
  renderCrack(fr) {
    const r = this.renderer; const gl = r.gl; const cam = fr.cam;
    if (this.mining && this.mining.progress > 0) {
      const m = this.mining; const stage = Math.min(9, Math.floor(m.progress * 10));
      const layer = TEX.index['destroy_stage_' + stage]; if (layer === undefined) return;
      const buf = this._crackBuf || (this._crackBuf = new MeshBuf(64, 256)); buf.reset();
      const boxes = blockSelectionBoxes(m.v, (a, b, c) => this.dim.getBlock(m.x + a, m.y + b, m.z + c)) || FULL_BOX;
      for (const b of boxes) {
        const e = 0.002;
        Mesher.box(buf, 0, 0, 0, [(b[0] - e) * 16, (b[1] - e) * 16, (b[2] - e) * 16], [(b[3] + e) * 16, (b[4] + e) * 16, (b[5] + e) * 16], allFaces(layer).map(f => { delete f.uv; return f; }), 0xFF);
      }
      r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -10);
      r.drawDynamic(buf, [m.x - cam.x, m.y - cam.y, m.z - cam.z], r.ident, { light: [1, 1] });
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }
  }
  renderWeather(fr, partial) {
    const w = this.world; if (fr.dim !== 0 || w.rainLevel <= 0.01) return;
    const r = this.renderer; const gl = r.gl; const cam = fr.cam;
    const data = []; const R = clamp(this.settings.weatherRadius || 10, 3, 10); const t = (w.tickCount + partial);
    const px = Math.floor(cam.x), pz = Math.floor(cam.z);
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const x = px + dx, z = pz + dz;
      const h = this.dim.rainHeight(x, z); if (h < -999) continue;
      const y0 = Math.max(h, cam.y - 10), y1 = cam.y + 12; if (y0 >= y1) continue;
      const bio = this.dim.biomeAt(x, z); if (!bio.rain) continue;
      const snow = bio.snow || (bio.temp < 0.15);
      const hsh = hash32(x, z, 7, 1) / 4294967296; if (dx * dx + dz * dz > R * R) continue;
      const ox0 = (hsh - 0.5) * 0.8, oz0 = (((hsh * 7) % 1) - 0.5) * 0.8; if (Math.hypot(x + 0.5 + ox0 - cam.x, z + 0.5 + oz0 - cam.z) < 1.2) continue;
      const off = ((t * (snow ? 0.05 : 0.6) + hsh * 10) % 1);
      const a = w.rainLevel * (snow ? 0.8 : 0.45) * (1 - Math.hypot(dx, dz) / R);
      const col = snow ? [1, 1, 1, a] : [0.6, 0.7, 0.9, a];
      const cx = x + 0.5 - cam.x, cz = z + 0.5 - cam.z;
      // two crossed vertical streak quads, segmented by texture-free dashes
      for (let yy = Math.floor(y0); yy < y1; yy++) {
        const sy = yy - cam.y + (snow ? -off : -off * 2);
        if ((hash32(x, yy, z, 3) & 3) !== 0) continue;
        const len = snow ? 0.08 : 0.7, wd = snow ? 0.08 : 0.02;
        const ox = (hsh - 0.5) * 0.8, oz = (((hsh * 7) % 1) - 0.5) * 0.8;
        const q = (ax, az, bx, bz) => { data.push(cx + ox + ax, sy, cz + oz + az, ...col, cx + ox + bx, sy, cz + oz + bz, ...col, cx + ox + bx, sy + len, cz + oz + bz, ...col, cx + ox + ax, sy, cz + oz + az, ...col, cx + ox + bx, sy + len, cz + oz + bz, ...col, cx + ox + ax, sy + len, cz + oz + az, ...col); };
        q(-wd, 0, wd, 0); q(0, -wd, 0, wd);
      }
    }
    if (!data.length) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    r.drawColorTris(new Float32Array(data), data.length / 7, r.ident);
    gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
  }
  // ItemInHandLayer (right arm): arm ModelPart transform, Rx(-90) Ry(180) T(-1/16, 2/16, -10/16), then thirdperson_righthand
  renderHeldItem(model, pose, mobM, id, pos, light, fr) {
    const r = this.renderer, gl = r.gl; const mesh = r.itemMesh(id); if (!mesh.vim) return;
    const P = model.parts.rarm, ps = pose.rarm || {}; const M = new Float32Array(mobM);
    M4.t(M, 0, 1.501, 0); M4.s(M, -1, -1, 1); // entity space -> ModelPart space (blocks)
    M4.t(M, (P.p[0] + (ps.dx || 0)) / 16, (P.p[1] + (ps.dy || 0)) / 16, (P.p[2] + (ps.dz || 0)) / 16);
    const rx = (P.r ? P.r[0] : 0) + (ps.rx || 0), ry = (P.r ? P.r[1] : 0) + (ps.ry || 0), rz = (P.r ? P.r[2] : 0) + (ps.rz || 0);
    if (rz) M4.rz(M, rz); if (ry) M4.ry(M, ry); if (rx) M4.rx(M, rx);
    M4.rx(M, -Math.PI / 2); M4.ry(M, Math.PI); M4.t(M, -1 / 16, 0.125, -0.625);
    applyDisplay(M, mesh.vim.display.thirdperson_righthand, false); M4.s(M, mesh.scale, mesh.scale, mesh.scale);
    r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE);
    r.drawCached(mesh, pos, M, light); gl.enable(gl.CULL_FACE);
  }
  // ItemEntityRenderer: bob, lift by the ground-transformed model's bounding box, spin, then the model's "ground" display transform
  renderVanillaDrop(m, e, t, x, y, z, fr, light) {
    const r = this.renderer, gl = r.gl, cam = fr.cam; const model = M4.create();
    const bob = Math.sin(t / 10 + e.bobOffset) * 0.1 + 0.1; const spin = t / 20 + e.bobOffset;
    const c = e.stack.count; const n = c > 48 ? 5 : c > 32 ? 4 : c > 16 ? 3 : c > 1 ? 2 : 1;
    const g = m.vim.display.ground || {}; const sc = g.scale || [1, 1, 1];
    r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.disable(gl.CULL_FACE);
    let seed = Math.floor((e.bobOffset || 0.5) * 1e6) >>> 0; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };
    for (let i = 0; i < n; i++) {
      M4.identity(model); M4.t(model, 0, bob + m.groundLift, 0); M4.ry(model, spin);
      if (!m.flat) { if (i > 0) M4.t(model, (rnd() * 2 - 1) * 0.15 * 0.5, (rnd() * 2 - 1) * 0.15 * 0.5, (rnd() * 2 - 1) * 0.15 * 0.5); }
      else M4.t(model, 0, 0, (-0.09375 * (n - 1) * 0.5 + 0.09375 * i) * sc[2]);
      applyDisplay(model, g, false); M4.s(model, m.scale, m.scale, m.scale);
      r.drawCached(m, [x - cam.x, y - cam.y, z - cam.z], model, light);
    }
    gl.enable(gl.CULL_FACE);
  }
  // ItemInHandRenderer (main hand, right arm): swing offset, arm transform (equip), attack rotation, then the
  // model's firstperson_righthand display transform. Eating/drinking and bow drawing follow the vanilla poses.
  vanillaHandMatrix(m, mesh, sw, eqProg, partial) {
    const PI = Math.PI, D = PI / 180; const sq = Math.sqrt(sw);
    if (this.eating && this.eating.total) {
      const e = this.eating; const f = (e.total - e.t) - partial + 1; const f1 = f / e.total;
      if (f1 < 0.8) M4.t(m, 0, Math.abs(Math.cos(f / 4 * PI) * 0.1), 0);
      const f3 = 1 - Math.pow(f1, 27);
      M4.t(m, f3 * 0.6, f3 * -0.5, 0); M4.ry(m, f3 * 90 * D); M4.rx(m, f3 * 10 * D); M4.rz(m, f3 * 30 * D);
      M4.t(m, 0.56, -0.52 + eqProg * -0.6, -0.72);
    } else if (this.drawing) {
      M4.t(m, 0.56, -0.52 + eqProg * -0.6, -0.72);
      const f13 = this.drawing.t + partial;
      M4.t(m, -0.2785682, 0.18344387, 0.15731531); M4.rx(m, -13.935 * D); M4.ry(m, 35.3 * D); M4.rz(m, -9.785 * D);
      let f17 = f13 / 20; f17 = (f17 * f17 + f17 * 2) / 3; if (f17 > 1) f17 = 1;
      if (f17 > 0.1) { const f24 = Math.sin((f13 - 0.1) * 1.3) * (f17 - 0.1); M4.t(m, 0, f24 * 0.004, 0); }
      M4.t(m, 0, 0, f17 * 0.04); M4.s(m, 1, 1, 1 + f17 * 0.2); M4.ry(m, -45 * D);
    } else {
      M4.t(m, -0.4 * Math.sin(sq * PI), 0.2 * Math.sin(sq * PI * 2), -0.2 * Math.sin(sw * PI));
      M4.t(m, 0.56, -0.52 + eqProg * -0.6, -0.72);
      const f = Math.sin(sw * sw * PI); M4.ry(m, (45 + f * -20) * D);
      const f1 = Math.sin(sq * PI); M4.rz(m, f1 * -20 * D); M4.rx(m, f1 * -80 * D); M4.ry(m, -45 * D);
    }
    applyDisplay(m, mesh.vim.display.firstperson_righthand, false); M4.s(m, mesh.scale, mesh.scale, mesh.scale);
  }
  renderHand(fr, partial) {
    const r = this.renderer; const gl = r.gl; const p = this.player;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const saveProj = r.proj.slice(), saveView = r.view.slice();
    M4.perspective(r.proj, 70 * Math.PI / 180, r.canvas.width / r.canvas.height, 0.05, 10); M4.identity(r.view);
    const L = DynLight.light(this.dim, Math.floor(p.x), Math.floor(p.y + p.eyeHeight()), Math.floor(p.z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
    const st = p.heldStack();
    const sw = this.hand.swingT > 0 ? (6 - this.hand.swingT + partial) / 6 : 0;
    const swing = Math.sin(Math.min(1, sw) * Math.PI);
    const eq = this.hand.equip;
    const wd = lerp(p.prevWalkDist, p.walkDist, partial), b = lerp(p.prevBob, p.bob, partial);
    const m = M4.create();
    let bx = 0.56 + Math.sin(wd * Math.PI) * b * 0.5, by = -0.52 - (1 - eq) * 0.6 - Math.abs(Math.cos(wd * Math.PI)) * b, bz = -0.72;
    if (this.eating) { const t = this.eating.t + partial; bx = 0.25; by = -0.35 + Math.abs(Math.cos(t / 4 * Math.PI)) * 0.1 * (t > 6 ? 1 : 0); bz = -0.5; }
    M4.t(m, bx - swing * 0.3, by + Math.sin(sw * Math.PI * 2) * 0.2 - swing * 0.1, bz - swing * 0.1);
    let vmesh = null;
    if (st && VM.enabled) {
      if (this.drawing && st.id === 'bow') { const u = (this.drawing.t + partial) * 0.05; vmesh = r.itemMesh(st.id, { using: true, useTicks: this.drawing.t + partial }, 'pull' + (u >= 0.9 ? 2 : u >= 0.65 ? 1 : 0)); }
      else vmesh = r.itemMesh(st.id, null, typeof stackMeshKey === 'function' ? stackMeshKey(st) : undefined);
      if (!vmesh.vim) vmesh = null;
    }
    if (vmesh) {
      const m2 = M4.create(); M4.t(m2, Math.sin(wd * Math.PI) * b * 0.5, -Math.abs(Math.cos(wd * Math.PI) * b), 0);
      this.vanillaHandMatrix(m2, vmesh, Math.min(1, sw), 1 - eq, partial);
      r.setChunkUniforms(this.lastFrameParams); r.gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.uniform2f(r.chunkProg.u.u_fog, 1000, 2000);
      gl.disable(gl.CULL_FACE); r.drawCached(vmesh, [0, 0, 0], m2, light); gl.enable(gl.CULL_FACE);
    } else if (st) {
      const mesh = r.itemMesh(st.id);
      if (mesh.flat) { M4.ry(m, -Math.PI / 2 + 0.3); M4.rz(m, swing * -0.6 + 0.4); if (this.drawing) { M4.ry(m, 0.6); M4.rz(m, -0.4); } M4.s(m, 0.5 * mesh.scale, 0.5 * mesh.scale, 0.5 * mesh.scale); }
      else { M4.ry(m, Math.PI / 4); M4.rx(m, -swing * 0.8); M4.s(m, 0.32 * mesh.scale, 0.32 * mesh.scale, 0.32 * mesh.scale); }
      r.setChunkUniforms(this.lastFrameParams); r.gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.uniform2f(r.chunkProg.u.u_fog, 1000, 2000);
      gl.disable(gl.CULL_FACE); r.drawCached(mesh, [0, 0, 0], m, light); gl.enable(gl.CULL_FACE);
    } else {
      // bare arm using player skin
      // ItemInHandRenderer.renderPlayerArm (right arm), applied to the arm ModelPart in its normal pose
      const PM = playerModel(); const geom = buildModelGeometry({ tex: PM.tex, parts: { rarm: PM.parts.rarm } }, {});
      const tex = r.entityTexture('player' + (Assets.entityVersion || 0), entitySkin('player'));
      const s1 = Math.min(1, sw), f1 = Math.sqrt(s1), D = Math.PI / 180;
      M4.identity(m); M4.t(m, Math.sin(wd * Math.PI) * b * 0.5, -Math.abs(Math.cos(wd * Math.PI) * b), 0);
      M4.t(m, -0.3 * Math.sin(f1 * Math.PI) + 0.64, 0.4 * Math.sin(f1 * Math.PI * 2) - 0.6 - (1 - eq) * 0.6, -0.4 * Math.sin(s1 * Math.PI) - 0.72);
      M4.ry(m, 45 * D); M4.ry(m, Math.sin(f1 * Math.PI) * 70 * D); M4.rz(m, Math.sin(s1 * s1 * Math.PI) * -20 * D);
      M4.t(m, -1, 3.6, 3.5); M4.rz(m, 120 * D); M4.rx(m, 200 * D); M4.ry(m, -135 * D); M4.t(m, 5.6, 0, 0);
      M4.s(m, -1, -1, 1); M4.t(m, 0, -1.501, 0); // undo buildModelGeometry's entity-space conversion (back to ModelPart space)
      const frr = Object.assign({}, this.lastFrameParams, { fogStart: 1000, fogEnd: 2000 });
      r.drawModel(geom, tex, m, [0, 0, 0], light, frr, [1, 1, 1, 1], 0);
    }
    this.renderOffhand(fr, partial, light, wd, b);
    r.proj.set(saveProj); r.view.set(saveView);
  }
  // The off-hand item, held in the left hand (ItemInHandRenderer: applyItemArmTransform with the arm side -1 and the
  // model's firstperson_lefthand display, which falls back to the right-hand one and is mirrored). Like vanilla it is
  // not drawn while the main hand is drawing a bow or eating, which take both hands in first person.
  renderOffhand(fr, partial, light, wd, b) {
    const r = this.renderer, gl = r.gl, st = this.player.offhand;
    if (!st || this.drawing || this.eating) return;
    let mesh = r.itemMesh(st.id); if (!mesh) return;
    const m = M4.create(); M4.t(m, Math.sin(wd * Math.PI) * b * 0.5, -Math.abs(Math.cos(wd * Math.PI) * b), 0);
    M4.t(m, -0.56, -0.52, -0.72);
    if (VM.enabled && mesh.vim) {
      const d = mesh.vim.display || {}; applyDisplay(m, d.firstperson_lefthand || d.firstperson_righthand, true);
      M4.s(m, mesh.scale, mesh.scale, mesh.scale);
    } else if (mesh.flat) { M4.ry(m, Math.PI / 2 - 0.3); M4.rz(m, -0.4); M4.s(m, 0.5 * mesh.scale, 0.5 * mesh.scale, 0.5 * mesh.scale); }
    else { M4.ry(m, -Math.PI / 4); M4.s(m, 0.32 * mesh.scale, 0.32 * mesh.scale, 0.32 * mesh.scale); }
    r.setChunkUniforms(this.lastFrameParams); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); gl.uniform2f(r.chunkProg.u.u_fog, 1000, 2000);
    gl.disable(gl.CULL_FACE); r.drawCached(mesh, [0, 0, 0], m, light); gl.enable(gl.CULL_FACE);
  }
}
