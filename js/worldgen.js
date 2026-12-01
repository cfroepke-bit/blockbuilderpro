'use strict';
// Procedural terrain: hills, mountains, biomes, caves, ores, trees.

const CH = 16;        // chunk width/depth
const WH = 128;       // world height
const WATER = 48;     // sea level
const CAVE_STEP = 4;  // cave noise sampled every 4 blocks and interpolated
const CAVE_GY = WH / CAVE_STEP + 1;

class WorldGen {
  constructor(seed) {
    this.seed = seed >>> 0;
    const rng = mulberry32(this.seed);
    this.nCont = new SimplexNoise(rng);
    this.nHill = new SimplexNoise(rng);
    this.nMount = new SimplexNoise(rng);
    this.nTemp = new SimplexNoise(rng);
    this.nForest = new SimplexNoise(rng);
    this.nDetail = new SimplexNoise(rng);
    this.nCaveA = new SimplexNoise(rng);
    this.nCaveB = new SimplexNoise(rng);
    this.nCaveC = new SimplexNoise(rng);
    this.caveGrid = new Float64Array(5 * 5 * CAVE_GY * 3);
  }

  heightAt(x, z) {
    const c = this.nCont.fbm2(x / 420, z / 420, 3);
    const h = this.nHill.fbm2(x / 90, z / 90, 4);
    const r = 1 - Math.abs(this.nMount.noise2D(x / 230, z / 230));
    const mountain = smoothstep(0.08, 0.5, c);
    const height = WATER + 4 + c * 22 + h * 9 + mountain * r * r * 40;
    return Math.max(6, Math.min(WH - 12, Math.floor(height)));
  }

  temperature(x, z) { return this.nTemp.fbm2(x / 520, z / 520, 2); }

  // Everything about a column that both terrain and tree placement need.
  column(x, z) {
    const h = this.heightAt(x, z);
    const t = this.temperature(x, z);
    // Winter Wilds: mostly snowy, with rarer green plains and deserts
    const biome = t > 0.5 ? 'desert' : t < 0.12 ? 'snow' : 'plains';
    let top, sub, subDepth = 3, sandstone = 0;
    if (h < WATER - 1) {
      const r = this.nDetail.noise2D(x / 24, z / 24);
      top = sub = r > 0.35 ? B.gravel : r < -0.45 ? B.clay : B.sand;
    } else if (h <= WATER + 1 && biome !== 'snow') {
      top = sub = B.sand;
    } else if (biome === 'desert' && h < WATER + 30) {
      top = sub = B.sand; sandstone = 5;
    } else if (h >= WATER + 44) {
      top = B.snow; sub = B.stone;
    } else if (h >= WATER + 34) {
      top = sub = B.stone;
    } else if (biome === 'snow') {
      top = B.snowy_grass; sub = B.dirt;
    } else {
      top = B.grass; sub = B.dirt;
    }
    return { h, biome, top, sub, subDepth, sandstone };
  }

  // Raw cave noise at a world-aligned grid point.
  caveSample(gx, gy, gz, out, o) {
    const x = gx * CAVE_STEP, y = gy * CAVE_STEP, z = gz * CAVE_STEP;
    out[o] = this.nCaveA.noise3D(x / 42, y / 26, z / 42);
    out[o + 1] = this.nCaveB.noise3D(x / 42, y / 26, z / 42);
    out[o + 2] = this.nCaveC.noise3D(x / 30, y / 18, z / 30);
  }

  static caveTest(a, b, c, y) {
    return (a * a + b * b < 0.013) || (y < 28 && c > 0.6);
  }

  static caveAllowed(col, y) {
    if (y < 3) return false;
    // Keep the sea floor sealed so oceans do not sit next to open caves.
    if (col.h <= WATER + 2 && y > col.h - 6) return false;
    return true;
  }

  static bilerp(v00, v10, v01, v11, fx, fz) {
    const a = v00 + (v10 - v00) * fx;
    const b = v01 + (v11 - v01) * fx;
    return a + (b - a) * fz;
  }

