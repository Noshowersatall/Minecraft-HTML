// ===== Soul torches, soul lanterns, soul campfires, the respawn anchor, the lodestone, spears =====
// RespawnAnchorBlock: charge it with glowstone (up to 4; light 0/3/7/11/15); in the Nether, use it to set your respawn
// point there, and each respawn spends a charge; anywhere else a charged anchor explodes (power 5, with fire).
// LodestoneBlock / CompassItem: use a compass on a lodestone to make a lodestone compass that points to it in that
// dimension (and spins if the lodestone is gone or you are elsewhere).
// Spears (1.21.11): a jab (attack) reaching 2 to 4.5 blocks that hits every mob along the line with knockback, with
// each tier's damage, attack speed and durability; and a charge (hold use) that hurts whatever you run into, the damage
// being your speed towards it times the tier's charge multiplier. The charge's engaged/tired/disengaged timings and the
// Lunge enchantment are approximations or left out (see the About screen).
(function () {
  const G = Game.prototype;
  // ---- soul torch / lantern / campfire ----
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    if (def.soulTorch) { const w = (v >>> META_SHIFT) & 7; return w ? { name: 'soul_wall_torch', props: { facing: FACING_NAMES[OPP[w - 1]] } } : { name: 'soul_torch', props: {} }; }
    if (def.anchor) return { name: def.name, props: { charges: Math.min(4, (v >>> META_SHIFT) & 7) } };
    return vs(def, v, get);
  };
  TAGS.soul_fire_base = ['soul_sand', 'soul_soil'];
  shaped('soul_torch', 4, ['C', 'S', 'B'], { C: '#coals', S: 'stick', B: '#soul_fire_base' });
  shaped('soul_lantern', 1, ['NNN', 'NTN', 'NNN'], { N: 'iron_nugget', T: 'soul_torch' });
  shaped('soul_campfire', 1, [' S ', 'SBS', 'LLL'], { S: 'stick', B: '#soul_fire_base', L: '#logs' });
  shaped('respawn_anchor', 1, ['CCC', 'GGG', 'CCC'], { C: 'crying_obsidian', G: 'glowstone' });
  shaped('lodestone', 1, ['SSS', 'SIS', 'SSS'], { S: 'chiseled_stone_bricks', I: 'iron_ingot' });
  if (ITEMS.lantern && ITEMS.soul_lantern) ITEMS.soul_lantern.blockTex = false;

  // ---- respawn anchor ----
  const ib = G.interactBlock;
  G.interactBlock = function (hit) {
    const id = hit.v & ID_MASK;
    if (id === BID.respawn_anchor) {
      const p = this.player, dim = this.dim, x = hit.x, y = hit.y, z = hit.z; const c = Math.min(4, (hit.v >>> META_SHIFT) & 7); const st = p.heldStack();
      if (st && st.id === 'glowstone' && c < 4) { dim.setBlock(x, y, z, mkb(id, c + 1)); if (!p.creative) this.consumeHeld(1); this.sound.at('block.respawn_anchor.charge', x, y, z, 1, 1, 'block'); if (c + 1 === 4 && window.Advancements) Advancements.event(this, 'charge_respawn_anchor'); this.swingHand(); return true; }
      if (c === 0) return false;
      if (dim.id !== 1) { // RespawnAnchorBlock.explode
        dim.setBlock(x, y, z, 0); this.explode(dim.id, x + 0.5, y + 0.5, z + 0.5, 5, null, true);
        for (let i = 0; i < 12; i++) { const X = x + Math.floor(Math.random() * 7) - 3, Y = y + Math.floor(Math.random() * 5) - 2, Z = z + Math.floor(Math.random() * 7) - 3; if (!(dim.getBlock(X, Y, Z) & ID_MASK) && B_SOLID[dim.getBlock(X, Y - 1, Z) & ID_MASK]) dim.setBlock(X, Y, Z, BID.fire); }
        return true;
      }
      const sp = p.spawn;
      if (!sp || sp.dim !== 1 || sp.x !== x || sp.y !== y || sp.z !== z) { p.spawn = { x, y, z, dim: 1, anchor: true }; this.sound.at('block.respawn_anchor.set_spawn', x, y, z, 1, 1, 'block'); this.chat('Respawn point set'); }
      this.swingHand(); return true;
    }
    if (id === BID.lodestone) {
      const p = this.player; const st = p.heldStack();
      if (st && st.id === 'compass') {
        const lc = Object.assign(makeStack('compass', 1), { lodestone: { x: hit.x, y: hit.y, z: hit.z, dim: this.dim.id } });
        if (p.creative || st.count > 1) { if (!p.creative) st.count--; if (!p.give(lc)) this.spawnItem(p.dim, p.x, p.y + 1, p.z, lc); }
        else p.inv[p.selected] = lc;
        this.sound.at('item.lodestone_compass.lock', hit.x, hit.y, hit.z, 1, 1, 'block'); if (window.Advancements) Advancements.event(this, 'use_lodestone'); this.swingHand(); return true;
      }
    }
    return ib.call(this, hit);
  };
  const rs = G.respawn;
  G.respawn = async function () {
    const p = this.player; const sp = p.spawn;
    if (sp && sp.anchor) {
      const w = this.world; const nd = w.dims && w.dims[1];
      if (nd && nd.isLoaded(sp.x, sp.z)) { const v = nd.getBlock(sp.x, sp.y, sp.z); const c = (v & ID_MASK) === BID.respawn_anchor ? Math.min(4, (v >>> META_SHIFT) & 7) : 0; if (!c) { p.spawn = null; this.chat('You have no home bed or charged respawn anchor, or it was obstructed', '#ccc'); return rs.apply(this, arguments); } }
      const keep = Object.assign({}, sp); p.spawn = { x: sp.x, y: sp.y + 1, z: sp.z, dim: 1, forced: true };
      const r = await rs.apply(this, arguments);
      p.spawn = keep;
      const d1 = this.world.dims[1]; const v = d1.getBlock(keep.x, keep.y, keep.z);
      if ((v & ID_MASK) === BID.respawn_anchor) { const c = Math.min(4, (v >>> META_SHIFT) & 7); if (c > 0) d1.setBlock(keep.x, keep.y, keep.z, mkb(BID.respawn_anchor, c - 1)); this.sound.at('block.respawn_anchor.deplete', keep.x, keep.y, keep.z, 1, 1, 'block'); }
      return r;
    }
    return rs.apply(this, arguments);
  };
  // ---- lodestone compass ----
  if (typeof Dial !== 'undefined') {
    const cv = Dial.compassValue;
    Dial.compassValue = function (g, s) {
      if (s && s.lodestone) {
        const p = g.player; const L = s.lodestone; if (!p || L.dim !== p.dim) return this.spin(g, 0.2);
        const d = g.dim; if (d.isLoaded(L.x, L.z) && (d.getBlock(L.x, L.y, L.z) & ID_MASK) !== BID.lodestone) return this.spin(g, 0.2);
        const v = (Math.atan2(L.x + 0.5 - p.x, -(L.z + 0.5 - p.z)) + p.yaw) / (Math.PI * 2); return ((v % 1) + 1) % 1;
      }
      return cv.apply(this, arguments);
    };
  }
  const itl = itemTooltipLines;
  itemTooltipLines = function (s) { const L = itl(s); if (s && s.id === 'compass' && s.lodestone && L.length) { if (typeof L[0] === 'string') L[0] = 'Lodestone Compass'; else L[0] = Object.assign({}, L[0], { text: 'Lodestone Compass' }); } return L; };

  // ---- spears ----
  const SPEARS = { // jab damage (total), attack speed, durability, charge multiplier, enchantability
    wooden: [1, 1.54, 59, 0.7], stone: [2, 1.33, 131, 0.82], copper: [2, 1.18, 190, 0.82], iron: [3, 1.05, 250, 0.95],
    golden: [1, 1.05, 32, 0.7], diamond: [4, 0.95, 1561, 1.075], netherite: [5, 0.87, 2031, 1.2],
  };
  const MAT = { wooden: '#planks', stone: '#stone_tool', copper: 'copper_ingot', iron: 'iron_ingot', golden: 'gold_ingot', diamond: 'diamond' };
  for (const t in SPEARS) {
    const id = t + '_spear'; if (ITEMS[id]) continue; const [dmg, as, dur] = SPEARS[t];
    texReg(id, 'item'); ITEM_LOOK[id] = ['stick', '#8a6a3a', t === 'golden' ? '#f0d040' : t === 'diamond' ? '#50e0d0' : t === 'netherite' ? '#4a3a3a' : t === 'iron' ? '#d8d8d8' : t === 'copper' ? '#d88a5a' : t === 'stone' ? '#8a8a8a' : '#a8844a', '#3a2a1a'];
    const d = I(id, { maxStack: 1, durability: dur, attack: dmg, attackSpeed: as, spear: t, tool: { type: 'spear', tier: t, lvl: 0, speed: 1 } }); d.name = t[0].toUpperCase() + t.slice(1) + ' Spear';
    if (MAT[t]) shaped(id, 1, ['  M', ' S ', 'S  '], { M: MAT[t], S: 'stick' });
  }
  const spearOf = (s) => s && ITEMS[s.id] && ITEMS[s.id].spear;
  const along = (g, minD, maxD) => { // every mob whose box the look ray crosses between minD and maxD
    const [ox, oy, oz] = g.eyePos(); const [dx, dy, dz] = g.lookDir(); const out = [];
    for (const e of g.entities) {
      if (e.removed || e.dead || e.dim !== g.player.dim || !(e.isMob || e.hittable) || e === g.player.vehicle) continue;
      if (Math.abs(e.x - ox) > maxD + 3 || Math.abs(e.z - oz) > maxD + 3) continue;
      const b = e.aabb(); b[0] -= 0.1; b[2] -= 0.1; b[3] += 0.1; b[5] += 0.1; const h = g.rayBox(ox, oy, oz, dx, dy, dz, b);
      if (h && h.t <= maxD && h.t >= minD) out.push({ e, t: h.t });
    }
    return out.sort((a, b) => a.t - b.t);
  };
  const olc = G.onLeftClick;
  G.onLeftClick = function () {
    const p = this.player; const st = p && p.heldStack(); const t = spearOf(st);
    if (!t || p.dead || p.spectator) return olc.apply(this, arguments);
    const bh = this.raycast(this.reach()); const hits = along(this, p.creative ? 0 : 2, 4.5).filter(h => !bh || h.t < bh.t);
    if (!hits.length) { const re = this.raycastEntity; this.raycastEntity = () => null; try { return olc.apply(this, arguments); } finally { this.raycastEntity = re; } } // nothing closer than 2 blocks can be hit
    this.swingHand(); const c = p.attackStrength(0.5); const wood = t === 'wooden';
    this.sound.play(wood ? 'item.spear_wood.attack' : 'item.spear.attack', [p.x, p.y + 1.5, p.z], 1, 1, 'player');
    let base = ITEMS[st.id].attack + 3 * p.effectLevel('strength') - 4 * p.effectLevel('weakness'); base *= 0.2 + c * c * 0.8;
    const sh = enchLevel(st, 'sharpness'); const bonus = sh ? (0.5 * sh + 0.5) * c : 0;
    let any = false;
    for (const { e } of hits) {
      if (e.isVehicle) { e.hurt(Math.max(0.2, base), p); continue; }
      if (e.hurt(base + bonus, p, 'player')) { any = true; const k = 0.4 * (0.5 + c * 0.5); e.vx = e.vx / 2 - Math.sin(p.yaw) * k; e.vz = e.vz / 2 - Math.cos(p.yaw) * k; if (e.onGround) e.vy = Math.min(0.4, e.vy / 2 + 0.3); }
    }
    if (any) { this.sound.play(wood ? 'item.spear_wood.hit' : 'item.spear.hit', [hits[0].e.x, hits[0].e.y + 1, hits[0].e.z], 1, 1, 'player'); if (!p.creative) this.damageHeld(1); if (window.Stats) try { Stats.add(this, 'damage_dealt', Math.round(base * 10)); } catch (e) { /* stats optional */ } }
    p.attackTicker = 0; return;
  };
  // the charge: hold use
  const ui = G.useItem;
  G.useItem = function (stack, hit, hand) {
    if (spearOf(stack) && hand !== 'off') { if (!this.spearCharge) { this.spearCharge = { t: 0, hit: new Set() }; this.sound.play(stack.id === 'wooden_spear' ? 'item.spear_wood.use' : 'item.spear.use', [this.player.x, this.player.y + 1.5, this.player.z], 1, 1, 'player'); } return true; }
    return ui.apply(this, arguments);
  };
  const ru = G.releaseUse;
  G.releaseUse = function () { this.spearCharge = null; return ru.apply(this, arguments); };
  const tk = G.tick;
  G.tick = function () {
    const r = tk.apply(this, arguments);
    const ch = this.spearCharge; const p = this.player; if (!ch || !p) return r;
    const st = p.heldStack(); const t = spearOf(st); if (!t || p.dead) { this.spearCharge = null; return r; }
    ch.t++;
    const phase = ch.t <= 60 ? 'engaged' : ch.t <= 120 ? 'tired' : 'disengaged'; if (phase === 'disengaged') return r;
    const mover = p.vehicle || p; const [lx, ly, lz] = this.lookDir();
    for (const { e } of along(this, 0, 4.5)) {
      if (ch.hit.has(e)) continue;
      const rel = ((mover.vx || 0) - (e.vx || 0)) * lx + ((mover.vy || 0) - (e.vy || 0)) * ly + ((mover.vz || 0) - (e.vz || 0)) * lz; const ms = rel * 20; // blocks per second towards it
      if (ms < 4.6) continue;
      ch.hit.add(e);
      const k = Math.min(1.5, ms * 0.08);
      if (phase === 'engaged') { const dmg = Math.round(ms * SPEARS[t][3] * 10) / 10; if (e.hurt(dmg, p, 'player')) { this.sound.play('item.spear.lunge_' + (1 + Math.floor(Math.random() * 3)), [e.x, e.y + 1, e.z], 1, 1, 'player'); if (!p.creative) this.damageHeld(1); } }
      e.vx += lx * k; e.vz += lz * k; e.vy = Math.max(e.vy, 0.25);
    }
    return r;
  };
  // the charging pose: held lowered forward like a lance (third person uses the bow pose)
  // spears in loot (Mounts of Mayhem): stone in ocean ruins, iron in buried treasure, diamond in bastions
  const addLoot = (table, entry) => { const T = LOOT_TABLES[table]; if (T && T[T.length - 1]) T[T.length - 1].entries.push(entry); };
  addLoot('underwater_ruin_small', ['stone_spear', 2]); addLoot('underwater_ruin_big', ['stone_spear', 2]);
  addLoot('buried_treasure', ['iron_spear', 3]); addLoot('bastion_treasure', ['diamond_spear', 3]);
})();
