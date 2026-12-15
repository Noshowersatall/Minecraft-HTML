// ===== IndexedDB persistence, world export/import =====
const SAVE_VERSION = 1;            // world meta format version
const EXPORT_MAGIC = 'MCWEBWLD';   // 8 bytes
const EXPORT_VERSION = 1;
class Storage {
  constructor() { this.db = null; this.pendingWrites = 0; this.lastError = null; }
  // save slot: a copy of the game can carry <meta name="blockcraft-profile" content="..."> to keep its own worlds, settings
  // and stored music, separate from every other copy opened in the same browser (file:// pages share one storage)
  static profile() { try { const m = document.querySelector('meta[name="blockcraft-profile"]'); return m && /^[\w-]{1,40}$/.test(m.content) ? m.content : ''; } catch (e) { return ''; } }
  static dbName() { const p = Storage.profile(); return p ? 'mcweb-recreation--' + p : 'mcweb-recreation'; }
  open() {
    return this.opening = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB is not available in this browser context.'));
      const rq = indexedDB.open(Storage.dbName(), 1);
      rq.onupgradeneeded = () => {
        if (Storage.profile()) this.freshProfile = true;
        const db = rq.result;
        if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('chunks')) db.createObjectStore('chunks');
        if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets');
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      rq.onsuccess = () => {
        const db = this.db = rq.result; this.failed = false;
        // the browser can close the connection (another tab upgrading, Safari in the background): forget it so the next
        // call reopens it instead of failing for the rest of the session
        db.onversionchange = () => { db.close(); if (this.db === db) this.db = null; };
        db.onclose = () => { if (this.db === db) this.db = null; };
        if (this.freshProfile) { this.freshProfile = false; this.copyMusicFromMain().catch((e) => console.warn('music copy failed', e)).then(() => res(this)); return; }
        res(this);
      };
      rq.onerror = () => { this.failed = true; rej(rq.error); };
      rq.onblocked = () => { this.failed = true; rej(new Error('Database upgrade blocked by another open tab.')); };
    });
  }
  // a new save slot starts with no worlds and default settings, but keeps the music tracks already imported in the main
  // copy (music is not embedded in the file), so the fresh start still has background music
  async copyMusicFromMain() {
    if (indexedDB.databases) { const list = await indexedDB.databases(); if (!list.some(d => d.name === 'mcweb-recreation')) return; }
    const main = await new Promise((res, rej) => { const r = indexedDB.open('mcweb-recreation'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { } }; });
    try {
      if (!main.objectStoreNames.contains('assets')) return;
      const entries = await new Promise((res, rej) => { const out = []; const rq = main.transaction('assets').objectStore('assets').openCursor(IDBKeyRange.bound('mus:', 'mus:\uffff')); rq.onsuccess = () => { const c = rq.result; if (c) { out.push([c.key, c.value]); c.continue(); } else res(out); }; rq.onerror = () => rej(rq.error); });
      if (!entries.length) return;
      await new Promise((res, rej) => { const t = this.db.transaction('assets', 'readwrite'); const st = t.objectStore('assets'); for (const [k, v] of entries) st.put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
      console.log('fresh save slot: copied', entries.length, 'music tracks');
    } finally { main.close(); }
  }
  // reopen the database after it stopped answering or was closed (rate-limited)
  recover() {
    const now = performance.now(); if (now - (this._recT || 0) < 3000) return this.opening; this._recT = now;
    const old = this.db; this.db = null; try { old && old.close(); } catch (e) { }
    return this.open().catch((e) => { console.warn('reopening the database failed', e); });
  }
  tx(stores, mode, fn, retried) {
    if (!this.db && this.opening) return this.opening.then(() => this.tx(stores, mode, fn, retried)); // calls made while the database is still opening wait for it
    if (!this.db && !retried) return Promise.resolve(this.recover()).then(() => this.tx(stores, mode, fn, true));
    return new Promise((res, rej) => {
      let t;
      try { t = this.db.transaction(stores, mode); }
      catch (e) { if (!retried && e && e.name === 'InvalidStateError') { Promise.resolve(this.recover()).then(() => this.tx(stores, mode, fn, true)).then(res, rej); return; } throw e; }
      let result;
      t.oncomplete = () => res(result);
      t.onerror = () => { this.lastError = t.error; rej(t.error); };
      t.onabort = () => { this.lastError = t.error; rej(t.error || new Error('transaction aborted')); };
      result = fn(t);
    });
  }
  req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async listWorlds() { if (!this.db && this.opening) await this.opening; const t = this.db.transaction('worlds'); const all = await this.req(t.objectStore('worlds').getAll()); return all.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0)); }
  async getWorld(id) { if (!this.db && this.opening) await this.opening; return this.req(this.db.transaction('worlds').objectStore('worlds').get(id)); }
  async putWorld(meta) { this.pendingWrites++; try { await this.tx(['worlds'], 'readwrite', t => t.objectStore('worlds').put(meta)); } finally { this.pendingWrites--; } }
  chunkKey(wid, dim, cx, cz) { return wid + '|' + dim + '|' + cx + ',' + cz; }
  async loadChunk(wid, dim, cx, cz) {
    if (!this.db && this.opening) await this.opening.catch(() => { });
    // no database at all (private browsing without storage): nothing is saved, so nothing to load. A database that is only
    // temporarily closed is an error instead: answering "not saved" would replace the player's builds with new terrain.
    if (!this.db) { if (this.failed) return null; throw new Error('the browser database is closed'); }
    return this.req(this.db.transaction('chunks').objectStore('chunks').get(this.chunkKey(wid, dim, cx, cz)));
  }
  async saveChunks(wid, dim, list) {
    if (!list.length) return;
    this.pendingWrites++;
    try { await this.tx(['chunks'], 'readwrite', t => { const s = t.objectStore('chunks'); for (const c of list) s.put(c, this.chunkKey(wid, dim, c.cx, c.cz)); }); }
    finally { this.pendingWrites--; }
  }
  // atomic save of meta + chunk batch
  async saveAll(meta, chunkBatches) {
    this.pendingWrites++;
    try {
      await this.tx(['worlds', 'chunks'], 'readwrite', t => {
        const s = t.objectStore('chunks');
        for (const { dim, list } of chunkBatches) for (const c of list) s.put(c, this.chunkKey(meta.id, dim, c.cx, c.cz));
        t.objectStore('worlds').put(meta);
      });
    } finally { this.pendingWrites--; }
  }
  async deleteWorld(id) {
    await this.tx(['worlds', 'chunks'], 'readwrite', t => {
      t.objectStore('worlds').delete(id);
      t.objectStore('chunks').delete(IDBKeyRange.bound(id + '|', id + '|￿'));
    });
  }
  async allChunks(id) {
    return new Promise((res, rej) => {
      const out = []; const t = this.db.transaction('chunks');
      const rq = t.objectStore('chunks').openCursor(IDBKeyRange.bound(id + '|', id + '|￿'));
      rq.onsuccess = () => { const c = rq.result; if (c) { const dim = +c.key.split('|')[1]; out.push({ dim, data: c.value }); c.continue(); } else res(out); };
      rq.onerror = () => rej(rq.error);
    });
  }
  async kvGet(k) { if (!this.db && this.opening) await this.opening; return this.req(this.db.transaction('kv').objectStore('kv').get(k)); }
  async kvSet(k, v) { return this.tx(['kv'], 'readwrite', t => t.objectStore('kv').put(v, k)); }
  async assetPut(k, v) { return this.tx(['assets'], 'readwrite', t => t.objectStore('assets').put(v, k)); }
  async assetGet(k) { if (!this.db && this.opening) await this.opening; return this.req(this.db.transaction('assets').objectStore('assets').get(k)); }
  async assetsAll() {
    return new Promise((res, rej) => {
      const out = {}; const t = this.db.transaction('assets');
      const rq = t.objectStore('assets').openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      rq.onerror = () => rej(rq.error);
    });
  }
  async assetsClear() { return this.tx(['assets'], 'readwrite', t => t.objectStore('assets').clear()); }
  // ---- export / import ----
  async exportWorld(id) {
    const meta = await this.getWorld(id); if (!meta) throw new Error('World not found');
    const chunks = await this.allChunks(id);
    const index = []; const bodies = []; let off = 0;
    for (const { dim, data } of chunks) {
      const secRefs = data.sections.map(s => { if (!s) return null; const b = new Uint8Array(s.buffer, s.byteOffset, s.byteLength); const r = [off, b.length]; bodies.push(b); off += b.length; return r; });
      index.push({ dim, f: data.f, cx: data.cx, cz: data.cz, palette: data.palette, be: data.be, ents: data.ents, sections: secRefs });
    }
    const header = { format: 'mcweb-world', exportVersion: EXPORT_VERSION, saveVersion: SAVE_VERSION, note: 'Browser recreation save. Not a Minecraft Java world.', meta, chunks: index };
    const hbytes = new TextEncoder().encode(JSON.stringify(header));
    const total = 8 + 4 + 4 + hbytes.length + off + 4;
    const out = new Uint8Array(total); const dv = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) out[i] = EXPORT_MAGIC.charCodeAt(i);
    dv.setUint32(8, EXPORT_VERSION, true); dv.setUint32(12, hbytes.length, true);
    out.set(hbytes, 16); let p = 16 + hbytes.length;
    for (const b of bodies) { out.set(b, p); p += b.length; }
    dv.setUint32(p, crc32(out.subarray(0, p)), true);
    let blob = new Blob([out], { type: 'application/octet-stream' });
    if (typeof CompressionStream !== 'undefined') blob = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    return { blob, name: (meta.name || 'world').replace(/[^\w\- ]+/g, '_') + '.mcworld.bin' };
  }
  // Validates fully BEFORE writing anything. Always creates a NEW world (never overwrites).
  async parseImport(file) {
    let buf = new Uint8Array(await file.arrayBuffer());
    if (buf.length < 2) throw new Error('File is empty.');
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the file (no DecompressionStream).');
      try { buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
      catch (e) { throw new Error('File is corrupt (gzip data could not be decompressed).'); }
    }
    if (buf.length < 20) throw new Error('File is too small to be a world export.');
    for (let i = 0; i < 8; i++) if (buf[i] !== EXPORT_MAGIC.charCodeAt(i)) throw new Error('Not a world export from this game (bad file signature). Minecraft Java worlds (.zip / level.dat) are not supported.');
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const ver = dv.getUint32(8, true);
    if (ver > EXPORT_VERSION) throw new Error('This export was made by a newer version of the game (export v' + ver + ').');
    const hl = dv.getUint32(12, true);
    if (16 + hl + 4 > buf.length) throw new Error('File is truncated (header).');
    const crcStored = dv.getUint32(buf.length - 4, true);
    if (crc32(buf.subarray(0, buf.length - 4)) !== crcStored) throw new Error('File is corrupt (checksum mismatch).');
    let header;
    try { header = JSON.parse(new TextDecoder().decode(buf.subarray(16, 16 + hl))); } catch (e) { throw new Error('File is corrupt (header is not valid JSON).'); }
    if (header.format !== 'mcweb-world' || !header.meta || !Array.isArray(header.chunks)) throw new Error('Unrecognised export header.');
    if ((header.saveVersion || 0) > SAVE_VERSION) throw new Error('World was saved by a newer version of the game.');
    const m = header.meta;
    if (typeof m.seed !== 'string' || !/^-?\d+$/.test(m.seed)) throw new Error('World seed is missing or invalid.');
    const bodyStart = 16 + hl, bodyEnd = buf.length - 4;
    const chunks = [];
    for (const c of header.chunks) {
      if (!Number.isInteger(c.cx) || !Number.isInteger(c.cz) || (c.dim !== 0 && c.dim !== 1 && c.dim !== 2) || !Array.isArray(c.palette) || !Array.isArray(c.sections) || c.sections.length !== SECTIONS) throw new Error('Corrupt chunk entry in export.');
      const sections = c.sections.map(r => {
        if (!r) return null;
        const [o, l] = r; if (l !== 8192 || bodyStart + o + l > bodyEnd) throw new Error('Corrupt chunk section data.');
        return new Uint16Array(buf.slice(bodyStart + o, bodyStart + o + l).buffer);
      });
      const unknown = c.palette.filter(n => BID[n] === undefined);
      if (unknown.length) console.warn('Import: unknown blocks become air:', unknown);
      chunks.push({ dim: c.dim, data: { f: c.f, cx: c.cx, cz: c.cz, palette: c.palette, sections, be: c.be || [], ents: c.ents || [] } });
    }
    return { meta: m, chunks };
  }
  async importWorld(file) {
    const { meta, chunks } = await this.parseImport(file);
    const existing = await this.listWorlds();
    const newId = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    let name = (meta.name || 'Imported World') + ' (imported)'; let k = 2;
    while (existing.some(w => w.name === name)) name = (meta.name || 'Imported World') + ' (imported ' + (k++) + ')';
    const nm = Object.assign({}, meta, { id: newId, name, lastPlayed: Date.now(), importedAt: Date.now() });
    await this.tx(['worlds', 'chunks'], 'readwrite', t => {
      const s = t.objectStore('chunks');
      for (const { dim, data } of chunks) s.put(data, this.chunkKey(newId, dim, data.cx, data.cz));
      t.objectStore('worlds').put(nm);
    });
    return nm;
  }
  async estimate() { try { return navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (e) { return null; } }
  async persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
}
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
