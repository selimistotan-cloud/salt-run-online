// The camera crew: owns the renderer, the moon and torch shadows, picture quality, and drops resolution when a device struggles.
import * as THREE from 'three';
import { clamp, lerp, noise2, wd, nr } from './util.js';
import { U, SKY, MAXL, MAXF, MAXH, skyMesh } from './gfx.js';
import { Post, P } from './post.js';
import { TextureBank, noiseTexture } from './tex.js';

export const TIERS = {
  smooth: { name: 'Smooth', px: .5e6, tex: 512, vol: 0, torch: 0, soft: 0, moon: 1024, msaa: 0, grass: .42, grassR: 11, grassMax: 2600, far: 90, leaf: .55 },
  medium: { name: 'Medium', px: .95e6, tex: 512, vol: 7, torch: 768, soft: 0, moon: 2048, msaa: 0, grass: .7, grassR: 13, grassMax: 3600, far: 140, leaf: .85 },
  high: { name: 'High', px: 1.8e6, tex: 1024, vol: 14, torch: 1024, soft: 1, moon: 2048, msaa: 0, grass: 1.15, grassR: 17, grassMax: 9000, far: 170, leaf: 1 },
  ultra: { name: 'Ultra', px: 3.6e6, tex: 1024, vol: 14, torch: 2048, soft: 1, moon: 4096, msaa: 4, grass: 1.5, grassR: 20, grassMax: 14000, far: 190, leaf: 1.15 },
};

