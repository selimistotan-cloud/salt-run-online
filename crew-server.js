// Sabotage Station online server (Iştoot Studios).
// A crew-vs-impostor game: room codes, quick match, and bots that fill empty seats.
const { WebSocketServer } = require('ws');

// ---------- map ----------
const ROOMS = [
  { id: 'caf', name: 'Cafeteria', x: 1000, y: 100, w: 500, h: 350 },
  { id: 'med', name: 'Medbay', x: 450, y: 150, w: 350, h: 300 },
  { id: 'wep', name: 'Weapons', x: 1750, y: 150, w: 350, h: 300 },
  { id: 'nav', name: 'Navigation', x: 1950, y: 650, w: 350, h: 300 },
  { id: 'shi', name: 'Shields', x: 1700, y: 1150, w: 350, h: 300 },
  { id: 'sto', name: 'Storage', x: 1050, y: 1100, w: 400, h: 350 },
  { id: 'ele', name: 'Electrical', x: 550, y: 1100, w: 350, h: 300 },
  { id: 'eng', name: 'Engine', x: 100, y: 650, w: 350, h: 350 },
  { id: 'adm', name: 'Admin', x: 1050, y: 650, w: 400, h: 250 },
];
const HALLS = [
  { x: 800, y: 230, w: 200, h: 100 }, { x: 1500, y: 230, w: 250, h: 100 },
  { x: 1995, y: 450, w: 100, h: 200 }, { x: 1950, y: 950, w: 100, h: 200 },
  { x: 1450, y: 1250, w: 250, h: 100 }, { x: 900, y: 1200, w: 150, h: 100 },
  { x: 250, y: 1000, w: 100, h: 300 }, { x: 250, y: 1200, w: 300, h: 100 },
  { x: 250, y: 300, w: 100, h: 350 }, { x: 250, y: 300, w: 200, h: 100 },
  { x: 1200, y: 450, w: 100, h: 200 }, { x: 1200, y: 900, w: 100, h: 200 },
];
const STATIONS = [
  { id: 0, name: 'Empty Trash', room: 'caf', x: 1060, y: 150, kind: 'hold' },
  { id: 1, name: 'Download Data', room: 'caf', x: 1440, y: 400, kind: 'seq' },
  { id: 2, name: 'Scan Check', room: 'med', x: 520, y: 390, kind: 'hold' },
  { id: 3, name: 'Clear Asteroids', room: 'wep', x: 2040, y: 210, kind: 'seq' },
  { id: 4, name: 'Chart Course', room: 'nav', x: 2240, y: 800, kind: 'wires' },
  { id: 5, name: 'Prime Shields', room: 'shi', x: 1985, y: 1390, kind: 'seq' },
  { id: 6, name: 'Fuel Cans', room: 'sto', x: 1110, y: 1390, kind: 'slide' },
  { id: 7, name: 'Fix Wiring', room: 'ele', x: 610, y: 1160, kind: 'wires' },
  { id: 8, name: 'Align Engine', room: 'eng', x: 160, y: 720, kind: 'seq' },
  { id: 9, name: 'Swipe Card', room: 'adm', x: 1390, y: 710, kind: 'slide' },
];
const BUTTON = { x: 1250, y: 275 };
const VENTS = [
  { id: 0, g: 'a', x: 150, y: 960 }, { id: 1, g: 'a', x: 760, y: 410 }, { id: 2, g: 'a', x: 860, y: 1360 },
  { id: 3, g: 'b', x: 1800, y: 410 }, { id: 4, g: 'b', x: 2260, y: 690 }, { id: 5, g: 'b', x: 2010, y: 1190 },
  { id: 6, g: 'c', x: 1460, y: 150 }, { id: 7, g: 'c', x: 1090, y: 860 }, { id: 8, g: 'c', x: 1410, y: 1150 },
];
const FIX = { x: 840, y: 1140 };
const MAP = { w: 2400, h: 1550, rooms: ROOMS, halls: HALLS, stations: STATIONS, button: BUTTON, vents: VENTS, fix: FIX };
const RECTS = [...ROOMS, ...HALLS];

const inside = (x, y) => RECTS.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
const free = (x, y, r = 16) => inside(x, y) && inside(x - r, y) && inside(x + r, y) && inside(x, y - r) && inside(x, y + r);
const segFree = (ax, ay, bx, by) => {
  const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 12));
  for (let i = 0; i <= n; i++) { const t = i / n; if (!free(ax + (bx - ax) * t, ay + (by - ay) * t, 12)) return false; }
  return true;
};
const roomAt = (x, y) => (ROOMS.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || { name: 'the hallway' }).name;

