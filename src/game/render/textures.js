// ===== Texture registry + original procedural fallback textures =====
// Texture names follow vanilla resource-pack file names (textures/block/<name>.png, textures/item/<name>.png)
// so an imported pack can replace them 1:1. Fallback art below is generated procedurally (original work).
const TEX = { names: [], index: {}, size: 16, src: {}, anim: {}, kind: {} };
function texReg(name, kind) { if (TEX.index[name] !== undefined) return; TEX.index[name] = TEX.names.length; TEX.names.push(name); TEX.kind[name] = kind || 'block'; }
(function collect() {
  const add = (t) => { if (!t) return; if (typeof t === 'string') texReg(t); else for (const k in t) texReg(t[k]); };
  for (const b of BLOCKS) { if (b.model === 'none') continue; add(b.tex); if (b.crop) for (let i = 0; i < b.crop.texStages; i++) texReg(b.crop.tex + i); }
  for (const t of ['grass_block_side_overlay', 'grass_block_snow', 'redstone_dust_dot', 'redstone_dust_line0', 'redstone_dust_line1', 'redstone_torch_off', 'oak_door_top', 'oak_door_bottom', 'oak_trapdoor', 'ladder', 'lever', 'torch', 'redstone_torch', 'smooth_stone_slab_side', 'oak_planks', 'stone', 'fire_1', 'glass_pane_top', 'lantern', 'campfire_log', 'rail_corner', 'powered_rail_on', 'detector_rail_on', 'hopper_inside', 'hopper_top', 'comparator_on', 'observer_back_on', 'furnace_side', 'furnace_top']) texReg(t);
  for (let i = 0; i < 10; i++) texReg('destroy_stage_' + i, 'overlay');
  for (const id in ITEMS) { const it = ITEMS[id]; if (!it.blockTex) texReg(it.tex, 'item'); }
  texReg('wheat_seeds', 'item');
})();

