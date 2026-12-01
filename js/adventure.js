'use strict';
// Things to do on the Journey: the candy sled run, Pepper's candy heist, wobbly gumdrops, the tunnel dash,
// and night magic (fireflies; the glowing candy is in the terrain shader). Also Pepper as a pet, in every realm.
// Everything here is made of meshes, so none of it changes the blocks saved with a world.

const SLED_START = 20, SLED_FINISH = 214;
const SLED_Z = [-3.2, 3.6];           // how far the sled can steer each way
const SLED_LANES = [-2.3, 0.3, 2.9];
const HEIST_CANDY = 8, HEIST_TIME = 90;
const DASH_START = 304, DASH_FINISH = 398, DASH_TIME = 90, DASH_COINS = 20;
const DASH_LANES = [-2.5, 0.5, 3.5];
const DASH_SPEED = 7, DASH_GAP = 14, DASH_PENALTY = 2; // cab speed, blocks between cabs, coins lost per hit
const GUM_TOP = 43, GUM_R = 2.1;
const FIREFLIES = 14;

// Which gumdrops wobble, and how. The others are solid checkpoints. (Read by journey.js when it builds the sea.)
const GUM_KIND = { 1: 'bounce', 2: 'sink', 4: 'move', 5: 'sink', 7: 'bounce', 8: 'move', 9: 'sink', 11: 'move', 12: 'bounce' };
const GUM_COLOR = { bounce: 0xff6fae, sink: 0x9a62d8, move: 0x4cc9f0 };
const gumX = k => 230 + k * 5, gumZ = k => Math.round(Math.sin(k * 0.8) * 5);

function emojiSprite(emoji, size) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeCollectibleTexture(emoji), transparent: true, depthWrite: false }));
  sp.scale.set(size, size, size);
  return sp;
}

function buildSled() {
  const g = new THREE.Group(), red = npcMat(0xd2283c), white = npcMat(0xffffff), wood = npcMat(0xa86a3a);
  npcBox(0.9, 0.1, 1.7, wood, 0, 0.3, 0, g);
  npcBox(0.9, 0.3, 0.1, red, 0, 0.45, 0.8, g);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) npcBox(0.1, 0.12, 0.25, i % 2 ? white : red, s * 0.42, 0.1, -0.85 + i * 0.25, g);
  return g;
}

// A simple yellow car that faces -x
function buildTrafficCab() {
  const g = new THREE.Group(), yellow = npcMat(0xf2b81f), dark = npcMat(0x1d2026), glass = npcMat(0x9fc6d8);
  npcBox(4.4, 0.8, 2, yellow, 0, 0.75, 0, g);
  npcBox(2.3, 0.65, 1.8, glass, 0.2, 1.45, 0, g);
  npcBox(2.1, 0.1, 1.8, yellow, 0.2, 1.8, 0, g);
  npcBox(0.5, 0.25, 0.9, npcMat(0xffffff), 0.2, 1.97, 0, g);
  for (const x of [-1.4, 1.4]) for (const z of [-0.95, 0.95]) npcBox(0.7, 0.7, 0.25, dark, x, 0.35, z, g);
  const light = new THREE.MeshBasicMaterial({ color: 0xfff6c0 });
  for (const z of [-0.7, 0.7]) npcBox(0.08, 0.28, 0.4, light, -2.22, 0.85, z, g);
  return g;
}

