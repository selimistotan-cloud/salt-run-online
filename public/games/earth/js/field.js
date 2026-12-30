/* Eat The Earth - the snack field
   Scatters snacks over the whole planet by rule (same place every time), wakes the ones near you,
   draws only the ones in sight, and handles walking snacks, falling snacks and eating them. */
const Field = (function () {
'use strict';
const T3 = THREE, K = CakeCore, R = K.R, S = Snacks, EDGE = R * Math.PI / 2;
const P = S.PASTEL, T = S.TINT, J = S.JELLY, N0 = ['#ffffff'];

/* type: name, colours, where it grows (l lush, d dry, i ice, s sea, m mountain), how often, trunk radius, alive? */
const TY = {
  strand: ['Sugar strand', T, 'ldims', 5, .2], pearl: ['Sugar pearl', ['#fff6e6', '#ffd9e6', '#ffe9a8'], 'lims', 2, .3], chip: ['Chocolate chip', N0, 'ldm', 3, .3], mallow: ['Marshmallow', ['#ffffff', '#ffc9da', '#ffe6f0'], 'lisd', 2, .4],
  gumball: ['Gumball', T, 'lds', 3, .45], bean: ['Jelly bean', J, 'ld', 3, .4], berry: ['Raspberry', N0, 'l', 3, .4], wrapped: ['Wrapped candy', T, 'ldim', 2, .4],
  cupcake: ['Cupcake', P, 'l', 4, .34], donut: ['Donut', P.concat(['#ff8fd0', '#6b3a22']), 'lds', 4, .45], strawberry: ['Strawberry', N0, 'l', 4, .34], macaron: ['Macaron', P, 'ls', 3, .42], cookie: ['Cookie', N0, 'dlm', 4, .4],
  gummy: ['Gummy bear', J, 'ldi', 3, .26, 1], man: ['Gingerbread friend', N0, 'ldim', 4, .26, 1],
  lolly: ['Lollipop tree', ['#ffffff', '#fff0b0', '#c9f2ff', '#dcffd9'], 'l', 6, .06], cane: ['Candy cane', N0, 'li', 4, .09], drop: ['Gumdrop bush', J, 'ld', 4, .46], cone: ['Ice cream cone', P, 'dli', 3, .2], candle: ['Birthday candle', N0, 'dmi', 2, .08], popsicle: ['Popsicle', J, 'is', 4, .2], shroom: ['Meringue mushroom', N0, 'lm', 3, .2],
  house: ['Gingerbread house', N0, 'ldi', 6, .5], pancakes: ['Pancake stack', N0, 'dl', 3, .5], tower: ['Wafer tower', P, 'dl', 3, .2], sundae: ['Ice cream sundae', N0, 'is', 3, .24], tier: ['Birthday cake', P, 'l', 3, .42], castle: ['Candy castle', P, 'li', 3, .38]
};
/* sizes on the planet: [size, spacing, how far you can see it, types] */
const CL = [
  [.30, 1.75, 13, ['strand', 'strand', 'pearl', 'chip', 'mallow']],
  [.78, 4.6, 36, ['gumball', 'bean', 'berry', 'wrapped', 'mallow']],
  [1.9, 9.5, 82, ['cupcake', 'donut', 'strawberry', 'macaron', 'cookie', 'gummy', 'man', 'man']],
  [5.4, 24, 215, ['lolly', 'lolly', 'cane', 'drop', 'cone', 'candle', 'popsicle', 'shroom']],
  [13.5, 74, 520, ['house', 'house', 'pancakes', 'strawberry', 'cone', 'drop', 'cupcake', 'lolly']],
  [33, 205, 1700, ['tower', 'sundae', 'tier', 'castle', 'tier']]
].map((c, i) => ({ i, s: c[0], gap: c[1], far: c[2], types: c[3], n: Math.max(1, Math.round(EDGE / c[1])), items: new Map(), at: null }));

const FACE = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
let eaten = new Set(), group, mat, cloudMat, meshes = {}, all = [], landmarks = [], clouds = [], dirty = true, dens = 1, light = 0, onEat = null, fresh = [];
const stats = { drawn: 0, asleep: 0 };
const _q = new T3.Quaternion(), _q2 = new T3.Quaternion(), _v = new T3.Vector3(), _w = new T3.Vector3(), _up = new T3.Vector3(0, 1, 0), _m = new T3.Matrix4(), _c = new T3.Color();

function hash(a, b, c, d) { let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return h >>> 0; }
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const colorOf = {}; const col = h => colorOf[h] || (colorOf[h] = new T3.Color(h));

function init(material, o) {
  mat = material; group = new T3.Group(); dens = o.dens; light = o.light ? 2 : o.dens < 1 ? 1 : 0; onEat = o.onEat; cloudMat = material; GFX.scene.add(group); reset();
}
let frozen = false;
function reset() {
  frozen = false;  eaten = new Set(); for (const c of CL) { c.items.clear(); c.at = null; } all = []; dirty = true; makeLandmarks(); makeClouds();
}
/* ---------- planting ---------- */
function plant(key, cls, type, dx, dy, dz, s, yaw, color, extra) {
  const it = { key, cls, type, nx: dx, ny: dy, nz: dz, s, r: 0, x: 0, y: 0, z: 0, q: new T3.Quaternion(), col: col(color), g: 0, st: 0, hp: 1, wob: 0, wv: 0, vy: 0, t: 0, alive: !!TY[type] && !!TY[type][5], rad: (TY[type] ? TY[type][4] : .4) * s, yaw, head: null };
  if (extra) Object.assign(it, extra); it.r = groundUnder(it); if (it.r < 0) return null; orient(it); return it;
}
function orient(it) { it.x = it.nx * it.r; it.y = it.ny * it.r; it.z = it.nz * it.r; _q.setFromUnitVectors(_up, _v.set(it.nx, it.ny, it.nz)); _q2.setFromAxisAngle(_up, it.yaw); it.q.copy(_q).multiply(_q2); }
function groundUnder(it) {                 // stands on the frosting, or not at all if that was eaten
  const H = K.height(it.nx, it.ny, it.nz, .1) - it.s * (it.sink || .015); if (!K.bites.length) return H;
  const x = it.nx * H, y = it.ny * H, z = it.nz * H; let hit = false; for (const B of K.bites) { const X = x - B.x, Y = y - B.y, Z = z - B.z; if (X * X + Y * Y + Z * Z < (B.b + it.s * .3) ** 2 && K.sdBite(B, x, y, z) < it.s * .05) { hit = true; break; } }
  if (!hit) return H; if (it.s < 8) return -1;
  let r = H; for (let i = 0; i < 40; i++) { const d = K.density(it.nx * r, it.ny * r, it.nz * r, 1, K.bites, false); if (d >= -.02) return r; r += d; if (r < H - it.s * 2.5 || r < 20) return -1; } return r;
}
function kind(b) { if (b.ice > .5) return 'i'; if (b.sd < 1.5) return 's'; if (b.el > .2) return 'm'; return b.dry > .6 ? 'd' : 'l'; }
function refresh(c, dir, h) {
  const seen = Math.min(c.far, Math.PI * R), ang = seen / R, cosA = Math.cos(Math.min(Math.PI, ang)), n = c.n, on = c.s > h * .062;
  c.at = [dir.x, dir.y, dir.z]; c.on = on; const keep = new Set();
  if (on) for (let f = 0; f < 6; f++) {
    const [N, U, V] = FACE[f], dn = dir.x * N[0] + dir.y * N[1] + dir.z * N[2]; let i0 = 0, i1 = n - 1, j0 = 0, j1 = n - 1;
    if (ang < .6) { if (dn < .25) continue; const a = Math.atan((dir.x * U[0] + dir.y * U[1] + dir.z * U[2]) / dn) * 4 / Math.PI, b = Math.atan((dir.x * V[0] + dir.y * V[1] + dir.z * V[2]) / dn) * 4 / Math.PI, w = ang * 4 / Math.PI * 1.5 + 2 / n;
      i0 = Math.max(0, Math.floor((a - w + 1) / 2 * n)); i1 = Math.min(n - 1, Math.floor((a + w + 1) / 2 * n)); j0 = Math.max(0, Math.floor((b - w + 1) / 2 * n)); j1 = Math.min(n - 1, Math.floor((b + w + 1) / 2 * n)); }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const id = c.i * 1e9 + f * 1e8 + j * 1e4 + i; if (eaten.has(id)) continue; const have = c.items.get(id);
      if (have) { if (have.nx * dir.x + have.ny * dir.y + have.nz * dir.z > cosA - .002) keep.add(id); continue; }
      const rnd = rng(hash(c.i + 1, f, i, j)); if (rnd() > .84 * dens) continue;
      const a = Math.tan(((i + .12 + rnd() * .76) / n * 2 - 1) * Math.PI / 4), b = Math.tan(((j + .12 + rnd() * .76) / n * 2 - 1) * Math.PI / 4); let x = N[0] + U[0] * a + V[0] * b, y = N[1] + U[1] * a + V[1] * b, z = N[2] + U[2] * a + V[2] * b; const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l;
      if (x * dir.x + y * dir.y + z * dir.z < cosA) continue;
      const bi = K.biomeAt(x, y, z), kd = kind(bi); if (kd === 's' && rnd() > .30) continue; if (kd === 'm' && rnd() > .5) continue;
      const ok = c.types.filter(t => TY[t][2].includes(kd)); if (!ok.length) continue; const type = ok[Math.floor(rnd() * ok.length)], pal = TY[type][1];
      if (landmarks.some(m => m.st === 0 && (m.nx - x) ** 2 + (m.ny - y) ** 2 + (m.nz - z) ** 2 < ((m.s * m.foot + c.s * .6) / R) ** 2)) continue;
      const it = plant(id, c.i, type, x, y, z, c.s * (.72 + rnd() * .62), rnd() * 6.283, pal[Math.floor(rnd() * pal.length)]); if (!it) { eaten.add(id); continue; }
      c.items.set(id, it); keep.add(id);
    }
  }
  for (const [id, it] of c.items) if (!keep.has(id) && it.st !== 2) c.items.delete(id); dirty = true;
}
const FOOT = { pyramids: 1.7, colosseum: 1.1, taj: .9, bridge: 1.9, fuji: 1.1, moai: 1.5, henge: 1.1, igloo: .9, pavlova: 1.15, cherry: .7 };
function makeLandmarks() {
  landmarks = []; let i = 0;
  for (const id in S.LM) { const L = S.LM[id], la = L.at[0] * Math.PI / 180, lo = L.at[1] * Math.PI / 180, dx = Math.cos(la) * Math.cos(lo), dy = Math.sin(la), dz = -Math.cos(la) * Math.sin(lo); const it = plant('lm' + i, 9, id, dx, dy, dz, L.size, .6 + i * 1.3, '#ffffff', { sink: .03, rad: L.size * (FOOT[id] || .3) * .6, lm: L.name, foot: FOOT[id] || .35 }); i++; if (it) { it.g = 1; landmarks.push(it); } }
}
function makeClouds() {
  clouds = []; const rnd = rng(99); for (let i = 0; i < 64; i++) { const y = 1 - 2 * (i + .5) / 64, a = i * 2.39996 + rnd(), q = Math.sqrt(1 - y * y); clouds.push({ y, a, q, alt: 46 + rnd() * 34, s: 30 + rnd() * 32, k: i % 3, col: col(['#ffffff', '#ffd3e4', '#ffffff', '#dff0ff', '#ffe3ee'][i % 5]), sp: .0016 + rnd() * .0018, yaw: rnd() * 6.28, st: 0, t: 0, x: 0, y2: 0, z: 0, qn: new T3.Quaternion() }); }
}

/* ---------- drawing ---------- */
function bucket(id, geoF, cap) {
  let b = meshes[id]; if (!b) { const m = new T3.InstancedMesh(geoF(), id.startsWith('cloud') ? cloudMat : mat, cap); m.instanceColor = new T3.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(T3.DynamicDrawUsage); m.instanceColor.setUsage(T3.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = !id.startsWith('cloud') && !(light !== 0 && id.endsWith('~')); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); b = meshes[id] = { m, n: 0, cap }; } return b;
}
const _p = new T3.Vector3(), _s = new T3.Vector3();
function put(id, geoF, cap, pos, q, sx, sy, sz, c) { const b = bucket(id, geoF, cap); if (b.n >= b.cap) return; _m.compose(pos, q, _s.set(sx, sy, sz)); _m.toArray(b.m.instanceMatrix.array, b.n * 16); b.m.instanceColor.setXYZ(b.n, c.r, c.g, c.b); b.n++; }

/* me: planet position, up, Q: planet->world, h: your height, mouth: world point */
function update(dt, me, up, Q, h, mouth, camW, spy, buried) {
  const dir = _w.copy(me).normalize().clone(), t = performance.now() / 1000;
  if (!frozen) for (const c of CL) { const a = c.at, on = c.s > h * .062; if (!a || c.on !== on || Math.acos(Math.min(1, a[0] * dir.x + a[1] * dir.y + a[2] * dir.z)) * R > c.gap * .45) refresh(c, dir, h); }
  if (dirty) { all = []; for (const c of CL) for (const it of c.items.values()) all.push(it); all.push(...landmarks); dirty = false; }
  for (const k in meshes) meshes[k].n = 0;
  let drawn = 0, asleep = 0; const qi = Q.clone().invert(); const mp = _v.copy(mouth).applyQuaternion(qi).add(me).clone(); let removed = false; const lodK = light === 2 ? 6 : light ? 9 : 13;
  for (const it of all) {
    if (it.st === 3) continue;
    if (it.g < 1) it.g = Math.min(1, it.g + dt * 3.2); if (it.wob || it.wv) { for (let r = Math.min(dt, .25); r > 1e-6; r -= .014) { const s = Math.min(r, .014); it.wv += (-it.wob * 210 - it.wv * 9) * s; it.wob += it.wv * s; } if (Math.abs(it.wob) < .002 && Math.abs(it.wv) < .02) it.wob = it.wv = 0; }
    let px = it.x, py = it.y, pz = it.z, sc = it.s * ease(it.g), hop = 0, tilt = 0; const dx = px - me.x, dy = py - me.y, dz = pz - me.z, d2 = dx * dx + dy * dy + dz * dz;
    if (it.st === 2) {                     // flying into the mouth
      it.t += dt / it.dur; const k = Math.min(1, it.t), e = k * k * (3 - 2 * k); px = it.fx + (mp.x - it.fx) * e; py = it.fy + (mp.y - it.fy) * e; pz = it.fz + (mp.z - it.fz) * e; const lift = Math.sin(k * Math.PI) * h * .22 * (1 - .5 * k); px += up.x * lift; py += up.y * lift; pz += up.z * lift; sc *= 1 - .82 * e * e;
      if (it.t >= 1) { it.st = 3; removed = true; gone(it); onEat && onEat(it); continue; }
    } else if (it.st === 1) {              // the cake under it was eaten: fall
      it.vy -= 13 * Math.max(h, it.s * .5) * dt; it.r += it.vy * dt; const d = Planet.density(it.nx * it.r, it.ny * it.r, it.nz * it.r, Math.max(h, it.s * .3)); if (d > -.02 * it.s) { it.r += Math.max(0, Math.min(d, it.s * .4)); it.st = 0; it.wv -= 3.2; it.vy = 0; } if (it.r < 8) { it.st = 3; removed = true; gone(it); continue; } orient(it); px = it.x; py = it.y; pz = it.z;
    } else if (it.alive && d2 < (16 * Math.max(h, it.s)) ** 2 && !spy) {
      walk(it, dt, me, h, Math.sqrt(d2)); px = it.x; py = it.y; pz = it.z; hop = Math.abs(Math.sin(t * it.pace + it.yaw)) * it.s * (it.scared ? .30 : .10); tilt = Math.sin(t * it.pace + it.yaw) * (it.scared ? .22 : .10);
    }
    const rr = it.s * (it.foot || .75) , lift = it.s * .42, cx = px + it.nx * lift, cy = py + it.ny * lift, cz = pz + it.nz * lift;
    if (buried && it.st !== 2 && d2 > (h * 1.6 + it.s * .5) ** 2) { asleep++; continue; }
    if (it.st !== 2 && !Planet.inSight(cx, cy, cz, spy ? rr : rr + (d2 < h * h * 40 ? it.s * .8 : 0))) { asleep++; continue; }
    const dc = Math.sqrt((cx - Planet.V.cam[0]) ** 2 + (cy - Planet.V.cam[1]) ** 2 + (cz - Planet.V.cam[2]) ** 2); if (sc / dc < .0045) { asleep++; continue; }
    _p.set(px - me.x + it.nx * hop, py - me.y + it.ny * hop, pz - me.z + it.nz * hop).applyQuaternion(Q); _q.copy(Q).multiply(it.q); if (tilt) _q.multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), tilt)); if (it.st === 2) _q.multiply(_q2.setFromAxisAngle(_v.set(1, .3, 0).normalize(), it.t * 5));
    const far = dc / it.s > lodK, id = it.type, sy = sc * (1 + it.wob), sx = sc * (1 - it.wob * .5); put(far ? id + '~' : id, () => S.geo(id, far), it.lm ? 1 : far ? 220 : 90, _p, _q, sx, sy, sx, it.col); drawn++;
  }
  // clouds
  for (const c of clouds) {
    if (c.st === 3) continue; c.a += c.sp * dt; const rad = R + c.alt, ca = Math.cos(c.a) * c.q, sa = Math.sin(c.a) * c.q; let x = ca * rad, y = c.y * rad, z = sa * rad, sc = c.s;
    if (c.st === 2) { c.t += dt / .5; const e = Math.min(1, c.t) ** 2; x += (mp.x - x) * e; y += (mp.y - y) * e; z += (mp.z - z) * e; sc *= 1 - .9 * e; if (c.t >= 1) { c.st = 3; onEat && onEat({ type: 'cloud', s: c.s, col: c.col, cloud: true }); continue; } }
    else if (h > 24) { const d = Math.hypot(x - mp.x, y - mp.y, z - mp.z); if (d < h * .62 + c.s * .45) { c.st = 2; c.t = 0; } }
    if (buried && c.st !== 2 || !Planet.inSight(x, y, z, sc * .95)) { asleep++; continue; }
    _q2.setFromUnitVectors(_up, _v.set(ca, c.y, sa)); _q.copy(Q).multiply(_q2).multiply(_q2.setFromAxisAngle(_up, c.yaw)); _p.set(x - me.x, y - me.y, z - me.z).applyQuaternion(Q); const far = _p.distanceTo(camW) / c.s > 7; if (far || light === 2) { S_detail(.55, () => put('cloud' + c.k + '~', () => S.cloudGeo(c.k), 40, _p, _q, sc, sc, sc, c.col)); } else put('cloud' + c.k, () => S.cloudGeo(c.k), 24, _p, _q, sc, sc, sc, c.col); drawn++;
  }
  for (const k in meshes) { const b = meshes[k]; b.m.count = b.n; b.m.visible = b.n > 0; if (b.n) { b.m.instanceMatrix.needsUpdate = true; b.m.instanceColor.needsUpdate = true; b.m.instanceMatrix.clearUpdateRanges(); b.m.instanceMatrix.addUpdateRange(0, b.n * 16); b.m.instanceColor.clearUpdateRanges(); b.m.instanceColor.addUpdateRange(0, b.n * 3); } }
  if (removed) dirty = true; stats.drawn = drawn; stats.asleep = asleep;
}
/* build every model ahead of time, a few per frame, so nothing hiccups later */
function* warm() { for (const id in S.G) { S.geo(id); yield; S.geo(id, true); yield; } for (const id in S.LM) { S.geo(id, true); yield; S.geo(id); yield; } for (let k = 0; k < 3; k++) { S.cloudGeo(k); yield; } }
function S_detail(d, f) { Model.detail = d; f(); Model.detail = 1; }
const ease = t => t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);   // little overshoot
function gone(it) { if (it.cls === 9) landmarks = landmarks.filter(m => m !== it); else { eaten.add(it.key); CL[it.cls].items.delete(it.key); } }

