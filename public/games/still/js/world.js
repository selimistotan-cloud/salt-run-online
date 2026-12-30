// The invisible side of a map: what blocks bodies, what blocks sound, and how to walk from A to B.
// People are about 1.75 m, the monster 2 m. It folds itself up under anything lower, so both use the same paths.
import { clamp, wd } from './util.js';
const mod = (a, n) => ((a % n) + n) % n;

export const BODY = { human: { r: .27, h: 1.72, step: .32 }, monster: { r: .27, h: 1.72, step: .32 }, crawl: { r: .22, h: .6, step: .32 } };
const KINDS = ['human', 'monster', 'crawl']; // crawl: Pip, flat on its belly, through holes nobody else fits in
const NC = .5, TC = .25;

export class World {
  constructor(x0, z0, x1, z1) {
    Object.assign(this, { x0, z0, x1, z1, boxes: [], cyls: [], cells: new Map(), occ: new Set(), ground: () => 0, rock: null, roof: null, loop: 0 });
  }
  // solid block, turned by ry, from y0 to y1. o.thin: no shadow in the baked light, o.quiet: does not muffle sound
  box(x, z, hx, hz, ry = 0, y0 = 0, y1 = 3, o = {}) { const b = { x, z, hx, hz, c: Math.cos(ry), s: Math.sin(ry), y0, y1, k: 0, ...o }; this.boxes.push(b); const R = Math.hypot(hx, hz); this.file(b, x, z, R); return b; }
  cyl(x, z, r, y0 = 0, y1 = 3, o = {}) { const b = { x, z, r, y0, y1, k: 1, ...o }; this.cyls.push(b); this.file(b, x, z, r); return b; }
  file(b, x, z, r) { b.cells = []; for (let i = Math.floor((x - r - .4) / 2); i <= Math.floor((x + r + .4) / 2); i++) for (let j = Math.floor((z - r - .4) / 2); j <= Math.floor((z + r + .4) / 2); j++) { const k = i * 4096 + j; let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(b); b.cells.push(a); } }
  remove(b) { for (const a of b.cells) { const i = a.indexOf(b); if (i >= 0) a.splice(i, 1); } b.gone = 1; }
  near(x, z) { return this.cells.get(Math.floor(x / 2) * 4096 + Math.floor(z / 2)) || []; }

