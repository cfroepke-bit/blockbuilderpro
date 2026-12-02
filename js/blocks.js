'use strict';
// Block registry. Each block has a numeric id (stored in chunk data) and a definition.
// render: 'none' (air), 'opaque', 'cutout' (alpha holes, e.g. glass/leaves), 'translucent' (water/ice/tinted glass)

const BLOCKS = [];
const B = {}; // key -> id

const TEX_INDEX = {};
TEXTURES.forEach(([name], i) => { TEX_INDEX[name] = i; });

function defBlock(id, key, name, opts = {}) {
  const d = Object.assign({
    id, key, name,
    render: 'opaque', solid: true, light: 0, liquid: false,
    selfFaces: false, breakable: true, inInventory: true, blocksSky: true,
  }, opts);
  let tex = opts.tex || key;
  if (typeof tex === 'string') tex = { top: tex, side: tex, bottom: tex };
  const side = tex.side, top = tex.top || side, bottom = tex.bottom || top;
  for (const n of [side, top, bottom]) if (!(n in TEX_INDEX)) throw new Error('Missing texture ' + n + ' for ' + key);
  // Face order matches mesher FACES: +x, -x, +y, -y, +z, -z
  d.tiles = [TEX_INDEX[side], TEX_INDEX[side], TEX_INDEX[top], TEX_INDEX[bottom], TEX_INDEX[side], TEX_INDEX[side]];
  d.opaque = d.render === 'opaque';
  BLOCKS[id] = d;
  B[key] = id;
}

BLOCKS[0] = { id: 0, key: 'air', name: 'Air', render: 'none', solid: false, opaque: false, light: 0, liquid: false, blocksSky: false, inInventory: false, tiles: [0, 0, 0, 0, 0, 0] };
B.air = 0;

