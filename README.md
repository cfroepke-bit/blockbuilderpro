# Elf Realms

A voxel sandbox you play in the browser, themed on the movie *Elf*. You play as Buddy. Travel by portal between three realms, dig and build anywhere, talk to characters from the movie, and find hidden collectibles.

## How to play

Open `index.html` in Chrome, Edge or Firefox. You don't need a server or an install step, and the game works offline.

| Key | Action |
| --- | --- |
| W A S D | Walk |
| Mouse | Look around |
| Space | Jump / swim up / fly up |
| Shift | Sprint / fly down |
| F | Toggle flying |
| Left click | Mine a block (hold to keep mining) |
| Right click | Place a block · talk to a character · ring the Jingle Bell |
| Middle click | Pick the block you're aiming at |
| 1–9 / mouse wheel | Choose hotbar slot |
| E | Block menu |
| R | Talk, or use the bed, stove or mail cart next to you |
| X | Eat a snack |
| B | Backpack and lunchbox |
| M | Realm map (drag to move, wheel to zoom, double-click to drop a marker) |
| G (on ice) | Skating trick |
| J | Quest list |
| N | Sound on / off |
| V, + / − | Switch view, zoom |
| Tab | Free cursor / mouse look |
| Q / Z | Look up / down |
| T | Day / night |
| C | Christmas collection |
| F3 | Debug info |
| Esc | Pause menu: save, export, settings, quit |

## The realms

- **Christmas in New York:** every building has decorated windows, lights along the roof, a wreath over the doors, a tree with presents in the lobby and a little tree on every floor. Stairs connect the floors, and each floor is furnished as an apartment (with beds you can sleep in), an office or a holiday party. Lights hang across the streets, and the lampposts are candy-striped.
- **The North Pole** (where you start) has Santa's Workshop, with its toy assembly lines, the Etch A Sketch department, the jack-in-the-box testing station and Santa's office. Around it are the elf village, Papa Elf's cabin (with Buddy's too-long bed), the reindeer stables and Santa's sleigh, and a frozen pond with Leon the Snowman, Mr. Narwhal and the baby puffins.
- **The Journey** follows the seven levels of the Candy Cane Forest, then the Sea of Swirly Twirly Gumdrops (hop across the gumdrops), then the Lincoln Tunnel, which ends at a portal to New York.
- **New York City** has Central Park (bare winter trees, a frozen pond, the rangers and the crashed sleigh) and a Rockefeller Center-style ice rink with a golden statue and a giant tree. It also has Gimbels with Santaland and Buddy's paper snowflakes, the World's Best Cup of Coffee diner, the Empire State Building with Greenway Press and the mailroom, and the Hobbs family brownstone. The city streets go on forever, with generated buildings, water towers and yellow cabs.

Past each realm's hand-built centre, the world continues endlessly with generated landmarks.

## Portals

Stand in a swirling portal for a moment to travel. Every realm has pre-built portals. To make your own, build a rectangular frame with an opening at least 2 wide and 3 tall, then right-click the frame with the **Jingle Bell**. The frame block decides where the portal leads:

| Frame block | Destination |
| --- | --- |
| Peppermint | The North Pole |
| Candy Cane | The Journey |
| Taxi Yellow | New York City |

Breaking the frame closes the portal.

## Playing with friends

Up to 8 players can build together in one world.

- **Host:** open a world, press Esc and choose **Play with friends**. Share the room code only with people you know. You can lock the room or remove a player.
- **Join:** enter the code on the title screen.
- **Shared:** block changes, portals and the time of day. The host's game saves the world, and the session ends when the host leaves.
- **Separate:** coins, quests, backpacks and treasures. Progress in a friend's world is stored apart from your own worlds. Challenges are played solo.
- **Names and messages:** these come from ready-made lists, so nobody can type in them. Press Y, then 1–8, for a quick message. Everyone appears as a winter explorer.
- **Finding each other:** New York's taxis list friends who are in an outdoor realm.

Players connect through the small server in `server/`, which passes messages along and stores nothing. The address in `js/netconfig.js` is the online server. A free server can take about a minute to wake up.

To test with a server on your own computer, change that address to `ws://localhost:8787`, then run:

```
cd server
npm install
npm start
```

Then open the game in two browser windows. Change the address back before publishing. To use a different online server, put `server/` on a host that runs Node.js and supports WebSockets, then set its `wss://` address in `js/netconfig.js`. Everyone needs the same version of the game with the same address. The server doesn't share the game itself.