  // slide a round body out of everything it touches; e needs x, z, y
  push(e, body, r = body.r) {
    let hit = null; for (let it = 0; it < 3; it++) {
      let moved = false; const lo = e.y + body.step, hi = e.y + body.h;
      for (const b of this.near(e.x, e.z)) {
        if (b.gone || b.y1 < lo || b.y0 > hi) continue; const dx = e.x - b.x, dz = e.z - b.z;
        if (b.k) { const d = Math.hypot(dx, dz), m = r + b.r; if (d < m) { const q = d || .001; e.x = b.x + dx / q * m; e.z = b.z + dz / q * m; moved = true; hit = b; } continue; }
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz); let nx = lx - qx, nz = lz - qz; const d = Math.hypot(nx, nz);
        if (d >= r) continue; let ox, oz; if (d > 1e-5) { ox = qx + nx / d * r; oz = qz + nz / d * r; } else { const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz); if (ex < ez) { ox = Math.sign(lx || 1) * (b.hx + r); oz = lz; } else { ox = lx; oz = Math.sign(lz || 1) * (b.hz + r); } }
        e.x = b.x + ox * b.c + oz * b.s; e.z = b.z - ox * b.s + oz * b.c; moved = true; hit = b;
      }
      if (this.rock) { const small = body.h < 1, d = this.rock(e.x, e.z, small); if (d < r) { const h = .12; let gx = this.rock(e.x + h, e.z, small) - this.rock(e.x - h, e.z, small), gz = this.rock(e.x, e.z + h, small) - this.rock(e.x, e.z - h, small); const g = Math.hypot(gx, gz) || 1; e.x += gx / g * (r - d); e.z += gz / g * (r - d); moved = true; hit = hit || { rock: 1 }; } }
      if (!this.loop) { e.x = clamp(e.x, this.x0 + r, this.x1 - r); e.z = clamp(e.z, this.z0 + r, this.z1 - r); } if (!moved) break;
    } return hit;
  }
  free(x, z, body, r = body.r) {
    if (this.loop) { x = this.x0 + mod(x - this.x0, this.loop); z = this.z0 + mod(z - this.z0, this.loop); } else if (x < this.x0 + r || x > this.x1 - r || z < this.z0 + r || z > this.z1 - r) return false; if (this.rock && this.rock(x, z, body.h < 1) < r) return false; const y = this.ground(x, z), lo = y + body.step, hi = y + body.h;
    for (const b of this.near(x, z)) { if (b.gone || b.y1 < lo || b.y0 > hi) continue; const dx = x - b.x, dz = z - b.z; if (b.k) { if (Math.hypot(dx, dz) < r + b.r) return false; } else { const lx = Math.abs(dx * b.c - dz * b.s) - b.hx, lz = Math.abs(dx * b.s + dz * b.c) - b.hz; if (Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) < r) return false; } } return true;
  }

  // call once every wall and prop is in place
  finish() {
    const w = this.nw = Math.ceil((this.x1 - this.x0) / NC), h = this.nh = Math.ceil((this.z1 - this.z0) / NC), H = BODY.human, M = BODY.monster, C = BODY.crawl; this.nav = {}; for (const k of KINDS) this.nav[k] = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = this.x0 + (i + .5) * NC, z = this.z0 + (j + .5) * NC; this.nav.human[j * w + i] = this.free(x, z, H, H.r + .03) ? 1 : 0; this.nav.monster[j * w + i] = this.free(x, z, M, M.r + .03) ? 1 : 0; this.nav.crawl[j * w + i] = this.nav.monster[j * w + i] || (this.free(x, z, C, C.r + .02) ? 1 : 0); }
    // keep only the part of the map that is actually connected to the start
    const s = this.start || [0, 0]; for (const k of KINDS) { const g = this.nav[k], q = [this.cell(s[0], s[1], k)], seen = new Uint8Array(w * h); seen[q[0]] = 1; while (q.length) { const c = q.pop(), x = c % w, y = (c / w) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = this.loop ? mod(x + a, w) : x + a, Y = this.loop ? mod(y + b, h) : y + b, n = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && g[n] && !seen[n]) { seen[n] = 1; q.push(n); } } } for (let i = 0; i < g.length; i++) if (g[i] && !seen[i]) g[i] = 0; }
    this.cost = {}; for (const k of KINDS) { const g = this.nav[k], c = this.cost[k] = new Float32Array(w * h).fill(1); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { let n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) n += 1 - g[(j + b) * w + i + a]; c[j * w + i] = 1 + n * .16; } if (k === 'crawl') for (let i = 0; i < c.length; i++) if (!this.nav.monster[i]) c[i] += .8; }
    const tw = this.tw = Math.ceil((this.x1 - this.x0) / TC), th = this.th = Math.ceil((this.z1 - this.z0) / TC); this.tall = new Uint8Array(tw * th);
    for (const b of [...this.boxes, ...this.cyls]) { if (b.quiet || b.gone) continue; const g = this.ground(b.x, b.z); if (b.y1 < g + 1.25 || b.y0 > g + .8) continue; const R = b.k ? b.r : Math.hypot(b.hx, b.hz); for (let j = Math.floor((b.z - R - this.z0) / TC); j <= (b.z + R - this.z0) / TC; j++) for (let i = Math.floor((b.x - R - this.x0) / TC); i <= (b.x + R - this.x0) / TC; i++) { if (i < 0 || j < 0 || i >= tw || j >= th) continue; const dx = this.x0 + (i + .5) * TC - b.x, dz = this.z0 + (j + .5) * TC - b.z; if (b.k ? Math.hypot(dx, dz) < b.r + .08 : Math.abs(dx * b.c - dz * b.s) < b.hx + .09 && Math.abs(dx * b.s + dz * b.c) < b.hz + .09) this.tall[j * tw + i] = 1; } }
    if (this.rock) for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) if (this.rock(this.x0 + (i + .5) * TC, this.z0 + (j + .5) * TC, true) < 0) this.tall[j * tw + i] = 1;
  }
  blocked(x, z) { let i = Math.floor((x - this.x0) / TC), j = Math.floor((z - this.z0) / TC); if (this.loop) { i = mod(i, this.tw); j = mod(j, this.th); } return i < 0 || j < 0 || i >= this.tw || j >= this.th || this.tall[j * this.tw + i] === 1; }
  // clear line for sensing movement
  los(ax, az, bx, bz) { bx = ax + wd(bx - ax); bz = az + wd(bz - az); const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .2); for (let i = 1; i < n; i++) if (this.blocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; }
  // how many walls a sound has to get through
  walls(ax, az, bx, bz) { bx = ax + wd(bx - ax); bz = az + wd(bz - az); const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .2); let c = 0, was = false; for (let i = 1; i < n; i++) { const b = this.blocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (b && !was) c++; was = b; } return c; }

  cell(x, z, kind) { // nearest walkable square
    const w = this.nw, h = this.nh, g = this.nav[kind], L = this.loop, i = L ? mod(Math.floor((x - this.x0) / NC), w) : clamp(Math.floor((x - this.x0) / NC), 0, w - 1), j = L ? mod(Math.floor((z - this.z0) / NC), h) : clamp(Math.floor((z - this.z0) / NC), 0, h - 1); if (g[j * w + i]) return j * w + i; let best = j * w + i, bd = 1e9;
    for (let r = 1; r < 14; r++) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = L ? mod(i + a, w) : i + a, Y = L ? mod(j + b, h) : j + b; if (X < 0 || Y < 0 || X >= w || Y >= h || !g[Y * w + X]) continue; const d = a * a + b * b; if (d < bd) { bd = d; best = Y * w + X; } } if (bd < 1e9) break; } return best;
  }
  spot(c) { return { x: this.x0 + (c % this.nw + .5) * NC, z: this.z0 + (((c / this.nw) | 0) + .5) * NC }; }
  snap(x, z, kind = 'human') { return this.spot(this.cell(x, z, kind)); }
  straight(ax, az, bx, bz, kind) { bx = ax + wd(bx - ax); bz = az + wd(bz - az); const g = this.nav[kind], d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .2); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / (n || 1), z = az + (bz - az) * i / (n || 1), a = this.loop ? mod(Math.floor((x - this.x0) / NC), this.nw) : Math.floor((x - this.x0) / NC), b = this.loop ? mod(Math.floor((z - this.z0) / NC), this.nh) : Math.floor((z - this.z0) / NC); if (a < 0 || b < 0 || a >= this.nw || b >= this.nh || !g[b * this.nw + a]) return false; } return true; }
  // A* on the walking grid; avoid(x,z) may add extra cost. Returns points or null
  path(ax, az, bx, bz, kind = 'human', avoid = null) {
    const w = this.nw, h = this.nh, g = this.nav[kind], cost = this.cost[kind], S = this.cell(ax, az, kind), E = this.cell(bx, bz, kind), n = w * h; if (S === E) return [this.spot(E)];
    if (!this.G) { this.G = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.run = 0; } const run = ++this.run, G = this.G, from = this.from, mark = this.mark, heap = [], hv = []; const ex = E % w, ey = (E / w) | 0; const LP = this.loop; const H = c => { let dx = Math.abs(c % w - ex), dy = Math.abs(((c / w) | 0) - ey); if (LP) { dx = Math.min(dx, w - dx); dy = Math.min(dy, h - dy); } return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    const up = (c, f) => { let i = heap.length; heap.push(c); hv.push(f); while (i) { const p = (i - 1) >> 1; if (hv[p] <= f) break; heap[i] = heap[p]; hv[i] = hv[p]; i = p; } heap[i] = c; hv[i] = f; }; const pop = () => { const r = heap[0], c = heap.pop(), f = hv.pop(), m = heap.length; if (m) { let i = 0; for (; ;) { let k = 2 * i + 1; if (k >= m) break; if (k + 1 < m && hv[k + 1] < hv[k]) k++; if (hv[k] >= f) break; heap[i] = heap[k]; hv[i] = hv[k]; i = k; } heap[i] = c; hv[i] = f; } return r; };
    G[S] = 0; from[S] = -1; mark[S] = run; up(S, H(S)); let guard = 0; while (heap.length && guard++ < 24000) {
      const c = pop(); if (c === E) { const pts = []; let q = c; while (q !== -1) { pts.push(q); q = from[q]; } pts.reverse(); const out = []; let i = 0; const at = k => this.spot(pts[k]); while (i < pts.length - 1) { let k = Math.min(pts.length - 1, i + 22); const a = at(i); while (k > i + 1) { const b = at(k); if (this.straight(a.x, a.z, b.x, b.z, kind) && this.open(a, b, kind)) break; k--; } out.push(at(k)); i = k; } return out; }
      const x = c % w, y = (c / w) | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b) continue; const X = LP ? mod(x + a, w) : x + a, Y = LP ? mod(y + b, h) : y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (!g[q] || (a && b && (!g[y * w + X] || !g[Y * w + x]))) continue; let k = (a && b ? 1.414 : 1) * cost[q]; if (avoid) k += avoid(this.x0 + (X + .5) * NC, this.z0 + (Y + .5) * NC); const f = G[c] + k; if (mark[q] !== run || f < G[q] - 1e-4) { mark[q] = run; G[q] = f; from[q] = c; up(q, f + H(q)); } }
    } return null;
  }
  // keep shortcuts a little away from corners
  open(a, b, kind) { b = { x: a.x + wd(b.x - a.x), z: a.z + wd(b.z - a.z) }; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, r = kind === 'human' ? .2 : .1, px = -dz / d * r, pz = dx / d * r; return this.straight(a.x + px, a.z + pz, b.x + px, b.z + pz, kind) && this.straight(a.x - px, a.z - pz, b.x - px, b.z - pz, kind); }

  // coarse 3D picture of what is solid, for baking shadows
  voxels(h = 5) {
    if (!this.tw) { this.tw = Math.ceil((this.x1 - this.x0) / TC); this.th = Math.ceil((this.z1 - this.z0) / TC); }
    const nx = this.tw, nz = this.th, ny = Math.ceil((h + 1) / TC), V = new Uint8Array(nx * nz * ny), e = .055;
    for (const b of [...this.boxes, ...this.cyls]) { if (b.thin) continue; const R = b.k ? b.r : Math.hypot(b.hx, b.hz); for (let j = Math.floor((b.z - R - .2 - this.z0) / TC); j <= (b.z + R + .2 - this.z0) / TC; j++) for (let i = Math.floor((b.x - R - .2 - this.x0) / TC); i <= (b.x + R + .2 - this.x0) / TC; i++) { if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const dx = this.x0 + (i + .5) * TC - b.x, dz = this.z0 + (j + .5) * TC - b.z; if (!(b.k ? Math.hypot(dx, dz) < Math.max(b.r + e, .13) : Math.abs(dx * b.c - dz * b.s) < b.hx + Math.max(e, .13 - b.hx) && Math.abs(dx * b.s + dz * b.c) < b.hz + Math.max(e, .13 - b.hz))) continue; for (let k = Math.max(0, Math.floor((b.y0 + 1) / TC)); k < ny && (k + .5) * TC - 1 < Math.max(b.y1, b.y0 + .13); k++) V[(k * nz + j) * nx + i] = 1; } }
    return (x, y, z) => { if (this.loop) { x = this.x0 + mod(x - this.x0, this.loop); z = this.z0 + mod(z - this.z0, this.loop); } if (this.rockAt && this.rockAt(x, y, z)) return true; if (y < this.ground(x, z) - .02) return true; if (this.roof !== null && y > this.roof) return true; const i = Math.floor((x - this.x0) / TC), j = Math.floor((z - this.z0) / TC), k = Math.floor((y + 1) / TC); return i >= 0 && j >= 0 && k >= 0 && i < nx && j < nz && k < ny && V[(k * nz + j) * nx + i] === 1; };
  }
}
