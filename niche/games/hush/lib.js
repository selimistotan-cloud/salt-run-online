// Toolbox: seeded random, noise, baked PBR textures, displaced geometry, static-mesh builder.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { mergeGeometries, mergeVertices };

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const q = t => t * t * t * (t * (t * 6 - 15) + 10), md = (a, n) => ((a % n) + n) % n;
// value noise 0..1; `per` makes it tile
export function noise(x, y, per = 0, s = 0) {
  const X = Math.floor(x), Y = Math.floor(y), u = q(x - X), v = q(y - Y);
  const a = per ? md(X, per) : X, b = per ? md(X + 1, per) : X + 1, c = per ? md(Y, per) : Y, d = per ? md(Y + 1, per) : Y + 1;
  return lerp(lerp(h3(a, c, s), h3(b, c, s), u), lerp(h3(a, d, s), h3(b, d, s), u), v);
}
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = q(x - X), v = q(y - Y), w = q(z - Z);
  const f = k => lerp(lerp(h3(X, Y, k), h3(X + 1, Y, k), u), lerp(h3(X, Y + 1, k), h3(X + 1, Y + 1, k), u), v);
  return lerp(f(Z), f(Z + 1), w);
}
export function fbm(x, y, o = 4, per = 0, s = 0) { let a = .5, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * noise(x, y, per, s + i * 7); n += a; a *= .5; x *= 2; y *= 2; per *= 2; } return r / n; }

// fn(u,v) -> [height, r, g, b, roughness]; returns albedo + normal + roughness maps that share one height field
export function bake(n, fn, bump = 2, ao = .6) {
  const H = new Float32Array(n * n), C = new Uint8Array(n * n * 4), N = new Uint8Array(n * n * 4), R = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, r = fn(x / n, y / n), k = 1 - ao + ao * clamp(r[0] * 1.3);
    H[i] = r[0]; C[i * 4] = clamp(r[1] * k) * 255; C[i * 4 + 1] = clamp(r[2] * k) * 255; C[i * 4 + 2] = clamp(r[3] * k) * 255; C[i * 4 + 3] = 255;
    R[i * 4 + 1] = clamp(r[4]) * 255; R[i * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (H[y * n + md(x - 1, n)] - H[y * n + md(x + 1, n)]) * bump * n / 64, dy = (H[md(y - 1, n) * n + x] - H[md(y + 1, n) * n + x]) * bump * n / 64, l = 1 / Math.hypot(dx, dy, 1);
    N[i * 4] = (dx * l * .5 + .5) * 255; N[i * 4 + 1] = (dy * l * .5 + .5) * 255; N[i * 4 + 2] = (l * .5 + .5) * 255; N[i * 4 + 3] = 255;
  }
  const t = (d, srgb) => { const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: t(C, 1), normalMap: t(N), roughnessMap: t(R) };
}

// push vertices along their normals with 3D noise, then rebuild smooth normals
export function displace(g, amp, freq, seed = 0, oct = 3, ridged = 0) {
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let a = 1, f = freq, r = 0, x = p.getX(i) + seed * 13.7, y = p.getY(i) + seed * 5.1, z = p.getZ(i) - seed * 8.3;
    for (let o = 0; o < oct; o++) { let v = noise3(x * f, y * f, z * f) * 2 - 1; if (ridged) v = 1 - Math.abs(v) * 2; r += v * a; a *= .5; f *= 2.1; }
    p.setXYZ(i, p.getX(i) + n.getX(i) * r * amp, p.getY(i) + n.getY(i) * r * amp, p.getZ(i) + n.getZ(i) * r * amp);
  }
  g.computeVertexNormals(); return g;
}
// box-projected UVs, in metres
export function boxUV(g, s = .5) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)), a = p.getX(i), b = p.getY(i), c = p.getZ(i);
    if (y > x && y > z) { uv[i * 2] = a * s; uv[i * 2 + 1] = c * s; } else if (x > z) { uv[i * 2] = c * s; uv[i * 2 + 1] = b * s; } else { uv[i * 2] = a * s; uv[i * 2 + 1] = b * s; }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
export const G = {
  box: (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)),
  cyl: (a, b, h, s = 18, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open),
  tube: (pts, r, s = 24, k = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), s, r, k, false),
  bar(a, b, r, s = 6) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r, r, d.length(), s); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; },
};
// collects parts by material and merges them into one mesh each
export class Builder {
  constructor(mats, x = 0, y = 0, z = 0, ry = 0) { this.m = mats; this.g = {}; this.o = new T.Object3D(); this.o.position.set(x, y, z); this.o.rotation.y = ry; this.o.updateMatrix(); this.t = new T.Object3D(); }
  add(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k in g.attributes) if (!/^(position|normal)$/.test(k)) g.deleteAttribute(k); g.clearGroups?.();
    this.t.position.set(x, y, z); this.t.rotation.set(rx, ry, rz); this.t.updateMatrix(); g.applyMatrix4(this.t.matrix); boxUV(g); if (/wood|plank/i.test(mat)) { g.computeBoundingBox(); const b = g.boundingBox, X = b.max.x - b.min.x, Y = b.max.y - b.min.y, Z = b.max.z - b.min.z, u = g.attributes.uv, n = g.attributes.normal, L = Y >= X && Y >= Z ? 1 : X >= Z ? 0 : 2; for (let i = 0; i < u.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)), va = ny > nx && ny > nz ? 2 : 1; if (va == L) { const a = u.getX(i); u.setXY(i, u.getY(i), a); } } } g.applyMatrix4(this.o.matrix);
    (this.g[mat] ||= []).push(g); return this;
  }
  flush(scene) { for (const k in this.g) { const m = new T.Mesh(mergeGeometries(this.g[k]), this.m[k]); m.castShadow = !this.m[k].transparent && !this.m[k].userData.noShadow; m.receiveShadow = true; scene.add(m); } }
}
