// ===== What a comparator reads =====
// analogAt: every vanilla analog block (containers, cake, cauldrons, composters, end portal frames, respawn anchors,
// lecterns, decorated pots, jukeboxes, chiseled bookshelves, sculk sensors, crafters; window.ANALOG_HOOK lets later
// blocks such as shelves add theirs), and ComparatorBlock.getInputSignal, which also reads through a solid block to an
// item frame or analog block behind it.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const DISC = () => window.MUSIC_DISCS || {}, SONGS = () => window.MUSIC_SONGS || {};
  const analogAt = window.analogAt = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return null; const def = BLOCKS[id]; const m = M(v);
    if (window.ANALOG_HOOK) { const a = window.ANALOG_HOOK(dim, x, y, z, v, def); if (a !== undefined) return a; }
    if (id === BID.jukebox) { const be = dim.getBE(x, y, z); const s = be && be.items && be.items[0]; return s && DISC()[s.id] ? SONGS()[DISC()[s.id]][0] : 0; }
    if (def.cbook !== undefined) { const be = dim.getBE(x, y, z); return be && be.last >= 0 ? be.last + 1 : 0; }
    if (id === BID.sculk_sensor || id === BID.calibrated_sculk_sensor) return Vibes.lastFreq.get(K(dim.id, x, y, z)) || 0;
    if (id === BID.lectern) { const be = dim.getBE(x, y, z); const b = be && be.items && be.items[0]; if (!b) return 0; const n = (b.pages && b.pages.length) || 1; const f = n > 1 ? (be.page || 0) / (n - 1) : 1; return Math.floor(f * 14) + 1; }
    if (id === BID.decorated_pot) { const be = dim.getBE(x, y, z); const s = be && be.item; if (!s || !s.count) return 0; return Math.floor(s.count / itemMaxStack(s.id) * 14) + 1; }
    if (CONTAINER_SLOTS[def.blockEntity]) return containerSignal(containerAt(dim, x, y, z));
    let st = null; const vs = () => st || (st = vanillaState(def, v, null) || { props: {} });
    if (def.name === 'cake') return (7 - (+vs().props.bites || 0)) * 2;
    if (/cauldron$/.test(def.name)) { const s = vs(); if (s.name === 'lava_cauldron') return 3; if (s.name === 'cauldron') return 0; return +s.props.level || 0; }
    if (id === BID.composter) return +vs().props.level || 0;
    if (id === BID.end_portal_frame) return String(vs().props.eye) === 'true' ? 15 : 0;
    if (id === BID.respawn_anchor) return [0, 3, 7, 11, 15][Math.min(4, +vs().props.charges || 0)];
    if (id === BID.crafter) return containerSignal(containerAt(dim, x, y, z));
    return null;
  };
  const frameAt = (g, dim, x, y, z, dir) => { for (const e of g.entities) if (e.type === 'item_frame' && !e.removed && e.dim === dim.id && e.bx === x && e.by === y && e.bz === z && e.facing === dir) return e.item ? (e.rot % 8) + 1 : 0; return null; };
  Comparators.rearInput = function (dim, x, y, z, f) {
    const b = OPP[f]; const rx = x + DIRS[b][0], rz = z + DIRS[b][2]; const rv = dim.getBlock(rx, y, rz);
    let p = RS.weakFrom(dim, rx, y, rz, f);
    if (RS.isSolid(rv)) p = Math.max(p, RS.weakLevel(dim, rx, y, rz));
    if ((rv & ID_MASK) === BID.redstone_wire) p = Math.max(p, M(rv) & 15);
    const a = analogAt(dim, rx, y, rz);
    if (a !== null) return a; // ComparatorBlock.getInputSignal: an analog block replaces the power
    if (p < 15 && RS.isSolid(rv)) {
      const r2x = rx + DIRS[b][0], r2z = rz + DIRS[b][2]; const fr = frameAt(G(), dim, r2x, y, r2z, b); const a2 = analogAt(dim, r2x, y, r2z);
      const j = Math.max(fr === null ? -1 : fr, a2 === null ? -1 : a2); if (j >= 0) p = j;
    }
    return p;
  };
})();
