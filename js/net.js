'use strict';
// Playing with friends: hosting, joining, other players, shared block changes and quick messages.
//
// The host's game owns the world. Guests change blocks on their own screen right away and also ask the host.
// The host checks each change, then sends every change (its own too) to everyone in one order, so all
// worlds end up the same. Everything that arrives is checked before use, whoever sent it.

const NET_VERSION = 3; // must match VERSION in server/server.js
const NET_CONNECT_SECONDS = 90; // a sleeping free server can take about a minute to wake up
const NET_RETRY_SECONDS = 3;    // it can also refuse connections while it wakes up, so keep trying
const NET_WORLD_SECONDS = 30;
const NET_UNREACHABLE = "Couldn't reach the multiplayer server. Check your internet connection, wait a minute, then try again.";
const NET_PART = 60000;         // characters of world data per message
const NET_PARTS = 70;           // the most messages one world can take
const NET_BATCH = 200;          // block changes per message
const NET_REACH = 1000000;      // furthest block from the middle of a realm

// Names are picked from these lists, never typed. Add new ones at the end, so saved names don't change.
const NET_FIRST = ['Snowy', 'Frosty', 'Jolly', 'Sparkly', 'Cozy', 'Minty', 'Brave', 'Speedy', 'Sleepy', 'Merry', 'Lucky', 'Fluffy', 'Clever', 'Starry', 'Sunny', 'Wiggly'];
const NET_SECOND = ['Fox', 'Owl', 'Penguin', 'Otter', 'Moose', 'Bunny', 'Seal', 'Wolf', 'Robin', 'Hedgehog', 'Lynx', 'Badger', 'Snowflake', 'Mitten', 'Acorn', 'Comet'];
const NET_COATS = [0x2f78d6, 0xd6493f, 0x2f9e68, 0xe39a2d, 0x8a5bd0, 0xe06aa6, 0x23a3ad, 0x6b7686];

const QUICK_MESSAGES = ['👋 Hi!', '👣 Follow me!', "🧱 Let's build here!", '🏁 Race you!', '😂 Haha!', '👍 Great job!', '🆘 Can you help me?', '🌙 I have to go. Bye!'];

const NET_ERRORS = {
  code: "That room code didn't work. Check it with your friend and try again.",
  full: 'That room is full.',
  locked: 'The host has locked that room.',
  version: "Your game and the server are different versions. Everyone needs the latest copy of the game.",
  busy: 'The server is busy right now. Try again later.',
  removed: 'The host removed you from the room.',
  'host-left': 'The host ended the session. Your progress is saved.',
};

const netHas = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
const netInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const netNum = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;

function cleanLook(look) {
  const ok = Array.isArray(look) && netInt(look[0], 0, NET_FIRST.length - 1) && netInt(look[1], 0, NET_SECOND.length - 1) && netInt(look[2], 0, NET_COATS.length - 1);
  return ok ? look.slice(0, 3) : [0, 0, 0];
}
function randomLook() {
  const r = n => Math.floor(Math.random() * n);
  return [r(NET_FIRST.length), r(NET_SECOND.length), r(NET_COATS.length)];
}
const lookName = look => `${NET_FIRST[look[0]]} ${NET_SECOND[look[1]]}`;
const coatCss = look => '#' + NET_COATS[look[2]].toString(16).padStart(6, '0');

// An original winter explorer: a colored parka with a furry hood, snow goggles and a backpack
function buildExplorer(look) {
  const { root, parts } = buildNPCModel({ kind: 'human', look: { shirt: 'gray', hair: 'brown', height: 1.75 } });
  const coat = npcMat(NET_COATS[look[2]]), fur = npcMat(0xf1e6d2), dark = npcMat(0x2b3038);
  npcBox(0.62, 0.72, 0.4, coat, 0, 1.12, 0, root);
  npcBox(0.06, 0.6, 0.03, fur, 0, 1.12, 0.21, root);
  npcBox(0.62, 0.2, 0.6, coat, 0, 2.02, -0.02, root);
  npcBox(0.62, 0.62, 0.1, coat, 0, 1.72, -0.3, root);
  for (const s of [-1, 1]) npcBox(0.07, 0.56, 0.16, fur, s * 0.3, 1.72, 0.2, root);
  npcBox(0.62, 0.08, 0.16, fur, 0, 1.97, 0.24, root);
  npcBox(0.46, 0.11, 0.06, dark, 0, 1.9, 0.3, root);
  npcBox(0.4, 0.5, 0.22, npcMat(0x8a5f3a), 0, 1.15, -0.3, root);
  for (const arm of [parts.armL, parts.armR]) {
    npcBox(0.22, 0.56, 0.24, coat, 0, -0.27, 0, arm);
    npcBox(0.21, 0.15, 0.23, dark, 0, -0.65, 0, arm);
  }
  for (const leg of [parts.legL, parts.legR]) npcBox(0.28, 0.24, 0.34, dark, 0, -0.68, 0.03, leg);
  return { root, parts };
}

