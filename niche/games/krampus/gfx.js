// Noise, procedural PBR textures, geometry helpers and the post pipeline.
import * as THREE from 'three';

/* ---------- noise ---------- */
const hh = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sm = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, x) => sm(clamp((x - a) / (b - a)));
export const lerp = mix;
export function noise3(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z);
  return mix(mix(mix(hh(X, Y, Z), hh(X + 1, Y, Z), u), mix(hh(X, Y + 1, Z), hh(X + 1, Y + 1, Z), u), v),
    mix(mix(hh(X, Y, Z + 1), hh(X + 1, Y, Z + 1), u), mix(hh(X, Y + 1, Z + 1), hh(X + 1, Y + 1, Z + 1), u), v), w);
}
export function fbm(x, y, z = 0, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z + i * 7.3); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s / (1 - a * 2 + .0001) * 1; }
// tileable 2D noise: u,v in 0..1, px/py = integer periods
function tn(u, v, px, py, s) {
  const x = u * px, y = v * py, X = Math.floor(x), Y = Math.floor(y), a = sm(x - X), b = sm(y - Y);
  const x0 = ((X % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((Y % py) + py) % py, y1 = (y0 + 1) % py;
  return mix(mix(hh(x0, y0, s), hh(x1, y0, s), a), mix(hh(x0, y1, s), hh(x1, y1, s), a), b);
}
function tf(u, v, px, py, s, o = 4) { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * tn(u, v, px, py, s + i * 13); t += a; px *= 2; py *= 2; a *= .5; } return r / t; }
let _s = 7;
export const srand = s => { _s = s | 0; };
export const rnd = (a = 1, b) => { _s = (Math.imul(_s, 1664525) + 1013904223) | 0; const r = (_s >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); };

/* ---------- procedural textures: every surface gets colour + normal + roughness ---------- */
const defs = {
  snow: [512, 2.2, (u, v, o) => { const a = tf(u, v, 6, 6, 1, 6), b = tf(u, v, 40, 40, 2, 3), c = .84 + .14 * a; o[0] = c * .95; o[1] = c * .98; o[2] = c * 1.03; o[3] = a * .8 + b * .3; o[4] = .55 + .35 * b; }],
  road: [256, 1.6, (u, v, o) => { const a = tf(u, v, 48, 48, 3, 3), b = tf(u, v, 4, 4, 4, 4), c = .12 + .1 * a * b + .05 * b; o[0] = c; o[1] = c * 1.02; o[2] = c * 1.08; o[3] = a; o[4] = .5 + .4 * a; }],
  siding: [256, 3, (u, v, o) => { const f = (v * 6) % 1, g = tf(u, v, 3, 90, 5, 3), c = (.72 + .2 * g) * (f < .07 ? .4 : 1) * (.93 + .07 * f); o[0] = o[1] = o[2] = c; o[3] = (f < .07 ? 0 : 1.15 - f * .55) + g * .1; o[4] = .6 + .3 * g; }],
  planks: [512, 2.6, (u, v, o) => { const n = 6, i = Math.floor(u * n), f = (u * n) % 1, off = hh(i, 3, 9), vv = (v + off) % 1, g = tf(u, vv, 60, 3, 6 + i, 4), k = tf(u, vv, 14, 2, 20 + i, 2), gap = f < .035 || f > .965 || vv < .006, c = (.36 + .34 * g + .14 * k) * (.8 + .35 * hh(i, 1, 2)) * (gap ? .25 : 1); o[0] = c * 1.05; o[1] = c * .76; o[2] = c * .5; o[3] = gap ? 0 : .8 + .25 * g; o[4] = gap ? .95 : .42 + .3 * g; }],
  wood: [256, 1.3, (u, v, o) => { const w = tf(u, v, 3, 3, 8, 2), r = Math.sin((u * 9 + w * 3) * 6.283) * .5 + .5, g = tf(u, v, 80, 4, 9, 3), c = .42 + .2 * g + .1 * r; o[0] = c * 1.02; o[1] = c * .72; o[2] = c * .46; o[3] = g * .6; o[4] = .4 + .25 * g; }],
  brick: [512, 4, (u, v, o) => { const R = 10, C = 5, r = Math.floor(v * R), x = u * C + (r % 2) * .5, i = ((Math.floor(x) % C) + C) % C, fx = x - Math.floor(x), fy = (v * R) % 1, e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy) + (tf(u, v, 30, 30, 11, 3) - .5) * .1, m = smooth(.06, .15, e), t = hh(i, r, 5), g = tf(u, v, 40, 40, 12, 4), b = .55 + .5 * t; o[0] = mix(.42, .5 * b + .12 * g, m); o[1] = mix(.4, .21 * b + .08 * g, m); o[2] = mix(.38, .16 * b + .06 * g, m); o[3] = m * (.8 + .2 * t) + g * .18; o[4] = mix(.95, .7 + .2 * g, m); }],
  shingle: [256, 4, (u, v, o) => { const R = 8, r = Math.floor(v * R), x = u * 8 + (r % 2) * .5, i = ((Math.floor(x) % 8) + 8) % 8, fx = x - Math.floor(x), fy = (v * R) % 1, t = hh(i, r, 8), g = tf(u, v, 40, 40, 14, 3), gap = fx < .05 || fy < .07, c = (.2 + .16 * t + .1 * g) * (gap ? .3 : 1); o[0] = c * .95; o[1] = c; o[2] = c * 1.1; o[3] = gap ? 0 : 1 - fy * .5 + t * .15; o[4] = .8; }],
  bark: [512, 5, (u, v, o) => { const w = tf(u, v, 6, 3, 30, 3), a = Math.abs(tn(u + w * .07, v, 16, 3, 31) * 2 - 1), b = Math.abs(tn(u + w * .05, v, 34, 9, 32) * 2 - 1), h = Math.min(1, a * 1.25) * .7 + b * .3, g = tf(u, v, 60, 40, 33, 3), l = tf(u, v, 5, 5, 34, 3), c = .1 + .33 * h * (.6 + .5 * g); o[0] = c * 1.05; o[1] = c * .86 + (l > .6 ? .03 : 0); o[2] = c * .68; o[3] = h + g * .12; o[4] = .95 - .15 * h; }],
  rings: [512, 2.4, (u, v, o) => { const x = u - .5, y = v - .5, d = Math.hypot(x, y) * 2, a = Math.atan2(y, x), w = noise3(x * 5 + 9, y * 5 + 9, 1) * .13 + noise3(x * 22, y * 22, 3) * .025, k = (d + w) * 17, r = Math.pow(Math.abs(Math.sin(k * 3.1416)), .8), ck = Math.abs(Math.sin(a * 3.5 + noise3(d * 6, 1, 5) * 1.6)), cr = ck < .05 * (1.1 - d) + .012 && d > .08, g = noise3(x * 120, y * 120, 2), bk = smooth(.9, .95, d + w * .25), c = (.3 + .4 * r + .12 * g - .1 * (1 - smooth(0, .5, d))) * (cr ? .3 : 1); o[0] = mix(c * 1.08, .16, bk); o[1] = mix(c * .8, .12, bk); o[2] = mix(c * .5, .09, bk); o[3] = (cr ? 0 : .6 + .3 * r + .15 * g) * (1 - bk) + bk * .3; o[4] = .8; }],
  paper: [256, .8, (u, v, o) => { const s = Math.floor(u * 8) % 2, fx = (u * 4) % 1 - .5, fy = (v * 4 + Math.floor(u * 4) * .5) % 1 - .5, a = Math.atan2(fy, fx), d = Math.hypot(fx * 1.5, fy), m = d < .2 + .1 * Math.cos(a * 4) && d > .07, g = tf(u, v, 5, 5, 40, 4), c = (.62 + .1 * s + (m ? .16 : 0)) * (.72 + .4 * g); o[0] = o[1] = o[2] = c; o[3] = (m ? .7 : .4) + g * .2; o[4] = m ? .55 : .85; }],
  cloth: [256, 2, (u, v, o) => { const w = (Math.sin(u * 6.283 * 64) * .5 + .5) * .5 + (Math.sin(v * 6.283 * 64) * .5 + .5) * .5, g = tf(u, v, 8, 8, 42, 4), c = .5 + .25 * w + .25 * g; o[0] = o[1] = o[2] = c; o[3] = w * .6 + g * .3; o[4] = .95; }],
  metal: [256, 1, (u, v, o) => { const g = tf(u, v, 60, 60, 50, 3), r = tf(u, v, 6, 6, 51, 5), k = smooth(.55, .7, r); const c = .5 + .15 * g; o[0] = mix(c, .3 + g * .1, k); o[1] = mix(c, .18, k); o[2] = mix(c, .1, k); o[3] = g * .3 + k * .4; o[4] = mix(.35 + .2 * g, .95, k); }],
  hide: [512, 4, (u, v, o) => { const w = tf(u, v, 5, 5, 60, 3), a = Math.abs(tn(u + w * .1, v + w * .08, 14, 14, 61) * 2 - 1), b = Math.abs(tn(u, v + w * .1, 40, 40, 62) * 2 - 1), h = Math.pow(a, .6) * .6 + Math.pow(b, .5) * .4, g = tf(u, v, 9, 9, 63, 4), c = .3 + .4 * h * (.5 + g * .8); o[0] = o[1] = o[2] = c + .12; o[3] = h; o[4] = .4 + .4 * g; }],
  horn: [256, 4, (u, v, o) => { const r = Math.sin((v * 12 + tf(u, v, 4, 4, 70, 2) * .5) * 6.283) * .5 + .5, g = tf(u, v, 50, 6, 71, 3), c = .28 + .28 * r + .25 * g; o[0] = c; o[1] = c * .88; o[2] = c * .72; o[3] = r * .8 + g * .3; o[4] = .45 + .3 * g; }],
};
export const texNames = Object.keys(defs);
const cache = {};
export function tex(name, scale = 1) {
  if (cache[name]) return cache[name];
  let [N, str, fn] = defs[name]; N = Math.round(N * scale);
  const C = new Uint8ClampedArray(N * N * 4), H = new Float32Array(N * N), Rg = new Uint8ClampedArray(N * N * 4), Nm = new Uint8ClampedArray(N * N * 4), o = [0, 0, 0, 0, 0];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    fn(x / N, y / N, o); const k = i * 4; C[k] = o[0] * 255; C[k + 1] = o[1] * 255; C[k + 2] = o[2] * 255; C[k + 3] = 255; H[i] = o[3]; Rg[k] = 255; Rg[k + 1] = o[4] * 255; Rg[k + 2] = 0; Rg[k + 3] = 255;
  }
  const S = str * N / 512;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const l = H[y * N + (x + N - 1) % N], r = H[y * N + (x + 1) % N], d = H[((y + N - 1) % N) * N + x], u = H[((y + 1) % N) * N + x];
    let nx = (l - r) * S, ny = (d - u) * S; const q = 1 / Math.hypot(nx, ny, 1), k = i * 4; Nm[k] = (nx * q * .5 + .5) * 255; Nm[k + 1] = (ny * q * .5 + .5) * 255; Nm[k + 2] = (q * .5 + .5) * 255; Nm[k + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return cache[name] = { map: mk(C, 1), normalMap: mk(Nm), roughnessMap: mk(Rg) };
}
export function pbr(name, o = {}) {
  const { s = 1, n = 1, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ ...tex(name), roughness: 1, metalness: 0, vertexColors: true, ...rest });
  m.normalScale.set(n, n); m.userData.s = s; return m;
}

