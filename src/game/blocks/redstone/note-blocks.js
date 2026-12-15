// ===== Note blocks =====
// 16 instruments chosen by the block below, 25 notes (right-click to tune), mob-head sounds with a head on top; played by
// hand, when you start to hit one, and on a rising redstone edge; a vibration of frequency 10.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const INSTR = (bv) => {
    const d = BLOCKS[bv & ID_MASK]; const n = d.name;
    if (n === 'gold_block') return 'bell'; if (n === 'clay') return 'flute'; if (n === 'packed_ice') return 'chime'; if (/_wool$/.test(n)) return 'guitar';
    if (n === 'bone_block') return 'xylophone'; if (n === 'iron_block') return 'iron_xylophone'; if (n === 'soul_sand') return 'cow_bell';
    if (/^(pumpkin|carved_pumpkin|jack_o_lantern)$/.test(n)) return 'didgeridoo'; if (n === 'emerald_block') return 'bit'; if (n === 'hay_block') return 'banjo'; if (n === 'glowstone') return 'pling';
    if (/^(sand|red_sand|gravel|suspicious_sand|suspicious_gravel)$/.test(n) || /_concrete_powder$/.test(n)) return 'snare';
    if (/glass/.test(n) || n === 'sea_lantern' || n === 'beacon' || n === 'conduit') return 'hat';
    if (d.sound === 'wood' || /^(nether_wood|bamboo_wood|cherry_wood|chiseled_bookshelf)$/.test(d.vsound || '') || /_stem$|_hyphae$|mushroom_block$/.test(n)) return 'bass';
    if (d.tool === 'pickaxe' && !/^(metal|copper|glass|amethyst)$/.test(d.sound || '') && !/^(diamond|lapis|redstone|netherite)_block$|amethyst|copper/.test(n)) return 'basedrum';
    return 'harp';
  };
  const HEAD_SOUND = () => { const o = {}; for (const [h, s] of [['dragon_head', 'ender_dragon'], ['zombie_head', 'zombie'], ['skeleton_skull', 'skeleton'], ['creeper_head', 'creeper'], ['wither_skeleton_skull', 'wither_skeleton'], ['piglin_head', 'piglin']]) if (BID[h] !== undefined) o[BID[h]] = s; return o; };
  let HS = null;
  const NoteBlocks = window.NoteBlocks = {
    play(dim, x, y, z) {
      const g = G(); const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.note_block) return false;
      const above = dim.getBlock(x, y + 1, z); const head = (HS || (HS = HEAD_SOUND()))[above & ID_MASK];
      if (!head && (above & ID_MASK) !== 0) return false; // only with air (or a mob head) above
      const note = M(v) & 31;
      if (head) g.sound.at('block.note_block.imitate.' + head, x + 0.5, y + 0.5, z + 0.5, 1, 1, 'record');
      else {
        const inst = INSTR(dim.getBlock(x, y - 1, z)); const pitch = Math.pow(2, (note - 12) / 12);
        g.sound.at('block.note_block.' + inst, x + 0.5, y + 0.5, z + 0.5, 3, pitch, 'record');
        const f = note / 24, c = (o) => Math.round(255 * Math.max(0, Math.sin((f + o) * Math.PI * 2) * 0.65 + 0.35));
        if (g.particles) g.particles.colored(dim.id, x + 0.5, y + 1.2, z + 0.5, (c(0) << 16) | (c(1 / 3) << 8) | c(2 / 3), 1, 0.25, 0.01, 6);
      }
      Vibes.emit(g, dim, x + 0.5, y + 0.5, z + 0.5, 10, false);
      return true;
    },
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack();
    if (def.interact !== 'note_block' || p.gamemode === 'spectator' || p.gamemode === 'adventure') return ib.call(this, hit);
    { const m = M(hit.v); dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, (((m & 31) + 1) % 25) | (m & 32)), 1); NoteBlocks.play(dim, hit.x, hit.y, hit.z); this.swingHand(); return true; }
    return ib.call(this, hit);
  };
  // placed: it reads the power at once; powered: it plays on the rising edge
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (tx, ty, tz, v, def, stack, hand) {
    if (def && def.redstone === 'noteblock') { const r = sp.apply(this, arguments); RS.update(this.dim, tx, ty, tz); return r; }
    return sp.apply(this, arguments);
  };
  const up = RS.update;
  RS.update = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return up.apply(this, arguments); const def = BLOCKS[id]; const meta = M(v);
    if (def.redstone === 'noteblock') {
      const p = this.inputLevel(dim, x, y, z) > 0; const was = !!(meta & 32);
      if (p !== was) { if (p) NoteBlocks.play(dim, x, y, z); dim.setBlock(x, y, z, mkb(id, (meta & 31) | (p ? 32 : 0)), 1); }
      return;
    }
    return up.apply(this, arguments);
  };
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'noteblock') return 0;
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'noteblock') return 0;
    return sf.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.noteBlock) { return { name: n, props: { instrument: get ? INSTR(get(0, -1, 0)) : 'harp', note: m & 31, powered: !!(m & 32) } }; }
    return vs.apply(this, arguments);
  };
  VDYNAMIC[BID.note_block] = 1;
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const mining = this.mining;
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.dim) return r;
    try {
      // a note block plays when you start to hit it
      if (this.mining && this.mining !== mining && (this.mining.v & ID_MASK) === BID.note_block && !p.creative) NoteBlocks.play(this.dim, this.mining.x, this.mining.y, this.mining.z);
    } catch (e) { console.warn('redstone blocks', e); }
    return r;
  };
  // recipe, fuel, sounds
  shaped('note_block', 1, ['PPP', 'PRP', 'PPP'], { P: '#planks', R: 'redstone' });
  FUEL.note_block = 300;
  FeatureKit.sounds(['harp', 'basedrum', 'snare', 'hat', 'bass', 'flute', 'bell', 'guitar', 'chime', 'xylophone', 'iron_xylophone', 'cow_bell', 'didgeridoo', 'bit', 'banjo', 'pling', 'imitate.ender_dragon', 'imitate.zombie', 'imitate.skeleton', 'imitate.creeper', 'imitate.wither_skeleton', 'imitate.piglin'].map(i => 'block.note_block.' + i));
})();
