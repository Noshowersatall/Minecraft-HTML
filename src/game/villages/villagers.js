// ===== Villages, part 2: villagers =====
// Model and textures (VillagerModel, VillagerRenderer + VillagerProfessionLayer: biome type, profession and level badge
// layers), the daily schedule (Schedule.VILLAGER_DEFAULT: idle 0, work 2000, meet 9000, idle 11000, rest 12000), job
// sites and beds claimed like points of interest, ground pathfinding with wooden doors opened and closed on the way,
// panic and fleeing from zombies, reputation (gossip) and iron-golem summoning, and villages filled with villagers when
// their houses are generated or first loaded. Trading is in 62_trading.js, the iron golem in 63_golems.js.

// ---------- models: parent-aware ModelPart trees (villager hats and noses follow the head) ----------
(function () {
  const base = buildModelGeometry;
  buildModelGeometry = function (model, pose) {
    let nested = false; for (const k in model.parts) if (model.parts[k].parent) { nested = true; break; }
    if (!nested) return base(model, pose);
    const out = []; const [TW, TH] = model.tex; const yOff = model.yOffset !== undefined ? model.yOffset : 1.501;
    const mats = {};
    const matOf = (name) => {
      if (mats[name]) return mats[name];
      const P = model.parts[name]; const ps = pose && pose[name] || {};
      const m = P.parent ? Float32Array.from(matOf(P.parent)) : M4.create();
      M4.t(m, P.p[0] + (ps.dx || 0), P.p[1] + (ps.dy || 0), P.p[2] + (ps.dz || 0));
      const rx = (P.r ? P.r[0] : 0) + (ps.rx || 0), ry = (P.r ? P.r[1] : 0) + (ps.ry || 0), rz = (P.r ? P.r[2] : 0) + (ps.rz || 0);
      if (rz) M4.rz(m, rz); if (ry) M4.ry(m, ry); if (rx) M4.rx(m, rx);
      return (mats[name] = m);
    };
    const hidden = (name) => { for (let n = name; n; n = model.parts[n].parent) if (pose && pose[n] && pose[n].hidden) return true; return false; };
    for (const name in model.parts) {
      if (hidden(name)) continue;
      const P = model.parts[name]; const part = matOf(name);
      for (const c of P.c) {
        const g = c.g || 0;
        const x0 = c.o[0] - g, y0 = c.o[1] - g, z0 = c.o[2] - g, x1 = c.o[0] + c.s[0] + g, y1 = c.o[1] + c.s[1] + g, z1 = c.o[2] + c.s[2] + g;
        const [w, h, d] = c.s; const [u, v] = c.uv;
        const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
        const f4 = u, f5 = u + d, f6 = u + d + w, f7 = u + d + w + w, f8 = u + d + w + d, f9 = u + d + w + d + w, f10 = v, f11 = v + d, f12 = v + d + h;
        let polys = [
          [[5, 4, 0, 1], f5, f10, f6, f11, [0, -1, 0]], [[2, 3, 7, 6], f6, f11, f7, f10, [0, 1, 0]],
          [[0, 4, 7, 3], f4, f11, f5, f12, [-1, 0, 0]], [[1, 0, 3, 2], f5, f11, f6, f12, [0, 0, -1]],
          [[5, 1, 2, 6], f6, f11, f8, f12, [1, 0, 0]], [[4, 5, 6, 7], f8, f11, f9, f12, [0, 0, 1]],
        ];
        if (c.m) {
          const w0 = polys[2].slice(1, 5), e0 = polys[4].slice(1, 5);
          polys[2] = [polys[2][0], e0[2], e0[1], e0[0], e0[3], polys[2][5]];
          polys[4] = [polys[4][0], w0[2], w0[1], w0[0], w0[3], polys[4][5]];
          for (const k of [0, 1, 3, 5]) { const p = polys[k]; polys[k] = [p[0], p[3], p[2], p[1], p[4], p[5]]; }
        }
        for (const [vi, u1, v1, u2, v2, n] of polys) {
          const uvs = [[u2, v1], [u1, v1], [u1, v2], [u2, v2]];
          for (let k = 0; k < 4; k++) {
            const p = V[vi[k]];
            const x = part[0] * p[0] + part[4] * p[1] + part[8] * p[2] + part[12];
            const y = part[1] * p[0] + part[5] * p[1] + part[9] * p[2] + part[13];
            const z = part[2] * p[0] + part[6] * p[1] + part[10] * p[2] + part[14];
            const nx = part[0] * n[0] + part[4] * n[1] + part[8] * n[2], ny = part[1] * n[0] + part[5] * n[1] + part[9] * n[2], nz = part[2] * n[0] + part[6] * n[1] + part[10] * n[2];
            out.push(-x / 16, -y / 16 + yOff, z / 16, uvs[k][0] / TW, uvs[k][1] / TH, -nx, -ny, nz);
          }
        }
      }
    }
    return new Float32Array(out);
  };
})();
// VillagerModel.createBodyModel (64x64)
MODELS.villager = { tex: [64, 64], parts: {
  head: { p: [0, 0, 0], c: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [0, 0] }] },
  hat: { parent: 'head', p: [0, 0, 0], c: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [32, 0], g: 0.51 }] },
  hat_rim: { parent: 'hat', p: [0, 0, 0], r: [-Math.PI / 2, 0, 0], c: [{ o: [-8, -8, -6], s: [16, 16, 1], uv: [30, 47] }] },
  nose: { parent: 'head', p: [0, -2, 0], c: [{ o: [-1, -1, -6], s: [2, 4, 2], uv: [24, 0] }] },
  body: { p: [0, 0, 0], c: [{ o: [-4, 0, -3], s: [8, 12, 6], uv: [16, 20] }] },
  jacket: { parent: 'body', p: [0, 0, 0], c: [{ o: [-4, 0, -3], s: [8, 20, 6], uv: [0, 38], g: 0.5 }] },
  arms: { p: [0, 3, -1], r: [-0.75, 0, 0], c: [{ o: [-8, -2, -2], s: [4, 8, 4], uv: [44, 22] }, { o: [4, -2, -2], s: [4, 8, 4], uv: [44, 22], m: true }, { o: [-4, 2, -2], s: [8, 4, 4], uv: [40, 38] }] },
  right_leg: { p: [-2, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22] }] },
  left_leg: { p: [2, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22], m: true }] },
} };

