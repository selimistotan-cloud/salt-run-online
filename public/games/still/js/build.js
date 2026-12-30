// Model building: a Kit collects surfaces, sculpt() turns blended round shapes into a smooth mesh,
// and bake() works out corner shadows and lamp light once, so lamps cost nothing while playing.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, noise3, vsub, vadd, vcross, vlen, vnorm, vdot } from './util.js';
import { L, TILE, TRI } from './tex.js';

const C = new THREE.Color();
export const rgb = c => { if (Array.isArray(c)) return c; C.set(c ?? 0xffffff); return [C.r, C.g, C.b]; };
const layerOf = o => (typeof o.l === 'number' ? o.l : L[o.l || 'plain']) + (o.tri ? TRI : 0);

export class Kit {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.M = []; this.I = []; this.W = null; this.m = null; this.stack = []; }
  get n() { return this.P.length / 3; }
  // run fn with everything it builds moved to (x,y,z), turned by ry/rx/rz and scaled by s
  at(x, y, z, r, fn) {
    const o = typeof r === 'number' ? { ry: r } : r || {}, s = o.s ?? 1;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    this.stack.push([this.m, this.nm]); this.m = this.m ? this.m.clone().multiply(m) : m; this.nm = new THREE.Matrix3().getNormalMatrix(this.m).elements; fn(this);[this.m, this.nm] = this.stack.pop(); return this;
  }
  vert(p, n, u, v, c, l, ao = 1, e = 0) {
    let [x, y, z] = p, [a, b, d] = n;
    if (this.m) {
      const q = this.m.elements, X = x, Y = y, Z = z, A = a, B = b, D = d; x = q[0] * X + q[4] * Y + q[8] * Z + q[12]; y = q[1] * X + q[5] * Y + q[9] * Z + q[13]; z = q[2] * X + q[6] * Y + q[10] * Z + q[14];
      const w = this.nm; a = w[0] * A + w[3] * B + w[6] * D; b = w[1] * A + w[4] * B + w[7] * D; d = w[2] * A + w[5] * B + w[8] * D; const k = Math.hypot(a, b, d) || 1; a /= k; b /= k; d /= k;
    }
    this.P.push(x, y, z); this.N.push(a, b, d); this.T.push(u, v); this.C.push(c[0], c[1], c[2]); this.M.push(l, ao, e, 0); return this.P.length / 3 - 1;
  }
  tri(a, b, c) { this.I.push(a, b, c); }
  // flat patch: corner a, edge vectors U and V, split nu x nv; faces along U x V
  panel(a, U, V, nu = 1, nv = 1, o = {}) {
    const n = vnorm(vcross(U, V)), c = rgb(o.c), l = layerOf(o), lu = vlen(U), lv = vlen(V), b = this.n, ou = o.u0 || 0, ov = o.v0 || 0, k = o.uv || 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = [a[0] + U[0] * s + V[0] * t, a[1] + U[1] * s + V[1] * t, a[2] + U[2] * s + V[2] * t]; let u = (ou + lu * s) * k, v = (ov + lv * t) * k; if (o.turn) [u, v] = [v, u]; this.vert(p, n, u, v, o.shade ? o.shade(c, s, t, p) : c, l, o.ao ?? 1, o.e || 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i; this.I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); } return this;
  }
  // box with softened edges, standing on y = 0 (or centred with mid)
  box(w, h, d, o = {}) {
    const c = rgb(o.c), l = layerOf(o), b0 = o.b ?? .012, b = this.plain && b0 <= .035 ? 0 : Math.min(b0, w * .45, h * .45, d * .45), X = w / 2, Y = h / 2, Z = d / 2, y0 = o.mid ? 0 : Y, x = X - b, y = Y - b, z = Z - b, e = o.e || 0, ao = o.ao ?? 1, k = o.uv || 1, r = o.turn, off = o.u0 ?? (this.n % 97) * .13;
    const put = (p, n, ax) => { let u, v; if (ax === 0) { u = p[2]; v = p[1]; } else if (ax === 1) { u = p[0]; v = p[2]; } else { u = p[0]; v = p[1]; } if (r) [u, v] = [v, u]; return this.vert([p[0], p[1] + y0, p[2]], n, u * k + off, v * k + off, c, l, ao, e); };
    const S = [-1, 1], f = {}, skip = o.skip || '';
    for (const s of S) {
      if (!(s < 0 ? skip.includes('x-') : skip.includes('x+'))) { const n = [s, 0, 0], q = [[s * X, -y, -z], [s * X, y, -z], [s * X, y, z], [s * X, -y, z]].map(p => put(p, n, 0)); s > 0 ? this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.I.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
      if (!(s < 0 ? skip.includes('y-') : skip.includes('y+'))) { const n = [0, s, 0], q = [[-x, s * Y, -z], [x, s * Y, -z], [x, s * Y, z], [-x, s * Y, z]].map(p => put(p, n, 1)); s > 0 ? this.I.push(q[0], q[2], q[1], q[0], q[3], q[2]) : this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
      if (!(s < 0 ? skip.includes('z-') : skip.includes('z+'))) { const n = [0, 0, s], q = [[-x, -y, s * Z], [x, -y, s * Z], [x, y, s * Z], [-x, y, s * Z]].map(p => put(p, n, 2)); s > 0 ? this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.I.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    }
    if (b < .0005) return this;
    const quad = (a, A, g, G, ax) => { const q = [put(a[0], A, ax), put(a[1], A, ax), put(g[1], G, ax), put(g[0], G, ax)]; const fn = vcross(vsub(a[1], a[0]), vsub(g[0], a[0])); vdot(fn, vadd(A, G)) > 0 ? this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.I.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
    for (const s of S) for (const t of S) {
      quad([[s * X, t * y, -z], [s * X, t * y, z]], [s, 0, 0], [[s * x, t * Y, -z], [s * x, t * Y, z]], [0, t, 0], 1);
      quad([[s * X, -y, t * z], [s * X, y, t * z]], [s, 0, 0], [[s * x, -y, t * Z], [s * x, y, t * Z]], [0, 0, t], 2);
      quad([[-x, s * Y, t * z], [x, s * Y, t * z]], [0, s, 0], [[-x, s * y, t * Z], [x, s * y, t * Z]], [0, 0, t], 2);
      for (const g of S) { const q = [put([s * X, t * y, g * z], [s, 0, 0], 2), put([s * x, t * Y, g * z], [0, t, 0], 2), put([s * x, t * y, g * Z], [0, 0, g], 2)]; s * t * g > 0 ? this.I.push(q[0], q[1], q[2]) : this.I.push(q[0], q[2], q[1]); }
    } return this;
  }
  // surface from fn(s,t) -> [x,y,z,u,v,ao?,shade?]; normals follow the finished shape
  grid(nu, nv, fn, o = {}) {
    const c = rgb(o.c), l = layerOf(o), g = [], b = this.n, wrap = o.wrap;
    for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) r.push(fn(i / nu, j / nv, i, j)); g.push(r); }
    const nm = g.map((r, j) => r.map((_, i) => {
      const a = wrap ? g[j][(i + 1) % nu] : g[j][Math.min(nu, i + 1)], q = wrap ? g[j][(i - 1 + nu) % nu] : g[j][Math.max(0, i - 1)], d = g[Math.min(nv, j + 1)][i], e = g[Math.max(0, j - 1)][i]; let n = vcross(vsub(a, q), vsub(d, e)); const k = vlen(n); if (k < 1e-10) return null; n = [n[0] / k, n[1] / k, n[2] / k]; return o.flip ? [-n[0], -n[1], -n[2]] : n;
    }));
    const row = j => { const s = [0, 0, 0]; for (const n of nm[j] || []) if (n) for (let q = 0; q < 3; q++) s[q] += n[q]; return vlen(s) > 1e-6 ? vnorm(s) : null; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = g[j][i], n = nm[j][i] || row(j ? j - 1 : 1) || [0, 1, 0], q = p[6]; this.vert(p, n, p[3], p[4], q == null ? c : [c[0] * q, c[1] * q, c[2] * q], l, (p[5] ?? 1) * (o.ao ?? 1), o.e || 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + 1, e = a + nu + 1, f = e + 1; o.flip ? this.I.push(a, e, d, d, e, f) : this.I.push(a, d, e, d, f, e); } return this;
  }
  // round post from y = 0 to h
  cyl(r0, r1, h, o = {}) {
    const s = o.seg || 12, k = Math.max(r0, r1), cu = o.uv ? TAU * k * o.uv : TAU * k;
    if (!o.open0 || h) this.grid(s, o.rows || 1, (u, v) => { const a = -u * TAU, r = lerp(r0, r1, v); return [Math.cos(a) * r, h * v, Math.sin(a) * r, o.turn ? h * v : u * cu, o.turn ? u * cu : h * v]; }, { ...o, wrap: 1 });
    if (o.caps !== 0) { if (r1 > .001) this.disc(r1, h, 1, s, o); if (r0 > .001 && !o.noBottom) this.disc(r0, 0, -1, s, o); } return this;
  }
  disc(r, y, dir, s, o = {}) {
    const c = rgb(o.capC ?? o.c), l = layerOf({ l: o.capL ?? o.l, tri: o.tri }), b = this.n, k = o.capL === 'rings' ? .487 / r : 1, m = o.capL === 'rings' ? .5 : 0; this.vert([0, y, 0], [0, dir, 0], m, m, c, l, o.ao ?? 1, o.e || 0);
    for (let i = 0; i <= s; i++) { const a = i / s * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; this.vert([x, y, z], [0, dir, 0], x * k + m, z * k + m, c, l, o.ao ?? 1, o.e || 0); }
    for (let i = 0; i < s; i++) dir > 0 ? this.I.push(b, b + i + 2, b + i + 1) : this.I.push(b, b + i + 1, b + i + 2); return this;
  }
  ball(r, o = {}) { const [a, b, c] = Array.isArray(r) ? r : [r, r, r], s = o.seg || 12, t = o.rows || Math.max(4, s >> 1), top = o.top ?? 1; return this.grid(s, t, (u, v) => { const p = -u * TAU, q = (v * top - .5) * Math.PI; return [Math.cos(p) * Math.cos(q) * a, Math.sin(q) * b, Math.sin(p) * Math.cos(q) * c, u * TAU * a, v * Math.PI * b]; }, { ...o, wrap: 1 }); }
  // turned shape from [radius, height] pairs
  lathe(pr, o = {}) { const s = o.seg || 14, n = pr.length - 1; let len = 0; const ls = [0]; for (let i = 0; i < n; i++) { len += Math.hypot(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]); ls.push(len); } const k = Math.max(...pr.map(p => p[0])); return this.grid(s, n, (u, v, i, j) => { const a = -u * TAU, p = pr[j]; return [Math.cos(a) * p[0], p[1], Math.sin(a) * p[0], u * TAU * k, ls[j]]; }, { ...o, wrap: 1 }); }
  // pipe, rope, branch or trunk along points. o.disp(angle, along, t) bends the surface in and out
  tube(pts, rad, o = {}) {
    const seg = o.seg || 8, m = pts.length - 1, R = i => (Array.isArray(rad) ? rad[i] : rad), fr = []; let S = 0; const ls = [0]; for (let i = 0; i < m; i++) { S += vlen(vsub(pts[i + 1], pts[i])); ls.push(S); }
    const t0 = vnorm(vsub(pts[1], pts[0])); let s0 = vnorm(vcross(Math.abs(t0[1]) < .95 ? [0, 1, 0] : [1, 0, 0], t0));
    for (let i = 0; i <= m; i++) { const t = vnorm(vsub(pts[Math.min(m, i + 1)], pts[Math.max(0, i - 1)])); let s = vsub(s0, [t[0] * vdot(s0, t), t[1] * vdot(s0, t), t[2] * vdot(s0, t)]); s = vnorm(s); s0 = s; fr.push([s, vcross(t, s), t]); }
    const rm = Array.isArray(rad) ? Math.max(...rad) : rad, tl = TILE[layerOf(o) % TRI], turns = Math.max(1, Math.round(TAU * rm / tl * (o.fine || 1))), cu = turns * tl, us = cu / (TAU * rm), rings = [[], []];
    this.grid(seg, m, (u, v, i, j) => { const th = u * TAU, [s, b] = fr[j], q = R(j) * (o.disp ? o.disp(th, ls[j], v) : 1), x = Math.cos(th) * q, y = Math.sin(th) * q, p = pts[j]; const w = [p[0] + s[0] * x + b[0] * y, p[1] + s[1] * x + b[1] * y, p[2] + s[2] * x + b[2] * y, u * cu, ls[j] * us + (o.v0 || 0), o.aoF ? o.aoF(th, v) : 1]; if (o.turn) [w[3], w[4]] = [w[4], w[3]]; if (j === 0) rings[0].push(w); if (j === m) rings[1].push(w); return w; }, { ...o, wrap: 1 });
    if (o.ends) for (const e of [0, 1]) this.cap(rings[e], pts[e ? m : 0], e ? fr[m][2] : fr[0][2].map(q => -q), R(e ? m : 0), e, o); return this;
  }
  // sawn log end: rings, a raised bark lip and a rough, slightly hollow cut
  cap(ring, ctr, dir, r, e, o) {
    const n = ring.length - 1, fr = [0, .45, .85, .96, 1], sd = (o.seed || 0) * 7.3 + e * 3.1; const rows = fr.map(f => ring.map((p, i) => { const th = i / n * TAU, x = f * Math.cos(th), y = f * Math.sin(th); let d = (-(1 - f * f) * .1 + (noise3(x * 3 + sd, y * 3, sd) - .5) * .16) * r; if (f > .99) d = -.02 * r; else if (f > .9) d += .03 * r; return [lerp(ctr[0], p[0], f) + dir[0] * d, lerp(ctr[1], p[1], f) + dir[1] * d, lerp(ctr[2], p[2], f) + dir[2] * d, .5 + x * .487, .5 + y * .487]; }));
    this.grid(n, 4, (u, v, i, j) => rows[j][i], { l: o.capL || 'rings', c: o.capC ?? 0xffffff, wrap: 1, flip: e === 1, ao: o.ao });
  }
  // a real log: crooked and lumpy, with bark ridges cut into the shape itself
  log(a, b, r1, r2, o = {}) {
    const sd = o.seed ?? this.n * .37, d = vsub(b, a), len = vlen(d), rows = o.rows || Math.max(3, Math.ceil(len / (o.step || .22))), t = vnorm(d), s = vnorm(vcross(Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0], t)), u = vcross(t, s), bd = (o.bend ?? .03) * len, pts = [], rad = [];
    for (let i = 0; i <= rows; i++) { const q = i / rows, w = Math.sin(q * Math.PI), x = (noise3(q * 2 + sd, sd, 1) - .5) * 2 * bd * w, y = (noise3(sd, q * 2 + sd, 5) - .5) * 2 * bd * w; pts.push([a[0] + d[0] * q + s[0] * x + u[0] * y, a[1] + d[1] * q + s[1] * x + u[1] * y, a[2] + d[2] * q + s[2] * x + u[2] * y]); rad.push(lerp(r1, r2, q) * (1 + (noise3(q * len * 1.7 + sd, 3, sd) - .5) * .16)); }
    const am = o.amp ?? .14, F = o.F || 2.4, G = .26 / Math.max(r1, .06);
    return this.tube(pts, rad, { l: 'bark', seg: 14, ends: true, seed: sd, v0: sd, ...o, disp: (th, z) => { const x = Math.cos(th), y = Math.sin(th), w = (noise3(x * 2 + sd, y * 2, z * G * 2) - .5) * 1.4, g = noise3(x * F + w + sd, y * F - w, z * G); return 1 + (noise3(x * 1.1 + sd, y * 1.1, z * 2.2 + sd) - .5) * .2 + (Math.min(1, Math.abs(g - .5) * 4.4) - .62) * am; } });
  }
  // add a sculpted mesh
  mesh(g, o = {}) { const b = this.n, l = o.l != null ? layerOf(o) : null, tint = o.c != null ? rgb(o.c) : null; for (let i = 0; i < g.P.length / 3; i++) { const c = g.C ? [g.C[i * 3], g.C[i * 3 + 1], g.C[i * 3 + 2]] : [1, 1, 1]; this.vert([g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], [g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]], 0, 0, tint ? [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2]] : c, l ?? (g.L ? g.L[i] : L.plain + TRI), o.ao ?? 1, o.e || 0); } for (const i of g.I) this.I.push(b + i); return this; }

  attrs() {
    const n = this.n, f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k), n8 = new Int8Array(n * 4), c8 = new Uint8Array(n * 4); let cm = 1; for (const c of this.C) if (c > cm) cm = c;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { n8[i * 4 + k] = this.N[i * 3 + k] * 127; c8[i * 4 + k] = clamp(this.C[i * 3 + k]) * 255; }
    const lit = this.lit || new Float32Array(n * 4), dir = this.dir || new Float32Array(n * 3);
    const nb = new THREE.InterleavedBuffer(n8, 4), cb = new THREE.InterleavedBuffer(c8, 4);
    return { position: f(this.P, 3), normal: new THREE.InterleavedBufferAttribute(nb, 3, 0, true), uv: f(this.T, 2), aCol: cm > 1 ? f(this.C, 3) : new THREE.InterleavedBufferAttribute(cb, 3, 0, true), aMat: f(this.M, 4), aLit: new THREE.BufferAttribute(lit, 4), aDir: new THREE.BufferAttribute(dir, 3), ...(this.W ? { aWgt: f(this.W, 3) } : {}) };
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(this.attrs())) g.setAttribute(k, a); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
  // the same vertices split into squares, so anything off screen is skipped
  tiles(size = 14) {
    const at = this.attrs(), buckets = new Map(), P = this.P, I = this.I;
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = Math.floor((P[a] + P[b] + P[c]) / 3 / size) + ',' + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / size); let q = buckets.get(k); if (!q) buckets.set(k, q = []); q.push(I[i], I[i + 1], I[i + 2]); }
    const out = []; for (const idx of buckets.values()) { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(at)) g.setAttribute(k, a); g.setIndex(idx); const bb = new THREE.Box3(), v = new THREE.Vector3(); for (const i of idx) bb.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); out.push(g); } out.forEach((g, i) => { g.userData.cell = [...buckets.keys()][i].split(',').map(Number); g.userData.size = size; }); return out;
  }
}

