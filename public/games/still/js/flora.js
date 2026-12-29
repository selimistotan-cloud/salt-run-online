// Leaves: one painted picture sheet, and builders for pine crowns, ferns, bushes, reeds and grass.
import * as THREE from 'three';
import { TAU, lerp, clamp, makeRng, hash2 } from './util.js';
import { U, foliageMaterial, cardShadow } from './gfx.js';
import { rgb } from './build.js';

const CELL = 256, GRID = 4;
export const CARD = { pine: 0, pine2: 1, fern: 2, leaf: 3, twig: 4, reed: 5, vine: 6, herb: 7, leaf2: 8, needles: 9 };

export function leafSheet() {
  const S = CELL * GRID, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), R = makeRng(41);
  const cell = (i, fn) => { g.save(); g.translate((i % GRID) * CELL, Math.floor(i / GRID) * CELL); g.beginPath(); g.rect(2, 2, CELL - 4, CELL - 4); g.clip(); g.lineCap = 'round'; fn(); g.restore(); };
  const tone = (h, s, l) => `hsl(${h + R.range(-7, 7)},${s + R.range(-8, 8)}%,${clamp(l + R.range(-9, 9), 5, 92)}%)`;
  // pine branch lying along the cell from bottom centre to top
  for (const [id, sd] of [[CARD.pine, 0], [CARD.pine2, 1]]) cell(id, () => {
    const spray = (x, y, a, len, w, dep) => {
      const n = Math.ceil(len / 4); let px = x, py = y, an = a; const pts = []; for (let i = 0; i < n; i++) { an += R.range(-.05, .05) + (dep ? .008 : 0); px += Math.cos(an) * 4; py += Math.sin(an) * 4; pts.push([px, py, an]); }
      g.strokeStyle = '#4a3626'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
      pts.forEach((p, i) => { const t = i / n, l = (dep ? 19 : 15) * (1 - t * .45); for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const b = p[2] + s * R.range(.45, 1.0), k = l * R.range(.75, 1.15); g.strokeStyle = tone(112, 18, 24 + t * 26 + q * 9); g.lineWidth = R.range(1.4, 2.3); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(b) * k, p[1] + Math.sin(b) * k); g.stroke(); } });
      if (!dep) { const m = sd ? 8 : 9; for (let i = 1; i < m; i++) { const p = pts[Math.floor(n * i / m)], s = i % 2 ? 1 : -1, t = i / m; if (p) spray(p[0], p[1], p[2] + s * lerp(1, .5, t), (sd ? 100 : 116) * (1 - t * .74), 1.8, 1); } }
    }; spray(128, 252, -Math.PI / 2, 232, 4, 0);
  });
  cell(CARD.fern, () => { // one frond, base at the bottom
    g.strokeStyle = '#7d8a4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 254); g.quadraticCurveTo(124, 120, 130, 8); g.stroke();
    for (let i = 0; i < 24; i++) { // side leaflets, longest a third of the way up
      const t = i / 24, y = 240 - t * 226, x = 126 + Math.sin(t * 3) * 2, len = 112 * Math.pow(Math.sin((t * .86 + .12) * Math.PI), .75) * (1 - t * .25); for (const s of [-1, 1]) {
        const a = -.30 - t * .6, n = Math.max(3, Math.round(len / 9)); let px = x, py = y; g.strokeStyle = tone(92, 30, 36); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); const P = []; for (let q = 1; q <= n; q++) { const f = q / n; px = x + Math.cos(a) * s * len * f; py = y + Math.sin(a) * len * f + f * f * 12; P.push([px, py, f]); g.lineTo(px, py); } g.stroke();
        for (const [X, Yy, f] of P) for (const e of [-1, 1]) { const w = 11.5 * Math.sin(Math.min(1, (1 - f) * 1.15 + .12) * 1.57) * (1 - t * .35); g.fillStyle = tone(92 - f * 10, 32, 34 + f * 18 + t * 12); g.save(); g.translate(X, Yy); g.rotate(a * s + (s > 0 ? 0 : Math.PI) + e * 1.05); g.beginPath(); g.moveTo(0, -2.6); g.quadraticCurveTo(w * .7, -3.6, w, 0); g.quadraticCurveTo(w * .7, 3.6, 0, 2.6); g.fill(); g.restore(); }
      }
    }
  });
  for (const [id, hue, sz] of [[CARD.leaf, 88, 1], [CARD.leaf2, 66, 1.15]]) cell(id, () => { // leafy twig cluster
    const br = []; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + R.range(-1.15, 1.15), l = R.range(80, 205); br.push([128 + Math.cos(a) * l, 250 + Math.sin(a) * l, a]); g.strokeStyle = '#4b3a2a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(128, 252); g.quadraticCurveTo(128 + Math.cos(a) * l * .3, 250 - l * .5, br[i][0], br[i][1]); g.stroke(); }
    for (let i = 0; i < 230; i++) { const b = R.pick(br), t = Math.sqrt(R()), x = lerp(128, b[0], t) + R.range(-24, 24), y = lerp(250, b[1], t) + R.range(-22, 22), a = R.range(0, TAU), s = R.range(8, 14) * sz; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = tone(hue, 32, 30 + i / 230 * 26); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .72, s, 0); g.quadraticCurveTo(0, s * .72, -s, 0); g.fill(); g.strokeStyle = 'rgba(225,230,180,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s * .9, 0); g.stroke(); g.restore(); }
  });
  cell(CARD.twig, () => { const tw = (x, y, a, l, w) => { if (l < 9) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = tone(26, 18, 32); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); tw(ex, ey, a + R.range(-.35, .35), l * .82, w * .8); if (R() < .75) tw(ex, ey, a + (R() < .5 ? -1 : 1) * R.range(.5, 1), l * .66, w * .6); }; for (let i = 0; i < 4; i++) tw(128 + R.range(-8, 8), 254, -Math.PI / 2 + R.range(-.7, .7), 44, 4.5); });
  cell(CARD.reed, () => { for (let i = 0; i < 26; i++) { const x = R.range(40, 216), h = R.range(120, 245), b = R.range(-30, 30); g.strokeStyle = tone(74, 30, 40); g.lineWidth = R.range(2.5, 5); g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - h * .6, x + b, 256 - h); g.stroke(); if (i % 5 === 0) { g.strokeStyle = '#4c2f1c'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + b * .75, 256 - h * .86); g.lineTo(x + b, 256 - h); g.stroke(); } } });
  cell(CARD.vine, () => { for (let i = 0; i < 11; i++) { let x = R.range(18, 238), y = 2; const l = R.range(90, 245); g.strokeStyle = tone(80, 20, 28); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); while (y < l) { x += R.range(-3, 3); y += 7; g.lineTo(x, y); } g.stroke(); for (let q = 0; q < l / 9; q++) { g.fillStyle = tone(92, 30, 40); g.beginPath(); g.ellipse(x + R.range(-9, 9), q * 9 + R.range(0, 6), 6, 3.4, R.range(0, 3), 0, TAU); g.fill(); } } });
  cell(CARD.herb, () => { for (let i = 0; i < 15; i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2), l = R.range(90, 220); const ex = 128 + Math.cos(a) * l * .7, ey = 256 + Math.sin(a) * l; g.fillStyle = tone(100, 30, 40); g.beginPath(); g.moveTo(122, 256); g.quadraticCurveTo(lerp(128, ex, .5) - 16, lerp(256, ey, .55), ex, ey); g.quadraticCurveTo(lerp(128, ex, .5) + 16, lerp(256, ey, .55), 134, 256); g.fill(); } });
  cell(CARD.needles, () => { for (let i = 0; i < 420; i++) { const x = R.range(20, 236), y = R.range(20, 236), a = R.range(0, TAU), l = R.range(9, 20); g.strokeStyle = tone(104, 26, 38); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  // spread leaf colour into the empty pixels so edges never turn black
  const im = g.getImageData(0, 0, S, S), d = im.data, out = new Uint8Array(S * S * 4);
  for (let c = 0; c < GRID * GRID; c++) { const cx = (c % GRID) * CELL, cy = Math.floor(c / GRID) * CELL; let r = 0, gg = 0, b = 0, n = 0; for (let y = 0; y < CELL; y += 2) for (let x = 0; x < CELL; x += 2) { const q = ((cy + y) * S + cx + x) * 4; if (d[q + 3] > 200) { r += d[q]; gg += d[q + 1]; b += d[q + 2]; n++; } } r /= n || 1; gg /= n || 1; b /= n || 1; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const q = ((cy + y) * S + cx + x) * 4, a = d[q + 3] / 255; out[q] = lerp(r, d[q], a); out[q + 1] = lerp(gg, d[q + 1], a); out[q + 2] = lerp(b, d[q + 2], a); out[q + 3] = d[q + 3]; } }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// Collects leaf cards. Each corner knows how far it bends in the wind and how deep it sits in the plant.
export class LeafKit {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.S = []; this.I = []; this.Q = []; this.lit = null; }
  // strip of card along a curve: pts = centre line, side = half-width vector, nrm = facing
  strip(card, pts, side, nrm, col, sw0, sw1, ao0 = .5, ao1 = 1, lit = null) {
    const c = rgb(col), b = this.P.length / 3, n = pts.length - 1, u0 = (card % GRID) / GRID + .003, v0 = Math.floor(card / GRID) / GRID + .003, w = 1 / GRID - .006;
    pts.forEach((p, i) => { const t = i / n; for (const s of [-1, 1]) { this.P.push(p[0] + side[0] * s, p[1] + side[1] * s, p[2] + side[2] * s); this.N.push(...nrm); this.T.push(u0 + (s * .5 + .5) * w, v0 + (1 - t) * w); this.C.push(...c); this.S.push(lerp(sw0, sw1, t), lerp(ao0, ao1, t)); if (lit) this.Q.push(...lit); } });
    for (let i = 0; i < n; i++) { const a = b + i * 2; this.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  fern(x, y, z, s, R, col, lit) { const n = R.int(6, 9), a0 = R.range(0, TAU); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + R.range(-.25, .25), l = s * R.range(.75, 1.15), dx = Math.cos(a), dz = Math.sin(a), up = R.range(.55, .85), pts = []; for (let q = 0; q <= 3; q++) { const t = q / 3; pts.push([x + dx * l * t * .95, y + .02 + l * (up * t * 1.25 - t * t * .95 * up), z + dz * l * t * .95]); } const w = l * .30; this.strip(CARD.fern, pts, [-dz * w, 0, dx * w], [dx * .35, .9, dz * .35], col, 0, 1, .35, 1, lit); } }
  clump(card, x, y, z, w, h, n, R, col, lit, sway = 1) { const a0 = R.range(0, TAU); for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI, dx = Math.cos(a), dz = Math.sin(a), t = R.range(-.18, .18) * h; this.strip(card, [[x, y - .03, z], [x + t * .4, y + h * .5, z + t * .3], [x + t, y + h, z + t]], [dx * w, 0, dz * w], [R.range(-.3, .3), .85, R.range(-.3, .3)], col, 0, sway, .4, 1, lit); } }
  // dense round bush from many cards on a dome
  bush(x, y, z, r, h, n, R, col, lit, card = CARD.leaf) { for (let i = 0; i < n; i++) { const a = i * 2.39996 + R.range(-.3, .3), q = Math.sqrt((i + .5) / n), px = Math.cos(a) * q * r * .72, pz = Math.sin(a) * q * r * .72, py = h * (1 - q * q) * .55, s = r * R.range(.62, .9), tx = Math.cos(a) * q * .75, tz = Math.sin(a) * q * .75, k = Math.hypot(tx, 1, tz), up = [tx / k, 1 / k, tz / k], b = R.range(0, TAU), sx = Math.cos(b), sz = Math.sin(b), l = s * 1.25; this.strip(card, [[x + px * .5, y + py * .35, z + pz * .5], [x + px * .5 + up[0] * l, y + py * .35 + up[1] * l, z + pz * .5 + up[2] * l]], [sx * s * .62, 0, sz * s * .62], [up[0] * .8 + .001, .6 + up[1] * .3, up[2] * .8], col, .1, .55, .3 + .3 * q, 1, lit); } }
  geometry() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); f('position', this.P, 3); f('normal', this.N, 3); f('uv', this.T, 2); f('aCol', this.C, 3); f('aSw', this.S, 2); if (this.Q.length) f('aLit', this.Q, 4); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
  tiles(size = 16) { const full = this.geometry(), b = new Map(), P = this.P; for (let i = 0; i < this.I.length; i += 3) { const a = this.I[i] * 3, k = Math.floor(P[a] / size) + ',' + Math.floor(P[a + 2] / size); let q = b.get(k); if (!q) b.set(k, q = []); q.push(this.I[i], this.I[i + 1], this.I[i + 2]); } return [...b.values()].map(ix => { const g = new THREE.BufferGeometry(); for (const k in full.attributes) g.setAttribute(k, full.attributes[k]); g.setIndex(ix); const bb = new THREE.Box3(), v = new THREE.Vector3(); for (const i of ix) bb.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); bb.expandByScalar(.4); g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); return g; }); }
}