  // Point query, used for checking a tree base outside the current chunk.
  // Uses exactly the same interpolation order as generate() so results match.
  caveAt(x, y, z, col) {
    if (!WorldGen.caveAllowed(col, y)) return false;
    const gx = Math.floor(x / CAVE_STEP), gy = Math.floor(y / CAVE_STEP), gz = Math.floor(z / CAVE_STEP);
    const fx = (x - gx * CAVE_STEP) / CAVE_STEP, fy = (y - gy * CAVE_STEP) / CAVE_STEP, fz = (z - gz * CAVE_STEP) / CAVE_STEP;
    const s = new Float64Array(24);
    let o = 0;
    for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++, o += 3)
      this.caveSample(gx + dx, gy + dy, gz + dz, s, o);
    // s layout: [dy][dz][dx][k]
    const v = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const lo = WorldGen.bilerp(s[k], s[3 + k], s[6 + k], s[9 + k], fx, fz);
      const hi = WorldGen.bilerp(s[12 + k], s[15 + k], s[18 + k], s[21 + k], fx, fz);
      v[k] = lo + (hi - lo) * fy;
    }
    return WorldGen.caveTest(v[0], v[1], v[2], y);
  }

  generate(chunk) {
    const x0 = chunk.cx * CH, z0 = chunk.cz * CH, d = chunk.data, seed = this.seed;
    const gx0 = x0 / CAVE_STEP, gz0 = z0 / CAVE_STEP;
    const grid = this.caveGrid;
    const gi = (gx, gy, gz) => ((gz * CAVE_GY + gy) * 5 + gx) * 3;
    for (let gz = 0; gz < 5; gz++) for (let gy = 0; gy < CAVE_GY; gy++) for (let gx = 0; gx < 5; gx++)
      this.caveSample(gx0 + gx, gy, gz0 + gz, grid, gi(gx, gy, gz));
    const colv = new Float64Array(CAVE_GY * 3);

    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      const wx = x0 + lx, wz = z0 + lz;
      const col = this.column(wx, wz);
      const h = col.h;
      const top = Math.max(h, WATER);
      // Interpolate cave noise across x/z once for this column, then only along y per block
      const gx = lx >> 2, gz = lz >> 2, fx = (lx & 3) / 4, fz = (lz & 3) / 4;
      const maxGy = Math.min(CAVE_GY - 1, (h >> 2) + 1);
      for (let gy = 0; gy <= maxGy; gy++) {
        const o00 = gi(gx, gy, gz), o10 = gi(gx + 1, gy, gz), o01 = gi(gx, gy, gz + 1), o11 = gi(gx + 1, gy, gz + 1);
        for (let k = 0; k < 3; k++)
          colv[gy * 3 + k] = WorldGen.bilerp(grid[o00 + k], grid[o10 + k], grid[o01 + k], grid[o11 + k], fx, fz);
      }
      const caveHere = (y) => {
        if (!WorldGen.caveAllowed(col, y)) return false;
        const g = (y >> 2) * 3, fy = (y & 3) / 4;
        const a = colv[g] + (colv[g + 3] - colv[g]) * fy;
        const b = colv[g + 1] + (colv[g + 4] - colv[g + 1]) * fy;
        const c = colv[g + 2] + (colv[g + 5] - colv[g + 2]) * fy;
        return WorldGen.caveTest(a, b, c, y);
      };
      for (let y = 0; y <= top; y++) {
        let id;
        if (y === 0) id = B.bedrock;
        else if (y <= 3 && hash3(wx, y, wz, seed) < (y === 1 ? 0.6 : y === 2 ? 0.35 : 0.12)) id = B.bedrock;
        else if (y === h) id = col.top;
        else if (y < h && y >= h - col.subDepth) id = col.sub;
        else if (y < h && col.sandstone && y >= h - col.subDepth - col.sandstone) id = B.sandstone;
        else if (y < h) id = this.stoneOrOre(wx, y, wz);
        else id = (col.biome === 'snow' && y === WATER) ? B.ice : B.water;

        if (y <= h && id !== B.bedrock && caveHere(y)) id = 0;
        d[(y * CH + lz) * CH + lx] = id;
      }
    }
    this.placeFeatures(chunk);
    if (this.bp) this.bp.applyTo(chunk);
  }

  stoneOrOre(x, y, z) {
    const seed = this.seed;
    const cluster = hash3(x >> 1, y >> 1, z >> 1, seed + 101);
    if (cluster < 0.03 && hash3(x, y, z, seed + 7) < 0.65) {
      if (cluster < 0.012 && y < 110) return B.coal_ore;
      if (cluster >= 0.012 && cluster < 0.02 && y < 64) return B.iron_ore;
      if (cluster >= 0.02 && cluster < 0.0235 && y < 32) return B.gold_ore;
      if (cluster >= 0.0235 && cluster < 0.0255 && y < 18) return B.crystal_ore;
    }
    return B.stone;
  }

  // Trees, cacti and pumpkins. Candidates come from a fixed grid so that trees
  // straddling chunk borders are generated identically from both sides.
  placeFeatures(chunk) {
    const CELL = 6, x0 = chunk.cx * CH, z0 = chunk.cz * CH, seed = this.seed, d = chunk.data;
    const setB = (x, y, z, id, force) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx >= CH || lz < 0 || lz >= CH || y < 0 || y >= WH) return;
      const i = (y * CH + lz) * CH + lx;
      const cur = d[i];
      if (cur === 0 || (force && !OPAQUE[cur]) || (force && cur === B.water)) d[i] = id;
    };
    const gxa = Math.floor((x0 - 3) / CELL), gxb = Math.floor((x0 + CH + 3) / CELL);
    const gza = Math.floor((z0 - 3) / CELL), gzb = Math.floor((z0 + CH + 3) / CELL);
    for (let gz = gza; gz <= gzb; gz++) for (let gx = gxa; gx <= gxb; gx++) {
      const r1 = hash3(gx, 1, gz, seed), r2 = hash3(gx, 2, gz, seed);
      const r3 = hash3(gx, 3, gz, seed), r4 = hash3(gx, 4, gz, seed);
      const tx = gx * CELL + 1 + Math.floor(r1 * 4), tz = gz * CELL + 1 + Math.floor(r2 * 4);
      if (tx < x0 - 3 || tx > x0 + CH + 2 || tz < z0 - 3 || tz > z0 + CH + 2) continue;
      const col = this.column(tx, tz);
      if (col.h <= WATER) continue;
      let type = null;
      if (col.top === B.grass) {
        const forest = this.nForest.fbm2(tx / 160, tz / 160, 2);
        const p = forest > 0.25 ? 0.9 : forest > 0 ? 0.4 : 0.07;
        if (r3 < p) type = r4 < 0.25 ? 'birch' : 'oak';
        else if (r3 > 0.985) type = 'pumpkin';
      } else if (col.top === B.snowy_grass) {
        if (r3 < 0.5) type = 'spruce';
      } else if (col.top === B.sand && col.biome === 'desert') {
        if (r3 < 0.12) type = 'cactus';
      }
      if (!type) continue;
      if (this.caveAt(tx, col.h, tz, col) || this.caveAt(tx, col.h - 1, tz, col)) continue;
      const base = col.h + 1;
      const hr = hash3(tx, 9, tz, seed);
      if (type === 'pumpkin') { setB(tx, base, tz, B.pumpkin); continue; }
      if (type === 'cactus') {
        const n = 1 + Math.floor(hr * 3);
        for (let i = 0; i < n; i++) setB(tx, base + i, tz, B.cactus);
        continue;
      }
      if (type === 'oak' || type === 'birch') {
        const log = type === 'oak' ? B.oak_log : B.birch_log;
        const leaves = type === 'oak' ? B.oak_leaves : B.birch_leaves;
        const height = (type === 'oak' ? 4 : 5) + Math.floor(hr * 3);
        const topY = base + height - 1;
        for (let y = topY - 2; y <= topY + 1; y++) {
          const rad = y <= topY - 1 ? 2 : 1;
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
            const corner = Math.abs(dx) === rad && Math.abs(dz) === rad;
            if (corner && (rad === 1 ? y === topY + 1 : hash3(tx + dx, y, tz + dz, seed + 5) < 0.5)) continue;
            setB(tx + dx, y, tz + dz, leaves);
          }
        }
        for (let y = base; y <= topY; y++) setB(tx, y, tz, log, true);
        continue;
      }
      if (type === 'spruce' && hr < 0.12) {
        // Now and then a spruce is already decorated for Christmas
        Build.pine(chunkBP(chunk), tx, base, tz, 7 + Math.floor(hr * 20), seed);
        continue;
      }
      if (type === 'spruce') {
        const height = 6 + Math.floor(hr * 4);
        const topY = base + height - 1;
        setB(tx, topY + 1, tz, B.spruce_leaves);
        let rad = 0;
        for (let y = topY; y >= base + 2; y--) {
          const ly = topY - y;
          rad = ly === 0 ? 0 : (ly % 2 === 1 ? Math.min(2, 1 + Math.floor(ly / 3)) : 1);
          for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
            if (Math.abs(dx) + Math.abs(dz) > rad + (rad > 1 ? 1 : 0)) continue;
            setB(tx + dx, y, tz + dz, B.spruce_leaves);
          }
        }
        for (let y = base; y <= topY; y++) setB(tx, y, tz, B.spruce_log, true);
      }
    }
  }

  // Find a dry grassy spot near the origin to spawn on.
  findSpawn() {
    for (let r = 0; r < 600; r += 8) {
      const steps = Math.max(1, Math.floor(r / 4));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
        const col = this.column(x, z);
        if (col.h > WATER + 1 && col.h < WATER + 30 && (col.top === B.grass || col.top === B.snowy_grass))
          return { x: x + 0.5, y: col.h + 1, z: z + 0.5 };
      }
    }
    const h = this.heightAt(0, 0);
    return { x: 0.5, y: Math.max(h, WATER) + 2, z: 0.5 };
  }
}
