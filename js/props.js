'use strict';
// Non-block decorations: text signs, floating collectibles, and falling snow.

const SIGN_STYLES = {
  wood: { bg: '#7a4b26', border: '#4a2a12', text: '#fff3d6', font: '"Trebuchet MS", "Segoe UI", sans-serif' },
  candy: { bg: '#fffaf4', border: 'candy', text: '#c8102e', font: '"Trebuchet MS", "Segoe UI", sans-serif' },
  gold: { bg: '#1e3a24', border: '#d4a017', text: '#ffd75e', font: 'Georgia, "Times New Roman", serif' },
  street: { bg: '#0f6b3a', border: '#ffffff', text: '#ffffff', font: '"Arial Narrow", Arial, sans-serif' },
  marquee: { bg: '#7a0f14', border: 'bulbs', text: '#ffe9a8', font: 'Georgia, "Times New Roman", serif' },
  neon: { bg: '#14081a', border: 'neon', text: ['#ff4d6d', '#4dc3ff'], font: '"Trebuchet MS", "Segoe UI", sans-serif', glow: true },
  plain: { bg: '#f2f2ee', border: '#888888', text: '#222222', font: '"Segoe UI", Arial, sans-serif' },
};

function makeSignCanvas(text, w, h, styleName) {
  const st = SIGN_STYLES[styleName] || SIGN_STYLES.wood;
  const PX = 64, W = Math.round(w * PX), H = Math.round(h * PX);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = st.bg; g.fillRect(0, 0, W, H);
  const bw = Math.max(4, Math.round(Math.min(W, H) * 0.07));
  if (st.border === 'candy') {
    for (let i = -H, k = 0; i < W + H; i += 16, k++) {
      g.fillStyle = k % 2 ? '#ffffff' : '#d21f35';
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - H, H); g.lineTo(i - H, H); g.fill();
    }
    g.fillStyle = st.bg; g.fillRect(bw, bw, W - 2 * bw, H - 2 * bw);
  } else if (st.border === 'bulbs') {
    g.strokeStyle = '#ffd75e'; g.lineWidth = bw * 0.6; g.strokeRect(bw / 2, bw / 2, W - bw, H - bw);
    g.fillStyle = '#fff6c8';
    for (let x = bw; x < W; x += bw * 2.2) { g.beginPath(); g.arc(x, bw / 2, bw * 0.32, 0, 7); g.arc(x, H - bw / 2, bw * 0.32, 0, 7); g.fill(); }
  } else if (st.border === 'neon') {
    g.shadowColor = '#ff2a55'; g.shadowBlur = 14; g.strokeStyle = '#ff4d6d'; g.lineWidth = 5;
    g.strokeRect(bw, bw, W - 2 * bw, H - 2 * bw);
    g.shadowBlur = 0;
  } else {
    g.strokeStyle = st.border; g.lineWidth = bw; g.strokeRect(bw / 2, bw / 2, W - bw, H - bw);
  }
  const lines = String(text).split('\n');
  let fs = Math.floor((H - bw * 2.5) / lines.length * 0.78);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = () => { g.font = `bold ${fs}px ${st.font}`; return Math.max(...lines.map(l => g.measureText(l).width)); };
  while (fs > 8 && fit() > W - bw * 3.5) fs--;
  lines.forEach((line, i) => {
    const y = H / 2 + (i - (lines.length - 1) / 2) * fs * 1.12;
    const col = Array.isArray(st.text) ? st.text[i % st.text.length] : st.text;
    if (st.glow) { g.shadowColor = col; g.shadowBlur = 18; }
    g.fillStyle = col;
    g.fillText(line, W / 2, y);
    g.shadowBlur = 0;
  });
  return cv;
}

function makeCollectibleTexture(emoji) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,250,200,0.95)');
  grad.addColorStop(0.45, 'rgba(255,215,90,0.55)');
  grad.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.font = '68px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, 64, 70);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

const FACE_DIR = { n: [0, -1, Math.PI], s: [0, 1, 0], e: [1, 0, Math.PI / 2], w: [-1, 0, -Math.PI / 2] };

