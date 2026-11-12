'use strict';
// Procedurally painted 16x16 pixel textures, packed into one atlas canvas.
// Every texture is generated from code at startup, so all art is original.

const TILE = 16;
const ATLAS_COLS = 16;

function clamp255(v) { return v < 0 ? 0 : (v > 255 ? 255 : Math.round(v)); }
function tint(c, f) { return [clamp255(c[0] * f), clamp255(c[1] * f), clamp255(c[2] * f)]; }
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

class Tile {
  constructor(seed) {
    this.d = new Uint8ClampedArray(TILE * TILE * 4);
    this.rng = mulberry32(seed);
  }
  r() { return this.rng(); }
  ri(n) { return Math.floor(this.rng() * n); }
  i(x, y) { x = ((x % TILE) + TILE) % TILE; y = ((y % TILE) + TILE) % TILE; return (y * TILE + x) * 4; }
  set(x, y, c, a = 255) { const i = this.i(x, y), d = this.d; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; }
  get(x, y) { const i = this.i(x, y), d = this.d; return [d[i], d[i + 1], d[i + 2]]; }
  alpha(x, y) { return this.d[this.i(x, y) + 3]; }
  mul(x, y, f) { this.set(x, y, tint(this.get(x, y), f), this.alpha(x, y)); }
  noise(c, v, a = 255) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) this.set(x, y, tint(c, 1 + (this.r() - 0.5) * v), a);
  }
  specks(n, c, v = 0.15) {
    for (let k = 0; k < n; k++) this.set(this.ri(16), this.ri(16), tint(c, 1 + (this.r() - 0.5) * v));
  }
}

