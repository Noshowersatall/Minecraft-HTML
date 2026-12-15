// ===== Command parser, executor and autocomplete =====
const ENTITY_TYPES = ['pig', 'cow', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'spider', 'item', 'tnt', 'falling_block', 'experience_orb', 'arrow', 'player'];
class CmdError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }
const Commands = {
  defs: null,
  build() {
    const O = (s) => Object.assign({ opt: true }, s);
    const lit = (...names) => ({ lit: names });
    const pos = (n) => [{ name: n + 'x', type: 'coord', axis: 0 }, { name: n + 'y', type: 'coord', axis: 1 }, { name: n + 'z', type: 'coord', axis: 2 }];
    const opos = (n) => pos(n).map(O);
    this.defs = {
      help: { usage: '/help [<command>]', v: [[O({ name: 'command', type: 'command' })]] },
      gamemode: { usage: '/gamemode <gamemode> [<target>]', v: [[{ name: 'gamemode', type: 'gamemode' }, O({ name: 'target', type: 'players' })]] },
      give: { usage: '/give <targets> <item> [<count>]', v: [[{ name: 'targets', type: 'players' }, { name: 'item', type: 'item' }, O({ name: 'count', type: 'int', min: 1, max: 6400 })]] },
      tp: { usage: '/tp <destination> | /tp <location> | /tp <targets> <location> [<yaw> <pitch>] | /tp <targets> <destination>', v: [[{ name: 'destination', type: 'entity' }], [...pos('loc')], [{ name: 'targets', type: 'entities' }, ...pos('loc'), O({ name: 'yaw', type: 'rot' }), O({ name: 'pitch', type: 'rot' })], [{ name: 'targets', type: 'entities' }, { name: 'destination', type: 'entity' }]] },
      time: { usage: '/time (add|query|set) ...', v: [[lit('set'), { name: 'time', type: 'timeval' }], [lit('add'), { name: 'time', type: 'time' }], [lit('query'), { name: 'what', type: 'enum', values: ['daytime', 'gametime', 'day'] }]] },
      weather: { usage: '/weather (clear|rain|thunder) [<duration>]', v: [[{ name: 'type', type: 'enum', values: ['clear', 'rain', 'thunder'] }, O({ name: 'duration', type: 'time' })]] },
      seed: { usage: '/seed', v: [[]] },
      setblock: { usage: '/setblock <pos> <block> [destroy|keep|replace]', v: [[...pos('p'), { name: 'block', type: 'block' }, O({ name: 'mode', type: 'enum', values: ['destroy', 'keep', 'replace'] })]] },
      fill: { usage: '/fill <from> <to> <block> [destroy|hollow|keep|outline|replace [<filter>]]', v: [[...pos('a'), ...pos('b'), { name: 'block', type: 'block' }, O({ name: 'mode', type: 'enum', values: ['destroy', 'hollow', 'keep', 'outline', 'replace'] }), O({ name: 'filter', type: 'block' })]] },
      kill: { usage: '/kill [<targets>]', v: [[O({ name: 'targets', type: 'entities' })]] },
      spawnpoint: { usage: '/spawnpoint [<targets>] [<pos>] [<angle>]', v: [[O({ name: 'targets', type: 'players' }), ...opos('p'), O({ name: 'angle', type: 'rot' })]] },
      setworldspawn: { usage: '/setworldspawn [<pos>]', v: [[...opos('p')]] },
      gamerule: { usage: '/gamerule <rule> [<value>]', v: [[{ name: 'rule', type: 'gamerule' }, O({ name: 'value', type: 'ruleval' })]] },
      clear: { usage: '/clear [<targets>] [<item>] [<maxCount>]', v: [[O({ name: 'targets', type: 'players' }), O({ name: 'item', type: 'item' }), O({ name: 'max', type: 'int', min: 0 })]] },
      effect: { usage: '/effect (give|clear) ...', v: [[lit('give'), { name: 'targets', type: 'entities' }, { name: 'effect', type: 'effect' }, O({ name: 'seconds', type: 'duration' }), O({ name: 'amplifier', type: 'int', min: 0, max: 255 }), O({ name: 'hideParticles', type: 'bool' })], [lit('clear'), O({ name: 'targets', type: 'entities' }), O({ name: 'effect', type: 'effect' })]] },
      summon: { usage: '/summon <entity> [<pos>]', v: [[{ name: 'entity', type: 'entitytype' }, ...opos('p')]] },
      difficulty: { usage: '/difficulty [peaceful|easy|normal|hard]', v: [[O({ name: 'difficulty', type: 'enum', values: ['peaceful', 'easy', 'normal', 'hard'] })]] },
      say: { usage: '/say <message>', v: [[{ name: 'message', type: 'greedy' }]] },
      me: { usage: '/me <action>', v: [[{ name: 'action', type: 'greedy' }]] },
      xp: { usage: '/xp (add|set|query) <targets> [<amount>] [points|levels]', v: [[lit('add', 'set'), { name: 'targets', type: 'players' }, { name: 'amount', type: 'int' }, O({ name: 'unit', type: 'enum', values: ['points', 'levels'] })], [lit('query'), { name: 'targets', type: 'player' }, { name: 'unit', type: 'enum', values: ['points', 'levels'] }]] },
      list: { usage: '/list', v: [[]] },
      enchant: { usage: '/enchant <targets> <enchantment> [<level>]', v: [[{ name: 'targets', type: 'entities' }, { name: 'enchantment', type: 'enchantment' }, O({ name: 'level', type: 'int', min: 0 })]] },
    };
    this.defs.teleport = this.defs.tp; this.defs.experience = this.defs.xp;
  },
  tokenize(s) {
    const toks = []; let i = 0;
    while (i < s.length) {
      while (s[i] === ' ') i++;
      if (i >= s.length) break;
      const start = i; let depth = 0, q = false;
      while (i < s.length) {
        const c = s[i];
        if (c === '"' ) q = !q;
        else if (!q && (c === '[' || c === '{')) depth++;
        else if (!q && (c === ']' || c === '}')) depth--;
        else if (!q && depth <= 0 && c === ' ') break;
        i++;
      }
      toks.push({ t: s.slice(start, i), s: start, e: i });
    }
    return toks;
  },
  ctx(g) { const p = g.player; return { g, p, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch }; },
  // ---- argument parsers: return value or throw CmdError ----
  parseArg(spec, tok, ctx, all, idx) {
    const t = tok.t; const g = ctx.g;
    switch (spec.type) {
      case 'int': { if (!/^-?\d+$/.test(t)) throw new CmdError(/^-?[\d.]+$/.test(t) ? "Invalid integer '" + t + "'" : 'Expected integer', tok.s); const v = parseInt(t, 10); if (spec.min !== undefined && v < spec.min) throw new CmdError(`Integer must not be less than ${spec.min}, found ${v}`, tok.s); if (spec.max !== undefined && v > spec.max) throw new CmdError(`Integer must not be more than ${spec.max}, found ${v}`, tok.s); return v; }
      case 'bool': if (t !== 'true' && t !== 'false') throw new CmdError("Invalid boolean, expected 'true' or 'false' but found '" + t + "'", tok.s); return t === 'true';
      case 'enum': if (!spec.values.includes(t)) throw new CmdError('Incorrect argument for command', tok.s); return t;
      case 'gamemode': { const m = { survival: 'survival', creative: 'creative', adventure: 'adventure', spectator: 'spectator' }[t]; if (!m) throw new CmdError("Unknown game mode: " + t, tok.s); return m; }
      case 'coord': {
        if (!/^([~^]-?(\d+(\.\d*)?|\.\d+)?|-?(\d+(\.\d*)?|\.\d+))$/.test(t)) throw new CmdError(t === '' ? 'Expected a coordinate' : 'Invalid position: ' + t, tok.s);
        return { rel: t[0] === '~', local: t[0] === '^', v: t[0] === '~' || t[0] === '^' ? (t.length > 1 ? parseFloat(t.slice(1)) : 0) : parseFloat(t), raw: t };
      }
      case 'rot': { if (!/^~?-?(\d+(\.\d*)?)?$/.test(t) || t === '') throw new CmdError('Invalid rotation: ' + t, tok.s); return { rel: t[0] === '~', v: t.length > (t[0] === '~' ? 1 : 0) ? parseFloat(t.replace('~', '')) : 0 }; }
      case 'item': { const id = t.replace(/^minecraft:/, '').replace(/\{.*$/, ''); if (!ITEMS[id]) throw new CmdError("Unknown item '" + (t.includes(':') ? t : 'minecraft:' + t) + "'", tok.s); return id; }
      case 'block': return this.parseBlock(t, tok.s);
      case 'entitytype': { const id = t.replace(/^minecraft:/, ''); if (!MOB_TYPES[id] && !['tnt', 'item', 'experience_orb', 'falling_block', 'lightning_bolt'].includes(id)) throw new CmdError("Can't find element '" + (t.includes(':') ? t : 'minecraft:' + t) + "' of type 'minecraft:entity_type'", tok.s); return id; }
      case 'enchantment': { const id = t.replace(/^minecraft:/, ''); if (!ENCHANTS[id]) throw new CmdError("Can't find element '" + (t.includes(':') ? t : 'minecraft:' + t) + "' of type 'minecraft:enchantment'", tok.s); return id; }
      case 'effect': { const id = t.replace(/^minecraft:/, ''); if (!EFFECTS[id]) throw new CmdError("Can't find element '" + (t.includes(':') ? t : 'minecraft:' + t) + "' of type 'minecraft:mob_effect'", tok.s); return id; }
      case 'duration': if (t === 'infinite') return -1; if (!/^\d+$/.test(t)) throw new CmdError('Expected integer', tok.s); { const v = +t; if (v > 1000000) throw new CmdError('Integer must not be more than 1000000, found ' + v, tok.s); return v; }
      case 'time': case 'timeval': {
        if (spec.type === 'timeval' && ['day', 'night', 'noon', 'midnight'].includes(t)) return { day: 1000, night: 13000, noon: 6000, midnight: 18000 }[t];
        const m = t.match(/^(\d+(\.\d+)?)([dst]?)$/); if (!m) throw new CmdError(t === '' ? 'Expected time' : "Invalid unit", tok.s);
        const n = parseFloat(m[1]) * ({ d: 24000, s: 20, t: 1, '': 1 }[m[3]]); return Math.round(n);
      }
      case 'gamerule': { const k = t.replace(/^minecraft:/, ''); if (GAMERULES[k]) return k; const old = Object.keys(GAMERULES).find(r => GAMERULES[r].old === k); throw new CmdError("Unknown game rule '" + t + "'" + (old ? ` (in 1.21.11 it is called '${old}')` : ''), tok.s); }
      case 'ruleval': return t;
      case 'greedy': return all.slice(idx).map(x => x.t).join(' ');
      case 'command': { if (!this.defs[t]) throw new CmdError('Unknown command: ' + t, tok.s); return t; }
      case 'players': case 'player': case 'entities': case 'entity': {
        const list = this.selector(t, ctx, tok.s, spec.type);
        if ((spec.type === 'player' || spec.type === 'entity') && list.length > 1) throw new CmdError('Only one entity is allowed, but the provided selector allows more than one', tok.s);
        return list;
      }
    }
    throw new CmdError('Unsupported argument type', tok.s);
  },
  selector(t, ctx, at, type) {
    const g = ctx.g; const p = g.player;
    const players = type === 'players' || type === 'player';
    if (!t.startsWith('@')) {
      if (t === 'Player' || t.toLowerCase() === 'player') return [p];
      if (/^[A-Za-z0-9_]{1,16}$/.test(t)) throw new CmdError('No player was found', at);
      throw new CmdError('Invalid name or UUID', at);
    }
    const m = t.match(/^@([pares])(\[(.*)\])?$/); if (!m) throw new CmdError('Unknown selector type \'' + t.slice(0, 2) + '\'', at);
    const kind = m[1]; const opts = {};
    if (m[3] !== undefined && m[3].trim()) for (const part of m[3].split(',')) { const kv = part.split('='); if (kv.length !== 2) throw new CmdError('Expected value for option \'' + kv[0].trim() + '\'', at); opts[kv[0].trim()] = kv[1].trim(); }
    if (players && kind === 'e' && !(opts.type === 'player' || opts.type === 'minecraft:player')) throw new CmdError('Only players may be affected by this command, but the provided selector includes entities', at);
    let list;
    if (kind === 's') list = [p]; else if (kind === 'p' || kind === 'a' || kind === 'r') list = [p];
    else list = [p].concat(g.entities.filter(e => !e.removed && e.dim === p.dim && !e.dead));
    if (kind !== 'a' && kind !== 'e' && list.length && p.dead && kind !== 's') list = [];
    if (opts.type) {
      let neg = opts.type.startsWith('!'); const ty = opts.type.replace('!', '').replace('minecraft:', '');
      if (!ENTITY_TYPES.includes(ty)) throw new CmdError("Unknown entity type '" + opts.type + "'", at);
      const match = (e) => (ty === 'player' && e.isPlayer) || (e.isMob && e.mobType === ty) || (ty === 'item' && e.type === 'item') || (ty === 'tnt' && e.type === 'tnt') || (ty === 'experience_orb' && e.type === 'xp') || (ty === 'arrow' && e.type === 'arrow') || (ty === 'falling_block' && e.type === 'falling');
      list = list.filter(e => neg ? !match(e) : match(e));
    }
    if (opts.distance) {
      const mm = opts.distance.match(/^(\d*\.?\d*)(\.\.)?(\d*\.?\d*)$/); if (!mm) throw new CmdError('Invalid distance', at);
      let lo = 0, hi = Infinity; if (mm[2]) { if (mm[1]) lo = +mm[1]; if (mm[3]) hi = +mm[3]; } else { lo = hi = +mm[1]; }
      list = list.filter(e => { const d = Math.hypot(e.x - ctx.x, e.y - ctx.y, e.z - ctx.z); return d >= lo && d <= hi; });
    }
    if (opts.gamemode) list = list.filter(e => e.isPlayer && e.gamemode === opts.gamemode.replace('!', '') !== opts.gamemode.startsWith('!'));
    const sort = opts.sort || (kind === 'p' ? 'nearest' : kind === 'r' ? 'random' : 'arbitrary');
    if (sort === 'nearest') list.sort((a, b) => Math.hypot(a.x - ctx.x, a.y - ctx.y, a.z - ctx.z) - Math.hypot(b.x - ctx.x, b.y - ctx.y, b.z - ctx.z));
    if (sort === 'furthest') list.sort((a, b) => Math.hypot(b.x - ctx.x, b.y - ctx.y, b.z - ctx.z) - Math.hypot(a.x - ctx.x, a.y - ctx.y, a.z - ctx.z));
    if (sort === 'random') list.sort(() => Math.random() - 0.5);
    let limit = opts.limit !== undefined ? parseInt(opts.limit, 10) : (kind === 'p' || kind === 'r' || kind === 's') ? 1 : Infinity;
    if (opts.limit !== undefined && !(limit >= 1)) throw new CmdError('Limit must be at least 1', at);
    return list.slice(0, limit);
  },
  BLOCK_PROPS: {
    axis: (def, v) => def.axisBlock ? { y: 0, x: 1, z: 2 }[v] : undefined,
    facing: (def, v) => ({ north: 0, south: 1, west: 2, east: 3, down: 4, up: 5 })[v],
    type: (def, v) => def.slab ? { bottom: 0, top: 1, double: 2 }[v] : undefined,
    half: (def, v) => def.stairs ? ({ bottom: 0, top: 4 })[v] : def.trapdoor ? ({ bottom: 0, top: 8 })[v] : undefined,
    lit: (def, v) => v === 'true' ? 1 : v === 'false' ? 0 : undefined,
    power: (def, v) => /^\d+$/.test(v) && +v <= 15 ? +v : undefined,
    age: (def, v) => /^\d+$/.test(v) && +v <= 15 ? +v : undefined,
    level: (def, v) => /^\d+$/.test(v) && +v <= 15 ? +v : undefined,
    layers: (def, v) => /^\d+$/.test(v) && +v >= 1 && +v <= 8 ? +v - 1 : undefined,
    moisture: (def, v) => /^\d+$/.test(v) && +v <= 7 ? +v : undefined,
    open: (def, v) => v === 'true' ? 4 : v === 'false' ? 0 : undefined,
    hanging: (def, v) => def.lantern ? (v === 'true' ? 1 : v === 'false' ? 0 : undefined) : undefined,
    delay: (def, v) => /^[1-4]$/.test(v) ? (+v - 1) << 2 : undefined,
    persistent: (def, v) => v === 'true' ? 1 : 0,
  },
  parseBlock(t, at) {
    const m = t.match(/^(minecraft:)?([a-z0-9_]+)(\[(.*)\])?(\{.*\})?$/);
    if (!m) throw new CmdError('Invalid block: ' + t, at);
    const id = BID[m[2]]; if (id === undefined || m[2] === 'piston_head') throw new CmdError("Unknown block type 'minecraft:" + m[2] + "'", at);
    const def = BLOCKS[id]; let meta = 0;
    if (m[4]) for (const kv of m[4].split(',')) {
      if (!kv.trim()) continue;
      const [k, v] = kv.split('=').map(s => s && s.trim());
      const f = this.BLOCK_PROPS[k];
      if (!f) throw new CmdError(`Block minecraft:${m[2]} does not have a property '${k}' (or it is not supported here)`, at);
      const r = f(def, v); if (r === undefined) throw new CmdError(`Block minecraft:${m[2]} does not accept '${v}' for ${k} property`, at);
      if (k === 'facing' && def.facingBlock || k === 'facing' && (def.stairs || def.redstone === 'repeater' || def.door || def.bed || def.trapdoor || def.gate)) meta |= r & 3;
      else if (k === 'age' && def.fire) meta |= r << 1;
      else if (k === 'facing' && def.piston) meta |= r;
      else if (k === 'facing' && def.model === 'torch') meta = r < 4 ? 1 + OPP[r] : 0;
      else if (k === 'lit') { if (def.id === BID.furnace) meta |= r ? 4 : 0; else if (def.id === BID.redstone_torch) meta |= r ? 0 : 8; else meta |= r; }
      else if (k === 'open' && def.door) meta |= r; else meta |= r;
    }
    if (def.fluid && m[4] === undefined) meta = 0;
    return { v: mkb(id, meta & 63), name: m[2] };
  },
  // ---- parse a full command against variants ----
  parse(g, input) {
    const toks = this.tokenize(input);
    if (!toks.length) throw new CmdError('Unknown or incomplete command, see below for error', 0);
    const name = toks[0].t.replace(/^minecraft:/, '');
    const def = this.defs[name];
    if (!def) throw new CmdError('Unknown or incomplete command, see below for error', 0);
    const ctx = this.ctx(g);
    let bestErr = null, bestPos = -1;
    for (const variant of def.v) {
      const args = {}; let ti = 1, ok = true;
      for (let si = 0; si < variant.length; si++) {
        const spec = variant[si];
        if (ti >= toks.length) { if (!spec.opt) { ok = false; const e = new CmdError('Unknown or incomplete command, see below for error', input.length); if (input.length >= bestPos) { bestErr = e; bestPos = input.length; } } break; }
        const tok = toks[ti];
        try {
          if (spec.lit) { if (!spec.lit.includes(tok.t)) throw new CmdError('Incorrect argument for command', tok.s); args['_' + si] = tok.t; ti++; continue; }
          args[spec.name] = this.parseArg(spec, tok, ctx, toks, ti);
          if (spec.type === 'greedy') { ti = toks.length; break; }
          ti++;
        } catch (e) { ok = false; if (e.pos >= bestPos) { bestErr = e; bestPos = e.pos; } break; }
      }
      if (ok && ti < toks.length) { ok = false; const e = new CmdError('Incorrect argument for command', toks[ti].s); if (e.pos >= bestPos) { bestErr = e; bestPos = e.pos; } }
      if (ok) return { name, args, variant, ctx, toks };
    }
    throw bestErr || new CmdError('Incorrect argument for command', input.length);
  },
  check(g, input) {
    if (!this.defs) this.build();
    if (!input.trim()) return '';
    try { this.parse(g, input); return ''; } catch (e) { return e.message; }
  },
  run(g, input) {
    if (!this.defs) this.build();
    let r;
    try { r = this.parse(g, input); }
    catch (e) {
      g.chat(e.message, '#f55');
      let pos = clamp(e.pos || 0, 0, input.length);
      if (pos === 0) { const sp = input.indexOf(' '); pos = sp < 0 ? input.length : sp; }
      g.chat((pos > 10 ? '...' : '') + input.slice(Math.max(0, pos - 10), pos) + '<--[HERE]', '#f55');
      return false;
    }
    try { const out = this.exec[r.name === 'teleport' ? 'tp' : r.name === 'experience' ? 'xp' : r.name].call(this, g, r.args, r.ctx, r); if (out && g.world.rules.send_command_feedback) g.chat(out, '#bbb'); return true; }
    catch (e) { if (e instanceof CmdError) g.chat(e.message, '#f55'); else { console.error(e); g.chat('An unexpected error occurred trying to execute that command', '#f55'); } return false; }
  },
  resolvePos(ctx, a, prefix, asBlock) {
    const cx = a[prefix + 'x'], cy = a[prefix + 'y'], cz = a[prefix + 'z'];
    if (!cx) return null;
    const anyLocal = cx.local || cy.local || cz.local;
    if (anyLocal && !(cx.local && cy.local && cz.local)) throw new CmdError('Cannot mix world & local coordinates (everything must either use ^ or not)', 0);
    let x, y, z;
    if (anyLocal) {
      const yaw = ctx.yaw, pitch = ctx.pitch;
      const fwd = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
      const left = [-Math.cos(yaw), 0, Math.sin(yaw)];
      const up = [left[1] * fwd[2] - left[2] * fwd[1], left[2] * fwd[0] - left[0] * fwd[2], left[0] * fwd[1] - left[1] * fwd[0]].map(v => -v);
      const ey = ctx.y + ctx.p.eyeHeight();
      x = ctx.x + left[0] * cx.v + up[0] * cy.v + fwd[0] * cz.v; y = ey + left[1] * cx.v + up[1] * cy.v + fwd[1] * cz.v; z = ctx.z + left[2] * cx.v + up[2] * cy.v + fwd[2] * cz.v;
    } else {
      const center = (c) => !asBlock && !c.rel && Number.isInteger(c.v) && !c.raw.includes('.');
      x = cx.rel ? ctx.x + cx.v : cx.v + (center(cx) ? 0.5 : 0);
      y = cy.rel ? ctx.y + cy.v : cy.v;
      z = cz.rel ? ctx.z + cz.v : cz.v + (center(cz) ? 0.5 : 0);
    }
    return asBlock ? [Math.floor(x), Math.floor(y), Math.floor(z)] : [x, y, z];
  },
  modeName(m) { return titleCase(m) + ' Mode'; },
  exec: {
    help(g, a) {
      if (a.command) { const d = Commands.defs[a.command]; return d.usage; }
      for (const k of Object.keys(Commands.defs).filter(k => k !== 'teleport' && k !== 'experience').sort()) g.chat(Commands.defs[k].usage, '#ccc');
      return null;
    },
    gamemode(g, a, ctx) {
      const ts = a.target || [g.player];
      for (const t of ts) {
        t.gamemode = a.gamemode; if (a.gamemode === 'survival' || a.gamemode === 'adventure') t.flying = false; if (a.gamemode === 'spectator') t.flying = true;
      }
      return ts.length === 1 && ts[0] === ctx.p ? 'Set own game mode to ' + Commands.modeName(a.gamemode) : 'Set ' + ts.length + ' players game mode to ' + Commands.modeName(a.gamemode);
    },
    give(g, a) {
      const n = a.count || 1; const id = a.item;
      for (const t of a.targets) {
        let left = n;
        while (left > 0) { const k = Math.min(left, itemMaxStack(id)); const s = makeStack(id, k); const rem = t.give(s); if (rem > 0) { const d = makeStack(id, rem); g.spawnItem(t.dim, t.x, t.y + 0.5, t.z, d); } left -= k; }
      }
      g.sound.play('entity.item.pickup', [g.player.x, g.player.y, g.player.z], 0.2, ((Math.random() - Math.random()) * 0.7 + 1) * 2, 'player');
      return a.targets.length === 1 ? `Gave ${n} [${ITEMS[id].name}] to Player` : `Gave ${n} [${ITEMS[id].name}] to ${a.targets.length} players`;
    },
    tp(g, a, ctx) {
      let targets = a.targets || [ctx.p];
      let dest;
      if (a.destination) { if (!a.destination.length) throw new CmdError('No entity was found', 0); const d = a.destination[0]; dest = [d.x, d.y, d.z]; }
      else dest = Commands.resolvePos(ctx, a, 'loc', false);
      if (!targets.length) throw new CmdError('No entity was found', 0);
      if (dest[1] < -30000000 || Math.abs(dest[0]) > 30000000 || Math.abs(dest[2]) > 30000000) throw new CmdError('Invalid position for teleport', 0);
      for (const t of targets) {
        t.x = dest[0]; t.y = dest[1]; t.z = dest[2]; t.px = t.x; t.py = t.y; t.pz = t.z; t.vx = t.vy = t.vz = 0; t.fallDistance = 0;
        if (a.yaw) { t.yaw = a.yaw.rel ? t.yaw - a.yaw.v * Math.PI / 180 : (180 - a.yaw.v) * Math.PI / 180; }
        if (a.pitch) { t.pitch = a.pitch.rel ? t.pitch - a.pitch.v * Math.PI / 180 : clamp(-a.pitch.v * Math.PI / 180, -Math.PI / 2, Math.PI / 2); }
      }
      const f = (v) => v.toFixed(6).replace(/\.?0+$/, '');
      return targets.length === 1 ? `Teleported ${targets[0].isPlayer ? 'Player' : titleCase(targets[0].mobType || targets[0].type)} to ${f(dest[0])}, ${f(dest[1])}, ${f(dest[2])}` : `Teleported ${targets.length} entities to ${f(dest[0])}, ${f(dest[1])}, ${f(dest[2])}`;
    },
    time(g, a) {
      const w = g.world; const sub = a._0;
      if (sub === 'set') { w.dayTime = ((a.time % 24000) + 24000) % 24000; return 'Set the time to ' + a.time; }
      if (sub === 'add') { const t = w.dayTime + a.time; w.dayTime = ((t % 24000) + 24000) % 24000; w.tickCount += 0; return 'Set the time to ' + (w.dayTime); }
      if (a.what === 'daytime') return 'The time is ' + w.dayTime; if (a.what === 'gametime') return 'The time is ' + w.tickCount; return 'The time is ' + Math.floor(w.tickCount / 24000);
    },
    weather(g, a) {
      const w = g.world.weather; const d = a.duration;
      if (a.type === 'clear') { w.rain = false; w.thunder = false; w.clearTime = d !== undefined ? d : 12000 + Math.floor(Math.random() * 168000); w.rainTime = w.clearTime; w.thunderTime = w.clearTime; return 'Set the weather to clear'; }
      w.clearTime = 0; w.rain = true; w.rainTime = d !== undefined ? d : 12000 + Math.floor(Math.random() * 12000);
      if (a.type === 'thunder') { w.thunder = true; w.thunderTime = d !== undefined ? d : 3600 + Math.floor(Math.random() * 12000); return 'Set the weather to rain & thunder'; }
      w.thunder = false; w.thunderTime = w.rainTime + 1; return 'Set the weather to rain';
    },
    seed(g) { return 'Seed: [' + g.world.seed + ']'; },
    setblock(g, a, ctx) {
      const [x, y, z] = Commands.resolvePos(ctx, a, 'p', true); const dim = g.dim;
      if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) throw new CmdError('That position is out of this world!', 0);
      if (!dim.isLoaded(x, z)) throw new CmdError('That position is not loaded', 0);
      const cur = dim.getBlock(x, y, z);
      if (a.mode === 'keep' && cur) throw new CmdError('Could not set the block', 0);
      if (cur === a.block.v) throw new CmdError('Could not set the block', 0);
      if (a.mode === 'destroy' && cur) { g.particles.blockBreak(dim.id, x, y, z, cur); if (g.world.rules.block_drops) for (const s of getBlockDrops(cur, null, false)) g.spawnItem(dim, x + 0.5, y + 0.5, z + 0.5, s); }
      Commands.place(g, dim, x, y, z, a.block.v);
      return `Changed the block at ${x}, ${y}, ${z}`;
    },
    fill(g, a, ctx) {
      const A = Commands.resolvePos(ctx, a, 'a', true), Bp = Commands.resolvePos(ctx, a, 'b', true); const dim = g.dim;
      const x0 = Math.min(A[0], Bp[0]), x1 = Math.max(A[0], Bp[0]), y0 = Math.min(A[1], Bp[1]), y1 = Math.max(A[1], Bp[1]), z0 = Math.min(A[2], Bp[2]), z1 = Math.max(A[2], Bp[2]);
      const vol = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1); const max = g.world.rules.max_block_modifications;
      if (vol > max) throw new CmdError(`Too many blocks in the specified area (maximum ${max}, specified ${vol})`, 0);
      if (y0 < WORLD_MIN_Y || y1 > WORLD_MAX_Y) throw new CmdError('That position is out of this world!', 0);
      for (let x = x0; x <= x1; x += 16) for (let z = z0; z <= z1; z += 16) if (!dim.isLoaded(x, z)) throw new CmdError('That position is not loaded', 0);
      if (!dim.isLoaded(x1, z1) || !dim.isLoaded(x0, z1) || !dim.isLoaded(x1, z0)) throw new CmdError('That position is not loaded', 0);
      if (a.filter && a.mode !== 'replace') throw new CmdError('Incorrect argument for command', 0);
      let n = 0; const mode = a.mode || 'replace';
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1;
        const cur = dim.getBlock(x, y, z);
        let target = a.block.v;
        if (mode === 'hollow' && !edge) target = 0;
        if (mode === 'outline' && !edge) continue;
        if (mode === 'keep' && cur) continue;
        if (a.filter && (cur & ID_MASK) !== (a.filter.v & ID_MASK)) continue;
        if (cur === target) continue;
        if (mode === 'destroy' && cur && g.world.rules.block_drops) for (const s of getBlockDrops(cur, null, false)) g.spawnItem(dim, x + 0.5, y + 0.5, z + 0.5, s);
        Commands.place(g, dim, x, y, z, target); n++;
      }
      if (!n) throw new CmdError('No blocks were filled', 0);
      return `Successfully filled ${n} block(s)`;
    },
    kill(g, a, ctx) {
      const ts = a.targets || [ctx.p]; if (!ts.length) throw new CmdError('No entity was found', 0);
      let n = 0;
      for (const t of ts) { if (t.isPlayer) { if (!t.dead && !t.spectator) { t.hurt(Infinity, 'kill'); n++; } } else if (t.isMob) { t.health = 0; t.die(null, 'kill'); n++; } else { t.removed = true; n++; } }
      return n === 1 ? 'Killed ' + (ts[0].isPlayer ? 'Player' : titleCase(ts[0].mobType || ts[0].type)) : 'Killed ' + n + ' entities';
    },
    spawnpoint(g, a, ctx) {
      const ts = a.targets || [ctx.p];
      const pos = Commands.resolvePos(ctx, a, 'p', true) || [Math.floor(ctx.x), Math.floor(ctx.y), Math.floor(ctx.z)];
      for (const t of ts) t.spawn = { x: pos[0], y: pos[1], z: pos[2], dim: g.dim.id, forced: true, angle: a.angle ? a.angle.v : 0 };
      return `Set spawn point to ${pos[0]}, ${pos[1]}, ${pos[2]} [${(a.angle ? a.angle.v : 0).toFixed(1)}] in minecraft:${DIM_NAMES[g.dim.id]} for Player`;
    },
    setworldspawn(g, a, ctx) {
      if (g.dim.id !== 0) throw new CmdError('Can only set the world spawn for overworld', 0);
      const pos = Commands.resolvePos(ctx, a, 'p', true) || [Math.floor(ctx.x), Math.floor(ctx.y), Math.floor(ctx.z)];
      g.world.spawn = { x: pos[0], y: pos[1], z: pos[2] };
      return `Set the world spawn point to ${pos[0]}, ${pos[1]}, ${pos[2]} [0.0]`;
    },
    gamerule(g, a) {
      const r = GAMERULES[a.rule]; const w = g.world;
      if (a.value === undefined) return `Gamerule ${a.rule} is currently set to: ${w.rules[a.rule]}`;
      let v;
      if (r.int) { if (!/^-?\d+$/.test(a.value)) throw new CmdError('Expected integer', 0); v = parseInt(a.value, 10); if (v < r.int[0]) throw new CmdError(`Integer must not be less than ${r.int[0]}, found ${v}`, 0); if (v > r.int[1]) throw new CmdError(`Integer must not be more than ${r.int[1]}, found ${v}`, 0); }
      else { if (a.value !== 'true' && a.value !== 'false') throw new CmdError(`Invalid boolean, expected 'true' or 'false' but found '${a.value}'`, 0); v = a.value === 'true'; }
      w.rules[a.rule] = v;
      return `Gamerule ${a.rule} is now set to: ${v}`;
    },
    clear(g, a, ctx) {
      const ts = a.targets || [ctx.p]; let n = 0; const max = a.max === undefined ? Infinity : a.max;
      for (const t of ts) {
        const slots = []; for (let i = 0; i < 36; i++) slots.push(['inv', i]); for (let i = 0; i < 4; i++) slots.push(['armor', i]); slots.push(['off', 0]);
        for (const [c, i] of slots) {
          const s = c === 'inv' ? t.inv[i] : c === 'armor' ? t.armor[i] : t.offhand; if (!s) continue;
          if (a.item && s.id !== a.item) continue;
          if (max === 0) { n += s.count; continue; }
          const k = Math.min(s.count, max - n); if (k <= 0) break;
          s.count -= k; n += k;
          if (s.count <= 0) { if (c === 'inv') t.inv[i] = null; else if (c === 'armor') t.armor[i] = null; else t.offhand = null; }
        }
      }
      if (max === 0) return n ? `Found ${n} matching item(s) on player Player` : (() => { throw new CmdError('No items were found on player Player', 0); })();
      if (!n) throw new CmdError('No items were found on player Player', 0);
      return `Removed ${n} item(s) from player Player`;
    },
    enchant(g, a, ctx) {
      const ts = (a.targets || []).filter(t => t.isPlayer); const lvl = a.level === undefined ? 1 : a.level; const e = a.enchantment;
      if (lvl > EN(e)[1]) throw new CmdError(`${lvl} is higher than the maximum level of ${EN(e)[1]} supported by that enchantment`, 0);
      let n = 0;
      for (const t of ts) {
        const s = t.heldStack(); if (!s) { if (ts.length === 1) throw new CmdError('Player is not holding any item', 0); continue; }
        if (!canApply(e, s.id)) { if (ts.length === 1) throw new CmdError(`${ITEMS[s.id].name} cannot support that enchantment`, 0); continue; }
        const cur = s.ench || {}; if (Object.keys(cur).some(o => o !== e && !compatible(e, o))) { if (ts.length === 1) throw new CmdError(`${ITEMS[s.id].name} can't be combined with ${Object.keys(cur).map(o => enchName(o, cur[o])).join(', ')}`, 0); continue; }
        s.ench = Object.assign({}, cur, { [e]: lvl }); n++;
      }
      if (!n) throw new CmdError('Nothing changed. Targets either have no item in their hands or the enchantment could not be applied', 0);
      return `Applied enchantment ${enchName(e, lvl)} to ${n === 1 ? "Player's item" : n + ' entities'}`;
    },
    effect(g, a, ctx) {
      const ts = (a.targets || [ctx.p]).filter(t => t.isPlayer);
      if (a._0 === 'give') {
        if (!ts.length) throw new CmdError('Unable to apply this effect (target is either immune to effects, or has something stronger)', 0);
        const secs = a.seconds === undefined ? (EFFECTS[a.effect].instant ? 1 : 30) : a.seconds;
        const dur = secs === -1 ? -1 : EFFECTS[a.effect].instant ? 1 : secs * 20;
        for (const t of ts) g.addEffect(t, a.effect, dur, a.amplifier || 0);
        return `Applied effect ${EFFECTS[a.effect].name} to Player`;
      }
      if (!ts.length) throw new CmdError('Failed to remove effect', 0);
      for (const t of ts) { if (a.effect) { if (!t.effects[a.effect]) throw new CmdError('Failed to remove effect', 0); delete t.effects[a.effect]; } else { if (!Object.keys(t.effects).length) throw new CmdError('Failed to remove effects', 0); t.effects = {}; } if (!t.effects.absorption) t.absorption = 0; }
      return a.effect ? `Removed effect ${EFFECTS[a.effect].name} from Player` : 'Removed every effect from Player';
    },
    summon(g, a, ctx) {
      const pos = Commands.resolvePos(ctx, a, 'p', false) || [ctx.x, ctx.y, ctx.z];
      if (!g.dim.isLoaded(Math.floor(pos[0]), Math.floor(pos[2]))) throw new CmdError('That position is not loaded', 0);
      const t = a.entity; let e;
      if (MOB_TYPES[t]) { e = new Mob(g, g.player.dim, pos[0], pos[1], pos[2], t); e.persistent = true; }
      else if (t === 'tnt') e = new PrimedTNT(g, g.player.dim, pos[0] - 0.5, pos[1], pos[2] - 0.5, 80);
      else if (t === 'experience_orb') e = new XPOrb(g, g.player.dim, pos[0], pos[1], pos[2], 1);
      else if (t === 'item') e = new ItemEntity(g, g.player.dim, pos[0], pos[1], pos[2], makeStack('stone', 1));
      else if (t === 'falling_block') e = new FallingBlock(g, g.player.dim, Math.floor(pos[0]), pos[1], Math.floor(pos[2]), BID.sand);
      else if (t === 'lightning_bolt') { g.world.lightningFlash = 6; SFX.thunder(g, pos); return 'Summoned new Lightning Bolt'; }
      g.addEntity(e);
      return 'Summoned new ' + titleCase(t);
    },
    difficulty(g, a) {
      const names = ['peaceful', 'easy', 'normal', 'hard'];
      if (!a.difficulty) return 'The difficulty is ' + titleCase(names[g.world.difficulty]);
      const d = names.indexOf(a.difficulty);
      if (d === g.world.difficulty) throw new CmdError('The difficulty did not change; it is already set to ' + titleCase(a.difficulty), 0);
      g.world.difficulty = d; return 'The difficulty has been set to ' + titleCase(a.difficulty);
    },
    say(g, a) { g.chat('[Player] ' + a.message); return null; },
    me(g, a) { g.chat('* Player ' + a.action); return null; },
    xp(g, a) {
      const sub = a._0; const unit = a.unit || 'points'; const t = a.targets[0]; if (!t) throw new CmdError('No player was found', 0);
      if (sub === 'query') return unit === 'levels' ? `Player has ${t.xpLevel} experience levels` : `Player has ${Math.round(t.xpProgress * t.xpToNext())} experience points`;
      for (const p of a.targets) {
        if (sub === 'add') { if (unit === 'levels') p.addXPLevels(a.amount); else p.addXP(a.amount); }
        else { if (unit === 'levels') { if (a.amount < 0) throw new CmdError('Integer must not be less than 0, found ' + a.amount, 0); p.xpLevel = a.amount; } else { if (a.amount > p.xpToNext()) throw new CmdError('Unable to set experience points above the maximum points for the player\'s current level', 0); p.xpProgress = a.amount / p.xpToNext(); } }
      }
      return sub === 'add' ? `Gave ${a.amount} experience ${unit} to Player` : `Set ${a.amount} experience ${unit} on Player`;
    },
    list(g) { return 'There are 1 of a max of 1 players online: Player'; },
  },
  place(g, dim, x, y, z, v) {
    const def = BLOCKS[v & ID_MASK];
    if (BLOCKS[dim.getBlock(x, y, z) & ID_MASK].blockEntity) BlockLogic.dropContainer(dim, x, y, z);
    dim.setBlock(x, y, z, v);
    if (def.redstone === 'wire') RS.recomputeWire(dim, x, y, z);
  },
  // ---- autocomplete ----
  suggest(g, input, cursor) {
    if (!this.defs) this.build();
    const before = input.slice(0, cursor < 0 ? input.length : Math.max(0, cursor));
    const toks = this.tokenize(before);
    const trailingSpace = before.endsWith(' ') || before === '';
    const curTok = trailingSpace ? { t: '', s: before.length } : toks[toks.length - 1];
    const complete = trailingSpace ? toks : toks.slice(0, -1);
    const out = new Set(); let usage = '';
    const filt = (arr) => { for (const s of arr) if (s.startsWith(curTok.t) || s.replace('minecraft:', '').startsWith(curTok.t.replace('minecraft:', ''))) out.add(s); };
    if (complete.length === 0) { filt(Object.keys(this.defs).sort()); return { list: [...out], start: curTok.s, usage: '' }; }
    const name = complete[0].t.replace(/^minecraft:/, ''); const def = this.defs[name];
    if (!def) return { list: [], start: curTok.s, usage: '' };
    usage = def.usage;
    const ctx = this.ctx(g);
    for (const variant of def.v) {
      let ti = 1, ok = true, si = 0;
      for (; si < variant.length && ti < complete.length; si++) {
        const spec = variant[si];
        try { if (spec.lit) { if (!spec.lit.includes(complete[ti].t)) throw 0; } else if (spec.type !== 'greedy') this.parseArg(spec, complete[ti], ctx, complete, ti); else { ok = true; si = variant.length; break; } ti++; }
        catch (e) { ok = false; break; }
      }
      if (!ok || ti < complete.length || si >= variant.length) continue;
      const spec = variant[si];
      filt(this.suggestFor(spec, g, curTok.t));
    }
    return { list: [...out].slice(0, 200), start: curTok.s, usage };
  },
  suggestFor(spec, g, partial) {
    if (spec.lit) return spec.lit;
    const p = g.player;
    switch (spec.type) {
      case 'gamemode': return ['survival', 'creative', 'adventure', 'spectator'];
      case 'enum': return spec.values;
      case 'bool': return ['true', 'false'];
      case 'players': case 'player': return ['@s', '@p', '@a', '@r', 'Player'];
      case 'entities': case 'entity': return ['@s', '@p', '@a', '@r', '@e', '@e[type=', '@e[limit=1,sort=nearest]', 'Player'].concat(partial.startsWith('@e[type=') ? ENTITY_TYPES.map(t => '@e[type=' + t + ']') : []);
      case 'coord': { const hit = g.raycast(5); if (hit && !partial) { const ax = spec.axis; return [String([hit.x, hit.y, hit.z][ax]), '~', '^']; } return ['~', '^']; }
      case 'rot': return ['~', '0', '90', '-90', '180'];
      case 'item': return Object.keys(ITEMS).map(k => partial.startsWith('minecraft:') ? 'minecraft:' + k : k);
      case 'block': return BLOCKS.filter(b => b.name !== 'piston_head').map(b => partial.startsWith('minecraft:') ? 'minecraft:' + b.name : b.name);
      case 'entitytype': return Object.keys(MOB_TYPES).concat(['tnt', 'item', 'experience_orb', 'falling_block', 'lightning_bolt']);
      case 'effect': return Object.keys(EFFECTS);
      case 'enchantment': return Object.keys(ENCHANTS);
      case 'gamerule': return Object.keys(GAMERULES);
      case 'ruleval': return ['true', 'false'];
      case 'timeval': return ['day', 'night', 'noon', 'midnight', '1000', '6000'];
      case 'time': return ['100', '20s', '1d'];
      case 'duration': return ['30', '60', 'infinite'];
      case 'int': return ['1', '64'];
      case 'command': return Object.keys(this.defs).sort();
    }
    return [];
  },
};
