// ===== Copper: oxidation, scraping, copper bulbs, lightning rods and lightning strikes, the crafter =====
// WeatheringCopper: every copper block (block, cut, chiseled, grate, stairs, slab, door, trapdoor, bulb) turns exposed →
// weathered → oxidized on random ticks; an axe scrapes it back a stage; lightning on a rod cleans the copper under it.
// CopperBulbBlock: each rising redstone edge toggles it (light 15/12/8/4 by stage). LightningRodBlock: during thunder,
// lightning that would land within 64 blocks of a rod strikes the rod instead; it gives a redstone signal for 8 ticks.
// Elsewhere a strike sets fire and hurts what stands there (5). CrafterBlock: holds a 3x3 grid; a redstone pulse crafts
// one result and ejects it from its face (hoppers can fill it). There is no honeycomb (no bees), so nothing is waxed,
// and the crafter's slot toggling is left out.
(function () {
  const FACE6 = ['north', 'south', 'west', 'east', 'down', 'up'];
  const nameAt = (d, i) => { if (d.copperKind === 'block') return i ? COPPER_STAGES[i] + 'copper' : 'copper_block'; return COPPER_STAGES[i] + d.name.slice(d.copperBase.length); };
  // ---- block states ----
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT;
    if (def.copperKind === 'bulb') return { name: def.name, props: { lit: !!(m & 1), powered: !!(m & 2) } };
    if (def.rod) return { name: def.name, props: { facing: FACE6[m & 7], powered: !!(m & 8), waterlogged: false } };
    if (def.crafterBlock) { const f = m & 7; const o = f < 4 ? FACING_NAMES[f] + '_up' : f === 4 ? 'down_north' : 'up_north'; return { name: def.name, props: { orientation: o, triggered: !!(m & 8), crafting: !!(m & 16) } }; }
    if (def.copperKind === 'grate') return { name: def.name, props: { waterlogged: false } };
    return vs(def, v, get);
  };
  const s = 1 / 16; const box = (a) => a.map(q => q * s);
  const ROD = [[6, 6, 0, 10, 10, 16], [6, 6, 0, 10, 10, 16], [0, 6, 6, 16, 10, 10], [0, 6, 6, 16, 10, 10], [6, 0, 6, 10, 16, 10], [6, 0, 6, 10, 16, 10]];
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.rod) return [box(ROD[(v >>> META_SHIFT) & 7] || ROD[5])]; return bc(v, get); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.rod) return [box(ROD[(v >>> META_SHIFT) & 7] || ROD[5])]; return bs(v, get); };
  for (const b of BLOCKS) if (b.rod) b.placeMeta = (g, x, y, z, face) => face;
  BLOCKS[BID.crafter].placeMeta = (g) => { const p = g.player; return p.pitch < -0.8 ? 5 : p.pitch > 0.8 ? 4 : OPP[g.playerFacing()]; };
  if (typeof CONTAINER_SLOTS !== 'undefined') CONTAINER_SLOTS.crafter = 9;
  // ---- oxidation ----
  for (const b of BLOCKS) if (b.copperKind && b.copperStage < 3) B_RANDOM[b.id] = 1;
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.copperKind && def.copperStage < 3) {
      if (Math.random() < 0.05688889 * (def.copperStage === 0 ? 0.75 : 1)) {
        const n = nameAt(def, def.copperStage + 1); if (BID[n] === undefined) return;
        let nv = mkb(BID[n], v >>> META_SHIFT);
        if (def.door) { const m = v >>> META_SHIFT; const oy = m & 8 ? y - 1 : y + 1; const o = dim.getBlock(x, oy, z); if ((o & ID_MASK) === def.id) dim.setBlock(x, oy, z, mkb(BID[n], o >>> META_SHIFT)); }
        dim.setBlock(x, y, z, nv);
      }
      return;
    }
    return rt.apply(this, arguments);
  };
  const scrape = (dim, x, y, z, steps) => { const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; if (!d.copperKind || !d.copperStage) return false; const t = Math.max(0, d.copperStage - steps); const n = nameAt(d, t); dim.setBlock(x, y, z, mkb(BID[n], v >>> META_SHIFT)); if (d.door) { const m = v >>> META_SHIFT; const oy = m & 8 ? y - 1 : y + 1; const o = dim.getBlock(x, oy, z); if ((o & ID_MASK) === d.id) dim.setBlock(x, oy, z, mkb(BID[n], o >>> META_SHIFT)); } return true; };
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && hit && /_axe$/.test(stack.id)) {
      const d = BLOCKS[hit.v & ID_MASK];
      if (d.copperKind && d.copperStage > 0 && scrape(this.dim, hit.x, hit.y, hit.z, 1)) {
        this.sound.at('item.axe.scrape', hit.x, hit.y, hit.z, 1, 1, 'block'); this.particles.colored(this.dim.id, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 0x6ad8b8, 12, 1.1, 0.04, 16);
        if (!this.player.creative) this.damageHeld(1); this.swingHand(); return true;
      }
    }
    return ui.apply(this, arguments);
  };
  // ---- copper bulbs, lightning rods, the crafter: redstone ----
  const up = RS.update;
  RS.update = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.redstone === 'bulb') {
      const p = this.inputLevel(dim, x, y, z) > 0; const was = !!(m & 2);
      if (p && !was) { const lit = !(m & 1); dim.setBlock(x, y, z, mkb(d.id, (lit ? 1 : 0) | 2)); const g = BlockLogic.game; if (g) g.sound.at(lit ? 'block.copper_bulb.turn_on' : 'block.copper_bulb.turn_off', x, y, z, 1, 1, 'block'); }
      else if (!p && was) dim.setBlock(x, y, z, mkb(d.id, m & 1));
      return;
    }
    if (d.redstone === 'crafter') {
      const p = this.inputLevel(dim, x, y, z) > 0; const was = !!(m & 8);
      if (p && !was) { dim.setBlock(x, y, z, mkb(d.id, m | 8)); dim.scheduleTick(x, y, z, 4, 'crafter'); }
      else if (!p && was) dim.setBlock(x, y, z, mkb(d.id, m & ~8));
      return;
    }
    if (d.redstone === 'rod') return;
    return up.apply(this, arguments);
  };
  const wf = RS.weakFrom; RS.weakFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if (BLOCKS[v & ID_MASK].rod) return (v >>> META_SHIFT) & 8 ? 15 : 0; return wf.apply(this, arguments); };
  const sf = RS.strongFrom; RS.strongFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if (BLOCKS[v & ID_MASK].rod) { const m = v >>> META_SHIFT; return (m & 8) && d === OPP[m & 7] ? 15 : 0; } return sf.apply(this, arguments); };
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    if (kind === 'rod_off') { const v = dim.getBlock(x, y, z); if (BLOCKS[v & ID_MASK].rod) { dim.setBlock(x, y, z, mkb(v & ID_MASK, (v >>> META_SHIFT) & 7)); RS.notifyAround ? RS.notifyAround(dim, x, y, z) : null; } return; }
    if (kind === 'crafter') return Crafter.craft(dim, x, y, z);
    return st.apply(this, arguments);
  };
  const Crafter = window.Crafter = {
    craft(dim, x, y, z) {
      const g = BlockLogic.game; const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.crafter) return;
      const be = containerAt(dim, x, y, z); if (!be) return;
      const grid = be.items.map(s => s && s.count > 0 ? s : null);
      const r = grid.some(Boolean) ? (SpecialRecipes.match(grid) || (() => { const m = matchRecipe(grid.map(q => q ? q.id : null), 3); return m ? Object.assign(makeStack(m.out, m.n)) : null; })()) : null;
      if (!r) { if (g) g.sound.at('block.crafter.fail', x, y, z, 1, 1, 'block'); return; }
      for (let i = 0; i < 9; i++) { const s = be.items[i]; if (!s) continue; const rem = ITEMS[s.id] && ITEMS[s.id].remainder; s.count--; if (s.count <= 0) be.items[i] = rem ? makeStack(rem, 1) : null; }
      const f = (v >>> META_SHIFT) & 7; const D = DIRS[f]; const out = Object.assign({}, r, { count: r.count || 1 });
      if (g) {
        const e = g.spawnItem(dim.id, x + 0.5 + D[0] * 0.7, y + 0.5 + D[1] * 0.7 - (f === 4 ? 0.2 : 0), z + 0.5 + D[2] * 0.7, out);
        if (e) { e.vx = D[0] * 0.1; e.vy = D[1] * 0.1; e.vz = D[2] * 0.1; }
        g.sound.at('block.crafter.craft', x, y, z, 1, 1, 'block');
      }
      dim.setBlock(x, y, z, mkb(BID.crafter, (v >>> META_SHIFT) | 16)); dim.scheduleTick(x, y, z, 6, 'crafter_done');
      const c = dim.chunk(x >> 4, z >> 4); if (c) c.modified = true;
    },
  };
  const st2 = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) { if (kind === 'crafter_done') { const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.crafter) dim.setBlock(x, y, z, mkb(BID.crafter, (v >>> META_SHIFT) & ~16)); return; } return st2.apply(this, arguments); };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    if ((hit.v & ID_MASK) === BID.crafter) { const be = containerAt(this.dim, hit.x, hit.y, hit.z); UI.open('dispenser', { be, title: 'Crafter' }); return true; }
    return ib.call(this, hit);
  };
  // ---- lightning ----
  const Lightning = window.Lightning = {
    strike(g, x, z) {
      const d = g.dim; if (d.id !== 0) return null;
      // a lightning rod within 64 blocks takes the strike (the highest block of each column)
      let best = null, bd = 1e9;
      for (let dx = -64; dx <= 64; dx += 1) for (let dz = -64; dz <= 64; dz += 1) { if (dx * dx + dz * dz > 4096) continue; const X = x + dx, Z = z + dz; if (!d.isLoaded(X, Z)) continue; const y = d.heightAt(X, Z); const v = d.getBlock(X, y, Z); if (BLOCKS[v & ID_MASK].rod && ((v >>> META_SHIFT) & 7) === 5) { const k = dx * dx + dz * dz; if (k < bd) { bd = k; best = [X, y, Z]; } } }
      let tx, ty, tz;
      if (best) {
        [tx, ty, tz] = best; const v = d.getBlock(tx, ty, tz); d.setBlock(tx, ty, tz, mkb(v & ID_MASK, ((v >>> META_SHIFT) & 7) | 8)); d.scheduleTick(tx, ty, tz, 8, 'rod_off');
        // the copper it stands on is cleaned, and some around it
        if (BLOCKS[d.getBlock(tx, ty - 1, tz) & ID_MASK].copperKind) { scrape(d, tx, ty - 1, tz, 3); for (let i = 0; i < 5; i++) { const X = tx + Math.floor(Math.random() * 5) - 2, Y = ty - 1 + Math.floor(Math.random() * 3) - 1, Z = tz + Math.floor(Math.random() * 5) - 2; scrape(d, X, Y, Z, 1); } }
        ty++;
      } else {
        tx = x; tz = z; ty = d.heightAt(x, z) + 1;
        if (!(d.getBlock(tx, ty, tz) & ID_MASK) && g.world.rules.fire_tick !== false && g.world.difficulty !== 0) d.setBlock(tx, ty, tz, BID.fire);
        for (const e of g.entities.concat([g.player])) { if (!e || e.dead || e.removed || e.dim !== 0) continue; if (Math.hypot(e.x - tx - 0.5, e.y - ty, e.z - tz - 0.5) < 3) { e.hurt(5, null, 'lightning_bolt'); e.fireTicks = Math.max(e.fireTicks || 0, 160); } }
      }
      g.world.lightningFlash = 6; if (typeof SFX !== 'undefined') SFX.thunder(g, [tx + 0.5, ty, tz + 0.5]);
      if (g.particles) for (let k = 0; k < 40; k++) g.particles.colored(0, tx + 0.5 + (Math.random() - 0.5) * 0.4, ty + k * 1.5, tz + 0.5 + (Math.random() - 0.5) * 0.4, 0xe8f0ff, 2, 0.3, 0, 6);
      return [tx, ty, tz];
    },
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const w = this.world, p = this.player; if (!w || !p || this.dim.id !== 0) return r;
    if (w.weather && w.weather.thunder && Math.random() < 1 / 3000) { const a = Math.random() * Math.PI * 2, dd = Math.random() * 96; Lightning.strike(this, Math.floor(p.x + Math.cos(a) * dd), Math.floor(p.z + Math.sin(a) * dd)); }
    return r;
  };
  // ---- items, recipes ----
  for (const b of BLOCKS) if (b.rod && ITEMS[b.name]) ITEMS[b.name].flat = true;
  for (const b of BLOCKS) if (b.copperKind === 'door' && ITEMS[b.name]) { ITEMS[b.name].flat = true; ITEMS[b.name].blockTex = false; }
  COPPER_STAGES.forEach((stg, i) => {
    const blk = i ? stg + 'copper' : 'copper_block';
    shaped(stg + 'cut_copper', 4, ['CC', 'CC'], { C: blk });
    shaped(stg + 'copper_grate', 4, [' C ', 'C C', ' C '], { C: blk });
    shaped(stg + 'cut_copper_stairs', 4, ['C  ', 'CC ', 'CCC'], { C: stg + 'cut_copper' });
    shaped(stg + 'cut_copper_slab', 6, ['CCC'], { C: stg + 'cut_copper' });
    shaped(stg + 'chiseled_copper', 1, ['S', 'S'], { S: stg + 'cut_copper_slab' });
    shaped(stg + 'copper_bulb', 4, [' C ', 'CBC', ' R '], { C: blk, B: 'blaze_rod', R: 'redstone' });
  });
  shaped('copper_door', 3, ['CC', 'CC', 'CC'], { C: 'copper_ingot' });
  shaped('copper_trapdoor', 1, ['CC', 'CC'], { C: 'copper_ingot' });
  shaped('lightning_rod', 1, ['C', 'C', 'C'], { C: 'copper_ingot' });
  shaped('crafter', 1, ['III', 'ICI', 'RDR'], { I: 'iron_ingot', C: 'crafting_table', R: 'redstone', D: 'dropper' });
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['copper_bulb.turn_on', 'copper_bulb.turn_off', 'crafter.craft', 'crafter.fail', 'copper_door.open', 'copper_door.close', 'copper_trapdoor.open', 'copper_trapdoor.close']) s.add('block.' + k); s.add('item.axe.scrape'); s.add('item.axe.wax_off'); for (const k of ['copper', 'copper_grate', 'copper_bulb']) for (const a of ['break', 'step', 'place', 'hit', 'fall']) s.add('block.' + k + '.' + a); return s; };
})();
