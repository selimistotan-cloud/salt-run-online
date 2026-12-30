/* Eat The Earth - crumbs, sugar dust, sparkles, the sugar star, and the look-only spy view */
const Fx = (function () {
'use strict';
const T3 = THREE, M = Model, S = M.S;
let crumbM, puffM, starM, beamM, coneM, NC = 150, NP = 220, crumbs = [], puffs = [], ci = 0, pi = 0, mat;
const _p = new T3.Vector3(), _q = new T3.Quaternion(), _s = new T3.Vector3(), _m = new T3.Matrix4(), _a = new T3.Vector3(), _b = new T3.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);

function init(material, light) {
  mat = material; if (light) { NC = 80; NP = 130; }
  const lump = M.build([[M.organic((x, y, z) => { const a = Math.abs(x) - .24, b = Math.abs(y) - .18, c = Math.abs(z) - .22; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - .20 + .045 * Math.sin(x * 8 + 1) * Math.sin(y * 9) * Math.cos(z * 8); }, [-.6, -.6, -.6], [.6, .6, .6], light ? .26 : .17), { c: '#ffffff', tint: 1, s: S.sponge }]]);
  crumbM = new T3.InstancedMesh(lump, mat, NC); crumbM.instanceColor = new T3.InstancedBufferAttribute(new Float32Array(NC * 3).fill(1), 3); crumbM.frustumCulled = false; crumbM.castShadow = true; crumbM.count = 0; GFX.scene.add(crumbM);
  for (let i = 0; i < NC; i++) crumbs.push({ on: false, p: new T3.Vector3(), v: new T3.Vector3(), s: 0, t: 0, life: 1, q: new T3.Quaternion(), w: new T3.Vector3(), c: new T3.Color(), suck: false });
  // puffs: soft camera-facing sparkles
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = n => { const a = new T3.InstancedBufferAttribute(new Float32Array(NP * n), n); a.setUsage(T3.DynamicDrawUsage); return a; }; g.setAttribute('ip', A(4)); g.setAttribute('ic', A(4)); g.instanceCount = 0;
  puffM = new T3.Mesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, uniforms: { uTime: GFX.U.uTime },
    vertexShader: 'attribute vec4 ip,ic; varying vec2 u; varying vec4 c; varying float near; void main(){ u=position.xy; c=ic; vec4 v=viewMatrix*vec4(ip.xyz,1.); near=1.-smoothstep(.08,.20,ip.w/max(1e-5,-v.z)); v.xy+=position.xy*ip.w; gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying vec2 u; varying vec4 c; varying float near; void main(){ float r=length(u); float k=floor(c.a), a=fract(c.a)*1.001; float s; if(k<.5) s=smoothstep(1.,.15,r)*.55; else { vec2 q=abs(u); s=max(smoothstep(.10,.0,q.x*q.y*4.+r*.06)*smoothstep(1.,.2,r),smoothstep(.35,.0,r)); } float o=s*a*near; gl_FragColor=vec4(c.rgb*o*(k<.5?1.:2.2),k<.5?o:o*.15); }' }));
  puffM.frustumCulled = false; puffM.renderOrder = 50; GFX.scene.add(puffM);
  for (let i = 0; i < NP; i++) puffs.push({ on: false, p: new T3.Vector3(), v: new T3.Vector3(), s: 0, t: 0, life: 1, c: new T3.Color(), k: 0, grow: 0 });
  // sugar star with a tall beam of light
  const pts = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .26 : .52; return [Math.cos(a) * r, Math.sin(a) * r]; });
  starM = new T3.Mesh(M.build([[M.extrude(pts, .14, .07), { c: '#ffd23f', s: [CakeTextures.LAYERS.soft, .25, 0, .5, 0, .16] }], ...[1, -1].map(s => [M.sphere(.045, 8, 6), { c: '#4a2416', s: S.eye, sc: [1, 1.4, .6], at: [s * .12, .05, .15] }]), [M.taper([[-.09, -.07, .15], [0, -.12, .16], [.09, -.07, .15]], () => .017, 8, 5), { c: '#4a2416', s: S.rubber }]]), mat); starM.visible = false; starM.castShadow = true; starM.frustumCulled = false; GFX.scene.add(starM);
  const bg = new T3.CylinderGeometry(.5, .5, 1, 20, 1, true); bg.translate(0, .5, 0);
  beamM = new T3.Mesh(bg, new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { uTime: GFX.U.uTime, c: { value: new T3.Vector3(1.5, 1.0, .25) } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float uTime; uniform vec3 c; void main(){ float a=pow(1.-u.y,1.6)*(.30+.12*sin(u.x*38.+uTime*2.)); gl_FragColor=vec4(c*a,1.); }' })); beamM.visible = false; beamM.frustumCulled = false; GFX.scene.add(beamM);
  // sight pyramid for the spy view
  const cg = new T3.BufferGeometry(); cg.setAttribute('position', new T3.BufferAttribute(new Float32Array(15), 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  coneM = new T3.Group(); coneM.add(new T3.Mesh(cg, new T3.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: .13, side: T3.DoubleSide, depthWrite: false })), new T3.LineSegments(new T3.WireframeGeometry(cg), new T3.LineBasicMaterial({ color: 0xffc21a }))); coneM.visible = false; coneM.children.forEach(c => c.frustumCulled = false); GFX.scene.add(coneM);
}
/* crumbs in planet space */
function crumb(p, up, h, colors, n, power = 1) {
  for (let i = 0; i < n; i++) { const c = crumbs[ci = (ci + 1) % NC]; c.on = true; c.t = 0; c.life = rnd(.55, 1.15); c.s = h * rnd(.030, .095) * power; c.p.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(h * .22).add(p); c.v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(h * 1.7).addScaledVector(up, h * rnd(1.8, 4.4)); c.q.setFromAxisAngle(_a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), rnd(0, 6)); c.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); c.c.copy(colors[i % colors.length]); c.suck = Math.random() < .42; }
}
function puff(p, v, s, color, life, kind = 0, grow = 1) { const c = puffs[pi = (pi + 1) % NP]; c.on = true; c.t = 0; c.life = life; c.p.copy(p); c.v.copy(v); c.s = s; c.c.copy(color); c.k = kind; c.grow = grow; }
function burst(p, up, h, color, n, kind = 1, sp = 3, size = .07) { for (let i = 0; i < n; i++) { _a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(h * sp * rnd(.4, 1)).addScaledVector(up, h * sp * .35); puff(p, _a, h * size * rnd(.6, 1.5), color, rnd(.45, 1.1), kind, .6); } }

