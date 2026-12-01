'use strict';
// North Pole activities: the reindeer ring race, building a snowman, and ice fishing.
// These add to Adventure (adventure.js), so they share its gold rings, coins and clean-up.

const NP_Y = 41; // standing height around the village

// ---------- Settings ----------

const RACE_START = { x: -44.5, z: -20.5 };
const RACE_TIME = 150;
const RING_R = 4;
// A loop around the village, above the trees and rooftops: [x, y, z]
const RACE_RINGS = [[-44, 50, 2], [-44, 58, 30], [-25, 64, 58], [5, 68, 78], [42, 64, 78], [74, 58, 56], [92, 56, 20],
  [90, 62, -20], [75, 70, -62], [40, 76, -92], [0, 80, -96], [-42, 72, -88], [-78, 67, -66], [-60, 54, -26]];

const SNOW_FIELD = { x: -75.5, z: 26.5 };
const SNOW_ROLL = 12;  // how far from the middle you can roll a snowball
const SNOW_SLOTS = 6;  // finished snowmen kept around the field
const SNOW_PARTS = [{ name: 'bottom', r: 1.0 }, { name: 'middle', r: 0.75 }, { name: 'head', r: 0.5 }];
const SNOW_HATS = [
  { id: 'none', name: 'No hat', price: 0 }, { id: 'beanie', name: 'Beanie', price: 0 },
  { id: 'tophat', name: 'Top hat', price: 5 }, { id: 'crown', name: 'Gold crown', price: 12 },
];
const SNOW_SCARVES = [
  { id: 'none', name: 'No scarf', price: 0 }, { id: 'blue', name: 'Blue scarf', price: 0, colors: [0x2f6fd6] },
  { id: 'striped', name: 'Striped scarf', price: 5, colors: [0xd2283c, 0xffffff] },
  { id: 'rainbow', name: 'Rainbow scarf', price: 10, colors: [0xe5484d, 0xf2a03d, 0xf4d941, 0x46b16a, 0x3f8ee0, 0x8d5cd6] },
];

const FISH_SPOT = { x: 40.5, z: 65.6 };
const FISH_HOLE = { x: 40.5, z: 63.6 };
// hits = how many times you have to stop the marker in the green; weight = how common it is
const FISH = [
  { id: 'trout', emoji: '🐟', name: 'Tinsel Trout', coins: 1, hits: 1, weight: 10 },
  { id: 'guppy', emoji: '🐠', name: 'Grumpy Guppy', coins: 1, hits: 1, weight: 10 },
  { id: 'sock', emoji: '🧦', name: 'Soggy Sock', coins: 1, hits: 1, weight: 5 },
  { id: 'shrimp', emoji: '🦐', name: 'Shivering Shrimp', coins: 2, hits: 2, weight: 7 },
  { id: 'puffer', emoji: '🐡', name: 'Snowball Puffer', coins: 2, hits: 2, weight: 6 },
  { id: 'squid', emoji: '🦑', name: 'Mitten Squid', coins: 4, hits: 3, weight: 3 },
  { id: 'moonfish', emoji: '🌙', name: 'Moonfish', coins: 4, hits: 2, weight: 8, night: true },
  { id: 'eel', emoji: '✨', name: 'Aurora Eel', coins: 6, hits: 3, weight: 5, night: true },
];
const FISH_MISSES = 2; // the fish gets away on the second miss

// ---------- Models ----------

function snowBall(r) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), npcMat(0xf4f8ff));
}

