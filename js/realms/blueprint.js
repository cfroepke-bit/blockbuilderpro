'use strict';
// Blueprints: hand-built structures stored per chunk and stamped over generated terrain.

class Blueprint {
  constructor() { this.chunks = new Map(); }

  arr(cx, cz) {
    const k = (cx + 32768) * 65536 + (cz + 32768);
    let a = this.chunks.get(k);
    if (!a) { a = new Uint8Array(CH * CH * WH); this.chunks.set(k, a); }
    return a;
  }

  // id 0 means "force air"
  set(x, y, z, id) {
    if (y < 0 || y >= WH) return;
    this.arr(x >> 4, z >> 4)[(y * CH + (z & 15)) * CH + (x & 15)] = id + 1;
  }

  get(x, y, z) {
    const a = this.chunks.get(((x >> 4) + 32768) * 65536 + ((z >> 4) + 32768));
    if (!a || y < 0 || y >= WH) return -1;
    return a[(y * CH + (z & 15)) * CH + (x & 15)] - 1;
  }

  fill(x0, y0, z0, x1, y1, z1, id) {
    const [ax, bx] = x0 < x1 ? [x0, x1] : [x1, x0], [ay, by] = y0 < y1 ? [y0, y1] : [y1, y0], [az, bz] = z0 < z1 ? [z0, z1] : [z1, z0];
    for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) this.set(x, y, z, id);
  }

  // Four side walls only
  walls(x0, y0, z0, x1, y1, z1, id) {
    this.fill(x0, y0, z0, x1, y1, z0, id); this.fill(x0, y0, z1, x1, y1, z1, id);
    this.fill(x0, y0, z0, x0, y1, z1, id); this.fill(x1, y0, z0, x1, y1, z1, id);
  }

  // A closed room: floor, walls, ceiling, air inside
  room(x0, y0, z0, x1, y1, z1, wall, floor, ceil) {
    this.fill(x0, y0, z0, x1, y1, z1, 0);
    this.walls(x0, y0, z0, x1, y1, z1, wall);
    this.fill(x0, y0, z0, x1, y0, z1, floor === undefined ? wall : floor);
    this.fill(x0, y1, z0, x1, y1, z1, ceil === undefined ? wall : ceil);
  }

  applyTo(chunk) {
    const a = this.chunks.get((chunk.cx + 32768) * 65536 + (chunk.cz + 32768));
    if (!a) return;
    const d = chunk.data;
    for (let i = 0; i < a.length; i++) if (a[i]) d[i] = a[i] - 1;
  }
}

// ---------- Reusable builders ----------

