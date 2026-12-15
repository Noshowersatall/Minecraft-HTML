# Blockcraft: handoff notes

Blockcraft is a single-file browser game based on Minecraft Java Edition 1.21.11.
- The assets build embeds extracted textures and sounds.
- The browser performance target is about 30 fps.

## Layout
- `src/load-order.txt`: the one list of every source file, in the order the build joins them. A file can use and wrap anything listed above it, so core systems come first and the features that plug into them follow. `build.js` stops with a message if a file is missing from the list, listed twice, or listed but gone.
- `src/shared/`: code that runs both in the Web Worker that generates chunks and on the main thread. `core/` (utilities, noise, chunk light, the worker entry), `blocks/block-registry.js` (every block), `worldgen/` (terrain, biomes, plants, ocean and cave life, and `nether/`, `end/`, `structures/`). `build.js` puts it in `<script id="shared-src">`, and the worker is started from that text.
- `src/game/`: the main-thread game, by topic:
  - `core/` the game loop, player data and saves, commands, boot, and `feature-kit.js` (helpers the feature files share: `FeatureKit.item`, `.hurtHandStack`, `.sounds`).
  - `engine/` maths, chunk meshing, block models, dimensions, the WebGL renderer, the world. `render/` textures, icons, and render-only features (Glowing outline, spawner mob, shield patterns).
  - `blocks/` block behaviour, with `redstone/` and `storage/`; `items/`; `entities/` (the entity base, player, minecarts, boats); `mobs/`; `villages/`; `world/` (`overworld/`, `nether/`, `end/` features).
  - `ui/` screens, HUD, inventory, options, advancements; `vanilla-assets/` reading the imported pack; `audio/`; `net/` multiplayer; `import/` Java world import.
  - A new feature gets its own file in the folder of its topic, wrapped in `(function () { ... })();`, and a line in `load-order.txt` after the files it builds on (usually near the end).
- `node build.js` builds `dist/minecraft.html` (about 2.3 MB, no assets).
- **Real-assets build.** Run this when sound events or the pack keep regex change. It needs Playwright and takes a few minutes:
  `node test/make_assets_build.js <minecraft-java-1.21.11-assets.zip> <out.html>`
  Supply the extracted assets ZIP as the first argument.
- **Code-only changes.** `python3 test/splice.py <old-assets-build.html> dist/minecraft.html <out.html>` swaps the new code (style, shared-src, main script) into an existing assets build.
- **Tests.**
  - Each test runs headless Chromium through `test/harness.js` (`H.open`, `H.world({seed, mode, diff, flat, day})`, `H.shot`).
  - Run one as `F=<build.html> node test/<name>.js`. Each prints PASS/FAIL lines and a total.
  - The suites: behav, regress, brew, fish, ws, books, maps, decor, storage, nether, ow, mobs, spawns, ride, smoke.
  - Screenshots use a temporary directory by default. Set `SHOTS` to choose a directory.

## Conventions (important)
- **Extend by wrapping.** Write `const x = fn; fn = function () { ... x.apply(this, arguments) ... }`. The same goes for prototype methods (`Game.prototype.tick`, `BlockLogic.*`, `RS.*`, `getBlockDrops`, `vanillaState`, `blockCollision`, `blockSelectionBoxes`, `soundEventIds`, `rollLoot`, `fillLoot`, `itemName`, `Commands.build`/`Commands.exec`, and others).
- **Blocks.**
  - Add new blocks in `src/shared/blocks/block-registry.js`, before `const AIR = 0;`, using `B(name, props)`. Block values are Uint16: id in the low 10 bits (`ID_MASK` 1023), state in the top 6 bits (`META_SHIFT` 10), so a block's state must fit in 0-63. There are 566 blocks; the limit is 1023. Saves use `CHUNK_FORMAT` 2; format-1 chunks (9-bit ids) are converted in `decodeChunk`. Tripwire connections are worked out from neighbours (not stored).
  - A block value is `id | meta << META_SHIFT`; build one with `mkb(id, meta)`. `ID_MASK` gives the id.
  - Never insert a block or a biome in the middle of a list: it shifts the ids saved in existing worlds. New biomes go after `BIO`; see `src/shared/worldgen/nether/nether-forests.js`.
- **Rendering with the real pack.**
  - Vanilla blockstate and model JSON from the pack are used. `vanillaState(def, v)` must return `{name, props}` that match the vanilla blockstate.
  - Item models: `VItemModels.get`. Entity models: `MODELS` and `buildModelGeometry`.
- **Sounds.**
  - The real-assets build only embeds the sound events that `soundEventIds()` returns.
  - Don't add `music.*` events there. Music is embedded separately, and adding a music event duplicated about 21 MB.
