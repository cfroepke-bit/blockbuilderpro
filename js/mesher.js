'use strict';
// Turns chunk block data into triangle meshes with face culling, ambient occlusion,
// a simple skylight (from column heightmaps) and flood-filled block light from lamps.

const LMAX = 13; // max block light level (lamp)

const FACES = [
  { d: [1, 0, 0], shade: 0.78, c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], shade: 0.78, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], shade: 1.0, c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], shade: 0.55, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], shade: 0.9, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], shade: 0.9, c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
const FACE_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [0.5, 0.68, 0.84, 1.0];

// For each face corner: offsets (relative to the block) of the two side cells and the diagonal cell.
for (const F of FACES) {
  const axes = [0, 1, 2].filter(a => F.d[a] === 0);
  F.ao = F.c.map(c => {
    const s1 = F.d.slice(), s2 = F.d.slice();
    s1[axes[0]] += c[axes[0]] ? 1 : -1;
    s2[axes[1]] += c[axes[1]] ? 1 : -1;
    const cc = F.d.slice();
    cc[axes[0]] = s1[axes[0]]; cc[axes[1]] = s2[axes[1]];
    return [s1, s2, cc];
  });
}

const LIGHT_CURVE = new Float32Array(LMAX + 1);
for (let l = 0; l <= LMAX; l++) LIGHT_CURVE[l] = Math.pow(l / LMAX, 1.4);

// Padded copy of the chunk plus a 1-block border from its neighbours, and one extra
// layer below (y = -1, bedrock) and above (y = WH, air), so lookups never need bounds checks.
const PAD = CH + 2;
const PAD2 = PAD * PAD;
const padBlocks = new Uint8Array(PAD2 * (WH + 2));
const padLight = new Uint8Array(PAD2 * (WH + 2));
const padHeight = new Int16Array(PAD2);
padBlocks.fill(B.bedrock, 0, PAD2);

function pidx(x, y, z) { return ((y + 1) * PAD + (z + 1)) * PAD + (x + 1); }

for (const F of FACES) {
  F.off = F.d[1] * PAD2 + F.d[2] * PAD + F.d[0];
  F.aoOff = F.ao.map(list => list.map(o => o[1] * PAD2 + o[2] * PAD + o[0]));
}

// Scratch space for light flood fill
const FL_R = LMAX, FL_S = FL_R * 2 + 1;
const flVisited = new Int8Array(FL_S * FL_S * FL_S);
const flQ = new Int32Array(FL_S * FL_S * FL_S * 4);

function fillPad(world, chunk, yLim) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = world.getChunk(chunk.cx + dx, chunk.cz + dz);
    const xs = dx === -1 ? 15 : 0, xe = dx === 1 ? 0 : 15;
    const zs = dz === -1 ? 15 : 0, ze = dz === 1 ? 0 : 15;
    for (let lz = zs; lz <= ze; lz++) for (let lx = xs; lx <= xe; lx++) {
      const tx = lx + dx * CH, tz = lz + dz * CH;
      padHeight[(tz + 1) * PAD + (tx + 1)] = c ? c.hm[lz * CH + lx] : -1;
      let pi = pidx(tx, 0, tz);
      if (c) {
        const data = c.data;
        let ci = lz * CH + lx;
        for (let y = 0; y <= yLim; y++, pi += PAD2, ci += CH * CH) padBlocks[pi] = data[ci];
      } else {
        for (let y = 0; y <= yLim; y++, pi += PAD2) padBlocks[pi] = 0;
      }
    }
  }
}

// Breadth-first light spread from one source; records results inside the padded chunk.
function floodLight(world, sx, sy, sz, level, ox, oz, yLim) {
  flVisited.fill(0);
  const R = FL_R, S = FL_S;
  let head = 0, tail = 0;
  flQ[tail++] = sx; flQ[tail++] = sy; flQ[tail++] = sz; flQ[tail++] = level;
  flVisited[(R * S + R) * S + R] = level;
  while (head < tail) {
    const x = flQ[head++], y = flQ[head++], z = flQ[head++], l = flQ[head++];
    const px = x - ox, pz = z - oz;
    if (px >= -1 && px <= CH && pz >= -1 && pz <= CH && y <= yLim) {
      const i = pidx(px, y, pz);
      if (padLight[i] < l) padLight[i] = l;
    }
    if (l <= 1) continue;
    const nl = l - 1;
    for (let f = 0; f < 6; f++) {
      const d = FACES[f].d;
      const nx = x + d[0], ny = y + d[1], nz = z + d[2];
      if (ny < 0 || ny >= WH) continue;
      const v = ((nx - sx + R) * S + (ny - sy + R)) * S + (nz - sz + R);
      if (flVisited[v] >= nl) continue;
      flVisited[v] = nl;
      if (OPAQUE[world.getBlock(nx, ny, nz)]) continue;
      flQ[tail++] = nx; flQ[tail++] = ny; flQ[tail++] = nz; flQ[tail++] = nl;
    }
  }
}