// waypoint graph for bots
const NODES = {
  caf: [1250, 280], cm: [900, 280], med: [625, 300], em: [300, 350], eng: [300, 825], ee: [300, 1250],
  ele: [725, 1250], es: [975, 1250], sto: [1250, 1275], ss: [1575, 1300], shi: [1875, 1300],
  sn1: [2000, 1100], sn2: [2000, 900], nav: [2125, 800], nw1: [2045, 700], nw2: [2045, 400],
  wep: [1925, 300], cw: [1625, 280], ca: [1250, 550], adm: [1250, 775], as: [1250, 1000],
};
const EDGES = 'caf-cm cm-med med-em em-eng eng-ee ee-ele ele-es es-sto sto-ss ss-shi shi-sn1 sn1-sn2 sn2-nav nav-nw1 nw1-nw2 nw2-wep wep-cw cw-caf caf-ca ca-adm adm-as as-sto'.split(' ');
const ADJ = {}; for (const k in NODES) ADJ[k] = [];
for (const e of EDGES) { const [a, b] = e.split('-'); ADJ[a].push(b); ADJ[b].push(a); }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nearNode = (x, y) => {
  let best = null, bd = 1e9;
  for (const k in NODES) { const d = dist([x, y], NODES[k]); if (d < bd && segFree(x, y, NODES[k][0], NODES[k][1])) { bd = d; best = k; } }
  if (!best) for (const k in NODES) { const d = dist([x, y], NODES[k]); if (d < bd) { bd = d; best = k; } }
  return best;
};
function findPath(x, y, tx, ty) {
  if (segFree(x, y, tx, ty)) return [[tx, ty]];
  const s = nearNode(x, y), g = nearNode(tx, ty);
  const D = { [s]: 0 }, prev = {}, open = new Set([s]);
  while (open.size) {
    let u = null; for (const k of open) if (u === null || D[k] < D[u]) u = k;
    open.delete(u); if (u === g) break;
    for (const v of ADJ[u]) { const nd = D[u] + dist(NODES[u], NODES[v]); if (D[v] === undefined || nd < D[v]) { D[v] = nd; prev[v] = u; open.add(v); } }
  }
  const out = []; let c = g; while (c) { out.unshift(NODES[c].slice()); if (c === s) break; c = prev[c]; }
  out.push([tx, ty]);
  return out;
}

// ---------- rules ----------
const MAX_PLAYERS = 10;
const SPEED = 260, BOT_SPEED = 225;
const KILL_RANGE = 100, KILL_CD = 30000, REPORT_RANGE = 140, USE_RANGE = 110;
const VISION = 340;
const MEETING_MS = 60000, EJECT_MS = 6000, OVER_MS = 9000, QUICK_WAIT = 20000;
const TASKS_EACH = 4;
const SAB_CD = 40000, VENT_RANGE = 75, HATS = 7;
const COLORS = [
  ['Red', '#e5383b'], ['Blue', '#2f6cf0'], ['Green', '#2fae4e'], ['Pink', '#f06bc8'], ['Orange', '#f28c28'],
  ['Yellow', '#f2d43a'], ['Purple', '#8a4bd6'], ['Cyan', '#3ad6d0'], ['White', '#e8eef2'], ['Brown', '#8a5a34'],
];
const BOT_NAMES = ['Ada', 'Kaan', 'Elif', 'Mert', 'Zeynep', 'Deniz', 'Ece', 'Arda', 'Selin', 'Emre', 'Lina', 'Toprak'];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14);
const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);

const rooms = new Map();
let nextId = 1;
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => pick(LETTERS)).join(''); } while (rooms.has(c)); return c; };
const send = (p, o) => { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(o)); };
const bcast = (room, o) => { const s = JSON.stringify(o); for (const p of room.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(s); };
const humans = room => [...room.players.values()].filter(p => !p.bot);
const alive = room => [...room.players.values()].filter(p => p.alive);
const pub = p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, hat: p.hat || 0 });

function makeRoom(quick) {
  const code = newCode();
  const r = { code, quick, players: new Map(), host: null, phase: 'lobby', botsTarget: 6, countdownAt: quick ? Date.now() + QUICK_WAIT : 0, bodies: [], meeting: null, phaseEnd: 0, done: 0, total: 0, startedAt: 0 };
  rooms.set(code, r);
  return r;
}
function freeColor(room) {
  const used = new Set([...room.players.values()].map(p => p.color));
  return COLORS.findIndex((c, i) => !used.has(i));
}
function addPlayer(room, p) {
  p.color = freeColor(room);
  room.players.set(p.id, p);
  if (!room.host && !p.bot) room.host = p.id;
}
function lobbyMsg(room) {
  return { t: 'lobby', code: room.code, quick: room.quick, host: room.host, players: [...room.players.values()].map(pub), bots: room.botsTarget, countdown: room.countdownAt ? Math.max(0, room.countdownAt - Date.now()) : 0, max: MAX_PLAYERS };
}
const sendLobby = room => bcast(room, lobbyMsg(room));

