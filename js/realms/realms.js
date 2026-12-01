'use strict';
// Realm registry. Each realm supplies a terrain generator plus its signs, characters and collectibles.
//
// A realm instance looks like:
//   { gen, arrival: {x, y, z, yaw}, props: [...], npcs: [...], collectibles: [...] }
// yaw: 0 faces -z (north), Math.PI faces +z, -Math.PI/2 faces +x (east), Math.PI/2 faces -x.

const REALMS = {};
const REALM_ORDER = ['northpole', 'journey', 'newyork', 'hobbs', 'mailroom'];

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