export class View {
  constructor(canvas, tier) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(70, 1, .05, 220); this.scene.add(this.cam); this.sky = skyMesh(); this.scene.add(this.sky); U.uNoise.value = noiseTexture();
    this.moon = new THREE.DirectionalLight(0xffffff, 0); this.moon.castShadow = true; this.moon.shadow.autoUpdate = false; this.scene.add(this.moon, this.moon.target); this.torch = new THREE.SpotLight(0xffffff, 0, 26, .5, 0, 0); this.torch.castShadow = false; this.torch.shadow.autoUpdate = false; this.torch.shadow.camera.near = .12; this.scene.add(this.torch, this.torch.target);
    this.post = new Post(r); this.scale = 1; this.ms = 16; this.slow = 0; this.auto = true; this.gain = 1; this.setTier(tier); this.halos = []; this.black = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.black.needsUpdate = true; U.uMoonMap.value = U.uTMap.value = this.black; this.dawn = 0;
  }
  setTier(name) { this.tierName = name; this.floor = this.lighter = this.flat = this.was = 0; const t = this.tier = TIERS[name]; if (!this.bank || this.bank.size !== t.tex) { this.bank?.free(); this.bank = new TextureBank(this.r, t.tex); } U.uA.value = this.bank.a.texture; U.uB.value = this.bank.b.texture; this.bank.info.forEach((v, i) => U.uLay.value[i].copy(v)); U.uSoft.value = t.soft; for (const [l, s] of [[this.moon, t.moon], [this.torch, t.torch || 256]]) if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } U.uMoonPx.value = 1 / t.moon; U.uTPx.value = 1 / (t.torch || 256); this.moonDirty = 1; this.cw = 0; this.scale = 1; }
  resize() { const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2, dpr = Math.min(window.devicePixelRatio || 1, 3), full = w * h * dpr * dpr, k = Math.min(1, Math.sqrt(this.tier.px * this.scale / full)) * dpr, W = Math.max(64, Math.round(w * k / 2) * 2), H = Math.max(64, Math.round(h * k / 2) * 2); if (W === this.cw && H === this.ch) return; this.cw = W; this.ch = H; this.r.setSize(W, H, false); this.post.resize(W, H, this.tier.msaa); this.aspect = w / h; }
  // average frame time steers the resolution, in steps, with patience in both directions
  // still slow at the smallest picture: drop the costly light effects on the spot
  lite() { this.lighter = 1; this.floor = 0; this.tier = { ...this.tier, vol: 0, soft: 0, grass: this.tier.grass * .5, grassR: Math.min(11, this.tier.grassR) }; U.uSoft.value = 0; }
  pace(ms) {
    if (!this.auto) return; if (ms > 250) { this.long = (this.long || 0) + 1; if (this.long < 3) return; ms = 250; } else this.long = 0; // one long gap is only a paused tab
    this.ms = lerp(this.ms, ms, clamp(ms / 270, .03, .5)); this.wait = (this.wait || 0) - ms; if (this.wait > 0) return;
    // a smaller picture that is no faster means the screen itself is capped (battery saver), so give the sharpness back
    if (this.was) { if (this.ms > this.was * .93) { this.flat = (this.flat || 0) + 1; if (this.flat >= 2 && this.was < 40) { this.scale = this.sharp; this.auto = false; this.was = 0; return; } } else this.flat = 0; this.was = 0; }
    if (this.ms > 26 && this.scale <= .36) this.floor = (this.floor || 0) + ms; else this.floor = 0;
    if (this.ms > 23 && this.scale > .36) { if (!this.flat) this.sharp = this.scale; this.was = this.ms; this.scale = Math.max(.36, this.scale * (this.ms > 34 ? .72 : .86)); this.wait = 750; this.good = 0; }
    else if (this.ms < 17.4 && this.scale < 1) { if ((this.good = (this.good || 0) + ms) > 6000) { this.scale = Math.min(1, this.scale * 1.12); this.wait = 1500; this.good = 0; } } else this.good = 0;
  }
  useMap(map) {
    if (this.map) this.scene.remove(this.map.S.group); this.map = map; if (!map) return; this.scene.add(map.S.group); const e = map.env; U.uMoonDir.value.set(...e.moon).normalize(); this.halos = map.S.halos; this.sky.visible = map.sky !== 0;
    U.uWet.value = e.wet; U.uWind.value = e.wind; this.moonOn = e.moonK > 0; U.uMoonOn.value = this.moonOn ? 1 : 0; const R = map.reach || 47, c = this.moon.shadow.camera; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 190 }); c.updateProjectionMatrix(); this.moon.position.copy(U.uMoonDir.value).multiplyScalar(95); this.moon.target.position.set(0, 0, 0); this.moonDirty = 1; this.light(0);
  }
  // night sky and air for this map; k = how close to sunrise
  light(k) {
    this.dawn = k; const e = this.map.env, m = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), s = this.map.sky ? k : 0; U.uMoonCol.value.setRGB(...e.moonCol.map(v => v * e.moonK * (1 - s * .55))); const sky = m(e.sky, [.20, .16, .19], s), g = this.gain; U.uSky.value.setRGB(...sky.map(v => v * g)); U.uGnd.value.setRGB(...m(e.gnd, [.07, .055, .06], s).map(v => v * g)); U.uNear.value.setRGB(...e.near.map(v => v * g)); U.uFog.value.set(...e.fog); U.uFogCol.value.setRGB(...m(e.fogCol, [.34, .20, .17], s)); U.uFogTop.value.setRGB(...m(e.fogTop, [.16, .17, .25], s)); SKY.uDawn.value = s; SKY.uCloud.value = e.cloud ?? .5;
    P.uLift.value.setRGB(...m(e.lift, [.02, .012, .02], s)); P.uGain.value.setRGB(...m(e.gain, [1.08, .98, .92], s)); P.uSat.value = e.sat; P.uExp.value = e.exp * (.75 + .25 * g); P.uBloom.value = e.bloom;
  }
  aim(o) { const c = this.cam; c.position.set(o.x, o.y, o.z); c.rotation.set(o.pitch, o.yaw, o.roll || 0, 'YXZ'); const a = this.aspect || 1; let f = o.fov || 70; if (a < 1) f = lerp(f, Math.min(98, 2 * Math.atan(Math.tan(f * Math.PI / 360) / Math.pow(a, .55)) * 180 / Math.PI), 1); if (c.fov !== f || c.aspect !== a) { c.fov = f; c.aspect = a; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); }
  // o: { t, dt, sense, torch:{x,y,z,dx,dy,dz,k,c}, lights:[...], feet:[...], pulses:[...] }
  draw(o) {
    this.resize(); const r = this.r, T = this.tier, e = this.map.env; r.info.reset(); U.uTime.value = o.t; const n = noise2(o.t * 9, 3.1), q = noise2(o.t * 2.3, 9.7); U.uFlick.value = this.map.flicker ? this.map.flicker(o.t) : .72 + .42 * n * n + .18 * q; this.map.S.cull(this.cam.position.x, this.cam.position.z, this.moonDirty && this.moonOn); this.map.S.group.traverse(m => { if (m.userData.eyesOnly || m.userData.sign === 'cut') m.visible = !o.sense; }); if (this.map.sky) this.sky.visible = true;
    const tc = o.torch; if (tc && !o.sense && tc.k > .001) { U.uTPos.value.set(tc.x, tc.y, tc.z); U.uTDir.value.set(tc.dx, tc.dy, tc.dz).normalize(); U.uTCol.value.setRGB(...(tc.c || [1, .93, .80])).multiplyScalar(3.1 * tc.k); const s = T.torch > 0 && tc.sh !== 0; U.uTSh.value = s ? 1 : 0; if (s) { const l = this.torch; l.position.copy(U.uTPos.value); l.target.position.copy(U.uTPos.value).add(U.uTDir.value); l.angle = Math.acos(U.uTCone.value.x) * 1.03; l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.castShadow = true; l.shadow.needsUpdate = true; l.shadow.camera.far = 24; } } else { U.uTCol.value.setRGB(0, 0, 0); U.uTSh.value = 0; this.torch.castShadow = false; }
    const L = o.lights || []; for (let i = 0; i < MAXL; i++) { const l = L[i]; if (!l || o.sense) { U.uLp.value[i].w = 0; continue; } U.uLp.value[i].set(l.x, l.y, l.z, l.r); U.uLc.value[i].set(l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k); l.dir ? U.uLd.value[i].set(l.dir[0], l.dir[1], l.dir[2], l.cone) : U.uLd.value[i].set(0, -1, 0, -2); const b = l.box; b ? U.uLb.value[i].set(b[0], b[1], b[2], b[3]) : U.uLb.value[i].set(-999, -999, 999, 999); }
    const F = o.feet || []; for (let i = 0; i < MAXF; i++) { const f = F[i]; f ? U.uFeet.value[i].set(f.x, f.y, f.z, f.r) : U.uFeet.value[i].set(0, 0, 0, 0); }
    const H = this.post.halo, cx = this.cam.position, best = []; if (!o.sense) for (const h of this.halos) { const d = Math.hypot(wd(h.x - cx.x), h.y - cx.y, wd(h.z - cx.z)); if (d < 34) best.push([d, h]); } best.sort((a, b) => a[0] - b[0]); for (let i = 0; i < MAXH; i++) { const b = best[i]; if (b) { const h = b[1], f = (h.flick ? U.uFlick.value : 1) * clamp((34 - b[0]) / 10); H.uHp.value[i].set(nr(h.x, cx.x), h.y, nr(h.z, cx.z), h.k * f); H.uHc.value[i].set(...h.c); } else H.uHp.value[i].w = 0; } H.uDust.value = e.dust * 33 * .033; H.uShaft.value = this.moonOn ? e.shaft * (1 - this.dawn * .7) : 0;
    const pu = o.pulses || []; let k = 0; for (const p of pu) { if (k >= P.uPul.value.length) break; P.uPul.value[k].set(p.x, p.y, p.z, p.r); P.uPuB.value[k].set(p.k, p.max, p.kind, p.age); k++; } P.uPulN.value = k; for (; k < P.uPul.value.length; k++) P.uPul.value[k].w = 0;
    if (this.moonDirty && this.moonOn) { this.moonDirty = 0; this.moon.castShadow = true; this.moon.shadow.needsUpdate = true; const off = []; this.scene.traverse(m => { if (m.userData.actor && m.visible) { off.push(m); m.visible = false; } if (m.userData.moonOnly) m.castShadow = true; if (m.userData.blind) m.visible = true; }); this.post.render(this.scene, this.cam, { vol: -1 }); off.forEach(m => m.visible = true); U.uMoonMap.value = this.moon.shadow.map.texture; U.uMoonMat.value.copy(this.moon.shadow.matrix); this.scene.traverse(m => { if (m.userData.blind) m.visible = false; if (m.isInstancedMesh && m.customDepthMaterial) { m.userData.moonOnly = 1; m.castShadow = false; } }); }
    if (U.uTSh.value) { // the torch map is drawn during the main pass, so hand its matrix over first
      const s = this.torch.shadow; if (!s.map) { this.torch.shadow.needsUpdate = true; U.uTSh.value = 0; } else { U.uTMap.value = s.map.texture; s.updateMatrices(this.torch); U.uTMat.value.copy(s.matrix); } }
    this.post.render(this.scene, this.cam, { sense: o.sense, vol: T.vol, th: e.th });
  }
}