- **Fallback item art.** `ITEM_LOOK[id] = [template, ...colors]` must use a real `ITEM_TPL` template: ingot gem lump dust stick pickaxe axe shovel hoe sword helmet chestplate leggings boots food meat bread bucket seeds string feather bone arrow bow book egg boat ball carrot flint_and_steel shears egg_spawn plate door bed repeater sugar_cane. A bad template crashes the game when it starts.
- **Directions.** `DIRS` indices: 0 north (-z), 1 south, 2 west, 3 east, 4 down, 5 up. `OPP[d]` is the opposite. `FACING_NAMES`.
- **Block entities.**
  - Access them with `dim.getBE`/`dim.setBE`/`markBE`. They live in `chunk.blockEntities`.
  - Worldgen pushes them to `r.be`: chest `{type:'chest', loot, lootSeed}`, dispenser `{type:'dispenser', items}`, `{type:'spawner', mob}`, `{type:'brushable', table, bseed}`, and `{type:'spawn_entity', kind, mob, ex, ey, ez}`. Handlers for that last one are in `GenSpawns.handlers`.
- **Loot.** `LOOT_TABLES[name] = [{rolls:[a,b], entries:[[id, weight, min, max, opts]]}]`. A `null` id means an empty roll.
- **Structures.** In `src/shared/worldgen/structures/overworld-structures.js`, `OWS.defs` uses vanilla random-spread placement: salt, spacing, sep, `make()` → layout, and `draw(g, L, W)`. `W` is a rotated local writer with `set`/`box`/`fill`/`down`/`chest`/`dispenser`/`brushable`/`mob`/`be`/`face`.
- **Honesty.** The About screen (`ABOUT_HTML` in `src/game/ui/ui.js`) has an honest list of what's in the game and what's missing. Update it with every batch.

## Feature coverage
The following features are missing from this build.
- Recreations of more Mojang creature designs: mules, the remaining animals, and mob heads other than the dragon head.
- Raids, wandering traders, ocean monuments, mansions, ancient cities, trial chambers.
- The `mojang`, `creeper` and `piglin` banner patterns.

## Done most recently (December 2026)
- **Batch 1 (Nether), delivered.**
  - Crimson and warped forests: biome noise, nylium, huge fungi, vines, bone meal, fog, spores, ambient loops, spawns, and hoglins avoiding warped fungus.
  - Rule-built bastion remnants (housing, hoglin stable, treasure) with vanilla loot. The netherite upgrade template was moved from fortresses to bastions.
  - Blackstone family, basalt, and the iron chain.
- **Batch 2 (overworld).**
  - Desert pyramid: a port, with the TNT trap and the sand cellar.
  - Jungle temple: a port, with tripwire arrow traps and a three-lever puzzle that the game checks itself.
  - Igloo with its basement, shipwrecks, buried treasure, and trail ruins.
  - Suspicious sand and gravel, brushing, pottery sherds, the buried treasure map with its X, tripwires and hooks with redstone, and `/locate structure`.
- **Fixes.**
  - `NetPeer.receive` now validates every size before trusting it (`NET_MAX_PACKET` 48 MB).
  - Arrow keys turn the camera (`src/game/core/keyboard-look.js`) when trackpad input is unavailable while typing.
  - Nether biomes are kept when saved chunks are re-lit (`src/shared/core/worker-entry.js` `biomesOnly`).

- **Batch 3 (polish, advancements, statistics).**
  - The spinning mob inside spawners (`game/render/spawner-mob.js, game/render/shield-banner-patterns.js`).
  - Banner patterns on the 3D shield: six reserved texture slots re-uploaded at run time. In first person you see the back of the shield, as in vanilla.
  - Advancements (`src/game/ui/advancements.js`): five tabs, toasts, chat, `/advancement`, the L key, and saving with the player.
  - Statistics: sortable item columns, plus counts for opening chests, using workstations, sleeping, enchanting and breeding.
- **Texture layer limit.** `VSpecial.registerTiles` now shares the layer of any empty or duplicate tile. The texture array had reached 2040 of 2048 layers, and now uses about 2044 (batch 6). Since batch 6 there are two texture arrays: layers 2048+ go into `r.texArr2` (unit 6, `u_tex2`; `r.uploadLayer(layer, mips)` picks the array), so the real limit is 4096. Greedy-mesh keys give the layer 12 bits. Watch this number when adding textures (`TEX.names.length`).