const Paint = {
  dirt(t) { t.noise([134, 96, 67], 0.3); t.specks(18, [104, 72, 48]); t.specks(8, [160, 120, 86]); },
  grassTop(t) { t.noise([94, 160, 56], 0.28); t.specks(40, [118, 186, 70]); t.specks(30, [72, 128, 42]); },
  grassSide(t) {
    Paint.dirt(t);
    for (let x = 0; x < 16; x++) {
      const depth = 3 + t.ri(3);
      for (let y = 0; y < depth; y++) t.set(x, y, tint([94, 160, 56], 0.85 + t.r() * 0.3));
      if (t.r() < 0.35) t.set(x, depth, tint([72, 128, 42], 0.9 + t.r() * 0.2));
    }
  },
  snowySide(t) {
    Paint.dirt(t);
    for (let x = 0; x < 16; x++) {
      const depth = 2 + t.ri(3);
      for (let y = 0; y < depth; y++) t.set(x, y, tint([240, 244, 250], 0.92 + t.r() * 0.08));
    }
  },
  stone(t) {
    t.noise([128, 128, 128], 0.16);
    for (let k = 0; k < 9; k++) {
      const x = t.ri(16), y = t.ri(16), len = 2 + t.ri(3);
      for (let i = 0; i < len; i++) t.set(x + i, y, tint([104, 104, 104], 1 + (t.r() - 0.5) * 0.1));
    }
    t.specks(10, [150, 150, 150]);
  },
  voronoi(t, n, base, vari, mortar) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([t.r() * 16, t.r() * 16, 1 + (t.r() - 0.5) * vari]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let d1 = 1e9, d2 = 1e9, best = 0;
      for (let i = 0; i < n; i++) {
        for (let ox = -16; ox <= 16; ox += 16) for (let oy = -16; oy <= 16; oy += 16) {
          const dx = x + 0.5 - (pts[i][0] + ox), dy = y + 0.5 - (pts[i][1] + oy);
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; best = i; } else if (d < d2) d2 = d;
        }
      }
      if (d2 - d1 < 1.0) t.set(x, y, tint(mortar, 1 + (t.r() - 0.5) * 0.2));
      else t.set(x, y, tint(base, pts[best][2] * (1 + (t.r() - 0.5) * 0.12) * (1.08 - d1 * 0.03)));
    }
  },
  cobble(t) { Paint.voronoi(t, 9, [132, 132, 132], 0.4, [72, 72, 72]); },
  mossy(t) {
    Paint.cobble(t);
    for (let k = 0; k < 7; k++) {
      const cx = t.ri(16), cy = t.ri(16), s = 2 + t.ri(2);
      for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++)
        if (x * x + y * y <= s * s && t.r() < 0.7) t.set(cx + x, cy + y, tint([78, 122, 52], 0.8 + t.r() * 0.4));
    }
  },
  bedrock(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = t.r();
      t.set(x, y, v < 0.3 ? [38, 38, 38] : v < 0.6 ? [72, 72, 72] : v < 0.85 ? [104, 104, 104] : [22, 22, 22]);
    }
  },
  sand(t) { t.noise([221, 209, 162], 0.1); t.specks(14, [196, 182, 136]); t.specks(8, [236, 228, 190]); },
  gravel(t) { Paint.voronoi(t, 14, [136, 129, 123], 0.55, [92, 88, 86]); },
  water(t, phase) {
    phase = phase || 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const w = Math.sin(2 * Math.PI * (x / 16 + y / 16 + phase)) * 0.5 +
                Math.sin(2 * Math.PI * (2 * x / 16 - y / 16 + 2 * phase)) * 0.35;
      const c = mixc([38, 86, 196], [78, 140, 232], (w + 0.85) / 1.7);
      t.set(x, y, tint(c, 1 + (t.r() - 0.5) * 0.06), 180);
    }
  },
  leaves(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (t.r() < 0.17) t.set(x, y, [0, 0, 0], 0);
      else t.set(x, y, tint(c, 0.72 + t.r() * 0.5));
    }
  },
  logSide(t, c) {
    for (let x = 0; x < 16; x++) {
      const f = 0.82 + t.r() * 0.3;
      for (let y = 0; y < 16; y++) t.set(x, y, tint(c, f * (0.92 + t.r() * 0.16)));
    }
    for (let k = 0; k < 5; k++) {
      const x = t.ri(16), y = t.ri(16), len = 3 + t.ri(4);
      for (let i = 0; i < len; i++) t.mul(x, y + i, 0.75);
    }
  },
  logTop(t, bark, wood, ring) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      const c = d > 6.5 ? bark : (Math.floor(d) % 2 === 0 ? wood : ring);
      t.set(x, y, tint(c, 0.93 + t.r() * 0.14));
    }
  },
  birchSide(t) {
    t.noise([218, 216, 206], 0.08);
    for (let k = 0; k < 9; k++) {
      const x = t.ri(16), y = t.ri(16), len = 2 + t.ri(3);
      for (let i = 0; i < len; i++) t.set(x + i, y, tint([46, 44, 38], 1 + (t.r() - 0.5) * 0.3));
    }
  },
  planks(t, c) {
    const seams = [t.ri(16), t.ri(16), t.ri(16), t.ri(16)];
    for (let y = 0; y < 16; y++) {
      const board = y >> 2;
      for (let x = 0; x < 16; x++) {
        if (y % 4 === 3) t.set(x, y, tint(c, 0.68));
        else if (x === seams[board]) t.set(x, y, tint(c, 0.75));
        else {
          const f = 0.94 + 0.06 * Math.sin(x * 0.8 + board * 2.1 + y * 0.3);
          t.set(x, y, tint(c, f * (1 + (t.r() - 0.5) * 0.1)));
        }
      }
    }
  },
  glass(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (x === 15 || y === 15) t.set(x, y, [170, 200, 210]);
      else if (x === 0 || y === 0) t.set(x, y, [222, 240, 246]);
      else t.set(x, y, [0, 0, 0], 0);
    }
    for (let k = 0; k < 4; k++) t.set(3 + k, 7 - k, [245, 250, 255], 210);
    for (let k = 0; k < 2; k++) t.set(9 + k, 12 - k, [245, 250, 255], 210);
  },
  tintedGlass(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (x === 0 || y === 0 || x === 15 || y === 15) t.set(x, y, tint(c, 0.7), 235);
      else t.set(x, y, tint(c, 1 + (t.r() - 0.5) * 0.05), 110);
    }
    for (let k = 0; k < 4; k++) t.set(3 + k, 7 - k, tint(c, 1.6), 170);
  },
  bricks(t) {
    t.noise([182, 174, 162], 0.1);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4, off = (row % 2) * 4;
      for (let b = -1; b <= 2; b++) {
        const x0 = b * 8 + off;
        const bc = tint([152, 72, 56], 0.85 + t.r() * 0.3);
        for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 7; xx++)
          t.set(x0 + xx, y0 + yy, tint(bc, (yy === 0 ? 1.08 : 1) * (1 + (t.r() - 0.5) * 0.12)));
      }
    }
  },
  stoneBricks(t) {
    t.noise([84, 84, 84], 0.08);
    for (let row = 0; row < 2; row++) {
      const y0 = row * 8, off = row * 8;
      for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 15; xx++) {
        let base = 126;
        if (yy === 0 || xx === 0) base = 150; else if (yy === 6 || xx === 14) base = 102;
        t.set(off + xx, y0 + yy, tint([base, base, base], 1 + (t.r() - 0.5) * 0.1));
      }
    }
  },
  ore(t, c, hi) {
    Paint.stone(t);
    for (let k = 0; k < 5; k++) {
      const cx = 2 + t.ri(12), cy = 2 + t.ri(12), n = 3 + t.ri(3);
      for (let i = 0; i < n; i++)
        t.set(cx + t.ri(3) - 1, cy + t.ri(3) - 1, t.r() < 0.35 ? hi : tint(c, 0.9 + t.r() * 0.2));
    }
  },
  snow(t) { t.noise([242, 245, 250], 0.05); t.specks(10, [222, 228, 238]); },
  ice(t) {
    t.noise([162, 202, 246], 0.06, 190);
    for (let k = 0; k < 2; k++) {
      let x = t.ri(16), y = t.ri(16);
      for (let s = 0; s < 10; s++) { t.set(x, y, [235, 245, 255], 215); x += t.ri(3) - 1; y += t.ri(3) - 1; }
    }
  },
  clay(t) { t.noise([158, 164, 178], 0.08); t.specks(12, [140, 146, 160]); },
  sandstoneSide(t) {
    for (let y = 0; y < 16; y++) {
      const base = y < 3 ? [228, 214, 168] : y === 3 ? [196, 180, 132] : y >= 13 ? [200, 184, 136] : [220, 205, 156];
      for (let x = 0; x < 16; x++) t.set(x, y, tint(base, (y === 8 ? 0.95 : 1) * (1 + (t.r() - 0.5) * 0.07)));
    }
  },
  sandstoneTop(t) { t.noise([224, 210, 162], 0.07); },
  cactusSide(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, tint([84, 148, 54], (x % 4 === 0 ? 0.72 : 1) * (0.92 + t.r() * 0.16)));
    for (let k = 0; k < 10; k++) t.set(4 * t.ri(4) + 2, t.ri(16), [226, 232, 178]);
  },
  cactusTop(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      const c = d > 6.5 ? [64, 122, 42] : d < 2.5 ? [70, 128, 44] : [98, 166, 64];
      t.set(x, y, tint(c, 0.94 + t.r() * 0.12));
    }
  },
  lamp(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const cx = x % 8, cy = y % 8;
      let c;
      if (cx === 0 || cy === 0) c = [176, 124, 52];
      else if ((cx === 3 || cx === 4) && (cy === 3 || cy === 4)) c = [255, 250, 214];
      else c = [252, 212, 104];
      t.set(x, y, tint(c, 0.96 + t.r() * 0.08));
    }
  },
  obsidian(t) { t.noise([24, 16, 36], 0.45); t.specks(16, [78, 46, 120], 0.3); },
  bookshelf(t) {
    Paint.planks(t, [176, 140, 88]);
    const pal = [[150, 40, 40], [40, 80, 150], [50, 120, 60], [160, 130, 50], [90, 50, 110], [200, 200, 190], [120, 70, 40]];
    for (const [y0, y1] of [[2, 6], [9, 13]]) {
      let x = 0;
      while (x < 16) {
        const w = 1 + t.ri(2), c = pal[t.ri(pal.length)];
        const short = t.ri(4) === 0, gap = t.r() < 0.1;
        for (let xx = 0; xx < w && x + xx < 16; xx++)
          for (let y = y0; y <= y1; y++) {
            if (gap || (short && y === y0)) t.set(x + xx, y, [44, 30, 18]);
            else t.set(x + xx, y, tint(c, (y === y0 || (short && y === y0 + 1) ? 1.25 : 1) * (0.92 + t.r() * 0.12)));
          }
        x += w;
      }
    }
  },
  pumpkinSide(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const rib = x % 4 === 0 ? 0.8 : (x % 4 === 1 ? 0.94 : 1);
      t.set(x, y, tint([222, 126, 30], rib * (y === 0 ? 0.85 : 1) * (0.95 + t.r() * 0.1)));
    }
  },
  pumpkinTop(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      let c = tint([214, 118, 26], d > 6.5 ? 0.85 : 1);
      if (d < 1) c = [104, 84, 40]; else if (d < 2) c = [176, 96, 22];
      t.set(x, y, tint(c, 0.94 + t.r() * 0.12));
    }
  },
  terracotta(t) { t.noise([162, 92, 64], 0.08); },
  wool(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, tint(c, ((x + y * 2) % 4 === 0 ? 0.9 : 1) * (0.95 + t.r() * 0.1)));
  },
  metal(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let f = 0.97 + t.r() * 0.06;
      const inner = x >= 3 && x <= 12 && y >= 3 && y <= 12;
      if (x === 0 || y === 0) f = 1.22;
      else if (x === 15 || y === 15) f = 0.7;
      else if (inner && (x === 3 || y === 3)) f = 1.12;
      else if (inner && (x === 12 || y === 12)) f = 0.86;
      t.set(x, y, tint(c, f));
    }
  },
  crystalBlock(t) { Paint.metal(t, [90, 225, 220]); t.specks(7, [235, 255, 255], 0.05); },
  haySide(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = y === 3 || y === 4 || y === 11 || y === 12;
      t.set(x, y, tint(band ? [138, 96, 40] : [206, 172, 62], (0.86 + ((x * 7) % 5) * 0.05) * (0.95 + t.r() * 0.1)));
    }
  },
  hayTop(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      t.set(x, y, tint([212, 180, 72], (0.88 + 0.12 * Math.sin(d * 2.2)) * (0.94 + t.r() * 0.12)));
    }
  },
  marble(t) {
    t.noise([236, 234, 228], 0.04);
    for (let k = 0; k < 3; k++) {
      let x = t.ri(16), y = t.ri(16);
      for (let s = 0; s < 22; s++) { t.set(x, y, tint([168, 168, 176], 1 + (t.r() - 0.5) * 0.1)); x += t.ri(3) - 1; y += t.ri(2); }
    }
  },
};

