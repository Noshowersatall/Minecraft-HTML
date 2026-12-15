// ===== Sound: imported OGG files (from the user's own assets) with synthesized fallbacks =====
const SOUND_EVENTS = {
  dig_stone: ['dig/stone', 4], dig_wood: ['dig/wood', 4], dig_grass: ['dig/grass', 4], dig_gravel: ['dig/gravel', 4], dig_sand: ['dig/sand', 4], dig_cloth: ['dig/cloth', 4], dig_snow: ['dig/snow', 4], dig_glass: ['random/glass', 3],
  dig_metal: ['dig/stone', 4], dig_deepslate: ['block/deepslate/break', 4, 'dig/stone'], dig_netherrack: ['block/netherrack/break', 6, 'dig/stone'],
  step_stone: ['step/stone', 6], step_wood: ['step/wood', 6], step_grass: ['step/grass', 6], step_gravel: ['step/gravel', 4], step_sand: ['step/sand', 5], step_cloth: ['step/cloth', 4], step_snow: ['step/snow', 4], step_glass: ['step/stone', 6], step_metal: ['step/stone', 6], step_deepslate: ['block/deepslate/step', 6, 'step/stone'], step_netherrack: ['block/netherrack/step', 6, 'step/stone'],
  hurt: ['damage/hit', 3], fall_small: ['damage/fallsmall', 0], fall_big: ['damage/fallbig', 0], pop: ['random/pop', 0], levelup: ['random/levelup', 0], xp: ['random/orb', 0], click: ['random/click', 0],
  door_open: ['random/door_open', 0, 'block/wooden_door/open'], door_close: ['random/door_close', 0, 'block/wooden_door/close'], explode: ['random/explode', 4], fuse: ['random/fuse', 0], fizz: ['random/fizz', 0], bow: ['random/bow', 0], arrow_hit: ['random/bowhit', 4],
  break: ['random/break', 0], eat: ['random/eat', 3], burp: ['random/burp', 0], drink: ['random/drink', 0], splash: ['liquid/splash', 0], swim: ['liquid/swim', 4], thunder: ['ambient/weather/thunder', 3], rain: ['ambient/weather/rain', 4],
  piston_out: ['tile/piston/out', 0], piston_in: ['tile/piston/in', 0], chest_open: ['block/chest/open', 0], chest_close: ['block/chest/close', 0], portal: ['portal/portal', 0], travel: ['portal/travel', 0], ignite: ['fire/ignite', 0], extinguish: ['random/fizz', 0], fire: ['fire/fire', 0], gate_open: ['block/fence_gate/open', 2, 'random/door_open'], gate_close: ['block/fence_gate/close', 3, 'random/door_close'], iron_door_open: ['block/iron_door/open', 4, 'random/door_open'], iron_door_close: ['block/iron_door/close', 4, 'random/door_close'],
  pig_say: ['mob/pig/say', 3], pig_hurt: ['mob/pig/say', 3], pig_death: ['mob/pig/death', 0], cow_say: ['mob/cow/say', 4], cow_hurt: ['mob/cow/hurt', 3], cow_death: ['mob/cow/hurt', 3],
  sheep_say: ['mob/sheep/say', 3], sheep_hurt: ['mob/sheep/say', 3], sheep_death: ['mob/sheep/say', 3], chicken_say: ['mob/chicken/say', 3], chicken_hurt: ['mob/chicken/hurt', 2], chicken_death: ['mob/chicken/hurt', 2],
  zombie_say: ['mob/zombie/say', 3], zombie_hurt: ['mob/zombie/hurt', 2], zombie_death: ['mob/zombie/death', 0], skeleton_say: ['mob/skeleton/say', 3], skeleton_hurt: ['mob/skeleton/hurt', 4], skeleton_death: ['mob/skeleton/death', 0],
  creeper_say: ['mob/creeper/say', 4], creeper_hurt: ['mob/creeper/say', 4], creeper_death: ['mob/creeper/death', 0], spider_say: ['mob/spider/say', 4], spider_hurt: ['mob/spider/say', 4], spider_death: ['mob/spider/death', 0],
  enderman_say: ['mob/endermen/idle', 5], enderman_hurt: ['mob/endermen/hit', 4], enderman_death: ['mob/endermen/death', 0], enderman_scream: ['mob/endermen/scream', 4], enderman_portal: ['mob/endermen/portal', 0],
  slime_say: ['mob/slime/small', 5], slime_hurt: ['mob/slime/small', 5], slime_death: ['mob/slime/small', 5], slime_jump: ['mob/slime/big', 4],
  witch_say: ['mob/witch/ambient', 5], witch_hurt: ['mob/witch/hurt', 3], witch_death: ['mob/witch/death', 3], witch_throw: ['mob/witch/throw', 3], witch_drink: ['mob/witch/drink', 4],
  drowned_say: ['mob/drowned/ambient', 4, 'mob/zombie/say'], drowned_hurt: ['mob/drowned/hurt', 3, 'mob/zombie/hurt'], drowned_death: ['mob/drowned/death', 2, 'mob/zombie/death'],
  pearl_throw: ['random/bow', 0], anvil_use: ['random/anvil_use', 0], anvil_land: ['random/anvil_land', 0], anvil_break: ['random/anvil_break', 0], glass_break: ['random/glass', 3], throw: ['random/bow', 0],
  button: ['random/click', 0], shear: ['mob/sheep/shear', 0], hoe: ['item/hoe/till', 4, 'step/gravel'], bucket_fill: ['item/bucket/fill', 3, 'liquid/splash'], bucket_empty: ['item/bucket/empty', 3, 'liquid/splash'],
};
// Sound categories (SoundSource) and the settings key holding each one's volume
const SOUND_CATEGORY_KEYS = { master: 'volume', music: 'music', record: 'catRecord', weather: 'catWeather', block: 'catBlock', hostile: 'catHostile', neutral: 'catNeutral', player: 'catPlayer', ambient: 'catAmbient', voice: 'catVoice', ui: 'catUi' };
const HOSTILE_SOUND_MOBS = new Set(['zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'slime', 'witch', 'drowned', 'husk', 'stray', 'cave_spider', 'phantom', 'blaze', 'ghast']);
// default category for an event id when the caller does not name one (vanilla callers pick the source; these match them)
function soundCategoryOf(id) {
  if (id.startsWith('ui.')) return 'ui';
  if (id.startsWith('music.')) return 'music';
  if (id.startsWith('music_disc.') || id.startsWith('block.note_block')) return 'record';
  if (id.startsWith('weather.') || id.startsWith('entity.lightning_bolt')) return 'weather';
  if (id.startsWith('ambient.')) return 'ambient';
  if (id.startsWith('block.') || id === 'entity.tnt.primed' || id === 'entity.generic.explode') return 'block';
  if (id.startsWith('item.')) return 'player';
  const m = /^entity\.([a-z_]+)\./.exec(id);
  if (m) { if (HOSTILE_SOUND_MOBS.has(m[1])) return 'hostile'; if (['player', 'item', 'experience_orb', 'generic'].includes(m[1])) return 'player'; return 'neutral'; }
  return 'neutral';
}
// ===== Sound engine: vanilla sound events from sounds.json, played through Web Audio =====
// Short sounds are decoded once on first use and reused; each category has its own gain node under the master gain, so
// volume changes apply at once. World sounds are positioned (linear attenuation over the event's attenuation distance,
// 16 blocks by default, scaled up for volumes above 1, as OpenAL is configured by vanilla) and panned for the listener.
class Sound {
  constructor(game) {
    this.game = game; this.ctx = null; this.files = new Map(); this.vjson = null; this.vcache = {}; this.synth = {};
    this.volume = 1; this.cats = {}; this.active = []; this.recent = new Map(); this.loops = new Map(); this.unlocked = false; this.imported = 0;
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  }
  get settings() { return (this.game && this.game.settings) || {}; }
  ensure() {
    if (!this.ctx) {
      try {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
        this.ctx = new C({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
        for (const c in SOUND_CATEGORY_KEYS) if (c !== 'master') { const n = this.ctx.createGain(); n.connect(this.master); this.cats[c] = n; }
        this.applyVolumes();
      } catch (e) { return false; }
    }
    if (this.unlocked && this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
    return true;
  }
  // browsers keep audio suspended until the player interacts with the page
  unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    this.unlocked = true; if (!this.ensure()) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { });
    if (!this._warm) { this._warm = true; setTimeout(() => this.prewarm(), 200); }
  }
  get running() { return !!this.ctx && this.ctx.state === 'running'; }
  applyVolumes() {
    if (!this.ctx) return; const s = this.settings; const t = this.ctx.currentTime;
    this.master.gain.setValueAtTime(s.volume ?? this.volume ?? 1, t);
    for (const c in this.cats) this.cats[c].gain.setValueAtTime(s[SOUND_CATEGORY_KEYS[c]] ?? 1, t);
  }
  setVolume(v) { this.volume = v; this.applyVolumes(); }
  catVolume(c) { const s = this.settings; return (s.volume ?? 1) * (c === 'master' ? 1 : (s[SOUND_CATEGORY_KEYS[c]] ?? 1)); }
  // ---- files: registered as bytes/blobs/lazy getters and decoded the first time they are played ----
  addFile(path, src) { const f = this.files.get(path); if (f && f.buf) return; this.files.set(path, { src }); this.imported = this.files.size; }
  addImported(path, arrayBuffer) { this.addFile(path, new Uint8Array(arrayBuffer)); return Promise.resolve(true); }
  async bytesOf(path) {
    const f = this.files.get(path); if (!f || !f.src) return null; let b = typeof f.src === 'function' ? f.src() : f.src;
    if (b instanceof Blob) b = new Uint8Array(await b.arrayBuffer());
    return b;
  }
  buffer(path) {
    const f = this.files.get(path); if (!f || f.bad) return null; if (f.buf) return f.buf;
    if (!f.p) {
      if (!this.ensure()) return null;
      f.p = (async () => {
        try { const b = await this.bytesOf(path); if (!b) { f.bad = true; return null; } f.buf = await this.ctx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
        catch (e) { f.bad = true; if (!this._warned) { this._warned = true; console.warn('This browser could not decode', path, '- Ogg Vorbis is needed for the vanilla sounds.'); } }
        return f.buf || null;
      })();
    }
    return f.p;
  }
  // decode the most frequent sounds in the background so the first footstep or click is not late
  prewarm() {
    if (!this.vjson) return;
    const ids = ['ui.button.click', 'entity.item.pickup', 'entity.player.hurt', 'entity.experience_orb.pickup', 'entity.player.attack.weak', 'entity.player.attack.strong'];
    for (const t of ['stone', 'grass', 'gravel', 'wood', 'sand']) for (const a of ['step', 'break', 'place', 'hit']) ids.push('block.' + t + '.' + a);
    const paths = []; for (const id of ids) for (const e of this.vEntries(id)) if (!paths.includes(e.path)) paths.push(e.path);
    let i = 0; const next = () => { if (i >= paths.length) return; const p = this.buffer(paths[i++]); (p && p.then ? p : Promise.resolve()).then(() => setTimeout(next, 15)); };
    next();
  }
  // ---- playback ----
  // play(event id or legacy name, [x,y,z] world position or null, volume, pitch, category)
  play(name, pos, vol = 1, pitch = 1, cat) {
    if (!name || !this.ensure()) return;
    const id = name.includes('.') ? name : (typeof vsoundId === 'function' ? vsoundId(name) : null);
    if (!this.vjson) return this.legacyPlay(name, pos, vol, pitch, cat || (id ? soundCategoryOf(id) : 'master'));
    const ev = id && this.vjson[id]; if (!ev) return;
    cat = cat || soundCategoryOf(id);
    if (this.catVolume(cat) <= 0) return;
    const entries = this.vEntries(id); if (!entries.length) return;
    // the same event at the same place in the same moment is played once
    const now = performance.now(); const key = id + (pos ? '@' + Math.round(pos[0] * 2) + ',' + Math.round(pos[1] * 2) + ',' + Math.round(pos[2] * 2) : '');
    const last = this.recent.get(key); if (last !== undefined && now - last < 40) return; this.recent.set(key, now);
    if (this.recent.size > 400) for (const [k, t] of this.recent) if (now - t > 1000) this.recent.delete(k);
    // weighted choice among the event's sounds (among those available, if some files are missing)
    const avail = entries.filter(e => this.files.has(e.path) && !this.files.get(e.path).bad); if (!avail.length) return;
    let r = Math.random() * avail.reduce((a, b) => a + b.w, 0); let e = avail[0]; for (const x of avail) { r -= x.w; if (r < 0) { e = x; break; } }
    const v = vol * e.vol; const p = clamp(pitch * e.pitch, 0.5, 2);
    const maxD = Math.max(v, 1) * (e.att || 16);
    if (pos) { const L = this.lpos; if (L && Math.hypot(pos[0] - L[0], pos[1] - L[1], pos[2] - L[2]) > maxD) return; }
    if (ev.subtitle && this.settings.showSubtitles && typeof HUDX !== 'undefined') { const t = typeof Tr === 'function' ? Tr(ev.subtitle) : ev.subtitle; if (t !== ev.subtitle) HUDX.addSubtitle(t, pos); }
    this.start(e.path, { pos, gain: clamp(v, 0, 1), pitch: p, cat, maxD });
  }
  at(name, x, y, z, vol = 1, pitch = 1, cat) { this.play(name, [x + 0.5, y + 0.5, z + 0.5], vol, pitch, cat); }
  start(path, o) {
    const b = this.buffer(path); if (!b) return;
    if (b instanceof Promise) { const t0 = performance.now(); b.then(buf => { if (buf && performance.now() - t0 < 250) this.startBuf(buf, o); }); return; }
    return this.startBuf(b, o);
  }
  startBuf(buf, o) {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return null; // nothing is queued while audio is locked
    const now = ctx.currentTime;
    this.active = this.active.filter(a => a.end > now);
    if (this.active.length >= 128) { const old = this.active.shift(); try { old.src.stop(); } catch (e) { } } // vanilla caps simultaneous sounds too
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = o.pitch; src.loop = !!o.loop;
    const g = ctx.createGain(); g.gain.value = o.gain; src.connect(g);
    let out = g;
    if (o.pos) {
      const pn = ctx.createPanner(); pn.panningModel = 'equalpower'; pn.distanceModel = 'linear'; pn.refDistance = 0.0001; pn.maxDistance = o.maxD; pn.rolloffFactor = 1;
      if (pn.positionX) { pn.positionX.value = o.pos[0]; pn.positionY.value = o.pos[1]; pn.positionZ.value = o.pos[2]; } else pn.setPosition(o.pos[0], o.pos[1], o.pos[2]);
      g.connect(pn); out = pn;
    }
    out.connect(this.cats[o.cat] || this.master);
    src.start();
    const a = { src, g, pn: o.pos ? out : null, end: o.loop ? Infinity : now + buf.duration / o.pitch + 0.05 }; this.active.push(a);
    src.onended = () => { try { out.disconnect(); } catch (e) { } };
    return a;
  }
  // the listener follows the camera
  updateListener(x, y, z, yaw, pitch) {
    if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Number.isFinite(yaw) && Number.isFinite(pitch))) return;
    this.lpos = [x, y, z]; if (!this.ctx) return;
    const L = this.ctx.listener; const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
    const ux = Math.sin(yaw) * Math.sin(pitch), uy = Math.cos(pitch), uz = Math.cos(yaw) * Math.sin(pitch);
    if (L.positionX) { const t = this.ctx.currentTime; L.positionX.setValueAtTime(x, t); L.positionY.setValueAtTime(y, t); L.positionZ.setValueAtTime(z, t); L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(fy, t); L.forwardZ.setValueAtTime(fz, t); L.upX.setValueAtTime(ux, t); L.upY.setValueAtTime(uy, t); L.upZ.setValueAtTime(uz, t); }
    else { L.setPosition(x, y, z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
  }
  // ---- looping sounds (underwater ambience, biome loops, minecarts): one per key, faded in and out ----
  loop(key, id, vol, pitch = 1, cat, pos) {
    let L = this.loops.get(key);
    if (!L) {
      if (!this.vjson || !this.running) return; const es = (this.vEntries(id) || []).filter(e => this.files.has(e.path)); if (!es.length) return;
      const e = es[(Math.random() * es.length) | 0]; L = { key, id, e, vol: 0, cat: cat || soundCategoryOf(id), node: null, pending: true }; this.loops.set(key, L);
      const b = this.buffer(e.path); Promise.resolve(b).then(buf => {
        if (!buf || this.loops.get(key) !== L) return;
        const a = this.startBuf(buf, { pos: pos || null, gain: 0, pitch: clamp(pitch * e.pitch, 0.5, 2), cat: L.cat, maxD: (e.att || 16) * Math.max(1, vol), loop: true });
        if (!a) { this.loops.delete(key); return; } L.node = a; L.pending = false; this.setLoop(key, L.vol, pitch, pos);
      });
    }
    this.setLoop(key, vol, pitch, pos);
  }
  setLoop(key, vol, pitch, pos) {
    const L = this.loops.get(key); if (!L) return; L.vol = vol; if (!L.node) return;
    const t = this.ctx.currentTime; L.node.g.gain.setTargetAtTime(clamp(vol * L.e.vol, 0, 1), t, 0.08);
    if (pitch) L.node.src.playbackRate.setTargetAtTime(clamp(pitch * L.e.pitch, 0.5, 2), t, 0.05);
  }
  stopLoop(key, fade = 0.3) {
    const L = this.loops.get(key); if (!L) return; this.loops.delete(key); if (!L.node) return;
    const t = this.ctx.currentTime; L.node.g.gain.setTargetAtTime(0, t, fade / 3); const src = L.node.src; setTimeout(() => { try { src.stop(); } catch (e) { } }, fade * 1000 + 100);
    this.active = this.active.filter(a => a !== L.node);
  }
  stopAllLoops() { for (const k of [...this.loops.keys()]) this.stopLoop(k, 0.1); }
  // ---- without imported sound definitions: short synthesized placeholders (the asset-free build only) ----
  legacyPlay(name, pos, vol, pitch, cat) {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running' || this.catVolume(cat) <= 0) return;
    if (name.includes('.')) return; // vanilla ids need the imported assets
    if (name.startsWith('place_')) name = 'dig_' + name.slice(6); if (name.startsWith('hit_')) name = 'step_' + name.slice(4);
    const buf = this.synthBuffer(name); if (!buf) return;
    this.startBuf(buf, { pos, gain: clamp(vol, 0, 1) * 0.6, pitch: clamp(pitch, 0.5, 2), cat, maxD: 16 * Math.max(1, vol) });
  }
  synthBuffer(name) {
    if (this.synth[name]) return this.synth[name];
    const ctx = this.ctx; const sr = ctx.sampleRate;
    const kind = name.split('_')[0];
    let dur = 0.12, gen;
    const noise = () => Math.random() * 2 - 1;
    const mat = name.split('_')[1] || 'stone';
    const lp = { stone: 0.5, wood: 0.25, grass: 0.12, gravel: 0.35, sand: 0.15, cloth: 0.08, snow: 0.1, glass: 0.9, metal: 0.7, deepslate: 0.4, netherrack: 0.45 }[mat] || 0.4;
    if (kind === 'dig' || kind === 'step' || kind === 'place') {
      dur = kind === 'step' ? 0.08 : 0.15;
      let y = 0; gen = (t, i) => { y += (noise() - y) * lp; return y * Math.exp(-t * (kind === 'step' ? 40 : 22)) * (mat === 'wood' ? (1 + 0.5 * Math.sin(t * 900)) : 1); };
    } else switch (name) {
      case 'hurt': dur = 0.25; gen = (t) => Math.sin(2 * Math.PI * (300 - t * 600) * t) * Math.exp(-t * 10) * 0.8; break;
      case 'pop': case 'xp': dur = 0.1; gen = (t) => Math.sin(2 * Math.PI * (600 + t * 3000) * t) * Math.exp(-t * 30); break;
      case 'levelup': dur = 0.6; gen = (t) => (Math.sin(2 * Math.PI * 523 * t) + Math.sin(2 * Math.PI * 784 * t) * (t > 0.15 ? 1 : 0)) * Math.exp(-t * 4) * 0.4; break;
      case 'click': case 'button': dur = 0.04; gen = (t) => noise() * Math.exp(-t * 150); break;
      case 'explode': dur = 1.6; { let y = 0; gen = (t) => { y += (noise() - y) * 0.06; return y * 3 * Math.exp(-t * 2.5); }; } break;
      case 'thunder': dur = 3; { let y = 0; gen = (t) => { y += (noise() - y) * 0.02; return y * 5 * Math.exp(-t * 1.2) * (1 + Math.sin(t * 7) * 0.3); }; } break;
      case 'fuse': dur = 1.2; { let y = 0; gen = (t) => { y += (noise() - y) * 0.7; return y * 0.4 * (t < 1 ? 1 : 1 - (t - 1) * 5); }; } break;
      case 'ignite': dur = 0.3; { let y = 0; gen = (t) => { y += (noise() - y) * 0.6; return y * 0.6 * Math.exp(-t * 12) * (t < 0.03 ? 2 : 1); }; } break;
      case 'fire': dur = 1.2; { let y = 0; gen = (t) => { y += (noise() - y) * 0.15; return y * 0.5 * (Math.random() < 0.002 ? 4 : 1) * Math.min(1, t * 8, (1.2 - t) * 4); }; } break;
      case 'extinguish': case 'fizz': dur = 0.5; gen = (t) => noise() * 0.4 * Math.exp(-t * 6); break;
      case 'bow': dur = 0.25; gen = (t) => Math.sin(2 * Math.PI * (200 + t * 400) * t) * Math.exp(-t * 15) * 0.5 + noise() * 0.2 * Math.exp(-t * 20); break;
      case 'eat': dur = 0.15; { let y = 0; gen = (t) => { y += (noise() - y) * 0.3; return y * Math.exp(-t * 20) * 1.5; }; } break;
      case 'burp': dur = 0.4; gen = (t) => Math.sin(2 * Math.PI * (90 + 30 * Math.sin(t * 40)) * t) * Math.exp(-t * 5) * 0.6; break;
      case 'splash': case 'swim': dur = 0.4; { let y = 0; gen = (t) => { y += (noise() - y) * 0.5; return y * Math.exp(-t * 8); }; } break;
      case 'door': dur = 0.2; gen = (t) => noise() * 0.5 * Math.exp(-t * 25) + Math.sin(t * 2 * Math.PI * 120) * 0.3 * Math.exp(-t * 15); break;
      case 'anvil_use': case 'anvil_land': case 'anvil_break': dur = 0.6; gen = (t) => (Math.sin(2 * Math.PI * 1180 * t) * 0.4 + Math.sin(2 * Math.PI * 1730 * t) * 0.25 + Math.sin(2 * Math.PI * 2650 * t) * 0.15) * Math.exp(-t * 7) + noise() * 0.2 * Math.exp(-t * 40); break;
      case 'glass_break': dur = 0.3; gen = (t) => (noise() * 0.5 + Math.sin(t * 2 * Math.PI * 2400) * 0.3) * Math.exp(-t * 14); break;
      case 'break': dur = 0.3; gen = (t) => noise() * 0.5 * Math.exp(-t * 12); break;
      case 'arrow': dur = 0.1; gen = (t) => noise() * Math.exp(-t * 40); break;
      case 'piston': dur = 0.25; gen = (t) => (noise() * 0.3 + Math.sin(t * 2 * Math.PI * 80) * 0.5) * Math.exp(-t * 10); break;
      case 'portal': case 'travel': dur = 1.5; gen = (t) => Math.sin(2 * Math.PI * (100 + 60 * Math.sin(t * 3)) * t) * 0.3 * Math.exp(-t); break;
      default: {
        // mob voices: short tones
        const f = { pig: 330, cow: 140, sheep: 420, chicken: 900, zombie: 120, skeleton: 600, creeper: 200, spider: 260, enderman: 70, slime: 160, witch: 520, drowned: 100 }[kind] || 300;
        dur = 0.3; gen = (t) => (Math.sin(2 * Math.PI * f * t * (1 + 0.2 * Math.sin(t * 30))) * 0.5 + noise() * 0.1) * Math.exp(-t * 7);
      }
    }
    if (name.startsWith('door') || name.startsWith('gate') || name.startsWith('iron_door')) { dur = 0.2; gen = (t) => noise() * 0.5 * Math.exp(-t * 25) + Math.sin(t * 2 * Math.PI * 120) * 0.3 * Math.exp(-t * 15); }
    if (name.startsWith('chest')) { dur = 0.3; gen = (t) => Math.sin(t * 2 * Math.PI * (180 + t * 100)) * 0.4 * Math.exp(-t * 8) + noise() * 0.1 * Math.exp(-t * 20); }
    if (name.startsWith('arrow')) { dur = 0.1; gen = (t) => noise() * Math.exp(-t * 40); }
    if (name.startsWith('piston')) { dur = 0.25; gen = (t) => (noise() * 0.3 + Math.sin(t * 2 * Math.PI * 80) * 0.5) * Math.exp(-t * 10); }
    if (name.startsWith('bucket') || name === 'hoe' || name === 'shear') { dur = 0.2; let y = 0; gen = (t) => { y += (noise() - y) * 0.4; return y * Math.exp(-t * 14); }; }
    const n = Math.floor(sr * dur); const b = ctx.createBuffer(1, n, sr); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = clamp(gen(i / sr, i) * 0.5, -1, 1);
    this.synth[name] = b; return b;
  }
}