/* gingerbread people and gummy bears: stroll about, run away from hungry babies */
function walk(it, dt, me, h, dist) {
  if (!it.head) { it.head = new T3.Vector3(Math.sin(it.yaw), Math.cos(it.yaw * 1.7), Math.sin(it.yaw * 2.3)); it.pace = 7; it.turn = 0; }
  const scared = h > it.s * .8 && dist < h * 3.4 + it.s * 2; if (scared && !it.scared && it.said !== 1) { it.said = 1; fresh.push(it); } it.scared = scared; const n = _v.set(it.nx, it.ny, it.nz);
  if (scared) it.head.lerp(_p.set(it.x - me.x, it.y - me.y, it.z - me.z).normalize(), Math.min(1, dt * 5)); else { it.turn += (Math.random() - .5) * dt * 6; it.turn *= .98; it.head.applyAxisAngle(n, it.turn * dt); }
  it.head.addScaledVector(n, -it.head.dot(n)).normalize(); const v = (scared ? Math.min(it.s * 2.4, h * 1.5) : it.s * .5) * dt; it.pace = scared ? 17 : 8;
  let x = it.x + it.head.x * v, y = it.y + it.head.y * v, z = it.z + it.head.z * v; const l = Math.sqrt(x * x + y * y + z * z); it.nx = x / l; it.ny = y / l; it.nz = z / l;
  const d = Planet.density(it.nx * it.r, it.ny * it.r, it.nz * it.r, Math.max(h, .3)); it.r += d > 0 ? Math.min(d, it.s * 6 * dt + d * .3) : Math.max(d, -it.s * 5 * dt);
  it.x = it.nx * it.r; it.y = it.ny * it.r; it.z = it.nz * it.r; _q.setFromUnitVectors(_up, _v.set(it.nx, it.ny, it.nz)); _p.copy(it.head).applyQuaternion(_q2.copy(_q).invert()); it.q.copy(_q).multiply(_q2.setFromAxisAngle(_up, Math.atan2(_p.x, _p.z)));
}

