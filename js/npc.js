'use strict';
// Blocky characters who walk around their home spot, face Buddy when he's close, and talk when clicked.

const NPC_SHIRT = {
  green: 0x2e8b3a, red: 0xc0262e, blue: 0x2c5fbf, yellow: 0xe0b020, pink: 0xe58fb0, black: 0x26262a, gray: 0x7a7a80,
  white: 0xf0f0f0, orange: 0xe07a20, suit: 0x2a2f3a, santa: 0xc0262e, elf: 0x2e8b3a, ranger: 0x55663f,
};
const NPC_HAIR = { brown: 0x5a3a22, black: 0x1c1c1c, blonde: 0xe8cf7a, gray: 0xc4c4c4, red: 0xa0401c };
const NPC_SKIN = 0xf0c8a0;

const npcMatCache = {};
function npcMat(color) {
  return npcMatCache[color] || (npcMatCache[color] = new THREE.MeshLambertMaterial({ color }));
}

function npcBox(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function faceTexture(opts) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 8;
  const g = cv.getContext('2d');
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  g.fillStyle = hex(opts.skin || NPC_SKIN); g.fillRect(0, 0, 8, 8);
  if (opts.hair !== undefined) { g.fillStyle = hex(opts.hair); g.fillRect(0, 0, 8, 1); }
  g.fillStyle = '#ffffff'; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1);
  g.fillStyle = opts.eye || '#2a2a3a'; g.fillRect(2, 3, 1, 1); g.fillRect(5, 3, 1, 1);
  if (opts.cheeks) { g.fillStyle = '#f2a0a0'; g.fillRect(1, 4, 1, 1); g.fillRect(6, 4, 1, 1); }
  if (opts.beard !== undefined) { g.fillStyle = hex(opts.beard); g.fillRect(0, 5, 8, 3); g.fillRect(0, 4, 1, 1); g.fillRect(7, 4, 1, 1); }
  g.fillStyle = '#9a3a3a'; g.fillRect(3, 6, 2, 1);
  if (opts.beard !== undefined) { g.fillStyle = '#7a2a2a'; g.fillRect(3, 6, 2, 1); }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  return tex;
}

function headBox(size, faceOpts, color, parent, y) {
  const side = npcMat(color);
  const front = new THREE.MeshLambertMaterial({ map: faceTexture(faceOpts) });
  const mats = [side, side, faceOpts.hair !== undefined ? npcMat(faceOpts.hair) : side, side, front, side];
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats);
  m.position.set(0, y, 0);
  parent.add(m);
  return m;
}

