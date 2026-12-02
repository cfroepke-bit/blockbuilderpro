'use strict';
// Extra textures for the Christmas realms: North Pole, the Journey and New York City.

function stripeDiag(t, a, b, width) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
    t.set(x, y, tint(((x + y) % (width * 2)) < width ? a : b, 0.95 + t.r() * 0.08));
}

function spiral(t, cols, phase, alpha) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x - 7.5, dy = y - 7.5;
    const ang = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
    const v = (ang / (Math.PI * 2) + r / 9 + (phase || 0)) * cols.length;
    const c = cols[((Math.floor(v) % cols.length) + cols.length) % cols.length];
    t.set(x, y, tint(c, 0.94 + t.r() * 0.1), alpha || 255);
  }
}

Object.assign(Paint, {
  packedSnow(t) {
    t.noise([226, 234, 246], 0.07);
    for (let y = 3; y < 16; y += 5) for (let x = 0; x < 16; x++) if (t.r() < 0.7) t.mul(x, y, 0.94);
  },
  blueIce(t) {
    t.noise([92, 146, 228], 0.1);
    for (let k = 0; k < 3; k++) {
      let x = t.ri(16), y = t.ri(16);
      for (let s = 0; s < 9; s++) { t.set(x, y, [176, 214, 255]); x += t.ri(3) - 1; y += t.ri(3) - 1; }
    }
  },
  candyCane(t) { stripeDiag(t, [214, 30, 42], [248, 244, 242], 4); },
  candyCaneTop(t) { spiral(t, [[214, 30, 42], [248, 244, 242]], 0); },
  greenCane(t) { stripeDiag(t, [38, 150, 64], [248, 244, 242], 4); },
  peppermint(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5, r = Math.hypot(dx, dy);
      const sector = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 8 + r * 0.12) % 2;
      let c = sector ? [222, 36, 46] : [250, 246, 244];
      if (r < 1.8) c = [222, 36, 46];
      if (x === 0 || y === 0 || x === 15 || y === 15) c = [236, 232, 230];
      t.set(x, y, tint(c, 0.95 + t.r() * 0.08));
    }
  },
  gingerbread(t) { t.noise([170, 102, 52], 0.16); t.specks(14, [140, 80, 38]); t.specks(8, [196, 130, 72]); },
  gingerbreadBricks(t) {
    Paint.gingerbread(t);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const row = y >> 2, seam = (x + (row % 2) * 4) % 8 === 0;
      if (y % 4 === 3 || seam) t.set(x, y, tint([250, 246, 240], 0.96 + t.r() * 0.05));
    }
  },
  icing(t) {
    t.noise([250, 246, 240], 0.05);
    const sp = [[240, 90, 120], [90, 170, 240], [250, 210, 60], [120, 210, 110]];
    for (let k = 0; k < 7; k++) t.set(t.ri(16), t.ri(16), sp[t.ri(sp.length)]);
  },
  sugarSnow(t) {
    t.noise([248, 244, 248], 0.05);
    const sp = [[250, 150, 190], [150, 200, 250], [250, 230, 140]];
    for (let k = 0; k < 9; k++) t.set(t.ri(16), t.ri(16), sp[t.ri(sp.length)]);
  },
  gumdrop(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const g = 1.15 - (x + y) * 0.012;
      t.set(x, y, tint(c, g * (0.95 + t.r() * 0.08)));
    }
    for (let k = 0; k < 22; k++) t.set(t.ri(16), t.ri(16), tint(c, 1.5));
  },
  gift(t, c) {
    t.noise(c, 0.08);
    for (let i = 0; i < 16; i++) {
      for (const p of [7, 8]) { t.set(p, i, tint([246, 206, 70], 0.95 + t.r() * 0.1)); t.set(i, p, tint([246, 206, 70], 0.95 + t.r() * 0.1)); }
    }
    for (let i = 0; i < 16; i++) { t.mul(i, 15, 0.8); t.mul(15, i, 0.85); }
  },
  giftTop(t, c) {
    Paint.gift(t, c);
    const bow = [[5, 5], [6, 6], [5, 6], [6, 5], [10, 5], [9, 6], [10, 6], [9, 5], [7, 7], [8, 8], [7, 8], [8, 7]];
    for (const [x, y] of bow) t.set(x, y, [255, 226, 110]);
  },
  xmasLights(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.set(x, y, [0, 0, 0], 0);
    const cols = [[255, 60, 60], [70, 230, 90], [80, 140, 255], [255, 220, 60], [255, 140, 40]];
    for (const off of [3, 11]) {
      for (let x = 0; x < 16; x++) {
        const y = off + Math.round(Math.sin(x / 16 * Math.PI * 2) * 1.5);
        t.set(x, y, [30, 70, 40]);
        if (x % 4 === 1) {
          const c = cols[(x / 4 + off) % cols.length | 0];
          t.set(x, y + 1, c); t.set(x + 1, y + 1, c); t.set(x, y + 2, tint(c, 0.8)); t.set(x + 1, y + 2, tint(c, 0.8));
        }
      }
    }
  },
  festiveLeaves(t) {
    Paint.leaves(t, [50, 95, 60]);
    const cols = [[255, 60, 60], [255, 220, 60], [80, 140, 255], [255, 255, 255]];
    for (let k = 0; k < 6; k++) t.set(t.ri(16), t.ri(16), cols[t.ri(cols.length)]);
  },
  wreath(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5);
      if (r > 3.8 && r < 7.6 && t.r() > 0.08) t.set(x, y, tint([44, 118, 50], 0.75 + t.r() * 0.5));
      else t.set(x, y, [0, 0, 0], 0);
    }
    for (let k = 0; k < 6; k++) { const a = t.r() * Math.PI * 2; t.set(Math.round(7.5 + Math.cos(a) * 5.6), Math.round(7.5 + Math.sin(a) * 5.6), [214, 30, 40]); }
    for (const [x, y] of [[6, 12], [7, 12], [8, 12], [9, 12], [5, 11], [10, 11], [5, 13], [10, 13], [7, 13], [8, 14], [7, 14]]) t.set(x, y, [214, 30, 40]);
  },
  ornament(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 5, y - 5);
      t.set(x, y, tint(c, Math.max(0.55, 1.35 - d * 0.06) * (0.97 + t.r() * 0.05)));
    }
    for (let x = 0; x < 16; x++) { t.set(x, 7, tint([250, 250, 240], 0.95)); t.set(x, 8, tint(c, 0.6)); }
    t.set(4, 3, [255, 255, 255]); t.set(3, 4, [255, 255, 255]);
  },
  star(t) {
    t.noise([250, 196, 40], 0.08);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
      const lim = 3 + 4 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3);
      if (r < lim) t.set(x, y, tint([255, 246, 170], 0.97 + t.r() * 0.05));
    }
  },
  workbenchTop(t) {
    Paint.planks(t, [176, 140, 88]);
    for (let x = 2; x < 9; x++) t.set(x, 4, [120, 80, 40]);
    for (const [x, y] of [[8, 3], [9, 3], [8, 4], [9, 4], [8, 5], [9, 5]]) t.set(x, y, [150, 150, 160]);
    for (let x = 4; x < 13; x++) t.set(x, 11, [190, 190, 200]);
    for (let x = 4; x < 13; x += 2) t.set(x, 12, [150, 150, 160]);
    t.set(12, 10, [120, 80, 40]); t.set(13, 10, [120, 80, 40]);
  },
  conveyorTop(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const roller = y % 4 === 0;
      t.set(x, y, tint(roller ? [110, 110, 118] : [52, 52, 58], 0.95 + t.r() * 0.08));
    }
    for (let y = 0; y < 16; y++) { t.set(0, y, [200, 170, 40]); t.set(15, y, [200, 170, 40]); }
  },
  conveyorSide(t) {
    t.noise([120, 126, 134], 0.06);
    for (let x = 0; x < 16; x++) { t.set(x, 0, [200, 170, 40]); t.set(x, 15, [70, 70, 76]); }
    for (const x of [2, 13]) t.set(x, 7, [70, 70, 76]);
  },
  elfWallpaper(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const stripe = x % 8 === 0 || x % 8 === 1;
      t.set(x, y, tint(stripe ? [190, 36, 44] : [40, 116, 62], 0.95 + t.r() * 0.06));
    }
    for (const [x, y] of [[4, 3], [4, 11], [12, 7], [12, 15]]) { t.set(x, y, [250, 214, 80]); t.set(x + 1, y, [250, 214, 80]); t.set(x, y + 1, [250, 214, 80]); t.set(x + 1, y + 1, [250, 214, 80]); }
  },
  workshopFloor(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const c = ((x >> 2) + (y >> 2)) % 2 ? [168, 44, 44] : [42, 108, 58];
      t.set(x, y, tint(c, (x % 4 === 3 || y % 4 === 3 ? 0.85 : 1) * (0.94 + t.r() * 0.1)));
    }
  },
  fireplace(t) {
    Paint.bricks(t);
    for (let y = 4; y < 16; y++) for (let x = 3; x < 13; x++) {
      const flame = (15 - y) * 0.3 + Math.sin(x * 1.7) * 1.2 + t.r() * 1.5;
      t.set(x, y, flame > 2.5 ? [255, 236, 120] : flame > 1.3 ? [255, 150, 40] : flame > 0.4 ? [220, 70, 20] : [40, 22, 16]);
    }
    for (let x = 3; x < 13; x++) t.set(x, 15, [70, 40, 20]);
  },
  frostedGlass(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const edge = x === 0 || y === 0 || x === 15 || y === 15;
      t.set(x, y, edge ? [236, 244, 252] : tint([228, 238, 250], 0.96 + t.r() * 0.08), edge ? 235 : 140 + t.ri(40));
    }
  },
  snowBricks(t) {
    t.noise([196, 212, 232], 0.05);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4, off = (row % 2) * 4;
      for (let b = -1; b <= 2; b++) for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 7; xx++)
        t.set(b * 8 + off + xx, y0 + yy, tint([240, 246, 252], (yy === 0 ? 1.03 : 1) * (0.97 + t.r() * 0.05)));
    }
  },
  paperSnowflake(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.set(x, y, [0, 0, 0], 0);
    const W = [250, 250, 255];
    for (let i = 1; i < 15; i++) { t.set(i, 7, W); t.set(7, i, W); }
    for (let i = 3; i < 12; i++) { t.set(i, i, W); t.set(i, 14 - i, W); }
    for (const [x, y] of [[5, 6], [5, 8], [9, 6], [9, 8], [6, 5], [8, 5], [6, 9], [8, 9], [2, 6], [2, 8], [12, 6], [12, 8], [6, 2], [8, 2], [6, 12], [8, 12]]) t.set(x, y, W);
  },
  cookie(t) {
    t.noise([214, 168, 108], 0.1);
    for (let k = 0; k < 6; k++) {
      const x = t.ri(15), y = t.ri(15);
      t.set(x, y, [78, 48, 30]); t.set(x + 1, y, [70, 42, 26]); t.set(x, y + 1, [70, 42, 26]);
    }
  },
  chocolate(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let f = 1;
      if (x % 8 === 0 || y % 8 === 0) f = 1.2; else if (x % 8 === 7 || y % 8 === 7) f = 0.75;
      t.set(x, y, tint([98, 58, 36], f * (0.96 + t.r() * 0.06)));
    }
  },
  marshmallow(t) { t.noise([250, 244, 238], 0.04); t.specks(10, [250, 226, 232], 0.05); },
  swirlCandy(t) { spiral(t, [[240, 80, 120], [250, 240, 240], [90, 180, 240], [250, 220, 90], [130, 210, 120]], 0); },
  asphalt(t) { t.noise([58, 58, 62], 0.18); t.specks(10, [92, 92, 96]); },
  roadLine(t) {
    Paint.asphalt(t);
    for (let y = 0; y < 16; y++) for (const x of [7, 8]) t.set(x, y, tint([240, 198, 40], 0.95 + t.r() * 0.08));
  },
  roadLineX(t) {
    Paint.asphalt(t);
    for (let x = 0; x < 16; x++) for (const y of [7, 8]) t.set(x, y, tint([240, 198, 40], 0.95 + t.r() * 0.08));
  },
  sidewalk(t) {
    t.noise([172, 172, 168], 0.06);
    for (let i = 0; i < 16; i++) { t.set(i, 0, [134, 134, 132]); t.set(0, i, [134, 134, 132]); t.set(i, 8, [150, 150, 148]); }
  },
  concrete(t) { t.noise([152, 152, 150], 0.08); t.specks(8, [130, 130, 128]); },
  brownstone(t) {
    t.noise([122, 76, 60], 0.12);
    for (let x = 0; x < 16; x++) { t.set(x, 7, [96, 58, 46]); t.set(x, 15, [96, 58, 46]); }
    for (let y = 0; y < 8; y++) t.set(4, y, [96, 58, 46]);
    for (let y = 8; y < 16; y++) t.set(12, y, [96, 58, 46]);
  },
  // Lit windows decorated for Christmas: a wreath, a little tree, or candles on the sill
  windowWreath(t) {
    Paint.windowLit(t);
    for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5);
      if (r > 2.6 && r < 5.4) t.set(x, y, tint([40, 120, 52], 0.75 + t.r() * 0.45));
    }
    for (const a of [0.4, 1.6, 2.7, 3.9, 5.1]) t.set(Math.round(7.5 + Math.cos(a) * 4), Math.round(7.5 + Math.sin(a) * 4), [222, 36, 46]);
    for (const [x, y] of [[6, 11], [7, 11], [8, 11], [9, 11], [5, 12], [10, 12], [7, 12], [8, 12]]) t.set(x, y, [214, 30, 40]);
  },
  windowTree(t) {
    Paint.windowLit(t);
    const lights = [[255, 70, 70], [80, 150, 255], [255, 230, 90], [90, 230, 110]];
    for (let y = 4; y <= 12; y++) {
      const half = Math.floor((y - 3) * 0.55);
      for (let x = 7 - half; x <= 8 + half; x++) t.set(x, y, (x + y) % 4 === 0 ? lights[(x + y * 3) % 4] : tint([34, 110, 48], 0.8 + t.r() * 0.35));
    }
    t.set(7, 13, [96, 62, 34]); t.set(8, 13, [96, 62, 34]);
    for (const [x, y] of [[7, 2], [8, 2], [7, 3], [8, 3], [6, 3], [9, 3]]) t.set(x, y, [255, 214, 60]);
  },
  windowCandles(t) {
    Paint.windowLit(t);
    for (let x = 2; x < 14; x++) t.set(x, 12, [150, 40, 44]);
    for (const x of [4, 7, 11]) {
      for (let y = 8; y < 12; y++) t.set(x, y, [246, 240, 226]);
      t.set(x, 7, [255, 190, 60]); t.set(x, 6, [255, 246, 190]);
    }
  },
  windowLit(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const frame = x < 2 || y < 2 || x > 13 || y > 13 || x === 7 || x === 8 || y === 7;
      t.set(x, y, frame ? [54, 46, 42] : tint([255, 212, 128], 0.92 + t.r() * 0.1));
    }
  },
  windowDark(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const frame = x < 2 || y < 2 || x > 13 || y > 13 || x === 7 || x === 8 || y === 7;
      const refl = (x + y) % 9 < 2;
      t.set(x, y, frame ? [54, 46, 42] : tint(refl ? [130, 156, 186] : [70, 90, 122], 0.95 + t.r() * 0.08));
    }
  },
  limestone(t) {
    t.noise([208, 200, 182], 0.06);
    for (let x = 0; x < 16; x++) { t.set(x, 0, [180, 172, 156]); t.set(x, 8, [186, 178, 162]); }
  },
  steel(t) {
    t.noise([112, 118, 126], 0.07);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) { t.set(x, y, [160, 166, 174]); t.set(x + 1, y + 1, [70, 74, 80]); }
  },
  taxiYellow(t) { t.noise([246, 196, 24], 0.06); },
  taxiChecker(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, ((x >> 2) + (y >> 2)) % 2 ? [30, 30, 30] : [240, 240, 236]);
  },
  tire(t) {
    t.noise([32, 32, 34], 0.15);
    for (let y = 0; y < 16; y += 3) for (let x = 0; x < 16; x++) t.mul(x, y, 0.7);
  },
  headlight(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5);
      t.set(x, y, r < 5 ? tint([255, 252, 220], 1 - r * 0.03) : r < 6.5 ? [190, 190, 196] : [246, 196, 24]);
    }
  },
  awning(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, tint((x >> 2) % 2 ? [248, 244, 240] : [200, 34, 40], (y > 13 ? 0.85 : 1) * (0.96 + t.r() * 0.06)));
  },
  neon(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.min(Math.abs(y - 7.5), Math.abs(x - 7.5));
      t.set(x, y, d < 1.5 ? tint(c, 1.4) : tint(c, 0.85 + t.r() * 0.08));
    }
  },
  rinkIce(t) {
    t.noise([226, 238, 250], 0.03);
    for (let k = 0; k < 4; k++) { const x = t.ri(16), y = t.ri(16); for (let i = 0; i < 5; i++) t.set(x + i, y + (i >> 1), [244, 250, 255]); }
  },
  subwayTile(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const row = y >> 2, grout = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7;
      t.set(x, y, grout ? [150, 150, 146] : tint([238, 238, 232], 0.97 + t.r() * 0.05));
    }
  },
  tunnelLight(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, (x < 2 || x > 13 || y < 2 || y > 13) ? [120, 120, 124] : [255, 250, 228]);
  },
  ironPost(t) { t.noise([38, 38, 44], 0.2); for (let y = 0; y < 16; y++) t.set(7, y, [64, 64, 72]); },
  darkBrick(t) {
    t.noise([90, 86, 82], 0.08);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4, off = (row % 2) * 4;
      for (let b = -1; b <= 2; b++) {
        const bc = tint([104, 48, 40], 0.85 + t.r() * 0.3);
        for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 7; xx++) t.set(b * 8 + off + xx, y0 + yy, tint(bc, 0.95 + t.r() * 0.1));
      }
    }
  },
  redCarpet(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      t.set(x, y, tint([172, 26, 38], ((x + y) % 3 === 0 ? 0.9 : 1) * (0.96 + t.r() * 0.06)));
  },
  cardboard(t) {
    t.noise([190, 150, 102], 0.08);
    for (let x = 0; x < 16; x++) for (const y of [7, 8]) t.set(x, y, [214, 190, 140]);
  },
  skyGlass(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const mull = x % 8 === 0 || y % 8 === 0;
      t.set(x, y, mull ? [70, 76, 86] : tint(mixc([62, 108, 168], [130, 178, 224], ((x % 8) + (y % 8)) / 14), 0.97 + t.r() * 0.05));
    }
  },
  jingleBell(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.set(x, y, [0, 0, 0], 0);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 8.5);
      if (d < 6) t.set(x, y, tint([246, 196, 40], Math.max(0.6, 1.3 - Math.hypot(x - 5.5, y - 6.5) * 0.08)));
    }
    for (let x = 4; x < 12; x++) t.set(x, 10, [120, 80, 10]);
    t.set(7, 12, [70, 40, 0]); t.set(8, 12, [70, 40, 0]);
    for (const [x, y] of [[7, 1], [8, 1], [6, 2], [9, 2]]) t.set(x, y, [160, 160, 170]);
    for (const [x, y] of [[4, 2], [5, 2], [5, 3], [10, 2], [11, 2], [10, 3], [6, 3], [9, 3], [7, 3], [8, 3]]) t.set(x, y, [214, 30, 42]);
  },
  portal(t, phase, a, b) { spiral(t, [a, b, tint(a, 1.3)], -(phase || 0), 205); },
});


