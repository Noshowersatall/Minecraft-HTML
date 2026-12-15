// ===== Chest boats and the bamboo chest raft =====
// 27 slots; sneak-use, or the inventory key while riding, opens it; breaking it drops the chest boat and what it holds
// (VehicleEntity.destroy + ContainerEntity.chestVehicleDestroyed). Hoppers cannot reach them; in multiplayer the
// contents are kept on the host.
(function () {
  const G = () => Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const CB_WOODS = BOAT_WOODS.filter(w => w !== 'bamboo');
  const cbItem = (w) => w === 'bamboo' ? 'bamboo_chest_raft' : w + '_chest_boat';
  for (const w of CB_WOODS.concat(['bamboo'])) { const id = cbItem(w); if (!ITEMS[id]) { I(id, { maxStack: 1, boat: w, chestBoat: true }); texReg(id, 'item'); ITEM_LOOK[id] = ['boat', (WOOD_COL[w] || ['#a08050'])[0], '#e0c090', '#7a5a2a']; } }
  window.makeChestBoat = function (b) { b.chest = true; b.items = b.items && b.items.length === 27 ? b.items : new Array(27).fill(null); b.dropItem = cbItem(b.wood); return b; };
  const chestParts = (raft) => ({
    chest_bottom: { p: [-2, raft ? -10 : -5, -6], r: [0, -Math.PI / 2, 0], c: [{ o: [0, 0, 0], s: [12, 8, 12], uv: [0, 76] }] },
    chest_lid: { p: [-2, raft ? -14 : -9, -6], r: [0, -Math.PI / 2, 0], c: [{ o: [0, 0, 0], s: [12, 4, 12], uv: [0, 59] }] },
    chest_lock: { p: [-1, raft ? -11 : -6, -1], r: [0, -Math.PI / 2, 0], c: [{ o: [0, 0, 0], s: [2, 4, 1], uv: [0, 59] }] },
  });
  MODELS.chest_boat = { tex: [128, 128], yOffset: MODELS.boat.yOffset, parts: Object.assign({}, MODELS.boat.parts, chestParts(false)) };
  if (MODELS.raft) MODELS.chest_raft = { tex: [128, 128], yOffset: MODELS.raft.yOffset, parts: Object.assign({}, MODELS.raft.parts, chestParts(true)) };
  for (const w of BOAT_WOODS) {
    MODELS['chest_boat_' + w] = w === 'bamboo' ? MODELS.chest_raft : MODELS.chest_boat; ENTITY_TEX_PATHS['chest_boat_' + w] = ['entity/chest_boat/' + w + '.png'];
    SKIN_PAINTERS['chest_boat_' + w] = () => paintModelSkin('chest_boat_' + w, (name, c, face, x, y) => { if (name.startsWith('chest')) return [name === 'chest_lock' ? '#c0c0c0' : '#a8763c', 1, 12]; const base = (WOOD_COL[w] || ['#a08050', '#806030'])[0]; if (name.includes('paddle')) return ['#8a6a3a', 1, 10]; return [(y % 4 === 3) ? (WOOD_COL[w] || ['', '#806030'])[1] : base, 1, 16]; });
  }
  const openBoat = (g, e) => { UI.open('chest', { be: { type: 'chest_boat', boat: e, x: Math.floor(e.x), y: Math.floor(e.y), z: Math.floor(e.z), items: e.items }, title: itemName(cbItem(e.wood)) }); g.sound.at('block.chest.open', e.x, e.y, e.z, 0.5, 0.9 + Math.random() * 0.1); };
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (e && e.type === 'boat' && e.chest && this.player.sneaking && !this.player.vehicle) { openBoat(this, e); return true; }
    return ie.apply(this, arguments);
  };
  // the inventory key while riding a chest boat opens the boat's chest
  const uo = UI.open;
  UI.open = function (name, data) {
    const g = G(); const v = g && g.player && g.player.vehicle;
    if ((name === 'inventory' || name === 'creative') && v && v.type === 'boat' && v.chest && !data) { openBoat(g, v); return; }
    return uo.apply(this, arguments);
  };
  // chest boat inventories are not block entities
  const mb = markBE; markBE = function (dim, be) { if (be && be.boat) return; return mb.apply(this, arguments); };
  if (typeof NetClient !== 'undefined' && NetClient.checkContainer) { const cc = NetClient.checkContainer; NetClient.checkContainer = function () { if (UI.data && UI.data.be && UI.data.be.boat) return; return cc.apply(this, arguments); }; }
  if (typeof chestSound === 'function') { const cs = chestSound; chestSound = function (v, what) { if (UI.data && UI.data.be && UI.data.be.boat) return 'block.chest.' + what; return cs.apply(this, arguments); }; }
  // breaking a chest boat spills it (VehicleEntity.destroy + ContainerEntity.chestVehicleDestroyed)
  const vh = Boat.prototype.hurt;
  Boat.prototype.hurt = function () { const r = vh.apply(this, arguments); if (this.removed && this.chest && this.items) { for (const s of this.items) if (s) this.game.spawnItem(this.dim, this.x, this.y + 0.3, this.z, s); this.items = this.items.map(() => null); if (UI.data && UI.data.be && UI.data.be.boat === this) UI.close(); } return r; };
  // placing: the boat code places a plain boat; make it a chest boat
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const id = stack && stack.id;
    if (ITEMS[id] && ITEMS[id].chestBoat) { this._mkChest = true; try { return ui.apply(this, arguments); } finally { this._mkChest = false; } }
    return ui.apply(this, arguments);
  };
  const ae = Game.prototype.addEntity;
  Game.prototype.addEntity = function (e) { if (this._mkChest && e && e.type === 'boat' && !e.chest) makeChestBoat(e); return ae.apply(this, arguments); };
  // recipes, fuel
  for (const w of CB_WOODS.concat(['bamboo'])) { const boat = w === 'bamboo' ? 'bamboo_raft' : w + '_boat'; if (ITEMS[boat]) shapeless(cbItem(w), 1, ['chest', boat]); }
  for (const w of CB_WOODS.concat(['bamboo'])) FUEL[cbItem(w)] = 1200;
})();
