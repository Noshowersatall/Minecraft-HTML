const zlib = require('zlib'), fs = require('fs');
// --- NBT writer ---
class W { constructor() { this.b = []; } u8(v) { this.b.push(v & 255); } i16(v) { this.u8(v >> 8); this.u8(v); } i32(v) { this.u8(v >>> 24); this.u8(v >>> 16); this.u8(v >>> 8); this.u8(v); }
  str(s) { const e = Buffer.from(s, 'utf8'); this.i16(e.length); for (const x of e) this.u8(x); } f64(v) { const bb = Buffer.alloc(8); bb.writeDoubleBE(v); for (const x of bb) this.u8(x); } f32(v) { const bb = Buffer.alloc(4); bb.writeFloatBE(v); for (const x of bb) this.u8(x); }
  i64(big) { big = BigInt.asUintN(64, BigInt(big)); this.i32(Number(big >> 32n)); this.i32(Number(big & 0xffffffffn)); } }
const T = (t, v) => ({ t, v });
function wv(w, t, v) { switch (t) { case 1: w.u8(v); break; case 2: w.i16(v); break; case 3: w.i32(v); break; case 4: w.i64(v); break; case 5: w.f32(v); break; case 6: w.f64(v); break; case 8: w.str(v); break;
  case 9: { const [et, arr] = v; w.u8(et); w.i32(arr.length); for (const x of arr) wv(w, et, x); break; }
  case 10: { for (const k in v) { const { t: tt, v: vv } = v[k]; w.u8(tt); w.str(k); wv(w, tt, vv); } w.u8(0); break; }
  case 12: { w.i32(v.length); for (const x of v) w.i64(x); break; } } }
const nbt = (root) => { const w = new W(); w.u8(10); w.str(''); wv(w, 10, root); return Buffer.from(w.b); };
const C = (o) => T(10, o), S = (s) => T(8, s), I = (n) => T(3, n), B = (n) => T(1, n), L = (n) => T(4, n), D = (n) => T(6, n), F = (n) => T(5, n), LST = (et, a) => T(9, [et, a]);
// --- a chunk: section Y=4 (y 64..79) ---
const pal = [{ Name: 'minecraft:air' }, { Name: 'minecraft:stone' }, { Name: 'minecraft:oak_stairs', Properties: { facing: 'east', half: 'bottom', shape: 'straight', waterlogged: 'false' } },
  { Name: 'minecraft:chest', Properties: { facing: 'north', type: 'single', waterlogged: 'false' } }, { Name: 'minecraft:oak_fence', Properties: { east: 'false', north: 'false', south: 'false', west: 'false', waterlogged: 'true' } },
  { Name: 'minecraft:frogspawn' }, { Name: 'minecraft:oak_slab', Properties: { type: 'top', waterlogged: 'false' } }, { Name: 'minecraft:oak_sign', Properties: { rotation: '4', waterlogged: 'false' } }];
const idx = new Array(4096).fill(0); const at = (x, y, z) => (y * 16 + z) * 16 + x;
for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) idx[at(x, 0, z)] = 1; // stone floor at y=64
idx[at(1, 1, 1)] = 2; idx[at(2, 1, 2)] = 3; idx[at(3, 1, 3)] = 4; idx[at(4, 1, 4)] = 5; idx[at(5, 1, 5)] = 6; idx[at(6, 1, 6)] = 7;
const bits = 4, per = 16; const longs = []; for (let li = 0; li < 4096 / per; li++) { let v = 0n; for (let k = 0; k < per; k++) v |= BigInt(idx[li * per + k]) << BigInt(k * bits); longs.push(v); }
const palN = pal.map(p => C(Object.assign({ Name: S(p.Name) }, p.Properties ? { Properties: C(Object.fromEntries(Object.entries(p.Properties).map(([k, v]) => [k, S(v)]))) } : {})));
const chunk = C({ DataVersion: I(4671), xPos: I(0), zPos: I(0), yPos: I(-4), Status: S('minecraft:full'),
  sections: LST(10, [C({ Y: B(4), block_states: C({ palette: LST(10, palN.map(x => x.v)), data: T(12, longs) }) }).v]),
  block_entities: LST(10, [C({ id: S('minecraft:sign'), x: I(6), y: I(65), z: I(6), front_text: C({ messages: LST(8, ['"Hi"', '{"text":"there"}', '""', '""']), color: S('red'), has_glowing_text: B(1) }) }).v, C({ id: S('minecraft:chest'), x: I(2), y: I(65), z: I(2), Items: LST(10, [C({ Slot: B(0), id: S('minecraft:diamond'), count: I(7) }).v, C({ Slot: B(5), id: S('minecraft:iron_sword'), count: I(1), components: C({ 'minecraft:enchantments': C({ levels: C({ 'minecraft:sharpness': I(2) }) }) }) }).v]) }).v]) });
const raw = zlib.deflateSync(nbt(chunk.v));
const reg = Buffer.alloc(8192 + Math.ceil((raw.length + 5) / 4096) * 4096);
reg[0] = 0; reg[1] = 0; reg[2] = 2; reg[3] = Math.ceil((raw.length + 5) / 4096);
reg.writeUInt32BE(raw.length + 1, 8192); reg[8196] = 2; raw.copy(reg, 8197);
const level = C({ Data: C({ LevelName: S('Java Test World'), WorldGenSettings: C({ seed: L(-1234567890123n) }), SpawnX: I(8), SpawnY: I(65), SpawnZ: I(8), DayTime: L(1000), Time: L(5000), GameType: I(1), Difficulty: B(2),
  Player: C({ Pos: LST(6, [8.5, 65, 8.5]), Rotation: LST(5, [90, 10]), Dimension: S('minecraft:overworld'), Health: F(15), foodLevel: I(18), Inventory: LST(10, [C({ Slot: B(0), id: S('minecraft:diamond_pickaxe'), count: I(1) }).v, C({ Slot: B(103), id: S('minecraft:iron_helmet'), count: I(1) }).v]) }) }) });
const levelGz = zlib.gzipSync(nbt(level.v));
// --- zip (stored) ---
const files = [['JavaTest/level.dat', levelGz], ['JavaTest/region/r.0.0.mca', reg]];
const parts = [], cd = []; let off = 0;
const crc = (b) => { let c, crcT = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const v of b) x = crcT[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
for (const [name, data] of files) {
  const nb = Buffer.from(name); const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 8); h.writeUInt32LE(crc(data), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26);
  parts.push(h, nb, data);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc(data), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
  cd.push(c, nb); off += 30 + nb.length + data.length;
}
const cdb = Buffer.concat(cd); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
fs.writeFileSync('/tmp/jw/JavaTest.zip', Buffer.concat([...parts, cdb, e])); console.log('ok', fs.statSync('/tmp/jw/JavaTest.zip').size);
