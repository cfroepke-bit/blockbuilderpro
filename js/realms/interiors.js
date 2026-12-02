'use strict';
// Indoor realms you reach by walking through a door in New York:
//   the Hobbs family apartment (Michael's home) and the Greenway Press mailroom.
// Each door is listed in the realm's `doors`: step into it and you travel to `to`, arriving at `arrive`.

// ---------- The Hobbs family apartment ----------
// It sits on a high floor of a pre-war building, so the windows look out over the same city streets.

const HOBBS_FY = NY_G + 20; // apartment floor level
const HOBBS_DOOR_NYC = { x: -16, y: NY_G + 1, z: 11 };

class HobbsGen extends NewYorkGen {
  lot(lx, lz) {
    const P = super.lot(lx, lz);
    // Only the Hobbs building is hand-built here; the landmark lots get ordinary buildings
    if (P.hand && !(lx === -1 && lz === 0) && !(lx >= -4 && lx <= -2 && lz >= -4 && lz <= -2)) P.hand = false;
    return P;
  }
}

function buildHobbsApartment(bp, seed) {
  const FY = HOBBS_FY, Y1 = FY + 1, TOP = FY + 6, CEIL = FY + 7;
  // The building itself
  nyTower(bp, -29, 11, -3, 38, NY_G, NY_G + 45, B.limestone, { lit: 0.5, seed: 11 });
  // Tall ceilings: clear the apartment floor and put the ceiling at CEIL
  bp.fill(-28, FY, 12, -4, FY, 37, B.parquet);
  bp.fill(-28, Y1, 12, -4, TOP, 37, 0);
  bp.fill(-28, CEIL, 12, -4, CEIL, 37, B.limestone);
  // Big windows all the way round, looking over the city
  for (let y = Y1; y <= CEIL; y++) for (let x = -29; x <= -3; x++) for (const z of [11, 38]) bp.set(x, y, z, B.limestone);
  for (let y = Y1; y <= CEIL; y++) for (let z = 11; z <= 38; z++) for (const x of [-29, -3]) bp.set(x, y, z, B.limestone);
  const win = (x, z, along) => { if (along % 3 !== 0) for (let y = FY + 2; y <= FY + 4; y++) bp.set(x, y, z, B.glass); };
  for (let x = -28; x <= -4; x++) { win(x, 11, x + 29); win(x, 38, x + 29); }
  for (let z = 12; z <= 37; z++) { win(-29, z, z - 11); win(-3, z, z - 11); }
  const wall = (x0, z0, x1, z1) => bp.fill(x0, Y1, z0, x1, TOP, z1, B.wallpaper);
  const gap = (x0, z0, x1, z1, h = 3) => bp.fill(x0, Y1, z0, x1, Y1 + h - 1, z1, 0);

  // Front door (back out to the street)
  bp.fill(-17, Y1, 11, -15, Y1 + 2, 11, B.oak_planks);
  bp.set(-16, Y1, 11, B.door); bp.set(-16, Y1 + 1, 11, B.door_top);
  bp.set(-16, Y1 + 3, 12, B.wreath);

  // Room walls
  wall(-20, 12, -20, 17); gap(-20, 14, -20, 15);            // study | foyer
  wall(-12, 12, -12, 27); gap(-12, 14, -12, 15); gap(-12, 22, -12, 25); // foyer & living | kitchen & dining
  wall(-28, 18, -13, 18); gap(-18, 18, -14, 18);            // study & foyer | living room
  wall(-28, 28, -4, 28); gap(-20, 28, -18, 28); gap(-9, 28, -7, 28); // living & dining | hallway
  wall(-28, 31, -4, 31); gap(-25, 31, -24, 31); gap(-16, 31, -15, 31); gap(-7, 31, -6, 31); // hallway | bedrooms
  wall(-20, 32, -20, 37); wall(-11, 32, -11, 37);

  // Ceiling lights
  for (let x = -26; x <= -6; x += 4) for (let z = 14; z <= 36; z += 4) bp.set(x, CEIL, z, B.lamp);

  // --- Foyer ---
  bp.fill(-18, FY, 12, -14, FY, 17, B.red_carpet);
  for (let y = Y1; y <= Y1 + 1; y++) bp.set(-19, y, 12, B.iron_post);
  bp.set(-19, Y1 + 2, 12, B.wool_black);                     // coats on the coat rack
  bp.set(-13, Y1, 12, B.oak_planks); bp.set(-13, Y1 + 1, 12, B.lamp);

  // --- Walter's study ---
  bp.fill(-28, Y1, 12, -28, Y1 + 3, 17, B.bookshelf);
  bp.fill(-24, Y1, 13, -22, Y1, 14, B.spruce_planks);        // big desk
  bp.set(-23, Y1 + 1, 13, B.lamp);
  bp.set(-23, Y1, 16, B.wool_black);                         // desk chair
  bp.fill(-27, Y1, 17, -21, Y1, 17, B.bookshelf);

  // --- Living room ---
  bp.fill(-27, FY, 20, -19, FY, 26, B.red_carpet);
  // Fireplace with a chimney breast and stockings
  bp.fill(-28, Y1, 21, -28, TOP, 25, B.bricks);
  bp.fill(-28, Y1, 22, -28, Y1 + 1, 24, B.fireplace);
  for (const z of [21, 23, 25]) bp.set(-27, Y1 + 3, z, z === 23 ? B.wool_white : B.wool_red);
  bp.set(-27, Y1 + 4, 23, B.wreath);
  // Sofa facing the fire, coffee table, armchairs
  bp.fill(-20, Y1, 21, -20, Y1, 25, B.wool_red); bp.fill(-19, Y1, 21, -19, Y1 + 1, 25, B.wool_red);
  bp.fill(-24, Y1, 22, -23, Y1, 24, B.spruce_planks);
  bp.set(-24, Y1, 20, B.wool_red); bp.set(-24, Y1 + 1, 19, B.wool_red);
  bp.set(-24, Y1, 26, B.wool_red); bp.set(-24, Y1 + 1, 27, B.wool_red);
  // The Christmas tree in the corner, presents underneath
  Build.pine(bp, -15, Y1, 25, 4, seed, true);
  for (const [x, z, id] of [[-17, 26, B.gift_red], [-13, 26, B.gift_green], [-15, 23, B.gift_blue], [-17, 23, B.gift_green]]) bp.set(x, Y1, z, id);
  bp.fill(-27, Y1, 27, -26, Y1 + 2, 27, B.bookshelf);
  bp.set(-14, Y1, 19, B.oak_planks); bp.set(-14, Y1 + 1, 19, B.lamp);

  // --- Kitchen ---
  bp.fill(-11, FY, 12, -4, FY, 20, B.kitchen_tile);
  bp.fill(-4, Y1, 12, -4, Y1 + 1, 12, B.steel);              // fridge
  bp.fill(-4, Y1, 13, -4, Y1, 19, B.marble);                 // counter
  bp.set(-4, Y1, 15, B.stove);                               // the stove: cook spaghetti here
  bp.set(-4, Y1, 18, B.iron_block);                          // sink
  bp.fill(-4, Y1 + 2, 13, -4, Y1 + 3, 19, B.oak_planks);     // cupboards
  bp.fill(-11, Y1, 12, -5, Y1, 12, B.marble);
  bp.fill(-11, Y1 + 2, 12, -5, Y1 + 3, 12, B.oak_planks);
  bp.fill(-8, Y1, 16, -7, Y1, 18, B.marble);                 // island

  // --- Dining room: the spaghetti table ---
  bp.fill(-9, Y1, 23, -6, Y1, 25, B.oak_planks);
  for (const [x, z] of [[-10, 23], [-10, 25], [-5, 23], [-5, 25], [-8, 22], [-7, 26]]) bp.set(x, Y1, z, B.spruce_planks);
  bp.set(-8, Y1 + 3, 24, B.lamp);

  // --- Hallway ---
  bp.fill(-27, FY, 29, -5, FY, 30, B.red_carpet);
  for (let x = -26; x <= -6; x += 5) bp.set(x, Y1 + 4, 29, B.xmas_lights);

  // --- Michael's room ---
  bp.fill(-27, Y1, 36, -26, Y1, 37, B.bed);
  bp.fill(-22, Y1, 33, -21, Y1, 33, B.oak_planks); bp.set(-21, Y1 + 1, 33, B.lamp);
  bp.fill(-28, Y1 + 2, 33, -28, Y1 + 3, 34, B.wool_blue);    // posters
  bp.set(-23, Y1, 37, B.gift_blue); bp.set(-22, Y1, 37, B.cardboard);
  bp.set(-27, Y1, 32, B.snow);                               // snowball stash by the window

  // --- Walter and Emily's room ---
  bp.fill(-17, Y1, 36, -15, Y1, 37, B.bed);
  bp.fill(-19, Y1, 33, -19, Y1 + 1, 34, B.oak_planks);
  bp.fill(-12, Y1, 36, -12, Y1, 37, B.oak_planks); bp.set(-12, Y1 + 1, 37, B.lamp);

  // --- The guest room, where Buddy stays ---
  bp.fill(-6, Y1, 35, -6, Y1, 37, B.bed);                    // long enough this time
  for (const [x, z] of [[-9, 33], [-7, 34], [-5, 33], [-9, 36], [-8, 35], [-4, 36]]) bp.set(x, TOP, z, B.paper_snowflake);
  for (let x = -10; x <= -4; x++) bp.set(x, TOP, 32, B.xmas_lights);
  bp.set(-10, Y1, 37, B.gift_red); bp.set(-10, Y1, 36, B.oak_planks); bp.set(-10, Y1 + 1, 36, B.lamp);

  // --- Decorated for Christmas all through the apartment ---
  // Lights above every window, wherever the wall inside is free
  for (let x = -28; x <= -4; x++) for (const z of [12, 37]) if (bp.get(x, FY + 5, z) === 0) bp.set(x, FY + 5, z, B.string_lights);
  for (let z = 12; z <= 37; z++) for (const x of [-28, -4]) if (bp.get(x, FY + 5, z) === 0) bp.set(x, FY + 5, z, B.string_lights);
  // Little trees in the bedrooms, the study and the kitchen
  Build.miniTree(bp, -26, Y1, 34, false, seed); // in the corner, clear of Michael
  Build.miniTree(bp, -8, Y1, 35, false, seed);
  Build.miniTree(bp, -26, Y1, 14, false, seed);
  Build.miniTree(bp, -6, Y1, 20, false, seed);
  // Wreaths on the bedroom walls and in the dining room, and lights over the doorways
  for (const [x, y, z] of [[-24, Y1 + 2, 32], [-15, Y1 + 2, 32], [-7, Y1 + 3, 32], [-11, Y1 + 2, 23], [-13, Y1 + 2, 16]]) bp.set(x, y, z, B.wreath);
  for (const [x0, x1, z] of [[-20, -18, 27], [-9, -7, 27], [-18, -14, 19]]) bp.fill(x0, Y1 + 3, z, x1, Y1 + 3, z, B.string_lights);
}

