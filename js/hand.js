'use strict';
// Your arm and whatever you're holding, seen in first person.
// It's drawn in its own little scene on top of the world, so it never pokes into walls.

const HAND_REST = { x: 0.62, y: -0.55, z: -1.0 }; // where the arm sits, in front of the camera
const HAND_SLEEVE = 0xb8323a, HAND_CUFF = 0xf2efe6, HAND_MITTEN = 0x2f8a4f; // an original knit sleeve and mitten

const Hand = {
  scene: null, camera: null, root: null, arm: null, held: null, heldId: -1, sleeveMat: null,
  swingT: 0, swapT: 0, bob: 0, lights: null,

  init() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 10);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.7), sun = new THREE.DirectionalLight(0xffffff, 0.5);
    sun.position.set(0.3, 1, 0.6);
    this.scene.add(hemi, sun);
    this.lights = { hemi, sun };
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // The arm reaches forward and up from the bottom right of the screen
    this.arm = new THREE.Group();
    this.sleeveMat = new THREE.MeshLambertMaterial({ color: HAND_SLEEVE });
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); this.arm.add(m); return m; };
    box(0.24, 0.24, 0.8, this.sleeveMat, 0, 0, 0.32);
    for (let i = 0; i < 4; i++) box(0.245, 0.03, 0.8, new THREE.MeshLambertMaterial({ color: 0x8f2229 }), 0, -0.06 + i * 0.05, 0.32); // knit ribs
    box(0.26, 0.26, 0.12, new THREE.MeshLambertMaterial({ color: HAND_CUFF }), 0, 0, -0.1);
    box(0.22, 0.22, 0.22, new THREE.MeshLambertMaterial({ color: HAND_MITTEN }), 0, 0, -0.26);
    box(0.08, 0.1, 0.12, new THREE.MeshLambertMaterial({ color: HAND_MITTEN }), -0.13, 0.02, -0.24); // thumb
    this.arm.rotation.set(0.35, 0.18, 0);
    this.root.add(this.arm);
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  },

  // A small copy of a block, textured like the world, or a flat picture for items like the Jingle Bell
  makeHeld(id) {
    const def = BLOCKS[id];
    if (!def || def.render === 'none' && !def.item) return null;
    const inv = 1 / ATLAS_COLS, E = 1 / 2048;
    const rect = tile => { const tx = tile % ATLAS_COLS, ty = Math.floor(tile / ATLAS_COLS); return [tx * inv + E, (tx + 1) * inv - E, 1 - (ty + 1) * inv + E, 1 - ty * inv - E]; };
    let geo;
    if (def.item) {
      geo = new THREE.PlaneGeometry(0.42, 0.42);
      const [u0, u1, v0, v1] = rect(def.tiles[0]), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    } else {
      geo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
      const uv = geo.attributes.uv; // 4 corners per face, faces in the same order as the block's tiles (+x, -x, +y, -y, +z, -z)
      for (let f = 0; f < 6; f++) {
        const [u0, u1, v0, v1] = rect(def.tiles[f]);
        for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); }
      }
    }
    const mat = new THREE.MeshLambertMaterial({ map: Atlas.texture, side: def.item ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: def.render === 'cutout' || def.item ? 0.5 : 0, transparent: def.render === 'translucent', opacity: def.render === 'translucent' ? 0.85 : 1 });
    if (def.glow || def.light) mat.emissive = new THREE.Color(0x666666); // glowing blocks look lit even in the dark
    const m = new THREE.Mesh(geo, mat);
    if (def.item) m.position.set(-0.05, 0.12, -0.42);
    else { m.position.set(-0.02, 0.16, -0.38); m.rotation.set(0.1, 0.75, 0); }
    return m;
  },

  setHeld(id) {
    if (id === this.heldId) return;
    this.heldId = id;
    if (this.held) { this.arm.remove(this.held); this.held.geometry.dispose(); this.held.material.dispose(); }
    this.held = this.makeHeld(id);
    if (this.held) this.arm.add(this.held);
  },

  // A quick swing, for placing or breaking a block
  swing() { if (this.swingT <= 0) this.swingT = 1; },

  showing() {
    return !!G.world && G.camMode === 0 && !Tricks.showing() && !Adventure.riding() &&
      G.state !== 'menu' && G.state !== 'loading' && G.state !== 'joining' && G.state !== 'sleeping';
  },

  update(dt) {
    const on = this.showing();
    this.root.visible = on;
    if (!on) return;
    const p = G.player;
    // Your sleeve matches your coat when you play with friends
    this.sleeveMat.color.setHex(Net.avatar ? NET_COATS[Net.myLook()[2]] : HAND_SLEEVE);
    // Switching to another hotbar slot: dip down, swap, come back up
    const want = G.hotbar[G.sel];
    if (want !== this.heldId && this.swapT <= 0) this.swapT = 1;
    if (this.swapT > 0) {
      this.swapT = Math.max(0, this.swapT - dt * 5);
      if (this.swapT < 0.5) this.setHeld(want);
    }
    const dip = this.swapT > 0 ? Math.sin(this.swapT * Math.PI) * 0.35 : 0;
    // Bob while walking on the ground
    const speed = Math.hypot(p.vel.x, p.vel.z);
    const moving = p.onGround && !p.flying && speed > 0.5;
    this.bob += dt * (moving ? Math.min(speed, 7) * 1.6 : 0);
    const amt = moving ? Math.min(1, speed / 4) : 0;
    // Swing: keep swinging while holding the mouse to mine, otherwise one swing per action
    if (G.mouse.left && G.mine.key && this.swingT <= 0) this.swingT = 1;
    const s = this.swingT > 0 ? Math.sin((1 - this.swingT) * Math.PI) : 0;
    this.swingT = Math.max(0, this.swingT - dt * 4);
    this.root.position.set(
      HAND_REST.x + Math.sin(this.bob) * 0.03 * amt - s * 0.12,
      HAND_REST.y - Math.abs(Math.cos(this.bob)) * 0.03 * amt - dip + s * 0.05,
      HAND_REST.z - s * 0.12);
    this.root.rotation.set(-s * 0.9, s * 0.35, 0);
    // Match the lighting of the characters around you
    this.lights.hemi.intensity = G.hemi.intensity;
    this.lights.sun.intensity = G.sun.intensity;
  },

  render() {
    if (!this.root.visible || !this.showing()) return; // also covers the title screen, where update() isn't called
    const r = G.renderer;
    r.autoClear = false;
    r.clearDepth();
    r.render(this.scene, this.camera);
    r.autoClear = true;
  },
};