## Also included

- **119 block types**, each with a texture drawn by code. Christmas blocks include presents, string lights, ornaments, gumdrops, gingerbread and a star. New York blocks include asphalt, lit windows, neon, taxi yellow and rink ice.
- **Day and night:** a 20-minute cycle with snowfall, and the northern lights over the North Pole at night.
- **Journey activities:** step into a gold ring and press R. Race the candy sled run, win Pepper the Raccoon's candy heist to make Pepper your pet, or dodge cabs in the tunnel dash. The gumdrop sea has bouncing, sinking and moving gumdrops, with solid ones as checkpoints.
- **North Pole activities:** fly a reindeer through 14 rings, roll and dress a snowman that stays in your world, or catch 8 kinds of fish through the ice (two bite only at night). Hats and scarves can be bought with coins and reused.
- **Coins and cocoa:** the challenges on the Journey and all the North Pole activities pay coins, which are saved with your world. Spend them on three kinds of hot cocoa at Marlo's stand by the New York rink.
- **Night on the Journey:** the candy glows, fireflies come out to be caught, and three treasures appear only after dark.
- **Quests:** 25 goals with food and block rewards. Progress is saved with each world.
- **Ice skating:** any ice block is slippery. Hold Shift to go faster, and press the opposite way to brake. Press G for tricks: hold a direction to change the trick, or jump first for flips, rolls and twists. Mixing tricks builds a combo.
- **Taxis:** in New York, get into any yellow cab (R or right-click) and ride to a landmark, your map marker, or any spot on any outdoor realm's map. Taxis are only in New York, where a cab you build yourself works too. Use portals to get back from other realms.
- **Sound and music:** footsteps that change with the ground, city and wind sounds, skating sounds, and original generated music for each realm. Volume controls are in the Esc menu.
- **Everyday life:** energy, food, cooking, sleeping in beds, and a mailroom sorting game.
- **Interiors:** walk through doors in New York to enter the apartment and the mailroom.
- **Collectibles:** hidden treasures to find, such as the World's Best Cup of Coffee and spaghetti with maple syrup. Track them on the Collection screen (C).
- **Saving:** worlds save automatically to the browser. Each realm keeps its own building edits. You can export a world to a file and import it again. The Winter Wilds realm was removed. Anything built there stays stored in the save, and worlds last saved there open at the North Pole.

## Code layout

| File | Purpose |
| --- | --- |
| `js/noise.js` | Seeded random numbers and simplex noise |
| `js/textures.js`, `js/textures_xmas.js` | Procedural 16×16 textures and the atlas |
| `js/blocks.js` | Block registry and portal frame rules |
| `js/worldgen.js` | World size, shared by every realm |
| `js/realms/blueprint.js` | Hand-built structure system and shared builders (portals, candy canes, pines, cabs, sleigh, cottages) |
| `js/realms/realms.js` | Realm registry and the base class for realm terrain |
| `js/realms/northpole.js`, `journey.js`, `newyork.js` | Each realm's map, characters, signs and collectibles |
| `js/mesher.js` | Chunk meshing, ambient occlusion and lighting |
| `js/world.js` | Chunk storage, edits, streaming and ray casting |
| `js/player.js` | Movement, physics and collision |
| `js/npc.js` | Character models, wandering and dialog |
| `js/props.js` | Signs, collectibles and snowfall |
| `js/sky.js` | Day/night cycle, sun, moon, stars, clouds and the northern lights |
| `js/realms/interiors.js` | The apartment and mailroom interiors |
| `js/map.js` | Minimap and full map |
| `js/life.js` | Talking, food, energy, sleeping, cooking and mail sorting |
| `js/quests.js` | Quest list, progress and rewards |
| `js/adventure.js` | Journey activities, wobbly gumdrops, fireflies and Pepper as a pet |
| `js/winterfun.js` | Reindeer race, snowman building and ice fishing |
| `js/hand.js` | Your arm and held block in first person |
| `js/tricks.js` | Skating tricks, combos and the skater model |
| `js/taxi.js` | New York's taxis and safe landings |
| `js/sound.js` | Sound effects, ambience and generated music |
| `js/net.js`, `js/netconfig.js` | Playing with friends, and the server address |
| `server/` | The multiplayer server (Node.js) |
| `js/storage.js` | Save, load, export and import |
| `js/game.js` | Rendering, realms and portals, input, menus, HUD and the main loop |
