'use strict';
// New York City. Streets repeat every 40 blocks (10 wide street + 30 wide lot).
// Hand-built lots hold the landmarks; every other lot gets a generated building, so the city never ends.

const NY_G = 40;
const NY_LOT = 40, NY_ST = 10;
const md = (a, n) => ((a % n) + n) % n;
const NY_HAND_LOTS = new Set(['0,-2', '-1,-1', '1,-1', '1,0', '-1,0']);
const NY_PARK = { x0: -150, x1: -41, z0: -150, z1: -41 };
const nyInPark = (x, z) => x >= NY_PARK.x0 && x <= NY_PARK.x1 && z >= NY_PARK.z0 && z <= NY_PARK.z1;

// A lit window. About a quarter of them are decorated for Christmas.
function nyWindow(x, y, z, seed, lit) {
  if (hash3(x, y, z, seed) >= lit) return B.window_dark;
  const h = hash3(x, y, z, seed + 31);
  return h < 0.11 ? B.window_wreath : h < 0.19 ? B.window_tree : h < 0.26 ? B.window_candles : B.window_lit;
}

// Hollow building with window rows and a floor every 5 blocks. Roof at y1, parapet above, lights along the parapet.
function nyTower(bp, x0, z0, x1, z1, y0, y1, wall, opts = {}) {
  const lit = opts.lit === undefined ? 0.4 : opts.lit, seed = opts.seed || 7;
  for (let y = y0; y <= y1 + 1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const per = x === x0 || x === x1 || z === z0 || z === z1;
    const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
    const rel = y - y0;
    let id;
    if (y === y1 + 1) { if (!per) continue; id = wall; }
    else if (y === y1) id = B.concrete;
    else if (!per) id = rel % 5 === 0 ? (rel === 0 && opts.floor ? opts.floor : B.concrete) : 0;
    else if (rel === 0) id = wall;
    else {
      const along = (x === x0 || x === x1) ? z - z0 : x - x0, row = rel % 5;
      id = (!corner && row >= 2 && row <= 3 && along % 3 !== 0) ? nyWindow(x, y, z, seed, lit) : wall;
    }
    bp.set(x, y, z, id);
  }
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) bp.set(x, y1 + 2, z, B.string_lights);
}

// ---------- Inside the generated buildings ----------
// Every floor gets furniture (an apartment, an office or a holiday party), a ceiling lamp, and stairs up to the
// next floor. Positions are measured inside the building: u and v run from 2 to 27, and rel is the height above the street.
// Kept clear: the stairwell (u 19-23, v 3-8), the little tree in one corner, the lobby tree and the doorways in the middle of each wall.

const NY_ROOMS = ['apartment', 'apartment', 'office', 'party'];
const NY_RUGS = [B.wool_red, B.wool_blue, B.wool_purple, B.wool_lime, B.wool_orange];

function nyFurnish(bp, bx, bz, P, gx, gz, seed, here) {
  const u0 = bx + NY_ST, v0 = bz + NY_ST;
  // Only floors with a full 4 blocks of room (the top one can be shorter when the height isn't a multiple of 5)
  for (let rel = 0, f = 0; rel + 5 <= P.h; rel += 5, f++) {
    const put = (u, r, v, id) => bp.set(u0 + u, NY_G + rel + r, v0 + v, id);
    const box = (ua, va, ub, vb, ra, rb, id) => {
      for (let r = ra; r <= rb; r++) for (let v = va; v <= vb; v++) for (let u = ua; u <= ub; u++) put(u, r, v, id);
    };
    // Stairs up to the next full floor, switching sides each floor so they zigzag (never through the roof)
    if (rel + 10 <= P.h) {
      const up = f % 2 === 0, su = up ? 20 : 22;
      for (let k = 0; k < 4; k++) box(su, up ? 4 + k : 7 - k, su + 1, up ? 4 + k : 7 - k, 1, 1 + k, B.oak_planks);
      box(su, 4, su + 1, 7, 5, 5, 0); // the opening in the floor above
      // A railing on the floor above, along the open side and the far end
      box(up ? 19 : 24, 4, up ? 19 : 24, 7, 6, 6, B.iron_post);
      box(su, up ? 3 : 8, su + 1, up ? 3 : 8, 6, 6, B.iron_post);
    }
    put(14, 4, 14, B.lamp); // one light per floor, so you can see inside
    const h = hash3(gx, rel, gz, seed + 61);
    if (rel === 0) {
      // Lobby: a front desk, benches and plants, leaving the doorways and the way to the stairs open
      box(23, 21, 26, 21, 1, 1, B.marble); box(26, 22, 26, 24, 1, 1, B.marble);
      put(24, 2, 21, B.window_dark); put(25, 1, 23, B.wool_black);
      for (const v of [18, 22]) box(3, v, 5, v, 1, 1, B.spruce_planks);
      for (const [u, v] of [[11, 2], [17, 2], [2, 11], [2, 17], [11, 27], [17, 27]]) { put(u, 1, v, B.oak_log); put(u, 2, v, B.festive_leaves); }
      box(10, 10, 18, 18, 0, 0, B.red_carpet);
      continue;
    }
    const kind = NY_ROOMS[Math.floor(h * NY_ROOMS.length)];
    if (kind === 'apartment') {
      // Living room: rug, sofa, coffee table and TV
      box(5, 12, 11, 17, 0, 0, NY_RUGS[Math.floor(h * 97) % NY_RUGS.length]);
      box(6, 18, 10, 18, 1, 1, B.wool_red); box(6, 19, 10, 19, 1, 2, B.wool_red);
      box(7, 15, 9, 15, 1, 1, B.spruce_planks);
      box(7, 10, 9, 10, 1, 1, B.steel); box(7, 10, 9, 10, 2, 2, B.window_dark);
      box(2, 10, 2, 14, 1, 3, B.bookshelf);
      // Kitchen and dining table
      box(12, 26, 18, 26, 1, 1, B.marble); put(15, 1, 26, B.iron_block); box(19, 26, 19, 26, 1, 2, B.steel);
      box(14, 20, 16, 21, 1, 1, B.oak_planks);
      for (const [u, v] of [[13, 20], [13, 21], [17, 20], [17, 21]]) put(u, 1, v, B.spruce_planks);
      // Bedrooms: real beds you can sleep in, with a nightstand
      for (const v of [12, 17]) { box(25, v, 26, v + 1, 1, 1, B.bed); put(26, 1, v + 2, B.oak_planks); }
      box(2, 20, 7, 20, 4, 4, B.string_lights);
    } else if (kind === 'office') {
      // Rows of desks, each with a screen and a chair
      for (const v of [11, 15, 19, 23]) for (const u of [3, 7, 11]) {
        box(u, v, u + 1, v, 1, 1, B.oak_planks); put(u, 2, v, B.window_dark); put(u, 1, v + 1, B.wool_black);
      }
      // A meeting table, filing shelves, a water cooler and plants
      box(17, 13, 19, 17, 1, 1, B.spruce_planks);
      for (let v = 13; v <= 17; v += 2) { put(16, 1, v, B.wool_black); put(20, 1, v, B.wool_black); }
      box(26, 11, 26, 18, 1, 2, B.bookshelf);
      put(14, 1, 26, B.iron_block); put(14, 2, 26, B.glass);
      for (const [u, v] of [[2, 9], [24, 26], [26, 21]]) { put(u, 1, v, B.oak_log); put(u, 2, v, B.festive_leaves); }
    } else {
      // A holiday party: long tables of cookies, piles of presents and a bigger tree
      for (const v of [11, 16]) { box(4, v, 14, v, 1, 1, B.oak_planks); for (let u = 4; u <= 14; u += 3) put(u, 2, v, B.cookie); }
      box(4, 21, 14, 23, 0, 0, B.red_carpet);
      Build.miniTree(bp, u0 + 18, NY_G + rel + 1, v0 + 20, true, seed);
      for (const [u, v, id] of [[21, 20, B.gift_red], [18, 23, B.gift_green], [21, 22, B.gift_blue], [15, 20, B.gift_red]]) put(u, 1, v, id);
      box(2, 11, 2, 18, 4, 4, B.string_lights); box(27, 11, 27, 18, 4, 4, B.string_lights);
      put(10, 3, 2, B.wreath); put(18, 3, 27, B.wreath);
    }
  }
}

