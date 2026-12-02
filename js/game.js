'use strict';
// Main game: rendering setup, realms and portals, input, block interaction, characters,
// collectibles, menus, HUD and the frame loop.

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
uniform float nightGlow;
varying vec2 vUv;
varying vec3 vLight;
varying float vDist;
void main() {
  vec4 tex = texture2D(map, vUv);
  if (tex.a < alphaCut) discard;
  vec3 lc;
  // Candy that glows after dark has 4 added to its block light
  float blockLight = vLight.z, glow = 0.0;
  if (blockLight > 3.5) { blockLight -= 4.0; glow = nightGlow; }
  if (blockLight > 1.5) {
    lc = vec3(1.0); // emissive block
  } else {
    float sky = vLight.y * daylight;
    vec3 blk = blockLight * vec3(1.0, 0.86, 0.62);
    lc = (max(vec3(sky), blk) + 0.035) * vLight.x;
    lc = max(lc, vec3(glow));
  }
  vec3 col = tex.rgb * lc;
  float f = smoothstep(fogNear, fogFar, vDist);
  gl_FragColor = vec4(mix(col, fogColor, f), tex.a);
}`;

const CONTROLS_HTML = `
<table>
<tr><td>W A S D / ↑ ↓</td><td>Walk</td></tr>
<tr><td>← →</td><td>Turn the camera</td></tr>
<tr><td>Q / Z</td><td>Look up / look down (Page Up / Page Down work too)</td></tr>
<tr><td>Mouse</td><td>Point and click on things (free cursor)</td></tr>
<tr><td>Right-drag</td><td>Hold the right mouse button and drag to look around</td></tr>
<tr><td>Tab</td><td>Switch between free cursor and mouse look</td></tr>
<tr><td>Space</td><td>Jump / swim up / fly up</td></tr>
<tr><td>Shift</td><td>Sprint / fly down</td></tr>
<tr><td>Double-tap Space</td><td>Start / stop flying (stopping drops you back to the ground)</td></tr>
<tr><td>F</td><td>Toggle flying</td></tr>
<tr><td>T</td><td>Time of day: cycle → always day → always night</td></tr>
<tr><td>V</td><td>Switch view: first person / third person / front view</td></tr>
<tr><td>+ / −</td><td>Zoom in / out (zoom out far enough to go third person)</td></tr>
<tr><td>Hold left click</td><td>Mine a block (hold until it cracks apart)</td></tr>
<tr><td>Right click</td><td>Place block · talk to characters · sleep in a bed · cook at a stove · sort mail</td></tr>
<tr><td>R</td><td>Talk to the person next to you (1–5 pick what to say), or use the bed / stove / mail cart next to you</td></tr>
<tr><td>X</td><td>Eat a snack from your lunchbox</td></tr>
<tr><td>Middle click</td><td>Pick the block you're aiming at</td></tr>
<tr><td>1–9 / wheel</td><td>Choose hotbar slot</td></tr>
<tr><td>E</td><td>Block menu</td></tr>
<tr><td>B</td><td>Backpack (your mined blocks and treasures)</td></tr>
<tr><td>C</td><td>Christmas collection</td></tr>
<tr><td>M</td><td>Realm map: drag to move it, wheel to zoom, double-click to drop a 📍 marker</td></tr>
<tr><td>J</td><td>Quest list: see goals and rewards, and choose one to track</td></tr>
<tr><td>N</td><td>Sound on / off</td></tr>
<tr><td>Y</td><td>Quick messages when playing with friends (then 1–8). To host, choose <b>Play with friends</b> in the pause menu</td></tr>
<tr><td>On ice</td><td>Skate! You keep gliding after you let go. Hold Shift to go faster, steer early, and press the opposite way to brake</td></tr>
<tr><td>G (on ice)</td><td>Trick! Hold W, S, A or D for different ones, or jump first for flips, rolls and twists. Mix tricks to build a combo</td></tr>
<tr><td>R at a taxi</td><td>In New York, get in and ride anywhere (right-clicking the taxi works too)</td></tr>
<tr><td>R at a gold ring</td><td>Start an activity on the Journey or at the North Pole. Press R again to stop</td></tr>
<tr><td>On a reindeer</td><td>A / D turn, Space flies up, Shift flies down, S slows down</td></tr>
<tr><td>Ice fishing</td><td>Space when you get a bite, then Space again when the marker is in the green</td></tr>
<tr><td>On the sled</td><td>A / D or ← → steer, Space jumps, S brakes</td></tr>
<tr><td>H</td><td>Show / hide the controls key</td></tr>
<tr><td>F3</td><td>Debug info</td></tr>
<tr><td>Esc</td><td>Pause / save</td></tr>
</table>
<p class="tip"><b>Portals:</b> stand in a swirling portal to travel. To build your own, make a rectangle frame
(at least 2 wide and 3 tall inside) and right-click it with the <b>Jingle Bell</b>:
<b>Peppermint</b> → North Pole · <b>Candy Cane</b> → the Journey · <b>Taxi Yellow</b> → New York.</p>`;

const DAY_SECONDS = 1200; // one full day/night cycle = 20 minutes
const REACH = 6;
const DEFAULT_HOTBAR = ['candy_cane_block', 'peppermint', 'bed', 'gingerbread_bricks', 'xmas_lights', 'lamp', 'taxi_yellow', 'blue_ice', 'jingle_bell'];
const INV_CATS = [['special', 'Items'], ['xmas', 'Christmas & Candy'], ['nyc', 'New York City'], ['build', 'Building'], ['nature', 'Nature']];

const $ = (s) => document.querySelector(s);

const G = {
  state: 'menu', // menu | loading | playing | paused | inventory | collection
  renderer: null, scene: null, camera: null, sky: null, mats: null, U: null, highlight: null,
  hemi: null, sun: null, props: null, snow: null, npcs: null,
  world: null, player: null, meta: null,
  realm: 'northpole', inst: null, realmCache: {}, realmEdits: {}, collected: new Set(),
  time: 0.3,
  hotbar: DEFAULT_HOTBAR.map(k => B[k]), sel: 0,
  keys: {}, mouse: { left: false, right: false }, actTimer: { left: 0, right: 0 }, clickFresh: null,
  target: null, lastSave: 0, debug: false, settings: Storage.loadSettings(),
  lastT: 0, fpsAcc: 0, fpsN: 0, fps: 0, waterT: 0, nameTimer: 0,
  portalT: 0, portalCool: 0, dialogNpc: null, dialogTimer: 0,
  camMode: 0,   // 0 = first person, 1 = third person behind, 2 = third person facing Buddy
  zoom: 1,      // first-person zoom (1x = normal view)
  camDist: 4,   // third-person camera distance
  buddy: null, buddyWalk: 0,
  mine: { key: null, t: 0, need: 1, warned: false }, // hold-to-mine progress
  backpack: new Map(), // block id -> count of blocks you have mined
};

G.freeCursor = G.settings.freeCursor !== false; // free cursor is on unless turned off
G.mouseX = window.innerWidth / 2; G.mouseY = window.innerHeight / 2;

const CAM_NAMES = ['First person', 'Third person', 'Third person (front view)'];
const ZOOM_MAX = 4, DIST_MIN = 2, DIST_MAX = 14;

function setCamMode(m, quiet) {
  G.camMode = m;
  if (m !== 0) G.zoom = 1;
  if (!quiet) toast(`${CAM_NAMES[m]}  ·  V to switch view, + / − to zoom`, 1500);
}

// + zooms in, − zooms out. Zooming out past normal first person moves the camera behind Buddy,
// and zooming in close behind him drops back into first person.
function zoomStep(dir) {
  if (G.camMode === 0) {
    if (dir > 0) G.zoom = Math.min(ZOOM_MAX, G.zoom * 1.3);
    else if (G.zoom > 1.01) G.zoom = Math.max(1, G.zoom / 1.3);
    else { G.camDist = DIST_MIN + 1; setCamMode(1, true); }
  } else {
    if (dir > 0) {
      G.camDist -= 1;
      if (G.camDist < DIST_MIN) { G.camDist = DIST_MIN + 1; setCamMode(0, true); }
    } else G.camDist = Math.min(DIST_MAX, G.camDist + 1);
  }
  const label = G.camMode === 0 ? `Zoom ${G.zoom.toFixed(1)}×` : `${CAM_NAMES[G.camMode]} · distance ${G.camDist}`;
  toast(label, 900);
}

// Place the camera for the current view mode and pose Buddy's model.
function updateCamera(eye, dt) {
  const p = G.player, cam = G.camera;
  const mode = Adventure.riding() || (G.camMode === 0 && Tricks.showing()) ? 1 : G.camMode;
  const fovBase = G.settings.fov + (p.sprinting ? 8 : 0);
  const targetFov = mode === 0 ? fovBase / G.zoom : fovBase;
  if (Math.abs(cam.fov - targetFov) > 0.05) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix(); }

  if (mode === 0) {
    cam.position.copy(eye);
    cam.rotation.set(p.pitch, p.yaw, 0);
  } else {
    const d = p.lookDir(), s = mode === 1 ? -1 : 1;
    // Pull the camera in if a block is in the way, so it never ends up inside a wall
    const camDist = Adventure.mode === 'race' ? Math.max(7, G.camDist) : G.camDist; // see past the reindeer
    let dist = camDist;
    for (let t = 0.2; t <= camDist; t += 0.1) {
      const id = G.world.getBlock(Math.floor(eye.x + d.x * s * t), Math.floor(eye.y + d.y * s * t), Math.floor(eye.z + d.z * s * t));
      if (SOLID[id]) { dist = Math.max(0.3, t - 0.3); break; }
    }
    cam.position.set(eye.x + d.x * s * dist, eye.y + d.y * s * dist, eye.z + d.z * s * dist);
    if (mode === 1) cam.rotation.set(p.pitch, p.yaw, 0);
    else cam.lookAt(eye);
  }
  const locked = document.pointerLockElement === G.renderer.domElement;
  $('#crosshair').style.visibility = (mode === 2 || (G.freeCursor && !locked)) ? 'hidden' : 'visible';

  const b = Net.avatar || G.buddy;
  if (Net.avatar) G.buddy.root.visible = false;
  const rider = p.skating || Adventure.riding(); // the skater takes over on the ice, the sled and the reindeer
  b.root.visible = mode !== 0 && !rider;
  G.skater.pivot.visible = mode !== 0 && rider;
  if (mode !== 0) {
    b.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    b.root.rotation.y = p.yaw + Math.PI;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    // Long, slow strides on the ice
    G.buddyWalk += dt * speed * (p.skating ? 0.6 : 2.2);
    const sw = Math.sin(G.buddyWalk) * Math.min(1, speed / 4) * (p.skating ? 0.45 : 0.7);
    const P = b.parts;
    P.legL.rotation.x = sw; P.legR.rotation.x = -sw; P.armL.rotation.x = -sw * 0.8; P.armR.rotation.x = sw * 0.8;
    Tricks.pose(G.skater, sw);
    if (Adventure.riding()) { // sitting on the sled or the reindeer
      const onDeer = Adventure.mode === 'race';
      G.skater.pivot.position.y = p.pos.y + SKATER_MID + (onDeer ? 0.6 : -0.3);
      G.skater.parts.legL.rotation.set(onDeer ? -0.5 : -1.45, 0, onDeer ? -0.55 : 0);
      G.skater.parts.legR.rotation.set(onDeer ? -0.5 : -1.45, 0, onDeer ? 0.55 : 0);
      G.skater.parts.armL.rotation.set(-0.8, 0, -0.2);
      G.skater.parts.armR.rotation.set(-0.8, 0, 0.2);
    }
  }
}

const iconCache = {};
function blockIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const def = BLOCKS[id];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 48;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const src = t => [(t % ATLAS_COLS) * TILE, Math.floor(t / ATLAS_COLS) * TILE];
  if (def.item) {
    const [sx, sy] = src(def.tiles[0]);
    g.drawImage(Atlas.canvas, sx, sy, TILE, TILE, 4, 4, 40, 40);
    return (iconCache[id] = cv.toDataURL());
  }
  const face = (tile, m, shade) => {
    g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    g.globalCompositeOperation = 'source-over';
    const [sx, sy] = src(tile);
    g.drawImage(Atlas.canvas, sx, sy, TILE, TILE, 0, 0, TILE, TILE);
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
  for (const s of ['#menu', '#pause', '#inventory', '#loading', '#collection', '#mapScreen', '#backpack', '#quests', '#taxi', '#friends']) $(s).classList.toggle('hidden', s !== id);
  $('#hud').classList.toggle('hidden', !(id === null || id === '#inventory' || id === '#pause' || id === '#collection' || id === '#mapScreen' || id === '#backpack' || id === '#quests' || id === '#friends'));
}

function renderMap() {
  $('#mapTitle').textContent = `Map of ${REALMS[G.realm].name}`;
  MapNav.view = null; // start with the whole area in view
  drawMap();
}
function drawMap() {
  MapNav.view = MapView.drawFull($('#bigMap'), G.realm, G.inst, G.player, MapNav.view, G.waypoint && G.waypoint.realm === G.realm ? G.waypoint : null);
}

// Full map navigation: drag to move it, wheel or +/- to zoom, double-click to drop a marker.
const MapNav = {
  view: null, drag: null,
  toWorld(cv, cx, cy) {
    const r = cv.getBoundingClientRect(), v = this.view;
    const x = (cx - r.left) * cv.width / r.width, y = (cy - r.top) * cv.height / r.height;
    return { x: v.cx + (x - cv.width / 2) / v.s, z: v.cz + (y - cv.height / 2) / v.s };
  },
  zoom(f, at) {
    const v = this.view;
    if (!v) return;
    const ns = Math.max(0.15, Math.min(12, v.s * f));
    if (at) { v.cx = at.x - (at.x - v.cx) * v.s / ns; v.cz = at.z - (at.z - v.cz) * v.s / ns; }
    v.s = ns;
    drawMap();
  },
  pan(dx, dz) { if (!this.view) return; this.view.cx += dx / this.view.s; this.view.cz += dz / this.view.s; drawMap(); },
  center() { if (!this.view) return; this.view.cx = G.player.pos.x; this.view.cz = G.player.pos.z; drawMap(); },
  key(code) {
    const step = 60;
    if (code === 'KeyW' || code === 'ArrowUp') this.pan(0, -step);
    else if (code === 'KeyS' || code === 'ArrowDown') this.pan(0, step);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.pan(-step, 0);
    else if (code === 'KeyD' || code === 'ArrowRight') this.pan(step, 0);
    else if (code === 'Equal' || code === 'NumpadAdd') this.zoom(1.3);
    else if (code === 'Minus' || code === 'NumpadSubtract') this.zoom(1 / 1.3);
    else if (code === 'Space' || code === 'KeyC') this.center();
    else if (code === 'KeyX') setWaypoint(null);
    else return false;
    return true;
  },
  bind() {
    const cv = $('#bigMap');
    cv.addEventListener('mousedown', e => { e.preventDefault(); this.drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.classList.add('dragging'); });
    window.addEventListener('mousemove', e => {
      if (!this.drag || !this.view) return;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.x = e.clientX; this.drag.y = e.clientY;
      this.pan(-dx * k, -dy * k);
    });
    window.addEventListener('mouseup', () => { this.drag = null; cv.classList.remove('dragging'); });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, this.toWorld(cv, e.clientX, e.clientY)); }, { passive: false });
    cv.addEventListener('dblclick', e => { const w = this.toWorld(cv, e.clientX, e.clientY); setWaypoint({ realm: G.realm, x: Math.round(w.x), z: Math.round(w.z) }); });
    cv.addEventListener('contextmenu', e => { e.preventDefault(); const w = this.toWorld(cv, e.clientX, e.clientY); setWaypoint({ realm: G.realm, x: Math.round(w.x), z: Math.round(w.z) }); });
    $('#mapCenter').onclick = () => this.center();
    $('#mapZoomIn').onclick = () => this.zoom(1.3);
    $('#mapZoomOut').onclick = () => this.zoom(1 / 1.3);
    $('#mapClearPin').onclick = () => setWaypoint(null);
  },
};

// A marker you drop on the map: a golden beam in the world, a pin on the minimap, and a distance readout.
function setWaypoint(wp) {
  G.waypoint = wp;
  if (wp) toast('📍 Marker dropped! Follow the golden beam (or the 📍 on your minimap).', 2500);
  else toast('📍 Marker removed', 1200);
  updateWaypointBeam();
  if (G.state === 'map' || G.state === 'map-paused') drawMap();
}

function updateWaypointBeam() {
  if (!G.wayBeam) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd75e, transparent: true, opacity: 0.45, depthWrite: false });
    G.wayBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 260, 10, 1, true), mat);
    G.scene.add(G.wayBeam);
  }
  const wp = G.waypoint, on = !!wp && wp.realm === G.realm;
  G.wayBeam.visible = on;
  if (on) G.wayBeam.position.set(wp.x + 0.5, 130, wp.z + 0.5);
}

function updateWaypointHud() {
  const el = $('#wayHud'), wp = G.waypoint;
  if (!wp || wp.realm !== G.realm) { el.classList.add('hidden'); return; }
  const p = G.player, dx = wp.x + 0.5 - p.pos.x, dz = wp.z + 0.5 - p.pos.z, d = Math.hypot(dx, dz);
  if (d < 3) { setWaypoint(null); toast('📍 You made it to your marker!', 2200); el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const t = `📍 Marker: ${Math.round(d)} blocks ${compassDir(dx, dz)}`;
  if (el.textContent !== t) el.textContent = t;
}

function realmTitle(text) {
  const el = $('#realmTitle');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

// ---------- Setup ----------

function init() {
  buildAtlas();
  MapView.init();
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
    fogNear: { value: 60 }, fogFar: { value: 92 }, nightGlow: { value: 0 },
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
  G.crackTex = makeCrackTextures();
  G.crack = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012),
    new THREE.MeshBasicMaterial({ map: G.crackTex[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  G.crack.visible = false;
  G.scene.add(G.crack);

  // Lights only affect characters (terrain uses its own lighting)
  G.hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.7);
  G.sun = new THREE.DirectionalLight(0xffffff, 0.5);
  G.sun.position.set(0.4, 1, 0.3);
  G.scene.add(G.hemi, G.sun);

  G.sky = new Sky(G.scene);
  G.props = new PropLayer(G.scene);
  G.snow = new Snowfall(G.scene);
  G.npcs = new NPCManager(G.scene);
  // Buddy himself, seen in third person: a full-size human in his elf suit and yellow tights
  G.buddy = buildNPCModel({ kind: 'human', look: { shirt: 'elf', hat: 'elf', hair: 'brown', height: 1.85 } });
  G.buddy.root.visible = false;
  G.scene.add(G.buddy.root);
  G.skater = buildSkater(G.scene);
  Hand.init();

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

// ---------- Worlds and realms ----------

function realmInstance(id) {
  if (!G.realmCache[id]) {
    G.realmCache[id] = REALMS[id].create(G.meta.seed);
    addTaxiStand(id, G.realmCache[id]);
  }
  return G.realmCache[id];
}

function startWorld(meta, payload) {
  if (G.world) { G.world.dispose(); G.world = null; }
  G.meta = meta;
  G.realmCache = {};
  G.taxiSpot = null;
  G.realmEdits = {};
  G.retiredEdits = {}; // builds from realms that were removed: kept in the save as they are, but not loaded
  G.player = new Player();
  let realm = 'northpole', pstate = null;
  if (payload) {
    if (payload.v >= 2) {
      for (const k of Object.keys(payload.edits || {})) {
        if (REALMS[k]) G.realmEdits[k] = parseEditMap(payload.edits[k]);
        else G.retiredEdits[k] = payload.edits[k];
      }
      // If the saved realm was removed, start at the North Pole: the saved position means nothing there
      if (REALMS[payload.realm]) { realm = payload.realm; pstate = payload.player || null; }
    } else {
      // Saves from before the realms update were all in the Winter Wilds, which was removed
      G.retiredEdits.overworld = payload.edits;
    }
    G.collected = new Set(payload.collected || []);
    G.backpack = new Map(payload.backpack || []);
    G.time = typeof payload.time === 'number' ? payload.time : 0.3;
    G.hotbar = Array.isArray(payload.hotbar) && payload.hotbar.length === 9
      ? payload.hotbar.map(id => (BLOCKS[id] && BLOCKS[id].inInventory ? id : B.dirt))
      : DEFAULT_HOTBAR.map(k => B[k]);
    if (!(payload.v >= 2) && !G.hotbar.includes(B.jingle_bell)) G.hotbar[8] = B.jingle_bell;
    G.sel = payload.sel | 0;
    // Start holding a real block, not the Jingle Bell
    if (BLOCKS[G.hotbar[G.sel]].item) G.sel = Math.max(0, G.hotbar.findIndex(id => !BLOCKS[id].item));
  } else {
    G.collected = new Set();
    G.backpack = new Map();
    G.time = 0.3;
    G.hotbar = DEFAULT_HOTBAR.map(k => B[k]);
    G.sel = 0;
  }
  G.welcome = !payload;
  initLife(payload);
  Quests.init(payload);
  renderHotbar();
  enterRealm(realm, pstate);
}

function enterRealm(id, pstate) {
  if (G.world) {
    G.realmEdits[G.realm] = G.world.edits;
    G.world.dispose();
  }
  G.realm = id;
  const inst = realmInstance(id);
  G.inst = inst;
  G.world = new World(inst.gen, G.scene, G.mats);
  G.world.radius = G.settings.renderDist;
  G.world.edits = G.realmEdits[id] || (G.realmEdits[id] = new Map());
  G.world.onMeshed = c => MapView.addChunk(id, c);
  const p = G.player;
  p.vel.set(0, 0, 0);
  p.skating = false;
  Tricks.reset();
  if (pstate) {
    p.pos.set(pstate.x || 0, pstate.y || 80, pstate.z || 0);
    p.yaw = pstate.yaw || 0; p.pitch = pstate.pitch || 0; p.flying = !!pstate.flying;
  } else {
    const a = inst.arrival;
    p.pos.set(a.x, a.y, a.z);
    p.yaw = a.yaw; p.pitch = 0;
  }
  G.props.build(inst, G.collected);
  G.npcs.build(inst);
  Adventure.enter(id);
  G.snow.ready = false;
  hideDialog();
  if (G.talkNpc) Talk.close();
  G.portalT = 0; G.portalCool = 2.5;
  G.highlight.visible = false;
  G.state = 'loading';
  $('#loadTitle').textContent = REALMS[id].interior ? `Walking into ${REALMS[id].name}…` : `Traveling to ${REALMS[id].name}…`;
  updateWaypointBeam();
  $('#loadbar').style.width = '0%';
  showScreen('#loading');
}

function finishLoading() {
  const p = G.player, w = G.world;
  if (G.taxiSpot && !Taxi.land()) return; // heading somewhere else, so keep loading
  let guard = 0;
  while (p.collides(w) && guard++ < WH) p.pos.y += 1;
  Quests.addUnique('visited', G.realm);
  saveWorld(true);
  realmTitle(REALMS[G.realm].name);
  if (G.welcome) {
    G.welcome = false;
    openPause('Welcome to the North Pole, Buddy!', 'Play');
    return;
  }
  if (document.pointerLockElement === G.renderer.domElement || G.freeCursor) { G.state = 'playing'; showScreen(null); }
  else openPause(REALMS[G.realm].name, 'Play');
}

function travel(dest, arrive) {
  Sound.play('travel');
  saveWorld(true);
  const p = G.player;
  enterRealm(dest, arrive ? { x: arrive.x, y: arrive.y, z: arrive.z, yaw: arrive.yaw, pitch: p.pitch, flying: false } : null);
  G.portalCool = 1.5;
}

function savePayload() {
  const p = G.player;
  G.realmEdits[G.realm] = G.world.edits;
  const edits = Object.assign({}, G.retiredEdits);
  for (const k of Object.keys(G.realmEdits)) edits[k] = serializeEditMap(G.realmEdits[k]);
  return {
    v: 2,
    meta: G.meta,
    realm: G.realm,
    player: { x: +p.pos.x.toFixed(3), y: +p.pos.y.toFixed(3), z: +p.pos.z.toFixed(3), yaw: +p.yaw.toFixed(4), pitch: +p.pitch.toFixed(4), flying: p.flying },
    time: G.time,
    hotbar: G.hotbar.slice(),
    sel: G.sel,
    edits,
    collected: [...G.collected],
    backpack: [...G.backpack],
    food: [...G.food],
    energy: Math.round(G.energy * 10) / 10,
    mailSorted: G.mail.sorted,
    waypoint: G.waypoint,
    quests: Quests.save(),
  };
}

function saveWorld(silent) {
  if (!G.world || G.state === 'loading') return false;
  G.meta.realm = G.realm;
  let ok;
  if (G.meta.guestOf) { // in a friend's world: save your own progress, never their world
    const own = savePayload();
    delete own.edits;
    delete own.meta;
    ok = Storage.saveGuest(G.meta.guestOf, own);
  } else ok = Storage.save(savePayload());
  G.lastSave = performance.now();
  if (!ok) toast('Could not save — browser storage is full. Use "Export world file" to keep a copy.', 5000);
  else if (!silent) toast(G.meta.guestOf ? 'Your progress is saved. The host saves the world.' : 'World saved');
  return ok;
}

function quitToTitle() {
  saveWorld(true);
  if (document.pointerLockElement) document.exitPointerLock();
  Adventure.clear();
  for (const s of ['#talkBox', '#cookBox']) $(s).classList.remove('show');
  G.talkNpc = null;
  Net.leave();
  G.world.dispose();
  G.world = null;
  G.props.clear();
  G.npcs.clear();
  hideDialog();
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
    const where = m.realm && REALMS[m.realm] ? ` · in ${REALMS[m.realm].name}` : '';
    sub.textContent = `Seed ${m.seedText || m.seed}${where} · last played ${new Date(m.played || m.created).toLocaleString()}`;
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

// ---------- Pointer lock, pause, inventory and collection ----------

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
  if (G.freeCursor) { G.state = 'playing'; showScreen(null); return; }
  lock(() => toast('Click Resume again to capture the mouse'));
}

// Free cursor (Roblox-style): the mouse pointer is free to click on things, and holding the right
// button while dragging turns the camera. Mouse look: the pointer is captured and moving the mouse looks around.
function setFreeCursor(on, quiet) {
  G.freeCursor = on;
  G.settings.freeCursor = on;
  Storage.saveSettings(G.settings);
  const box = $('#setFree');
  if (box) box.checked = on;
  if (G.state === 'playing') {
    if (on) { if (document.pointerLockElement) document.exitPointerLock(); }
    else lock(() => { G.freeCursor = true; G.settings.freeCursor = true; if (box) box.checked = true; toast('Click the game once, then press Tab again for mouse look', 2500); });
  }
  if (!quiet) toast(on ? 'Free cursor: click on things · hold the right mouse button and drag to look around · Tab for mouse look'
    : 'Mouse look: move the mouse to look around · Tab for free cursor', 3200);
}

// Ray from the camera through the mouse pointer (free cursor) or through the screen centre.
function aimRay() {
  const p = G.player, eye = p.eye();
  const locked = document.pointerLockElement === G.renderer.domElement;
  if (!G.freeCursor || locked) return { o: eye, d: p.lookDir(), extra: 0 };
  const cam = G.camera, r = G.renderer.domElement.getBoundingClientRect();
  const nx = ((G.mouseX - r.left) / r.width) * 2 - 1, ny = -((G.mouseY - r.top) / r.height) * 2 + 1;
  const d = new THREE.Vector3(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize();
  return { o: cam.position.clone(), d, extra: cam.position.distanceTo(eye) };
}

function openOverlay(state, screen, render) {
  G.state = state;
  G.mouse.left = G.mouse.right = false;
  render();
  showScreen(screen);
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeOverlay() {
  G.state = 'playing';
  showScreen(null);
  if (!G.freeCursor) lock(() => openPause());
}

function renderInventory() {
  const grid = $('#invGrid');
  if (!grid.childElementCount) {
    for (const [cat, title] of INV_CATS) {
      const ids = INVENTORY_BLOCKS.filter(id => BLOCKS[id].cat === cat);
      if (!ids.length) continue;
      const h = document.createElement('h3');
      h.textContent = title;
      const sec = document.createElement('div');
      sec.className = 'invSection';
      for (const id of ids) {
        const b = document.createElement('button');
        b.className = 'slot';
        b.title = BLOCKS[id].name;
        const img = document.createElement('img');
        img.src = blockIcon(id);
        img.alt = BLOCKS[id].name;
        b.appendChild(img);
        b.onclick = () => { G.hotbar[G.sel] = id; renderHotbar(); renderInventory(); };
        b.onmouseenter = () => { $('#invName').textContent = BLOCKS[id].name; };
        sec.appendChild(b);
      }
      grid.append(h, sec);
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

function renderCollection() {
  const box = $('#collList');
  box.innerHTML = '';
  let found = 0, total = 0;
  for (const id of REALM_ORDER) {
    const inst = realmInstance(id);
    const h = document.createElement('h3');
    const got = inst.collectibles.filter(c => G.collected.has(c.id)).length;
    h.textContent = `${REALMS[id].name} — ${got}/${inst.collectibles.length}`;
    const grid = document.createElement('div');
    grid.className = 'collGrid';
    for (const c of inst.collectibles) {
      total++;
      const has = G.collected.has(c.id);
      if (has) found++;
      const card = document.createElement('div');
      card.className = 'coll' + (has ? ' got' : '');
      const em = document.createElement('div'); em.className = 'cemoji'; em.textContent = has ? c.emoji : '❔';
      const nm = document.createElement('div'); nm.className = 'cname'; nm.textContent = has ? c.name : '???';
      const ds = document.createElement('div'); ds.className = 'cdesc'; ds.textContent = has ? c.desc : c.night ? 'Only appears after dark.' : 'Still hidden somewhere in this realm.';
      card.append(em, nm, ds);
      grid.appendChild(card);
    }
    box.append(h, grid);
  }
  $('#collTitle').textContent = `Buddy's Christmas Collection — ${found} of ${total} found`;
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
    // In survival building, show how many of each block are left in the backpack
    let cnt = s.querySelector('.cnt');
    const show = G.settings.survival && !BLOCKS[G.hotbar[i]].item;
    if (show && !cnt) { cnt = document.createElement('span'); cnt.className = 'cnt'; s.appendChild(cnt); }
    if (cnt) { cnt.style.display = show ? '' : 'none'; if (show) cnt.textContent = G.backpack.get(G.hotbar[i]) || 0; }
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