// Build a model. Every model is ~2 units tall (or its natural height) and faces +z. Returns { root, parts, height, width }.
function buildNPCModel(def) {
  const root = new THREE.Group();
  const look = def.look || {};
  const parts = {};
  const kind = def.kind;

  if (kind === 'human' || kind === 'elf' || kind === 'santa') {
    const isElf = kind === 'elf' || look.shirt === 'elf';
    const shirt = kind === 'santa' ? NPC_SHIRT.santa : (NPC_SHIRT[look.shirt] || NPC_SHIRT.blue);
    const hair = kind === 'santa' ? NPC_HAIR.gray : (NPC_HAIR[look.hair] !== undefined ? NPC_HAIR[look.hair] : NPC_HAIR.brown);
    const santaLike = kind === 'santa' || look.shirt === 'santa';
    const pants = santaLike ? 0xb02028 : isElf ? 0xf2e6a0 : look.shirt === 'suit' ? 0x23262e : 0x2f3f66;
    const bodyW = santaLike ? 0.8 : 0.56, bodyD = santaLike ? 0.5 : 0.32;
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-0.14, 0.8, 0); legR.position.set(0.14, 0.8, 0);
    npcBox(0.25, 0.8, 0.27, npcMat(pants), 0, -0.4, 0, legL);
    npcBox(0.25, 0.8, 0.27, npcMat(pants), 0, -0.4, 0, legR);
    if (santaLike || isElf) { npcBox(0.27, 0.16, 0.32, npcMat(santaLike ? 0x1a1a1a : 0x5a3a22), 0, -0.72, 0.03, legL); npcBox(0.27, 0.16, 0.32, npcMat(santaLike ? 0x1a1a1a : 0x5a3a22), 0, -0.72, 0.03, legR); }
    root.add(legL, legR);
    npcBox(bodyW, 0.66, bodyD, npcMat(shirt), 0, 1.13, 0, root);
    if (santaLike) { npcBox(bodyW + 0.02, 0.1, bodyD + 0.02, npcMat(0x1a1a1a), 0, 0.95, 0, root); npcBox(0.14, 0.12, 0.04, npcMat(0xe0b020), 0, 0.95, bodyD / 2 + 0.02, root); }
    if (isElf) { npcBox(bodyW + 0.02, 0.08, bodyD + 0.02, npcMat(0x3a2414), 0, 0.98, 0, root); npcBox(bodyW + 0.04, 0.1, bodyD + 0.04, npcMat(0xffffff), 0, 1.44, 0, root); }
    if (look.shirt === 'suit') npcBox(0.1, 0.5, 0.02, npcMat(0xd0d0d0), 0, 1.18, bodyD / 2 + 0.005, root);
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-(bodyW / 2 + 0.1), 1.42, 0); armR.position.set(bodyW / 2 + 0.1, 1.42, 0);
    npcBox(0.19, 0.62, 0.21, npcMat(shirt), 0, -0.29, 0, armL);
    npcBox(0.19, 0.62, 0.21, npcMat(shirt), 0, -0.29, 0, armR);
    npcBox(0.17, 0.12, 0.19, npcMat(santaLike ? 0xffffff : NPC_SKIN), 0, -0.64, 0, armL);
    npcBox(0.17, 0.12, 0.19, npcMat(santaLike ? 0xffffff : NPC_SKIN), 0, -0.64, 0, armR);
    root.add(armL, armR);
    const beard = (santaLike || look.beard) ? (kind === 'santa' || santaLike || look.shirt === 'green' ? 0xf4f4f4 : hair) : undefined;
    headBox(0.5, { hair: look.hat ? undefined : hair, beard, cheeks: isElf || santaLike }, NPC_SKIN, root, 1.71);
    if (beard !== undefined) npcBox(0.5, 0.3, 0.12, npcMat(beard), 0, 1.47, 0.22, root);
    // Hair at the back, longer for long hair
    if (!look.hat || look.long) {
      const len = look.long ? 0.62 : 0.4;
      npcBox(0.52, len, 0.08, npcMat(hair), 0, 1.96 - len / 2, -0.25, root);
      if (look.long) { npcBox(0.06, 0.5, 0.4, npcMat(hair), -0.27, 1.72, -0.04, root); npcBox(0.06, 0.5, 0.4, npcMat(hair), 0.27, 1.72, -0.04, root); }
    }
    const hat = kind === 'santa' || santaLike ? 'santa' : (look.hat ? (isElf || look.hat === 'elf' ? 'elf' : look.hat) : (kind === 'elf' ? 'elf' : null));
    if (hat === 'ranger') {
      npcBox(0.8, 0.06, 0.8, npcMat(0x8a6a3a), 0, 1.98, 0, root);
      npcBox(0.46, 0.22, 0.46, npcMat(0x8a6a3a), 0, 2.1, 0, root);
    } else if (hat === 'elf' || hat === 'santa' || NPC_SHIRT[hat]) {
      const hc = hat === 'santa' ? 0xc0262e : (NPC_SHIRT[look.hat] || NPC_SHIRT[look.shirt] || NPC_SHIRT.green);
      npcBox(0.56, 0.1, 0.56, npcMat(hat === 'santa' ? 0xffffff : hc), 0, 2.0, 0, root);
      npcBox(0.42, 0.2, 0.42, npcMat(hc), 0, 2.13, -0.02, root);
      npcBox(0.3, 0.2, 0.3, npcMat(hc), 0, 2.3, -0.06, root);
      npcBox(0.18, 0.2, 0.18, npcMat(hc), 0, 2.46, -0.12, root);
      npcBox(0.14, 0.14, 0.14, npcMat(0xffffff), 0, 2.5, -0.26, root);
    }
    Object.assign(parts, { legL, legR, armL, armR });
    const defaultH = kind === 'elf' ? 1.15 : kind === 'santa' ? 2.0 : 1.85;
    const h = look.height || defaultH;
    root.scale.setScalar(h / 2.0);
    return { root, parts, height: h, width: Math.max(0.6, (santaLike ? 0.8 : 0.6) * h / 2) };
  }

  if (kind === 'snowman') {
    const white = npcMat(0xf6f8fc);
    npcBox(1.1, 0.95, 1.1, white, 0, 0.48, 0, root);
    npcBox(0.82, 0.75, 0.82, white, 0, 1.3, 0, root);
    const head = headBox(0.62, { skin: 0xf6f8fc, eye: '#111111' }, 0xf6f8fc, root, 1.98);
    npcBox(0.09, 0.09, 0.36, npcMat(0xf08a20), 0, 1.96, 0.46, root);
    npcBox(0.86, 0.14, 0.86, npcMat(0x2e8b3a), 0, 1.64, 0, root);
    npcBox(0.16, 0.5, 0.06, npcMat(0xc0262e), 0.24, 1.42, 0.43, root);
    for (const y of [1.15, 1.35, 0.6]) npcBox(0.08, 0.08, 0.04, npcMat(0x111111), 0, y, y > 1 ? 0.42 : 0.56, root);
    const armL = npcBox(0.7, 0.07, 0.07, npcMat(0x5a3a22), -0.7, 1.45, 0, root); armL.rotation.z = -0.5;
    const armR = npcBox(0.7, 0.07, 0.07, npcMat(0x5a3a22), 0.7, 1.45, 0, root); armR.rotation.z = 0.5;
    npcBox(0.66, 0.06, 0.66, npcMat(0x1a1a1a), 0, 2.31, 0, root);
    npcBox(0.44, 0.34, 0.44, npcMat(0x1a1a1a), 0, 2.5, 0, root);
    void head;
    return { root, parts, height: 2.7, width: 1.1 };
  }

  if (kind === 'narwhal') {
    const body = npcMat(0x6f8fa8), belly = npcMat(0xd8e2ea);
    npcBox(0.75, 0.62, 1.7, body, 0, 0.31, 0, root);
    npcBox(0.6, 0.1, 1.4, belly, 0, 0.0, 0.05, root);
    npcBox(0.9, 0.1, 0.35, body, 0, 0.32, -1.0, root);
    npcBox(0.06, 0.06, 1.3, npcMat(0xf0ead0), 0, 0.42, 1.48, root);
    npcBox(0.06, 0.06, 0.04, npcMat(0x111111), 0.38, 0.42, 0.6, root);
    npcBox(0.06, 0.06, 0.04, npcMat(0x111111), -0.38, 0.42, 0.6, root);
    npcBox(0.3, 0.06, 0.3, body, 0.45, 0.15, 0.2, root);
    npcBox(0.3, 0.06, 0.3, body, -0.45, 0.15, 0.2, root);
    return { root, parts, height: 0.8, width: 1.2 };
  }

  if (kind === 'puffin') {
    npcBox(0.3, 0.36, 0.28, npcMat(0x1e1e22), 0, 0.22, 0, root);
    npcBox(0.24, 0.28, 0.04, npcMat(0xf4f4f4), 0, 0.2, 0.14, root);
    headBox(0.24, { skin: 0xf4f4f4, hair: 0x1e1e22 }, 0x1e1e22, root, 0.52);
    npcBox(0.08, 0.1, 0.14, npcMat(0xf07020), 0, 0.5, 0.17, root);
    npcBox(0.08, 0.04, 0.12, npcMat(0xf07020), 0.07, 0.02, 0.04, root);
    npcBox(0.08, 0.04, 0.12, npcMat(0xf07020), -0.07, 0.02, 0.04, root);
    return { root, parts, height: 0.65, width: 0.4 };
  }

  // An original raccoon: dark mask, ringed tail and a mint scarf
  if (kind === 'raccoon') {
    const fur = npcMat(0x858b94), dark = npcMat(0x2b2e35), pale = npcMat(0xe6e3da), mint = npcMat(0x63cfa4);
    const legs = [];
    for (const [x, z] of [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]]) {
      const g = new THREE.Group(); g.position.set(x, 0.22, z);
      npcBox(0.11, 0.22, 0.12, dark, 0, -0.11, 0, g);
      root.add(g); legs.push(g);
    }
    npcBox(0.42, 0.34, 0.7, fur, 0, 0.37, 0, root);
    npcBox(0.46, 0.12, 0.14, mint, 0, 0.48, 0.32, root);
    npcBox(0.1, 0.22, 0.05, mint, 0.12, 0.36, 0.41, root);
    npcBox(0.42, 0.34, 0.32, fur, 0, 0.64, 0.46, root);
    npcBox(0.4, 0.06, 0.03, pale, 0, 0.75, 0.63, root);
    npcBox(0.4, 0.11, 0.04, dark, 0, 0.66, 0.63, root);
    for (const s of [-1, 1]) {
      npcBox(0.06, 0.06, 0.02, pale, s * 0.1, 0.66, 0.66, root);
      npcBox(0.03, 0.04, 0.02, npcMat(0x111111), s * 0.1, 0.66, 0.675, root);
      npcBox(0.12, 0.13, 0.07, fur, s * 0.15, 0.86, 0.44, root);
      npcBox(0.06, 0.07, 0.02, dark, s * 0.15, 0.85, 0.485, root);
    }
    npcBox(0.17, 0.11, 0.14, pale, 0, 0.55, 0.67, root);
    npcBox(0.07, 0.05, 0.04, npcMat(0x111111), 0, 0.59, 0.755, root);
    const tail = new THREE.Group();
    tail.position.set(0, 0.45, -0.34);
    for (let i = 0; i < 5; i++) npcBox(0.19, 0.19, 0.13, i % 2 ? dark : fur, 0, 0.03 + i * 0.05, -0.06 - i * 0.12, tail);
    root.add(tail);
    Object.assign(parts, { legs, tail });
    return { root, parts, height: 0.95, width: 0.7 };
  }

  // Four-legged animals: polar bear cub and reindeer
  const reindeer = kind === 'reindeer';
  const fur = npcMat(reindeer ? 0x7a5634 : 0xf2f2ec);
  const legH = reindeer ? 0.7 : 0.35, bodyH = reindeer ? 0.55 : 0.55, bodyL = reindeer ? 1.2 : 1.0;
  const legs = [];
  for (const [x, z] of [[-0.2, 0.38], [0.2, 0.38], [-0.2, -0.38], [0.2, -0.38]]) {
    const g = new THREE.Group(); g.position.set(x, legH, z * bodyL);
    npcBox(0.16, legH, 0.16, fur, 0, -legH / 2, 0, g);
    if (reindeer) npcBox(0.17, 0.1, 0.17, npcMat(0x2a1a10), 0, -legH + 0.05, 0, g);
    root.add(g); legs.push(g);
  }
  npcBox(0.55, bodyH, bodyL, fur, 0, legH + bodyH / 2, 0, root);
  if (reindeer) {
    npcBox(0.5, 0.2, 0.5, npcMat(0xe8dcc8), 0, legH + bodyH - 0.05, bodyL / 2 - 0.1, root);
    npcBox(0.24, 0.5, 0.24, fur, 0, legH + bodyH + 0.15, bodyL / 2 + 0.05, root);
    headBox(0.34, { skin: 0x7a5634, eye: '#111111' }, 0x7a5634, root, legH + bodyH + 0.45);
    root.children[root.children.length - 1].position.z = bodyL / 2 + 0.12;
    npcBox(0.12, 0.1, 0.08, npcMat(0x2a1a10), 0, legH + bodyH + 0.38, bodyL / 2 + 0.32, root);
    for (const s of [-1, 1]) {
      npcBox(0.05, 0.4, 0.05, npcMat(0xc8b28a), s * 0.14, legH + bodyH + 0.8, bodyL / 2 + 0.05, root);
      npcBox(0.24, 0.05, 0.05, npcMat(0xc8b28a), s * 0.24, legH + bodyH + 0.92, bodyL / 2 + 0.05, root);
      npcBox(0.05, 0.18, 0.05, npcMat(0xc8b28a), s * 0.34, legH + bodyH + 1.02, bodyL / 2 + 0.05, root);
    }
  } else {
    headBox(0.42, { skin: 0xf2f2ec, eye: '#111111' }, 0xf2f2ec, root, legH + bodyH - 0.05);
    root.children[root.children.length - 1].position.z = bodyL / 2 + 0.15;
    npcBox(0.16, 0.12, 0.1, npcMat(0x222222), 0, legH + bodyH - 0.12, bodyL / 2 + 0.4, root);
    for (const s of [-1, 1]) npcBox(0.1, 0.1, 0.06, fur, s * 0.16, legH + bodyH + 0.2, bodyL / 2 + 0.12, root);
  }
  parts.legs = legs;
  return { root, parts, height: reindeer ? 2.0 : 1.0, width: 0.8 };
}