- **Batch 4 (Nether biomes, striders, pots, ocean ruins, swamp huts).**
  - Soul sand valleys and basalt deltas: `NetherForest.biomeAt` (noises 24/25, only where the column would be Nether wastes) and `NetherForest.valleyDeltas` in `src/shared/worldgen/nether/nether-forests.js`. Fog, ash particles, ambience and spawn lists in `src/game/world/nether/nether-forests.js` / `src/game/world/nether/soul-sand-basalt-striders.js`.
  - Soul fire (`soul_fire` block, made by `BlockLogic.changed` when fire lands on soul sand/soil), soul soil, bone blocks.
  - Striders (`src/game/world/nether/soul-sand-basalt-striders.js`): lava is solid for them via an `Entity.collectBoxes` wrapper; riding uses `T.riderOffset` and the brain; `warped_fungus_on_a_stick` boost via `Game.useItem`; lava-sea spawning in a `Game.tick` wrapper.
  - Decorated pots (`src/game/blocks/decorated-pots.js`): drawn every frame through `BER` with a cached item mesh keyed `pot:<facing>:<sherd sig>`; tiles from `entity/decorated_pot/*` registered in `PotTex.load` (about 28 layers). BE `{type:'decorated_pot', sherds:[back,left,right,front], item}`.
  - Ocean ruins and swamp huts: `OWS.defs` in `src/shared/worldgen/structures/overworld-structures.js` (`draw` now also receives `be`); loot tables, `/locate` names and the black cat in `src/game/world/overworld/ocean-ruins-swamp-huts.js`.
  - Advancements added: This Boat Has Legs, Feels Like Home, Hot Tourist Destinations, Careful Restoration.
  - Test: `test/batch4.js`.

- **Batch 5 (block limit, ocean life, caves, Nether extras, spears).**
  - Waterlogged plants: `aqua: 1` (always) or `aqua: 2` (state bit 32) on the block def; `aquaV(v)` in `src/shared/blocks/block-registry.js`. The mesher draws a water source in the cell (`Mesher.vBlock/blockModel` wrappers + `liquid()` treats aqua cells as water); `Entity.updateFluids` counts them as water; breaking one leaves water (`BlockLogic.changed`).
  - Generation: `src/shared/worldgen/ocean-and-cave-life.js` (`Life.ocean`: seagrass, kelp, coral reefs, sea pickles; `Life.caves`: dripstone and lush regions from 2D noise, glow lichen, azalea trees, geodes).
  - `src/game/world/overworld/ocean-life.js` (corals dying, kelp growth, bubble columns `Bubbles.rebuild`, flower pots with `POT_PLANTS` index as state, sounds of all new blocks), `src/game/world/overworld/cave-blocks.js` (amethyst, dripstone thickness, cave vines, dripleaf tilt, moss/azalea bone meal, spyglass), `src/game/world/nether/soul-lights-anchor-lodestone-spears.js` (soul lights, respawn anchor, lodestone compass via `Dial.compassValue`, spears).
  - `def.placeMeta(g, x, y, z, face, pf, cur, meta, hit)` is a new hook in `Game.tryPlace` for a block's placement state (return false to refuse).
  - Item definitions that `select` on `display_context` (spears, spyglass) now get their GUI/ground model (`itemHasDisplaySelect`).
  - Test: `test/batch5.js` (11 checks). Run the browser tests one at a time: several at once can crash the headless tab.

- **Batch 6 (texture headroom, copper, finishing touches, biomes).**
  - `src/game/blocks/copper.js`: oxidation (`copperStage`/`copperKind` on the defs, `COPPER_STAGES`), axe scraping, copper bulbs (`redstone: 'bulb'`), lightning rods and `Lightning.strike(g, x, z)`, the crafter (`Crafter.craft`, BE via `containerAt`, `CONTAINER_SLOTS.crafter`).
  - `game/world/overworld/dripstone-drips.js, game/items/spear-lunge.js, game/mobs/mobs-with-spears.js`: dripstone drips / cauldron filling / growth, Lunge (`ENCHANTS.lunge`, `itemFits` wrapper), mobs with spears (`T.attackFor`). Soul campfire damage is `onCampfire === 2`.
  - `src/shared/worldgen/cherry-mangrove-deep-dark.js`: cherry groves and mangrove swamps (`pickBiome2` wrapper; new biomes need `vtemp` or they get snow), cherry trees (`placeTree2` type 'cherry'), mangroves (`WorldGen2.prototype.mangrove`), the deep dark (`DeepDark.at`). Shared code runs in the worker too: use `globalThis`, never `window`.
  - `src/game/world/overworld/cherry-mangrove-sculk.js`: wood recipes, petals, mud, sapling growth, sculk sensors/shriekers/catalysts (`Sculk`).
  - New block names must have a fallback painter that does not crash (`src/game/render/textures.js` `WOOD_COL` etc.): a crash there stops the whole texture build.
  - Test: `test/batch6.js` (6 checks).

