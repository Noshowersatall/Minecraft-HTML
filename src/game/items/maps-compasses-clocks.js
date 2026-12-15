// ===== Compasses, clocks, maps and the cartography table =====
// Compass needle / clock dial frames (item definition range_dispatch "compass" / "time"), MapItem (128x128 pixels,
// scale 0-4, shaded by height), held-map view, MapItem tooltips, CartographyTableMenu (zoom out, copy, lock).

// ---------- compass and clock frames ----------
const Dial = {
  compassValue(g, s) {
    const p = g.player; if (!p) return 0;
    let tx, tz;
    if (s.id === 'recovery_compass') { const d = p.lastDeath; if (!d || d.dim !== p.dim) return this.spin(g, 0.2); tx = d.x; tz = d.z; }
    else { if (p.dim !== 0) return this.spin(g, 0.2); const sp = g.world.spawn || { x: 0, z: 0 }; tx = sp.x + 0.5; tz = sp.z + 0.5; }
    // CompassAngleState: the angle to the target relative to where the holder faces, as a fraction of a turn
    // clockwise angle (seen from above, 0 = north) of the target, relative to the facing (yaw 0 faces north, -z)
    const v = (Math.atan2(tx - p.x, -(tz - p.z)) + p.yaw) / (Math.PI * 2);
    return ((v % 1) + 1) % 1;
  },
  clockValue(g) { if (g.player.dim !== 0) return this.spin(g, 0.3); const t = (g.world.dayTime % 24000) / 24000; return ((t - 0.25) % 1 + 1) % 1; }, // DimensionType.timeOfDay: 0 at noon
  spin(g, sp) { return ((g.world.tickCount || 0) * sp * 0.05 + Math.sin((g.world.tickCount || 0) * 0.07) * 0.1) % 1; },
};
(function () {
  const rid = resolveItemDef;
  resolveItemDef = function (node, ctx) {
    if (node && VP.rl(node.type || '') === 'range_dispatch') {
      const prop = VP.rl(node.property || '');
      if ((prop === 'compass' && ctx && ctx.compass !== undefined) || (prop === 'time' && ctx && ctx.time !== undefined)) {
        const val = (prop === 'compass' ? ctx.compass : ctx.time) * (node.scale !== undefined ? node.scale : 1); let best = null, bt = -Infinity;
        for (const e of node.entries || []) if (e.threshold <= val && e.threshold > bt) { bt = e.threshold; best = e.model; }
        return best ? resolveItemDef(best, ctx) : resolveItemDef(node.fallback, ctx);
      }
    }
    if (node && VP.rl(node.type || '') === 'select' && ctx && (ctx.compass !== undefined || ctx.time !== undefined)) {
      // clock / compass select on dimension or lodestone: take the overworld / normal branch
      const c = (node.cases || []).find(c => [].concat(c.when).some(w => /overworld/.test(w))); if (c) return resolveItemDef(c.model, ctx);
    }
    if (node && VP.rl(node.type || '') === 'condition' && VP.rl(node.component || node.property || '') === 'lodestone_tracker' && ctx && ctx.compass !== undefined) return resolveItemDef(node.on_false, ctx);
    return rid(node, ctx);
  };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (key && /^(cp|ck)\d+$/.test(key)) { const n = parseInt(key.slice(2)); const c = key[1] === 'p' ? { compass: (n + 0.5) / 32 } : { time: (n + 0.5) / 64 }; return vg.call(this, id, Object.assign({}, ctx || {}, c), key); }
    return vg.call(this, id, ctx, key);
  };
  const smk = stackMeshKey;
  stackMeshKey = function (s) {
    const g = Game.instance;
    if (s && g && g.player && g.world && (s.id === 'compass' || s.id === 'recovery_compass')) return 'cp' + (Math.floor(Dial.compassValue(g, s) * 32) % 32);
    if (s && g && g.player && g.world && s.id === 'clock') return 'ck' + (Math.floor(Dial.clockValue(g) * 64) % 64);
    return smk(s);
  };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    if (s && (s.id === 'compass' || s.id === 'recovery_compass' || s.id === 'clock') && VM.enabled) {
      const k = stackMeshKey(s); if (k && /^(cp|ck)/.test(k)) { const ck = s.id + '|' + k; let c = this.cache.get(ck); if (!c) { const im = VItemModels.get(s.id, null, k); if (im && im.generated) { c = VIcons.sprite(im); this.cache.set(ck, c); } } if (c) return c; }
    }
    return fs.call(this, s);
  };
  // the hotbar redraws dials as they turn
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments); const p = this.player;
    if (p && this.world && this.world.tickCount % 4 === 0) {
      const sig = p.inv.slice(0, 9).concat([p.offhand]).map(s => s && /^(compass|recovery_compass|clock)$/.test(s.id) ? stackMeshKey(s) : '').join(',');
      if (sig !== this._dialSig) { this._dialSig = sig; if (typeof HUDX !== 'undefined' && HUDX.dirty !== undefined) HUDX.dirty = true; if (this.hud && this.hud.dirty !== undefined) this.hud.dirty = true; }
    }
    return r;
  };
  // remember where the player died for the recovery compass
  const od = Game.prototype.onPlayerDeath;
  if (od) Game.prototype.onPlayerDeath = function () { const p = this.player; if (p) p.lastDeath = { dim: p.dim, x: p.x, y: p.y, z: p.z }; return od.apply(this, arguments); };
  if (!ITEMS.recovery_compass) { texReg('recovery_compass', 'item'); ITEM_LOOK.recovery_compass = ['plate', '#2a3a4a', '#4a8aa8', '#1a2a3a']; const d = I('recovery_compass', { maxStack: 1 }); d.name = 'Recovery Compass'; if (ITEMS.echo_shard) shaped('recovery_compass', 1, ['EEE', 'ECE', 'EEE'], { E: 'echo_shard', C: 'compass' }); }
  const pd = Game.prototype.playerData, lpd = Game.prototype.loadPlayerData;
  if (pd) Game.prototype.playerData = function () { const d = pd.apply(this, arguments); if (this.player && this.player.lastDeath) d.lastDeath = this.player.lastDeath; return d; };
  if (lpd) Game.prototype.loadPlayerData = function (d) { const r = lpd.apply(this, arguments); if (d && d.lastDeath && this.player) this.player.lastDeath = d.lastDeath; return r; };
})();