function update(dt, me, up, Q, h, mouthW) {
  const qi = _q.copy(Q).invert(), mp = _b.copy(mouthW).applyQuaternion(qi).add(me).clone(); let n = 0; const g = 12.5 * h;
  for (const c of crumbs) {
    if (!c.on) continue; c.t += dt; const k = c.t / c.life; if (k >= 1) { c.on = false; continue; }
    if (c.suck && k > .34) { const e = (k - .34) / .66; c.p.lerp(mp, Math.min(1, dt * (5 + 22 * e))); if (c.p.distanceTo(mp) < h * .05) { c.on = false; continue; } }
    else { c.v.addScaledVector(up, -g * dt); c.p.addScaledVector(c.v, dt); if (c.t > .12) { const d = Planet.density(c.p.x, c.p.y, c.p.z, h); if (d > 0) { c.p.addScaledVector(up, Math.min(d, h * .3)); const vn = c.v.dot(up); if (vn < 0) c.v.addScaledVector(up, -vn * 1.36).multiplyScalar(.62); c.w.multiplyScalar(.6); } } }
    c.q.premultiply(_q.setFromAxisAngle(_a.copy(c.w).normalize(), c.w.length() * dt)); const sc = c.s * (k > .7 ? (1 - k) / .3 : 1);
    _p.copy(c.p).sub(me).applyQuaternion(Q); _m.compose(_p, _q.copy(Q).multiply(c.q), _s.setScalar(sc)); _m.toArray(crumbM.instanceMatrix.array, n * 16); crumbM.instanceColor.setXYZ(n, c.c.r, c.c.g, c.c.b); n++;
  }
  crumbM.count = n; crumbM.visible = n > 0; if (n) { crumbM.instanceMatrix.needsUpdate = true; crumbM.instanceColor.needsUpdate = true; }
  const ip = puffM.geometry.attributes.ip, ic = puffM.geometry.attributes.ic; n = 0;
  for (const c of puffs) { if (!c.on) continue; c.t += dt; const k = c.t / c.life; if (k >= 1) { c.on = false; continue; } c.v.multiplyScalar(Math.exp(-dt * 3.2)); c.p.addScaledVector(c.v, dt); _p.copy(c.p).sub(me).applyQuaternion(Q); ip.setXYZW(n, _p.x, _p.y, _p.z, c.s * (1 + c.grow * k)); ic.setXYZW(n, c.c.r, c.c.g, c.c.b, c.k + .999 * Math.min(.998, Math.sin(Math.PI * Math.pow(k, .6)))); n++; }
  puffM.geometry.instanceCount = n; puffM.visible = n > 0; if (n) { ip.needsUpdate = true; ic.needsUpdate = true; }
}
/* the sugar star */
const star = { on: false, p: new T3.Vector3(), up: new T3.Vector3(0, 1, 0), s: 1, t: 0 };
function drawStar(me, Q, h) { starM.visible = beamM.visible = star.on; if (!star.on) return; _p.copy(star.p).addScaledVector(star.up, star.s * (.75 + .12 * Math.sin(star.t * 3))).sub(me).applyQuaternion(Q); starM.position.copy(_p); _q.setFromUnitVectors(_a.set(0, 1, 0), _b.copy(star.up).applyQuaternion(Q)); starM.quaternion.copy(_q).multiply(_q.clone().setFromAxisAngle(_a.set(0, 1, 0), star.t * 2.4)); starM.quaternion.copy(new T3.Quaternion().setFromUnitVectors(_a.set(0, 1, 0), _b)).multiply(new T3.Quaternion().setFromAxisAngle(_a.set(0, 1, 0), star.t * 2.4)); starM.scale.setScalar(star.s); beamM.position.copy(star.p).sub(me).applyQuaternion(Q); beamM.quaternion.setFromUnitVectors(_a.set(0, 1, 0), _b); beamM.scale.set(star.s * .9, star.s * 11, star.s * .9); }
/* spy view: outline of what the real camera can see */
function drawCone(cam, far) { coneM.visible = !!cam; if (!cam) return; const t = Math.tan(cam.fov * Math.PI / 360), a = coneM.children[0].geometry.attributes.position; a.setXYZ(0, cam.position.x, cam.position.y, cam.position.z); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => { _p.set(x * t * cam.aspect, y * t, -1).multiplyScalar(far).applyQuaternion(cam.quaternion).add(cam.position); a.setXYZ(i + 1, _p.x, _p.y, _p.z); }); a.needsUpdate = true; const L = coneM.children[1]; L.geometry.dispose(); L.geometry = new T3.WireframeGeometry(coneM.children[0].geometry); }
function clear() { crumbs.forEach(c => c.on = false); puffs.forEach(c => c.on = false); star.on = false; }
return { init, crumb, puff, burst, update, star, drawStar, drawCone, clear, get starMesh() { return starM; } };
})();