- **Batch 7 (pale garden, bamboo, scaffolding, copper lights, boats).**
  - `src/game/world/overworld/pale-garden-bamboo-copper-lights.js`: bamboo (`Bamboo.grow/leaves`; state: age 1 | leaves<<1 | stage 8), scaffolding (distance in the state; `Entity.collectBoxes` drops its top box for sneaking players and anyone inside it; sneaking inside it turns off ladder-holding), eyeblossoms (day/night swap), pale moss, copper torch/lantern/bars/chain (`copperKind` lantern/bars/chain weather through `src/game/blocks/copper.js`), boats for cherry/mangrove/pale oak.
  - `src/shared/worldgen/cherry-mangrove-deep-dark.js`: pale garden (dark forest with weirdness < -0.15; pale oaks are dark-oak shapes with swapped blocks), bamboo jungle (jungle with weirdness > 0.1), flooded mangrove swamps (a first pass lowers the ground to just under sea level before trees).
  - Since batch 7 the texture array really uses the second array (2107 layers).
  - Test: `test/batch7.js` (7 checks; sneaking in tests: `g.settings.toggleCrouch = true; g.crouchToggled = true`).

- **Batch 8 (mushroom fields, wells, fossils, waterlogging, stalagmites, Java import).**
  - `src/shared/worldgen/mushroom-fields-wells-fossils.js`: mushroom fields (`BIO.mushroom_fields`, picked where continentalness < -1.05; the generate wrapper raises a mycelium island), huge mushrooms (`globalThis.HugeMushroom(c, X, Y, Z, R, red)`), small mushrooms, fossils (deserts and swamps, 1 in 64 chunks), the `desert_well` structure def (suspicious sand with `desert_well_archaeology`).
  - Waterlogging: `def.aqua === 2` blocks hold water when state bit 32 is set (`aquaV(v)`); the list is set at the end of `src/shared/blocks/block-registry.js`. `game/blocks/waterlogging.js, game/world/overworld/mushrooms-and-mycelium.js, game/world/overworld/desert-wells.js` strips the bit before shape code (`vanillaState`, collision, selection, `blockBoxes`, `isSupported`), meshes the water, waterlogs on placement into a source, and handles buckets. Waterlogged blocks do not yet spread water sideways; chests are not waterloggable.
  - Mushroom blocks keep six face bits in the meta (N,S,W,E,down,up). Mycelium spreads; mushrooms spread in the dark; bone meal grows huge mushrooms; mushroom stew.
  - `game/world/overworld/dripstone-drips.js, game/items/spear-lunge.js, game/mobs/mobs-with-spears.js`: half of the dripstone growth ticks now grow a stalagmite under the tip.
  - `src/game/import/java-worlds.js`: `JavaImport` reads Java worlds from 1.16 on (zip via a small central-directory reader + `DecompressionStream`, or a folder via `webkitdirectory`): level.dat, region files of all three dimensions, palette/long-array unpacking, state matching by name + most matching properties against every `vanillaState` of every block (`buildIndex`), containers, the player. Buttons "Java .zip" and "Java folder" on the world list. Never writes Java files; no export.
  - Saved boats of cherry/mangrove/pale oak keep their wood (`BOAT_WOODS` is extended in `src/game/world/overworld/pale-garden-bamboo-copper-lights.js`).
  - Internet multiplayer already existed (PeerJS-style lobby for server names in `src/game/net/server-names.js`, STUN in `NET_ICE`, TURN relay via `NetRelay`); the ABOUT text was corrected.
  - Assets build since batch 8: 2116 layers.
  - Test: `test/batch8.js` (5 checks; the Java check builds its own tiny world with `/tmp/jw/make.js` – copy kept in `test/javaworld_make.js`).

