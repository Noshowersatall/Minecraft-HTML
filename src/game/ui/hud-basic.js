// ===== HUD (2D canvas overlay) =====
const HUD_TPL = {
  heart: ['.XX.XX..', 'XRRXRRX.', 'XRWRRRX.', 'XRRRRRX.', '.XRRRX..', '..XRX...', '...X....', '........'],
  heartHalf: ['.XX.XX..', 'XRRXDDX.', 'XRWRDDX.', 'XRRRDDX.', '.XRRDX..', '..XRX...', '...X....', '........'],
  heartEmpty: ['.XX.XX..', 'XDDXDDX.', 'XDDDDDX.', 'XDDDDDX.', '.XDDDX..', '..XDX...', '...X....', '........'],
  food: ['....XX..', '...XBBX.', '..XBBBX.', '.XMMBBX.', 'XMMMMX..', 'XWMMX...', '.XWX....', '..X.....'],
  foodEmpty: ['....XX..', '...XDDX.', '..XDDDX.', '.XDDDDX.', 'XDDDDX..', 'XDDDX...', '.XDX....', '..X.....'],
  armor: ['.XXXXX..', 'XLLLLLX.', 'XLLLLLX.', 'XLLLLLX.', '.XLLLX..', '.XLLLX..', '..XXX...', '........'],
  armorHalf: ['.XXXXX..', 'XLLDDDX.', 'XLLDDDX.', 'XLLDDDX.', '.XLDDX..', '.XLDDX..', '..XXX...', '........'],
  armorEmpty: ['.XXXXX..', 'XDDDDDX.', 'XDDDDDX.', 'XDDDDDX.', '.XDDDX..', '.XDDDX..', '..XXX...', '........'],
  bubble: ['..XXX...', '.XWBBX..', 'XWBBBBX.', 'XBBBBBX.', 'XBBBBBX.', '.XBBBX..', '..XXX...', '........'],
};
const HUD = {
  sprites: {},
  sprite(name, pal) {
    const key = name + JSON.stringify(pal || '');
    if (this.sprites[key]) return this.sprites[key];
    const imp = Assets.gui[name]; if (imp) return (this.sprites[key] = imp);
    const t = HUD_TPL[name]; const c = document.createElement('canvas'); c.width = c.height = 9; const x = c.getContext('2d');
    const P = Object.assign({ X: '#000', R: '#e01818', W: '#ffd0d0', D: '#3a1010', B: '#c07a30', M: '#a8501a', L: '#d8d8d8' }, pal || {});
    for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) { const ch = t[y][i]; if (ch === '.') continue; x.fillStyle = P[ch]; x.fillRect(i, y, 1, 1); }
    this.sprites[key] = c; return c;
  },
  text(c, s, x, y, col, size, align, shadow = true) {
    if (VFont.loaded) size = Math.max(8, Math.round(size / 8) * 8);
    c.font = `${size}px ${VFont.loaded ? '"MCPack",' : ''}"Minecraft","Monocraft","Courier New",monospace`; c.textAlign = align || 'left'; c.textBaseline = 'top';
    if (shadow) { c.fillStyle = 'rgba(0,0,0,0.75)'; c.fillText(s, x + size / 8, y + size / 8); }
    c.fillStyle = col || '#fff'; c.fillText(s, x, y);
  },
  drawSlotItem(c, stack, x, y, S) {
    if (!stack) return;
    c.imageSmoothingEnabled = false;
    c.drawImage(Icons.forStack ? Icons.forStack(stack) : Icons.get(stack.id), x, y, S, S);
    const d = ITEMS[stack.id];
    if (d && d.durability && stack.damage > 0) {
      const f = 1 - stack.damage / d.durability;
      c.fillStyle = '#000'; c.fillRect(x + S * 0.12, y + S * 0.82, S * 0.8, S * 0.12);
      c.fillStyle = `hsl(${Math.round(f * 120)},100%,50%)`; c.fillRect(x + S * 0.12, y + S * 0.82, S * 0.8 * f, S * 0.06);
    }
    if (stack.count > 1) this.text(c, String(stack.count), x + S + S * 0.05, y + S * 0.5, '#fff', S * 0.55, 'right');
  },
  draw(g, fr, partial) {
    const c = g.hctx, W = g.hud.width, H = g.hud.height; const p = g.player;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
    const s = g.guiScale * g.dpr; // px per gui unit
    // screen tints
    if (fr.underwater) { c.fillStyle = 'rgba(20,40,120,0.18)'; c.fillRect(0, 0, W, H); }
    if (p.eyeInLava && !g.thirdPerson) { c.fillStyle = 'rgba(200,60,0,0.6)'; c.fillRect(0, 0, W, H); }
    if (p.portalTime > 0) { c.fillStyle = `rgba(120,40,200,${Math.min(0.75, p.portalTime / 80)})`; c.fillRect(0, 0, W, H); }
    if (g.hurtFlash > 0) { const gr = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,0,0,${g.hurtFlash / 30})`); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
    if (p.fireTicks > 0 && !p.effects.fire_resistance && !g.thirdPerson && !p.creative) { c.fillStyle = 'rgba(255,120,0,0.18)'; c.fillRect(0, H * 0.6, W, H * 0.4); }
    if (g.sleeping) { c.fillStyle = `rgba(0,0,0,${Math.min(1, g.sleeping.t / 100)})`; c.fillRect(0, 0, W, H); }
    if (g.world.lightningFlash > 0 && fr.dim === 0) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, W, H); }
    if (g.hideHud) { this.drawChat(g, c, s, W, H); return; }
    // crosshair
    if (!UI.screen || UI.screen === 'chat') {
      const cs = Assets.gui.crosshair;
      c.globalCompositeOperation = 'difference';
      if (cs) c.drawImage(cs, W / 2 - 7.5 * s, H / 2 - 7.5 * s, 15 * s, 15 * s);
      else { c.fillStyle = '#fff'; c.fillRect(W / 2 - 4.5 * s, H / 2 - 0.5 * s, 9 * s, s); c.fillRect(W / 2 - 0.5 * s, H / 2 - 4.5 * s, s, 9 * s); }
      c.globalCompositeOperation = 'source-over';
      // attack cooldown indicator
      const as = p.attackStrength(partial);
      if (as < 1 && !p.creative) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(W / 2 - 8 * s, H / 2 + 9 * s, 16 * s, 2 * s); c.fillStyle = '#ddd'; c.fillRect(W / 2 - 8 * s, H / 2 + 9 * s, 16 * s * as, 2 * s); }
    }
    // hotbar
    const hbW = 182 * s, hbX = (W - hbW) / 2, hbY = H - 22 * s;
    if (!p.spectator) {
      if (Assets.gui.hotbar) c.drawImage(Assets.gui.hotbar, hbX, hbY, hbW, 22 * s);
      else { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(hbX, hbY, hbW, 22 * s); c.strokeStyle = '#555'; c.lineWidth = s; for (let i = 0; i < 9; i++) c.strokeRect(hbX + (1 + i * 20) * s + s / 2, hbY + s * 1.5, 20 * s - s, 19 * s); }
      const sx = hbX + (p.selected * 20 - 1) * s;
      if (Assets.gui.hotbar_selection) c.drawImage(Assets.gui.hotbar_selection, sx, hbY - s, 24 * s, 24 * s);
      else { c.strokeStyle = '#fff'; c.lineWidth = 2 * s; c.strokeRect(sx + s, hbY, 22 * s, 22 * s); }
      for (let i = 0; i < 9; i++) this.drawSlotItem(c, p.inv[i], hbX + (3 + i * 20) * s, hbY + 3 * s, 16 * s);
      if (p.offhand) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(hbX - 29 * s, hbY + s, 22 * s, 22 * s); this.drawSlotItem(c, p.offhand, hbX - 26 * s, hbY + 4 * s, 16 * s); }
    }
    // survival bars
    if (p.survivalLike) {
      const baseY = hbY - 7 * s;
      // xp
      const xpY = hbY - 7 * s;
      c.fillStyle = '#000'; c.fillRect(hbX, xpY, hbW, 5 * s); c.fillStyle = '#2a4a1a'; c.fillRect(hbX + s, xpY + s, hbW - 2 * s, 3 * s); c.fillStyle = '#80ff20'; c.fillRect(hbX + s, xpY + s, (hbW - 2 * s) * p.xpProgress, 3 * s);
      if (p.xpLevel > 0) { const t = String(p.xpLevel); c.font = `${8 * s}px ${VFont.loaded ? '"MCPack",' : ''}monospace`; c.textAlign = 'center'; c.textBaseline = 'top'; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.fillStyle = '#000'; c.fillText(t, W / 2 + ox * s, xpY - 7 * s + oy * s); } c.fillStyle = '#80ff20'; c.fillText(t, W / 2, xpY - 7 * s); }
      const heartsY = xpY - 10 * s;
      const hp = Math.ceil(p.health), maxH = p.maxHealth();
      const shake = p.health <= 4 ? 1 : 0;
      for (let i = 0; i < maxH / 2; i++) {
        const x = hbX + i * 8 * s, y = heartsY + (shake ? ((g.world.tickCount * 7 + i * 13) % 3 - 1) * s : 0) - Math.floor(i / 10) * 10 * s - (i >= 10 ? 0 : 0);
        c.drawImage(this.sprite('heartEmpty'), x, y, 9 * s, 9 * s);
        const pal = p.effects.poison ? { R: '#8a9a20', W: '#c8d870' } : p.effects.wither ? { R: '#2a2a2a', W: '#5a5a5a' } : null;
        if (hp >= i * 2 + 2) c.drawImage(this.sprite('heart', pal), x, y, 9 * s, 9 * s); else if (hp === i * 2 + 1) c.drawImage(this.sprite('heartHalf', pal), x, y, 9 * s, 9 * s);
      }
      const ab = Math.ceil(p.absorption); for (let i = 0; i < ab / 2; i++) { const x = hbX + i * 8 * s, y = heartsY - 10 * s * (Math.ceil(maxH / 20)); c.drawImage(this.sprite(ab >= i * 2 + 2 ? 'heart' : 'heartHalf', { R: '#e8c020', W: '#fff0a0' }), x, y, 9 * s, 9 * s); }
      // armor
      const [ap] = p.armorPoints();
      if (ap > 0) for (let i = 0; i < 10; i++) { const x = hbX + i * 8 * s, y = heartsY - 10 * s * (Math.ceil(maxH / 20) + (ab > 0 ? 1 : 0)); c.drawImage(this.sprite(ap >= i * 2 + 2 ? 'armor' : ap === i * 2 + 1 ? 'armorHalf' : 'armorEmpty'), x, y, 9 * s, 9 * s); }
      // food
      for (let i = 0; i < 10; i++) {
        const x = hbX + hbW - (i + 1) * 8 * s - s, y = heartsY + (p.saturation <= 0 && g.world.tickCount % (p.food * 3 + 1) === 0 ? ((i * 7) % 3 - 1) * s : 0);
        const pal = p.effects.hunger ? { B: '#6a8a2a', M: '#4a6a1a' } : null;
        c.drawImage(this.sprite('foodEmpty'), x, y, 9 * s, 9 * s);
        if (p.food >= i * 2 + 2) c.drawImage(this.sprite('food', pal), x, y, 9 * s, 9 * s); else if (p.food === i * 2 + 1) { c.save(); c.beginPath(); c.rect(x + 4.5 * s, y, 4.5 * s, 9 * s); c.clip(); c.drawImage(this.sprite('food', pal), x, y, 9 * s, 9 * s); c.restore(); }
      }
      // air
      if (p.eyeInWater || p.air < 300) {
        const full = Math.ceil((p.air - 2) * 10 / 300), part = Math.ceil(p.air * 10 / 300) - full;
        for (let i = 0; i < full + part; i++) { const x = hbX + hbW - (i + 1) * 8 * s - s, y = heartsY - 10 * s; c.drawImage(this.sprite('bubble', { B: i < full ? '#3a8ae0' : '#8ab0e0', W: '#ffffff' }), x, y, 9 * s, 9 * s); }
      }
    }
    // held item name
    const held = p.heldStack();
    if (held !== this.lastHeldObj) { this.lastHeldObj = held; this.lastHeldName = held ? ITEMS[held.id].name : ''; this.heldNameT = performance.now(); }
    if (this.lastHeldName && performance.now() - this.heldNameT < 2500 && !UI.screen) {
      const a = clamp((2500 - (performance.now() - this.heldNameT)) / 500, 0, 1);
      c.globalAlpha = a; this.text(c, this.lastHeldName, W / 2, hbY - (p.survivalLike ? 50 : 30) * s, '#fff', 8 * s, 'center'); c.globalAlpha = 1;
    }
    // actionbar message (e.g. sleeping)
    if (g.actionbar && performance.now() - g.actionbar.t < 3000) this.text(c, g.actionbar.text, W / 2, hbY - 62 * s, '#fff', 8 * s, 'center');
    // effects list
    const effs = Object.keys(p.effects);
    if (effs.length) { let y = 4 * s; for (const id of effs) { const e = p.effects[id]; const secs = e.dur === -1 ? '**:**' : Math.floor(e.dur / 1200) + ':' + String(Math.floor(e.dur / 20) % 60).padStart(2, '0'); this.text(c, EFFECTS[id].name + (e.amp ? ' ' + roman(e.amp + 1) : '') + '  ' + secs, W - 4 * s, y, EFFECTS[id].good ? '#9ff' : '#f99', 7 * s, 'right'); y += 9 * s; } }
    this.drawChat(g, c, s, W, H);
    // FPS / debug
    if (g.showDebug) this.drawDebug(g, c, s, W, H, fr);
    else if (g.settings.showFps) this.text(c, g.fps + ' fps', 3 * s, 3 * s, '#ff8', 7 * s);
    if (g.saving) this.text(c, 'Saving world...', W - 3 * s, H - 10 * s, '#aaa', 6 * s, 'right');
  },
  drawChat(g, c, s, W, H) {
    const open = UI.screen === 'chat';
    const now = performance.now();
    const lines = g.chatLog.filter(m => open || now - m.t < 10000).slice(open ? -20 : -10);
    let y = H - (open ? 28 : 48) * s - lines.length * 9 * s;
    for (const m of lines) {
      const a = open ? 1 : clamp((10000 - (now - m.t)) / 1000, 0, 1);
      c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(2 * s, y, 320 * s, 9 * s);
      this.text(c, m.text, 4 * s, y + s, m.color, 7 * s); c.globalAlpha = 1; y += 9 * s;
    }
  },
  drawDebug(g, c, s, W, H, fr) {
    const p = g.player; const dim = g.dim;
    const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
    const L = dim.getLight(bx, by, bz);
    const facing = ['north (Towards negative Z)', 'west (Towards negative X)', 'south (Towards positive Z)', 'east (Towards positive X)'][Math.round(((p.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 2)) & 3];
    const ft = g.frameTimes; const avg = ft.reduce((a, b) => a + b, 0) / Math.max(1, ft.length); const worst = Math.max(...ft);
    const r = g.renderer;
    const lines = [
      'Minecraft Java 1.21.11 browser recreation (not official)',
      `${g.fps} fps  frame ${avg.toFixed(1)} ms avg / ${worst.toFixed(1)} ms worst`,
      `C: ${r.stats.sections} sections, ${r.stats.drawCalls} draws, ${Math.round(r.stats.tris / 1000)}k tris  E: ${g.entities.length}`,
      `Chunks: ${dim.chunks.size} loaded, ${g.world.outstanding()} pending (${g.world.workerMode}), gen avg ${(g.world.genStats.ms / Math.max(1, g.world.genStats.count)).toFixed(1)} ms`,
      `Mesh: ${(g.meshStats.ms / Math.max(1, g.meshStats.n)).toFixed(2)} ms/section`,
      '',
      `XYZ: ${p.x.toFixed(3)} / ${p.y.toFixed(5)} / ${p.z.toFixed(3)}`,
      `Block: ${bx} ${by} ${bz}  Chunk: ${bx & 15} ${by & 15} ${bz & 15} in ${bx >> 4} ${by >> 4} ${bz >> 4}`,
      `Facing: ${facing} (${((((180 - p.yaw * 180 / Math.PI) % 360) + 540) % 360 - 180).toFixed(1)} / ${(-p.pitch * 180 / Math.PI).toFixed(1)})`,
      `Light: ${L < 0 ? '?' : Math.max(L & 15, (L >> 4))} (${L < 0 ? '?' : (L >> 4)} sky, ${L < 0 ? '?' : (L & 15)} block)`,
      `Biome: minecraft:${dim.biomeAt(bx, bz).name}  Dimension: ${DIM_NAMES[dim.id]}`,
      `Day ${Math.floor(g.world.tickCount / 24000)}, time ${g.world.dayTime}  Weather: ${g.world.weather.thunder && g.world.weather.rain ? 'thunder' : g.world.weather.rain ? 'rain' : 'clear'}`,
      `Seed: ${g.world.seed}  Generator: version ${g.world.genVersion || 1}${(g.world.genVersion || 1) < GEN_VERSION ? ' (kept for this older world)' : ''}`,
      g.saveStatus ? 'Last save: ' + g.saveStatus : '',
    ];
    if (g.lookHit) { const h = g.lookHit; const d = BLOCKS[h.v & ID_MASK]; lines.push('', `Targeted Block: ${h.x}, ${h.y}, ${h.z}`, 'minecraft:' + d.name + (h.v >>> META_SHIFT ? ' [meta=' + (h.v >>> META_SHIFT) + ']' : '')); }
    let y = 3 * s;
    for (const l of lines) { if (l) { c.font = `${(VFont.loaded ? 8 : 7) * s}px ${VFont.loaded ? '"MCPack",' : ''}monospace`; const w = c.measureText(l).width; c.fillStyle = 'rgba(80,80,80,0.55)'; c.fillRect(2 * s, y - s, w + 2 * s, 9 * s); this.text(c, l, 3 * s, y, '#e0e0e0', 7 * s, 'left', false); } y += 9 * s; }
  },
};
function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n); }