// A floating name tag drawn on a canvas; same name -> shared texture.
const nameTagCache = {};
function makeNameTag(name, kind) {
  let tex = nameTagCache[name];
  if (!tex) {
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    const font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    g.font = font;
    const w = Math.ceil(g.measureText(name).width) + 28;
    cv.width = w; cv.height = 46;
    g.font = font;
    g.fillStyle = 'rgba(12,18,24,0.62)';
    const r = 12;
    g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, 46, r); g.arcTo(w, 46, 0, 46, r); g.arcTo(0, 46, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, w / 2, 24);
    tex = nameTagCache[name] = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    tex.userData = { aspect: w / 46 };
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const h = 0.36;
  sp.scale.set(h * tex.userData.aspect, h, 1);
  sp.renderOrder = 5;
  return sp;
}

class NPC {
  constructor(def, scene) {
    this.def = def;
    this.name = def.name;
    this.kind = def.kind;
    this.home = new THREE.Vector3(def.x, def.y, def.z);
    this.pos = this.home.clone();
    if (this.kind === 'human' || this.kind === 'elf' || this.kind === 'santa') { this.pos.x = Math.floor(def.x) + 0.5; this.pos.z = Math.floor(def.z) + 0.5; }
    if (def.x % 1 !== 0) { this.pos.x = def.x; this.pos.z = def.z; }
    this.yaw = Math.random() * Math.PI * 2;
    const m = buildNPCModel(def);
    this.model = m.root; this.parts = m.parts; this.height = m.height; this.width = m.width;
    this.scene = scene;
    scene.add(this.model);
    this.tag = makeNameTag(this.name, this.kind);
    scene.add(this.tag);
    this.target = null; this.wait = Math.random() * 2; this.walk = 0; this.t = Math.random() * 10;
    this.lineIdx = 0; this.talkTimer = 0;
    this.speed = this.kind === 'elf' ? 1.5 : this.kind === 'puffin' ? 0.9 : 1.2;
  }