// ---------- Dialog ----------

function talk(npc) {
  if (G.state === 'playing') { Talk.open(npc); return; }
  const line = npc.nextLine();
  $('#dialogName').textContent = npc.name;
  $('#dialogText').textContent = line;
  $('#dialog').classList.add('show');
  G.dialogNpc = npc;
  G.dialogTimer = 7;
}

function hideDialog() {
  $('#dialog').classList.remove('show');
  G.dialogNpc = null;
}

// ---------- UI bindings ----------

// The small controls key in the corner. H (or its buttons) shows and hides it; the choice is remembered.
function applyKeyHelp() {
  const show = G.settings.showKeys !== false;
  $('#keyhelp').classList.toggle('hidden', !show);
  $('#keyhelpTab').classList.toggle('hidden', show);
}

function toggleKeyHelp() {
  G.settings.showKeys = G.settings.showKeys === false;
  Storage.saveSettings(G.settings);
  applyKeyHelp();
}

function bindUI() {
  $('#khClose').onclick = toggleKeyHelp;
  $('#keyhelpTab').onclick = toggleKeyHelp;
  applyKeyHelp();
  MapNav.bind();
  Sound.bind();
  Taxi.bind();
  Adventure.bindWinter();
  Net.bind();
  $('#cookAll').onclick = () => Cook.all();
  $('#cookEat').onclick = () => Cook.eat();
  $('#cookPack').onclick = () => Cook.pack();
  $('#cookClose').onclick = () => Cook.close();

  document.querySelectorAll('.controls').forEach(el => { el.innerHTML = CONTROLS_HTML; });

  $('#btnCreate').onclick = () => {
    const name = ($('#newName').value.trim() || "Buddy's World").slice(0, 32);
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
  $('#btnCollection').onclick = () => { renderCollection(); G.state = 'collection-paused'; showScreen('#collection'); };
  $('#btnQuests').onclick = () => { Quests.render(); G.state = 'quests-paused'; showScreen('#quests'); };
  $('#questHud').onclick = () => {
    $('#questHud').blur(); // so Space jumps instead of pressing this button again
    if (G.state === 'playing') openOverlay('quests', '#quests', () => Quests.render());
    else if (G.state === 'paused') $('#btnQuests').onclick();
  };
  $('#btnQuestClose').onclick = () => { if (G.state === 'quests-paused') openPause(); else closeOverlay(); };
  const openMapFromPause = () => { renderMap(); G.state = 'map-paused'; showScreen('#mapScreen'); };
  $('#btnMap').onclick = openMapFromPause;
  const openBackpack = () => {
    if (G.state === 'paused') { renderBackpack(); G.state = 'backpack-paused'; showScreen('#backpack'); }
    else if (G.state === 'playing') openOverlay('backpack', '#backpack', renderBackpack);
  };
  $('#btnBackpack').onclick = openBackpack;
  $('#bpButton').onclick = openBackpack;
  $('#lunchBtn').onclick = openBackpack;
  $('#setEnergy').checked = G.settings.energy !== false;
  $('#setEnergy').onchange = e => {
    G.settings.energy = e.target.checked; Storage.saveSettings(G.settings); renderEnergy(); renderLunchbox();
    toast(e.target.checked ? 'Energy meter on: walking uses energy — eat food or sleep in a bed to refill it' : 'Energy meter off: Buddy never gets tired (food still gives a sugar rush)', 3000);
  };
  $('#btnBpClose').onclick = () => { if (G.state === 'backpack-paused') openPause(); else closeOverlay(); };
  $('#setSurvival').onchange = e => {
    G.settings.survival = e.target.checked; Storage.saveSettings(G.settings); renderHotbar(); renderBackpack();
    toast(G.settings.survival ? 'Survival building on: placing a block uses one from your backpack' : 'Survival building off: build with unlimited blocks', 2500);
  };
  $('#minimap').onclick = () => {
    if (G.state === 'paused') openMapFromPause();
    else if (G.state === 'playing') openOverlay('map', '#mapScreen', renderMap);
  };
  $('#setFree').checked = G.freeCursor;
  $('#setFree').onchange = e => setFreeCursor(e.target.checked, true);
  $('#btnMapClose').onclick = () => {
    if (G.state === 'map-paused') openPause();
    else closeOverlay();
  };
  $('#btnCollClose').onclick = () => {
    if (G.state === 'collection-paused') openPause();
    else closeOverlay();
  };
  $('#btnExport').onclick = () => { if (G.meta.guestOf) { toast('Only the host can export this world', 2000); return; } if (saveWorld(true) !== false) Storage.exportFile(savePayload()); };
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
  $('#setTime').value = s.timeMode || 'cycle';
  $('#setTime').onchange = e => setTimeMode(e.target.value);
}

// Time of day: 'cycle' runs the normal day/night cycle, 'day' and 'night' hold it there.
const TIME_TARGET = { day: 0.45, night: 0.0 };
const TIME_LABEL = { cycle: '🌗 Day & night cycle', day: '☀️ Always day', night: '🌙 Always night' };
function currentTimeMode() { return Net.role === 'guest' ? Net.timeMode : G.settings.timeMode || 'cycle'; }
function setTimeMode(mode) {
  if (Net.role === 'guest') {
    $('#setTime').value = G.settings.timeMode || 'cycle';
    toast('Only the host can change the time of day', 1800);
    return;
  }
  G.settings.timeMode = mode;
  Storage.saveSettings(G.settings);
  $('#setTime').value = mode;
  toast(TIME_LABEL[mode], 1400);
  Net.sendTime();
}
// Glide the clock toward the chosen time (taking the short way round) so the sky fades rather than snaps.
function stepTime(dt) {
  const mode = currentTimeMode();
  if (mode === 'cycle') { G.time = (G.time + dt / DAY_SECONDS) % 1; return; }
  let diff = TIME_TARGET[mode] - G.time;
  diff -= Math.round(diff); // shortest way around the clock
  const step = Math.min(Math.abs(diff), dt * 0.25);
  G.time = (G.time + Math.sign(diff) * step + 1) % 1;
}

function bindInput() {
  const canvas = G.renderer.domElement;

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    G.mouse.left = G.mouse.right = false;
    if (locked) {
      if (G.state === 'loading') return; // finishLoading starts play when the world is ready
      G.state = 'playing';
      showScreen(null);
    } else if (G.state === 'playing' && !G.freeCursor) {
      openPause();
      saveWorld(true);
    }
  });

  canvas.addEventListener('click', () => { if (G.state === 'playing' && !document.pointerLockElement && !G.freeCursor) lock(); });

  document.addEventListener('keydown', (e) => {
    if (G.state === 'inventory') {
      if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); closeOverlay(); }
      else if (/^Digit[1-9]$/.test(e.code)) { G.sel = +e.code.slice(5) - 1; renderHotbar(); renderInventory(); }
      return;
    }
    if (G.state === 'collection') {
      if (e.code === 'KeyC' || e.code === 'Escape') { e.preventDefault(); closeOverlay(); }
      return;
    }
    if (G.state === 'collection-paused') {
      if (e.code === 'KeyC' || e.code === 'Escape') { e.preventDefault(); openPause(); }
      return;
    }
    if (G.state === 'map') {
      if (e.code === 'KeyM' || e.code === 'Escape') { e.preventDefault(); closeOverlay(); }
      else if (MapNav.key(e.code)) e.preventDefault();
      return;
    }
    if (G.state === 'backpack') {
      if (e.code === 'KeyB' || e.code === 'Escape') { e.preventDefault(); closeOverlay(); }
      else if (/^Digit[1-9]$/.test(e.code)) { G.sel = +e.code.slice(5) - 1; renderHotbar(); renderBackpack(); }
      return;
    }
    if (G.state === 'backpack-paused') {
      if (e.code === 'KeyB' || e.code === 'Escape') { e.preventDefault(); openPause(); }
      return;
    }
    if (G.state === 'joining') { if (e.code === 'Escape') Net.cancelJoin(); return; }
    if (G.state === 'friends-paused') {
      if (e.code === 'Escape') { e.preventDefault(); openPause(); }
      return;
    }
    if (G.state === 'quests' || G.state === 'quests-paused') {
      if (e.code === 'KeyJ' || e.code === 'Escape') {
        e.preventDefault();
        if (G.state === 'quests-paused') openPause(); else closeOverlay();
      }
      return;
    }
    if (G.state === 'taxi') {
      if (e.code === 'Escape' || e.code === 'KeyR') { e.preventDefault(); closeOverlay(); }
      return;
    }
    if (G.state === 'talk') {
      e.preventDefault();
      if (e.repeat) return;
      if (/^Digit[1-9]$/.test(e.code)) Talk.choose(+e.code.slice(5) - 1);
      else if (e.code === 'Escape' || e.code === 'KeyR') Talk.close();
      return;
    }
    if (G.state === 'snowman') {
      e.preventDefault();
      if (e.repeat) return;
      if (/^Digit[1-8]$/.test(e.code)) Adventure.pickSnow(+e.code.slice(5) - 1);
      else if (e.code === 'Enter' || e.code === 'Escape') Adventure.finishSnow();
      return;
    }
    if (G.state === 'cook') {
      e.preventDefault();
      if (e.repeat) return;
      if (/^Digit[1-9]$/.test(e.code)) Cook.toggle(+e.code.slice(5) - 1);
      else if (e.code === 'KeyA') Cook.all();
      else if (e.code === 'Enter' || e.code === 'KeyE') Cook.eat();
      else if (e.code === 'KeyP') Cook.pack();
      else if (e.code === 'Escape' || e.code === 'KeyR') Cook.close();
      return;
    }
    if (G.state === 'sleeping') { e.preventDefault(); return; }
    if (G.state === 'map-paused' && MapNav.key(e.code)) { e.preventDefault(); return; }
    if (G.state === 'map-paused') {
      if (e.code === 'KeyM' || e.code === 'Escape') { e.preventDefault(); openPause(); }
      return;
    }
    if (G.state !== 'playing') return;
    if (['Space', 'Tab', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') { openPause(); saveWorld(true); return; } // free-cursor mode (mouse look exits via the browser)
    if (e.code === 'Tab' && !e.repeat) { setFreeCursor(!G.freeCursor); return; }
    if (e.code === 'KeyH' && !e.repeat) toggleKeyHelp();
    if (e.code === 'KeyY' && !e.repeat) { Net.toggleQuick(); return; }
    if (Net.quickOpen && /^Digit[1-8]$/.test(e.code)) { Net.say(+e.code.slice(5) - 1); return; }
    G.keys[e.code] = true;
    if (/^Digit[1-9]$/.test(e.code)) selectSlot(+e.code.slice(5) - 1);
    else if (e.code === 'KeyE') openOverlay('inventory', '#inventory', renderInventory);
    else if (e.code === 'KeyC') openOverlay('collection', '#collection', renderCollection);
    else if (e.code === 'KeyB') openOverlay('backpack', '#backpack', renderBackpack);
    else if (e.code === 'KeyM') openOverlay('map', '#mapScreen', renderMap);
    else if (e.code === 'KeyJ') openOverlay('quests', '#quests', () => Quests.render());
    else if (e.code === 'KeyG' && !e.repeat) Tricks.start();
    else if (e.code === 'KeyN' && !e.repeat) Sound.toggleMute();
    else if (e.code === 'KeyV' && !e.repeat) setCamMode((G.camMode + 1) % 3);
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomStep(1);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomStep(-1);
    else if (e.code === 'KeyF' && !e.repeat) toggleFlying();
    else if (e.code === 'KeyR' && !e.repeat) {
      if (Adventure.use()) { /* started or stopped an activity */ }
      else if (G.nearNpc) Talk.open(G.nearNpc);
      else if (G.nearUse) useBlock(G.nearUse);
      else toast('Walk up close to someone (or a bed, stove, mail cart or New York taxi), then press R', 1800);
    }
    else if (e.code === 'KeyX' && !e.repeat) eatSnack();
    else if (e.code === 'KeyT' && !e.repeat) {
      const order = ['cycle', 'day', 'night'];
      setTimeMode(order[(order.indexOf(G.settings.timeMode || 'cycle') + 1) % 3]);
    }
    else if (e.code === 'Space' && !e.repeat) {
      if (Adventure.mode === 'fish') { Adventure.fishPress(); return; }
      // Double-tap Space to start or stop flying
      const now = performance.now();
      if (now - (G.lastSpace || 0) < 320) { toggleFlying(); G.lastSpace = 0; }
      else G.lastSpace = now;
    } else if (e.code === 'F3') {
      G.debug = !G.debug;
      $('#debug').classList.toggle('hidden', !G.debug);
    }
  });
  document.addEventListener('keyup', (e) => { G.keys[e.code] = false; });
  function toggleFlying() {
    if (Adventure.busy()) return; // no flying during an activity
    G.player.flying = !G.player.flying;
    G.player.vel.y = 0;
    toast(G.player.flying ? 'Flying on (double-tap Space to stop)' : 'Flying off', 1200);
  }
  window.addEventListener('blur', () => { G.keys = {}; G.mouse.left = G.mouse.right = G.rightDown = false; });

  document.addEventListener('mousedown', (e) => {
    if (G.state !== 'playing') return;
    const locked = document.pointerLockElement === canvas;
    if (!locked && (!G.freeCursor || e.target !== canvas)) return;
    if (e.button === 0) { G.mouse.left = true; G.actTimer.left = 0; G.clickFresh = 'left'; }
    else if (e.button === 2) {
      if (locked) { G.mouse.right = true; G.actTimer.right = 0; G.clickFresh = 'right'; }
      else { G.rightDown = true; G.rightMoved = 0; G.rightDrag = false; } // click = place/talk, drag = look
    } else if (e.button === 1) { e.preventDefault(); pickBlock(); }
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) G.mouse.left = false;
    else if (e.button === 2) {
      G.mouse.right = false;
      if (G.rightDown) {
        G.rightDown = false;
        if (!G.rightDrag && G.state === 'playing') G.pendingRight = true;
      }
    }
  });
  document.addEventListener('contextmenu', (e) => { if (G.state !== 'menu') e.preventDefault(); });
  document.addEventListener('mousemove', (e) => {
    G.mouseX = e.clientX; G.mouseY = e.clientY;
    if (G.state !== 'playing') return;
    if (document.pointerLockElement !== canvas) {
      if (!G.freeCursor || !G.rightDown) return;
      G.rightMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (G.rightMoved > 6) G.rightDrag = true;
      if (!G.rightDrag) return;
    }
    const k = 0.0022 * G.settings.sensitivity / (G.camMode === 0 ? G.zoom : 1); // steadier aim when zoomed in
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

// ---------- Portals ----------

// Find the empty area enclosed by a frame of `frame` blocks, in the plane through `start`.
function portalRegion(start, plane, frame) {
  const w = G.world;
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const seen = new Set([key(...start)]);
  const queue = [start], cells = [];
  while (queue.length) {
    const [x, y, z] = queue.pop();
    cells.push([x, y, z]);
    if (cells.length > 80) return null;
    const nbrs = plane === 'x'
      ? [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z]]
      : [[x, y, z + 1], [x, y, z - 1], [x, y + 1, z], [x, y - 1, z]];
    for (const n of nbrs) {
      const id = w.getBlock(n[0], n[1], n[2]);
      if (id === frame) continue;
      if (id !== 0) return null;
      const k = key(...n);
      if (!seen.has(k)) { seen.add(k); queue.push(n); }
    }
  }
  const ys = cells.map(c => c[1]), hs = cells.map(c => (plane === 'x' ? c[0] : c[2]));
  if (Math.max(...ys) - Math.min(...ys) < 2 || Math.max(...hs) - Math.min(...hs) < 1) return null;
  return cells;
}

function tryLightPortal(hit) {
  const frame = hit.id, realm = FRAME_REALM[frame];
  if (!realm) return null;
  const starts = [[hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz], [hit.x + 1, hit.y, hit.z], [hit.x - 1, hit.y, hit.z],
    [hit.x, hit.y + 1, hit.z], [hit.x, hit.y - 1, hit.z], [hit.x, hit.y, hit.z + 1], [hit.x, hit.y, hit.z - 1]];
  for (const plane of ['x', 'z']) for (const s of starts) {
    if (G.world.getBlock(s[0], s[1], s[2]) !== 0) continue;
    if (plane === 'x' && s[2] !== hit.z) continue;
    if (plane === 'z' && s[0] !== hit.x) continue;
    const cells = portalRegion(s, plane, frame);
    if (cells) {
      for (const [x, y, z] of cells) changeBlock(x, y, z, REALM_PORTAL[realm]);
      return realm;
    }
  }
  return null;
}

function useBell(hit) {
  const realm = hit ? tryLightPortal(hit) : null;
  if (realm) toast(`✨ *jingle jingle* — a portal to ${REALMS[realm].name} is open!`, 3000);
  else toast('*jingle jingle* 🔔  The Jingle Bell lights portals — it isn\'t a block.\nTo place blocks, pick one with keys 1–8, aim and right-click.', 4500);
}

// When a frame or portal block breaks, the whole portal collapses.
function collapsePortal(x, y, z) {
  const w = G.world, stack = [[x, y, z]], seen = new Set();
  let n = 0;
  while (stack.length && n < 400) {
    const [cx, cy, cz] = stack.pop();
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const px = cx + dx, py = cy + dy, pz = cz + dz, k = px + ',' + py + ',' + pz;
      if (seen.has(k)) continue;
      seen.add(k);
      if (PORTAL[w.getBlock(px, py, pz)]) { changeBlock(px, py, pz, 0); stack.push([px, py, pz]); n++; }
    }
  }
}

