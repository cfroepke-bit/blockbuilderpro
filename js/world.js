'use strict';
// Chunk storage, block get/set, player edits, and streaming chunks in and out around the player.

function ckey(cx, cz) { return (cx + 32768) * 65536 + (cz + 32768); }

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.data = new Uint8Array(CH * CH * WH);
    this.hm = new Int16Array(CH * CH);  // highest sky-blocking block per column
    this.topY = 0;                       // highest non-air block in chunk
    this.lights = [];                    // [x, y, z, level] in world coords
    this.dirty = true;
    this.meshed = false;
    this.meshSolid = null;
    this.meshTrans = null;
  }

  updateColumn(lx, lz) {
    const d = this.data;
    let h = -1;
    for (let y = WH - 1; y >= 0; y--) {
      if (SKY_BLOCK[d[(y * CH + lz) * CH + lx]]) { h = y; break; }
    }
    this.hm[lz * CH + lx] = h;
  }

  scanLights() {
    const d = this.data;
    this.lights = [];
    for (let i = 0; i < d.length; i++) {
      const l = LIGHT[d[i]];
      if (l) {
        const lx = i % CH, lz = Math.floor(i / CH) % CH, y = Math.floor(i / (CH * CH));
        this.lights.push([this.cx * CH + lx, y, this.cz * CH + lz, l]);
      }
    }
  }

  recompute() {
    const d = this.data;
    let top = 0;
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      this.updateColumn(lx, lz);
      for (let y = WH - 1; y > top; y--) {
        if (d[(y * CH + lz) * CH + lx]) { top = y; break; }
      }
    }
    this.topY = top;
    this.scanLights();
  }
}

class World {
  constructor(gen, scene, mats) {
    this.gen = gen;       // any realm generator with generate(chunk)
    this.seed = gen.seed;
    this.scene = scene;
    this.mats = mats;
    this.chunks = new Map();
    this.edits = new Map(); // chunk key -> Map(blockIndex -> id)
    this.radius = 6;
    this.order = [];
    this.pcx = null; this.pcz = null; this._orderRadius = -1;
    this.urgent = new Set();
    this._last = null;
    this._frame = 0;
  }

  getChunk(cx, cz) {
    const l = this._last;
    if (l && l.cx === cx && l.cz === cz) return l;
    const c = this.chunks.get(ckey(cx, cz));
    if (c) this._last = c;
    return c;
  }

  getBlock(x, y, z) {
    if (y < 0) return B.bedrock;
    if (y >= WH) return 0;
    const c = this.getChunk(x >> 4, z >> 4);
    if (!c) return 0;
    return c.data[(y * CH + (z & 15)) * CH + (x & 15)];
  }

  isLoaded(x, z) {
    const c = this.getChunk(Math.floor(x) >> 4, Math.floor(z) >> 4);
    return !!(c && c.meshed);
  }

