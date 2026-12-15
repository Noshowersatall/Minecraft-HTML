// ===== The road to the End: blazes and wither skeletons in nether fortresses, silverfish in strongholds, eyes of ender =====
// Blaze (BlazeModel's three rings of rotating rods, BlazeAttackGoal: a 60-tick wind-up then three small fireballs 6
// ticks apart every 5 s, slow falling, rising toward targets above it, hurt by water, fire-proof, blaze rods only when a
// player kills it), wither skeletons (1.2x skeleton with a stone sword, Wither on hit), the fortress spawn list, small
// fireballs that set things on fire, silverfish (SilverfishModel, hiding in stone and waking their friends), infested
// blocks, eyes of ender flying 12 blocks toward the nearest stronghold (EyeOfEnder.signalTo, surviving 4 times in 5),
// and the items and recipes on the way: blaze powder, eyes of ender, nether bricks and their fences, stairs and slabs.
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; if (look) ITEM_LOOK[id] = look; return; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; };
  add('blaze_rod', {}, ['stick', '#f0b020', '#fff080', '#a06010', '#f0b020'], 'Blaze Rod');
  add('blaze_powder', {}, ['dust', '#f0a020', '#ffe060', '#a05010'], 'Blaze Powder');
  add('nether_brick', {}, ['ingot', '#4a1e24', '#6a2e34', '#2a0e12'], 'Nether Brick');
  add('fire_charge', {}, ['ball', '#3a2a1a', '#f0a020', '#1a0a0a'], 'Fire Charge');
  add('magma_cream', {}, ['ball', '#e06010', '#ffb040', '#7a2a05'], 'Magma Cream');
  // nether wart is planted on soul sand
  if (ITEMS.nether_wart) Object.assign(ITEMS.nether_wart, { blockTex: false, flat: true, tex: 'nether_wart', places: 'nether_wart', plantOn: 'soul_sand', name: 'Nether Wart' }); texReg('nether_wart', 'item'); ITEM_LOOK.nether_wart = ['ball', '#8a1a1a', '#c03030', '#4a0a0a'];
  for (const n of ['blaze', 'wither_skeleton', 'silverfish']) if (!ITEMS[n + '_spawn_egg']) I(n + '_spawn_egg', { spawnEgg: n, tex: 'spawn_egg' });
  shapeless('blaze_powder', 2, ['blaze_rod']);
  shapeless('ender_eye', 1, ['ender_pearl', 'blaze_powder']);
  if (!RECIPES.some(r => r.out === 'brewing_stand')) shaped('brewing_stand', 1, [' B ', 'CCC'], { B: 'blaze_rod', C: '#stone_tool' });
  shaped('nether_bricks', 1, ['NN', 'NN'], { N: 'nether_brick' });
  shaped('nether_brick_fence', 6, ['BNB', 'BNB'], { B: 'nether_bricks', N: 'nether_brick' });
  shaped('nether_brick_stairs', 4, ['B  ', 'BB ', 'BBB'], { B: 'nether_bricks' });
  shaped('nether_brick_slab', 6, ['BBB'], { B: 'nether_bricks' });
  shaped('magma_cream', 1, ['BS'], { B: 'blaze_powder', S: 'slime_ball' });
  shapeless('fire_charge', 3, ['gunpowder', 'blaze_powder', 'coal']);
  SMELT.netherrack = ['nether_brick', 0.1];
  // the loot tables (entries this game lacks keep their weight and produce nothing)
  Object.assign(LOOT_TABLES, {
    nether_bridge: [{ rolls: [2, 4], entries: [['diamond', 5, 1, 3], ['iron_ingot', 5, 1, 5], ['gold_ingot', 15, 1, 3], ['golden_sword', 5], ['golden_chestplate', 5], ['flint_and_steel', 5], ['nether_wart', 5, 3, 7], ['saddle', 10], ['golden_horse_armor', 8], ['iron_horse_armor', 5], ['diamond_horse_armor', 3], ['obsidian', 2, 2, 4]] }],
    stronghold_corridor: [{ rolls: [2, 3], entries: [['ender_pearl', 10], ['diamond', 3, 1, 3], ['iron_ingot', 10, 1, 5], ['gold_ingot', 5, 1, 3], ['redstone', 5, 4, 9], ['bread', 15, 1, 3], ['apple', 15, 1, 3], ['iron_pickaxe', 5], ['iron_sword', 5], ['iron_chestplate', 5], ['iron_helmet', 5], ['iron_leggings', 5], ['iron_boots', 5], ['golden_apple', 1], ['saddle', 1], ['iron_horse_armor', 1], ['golden_horse_armor', 1], ['diamond_horse_armor', 1], ['enchanted_book', 1]] }],
    stronghold_crossing: [{ rolls: [1, 4], entries: [['iron_ingot', 10, 1, 5], ['gold_ingot', 5, 1, 3], ['redstone', 5, 4, 9], ['coal', 10, 3, 8], ['bread', 15, 1, 3], ['apple', 15, 1, 3], ['iron_pickaxe', 1], ['enchanted_book', 1]] }],
    stronghold_library: [{ rolls: [2, 10], entries: [['book', 20, 1, 3], ['paper', 20, 2, 7], ['map', 1], ['compass', 1], ['enchanted_book', 10]] }],
  });
})();

