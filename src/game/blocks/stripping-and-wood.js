// ===== Stripping logs, and wood blocks =====
// AxeItem.STRIPPABLES: using an axe on a log, wood, stem, hyphae or bamboo block strips its bark (the axis stays). Wood
// and hyphae are bark on all six sides (3 from 4 logs); stripped and bark blocks make planks, burn and smelt to charcoal.
(function () {
  const STRIP = {};
  for (const w of LOG_WOODS) { STRIP[w + '_log'] = 'stripped_' + w + '_log'; STRIP[w + '_wood'] = 'stripped_' + w + '_wood'; }
  for (const w of ['crimson', 'warped']) { STRIP[w + '_stem'] = 'stripped_' + w + '_stem'; STRIP[w + '_hyphae'] = 'stripped_' + w + '_hyphae'; }
  STRIP.bamboo_block = 'stripped_bamboo_block';
  for (const k of Object.keys(STRIP)) if (BID[k] === undefined || BID[STRIP[k]] === undefined) delete STRIP[k];
  window.STRIPPABLE = STRIP;
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && hit && /_axe$/.test(stack.id) && this.player.gamemode !== 'adventure') {
      const d = BLOCKS[hit.v & ID_MASK]; const to = STRIP[d.name];
      if (to) {
        this.dim.setBlock(hit.x, hit.y, hit.z, mkb(BID[to], hit.v >>> META_SHIFT));
        this.sound.at('item.axe.strip', hit.x, hit.y, hit.z, 1, 1, 'block');
        if (!this.player.creative) this.damageHeld(1); this.swingHand(); return true;
      }
    }
    return ui.apply(this, arguments);
  };
  // ---------- recipes, fuel, tags ----------
  for (const w of LOG_WOODS) {
    const P = w + '_planks'; if (!ITEMS[P]) continue;
    for (const n of ['stripped_' + w + '_log', w + '_wood', 'stripped_' + w + '_wood']) { shapeless(P, 4, [n]); FUEL[n] = 300; SMELT[n] = ['charcoal', 0.15]; if (TAGS.logs) TAGS.logs.push(n); }
    shaped(w + '_wood', 3, ['LL', 'LL'], { L: w + '_log' }); shaped('stripped_' + w + '_wood', 3, ['LL', 'LL'], { L: 'stripped_' + w + '_log' });
  }
  for (const w of ['crimson', 'warped']) {
    const P = w + '_planks'; if (!ITEMS[P]) continue;
    for (const n of ['stripped_' + w + '_stem', w + '_hyphae', 'stripped_' + w + '_hyphae']) shapeless(P, 4, [n]);
    shaped(w + '_hyphae', 3, ['LL', 'LL'], { L: w + '_stem' }); shaped('stripped_' + w + '_hyphae', 3, ['LL', 'LL'], { L: 'stripped_' + w + '_stem' });
  }
  if (ITEMS.bamboo_planks) { shapeless('bamboo_planks', 2, ['stripped_bamboo_block']); FUEL.stripped_bamboo_block = 300; }
  FeatureKit.sounds(['item.axe.strip']);
})();
