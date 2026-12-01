'use strict';
// The Journey: Buddy's route from the North Pole to New York, running east along +x.
//   x < 30        start clearing (portal back to the North Pole)
//   x 30..225     the seven levels of the Candy Cane Forest, each one 4 blocks lower
//   x 226..297    the Sea of Swirly Twirly Gumdrops
//   x 300..405    the Lincoln Tunnel, ending in a portal to New York City
// Beyond the path: endless candy land.

const J_WATER = 41;
const J_LEVEL_X = i => 30 + (i - 1) * 28;      // level i starts here (i = 1..7)
const J_LEVEL_G = i => 70 - 4 * i;              // ground height of level i

class JourneyGen extends RealmGen {
  constructor(seed) { super(seed, 0x22bb55); }

  pathH(x) {
    if (x < 30) return 70;
    if (x < 226) return J_LEVEL_G(Math.floor((x - 30) / 28) + 1);
    if (x < 296) return 30;
    if (x < 300) return 42;
    return 60;
  }

  inStrip(x, z) { return Math.abs(z) < 36 && x > -45 && x < 450; }

  heightAt(x, z) {
    const hill = 56 + this.n1.fbm2(x / 70, z / 70, 4) * 13 + this.n2.fbm2(x / 25, z / 25, 2) * 3;
    const w = (1 - smoothstep(18, 34, Math.abs(z))) * smoothstep(-40, -15, x) * (1 - smoothstep(425, 445, x));
    return Math.round(hill + (this.pathH(x) - hill) * w);
  }

  terrain(chunk) {
    const d = chunk.data, x0 = chunk.cx * CH, z0 = chunk.cz * CH;
    const land = [B.sugar_snow, B.icing, B.gingerbread, B.gingerbread, B.gingerbread, B.chocolate];
    const sea = [B.swirl_candy, B.swirl_candy, B.marshmallow, B.marshmallow];
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      const h = this.heightAt(x0 + lx, z0 + lz);
      this.column(d, lx, lz, h, h < J_WATER ? sea : land, J_WATER, null);
    }
  }

  features(chunk) {
    const bp = chunkBP(chunk), seed = this.seed;
    const gumdrops = [B.gumdrop_red, B.gumdrop_green, B.gumdrop_yellow, B.gumdrop_purple, B.gumdrop_orange];
    forCells(chunk, 8, 6, seed + 3, (tx, tz, r3, r4) => {
      if (this.inStrip(tx, tz)) return;
      const h = this.heightAt(tx, tz);
      if (h < J_WATER) {
        if (r3 < 0.12) Build.gumdrop(bp, tx, h, tz, 3 + Math.floor(r4 * 3), gumdrops[Math.floor(r4 * 5)]);
        return;
      }
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const dir = dirs[Math.floor(r4 * 4)];
      if (r3 < 0.5) Build.candyCane(bp, tx, h + 1, tz, 5 + Math.floor(r4 * 7), dir[0], dir[1], r3 < 0.12 ? B.green_cane : B.candy_cane_block);
      else if (r3 < 0.6) Build.gumdrop(bp, tx, h + 1, tz, 1 + Math.floor(r4 * 2), gumdrops[Math.floor(r3 * 50) % 5]);
      else if (r3 < 0.64) Build.lollipop(bp, tx, h + 1, tz, 4 + Math.floor(r4 * 4), r4 < 0.5 ? 'x' : 'z');
      else if (r3 < 0.68) for (let y = 0; y < 2; y++) for (let k = -1; k <= 1; k++) bp.set(tx + k, h + 1 + y, tz + (y ? 0 : k), B.chocolate);
    });
  }
}

