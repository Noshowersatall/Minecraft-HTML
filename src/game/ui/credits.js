// ===== The End Poem and credits: WinScreen =====
// Reads the pack's own texts/end.txt, texts/credits.json and texts/postcredits.txt (nothing is written into this game):
// readPoem replaces PLAYERNAME, swaps the "§f§k§a§b" token for 3-6 obfuscated characters (RandomSource 8124371),
// wraps each paragraph at 256 GUI pixels with the font's own advances and adds an empty line after it, then 8 more;
// readCredits lays out "============" / section / "============" headings, yellow disciplines, gray titles and names
// indented by 11 spaces. render(): the menu background scrolling at half speed, the logo at height + 50, lines every
// 12 pixels from 100 below it, the last line held in the middle, the credits vignette multiplied over everything.
// Scroll speed 0.5 (poem) or 0.75 (credits only) per tick; Space x5, each Ctrl adds x15, Up reverses; Escape or the
// end (scroll past lines + 2 * height + 24) finishes. Music: music.credits.
const MC_COLORS = '000000 0000AA 00AA00 00AAAA AA0000 AA00AA FFAA00 AAAAAA 555555 5555FF 55FF55 55FFFF FF5555 FF55FF FFFF55 FFFFFF'.split(' ').map(h => parseInt(h, 16));
const MCText = {
  adv(cp) { const a = VFont.adv && VFont.adv.get(cp); return a !== undefined ? a : (cp === 32 ? 4 : 6); },
  // split a §-formatted string into runs of one style
  runs(s, base) {
    const out = []; let st = Object.assign({ color: 0xFFFFFF, obf: false, bold: false, italic: false, under: false, strike: false }, base || {}); let cur = '';
    const push = () => { if (cur) out.push({ t: cur, st: Object.assign({}, st) }); cur = ''; };
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '§' && i + 1 < s.length) {
        const k = s[++i].toLowerCase(); push(); const n = '0123456789abcdef'.indexOf(k);
        if (n >= 0) st = { color: MC_COLORS[n], obf: false, bold: false, italic: false, under: false, strike: false };
        else if (k === 'k') st.obf = true; else if (k === 'l') st.bold = true; else if (k === 'o') st.italic = true; else if (k === 'n') st.under = true; else if (k === 'm') st.strike = true;
        else if (k === 'r') st = Object.assign({ color: 0xFFFFFF, obf: false, bold: false, italic: false, under: false, strike: false }, base || {});
        continue;
      }
      cur += c;
    }
    push(); return out;
  },
  width(s) { let w = 0; for (const r of this.runs(s)) for (const ch of r.t) w += this.adv(ch.codePointAt(0)) + (r.st.bold ? 1 : 0); return w; },
  // StringSplitter.splitLines: break at the last space that fits, carrying the formatting onto the next line
  split(s, max) {
    const lines = []; const runs = this.runs(s);
    const chars = []; for (const r of runs) for (const ch of r.t) chars.push({ ch, st: r.st });
    let start = 0;
    while (start < chars.length) {
      let w = 0, i = start, lastSpace = -1;
      for (; i < chars.length; i++) {
        const c = chars[i]; if (c.ch === '\n') break;
        const a = this.adv(c.ch.codePointAt(0)) + (c.st.bold ? 1 : 0);
        if (w + a > max && i > start) break;
        if (c.ch === ' ') lastSpace = i; w += a;
      }
      let end = i, next = i;
      if (i < chars.length && chars[i].ch !== '\n' && lastSpace > start) { end = lastSpace; next = lastSpace + 1; }
      else if (i < chars.length && chars[i].ch === '\n') next = i + 1;
      lines.push(chars.slice(start, end));
      start = next;
    }
    if (!lines.length) lines.push([]);
    return lines.map(l => { const r = []; for (const c of l) { const p = r[r.length - 1]; if (p && p.st === c.st) p.t += c.ch; else r.push({ t: c.ch, st: c.st }); } return r; });
  },
  obfPool: null,
  obfChar(cp) { // FontSet.getRandomGlyph: another glyph of the same width
    if (!this.obfPool) { this.obfPool = new Map(); const src = VFont.adv ? [...VFont.adv.keys()] : []; for (let c = 33; c < 127; c++) if (!src.includes(c)) src.push(c); for (const c of src) { if (c < 33 || c > 0x24F) continue; const a = this.adv(c); if (!this.obfPool.has(a)) this.obfPool.set(a, []); this.obfPool.get(a).push(c); } }
    const l = this.obfPool.get(this.adv(cp)); return l && l.length ? String.fromCodePoint(l[Math.floor(Math.random() * l.length)]) : String.fromCodePoint(cp);
  },
  // Font.drawInBatch with the drop shadow (colour * 0.25, offset one pixel)
  draw(c, runs, x, y, s, shadow = true) {
    const fam = (VFont.loaded ? '"MCPack",' : '') + 'monospace';
    const pass = (dx, dy, sh) => {
      let cx = x;
      for (const r of runs) {
        const col = sh ? ((r.st.color & 0xFCFCFC) >> 2) : r.st.color; c.fillStyle = '#' + col.toString(16).padStart(6, '0');
        c.font = (r.st.italic ? 'italic ' : '') + (8 * s) + 'px ' + fam;
        for (const ch of r.t) {
          const cp = ch.codePointAt(0); const a = this.adv(cp) + (r.st.bold ? 1 : 0); const g = r.st.obf && ch !== ' ' ? this.obfChar(cp) : ch;
          if (ch !== ' ') { c.fillText(g, (cx + dx) * s, (y + dy + 7) * s); if (r.st.bold) c.fillText(g, (cx + dx + 1) * s, (y + dy + 7) * s); }
          if (r.st.under) c.fillRect((cx + dx - 1) * s, (y + dy + 9) * s, (a + 1) * s, s);
          if (r.st.strike) c.fillRect((cx + dx - 1) * s, (y + dy + 3.5) * s, (a + 1) * s, s);
          cx += a;
        }
      }
    };
    if (shadow) pass(1, 1, true); pass(0, 0, false);
  },
  runsWidth(runs) { let w = 0; for (const r of runs) for (const ch of r.t) w += this.adv(ch.codePointAt(0)) + (r.st.bold ? 1 : 0); return w; },
};
const WinScreen = {
  SECTION_HEADING: '§f============', NAME_PREFIX: '           ', OBFUSCATE_TOKEN: '§f§k§a§b',
  texts() { const f = Assets.packFiles; const t = (p) => f && f.get('assets/minecraft/texts/' + p) ? new TextDecoder().decode(f.get('assets/minecraft/texts/' + p)) : null; return { end: t('end.txt'), credits: t('credits.json'), post: t('postcredits.txt') }; },
  build(poem) {
    const lines = []; const centered = new Set(); const T = this.texts();
    const empty = () => lines.push([]);
    const name = (typeof Net !== 'undefined' && Net.active ? Net.name : (Game.instance.settings.playerName || 'Player'));
    const readPoem = (txt) => {
      const r = new JavaRandom(8124371);
      for (let s of txt.replace(/\r/g, '').split('\n')) {
        s = s.replace(/PLAYERNAME/g, name);
        let i; while ((i = s.indexOf(this.OBFUSCATE_TOKEN)) !== -1) s = s.slice(0, i) + '§f§k' + 'XXXXXXXX'.slice(0, r.nextInt(4) + 3) + s.slice(i + this.OBFUSCATE_TOKEN.length);
        for (const l of MCText.split(s, 256)) lines.push(l);
        empty();
      }
      for (let j = 0; j < 8; j++) empty();
    };
    const line = (s, center) => { if (center) centered.add(lines.length); lines.push(MCText.runs(s)); };
    const readCredits = (txt) => {
      let J; try { J = JSON.parse(txt); } catch (e) { return; }
      for (const sec of J) {
        line(this.SECTION_HEADING, true); line('§e' + sec.section, true); line(this.SECTION_HEADING, true); empty(); empty();
        for (const d of sec.disciplines || []) {
          if (d.discipline) { line('§e' + d.discipline, true); empty(); empty(); }
          for (const t of d.titles || []) { line('§7' + t.title, false); for (const n of t.names || []) line('§f' + this.NAME_PREFIX + n, false); empty(); empty(); }
        }
      }
    };
    if (poem && T.end) readPoem(T.end);
    if (T.credits) readCredits(T.credits);
    if (poem && T.post) readPoem(T.post);
    return { lines, centered, total: lines.length * 12 };
  },
  open(g, poem = true, onFinished) {
    const T = this.texts();
    if (!T.end && !T.credits) { // nothing to show without the pack's texts
      g.chat && g.chat('The End Poem and credits come from your Minecraft assets (texts/end.txt); re-import the assets ZIP to see them.');
      if (onFinished) onFinished(); return;
    }
    UI.open('win', { poem, onFinished });
  },
};
UI.scr_win = function (d) {
  const g = this.game(); this.mcScreen = false;
  const W = WinScreen.build(d.poem !== false);
  const st = { scroll: 0, base: d.poem !== false ? 0.5 : 0.75, dir: 1, space: false, ctrl: new Set(), last: performance.now(), done: false };
  st.speed = st.base; d.st = st; d.W = W;
  this.root.innerHTML = ''; this.root.style.display = 'block';
  const cv = el('canvas', { class: 'winscreen' }); cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:50;background:#000;image-rendering:pixelated';
  this.root.append(cv);
  // the vignette is drawn with ZERO, ONE_MINUS_SRC_COLOR: dest * (1 - src) = multiply by the inverted image
  let vig = null; const vsrc = Assets.gui.credits_vignette;
  if (vsrc) { vig = document.createElement('canvas'); vig.width = vsrc.width; vig.height = vsrc.height; const x = vig.getContext('2d'); x.drawImage(vsrc, 0, 0); const id = x.getImageData(0, 0, vig.width, vig.height); for (let i = 0; i < id.data.length; i += 4) { const a = id.data[i + 3] / 255; id.data[i] = 255 - id.data[i] * a; id.data[i + 1] = 255 - id.data[i + 1] * a; id.data[i + 2] = 255 - id.data[i + 2] * a; id.data[i + 3] = 255; } x.putImageData(id, 0, 0); }
  const finish = () => { if (st.done) return; st.done = true; if (UI.screen === 'win') UI.close(); if (d.onFinished) d.onFinished(); };
  d.finish = finish;
  const frame = (now) => {
    if (UI.screen !== 'win' || UI.data !== d || st.done) return;
    const dpr = window.devicePixelRatio || 1; const pw = Math.floor(window.innerWidth * dpr), ph = Math.floor(window.innerHeight * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    GUI.compute(g.settings.guiScale); const s = Math.max(1, Math.round(pw / GUI.W)); const w = Math.floor(pw / s), h = Math.floor(ph / s);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0);
    // render(): scroll advances by the frame's partial ticks
    const dt = Math.min(1, (now - st.last) / 1000); st.last = now; st.scroll = Math.max(0, st.scroll + dt * 20 * st.speed);
    if (st.scroll > W.total + h + h + 24) { finish(); return; }
    c.fillStyle = '#000'; c.fillRect(0, 0, pw, ph);
    // renderMenuBackground: the menu background texture, its v offset scroll * 0.5
    const mb = Assets.gui.menu_background;
    if (mb) { const ts = 32 * s; const off = ((st.scroll * 0.5) % 32) * s; for (let y = -off; y < ph; y += ts) for (let x = 0; x < pw; x += ts) c.drawImage(mb, Math.floor(x), Math.floor(y), ts, ts); }
    c.save(); const f = -st.scroll; const i = Math.floor(w / 2) - 128; const j = h + 50;
    // LogoRenderer.renderLogo
    const logo = Assets.gui.logo, ed = Assets.gui.logo_edition; const ly = j + f;
    if (logo) c.drawImage(logo, 0, 0, logo.width, logo.width * 44 / 256, (Math.floor(w / 2) - 128) * s, ly * s, 256 * s, 44 * s);
    if (ed) c.drawImage(ed, 0, 0, ed.width, ed.width * 14 / 128, (Math.floor(w / 2) - 64) * s, (ly + 44 - 7) * s, 128 * s, 14 * s);
    let k = j + 100; let shift = 0;
    for (let l = 0; l < W.lines.length; l++) {
      if (l === W.lines.length - 1) { const f1 = k + f - (h / 2 - 6); if (f1 < 0) shift = -f1; }
      const yy = k + f + shift;
      if (k + f + 12 + 8 > 0 && k + f < h) {
        const runs = W.lines[l];
        if (W.centered.has(l)) MCText.draw(c, runs, i + 128 - Math.floor(MCText.runsWidth(runs) / 2), yy, s);
        else MCText.draw(c, runs, i, yy, s);
      }
      k += 12;
    }
    c.restore();
    if (vig) { c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true; c.drawImage(vig, 0, 0, pw, ph); c.globalCompositeOperation = 'source-over'; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
(function () {
  const pg = UI.pausesGame; UI.pausesGame = function () { if (this.screen === 'win') return !(typeof Net !== 'undefined' && Net.active && Net.role === 'host'); return pg.call(this); };
  const hk = UI.handleKey;
  UI.handleKey = function (e, down) {
    if (this.screen !== 'win') return hk.call(this, e, down);
    const st = this.data && this.data.st; if (!st) return true;
    const code = e.code;
    if (down) { if (code === 'Escape') { this.data.finish(); e.preventDefault(); return true; } if (code === 'ArrowUp') st.dir = -1; else if (code === 'ControlLeft' || code === 'ControlRight') st.ctrl.add(code); else if (code === 'Space') st.space = true; }
    else { if (code === 'ArrowUp') st.dir = 1; if (code === 'Space') st.space = false; else if (code === 'ControlLeft' || code === 'ControlRight') st.ctrl.delete(code); }
    st.speed = st.space ? st.base * (5 + st.ctrl.size * 15) * st.dir : st.base * st.dir;
    e.preventDefault(); return true;
  };
  // Minecraft.getSituationalMusic: the credits screen plays music.credits
  const mn = Sound.prototype.musicNeeded;
  Sound.prototype.musicNeeded = function () { const s = mn.call(this); if (this.vjson && this.vjson['music.credits']) for (const e of this.vEntries('music.credits')) s.add(e.path); return s; };
  const ms = Sound.prototype.musicSituation;
  Sound.prototype.musicSituation = function () { if (UI.screen === 'win' && this.vjson && this.vjson['music.credits']) return { id: 'music.credits', min: 0, max: 0, replace: true }; return ms.call(this); };
  // Options > Credits & Attribution > Credits rolls the credits without the poem
  const cb = SCREENS.credits.build;
  SCREENS.credits.build = function (c, d) {
    cb.call(this, c, d);
    const cx = Math.floor(c.W / 2);
    c.button(cx + 104, c.H - 27, 50, 20, 'Credits', () => { const back = () => UI.open('credits', d); WinScreen.open(Game.instance, false, back); }, { tooltip: 'Roll the Minecraft credits from your assets' });
  };
  // the credits roll once per player: after that the exit portal goes straight home
  const pd = Game.prototype.playerData;
  Game.prototype.playerData = function () { const o = pd.call(this); if (this.player.seenCredits) o.seenCredits = true; return o; };
  const lpd = Game.prototype.loadPlayerData;
  Game.prototype.loadPlayerData = function (p, d) { const r = lpd.call(this, p, d); p.seenCredits = !!(d && d.seenCredits); return r; };
})();
// pack: keep the credits texts and the vignette; embed the End music in exported files
Assets.PACK_KEEP = new RegExp(Assets.PACK_KEEP.source.replace('texts\\/splashes\\.txt', 'texts\\/(splashes|end|postcredits)\\.txt|texts\\/credits\\.json'));
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const r = await ap.call(this, g, files);
    try { const p = 'assets/minecraft/textures/misc/credits_vignette.png'; if (files.has(p)) this.gui.credits_vignette = await this.decodePNG(files.get(p)); } catch (e) { console.warn('credits vignette', e); }
    return r;
  };
  const MUSIC_EMBED = ['music.credits', 'music.end', 'music.dragon'];
  const sb = Assets.soundBankHTML;
  Assets.soundBankHTML = async function (g) {
    let html = await sb.call(this, g); const S = g.sound; const M = S.music;
    if (!S.vjson || !M) return html;
    const parts = []; const f = []; let off = 0;
    for (const id of MUSIC_EMBED.concat(Object.keys(S.vjson).filter(k => k.startsWith('music_disc.')))) for (const e of S.vjson[id] ? S.vEntries(id) : []) { // the 21 records too (batch 13)
      const b = M.files.get(e.path); if (!b || f.some(x => x[0] === e.path)) continue;
      const u = new Uint8Array(await (b.arrayBuffer ? b.arrayBuffer() : new Response(b).arrayBuffer()));
      let bin = ''; for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      const t = btoa(bin); parts.push(t); f.push([e.path, off, t.length]); off += t.length;
    }
    if (f.length) html += '<script type="application/json" id="embedded-music-index">' + JSON.stringify(f) + '<\/script><script type="text/plain" id="embedded-music">' + parts.join('') + '<\/script>';
    return html;
  };
  const les = Assets.loadEmbeddedSounds;
  Assets.loadEmbeddedSounds = function (g) {
    const r = les.call(this, g);
    try {
      const ie = document.getElementById('embedded-music-index'), de = document.getElementById('embedded-music');
      if (ie && de) {
        const idx = JSON.parse(ie.textContent); let text = null;
        for (const [p, a, n] of idx) {
          if (g.sound.music && g.sound.music.files.has(p)) continue;
          if (text === null) text = de.textContent;
          const bin = atob(text.substr(a, n)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          g.sound.addMusic(p, new Blob([u], { type: 'audio/ogg' }));
        }
      }
    } catch (e) { console.warn('embedded music', e); }
    return r;
  };
  // the head of an exported file is cut before the embedded blocks; the music block sits with them
})();
