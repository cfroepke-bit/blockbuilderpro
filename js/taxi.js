'use strict';
// Taxis: get into any yellow cab and ride to a landmark, your map marker, or any spot you click on a map.
// Every outdoor realm has a taxi stand near its arrival point, so there's always a ride back.

const TAXI_PARTS = new Set([B.taxi_yellow, B.taxi_checker, B.tire, B.glass, B.headlight]);
const TAXI_LIMIT = 50000; // furthest you can ride from the middle of a realm
const TAXI_SEARCH = 24;   // how far from the chosen spot to look for a safe place to stand

// Is this block part of a cab? A cab has a checkered roof sign above glass above yellow,
// so plain taxi-yellow blocks and portal frames don't count, but a cab you build yourself does.
function isTaxi(hit) {
  if (!TAXI_PARTS.has(hit.id)) return false;
  const w = G.world;
  for (let y = hit.y; y <= hit.y + 2; y++) for (let z = hit.z - 2; z <= hit.z + 2; z++) for (let x = hit.x - 2; x <= hit.x + 2; x++)
    if (w.getBlock(x, y, z) === B.taxi_checker && w.getBlock(x, y - 1, z) === B.glass && w.getBlock(x, y - 2, z) === B.taxi_yellow) return true;
  return false;
}

// Add a parked cab near where you arrive in each outdoor realm
function addTaxiStand(id, inst) {
  const a = inst.arrival, ax = Math.floor(a.x), az = Math.floor(a.z);
  const stands = {
    northpole: [6, 41, 17, 'x'],
    journey: [10, 71, 6, 'x'],
    newyork: [-34, NY_G + 1, -64, 'z'],
    overworld: [ax + 3, a.y, az - 3, 'z'],
  };
  const s = stands[id];
  if (!s) return;
  Build.cab(inst.gen.bp, s[0], s[1], s[2], s[3], 1);
  inst.landmarks.push({ name: 'Taxi Stand', icon: '🚕', x: s[0] + (s[3] === 'x' ? 2 : 0), z: s[2] + (s[3] === 'z' ? 2 : 0) });
}

// The height where you'd expect to stand at a spot, or null to use the highest ground there
function taxiGroundY(realm, inst, x, z) {
  if (realm === 'newyork') return NY_G + 1;
  if (realm === 'northpole') return inst.gen.heightAt(x, z) + 1;
  if (realm === 'journey') {
    if (x >= 300 && x <= 405 && Math.abs(z) <= 6) return 43; // inside the tunnel, not on its roof
    return Math.max(inst.gen.heightAt(x, z), J_WATER) + 1;
  }
  return null;
}

function canStand(w, x, y, z) {
  const open = id => !SOLID[id] && !LIQUID[id] && !PORTAL[id];
  return y > 0 && y + 1 < WH && !!SOLID[w.getBlock(x, y - 1, z)] && open(w.getBlock(x, y, z)) && open(w.getBlock(x, y + 1, z));
}

// Not right beside a portal or in a doorway (you'd be whisked away), and with room to walk around
function goodLanding(w, doors, x, y, z) {
  for (let dy = 0; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++)
    if (PORTAL[w.getBlock(x + dx, y + dy, z + dz)]) return false;
  if (doors.some(d => Math.abs(d.x - x) <= 1 && Math.abs(d.z - z) <= 1 && Math.abs(d.y - y) <= 2)) return false;
  const seen = new Set([x + ',' + z]), queue = [[x, y, z]];
  while (queue.length && seen.size < 25) {
    const [cx, cy, cz] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (cx + dx) + ',' + (cz + dz);
      if (seen.has(k)) continue;
      const ny = [cy, cy + 1, cy - 1].find(v => canStand(w, cx + dx, v, cz + dz));
      if (ny !== undefined) { seen.add(k); queue.push([cx + dx, ny, cz + dz]); }
    }
  }
  return seen.size >= 25;
}

// The best safe place to stand near (x, z) once that area has loaded, or null
function findLanding(realm, inst, x, z) {
  const w = G.world, spots = [];
  const base = taxiGroundY(realm, inst, x, z);
  for (let dz = -TAXI_SEARCH; dz <= TAXI_SEARCH; dz++) for (let dx = -TAXI_SEARCH; dx <= TAXI_SEARCH; dx++) {
    const d = Math.hypot(dx, dz);
    if (d > TAXI_SEARCH) continue;
    const px = x + dx, pz = z + dz;
    let lo, hi;
    if (base === null) {
      let top = WH - 2;
      while (top > 0 && !w.getBlock(px, top, pz)) top--;
      lo = top; hi = top + 1; // top + 1 is on the ground; top is inside something thin like lights
    } else { lo = base - 6; hi = base + 8; }
    for (let y = lo; y <= hi; y++) {
      if (!canStand(w, px, y, pz)) continue;
      const leafy = /leaves/.test(BLOCKS[w.getBlock(px, y - 1, pz)].key) ? 30 : 0;
      spots.push({ x: px, y, z: pz, cost: d + (base === null ? 0 : Math.abs(y - base) * 3) + leafy });
    }
  }
  spots.sort((a, b) => a.cost - b.cost);
  return spots.find(s => goodLanding(w, inst.doors || [], s.x, s.y, s.z)) || null;
}

