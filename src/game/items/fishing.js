// ===== Fishing: the rod, the bobber (FishingHook), bite timing, the fishing loot tables, Luck of the Sea and Lure =====

Object.assign(ENCHANTS, {
  luck_of_the_sea: ['Luck of the Sea', 3, 2, [15, 9], [65, 9], 'fishing', null, 4],
  lure: ['Lure', 3, 2, [15, 9], [65, 9], 'fishing', null, 4],
});
(function () {
  const fits = itemFits;
  itemFits = function (cat, id) { if (cat === 'fishing') return id === 'fishing_rod'; return fits(cat, id); };
  const en = enchantability;
  enchantability = function (id) { if (id === 'fishing_rod') return 1; return en(id); };
  if (!ITEMS.nautilus_shell) { texReg('nautilus_shell', 'item'); ITEM_LOOK.nautilus_shell = ['egg', '#e8d8c0', '#f8f0e0', '#a08060']; const d = I('nautilus_shell', {}); d.name = 'Nautilus Shell'; }
  MOB_TEX.fishing_hook = ['entity/fishing_hook.png'];
})();

// a flat 8x8 sprite for the bobber (FishingHookRenderer draws the texture as a camera-facing quad, 0.5 blocks wide)
MODELS.fishing_hook = { tex: [8, 8], yOffset: 0, parts: { hook: { p: [0, 0, 0], c: [{ o: [-4, -4, 0], s: [8, 8, 0], uv: [0, 0], g: 0, m: false }] } } };

// the gameplay/fishing loot table (1.21): [item, weight, quality, extra]
const FISHING_LOOT = {
  fish: [['cod', 60, 0], ['salmon', 25, 0], ['tropical_fish', 2, 0], ['pufferfish', 13, 0]],
  junk: [['lily_pad', 17, 0], ['leather_boots', 10, 0, { dmg: [0, 0.9] }], ['leather', 10, 0], ['bone', 10, 0], ['potion', 10, 0, { potion: 'water' }], ['string', 5, 0], ['fishing_rod', 2, 0, { dmg: [0, 0.9] }],
    ['bowl', 10, 0], ['stick', 5, 0], ['ink_sac', 1, 0, { count: 10 }], ['tripwire_hook', 10, 0], ['rotten_flesh', 10, 0]],
  treasure: [['name_tag', 1, 0], ['saddle', 1, 0], ['bow', 1, 0, { dmg: [0, 0.25], ench: 30 }], ['fishing_rod', 1, 0, { dmg: [0, 0.25], ench: 30 }], ['book', 1, 0, { ench: 30 }], ['nautilus_shell', 1, 0]],
};
const Fishing = {
  // the pools: junk 10 (quality -2), treasure 5 (quality +2, open water only), fish 85 (quality -1); weight + quality * luck
  roll(luck, open) {
    const pools = [['junk', 10, -2], ['treasure', open ? 5 : 0, 2], ['fish', 85, -1]].map(([k, w, q]) => [k, Math.max(0, Math.floor(w + q * luck))]);
    const pool = this.pick(pools.filter(p => p[1] > 0));
    const list = FISHING_LOOT[pool].filter(e => ITEMS[e[0]] || BID[e[0]] !== undefined).map(e => [e, e[1]]);
    const e = this.pick(list); return this.make(e);
  },
  pick(list) { const t = list.reduce((a, b) => a + b[1], 0); let r = Math.random() * t; for (const [v, w] of list) { r -= w; if (r < 0) return v; } return list[list.length - 1][0]; },
  make(e) {
    const [id, , , x] = e; const o = x || {};
    let s = o.potion ? makeStack(id, 1, { potion: o.potion }) : makeStack(id, o.count || 1);
    const it = ITEMS[id];
    if (o.ench) {
      const list = selectEnchantments(new JavaRandom((Math.random() * 4294967296) | 0), id === 'book' ? 'book' : id, o.ench, true);
      if (id === 'book') { s = makeStack('enchanted_book', 1); s.stored = {}; for (const [k, l] of list) s.stored[k] = l; }
      else if (list.length) { s.ench = {}; for (const [k, l] of list) s.ench[k] = l; }
    }
    if (o.dmg && it && it.durability) s.damage = Math.floor(it.durability * (o.dmg[0] + Math.random() * (o.dmg[1] - o.dmg[0])));
    return s;
  },
};

