'use strict';
// Minimap (top-left corner) and full realm map (M). Terrain is drawn from chunks the player has loaded;
// landmarks are always shown so you know where to head. Buddy is the gold star.

const MapView = {
  colors: null,
  tiles: {},          // realm id -> Map(chunk key -> { cx, cz, cv })
  MAX_TILES: 5000,

  init() {
    const img = Atlas.ctx.getImageData(0, 0, Atlas.canvas.width, Atlas.canvas.height).data;
    const W = Atlas.canvas.width;
    this.colors = [];
    for (const d of BLOCKS) {
      if (!d) continue;
      const t = d.tiles[2], tx = (t % ATLAS_COLS) * TILE, ty = Math.floor(t / ATLAS_COLS) * TILE;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const i = ((ty + y) * W + tx + x) * 4;
        if (img[i + 3] < 20) continue;
        r += img[i]; g += img[i + 1]; b += img[i + 2]; n++;
      }
      this.colors[d.id] = n ? [r / n, g / n, b / n] : [200, 220, 230];
    }
  },

  // Called whenever a chunk is (re)meshed: draw its top-down colors into a 16x16 tile.
  addChunk(realm, c) {
    let m = this.tiles[realm];
    if (!m) m = this.tiles[realm] = new Map();
    const k = (c.cx + 32768) * 65536 + (c.cz + 32768);
    let t = m.get(k);
    if (!t) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = CH;
      t = { cx: c.cx, cz: c.cz, cv };
      if (m.size >= this.MAX_TILES) m.delete(m.keys().next().value);
    } else m.delete(k);
    m.set(k, t);
    const img = new ImageData(CH, CH), d = c.data;
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      let y = Math.min(WH - 1, c.topY, (REALMS[realm] && REALMS[realm].mapTop) || WH), id = 0;
      for (; y >= 0; y--) { id = d[(y * CH + lz) * CH + lx]; if (id && !BLOCKS[id].item && BLOCKS[id].render !== 'none') break; }
      const col = this.colors[id] || [0, 0, 0];
      let shade = Math.max(0.55, Math.min(1.25, 0.8 + (y - 40) * 0.008));
      if (LIQUID[id]) { // darker the deeper the water
        let depth = 0;
        while (y - depth > 0 && LIQUID[d[((y - depth) * CH + lz) * CH + lx]]) depth++;
        shade = Math.max(0.55, 1.05 - depth * 0.05);
      }
      const i = (lz * CH + lx) * 4;
      img.data[i] = col[0] * shade; img.data[i + 1] = col[1] * shade; img.data[i + 2] = col[2] * shade; img.data[i + 3] = 255;
    }
    t.cv.getContext('2d').putImageData(img, 0, 0);
  },

  drawTiles(g, realm, ox, oz, s, W, H) {
    const m = this.tiles[realm];
    if (!m) return;
    const size = CH * s + 0.6;
    for (const t of m.values()) {
      const sx = (t.cx * CH - ox) * s, sy = (t.cz * CH - oz) * s;
      if (sx > W || sy > H || sx + size < 0 || sy + size < 0) continue;
      g.drawImage(t.cv, sx, sy, size, size);
    }
  },

  star(g, x, y, r, fill = '#ffd75e') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.lineWidth = Math.max(1.5, r * 0.22); g.strokeStyle = '#5a2a00'; g.stroke();
  },

  heading(g, x, y, yaw, len) {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    const tx = x + dx * len, ty = y + dz * len;
    const px = -dz, pz = dx;
    g.beginPath();
    g.moveTo(tx + dx * 5, ty + dz * 5);
    g.lineTo(tx + px * 4, ty + pz * 4);
    g.lineTo(tx - px * 4, ty - pz * 4);
    g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 1.2; g.strokeStyle = '#333'; g.stroke();
  },

  emoji(g, text, x, y, size, alpha = 1) {
    g.globalAlpha = alpha;
    g.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x, y);
    g.globalAlpha = 1;
  },

  // Round minimap centered on Buddy, north up.
  drawMini(cv, realm, inst, player) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, s = 1.25;
    const px = player.pos.x, pz = player.pos.z;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#3b4656'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    this.drawTiles(g, realm, px - W / 2 / s, pz - H / 2 / s, s, W, H);
    // Landmarks: inside the circle, or pinned to its edge pointing the way
    const R = W / 2 - 14;
    for (const lm of inst.landmarks || []) {
      let x = (lm.x - px) * s, y = (lm.z - pz) * s;
      const d = Math.hypot(x, y);
      if (d <= R) this.emoji(g, lm.icon, W / 2 + x, H / 2 + y, 15);
      else { x = x / d * R; y = y / d * R; this.emoji(g, lm.icon, W / 2 + x, H / 2 + y, 11, 0.75); }
    }
    if (G.waypoint && G.waypoint.realm === realm) {
      let x = (G.waypoint.x + 0.5 - px) * s, y = (G.waypoint.z + 0.5 - pz) * s;
      const d = Math.hypot(x, y);
      if (d > R) { x = x / d * R; y = y / d * R; }
      this.emoji(g, '📍', W / 2 + x, H / 2 + y - 6, 16);
    }
    this.heading(g, W / 2, H / 2, player.yaw, 13);
    this.star(g, W / 2, H / 2, 8);
    g.restore();
    // Candy-cane rim
    g.lineWidth = 5;
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.arc(W / 2, H / 2, W / 2 - 3, i / 24 * Math.PI * 2, (i + 1) / 24 * Math.PI * 2);
      g.strokeStyle = i % 2 ? '#ffffff' : '#d21f35';
      g.stroke();
    }
    g.fillStyle = '#fff'; g.font = 'bold 11px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText('N', W / 2, 9);
  },

  // Whole-realm map with labels for every landmark. player is null when looking at a realm you're not in.
  drawFull(cv, realm, inst, player, view, wp) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    if (!view) {
      // First look: fit every landmark, Buddy and the arrival point
      const pts = [...(inst.landmarks || []), ...(player ? [{ x: player.pos.x, z: player.pos.z }] : []), { x: inst.arrival.x, z: inst.arrival.z }];
      let x0 = Math.min(...pts.map(p => p.x)) - 40, x1 = Math.max(...pts.map(p => p.x)) + 40;
      let z0 = Math.min(...pts.map(p => p.z)) - 40, z1 = Math.max(...pts.map(p => p.z)) + 40;
      if (x1 - x0 < 160) { const c = (x0 + x1) / 2; x0 = c - 80; x1 = c + 80; }
      if (z1 - z0 < 160) { const c = (z0 + z1) / 2; z0 = c - 80; z1 = c + 80; }
      view = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, s: Math.min(W / (x1 - x0), H / (z1 - z0)) };
    }
    const s = view.s;
    const ox = view.cx - W / 2 / s, oz = view.cz - H / 2 / s;
    const toX = x => (x - ox) * s, toY = z => (z - oz) * s;
    g.fillStyle = '#2c3542'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    this.drawTiles(g, realm, ox, oz, s, W, H);
    // Icons first, then labels placed so they never overlap (staggered above/below with a pointer line)
    const lms = inst.landmarks || [];
    for (const lm of lms) this.emoji(g, lm.icon, toX(lm.x), toY(lm.z), 22);
    g.font = 'bold 13px "Segoe UI", sans-serif';
    const bx = player ? toX(player.pos.x) : 0, by = player ? toY(player.pos.z) : 0;
    const placed = player ? [{ x: bx - 48, y: by - 32, w: 96, h: 18 }] : []; // keep room for "You are here"
    const hits = r => placed.some(p => r.x < p.x + p.w && r.x + r.w > p.x && r.y < p.y + p.h && r.y + r.h > p.y);
    const offsets = [14, -32, 36, -54, 58, -76, 80, -98];
    for (const lm of lms) {
      const x = toX(lm.x), y = toY(lm.z);
      const tw = g.measureText(lm.name).width;
      let rect = null, dy = offsets[0];
      for (const o of offsets) {
        const r = { x: Math.min(Math.max(4, x - tw / 2 - 5), W - tw - 14), y: y + o, w: tw + 10, h: 18 };
        if (!hits(r)) { rect = r; dy = o; break; }
      }
      if (!rect) rect = { x: Math.min(Math.max(4, x - tw / 2 - 5), W - tw - 14), y: y + dy, w: tw + 10, h: 18 };
      placed.push(rect);
      if (Math.abs(dy) > 14) {
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x, y + (dy > 0 ? 11 : -11)); g.lineTo(rect.x + rect.w / 2, dy > 0 ? rect.y : rect.y + rect.h); g.stroke();
      }
      g.fillStyle = 'rgba(10,16,14,.85)';
      g.fillRect(rect.x, rect.y, rect.w, rect.h);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(lm.name, rect.x + rect.w / 2, rect.y + 2);
    }
    if (player) {
      this.heading(g, bx, by, player.yaw, 18);
      this.star(g, bx, by, 13);
      g.font = 'bold 13px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillStyle = '#ffd75e'; g.fillText('You are here', bx, by - 15);
    }
    g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('N ↑', 10, 8);
    if (wp) {
      const wx = toX(wp.x + 0.5), wy = toY(wp.z + 0.5);
      if (player) {
        g.strokeStyle = 'rgba(255,215,94,.7)'; g.setLineDash([6, 6]); g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(wx, wy); g.stroke(); g.setLineDash([]);
      }
      this.emoji(g, '📍', wx, wy - 10, 26);
    }
    // Scale bar
    const len = [10, 25, 50, 100, 200, 500, 1000].find(l => l * s >= 70) || 1000;
    g.fillStyle = 'rgba(10,16,14,.75)'; g.fillRect(W - len * s - 24, H - 30, len * s + 16, 22);
    g.fillStyle = '#fff'; g.fillRect(W - len * s - 16, H - 14, len * s, 3);
    g.font = 'bold 11px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText(len + ' blocks', W - len * s / 2 - 16, H - 15);
    return view;
  },
};
