'use strict';
// Main game: rendering setup, input, block interaction, menus, HUD and the frame loop.

const VERT = `
attribute vec3 light;
varying vec2 vUv;
varying vec3 vLight;
varying float vDist;
void main() {
  vUv = uv;
  vLight = light;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
uniform sampler2D map;
uniform float daylight;
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
uniform float alphaCut;
varying vec2 vUv;
varying vec3 vLight;
varying float vDist;
void main() {
  vec4 tex = texture2D(map, vUv);
  if (tex.a < alphaCut) discard;
  vec3 lc;
  if (vLight.z > 1.5) {
    lc = vec3(1.0); // emissive block
  } else {
    float sky = vLight.y * daylight;
    vec3 blk = vLight.z * vec3(1.0, 0.86, 0.62);
    lc = (max(vec3(sky), blk) + 0.035) * vLight.x;
  }
  vec3 col = tex.rgb * lc;
  float f = smoothstep(fogNear, fogFar, vDist);
  gl_FragColor = vec4(mix(col, fogColor, f), tex.a);
}`;

const CONTROLS_HTML = `
<table>
<tr><td>W A S D</td><td>Walk</td></tr>
<tr><td>Mouse</td><td>Look around</td></tr>
<tr><td>Space</td><td>Jump / swim up / fly up</td></tr>
<tr><td>Shift</td><td>Sprint / fly down</td></tr>
<tr><td>F</td><td>Toggle flying</td></tr>
<tr><td>Left click</td><td>Mine block (hold to keep mining)</td></tr>
<tr><td>Right click</td><td>Place block</td></tr>
<tr><td>Middle click</td><td>Pick the block you're aiming at</td></tr>
<tr><td>1–9 / wheel</td><td>Choose hotbar slot</td></tr>
<tr><td>E</td><td>Open block menu</td></tr>
<tr><td>F3</td><td>Debug info</td></tr>
<tr><td>Esc</td><td>Pause / save</td></tr>
</table>`;

const DAY_SECONDS = 1200; // one full day/night cycle = 20 minutes
const REACH = 6;
const DEFAULT_HOTBAR = ['grass', 'dirt', 'stone', 'cobblestone', 'oak_planks', 'oak_log', 'glass', 'bricks', 'lamp'];

const $ = (s) => document.querySelector(s);

const G = {
  state: 'menu', // menu | loading | playing | paused | inventory
  renderer: null, scene: null, camera: null, sky: null, mats: null, U: null, highlight: null,
  world: null, player: null, meta: null, isNew: false,
  time: 0.3,
  hotbar: DEFAULT_HOTBAR.map(k => B[k]), sel: 0,
  keys: {}, mouse: { left: false, right: false }, actTimer: { left: 0, right: 0 },
  target: null, lastSave: 0, debug: false, settings: Storage.loadSettings(),
  lastT: 0, fpsAcc: 0, fpsN: 0, fps: 0, waterT: 0, nameTimer: 0,
};

