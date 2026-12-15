// ===== Simple entities: dropped items, falling blocks, primed TNT, arrows, XP orbs, particles =====
class ItemEntity extends Entity {
  constructor(game, dim, x, y, z, stack) {
    super(game, dim, x, y, z);
    this.stack = stack; this.w = 0.25; this.h = 0.25; this.stepHeight = 0;
    this.pickupDelay = 10; this.lifetime = 6000; this.bobOffset = Math.random() * Math.PI * 2;
    this.vx = (Math.random() - 0.5) * 0.2; this.vy = 0.2; this.vz = (Math.random() - 0.5) * 0.2;
    this.type = 'item';
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.pickupDelay > 0) this.pickupDelay--;
    if (!this.dimObj.isLoaded(Math.floor(this.x), Math.floor(this.z))) return;
    this.updateFluids();
    if (this.inWater) { this.vy += 0.0005; if (this.vy < 0.06) this.vy += 5e-4 * 10; this.vx *= 0.99; this.vz *= 0.99; }
    else this.vy -= 0.04;
    const fireproof = /^netherite_/.test(this.stack.id) || this.stack.id === 'ancient_debris'; // Item.Properties.fireResistant: floats in lava
    if (fireproof && this.inLava) { this.vy = Math.min(0.06, this.vy + 0.05); this.vx *= 0.9; this.vz *= 0.9; }
    if ((this.inLava || this.inFire) && !fireproof) { this.remove(); this.game.sound.play('entity.generic.burn', [this.x, this.y, this.z], 0.4, 2 + Math.random() * 0.4, 'neutral'); return; }
    // push out of solid blocks
    const bv = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(this.z));
    if (B_FULL[bv & ID_MASK]) this.vy = 0.15;
    this.move(this.vx, this.vy, this.vz);
    const fr = this.onGround ? BLOCKS[this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.5), Math.floor(this.z)) & ID_MASK].slip * 0.98 : 0.98;
    this.vx *= fr; this.vz *= fr; this.vy *= 0.98;
    if (this.onGround) this.vy *= -0.5;
    // merge with nearby identical stacks
    if (this.age % 20 === 0) for (const e of this.game.entities) {
      if (e === this || e.type !== 'item' || e.removed || e.dim !== this.dim || !sameItem(e.stack, this.stack)) continue;
      if (Math.abs(e.x - this.x) > 0.5 || Math.abs(e.y - this.y) > 0.5 || Math.abs(e.z - this.z) > 0.5) continue;
      const max = itemMaxStack(this.stack.id); if (this.stack.count + e.stack.count > max) continue;
      this.stack.count += e.stack.count; e.remove();
    }
    if (this.age >= this.lifetime) this.remove();
  }
  remove() { this.removed = true; }
}
class FallingBlock extends Entity {
  constructor(game, dim, x, y, z, v) { super(game, dim, x + 0.5, y, z + 0.5); this.block = v; this.w = 0.98; this.h = 0.98; this.stepHeight = 0; this.type = 'falling'; }
  onLand(dist) { this.landDist = dist; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const fd = this.fallDistance;
    this.vy -= 0.04; this.move(0, this.vy, 0); this.vy *= 0.98;
    // falling anvils hurt what they land on (vanilla: 2 per block fallen above 1, max 40) and may get damaged
    if (this.onGround && BLOCKS[this.block & ID_MASK].anvil) {
      const dist = this.landDist !== undefined ? this.landDist : fd; const dmg = Math.min(40, Math.max(0, Math.ceil(dist - 1)) * 2);
      if (dmg > 0) for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 1.5)) { const bb = e.aabb(); if (bb[0] < this.x + 0.49 && bb[3] > this.x - 0.49 && bb[2] < this.z + 0.49 && bb[5] > this.z - 0.49 && bb[1] < this.y + 1 && bb[4] > this.y - 0.5) { if (e.isPlayer) e.hurt(dmg, 'anvil', false); else e.hurt(dmg, null, 'anvil'); } }
      if (dmg > 0 && Math.random() < 0.05 + dist * 0.05) { const nm = { anvil: 'chipped_anvil', chipped_anvil: 'damaged_anvil', damaged_anvil: null }[BLOCKS[this.block & ID_MASK].name]; if (!nm) { this.removed = true; this.game.sound.play('block.anvil.destroy', [this.x, this.y, this.z], 1, Math.random() * 0.1 + 0.9); return; } this.block = mkb(BID[nm], this.block >>> META_SHIFT); }
      this.game.sound.play('block.anvil.land', [this.x, this.y, this.z], 0.3, Math.random() * 0.1 + 0.9);
    }
    if (this.onGround || this.age > 600) {
      const bx = Math.floor(this.x), by = Math.floor(this.y + 0.01), bz = Math.floor(this.z);
      const dim = this.dimObj; const cur = dim.getBlock(bx, by, bz);
      if (BlockLogic.canFallInto(cur) && !(BLOCKS[cur & ID_MASK].fluid === 'lava')) {
        if (cur && !BLOCKS[cur & ID_MASK].fluid) for (const s of getBlockDrops(cur, null, false)) this.game.spawnItem(dim, bx + 0.5, by + 0.5, bz + 0.5, s);
        dim.setBlock(bx, by, bz, this.block);
      } else this.game.spawnItem(dim, this.x, this.y + 0.5, this.z, makeStack(BLOCKS[this.block & ID_MASK].item, 1));
      this.removed = true;
    }
  }
}
class PrimedTNT extends Entity {
  constructor(game, dim, x, y, z, fuse) { super(game, dim, x + 0.5, y, z + 0.5); this.fuse = fuse; this.w = 0.98; this.h = 0.98; this.type = 'tnt'; const a = Math.random() * Math.PI * 2; this.vx = -Math.sin(a) * 0.02; this.vy = 0.2; this.vz = -Math.cos(a) * 0.02; this.stepHeight = 0; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    this.vy -= 0.04; this.move(this.vx, this.vy, this.vz); this.vx *= 0.98; this.vy *= 0.98; this.vz *= 0.98;
    if (this.onGround) { this.vx *= 0.7; this.vz *= 0.7; this.vy *= -0.5; }
    if (--this.fuse <= 0) { this.removed = true; if (this.game.world.rules.tnt_explodes) this.game.explode(this.dim, this.x, this.y + 0.49, this.z, 4, this); }
  }
}
class Arrow extends Entity {
  constructor(game, dim, x, y, z, vx, vy, vz, shooter, damage) {
    super(game, dim, x, y, z); this.vx = vx; this.vy = vy; this.vz = vz; this.w = 0.5; this.h = 0.5; this.type = 'arrow'; this.shooter = shooter; this.damage = damage || 2; this.stuck = false; this.stepHeight = 0;
    this.pickup = shooter && shooter.isPlayer && !shooter.creative;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.stuck) {
      if (this.age > 1200) this.removed = true;
      const p = this.game.player;
      if (this.pickup && !p.dead && p.dim === this.dim && Math.abs(p.x - this.x) < 1.2 && Math.abs(p.y + 0.9 - this.y) < 1.5 && Math.abs(p.z - this.z) < 1.2) { if (p.give(makeStack('arrow', 1)) === 0) { this.removed = true; this.game.sound.play('entity.item.pickup', [this.x, this.y, this.z], 0.2, ((Math.random() - Math.random()) * 0.7 + 1) * 2, 'player'); } }
      if (!B_SOLID[this.dimObj.getBlock(Math.floor(this.x + this.vx * 0.1), Math.floor(this.y + this.vy * 0.1), Math.floor(this.z + this.vz * 0.1)) & ID_MASK]) { this.stuck = false; }
      return;
    }
    // ray step against blocks
    const steps = Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2);
    for (let i = 0; i < steps; i++) {
      const nx = this.x + this.vx / steps, ny = this.y + this.vy / steps, nz = this.z + this.vz / steps;
      const v = this.dimObj.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
      const boxes = blockCollision(v, null);
      if (boxes && boxes.some(b => { const lx = nx - Math.floor(nx), ly = ny - Math.floor(ny), lz = nz - Math.floor(nz); return lx >= b[0] && lx <= b[3] && ly >= b[1] && ly <= b[4] && lz >= b[2] && lz <= b[5]; })) {
        this.stuck = true; this.age = 0; this.game.sound.play('entity.arrow.hit', [this.x, this.y, this.z], 1, 1.2 / (Math.random() * 0.2 + 0.9), 'neutral');
        if ((v & ID_MASK) === BID.tnt) { this.dimObj.setBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz), 0); }
        return;
      }
      this.x = nx; this.y = ny; this.z = nz;
      // entity hit
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 2)) {
        if (e === this.shooter && this.age < 5) continue;
        const bb = e.aabb(); if (this.x > bb[0] - 0.25 && this.x < bb[3] + 0.25 && this.y > bb[1] - 0.25 && this.y < bb[4] + 0.25 && this.z > bb[2] - 0.25 && this.z < bb[5] + 0.25) {
          const sp = Math.hypot(this.vx, this.vy, this.vz);
          // AbstractArrow.onHitEntity: ceil(speed * base damage); a critical arrow adds a random 0 .. (damage / 2 + 1)
          let dmg = Math.ceil(sp * this.damage); if (this.crit) dmg += Math.floor(Math.random() * (Math.floor(dmg / 2) + 2));
          const hit = e.isPlayer ? e.hurt(dmg, 'arrow', false, this.shooter) : e.hurt(dmg, this.shooter, 'arrow');
          if (hit) { const l = Math.hypot(this.vx, this.vz) || 1; const k = 0.4 + 0.6 * (this.punch || 0); e.vx += this.vx / l * k; e.vz += this.vz / l * k; e.vy += 0.1; if (this.flame) e.fireTicks = Math.max(e.fireTicks || 0, 100); }
          this.removed = true; this.game.sound.play('entity.arrow.hit', [this.x, this.y, this.z], 1, 1.2 / (Math.random() * 0.2 + 0.9), 'neutral');
          return;
        }
      }
    }
    this.vx *= 0.99; this.vy *= 0.99; this.vz *= 0.99; this.vy -= 0.05;
    if (this.inWater) { this.vx *= 0.6; this.vy *= 0.6; this.vz *= 0.6; }
    this.yaw = Math.atan2(this.vx, this.vz); this.pitch = Math.atan2(this.vy, Math.hypot(this.vx, this.vz));
    if (this.age > 1200 || this.y < WORLD_MIN_Y - 64) this.removed = true;
  }
}
class XPOrb extends Entity {
  constructor(game, dim, x, y, z, value) { super(game, dim, x, y, z); this.value = value; this.w = 0.5; this.h = 0.5; this.type = 'xp'; this.vx = (Math.random() - 0.5) * 0.2; this.vy = Math.random() * 0.2; this.vz = (Math.random() - 0.5) * 0.2; this.stepHeight = 0; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const p = this.game.player;
    if (!p.dead && p.dim === this.dim && !p.spectator) {
      const dx = p.x - this.x, dy = p.y + p.eyeHeight() / 2 - this.y, dz = p.z - this.z; const d = Math.hypot(dx, dy, dz) || 1e-6;
      if (d < 8) { const f = 1 - d / 8; this.vx += dx / d * f * f * 0.1; this.vy += dy / d * f * f * 0.1; this.vz += dz / d * f * f * 0.1; }
      if (d < 1.2 && this.age > 5) { p.addXP(this.value); this.removed = true; this.game.sound.play('entity.experience_orb.pickup', [this.x, this.y, this.z], 0.1, (Math.random() - Math.random()) * 0.35 + 0.9, 'player'); return; }
    }
    this.vy -= 0.03; this.move(this.vx, this.vy, this.vz);
    const fr = this.onGround ? 0.588 : 0.98; this.vx *= fr; this.vz *= fr; this.vy *= 0.98;
    if (this.age > 6000) this.removed = true;
  }
}
// Particles: lightweight, not entities
class Particles {
  constructor(game) { this.game = game; this.list = []; this.buf = new MeshBuf(4096, 256); this.model = M4.create(); }
  blockBreak(dim, x, y, z, v) {
    const def = BLOCKS[v & ID_MASK]; if (!def || def.id === 0) return;
    let layer = 0;
    try { layer = def.model === 'cube' ? Mesher.faceLayer(def, v, 2, 0, 0, 0) : TEX.index[typeof def.tex === 'string' ? def.tex : (def.tex.side || def.tex.top || Object.values(def.tex)[0])] || 0; } catch (e) { }
    if (def.crop) layer = TEX.index[def.crop.tex + '0'] || 0;
    const vl = vParticleLayer(v); if (vl >= 0) layer = vl;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
      if (this.list.length > 1500) return;
      const px = x + (i + 0.5) / 4, py = y + (j + 0.5) / 4, pz = z + (k + 0.5) / 4;
      this.list.push({ dim, x: px, y: py, z: pz, vx: (px - x - 0.5) * 0.15 + (Math.random() - 0.5) * 0.05, vy: (py - y - 0.5) * 0.15 + Math.random() * 0.1, vz: (pz - z - 0.5) * 0.15 + (Math.random() - 0.5) * 0.05, life: 4 + Math.random() * 16 | 0, layer, u: Math.random() * 0.75, v: Math.random() * 0.75, size: 0.1 + Math.random() * 0.05, g: 0.04, tint: def.tint === 'grass_top' ? 0xFFFFFF : (def.tint ? 0x7aa84a : 0xFFFFFF) });
    }
  }
  hitFace(dim, x, y, z, face, v) {
    const def = BLOCKS[v & ID_MASK]; if (this.list.length > 1500) return;
    let layer = 0; try { layer = def.model === 'cube' ? Mesher.faceLayer(def, v, face, 0, 0, 0) : 0; } catch (e) { }
    const vl = vParticleLayer(v); if (vl >= 0) layer = vl;
    const n = DIRS[face];
    const px = x + 0.5 + n[0] * 0.55 + (n[0] ? 0 : (Math.random() - 0.5)), py = y + 0.5 + n[1] * 0.55 + (n[1] ? 0 : (Math.random() - 0.5)), pz = z + 0.5 + n[2] * 0.55 + (n[2] ? 0 : (Math.random() - 0.5));
    this.list.push({ dim, x: px, y: py, z: pz, vx: n[0] * 0.02, vy: 0.05, vz: n[2] * 0.02, life: 8, layer, u: Math.random() * 0.75, v: Math.random() * 0.75, size: 0.08, g: 0.04, tint: 0xFFFFFF });
  }
  colored(dim, x, y, z, color, n = 8, spread = 0.3, speed = 0.05, life = 20, g = -0.002) {
    for (let i = 0; i < n; i++) {
      if (this.list.length > 2000) return;
      this.list.push({ dim, x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * speed, vy: (Math.random() - 0.5) * speed + 0.02, vz: (Math.random() - 0.5) * speed, life: life * (0.5 + Math.random()) | 0, layer: TEX.index.white_wool, u: 0.2, v: 0.2, size: 0.12 + Math.random() * 0.1, g, tint: color });
    }
  }
  tick() {
    const dim = this.game.dim;
    for (const p of this.list) {
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.vy -= p.g; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vx *= 0.98; p.vy *= 0.98; p.vz *= 0.98;
      if (p.g > 0 && B_SOLID[dim.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) & ID_MASK]) { p.y = p.py; p.vy = 0; p.vx *= 0.7; p.vz *= 0.7; }
      p.life--;
    }
    this.list = this.list.filter(p => p.life > 0);
  }
  render(renderer, fr, partial) {
    const dim = this.game.dim;
    const buf = this.buf; buf.reset();
    const cam = fr.cam;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const right = [cy, 0, -sy], up = [sy * sp, cp, cy * sp];
    for (const p of this.list) {
      if (p.dim !== this.game.player.dim) continue;
      if (Math.abs(p.x - cam.x) > 120 || Math.abs(p.y - cam.y) > 120 || Math.abs(p.z - cam.z) > 120) continue;
      const x = lerp(p.px === undefined ? p.x : p.px, p.x, partial) - cam.x, y = lerp(p.py === undefined ? p.y : p.py, p.y, partial) - cam.y, z = lerp(p.pz === undefined ? p.z : p.pz, p.z, partial) - cam.z;
      const L = dim.getLight(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)); const l = L < 0 ? 0xF0 : L;
      const s = p.size;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (right[0] * a + up[0] * b) * s, y + (right[1] * a + up[1] * b) * s, z + (right[2] * a + up[2] * b) * s]);
      const u0 = p.u, v0 = p.v, u1 = u0 + 0.25, v1 = v0 + 0.25;
      Mesher.quad(buf, pts, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], p.layer, l, 255, p.tint);
    }
    if (buf.n) { renderer.gl.disable(renderer.gl.CULL_FACE); renderer.drawDynamic(buf, [0, 0, 0], this.model); renderer.gl.enable(renderer.gl.CULL_FACE); }
  }
}
