// ===== Lunge and the spears' enchantments =====
// Lunge (1.21.11, spears): a jab pushes you forward (0.45 per level, more hunger); spears take Sharpness, Smite, Bane of
// Arthropods, Knockback, Fire Aspect, Looting and Lunge.
(function () {
  ENCHANTS.lunge = ['Lunge', 3, 5, [5, 8], [25, 8], 'spear', null, 2];
  const fits = itemFits;
  itemFits = function (cat, id) { const it = ITEMS[id]; if (it && it.spear && (cat === 'spear' || cat === 'sword' || cat === 'sword_axe')) return true; return fits(cat, id); };
  const olc = Game.prototype.onLeftClick;
  Game.prototype.onLeftClick = function () {
    const p = this.player; const st = p && p.heldStack(); const it = st && ITEMS[st.id];
    const lv = it && it.spear ? enchLevel(st, 'lunge') : 0; const ready = lv && p.attackStrength(0.5) > 0.9 && !p.inWater && !p.vehicle && !p.flying && (p.food > 6 || p.creative);
    const r = olc.apply(this, arguments);
    if (ready) { const k = 0.45 * lv; p.vx -= Math.sin(p.yaw) * k; p.vz -= Math.cos(p.yaw) * k; if (!p.creative) p.addExhaustion(4 * lv); this.sound.play('item.spear.lunge_' + Math.min(3, lv), [p.x, p.y + 1, p.z], 1, 1, 'player'); }
    return r;
  };
})();