// ---------- game flow ----------
function spawnAll(room) {
  const list = [...room.players.values()];
  list.forEach((p, i) => {
    const a = (i / list.length) * Math.PI * 2;
    p.x = BUTTON.x + Math.cos(a) * 120; p.y = BUTTON.y + Math.sin(a) * 90;
    p.lastPos = Date.now();
    if (p.ai) { p.ai.path = []; p.ai.mode = 'idle'; p.ai.waitUntil = Date.now() + rand(500, 2500); }
    send(p, { t: 'tp', x: p.x, y: p.y });
  });
}
function startGame(room) {
  if (room.phase !== 'lobby') return;
  for (const p of [...room.players.values()]) if (p.bot) room.players.delete(p.id);
  const need = Math.min(MAX_PLAYERS, Math.max(room.botsTarget, 4)) - room.players.size;
  const names = shuffle(BOT_NAMES.slice());
  for (let i = 0; i < need; i++) addPlayer(room, { id: nextId++, name: names[i], bot: true, ws: null, hat: Math.random() * HATS | 0 });
  const all = [...room.players.values()];
  const impCount = all.length >= 8 ? 2 : 1;
  const imps = new Set(shuffle(all.slice()).slice(0, impCount).map(p => p.id));
  const now = Date.now();
  room.done = 0; room.total = 0; room.bodies = []; room.meeting = null; room.startedAt = now; room.countdownAt = 0;
  room.lightsOut = false; room.sabReadyAt = now + 20000; room.sabId = 0;
  for (const p of all) {
    p.alive = true; p.role = imps.has(p.id) ? 'imp' : 'crew';
    p.tasks = shuffle(STATIONS.map(s => s.id)).slice(0, TASKS_EACH).map(id => ({ id, done: false }));
    if (p.role === 'crew') room.total += p.tasks.length;
    p.killReadyAt = now + 15000; p.emergency = 1; p.vote = null; p.lastChat = 0;
    if (p.bot) p.ai = { path: [], mode: 'idle', waitUntil: now + rand(800, 3000), seen: new Set(), witness: null, room: 'Cafeteria' };
  }
  room.phase = 'play';
  spawnAll(room);
  const roster = all.map(pub);
  for (const p of all) {
    if (p.bot) continue;
    send(p, { t: 'start', you: p.id, role: p.role, roster, mates: p.role === 'imp' ? [...imps] : [], tasks: p.tasks, impCount, map: MAP, x: p.x, y: p.y });
  }
  console.log(`[crew] room ${room.code}: game started with ${all.length} players (${humans(room).length} human)`);
}

function checkWin(room) {
  if (room.phase !== 'play' && room.phase !== 'eject') return false;
  const al = alive(room);
  const imps = al.filter(p => p.role === 'imp').length, crew = al.length - imps;
  let winner = null, reason = '';
  if (imps === 0) { winner = 'crew'; reason = 'All impostors were found.'; }
  else if (imps >= crew) { winner = 'imp'; reason = 'The impostors took over the station.'; }
  else if (room.total > 0 && room.done >= room.total) { winner = 'crew'; reason = 'The crew finished every task.'; }
  if (!winner) return false;
  room.phase = 'over'; room.phaseEnd = Date.now() + OVER_MS;
  room.lightsOut = false;
  bcast(room, { t: 'over', winner, reason, roles: [...room.players.values()].map(p => ({ ...pub(p), role: p.role, alive: p.alive })) });
  return true;
}
function backToLobby(room) {
  for (const p of [...room.players.values()]) if (p.bot) room.players.delete(p.id);
  for (const p of room.players.values()) { p.alive = true; p.role = null; }
  room.phase = 'lobby'; room.bodies = []; room.meeting = null;
  if (room.quick) room.countdownAt = Date.now() + QUICK_WAIT;
  sendLobby(room);
}

