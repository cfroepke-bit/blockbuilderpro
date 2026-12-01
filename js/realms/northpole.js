'use strict';
// The North Pole: Santa's Workshop, the elf village, Papa Elf's cabin, the reindeer stables,
// Santa's sleigh and the frozen pond. Beyond the hand-built area: endless snowy tundra.

class NorthPoleGen extends RealmGen {
  constructor(seed) { super(seed, 0x11aa77); }

  heightAt(x, z) {
    const e = Math.max(Math.abs(x), Math.abs(z));
    const w = smoothstep(105, 170, e);
    if (w <= 0) return 40;
    const hills = this.n1.fbm2(x / 90, z / 90, 4) * 16 + this.n2.fbm2(x / 35, z / 35, 2) * 4 + 4;
    return Math.round(40 + w * hills);
  }

  terrain(chunk) {
    const d = chunk.data, x0 = chunk.cx * CH, z0 = chunk.cz * CH;
    const layers = [B.snow, B.packed_snow, B.packed_snow, B.packed_snow];
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++)
      this.column(d, lx, lz, this.heightAt(x0 + lx, z0 + lz), layers, 34, B.ice);
  }

  features(chunk) {
    const bp = chunkBP(chunk), seed = this.seed;
    // Pines, some decorated
    forCells(chunk, 9, 5, seed + 1, (tx, tz, r3, r4) => {
      if (Math.max(Math.abs(tx), Math.abs(tz)) < 112) return;
      const h = this.heightAt(tx, tz);
      if (h <= 34 || r3 > 0.55) return;
      Build.pine(bp, tx, h + 1, tz, 6 + Math.floor(r4 * 6), seed, r3 < 0.16);
    });
    // Rarer landmarks: gingerbread cottages, ice spires, present piles, candy cane groves
    forCells(chunk, 56, 10, seed + 2, (tx, tz, r3, r4) => {
      if (Math.max(Math.abs(tx), Math.abs(tz)) < 125) return;
      const h = this.heightAt(tx, tz);
      if (h <= 35) return;
      if (r3 < 0.35) {
        for (let x = tx - 5; x <= tx + 5; x++) for (let z = tz - 4; z <= tz + 4; z++) {
          for (let y = h - 3; y <= h; y++) bp.set(x, y, z, B.packed_snow);
          for (let y = h + 1; y <= h + 12; y++) bp.set(x, y, z, 0);
        }
        Build.cottage(bp, tx - 4, h, tz - 3, 9, 7, B.gingerbread_bricks, B.icing, { window: B.frosted_glass, wreath: true });
        bp.set(tx - 5, h + 1, tz + 4, B.candy_cane_block); bp.set(tx - 5, h + 2, tz + 4, B.candy_cane_block);
        bp.set(tx + 5, h + 1, tz + 4, B.candy_cane_block); bp.set(tx + 5, h + 2, tz + 4, B.candy_cane_block);
      } else if (r3 < 0.6) {
        for (let k = 0; k < 4; k++) {
          const ox = Math.round(Math.cos(k * 1.7 + r4 * 6) * 3), oz = Math.round(Math.sin(k * 1.7 + r4 * 6) * 3);
          const hh = 5 + ((k * 3 + Math.floor(r4 * 10)) % 8);
          for (let y = 0; y < hh; y++) {
            bp.set(tx + ox, h + 1 + y, tz + oz, B.blue_ice);
            if (y < hh / 2) { bp.set(tx + ox + 1, h + 1 + y, tz + oz, B.blue_ice); bp.set(tx + ox, h + 1 + y, tz + oz + 1, B.blue_ice); }
          }
        }
      } else if (r3 < 0.8) {
        const gifts = [B.gift_red, B.gift_green, B.gift_blue];
        for (let i = 0; i < 9; i++) {
          const gx = tx + (i % 3) - 1, gz = tz + Math.floor(i / 3) - 1;
          bp.set(gx, h + 1, gz, gifts[i % 3]);
          if (i % 2 === 0) bp.set(gx, h + 2, gz, gifts[(i + 1) % 3]);
        }
        bp.set(tx, h + 3, tz, B.gift_red);
      } else {
        for (let k = 0; k < 6; k++) {
          const ox = Math.round(Math.cos(k * 1.05) * 4), oz = Math.round(Math.sin(k * 1.05) * 4);
          Build.candyCane(bp, tx + ox, h + 1, tz + oz, 5 + (k % 3), k % 2 ? 1 : -1, 0, k % 3 === 0 ? B.green_cane : B.candy_cane_block);
        }
      }
    });
  }
}

