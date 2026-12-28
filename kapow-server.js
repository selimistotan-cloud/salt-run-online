// Kapow Bazaar online rooms: the match runs here, so every player sees the same fight.
const { WebSocketServer } = require('ws');
const KB = require('./public/lib/kapow-core.js');

const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
const rooms = new Map();
const MAX = 6, MAX_ROOMS = 40, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
let nextId = 1;
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14) || 'Player';
const int = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : a; };
const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
const send = (ws, o) => { if (ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const cast = (r, o) => { const s = JSON.stringify(o); for (const p of r.players) send(p.ws, s); };

function lobby(r) {
  cast(r, { t: 'lobby', code: r.code, quick: r.quick, host: r.players[0] && r.players[0].id, map: r.map, busy: !!r.S, cd: r.cd > 0 ? Math.ceil(r.cd) : 0, players: r.players.map(p => ({ id: p.id, name: p.name, hero: p.hero, skin: p.skin, pw: p.pw, tm: p.tm })) });
}
function pickTeam(r) { const n = [0, 0]; for (const p of r.players) n[p.tm]++; return r.quick ? (n[0] <= n[1] ? 0 : 1) : (n[0] < 3 ? 0 : 1); }
function start(r) {
  if (r.S || !r.players.length) return;
  r.cd = 0; r.S = KB.create(r.map, r.players.map(p => ({ name: p.name, hero: p.hero, skin: p.skin, pw: p.pw, tm: KB.MAPS[r.map].mode === 'boss' ? 0 : p.tm, pid: p.id })), { level: 0 });
  const names = {}; for (const u of r.S.units) if (u.kind === 'hero') names[u.id] = { name: u.name, bot: u.bot };
  for (const p of r.players) { const u = r.S.units.find(q => q.pid === p.id); p.uid = u ? u.id : 0; send(p.ws, { t: 'start', map: r.map, you: p.uid, names, s: KB.snap(r.S) }); }
  r.n = 0; r.last = Date.now(); r.after = 0; r.S.ev.length = 0;
  clearInterval(r.loop); r.loop = setInterval(() => tick(r), 25);
}
function tick(r) {
  const S = r.S; if (!S) return; const now = Date.now(), dt = Math.min(.12, (now - r.last) / 1000); r.last = now;
  try { for (let left = dt; left > .001; left -= .04) KB.step(S, Math.min(.04, left)); }
  catch (e) { console.error('kapow room', r.code, e); return end(r); }
  if (++r.n % 2 === 0) { const s = KB.snap(S); if (S.ev.length) s.e = S.ev.splice(0); cast(r, { t: 's', s }); }
  if (S.over) {
    if (!r.after) { r.after = 1; cast(r, { t: 'end', win: S.over.win, score: S.score, time: S.t, rows: S.units.filter(u => u.kind === 'hero').map(u => ({ id: u.id, name: u.name, hero: u.hero, skin: u.skin, tm: u.tm, k: u.k, d: u.d, dmg: u.dmg, heal: Math.round(u.heal), rank: u.rank })) }); }
    if ((r.after += dt) > 3.5) end(r);
  }
}
function end(r) { clearInterval(r.loop); r.loop = null; r.S = null; if (r.quick) { const same = KB.MAPS.map((m, i) => i); r.map = same[Math.random() * same.length | 0]; r.cd = 20; } lobby(r); }
// quick-room countdowns
setInterval(() => { for (const r of rooms.values()) if (r.cd > 0 && !r.S) { r.cd -= 1; if (r.cd <= 0) start(r); else if (Math.ceil(r.cd) % 5 === 0 || r.cd <= 3) lobby(r); } }, 1000).unref();

wss.on('connection', ws => {
  let me = null, room = null, budget = 0, seen = Date.now(); ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; }); ws.on('error', () => {});
  ws.resetBudget = () => { budget = 0; if (Date.now() - seen > 8 * 60000) ws.close(); };
  ws.on('message', raw => {
    if (++budget > 70) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t !== 'ping') seen = Date.now();
    if (m.t === 'ping') return send(ws, { t: 'pong', c: num(m.c, 0, 1e15) });
    if (m.t === 'join' && !me) {
      let code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), r;
      if (m.quick) r = [...rooms.values()].find(q => q.quick && q.players.length < MAX && !q.S);
      else if (code) { r = rooms.get(code); if (!r) return send(ws, { t: 'err', m: 'No room with that code. Check the letters and try again.' }); }
      if (!r) { if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', m: 'The bazaar is full right now. Try again in a few minutes.' }); r = { code: newCode(), players: [], quick: !!m.quick, map: m.quick ? Math.random() * KB.MAPS.length | 0 : int(m.map, 0, KB.MAPS.length - 1), S: null, cd: m.quick ? 15 : 0 }; rooms.set(r.code, r); }
      if (r.players.length >= MAX) return send(ws, { t: 'err', m: 'That room is full (6 players).' });
      me = { id: nextId++, name: cleanName(m.name), hero: int(m.hero, 0, 24), skin: int(m.skin, 0, 2), pw: int(m.pw, 0, 2), tm: 0, ws, uid: 0 }; me.tm = pickTeam(r); r.players.push(me); room = r;
      send(ws, { t: 'hi', id: me.id, code: r.code }); return lobby(r);
    }
    if (!me) return; const S = room.S, u = S && me.uid ? KB.byId(S, me.uid) : null;
    if (m.t === 'm') { if (u) { u.mx = num(m.x, -1, 1); u.my = num(m.y, -1, 1); } }
    else if (m.t === 'a') { if (u) (m.s ? KB.useSuper : KB.attack)(S, u, typeof m.a === 'number' ? num(m.a, -10, 10) : null, typeof m.d === 'number' ? num(m.d, 0, 20) : undefined); }
    else if (m.t === 'hero') { me.hero = int(m.hero, 0, 24); me.skin = int(m.skin, 0, 2); me.pw = int(m.pw, 0, 2); lobby(room); }
    else if (m.t === 'team' && !S && !room.quick) { const o = 1 - me.tm; if (room.players.filter(p => p.tm === o).length < 3) { me.tm = o; lobby(room); } }
    else if (m.t === 'map' && !S && !room.quick && room.players[0] === me) { room.map = int(m.map, 0, KB.MAPS.length - 1); lobby(room); }
    else if (m.t === 'start' && !S && (room.players[0] === me || room.quick)) start(room);
  });
  ws.on('close', () => {
    if (!room) return; room.players = room.players.filter(p => p !== me);
    if (room.S) { const u = KB.byId(room.S, me.uid); if (u) { u.bot = true; } }
    if (!room.players.length) { clearInterval(room.loop); rooms.delete(room.code); } else lobby(room);
  });
});
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 25000).unref();
module.exports = { wss };