const iconCache = {};
function blockIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const def = BLOCKS[id];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 48;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const face = (tile, m, shade) => {
    g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(Atlas.canvas, (tile % ATLAS_COLS) * TILE, Math.floor(tile / ATLAS_COLS) * TILE, TILE, TILE, 0, 0, TILE, TILE);
    if (shade) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(0,0,0,${shade})`;
      g.fillRect(0, 0, TILE, TILE);
    }
  };
  const s = 1 / 16;
  face(def.tiles[4], [22 * s, 11 * s, 0, 26 * s, 2, 11], 0.22);   // left side
  face(def.tiles[0], [22 * s, -11 * s, 0, 26 * s, 24, 22], 0.42); // right side
  face(def.tiles[2], [22 * s, -11 * s, 22 * s, 11 * s, 2, 11], 0); // top
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return (iconCache[id] = cv.toDataURL());
}

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

function showScreen(id) {
  for (const s of ['#menu', '#pause', '#inventory', '#loading']) $(s).classList.toggle('hidden', s !== id);
  $('#hud').classList.toggle('hidden', !(id === null || id === '#inventory' || id === '#pause'));
}

// ---------- Setup ----------

function init() {
  buildAtlas();
  const canvas = $('#game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  G.renderer = renderer;

  G.scene = new THREE.Scene();
  G.scene.background = new THREE.Color(0x87bfff);
  G.camera = new THREE.PerspectiveCamera(G.settings.fov, window.innerWidth / window.innerHeight, 0.05, 1200);
  G.camera.rotation.order = 'YXZ';

  const tex = new THREE.CanvasTexture(Atlas.canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  Atlas.texture = tex;

  G.U = {
    map: { value: tex }, daylight: { value: 1 }, fogColor: { value: new THREE.Color() },
    fogNear: { value: 60 }, fogFar: { value: 92 },
  };
  G.mats = {
    solid: new THREE.ShaderMaterial({
      uniforms: Object.assign({ alphaCut: { value: 0.5 } }, G.U), vertexShader: VERT, fragmentShader: FRAG,
    }),
    trans: new THREE.ShaderMaterial({
      uniforms: Object.assign({ alphaCut: { value: 0.01 } }, G.U), vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
  };

  G.highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)),
    new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
  G.highlight.visible = false;
  G.scene.add(G.highlight);

  G.sky = new Sky(G.scene);

  bindUI();
  bindInput();
  renderWorldList();
  showScreen('#menu');
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    G.camera.aspect = window.innerWidth / window.innerHeight;
    G.camera.updateProjectionMatrix();
  });
  requestAnimationFrame(frame);
}

// ---------- Worlds ----------

function startWorld(meta, payload) {
  if (G.world) G.world.dispose();
  G.meta = meta;
  G.world = new World(meta.seed, G.scene, G.mats);
  G.world.radius = G.settings.renderDist;
  G.player = new Player();
  G.isNew = !payload;
  if (payload) {
    G.world.loadEdits(payload.edits);
    const p = payload.player || {};
    G.player.pos.set(p.x || 0, p.y || 80, p.z || 0);
    G.player.yaw = p.yaw || 0; G.player.pitch = p.pitch || 0; G.player.flying = !!p.flying;
    G.time = typeof payload.time === 'number' ? payload.time : 0.3;
    G.hotbar = Array.isArray(payload.hotbar) && payload.hotbar.length === 9
      ? payload.hotbar.map(id => (BLOCKS[id] && BLOCKS[id].inInventory ? id : B.dirt))
      : DEFAULT_HOTBAR.map(k => B[k]);
    G.sel = payload.sel | 0;
  } else {
    const s = G.world.gen.findSpawn();
    G.player.pos.set(s.x, s.y, s.z);
    G.time = 0.3;
    G.hotbar = DEFAULT_HOTBAR.map(k => B[k]);
    G.sel = 0;
  }
  G.state = 'loading';
  $('#loadbar').style.width = '0%';
  showScreen('#loading');
  renderHotbar();
}

function finishLoading() {
  const p = G.player, w = G.world;
  if (G.isNew) {
    const sy = w.surfaceY(Math.floor(p.pos.x), Math.floor(p.pos.z));
    p.pos.y = sy + 1;
  }
  let guard = 0;
  while (p.collides(w) && guard++ < WH) p.pos.y += 1;
  saveWorld(true);
  openPause('World ready', 'Play');
}

function savePayload() {
  const p = G.player;
  return {
    v: 1,
    meta: G.meta,
    player: { x: +p.pos.x.toFixed(3), y: +p.pos.y.toFixed(3), z: +p.pos.z.toFixed(3), yaw: +p.yaw.toFixed(4), pitch: +p.pitch.toFixed(4), flying: p.flying },
    time: G.time,
    hotbar: G.hotbar.slice(),
    sel: G.sel,
    edits: G.world.serializeEdits(),
  };
}

function saveWorld(silent) {
  if (!G.world || G.state === 'loading') return false;
  const ok = Storage.save(savePayload());
  G.lastSave = performance.now();
  if (!ok) toast('Could not save — browser storage is full. Use "Export world file" to keep a copy.', 5000);
  else if (!silent) toast('World saved');
  return ok;
}

function quitToTitle() {
  saveWorld(true);
  if (document.pointerLockElement) document.exitPointerLock();
  G.world.dispose();
  G.world = null;
  G.highlight.visible = false;
  G.state = 'menu';
  renderWorldList();
  showScreen('#menu');
}

function renderWorldList() {
  const box = $('#worldList');
  box.innerHTML = '';
  const list = Storage.list();
  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'No saved worlds yet — create one below.';
    box.appendChild(p);
    return;
  }
  for (const m of list) {
    const row = document.createElement('div');
    row.className = 'world';
    const info = document.createElement('div');
    info.className = 'winfo';
    const name = document.createElement('div');
    name.className = 'wname';
    name.textContent = m.name;
    const sub = document.createElement('div');
    sub.className = 'wsub';
    sub.textContent = `Seed ${m.seedText || m.seed} · last played ${new Date(m.played || m.created).toLocaleString()}`;
    info.append(name, sub);
    const play = document.createElement('button');
    play.className = 'primary'; play.textContent = 'Play';
    play.onclick = () => {
      const payload = Storage.load(m.id);
      if (!payload) { toast('That save could not be read.'); return; }
      payload.meta = Object.assign({}, m, payload.meta, { id: m.id });
      startWorld(payload.meta, payload);
    };
    const exp = document.createElement('button');
    exp.textContent = 'Export';
    exp.onclick = () => { const p = Storage.load(m.id); if (p) Storage.exportFile(p); };
    const del = document.createElement('button');
    del.className = 'danger'; del.textContent = 'Delete';
    del.onclick = () => {
      if (confirm(`Delete "${m.name}"? This cannot be undone.`)) { Storage.remove(m.id); renderWorldList(); }
    };
    row.append(info, play, exp, del);
    box.appendChild(row);
  }
}

// ---------- Pointer lock, pause and inventory ----------

function lock(onFail) {
  const c = G.renderer.domElement;
  try {
    const r = c.requestPointerLock();
    if (r && r.catch) r.catch(() => { if (onFail) onFail(); });
  } catch (e) { if (onFail) onFail(); }
}

function openPause(title = 'Paused', resumeLabel = 'Resume') {
  G.state = 'paused';
  G.mouse.left = G.mouse.right = false;
  $('#pauseTitle').textContent = title;
  $('#btnResume').textContent = resumeLabel;
  showScreen('#pause');
}

function resume() {
  lock(() => toast('Click Resume again to capture the mouse'));
}

function openInventory() {
  G.state = 'inventory';
  G.mouse.left = G.mouse.right = false;
  renderInventory();
  showScreen('#inventory');
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeInventory() {
  G.state = 'playing';
  showScreen(null);
  lock(() => openPause());
}

function renderInventory() {
  const grid = $('#invGrid');
  if (!grid.childElementCount) {
    for (const id of INVENTORY_BLOCKS) {
      const b = document.createElement('button');
      b.className = 'slot';
      b.title = BLOCKS[id].name;
      const img = document.createElement('img');
      img.src = blockIcon(id);
      img.alt = BLOCKS[id].name;
      b.appendChild(img);
      b.onclick = () => { G.hotbar[G.sel] = id; renderHotbar(); renderInventory(); };
      b.onmouseenter = () => { $('#invName').textContent = BLOCKS[id].name; };
      grid.appendChild(b);
    }
  }
  const hb = $('#invHotbar');
  hb.innerHTML = '';
  G.hotbar.forEach((id, i) => {
    const b = document.createElement('button');
    b.className = 'slot' + (i === G.sel ? ' sel' : '');
    const img = document.createElement('img');
    img.src = blockIcon(id);
    img.alt = BLOCKS[id].name;
    b.appendChild(img);
    b.title = BLOCKS[id].name;
    b.onclick = () => { G.sel = i; renderHotbar(); renderInventory(); };
    hb.appendChild(b);
  });
}

function renderHotbar() {
  const hb = $('#hotbar');
  if (hb.childElementCount !== 9) {
    hb.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('div');
      s.className = 'slot';
      const img = document.createElement('img');
      const n = document.createElement('span');
      n.className = 'num'; n.textContent = i + 1;
      s.append(img, n);
      hb.appendChild(s);
    }
  }
  [...hb.children].forEach((s, i) => {
    s.classList.toggle('sel', i === G.sel);
    const img = s.querySelector('img');
    const src = blockIcon(G.hotbar[i]);
    if (img.getAttribute('src') !== src) img.src = src;
  });
}

function selectSlot(i) {
  G.sel = ((i % 9) + 9) % 9;
  renderHotbar();
  const nm = $('#blockname');
  nm.textContent = BLOCKS[G.hotbar[G.sel]].name;
  nm.classList.add('show');
  G.nameTimer = 1.5;
}

// ---------- UI bindings ----------

function bindUI() {
  document.querySelectorAll('.controls').forEach(el => { el.innerHTML = CONTROLS_HTML; });

  $('#btnCreate').onclick = () => {
    const name = ($('#newName').value.trim() || 'New World').slice(0, 32);
    const seedText = $('#newSeed').value.trim();
    const seed = parseSeed(seedText);
    const meta = { id: Storage.newId(), name, seed, seedText: seedText || String(seed), created: Date.now(), played: Date.now() };
    $('#newName').value = ''; $('#newSeed').value = '';
    startWorld(meta, null);
  };
  $('#btnImport').onclick = () => $('#importFile').click();
  $('#importFile').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const meta = Storage.importText(await f.text());
      renderWorldList();
      toast(`Imported "${meta.name}"`);
    } catch (err) { toast('Import failed: ' + err.message, 4000); }
  };

  $('#btnResume').onclick = resume;
  $('#btnSave').onclick = () => saveWorld(false);
  $('#btnExport').onclick = () => { if (saveWorld(true) !== false) Storage.exportFile(savePayload()); };
  $('#btnQuit').onclick = quitToTitle;

  const s = G.settings;
  const rd = $('#setRender'), se = $('#setSens'), fv = $('#setFov');
  const sync = () => {
    $('#rdVal').textContent = s.renderDist + ' chunks';
    $('#sensVal').textContent = s.sensitivity.toFixed(1);
    $('#fovVal').textContent = s.fov + '°';
  };
  rd.value = s.renderDist; se.value = s.sensitivity; fv.value = s.fov; sync();
  rd.oninput = () => { s.renderDist = +rd.value; if (G.world) G.world.radius = s.renderDist; sync(); Storage.saveSettings(s); };
  se.oninput = () => { s.sensitivity = +se.value; sync(); Storage.saveSettings(s); };
  fv.oninput = () => { s.fov = +fv.value; sync(); Storage.saveSettings(s); };
}

function bindInput() {
  const canvas = G.renderer.domElement;

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    G.mouse.left = G.mouse.right = false;
    if (locked) {
      G.state = 'playing';
      showScreen(null);
    } else if (G.state === 'playing') {
      openPause();
      saveWorld(true);
    }
  });

  canvas.addEventListener('click', () => { if (G.state === 'playing' && !document.pointerLockElement) lock(); });

  document.addEventListener('keydown', (e) => {
    if (G.state === 'inventory') {
      if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); closeInventory(); }
      else if (/^Digit[1-9]$/.test(e.code)) { G.sel = +e.code.slice(5) - 1; renderHotbar(); renderInventory(); }
      return;
    }
    if (G.state !== 'playing') return;
    if (['Space', 'Tab', 'F3'].includes(e.code)) e.preventDefault();
    G.keys[e.code] = true;
    if (/^Digit[1-9]$/.test(e.code)) selectSlot(+e.code.slice(5) - 1);
    else if (e.code === 'KeyE') openInventory();
    else if (e.code === 'KeyF' && !e.repeat) {
      G.player.flying = !G.player.flying;
      G.player.vel.y = 0;
      toast(G.player.flying ? 'Flying on' : 'Flying off', 1000);
    } else if (e.code === 'F3') {
      G.debug = !G.debug;
      $('#debug').classList.toggle('hidden', !G.debug);
    }
  });
  document.addEventListener('keyup', (e) => { G.keys[e.code] = false; });
  window.addEventListener('blur', () => { G.keys = {}; G.mouse.left = G.mouse.right = false; });

  document.addEventListener('mousedown', (e) => {
    if (G.state !== 'playing' || document.pointerLockElement !== canvas) return;
    if (e.button === 0) { G.mouse.left = true; G.actTimer.left = 0; }
    else if (e.button === 2) { G.mouse.right = true; G.actTimer.right = 0; }
    else if (e.button === 1) { e.preventDefault(); pickBlock(); }
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) G.mouse.left = false;
    else if (e.button === 2) G.mouse.right = false;
  });
  document.addEventListener('contextmenu', (e) => { if (G.state !== 'menu') e.preventDefault(); });
  document.addEventListener('mousemove', (e) => {
    if (G.state !== 'playing' || document.pointerLockElement !== canvas) return;
    const k = 0.0022 * G.settings.sensitivity;
    const p = G.player;
    p.yaw -= e.movementX * k;
    p.pitch -= e.movementY * k;
    const lim = Math.PI / 2 - 0.01;
    p.pitch = Math.max(-lim, Math.min(lim, p.pitch));
  });
  document.addEventListener('wheel', (e) => {
    if (G.state !== 'playing') return;
    selectSlot(G.sel + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener('beforeunload', () => { if (G.world && G.state !== 'loading') saveWorld(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.world && G.state !== 'loading') saveWorld(true); });
}

// ---------- Block interaction ----------

function breakBlock(hit) {
  if (!hit || !BLOCKS[hit.id].breakable) return;
  let fill = 0;
  // Neighbouring water flows into the gap
  for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
    if (LIQUID[G.world.getBlock(hit.x + dx, hit.y + dy, hit.z + dz)]) { fill = B.water; break; }
  }
  G.world.setBlock(hit.x, hit.y, hit.z, fill);
}

function placeBlock(hit) {
  if (!hit) return;
  const id = G.hotbar[G.sel];
  if (!id) return;
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  if (y < 0 || y >= WH) return;
  const cur = G.world.getBlock(x, y, z);
  if (cur !== 0 && !LIQUID[cur]) return;
  if (SOLID[id] && G.player.intersectsBlock(x, y, z)) return;
  G.world.setBlock(x, y, z, id);
}

function pickBlock() {
  const hit = G.target;
  if (!hit || !BLOCKS[hit.id].inInventory) return;
  const i = G.hotbar.indexOf(hit.id);
  if (i >= 0) selectSlot(i);
  else { G.hotbar[G.sel] = hit.id; selectSlot(G.sel); }
}

function interact(dt) {
  const p = G.player;
  const eye = p.eye(), dir = p.lookDir();
  const hit = raycast(G.world, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, REACH);
  G.target = hit;
  if (hit) {
    G.highlight.visible = true;
    G.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else G.highlight.visible = false;

  for (const btn of ['left', 'right']) {
    if (!G.mouse[btn]) continue;
    G.actTimer[btn] -= dt;
    if (G.actTimer[btn] <= 0) {
      G.actTimer[btn] = 0.25;
      if (btn === 'left') breakBlock(hit); else placeBlock(hit);
    }
  }
}

// ---------- Frame loop ----------

function timeString(t) {
  const mins = Math.floor(t * 24 * 60);
  return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = G.lastT ? Math.min(0.05, (now - G.lastT) / 1000) : 0.016;
  G.lastT = now;
  G.fpsAcc += dt; G.fpsN++;
  if (G.fpsAcc >= 0.5) { G.fps = Math.round(G.fpsN / G.fpsAcc); G.fpsAcc = 0; G.fpsN = 0; }

  const w = G.world, p = G.player, cam = G.camera;
  if (w) {
    if (G.state === 'loading') {
      w.update(p.pos.x, p.pos.z, 30);
      const prog = w.progress(p.pos.x, p.pos.z, 2);
      $('#loadbar').style.width = Math.round(prog * 100) + '%';
      if (prog >= 1) finishLoading();
    } else {
      if (G.state === 'playing' && w.isLoaded(p.pos.x, p.pos.z)) {
        const k = G.keys;
        p.update(dt, {
          fwd: (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0),
          strafe: (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0),
          jump: !!k.Space,
          sneak: !!(k.ShiftLeft || k.ShiftRight),
          sprint: !!(k.ShiftLeft || k.ShiftRight),
        }, w);
        interact(dt);
      } else if (G.state !== 'playing') {
        G.highlight.visible = G.highlight.visible && G.state !== 'menu';
      }
      if (G.state === 'playing' || G.state === 'inventory') G.time = (G.time + dt / DAY_SECONDS) % 1;
      w.update(p.pos.x, p.pos.z, 7);
      if (G.state === 'playing' && now - G.lastSave > 60000) saveWorld(true);
    }

    const eye = p.eye();
    cam.position.copy(eye);
    cam.rotation.set(p.pitch, p.yaw, 0);
    const targetFov = G.settings.fov + (p.sprinting ? 8 : 0);
    if (Math.abs(cam.fov - targetFov) > 0.05) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix(); }

    G.sky.update(eye, G.time, dt);
    const U = G.U;
    U.daylight.value = G.sky.daylight;
    const underwater = LIQUID[w.getBlock(Math.floor(eye.x), Math.floor(eye.y), Math.floor(eye.z))];
    if (underwater) {
      const d = G.sky.daylight;
      U.fogColor.value.setRGB(0.06 * d + 0.02, 0.2 * d + 0.03, 0.45 * d + 0.06);
      U.fogNear.value = 1; U.fogFar.value = 22;
    } else {
      U.fogColor.value.copy(G.sky.skyColor);
      U.fogFar.value = w.radius * CH - 4;
      U.fogNear.value = U.fogFar.value * 0.55;
    }
    G.scene.background.copy(U.fogColor.value);
    $('#underwater').classList.toggle('on', !!underwater);
    $('#modeflag').textContent = p.flying ? 'Flying' : '';

    G.waterT += dt;
    if (G.waterT > 0.15) { G.waterT = 0; animateAtlas(now / 1000); }

    if (G.nameTimer > 0) { G.nameTimer -= dt; if (G.nameTimer <= 0) $('#blockname').classList.remove('show'); }

    if (G.debug) {
      const t = G.target;
      $('#debug').textContent =
        `Block Builder Pro  ${G.fps} fps\n` +
        `XYZ: ${p.pos.x.toFixed(2)} ${p.pos.y.toFixed(2)} ${p.pos.z.toFixed(2)}\n` +
        `Chunk: ${Math.floor(p.pos.x) >> 4}, ${Math.floor(p.pos.z) >> 4}   loaded: ${w.chunks.size}\n` +
        `Time: ${timeString(G.time)}   Seed: ${G.meta.seed}\n` +
        `Looking at: ${t ? `${BLOCKS[t.id].name} (${t.x}, ${t.y}, ${t.z})` : '—'}`;
    }
  }
  G.renderer.render(G.scene, cam);
}

window.addEventListener('load', () => {
  try {
    if (typeof THREE === 'undefined') throw new Error('Three.js failed to load (lib/three.min.js missing?)');
    init();
  } catch (e) {
    console.error(e);
    document.body.innerHTML = `<div style="color:#fff;font:16px sans-serif;padding:40px">Block Builder Pro could not start: ${String(e.message).replace(/</g, '&lt;')}<br>Your browser needs WebGL support.</div>`;
  }
});
