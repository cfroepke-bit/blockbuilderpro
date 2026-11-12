# Block Builder Pro

A voxel sandbox you play in the browser. Explore an endless, procedurally generated world, dig into it, and build on it.

## How to play

Open `index.html` in Chrome, Edge or Firefox. You don't need a server or an install step. Three.js is bundled in `lib/`, so the game also works offline.

| Key | Action |
| --- | --- |
| W A S D | Walk |
| Mouse | Look around |
| Space | Jump / swim up / fly up |
| Shift | Sprint / fly down |
| F | Toggle flying |
| Left click | Mine a block (hold to keep mining) |
| Right click | Place the selected block |
| Middle click | Pick the block you're aiming at |
| 1–9 / mouse wheel | Choose hotbar slot |
| E | Block menu (all blocks) |
| F3 | Debug info |
| Esc | Pause menu: save, export, settings, quit |

## Features

- **Terrain:** an endless world of hills, mountains, beaches, oceans, deserts and snowy biomes. A seed generates the same world every time.
- **Caves:** winding tunnels and large caverns with coal, iron, gold and crystal ore.
- **Trees:** oak, birch and spruce, plus cacti and pumpkins.
- **Water:** animated, see-through water. You can swim in it, and it fills holes you dig next to it.
- **Day and night:** a 20-minute cycle with a sun, moon, stars, drifting clouds and changing sky colours. Lamps light up the area around them.
- **Blocks:** 52 block types. Each texture is drawn by code, so all the art is original. The set includes glass, tinted glass, ice, wool colours, bricks, planks, ores and metal blocks.
- **Saving:** worlds save automatically to your browser's local storage. The game saves every minute, when you pause and when you quit. You can also export a world to a `.json` file and import it again on any computer.

## Code layout

| File | Purpose |
| --- | --- |
| `js/noise.js` | Seeded random numbers and simplex noise |
| `js/textures.js` | Procedural 16×16 textures and the texture atlas |
| `js/blocks.js` | Block registry (to add a block, add a `defBlock` line and a texture) |
| `js/worldgen.js` | Terrain, biomes, caves, ores and trees |
| `js/mesher.js` | Chunk meshing, ambient occlusion, sky light and lamp light |
| `js/world.js` | Chunk storage, block edits, chunk streaming and ray casting |
| `js/player.js` | Movement, physics and collision |
| `js/sky.js` | Day/night cycle, sun, moon, stars and clouds |
| `js/storage.js` | Save, load, export and import |
| `js/game.js` | Rendering, input, menus, HUD and the main loop |
