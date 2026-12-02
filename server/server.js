'use strict';
// Elf Realms multiplayer server. It passes messages between the players in a room and stores nothing.
// The host's game owns the world; this server only decides who may send what to whom.
//
//   npm install && npm start        (PORT sets the port, 8787 by default)

const http = require('http');
const { randomInt } = require('crypto');
const { WebSocketServer } = require('ws');

const VERSION = 2;              // must match NET_VERSION in js/net.js
const MAX_PLAYERS = 8;
const MAX_ROOMS = 200;
const MAX_CONNECTIONS = 1000;
const MAX_MESSAGE = 128 * 1024; // bytes
const MAX_WAITING = 8 * 1024 * 1024; // drop a player whose connection can't keep up
const MAX_BAD_CODES = 5;
const JOIN_SECONDS = 15;        // time to host or join after connecting
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1, which are easy to mix up
const CODE_LENGTH = 6;

// What each kind of player may send to everyone else
const GUEST_KINDS = new Set(['state', 'say']);
const HOST_KINDS = new Set(['state', 'say', 'edits', 'time']);

const rooms = new Map(); // code -> { code, host, locked, players: Map(id -> ws) }

function makeCode() {
  for (;;) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
}

function sendText(ws, text) {
  if (ws.readyState !== ws.OPEN) return;
  if (ws.bufferedAmount > MAX_WAITING) { ws.terminate(); return; }
  ws.send(text);
}
const send = (ws, msg) => sendText(ws, JSON.stringify(msg));

function broadcast(room, msg, except) {
  const text = JSON.stringify(msg);
  for (const ws of room.players.values()) if (ws !== except) sendText(ws, text);
}

function refuse(ws, reason) {
  ws.done = true; // ignore anything else it sends while closing
  send(ws, { t: 'error', reason });
  ws.close();
}

// A player's look is three small numbers that index lists in the game, so no typed text is ever passed on
function cleanLook(look) {
  if (!Array.isArray(look) || look.length !== 3) return null;
  return look.every(n => Number.isInteger(n) && n >= 0 && n < 64) ? look : null;
}

const describe = ws => ({ id: ws.id, look: ws.look });

function enterRoom(ws, room, look) {
  ws.room = room;
  ws.look = look;
  ws.id = 1;
  while (room.players.has(ws.id)) ws.id++;
  room.players.set(ws.id, ws);
  clearTimeout(ws.joinTimer);
}

function leaveRoom(ws) {
  const room = ws.room;
  if (!room) return;
  ws.room = null;
  room.players.delete(ws.id);
  if (room.host !== ws) { broadcast(room, { t: 'left', id: ws.id }); return; }
  // Without the host there's no world, so the room closes
  rooms.delete(room.code);
  for (const other of room.players.values()) { other.room = null; refuse(other, 'host-left'); }
}

function start(ws, m) {
  const look = cleanLook(m.look);
  if (m.v !== VERSION) { refuse(ws, 'version'); return; }
  if (!look) { refuse(ws, 'bad'); return; }
  if (m.t === 'host') {
    if (rooms.size >= MAX_ROOMS) { refuse(ws, 'busy'); return; }
    const room = { code: makeCode(), host: ws, locked: false, players: new Map() };
    rooms.set(room.code, room);
    enterRoom(ws, room, look);
    send(ws, { t: 'hosted', code: room.code, id: ws.id });
  } else if (m.t === 'join') {
    const room = typeof m.code === 'string' ? rooms.get(m.code) : null;
    if (!room) {
      if (++ws.badCodes >= MAX_BAD_CODES) refuse(ws, 'code'); else send(ws, { t: 'error', reason: 'code' });
      return;
    }
    if (room.locked) { refuse(ws, 'locked'); return; }
    if (room.players.size >= MAX_PLAYERS) { refuse(ws, 'full'); return; }
    const others = [...room.players.values()].map(describe);
    enterRoom(ws, room, look);
    send(ws, { t: 'joined', id: ws.id, host: room.host.id, players: others });
    broadcast(room, { t: 'enter', player: describe(ws) }, ws); // the host answers this by sending the world
  } else refuse(ws, 'bad');
}

function handle(ws, m) {
  // Players say when they're leaving, because a host's proxy can take 10 seconds or more to pass on a closed connection
  if (m.t === 'leave') {
    ws.done = true;
    leaveRoom(ws);
    ws.close();
    return;
  }
  if (!ws.room) { start(ws, m); return; }
  const room = ws.room, isHost = room.host === ws;
  if (m.t === 'all') {
    if (!m.d || !(isHost ? HOST_KINDS : GUEST_KINDS).has(m.d.k)) return;
    broadcast(room, { t: 'msg', from: ws.id, d: m.d }, ws);
  } else if (m.t === 'to') {
    // The host may message any one player. Everyone else may only message the host.
    const target = isHost ? room.players.get(m.to) : room.host;
    if (target && target !== ws && m.d && typeof m.d === 'object') send(target, { t: 'msg', from: ws.id, d: m.d });
  } else if (isHost && m.t === 'lock') room.locked = m.on === true;
  else if (isHost && m.t === 'kick') {
    const target = room.players.get(m.id);
    if (target && target !== ws) {
      room.locked = true; // so they can't come straight back with the same code
      refuse(target, 'removed');
      leaveRoom(target);
    }
  }
}

// Each connection has an allowance that refills over time. Going over it ends the connection.
function allowed(ws, bytes) {
  const now = Date.now(), dt = (now - ws.lastCheck) / 1000;
  ws.lastCheck = now;
  ws.msgs = Math.min(300, ws.msgs + dt * 80) - 1;
  ws.bytes = Math.min(ws.byteCap, ws.bytes + dt * 256 * 1024) - bytes;
  return ws.msgs > 0 && ws.bytes > 0;
}

function createServer() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Elf Realms multiplayer server is running.\n');
  });
  const wss = new WebSocketServer({ server, maxPayload: MAX_MESSAGE });

  wss.on('connection', ws => {
    ws.on('error', () => {}); // 'close' always follows
    if (wss.clients.size > MAX_CONNECTIONS) { refuse(ws, 'busy'); return; }
    Object.assign(ws, { room: null, id: 0, look: null, badCodes: 0, alive: true, lastCheck: Date.now(), msgs: 300, byteCap: 1024 * 1024, bytes: 1024 * 1024 });
    ws.joinTimer = setTimeout(() => { if (!ws.room) ws.close(); }, JOIN_SECONDS * 1000);
    ws.on('pong', () => { ws.alive = true; });
    ws.on('close', () => { clearTimeout(ws.joinTimer); leaveRoom(ws); });
    ws.on('message', (data, isBinary) => {
      if (ws.done) return;
      // Hosts send the whole world to each new player, so they get a bigger allowance
      if (ws.room && ws.room.host === ws && ws.byteCap < 32 * 1024 * 1024) ws.byteCap = ws.bytes = 32 * 1024 * 1024;
      if (isBinary || !allowed(ws, data.length)) { ws.terminate(); return; }
      let m;
      try { m = JSON.parse(data); } catch (e) { ws.terminate(); return; }
      if (!m || typeof m !== 'object') { ws.terminate(); return; }
      handle(ws, m);
    });
  });

  // Find connections that dropped without saying so
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 30000);
  server.on('close', () => clearInterval(timer));
  server.wss = wss;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 8787;
  createServer().listen(port, () => console.log(`Elf Realms multiplayer server: port ${port}`));
}

module.exports = { createServer, rooms, VERSION, MAX_PLAYERS };