class NewYorkGen extends RealmGen {
  constructor(seed) { super(seed, 0x33cc99); this.lots = new Map(); }

  lot(lx, lz) {
    const k = lx + ',' + lz;
    let P = this.lots.get(k);
    if (P) return P;
    const s = this.seed, r = i => hash3(lx, i, lz, s);
    const walls = [B.brownstone, B.limestone, B.dark_brick, B.concrete, B.bricks, B.limestone];
    P = {
      hand: NY_HAND_LOTS.has(k) || (lx >= -4 && lx <= -2 && lz >= -4 && lz <= -2),
      plaza: r(1) < 0.08,
      h: 12 + Math.floor(Math.pow(r(2), 1.6) * 62),
      wall: walls[Math.floor(r(3) * walls.length)],
      glassy: r(4) < 0.15,
      lit: 0.2 + r(5) * 0.35,
      tower: r(6) < 0.45,
      awning: r(7) < 0.4,
    };
    this.lots.set(k, P);
    return P;
  }

  terrain(chunk) {
    const d = chunk.data, x0 = chunk.cx * CH, z0 = chunk.cz * CH, seed = this.seed;
    const at = (lx, y, lz) => (y * CH + lz) * CH + lx;
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      const x = x0 + lx, z = z0 + lz, mx = md(x, NY_LOT), mz = md(z, NY_LOT);
      if (nyInPark(x, z)) { this.column(d, lx, lz, NY_G, [B.snowy_grass, B.dirt, B.dirt], 0, null); continue; }
      const side = v => v <= 1 || v >= 8;
      let top;
      if (mx < NY_ST && mz < NY_ST) top = (side(mx) && side(mz)) ? B.sidewalk : B.asphalt;
      else if (mx < NY_ST) top = side(mx) ? B.sidewalk : (mx === 4 || mx === 5) ? B.road_line : B.asphalt;
      else if (mz < NY_ST) top = side(mz) ? B.sidewalk : (mz === 4 || mz === 5) ? B.road_line_x : B.asphalt;
      else top = B.concrete;
      this.column(d, lx, lz, NY_G, [top, B.concrete, B.concrete], 0, null);

      // Street lamps along the sidewalks (glow only, so the city stays fast)
      if ((mx === 1 && md(z, 20) === 15 && mz >= NY_ST) || (mz === 1 && md(x, 20) === 15 && mx >= NY_ST)) {
        for (let y = NY_G + 1; y <= NY_G + 3; y++) d[at(lx, y, lz)] = B.candy_cane_block;
        d[at(lx, NY_G + 4, lz)] = B.street_lamp;
      } else if (top === B.sidewalk && hash3(x, 5, z, seed) < 0.015) d[at(lx, NY_G + 1, lz)] = B.snow;

      if (mx < NY_ST || mz < NY_ST) continue;
      const P = this.lot(Math.floor(x / NY_LOT), Math.floor(z / NY_LOT));
      if (P.hand) continue;
      const u = mx - NY_ST, v = mz - NY_ST; // 0..29 inside the lot
      if (P.plaza) { d[at(lx, NY_G, lz)] = (u >= 2 && u <= 27 && v >= 2 && v <= 27) ? B.snowy_grass : B.sidewalk; continue; }
      if (u < 1 || u > 28 || v < 1 || v > 28) { d[at(lx, NY_G, lz)] = B.sidewalk; continue; }
      const topY = NY_G + P.h;
      const per = u === 1 || u === 28 || v === 1 || v === 28;
      const corner = (u === 1 || u === 28) && (v === 1 || v === 28);
      const along = (u === 1 || u === 28) ? v : u;
      for (let y = NY_G; y <= topY + 2; y++) {
        const rel = y - NY_G;
        let id = 0;
        if (y === topY + 1) id = per ? P.wall : 0;
        else if (y === topY + 2) id = per ? B.string_lights : 0;
        else if (y === topY) id = B.concrete;
        else if (!per) id = rel % 5 === 0 ? B.concrete : 0;
        else if (rel === 0 || corner) id = P.wall;
        else if (rel <= 4) {
          if (along >= 13 && along <= 15 && rel <= 2) id = 0;
          else if (along === 14 && rel === 3) id = B.window_wreath;
          else if (rel <= 3 && along % 6 >= 1 && along % 6 <= 4) id = B.glass;
          else if (rel === 4 && P.awning) id = B.awning;
          else id = P.wall;
        } else if (P.glassy) id = B.sky_glass;
        else {
          const row = rel % 5;
          id = (row >= 2 && row <= 3 && along % 3 !== 0) ? nyWindow(x, y, z, seed, P.lit) : P.wall;
        }
        d[at(lx, y, lz)] = id;
      }
      // Rooftop water tower
      if (P.tower && u >= 19 && u <= 23 && v >= 19 && v <= 23) {
        const dx = u - 21, dz = v - 21;
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) for (let y = topY + 1; y <= topY + 3; y++) d[at(lx, y, lz)] = B.spruce_log;
        if (dx * dx + dz * dz <= 4.5) for (let y = topY + 4; y <= topY + 8; y++) d[at(lx, y, lz)] = B.spruce_planks;
        if (dx * dx + dz * dz <= 2) d[at(lx, topY + 9, lz)] = B.spruce_planks;
        if (dx === 0 && dz === 0) d[at(lx, topY + 10, lz)] = B.spruce_planks;
      }
    }
  }

  features(chunk) {
    const bp = chunkBP(chunk), seed = this.seed;
    const x0 = chunk.cx * CH, z0 = chunk.cz * CH;
    // Only build decorations that reach into this chunk (r = how far they spread from (x, z))
    const here = (x, z, r) => x + r >= x0 && x - r < x0 + CH && z + r >= z0 && z - r < z0 + CH;
    for (let gz = Math.floor((z0 - 30) / NY_LOT); gz <= Math.floor((z0 + 46) / NY_LOT); gz++)
      for (let gx = Math.floor((x0 - 30) / NY_LOT); gx <= Math.floor((x0 + 46) / NY_LOT); gx++) {
        const P = this.lot(gx, gz), bx = gx * NY_LOT, bz = gz * NY_LOT;
        if (P.plaza && !P.hand) Build.pine(bp, bx + 25, NY_G + 1, bz + 25, 9, seed, true);
        if (!P.hand && !P.plaza && !nyInPark(bx + 25, bz + 25)) {
          // A tree with presents in the lobby, and a little tree on every floor above it
          const tx = bx + NY_ST + 6, tz = bz + NY_ST + 6;
          if (here(tx, tz, 3)) {
            Build.miniTree(bp, tx, NY_G + 1, tz, true, seed);
            for (const [dx, dz, id] of [[3, 0, B.gift_red], [0, 3, B.gift_green], [3, 2, B.gift_blue]]) bp.set(tx + dx, NY_G + 1, tz + dz, id);
            bp.set(tx + 2, NY_G + 5, tz + 2, B.lamp); // one light in the ceiling, so the tree can be seen
          }
          if (here(bx + NY_ST + 14.5, bz + NY_ST + 14.5, 14)) nyFurnish(bp, bx, bz, P, gx, gz, seed, here);
          if (here(bx + NY_ST + 14.5, bz + NY_ST + 14.5, 13)) for (let rel = 5; rel + 5 <= P.h; rel += 5) { // a full floor, so the tree stays under the roof
            const corner = Math.floor(hash3(gx, rel, gz, seed + 7) * 4);
            const fx = bx + NY_ST + (corner & 1 ? 26 : 3), fz = bz + NY_ST + (corner & 2 ? 26 : 3);
            if (here(fx, fz, 1)) Build.miniTree(bp, fx, NY_G + rel + 1, fz, false, seed);
          }
        }
        // Strings of lights across the streets, between two ordinary buildings
        const plain = (lx, lz) => { const Q = this.lot(lx, lz); return !Q.hand && !Q.plaza && !nyInPark(lx * NY_LOT + 20, lz * NY_LOT + 20); };
        if (here(bx + 4.5, bz + NY_ST + 14, 6) && plain(gx, gz) && plain(gx - 1, gz)) for (let x = bx - 1; x <= bx + NY_ST; x++) bp.set(x, NY_G + 9 - (x > bx + 1 && x < bx + 8 ? 1 : 0), bz + NY_ST + 14, B.string_lights);
        if (here(bx + NY_ST + 14, bz + 4.5, 6) && plain(gx, gz) && plain(gx, gz - 1)) for (let z = bz - 1; z <= bz + NY_ST; z++) bp.set(bx + NY_ST + 14, NY_G + 9 - (z > bz + 1 && z < bz + 8 ? 1 : 0), z, B.string_lights);
        // Parked yellow cabs
        const h1 = hash3(gx, 21, gz, seed), h2 = hash3(gx, 22, gz, seed);
        const az = bz + 12 + Math.floor(h2 * 14);
        if (h1 < 0.5 && !nyInPark(bx + 2, az)) Build.cab(bp, bx + 2, NY_G + 1, az, 'z', 1);
        const sx = bx + 12 + Math.floor(h1 * 14);
        if (h2 < 0.45 && !nyInPark(sx, bz + 6)) Build.cab(bp, sx, NY_G + 1, bz + 6, 'x', 1);
      }
  }
}