function sabotage(room, p) {
  const now = Date.now();
  if (room.phase !== 'play' || !p.alive || p.role !== 'imp' || room.lightsOut || now < room.sabReadyAt) return;
  room.lightsOut = true; room.sabId++;
  bcast(room, { t: 'lights', out: true });
}
function fixLights(room) {
  if (!room.lightsOut) return;
  room.lightsOut = false; room.sabReadyAt = Date.now() + SAB_CD;
  bcast(room, { t: 'lights', out: false });
}
function useVent(room, p, to) {
  if (room.phase !== 'play' || !p.alive || p.role !== 'imp') return false;
  const from = VENTS.find(v => Math.hypot(v.x - p.x, v.y - p.y) < VENT_RANGE + 25), dest = VENTS[to];
  if (!from || !dest || dest === from || dest.g !== from.g) return false;
  p.x = dest.x; p.y = dest.y; p.lastPos = Date.now();
  send(p, { t: 'tp', x: p.x, y: p.y });
  bcast(room, { t: 'vent', id: p.id, from: from.id, to: dest.id });
  return true;
}
function doKill(room, killer, victim) {
  const now = Date.now();
  if (room.phase !== 'play' || !killer.alive || killer.role !== 'imp' || now < killer.killReadyAt) return false;
  if (!victim || !victim.alive || victim.role === 'imp') return false;
  if (Math.hypot(killer.x - victim.x, killer.y - victim.y) > KILL_RANGE + 25) return false;
  victim.alive = false;
  room.bodies.push({ id: victim.id, x: victim.x, y: victim.y, color: victim.color });
  killer.x = victim.x; killer.y = victim.y; killer.lastPos = now;
  killer.killReadyAt = now + KILL_CD;
  send(killer, { t: 'tp', x: killer.x, y: killer.y });
  send(victim, { t: 'dead', by: killer.id });
  // anyone nearby saw it
  for (const p of room.players.values()) {
    if (p === killer || p === victim || !p.alive || p.role === 'imp' || !p.bot) continue;
    if (Math.hypot(p.x - killer.x, p.y - killer.y) < VISION * (room.lightsOut ? 0.4 : 0.85)) p.ai.witness = { killer: killer.id, victim: victim.id };
  }
  checkWin(room);
  return true;
}

function startMeeting(room, caller, body) {
  if (room.phase !== 'play') return;
  const now = Date.now();
  for (const p of room.players.values()) { p.vote = null; if (p.bot) p.ai.room = roomAt(p.x, p.y); }
  const bodyP = body ? room.players.get(body.id) : null;
  const where = body ? roomAt(body.x, body.y) : null;
  room.lightsOut = false;
  room.meeting = { caller: caller.id, body: body ? body.id : null, where, endsAt: now + MEETING_MS, chat: [], accuse: {} };
  room.phase = 'meeting';
  room.bodies = [];
  for (const p of room.players.values()) {
    if (!p.bot || !p.alive) continue;
    p.ai.chatAt = now + rand(2500, 10000);
    p.ai.voteAt = now + rand(14000, 34000);
    p.ai.chatted = false;
  }
  bcast(room, { t: 'meeting', caller: caller.id, body: body ? body.id : null, where, ms: MEETING_MS, alive: alive(room).map(p => p.id) });
  if (caller.bot) setTimeout(() => {
    if (room.meeting && room.phase === 'meeting') chat(room, caller, bodyP ? `I found ${bodyP.name}'s body in ${where}!` : 'I pressed the button. Something is off.');
  }, 1500);
}
function chat(room, p, text) {
  text = String(text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
  if (!text) return;
  bcast(room, { t: 'chat', id: p.id, name: p.name, color: p.color, bot: p.bot, text });
  if (room.meeting) {
    room.meeting.chat.push({ id: p.id, text });
    // who is being blamed?
    const low = text.toLowerCase();
    if (/\b(not me|wasn.?t me|clear|safe|trust)\b/.test(low) && !/sus|saw|vote|kill/.test(low)) return;
    for (const q of room.players.values()) {
      if (q === p || !q.alive) continue;
      const nm = q.name.toLowerCase(), col = COLORS[q.color][0].toLowerCase();
      if ((nm.length >= 2 && low.includes(nm)) || new RegExp('\\b' + col + '\\b').test(low)) {
        room.meeting.accuse[q.id] = (room.meeting.accuse[q.id] || 0) + (/saw|kill/.test(low) ? 3 : 1);
      }
    }
  }
}
function castVote(room, p, target) {
  if (room.phase !== 'meeting' || !p.alive || p.vote !== null) return;
  if (target !== 'skip') { const t = room.players.get(target); if (!t || !t.alive) return; }
  p.vote = target;
  bcast(room, { t: 'voted', id: p.id });
  if (alive(room).every(q => q.vote !== null)) room.meeting.endsAt = Math.min(room.meeting.endsAt, Date.now() + 2500);
}
function endMeeting(room) {
  const tally = {}; const votes = {};
  for (const p of alive(room)) {
    const v = p.vote === null ? 'skip' : p.vote;
    tally[v] = (tally[v] || 0) + 1; (votes[v] = votes[v] || []).push(p.id);
  }
  let best = null, bn = 0, tie = false;
  for (const k in tally) { if (tally[k] > bn) { best = k; bn = tally[k]; tie = false; } else if (tally[k] === bn) tie = true; }
  let ejected = null;
  if (!tie && best !== null && best !== 'skip') ejected = room.players.get(+best) || null;
  if (ejected) ejected.alive = false;
  const impsLeft = alive(room).filter(p => p.role === 'imp').length;
  room.phase = 'eject'; room.phaseEnd = Date.now() + EJECT_MS; room.meeting = null;
  bcast(room, { t: 'eject', id: ejected ? ejected.id : null, name: ejected ? ejected.name : null, color: ejected ? ejected.color : null, wasImp: ejected ? ejected.role === 'imp' : false, tie, votes, impsLeft });
  if (ejected) send(ejected, { t: 'dead', by: 'vote' });
}
function resume(room) {
  if (checkWin(room)) return;
  room.phase = 'play';
  const now = Date.now();
  room.sabReadyAt = Math.max(room.sabReadyAt || 0, now + 20000);
  for (const p of room.players.values()) { if (p.role === 'imp') p.killReadyAt = now + 15000; if (p.bot) p.ai.witness = p.ai.witness && room.players.get(p.ai.witness.killer)?.alive ? p.ai.witness : null; }
  spawnAll(room);
  bcast(room, { t: 'resume' });
}

// ---------- bots ----------
function botMoveAlong(p, dt) {
  const ai = p.ai; if (!ai.path.length) return true;
  let step = BOT_SPEED * dt;
  while (step > 0 && ai.path.length) {
    const [tx, ty] = ai.path[0]; const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d <= step) { p.x = tx; p.y = ty; step -= d; ai.path.shift(); }
    else { p.x += dx / d * step; p.y += dy / d * step; p.flip = dx < 0 ? 1 : (dx > 0 ? 0 : p.flip); step = 0; }
  }
  return !ai.path.length;
}
function botGo(p, x, y) { p.ai.path = findPath(p.x, p.y, x, y); }
function randomSpot() { const r = pick(ROOMS); return [r.x + rand(50, r.w - 50), r.y + rand(50, r.h - 50)]; }