// ---------- The Greenway Press mailroom ----------
// Down in the basement: no windows, just cubbies, carts and conveyor belts.

const MAIL_FY = 40;

class IndoorGen extends RealmGen {
  constructor(seed, salt, top) { super(seed, salt); this.top = top; }
  terrain(chunk) {
    const d = chunk.data;
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++)
      for (let y = 0; y <= this.top; y++) d[(y * CH + lz) * CH + lx] = y === 0 ? B.bedrock : B.concrete;
  }
}

function buildMailroom(bp) {
  const FY = MAIL_FY, Y1 = FY + 1, CEIL = FY + 6;
  bp.room(0, FY, 0, 32, CEIL, 22, B.dark_brick, B.concrete, B.concrete);
  bp.fill(1, FY, 1, 31, FY, 21, B.sidewalk);
  // Lights and pipes on the ceiling
  for (let x = 2; x <= 30; x += 4) for (let z = 3; z <= 19; z += 4) bp.set(x, CEIL, z, B.lamp);
  for (let x = 4; x <= 28; x += 8) bp.set(x, CEIL - 2, 3, B.lamp); // extra light over the cubbies
  for (let x = 1; x <= 31; x++) { bp.set(x, CEIL - 1, 6, B.iron_post); bp.set(x, CEIL - 1, 16, B.iron_post); }
  // The wall of mail cubbies, one color per section
  const cub = [[2, B.cubby_red], [9, B.cubby_green], [16, B.cubby_blue], [23, B.cubby_yellow]];
  for (const [x0, id] of cub) bp.fill(x0, Y1, 1, x0 + 5, Y1 + 3, 1, id);
  // Mail carts full of letters
  for (const [x, z] of [[5, 8], [11, 9], [17, 8], [23, 9], [28, 8], [8, 12]]) bp.set(x, Y1, z, B.mail_cart);
  // Conveyor belt carrying parcels
  bp.fill(3, Y1, 14, 29, Y1, 14, B.conveyor);
  for (const x of [6, 11, 15, 22, 26]) bp.set(x, Y1 + 1, 14, B.cardboard);
  // Sorting tables
  for (const x of [4, 12, 20]) { bp.fill(x, Y1, 18, x + 3, Y1, 19, B.oak_planks); bp.set(x + 1, Y1 + 1, 18, B.cardboard); }
  // Stacks of boxes and the supervisor's desk
  for (const [x, z, n] of [[30, 2, 3], [30, 3, 2], [29, 2, 2], [31, 10, 3], [31, 11, 1], [1, 20, 3], [2, 21, 2], [1, 21, 2]])
    bp.fill(x, Y1, z, x, Y1 + n - 1, z, B.cardboard);
  bp.fill(27, Y1, 19, 30, Y1, 19, B.spruce_planks); bp.set(28, Y1 + 1, 19, B.lamp);
  // Way out, back up to the Empire State Building lobby
  bp.set(16, Y1, 22, B.door); bp.set(16, Y1 + 1, 22, B.door_top);

  // Decorations, even down here: lights along the walls, a little tree and a wreath over the door
  for (let x = 1; x <= 31; x++) { bp.set(x, CEIL - 1, 1, B.string_lights); bp.set(x, CEIL - 1, 21, B.string_lights); }
  Build.miniTree(bp, 2, Y1, 9, false, 0);
  bp.set(16, Y1 + 3, 21, B.wreath);
}