// ---------- blaze ----------
MODELS.blaze = { tex: [64, 32], parts: (() => {
  const P = { head: { p: [0, 0, 0], c: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }] } };
  for (let i = 0; i < 12; i++) P['part' + i] = { p: [0, 0, 0], c: [{ o: [0, 0, 0], s: [2, 8, 2], uv: [0, 16] }] };
  return P;
})() };
function blazePose(m, partial, hp) { // BlazeModel.setupAnim
  const t = (m.age || 0) + partial; const P = { head: { rx: hp } };
  let f = t * Math.PI * -0.1;
  for (let i = 0; i < 4; i++) { P['part' + i] = { dy: -2 + Math.cos((i * 2 + t) * 0.25), dx: Math.cos(f) * 9, dz: Math.sin(f) * 9 }; f++; }
  f = Math.PI / 4 + t * Math.PI * 0.03;
  for (let j = 4; j < 8; j++) { P['part' + j] = { dy: 2 + Math.cos((j * 2 + t) * 0.25), dx: Math.cos(f) * 7, dz: Math.sin(f) * 7 }; f++; }
  f = 0.47123894 + t * Math.PI * -0.05;
  for (let k = 8; k < 12; k++) { P['part' + k] = { dy: 11 + Math.cos((k * 1.5 + t) * 0.5), dx: Math.cos(f) * 5, dz: Math.sin(f) * 5 }; f++; }
  return P;
}
const fireImmuneHurt = (m, amount, attacker, kind) => !(kind === 'lava' || kind === 'fire' || kind === 'in_fire' || kind === 'fireball');
MOB_TYPES.blaze = {
  hp: 20, speed: 0.23, w: 0.6, h: 1.8, hostile: true, sounds: 'blaze', xp: [10, 10], attack: [4, 6, 9], noDrown: true, fireImmune: true, bright: true,
  drops: (m) => m.lastAttackerPlayer > 0 ? [['blaze_rod', 0, 1]] : [],
  init(m) { m.attackStep = 0; m.attackTime = 0; m.heightOffset = 0.5; m.heightTick = 0; m.charged = false; m.lastSeen = 0; },
  onHurt: fireImmuneHurt,
  tickExtra(m) {
    m.fireTicks = 0;
    if (!m.onGround && m.vy < 0) m.vy *= 0.6;
    const w = m.game.world; const dim = m.dimObj;
    if ((m.inWater || (dim.id === 0 && w.weather.rain && dim.rainHeight(Math.floor(m.x), Math.floor(m.z)) <= Math.floor(m.y + m.h))) && !m.dead) m.hurt(1, null, 'drown');
    if (Math.random() < 1 / 24) m.game.sound.play('entity.blaze.burn', [m.x, m.y + 0.5, m.z], 1 + Math.random(), Math.random() * 0.7 + 0.3, 'hostile');
    if (m.age % 2 === 0) m.game.particles.colored(m.dim, m.x + (Math.random() - 0.5) * m.w, m.y + Math.random() * m.h, m.z + (Math.random() - 0.5) * m.w, 0x3a3a3a, 1, 0.1, 0.02, 20, -0.004);
  },
  customAI(m, p, w) {
    const valid = (t) => t && !t.dead && t.dim === m.dim && t.survivalLike !== false && !(t.effects && t.effects.invisibility);
    let t = m.target && valid(m.target) && m.distTo(m.target) < 48 ? m.target : null;
    if (!t && valid(p) && p.survivalLike && m.distTo(p) < 16 && m.canSee(p)) t = p;
    m.target = t;
    // Blaze.customServerAiStep: pick a new height offset now and then, and rise toward a target above it
    if (--m.heightTick <= 0) { m.heightTick = 100; m.heightOffset = 0.5 + (() => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); })() * 3; }
    if (t && t.y + (t.eyeHeight ? t.eyeHeight() : 1.6) > m.y + m.eyeHeight() + m.heightOffset) { m.vy += (0.3 - m.vy) * 0.3; }
    if (!t) { m.charged = false; if (!m.wander && Math.random() < 1 / 120) m.wander = { x: m.x + (Math.random() - 0.5) * 16, z: m.z + (Math.random() - 0.5) * 16, t: 200 }; if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1) m.wander = null; else m.steer(m.wander.x, m.wander.z, m.T.speed, true); } return; }
    // BlazeAttackGoal
    m.attackTime--; const see = m.canSee(t); if (see) m.lastSeen = 0; else m.lastSeen++;
    const d0 = (t.x - m.x) ** 2 + (t.y - m.y) ** 2 + (t.z - m.z) ** 2;
    m.lookAt(t); m.yaw = Math.atan2(-(t.x - m.x), -(t.z - m.z));
    if (d0 < 4) {
      if (!see) return;
      if (m.attackTime <= 0) { m.attackTime = 20; const dmg = m.T.attack[clamp(w.difficulty - 1, 0, 2)]; if (t.isPlayer ? t.hurt(dmg, 'mob', false, m) : t.hurt(dmg, m)) { if (!(t.effects && t.effects.fire_resistance)) t.fireTicks = Math.max(t.fireTicks || 0, 100); } m.swing = 10; }
      m.steer(t.x, t.z, m.T.speed);
    } else if (d0 < 48 * 48 && see) {
      const d1 = t.x - m.x, d2 = t.y + t.h / 2 - (m.y + m.h / 2), d3 = t.z - m.z;
      if (m.attackTime <= 0) {
        m.attackStep++;
        if (m.attackStep === 1) { m.attackTime = 60; m.charged = true; }
        else if (m.attackStep <= 4) m.attackTime = 6;
        else { m.attackTime = 100; m.attackStep = 0; m.charged = false; }
        if (m.attackStep > 1) {
          const d4 = Math.sqrt(Math.sqrt(d0)) * 0.5; const tri = (c, s) => c + s * (Math.random() - Math.random());
          m.game.sound.play('entity.blaze.shoot', [m.x, m.y, m.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
          const v = [tri(d1, 2.297 * d4), d2, tri(d3, 2.297 * d4)]; const l = Math.hypot(...v) || 1;
          m.game.addEntity(new SmallFireball(m.game, m.dim, m.x, m.y + m.h / 2 + 0.5, m.z, v[0] / l, v[1] / l, v[2] / l, m));
        }
      }
    } else if (m.lastSeen < 5) m.steer(t.x, t.z, m.T.speed);
  },
  pose(m, sw, sw2, hp, ls, la, partial) { return blazePose(m, partial || 0, hp); },
};
SKIN_PAINTERS.blaze = () => paintModelSkin('blaze', (name) => name === 'head' ? ['#e8b020', 1, 30] : ['#f0c040', 1, 24]);
// SmallFireball: accelerates along its direction (power 0.1, inertia 0.95), ignites what it hits, lights fires on blocks
class SmallFireball extends Entity {
  constructor(game, dim, x, y, z, dx, dy, dz, owner) { super(game, dim, x, y, z); this.type = 'thrown'; this.kind = 'small_fireball'; this.itemId = 'fire_charge'; this.w = this.h = 0.3125; this.vx = dx * 0.1; this.vy = dy * 0.1; this.vz = dz * 0.1; this.owner = owner; this.gravity = 0; this.stepHeight = 0; }
  get tint() { return [2.2, 1.4, 0.6, 1]; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 300) { this.removed = true; return; }
    const dim = this.dimObj; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
    for (let i = 0; i < n; i++) {
      const ox = this.x, oy = this.y, oz = this.z; this.x += this.vx / n; this.y += this.vy / n; this.z += this.vz / n;
      const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z);
      if (B_SOLID[dim.getBlock(bx, by, bz) & ID_MASK]) { this.hitBlock(Math.floor(ox), Math.floor(oy), Math.floor(oz)); return; }
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 1.2)) {
        if (e === this.owner || e.isDragonPart) continue; const bb = e.aabb();
        if (this.x > bb[0] - 0.15 && this.x < bb[3] + 0.15 && this.y > bb[1] - 0.15 && this.y < bb[4] + 0.15 && this.z > bb[2] - 0.15 && this.z < bb[5] + 0.15) { this.hitEntity(e); return; }
      }
    }
    const l = Math.hypot(this.vx, this.vy, this.vz) || 1; const k = this.inWater ? 0.8 : 0.95;
    this.vx = (this.vx + this.vx / l * 0.1) * k; this.vy = (this.vy + this.vy / l * 0.1) * k; this.vz = (this.vz + this.vz / l * 0.1) * k;
    if (this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y, this.z, 0x5a5a5a, 1, 0.05, 0.01, 12, -0.002);
  }
  hitEntity(e) {
    this.removed = true;
    if (e.T && e.T.fireImmune) return;
    const hit = e.isPlayer ? e.hurt(5, 'fireball', false, this.owner) : e.hurt(5, this.owner, 'fireball');
    if (hit !== false && !(e.effects && e.effects.fire_resistance)) e.fireTicks = Math.max(e.fireTicks || 0, 100);
  }
  hitBlock(x, y, z) {
    this.removed = true; const dim = this.dimObj;
    if (this.game.world.rules.mob_griefing && !(dim.getBlock(x, y, z) & ID_MASK)) dim.setBlock(x, y, z, BID.fire);
  }
}
(function () {
  // the fire damage kind for players
  const dm = Game.prototype.deathMessage;
  Game.prototype.deathMessage = function (source, attacker) { if (source === 'fireball') { const n = typeof Net !== 'undefined' && Net.active ? Net.name : 'Player'; return n + ' was fireballed by ' + (attacker && attacker.mobType ? titleCase(attacker.mobType) : 'Fireball'); } return dm.call(this, source, attacker); };
  // blazes glow (BlazeRenderer.getBlockLightLevel = 15)
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) { if (e.T && e.T.bright) light = [Math.max(light[0], 0), 1]; return rm.call(this, e, x, y, z, fr, partial, light); };
})();