const WOOD = {
  oak: { bark: [104, 82, 50], wood: [176, 140, 88], ring: [150, 115, 70], leaves: [62, 135, 42] },
  birch: { bark: [218, 216, 206], wood: [215, 200, 150], ring: [190, 170, 120], leaves: [120, 165, 70], planks: [214, 196, 142] },
  spruce: { bark: [72, 52, 32], wood: [150, 110, 70], ring: [120, 86, 52], leaves: [50, 95, 60], planks: [118, 86, 52] },
};

const TEXTURES = [
  ['dirt', Paint.dirt],
  ['grass_top', Paint.grassTop],
  ['grass_side', Paint.grassSide],
  ['stone', Paint.stone],
  ['cobblestone', Paint.cobble],
  ['mossy_cobblestone', Paint.mossy],
  ['bedrock', Paint.bedrock],
  ['sand', Paint.sand],
  ['gravel', Paint.gravel],
  ['water', Paint.water],
  ['log_oak', t => Paint.logSide(t, WOOD.oak.bark)],
  ['log_oak_top', t => Paint.logTop(t, WOOD.oak.bark, WOOD.oak.wood, WOOD.oak.ring)],
  ['leaves_oak', t => Paint.leaves(t, WOOD.oak.leaves)],
  ['planks_oak', t => Paint.planks(t, WOOD.oak.wood)],
  ['log_birch', Paint.birchSide],
  ['log_birch_top', t => Paint.logTop(t, WOOD.birch.bark, WOOD.birch.wood, WOOD.birch.ring)],
  ['leaves_birch', t => Paint.leaves(t, WOOD.birch.leaves)],
  ['planks_birch', t => Paint.planks(t, WOOD.birch.planks)],
  ['log_spruce', t => Paint.logSide(t, WOOD.spruce.bark)],
  ['log_spruce_top', t => Paint.logTop(t, WOOD.spruce.bark, WOOD.spruce.wood, WOOD.spruce.ring)],
  ['leaves_spruce', t => Paint.leaves(t, WOOD.spruce.leaves)],
  ['planks_spruce', t => Paint.planks(t, WOOD.spruce.planks)],
  ['glass', Paint.glass],
  ['glass_red', t => Paint.tintedGlass(t, [200, 50, 50])],
  ['glass_blue', t => Paint.tintedGlass(t, [50, 90, 210])],
  ['glass_green', t => Paint.tintedGlass(t, [60, 170, 70])],
  ['bricks', Paint.bricks],
  ['stone_bricks', Paint.stoneBricks],
  ['ore_coal', t => Paint.ore(t, [34, 34, 34], [70, 70, 70])],
  ['ore_iron', t => Paint.ore(t, [206, 166, 136], [236, 204, 176])],
  ['ore_gold', t => Paint.ore(t, [246, 206, 50], [255, 242, 150])],
  ['ore_crystal', t => Paint.ore(t, [70, 220, 220], [205, 255, 255])],
  ['snow', Paint.snow],
  ['snowy_grass_side', Paint.snowySide],
  ['ice', Paint.ice],
  ['clay', Paint.clay],
  ['sandstone_side', Paint.sandstoneSide],
  ['sandstone_top', Paint.sandstoneTop],
  ['cactus_side', Paint.cactusSide],
  ['cactus_top', Paint.cactusTop],
  ['lamp', Paint.lamp],
  ['obsidian', Paint.obsidian],
  ['bookshelf', Paint.bookshelf],
  ['pumpkin_side', Paint.pumpkinSide],
  ['pumpkin_top', Paint.pumpkinTop],
  ['terracotta', Paint.terracotta],
  ['wool_white', t => Paint.wool(t, [236, 236, 236])],
  ['wool_red', t => Paint.wool(t, [176, 46, 42])],
  ['wool_orange', t => Paint.wool(t, [232, 124, 36])],
  ['wool_yellow', t => Paint.wool(t, [240, 206, 52])],
  ['wool_lime', t => Paint.wool(t, [112, 190, 46])],
  ['wool_blue', t => Paint.wool(t, [52, 70, 168])],
  ['wool_purple', t => Paint.wool(t, [124, 52, 170])],
  ['wool_black', t => Paint.wool(t, [34, 32, 38])],
  ['block_gold', t => Paint.metal(t, [245, 200, 50])],
  ['block_iron', t => Paint.metal(t, [210, 210, 215])],
  ['block_crystal', Paint.crystalBlock],
  ['hay_side', Paint.haySide],
  ['hay_top', Paint.hayTop],
  ['marble', Paint.marble],
];

const Atlas = { canvas: null, ctx: null, index: {}, texture: null };

function paintTile(ctx, slot, name, fn, phase) {
  const t = new Tile(hashString(name));
  fn(t, phase);
  ctx.putImageData(new ImageData(t.d, TILE, TILE), (slot % ATLAS_COLS) * TILE, Math.floor(slot / ATLAS_COLS) * TILE);
}

function buildAtlas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = TILE * ATLAS_COLS;
  const ctx = cv.getContext('2d');
  TEXTURES.forEach(([name, fn], i) => { Atlas.index[name] = i; paintTile(ctx, i, name, fn, 0); });
  Atlas.canvas = cv; Atlas.ctx = ctx;
}

// Re-paint the water tile with a moving wave phase.
function animateAtlas(seconds) {
  const phase = (seconds / 4) % 1;
  paintTile(Atlas.ctx, Atlas.index.water, 'water', Paint.water, phase);
  if (Atlas.texture) Atlas.texture.needsUpdate = true;
}