class FishingHook extends Entity {
  constructor(game, owner) {
    super(game, owner.dim, owner.x, owner.y + owner.eyeHeight(), owner.z);
    this.type = 'fishing_bobber'; this.owner = owner; this.w = this.h = 0.25; this.stepHeight = 0;
    this.state = 'flying'; this.hooked = null; this.nibble = 0; this.timeUntilLured = 0; this.timeUntilHooked = 0; this.fishAngle = 0; this.biting = false;
    this.openWater = true; this.outOfWater = 0; this.life = 0;
    const rod = owner.heldStack() && owner.heldStack().id === 'fishing_rod' ? owner.heldStack() : owner.offhand;
    this.luck = enchLevel(rod, 'luck_of_the_sea') + ((owner.effects && owner.effects.luck) ? owner.effects.luck.amp + 1 : 0);
    this.lureSpeed = enchLevel(rod, 'lure') * 100; // 5 seconds per level
    // FishingHook(Player): start beside the eye, thrown along the look direction at 0.6 with triangular spread
    const yaw = owner.yaw, pitch = owner.pitch;
    const h = Math.cos(yaw), i = Math.sin(yaw), j = Math.cos(pitch), k = Math.sin(pitch);
    this.x = owner.x - i * 0.3; this.z = owner.z - h * 0.3; this.y = owner.y + owner.eyeHeight();
    let vx = -i * j, vy = Math.max(-5, Math.min(5, k)), vz = -h * j; const m = Math.hypot(vx, vy, vz) || 1;
    const tri = () => (Math.random() - Math.random()) * 0.0103365;
    vx = vx * (0.6 / m) + tri(); vy = vy * (0.6 / m) + tri(); vz = vz * (0.6 / m) + tri();
    this.vx = vx * 1.5; this.vy = vy * 1.5; this.vz = vz * 1.5;
    this.yaw = Math.atan2(vx, vz); this.px = this.x; this.py = this.y; this.pz = this.z;
  }
  rodInHand() { const o = this.owner; const a = o.heldStack(), b = o.offhand; return (a && a.id === 'fishing_rod') || (b && b.id === 'fishing_rod'); }
  waterAt(x, y, z) { const v = this.dimObj.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); return BLOCKS[v & ID_MASK].fluid === 'water' || aquaV(v) || (BLOCKS[v & ID_MASK].waterlogged && ((v >>> META_SHIFT) & 8)) ? v : 0; }
  surface(x, y, z) { // top of the water in this column (y + fluid height)
    const bx = Math.floor(x), bz = Math.floor(z); let by = Math.floor(y);
    while (this.waterAt(bx, by + 1, bz)) by++;
    const v = this.waterAt(bx, by, bz); if (!v) return null;
    const lv = BlockLogic.fluidLevel(v, 'water'); return by + (lv <= 0 ? 8 / 9 : (8 - lv) / 9);
  }
  // FishingHook.calculateOpenWaterForPosition: a 5x5 area (y-1..y+2) of only water below and air above
  checkOpen() {
    const d = this.dimObj; const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z);
    let layer = null;
    for (let y = -1; y <= 2; y++) {
      let t = null;
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
        const v = d.getBlock(bx + x, by + y, bz + z); const id = v & ID_MASK; const def = BLOCKS[id];
        const k = id === 0 ? 'air' : (def.fluid === 'water' && BlockLogic.fluidLevel(v, 'water') === 0) || id === BID.lily_pad ? 'water' : 'bad';
        if (k === 'bad') return false; if (t === null) t = k; else if (t !== k) return false;
      }
      if (layer === 'air' && t === 'water') return false; layer = t;
    }
    return true;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const o = this.owner; const g = this.game;
    if (!o || o.dead || o.dim !== this.dim || !this.rodInHand() || Math.hypot(o.x - this.x, o.y - this.y, o.z - this.z) > 32) { this.discard(); return; }
    if (this.state === 'ground') { if (++this.life >= 1200) this.discard(); return; }
    if (this.state === 'hooked') {
      const e = this.hooked; if (!e || e.removed || e.dead || e.dim !== this.dim) { this.hooked = null; this.state = 'flying'; }
      else { this.x = e.x; this.y = e.y + e.h * 0.8; this.z = e.z; return; }
    }
    const inWater = !!this.waterAt(this.x, this.y, this.z);
    if (this.state === 'flying') {
      if (inWater) { this.state = 'bobbing'; this.vx *= 0.3; this.vy *= 0.2; this.vz *= 0.3; }
      else {
        // move, stopping at blocks and catching living things
        const dim = this.dimObj; const steps = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
        for (let s = 0; s < steps; s++) {
          const nx = this.x + this.vx / steps, ny = this.y + this.vy / steps, nz = this.z + this.vz / steps;
          const v = dim.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
          const boxes = blockCollision(v, (a, b, c) => dim.getBlock(Math.floor(nx) + a, Math.floor(ny) + b, Math.floor(nz) + c));
          if (boxes && boxes.some(b => { const lx = nx - Math.floor(nx), ly = ny - Math.floor(ny), lz = nz - Math.floor(nz); return lx >= b[0] && lx <= b[3] && ly >= b[1] && ly <= b[4] && lz >= b[2] && lz <= b[5]; })) { this.state = 'ground'; this.vx = this.vy = this.vz = 0; return; }
          this.x = nx; this.y = ny; this.z = nz;
          if (this.waterAt(nx, ny, nz)) break;
          for (const e of g.livingEntitiesNear(this.dim, this.x, this.y, this.z, 2.5)) {
            if (e === o || e.dead || e.isDragonPart) continue;
            const bb = e.aabb(); if (this.x > bb[0] - 0.15 && this.x < bb[3] + 0.15 && this.y > bb[1] - 0.15 && this.y < bb[4] + 0.15 && this.z > bb[2] - 0.15 && this.z < bb[5] + 0.15) { this.hooked = e; this.state = 'hooked'; return; }
          }
        }
        this.vx *= 0.92; this.vy *= 0.92; this.vz *= 0.92; this.vy -= 0.03;
        this.yaw = Math.atan2(this.vx, this.vz);
        return;
      }
    }
    // bobbing
    const surf = this.surface(this.x, this.y, this.z);
    if (surf === null) {
      if (++this.outOfWater >= 10) { this.state = 'flying'; this.outOfWater = 0; }
      this.vy -= 0.03; this.vx *= 0.92; this.vz *= 0.92; this.move3(); return;
    }
    this.outOfWater = 0;
    if (this.age % 20 === 0) this.openWater = this.openWater && this.checkOpen();
    this.vx *= 0.9; this.vz *= 0.9;
    let d = (this.y + this.vy) - (surf - 0.12); if (Math.abs(d) < 0.01) d += Math.sign(d) * 0.1;
    this.vy = this.vy * 0.9 - d * Math.random() * 0.2;
    this.catching();
    this.move3();
  }
  move3() { // move without passing into solid blocks
    const dim = this.dimObj; const nx = this.x + this.vx, ny = this.y + this.vy, nz = this.z + this.vz;
    const solid = (x, y, z) => { const v = dim.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); return B_SOLID[v & ID_MASK]; };
    if (!solid(nx, this.y, this.z)) this.x = nx; else this.vx = 0;
    if (!solid(this.x, ny, this.z)) this.y = ny; else this.vy = 0;
    if (!solid(this.x, this.y, nz)) this.z = nz; else this.vz = 0;
  }
  // FishingHook.catchingFish
  catching() {
    const g = this.game; const dim = this.dimObj; const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z);
    let k = 1; const sky = dim.rainHeight ? dim.rainHeight(bx, bz) <= by + 1 : true;
    if (g.world.weather && g.world.weather.rain && sky && Math.random() < 0.25) k++;
    if (!sky && Math.random() < 0.5) k--;
    // small bubble / splash / wake particles (vanilla FISHING and BUBBLE are tiny)
    const P = (x, y, z, n, sp, c) => { const L = g.particles.list; for (let i = 0; i < n && L.length < 2000; i++) L.push({ dim: this.dim, x: x + (Math.random() - 0.5) * 0.1, y, z: z + (Math.random() - 0.5) * 0.1, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp, vz: (Math.random() - 0.5) * sp, life: 8 + Math.floor(Math.random() * 8), layer: TEX.index.white_wool, u: 0.2, v: 0.2, size: 0.04 + Math.random() * 0.04, g: 0.004, tint: c }); };
    if (this.nibble > 0) { this.nibble--; if (this.nibble <= 0) { this.timeUntilLured = 0; this.timeUntilHooked = 0; this.biting = false; } }
    else if (this.timeUntilHooked > 0) {
      this.timeUntilHooked -= k;
      if (this.timeUntilHooked > 0) {
        // the fish's wake approaches the bobber
        this.fishAngle += (Math.random() - Math.random()) * 4 * Math.PI / 180 * 10;
        const dist = this.timeUntilHooked * 0.1; const x = this.x + Math.sin(this.fishAngle) * dist, z = this.z + Math.cos(this.fishAngle) * dist; const y = Math.floor(this.y) + 1;
        if (this.waterAt(x, y - 1, z) && this.timeUntilHooked % 2 === 0) { if (Math.random() < 0.15) P(x, y - 0.1, z, 1, 0.02, 0xd0e8ff); P(x, y, z, 1, 0.01, 0xe8f4ff); }
      } else {
        g.sound.play('entity.fishing_bobber.splash', [this.x, this.y, this.z], 0.25, 1 + (Math.random() - Math.random()) * 0.4, 'neutral');
        this.vy -= 0.2 * Math.random() * Math.random();
        P(this.x, this.y + 0.5, this.z, 12, 0.1, 0xd0e8ff); P(this.x, this.y + 0.5, this.z, 8, 0.05, 0xffffff);
        this.nibble = 20 + Math.floor(Math.random() * 21); this.biting = true;
      }
    } else if (this.timeUntilLured > 0) {
      this.timeUntilLured -= k;
      let ch = 0.15; if (this.timeUntilLured < 20) ch += (20 - this.timeUntilLured) * 0.05; else if (this.timeUntilLured < 40) ch += (40 - this.timeUntilLured) * 0.02; else if (this.timeUntilLured < 60) ch += (60 - this.timeUntilLured) * 0.01;
      if (Math.random() < ch) { const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.5; const x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; if (this.waterAt(x, Math.floor(this.y), z)) P(x, Math.floor(this.y) + 1, z, 2, 0.01, 0xd0e8ff); }
      if (this.timeUntilLured <= 0) { this.fishAngle = Math.random() * Math.PI * 2; this.timeUntilHooked = 20 + Math.floor(Math.random() * 61); }
    } else {
      this.timeUntilLured = 100 + Math.floor(Math.random() * 501); this.timeUntilLured -= this.lureSpeed;
    }
  }
  // FishingHook.retrieve: returns the rod damage
  retrieve() {
    const g = this.game; const o = this.owner; let dmg = 0;
    if (this.state === 'hooked' && this.hooked) {
      const e = this.hooked; const dx = o.x - e.x, dy = o.y - e.y, dz = o.z - e.z; e.vx += dx * 0.1; e.vy += dy * 0.1; e.vz += dz * 0.1; dmg = e.isItem ? 3 : 5;
    } else if (this.nibble > 0) {
      const st = Fishing.roll(this.luck, this.openWater);
      const it = new ItemEntity(g, this.dim, this.x, this.y, this.z, st);
      const dx = o.x - this.x, dy = o.y - this.y, dz = o.z - this.z;
      it.vx = dx * 0.1; it.vy = dy * 0.1 + Math.sqrt(Math.hypot(dx, dy, dz)) * 0.08; it.vz = dz * 0.1;
      g.addEntity(it);
      g.spawnXP(o.dim, o.x, o.y + 0.5, o.z + 0.5, 1 + Math.floor(Math.random() * 6));
      if (/^(cod|salmon|tropical_fish|pufferfish)$/.test(st.id)) o.stats && (o.stats.fish_caught = (o.stats.fish_caught || 0) + 1);
      if (typeof Advancements !== 'undefined') Advancements.grant(g, 'husbandry/fishy_business');
      dmg = 1;
    }
    if (this.state === 'ground') dmg = 2;
    this.discard();
    return dmg;
  }
  discard() { this.removed = true; if (this.owner && this.owner.fishing === this) this.owner.fishing = null; }
}