// Cozy bed: a red quilt with a white pillow on top, a wooden frame on the sides.
Object.assign(Paint, {
  bedTop(t) {
    t.noise([196, 34, 44], 0.07);
    for (let y = 0; y < 5; y++) for (let x = 1; x < 15; x++) t.set(x, y, tint([244, 244, 238], 0.95 + t.r() * 0.06));
    for (let x = 1; x < 15; x++) t.mul(x, 4, 0.85);
    for (let y = 5; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 6 === 0) t.mul(x, y, 0.82);
    for (let x = 0; x < 16; x++) t.set(x, 6, tint([250, 250, 250], 0.95 + t.r() * 0.05));
    for (let i = 0; i < 16; i++) { t.set(0, i, [120, 78, 44]); t.set(15, i, [120, 78, 44]); }
  },
  bedSide(t) {
    t.noise([196, 34, 44], 0.07);
    for (let x = 0; x < 16; x++) { t.set(x, 0, [250, 250, 250]); t.set(x, 7, tint([250, 250, 250], 0.95)); }
    for (let y = 8; y < 16; y++) for (let x = 0; x < 16; x++) t.set(x, y, tint([138, 92, 52], 0.9 + t.r() * 0.15));
    for (let x = 0; x < 16; x++) t.mul(x, 8, 0.75);
    for (const x of [0, 1, 14, 15]) for (let y = 8; y < 16; y++) t.mul(x, y, 0.8);
  },
});

