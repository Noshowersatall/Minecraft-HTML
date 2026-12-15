// ===== Multiplayer transport: WebRTC data channels with copy/paste invite codes (no server) =====
// Host = the singleplayer world opened to LAN (authoritative). Each joining player gets their own invite code:
//   host: createOffer -> invite code  ->  friend pastes it, createAnswer -> reply code  ->  host pastes reply -> connected.
// Messages are a JSON header plus optional binary payload, fragmented to fit the data channel.
const NET_PROTOCOL = 2; // 2: hardened messages (game mode from the host, player keys, passwords)
const NET_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
// ---- relay (TURN) server: for networks that block direct connections between players ----
// settings.relay = { text, user, pass, only }. text is either a list of turn:/turns: addresses (with the username and
// password fields), or the JSON iceServers block a relay provider hands out (Metered, Cloudflare, Twilio...).
const NetRelay = {
  parse(r) {
    if (!r || !String(r.text || '').trim()) return null;
    const t = String(r.text).trim();
    const a = Math.min(...['[', '{'].map(ch => { const i = t.indexOf(ch); return i < 0 ? Infinity : i; }));
    if (a !== Infinity && !/^turns?:/i.test(t)) {
      // the JSON a provider returns, or a JavaScript snippet such as Metered's "const iceServers = [ { urls: ..., }, ];"
      // (unquoted keys, single quotes, trailing commas, comments are accepted)
      const b = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')); let body = t.slice(a, b + 1);
      let j; try { j = JSON.parse(body); } catch (e) {
        body = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/'([^'\\]*)'/g, '"$1"').replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/,\s*([\]}])/g, '$1');
        try { j = JSON.parse(body); } catch (e2) { throw new Error('The relay settings could not be read. Paste the whole block, including the brackets.'); }
      }
      if (j && j.iceServers) j = j.iceServers; if (!Array.isArray(j)) j = [j];
      const out = j.filter(s => s && s.urls).map(s => ({ urls: s.urls, username: s.username, credential: s.credential }));
      if (!out.length) throw new Error('No relay addresses ("urls") were found in the pasted settings.');
      return out;
    }
    const urls = t.split(/[\s,;]+/).filter(Boolean);
    const bad = urls.find(u => !/^turns?:/i.test(u) && !/^stun:/i.test(u)); if (bad) throw new Error('"' + bad.slice(0, 40) + '" is not a relay address. Addresses start with turn: or turns:');
    return [{ urls, username: r.user || undefined, credential: r.pass || undefined }];
  },
  // the relay this connection uses: the player's own, or (for a joining player without one) the host's from the invite
  config(fromInvite) {
    const s = (Game.instance && Game.instance.settings.relay) || null;
    let mine = null; try { mine = this.parse(s); } catch (e) { mine = null; }
    const inv = fromInvite && Array.isArray(fromInvite.s) ? fromInvite : null;
    const servers = mine || (inv && inv.s) || null;
    const only = !!(mine ? s.only : inv && inv.only);
    return { iceServers: NET_ICE.concat(servers || []), iceTransportPolicy: servers && only ? 'relay' : 'all' };
  },
  // what goes into an invite so the joining player can use the same relay without setting anything up
  forInvite() { const s = Game.instance && Game.instance.settings.relay; let p = null; try { p = this.parse(s); } catch (e) { } if (!p) return null; return { s: p, only: !!s.only }; },
  // gathers candidates with the relay settings and reports whether the relay answered
  async test(r) {
    const servers = this.parse(r); if (!servers) throw new Error('Enter a relay address first.');
    const pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: 'relay' }); const types = new Set();
    pc.onicecandidate = (e) => { if (e.candidate && e.candidate.candidate) { const m = / typ (\w+)/.exec(e.candidate.candidate); if (m) types.add(m[1]); } };
    let err = null; pc.onicecandidateerror = (e) => { err = (e.errorCode ? e.errorCode + ' ' : '') + (e.errorText || ''); };
    pc.createDataChannel('t'); await pc.setLocalDescription(await pc.createOffer());
    await new Promise((res) => { const t = setTimeout(res, 8000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
    pc.close(); return { ok: types.has('relay'), error: err };
  },
};
const NetSec = {
  hex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); },
  async sha256hex(text) { return this.hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); },
  async hmac(keyText, msg) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(keyText), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return this.hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))); },
  nonce() { const b = new Uint8Array(16); crypto.getRandomValues(b); return this.hex(b); },
  same(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; },
};
const NetCodec = {
  async deflate(u8) { const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); },
  // max: the most bytes the result may have (a small compressed packet can expand enormously: a "zip bomb")
  async inflate(u8, max = 64 << 20) {
    const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(u8).catch(() => { }); w.close().catch(() => { });
    const rd = ds.readable.getReader(); const parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { try { rd.cancel(); } catch (e) { } throw new Error('data expands too much'); } parts.push(value); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  },
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
  // invite / reply codes: "BC1." + base64url(deflate(JSON))
  async encodeCode(obj) { return 'BC1.' + this.b64(await this.deflate(new TextEncoder().encode(JSON.stringify(obj)))); },
  async decodeCode(code) {
    const s = String(code || '').slice(0, 300000).replace(/\s+/g, ''); if (!s.startsWith('BC1.')) throw new Error('That is not a Blockcraft invite or reply code.');
    if (s.length > 200000 || !/^BC1\.[A-Za-z0-9_-]+$/.test(s)) throw new Error('The code is incomplete or damaged. Copy the whole code and try again.');
    let o; try { o = JSON.parse(new TextDecoder().decode(await this.inflate(this.unb64(s.slice(4)), 512 << 10))); } catch (e) { throw new Error('The code is incomplete or damaged. Copy the whole code and try again.'); }
    if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.sdp !== 'string' || o.sdp.length > 100000) throw new Error('The code is incomplete or damaged. Copy the whole code and try again.');
    return o;
  },
};
// the largest packet either side will build or accept (a whole region of chunks fits easily), and the largest header
const NET_MAX_PACKET = 48 << 20, NET_MAX_HEADER = 4 << 20;
// One peer connection + ordered reliable data channel
class NetPeer {
  constructor(relayFromInvite) {
    const cfg = NetRelay.config(relayFromInvite); this.usesRelay = cfg.iceServers.length > NET_ICE.length;
    this.pc = new RTCPeerConnection(cfg);
    this.dc = null; this.onmessage = null; this.onopen = null; this.onclose = null;
    this.rx = null; this.queue = []; this.closed = false; this.bytesIn = 0; this.bytesOut = 0; this.lim = null;
    this.pc.onconnectionstatechange = () => { const s = this.pc.connectionState; if ((s === 'failed' || s === 'closed' || s === 'disconnected') && !this.closed) { if (s === 'disconnected') { clearTimeout(this._dt); this._dt = setTimeout(() => { if (this.pc.connectionState === 'disconnected') this.close('Connection lost'); }, 6000); } else this.close(s === 'failed' ? 'Could not reach the other player' : 'Connection closed'); } };
  }
  attach(dc) {
    this.dc = dc; dc.binaryType = 'arraybuffer'; dc.bufferedAmountLowThreshold = 1 << 20;
    dc.onopen = () => { this.onopen && this.onopen(); };
    dc.onclose = () => this.close('Connection closed');
    dc.onmessage = (e) => this.receive(new Uint8Array(e.data));
    dc.onbufferedamountlow = () => this.flush();
  }
  // wait until ICE gathering finishes (or a timeout: offline machines cannot reach the STUN servers)
  gather(ms = this.usesRelay ? 7000 : 3500) { // relay candidates take a little longer
    return new Promise((res) => {
      if (this.pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, ms);
      this.pc.addEventListener('icegatheringstatechange', () => { if (this.pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
  }
  async makeOffer(extra) {
    this.attach(this.pc.createDataChannel('bc', { ordered: true }));
    await this.pc.setLocalDescription(await this.pc.createOffer()); await this.gather();
    return NetCodec.encodeCode(Object.assign({ k: 'offer', p: NET_PROTOCOL, sdp: this.pc.localDescription.sdp }, extra || {}));
  }
  async acceptOffer(offer, extra) {
    this.pc.ondatachannel = (e) => this.attach(e.channel);
    await this.pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer()); await this.gather();
    return NetCodec.encodeCode(Object.assign({ k: 'answer', p: NET_PROTOCOL, sdp: this.pc.localDescription.sdp }, extra || {}));
  }
  async acceptAnswer(ans) { await this.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp }); }
  // incoming limits for a peer that is not trusted (the host sets these for every joined player): the largest packet,
  // and sustained bytes and packets per second (twice that may arrive in a burst). Going past them disconnects the peer.
  limit(o) { this.lim = Object.assign({ maxPacket: NET_MAX_PACKET, bps: 1 << 30, mps: 1 << 20 }, o); this.lim.b = this.lim.bps * 2; this.lim.m = this.lim.mps * 2; this.lim.t = performance.now(); return this; }
  meter(bytes, msgs) {
    const L = this.lim; if (!L) return true; const now = performance.now(); const dt = Math.min(5, (now - L.t) / 1000); L.t = now;
    L.b = Math.min(L.bps * 2, L.b + dt * L.bps) - bytes; L.m = Math.min(L.mps * 2, L.m + dt * L.mps) - msgs;
    if (L.b < -L.bps * 2) { this.rx = null; this.close('Kicked for sending too much data'); return false; }
    if (L.m < -L.mps * 2) { this.rx = null; this.close('Kicked for sending too many packets'); return false; }
    return true;
  }
  get open() { return !!this.dc && this.dc.readyState === 'open' && !this.closed; }
  // ---- framing: [u32 header length][header JSON][binary], split into 16 KB pieces ----
  send(h, bin) {
    if (this.closed) return;
    const hb = new TextEncoder().encode(JSON.stringify(h)); const bl = bin ? bin.length : 0;
    const pkt = new Uint8Array(4 + hb.length + bl); new DataView(pkt.buffer).setUint32(0, hb.length); pkt.set(hb, 4); if (bin) pkt.set(bin, 4 + hb.length);
    const MAX = 16000;
    if (pkt.length + 1 <= MAX) { const f = new Uint8Array(pkt.length + 1); f[0] = 0; f.set(pkt, 1); this.queue.push(f); }
    else {
      for (let o = 0; o < pkt.length; o += MAX - 5) {
        const part = pkt.subarray(o, Math.min(pkt.length, o + MAX - 5));
        const f = new Uint8Array(part.length + 5); f[0] = o === 0 ? 1 : 2; new DataView(f.buffer).setUint32(1, pkt.length); f.set(part, 5); this.queue.push(f);
      }
    }
    this.bytesOut += pkt.length; this.queued = (this.queued || 0) + pkt.length + 1 + 5 * Math.ceil(pkt.length / (16000 - 5));
    // a peer that stops reading would make this queue grow without end
    if (this.queued > (96 << 20)) { this.queue = []; this.queued = 0; this.close('The other player stopped receiving data'); return; }
    this.flush();
  }
  flush() {
    if (!this.open) return;
    while (this.queue.length && this.dc.bufferedAmount < (4 << 20)) { const f = this.queue.shift(); this.queued = Math.max(0, this.queued - f.length); try { this.dc.send(f); } catch (e) { this.close('Send failed'); return; } }
  }
  // Frames come from the other player, so every size in them is checked before it is trusted: a packet may not claim
  // more than NET_MAX_PACKET bytes, pieces must belong to the packet being reassembled and may not overrun it, and the
  // header length must fit inside the packet. A peer that breaks these rules is disconnected.
  receive(f) {
    if (this.closed) return;
    this.bytesIn += f.length; if (!this.meter(f.length, 0)) return;
    const MAXP = this.lim ? this.lim.maxPacket : NET_MAX_PACKET;
    const bad = (why) => { console.warn('net: dropped a malformed packet (' + why + ')'); this.rx = null; this.close('The other player sent damaged data'); };
    if (!f.length) return;
    let pkt = null;
    if (f[0] === 0) { pkt = f.subarray(1); if (this.rx) return bad('piece out of order'); }
    else if (f[0] === 1 || f[0] === 2) {
      if (f.length < 6) return bad('short piece');
      const total = new DataView(f.buffer, f.byteOffset).getUint32(1);
      if (total < 4 || total > MAXP) return bad('size ' + total);
      if (f[0] === 1) this.rx = { buf: new Uint8Array(total), n: 0 };
      else if (!this.rx || this.rx.buf.length !== total) return bad('piece out of order');
      const part = f.subarray(5); if (this.rx.n + part.length > this.rx.buf.length) return bad('piece overruns packet');
      this.rx.buf.set(part, this.rx.n); this.rx.n += part.length;
      if (this.rx.n >= this.rx.buf.length) { pkt = this.rx.buf; this.rx = null; }
    } else return bad('frame type ' + f[0]);
    if (!pkt) return;
    if (!this.meter(0, 1)) return;
    if (pkt.length < 4) return bad('short packet');
    const hl = new DataView(pkt.buffer, pkt.byteOffset).getUint32(0);
    if (hl > pkt.length - 4 || hl > Math.min(NET_MAX_HEADER, MAXP)) return bad('header length ' + hl);
    let h; try { h = JSON.parse(new TextDecoder().decode(pkt.subarray(4, 4 + hl))); } catch (e) { console.warn('bad packet', e); return; }
    if (!h || typeof h !== 'object' || Array.isArray(h) || typeof h.t !== 'string') return;
    const bin = pkt.length > 4 + hl ? pkt.slice(4 + hl) : null;
    try { this.onmessage && this.onmessage(h, bin); } catch (e) { console.error('net message', h && h.t, e); }
  }
  close(reason) {
    if (this.closed) return; this.closed = true; clearTimeout(this._dt);
    try { this.dc && this.dc.close(); } catch (e) { } try { this.pc.close(); } catch (e) { }
    this.onclose && this.onclose(reason || 'Disconnected');
  }
}
// plain-data copy of an entity (numbers, strings, booleans, plain objects/arrays); object references are dropped
function netPlain(e) {
  const out = {};
  const plain = (v, depth) => {
    if (v === null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
    if (depth > 4 || typeof v !== 'object') return undefined;
    const pr = Object.getPrototypeOf(v);
    if (Array.isArray(v)) { if (v.length > 64) return undefined; return v.map(x => { const r = plain(x, depth + 1); return r === undefined ? null : r; }); }
    if (pr !== Object.prototype && pr !== null) return undefined;
    const o = {}; for (const k in v) { const r = plain(v[k], depth + 1); if (r !== undefined) o[k] = r; } return o;
  };
  for (const k of Object.keys(e)) {
    if (k[0] === '_' || k === 'game' || k === 'T' || k === 'eid' || k === 'netProxy' || k === 'netId') continue;
    const r = plain(e[k], 0); if (r !== undefined) out[k] = r;
  }
  return out;
}
const NET_EXTRA_CLASSES = {}; // later entity classes (the thrown trident)
const NET_CLASSES = () => Object.assign({ ItemEntity, FallingBlock, PrimedTNT, Arrow, XPOrb, Mob, Thrown, Minecart, Boat }, NET_EXTRA_CLASSES);
// rebuild an entity from its class name and plain fields (no constructor side effects). The fields come from the other
// player, so only data fields are copied: nothing that would replace a method, the prototype, or a link to another object,
// and the basic numbers must be finite.
const NET_SKIP_FIELDS = new Set(['__proto__', 'constructor', 'prototype', 'game', 'T', 'eid', 'netProxy', 'netId', 'removed', 'target', 'owner', 'shooter', 'rider', 'riders', 'passengers', 'vehicle', 'leash', 'leashHolder', 'parent', 'mother', 'father', 'tick', 'hurt']);
const netOwn = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// fields a class defines as methods or getters/setters on its prototype chain (never overwritten from the network)
const NET_PK = new Map();
const netProtoKeys = (C) => { if (NET_PK.has(C)) return NET_PK.get(C); const ks = new Set(); for (let p = C.prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d.get || d.set || typeof d.value === 'function') ks.add(k); } NET_PK.set(C, ks); return ks; };
const netNum = (v, lo, hi, dflt = 0) => (typeof v === 'number' && Number.isFinite(v)) ? Math.max(lo, Math.min(hi, v)) : dflt;
function netRebuild(game, cls, f) {
  const CL = NET_CLASSES(); if (!netOwn(CL, cls) || !f || typeof f !== 'object' || Array.isArray(f)) return null;
  const C = CL[cls]; const PK = netProtoKeys(C);
  const e = Object.create(C.prototype);
  for (const k of Object.keys(f)) { if (k[0] === '_' || NET_SKIP_FIELDS.has(k) || PK.has(k)) continue; const v = f[k]; if (v !== null && typeof v === 'object' && Object.getPrototypeOf(v) !== Object.prototype && !Array.isArray(v)) continue; e[k] = v; }
  for (const k of ['x', 'y', 'z']) if (typeof e[k] !== 'number' || !Number.isFinite(e[k]) || Math.abs(e[k]) > 3e7) return null;
  if (typeof e.type !== 'string' || e.type.length > 32) return null;
  for (const k of ['w', 'h']) if (k in e) { if (typeof e[k] !== 'number' || !(e[k] > 0) || e[k] > 16) return null; }
  for (const k of ['vx', 'vy', 'vz']) e[k] = netNum(e[k], -10, 10);
  for (const k of ['yaw', 'pitch', 'bodyYaw', 'headYaw', 'headPitch']) if (k in e) e[k] = netNum(e[k], -1e4, 1e4);
  e.dim = (e.dim === 0 || e.dim === 1 || e.dim === 2) ? e.dim : 0;
  e.game = game; e.eid = NEXT_EID++;
  if (e.mobType !== undefined) { if (!netOwn(MOB_TYPES, e.mobType)) return null; e.T = MOB_TYPES[e.mobType]; e.target = null; if ('health' in e) e.health = netNum(e.health, 0, Math.max(1, (e.T.maxHealth || e.T.health || 20) * 4), 1); }
  if ('stack' in e) { e.stack = game.validStack(e.stack); if (!e.stack) return null; }
  if ('fuse' in e) e.fuse = netNum(e.fuse, 0, 400, 80);
  if ('value' in e) e.value = netNum(e.value, 0, 2477) | 0;
  if ('fireTicks' in e) e.fireTicks = netNum(e.fireTicks, 0, 2000) | 0;
  if ('damage' in e && typeof e.damage === 'number') e.damage = netNum(e.damage, 0, 100);
  if ('block' in e) { const b = e.block; if (typeof b !== 'number' || !BLOCKS[b & ID_MASK]) return null; }
  e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false;
  return e;
}
// the fingerprint both sides compare: block/item tables must match for raw block values to mean the same thing
function netFingerprint() { return [SAVE_VERSION, BLOCKS.length, ITEM_ORDER.length, Object.keys(MOB_TYPES).length].join('.'); }

// ---------- shared multiplayer state ----------
const Net = {
  role: null,          // null | 'host' | 'client'
  name: null,
  get active() { return this.role !== null; },
  get isHost() { return this.role === 'host'; },
  get isClient() { return this.role === 'client'; },
  applying: 0,         // >0 while applying authoritative state from the network (never re-forwarded)
  suppressSpawns: 0,   // >0 while a locally predicted action must not create entities
  defaultName() {
    const g = Game.instance; let n = g && g.settings.playerName;
    if (!n) { n = 'Player' + (100 + Math.floor(Math.random() * 900)); if (g) { g.settings.playerName = n; g.saveSettings(); } }
    return n;
  },
  cleanName(n) { let s = String(n || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Player'; if (s in Object.prototype || /^_+$/.test(s)) s = 'Player' + s.replace(/_/g, '').slice(0, 10); return s; },
  // this browser's private player key: proves to a host that a name is ours (generated once, never shown)
  key() { const g = Game.instance; let k = g && g.settings.netKey; if (!k || !/^[A-Za-z0-9_-]{16,128}$/.test(k)) { const b = new Uint8Array(24); crypto.getRandomValues(b); k = NetCodec.b64(b); if (g) { g.settings.netKey = k; g.saveSettings(); } } return k; },
  // players other than the local one, for rendering, name tags and the player list
  others() { return this.isHost ? NetHost.list() : this.isClient ? NetClient.players() : []; },
  allNames() { const me = this.name || this.defaultName(); return [me].concat(this.others().map(p => p.name)); },
};