/* ---------- geometry ---------- */
export function geoFrom(pos, idx, uv, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (idx) g.setIndex(idx); g.computeVertexNormals(); return g;
}
const boxes = {};
export function rbox(w, h, d, r = .04) { // bevelled box
  const key = [w, h, d, r].join(); if (boxes[key]) return boxes[key];
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, S = [w, h, d];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], q = [], e = [];
    for (let k = 0; k < 3; k++) { const H = S[k] / 2, s = Math.sign(v[k]); q[k] = s * (H - r); e[k] = Math.abs(v[k]) > .4 ? s : 0; }
    const L = Math.hypot(...e) || 1; p.setXYZ(i, q[0] + e[0] / L * r, q[1] + e[1] / L * r, q[2] + e[2] / L * r); n.setXYZ(i, e[0] / L, e[1] / L, e[2] / L);
  }
  return boxes[key] = g;
}
const cub = {};
export const box = (w, h, d) => cub[[w, h, d]] || (cub[[w, h, d]] = new THREE.BoxGeometry(w, h, d));
// tube along points with a radius per point and noise displacement
export function tube(pts, rad, o = {}) {
  const { sub = 4, rs = 10, amp = 0, fr = 3, seed = 0, col, ridge = 0, uvs = 1, flat = 1 } = o;
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N = (pts.length - 1) * sub, F = c.computeFrenetFrames(N, false), P = [], U = [], C = [], I = [], v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * (rad.length - 1), k = Math.min(rad.length - 2, Math.floor(a)), r = mix(rad[k], rad[k + 1], sm(a - k)); c.getPoint(t, v);
    for (let j = 0; j <= rs; j++) {
      const th = j / rs * 6.28318, cs = Math.cos(th), sn = Math.sin(th) * flat, nx = F.normals[i].x * cs + F.binormals[i].x * sn, ny = F.normals[i].y * cs + F.binormals[i].y * sn, nz = F.normals[i].z * cs + F.binormals[i].z * sn;
      let R = r; if (amp) R *= 1 + amp * (fbm((v.x + nx * r) * fr + seed, (v.y + ny * r) * fr, (v.z + nz * r) * fr, 3) * 2 - 1); if (ridge) R *= 1 + .13 * Math.sin(t * ridge * 6.283);
      P.push(v.x + nx * R, v.y + ny * R, v.z + nz * R); U.push(j / rs * uvs, t * uvs * 2); if (col) { const q = col(t); C.push(q[0], q[1], q[2]); } else C.push(1, 1, 1);
      if (i < N && j < rs) { const q = i * (rs + 1) + j; I.push(q, q + 1, q + rs + 1, q + 1, q + rs + 2, q + rs + 1); }
    }
  }
  const g = geoFrom(P, I, U, C), n = g.attributes.normal; // weld the seam
  for (let i = 0; i <= N; i++) { const a = i * (rs + 1), b = a + rs, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
export function blob(rx, ry, rz, o = {}) {
  const { seg = 28, amp = .12, fr = 4, seed = 0, col = [1, 1, 1], f } = o, g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)), p = g.attributes.position, C = [];
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (fbm(x * fr + seed, y * fr, z * fr, 4) * 2 - 1); let q = [x * rx * k, y * ry * k, z * rz * k]; if (f) q = f(...q); p.setXYZ(i, ...q); C.push(...col); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _sc = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _sc.set(sx, sy, sz));
// merge [geo, matrix?, colour?] items
export function merge(list) {
  const P = [], N = [], U = [], C = [];
  for (const [g0, m, c] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = g.attributes.color; if (m) _n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i); _n.fromBufferAttribute(n, i); if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_n3).normalize(); }
      P.push(_v.x, _v.y, _v.z); N.push(_n.x, _n.y, _n.z); u ? U.push(u.getX(i), u.getY(i)) : U.push(0, 0); const a = c || [1, 1, 1]; k ? C.push(k.getX(i) * a[0], k.getY(i) * a[1], k.getZ(i) * a[2]) : C.push(...a);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
