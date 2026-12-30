// A Stage is one map while it is being put together: surfaces, lamps, signs, leaves, colliders,
// hiding places and gadgets. finish() bakes the light and hands back something the game can draw.
import * as THREE from 'three';
import { clamp, nextFrame, wrap } from './util.js';
import { Kit, bake, lampAt } from './build.js';
import { LeafKit, foliageMaterial } from './flora.js';
import { surfaceMaterial, pictureMaterial, glassMaterial } from './gfx.js';

export class Stage {
  constructor(world, seedName) {
    this.w = world; this.name = seedName; this.k = new Kit(); this.two = new Kit(); this.glass = new Kit(); this.leaf = new LeafKit(); this.lamps = []; this.halos = []; this.signs = []; this.hides = []; this.makers = []; this.spots = []; this.movers = []; this.sprites = []; this.group = new THREE.Group(); this.masks = [];
  }
  // turn a prop's own coordinates into map coordinates
  loc(x, z, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry); return (a, b) => [x + a * c + b * s, z - a * s + b * c]; }
  solid(q, a, b, hx, hz, ry, y0, y1, o) { const [x, z] = q(a, b); return this.w.box(x, z, hx, hz, ry, y0, y1, o); }
  // fixed lamp: lights the map for free. halo = strength of its glow in the air
  lamp(x, y, z, c, r = 8, o = {}) { const col = new THREE.Color(c), k = o.k ?? 1, l = { x, y, z, r, c: [col.r * k, col.g * k, col.b * k], flick: o.flick || 0, dir: o.dir, cone: o.cone, skip: o.skip }; if (!o.haloOnly) this.lamps.push(l); if (o.halo !== 0) this.halos.push({ x, y, z, c: l.c, k: o.halo ?? .05, flick: l.flick }); if (o.dot !== 0) this.sprites.push({ x, y, z, c: l.c, s: o.dot ?? .5, flick: l.flick }); return l; }
  // picture on a wall: draw(ctx, w, h) paints it
  sign(x, y, z, ry, w, h, draw, o = {}) { this.signs.push({ x, y, z, ry, w, h, draw, ...o }); }
  hide(o) { this.hides.push({ id: this.hides.length, r: 1.25, view: 1, ...o }); }
  maker(o) { this.makers.push({ id: this.makers.length, r: 1.5, loud: 30, time: 5, ...o }); }
  // something that moves: its own mesh, lit from the nearest lamps
  mover(name, build, x, y, z, ry = 0, o = {}) { const k = new Kit(); build(k); this.movers.push({ name, k, x, y, z, ry, o }); }

  async finish(tick) {
    const w = this.w, solid = this.solidAt = w.voxels(this.high ?? 5), g = this.group; await tick(.05);
    const total = this.k.n + this.two.n; let done = 0; for (const k of [this.k, this.two]) if (k.n) { await bake(k, solid, this.lamps, { tick: f => tick(.05 + .75 * (done + f * k.n) / total), ao: this.ao ?? 1.15 }); done += k.n; }
    this.mat = surfaceMaterial(this.matOpts || {}); this.mat2 = surfaceMaterial({ two: 1 }); this.meshes = [];
    const add = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.castShadow = o.cast ?? true; g.add(m); this.meshes.push(m); return m; };
    this.cells = []; for (const q of this.k.n ? this.k.tiles(this.tile || 14) : []) { const m = add(q, this.mat); if (this.pvs) this.cells.push(m); } for (const q of this.two.n ? this.two.tiles(16) : []) add(q, this.mat2); await tick(.85);
    if (this.blind) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(this.blind, 3)); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); m.castShadow = true; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.blind = 1; g.add(m); }
    if (this.glass.n) { const m = add(this.glass.geometry(), glassMaterial(), { cast: false }); m.renderOrder = 95; m.userData.eyesOnly = 1; }
    if (this.signs.length) this.paintSigns(solid, add); await tick(.92);
    for (const m of this.movers) { const lit = lampAt(m.x, m.y + .6, m.z, solid, this.lamps), mat = surfaceMaterial({ two: m.o.two }), me = new THREE.Mesh(m.k.geometry(), mat); mat.uniforms.uHasProbe.value = 1; mat.uniforms.uProbe.value.set(lit[0], lit[1], lit[2]); mat.uniforms.uProbeDir.value.set(lit[3], lit[4], lit[5]).normalize(); me.position.set(m.x, m.y, m.z); me.rotation.y = m.ry; me.castShadow = m.o.cast ?? true; g.add(me); m.mesh = me; m.mat = mat; }
    this.mv = Object.fromEntries(this.movers.map(m => [m.name, m])); this.probes(solid); await tick(1); return this;
  }
  paintSigns(solid, add) {
    const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), PX = this.signPx || 190; let x = 2, y = 2, row = 0; const sets = { flat: new Kit(), glow: new Kit(), cut: new Kit() };
    for (const s of this.signs.slice().sort((a, b) => b.h - a.h)) {
      const k = s.px || PX, w = Math.min(900, Math.ceil(s.w * k)), h = Math.min(900, Math.ceil(s.h * k)); if (x + w + 4 > S) { x = 2; y += row + 4; row = 0; } if (y + h > S) continue; row = Math.max(row, h);
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); s.draw(c, w, h); c.restore(); const q = sets[s.glow ? 'glow' : s.cut ? 'cut' : 'flat'], u0 = (x + .5) / S, u1 = (x + w - .5) / S, v0 = 1 - (y + h - .5) / S, v1 = 1 - (y + .5) / S;
      q.at(s.x, s.y, s.z, { ry: s.ry, rx: s.rx || 0, rz: s.rz || 0 }, () => { const b = q.n; for (const [a, d, u, v] of [[-.5, -.5, u0, v0], [.5, -.5, u1, v0], [.5, .5, u1, v1], [-.5, .5, u0, v1]]) q.vert([a * s.w, d * s.h, 0], [0, 0, 1], u, v, [1, 1, 1], 0, 1, 0); q.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }); x += w + 4;
    }
    const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; this.signTex = t;
    for (const [n, q] of Object.entries(sets)) if (q.n) { q.lit = new Float32Array(q.n * 4); for (let i = 0; i < q.n; i++) { const l = lampAt(q.P[i * 3] + q.N[i * 3] * .25, q.P[i * 3 + 1], q.P[i * 3 + 2] + q.N[i * 3 + 2] * .25, solid, this.lamps); q.lit.set([l[0] * .7, l[1] * .7, l[2] * .7, 0], i * 4); } const m = add(q.geometry(), pictureMaterial(t, { glow: n === 'glow' ? (this.signGlow ?? 1.6) : 0, cut: n === 'cut' }), { cast: false }); if (n === 'cut') m.renderOrder = 5; m.userData.sign = n; }
  }
  // lamp light in mid-air on a 1 m grid, used by everything that moves
  probes(solid) { const w = this.w, nx = this.px = Math.ceil(w.x1 - w.x0) + 1, nz = this.pz = Math.ceil(w.z1 - w.z0) + 1, G = this.probe = new Float32Array(nx * nz * 7), still = this.lamps.filter(l => !l.flick), fl = this.lamps.filter(l => l.flick); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = w.x0 + i, z = w.z0 + j, y = w.ground(x, z) + .9; const a = lampAt(x, y, z, solid, still), b = fl.length ? lampAt(x, y, z, solid, fl) : [0, 0, 0, 0, 0, 0], q = (j * nx + i) * 7, A = a[0] + a[1] + a[2], B = b[0] + b[1] + b[2]; for (let c = 0; c < 3; c++) { G[q + c] = a[c] + b[c]; G[q + 3 + c] = a[c + 3] + b[c + 3]; } G[q + 6] = A + B > 0 ? B / (A + B) : 0; } }
  light(x, z, flick, out) { x = wrap(x); z = wrap(z); const w = this.w, nx = this.px, G = this.probe, fx = clamp(x - w.x0, 0, nx - 1.001), fz = clamp(z - w.z0, 0, this.pz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j; for (let c = 0; c < 7; c++) { const a = G[(j * nx + i) * 7 + c], b = G[(j * nx + i + 1) * 7 + c], d = G[((j + 1) * nx + i) * 7 + c], e = G[((j + 1) * nx + i + 1) * 7 + c]; out[c] = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v; } const k = 1 + (flick - 1) * out[6]; out[0] *= k; out[1] *= k; out[2] *= k; return out; }
  // indoors, only draw the squares a line of sight can reach
  cull(x, z, all) {
    if (!this.pvs) return; const w = this.w, s = this.tile, seen = this.seen || (this.seen = new Set()); if (!all) { if (this.lx !== undefined && Math.hypot(x - this.lx, z - this.lz) < .35 && !this.allOn) return; } this.lx = x; this.lz = z; this.allOn = all; if (all) { for (const m of this.cells) m.visible = true; return; }
    seen.clear(); const mark = (a, b) => { const i = Math.floor(a / s), j = Math.floor(b / s); seen.add(i * 256 + j); }; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) mark(x + a * 2.5, z + b * 2.5);
    for (let k = 0; k < 240; k++) { const a = k / 240 * 6.28319, dx = Math.cos(a) * .24, dz = Math.sin(a) * .24; let px = x, pz = z; for (let i = 0; i < 230; i++) { px += dx; pz += dz; if (px < w.x0 || pz < w.z0 || px > w.x1 || pz > w.z1) { mark(px, pz); break; } if (i % 4 === 0) mark(px, pz); if (i > 1 && w.blocked(px, pz)) { mark(px, pz); mark(px + dx * 3, pz + dz * 3); break; } } }
    for (const m of this.cells) { const c = m.geometry.userData.cell; m.visible = seen.has(c[0] * 256 + c[1]); }
  }
  addLeaves(atlas, size = 16) { this.atlas = atlas; this.leafMat = foliageMaterial(atlas, { own: 1, sway: .22 }); for (const q of this.leaf.tiles(size)) { const m = new THREE.Mesh(q, this.leafMat); m.matrixAutoUpdate = false; m.castShadow = false; m.userData.leaf = 1; this.group.add(m); } }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); o.customDepthMaterial?.dispose(); o.userData.tex?.dispose(); o.dispose?.(); }); this.signTex?.dispose(); this.atlas?.dispose(); }
}
export { nextFrame };