const Taxi = {
  realm: null, view: null, pick: null, drag: null,

  open() {
    if (G.state !== 'playing') return;
    this.pick = null;
    openOverlay('taxi', '#taxi', () => this.showRealm(G.realm));
  },

  showRealm(id) {
    this.realm = id;
    this.view = null;
    this.pick = null;
    const inst = realmInstance(id), interior = !!REALMS[id].interior;
    const tabs = $('#taxiRealms');
    tabs.innerHTML = '';
    for (const r of REALM_ORDER) {
      const b = document.createElement('button');
      b.textContent = REALMS[r].name;
      if (r === id) b.className = 'primary';
      b.onclick = () => this.showRealm(r);
      tabs.appendChild(b);
    }
    const list = $('#taxiList');
    list.innerHTML = '';
    const add = (label, dest) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => this.ride(dest);
      list.appendChild(b);
    };
    const wp = G.waypoint;
    if (wp && wp.realm === id && !interior) add('📍 My map marker', { realm: id, x: wp.x, z: wp.z, name: 'your map marker' });
    if (interior) add(`🚪 ${REALMS[id].name}`, { realm: id, name: REALMS[id].name });
    else {
      add(`🏁 ${REALMS[id].name} (starting point)`, { realm: id, name: REALMS[id].name });
      for (const lm of inst.landmarks || []) add(`${lm.icon} ${lm.name}`, { realm: id, x: lm.x, z: lm.z, name: lm.name });
    }
    $('#taxiMapBox').classList.toggle('hidden', interior);
    if (!interior) this.draw();
    this.updateButton();
  },

  draw() {
    const here = this.realm === G.realm ? G.player : null;
    this.view = MapView.drawFull($('#taxiMap'), this.realm, realmInstance(this.realm), here, this.view, this.pick);
  },

  updateButton() {
    const b = $('#taxiGo');
    b.disabled = !this.pick;
    b.textContent = this.pick ? `🚕 Ride to the 📍 (${this.pick.x}, ${this.pick.z})` : 'Click the map to pick a spot';
  },

  ride(dest) {
    if (G.state !== 'taxi') return;
    const clamp = v => Math.max(-TAXI_LIMIT, Math.min(TAXI_LIMIT, Math.round(v)));
    const inst = realmInstance(dest.realm);
    G.keys = {};
    if (dest.x === undefined) travel(dest.realm);
    else {
      const x = clamp(dest.x), z = clamp(dest.z);
      const y = taxiGroundY(dest.realm, inst, x, z);
      travel(dest.realm, { x: x + 0.5, y: y === null ? 80 : y, z: z + 0.5, yaw: G.player.yaw });
      G.taxiSpot = { x, z, name: dest.name };
    }
    $('#loadTitle').textContent = `🚕 Riding to ${dest.name}…`;
    Sound.play('taxi');
    // With mouse look on, capture the pointer during this click so play continues on arrival
    if (!G.freeCursor) lock();
  },

  // Once the destination has loaded, put the player somewhere safe.
  // Returns false if there's nowhere to stand, after heading for the realm's starting point instead.
  land() {
    const s = G.taxiSpot;
    G.taxiSpot = null;
    const spot = findLanding(G.realm, G.inst, s.x, s.z);
    if (!spot) {
      enterRealm(G.realm, null);
      toast(`🚕 There's nowhere safe to stop there, so you're going to the start of ${REALMS[G.realm].name}`, 4500);
      return false;
    }
    G.player.pos.set(spot.x + 0.5, spot.y, spot.z + 0.5);
    G.player.vel.set(0, 0, 0);
    toast(`🚕 You've arrived at ${s.name}!`, 2500);
    return true;
  },

  zoom(f) {
    if (!this.view) return;
    this.view.s = Math.max(0.15, Math.min(12, this.view.s * f));
    this.draw();
  },

  bind() {
    const cv = $('#taxiMap');
    const scale = () => cv.width / cv.getBoundingClientRect().width;
    cv.addEventListener('mousedown', e => { if (e.button === 0) { e.preventDefault(); this.drag = { x: e.clientX, y: e.clientY, moved: 0 }; } });
    window.addEventListener('mousemove', e => {
      if (!this.drag || !this.view) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.x = e.clientX; this.drag.y = e.clientY;
      if (this.drag.moved < 5) return;
      this.view.cx -= dx * scale() / this.view.s;
      this.view.cz -= dy * scale() / this.view.s;
      this.draw();
    });
    window.addEventListener('mouseup', e => {
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved >= 5 || !this.view || G.state !== 'taxi') return; // that was a drag, not a click
      const r = cv.getBoundingClientRect(), k = scale(), v = this.view;
      const at = (c, size, mid) => Math.round(mid + (c * k - size / 2) / v.s);
      const lim = n => Math.max(-TAXI_LIMIT, Math.min(TAXI_LIMIT, n));
      this.pick = { x: lim(at(e.clientX - r.left, cv.width, v.cx)), z: lim(at(e.clientY - r.top, cv.height, v.cz)) };
      this.draw();
      this.updateButton();
    });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
    $('#taxiZoomIn').onclick = () => this.zoom(1.3);
    $('#taxiZoomOut').onclick = () => this.zoom(1 / 1.3);
    $('#taxiGo').onclick = () => { if (this.pick) this.ride({ realm: this.realm, x: this.pick.x, z: this.pick.z, name: 'the spot you picked' }); };
    $('#taxiClose').onclick = () => closeOverlay();
  },
};
