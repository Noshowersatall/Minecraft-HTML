// ===== Powder snow and the powder snow bucket =====
// PowderSnowBlock: you sink in unless you wear leather boots (rabbits, foxes, endermites and silverfish walk on it too),
// everything inside moves at 0.9 / 1.5 / 0.9; falling more than 2.5 blocks lands on it. Inside, LivingEntity freezes:
// +1 a tick to 140, then 1 damage every 40 ticks (5 for striders, blazes and magma cubes); leather armour stops it.
// Freezing slows the player (-0.05 x frozen on the speed while standing on something) and frosts the screen. A burning
// entity puts its fire out and melts the block. The bucket scoops it up and puts it down. It generates on snowy slopes and
// in groves (shared/worldgen/powder-snow.js).
(function () {
  const add = FeatureKit.item;
  add('powder_snow_bucket', 'Powder Snow Bucket', { maxStack: 1 }, ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a', '#000', '#f4f8ff']);
  Object.assign(MOB_TEX, { powder_snow_outline: ['misc/powder_snow_outline.png'] });
  FeatureKit.sounds(['item.bucket.fill_powder_snow', 'item.bucket.empty_powder_snow', 'entity.player.hurt_freeze']);
  const WALKERS = new Set(['rabbit', 'fox', 'endermite', 'silverfish']);
  const FREEZE_IMMUNE = new Set(['stray', 'polar_bear', 'snow_golem', 'wither']), FREEZE_EXTRA = new Set(['strider', 'blaze', 'magma_cube']);
  const armorOf = (e) => e.isPlayer ? e.armor : (Array.isArray(e.armor) ? e.armor : null);
  const leatherBoots = (e) => { const a = armorOf(e); return !!(a && a[3] && a[3].id === 'leather_boots'); };
  const canWalk = (e) => e.type === 'falling' || leatherBoots(e) || (e.isMob && WALKERS.has(e.mobType));
  const canFreeze = (e) => { if (e.isPlayer && (e.spectator || e.creative)) return false; if (e.isMob && FREEZE_IMMUNE.has(e.mobType)) return false; const a = armorOf(e); return !(a && a.some(s => s && /^leather_/.test(s.id))); };
  const cb = Entity.prototype.collectBoxes;
  Entity.prototype.collectBoxes = function (bb, out) {
    const r = cb.call(this, bb, out);
    const PS = BID.powder_snow; const dim = this.dimObj;
    const x0 = Math.floor(bb[0]), x1 = Math.floor(bb[3] - 1e-7), y0 = Math.floor(bb[1]) - 1, y1 = Math.floor(bb[4] - 1e-7), z0 = Math.floor(bb[2]), z1 = Math.floor(bb[5] - 1e-7);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
      if ((dim.getBlock(x, y, z) & ID_MASK) !== PS) continue;
      // PowderSnowBlock.getCollisionShape
      if (this.fallDistance > 2.5) out.push([x, y, z, x + 1, y + 0.9, z + 1]);
      else if (canWalk(this) && this.y > y + 1 - 1e-5 && !(this.isPlayer && this.sneaking)) out.push([x, y, z, x + 1, y + 1, z + 1]);
    }
    return r;
  };
  const uf = Entity.prototype.updateFluids;
  Entity.prototype.updateFluids = function () {
    const r = uf.apply(this, arguments);
    const PS = BID.powder_snow; const dim = this.dimObj; const bb = this.aabb(); this.inPowder = false;
    const x0 = Math.floor(bb[0] + 1e-5), x1 = Math.floor(bb[3] - 1e-5), y0 = Math.floor(bb[1] + 1e-5), y1 = Math.floor(bb[4] - 1e-5), z0 = Math.floor(bb[2] + 1e-5), z1 = Math.floor(bb[5] - 1e-5);
    for (let x = x0; x <= x1 && !this.inPowder; x++) for (let y = y0; y <= y1 && !this.inPowder; y++) for (let z = z0; z <= z1; z++) if ((dim.getBlock(x, y, z) & ID_MASK) === PS) { this.inPowder = [x, y, z]; break; }
    const ey = this.y + (this.eyeHeight ? this.eyeHeight() : this.h * 0.85);
    this.eyeInPowder = (dim.getBlock(Math.floor(this.x), Math.floor(ey), Math.floor(this.z)) & ID_MASK) === PS;
    // PowderSnowBlock.entityInside: a burning entity puts the fire out and melts the block
    if (this.inPowder && this.fireTicks > 0 && (this.isPlayer || this.game.world.rules.mob_griefing !== false)) { this.fireTicks = 0; const [x, y, z] = this.inPowder; dim.setBlock(x, y, z, 0); }
    return r;
  };
  const mv = Entity.prototype.move;
  Entity.prototype.move = function (dx, dy, dz) { // makeStuckInBlock(0.9, 1.5, 0.9)
    if (this.inPowder && !(this.isPlayer && (this.flying || this.spectator))) { dx *= 0.9; dy *= 1.5; dz *= 0.9; this.vx = 0; this.vy = 0; this.vz = 0; }
    return mv.call(this, dx, dy, dz);
  };
  // freezing (LivingEntity.aiStep / tickEffects): +1 a tick inside, -2 outside; frozen through, 1 damage every 40 ticks
  const freezeTick = (e, hurt) => {
    const req = 140; const f = e.frozen || 0;
    e.frozen = e.inPowder && canFreeze(e) ? Math.min(req, f + 1) : Math.max(0, f - 2);
    if (e.age % 40 === 0 && e.frozen >= req && canFreeze(e)) hurt(e.isMob && FREEZE_EXTRA.has(e.mobType) ? 5 : 1);
  };
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () { const r = mt.apply(this, arguments); if (!this.dead && !this.removed && this.mobType !== 'armor_stand') freezeTick(this, (n) => this.hurt(n, null, 'freeze')); return r; };
  const tr = Player.prototype.travel;
  Player.prototype.travel = function () {
    // the powder snow slowdown: -0.05 * percent frozen on the movement speed, while standing on something
    const pf = (this.frozen || 0) / 140; if (!(pf > 0 && this.onGround) || !this.input) return tr.apply(this, arguments);
    const inp = this.input; const f0 = inp.f, s0 = inp.s; const k = Math.max(0, 1 - 0.5 * pf); inp.f *= k; inp.s *= k;
    try { return tr.apply(this, arguments); } finally { inp.f = f0; inp.s = s0; }
  };
  // climbing out with leather boots (LivingEntity.handleRelativeFrictionAndCalculateMovement)
  const pt = Player.prototype.tick;
  Player.prototype.tick = function () {
    const r = pt.apply(this, arguments);
    if (!this.dead) {
      freezeTick(this, (n) => { if (this.hurt(n, 'freeze', true)) this.game.sound.play('entity.player.hurt_freeze', [this.x, this.y + 1, this.z], 1, 1, 'player'); });
      if (this.inPowder && leatherBoots(this) && (this.hCollide || (this.input && this.input.jump))) this.vy = 0.2;
    }
    return r;
  };
  HUDX.frost = function (c, g, GW, GH) {
    const p = g.player; if (!p || g.thirdPerson) return;
    if (p.eyeInPowder && !p.spectator) { c.fillStyle = 'rgba(159,187,200,0.92)'; c.fillRect(0, 0, GW, GH); }
    const pf = Math.min(1, (p.frozen || 0) / 140); if (pf <= 0) return;
    const img = mobTex('powder_snow_outline'); c.globalAlpha = pf;
    if (img) { c.imageSmoothingEnabled = true; c.drawImage(img, 0, 0, GW, GH); c.imageSmoothingEnabled = false; }
    else { const gr = c.createRadialGradient(GW / 2, GH / 2, Math.min(GW, GH) * 0.3, GW / 2, GH / 2, Math.max(GW, GH) * 0.7); gr.addColorStop(0, 'rgba(220,240,255,0)'); gr.addColorStop(1, 'rgba(220,240,255,0.9)'); c.fillStyle = gr; c.fillRect(0, 0, GW, GH); }
    c.globalAlpha = 1;
  };
  // the bucket: scooping it up and putting it down (PowderSnowBlock.pickupBlock / SolidBucketItem)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const p = this.player; const dim = this.dim;
    if (stack && stack.id === 'bucket' && hit && (hit.v & ID_MASK) === BID.powder_snow) {
      dim.setBlock(hit.x, hit.y, hit.z, 0);
      const filled = makeStack('powder_snow_bucket', 1);
      if (!p.creative) { if (stack.count === 1) { if (hand === 'off') p.offhand = filled; else p.inv[p.selected] = filled; } else { stack.count--; if (p.give(filled) > 0) this.throwItem(filled); } }
      this.sound.at('item.bucket.fill_powder_snow', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'player'); return true;
    }
    if (stack && stack.id === 'powder_snow_bucket' && hit) {
      const hd = BLOCKS[hit.v & ID_MASK]; let tx = hit.x, ty = hit.y, tz = hit.z;
      if (!hd.replaceable) { const n = DIRS[hit.face]; tx += n[0]; ty += n[1]; tz += n[2]; }
      const cur = dim.getBlock(tx, ty, tz); const cd = BLOCKS[cur & ID_MASK];
      if (cur && !cd.replaceable) return false;
      if (cur && !cd.fluid) for (const s of getBlockDrops(cur, null, false)) this.spawnItem(p.dim, tx + 0.5, ty + 0.5, tz + 0.5, s);
      dim.setBlock(tx, ty, tz, BID.powder_snow);
      if (!p.creative) { if (hand === 'off') p.offhand = makeStack('bucket', 1); else p.inv[p.selected] = makeStack('bucket', 1); }
      this.sound.at('item.bucket.empty_powder_snow', tx + 0.5, ty + 0.5, tz + 0.5, 1, 1, 'block'); this.swingHand(); return true;
    }
    return ui.apply(this, arguments);
  };
})();