// The Hobbs apartment and the Greenway Press mailroom
const WOOD_DOOR = [112, 62, 34];
function doorPanels(t, y0, y1) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) t.set(x, y, tint(WOOD_DOOR, 0.92 + t.r() * 0.12));
  for (let y = 0; y < 16; y++) { t.set(0, y, tint(WOOD_DOOR, 0.6)); t.set(15, y, tint(WOOD_DOOR, 0.6)); }
  for (const [a, b] of [[2, 6], [9, 13]]) {
    for (let y = y0; y <= y1; y++) { t.set(a, y, tint(WOOD_DOOR, 0.7)); t.set(b, y, tint(WOOD_DOOR, 1.25)); }
    for (let x = a; x <= b; x++) { t.set(x, y0, tint(WOOD_DOOR, 0.7)); t.set(x, y1, tint(WOOD_DOOR, 1.25)); }
  }
}
Object.assign(Paint, {
  door(t) {
    doorPanels(t, 2, 13);
    t.set(12, 1, [222, 184, 70]); t.set(13, 1, [222, 184, 70]); t.set(12, 0, [160, 120, 40]);
  },
  doorTop(t) {
    doorPanels(t, 9, 15);
    for (let y = 2; y <= 6; y++) for (let x = 2; x <= 13; x++) t.set(x, y, tint([150, 190, 220], 0.9 + t.r() * 0.15));
    for (let x = 2; x <= 13; x++) t.set(x, 4, tint(WOOD_DOOR, 0.8));
    t.set(7, 11, [222, 184, 70]); t.set(8, 11, [222, 184, 70]); // brass knocker
  },
  stoveTop(t) {
    t.noise([40, 40, 44], 0.08);
    for (const [cx, cy] of [[4, 4], [11, 11], [4, 11]]) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const d = Math.hypot(x, y);
      if (d > 1.4 && d < 2.6) t.set(cx + x, cy + y, [90, 90, 96]);
    }
    // A pot of spaghetti on the back burner
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 11, y - 4);
      if (d < 4.2) t.set(x, y, d > 3.3 ? [170, 170, 178] : tint((x + y * 2) % 3 ? [240, 208, 110] : [212, 60, 40], 0.9 + t.r() * 0.15));
    }
  },
  stoveSide(t) {
    t.noise([236, 236, 232], 0.05);
    for (let x = 0; x < 16; x++) t.set(x, 2, [60, 60, 64]);
    for (const x of [3, 6, 9, 12]) t.set(x, 1, [30, 30, 30]);
    for (let y = 5; y <= 13; y++) for (let x = 2; x <= 13; x++) {
      const edge = y === 5 || y === 13 || x === 2 || x === 13;
      t.set(x, y, edge ? [150, 150, 150] : tint([50, 36, 30], 0.9 + t.r() * 0.2));
    }
    for (let x = 3; x <= 12; x++) t.set(x, 4, [190, 190, 196]);
  },
  mailCartTop(t) {
    t.noise([96, 100, 108], 0.08);
    for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) t.set(x, y, tint([226, 222, 210], 0.92 + t.r() * 0.1));
    for (let k = 0; k < 7; k++) {
      const x = 2 + t.ri(9), y = 2 + t.ri(10), c = [[250, 250, 246], [214, 196, 160], [244, 236, 200]][k % 3];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) t.set(x + i, y + j, c);
      t.set(x + 3, y, [200, 40, 40]);
    }
  },
  mailCartSide(t) {
    t.noise([120, 120, 128], 0.1);
    for (let y = 0; y < 16; y++) { t.set(0, y, [60, 60, 66]); t.set(15, y, [60, 60, 66]); }
    for (let x = 0; x < 16; x++) { t.set(x, 0, [60, 60, 66]); t.set(x, 15, [40, 40, 44]); }
    for (let y = 5; y <= 8; y++) for (let x = 1; x < 15; x++) t.set(x, y, [36, 70, 150]);
    for (let x = 3; x < 13; x += 2) t.set(x, 6, [250, 250, 250]);
    for (const x of [3, 12]) { t.set(x, 14, [20, 20, 20]); t.set(x, 13, [20, 20, 20]); }
  },
  mailCubby(t, c) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const frame = x % 5 === 0 || y % 5 === 0;
      t.set(x, y, frame ? tint(c, 0.9 + t.r() * 0.15) : tint([46, 32, 22], 0.9 + t.r() * 0.2));
    }
    for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) if (t.r() < 0.7)
      for (let i = 1; i < 5; i++) t.set(cx * 5 + i, cy * 5 + 2 + (i % 2) - (t.r() < 0.5 ? 1 : 0), [246, 244, 236]);
  },
  parquet(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = Math.floor((x + y) / 4) % 2, along = band ? (x - y + 32) % 8 : (x + y) % 8;
      t.set(x, y, tint(band ? [150, 96, 52] : [132, 82, 44], (along === 0 ? 0.78 : 1) * (0.93 + t.r() * 0.1)));
    }
  },
  wallpaper(t) {
    t.noise([232, 220, 190], 0.04);
    for (let y = 0; y < 16; y++) for (const x of [3, 11]) t.set(x, y, tint([196, 160, 110], 0.95 + t.r() * 0.08));
    for (const [x, y] of [[7, 3], [6, 4], [8, 4], [7, 5], [15, 11], [14, 12], [0, 12], [15, 13]]) t.set(x, y, [160, 60, 60]);
  },
  kitchenTile(t) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dark = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
      t.set(x, y, tint(dark ? [40, 40, 46] : [236, 234, 226], (x % 4 === 3 || y % 4 === 3 ? 0.88 : 1) * (0.96 + t.r() * 0.06)));
    }
  },
});

