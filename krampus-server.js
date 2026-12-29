// Krampus Lane lobbies: up to 4 players share one night. One player's device (the host) runs Krampus and the
// night; the server keeps the rooms, passes messages on, and hands the host job to someone else if they leave.
// Rooms are found by code only, and names come from a fixed list, so no player-written text ever passes through.
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ noServer: true, maxPayload: 6144 });
const rooms = new Map(), MAX = 4, MAX_ROOMS = 80, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', NAMES = 12, COLS = 6;
let nextId = 1;
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const int = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : a; };
const send = (ws, s) => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(typeof s === 'string' ? s : JSON.stringify(s)); };
const cast = (r, o, not) => { const s = JSON.stringify(o); for (const p of r.players) if (p !== not) send(p.ws, s); };
const lobby = r => cast(r, { t: 'lobby', code: r.code, host: r.host, players: r.players.map(p => ({ id: p.id, slot: p.slot, nm: p.nm, col: p.col, kid: p.kid })) });
// only numbers, booleans, null and short machine strings, nested a little: never a sentence
const clean = (v, d = 0) => { if (typeof v === 'number') return Number.isFinite(v) ? Math.round(Math.max(-1e7, Math.min(1e7, v)) * 1000) / 1000 : 0; if (typeof v === 'boolean') return v; if (typeof v === 'string') return /^[a-z01]{1,128}$/.test(v) ? v : ''; if (d > 4 || !v || typeof v !== 'object') return null; if (Array.isArray(v)) return v.slice(0, 80).map(x => clean(x, d + 1)); const o = {}; for (const k of Object.keys(v).slice(0, 40)) if (/^[A-Za-z0-9]{1,8}$/.test(k)) o[k] = clean(v[k], d + 1); return o; };

wss.on('connection', ws => {
  let me = null, room = null, budget = 0, seen = Date.now(); ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; }); ws.on('error', () => {});
  ws.resetBudget = () => { budget = 0; if (Date.now() - seen > 5 * 60000) ws.close(); };
  ws.on('message', raw => {
    if (++budget > 90) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; seen = Date.now();
    if (m.t === 'join' && !me) {
      const code = String(m.code || '').toUpperCase(); let r;
      if (!code) { if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'no', why: 'busy' }); r = { code: newCode(), players: [], host: 0 }; rooms.set(r.code, r); }
      else { r = rooms.get(code); if (!r) return send(ws, { t: 'no', why: 'none' }); if (r.players.length >= MAX) return send(ws, { t: 'no', why: 'full' }); }
      let slot = 0; while (r.players.some(p => p.slot === slot)) slot++;
      let nm = int(m.nm, 0, NAMES - 1), col = int(m.col, 0, COLS - 1); while (r.players.some(p => p.nm === nm)) nm = (nm + 1) % NAMES; while (r.players.some(p => p.col === col)) col = (col + 1) % COLS;
      me = { id: nextId++, ws, slot, nm, col, kid: r.players.length > 0 }; room = r; r.players.push(me); if (!r.host) r.host = me.id;
      send(ws, { t: 'in', id: me.id, code: r.code }); lobby(r); return;
    }
    if (!me) return;
    if (m.t === 's') cast(room, { t: 's', id: me.id, s: clean(m.s) }, me);
    else if (m.t === 'w' && room.host === me.id) cast(room, { t: 'w', w: clean(m.w) }, me);
    else if (m.t === 'e') { const o = { t: 'e', id: me.id, e: clean(m.e) }; if (m.to) { const p = room.players.find(p => p.id === m.to); if (p && p !== me) send(p.ws, o); } else cast(room, o, me); }
  });
  ws.on('close', () => {
    if (!room) return; room.players = room.players.filter(p => p !== me);
    if (!room.players.length) return rooms.delete(room.code);
    if (room.host === me.id) room.host = room.players[0].id; lobby(room);
  });
});
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 20000).unref();
module.exports = { wss };
