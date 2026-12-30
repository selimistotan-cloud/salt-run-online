/* Eat The Earth - the planet
   A tree of cake blocks: small, detailed ones near you, big ones far away.
   Only blocks the character can actually see are drawn. Anything behind you, or hidden
   over the horizon, sleeps until you look at it. */
const Planet = (function () {
'use strict';
const BASE = document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, '') : 'js/';   // the worker sits next to this file
const T3 = THREE, K = CakeCore, R = K.R, NB = K.N;
const ROOT = 2048;

let group, material, workers = [], idle = [], local = false, nextId = 1, jobs = new Map(), localQueue = [];
let root, frame = 0, occ = R - 5, detail = 6.5, sCap = 8, reach = 1.25, aoD = 0.3, shadowAll = true;
let near = [], nearAt = [1e9, 0, 0], nearN = -1;
const stats = { drawn: 0, asleep: 0, blocks: 0, tris: 0, waiting: 0 };

/* ---------- start ---------- */
function init(mat, map, nWorkers) {
  group = new T3.Group(); group.updateMatrixWorld = () => {}; material = mat;   // blocks set their own place in the world
  K.setMap(map.w, map.h, map.bytes);
  try {
    for (let i = 0; i < nWorkers; i++) {
      const w = new Worker(BASE + 'baker.js'); w.busy = 0; w.onmessage = onBaked; w.onerror = err => { console.warn('baker failed', err && err.message); fallback(); };
      w.postMessage({ t: 'map', w: map.w, h: map.h, bytes: map.bytes }); workers.push(w);
    }
  } catch (e) { fallback(); }
  reset();
}
function fallback() {                      // no workers allowed here: bake on the page, a little each frame
  if (local) return; local = true; workers.forEach(w => { try { w.terminate(); } catch (e) {} }); workers = [];
  jobs.forEach(n => { n.busy = false; }); jobs.clear(); if (texNow) texNow();
}
function reset() {
  if (root) prune(root, true); root = node(-ROOT / 2, -ROOT / 2, -ROOT / 2, ROOT);
  K.bites = []; send({ t: 'bites', list: [] }); occ = R - 5; nearN = -1; near = [];
  massInit();
}
function send(m) { for (const w of workers) w.postMessage(m); }

/* ---------- blocks ---------- */
function node(x, y, z, S) {
  const h = S / 2, cx = x + h, cy = y + h, cz = z + h, rho = h * 1.7321, rc = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1e-6;
  let has = !(rc - rho > K.HMAX || rc + rho < K.HMIN);
  if (has && S < 200) { const H = K.height(cx / rc, cy / rc, cz / rc, S / NB); has = Math.abs(rc - H) < rho * 2.6 + 3; }
  if (!has) for (const B of K.bites) if (touches(B, cx, cy, cz, rho)) { has = true; break; }
  return { x, y, z, S, cx, cy, cz, rho, has, kids: null, mesh: null, ready: false, empty: false, dirty: false, busy: false, drawn: -9, seen: 0, bs: null, tris: 0 };
}
function touches(B, cx, cy, cz, rho) {
  const X = cx - B.x, Y = cy - B.y, Z = cz - B.z, d = Math.sqrt(X * X + Y * Y + Z * Z); return d < B.b + rho && d + rho > B.i;
}
function freeMesh(n) { if (n.mesh) { group.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; } }
function prune(n, all) { if (n.kids) { for (const k of n.kids) prune(k, true); n.kids = null; } if (all) { freeMesh(n); n.dead = true; n.ready = false; } }

function onBaked(e) {
  if (e.data.tex) { texDone && texDone(e.data); this.busy--; return; }
  this.busy--; finish(e.data.id, e.data.r);
}
let texDone = null, texNow = null;
function bakeTextures(size) {
  return new Promise(res => {
    if (local || !workers.length) { setTimeout(() => res({ tex: CakeTextures.make(size), size }), 0); return; }
    let done = false; texDone = d => { if (!done) { done = true; res(d); } }; texNow = () => { if (!done) { done = true; res({ tex: CakeTextures.make(size), size }); } }; workers[workers.length - 1].busy++; workers[workers.length - 1].postMessage({ t: 'tex', size });
    setTimeout(texNow, 12000);
  });
}
function finish(id, r) {
  const n = jobs.get(id); jobs.delete(id); if (!n) return; n.busy = false; if (n.dead) return;
  n.ready = true; n.empty = !r;
  if (!r) { freeMesh(n); return; }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.BufferAttribute(r.pos, 3)); g.setAttribute('nor', new T3.BufferAttribute(r.nor, 4, true)); g.setAttribute('aux', new T3.BufferAttribute(r.aux, 2));
  g.setIndex(new T3.BufferAttribute(r.idx, 1)); n.bs = r.bs; n.tris = r.idx.length / 3;
  g.boundingSphere = new T3.Sphere(new T3.Vector3(r.bs[0] - n.x, r.bs[1] - n.y, r.bs[2] - n.z), r.bs[3]);
  if (n.mesh) { n.mesh.geometry.dispose(); n.mesh.geometry = g; }
  else { const m = new T3.Mesh(g, material); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.visible = false; m.node = n; n.mesh = m; group.add(m); }
}

