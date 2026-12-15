// ===== Server names: join a world by typing the name its host chose =====
// The host's game registers "blockcraft-<name>" on a PeerJS matchmaking server (a free public message relay; the
// protocol of the open-source "peer" server). A joining player sends the name a join request through it; the two games
// then swap the same connection codes the invite-code flow uses (offer -> reply), automatically, and the game itself
// runs over the direct (or relay server) WebRTC connection. Only these small connection messages pass the matchmaking
// server; no world data does.
const LOBBY_DEFAULT = 'wss://0.peerjs.com/peerjs?key=peerjs';
const NetLobby = {
  ws: null, id: null, hosting: null, status: 'off', onStatus: null, pending: new Map(),
  url() { const s = Game.instance.settings; return (s.lobbyServer || LOBBY_DEFAULT).trim(); },
  // server names: 3-24 letters, numbers, spaces, - or _; not case sensitive
  check(name) {
    const n = String(name || '').trim().replace(/\s+/g, ' ');
    if (n.length < 3) return { err: 'A server name needs at least 3 characters.' };
    if (n.length > 24) return { err: 'A server name can have at most 24 characters.' };
    if (!/^[A-Za-z0-9 _-]+$/.test(n)) return { err: 'Use only letters, numbers, spaces, - and _ in the server name.' };
    return { name: n, id: 'blockcraft-' + n.toLowerCase().replace(/[ _]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') };
  },
  token() { return Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12); },
  // ---- one WebSocket to the matchmaking server ----
  open(id, token, onMsg) {
    return new Promise((res, rej) => {
      let ws; const u = this.url(); const sep = u.includes('?') ? '&' : '?';
      try { ws = new WebSocket(u + sep + 'id=' + encodeURIComponent(id) + '&token=' + token + '&version=1.5.4'); } catch (e) { rej(new Error('The matchmaking server address is not valid.')); return; }
      let opened = false; const t = setTimeout(() => { if (!opened) { try { ws.close(); } catch (e) { } rej(new Error('Could not reach the matchmaking server. Check your internet connection.')); } }, 12000);
      ws.onmessage = (e) => {
        if (typeof e.data !== 'string' || e.data.length > 300000) return;
        let m; try { m = JSON.parse(e.data); } catch (err) { return; } if (!m || typeof m !== 'object') return;
        if (m.type === 'OPEN') { opened = true; clearTimeout(t); ws.hb = setInterval(() => { try { ws.send(JSON.stringify({ type: 'HEARTBEAT' })); } catch (err) { } }, 20000); res(ws); return; }
        if (m.type === 'ID-TAKEN') { clearTimeout(t); try { ws.close(); } catch (err) { } rej(Object.assign(new Error('taken'), { taken: true })); return; }
        if (m.type === 'ERROR' && !opened) { clearTimeout(t); try { ws.close(); } catch (err) { } rej(new Error('The matchmaking server refused the connection' + (m.payload && m.payload.msg ? ': ' + m.payload.msg : '.'))); return; }
        onMsg(m);
      };
      ws.onerror = () => { };
      ws.onclose = () => { clearInterval(ws.hb); if (!opened) { clearTimeout(t); rej(new Error('Could not reach the matchmaking server. Check your internet connection.')); } else if (ws.onlost) ws.onlost(); };
    });
  },
  // the public server only forwards messages shaped like PeerJS's own (it closes the connection otherwise), so each
  // message travels as an ICE-candidate message with the game's data in the candidate string
  send(ws, dst, msg) { try { ws.send(JSON.stringify({ type: 'CANDIDATE', dst, payload: { candidate: { candidate: JSON.stringify(msg), sdpMid: '0', sdpMLineIndex: 0 }, type: 'data', connectionId: 'dc_blockcraft' } })); } catch (e) { } },
  unwrap(m) { if (!m || m.type !== 'CANDIDATE' || !m.payload || !m.payload.candidate || typeof m.payload.candidate.candidate !== 'string' || m.payload.candidate.candidate.length > 200000) return null; try { const o = JSON.parse(m.payload.candidate.candidate); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
  setStatus(s, detail) { this.status = s; this.statusDetail = detail || ''; if (this.onStatus) this.onStatus(s); if (UI.screen === 'invite' && UI.data) UI.mc(SCREENS.invite, UI.data); },
  // ---- host: put the open world online under a name ----
  async host(name) {
    const c = this.check(name); if (c.err) throw new Error(c.err);
    this.stopHosting();
    const s = Game.instance.settings; const keep = s.serverTokens || (s.serverTokens = {});
    const token = keep[c.id] || (keep[c.id] = this.token()); Game.instance.saveSettings(); // the same token takes the name back after a reload
    const h = this.hosting = { name: c.name, id: c.id, token, retry: 0 };
    this.setStatus('connecting');
    const connect = async () => {
      try {
        const ws = await this.open(c.id, token, (m) => this.hostMessage(ws, m));
        if (this.hosting !== h) { ws.close(); return; }
        this.ws = ws; h.retry = 0; this.setStatus('online');
        ws.onlost = () => { if (this.hosting !== h) return; this.ws = null; this.setStatus('connecting'); h.timer = setTimeout(connect, Math.min(30000, 2000 * ++h.retry)); };
      } catch (e) {
        if (this.hosting !== h) return;
        if (e.taken) { this.hosting = null; this.setStatus('taken'); return; }
        this.setStatus('offline', e.message); h.timer = setTimeout(connect, Math.min(30000, 3000 * ++h.retry));
      }
    };
    await connect();
    return this.status;
  },
  stopHosting() {
    const h = this.hosting; this.hosting = null; if (h && h.timer) clearTimeout(h.timer);
    if (this.ws) { const ws = this.ws; this.ws = null; ws.onlost = null; try { ws.close(); } catch (e) { } }
    this.status = 'off';
  },
  // Join requests come from anyone on the public matchmaking server, so they are limited: a few at a time, a few per
  // minute, one per requester, and connections that are not finished within a minute are dropped. With a password set,
  // a requester first gets a one-time challenge and must answer with HMAC-SHA256(password, challenge + server + their id),
  // so the password itself never crosses the matchmaking server; five wrong answers lock password attempts for a minute.
  limits: { recent: [], fails: [], lockUntil: 0, challenges: new Map() },
  async hostMessage(ws, m) {
    if (!m || typeof m.src !== 'string' || m.src.length > 80) return;
    const p = this.unwrap(m); if (!p || typeof p.k !== 'string') return;
    const L = this.limits; const now = Date.now(); const err = (msg) => this.send(ws, m.src, { k: 'error', msg });
    if (!Net.isHost) { err('This server is not running a world right now.'); return; }
    if (p.k === 'join') {
      if (p.fp !== netFingerprint() || p.p !== NET_PROTOCOL) { err('The host is using a different version of the game file. Both players need the same Blockcraft HTML file.'); return; }
      L.recent = L.recent.filter(t => now - t < 60000);
      if (L.recent.length >= 12) { err('The server is busy. Try again in a minute.'); return; }
      const lobbyInv = [...NetHost.invites.values()].filter(i => i.lobby);
      if (lobbyInv.length >= 3 || lobbyInv.some(i => i.src === m.src)) { err('The server is busy with other players joining. Try again in a moment.'); return; }
      if (NetHost.list().length >= (NetHost.lan.max || 8)) { err('The server is full (' + (NetHost.lan.max || 8) + ' players).'); return; }
      const pw = NetHost.lan.password;
      if (pw) {
        if (now < L.lockUntil) { err('Too many wrong passwords were tried. Try again in a minute.'); return; }
        const ch = L.challenges.get(m.src);
        if (!p.proof) { if (L.challenges.size > 64) L.challenges.clear(); const n = NetSec.nonce(); L.challenges.set(m.src, { n, t: now }); this.send(ws, m.src, { k: 'challenge', n }); return; }
        L.challenges.delete(m.src);
        const ok = ch && now - ch.t < 60000 && NetSec.same(String(p.proof), await NetSec.hmac(pw, ch.n + '|' + (this.hosting ? this.hosting.id : '') + '|' + m.src));
        if (!ok) { L.fails = L.fails.filter(t => now - t < 60000); L.fails.push(now); if (L.fails.length >= 5) { L.lockUntil = now + 60000; L.fails = []; } err('Wrong password.'); return; }
      }
      L.recent.push(now);
      try {
        const inv = await NetHost.createInvite(); inv.lobby = true; inv.src = m.src; this.pending.set(m.src, inv.id);
        setTimeout(() => { if (NetHost.invites.get(inv.id) === inv) { inv.peer.close('cancelled'); NetHost.invites.delete(inv.id); this.pending.delete(m.src); } }, 60000);
        this.send(ws, m.src, { k: 'invite', code: inv.code });
      } catch (e) { err('The host could not create a connection: ' + e.message); }
    } else if (p.k === 'reply') {
      // the reply has to come from the player the invite was sent to
      try {
        const id = this.pending.get(m.src); if (!id) return;
        const a = await NetCodec.decodeCode(p.code); if (a.i !== id) { err('That reply does not belong to your invite.'); return; }
        await NetHost.acceptReply(p.code); this.pending.delete(m.src);
      } catch (e) { err(e.message); }
    }
  },
  // ---- joining player: find the server by name and connect ----
  async join(name, onStatus, password) {
    const c = this.check(name); if (c.err) throw new Error(c.err);
    const myId = 'blockcraft-join-' + this.token();
    const say = (t) => onStatus && onStatus(t);
    say('Looking for "' + c.name + '"...');
    let ws = null; let done = false; let fail, ok; const finished = new Promise((res, rej) => { ok = res; fail = rej; });
    const end = (err) => { if (done) return; done = true; clearTimeout(timer); setTimeout(() => { try { ws && ws.close(); } catch (e) { } }, 1500); if (err) fail(err); else ok(); };
    const notFound = () => end(new Error('No server called "' + c.name + '" is online. Check the spelling, and that the host has opened their world with that name.'));
    let timer = setTimeout(notFound, 15000);
    try {
      ws = await this.open(myId, this.token(), async (m) => {
        if (done || m.src !== c.id) return;
        if (m.type === 'EXPIRE' || m.type === 'LEAVE') { notFound(); return; }
        const p = this.unwrap(m); if (!p) return;
        if (p.k === 'error') { end(new Error(String(p.msg || 'The host refused the connection.').slice(0, 200))); return; }
        if (p.k === 'challenge') {
          if (!password) { end(Object.assign(new Error('This server needs a password.'), { needPassword: true })); return; }
          if (typeof p.n !== 'string' || !/^[0-9a-f]{32}$/.test(p.n)) return;
          const proof = await NetSec.hmac(password, p.n + '|' + c.id + '|' + myId);
          this.send(ws, c.id, { k: 'join', fp: netFingerprint(), p: NET_PROTOCOL, name: Net.cleanName(Net.defaultName()), proof }); return;
        }
        if (p.k === 'invite' && typeof p.code === 'string') {
          clearTimeout(timer); timer = setTimeout(() => end(new Error('The connection to the host timed out. If either of you is on school, work or public Wi-Fi, set up a relay server (Relay button) and try again.')), 45000);
          say('Found it. Connecting...');
          try {
            const reply = await NetClient.replyToInvite(p.code, (s) => { if (s === 'connected') { say('Connected. Joining the world...'); end(); } });
            this.send(ws, c.id, { k: 'reply', code: reply });
          } catch (e) { end(e); }
        }
      });
    } catch (e) { clearTimeout(timer); throw e; }
    this.send(ws, c.id, { k: 'join', fp: netFingerprint(), p: NET_PROTOCOL, name: Net.cleanName(Net.defaultName()) });
    return finished;
  },
};
// hosting ends with the world
(function () {
  const stop = NetHost.stop;
  NetHost.stop = function (reason) { NetLobby.stopHosting(); return stop.call(this, reason); };
})();

// ---------- Open to LAN: the server name ----------
SCREENS.lan = {
  bg: 'world', escape() { UI.open('pause'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    d.mode = d.mode || (g.player && g.player.gamemode === 'creative' ? 'creative' : 'survival'); if (d.cheats === undefined) d.cheats = !!(g.world && g.world.meta.cheats !== false);
    if (d.server === undefined) d.server = (g.world && g.world.meta.serverName) || g.settings.serverName || ((g.world && g.world.meta.name) || '').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 24);
    const t = (k, fb) => { const v = Tr(k); return v === k ? fb : v; };
    c.centered(30, t('lanServer.title', 'LAN World'));
    c.centered(52, t('lanServer.otherPlayers', 'Settings for Other Players'));
    const modes = ['survival', 'creative', 'adventure', 'spectator'].map(v => ({ v, label: t('gameMode.' + v, v[0].toUpperCase() + v.slice(1)) }));
    c.cycle(cx - 155, 68, 150, 20, t('selectWorld.gameMode', 'Game Mode'), modes, () => d.mode, (v) => d.mode = v);
    c.onOff(cx + 5, 68, 150, 20, t('selectWorld.allowCommands', 'Allow Commands'), () => d.cheats, (v) => d.cheats = v);
    c.text(cx - 155, 96, 'Server name (friends type this to join):', { color: '#a0a0a0' });
    const sn = c.edit(cx - 155, 108, 310, 20, d.server, (v) => { d.server = v; d.err = null; }, { max: 24, hint: 'e.g. Alex World', enter: () => start() });
    c.text(cx - 155, 134, 'Your name:', { color: '#a0a0a0' });
    c.edit(cx - 155, 146, 100, 20, g.settings.playerName || Net.defaultName(), (v) => { g.settings.playerName = Net.cleanName(v); g.saveSettings(); }, { max: 16 });
    if (d.password === undefined) d.password = (g.world && g.world.meta.lanPassword) || '';
    if (d.max === undefined) d.max = (g.world && g.world.meta.lanMax) || 8;
    c.text(cx - 50, 134, 'Password (optional):', { color: '#a0a0a0' });
    c.edit(cx - 50, 146, 100, 20, d.password, (v) => { d.password = v; }, { max: 64, hint: 'none' });
    c.cycle(cx + 55, 146, 100, 20, 'Max', [2, 3, 4, 6, 8, 12, 16].map(v => ({ v, label: String(v) })), () => d.max, (v) => d.max = v);
    if (d.err) NetUI.wrap(c, 172, d.err, '#ff5555');
    else NetUI.wrap(c, 172, d.password ? 'Friends need the server name and the password to join.' : 'Anyone who knows the server name can join: pick something only your friends would guess, or set a password.');
    const start = async () => {
      const chk = NetLobby.check(d.server); if (chk.err) { d.err = chk.err; UI.mc(SCREENS.lan, d); return; }
      if (g.world) g.world.meta.serverName = chk.name; g.settings.serverName = chk.name; g.saveSettings();
      if (g.world) { g.world.meta.lanPassword = d.password || ''; g.world.meta.lanMax = d.max; }
      NetHost.start({ mode: d.mode, cheats: d.cheats, password: String(d.password || ''), max: d.max });
      UI.open('invite', {});
      NetLobby.host(chk.name).catch((e) => { NetLobby.setStatus('offline', e.message); });
    };
    c.button(cx - 75, H - 52, 150, 20, NetUI.relayLabel(), () => UI.open('relay', { back: 'lan', backData: d }), { tooltip: 'Connect through a relay server when your network blocks direct connections' });
    c.button(cx - 155, H - 28, 150, 20, t('lanServer.start', 'Start LAN World'), start);
    c.button(cx + 5, H - 28, 150, 20, Tr('gui.cancel'), () => UI.open('pause'));
    setTimeout(() => sn.focus({ preventScroll: true }), 0);
  },
};
// ---------- the host's server screen (Game Menu > Invite Player...) ----------
SCREENS.invite = {
  bg: 'world', escape() { UI.open('pause'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    const h = NetLobby.hosting; const name = (h && h.name) || (g.world && g.world.meta.serverName) || '';
    c.centered(20, 'Your Server');
    c.centered(42, name ? '"' + name + '"' : '(no name)', { color: '#ffffff' });
    const st = NetLobby.status;
    const line = st === 'online' ? ['Online. Friends join from Multiplayer by typing the server name.', '#55ff55']
      : st === 'connecting' ? ['Connecting to the matchmaking server...', '#ffff55']
        : st === 'taken' ? ['Another world is already online with this name. Choose a different name.', '#ff5555']
          : st === 'offline' ? ['Not reachable: ' + (NetLobby.statusDetail || 'no connection') + ' Retrying...', '#ff5555']
            : ['The server name is not online.', '#a0a0a0'];
    NetUI.wrap(c, 60, line[0] + (st === 'online' && NetHost.lan.password ? ' (password protected)' : ''), line[1]);
    const names = Net.others().map(p => p.name);
    c.centered(92, names.length ? 'Playing: ' + Net.name + ', ' + names.join(', ') : 'Only you are in this world.', { color: '#a0a0a0' });
    if (names.length) c.centered(102, 'Remove a player with /kick <name> or /ban <name> in chat.', { color: '#808080' });
    if (st === 'taken' || st === 'off' || !h) {
      d.server = d.server === undefined ? name : d.server;
      c.text(cx - 150, 110, 'Server name:', { color: '#a0a0a0' });
      c.edit(cx - 150, 122, 246, 20, d.server, (v) => { d.server = v; d.err = null; }, { max: 24, enter: () => go() });
      const go = async () => {
        const chk = NetLobby.check(d.server); if (chk.err) { d.err = chk.err; UI.mc(SCREENS.invite, d); return; }
        if (g.world) g.world.meta.serverName = chk.name; g.settings.serverName = chk.name; g.saveSettings();
        NetLobby.host(chk.name).catch((e) => NetLobby.setStatus('offline', e.message));
      };
      c.button(cx + 100, 122, 50, 20, 'Go', go);
      if (d.err) NetUI.wrap(c, 148, d.err, '#ff5555');
    }
    c.button(cx - 155, H - 52, 150, 20, NetUI.relayLabel(), () => UI.open('relay', { back: 'invite' }), { tooltip: 'Connect through a relay server when your network blocks direct connections' });
    c.button(cx + 5, H - 52, 150, 20, 'Use Invite Codes...', () => UI.open('invitecode', {}), { tooltip: 'Connect by copying codes back and forth instead (works without the matchmaking server)' });
    c.button(cx - 100, H - 28, 200, 20, Tr('gui.done'), () => UI.close());
  },
};
// ---------- Multiplayer: join by server name ----------
SCREENS.join = {
  bg: 'panorama', escape(d) { UI.open('title'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(14, Tr('multiplayer.title') === 'multiplayer.title' ? 'Play Multiplayer' : Tr('multiplayer.title'));
    NetUI.wrap(c, 30, 'Type the server name your friend chose when they opened their world to LAN.');
    c.text(cx - 150, 56, 'Your name:', { color: '#a0a0a0' });
    c.edit(cx - 150, 68, 300, 20, g.settings.playerName || Net.defaultName(), (v) => { g.settings.playerName = Net.cleanName(v); g.saveSettings(); }, { max: 16 });
    c.text(cx - 150, 96, 'Server name:', { color: '#a0a0a0' });
    if (d.server === undefined) d.server = g.settings.lastServer || '';
    if (d.password === undefined) d.password = '';
    c.text(cx - 150, 160, 'Password (only if the server has one):', { color: '#a0a0a0' });
    const pwf = c.edit(cx - 150, 172, 246, 20, d.password, (v) => { d.password = v; }, { max: 64, enter: () => go() });
    try { const inp = pwf.querySelector ? (pwf.querySelector('input') || pwf) : pwf; if (inp && inp.type !== undefined) inp.type = 'password'; } catch (e) { }
    const sn = c.edit(cx - 150, 108, 246, 20, d.server, (v) => { d.server = v; d.err = null; }, { max: 24, hint: 'e.g. Alex World', enter: () => go() });
    const go = async () => {
      if (d.busy) return; const chk = NetLobby.check(d.server); if (chk.err) { d.err = chk.err; UI.mc(SCREENS.join, d); return; }
      g.settings.lastServer = chk.name; g.saveSettings();
      d.busy = true; d.err = null; d.status = null; UI.mc(SCREENS.join, d);
      try { await NetLobby.join(chk.name, (s) => { d.status = s; if (UI.screen === 'join') UI.mc(SCREENS.join, d); }, d.password || null); }
      catch (e) { d.err = e.needPassword ? 'This server needs a password: type it below and press Join again.' : e.message; d.status = null; if (NetClient.peer && !Net.isClient) NetClient.peer.close('cancelled'); }
      d.busy = false; if (UI.screen === 'join') UI.mc(SCREENS.join, d);
    };
    c.button(cx + 100, 108, 50, 20, d.busy ? '...' : 'Join', go, { active: !d.busy });
    if (d.status) NetUI.wrap(c, 136, d.status, '#ffff55');
    if (d.err) NetUI.wrap(c, 136, d.err, '#ff5555');
    c.button(cx - 155, H - 52, 150, 20, NetUI.relayLabel(), () => UI.open('relay', { back: 'join', backData: { server: d.server } }), { tooltip: 'Connect through a relay server when your network blocks direct connections' });
    c.button(cx + 5, H - 52, 150, 20, 'Join with a Code...', () => UI.open('joincode', {}), { tooltip: 'Connect by copying codes back and forth instead (works without the matchmaking server)' });
    c.button(cx - 100, H - 28, 200, 20, Tr('gui.back'), () => { if (NetClient.peer && !Net.isClient) NetClient.peer.close('cancelled'); UI.open('title'); });
    if (!d.busy) setTimeout(() => sn.focus({ preventScroll: true }), 0);
  },
};
for (const k of ['lan', 'invite', 'join', 'invitecode', 'joincode']) UI['scr_' + k] = function (data) { return this.mc(SCREENS[k], data || {}); };