REALMS.hobbs = {
  id: 'hobbs',
  name: 'The Hobbs Apartment',
  interior: true,
  mapTop: HOBBS_FY + 6, // the map shows the rooms, not the roof
  sky: { snow: true, aurora: false },
  create(seed) {
    const gen = new HobbsGen(seed);
    buildHobbsApartment(gen.bp, gen.seed);
    const FY = HOBBS_FY, Y1 = FY + 1;
    const h = (name, x, z, look, lines, wander = 2) => ({ name, kind: 'human', x, y: Y1, z, wander, look, lines });
    return {
      gen,
      arrival: { x: -15.5, y: Y1, z: 13.5, yaw: Math.PI },
      doors: [{ x: -16, y: Y1, z: 11, to: 'newyork', name: 'the street', arrive: { x: -15.5, y: NY_G + 1, z: 9.3, yaw: 0 } }],
      landmarks: [
        { name: 'Front Door', icon: '🚪', x: -16, z: 11 },
        { name: 'Living Room', icon: '🎄', x: -22, z: 23 },
        { name: 'Kitchen (stove)', icon: '🍝', x: -6, z: 15 },
        { name: 'Dining Table', icon: '🍽️', x: -7, z: 24 },
        { name: "Walter's Study", icon: '📚', x: -24, z: 14 },
        { name: "Michael's Room", icon: '🏀', x: -24, z: 35 },
        { name: "Walter & Emily's Room", icon: '🛏️', x: -16, z: 35 },
        { name: "Buddy's Room", icon: '❄️', x: -7, z: 35 },
      ],
      props: [
        { type: 'sign', x: -16, y: Y1 + 2, z: 11, face: 's', w: 4, h: 1, text: 'OUT TO THE CITY', style: 'plain' },
        { type: 'sign', x: -3, y: Y1 + 1, z: 15, face: 'w', w: 2, h: 1, text: 'COOK ME!', style: 'candy' },
        { type: 'sign', x: -24.5, y: Y1 + 3, z: 31, face: 'n', w: 4, h: 1, text: "MICHAEL'S ROOM", style: 'plain' },
        { type: 'sign', x: -6.5, y: Y1 + 3, z: 31, face: 'n', w: 4, h: 1, text: "BUDDY'S ROOM", style: 'candy' },
      ],
      npcs: [
        h('Emily Hobbs', -10, 19, { shirt: 'red', hair: 'brown', long: true }, [
          'Buddy! Do you want to stay for dinner?',
          "I'm making spaghetti. Help yourself at the stove — put whatever you like on it.",
          "You put WHAT on it? Maple syrup? ...And M&M's? Okay!",
          'Michael, be nice to Buddy. He\'s family.',
          'The guest room is all yours, Buddy. Get some sleep.',
        ]),
        h('Michael Hobbs', -24, 34, { shirt: 'green', hair: 'brown', height: 1.4 }, [
          'This is my room. Don\'t touch my stuff.',
          "You're telling me you're from the North Pole? Prove it!",
          'Wanna have a snowball fight later? I\'ve got a stash by the window.',
          "Okay... you're actually kind of cool, Buddy.",
        ]),
      ],
      collectibles: [
        { id: 'ny_spaghetti', name: 'Spaghetti with Maple Syrup', emoji: '🍝', x: -7.5, y: Y1 + 1.6, z: 24.5, desc: 'The four main elf food groups: candy, candy canes, candy corn and syrup.' },
        { id: 'hb_stocking', name: "Buddy's Stocking", emoji: '🧦', x: -26.5, y: Y1 + 3.5, z: 23.5, desc: 'Hung by the chimney with care.' },
        { id: 'hb_syrup', name: 'Bottle of Maple Syrup', emoji: '🍁', x: -7.5, y: Y1 + 1.6, z: 16.5, desc: 'Buddy puts it on everything.' },
        { id: 'hb_snowglobe', name: "Michael's Snow Globe", emoji: '🔮', x: -22.5, y: Y1 + 1.6, z: 33.5, desc: 'Shake it and it snows over a tiny New York.' },
      ],
    };
  },
};

