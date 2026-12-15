// ===== Trapped chests and ender chests =====
// A trapped chest gives power equal to the players looking inside (strong downward). An ender chest opens one 27-slot
// inventory per player, saved with the player; it never pairs, drops 8 obsidian without Silk Touch, and makes portal
// particles. In multiplayer a trapped chest only counts the host's own view.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const Trapped = window.TrappedChests = {
    open: new Map(), // key -> viewers
    viewers(dim, x, y, z) { return Math.min(15, this.open.get(K(dim.id, x, y, z)) || 0); },
    change(dim, parts, dn) {
      for (const b of parts) {
        const v = dim.getBlock(b.x, b.y, b.z); if ((v & ID_MASK) !== BID.trapped_chest) continue;
        const k = K(dim.id, b.x, b.y, b.z); const n = Math.max(0, (this.open.get(k) || 0) + dn); if (n) this.open.set(k, n); else this.open.delete(k);
        notify(dim, b.x, b.y, b.z); for (let d = 0; d < 6; d++) RS.update(dim, b.x + DIRS[d][0], b.y + DIRS[d][1], b.z + DIRS[d][2]);
        notify(dim, b.x, b.y - 1, b.z); // strong power down through the block below
      }
    },
  };

  // =============== ender chests ===============
  const enderOf = (p) => { if (!p.enderItems || p.enderItems.length !== 27) p.enderItems = (p.enderItems || []).concat(new Array(27).fill(null)).slice(0, 27); return p.enderItems; };
  const pd = Game.prototype.playerData; Game.prototype.playerData = function () { const o = pd.apply(this, arguments); if (this.player && this.player.enderItems && this.player.enderItems.some(Boolean)) o.ender = this.player.enderItems; return o; };
  const lpd = Game.prototype.loadPlayerData; Game.prototype.loadPlayerData = function (p, d) { const r = lpd.apply(this, arguments); if (p) p.enderItems = d && Array.isArray(d.ender) ? d.ender.slice(0, 27).concat(new Array(27).fill(null)).slice(0, 27) : new Array(27).fill(null); return r; };
  if (typeof chestSound === 'function') { const cs = chestSound; chestSound = function (v, what) { if ((v & ID_MASK) === BID.ender_chest) return 'block.ender_chest.' + what; return cs.apply(this, arguments); }; }
  if (typeof NetClient !== 'undefined' && NetClient.checkContainer) { const cc = NetClient.checkContainer; NetClient.checkContainer = function () { if (UI.data && UI.data.be && UI.data.be.ender) return; return cc.apply(this, arguments); }; }
  const mb2 = markBE; markBE = function (dim, be) { if (be && be.ender) return; return mb2.apply(this, arguments); };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack();
    if (def.interact !== 'ender_chest' || p.gamemode === 'spectator') return ib.call(this, hit);
      if (B_FULL[dim.getBlock(hit.x, hit.y + 1, hit.z) & ID_MASK]) return true;
      const be = { type: 'ender', ender: true, x: hit.x, y: hit.y, z: hit.z, items: enderOf(p) };
      const t = typeof Tr === 'function' && Tr('container.enderchest') !== 'container.enderchest' ? Tr('container.enderchest') : 'Ender Chest';
      UI.open('chest', { be, title: t }); this.sound.at('block.ender_chest.open', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 0.5, Math.random() * 0.1 + 0.9); return true;
    return ib.call(this, hit);
  };
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'trapped') return Trapped.viewers(dim, x, y, z);
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'trapped') return d === 4 ? Trapped.viewers(dim, x, y, z) : 0;
    return sf.apply(this, arguments);
  };
  // a trapped chest powers while it is open
  const uo = UI.open;
  UI.open = function (name, data) {
    const r = uo.apply(this, arguments);
    try {
      const g = G(); const be = data && data.be;
      if (g && g.dim && be && !be.ender && CONTAINER_SCREENS.includes(name)) {
        const parts = be.double ? be.parts : [be]; data._trap = parts.filter(b => (g.dim.getBlock(b.x, b.y, b.z) & ID_MASK) === BID.trapped_chest).map(b => ({ x: b.x, y: b.y, z: b.z })); data._dim = g.dim;
        if (data._trap.length) Trapped.change(g.dim, data._trap, 1);
      }
    } catch (e) { }
    return r;
  };
  const uc = UI.close;
  UI.close = function () {
    const d = this.data; const r = uc.apply(this, arguments);
    try { if (d && d._trap && d._trap.length && d._dim) { Trapped.change(d._dim, d._trap, -1); d._trap = []; } } catch (e) { }
    return r;
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune) {
    const id = v & ID_MASK; const d = BLOCKS[id];
    if (id === BID.ender_chest) return silk ? [makeStack('ender_chest', 1)] : [makeStack('obsidian', 8)];
    return gd.apply(this, arguments);
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.dim) return r;
    try {
      // ender chests: portal particles
      if (this.particles && w.tickCount % 4 === 0) { if (w.tickCount % 40 === 0) { const L = []; const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z); for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) for (let dy = -6; dy <= 6; dy++) if ((this.dim.getBlock(bx + dx, by + dy, bz + dz) & ID_MASK) === BID.ender_chest) L.push([bx + dx, by + dy, bz + dz]); this._enderL = L; } for (const [x, y, z] of this._enderL || []) this.particles.colored(this.dim.id, x + 0.5 + (Math.random() - 0.5) * 0.5, y + 0.5 + Math.random() * 0.5, z + 0.5 + (Math.random() - 0.5) * 0.5, 0xb060f0, 1, 0.2, 0.05, 20); }
    } catch (e) { console.warn('redstone blocks', e); }
    return r;
  };
  // recipes, fuel, sounds
  shapeless('trapped_chest', 1, ['chest', 'tripwire_hook']);
  shaped('ender_chest', 1, ['OOO', 'OEO', 'OOO'], { O: 'obsidian', E: 'ender_eye' });
  FUEL.trapped_chest = 300;
  FeatureKit.sounds(['block.ender_chest.open', 'block.ender_chest.close']);
})();