/* ---------- choose blocks, then draw only the ones in sight ---------- */
const V = { p: [0, 0, 0], S0: 2, planes: new Float64Array(24), cam: [0, 0, 0], sun: [0, 1, 0], shadowR: 0, spy: false };
let want = [], show = [];
function boxDist(n) {
  const dx = Math.max(n.x - V.p[0], 0, V.p[0] - n.x - n.S), dy = Math.max(n.y - V.p[1], 0, V.p[1] - n.y - n.S), dz = Math.max(n.z - V.p[2], 0, V.p[2] - n.z - n.S);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function sphereInView(x, y, z, r) {
  const P = V.planes; for (let i = 0; i < 20; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false; return true;
}
function overHorizon(x, y, z, r) {         // hidden behind the solid middle of the Earth?
  const c = V.cam, O = occ - r; if (O <= 0) return false;
  const dx = x - c[0], dy = y - c[1], dz = z - c[2], L = dx * dx + dy * dy + dz * dz; if (L < 1e-6) return false;
  let t = -(c[0] * dx + c[1] * dy + c[2] * dz) / L; if (t <= 0) return false; if (t > 1) t = 1;
  const a = c[0] + dx * t, b = c[1] + dy * t, d = c[2] + dz * t; return a * a + b * b + d * d < O * O;
}
function inSight(x, y, z, r) { return sphereInView(x, y, z, r) && !overHorizon(x, y, z, r); }

function ask(n, d) {
  if (n.busy) return; const v = n.bs ? inSight(n.bs[0], n.bs[1], n.bs[2], n.bs[3]) : inSight(n.cx, n.cy, n.cz, n.rho);
  n.pri = (v ? 0 : 5000) + (n.dirty && n.drawn >= frame - 2 ? -300 : 0) + d / n.S * 10 - Math.log2(n.S); want.push(n);
}
function usable(n) { return !n.has || (n.ready && (!n.dirty || n.drawn >= frame - 1)); }
function put(n) { if (n.mesh && !n.empty) show.push(n); }
function visit(n) {
  if (!n.has) return; n.seen = frame;
  const d = boxDist(n), split = n.S > V.S0 && (n.S > 256 || d < reach * n.S);
  if (split) {
    if (!n.kids) { const h = n.S / 2; n.kids = []; for (let i = 0; i < 8; i++) n.kids.push(node(n.x + (i & 1 ? h : 0), n.y + (i & 2 ? h : 0), n.z + (i & 4 ? h : 0), h)); }
    let ok = true; if (n.S <= 256) for (const k of n.kids) if (!usable(k)) { ok = false; k.seen = frame; ask(k, d); }
    if (ok) { for (const k of n.kids) visit(k); return; }
    if (n.ready && !n.dirty) { put(n); return; }
    if (n.S <= 256 && !n.ready) ask(n, d - 20);
    for (const k of n.kids) if (k.ready) visit(k); return;
  }
  if (n.ready && !n.dirty) { put(n); return; }
  ask(n, d);
  if (n.kids && n.kids.every(usable) && n.kids.some(k => k.drawn >= frame - 2 || k.kids)) { for (const k of n.kids) visit(k); return; }
  put(n);
}

const _f = new T3.Frustum(), _pm = new T3.Matrix4(), _v = new T3.Vector3();
/* me: planet-space position, q: planet->world turn, size: how tall you are */
function update(camera, me, q, size, sunDir, spy) {
  frame++; V.p[0] = me.x; V.p[1] = me.y; V.p[2] = me.z; V.spy = spy;
  const s0 = Math.min(sCap, Math.max(0.125, Math.pow(2, Math.floor(Math.log2(size / detail))))); V.S0 = s0 * NB; aoD = 0.32 * Math.pow(2, Math.round(Math.log2(size)));
  // sight pyramid and camera, turned into planet space
  _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_pm);
  const qi = q.clone().invert();
  for (let i = 0; i < 5; i++) { const pl = _f.planes[i < 4 ? i : 5]; _v.copy(pl.normal).applyQuaternion(qi); const o = i * 4; V.planes[o] = _v.x; V.planes[o + 1] = _v.y; V.planes[o + 2] = _v.z; V.planes[o + 3] = pl.constant - (_v.x * me.x + _v.y * me.y + _v.z * me.z); }
  _v.copy(camera.position).applyQuaternion(qi); V.cam[0] = _v.x + me.x; V.cam[1] = _v.y + me.y; V.cam[2] = _v.z + me.z;
  _v.copy(sunDir).applyQuaternion(qi); V.sun[0] = _v.x; V.sun[1] = _v.y; V.sun[2] = _v.z; V.shadowR = size * 9;
  want.length = 0; show.length = 0; visit(root);
  // hide everything, wake only what is in sight
  for (const m of group.children) m.visible = false;
  const e = _pm.makeRotationFromQuaternion(q).elements; let drawn = 0, tris = 0;
  for (const n of show) {
    n.drawn = frame; const b = n.bs, see = inSight(b[0], b[1], b[2], b[3]);
    let shadowOnly = false;
    if (!see && !spy) {                    // just out of view, but its shadow falls into view
      const X = b[0] - me.x, Y = b[1] - me.y, Z = b[2] - me.z;
      if (X * X + Y * Y + Z * Z < (V.shadowR * 0.6 + b[3]) ** 2) for (let k = 1; k <= 3 && !shadowOnly; k++) { const t = -k * size * 1.6; shadowOnly = sphereInView(b[0] + V.sun[0] * t, b[1] + V.sun[1] * t, b[2] + V.sun[2] * t, b[3]); }
    }
    if (see || shadowOnly) {
      const m = n.mesh, w = m.matrixWorld.elements; m.visible = true; m.castShadow = shadowAll || n.S <= V.S0; m.frustumCulled = !spy;
      for (let i = 0; i < 12; i++) w[i] = e[i]; w[15] = 1;
      const X = n.x - me.x, Y = n.y - me.y, Z = n.z - me.z; w[12] = e[0] * X + e[4] * Y + e[8] * Z; w[13] = e[1] * X + e[5] * Y + e[9] * Z; w[14] = e[2] * X + e[6] * Y + e[10] * Z;
      if (see) { drawn++; tris += n.tris; }
    }
  }
  stats.drawn = drawn; stats.blocks = show.length; stats.asleep = show.length - drawn; stats.tris = tris; stats.waiting = want.length;
  dispatch(); if (frame % 90 === 0) tidy(root);
}
function dispatch() {
  if (!want.length && !localQueue.length) return;
  want.sort((a, b) => a.pri - b.pri);
  if (local) {
    const t0 = performance.now(); for (const n of want) { if (performance.now() - t0 > 7) break; n.dirty = false; jobs.set(nextId, n); finish(nextId++, K.meshBlock(n.x, n.y, n.z, n.S / NB, aoD)); } return;
  }
  for (const n of want) {
    let w = null; for (const k of workers) if (k.busy < 3 && (!w || k.busy < w.busy)) w = k; if (!w) break;
    if (n.busy) continue; n.busy = true; n.dirty = false; jobs.set(nextId, n); w.busy++; w.postMessage({ t: 'mesh', id: nextId++, x: n.x, y: n.y, z: n.z, s: n.S / NB, ao: aoD });
  }
}
function tidy(n) {                         // forget blocks nobody has needed for a while
  if (!n.kids) return; let old = true; for (const k of n.kids) { tidy(k); if (frame - k.seen < 500) old = false; }
  if (old || n.S <= V.S0 / 2) { if (n.S < 256) prune(n, false); }
}

/* ---------- eating ---------- */
function mark(n, B) {
  if (!touches(B, n.cx, n.cy, n.cz, n.rho + n.S * 0.25)) {
    const X = n.cx - B.x, Y = n.cy - B.y, Z = n.cz - B.z, d = Math.sqrt(X * X + Y * Y + Z * Z);
    if (d + n.rho * 1.25 < B.i) { prune(n, false); if (n.ready) { freeMesh(n); n.empty = true; n.dirty = false; } n.has = false; }   // swallowed whole
    return;
  }
  n.has = true; if (B.b >= 0.75 * n.S / NB) n.dirty = true;
  if (n.kids) for (const k of n.kids) mark(k, B);
}
function carve(B) {
  // forget bites that this one swallows
  const keep = K.bites.filter(o => { const X = o.x - B.x, Y = o.y - B.y, Z = o.z - B.z; return Math.sqrt(X * X + Y * Y + Z * Z) + o.b > B.i; });
  if (keep.length < K.bites.length - 24) { keep.push(B); K.bites = keep; send({ t: 'bites', list: keep }); } else { K.bites.push(B); send({ t: 'bite', b: B }); }
  mark(root, B); const c = Math.sqrt(B.x * B.x + B.y * B.y + B.z * B.z); occ = Math.max(0, Math.min(occ, c - B.b)); nearN = -1;
  massBite(B);
}
function forgetSmall(minR) {               // tiny old bites are too small to see once you're a giant
  const keep = K.bites.filter(b => b.b >= minR); if (keep.length < K.bites.length - 40) { K.bites = keep; send({ t: 'bites', list: keep }); nearN = -1; }
}
function setBites(list) { K.bites = list; send({ t: 'bites', list }); prune(root, true); root = node(-ROOT / 2, -ROOT / 2, -ROOT / 2, ROOT); massInit(); occ = R - 5; for (const B of list) { const c = Math.hypot(B.x, B.y, B.z); occ = Math.max(0, Math.min(occ, c - B.b)); massBite(B); } nearN = -1; }

/* solid cake at this point? positive = how deep inside */
function density(x, y, z, size) {
  if (nearN !== K.bites.length || Math.abs(x - nearAt[0]) + Math.abs(y - nearAt[1]) + Math.abs(z - nearAt[2]) > size * 3) {
    nearAt = [x, y, z]; nearN = K.bites.length; near = K.bites.filter(B => { const X = B.x - x, Y = B.y - y, Z = B.z - z, r = B.b + size * 7.5; return X * X + Y * Y + Z * Z < r * r; });
  }
  return K.density(x, y, z, size * 0.12, near, false);
}

/* only the bites near a spot: for drawing the sliced face quickly */
let localB = []; function focus(x, y, z, r) { localB = K.bites.filter(B => { const X = B.x - x, Y = B.y - y, Z = B.z - z, q = B.b + r; return X * X + Y * Y + Z * Z < q * q; }); }
function hollow(x, y, z) { let d = 1e9; for (let i = 0; i < localB.length; i++) { const B = localB[i], X = x - B.x, Y = y - B.y, Z = z - B.z, far = d + B.b; if (far > 0 && X * X + Y * Y + Z * Z > far * far) continue; const s = K.sdBite(B, x, y, z); if (s < d) d = s; } return d; }

/* ---------- how much is left, and which way is down ---------- */
const G = 80, GS = 1360 / G, solid = new Uint8Array(G * G * G), BL = 10, bm = new Float32Array(BL * BL * BL * 4); let total = 1, left = 1, solid0 = null;
const gp = i => (i + 0.5) * GS - 680;
function massInit() {
  if (!solid0) {
    solid0 = new Uint8Array(G * G * G); let i = 0;
    for (let k = 0; k < G; k++) for (let j = 0; j < G; j++) for (let a = 0; a < G; a++, i++) { const x = gp(a), y = gp(j), z = gp(k), r = Math.sqrt(x * x + y * y + z * z); solid0[i] = r < K.HMIN ? 1 : r > K.HMAX ? 0 : K.height(x / r, y / r, z / r, 8) > r ? 1 : 0; }
  }
  solid.set(solid0); bm.fill(0); total = 0; let i = 0;
  for (let k = 0; k < G; k++) for (let j = 0; j < G; j++) for (let a = 0; a < G; a++, i++) if (solid[i]) { total++; const b = (((k >> 3) * BL + (j >> 3)) * BL + (a >> 3)) * 4; bm[b]++; bm[b + 1] += gp(a); bm[b + 2] += gp(j); bm[b + 3] += gp(k); }
  left = total;
}
function massBite(B) {
  const lo = v => Math.max(0, Math.floor((v - B.b + 680) / GS)), hi = v => Math.min(G - 1, Math.ceil((v + B.b + 680) / GS));
  for (let k = lo(B.z), k1 = hi(B.z); k <= k1; k++) for (let j = lo(B.y), j1 = hi(B.y); j <= j1; j++) for (let a = lo(B.x), a1 = hi(B.x); a <= a1; a++) {
    const i = (k * G + j) * G + a; if (!solid[i]) continue; const x = gp(a), y = gp(j), z = gp(k); if (K.sdBite(B, x, y, z) >= 0) continue;
    solid[i] = 0; left--; const b = (((k >> 3) * BL + (j >> 3)) * BL + (a >> 3)) * 4; bm[b]--; bm[b + 1] -= x; bm[b + 2] -= y; bm[b + 3] -= z;
  }
}
/* up = away from the cake that's still there */
function upAt(p, out) {
  const r = Math.hypot(p.x, p.y, p.z) || 1, eaten = 1 - left / total, w = Math.min(1, Math.max(0, (eaten - 0.08) / 0.3));
  let x = p.x / r, y = p.y / r, z = p.z / r;
  if (w > 0 && left > 0) {
    let gx = 0, gy = 0, gz = 0; const soft = 90 * 90;
    for (let b = 0; b < bm.length; b += 4) { const m = bm[b]; if (m < 0.5) continue; const dx = bm[b + 1] / m - p.x, dy = bm[b + 2] / m - p.y, dz = bm[b + 3] / m - p.z, d = dx * dx + dy * dy + dz * dz + soft, f = m / (d * Math.sqrt(d)); gx += dx * f; gy += dy * f; gz += dz * f; }
    const l = Math.hypot(gx, gy, gz); if (l > 1e-9) { x += (-gx / l - x) * w; y += (-gy / l - y) * w; z += (-gz / l - z) * w; }
  }
  return out.set(x, y, z).normalize();
}
/* biggest lump left: where the last pieces are */
function lump() { let best = 0, o = null; for (let b = 0; b < bm.length; b += 4) if (bm[b] > best) { best = bm[b]; o = [bm[b + 1] / best, bm[b + 2] / best, bm[b + 3] / best, best]; } return o; }

return { init, reset, update, carve, focus, hollow, setBites, forgetSmall, density, upAt, lump, inSight, bakeTextures, stats, V,
  tune(o) { if (o.detail) detail = o.detail; if (o.reach) reach = o.reach; if (o.cap) sCap = o.cap; if (o.shadowAll !== undefined) shadowAll = o.shadowAll; },
  get eaten() { return 1 - left / total; }, get group() { return group; }, get waiting() { return want.length + jobs.size; }, get occluder() { return occ; }, get solidGrid() { return { G, GS, solid, solid0 }; }, get isLocal() { return local; } };
})();
