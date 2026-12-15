// ===== Small helpers the feature files share: a new item, wearing out what a hand holds, extra sound events =====
const FeatureKit = {
  rnd: (n) => Math.floor(Math.random() * n),
  // a new item with its display name and the look it has without the imported pack (see ITEM_LOOK)
  item(id, name, props, look) { if (ITEMS[id]) return ITEMS[id]; texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, props || {}); d.name = name; return d; },
  // damage the stack in a hand by n (Unbreaking applies); a broken one may turn into another item (hurtAndConvertOnBreak)
  hurtHandStack(g, hand, n, into) {
    const p = g.player; if (p.creative) return; const s = hand === 'off' ? p.offhand : p.inv[p.selected]; if (!s || !ITEMS[s.id].durability) return;
    const ub = enchLevel(s, 'unbreaking'); if (ub > 0) { let k = 0; for (let i = 0; i < n; i++) if (FeatureKit.rnd(ub + 1) === 0) k++; n = k; }
    s.damage = (s.damage || 0) + n;
    if (s.damage >= ITEMS[s.id].durability) { const r = into ? makeStack(into, 1) : null; if (hand === 'off') p.offhand = r; else p.inv[p.selected] = r; g.sound.play('entity.item.break', [p.x, p.y + 1, p.z], 0.8, 0.8 + Math.random() * 0.4, 'player'); }
  },
  // the sound events a feature plays, so they are kept when the pack is imported and in the assets build
  sounds(ids) { const se = soundEventIds; soundEventIds = function () { const S = se(); for (const id of ids) S.add(id); return S; }; },
};