// Growable typed-array vertex buffer, reused between chunks.
class MeshBuf {
  constructor() { this.cap = 0; this.grow(8192); }
  grow(cap) {
    const pos = new Float32Array(cap * 3), uv = new Float32Array(cap * 2), light = new Float32Array(cap * 3);
    const idx = new Uint32Array(cap * 1.5);
    if (this.cap) { pos.set(this.pos); uv.set(this.uv); light.set(this.light); idx.set(this.idx); }
    this.pos = pos; this.uv = uv; this.light = light; this.idx = idx; this.cap = cap;
  }
  reset() { this.n = 0; this.ni = 0; }
  finish() {
    return {
      count: this.ni,
      pos: this.pos.slice(0, this.n * 3), uv: this.uv.slice(0, this.n * 2),
      light: this.light.slice(0, this.n * 3), idx: this.idx.slice(0, this.ni),
    };
  }
}
const solidBuf = new MeshBuf(), transBuf = new MeshBuf();

function buildChunkMesh(world, chunk) {
  const yTop = Math.min(WH - 1, chunk.topY);
  const yLim = Math.min(WH - 1, yTop + 1);
  fillPad(world, chunk, yLim);

  // Block light from nearby lamps
  padLight.fill(0, 0, PAD2 * (yLim + 2));
  const ox = chunk.cx * CH, oz = chunk.cz * CH;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = world.getChunk(chunk.cx + dx, chunk.cz + dz);
    if (!c) continue;
    for (const L of c.lights) {
      const ddx = Math.max(ox - 1 - L[0], 0, L[0] - (ox + CH));
      const ddz = Math.max(oz - 1 - L[2], 0, L[2] - (oz + CH));
      const ddy = Math.max(0, L[1] - yLim);
      if (ddx + ddz + ddy >= L[3]) continue;
      floodLight(world, L[0], L[1], L[2], L[3], ox, oz, yLim);
    }
  }

  const solid = solidBuf, trans = transBuf;
  solid.reset(); trans.reset();
  const data = chunk.data;
  const E = 1 / 2048, inv = 1 / ATLAS_COLS;
  const ao = [0, 0, 0, 0];
  const pb = padBlocks;

  for (let y = 0; y <= yTop; y++) {
    for (let z = 0; z < CH; z++) {
      let ci = (y * CH + z) * CH - 1;
      let pi = pidx(0, y, z) - 1;
      for (let x = 0; x < CH; x++) {
        ci++; pi++;
        const id = data[ci];
        if (id === 0) continue;
        const def = BLOCKS[id];
        const isTrans = def.render === 'translucent';
        let topH = 1;
        if (def.liquid) {
          const above = pb[pi + PAD2];
          if (above !== id && !OPAQUE[above]) topH = 0.875;
        }
        for (let f = 0; f < 6; f++) {
          const F = FACES[f];
          const ni = pi + F.off;
          const nid = pb[ni];
          if (nid !== 0) {
            if (OPAQUE[nid]) continue;
            if (nid === id && !def.selfFaces) continue;
            if (LIQUID[id] && LIQUID[nid]) continue;
          }
          const buf = isTrans ? trans : solid;
          if (buf.n + 4 > buf.cap) buf.grow(buf.cap * 2);

          // Skylight from the column heightmap of the cell this face looks into
          const nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2];
          const h = padHeight[(nz + 1) * PAD + (nx + 1)];
          const sky = ny > h ? 1 : Math.max(0.08, 0.78 - (h - ny) * 0.11);
          const bl = GLOW[id] ? 2.0 : LIGHT_CURVE[padLight[ni]] + (NIGHT_GLOW[id] ? 4 : 0); // the shader reads +4 as "glows at night"

          if (isTrans) { ao[0] = ao[1] = ao[2] = ao[3] = 3; }
          else {
            for (let k = 0; k < 4; k++) {
              const o = F.aoOff[k];
              const s1 = AO_OCC[pb[pi + o[0]]], s2 = AO_OCC[pb[pi + o[1]]], cc = AO_OCC[pb[pi + o[2]]];
              ao[k] = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
            }
          }

          const tile = def.tiles[f];
          const tx = tile % ATLAS_COLS, ty = (tile / ATLAS_COLS) | 0;
          const u0 = tx * inv + E, u1 = (tx + 1) * inv - E;
          const v1 = 1 - ty * inv - E, v0 = 1 - (ty + 1) * inv + E;
          const base = buf.n;
          let p3 = base * 3, p2 = base * 2;
          const P = buf.pos, UV = buf.uv, L = buf.light;
          for (let k = 0; k < 4; k++) {
            const c = F.c[k];
            P[p3] = x + c[0]; P[p3 + 1] = y + (c[1] ? topH : 0); P[p3 + 2] = z + c[2];
            UV[p2] = FACE_UV[k][0] ? u1 : u0; UV[p2 + 1] = FACE_UV[k][1] ? v1 : v0;
            L[p3] = GLOW[id] ? 1 : F.shade * AO_CURVE[ao[k]]; L[p3 + 1] = GLOW[id] ? 1 : sky; L[p3 + 2] = bl;
            p3 += 3; p2 += 2;
          }
          buf.n += 4;
          const I = buf.idx;
          let j = buf.ni;
          if (ao[0] + ao[2] > ao[1] + ao[3]) {
            I[j++] = base; I[j++] = base + 1; I[j++] = base + 2; I[j++] = base; I[j++] = base + 2; I[j++] = base + 3;
          } else {
            I[j++] = base + 1; I[j++] = base + 2; I[j++] = base + 3; I[j++] = base + 1; I[j++] = base + 3; I[j++] = base;
          }
          buf.ni = j;
        }
      }
    }
  }
  return { solid: solid.finish(), trans: trans.finish() };
}