// ---------- textures: the vanilla layers composed into one 64x64 skin per (biome type, profession, level) ----------
const VILLAGER_TYPES = ['plains', 'desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga'];
const PROFESSIONS = ['armorer', 'butcher', 'cartographer', 'cleric', 'farmer', 'fisherman', 'fletcher', 'leatherworker', 'librarian', 'mason', 'shepherd', 'toolsmith', 'weaponsmith'];
const PROFESSION_OF_SITE = {}; for (const b of BLOCKS) if (b.jobSite) PROFESSION_OF_SITE[b.id] = b.jobSite;
const LEVEL_NAMES = ['', 'stone', 'iron', 'gold', 'emerald', 'diamond'];
const VillagerTex = {
  img: {}, hat: {}, cache: {},
  async load(A, files, png) {
    this.img = {}; this.hat = {}; this.cache = {};
    const T = 'assets/minecraft/textures/entity/villager/';
    const get = async (rel) => { const p = T + rel + '.png'; if (!files.has(p)) return null; const c = await png(p); const m = files.get(p + '.mcmeta'); if (m) { try { const j = JSON.parse(new TextDecoder().decode(m)); if (j.villager && j.villager.hat) this.hat[rel] = j.villager.hat; } catch (e) { } } return c; };
    this.img.base = await get('villager');
    for (const t of VILLAGER_TYPES) this.img['type/' + t] = await get('type/' + t);
    for (const p of PROFESSIONS.concat(['nitwit'])) this.img['profession/' + p] = await get('profession/' + p);
    for (let l = 1; l <= 5; l++) this.img['profession_level/' + LEVEL_NAMES[l]] = await get('profession_level/' + LEVEL_NAMES[l]);
    const G = 'assets/minecraft/textures/entity/iron_golem/';
    for (const k of ['iron_golem', 'iron_golem_crackiness_low', 'iron_golem_crackiness_medium', 'iron_golem_crackiness_high']) if (files.has(G + k + '.png')) this.img[k] = await png(G + k + '.png');
  },
  // VillagerProfessionLayer: the type layer's hat is hidden under a profession hat that is "full" (or "partial" over a full type hat)
  skin(type, prof, level, baby) {
    const key = type + '|' + prof + '|' + level + '|' + (baby ? 1 : 0) + '|' + (this.img.base ? 'v' : 'f');
    if (this.cache[key]) return { key: 'villager:' + key, canvas: this.cache[key] };
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (this.img.base) {
      const draw = (img, hideHat) => {
        if (!img) return; const t = document.createElement('canvas'); t.width = t.height = 64; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(img, 0, 0, 64, 64);
        if (hideHat) { tx.clearRect(32, 0, 32, 18); tx.clearRect(30, 47, 34, 17); }
        x.drawImage(t, 0, 0);
      };
      const th = this.hat['type/' + type] || 'none', ph = prof !== 'none' ? (this.hat['profession/' + prof] || 'none') : 'none';
      draw(this.img.base, false);
      draw(this.img['type/' + type], !(ph === 'none' || (ph === 'partial' && th !== 'full')));
      if (prof !== 'none' && !baby) { draw(this.img['profession/' + prof], false); if (prof !== 'nitwit') draw(this.img['profession_level/' + LEVEL_NAMES[level]], false); }
    } else this.paint(x, type, prof, level);
    this.cache[key] = c; return { key: 'villager:' + key, canvas: c };
  },
  // original placeholder skin painted on the villager UV layout
  paint(x, type, prof, level) {
    const skinCol = { plains: '#b88a6a', desert: '#c89a6a', jungle: '#8a6a4a', savanna: '#a86a4a', snow: '#c8a88a', swamp: '#7a8a5a', taiga: '#9a7a5a' }[type] || '#b88a6a';
    const robe = { none: '#6a4a2a', nitwit: '#3a7a3a', armorer: '#3a3a3a', butcher: '#e8e8e8', cartographer: '#d8c890', cleric: '#7a3a8a', farmer: '#c8a050', fisherman: '#4a6a8a', fletcher: '#8a6a3a', leatherworker: '#8a5a2a', librarian: '#e8e8e0', mason: '#6a6a6a', shepherd: '#e0e0e0', toolsmith: '#4a4a4a', weaponsmith: '#2a2a2a' }[prof] || '#6a4a2a';
    const fill = (u, v, w, h, d, col) => { x.fillStyle = col; x.fillRect(u, v, 2 * (w + d), d + h); };
    fill(0, 0, 8, 10, 8, skinCol); fill(24, 0, 2, 4, 2, shadeHex(skinCol, -20));
    x.fillStyle = '#ffffff'; x.fillRect(9, 12, 2, 1); x.fillRect(13, 12, 2, 1); x.fillStyle = '#2a6a2a'; x.fillRect(10, 12, 1, 1); x.fillRect(13, 12, 1, 1);
    x.fillStyle = '#3a2a1a'; x.fillRect(8, 11, 8, 1);
    fill(16, 20, 8, 12, 6, robe); fill(0, 38, 8, 20, 6, shadeHex(robe, -15)); fill(44, 22, 4, 8, 4, robe); fill(40, 38, 8, 4, 4, skinCol); fill(0, 22, 4, 12, 4, shadeHex(robe, -30));
    if (prof !== 'none' && prof !== 'nitwit' && level) { x.fillStyle = ['', '#7a7a7a', '#d8d8d8', '#f0c830', '#30c860', '#60e0e0'][level]; x.fillRect(23, 29, 2, 2); }
  },
  golem(crack) {
    const key = 'golem|' + crack + '|' + (this.img.iron_golem ? 'v' : 'f');
    if (this.cache[key]) return { key: 'villager:' + key, canvas: this.cache[key] };
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    if (this.img.iron_golem) { x.drawImage(this.img.iron_golem, 0, 0, 128, 128); const ck = crack ? this.img['iron_golem_crackiness_' + crack] : null; if (ck) x.drawImage(ck, 0, 0, 128, 128); }
    else { x.fillStyle = '#c8c0b8'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#5a8a3a'; for (let i = 0; i < 40; i++) x.fillRect((i * 37) % 120, (i * 53) % 120, 3, 2); x.fillStyle = '#8a2a1a'; x.fillRect(8, 11, 2, 1); x.fillRect(14, 11, 2, 1); if (crack) { x.fillStyle = '#5a5a5a'; for (let i = 0; i < (crack === 'low' ? 15 : crack === 'medium' ? 35 : 70); i++) x.fillRect((i * 29) % 126, (i * 41) % 126, 2, 1); } }
    this.cache[key] = c; return { key: 'villager:' + key, canvas: c };
  },
};
function shadeHex(h, d) { const c = PAL(h).map(v => clamp(v + d, 0, 255) | 0); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
function villagerTypeOf(biomeName) {
  const n = biomeName || '';
  if (n === 'desert' || /badlands/.test(n)) return 'desert';
  if (/savanna/.test(n)) return 'savanna';
  if (/snowy|frozen|ice_spikes|grove|jagged|peaks/.test(n)) return 'snow';
  if (/jungle|bamboo/.test(n)) return 'jungle';
  if (/swamp/.test(n)) return 'swamp';
  if (/taiga/.test(n)) return 'taiga';
  return 'plains';
}

// ---------- ground pathfinding (A* over standable cells; wooden doors and open gates count as passable) ----------
const VPath = {
  passable(dim, x, y, z, canDoors) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return true;
    const d = BLOCKS[id];
    if (d.fluid || d.fire || id === BID.cactus || id === BID.cobweb || d.campfire) return false;
    if (d.door) return canDoors && id !== BID.iron_door;
    if (d.gate) return !!((v >>> META_SHIFT) & 4);
    if (!B_SOLID[id] || d.carpet || (d.snowLayer && ((v >>> META_SHIFT) & 7) < 2) || d.redstone === 'plate') return true;
    return false;
  },
  floor(dim, x, y, z) { const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return false; const d = BLOCKS[id]; if (d.fence || d.wall || (d.gate && !((v >>> META_SHIFT) & 4)) || d.fluid === 'lava' || id === BID.cactus || id === BID.magma_block || d.campfire) return false; return !!B_SOLID[id] || d.fluid === 'water' && false; },
  standable(dim, x, y, z, doors) { return this.passable(dim, x, y, z, doors) && this.passable(dim, x, y + 1, z, doors) && this.floor(dim, x, y - 1, z); },
  // returns a list of [x, y, z] cells from the start to a cell within `near` (horizontal) and 1 (vertical) of the goal
  find(dim, sx, sy, sz, gx, gy, gz, near = 0, maxNodes = 1500, doors = true) {
    if (!dim.isLoaded(sx, sz) || !dim.isLoaded(gx, gz)) return null;
    if (Math.abs(gx - sx) > 64 || Math.abs(gz - sz) > 64) return null;
    const ox = sx - 512, oz = sz - 512;
    const key = (x, y, z) => ((x - ox) & 1023) | (((z - oz) & 1023) << 10) | ((y - WORLD_MIN_Y) << 20);
    // block tests are cached for the search (each cell is looked at from up to 8 neighbours)
    const pc = new Map(), fc = new Map();
    const P = (x, y, z, dr) => { const k = key(x, y, z) * 2 + (dr ? 1 : 0); let v = pc.get(k); if (v === undefined) { v = this.passable(dim, x, y, z, dr); pc.set(k, v); } return v; };
    const Fl = (x, y, z) => { const k = key(x, y, z); let v = fc.get(k); if (v === undefined) { v = this.floor(dim, x, y, z); fc.set(k, v); } return v; };
    const S = (x, y, z, dr) => P(x, y, z, dr) && P(x, y + 1, z, dr) && Fl(x, y - 1, z);
    const goal = (x, y, z) => Math.max(Math.abs(x - gx), Math.abs(z - gz)) <= near && Math.abs(y - gy) <= 1;
    const h = (x, y, z) => Math.hypot(x - gx, (y - gy) * 1.5, z - gz);
    const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].f < (m === i ? last.f : heap[m].f)) m = l; if (r < heap.length && heap[r].f < (m === i ? last.f : heap[m].f)) m = r; if (m === i) break; heap[i] = heap[m]; i = m; } heap[i] = last; } return top; };
    const seen = new Map(), closed = new Set();
    let y0 = sy; if (!S(sx, y0, sz, doors) && S(sx, y0 + 1, sz, doors)) y0++;
    const start = { x: sx, y: y0, z: sz, g: 0, f: h(sx, y0, sz), p: null }; push(start); seen.set(key(sx, y0, sz), 0);
    let best = start, n = 0;
    const DX = [0, 0, -1, 1, -1, 1, -1, 1], DZ = [-1, 1, 0, 0, -1, -1, 1, 1];
    while (heap.length && n++ < maxNodes) {
      const c = pop(); const ck = key(c.x, c.y, c.z); if (closed.has(ck)) continue; closed.add(ck);
      if (goal(c.x, c.y, c.z)) { best = c; break; }
      if (c.f - c.g < best.f - best.g) best = c;
      for (let d = 0; d < 8; d++) {
        const dx = DX[d], dz = DZ[d]; const diag = d >= 4;
        const nx = c.x + dx, nz = c.z + dz;
        if (diag && !(S(c.x + dx, c.y, c.z, false) && S(c.x, c.y, c.z + dz, false))) continue;
        let ny = null;
        if (S(nx, c.y, nz, doors)) ny = c.y;
        else if (!diag && S(nx, c.y + 1, nz, doors) && P(c.x, c.y + 2, c.z, false)) ny = c.y + 1;
        else if (P(nx, c.y, nz, doors) && P(nx, c.y + 1, nz, doors)) { for (let k = 1; k <= 3; k++) { if (Fl(nx, c.y - k - 1, nz) && P(nx, c.y - k, nz, doors)) { ny = c.y - k; break; } if (!P(nx, c.y - k, nz, doors)) break; } }
        if (ny === null) continue;
        const k2 = key(nx, ny, nz); if (closed.has(k2)) continue;
        const isDoor = !P(nx, ny, nz, false);
        const g = c.g + (diag ? 1.414 : 1) + (ny !== c.y ? 0.6 : 0) + (isDoor ? 1 : 0);
        const old = seen.get(k2); if (old !== undefined && old <= g) continue; seen.set(k2, g);
        push({ x: nx, y: ny, z: nz, g, f: g + h(nx, ny, nz) * 1.1, p: c });
      }
    }
    if (!goal(best.x, best.y, best.z)) return null;
    const out = []; for (let c = best; c; c = c.p) out.push([c.x, c.y, c.z]); out.reverse(); return out;
  },
};