// ---------- wither skeleton ----------
MODELS.wither_skeleton = MODELS.skeleton;
MOB_TYPES.wither_skeleton = {
  hp: 20, speed: 0.25, w: 0.7, h: 2.4, hostile: true, sounds: 'wither_skeleton', xp: [5, 5], attack: [5, 8, 12], fireImmune: true, heldId: 'stone_sword',
  drops: (m) => [['coal', -1, 1], ['bone', 0, 2]], // (skulls come with the mob heads, not in this game yet)
  init(m) { m.heldId = 'stone_sword'; },
  onHurt: fireImmuneHurt,
  tickExtra(m) { m.fireTicks = 0; },
  renderScale() { return 1.2; },
  pose(m, sw, sw2, hp) {
    const atk = m.swing > 0 ? Math.sin((10 - m.swing) / 10 * Math.PI) * -0.6 : 0; if (m.swing > 0) m.swing--;
    const up = m.target ? -Math.PI / 2 : 0;
    return { rarm: { rx: up ? up + atk : sw2 * 0.5 }, larm: { rx: up ? up + Math.sin(m.age * 0.067) * 0.05 : sw * 0.5 }, rleg: { rx: sw * 0.5 }, lleg: { rx: sw2 * 0.5 }, head: { rx: hp } };
  },
};
SKIN_PAINTERS.wither_skeleton = () => { const base = entitySkin('skeleton'); const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.filter = 'brightness(0.22)'; x.drawImage(base, 0, 0); return c; };
(function () {
  const ph = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source, bypass, attacker) {
    const r = ph.apply(this, arguments);
    if (r && attacker && attacker.mobType === 'wither_skeleton' && this.game && this.game.addEffect) this.game.addEffect(this, 'wither', 200, 0);
    return r;
  };
})();