// ---------- Block interaction ----------

// Every block the player changes goes through here, so friends in the same world see it too
function changeBlock(x, y, z, id) {
  if (G.world.setBlock(x, y, z, id)) { Net.blockChanged(x, y, z, id); Hand.swing(); }
}

function breakBlock(hit) {
  if (!hit || !BLOCKS[hit.id].breakable) return;
  let fill = 0;
  if (!PORTAL[hit.id]) {
    for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      if (LIQUID[G.world.getBlock(hit.x + dx, hit.y + dy, hit.z + dz)]) { fill = B.water; break; }
    }
  }
  changeBlock(hit.x, hit.y, hit.z, fill);
  if (PORTAL[hit.id] || FRAME_REALM[hit.id]) collapsePortal(hit.x, hit.y, hit.z);
  addToBackpack(hit.id, 1);
  Quests.add('mined');
  Sound.play('break');
}

function placeBlock(hit) {
  // Right-clicking a taxi, bed, stove, mail cart or cubby uses it (hold Shift to build on it instead)
  if (hit && !(G.keys.ShiftLeft || G.keys.ShiftRight) && useBlock(hit)) { G.mouse.right = false; return; }
  const id = G.hotbar[G.sel];
  if (!id) return;
  if (BLOCKS[id].item) { useBell(hit); return; }
  if (!hit) return;
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  if (y < 0 || y >= WH) return;
  const cur = G.world.getBlock(x, y, z);
  if (cur !== 0 && !LIQUID[cur]) return;
  if (SOLID[id] && (G.player.intersectsBlock(x, y, z) || Net.playerAt(x, y, z))) return;
  if (G.settings.survival) {
    const have = G.backpack.get(id) || 0;
    if (have <= 0) { toast(`No ${BLOCKS[id].name} in your backpack — mine some first (or turn off Survival building in the backpack)`, 2500); return; }
    if (have === 1) G.backpack.delete(id); else G.backpack.set(id, have - 1);
  }
  changeBlock(x, y, z, id);
  Quests.add('placed');
  Sound.play('place');
  if (G.settings.survival) renderHotbar();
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
  const pe = p.eye();
  const { o: eye, d: dir, extra } = aimRay();
  let hit = raycast(G.world, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, REACH + extra);
  // Buddy can only reach blocks near him, even if the cursor points far away
  if (hit && Math.hypot(hit.x + 0.5 - pe.x, hit.y + 0.5 - pe.y, hit.z + 0.5 - pe.z) > REACH + 0.9) hit = null;
  G.target = hit;
  if (hit) {
    G.highlight.visible = true;
    G.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else G.highlight.visible = false;

  const hitDist = hit ? Math.hypot(hit.x + 0.5 - eye.x, hit.y + 0.5 - eye.y, hit.z + 0.5 - eye.z) : Infinity;
  const n = G.npcs.pick(eye, dir, REACH + 1 + extra);
  const onNpc = n && n.dist < hitDist;
  G.renderer.domElement.style.cursor = G.freeCursor ? (onNpc ? 'pointer' : 'default') : '';

  // A fresh click on a character talks to them instead of mining/placing
  if (G.clickFresh) {
    if (onNpc) { talk(n.npc); G.mouse.left = G.mouse.right = false; }
    G.clickFresh = null;
  }
  // Free cursor: a right click (not a drag) places a block or talks
  if (G.pendingRight) {
    G.pendingRight = false;
    if (onNpc) talk(n.npc); else placeBlock(hit);
  }

  // Hold the left button to mine: cracks spread until the block breaks
  const M = G.mine;
  if (G.mouse.left && hit) {
    const key = hit.x + ',' + hit.y + ',' + hit.z;
    if (M.key !== key) { M.key = key; M.t = 0; M.need = breakTime(hit.id); }
    if (M.need === Infinity) { if (!M.warned) { toast(`${BLOCKS[hit.id].name} can't be broken`, 1200); M.warned = true; } }
    else {
      M.t += dt;
      if (M.t >= M.need) { breakBlock(hit); M.key = null; M.t = 0; }
    }
  } else { M.key = null; M.t = 0; M.warned = false; }
  showMining(hit);

  // Holding right click keeps placing (mouse-look mode)
  if (G.mouse.right) {
    G.actTimer.right -= dt;
    if (G.actTimer.right <= 0) { G.actTimer.right = 0.25; placeBlock(hit); }
  }
}

// How long (seconds) each kind of block takes to mine.
const SOFT = ['oak_leaves', 'birch_leaves', 'spruce_leaves', 'festive_leaves', 'snow', 'xmas_lights', 'wreath', 'paper_snowflake',
  'sugar_snow', 'icing', 'marshmallow', 'lamp', 'street_lamp', 'star', 'glass', 'glass_red', 'glass_blue', 'glass_green', 'frosted_glass'];
const MEDIUM = ['grass', 'dirt', 'sand', 'gravel', 'clay', 'snowy_grass', 'packed_snow', 'hay_bale', 'cookie', 'cardboard', 'ice', 'blue_ice',
  'gumdrop_red', 'gumdrop_green', 'gumdrop_yellow', 'gumdrop_purple', 'gumdrop_orange', 'rink_ice', 'cactus', 'pumpkin', 'red_carpet', 'bed'];
const HARD = ['gold_block', 'iron_block', 'crystal_block', 'steel', 'obsidian'];
function breakTime(id) {
  const d = BLOCKS[id];
  if (!d.breakable) return Infinity;
  if (d.portal) return 0.2;
  if (d.key === 'obsidian') return 2.5;
  if (SOFT.includes(d.key)) return 0.25;
  if (MEDIUM.includes(d.key) || d.key.startsWith('wool')) return 0.5;
  if (HARD.includes(d.key)) return 1.6;
  if (/planks|log|bookshelf|workbench|gingerbread|chocolate|gift|conveyor|fireplace/.test(d.key)) return 0.75;
  return 1.0; // stone, bricks, candy cane, concrete, ores...
}

// Crack overlay on the block plus a progress ring by the cursor
function showMining(hit) {
  const M = G.mine, ring = $('#mineRing');
  const prog = (M.key && hit && M.need !== Infinity) ? Math.min(1, M.t / M.need) : 0;
  if (prog <= 0) { G.crack.visible = false; ring.style.display = 'none'; return; }
  const stage = Math.min(CRACK_STAGES - 1, Math.floor(prog * CRACK_STAGES));
  G.crack.material.map = G.crackTex[stage];
  G.crack.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  G.crack.visible = true;
  const locked = document.pointerLockElement === G.renderer.domElement;
  const x = (G.freeCursor && !locked) ? G.mouseX : window.innerWidth / 2;
  const y = (G.freeCursor && !locked) ? G.mouseY : window.innerHeight / 2;
  ring.style.display = 'block';
  ring.style.left = x + 'px'; ring.style.top = y + 'px';
  ring.style.background = `conic-gradient(#ffd75e ${Math.round(prog * 360)}deg, rgba(255,255,255,.25) 0deg)`;
}

const CRACK_STAGES = 6;
function makeCrackTextures() {
  const rng = mulberry32(777);
  const lines = [];
  for (let k = 0; k < 14; k++) {
    let x = 4 + rng() * 8, y = 4 + rng() * 8;
    const pts = [];
    for (let s = 0; s < 7; s++) { pts.push([Math.floor(x), Math.floor(y)]); x += (rng() - 0.5) * 4; y += (rng() - 0.5) * 4; }
    lines.push(pts);
  }
  const out = [];
  for (let st = 0; st < CRACK_STAGES; st++) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(20,14,10,0.85)';
    const n = Math.ceil((st + 1) / CRACK_STAGES * lines.length);
    for (let k = 0; k < n; k++) for (const [x, y] of lines[k].slice(0, 2 + st)) if (x >= 0 && x < 16 && y >= 0 && y < 16) g.fillRect(x, y, 1, 1);
    const t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    out.push(t);
  }
  return out;
}

