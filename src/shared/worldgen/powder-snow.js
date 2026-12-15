// ===== Powder snow patches on snowy slopes and in groves (generation) =====
// The surface rules' powder_snow noise band: powder snow on top (and in the layer below, in a narrower band).
(function () {
  if (typeof WorldGen2 === 'undefined') return;
  const sr = WorldGen2.prototype.surfaceRule;
  WorldGen2.prototype.surfaceRule = function (bio, x, z, y, steep) {
    const out = sr.call(this, bio, x, z, y, steep);
    try {
      const n = bio.name; if ((n === 'snowy_slopes' || n === 'grove') && y >= SEA_LEVEL - 1 && BID.powder_snow !== undefined && out[0] === BID.snow_block) {
        const pn = this.nSurf.n2(x / 9 + 731.5, z / 9 - 412.25);
        if (pn > 0.35 && pn < 0.6) return [BID.powder_snow, pn > 0.45 && pn < 0.58 ? BID.powder_snow : out[1], out[2], out[3]];
      }
    } catch (e) { }
    return out;
  };
})();