function disposeExplorer(model) {
  G.scene.remove(model.root);
  model.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}

class RemotePlayer {
  constructor(id, look) {
    this.id = id;
    this.look = cleanLook(look);
    this.name = lookName(this.look);
    this.state = null;      // the latest { r: realm, p: [x, y, z], w: yaw, s: skating } they sent
    this.realm = null;      // the realm the model was last shown in
    this.walk = 0; this.bubbleT = 0; this.lastSay = 0;
    this.changes = NET_BATCH * 5; this.changesAt = performance.now(); // how many block changes they may make
    this.model = buildExplorer(this.look);
    this.tag = makeNameTag(this.name, 'player');
    this.bubble = null;
    this.model.root.visible = this.tag.visible = false;
    G.scene.add(this.model.root, this.tag);
  }

  say(n) {
    this.clearBubble();
    this.bubble = makeNameTag(QUICK_MESSAGES[n], 'player');
    this.bubble.visible = false;
    G.scene.add(this.bubble);
    this.bubbleT = 5;
  }

  clearBubble() {
    if (!this.bubble) return;
    G.scene.remove(this.bubble);
    this.bubble.material.dispose();
    this.bubble = null;
  }

  update(dt) {
    const s = this.state, m = this.model.root;
    const show = !!s && !!G.world && s.r === G.realm && G.state !== 'loading';
    m.visible = this.tag.visible = show;
    if (this.bubble) {
      this.bubble.visible = show;
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) this.clearBubble();
    }
    if (!show) { this.realm = null; return; }
    const [x, y, z] = s.p, k = Math.min(1, dt * 12);
    // Glide toward the latest position, but jump straight there after a portal or taxi ride
    if (this.realm !== s.r || Math.hypot(x - m.position.x, y - m.position.y, z - m.position.z) > 8) {
      m.position.set(x, y, z);
      m.rotation.y = s.w + Math.PI;
      this.realm = s.r;
    }
    const dx = (x - m.position.x) * k, dz = (z - m.position.z) * k;
    m.position.x += dx; m.position.z += dz;
    m.position.y += (y - m.position.y) * k;
    const turn = s.w + Math.PI - m.rotation.y;
    m.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    this.walk += dt * speed * (s.s ? 0.6 : 2.2);
    const sw = Math.sin(this.walk) * Math.min(1, speed / 4) * (s.s ? 0.4 : 0.7), P = this.model.parts;
    P.legL.rotation.x = sw; P.legR.rotation.x = -sw;
    P.armL.rotation.set(-sw * 0.8, 0, s.s ? -0.7 : 0); P.armR.rotation.set(sw * 0.8, 0, s.s ? 0.7 : 0);
    this.tag.position.set(m.position.x, m.position.y + 2.35, m.position.z);
    if (this.bubble) this.bubble.position.set(m.position.x, m.position.y + 2.8, m.position.z);
  }

  dispose() {
    this.clearBubble();
    disposeExplorer(this.model);
    G.scene.remove(this.tag);
    this.tag.material.dispose();
  }
}

