// ===== Advancements: the five tabs, criteria tracking, toasts, chat announcements and the advancements screen =====
// The vanilla 1.21 advancement trees (story, nether, end, adventure, husbandry) for everything this game has: titles and
// descriptions come from the pack's language file. An advancement shows once it is done or its parent or grandparent is
// done (hidden ones only when done); a tab shows once its root is done. Completing one plays the toast (toast/advancement,
// "Advancement Made!", "Goal Reached!" or "Challenge Complete!" with ui.toast.challenge_complete) and, with the
// show_advancement_messages game rule, announces it in chat. The multi-criteria challenges count only what exists here:
// Adventuring Time lists the overworld biomes this generator makes, Monsters Hunted the hostile mobs in the game, Two by
// Two the animals that breed here, A Balanced Diet the foods here and A Furious Cocktail the effects potions give here.
(function () {
  // [id, parent, icon, frame, trigger, extra]
  const A = [
    ['story/root', null, 'grass_block', 'task', 'has:crafting_table', { bg: 'stone', fb: 'Minecraft' }],
    ['story/mine_stone', 'story/root', 'wooden_pickaxe', 'task', 'has:cobblestone,cobbled_deepslate,blackstone', { fb: 'Stone Age' }],
    ['story/upgrade_tools', 'story/mine_stone', 'stone_pickaxe', 'task', 'has:stone_pickaxe', { fb: 'Getting an Upgrade' }],
    ['story/smelt_iron', 'story/upgrade_tools', 'iron_ingot', 'task', 'has:iron_ingot', { fb: 'Acquire Hardware' }],
    ['story/obtain_armor', 'story/smelt_iron', 'iron_chestplate', 'task', 'has:iron_helmet,iron_chestplate,iron_leggings,iron_boots', { fb: 'Suit Up' }],
    ['story/lava_bucket', 'story/smelt_iron', 'lava_bucket', 'task', 'has:lava_bucket', { fb: 'Hot Stuff' }],
    ['story/iron_tools', 'story/smelt_iron', 'iron_pickaxe', 'task', 'has:iron_pickaxe', { fb: "Isn't It Iron Pick" }],
    ['story/deflect_arrow', 'story/obtain_armor', 'shield', 'task', 'ev:deflect_arrow', { fb: 'Not Today, Thank You' }],
    ['story/form_obsidian', 'story/lava_bucket', 'obsidian', 'task', 'has:obsidian', { fb: 'Ice Bucket Challenge' }],
    ['story/mine_diamond', 'story/iron_tools', 'diamond', 'task', 'has:diamond', { fb: 'Diamonds!' }],
    ['story/enter_the_nether', 'story/form_obsidian', 'flint_and_steel', 'task', 'dim:1', { fb: 'We Need to Go Deeper' }],
    ['story/shiny_gear', 'story/mine_diamond', 'diamond_chestplate', 'task', 'has:diamond_helmet,diamond_chestplate,diamond_leggings,diamond_boots', { fb: 'Cover Me with Diamonds' }],
    ['story/enchant_item', 'story/mine_diamond', 'enchanted_book', 'task', 'ev:enchant', { fb: 'Enchanter' }],
    ['story/cure_zombie_villager', 'story/enter_the_nether', 'golden_apple', 'goal', 'ev:cure', { fb: 'Zombie Doctor' }],
    ['story/follow_ender_eye', 'story/enter_the_nether', 'ender_eye', 'task', 'in:stronghold', { fb: 'Eye Spy' }],
    ['story/enter_the_end', 'story/follow_ender_eye', 'end_stone', 'task', 'dim:2', { fb: 'The End?' }],

    ['nether/root', null, 'red_nether_bricks', 'task', 'dim:1', { bg: 'nether', fb: 'Nether' }],
    ['nether/return_to_sender', 'nether/root', 'fire_charge', 'challenge', 'ev:return_to_sender', { fb: 'Return to Sender', xp: 50 }],
    ['nether/find_bastion', 'nether/root', 'polished_blackstone_bricks', 'task', 'in:bastion', { fb: 'Those Were the Days' }],
    ['nether/obtain_ancient_debris', 'nether/root', 'ancient_debris', 'task', 'has:ancient_debris', { fb: 'Hidden in the Depths' }],
    ['nether/fast_travel', 'nether/root', 'map', 'challenge', 'ev:fast_travel', { fb: 'Subspace Bubble', xp: 100 }],
    ['nether/find_fortress', 'nether/root', 'nether_bricks', 'task', 'in:fortress', { fb: 'A Terrible Fortress' }],
    ['nether/obtain_crying_obsidian', 'nether/root', 'crying_obsidian', 'task', 'has:crying_obsidian', { fb: 'Who is Cutting Onions?' }],
    ['nether/distract_piglin', 'nether/root', 'gold_ingot', 'task', 'ev:barter', { fb: 'Oh Shiny' }],
    ['nether/uneasy_alliance', 'nether/return_to_sender', 'ghast_tear', 'challenge', 'ev:uneasy_alliance', { fb: 'Uneasy Alliance', xp: 100 }],
    ['nether/loot_bastion', 'nether/find_bastion', 'chest', 'task', 'ev:loot_bastion', { fb: 'War Pigs' }],
    ['nether/netherite_armor', 'nether/obtain_ancient_debris', 'netherite_chestplate', 'challenge', 'hasAll:netherite_helmet,netherite_chestplate,netherite_leggings,netherite_boots', { fb: 'Cover Me in Debris', xp: 100 }],
    ['nether/use_lodestone', 'nether/root', 'lodestone', 'task', 'ev:use_lodestone', { fb: 'Country Lode, Take Us Home' }],
    ['nether/charge_respawn_anchor', 'nether/root', 'respawn_anchor', 'task', 'ev:charge_respawn_anchor', { fb: 'Not Quite "Nine" Lives' }],
    ['adventure/spyglass_at_ghast', 'adventure/root', 'spyglass', 'task', 'ev:spyglass_at_ghast', { fb: 'Is It a Balloon?' }],
    ['adventure/spyglass_at_dragon', 'adventure/spyglass_at_ghast', 'spyglass', 'task', 'ev:spyglass_at_dragon', { fb: 'Is It a Plane?' }],
    ['nether/ride_strider', 'nether/root', 'warped_fungus_on_a_stick', 'task', 'ev:ride_strider', { fb: 'This Boat Has Legs' }],
    ['nether/ride_strider_in_overworld_lava', 'nether/ride_strider', 'warped_fungus_on_a_stick', 'task', 'ev:ride_strider_ow', { fb: 'Feels Like Home' }],
    ['nether/explore_nether', 'nether/root', 'netherite_boots', 'challenge', 'multi:nether_biomes', { fb: 'Hot Tourist Destinations', xp: 500 }],
    ['nether/obtain_blaze_rod', 'nether/find_fortress', 'blaze_rod', 'task', 'has:blaze_rod', { fb: 'Into Fire' }],
    ['nether/brew_potion', 'nether/obtain_blaze_rod', 'potion', 'task', 'ev:brew', { fb: 'Local Brewery' }],
    ['nether/all_potions', 'nether/brew_potion', 'milk_bucket', 'challenge', 'multi:effects', { fb: 'A Furious Cocktail', xp: 100 }],

    ['end/root', null, 'end_stone', 'task', 'dim:2', { bg: 'end', fb: 'The End' }],
    ['end/kill_dragon', 'end/root', 'dragon_head', 'task', 'ev:kill_dragon', { fb: 'Free the End' }],
    ['end/dragon_egg', 'end/kill_dragon', 'dragon_egg', 'goal', 'has:dragon_egg', { fb: 'The Next Generation' }],
    ['end/enter_end_gateway', 'end/kill_dragon', 'ender_pearl', 'task', 'ev:gateway', { fb: 'Remote Getaway' }],
    ['end/respawn_dragon', 'end/kill_dragon', 'end_crystal', 'goal', 'ev:respawn_dragon', { fb: 'The End... Again...' }],
    ['end/dragon_breath', 'end/kill_dragon', 'dragon_breath', 'goal', 'has:dragon_breath', { fb: 'You Need a Mint' }],
    ['end/find_end_city', 'end/enter_end_gateway', 'purpur_block', 'task', 'in:end_city', { fb: 'The City at the End of the Game' }],
    ['end/elytra', 'end/find_end_city', 'elytra', 'goal', 'has:elytra', { fb: "Sky's the Limit" }],
    ['end/levitate', 'end/find_end_city', 'shulker_shell', 'challenge', 'ev:levitate', { fb: 'Great View From Up Here', xp: 50 }],

    ['adventure/root', null, 'map', 'task', 'ev:adventure', { bg: 'adventure', fb: 'Adventure' }],
    ['adventure/kill_a_mob', 'adventure/root', 'iron_sword', 'task', 'ev:kill_hostile', { fb: 'Monster Hunter' }],
    ['adventure/trade', 'adventure/root', 'emerald', 'task', 'ev:trade', { fb: 'What a Deal!' }],
    ['adventure/ol_betsy', 'adventure/root', 'crossbow', 'task', 'ev:crossbow', { fb: "Ol' Betsy" }],
    ['adventure/sleep_in_bed', 'adventure/root', 'red_bed', 'task', 'ev:sleep', { fb: 'Sweet Dreams' }],
    ['adventure/salvage_sherd', 'adventure/root', 'brush', 'task', 'ev:sherd', { fb: 'Respecting the Remnants' }],
    ['adventure/craft_decorated_pot_using_only_sherds', 'adventure/salvage_sherd', 'decorated_pot', 'task', 'ev:careful_restoration', { fb: 'Careful Restoration' }],
    ['adventure/trim_with_any_armor_pattern', 'adventure/root', 'dune_armor_trim_smithing_template', 'task', 'ev:trim', { fb: 'Crafting a New Look' }],
    ['adventure/fall_from_world_height', 'adventure/root', 'water_bucket', 'task', 'ev:fall', { fb: 'Caves & Cliffs' }],
    ['adventure/shoot_arrow', 'adventure/kill_a_mob', 'bow', 'task', 'ev:arrow_hit', { fb: 'Take Aim' }],
    ['adventure/kill_all_mobs', 'adventure/kill_a_mob', 'diamond_sword', 'challenge', 'multi:kill_all', { fb: 'Monsters Hunted', xp: 100 }],
    ['adventure/sniper_duel', 'adventure/shoot_arrow', 'arrow', 'challenge', 'ev:sniper', { fb: 'Sniper Duel', xp: 50 }],
    ['adventure/summon_iron_golem', 'adventure/trade', 'carved_pumpkin', 'goal', 'ev:golem', { fb: 'Hired Help' }],
    ['adventure/adventuring_time', 'adventure/sleep_in_bed', 'diamond_boots', 'challenge', 'multi:biomes', { fb: 'Adventuring Time', xp: 500 }],

    ['husbandry/root', null, 'hay_block', 'task', 'ev:consume', { bg: 'husbandry', fb: 'Husbandry' }],
    ['husbandry/breed_an_animal', 'husbandry/root', 'wheat', 'task', 'ev:breed', { fb: 'The Parrots and the Bats' }],
    ['husbandry/tame_an_animal', 'husbandry/root', 'lead', 'task', 'ev:tame', { fb: 'Best Friends Forever' }],
    ['husbandry/fishy_business', 'husbandry/root', 'fishing_rod', 'task', 'ev:fish', { fb: 'Fishy Business' }],
    ['husbandry/plant_seed', 'husbandry/root', 'wheat_seeds', 'task', 'ev:plant', { fb: 'A Seedy Place' }],
    ['husbandry/bred_all_animals', 'husbandry/breed_an_animal', 'golden_carrot', 'challenge', 'multi:breed_all', { fb: 'Two by Two', xp: 100 }],
    ['husbandry/balanced_diet', 'husbandry/plant_seed', 'apple', 'challenge', 'multi:foods', { fb: 'A Balanced Diet', xp: 100 }],
    ['husbandry/obtain_netherite_hoe', 'husbandry/plant_seed', 'netherite_hoe', 'challenge', 'has:netherite_hoe', { fb: 'Serious Dedication', xp: 100 }],
  ];
  const TABS = ['story', 'nether', 'end', 'adventure', 'husbandry'];
  // vanilla requirement lists, cut down to what exists here
  const V_BIOMES = ['badlands', 'bamboo_jungle', 'beach', 'birch_forest', 'cherry_grove', 'cold_ocean', 'dark_forest', 'deep_cold_ocean', 'deep_dark', 'deep_frozen_ocean', 'deep_lukewarm_ocean', 'deep_ocean', 'desert', 'dripstone_caves', 'flower_forest', 'forest', 'frozen_ocean', 'frozen_peaks', 'frozen_river', 'grove', 'ice_spikes', 'jagged_peaks', 'jungle', 'lukewarm_ocean', 'lush_caves', 'mangrove_swamp', 'meadow', 'mushroom_fields', 'ocean', 'old_growth_birch_forest', 'old_growth_pine_taiga', 'old_growth_spruce_taiga', 'pale_garden', 'plains', 'river', 'savanna', 'savanna_plateau', 'snowy_beach', 'snowy_plains', 'snowy_slopes', 'snowy_taiga', 'sparse_jungle', 'stony_peaks', 'stony_shore', 'sunflower_plains', 'swamp', 'taiga', 'warm_ocean', 'windswept_forest', 'windswept_gravelly_hills', 'windswept_hills', 'windswept_savanna', 'wooded_badlands'];
  // the overworld biomes this generator makes (sampled over 12,000 x 12,000 blocks)
  const GEN_BIOMES = ['badlands', 'beach', 'birch_forest', 'cold_ocean', 'dark_forest', 'deep_cold_ocean', 'deep_frozen_ocean', 'deep_lukewarm_ocean', 'deep_ocean', 'desert', 'eroded_badlands', 'flower_forest', 'forest', 'frozen_ocean', 'frozen_peaks', 'frozen_river', 'grove', 'ice_spikes', 'jagged_peaks', 'jungle', 'lukewarm_ocean', 'meadow', 'ocean', 'old_growth_birch_forest', 'old_growth_pine_taiga', 'old_growth_spruce_taiga', 'plains', 'river', 'savanna', 'savanna_plateau', 'snowy_beach', 'snowy_plains', 'snowy_slopes', 'snowy_taiga', 'sparse_jungle', 'stony_peaks', 'stony_shore', 'sunflower_plains', 'swamp', 'taiga', 'warm_ocean', 'windswept_forest', 'windswept_gravelly_hills', 'windswept_hills', 'windswept_savanna', 'wooded_badlands'];
  const V_HOSTILE = ['blaze', 'bogged', 'breeze', 'cave_spider', 'creaking', 'creeper', 'drowned', 'elder_guardian', 'ender_dragon', 'enderman', 'endermite', 'evoker', 'ghast', 'guardian', 'hoglin', 'husk', 'magma_cube', 'phantom', 'piglin', 'piglin_brute', 'pillager', 'ravager', 'shulker', 'silverfish', 'skeleton', 'slime', 'spider', 'stray', 'vex', 'vindicator', 'witch', 'wither', 'wither_skeleton', 'zoglin', 'zombie', 'zombie_villager', 'zombified_piglin'];
  const V_BREED = ['armadillo', 'axolotl', 'bee', 'camel', 'cat', 'chicken', 'cow', 'donkey', 'fox', 'frog', 'goat', 'hoglin', 'horse', 'llama', 'mooshroom', 'mule', 'ocelot', 'panda', 'pig', 'rabbit', 'sheep', 'sniffer', 'strider', 'turtle', 'wolf'];
  const V_FOODS = ['apple', 'baked_potato', 'beef', 'beetroot', 'beetroot_soup', 'bread', 'carrot', 'chicken', 'chorus_fruit', 'cod', 'cooked_beef', 'cooked_chicken', 'cooked_cod', 'cooked_mutton', 'cooked_porkchop', 'cooked_rabbit', 'cooked_salmon', 'cookie', 'dried_kelp', 'enchanted_golden_apple', 'glow_berries', 'golden_apple', 'golden_carrot', 'honey_bottle', 'melon_slice', 'mushroom_stew', 'mutton', 'poisonous_potato', 'porkchop', 'potato', 'pufferfish', 'pumpkin_pie', 'rabbit', 'rabbit_stew', 'rotten_flesh', 'salmon', 'spider_eye', 'suspicious_stew', 'sweet_berries', 'tropical_fish'];
  const V_EFFECTS = ['speed', 'slowness', 'strength', 'jump_boost', 'regeneration', 'fire_resistance', 'water_breathing', 'invisibility', 'night_vision', 'weakness', 'poison', 'slow_falling', 'resistance', 'infested', 'oozing', 'weaving', 'wind_charged'];
  let MULTI = null;
  const multiLists = () => {
    if (MULTI) return MULTI;
    const fx = new Set(); if (typeof POTIONS !== 'undefined') for (const k in POTIONS) for (const e of POTIONS[k]) fx.add(e[0]);
    MULTI = {
      biomes: V_BIOMES.filter(b => GEN_BIOMES.includes(b)),
      kill_all: V_HOSTILE.filter(m => MOB_TYPES[m]),
      breed_all: V_BREED.filter(m => MOB_TYPES[m] && m !== 'mule'),
      foods: V_FOODS.filter(f => ITEMS[f] && ITEMS[f].food),
      effects: V_EFFECTS.filter(e => fx.has(e)),
      nether_biomes: ['nether_wastes', 'soul_sand_valley', 'crimson_forest', 'warped_forest', 'basalt_deltas'].filter(b => BIO[b]),
    };
    return MULTI;
  };

  const Adv = window.Advancements = {
    defs: new Map(), list: [],
    build() {
      if (this.list.length) return;
      for (const [id, parent, icon, frame, trig, x] of A) {
        const d = { id, parent, icon, frame, trig, tab: id.split('/')[0], bg: x.bg, fb: x.fb, xp: x.xp || 0, children: [] };
        // leave out what this game cannot do: items that do not exist
        if (/^(has|hasAll):/.test(trig) && !trig.slice(trig.indexOf(':') + 1).split(',').some(i => ITEMS[i])) continue;
        this.defs.set(id, d); this.list.push(d);
      }
      for (const d of this.list) { let p = d.parent; while (p && !this.defs.has(p)) { const pd = A.find(a => a[0] === p); p = pd ? pd[1] : null; } d.parent = p; if (p) this.defs.get(p).children.push(d); }
      for (const t of TABS) this.layout(t);
    },
    criteria(d) { const m = /^multi:(\w+)$/.exec(d.trig); return m ? multiLists()[m[1]] : ['done']; },
    title(d) { const k = 'advancements.' + d.id.replace('/', '.') + '.title'; const t = Tr(k); return t !== k ? t : d.fb; },
    desc(d) { const k = 'advancements.' + d.id.replace('/', '.') + '.description'; const t = Tr(k); return t !== k ? t : ''; },
    // tree layout: depth across, leaves down; a parent sits level with its first child (like TreeNodePosition)
    layout(tab) {
      const root = this.list.find(d => d.tab === tab && !d.parent); if (!root) return;
      let row = 0;
      const walk = (d, depth) => { d.x = depth; if (!d.children.length) { d.y = row++; return; } d.children.forEach(c => walk(c, depth + 1)); d.y = d.children[0].y; };
      walk(root, 0);
    },
    state(p) { return p.adv || (p.adv = {}); },
    done(p, id) { const s = this.state(p)[id]; return !!(s && s.done); },
    progress(p, d) { const s = this.state(p)[d.id]; const c = this.criteria(d); const n = s && s.c ? c.filter(k => s.c[k]).length : 0; return [n, c.length]; },
    // award one criterion (all of them for single-criterion advancements)
    grant(g, id, crit) {
      this.build(); const d = this.defs.get(id); const p = g && g.player; if (!d || !p || p.isRemote) return false;
      const st = this.state(p); const s = st[id] || (st[id] = { c: {} }); if (s.done) return false;
      const all = this.criteria(d); const k = crit || all[0]; if (!all.includes(k)) return false;
      if (s.c[k]) return false; s.c[k] = 1;
      if (!all.every(c => s.c[c])) return false;
      s.done = g.world ? g.world.tickCount || 1 : 1;
      if (d.xp && !p.creative) { try { g.spawnXP(p.dim, p.x, p.y + 0.5, p.z, d.xp); } catch (e) { } }
      if (d.parent) this.announce(g, d);
      return true;
    },
    revoke(g, id) { const p = g.player; if (p && p.adv) delete p.adv[id]; },
    announce(g, d) {
      const name = this.title(d); const challenge = d.frame === 'challenge';
      this.toast(g, d, name);
      if (!g.world || g.world.rules.show_advancement_messages === false) return;
      const who = (g.settings && g.settings.playerName) || 'Player';
      const verb = d.frame === 'goal' ? 'chat.type.advancement.goal' : challenge ? 'chat.type.advancement.challenge' : 'chat.type.advancement.task';
      const fbv = d.frame === 'goal' ? '%s has reached the goal %s' : challenge ? '%s has completed the challenge %s' : '%s has made the advancement %s';
      let fmt = Tr(verb); if (fmt === verb) fmt = fbv;
      const i1 = fmt.indexOf('%s'), i2 = fmt.indexOf('%s', i1 + 2);
      const parts = [[fmt.slice(0, i1), '#ffffff'], [who, '#ffffff'], [fmt.slice(i1 + 2, i2), '#ffffff'], ['[' + name + ']', challenge ? '#aa00aa' : '#55ff55'], [fmt.slice(i2 + 2), '#ffffff']].filter(x => x[0]);
      g.chat(parts.map(x => x[0]).join('')); const last = g.chatLog[g.chatLog.length - 1]; if (last) last.parts = parts;
    },
    // AdvancementToast
    toast(g, d, name) {
      const challenge = d.frame === 'challenge';
      const head = Tr('advancements.toast.' + d.frame); const title = head !== 'advancements.toast.' + d.frame ? head : d.frame === 'goal' ? 'Goal Reached!' : challenge ? 'Challenge Complete!' : 'Advancement Made!';
      const gs = GUI.cs; const box = el('div', { class: 'mctoast advt' });
      const bgu = VGUI.sprite('adv_toast'); if (bgu) box.style.setProperty('--advt', `url(${bgu})`);
      const ic = el('div', { class: 'advi' }); try { ic.style.backgroundImage = `url(${Icons.get(ITEMS[d.icon] ? d.icon : 'stone').toDataURL()})`; } catch (e) { }
      const t1 = el('div', { class: 'tt' }, title); t1.style.color = challenge ? '#ff88ff' : '#ffff00';
      box.append(ic, t1, el('div', { class: 'tm' }, name)); box.style.transform = `scale(${gs})`; box.style.marginBottom = (32 * (gs - 1)) + 'px';
      let host = document.getElementById('mctoasts'); if (!host) { host = el('div', { id: 'mctoasts' }); document.body.append(host); }
      host.append(box);
      if (challenge) g.sound.play('ui.toast.challenge_complete', null, 1, 1, 'ui'); else g.sound.play('ui.toast.in', null, 1, 1, 'ui');
      setTimeout(() => { box.classList.add('out'); g.sound.play('ui.toast.out', null, 1, 1, 'ui'); setTimeout(() => box.remove(), 600); }, 5000 * ((g.settings && g.settings.notificationTime) || 1));
    },
    // fire an event: every advancement with a matching 'ev:' trigger is granted
    event(g, name, crit) { this.build(); for (const d of this.list) if (d.trig === 'ev:' + name) this.grant(g, d.id, crit); },
    multi(g, kind, key) { this.build(); for (const d of this.list) if (d.trig === 'multi:' + kind) this.grant(g, d.id, key); },
    visible(p, d) {
      if (this.done(p, d.id)) return true; if (d.hidden) return false;
      const par = d.parent && this.defs.get(d.parent); if (!par) return this.done(p, d.id);
      if (this.done(p, par.id)) return true; const gp = par.parent && this.defs.get(par.parent); return !!(gp && this.done(p, gp.id));
    },
  };

  // ---------------- tracking ----------------
  const invHas = (p, id) => (p.inv || []).some(s => s && s.id === id) || (p.armor || []).some(s => s && s.id === id) || (p.offhand && p.offhand.id === id) || (p.cursor && p.cursor.id === id);
  const structAt = (g, kind, x, y, z) => {
    const wg = g.worldGen; if (!wg) return false; x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    try {
      if (kind === 'fortress') return !!Fortress.pieceAt(wg, x, y, z);
      if (kind === 'bastion') return !!Bastion.at(wg, x, y, z);
      if (kind === 'end_city') return !!EndCity.pieceAt(wg, x, y, z);
      if (kind === 'stronghold') { for (const L of Stronghold.near(wg, x, z, x, z)) for (const pc of L.pieces || []) { const b = pc.box; if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) return true; } return false; }
    } catch (e) { } return false;
  };
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    const p = this.player; if (!p || !this.world || p.dead || p.isRemote) return r;
    try {
      Adv.build(); const t = this.world.tickCount || 0;
      if (t % 10 === 0) for (const d of Adv.list) {
        if (Adv.done(p, d.id)) continue; const [k, arg] = d.trig.split(':');
        if (k === 'has' && arg.split(',').some(i => invHas(p, i))) Adv.grant(this, d.id);
        else if (k === 'hasAll' && arg.split(',').every(i => invHas(p, i))) Adv.grant(this, d.id);
        else if (k === 'dim' && p.dim === +arg) Adv.grant(this, d.id);
        else if (k === 'in' && t % 20 === 0 && structAt(this, arg, p.x, p.y, p.z)) Adv.grant(this, d.id);
      }
      if (t % 10 === 5) {
        // a trimmed armour piece, a brewed potion, every potion effect at once
        if ((p.inv || []).concat(p.armor || []).some(s => s && s.trim)) Adv.event(this, 'trim');
        if (p.effects) for (const e in p.effects) if (multiLists().effects.includes(e)) { const all = multiLists().effects.every(x => p.effects[x]); if (all) for (const x of multiLists().effects) Adv.multi(this, 'effects', x); break; }
      }
      // Adventuring Time: the biome you stand in
      if (t % 20 === 7 && p.dim === 0) { const b = this.dim.biomeAt(Math.floor(p.x), Math.floor(p.z)); if (b && multiLists().biomes.includes(b.name)) Adv.multi(this, 'biomes', b.name); }
      if (t % 20 === 9 && p.dim === 1) { const b = this.dim.biomeAt(Math.floor(p.x), Math.floor(p.z)); if (b && multiLists().nether_biomes.includes(b.name)) Adv.multi(this, 'nether_biomes', b.name); }
      // the dragon, its respawn, a gateway jump, levitation, falling from the top of the world
      if (p.dim === 2 && this.world.meta.endFight) { const f = this.world.meta.endFight; if (f.killed) Adv.event(this, 'kill_dragon'); if (f.respawn) Adv.event(this, 'respawn_dragon'); }
      const lp = this._advPos; if (lp && lp.dim === p.dim && p.dim === 2 && Math.hypot(p.x - lp.x, p.z - lp.z) > 400) Adv.event(this, 'gateway'); this._advPos = { x: p.x, z: p.z, dim: p.dim };
      if (p.effects && p.effects.levitation) { if (p._levY === undefined) p._levY = p.y; if (p.y - p._levY >= 50) Adv.event(this, 'levitate'); } else p._levY = undefined;
      if (p.onGround) { if ((p._fallTop || -1e9) >= WORLD_MAX_Y - 1 && p.y <= WORLD_MIN_Y + 5) Adv.event(this, 'fall'); p._fallTop = p.y; } else p._fallTop = Math.max(p._fallTop === undefined ? p.y : p._fallTop, p.y);
      // sleeping and enchanting (also counted as statistics)
      if (this.sleeping && !this._advSlept) { this._advSlept = true; Stats.add(p, 'custom', 'sleep_in_bed'); Adv.event(this, 'sleep'); } else if (!this.sleeping) this._advSlept = false;
    } catch (e) { if (!this._advErr) { this._advErr = true; console.warn('advancements', e); } }
    return r;
  };
  // enchanting: an item in the enchanting table that becomes enchanted
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) {
    const g = this.game(); const ench = this.screen === 'enchanting' && this.data && this.data.tmp; const before = ench && ench[0] ? JSON.stringify(ench[0].ench || ench[0].stored || null) + ench[0].id : null;
    const r = sc.apply(this, arguments);
    try { if (ench && this.screen === 'enchanting') { const s = this.data.tmp[0]; const after = s ? JSON.stringify(s.ench || s.stored || null) + s.id : null; if (before !== after && s && (s.ench || s.stored) && before && /null/.test(before)) { Stats.add(g.player, 'custom', 'enchant_item'); Adv.event(g, 'enchant'); } } } catch (e) { }
    return r;
  };
  // kills and deaths
  const mdie = Mob.prototype.die;
  Mob.prototype.die = function (attacker, kind) {
    const was = this.dead; const r = mdie.apply(this, arguments);
    try {
      const g = this.game; if (!was && attacker && attacker.isPlayer && g && attacker === g.player) {
        Adv.event(g, 'adventure', 'done'); const T = MOB_TYPES[this.mobType];
        if (T && (T.hostile || V_HOSTILE.includes(this.mobType))) Adv.event(g, 'kill_hostile');
        if (multiLists().kill_all.includes(this.mobType)) Adv.multi(g, 'kill_all', this.mobType);
        if (this.mobType === 'ghast' && kind === 'fireball') Adv.event(g, 'return_to_sender');
        if (this.mobType === 'ghast' && this.dim === 0) Adv.event(g, 'uneasy_alliance');
        if (this.mobType === 'skeleton' && kind === 'arrow' && Math.hypot(this.x - attacker.x, this.z - attacker.z) >= 50) Adv.event(g, 'sniper');
      }
    } catch (e) { }
    return r;
  };
  const pdie = Player.prototype.die;
  Player.prototype.die = function (source, attacker) { const was = this.dead; const r = pdie.apply(this, arguments); try { if (!was && this.isPlayer && attacker && attacker.isMob) Adv.event(this.game, 'adventure'); } catch (e) { } return r; };
  // arrows that hit, shields that stop arrows
  const mhurt = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) { const r = mhurt.apply(this, arguments); try { if (r !== false && kind === 'arrow' && attacker && attacker.isPlayer && this.game && attacker === this.game.player) Adv.event(this.game, 'arrow_hit'); } catch (e) { } return r; };
  const phurt = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, source, bypass, attacker) { const blocking = typeof Shield !== 'undefined' && Shield.blocking(this); const r = phurt.apply(this, arguments); try { if (this.isPlayer && blocking && !r && source === 'arrow') Adv.event(this.game, 'deflect_arrow'); } catch (e) { } return r; };
  // crossbows, breeding, taming, curing, golems, trading, fishing, planting, eating, bartering, bastion chests, sherds
  if (typeof Crossbow !== 'undefined') { const cs = Crossbow.shoot; Crossbow.shoot = function (g, p) { const r = cs.apply(this, arguments); try { if (p && p.isPlayer) Adv.event(g, 'crossbow'); } catch (e) { } return r; }; }
  const br = Animal.breed;
  Animal.breed = function (a, b) {
    const r = br.apply(this, arguments);
    try { const g = a.game; const p = g.player; if (p && Math.hypot(p.x - a.x, p.z - a.z) < 16 && p.dim === a.dim) { Stats.add(p, 'custom', 'animals_bred'); Adv.event(g, 'breed'); if (multiLists().breed_all.includes(a.mobType)) Adv.multi(g, 'breed_all', a.mobType); } } catch (e) { }
    return r;
  };
  const tm = Tame.tame;
  Tame.tame = function (m, p) { const r = tm.apply(this, arguments); try { if (p && p.isPlayer && m.game) Adv.event(m.game, 'tame'); } catch (e) { } return r; };
  if (typeof cureZombieVillager === 'function') { const cz = cureZombieVillager; cureZombieVillager = function (m) { const r = cz.apply(this, arguments); try { if (m.game && m.game.player && m.dim === m.game.player.dim && Math.hypot(m.x - m.game.player.x, m.z - m.game.player.z) < 32) Adv.event(m.game, 'cure'); } catch (e) { } return r; }; }
  const ae = Game.prototype.addEntity;
  Game.prototype.addEntity = function (e) { const r = ae.apply(this, arguments); try { if (e && e.isMob && e.mobType === 'iron_golem' && e.playerCreated && this.player && Math.hypot(e.x - this.player.x, e.z - this.player.z) < 16) Adv.event(this, 'golem'); } catch (er) { } return r; };
  const sa = Stats.add;
  Stats.add = function (p, type, key, n) { const r = sa.apply(this, arguments); try { const g = Game.instance; if (g && p === g.player) { if (type === 'custom' && key === 'traded_with_villager') Adv.event(g, 'trade'); } } catch (e) { } return r; };
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (x, y, z, v, def) { const r = sp.apply(this, arguments); try { if (def && /^(wheat|carrots|potatoes|beetroots|melon_stem|pumpkin_stem|nether_wart|torchflower_crop|pitcher_crop)$/.test(def.name)) Adv.event(this, 'plant'); } catch (e) { } return r; };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const e = this.eating; const r = tu.apply(this, arguments);
    try { if (e && !this.eating && e.t >= e.total) { Adv.event(this, 'consume'); if (multiLists().foods.includes(e.id)) Adv.multi(this, 'foods', e.id); } } catch (er) { }
    return r;
  };
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) { const gold = stack && stack.id === 'gold_ingot' && e && e.mobType === 'piglin' && !(e.admire > 0); const r = ie.apply(this, arguments); try { if (gold && e.admire > 0) Adv.event(this, 'barter'); } catch (er) { } return r; };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const v = hit && this.dim.getBlock(hit.x, hit.y, hit.z); const r = ib.apply(this, arguments);
    try {
      if (r && v) { const n = BLOCKS[v & ID_MASK].name; const p = this.player; const STAT = { chest: 'open_chest', trapped_chest: 'trigger_trapped_chest', barrel: 'open_barrel', ender_chest: 'open_enderchest', crafting_table: 'interact_with_crafting_table', furnace: 'interact_with_furnace', blast_furnace: 'interact_with_blast_furnace', smoker: 'interact_with_smoker', anvil: 'interact_with_anvil', chipped_anvil: 'interact_with_anvil', damaged_anvil: 'interact_with_anvil', brewing_stand: 'interact_with_brewingstand', loom: 'interact_with_loom', stonecutter: 'interact_with_stonecutter', smithing_table: 'interact_with_smithing_table', grindstone: 'interact_with_grindstone', cartography_table: 'interact_with_cartography_table', lectern: 'interact_with_lectern', hopper: 'inspect_hopper', dispenser: 'inspect_dispenser', dropper: 'inspect_dropper', beacon: 'interact_with_beacon', bell: 'bell_ring', note_block: 'tune_noteblock', jukebox: 'play_record', cake: 'eat_cake_slice' }; const k = STAT[n] || (/shulker_box$/.test(n) ? 'open_shulker_box' : null);
        if (k) Stats.add(p, 'custom', k);
        if (n === 'chest' && structAt(this, 'bastion', hit.x, hit.y, hit.z)) Adv.event(this, 'loot_bastion'); }
    } catch (e) { }
    return r;
  };
  if (BlockLogic.Brush) { const bb = BlockLogic.Brush.brush; BlockLogic.Brush.brush = function (g, dim, x, y, z) { const be = dim.getBE(x, y, z); const r = bb.apply(this, arguments); try { if (r && be && be.item && /_pottery_sherd$/.test(be.item.id)) Adv.event(g, 'sherd'); } catch (e) { } return r; }; }
  // potions taken out of a brewing stand are marked as brewed
  if (typeof BrewingStands !== 'undefined' && BrewingStands.brew) { const bw = BrewingStands.brew; BrewingStands.brew = function (g, dim, be) { const r = bw.apply(this, arguments); try { const p = g.player; if (p && p.dim === dim.id && Math.hypot(p.x - be.x, p.y - be.y, p.z - be.z) < 16) Adv.event(g, 'brew'); } catch (e) { } return r; }; }
  // Subspace Bubble: leave the Nether through a portal 7 km (overworld) from where you went in
  const cd = Game.prototype.changeDimension;
  Game.prototype.changeDimension = async function (to, viaPortal) {
    const p = this.player; const from = this.dim && this.dim.id; const fx = p && p.x, fz = p && p.z;
    const r = await cd.apply(this, arguments);
    try { if (viaPortal && p) { if (from === 0 && to === 1) p._netherIn = { x: fx, z: fz }; else if (from === 1 && to === 0 && p._netherIn) { if (Math.hypot(p.x - p._netherIn.x, p.z - p._netherIn.z) >= 7000) Adv.event(this, 'fast_travel'); p._netherIn = null; } } } catch (e) { }
    return r;
  };
  // saving
  const pd = Game.prototype.playerData;
  Game.prototype.playerData = function () { const d = pd.call(this); if (this.player && this.player.adv) d.adv = this.player.adv; return d; };
  const lpd = Game.prototype.loadPlayerData;
  Game.prototype.loadPlayerData = function (p, d) { lpd.call(this, p, d); p.adv = d && d.adv ? JSON.parse(JSON.stringify(d.adv)) : {}; };
  // the game rule
  if (typeof GAMERULES !== 'undefined' && !GAMERULES.show_advancement_messages) GAMERULES.show_advancement_messages = { def: true, old: 'announceAdvancements' };
  // sounds and sprites
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['ui.toast.in', 'ui.toast.out', 'ui.toast.challenge_complete']) s.add(k); return s; };
  const lg = Assets.loadGuiExtras;
  Assets.loadGuiExtras = async function (files, png) {
    const r = await lg.apply(this, arguments);
    const T = 'assets/minecraft/textures/gui/';
    const put = async (key, path) => { if (!files.has(path)) return; try { this.gui[key] = await png(path); } catch (e) { } };
    await put('adv_window', T + 'advancements/window.png'); await put('adv_toast', T + 'sprites/toast/advancement.png');
    for (const b of ['stone', 'nether', 'end', 'adventure', 'husbandry']) await put('adv_bg_' + b, T + 'advancements/backgrounds/' + b + '.png');
    for (const k of ['box_obtained', 'box_unobtained', 'title_box', 'task_frame_obtained', 'task_frame_unobtained', 'goal_frame_obtained', 'goal_frame_unobtained', 'challenge_frame_obtained', 'challenge_frame_unobtained', 'tab_above_left', 'tab_above_left_selected', 'tab_above_middle', 'tab_above_middle_selected']) await put('adv_' + k, T + 'sprites/advancements/' + k + '.png');
    return r;
  };

  // ---------------- /advancement ----------------
  const bd = Commands.build;
  Commands.build = function () { const r = bd.apply(this, arguments); Adv.build(); this.defs.advancement = { usage: '/advancement (grant|revoke) <targets> (everything|only <advancement>)', v: [[{ name: 'action', type: 'enum', values: ['grant', 'revoke'] }, { name: 'targets', type: 'players' }, { name: 'what', type: 'enum', values: ['everything', 'only'] }, { name: 'advancement', type: 'enum', values: Adv.list.map(d => 'minecraft:' + d.id).concat(Adv.list.map(d => d.id)), optional: true }]] }; return r; };
  Commands.exec.advancement = function (g, a) {
    Adv.build(); const ids = a.what === 'everything' ? Adv.list.map(d => d.id) : [String(a.advancement || '').replace(/^minecraft:/, '')];
    let n = 0;
    for (const id of ids) { const d = Adv.defs.get(id); if (!d) throw new CmdError('Unknown advancement: ' + id, 0); if (a.action === 'grant') { for (const c of Adv.criteria(d)) if (Adv.grant(g, id, c)) n++; } else { if (g.player.adv && g.player.adv[id]) { delete g.player.adv[id]; n++; } } }
    return (a.action === 'grant' ? 'Granted ' : 'Revoked ') + n + ' advancement' + (n === 1 ? '' : 's');
  };

  // ---------------- the advancements screen (AdvancementsScreen) ----------------
  const iconUrl = new Map(); const icon = (id) => { if (!iconUrl.has(id)) { try { iconUrl.set(id, Icons.get(ITEMS[id] ? id : 'stone').toDataURL()); } catch (e) { iconUrl.set(id, ''); } } return iconUrl.get(id); };
  const spr = (k) => VGUI.sprite(k);
  const box = (parent, x, y, w, h, cls) => { const n = el('div', { class: cls || 'advel' }); n.style.cssText += `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;`; parent.append(n); return n; };
  const SCREEN = {
    bg: 'world', escape() { UI.close(); },
    build(c, d) {
      Adv.build(); const g = this.game(); const p = g.player; const W = c.W, H = c.H;
      const WW = 252, WH = 140; const left = Math.floor((W - WW) / 2), top = Math.floor((H - WH) / 2);
      const tabs = TABS.filter(t => { const root = Adv.list.find(x => x.tab === t && !x.parent); return root && Adv.done(p, root.id); });
      if (d.tab === undefined || !tabs.includes(d.tab)) d.tab = tabs[0];
      const L = c.layer;
      // tabs above the window
      tabs.forEach((t, i) => {
        const sel = t === d.tab; const tx = left + 32 * i, ty = top - 28;
        const n = box(L, tx, ty, 28, 32, 'advtab'); const u = spr('adv_tab_above_' + (i === 0 ? 'left' : 'middle') + (sel ? '_selected' : '')); if (u) n.style.backgroundImage = `url(${u})`; n.style.zIndex = sel ? 3 : 1;
        const root = Adv.list.find(x => x.tab === t && !x.parent); const ic = box(L, tx + 6, ty + 9, 16, 16, 'advicon'); ic.style.backgroundImage = `url(${icon(root.icon)})`; ic.style.zIndex = 4;
        n.addEventListener('mousedown', (e) => { e.stopPropagation(); if (d.tab !== t) { d.tab = t; d.sx = d.sy = undefined; g.sound.play('ui.button.click', null, 0.25, 1, 'ui'); UI.open('advancements', d); } });
        n.title = Adv.title(root);
      });
      // the inside: background tiles, connecting lines, frames and icons, panned by dragging
      const inner = box(L, left + 9, top + 18, 234, 113, 'advinner'); inner.style.overflow = 'hidden'; inner.style.zIndex = 2;
      const win = box(L, left, top, WW, WH, 'advwin'); const wu = spr('adv_window'); if (wu) { win.style.backgroundImage = `url(${wu})`; win.style.backgroundSize = '256px 256px'; } win.style.zIndex = 5; win.style.pointerEvents = 'none';
      c.text(left + 8, top + 6, d.tab ? Adv.title(Adv.list.find(x => x.tab === d.tab && !x.parent)) : Tr('gui.advancements'), { color: '#404040', shadow: false }).style.zIndex = 6;
      if (!d.tab) { inner.style.background = '#000'; const k = 'advancements.empty'; const tx = Tr(k) !== k ? Tr(k) : "There doesn't seem to be anything here... :("; c.text(left + 9 + 117, top + 18 + 52, tx, { center: true, color: '#ffffff' }).style.zIndex = 6; return; }
      const nodes = Adv.list.filter(x => x.tab === d.tab && Adv.visible(p, x));
      const root = Adv.list.find(x => x.tab === d.tab && !x.parent);
      const bg = spr('adv_bg_' + (root.bg || 'stone'));
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9; for (const n of nodes) { const x = n.x * 28, y = n.y * 27; minX = Math.min(minX, x); maxX = Math.max(maxX, x + 28); minY = Math.min(minY, y); maxY = Math.max(maxY, y + 27); }
      // AdvancementTab.scroll: centred when it fits, clamped to the tree otherwise
      const clampX = (v) => maxX - minX <= 234 ? 117 - (maxX + minX) / 2 : clamp(v, -(maxX - 234), -minX), clampY = (v) => maxY - minY <= 113 ? 56 - (maxY + minY) / 2 : clamp(v, -(maxY - 113), -minY);
      if (d.sx === undefined) { d.sx = clampX(117 - (maxX + minX) / 2); d.sy = clampY(56 - (maxY + minY) / 2); }
      const content = box(inner, 0, 0, 234, 113, 'advcontent');
      const cv = el('canvas'); const cs = GUI.cs; cv.width = Math.round(234 * cs); cv.height = Math.round(113 * cs); cv.style.cssText = 'position:absolute;left:0;top:0;width:234px;height:113px;'; inner.prepend(cv);
      const ctx = cv.getContext('2d');
      const tileImg = new Image(); if (bg) tileImg.src = bg;
      const draw = () => {
        const sx = Math.floor(d.sx), sy = Math.floor(d.sy); ctx.setTransform(cs, 0, 0, cs, 0, 0); ctx.imageSmoothingEnabled = false;
        if (bg && tileImg.complete) { const ox = ((sx % 16) + 16) % 16, oy = ((sy % 16) + 16) % 16; for (let x = -16; x < 234 + 16; x += 16) for (let y = -16; y < 113 + 16; y += 16) ctx.drawImage(tileImg, x + ox, y + oy, 16, 16); } else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 234, 113); }
        // AdvancementWidget.drawConnectivity: a black line with a white one inside, parent to child
        for (const pass of [0, 1]) {
          ctx.strokeStyle = pass ? '#ffffff' : '#000000'; ctx.lineWidth = pass ? 1 : 3;
          for (const n of nodes) { const par = n.parent && Adv.defs.get(n.parent); if (!par || !nodes.includes(par)) continue;
            const px = par.x * 28 + sx + 16, py = par.y * 27 + sy + 13, cx2 = n.x * 28 + sx + 16, cy2 = n.y * 27 + sy + 13, mx = px + 14;
            ctx.beginPath(); ctx.moveTo(px, py + 0.5); ctx.lineTo(mx + 0.5, py + 0.5); ctx.lineTo(mx + 0.5, cy2 + 0.5); ctx.lineTo(cx2, cy2 + 0.5); ctx.stroke(); }
        }
        content.style.transform = `translate(${sx}px, ${sy}px)`;
      };
      for (const n of nodes) {
        const done = Adv.done(p, n.id); const x = n.x * 28, y = n.y * 27;
        const fr = box(content, x + 3, y, 26, 26, 'advframe'); const fu = spr('adv_' + n.frame + '_frame_' + (done ? 'obtained' : 'unobtained')); if (fu) fr.style.backgroundImage = `url(${fu})`;
        const ic = box(content, x + 8, y + 5, 16, 16, 'advicon'); ic.style.backgroundImage = `url(${icon(n.icon)})`;
        fr.dataset.id = n.id; ic.dataset.id = n.id;
      }
      // hover: the widget's title bar and description (AdvancementWidget.drawHover)
      let tip = null;
      const showTip = (n) => {
        if (tip) { tip.remove(); tip = null; } if (!n) return;
        const done = Adv.done(p, n.id); const title = Adv.title(n), desc = Adv.desc(n); const [a, b] = Adv.progress(p, n);
        const prog = b > 1 && !done ? a + '/' + b : '';
        const x = Math.floor(n.x * 28 + d.sx) + left + 9, y = Math.floor(n.y * 27 + d.sy) + top + 18;
        const tw = Math.max(Math.ceil(c.measure ? c.measure(title) : title.length * 6) + 42 + (prog ? 30 : 0), 120);
        const lines = []; { const words = desc.split(' '); let cur = ''; const maxW = Math.max(tw - 10, 150); for (const w of words) { const t2 = cur ? cur + ' ' + w : w; if (t2.length * 5.6 > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; } if (cur) lines.push(cur); }
        tip = box(L, x, y, tw, 26 + lines.length * 9 + 6, 'advtip'); tip.style.zIndex = 8; tip.style.pointerEvents = 'none';
        const db = box(tip, 0, 13, tw, 13 + lines.length * 9 + 6, 'advdesc'); const tu = spr('adv_title_box'); if (tu) db.style.borderImage = `url(${tu}) 4 fill / 4px stretch`;
        const bar = box(tip, 0, 0, tw, 26, 'advbar'); const bu = spr(done ? 'adv_box_obtained' : 'adv_box_unobtained'); if (bu) bar.style.borderImage = `url(${bu}) 10 fill / 10px stretch`;
        const fr2 = box(tip, 3, 0, 26, 26, 'advframe'); const fu = spr('adv_' + n.frame + '_frame_' + (done ? 'obtained' : 'unobtained')); if (fu) fr2.style.backgroundImage = `url(${fu})`;
        const ic2 = box(tip, 8, 5, 16, 16, 'advicon'); ic2.style.backgroundImage = `url(${icon(n.icon)})`;
        const t1 = el('div', { class: 'mct' }, title); t1.style.cssText += 'position:absolute;left:32px;top:9px;color:#fff;'; tip.append(t1);
        if (prog) { const t3 = el('div', { class: 'mct' }, prog); t3.style.cssText += `position:absolute;right:6px;top:9px;color:#fff;`; tip.append(t3); }
        lines.forEach((ln, i) => { const t2 = el('div', { class: 'mct' }, ln); t2.style.cssText += `position:absolute;left:5px;top:${28 + i * 9}px;color:${n.frame === 'challenge' ? '#aa00aa' : '#55ff55'};`; tip.append(t2); });
      };
      let drag = null;
      inner.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, sx: d.sx, sy: d.sy }; e.preventDefault(); });
      const mv = (e) => {
        if (drag) { d.sx = clampX(drag.sx + (e.clientX - drag.x) / cs); d.sy = clampY(drag.sy + (e.clientY - drag.y) / cs); draw(); showTip(null); return; }
        const t = e.target; const id = t && t.dataset && t.dataset.id; showTip(id ? Adv.defs.get(id) : null);
      };
      const up = () => { drag = null; };
      inner.addEventListener('mousemove', mv); document.addEventListener('mousemove', (e) => { if (drag) mv(e); }); document.addEventListener('mouseup', up);
      inner.addEventListener('mouseleave', () => { if (!drag) showTip(null); });
      inner.addEventListener('wheel', (e) => { d.sy = clampY(d.sy - Math.sign(e.deltaY) * 16); draw(); e.preventDefault(); }, { passive: false });
      if (bg && !tileImg.complete) tileImg.onload = draw;
      draw();
    },
  };
  UI.scr_advancements = function (d) { return this.mc(SCREEN, d || {}); };
  // the pause menu button and the L key
  const ob = Game.prototype.onBinding;
  Game.prototype.onBinding = function (code, down, e) {
    if (down && this.player && !UI.screen && KB.actionsFor(code).includes('advancements')) { UI.open('advancements', {}); return; }
    return ob.apply(this, arguments);
  };
  // L again (or Esc) closes it
  document.addEventListener('keydown', (e) => { if (UI.screen === 'advancements' && typeof KB !== 'undefined' && KB.actionsFor(e.code).includes('advancements')) { e.preventDefault(); UI.close(); } });
  Object.assign(KB_FALLBACK, { advancements: 'Advancements' });
})();
