const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

const room = (process.env.ROOM_CODE || '').trim().toUpperCase();
if (!/^[A-Z0-9]{6,8}$/.test(room)) throw Error('Set ROOM_CODE to 6–8 letters and digits.');
const origins = new Set((process.env.ALLOWED_ORIGINS || 'https://cdn.jsdelivr.net,https://111bbbccc.github.io').split(',').map(value => value.trim()));
const max = 10;
const peers = new Map();
const monster = {
  phase: 0, round: 0, map: -1, deadline: 0, monster: 0, winner: 0,
  votesBy: new Map(), players: {}, turns: [], held: null
};
const bots = new Map();
let nextBotId = -1;
const roles = new Set(['MOD', 'VIP', 'BUILDER', '']);
const reasons = ['Harassment', 'Cheating', 'Spamming', 'Inappropriate language', 'Disrupting the room'];
const statePath = path.resolve(process.env.MODERATION_FILE || '.friends-state.json');
function loadModeration() {
  try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}
const moderation = loadModeration();
const bans = new Map(Object.entries(moderation.bans || {}));
const playerRoles = new Map(Object.entries(moderation.roles || {}));
function saveModeration() {
  const now = Date.now();
  for (const [device, ban] of bans) if (ban.until !== null && ban.until <= now) bans.delete(device);
  fs.writeFileSync(statePath + '.tmp', JSON.stringify({ bans: Object.fromEntries(bans), roles: Object.fromEntries(playerRoles) }), { mode: 0o600 });
  fs.renameSync(statePath + '.tmp', statePath);
}
function activeBan(device) {
  const ban = bans.get(device);
  return ban && (ban.until === null || ban.until > Date.now()) ? ban : null;
}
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
function monsterLobby() {
  return [...peers.values()].filter(peer => peer.area === 'monster');
}
function monsterCounts() {
  const counts = [0, 0, 0];
  for (const map of monster.votesBy.values()) counts[map]++;
  return counts;
}
function monsterSnapshot(now = Date.now()) {
  const who = monsterLobby().map(peer => peer.id);
  const left = Math.max(0, monster.deadline - now);
  return {
    t: 'mode', m: 'monster', phase: monster.phase, map: monster.map, round: monster.round,
    monster: monster.monster, winner: monster.winner, who, enough: who.length >= 2,
    votes: monsterCounts(), votesBy: Object.fromEntries(monster.votesBy),
    players: monster.players, turns: monster.turns,
    voteLeft: monster.phase === 0 ? left : 0,
    huntLeft: monster.phase === 1 ? left : 0,
    overLeft: monster.phase === 2 ? left : 0
  };
}
function finishMonster(winner) {
  monster.held = null;
  monster.phase = 2;
  monster.winner = winner;
  monster.deadline = Date.now() + 6500;
}
function updateMonster() {
  const now = Date.now();
  const lobby = monsterLobby();
  if (monster.phase === 0) {
    if (lobby.length < 2 || !monster.votesBy.size) {
      monster.deadline = 0;
    } else if (!monster.deadline) {
      monster.deadline = now + 20_000;
    } else if (monster.deadline <= now) {
      const counts = monsterCounts();
      const available = lobby.filter(peer => !monster.turns.includes(peer.id));
      if (!available.length) monster.turns = [];
      const next = (available.length ? available : lobby)[0].id;
      monster.turns.push(next);
      monster.monster = next;
      monster.players = Object.fromEntries(lobby.map(peer => [peer.id, peer.id === next ? 3 : 1]));
      monster.map = counts.indexOf(Math.max(...counts));
      monster.phase = 1;
      monster.round++;
      monster.winner = 0;
      monster.deadline = now + 180_000;
    }
  } else if (monster.phase === 1) {
    if (monster.held && (!peers.has(monster.held.id) || now >= monster.held.until)) {
      broadcast({ t: 'drop', id: monster.held.id, by: monster.monster, v: null });
      monster.held = null;
    }
    if (!peers.has(monster.monster) || now >= monster.deadline) finishMonster(2);
    else if (!Object.values(monster.players).includes(1)) finishMonster(1);
  } else if (monster.deadline <= now) {
    Object.assign(monster, { phase: 0, map: -1, deadline: 0, monster: 0, winner: 0, players: {} });
    monster.votesBy.clear();
  }
  broadcast(monsterSnapshot(now));
}
function setArea(peer, area) {
  if (!['base', 'monster', 'splash', 'traitor'].includes(area) || area === peer.area) return;
  if (peer.area === 'monster') {
    monster.votesBy.delete(peer.id);
    if (monster.phase === 1 && monster.players[peer.id] === 1) monster.players[peer.id] = 2;
    if (monster.phase === 1 && monster.monster === peer.id) finishMonster(2);
  }
  peer.area = area;
  updateMonster();
}
function monsterAction(peer, message, now) {
  if (monster.phase !== 1 || monster.monster !== peer.id || peer.area !== 'monster') return;
  const target = peers.get(message.id);
  if (monster.players[message.id] !== 1 || !target?.pose || !peer.pose) return;
  const p = peer.pose.h;
  const q = target.pose.h;
  const distance = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const held = monster.held?.id === target.id;
  const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite) ?
    value.map(number => Math.max(-20, Math.min(20, number))) : null;
  const by = peer.id;
  const id = target.id;
  if (message.t === 'grab' && !monster.held && distance <= 3) {
    monster.held = { id, until: now + 8000 };
    broadcast({ t: 'grab', id, by, h: message.h === 0 ? 0 : 1 });
  } else if (message.t === 'drop' && held) {
    monster.held = null;
    broadcast({ t: 'drop', id, by, v: vector(message.v) });
  } else if (message.t === 'hit' && distance <= 3 && now >= (target.nextHit || 0)) {
    target.nextHit = now + 600;
    broadcast({ t: 'hit', id, by, dmg: 40, v: vector(message.v) });
  } else if (message.t === 'rip' && held && distance <= 5) {
    monster.held = null;
    broadcast({ t: 'rip', id, by, n: vector(message.n) });
  }
}
function publicProfile(peer) {
  return {
    id: peer.id, name: peer.name, color: peer.color, muted: peer.muted,
    title: peer.owner ? 'OWNER' : playerRoles.get(peer.device) || '',
    bot: peer.bot === true, rgb: peer.rgb === true
  };
}
function listPlayers(peer) {
  send(peer.ws, {
    t: 'ownerRoster',
    players: [...peers.values()].filter(p => p !== peer && !p.owner && /^[0-9a-f]{32}$/.test(p.device)).map(publicProfile),
    banned: [...bans.values()].filter(b => activeBan(b.device)).map(({ id, name, until, reason }) => ({ id, name, until, reason })),
    bots: bots.size
  });
}
function removeBots(ownerId) {
  for (const [id, bot] of bots) {
    if (bot.ownerId !== ownerId) continue;
    bots.delete(id);
    broadcast({ t: 'leave', id });
  }
}
function blockPeer(peer, ban) {
  send(peer.ws, { t: 'friendsBan', reason: ban.reason, until: ban.until, duration: ban.duration });
  leave(peer);
  peer.ws.close(4000, 'Room ban');
}
function ownerAction(peer, message) {
  if (!peer.owner || !peers.has(peer.id)) return send(peer.ws, { t: 'ownerResult', text: 'Join the room as Owner first.' });
  const result = text => send(peer.ws, { t: 'ownerResult', text });
  if (message.t === 'ownerRoster') return listPlayers(peer);
  if (message.t === 'ownerStyle') {
    peer.rgb = message.rgb === true;
    broadcast({ t: 'profile', ...publicProfile(peer) });
    return;
  }
  if (message.t === 'ownerBots') {
    if (!Number.isInteger(message.count) || message.count < 0 || message.count > 6) return;
    if (message.count && !peer.pose) return result('Move in the room before spawning bots.');
    const available = 6 - [...bots.values()].filter(bot => bot.ownerId !== peer.id).length;
    if (message.count > available) return result('This room has a six-bot limit.');
    removeBots(peer.id);
    const name = typeof message.name === 'string' ? message.name.replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 12) : '';
    const movement = ['orbit', 'dance', 'line', 'still'].includes(message.movement) ? message.movement : 'orbit';
    const hands = ['rest', 'wave', 'fast', 'random'].includes(message.hands) ? message.hands : 'wave';
    const bounded = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
    const color = typeof message.color === 'string' && /^#[\da-f]{6}$/i.test(message.color) ? message.color : '#a16aff';
    for (let i = 0; i < message.count; i++) {
      const bot = { id: nextBotId--, name: (name || 'Orbit') + (message.count > 1 ? ' ' + (i + 1) : ''),
        color, rgb: message.rgb === true, muted: true, bot: true, movement, hands, index: i,
        speed: bounded(message.speed, 0.25, 4, 1), radius: bounded(message.radius, 1, 6, 2.6),
        ownerId: peer.id, angle: i * Math.PI * 2 / message.count };
      bots.set(bot.id, bot);
      broadcast({ t: 'join', ...publicProfile(bot) });
    }
    return result(message.count ? 'Bots spawned for the whole room.' : 'Your bots were removed.');
  }
  if (message.t === 'ownerUnban') {
    const ban = [...bans.values()].find(item => item.id === message.id && activeBan(item.device));
    if (!ban) return result('That ban has already ended.');
    bans.delete(ban.device);
    try { saveModeration(); } catch { bans.set(ban.device, ban); return result('Could not save the unban.'); }
    listPlayers(peer);
    return result(ban.name + ' can rejoin.');
  }
  const target = peers.get(message.id);
  if (!target || target === peer || target.owner || !/^[0-9a-f]{32}$/.test(target.device)) return result('Select a connected player.');
  if (message.t === 'ownerRole') {
    if (!roles.has(message.role)) return;
    const previous = playerRoles.get(target.device);
    if (message.role) playerRoles.set(target.device, message.role);
    else playerRoles.delete(target.device);
    try { saveModeration(); } catch {
      if (previous) playerRoles.set(target.device, previous); else playerRoles.delete(target.device);
      return result('Could not save the role.');
    }
    broadcast({ t: 'profile', ...publicProfile(target) });
    send(target.ws, { t: 'friendsRole', title: message.role });
    listPlayers(peer);
    return result(message.role ? target.name + ' now has the ' + message.role + ' tag.' : 'Role removed.');
  }
  if (message.t === 'ownerBan') {
    const { duration } = message;
    if (!reasons.includes(message.reason) ||
        (duration !== null && (!Number.isSafeInteger(duration) || duration < 1 || duration > 31_536_000))) return;
    const ban = { id: randomBytes(8).toString('hex'), device: target.device, name: target.name,
      reason: message.reason, duration, until: duration === null ? null : Date.now() + duration * 1000 };
    bans.set(target.device, ban);
    try { saveModeration(); } catch { bans.delete(target.device); return result('Could not save the ban.'); }
    for (const connected of [...peers.values()]) if (connected.device === target.device) blockPeer(connected, ban);
    listPlayers(peer);
    result('Ban applied to ' + target.name + '.');
  }
}
function setProfile(peer, message) {
  if (typeof message.name === 'string') peer.name = message.name.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 20) || peer.name;
  if (/^#[\da-f]{6}$/i.test(message.color)) peer.color = message.color;
}
function validPose(pose) {
  return Array.isArray(pose) && pose.length === 7 && pose.every(n => Number.isFinite(n) && Math.abs(n) <= 10_000);
}
function leave(peer) {
  if (peers.delete(peer.id)) {
    broadcast({ t: 'leave', id: peer.id });
    setArea(peer, 'base');
    monster.turns = monster.turns.filter(id => id !== peer.id);
  }
  if (peer.owner) removeBots(peer.id);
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
  const others = [...peers.values(), ...bots.values()].filter(other => other !== peer);
  peers.set(peer.id, peer);
  send(peer.ws, { t: 'welcome', id: peer.id, room, isPublic: false, peers: others.map(publicProfile) });
  send(peer.ws, monsterSnapshot());
  if (playerRoles.has(peer.device)) send(peer.ws, { t: 'friendsRole', title: playerRoles.get(peer.device) });
  for (const [i, open] of Object.entries(doors)) send(peer.ws, { t: 'door', i: Number(i), open });
  broadcast({ t: alreadyJoined ? 'profile' : 'join', ...publicProfile(peer) }, peer);
}