  dispose() {
    this.scene.remove(this.model);
    this.scene.remove(this.tag); this.tag.material.dispose();
    this.model.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }

  nextLine() {
    const lines = this.def.lines || ['...'];
    const line = lines[this.lineIdx % lines.length];
    this.lineIdx++;
    this.talkTimer = 6;
    return line;
  }

  // Ray vs this character's bounding box; returns distance or -1
  hit(o, d) {
    const w = this.width / 2;
    const min = [this.pos.x - w, this.pos.y, this.pos.z - w], max = [this.pos.x + w, this.pos.y + this.height, this.pos.z + w];
    const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    let t0 = 0, t1 = 1e9;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(dd[a]) < 1e-9) { if (oo[a] < min[a] || oo[a] > max[a]) return -1; continue; }
      let ta = (min[a] - oo[a]) / dd[a], tb = (max[a] - oo[a]) / dd[a];
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return -1;
    }
    return t0;
  }

  blocked(world, x, y, z) {
    const fx = Math.floor(x), fz = Math.floor(z), fy = Math.floor(y + 0.01);
    for (let k = 0; k < Math.max(1, Math.ceil(this.height)); k++) if (SOLID[world.getBlock(fx, fy + k, fz)]) return true;
    return false;
  }

  // Take one step toward (tx, tz), climbing up one block if needed. Returns 'moved', 'water' or 'blocked'.
  stepToward(world, tx, tz, maxStep) {
    const p = this.pos, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return 'moved';
    const step = Math.min(d, maxStep);
    const nx = p.x + dx / d * step, nz = p.z + dz / d * step;
    const at = y => world.getBlock(Math.floor(nx), Math.floor(y), Math.floor(nz));
    // Look down to whatever is below the next step, however far the drop is
    let y = Math.floor(p.y + 0.01);
    while (y > 0 && !SOLID[at(y)] && !LIQUID[at(y)]) y--;
    if (LIQUID[at(y)]) return 'water';
    if (!this.control && p.y - (y + 1) > 2) return 'blocked'; // wandering characters stay off cliffs
    if (!this.blocked(world, nx, p.y, nz)) { p.x = nx; p.z = nz; return 'moved'; }
    if (!this.blocked(world, nx, p.y + 1, nz) && !this.blocked(world, p.x, p.y + 1, p.z)) { p.x = nx; p.z = nz; p.y += 1; return 'moved'; }
    return 'blocked';
  }

  update(dt, world, player) {
    this.t += dt;
    const p = this.pos;
    if (!world.isLoaded(p.x, p.z)) return;
    const dxp = player.pos.x - p.x, dzp = player.pos.z - p.z;
    const distP = Math.hypot(dxp, dzp);
    if (this.talkTimer > 0) this.talkTimer -= dt;
    let moving = false, wantYaw = this.yaw;
    const wander = this.def.wander || 0;

    // A character with `control` set is being moved by something else, like Pepper's heist or following you as a pet
    const c = this.control ? this.control(dt, world, player) : null;
    if (c) { moving = c.moving; wantYaw = c.yaw; }
    else if (this.kind === 'narwhal') {
      const a = this.t * 0.35;
      p.x = this.home.x + Math.cos(a) * wander;
      p.z = this.home.z + Math.sin(a) * wander;
      p.y = this.home.y + Math.sin(this.t * 1.7) * 0.15;
      wantYaw = Math.atan2(-Math.sin(a), Math.cos(a));
      this.yaw = wantYaw;
      this.model.rotation.z = Math.sin(this.t * 1.3) * 0.08;
    } else if (this.talkTimer > 0 || distP < 3.2) {
      wantYaw = Math.atan2(dxp, dzp);
      this.target = null;
    } else if (wander > 0) {
      if (!this.target) {
        this.wait -= dt;
        if (this.wait <= 0) {
          const ang = Math.random() * Math.PI * 2, r = Math.random() * wander;
          this.target = [this.home.x + Math.cos(ang) * r, this.home.z + Math.sin(ang) * r];
        }
      } else {
        const tx = this.target[0] - p.x, tz = this.target[1] - p.z, d = Math.hypot(tx, tz);
        if (d < 0.3) { this.target = null; this.wait = 1 + Math.random() * 3; }
        else {
          wantYaw = Math.atan2(tx, tz);
          const result = this.stepToward(world, this.target[0], this.target[1], this.speed * dt);
          if (result === 'moved') moving = true;
          else { this.target = null; this.wait = result === 'water' ? 1 : 0.5 + Math.random() * 2; }
        }
      }
    }
    // A wandering character who ends up in water goes back to where they started
    const wet = (q) => LIQUID[world.getBlock(Math.floor(q.x), Math.floor(q.y + 0.01), Math.floor(q.z))];
    if (!this.control && this.kind !== 'narwhal' && world.isLoaded(this.home.x, this.home.z) && wet(p) && !wet(this.home)) {
      p.copy(this.home);
      this.target = null;
    }
    // Gravity (not for swimmers)
    if (this.kind !== 'narwhal') {
      const below = world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z));
      if (!SOLID[below] && p.y > 1) p.y = Math.max(Math.floor(p.y - 0.05), p.y - 6 * dt);
    }
    // Turn smoothly
    let da = wantYaw - this.yaw;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    this.yaw += da * Math.min(1, dt * 8);

    // Animate
    this.walk = moving ? this.walk + dt * this.speed * 6 : this.walk * Math.max(0, 1 - dt * 8);
    const sw = Math.sin(this.walk) * (moving ? 0.6 : 0);
    const P = this.parts;
    if (P.legL) { P.legL.rotation.x = sw; P.legR.rotation.x = -sw; P.armL.rotation.x = -sw * 0.8; P.armR.rotation.x = sw * 0.8; }
    if (P.legs) P.legs.forEach((g, i) => { g.rotation.x = (i % 3 === 0 ? sw : -sw) * 0.7; });
    if (P.tail) P.tail.rotation.y = Math.sin(this.t * 3) * 0.35; // swish
    let bob = 0;
    if (this.kind === 'puffin' && moving) bob = Math.abs(Math.sin(this.walk * 1.5)) * 0.12;
    if (this.kind === 'snowman') bob = Math.sin(this.t * 1.5) * 0.02;
    this.model.position.set(p.x, p.y + bob, p.z);
    this.model.rotation.y = this.yaw;
    this.tag.position.set(p.x, p.y + bob + this.height + 0.38, p.z);
  }
}

