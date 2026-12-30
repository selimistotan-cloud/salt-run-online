// Hold Still online rooms: up to 6 people in one round, one of them the monster, the computer in every empty place.
// One player's device (the host) runs the rules; everybody moves their own body. The server keeps the rooms,
// deals out the places, passes positions and events on, and hands the host job over if that device goes quiet.
// Typed names are only used in private rooms; in quick match everybody gets an animal name.
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
const rooms = new Map(), MAX = 6, MAX_ROOMS = 60, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAPS = ['forest', 'mine', 'school', 'street'], DIFFS = ['easy', 'normal', 'night'], MONS = 7, ANIMALS = ['Fox', 'Owl', 'Badger', 'Moth', 'Otter', 'Crow', 'Hare', 'Newt'], WAIT = 20;
let nextId = 1;
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 12) || 'Player';
const int = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : a; };
const send = (ws, s) => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(typeof s === 'string' ? s : JSON.stringify(s)); };
const cast = (r, o, not) => { const s = JSON.stringify(o); for (const p of r.players) if (p !== not) send(p.ws, s); };
// only numbers, booleans, null and short machine words get through, never a sentence
const clean = (v, d = 0) => { if (typeof v === 'number') return Number.isFinite(v) ? Math.round(Math.max(-1e13, Math.min(1e13, v)) * 1000) / 1000 : 0; if (typeof v === 'boolean') return v; if (typeof v === 'string') return /^[a-z0-9]{1,14}$/.test(v) ? v : ''; if (d > 5 || !v || typeof v !== 'object') return null; if (Array.isArray(v)) return v.slice(0, 60).map(x => clean(x, d + 1)); const o = {}; for (const k of Object.keys(v).slice(0, 24)) if (/^[A-Za-z0-9]{1,8}$/.test(k)) o[k] = clean(v[k], d + 1); return o; };
const lobby = r => cast(r, { t: 'lobby', code: r.code, quick: r.quick, owner: r.players[0] && r.players[0].id, map: r.map, diff: r.diff, busy: !!r.round, cd: Math.max(0, Math.ceil(r.cd)), players: r.players.map(p => ({ id: p.id, name: p.name, wish: p.wish, mon: p.mon, in: p.seat >= 0 })) });

function start(r) {
  if (r.round || !r.players.length) return; r.cd = 0; if (r.quick) r.map = MAPS[Math.random() * MAPS.length | 0];
  // Pip: somebody who asked for it, else somebody who does not mind. Whoever has been Pip least goes first
  const least = l => { const m = Math.min(...l.map(p => p.was)); l = l.filter(p => p.was === m); return l[Math.random() * l.length | 0]; };
  const want = r.players.filter(p => p.wish === 2), any = r.players.length > 1 ? r.players.filter(p => p.wish === 0) : [], pip = want.length ? least(want) : any.length ? least(any) : null; if (pip) pip.was++;
  const free = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [free[i], free[j]] = [free[j], free[i]]; }
  for (const p of r.players) { p.seat = p === pip ? 5 : free.length ? free.pop() : -1; p.ready = false; p.away = false; p.last = null; p.seen = Date.now(); }
  const inn = r.players.filter(p => p.seat >= 0); r.round = { host: (inn.find(p => p !== pip) || inn[0]).id, begun: false, at: Date.now(), beat: Date.now() };
  cast(r, { t: 'go', seed: 1 + (Math.random() * 1e9 | 0), map: r.map, diff: r.diff, mon: pip ? pip.mon : r.quick ? Math.random() * MONS | 0 : r.players[0].mon, host: r.round.host, seats: inn.map(p => ({ seat: p.seat, id: p.id, name: p.name, skin: p.skin })) }); lobby(r);
}
function begin(r) { const q = r.round; if (!q || q.begun) return; q.begun = true; q.at = q.beat = Date.now(); for (const p of r.players) p.seen = Date.now(); cast(r, { t: 'run', host: q.host }); }
function end(r) { if (!r.round) return; r.round = null; for (const p of r.players) p.seat = -1; if (r.quick) r.cd = WAIT; cast(r, { t: 'end' }); lobby(r); }
function hand(r, not) { const q = r.round, now = Date.now(); if (!q) return; const c = r.players.filter(p => p.seat >= 0 && p.id !== not && (!q.begun || now - p.seen < 1600)), p = c.find(p => p.seat < 5) || c[0]; if (p && p.id !== q.host) { q.host = p.id; q.beat = now; cast(r, { t: 'host', id: p.id }); } }
function drop(r, p) { const q = r.round, s = p.seat; if (!q || s < 0) return; p.seat = -1; if (!r.players.some(o => o.seat >= 0)) return end(r); cast(r, { t: 'bot', seat: s, gone: true }); if (q.host === p.id) hand(r, p.id); if (!q.begun && r.players.filter(o => o.seat >= 0).every(o => o.ready)) begin(r); }

