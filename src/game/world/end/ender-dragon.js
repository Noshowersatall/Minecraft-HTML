// ===== The End, part 2: end crystals, the Ender Dragon and the dragon fight =====
// EnderDragon (200 health, multipart: head, neck, body, two wings, three tail parts; the head takes full damage, the
// other parts amount / 4 + min(amount, 1)), its phases (HoldingPattern, StrafePlayer, LandingApproach, Landing,
// SittingScanning, SittingAttacking, SittingFlaming, Takeoff, ChargingPlayer, Dying) flying the vanilla 24-node graph,
// healing from the nearest end crystal, wing knockback and head/neck bites, dragon fireballs and breath clouds, the
// latency-buffer model animation (EnderDragonModel), death rays, 12000 XP (500 later), the exit portal, the egg and the
// 20 end gateways, and respawning the dragon with four crystals on the exit portal (DragonRespawnAnimation).
const DEG = Math.PI / 180;
const wrapDeg = (d) => { d = d % 360; if (d >= 180) d -= 360; if (d < -180) d += 360; return d; };

// ---------- textures ----------
const DragonTex = {
  img: {}, ver: -1, cache: {},
  get(r, k) {
    const v = Assets.entityVersion || 0; if (this.ver !== v) { this.ver = v; this.cache = {}; }
    if (!this.cache[k]) this.cache[k] = r.entityTexture('end:' + k + ':' + v, this.img[k] || this.placeholder(k));
    return this.cache[k];
  },
  placeholder(k) {
    const sz = { dragon: [256, 256], eyes: [256, 256], exploding: [256, 256], fireball: [16, 16], crystal: [64, 32], beam: [16, 16] }[k] || [16, 16];
    const c = document.createElement('canvas'); c.width = sz[0]; c.height = sz[1]; const x = c.getContext('2d');
    const r = RNG(k.length * 977);
    if (k === 'dragon' || k === 'exploding') { const id = x.createImageData(sz[0], sz[1]); for (let i = 0; i < sz[0] * sz[1]; i++) { const v = 18 + r() * 22; id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v + 4; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); x.fillStyle = '#3a3a3a'; x.fillRect(0, 88, 112, 112); }
    else if (k === 'eyes') { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#e070ff'; x.fillRect(114, 49, 4, 2); x.fillRect(138, 49, 4, 2); }
    else if (k === 'fireball') { const g = x.createRadialGradient(8, 8, 1, 8, 8, 8); g.addColorStop(0, '#ffd0ff'); g.addColorStop(0.5, '#b040c0'); g.addColorStop(1, 'rgba(80,0,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 16, 16); }
    else if (k === 'crystal') { x.fillStyle = 'rgba(200,170,230,0.55)'; x.fillRect(0, 0, 32, 16); x.fillStyle = '#c03080'; x.fillRect(32, 0, 32, 16); x.fillStyle = '#3a3a3a'; x.fillRect(0, 16, 48, 16); }
    else if (k === 'beam') { for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(255,${200 + r() * 55},255,${0.4 + r() * 0.6})`; x.fillRect(i, 0, 1, 16); } }
    return c;
  },
};
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const T = 'assets/minecraft/textures/'; const png = async (p) => files.has(T + p) ? await this.decodePNG(files.get(T + p)) : null;
    try {
      DragonTex.img = { dragon: await png('entity/enderdragon/dragon.png'), eyes: await png('entity/enderdragon/dragon_eyes.png'), exploding: await png('entity/enderdragon/dragon_exploding.png'), fireball: await png('entity/enderdragon/dragon_fireball.png'), crystal: await png('entity/end_crystal/end_crystal.png'), beam: await png('entity/end_crystal/end_crystal_beam.png') };
      for (const k in DragonTex.img) if (!DragonTex.img[k]) delete DragonTex.img[k];
      for (const k of ['pink_background', 'pink_progress']) { const im = await png('gui/sprites/boss_bar/' + k + '.png'); if (im) this.gui['boss_' + k] = im; }
      DragonTex.ver = -1;
    } catch (e) { console.warn('dragon textures', e); }
    return res;
  };
})();

// ---------- end crystals ----------
class EndCrystal extends Entity {
  constructor(game, dim, x, y, z) {
    super(game, dim, x, y, z); this.type = 'end_crystal'; this.w = 2; this.h = 2; this.time = Math.floor(Math.random() * 100000);
    this.showBottom = true; this.beam = null; this.invulnerable = false; this.gravity = 0; this.stepHeight = 0;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.time++; this.age++;
    // EndCrystal.tick: in the End it keeps a fire burning under itself
    if (this.dim === 2 && !this.netProxy) { const d = this.dimObj; const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z); if (d.isLoaded(bx, bz) && !(d.getBlock(bx, by, bz) & ID_MASK) && BLOCKS[d.getBlock(bx, by - 1, bz) & ID_MASK].solid) d.setBlock(bx, by, bz, BID.fire); }
  }
  hurt(amount, attacker, kind) {
    if (this.removed || this.dead) return false;
    if (this.invulnerable) return false;
    this.removed = true;
    if (kind !== 'explosion') this.game.explode(this.dim, this.x, this.y, this.z, 6, null);
    DragonFight.onCrystalDestroyed(this.game, this, attacker && attacker.isPlayer ? attacker : null);
    return true;
  }
}
// pickable targets that are not mobs: crystals and the dragon's parts
(function () {
  const ln = Game.prototype.livingEntitiesNear;
  Game.prototype.livingEntitiesNear = function (dim, x, y, z, r) {
    const out = ln.call(this, dim, x, y, z, r);
    for (const e of this.entities) {
      if (e.removed || e.dim !== dim) continue;
      if (e.type === 'end_crystal') { if (Math.abs(e.x - x) < r + 1 && Math.abs(e.y + 1 - y) < r + 1 && Math.abs(e.z - z) < r + 1) out.push(e); }
      else if (e.type === 'ender_dragon' && !e.dead) for (const pp of e.partProxies()) if (Math.abs(pp.x - x) < r + pp.w / 2 && Math.abs(pp.y + pp.h / 2 - y) < r + pp.h / 2 && Math.abs(pp.z - z) < r + pp.w / 2) out.push(pp);
    }
    return out;
  };
  const re = Game.prototype.raycastEntity;
  Game.prototype.raycastEntity = function (maxD) {
    let best = re.call(this, maxD);
    const [ox, oy, oz] = this.eyePos(); const [dx, dy, dz] = this.lookDir();
    for (const e of this.entities) {
      if (e.removed || e.dim !== this.player.dim) continue;
      const list = e.type === 'end_crystal' ? [e] : e.type === 'ender_dragon' && !e.dead ? e.partProxies() : null; if (!list) continue;
      for (const t of list) { const b = t.aabb(); const h = this.rayBox(ox, oy, oz, dx, dy, dz, b); if (h && h.t <= maxD && (!best || h.t < best.t)) best = { e: t, t: h.t }; }
    }
    return best;
  };
})();

// ---------- the Ender Dragon ----------
// node graph (EnderDragon.findClosestNode): 12 nodes on a 60-block ring, 8 at 40 (+10 up), 4 at 20; adjacency bitmasks
const DRAGON_ADJ = [6146, 8197, 8202, 16404, 32808, 32848, 65696, 131392, 131712, 263424, 526848, 525313, 1581057, 3166214, 2138120, 6373424, 4358208, 12910976, 9044480, 9706496, 15216640, 13688832, 11763712, 8257536];
const DRAGON_PARTS = [['head', 1, 1], ['neck', 3, 3], ['body', 5, 3], ['tail1', 2, 2], ['tail2', 2, 2], ['tail3', 2, 2], ['wing1', 4, 2], ['wing2', 4, 2]];
class EnderDragon extends Entity {
  constructor(game, dim, x, y, z) {
    super(game, dim, x, y, z);
    this.type = 'ender_dragon'; this.mobType = 'ender_dragon'; this.isDragon = true; this.w = 16; this.h = 8; this.gravity = 0; this.stepHeight = 0;
    this.health = 200; this.maxHp = 200; this.yaw = Math.random() * 360; this.pyaw = this.yaw;
    this.positions = []; for (let i = 0; i < 64; i++) this.positions.push([this.yaw, y]); this.posPointer = 0;
    this.flapTime = 0; this.oFlapTime = 0; this.yRotA = 0; this.inWall = false; this.growlTime = 100; this.deathTime = 0; this.dragonDeath = 0;
    this.hurtTime = 0; this.invuln = 0; this.lastHurt = 0; this.sittingDamage = 0; this.nearestCrystal = null; this.nc = null;
    this.parts = {}; for (const [n, w, h] of DRAGON_PARTS) this.parts[n] = { name: n, w, h, x, y, z };
    this.phase = null; this.setPhase('holding_pattern');
  }
  // ---- helpers ----
  latency(i, partial) {
    if (this.health <= 0) partial = 0;
    partial = 1 - partial;
    const a = (this.posPointer - i) & 63, b = (this.posPointer - i - 1) & 63;
    const y0 = this.positions[a][0]; const y1 = wrapDeg(this.positions[b][0] - y0);
    return [y0 + y1 * partial, this.positions[a][1] + (this.positions[b][1] - this.positions[a][1]) * partial];
  }
  get sitting() { return this.phase && (this.phase.id === 'sitting_scanning' || this.phase.id === 'sitting_attacking' || this.phase.id === 'sitting_flaming'); }
  podiumTop() { return [0, DragonFight.portalY(this.game) + 4, 0]; } // heightmap at 0,0: above the bedrock pillar
  nodes() {
    if (this._nodes) return this._nodes;
    const out = []; const g = this.game; const E = EndGen.state(g.worldGen); const spikes = E.spikes;
    const top = (x, z) => { let h = EndGen.topAt(E, x, z); for (const s of spikes) if ((x - s.x) ** 2 + (z - s.z) ** 2 <= s.r * s.r + 1) h = Math.max(h, s.h + 1); const d = g.world.dims[2]; if (d.isLoaded(x, z)) h = Math.max(h, d.heightAt(x, z)); return h + 1; };
    for (let i = 0; i < 24; i++) {
      let j = 5, l, m;
      if (i < 12) { l = Math.floor(60 * Math.cos(2 * (-Math.PI + 0.2617994 * i))); m = Math.floor(60 * Math.sin(2 * (-Math.PI + 0.2617994 * i))); }
      else if (i < 20) { const k = i - 12; l = Math.floor(40 * Math.cos(2 * (-Math.PI + 0.3926991 * k))); m = Math.floor(40 * Math.sin(2 * (-Math.PI + 0.3926991 * k))); j += 10; }
      else { const k = i - 20; l = Math.floor(20 * Math.cos(2 * (-Math.PI + Math.PI / 4 * k))); m = Math.floor(20 * Math.sin(2 * (-Math.PI + Math.PI / 4 * k))); }
      out.push([l, Math.max(SEA_LEVEL + 10, top(l, m) + j), m]);
    }
    return (this._nodes = out);
  }
  closestNode(x, y, z) {
    const N = this.nodes(); if (x === undefined) { x = this.x; y = this.y; z = this.z; }
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const j = DragonFight.crystalsAlive(this.game) === 0 ? 12 : 0; let best = 0, bd = 10000;
    for (let k = j; k < 24; k++) { const n = N[k]; const d = (n[0] - fx) ** 2 + (n[1] - fy) ** 2 + (n[2] - fz) ** 2; if (d < bd) { bd = d; best = k; } }
    return best;
  }
  // EnderDragon.findPath: A* over the node graph (the outer ring only while crystals are alive... and the inner ring after)
  findPath(start, end, finalNode) {
    const N = this.nodes(); const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const j = DragonFight.crystalsAlive(this.game) === 0 ? 12 : 0;
    const g = new Array(24).fill(Infinity), from = new Array(24).fill(-1), closed = new Array(24).fill(false); const open = new Set([start]); g[start] = 0;
    let bestNode = start;
    while (open.size) {
      let cur = -1, cf = Infinity; for (const o of open) { const f = g[o] + dist(N[o], N[end]); if (f < cf) { cf = f; cur = o; } }
      open.delete(cur);
      if (cur === end) { bestNode = end; break; }
      if (dist(N[cur], N[end]) < dist(N[bestNode], N[end])) bestNode = cur;
      closed[cur] = true;
      for (let k = j; k < 24; k++) {
        if (!(DRAGON_ADJ[cur] & (1 << k)) || closed[k]) continue;
        const ng = g[cur] + dist(N[cur], N[k]);
        if (!open.has(k) || ng < g[k]) { from[k] = cur; g[k] = ng; open.add(k); }
      }
    }
    if (bestNode === start && start !== end) return null;
    const path = []; for (let n = bestNode; n !== -1; n = from[n]) path.unshift(N[n].slice());
    if (finalNode) path.push(finalNode);
    return { nodes: path, i: 0, done() { return this.i >= this.nodes.length; }, next() { return this.nodes[this.i]; }, advance() { this.i++; } };
  }
  players(range, pred) {
    const g = this.game; const out = [];
    for (const p of [g.player].concat(g.extraPlayers ? g.extraPlayers(2) : [])) if (p && p.dim === 2 && !p.dead && !p.spectator && !p.creative && (!pred || pred(p))) out.push(p);
    return out;
  }
  nearestPlayer(x, y, z, range, pred) {
    let best = null, bd = Infinity;
    for (const p of this.players(range, pred)) { const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < bd && (!range || d < range * range)) { bd = d; best = p; } }
    return best;
  }
  // ---- phases ----
  setPhase(id) {
    if (this.phase && this.phase.id === id) return;
    if (this.phase && this.phase.id === 'sitting_flaming' && this.phase.cloud) { this.phase.cloud.removed = true; }
    const prevFlame = this.phase && this.phase.flameCount;
    const P = { id, target: null, path: null };
    if (id === 'sitting_flaming') { P.flameTicks = 0; P.flameCount = (this._flameCount || 0) + 1; this._flameCount = P.flameCount; }
    if (id === 'sitting_scanning') P.scan = 0;
    if (id === 'sitting_attacking') P.t = 0;
    if (id === 'takeoff') P.first = true;
    if (id === 'charging_player') P.since = 0;
    if (id === 'strafe_player') P.charge = 0;
    if (id === 'dying') P.time = 0;
    this.phase = P;
  }
  flySpeed() { const id = this.phase.id; return id === 'landing' ? 1.5 : id === 'charging_player' || id === 'dying' ? 3 : 0.6; }
  turnSpeed() { const f = Math.hypot(this.vx, this.vz) + 1; const f1 = Math.min(f, 40); return this.phase.id === 'landing' ? f1 / f : 0.7 / f1 / f; }
  navigate(randomY) {
    const P = this.phase; if (!P.path || P.path.done()) return;
    const v = P.path.next(); P.path.advance();
    let y = v[1]; if (randomY) { y = v[1] + Math.random() * 20; }
    P.target = [v[0], y, v[2]];
  }
  ringTarget(P) {
    const i = this.closestNode(); let j = i;
    if (Math.floor(Math.random() * 8) === 0) { this._cw = !this._cw; j = i + 6; }
    if (this._cw) j++; else j--;
    if (DragonFight.crystalsAlive(this.game) > 0) { j %= 12; if (j < 0) j += 12; } else { j -= 12; j &= 7; j += 12; }
    P.path = this.findPath(i, j, null); if (P.path) P.path.advance();
  }
  phaseTick() {
    const P = this.phase; const g = this.game;
    const d2 = (t) => t ? (t[0] - this.x) ** 2 + (t[1] - this.y) ** 2 + (t[2] - this.z) ** 2 : 0;
    switch (P.id) {
      case 'holding_pattern': {
        const d = d2(P.target);
        if (!P.target || d < 100 || d > 22500) {
          if (P.path && P.path.done()) {
            const pt = this.podiumTop(); const n = DragonFight.crystalsAlive(g);
            if (Math.floor(Math.random() * (n + 3)) === 0) { this.setPhase('landing_approach'); return; }
            const pl = this.nearestPlayer(pt[0], pt[1], pt[2], 0);
            const dd = pl ? ((pl.x - pt[0]) ** 2 + (pl.y - pt[1]) ** 2 + (pl.z - pt[2]) ** 2) / 512 : 64;
            if (pl && (Math.floor(Math.random() * (Math.abs(dd) + 2)) === 0 || Math.floor(Math.random() * (n + 2)) === 0)) { this.strafe(pl); return; }
          }
          if (!P.path || P.path.done()) this.ringTarget(P);
          this.navigate(true);
        }
        break;
      }
      case 'strafe_player': {
        const t = P.player; if (!t || t.dead || t.dim !== 2) { this.setPhase('holding_pattern'); return; }
        if (P.path && P.path.done()) { const dx = t.x - this.x, dz = t.z - this.z; const d5 = Math.min(0.4 + Math.hypot(dx, dz) / 80 - 1, 10); P.target = [t.x, t.y + d5, t.z]; }
        const d = d2(P.target);
        if (!P.target || d < 100 || d > 22500) { if (!P.path || P.path.done()) this.ringTarget(P); this.navigate(true); }
        if ((t.x - this.x) ** 2 + (t.y - this.y) ** 2 + (t.z - this.z) ** 2 < 4096 && this.canSee(t)) {
          P.charge++;
          const a = [t.x - this.x, t.z - this.z]; const al = Math.hypot(a[0], a[1]) || 1; const b = [Math.sin(this.yaw * DEG), -Math.cos(this.yaw * DEG)];
          const ang = Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / al, -1, 1)) / DEG + 0.5;
          if (P.charge >= 5 && ang >= 0 && ang < 10) {
            const hd = this.parts.head; const vv = this.viewVector();
            const sx = hd.x - vv[0], sy = hd.y + hd.h / 2 + 0.5, sz = hd.z - vv[2];
            const dir = [t.x - sx, t.y + t.h / 2 - sy, t.z - sz]; const l = Math.hypot(...dir) || 1;
            g.sound.play('entity.ender_dragon.shoot', [this.x, this.y, this.z], 10, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
            g.addEntity(new DragonFireball(g, 2, sx, sy, sz, dir[0] / l, dir[1] / l, dir[2] / l, this));
            P.charge = 0; if (P.path) while (!P.path.done()) P.path.advance();
            this.setPhase('holding_pattern');
          }
        } else if (P.charge > 0) P.charge--;
        break;
      }
      case 'landing_approach': {
        const d = d2(P.target);
        if (!P.target || d < 100 || d > 22500) {
          if (!P.path || P.path.done()) {
            const i = this.closestNode(); const pt = this.podiumTop(); const pl = this.nearestPlayer(pt[0], pt[1], pt[2], 128);
            let j; if (pl) { const l = Math.hypot(pl.x, pl.z) || 1; j = this.closestNode(-pl.x / l * 40, 105, -pl.z / l * 40); } else j = this.closestNode(40, pt[1], 0);
            P.path = this.findPath(i, j, [pt[0], pt[1], pt[2]]); if (P.path) P.path.advance();
          }
          this.navigate(true);
          if (P.path && P.path.done()) this.setPhase('landing');
        }
        break;
      }
      case 'landing': {
        if (!P.target) { const pt = this.podiumTop(); P.target = [pt[0] + 0.5, pt[1], pt[2] + 0.5]; }
        if (d2(P.target) < 1) { this._flameCount = 0; this.setPhase('sitting_scanning'); }
        break;
      }
      case 'sitting_scanning': {
        P.scan++;
        const t = this.nearestPlayer(this.x, this.y, this.z, 20, (p) => Math.abs(p.y - this.y) <= 10);
        if (t) {
          if (P.scan > 25) this.setPhase('sitting_attacking');
          else {
            const a = [t.x - this.x, t.z - this.z]; const al = Math.hypot(...a) || 1; const b = [Math.sin(this.yaw * DEG), -Math.cos(this.yaw * DEG)];
            const f1 = Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / al, -1, 1)) / DEG + 0.5;
            if (f1 < 0 || f1 > 10) {
              const hd = this.parts.head; const d0 = t.x - hd.x, d1 = t.z - hd.z;
              const d = clamp(wrapDeg(180 - Math.atan2(d0, d1) / DEG - this.yaw), -100, 100);
              this.yRotA *= 0.8; let f2 = Math.hypot(d0, d1) + 1; const f3 = f2; if (f2 > 40) f2 = 40;
              this.yRotA += d * (0.7 / f2 / f3); this.yaw += this.yRotA;
            }
          }
        } else if (P.scan >= 100) {
          const c = this.nearestPlayer(this.x, this.y, this.z, 150);
          this.setPhase('takeoff');
          if (c) { this.setPhase('charging_player'); this.phase.target = [c.x, c.y, c.z]; }
        }
        break;
      }
      case 'sitting_attacking': if (P.t++ >= 40) this.setPhase('sitting_flaming'); break;
      case 'sitting_flaming': {
        P.flameTicks++;
        if (P.flameTicks >= 200) { if (P.flameCount >= 4) this.setPhase('takeoff'); else this.setPhase('sitting_scanning'); }
        else if (P.flameTicks === 10) {
          const hd = this.parts.head; const v = [hd.x - this.x, hd.z - this.z]; const l = Math.hypot(...v) || 1;
          const x = hd.x + v[0] / l * 2.5, z = hd.z + v[1] / l * 2.5; const y0 = hd.y + hd.h / 2; let y = y0; const dim = this.dimObj;
          while (!(dim.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) & ID_MASK)) { y--; if (y < 0) { y = y0; break; } }
          y = Math.floor(y) + 1;
          P.cloud = g.addEntity(new AreaCloud(g, 2, x, y, z, 5, 200, 0, this, 0));
        }
        break;
      }
      case 'takeoff': {
        if (!P.first && P.path) { const pt = this.podiumTop(); if ((pt[0] + 0.5 - this.x) ** 2 + (pt[1] + 0.5 - this.y) ** 2 + (pt[2] + 0.5 - this.z) ** 2 >= 100) this.setPhase('holding_pattern'); }
        else {
          P.first = false; const i = this.closestNode(); const v = this.viewVector(); let j = this.closestNode(-v[0] * 40, 105, -v[2] * 40);
          if (DragonFight.crystalsAlive(g) > 0) { j %= 12; if (j < 0) j += 12; } else { j -= 12; j &= 7; j += 12; }
          P.path = this.findPath(i, j, null);
          if (P.path) { P.path.advance(); this.navigate(true); }
        }
        break;
      }
      case 'charging_player': {
        if (!P.target) { this.setPhase('holding_pattern'); return; }
        if (P.since > 0 && P.since++ >= 10) { this.setPhase('holding_pattern'); return; }
        const d = d2(P.target); if (d < 100 || d > 22500) P.since++;
        break;
      }
      case 'dying': {
        P.time++;
        if (!P.target) { const pt = this.podiumTop(); P.target = [pt[0] + 0.5, pt[1], pt[2] + 0.5]; }
        const d = d2(P.target);
        if (d >= 100 && d <= 22500) this.health = 1; else this.health = 0;
        break;
      }
    }
  }
  strafe(p) { this.setPhase('strafe_player'); const P = this.phase; P.player = p;
    const i = this.closestNode(), j = this.closestNode(p.x, p.y, p.z); const k = Math.floor(p.x), l = Math.floor(p.z);
    const d3 = Math.min(0.4 + Math.hypot(k - this.x, l - this.z) / 80 - 1, 10);
    P.path = this.findPath(i, j, [k, Math.floor(p.y + d3), l]); if (P.path) { P.path.advance(); this.navigate(true); } }
  viewVector() { const cp = Math.cos(this.pitch || 0); return [-Math.sin(this.yaw * DEG) * cp, -Math.sin(this.pitch || 0), Math.cos(this.yaw * DEG) * cp]; }
  canSee(t) {
    const dim = this.dimObj; const hd = this.parts.head; const sx = hd.x, sy = hd.y + 0.5, sz = hd.z; const ex = t.x, ey = t.y + (t.eyeHeight ? t.eyeHeight() : 1.6), ez = t.z;
    const n = Math.ceil(Math.hypot(ex - sx, ey - sy, ez - sz)); for (let i = 1; i < n; i++) { const f = i / n; if (B_FULL[dim.getBlock(Math.floor(sx + (ex - sx) * f), Math.floor(sy + (ey - sy) * f), Math.floor(sz + (ez - sz) * f)) & ID_MASK]) return false; }
    return true;
  }
  // ---- tick (EnderDragon.aiStep) ----
  tick() {
    const g = this.game; this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.age++;
    if (this.hurtTime > 0) this.hurtTime--; if (this.invuln > 0) this.invuln--;
    this.oFlapTime = this.flapTime;
    if (this.health <= 0) { this.tickDeath(); return; }
    this.checkCrystals();
    let f9 = 0.2 / (Math.hypot(this.vx, this.vz) * 10 + 1); f9 *= Math.pow(2, this.vy);
    if (this.sitting) this.flapTime += 0.1; else if (this.inWall) this.flapTime += f9 * 0.5; else this.flapTime += f9;
    this.yaw = wrapDeg(this.yaw);
    if (++this.posPointer === 64) this.posPointer = 0;
    this.positions[this.posPointer] = [this.yaw, this.y];
    const ph = this.phase; this.phaseTick(); if (this.phase !== ph) this.phaseTick();
    const P = this.phase; const t = P.id === 'holding_pattern' || P.id === 'strafe_player' || P.id === 'landing_approach' || P.id === 'landing' || P.id === 'takeoff' || P.id === 'charging_player' || P.id === 'dying' ? P.target : null;
    if (t) {
      const d0 = t[0] - this.x; let d1 = t[1] - this.y; const d2 = t[2] - this.z; const d3 = d0 * d0 + d1 * d1 + d2 * d2;
      const f6 = this.flySpeed(); const d4 = Math.hypot(d0, d2);
      if (d4 > 0) d1 = clamp(d1 / d4, -f6, f6);
      this.vy += d1 * 0.01;
      this.yaw = wrapDeg(this.yaw);
      const tl = Math.hypot(d0, t[1] - this.y, d2) || 1; const v31 = [d0 / tl, (t[1] - this.y) / tl, d2 / tl];
      let v32 = [Math.sin(this.yaw * DEG), this.vy, -Math.cos(this.yaw * DEG)]; const l2 = Math.hypot(...v32) || 1; v32 = v32.map(q => q / l2);
      const f = Math.max((v32[0] * v31[0] + v32[1] * v31[1] + v32[2] * v31[2] + 0.5) / 1.5, 0);
      if (Math.abs(d0) > 1e-5 || Math.abs(d2) > 1e-5) {
        const f1 = clamp(wrapDeg(180 - Math.atan2(d0, d2) / DEG - this.yaw), -50, 50);
        this.yRotA *= 0.8; this.yRotA += f1 * this.turnSpeed(); this.yaw += this.yRotA * 0.1;
      }
      const f19 = 2 / (d3 + 1); const sp = 0.06 * (f * f19 + (1 - f19));
      this.vx += Math.sin(this.yaw * DEG) * sp; this.vz += -Math.cos(this.yaw * DEG) * sp;
      const k = this.inWall ? 0.8 : 1; this.x += this.vx * k; this.y += this.vy * k; this.z += this.vz * k;
      const ml = Math.hypot(this.vx, this.vy, this.vz) || 1; const dot = (this.vx * v32[0] + this.vy * v32[1] + this.vz * v32[2]) / ml;
      const d5 = 0.8 + 0.15 * (dot + 1) / 2; this.vx *= d5; this.vz *= d5; this.vy *= 0.91;
    }
    this.updateParts();
    if (this.hurtTime === 0) {
      for (const w of [this.parts.wing1, this.parts.wing2]) this.knockBack(this.entitiesIn([w.x - w.w / 2 - 4, w.y - 4, w.z - w.w / 2 - 4, w.x + w.w / 2 + 4, w.y + w.h, w.z + w.w / 2 + 4]));
      for (const q of [this.parts.head, this.parts.neck]) this.bite(this.entitiesIn([q.x - q.w / 2 - 1, q.y - 1, q.z - q.w / 2 - 1, q.x + q.w / 2 + 1, q.y + q.h + 1, q.z + q.w / 2 + 1]));
    }
    this.inWall = this.checkWalls(this.parts.head) | this.checkWalls(this.parts.neck) | this.checkWalls(this.parts.body);
    this.sounds();
  }
  updateParts() {
    const f10 = (this.latency(5, 1)[1] - this.latency(10, 1)[1]) * 10 * DEG; const f11 = Math.cos(f10), f12 = Math.sin(f10);
    const f13 = this.yaw * DEG; const f3 = Math.sin(f13), f14 = Math.cos(f13);
    const P = this.parts; const set = (p, ox, oy, oz) => { p.x = this.x + ox; p.y = this.y + oy; p.z = this.z + oz; };
    set(P.body, f3 * 0.5, 0, -f14 * 0.5); set(P.wing1, f14 * 4.5, 2, f3 * 4.5); set(P.wing2, f14 * -4.5, 2, f3 * -4.5);
    const f4 = Math.sin(this.yaw * DEG - this.yRotA * 0.01), f15 = Math.cos(this.yaw * DEG - this.yRotA * 0.01);
    const f5 = this.sitting ? -1 : this.latency(5, 1)[1] - this.latency(0, 1)[1];
    set(P.head, f4 * 6.5 * f11, f5 + f12 * 6.5, -f15 * 6.5 * f11); set(P.neck, f4 * 5.5 * f11, f5 + f12 * 5.5, -f15 * 5.5 * f11);
    const a = this.latency(5, 1);
    for (let k = 0; k < 3; k++) {
      const b = this.latency(12 + k * 2, 1); const f16 = this.yaw * DEG + wrapDeg(b[0] - a[0]) * DEG; const f18 = Math.sin(f16), f20 = Math.cos(f16); const f22 = (k + 1) * 2;
      set(P['tail' + (k + 1)], -(f3 * 1.5 + f18 * f22) * f11, b[1] - a[1] - (f22 + 1.5) * f12 + 1.5, (f14 * 1.5 + f20 * f22) * f11);
    }
  }
  entitiesIn(bb) {
    const g = this.game; const out = [];
    for (const p of [g.player].concat(g.extraPlayers ? g.extraPlayers(2) : [])) if (p && p.dim === 2 && !p.dead && !p.creative && !p.spectator && p.intersects(bb)) out.push(p);
    for (const e of g.entities) if (e.isMob && !e.dead && e.dim === 2 && e.intersects(bb)) out.push(e);
    return out;
  }
  knockBack(list) {
    const b = this.parts.body;
    for (const e of list) {
      const d2 = e.x - b.x, d3 = e.z - b.z; const d4 = Math.max(d2 * d2 + d3 * d3, 0.1);
      e.vx += d2 / d4 * 4; e.vy += 0.2; e.vz += d3 / d4 * 4;
      const tc = this.game.world.tickCount; if (!this.sitting && (e._dragonHit || -10) < tc - 2) { e._dragonHit = tc; this.hurtEnt(e, 5); }
    }
  }
  bite(list) { for (const e of list) this.hurtEnt(e, 10); }
  hurtEnt(e, amount) { if (e.isPlayer) e.hurt(diffScaled(this.game, amount), 'mob', false, this); else e.hurt(amount, this, 'mob'); }
  // EnderDragon.checkWalls: breaks everything it flies through except the dragon_immune blocks
  checkWalls(p) {
    const dim = this.dimObj; const g = this.game; let blocked = false, broke = false;
    const x0 = Math.floor(p.x - p.w / 2), x1 = Math.floor(p.x + p.w / 2), y0 = Math.floor(p.y), y1 = Math.floor(p.y + p.h), z0 = Math.floor(p.z - p.w / 2), z1 = Math.floor(p.z + p.w / 2);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id || id === BID.fire || BLOCKS[id].light > 0 && !B_SOLID[id]) continue;
      if (g.world.rules.mob_griefing && !DRAGON_IMMUNE.has(id)) { dim.setBlock(x, y, z, 0); broke = true; } else blocked = true;
    }
    if (broke) g.sound.play('entity.generic.explode', [p.x, p.y, p.z], 0.6, 1.2, 'hostile');
    return blocked;
  }
  checkCrystals() {
    if (this.nearestCrystal) { if (this.nearestCrystal.removed) this.nearestCrystal = null; else if (this.age % 10 === 0 && this.health < this.maxHp) this.health = Math.min(this.maxHp, this.health + 1); }
    if (Math.floor(Math.random() * 10) === 0) {
      let best = null, bd = Infinity;
      for (const e of this.game.entities) if (e.type === 'end_crystal' && !e.removed && e.dim === 2 && Math.abs(e.x - this.x) < 40 && Math.abs(e.y - this.y) < 36 && Math.abs(e.z - this.z) < 40) { const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2 + (e.z - this.z) ** 2; if (d < bd) { bd = d; best = e; } }
      this.nearestCrystal = best;
    }
    this.nc = this.nearestCrystal ? this.nearestCrystal.eid : null;
  }
  sounds() {
    const g = this.game; const f = Math.cos(this.flapTime * Math.PI * 2), f1 = Math.cos(this.oFlapTime * Math.PI * 2);
    if (f1 <= -0.3 && f >= -0.3) g.sound.play('entity.ender_dragon.flap', [this.x, this.y, this.z], 5, 0.8 + Math.random() * 0.3, 'hostile');
    if (!this.sitting && --this.growlTime < 0) { g.sound.play('entity.ender_dragon.growl', [this.x, this.y, this.z], 2.5, 0.8 + Math.random() * 0.3, 'hostile'); this.growlTime = 200 + Math.floor(Math.random() * 200); }
    if (this.phase.id === 'sitting_attacking' && this.age % 5 === 0) g.sound.play('entity.ender_dragon.growl', [this.x, this.y, this.z], 2.5, 0.8 + Math.random() * 0.3, 'hostile');
    if (this.phase.id === 'sitting_flaming' || this.phase.id === 'landing') { const hd = this.parts.head; for (let i = 0; i < 4; i++) g.particles.colored(2, hd.x + (Math.random() - 0.5) * 2, hd.y + Math.random(), hd.z + (Math.random() - 0.5) * 2, 0xc040d0, 1, 0.2, 0.05, 20, 0); }
  }
  // the client side of the animation (multiplayer proxies): keep the latency buffer and the wing beat going
  clientTick() {
    this.oFlapTime = this.flapTime; const dv = Math.hypot(this.x - this.px, this.z - this.pz);
    let f9 = 0.2 / (dv * 10 + 1); f9 *= Math.pow(2, this.y - this.py); this.flapTime += this.sitting ? 0.1 : f9;
    if (++this.posPointer === 64) this.posPointer = 0; this.positions[this.posPointer] = [this.yaw, this.y];
    if (this.health > 0) this.updateParts(); if (this.health > 0) this.sounds();
    if (this.health <= 0) this.deathTime++;
  }
  tickDeath() {
    const g = this.game; this.deathTime++;
    if (this.deathTime >= 180 && this.deathTime <= 200) g.particles.colored(2, this.x + (Math.random() - 0.5) * 8, this.y + 2 + (Math.random() - 0.5) * 4, this.z + (Math.random() - 0.5) * 8, 0xffffff, 8, 2, 0.1, 10);
    const i = DragonFight.st(g).prev ? 500 : 12000;
    if (this.deathTime > 150 && this.deathTime % 5 === 0 && g.world.rules.mob_drops) g.spawnXP(2, this.x, this.y, this.z, Math.floor(i * 0.08));
    if (this.deathTime === 1) g.sound.play('entity.ender_dragon.death', null, 1, 1, 'hostile');
    this.y += 0.1;
    if (this.deathTime === 200) { if (g.world.rules.mob_drops) g.spawnXP(2, this.x, this.y, this.z, Math.floor(i * 0.2)); DragonFight.setKilled(g, this); this.removed = true; }
  }
  // ---- damage (EnderDragon.hurt with a part) ----
  hurt(amount, attacker, kind) { return this.hurtPart(this.parts.head, amount, attacker, kind); }
  hurtPart(part, amount, attacker, kind) {
    if (this.health <= 0 || this.phase.id === 'dying') return false;
    if (this.sitting && kind === 'arrow') return false; // AbstractDragonSittingPhase.onHurt: arrows are deflected
    if (part !== this.parts.head) amount = amount / 4 + Math.min(amount, 1);
    if (amount < 0.01) return false;
    const byPlayer = attacker && attacker.isPlayer;
    if (!(byPlayer || kind === 'explosion' || kind === 'kill')) return true;
    if (this.invuln > 10) { if (amount <= this.lastHurt) return false; const d = amount - this.lastHurt; this.lastHurt = amount; amount = d; } else { this.lastHurt = amount; this.invuln = 20; this.hurtTime = 10; }
    const f = this.health; this.health -= amount;
    this.game.sound.play('entity.ender_dragon.hurt', [this.x, this.y, this.z], 5, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
    if (this.health <= 0 && !this.sitting) { this.health = 1; this.setPhase('dying'); }
    if (this.sitting) { this.sittingDamage += f - Math.max(0, this.health); if (this.sittingDamage > 0.25 * this.maxHp) { this.sittingDamage = 0; this.setPhase('takeoff'); } }
    if (this.health <= 0) this.health = 0;
    return true;
  }
  onCrystalDestroyed(c, player) {
    if (c === this.nearestCrystal) this.hurtPart(this.parts.head, 10, player || { isPlayer: false }, 'explosion');
    if (this.phase.id === 'holding_pattern' && player && !player.dead && !player.creative) this.strafe(player);
  }
  partProxies() {
    if (!this._pp) this._pp = DRAGON_PARTS.map(([n]) => new DragonPartProxy(this, n));
    return this._pp;
  }
}
const DRAGON_IMMUNE = new Set(['barrier', 'bedrock', 'end_portal', 'end_portal_frame', 'end_gateway', 'command_block', 'structure_block', 'obsidian', 'crying_obsidian', 'end_stone', 'iron_bars', 'respawn_anchor', 'reinforced_deepslate', 'moving_piston', 'jigsaw'].filter(n => BID[n] !== undefined).map(n => BID[n]));
class DragonPartProxy {
  constructor(d, name) { this.dragon = d; this.name = name; this.vx = 0; this.vy = 0; this.vz = 0; this.isDragonPart = true; this.type = 'dragon_part'; this.mobType = 'ender_dragon'; }
  get part() { return this.dragon.parts[this.name]; }
  get x() { return this.part.x; } get y() { return this.part.y; } get z() { return this.part.z; }
  get w() { return this.part.w; } get h() { return this.part.h; } get dim() { return this.dragon.dim; } get dead() { return this.dragon.dead || this.dragon.health <= 0; }
  get netProxy() { return this.dragon.netProxy; } get netId() { return this.dragon.netId; }
  eyeHeight() { return this.h / 2; }
  aabb() { const p = this.part; return [p.x - p.w / 2, p.y, p.z - p.w / 2, p.x + p.w / 2, p.y + p.h, p.z + p.w / 2]; }
  intersects(bb2) { const bb = this.aabb(); return bb[0] < bb2[3] && bb[3] > bb2[0] && bb[1] < bb2[4] && bb[4] > bb2[1] && bb[2] < bb2[5] && bb[5] > bb2[2]; }
  hurt(amount, attacker, kind) {
    const d = this.dragon;
    if (d.netProxy) { if (this.name !== 'head') amount = amount / 4 + Math.min(amount, 1); return d.hurt(amount, attacker, kind); } // the host treats the forwarded hit as a head hit
    return d.hurtPart(this.part, amount, attacker, kind);
  }
}

// ---------- dragon fireballs and breath clouds ----------
class DragonFireball extends Entity {
  constructor(game, dim, x, y, z, dx, dy, dz, owner) { super(game, dim, x, y, z); this.type = 'dragon_fireball'; this.w = this.h = 1; this.vx = dx * 0.1; this.vy = dy * 0.1; this.vz = dz * 0.1; this.owner = owner; this.gravity = 0; this.stepHeight = 0; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 600 || this.y < -64) { this.removed = true; return; }
    const dim = this.dimObj; const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.25));
    for (let i = 0; i < n; i++) {
      this.x += this.vx / n; this.y += this.vy / n; this.z += this.vz / n;
      if (B_SOLID[dim.getBlock(Math.floor(this.x), Math.floor(this.y + 0.5), Math.floor(this.z)) & ID_MASK]) { this.impact(); return; }
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 1.5)) { if (e === this.owner || e.isDragonPart || e.type === 'end_crystal') continue; const bb = e.aabb(); if (this.x > bb[0] - 0.5 && this.x < bb[3] + 0.5 && this.y + 0.5 > bb[1] && this.y < bb[4] && this.z > bb[2] - 0.5 && this.z < bb[5] + 0.5) { this.impact(); return; } }
    }
    const l = Math.hypot(this.vx, this.vy, this.vz) || 1; this.vx = (this.vx + this.vx / l * 0.1) * 0.95; this.vy = (this.vy + this.vy / l * 0.1) * 0.95; this.vz = (this.vz + this.vz / l * 0.1) * 0.95;
    if (this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y + 0.5, this.z, 0xc050d0, 1, 0.2, 0.01, 16, 0);
  }
  // DragonFireball.onHit: a 3-block breath cloud growing to 7 over 30 s, moved onto a nearby living thing
  impact() {
    const g = this.game; this.removed = true; let x = this.x, y = this.y, z = this.z;
    for (const e of g.livingEntitiesNear(this.dim, x, y, z, 4)) { if (e.isDragonPart || e.type === 'end_crystal') continue; if ((e.x - x) ** 2 + (e.y - y) ** 2 + (e.z - z) ** 2 < 16) { x = e.x; y = e.y; z = e.z; break; } }
    g.addEntity(new AreaCloud(g, this.dim, x, y, z, 3, 600, (7 - 3) / 600, this.owner, 20));
    g.sound.play('entity.dragon_fireball.explode', [x, y, z], 1, Math.random() * 0.1 + 0.9, 'hostile');
  }
}
class AreaCloud extends Entity {
  constructor(game, dim, x, y, z, radius, duration, perTick, owner, wait) { super(game, dim, x, y, z); this.type = 'area_cloud'; this.radius = radius; this.duration = duration; this.perTick = perTick; this.owner = owner; this.wait = wait; this.gravity = 0; this.w = radius * 2; this.h = 0.5; this.victims = {}; this.dragonBreath = true; }
  tick() {
    this.age++; const g = this.game;
    if (this.age >= this.wait + this.duration) { this.removed = true; return; }
    const waiting = this.age < this.wait;
    if (!waiting) { this.radius += this.perTick; if (this.radius < 0.5) { this.removed = true; return; } }
    const n = waiting ? 2 : Math.ceil(Math.PI * this.radius * this.radius * 0.6);
    for (let i = 0; i < Math.min(n, 40); i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.radius; g.particles.colored(this.dim, this.x + Math.cos(a) * r, this.y + 0.1, this.z + Math.sin(a) * r, Math.random() < 0.5 ? 0xb040c8 : 0xe080f0, 1, 0.05, 0.01, 18, -0.0005); }
    if (waiting || this.age % 5 !== 0) return;
    for (const e of g.livingEntitiesNear(this.dim, this.x, this.y, this.z, this.radius + 1)) {
      if (e.isDragonPart || e.type === 'end_crystal' || e === this.owner) continue;
      const k = e.isPlayer ? 'p' + (e.netId || e.name || 'local') : e.eid; if ((this.victims[k] || -1) > this.age) continue;
      if ((e.x - this.x) ** 2 + (e.z - this.z) ** 2 > this.radius * this.radius) continue;
      const bb = e.aabb(); if (bb[1] > this.y + 0.5 || bb[4] < this.y) continue;
      this.victims[k] = this.age + 20;
      if (e.isPlayer) e.hurt(6, 'magic', true, this.owner); else if (e.isMob && !isUndead(e)) e.hurt(6, this.owner, 'magic');
    }
  }
}

// ---------- the fight (EndDragonFight) ----------
const DragonFight = {
  st(g) {
    const m = g.world.meta; if (m.endFight) return m.endFight;
    const r = RNG(hash32(g.worldGen.s >>> 0, 0x47415445, 0, 0)); const gw = []; for (let i = 0; i < 20; i++) gw.push(i);
    for (let i = gw.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = gw[i]; gw[i] = gw[j]; gw[j] = t; }
    return (m.endFight = { killed: false, prev: false, gateways: gw, dragon: null, pending: [], respawn: null });
  },
  dragon(g) { return g.entities.find(e => e.type === 'ender_dragon' && !e.removed && e.dim === 2) || null; },
  portalY(g) { return EndGen.podiumY(EndGen.state(g.worldGen)); },
  crystalsAlive(g) { if (!g._crystalCount || g.world.tickCount - g._crystalCount.t >= 100) { const sp = EndGen.state(g.worldGen).spikes; let n = 0; for (const e of g.entities) if (e.type === 'end_crystal' && !e.removed && e.dim === 2 && sp.some(s => Math.abs(e.x - s.x - 0.5) < 2 && Math.abs(e.z - s.z - 0.5) < 2)) n++; g._crystalCount = { t: g.world.tickCount, n }; } return g._crystalCount.n; },
  nearArena(p) { return p && p.dim === 2 && !p.dead && (p.x ** 2 + (p.y - 128) ** 2 + p.z ** 2) < 192 * 192; },
  barVisible(g) { const d = this.dragon(g); return !!(d && d.health > 0 && this.nearArena(g.player)); },
  fogActive(g) { return this.barVisible(g); },
  // blocks placed into chunks that may not be loaded yet (the exit portal, gateways, rebuilt spikes)
  put(g, x, y, z, v, be) {
    const d = g.world.dims[2];
    if (d.isLoaded(x, z)) { d.setBlock(x, y, z, v); if (be) d.setBE(x, y, z, be); return; }
    this.st(g).pending.push([x, y, z, BLOCKS[v & ID_MASK].name, v >>> META_SHIFT, be || null]);
  },
  flush(g) {
    const st = this.st(g); if (!st.pending.length) return; const d = g.world.dims[2]; const keep = [];
    for (const q of st.pending) { if (d.isLoaded(q[0], q[2]) && BID[q[3]] !== undefined) { d.setBlock(q[0], q[1], q[2], mkb(BID[q[3]], q[4])); if (q[5]) d.setBE(q[0], q[1], q[2], q[5]); } else keep.push(q); }
    st.pending = keep;
  },
  arenaLoaded(g) { const d = g.world.dims[2]; for (const [x, z] of [[0, 0], [-16, -16], [16, 16], [-16, 16], [16, -16]]) if (!d.isLoaded(x, z)) return false; return true; },
  tick(g) {
    if (typeof Net !== 'undefined' && Net.isClient) return;
    if (g.dim.id !== 2 && !(g.extraPlayers && g.extraPlayers(2).length)) return;
    const st = this.st(g); this.flush(g);
    const anyNear = this.nearArena(g.player) || (g.extraPlayers && g.extraPlayers(2).some(p => this.nearArena(p)));
    if (!anyNear) return;
    if (st.respawn) { this.respawnTick(g, st); return; }
    if (!st.killed && !this.dragon(g) && this.arenaLoaded(g)) {
      const s = st.dragon; const d = new EnderDragon(g, 2, s ? s.x : 0, s ? s.y : 128, s ? s.z : 0);
      if (s) { d.health = s.hp; d.yaw = s.yaw || 0; for (const q of d.positions) { q[0] = d.yaw; q[1] = d.y; } }
      g.addEntity(d);
    }
  },
  save(g) { const st = this.st(g); const d = this.dragon(g); if (d && d.health > 0) st.dragon = { x: d.x, y: d.y, z: d.z, hp: d.health, yaw: d.yaw }; else if (st.killed) st.dragon = null; },
  onCrystalDestroyed(g, c, player) {
    const st = this.st(g);
    if (st.respawn && st.respawn.crystals.includes(c.eid)) { st.respawn = null; this.spawnExitPortal(g, true); return; } // EndDragonFight.onCrystalDestroyed: a broken respawn crystal cancels the respawn
    g._crystalCount = null;
    const d = this.dragon(g); if (d) d.onCrystalDestroyed(c, player);
  },
  spawnExitPortal(g, active) { const oy = this.portalY(g); EndGen.podium(oy, active, (x, y, z, v) => this.put(g, x, y, z, v)); },
  setKilled(g, d) {
    const st = this.st(g);
    this.spawnExitPortal(g, true);
    this.spawnNewGateway(g);
    if (!st.prev) this.put(g, 0, this.portalY(g) + 4, 0, BID.dragon_egg);
    st.prev = true; st.killed = true; st.dragon = null;
  },
  // EndDragonFight.spawnNewGateway: the next of 20 gateway spots on a 96-block ring at y 75
  spawnNewGateway(g) {
    const st = this.st(g); if (!st.gateways.length) return;
    const i = st.gateways.pop(); const x = Math.floor(96 * Math.cos(2 * (-Math.PI + 0.15707963267948966 * i))), z = Math.floor(96 * Math.sin(2 * (-Math.PI + 0.15707963267948966 * i)));
    (st.spawnedGateways || (st.spawnedGateways = [])).push([x, 75, z]);
    EndGen.gateway(x, 75, z, (a, b, c, v) => this.put(g, a, b, c, v, a === x && b === 75 && c === z ? { type: 'end_gateway', x, y: 75, z, age: 0 } : null));
    g.sound.play('block.end_gateway.spawn', [x + 0.5, 75.5, z + 0.5], 4, 1, 'block');
  },
  // EndDragonFight.tryRespawn: four crystals on the exit portal rim, 3 blocks out from the pillar
  tryRespawn(g) {
    const st = this.st(g); if (!st.killed || st.respawn || this.dragon(g)) return;
    const oy = this.portalY(g); const found = [];
    for (const [dx, dz] of [[0, -3], [0, 3], [-3, 0], [3, 0]]) {
      const c = g.entities.find(e => e.type === 'end_crystal' && !e.removed && e.dim === 2 && Math.abs(e.x - (dx + 0.5)) < 1 && Math.abs(e.z - (dz + 0.5)) < 1 && Math.abs(e.y - (oy + 1)) < 1.5);
      if (!c) return; found.push(c);
    }
    st.respawn = { stage: 'start', time: 0, crystals: found.map(c => c.eid) };
    this.spawnExitPortal(g, false);
  },
  respawnTick(g, st) {
    const R = st.respawn; const crystals = R.crystals.map(id => g.entities.find(e => e.eid === id && !e.removed)).filter(Boolean);
    const sp = EndGen.state(g.worldGen).spikes; const t = R.time++;
    const beam = (b) => { for (const c of crystals) c.beam = b; };
    const sound = () => g.sound.play('entity.ender_dragon.growl', [0, 128, 0], 1, 1, 'hostile');
    if (R.stage === 'start') { beam([0, 128, 0]); R.stage = 'preparing'; R.time = 0; }
    else if (R.stage === 'preparing') { if (t < 100) { if (t === 0 || t === 50 || t === 51 || t === 52 || t >= 95) sound(); } else { R.stage = 'pillars'; R.time = 0; } }
    else if (R.stage === 'pillars') {
      const j = Math.floor(t / 40);
      if (t % 40 === 0 || t % 40 === 39) {
        if (j < sp.length) {
          const s = sp[j];
          if (t % 40 === 0) beam([s.x, s.h + 1, s.z]);
          else {
            for (let x = s.x - 10; x <= s.x + 10; x++) for (let y = s.h - 10; y <= s.h + 10; y++) for (let z = s.z - 10; z <= s.z + 10; z++) this.put(g, x, y, z, 0);
            g.explode(2, s.x + 0.5, s.h, s.z + 0.5, 5, null);
            EndGen.spike(s, (x, y, z, v) => this.put(g, x, y, z, v));
            const c = new EndCrystal(g, 2, s.x + 0.5, s.h + 1, s.z + 0.5); c.invulnerable = true; c.beam = [0, 128, 0]; g.addEntity(c);
          }
        } else if (t % 40 === 0) { R.stage = 'dragon'; R.time = 0; }
      }
    } else if (R.stage === 'dragon') {
      if (t >= 100) {
        for (const e of g.entities) if (e.type === 'end_crystal' && e.invulnerable) { e.invulnerable = false; e.beam = null; }
        for (const c of crystals) { c.beam = null; c.removed = true; g.explode(2, c.x, c.y, c.z, 6, null, false); }
        st.respawn = null; st.killed = false; st.dragon = null; g._crystalCount = null;
        g.addEntity(new EnderDragon(g, 2, 0, 128, 0));
      } else if (t >= 80 || (t > 0 && t < 5)) sound();
      else if (t === 0) beam([0, 128, 0]);
    }
  },
};
GenSpawns.handlers.end_crystal = (g, dim, be) => { const c = new EndCrystal(g, dim.id, be.ex, be.ey, be.ez); c.showBottom = be.showBottom !== false; g.addEntity(c); };

(function () {
  const G = Game.prototype;
  const tk = G.tick; G.tick = function () { const r = tk.apply(this, arguments); if (this.world && this.player) DragonFight.tick(this); return r; };
  const wm = G.worldMeta; G.worldMeta = function () { if (this.world && this.world.meta.endFight) DragonFight.save(this); return wm.apply(this, arguments); };
  // the dragon belongs to the fight, not to a chunk: it is never put away with the chunk it is over
  const cce = G.collectChunkEntities; G.collectChunkEntities = function (d, c) { const keep = this.entities.filter(e => e.type === 'ender_dragon' && !e.removed); const r = cce.call(this, d, c); for (const e of keep) e.removed = false; return r; };
  const ser = G.serializeEntity; G.serializeEntity = function (e) { if (e.type === 'end_crystal') return { t: 'end_crystal', x: e.x, y: e.y, z: e.z, sb: e.showBottom ? 1 : 0, bt: e.beam || undefined }; return ser.call(this, e); };
  const sse = G.spawnSavedEntities; G.spawnSavedEntities = function (d, list) { const rest = []; for (const s of list) { if (s && s.t === 'end_crystal') { const c = new EndCrystal(this, d.id, s.x, s.y, s.z); c.showBottom = !!s.sb; c.beam = s.bt || null; this.addEntity(c); } else rest.push(s); } return sse.call(this, d, rest); };
  // end crystals: placed on obsidian or bedrock with room above; four on the exit portal rim respawn the dragon
  const ui = G.useItem;
  G.useItem = function (stack, hit, hand) {
    const p = this.player;
    if (stack.id === 'end_crystal' && hit) {
      const id = hit.v & ID_MASK; if (id !== BID.obsidian && id !== BID.bedrock) return false;
      const x = hit.x, y = hit.y + 1, z = hit.z; if (this.dim.getBlock(x, y, z) & ID_MASK) return false;
      const bb = [x, y, z, x + 1, y + 2, z + 1]; if (this.entitiesInBox(this.dim, ...bb).length || this.entities.some(e => e.type === 'end_crystal' && !e.removed && e.dim === this.dim.id && e.intersects(bb))) return false;
      const c = new EndCrystal(this, this.dim.id, x + 0.5, y, z + 0.5); c.showBottom = false; this.addEntity(c);
      this.consumeHeld(1, hand); this.swingHand();
      if (this.dim.id === 2) DragonFight.tryRespawn(this);
      return true;
    }
    if (stack.id === 'glass_bottle') { // BottleItem.use: dragon's breath from a cloud the dragon made
      const cl = this.entities.find(e => e.type === 'area_cloud' && !e.removed && e.dim === p.dim && e.dragonBreath && Math.abs(e.x - p.x) < e.radius + 2.3 && Math.abs(e.y - p.y) < 3 && Math.abs(e.z - p.z) < e.radius + 2.3);
      if (cl) { cl.radius -= 0.5; this.sound.play('item.bottle.fill_dragonbreath', [p.x, p.y + 1, p.z], 1, 1, 'neutral'); this.consumeHeld(1, hand); const b = makeStack('dragon_breath', 1); if (p.give(b) > 0) this.throwItem(b); return true; }
    }
    return ui.call(this, stack, hit, hand);
  };
  // multiplayer: rebuild the new entity classes on clients and keep the dragon animating there
  const nr = netRebuild;
  netRebuild = function (game, cls, f) {
    const C = { EndCrystal, EnderDragon, DragonFireball, AreaCloud }[cls]; if (!C) return nr(game, cls, f);
    const e = Object.create(C.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false;
    if (C === EnderDragon) { if (!e.positions || e.positions.length !== 64) { e.positions = []; for (let i = 0; i < 64; i++) e.positions.push([e.yaw || 0, e.y]); } e._pp = null; e.nearestCrystal = null; e.parts = e.parts || {}; for (const [n, w, h] of DRAGON_PARTS) if (!e.parts[n]) e.parts[n] = { name: n, w, h, x: e.x, y: e.y, z: e.z }; if (!e.phase) e.phase = { id: 'holding_pattern' }; }
    return e;
  };
  const pt = NetClient.proxyTick;
  NetClient.proxyTick = function () { const r = pt.apply(this, arguments); if (this.type === 'ender_dragon' && this.clientTick) this.clientTick(); else if (this.type === 'end_crystal') this.time = (this.time || 0) + 1; return r; };
})();
// items
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; return; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; };
  add('end_crystal', {}, ['gem', '#d070e0', '#ffd0ff', '#6a2a7a'], 'End Crystal');
  add('ghast_tear', {}, ['egg', '#d0e8e8', '#ffffff', '#8aa8a8'], 'Ghast Tear');
  shaped('end_crystal', 1, ['GGG', 'GEG', 'GTG'], { G: 'glass', E: 'ender_eye', T: 'ghast_tear' });
})();

// ---------- rendering ----------
const DRAGON_NECK = [{ o: [-5, -5, -5], s: [10, 10, 10], uv: [192, 104] }, { o: [-1, -9, -3], s: [2, 4, 6], uv: [48, 0] }];
MODELS.ender_dragon = { tex: [256, 256], yOffset: 1.501, parts: (() => {
  const P = { root: { p: [0, 0, 0], c: [] } };
  for (let i = 0; i < 5; i++) P['neck' + i] = { parent: 'root', p: [0, 0, 0], c: DRAGON_NECK };
  for (let i = 0; i < 12; i++) P['tail' + i] = { parent: 'root', p: [0, 0, 0], c: DRAGON_NECK };
  P.head = { parent: 'root', p: [0, 0, 0], c: [{ o: [-6, -1, -24], s: [12, 5, 16], uv: [176, 44] }, { o: [-8, -8, -10], s: [16, 16, 16], uv: [112, 30] }, { o: [-5, -12, -4], s: [2, 4, 6], uv: [0, 0], m: true }, { o: [-5, -3, -22], s: [2, 2, 4], uv: [112, 0], m: true }, { o: [3, -12, -4], s: [2, 4, 6], uv: [0, 0] }, { o: [3, -3, -22], s: [2, 2, 4], uv: [112, 0] }] };
  P.jaw = { parent: 'head', p: [0, 4, -8], c: [{ o: [-6, 0, -16], s: [12, 4, 16], uv: [176, 65] }] };
  P.bgroup = { parent: 'root', p: [0, 16, 0], c: [] };
  P.body = { parent: 'bgroup', p: [0, 4 - 16, 8], c: [{ o: [-12, 0, -16], s: [24, 24, 64], uv: [0, 0] }, { o: [-1, -6, -10], s: [2, 6, 12], uv: [220, 53] }, { o: [-1, -6, 10], s: [2, 6, 12], uv: [220, 53] }, { o: [-1, -6, 30], s: [2, 6, 12], uv: [220, 53] }] };
  for (const [side, sx] of [['left', 1], ['right', -1]]) {
    const m = sx > 0;
    P[side + '_wing'] = { parent: 'bgroup', p: [12 * sx, 5 - 16, 2], c: [{ o: [m ? 0 : -56, -4, -4], s: [56, 8, 8], uv: [112, 88], m }, { o: [m ? 0 : -56, 0, 2], s: [56, 0, 56], uv: [-56, 88], m }] };
    P[side + '_wing_tip'] = { parent: side + '_wing', p: [56 * sx, 0, 0], c: [{ o: [m ? 0 : -56, -2, -2], s: [56, 4, 4], uv: [112, 136], m }, { o: [m ? 0 : -56, 0, 2], s: [56, 0, 56], uv: [-56, 144], m }] };
    P[side + '_front_leg'] = { parent: 'bgroup', p: [12 * sx, 20 - 16, 2], c: [{ o: [-4, -4, -4], s: [8, 24, 8], uv: [112, 104] }] };
    P[side + '_front_leg_tip'] = { parent: side + '_front_leg', p: [0, 20, -1], c: [{ o: [-3, -1, -3], s: [6, 24, 6], uv: [226, 138] }] };
    P[side + '_front_foot'] = { parent: side + '_front_leg_tip', p: [0, 23, 0], c: [{ o: [-4, 0, -12], s: [8, 4, 16], uv: [144, 104] }] };
    P[side + '_hind_leg'] = { parent: 'bgroup', p: [16 * sx, 16 - 16, 42], c: [{ o: [-8, -4, -8], s: [16, 32, 16], uv: [0, 0] }] };
    P[side + '_hind_leg_tip'] = { parent: side + '_hind_leg', p: [0, 32, -4], c: [{ o: [-6, -2, 0], s: [12, 32, 12], uv: [196, 0] }] };
    P[side + '_hind_foot'] = { parent: side + '_hind_leg_tip', p: [0, 31, 4], c: [{ o: [-9, 0, -20], s: [18, 6, 24], uv: [112, 0] }] };
  }
  return P;
})() };
// EnderDragonModel.renderToBuffer: the neck and tail follow the latency buffer, wings beat with the flap time
function dragonPose(d, a) {
  const pose = {}; const f = lerp(d.oFlapTime, d.flapTime, a);
  pose.jaw = { rx: (Math.sin(f * Math.PI * 2) + 1) * 0.2 };
  let f1 = Math.sin(f * Math.PI * 2 - 1) + 1; f1 = (f1 * f1 + f1 * 2) * 0.05;
  pose.root = { dy: (f1 - 2) * 16, dz: -3 * 16, rx: f1 * 2 * DEG };
  let f2 = 0, f3 = 20, f4 = -12; const lat = (i) => d.latency(i, a);
  const adouble = lat(6); const f6 = wrapDeg(lat(5)[0] - lat(10)[0]); const f7 = wrapDeg(lat(5)[0] + f6 / 2); const f8 = f * Math.PI * 2;
  const hyo = (part, sp, hp) => { const id = d.phase ? d.phase.id : ''; if (id === 'landing' || id === 'takeoff') { const pt = d.podiumTop ? d.podiumTop() : [0, 64, 0]; const dd = Math.max(Math.hypot(pt[0] + 0.5 - d.x, pt[1] + 0.5 - d.y, pt[2] + 0.5 - d.z) / 4, 1); return part / dd; } if (d.sitting) return part; if (part === 6) return 0; return hp[1] - sp[1]; };
  for (let i = 0; i < 5; i++) {
    const a1 = lat(5 - i); const f9 = Math.cos(i * 0.45 + f8) * 0.15;
    const ry = wrapDeg(a1[0] - adouble[0]) * DEG * 1.5, rx = f9 + hyo(i, adouble, a1) * DEG * 1.5 * 5, rz = -wrapDeg(a1[0] - f7) * DEG * 1.5;
    pose['neck' + i] = { dx: f2, dy: f3, dz: f4, rx, ry, rz };
    f3 += Math.sin(rx) * 10; f4 -= Math.cos(ry) * Math.cos(rx) * 10; f2 -= Math.sin(ry) * Math.cos(rx) * 10;
  }
  const a2 = lat(0);
  pose.head = { dx: f2, dy: f3, dz: f4, ry: wrapDeg(a2[0] - adouble[0]) * DEG, rx: wrapDeg(hyo(6, adouble, a2)) * DEG * 1.5 * 5, rz: -wrapDeg(a2[0] - f7) * DEG };
  pose.bgroup = { rz: -f6 * 1.5 * DEG };
  const f10 = f * Math.PI * 2;
  const wx = 0.125 - Math.cos(f10) * 0.2, wz = -(Math.sin(f10) + 0.125) * 0.8, tz = (Math.sin(f10 + 2) + 0.5) * 0.75;
  pose.left_wing = { rx: wx, ry: -0.25, rz: wz }; pose.left_wing_tip = { rz: tz }; pose.right_wing = { rx: wx, ry: 0.25, rz: -wz }; pose.right_wing_tip = { rz: -tz };
  for (const s of ['left', 'right']) {
    pose[s + '_hind_leg'] = { rx: 1 + f1 * 0.1 }; pose[s + '_hind_leg_tip'] = { rx: 0.5 + f1 * 0.1 }; pose[s + '_hind_foot'] = { rx: 0.75 + f1 * 0.1 };
    pose[s + '_front_leg'] = { rx: 1.3 + f1 * 0.1 }; pose[s + '_front_leg_tip'] = { rx: -0.5 - f1 * 0.1 }; pose[s + '_front_foot'] = { rx: 0.75 + f1 * 0.1 };
  }
  let f11 = 0; f3 = 10; f4 = 60; f2 = 0; const ad = lat(11);
  for (let j = 0; j < 12; j++) {
    const b = lat(12 + j); f11 += Math.sin(j * 0.45 + f8) * 0.05;
    const ry = (wrapDeg(b[0] - ad[0]) * 1.5 + 180) * DEG, rx = f11 + (b[1] - ad[1]) * DEG * 1.5 * 5, rz = wrapDeg(b[0] - f7) * DEG * 1.5;
    pose['tail' + j] = { dx: f2, dy: f3, dz: f4, rx, ry, rz };
    f3 += Math.sin(rx) * 10; f4 -= Math.cos(ry) * Math.cos(rx) * 10; f2 -= Math.sin(ry) * Math.cos(rx) * 10;
  }
  return pose;
}
MODELS.end_crystal_glass = { tex: [64, 32], yOffset: 0, parts: { glass: { p: [0, 0, 0], c: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }] } } };
MODELS.end_crystal_cube = { tex: [64, 32], yOffset: 0, parts: { cube: { p: [0, 0, 0], c: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [32, 0] }] } } };
MODELS.end_crystal_base = { tex: [64, 32], yOffset: 0, parts: { base: { p: [0, 0, 0], c: [{ o: [-6, 0, -6], s: [12, 4, 12], uv: [0, 16] }] } } };
const EndRender = {
  beamProg: null,
  prog(r) {
    if (this.beamProg) return this.beamProg;
    this.beamProg = r.program(`#version 300 es
in vec3 a_pos; in vec2 a_uv; in vec4 a_col; uniform mat4 u_proj, u_view; out vec2 v_uv; out vec4 v_col;
void main(){ gl_Position = u_proj * (u_view * vec4(a_pos, 1.0)); v_uv = a_uv; v_col = a_col; }`, `#version 300 es
precision highp float; in vec2 v_uv; in vec4 v_col; uniform sampler2D u_tex; uniform float u_useTex; out vec4 o;
void main(){ vec4 c = u_useTex > 0.5 ? texture(u_tex, v_uv) * v_col : v_col; if (c.a < 0.004) discard; o = c; }`);
    const gl = r.gl; const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
    gl.bindVertexArray(null); this.beamProg.vao = vao; this.beamProg.buf = buf; return this.beamProg;
  },
  tris(r, data, tex, additive) {
    const gl = r.gl, P = this.prog(r); gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, r.proj); gl.uniformMatrix4fv(P.u.u_view, false, r.view); gl.uniform1f(P.u.u_useTex, tex ? 1 : 0);
    if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.u_tex, 0); }
    gl.bindVertexArray(P.vao); gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
    gl.enable(gl.BLEND); if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(null);
  },
  // EnderDragonRenderer.renderCrystalBeams: an 8-sided cone from a (0.15 radius, black) to b (0.75 radius, white)
  beam(r, a, b, time, cam) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const len = Math.hypot(dx, dy, dz); if (len < 0.01) return;
    const w = [dx / len, dy / len, dz / len]; const up = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]]; const ul = Math.hypot(...u); u = u.map(q => q / ul);
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const f2 = -time * 0.01, f3 = len / 32 - time * 0.01; const out = [];
    const P = (s, c, end, k) => { const R = end ? 0.75 : 0.15; const base = end ? b : a; return [base[0] - cam.x + (u[0] * s + v[0] * c) * R, base[1] - cam.y + (u[1] * s + v[1] * c) * R, base[2] - cam.z + (u[2] * s + v[2] * c) * R]; };
    let ps = 0, pc = 0.75, pu = 0;
    for (let j = 1; j <= 8; j++) {
      const s = Math.sin(j * Math.PI * 2 / 8) * 0.75, c = Math.cos(j * Math.PI * 2 / 8) * 0.75, f9 = j / 8;
      const q = [[...P(ps / 0.75, pc / 0.75, false), pu, f2, 0, 0, 0, 1], [...P(ps / 0.75, pc / 0.75, true), pu, f3, 1, 1, 1, 1], [...P(s / 0.75, c / 0.75, true), f9, f3, 1, 1, 1, 1], [...P(s / 0.75, c / 0.75, false), f9, f2, 0, 0, 0, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i]);
      ps = s; pc = c; pu = f9;
    }
    this.tris(r, out, DragonTex.get(r, 'beam'), false);
  },
  crystalY(e, partial) { const f = (e.time || 0) + partial; let f1 = Math.sin(f * 0.2) / 2 + 0.5; f1 = (f1 * f1 + f1) * 0.4; return f1 - 1.4; },
  crystal(g, e, x, y, z, fr, partial, light) {
    const r = g.renderer; const cam = fr.cam; const tex = DragonTex.get(r, 'crystal'); const off = [x - cam.x, y - cam.y, z - cam.z];
    const f = this.crystalY(e, partial); const f1 = ((e.time || 0) + partial) * 3 * DEG; const S45 = Math.sin(Math.PI / 4);
    const axis = (m) => { // rotate pi/3 about (sin45, 0, sin45)
      const a = Math.PI / 3, c = Math.cos(a), s = Math.sin(a), k = S45, t = 1 - c; const R = new Float32Array([t * k * k + c, k * s, t * k * k, 0, -k * s, c, k * s, 0, t * k * k, -k * s, t * k * k + c, 0, 0, 0, 0, 1]); M4.mul(m, m, R); };
    const L = [1, 1]; // EndCrystalRenderer: drawn at full brightness (it is in fire)
    const base = M4.create(); M4.s(base, 2, 2, 2); M4.t(base, 0, -0.5, 0);
    if (e.showBottom) r.drawModel(buildModelGeometry(MODELS.end_crystal_base, {}), tex, base, off, L, fr, [1, 1, 1, 1], 0);
    const m = Float32Array.from(base); M4.ry(m, f1); M4.t(m, 0, 1.5 + f / 2, 0); axis(m);
    const gl = r.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    r.drawModel(buildModelGeometry(MODELS.end_crystal_glass, {}), tex, m, off, L, fr, [1, 1, 1, 1], 0);
    M4.s(m, 0.875, 0.875, 0.875); axis(m); M4.ry(m, f1);
    r.drawModel(buildModelGeometry(MODELS.end_crystal_glass, {}), tex, m, off, L, fr, [1, 1, 1, 1], 0);
    M4.s(m, 0.875, 0.875, 0.875); axis(m); M4.ry(m, f1);
    r.drawModel(buildModelGeometry(MODELS.end_crystal_cube, {}), tex, m, off, L, fr, [1, 1, 1, 1], 0);
    gl.disable(gl.BLEND);
    if (e.beam) this.beam(r, [e.beam[0] + 0.5, e.beam[1] + 0.5, e.beam[2] + 0.5], [x, y + 2 + f, z], g.world.tickCount + partial, cam);
  },
  dragon(g, e, x, y, z, fr, partial, light) {
    const r = g.renderer; const cam = fr.cam; const gl = r.gl;
    const m = M4.create(); const yw = e.latency(7, partial)[0]; const f1 = e.latency(5, partial)[1] - e.latency(10, partial)[1];
    M4.ry(m, -yw * DEG); M4.rx(m, f1 * 10 * DEG); M4.t(m, 0, 0, 1);
    const geom = buildModelGeometry(MODELS.ender_dragon, dragonPose(e, partial)); const off = [x - cam.x, y - cam.y, z - cam.z];
    const dying = e.health <= 0 && e.deathTime > 0;
    r.drawModel(geom, DragonTex.get(r, 'dragon'), m, off, light, fr, dying ? [1, 1, 1, Math.max(0.05, 1 - e.deathTime / 200)] : [1, 1, 1, 1], e.hurtTime > 0 ? 1 : 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    r.drawModel(geom, DragonTex.get(r, 'eyes'), m, off, [1, 1], Object.assign({}, fr, { fogColor: [0, 0, 0] }), [1, 1, 1, 1], 0);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (dying) this.rays(r, (e.deathTime + partial) / 200, m, off);
    const c = e.nearestCrystal || (e.nc && g.entities.find(q => q.netId === e.nc || q.eid === e.nc));
    if (c && !c.removed) { const [cx, cy, cz] = g.entityInterp(c, partial); this.beam(r, [x, y + 2, z], [cx, cy + 2 + this.crystalY(c, partial), cz], e.age + partial, cam); }
  },
  // EnderDragonRenderer.renderRays: white-to-transparent-magenta fans, more of them as the dragon dies
  rays(r, p, base, off) {
    const f = Math.min(p > 0.8 ? (p - 0.8) / 0.2 : 0, 1); const R = RNG(432); const n = Math.floor((p + p * p) / 2 * 60);
    const m = Float32Array.from(base); M4.t(m, 0, -1 + 1.501, -2); const out = [];
    const tr = (v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] + off[0], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] + off[1], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] + off[2]];
    for (let l = 0; l < n; l++) {
      M4.rx(m, R() * Math.PI * 2); M4.ry(m, R() * Math.PI * 2); M4.rz(m, R() * Math.PI * 2); M4.rx(m, R() * Math.PI * 2); M4.ry(m, R() * Math.PI * 2); M4.rz(m, R() * Math.PI * 2 + p * Math.PI / 2);
      const f1 = R() * 20 + 5 + f * 10, f2 = R() * 2 + 1 + f * 2; const H = Math.sqrt(3) / 2;
      const v0 = tr([0, 0, 0]), v1 = tr([-H * f2, f1, -0.5 * f2]), v2 = tr([H * f2, f1, -0.5 * f2]), v3 = tr([0, f1, f2]);
      const ci = [1, 1, 1, 1 - f], cj = [1, 0, 1, 0];
      for (const [a, b, c] of [[v0, v1, v2], [v0, v2, v3], [v0, v3, v1]]) out.push(...a, 0, 0, ...ci, ...b, 0, 0, ...cj, ...c, 0, 0, ...cj);
    }
    if (out.length) this.tris(r, out, null, true);
  },
  fireball(g, e, x, y, z, fr) {
    const r = g.renderer; const cam = fr.cam; const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const R = [cy, 0, -sy], U = [sp * sy, cp, sp * cy]; const c = [x - cam.x, y + 0.5 - cam.y, z - cam.z]; const h = 1;
    const P = (a, b) => [c[0] + (R[0] * a + U[0] * b) * h, c[1] + (R[1] * a + U[1] * b) * h, c[2] + (R[2] * a + U[2] * b) * h];
    const q = [[...P(-1, -1), 0, 1, 1, 1, 1, 1], [...P(1, -1), 1, 1, 1, 1, 1, 1], [...P(1, 1), 1, 0, 1, 1, 1, 1], [...P(-1, 1), 0, 0, 1, 1, 1, 1]];
    const out = []; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i]);
    this.tris(r, out, DragonTex.get(r, 'fireball'), false);
  },
};
(function () {
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    re.call(this, fr, partial);
    const p = this.player;
    for (const e of this.entities) {
      if (e.removed || e.dim !== p.dim) continue;
      const t = e.type; if (t !== 'end_crystal' && t !== 'ender_dragon' && t !== 'dragon_fireball') continue;
      const [x, y, z] = this.entityInterp(e, partial);
      const L = DynLight.light(this.dim, Math.floor(x), Math.floor(y + 0.3), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      try {
        if (t === 'end_crystal') EndRender.crystal(this, e, x, y, z, fr, partial, light);
        else if (t === 'ender_dragon') EndRender.dragon(this, e, x, y, z, fr, partial, light);
        else EndRender.fireball(this, e, x, y, z, fr);
      } catch (err) { if (!this._endRenderErr) { this._endRenderErr = true; console.warn('end render', err); } }
    }
  };
  // the boss bar (BossHealthOverlay): 182x5 pink bar 12 pixels from the top, the name above it
  const hd = HUDX.draw;
  HUDX.draw = function (g, fr, partial) {
    hd.call(this, g, fr, partial);
    if (g.hideHud || !g.dim || g.dim.id !== 2) return;
    const d = DragonFight.dragon(g); if (!d || d.health <= 0 || !DragonFight.nearArena(g.player)) return;
    const c = g.hctx; const k = GUI.vs; c.setTransform(k, 0, 0, k, 0, 0); const GW = Math.ceil(g.hud.width / k);
    const x = Math.floor(GW / 2) - 91, y = 12; const prog = clamp(d.health / d.maxHp, 0, 1);
    const bg = Assets.gui.boss_pink_background, pg = Assets.gui.boss_pink_progress;
    if (bg) c.drawImage(bg, x, y, 182, 5); else { c.fillStyle = '#4a1040'; c.fillRect(x, y, 182, 5); }
    const w = Math.round(prog * 182);
    if (w > 0) { if (pg) c.drawImage(pg, 0, 0, w * pg.width / 182, pg.height, x, y, w, 5); else { c.fillStyle = '#ec00b8'; c.fillRect(x, y, w, 5); } }
    this.text(c, itemNameOr('entity.minecraft.ender_dragon', 'Ender Dragon'), Math.floor(GW / 2), y - 9, '#ffffff', 'center');
  };
})();
function itemNameOr(key, fb) { const t = Tr(key); return t !== key ? t : fb; }
