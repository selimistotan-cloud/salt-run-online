// Small maths toolbox shared by every other file.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
// one map has no edge: walk far enough and you come round again. wd = shortest difference, nr = the copy of v nearest to a place
let LOOP = 0; export const setLoop = n => { LOOP = n || 0; }; export const wd = d => (LOOP ? d - Math.round(d / LOOP) * LOOP : d); export const nr = (v, at) => (LOOP ? at + wd(v - at) : v); export const wrap = v => (LOOP ? v - Math.floor(v / LOOP + .5) * LOOP : v);
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Seeded random numbers, so a map always comes out the same.
export function makeRng(seed = 1) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + r() * (b - a);
  r.int = (a, b) => Math.floor(a + r() * (b - a + 1));
  r.pick = a => a[Math.floor(r() * a.length)];
  r.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return r;
}

const hash2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const hash3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export { hash2, hash3 };

// Value noise, 0..1
export function noise2(x, y) {
  const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(a, b), hash2(a + 1, b), u), lerp(hash2(a, b + 1), hash2(a + 1, b + 1), u), v);
}
export function noise3(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, w = z - c;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return lerp(
    lerp(lerp(hash3(a, b, c), hash3(a + 1, b, c), u), lerp(hash3(a, b + 1, c), hash3(a + 1, b + 1, c), u), v),
    lerp(lerp(hash3(a, b, c + 1), hash3(a + 1, b, c + 1), u), lerp(hash3(a, b + 1, c + 1), hash3(a + 1, b + 1, c + 1), u), v), w);
}
export const fbm2 = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1 + 9, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3 + 5) * .15;
export const fbm3 = (x, y, z) => noise3(x, y, z) * .6 + noise3(x * 2.1 + 3, y * 2.1, z * 2.1) * .28 + noise3(x * 4.3, y * 4.3 + 7, z * 4.3) * .12;

// Plain-array vectors for the model builders
export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vadd = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = a => Math.hypot(a[0], a[1], a[2]);
export const vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const $ = id => document.getElementById(id);
export const nextFrame = () => new Promise(r => setTimeout(r, 0));
