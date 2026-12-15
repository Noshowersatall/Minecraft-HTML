// ===== The enchanted golden apple =====
// Regeneration II for 20 s, Absorption IV for 2 min, Resistance and Fire Resistance for 5 min; the golden apple's picture
// with the enchantment glint. Not craftable (as in vanilla): found in dungeon, mineshaft, desert pyramid and ruined portal
// chests.
(function () {
  // the same picture as the golden apple, with the enchantment glint
  if (!ITEMS.enchanted_golden_apple) { const d = I('enchanted_golden_apple', { food: { hunger: 4, sat: 9.6, always: true, effects: [{ id: 'regeneration', dur: 400, amp: 1, chance: 1 }, { id: 'absorption', dur: 2400, amp: 3, chance: 1 }, { id: 'resistance', dur: 6000, amp: 0, chance: 1 }, { id: 'fire_resistance', dur: 6000, amp: 0, chance: 1 }] }, foil: true, rarity: 'epic', tex: ITEMS.golden_apple.tex || 'golden_apple' }); d.name = 'Enchanted Golden Apple'; }
  { // chests: simple_dungeon (2), abandoned_mineshaft (1), ruined_portal (1); desert_pyramid already names it
    const fill = (t, pool, idx, id) => { const P = LOOT_TABLES[t] && LOOT_TABLES[t][pool]; if (P && P.entries[idx] && P.entries[idx][0] === null) P.entries[idx][0] = id; };
    fill('simple_dungeon', 0, 2, 'enchanted_golden_apple'); fill('abandoned_mineshaft', 0, 1, 'enchanted_golden_apple');
    const rp = LOOT_TABLES.ruined_portal && LOOT_TABLES.ruined_portal[0]; if (rp) { const i = rp.entries.findIndex(e => e[0] === 'gold_block'); if (i > 0 && rp.entries[i - 1][0] === null && rp.entries[i - 1][1] === 1) rp.entries[i - 1][0] = 'enchanted_golden_apple'; }
  }
})();