// ---------- silverfish ----------
const SILVER_SIZES = [[3, 2, 2], [4, 3, 2], [6, 4, 3], [3, 3, 3], [2, 2, 3], [2, 1, 2], [1, 1, 2]], SILVER_TEX = [[0, 0], [0, 4], [0, 9], [0, 16], [0, 22], [11, 0], [13, 4]];
const SILVER_Z = (() => { const a = []; let f = -3.5; for (let i = 0; i < 7; i++) { a.push(f); if (i < 6) f += (SILVER_SIZES[i][2] + SILVER_SIZES[i + 1][2]) * 0.5; } return a; })();
MODELS.silverfish = { tex: [64, 32], parts: (() => {
  const P = {};
  for (let i = 0; i < 7; i++) { const s = SILVER_SIZES[i]; P['seg' + i] = { p: [0, 24 - s[1], SILVER_Z[i]], c: [{ o: [s[0] * -0.5, 0, s[2] * -0.5], s, uv: SILVER_TEX[i] }] }; }
  P.layer0 = { p: [0, 16, SILVER_Z[2]], c: [{ o: [-5, 0, SILVER_SIZES[2][2] * -0.5], s: [10, 8, SILVER_SIZES[2][2]], uv: [20, 0] }] };
  P.layer1 = { p: [0, 20, SILVER_Z[4]], c: [{ o: [-3, 0, SILVER_SIZES[4][2] * -0.5], s: [6, 4, SILVER_SIZES[4][2]], uv: [20, 11] }] };
  P.layer2 = { p: [0, 19, SILVER_Z[1]], c: [{ o: [-3, 0, SILVER_SIZES[4][2] * -0.5], s: [6, 5, SILVER_SIZES[1][2]], uv: [20, 18] }] };
  return P;
})() };
const INFEST_OF = {}; const HOST_OF = {};
for (const b of BLOCKS) if (b.infested && BID[b.infested] !== undefined) { INFEST_OF[BID[b.infested]] = b.id; HOST_OF[b.id] = BID[b.infested]; }
MOB_TYPES.silverfish = {
  hp: 8, speed: 0.25, w: 0.4, h: 0.3, hostile: true, sounds: 'silverfish', xp: [5, 5], attack: [1, 1, 1.5],
  drops: () => [],
  init(m) { m.wakeIn = 0; },
  onHurt(m, amount, attacker, kind) { if (attacker && attacker.isPlayer || kind === 'magic') m.wakeIn = 20; return true; },
  tickExtra(m) {
    const g = m.game, dim = m.dimObj;
    // SilverfishWakeUpFriendsGoal
    if (m.wakeIn > 0 && --m.wakeIn === 0) {
      const bx = Math.floor(m.x), by = Math.floor(m.y), bz = Math.floor(m.z);
      outer: for (let i = 0; i <= 5 && i >= -5; i = (i <= 0 ? 1 : 0) - i) for (let j = 0; j <= 10 && j >= -10; j = (j <= 0 ? 1 : 0) - j) for (let k = 0; k <= 10 && k >= -10; k = (k <= 0 ? 1 : 0) - k) {
        const x = bx + j, y = by + i, z = bz + k; const v = dim.getBlock(x, y, z); const host = HOST_OF[v & ID_MASK];
        if (host === undefined) continue;
        if (g.world.rules.mob_griefing) { dim.setBlock(x, y, z, 0); spawnSilverfish(g, dim, x, y, z); } else dim.setBlock(x, y, z, host);
        if (Math.random() < 0.5) break outer;
      }
    }
    // SilverfishMergeWithStoneGoal: an idle silverfish slips into a neighbouring stone block
    if (!m.target && !m.wander && g.world.rules.mob_griefing && Math.random() < 0.1) {
      const d = DIRS[Math.floor(Math.random() * 6)]; const x = Math.floor(m.x) + d[0], y = Math.floor(m.y + 0.5) + d[1], z = Math.floor(m.z) + d[2];
      const v = dim.getBlock(x, y, z); const inf = INFEST_OF[v & ID_MASK];
      if (inf !== undefined) { dim.setBlock(x, y, z, inf); g.particles.colored(m.dim, m.x, m.y + 0.2, m.z, 0x8a8a8a, 8, 0.4, 0.05, 15); m.removed = true; }
    }
  },
  pose(m, sw, sw2, hp, ls, la, partial) {
    const t = (m.age || 0) + (partial || 0); const P = {};
    for (let i = 0; i < 7; i++) P['seg' + i] = { ry: Math.cos(t * 0.9 + i * 0.15 * Math.PI) * Math.PI * 0.05 * (1 + Math.abs(i - 2)), dx: Math.sin(t * 0.9 + i * 0.15 * Math.PI) * Math.PI * 0.2 * Math.abs(i - 2) };
    P.layer0 = { ry: P.seg2.ry }; P.layer1 = { ry: P.seg4.ry, dx: P.seg4.dx }; P.layer2 = { ry: P.seg1.ry, dx: P.seg1.dx };
    return P;
  },
};
SKIN_PAINTERS.silverfish = () => paintModelSkin('silverfish', (name) => name.startsWith('layer') ? ['#8a8a8a', 1, 30] : ['#a8a8a8', 1, 26]);
function spawnSilverfish(g, dim, x, y, z) { const s = new Mob(g, dim.id, x + 0.5, y, z + 0.5, 'silverfish'); g.addEntity(s); g.particles.colored(dim.id, x + 0.5, y + 0.5, z + 0.5, 0x8a8a8a, 10, 0.5, 0.05, 15); return s; }
Object.assign(ENTITY_TEX_PATHS, { blaze: ['entity/blaze.png'], wither_skeleton: ['entity/skeleton/wither_skeleton.png'], silverfish: ['entity/silverfish.png'] });
(function () {
  // InfestedBlock.spawnAfterBreak: a silverfish comes out unless the block was mined with Silk Touch
  const bb = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const v = this.dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    const r = bb.apply(this, arguments);
    if (def && def.infested && !this.player.creative && !enchLevel(this.player.heldStack(), 'silk_touch') && this.world.rules.block_drops) spawnSilverfish(this, this.dim, x, y, z);
    return r;
  };
})();

