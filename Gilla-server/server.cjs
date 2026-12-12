const http = require('node:http');
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

const room = (process.env.ROOM_CODE || '').trim().toUpperCase();
if (!/^[A-Z0-9]{6,8}$/.test(room)) throw Error('Set ROOM_CODE to 6–8 letters and digits.');
const origins = new Set((process.env.ALLOWED_ORIGINS || 'https://cdn.jsdelivr.net,https://111bbbccc.github.io').split(',').map(value => value.trim()));
const max = 10;
const peers = new Map();
const doors = {};
let nextId = 1;
const ownerCode = process.env.OWNER_CODE || '';
const ownerSecret = process.env.OWNER_SECRET || randomBytes(32).toString('hex');
let lastOwnerAttempt = 0;
function ownerSignature(device) {
  return createHmac('sha256', ownerSecret).update('gilla-owner:' + device).digest('hex');
}
function equal(a, b) {
  return typeof a === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

const httpServer = http.createServer((req, res) => {
  if (!['/', '/healthz'].includes(req.url)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Gilla friends server\n');
});
const sockets = new WebSocketServer({ noServer: true, maxPayload: 16_384 });
httpServer.on('upgrade', (req, socket, head) => {
  if (req.url?.split('?')[0] !== '/ws' || !origins.has(req.headers.origin) || sockets.clients.size >= 40) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    return;
  }
  sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws, req));
});

function send(ws, message) {
  if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 131_072) ws.send(JSON.stringify(message));
}
function broadcast(message, except) {
  for (const peer of peers.values()) if (peer !== except) send(peer.ws, message);
}
function publicProfile(peer) {
  return { id: peer.id, name: peer.name, color: peer.color, muted: peer.muted, title: peer.owner ? 'OWNER' : '' };
}
function setProfile(peer, message) {
  if (typeof message.name === 'string') peer.name = message.name.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 20) || peer.name;
  if (/^#[\da-f]{6}$/i.test(message.color)) peer.color = message.color;
}
function validPose(pose) {
  return Array.isArray(pose) && pose.length === 7 && pose.every(n => Number.isFinite(n) && Math.abs(n) <= 10_000);
}
function leave(peer) {
  if (peers.delete(peer.id)) broadcast({ t: 'leave', id: peer.id });
  if (!peers.size) for (const key of Object.keys(doors)) delete doors[key];
}
function join(peer, code) {
  if (typeof code !== 'string' || code.trim().toUpperCase() !== room) {
    if (peers.has(peer.id)) {
      leave(peer);
      send(peer.ws, { t: 'welcome', id: peer.id, room: '', peers: [] });
    }
    send(peer.ws, { t: 'error', msg: 'ENTER THE FRIENDS ROOM CODE' });
    return;
  }
  const alreadyJoined = peers.has(peer.id);
  if (!alreadyJoined && peers.size >= max) return send(peer.ws, { t: 'error', msg: 'ROOM FULL' });
  const others = [...peers.values()].filter(other => other !== peer);
  peers.set(peer.id, peer);
  send(peer.ws, { t: 'welcome', id: peer.id, room, isPublic: false, peers: others.map(publicProfile) });
  for (const [i, open] of Object.entries(doors)) send(peer.ws, { t: 'door', i: Number(i), open });
  broadcast({ t: alreadyJoined ? 'profile' : 'join', ...publicProfile(peer) }, peer);
}

sockets.on('connection', (ws, req) => {
  const device = new URL(req.url, 'http://localhost').searchParams.get('d') || '';
  const peer = { ws, id: nextId++, name: 'APE', color: '#aa7744', muted: true };
  let windowStart = Date.now(), count = 0, lastState = 0, alive = true;
  ws.on('pong', () => { alive = true; });
  const heartbeat = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }, 25_000);
  ws.on('error', () => {});
  ws.on('close', () => { clearInterval(heartbeat); leave(peer); });
  ws.on('message', (data, binary) => {
    if (binary) return;
    const now = Date.now();
    if (now - windowStart >= 1000) { windowStart = now; count = 0; }
    if (++count > 100) return ws.close(1008, 'Message rate exceeded');
    let message;
    try { message = JSON.parse(data.toString()); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (message.t === 'ownerRelease') {
      peer.owner = false;
      if (peers.has(peer.id)) broadcast({ t: 'profile', ...publicProfile(peer) }, peer);
      return send(ws, { t: 'friendsOwner', ok: false });
    }
    if (message.t === 'ownerAuth' || message.t === 'ownerClaim') {
      if (!/^[0-9a-f]{32}$/.test(device)) return send(ws, { t: 'friendsOwner', ok: false });
      const signature = ownerSignature(device);
      if (message.t === 'ownerAuth') {
        peer.owner = equal(message.token, signature);
        if (peers.has(peer.id)) broadcast({ t: 'profile', ...publicProfile(peer) }, peer);
        return send(ws, { t: 'friendsOwner', ok: peer.owner });
      }
      if (now - lastOwnerAttempt < 5000) return send(ws, { t: 'friendsOwner', ok: false, reason: 'Wait five seconds before trying again.' });
      lastOwnerAttempt = now;
      if (!ownerCode || !equal(message.code, ownerCode)) return send(ws, { t: 'friendsOwner', ok: false, reason: 'Code rejected or owner claims are disabled.' });
      return send(ws, { t: 'friendsOwner', ok: true, token: signature });
    }
    if (message.t === 'hello') { setProfile(peer, message); return join(peer, message.room); }
    if (message.t === 'room') return join(peer, message.room);
    if (message.t === 'ping') return send(ws, { t: 'pong', online: peers.size, rooms: peers.has(peer.id) ? [[room, peers.size]] : [], max });
    if (!peers.has(peer.id)) return;
    switch (message.t) {
      case 'state': {
        const s = message.s;
        if (now - lastState < 30 || !s || ![s.h, s.l, s.r].every(validPose)) return;
        lastState = now;
        broadcast({ t: 'state', id: peer.id, s: { h: s.h, l: s.l, r: s.r } }, peer);
        break;
      }
      case 'profile':
        setProfile(peer, message);
        broadcast({ t: 'profile', ...publicProfile(peer) }, peer);
        break;
      case 'mute':
        peer.muted = message.muted !== false;
        broadcast({ t: 'mute', id: peer.id, muted: peer.muted }, peer);
        break;
      case 'door':
        if (!Number.isInteger(message.i) || message.i < 0 || message.i > 1024 || typeof message.open !== 'boolean') return;
        doors[message.i] = message.open;
        broadcast({ t: 'door', i: message.i, open: message.open }, peer);
        break;
      case 'rtc': {
        const target = peers.get(message.to);
        const data = message.data;
        if (target && target !== peer && data && typeof data === 'object' && (data.candidate || data.description)) {
          send(target.ws, { t: 'rtc', from: peer.id, data });
        }
        break;
      }
    }
  });
});

httpServer.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => {
  console.log('Gilla friends server listening on port', httpServer.address().port);
});