const Build = {
  // Interior w x h; (x, y, z) is the bottom-left outer frame corner. axis 'x' = frame runs along x.
  portal(bp, x, y, z, axis, w, h, realm) {
    const frame = REALM_FRAME[realm], fill = REALM_PORTAL[realm];
    for (let i = 0; i <= w + 1; i++) for (let j = 0; j <= h + 1; j++) {
      const edge = i === 0 || i === w + 1 || j === 0 || j === h + 1;
      const px = axis === 'x' ? x + i : x, pz = axis === 'x' ? z : z + i;
      bp.set(px, y + j, pz, edge ? frame : fill);
    }
  },

  // A candy cane "tree": a striped pole with a hook at the top, curving in direction (dx, dz)
  candyCane(bp, x, y, z, h, dx, dz, id) {
    id = id || B.candy_cane_block;
    for (let i = 0; i < h; i++) bp.set(x, y + i, z, id);
    const T = y + h - 1;
    bp.set(x, T + 1, z, id);
    bp.set(x + dx, T + 2, z + dz, id);
    bp.set(x + 2 * dx, T + 2, z + 2 * dz, id);
    bp.set(x + 3 * dx, T + 1, z + 3 * dz, id);
    bp.set(x + 3 * dx, T, z + 3 * dz, id);
  },

  // A pine tree decorated with lights, ornaments and a star
  pine(bp, x, y, z, h, seed, decorated = true) {
    for (let i = 0; i < h; i++) bp.set(x, y + i, z, B.spruce_log);
    const maxR = Math.min(4, Math.max(2, h / 3));
    for (let yy = y + 2; yy <= y + h; yy++) {
      const frac = (y + h - yy) / (h - 2);
      const r = frac * maxR + ((yy - y) % 2 ? 0.4 : 0);
      const ri = Math.ceil(r);
      for (let dz = -ri; dz <= ri; dz++) for (let dx = -ri; dx <= ri; dx++) {
        if (dx === 0 && dz === 0 && yy < y + h) continue;
        if (dx * dx + dz * dz > r * r + 0.6) continue;
        let id = decorated ? B.festive_leaves : B.spruce_leaves;
        if (decorated) {
          const hv = hash3(x + dx, yy, z + dz, seed);
          const edge = dx * dx + dz * dz > (r - 1) * (r - 1);
          if (edge && hv < 0.08) id = B.ornament_red;
          else if (edge && hv < 0.13) id = B.ornament_gold;
          else if (edge && hv < 0.22) id = B.xmas_lights;
        }
        bp.set(x + dx, yy, z + dz, id);
      }
    }
    bp.set(x, y + h + 1, z, decorated ? B.star : B.spruce_leaves);
  },

  // A small decorated tree, 4 blocks tall (it fits on any floor of a building). big = a wider bottom layer.
  miniTree(bp, x, y, z, big, seed) {
    bp.set(x, y, z, B.spruce_log);
    const r = big ? 2 : 1;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > r * r + 0.6) continue;
      const edge = Math.max(Math.abs(dx), Math.abs(dz)) === r, h = hash3(x + dx, y, z + dz, seed);
      bp.set(x + dx, y + 1, z + dz, edge && h < 0.22 ? B.ornament_red : edge && h < 0.38 ? B.ornament_gold : B.festive_leaves);
    }
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) bp.set(x + dx, y + 2, z + dz, B.festive_leaves);
    bp.set(x, y + 3, z, B.tree_topper); // glows, but isn't a light source, since there are hundreds of these
  },

  lampPost(bp, x, y, z, h = 4) {
    for (let i = 0; i < h - 1; i++) bp.set(x, y + i, z, B.iron_post);
    bp.set(x, y + h - 1, z, B.lamp);
  },

  // Candy-cane striped lamp post for the North Pole
  caneLamp(bp, x, y, z, h = 4) {
    for (let i = 0; i < h - 1; i++) bp.set(x, y + i, z, B.candy_cane_block);
    bp.set(x, y + h - 1, z, B.lamp);
  },

  gumdrop(bp, x, y, z, r, id) {
    for (let dy = 0; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz + dy * dy * 1.3 <= r * r + 0.5) bp.set(x + dx, y + dy, z + dz, id);
    }
  },

  lollipop(bp, x, y, z, h, axis) {
    for (let i = 0; i < h; i++) bp.set(x, y + i, z, B.icing);
    const cy = y + h + 2;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      if (a * a + b * b > 5) continue;
      if (axis === 'x') bp.set(x + a, cy + b, z, B.swirl_candy); else bp.set(x, cy + b, z + a, B.swirl_candy);
    }
  },

  // A yellow cab, 5 long along the given axis. dir = +1/-1 for which way it faces.
  cab(bp, x, y, z, axis, dir = 1) {
    const at = (l, w, yy, id) => {
      const ax = axis === 'x' ? x + l * dir : x + w, az = axis === 'x' ? z + w : z + l * dir;
      bp.set(ax, yy, az, id);
    };
    for (let l = 0; l < 5; l++) for (let w = 0; w < 2; w++) {
      const wheel = (l === 0 || l === 4);
      at(l, w, y, wheel ? B.tire : B.taxi_yellow);
      at(l, w, y + 1, (l === 0 || l === 4) ? B.taxi_yellow : B.glass);
    }
    at(2, 0, y + 2, B.taxi_checker); at(2, 1, y + 2, B.taxi_checker);
    at(1, 0, y + 2, B.taxi_yellow); at(1, 1, y + 2, B.taxi_yellow); at(3, 0, y + 2, B.taxi_yellow); at(3, 1, y + 2, B.taxi_yellow);
    at(4, 0, y + 1, B.headlight); at(4, 1, y + 1, B.headlight);
  },

  // Santa's sleigh, 7 long along x, facing +x
  sleigh(bp, x, y, z) {
    for (let l = 0; l < 7; l++) { bp.set(x + l, y, z, B.gold_block); bp.set(x + l, y, z + 3, B.gold_block); }
    bp.set(x + 7, y + 1, z, B.gold_block); bp.set(x + 7, y + 1, z + 3, B.gold_block);
    for (let l = 1; l < 6; l++) for (let w = 0; w < 4; w++) bp.set(x + l, y + 1, z + w, B.wool_red);
    for (let l = 1; l < 6; l++) { bp.set(x + l, y + 2, z, B.wool_red); bp.set(x + l, y + 2, z + 3, B.wool_red); }
    for (let w = 0; w < 4; w++) { bp.set(x + 1, y + 2, z + w, B.wool_red); bp.set(x + 1, y + 3, z + w, B.wool_red); bp.set(x + 5, y + 2, z + w, B.gold_block); }
    for (let w = 1; w < 3; w++) { bp.set(x + 2, y + 2, z + w, B.gift_green); bp.set(x + 3, y + 2, z + w, B.gift_red); bp.set(x + 3, y + 3, z + w, B.gift_blue); }
  },

  // Simple pitched-roof cottage. Door faces +z.
  cottage(bp, x, y, z, w, d, wall, roof, opts = {}) {
    const h = opts.h || 4;
    bp.room(x, y, z, x + w - 1, y + h, z + d - 1, wall, opts.floor || B.oak_planks, wall);
    // Stepped pitched roof with the ridge running along z
    const gable = opts.gable || wall;
    for (let s = 0; ; s++) {
      const yy = y + h + s, L = x - 1 + s, R = x + w - s;
      if (L > R) break;
      if (R - L <= 1) { bp.fill(L, yy, z - 1, R, yy, z + d, roof); break; }
      bp.fill(L, yy, z - 1, L, yy, z + d, roof);
      bp.fill(R, yy, z - 1, R, yy, z + d, roof);
      bp.fill(L + 1, yy, z, R - 1, yy, z, gable);
      bp.fill(L + 1, yy, z + d - 1, R - 1, yy, z + d - 1, gable);
      if (d > 2) bp.fill(L + 1, yy, z + 1, R - 1, yy, z + d - 2, 0);
    }
    const mid = x + (w >> 1);
    bp.set(mid, y + 1, z + d - 1, 0); bp.set(mid, y + 2, z + d - 1, 0);
    if (opts.window) {
      bp.set(x + 1, y + 2, z + d - 1, opts.window); bp.set(x + w - 2, y + 2, z + d - 1, opts.window);
      bp.set(x, y + 2, z + (d >> 1), opts.window); bp.set(x + w - 1, y + 2, z + (d >> 1), opts.window);
    }
    if (opts.wreath) bp.set(mid, y + 3, z + d, B.wreath);
  },
};

