// ===== Mobs holding spears =====
// Zombies and husks sometimes spawn holding an iron spear (5 %), piglins and zombified piglins a golden one (10 %); they
// hit harder with it and drop it 8.5 % of the time.
(function () {
  const arm = (type, id, chance) => {
    const T = MOB_TYPES[type]; if (!T) return;
    const init = T.init; T.init = function (m) { if (init) init.apply(this, arguments); if (Math.random() < chance) { m.heldId = id; m.spearHeld = true; } };
    const drops = T.drops; T.drops = function (m) { const d = drops ? drops.apply(this, arguments) : []; if (m && m.spearHeld && Math.random() < 0.085) d.push([id, 1, 1]); return d; };
    const atk = T.attack; if (Array.isArray(atk)) T.attackFor = (m) => m.spearHeld ? atk.map(a => a + (id === 'iron_spear' ? 2 : 0)) : atk;
  };
  arm('zombie', 'iron_spear', 0.05); arm('husk', 'iron_spear', 0.05); arm('piglin', 'golden_spear', 0.1); arm('zombified_piglin', 'golden_spear', 0.1);
})();
