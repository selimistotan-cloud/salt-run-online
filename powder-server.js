// Powder Panic online rooms: up to 6 riders race the same hill. Each rider's own device moves them and
// reports in; one rider's device (the pilot) also moves the bots that fill empty places. The server keeps
// the rooms, starts everyone together, passes positions on and records the finishing order.
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
const rooms = new Map();
const MAX = 6, MAX_ROOMS = 60, HOLD = 4000, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', BOTS = ['Pine', 'Drift', 'Cornice', 'Slush', 'Icicle'];
let nextId = 1;
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14) || 'Rider';
const int = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : a; };
const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-9999, Math.min(9999, Math.round(v * 1000) / 1000)) : 0);
const send = (ws, o) => { if (ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const cast = (r, o) => { const s = JSON.stringify(o); for (const p of r.players) send(p.ws, s); };
const lobby = r => cast(r, { t: 'lobby', code: r.code, quick: r.quick, host: r.players[0] && r.players[0].id, busy: !!r.race, cd: Math.max(0, Math.ceil(r.cd)), players: r.players.map(p => ({ id: p.id, name: p.name, board: p.board })) });

function start(r) {
  if (r.race || !r.players.length) return;
  r.cd = 0;
  const slots = r.players.map(p => ({ id: p.id, name: p.name, board: p.board }));
  for (let i = 0; slots.length < MAX; i++) slots.push({ id: 0, name: BOTS[i], board: 0 });
  // shuffle the start line so the same rider is not always on the outside
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [slots[i], slots[j]] = [slots[j], slots[i]]; }
  r.race = { slots, last: slots.map(() => null), order: [], pilot: r.players[0].id, at: Date.now() + HOLD, stop: 0 };
  for (const p of r.players) { p.slot = slots.findIndex(s => s.id === p.id); p.seen = r.race.at; }
  const seed = Math.random() * 1e6 | 0;
  for (const p of r.players) send(p.ws, { t: 'start', seed, you: p.slot, hold: HOLD / 1000, pilot: r.race.pilot, slots });
}
function check(r) { // a race ends when every person has finished or left
  const q = r.race; if (!q) return;
  if (!q.slots.some((s, i) => s.id && !q.order.some(o => o[0] === i))) end(r);
}
function end(r) { r.race = null; for (const p of r.players) p.slot = -1; if (r.quick) r.cd = 15; cast(r, { t: 'end' }); lobby(r); }
function pilot(r, not) { const q = r.race, now = Date.now(), p = r.players.find(p => p.slot >= 0 && p.id !== not && now - p.seen < 1500); if (p && p.id !== q.pilot) { q.pilot = p.id; cast(r, { t: 'pilot', id: p.id }); } }
function leave(r, p) { // their rider carries on as a bot
  const q = r.race; if (!q || p.slot < 0) return;
  const i = p.slot, s = q.slots[i]; p.slot = -1; if (!q.order.some(o => o[0] === i)) { s.id = 0; cast(r, { t: 'bot', slot: i }); }
  if (q.pilot === p.id) pilot(r, p.id); check(r);
}

wss.on('connection', ws => {
  let me = null, room = null, budget = 0, seen = Date.now(); ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; }); ws.on('error', () => {});
  ws.resetBudget = () => { budget = 0; if (Date.now() - seen > 8 * 60000) ws.close(); };
  ws.on('message', raw => {
    if (++budget > 40) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; seen = Date.now();
    if (m.t === 'join' && !me) {
      const code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); let r;
      if (m.quick) r = [...rooms.values()].find(q => q.quick && q.players.length < MAX && !q.race) || [...rooms.values()].find(q => q.quick && q.players.length < MAX);
      else if (code) { r = rooms.get(code); if (!r) return send(ws, { t: 'err', m: 'No room with that code. Check the letters and try again.' }); }
      if (!r) { if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', m: 'The hill is full right now. Try again in a few minutes.' }); r = { code: newCode(), players: [], quick: !!m.quick, race: null, cd: m.quick ? 15 : 0 }; rooms.set(r.code, r); }
      if (r.players.length >= MAX) return send(ws, { t: 'err', m: 'That room is full (6 riders).' });
      me = { id: nextId++, name: cleanName(m.name), board: int(m.board, 0, 3), ws, slot: -1, seen: 0 }; r.players.push(me); room = r;
      send(ws, { t: 'hi', id: me.id }); return lobby(r);
    }
    if (!me) return; const q = room.race;
    if (m.t === 's' && q && me.slot >= 0 && Array.isArray(m.l)) {
      me.seen = Date.now();
      for (const a of m.l.slice(0, MAX)) { if (!Array.isArray(a)) continue; const i = int(a[0], 0, MAX - 1); if (i === me.slot || (!q.slots[i].id && q.pilot === me.id)) q.last[i] = [i, ...Array.from({ length: 10 }, (_, k) => num(a[k + 1]))]; }
    } else if (m.t === 'fin' && q && me.slot >= 0) {
      const i = int(m.slot, 0, MAX - 1); if (!(i === me.slot || (!q.slots[i].id && q.pilot === me.id)) || q.order.some(o => o[0] === i) || Date.now() - q.at < 25000) return;
      q.order.push([i, num(m.time)]); cast(room, { t: 'fin', order: q.order }); if (q.slots[i].id && !q.stop) q.stop = Date.now() + 45000; check(room);
    } else if (m.t === 'out') { leave(room, me); lobby(room); }
    else if (m.t === 'board') { me.board = int(m.board, 0, 3); lobby(room); }
    else if (m.t === 'go' && !q && (room.quick || room.players[0] === me)) start(room);
  });
  ws.on('close', () => {
    if (!room) return; room.players = room.players.filter(p => p !== me); leave(room, me);
    if (!room.players.length) rooms.delete(room.code); else lobby(room);
  });
});
// pass everyone's latest position on, and hand the bots over if their pilot goes quiet
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) { const q = r.race; if (!q) continue;
  const l = q.last.filter(Boolean); if (l.length) cast(r, { t: 'p', l }); q.last.fill(null);
  const p = r.players.find(p => p.id === q.pilot); if (now > q.at + 1500 && (!p || now - p.seen > 2500)) pilot(r, q.pilot);
  if ((q.stop && now > q.stop) || now > q.at + 300000) end(r); } }, 1000 / 14).unref();
setInterval(() => { for (const r of rooms.values()) if (r.cd > 0 && !r.race) { r.cd -= 1; if (r.cd <= 0) start(r); else lobby(r); } }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 25000).unref();
module.exports = { wss };