function botTick(room, p, dt, now) {
  const ai = p.ai;
  if (p.role === 'crew' || !p.alive) {
    // report bodies we spot
    if (p.alive && p.role === 'crew' && room.lightsOut && ai.fixFor !== room.sabId && ai.mode !== 'report') {
      ai.fixFor = room.sabId;
      if (Math.random() < 0.45) { ai.mode = 'fix'; ai.task = null; botGo(p, FIX.x + rand(-15, 15), FIX.y + rand(5, 25)); ai.waitUntil = 0; }
    }
    if (ai.mode === 'fix') {
      if (!room.lightsOut) { ai.mode = 'idle'; ai.path = []; }
      else if (botMoveAlong(p, dt)) { if (!ai.waitUntil) ai.waitUntil = now + rand(1200, 2500); else if (now >= ai.waitUntil) { fixLights(room); ai.mode = 'idle'; ai.waitUntil = now + 800; } }
      return;
    }
    if (p.alive && ai.mode !== 'report') {
      const b = room.bodies.find(b => Math.hypot(b.x - p.x, b.y - p.y) < VISION * (room.lightsOut ? 0.4 : 0.8));
      if (b) { ai.mode = 'report'; ai.body = b; ai.reportAt = now + rand(500, 1600); botGo(p, b.x, b.y); }
    }
    if (ai.mode === 'report') {
      const b = room.bodies.find(x => x === ai.body);
      if (!b) { ai.mode = 'idle'; ai.path = []; }
      else {
        botMoveAlong(p, dt);
        if (now >= ai.reportAt && Math.hypot(b.x - p.x, b.y - p.y) < REPORT_RANGE) { ai.mode = 'idle'; startMeeting(room, p, b); }
        return;
      }
    }
    if (ai.mode === 'work') {
      if (now >= ai.waitUntil) {
        const t = p.tasks.find(t => t.id === ai.task);
        if (t && !t.done && p.role === 'crew') { t.done = true; room.done++; checkWin(room); }
        ai.mode = 'idle'; ai.waitUntil = now + rand(300, 1500);
      }
      return;
    }
    if (ai.mode === 'walk') {
      if (botMoveAlong(p, dt)) {
        if (ai.task !== null) { ai.mode = 'work'; ai.waitUntil = now + rand(2500, 5500); }
        else { ai.mode = 'idle'; ai.waitUntil = now + rand(1000, 4000); }
      }
      return;
    }
    if (now < ai.waitUntil) return;
    const todo = p.tasks.filter(t => !t.done);
    if (todo.length && p.role === 'crew') {
      const t = pick(todo), s = STATIONS[t.id]; ai.task = t.id; botGo(p, s.x + rand(-20, 20), s.y + rand(-20, 20));
    } else { ai.task = null; const [x, y] = randomSpot(); botGo(p, x, y); }
    ai.mode = 'walk';
    return;
  }
  // impostor bot
  const crew = alive(room).filter(q => q.role === 'crew');
  if (!room.lightsOut && now >= room.sabReadyAt && ai.mode !== 'hunt' && Math.random() < dt / 12) sabotage(room, p);
  if (ai.mode === 'hunt') {
    const t = room.players.get(ai.target);
    const others = t ? crew.filter(q => q !== t && (Math.hypot(q.x - t.x, q.y - t.y) < 420 || Math.hypot(q.x - p.x, q.y - p.y) < 420)) : [];
    if (!t || !t.alive || others.length || Math.hypot(t.x - p.x, t.y - p.y) > 480 || now > ai.huntUntil) { ai.mode = 'idle'; ai.path = []; ai.waitUntil = now + rand(500, 1500); return; }
    if (Math.hypot(t.x - p.x, t.y - p.y) < KILL_RANGE * 0.8) {
      if (doKill(room, p, t)) {
        const v = VENTS.map(v => [v, Math.hypot(v.x - p.x, v.y - p.y)]).sort((a, b) => a[1] - b[1])[0];
        if (v[1] < 380 && Math.random() < 0.7) { ai.mode = 'tovent'; ai.vent = v[0]; botGo(p, v[0].x, v[0].y); return; }
        ai.mode = 'walk'; ai.task = null; const far = ROOMS.filter(r => Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y) > 700); const r = pick(far.length ? far : ROOMS); botGo(p, r.x + r.w / 2, r.y + r.h / 2); }
      return;
    }
    if (!ai.path.length || now > (ai.repath || 0)) { botGo(p, t.x, t.y); ai.repath = now + 400; }
    botMoveAlong(p, dt * 1.1);
    return;
  }
  if (now >= p.killReadyAt) {
    for (const t of crew) {
      if (Math.hypot(t.x - p.x, t.y - p.y) > 320) continue;
      const near = room.lightsOut ? 260 : 450;
      const others = crew.filter(q => q !== t && (Math.hypot(q.x - t.x, q.y - t.y) < near || Math.hypot(q.x - p.x, q.y - p.y) < near));
      if (!others.length) { ai.mode = 'hunt'; ai.target = t.id; ai.huntUntil = now + 7000; ai.path = []; return; }
    }
  }
  if (ai.mode === 'tovent') {
    if (botMoveAlong(p, dt)) { const opts = VENTS.filter(v => v.g === ai.vent.g && v !== ai.vent); useVent(room, p, pick(opts).id); ai.mode = 'idle'; ai.waitUntil = now + rand(800, 2000); }
    return;
  }
  if (ai.mode === 'walk') { if (botMoveAlong(p, dt)) { ai.mode = 'idle'; ai.waitUntil = now + rand(1500, 4500); } return; }
  if (now < ai.waitUntil) return;
  // fake a task, or drift toward a lone crewmate when the knife is ready
  ai.task = null; ai.mode = 'walk';
  if (now >= p.killReadyAt - 3000 && crew.length && Math.random() < 0.6) { const t = pick(crew); botGo(p, t.x, t.y); }
  else { const s = pick(STATIONS); botGo(p, s.x + rand(-25, 25), s.y + rand(-25, 25)); }
}

