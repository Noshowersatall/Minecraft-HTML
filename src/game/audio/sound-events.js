// ===== Which vanilla 1.21.11 sound each game event plays =====
// Block sounds come from the block's SoundType (Blocks.java): break/step/place/hit/fall events plus a volume and pitch.
const SOUND_TYPES = {
  stone: {}, wood: {}, gravel: {}, grass: {}, metal: { pitch: 1.5 }, glass: {}, wool: {}, sand: {}, snow: {}, ladder: {}, anvil: { vol: 0.3 },
  nether_ore: {}, netherrack: {}, deepslate: {}, deepslate_bricks: {}, deepslate_tiles: {}, polished_deepslate: {}, tuff: {}, copper: {}, lantern: {}, spawner: {}, cobweb: {}, soul_sand: {},
  crop: { break: 'block.crop.break', step: 'block.grass.step', place: 'item.crop.plant', hit: 'block.grass.hit', fall: 'block.grass.fall' },
};
for (const k in SOUND_TYPES) { const t = SOUND_TYPES[k]; t.vol = t.vol ?? 1; t.pitch = t.pitch ?? 1; for (const a of ['break', 'step', 'place', 'hit', 'fall']) t[a] = t[a] || 'block.' + k + '.' + a; }
const _SOUND_TYPE_CACHE = new Map();
function blockSoundType(v) {
  const id = v & ID_MASK; let t = _SOUND_TYPE_CACHE.get(id); if (t) return t;
  const d = BLOCKS[id]; const n = d.name; let k;
  if (d.crop || ['wheat', 'carrots', 'potatoes', 'beetroots'].includes(n)) k = 'crop';
  else if (n === 'ladder') k = 'ladder';
  else if (n.endsWith('anvil')) k = 'anvil';
  else if (n === 'lantern' || n === 'soul_lantern') k = 'lantern';
  else if (n === 'spawner') k = 'spawner';
  else if (n === 'cobweb') k = 'cobweb';
  else if (n === 'soul_sand') k = 'soul_sand';
  else if (n === 'copper_block' || n.startsWith('cut_copper') || n.includes('copper_') && !n.endsWith('_ore')) k = 'copper';
  else if (n.startsWith('tuff') || n.includes('_tuff')) k = 'tuff';
  else if (n === 'nether_quartz_ore' || n === 'nether_gold_ore') k = 'nether_ore';
  else if (n === 'netherrack') k = 'netherrack';
  else if (/deepslate_brick|chiseled_deepslate/.test(n)) k = 'deepslate_bricks';
  else if (/deepslate_tile/.test(n)) k = 'deepslate_tiles';
  else if (n.startsWith('polished_deepslate')) k = 'polished_deepslate';
  else if (n.includes('deepslate')) k = 'deepslate';
  else if (n === 'fire' || n === 'cactus') k = 'wool';
  else if (n === 'nether_portal') k = 'glass';
  else k = { stone: 'stone', wood: 'wood', grass: 'grass', gravel: 'gravel', sand: 'sand', cloth: 'wool', snow: 'snow', glass: 'glass', metal: 'metal', deepslate: 'deepslate', netherrack: 'netherrack' }[d.sound] || 'stone';
  t = SOUND_TYPES[k]; _SOUND_TYPE_CACHE.set(id, t); return t;
}
// mob voices and steps (Mob.getAmbientSound / getHurtSound / getDeathSound / playStepSound)
const MOB_SOUNDS = {
  pig: { ambient: 'entity.pig.ambient', hurt: 'entity.pig.hurt', death: 'entity.pig.death', step: 'entity.pig.step' },
  cow: { ambient: 'entity.cow.ambient', hurt: 'entity.cow.hurt', death: 'entity.cow.death', step: 'entity.cow.step' },
  sheep: { ambient: 'entity.sheep.ambient', hurt: 'entity.sheep.hurt', death: 'entity.sheep.death', step: 'entity.sheep.step' },
  chicken: { ambient: 'entity.chicken.ambient', hurt: 'entity.chicken.hurt', death: 'entity.chicken.death', step: 'entity.chicken.step' },
  zombie: { ambient: 'entity.zombie.ambient', hurt: 'entity.zombie.hurt', death: 'entity.zombie.death', step: 'entity.zombie.step' },
  skeleton: { ambient: 'entity.skeleton.ambient', hurt: 'entity.skeleton.hurt', death: 'entity.skeleton.death', step: 'entity.skeleton.step' },
  creeper: { ambient: null, hurt: 'entity.creeper.hurt', death: 'entity.creeper.death', step: null },
  spider: { ambient: 'entity.spider.ambient', hurt: 'entity.spider.hurt', death: 'entity.spider.death', step: 'entity.spider.step' },
  enderman: { ambient: 'entity.enderman.ambient', hurt: 'entity.enderman.hurt', death: 'entity.enderman.death', step: null },
  witch: { ambient: 'entity.witch.ambient', hurt: 'entity.witch.hurt', death: 'entity.witch.death', step: null },
  drowned: { ambient: 'entity.drowned.ambient', hurt: 'entity.drowned.hurt', death: 'entity.drowned.death', step: 'entity.drowned.step', water: { ambient: 'entity.drowned.ambient_water', hurt: 'entity.drowned.hurt_water', death: 'entity.drowned.death_water' } },
  slime: { ambient: null, hurt: 'entity.slime.hurt', death: 'entity.slime.death', step: null, small: { hurt: 'entity.slime.hurt_small', death: 'entity.slime.death_small' } },
};
const ARMOR_EQUIP = { leather: 'item.armor.equip_leather', chainmail: 'item.armor.equip_chain', iron: 'item.armor.equip_iron', golden: 'item.armor.equip_gold', diamond: 'item.armor.equip_diamond', netherite: 'item.armor.equip_netherite', turtle: 'item.armor.equip_turtle' };
function armorEquipSound(id) { const m = /^([a-z]+)_(helmet|chestplate|leggings|boots)$/.exec(id); if (m) return ARMOR_EQUIP[m[1]] || 'item.armor.equip_generic'; if (id === 'carved_pumpkin' || id === 'pumpkin') return null; return null; }
// every event the game can play: the importer stores these files and the standalone export embeds them
function soundEventIds() {
  const s = new Set();
  for (const k in SOUND_TYPES) for (const a of ['break', 'step', 'place', 'hit', 'fall']) s.add(SOUND_TYPES[k][a]);
  for (const m in MOB_SOUNDS) { const d = MOB_SOUNDS[m]; for (const x of [d, d.water || {}, d.small || {}]) for (const k of ['ambient', 'hurt', 'death', 'step']) if (x[k]) s.add(x[k]); }
  for (const k in ARMOR_EQUIP) s.add(ARMOR_EQUIP[k]); s.add('item.armor.equip_generic');
  for (const id of ['block.wooden_door.open', 'block.wooden_door.close', 'block.iron_door.open', 'block.iron_door.close', 'block.wooden_trapdoor.open', 'block.wooden_trapdoor.close', 'block.iron_trapdoor.open', 'block.iron_trapdoor.close',
    'block.fence_gate.open', 'block.fence_gate.close', 'block.stone_button.click_on', 'block.stone_button.click_off', 'block.wooden_button.click_on', 'block.wooden_button.click_off', 'block.lever.click',
    'block.stone_pressure_plate.click_on', 'block.stone_pressure_plate.click_off', 'block.wooden_pressure_plate.click_on', 'block.wooden_pressure_plate.click_off', 'block.chest.open', 'block.chest.close',
    'block.furnace.fire_crackle', 'block.campfire.crackle', 'block.enchantment_table.use', 'block.anvil.use', 'block.anvil.destroy', 'block.anvil.land', 'block.piston.extend', 'block.piston.contract',
    'block.dispenser.dispense', 'block.dispenser.fail', 'block.dispenser.launch', 'block.comparator.click', 'block.fire.ambient', 'block.fire.extinguish', 'block.lava.ambient', 'block.lava.pop', 'block.lava.extinguish',
    'block.water.ambient', 'block.portal.ambient', 'block.portal.trigger', 'block.portal.travel', 'block.pumpkin.carve', 'entity.tnt.primed', 'entity.generic.explode',
    'item.flintandsteel.use', 'item.bucket.fill', 'item.bucket.fill_lava', 'item.bucket.empty', 'item.bucket.empty_lava', 'item.hoe.till', 'item.bone_meal.use',
    'entity.item.break', 'entity.item.pickup', 'entity.experience_orb.pickup', 'entity.player.hurt', 'entity.player.hurt_on_fire', 'entity.player.hurt_drown', 'entity.player.death', 'entity.player.small_fall', 'entity.player.big_fall',
    'entity.player.levelup', 'entity.player.burp', 'entity.player.attack.strong', 'entity.player.attack.weak', 'entity.player.attack.crit', 'entity.player.attack.knockback', 'entity.player.attack.sweep', 'entity.player.attack.nodamage',
    'entity.player.splash', 'entity.player.splash.high_speed', 'entity.player.swim', 'entity.player.teleport', 'entity.generic.eat', 'entity.generic.drink', 'entity.generic.burn', 'entity.generic.extinguish_fire', 'entity.generic.splash', 'entity.generic.swim',
    'entity.generic.small_fall', 'entity.generic.big_fall', 'entity.hostile.small_fall', 'entity.hostile.big_fall', 'entity.hostile.splash', 'entity.hostile.swim',
    'entity.arrow.shoot', 'entity.arrow.hit', 'entity.snowball.throw', 'entity.egg.throw', 'entity.ender_pearl.throw', 'entity.splash_potion.throw', 'entity.splash_potion.break',
    'entity.cow.milk', 'entity.sheep.shear', 'entity.chicken.egg', 'entity.creeper.primed', 'entity.skeleton.shoot', 'entity.enderman.teleport', 'entity.enderman.stare', 'entity.enderman.scream',
    'entity.witch.drink', 'entity.witch.throw', 'entity.zombie.converted_to_drowned', 'entity.slime.squish', 'entity.slime.squish_small', 'entity.slime.jump', 'entity.slime.jump_small', 'entity.slime.attack',
    'entity.minecart.riding', 'entity.minecart.inside', 'entity.boat.paddle_water', 'entity.boat.paddle_land',
    'weather.rain', 'weather.rain.above', 'entity.lightning_bolt.thunder', 'entity.lightning_bolt.impact', 'ambient.cave',
    'ambient.underwater.enter', 'ambient.underwater.exit', 'ambient.underwater.loop', 'ambient.underwater.loop.additions', 'ambient.underwater.loop.additions.rare', 'ambient.underwater.loop.additions.ultra_rare',
    'ambient.nether_wastes.loop', 'ambient.nether_wastes.mood', 'ambient.nether_wastes.additions', 'ui.button.click']) s.add(id);
  return s;
}
const SR = Math.random;
const SFX = {
  voicePitch(baby) { return (SR() - SR()) * 0.2 + (baby ? 1.5 : 1); },
  // block sounds: break (levelEvent 2001), place (BlockItem), hit while mining, step and fall
  block(g, kind, v, x, y, z, cat = 'block') {
    if (!v) return; const t = blockSoundType(v);
    const vol = kind === 'break' || kind === 'place' ? (t.vol + 1) / 2 : kind === 'hit' ? (t.vol + 1) / 8 : kind === 'step' ? t.vol * 0.15 : t.vol * 0.5;
    const pitch = kind === 'break' || kind === 'place' ? t.pitch * 0.8 : kind === 'hit' ? t.pitch * 0.5 : kind === 'fall' ? t.pitch * 0.75 : t.pitch;
    g.sound.play(t[kind], [x + 0.5, y + 0.5, z + 0.5], vol, pitch, cat);
  },
  // the block an entity's feet produce sound from (carpets and snow layers are stood in, not on)
  footBlock(g, e) {
    const dim = e.dimObj || g.dim; const x = Math.floor(e.x), z = Math.floor(e.z);
    const yIn = Math.floor(e.y + 0.001); const vin = dim.getBlock(x, yIn, z); const din = BLOCKS[vin & ID_MASK];
    if (vin && (din.carpet || din.snowLayer || /_carpet$/.test(din.name) || din.name === 'snow')) return [vin, x, yIn, z];
    const y = Math.floor(e.y - 0.2); return [dim.getBlock(x, y, z), x, y, z];
  },
  mobSound(e, kind) {
    const S = MOB_SOUNDS[e.mobType]; if (!S) return null;
    if (e.mobType === 'drowned' && e.inWater && S.water && S.water[kind]) return S.water[kind];
    if (e.mobType === 'slime' && (e.size || 1) <= 1 && S.small && S.small[kind]) return S.small[kind];
    if (e.mobType === 'enderman' && kind === 'ambient' && e.angerTime > 0) return 'entity.enderman.scream';
    return S[kind];
  },
  mobVolume(e) { return e.mobType === 'slime' ? 0.4 * (e.size || 1) : 1; },
  playMob(e, kind) { const id = SFX.mobSound(e, kind); if (id) e.game.sound.play(id, [e.x, e.y + (e.h || 1) * 0.5, e.z], SFX.mobVolume(e), SFX.voicePitch(e.growAge < 0)); },
};
const MOB_HOSTILE = (e) => !(e.T && e.T.passive);