sockets.on('connection', (ws, req) => {
  const device = new URL(req.url, 'http://localhost').searchParams.get('d') || '';
  const peer = { ws, device, id: nextId++, name: 'APE', color: '#aa7744', muted: true, area: 'base' };
  const ban = activeBan(device);
  if (ban) return blockPeer(peer, ban);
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
    const ban = activeBan(device);
    if (ban) return blockPeer(peer, ban);
    if (['ownerRoster', 'ownerRole', 'ownerBan', 'ownerUnban', 'ownerBots', 'ownerStyle'].includes(message.t)) return ownerAction(peer, message);
    if (message.t === 'ownerRelease') {
      removeBots(peer.id);
      peer.owner = false;
      peer.rgb = false;
      if (peers.has(peer.id)) broadcast({ t: 'profile', ...publicProfile(peer) }, peer);
      return send(ws, { t: 'friendsOwner', ok: false });
    }
    if (message.t === 'ownerAuth' || message.t === 'ownerClaim') {
      if (!/^[0-9a-f]{32}$/.test(device)) return send(ws, { t: 'friendsOwner', ok: false });
      const signature = ownerSignature(device);
      if (message.t === 'ownerAuth') {
        peer.owner = equal(message.token, signature);
        if (!peer.owner) { removeBots(peer.id); peer.rgb = false; }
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
      case 'area':
        setArea(peer, message.a);
        break;
      case 'vote':
        if (message.m === 'monster' && monster.phase === 0 && peer.area === 'monster' &&
            Number.isInteger(message.map) && message.map >= 0 && message.map < 3) {
          monster.votesBy.set(peer.id, message.map);
          updateMonster();
        }
        break;
      case 'dead':
        if (monster.phase === 1 && monster.players[peer.id] === 1) {
          monster.players[peer.id] = 2;
          if (monster.held?.id === peer.id) monster.held = null;
          updateMonster();
        }
        break;
      case 'grab': case 'drop': case 'hit': case 'rip':
        monsterAction(peer, message, now);
        break;
      case 'state': {
        const s = message.s;
        if (now - lastState < 30 || !s || ![s.h, s.l, s.r].every(validPose)) return;
        lastState = now;
        peer.pose = { h: s.h, l: s.l, r: s.r };
        broadcast({ t: 'state', id: peer.id, s: peer.pose }, peer);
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
setInterval(() => { if (monster.deadline) updateMonster(); }, 500).unref();

// One shared pose source, with a small update budget for Chromebooks.
setInterval(() => {
  const time = Date.now() / 1000;
  for (const bot of bots.values()) {
    const center = peers.get(bot.ownerId)?.pose?.h;
    if (!center) continue;
    const live = time * bot.speed;
    const angle = (bot.movement === 'orbit' ? live * 0.8 : 0) + bot.angle;
    const dancing = bot.movement === 'dance' || bot.movement === 'orbit';
    const spaz = bot.hands === 'random';
    const jitter = live * 13 + bot.angle;
    const x = center[0] + (bot.movement === 'line' ? (bot.index - 2.5) * 1.1 : Math.sin(angle) * bot.radius)
      + (spaz ? Math.sin(jitter * 1.37) * .42 : 0);
    const y = center[1] + (dancing ? Math.sin(live * 4 + bot.angle) * 0.18 : 0)
      + (spaz ? Math.sin(jitter * 1.91) * .33 : 0);
    const z = center[2] + (bot.movement === 'line' ? -bot.radius : Math.cos(angle) * bot.radius)
      + (spaz ? Math.cos(jitter * 1.61) * .46 : 0);
    const yaw = angle + (spaz ? Math.sin(jitter * 1.41) * 1.2 : 0);
    const q = botRotation(yaw, spaz ? Math.cos(jitter * 1.11) * .95 : 0, spaz ? Math.sin(jitter * 1.73) * .85 : 0);
    const h = [x, y, z, ...q];
    const hand = side => {
      if (bot.hands === 'rest') return [x + side * .32, y - .44, z, ...q];
      const phase = live * (bot.hands === 'wave' ? 5 : 17) + bot.angle + side;
      if (bot.hands === 'random') {
        const handQ = botRotation(yaw + Math.sin(phase * 1.51) * 2, Math.cos(phase * 2.11), Math.sin(phase * 1.27));
        return [x + side * .34 + Math.sin(phase * 3.17) * .32, y - .2 + Math.cos(phase * 1.43) * .41,
          z + Math.sin(phase * 2.71) * .45, ...handQ];
      }
      return [x + side * (.35 + Math.cos(phase) * .12), y - .25 + Math.sin(phase) * .32, z, ...q];
    };
    const l = hand(-1), r = hand(1);
    broadcast({ t: 'state', id: bot.id, s: { h, l, r, z: spaz ? 1 + Math.sin(jitter * 1.19) * .16 : 1 } });
  }
}, 125).unref();

function botRotation(yaw, pitch, roll) {
  const [sx, sy, sz] = [Math.sin(pitch / 2), Math.sin(yaw / 2), Math.sin(roll / 2)];
  const [cx, cy, cz] = [Math.cos(pitch / 2), Math.cos(yaw / 2), Math.cos(roll / 2)];
  return [
    sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz,
    cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz
  ];
}

httpServer.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => {
  console.log('Gilla friends server listening on port', httpServer.address().port);
});