// An original snowman, facing +z, with a chosen hat and scarf
function buildSnowman(hat, scarf) {
  const g = new THREE.Group(), coal = npcMat(0x1d1f24), wood = npcMat(0x6b4426);
  const ball = (r, y) => { const b = snowBall(r); b.position.y = y; g.add(b); };
  ball(1.0, 0.92); ball(0.75, 2.3); ball(0.5, 3.25);
  for (const s of [-1, 1]) {
    npcBox(0.1, 0.1, 0.06, coal, s * 0.17, 3.4, 0.46, g);
    const arm = npcBox(1.1, 0.09, 0.09, wood, s * 1.15, 2.55, 0, g);
    arm.rotation.z = s * 0.45;
  }
  npcBox(0.12, 0.12, 0.5, npcMat(0xf08a2c), 0, 3.25, 0.68, g);
  for (let i = -2; i <= 2; i++) npcBox(0.07, 0.07, 0.06, coal, i * 0.1, 3.02 + Math.abs(i) * 0.03, 0.46, g);
  for (const y of [2.1, 2.45]) npcBox(0.12, 0.12, 0.08, coal, 0, y, 0.74, g);

  if (hat === 'beanie') {
    npcBox(0.86, 0.2, 0.86, npcMat(0xffffff), 0, 3.62, 0, g);
    npcBox(0.74, 0.3, 0.74, npcMat(0x7a4fd0), 0, 3.85, 0, g);
    npcBox(0.24, 0.24, 0.24, npcMat(0xffffff), 0, 4.1, 0, g);
  } else if (hat === 'tophat') {
    npcBox(1.15, 0.1, 1.15, coal, 0, 3.62, 0, g);
    npcBox(0.72, 0.75, 0.72, coal, 0, 4.0, 0, g);
    npcBox(0.75, 0.15, 0.75, npcMat(0x2e9c6a), 0, 3.76, 0, g);
  } else if (hat === 'crown') {
    const gold = npcMat(0xf4c430);
    npcBox(0.85, 0.22, 0.85, gold, 0, 3.68, 0, g);
    for (const x of [-0.34, 0, 0.34]) for (const z of [-0.34, 0.34]) npcBox(0.14, 0.3, 0.14, gold, x, 3.92, z, g);
    npcBox(0.14, 0.14, 0.06, npcMat(0xe5484d), 0, 3.68, 0.44, g);
  }

  const sc = SNOW_SCARVES.find(s => s.id === scarf);
  if (sc && sc.colors) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const b = npcBox(0.32, 0.2, 0.16, npcMat(sc.colors[i % sc.colors.length]), Math.sin(a) * 0.52, 2.86, Math.cos(a) * 0.52, g);
      b.rotation.y = a;
    }
    for (let i = 0; i < 6; i++) npcBox(0.24, 0.14, 0.08, npcMat(sc.colors[i % sc.colors.length]), 0.3, 2.76 - i * 0.13, 0.74, g);
  }
  return g;
}

// ---------- Activities ----------