// ---------- maps ----------
const Maps = {
  colorCache: new Map(),
  // a block's map colour: the average of its top texture (tinted like the world), close to MapColor
  base(id) {
    if (this.colorCache.has(id)) return this.colorCache.get(id);
    const def = BLOCKS[id]; let c = 0x707070;
    try {
      if (def.fluid === 'water') c = 0x4040FF; else if (def.fluid === 'lava') c = 0xFF0000;
      else {
        const name = typeof def.tex === 'string' ? def.tex : def.tex && (def.tex.top || def.tex.side || def.tex.all || Object.values(def.tex)[0]);
        const src = name && TEX.src[name]; const f = src && src.frames && src.frames[0];
        const data = f && (f.data || (f.getContext && f.getContext('2d').getImageData(0, 0, f.width, f.height).data));
        if (data) { let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; } if (n) c = (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n); }
        if (def.tint || def.leaves) { const t = def.leaves ? 0x77AB2F : 0x91BD59; c = (((c >> 16 & 255) * (t >> 16 & 255) / 255) << 16) | (((c >> 8 & 255) * (t >> 8 & 255) / 255) << 8) | ((c & 255) * (t & 255) / 255); }
      }
    } catch (e) { }
    this.colorCache.set(id, c); return c;
  },
  shade(c, k) { const m = [180, 220, 255, 135][k] / 255; return (Math.floor((c >> 16 & 255) * m) << 16) | (Math.floor((c >> 8 & 255) * m) << 8) | Math.floor((c & 255) * m); },
  all(g) { const m = g.world.meta; m.maps = m.maps || {}; m.nextMap = m.nextMap || 0; return m.maps; },
  get(g, id) { const M = this.all(g); const d = M[id]; if (!d) return null; if (!d.px) { d.px = new Uint16Array(128 * 128); if (d.data) { const b = atob(d.data); for (let i = 0; i < d.px.length; i++) d.px[i] = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); } Object.defineProperty(d, 'px', { enumerable: false, value: d.px, writable: true }); } return d; },
  // MapItemSavedData.createFresh: grid-aligned centre for the scale
  create(g, x, z, scale, dim) {
    const M = this.all(g); const id = g.world.meta.nextMap++;
    const size = 128 << scale; const cx = Math.floor((Math.floor(x) + 64) / size) * size + size / 2 - 64, cz = Math.floor((Math.floor(z) + 64) / size) * size + size / 2 - 64;
    M[id] = { cx, cz, scale, dim, locked: false, data: '' }; this.get(g, id); return id;
  },
  pack(d) { let s = ''; for (let i = 0; i < d.px.length; i++) s += String.fromCharCode(d.px[i] & 255, d.px[i] >> 8); d.data = btoa(s); },
  rgb565(c) { return ((c >> 19) & 31) << 11 | ((c >> 10) & 63) << 5 | ((c >> 3) & 31); },
  unrgb(v) { if (!v) return null; const r = (v >> 11) & 31, g = (v >> 5) & 63, b = v & 31; return [r << 3 | r >> 2, g << 2 | g >> 4, b << 3 | b >> 2]; },
  // MapItem.update: one sixteenth of the pixel columns each tick, inside the explored radius around the holder
  update(g, d, p) {
    if (d.locked || p.dim !== d.dim) return false;
    const dim = g.world.dims[d.dim]; const sc = 1 << d.scale; const R = Math.floor(128 / sc);
    const px = Math.floor((p.x - d.cx) / sc) + 64, pz = Math.floor((p.z - d.cz) / sc) + 64; let changed = false;
    const ceiling = d.dim === -1 || dim.hasCeiling;
    for (let ix = px - R + 1; ix < px + R; ix++) {
      if (((ix & 15) !== (g.world.tickCount & 15)) || ix < 0 || ix >= 128) continue;
      let prevH = null;
      for (let iz = pz - R - 1; iz < pz + R; iz++) {
        if (iz < -1 || iz >= 128) continue;
        const dx = ix - px, dz = iz - pz; if (dx * dx + dz * dz > (R - 2) * (R - 2)) { prevH = null; continue; }
        const wx = d.cx + (ix - 64) * sc + Math.floor(sc / 2), wz = d.cz + (iz - 64) * sc + Math.floor(sc / 2);
        if (!dim.isLoaded(wx, wz)) { prevH = null; continue; }
        // the top block that has a map colour (the Nether: a pattern of netherrack as Java draws under the roof)
        let y = ceiling ? 0 : dim.heightAt(wx, wz) + 2; let v = 0;
        if (ceiling) { v = ((wx + wz) & 1) ? BID.netherrack : 0; y = 64; }
        else { for (; y > (dim.minY ?? -64); y--) { v = dim.getBlock(wx, y, wz); const def = BLOCKS[v & ID_MASK]; if ((v & ID_MASK) !== 0 && !def.plant && !def.crop && !(def.model === 'cross')) break; } }
        const id = v & ID_MASK; let col = 0, sh = 1;
        if (BLOCKS[id] && BLOCKS[id].fluid === 'water') {
          let depth = 0; while (depth < 16 && BLOCKS[dim.getBlock(wx, y - depth - 1, wz) & ID_MASK].fluid === 'water') depth++;
          const f = depth * 0.1 + ((ix + iz) & 1) * 0.2; sh = f < 0.5 ? 2 : f > 0.9 ? 0 : 1; col = 0x4040FF;
        } else if (id) { col = this.base(id); if (prevH !== null) sh = y > prevH ? 2 : y < prevH ? 0 : 1; }
        prevH = y;
        if (iz < 0) continue;
        const nv = col ? this.rgb565(this.shade(col, sh)) || 1 : 0;
        const k = iz * 128 + ix; if (d.px[k] !== nv) { d.px[k] = nv; changed = true; }
      }
    }
    if (changed) d.dirty = true;
    return changed;
  },
  canvas(d) {
    if (d._cv && !d.dirty) return d._cv; const c = d._cv || document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const im = x.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) { const rgb = this.unrgb(d.px[i]); if (rgb) { im.data[i * 4] = rgb[0]; im.data[i * 4 + 1] = rgb[1]; im.data[i * 4 + 2] = rgb[2]; im.data[i * 4 + 3] = 255; } }
    x.putImageData(im, 0, 0); Object.defineProperty(d, '_cv', { enumerable: false, value: c, writable: true }); d.dirty = false; return c;
  },
};
(function () {
  if (!ITEMS.filled_map) { texReg('filled_map', 'item'); ITEM_LOOK.filled_map = ['plate', '#d8d0b0', '#f8f0d8', '#988870']; const d = I('filled_map', { maxStack: 64 }); d.name = 'Map'; }
  // making a map: use an empty one
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'map') {
      const p = this.player; const id = Maps.create(this, p.x, p.z, 0, p.dim);
      const m = makeStack('filled_map', 1, { map: id });
      if (!p.creative) { stack.count--; if (stack.count <= 0) { if (hand === 'main') p.inv[p.selected] = m; else p.offhand = m; } else if (p.give(m) > 0) this.throwItem(m); }
      else if (p.give(m) > 0) this.throwItem(m);
      this.sound.play('ui.cartography_table.take_result', [p.x, p.y + 1, p.z], 1, 1, 'player'); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
  // filling held maps
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments); const p = this.player; if (!p || !this.world || (typeof Net !== 'undefined' && Net.isClient)) return r;
    for (const s of [p.heldStack(), p.offhand]) if (s && s.id === 'filled_map' && s.map !== undefined) { const d = Maps.get(this, s.map); if (d) try { Maps.update(this, d, p); } catch (e) { if (!this._mapErr) { this._mapErr = true; console.warn('map', e); } } }
    return r;
  };
  // saving: pixel data packed into the world meta
  const wm = Game.prototype.worldMeta;
  Game.prototype.worldMeta = function () { const M = this.world && this.world.meta && this.world.meta.maps; if (M) for (const k in M) { const d = M[k]; if (d.px && (d.dirty !== false || !d.data)) Maps.pack(d); } return wm.apply(this, arguments); };
  // names and tooltips (MapItem.appendHoverText)
  const iname = itemName;
  itemName = function (id, s) { if (id === 'filled_map' && s && !s.name) { return trTx('item.minecraft.filled_map', 'Map') + ' #' + (s.map ?? 0); } return iname(id, s); };
  const tl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = tl(s);
    if (s.id === 'filled_map' && s.map !== undefined) {
      const g = Game.instance; const d = g && g.world ? Maps.get(g, s.map) : null; const G = '#aaaaaa';
      L.push({ text: trTx('filled_map.id', 'Id #%s').replace('%s', s.map), color: G });
      if (d) { if (d.locked) L.push({ text: trTx('filled_map.locked', 'Locked'), color: G }); L.push({ text: trTx('filled_map.scale', 'Scaling at 1:%s').replace('%s', 1 << d.scale), color: G }, { text: trTx('filled_map.level', '(Level %s/%s)').replace('%s', d.scale).replace('%s', 4), color: G }); }
    }
    return L;
  };
  const si = sameItem; sameItem = function (a, b) { return si(a, b) && (a.id !== 'filled_map' || a.map === b.map); };
  // the held map (first person: both hands hold a big map when the other hand is empty)
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try {
      const T = 'assets/minecraft/textures/';
      for (const [k, rel] of [['map_bg', 'map/map_background.png'], ['map_bg_cb', 'map/map_background_checkerboard.png'], ['map_player', 'map/decorations/player.png'], ['map_player_off', 'map/decorations/player_off_map.png']]) if (files.has(T + rel)) this.gui[k] = await this.decodePNG(files.get(T + rel));
      if (files.has(T + 'gui/container/cartography_table.png')) this.gui.c_cartography_table = await this.decodePNG(files.get(T + 'gui/container/cartography_table.png'));
      if (VGUI.urls) delete VGUI.urls.cartography_table;
    } catch (e) { console.warn('map textures', e); }
    return res;
  };
  Assets.PACK_KEEP = new RegExp(Assets.PACK_KEEP.source.replace('textures\\/(block|item|colormap|entity|environment|gui|misc|particle|trims)\\/', 'textures\\/(block|item|colormap|entity|environment|gui|misc|particle|trims|map)\\/'));
  const view = { cv: null };
  const draw = (g) => {
    const p = g.player; if (!view.cv) { view.cv = document.createElement('canvas'); view.cv.className = 'heldmap'; Object.assign(view.cv.style, { position: 'fixed', left: '50%', pointerEvents: 'none', imageRendering: 'pixelated', zIndex: 5, transform: 'translateX(-50%)' }); document.body.append(view.cv); }
    const cv = view.cv;
    const main = p.heldStack(), off = p.offhand; const s = main && main.id === 'filled_map' ? main : off && off.id === 'filled_map' ? off : null;
    const show = s && s.map !== undefined && !UI.screen && !g.thirdPerson && !g.hideHud && !p.dead;
    if (!show) { cv.style.display = 'none'; return; }
    const d = Maps.get(g, s.map); if (!d) { cv.style.display = 'none'; return; }
    const two = s === main && !off; const H = window.innerHeight; const size = Math.round(H * (two ? 0.52 : 0.32));
    // held low in the view, kept clear of the hotbar
    cv.style.display = ''; cv.style.width = cv.style.height = size + 'px'; cv.style.bottom = Math.round(H * 0.13) + 'px';
    if (!two) cv.style.left = s === main ? '72%' : '28%'; else cv.style.left = '50%';
    if (cv.width !== 142) cv.width = cv.height = 142;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 142, 142);
    if (Assets.gui.map_bg) x.drawImage(Assets.gui.map_bg, 0, 0, 142, 142); else { x.fillStyle = '#d8ccaa'; x.fillRect(0, 0, 142, 142); }
    x.drawImage(Maps.canvas(d), 7, 7, 128, 128);
    // the player's marker
    if (p.dim === d.dim) {
      const sc = 1 << d.scale; let mx = (p.x - d.cx) / sc + 64, mz = (p.z - d.cz) / sc + 64; const inside = mx >= 0 && mx < 128 && mz >= 0 && mz < 128;
      mx = Math.max(0, Math.min(127, mx)); mz = Math.max(0, Math.min(127, mz));
      const ic = inside ? Assets.gui.map_player : Assets.gui.map_player_off;
      x.save(); x.translate(7 + mx, 7 + mz); if (inside) x.rotate(-p.yaw + Math.PI);
      if (ic) x.drawImage(ic, -4, -4, 8, 8); else { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -4); x.lineTo(3, 4); x.lineTo(-3, 4); x.fill(); }
      x.restore();
    }
  };
  const gt2 = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt2.apply(this, arguments); try { draw(this); } catch (e) { } return r; };
  // cloning a map at the crafting table: a filled map + empty maps (MapCloningRecipe)
  const sr = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    const it = grid.filter(Boolean); const f = it.filter(s => s.id === 'filled_map'); const e = it.filter(s => s.id === 'map');
    if (f.length === 1 && e.length >= 1 && f.length + e.length === it.length) return makeStack('filled_map', e.length + 1, { map: f[0].map });
    return sr.call(this, grid);
  };
})();