/* ---------- eating ---------- */
function fly(it, h) { it.st = 2; it.t = 0; it.fx = it.x + it.nx * it.s * .3; it.fy = it.y + it.ny * it.s * .3; it.fz = it.z + it.nz * it.s * .3; it.dur = .20 + Math.min(.25, it.s / h * .16); }
/* small snacks jump into your mouth as you walk past */
function graze(me, up, h, most) {
  let n = 0; const cx = me.x + up.x * h * .3, cy = me.y + up.y * h * .3, cz = me.z + up.z * h * .3;
  for (const it of all) { if (it.st !== 0 || it.s > h * .46) continue; const dx = it.x - cx, dy = it.y - cy, dz = it.z - cz, r = h * .72 + it.s * .3; if (dx * dx + dy * dy + dz * dz < r * r) { fly(it, h); if (++n >= most) break; } } return n;
}
/* a bite landed: B. returns how many snacks it caught */
/* where to bite it: the middle of a small snack, the nearest part of the trunk of a tall one */
function near(it, x, y, z, h, out) { const c = it.s > h * 1.25 ? Math.min(it.s * .82, Math.max(it.s * .06, (x - it.x) * it.nx + (y - it.y) * it.ny + (z - it.z) * it.nz)) : it.s * .4; return out.set(it.x + it.nx * c, it.y + it.ny * c, it.z + it.nz * c); }
const girth = (it, h) => it.lm ? it.rad * .9 : it.s > h * 1.25 ? Math.max(it.rad, it.s * .08) : it.s * .33;
function bitten(B, h, power, sure) {         // sure: the snack you were reaching for
  let n = 0, big = null;
  for (const it of all) {
    if (it.st > 1) continue; const d = near(it, B.x, B.y, B.z, h, _w).distanceTo(B);
    if (it === sure || d < B.b * .92 + girth(it, h)) {
      if (it.s <= h * 1.25) { fly(it, h); n++; }
      else { it.hp -= Math.min(1, power * Math.pow(h / it.s, 1.35) * .85); it.wv += 2.6; n++; big = it; if (it.hp <= 0) fly(it, h); }
    } else if (d < B.b + it.s * .8 && it.st === 0) { const q = it.r - it.s * .03; if (K.sdBite(B, it.nx * q, it.ny * q, it.nz * q) < 0) { it.st = 1; it.vy = 0; } }
  }
  return { n, big };
}
/* too big to eat in one go: bump into it. returns push in planet space */
function bump(me, up, h, rad, out) {
  out.set(0, 0, 0); let hit = null; for (const it of all) { if (it.st > 1 || it.s < h * .7 || it.alive) continue; const dx = me.x - it.x, dy = me.y - it.y, dz = me.z - it.z, v = dx * it.nx + dy * it.ny + dz * it.nz; if (v < -h || v > it.s * .9) continue; const x = dx - it.nx * v, y = dy - it.ny * v, z = dz - it.nz * v, d = Math.sqrt(x * x + y * y + z * z), r = it.rad * (it.lm ? 1 : Math.max(.55, it.hp)) + rad; if (d < r && d > 1e-5) { const k = (r - d) / d; out.x += x * k; out.y += y * k; out.z += z * k; hit = it; } } return hit;
}

return { init, reset, warm, clearAll() { for (const c of clouds) c.st = 3; for (const c of CL) { c.items.clear(); c.at = [0, 0, 0]; c.on = false; } landmarks = []; all = []; dirty = true; frozen = true; }, update, graze, bitten, near, girth, bump, TY, stats, tune(o) { if (o.dens !== undefined) dens = o.dens; if (o.light !== undefined) { light = o.light ? 2 : dens < 1 ? 1 : 0; for (const k in meshes) if (k.endsWith('~') && !k.startsWith('cloud')) meshes[k].m.castShadow = !light; } for (const c of CL) c.at = null; }, get eaten() { return eaten; }, set eaten(v) { eaten = v; for (const c of CL) { c.items.clear(); c.at = null; } dirty = true; }, get landmarks() { return landmarks; }, dropLandmarks(names) { landmarks = landmarks.filter(m => !names.includes(m.type)); dirty = true; },
  get fresh() { const f = fresh; fresh = []; return f; }, get all() { return all; }, get clouds() { return clouds; }, set clouds(v) { clouds = v; } };
})();
