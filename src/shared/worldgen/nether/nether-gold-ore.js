// ===== Nether gold ore (generation) =====
// ore_gold_nether: OreFeature size 10, 10 per chunk at y 10..117 in netherrack (20 in the basalt deltas, ore_gold_deltas).
// Its own random stream, so the rest of the Nether is generated exactly as before.
(function () {
  if (typeof WorldGen === 'undefined') return;
  const nd = WorldGen.prototype.netherDecorate;
  WorldGen.prototype.netherDecorate = function (cx, cz, get, set) {
    const biomes = nd ? nd.call(this, cx, cz, get, set) : new Uint8Array(256).fill(BIO.nether_wastes.id);
    try {
      const NR = BID.netherrack, GO = BID.nether_gold_ore; if (GO === undefined) return biomes;
      const r = RNG(hash32(this.s, cx, cz, 1515));
      const deltas = BIO.basalt_deltas && biomes[8 * 16 + 8] === BIO.basalt_deltas.id;
      const n = deltas ? 20 : 10;
      for (let i = 0; i < n; i++) {
        const x = r.int(16), y = 10 + r.int(108), z = r.int(16);
        // an OreFeature blob of up to 10 blocks
        for (let k = 0; k < 10; k++) {
          const xx = clamp(x + r.range(-1, 1), 0, 15), yy = y + r.range(-1, 1), zz = clamp(z + r.range(-1, 1), 0, 15);
          if ((get(xx, yy, zz) & ID_MASK) === NR) set(xx, yy, zz, GO);
        }
      }
    } catch (e) { }
    return biomes;
  };
})();
