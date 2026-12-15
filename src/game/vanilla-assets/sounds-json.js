// ===== Vanilla sounds.json: sound events (weights, volume, pitch, nested events) and background music =====
// Our sound names -> vanilla 1.21.11 sound event ids. dig_/step_/place_/hit_<material> are mapped by material.
const VSOUND_MAT = { stone: 'stone', wood: 'wood', grass: 'grass', gravel: 'gravel', sand: 'sand', cloth: 'wool', snow: 'snow', glass: 'glass', metal: 'metal', deepslate: 'deepslate', netherrack: 'netherrack' };
const VSOUND = {
  hurt: 'entity.player.hurt', fall_small: 'entity.generic.small_fall', fall_big: 'entity.generic.big_fall', pop: 'entity.item.pickup', levelup: 'entity.player.levelup', xp: 'entity.experience_orb.pickup', click: 'ui.button.click',
  door_open: 'block.wooden_door.open', door_close: 'block.wooden_door.close', gate_open: 'block.fence_gate.open', gate_close: 'block.fence_gate.close', iron_door_open: 'block.iron_door.open', iron_door_close: 'block.iron_door.close',
  explode: 'entity.generic.explode', fuse: 'entity.tnt.primed', fizz: 'block.lava.extinguish', bow: 'entity.arrow.shoot', arrow_hit: 'entity.arrow.hit', break: 'entity.item.break', eat: 'entity.generic.eat', burp: 'entity.player.burp', drink: 'entity.generic.drink',
  splash: 'entity.generic.splash', swim: 'entity.generic.swim', thunder: 'entity.lightning_bolt.thunder', rain: 'weather.rain', piston_out: 'block.piston.extend', piston_in: 'block.piston.contract', chest_open: 'block.chest.open', chest_close: 'block.chest.close',
  portal: 'block.portal.ambient', travel: 'block.portal.travel', ignite: 'item.flintandsteel.use', extinguish: 'block.fire.extinguish', fire: 'block.fire.ambient',
  pig_say: 'entity.pig.ambient', pig_hurt: 'entity.pig.hurt', pig_death: 'entity.pig.death', cow_say: 'entity.cow.ambient', cow_hurt: 'entity.cow.hurt', cow_death: 'entity.cow.death',
  sheep_say: 'entity.sheep.ambient', sheep_hurt: 'entity.sheep.hurt', sheep_death: 'entity.sheep.death', chicken_say: 'entity.chicken.ambient', chicken_hurt: 'entity.chicken.hurt', chicken_death: 'entity.chicken.death',
  zombie_say: 'entity.zombie.ambient', zombie_hurt: 'entity.zombie.hurt', zombie_death: 'entity.zombie.death', skeleton_say: 'entity.skeleton.ambient', skeleton_hurt: 'entity.skeleton.hurt', skeleton_death: 'entity.skeleton.death',
  creeper_say: 'entity.creeper.primed', creeper_hurt: 'entity.creeper.hurt', creeper_death: 'entity.creeper.death', spider_say: 'entity.spider.ambient', spider_hurt: 'entity.spider.hurt', spider_death: 'entity.spider.death',
  enderman_say: 'entity.enderman.ambient', enderman_hurt: 'entity.enderman.hurt', enderman_death: 'entity.enderman.death', enderman_scream: 'entity.enderman.scream', enderman_portal: 'entity.enderman.teleport',
  slime_say: 'entity.slime.squish_small', slime_hurt: 'entity.slime.hurt_small', slime_death: 'entity.slime.death_small', slime_jump: 'entity.slime.jump',
  witch_say: 'entity.witch.ambient', witch_hurt: 'entity.witch.hurt', witch_death: 'entity.witch.death', witch_throw: 'entity.witch.throw', witch_drink: 'entity.witch.drink',
  drowned_say: 'entity.drowned.ambient', drowned_hurt: 'entity.drowned.hurt', drowned_death: 'entity.drowned.death',
  pearl_throw: 'entity.ender_pearl.throw', anvil_use: 'block.anvil.use', anvil_land: 'block.anvil.land', anvil_break: 'block.anvil.destroy', glass_break: 'block.glass.break', throw: 'entity.snowball.throw',
  button: 'block.stone_button.click_on', shear: 'entity.sheep.shear', hoe: 'item.hoe.till', bucket_fill: 'item.bucket.fill', bucket_empty: 'item.bucket.empty',
  enchant: 'block.enchantment_table.use', minecart: 'entity.minecart.riding', boat_paddle: 'entity.boat.paddle_water', egg_lay: 'entity.chicken.egg', crit: 'entity.player.attack.crit',
};
function vsoundId(name) {
  if (VSOUND[name]) return VSOUND[name];
  const m = /^(dig|step|place|hit)_([a-z]+)$/.exec(name); if (!m) return null;
  const mat = VSOUND_MAT[m[2]]; if (!mat) return null;
  return 'block.' + mat + '.' + { dig: 'break', step: 'step', place: 'place', hit: 'hit' }[m[1]];
}
// background-music situations (MusicManager / Musics): event id, delay range in ticks, whether it replaces other music
const VMUSIC_GAME = [12000, 24000];
Object.assign(Sound.prototype, {
  setSoundsJson(j) { this.vjson = j || null; this.vcache = {}; },
  // flatten an event into its sound files: [{ path, vol, pitch, w, stream }]
  vEntries(id, depth = 0) {
    if (!this.vjson || depth > 4) return [];
    const key = id + '|' + depth; if (depth === 0 && this.vcache[key]) return this.vcache[key];
    const ev = this.vjson[id]; const out = [];
    if (ev && ev.sounds) for (const s of ev.sounds) {
      const o = typeof s === 'string' ? { name: s } : s;
      const vol = o.volume !== undefined ? o.volume : 1, pitch = o.pitch !== undefined ? o.pitch : 1, w = o.weight !== undefined ? o.weight : 1;
      if (o.type === 'event') { const sub = this.vEntries(o.name, depth + 1); const tw = sub.reduce((a, b) => a + b.w, 0) || 1; for (const e of sub) out.push(Object.assign({}, e, { vol: e.vol * vol, pitch: e.pitch * pitch, w: e.w / tw * w })); }
      else out.push({ path: o.name.replace(/^minecraft:/, '') + '.ogg', vol, pitch, w, stream: !!o.stream, att: o.attenuation_distance });
    }
    if (depth === 0) this.vcache[key] = out;
    return out;
  },
  // every sound file used by the events this game plays (SOUND_EVENT_IDS) plus the loops it streams
  neededFiles() {
    const s = new Set(); if (!this.vjson) return s;
    for (const id of soundEventIds()) for (const e of this.vEntries(id)) s.add(e.path);
    return s;
  },
  musicNeeded() {
    const s = new Set(); if (!this.vjson) return s;
    for (const id in this.vjson) if (id === 'music.menu' || id === 'music.game' || id === 'music.creative' || id === 'music.under_water' || id.startsWith('music.overworld.') || id.startsWith('music.nether.')) for (const e of this.vEntries(id)) s.add(e.path);
    return s;
  },
  // ---- music: streamed with an <audio> element from the stored blobs (never decoded into memory) ----
  musicSituation() {
    const g = this.game;
    if (!g.world || !g.player || !g.running) return { id: 'music.menu', min: 20, max: 600, replace: true };
    const p = g.player, d = g.dim; const b = d.biomeAt(Math.floor(p.x), Math.floor(p.z));
    const has = (id) => this.vjson && this.vjson[id] && this.vEntries(id).some(e => this.music.files.has(e.path));
    if (d.id === 1) { const id = has('music.nether.' + b.name) ? 'music.nether.' + b.name : 'music.nether.nether_wastes'; return { id, min: VMUSIC_GAME[0], max: VMUSIC_GAME[1], replace: false }; }
    if (p.eyeInWater && /ocean|river/.test(b.name) && has('music.under_water')) return { id: 'music.under_water', min: VMUSIC_GAME[0], max: VMUSIC_GAME[1], replace: false };
    if (p.creative && has('music.creative')) return { id: 'music.creative', min: VMUSIC_GAME[0], max: VMUSIC_GAME[1], replace: false };
    const bid = 'music.overworld.' + b.name; return { id: has(bid) ? bid : 'music.game', min: VMUSIC_GAME[0], max: VMUSIC_GAME[1], replace: false };
  },
  musicInit() {
    if (this.music) return; this.music = { files: new Map(), el: null, cur: null, delay: 100, url: null };
    setInterval(() => { try { this.musicTick(); } catch (e) { } }, 50);
  },
  musicVolume() { return this.catVolume('music'); },
  musicTick() {
    const M = this.music; if (!M || !M.files.size || !this.vjson) return;
    const sit = this.musicSituation();
    if (M.el) {
      if (M.el.ended || M.el.error) { this.musicStop(); M.delay = this.musicDelay(sit); return; }
      if (sit.replace && M.cur !== sit.id) { this.musicStop(); M.delay = Math.floor(Math.random() * (sit.min / 2 + 1)); } // MusicManager: a replacing situation stops the track
      else M.el.volume = clamp(M.vol * this.musicVolume(), 0, 1);
      return;
    }
    if (this.musicVolume() <= 0) return;
    M.delay = Math.min(M.delay, (this.game.settings || {}).musicFrequency === 'constant' ? 100 : sit.max);
    if (M.delay-- > 0) return;
    const list = this.vEntries(sit.id).filter(e => M.files.has(e.path)); if (!list.length) { M.delay = 200; return; }
    let k = Math.random() * list.reduce((a, b) => a + b.w, 0); let e = list[0]; for (const x of list) { k -= x.w; if (k < 0) { e = x; break; } }
    const el = new Audio(); M.url = URL.createObjectURL(M.files.get(e.path)); el.src = M.url; M.vol = e.vol; el.volume = clamp(e.vol * this.musicVolume(), 0, 1);
    M.el = el; M.cur = sit.id; M.track = e.path; if (typeof UI !== 'undefined' && UI.nowPlaying) el.addEventListener('playing', () => UI.nowPlaying(e.path), { once: true });
    el.play().catch(() => { this.musicStop(); M.delay = 40; }); // autoplay can be blocked until the first click
  },
  // Music Frequency (MusicManager): Default = the situation's random delay, Frequent = shorter waits, Constant = 5 s
  musicDelay(sit) { const f = (this.game.settings || {}).musicFrequency; if (f === 'constant') return 100; const d = sit.min + Math.floor(Math.random() * (sit.max - sit.min + 1)); return f === 'frequent' ? Math.min(d, Math.max(sit.min, 2400)) : d; },
  musicStop() { const M = this.music; if (!M || !M.el) return; try { M.el.pause(); } catch (e) { } if (M.url) URL.revokeObjectURL(M.url); M.el = null; M.cur = null; M.url = null; },
  addMusic(path, blob) { this.musicInit(); this.music.files.set(path, blob); },
});
