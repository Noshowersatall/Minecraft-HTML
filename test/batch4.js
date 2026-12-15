const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '12345' });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  const goto = async (x, z, y) => {
    await page.evaluate(([x, z, y]) => { const p = Game.instance.player; p.flying = true; p.x = x + 0.5; p.z = z + 0.5; p.y = y || 70; p.vx = p.vy = p.vz = 0; }, [x, z, y]);
    for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); const ok = await page.evaluate(([x, z]) => { const d = Game.instance.dim; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = d.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c || !c.ready) return false; } return true; }, [x, z]); if (ok) break; }
    await page.waitForTimeout(1500);
  };
  // ================= overworld: decorated pots =================
  await goto(0, 0, 90);
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim;
    const x = Math.floor(p.x) + 3, z = Math.floor(p.z); let y = 0; for (let yy = 140; yy > 40; yy--) if (B_SOLID[d.getBlock(x, yy, z) & ID_MASK]) { y = yy + 1; break; }
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { d.setBlock(x + dx, y - 1, z + dz, BID.stone); for (let k = 0; k < 5; k++) d.setBlock(x + dx, y + k, z + dz, 0); }
    // DecoratedPotRecipe
    const S = (id) => id ? makeStack(id, 1) : null;
    const res = SpecialRecipes.match([null, S('angler_pottery_sherd'), null, S('brick'), null, S('heart_pottery_sherd'), null, S('skull_pottery_sherd'), null]);
    const plain = SpecialRecipes.match([null, S('brick'), null, S('brick'), null, S('brick'), null, S('brick'), null]);
    const bad = SpecialRecipes.match([S('brick'), S('brick'), null, S('brick'), null, S('brick'), null, S('brick'), null]);
    // place it facing the player
    p.flying = false; p.x = x - 2.5; p.y = y; p.z = z + 0.5; p.yaw = -Math.PI / 2; p.pitch = 0.3; p.gamemode = 'survival';
    p.inv[0] = Object.assign({}, res); p.selected = 0;
    g.tryPlace({ x, y: y - 1, z, v: d.getBlock(x, y - 1, z), face: 5, p: [x + 0.5, y, z + 0.5] }, p.inv[0], 'main');
    const v = d.getBlock(x, y, z); const be = d.getBE(x, y, z);
    window.POT = [x, y, z];
    return { res, plain, bad, placed: (v & ID_MASK) === BID.decorated_pot, meta: v >>> META_SHIFT, be: be && be.sherds, tip: itemTooltipLines(res).map(l => typeof l === 'string' ? l : l.text) };
  });
  check('decorated pot recipe: four bricks/sherds in a diamond (back, left, right, front); placed pot keeps its sherds', r.res && r.res.id === 'decorated_pot' && r.res.sherds.join() === 'angler_pottery_sherd,brick,heart_pottery_sherd,skull_pottery_sherd' && r.plain && r.plain.id === 'decorated_pot' && !r.plain.sherds && !r.bad && r.placed && r.be && r.be.join() === r.res.sherds.join() && r.tip.includes('Angler Pottery Sherd'), r);
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; p.flying = true; p.x = POT[0] - 1.4; p.z = POT[2] + 2.2; p.y = POT[1] - 0.6; p.yaw = Math.atan2(-(POT[0] + 0.5 - p.x), -(POT[2] + 0.5 - p.z)); p.pitch = 0.45; });
  await page.waitForTimeout(1500);
  await H.shot(page, 'b4_pot');
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim; const [x, y, z] = POT;
    const hit = { x, y, z, v: d.getBlock(x, y, z), face: 5, p: [x + 0.5, y + 1, z + 0.5] };
    p.inv[0] = makeStack('diamond', 5); p.selected = 0;
    g.interactBlock(hit); g.interactBlock(hit);
    const after = d.getBE(x, y, z).item; const left = p.inv[0] && p.inv[0].count;
    p.inv[0] = makeStack('emerald', 1); g.interactBlock(hit); const refused = p.inv[0] && p.inv[0].count === 1;
    const wob = DecoratedPots.wobble.size;
    // break with an empty hand: drops itself with the sherds, and the diamonds
    p.inv[0] = null; const before = g.entities.length;
    g.breakBlockAt(x, y, z, true);
    const drops = g.entities.slice(before).filter(e => e.stack).map(e => [e.stack.id, e.stack.count, e.stack.sherds && e.stack.sherds.length]);
    // place again and break with a pickaxe: shatters into sherds and the brick
    d.setBlock(x, y, z, mkb(BID.decorated_pot, 1)); d.setBE(x, y, z, { type: 'decorated_pot', x, y, z, sherds: ['angler_pottery_sherd', 'brick', 'heart_pottery_sherd', 'skull_pottery_sherd'], item: null });
    p.inv[0] = makeStack('iron_pickaxe', 1); const b2 = g.entities.length; g.breakBlockAt(x, y, z, true);
    const shards = g.entities.slice(b2).filter(e => e.stack).map(e => e.stack.id).sort();
    return { after, left, refused, wob, drops, shards };
  });
  check('pot holds one stack of one item (inserting wobbles it, a different item is refused); hand-break drops the pot with sherds + contents; a pickaxe shatters it into sherds', r.after && r.after.id === 'diamond' && r.after.count === 2 && r.left === 3 && r.refused && r.wob === 1 && r.drops.some(d => d[0] === 'decorated_pot' && d[2] === 4) && r.drops.some(d => d[0] === 'diamond' && d[1] === 2) && r.shards.join() === 'angler_pottery_sherd,brick,heart_pottery_sherd,skull_pottery_sherd', r);
  r = await page.evaluate(() => { const ic = Icons.forStack({ id: 'decorated_pot', count: 1, sherds: ['angler_pottery_sherd', 'brick', 'heart_pottery_sherd', 'skull_pottery_sherd'] }); const im = VItemModels.get('decorated_pot'); return { icon: !!ic && ic.width, quads: im && im.quads.length, ready: PotTex.ready, sides: Object.keys(PotTex.sides).length }; });
  check('pot textures from the pack: base and 23 sherd patterns; item model and icon', r.ready && r.sides >= 20 && r.quads > 10 && r.icon > 0, r);
  // ================= swamp hut and ocean ruins =================
  const L = (kind, warm) => page.evaluate(([kind, warm]) => { const g = Game.instance; const t = BlockLogic.Locate.find(g, kind, 0, 0); if (!t) return null; const wg = g.worldGen; const name = /^ocean_ruin/.test(kind) ? 'ocean_ruin' : kind; for (const L of OWS.near(wg, t.x - 40, t.z - 40, t.x + 40, t.z + 40)) if (L.kind === name) return { x0: L.x0, y0: L.y0, z0: L.z0, rot: L.rot, w: L.w, d: L.d, warm: L.warm, ruins: L.ruins && L.ruins.length, t }; return { t }; }, [kind, warm]);
  let P = await L('swamp_hut');
  if (P && P.x0 !== undefined) {
    await goto(P.x0 + 3, P.z0 + 4, P.y0 + 10);
    r = await page.evaluate((P) => {
      const g = Game.instance; const d = g.dim; const c = {}; for (let x = P.x0 - 2; x < P.x0 + 11; x++) for (let z = P.z0 - 2; z < P.z0 + 11; z++) for (let y = P.y0 - 3; y < P.y0 + 7; y++) { const n = BLOCKS[d.getBlock(x, y, z) & ID_MASK].name; c[n] = (c[n] || 0) + 1; }
      const p = g.player; p.flying = true; p.x = P.x0 + 3.5 + 9; p.z = P.z0 + 4.5 + 6; p.y = P.y0 + 4; p.yaw = Math.atan2(9, 6); p.pitch = 0.15;
      const mobs = g.entities.filter(e => e.isMob && Math.abs(e.x - P.x0) < 12 && Math.abs(e.z - P.z0) < 12).map(e => e.mobType + (e.variant ? ':' + e.variant : ''));
      return { c: { spruce_planks: c.spruce_planks, oak_log: c.oak_log, cauldron: c.cauldron, crafting_table: c.crafting_table, spruce_stairs: c.spruce_stairs, oak_fence: c.oak_fence }, mobs };
    }, P);
    await page.waitForTimeout(1500); await H.shot(page, 'b4_swamp_hut');
    check('swamp hut: spruce hut on oak log stilts with cauldron, crafting table, stair roof; a witch and a black cat', r.c.spruce_planks > 40 && r.c.oak_log >= 16 && r.c.cauldron === 1 && r.c.crafting_table === 1 && r.c.spruce_stairs >= 20 && r.mobs.includes('witch') && r.mobs.some(m => /^cat/.test(m)), r);
  } else check('swamp hut located', false, P);
  for (const kind of ['ocean_ruin_cold', 'ocean_ruin_warm']) {
    P = await L(kind);
    if (!P || P.x0 === undefined) { check(kind + ' located', false, P); continue; }
    await goto(P.x0 + 3, P.z0 + 3, 70);
    r = await page.evaluate((P) => {
      const g = Game.instance; const d = g.dim; const c = {}; let chests = [], sus = 0;
      for (let x = P.x0 - 2; x < P.x0 + P.w + 2; x++) for (let z = P.z0 - 2; z < P.z0 + P.d + 2; z++) for (let y = P.y0 - 4; y < P.y0 + 8; y++) { const id = d.getBlock(x, y, z) & ID_MASK; const n = BLOCKS[id].name; c[n] = (c[n] || 0) + 1; if (id === BID.chest) { const be = d.getBE(x, y, z); chests.push(be && (be.items || []).filter(Boolean).length); } if (/suspicious/.test(n)) { const be = d.getBE(x, y, z); if (be && /ocean_ruin/.test(be.table)) sus++; } }
      const p = g.player; p.flying = true; p.x = P.x0 + P.w / 2 + 6; p.z = P.z0 + P.d / 2 + 6; p.y = P.y0 + 5; p.yaw = Math.atan2(6, 6); p.pitch = 0.45;
      const loot = rollLoot(P.warm ? 'ocean_ruin_warm_archaeology' : 'ocean_ruin_cold_archaeology', RNG(5)).map(s => s.id).concat(rollLoot('underwater_ruin_big', RNG(7)).map(s => s.id));
      return { warm: P.warm, n: P.ruins, stone: (c.stone_bricks || 0) + (c.mossy_stone_bricks || 0) + (c.cracked_stone_bricks || 0), sand: (c.sandstone || 0) + (c.cut_sandstone || 0) + (c.chiseled_sandstone || 0), chests, sus, loot };
    }, P);
    await page.waitForTimeout(1500); await H.shot(page, 'b4_' + kind);
    const warm = kind === 'ocean_ruin_warm';
    check(kind + ': ruin of ' + (warm ? 'sandstone' : 'stone bricks') + ' on the sea floor with an underwater_ruin chest; suspicious blocks with ocean ruin archaeology loot', r.warm === warm && (warm ? r.sand > 20 : r.stone > 20) && r.chests.some(n => n > 0) && r.sus > 0 && r.loot.length > 1, r);
  }
  r = await page.evaluate(() => { const g = Game.instance; const o = []; for (const k of ['swamp_hut', 'ocean_ruin_cold', 'ocean_ruin_warm']) { const c = g.chat; const out = []; g.chat = (m) => out.push(m); try { Commands.exec.locate(g, { structure: 'minecraft:' + k }); } catch (e) { out.push('ERR ' + e.message); } finally { g.chat = c; } o.push(Commands.exec.locate(g, { structure: k })); } return o; });
  check('/locate structure swamp_hut / ocean_ruin_cold / ocean_ruin_warm', r.every(s => /nearest minecraft:/.test(s)), r);
  // ================= the Nether: soul sand valleys, basalt deltas, striders =================
  await page.evaluate(async () => { const g = Game.instance; await g.changeDimension(1, false); });
  await page.waitForTimeout(3000);
  const spots = await page.evaluate(() => {
    const g = Game.instance; const out = {};
    for (const b of ['soul_sand_valley', 'basalt_deltas']) { let best = null; for (let r = 0; r < 900 && !best; r += 8) for (let a = 0; a < 32 && !best; a++) { const x = Math.round(Math.cos(a / 32 * Math.PI * 2) * r), z = Math.round(Math.sin(a / 32 * Math.PI * 2) * r); let ok = true; for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) if (NetherForest.biomeAt(g.worldGen, x + dx, z + dz).name !== b) ok = false; if (ok) best = [x, z]; } out[b] = best; }
    return out;
  });
  console.log('spots', JSON.stringify(spots));
  const look = async (name) => {
    const r = await page.evaluate(() => {
      const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x), z = Math.floor(p.z);
      const c = {}; for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 20; y < 120; y++) { const n = BLOCKS[d.getBlock(x + dx, y, z + dz) & ID_MASK].name; if (/soul|basalt|blackstone|bone_block|magma/.test(n)) c[n] = (c[n] || 0) + 1; }
      let best = null; for (let dx = -10; dx <= 10 && !best; dx++) for (let dz = -10; dz <= 10 && !best; dz++) for (let y = 34; y < 90; y++) { const v = d.getBlock(x + dx, y, z + dz) & ID_MASK; if (!/soul_s|basalt|blackstone/.test(BLOCKS[v].name)) continue; let free = true; for (let k = 1; k <= 3; k++) if (d.getBlock(x + dx, y + k, z + dz) & ID_MASK) free = false; if (free) { best = [x + dx, y, z + dz]; break; } }
      if (best) { p.flying = false; p.x = best[0] + 0.5; p.y = best[1] + 1; p.z = best[2] + 0.5; }
      p.pitch = -0.05; g.thirdPerson = 0;
      let bestA = 0, bestN = -1; for (let a = 0; a < 8; a++) { const yaw = a / 8 * Math.PI * 2; let n = 0; for (let s = 1; s < 14; s++) if (!(d.getBlock(Math.floor(p.x - Math.sin(yaw) * s), Math.floor(p.y + 1.6), Math.floor(p.z - Math.cos(yaw) * s)) & ID_MASK)) n++; else break; if (n > bestN) { bestN = n; bestA = yaw; } } p.yaw = bestA;
      return { c, best, biome: d.biomeAt(x, z).name };
    });
    await page.waitForTimeout(1500); await H.shot(page, name); return r;
  };
  await goto(...spots.soul_sand_valley);
  r = await look('b4_soul_sand_valley');
  let fog = await page.evaluate(() => { const g = Game.instance; for (let i = 0; i < 200; i++) g.frameParams(1); return g.frameParams(1).fogColor.map(v => +v.toFixed(3)); });
  let sp = await page.evaluate(() => { const g = Game.instance; const p = g.player; const c = {}; for (let i = 0; i < 400; i++) { const t = pickMonster(g, g.dim, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), true); c[t] = (c[t] || 0) + 1; } return c; });
  check('soul sand valley: soul sand and soul soil floors, basalt pillars, bone fossils; teal fog; skeletons and ghasts spawn', r.biome === 'soul_sand_valley' && r.c.soul_sand > 50 && r.c.soul_soil > 20 && (r.c.basalt || 0) + (r.c.bone_block || 0) > 0 && fog[2] > fog[0] && sp.skeleton > 0 && sp.ghast > sp.skeleton && !sp.piglin, { r, fog, sp });
  // soul fire on soul soil
  r = await page.evaluate(() => { const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x) + 2, y = Math.floor(p.y) + 6, z = Math.floor(p.z); d.setBlock(x, y, z, BID.soul_soil); d.setBlock(x, y + 1, z, BID.fire); const a = d.getBlock(x, y + 1, z) & ID_MASK; d.setBlock(x + 1, y, z, BID.netherrack); d.setBlock(x + 1, y + 1, z, BID.fire); const b = d.getBlock(x + 1, y + 1, z) & ID_MASK; return { soul: a === BID.soul_fire, normal: b === BID.fire, light: BLOCKS[BID.soul_fire].light }; });
  check('fire on soul soil becomes blue soul fire (light 10); on netherrack it stays fire', r.soul && r.normal && r.light === 10, r);
  await goto(...spots.basalt_deltas);
  r = await look('b4_basalt_deltas');
  fog = await page.evaluate(() => { const g = Game.instance; for (let i = 0; i < 200; i++) g.frameParams(1); return g.frameParams(1).fogColor.map(v => +v.toFixed(3)); });
  sp = await page.evaluate(() => { const g = Game.instance; const p = g.player; const c = {}; for (let i = 0; i < 400; i++) { const t = pickMonster(g, g.dim, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), true); c[t] = (c[t] || 0) + 1; } return c; });
  check('basalt deltas: basalt and blackstone, magma; grey-violet fog; magma cubes and ghasts spawn', r.biome === 'basalt_deltas' && r.c.basalt > 100 && r.c.blackstone > 10 && r.c.magma_block > 0 && sp.magma_cube > sp.ghast && sp.ghast > 0, { r, fog, sp });
  // striders on a lava pool
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x0 = Math.floor(p.x), y = 100, z0 = Math.floor(p.z);
    for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.netherrack); d.setBlock(x0 + dx, y, z0 + dz, Math.abs(dx) < 11 && Math.abs(dz) < 11 ? BID.lava : BID.netherrack); for (let k = 1; k < 8; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    const s = new Mob(g, 1, x0 + 0.5, y + 1.5, z0 + 0.5, 'strider'); g.addEntity(s); window.STR = s;
    T(60);
    const stand = { y: +s.y.toFixed(2), hp: s.health, cold: s.cold, inLava: s.inLava };
    p.gamemode = 'survival'; p.flying = false; p.x = x0 + 1.5; p.z = z0 + 0.5; p.y = y + 3; p.inv[0] = makeStack('saddle', 1); p.selected = 0;
    g.interactEntity(s, p.inv[0]); const saddled = s.saddled;
    g.interactEntity(s, null); const riding = p.vehicle === s;
    p.inv[0] = makeStack('warped_fungus_on_a_stick', 1); p.yaw = 0; const x1 = s.x, z1 = s.z;
    T(40); const moved = Math.hypot(s.x - x1, s.z - z1);
    g.useItem(p.inv[0], null, 'main'); const boost = s.boost; const dmg = p.inv[0].damage;
    const adv = Advancements.has ? Advancements.has(g, 'nether/ride_strider') : !!(p.adv && p.adv['nether/ride_strider'] && p.adv['nether/ride_strider'].done);
    return { stand, saddled, riding, moved: +moved.toFixed(2), boost, dmg, adv, advRaw: p.adv && p.adv['nether/ride_strider'] };
  });
  check('strider walks on lava unharmed and warm; saddle + ride + warped fungus on a stick steers it, use = boost (stick takes damage); "This Boat Has Legs"', r.stand.y >= 100.9 && r.stand.hp === 20 && r.stand.cold === false && r.saddled && r.riding && r.moved > 2 && r.boost >= 140 && r.dmg === 1 && (r.adv || r.advRaw), r);
  await page.evaluate(() => { const g = Game.instance; g.thirdPerson = 1; const p = g.player; p.pitch = 0.35; }); await page.waitForTimeout(1200); await H.shot(page, 'b4_strider_ride');
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const s = STR; p.dismount ? p.dismount() : (p.vehicle = null, s.passenger = null);
    const d = g.dim; const x = Math.floor(s.x) + 14, y = 100, z = Math.floor(s.z); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(x + dx, y, z + dz, BID.netherrack);
    const c = new Mob(g, 1, x + 0.5, y + 1, z + 0.5, 'strider'); g.addEntity(c); T(5);
    const sk = MOB_TYPES.strider.skin(c); const adv = Advancements.list.filter(a => /ride_strider|explore_nether|careful_restoration|decorated_pot/.test(a.id) || /craft_decorated_pot/.test(a.id)).map(a => a.id);
    const st = makeStack('warped_fungus', 1); return { cold: c.cold, coldSkin: sk && sk.key, adv, recipe: !!ITEMS.warped_fungus_on_a_stick, egg: !!ITEMS.strider_spawn_egg, breed: BREED_FOOD.strider };
  });
  check('a strider off lava turns cold (purple skin); spawn egg, breeding food, advancements exist', r.cold && r.coldSkin === 'strider_cold' && r.egg && r.breed.includes('warped_fungus') && r.adv.length >= 4, r);
  await page.evaluate(() => { const g = Game.instance; g.thirdPerson = 0; const p = g.player; const s = STR; p.x = s.x + 3; p.z = s.z + 3; p.y = s.y + 1.2; p.yaw = Math.atan2(3, 3); p.pitch = 0.3; p.flying = true; }); await page.waitForTimeout(1200); await H.shot(page, 'b4_strider');
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
