/* Eat The Earth - model kit
   Small helpers that turn simple shapes into painted, textured, ready-to-draw models. */
const Model = (function () {
'use strict';
const T3 = THREE, L = CakeTextures.LAYERS, lin = h => { const c = new T3.Color(h); return [c.r, c.g, c.b]; };
const v3 = (x, y, z) => new T3.Vector3(x, y, z);

/* surface presets: [texture, roughness, bump, softness, metal, glow] */
const S = {
  frost: [L.frost, 0.42, 0.55, 0.6, 0, 0], cream: [L.cream, 0.45, 0.5, 0.8, 0, 0], sponge: [L.sponge, 0.9, 0.8, 0.3, 0, 0], cookie: [L.cookie, 0.8, 0.75, 0.2, 0, 0],
  wafer: [L.wafer, 0.75, 0.8, 0.25, 0, 0], choc: [L.choc, 0.3, 0.4, 0.15, 0, 0], candy: [L.glaze, 0.12, 0.10, 0.7, 0, 0], sugar: [L.sugar, 0.45, 0.8, 0.8, 0, 0],
  jelly: [L.glaze, 0.1, 0.25, 1.0, 0, 0.0], skin: [L.soft, 0.55, 0.0, 0.75, 0, 0], cloth: [L.cloth, 0.95, 0.35, 0.35, 0, 0], paper: [L.soft, 0.85, 0.0, 0.4, 0, 0],
  steel: [L.soft, 0.17, 0.0, 0, 1, 0], steelDull: [L.glaze, 0.34, 0.12, 0, 1, 0], gold: [L.glaze, 0.2, 0.06, 0, 1, 0], plastic: [L.glaze, 0.24, 0.05, 0.35, 0, 0], rubber: [L.soft, 0.6, 0.0, 0.2, 0, 0],
  wood: [L.frost, 0.55, 0.16, 0.1, 0, 0], enamel: [L.glaze, 0.1, 0.05, 0.1, 0, 0], eye: [L.soft, 0.06, 0.0, 0, 0, 0], glowing: [L.soft, 0.6, 0, 0, 0, 0.55], comb: [L.comb, 0.2, 0.8, 0.6, 0, 0], rosette: [L.rosette, 0.45, 0.8, 0.7, 0, 0]
};

/* paint a geometry: o = { c: colour or function(x,y,z,nx,ny,nz)->[r,g,b], s: surface preset, tint: 0..1 how much instance colour applies, at,[rot],[sc] } */
function paint(g, o) {
  if (g.index && o.flat) g = g.toNonIndexed(); if (o.flat) g.computeVertexNormals();
  if (o.sc !== undefined) { const s = o.sc; Array.isArray(s) ? g.scale(s[0], s[1], s[2]) : g.scale(s, s, s); if (Array.isArray(s)) fixNormals(g); }
  if (o.rot) { g.rotateX(o.rot[0]); g.rotateY(o.rot[1]); g.rotateZ(o.rot[2]); }
  if (o.at) g.translate(o.at[0], o.at[1], o.at[2]);
  const P = g.attributes.position, Nn = g.attributes.normal, n = P.count, col = new Float32Array(n * 3), su = new Uint8Array(n * 4), gl = new Uint8Array(n * 2), s = o.s || S.candy;
  const fixed = typeof o.c === 'function' ? null : lin(o.c || '#ffffff');
  for (let i = 0; i < n; i++) {
    const c = fixed || o.c(P.getX(i), P.getY(i), P.getZ(i), Nn.getX(i), Nn.getY(i), Nn.getZ(i)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    su[i * 4] = s[0] * 16; su[i * 4 + 1] = s[1] * 255; su[i * 4 + 2] = s[2] * 255; su[i * 4 + 3] = s[3] * 255;
    gl[i * 2] = s[5] > 0 ? 128 + s[5] * 127 : s[4] * 127; gl[i * 2 + 1] = (o.tint || 0) * 255;
  }
  const r = new T3.BufferGeometry(); r.setAttribute('position', new T3.BufferAttribute(new Float32Array(P.array), 3)); r.setAttribute('normal', new T3.BufferAttribute(new Float32Array(Nn.array), 3));
  r.setAttribute('color', new T3.BufferAttribute(col, 3)); r.setAttribute('surf', new T3.BufferAttribute(su, 4, true)); r.setAttribute('glow', new T3.BufferAttribute(gl, 2, true));
  if (g.index) r.setIndex(g.index); else { const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; r.setIndex(new T3.BufferAttribute(ix, 1)); }
  if (g.attributes.skinIndex) { r.setAttribute('skinIndex', g.attributes.skinIndex); r.setAttribute('skinWeight', g.attributes.skinWeight); }
  return r;
}
function fixNormals(g) { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); } }
function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const out = new T3.BufferGeometry(), keys = Object.keys(list[0].attributes), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (const k of keys) { const a0 = list[0].attributes[k], A = new a0.array.constructor(nv * a0.itemSize); let o = 0; for (const g of list) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T3.BufferAttribute(A, a0.itemSize, a0.normalized)); }
  let o = 0, b = 0; for (const g of list) { const I = g.index; for (let i = 0; i < I.count; i++) idx[o++] = I.getX(i) + b; b += g.attributes.position.count; }
  out.setIndex(new T3.BufferAttribute(idx, 1)); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}