- **Batch 9 (multiplayer security).**
  - `src/game/net/transport.js`: `NET_PROTOCOL` 2. `NetPeer.limit({maxPacket, bps, mps})` meters incoming bytes and packets and disconnects floods; the outgoing queue is capped (96 MB); `NetCodec.inflate(u8, max)` stops decompression bombs (invite codes: 512 KB, chunks: the exact size); `netRebuild` copies only data fields (never methods, getters, `__proto__`, links), requires `type` and sane `w/h`, clamps numbers; `NetSec` (SHA-256, HMAC, nonce, constant-time compare); `Net.key()` is this browser's private player key (settings.netKey); `Net.cleanName` refuses `__proto__`-like names.
  - `src/game/net/host.js`: every client message is rate limited (`RATES`, token buckets) and validated; misbehaviour costs strikes that fade (10/s); over `MAX_STRIKES` the player is kicked. Block edits: own dimension, within 20 blocks (40 up/down), chunk sent to them, valid ids, no unobtainable blocks outside creative, adventure only changes states; refused rows are corrected with `resync`. Movement (`pos`): host-owned game mode (`c.mode`, sent with `gm`), 16 blocks per tick (a chorus hop) / 110 per second (more for knockback the host sent), dimension changes only next to a portal or on respawn, respawn only at the world spawn or a bed/anchor the host saw set (`spawnOK`), first position near the expected spot, refused moves are rubber-banded with `tp`. Containers (`be`): within 10 blocks, same type, items validated, no growing, no progress fields. Entities (`spawn`): class whitelist with costs, within 16 blocks, mobs only in creative (except golems/silverfish), TNT fuse ≥ 10. Attacks within reach, damage ≤ 60 (mace 2000), knockback and fire capped. Explosions ≤ 5.5 power within 12 blocks. `sys` messages must start with the player's name. Saved players keep the host's position, dimension and mode (`hostMode`), not the client's claims. Hello once, 15 s hello timeout, max players (`lan.max`), bans checked by name and key hash, names owned by key hash (`meta.playerKeys`).
  - `src/game/net/client.js`: the position is sent before block edits and entities each tick; host messages are validated (items, effects, numbers, arrays, chunk sizes); `gm` and `tp` with a dimension are handled; a new spawn point is reported at once.
  - `src/game/net/server-names.js`: join requests are limited (12 a minute, 3 open invites, one per requester, 60 s expiry); optional password with challenge (HMAC of nonce, server id and requester id) and a one-minute lockout after five wrong answers; replies must come from the invited requester. LAN screen: password and Max players; Join screen: password.
  - `src/game/net/safety.js`: the game's lookup tables (`ITEMS`, `EFFECTS`, `MOB_TYPES`, `ENCHANTS`, `BID`, `MODELS`, `LOOT_TABLES`...) have no prototype, so "constructor" etc. find nothing; `/kick`, `/ban`, `/pardon`, `/banlist` (host only, also with commands off), `/list` with real players; unused invites expire.
  - Test: `test/netsec.js` (20 checks: a full second game for normal play, then raw attacker connections). This test machine runs out of memory (6 GB) with two games open for more than about a minute, with or without networking and with older versions too, so the second full game runs only briefly; if a page crashes, rerun it.

- **Batch 10 (everyday gaps).**
  - `src/shared/blocks/block-registry.js`: `LOG_WOODS`, `SIGN_WOODS`; stripped logs/wood, `*_wood`, stems/hyphae, stripped bamboo; four sign blocks per wood (`def.sign`: standing rotation 0-15 / wall facing / hanging rotation + 16 attached / wall_hanging facing; all waterloggable); copper chests (`copperKind: 'chest'`, `chestTex`); `CHEST_LIKE` (1 chest, 2 copper) replaces `=== BID.chest` in src/game/engine/block-models.js, src/game/render/icons.js, src/game/vanilla-assets/models-and-blockstates.js, src/game/vanilla-assets/item-models.js, src/game/blocks/storage/double-chests-shields-cart-kinds.js (halves join within a family; `ChestPair.set` keeps the block and the water bit); `chestSound()` picks copper open/close sounds.
  - `src/game/vanilla-assets/asset-import.js` registers `entity/chest/copper*` and `entity/signs/(hanging/)<wood>` tiles. `src/game/blocks/signs.js`: `SignText` (BE `{type:'sign', front:{lines,color,glow}, back}`), VM.entry wrapper meshes the board from the sheet tiles (SignRenderer/HangingSignRenderer transforms), selection boxes, support, placement (`tryPlace` wrapper), dye / glow ink / ink sac, `SCREENS.sign` editor (board from the pack behind four inputs, widths fitted to 90/60 font px), per-frame text quads in `renderEntities` (glowing text full-bright with outline). Text is synced in multiplayer through the usual container BE path (`UI.data.be`) and on close.
  - `game/blocks/stripping-and-wood.js, game/entities/bamboo-raft.js, game/blocks/storage/copper-chests.js, game/blocks/redstone/crafter-slot-toggles.js, game/blocks/waterlogged-water-flow.js`: axe stripping (`STRIPPABLE`), wood recipes, bamboo raft (`MODELS.raft`, `boat_bamboo`, `bamboo_raft` item; `Boat.dropItem` handles it), copper chest recipe, crafter slot toggles (`be.disabled`, `insertSlots`/`UI.accepts`/`containerSignal` wrappers, `.crafter-off` style), waterlogged blocks as water sources (`BlockLogic.aquaOpen`/`aquaFlow`, scheduled `aquaflow` ticks; `fluidTick` counts waterlogged neighbours as sources).
  - `src/game/import/java-worlds.js` imports sign text (`textOf`).
  - Assets build since batch 10: 2422 layers. Test: `test/batch10.js` (8 checks).