// crown for a pine of height h: rings of drooping branches, thinner towards the top
export function pineCrown(h, R, o = {}) {
  const k = new LeafKit(), from = h * (o.from ?? .3), n = o.rings || 12; for (let j = 0; j < n; j++) { const t = j / (n - 1), y = lerp(from, h * .985, Math.pow(t, .92)), len = lerp(h * .165, h * .03, Math.pow(t, .8)) * R.range(.8, 1.2), m = t > .85 ? 4 : t > .5 ? 5 : 6, a0 = R.range(0, TAU); for (let i = 0; i < m; i++) { const a = a0 + i / m * TAU + R.range(-.2, .2), dx = Math.cos(a), dz = Math.sin(a), l = len * R.range(.8, 1.15), dr = lerp(.42, -.35, t), pts = []; for (let q = 0; q <= 2; q++) { const s = q / 2; pts.push([dx * l * s, y - dr * l * s * s + .10 * l * s, dz * l * s]); } const w = l * .36, nr = [dx * .45, .85, dz * .45]; k.strip(i % 2 ? CARD.pine : CARD.pine2, pts, [-dz * w, w * .18, dx * w], nr, o.c ?? 0x9fb58c, .06 + t * .1, .32 + t * .25, .38 + t * .3, 1); if (l > 1) k.strip(CARD.pine2, pts.map((p, q) => [p[0] * .92, p[1] - .12 * l * q * .5, p[2] * .92]), [-dz * w * .7, -w * .5, dx * w * .7], nr, o.c ?? 0x8aa07a, .06, .3 + t * .2, .3, .8); } } return k.geometry();
}