const build = parts => merge(parts.map(([g, o]) => paint(g, o)));

/* shapes (K < 1 builds a lighter version for things far away) */
let K = 1; const k = (n, lo) => K === 1 ? n : Math.max(lo, Math.round(n * K));
const sphere = (r, a = 14, b = 10) => new T3.SphereGeometry(r, k(a, 5), k(b, 4));
const cyl = (r1, r2, h, a = 14, open = false, hs = 1) => new T3.CylinderGeometry(r1, r2, h, k(a, 4), hs, open);
const cap = (r, l, a = 4, b = 10) => new T3.CapsuleGeometry(r, l, k(a, 1), k(b, 4));
const torus = (R, r, a = 8, b = 20, arc) => new T3.TorusGeometry(R, r, k(a, 4), k(b, 8), arc);
const lathe = (pts, a = 18) => new T3.LatheGeometry(pts.map(p => new T3.Vector2(p[0], p[1])), k(a, 6));
/* make sure a turned shape faces outwards */
function outward(g) { const P = g.attributes.position, N = g.attributes.normal; let y = 0, s = 0; for (let i = 0; i < P.count; i++) y += P.getY(i); y /= P.count; for (let i = 0; i < P.count; i++) s += N.getX(i) * P.getX(i) + N.getZ(i) * P.getZ(i) + N.getY(i) * (P.getY(i) - y); if (s < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return g; }
/* smooth lathe through a few control points */
const pot = (pts, a = 18, n = 16) => { const c = new T3.SplineCurve(pts.map(p => new T3.Vector2(p[0], p[1]))); return outward(new T3.LatheGeometry(c.getPoints(k(n, 5)).map(p => new T3.Vector2(Math.max(0, p.x), p.y)), k(a, 6))); };
const tube = (pts, r, n = 20, b = 8, closed = false) => new T3.TubeGeometry(new T3.CatmullRomCurve3(pts.map(p => v3(p[0], p[1], p[2])), closed), k(n, 2), r, k(b, 3), closed);
/* tube whose thickness changes along the way */
function taper(pts, rf, n = 20, b = 8) {
  n = k(n, 3); b = k(b, 3);
  const c = new T3.CatmullRomCurve3(pts.map(p => v3(p[0], p[1], p[2]))), g = new T3.TubeGeometry(c, n, 1, b, false), P = g.attributes.position, q = v3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const r = rf(i / n); for (let j = 0; j <= b; j++) { const k = i * (b + 1) + j; P.setXYZ(k, q.x + (P.getX(k) - q.x) * r, q.y + (P.getY(k) - q.y) * r, q.z + (P.getZ(k) - q.z) * r); } }
  return g;
}
function rbox(w, h, d, r = 0.05, n = 2) {     // rounded box
  if (K < 1) return new T3.BoxGeometry(w, h, d);
  const g = new T3.BoxGeometry(1, 1, 1, n + 2, n + 2, n + 2), P = g.attributes.position, N = g.attributes.normal, hs = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i) * 2, P.getY(i) * 2, P.getZ(i) * 2], q = p.map((v, k) => { const lim = n / (n + 2); return Math.abs(v) <= lim + 1e-6 ? [v / lim * hs[k], 0] : [Math.sign(v) * hs[k], Math.sign(v) * (Math.abs(v) - lim) / (1 - lim)]; });
    let x = q[0][1], y = q[1][1], z = q[2][1]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    P.setXYZ(i, q[0][0] + x * r, q[1][0] + y * r, q[2][0] + z * r); if (l > 1e-6) N.setXYZ(i, x, y, z);
  }
  return g;
}
function extrude(pts, depth, bevel = 0.02, holes, curve = 6) {
  const s = Array.isArray(pts) ? new T3.Shape(pts.map(p => new T3.Vector2(p[0], p[1]))) : pts; if (holes) holes.forEach(h => s.holes.push(new T3.Path(h.map(p => new T3.Vector2(p[0], p[1])))));
  const g = new T3.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: K < 1 ? 1 : 2, curveSegments: k(curve, 2), steps: 1 }); g.translate(0, 0, -depth / 2); return g;
}