- **Batch 11 (plants and farming, vanilla rules).**
  - `src/shared/blocks/block-registry.js`: stems (`def.stem` age 0-7), attached stems (`def.stemAttached`, facing), beetroots (`crop`, 4 stages), cocoa (`def.cocoa`, meta = facing toward the log | age << 2), sweet berry bush (`berryBush`, age 0-3), vine (meta N1 S2 W4 E8 UP16), lily pad, double plants (`double`, meta bit 0 = upper; `flowerTall` for the four flowers), tulips ×4 and lily of the valley, bush, firefly bush (light 2), cactus flower, wildflowers and leaf litter (`petals`, meta facing | (count-1) << 2), short/tall dry grass (`dryGrass` 1/2, both one block tall like vanilla).
  - `src/game/blocks/plants-and-farming.js`: `PlantRules.growthSpeed` (CropBlock.getGrowthSpeed: own farmland 1 dry / 3 moist, the 8 around quartered, halved for both-row or diagonal neighbours of the same crop), random-tick overrides for crops (light ≥ 9, beetroot skips 1/3), stems (fruit on a random side, attaches), cocoa (1/5), berry bush (1/5, light ≥ 9 above), vines (VineBlock.randomTick incl. canSpread 5 in 9x3x9; downward growth is uncapped like vanilla), cactus (1.21.5 incl. flower 10%/25%); support, neighbour updates (attached stem reverts; vine faces; a double plant's lower half goes only when the change comes from above, because `BlockLogic.changed` also runs `neighborChanged` on the block itself), states, shapes, tints (stem age colour, attached 0xE0C71C, lily pad 0x208030, dry_foliage colormap for leaf litter), drops, placing (`tryPlace`; lily pads via `useItem` with a fluid raycast), picking berries (`interactBlock`), bone meal (+2..5, beetroot floor(2..5 / 3)), thorns via an `updateFluids` wrapper (+ `inBerry` slowdown in `src/game/entities/entity.js`), boats break lily pads, fireflies/idle sound in a `Game.tick` wrapper, items/foods/recipes/fuel/compost/loot.
  - `src/game/blocks/block-logic.js`: farmland under stems doesn't dry to dirt. `src/shared/worldgen/terrain-v2.js`: beetroots in village farms, tulips and lily of the valley in the flower lists. `src/shared/worldgen/plants.js` (shared): worldgen pass (jungle trunk/leaf vines and cocoa with the vanilla decorator chances, 127 jungle wall-vine tries, swamp/mangrove leaf vines, lily pads, taiga berry patches, cactus flowers 25%; approximations for tall grass, large ferns, double flowers, bushes, firefly bushes, wildflowers, leaf litter, dry grass).
  - The mushroom stew bowl came back twice (the batch 8 tick wrapper plus the item `remainder`): the wrapper is gone; stew saturation fixed to 7.2.
  - Assets build since batch 11: 2478 layers. Test: `test/batch11.js` (13 checks, growth chances measured over thousands of random ticks).

- **Batch 12 (building block sets).**
  - `src/shared/blocks/block-registry.js` (end of the list, after batch 11): crimson/warped stairs, slab, fence, gate, door, trapdoor, button, plate (`vsound: 'nether_wood'`, no fire); tuff set (vsound tuff / polished_tuff / tuff_bricks); red sandstone set; cut/smooth sandstone slabs and stairs; quartz bricks, chiseled, smooth and slabs/stairs; blackstone and polished blackstone pieces; red/chiseled/cracked nether bricks and walls; end stone brick and mud brick pieces; the missing stone walls; polished deepslate pieces, cracked deepslate tiles, infested deepslate; 16 stained glass panes (`render: 'translucent'`); raw ore blocks; blue ice (`slip` 0.989, silk touch only). 903 of 1024 block ids are used now.
  - `FLAMMABLE` now covers cherry, mangrove, pale oak and bamboo wood, `_wood`/bamboo blocks, and the batch 11 plants (vine 15/100).
  - `src/game/blocks/building-block-sets.js`: recipes and smelting; `buildStonecut()` (was an IIFE in `src/game/blocks/workstations.js`) is rerun after the new recipes, keeping hand-added entries; nether wood removed from `FUEL`.
  - `src/shared/worldgen/terrain-v2.js`: sand / red sand placed over air at surface time become sandstone / red sandstone (vanilla ON_CEILING rule).
  - Assets build since batch 12: 2540 layers. Test: `test/batch12.js` (7 checks).

- **Batch 13 (redstone and utility blocks).**
  - `src/shared/blocks/block-registry.js`: `note_block` (meta note 0-24 | powered 32), `jukebox` (BE `jukebox` `{items:[disc], playing, started, t, song, seq}`; meta has_record), `daylight_detector` (power | inverted 16; BE `daylight_detector` for ticking, immovable), `target` (power), the two weighted plates (`redstone: 'plate'` + `weight` 15/150; meta power), `trapped_chest` (CHEST_LIKE 3, pairs only with trapped), `ender_chest` (CHEST_LIKE 4, never pairs, light 7), `calibrated_sculk_sensor` (phase | facing << 2 | waterlogged 32; power in `Vibes.sensorState`), `chiseled_bookshelf` = four block ids (one per facing, `def.cbook`), meta = the six slot bits, BE `chiseled_bookshelf` `{items[6], last}`.
  - `game/blocks/redstone/ (note-blocks, daylight-detectors, target-blocks, weighted-pressure-plates, sculk-vibrations, comparator-inputs, repeater-locking-and-pistons, bells-wire-and-sound-sets), game/blocks/jukebox-and-music-discs.js, game/blocks/chiseled-bookshelves.js, game/blocks/storage/trapped-and-ender-chests.js`: everything else — `NoteBlocks`, `Jukebox` (records stream from `g.sound.music.files` through `<audio>`, 64-block falloff, music paused), `Daylight`, `Target` (+ Arrow/Thrown wrappers via `projectileHit`), `WeightedPlates` (+ a rewritten `Game.checkPlates`), `TrappedChests`, ender chest inventory in `p.enderItems` (saved as `playerData().ender`), `ChiseledShelf`, `Vibes` (sculk vibrations with frequencies, travel time, wool occlusion and damping; replaces `Sculk.vibrate`/`scan` from src/game/world/overworld/cherry-mangrove-sculk.js), `analogAt` + a vanilla `Comparators.rearInput`, repeater locking, piston quasi-connectivity, `PistonResolver` (the vanilla PistonStructureResolver with slime/honey, 12-block limit, push-only glazed terracotta), bells on redstone.
  - `src/game/blocks/redstone/redstone.js`: `blockSetSound(def, kind, what)` gives the vanilla BlockSetType sound for buttons, plates, doors, trapdoors and gates.
  - Records: `src/game/ui/credits.js` now embeds `music_disc.*` files, and `src/game/vanilla-assets/asset-import.js` keeps their sounds.json entries, so the assets build grew to about 138 MB (2601 layers, 86 music files). `src/game/core/page-snapshot.js` keeps only the head and the game source of the page in `SELF_HTML` (it used to hold the whole page), which roughly halved the JS heap.
  - Tests: `test/batch13.js` (14 checks). `test/harness.js` takes `HEAP=<MB>` to set V8's heap limit; with the bigger file use `HEAP=3072`, or batch8 can crash the container. netsec could not complete during batch 13 because both pages crash, with the batch 11 build too (environment).

- **Batch 14 (candles, candle cakes, bundles, shelves, chest boats).**
  - `src/shared/blocks/block-registry.js`: 17 `*candle` (meta candles-1 | lit 4 | waterlogged 32; `blockLightEmission` gives 3 per lit candle) and 17 `*candle_cake` (meta lit 1, `item: 'cake'`), 12 `*_shelf` (meta facing | powered 4 | waterlogged 32; BE `shelf` `{items[3]}`; `side_chain` is worked out from the neighbours in `vanillaState`). 962 block ids are used.
  - `game/blocks/candles.js, game/items/bundles.js, game/blocks/shelves.js, game/entities/chest-boats.js`: `Candles`, `Bundles` (contents in `stack.bundle` newest first, `stack.sel`; `UI.slotClick` / `onMouseMove` / `refresh` / `craftResult` wrappers; a wheel listener), `Shelves` (chains of up to 3 from the viewer's left; the items are drawn in `renderEntities`), chest boats (`makeChestBoat(boat)` sets `chest`, `items`, `dropItem`; saved in `serializeEntity` as `chest`; `MODELS.chest_boat` / `chest_raft` add the vanilla chest parts; `UI.open('inventory')` while riding opens the boat chest).
  - `game/blocks/redstone/ (note-blocks, daylight-detectors, target-blocks, weighted-pressure-plates, sculk-vibrations, comparator-inputs, repeater-locking-and-pistons, bells-wire-and-sound-sets), game/blocks/jukebox-and-music-discs.js, game/blocks/chiseled-bookshelves.js, game/blocks/storage/trapped-and-ender-chests.js` exports `projectileHit` and calls `window.ANALOG_HOOK` first in `analogAt` (shelves use it).
  - Test: `test/batch14.js` (6 checks). Run the suites one at a time with `HEAP=3072` and a few seconds between them, or Chrome may be killed.
  - netsec: twice a normal client got rate-limit strikes (26, once 90) while the test host was lagging badly; it did not happen again in later runs. Worth a look if it shows up in real play.

- **Batch 15 (odds and ends).**
  - `src/shared/blocks/block-registry.js`: `sponge` / `wet_sponge` (`def.sponge` 1/2), `powder_snow` (not solid, `def.powder`, item `powder_snow_bucket`), `nether_gold_ore`, `exposed_/weathered_/oxidized_lightning_rod` (`copperKind: 'rod'`, so src/game/blocks/copper.js weathers and scrapes them; the base rod got the same fields). `src/game/blocks/copper.js` keeps the rod's own id when powering it. 968 block ids are used.
  - `shared/worldgen/nether/nether-gold-ore.js, shared/worldgen/powder-snow.js, shared/worldgen/icebergs.js`: nether gold ore (wraps `netherDecorate`), powder snow patches (wraps `surfaceRule` for snowy slopes and groves), icebergs and `BlueIceFeature` (wraps `decorate2`). Each has its own random stream.
  - `game/items/ (spectral-arrows, trident, enchanted-golden-apple), game/render/glowing-outline.js, game/blocks/ (sponges, powder-snow), game/mobs/ (pig-riding, armor-stand), game/entities/furnace-minecart.js, game/world/nether/nether-gold-ore.js`: items and loot; trident enchantments (`ENCHANTS` exclusive sets can now be an array; `src/game/items/enchanting.js` `enGroups`); spectral arrows (`a.spectral`, wraps `Bows.ammo`, `releaseUse`, `Arrow.tick`, `Dispensers.behave`); the Glowing outline (wraps `renderMob`, records its `drawModel` calls, draws a faint silhouette with depth GREATER, then a grown white copy and the mob again on top; the entity shader takes `u_hurt < -0.5` as a flat-colour mode); `Sponge`; powder snow (wraps `Entity.collectBoxes` / `updateFluids` / `move`, `Player.travel` / `tick`, `Mob.tick`; `e.frozen` 0-140; `HUDX.frost`, called from `src/game/ui/hud.js`); `Trident` entity class (`NET_EXTRA_CLASSES` in `src/game/net/transport.js`, `SPAWN_COST.Trident`), the trident's hand model (`VItemModels.get` builds the special `trident` model from `entity/trident` tiles); drowned tridents (`DR.init`/`customAI`/`onDeath`); pig saddles and the carrot on a stick (`Mob.prototype.ai` wrapper, `MODELS.pig_saddle`); the furnace minecart (`CART_KINDS.furnace`, `c.fuel`, `c.push`); armor stands (`MOB_TYPES.armor_stand` with `brain`, `e.armor[4]`, `ArmorStands`; `FREE_MOBS` lets clients place them).
  - `src/game/core/game.js`: Impaling in the melee bonus.
  - Test: `test/batch15.js` (18 checks).

- **Fix (Escape in a screen opened the Game Menu).** The browser can deliver the Escape that closes a screen and also report the pointer lock as lost for that same press; the `pointerlockchange` handler then opened the pause menu. `UI.close` now stamps `UI._closedAt`, the Escape capture listener stamps `g._escMenuAt` when a screen is open, and a lock loss within a second of either no longer opens the menu. Third version (no click to resume): closing a screen takes the mouse back at once; after Escape the capture waits for the key to be released plus 120 ms (`_lockAfterEsc`); for 2.5 s after (`g._relockUntil`) a lost lock is taken back (up to 3 tries) instead of opening the Game Menu; an Escape keydown within 400 ms of a close is ignored. Test: `test/escape.js` (4 checks).

- **Reorganized source (no behaviour change).** The numbered files in `src/main` and `src/shared` became topic folders with plain names (`src/game/...`, `src/shared/...`) and `src/load-order.txt`. The moved files build to exactly the same code. The mixed batch files were split by feature (batch 10, 13, 14 and 15, the polish, finishing-touches and mushroom/waterlogging files), each feature with its own wrappers; the whole test set was rerun after. Old-name to new-path mapping: see the paths in this file.

## Still to do
1. Review the remaining gaps from the feature comparison.
2. Advancements that need further features, as they arrive.
