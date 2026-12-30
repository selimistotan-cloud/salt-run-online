// Salt Run online server: serves the game and relays player state between up to 4 players per room.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 10000;
const PUB = path.join(__dirname, 'public');
const MAX = 4;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (/^\/salt-?run\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/saltrun.html' + u.search }); return res.end(); }
  if (/^\/sabotage\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/sabotage.html' + u.search }); return res.end(); }
  if (/^\/kapow\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/kapow.html' + u.search }); return res.end(); }
  if (/^\/powder\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/powder.html' + u.search }); return res.end(); }
  if (/^\/(still|hold-?still)\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/still.html' + u.search }); return res.end(); }
  if (/^\/(earth|eat-?the-?earth)\/?$/i.test(u.pathname)) { res.writeHead(302, { location: '/games/earth.html' + u.search }); return res.end(); }
  const rel = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': /three\.\w+\.min\.js$/.test(file) ? 'public, max-age=604800' : 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const crew = require('./crew-server');
const kapow = require('./kapow-server');
const powder = require('./powder-server');
const krampus = require('./krampus-server');
const still = require('./still-server');
// route WebSocket upgrades: /ws for Salt Run, /ws-crew for Sabotage Station
server.on('upgrade', (req, socket, head) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  if (p === '/ws') wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  else if (p === '/ws-crew') crew.wss.handleUpgrade(req, socket, head, ws => crew.wss.emit('connection', ws, req));
  else if (p === '/ws-kapow') kapow.wss.handleUpgrade(req, socket, head, ws => kapow.wss.emit('connection', ws, req));
  else if (p === '/ws-powder') powder.wss.handleUpgrade(req, socket, head, ws => powder.wss.emit('connection', ws, req));
  else if (p === '/ws-krampus') krampus.wss.handleUpgrade(req, socket, head, ws => krampus.wss.emit('connection', ws, req));
  else if (p === '/ws-still') still.wss.handleUpgrade(req, socket, head, ws => still.wss.emit('connection', ws, req));
  else socket.destroy();
});
const rooms = new Map();
let nextId = 1;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const bcast = (room, o, except) => { const s = JSON.stringify(o); for (const p of room.players.values()) if (p.ws !== except && p.ws.readyState === 1) p.ws.send(s); };
const info = p => ({ id: p.id, name: p.name, slot: p.slot });
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16) || 'Player';
const num = v => (typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : 0);
const STATE_KEYS = ['x', 'y', 'a', 'f', 'st', 'md', 'mx', 'my', 'ma', 'mv', 'dn', 'b', 'c', 'w', 'n', 'ck', 'fk', 'ib', 'vt', 'wp', 'at'];

wss.on('connection', ws => {
  let me = null, room = null, budget = 0;
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.resetBudget = () => { budget = 0; };
  ws.on('message', raw => {
    if (++budget > 60) return; // drop floods
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'join' && !me) {
      let code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (m.quick) code = ([...rooms.values()].find(r => r.quick && r.players.size < MAX) || {}).code || '';
      if (code.length !== 4) code = newCode();
      let r = rooms.get(code);
      if (!r) { r = { code, players: new Map(), quick: !!m.quick }; rooms.set(code, r); }
      if (r.players.size >= MAX) return send(ws, { t: 'full', room: code });
      const used = new Set([...r.players.values()].map(p => p.slot));
      let slot = 0; while (used.has(slot)) slot++;
      me = { id: nextId++, name: cleanName(m.name), slot, ws, s: null };
      r.players.set(me.id, me); room = r;
      send(ws, { t: 'welcome', id: me.id, room: code, slot, now: Date.now(), players: [...r.players.values()].filter(p => p !== me).map(info) });
      bcast(r, { t: 'join', p: info(me) }, ws);
      console.log(`room ${code}: ${me.name} joined (${r.players.size}/${MAX})`);
      return;
    }
    if (!me) return;
    if (m.t === 's' && m.s && typeof m.s === 'object') {
      const s = {}; for (const k of STATE_KEYS) s[k] = num(m.s[k]); me.s = s;
    } else if (m.t === 'ev') {
      bcast(room, { t: 'ev', id: me.id, k: String(m.k || '').slice(0, 12), v: num(m.v), x: num(m.x), y: num(m.y), txt: String(m.txt || '').slice(0, 80) }, ws);
    } else if ((m.t === 'steal' || m.t === 'hit' || m.t === 'stolen' || m.t === 'zap') && room.players.has(m.to) && m.to !== me.id) {
      send(room.players.get(m.to).ws, { t: m.t, from: me.id, vx: num(m.vx), vy: num(m.vy), w: num(m.w) });
    } else if (m.t === 'shot') {
      // paintballs / salt cannon shots: everyone sees them, only the shooter decides hits
      bcast(room, { t: 'shot', id: me.id, x: num(m.x), y: num(m.y), vx: num(m.vx), vy: num(m.vy), w: num(m.w) }, ws);
    }
  });
  ws.on('close', () => {
    if (!me || !room) return;
    room.players.delete(me.id);
    bcast(room, { t: 'leave', id: me.id });
    console.log(`room ${room.code}: ${me.name} left (${room.players.size}/${MAX})`);
    if (!room.players.size) rooms.delete(room.code);
  });
  ws.on('error', () => {});
});

// relay everyone's latest state 12 times a second
setInterval(() => {
  for (const r of rooms.values()) {
    const list = [];
    for (const p of r.players.values()) if (p.s) list.push([p.id, p.s]);
    if (list.length) bcast(r, { t: 'snap', now: Date.now(), list });
  }
}, 1000 / 12);
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000);
// keep connections alive through proxies and drop dead ones
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
}, 25000);

server.listen(PORT, () => console.log(`Salt Run server listening on ${PORT}`));
