// ===== World: dimensions, chunk streaming, time, weather, game rules, ticking =====
const GAMERULES = {
  advance_time: { def: true, old: 'doDaylightCycle' }, advance_weather: { def: true, old: 'doWeatherCycle' },
  keep_inventory: { def: false, old: 'keepInventory' }, spawn_mobs: { def: true, old: 'doMobSpawning' }, spawn_monsters: { def: true },
  mob_griefing: { def: true, old: 'mobGriefing' }, natural_health_regeneration: { def: true, old: 'naturalRegeneration' },
  fall_damage: { def: true, old: 'fallDamage' }, drowning_damage: { def: true, old: 'drowningDamage' }, fire_damage: { def: true, old: 'fireDamage' },
  show_death_messages: { def: true, old: 'showDeathMessages' }, send_command_feedback: { def: true, old: 'sendCommandFeedback' },
  immediate_respawn: { def: false, old: 'doImmediateRespawn' }, block_drops: { def: true, old: 'doTileDrops' }, entity_drops: { def: true, old: 'doEntityDrops' },
  mob_drops: { def: true, old: 'doMobLoot' }, random_tick_speed: { def: 3, old: 'randomTickSpeed', int: [0, 4096] }, respawn_radius: { def: 10, old: 'spawnRadius', int: [0, 32] },
  tnt_explodes: { def: true, old: 'tntExplodes' }, water_source_conversion: { def: true, old: 'waterSourceConversion' }, lava_source_conversion: { def: false, old: 'lavaSourceConversion' },
  max_block_modifications: { def: 32768, old: 'commandModificationBlockLimit', int: [1, 2147483647] }, players_sleeping_percentage: { def: 100, old: 'playersSleepingPercentage', int: [0, 100] },
  fire_spread_radius_around_player: { def: 128, old: 'doFireTick', int: [-1, 2147483647] },
  show_advancement_messages: null,
};
delete GAMERULES.show_advancement_messages;