(function () {
  // casting and reeling with the rod
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (!stack || stack.id !== 'fishing_rod') return ui.call(this, stack, hit, hand);
    const p = this.player;
    if (p.fishing && !p.fishing.removed) {
      const dmg = p.fishing.retrieve();
      this.sound.play('entity.fishing_bobber.retrieve', [p.x, p.y + 1, p.z], 1, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      if (dmg > 0 && !p.creative) { if (hand === 'main') this.damageHeld(dmg); else { const s = p.offhand; s.damage = (s.damage || 0) + dmg; if (s.damage >= ITEMS.fishing_rod.durability) { p.offhand = null; this.sound.play('entity.item.break', [p.x, p.y + 1, p.z], 0.8, 1, 'player'); } } }
    } else {
      const h = new FishingHook(this, p); p.fishing = h; this.addEntity(h);
      this.sound.play('entity.fishing_bobber.throw', [p.x, p.y + 1, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
    }
    this.swingHand(); this.useCooldown = 4; return true;
  };
  // the held rod shows the cast model while the bobber is out (item definition condition "fishing_rod/cast")
  const rid = resolveItemDef;
  resolveItemDef = function (node, ctx) {
    if (node && VP.rl(node.type || '') === 'condition' && VP.rl(node.property || '') === 'fishing_rod/cast') return ctx && ctx.cast ? (resolveItemDef(node.on_true, ctx) || resolveItemDef(node.on_false, ctx)) : (resolveItemDef(node.on_false, ctx) || resolveItemDef(node.on_true, ctx));
    return rid(node, ctx);
  };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) { if (id === 'fishing_rod' && key === 'cast') return vg.call(this, id, Object.assign({}, ctx || {}, { cast: true }), key); return vg.call(this, id, ctx, key); };
  const smk = stackMeshKey;
  stackMeshKey = function (s) {
    if (s && s.id === 'fishing_rod') { const g = Game.instance; const p = g && g.player; if (p && p.fishing && !p.fishing.removed && (p.heldStack() === s || (p.offhand === s && !(p.heldStack() && p.heldStack().id === 'fishing_rod')))) return 'cast'; }
    return smk(s);
  };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    if (s && s.id === 'fishing_rod' && stackMeshKey(s) === 'cast' && VM.enabled) { const ck = 'fishing_rod|cast'; let c = this.cache.get(ck); if (!c) { const im = VItemModels.get('fishing_rod', null, 'cast'); if (im && im.generated) { c = VIcons.sprite(im); this.cache.set(ck, c); } } if (c) return c; }
    return fs.call(this, s);
  };
  // drawing: the bobber sprite and the line from the rod tip (FishingHookRenderer: 16 segments, sagging)
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    const r = this.renderer; const cam = fr.cam; const p = this.player;
    for (const e of this.entities) {
      if (e.type !== 'fishing_bobber' || e.removed || e.dim !== fr.dim) continue;
      const x = lerp(e.px, e.x, partial), y = lerp(e.py, e.y, partial), z = lerp(e.pz, e.z, partial);
      const Lv = DynLight.light(this.dim, Math.floor(x), Math.floor(y + 0.3), Math.floor(z)); const light = Lv < 0 ? [1, 0] : [(Lv >> 4) / 15, (Lv & 15) / 15];
      const canvas = mobTex('fishing_hook');
      if (canvas) {
        const m = M4.create(); M4.ry(m, -cam.yaw + Math.PI); M4.rx(m, -cam.pitch);
        const geom = buildModelGeometry(MODELS.fishing_hook, {});
        const tex = r.entityTexture('fishing_hook|' + (Assets.entityVersion || 0), canvas);
        r.gl.disable(r.gl.CULL_FACE); r.drawModel(geom, tex, m, [x - cam.x, y - cam.y + 0.1, z - cam.z], light, fr, [1, 1, 1, 1], 0); r.gl.enable(r.gl.CULL_FACE);
      }
      // the hand end of the line
      const o = e.owner; if (!o) continue;
      const ox = lerp(o.px ?? o.x, o.x, partial), oy = lerp(o.py ?? o.y, o.y, partial), oz = lerp(o.pz ?? o.z, o.z, partial);
      const right = (o.heldStack() && o.heldStack().id === 'fishing_rod') ? 1 : -1;
      let hx, hy, hz;
      if (o === p && !this.thirdPerson) {
        // first person: from the lower right of the view, out along the look direction
        const fy = cam.yaw, fp = cam.pitch; const fx = -Math.sin(fy) * Math.cos(fp), fyv = Math.sin(fp), fz = -Math.cos(fy) * Math.cos(fp);
        const rx = Math.cos(fy), rz = -Math.sin(fy);
        hx = cam.x + fx * 0.6 + rx * 0.35 * right; hy = cam.y + fyv * 0.6 - 0.18; hz = cam.z + fz * 0.6 + rz * 0.35 * right;
      } else {
        const by = o.bodyYaw ?? o.yaw; const s = Math.sin(by), c = Math.cos(by);
        hx = ox + c * 0.35 * right - s * 0.8; hy = oy + (o.sneaking ? 1.2 : 1.45); hz = oz - s * 0.35 * right - c * 0.8;
      }
      const dx = hx - x, dy = hy - (y + 0.25), dz = hz - z; const L = [];
      for (let i = 0; i < 16; i++) {
        const a = i / 16, b = (i + 1) / 16;
        L.push(x + dx * a - cam.x, y + 0.25 + dy * (a * a + a) * 0.5 - cam.y, z + dz * a - cam.z, x + dx * b - cam.x, y + 0.25 + dy * (b * b + b) * 0.5 - cam.y, z + dz * b - cam.z);
      }
      r.drawLines(L, [0, 0, 0, 1], r.ident);
    }
    return out;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['entity.fishing_bobber.throw', 'entity.fishing_bobber.retrieve', 'entity.fishing_bobber.splash']) s.add(id); return s; };
})();
