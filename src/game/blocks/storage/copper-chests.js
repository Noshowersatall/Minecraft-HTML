// ===== Copper chests =====
// 1.21.9: chests that weather like copper (game/blocks/copper.js); an axe scrapes them back. There is no honeycomb to wax
// them, as there are no bees.
(function () {
  shaped('copper_chest', 1, ['CCC', 'CXC', 'CCC'], { C: 'copper_ingot', X: 'chest' });
  for (const b of BLOCKS) if (b.copperKind === 'chest' && ITEMS[b.name]) { ITEMS[b.name].blockTex = true; }
  FeatureKit.sounds(['copper_chest', 'copper_chest_weathered', 'copper_chest_oxidized'].flatMap(k => ['block.' + k + '.open', 'block.' + k + '.close']));
})();