  setBlock(x, y, z, id) {
    if (y < 0 || y >= WH) return false;
    const cx = x >> 4, cz = z >> 4;
    const c = this.getChunk(cx, cz);
    if (!c) return false;
    const lx = x & 15, lz = z & 15, i = (y * CH + lz) * CH + lx;
    const old = c.data[i];
    if (old === id) return false;
    c.data[i] = id;

    const k = ckey(cx, cz);
    let m = this.edits.get(k);
    if (!m) { m = new Map(); this.edits.set(k, m); }
    m.set(i, id);

    c.updateColumn(lx, lz);
    if (id && y > c.topY) c.topY = y;
    if (LIGHT[old] || LIGHT[id]) c.scanLights();

    // Chunks whose meshes can see this block (borders + AO corners)
    const mark = new Set([c]);
    const xs = lx === 0 ? [-1, 0] : lx === 15 ? [0, 1] : [0];
    const zs = lz === 0 ? [-1, 0] : lz === 15 ? [0, 1] : [0];
    for (const dx of xs) for (const dz of zs) {
      const n = this.getChunk(cx + dx, cz + dz);
      if (n) mark.add(n);
    }
    // Light changes: any lamp within reach means neighbouring meshes need relighting
    let lightNear = LIGHT[old] || LIGHT[id];
    if (!lightNear) {
      outer: for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const n = this.getChunk(cx + dx, cz + dz);
        if (!n) continue;
        for (const L of n.lights) {
          if (Math.abs(L[0] - x) + Math.abs(L[1] - y) + Math.abs(L[2] - z) <= LMAX + 1) { lightNear = true; break outer; }
        }
      }
    }
    if (lightNear) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const n = this.getChunk(cx + dx, cz + dz);
        if (!n) continue;
        const bx = Math.max(n.cx * CH - x, 0, x - (n.cx * CH + 15));
        const bz = Math.max(n.cz * CH - z, 0, z - (n.cz * CH + 15));
        if (bx + bz <= LMAX + 1) mark.add(n);
      }
    }
    for (const n of mark) { n.dirty = true; this.urgent.add(n); }
    return true;
  }

  generateChunk(cx, cz) {
    const c = new Chunk(cx, cz);
    this.gen.generate(c);
    const m = this.edits.get(ckey(cx, cz));
    if (m) for (const [i, id] of m) c.data[i] = id;
    c.recompute();
    this.chunks.set(ckey(cx, cz), c);
    return c;
  }

  neighborsReady(c) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
      if (!this.getChunk(c.cx + dx, c.cz + dz)) return false;
    return true;
  }

  buildOrder() {
    const R = this.radius, G = R + 1;
    const list = [];
    for (let dz = -G; dz <= G; dz++) for (let dx = -G; dx <= G; dx++) {
      const d2 = dx * dx + dz * dz;
      list.push([dx, dz, d2, d2 <= (R + 0.5) * (R + 0.5)]);
    }
    list.sort((a, b) => a[2] - b[2]);
    this.order = list;
    this._orderRadius = R;
  }

  meshChunk(c) {
    const m = buildChunkMesh(this, c);
    this.applyMesh(c, 'meshSolid', m.solid, this.mats.solid, 0);
    this.applyMesh(c, 'meshTrans', m.trans, this.mats.trans, 1);
    c.dirty = false;
    c.meshed = true;
    if (this.onMeshed) this.onMeshed(c);
  }

  applyMesh(c, field, arr, mat, order) {
    const old = c[field];
    if (old) { this.scene.remove(old); old.geometry.dispose(); c[field] = null; }
    if (arr.count === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr.pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(arr.uv, 2));
    g.setAttribute('light', new THREE.BufferAttribute(arr.light, 3));
    g.setIndex(new THREE.BufferAttribute(arr.idx, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(c.cx * CH, 0, c.cz * CH);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.renderOrder = order;
    this.scene.add(mesh);
    c[field] = mesh;
  }

  disposeChunk(c) {
    for (const f of ['meshSolid', 'meshTrans']) {
      if (c[f]) { this.scene.remove(c[f]); c[f].geometry.dispose(); c[f] = null; }
    }
    if (this._last === c) this._last = null;
    this.chunks.delete(ckey(c.cx, c.cz));
  }

  dispose() {
    for (const c of [...this.chunks.values()]) this.disposeChunk(c);
  }

  // Stream chunks around the player within a time budget (ms).
  update(px, pz, budget) {
    const t0 = performance.now();
    const pcx = Math.floor(px) >> 4, pcz = Math.floor(pz) >> 4;
    if (this._orderRadius !== this.radius) this.buildOrder();
    this.pcx = pcx; this.pcz = pcz;

    // Player edits are remeshed immediately so building feels instant
    if (this.urgent.size) {
      for (const c of this.urgent) if (c.dirty && this.chunks.has(ckey(c.cx, c.cz)) && this.neighborsReady(c)) this.meshChunk(c);
      this.urgent.clear();
    }

    // Generate missing chunks (nearest first)
    const genBudget = budget * 0.5;
    for (const o of this.order) {
      if (performance.now() - t0 > genBudget) break;
      const cx = pcx + o[0], cz = pcz + o[1];
      if (!this.getChunk(cx, cz)) this.generateChunk(cx, cz);
    }

    // Mesh dirty chunks (nearest first)
    let meshedOne = false;
    for (const o of this.order) {
      if (!o[3]) continue;
      if (meshedOne && performance.now() - t0 > budget) break;
      const c = this.getChunk(pcx + o[0], pcz + o[1]);
      if (c && c.dirty && this.neighborsReady(c)) { this.meshChunk(c); meshedOne = true; }
    }

    // Unload far chunks now and then
    if (++this._frame % 60 === 0) {
      const lim = this.radius + 3;
      for (const c of [...this.chunks.values()]) {
        if (Math.abs(c.cx - pcx) > lim || Math.abs(c.cz - pcz) > lim) this.disposeChunk(c);
      }
    }
  }

  // Fraction of chunks within radius r that are meshed (used by the loading screen)
  progress(px, pz, r) {
    const pcx = Math.floor(px) >> 4, pcz = Math.floor(pz) >> 4;
    let total = 0, done = 0;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > r * r) continue;
      total++;
      const c = this.getChunk(pcx + dx, pcz + dz);
      if (c && c.meshed) done++;
    }
    return done / total;
  }

  // Highest solid block in a loaded column, or -1
  surfaceY(x, z) {
    for (let y = WH - 1; y >= 0; y--) if (SOLID[this.getBlock(x, y, z)]) return y;
    return -1;
  }

  serializeEdits() {
    const out = {};
    for (const [k, m] of this.edits) {
      if (!m.size) continue;
      const arr = [];
      for (const [i, id] of m) arr.push(i, id);
      out[k] = arr;
    }
    return out;
  }

  loadEdits(obj) {
    this.edits.clear();
    if (!obj) return;
    for (const k of Object.keys(obj)) {
      const arr = obj[k], m = new Map();
      for (let j = 0; j + 1 < arr.length; j += 2) m.set(arr[j], arr[j + 1]);
      this.edits.set(Number(k), m);
    }
  }
}

