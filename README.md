# Minecraft HTML · Blockcraft

Explore a seeded world, build a redstone farm, or invite friends into your save. Blockcraft is an unofficial browser game inspired by Minecraft Java Edition 1.21.11. The playable download bundles the game, textures, and sounds into **one HTML file**. Once downloaded, singleplayer works offline.

**[Save the game file](https://raw.githubusercontent.com/Noshowersatall/Minecraft-HTML/main/blockcraft-1.21.11-fresh-start.html)** · [Controls](#controls) · [Multiplayer](#multiplayer) · [World saves](#world-saves) · [How it works](#how-it-works)

## Start playing

1. Right-click [blockcraft-1.21.11-fresh-start.html](https://raw.githubusercontent.com/Noshowersatall/Minecraft-HTML/main/blockcraft-1.21.11-fresh-start.html) and choose **Save Link As**. Keep the `.html` extension. Open the saved file in a desktop browser with WebGL 2 and IndexedDB support.
2. Choose **Singleplayer → Create New World**. Give your world a name and choose Survival, Hardcore, or Creative.
3. Open the **World** tab to enter a seed, choose normal or flat terrain, and adjust structures or the bonus chest. Leave the seed blank for a random world.
4. Select **Create New World**. Once the terrain loads, click inside the game to look around. Press **Esc** to release the mouse and open the game menu.

For a quick first build, try **Creative** with a **Superflat** world. Press **E** to find blocks, put them on your hotbar, and use the number keys to switch materials. For a longer adventure, start in **Survival** and gather wood before nightfall.

## What you can do

| Play style | Things to try |
| --- | --- |
| Explore | Follow a treasure map, search a shipwreck, find a lush cave, or visit a village. |
| Survive | Grow food, smelt ore, trade with villagers, enchant tools, and brew potions. |
| Build | Combine stairs, slabs, copper, stained glass, banners, and signs. Light the build and see how it looks at night. |
| Automate | Move items through hoppers, trigger pistons with observers, or feed ingredients into a crafter. |
| Travel | Ride a horse, cross an ocean by boat, build a minecart line, or glide with elytra. |
| Progress | Enter the Nether, explore a fortress, find a stronghold, and take on the Ender Dragon. |

## Controls

These are the default bindings. You can change them under **Options → Controls**.

| Action | Input |
| --- | --- |
| Move / look around | **W A S D** / mouse or arrow keys |
| Jump / sneak / sprint | **Space** / **Left Shift** / **Left Ctrl** |
| Break a block or attack | Left click |
| Place a block, use an item, or interact | Right click |
| Pick the targeted block | Middle click |
| Select a hotbar slot | **1–9** |
| Open inventory / drop item / swap hands | **E** / **Q** / **F** |
| Chat / enter a command / show players | **T** / **/** / **Tab** |
| View advancements / change perspective | **L** / **F5** |
| Toggle the HUD / debug overlay | **F1** / **F3** |
| Open the game menu | **Esc** |

## Multiplayer

One player hosts a world in their browser. The host keeps the save and must keep the world open while friends play. Everyone should use the same Blockcraft build.

### Join by server name

1. **Host** — Open a singleplayer world and select **Esc → Open to LAN**. Choose a server name, set the guest game mode and player limit, and select **Start LAN World**.
2. **Host** — Share the server name privately with friends. Set a unique password for a private game. Anyone who knows an unprotected server name can try to join.
3. **Guest** — Choose **Multiplayer** on the title screen. Enter your player name, the host's server name, and the password if one was set. Join the world.

Despite the **Open to LAN** label, joining by name uses an online matchmaking service. The host can choose a player limit from 2 to 16. Actual performance depends on the host's device, connection, and the amount of terrain being simulated.

### Join by invite code

The host selects **Use Invite Codes → Create Invite Code** and sends the code privately to the guest. The guest opens **Multiplayer → Join with a Code**, pastes the invite, and selects **Reply**. The host pastes the reply into the original window and selects **Connect**.

Both methods use WebRTC for gameplay. With a server name, a public PeerJS service passes the connection messages between browsers. With codes, the players exchange those messages themselves. The game supports direct connections and an optional TURN relay.

## World saves

Blockcraft stores worlds and settings in **IndexedDB**, a database inside your browser profile. The default autosave interval is 30 seconds. The game also saves when you leave a world. Copying the HTML file alone leaves those saves behind.

| Goal | Steps |
| --- | --- |
| Back up a world | In **Singleplayer**, select the world, choose **Edit → Make Backup**. Keep the downloaded `.mcworld.bin` file. |
| Restore or move a world | Open the game in the destination browser, choose **Singleplayer → Import**, and select the backup. The game creates a separate world. |
| Update the game | Back up important worlds first. Download the latest HTML file, open it in the same browser profile, and check your world list. |

**Before sharing a backup**, remember that it can include the world's multiplayer password and player-created content. Keep a separate backup before clearing browser data or changing devices.

### Import a Java Edition world

In **Singleplayer**, choose **Java .zip** for a zipped world or **Java folder** for the folder containing `level.dat`. The importer reads Java Edition 1.16 and newer Anvil worlds and creates a local copy. The original files stay untouched.

The importer reads fully generated chunks, supported container contents, and player data such as position and inventory. Unsupported blocks become air. Mobs, item frames, and biome data are skipped. Blockcraft generates unexplored terrain with its own generator, so you may see seams at the edges of imported areas. Backups use Blockcraft's own format and cannot be written back to Java Edition.

## How it works

### From a seed to the screen

1. **Generate terrain.** As you move, the game requests nearby sections of the world called chunks. A [Web Worker](src/shared/core/worker-entry.js) uses the seed, dimension, and chunk coordinates to generate blocks, biomes, and lighting in the background.
2. **Build the geometry.** The [mesher](src/game/engine/mesher.js) skips hidden faces and combines neighboring cube faces when their textures, tint, light, and shading match. A flat stone wall can take far fewer triangles to draw than a collection of separate cubes.
3. **Draw the scene.** The [WebGL 2 renderer](src/game/engine/renderer.js) draws the terrain from the player's viewpoint. The interface sits above the 3D scene on a separate canvas and HTML elements.
4. **Advance the world.** The [game loop](src/game/core/game.js) targets 20 simulation ticks per second. Rendering runs separately, so a higher frame rate can make movement look smoother while the world keeps the same clock.
5. **Save changes.** The [storage layer](src/game/core/saves.js) writes world information and changed chunks to IndexedDB. A backup packages the world's metadata and saved chunks into one downloadable file.

### What happens when you place a block?

The game checks the targeted face and the item in your hand. A successful placement changes the block in the world, updates nearby geometry, and can trigger neighboring blocks. Place a redstone power source next to a piston, for example, and the piston can extend. In multiplayer, the [host](src/game/net/host.js) manages the shared world and sends changes to connected [clients](src/game/net/client.js).

## Build from source

The ready-to-play HTML at the top of this page includes embedded assets. To work on the code, install Node.js, clone the repository, and run the build from its root.

```sh
git clone https://github.com/Noshowersatall/Minecraft-HTML.git
cd Minecraft-HTML
node build.js
```

Open `dist/minecraft.html` in a browser. The build uses Node's built-in modules and produces a standalone file with fallback graphics. To test code changes with the assets already embedded in the published HTML, use Python 3 to create a separate file.

```sh
python3 test/splice.py blockcraft-1.21.11-fresh-start.html dist/minecraft.html dist/playtest.html
```

[build.js](build.js) checks that each JavaScript file under `src/shared` and `src/game` appears exactly once in [load-order.txt](src/load-order.txt). It then combines the shared code, game code, and styles into the HTML. Add new modules to the load order after their dependencies.

| Directory | Contents |
| --- | --- |
| [src/shared](src/shared) | Block registry, lighting, terrain generation, and worker code |
| [src/game/core](src/game/core) | Startup, game loop, commands, and saves |
| [src/game/engine](src/game/engine) | World state, geometry, and rendering |
| [src/game/ui](src/game/ui) | Menus, inventory, controls, and HUD |
| [src/game/net](src/game/net) | Hosting, joining, matchmaking, and WebRTC |
| [test](test) | Playwright gameplay tests, build helpers, and screenshot tools |

## License and attribution

Blockcraft is an unofficial project inspired by Minecraft Java Edition 1.21.11. Feature coverage and world generation differ from Java Edition. This project is unaffiliated with Mojang or Microsoft.

The [MIT license](LICENSE) covers the project's own code. Third-party textures, sounds, and other Minecraft assets belong to their respective owners and are outside that license.
