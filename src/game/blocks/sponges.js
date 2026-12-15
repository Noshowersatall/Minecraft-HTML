// ===== Sponges =====
// SpongeBlock: placed, or touched by water, it soaks up water up to 6 blocks away and 65 blocks in all (waterlogged blocks
// are drained; kelp, seagrass and bubble columns removed), then turns wet. A wet sponge dries at once in the Nether and
// in a furnace. Sponges only come from creative mode (there are no ocean monuments).
(function () {
  const G = () => Game.instance;
  if (typeof SMELT !== 'undefined') SMELT.wet_sponge = ['sponge', 0.15];
  FeatureKit.sounds(['block.sponge.absorb', 'block.wet_sponge.dries']);
  const SOAK_PLANTS = new Set(['kelp', 'kelp_plant', 'seagrass', 'tall_seagrass', 'bubble_column']);
  const Sponge = window.Sponge = {
    busy: false,
    // SpongeBlock.removeWaterBreadthFirstSearch: up to 6 steps away, 65 blocks counting the sponge itself
    absorb(dim, x, y, z) {
      if (this.busy) return false; this.busy = true;
      try {
        const g = BlockLogic.game || G(); const seen = new Set([x + ',' + y + ',' + z]); let q = [[x, y, z, 0]]; let n = 1; let removed = 0;
        while (q.length && n < 65) {
          const [cx, cy, cz, d] = q.shift(); if (d >= 6) continue;
          for (const D of DIRS) {
            const X = cx + D[0], Y = cy + D[1], Z = cz + D[2]; const key = X + ',' + Y + ',' + Z; if (seen.has(key)) continue; seen.add(key);
            const v = dim.getBlock(X, Y, Z); const def = BLOCKS[v & ID_MASK];
            const water = def.fluid === 'water' || aquaV(v); if (!water) continue;
            if (def.fluid === 'water') dim.setBlock(X, Y, Z, 0);
            else if (B_AQUA[def.id] === 2) dim.setBlock(X, Y, Z, v & ~(32 << META_SHIFT));
            else if (SOAK_PLANTS.has(def.name)) { if (g) for (const s of getBlockDrops(v, null, false)) g.spawnItem(dim.id, X + 0.5, Y + 0.5, Z + 0.5, s); dim.setBlock(X, Y, Z, 0); } // kelp, seagrass, bubble columns
            else continue;
            removed++; n++; q.push([X, Y, Z, d + 1]); if (n >= 65) break;
          }
        }
        if (removed > 0) { dim.setBlock(x, y, z, BID.wet_sponge); if (g) g.sound.at('block.sponge.absorb', x + 0.5, y + 0.5, z + 0.5, 1, 1, 'block'); return true; }
        return false;
      } finally { this.busy = false; }
    },
    dry(dim, x, y, z) { // WetSpongeBlock.onPlace in an ultrawarm dimension
      const g = BlockLogic.game || G(); dim.setBlock(x, y, z, BID.sponge);
      if (g) { g.sound.at('block.wet_sponge.dries', x + 0.5, y + 0.5, z + 0.5, 1, 0.9 + Math.random() * 0.2, 'block'); g.particles.colored(dim.id, x + 0.5, y + 1, z + 0.5, 0xffffff, 8, 0.6, 0.05, 15); }
    },
  };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments);
    const d = BLOCKS[v & ID_MASK];
    if (d.sponge === 1 && (old & ID_MASK) !== d.id) Sponge.absorb(dim, x, y, z);
    else if (d.sponge === 2 && dim.id === 1) Sponge.dry(dim, x, y, z);
    return r;
  };
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z, old, from) {
    const r = nc.apply(this, arguments);
    if (BLOCKS[dim.getBlock(x, y, z) & ID_MASK].sponge === 1) Sponge.absorb(dim, x, y, z);
    return r;
  };
})();