const PAL = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
class Px {
  constructor(seedName, w = 16, h = 16) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); let hs = 7; for (let i = 0; i < seedName.length; i++) hs = Math.imul(hs ^ seedName.charCodeAt(i), 0x5bd1e995); this.r = RNG(hs >>> 0); }
  set(x, y, c, a = 255) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  get(x, y) { const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
  fill(c, v = 0, a = 255) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, shade(c, (this.r() - 0.5) * v), a); return this; }
  rect(x0, y0, w, h, c, v = 0) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, shade(c, (this.r() - 0.5) * v)); return this; }
  clear() { this.d.fill(0); return this; }
  copy(o) { this.d.set(o.d); return this; }
  img() { return new ImageData(this.d, this.w, this.h); }
}
function shade(c, f) { return [clamp(c[0] + f, 0, 255) | 0, clamp(c[1] + f, 0, 255) | 0, clamp(c[2] + f, 0, 255) | 0]; }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// clustered noise fill
function noisy(name, base, v = 20, blobs = 0, blobCol = null) {
  const p = new Px(name); const c = PAL(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, shade(c, (p.r() - 0.5) * v + ((x * 7 + y * 13) % 5 === 0 ? -v * 0.3 : 0)));
  for (let b = 0; b < blobs; b++) { const bx = p.r.int(16), by = p.r.int(16), bc = blobCol ? PAL(blobCol) : shade(c, -v); const n = 1 + p.r.int(3); for (let i = 0; i < n; i++) p.set(bx + p.r.int(2), by + p.r.int(2), shade(bc, (p.r() - 0.5) * 10)); }
  return p;
}
function oreTex(name, baseName, col, col2) {
  const p = new Px(name); p.copy(FALLBACK_PX(baseName));
  const c = PAL(col), c2 = col2 ? PAL(col2) : shade(c, -40);
  const spots = [[3, 3], [10, 2], [6, 8], [12, 10], [2, 12], [9, 13]];
  for (const [sx, sy] of spots) {
    if (p.r() < 0.25) continue;
    const pts = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]];
    for (const [dx, dy] of pts) if (p.r() < 0.8) p.set(sx + dx, sy + dy, (dx + dy) % 2 ? c2 : shade(c, (p.r() - 0.5) * 30));
  }
  return p;
}
function planksTex(name, col) {
  const p = new Px(name); const c = PAL(col);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let k = shade(c, (p.r() - 0.5) * 12 + Math.sin(x * 0.9 + (y >> 2) * 3) * 4);
    if (y % 4 === 3) k = shade(c, -38);
    if ((y >> 2) % 2 === 0 ? x === 7 && y % 4 !== 3 : x === 1 && y % 4 !== 3) k = shade(c, -30);
    p.set(x, y, k);
  }
  return p;
}
function logSide(name, col, streak) {
  const p = new Px(name); const c = PAL(col);
  for (let x = 0; x < 16; x++) { const off = (p.r() - 0.5) * 26; for (let y = 0; y < 16; y++) p.set(x, y, shade(c, off + (p.r() - 0.5) * 12)); }
  if (streak) { const s = PAL(streak); for (let i = 0; i < 9; i++) { const x = p.r.int(15), y = p.r.int(16), l = 1 + p.r.int(3); for (let k = 0; k < l; k++) p.set(x + k, y, shade(s, (p.r() - 0.5) * 10)); } }
  return p;
}
function logTop(name, inner, bark) {
  const p = new Px(name); const a = PAL(inner), b = PAL(bark);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d > 6.6) p.set(x, y, shade(b, (p.r() - 0.5) * 18));
    else p.set(x, y, shade(a, (Math.floor(d) % 2 ? -14 : 6) + (p.r() - 0.5) * 8));
  }
  return p;
}
function leavesTex(name, col) {
  const p = new Px(name); const c = PAL(col);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const r = p.r();
    if (r < 0.16) p.set(x, y, [0, 0, 0], 0); else p.set(x, y, shade(c, (r - 0.5) * 70));
  }
  return p;
}
function crossPlant(name, stem, flower, kind) {
  const p = new Px(name).clear(); const s = PAL(stem);
  if (kind === 'grass') {
    for (let i = 0; i < 9; i++) { const x = 1 + p.r.int(14); const h = 5 + p.r.int(10); for (let y = 15; y > 15 - h; y--) p.set(x + ((15 - y) > h / 2 && i % 2 ? 1 : 0), y, shade(s, (p.r() - 0.5) * 40)); }
    return p;
  }
  if (kind === 'fern') { for (let y = 2; y < 16; y++) { p.set(7, y, s); const w = Math.min(6, (y - 1) >> 1); if (y % 2 === 0) for (let k = 1; k <= w; k++) { p.set(7 - k, y - (k >> 1), shade(s, -10)); p.set(8 + k, y - (k >> 1), shade(s, 10)); } } return p; }
  if (kind === 'sapling') { for (let y = 8; y < 16; y++) p.set(7, y, PAL('#6b4f2a')); const f = PAL(flower); for (let y = 1; y < 10; y++) for (let x = 2; x < 14; x++) { const d = Math.hypot(x - 7.5, (y - 5) * 1.2); if (d < 5 && p.r() < 0.8) p.set(x, y, shade(f, (p.r() - 0.5) * 50)); } return p; }
  if (kind === 'deadbush') { const c = PAL('#7a5a2f'); const br = [[7, 15, 7, 6], [7, 10, 3, 5], [7, 9, 11, 4], [4, 6, 2, 3], [11, 4, 13, 2], [7, 12, 12, 9]]; for (const [x0, y0, x1, y1] of br) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) p.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), shade(c, (p.r() - 0.5) * 30)); } return p; }
  // flower
  for (let y = 8; y < 16; y++) p.set(7 + (y > 12 ? 0 : 0), y, shade(s, (p.r() - 0.5) * 20));
  p.set(6, 12, s); p.set(5, 11, s); p.set(8, 11, s); p.set(9, 10, s);
  const f = PAL(flower);
  const pts = [[7, 4], [6, 5], [8, 5], [7, 6], [6, 4], [8, 4], [6, 6], [8, 6], [7, 3], [5, 5], [9, 5], [7, 7]];
  for (const [x, y] of pts) p.set(x, y, shade(f, (p.r() - 0.5) * 30));
  p.set(7, 5, kind === 'daisy' ? PAL('#e8c33a') : shade(f, -50));
  return p;
}
function cropTex(name, stage, max, kind) {
  const p = new Px(name).clear();
  const t = (stage + 1) / max;
  const g = PAL(kind === 'wheat' && stage === max - 1 ? '#c7a23c' : '#3f9a2a');
  const h = Math.max(2, Math.round(14 * t));
  for (const x of [2, 5, 9, 12]) for (let y = 15; y > 15 - h; y--) p.set(x + ((y + x) % 3 === 0 ? 1 : 0), y, shade(g, (p.r() - 0.5) * 30));
  if (kind === 'wheat' && stage >= max - 2) for (const x of [2, 5, 9, 12]) for (let y = 16 - h; y < 16 - h + 4; y++) p.set(x + 1, y, PAL(stage === max - 1 ? '#a8822a' : '#9aaa3a'));
  if (kind === 'carrots' && stage === max - 1) for (const x of [3, 9]) { p.set(x, 15, PAL('#e8862a')); p.set(x + 1, 15, PAL('#e8862a')); }
  if (kind === 'potatoes' && stage === max - 1) for (const x of [3, 10]) { p.set(x, 15, PAL('#c9a35a')); p.set(x + 1, 15, PAL('#c9a35a')); }
  return p;
}
function liquidFrames(name, col, v, alpha) {
  const frames = []; const c = PAL(col);
  const base = new Px(name);
  const nz = []; for (let i = 0; i < 256; i++) nz.push(base.r());
  for (let f = 0; f < 16; f++) {
    const p = new Px(name + f);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const w = Math.sin((x + f * 0.5) * 0.8) * Math.cos((y * 0.6 - f * 0.4)) * 0.5 + nz[((y + f) & 15) * 16 + x] * 0.6;
      p.set(x, y, shade(c, w * v), alpha);
    }
    frames.push(p);
  }
  return frames;
}
function wireTex(name, kind) {
  const p = new Px(name).clear(); const c = [220, 220, 220];
  if (kind === 'dot') { for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 < 9) p.set(x, y, shade(c, (p.r() - 0.5) * 40)); }
  else if (kind === 'line0') { for (let y = 0; y < 16; y++) for (let x = 6; x < 10; x++) p.set(x, y, shade(c, (p.r() - 0.5) * 40)); }
  else { for (let x = 0; x < 16; x++) for (let y = 6; y < 10; y++) p.set(x, y, shade(c, (p.r() - 0.5) * 40)); }
  return p;
}
function torchTex(name, lit, red) {
  const p = new Px(name).clear(); const stick = PAL('#7a5a2f');
  for (let y = 6; y < 16; y++) { p.set(7, y, shade(stick, 10)); p.set(8, y, shade(stick, -10)); }
  if (red) { const r = lit ? PAL('#ff3a1a') : PAL('#5a1a10'); p.set(7, 6, r); p.set(8, 6, r); p.set(7, 5, r); p.set(8, 5, r); if (lit) { p.set(6, 5, PAL('#ff7a5a')); p.set(9, 6, PAL('#ff7a5a')); } }
  else { p.set(7, 6, PAL('#ffd84a')); p.set(8, 6, PAL('#ffb02a')); p.set(7, 5, PAL('#fff3a0')); p.set(8, 5, PAL('#ffe060')); }
  return p;
}
function destroyTex(i) {
  const p = new Px('destroy' + i).clear();
  const r = RNG(1234);
  const lines = 2 + i * 2;
  for (let l = 0; l < lines; l++) {
    let x = 8 + (r() - 0.5) * 4, y = 8 + (r() - 0.5) * 4; const a = r() * Math.PI * 2; const len = 3 + i * 0.7 + r() * 3;
    for (let k = 0; k < len; k++) { p.set(Math.round(x), Math.round(y), [30, 30, 30], 200); x += Math.cos(a + (r() - 0.5)); y += Math.sin(a + (r() - 0.5)); }
  }
  return p;
}
// tiny pixel templates for item icons: '.' transparent, other chars mapped to palette
const ITEM_TPL = {
  ingot: ['................', '................', '................', '................', '................', '.....LLLLLL.....', '....LMMMMMMD....', '...LMMMMMMMMD...', '..LMMMMMMMMMMD..', '..DDDDDDDDDDDD..', '................', '................', '................', '................', '................', '................'],
  gem: ['................', '................', '.....LLLLLL.....', '....LMMMMMMM....', '...LMLMMMMMMD...', '..LMMMMMMMMMMD..', '..MMMMMMMMMMMD..', '...MMMMMMMMMD...', '....MMMMMMMD....', '.....MMMMMD.....', '......MMMD......', '.......MD.......', '................', '................', '................', '................'],
  lump: ['................', '................', '................', '.....DMMMD......', '....MMLMMMMD....', '...MMMMMMDMMD...', '...MLMMMMMMMMD..', '..DMMMMMDMMMMD..', '..MMMDMMMMMLMD..', '..DMMMMMMMMMD...', '...DMMMLMMMD....', '....DDMMMDD.....', '......DDD.......', '................', '................', '................'],
  dust: ['................', '................', '................', '......M.........', '....M.MM..M.....', '...MMMLMM.......', '..M.MMMMMMM.M...', '....MMMDMMMM....', '..MMMLMMMMDMM...', '...MMMMMMMMM.M..', '..M.MMDMMMM.....', '....MM.MMM.M....', '......M.........', '................', '................', '................'],
  stick: ['................', '................', '................', '................', '...........HD...', '..........HD....', '.........HD.....', '........HD......', '.......HD.......', '......HD........', '.....HD.........', '....HD..........', '...HD...........', '................', '................', '................'],
  pickaxe: ['................', '....LMMMMMMD....', '...MMDDDDDDMMD..', '..MD.....HD.MD..', '..D.....HD...D..', '.......HD.......', '......HD........', '.....HD.........', '....HD..........', '...HD...........', '..HD............', '.HD.............', '................', '................', '................', '................'],
  axe: ['................', '.......LMM......', '......LMMMD.....', '.....LMMMMHD....', '.....MMMMHD.....', '......DDHD......', '.......HD.......', '......HD........', '.....HD.........', '....HD..........', '...HD...........', '..HD............', '................', '................', '................', '................'],
  shovel: ['................', '..........LMD...', '.........LMMMD..', '........MMMMD...', '.........MHD....', '........HD......', '.......HD.......', '......HD........', '.....HD.........', '....HD..........', '...HD...........', '..HD............', '................', '................', '................', '................'],
  hoe: ['................', '.......LMMMD....', '......MMDDHD....', '.........HD.....', '........HD......', '.......HD.......', '......HD........', '.....HD.........', '....HD..........', '...HD...........', '..HD............', '................', '................', '................', '................', '................'],
  sword: ['................', '.............LD.', '............LMD.', '...........LMD..', '..........LMD...', '.........LMD....', '........LMD.....', '...D...LMD......', '....D.LMD.......', '.....HMD........', '.....DH.........', '....HD.D........', '...HD...........', '..DD............', '................', '................'],
  helmet: ['................', '................', '................', '....LMMMMMMD....', '...LMMMMMMMMD...', '...MMMMMMMMMD...', '...MMD....DMD...', '...MD......MD...', '...DD......DD...', '................', '................', '................', '................', '................', '................', '................'],
  chestplate: ['................', '...LMD....LMD...', '..LMMMDDDDMMMD..', '..MMMMMMMMMMMD..', '..MMMMMMMMMMMD..', '...DMMMMMMMMD...', '....MMMMMMMD....', '....MMMMMMMD....', '....MMMMMMMD....', '....MMMMMMMD....', '....DDDDDDDD....', '................', '................', '................', '................', '................'],
  leggings: ['................', '................', '....LMMMMMMD....', '....MMMMMMMD....', '....MMMDMMMD....', '....MMD.DMMD....', '....MMD.DMMD....', '....MMD.DMMD....', '....MMD.DMMD....', '....DDD.DDDD....', '................', '................', '................', '................', '................', '................'],
  boots: ['................', '................', '................', '................', '................', '...LMD....LMD...', '...MMD....MMD...', '...MMD....MMD...', '..MMMD...MMMD...', '..DDDD...DDDD...', '................', '................', '................', '................', '................', '................'],
  food: ['................', '................', '.......HD.......', '........H.......', '.....LMMMMD.....', '....LMMMMMMD....', '...LMMMMMMMMD...', '...MMMMMMMMMD...', '...MMMMMMMMMD...', '...MMMMMMMMMD...', '....MMMMMMMD....', '.....DMMMMD.....', '......DDDD......', '................', '................', '................'],
  meat: ['................', '................', '................', '.....LMMMML.....', '....LMMWMMMMD...', '...LMMMMMMMMMD..', '..LMMMMMMWMMMD..', '..MMMMMMMMMMMD..', '..MMMWMMMMMMD...', '..DMMMMMMMMD....', '...DMMMMMMD.....', '....DDDDDD......', '................', '................', '................', '................'],
  bread: ['................', '................', '................', '................', '...LLMMMMMML....', '..LMMLMMLMMMMD..', '.LMMMMMMMMMMMMD.', '.MMMMMMMMMMMMMD.', '.DMMMMMMMMMMMD..', '..DDDDDDDDDDD...', '................', '................', '................', '................', '................', '................'],
  bucket: ['................', '................', '...DDDDDDDDDD...', '..D.LLLLLLLL.D..', '..DMWWWWWWWWMD..', '..DMMMMMMMMMMD..', '...DMMMMMMMMD...', '...DMMMMMMMMD...', '....DMMMMMMD....', '....DMMMMMMD....', '.....DDDDDD.....', '................', '................', '................', '................', '................'],
  seeds: ['................', '................', '................', '................', '.....M...M......', '...M...M....M...', '.....D....M.....', '..M....M.D...M..', '....M.......M...', '..D...M..M......', '.....M.....D....', '...M....M.......', '................', '................', '................', '................'],
  string: ['................', '..........MM....', '.........M..M...', '........M.......', '.......M........', '......M.........', '.....M..........', '....M...........', '...M............', '..M.............', '................', '................', '................', '................', '................', '................'],
  feather: ['................', '............LM..', '..........LMMD..', '.........LMMD...', '........LMMD....', '.......LMMD.....', '......LMMD......', '.....LMMD.......', '....LMMD........', '....MMD.........', '...HD...........', '..H.............', '................', '................', '................', '................'],
  bone: ['................', '..........LL....', '..........LMD...', '.........LMD....', '........LMD.....', '.......LMD......', '......LMD.......', '.....LMD........', '....LMD.........', '...LMD..........', '...DD...........', '................', '................', '................', '................', '................'],
  arrow: ['................', '...........LL...', '..........LMD...', '...........D....', '.........H......', '........H.......', '.......H........', '......H.........', '.....H..........', '..WWH...........', '..WH............', '..W.............', '................', '................', '................', '................'],
  bow: ['................', '........HHD.....', '.......H...W....', '......H....W....', '.....H.....W....', '....H......W....', '....H......W....', '....H......W....', '.....H.....W....', '......H....W....', '.......H...W....', '........HHD.....', '................', '................', '................', '................'],
  book: ['................', '................', '...DDDDDDDDD....', '..DMMMMMMMMWD...', '..DMMMMMMMMWD...', '..DMMLLMMMMWD...', '..DMMMMMMMMWD...', '..DMMMMMMMMWD...', '..DMMMMMMMMWD...', '..DDDDDDDDDD....', '................', '................', '................', '................', '................', '................'],
  egg: ['................', '................', '................', '.......LL.......', '......LMMD......', '.....LMMMMD.....', '.....MMMMMD.....', '....LMMMMMMD....', '....MMMMMMMD....', '....DMMMMMMD....', '.....DMMMMD.....', '......DDDD......', '................', '................', '................', '................'],
  boat: ['................', '................', '................', '................', '................', '................', 'L..............L', 'LL............LL', 'DMMMMMMMMMMMMMMD', '.DMMLMMMMMMLMMD.', '..DMMMMMMMMMMD..', '...DDDDDDDDDD...', '................', '................', '................', '................'],
  ball: ['................', '................', '................', '................', '......LMMD......', '.....LMMMMD.....', '....LMMMMMMD....', '....MMMMMMMD....', '....DMMMMMMD....', '.....DMMMMD.....', '......DDDD......', '................', '................', '................', '................', '................'],
  carrot: ['................', '..........W.W...', '...........WW...', '..........DW....', '.........MMD....', '........MMMD....', '.......MMMD.....', '......MMMD......', '.....MMMD.......', '....MMD.........', '...MD...........', '................', '................', '................', '................', '................'],
  flint_and_steel: ['................', '................', '...LMMD.........', '..L....D........', '..M.....D.......', '..M......D......', '..D......HHD....', '...D....HHHHD...', '........HHHHD...', '........DHHD....', '................', '................', '................', '................', '................', '................'],
  shears: ['................', '................', '.........L......', '........LMD.....', '.......LMD......', '...LMMLMD.......', '..HHD.MD........', '.HH.HD..........', '.HD.HD..........', '..HHD...........', '................', '................', '................', '................', '................', '................'],
  egg_spawn: ['................', '................', '................', '.......LL.......', '......LMWD......', '.....LMMMWD.....', '.....MWMMMD.....', '....LMMMWMMD....', '....MMWMMMMD....', '....DMMMMWMD....', '.....DMWMMD.....', '......DDDD......', '................', '................', '................', '................'],
  plate: ['................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '..LMMMMMMMMMMD..', '..DDDDDDDDDDDD..', '................', '................', '................', '................'],
  door: ['....DDDDDDD.....', '....DMMMMMD.....', '....DMWWWMD.....', '....DMWWWMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMHD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DMMMMMD.....', '....DDDDDDD.....', '................'],
  bed: ['................', '................', '................', '................', '................', '..WWWMMMMMMMMMM.', '..WWWMMMMMMMMMM.', '..LLLLLLLLLLLLL.', '..H...........H.', '..H...........H.', '................', '................', '................', '................', '................', '................'],
  repeater: ['................', '................', '................', '................', '................', '.....M....M.....', '.....H....H.....', '..LLLHLLLLHLLL..', '..MMMWMMMMWMMM..', '..DDDDDDDDDDDD..', '................', '................', '................', '................', '................', '................'],
  sugar_cane: ['................', '......M...M.....', '......L...L.....', '......M...M.....', '......D...M.....', '......M...D.....', '......M...M.....', '......L...M.....', '......M...L.....', '......D...M.....', '......M...M.....', '......M...D.....', '......L...M.....', '......M...M.....', '................', '................'],
};
const ITEM_LOOK = {
  enchanted_book: ['book', '#7a3aa8', '#d0b0f0', '#3a1458', '#000', '#f0e8ff'],
  // name: [template, M, L, D, H(handle), W]
  stick: ['stick', '#8a6a3a', '#a8844a', '#5a4020', '#8a6a3a', '#ffffff'], coal: ['lump', '#2a2a2a', '#4a4a4a', '#111111'], charcoal: ['lump', '#3a3226', '#55493a', '#1d1812'],
  raw_iron: ['lump', '#c8a888', '#e8d0b8', '#8a6a52'], raw_gold: ['lump', '#e8c040', '#fff080', '#a07a10'], raw_copper: ['lump', '#c8703a', '#e89a68', '#7a4020'],
  iron_ingot: ['ingot', '#d8d8d8', '#ffffff', '#8a8a8a'], gold_ingot: ['ingot', '#f0c830', '#fff6a0', '#b08010'], copper_ingot: ['ingot', '#d07a4a', '#f0aa80', '#8a4a2a'],
  iron_nugget: ['dust', '#d8d8d8', '#ffffff', '#8a8a8a'], gold_nugget: ['dust', '#f0c830', '#fff6a0', '#b08010'],
  diamond: ['gem', '#4ae8d8', '#d0fff8', '#1a9a8a'], emerald: ['gem', '#2ad860', '#b0ffc8', '#0a8a30'], lapis_lazuli: ['lump', '#2a4ab0', '#5a7ae0', '#152870'], quartz: ['gem', '#ece6dc', '#ffffff', '#b0a898'],
  flint: ['lump', '#3a3a3a', '#6a6a6a', '#1a1a1a'], redstone: ['dust', '#d01a10', '#ff5a40', '#7a0a05'], glowstone_dust: ['dust', '#e8c860', '#fff0a0', '#a07a20'], gunpowder: ['dust', '#6a6a6a', '#9a9a9a', '#3a3a3a'],
  bone_meal: ['dust', '#f0f0e8', '#ffffff', '#b8b8b0'], sugar: ['dust', '#f8f8f8', '#ffffff', '#c8c8c8'], wheat_seeds: ['seeds', '#5aa83a', '#8ad860', '#2a6a1a'],
  wheat: ['stick', '#d8b050', '#f0d070', '#9a7a2a', '#c8a040'], string: ['string', '#f0f0f0', '#ffffff', '#c0c0c0'], feather: ['feather', '#f0f0f0', '#ffffff', '#b0b0b0', '#c0c0c0'],
  bone: ['bone', '#e8e4d0', '#ffffff', '#a8a490'], leather: ['lump', '#9a5a2a', '#c07a40', '#5a3010'], clay_ball: ['ball', '#a8acb8', '#c8ccd8', '#787c88'], brick: ['ingot', '#b0583a', '#d07a5a', '#7a3020'],
  paper: ['plate', '#f0f0e8', '#ffffff', '#c8c8c0'], book: ['book', '#8a4a2a', '#d0b090', '#4a2410', '#000', '#f0f0e8'], snowball: ['ball', '#f8f8ff', '#ffffff', '#c0c8d8'], egg: ['egg', '#e8d8b0', '#fff8e0', '#b0a070'],
  slime_ball: ['ball', '#7ad860', '#a8ff90', '#3a8a2a'], rotten_flesh: ['meat', '#8a6a3a', '#a88a5a', '#5a4020', '#000', '#5a8a3a'], arrow: ['arrow', '#d8d8d8', '#ffffff', '#6a6a6a', '#8a6a3a', '#f0f0f0'],
  bow: ['bow', '#8a6a3a', '#a8844a', '#5a4020', '#8a6a3a', '#f0f0f0'], apple: ['food', '#d82a1a', '#ff6a50', '#8a1008', '#5a3a1a'], golden_apple: ['food', '#f0c830', '#fff6a0', '#b08010', '#5a3a1a'],
  bread: ['bread', '#c8903a', '#e8b060', '#8a5a1a'], carrot: ['carrot', '#e8862a', '#ffb060', '#a85010', '#000', '#4aa82a'], potato: ['egg', '#c9a35a', '#e8c880', '#8a6a2a'], baked_potato: ['egg', '#d8a040', '#f8d080', '#9a6a1a'],
  porkchop: ['meat', '#e89090', '#ffc0c0', '#b05a5a', '#000', '#ffffff'], cooked_porkchop: ['meat', '#c08050', '#e0b080', '#7a4a20', '#000', '#f0e0c0'], beef: ['meat', '#c83a3a', '#e86a6a', '#7a1a1a', '#000', '#ffffff'], cooked_beef: ['meat', '#7a4a2a', '#a06a40', '#4a2a10', '#000', '#c0a080'],
  chicken: ['meat', '#f0c0a0', '#ffe0d0', '#c09070', '#000', '#ffffff'], cooked_chicken: ['meat', '#c88a40', '#e8b070', '#8a5a20', '#000', '#f0d0a0'], mutton: ['meat', '#d05a5a', '#f08a8a', '#8a2a2a', '#000', '#ffffff'], cooked_mutton: ['meat', '#9a5a3a', '#c08060', '#5a3018', '#000', '#e0c0a0'],
  melon_slice: ['food', '#e83a3a', '#ff8a7a', '#3a8a2a'],
  bucket: ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a', '#000', '#c8c8c8'], water_bucket: ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a', '#000', '#3a6ae8'], lava_bucket: ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a', '#000', '#f07a10'], milk_bucket: ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a', '#000', '#ffffff'],
  flint_and_steel: ['flint_and_steel', '#a8a8a8', '#e8e8e8', '#5a5a5a', '#3a3a3a'], shears: ['shears', '#d8d8d8', '#ffffff', '#8a8a8a', '#7a4a2a'],
  oak_door: ['door', '#a8844a', '#c8a060', '#5a4020', '#3a3a3a', '#c8a060'], red_bed: ['bed', '#b02020', '#d8d8d8', '#6a1010', '#7a5a2a', '#f0f0f0'], repeater_item: ['repeater', '#a8a8a8', '#c8c8c8', '#6a6a6a', '#7a5a2a', '#e83a1a'],
  minecart: ['bucket', '#8a8a8a', '#c0c0c0', '#4a4a4a', '#000', '#6a6a6a'], hopper_item: ['bucket', '#4a4a4e', '#6a6a70', '#2a2a2e', '#000', '#3a3a3e'], comparator_item: ['repeater', '#a8a8a8', '#c8c8c8', '#6a6a6a', '#b02010', '#ff3a20'],
  ender_pearl: ['ball', '#1a6a5a', '#4ac8a8', '#0a2a24'], spider_eye: ['egg', '#8a1a2a', '#d84a5a', '#4a0a14'], glass_bottle: ['bucket', '#d0e8f0', '#ffffff', '#8aa8b8', '#000', '#e8f4f8'],
  sugar_cane_item: ['sugar_cane', '#8ad860', '#c8ff90', '#4a8a2a'], spawn_egg: ['egg_spawn', '#e8c8a0', '#fff0d8', '#9a7a5a', '#000', '#5a3a1a'],
};
const DYE_LOOK = {};
for (const c of COLORS) DYE_LOOK[c + '_dye'] = c;
const DOOR_ITEMS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'iron'];
const MAT_COL = { copper: ['#d07a4a', '#f0aa80', '#8a4a2a'], wooden: ['#a8844a', '#c8a060', '#6a4a20'], stone: ['#8a8a8a', '#b0b0b0', '#5a5a5a'], iron: ['#d8d8d8', '#ffffff', '#8a8a8a'], golden: ['#f0c830', '#fff6a0', '#b08010'], diamond: ['#4ae8d8', '#d0fff8', '#1a9a8a'], netherite: ['#4a4046', '#6a6066', '#2a2226'], leather: ['#9a5a2a', '#c07a40', '#5a3010'], chainmail: ['#9a9aa8', '#d0d0e0', '#5a5a68'] };
function itemFromTpl(name, tplName, M, L, D, H, W) {
  const p = new Px(name).clear(); const tpl = ITEM_TPL[tplName];
  const pal = { M: PAL(M), L: PAL(L || M), D: PAL(D || M), H: PAL(H || '#7a5a2f'), W: PAL(W || '#ffffff') };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const ch = tpl[y][x]; if (ch !== '.' && pal[ch]) p.set(x, y, ch === 'M' ? shade(pal.M, (p.r() - 0.5) * 14) : pal[ch]); }
  return p;
}
function itemFallback(name) {
  if (DYE_LOOK[name]) { const c = PAL(WOOL_COL[DYE_LOOK[name]]); const h = (v) => '#' + v.map(x => (clamp(x, 0, 255) | 0).toString(16).padStart(2, '0')).join(''); return itemFromTpl(name, 'ball', h(c), h(shade(c, 40)), h(shade(c, -50))); }
  { const dm = name.match(/^(\w+)_door$/); if (dm && DOOR_ITEMS.includes(dm[1])) { const base = dm[1] === 'iron' ? ['#d8d8d8', '#ffffff', '#7a7a7a'] : [WOOD_COL[dm[1]][0], '#e0c090', WOOD_COL[dm[1]][1]]; return itemFromTpl(name, 'door', base[0], base[1], base[2], '#3a3a3a', base[1]); } }
  if (name === 'lantern_item') return itemFromTpl(name, 'egg', '#ffd060', '#fff0a0', '#3a3a44');
  if (name === 'campfire_item') return itemFromTpl(name, 'bread', '#6a4a20', '#ff9a30', '#3a2a10');
  { const bm = name.match(/^(\w+)_boat$/); if (bm && WOOD_COL[bm[1]]) return itemFromTpl(name, 'boat', WOOD_COL[bm[1]][0], '#e0c090', WOOD_COL[bm[1]][1]); }
  if (name === 'prismarine_crystals') return itemFromTpl(name, 'gem', '#a8e0d0', '#ffffff', '#5a9a8a');
  if (ITEM_LOOK[name]) { const l = ITEM_LOOK[name]; return itemFromTpl(name, l[0], l[1], l[2], l[3], l[4], l[5]); }
  const m = name.match(/^(wooden|stone|copper|iron|golden|diamond|netherite|leather|chainmail)_(pickaxe|axe|shovel|hoe|sword|helmet|chestplate|leggings|boots)$/);
  if (m) { const c = MAT_COL[m[1]]; return itemFromTpl(name, m[2], c[0], c[1], c[2], '#7a5a2f'); }
  return itemFromTpl(name, 'lump', '#ff00ff', '#ff80ff', '#800080');
}

