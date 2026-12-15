// ===== Batch 12: building block sets =====
// Crimson and warped wood sets; the tuff family (1.21); red sandstone; quartz bricks, chiseled and smooth quartz with
// their slabs and stairs; blackstone and polished blackstone pieces; red, chiseled and cracked nether bricks; end stone
// brick, mud brick, andesite, diorite, granite, mossy stone brick, deepslate brick and tile walls; polished deepslate
// pieces and cracked deepslate tiles; infested deepslate; the 16 stained glass panes; raw ore blocks; blue ice. Recipes
// are the vanilla crafting, smelting and stonecutting ones (the stonecutter list is rebuilt from the crafting recipes).
(function () {
  const has = (out) => RECIPES.some(r => r.out === out);
  const S = (out, n, rows, key) => { if (ITEMS[out]) shaped(out, n, rows, key); };
  const slabs = (n, m) => { S(n + '_slab', 6, ['MMM'], { M: m }); };
  const stairs = (n, m) => { S(n + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: m }); };
  const walls = (n, m) => { S(n + '_wall', 6, ['MMM', 'MMM'], { M: m }); };
  const set3 = (n, m) => { slabs(n, m); stairs(n, m); walls(n, m); };
  // nether wood sets
  for (const w of ['crimson', 'warped']) {
    const P = w + '_planks';
    stairs(w, P); slabs(w, P);
    S(w + '_fence', 3, ['PSP', 'PSP'], { P, S: 'stick' }); S(w + '_fence_gate', 1, ['SPS', 'SPS'], { P, S: 'stick' });
    S(w + '_door', 3, ['PP', 'PP', 'PP'], { P }); S(w + '_trapdoor', 2, ['PPP', 'PPP'], { P });
    shapeless(w + '_button', 1, [P]); S(w + '_pressure_plate', 1, ['PP'], { P });
  }
  // tuff
  set3('tuff', 'tuff');
  S('polished_tuff', 4, ['MM', 'MM'], { M: 'tuff' }); set3('polished_tuff', 'polished_tuff');
  S('tuff_bricks', 4, ['MM', 'MM'], { M: 'polished_tuff' }); set3('tuff_brick', 'tuff_bricks');
  S('chiseled_tuff', 1, ['M', 'M'], { M: 'tuff_slab' }); S('chiseled_tuff_bricks', 1, ['M', 'M'], { M: 'tuff_brick_slab' });
  // sandstone and red sandstone
  S('red_sandstone', 1, ['MM', 'MM'], { M: 'red_sand' });
  S('cut_red_sandstone', 4, ['MM', 'MM'], { M: 'red_sandstone' });
  S('chiseled_red_sandstone', 1, ['M', 'M'], { M: 'red_sandstone_slab' });
  set3('red_sandstone', 'red_sandstone'); slabs('cut_red_sandstone', 'cut_red_sandstone'); slabs('smooth_red_sandstone', 'smooth_red_sandstone'); stairs('smooth_red_sandstone', 'smooth_red_sandstone');
  if (!has('cut_sandstone')) S('cut_sandstone', 4, ['MM', 'MM'], { M: 'sandstone' });
  slabs('cut_sandstone', 'cut_sandstone'); slabs('smooth_sandstone', 'smooth_sandstone'); stairs('smooth_sandstone', 'smooth_sandstone');
  SMELT.red_sandstone = ['smooth_red_sandstone', 0.1]; if (!SMELT.sandstone) SMELT.sandstone = ['smooth_sandstone', 0.1];
  // quartz
  S('quartz_bricks', 4, ['MM', 'MM'], { M: 'quartz_block' });
  slabs('quartz', 'quartz_block'); stairs('quartz', 'quartz_block');
  S('chiseled_quartz_block', 1, ['M', 'M'], { M: 'quartz_slab' });
  if (!has('quartz_pillar')) S('quartz_pillar', 2, ['M', 'M'], { M: 'quartz_block' });
  SMELT.quartz_block = ['smooth_quartz', 0.1]; slabs('smooth_quartz', 'smooth_quartz'); stairs('smooth_quartz', 'smooth_quartz');
  // blackstone
  set3('blackstone', 'blackstone'); set3('polished_blackstone', 'polished_blackstone');
  shapeless('polished_blackstone_button', 1, ['polished_blackstone']); S('polished_blackstone_pressure_plate', 1, ['PP'], { P: 'polished_blackstone' });
  // nether bricks
  S('red_nether_bricks', 1, ['NW', 'WN'], { N: 'nether_brick', W: 'nether_wart' }); set3('red_nether_brick', 'red_nether_bricks');
  S('chiseled_nether_bricks', 1, ['M', 'M'], { M: 'nether_brick_slab' }); SMELT.nether_bricks = ['cracked_nether_bricks', 0.1];
  walls('nether_brick', 'nether_bricks');
  // end stone bricks, mud bricks, stone walls, deepslate
  set3('end_stone_brick', 'end_stone_bricks'); set3('mud_brick', 'mud_bricks');
  for (const [n, m] of [['andesite', 'andesite'], ['diorite', 'diorite'], ['granite', 'granite'], ['mossy_stone_brick', 'mossy_stone_bricks'], ['deepslate_brick', 'deepslate_bricks'], ['deepslate_tile', 'deepslate_tiles']]) walls(n, m);
  set3('polished_deepslate', 'polished_deepslate'); SMELT.deepslate_tiles = ['cracked_deepslate_tiles', 0.1];
  // stained glass panes: 16 from 6 stained glass, or 8 glass panes around a dye
  for (const c of COLORS) {
    const p = c + '_stained_glass_pane'; if (!ITEMS[p]) continue;
    S(p, 16, ['GGG', 'GGG'], { G: c + '_stained_glass' }); S(p, 8, ['PPP', 'PDP', 'PPP'], { P: 'glass_pane', D: c + '_dye' });
    ITEMS[p].tex = c + '_stained_glass'; ITEMS[p].flat = true; ITEMS[p].blockTex = false;
  }
  // raw ore blocks, blue ice
  for (const m of ['iron', 'copper', 'gold']) { S('raw_' + m + '_block', 1, ['RRR', 'RRR', 'RRR'], { R: 'raw_' + m }); shapeless('raw_' + m, 9, ['raw_' + m + '_block']); }
  if (!has('packed_ice')) S('packed_ice', 1, ['III', 'III', 'III'], { I: 'ice' });
  S('blue_ice', 1, ['III', 'III', 'III'], { I: 'packed_ice' });
  // stonecutting: rebuild the list now that the new crafting recipes exist (keeping entries other files added by hand)
  if (typeof STONECUT !== 'undefined' && typeof buildStonecut === 'function') {
    const old = {}; for (const k of Object.keys(STONECUT)) { old[k] = STONECUT[k]; delete STONECUT[k]; }
    buildStonecut();
    for (const k of Object.keys(old)) {
      const cur = STONECUT[k] || (STONECUT[k] = []);
      for (const [to, n] of old[k]) { const e = cur.find(x => x[0] === to); if (!e) cur.push([to, n]); }
      cur.sort((a, b) => (ITEM_ORDER.indexOf(a[0]) - ITEM_ORDER.indexOf(b[0])) || a[0].localeCompare(b[0]));
    }
  }
  // nether wood is not furnace fuel (vanilla #non_flammable_wood)
  for (const b of BLOCKS) if (/^(crimson|warped)_/.test(b.name)) delete FUEL[b.name];
})();