// static scenery batcher: one mesh per material per block of street, world-space UVs, baked ground occlusion
export class Batch {
  constructor() { this.b = new Map(); this.M = new THREE.Matrix4(); }
  add(mat, g0, x, y, z, o = {}) {
    const m = mat4(x, y, z, o.rx, o.ry, o.rz, o.s || 1).premultiply(this.M), g = g0.index ? g0.toNonIndexed() : g0; _n3.getNormalMatrix(m);
    const cx = m.elements[12], key = mat.uuid + Math.floor((cx + 62) / 37), c = o.c || [1, 1, 1], S = mat.userData.s || 1; let B = this.b.get(key); if (!B) this.b.set(key, B = { mat, P: [], N: [], U: [], C: [], cast: o.cast !== false });
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = g.attributes.color, ao = o.ao === undefined ? 1 : o.ao;
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(m); _n.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); B.P.push(_v.x, _v.y, _v.z); B.N.push(_n.x, _n.y, _n.z);
      if (o.uv) B.U.push(u.getX(i), u.getY(i)); else { const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z); if (o.turn) ay > ax && ay > az ? B.U.push(_v.z * S, _v.x * S) : ax > az ? B.U.push(_v.y * S, _v.z * S) : B.U.push(_v.y * S, _v.x * S); else ay > ax && ay > az ? B.U.push(_v.x * S, _v.z * S) : ax > az ? B.U.push(_v.z * S, _v.y * S) : B.U.push(_v.x * S, _v.y * S); }
      const a = ao ? .55 + .45 * clamp(_v.y / .7) : 1; B.C.push(c[0] * a * (k ? k.getX(i) : 1), c[1] * a * (k ? k.getY(i) : 1), c[2] * a * (k ? k.getZ(i) : 1));
    }
  }
  build(scene) {
    for (const B of this.b.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.C, 3));
      const m = new THREE.Mesh(g, B.mat); m.castShadow = B.cast && !B.mat.transparent; m.receiveShadow = true; scene.add(m);
    } this.b.clear();
  }
}

