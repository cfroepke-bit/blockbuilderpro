'use strict';
// Realm registry. Each realm supplies a terrain generator plus its signs, characters and collectibles.
//
// A realm instance looks like:
//   { gen, arrival: {x, y, z, yaw}, props: [...], npcs: [...], collectibles: [...] }
// yaw: 0 faces -z (north), Math.PI faces +z, -Math.PI/2 faces +x (east), Math.PI/2 faces -x.

const REALMS = {};
const REALM_ORDER = ['northpole', 'journey', 'newyork', 'hobbs', 'mailroom', 'overworld'];

// Base class for hand-built realms: terrain(chunk) + features(chunk), then the blueprint on top.
class RealmGen {
  constructor(seed, salt) {
    this.seed = (seed ^ salt) >>> 0;
    const rng = mulberry32(this.seed);
    this.n1 = new SimplexNoise(rng);
    this.n2 = new SimplexNoise(rng);
    this.n3 = new SimplexNoise(rng);
    this.bp = new Blueprint();
  }
  generate(chunk) {
    this.terrain(chunk);
    this.features(chunk);
    this.bp.applyTo(chunk);
  }
  features() {}

  // Fill one column: bedrock, stone, then the given layers from the top down, then water up to `water`.
  column(d, lx, lz, h, layers, water, waterTop) {
    for (let y = 0; y <= Math.max(h, water); y++) {
      let id;
      if (y === 0) id = B.bedrock;
      else if (y > h) id = (y === water && waterTop) ? waterTop : B.water;
      else {
        const depth = h - y;
        id = depth < layers.length ? layers[depth] : B.stone;
      }
      d[(y * CH + lz) * CH + lx] = id;
    }
  }
}

// ---------- The Winter Wilds (the original endless world, now wintry) ----------

REALMS.overworld = {
  id: 'overworld',
  name: 'The Winter Wilds',
  sky: { snow: true, aurora: true },
  create(seed) {
    const gen = new WorldGen(seed);
    const s = gen.findSpawn();
    const sx = Math.floor(s.x), sz = Math.floor(s.z), sy = s.y - 1; // sy = surface block
    const bp = new Blueprint();
    // A snowy shrine with a portal back to the North Pole
    bp.fill(sx - 6, sy - 3, sz - 6, sx + 6, sy, sz + 6, B.packed_snow);
    bp.fill(sx - 6, sy + 1, sz - 6, sx + 6, sy + 14, sz + 6, 0);
    bp.fill(sx - 5, sy, sz - 5, sx + 5, sy, sz + 5, B.snow_bricks);
    Build.portal(bp, sx - 2, sy + 1, sz - 4, 'x', 3, 4, 'northpole');
    Build.caneLamp(bp, sx - 5, sy + 1, sz - 5, 4); Build.caneLamp(bp, sx + 5, sy + 1, sz - 5, 4);
    Build.caneLamp(bp, sx - 5, sy + 1, sz + 5, 4); Build.caneLamp(bp, sx + 5, sy + 1, sz + 5, 4);
    Build.pine(bp, sx - 4, sy + 1, sz + 2, 7, 3);
    bp.set(sx + 4, sy + 1, sz + 2, B.gift_red); bp.set(sx + 4, sy + 1, sz + 3, B.gift_green); bp.set(sx + 3, sy + 1, sz + 3, B.gift_blue);
    bp.set(sx + 4, sy + 2, sz + 3, B.gift_blue);
    gen.bp = bp;
    return {
      gen,
      arrival: { x: sx + 0.5, y: sy + 1, z: sz + 0.5, yaw: Math.PI },
      landmarks: [{ name: 'Portal to the North Pole', icon: '🌀', x: sx, z: sz - 4 }],
      props: [
        { type: 'sign', x: sx, y: sy + 7, z: sz - 4, face: 's', w: 5, h: 1, text: 'TO THE NORTH POLE', style: 'candy' },
        { type: 'sign', x: sx, y: sy + 7, z: sz - 4, face: 'n', w: 5, h: 1, text: 'TO THE NORTH POLE', style: 'candy' },
      ],
      npcs: [],
      collectibles: [
        { id: 'ww_present', name: 'A Lost Present', emoji: '🎁', x: sx + 3.5, y: sy + 2.5, z: sz + 2.5,
          desc: 'It must have fallen out of Santa\'s sleigh on the way past.' },
        { id: 'ww_snowflake', name: 'The Perfect Snowflake', emoji: '❄️', x: sx - 4.5, y: sy + 5.6, z: sz + 5.5,
          desc: 'No two are alike — but this one is the best one.' },
        { id: 'ww_mitten', name: 'A Lonely Mitten', emoji: '🧤', x: sx + 5.5, y: sy + 1.5, z: sz - 2.5,
          desc: 'Somebody out here has one cold hand.' },
      ],
    };
  },
};