function buildNewYork(bp, seed) {
  const G = NY_G, Y = G + 1;
  const rng = mulberry32(seed + 404);

  // ================= Central Park =================
  const { x0: PX0, x1: PX1, z0: PZ0, z1: PZ1 } = NY_PARK;
  const snowPath = (a, b, c, d) => bp.fill(a, G, b, c, G, d, B.packed_snow);
  snowPath(-144, -144, -142, -47); snowPath(-49, -144, -47, -47); snowPath(-144, -144, -47, -142); snowPath(-144, -49, -47, -47);
  snowPath(-97, PZ0, -95, PZ1); snowPath(PX0, -97, PX1, -95);
  // Frozen pond
  for (let z = -134; z <= -106; z++) for (let x = -134; x <= -106; x++) {
    const r = Math.hypot(x + 120, z + 120);
    if (r > 13) continue;
    bp.set(x, G - 4, z, B.sand);
    for (let y = G - 3; y <= G; y++) bp.set(x, y, z, y === G ? B.ice : B.water);
  }
  // Portal grove
  bp.fill(-60, G, -78, -44, G, -46, B.packed_snow);
  Build.portal(bp, -56, G, -74, 'z', 3, 4, 'northpole');
  Build.portal(bp, -56, G, -64, 'z', 3, 4, 'journey');
  // Santa's sleigh crash site
  Build.sleigh(bp, -112, Y, -66);
  for (const [x, z, id] of [[-104, -63, B.gift_red], [-103, -68, B.gift_green], [-106, -70, B.gift_blue], [-101, -65, B.gift_red], [-115, -60, B.gift_green]]) bp.set(x, Y, z, id);
  for (let k = 0; k < 10; k++) bp.set(-110 + Math.floor(rng() * 12), Y, -72 + Math.floor(rng() * 12), B.snow);
  // Lamps and benches along the cross paths
  for (let t = PX0 + 8; t <= PX1 - 6; t += 14) {
    Build.lampPost(bp, t, Y, -93, 4); bp.fill(t + 1, Y, -93, t + 3, Y, -93, B.oak_planks);
    Build.lampPost(bp, -93, Y, t, 4);
  }
  // Winter trees: bare oaks and snowy spruces
  const avoid = (x, z) => Math.abs(x + 96) < 4 || Math.abs(z + 96) < 4 || Math.hypot(x + 120, z + 120) < 16 ||
    (x > -64 && z > -82) || (x > -118 && x < -98 && z > -75 && z < -56) || x < -145 || x > -46 || z < -145 || z > -46 ||
    (Math.abs(x + 143) < 3) || (Math.abs(x + 48) < 3) || (Math.abs(z + 143) < 3) || (Math.abs(z + 48) < 3);
  for (let gx = PX0 + 4; gx <= PX1 - 4; gx += 8) for (let gz = PZ0 + 4; gz <= PZ1 - 4; gz += 8) {
    const x = gx + Math.floor(rng() * 5) - 2, z = gz + Math.floor(rng() * 5) - 2;
    if (avoid(x, z)) continue;
    const t = rng();
    if (t < 0.6) {
      const h = 4 + Math.floor(rng() * 3);
      for (let y = 0; y < h; y++) bp.set(x, Y + y, z, B.oak_log);
      const top = Y + h - 1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        bp.set(x + dx, top, z + dz, B.oak_log); bp.set(x + 2 * dx, top + 1, z + 2 * dz, B.oak_log);
        if (rng() < 0.6) bp.set(x + 2 * dx, top + 2, z + 2 * dz, B.snow);
      }
      bp.set(x, top + 1, z, B.oak_log); bp.set(x, top + 2, z, B.snow);
    } else if (t < 0.85) Build.pine(bp, x, Y, z, 6 + Math.floor(rng() * 4), seed, false);
  }
  for (let y = Y; y <= Y + 2; y++) bp.set(-42, y, -42, B.iron_post);

  // ================= Rockefeller Center rink and tree (lot 0,-2) =================
  bp.fill(10, G, -70, 39, G, -41, B.limestone);
  bp.fill(13, G - 3, -65, 36, G, -49, B.limestone);
  bp.fill(14, G - 2, -64, 35, G, -50, 0);
  bp.fill(14, G - 3, -64, 35, G - 3, -50, B.rink_ice);
  bp.fill(23, G - 2, -49, 26, G, -49, 0); bp.fill(23, G - 2, -49, 26, G - 1, -49, B.limestone);
  bp.fill(23, G - 2, -50, 26, G - 1, -50, B.limestone); bp.fill(23, G - 2, -51, 26, G - 2, -51, B.limestone);
  for (let x = 13; x <= 36; x++) { if (x < 23 || x > 26) bp.set(x, Y, -49, B.glass); bp.set(x, Y, -65, B.glass); }
  for (let z = -65; z <= -49; z++) { bp.set(13, Y, z, B.glass); bp.set(36, Y, z, B.glass); }
  // Golden statue: a flying figure inside a great golden ring
  bp.fill(20, Y, -70, 29, Y + 1, -67, B.limestone);
  for (let x = 18; x <= 31; x++) for (let yy = Y + 2; yy <= Y + 13; yy++) {
    const d = Math.hypot(x + 0.5 - 24.5, yy + 0.5 - (Y + 8));
    if (d > 3.7 && d < 4.8) bp.set(x, yy, -69, B.gold_block);
  }
  for (const [x, dy] of [[21, 5], [22, 5], [22, 6], [23, 6], [24, 7], [25, 7], [25, 8], [26, 8], [27, 9], [24, 8], [24, 9], [24, 10], [28, 9]])
    bp.set(x, Y + dy, -68, B.gold_block);
  // Flags and the giant tree
  const flagCols = [B.wool_red, B.wool_blue, B.wool_yellow, B.wool_lime, B.wool_white, B.wool_orange, B.wool_purple];
  let fi = 0;
  for (let x = 11; x <= 38; x += 3) {
    if (x >= 20 && x <= 29) continue;
    for (let y = Y; y <= Y + 4; y++) bp.set(x, y, -70, B.iron_post);
    bp.fill(x + 1, Y + 3, -70, x + 1, Y + 4, -70, flagCols[fi++ % flagCols.length]);
    bp.set(x, Y + 5, -70, B.string_lights);
  }
  for (let x = 13; x <= 36; x++) if (x < 23 || x > 26) bp.set(x, Y + 1, -49, B.string_lights);
  Build.pine(bp, 31, Y, -45, 18, seed, true);
  for (let y = Y; y <= Y + 2; y++) bp.set(18, y, -42, B.iron_post);

  // Hot cocoa stand beside the rink stairs, with its counter facing them (+x)
  bp.fill(14, Y, -47, 18, Y + 3, -44, 0);
  bp.fill(14, Y, -47, 14, Y + 2, -44, B.spruce_planks);
  for (const z of [-47, -44]) bp.fill(14, Y, z, 18, Y + 2, z, B.spruce_planks);
  bp.fill(18, Y, -46, 18, Y, -45, B.oak_planks);
  bp.fill(14, Y + 3, -47, 19, Y + 3, -44, B.awning);
  bp.fill(19, Y + 4, -47, 19, Y + 4, -44, B.spruce_planks); // holds the sign, level with the front of the awning
  bp.set(15, Y + 2, -46, B.lamp);
  bp.set(15, Y, -45, B.chocolate); bp.set(15, Y + 1, -45, B.marshmallow);

  // ================= Gimbels department store (lot -1,-1) =================
  nyTower(bp, -29, -29, -2, -2, G, 60, B.limestone, { lit: 0.6, floor: B.red_carpet });
  bp.fill(-18, Y, -2, -13, Y + 2, -2, 0);
  bp.fill(-28, Y + 3, -1, -3, Y + 3, -1, B.awning);
  bp.fill(-28, Y + 2, -1, -3, Y + 2, -1, B.string_lights);
  bp.fill(-26, G, -27, -5, G, -8, B.snow);
  bp.fill(-16, G, -22, -14, G, -3, B.red_carpet);
  // Santa's throne
  bp.fill(-16, Y, -24, -14, Y, -24, B.gold_block);
  bp.fill(-16, Y + 1, -25, -14, Y + 2, -25, B.wool_red);
  bp.set(-16, Y + 1, -24, B.gold_block); bp.set(-14, Y + 1, -24, B.gold_block);
  for (const [x, z, dx] of [[-22, -12, 1], [-8, -12, -1], [-22, -20, 1], [-8, -20, -1]]) Build.candyCane(bp, x, Y, z, 2, dx, 0);
  Build.cottage(bp, -27, G, -27, 5, 5, B.gingerbread_bricks, B.icing, { h: 2 });
  Build.pine(bp, -6, Y, -25, 3, seed, true);
  for (const [x, z, id] of [[-8, -25, B.gift_red], [-4, -24, B.gift_green], [-7, -22, B.gift_blue], [-5, -27, B.gift_red]]) bp.set(x, Y, z, id);
  // Buddy's paper snowflakes, hung all over the store overnight
  for (let k = 0; k < 45; k++) {
    const x = -27 + Math.floor(rng() * 24), z = -27 + Math.floor(rng() * 24);
    if (bp.get(x, Y + 3, z) === 0) bp.set(x, Y + 3, z, B.paper_snowflake);
  }
  // Ceiling lights
  for (let x = -25; x <= -7; x += 6) for (let z = -25; z <= -7; z += 6) { bp.set(x, G + 5, z, B.lamp); bp.set(x, G + 10, z, B.lamp); }
  // Stairs up to the toy department
  for (let k = 0; k < 4; k++) bp.fill(-4, Y, -6 - k, -3, Y + k, -6 - k, B.oak_planks);
  bp.fill(-4, G + 5, -9, -3, G + 5, -6, 0);
  for (let x = -26; x <= -8; x += 4) for (let z = -26; z <= -14; z++) {
    bp.set(x, G + 6, z, z % 2 ? B.cardboard : B.gift_red);
    bp.set(x, G + 7, z, z % 3 ? B.gift_blue : B.gift_green);
  }
  bp.fill(-26, G + 6, -8, -20, G + 6, -8, B.workbench);

  // ================= World's Best Cup of Coffee (lot 1,-1) =================
  bp.room(52, G, -12, 66, G + 5, -1, B.dark_brick, B.taxi_checker, B.dark_brick);
  bp.fill(53, Y, -1, 65, Y + 2, -1, B.glass);
  bp.fill(58, Y, -1, 59, Y + 1, -1, 0);
  bp.fill(52, Y + 3, 0, 66, Y + 3, 0, B.awning);
  bp.fill(54, G + 6, -1, 64, G + 8, -1, B.dark_brick);
  bp.fill(53, G + 5, -1, 53, G + 9, -1, B.neon_red); bp.fill(65, G + 5, -1, 65, G + 9, -1, B.neon_red);
  bp.fill(53, G + 9, -1, 65, G + 9, -1, B.neon_red);
  bp.fill(54, Y, -9, 63, Y, -9, B.marble);
  bp.fill(55, Y, -11, 55, Y + 1, -11, B.iron_block);
  for (const x of [55, 57, 59, 61]) bp.set(x, Y, -7, B.iron_post);
  for (const z of [-7, -4]) { bp.set(65, Y, z, B.wool_red); bp.set(64, Y, z, B.oak_planks); }
  for (let x = 54; x <= 64; x += 5) bp.set(x, Y + 3, -6, B.lamp);
  bp.fill(58, Y + 2, -1, 59, Y + 2, -1, B.wreath);
  bp.fill(53, Y + 3, -2, 65, Y + 3, -2, B.string_lights);
  Build.miniTree(bp, 54, Y, -3, false, seed);
  nyTower(bp, 68, -29, 78, -2, G, 55, B.brownstone, { lit: 0.45 });
  nyTower(bp, 51, -29, 66, -15, G, 60, B.dark_brick, { lit: 0.35 });

  // ================= Empire State Building (lot 1,0) =================
  nyTower(bp, 51, 11, 78, 38, G, 60, B.limestone, { lit: 0.5, floor: B.marble });
  nyTower(bp, 54, 14, 75, 35, 60, 80, B.limestone, { lit: 0.45 });
  nyTower(bp, 57, 17, 72, 32, 80, 100, B.limestone, { lit: 0.45 });
  nyTower(bp, 60, 20, 69, 29, 100, 112, B.limestone, { lit: 0.5 });
  bp.fill(64, 113, 24, 65, 122, 25, B.steel);
  for (let y = 123; y <= 126; y++) bp.set(64, y, 24, B.iron_post);
  bp.fill(63, Y, 11, 66, Y + 2, 11, 0);
  for (const [x, z] of [[56, 16], [73, 16], [56, 33], [73, 33]]) bp.fill(x, Y, z, x, Y + 3, z, B.gold_block);
  // Elevators, and the button panel Buddy lit up like a Christmas tree
  bp.fill(59, Y, 37, 60, Y + 2, 37, B.steel); bp.fill(69, Y, 37, 70, Y + 2, 37, B.steel);
  bp.fill(64, Y, 37, 65, Y, 37, B.window_lit); bp.fill(62, Y + 1, 37, 67, Y + 1, 37, B.window_lit);
  bp.fill(63, Y + 2, 37, 66, Y + 2, 37, B.window_lit); bp.fill(64, Y + 3, 37, 65, Y + 3, 37, B.window_lit);
  for (let x = 55; x <= 75; x += 7) for (let z = 15; z <= 35; z += 7) { bp.set(x, G + 5, z, B.lamp); bp.set(x, G + 10, z, B.lamp); }
  Build.miniTree(bp, 60, Y, 24, true, seed);
  for (const [x, z, id] of [[63, 24, B.gift_red], [60, 27, B.gift_green], [57, 23, B.gift_blue], [62, 21, B.gift_red]]) bp.set(x, Y, z, id);
  bp.fill(63, Y + 3, 11, 66, Y + 3, 11, B.string_lights);
  // Mailroom
  bp.walls(70, Y, 28, 77, Y + 3, 36, B.concrete);
  bp.fill(71, Y, 29, 76, Y + 3, 35, B.concrete);
  bp.set(73, Y, 28, B.door); bp.set(73, Y + 1, 28, B.door_top); // walk in: down to the mailroom
  bp.set(74, Y, 27, B.mail_cart);
  // Stairs to Greenway Press
  for (let k = 0; k < 4; k++) bp.fill(52, Y, 13 + k, 53, Y + k, 13 + k, B.marble);
  bp.fill(52, G + 5, 13, 53, G + 5, 16, 0);
  // Greenway Press office (second floor)
  const F2 = G + 6;
  bp.fill(56, F2, 17, 59, F2, 17, B.oak_planks); bp.set(57, F2 + 1, 17, B.window_dark);
  bp.walls(66, F2, 26, 77, F2 + 3, 37, B.glass);
  bp.fill(70, F2, 26, 71, F2 + 1, 26, 0);
  bp.fill(70, F2, 33, 73, F2, 33, B.oak_planks); bp.set(71, F2, 34, B.wool_red);
  bp.fill(76, F2, 30, 76, F2 + 2, 36, B.bookshelf);
  bp.walls(52, F2, 28, 62, F2 + 3, 37, B.glass);
  bp.fill(57, F2, 28, 58, F2 + 1, 28, 0);
  bp.fill(54, F2, 32, 60, F2, 33, B.oak_planks);

  // ================= The Hobbs family brownstones (lot -1,0) =================
  for (const [x0, lit, wall] of [[-29, 0.5, B.brownstone], [-20, 0.75, B.limestone], [-11, 0.4, B.brownstone]]) {
    nyTower(bp, x0, 11, x0 + 8, 26, G, 55, wall, { lit });
    if (x0 !== -20) bp.fill(x0 + 4, Y, 11, x0 + 4, Y + 1, 11, 0);
    bp.set(x0 + 4, Y + 2, 10, B.wreath);
  }
  // The Hobbs' building: a front door with steps, an awning and lamps either side
  bp.fill(-17, Y, 11, -15, Y + 2, 11, B.oak_planks);
  bp.set(-16, Y, 11, B.door); bp.set(-16, Y + 1, 11, B.door_top);
  bp.fill(-18, Y + 3, 9, -14, Y + 3, 10, B.awning);
  bp.fill(-18, Y + 4, 9, -14, Y + 4, 9, B.string_lights);
  bp.set(-18, Y, 10, B.iron_post); bp.set(-18, Y + 1, 10, B.lamp); bp.set(-14, Y, 10, B.iron_post); bp.set(-14, Y + 1, 10, B.lamp);
  bp.fill(-29, G, 28, -2, G, 38, B.snowy_grass);
  Build.pine(bp, -15, Y, 33, 8, seed, true);
  // Street signs at 5th Ave & 34th St
  for (let y = Y; y <= Y + 3; y++) bp.set(9, y, 9, B.iron_post);
}