/* ---------- a log: displaced bark, bent trunk, knots, cracked end grain ---------- */
export function logGeo(L, R, seed) {
  const rs = 30, ls = 22, P = [], U = [], C = [], I = [], bend = .035 * (noise3(seed, 1) - .5) * 4, ka = noise3(seed, 5) * 6.28, kx = (noise3(seed, 8) - .5) * L * .6;
  const rad = (th, x) => {
    const cx = Math.cos(th), cy = Math.sin(th), w = fbm(cx * 1.2 + seed, cy * 1.2, x * 2, 3) * .22, rg = Math.abs(noise3(cx * 5 + seed, cy * 5, x * 2.6) * 2 - 1), fine = Math.abs(noise3(cx * 11, cy * 11 + seed, x * 6) * 2 - 1);
    let da = Math.abs(((th - ka + 9.42) % 6.283) - 3.1416), k = Math.exp(-(da * da * 14 + (x - kx) * (x - kx) * 260)); return R * (.84 + w + .14 * rg + .05 * fine + .34 * k);
  };
  for (let i = 0; i <= ls; i++) for (let j = 0; j <= rs; j++) {
    const x = (i / ls - .5) * L, th = j / rs * 6.28318, r = rad(j === rs ? 0 : th, x), b = bend * (1 - 4 * x * x / L / L); P.push(x, Math.sin(th) * r + b, Math.cos(th) * r); U.push(j / rs, x / L * .6);
    const g = .55 + .55 * clamp((r / R - .8) * 2.6); C.push(g, g, g); if (i < ls && j < rs) { const q = i * (rs + 1) + j; I.push(q, q + rs + 1, q + 1, q + 1, q + rs + 1, q + rs + 2); }
  }
  const nb = I.length;
  for (const s of [-1, 1]) for (let k = 0; k <= 5; k++) for (let j = 0; j <= rs; j++) { // domed, chipped cut face
    if (!k && !j) var base = P.length / 3; const f = k / 5, th = j / rs * 6.28318, r = rad(j === rs ? 0 : th, s * L / 2) * f, y = Math.sin(th) * r, z = Math.cos(th) * r;
    P.push(s * (L / 2 + (1 - f) * .004 + (k < 5 ? (noise3(y * 60, z * 60, seed) - .5) * .012 : 0)), y, z); U.push(.5 + Math.cos(th) * f * .5, .5 + Math.sin(th) * f * .5); C.push(1, 1, 1);
    if (k < 5 && j < rs) { const q = base + k * (rs + 1) + j; s < 0 ? I.push(q, q + rs + 1, q + 1, q + 1, q + rs + 1, q + rs + 2) : I.push(q, q + 1, q + rs + 1, q + 1, q + rs + 2, q + rs + 1); }
  }
  const g = geoFrom(P, I, U, C); g.addGroup(0, nb, 0); g.addGroup(nb, I.length - nb, 1); return g;
}

