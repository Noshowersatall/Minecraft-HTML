// ===== Ocean ruins and swamp huts: loot, /locate, and the advancement hooks of this batch =====
// underwater_ruin_small / _big chests and ocean_ruin_warm / _cold archaeology (the sniffer egg is left out: no sniffers).
(function () {
  const RB = { randomBook: true }, EN = { ench: [5, 15] }, MAP = { treasureMap: true };
  Object.assign(LOOT_TABLES, {
    underwater_ruin_small: [
      { rolls: [2, 8], entries: [['coal', 10, 1, 4], ['stone_axe', 2], ['rotten_flesh', 5], ['emerald', 1], ['wheat', 10, 2, 3]] },
      { rolls: [1, 1], entries: [['leather_chestplate', 1], ['golden_helmet', 1], ['fishing_rod', 5, 1, 1, EN], ['filled_map', 5, 1, 1, MAP]] },
    ],
    underwater_ruin_big: [
      { rolls: [2, 8], entries: [['coal', 10, 1, 4], ['gold_nugget', 10, 1, 3], ['emerald', 1], ['wheat', 10, 2, 3]] },
      { rolls: [1, 1], entries: [['golden_apple', 1], ['enchanted_book', 5, 1, 1, RB], ['leather_chestplate', 1], ['golden_helmet', 1], ['fishing_rod', 5, 1, 1, EN], ['filled_map', 10, 1, 1, MAP]] },
    ],
    ocean_ruin_warm_archaeology: [{ rolls: [1, 1], entries: [['angler_pottery_sherd', 1], ['shelter_pottery_sherd', 1], ['snort_pottery_sherd', 1], ['iron_axe', 1], ['emerald', 2], ['wheat', 2], ['wooden_hoe', 2], ['coal', 2], ['gold_nugget', 2]] }],
    ocean_ruin_cold_archaeology: [{ rolls: [1, 1], entries: [['blade_pottery_sherd', 1], ['explorer_pottery_sherd', 1], ['mourner_pottery_sherd', 1], ['plenty_pottery_sherd', 1], ['iron_axe', 1], ['emerald', 2], ['wheat', 2], ['wooden_hoe', 2], ['coal', 2], ['gold_nugget', 2]] }],
  });
  // the enchanted fishing rod option goes through the options roller
  const rl = rollLoot;
  rollLoot = function (table, r) {
    if (table === 'underwater_ruin_small' || table === 'underwater_ruin_big') {
      const T = LOOT_TABLES[table]; const out = [];
      for (const pool of T) {
        const n = pool.rolls[0] + Math.floor(r() * (pool.rolls[1] - pool.rolls[0] + 1)); const tot = pool.entries.reduce((a, e) => a + e[1], 0);
        for (let i = 0; i < n; i++) {
          let k = r() * tot; let e = pool.entries[0]; for (const x of pool.entries) { k -= x[1]; if (k < 0) { e = x; break; } }
          if (!ITEMS[e[0]]) continue; const o = e[4];
          if (o && (o.randomBook || o.treasureMap)) { LOOT_TABLES._one = [{ rolls: [1, 1], entries: [e] }]; out.push(...rl('_one', r)); continue; }
          const s = makeStack(e[0], e[2] ? e[2] + Math.floor(r() * (e[3] - e[2] + 1)) : 1);
          if (o && o.ench && typeof selectEnchantments === 'function') { const lv = o.ench[0] + Math.floor(r() * (o.ench[1] - o.ench[0] + 1)); const list = selectEnchantments(new JavaRandom(Math.floor(r() * 2147483647)), s.id, lv); if (list.length) { s.ench = {}; for (const [en, l] of list) s.ench[en] = l; } }
          out.push(s);
        }
      }
      return out;
    }
    return rl(table, r);
  };
  // the cat of the swamp hut is black
  const sm = GenSpawns.handlers.struct_mob;
  GenSpawns.handlers.struct_mob = (g, dim, be) => {
    if (be.mob === 'cat' && MOB_TYPES.cat) { const m = new Mob(g, dim.id, be.ex, be.ey, be.ez, 'cat'); m.persistent = true; if (MOB_TYPES.cat.setVariant) MOB_TYPES.cat.setVariant(m, 'all_black'); g.addEntity(m); return; }
    return sm(g, dim, be);
  };
  // /locate: swamp_hut, ocean_ruin_cold, ocean_ruin_warm
  const NEW = ['ocean_ruin_cold', 'ocean_ruin_warm', 'swamp_hut'];
  const lf = BlockLogic.Locate.find;
  BlockLogic.Locate.find = function (g, kind, x, z) {
    if (!/^ocean_ruin_(cold|warm)$/.test(kind)) return lf.call(this, g, kind, x, z);
    const wg = g.worldGen; const def = OWS.defs.find(d => d.name === 'ocean_ruin'); if (!wg || !def) return null; const warm = kind === 'ocean_ruin_warm';
    const S = def.spacing * 16, rx0 = Math.floor(x / S), rz0 = Math.floor(z / S); let best = null, bd = 1e30;
    for (let r = 0; r <= 16 && !best; r++) for (let rx = rx0 - r; rx <= rx0 + r; rx++) for (let rz = rz0 - r; rz <= rz0 + r; rz++) {
      if (Math.max(Math.abs(rx - rx0), Math.abs(rz - rz0)) !== r) continue; const L = OWS.layout(wg, def, rx, rz); if (!L || L.warm !== warm) continue;
      const px = L.x0 + (L.w >> 1), pz = L.z0 + (L.d >> 1); const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = { x: px, z: pz }; }
    }
    return best;
  };
  const bd = Commands.build;
  Commands.build = function () { const r = bd.apply(this, arguments); const L = this.defs.locate; if (L && L.v && L.v[0] && L.v[0][1]) { const v = L.v[0][1].values; for (const n of NEW) if (!v.includes(n)) v.push(n, 'minecraft:' + n); } return r; };

  // advancement hooks: riding a strider; 50 blocks on lava in the overworld; a pot of four sherds
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    try {
      const p = this.player, A = window.Advancements; if (!p || !A) return r;
      const v = p.vehicle;
      if (v && v.isMob && v.mobType === 'strider') {
        A.event(this, 'ride_strider');
        if (p.dim === 0) { const lava = (this.dim.getBlock(Math.floor(v.x), Math.floor(v.y - 0.2), Math.floor(v.z)) & ID_MASK) === BID.lava; if (!v._ow) v._ow = { x: v.x, z: v.z }; if (!lava) v._ow = { x: v.x, z: v.z }; else if (Math.hypot(v.x - v._ow.x, v.z - v._ow.z) >= 50) A.event(this, 'ride_strider_ow'); }
      }
      if (this.world && this.world.tickCount % 20 === 13) for (const s of p.inv) if (s && s.id === 'decorated_pot' && s.sherds && s.sherds.every(x => x !== 'brick')) { A.event(this, 'careful_restoration'); break; }
    } catch (e) { /* advancements are best-effort */ }
    return r;
  };
})();