// ---------- Backpack ----------

function addToBackpack(id, n = 1) {
  const d = BLOCKS[id];
  if (!d || !d.inInventory || d.liquid) return;
  G.backpack.set(id, (G.backpack.get(id) || 0) + n);
  const el = $('#pickup');
  el.textContent = `+${n} ${d.name}  🎒`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  if (G.settings.survival) renderHotbar();
}

function renderBackpack() {
  const grid = $('#bpGrid');
  grid.innerHTML = '';
  const entries = [[B.jingle_bell, 1], ...[...G.backpack].filter(([id, c]) => c > 0 && id !== B.jingle_bell)];
  const slots = Math.max(36, Math.ceil(entries.length / 9) * 9);
  for (let i = 0; i < slots; i++) {
    const b = document.createElement('button');
    b.className = 'slot';
    const e = entries[i];
    if (e) {
      const [id, count] = e;
      const img = document.createElement('img'); img.src = blockIcon(id); img.alt = BLOCKS[id].name;
      b.appendChild(img);
      if (!BLOCKS[id].item) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = count; b.appendChild(c); }
      b.title = `${BLOCKS[id].name}${BLOCKS[id].item ? '' : ' × ' + count}`;
      b.onmouseenter = () => { $('#bpName').textContent = b.title; };
      b.onclick = () => { G.hotbar[G.sel] = id; renderHotbar(); renderBackpack(); $('#bpName').textContent = `${BLOCKS[id].name} → hotbar slot ${G.sel + 1}`; };
    } else b.classList.add('empty');
    grid.appendChild(b);
  }
  const tr = $('#bpTreasures');
  tr.innerHTML = '';
  for (const rid of REALM_ORDER) for (const c of realmInstance(rid).collectibles) {
    if (!G.collected.has(c.id)) continue;
    const chip = document.createElement('div');
    chip.className = 'treasure'; chip.title = c.desc;
    chip.textContent = `${c.emoji} ${c.name}`;
    tr.appendChild(chip);
  }
  if (!tr.childElementCount) tr.innerHTML = '<span class="empty">No treasures yet — explore the realms to find them!</span>';
  const hb = $('#bpHotbar');
  hb.innerHTML = '';
  G.hotbar.forEach((id, i) => {
    const b = document.createElement('button');
    b.className = 'slot' + (i === G.sel ? ' sel' : '');
    const img = document.createElement('img'); img.src = blockIcon(id); img.alt = BLOCKS[id].name;
    b.appendChild(img);
    if (G.settings.survival && !BLOCKS[id].item) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = G.backpack.get(id) || 0; b.appendChild(c); }
    b.title = BLOCKS[id].name;
    b.onclick = () => { G.sel = i; renderHotbar(); renderBackpack(); };
    hb.appendChild(b);
  });
  $('#setSurvival').checked = !!G.settings.survival;
  renderLunchbox();
}