class PropLayer {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.signs = [];
    this.items = [];
    this.t = 0;
  }

  clear() {
    for (const o of [...this.signs, ...this.items]) {
      this.group.remove(o.obj);
      o.obj.material.map.dispose();
      o.obj.material.dispose();
      if (o.obj.geometry) o.obj.geometry.dispose();
    }
    this.signs = []; this.items = [];
  }

  build(inst, collected) {
    this.clear();
    for (const p of inst.props) {
      if (p.type !== 'sign') continue;
      const [nx, nz, rot] = FACE_DIR[p.face];
      const tex = new THREE.CanvasTexture(makeSignCanvas(p.text, p.w, p.h, p.style));
      tex.anisotropy = 4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.set(p.x + 0.5 + nx * 0.52, p.y + 0.5, p.z + 0.5 + nz * 0.52);
      mesh.rotation.y = rot;
      this.group.add(mesh);
      this.signs.push({ obj: mesh, glow: !!(SIGN_STYLES[p.style] || {}).glow });
    }
    for (const c of inst.collectibles) {
      if (collected.has(c.id)) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeCollectibleTexture(c.emoji), transparent: true, depthWrite: false }));
      sp.scale.set(0.95, 0.95, 0.95);
      sp.position.set(c.x, c.y, c.z);
      this.group.add(sp);
      this.items.push({ obj: sp, def: c, phase: hashString(c.id) % 100 });
    }
  }

  // Returns the collectible the player just picked up (or null).
  update(dt, daylight, player) {
    this.t += dt;
    const b = 0.42 + 0.58 * daylight;
    for (const s of this.signs) s.obj.material.color.setRGB(s.glow ? 1 : b, s.glow ? 1 : b, s.glow ? 1 : b);
    let got = null;
    for (const it of this.items) {
      const c = it.def;
      it.obj.visible = !c.night || daylight < 0.5; // some treasures only appear after dark
      if (!it.obj.visible) continue;
      it.obj.position.y = c.y + Math.sin(this.t * 2.2 + it.phase) * 0.12;
      const s = 0.9 + Math.sin(this.t * 3 + it.phase) * 0.06;
      it.obj.scale.set(s, s, s);
      const dx = player.pos.x - c.x, dy = (player.pos.y + 0.9) - c.y, dz = player.pos.z - c.z;
      if (!got && dx * dx + dy * dy + dz * dz < 1.6 * 1.6) got = it;
    }
    if (got) {
      this.group.remove(got.obj);
      got.obj.material.map.dispose(); got.obj.material.dispose();
      this.items.splice(this.items.indexOf(got), 1);
      return got.def;
    }
    return null;
  }
}

// Falling snow around the camera. Flakes stop at roofs, so it doesn't snow indoors.
class Snowfall {
  constructor(scene) {
    this.N = 2200; this.R = 34; this.H = 34;
    const pos = new Float32Array(this.N * 3);
    this.speed = new Float32Array(this.N);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    scene.add(this.points);
    this.ready = false;
  }

  respawn(i, cx, cy, cz, anyHeight, world) {
    const p = this.geo.attributes.position.array;
    const x = cx + (Math.random() * 2 - 1) * this.R, z = cz + (Math.random() * 2 - 1) * this.R;
    let y = anyHeight ? cy - this.H / 2 + Math.random() * this.H : cy + this.H / 2 - Math.random() * 3;
    // Under a roof? Park the flake out of sight; it will try again next frame.
    const c = world.getChunk(Math.floor(x) >> 4, Math.floor(z) >> 4);
    if (c && y < c.hm[(Math.floor(z) & 15) * CH + (Math.floor(x) & 15)] + 1) y = -9999;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    this.speed[i] = 1.6 + Math.random() * 1.6;
  }

  update(dt, cam, world, enabled, brightness) {
    this.points.visible = enabled;
    if (!enabled || !world) { this.ready = false; return; }
    const p = this.geo.attributes.position.array;
    if (!this.ready) { for (let i = 0; i < this.N; i++) this.respawn(i, cam.x, cam.y, cam.z, true, world); this.ready = true; }
    const t = performance.now() / 1000;
    for (let i = 0; i < this.N; i++) {
      const k = i * 3;
      p[k + 1] -= this.speed[i] * dt;
      p[k] += Math.sin(t * 0.7 + i) * 0.35 * dt;
      const x = p[k], y = p[k + 1], z = p[k + 2];
      if (y < cam.y - this.H / 2 || Math.abs(x - cam.x) > this.R || Math.abs(z - cam.z) > this.R) { this.respawn(i, cam.x, cam.y, cam.z, false, world); continue; }
      if ((i & 7) === (Math.floor(t * 60) & 7)) {
        const fx = Math.floor(x), fz = Math.floor(z);
        const c = world.getChunk(fx >> 4, fz >> 4);
        if (c && y < c.hm[(fz & 15) * CH + (fx & 15)] + 1) this.respawn(i, cam.x, cam.y, cam.z, false, world);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.color.setScalar(0.45 + 0.55 * brightness);
  }
}