/* organic shapes: mesh any distance function (used for the baby, gummy bears ...) */
function organic(f, min, max, res) {
  if (K < 1) res *= 1.75;
  const nx = Math.ceil((max[0] - min[0]) / res) + 1, ny = Math.ceil((max[1] - min[1]) / res) + 1, nz = Math.ceil((max[2] - min[2]) / res) + 1;
  const D = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i; D.fill(1);
  const big = 4; // coarse pass: skip empty space
  for (let k = 0; k < nz; k += big) for (let j = 0; j < ny; j += big) for (let i = 0; i < nx; i += big) {
    const c = f(min[0] + (i + big / 2) * res, min[1] + (j + big / 2) * res, min[2] + (k + big / 2) * res), far = Math.abs(c) > res * big * 1.35;
    for (let c2 = k; c2 < Math.min(nz, k + big); c2++) for (let b = j; b < Math.min(ny, j + big); b++) for (let a = i; a < Math.min(nx, i + big); a++) D[at(a, b, c2)] = far ? c : f(min[0] + a * res, min[1] + b * res, min[2] + c2 * res);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = []; const e = res * 0.5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0; const d = [0, 1, 2, 3, 4, 5, 6, 7].map(q => D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    const c = d.filter(v => v < 0).length; if (c === 0 || c === 8) continue;
    for (const [a, b] of EDGES) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    let x = min[0] + (i + sx / n) * res, y = min[1] + (j + sy / n) * res, z = min[2] + (k + sz / n) * res;
    for (let it = 0; it < 2; it++) {
      let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), g = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, g) || 1; a /= l; b /= l; g /= l;
      if (it === 0) { const v = f(x, y, z), m = Math.max(-res, Math.min(res, v)); x -= a * m; y -= b * m; z -= g * m; } else nor.push(a, b, g);
    }
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z);
  }
  const q = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, d, c, a, c, b) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== D[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== D[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const sd = {
  ball: (x, y, z, c, r) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r,
  egg: (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], g = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + g * g), h = Math.hypot(a / r[0], b / r[1], g / r[2]); return h < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k * (k - 1) / h; },
  bone: (x, y, z, a, b, r1, r2) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t); },
  smin: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  smax: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }
};
return { set detail(v) { K = v; }, get detail() { return K; }, S, lin, paint, merge, build, sphere, cyl, cap, torus, lathe, pot, tube, taper, rbox, extrude, organic, sd };
})();
