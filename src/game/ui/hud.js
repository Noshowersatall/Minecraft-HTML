// ===== In-game HUD laid out like the Java client's Gui (hotbar, hearts, food, armor, air, XP, effects, item name, subtitles) =====
function itemName(id, stack) {
  if (stack && stack.name) return stack.name;
  const it = ITEMS[id]; const b = it && it.block && BLOCK_BY_NAME[it.block];
  const k1 = (b && !it.flat ? 'block.minecraft.' : 'item.minecraft.') + id; let t = Tr(k1); if (t !== k1) return t;
  const k2 = 'block.minecraft.' + id; t = Tr(k2); if (t !== k2) return t;
  const k3 = 'item.minecraft.' + id; t = Tr(k3); if (t !== k3) return t;
  return it ? it.name : id;
}
const HUDX = {
  spr(key) { return Assets.gui[key] || null; },
  heartState: { last: 20, blinkUntil: 0, display: 20 },
  vig: { b: 0, cache: new Map() },
  subtitles: [],
  draw(g, fr, partial) {
    const c = g.hctx, W = g.hud.width, H = g.hud.height; const p = g.player; const s = g.settings;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
    const k = GUI.vs; const GW = Math.ceil(W / k), GH = Math.ceil(H / k); // GUI-pixel canvas size
    c.setTransform(k, 0, 0, k, 0, 0);
    const R = (img, x, y, w, h, sx, sy, sw, sh) => { if (!img) return false; if (sx === undefined) c.drawImage(img, x, y, w, h); else c.drawImage(img, sx, sy, sw, sh, x, y, w, h); return true; };
    const ex = (key, x, y, w, h) => R(this.spr(key), x, y, w, h);
    // screen overlays
    if (s.vignette && fr.dim === 0) this.vignette(c, g, GW, GH);
    if (this.frost) this.frost(c, g, GW, GH);
    if (fr.underwater) { c.fillStyle = 'rgba(20,40,120,0.18)'; c.fillRect(0, 0, GW, GH); }
    if (p.eyeInLava && !g.thirdPerson) { c.fillStyle = 'rgba(200,60,0,0.6)'; c.fillRect(0, 0, GW, GH); }
    if (p.portalTime > 0) { c.fillStyle = `rgba(120,40,200,${Math.min(0.75, p.portalTime / 80) * (s.screenEffectScale ?? 1)})`; c.fillRect(0, 0, GW, GH); }
    if (g.hurtFlash > 0) { const gr = c.createRadialGradient(GW / 2, GH / 2, Math.min(GW, GH) * 0.3, GW / 2, GH / 2, Math.max(GW, GH) * 0.7); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,0,0,${g.hurtFlash / 30})`); c.fillStyle = gr; c.fillRect(0, 0, GW, GH); }
    if (p.fireTicks > 0 && !p.effects.fire_resistance && !g.thirdPerson && !p.creative) { c.fillStyle = 'rgba(255,120,0,0.18)'; c.fillRect(0, GH * 0.6, GW, GH * 0.4); }
    if (g.sleeping) { c.fillStyle = `rgba(0,0,0,${Math.min(1, g.sleeping.t / 100)})`; c.fillRect(0, 0, GW, GH); }
    if (g.world.lightningFlash > 0 && fr.dim === 0 && !s.hideLightningFlash) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, GW, GH); }
    if (g.hideHud) { this.chat(g, c, GW, GH); return; }
    const cx = Math.floor(GW / 2);
    // crosshair (inverted colour like ONE_MINUS_DST_COLOR) + attack indicator
    const as = p.attackStrength(partial);
    if ((!UI.screen || UI.screen === 'chat') && !(g.showDebug && !s.reducedDebugInfo && false)) {
      c.globalCompositeOperation = 'difference';
      if (!ex('hud/crosshair', cx - 7, Math.floor(GH / 2) - 7, 15, 15) && !R(Assets.gui.crosshair, cx - 7, Math.floor(GH / 2) - 7, 15, 15)) { c.fillStyle = '#fff'; c.fillRect(cx - 4, Math.floor(GH / 2), 9, 1); c.fillRect(cx, Math.floor(GH / 2) - 4, 1, 9); }
      c.globalCompositeOperation = 'source-over';
      if (s.attackIndicator === 'crosshair' && !p.creative) {
        const yy = Math.floor(GH / 2) - 7 + 16, xx = cx - 8;
        const target = g.lookEntity && g.lookEntity.isMob && !g.lookEntity.dead;
        if (as >= 1 && target) ex('hud/crosshair_attack_indicator_full', xx, yy, 16, 16);
        else if (as < 1) { if (!ex('hud/crosshair_attack_indicator_background', xx, yy, 16, 4)) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(xx, yy, 16, 2); } const w = Math.floor(as * 17); const pr = this.spr('hud/crosshair_attack_indicator_progress'); if (pr && w > 0) c.drawImage(pr, 0, 0, w * pr.width / 16, pr.height, xx, yy, w, 4); else if (!pr) { c.fillStyle = '#ddd'; c.fillRect(xx, yy, 16 * as, 2); } }
      }
    }
    // hotbar
    const hx = cx - 91, hy = GH - 22;
    if (!p.spectator) {
      if (!ex('hud/hotbar', hx, hy, 182, 22) && !R(Assets.gui.hotbar, hx, hy, 182, 22)) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(hx, hy, 182, 22); }
      if (!ex('hud/hotbar_selection', hx - 1 + p.selected * 20, hy - 1, 24, 23) && !R(Assets.gui.hotbar_selection, hx - 1 + p.selected * 20, hy - 1, 24, 24)) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(hx + p.selected * 20, hy, 22, 22); }
      if (p.offhand) { if (!ex('hud/hotbar_offhand_left', hx - 29, hy - 1, 29, 24)) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(hx - 29, hy, 22, 22); } }
      for (let i = 0; i < 9; i++) this.item(c, p.inv[i], hx + i * 20 + 3, hy + 3);
      if (p.offhand) this.item(c, p.offhand, hx - 26, hy + 3);
      if (s.attackIndicator === 'hotbar' && as < 1 && !p.creative) { const ax = cx + 91 + 6, ay = GH - 20; if (ex('hud/hotbar_attack_indicator_background', ax, ay, 18, 18)) { const pr = this.spr('hud/hotbar_attack_indicator_progress'); const h = Math.floor(as * 19); if (pr && h > 0) c.drawImage(pr, 0, pr.height - h * pr.height / 18, pr.width, h * pr.height / 18, ax, ay + 18 - h, 18, h); } }
    }
    // status bars (Gui.renderPlayerHealth)
    if (p.survivalLike) {
      // experience bar
      const xb = this.spr('hud/experience_bar_background'), xp = this.spr('hud/experience_bar_progress'); const yb = GH - 32 + 3;
      if (xb) { c.drawImage(xb, hx, yb, 182, 5); const w = Math.floor(p.xpProgress * 183); if (xp && w > 0) c.drawImage(xp, 0, 0, w * xp.width / 182, xp.height, hx, yb, w, 5); }
      else { c.fillStyle = '#000'; c.fillRect(hx, yb, 182, 5); c.fillStyle = '#80ff20'; c.fillRect(hx + 1, yb + 1, 180 * p.xpProgress, 3); }
      if (p.xpLevel > 0) { const t = String(p.xpLevel); const tx = cx, ty = GH - 31 - 4; this.font(c); c.textAlign = 'center'; c.fillStyle = '#000'; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.fillText(t, tx + ox, ty + oy); c.fillStyle = '#80ff20'; c.fillText(t, tx, ty); c.textAlign = 'left'; }
      this.hearts(c, g, p, hx, GH - 39);
      // food
      const hungry = !!p.effects.hunger; const tick = g.world.tickCount;
      for (let i = 0; i < (this.hideFood ? 0 : 10); i++) {
        let y = GH - 39; const x = cx + 91 - i * 8 - 9;
        if (p.saturation <= 0 && tick % (p.food * 3 + 1) === 0) y += Math.floor(Math.random() * 3) - 1;
        const suf = hungry ? '_hunger' : '';
        if (!ex('hud/food_empty' + suf, x, y, 9, 9)) R(HUD.sprite('foodEmpty'), x, y, 9, 9);
        if (i * 2 + 1 < p.food) { if (!ex('hud/food_full' + suf, x, y, 9, 9)) R(HUD.sprite('food'), x, y, 9, 9); }
        else if (i * 2 + 1 === p.food) { if (!ex('hud/food_half' + suf, x, y, 9, 9)) { c.save(); c.beginPath(); c.rect(x + 4.5, y, 4.5, 9); c.clip(); R(HUD.sprite('food'), x, y, 9, 9); c.restore(); } }
      }
      // air
      const maxAir = 300;
      if (p.eyeInWater || p.air < maxAir) {
        const full = Math.ceil((p.air - 2) * 10 / maxAir), part = Math.ceil(p.air * 10 / maxAir) - full; const y = GH - 39 - 10;
        for (let i = 0; i < 10; i++) { const x = cx + 91 - i * 8 - 9; if (i < full) { if (!ex('hud/air', x, y, 9, 9)) R(HUD.sprite('bubble', { B: '#3a8ae0', W: '#fff' }), x, y, 9, 9); } else if (i < full + part) { if (!ex('hud/air_bursting', x, y, 9, 9)) R(HUD.sprite('bubble', { B: '#8ab0e0', W: '#fff' }), x, y, 9, 9); } else ex('hud/air_empty', x, y, 9, 9); }
      }
    }
    // selected item name (Gui.renderSelectedItemName)
    const held = p.heldStack(); const key = held ? held.id + '|' + (held.name || '') : '';
    if (key !== this.lastHeldKey) { this.lastHeldKey = key; this.heldNameT = performance.now(); this.heldName = held ? itemName(held.id, held) : ''; this.heldEnch = !!(held && (held.ench || held.stored)); }
    if (this.heldName && !UI.screen) {
      const left = 2000 - (performance.now() - this.heldNameT); // 40 ticks
      if (left > 0) { const a = Math.min(1, left / 500); let y = GH - 59; if (!p.survivalLike) y += 14; this.text(c, this.heldName, cx, y, this.heldEnch ? '#55ffff' : '#ffffff', 'center', a, s.textBackground === 'everywhere'); }
    }
    if (g.actionbar && performance.now() - g.actionbar.t < 3000) this.text(c, g.actionbar.text, cx, GH - 68, '#ffffff', 'center');
    // status effects (Gui.renderEffects)
    this.effects(c, p, GW);
    this.chat(g, c, GW, GH);
    if (s.showSubtitles) this.drawSubtitles(c, g, GW, GH);
    // debug overlay / fps
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (g.showDebug) HUD.drawDebug(g, c, k, W, H, fr);
    else if (s.showFps) HUD.text(c, g.fps + ' fps', 3 * k, 3 * k, '#ff8', 8 * k);
    c.setTransform(k, 0, 0, k, 0, 0);
    if (g.saving && s.autosaveIndicator) this.text(c, Tr('menu.savingLevel') + '...', GW - 3, GH - 12, '#aaaaaa', 'right');
    c.setTransform(1, 0, 0, 1, 0, 0);
  },
  font(c) { c.font = `8px ${VFont.loaded ? '"MCPack",' : ''}"Minecraft","Monocraft","Courier New",monospace`; c.textBaseline = 'top'; },
  // drawString with the vanilla shadow (colour * 0.25, offset 1)
  text(c, s, x, y, col, align, alpha = 1, bg) {
    this.font(c); c.textAlign = align || 'left'; c.globalAlpha = alpha;
    if (bg) { const w = c.measureText(s).width; const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; c.fillStyle = `rgba(0,0,0,${Game.instance.settings.textBgOpacity ?? 0.5})`; c.fillRect(bx - 2, y - 2, w + 4, 12); }
    c.fillStyle = shadowOf(col || '#fff'); c.fillText(s, x + 1, y + 1); c.fillStyle = col || '#fff'; c.fillText(s, x, y);
    c.globalAlpha = 1; c.textAlign = 'left';
  },
  // GuiGraphics.renderItem + renderItemDecorations
  item(c, st, x, y) {
    if (!st) return; c.imageSmoothingEnabled = false; c.drawImage(Icons.forStack ? Icons.forStack(st) : Icons.get(st.id), x, y, 16, 16);
    const d = ITEMS[st.id];
    if (d && d.durability && st.damage > 0) {
      const f = 1 - st.damage / d.durability; const w = Math.round(13 * f); const hue = Math.max(0, f) / 3;
      c.fillStyle = '#000'; c.fillRect(x + 2, y + 13, 13, 2); c.fillStyle = `hsl(${hue * 360},100%,50%)`; c.fillRect(x + 2, y + 13, w, 1);
    }
    if (st.count > 1) { this.font(c); c.textAlign = 'right'; const t = String(st.count); c.fillStyle = '#3f3f3f'; c.fillText(t, x + 19 - 2 + 1, y + 6 + 3 + 1); c.fillStyle = '#fff'; c.fillText(t, x + 19 - 2, y + 6 + 3); c.textAlign = 'left'; }
  },
  hearts(c, g, p, left, top) {
    const st = this.heartState; const now = performance.now(); const hp = Math.ceil(p.health);
    if (hp < st.last && p.invuln > 0) { st.blinkUntil = now + 1000; } else if (hp > st.last && p.invuln > 0) st.blinkUntil = now + 500;
    if (now > st.blinkUntil) st.display = hp; st.last = hp;
    const blink = now < st.blinkUntil && Math.floor((st.blinkUntil - now) / 150) % 2 === 1;
    const maxH = p.maxHealth(), ab = Math.ceil(p.absorption || 0); const hearts = Math.ceil(maxH / 2), abH = Math.ceil(ab / 2);
    const rows = Math.ceil((maxH + ab) / 2 / 10); const rowH = Math.max(10 - (rows - 2), 3);
    const hard = !!(g.world && g.world.meta.hardcore); const H_ = hard ? 'hardcore_' : '';
    const type = p.effects.poison ? 'poisoned_' : p.effects.wither ? 'withered_' : (p.frozen ? 'frozen_' : '');
    const regen = p.effects.regeneration ? g.world.tickCount % Math.ceil(maxH + 5) : -1;
    for (let i = hearts + abH - 1; i >= 0; i--) {
      const row = Math.floor(i / 10), col = i % 10; const x = left + col * 8; let y = top - row * rowH;
      if (hp + ab <= 4) y += Math.floor(Math.random() * 2);
      if (i < hearts && i === regen) y -= 2;
      const cont = 'hud/heart/container' + (hard ? '_hardcore' : '') + (blink ? '_blinking' : '');
      if (!this.spr(cont)) { R0(c, HUD.sprite('heartEmpty'), x, y); } else c.drawImage(this.spr(cont), x, y, 9, 9);
      if (i >= hearts) { const a = (i - hearts) * 2; if (a < ab) { const half = a + 1 === ab; const k2 = 'hud/heart/absorbing_' + H_ + (half ? 'half' : 'full'); if (this.spr(k2)) c.drawImage(this.spr(k2), x, y, 9, 9); else R0(c, HUD.sprite(half ? 'heartHalf' : 'heart', { R: '#e8c020', W: '#fff0a0' }), x, y); } continue; }
      const v = i * 2;
      if (blink && v < st.display) { const half = v + 1 === st.display; const kb = 'hud/heart/' + type + H_ + (half ? 'half' : 'full') + '_blinking'; if (this.spr(kb)) c.drawImage(this.spr(kb), x, y, 9, 9); }
      if (v < hp) { const half = v + 1 === hp; const kf = 'hud/heart/' + (type || '') + H_ + (half ? 'half' : 'full'); const kk = type || hard ? kf : 'hud/heart/' + (half ? 'half' : 'full');
        if (this.spr(kk)) c.drawImage(this.spr(kk), x, y, 9, 9); else R0(c, HUD.sprite(half ? 'heartHalf' : 'heart', p.effects.poison ? { R: '#8a9a20', W: '#c8d870' } : p.effects.wither ? { R: '#2a2a2a', W: '#5a5a5a' } : null), x, y); }
    }
    // armor row above the hearts
    const [ap] = p.armorPoints();
    if (ap > 0) { const y = top - (rows - 1) * rowH - 10; for (let i = 0; i < 10; i++) { const x = left + i * 8; const kk = i * 2 + 1 < ap ? 'hud/armor_full' : i * 2 + 1 === ap ? 'hud/armor_half' : 'hud/armor_empty'; if (this.spr(kk)) c.drawImage(this.spr(kk), x, y, 9, 9); else R0(c, HUD.sprite(i * 2 + 1 < ap ? 'armor' : i * 2 + 1 === ap ? 'armorHalf' : 'armorEmpty'), x, y); } }
    function R0(c2, img, x, y) { if (img) c2.drawImage(img, x, y, 9, 9); }
  },
  effects(c, p, GW) {
    const ids = Object.keys(p.effects).filter(id => EFFECTS[id] && !EFFECTS[id].instant); if (!ids.length) return;
    let good = 0, bad = 0; const fx = this.spr('eff_speed') ? 1 : 0;
    for (const id of ids) {
      const e = p.effects[id]; const ben = !!EFFECTS[id].good; let x = GW, y = 1;
      if (ben) { good++; x -= 25 * good; } else { bad++; x -= 25 * bad; y += 26; }
      const bg = this.spr(e.ambient ? 'hud/effect_background_ambient' : 'hud/effect_background');
      if (bg) c.drawImage(bg, x, y, 24, 24); else { c.fillStyle = 'rgba(40,40,40,0.8)'; c.fillRect(x, y, 24, 24); }
      let a = 1; if (e.dur !== -1 && e.dur <= 200) { const f = 10 - Math.floor(e.dur / 20); a = clamp(e.dur / 10 / 5 * 0.5, 0, 0.5) + Math.cos(e.dur * Math.PI / 5) * clamp(f / 10 * 0.25, 0, 0.25); }
      const ic = this.spr('eff_' + id); c.globalAlpha = a;
      if (ic) c.drawImage(ic, x + 3, y + 3, 18, 18); else { this.font(c); c.fillStyle = ben ? '#7fd' : '#f77'; c.fillText(EFFECTS[id].name.slice(0, 2), x + 5, y + 8); }
      c.globalAlpha = 1;
    }
  },
  vignette(c, g, GW, GH) {
    const img = this.spr('vignette'); if (!img) return;
    const p = g.player; const L = g.dim.getLight(Math.floor(p.x), Math.floor(p.y + p.eyeHeight()), Math.floor(p.z)); const sky = L < 0 ? 15 : Math.max(0, (L >> 4) - g.world.skyDarken());
    const bright = Math.max(L < 0 ? 15 : L & 15, sky) / 15; const target = clamp(1 - bright, 0, 1);
    this.vig.b += (target - this.vig.b) * 0.01; const f = Math.round(this.vig.b * 20) / 20; if (f <= 0) return;
    let im = this.vig.cache.get(f);
    // vanilla blends the texture with (ZERO, ONE_MINUS_SRC_COLOR): world * (1 - texel * f). The HUD is a separate transparent
    // canvas above the world, so a 'multiply' there has nothing to multiply with and painted an opaque white sheet over the
    // game. The same darkening is a black overlay whose alpha is texel * f.
    if (!im) { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, cv.width, cv.height); for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3 * (d.data[i + 3] / 255); d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; d.data[i + 3] = Math.round(v * f); } x.putImageData(d, 0, 0); im = cv; this.vig.cache.set(f, im); }
    c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, GW, GH); c.imageSmoothingEnabled = false;
  },
  // ChatComponent: width/scale/opacity/line spacing/heights from Chat Settings
  chat(g, c, GW, GH) {
    const s = g.settings; if (s.chatVisibility === 'hidden') return;
    const open = UI.screen === 'chat'; const now = performance.now();
    const scale = s.chatScale ?? 1; if (scale <= 0) return;
    const width = Math.floor((s.chatWidth ?? 1) * 280 + 40); const lineH = Math.floor(9 * ((s.chatLineSpacing ?? 0) + 1));
    const maxH = Math.floor(((open ? s.chatHeightFocused ?? 1 : s.chatHeightUnfocused ?? 0.4436) * 160 + 20));
    const maxLines = Math.max(1, Math.floor(maxH / lineH));
    let msgs = g.chatLog; if (s.chatVisibility === 'system') msgs = msgs.filter(m => !/^<[^>]+> /.test(m.text));
    const lines = msgs.filter(m => open || now - m.t < 10000).slice(-maxLines);
    c.save(); c.translate(4, GH - 40); c.scale(scale, scale);
    let y = -lines.length * lineH;
    this.font(c);
    for (const m of lines) {
      const age = (now - m.t) / 50; let a = open ? 1 : clamp((1 - age / 200) * 10, 0, 1); a = a * a;
      const op = (s.chatOpacity ?? 1) * 0.9 + 0.1; const bgA = (s.textBgOpacity ?? 0.5) * a;
      if (a * op > 0.01) {
        c.globalAlpha = 1; c.fillStyle = `rgba(0,0,0,${bgA})`; c.fillRect(-4, y, width + 8, lineH);
        c.globalAlpha = a * op; const col = s.chatColors === false ? '#ffffff' : (m.color || '#ffffff');
        if (m.parts) { let x = 0; for (const [t, pc] of m.parts) { const cc = s.chatColors === false ? '#ffffff' : pc; c.fillStyle = shadowOf(cc); c.fillText(t, x + 1, y + (lineH - 8) / 2 + 1); c.fillStyle = cc; c.fillText(t, x, y + (lineH - 8) / 2); x += c.measureText(t).width; } }
        else { c.fillStyle = shadowOf(col); c.fillText(m.text, 1, y + (lineH - 8) / 2 + 1); c.fillStyle = col; c.fillText(m.text, 0, y + (lineH - 8) / 2); }
      }
      y += lineH;
    }
    c.restore(); c.globalAlpha = 1;
  },
  // SubtitleOverlay (Closed Captions): bottom-right, arrows point to the sound
  addSubtitle(text, pos) { const now = performance.now(); const e = this.subtitles.find(x => x.text === text); if (e) { e.t = now; e.pos = pos; } else this.subtitles.push({ text, pos, t: now }); },
  drawSubtitles(c, g, GW, GH) {
    const now = performance.now(); this.subtitles = this.subtitles.filter(x => now - x.t < 3000); if (!this.subtitles.length) return;
    this.font(c); let w = 0; for (const x of this.subtitles) w = Math.max(w, c.measureText(x.text).width); w += 2 + 6 + 6 + 2;
    const p = g.player; let i = 0;
    for (const sub of this.subtitles.slice().reverse()) {
      const y = GH - 35 - i * 10; const x0 = GW - w - 2; const a = clamp(1 - (now - sub.t) / 3000 + 0.25, 0, 1);
      c.fillStyle = `rgba(0,0,0,${0.8 * (g.settings.textBgOpacity ?? 0.5) * 2 * a})`; c.fillRect(x0, y - 1, w, 10);
      let arrowL = '', arrowR = '';
      if (sub.pos && p) { const dx = sub.pos[0] - p.x, dz = sub.pos[2] - p.z; const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); const side = (dx * rx + dz * rz) / Math.max(0.5, Math.hypot(dx, dz)); if (side > 0.5) arrowR = '>'; else if (side < -0.5) arrowL = '<'; }
      const gray = Math.round(255 * a); const col = `rgb(${gray},${gray},${gray})`;
      c.fillStyle = col; c.textAlign = 'center'; c.fillText(sub.text, x0 + w / 2, y); c.textAlign = 'left';
      if (arrowL) c.fillText(arrowL, x0 + 1, y); if (arrowR) { c.textAlign = 'right'; c.fillText(arrowR, x0 + w - 1, y); c.textAlign = 'left'; }
      i++;
    }
  },
};
HUD.draw = function (g, fr, partial) { return HUDX.draw(g, fr, partial); };
HUD.drawChat = function (g, c) { };
// subtitles come from sounds.json "subtitle" keys