defBlock(1, 'grass', 'Grass', { tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' } });
defBlock(2, 'dirt', 'Dirt');
defBlock(3, 'stone', 'Stone');
defBlock(4, 'cobblestone', 'Cobblestone');
defBlock(5, 'bedrock', 'Bedrock', { breakable: false, inInventory: false });
defBlock(6, 'sand', 'Sand');
defBlock(7, 'gravel', 'Gravel');
defBlock(8, 'water', 'Water', { render: 'translucent', solid: false, liquid: true });
defBlock(9, 'oak_log', 'Oak Log', { tex: { top: 'log_oak_top', side: 'log_oak' } });
defBlock(10, 'oak_leaves', 'Oak Leaves', { tex: 'leaves_oak', render: 'cutout', selfFaces: true });
defBlock(11, 'oak_planks', 'Oak Planks', { tex: 'planks_oak' });
defBlock(12, 'glass', 'Glass', { render: 'cutout', blocksSky: false });
defBlock(13, 'bricks', 'Bricks');
defBlock(14, 'coal_ore', 'Coal Ore', { tex: 'ore_coal' });
defBlock(15, 'iron_ore', 'Iron Ore', { tex: 'ore_iron' });
defBlock(16, 'gold_ore', 'Gold Ore', { tex: 'ore_gold' });
defBlock(17, 'crystal_ore', 'Crystal Ore', { tex: 'ore_crystal' });
defBlock(18, 'snow', 'Snow');
defBlock(19, 'snowy_grass', 'Snowy Grass', { tex: { top: 'snow', side: 'snowy_grass_side', bottom: 'dirt' } });
defBlock(20, 'ice', 'Ice', { render: 'translucent', blocksSky: false });
defBlock(21, 'clay', 'Clay');
defBlock(22, 'sandstone', 'Sandstone', { tex: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' } });
defBlock(23, 'birch_log', 'Birch Log', { tex: { top: 'log_birch_top', side: 'log_birch' } });
defBlock(24, 'birch_leaves', 'Birch Leaves', { tex: 'leaves_birch', render: 'cutout', selfFaces: true });
defBlock(25, 'birch_planks', 'Birch Planks', { tex: 'planks_birch' });
defBlock(26, 'spruce_log', 'Spruce Log', { tex: { top: 'log_spruce_top', side: 'log_spruce' } });
defBlock(27, 'spruce_leaves', 'Spruce Leaves', { tex: 'leaves_spruce', render: 'cutout', selfFaces: true });
defBlock(28, 'spruce_planks', 'Spruce Planks', { tex: 'planks_spruce' });
defBlock(29, 'cactus', 'Cactus', { tex: { top: 'cactus_top', side: 'cactus_side' } });
defBlock(30, 'lamp', 'Lamp', { light: 13 });
defBlock(31, 'obsidian', 'Obsidian');
defBlock(32, 'mossy_cobblestone', 'Mossy Cobblestone');
defBlock(33, 'stone_bricks', 'Stone Bricks');
defBlock(34, 'bookshelf', 'Bookshelf', { tex: { top: 'planks_oak', side: 'bookshelf' } });
defBlock(35, 'pumpkin', 'Pumpkin', { tex: { top: 'pumpkin_top', side: 'pumpkin_side' } });
defBlock(36, 'terracotta', 'Terracotta');
defBlock(37, 'wool_white', 'White Wool');
defBlock(38, 'wool_red', 'Red Wool');
defBlock(39, 'wool_orange', 'Orange Wool');
defBlock(40, 'wool_yellow', 'Yellow Wool');
defBlock(41, 'wool_lime', 'Lime Wool');
defBlock(42, 'wool_blue', 'Blue Wool');
defBlock(43, 'wool_purple', 'Purple Wool');
defBlock(44, 'wool_black', 'Black Wool');
defBlock(45, 'glass_red', 'Red Glass', { render: 'translucent', blocksSky: false });
defBlock(46, 'glass_blue', 'Blue Glass', { render: 'translucent', blocksSky: false });
defBlock(47, 'glass_green', 'Green Glass', { render: 'translucent', blocksSky: false });
defBlock(48, 'gold_block', 'Gold Block', { tex: 'block_gold' });
defBlock(49, 'iron_block', 'Iron Block', { tex: 'block_iron' });
defBlock(50, 'crystal_block', 'Crystal Block', { tex: 'block_crystal' });
defBlock(51, 'hay_bale', 'Hay Bale', { tex: { top: 'hay_top', side: 'hay_side' } });
defBlock(52, 'marble', 'Marble');

// ---- Christmas / North Pole ----
const XC = { cat: 'xmas' };
defBlock(53, 'packed_snow', 'Packed Snow', XC);
defBlock(54, 'blue_ice', 'Blue Ice', XC);
defBlock(55, 'candy_cane_block', 'Candy Cane Block', { cat: 'xmas', tex: { side: 'candy_cane', top: 'candy_cane_top' } });
defBlock(56, 'green_cane', 'Green Candy Cane', { cat: 'xmas', tex: { side: 'green_cane', top: 'candy_cane_top' } });
defBlock(57, 'peppermint', 'Peppermint Block', XC);
defBlock(58, 'gingerbread', 'Gingerbread', XC);
defBlock(59, 'gingerbread_bricks', 'Gingerbread Bricks', XC);
defBlock(60, 'icing', 'Icing', XC);
defBlock(61, 'gumdrop_red', 'Red Gumdrop', XC);
defBlock(62, 'gumdrop_green', 'Green Gumdrop', XC);
defBlock(63, 'gumdrop_yellow', 'Yellow Gumdrop', XC);
defBlock(64, 'gumdrop_purple', 'Purple Gumdrop', XC);
defBlock(65, 'gumdrop_orange', 'Orange Gumdrop', XC);
defBlock(66, 'gift_red', 'Red Present', { cat: 'xmas', tex: { side: 'gift_red', top: 'gift_red_top' } });
defBlock(67, 'gift_green', 'Green Present', { cat: 'xmas', tex: { side: 'gift_green', top: 'gift_green_top' } });
defBlock(68, 'gift_blue', 'Blue Present', { cat: 'xmas', tex: { side: 'gift_blue', top: 'gift_blue_top' } });
defBlock(69, 'xmas_lights', 'Christmas Lights', { cat: 'xmas', render: 'cutout', light: 9, glow: true, solid: false, blocksSky: false });
defBlock(70, 'festive_leaves', 'Festive Pine Leaves', { cat: 'xmas', render: 'cutout', selfFaces: true });
defBlock(71, 'wreath', 'Wreath', { cat: 'xmas', render: 'cutout', solid: false, blocksSky: false });
defBlock(72, 'ornament_red', 'Red Ornament', XC);
defBlock(73, 'ornament_gold', 'Gold Ornament', XC);
defBlock(74, 'star', 'Christmas Star', { cat: 'xmas', light: 13 });
defBlock(75, 'workbench', 'Toy Workbench', { cat: 'xmas', tex: { side: 'planks_oak', top: 'workbench_top' } });
defBlock(76, 'conveyor', 'Conveyor Belt', { cat: 'xmas', tex: { side: 'conveyor_side', top: 'conveyor_top', bottom: 'conveyor_side' } });
defBlock(77, 'elf_wallpaper', 'Elf Wallpaper', XC);
defBlock(78, 'workshop_floor', 'Workshop Floor', XC);
defBlock(79, 'fireplace', 'Fireplace', { cat: 'xmas', light: 12, tex: { side: 'fireplace', top: 'bricks' } });
defBlock(80, 'frosted_glass', 'Frosted Glass', { cat: 'xmas', render: 'translucent', blocksSky: false });
defBlock(81, 'snow_bricks', 'Snow Bricks', XC);
defBlock(82, 'paper_snowflake', 'Paper Snowflake', { cat: 'xmas', render: 'cutout', solid: false, blocksSky: false });
defBlock(83, 'cookie', 'Giant Cookie', XC);
defBlock(84, 'chocolate', 'Chocolate', XC);
defBlock(85, 'marshmallow', 'Marshmallow', XC);
defBlock(86, 'swirl_candy', 'Swirl Candy', XC);
defBlock(87, 'sugar_snow', 'Powdered Sugar', XC);

// ---- New York City ----
const NY = { cat: 'nyc' };
defBlock(88, 'asphalt', 'Asphalt', NY);
defBlock(89, 'road_line', 'Road Marking', NY);
defBlock(90, 'sidewalk', 'Sidewalk', NY);
defBlock(91, 'concrete', 'Concrete', NY);
defBlock(92, 'brownstone', 'Brownstone', NY);
defBlock(93, 'window_lit', 'Lit Window', { cat: 'nyc', glow: true });
defBlock(94, 'window_dark', 'Office Window', NY);
defBlock(95, 'limestone', 'Limestone', NY);
defBlock(96, 'steel', 'Steel', NY);
defBlock(97, 'taxi_yellow', 'Taxi Yellow', NY);
defBlock(98, 'taxi_checker', 'Taxi Checker', NY);
defBlock(99, 'tire', 'Tire', NY);
defBlock(100, 'headlight', 'Headlight', { cat: 'nyc', glow: true });
defBlock(101, 'awning', 'Striped Awning', NY);
defBlock(102, 'neon_red', 'Red Neon', { cat: 'nyc', glow: true });
defBlock(103, 'neon_blue', 'Blue Neon', { cat: 'nyc', glow: true });
defBlock(104, 'rink_ice', 'Rink Ice', NY);
defBlock(105, 'subway_tile', 'Tunnel Tile', NY);
defBlock(106, 'tunnel_light', 'Tunnel Light', { cat: 'nyc', light: 11 });
defBlock(107, 'iron_post', 'Black Iron', NY);
defBlock(108, 'dark_brick', 'Dark Brick', NY);
defBlock(109, 'red_carpet', 'Red Carpet', NY);
defBlock(110, 'cardboard', 'Cardboard Box', NY);
defBlock(111, 'sky_glass', 'Skyscraper Glass', NY);

// ---- Items and portals ----
defBlock(112, 'jingle_bell', 'Jingle Bell', { cat: 'special', item: true, render: 'none', solid: false, blocksSky: false });
const PORTAL_OPTS = { cat: 'special', render: 'translucent', solid: false, glow: true, blocksSky: false, inInventory: false };
defBlock(113, 'portal_northpole', 'North Pole Portal', Object.assign({ portal: 'northpole' }, PORTAL_OPTS));
defBlock(114, 'portal_journey', 'Journey Portal', Object.assign({ portal: 'journey' }, PORTAL_OPTS));
defBlock(115, 'portal_newyork', 'New York Portal', Object.assign({ portal: 'newyork' }, PORTAL_OPTS));
// 116 was the Winter Wilds portal (removed). Don't reuse the number: old saves may still contain it.

defBlock(117, 'road_line_x', 'Road Marking (E-W)', NY);
defBlock(118, 'street_lamp', 'Street Lamp', { cat: 'nyc', tex: 'lamp', glow: true });
defBlock(119, 'bed', 'Cozy Bed (right-click to sleep)', { cat: 'xmas', tex: { top: 'bed_top', side: 'bed_side', bottom: 'planks_oak' } });

// ---- Inside the Hobbs apartment and the mailroom ----
defBlock(120, 'door', 'Door (walk-through)', { cat: 'nyc', solid: false, tex: { side: 'door', top: 'planks_oak' } });
defBlock(121, 'door_top', 'Door Top (walk-through)', { cat: 'nyc', solid: false, tex: { side: 'door_top', top: 'planks_oak' } });
defBlock(122, 'stove', 'Stove (right-click to cook spaghetti)', { cat: 'nyc', tex: { top: 'stove_top', side: 'stove_side', bottom: 'stove_side' } });
defBlock(123, 'mail_cart', 'Mail Cart (right-click for a letter)', { cat: 'nyc', tex: { top: 'mail_cart_top', side: 'mail_cart_side', bottom: 'mail_cart_side' } });
defBlock(124, 'cubby_red', 'Red Mail Cubbies', { cat: 'nyc', tex: { side: 'cubby_red', top: 'planks_oak' } });
defBlock(125, 'cubby_green', 'Green Mail Cubbies', { cat: 'nyc', tex: { side: 'cubby_green', top: 'planks_oak' } });
defBlock(126, 'cubby_blue', 'Blue Mail Cubbies', { cat: 'nyc', tex: { side: 'cubby_blue', top: 'planks_oak' } });
defBlock(127, 'cubby_yellow', 'Yellow Mail Cubbies', { cat: 'nyc', tex: { side: 'cubby_yellow', top: 'planks_oak' } });
defBlock(128, 'parquet', 'Parquet Floor', NY);
defBlock(129, 'wallpaper', 'Apartment Wallpaper', NY);
defBlock(130, 'kitchen_tile', 'Kitchen Tile', NY);

// ---- Christmas in New York ----
defBlock(131, 'window_wreath', 'Window with a Wreath', { cat: 'nyc', glow: true });
defBlock(132, 'window_tree', 'Window with a Tree', { cat: 'nyc', glow: true });
defBlock(133, 'window_candles', 'Window with Candles', { cat: 'nyc', glow: true });
// Glows without lighting up the blocks around it, so thousands of them don't slow the city down
defBlock(134, 'string_lights', 'Glowing String Lights', { cat: 'xmas', tex: 'xmas_lights', render: 'cutout', glow: true, solid: false, blocksSky: false });
defBlock(135, 'tree_topper', 'Glowing Tree Topper', { cat: 'xmas', tex: 'star', glow: true });

// Which frame block opens a portal to which realm
const SLIPPERY = { [B.ice]: true, [B.blue_ice]: true, [B.rink_ice]: true }; // blocks you skate on
const FRAME_REALM = { [B.peppermint]: 'northpole', [B.candy_cane_block]: 'journey', [B.taxi_yellow]: 'newyork' };
const REALM_PORTAL = { northpole: B.portal_northpole, journey: B.portal_journey, newyork: B.portal_newyork };
const REALM_FRAME = { northpole: B.peppermint, journey: B.candy_cane_block, newyork: B.taxi_yellow };

// Inventory categories for the original blocks
const NATURE_KEYS = ['grass', 'dirt', 'stone', 'sand', 'gravel', 'water', 'oak_log', 'oak_leaves', 'coal_ore', 'iron_ore', 'gold_ore',
  'crystal_ore', 'snow', 'snowy_grass', 'ice', 'clay', 'birch_log', 'birch_leaves', 'spruce_log', 'spruce_leaves', 'cactus', 'pumpkin', 'obsidian'];
for (const d of BLOCKS) if (d && !d.cat) d.cat = NATURE_KEYS.includes(d.key) ? 'nature' : 'build';

// Fast lookup tables indexed by block id
const OPAQUE = new Uint8Array(256);
const SOLID = new Uint8Array(256);
const AO_OCC = new Uint8Array(256);
const LIQUID = new Uint8Array(256);
const SKY_BLOCK = new Uint8Array(256);
const LIGHT = new Uint8Array(256);
const GLOW = new Uint8Array(256);   // drawn full-bright (emissive look) whether or not it casts light
const PORTAL = new Uint8Array(256);
const NIGHT_GLOW = new Uint8Array(256); // candy that glows after dark on the Journey
for (const k of ['candy_cane_block', 'green_cane', 'swirl_candy', 'gumdrop_red', 'gumdrop_green', 'gumdrop_yellow', 'gumdrop_purple', 'gumdrop_orange']) NIGHT_GLOW[B[k]] = 1;
for (const d of BLOCKS) {
  if (!d) continue;
  GLOW[d.id] = (d.glow || d.light) ? 1 : 0;
  PORTAL[d.id] = d.portal ? 1 : 0;
}
for (const d of BLOCKS) {
  if (!d) continue;
  OPAQUE[d.id] = d.opaque ? 1 : 0;
  SOLID[d.id] = d.solid ? 1 : 0;
  AO_OCC[d.id] = (d.opaque || d.selfFaces) ? 1 : 0; // opaque blocks and leaves cast ambient occlusion
  LIQUID[d.id] = d.liquid ? 1 : 0;
  SKY_BLOCK[d.id] = d.id !== 0 && d.blocksSky ? 1 : 0;
  LIGHT[d.id] = d.light || 0;
}

const INVENTORY_BLOCKS = BLOCKS.filter(d => d && d.inInventory).map(d => d.id);