Object.assign(Adventure, {
  snowmen: [],       // meshes of the finished snowmen
  decorating: null,  // { hat, scarf, mesh } while choosing a hat and scarf

  enterNorthPole() {
    const s = () => Quests.stats;
    this.addStation(RACE_START.x, NP_Y, RACE_START.z, '🦌', () => `start the reindeer race${s().raceBest ? ` (best: ${s().raceBest.toFixed(1)}s)` : ''}`, () => this.startRace());
    this.addStation(SNOW_FIELD.x, NP_Y, SNOW_FIELD.z, '⛄', () => 'build a snowman', () => this.startSnow());
    this.addStation(FISH_SPOT.x, NP_Y, FISH_SPOT.z, '🎣', () => `go ice fishing (${s().fishKinds.length} of ${FISH.length} kinds found)`, () => this.startFish());
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 20), new THREE.MeshBasicMaterial({ color: 0x12395c }));
    hole.position.set(FISH_HOLE.x, NP_Y + 0.03, FISH_HOLE.z);
    this.group.add(hole);
    this.showSnowmen();
  },

  // ---------- Reindeer race ----------

  startRace() {
    const p = G.player;
    p.pos.set(RACE_START.x, NP_Y, RACE_START.z);
    p.vel.set(0, 0, 0);
    p.yaw = Math.PI; p.pitch = -0.1;
    this.begin('race', { wait: 3, clock: 0, boost: 0, next: 0, rings: [] });
    const run = this.run;
    run.deer = this.addRunObject(buildNPCModel({ kind: 'reindeer' }).root, p.pos.x, p.pos.y, p.pos.z);
    RACE_RINGS.forEach(([x, y, z], i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.3, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3fb8e8, transparent: true, opacity: 0.5 }));
      this.addRunObject(ring, x, y, z);
      // Turn each ring to face the way you fly through it
      const a = i ? RACE_RINGS[i - 1] : [RACE_START.x, NP_Y, RACE_START.z], b = RACE_RINGS[i + 1] || [x, y, z];
      ring.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      run.rings.push(ring);
    });
    this.lightRing();
    p.drive = (v, d, input) => {
      const go = run.wait <= 0;
      if (go) p.yaw -= input.strafe * 1.9 * d;
      const speed = !go ? 0 : run.boost > 0 ? 20 : input.fwd < 0 ? 8 : 15;
      const k = Math.min(1, 4 * d);
      v.x += (-Math.sin(p.yaw) * speed - v.x) * k;
      v.z += (-Math.cos(p.yaw) * speed - v.z) * k;
      let up = go ? ((input.jump ? 1 : 0) - (input.sneak ? 1 : 0)) * 9 : 0;
      if (p.pos.y > WH - 12) up = Math.min(up, 0);
      v.y += (up - v.y) * Math.min(1, 6 * d);
      return 'air';
    };
  },

  // Only the next ring is gold
  lightRing() {
    const run = this.run;
    run.rings.forEach((r, i) => {
      r.visible = i >= run.next;
      r.material.color.setHex(i === run.next ? 0xffd75e : 0x3fb8e8);
      r.material.opacity = i === run.next ? 1 : 0.4;
    });
  },

  updateRace(dt) {
    const p = G.player, run = this.run;
    run.deer.position.copy(p.pos);
    run.deer.rotation.y = p.yaw + Math.PI;
    run.deer.rotation.x = -Math.max(-0.4, Math.min(0.4, p.vel.y * 0.04)); // nose up when climbing
    if (run.wait > 0) {
      run.wait -= dt;
      this.hud(`🦌 ${Math.max(1, Math.ceil(run.wait))}…  A / D turn · Space up · Shift down · S slows · R stops`);
      return;
    }
    run.clock += dt;
    run.boost = Math.max(0, run.boost - dt);
    if (run.clock > RACE_TIME) { this.stop("🦌 Time's up! Press R at the gold ring to try again."); return; }
    const [x, y, z] = RACE_RINGS[run.next];
    const dx = x - p.pos.x, dy = y - (p.pos.y + 1), dz = z - p.pos.z, d = Math.hypot(dx, dy, dz);
    if (d < RING_R) {
      run.next++;
      run.boost = 1.2;
      Sound.play('coin');
      if (run.next < RACE_RINGS.length) { this.lightRing(); return; }
      this.finishRace();
      return;
    }
    // Which way to steer: positive means the ring is to the left
    let turn = Math.atan2(-dx, -dz) - p.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const side = Math.abs(turn) > 2.4 ? '↩ behind you' : turn > 0.2 ? '← left' : turn < -0.2 ? '→ right' : '↑ ahead';
    const height = dy > 2.5 ? ' · fly up' : dy < -2.5 ? ' · fly down' : '';
    this.hud(`🦌 Ring ${run.next + 1} of ${RACE_RINGS.length} · ${run.clock.toFixed(1)}s · ${side}${height} · ${Math.round(d)} blocks`);
  },

  finishRace() {
    const s = Quests.stats, time = Math.round(this.run.clock * 10) / 10, best = !s.raceBest || time < s.raceBest, pay = best ? 10 : 6;
    s.raceRuns++;
    if (best) s.raceBest = time;
    this.earn(pay);
    this.stop(`🏁 You flew through every ring in ${time.toFixed(1)}s!${best ? ' A new best time!' : ` Your best is ${s.raceBest.toFixed(1)}s.`}\nYou won 🪙 ${pay} coins.`);
    Sound.play('quest');
    saveWorld(true);
  },

  // However a race ends, you land back where it started
  endRace() {
    const p = G.player;
    p.pos.set(RACE_START.x, NP_Y, RACE_START.z);
    p.vel.set(0, 0, 0);
  },

  // ---------- Build a snowman ----------

  startSnow() {
    this.begin('snow', { part: 0, ball: null });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.1, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffd75e }));
    ring.rotation.x = Math.PI / 2;
    this.addRunObject(ring, SNOW_FIELD.x, NP_Y + 0.1, SNOW_FIELD.z);
    this.newBall();
    toast('⛄ Walk into the snowball to roll it. It grows as it rolls! Then push it into the gold circle.', 4500);
  },

  newBall() {
    const p = G.player.pos;
    let x = 0, z = 0;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      x = SNOW_FIELD.x + Math.cos(a) * 6; z = SNOW_FIELD.z + Math.sin(a) * 6;
      if (Math.hypot(x - p.x, z - p.z) > 2.5 && !this.snowBlocked(x, z)) break;
    }
    const r = 0.3, mesh = this.addRunObject(snowBall(1), x, NP_Y + r, z);
    mesh.scale.setScalar(r);
    this.run.ball = { x, z, r, mesh };
  },

  snowBlocked(x, z) { return !!SOLID[G.world.getBlock(Math.floor(x), NP_Y, Math.floor(z))]; },

  updateSnow() {
    const run = this.run, p = G.player.pos, b = run.ball, part = SNOW_PARTS[run.part];
    if (Math.hypot(p.x - SNOW_FIELD.x, p.z - SNOW_FIELD.z) > 30) { this.stop('⛄ You left the snowman field. Press R at the gold ring to start again.'); return; }
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), reach = b.r + 0.5;
    if (d < reach && Math.abs(p.y - NP_Y) < 1.5) {
      const ux = d > 0.01 ? dx / d : -Math.sin(G.player.yaw), uz = d > 0.01 ? dz / d : -Math.cos(G.player.yaw);
      let nx = p.x + ux * reach, nz = p.z + uz * reach;
      const out = Math.hypot(nx - SNOW_FIELD.x, nz - SNOW_FIELD.z);
      if (out > SNOW_ROLL) { // stay inside the field
        nx = SNOW_FIELD.x + (nx - SNOW_FIELD.x) * SNOW_ROLL / out;
        nz = SNOW_FIELD.z + (nz - SNOW_FIELD.z) * SNOW_ROLL / out;
      }
      if (!this.snowBlocked(nx, nz)) {
        const mx = nx - b.x, mz = nz - b.z;
        b.x = nx; b.z = nz;
        b.r = Math.min(part.r, b.r + Math.min(0.5, Math.hypot(mx, mz)) * 0.035);
        b.mesh.rotation.x += mz / b.r;
        b.mesh.rotation.z -= mx / b.r;
      }
    }
    b.mesh.scale.setScalar(b.r);
    b.mesh.position.set(b.x, NP_Y + b.r * 0.92, b.z);

    const label = `⛄ ${part.name[0].toUpperCase()}${part.name.slice(1)} (${run.part + 1} of 3)`;
    const gx = SNOW_FIELD.x - b.x, gz = SNOW_FIELD.z - b.z, left = Math.hypot(gx, gz);
    if (b.r < part.r) {
      const where = d > 4 ? ` · the snowball is ${Math.round(d)} blocks ${compassDir(dx, dz)}` : '';
      this.hud(`${label}: ${Math.floor((b.r - 0.3) / (part.r - 0.3) * 100)}% big enough · keep rolling!${where}`);
      return;
    }
    this.hud(`${label}: big enough! Push it into the gold circle, ${Math.round(left)} blocks ${compassDir(gx, gz)}`);
    if (left > 1.5) return;
    b.mesh.position.set(SNOW_FIELD.x, NP_Y + [0.92, 2.3, 3.25][run.part], SNOW_FIELD.z);
    Sound.play('place');
    run.part++;
    if (run.part < SNOW_PARTS.length) { this.newBall(); return; }
    this.stop(null);
    this.openSnowBox();
  },

  openSnowBox() {
    const p = G.player;
    p.pos.set(SNOW_FIELD.x, NP_Y, SNOW_FIELD.z + 6);
    p.vel.set(0, 0, 0);
    p.yaw = 0; p.pitch = 0.1;
    for (const s of this.stations) s.ring.visible = s.sp.visible = false; // out of the way of the snowman
    G.state = 'snowman';
    G.keys = {};
    G.mouse.left = G.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.decorating = { hat: 'none', scarf: 'none', mesh: null };
    this.drawDecorating();
    this.renderSnowBox('Your snowman needs some style!');
    $('#snowBox').classList.add('show');
    Sound.play('quest');
  },

  drawDecorating() {
    const d = this.decorating;
    this.remove(d.mesh);
    d.mesh = buildSnowman(d.hat, d.scarf);
    d.mesh.position.set(SNOW_FIELD.x, NP_Y, SNOW_FIELD.z);
    this.group.add(d.mesh);
  },

  snowChoices() {
    return [...SNOW_HATS.map(item => ({ kind: 'hat', item })), ...SNOW_SCARVES.map(item => ({ kind: 'scarf', item }))];
  },

  snowOwned(kind, item) { return !item.price || Quests.stats.owned.includes(`${kind}:${item.id}`); },

  // Wear a hat or scarf, buying it first if needed. Once bought, it's yours for every snowman.
  pickSnow(i) {
    const c = this.snowChoices()[i], d = this.decorating;
    if (!c || !d) return;
    const s = Quests.stats, { kind, item } = c;
    let msg = `${item.name}. Looking good!`;
    if (!this.snowOwned(kind, item)) {
      if (s.coins < item.price) {
        this.renderSnowBox(`The ${item.name.toLowerCase()} costs 🪙 ${item.price}, and you have ${s.coins}. Earn more from challenges and fishing!`);
        return;
      }
      s.coins -= item.price;
      s.owned.push(`${kind}:${item.id}`);
      Quests.renderHud();
      Sound.play('coin');
      saveWorld(true);
      msg = `You bought the ${item.name.toLowerCase()}! You can use it on every snowman.`;
    }
    d[kind] = item.id;
    this.drawDecorating();
    this.renderSnowBox(msg);
  },

  renderSnowBox(msg) {
    const d = this.decorating;
    $('#snowMsg').textContent = msg;
    $('#snowCoins').textContent = `🪙 ${Quests.stats.coins}`;
    for (const kind of ['hat', 'scarf']) $(`#snow_${kind}`).innerHTML = '';
    this.snowChoices().forEach(({ kind, item }, i) => {
      const b = document.createElement('button');
      if (d[kind] === item.id) b.className = 'on';
      b.textContent = `${i + 1}  ${item.name}${this.snowOwned(kind, item) ? '' : ` (buy: 🪙 ${item.price})`}`;
      b.onclick = () => { b.blur(); this.pickSnow(i); };
      $(`#snow_${kind}`).appendChild(b);
    });
  },

  finishSnow() {
    const d = this.decorating;
    if (!d) return;
    const s = Quests.stats, slot = s.snowmenBuilt % SNOW_SLOTS, look = `${d.hat}|${d.scarf}`;
    // Once the field is full, the newest snowman takes the oldest one's place
    if (slot < s.snowmen.length) s.snowmen[slot] = look; else s.snowmen.push(look);
    s.snowmenBuilt++;
    this.closeSnowBox();
    this.showSnowmen();
    this.earn(3);
    G.state = 'playing';
    if (!G.freeCursor) lock(() => openPause());
    toast('⛄ Your snowman is finished! It now stands at the edge of the field.\nYou won 🪙 3 coins.', 3500);
    saveWorld(true);
  },

  closeSnowBox() {
    if (this.decorating) this.remove(this.decorating.mesh);
    this.decorating = null;
    $('#snowBox').classList.remove('show');
    for (const s of this.stations) s.ring.visible = s.sp.visible = true;
  },

  showSnowmen() {
    for (const m of this.snowmen) this.remove(m);
    this.snowmen = Quests.stats.snowmen.slice(0, SNOW_SLOTS).map((look, i) => {
      const [hat, scarf] = look.split('|');
      const a = (i + 0.5) / SNOW_SLOTS * Math.PI * 2, m = buildSnowman(hat, scarf);
      m.position.set(SNOW_FIELD.x + Math.sin(a) * 14.5, NP_Y, SNOW_FIELD.z + Math.cos(a) * 14.5);
      m.rotation.y = a + Math.PI; // face the middle
      this.group.add(m);
      return m;
    });
  },

  // ---------- Ice fishing ----------

  startFish() {
    const p = G.player;
    p.pos.set(FISH_SPOT.x, NP_Y, FISH_SPOT.z);
    p.vel.set(0, 0, 0);
    p.yaw = 0; p.pitch = -0.5;
    this.begin('fish', { phase: '', left: 0, caught: 0, earned: 0, pos: 0, zone: 0, fish: null });
    this.run.bobber = this.addRunObject(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), npcMat(0xe5484d)), FISH_HOLE.x, NP_Y + 0.15, FISH_HOLE.z);
    p.drive = v => { v.x = 0; v.z = 0; return 'still'; }; // no sliding or jumping
    $('#fishBox').classList.add('show');
    this.castLine('Line in! Wait for a bite…');
  },

  castLine(msg) {
    const run = this.run;
    run.phase = 'wait';
    run.left = 1.5 + Math.random() * 2.5;
    $('#fishMsg').textContent = msg;
    $('#fishBar').classList.add('off');
  },

  pickFish() {
    const pool = FISH.filter(f => !f.night || G.sky.daylight < 0.5);
    let n = Math.random() * pool.reduce((sum, f) => sum + f.weight, 0);
    return pool.find(f => (n -= f.weight) < 0) || pool[0];
  },

  moveZone() { this.run.zone = 0.05 + Math.random() * (0.9 - this.run.width); },

  // Space, or a click on the fishing box
  fishPress() {
    const run = this.run;
    if (this.mode !== 'fish' || G.state !== 'playing') return;
    if (run.phase === 'wait') this.castLine('Too soon! Wait for the bobber to dip…');
    else if (run.phase === 'bite') {
      run.phase = 'reel';
      run.left = 10;
      run.fish = this.pickFish();
      run.hits = 0; run.misses = 0; run.pos = 0; run.dir = 1;
      run.width = 0.36 - run.fish.hits * 0.04;
      run.speed = 0.55 + run.fish.hits * 0.12;
      this.moveZone();
      $('#fishBar').classList.remove('off');
      Sound.play('boost');
      this.reelText('Something is on the line!');
    } else if (run.phase === 'reel') {
      if (run.pos >= run.zone && run.pos <= run.zone + run.width) {
        run.hits++;
        Sound.play('coin');
        if (run.hits >= run.fish.hits) { this.landFish(); return; }
        this.moveZone();
        this.reelText('Nice!');
      } else {
        run.misses++;
        Sound.play('wobble');
        if (run.misses >= FISH_MISSES) { this.fishResult('It got away! Casting again…'); return; }
        this.reelText('Missed! One more miss and it gets away.');
      }
    }
  },

  reelText(start) {
    const run = this.run;
    $('#fishMsg').textContent = `${start} Press Space in the green (${run.hits} of ${run.fish.hits})`;
  },

  landFish() {
    const run = this.run, f = run.fish, isNew = !Quests.stats.fishKinds.includes(f.id);
    Quests.addUnique('fishKinds', f.id);
    Quests.add('fishCaught');
    this.earn(f.coins);
    run.caught++;
    run.earned += f.coins;
    Sound.play('treasure');
    this.fishResult(`${f.emoji} ${isNew ? 'New! ' : ''}You caught a ${f.name}! +🪙 ${f.coins}`);
    saveWorld(true);
  },

  fishResult(msg) {
    this.run.phase = 'result';
    this.run.left = 2;
    $('#fishMsg').textContent = msg;
    $('#fishBar').classList.add('off');
  },

  updateFish(dt) {
    const run = this.run, t = run.t;
    run.left -= dt;
    run.bobber.position.y = NP_Y + (run.phase === 'bite' || run.phase === 'reel' ? 0.02 + Math.sin(t * 25) * 0.06 : 0.17 + Math.sin(t * 3) * 0.03);
    if (run.phase === 'wait' && run.left <= 0) {
      run.phase = 'bite';
      run.left = 1.2;
      $('#fishMsg').textContent = '❗ A bite! Press Space!';
      Sound.play('place');
    } else if (run.phase === 'bite' && run.left <= 0) this.castLine('Too slow! It let go. Wait for another bite…');
    else if (run.phase === 'result' && run.left <= 0) this.castLine('Line in! Wait for a bite…');
    else if (run.phase === 'reel') {
      if (run.left <= 0) { this.fishResult('It got away! Casting again…'); return; }
      run.pos += run.dir * run.speed * dt;
      if (run.pos >= 1) { run.pos = 1; run.dir = -1; } else if (run.pos <= 0) { run.pos = 0; run.dir = 1; }
      $('#fishZone').style.left = run.zone * 100 + '%';
      $('#fishZone').style.width = run.width * 100 + '%';
      $('#fishMark').style.left = run.pos * 100 + '%';
    }
    const kinds = Quests.stats.fishKinds.length;
    this.hud(`🎣 ${run.caught} caught · 🪙 ${run.earned} earned · ${kinds} of ${FISH.length} kinds found${G.sky.daylight < 0.5 ? ' · 🌙 night fish are biting!' : ''} · R stops`);
  },

  bindWinter() {
    $('#fishBox').onclick = () => this.fishPress();
    $('#snowDone').onclick = () => { $('#snowDone').blur(); this.finishSnow(); };
  },
});