// Writes features into one chunk only (used for endless, generated landmarks).
function chunkWriter(chunk) {
  const x0 = chunk.cx * CH, z0 = chunk.cz * CH, d = chunk.data;
  return {
    set(x, y, z, id) {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx >= CH || lz < 0 || lz >= CH || y < 0 || y >= WH) return;
      d[(y * CH + lz) * CH + lx] = id;
    },
    get(x, y, z) {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx >= CH || lz < 0 || lz >= CH || y < 0 || y >= WH) return -1;
      return d[(y * CH + lz) * CH + lx];
    },
  };
}

// A writer that looks like a Blueprint, so the Build helpers also work for generated features.
function chunkBP(chunk) {
  const w = chunkWriter(chunk);
  const bp = Object.create(Blueprint.prototype);
  bp.set = (x, y, z, id) => w.set(x, y, z, id);
  bp.get = (x, y, z) => w.get(x, y, z);
  return bp;
}

// Visit candidate feature sites on a grid of `cell`-sized squares that could touch this chunk.
function forCells(chunk, cell, margin, seed, fn) {
  const x0 = chunk.cx * CH, z0 = chunk.cz * CH;
  const gxa = Math.floor((x0 - margin) / cell), gxb = Math.floor((x0 + CH + margin) / cell);
  const gza = Math.floor((z0 - margin) / cell), gzb = Math.floor((z0 + CH + margin) / cell);
  for (let gz = gza; gz <= gzb; gz++) for (let gx = gxa; gx <= gxb; gx++) {
    const r1 = hash3(gx, 11, gz, seed), r2 = hash3(gx, 12, gz, seed);
    const pad = Math.min(margin, cell >> 2);
    const span = Math.max(1, cell - pad * 2);
    const tx = gx * cell + pad + Math.floor(r1 * span), tz = gz * cell + pad + Math.floor(r2 * span);
    if (tx < x0 - margin || tx > x0 + CH + margin || tz < z0 - margin || tz > z0 + CH + margin) continue;
    fn(tx, tz, hash3(gx, 13, gz, seed), hash3(gx, 14, gz, seed));
  }
}
