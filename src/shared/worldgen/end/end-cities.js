// ===== End cities: EndCityPieces (house towers, towers, bridges, fat towers and the end ship) =====
// The piece recursion is a port of EndCityPieces: startHouseTower (base_floor, second_floor_1, third_floor_1,
// third_roof), the four SectionGenerators (HOUSE_TOWER, TOWER, TOWER_BRIDGE with its one ship per city, FAT_TOWER),
// their offsets (TOWER_BRIDGES, FAT_TOWER_BRIDGES), the genDepth limit of 8 and recursiveChildren's collision rule.
// Each child sits at parent.templatePosition + rotate(offset, parent rotation). The templates are rebuilt in code
// at their vanilla sizes: purpur walls with pillar corners, magenta glass windows, slab stairways and spiral stairs,
// end rods, the tower base ladder, loot rooms (third_floor_2, fat_tower_top, the ship) and the data markers vanilla
// handles in handleDataMarker ("Chest", "Sentry" shulkers, "Elytra" in an item frame). Placement: the end_cities
// structure set (random spread, spacing 20, separation 11, triangular) in end highlands and midlands, with the start
// at block 7,7 of the chunk and the lowest surface of a 5x5 box offset by rotation at y 60 or more.
const EndCity = {
  ROT_CW: [3, 2, 0, 1], // N->E, S->W, W->N, E->S
  rotDir(d, r) { for (let i = 0; i < r; i++) d = this.ROT_CW[d]; return d; },
  rotPos(x, z, r) { return r === 0 ? [x, z] : r === 1 ? [-z, x] : r === 2 ? [-x, -z] : [z, -x]; },
  // rotate a block value's facing-like meta
  rotBlock(v, r) {
    if (!r || v <= 0) return v; const id = v & ID_MASK; let m = v >>> META_SHIFT; const def = BLOCKS[id];
    if (def.stairs || id === BID.ladder || id === BID.chest || id === BID.dragon_wall_head) m = (m & ~3) | this.rotDir(m & 3, r);
    else if (id === BID.dragon_head) m = (m & ~15) | (((m & 15) + r * 4) & 15);
    else if (id === BID.end_rod || isShulkerBox(id)) { if ((m & 7) < 4) m = (m & ~7) | this.rotDir(m & 7, r); }
    else if (def.axisBlock && (r & 1) && (m & 3)) m = (m & ~3) | ((m & 3) === 1 ? 2 : 1);
    else return v;
    return mkb(id, m);
  },
  // ---------- templates ----------
  T: null,
  build() {
    if (this.T) return this.T;
    const T = {};
    const PB = BID.purpur_block, PP = mkb(BID.purpur_pillar, 0), PPX = mkb(BID.purpur_pillar, 1), PPZ = mkb(BID.purpur_pillar, 2);
    const EB = BID.end_stone_bricks, G = BID.magenta_stained_glass, OB = BID.obsidian;
    const ST = (f, top) => mkb(BID.purpur_stairs, f | (top ? 4 : 0)), SLB = mkb(BID.purpur_slab, 0), SLT = mkb(BID.purpur_slab, 1);
    const ER = (d) => mkb(BID.end_rod, d);
    const mk = (name, sx, sy, sz, fn) => {
      const d = new Int32Array(sx * sy * sz).fill(-1); const marks = [];
      const t = {
        sx, sy, sz,
        set(x, y, z, v) { if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return; d[(y * sz + z) * sx + x] = v; },
        get(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? -1 : d[(y * sz + z) * sx + x]; },
        fill(x0, y0, z0, x1, y1, z1, v) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, v); },
        ring(y, x0, z0, x1, z1, v) { for (let x = x0; x <= x1; x++) { this.set(x, y, z0, v); this.set(x, y, z1, v); } for (let z = z0; z <= z1; z++) { this.set(x0, y, z, v); this.set(x1, y, z, v); } },
        mark(x, y, z, kind, arg) { marks.push([x, y, z, kind, arg]); },
      };
      fn(t); T[name] = { sx, sy, sz, d, marks };
    };
    // a walled storey: floor layer yf, walls yf+1..yf+3 on the w x w perimeter, pillar corners, glass windows
    const storey = (t, w, yf, wide) => {
      t.fill(0, yf, 0, w - 1, yf, w - 1, PB);
      for (let y = yf + 1; y <= yf + 3; y++) { t.ring(y, 0, 0, w - 1, w - 1, PB); t.fill(1, y, 1, w - 2, y, w - 2, 0); }
      for (const [x, z] of [[0, 0], [w - 1, 0], [0, w - 1], [w - 1, w - 1]]) for (let y = yf; y <= yf + 3; y++) t.set(x, y, z, PP);
      const a = (w >> 1) - 1, b = w >> 1; const lo = wide ? a - 1 : a, hi = wide ? b + 1 : b;
      for (let y = yf + 2; y <= yf + (wide ? 3 : 2); y++) for (let i = lo; i <= hi; i++) { t.set(i, y, 0, G); t.set(0, y, i, G); t.set(w - 1, y, i, G); t.set(i, y, w - 1, G); }
      // parkour-style slab stairs along the east wall, rising to the hole in the layer above
      for (let k = 0; k < 6; k++) t.set(w - 2, yf + 1 + (k >> 1), w - 3 - k, k & 1 ? SLT : SLB);
      // end rods on the ceiling corners
      t.set(1, yf + 3, 1, ER(4)); t.set(w - 3, yf + 3, w - 2, ER(4));
    };
    // the opening of a lower storey's stairs in a layer at height y (lower storey width w, this template one wider each side)
    const hole = (t, w, y) => { for (let k = 2; k <= 5; k++) t.set(w - 1, y, w - 2 - k, 0); t.set(w - 1, y, w - 8, SLB); };
    const roof = (t, w, below) => {
      t.fill(0, 0, 0, w - 1, 0, w - 1, PB); t.ring(0, 0, 0, w - 1, w - 1, EB);
      t.ring(1, 0, 0, w - 1, w - 1, SLB); for (const [x, z] of [[0, 0], [w - 1, 0], [0, w - 1], [w - 1, w - 1]]) { t.set(x, 1, z, PB); }
      t.fill(1, 1, 1, w - 2, 1, w - 2, 0); hole(t, below, 0);
    };
    // ---- houses ----
    mk('base_floor', 10, 4, 10, (t) => {
      storey(t, 10, 0, false);
      t.fill(4, 1, 9, 6, 2, 9, 0); // the door the bridges arrive at
      t.mark(2, 1, 5, 'Sentry'); t.mark(6, 1, 2, 'Sentry');
    });
    mk('base_roof', 12, 2, 12, (t) => roof(t, 12, 10));
    for (const n of [1, 2]) mk('second_floor_' + n, 12, 8, 12, (t) => {
      storey(t, 12, 4, n === 2); hole(t, 10, 4);
      for (let x = 0; x < 12; x++) for (const z of [0, 11]) { t.set(x, 3, z, ST(z === 0 ? 1 : 0, true)); } // the overhang under the walls
      for (let z = 1; z < 11; z++) for (const x of [0, 11]) t.set(x, 3, z, ST(x === 0 ? 3 : 2, true));
      if (n === 2) t.mark(3, 5, 3, 'Sentry');
    });
    mk('second_roof', 14, 2, 14, (t) => roof(t, 14, 12));
    for (const n of [1, 2]) mk('third_floor_' + n, 14, 8, 14, (t) => {
      storey(t, 14, 4, true); hole(t, 12, 4);
      for (let x = 0; x < 14; x++) for (const z of [0, 13]) t.set(x, 3, z, ST(z === 0 ? 1 : 0, true));
      for (let z = 1; z < 13; z++) for (const x of [0, 13]) t.set(x, 3, z, ST(x === 0 ? 3 : 2, true));
      if (n === 2) { // the loot room
        t.fill(2, 5, 9, 4, 5, 11, EB); t.set(3, 6, 10, mkb(BID.chest, 3)); t.mark(3, 6, 10, 'Chest');
        t.mark(6, 5, 3, 'Sentry'); t.mark(9, 5, 10, 'Sentry');
      }
    });
    mk('third_roof', 16, 2, 16, (t) => roof(t, 16, 14));
    // ---- towers (purpur slab spiral around a pillar) ----
    const RING8 = [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]];
    const towerWalls = (t, y0, y1) => {
      for (let y = y0; y <= y1; y++) { t.ring(y, 0, 0, 6, 6, PB); t.fill(1, y, 1, 5, y, 5, 0); for (const [x, z] of [[0, 0], [6, 0], [0, 6], [6, 6]]) t.set(x, y, z, PP); }
    };
    mk('tower_base', 7, 7, 7, (t) => {
      towerWalls(t, 0, 6);
      t.set(3, 0, 6, 0); t.set(3, 1, 6, 0); // the entrance from the room below the roof
      for (let y = 0; y < 7; y++) t.set(3, y, 1, mkb(BID.ladder, 1));
      for (const y of [5]) { t.set(3, y, 6, G); t.set(0, y, 3, G); t.set(6, y, 3, G); }
    });
    mk('tower_piece', 7, 4, 7, (t) => {
      towerWalls(t, 0, 3);
      for (let y = 1; y <= 2; y++) { t.set(3, y, 0, G); t.set(3, y, 6, G); t.set(0, y, 3, G); t.set(6, y, 3, G); }
      for (let y = 0; y < 4; y++) t.set(3, y, 3, PP);
      RING8.forEach(([x, z], i) => t.set(x, i >> 1, z, i & 1 ? SLT : SLB));
    });
    mk('tower_top', 9, 5, 9, (t) => {
      t.fill(0, 0, 0, 8, 0, 8, PB); t.ring(0, 0, 0, 8, 8, EB);
      for (const i of [4, 5, 6, 7]) t.set(RING8[i][0] + 1, 0, RING8[i][1] + 1, 0);
      t.set(RING8[0][0] + 1, 0, RING8[0][1] + 1, SLB);
      t.ring(1, 0, 0, 8, 8, PB); t.fill(1, 1, 1, 7, 4, 7, 0);
      for (let y = 2; y <= 4; y++) t.ring(y, 0, 0, 8, 8, 0);
      for (const [x, z] of [[0, 0], [8, 0], [0, 8], [8, 8]]) { t.set(x, 2, z, PP); t.set(x, 3, z, ER(5)); }
      t.set(4, 1, 4, PB); t.mark(4, 2, 4, 'Sentry');
    });
    // ---- bridges (deck at y 1, walked on at y 2; going toward -z) ----
    mk('bridge_end', 5, 6, 2, (t) => {
      t.fill(0, 1, 0, 4, 1, 1, PB); t.fill(1, 0, 0, 3, 0, 1, SLT);
      t.fill(1, 2, 0, 3, 4, 1, 0); for (let y = 2; y <= 4; y++) { t.set(0, y, 0, PP); t.set(4, y, 0, PP); }
      t.fill(0, 5, 0, 4, 5, 0, PB);
    });
    mk('bridge_piece', 5, 6, 4, (t) => {
      t.fill(0, 1, 0, 4, 1, 3, PB); for (let z = 0; z < 4; z++) { t.set(0, 0, z, ST(3, true)); t.set(4, 0, z, ST(2, true)); t.set(0, 2, z, SLB); t.set(4, 2, z, SLB); }
      t.fill(1, 2, 0, 3, 5, 3, 0); t.fill(0, 3, 0, 0, 5, 3, 0); t.fill(4, 3, 0, 4, 5, 3, 0);
    });
    mk('bridge_steep_stairs', 5, 10, 4, (t) => {
      for (let k = 0; k < 4; k++) {
        const z = 3 - k, top = 2 + k;
        t.fill(0, top - 1, z, 4, top - 1, z, PB); t.set(0, top - 2, z, ST(3, true)); t.set(4, top - 2, z, ST(2, true));
        for (let x = 1; x <= 3; x++) t.set(x, top, z, k < 3 ? ST(0, false) : PB);
        t.set(0, top, z, PB); t.set(4, top, z, PB); t.set(0, top + 1, z, SLB); t.set(4, top + 1, z, SLB);
        t.fill(1, top + 1, z, 3, 9, z, 0);
      }
    });
    mk('bridge_gentle_stairs', 5, 10, 8, (t) => {
      for (let k = 0; k < 8; k++) {
        const z = 7 - k, y = 2 + (k >> 1);
        t.fill(0, y - 1, z, 4, y - 1, z, PB); t.set(0, y - 2, z, ST(3, true)); t.set(4, y - 2, z, ST(2, true));
        for (let x = 1; x <= 3; x++) t.set(x, y, z, k & 1 ? SLT : SLB);
        t.set(0, y, z, PB); t.set(4, y, z, PB); t.set(0, y + 1, z, SLB); t.set(4, y + 1, z, SLB);
        t.fill(1, y + 1, z, 3, 9, z, 0);
      }
    });
    // ---- fat towers ("skyscrapers": a double spiral of slabs around a pillar lit by end rods) ----
    const RING16 = []; { const c = 6; for (let i = -2; i < 2; i++) RING16.push([c + i, c - 2]); for (let i = -2; i < 2; i++) RING16.push([c + 2, c + i]); for (let i = 2; i > -2; i--) RING16.push([c + i, c + 2]); for (let i = 2; i > -2; i--) RING16.push([c - 2, c + i]); }
    const fatWalls = (t, y0, y1, win) => {
      for (let y = y0; y <= y1; y++) { t.ring(y, 0, 0, 12, 12, PB); t.fill(1, y, 1, 11, y, 11, 0); for (const [x, z] of [[0, 0], [12, 0], [0, 12], [12, 12]]) t.set(x, y, z, PP); }
      for (const y of win) for (const i of [5, 6, 7]) { t.set(i, y, 0, G); t.set(0, y, i, G); t.set(12, y, i, G); t.set(i, y, 12, G); }
    };
    mk('fat_tower_base', 13, 4, 13, (t) => {
      t.fill(0, 0, 0, 12, 0, 12, PB); t.ring(0, 0, 0, 12, 12, EB);
      for (const i of [4, 5, 6, 7]) t.set(RING8[i][0] + 3, 0, RING8[i][1] + 3, 0); t.set(RING8[0][0] + 3, 0, RING8[0][1] + 3, SLB);
      fatWalls(t, 1, 3, [2]);
      for (let k = 0; k < 6; k++) { const [x, z] = RING16[(10 + k) & 15]; t.set(x, 1 + (k >> 1), z, k & 1 ? SLT : SLB); }
      for (let y = 1; y <= 3; y++) t.set(6, y, 6, PP);
    });
    mk('fat_tower_middle', 13, 8, 13, (t) => {
      fatWalls(t, 0, 7, [2, 3, 6]);
      for (let y = 0; y < 8; y++) t.set(6, y, 6, PP);
      for (let i = 0; i < 16; i++) { const v = i & 1 ? SLT : SLB; const a = RING16[i], b = RING16[(i + 8) & 15]; t.set(a[0], i >> 1, a[1], v); t.set(b[0], i >> 1, b[1], v); }
      for (const y of [3, 7]) { t.set(5, y, 6, ER(2)); t.set(7, y, 6, ER(3)); t.set(6, y, 5, ER(0)); t.set(6, y, 7, ER(1)); }
      t.mark(1, 2, 1, 'Sentry'); t.mark(11, 5, 1, 'Sentry'); t.mark(11, 2, 11, 'Sentry'); t.mark(1, 5, 11, 'Sentry');
    });
    mk('fat_tower_top', 17, 6, 17, (t) => {
      t.fill(0, 0, 0, 16, 0, 16, PB); t.ring(0, 0, 0, 16, 16, EB);
      const R = (i) => [RING16[i & 15][0] + 2, RING16[i & 15][1] + 2];
      for (const i of [12, 13, 14, 15, 4, 5, 6, 7]) { const [x, z] = R(i); t.set(x, 0, z, 0); }
      for (const i of [0, 8]) { const [x, z] = R(i); t.set(x, 0, z, SLB); }
      t.set(8, 0, 8, PP);
      for (let y = 1; y <= 3; y++) { t.ring(y, 2, 2, 14, 14, PB); t.fill(3, y, 3, 13, y, 13, 0); for (const [x, z] of [[2, 2], [14, 2], [2, 14], [14, 14]]) t.set(x, y, z, PP); }
      for (const i of [7, 8, 9]) { t.set(i, 2, 2, G); t.set(2, 2, i, G); t.set(14, 2, i, G); t.set(i, 2, 14, G); }
      t.fill(2, 4, 2, 14, 4, 14, PB); t.ring(4, 2, 2, 14, 14, EB);
      t.ring(1, 0, 0, 16, 16, SLB); for (let y = 2; y <= 5; y++) t.ring(y, 0, 0, 16, 16, 0); t.ring(5, 2, 2, 14, 14, SLB);
      for (const [x, z] of [[2, 2], [14, 2], [2, 14], [14, 14]]) t.set(x, 5, z, ER(5));
      t.set(4, 1, 8, mkb(BID.chest, 3)); t.mark(4, 1, 8, 'Chest'); t.set(12, 1, 8, mkb(BID.chest, 2)); t.mark(12, 1, 8, 'Chest');
      t.set(7, 3, 4, ER(4)); t.set(9, 3, 12, ER(4)); t.mark(8, 1, 12, 'Sentry');
    });
    // ---- the end ship: bow toward -z, stern (and the city) toward +z ----
    mk('ship', 13, 24, 29, (t) => {
      const hw = (z) => z < 5 ? 1 + z : 5;
      for (let z = 0; z < 29; z++) {
        const w = hw(z);
        for (let y = 0; y <= 6; y++) {
          const h = Math.min(w, 1 + (y >> 1) + (y > 2 ? 1 : 0)); if (y === 0 && z < 3) continue;
          for (let x = 6 - h; x <= 6 + h; x++) {
            const edge = x === 6 - h || x === 6 + h || y === 0 || z === 0 || z === 28 || (z < 5 && Math.abs(x - 6) >= z);
            if (y === 6) t.set(x, y, z, PB); else if (edge) t.set(x, y, z, y === 0 ? OB : y === 5 ? EB : PB);
          }
        }
        // rails
        if (z < 21) { t.set(6 - w, 7, z, SLB); t.set(6 + w, 7, z, SLB); }
      }
      t.set(6, 7, 1, PB); t.set(6, 6, 0, PB); t.set(6, 7, 0, mkb(BID.dragon_wall_head, 0)); // the dragon head on the bow
      // side fins
      for (let z = 9; z <= 17; z++) { t.set(0, 5, z, ST(3, true)); t.set(12, 5, z, ST(2, true)); if (z > 10 && z < 16) { t.set(0, 4, z, PB); t.set(12, 4, z, PB); } }
      // mast, ladder and the crow's nest
      for (let y = 7; y <= 20; y++) { t.set(6, y, 13, PP); t.set(6, y, 14, mkb(BID.ladder, 1)); }
      t.fill(4, 18, 11, 8, 18, 16, PB); t.set(6, 18, 14, mkb(BID.ladder, 1)); t.ring(19, 4, 11, 8, 16, SLB);
      for (const [x, z] of [[4, 11], [8, 11], [4, 16], [8, 16]]) t.set(x, 20, z, ER(5));
      for (let x = 2; x <= 10; x++) for (let y = 11; y <= 16; y++) if (Math.abs(x - 6) + Math.abs(y - 13.5) < 6.5 && x !== 6) t.set(x, y, 12, G); // sail
      t.mark(6, 7, 7, 'Sentry');
      // aftercastle: the treasure cabin (z 21..27) under a raised deck, with stairs up on the starboard side
      t.fill(1, 7, 21, 11, 8, 28, PB); t.fill(2, 7, 22, 10, 8, 27, 0); for (const x of [1, 11]) for (const z of [21, 28]) { t.set(x, 7, z, PP); t.set(x, 8, z, PP); }
      t.fill(5, 7, 21, 6, 8, 21, 0); t.set(3, 8, 21, G); t.set(9, 8, 21, G); t.set(1, 8, 24, G); t.set(11, 8, 24, G); t.set(1, 8, 25, G); t.set(11, 8, 25, G);
      t.fill(1, 9, 21, 11, 9, 28, PB); t.ring(10, 1, 21, 11, 28, SLB); t.fill(9, 10, 21, 10, 10, 21, 0);
      for (let k = 0; k < 3; k++) for (const x of [9, 10]) { t.set(x, 7 + k, 18 + k, ST(1, false)); for (let y = 7; y < 7 + k; y++) t.set(x, y, 18 + k, PB); }
      t.set(6, 10, 26, BID.brewing_stand); t.mark(6, 10, 23, 'Sentry');
      t.set(4, 7, 26, mkb(BID.chest, 0)); t.mark(4, 7, 26, 'Chest'); t.set(8, 7, 26, mkb(BID.chest, 0)); t.mark(8, 7, 26, 'Chest');
      t.mark(6, 8, 27, 'Elytra', 0); // an item frame on the back wall, facing the door
      t.mark(6, 7, 25, 'Sentry');
      t.set(3, 8, 22, ER(4)); t.set(9, 8, 22, ER(4)); t.set(2, 8, 27, ER(4)); t.set(10, 8, 27, ER(4));
      t.set(6, 7, 28, PB); t.set(6, 6, 28, PB);
    });
    this.T = T; return T;
  },
  // ---------- piece recursion ----------
  piece(name, pos, rot, overwrite) {
    const t = this.T[name]; const [ax, az] = this.rotPos(t.sx - 1, t.sz - 1, rot);
    const box = { x0: pos[0] + Math.min(0, ax), x1: pos[0] + Math.max(0, ax), y0: pos[1], y1: pos[1] + t.sy - 1, z0: pos[2] + Math.min(0, az), z1: pos[2] + Math.max(0, az) };
    return { name, pos, rot, overwrite, box, gd: 0 };
  },
  add(parent, off, name, rot, overwrite) {
    const [ox, oz] = this.rotPos(off[0], off[2], parent.rot);
    return this.piece(name, [parent.pos[0] + ox, parent.pos[1] + off[1], parent.pos[2] + oz], rot, overwrite);
  },
  layout(g, cx, cz) {
    const key = 'EC' + cx + ',' + cz; const C = g._struct || (g._struct = new Map()); if (C.has(key)) return C.get(key);
    this.build();
    const E = EndGen.state(g); const R = RNG(hash32(E.seed, cx, cz, 0x45434954));
    const rot = R.int(4);
    // EndCityStructure.getLowestYIn5by5BoxOffset7Blocks
    let i = 5, j = 5; if (rot === 1) i = -5; else if (rot === 2) { i = -5; j = -5; } else if (rot === 3) j = -5;
    const k = cx * 16 + 7, l = cz * 16 + 7;
    let y = Infinity; for (const [x, z] of [[k, l], [k, l + j], [k + i, l], [k + i, l + j]]) y = Math.min(y, EndGen.topAt(E, x, z) + 1);
    if (!(y >= 60)) { C.set(key, null); return null; }
    const pieces = []; const self = this; const add = (p) => { pieces.push(p); return p; };
    let shipCreated = false;
    const collide = (list, box) => { for (const p of list) if (boxHit(p.box, box)) return p; return null; };
    const recurse = (gen, depth, parent, pos, out) => {
      if (depth > 8) return false;
      const list = [];
      if (gen(depth, parent, pos, list)) {
        const gdv = R.int(2147483647); let bad = false;
        for (const p of list) { p.gd = gdv; const c = collide(out, p.box); if (c && c.gd !== parent.gd) { bad = true; break; } }
        if (!bad) { for (const p of list) out.push(p); return true; }
      }
      return false;
    };
    const TOWER_BRIDGES = [[0, [1, -1, 0]], [1, [6, -1, 1]], [3, [0, -1, 5]], [2, [5, -1, 6]]];
    const FAT_TOWER_BRIDGES = [[0, [4, -1, 0]], [1, [12, -1, 4]], [3, [0, -1, 8]], [2, [8, -1, 12]]];
    const rr = (a, b) => (a + b) & 3;
    const HOUSE = (depth, parent, pos, list) => {
      if (depth > 8) return false;
      const r = parent.rot; let p = this.add(parent, pos, 'base_floor', r, true); list.push(p);
      const n = R.int(3);
      if (n === 0) list.push(this.add(p, [-1, 4, -1], 'base_roof', r, true));
      else if (n === 1) {
        p = this.add(p, [-1, 0, -1], 'second_floor_2', r, false); list.push(p);
        p = this.add(p, [-1, 8, -1], 'second_roof', r, false); list.push(p);
        recurse(TOWER, depth + 1, p, null, list);
      } else {
        p = this.add(p, [-1, 0, -1], 'second_floor_2', r, false); list.push(p);
        p = this.add(p, [-1, 4, -1], 'third_floor_2', r, false); list.push(p);
        p = this.add(p, [-1, 8, -1], 'third_roof', r, true); list.push(p);
        recurse(TOWER, depth + 1, p, null, list);
      }
      return true;
    };
    const TOWER = (depth, parent, pos, list) => {
      const r = parent.rot;
      let p = this.add(parent, [3 + R.int(2), -3, 3 + R.int(2)], 'tower_base', r, true); list.push(p);
      p = this.add(p, [0, 7, 0], 'tower_piece', r, true); list.push(p);
      let p2 = R.int(3) === 0 ? p : null;
      const n = 1 + R.int(3);
      for (let q = 0; q < n; q++) { p = this.add(p, [0, 4, 0], 'tower_piece', r, true); list.push(p); if (q < n - 1 && R() < 0.5) p2 = p; }
      if (p2) {
        for (const [br, off] of TOWER_BRIDGES) if (R() < 0.5) { const b = this.add(p2, off, 'bridge_end', rr(r, br), true); list.push(b); recurse(BRIDGE, depth + 1, b, null, list); }
        list.push(this.add(p, [-1, 4, -1], 'tower_top', r, true));
      } else {
        if (depth !== 7) return recurse(FAT, depth + 1, p, null, list);
        list.push(this.add(p, [-1, 4, -1], 'tower_top', r, true));
      }
      return true;
    };
    const BRIDGE = (depth, parent, pos, list) => {
      const r = parent.rot; const n = R.int(4) + 1;
      let p = this.add(parent, [0, 0, -4], 'bridge_piece', r, true); p.gd = -1; list.push(p);
      let jj = 0;
      for (let q = 0; q < n; q++) {
        if (R() < 0.5) { p = this.add(p, [0, jj, -4], 'bridge_piece', r, true); list.push(p); jj = 0; }
        else { p = R() < 0.5 ? this.add(p, [0, jj, -4], 'bridge_steep_stairs', r, true) : this.add(p, [0, jj, -8], 'bridge_gentle_stairs', r, true); list.push(p); jj = 4; }
      }
      if (!shipCreated && R.int(10 - depth) === 0) { list.push(this.add(p, [-8 + R.int(8), jj, -70 + R.int(10)], 'ship', r, false)); shipCreated = true; }
      else if (!recurse(HOUSE, depth + 1, p, [-3, jj + 1, -11], list)) return false;
      p = this.add(p, [4, jj, 0], 'bridge_end', rr(r, 2), true); p.gd = -1; list.push(p);
      return true;
    };
    const FAT = (depth, parent, pos, list) => {
      const r = parent.rot;
      let p = this.add(parent, [-3, 4, -3], 'fat_tower_base', r, true); list.push(p);
      p = this.add(p, [0, 4, 0], 'fat_tower_middle', r, true); list.push(p);
      for (let q = 0; q < 2 && R.int(3) !== 0; q++) {
        p = this.add(p, [0, 8, 0], 'fat_tower_middle', r, true); list.push(p);
        for (const [br, off] of FAT_TOWER_BRIDGES) if (R() < 0.5) { const b = this.add(p, off, 'bridge_end', rr(r, br), true); list.push(b); recurse(BRIDGE, depth + 1, b, null, list); }
      }
      list.push(this.add(p, [-2, 8, -2], 'fat_tower_top', r, true));
      return true;
    };
    // EndCityPieces.startHouseTower
    let p = add(this.piece('base_floor', [k, y, l], rot, true));
    p = add(this.add(p, [-1, 0, -1], 'second_floor_1', rot, false));
    p = add(this.add(p, [-1, 4, -1], 'third_floor_1', rot, false));
    p = add(this.add(p, [-1, 8, -1], 'third_roof', rot, true));
    recurse(TOWER, 1, p, null, pieces);
    const bb = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const q of pieces) { const b = q.box; bb.x0 = Math.min(bb.x0, b.x0); bb.z0 = Math.min(bb.z0, b.z0); bb.x1 = Math.max(bb.x1, b.x1); bb.z1 = Math.max(bb.z1, b.z1); bb.y0 = Math.min(bb.y0, b.y0); bb.y1 = Math.max(bb.y1, b.y1); }
    const L = { pieces, bb, rot, start: [k, y, l] }; C.set(key, L); return L;
  },
  // the end_cities structure set: RandomSpreadStructurePlacement(20, 11, TRIANGULAR), salt 10387313
  startIn(g, rx, rz) {
    const E = EndGen.state(g); const r = RNG(hash32(E.seed, rx, rz, 10387313));
    const cx = rx * 20 + ((r.int(9) + r.int(9)) >> 1), cz = rz * 20 + ((r.int(9) + r.int(9)) >> 1);
    const b = EndGen.biomeOf(E, cx, cz); if (b !== BIO.end_highlands && b !== BIO.end_midlands) return null;
    return [cx, cz];
  },
  near(g, x0, z0, x1, z1) {
    const out = []; const pad = 14; // chunks a city can reach from its start
    for (let rx = Math.floor(((x0 >> 4) - pad) / 20); rx <= Math.floor(((x1 >> 4) + pad) / 20); rx++) for (let rz = Math.floor(((z0 >> 4) - pad) / 20); rz <= Math.floor(((z1 >> 4) + pad) / 20); rz++) {
      const s = this.startIn(g, rx, rz); if (!s) continue;
      const L = this.layout(g, s[0], s[1]); if (!L || L.bb.x1 < x0 || L.bb.x0 > x1 || L.bb.z1 < z0 || L.bb.z0 > z1) continue;
      out.push(L);
    }
    return out;
  },
  nearest(g, x, z, maxR) {
    let best = null, bd = Infinity; const R = Math.ceil((maxR || 2000) / 320);
    for (let rx = Math.floor((x >> 4) / 20) - R; rx <= Math.floor((x >> 4) / 20) + R; rx++) for (let rz = Math.floor((z >> 4) / 20) - R; rz <= Math.floor((z >> 4) / 20) + R; rz++) {
      const s = this.startIn(g, rx, rz); if (!s) continue; const L = this.layout(g, s[0], s[1]); if (!L) continue;
      const d = (L.start[0] - x) ** 2 + (L.start[2] - z) ** 2; if (d < bd) { bd = d; best = L; }
    }
    return best;
  },
  pieceAt(g, x, y, z) { for (const L of this.near(g, x, z, x, z)) for (const p of L.pieces) { const b = p.box; if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) return p; } return null; },
  apply(g, cx, cz, res) {
    const x0 = cx * 16, z0 = cz * 16; const Ls = this.near(g, x0, z0, x0 + 15, z0 + 15); if (!Ls.length) return;
    const c = structCtx(res, cx, cz, 0); const be = res.be || (res.be = []);
    for (const L of Ls) for (const p of L.pieces) {
      const b = p.box; if (b.x1 < x0 || b.x0 > x0 + 15 || b.z1 < z0 || b.z0 > z0 + 15) continue;
      const t = this.T[p.name];
      for (let y = 0; y < t.sy; y++) for (let z = 0; z < t.sz; z++) for (let x = 0; x < t.sx; x++) {
        const v = t.d[(y * t.sz + z) * t.sx + x]; if (v < 0 || (v === 0 && !p.overwrite)) continue;
        const [rx, rz] = this.rotPos(x, z, p.rot); const X = p.pos[0] + rx, Z = p.pos[2] + rz; if (!c.inside(X, Z)) continue;
        c.set(X, p.pos[1] + y, Z, this.rotBlock(v, p.rot));
      }
      for (const [x, y, z, kind, arg] of t.marks) {
        const [rx, rz] = this.rotPos(x, z, p.rot); const X = p.pos[0] + rx, Y = p.pos[1] + y, Z = p.pos[2] + rz; if (!c.inside(X, Z)) continue;
        if (kind === 'Chest') be.push({ type: 'chest', x: X, y: Y, z: Z, loot: 'end_city_treasure', lootSeed: hash32(X, Y, Z, 0x45434c54) });
        else if (kind === 'Sentry') be.push({ type: 'spawn_entity', kind: 'shulker', x: X, y: Y, z: Z, ex: X + 0.5, ey: Y, ez: Z + 0.5 });
        else if (kind === 'Elytra') be.push({ type: 'spawn_entity', kind: 'item_frame', x: X, y: Y, z: Z, facing: this.rotDir(arg || 0, p.rot), item: 'elytra' });
      }
    }
  },
};
(function () {
  const eg = EndGen.generate;
  EndGen.generate = function (g, cx, cz) {
    const r = eg.call(this, g, cx, cz);
    if (g.structures !== false && !g.flat && cx * cx + cz * cz > 3600) try { EndCity.apply(g, cx, cz, r); } catch (e) { console.warn('end city', e); }
    return r;
  };
})();