const PORTAL_COLORS = {
  portal_northpole: [[220, 40, 60], [250, 240, 240]],
  portal_journey: [[240, 110, 170], [110, 220, 140]],
  portal_newyork: [[250, 200, 40], [255, 245, 200]],
};

TEXTURES.push(
  ['packed_snow', Paint.packedSnow],
  ['blue_ice', Paint.blueIce],
  ['candy_cane', Paint.candyCane],
  ['candy_cane_top', Paint.candyCaneTop],
  ['green_cane', Paint.greenCane],
  ['peppermint', Paint.peppermint],
  ['gingerbread', Paint.gingerbread],
  ['gingerbread_bricks', Paint.gingerbreadBricks],
  ['icing', Paint.icing],
  ['sugar_snow', Paint.sugarSnow],
  ['gumdrop_red', t => Paint.gumdrop(t, [214, 40, 50])],
  ['gumdrop_green', t => Paint.gumdrop(t, [60, 170, 70])],
  ['gumdrop_yellow', t => Paint.gumdrop(t, [240, 200, 40])],
  ['gumdrop_purple', t => Paint.gumdrop(t, [140, 60, 190])],
  ['gumdrop_orange', t => Paint.gumdrop(t, [240, 130, 30])],
  ['gift_red', t => Paint.gift(t, [196, 30, 40])],
  ['gift_red_top', t => Paint.giftTop(t, [196, 30, 40])],
  ['gift_green', t => Paint.gift(t, [36, 130, 60])],
  ['gift_green_top', t => Paint.giftTop(t, [36, 130, 60])],
  ['gift_blue', t => Paint.gift(t, [40, 80, 180])],
  ['gift_blue_top', t => Paint.giftTop(t, [40, 80, 180])],
  ['xmas_lights', Paint.xmasLights],
  ['festive_leaves', Paint.festiveLeaves],
  ['wreath', Paint.wreath],
  ['ornament_red', t => Paint.ornament(t, [200, 30, 40])],
  ['ornament_gold', t => Paint.ornament(t, [230, 180, 40])],
  ['star', Paint.star],
  ['workbench_top', Paint.workbenchTop],
  ['conveyor_top', Paint.conveyorTop],
  ['conveyor_side', Paint.conveyorSide],
  ['elf_wallpaper', Paint.elfWallpaper],
  ['workshop_floor', Paint.workshopFloor],
  ['fireplace', Paint.fireplace],
  ['frosted_glass', Paint.frostedGlass],
  ['snow_bricks', Paint.snowBricks],
  ['paper_snowflake', Paint.paperSnowflake],
  ['cookie', Paint.cookie],
  ['chocolate', Paint.chocolate],
  ['marshmallow', Paint.marshmallow],
  ['swirl_candy', Paint.swirlCandy],
  ['asphalt', Paint.asphalt],
  ['road_line', Paint.roadLine],
  ['road_line_x', Paint.roadLineX],
  ['sidewalk', Paint.sidewalk],
  ['concrete', Paint.concrete],
  ['brownstone', Paint.brownstone],
  ['window_lit', Paint.windowLit],
  ['window_dark', Paint.windowDark],
  ['window_wreath', Paint.windowWreath],
  ['window_tree', Paint.windowTree],
  ['window_candles', Paint.windowCandles],
  ['limestone', Paint.limestone],
  ['steel', Paint.steel],
  ['taxi_yellow', Paint.taxiYellow],
  ['taxi_checker', Paint.taxiChecker],
  ['tire', Paint.tire],
  ['headlight', Paint.headlight],
  ['awning', Paint.awning],
  ['neon_red', t => Paint.neon(t, [230, 40, 60])],
  ['neon_blue', t => Paint.neon(t, [50, 120, 240])],
  ['rink_ice', Paint.rinkIce],
  ['subway_tile', Paint.subwayTile],
  ['tunnel_light', Paint.tunnelLight],
  ['iron_post', Paint.ironPost],
  ['dark_brick', Paint.darkBrick],
  ['red_carpet', Paint.redCarpet],
  ['cardboard', Paint.cardboard],
  ['sky_glass', Paint.skyGlass],
  ['jingle_bell', Paint.jingleBell],
  ['bed_top', Paint.bedTop],
  ['bed_side', Paint.bedSide],
  ['door', Paint.door],
  ['door_top', Paint.doorTop],
  ['stove_top', Paint.stoveTop],
  ['stove_side', Paint.stoveSide],
  ['mail_cart_top', Paint.mailCartTop],
  ['mail_cart_side', Paint.mailCartSide],
  ['cubby_red', t => Paint.mailCubby(t, [200, 40, 46])],
  ['cubby_green', t => Paint.mailCubby(t, [40, 150, 70])],
  ['cubby_blue', t => Paint.mailCubby(t, [50, 100, 210])],
  ['cubby_yellow', t => Paint.mailCubby(t, [236, 190, 40])],
  ['parquet', Paint.parquet],
  ['wallpaper', Paint.wallpaper],
  ['kitchen_tile', Paint.kitchenTile],
  ...Object.keys(PORTAL_COLORS).map(k => [k, (t, ph) => Paint.portal(t, ph, PORTAL_COLORS[k][0], PORTAL_COLORS[k][1])]),
);

// Portals swirl along with the water animation.
const _baseAnimate = animateAtlas;
animateAtlas = function (seconds) {
  for (const k of Object.keys(PORTAL_COLORS)) {
    const i = TEXTURES.findIndex(e => e[0] === k);
    paintTile(Atlas.ctx, i, k, TEXTURES[i][1], (seconds / 2) % 1);
  }
  _baseAnimate(seconds);
};