REALMS.newyork = {
  id: 'newyork',
  name: 'New York City',
  sky: { snow: true, aurora: false },
  create(seed) {
    const gen = new NewYorkGen(seed);
    buildNewYork(gen.bp, gen.seed);
    const G = NY_G, Y = G + 1, F2 = G + 6;
    const ny = (name, x, y, z, look, lines, wander = 3) => ({ name, kind: 'human', x, y, z, wander, look, lines });
    return {
      gen,
      arrival: { x: -50.5, y: Y, z: -62.5, yaw: -Math.PI / 2 },
      doors: [
        { x: -16, y: Y, z: 11, to: 'hobbs', name: 'the Hobbs apartment', arrive: { x: -15.5, y: G + 21, z: 13.5, yaw: Math.PI } },
        { x: 73, y: Y, z: 28, to: 'mailroom', name: 'the mailroom', arrive: { x: 16.5, y: 41, z: 20.4, yaw: 0 } },
      ],
      landmarks: [
        { name: 'Portals', icon: '🌀', x: -56, z: -62 },
        { name: 'Central Park', icon: '🌳', x: -96, z: -96 },
        { name: "Santa's Sleigh Crash", icon: '🛷', x: -108, z: -64 },
        { name: 'Rockefeller Center Rink', icon: '⛸️', x: 24, z: -57 },
        { name: 'Hot Cocoa Stand', icon: '☕', x: 21, z: -45 },
        { name: 'Gimbels & Santaland', icon: '🛍️', x: -15, z: -15 },
        { name: "World's Best Cup of Coffee", icon: '☕', x: 59, z: -6 },
        { name: 'Empire State Building', icon: '🏙️', x: 64, z: 25 },
        { name: 'Hobbs Apartment (door)', icon: '🏠', x: -16, z: 11 },
        { name: 'Mailroom (door)', icon: '✉️', x: 73, z: 28 },
      ],
      props: [
        { type: 'sign', x: -56, y: G + 6, z: -72, face: 'e', w: 5, h: 1, text: 'TO THE NORTH POLE', style: 'candy' },
        { type: 'sign', x: -56, y: G + 6, z: -62, face: 'e', w: 5, h: 1, text: 'TO THE CANDY CANE FOREST', style: 'candy' },
        { type: 'sign', x: -42, y: Y + 2, z: -42, face: 'e', w: 5, h: 1, text: 'CENTRAL PARK', style: 'street' },
        { type: 'sign', x: 18, y: Y + 2, z: -42, face: 's', w: 8, h: 1, text: 'ROCKEFELLER CENTER', style: 'gold' },
        { type: 'sign', x: 19, y: Y + 4, z: -45.5, face: 'e', w: 4, h: 1, text: 'HOT COCOA', style: 'candy' },
        { type: 'sign', x: -15, y: G + 12, z: -2, face: 's', w: 14, h: 3, text: 'GIMBELS', style: 'marquee' },
        { type: 'sign', x: -15, y: Y + 3, z: -26, face: 's', w: 6, h: 1, text: 'SANTALAND', style: 'candy' },
        { type: 'sign', x: 59, y: G + 7, z: -1, face: 's', w: 10, h: 3, text: "WORLD'S BEST\nCUP OF COFFEE", style: 'neon' },
        { type: 'sign', x: 64, y: G + 6, z: 11, face: 'n', w: 12, h: 1, text: 'EMPIRE STATE BUILDING', style: 'gold' },
        { type: 'sign', x: 71, y: F2 + 2, z: 26, face: 'n', w: 6, h: 1, text: 'GREENWAY PRESS', style: 'plain' },
        { type: 'sign', x: 73, y: Y + 2, z: 28, face: 'n', w: 4, h: 1, text: 'MAILROOM ↓', style: 'plain' },
        { type: 'sign', x: -16, y: Y + 5, z: 11, face: 'n', w: 5, h: 1, text: 'THE HOBBS', style: 'gold' },
        { type: 'sign', x: 9, y: Y + 3, z: 9, face: 'e', w: 3, h: 1, text: '5TH AVE', style: 'street' },
        { type: 'sign', x: 9, y: Y + 3, z: 9, face: 's', w: 3, h: 1, text: 'W 34TH ST', style: 'street' },
      ],
      npcs: [
        ny('Walter Hobbs', 72, F2, 30, { shirt: 'suit', hair: 'gray' }, [
          'Who are you? How did you get in here?',
          "I'm busy. I've got a children's book due by Christmas Eve.",
          "This is Greenway Press. We publish children's books — we don't believe in them.",
          '...You really think you\'re my son?',
        ], 2),
        ny('Deb', 58, F2, 19, { shirt: 'pink', hair: 'brown', long: true }, [
          'Mr. Hobbs is in a meeting.',
          'Oh! Are you from the Christmas party? Nice outfit.',
          "You can wait here. He'll be out... eventually.",
        ], 1),
        ny('Miles Finch', 56, F2, 30, { shirt: 'black', hair: 'brown', beard: true, height: 1.25 }, [
          "I'm Miles Finch. I've got twenty minutes, so let's make this quick.",
          'Did he just call me an elf?',
          "I've got a great idea for a children's book. It's going to be a best seller.",
        ], 2),
        ny('Doorman', -12, Y, 8, { shirt: 'suit', hair: 'gray' }, [
          'Evening! The Hobbs family? Right through the front door, top floor.',
          'Mrs. Hobbs is making spaghetti tonight. Smells great.',
        ], 1),
        ny('Security Guard', 70, Y, 25, { shirt: 'blue', hair: 'black' }, [
          'The mailroom is down through that door.',
          "You're the new guy? They could use help sorting letters down there.",
        ], 1),
        ny('Jovie', 24, G - 2, -57, { shirt: 'elf', hair: 'blonde', long: true, hat: 'elf' }, [
          "Oh, hey. You're the new elf from Gimbels.",
          "I've never been much of a singer... at least not in front of people.",
          "Ice skating? Sure. Don't let go of the railing.",
          'This is actually... really nice, Buddy.',
        ], 5),
        ny('Skater', 18, G - 2, -55, { shirt: 'blue', hair: 'black' }, ['Whee! Merry Christmas!'], 5),
        ny('Skater', 30, G - 2, -60, { shirt: 'orange', hair: 'red', long: true }, ['Look at the size of that tree!'], 5),
        ny('Gimbels Manager', -10, Y, -8, { shirt: 'suit', hair: 'black' }, [
          'Santa is coming tomorrow! Everything has to be perfect!',
          "You're an elf? Then get back to Santaland and get to work!",
          'Who hung all these paper snowflakes?! ...Actually, they look great.',
        ]),
        ny('Gimbels Santa', -14.5, Y + 1, -23.5, { shirt: 'santa', hair: 'gray', beard: true }, [
          'Ho ho ho... what do you want, kid?',
          '(He smells like beef and cheese. He doesn\'t smell like Santa...)',
          'Next!',
        ], 0),
        ny('Gimbels Elf', -20, Y, -16, { shirt: 'elf', hair: 'brown', hat: 'elf' }, ["Santaland is the best part of the store.", 'Have you seen the gingerbread house?']),
        ny('Gimbels Elf', -9, Y, -17, { shirt: 'elf', hair: 'black', hat: 'elf' }, ['Smile! The customers are watching.', 'The toy department is upstairs.']),
        ny('Coffee Shop Worker', 60.5, Y, -10.5, { shirt: 'white', hair: 'brown' }, [
          'Welcome in! Yes, it really is the world\'s best cup of coffee.',
          'You want to congratulate us? ...Sure, thanks, buddy.',
        ], 1),
        ny('Park Ranger', -96, Y, -66, { shirt: 'ranger', hair: 'brown', hat: 'ranger' }, [
          'The Central Park Rangers are on patrol!',
          'Did you see something fly over the park just now?',
        ], 6),
        ny('Park Ranger', -90, Y, -72, { shirt: 'ranger', hair: 'black', hat: 'ranger' }, [
          'Stay back from the sleigh! ...Is that a sleigh?',
          'Nothing to see here, folks. Probably.',
        ], 6),
        ny('New Yorker', 8, Y, -15, { shirt: 'gray', hair: 'black' }, ["Hey, I'm walkin' here!", 'Nice tights, pal.']),
        ny('New Yorker', 48, Y, 20, { shirt: 'red', hair: 'blonde', long: true }, ['Merry Christmas!', 'The Empire State Building is right here.']),
        ny('New Yorker', -32, Y, -20, { shirt: 'blue', hair: 'brown' }, ['Gimbels has the best Santaland in the city.', 'Taxi! TAXI!']),
        ny('New Yorker', 20, Y, -32, { shirt: 'green', hair: 'gray' }, ['Have you been to the rink?', "It's freezing out here."]),
        // Keep new characters at the end: saved talk progress uses each character's place in this list
        Object.assign(ny('Marlo', 16.5, Y, -45, { shirt: 'orange', hair: 'black' }, [
          'Cold toes? I have just the thing. What can I get you?',
          'My secret is stirring it slowly. Very, very slowly.',
          'Skaters get thirsty, and cocoa makes you faster. Funny how that works out for me!',
          'No coins? Try the challenges on the Journey. I hear the raccoon is tricky.',
        ], 0), { shop: 'cocoa' }),
      ],
      collectibles: [
        { id: 'ny_coffee', name: "World's Best Cup of Coffee", emoji: '☕', x: 58.5, y: G + 2.6, z: -8.5, desc: 'You did it! Congratulations! World\'s best cup of coffee!' },
        { id: 'ny_snowflake', name: 'Paper Snowflake', emoji: '❄️', x: -20.5, y: G + 3.6, z: -10.5, desc: 'Buddy stayed up all night cutting these out for Santaland.' },
        { id: 'ny_nametag', name: 'Gimbels Name Tag', emoji: '🏷️', x: -25.5, y: G + 6.6, z: -6.5, desc: 'HELLO, MY NAME IS: Buddy' },
        { id: 'ny_skates', name: 'Ice Skates', emoji: '⛸️', x: 34.5, y: G - 1.4, z: -63.5, desc: 'For a very special skate at the rink.' },
        { id: 'ny_elevator', name: 'Elevator Button Tree', emoji: '🔘', x: 64.5, y: G + 2.6, z: 35.5, desc: 'Press them all and they light up like a Christmas tree!' },
        { id: 'ny_notebook', name: "Miles Finch's Notebook", emoji: '📓', x: 57.5, y: F2 + 1.6, z: 32.5, desc: 'Full of big ideas for children\'s books.' },
        { id: 'ny_engine', name: 'Sleigh Jet Engine', emoji: '🚀', x: -102.5, y: G + 1.8, z: -61.5, desc: 'Fell off Santa\'s sleigh over Central Park.' },
        { id: 'ny_snowball', name: "Michael's Snowball", emoji: '⚪', x: -10.5, y: G + 1.6, z: 8.5, desc: 'Perfectly packed. Ready to throw.' },
      ],
    };
  },
};