const Net = {
  role: null,        // null, 'connecting', 'joining' (waiting for the world), 'host' or 'guest'
  ws: null, code: '', id: 0, hostId: 0,
  players: new Map(), // everyone else: id -> RemotePlayer
  avatar: null,      // your own explorer, shown in third person while playing together
  timeMode: 'cycle', // the host's time setting, when you're a guest
  queue: [],         // block changes waiting to be sent: { r, x, y, z, id }
  parts: [], stateT: 0, lastState: '', lastStateAt: 0, lastSay: 0, quickOpen: false,
  timer: null, retryTimer: null, keepAlive: null, saveTimer: null,

  active() { return this.role === 'host' || this.role === 'guest'; },

  // ---------- Connecting ----------

  connect(first) {
    this.role = 'connecting';
    this.wait(NET_CONNECT_SECONDS, NET_UNREACHABLE);
    this.attempt(first);
    this.render();
  },

  // Try to connect. If that fails, try again until connect()'s time limit runs out.
  attempt(first) {
    let ws;
    try { ws = new WebSocket(NET_SERVER); } catch (e) { this.end("The multiplayer server address isn't valid. Check js/netconfig.js."); return; }
    this.ws = ws;
    ws.onopen = () => { if (ws === this.ws) this.send(Object.assign({ v: NET_VERSION, look: this.myLook() }, first)); };
    ws.onclose = () => {
      if (ws !== this.ws) return;
      if (this.role === 'connecting') {
        this.ws = null;
        this.retryTimer = setTimeout(() => this.attempt(first), NET_RETRY_SECONDS * 1000);
        return;
      }
      this.end(this.role === 'host' ? 'The connection was lost, so your friends were disconnected. Your world is safe, and you can open it again.'
        : 'The connection to your friends was lost. Your progress is saved.');
    };
    ws.onmessage = e => {
      if (ws !== this.ws || typeof e.data !== 'string') return;
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m && typeof m === 'object') this.receive(m);
    };
  },

  wait(seconds, message) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.end(message), seconds * 1000);
  },

  send(msg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); },
  sendAll(d) { if (this.active()) this.send({ t: 'all', d }); },

  host() {
    if (this.role || !G.world || G.meta.guestOf) return;
    this.connect({ t: 'host' });
  },

  join(text) {
    const code = String(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (this.role || G.state !== 'menu') return;
    if (code.length !== 6) { toast('Room codes have 6 letters and numbers', 2200); return; }
    this.code = code;
    G.state = 'joining';
    $('#loadTitle').textContent = 'Finding your friend… (a sleeping server can take a minute to wake up. Esc cancels)';
    $('#loadbar').style.width = '0%';
    showScreen('#loading');
    this.connect({ t: 'join', code });
  },

  cancelJoin() { this.end('Joining cancelled'); },

  // Disconnect without any message (also called when quitting to the title screen)
  leave() {
    const ws = this.ws;
    if (this.role === 'host') this.flush();
    this.send({ t: 'leave' }); // tells everyone right away, instead of waiting for the connection to close
    this.ws = null;
    this.role = null;
    this.code = '';
    this.queue = []; this.parts = [];
    this.lastState = '';
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
    clearInterval(this.keepAlive);
    for (const p of this.players.values()) p.dispose();
    this.players.clear();
    if (this.avatar) { disposeExplorer(this.avatar); this.avatar = null; }
    this.setQuick(false);
    $('#netFeed').innerHTML = '';
    if (ws) ws.close();
    this.render();
  },

  // The session ended. Guests go back to the title screen, and hosts keep playing on their own.
  end(message) {
    const wasGuest = this.role === 'guest';
    this.leave();
    if (wasGuest && G.world) quitToTitle();
    else if (G.state === 'joining') { G.state = 'menu'; showScreen('#menu'); }
    if (message) { toast(message, 5000); $('#netStatus').textContent = message; }
  },

  begin(role) {
    clearTimeout(this.timer);
    this.role = role;
    this.avatar = buildExplorer(this.myLook());
    this.avatar.root.visible = false;
    G.scene.add(this.avatar.root);
    // Timers keep running (slowly) in a background tab, when the frame loop stops
    this.keepAlive = setInterval(() => { this.lastState = ''; this.sendState(); this.sendTime(); }, 5000);
    $('#netStatus').textContent = '';
    this.render();
  },

  // ---------- Messages from the server ----------

  receive(m) {
    if (m.t === 'hosted' && this.role === 'connecting' && G.world && /^[A-Z0-9]{6}$/.test(m.code)) {
      this.code = m.code;
      this.id = this.hostId = m.id;
      this.begin('host');
    } else if (m.t === 'joined' && this.role === 'connecting' && G.state === 'joining' && Array.isArray(m.players)) {
      this.role = 'joining';
      this.id = m.id;
      this.hostId = m.host;
      this.parts = [];
      for (const p of m.players) this.addPlayer(p);
      $('#loadTitle').textContent = "Getting your friend's world…";
      this.wait(NET_WORLD_SECONDS, "Your friend's world didn't arrive. Ask them to check their game, then try again.");
    } else if (m.t === 'enter') {
      const p = this.addPlayer(m.player);
      if (!p) return;
      this.feed(`👋 ${p.name} joined`);
      if (this.role === 'host') this.sendWorld(p.id);
      this.lastState = ''; // let them know where you are
    } else if (m.t === 'left') {
      const p = this.players.get(m.id);
      if (!p) return;
      this.feed(`${p.name} left`);
      p.dispose();
      this.players.delete(m.id);
      this.render();
    } else if (m.t === 'error') this.end(netHas(NET_ERRORS, m.reason) ? NET_ERRORS[m.reason] : 'Something went wrong with the connection.');
    else if (m.t === 'msg' && m.d && typeof m.d === 'object') this.message(m.from, m.d);
  },

  addPlayer(info) {
    if (!info || !netInt(info.id, 1, 64) || info.id === this.id || this.players.has(info.id)) return null;
    const p = new RemotePlayer(info.id, info.look);
    this.players.set(p.id, p);
    this.render();
    return p;
  },

  message(from, d) {
    const p = this.players.get(from), fromHost = from === this.hostId;
    if (!p) return;
    if (d.k === 'state') { const s = this.cleanState(d); if (s) p.state = s; }
    else if (d.k === 'say') {
      const now = performance.now();
      if (!this.active() || !netInt(d.n, 0, QUICK_MESSAGES.length - 1) || now - p.lastSay < 500) return;
      p.lastSay = now;
      p.say(d.n);
      this.feed(`${p.name}: ${QUICK_MESSAGES[d.n]}`);
    } else if (d.k === 'want' && this.role === 'host') this.guestChanges(p, d);
    else if (!fromHost || this.role === 'host') return; // only the host sends the rest
    else if (d.k === 'world' && this.role === 'joining') this.worldPart(d);
    else if (d.k === 'toobig' && this.role === 'joining') this.end("Your friend's world is too big to share.");
    else if (d.k === 'edits' && this.role === 'guest') {
      for (const c of this.cleanChanges(d)) this.applyChange(c);
    } else if (d.k === 'time' && this.role === 'guest') this.setTime(d);
  },

  // ---------- The world ----------

  // Host: send a new player the whole world. Changes made after this follow on the same connection, in order.
  sendWorld(to) {
    G.realmEdits[G.realm] = G.world.edits;
    const edits = {};
    for (const r of Object.keys(G.realmEdits)) if (netHas(REALMS, r)) edits[r] = serializeEditMap(G.realmEdits[r]);
    const text = JSON.stringify({ id: G.meta.id, name: G.meta.name, seed: G.meta.seed, edits, t: G.time, m: currentTimeMode() });
    const n = Math.ceil(text.length / NET_PART);
    if (n > NET_PARTS) {
      this.send({ t: 'to', to, d: { k: 'toobig' } });
      this.feed('This world is too big to share');
      return;
    }
    for (let i = 0; i < n; i++) this.send({ t: 'to', to, d: { k: 'world', i, n, s: text.slice(i * NET_PART, (i + 1) * NET_PART) } });
  },

  // Guest: collect the world, then start playing in it
  worldPart(d) {
    if (!netInt(d.n, 1, NET_PARTS) || d.i !== this.parts.length || d.i >= d.n || typeof d.s !== 'string' || d.s.length > NET_PART) return;
    this.parts.push(d.s);
    $('#loadbar').style.width = Math.round(this.parts.length / d.n * 100) + '%';
    if (this.parts.length < d.n) return;
    let w = null;
    try { w = this.cleanWorld(JSON.parse(this.parts.join(''))); } catch (e) { /* handled below */ }
    this.parts = [];
    if (!w) { this.end("Your friend's world couldn't be read. Make sure you both have the same version of the game."); return; }
    this.begin('guest');
    this.setTime(w);
    // Your own progress from last time, but always the host's blocks and time
    const own = Storage.loadGuest(w.id) || {};
    const meta = { id: 'guest', guestOf: w.id, name: w.name, seed: w.seed, seedText: String(w.seed), created: Date.now(), played: Date.now() };
    startWorld(meta, Object.assign({}, own, { v: 2, meta, edits: w.edits, time: w.t }));
  },

  cleanWorld(w) {
    if (!w || typeof w.id !== 'string' || !/^[a-z0-9_]{1,40}$/i.test(w.id) || !netInt(w.seed, 0, 4294967295) || !netNum(w.t, 0, 1)) return null;
    const edits = {};
    for (const r of Object.keys(w.edits && typeof w.edits === 'object' ? w.edits : {})) {
      if (!netHas(REALMS, r) || !w.edits[r] || typeof w.edits[r] !== 'object') continue;
      const chunks = edits[r] = {};
      for (const k of Object.keys(w.edits[r])) {
        const arr = w.edits[r][k], good = [];
        if (!/^\d{1,16}$/.test(k) || !Array.isArray(arr)) continue;
        for (let i = 0; i + 1 < arr.length; i += 2) if (netInt(arr[i], 0, CH * CH * WH - 1) && netInt(arr[i + 1], 0, 255)) good.push(arr[i], arr[i + 1]);
        chunks[k] = good;
      }
    }
    return { id: w.id, name: String(w.name || "A friend's world").slice(0, 32), seed: w.seed, edits, t: w.t % 1, m: w.m };
  },

  // ---------- Block changes ----------

  // Called after the player changes a block in their own game
  blockChanged(x, y, z, id) { if (this.active()) this.queue.push({ r: G.realm, x, y, z, id }); },

  // Send waiting changes in order. Each message holds changes from one realm.
  flush() {
    while (this.queue.length) {
      const r = this.queue[0].r, e = [];
      while (this.queue.length && this.queue[0].r === r && e.length < NET_BATCH * 4) {
        const c = this.queue.shift();
        e.push(c.x, c.y, c.z, c.id);
      }
      if (this.role === 'host') this.sendAll({ k: 'edits', r, e });
      else if (this.role === 'guest') this.send({ t: 'to', d: { k: 'want', r, e } });
    }
  },

  cleanChanges(d) {
    if (!netHas(REALMS, d.r) || !Array.isArray(d.e) || d.e.length > NET_BATCH * 4) return [];
    const out = [];
    for (let i = 0; i + 3 < d.e.length; i += 4) {
      const [x, y, z, id] = d.e.slice(i, i + 4);
      const block = netInt(id, 0, 255) && (id === 0 || (BLOCKS[id] && !BLOCKS[id].item && (BLOCKS[id].inInventory || PORTAL[id] || LIQUID[id])));
      if (block && netInt(x, -NET_REACH, NET_REACH) && netInt(z, -NET_REACH, NET_REACH) && netInt(y, 1, WH - 1)) out.push({ r: d.r, x, y, z, id });
    }
    return out;
  },

  // Host: check a guest's changes, make them, and pass them on straight away (even from a background tab)
  guestChanges(p, d) {
    const now = performance.now();
    p.changes = Math.min(NET_BATCH * 5, p.changes + (now - p.changesAt) / 1000 * 60);
    p.changesAt = now;
    for (const c of this.cleanChanges(d)) {
      if (p.changes < 1) break;
      p.changes--;
      const cur = c.r === G.realm ? G.world.getBlock(c.x, c.y, c.z) : 0;
      if (cur && BLOCKS[cur] && !BLOCKS[cur].breakable && !LIQUID[cur]) continue;
      this.applyChange(c);
      this.queue.push(c);
    }
    this.flush();
    if (!this.saveTimer) this.saveTimer = setTimeout(() => { this.saveTimer = null; if (this.role === 'host') saveWorld(true); }, 5000);
  },

  applyChange({ r, x, y, z, id }) {
    const here = !!G.world && r === G.realm;
    if (here && G.world.getChunk(x >> 4, z >> 4)) {
      G.world.setBlock(x, y, z, id);
      // If someone builds where you're standing, step up onto it
      const p = G.player;
      if (SOLID[id] && p.intersectsBlock(x, y, z)) for (let i = 0; i < WH && p.collides(G.world); i++) p.pos.y = Math.floor(p.pos.y) + 1;
      return;
    }
    // Not loaded right now, so it's added to the saved changes and appears when that area loads
    const edits = here ? G.world.edits : G.realmEdits[r] || (G.realmEdits[r] = new Map());
    const key = ckey(x >> 4, z >> 4);
    if (!edits.has(key)) edits.set(key, new Map());
    edits.get(key).set((y * CH + (z & 15)) * CH + (x & 15), id);
  },

  // Would a block here be inside another player?
  playerAt(x, y, z) {
    for (const p of this.players.values()) {
      const s = p.state;
      if (!s || s.r !== G.realm) continue;
      const [px, py, pz] = s.p;
      if (px + PW > x && px - PW < x + 1 && py + PH > y && py < y + 1 && pz + PW > z && pz - PW < z + 1) return true;
    }
    return false;
  },

  // ---------- Time of day ----------

  sendTime() { if (this.role === 'host') this.sendAll({ k: 'time', t: G.time, m: currentTimeMode() }); },

  setTime(d) {
    if (['cycle', 'day', 'night'].includes(d.m)) this.timeMode = d.m;
    if (!netNum(d.t, 0, 1)) return;
    const off = d.t - G.time;
    if (Math.abs(off - Math.round(off)) > 0.003) G.time = d.t % 1;
  },

  // ---------- Players ----------

  cleanState(d) {
    const p = d.p;
    if (!netHas(REALMS, d.r) || !Array.isArray(p) || !netNum(p[0], -NET_REACH, NET_REACH) || !netNum(p[1], -50, WH + 200) ||
      !netNum(p[2], -NET_REACH, NET_REACH) || !netNum(d.w, -1e6, 1e6)) return null;
    return { r: d.r, p: p.slice(0, 3), w: d.w, s: d.s ? 1 : 0 };
  },

  sendState() {
    if (!this.active() || !G.world || G.state === 'loading') return;
    const p = G.player, round = n => Math.round(n * 100) / 100;
    const d = { k: 'state', r: G.realm, p: [round(p.pos.x), round(p.pos.y), round(p.pos.z)], w: round(p.yaw % (Math.PI * 2)), s: p.skating ? 1 : 0 };
    const text = JSON.stringify(d);
    if (text === this.lastState) return; // nothing has changed
    this.lastState = text;
    this.sendAll(d);
  },

  // Friends you can take a taxi to
  friendsIn(realm) {
    return [...this.players.values()].filter(p => p.state && p.state.r === realm).map(p => ({ name: p.name, x: Math.floor(p.state.p[0]), z: Math.floor(p.state.p[2]) }));
  },

  // Every frame, in every game state
  frame(dt) {
    if (!this.active()) return;
    for (const p of this.players.values()) p.update(dt);
    this.stateT -= dt;
    if (this.stateT > 0) return;
    this.stateT = 0.1;
    this.flush();
    this.sendState();
  },

  // ---------- Quick messages ----------

  say(n) {
    this.setQuick(false);
    const now = performance.now();
    if (!this.active() || !QUICK_MESSAGES[n] || now - this.lastSay < 1000) return;
    this.lastSay = now;
    this.sendAll({ k: 'say', n });
    this.feed(`You: ${QUICK_MESSAGES[n]}`);
  },

  toggleQuick() {
    if (!this.active()) { toast('Quick messages are for playing with friends. Press Esc, then choose Play with friends.', 2800); return; }
    this.setQuick(!this.quickOpen);
  },

  setQuick(on) {
    this.quickOpen = on;
    $('#quickBox').classList.toggle('hidden', !on);
  },

  feed(text) {
    const line = document.createElement('div'), box = $('#netFeed');
    line.textContent = text;
    box.appendChild(line);
    while (box.childElementCount > 5) box.firstChild.remove();
    setTimeout(() => line.remove(), 8000);
  },

  // ---------- Menus ----------

  myLook() {
    if (!Array.isArray(G.settings.look)) { G.settings.look = randomLook(); Storage.saveSettings(G.settings); }
    return cleanLook(G.settings.look);
  },

  setLook(look) {
    if (this.role) return; // your look is fixed while you're connected
    G.settings.look = look;
    Storage.saveSettings(G.settings);
    this.render();
  },

  render() {
    const look = this.myLook(), on = this.active();
    document.querySelectorAll('.netName').forEach(el => { el.textContent = lookName(look); });
    document.querySelectorAll('.netSwatch').forEach(el => { el.style.background = coatCss(look); });
    const hud = $('#netHud');
    hud.classList.toggle('hidden', !on);
    if (on) hud.textContent = `👥 ${this.players.size + 1} playing · Y: messages`;
    $('#netOff').style.display = on ? 'none' : '';
    $('#netOn').style.display = on ? '' : 'none';
    $('#btnHost').disabled = this.role === 'connecting';
    $('#btnHost').textContent = this.role === 'connecting' ? 'Connecting… (this can take a minute)' : 'Open this world to friends';
    if (!on) return;
    const isHost = this.role === 'host';
    $('#netCode').textContent = this.code;
    $('#netLockRow').style.display = isHost ? '' : 'none';
    $('#netStop').textContent = isHost ? 'Stop playing with friends' : 'Leave and go to the title screen';
    const list = $('#netPlayers');
    list.innerHTML = '';
    const row = (name, coat, id) => {
      const el = document.createElement('div'), dot = document.createElement('span'), text = document.createElement('span');
      el.className = 'netPlayer';
      dot.className = 'netSwatch';
      dot.style.background = coat;
      text.textContent = name;
      el.append(dot, text);
      if (isHost && id) {
        const b = document.createElement('button');
        b.className = 'danger';
        b.textContent = 'Remove';
        b.onclick = () => { this.send({ t: 'kick', id }); $('#netLock').checked = true; };
        el.appendChild(b);
      }
      list.appendChild(el);
    };
    row(`${lookName(look)} (you${isHost ? ', host' : ''})`, coatCss(look), 0);
    for (const p of this.players.values()) row(p.name + (p.id === this.hostId ? ' (host)' : ''), coatCss(p.look), p.id);
  },

  bind() {
    window.addEventListener('pagehide', () => this.send({ t: 'leave' })); // closing the tab
    document.querySelectorAll('.netShuffle').forEach(b => { b.onclick = () => { const r = randomLook(); this.setLook([r[0], r[1], this.myLook()[2]]); }; });
    document.querySelectorAll('.netColor').forEach(b => { b.onclick = () => { const l = this.myLook(); this.setLook([l[0], l[1], (l[2] + 1) % NET_COATS.length]); }; });
    $('#btnJoin').onclick = () => this.join($('#joinCode').value);
    $('#joinCode').onkeydown = e => { if (e.key === 'Enter') this.join($('#joinCode').value); };
    $('#btnFriends').onclick = () => {
      G.state = 'friends-paused';
      $('#netStatus').textContent = /\/\/localhost[:/]/.test(NET_SERVER) && !this.role ? 'Test setup: this only works between windows on this computer until you add an online server (see README.md).' : '';
      this.render();
      showScreen('#friends');
    };
    $('#btnFriendsClose').onclick = () => openPause();
    $('#btnHost').onclick = () => { $('#netLock').checked = false; $('#netStatus').textContent = ''; this.host(); };
    $('#netStop').onclick = () => { if (this.role === 'guest') quitToTitle(); else this.end('Your world is no longer open to friends.'); };
    $('#netLock').onchange = e => this.send({ t: 'lock', on: e.target.checked });
    $('#netCopy').onclick = () => {
      if (!navigator.clipboard) { toast(`Room code: ${this.code}`, 3000); return; }
      navigator.clipboard.writeText(this.code).then(() => toast('Room code copied', 1500), () => toast(`Room code: ${this.code}`, 3000));
    };
    QUICK_MESSAGES.forEach((text, i) => {
      const b = document.createElement('button');
      b.textContent = `${i + 1}  ${text}`;
      b.onclick = () => { b.blur(); this.say(i); };
      $('#quickBox').appendChild(b);
    });
    this.render();
  },
};