REALMS.mailroom = {
  id: 'mailroom',
  name: 'The Mailroom',
  interior: true,
  mapTop: MAIL_FY + 5,
  sky: { snow: false, aurora: false },
  create(seed) {
    const gen = new IndoorGen(seed, 0x5a11, MAIL_FY + 9);
    buildMailroom(gen.bp);
    const Y1 = MAIL_FY + 1;
    return {
      gen,
      arrival: { x: 16.5, y: Y1, z: 20.4, yaw: 0 },
      doors: [{ x: 16, y: Y1, z: 22, to: 'newyork', name: 'the Empire State Building', arrive: { x: 73.5, y: NY_G + 1, z: 26.6, yaw: 0 } }],
      landmarks: [
        { name: 'Way Out', icon: '🚪', x: 16, z: 22 },
        { name: 'Red Cubbies', icon: '🟥', x: 5, z: 2 },
        { name: 'Green Cubbies', icon: '🟩', x: 12, z: 2 },
        { name: 'Blue Cubbies', icon: '🟦', x: 19, z: 2 },
        { name: 'Yellow Cubbies', icon: '🟨', x: 26, z: 2 },
        { name: 'Mail Carts', icon: '✉️', x: 15, z: 9 },
        { name: 'Conveyor Belt', icon: '📦', x: 16, z: 14 },
      ],
      props: [
        { type: 'sign', x: 16, y: Y1 + 2, z: 22, face: 'n', w: 4, h: 1, text: 'EXIT — LOBBY', style: 'plain' },
        { type: 'sign', x: 4.5, y: Y1 + 4, z: 0, face: 's', w: 6, h: 1, text: 'GREENWAY PRESS', style: 'neon' },
        { type: 'sign', x: 11.5, y: Y1 + 4, z: 0, face: 's', w: 6, h: 1, text: 'ACCOUNTING', style: 'plain' },
        { type: 'sign', x: 18.5, y: Y1 + 4, z: 0, face: 's', w: 6, h: 1, text: 'FRONT DESK', style: 'street' },
        { type: 'sign', x: 25.5, y: Y1 + 4, z: 0, face: 's', w: 6, h: 1, text: 'LETTERS TO SANTA', style: 'candy' },
        { type: 'sign', x: 28.5, y: Y1 + 2, z: 22, face: 'n', w: 5, h: 1, text: 'MAILROOM', style: 'gold' },
      ],
      npcs: [
        { name: 'Mailroom Supervisor', kind: 'human', x: 28.5, y: Y1, z: 17.5, wander: 1, look: { shirt: 'blue', hair: 'gray' }, lines: [
          'Welcome to the mailroom, new guy.',
          'Grab a letter from a mail cart, then put it in the cubbies with the matching color.',
          'Every five letters you sort, I\'ll find you a snack. Deal?',
          "You're... really enthusiastic about envelopes.",
        ] },
        { name: 'Mailroom Guy', kind: 'human', x: 12.5, y: Y1, z: 11.5, wander: 4, look: { shirt: 'gray', hair: 'brown' }, lines: [
          'Christmas party is upstairs. We don\'t get invited.',
          'Letters to Santa go in the yellow ones. Don\'t ask me why we get those.',
          'Just sort the letters. And keep it down.',
        ] },
        { name: 'Mailroom Guy', kind: 'human', x: 22.5, y: Y1, z: 17.5, wander: 4, look: { shirt: 'orange', hair: 'black' }, lines: [
          'Red is Greenway Press. Green is Accounting. Blue is the front desk.',
          'Whoa, slow down! You sort faster than the machine.',
        ] },
      ],
      collectibles: [
        { id: 'mr_letter', name: 'Letter to Santa', emoji: '💌', x: 26.5, y: Y1 + 4.6, z: 2.5, desc: '"Dear Santa, all I want for Christmas is for my dad to believe in you."' },
        { id: 'mr_stamp', name: 'Christmas Stamp', emoji: '📮', x: 30.5, y: Y1 + 3.6, z: 2.5, desc: 'A shiny stamp with a reindeer on it.' },
        { id: 'mr_tape', name: 'Tape Gun', emoji: '📦', x: 13.5, y: Y1 + 1.6, z: 18.5, desc: 'Every mailroom needs one. Rrrrip!' },
      ],
    };
  },
};