function buildJourney(gen) {
  const bp = gen.bp, seed = gen.seed;
  const ground = (x, z) => gen.heightAt(x, z);
  const rng = mulberry32(seed + 77);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const gumdrops = [B.gumdrop_red, B.gumdrop_green, B.gumdrop_yellow, B.gumdrop_purple, B.gumdrop_orange];

  // ---- Start clearing ----
  bp.fill(-12, 70, -10, 28, 70, 10, B.packed_snow);
  Build.portal(bp, -6, 70, -3, 'z', 5, 4, 'northpole');
  for (let y = 71; y <= 73; y++) bp.set(8, y, -4, B.candy_cane_block);
  Build.pine(bp, 2, 71, 13, 8, seed); Build.pine(bp, 2, 71, -13, 8, seed); Build.pine(bp, 18, 71, 12, 7, seed);
  Build.caneLamp(bp, 4, 71, 5, 4); Build.caneLamp(bp, 4, 71, -5, 4);

  // ---- The seven levels of the Candy Cane Forest ----
  for (let i = 1; i <= 7; i++) {
    const x0 = J_LEVEL_X(i), g = J_LEVEL_G(i);
    // Steps down from the level above
    for (let z = -2; z <= 2; z++) for (let k = 0; k < 3; k++) bp.fill(x0 + k, g + 1, z, x0 + k, g + 3 - k, z, B.peppermint);
    // Level marker post
    for (let y = g + 5; y <= g + 7; y++) bp.set(x0 - 2, y, 4, B.candy_cane_block);
    // Candy canes, gumdrop bushes and lollipops
    for (let n = 0; n < 26; n++) {
      const x = x0 + 4 + Math.floor(rng() * 22), z = Math.round((rng() * 2 - 1) * 28);
      if (Math.abs(z) < 5) continue;
      const d = dirs[Math.floor(rng() * 4)];
      Build.candyCane(bp, x, ground(x, z) + 1, z, 6 + Math.floor(rng() * 7), d[0], d[1], rng() < 0.25 ? B.green_cane : B.candy_cane_block);
    }
    for (let n = 0; n < 4; n++) {
      const x = x0 + 4 + Math.floor(rng() * 22), z = Math.round((rng() * 2 - 1) * 20);
      if (Math.abs(z) < 5) continue;
      Build.gumdrop(bp, x, ground(x, z) + 1, z, 1 + Math.floor(rng() * 2), gumdrops[n % 5]);
    }
    // Keep the sled run clear of bushes, but leave the next level's signpost (z = 4) standing
    bp.fill(x0 + 3, g + 1, -4, x0 + 25, g + 4, 4, 0);
    bp.fill(x0 + 26, g + 1, -4, x0 + 27, g + 4, 3, 0);
    const lx = x0 + 15, lz = i % 2 ? -12 : 12;
    Build.lollipop(bp, lx, ground(lx, lz) + 1, lz, 4, 'x');
  }

  // ---- The Sea of Swirly Twirly Gumdrops ----
  for (let y = 43; y <= 45; y++) bp.set(222, y, -5, B.candy_cane_block);
  const stones = [];
  for (let k = 0; k < 14; k++) {
    const gx = gumX(k), gz = gumZ(k);
    const col = gumdrops[k % 5];
    stones.push([gx, gz]);
    if (GUM_KIND[k]) continue; // a wobbly gumdrop floats here instead (see adventure.js)
    for (let z = gz - 3; z <= gz + 3; z++) for (let x = gx - 3; x <= gx + 3; x++)
      if ((x - gx) ** 2 + (z - gz) ** 2 <= 9.5) bp.fill(x, 31, z, x, 39, z, col);
    Build.gumdrop(bp, gx, 40, gz, 3, col);
  }
  for (const [x, z, h] of [[250, -12, 14], [272, 13, 12], [288, -9, 15], [240, 14, 11]]) Build.lollipop(bp, x, 31, z, h, 'x');

  // ---- The Lincoln Tunnel ----
  bp.fill(300, 42, -10, 301, 57, 10, B.limestone);
  bp.fill(300, 43, -4, 301, 48, 4, 0);
  for (let x = 300; x <= 405; x++) {
    bp.fill(x, 42, -4, x, 42, 4, B.asphalt);
    if (x % 6 < 3) bp.set(x, 42, 0, B.road_line_x);
    bp.fill(x, 42, -5, x, 49, -5, B.subway_tile); bp.fill(x, 42, 5, x, 49, 5, B.subway_tile);
    bp.fill(x, 49, -5, x, 49, 5, B.concrete);
    if (x > 301) bp.fill(x, 43, -4, x, 48, 4, 0);
    if (x % 5 === 2) { bp.set(x, 49, -2, B.tunnel_light); bp.set(x, 49, 2, B.tunnel_light); }
  }
  Build.cab(bp, 297, 43, -16, 'z', 1); // a taxi outside the entrance; the tunnel stays clear for the dash
  Build.portal(bp, 404, 42, -3, 'z', 5, 4, 'newyork');
  bp.fill(405, 42, -5, 406, 49, 5, B.concrete);
  return stones;
}