// ---- baked light ------------------------------------------------------------------------------
const HEMI = []; for (let i = 0; i < 12; i++) { const z = Math.sqrt(1 - (i + .5) / 12 * .92), r = Math.sqrt(1 - z * z), a = i * 2.39996; HEMI.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
const STEP = [.16, .36, .66, 1.05, 1.6], WT = [1, .8, .58, .36, .2];
// solid(x,y,z) says whether a point is inside something; lamps: {x,y,z,r,c:[r,g,b],flick}
export async function bake(kit, solid, lamps, o = {}) {
  const n = kit.n, P = kit.P, N = kit.N, M = kit.M, lit = new Float32Array(n * 4), dir = new Float32Array(n * 3), grid = new Map(), G = 8;
  lamps.forEach(l => { for (let i = Math.floor((l.x - l.r) / G); i <= Math.floor((l.x + l.r) / G); i++) for (let j = Math.floor((l.z - l.r) / G); j <= Math.floor((l.z + l.r) / G); j++) { const k = i * 1000 + j; (grid.get(k) || grid.set(k, []).get(k)).push(l); } });
  const seen = (ax, ay, az, l) => { const dx = l.x - ax, dy = l.y - ay, dz = l.z - az, d = Math.hypot(dx, dy, dz), m = d - (l.skip ?? .35); if (m <= 0) return 1; const k = Math.ceil(m / .22); for (let i = 1; i <= k; i++) { const t = i / k * m / d; if (solid(ax + dx * t, ay + dy * t, az + dz * t)) return 0; } return 1; };
  for (let i = 0; i < n; i++) {
    if (o.tick && i % 12000 === 11999) await o.tick(i / n);
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], off = o.off ?? .2, x = P[i * 3] + nx * off, y = P[i * 3 + 1] + ny * off, z = P[i * 3 + 2] + nz * off;
    let tx, ty, tz; if (Math.abs(ny) < .9) { const k = Math.hypot(nx, nz); tx = -nz / k; ty = 0; tz = nx / k; } else { tx = 1; ty = 0; tz = 0; const q = nx; tx -= nx * q; ty -= ny * q; tz -= nz * q; const k = Math.hypot(tx, ty, tz); tx /= k; ty /= k; tz /= k; } const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    if (M[i * 4 + 2] === 0) { let oc = 0; for (const h of HEMI) { const vx = tx * h[0] + bx * h[1] + nx * h[2], vy = ty * h[0] + by * h[1] + ny * h[2], vz = tz * h[0] + bz * h[1] + nz * h[2]; for (let s = 0; s < 5; s++) if (solid(x + vx * STEP[s], y + vy * STEP[s], z + vz * STEP[s])) { oc += WT[s]; break; } } M[i * 4 + 1] *= clamp(1 - oc / 12 * (o.ao ?? 1.15), .12, 1); }
    let r = 0, g = 0, b = 0, f = 0, X = 0, Y = 0, Z = 0, S = 0; const ls = grid.get(Math.floor(P[i * 3] / G) * 1000 + Math.floor(P[i * 3 + 2] / G));
    if (ls) for (const l of ls) {
      let dx = l.x - P[i * 3], dy = l.y - P[i * 3 + 1], dz = l.z - P[i * 3 + 2]; const d2 = dx * dx + dy * dy + dz * dz, r2 = l.r * l.r; if (d2 > r2) continue; const d = Math.sqrt(d2) || .01; dx /= d; dy /= d; dz /= d; const nl = dx * nx + dy * ny + dz * nz; let k = 1 - d2 / r2; k = k * k / (.45 + .3 * d2); if (l.dir) k *= smooth(l.cone, lerp(l.cone, 1, .6), -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2])); if (k < .0015) continue;
      const v = seen(x, y, z, l); if (!v) continue; const e = k * (Math.max(nl, 0) * .92 + .13), w = e * (l.c[0] + l.c[1] + l.c[2]); r += l.c[0] * e; g += l.c[1] * e; b += l.c[2] * e; X += dx * w; Y += dy * w; Z += dz * w; S += w; if (l.flick) f += w;
    }
    lit[i * 4] = r; lit[i * 4 + 1] = g; lit[i * 4 + 2] = b; lit[i * 4 + 3] = S ? f / S : 0; if (S) { const k = Math.hypot(X, Y, Z) || 1; dir[i * 3] = X / k; dir[i * 3 + 1] = Y / k; dir[i * 3 + 2] = Z / k; }
  }
  kit.lit = lit; kit.dir = dir; return kit;
}
// lamp light at a point in mid-air, for characters and moving things
export function lampAt(x, y, z, solid, lamps, flick = 1) {
  let r = 0, g = 0, b = 0, X = 0, Y = .001, Z = 0; for (const l of lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r) continue; const d = Math.sqrt(d2) || .01; let k = 1 - d2 / (l.r * l.r); k = k * k / (.45 + .3 * d2) * (l.flick ? flick : 1); if (l.dir) k *= smooth(l.cone, lerp(l.cone, 1, .6), -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2]) / d); if (k < .002) continue; const m = d - .4, s = Math.ceil(m / .3); let hit = 0; for (let i = 1; i < s; i++) { const t = i / s * m / d; if (solid(x + dx * t, y + dy * t, z + dz * t)) { hit = 1; break; } } if (hit) continue; r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; const w = k * (l.c[0] + l.c[1] + l.c[2]); X += dx / d * w; Y += dy / d * w; Z += dz / d * w; }
  return [r, g, b, X, Y, Z];
}