// ---------- the cartography table ----------
CONTAINER_SCREENS.push('cartography');
const Cartography = {
  // CartographyTableMenu.setupResultSlot
  result(g, m, a) {
    if (!m) return null;
    if (m.id === 'map' && !a) return null;
    if (m.id !== 'filled_map' || !a) return null;
    const d = Maps.get(g, m.map); if (!d) return null;
    if (a.id === 'paper') { if (d.locked || d.scale >= 4) return null; return makeStack('filled_map', 1, { map: m.map, zoom: true }); }
    if (a.id === 'glass_pane') { if (d.locked) return null; return makeStack('filled_map', 1, { map: m.map, lock: true }); }
    if (a.id === 'map') return makeStack('filled_map', 2, { map: m.map });
    return null;
  },
  // making the real map when it is taken
  finish(g, r) {
    if (r.zoom) { const d = Maps.get(g, r.map); const id = Maps.create(g, d.cx, d.cz, d.scale + 1, d.dim); delete r.zoom; r.map = id; }
    else if (r.lock) { const d = Maps.get(g, r.map); const id = g.world.meta.nextMap++; const nd = { cx: d.cx, cz: d.cz, scale: d.scale, dim: d.dim, locked: true, data: '' }; Maps.all(g)[id] = nd; Maps.get(g, id).px.set(d.px); delete r.lock; r.map = id; }
    return r;
  },
};
(function () {
  const VG = VGUI.bg;
  VGUI.bg = function (kind, rows) {
    if (kind !== 'cartography_table') return VG.call(this, kind, rows);
    const img = Assets.gui.c_cartography_table; if (!img) return null; if (this.urls.cartography_table) return { url: this.urls.cartography_table, h: 166 };
    const k = img.width / 256; const c = document.createElement('canvas'); c.width = 176 * k; c.height = 166 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 176 * k, 166 * k, 0, 0, 176 * k, 166 * k);
    this.urls.cartography_table = c.toDataURL(); return { url: this.urls.cartography_table, h: 166 };
  };
  const px = (v) => `calc(${v}px * var(--gs))`;
  UI.scr_cartography = function (d) {
    this.slotEls = []; d.tmp = d.tmp || [null, null];
    const prev = el('canvas', { width: 66, height: 66 }); Object.assign(prev.style, { imageRendering: 'pixelated', pointerEvents: 'none' }); this.cartPrev = prev;
    if (VGUI.enabled('cartography_table')) this.vanillaWindow('cartography_table', { slots: [{ ref: { c: 'tmp', i: 0 }, x: 15, y: 15 }, { ref: { c: 'tmp', i: 1 }, x: 15, y: 52 }, { ref: { c: 'ws' }, x: 145, y: 39, cls: 'result' }], title: trTx('container.cartography_table', 'Cartography Table'), titleX: 8, titleY: 4, extras: [{ el: prev, x: 67, y: 13, w: 66, h: 66 }] });
    else { const row = el('div', { class: 'crow' }, this.slotEl({ c: 'tmp', i: 0 }), this.slotEl({ c: 'tmp', i: 1 }), prev, this.slotEl({ c: 'ws' })); this.containerWindow('Cartography Table', row); }
    this.updateWS();
  };
  const uws = UI.updateWS;
  UI.updateWS = function () {
    if (this.screen !== 'cartography') return uws.call(this);
    const c = this.cartPrev; if (!c) return; const x = c.getContext('2d'); x.clearRect(0, 0, 66, 66); x.imageSmoothingEnabled = false;
    const m = this.data.tmp[0]; const g = this.game(); const d = m && m.id === 'filled_map' ? Maps.get(g, m.map) : null; if (!d) return;
    const r = this.wsResult(); const mc = Maps.canvas(d);
    if (r && r.zoom) { x.globalAlpha = 0.5; x.drawImage(mc, 0, 0, 66, 66); x.globalAlpha = 1; x.drawImage(mc, 17, 17, 32, 32); }
    else if (r && r.count === 2) { x.drawImage(mc, 6, 0, 54, 54); x.drawImage(mc, 12, 12, 54, 54); }
    else { x.drawImage(mc, 1, 1, 64, 64); if (r && r.lock) { x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(1, 1, 64, 64); } }
  };
  const wr = UI.wsResult;
  UI.wsResult = function () { if (this.screen === 'cartography') return this.data && this.data.tmp ? Cartography.result(this.game(), this.data.tmp[0], this.data.tmp[1]) : null; return wr.call(this); };
  const tw = UI.takeWS;
  UI.takeWS = function (shift) {
    if (this.screen !== 'cartography') return tw.call(this, shift);
    const g = this.game(); const p = g.player; const d = this.data; let r = this.wsResult(); if (!r) return;
    if (p.cursor && !shift) return;
    r = Cartography.finish(g, Object.assign({}, r));
    if (shift) { if (p.give(r) > 0) return; } else p.cursor = r;
    for (const i of [0, 1]) { const s = d.tmp[i]; if (s) { s.count--; if (s.count <= 0) d.tmp[i] = null; } }
    g.sound.play('ui.cartography_table.take_result', null, 1, 1, 'block'); this.updateWS(); this.refresh();
  };
  const acc = UI.accepts;
  UI.accepts = function (ref, s) {
    if (this.screen === 'cartography' && ref.c === 'tmp' && s) return ref.i === 0 ? (s.id === 'filled_map' || s.id === 'map') : (s.id === 'paper' || s.id === 'map' || s.id === 'glass_pane');
    return acc.call(this, ref, s);
  };
  const qm = UI.quickMove;
  UI.quickMove = function (ref) {
    if (this.screen !== 'cartography') return qm.call(this, ref);
    const p = this.game().player; const s = this.get(ref); if (!s) return;
    if (ref.c === 'inv') { for (const i of [0, 1]) { const r = { c: 'tmp', i }; if (s.count <= 0 || !this.accepts(r, s)) continue; const t = this.get(r); if (!t) { this.set(r, Object.assign({}, s)); s.count = 0; } else if (sameItem(t, s)) { const k = Math.min(itemMaxStack(s.id) - t.count, s.count); t.count += k; s.count -= k; } } if (s.count <= 0) this.set(ref, null); }
    else { const left = p.give(Object.assign({}, s)); if (left > 0) s.count = left; else this.set(ref, null); }
    this.updateWS(); this.refresh();
  };
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) { const r = sc.call(this, ref, e); if (this.screen === 'cartography') this.updateWS(); return r; };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) { if ((hit.v & ID_MASK) === BID.cartography_table) { UI.open('cartography', { tmp: [null, null], pos: [hit.x, hit.y, hit.z] }); return true; } return ib.call(this, hit); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); s.add('ui.cartography_table.take_result'); return s; };
})();