REALMS.journey = {
  id: 'journey',
  name: 'The Journey',
  sky: { snow: true, aurora: false, tint: [1.0, 0.86, 0.95] },
  create(seed) {
    const gen = new JourneyGen(seed);
    const stones = buildJourney(gen);
    const gh = (x, z) => gen.heightAt(x, z);
    const levelSigns = [];
    for (let i = 1; i <= 7; i++) {
      levelSigns.push({ type: 'sign', x: J_LEVEL_X(i) - 2, y: J_LEVEL_G(i) + 7, z: 4, face: 'w', w: 4, h: 2,
        text: `LEVEL ${i}\nCANDY CANE FOREST`, style: 'candy' });
    }
    const elf = (name, x, y, z, lines, shirt = 'green', wander = 3) => ({ name, kind: 'elf', x, y, z, wander, look: { shirt, hat: shirt }, lines });
    const [fx, fz] = stones[6], [tx, tz] = stones[10];
    return {
      gen,
      arrival: { x: 0.5, y: 71, z: 0.5, yaw: -Math.PI / 2 },
      landmarks: [
        { name: 'Portal to the North Pole', icon: '🌀', x: -6, z: 0 },
        ...[1, 2, 3, 4, 5, 6, 7].map(i => ({ name: `Level ${i}`, icon: '🍭', x: J_LEVEL_X(i) + 14, z: 0 })),
        { name: 'Sea of Swirly Twirly Gumdrops', icon: '🍬', x: 262, z: 0 },
        { name: 'Lincoln Tunnel', icon: '🚇', x: 302, z: 0 },
        { name: 'Portal to New York City', icon: '🌀', x: 404, z: 0 },
        { name: 'Candy Sled Run', icon: '🛷', x: SLED_START, z: 0 },
        { name: "Pepper's Candy Heist", icon: '🦝', x: J_LEVEL_X(3) + 20, z: 0 },
        { name: 'Tunnel Dash', icon: '🪙', x: DASH_START, z: 0 },
      ],
      props: [
        { type: 'sign', x: -6, y: 76, z: 0, face: 'e', w: 6, h: 1, text: 'BACK TO THE NORTH POLE', style: 'candy' },
        { type: 'sign', x: 8, y: 73, z: -4, face: 'w', w: 6, h: 2, text: 'THE CANDY CANE FOREST\nTHIS WAY  →', style: 'candy' },
        ...levelSigns,
        { type: 'sign', x: 222, y: 45, z: -5, face: 'w', w: 7, h: 2, text: 'THE SEA OF SWIRLY\nTWIRLY GUMDROPS', style: 'candy' },
        { type: 'sign', x: 300, y: 52, z: 0, face: 'w', w: 14, h: 2, text: 'LINCOLN TUNNEL', style: 'street' },
        { type: 'sign', x: 300, y: 50, z: 0, face: 'w', w: 8, h: 1, text: 'NEW YORK CITY  →', style: 'street' },
        { type: 'sign', x: 404, y: 47, z: 0, face: 'w', w: 5, h: 1, text: 'NEW YORK CITY', style: 'gold' },
      ],
      npcs: [
        elf('Forest Guide Elf', 6, 71, 3, [
          'So you\'re going to New York! First, the seven levels of the Candy Cane Forest.',
          'Then the Sea of Swirly Twirly Gumdrops. Then the Lincoln Tunnel. Easy!',
          'Just follow the peppermint steps down each level.',
        ]),
        elf('Level 2 Elf', J_LEVEL_X(2) + 10, J_LEVEL_G(2) + 1, 3, ['Level two already? Five more to go!', 'Mind the hooks on the big candy canes.'], 'red'),
        elf('Level 4 Elf', J_LEVEL_X(4) + 10, J_LEVEL_G(4) + 1, -3, ['Halfway through the forest!', 'Try a gumdrop. They\'re good for the journey.'], 'blue'),
        elf('Level 6 Elf', J_LEVEL_X(6) + 10, J_LEVEL_G(6) + 1, 3, ['Almost through! Can you smell the gumdrops?', 'Bye, Buddy! Good luck finding your dad!'], 'yellow'),
        elf('Gumdrop Hopper', fx, 43, fz, [
          'Welcome to the Sea of Swirly Twirly Gumdrops!',
          'Hop from gumdrop to gumdrop — don\'t fall in the swirls!',
          'The Lincoln Tunnel is just across the sea.',
        ], 'red', 1),
        { name: 'Tunnel Elf', kind: 'elf', x: 298, y: 43, z: 4, wander: 2, look: { shirt: 'blue', hat: 'blue' }, lines: [
          'That\'s the Lincoln Tunnel. New York City is on the other side!',
          'Watch out for the cabs in there. They do NOT stop for elves.',
        ] },
        // Keep new characters at the end: saved talk progress uses each character's place in this list
        { name: 'Pepper the Raccoon', kind: 'raccoon', x: J_LEVEL_X(3) + 10, y: J_LEVEL_G(3) + 1, z: -3, wander: 3, lines: [
          '*chitter chitter!* (Pepper sniffs your pockets for candy.)',
          '*Pepper polishes a gumdrop on its scarf, then hides it behind its back*',
          '*Pepper counts its candy, looks at you, and counts it again*',
          '*Pepper chases its striped tail, then acts like nothing happened*',
        ] },
      ],
      collectibles: [
        { id: 'j_map', name: "Buddy's Map to New York", emoji: '🗺️', x: -2.5, y: 71.6, z: 8.5, desc: 'Candy Cane Forest → Swirly Twirly Gumdrops → Lincoln Tunnel.' },
        { id: 'j_compass', name: 'Peppermint Compass', emoji: '🧭', x: J_LEVEL_X(3) + 20.5, y: gh(J_LEVEL_X(3) + 20, 14) + 1.6, z: 14.5, desc: 'Always points toward New York.' },
        { id: 'j_lollipop', name: 'Candy Forest Lollipop', emoji: '🍭', x: J_LEVEL_X(5) + 15.5, y: gh(J_LEVEL_X(5) + 15, -12) + 10.6, z: -11.5, desc: 'Found at the very top of a lollipop on level five.' },
        { id: 'j_cane', name: 'The Golden Candy Cane', emoji: '🦯', x: J_LEVEL_X(7) + 22.5, y: gh(J_LEVEL_X(7) + 22, 20) + 1.6, z: 20.5, desc: 'Hidden deep in level seven of the Candy Cane Forest.' },
        { id: 'j_gumdrop', name: 'Gumdrop Treasure', emoji: '🍬', x: tx + 0.5, y: 43.6, z: tz + 0.5, desc: 'The shiniest gumdrop in the whole swirly twirly sea.' },
        { id: 'j_shell', name: 'Swirly Twirly Shell', emoji: '🐚', x: 262.5, y: 31.6, z: 12.5, desc: 'Found on the candy-swirl sea floor.' },
        { id: 'j_token', name: 'Lincoln Tunnel Token', emoji: '🪙', x: 352.5, y: 43.6, z: 3.5, desc: 'Good for one ride into New York City.' },
        { id: 'j_night_mint', name: 'Midnight Mint', emoji: '🌙', night: true, x: 25.5, y: 71.8, z: -8.5, desc: 'Cool, bright, and only here after dark.' },
        { id: 'j_night_lantern', name: 'Firefly Lantern', emoji: '🏮', night: true, x: J_LEVEL_X(2) + 15.5, y: gh(J_LEVEL_X(2) + 15, 12) + 10.6, z: 12.5, desc: 'It glows on top of a Level 2 lollipop every night.' },
        { id: 'j_night_star', name: 'Sugar Star', emoji: '🌟', night: true, x: 224.5, y: 43.8, z: 9.5, desc: 'A shooting star made of sugar that landed by the sea.' },
      ],
    };
  },
};