function buildNorthPole(bp, seed) {
  const G = 40;
  // ---- Paths and plaza ----
  const path = (x0, z0, x1, z1) => bp.fill(x0, G, z0, x1, G, z1, B.packed_snow);
  for (let z = -13; z <= 13; z++) for (let x = -13; x <= 13; x++) if (x * x + z * z <= 160) bp.set(x, G, z, B.snow_bricks);
  path(-2, -30, 2, -12); path(12, -2, 95, 2); path(-95, -2, -12, 2); path(-2, 12, 2, 24);
  path(48, -40, 52, -2); path(34, -44, 92, -40); path(38, 2, 42, 28); path(-72, -43, -68, -2);

  // The North Pole itself: a striped pole with a golden ball and star
  for (let y = G + 1; y <= G + 9; y++) bp.set(0, y, 0, B.candy_cane_block);
  bp.set(0, G + 10, 0, B.gold_block); bp.set(0, G + 11, 0, B.star);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    Build.caneLamp(bp, Math.round(Math.cos(a) * 11), G + 1, Math.round(Math.sin(a) * 11), 4);
  }

  // ---- Portals ----
  Build.portal(bp, -2, G, 24, 'x', 3, 4, 'journey');
  Build.portal(bp, 12, G, 24, 'x', 3, 4, 'newyork');
  bp.fill(-18, G, 22, 18, G, 27, B.snow_bricks);

  // ---- Santa's Workshop ----
  Build.cottage(bp, -24, G, -70, 49, 41, B.bricks, B.snow, { h: 16, floor: B.workshop_floor, gable: B.bricks });
  bp.walls(-23, G + 1, -69, 23, G + 15, -31, B.elf_wallpaper);
  bp.fill(-2, G + 1, -31, 2, G + 6, -30, 0); // big front doors
  for (let y = G + 1; y <= G + 7; y++) { bp.set(-3, y, -30, B.candy_cane_block); bp.set(3, y, -30, B.candy_cane_block); }
  bp.fill(-3, G + 7, -30, 3, G + 7, -30, B.gold_block);
  for (const z of [-64, -58, -52, -46, -40]) for (const x of [-24, -23, 23, 24]) bp.fill(x, G + 4, z, x, G + 6, z + 1, B.frosted_glass);
  for (const x of [-16, -10, 10, 16]) bp.fill(x, G + 4, -31, x + 1, G + 6, -30, B.frosted_glass);
  bp.fill(-24, G + 16, -29, 24, G + 16, -29, B.xmas_lights);
  for (const x of [-8, 8]) bp.set(x, G + 9, -29, B.wreath);
  // Hanging lamps
  for (const x of [-16, -8, 0, 8, 16]) for (const z of [-62, -50, -38]) bp.set(x, G + 14, z, B.lamp);
  // Candy cane lamp posts along the aisles keep the workshop warm and bright
  for (const x of [-20, -13, -3, 3, 13, 20]) for (const z of [-53, -45, -36]) Build.caneLamp(bp, x, G + 1, z, 4);
  // Assembly lines with toys rolling along
  const gifts = [B.gift_red, B.gift_green, B.gift_blue];
  for (const z of [-58, -50, -42]) {
    bp.fill(-16, G + 1, z, 16, G + 1, z, B.conveyor);
    for (let x = -16; x <= 16; x += 4) bp.set(x, G + 1, z + 2, B.workbench);
    for (let x = -14; x <= 14; x += 5) bp.set(x, G + 2, z, gifts[(x + z + 99) % 3]);
  }
  // Giant tree, fireplace, gift shelves
  Build.pine(bp, 0, G + 1, -64, 12, seed);
  bp.fill(-23, G + 1, -50, -23, G + 2, -46, B.fireplace);
  for (let z = -68; z <= -56; z++) for (let y = G + 1; y <= G + 4; y++) bp.set(-22, y, z, gifts[(z + y + 300) % 3]);
  // Buddy's Etch A Sketch desk (elf-sized chair!) and the jack-in-the-box testing station
  bp.set(-18, G + 1, -35, B.workbench); bp.set(-18, G + 1, -34, B.oak_planks);
  bp.set(18, G + 1, -35, B.workbench); bp.set(19, G + 1, -35, B.workbench); bp.set(18, G + 2, -35, B.gift_blue);
  // Santa's office
  bp.walls(12, G + 1, -68, 22, G + 5, -58, B.spruce_planks);
  bp.fill(12, G + 6, -68, 22, G + 6, -58, B.spruce_planks);
  bp.fill(16, G + 1, -58, 17, G + 2, -58, 0);
  bp.fill(15, G + 1, -65, 18, G + 1, -65, B.oak_planks); bp.set(16, G + 1, -66, B.wool_red);
  bp.fill(21, G + 1, -67, 21, G + 3, -60, B.bookshelf);
  bp.set(13, G + 1, -67, B.fireplace);

  // ---- Elf village ----
  const cot = (x, z, alt) => Build.cottage(bp, x, G, z, 9, 7,
    alt ? B.spruce_planks : B.gingerbread_bricks, alt ? B.snow : B.icing,
    { window: B.frosted_glass, wreath: true, gable: alt ? B.spruce_planks : B.gingerbread_bricks });
  [36, 50, 64, 78].forEach((x, i) => cot(x, -54, i % 2));
  [50, 64, 78].forEach((x, i) => cot(x, -32, (i + 1) % 2));
  for (const x of [40, 56, 72, 88]) Build.caneLamp(bp, x, G + 1, -45, 4);
  // Papa Elf's cabin
  Build.cottage(bp, 34, G, -33, 11, 9, B.spruce_planks, B.wool_red, { window: B.frosted_glass, wreath: true });
  bp.set(38, G + 1, -32, B.fireplace); bp.set(39, G + 1, -32, B.fireplace); bp.set(40, G + 1, -32, B.fireplace);
  bp.fill(35, G + 1, -31, 36, G + 1, -28, B.bed); bp.fill(35, G + 2, -31, 36, G + 2, -31, B.oak_planks); // Buddy's (too long) bed
  bp.set(43, G + 1, -31, B.bed); // a normal elf bed
  bp.set(41, G + 1, -28, B.oak_planks); bp.set(42, G + 1, -28, B.oak_planks);

  // ---- Reindeer stables, sleigh and runway ----
  Build.cottage(bp, -84, G, -64, 29, 21, B.spruce_planks, B.wool_red, { h: 7, floor: B.spruce_planks });
  bp.fill(-73, G + 1, -44, -67, G + 5, -44, 0);
  for (const x of [-80, -74, -68, -62]) bp.fill(x, G + 1, -63, x, G + 2, -57, B.spruce_log);
  for (let x = -82; x <= -58; x += 2) bp.set(x, G + 1, -63, B.hay_bale);
  for (let x = -82; x <= -60; x += 3) bp.set(x, G + 2, -63, B.hay_bale);
  bp.fill(-66, G, -37, -14, G, -29, B.packed_snow);
  for (let x = -60; x <= -16; x += 11) { Build.caneLamp(bp, x, G + 1, -38, 4); Build.caneLamp(bp, x, G + 1, -28, 4); }
  bp.set(-78, G + 6, -52, B.lamp); bp.set(-62, G + 6, -52, B.lamp); bp.set(-70, G + 6, -58, B.lamp);
  Build.sleigh(bp, -77, G + 1, -35);

  // ---- Frozen pond ----
  for (let z = 30; z <= 70; z++) for (let x = 20; x <= 60; x++) {
    const r = Math.hypot(x - 40, z - 50);
    if (r > 16.5) continue;
    bp.set(x, G - 4, z, B.sand);
    for (let y = G - 3; y <= G; y++) bp.set(x, y, z, r > 12 && y === G ? B.ice : B.water);
  }

  // ---- Decorated trees around the village ----
  const trees = [[-40, 12], [-30, 32], [-52, 44], [-22, 62], [-62, 72], [72, 22], [86, 42], [90, 72], [62, 84], [8, 72],
    [-92, 14], [-34, -90], [0, -86], [30, -88], [-48, -86], [94, -72], [-94, -84], [-88, 50], [76, 92], [-12, 90], [22, -20], [-26, -18]];
  trees.forEach(([x, z], i) => Build.pine(bp, x, G + 1, z, 7 + (i % 5), seed, i % 3 !== 2));
}