// ---------- fortress spawns ----------
(function () {
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) {
    if (dim.id === 1 && dark && game.worldGen && Fortress.pieceAt(game.worldGen, x, y, z)) {
      // NetherFortressStructure spawn overrides: blaze 10, wither skeleton 8, skeleton 2 (zombified piglins and magma cubes are not in this game)
      const k = Math.random() * 20; return k < 10 ? 'blaze' : k < 18 ? 'wither_skeleton' : 'skeleton';
    }
    return pm(game, dim, x, y, z, dark);
  };
})();

// ---------- eyes of ender ----------
class EyeOfEnder extends Entity {
  constructor(game, dim, x, y, z) { super(game, dim, x, y, z); this.type = 'thrown'; this.kind = 'ender_eye'; this.itemId = 'ender_eye'; this.w = this.h = 0.25; this.gravity = 0; this.stepHeight = 0; this.life = 0; }
  get tint() { return null; }
  // EyeOfEnder.signalTo: 12 blocks toward the stronghold and 8 up, or straight to it when closer
  signalTo(x, y, z) {
    const dx = x - this.x, dz = z - this.z; const d = Math.hypot(dx, dz);
    if (d > 12) { this.tx = this.x + dx / d * 12; this.tz = this.z + dz / d * 12; this.ty = this.y + 8; } else { this.tx = x; this.ty = y; this.tz = z; }
    this.life = 0; this.survive = Math.floor(Math.random() * 5) > 0;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const nx = this.x + this.vx, ny = this.y + this.vy, nz = this.z + this.vz; const d3 = Math.hypot(this.vx, this.vz);
    const d4 = this.tx - nx, d5 = this.tz - nz; const f = Math.hypot(d4, d5); const f1 = Math.atan2(d5, d4);
    let d6 = d3 + (f - d3) * 0.0025, d7 = this.vy;
    if (f < 1) { d6 *= 0.8; d7 *= 0.8; }
    const j = this.y < this.ty ? 1 : -1;
    this.vx = Math.cos(f1) * d6; this.vy = d7 + (j - d7) * 0.015; this.vz = Math.sin(f1) * d6;
    for (let i = 0; i < 4; i++) this.game.particles.colored(this.dim, nx - this.vx * i / 4 + (Math.random() - 0.5) * 0.3, ny - this.vy * i / 4 - 0.25, nz - this.vz * i / 4 + (Math.random() - 0.5) * 0.3, 0x9a40d0, 1, 0.05, 0.02, 14, 0);
    this.x = nx; this.y = ny; this.z = nz;
    if (++this.life > 80) {
      const g = this.game; this.removed = true; g.sound.play('entity.ender_eye.death', [this.x, this.y, this.z], 1, 1, 'neutral');
      if (this.survive) g.spawnItem(this.dim, this.x, this.y, this.z, makeStack('ender_eye', 1));
      else g.particles.colored(this.dim, this.x, this.y, this.z, 0x3aa070, 16, 0.4, 0.08, 20);
    }
  }
}
(function () {
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack.id === 'ender_eye') {
      const p = this.player; if (this.dim.id !== 0 || !this.worldGen || !this.worldGen.structures) return false;
      if (hit && (hit.v & ID_MASK) === BID.end_portal_frame) return false;
      const t = Stronghold.nearest(this.worldGen, p.x, p.z); if (!t) return false;
      const e = new EyeOfEnder(this, p.dim, p.x, p.y + p.h * 0.5, p.z); e.signalTo(t[0], 0, t[1]); this.addEntity(e);
      this.sound.play('entity.ender_eye.launch', [p.x, p.y, p.z], 0.5, 0.4 / (Math.random() * 0.4 + 0.8), 'neutral');
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
  const nr = netRebuild;
  netRebuild = function (game, cls, f) {
    const C = { SmallFireball, EyeOfEnder }[cls]; if (!C) return nr(game, cls, f);
    const e = Object.create(C.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; return e;
  };
})();

// ---------- sounds ----------
Object.assign(MOB_SOUNDS, {
  blaze: { ambient: 'entity.blaze.ambient', hurt: 'entity.blaze.hurt', death: 'entity.blaze.death', step: null },
  wither_skeleton: { ambient: 'entity.wither_skeleton.ambient', hurt: 'entity.wither_skeleton.hurt', death: 'entity.wither_skeleton.death', step: 'entity.wither_skeleton.step' },
  silverfish: { ambient: 'entity.silverfish.ambient', hurt: 'entity.silverfish.hurt', death: 'entity.silverfish.death', step: 'entity.silverfish.step' },
});
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['entity.blaze.shoot', 'entity.blaze.burn', 'entity.ender_eye.launch', 'entity.ender_eye.death', 'block.end_portal_frame.fill', 'block.end_portal.spawn', 'block.end_gateway.spawn',
      'entity.ender_dragon.ambient', 'entity.ender_dragon.flap', 'entity.ender_dragon.growl', 'entity.ender_dragon.hurt', 'entity.ender_dragon.death', 'entity.ender_dragon.shoot', 'entity.dragon_fireball.explode',
      'item.bottle.fill_dragonbreath', 'item.chorus_fruit.teleport', 'block.chorus_flower.grow', 'block.chorus_flower.death', 'block.nether_wart.break', 'entity.generic.explode']) s.add(id);
    return s;
  };
})();