function checkPortals(dt) {
  const p = G.player, w = G.world;
  const fx = Math.floor(p.pos.x), fz = Math.floor(p.pos.z);
  let portal = 0;
  for (const dy of [0.2, 1.0, 1.6]) { const id = w.getBlock(fx, Math.floor(p.pos.y + dy), fz); if (PORTAL[id]) { portal = id; break; } }
  if (G.portalCool > 0) G.portalCool -= dt;
  // Doors into buildings (and back out): step into the doorway to go through
  const fy = Math.floor(p.pos.y + 0.2);
  for (const d of G.inst.doors || []) {
    if (fx === d.x && fz === d.z && fy >= d.y && fy <= d.y + 1 && G.portalCool <= 0) {
      toast(`🚪 Going into ${d.name}…`, 1500);
      travel(d.to, d.arrive);
      return;
    }
  }
  if (portal && G.portalCool <= 0) {
    G.portalT += dt;
    if (G.portalT >= 1.3) { G.portalT = 0; travel(BLOCKS[portal].portal); return; }
  } else G.portalT = Math.max(0, G.portalT - dt * 2);
  $('#portalfx').style.opacity = Math.min(1, G.portalT / 1.3).toFixed(2);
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
  Sound.update(dt);
  Net.frame(dt);
  if (w) {
    const realmSky = REALMS[G.realm].sky;
    if (G.state === 'loading') {
      w.update(p.pos.x, p.pos.z, 30);
      const prog = w.progress(p.pos.x, p.pos.z, 2);
      $('#loadbar').style.width = Math.round(prog * 100) + '%';
      if (prog >= 1) finishLoading();
    } else {
      if (G.state === 'playing' && w.isLoaded(p.pos.x, p.pos.z)) {
        const k = G.keys;
        // Roblox-style arrows: left/right turn the camera; Q/Z (or Page Up/Down) tilt it up/down
        if (k.ArrowLeft) p.yaw += 2.4 * dt;
        if (k.ArrowRight) p.yaw -= 2.4 * dt;
        if (k.PageUp || k.KeyQ) p.pitch = Math.min(Math.PI / 2 - 0.01, p.pitch + 1.6 * dt);
        if (k.PageDown || k.KeyZ) p.pitch = Math.max(-Math.PI / 2 + 0.01, p.pitch - 1.6 * dt);
        const wasFlying = p.flying;
        p.update(dt, {
          fwd: (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0),
          strafe: (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0),
          jump: !!k.Space,
          sneak: !!(k.ShiftLeft || k.ShiftRight),
          sprint: !!(k.ShiftLeft || k.ShiftRight),
        }, w);
        if (wasFlying && !p.flying) toast('Landed — flying off', 1000);
        Adventure.update(dt);
        Tricks.update(dt);
        interact(dt);
        updateEnergy(dt);
        Quests.update(dt);
        const got = G.props.update(dt, G.sky.daylight, p);
        if (got) {
          G.collected.add(got.id);
          Sound.play('treasure');
          const n = G.inst.collectibles.filter(c => G.collected.has(c.id)).length;
          toast(`${got.emoji}  Found: ${got.name}!  (${n}/${G.inst.collectibles.length} in ${REALMS[G.realm].name})\n${got.desc}`, 4500);
          saveWorld(true);
        }
        checkPortals(dt);
        updateWaypointHud();
      } else if (G.state !== 'playing') {
        G.crack.visible = false; $('#mineRing').style.display = 'none'; G.mine.key = null; G.mine.t = 0;
        G.props.update(0, G.sky.daylight, { pos: { x: 1e9, y: 1e9, z: 1e9 } });
      }
      if (G.state !== 'loading' && G.world) {
        G.npcs.update(dt, G.world, p);
        updateTalkPrompt();
        if (G.state === 'playing' || G.state === 'inventory' || G.state === 'collection' || G.state === 'talk' || G.state === 'cook') stepTime(dt);
        else if (currentTimeMode() !== 'cycle') stepTime(dt); // finish the fade behind the pause menu
        G.world.update(p.pos.x, p.pos.z, 7);
        if (G.state === 'playing' && now - G.lastSave > 60000) saveWorld(true);
      }
    }
    if (!G.world) { Hand.root.visible = false; G.renderer.render(G.scene, cam); return; }
    const W2 = G.world;

    const eye = p.eye();
    updateCamera(eye, dt);
    Hand.update(dt);

    G.sky.update(eye, G.time, dt, realmSky);
    const U = G.U;
    const day = G.sky.daylight;
    U.daylight.value = day;
    U.nightGlow.value = Adventure.night * 0.85;
    G.hemi.intensity = 0.3 + 0.55 * day;
    G.sun.intensity = 0.08 + 0.45 * day;
    const underwater = LIQUID[W2.getBlock(Math.floor(eye.x), Math.floor(eye.y), Math.floor(eye.z))];
    if (underwater) {
      U.fogColor.value.setRGB(0.06 * day + 0.02, 0.2 * day + 0.03, 0.45 * day + 0.06);
      U.fogNear.value = 1; U.fogFar.value = 22;
    } else {
      U.fogColor.value.copy(G.sky.skyColor);
      U.fogFar.value = W2.radius * CH - 4;
      U.fogNear.value = U.fogFar.value * 0.55;
    }
    G.scene.background.copy(U.fogColor.value);
    G.snow.update(dt, eye, W2, !!realmSky.snow && !underwater && G.state !== 'loading', day);
    $('#underwater').classList.toggle('on', !!underwater);
    $('#modeflag').textContent = p.flying ? 'Flying' : '';

    // Dialog box fades when you walk away
    if (G.dialogNpc) {
      G.dialogTimer -= dt;
      const d = Math.hypot(G.dialogNpc.pos.x - p.pos.x, G.dialogNpc.pos.z - p.pos.z);
      if (G.dialogTimer <= 0 || d > 8) hideDialog();
    }

    // Minimap (redrawn every few frames)
    G.mapFrame = (G.mapFrame || 0) + 1;
    if (G.state !== 'loading' && G.mapFrame % 3 === 0) {
      MapView.drawMini($('#minimapCanvas'), G.realm, G.inst, p);
      $('#minimapLabel').textContent = REALMS[G.realm].name;
    }

    G.waterT += dt;
    if (G.waterT > 0.15) { G.waterT = 0; animateAtlas(now / 1000); }

    if (G.nameTimer > 0) { G.nameTimer -= dt; if (G.nameTimer <= 0) $('#blockname').classList.remove('show'); }

    if (G.debug) {
      const t = G.target;
      $('#debug').textContent =
        `Elf Realms  ${G.fps} fps\n` +
        `Realm: ${REALMS[G.realm].name}\n` +
        `XYZ: ${p.pos.x.toFixed(2)} ${p.pos.y.toFixed(2)} ${p.pos.z.toFixed(2)}\n` +
        `Chunk: ${Math.floor(p.pos.x) >> 4}, ${Math.floor(p.pos.z) >> 4}   loaded: ${W2.chunks.size}\n` +
        `Time: ${timeString(G.time)}   Seed: ${G.meta.seed}\n` +
        `Looking at: ${t ? `${BLOCKS[t.id].name} (${t.x}, ${t.y}, ${t.z})` : '—'}`;
    }
  }
  G.renderer.render(G.scene, cam);
  Hand.render(); // your arm, drawn on top
}

window.addEventListener('load', () => {
  try {
    if (typeof THREE === 'undefined') throw new Error('Three.js failed to load (lib/three.min.js missing?)');
    init();
  } catch (e) {
    console.error(e);
    document.body.innerHTML = `<div style="color:#fff;font:16px sans-serif;padding:40px">Elf Realms could not start: ${String(e.message).replace(/</g, '&lt;')}<br>Your browser needs WebGL support.</div>`;
  }
});