class NPCManager {
  constructor(scene) { this.scene = scene; this.list = []; this.showTags = true; }
  // The closest character Buddy is standing next to (for the talk prompt and the R key)
  nearest(player, maxDist) {
    let best = null, bd = maxDist;
    for (const n of this.list) {
      if (!n.model.visible || n.pet) continue; // pets only count when nothing else is nearby
      const d = Math.hypot(n.pos.x - player.pos.x, (n.pos.y - player.pos.y) * 2, n.pos.z - player.pos.z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  clear() { for (const n of this.list) n.dispose(); this.list = []; }
  build(inst) { this.clear(); for (const d of inst.npcs) this.list.push(new NPC(d, this.scene)); }
  update(dt, world, player) {
    for (const n of this.list) {
      const far = Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) > 110;
      n.model.visible = !far;
      if (!far) n.update(dt, world, player);
      // Name tags show for characters within 30 blocks, fading out with distance
      const d = Math.hypot(n.pos.x - player.pos.x, n.pos.y - player.pos.y, n.pos.z - player.pos.z);
      n.tag.visible = this.showTags && d < 30;
      if (n.tag.visible) n.tag.material.opacity = Math.min(1, (30 - d) / 8);
    }
  }
  pick(o, d, maxDist) {
    let best = null, bd = maxDist;
    for (const n of this.list) {
      if (!n.model.visible || n.pet) continue; // a pet never gets in the way of mining or building
      const t = n.hit(o, d);
      if (t >= 0 && t < bd) { bd = t; best = n; }
    }
    return best ? { npc: best, dist: bd } : null;
  }
  setLight(daylight) {
    const b = 0.5 + 0.5 * daylight;
    for (const k of Object.keys(npcMatCache)) npcMatCache[k].emissive && npcMatCache[k].emissive.setScalar(0.12 * (1 - daylight));
    return b;
  }
}