function botMeeting(room, p, now) {
  const ai = p.ai, m = room.meeting; if (!m || !p.alive) return;
  const others = alive(room).filter(q => q !== p);
  const nameOf = id => (room.players.get(id) || {}).name || '?';
  if (!ai.chatted && now >= ai.chatAt) {
    ai.chatted = true;
    let line;
    const w = ai.witness && room.players.get(ai.witness.killer)?.alive ? ai.witness : null;
    const blamedMe = (m.accuse[p.id] || 0) > 0;
    if (p.role === 'crew' && w) line = `I saw ${nameOf(w.killer)} kill ${nameOf(w.victim)}! Vote ${nameOf(w.killer)}!`;
    else if (blamedMe) line = pick([`It wasn't me, I was in ${ai.room}.`, `Not me! I was doing tasks in ${ai.room}.`, 'Why me?? I was busy with tasks.']);
    else if (p.role === 'imp' && Math.random() < 0.35) { const t = pick(others.filter(q => q.role === 'crew')); line = t ? pick([`${t.name} was acting weird near ${roomAt(t.x, t.y)}...`, `kinda sus on ${t.name} ngl`]) : 'skip?'; }
    else if (m.caller !== p.id) line = pick([`I was in ${ai.room}.`, 'Where was everyone?', 'No info. Skip?', `I was doing tasks in ${ai.room}, saw nothing.`, 'Who was near there?', 'I have no idea, let\u2019s skip.']);
    if (line) chat(room, p, line);
  }
  if (p.vote === null && now >= ai.voteAt) {
    let target = 'skip';
    const w = ai.witness && room.players.get(ai.witness.killer)?.alive ? ai.witness : null;
    let topId = null, top = 0;
    for (const id in m.accuse) { const q = room.players.get(+id); if (q && q.alive && q !== p && m.accuse[id] > top) { top = m.accuse[id]; topId = +id; } }
    if (p.role === 'crew') {
      if (w) target = w.killer;
      else if (topId && top >= 3 && Math.random() < 0.8) target = topId;
      else if (topId && top >= 1 && Math.random() < 0.35) target = topId;
      else if (Math.random() < 0.12 && others.length) target = pick(others).id;
    } else {
      const top2 = topId && room.players.get(topId);
      if (top2 && top2.role === 'crew' && top >= 1) target = topId;
      else if (Math.random() < 0.25) { const c = others.filter(q => q.role === 'crew'); if (c.length) target = pick(c).id; }
    }
    castVote(room, p, target);
  }
}