// ---------- village state: POI index (beds, job sites, bells), claims, population, bells ----------
const POI_KIND = new Uint8Array(1024);
(function () { for (const b of BLOCKS) { if (b.bed) POI_KIND[b.id] = 1; else if (b.jobSite) POI_KIND[b.id] = 2; } POI_KIND[BID.bell] = 3; })();
const Villagers = {
  poi: [new Map(), new Map(), new Map()], gen: null, genKey: null, pending: [], claimed: new Set(), claimTick: -1,
  posKey: (x, y, z) => x + ',' + y + ',' + z,
  reset() { this._seen = null; this.doors = []; this.poi = [new Map(), new Map(), new Map()]; this.pending = []; this.claimed = new Set(); this.claimTick = -1; this.gen = null; this.genKey = null; },
  // scan a newly ready chunk for points of interest (bed heads, job sites, bells)
  indexChunk(dim, c) {
    const m = new Map(); const x0 = c.cx * 16, z0 = c.cz * 16;
    for (let si = 0; si < c.sections.length; si++) {
      const s = c.sections[si]; if (!s) continue;
      for (let i = 0; i < 4096; i++) {
        const v = s[i]; if (!v) continue; const k = POI_KIND[v & ID_MASK]; if (!k) continue;
        if (k === 1 && !((v >>> META_SHIFT) & 4)) continue;
        const x = x0 + (i & 15), z = z0 + ((i >> 4) & 15), y = WORLD_MIN_Y + si * 16 + (i >> 8);
        m.set(this.posKey(x, y, z), { x, y, z, kind: k, id: v & ID_MASK });
      }
    }
    this.poi[dim.id].set(c.cx + ',' + c.cz, m);
  },
  onSetBlock(dim, x, y, z, old, v) {
    const ko = POI_KIND[old & ID_MASK], kn = POI_KIND[v & ID_MASK]; if (!ko && !kn) return;
    const m = this.poi[dim.id] && this.poi[dim.id].get((x >> 4) + ',' + (z >> 4)); if (!m) return;
    const k = this.posKey(x, y, z); m.delete(k);
    if (kn && !(kn === 1 && !((v >>> META_SHIFT) & 4))) m.set(k, { x, y, z, kind: kn, id: v & ID_MASK });
  },
  // nearest point of interest of a kind within r blocks that passes the filter
  findPoi(dimId, x, y, z, kind, r, filter) {
    const map = this.poi[dimId]; if (!map) return null; let best = null, bd = r * r;
    for (let cz = Math.floor((z - r) / 16); cz <= Math.floor((z + r) / 16); cz++) for (let cx = Math.floor((x - r) / 16); cx <= Math.floor((x + r) / 16); cx++) {
      const m = map.get(cx + ',' + cz); if (!m) continue;
      for (const p of m.values()) { if (p.kind !== kind) continue; const d = (p.x + 0.5 - x) ** 2 + (p.y - y) ** 2 * 4 + (p.z + 0.5 - z) ** 2; if (d < bd && (!filter || filter(p))) { bd = d; best = p; } }
    }
    return best;
  },
  poiAt(dimId, x, y, z) { const m = this.poi[dimId] && this.poi[dimId].get((x >> 4) + ',' + (z >> 4)); return m ? m.get(this.posKey(x, y, z)) : null; },
  // a bed or job site is taken when a loaded villager has it as home or job
  refreshClaims(g) {
    if (g.world.tickCount === this.claimTick) return; this.claimTick = g.world.tickCount; const s = new Set();
    for (const e of g.entities) if (e.isMob && e.mobType === 'villager' && !e.dead && !e.removed) { if (e.home) s.add(e.dim + ':' + e.home.join(',')); if (e.job) s.add(e.dim + ':' + e.job.join(',')); }
    this.claimed = s;
  },
  isClaimed(dimId, p) { return this.claimed.has(dimId + ':' + p.x + ',' + p.y + ',' + p.z); },
  players(g, dimId) { const me = g.localPlayer || g.player; const out = me && me.dim === dimId && !me.dead ? [me] : []; return out.concat(g.extraPlayers ? g.extraPlayers(dimId) : []); },
  playerKey(pl) { return pl.isNetPlayer ? 'n:' + pl.name : 'me'; },
  // villages that existed before this version (or were generated before their houses were filled) get their villagers
  // when the house's chunk is loaded: one per house bed, an iron golem at the meeting point
  populate(g, dim, c) {
    if (dim.id !== 0 || (typeof Net !== 'undefined' && Net.isClient)) return;
    const w = g.world; if (!w || w.genVersion < 2 || w.meta.structures === false || w.meta.worldType === 'flat') return;
    if (this.genKey !== w.genKey) { this.gen = makeWorldGen(w.genKey); this.genKey = w.genKey; }
    const gen = this.gen; if (!gen.villagesNear) return;
    const x0 = c.cx * 16, z0 = c.cz * 16; const done = w.meta.villagePop || (w.meta.villagePop = []);
    const seen = this._seen || (this._seen = new Set(done));
    for (const v of gen.villagesNear(x0, z0, x0 + 15, z0 + 15)) {
      for (const p of v.pieces) {
        if (p.kind === 'well') {
          const k = 'g' + v.cx + ',' + v.cz; const wx = p.x0 + 2, wz = p.z0 - 1;
          if (seen.has(k) || wx < x0 || wx > x0 + 15 || wz < z0 || wz > z0 + 15) continue;
          seen.add(k); done.push(k);
          const y = dim.heightAt(wx, wz) + 1;
          if (MOB_TYPES.iron_golem) { const gm = new Mob(g, 0, wx + 0.5, y, wz + 0.5, 'iron_golem'); g.addEntity(gm); }
          continue;
        }
        if (!/house/.test(p.kind)) continue;
        const F = villageFurniture(p); if (!F.bed) continue;
        const [bx, bz, hz] = F.bed; if (bx < x0 || bx > x0 + 15 || bz < z0 || bz > z0 + 15) continue;
        const k = 'h' + bx + ',' + bz; if (seen.has(k)) continue;
        const by = p.y + 1; if (!BLOCKS[dim.getBlock(bx, by, bz) & ID_MASK].bed) { seen.add(k); done.push(k); continue; }
        seen.add(k); done.push(k);
        // stand next to the bed, inside the house
        const sx = bx + (bx === p.x0 + 1 ? 1 : -1);
        const m = new Mob(g, 0, sx + 0.5, by, bz + 0.5, 'villager'); m.vtype = villagerTypeOf(v.style === 'snowy' ? 'snowy_plains' : v.style);
        if (Math.random() < 0.15 && p.kind !== 'small_house') { m.growAge = -24000; m.w = m.T.w * 0.5; m.h = m.T.h * 0.5; }
        g.addEntity(m);
      }
    }
  },
  tick(g) {
    for (let n = 0; n < 3 && this.pending.length; n++) { const [dim, c] = this.pending.shift(); if (c.ready && dim.chunk(c.cx, c.cz) === c) { this.indexChunk(dim, c); try { this.populate(g, dim, c); } catch (e) { console.warn('village population', e); } } }
    this.refreshClaims(g);
    this.doorTick(g);
  },
  // doors villagers opened are closed again once nobody is in the doorway (InteractWithDoor)
  doors: [],
  openDoor(g, dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; if (!d.door || d.id === BID.iron_door) return;
    const m = v >>> META_SHIFT; const lower = (m & 8) ? y - 1 : y; const lv = dim.getBlock(x, lower, z); const lm = lv >>> META_SHIFT;
    if (lm & 4) return;
    dim.setBlock(x, lower, z, mkb(d.id, lm | 4)); const uv = dim.getBlock(x, lower + 1, z); if (BLOCKS[uv & ID_MASK].door) dim.setBlock(x, lower + 1, z, mkb(d.id, (uv >>> META_SHIFT) | 4));
    g.sound.at('block.wooden_door.open', x, lower, z, 1, Math.random() * 0.1 + 0.9);
    this.doors.push({ dim: dim.id, x, y: lower, z, t: g.world.tickCount });
  },
  doorTick(g) {
    if (!this.doors.length || g.world.tickCount % 10) return;
    this.doors = this.doors.filter(o => {
      if (g.world.tickCount - o.t < 20) return true;
      const busy = g.entities.some(e => e.isMob && e.dim === o.dim && !e.dead && Math.abs(e.x - o.x - 0.5) < 1.3 && Math.abs(e.z - o.z - 0.5) < 1.3 && Math.abs(e.y - o.y) < 2);
      if (busy && g.world.tickCount - o.t < 400) return true;
      const dim = g.world.dims[o.dim]; const v = dim.getBlock(o.x, o.y, o.z); const d = BLOCKS[v & ID_MASK]; if (!d.door) return false;
      const m = v >>> META_SHIFT; if (m & 4) { dim.setBlock(o.x, o.y, o.z, mkb(d.id, m & ~4)); const uv = dim.getBlock(o.x, o.y + 1, o.z); if (BLOCKS[uv & ID_MASK].door) dim.setBlock(o.x, o.y + 1, o.z, mkb(d.id, (uv >>> META_SHIFT) & ~4)); g.sound.at('block.wooden_door.close', o.x, o.y, o.z, 1, Math.random() * 0.1 + 0.9); }
      return false;
    });
  },
  bellRung(g, dimId, x, y, z) {
    // villagers within 32 blocks hide at home (VillagerGoalPackages: ringing a bell sends them indoors)
    for (const e of g.entities) if (e.isMob && e.mobType === 'villager' && e.dim === dimId && !e.dead && Math.hypot(e.x - x, e.z - z) < 32) { e.hideUntil = g.world.tickCount + 300; e.path = null; }
  },
  // Villager.spawnGolemIfNeeded: enough villagers that slept within a day and have not seen a golem recently
  wantsGolem(e, t) { return e.lastSlept !== undefined && t - e.lastSlept < 24000 && !(e.golemSeen !== undefined && t - e.golemSeen < 600); },
  trySpawnGolem(g, m, minCount) {
    if (!MOB_TYPES.iron_golem) return false; const t = g.world.tickCount; if (!this.wantsGolem(m, t)) return false;
    const list = g.entities.filter(e => e.isMob && e.mobType === 'villager' && e.dim === m.dim && !e.dead && Math.abs(e.x - m.x) <= 10 && Math.abs(e.y - m.y) <= 10 && Math.abs(e.z - m.z) <= 10);
    if (list.filter(e => this.wantsGolem(e, t)).length < minCount) return false;
    const dim = m.dimObj;
    for (let i = 0; i < 10; i++) { // SpawnUtil.trySpawnMob: 10 tries, 8 blocks around, 6 up/down
      const x = Math.floor(m.x) + Math.floor(Math.random() * 17) - 8, z = Math.floor(m.z) + Math.floor(Math.random() * 17) - 8;
      for (let dy = 6; dy >= -6; dy--) {
        const y = Math.floor(m.y) + dy;
        if (!B_FULL[dim.getBlock(x, y - 1, z) & ID_MASK] || !dim.isLoaded(x, z)) continue;
        let ok = true; for (let ax = -1; ax <= 1 && ok; ax++) for (let az = -1; az <= 1 && ok; az++) for (let ay = 0; ay < 3 && ok; ay++) { const b = dim.getBlock(x + ax, y + ay, z + az); if (B_SOLID[b & ID_MASK] || BLOCKS[b & ID_MASK].fluid) ok = false; }
        if (!ok) continue;
        const gm = new Mob(g, m.dim, x + 0.5, y, z + 0.5, 'iron_golem'); g.addEntity(gm);
        for (const e of list) e.golemSeen = t;
        return true;
      }
    }
    return false;
  },
};
(function () {
  const ee = Dimension.prototype.edgeExchange;
  Dimension.prototype.edgeExchange = function (c) { const r = ee.call(this, c); try { Villagers.pending.push([this, c]); } catch (e) { } return r; };
  const sb = Dimension.prototype.setBlock;
  Dimension.prototype.setBlock = function (x, y, z, v, flags) {
    const old = this.getBlock(x, y, z);
    const r = sb.call(this, x, y, z, v, flags);
    if (r && (POI_KIND[old & ID_MASK] || POI_KIND[v & ID_MASK])) Villagers.onSetBlock(this, x, y, z, old, this.getBlock(x, y, z)); // what is there now (updates may already have removed it)
    return r;
  };
})();

