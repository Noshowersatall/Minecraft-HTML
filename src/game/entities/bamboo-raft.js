// ===== The bamboo raft =====
// RaftModel: a flat boat of bamboo planks.
(function () {
  MODELS.raft = { tex: [128, 64], yOffset: 0.375, parts: {
    bottom: { p: [0, -2.1, 1], r: [Math.PI / 2, 0, 0], c: [{ o: [-14, -11, -4], s: [28, 20, 4], uv: [0, 0] }, { o: [-14, -9, -8], s: [28, 16, 4], uv: [0, 0] }] },
    lpaddle: { p: [3, -4, 9], r: [0, 0, 0.19634955], c: [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [0, 24] }, { o: [-1.001, -3, 8], s: [1, 6, 7], uv: [0, 24] }] },
    rpaddle: { p: [3, -4, -9], r: [0, Math.PI, 0.19634955], c: [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [40, 24] }, { o: [0.001, -3, 8], s: [1, 6, 7], uv: [40, 24] }] },
  } };
  if (!BOAT_WOODS.includes('bamboo')) BOAT_WOODS.push('bamboo');
  MODELS.boat_bamboo = MODELS.raft; ENTITY_TEX_PATHS.boat_bamboo = ['entity/boat/bamboo.png'];
  SKIN_PAINTERS.boat_bamboo = () => paintModelSkin('boat_bamboo', (name, c, face, x, y) => { if (name.includes('paddle')) return ['#8a6a3a', 1, 10]; return [(x % 3 === 2) ? '#8a9a30' : '#d8c060', 1, 16]; });
  if (!ITEMS.bamboo_raft) { I('bamboo_raft', { maxStack: 1, boat: 'bamboo' }); texReg('bamboo_raft', 'item'); ITEM_LOOK.bamboo_raft = ['boat', '#d8c060', '#e0c090', '#8a9a30']; }
  if (ITEMS.bamboo_planks) shaped('bamboo_raft', 1, ['P P', 'PPP'], { P: 'bamboo_planks' });
})();