REALMS.northpole = {
  id: 'northpole',
  name: 'The North Pole',
  sky: { snow: true, aurora: true },
  create(seed) {
    const gen = new NorthPoleGen(seed);
    buildNorthPole(gen.bp, gen.seed);
    const G = 40, Y = G + 1;
    const elf = (name, x, z, shirt, lines, extra = {}) => Object.assign({ name, kind: 'elf', x, y: Y, z, wander: 4, look: { shirt, hat: shirt }, lines }, extra);
    return {
      gen,
      arrival: { x: 0.5, y: Y, z: 18.5, yaw: 0 },
      landmarks: [
        { name: 'The North Pole', icon: '📍', x: 0, z: 0 },
        { name: 'Portals', icon: '🌀', x: 0, z: 25 },
        { name: "Santa's Workshop", icon: '🎁', x: 0, z: -46 },
        { name: "Santa's Office", icon: '🎅', x: 17, z: -63 },
        { name: 'Elf Village', icon: '🏘️', x: 64, z: -44 },
        { name: "Papa Elf's Cabin", icon: '🏠', x: 39, z: -29 },
        { name: 'Reindeer Stables', icon: '🦌', x: -70, z: -54 },
        { name: "Santa's Sleigh", icon: '🛷', x: -73, z: -33 },
        { name: 'Frozen Pond (Leon & Mr. Narwhal)', icon: '⛄', x: 40, z: 50 },
        { name: 'Reindeer Race', icon: '🏁', x: -44, z: -20 },
        { name: 'Snowman Field', icon: '☃️', x: -75, z: 26 },
        { name: 'Ice Fishing', icon: '🎣', x: 40, z: 65 },
      ],
      props: [
        { type: 'sign', x: 0, y: G + 7, z: 0, face: 's', w: 4, h: 1, text: 'NORTH POLE', style: 'candy' },
        { type: 'sign', x: 0, y: G + 7, z: 0, face: 'n', w: 4, h: 1, text: 'NORTH POLE', style: 'candy' },
        { type: 'sign', x: 0, y: G + 6, z: 24, face: 'n', w: 6, h: 1, text: 'TO THE CANDY CANE FOREST', style: 'candy' },
        { type: 'sign', x: 14, y: G + 6, z: 24, face: 'n', w: 6, h: 1, text: 'TO NEW YORK CITY', style: 'gold' },
        { type: 'sign', x: 0, y: G + 10, z: -30, face: 's', w: 16, h: 2, text: "SANTA'S WORKSHOP", style: 'gold' },
        { type: 'sign', x: 16, y: G + 4, z: -58, face: 's', w: 5, h: 1, text: "SANTA'S OFFICE", style: 'wood' },
        { type: 'sign', x: 39, y: G + 4, z: -25, face: 's', w: 4, h: 1, text: 'PAPA ELF', style: 'wood' },
        { type: 'sign', x: -70, y: G + 6, z: -44, face: 's', w: 8, h: 1, text: 'REINDEER STABLES', style: 'wood' },
        { type: 'sign', x: -18, y: G + 3, z: -36, face: 's', w: 4, h: 1, text: 'ETCH A SKETCH DEPT.', style: 'wood' },
        { type: 'sign', x: 18, y: G + 4, z: -36, face: 's', w: 4, h: 1, text: 'JACK-IN-THE-BOX TESTING', style: 'wood' },
      ],
      npcs: [
        { name: 'Santa', kind: 'santa', x: 8, y: Y, z: -63, wander: 2, lines: [
          'Ho ho ho! Merry Christmas, Buddy!',
          'My sleigh runs on Christmas spirit. The more people believe, the better she flies.',
          "These days it's hard to find enough Christmas spirit to get her off the ground...",
          "Your father is in New York City, Buddy. I'm afraid he's on the naughty list.",
          "Don't worry — there's always hope. Even for people on the naughty list.",
        ] },
        { name: 'Papa Elf', kind: 'elf', x: 39, y: Y, z: -21, wander: 4, look: { shirt: 'green', hat: 'green', beard: true, height: 1.25 }, lines: [
          "Buddy! There you are. You've grown a little bit... again.",
          "Buddy, there's something I've been meaning to tell you. You're... not an elf.",
          'You were a baby when you crawled into Santa\'s sack one Christmas Eve, and he brought you back here.',
          'Your father lives in New York City. Go through the Candy Cane Forest, past the Sea of Swirly Twirly Gumdrops, then through the Lincoln Tunnel.',
          "And Buddy — be careful. New York isn't like the North Pole.",
        ] },
        elf('Ming Ming', -10, -46, 'red', [
          "Buddy! You've made 85 Etch A Sketches today. The quota is a thousand.",
          "We're a little behind schedule this year. Okay, a lot behind.",
          "Keep that line moving! Christmas doesn't wait for anybody!",
        ], { look: { shirt: 'red', hat: 'red', height: 1.15 }, wander: 5 }),
        elf('Toy Elf', -6, -53, 'green', ['Have you tested a jack-in-the-box today? Pop goes the weasel!', 'Careful with the Etch A Sketches, Buddy. Shake them gently.']),
        elf('Toy Elf', 6, -53, 'blue', ["Nobody's ever been this tall at the North Pole...", 'Watch your head on the lamps, Buddy!']),
        elf('Toy Elf', 12, -45, 'yellow', ['Cookies make everything better.', 'The shoe elves work the night shift. Quiet as mice.']),
        elf('Toy Elf', -14, -37, 'green', ["We're behind on Etch A Sketches again!", 'Smiling is my favorite!']),
        elf('Toy Elf', 4, -37, 'red', ['Santa checks his list twice, you know. Twice!', 'Need anything? I\'ve got glitter, ribbon and extra jingle bells.']),
        elf('Village Elf', 60, -40, 'blue', ['Welcome to the elf village!', "Papa Elf's cabin is the one with the red roof."]),
        elf('Village Elf', 76, -41, 'green', ['Fresh gingerbread, straight from the oven!', 'Have you visited the pond? Leon is down there.']),
        { name: 'Leon the Snowman', kind: 'snowman', x: 40, y: Y, z: 31, wander: 0, lines: [
          'Oh, hello there, Buddy!',
          "Brrr — even I'm cold today, and I'm a snowman.",
          'Off to New York, are you? Take the Candy Cane Forest portal by the North Pole.',
        ] },
        { name: 'Mr. Narwhal', kind: 'narwhal', x: 40, y: G - 1.4, z: 50, wander: 6, lines: [
          'Bye, Buddy! Hope you find your dad!',
        ] },
        { name: 'Baby Puffin', kind: 'puffin', x: 55, y: Y, z: 44, wander: 2, lines: ['*peep peep!*', '*the baby puffin waves a tiny wing*'] },
        { name: 'Baby Puffin', kind: 'puffin', x: 56, y: Y, z: 47, wander: 2, lines: ['*peep!*', '*waddles around in a happy circle*'] },
        { name: 'Baby Puffin', kind: 'puffin', x: 54, y: Y, z: 51, wander: 2, lines: ['*peep peep peep!*'] },
        { name: 'Polar Bear Cub', kind: 'bear', x: 25, y: Y, z: 62, wander: 5, lines: ['*a big, sleepy yawn*', '*the polar bear cub rolls around in the snow*'] },
        ...[-77, -71, -65, -59].map((x, i) => ({ name: ['Dasher', 'Dancer', 'Prancer', 'Vixen'][i], kind: 'reindeer', x: x + 1, y: Y, z: -60, wander: 1,
          lines: ['*snorts happily*', '*jingle jingle*'] })),
      ],
      collectibles: [
        { id: 'np_etch', name: 'Etch A Sketch', emoji: '🖍️', x: -17.5, y: G + 2.6, z: -34.5, desc: "Buddy's 85th Etch A Sketch of the day. Only 915 to go." },
        { id: 'np_jack', name: 'Jack-in-the-Box', emoji: '🤡', x: 19.5, y: G + 2.6, z: -34.5, desc: 'Fully tested. Pop goes the weasel!' },
        { id: 'np_list', name: "Santa's Naughty List", emoji: '📜', x: 16.5, y: G + 2.6, z: -64.5, desc: 'One name is circled: Walter Hobbs.' },
        { id: 'np_clausometer', name: 'The Clausometer', emoji: '🧭', x: -66.5, y: G + 1.8, z: -37.5, desc: "Measures the Christmas spirit powering Santa's sleigh." },
        { id: 'np_globe', name: 'New York Snow Globe', emoji: '🔮', x: 41.5, y: G + 2.6, z: -27.5, desc: 'A tiny New York City, where Buddy\'s dad lives.' },
        { id: 'np_feather', name: 'Puffin Feather', emoji: '🪶', x: 57.5, y: G + 1.6, z: 52.5, desc: 'A going-away present from the baby puffins.' },
        { id: 'np_cookie', name: 'Elf Cookie', emoji: '🍪', x: -21.5, y: G + 5.6, z: -55.5, desc: 'Baked fresh in the workshop. Cookies make everything better.' },
      ],
    };
  },
};