// ---- sculpting with blended round shapes --------------------------------------------------------
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sdBall = (x, y, z, a, b, c, r) => Math.hypot(x - a, y - b, z - c) - r;
export const sdEgg = (x, y, z, a, b, c, rx, ry, rz) => { x -= a; y -= b; z -= c; const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
export const sdBone = (x, y, z, a, b, r1, r2) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r1, r2, h); };
export const sdBox = (x, y, z, a, b, c, hx, hy, hz, r = 0) => { const qx = Math.abs(x - a) - hx + r, qy = Math.abs(y - b) - hy + r, qz = Math.abs(z - c) - hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };

// Surface nets: f < 0 is inside. Returns plain arrays; paint(x,y,z,nx,ny,nz) -> { c, l } colours each point.
export function sculpt(f, lo, hi, h, paint, o = {}) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  if (o.field) o.field(F, nx, ny, nz, id); else {
    // coarse look first; only cells near the surface are measured finely
    const s = 4, big = s * h * 1.9; F.fill(1); const cx = Math.ceil(nx / s), cy = Math.ceil(ny / s), cz = Math.ceil(nz / s);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { const d = f(lo[0] + (i * s + s / 2) * h, lo[1] + (j * s + s / 2) * h, lo[2] + (k * s + s / 2) * h), far = Math.abs(d) > big, e = d < 0 ? -1 : 1; for (let c = k * s; c < Math.min(nz, k * s + s); c++) for (let b = j * s; b < Math.min(ny, j * s + s); b++) for (let a = i * s; a < Math.min(nx, i * s + s); a++) F[id(a, b, c)] = far ? e : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
  }
  const P = [], I = [], idx = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [F[id(i, j, k)], F[id(i + 1, j, k)], F[id(i, j + 1, k)], F[id(i + 1, j + 1, k)], F[id(i, j, k + 1)], F[id(i + 1, j, k + 1)], F[id(i, j + 1, k + 1)], F[id(i + 1, j + 1, k + 1)]]; let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; const E = (a, b, ax, ay, az, bx, by, bz) => { if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += ax + (bx - ax) * t; y += ay + (by - ay) * t; z += az + (bz - az) * t; c++; } };
    E(0, 1, 0, 0, 0, 1, 0, 0); E(2, 3, 0, 1, 0, 1, 1, 0); E(4, 5, 0, 0, 1, 1, 0, 1); E(6, 7, 0, 1, 1, 1, 1, 1); E(0, 2, 0, 0, 0, 0, 1, 0); E(1, 3, 1, 0, 0, 1, 1, 0); E(4, 6, 0, 0, 1, 0, 1, 1); E(5, 7, 1, 0, 1, 1, 1, 1); E(0, 4, 0, 0, 0, 0, 0, 1); E(1, 5, 1, 0, 0, 1, 0, 1); E(2, 6, 0, 1, 0, 0, 1, 1); E(3, 7, 1, 1, 0, 1, 1, 1);
    idx[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  const q4 = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[id(i, j, k)] < 0; if (i < nx - 1 && a !== (F[id(i + 1, j, k)] < 0)) q4(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], a);
    if (a !== (F[id(i, j + 1, k)] < 0)) q4(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], a);
    if (a !== (F[id(i, j, k + 1)] < 0)) q4(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], a);
  }
  const n = P.length / 3, N = new Float32Array(n * 3);
  if (o.meshNormals) { // normals from the triangles themselves, cheaper for big rock walls
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += X; N[q + 1] += Y; N[q + 2] += Z; } }
    for (let i = 0; i < n; i++) { const k = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= k; N[i * 3 + 1] /= k; N[i * 3 + 2] /= k; }
  } else for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], e = h * .4, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), k = Math.hypot(a, b, c) || 1; N[i * 3] = a / k; N[i * 3 + 1] = b / k; N[i * 3 + 2] = c / k; }
  const r = { P, N, I }; if (paint) { r.C = []; r.L = []; for (let i = 0; i < n; i++) { const q = paint(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); r.C.push(...rgb(q.c)); r.L.push(typeof q.l === 'number' ? q.l : L[q.l || 'plain'] + TRI); } } return r;
}