// ---------- main loop ----------
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.1, (now - lastTick) / 1000); lastTick = now;
  for (const room of rooms.values()) {
    if (room.phase === 'lobby') {
      if (room.countdownAt && now >= room.countdownAt) startGame(room);
      continue;
    }
    if (room.phase === 'play') {
      for (const p of room.players.values()) if (p.bot) botTick(room, p, dt, now);
      if (room.phase !== 'play') continue;
      const all = [...room.players.values()];
      const bodies = room.bodies.map(b => [b.id, Math.round(b.x), Math.round(b.y)]);
      for (const viewer of all) {
        if (viewer.bot || !viewer.ws) continue;
        const list = all.filter(q => q.alive || !viewer.alive).map(q => [q.id, Math.round(q.x), Math.round(q.y), q.flip ? 1 : 0, q.alive ? 1 : 0]);
        send(viewer, { t: 'st', p: list, b: bodies, prog: room.total ? room.done / room.total : 0, kc: viewer.role === 'imp' ? Math.max(0, viewer.killReadyAt - now) : 0, em: viewer.emergency, lo: room.lightsOut ? 1 : 0, sc: viewer.role === 'imp' ? (room.lightsOut ? 1 : Math.max(0, room.sabReadyAt - now)) : 0 });
      }
    } else if (room.phase === 'meeting') {
      for (const p of room.players.values()) if (p.bot) botMeeting(room, p, now);
      if (room.meeting && now >= room.meeting.endsAt) endMeeting(room);
    } else if (room.phase === 'eject') {
      if (now >= room.phaseEnd) resume(room);
    } else if (room.phase === 'over') {
      if (now >= room.phaseEnd) backToLobby(room);
    }
  }
}, 50);
// lobby countdown ticks
setInterval(() => { for (const r of rooms.values()) if (r.phase === 'lobby' && r.countdownAt) sendLobby(r); }, 1000);