// Grass that follows the walker around, so only blades nearby exist
export class GrassRing {
  constructor(max, radius, height, kind) {
    const R = makeRng(5), P = [], N = [], T = [], C = [], S = [], I = []; for (let b = 0; b < 6; b++) { const a = R.range(0, TAU), r = R.range(0, .11), x = Math.cos(a) * r, z = Math.sin(a) * r, h = R.range(.14, .36), w = R.range(.008, .014), f = R.range(0, TAU), dx = Math.cos(f), dz = Math.sin(f), be = R.range(.05, .2) * h * 2, g = R.range(.75, 1.2), i0 = P.length / 3; for (let q = 0; q <= 2; q++) { const t = q / 2, ww = w * (1 - t * t * .95); for (const s of [-1, 1]) { P.push(x - dz * ww * s + dx * be * t * t, h * t, z + dx * ww * s + dz * be * t * t); N.push(dx * .3, .9, dz * .3); T.push(0, 0); C.push(.115 * g * (.45 + t), .150 * g * (.45 + t), .055 * g * (.45 + t * .8)); S.push(t, .3 + .7 * t); } } I.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4); }
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); f('position', P, 3); f('normal', N, 3); f('uv', T, 2); f('aCol', C, 3); f('aSw', S, 2); g.setIndex(I); this.lit = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aLit', this.lit);
    this.mesh = new THREE.InstancedMesh(g, foliageMaterial(null, { own: 1, sway: .16 }), max); this.mesh.frustumCulled = false; this.mesh.count = 0; Object.assign(this, { max, radius, height, kind }); this.cx = 1e9; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  // density(x,z) 0..1, light(x,z) -> [r,g,b]
  follow(x, z, density, light, amount) {
    if (Math.hypot(x - this.cx, z - this.cz) < this.radius * .16 && this.amt === amount) return; this.cx = x; this.cz = z; this.amt = amount; const st = .42 / Math.sqrt(amount), r = this.radius; let n = 0; const i0 = Math.floor((x - r) / st), i1 = (x + r) / st, j0 = Math.floor((z - r) / st), j1 = (z + r) / st;
    for (let i = i0; i <= i1 && n < this.max; i++) for (let j = j0; j <= j1 && n < this.max; j++) { const h = hash2(i, j), px = (i + h) * st, pz = (j + hash2(j, i + 77)) * st, d = Math.hypot(px - x, pz - z); if (d > r) continue; const k = density(px, pz) * clamp((r - d) / (r * .25)); if (hash2(i + 31, j + 17) > k) continue; const s = (.55 + .8 * hash2(i + 5, j + 9)) * (.5 + .5 * k); this.e.set(0, h * TAU, 0); this.m.compose(this.p.set(px, this.height(px, pz) - .02, pz), this.q.setFromEuler(this.e), this.s.set(s, s, s)); this.mesh.setMatrixAt(n, this.m); const l = light(px, pz); this.lit.array[n * 4] = l[0]; this.lit.array[n * 4 + 1] = l[1]; this.lit.array[n * 4 + 2] = l[2]; this.lit.array[n * 4 + 3] = l[3] || 0; n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.lit.needsUpdate = true;
  }
}
export { foliageMaterial, cardShadow };