/* ---------- post: volumetric light + ambient occlusion, bloom, colour grading ---------- */
const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const MAXV = 8;
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    const V2 = () => new THREE.Vector2(), sh = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, ...o });
    this.vol = sh({ tD: { value: null }, ip: { value: new THREE.Matrix4() }, iv: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, px: { value: V2() }, t: { value: 0 }, pj: { value: 1 },
      lp: { value: Array.from({ length: MAXV }, () => new THREE.Vector4()) }, lc: { value: Array.from({ length: MAXV }, () => new THREE.Vector3()) }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, 1) }, tc: { value: new THREE.Vector3() }, md: { value: new THREE.Vector3(0, 1, 0) }, mc: { value: new THREE.Vector3() }, ao: { value: 1 }, fs: { value: V2() } }, `
      varying vec2 vU;uniform sampler2D tD;uniform mat4 ip,iv;uniform vec3 cp,tp,td,tc,md,mc;uniform vec2 px;uniform float t,pj,ao;uniform vec4 lp[${MAXV}];uniform vec3 lc[${MAXV}];
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
      uniform vec2 fs;vec3 vp(vec2 u){u=(floor(u*fs)+.5)/fs;float d=texture2D(tD,u).r;vec4 p=ip*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}
      void main(){vec3 p=vp(vU);float D=length(p);vec3 rd=normalize((iv*vec4(p,0.)).xyz);vec2 g4=mod(floor(gl_FragCoord.xy),4.);float j=fract((g4.x+g4.y*4.)*.618034+.03);
        vec3 s=vec3(0.);
        for(int i=0;i<${MAXV};i++){if(lc[i].r+lc[i].g+lc[i].b<=0.)continue;vec3 q=cp-lp[i].xyz;float b=dot(rd,q),c=dot(q,q),k=1./sqrt(max(c-b*b,.015));float a=k*(atan((D+b)*k)-atan(b*k));vec3 np=cp+rd*clamp(-b,0.,D);float n=.55+.9*ns(np*.8+vec3(t*.25,-t*.1,t*.12));s+=lc[i]*a*n*exp(-max(0.,length(np-lp[i].xyz)-lp[i].w)*.35);}
        if(tc.r>0.){float L=min(D,16.),st=L/12.;for(int i=0;i<12;i++){float d=(float(i)+j)*st;vec3 w=cp+rd*d,v=w-tp;float l=length(v),c=dot(v/l,td);s+=tc*smoothstep(.86,.985,c)*st*(.35+1.1*ns(w*1.7+vec3(t*.3,t*.05,0.)))/(1.+l*l*.12);}}
        float mg=max(dot(rd,md),0.);s+=mc*(1.-exp(-min(D,120.)*.012))*(pow(mg,8.)*.5+.08)*(.6+.8*ns(cp*.05+rd*3.+t*.03));
        float o=0.;if(ao>0.&&D<45.){vec3 n=normalize(cross(dFdx(p),dFdy(p)));float R=clamp(.55*pj/-p.z,.004,.16);float a=j*6.283;for(int i=0;i<10;i++){float f=(float(i)+.6)/10.;a+=2.4;vec2 u=vU+vec2(cos(a)*px.y/px.x,sin(a))*R*f;vec3 v=vp(u)-p;float q=dot(v,v);o+=max(0.,dot(v,n)-.02-.004*D)/(q+.02)*step(q,1.2);}o=clamp(1.-o*.17*ao,0.,1.);o=mix(o,1.,smoothstep(25.,45.,D));}else o=1.;
        if(!(dot(s,s)<1e9))s=vec3(0.);gl_FragColor=vec4(s,o);}`);
    this.down = sh({ tS: { value: null }, px: { value: V2() }, th: { value: 0 } }, 'varying vec2 vU;uniform sampler2D tS;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(tS,vU).rgb*.5;if(!(dot(c,c)<1e9))c=vec3(0.);c+=(texture2D(tS,vU+px).rgb+texture2D(tS,vU-px).rgb+texture2D(tS,vU+vec2(px.x,-px.y)).rgb+texture2D(tS,vU+vec2(-px.x,px.y)).rgb)*.125;if(th>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.6,l);}gl_FragColor=vec4(c,1.);}');
    this.up = sh({ tS: { value: null }, px: { value: V2() }, k: { value: 1 } }, 'varying vec2 vU;uniform sampler2D tS;uniform vec2 px;uniform float k;void main(){vec2 a=px,b=vec2(px.x,-px.y);vec3 c=texture2D(tS,vU).rgb*.25+(texture2D(tS,vU+a).rgb+texture2D(tS,vU-a).rgb+texture2D(tS,vU+b).rgb+texture2D(tS,vU-b).rgb)*.0625+(texture2D(tS,vU+vec2(a.x,0.)).rgb+texture2D(tS,vU-vec2(a.x,0.)).rgb+texture2D(tS,vU+vec2(0.,a.y)).rgb+texture2D(tS,vU-vec2(0.,a.y)).rgb)*.125;gl_FragColor=vec4(c*k,1.);}', { blending: THREE.AdditiveBlending, transparent: true });
    this.fin = sh({ tS: { value: null }, tV: { value: null }, tB: { value: null }, vp: { value: V2() }, t: { value: 0 }, ex: { value: 1.25 }, bl: { value: .9 }, cold: { value: 0 }, fear: { value: 0 }, hurt: { value: 0 }, red: { value: 0 }, blk: { value: 0 }, as: { value: 1 } }, `
      varying vec2 vU;uniform sampler2D tS,tV,tB;uniform vec2 vp;uniform float t,ex,bl,cold,fear,hurt,red,blk,as;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 c=vU-.5;float r2=dot(c,c);vec2 u=vU+c*r2*fear*.12*sin(t*9.);float ca=.0012+.009*fear*r2*4.;
        vec3 s=vec3(texture2D(tS,u+c*ca).r,texture2D(tS,u).g,texture2D(tS,u-c*ca).b);
        vec4 v=vec4(0.);v+=texture2D(tV,u+vp*vec2(1.,1.));v+=texture2D(tV,u+vp*vec2(-1.,1.));v+=texture2D(tV,u+vp*vec2(1.,-1.));v+=texture2D(tV,u-vp);v*=.25;
        s=s*v.a+v.rgb+texture2D(tB,u).rgb*bl;s*=ex;
        s=aces(s);float l=dot(s,vec3(.299,.587,.114));
        s=mix(s,s*mix(vec3(.78,1.02,1.16),vec3(1.1,1.,.88),smoothstep(.04,.55,l)),.85); // teal shadows, warm lights
        s=mix(vec3(l),s,1.12-.45*fear);s=mix(s,s*vec3(1.25,.72,.68),red*.6);
        s+=vec3(.004,.007,.010);
        vec2 q=vec2(c.x*as,c.y);float e=max(abs(c.x),abs(c.y))*2.;float fr=n(q*14.)*.5+n(q*37.)*.3+abs(n(q*vec2(60.,23.))-.5)*.5;s=mix(s,vec3(.62,.78,.9)*(.35+l),smoothstep(1.25-cold*.75,1.5-cold*.55,e+fr*.5)*cold);
        s*=1.-smoothstep(.12,.62,r2)*(.75+.25*fear);s=mix(s,vec3(.35,0.,0.),hurt*smoothstep(.02,.4,r2+hurt*.1));
        s+=(h(vU*913.+fract(t)*7.)-.5)*(.011+.03*fear);s*=1.-blk;
        s=mix(s*12.92,1.055*pow(max(s,0.),vec3(1./2.4))-.055,step(.0031308,s));gl_FragColor=vec4(s,1.);}`);
    this.rt = []; this.white = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.white.needsUpdate = true;
  }
  size(w, h, ql) {
    this.dispose(); const HF = THREE.HalfFloatType, L = THREE.LinearFilter, mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: HF, minFilter: L, magFilter: L, depthBuffer: false, ...o });
    this.main = mk(w, h, { depthBuffer: true, samples: ql > 1 ? 4 : ql ? 2 : 0 }); this.main.depthTexture = new THREE.DepthTexture(w | 0, h | 0, THREE.UnsignedIntType);
    const d = ql > 1 ? 2 : 3; this.v = mk(w / d, h / d); this.mips = []; let a = w / 2, b = h / 2; for (let i = 0; i < (ql ? 6 : 5); i++) { this.mips.push(mk(a, b)); a /= 2; b /= 2; }
    this.rt = [this.main, this.v, ...this.mips]; this.ql = ql;
  }
  dispose() { for (const r of this.rt) { r.depthTexture?.dispose(); r.dispose(); } this.rt = []; }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.autoClear = true; r.setRenderTarget(this.main); r.render(scene, cam); r.autoClear = false;
    const v = this.vol.uniforms; v.tD.value = this.main.depthTexture; v.ip.value.copy(cam.projectionMatrixInverse); v.iv.value.copy(cam.matrixWorld); v.cp.value.setFromMatrixPosition(cam.matrixWorld); v.px.value.set(this.v.width, this.v.height); v.fs.value.set(this.main.width, this.main.height); v.pj.value = cam.projectionMatrix.elements[5] * .5; v.ao.value = this.ql ? 1 : 0; this.pass(this.vol, this.v);
    let s = this.main; const d = this.down.uniforms; this.mips.forEach((m, i) => { d.tS.value = s.texture; d.px.value.set(1 / s.width, 1 / s.height); d.th.value = i ? 0 : .9; this.pass(this.down, m); s = m; });
    const u = this.up.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i]; u.tS.value = a.texture; u.px.value.set(1 / a.width, 1 / a.height); u.k.value = .82; this.pass(this.up, this.mips[i - 1]); }
    const f = this.fin.uniforms; f.tS.value = this.main.texture; f.tV.value = this.v.texture; f.tB.value = this.mips[0].texture; f.vp.value.set(1 / this.v.width, 1 / this.v.height); f.as.value = cam.aspect; this.pass(this.fin, null);
  }
}