const Adventure = {
  group: null, stations: [], gums: [], flies: [], pepper: null,
  mode: null,        // null, 'sled', 'heist' or 'dash' here; 'race', 'snow' or 'fish' in winterfun.js
  run: null,         // details of the current activity
  night: 0, wasNight: false, near: null,
  armed: 0, checkpoint: 0, crossing: false,

  busy() { return !!this.mode; },
  riding() { return this.mode === 'sled' || this.mode === 'race'; },

  // ---------- Setup ----------

  clear() {
    this.mode = null; this.run = null; this.near = null; this.pepper = null;
    if (G.player) G.player.drive = null;
    if (this.group) {
      G.scene.remove(this.group);
      this.group.traverse(o => this.disposeObject(o));
    }
    this.group = null;
    this.stations = []; this.gums = []; this.flies = []; this.snowmen = []; this.decorating = null;
    $('#snowBox').classList.remove('show');
    $('#fishBox').classList.remove('show');
    this.armed = 0; this.checkpoint = 0; this.crossing = false; this.wasNight = false;
    $('#advHud').classList.add('hidden');
  },

  disposeObject(o) {
    if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } // sprites share one built-in shape
    else if (o.geometry) o.geometry.dispose();
  },

  remove(obj) {
    if (!obj || !obj.parent) return;
    obj.parent.remove(obj);
    obj.traverse(o => this.disposeObject(o));
  },

  // Called whenever a realm's characters have just been built
  enter(realm) {
    this.clear();
    this.group = new THREE.Group();
    G.scene.add(this.group);
    if (realm === 'journey') {
      this.addStation(SLED_START, 71, 0.5, '🛷', () => `start the sled run${Quests.stats.sledBest ? ` (best: ${Quests.stats.sledBest.toFixed(1)}s)` : ''}`, () => this.startSled());
      this.addStation(J_LEVEL_X(3) + 20, J_LEVEL_G(3) + 1, 0.5, '🍬', () => "start Pepper's candy heist", () => this.startHeist());
      this.addStation(DASH_START, 43, 0.5, '🪙', () => `start the tunnel dash${Quests.stats.dashBest ? ` (best: ${Quests.stats.dashBest} of ${DASH_COINS} coins)` : ''}`, () => this.startDash());
      for (const k of Object.keys(GUM_KIND)) this.addGum(+k);
      for (let i = 0; i < FIREFLIES; i++) {
        const sp = emojiSprite('✨', 0.5);
        sp.visible = false;
        this.group.add(sp);
        this.flies.push({ sp, x: 0, y: -999, z: 0, phase: i * 1.7 });
      }
      this.pepper = G.npcs.list.find(n => n.kind === 'raccoon') || null;
      if (this.pepper && Quests.stats.pet) this.makePet(this.pepper);
    } else if (Quests.stats.pet) this.addVisitingPet();
    if (realm === 'northpole') this.enterNorthPole();
  },

  addStation(x, y, z, emoji, label, start) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffd75e }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.1, z);
    const sp = emojiSprite(emoji, 1.3);
    sp.position.set(x, y + 2.6, z);
    this.group.add(ring, sp);
    this.stations.push({ x, y, z, label, start, ring, sp });
  },

  updateNear() {
    this.near = null;
    if (G.state !== 'playing' || this.mode) return;
    const p = G.player.pos;
    this.near = this.stations.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 2.2 && Math.abs(s.y - p.y) < 2.5) || null;
  },

  // R key. Returns true if it did something.
  use() {
    if (this.mode) { this.stop('Stopped. Press R at the gold ring to try again.'); return true; }
    if (this.near) { this.near.start(); return true; }
    return false;
  },

  begin(mode, run) {
    G.player.flying = false;
    this.mode = mode;
    this.run = Object.assign({ t: 0, objects: [] }, run);
    for (const s of this.stations) s.ring.visible = s.sp.visible = false;
    Sound.play('boost');
  },

  addRunObject(obj, x, y, z) {
    obj.position.set(x, y, z);
    this.group.add(obj);
    this.run.objects.push(obj);
    return obj;
  },

  // Coins from any challenge go into the wallet, to spend at the cocoa stand
  earn(n) {
    Quests.add('coins', n);
    Quests.renderHud();
  },

  // End the current activity and clean up
  stop(message) {
    const mode = this.mode, run = this.run;
    if (!mode) return;
    this.mode = null; this.run = null;
    for (const o of run.objects) this.remove(o);
    for (const s of this.stations) s.ring.visible = s.sp.visible = true;
    G.player.drive = null;
    if (mode === 'heist') {
      this.remove(run.sack);
      const r = this.pepper;
      r.control = null; r.target = null;
      if (Quests.stats.pet) this.makePet(r); else r.pos.copy(r.home);
    }
    if (mode === 'race') this.endRace();
    $('#fishBox').classList.remove('show');
    $('#advHud').classList.add('hidden');
    if (message) toast(message, 4500);
  },

  hud(text) {
    const el = $('#advHud');
    el.classList.remove('hidden');
    if (el.textContent !== text) el.textContent = text;
  },

  // ---------- Every frame while playing ----------

  update(dt) {
    this.updateNight(dt);
    if (!this.group) return;
    const t = performance.now() / 1000;
    for (const s of this.stations) { s.sp.position.y = s.y + 2.6 + Math.sin(t * 2) * 0.15; s.ring.rotation.z += dt; }
    if (G.realm === 'journey') this.updateGums(dt);
    if (!this.mode) return;
    this.run.t += dt;
    const step = { sled: 'updateSled', heist: 'updateHeist', dash: 'updateDash', race: 'updateRace', snow: 'updateSnow', fish: 'updateFish' }[this.mode];
    this[step](dt);
  },

  // ---------- Candy sled run ----------

  startSled() {
    const p = G.player;
    p.pos.set(SLED_START, 71, 0.5);
    p.vel.set(0, 0, 0);
    p.yaw = -Math.PI / 2; p.pitch = -0.25;
    this.begin('sled', { wait: 3, clock: 0, boost: 0, slow: 0, stuck: 0, items: [] });
    const run = this.run;
    run.sled = this.addRunObject(buildSled(), p.pos.x, p.pos.y, p.pos.z);
    run.sled.rotation.y = Math.PI / 2;
    const item = (type, x, lane, g) => {
      const z = SLED_LANES[((lane % 3) + 3) % 3];
      let o;
      if (type === 'boost') {
        o = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1.7), new THREE.MeshBasicMaterial({ color: 0x3df0c4 }));
        this.addRunObject(o, x, g + 1.06, z);
      } else if (type === 'ramp') {
        o = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.9), npcMat(0xff8fc0));
        o.rotation.z = 0.28;
        this.addRunObject(o, x, g + 1.3, z);
      } else {
        o = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8), npcMat(0xd2283c));
        this.addRunObject(o, x, g + 1.55, z);
      }
      run.items.push({ type, x, y: g + 1, z, used: false });
    };
    for (let i = 1; i <= 7; i++) {
      const x0 = J_LEVEL_X(i), g = J_LEVEL_G(i);
      item('boost', x0 + 9, i, g);
      if (i === 7) break; // the finish is just ahead
      item('rock', x0 + 13, i, g);
      item('ramp', x0 + 18, i + 1, g);
      item('rock', x0 + 23, i + 2, g);
    }
    // Striped finish line
    for (let k = 0; k < 8; k++) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 1), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffffff : 0xd2283c }));
      this.addRunObject(o, SLED_FINISH, J_LEVEL_G(7) + 1.05, -3 + k);
    }
    p.drive = (v, d, input) => {
      const k = G.keys;
      const steer = input.strafe + (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
      const speed = run.wait > 0 ? 0 : run.slow > 0 ? 4 : run.boost > 0 ? 16 : input.fwd < 0 ? 5 : 10;
      v.x += (speed - v.x) * Math.min(1, 2.5 * d);
      v.z += ((run.wait > 0 ? 0 : Math.max(-1, Math.min(1, steer)) * 7) - v.z) * Math.min(1, 8 * d);
      if ((p.pos.z <= SLED_Z[0] && v.z < 0) || (p.pos.z >= SLED_Z[1] && v.z > 0)) v.z = 0;
    };
  },

  updateSled(dt) {
    const p = G.player, run = this.run;
    p.yaw += Math.atan2(Math.sin(-Math.PI / 2 - p.yaw), Math.cos(-Math.PI / 2 - p.yaw)) * Math.min(1, dt * 6); // face down the hill
    run.sled.position.copy(p.pos);
    if (run.wait > 0) {
      run.wait -= dt;
      this.hud(`🛷 ${Math.max(1, Math.ceil(run.wait))}…  A / D steer · Space jumps · S brakes · R stops`);
      return;
    }
    run.clock += dt;
    run.boost = Math.max(0, run.boost - dt);
    run.slow = Math.max(0, run.slow - dt);
    for (const it of run.items) {
      if (it.used || Math.abs(it.x - p.pos.x) > 1.1 || Math.abs(it.z - p.pos.z) > 1.2) continue;
      const h = p.pos.y - it.y;
      if (h > (it.type === 'rock' ? 0.9 : 0.7) || h < -1) continue; // jumped over it
      it.used = true;
      if (it.type === 'boost') { run.boost = 1.5; run.slow = 0; Sound.play('boost'); }
      else if (it.type === 'ramp') { p.vel.y = 11; Sound.play('trick'); }
      else { run.slow = 0.8; run.boost = 0; p.vel.x = 4; Sound.play('wobble'); }
    }
    // Hop over anything in the way (like blocks you've built), or give up if that doesn't work
    run.stuck = p.vel.x < 1 ? run.stuck + dt : 0;
    if (run.stuck > 0.6 && p.onGround) p.vel.y = 8.6;
    if (run.stuck > 5) { this.stop('🛷 Something is blocking the track. Clear it and try again!'); return; }
    this.hud(`🛷 ${run.clock.toFixed(1)}s · Speed ${Math.max(0, p.vel.x).toFixed(0)}${run.boost > 0 ? ' · BOOST!' : ''} · ${Math.max(0, Math.ceil(SLED_FINISH - p.pos.x))} blocks to go`);
    if (p.pos.x < SLED_FINISH) return;
    const s = Quests.stats, time = Math.round(run.clock * 10) / 10, best = !s.sledBest || time < s.sledBest;
    s.sledRuns++;
    if (best) s.sledBest = time;
    const pay = best ? 8 : 5;
    addFood('candy_cane');
    this.earn(pay);
    this.stop(`🏁 You finished in ${time.toFixed(1)}s!${best ? ' A new best time!' : ` Your best is ${s.sledBest.toFixed(1)}s.`}\nYou won a candy cane and 🪙 ${pay} coins.`);
    Sound.play('quest');
    saveWorld(true);
  },

  // ---------- Pepper's candy heist ----------

  startHeist() {
    const r = this.pepper, x0 = J_LEVEL_X(3);
    if (!r) return;
    this.begin('heist', { dropped: 0, found: 0, candies: [], travel: 0, stuck: 0, area: { x0: x0 + 4, x1: x0 + 25, z: 13 } });
    const run = this.run;
    r.talkTimer = 0; r.target = null;
    r.pos.set(x0 + 15.5, J_LEVEL_G(3) + 1, 0.5);
    run.sack = npcBox(0.36, 0.36, 0.36, npcMat(0xd2283c), 0, 0.75, -0.1, r.model);
    r.control = (dt, world, player) => this.heistMove(r, dt, world, player);
    toast(`🦝 Pepper grabbed the candy bag! Pick up all ${HEIST_CANDY} candies that fall out, then catch Pepper.`, 4500);
  },

  heistMove(r, dt, world, player) {
    const run = this.run, face = Math.atan2(player.pos.x - r.pos.x, player.pos.z - r.pos.z);
    if (run.dropped >= HEIST_CANDY) return { moving: false, yaw: face }; // out of breath
    if (!r.target || Math.hypot(r.target[0] - r.pos.x, r.target[1] - r.pos.z) < 0.5) {
      // Run for whichever of a few random spots is furthest from the player
      let best = null, bd = -1;
      for (let i = 0; i < 6; i++) {
        const a = run.area, x = a.x0 + Math.random() * (a.x1 - a.x0), z = (Math.random() * 2 - 1) * a.z;
        const d = Math.hypot(x - player.pos.x, z - player.pos.z);
        if (d > bd) { bd = d; best = [x, z]; }
      }
      r.target = best;
    }
    // Pepper gets tired, so even a tired player can catch up
    const step = Math.max(2.2, 6 - run.t * 0.06) * dt;
    const yaw = Math.atan2(r.target[0] - r.pos.x, r.target[1] - r.pos.z);
    if (r.stepToward(world, r.target[0], r.target[1], step) !== 'moved') {
      r.target = null;
      run.stuck += dt;
      if (run.stuck > 1.5) { r.pos.set((run.area.x0 + run.area.x1) / 2, J_LEVEL_G(3) + 1, 0.5); run.stuck = 0; }
      return { moving: false, yaw };
    }
    run.stuck = 0;
    run.travel += step;
    if (run.travel > 10) {
      run.travel = 0;
      run.dropped++;
      const sp = this.addRunObject(emojiSprite('🍬', 0.9), r.pos.x, r.pos.y + 0.6, r.pos.z);
      run.candies.push(sp);
    }
    return { moving: true, yaw };
  },

  updateHeist() {
    const run = this.run, p = G.player.pos, r = this.pepper;
    for (const c of [...run.candies]) {
      if (Math.hypot(c.position.x - p.x, c.position.z - p.z) > 1.5 || Math.abs(c.position.y - p.y - 0.6) > 3) continue;
      run.candies.splice(run.candies.indexOf(c), 1);
      this.remove(c);
      run.found++;
      Sound.play('coin');
    }
    const left = Math.ceil(HEIST_TIME - run.t);
    if (left <= 0) { this.stop('🦝 Pepper got away this time! Press R at the gold ring to try again.'); return; }
    if (run.found < HEIST_CANDY) {
      const dir = run.candies.length ? ` · nearest is ${this.nearestDir(run.candies, p)}` : '';
      this.hud(`🍬 ${run.found} of ${HEIST_CANDY} candies · ${left}s${dir}`);
      return;
    }
    const dx = r.pos.x - p.x, dz = r.pos.z - p.z;
    this.hud(`🦝 You have all the candy! Pepper is tired. Run over and catch up: ${compassDir(dx, dz)} · ${left}s`);
    if (Math.hypot(dx, dz) > 2 || Math.abs(r.pos.y - p.y) > 3) return;
    const s = Quests.stats, first = !s.heists;
    s.heists++;
    if (first) s.pet = 1;
    addFood('candy', 3); addFood('chocolate', 1);
    this.earn(8);
    this.stop(first
      ? '🦝 You caught Pepper, and made a friend! Pepper will follow you everywhere now. You also won 🪙 8 coins.\nTo send Pepper home or call Pepper back, talk to Pepper (R).'
      : '🦝 You caught Pepper! Pepper shares some candy and chocolate with you, and you won 🪙 8 coins.');
    Sound.play('quest');
    saveWorld(true);
  },

  nearestDir(sprites, p) {
    const c = sprites.reduce((a, b) => (Math.hypot(a.position.x - p.x, a.position.z - p.z) <= Math.hypot(b.position.x - p.x, b.position.z - p.z) ? a : b)).position;
    return `${Math.round(Math.hypot(c.x - p.x, c.z - p.z))} blocks ${compassDir(c.x - p.x, c.z - p.z)}`;
  },

  // ---------- Pepper as a pet ----------

  makePet(npc) {
    npc.pet = true;
    npc.target = null;
    let stuck = 0;
    npc.control = (dt, world, player) => {
      const dx = player.pos.x - npc.pos.x, dz = player.pos.z - npc.pos.z, d = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      if (npc.talkTimer > 0) return { moving: false, yaw };
      const far = d > 16 || Math.abs(player.pos.y - npc.pos.y) > 5;
      if ((far || stuck > 1.5) && player.onGround && !player.flying && !this.mode) {
        // Catch up by appearing beside the player, but only on solid ground (not over water)
        const q = player.pos;
        const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].find(([ox, oz]) =>
          canStand(world, Math.floor(q.x + ox), Math.floor(q.y + 0.01), Math.floor(q.z + oz)));
        if (spot) {
          npc.pos.set(q.x + spot[0], q.y, q.z + spot[1]);
          stuck = 0;
        }
        return { moving: false, yaw };
      }
      if (d < 2.6 || far) return { moving: false, yaw };
      const moved = npc.stepToward(world, player.pos.x, player.pos.z, Math.max(3, Math.min(9, d * 1.5)) * dt) === 'moved';
      stuck = moved ? 0 : stuck + dt;
      return { moving: moved, yaw };
    };
  },

  // Outside the forest, the pet is a second copy of Pepper that arrives with the player
  addVisitingPet() {
    const def = realmInstance('journey').npcs.find(n => n.kind === 'raccoon');
    if (!def) return;
    const p = G.player.pos;
    const npc = new NPC(Object.assign({}, def, { x: p.x, y: p.y, z: p.z }), G.scene);
    npc.pos.copy(p);
    this.makePet(npc);
    G.npcs.list.push(npc);
    this.pepper = npc;
  },

  togglePet() {
    const s = Quests.stats, npc = this.pepper;
    s.pet = s.pet ? 0 : 1;
    if (s.pet) { this.makePet(npc); toast('🦝 Pepper is coming with you!', 2500); }
    else {
      npc.pet = false; npc.control = null;
      if (G.realm === 'journey') npc.pos.copy(npc.home);
      else {
        G.npcs.list.splice(G.npcs.list.indexOf(npc), 1);
        npc.dispose();
        this.pepper = null;
      }
      toast('🦝 Pepper went home to Level 3 of the forest. Visit Pepper there any time!', 3500);
    }
    saveWorld(true);
  },

  // ---------- Wobbly gumdrops ----------

  addGum(k) {
    const kind = GUM_KIND[k];
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(GUM_R * 0.8, GUM_R, 1.6, 18), npcMat(GUM_COLOR[kind]));
    this.group.add(mesh);
    const gum = { k, kind, mesh, x: gumX(k), z0: gumZ(k), z: gumZ(k), top: GUM_TOP, t: k, on: false, squash: 0 };
    gum.x += 0.5; gum.z0 += 0.5; gum.z = gum.z0;
    mesh.position.set(gum.x, GUM_TOP - 0.8, gum.z);
    this.gums.push(gum);
  },

  updateGums(dt) {
    const p = G.player, prevY = this.prevY === undefined ? p.pos.y : this.prevY;
    let onGum = false;
    for (const g of this.gums) {
      const oldTop = g.top, oldZ = g.z;
      g.t += dt;
      if (g.kind === 'move') g.z = g.z0 + Math.sin(g.t * 1.1) * 1.4;
      if (g.kind === 'sink') g.top = g.on ? Math.max(41, g.top - 0.9 * dt) : Math.min(GUM_TOP, g.top + 1.2 * dt);
      g.squash = Math.max(0, g.squash - dt * 2.5);
      // You can only land from above, so you never get caught inside one
      const inside = Math.hypot(p.pos.x - g.x, p.pos.z - oldZ) < GUM_R * 0.95;
      const landing = !p.flying && p.vel.y <= 0 && prevY >= oldTop - 0.35 && p.pos.y <= Math.max(g.top, oldTop) + 0.03;
      if (inside && landing) {
        onGum = true;
        if (g.kind === 'bounce' && p.vel.y < -3) {
          p.pos.y = g.top;
          p.vel.y = 12;
          g.squash = 1;
          g.on = false;
          Sound.play('boost');
        } else {
          p.pos.y = g.top;
          p.vel.y = 0;
          p.onGround = true;
          g.on = true;
          p.pos.z += g.z - oldZ; // ride along
          if (p.collides(G.world)) p.pos.z -= g.z - oldZ;
        }
      } else g.on = false;
      const squish = 1 - g.squash * 0.3;
      g.mesh.scale.set(1, squish, 1);
      g.mesh.position.set(g.x, g.top - 0.8 * squish, g.z);
      g.mesh.rotation.z = Math.sin(g.t * 2.2) * 0.03;
    }
    this.prevY = p.pos.y;

    // Checkpoints: remember the last solid gumdrop, and go back to it after falling off a gumdrop.
    // Going in from the shore or by flying is just a swim.
    if (p.flying) { this.armed = 0; this.crossing = false; return; }
    let solid = -1;
    if (p.onGround && !onGum && p.pos.y >= 41.9) {
      for (let k = 0; k < 14; k++) if (!GUM_KIND[k] && Math.hypot(p.pos.x - gumX(k) - 0.5, p.pos.z - gumZ(k) - 0.5) < 3.4) solid = k;
    }
    if (onGum && this.armed <= 0) { // got here without a checkpoint, so use the solid gumdrop just before this one
      this.checkpoint = 0;
      for (let k = 0; k < 14; k++) if (!GUM_KIND[k] && gumX(k) <= p.pos.x) this.checkpoint = k;
    }
    if (solid >= 0) {
      this.checkpoint = solid;
      if (solid === 0) this.crossing = true;
      if (solid === 13 && this.crossing) {
        this.crossing = false;
        Quests.add('hops');
        addFood('candy', 2);
        this.earn(6);
        toast('🍬 You made it across the wobbly gumdrops! You won 2 candies and 🪙 6 coins.', 3500);
        Sound.play('quest');
        saveWorld(true);
      }
    }
    if (solid >= 0 || onGum) this.armed = 3;
    else if (p.inWater && this.armed > 0) {
      this.armed = 0;
      p.pos.set(gumX(this.checkpoint) + 0.5, GUM_TOP, gumZ(this.checkpoint) + 0.5);
      p.vel.set(0, 0, 0);
      p.inWater = false;
      this.prevY = p.pos.y;
      Sound.play('wobble');
      toast('💦 Splash! Back to your last checkpoint. (To swim, go in from the shore.)', 2500);
    } else if (p.onGround) this.armed = 0;
    else this.armed = Math.max(0, this.armed - dt);
  },

  // ---------- Tunnel dash ----------

  startDash() {
    const p = G.player;
    p.pos.set(DASH_START, 43, 0.5);
    p.vel.set(0, 0, 0);
    p.yaw = -Math.PI / 2; p.pitch = 0;
    this.begin('dash', { coins: [], got: 0, cabs: [], spawn: 1.2, lane: 0, safe: 0 });
    const run = this.run;
    for (let i = 0; i < DASH_COINS; i++) {
      const sp = this.addRunObject(emojiSprite('🪙', 0.9), 311 + i * 4.3, 44, DASH_LANES[[0, 0, 1, 2, 2, 1][i % 6]]);
      run.coins.push(sp);
    }
    for (let x = 336; x < 400; x += DASH_GAP) this.addCab(x);
    toast(`🚕 Run to the far end! Dodge the cabs and grab coins. Each hit costs up to ${DASH_PENALTY} coins.`, 4000);
  },

  addCab(x) {
    const run = this.run;
    run.lane = (run.lane + 1 + Math.floor(Math.random() * 2)) % 3; // never the same lane twice in a row
    const obj = this.addRunObject(buildTrafficCab(), x, 43, DASH_LANES[run.lane]);
    run.cabs.push({ obj, honked: false });
  },

  updateDash(dt) {
    const run = this.run, p = G.player, left = Math.ceil(DASH_TIME - run.t);
    if (p.pos.x < 300 || Math.abs(p.pos.z - 0.5) > 6 || p.pos.y > 50) { this.stop('🚕 You left the tunnel, so the dash is over.'); return; }
    if (left <= 0) { this.stop("🚕 Time's up! Press R at the gold ring to try again."); return; }
    run.safe = Math.max(0, run.safe - dt);
    run.spawn -= dt;
    if (run.spawn <= 0) { run.spawn = DASH_GAP / DASH_SPEED; this.addCab(DASH_FINISH + 2); }
    for (const c of [...run.cabs]) {
      const pos = c.obj.position;
      pos.x -= DASH_SPEED * dt;
      if (pos.x < DASH_START - 1) { run.cabs.splice(run.cabs.indexOf(c), 1); this.remove(c.obj); continue; }
      const dx = pos.x - p.pos.x, dz = Math.abs(pos.z - p.pos.z);
      if (!c.honked && dx > 0 && dx < 14 && dz < 1.6) { c.honked = true; Sound.play('horn'); }
      if (run.safe <= 0 && Math.abs(dx) < 2.5 && dz < 1.3 && p.pos.y < 44.9) {
        run.safe = 1.8;
        run.got = Math.max(0, run.got - DASH_PENALTY);
        p.vel.x = -9; p.vel.y = 5;
        Sound.play('wobble');
        toast(`💥 Bonk! You lose up to ${DASH_PENALTY} coins.`, 1500);
      }
    }
    for (const c of [...run.coins]) {
      if (Math.hypot(c.position.x - p.pos.x, c.position.z - p.pos.z) > 1.4) continue;
      run.coins.splice(run.coins.indexOf(c), 1);
      this.remove(c);
      run.got++;
      Sound.play('coin');
    }
    this.hud(`🪙 ${run.got} coins · ${left}s · ${Math.max(0, Math.ceil(DASH_FINISH - p.pos.x))} blocks to go · R stops`);
    if (p.pos.x < DASH_FINISH) return;
    const s = Quests.stats, got = run.got, best = got > s.dashBest;
    s.dashRuns++;
    if (best) s.dashBest = got;
    addFood(got >= 10 ? 'chocolate' : 'candy');
    this.earn(got);
    this.stop(`🏁 You made it with ${got} of ${DASH_COINS} coins!${best ? ' A new best!' : ` Your best is ${s.dashBest}.`}\nYou won a treat${got ? ', and the coins are in your wallet' : ''}.`);
    Sound.play('quest');
    saveWorld(true);
  },

  // ---------- Night magic ----------

  updateNight(dt) {
    this.night = G.realm === 'journey' ? 1 - smoothstep(0.25, 0.6, G.sky.daylight) : 0;
    const dark = this.night > 0.5;
    if (dark && !this.wasNight) toast('🌙 The candy begins to glow… Catch fireflies, and look for treasures that only appear at night!', 4500);
    this.wasNight = dark;
    const p = G.player.pos, t = performance.now() / 1000;
    for (const f of this.flies) {
      f.sp.visible = dark;
      if (!dark) { f.y = -999; continue; }
      if (Math.hypot(f.x - p.x, f.z - p.z) > 18 || Math.abs(f.y - p.y) > 8) this.placeFly(f, 4);
      f.sp.position.set(f.x + Math.sin(t * 0.9 + f.phase) * 0.8, f.y + Math.sin(t * 1.6 + f.phase) * 0.3, f.z + Math.cos(t * 0.7 + f.phase) * 0.8);
      f.sp.material.opacity = 0.65 + 0.35 * Math.sin(t * 4 + f.phase);
      const q = f.sp.position;
      if (this.mode || Math.hypot(q.x - p.x, q.y - p.y - 1, q.z - p.z) > 1.4) continue;
      Quests.add('fireflies');
      Sound.play('coin');
      const n = Quests.stats.fireflies;
      if (n % 5 === 0) { addFood('candy'); toast(`✨ ${n} fireflies caught! You won a candy.`, 2200); }
      else toast(`✨ Firefly caught and set free! (${n} total)`, 1200);
      this.placeFly(f, 9);
    }
  },

  // Move a firefly to an open spot around the player, at least minDist away
  placeFly(f, minDist) {
    const p = G.player.pos;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, d = minDist + Math.random() * (16 - minDist);
      f.x = p.x + Math.cos(a) * d; f.z = p.z + Math.sin(a) * d; f.y = p.y + 0.9 + Math.random() * 0.9;
      const id = G.world.getBlock(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z));
      if (!SOLID[id] && !LIQUID[id]) return;
    }
    f.y = -999; // no room here, so try again next frame
  },
};