// spawn eggs (creative Spawn Eggs tab; the pack's item models give them their vanilla look)
for (const m of ['villager', 'iron_golem']) if (!ITEMS[m + '_spawn_egg']) I(m + '_spawn_egg', { spawnEgg: m, tex: 'spawn_egg' });
// food villagers pick up and count towards breeding (Villager.FOOD_POINTS: bread 4, carrot/potato/beetroot 1)
const VILLAGER_FOOD = { bread: 4, carrot: 1, potato: 1, beetroot: 1 };

// ---------- the villager ----------
const HOSTILE_TO_VILLAGERS = new Set(['zombie', 'drowned', 'husk', 'zombie_villager']);
function villagerHasWork(m) { return m.prof !== 'none' && m.prof !== 'nitwit'; }
MOB_TYPES.villager = {
  hp: 20, speed: 0.25, w: 0.6, h: 1.95, passive: true, village: true, sounds: 'villager', xp: [0, 0], drops: () => [],
  init(m) {
    m.prof = 'none'; m.level = 1; m.vxp = 0; m.offers = []; m.home = null; m.job = null; m.vtype = 'plains'; m.gossip = {};
    m.path = null; m.pathGoal = null; m.unhappy = 0; m.restocks = 0; m.lastRestockDay = -1; m.lastRestock = -99999; m.persistent = true;
    m.lookYaw = m.yaw; m.lookTimer = 0;
  },
  save(m) { return { pr: m.prof, lv: m.level, xp: m.vxp, of: m.offers, ho: m.home, jo: m.job, ty: m.vtype, go: m.gossip, rs: m.restocks, rd: m.lastRestockDay, lr: m.lastRestock, ls: m.lastSlept, sl: m.sleep || undefined, fd: m.food || undefined, bc: m.breedCd || undefined, tv: m.tv || undefined }; },
  load(m, x) { m.prof = x.pr || 'none'; m.level = x.lv || 1; m.vxp = x.xp || 0; m.offers = Array.isArray(x.of) ? x.of : []; m.home = x.ho || null; m.job = x.jo || null; m.vtype = x.ty || 'plains'; m.gossip = x.go || {}; m.restocks = x.rs || 0; m.lastRestockDay = x.rd ?? -1; m.lastRestock = x.lr ?? -99999; m.lastSlept = x.ls; if (x.sl) m.sleep = x.sl; m.food = x.fd || 0; m.breedCd = x.bc || 0; m.tv = x.tv || 0; if (villagerHasWork(m) && m.offers.length) Trading.topUp(m); },
  skin(m) { return VillagerTex.skin(m.vtype || 'plains', m.prof || 'none', m.level || 1, m.growAge < 0); },
  onHurt(m, amount, attacker, kind) {
    if (m.sleep) Villager.wake(m);
    if (attacker && attacker.isPlayer) { const k = Villagers.playerKey(attacker); const go = m.gossip[k] || (m.gossip[k] = {}); go.mn = Math.min(200, (go.mn || 0) + 25); m.panic = 80; }
    if (attacker && attacker.isMob && !attacker.T.passive) m.panic = 80;
    m.path = null;
    return true;
  },
  onDeath(m, attacker) {
    if (attacker && attacker.isPlayer) { // witnesses remember (MAJOR_NEGATIVE)
      const k = Villagers.playerKey(attacker);
      for (const e of m.game.entities) if (e !== m && e.isMob && e.mobType === 'villager' && e.dim === m.dim && !e.dead && e.distTo(m) < 16) { const go = e.gossip[k] || (e.gossip[k] = {}); go.MN = Math.min(100, (go.MN || 0) + 25); }
    }
  },
  pose(m, sw, sw2, hp) {
    const P = { right_leg: { rx: sw * 0.5 }, left_leg: { rx: sw2 * 0.5 }, head: { rx: hp, ry: -(m.headYawRel || 0) } };
    if (m.unhappy > 0) { P.head.rz = 0.3 * Math.sin(0.45 * m.age); P.head.rx = 0.4; }
    if (m.sleep) { P.right_leg.rx = 0; P.left_leg.rx = 0; P.head.rx = 0; P.head.ry = 0; }
    return P;
  },
  // lying in bed (LivingEntityRenderer.setupRotations for a sleeping entity)
  xform(m, M) { if (m.sleep) M4.rx(M, Math.PI / 2); },
  brain(m, p, w) { Villager.brain(m, w); },
};
const Villager = {
  levelXp: [0, 0, 10, 70, 150, 250],
  reputation(m, pl) { const go = m.gossip[Villagers.playerKey(pl)]; if (!go) return 0; return (go.tr || 0) - (go.mn || 0) - 5 * (go.MN || 0) + (go.mp || 0) + 5 * (go.MP || 0); },
  wake(m) {
    if (!m.sleep) return; const s = m.sleep; m.sleep = null; const d = DIRS[s.d]; const dim = m.dimObj; m.vx = m.vy = m.vz = 0;
    // get up beside the bed (head or foot block), else on top of it
    for (const [bx, bz] of [[s.x, s.z], [s.x - d[0], s.z - d[2]]]) for (let k = 0; k < 4; k++) { const q = DIRS[k]; if ((q[0] === d[0] && q[2] === d[2]) || (q[0] === -d[0] && q[2] === -d[2])) continue; if (VPath.standable(dim, bx + q[0], s.y, bz + q[2], true)) { m.x = bx + q[0] + 0.5; m.z = bz + q[2] + 0.5; m.y = s.y; return; } }
    m.x = s.x + 0.5; m.z = s.z + 0.5; m.y = s.y + 0.5625;
  },
  activity(w) { const t = ((w.dayTime % 24000) + 24000) % 24000; return t < 2000 ? 'idle' : t < 9000 ? 'work' : t < 11000 ? 'meet' : t < 12000 ? 'idle' : 'rest'; },
  // move along a path (computed when the goal changes or when stuck)
  goTo(m, x, y, z, near, speed) {
    const g = m.game; const dim = m.dimObj; const key = x + ',' + y + ',' + z + ',' + near;
    if (m.pathGoal !== key || !m.path || (m.pathFail && g.world.tickCount < m.pathFail)) {
      if (m.pathFail && g.world.tickCount < m.pathFail && m.pathGoal === key) return false;
      if (Villager.budget <= 0) return false; Villager.budget--;
      m.pathGoal = key; m.path = VPath.find(dim, Math.floor(m.x), Math.floor(m.y + 0.01), Math.floor(m.z), x, y, z, near); m.pathI = 1; m.stuck = 0;
      if (!m.path) { m.pathFail = g.world.tickCount + 100; return false; }
      m.pathFail = 0;
    }
    return this.follow(m, speed);
  },
  follow(m, speed) {
    const path = m.path; if (!path) return false;
    if (m.pathI >= path.length) { m.path = null; return true; }
    const [tx, ty, tz] = path[m.pathI];
    const dx = tx + 0.5 - m.x, dz = tz + 0.5 - m.z; const dist = Math.hypot(dx, dz);
    // doors on the way open as the villager reaches them
    const dim = m.dimObj; const dv = dim.getBlock(tx, ty, tz); if (BLOCKS[dv & ID_MASK].door && dist < 2.2) Villagers.openDoor(m.game, dim, tx, ty, tz);
    if (dist < 0.35 && Math.abs(m.y - ty) < 1.2) { m.pathI++; m.stuck = 0; return this.follow(m, speed); }
    const want = Math.atan2(-dx, -dz); let d = want - m.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    m.yaw += clamp(d, -0.6, 0.6); m.lookYaw = m.yaw;
    m.moveSpeed = Math.abs(d) > 1.2 ? speed * 0.3 : speed;
    if (ty > Math.floor(m.y + 0.01) && m.onGround && dist < 1.4) m.wantJump = true;
    if (m.hCollide && m.onGround) m.wantJump = true;
    if (++m.stuck > 60 && Math.hypot(m.x - (m._sx || 0), m.z - (m._sz || 0)) < 0.5) { m.path = null; m.pathGoal = null; return false; }
    if (m.stuck % 60 === 1) { m._sx = m.x; m._sz = m.z; }
    return false;
  },
  near(m, x, y, z, r) { return Math.abs(m.x - x - 0.5) <= r + 0.5 && Math.abs(m.z - z - 0.5) <= r + 0.5 && Math.abs(m.y - y) <= 1.5; },
  wander(m, cx, cz, r, speed) {
    if (!m.path || !m.wanderGoal) {
      if (Math.random() > 1 / 60) return;
      const dim = m.dimObj; const x = Math.floor(cx + (Math.random() - 0.5) * 2 * r), z = Math.floor(cz + (Math.random() - 0.5) * 2 * r);
      if (!dim.isLoaded(x, z)) return; let y = Math.floor(m.y);
      for (let k = 0; k < 6 && !VPath.standable(dim, x, y, z, true); k++) y = k % 2 ? Math.floor(m.y) - ((k + 1) >> 1) : Math.floor(m.y) + ((k + 2) >> 1);
      if (!VPath.standable(dim, x, y, z, true)) return;
      m.wanderGoal = [x, y, z];
    }
    const [x, y, z] = m.wanderGoal;
    if (this.goTo(m, x, y, z, 0, speed) || !m.path) m.wanderGoal = null;
  },
  budget: 2,
  brain(m, w) {
    const g = m.game; const t = w.tickCount; const dim = m.dimObj;
    if (m.growAge < 0) { if (++m.growAge >= 0) { m.growAge = 0; m.w = m.T.w; m.h = m.T.h; } }
    if (m.unhappy > 0) m.unhappy--; if (m.breedCd > 0) m.breedCd--;
    if ((t + m.eid) % 10 === 0 && (m.food || 0) < 36) this.pickUpFood(m);
    if (m.trading) { // stands still facing the trading player
      const q = m.trading; const open = q.isNetPlayer ? t < (m.tradeUntil || 0) : (UI.screen === 'merchant' && UI.data && UI.data.m === m);
      if (q.dead || q.removed || m.distTo(q) > 8 || !open) m.trading = null; else { m.path = null; this.lookAt(m, q); return; }
    }
    // gossip decays once a day (GossipContainer.decay)
    if (t % 24000 === (m.eid % 24000)) for (const k in m.gossip) { const go = m.gossip[k]; if (go.mn) go.mn = Math.max(0, go.mn - 20); if (go.MN) go.MN = Math.max(0, go.MN - 10); if (go.tr) go.tr = Math.max(0, go.tr - 2); if (go.mp) go.mp = Math.max(0, go.mp - 1); }
    // golem detection (GolemSensor: every 200 ticks, 16 blocks)
    if ((t + m.eid) % 200 === 0) for (const e of g.entities) if (e.isMob && e.mobType === 'iron_golem' && e.dim === m.dim && !e.dead && e.distTo(m) < 16) { m.golemSeen = t; break; }
    // threats: zombies within 8 blocks, or being hurt
    let threat = null;
    if ((t + m.eid) % 5 === 0 || m.panic > 0) { let bd = 64; for (const e of g.entities) if (e.isMob && !e.dead && e.dim === m.dim && HOSTILE_TO_VILLAGERS.has(e.mobType)) { const d = (e.x - m.x) ** 2 + (e.z - m.z) ** 2; if (d < bd && Math.abs(e.y - m.y) < 4) { bd = d; threat = e; } } m.threat = threat; } else threat = m.threat && !m.threat.dead ? m.threat : null;
    if (threat || m.panic > 0) {
      if (m.sleep) this.wake(m);
      if (!m.panicking) { m.panicking = true; Villagers.trySpawnGolem(g, m, 3); }
      if (m.panic > 0) m.panic--;
      const fx = threat ? m.x - threat.x : Math.sin(m.yaw), fz = threat ? m.z - threat.z : Math.cos(m.yaw); const l = Math.hypot(fx, fz) || 1;
      const tx = m.x + fx / l * 6, tz = m.z + fz / l * 6; m.path = null; m.wanderGoal = null;
      const want = Math.atan2(-(tx - m.x), -(tz - m.z)); let d = want - m.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      m.yaw += clamp(d, -0.6, 0.6); m.lookYaw = m.yaw; m.moveSpeed = 0.35; if (m.hCollide && m.onGround) m.wantJump = true;
      return;
    }
    m.panicking = false;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    if (t % 20 === (m.eid % 20)) this.validate(m);
    const act = m.hideUntil && t < m.hideUntil ? 'rest' : (m.growAge < 0 && this.activity(w) !== 'rest' ? 'idle' : this.activity(w));
    if (m.sleep && act !== 'rest') this.wake(m);
    if (act === 'rest') return this.rest(m, w);
    if (act === 'work' && villagerHasWork(m)) return this.work(m, w);
    if (act === 'work' && m.prof === 'none' && m.growAge >= 0) { this.findJob(m); }
    if (act === 'meet') {
      const bell = Villagers.findPoi(m.dim, m.x, m.y, m.z, 3, 32);
      if (bell) { if (!this.near(m, bell.x, bell.y, bell.z, 4)) { this.goTo(m, bell.x, bell.y, bell.z, 3, 0.25); return; } this.socialize(m, w); this.wander(m, bell.x + 0.5, bell.z + 0.5, 4, 0.2); return; }
    }
    this.socialize(m, w);
    const c = m.home ? [m.home[0] + 0.5, m.home[2] + 0.5] : [m.x, m.z];
    this.wander(m, c[0], c[1], 10, 0.2);
    if (!m.path) this.lookAround(m);
  },
  lookAt(m, e) { const dx = e.x - m.x, dz = e.z - m.z; m.lookYaw = Math.atan2(-dx, -dz); m.headPitch = -Math.atan2((e.y + (e.eyeHeight ? e.eyeHeight() : 1)) - (m.y + m.eyeHeight()), Math.hypot(dx, dz)); let d = m.lookYaw - m.bodyYaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) > 0.8) { m.yaw = m.lookYaw; m.headYawRel = 0; } else m.headYawRel = d; },
  lookAround(m) {
    const pl = Villagers.players(m.game, m.dim).find(q => q.distTo(m) < 8);
    if (pl && m.lookTimer <= 0 && Math.random() < 0.02) m.lookTimer = 40 + (Math.random() * 40 | 0);
    if (m.lookTimer > 0 && pl) { m.lookTimer--; this.lookAt(m, pl); return; }
    m.headYawRel = (m.headYawRel || 0) * 0.9; m.headPitch = (m.headPitch || 0) * 0.9;
  },
  // two villagers next to each other gossip, and gossip is where iron golems get summoned (5 villagers)
  socialize(m, w) {
    if ((w.tickCount + m.eid) % 40) return;
    for (const e of m.game.entities) if (e !== m && e.isMob && e.mobType === 'villager' && e.dim === m.dim && !e.dead && e.distTo(m) < 3) {
      Villagers.trySpawnGolem(m.game, m, 5);
      // farmers share food (ShareItems), and two well-fed adults with a free bed nearby make a baby (VillagerMakeLove)
      if (m.prof === 'farmer' && (m.food || 0) >= 24 && (e.food || 0) < 12) { m.food -= 8; e.food = (e.food || 0) + 8; }
      if (m.growAge >= 0 && e.growAge >= 0 && !m.breedCd && !e.breedCd && (m.food || 0) >= 12 && (e.food || 0) >= 12 && !m.sleep && !e.sleep) this.breed(m, e);
      // shared gossip: major negatives spread at a fraction (GossipType transfer)
      for (const k in e.gossip) { const a = e.gossip[k], b = m.gossip[k] || (m.gossip[k] = {}); if (a.MN && (b.MN || 0) < a.MN - 10) b.MN = a.MN - 10; if (a.mn && (b.mn || 0) < a.mn - 20) b.mn = Math.max(0, a.mn - 20); }
      break;
    }
  },
  pickUpFood(m) {
    for (const it of m.game.entities) {
      if (it.type !== 'item' || it.removed || it.dim !== m.dim || !it.stack || !(VILLAGER_FOOD[it.stack.id] || (m.prof === 'farmer' && (it.stack.id === 'wheat' || it.stack.id === 'wheat_seeds')))) continue;
      if (Math.abs(it.x - m.x) > 1.2 || Math.abs(it.z - m.z) > 1.2 || Math.abs(it.y - m.y) > 1.5 || (it.pickupDelay || 0) > 0) continue;
      const per = VILLAGER_FOOD[it.stack.id] || (it.stack.id === 'wheat' ? 4 / 3 : 0); m.food = (m.food || 0) + per * it.stack.count; it.removed = true;
      m.game.sound.play('entity.item.pickup', [m.x, m.y + 1, m.z], 0.2, ((Math.random() - Math.random()) * 0.7 + 1) * 2, 'neutral');
    }
  },
  breed(m, e) {
    const bed = Villagers.findPoi(m.dim, m.x, m.y, m.z, 1, 48, (p) => !Villagers.isClaimed(m.dim, p)); if (!bed) return;
    m.food -= 12; e.food -= 12; m.breedCd = e.breedCd = 6000;
    const b = new Mob(m.game, m.dim, (m.x + e.x) / 2, Math.max(m.y, e.y), (m.z + e.z) / 2, 'villager'); b.growAge = -24000; b.w = b.T.w * 0.5; b.h = b.T.h * 0.5; b.vtype = m.vtype; b.home = [bed.x, bed.y, bed.z]; m.game.addEntity(b);
    Villagers.refreshClaims(m.game);
    for (const q of [m, e]) m.game.particles.colored(q.dim, q.x, q.y + q.h + 0.3, q.z, 0xff4060, 5, 0.5, 0.02, 20, -0.005);
  },
  // job site lost: a villager that never traded loses its profession (ResetProfession)
  validate(m) {
    const dim = m.dimObj;
    if (m.job && dim.isLoaded(m.job[0], m.job[2])) { const v = dim.getBlock(m.job[0], m.job[1], m.job[2]); if (PROFESSION_OF_SITE[v & ID_MASK] !== m.prof) { m.job = null; if (m.vxp === 0 && m.level <= 1 && m.prof !== 'nitwit') { m.prof = 'none'; m.offers = []; } } }
    if (m.home && dim.isLoaded(m.home[0], m.home[2])) { const v = dim.getBlock(m.home[0], m.home[1], m.home[2]); if (!BLOCKS[v & ID_MASK].bed) { m.home = null; if (m.sleep) this.wake(m); } }
  },
  findJob(m) {
    const w = m.game.world; if ((w.tickCount + m.eid) % 100) return;
    const site = Villagers.findPoi(m.dim, m.x, m.y, m.z, 2, 48, (p) => !Villagers.isClaimed(m.dim, p) && (m.prof === 'none' || PROFESSION_OF_SITE[p.id] === m.prof));
    if (!site) return;
    m.job = [site.x, site.y, site.z]; m.prof = PROFESSION_OF_SITE[site.id];
    if (!m.offers.length) Trading.addLevelOffers(m, 1);
    m.game.sound.play('entity.villager.work_' + m.prof, [m.x, m.y + 1, m.z], 1, 1, 'neutral');
    m.game.particles.colored(m.dim, m.x, m.y + m.h + 0.3, m.z, 0x40e060, 6, 0.5, 0.03, 20, -0.01);
    Villagers.refreshClaims(m.game);
  },
  work(m, w) {
    if (!m.job) { this.findJob(m); this.socialize(m, w); this.wander(m, m.x, m.z, 6, 0.2); return; }
    const [x, y, z] = m.job;
    if (!this.near(m, x, y, z, 1)) { this.goTo(m, x, y, z, 1, 0.25); return; }
    m.path = null; this.lookAt(m, { x: x + 0.5, y: y, z: z + 0.5 }); m.headPitch = 0.4;
    // WorkAtPoi: restock up to twice a day, at least 2400 ticks apart, when something is used
    const day = Math.floor(w.dayTime / 24000);
    if (m.lastRestockDay !== day) { m.lastRestockDay = day; m.restocks = 0; }
    if (m.restocks < 2 && w.tickCount - m.lastRestock > 2400 && m.offers.some(o => o.uses > 0)) Trading.restock(m);
    if (Math.random() < 1 / 200) m.game.sound.play('entity.villager.work_' + m.prof, [x + 0.5, y + 0.5, z + 0.5], 1, 1, 'neutral');
    if (m.prof === 'farmer') this.farm(m, w);
  },
  // farmers harvest ripe crops near their composter and replant them (HarvestFarmland, simplified)
  farm(m, w) {
    if ((w.tickCount + m.eid) % 60) return; const dim = m.dimObj;
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(m.x) + Math.floor(Math.random() * 9) - 4, z = Math.floor(m.z) + Math.floor(Math.random() * 9) - 4, y = Math.floor(m.y);
      for (const yy of [y, y - 1, y + 1]) { const v = dim.getBlock(x, yy, z); const d = BLOCKS[v & ID_MASK]; if (!d.crop) continue; if ((v >>> META_SHIFT) >= d.crop.stages - 1) { dim.setBlock(x, yy, z, mkb(d.id, 0)); m.game.sound.at('block.crop.break', x, yy, z, 1, 1); m.food = (m.food || 0) + (d.id === BID.wheat ? 1.33 : 2); return; } }
    }
  },
  rest(m, w) {
    const g = m.game; const t = w.tickCount;
    if (m.sleep) { m.lastSlept = t; return; }
    if (!m.home && (t + m.eid) % 60 === 0) { const bed = Villagers.findPoi(m.dim, m.x, m.y, m.z, 1, 48, (p) => !Villagers.isClaimed(m.dim, p)); if (bed) { m.home = [bed.x, bed.y, bed.z]; Villagers.refreshClaims(g); } }
    if (!m.home) { this.wander(m, m.x, m.z, 4, 0.2); return; }
    const [hx, hy, hz] = m.home;
    if (!this.near(m, hx, hy, hz, 1.6)) { this.goTo(m, hx, hy, hz, 1, 0.25); return; }
    if (m.hideUntil && t < m.hideUntil && w.dayTime % 24000 < 12000) { m.path = null; this.lookAround(m); return; } // hiding: stay inside
    // lie down: the bed's head block and its facing (meta bits 0-1)
    const v = m.dimObj.getBlock(hx, hy, hz); if (!BLOCKS[v & ID_MASK].bed) { m.home = null; return; }
    const dir = (v >>> META_SHIFT) & 3; const d = DIRS[dir];
    m.sleep = { x: hx, y: hy, z: hz, d: dir }; m.path = null; m.lastSlept = t;
  },
};
// renderer hooks: per-entity skins (villagers, golem cracks) and extra transforms (lying in bed)
(function () {
  const tick = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    if (this.sleep && !this.dead && this.T.village) {
      // asleep: lie on the bed (feet at the foot end, head on the pillow) and only run the brain
      const s = this.sleep; const d = DIRS[s.d];
      this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.bodyYaw; this.age++;
      this.x = s.x + 0.5 - d[0] * 1.6; this.z = s.z + 0.5 - d[2] * 1.6; this.y = s.y + 0.5625 + 0.19; this.vx = this.vy = this.vz = 0;
      this.bodyYaw = this.yaw = Math.atan2(d[0], d[2]); this.headPitch = 0; this.headYawRel = 0;
      if (this.invuln > 0) this.invuln--; if (this.hurtTime > 0) this.hurtTime--;
      Villager.budget = Math.max(Villager.budget, 0); this.ai();
      return;
    }
    return tick.call(this);
  };
  // the brain runs instead of the generic passive/hostile AI
  const ai = Mob.prototype.ai;
  Mob.prototype.ai = function () {
    const T = this.T;
    if (T.brain) { this.moveSpeed = 0; T.brain(this, this.game.player, this.game.world); return; }
    // zombies go after villagers too (NearestAttackableTargetGoal<AbstractVillager>); the player still comes first
    if (HOSTILE_TO_VILLAGERS.has(this.mobType) && !(this.target && !this.target.dead && this.target.isPlayer) && (this.game.world.tickCount + this.eid) % 10 === 0) {
      let best = null, bd = 256; for (const e of this.game.entities) if (e.isMob && e.mobType === 'villager' && !e.dead && e.dim === this.dim) { const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2 + (e.z - this.z) ** 2; if (d < bd && this.canSee(e)) { bd = d; best = e; } }
      if (best) this.target = best;
    }
    return ai.call(this);
  };
  Game.prototype.villageTick = function () { Villager.budget = 2; Villagers.tick(this); if (UI.screen === 'merchant' && UI.data && UI.data.m && (UI.data.m.dead || UI.data.m.removed)) UI.close(); };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); try { if (this.world && this.player) this.villageTick(); } catch (e) { console.warn('village tick', e); } return r; };
  const ew = Game.prototype.exitWorld; Game.prototype.exitWorld = async function () { const r = await ew.apply(this, arguments); Villagers.reset(); return r; };
})();
// sounds (MOB_SOUNDS feeds the importer and the exporter's sound list)
Object.assign(MOB_SOUNDS, {
  villager: { ambient: 'entity.villager.ambient', hurt: 'entity.villager.hurt', death: 'entity.villager.death', step: null },
  iron_golem: { ambient: null, hurt: 'entity.iron_golem.hurt', death: 'entity.iron_golem.death', step: 'entity.iron_golem.step' },
});
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['entity.villager.yes', 'entity.villager.no', 'entity.villager.trade', 'entity.villager.celebrate', 'entity.iron_golem.attack', 'entity.iron_golem.repair', 'entity.iron_golem.damage', 'block.bell.use', 'block.barrel.open', 'block.barrel.close',
      'block.composter.fill', 'block.composter.fill_success', 'block.composter.empty', 'block.composter.ready', 'block.crop.break', 'ui.stonecutter.take_result'].concat(PROFESSIONS.map(p => 'entity.villager.work_' + p))) s.add(id);
    return s;
  };
})();
