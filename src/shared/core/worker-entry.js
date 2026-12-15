// ===== Worker entry (only active inside the generation worker) =====
const GEN_CACHE = {};
function genChunkMessage(seed, dim, cx, cz) {
  let g = GEN_CACHE[seed]; if (!g) { g = GEN_CACHE[seed] = makeWorldGen(seed); }
  const r = g.generate(dim, cx, cz);
  const light = computeChunkLight(r.sections, dim === 0);
  return { sections: r.sections, light, biomes: r.biomes, be: r.be || [] };
}
function biomesOnly(seed, dim, cx, cz) {
  let g = GEN_CACHE[seed]; if (!g) { g = GEN_CACHE[seed] = makeWorldGen(seed); }
  if (dim === 1) { const b = new Uint8Array(256); for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) b[z * 16 + x] = typeof NetherForest !== 'undefined' ? NetherForest.biomeAt(g, cx * 16 + x, cz * 16 + z).id : BIO.nether_wastes.id; return b; }
  if (g.biomesFor) return g.biomesFor(cx, cz);
  const b = new Uint8Array(256); const col = {};
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { g.column(cx * 16 + x, cz * 16 + z, col); b[z * 16 + x] = col.biome.id; }
  return b;
}
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = (e) => {
    const m = e.data;
    const t0 = performance.now();
    let r;
    try {
      if (m.type === 'gen') r = genChunkMessage(m.seed, m.dim, m.cx, m.cz);
      else if (m.type === 'light') r = { sections: m.sections, light: computeChunkLight(m.sections, m.dim === 0), biomes: biomesOnly(m.seed, m.dim, m.cx, m.cz) };
      else return;
    } catch (err) { self.postMessage({ type: m.type, id: m.id, error: String((err && err.message) || err) }); return; }
    const transfer = [];
    for (const s of r.sections) if (s) transfer.push(s.buffer);
    for (const s of r.light) if (s) transfer.push(s.buffer);
    self.postMessage({ type: m.type, id: m.id, dim: m.dim, cx: m.cx, cz: m.cz, sections: r.sections, light: r.light, biomes: r.biomes, be: r.be, ms: performance.now() - t0 }, transfer);
  };
}