class World {
  constructor(game, meta) {
    this.game = game; this.meta = meta;
    if (!/^-?\d+$/.test(String(meta.seed))) meta.seed = seedFromString(String(meta.seed)) || '0';
    this.seed = meta.seed; this.id = meta.id;
    // generator version: worlds created before version 2 keep their original terrain (no silent regeneration)
    this.genVersion = meta.genVersion || 1;
    this.genKey = meta.seed + (meta.worldType === 'flat' ? '|flat' : '') + (meta.structures === false ? '|nostruct' : '') + (this.genVersion >= 2 ? '|g2' : '');
    this.tickCount = meta.gameTime || 0;
    this.dayTime = meta.dayTime !== undefined ? meta.dayTime : 0;
    this.weather = meta.weather || { rain: false, thunder: false, rainTime: 12000 + Math.floor(Math.random() * 168000), thunderTime: 12000 + Math.floor(Math.random() * 168000), clearTime: 0 };
    this.rainLevel = this.weather.rain ? 1 : 0; this.thunderLevel = this.weather.thunder ? 1 : 0;
    this.rules = {}; for (const k in GAMERULES) this.rules[k] = (meta.rules && meta.rules[k] !== undefined) ? meta.rules[k] : GAMERULES[k].def;
    this.difficulty = meta.difficulty !== undefined ? meta.difficulty : 2;
    this.spawn = meta.spawn || null;
    this.portals = meta.portals || [];
    this.dims = [new Dimension(this, 0), new Dimension(this, 1)];
    this.reqId = 0; this.pending = new Map();
    this.integrateQueue = [];
    this.initWorkers();
    this.genStats = { count: 0, ms: 0 };
    this.lightningFlash = 0;
  }
  initWorkers() {
    this.workers = [];
    const src = document.getElementById('shared-src').textContent;
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    try {
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      this.workerURL = url;
      for (let i = 0; i < n; i++) this.workers.push(this.makeWorker());
      this.workerMode = 'workers';
    } catch (e) {
      console.warn('Web Workers unavailable, generating on main thread', e);
      this.workerMode = 'main-thread';
    }
  }
  makeWorker() {
    const w = new Worker(this.workerURL);
    w.busy = 0; w.last = performance.now();
    w.onmessage = (e) => { w.busy--; w.last = performance.now(); if (e.data && e.data.error) this.onWorkerError(e.data); else this.onWorkerResult(e.data); };
    w.onerror = (e) => { console.error('worker error', e && e.message); w.dead = true; };
    return w;
  }
  terminate() { for (const w of this.workers) w.terminate(); this.workers = []; }
  // ---- robustness: a chunk request must always finish. A generation worker can crash or hang, and the browser's
  // database can stop answering (Safari closes it in the background); before this, a few stuck requests stopped all
  // chunk loading, so as the player moved the world unloaded around them and only sky and white fog were left.
  watchdog() {
    const now = performance.now(); if (now - (this._wdT || 0) < 1000) return; this._wdT = now;
    // a worker that died, or holds a request for more than 20 s, is replaced and its requests are sent again
    const stale = this.workers.filter(w => w.dead || (w.busy > 0 && now - w.last > 20000));
    for (const w of stale) {
      console.warn('restarting a stalled chunk worker');
      try { w.terminate(); } catch (e) { }
      const i = this.workers.indexOf(w); let nw = null; try { nw = this.makeWorker(); } catch (e) { }
      if (nw) this.workers[i] = nw; else this.workers.splice(i, 1);
      for (const [id, p] of this.pending) if (p.worker === w && p.resend) { p.worker = null; p.resend(); }
    }
    // requests waiting on the database for more than 10 s are retried (the database connection is reopened)
    for (const [id, p] of this.pending) if (p.stage === 'load' && now - p.t > 10000) { p.t = now; this.game.storage.recover && this.game.storage.recover(); this.loadThenDispatch(id, p); }
  }
  onWorkerError(m) {
    const p = this.pending.get(m.id); if (!p) return;
    console.warn('chunk worker failed on', p.cx, p.cz, m.error);
    // generate this one on the main thread instead; if that fails too the chunk is left out rather than retried forever
    try {
      let r;
      if (m.type === 'gen') r = genChunkMessage(this.genKey, p.dim, p.cx, p.cz);
      else { const secs = p.saved.sections.map(s => s ? new Uint16Array(s) : null); r = { sections: secs, light: computeChunkLight(secs, p.dim === 0), biomes: biomesOnly(this.genKey, p.dim, p.cx, p.cz) }; }
      this.onWorkerResult(Object.assign({ type: m.type, id: m.id, dim: p.dim, cx: p.cx, cz: p.cz, ms: 0 }, r));
    } catch (e) { console.error('chunk', p.cx, p.cz, 'could not be generated', e); this.pending.delete(m.id); }
  }
  dispatch(msg, transfer) {
    if (!this.workers.length) {
      // main-thread fallback (time sliced by the request limiter)
      setTimeout(() => {
        let r;
        try {
          if (msg.type === 'gen') r = genChunkMessage(msg.seed, msg.dim, msg.cx, msg.cz);
          else r = { sections: msg.sections, light: computeChunkLight(msg.sections, msg.dim === 0), biomes: biomesOnly(msg.seed, msg.dim, msg.cx, msg.cz) };
        } catch (e) { console.error('chunk', msg.cx, msg.cz, 'could not be generated', e); this.pending.delete(msg.id); return; }
        this.onWorkerResult(Object.assign({ type: msg.type, id: msg.id, dim: msg.dim, cx: msg.cx, cz: msg.cz, ms: 0 }, r));
      }, 0);
      return;
    }
    let best = null; for (const w of this.workers) if (!w.dead && (!best || w.busy < best.busy)) best = w;
    if (!best) { const ws = this.workers; this.workers = []; this.dispatch(msg, transfer); this.workers = ws; return; }
    if (best.busy === 0) best.last = performance.now();
    best.busy++; const p = this.pending.get(msg.id); if (p) { p.worker = best; p.stage = 'worker'; }
    best.postMessage(msg, transfer || []);
  }
  outstanding() { return this.pending.size; }
  requestChunk(dim, cx, cz) {
    const key = chunkKey(cx, cz);
    if (dim.requested.has(key)) return;
    dim.requested.add(key);
    const id = ++this.reqId;
    const p = { dim: dim.id, cx, cz, t: performance.now(), stage: 'load', tries: 0 };
    this.pending.set(id, p);
    this.loadThenDispatch(id, p);
  }
  loadThenDispatch(id, p) {
    const { cx, cz } = p, dimId = p.dim; const seq = p.seq = (p.seq || 0) + 1; p.stage = 'load'; p.t = performance.now();
    const gen = () => { p.resend = () => this.dispatch({ type: 'gen', id, seed: this.genKey, dim: dimId, cx, cz }); p.resend(); };
    let timer; const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('the browser database did not answer')), 8000); });
    Promise.race([this.game.storage.loadChunk(this.id, dimId, cx, cz), timeout]).then(saved => {
      clearTimeout(timer); if (this.pending.get(id) !== p || p.seq !== seq) return;
      if (saved) {
        const dec = decodeChunk(saved);
        if (dec) {
          p.saved = dec;
          p.resend = () => { const secs = dec.sections.map(s => s ? new Uint16Array(s) : null); this.dispatch({ type: 'light', id, seed: this.genKey, dim: dimId, cx, cz, sections: secs }, secs.filter(s => s).map(s => s.buffer)); };
          p.resend();
          return;
        }
      }
      gen();
    }).catch(err => {
      clearTimeout(timer); if (this.pending.get(id) !== p || p.seq !== seq) return;
      p.tries++; console.warn('loading chunk', cx, cz, 'failed (try ' + p.tries + '):', err && err.message);
      this.game.storage.recover && this.game.storage.recover();
      if (p.tries < 4) { setTimeout(() => { if (this.pending.get(id) === p && p.seq === seq) this.loadThenDispatch(id, p); }, 400 * p.tries); return; }
      // the saved copy (if there is one) cannot be read now: show generated terrain, but never save it over the stored copy
      p.unsure = true; gen();
    });
  }
  onWorkerResult(m) {
    const p = this.pending.get(m.id); if (!p) return;
    this.pending.delete(m.id);
    this.genStats.count++; this.genStats.ms += m.ms;
    this.integrateQueue.push({ m, p });
  }
  integrate(budgetMs) {
    const t0 = performance.now();
    while (this.integrateQueue.length && performance.now() - t0 < budgetMs) {
      const { m, p } = this.integrateQueue.shift();
      const dim = this.dims[m.dim];
      const key = chunkKey(m.cx, m.cz);
      if (!dim.requested.has(key) || dim.chunks.has(key)) continue;
      const c = new Chunk(dim, m.cx, m.cz);
      c.sections = m.sections; c.light = m.light; c.biomes = m.biomes;
      if (p.saved) {
        c.modified = false; c.wasSaved = true;
        for (const be of p.saved.be || []) c.blockEntities.set(be.x + ',' + be.y + ',' + be.z, be);
        c.pendingEntities = p.saved.ents || [];
      } else if (m.be) for (const be of m.be) { if (be.loot) fillLoot(be); c.blockEntities.set(be.x + ',' + be.y + ',' + be.z, be); }
      if (p.unsure) c.unsure = true;
      c.ready = true;
      dim.chunks.set(key, c); dim.lastChunk = null;
      dim.edgeExchange(c);
      c.dirty = 0xFFFFFF;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = dim.chunk(m.cx + dx, m.cz + dz); if (n && n !== c) { n.dirty = 0xFFFFFF; n.colors = null; } }
      if (c.pendingEntities) { this.game.spawnSavedEntities(dim, c.pendingEntities); c.pendingEntities = null; }
      else if (dim.id === 0 && !p.saved) this.game.mobs && this.game.mobs.initialSpawn(dim, c);
    }
  }
  // stream chunks around a position
  updateStreaming(dim, px, pz, renderDist) {
    this.watchdog();
    const pcx = Math.floor(px / 16), pcz = Math.floor(pz / 16);
    // generation distance: the render distance plus the pre-generated margin (at least one chunk, needed for meshing)
    const s = this.game.settings || {}; const R = renderDist + Math.max(1, s.genExtra === undefined ? 1 : s.genExtra);
    const maxOut = Math.max(4, this.workers.length * 3);
    if (this.outstanding() < maxOut) {
      // spiral order
      let issued = 0;
      for (let r = 0; r <= R && this.outstanding() < maxOut; r++) {
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const key = chunkKey(pcx + dx, pcz + dz);
          if (dim.requested.has(key)) continue;
          if (this.outstanding() >= maxOut) break;
          this.requestChunk(dim, pcx + dx, pcz + dz); issued++;
        }
      }
    }
    // unload far chunks
    const U = R + 2;
    const toSave = [];
    for (const [key, c] of dim.chunks) {
      if (Math.abs(c.cx - pcx) > U || Math.abs(c.cz - pcz) > U) {
        this.game.collectChunkEntities(dim, c);
        if (!c.unsure && (c.modified || c.entityData && c.entityData.length || c.wasSaved && c.entityDirty)) toSave.push(c);
        this.game.renderer.freeChunk(c);
        dim.chunks.delete(key); dim.requested.delete(key); dim.lastChunk = null;
      }
    }
    for (const key of [...dim.requested]) {
      if (dim.chunks.has(key)) continue;
      const cx = keyCX(key), cz = keyCZ(key);
      if (Math.abs(cx - pcx) > U || Math.abs(cz - pcz) > U) {
        dim.requested.delete(key);
        for (const [id, p] of this.pending) if (p.dim === dim.id && p.cx === cx && p.cz === cz) this.pending.delete(id);
      }
    }
    if (toSave.length) this.game.storage.saveChunks(this.id, dim.id, toSave.map(c => encodeChunk(c)));
  }
  unloadDimension(dim) {
    const toSave = [];
    for (const c of dim.chunks.values()) { this.game.collectChunkEntities(dim, c); if (!c.unsure && (c.modified || (c.entityData && c.entityData.length))) toSave.push(encodeChunk(c)); this.game.renderer.freeChunk(c); }
    dim.chunks.clear(); dim.requested.clear(); dim.lastChunk = null;
    for (const [id, p] of this.pending) if (p.dim === dim.id) this.pending.delete(id);
    this.integrateQueue = this.integrateQueue.filter(q => q.m.dim !== dim.id);
    return this.game.storage.saveChunks(this.id, dim.id, toSave);
  }
  // ---- time & weather ----
  celestialAngle(t) {
    const f = ((t === undefined ? this.dayTime : t) / 24000 - 0.25); let d = f - Math.floor(f);
    const e = 0.5 - Math.cos(d * Math.PI) / 2;
    return d + (e - d) / 3;
  }
  skyDarken() {
    const a = this.celestialAngle();
    let f = 1 - (Math.cos(a * Math.PI * 2) * 2 + 0.5); f = clamp(f, 0, 1); f = 1 - f;
    f *= 1 - this.rainLevel * 5 / 16; f *= 1 - this.thunderLevel * 5 / 16;
    return (1 - f) * 11;
  }
  moonPhase() { return Math.floor(this.tickCount / 24000) % 8; }
  moonBrightness() { return [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75][this.moonPhase()]; }
  tickWeather() {
    const w = this.weather;
    if (this.rules.advance_weather) {
      if (w.clearTime > 0) { w.clearTime--; w.rain = false; w.thunder = false; }
      else {
        if (--w.thunderTime <= 0) { w.thunder = !w.thunder; w.thunderTime = w.thunder ? 3600 + Math.floor(Math.random() * 12000) : 12000 + Math.floor(Math.random() * 168000); }
        if (--w.rainTime <= 0) { w.rain = !w.rain; w.rainTime = w.rain ? 12000 + Math.floor(Math.random() * 12000) : 12000 + Math.floor(Math.random() * 168000); }
      }
    }
    this.rainLevel = clamp(this.rainLevel + (w.rain ? 0.01 : -0.01), 0, 1);
    this.thunderLevel = clamp(this.thunderLevel + (w.rain && w.thunder ? 0.01 : -0.01), 0, 1);
  }
  tick(dim) { this.tickTime(dim); this.tickDim(dim); }
  tickTime(dim) {
    this.tickCount++;
    if (this.rules.advance_time) this.dayTime = (this.dayTime + 1) % 24000;
    if (dim.id === 0) this.tickWeather();
    if (this.lightningFlash > 0) this.lightningFlash--;
  }
  tickDim(dim) {
    // scheduled ticks
    if (dim.scheduled.length) {
      const due = [], keep = [];
      for (const s of dim.scheduled) (s.t <= this.tickCount ? due : keep).push(s);
      dim.scheduled = keep;
      for (const s of due) { dim.scheduledSet.delete(s.k); if (dim.isLoaded(s.x, s.z)) BlockLogic.scheduledTick(dim, s.x, s.y, s.z, s.kind); }
    }
    // random ticks + block entities in chunks near the player
    const centers = this.game.simCenters(dim).map(p => [Math.floor(p.x / 16), Math.floor(p.z / 16)]);
    const rts = this.rules.random_tick_speed;
    const R = Math.min(this.game.settings.simulationDistance || 6, this.game.settings.renderDistance); // random-tick (simulation) radius in chunks
    for (const c of dim.chunks.values()) {
      if (!centers.some(([pcx, pcz]) => Math.abs(c.cx - pcx) <= R && Math.abs(c.cz - pcz) <= R)) continue;
      if (rts > 0) for (let si = 0; si < SECTIONS; si++) {
        const s = c.sections[si]; if (!s) continue;
        for (let k = 0; k < rts; k++) {
          const i = (Math.random() * 4096) | 0; const v = s[i]; if (!v) continue;
          const rt = B_RANDOM[v & ID_MASK]; if (!rt || (rt === 2 && !((v >>> META_SHIFT) & 2))) continue;
          const def = BLOCKS[v & ID_MASK];
          const x = c.cx * 16 + (i & 15), y = WORLD_MIN_Y + si * 16 + (i >> 8), z = c.cz * 16 + ((i >> 4) & 15);
          BlockLogic.randomTick(dim, x, y, z, v, def);
        }
      }
      if (c.blockEntities.size) for (const [k, be] of c.blockEntities) if (be.type === 'furnace') BlockLogic.tickFurnace(dim, be); else if (be.type === 'spawner') Spawners.tick(this.game, dim, be); else if (be.type === 'hopper') Hoppers.tick(this.game, dim, be); else if (be.type === 'comparator') Comparators.tick(this.game, dim, be);
    }
    // thunder lightning
    if (dim.id === 0 && this.weather.thunder && this.thunderLevel > 0.9 && Math.random() < 1 / 2000) {
      this.lightningFlash = 6; SFX.thunder(this.game, null);
    }
  }
  blockChanged(dim, x, y, z, old, v) {
    BlockLogic.changed(dim, x, y, z, old, v);
  }
}
// ---- chunk save encoding (palette based so block numbering changes don't corrupt saves) ----
const CHUNK_FORMAT = 2; // 2: block ids 10 bits, state << 10 (format 1: 9 bits, state << 9)
// which blocks receive random ticks (2 = leaves: only when flagged as possibly decaying)
const B_RANDOM = new Uint8Array(1024);
for (const b of BLOCKS) if (b.id === BID.grass_block || b.crop || b.id === BID.farmland || b.sapling || b.id === BID.sugar_cane || b.id === BID.cactus || b.id === BID.ice || b.snowLayer || b.id === BID.lava) B_RANDOM[b.id] = 1; else if (b.leaves) B_RANDOM[b.id] = 2;
const _PMAP = new Int16Array(1024);
function encodeChunk(c) {
  if (c.encCache && !c.blocksDirty) { const e = c.encCache; const be = []; for (const b of c.blockEntities.values()) be.push(JSON.parse(JSON.stringify(b))); return { f: CHUNK_FORMAT, cx: c.cx, cz: c.cz, palette: e.palette, sections: e.secs, be, ents: c.entityData || [] }; }
  const palette = []; const pmap = _PMAP; pmap.fill(-1);
  const secs = c.sections.map(s => {
    if (!s) return null;
    const out = new Uint16Array(4096);
    for (let i = 0; i < 4096; i++) {
      const v = s[i]; const id = v & ID_MASK;
      let pi = pmap[id]; if (pi < 0) { pi = pmap[id] = palette.length; palette.push(BLOCKS[id].name); }
      out[i] = pi | (v & ~ID_MASK);
    }
    return out;
  });
  c.encCache = { palette, secs }; c.blocksDirty = false;
  const be = []; for (const b of c.blockEntities.values()) be.push(JSON.parse(JSON.stringify(b)));
  return { f: CHUNK_FORMAT, cx: c.cx, cz: c.cz, palette, sections: secs, be, ents: c.entityData || [] };
}
function decodeChunk(d) {
  try {
    if (!d || (d.f !== CHUNK_FORMAT && d.f !== 1) || !Array.isArray(d.palette) || !Array.isArray(d.sections) || d.sections.length !== SECTIONS) return null;
    const map = d.palette.map(n => BID[n] !== undefined ? BID[n] : 0);
    const sections = d.sections.map(s => {
      if (!s) return null;
      const arr = s instanceof Uint16Array ? s : new Uint16Array(s);
      if (arr.length !== 4096) throw new Error('bad section');
      const out = new Uint16Array(4096);
      if (d.f === 1) { for (let i = 0; i < 4096; i++) { const v = arr[i]; const id = map[v & 511] || 0; let m = v >>> 9; if (id === BID.tripwire) m &= 7; out[i] = id | ((m & 63) << META_SHIFT); } }
      else for (let i = 0; i < 4096; i++) { const v = arr[i]; out[i] = (map[v & ID_MASK] || 0) | (v & ~ID_MASK); }
      return out;
    });
    return { sections, be: d.be || [], ents: d.ents || [] };
  } catch (e) { console.warn('chunk decode failed', e); return null; }
}