// ---------- connections ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
wss.on('connection', ws => {
  let me = null, room = null, budget = 0;
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.resetBudget = () => { budget = 0; };
  const fail = msg => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'error', msg }));

  const enter = (r, name, hat) => {
    if (r.phase !== 'lobby') return fail('That room is in the middle of a game. Try again in a minute.');
    if (humans(r).length >= MAX_PLAYERS) return fail('That room is full.');
    // drop a bot seat if needed (bots only exist mid-game, so nothing to do here)
    me = { id: nextId++, name: cleanName(name) || 'Player' + (Math.random() * 900 + 100 | 0), bot: false, ws, x: BUTTON.x, y: BUTTON.y, alive: true, hat: Math.max(0, Math.min(HATS - 1, num(hat) | 0)) };
    addPlayer(r, me); room = r;
    ws.send(JSON.stringify({ t: 'joined', you: me.id, code: r.code, quick: r.quick }));
    sendLobby(r);
    console.log(`[crew] room ${r.code}: ${me.name} joined (${humans(r).length} human)`);
  };

  ws.on('message', raw => {
    if (++budget > 80) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) {
      if (m.t === 'create') enter(makeRoom(false), m.name, m.hat);
      else if (m.t === 'join') {
        const code = String(m.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
        const r = rooms.get(code);
        if (!r) return fail(`No room with code ${code || '(empty)'}. Check the code and try again.`);
        enter(r, m.name, m.hat);
      } else if (m.t === 'quick') {
        const r = [...rooms.values()].find(r => r.quick && r.phase === 'lobby' && humans(r).length < MAX_PLAYERS) || makeRoom(true);
        enter(r, m.name, m.hat);
      }
      return;
    }
    const now = Date.now();
    switch (m.t) {
      case 'start':
        if (room.host === me.id && room.phase === 'lobby') startGame(room);
        break;
      case 'bots':
        if (room.host === me.id && room.phase === 'lobby') { room.botsTarget = Math.max(4, Math.min(MAX_PLAYERS, num(m.n) | 0)); sendLobby(room); }
        break;
      case 'pos': {
        if (room.phase !== 'play') break;
        const x = num(m.x), y = num(m.y);
        const el = Math.max(0.03, (now - (me.lastPos || now)) / 1000);
        const d = Math.hypot(x - me.x, y - me.y);
        const ok = d <= SPEED * el * 1.6 + 30 && (me.alive ? free(x, y, 10) : (x > 0 && y > 0 && x < MAP.w && y < MAP.h));
        if (ok) { if (x !== me.x) me.flip = x < me.x ? 1 : 0; me.x = x; me.y = y; me.lastPos = now; }
        else if (d > SPEED * el * 1.6 + 30) send(me, { t: 'tp', x: me.x, y: me.y });
        break;
      }
      case 'kill': doKill(room, me, room.players.get(m.id)); break;
      case 'vent': useVent(room, me, num(m.to) | 0); break;
      case 'sabotage': sabotage(room, me); break;
      case 'fix':
        if (room.phase === 'play' && me.alive && me.role === 'crew' && Math.hypot(FIX.x - me.x, FIX.y - me.y) < USE_RANGE + 40) fixLights(room);
        break;
      case 'hat':
        if (room.phase === 'lobby') { me.hat = Math.max(0, Math.min(HATS - 1, num(m.hat) | 0)); sendLobby(room); }
        break;
      case 'report': {
        if (room.phase !== 'play' || !me.alive) break;
        const b = room.bodies.find(b => Math.hypot(b.x - me.x, b.y - me.y) < REPORT_RANGE + 20);
        if (b) startMeeting(room, me, b);
        break;
      }
      case 'emergency':
        if (room.phase === 'play' && me.alive && me.emergency > 0 && Math.hypot(BUTTON.x - me.x, BUTTON.y - me.y) < USE_RANGE + 30) { me.emergency--; startMeeting(room, me, null); }
        break;
      case 'task': {
        if (room.phase !== 'play' || me.role !== 'crew') break;
        const t = me.tasks.find(t => t.id === m.id && !t.done), s = STATIONS[m.id];
        if (t && s && Math.hypot(s.x - me.x, s.y - me.y) < USE_RANGE + 40) { t.done = true; room.done++; send(me, { t: 'tasks', tasks: me.tasks }); checkWin(room); }
        break;
      }
      case 'vote': castVote(room, me, m.id === 'skip' ? 'skip' : num(m.id)); break;
      case 'chat':
        if (now - (me.lastChat || 0) < 800) break;
        if (room.phase === 'lobby' || (room.phase === 'meeting' && me.alive)) { me.lastChat = now; chat(room, me, m.text); }
        break;
    }
  });
  ws.on('close', () => {
    if (!me || !room) return;
    room.players.delete(me.id);
    console.log(`[crew] room ${room.code}: ${me.name} left`);
    if (!humans(room).length) { rooms.delete(room.code); return; }
    if (room.host === me.id) room.host = humans(room)[0].id;
    if (room.phase === 'lobby') sendLobby(room);
    else {
      bcast(room, { t: 'left', id: me.id, name: me.name });
      if (room.phase === 'meeting' && alive(room).every(q => q.vote !== null)) room.meeting.endsAt = Math.min(room.meeting.endsAt, Date.now() + 2500);
      checkWin(room);
    }
  });
  ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) ws.resetBudget && ws.resetBudget(); }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 25000);

module.exports = { wss, MAP, findPath, segFree, free };