const _FB = {};
function FALLBACK_PX(name) {
  if (_FB[name]) return _FB[name];
  const r = paintBlock(name);
  _FB[name] = Array.isArray(r) ? r[0] : r;
  if (Array.isArray(r)) TEX.anim[name] = r;
  return _FB[name];
}
const WOOD_COL = { oak: ['#b8945f', '#6b5130', '#a87e4a'], spruce: ['#7a5a35', '#3d2b18', '#6a4a2a'], birch: ['#d7c785', '#e8e8e0', '#c8b878'], jungle: ['#b88764', '#5a4a1e', '#a86e4a'], acacia: ['#ba6337', '#6a625a', '#a8582a'], dark_oak: ['#4f3218', '#3a2a18', '#422a12'], cherry: ['#e2b4a8', '#3a2430', '#d8a49a'], mangrove: ['#7a3a32', '#5a4a38', '#6a302a'], pale_oak: ['#e8dcd8', '#5a504c', '#d8ccc8'], bamboo: ['#d8c060', '#8a9a30', '#c8b050'] };
const WOOL_COL = { white: '#e9ecec', orange: '#f07613', magenta: '#bd44b3', light_blue: '#3aafd9', yellow: '#f8c627', lime: '#70b919', pink: '#ed8dac', gray: '#3e4447', light_gray: '#8e8e86', cyan: '#158991', purple: '#792aac', blue: '#35399d', brown: '#724728', green: '#546d1b', red: '#a12722', black: '#141519' };
function paintBlock(name) {
  let m;
  if ((m = name.match(/^(\w+?)_planks$/)) && WOOD_COL[m[1]]) return planksTex(name, WOOD_COL[m[1]][0]);
  // batch 11: plants
  { const F = { red_tulip: '#e03030', orange_tulip: '#f08020', white_tulip: '#f0f0f0', pink_tulip: '#f0a0c0', lily_of_the_valley: '#ffffff', sunflower: '#f0d020', lilac: '#d090e0', rose_bush: '#d02020', peony: '#f0b0d0', wildflowers: '#f0e040', cactus_flower: '#f070a0', firefly_bush: '#e0f060' };
    let mm;
    if ((mm = name.match(/^(\w+?)(_bottom|_top|_front)?$/)) && F[mm[1]]) return mm[2] === '_bottom' ? crossPlant(name, '#3a8a2a', null, 'grass') : crossPlant(name, '#3a8a2a', F[mm[1]]);
    if (/^(tall_grass|large_fern)_(bottom|top)$/.test(name)) return crossPlant(name, '#a0a0a0', null, name.startsWith('large_fern') ? 'fern' : 'grass');
    if (/^(pumpkin|melon)_stem$|^attached_(pumpkin|melon)_stem$/.test(name)) return crossPlant(name, '#a0a0a0', null, 'grass');
    if (/^beetroots_stage\d$/.test(name)) return name.endsWith('3') ? crossPlant(name, '#3a8a2a', '#a02030') : crossPlant(name, '#3a8a2a', null, 'grass');
    if (/^sweet_berry_bush_stage\d$/.test(name)) return /[23]$/.test(name) ? crossPlant(name, '#2a6a3a', '#c02030') : crossPlant(name, '#2a6a3a', null, 'fern');
    if (/^cocoa_stage\d$/.test(name)) { const p = new Px(name); p.fill([150, 90, 40], 25); return p; }
    if (name === 'vine') return crossPlant(name, '#a0a0a0', null, 'fern');
    if (name === 'lily_pad') return crossPlant(name, '#a0a0a0', null, 'fern');
    if (name === 'bush') return crossPlant(name, '#a0a0a0', null, 'fern');
    if (name === 'leaf_litter') { const p = new Px(name).clear(); for (let i = 0; i < 40; i++) p.rect((i * 7) % 16, (i * 11) % 16, 2, 1, [150 + (i % 3) * 20, 100, 50]); return p; }
    if (name === 'short_dry_grass' || name === 'tall_dry_grass') return crossPlant(name, '#c8b070', null, 'grass'); }
  // batch 10: stripped logs and stems, signs (items)
  { const SC = Object.assign({ crimson: ['#7e3a56', '#5c1934', '#8a3a5a'], warped: ['#398382', '#3a3a4d', '#3a8a88'] }, WOOD_COL);
    if ((m = name.match(/^stripped_(\w+?)_(log|stem)$/)) && SC[m[1]]) return logSide(name, SC[m[1]][2]);
    if ((m = name.match(/^stripped_(\w+?)_(log|stem)_top$/)) && SC[m[1]]) return logTop(name, SC[m[1]][0], SC[m[1]][2]);
    if (name === 'stripped_bamboo_block') return logSide(name, '#c8b050');
    if (name === 'stripped_bamboo_block_top') return logTop(name, '#d8c060', '#c8b050');
    if ((m = name.match(/^(\w+?)_(hanging_)?sign$/)) && SC[m[1]]) { const p = new Px(name).clear(); const c = PAL(SC[m[1]][0]); if (m[2]) { p.rect(3, 0, 1, 5, [90, 90, 100]); p.rect(12, 0, 1, 5, [90, 90, 100]); p.rect(2, 5, 12, 9, c[0] ? c : [180, 140, 90]); } else { p.rect(1, 2, 14, 8, c[0] ? c : [180, 140, 90]); p.rect(7, 10, 2, 5, [110, 80, 50]); } return p; } }
  if ((m = name.match(/^(\w+?)_log$/)) && WOOD_COL[m[1]]) return m[1] === 'birch' ? (() => { const p = logSide(name, '#e2e2da'); for (let i = 0; i < 10; i++) { const x = p.r.int(14), y = p.r.int(16); p.set(x, y, [40, 40, 40]); p.set(x + 1, y, [60, 60, 60]); } return p; })() : logSide(name, WOOD_COL[m[1]][1]);
  if ((m = name.match(/^(\w+?)_log_top$/)) && WOOD_COL[m[1]]) return logTop(name, WOOD_COL[m[1]][2], m[1] === 'birch' ? '#e2e2da' : WOOD_COL[m[1]][1]);
  if ((m = name.match(/^(\w+?)_leaves$/))) return leavesTex(name, '#9a9a9a');
  if ((m = name.match(/^(\w+?)_sapling$/))) return crossPlant(name, '#5a8a2a', { oak: '#4a8a2a', spruce: '#2a5a3a', birch: '#7aa84a', jungle: '#3a9a1a', acacia: '#7a8a2a', dark_oak: '#2a6a1a', cherry: '#e8a0c8' }[m[1]] || '#4a8a2a', 'sapling');
  if ((m = name.match(/^(\w+?)_wool$/)) && WOOL_COL[m[1]]) return noisy(name, WOOL_COL[m[1]], 14);
  if ((m = name.match(/^(\w+?)_stained_glass$/)) && WOOL_COL[m[1]]) { const p = new Px(name); const c = PAL(WOOL_COL[m[1]]); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = x === 0 || y === 0 || x === 15 || y === 15; p.set(x, y, edge ? shade(c, -30) : shade(c, (p.r() - 0.5) * 10), edge ? 230 : 120); } for (let i = 0; i < 4; i++) p.set(3 + i, 3 + i, shade(c, 60), 170); return p; }
  if ((m = name.match(/^(\w+?)_concrete_powder$/)) && WOOL_COL[m[1]]) return noisy(name, WOOL_COL[m[1]], 34, 12);
  if ((m = name.match(/^(\w+?)_concrete$/)) && WOOL_COL[m[1]]) return noisy(name, WOOL_COL[m[1]], 4);
  if ((m = name.match(/^(\w+?)_terracotta$/)) && WOOL_COL[m[1]]) { const c = mix(PAL(WOOL_COL[m[1]]), PAL('#985e43'), 0.45); return noisy(name, '#' + c.map(v => (v | 0).toString(16).padStart(2, '0')).join(''), 12); }
  if ((m = name.match(/^(\w+?)_door_(top|bottom)$/))) { const iron = m[1] === 'iron'; const base = iron ? '#d8d8d8' : (WOOD_COL[m[1]] || WOOD_COL.oak)[0]; const p = iron ? metalTex(name, base) : planksTex(name, base); const fr = shade(PAL(base), -50); for (let i = 0; i < 16; i++) { p.set(i, 0, fr); p.set(0, i, fr); p.set(15, i, fr); p.set(i, 15, fr); } if (m[2] === 'top') for (let y = 3; y < 12; y++) for (let x = 3; x < 13; x++) if ((x - 3) % 5 !== 4 && (y - 3) % 5 !== 4) p.set(x, y, [0, 0, 0], 0); if (m[2] === 'bottom') { p.set(12, 2, [50, 50, 50]); p.set(12, 3, [50, 50, 50]); } return p; }
  if ((m = name.match(/^(\w+?)_trapdoor$/))) { const iron = m[1] === 'iron'; const base = iron ? '#d0d0d0' : (WOOD_COL[m[1]] || WOOD_COL.oak)[0]; const p = iron ? metalTex(name, base) : planksTex(name, base); const fr = shade(PAL(base), -50); for (let i = 0; i < 16; i++) { p.set(i, 0, fr); p.set(0, i, fr); p.set(15, i, fr); p.set(i, 15, fr); } for (const [x, y] of [[4, 4], [11, 4], [4, 11], [11, 11]]) p.rect(x - 1, y - 1, 3, 3, [0, 0, 0]).rect(x - 1, y - 1, 3, 3, shade(PAL(base), -70)); for (const [x, y] of [[4, 4], [11, 4], [4, 11], [11, 11]]) p.set(x, y, [0, 0, 0], 0); return p; }
  if ((m = name.match(/^polished_(granite|diorite|andesite)$/))) { const base = { granite: '#a46e5a', diorite: '#c4c4c6', andesite: '#848686' }[m[1]]; const p = noisy(name, base, 8); for (let i = 0; i < 16; i++) { p.set(i, 15, shade(PAL(base), -30)); p.set(15, i, shade(PAL(base), -30)); p.set(i, 0, shade(PAL(base), 20)); p.set(0, i, shade(PAL(base), 20)); } return p; }
  if (name === 'fire_0' || name === 'fire_1') { const frames = []; for (let f = 0; f < 16; f++) { const p = new Px(name + f).clear(); for (let x = 0; x < 16; x++) { const h = 6 + Math.abs(Math.sin(x * 1.7 + f * 0.8 + (name === 'fire_1' ? 2 : 0))) * 9 + p.r() * 2; for (let y = 15; y > 15 - h; y--) { const t = (15 - y) / h; p.set(x, y, t < 0.35 ? [255, 240, 120] : t < 0.7 ? [255, 160, 30] : [220, 70, 10], t > 0.85 ? 160 : 255); } } frames.push(p); } return frames; }

  if ((m = name.match(/^destroy_stage_(\d)$/))) return destroyTex(+m[1]);
  if ((m = name.match(/^wheat_stage(\d)$/))) return cropTex(name, +m[1], 8, 'wheat');
  if ((m = name.match(/^carrots_stage(\d)$/))) return cropTex(name, +m[1], 4, 'carrots');
  if ((m = name.match(/^potatoes_stage(\d)$/))) return cropTex(name, +m[1], 4, 'potatoes');
  if ((m = name.match(/^deepslate_(\w+)_ore$/))) return oreTex(name, 'deepslate', ORE_COLS[m[1]][0], ORE_COLS[m[1]][1]);
  if ((m = name.match(/^(\w+)_ore$/)) && ORE_COLS[m[1]]) return oreTex(name, 'stone', ORE_COLS[m[1]][0], ORE_COLS[m[1]][1]);
  switch (name) {
    case 'stone': return noisy(name, '#7f7f7f', 16, 6);
    case 'cracked_stone_bricks': { const p = bricksTex(name, '#7a7a7a', '#5a5a5a', 8, 8, true); let x = 3, y = 0; for (let i = 0; i < 20; i++) { p.set(x, y, [50, 50, 50]); x += p.r.int(3) - 1; y++; if (y > 15) { y = 0; x = 8 + p.r.int(6); } } return p; }
    case 'mossy_stone_bricks': { const p = bricksTex(name, '#7a7a7a', '#5a5a5a', 8, 8, true); for (let i = 0; i < 60; i++) p.set(p.r.int(16), p.r.int(16), shade(PAL('#5a7a3a'), (p.r() - 0.5) * 30)); return p; }
    case 'chiseled_stone_bricks': { const p = noisy(name, '#7a7a7a', 10); for (let i = 0; i < 16; i++) { p.set(i, 0, [90, 90, 90]); p.set(i, 15, [70, 70, 70]); p.set(0, i, [90, 90, 90]); p.set(15, i, [70, 70, 70]); } for (let a = 0; a < 40; a++) p.set(Math.round(8 + Math.cos(a / 6.4) * 4), Math.round(8 + Math.sin(a / 6.4) * 4), [60, 60, 60]); return p; }
    case 'polished_deepslate': { const p = noisy(name, '#4a4a50', 6); for (let i = 0; i < 16; i++) { p.set(i, 15, [40, 40, 44]); p.set(15, i, [40, 40, 44]); } return p; }
    case 'deepslate_bricks': case 'cracked_deepslate_bricks': { const p = bricksTex(name, '#505058', '#38383e', 4, 8, true); if (name.startsWith('cracked')) for (let y = 0; y < 16; y++) p.set(6 + (y % 3), y, [30, 30, 34]); return p; }
    case 'deepslate_tiles': return bricksTex(name, '#3c3c42', '#28282c', 4, 4, true);
    case 'chiseled_deepslate': { const p = noisy(name, '#46464c', 8); for (let i = 2; i < 14; i++) { p.set(i, 2, [30, 30, 34]); p.set(i, 13, [30, 30, 34]); p.set(2, i, [30, 30, 34]); p.set(13, i, [30, 30, 34]); } return p; }
    case 'cut_sandstone': { const p = noisy(name, '#d8cb9b', 8); for (let x = 0; x < 16; x++) { p.set(x, 0, [196, 182, 134]); p.set(x, 7, [196, 182, 134]); p.set(x, 15, [196, 182, 134]); } return p; }
    case 'chiseled_sandstone': { const p = noisy(name, '#d8cb9b', 8); for (let x = 2; x < 14; x++) { p.set(x, 2, [180, 166, 120]); p.set(x, 13, [180, 166, 120]); } p.rect(6, 5, 4, 6, [180, 166, 120]); return p; }
    case 'terracotta': return noisy(name, '#985e43', 12);
    case 'spawner': { const p = new Px(name).clear(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = x === 0 || x === 15 || y === 0 || y === 15; const bar = x % 5 === 0 || y % 5 === 0; if (edge || bar) p.set(x, y, edge ? [40, 46, 58] : [28, 34, 44]); else if ((x + y) % 7 === 0) p.set(x, y, [20, 24, 30], 120); } for (const [x, y] of [[5, 5], [10, 5], [5, 10], [10, 10]]) p.set(x, y, [70, 80, 100]); return p; }
    case 'iron_bars': { const p = new Px(name).clear(); for (const x of [1, 5, 10, 14]) for (let y = 0; y < 16; y++) { p.set(x, y, [90, 90, 90]); p.set(x + 1, y, [140, 140, 140]); } for (let x = 0; x < 16; x++) { p.set(x, 0, [120, 120, 120]); p.set(x, 15, [100, 100, 100]); } return p; }
    case 'glass_pane_top': { const p = new Px(name).clear(); for (let y = 0; y < 16; y++) { p.set(7, y, [220, 240, 245], 230); p.set(8, y, [190, 210, 220], 230); } return p; }
    case 'jack_o_lantern': case 'carved_pumpkin': { const p = noisy(name, '#e08a1d', 16); const c = name === 'jack_o_lantern' ? [255, 220, 80] : [60, 30, 10]; p.rect(3, 4, 3, 3, c); p.rect(10, 4, 3, 3, c); p.rect(3, 10, 10, 2, c); p.rect(5, 12, 2, 1, c); p.rect(9, 12, 2, 1, c); return p; }
    case 'sea_lantern': { const p = noisy(name, '#c8e0d8', 20, 10, '#ffffff'); return p; }
    case 'lantern': { const p = new Px(name).clear(); p.rect(0, 2, 6, 7, [60, 60, 70]); p.rect(1, 3, 4, 5, [255, 210, 90]); p.rect(0, 9, 6, 6, [70, 70, 80]); p.rect(1, 0, 4, 2, [60, 60, 70]); p.rect(11, 1, 1, 6, [80, 80, 90]); return p; }
    case 'campfire_log': { const p = logSide(name, '#5a4020', '#3a2a10'); for (let x = 0; x < 16; x++) if (x % 5 === 0) for (let y = 0; y < 16; y++) if (p.r() < 0.4) p.set(x, y, [255, 140, 30]); return p; }

    case 'smooth_stone': { const p = noisy(name, '#9e9e9e', 6); for (let i = 0; i < 16; i++) { p.set(i, 0, [120, 120, 120]); p.set(i, 15, [120, 120, 120]); p.set(0, i, [120, 120, 120]); p.set(15, i, [120, 120, 120]); } return p; }
    case 'smooth_stone_slab_side': { const p = noisy(name, '#9e9e9e', 6); for (let i = 0; i < 16; i++) { p.set(i, 0, [120, 120, 120]); p.set(i, 7, [110, 110, 110]); p.set(i, 8, [130, 130, 130]); p.set(i, 15, [120, 120, 120]); } return p; }
    case 'granite': return noisy(name, '#9a6a55', 26, 10, '#c28a74');
    case 'diorite': return noisy(name, '#bcbcbc', 30, 12, '#7a7a7a');
    case 'andesite': return noisy(name, '#888889', 22, 10, '#6a6a6b');
    case 'tuff': return noisy(name, '#6c6d66', 18, 10, '#55574e');
    case 'deepslate': { const p = noisy(name, '#505056', 14); for (let y = 2; y < 16; y += 4) for (let x = 0; x < 16; x++) if (p.r() < 0.7) p.set(x, y, [62, 62, 68]); return p; }
    case 'deepslate_top': return noisy(name, '#55555b', 12, 6);
    case 'cobbled_deepslate': return cobble(name, '#4d4d52');
    case 'cobblestone': return cobble(name, '#7d7d7d');
    case 'mossy_cobblestone': { const p = cobble(name, '#7d7d7d'); for (let i = 0; i < 50; i++) p.set(p.r.int(16), p.r.int(16), shade(PAL('#5a7a3a'), (p.r() - 0.5) * 30)); return p; }
    case 'dirt': return noisy(name, '#866043', 26, 8, '#6b4a30');
    case 'coarse_dirt': return noisy(name, '#77553b', 34, 14, '#5a5a5a');
    case 'podzol_top': return noisy(name, '#6a4a22', 30, 10, '#8a5a2a');
    case 'dirt_path_top': return noisy(name, '#94753f', 22, 8, '#7c6236');
    case 'dirt_path_side': { const p = noisy(name, '#866043', 26, 8); for (let x = 0; x < 16; x++) { const h = 2 + p.r.int(2); p.set(x, 0, [0, 0, 0], 0); for (let y = 1; y < h; y++) p.set(x, y, shade(PAL('#94753f'), (p.r() - .5) * 20)); } return p; }
    case 'crying_obsidian': { const p = noisy(name, '#14101e', 18, 10, '#3a2a50'); for (let i = 0; i < 26; i++) p.set(p.r.int(16), p.r.int(16), shade(PAL('#8a2be2'), (p.r() - 0.5) * 50)); return p; }
    case 'podzol_side': { const p = noisy(name, '#866043', 26, 8); for (let x = 0; x < 16; x++) { const h = 3 + p.r.int(2); for (let y = 0; y < h; y++) p.set(x, y, shade(PAL('#6a4a22'), (p.r() - .5) * 20)); } return p; }
    case 'grass_block_top': return noisy(name, '#9d9d9d', 40);
    case 'grass_block_side_overlay': { const p = new Px(name).clear(); for (let x = 0; x < 16; x++) { const h = 3 + p.r.int(3); for (let y = 0; y < h; y++) p.set(x, y, shade([157, 157, 157], (p.r() - 0.5) * 40)); } return p; }
    case 'grass_block_side': { const p = noisy(name, '#866043', 26, 8, '#6b4a30'); return p; }
    case 'grass_block_snow': { const p = noisy(name, '#866043', 26, 8); for (let x = 0; x < 16; x++) { const h = 3 + p.r.int(3); for (let y = 0; y < h; y++) p.set(x, y, shade([240, 250, 250], (p.r() - .5) * 14)); } return p; }
    case 'bedrock': return noisy(name, '#555555', 70, 20, '#222222');
    case 'sand': return noisy(name, '#dbd3a0', 18, 6);
    case 'red_sand': return noisy(name, '#be6621', 18, 6);
    case 'gravel': return noisy(name, '#837f7e', 50, 20, '#5a5050');
    case 'clay': return noisy(name, '#a0a6b3', 12);
    case 'sandstone': { const p = noisy(name, '#d8cb9b', 10); for (let x = 0; x < 16; x++) { p.set(x, 3, [196, 182, 134]); p.set(x, 11, [196, 182, 134]); } return p; }
    case 'sandstone_top': return noisy(name, '#dcd0a2', 8);
    case 'sandstone_bottom': return noisy(name, '#d4c696', 14);
    case 'water_still': case 'water_flow': return liquidFrames(name, '#b8b8c8', 40, 190);
    case 'lava_still': case 'lava_flow': return liquidFrames(name, '#d8641a', 70, 255);
    case 'nether_portal': return liquidFrames(name, '#7a2ad8', 90, 190);
    case 'glass': { const p = new Px(name).clear(); for (let i = 0; i < 16; i++) { p.set(i, 0, [220, 240, 245], 230); p.set(i, 15, [190, 210, 220], 230); p.set(0, i, [220, 240, 245], 230); p.set(15, i, [190, 210, 220], 230); } for (let i = 0; i < 4; i++) { p.set(3 + i, 3 + i, [255, 255, 255], 200); p.set(10 + i, 8 + i, [255, 255, 255], 180); } return p; }
    case 'crafting_table_top': { const p = planksTex(name, '#b8945f'); for (let i = 0; i < 16; i++) { p.set(i, 0, [80, 55, 30]); p.set(i, 15, [80, 55, 30]); p.set(0, i, [80, 55, 30]); p.set(15, i, [80, 55, 30]); p.set(i, 5, [90, 65, 35]); p.set(i, 10, [90, 65, 35]); p.set(5, i, [90, 65, 35]); p.set(10, i, [90, 65, 35]); } return p; }
    case 'crafting_table_side': case 'crafting_table_front': { const p = planksTex(name, '#a07a48'); for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) p.set(x, y, [96, 64, 36]); if (name.endsWith('front')) { for (let y = 5; y < 13; y++) { p.set(4, y, [160, 160, 160]); p.set(11, y, [120, 80, 40]); } p.rect(3, 5, 3, 2, [180, 180, 180]); p.rect(9, 5, 5, 2, [130, 90, 50]); } else { p.rect(3, 6, 2, 8, [90, 60, 30]); p.rect(10, 4, 3, 3, [200, 200, 200]); p.rect(11, 7, 1, 7, [120, 80, 40]); } return p; }
    case 'furnace_side': case 'furnace_top': return noisy(name, '#717171', 16, 8);
    case 'furnace_front': case 'furnace_front_on': { const p = noisy(name, '#717171', 16, 8); p.rect(3, 2, 10, 3, [60, 60, 60]); p.rect(4, 8, 8, 6, [32, 32, 32]); if (name.endsWith('on')) { p.rect(5, 10, 6, 4, [250, 140, 30], 40); p.rect(6, 12, 4, 2, [255, 220, 90]); } return p; }
    case 'chest_top': { const p = planksTex(name, '#a2762f'); for (let i = 0; i < 16; i++) { p.set(i, 0, [60, 40, 20]); p.set(i, 15, [60, 40, 20]); p.set(0, i, [60, 40, 20]); p.set(15, i, [60, 40, 20]); } return p; }
    case 'chest_side': case 'chest_front': { const p = planksTex(name, '#a2762f'); for (let i = 0; i < 16; i++) { p.set(i, 0, [60, 40, 20]); p.set(i, 15, [60, 40, 20]); p.set(0, i, [60, 40, 20]); p.set(15, i, [60, 40, 20]); p.set(i, 5, [60, 40, 20]); } if (name.endsWith('front')) p.rect(7, 4, 2, 4, [200, 200, 200]); return p; }
    case 'torch': return torchTex(name, true, false);
    case 'redstone_torch': return torchTex(name, true, true);
    case 'redstone_torch_off': return torchTex(name, false, true);
    case 'snow': return noisy(name, '#f0fafa', 8);
    case 'ice': { const p = noisy(name, '#91b7fd', 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = p.get(x, y); p.set(x, y, c, 180); } for (let i = 0; i < 5; i++) p.set(3 + i, 4 + i, [220, 235, 255], 220); return p; }
    case 'packed_ice': return noisy(name, '#8db4fa', 14);
    case 'cactus_side': { const p = noisy(name, '#5a8a2a', 18); for (let y = 0; y < 16; y++) { p.set(0, y, [40, 80, 20]); p.set(15, y, [40, 80, 20]); if (y % 3 === 0) { p.set(4, y, [220, 220, 160]); p.set(11, y + 1, [220, 220, 160]); } } return p; }
    case 'cactus_top': { const p = noisy(name, '#6a9a3a', 14); for (let i = 0; i < 16; i++) { p.set(i, 0, [40, 80, 20]); p.set(i, 15, [40, 80, 20]); p.set(0, i, [40, 80, 20]); p.set(15, i, [40, 80, 20]); } return p; }
    case 'cactus_bottom': return noisy(name, '#8aa85a', 12);
    case 'sugar_cane': { const p = new Px(name).clear(); for (const x of [3, 8, 12]) for (let y = 0; y < 16; y++) p.set(x, y, y % 5 === 0 ? [200, 220, 170] : shade([170, 210, 130], (p.r() - 0.5) * 30)); return p; }
    case 'dead_bush': return crossPlant(name, '#7a5a2f', null, 'deadbush');
    case 'short_grass': return crossPlant(name, '#a0a0a0', null, 'grass');
    case 'fern': return crossPlant(name, '#a0a0a0', null, 'fern');
    case 'dandelion': return crossPlant(name, '#3a8a2a', '#f0d020');
    case 'poppy': return crossPlant(name, '#3a8a2a', '#d01a1a');
    case 'cornflower': return crossPlant(name, '#3a8a2a', '#4a6ae8');
    case 'oxeye_daisy': return crossPlant(name, '#3a8a2a', '#f0f0f0', 'daisy');
    case 'azure_bluet': return crossPlant(name, '#3a8a2a', '#d8e0f0', 'daisy');
    case 'allium': return crossPlant(name, '#3a8a2a', '#b05ae8');
    case 'blue_orchid': return crossPlant(name, '#3a8a2a', '#2aa8e8');
    case 'cobweb': { const p = new Px(name).clear(); for (let i = 0; i < 16; i++) { p.set(i, i, [230, 230, 230], 220); p.set(15 - i, i, [230, 230, 230], 220); p.set(i, 8, [230, 230, 230], 200); p.set(8, i, [230, 230, 230], 200); } for (const r of [3, 6]) for (let a = 0; a < 32; a++) p.set(Math.round(8 + Math.cos(a / 5) * r), Math.round(8 + Math.sin(a / 5) * r), [220, 220, 220], 200); return p; }
    case 'farmland': case 'farmland_moist': { const p = noisy(name, name.endsWith('moist') ? '#4a3018' : '#7a5636', 20); for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) p.set(x, y, shade(p.get(x, y), -30)); return p; }
    case 'obsidian': return noisy(name, '#14101e', 18, 10, '#3a2a50');
    case 'netherrack': return noisy(name, '#6f3535', 30, 12, '#4a1f1f');
    case 'glowstone': return noisy(name, '#c8a050', 70, 20, '#fff0a0');
    case 'soul_sand': { const p = noisy(name, '#513e32', 24); for (const [x, y] of [[3, 4], [10, 3], [6, 10], [12, 11]]) { p.set(x, y, [30, 22, 18]); p.set(x + 1, y, [30, 22, 18]); p.set(x, y + 1, [30, 22, 18]); p.set(x + 1, y + 1, [30, 22, 18]); } return p; }
    case 'magma_block': { const p = noisy(name, '#5a2a10', 20); for (let i = 0; i < 30; i++) p.set(p.r.int(16), p.r.int(16), [240, 120, 20]); return p; }
    case 'bricks': return bricksTex(name, '#966353', '#b0a8a0', 4, 8);
    case 'stone_bricks': return bricksTex(name, '#7a7a7a', '#5a5a5a', 8, 8, true);
    case 'bookshelf': { const p = planksTex(name, '#b8945f'); const cols = ['#a02020', '#2040a0', '#208030', '#a08020', '#702080']; for (const y0 of [1, 9]) { for (let x = 1; x < 15; x++) { const c = PAL(cols[(x + y0) % 5]); for (let y = y0; y < y0 + 6; y++) p.set(x, y, shade(c, (x % 3 === 0 ? -30 : 0))); } } return p; }
    case 'tnt_side': { const p = noisy(name, '#d83a1a', 16); p.rect(0, 5, 16, 6, [230, 230, 230], 10); for (const x of [3, 6, 9, 12]) for (let y = 6; y < 10; y++) p.set(x, y, [40, 40, 40]); return p; }
    case 'tnt_top': { const p = noisy(name, '#d83a1a', 16); p.rect(6, 6, 4, 4, [60, 60, 60]); return p; }
    case 'tnt_bottom': return noisy(name, '#d83a1a', 16);
    case 'iron_block': return metalTex(name, '#dcdcdc');
    case 'gold_block': return metalTex(name, '#f5d33a');
    case 'diamond_block': return metalTex(name, '#5ee8dc');
    case 'emerald_block': return metalTex(name, '#3ad070');
    case 'copper_block': return metalTex(name, '#c46a4a');
    case 'coal_block': return noisy(name, '#1a1a1a', 18, 8);
    case 'lapis_block': return noisy(name, '#2a4aa8', 20, 8);
    case 'redstone_block': return noisy(name, '#b01a0a', 30, 10);
    case 'redstone_dust_dot': return wireTex(name, 'dot');
    case 'redstone_dust_line0': return wireTex(name, 'line0');
    case 'redstone_dust_line1': return wireTex(name, 'line1');
    case 'redstone_lamp': case 'redstone_lamp_on': { const on = name.endsWith('on'); const p = noisy(name, on ? '#e8b060' : '#6a4a2a', 30); for (let i = 0; i < 16; i++) { const c = on ? [255, 230, 160] : [110, 80, 50]; p.set(i, 0, c); p.set(i, 15, c); p.set(0, i, c); p.set(15, i, c); p.set(i, i, c); p.set(15 - i, i, c); } return p; }
    case 'enchanting_table_top': { const p = noisy(name, '#5a1a1a', 10); p.rect(0, 0, 16, 2, [40, 220, 200]); p.rect(0, 14, 16, 2, [40, 220, 200]); p.rect(0, 0, 2, 16, [40, 220, 200]); p.rect(14, 0, 2, 16, [40, 220, 200]); p.rect(3, 3, 10, 10, [140, 30, 30]); for (let i = 4; i < 12; i++) p.set(i, 7, [230, 220, 200]); return p; }
    case 'enchanting_table_side': { const p = noisy(name, '#2a1f2e', 8); p.rect(0, 4, 16, 2, [40, 220, 200]); for (let x = 1; x < 15; x += 3) p.rect(x, 7, 2, 3, [80, 50, 90]); return p; }
    case 'enchanting_table_bottom': return noisy(name, '#1e1622', 8);
    case 'anvil': { const p = noisy(name, '#454545', 12); for (let i = 0; i < 16; i++) { p.set(i, 0, [70, 70, 70]); p.set(i, 15, [30, 30, 30]); } return p; }
    case 'anvil_top': case 'chipped_anvil_top': case 'damaged_anvil_top': { const p = noisy(name, '#4c4c4c', 12); p.rect(2, 1, 12, 14, [60, 60, 60], 8); const cracks = name === 'anvil_top' ? 0 : name.startsWith('chipped') ? 6 : 14; for (let i = 0; i < cracks; i++) { const x = 3 + Math.floor(p.r() * 10), y = 2 + Math.floor(p.r() * 12); p.set(x, y, [25, 25, 25]); p.set(x + 1, y, [30, 30, 30]); } return p; }
    case 'comparator': case 'comparator_on': { const p = noisy(name, '#a0a0a0', 8); const c = name.endsWith('on') ? [255, 40, 20] : [110, 20, 10]; for (let y = 3; y < 13; y++) { p.set(4, y, c); p.set(11, y, c); } for (let x = 4; x < 12; x++) p.set(x, 12, c); return p; }
    case 'observer_front': { const p = noisy(name, '#6a6a6a', 10); p.rect(0, 0, 16, 16, [70, 70, 70]); for (let x = 1; x < 15; x++) for (let y = 1; y < 15; y++) p.set(x, y, shade([92, 92, 92], (p.r() - 0.5) * 10)); p.rect(3, 4, 4, 3, [30, 30, 30]); p.rect(9, 4, 4, 3, [30, 30, 30]); p.rect(4, 10, 8, 2, [40, 40, 40]); return p; }
    case 'observer_back': case 'observer_back_on': { const p = noisy(name, '#6a6a6a', 10); p.rect(5, 5, 6, 6, [50, 50, 50]); p.rect(6, 6, 4, 4, name.endsWith('on') ? [255, 50, 30] : [110, 30, 20]); return p; }
    case 'observer_side': { const p = noisy(name, '#707070', 10); for (let y = 0; y < 16; y++) { p.set(7, y, [90, 90, 90]); p.set(8, y, [90, 90, 90]); } for (let i = 0; i < 4; i++) { p.set(5 + i, 4 - i, [150, 150, 150]); p.set(10 - i, 4 - i, [150, 150, 150]); } return p; }
    case 'observer_top': { const p = noisy(name, '#707070', 10); for (let x = 0; x < 16; x++) { p.set(x, 7, [90, 90, 90]); p.set(x, 8, [90, 90, 90]); } return p; }
    case 'dropper_front': case 'dispenser_front': case 'dropper_front_vertical': case 'dispenser_front_vertical': { const p = noisy(name, '#717171', 16, 8); const vert = name.endsWith('vertical'); if (vert) { p.rect(4, 4, 8, 8, [40, 40, 40]); p.rect(5, 5, 6, 6, [20, 20, 20]); } else { p.rect(4, 4, 8, 8, [50, 50, 50]); p.rect(5, 5, 6, 6, [22, 22, 22]); } if (name.startsWith('dispenser')) { p.rect(7, 3, 2, 2, [90, 90, 90]); p.rect(3, 7, 2, 2, [90, 90, 90]); p.rect(11, 7, 2, 2, [90, 90, 90]); } return p; }
    case 'hopper_outside': { const p = noisy(name, '#4a4a4e', 10); for (let i = 0; i < 16; i++) { p.set(i, 0, [70, 70, 74]); p.set(0, i, [70, 70, 74]); p.set(i, 15, [36, 36, 40]); p.set(15, i, [36, 36, 40]); } return p; }
    case 'hopper_inside': return noisy(name, '#2e2e32', 8);
    case 'hopper_top': { const p = noisy(name, '#56565a', 8); p.rect(2, 2, 12, 12, [32, 32, 36]); return p; }
    case 'rail': case 'powered_rail': case 'powered_rail_on': case 'detector_rail': case 'detector_rail_on': case 'rail_corner': {
      const p = new Px(name).clear(); const wood = [110, 84, 50], iron = name.startsWith('powered') ? [230, 200, 60] : [170, 170, 170];
      if (name === 'rail_corner') { for (const y of [1, 4, 7, 10, 13]) for (let x = 0; x < 16; x++) if (x + y > 10) p.set(x, y, wood), p.set(x, y + 1, shade(wood, -15)); for (let a = 0; a < 16; a++) { const r1 = 13, r2 = 4; for (const r of [r1, r2]) { const x = Math.round(16 - Math.cos(a / 15 * Math.PI / 2) * r), y = Math.round(16 - Math.sin(a / 15 * Math.PI / 2) * r); p.set(Math.min(15, x), Math.min(15, y), iron); } } return p; }
      for (const y of [1, 4, 7, 10, 13]) for (let x = 1; x < 15; x++) { p.set(x, y, wood); p.set(x, y + 1, shade(wood, -20)); }
      for (let y = 0; y < 16; y++) { p.set(2, y, iron); p.set(3, y, shade(iron, -30)); p.set(12, y, iron); p.set(13, y, shade(iron, -30)); }
      if (name.startsWith('powered')) for (let y = 0; y < 16; y += 2) { p.set(7, y, name.endsWith('on') ? [255, 40, 20] : [110, 20, 10]); p.set(8, y, name.endsWith('on') ? [255, 40, 20] : [110, 20, 10]); }
      if (name.startsWith('detector')) { p.rect(5, 5, 6, 6, [120, 120, 120]); p.rect(7, 7, 2, 2, name.endsWith('on') ? [255, 40, 20] : [110, 20, 10]); }
      return p;
    }
    case 'repeater': case 'repeater_on': { const p = noisy(name, '#a0a0a0', 8); const c = name.endsWith('on') ? [255, 40, 20] : [110, 20, 10]; for (let y = 1; y < 15; y++) p.set(7, y, c), p.set(8, y, c); return p; }
    case 'lever': { const p = new Px(name).clear(); for (let y = 2; y < 12; y++) { p.set(7, y, [120, 90, 50]); p.set(8, y, [100, 75, 40]); } return p; }
    case 'piston_side': { const p = planksTex(name, '#a2824a'); for (let y = 4; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, shade([120, 120, 120], (p.r() - 0.5) * 20)); for (let y = 4; y < 16; y++) { p.set(7, y, [90, 90, 90]); p.set(8, y, [90, 90, 90]); } return p; }
    case 'piston_top': return planksTex(name, '#b8945f');
    case 'piston_top_sticky': { const p = planksTex(name, '#b8945f'); p.rect(2, 2, 12, 12, [100, 200, 80], 30); return p; }
    case 'piston_bottom': return noisy(name, '#6a6a6a', 18);
    case 'piston_inner': { const p = noisy(name, '#6a6a6a', 18); p.rect(6, 6, 4, 4, [150, 120, 70]); return p; }
    case 'ladder': { const p = new Px(name).clear(); for (let y = 0; y < 16; y++) { p.set(2, y, [130, 95, 50]); p.set(3, y, [110, 80, 40]); p.set(12, y, [130, 95, 50]); p.set(13, y, [110, 80, 40]); } for (const y of [2, 6, 10, 14]) for (let x = 2; x < 14; x++) p.set(x, y, [150, 110, 60]); return p; }
    case 'oak_door_top': case 'oak_door_bottom': { const p = planksTex(name, '#a8844a'); for (let i = 0; i < 16; i++) { p.set(i, 0, [90, 65, 35]); p.set(0, i, [90, 65, 35]); p.set(15, i, [90, 65, 35]); p.set(i, 15, [90, 65, 35]); } if (name.endsWith('top')) for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if (x !== 7 && x !== 8 && y !== 7 && y !== 8) p.set(x, y, [0, 0, 0], 0); else p.set(14, 2, [60, 60, 60]); if (name.endsWith('bottom')) { p.set(12, 2, [50, 50, 50]); p.set(12, 3, [50, 50, 50]); } return p; }
    case 'oak_trapdoor': { const p = planksTex(name, '#a8844a'); for (let i = 0; i < 16; i++) { p.set(i, 0, [90, 65, 35]); p.set(0, i, [90, 65, 35]); p.set(15, i, [90, 65, 35]); p.set(i, 15, [90, 65, 35]); } for (const [x, y] of [[4, 4], [11, 4], [4, 11], [11, 11]]) p.rect(x - 1, y - 1, 3, 3, [0, 0, 0]).rect(x - 1, y - 1, 3, 3, [60, 45, 25]); return p; }
    case 'pumpkin_side': { const p = noisy(name, '#e08a1d', 16); for (const x of [0, 4, 8, 12]) for (let y = 0; y < 16; y++) p.set(x, y, [180, 100, 20]); return p; }
    case 'pumpkin_top': { const p = noisy(name, '#d8821a', 16); p.rect(6, 6, 4, 4, [100, 80, 30]); return p; }
    case 'melon_side': { const p = noisy(name, '#6a9a1a', 16); for (const x of [1, 5, 9, 13]) for (let y = 0; y < 16; y++) p.set(x, y, [180, 200, 60]); return p; }
    case 'melon_top': return noisy(name, '#7aa82a', 16);
    case 'hay_block_side': { const p = noisy(name, '#c8a01a', 30); for (const y of [3, 12]) for (let x = 0; x < 16; x++) p.set(x, y, [120, 80, 20]); return p; }
    case 'hay_block_top': return noisy(name, '#b8901a', 30);
    case 'bed_top': { const p = noisy(name, '#a01a1a', 14); p.rect(0, 0, 16, 6, [230, 230, 230], 8); return p; }
    case 'bed_side': { const p = new Px(name).clear(); p.rect(0, 7, 16, 3, [160, 26, 26], 14); p.rect(0, 10, 16, 3, [140, 100, 60], 10); p.rect(0, 13, 3, 3, [110, 80, 40]); p.rect(13, 13, 3, 3, [110, 80, 40]); return p; }
    case 'bed_end': { const p = new Px(name).clear(); p.rect(0, 7, 16, 3, [160, 26, 26], 14); p.rect(0, 10, 16, 3, [140, 100, 60], 10); p.rect(0, 13, 3, 3, [110, 80, 40]); p.rect(13, 13, 3, 3, [110, 80, 40]); return p; }
  }
  return noisy(name, '#ff00ff', 0);
}
const ORE_COLS = { coal: ['#2a2a2a', '#111111'], iron: ['#d8a888', '#a87858'], copper: ['#e07a4a', '#5aa880'], gold: ['#f8d838', '#c89a10'], redstone: ['#e81a0a', '#900a05'], lapis: ['#2a4ad0', '#152890'], diamond: ['#5ef0e0', '#1aa898'], emerald: ['#2ae860', '#0a9030'], quartz: ['#f0ece4', '#c8c0b0'] };
function cobble(name, col) {
  const p = new Px(name); const c = PAL(col);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const cell = ((Math.floor((x + (y >> 2) * 3) / 4) * 7 + (y >> 2) * 13) % 5);
    let k = shade(c, (cell - 2) * 9 + (p.r() - 0.5) * 16);
    if (x % 4 === 0 && (y + x) % 3 !== 0 || y % 4 === 0 && (x + y) % 5 !== 0) k = shade(c, -35);
    p.set(x, y, k);
  }
  return p;
}
function bricksTex(name, col, mortar, bh, bw, stone) {
  const p = new Px(name); const c = PAL(col), mo = PAL(mortar);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const row = Math.floor(y / bh); const off = (row % 2) * (bw / 2);
    const isM = y % bh === bh - 1 || (x + off) % bw === bw - 1;
    p.set(x, y, isM ? shade(mo, (p.r() - 0.5) * 10) : shade(c, (p.r() - 0.5) * (stone ? 14 : 24)));
  }
  return p;
}
function metalTex(name, col) {
  const p = new Px(name); const c = PAL(col);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let k = shade(c, (p.r() - 0.5) * 10);
    if (x === 0 || y === 0) k = shade(c, 30); if (x === 15 || y === 15) k = shade(c, -40);
    p.set(x, y, k);
  }
  return p;
}
function buildFallbackTextures() {
  for (const name of TEX.names) {
    if (TEX.src[name]) continue;
    if (TEX.kind[name] === 'item') { TEX.src[name] = { frames: [itemFallback(name).img()], fallback: true }; continue; }
    const px = FALLBACK_PX(name);
    const frames = TEX.anim[name] ? TEX.anim[name].map(f => f.img()) : [px.img()];
    TEX.src[name] = { frames, fallback: true };
  }
}