// Edit maps (chunk key -> Map(blockIndex -> id)) to/from plain JSON objects.
function serializeEditMap(edits) {
  const out = {};
  for (const [k, m] of edits) {
    if (!m.size) continue;
    const arr = [];
    for (const [i, id] of m) arr.push(i, id);
    out[k] = arr;
  }
  return out;
}

function parseEditMap(obj) {
  const edits = new Map();
  if (!obj) return edits;
  for (const k of Object.keys(obj)) {
    const arr = obj[k], m = new Map();
    for (let j = 0; j + 1 < arr.length; j += 2) m.set(arr[j], BLOCKS[arr[j + 1]] ? arr[j + 1] : 0); // removed blocks become air
    edits.set(Number(k), m);
  }
  return edits;
}

// Voxel ray traversal (Amanatides & Woo). Returns the first non-liquid block hit.
function raycast(world, ox, oy, oz, dx, dy, dz, maxDist) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tdz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
  let tmx = dx !== 0 ? (dx > 0 ? (x + 1 - ox) : (ox - x)) * tdx : Infinity;
  let tmy = dy !== 0 ? (dy > 0 ? (y + 1 - oy) : (oy - y)) * tdy : Infinity;
  let tmz = dz !== 0 ? (dz > 0 ? (z + 1 - oz) : (oz - z)) * tdz : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  while (t <= maxDist) {
    const id = world.getBlock(x, y, z);
    if (id !== 0 && !LIQUID[id]) return { x, y, z, nx, ny, nz, id };
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
    else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
    else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
  }
  return null;
}