wss.on('connection', ws => {
  let me = null, room = null, budget = 0, seen = Date.now(); ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; }); ws.on('error', () => {});
  ws.resetBudget = () => { budget = 0; if (Date.now() - seen > 8 * 60000) ws.close(); };
  ws.on('message', raw => {
    if (++budget > 110) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; seen = Date.now();
    if (m.t === 'join' && !me) {
      const code = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); let r;
      if (m.quick) r = [...rooms.values()].find(q => q.quick && q.players.length < MAX && !q.round) || [...rooms.values()].find(q => q.quick && q.players.length < MAX);
      else if (code) { r = rooms.get(code); if (!r || r.quick) return send(ws, { t: 'err', why: 'none' }); }
      if (!r) { if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', why: 'busy' }); r = { code: newCode(), players: [], quick: !!m.quick, map: MAPS[int(m.map, 0, MAPS.length - 1)], diff: m.quick ? 'normal' : DIFFS[int(m.diff, 0, 2)], round: null, cd: m.quick ? WAIT : 0 }; rooms.set(r.code, r); }
      if (r.players.length >= MAX) return send(ws, { t: 'err', why: 'full' });
      const name = r.quick ? ANIMALS.find(a => !r.players.some(p => p.name === a)) : cleanName(m.name); me = { id: nextId++, ws, name, wish: int(m.wish, 0, 2), skin: int(m.skin, 0, 5), mon: int(m.mon, 0, MONS - 1), seat: -1, was: 0, ready: false, away: false, seen: Date.now(), last: null }; r.players.push(me); room = r;
      send(ws, { t: 'hi', id: me.id }); console.log(`hold still ${r.code}: ${r.players.length}/${MAX}`); return lobby(r);
    }
    if (!me) return; const r = room, q = r.round, inn = q && me.seat >= 0;
    if (m.t === 's') { if (!inn) return; me.seen = Date.now(); if (me.away) { me.away = false; cast(r, { t: 'man', seat: me.seat }); } me.last = [me.seat, clean(m.ts), ...(clean(m.a) || []).slice(0, 6)]; }
    else if (m.t === 'w') { if (inn && q.host === me.id) { q.beat = Date.now(); cast(r, { t: 'w', ts: clean(m.ts), w: clean(m.w) }, me); } }
    else if (m.t === 'x') { if (inn && q.host === me.id) cast(r, { t: 'x', l: clean(m.l) }, me); }
    else if (m.t === 'q') { if (inn) { const h = r.players.find(p => p.id === q.host); if (h && h !== me) send(h.ws, { t: 'q', seat: me.seat, e: clean(m.e) }); } }
    else if (m.t === 'ready') { if (!inn) return; me.ready = true; me.seen = Date.now(); if (!q.begun && r.players.filter(p => p.seat >= 0).every(p => p.ready)) begin(r); }
    else if (m.t === 'over') { if (inn && q.host === me.id && q.begun) end(r); }
    else if (m.t === 'set') { me.wish = int(m.wish, 0, 2); me.skin = int(m.skin, 0, 5); me.mon = int(m.mon, 0, MONS - 1); if (!r.quick && r.players[0] === me && !q) { if (MAPS.includes(m.map)) r.map = m.map; if (DIFFS.includes(m.diff)) r.diff = m.diff; } lobby(r); }
    else if (m.t === 'go') { if (!q && (r.quick || r.players[0] === me)) start(r); }
  });
  ws.on('close', () => { if (!room) return; const r = room; r.players = r.players.filter(p => p !== me); drop(r, me); if (!r.players.length) rooms.delete(r.code); else lobby(r); });
});
// positions, twenty times a second
setInterval(() => { for (const r of rooms.values()) { if (!r.round) continue; const l = r.players.map(p => p.last).filter(Boolean); if (l.length) cast(r, { t: 'p', l }); for (const p of r.players) p.last = null; } }, 50).unref();
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) { const q = r.round;
  if (!q) { if (r.quick && r.cd > 0) { r.cd -= .5; if (r.cd <= 0) start(r); else if (r.cd % 1 === 0) lobby(r); } continue; }
  if (!q.begun) { if (now - q.at > 30000) begin(r); continue; }
  for (const p of r.players) if (p.seat >= 0 && !p.away && now - p.seen > 5000) { p.away = true; cast(r, { t: 'bot', seat: p.seat }); }
  if (now - q.beat > 2200) hand(r, q.host); if (now - q.at > 9 * 60000) end(r); } }, 500).unref();
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 20000).unref();
module.exports = { wss };
