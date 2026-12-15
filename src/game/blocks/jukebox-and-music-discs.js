// ===== Jukeboxes and the 21 music discs =====
// Records play from the imported files (music_disc.* in sounds.json), fading over 64 blocks, and the background music
// waits; a playing jukebox gives a redstone signal of 15 and a comparator reads the disc's value; hoppers put discs in
// and take them out; the song shows in the disc's tooltip; creepers killed by skeletons drop a C418 disc; discs in
// dungeon, stronghold and bastion chests. Tears and Lava Chicken (and other later discs) are creative-only.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const beAt = (dim, x, y, z, type, make) => { let be = dim.getBE(x, y, z); if (!be || be.type !== type) { if (!make) return null; be = Object.assign({ type, x, y, z }, make()); dim.setBE(x, y, z, be); } return be; };
  // [comparator value, length in seconds, creeper drop]
  const SONGS = {
    13: [1, 178, 1], cat: [2, 185, 1], blocks: [3, 345, 1], chirp: [4, 185, 1], far: [5, 174, 1], mall: [6, 197, 1], mellohi: [7, 96, 1], stal: [8, 150, 1], strad: [9, 188, 1], ward: [10, 251, 1],
    11: [11, 71, 1], wait: [12, 238, 1], pigstep: [13, 149], otherside: [14, 195], 5: [15, 178], relic: [14, 218], precipice: [13, 299], creator: [12, 176], creator_music_box: [11, 73], tears: [10, 175], lava_chicken: [9, 134],
  };
  const RARE = new Set(['pigstep', 'otherside', 'creator', 'lava_chicken']);
  const DISC = {}; // item id -> song
  for (const s of Object.keys(SONGS)) {
    const id = 'music_disc_' + s; DISC[id] = s;
    if (!ITEMS[id]) { I(id, { maxStack: 1, rarity: RARE.has(s) ? 'rare' : 'uncommon', disc: s }); texReg(id, 'item'); ITEM_LOOK[id] = ['ball', '#202020', '#404040', '#c03030']; }
  }
  window.MUSIC_DISCS = DISC;
  const songName = (s) => { const k = 'jukebox_song.minecraft.' + s; return typeof Tr === 'function' && Tr(k) !== k ? Tr(k) : s; };
  // the song shows under the disc's name (vanilla: "C418 - cat" in grey)
  if (typeof itemTooltipLines === 'function') {
    const tl = itemTooltipLines; itemTooltipLines = function (s) { const r = tl.apply(this, arguments) || []; if (s && DISC[s.id]) r.splice(1, 0, { text: songName(DISC[s.id]), color: '#aaaaaa' }); return r; };
  }
  CONTAINER_SLOTS.jukebox = 1;
  // hoppers put a disc in and take it out
  const is_ = insertSlots;
  insertSlots = function (be, dir, id) { if (be.type === 'jukebox') return !be.items[0] && DISC[id] ? [0] : []; return is_.apply(this, arguments); };
  const es_ = extractSlots;
  extractSlots = function (be) { if (be.type === 'jukebox') return [0]; return es_.apply(this, arguments); };
  const mb_ = markBE;
  markBE = function (dim, be) { const r = mb_.apply(this, arguments); if (be && !be.double && dim && be.type === 'jukebox') Jukebox.sync(dim, be); return r; };
  const Jukebox = window.Jukebox = {
    audio: new Map(), // key -> { el, url }
    get(dim, x, y, z) { return beAt(dim, x, y, z, 'jukebox', () => ({ items: [null], playing: false, t: 0 })); },
    start(dim, be) { const s = be.items[0] && DISC[be.items[0].id]; if (!s) return; be.playing = true; be.started = true; be.t = 0; be.song = s; be.seq = (be.seq || 0) + 1; this.setRecord(dim, be, true); const g = G(); if (g && g.player && g.player.dim === dim.id && Math.hypot(g.player.x - be.x, g.player.z - be.z) < 64) g.actionbar = { text: (typeof Tr === 'function' && Tr('record.nowPlaying') !== 'record.nowPlaying' ? Tr('record.nowPlaying') : 'Now Playing: %s').replace('%s', songName(s)), t: performance.now(), rainbow: true }; },
    stop(dim, be) { be.playing = false; be.t = 0; notify(dim, be.x, be.y, be.z); },
    setRecord(dim, be, has) { const v = dim.getBlock(be.x, be.y, be.z); if ((v & ID_MASK) !== BID.jukebox) return; const nv = mkb(BID.jukebox, has ? 1 : 0); if (nv !== v) dim.setBlock(be.x, be.y, be.z, nv); else notify(dim, be.x, be.y, be.z); const ch = dim.chunk(be.x >> 4, be.z >> 4); if (ch) ch.modified = true; },
    sync(dim, be) { // after a hopper moved the disc
      const has = !!be.items[0];
      if (has && !be.started) this.start(dim, be);
      else if (!has && (be.started || (M(dim.getBlock(be.x, be.y, be.z)) & 1))) { be.playing = false; be.started = false; be.song = null; this.setRecord(dim, be, false); }
    },
    eject(g, dim, be) {
      const s = be.items[0]; if (!s) return; be.items[0] = null; be.playing = false; be.started = false; be.song = null; this.setRecord(dim, be, false);
      const e = g.spawnItem(dim.id, be.x + 0.5 + (Math.random() * 0.7 - 0.35), be.y + 1.01, be.z + 0.5 + (Math.random() * 0.7 - 0.35), s); if (e && e.vy !== undefined) { e.vx = 0; e.vz = 0; e.vy = 0.1; }
    },
    tick(g, dim) {
      if (!onServer()) return;
      const p = g.player; const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
      for (const c of dim.chunks.values()) {
        if (!c.blockEntities || !c.blockEntities.size || Math.abs(c.cx - pcx) > 10 || Math.abs(c.cz - pcz) > 10) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'jukebox' || !be.playing) continue;
          be.t = (be.t || 0) + 1;
          const s = SONGS[be.song]; if (!s) { be.playing = false; continue; }
          if (be.t % 20 === 0 && g.particles) g.particles.colored(dim.id, be.x + 0.5, be.y + 1.2, be.z + 0.5, [0x30c030, 0xd0d030, 0x3080f0, 0xe05050][(be.t / 20) & 3], 1, 0.25, 0.02, 10);
          if (be.t >= s[1] * 20 + 20) this.stop(dim, be); // JukeboxSongPlayer: the song is over (the disc stays; the comparator keeps reading it)
        }
      }
    },
    // the records stream from the imported files: volume falls off over 64 blocks
    audioTick(g) {
      const snd = g.sound; const files = snd && snd.music && snd.music.files; const p = g.player; const dim = g.dim; const seen = new Set();
      if (files && p && dim && g.running) {
        const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
        for (const c of dim.chunks.values()) {
          if (!c.blockEntities || !c.blockEntities.size || Math.abs(c.cx - pcx) > 5 || Math.abs(c.cz - pcz) > 5) continue;
          for (const be of c.blockEntities.values()) {
            if (be.type !== 'jukebox' || !be.playing || !be.song) continue;
            const dist = Math.hypot(be.x + 0.5 - p.x, be.y + 0.5 - p.y, be.z + 0.5 - p.z); if (dist > 64) continue;
            const k = K(dim.id, be.x, be.y, be.z) + '#' + be.song + '#' + (be.seq || 0); seen.add(k);
            let a = this.audio.get(k);
            if (!a) {
              const e = snd.vEntries && snd.vEntries('music_disc.' + be.song).find(q => files.has(q.path)); if (!e) continue;
              const url = URL.createObjectURL(files.get(e.path)); const el = new Audio(); el.src = url;
              try { el.currentTime = Math.max(0, (be.t || 0) / 20); } catch (er) { }
              a = { el, url }; this.audio.set(k, a); el.play().catch(() => { });
              if (snd.musicStop) snd.musicStop(); // background music gives way to the record
            }
            a.el.volume = clamp((1 - dist / 64) * (snd.catVolume ? snd.catVolume('record') : 1), 0, 1);
          }
        }
      }
      for (const [k, a] of this.audio) if (!seen.has(k)) { try { a.el.pause(); } catch (e) { } URL.revokeObjectURL(a.url); this.audio.delete(k); }
    },
  };
  // background music waits while a record plays
  if (typeof Sound !== 'undefined' && Sound.prototype.musicTick) { const mt = Sound.prototype.musicTick; Sound.prototype.musicTick = function () { if (Jukebox.audio.size) { if (this.music && this.music.el) this.musicStop(); return; } return mt.apply(this, arguments); }; }
  if (typeof Sound !== 'undefined' && Sound.prototype.musicNeeded) { const mn = Sound.prototype.musicNeeded; Sound.prototype.musicNeeded = function () { const s = mn.call(this); if (this.vjson) for (const id in this.vjson) if (id.startsWith('music_disc.')) for (const e of this.vEntries(id)) s.add(e.path); return s; }; }
  window.MUSIC_SONGS = SONGS;
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack();
    if (def.interact !== 'jukebox' || p.gamemode === 'spectator' || p.gamemode === 'adventure') return ib.call(this, hit);
      const be = Jukebox.get(dim, hit.x, hit.y, hit.z);
      if (be.items[0]) { if (onServer()) Jukebox.eject(this, dim, be); else { be.items[0] = null; } this.swingHand(); return true; }
      if (held && DISC[held.id]) { be.items[0] = Object.assign({}, held, { count: 1 }); if (!p.creative) this.consumeHeld(1); if (onServer()) Jukebox.start(dim, be); this.swingHand(); return true; }
      return false;
    return ib.call(this, hit);
  };
  // a disc goes in even while sneaking (the item's own use)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && DISC[stack.id] && hit && (hit.v & ID_MASK) === BID.jukebox && this.player.sneaking) { const be = Jukebox.get(this.dim, hit.x, hit.y, hit.z); if (!be.items[0]) { be.items[0] = Object.assign({}, stack, { count: 1 }); if (!this.player.creative) this.consumeHeld(1, hand); if (onServer()) Jukebox.start(this.dim, be); this.swingHand(); return true; } }
    return ui.apply(this, arguments);
  };
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'jukebox') { if (!(M(v) & 1)) return 0; const be = dim.getBE(x, y, z); return be && be.playing ? 15 : 0; }
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'jukebox') return 0;
    return sf.apply(this, arguments);
  };
  // breaking: the disc drops
  const bba = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z); const id = v & ID_MASK;
    let held = null; if (id === BID.jukebox) { const be = dim.getBE(x, y, z); if (be && be.items) { held = be.items.filter(Boolean); be.items = be.items.map(() => null); be.playing = false; } }
    const r = bba.apply(this, arguments);
    if (held && (dim.getBlock(x, y, z) & ID_MASK) !== id) for (const s of held) this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s);
    else if (held) { const be = dim.getBE(x, y, z); if (be) held.forEach((s, i) => be.items[i] = s); }
    return r;
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.id === BID.jukebox) return { name: n, props: { has_record: !!(m & 1) } };
    return vs.apply(this, arguments);
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.dim) return r;
    try {
      Jukebox.tick(this, this.dim);
    } catch (e) { console.warn('redstone blocks', e); }
    return r;
  };
  setInterval(() => { try { const g = Game.instance; if (g) Jukebox.audioTick(g); } catch (e) { } }, 250);
  // creepers killed by skeletons drop a C418 disc
  const SKEL = new Set(['skeleton', 'stray', 'wither_skeleton', 'bogged', 'parched']);
  const md = Mob.prototype.die;
  Mob.prototype.die = function (attacker, kind) {
    const r = md.apply(this, arguments);
    if (this.mobType === 'creeper' && attacker && attacker.isMob && SKEL.has(attacker.mobType) && this.game.world.rules.mob_drops) { const L = Object.keys(SONGS).filter(k => SONGS[k][2]); this.game.spawnItem(this.dim, this.x, this.y + 0.5, this.z, makeStack('music_disc_' + L[Math.floor(Math.random() * L.length)], 1)); }
    return r;
  };
  // recipe, fuel, loot
  shaped('jukebox', 1, ['PPP', 'PDP', 'PPP'], { P: '#planks', D: 'diamond' });
  FUEL.jukebox = 300;
  // chests/simple_dungeon pool 1: otherside (2), 13 (15), cat (15); stronghold corridor: otherside (1); bastion_other: pigstep (5)
  const fill = (t, pool, idx, id) => { const P = LOOT_TABLES[t] && LOOT_TABLES[t][pool]; if (P && P.entries[idx] && P.entries[idx][0] === null) P.entries[idx][0] = id; };
  fill('simple_dungeon', 0, 3, 'music_disc_otherside'); fill('simple_dungeon', 0, 4, 'music_disc_13'); fill('simple_dungeon', 0, 5, 'music_disc_cat');
  if (LOOT_TABLES.stronghold_corridor && !LOOT_TABLES.stronghold_corridor[0].entries.some(e => e[0] === 'music_disc_otherside')) LOOT_TABLES.stronghold_corridor[0].entries.push(['music_disc_otherside', 1]);
  fill('bastion_other', 0, 7, 'music_disc_pigstep');
})();
