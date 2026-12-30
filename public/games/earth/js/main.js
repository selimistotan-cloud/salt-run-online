/* Eat The Earth - the game
   Walk, look, eat, grow. The planet turns under your feet so "up" is always up. */
const Game = (function () {
'use strict';
const T3 = THREE, K = CakeCore, R = K.R, V3 = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const STEP = 1.6, LAST = Tools.LIST.length - 1, VOL = 4 / 3 * Math.PI * R * R * R * 1.012;
const NEED = [13, 20, 27, 34, 41, 48, 54, 58, 62, 64, 64, 62, 60, 60];             // full mouthfuls per utensil
const HATS = { 0: 'none', 2: 'party', 5: 'chef', 11: 'crown' };
const START = [52.75, 12.1], START_YAW = 1.86;                                   // a flat sunny meadow, windmill and wafer tower on the horizon

const mem = {};                                                                   // stands in when the browser keeps no storage

/* ---------- picture quality ---------- */
const QUAL = {
  low: { shadow: 768, msaa: 0, bloom: 3, aniso: 2, px: .75e6, detail: 5.0, reach: 1.05, dens: .62, tex: 256, soft: false, light: true },
  medium: { shadow: 1280, msaa: 4, bloom: 4, aniso: 4, px: 1.35e6, detail: 6.0, reach: 1.15, dens: .85, tex: 384, soft: false, light: false },
  high: { shadow: 2048, msaa: 4, bloom: 5, aniso: 8, px: 2.6e6, detail: 7.0, reach: 1.25, dens: 1, tex: 512, soft: true, light: false }
};
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const set = Object.assign({ quality: 'auto', sfx: .9, music: .55, sense: 1, view: 'behind', look: 0, invert: false, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches }, load('ete-settings') || {});
let qName = 'medium', resK = 1;
function load(k) { try { const v = JSON.parse(localStorage.getItem(k)); if (v) return v; } catch (e) {} return mem[k] || null; }
function store(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function drop(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }

/* ---------- state ---------- */
const G = { mode: 'load', L: 0, prog: 0, h: 1, hv: 0, eatenVol: 0, bites: 0, snacks: 0, time: 0, tastes: {}, combo: 0, comboT: 0, rush: 0, starIn: 14, level: 0, spy: false, paused: false };
const me = V3(), up = V3(0, 1, 0), Q = new T3.Quaternion(), Qi = new T3.Quaternion(), vel = V3(), lag = V3();
let blockedT = 0, camYaw = 0, camPitch = .38, camDist = 3.5, camD = 3.5, face = 0, faceT = 0, grounded = false, airT = 0, climb = 0, blocked = 0, stepPh = 0, eatT = -1, eatDone = 0, eatDur = .6, aimP = null, aimLocal = V3(0, .1, .7), aimSnack = null, cheer = 0, cheerCam = 0, shake = 0, flash = 0, lookIdle = 9, lostT = 0;
let hero, cam, spyCam, cakeMat, objMat, skinMat, camObstT = 0, biteLog = [];
const input = { x: 0, y: 0, eat: false, hop: false, lookX: 0, lookY: 0 };
const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _e = V3(), _q = new T3.Quaternion(), _q2 = new T3.Quaternion(), UP = V3(0, 1, 0), _m4 = new T3.Matrix4();

/* ---------- boot ---------- */
async function boot() {
  UI.init();
  UI.progress(.04, 'Preheating the oven');
  const canvas = document.getElementById('view'); qName = set.quality === 'auto' ? guess() : set.quality; const q = QUAL[qName];
  GFX.init(canvas, q); fit(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); saveGame(); API.manual = true; if (!document.hidden && set.quality !== 'low') { set.quality = qName === 'high' ? 'medium' : 'low'; store('ete-settings', set); } UI.lost(); });   // lost while playing: too heavy for this device, so start lighter next time
  const map = await readMap(); UI.progress(.16, 'Rolling out the continents'); await breathe();
  cakeMat = GFX.makeCakeMaterial(); objMat = GFX.makeObjMaterial({ tile: 1.5 }); skinMat = GFX.makeObjMaterial({ tile: 1.5 }); softShadows(q.soft);
  const cores = navigator.hardwareConcurrency || 4; Planet.init(cakeMat, map, touch ? clamp(cores - 2, 1, 3) : clamp(cores - 1, 1, 4)); GFX.scene.add(Planet.group); tunePlanet(q);
  UI.progress(.30, 'Whipping the frosting'); const tex = Planet.bakeTextures(q.tex); await breathe();
  const n = map.w * map.h, half = new Uint16Array(n * 4), H = T3.DataUtils.toHalfFloat; for (let i = 0; i < n; i++) { const e = (map.bytes[i] - 128) / 127; half[i * 4] = H(Math.sign(e) * e * e * 160); half[i * 4 + 1] = H(Math.pow(map.bytes[n + i] / 255, 1 / .6)); half[i * 4 + 2] = H(map.bytes[2 * n + i] / 255); half[i * 4 + 3] = H(map.bytes[3 * n + i] / 255); }
  UI.progress(.45, 'Waking up the baby'); await breathe();
  hero = Hero.create(objMat, skinMat); hero.setLook(set.look); GFX.scene.add(hero.group);
  UI.progress(.62, 'Polishing the spoons'); await breathe(); for (let i = 0; i < 3; i++) Tools.geo(i);
  const t = await tex; GFX.setTextures(t.size, t.tex, map.w, map.h, half); UI.progress(.78, 'Adding sprinkles'); await breathe();
  Fx.init(objMat, q.light); Field.init(objMat, { dens: q.dens, light: q.light, onEat: swallowSnack });
  cam = new T3.PerspectiveCamera(55, 1, .05, 4000); spyCam = new T3.PerspectiveCamera(50, 1, .1, 9000); fit();
  capInit(); UI.globeInit(map); UI.progress(.88, 'Baking the planet'); await breathe();
  titleScene(); for (let i = 0; i < 400; i++) { frame(.016, true); if (i > 12 && Planet.waiting === 0) break; UI.progress(.88 + .11 * Math.min(1, i / 120)); await new Promise(r => setTimeout(r, 6)); }
  frame(.0001, false); while (GFX.blank() && GFX.plainer()) frame(.0001, false);
  UI.progress(1, 'Ready'); await UI.icons(toolIcon); G.mode = 'title'; UI.show('title'); try { GFX.renderer.compile(GFX.scene, cam); } catch (e) {} last = performance.now(); requestAnimationFrame(loop); prep();
}
async function prep() { for (let i = 0; i < Tools.LIST.length; i++) { Tools.geo(i); await rest(); } for (const _ of Field.warm()) await rest(); }
const rest = () => new Promise(r => setTimeout(r, 24));
const breathe = () => new Promise(r => setTimeout(r, 0));
/* a first guess from the kind of graphics chip; after that the game watches its own speed */
function chip() { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)), l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return n; } catch (e) { return ''; } }
let guessed = null; function guess() {
  if (guessed) return guessed; const n = chip(), small = Math.max(screen.width, screen.height) < 900, few = (navigator.hardwareConcurrency || 4) <= 4;
  if (/swiftshader|llvmpipe|basic render|software/i.test(n) || /mali-(t|4|g3|g5)|powervr|adreno \(tm\) (3|4|5|60|61)/i.test(n)) return guessed = 'low';
  if (touch) return guessed = few && small ? 'low' : 'medium'; return guessed = /intel|uhd|iris|mali|adreno|videocore/i.test(n) && !/ arc /i.test(n) ? 'medium' : 'high';
}
function readMap() { return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, b = new Uint8Array(c.width * c.height); for (let i = 0; i < b.length; i++) b[i] = d[i * 4]; res({ w: im.width, h: im.height / 4, bytes: b }); }; im.onerror = rej; im.src = EARTH_MAP_PNG; }); }
function softShadows(on) { for (const m of [cakeMat, objMat, skinMat]) { if (on) m.defines = Object.assign(m.defines || {}, { SOFT_SHADOW: 1 }); else if (m.defines) delete m.defines.SOFT_SHADOW; m.needsUpdate = true; } }
function tunePlanet(q) { Planet.tune({ detail: q.detail, reach: q.reach, cap: 8, shadowAll: q.soft }); }
function fit() { const w = innerWidth, h = innerHeight, q = QUAL[qName], dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(q.px / (w * h * dpr * dpr))) * dpr * resK; GFX.resize(w * k, h * k); if (cam) { cam.aspect = spyCam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix(); spyCam.updateProjectionMatrix(); } }
function setQuality(n) { set.quality = n; store('ete-settings', set); applyQ(n === 'auto' ? guess() : n); }
function applyQ(n) { if (n === qName) { fit(); return; } qName = n; resK = resCap = 1; const q = QUAL[n]; softShadows(q.soft); GFX.applyQuality(q); tunePlanet(q); Field.tune({ dens: q.dens, light: q.light }); fit(); }

/* ---------- planting your feet ---------- */
function stand(lat, lon, high = 0) {
  const la = lat * Math.PI / 180, lo = lon * Math.PI / 180, d = V3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); me.copy(d).multiplyScalar(K.height(d.x, d.y, d.z, .1) + high); up.copy(d);
  const north = V3(0, 1, 0).addScaledVector(d, -d.y).normalize(), east = V3().crossVectors(north, d); _m4.makeBasis(east, d, north.negate()); Q.setFromRotationMatrix(_m4).invert(); Qi.copy(Q).invert(); vel.set(0, 0, 0); lag.set(0, 0, 0); grounded = false;
}
const sizeOf = () => Math.pow(STEP, G.L + clamp(G.prog, 0, 1));
/* pretend height: 60 cm for the baby, thousands of km at the end */
const tall = () => .60 * Math.pow(1.2742e7, Math.log(G.h) / Math.log(Math.pow(STEP, 14)));
function wield(i) { G.level = i; const t = Tools.LIST[i]; hero.hold(Tools.geo(i), t.len); let hat = 'none'; for (const k in HATS) if (i >= +k) hat = HATS[k]; hero.wear(hat); hero.age = clamp((i - 1) / 9, 0, 1); Sound.stage = i; UI.tool(i); }

/* ---------- title: a giant baby on a little cake Earth ---------- */
let titleT = 0;
function titleScene() {
  G.h = 235; G.L = 0; G.prog = 0; Planet.reset(); Field.reset(); Fx.clear(); stand(34, 8); camYaw = .62; camPitch = .10; hero.group.visible = true; hero.hold(Tools.geo(0), Tools.LIST[0].len); hero.wear('none'); hero.age = 0; hero.fat = .25; titleT = 0; biteLog = [];
  // one big slice is already missing
  const f = V3(.34, .30, .89).normalize().applyQuaternion(Qi), rt = V3().crossVectors(up, f).normalize(), fo = V3().crossVectors(rt, up).normalize();
  const mk = (o, p) => { const c = V3().addScaledVector(rt, p[0]).addScaledVector(up, p[1]).addScaledVector(fo, p[2]); return Object.assign({ x: c.x, y: c.y, z: c.z, ax: rt.x, ay: rt.y, az: rt.z, bx: up.x, by: up.y, bz: up.z, cx: fo.x, cy: fo.y, cz: fo.z }, o); };
  Planet.carve(mk({ t: 5, p: 0, q: 700, r: 560, wc: Math.cos(.60), ws: Math.sin(.60), b: 1300, i: 0 }, [140, 60, 560]));
  for (const [x, y, z, r] of [[-250, 330, 470, 70], [-330, 270, 440, 62], [-215, 250, 540, 58]]) Planet.carve(mk({ t: 0, p: r, b: r, i: r }, [x, y, z]));
}
function begin(fromSave) {
  if (!document.body.classList.contains('touch')) Input.lock(); Sound.start(); Sound.music(true); UI.hideAll(); G.mode = 'dive'; diveT = 0; diveFrom = camPose(); UI.fade(true); Sound.play('whoosh');
  setTimeout(() => {
    Planet.reset(); Field.reset(); Fx.clear(); Object.assign(G, { L: 0, prog: 0, eatenVol: 0, bites: 0, snacks: 0, time: 0, tastes: {}, combo: 0, rush: 0, starIn: 16 }); biteLog = [];
    if (fromSave) restore(fromSave); else stand(START[0], START[1]); G.h = sizeOf(); wield(Math.min(LAST, G.L)); hero.fat = 0; camYaw = START_YAW; camPitch = .30; face = faceT = camYaw + Math.PI; eatT = -1; cheer = 0; diveT = 0; G.mode = 'dive'; UI.fade(false); UI.show('hud'); UI.hud(G);
  }, 420);
}
let diveT = 0, diveFrom = null; const camPose = () => ({ p: cam.position.clone(), h: G.h });

/* ---------- saving: the list of bites is the whole planet ---------- */
function snapshot() {
  const num = v => Math.round(v * 1000) / 1000, un = v => Math.round(v * 1e4) / 1e4;
  return { v: 1, L: G.L, prog: num(G.prog), ev: G.eatenVol, bites: G.bites, snacks: G.snacks, time: Math.round(G.time), tastes: Object.keys(G.tastes), me: [me.x, me.y, me.z].map(num), up: [up.x, up.y, up.z].map(un), lm: Object.keys(Snacks.LM).filter(k => !Field.landmarks.some(m => m.type === k)),
    b: K.bites.map(B => [B.t, num(B.x), num(B.y), num(B.z), un(B.ax || 0), un(B.ay || 0), un(B.az || 0), un(B.bx || 0), un(B.by || 0), un(B.bz || 0), num(B.p || 0), num(B.q || 0), num(B.r || 0), num(B.w || 0), un(B.wc || 0), un(B.ws || 0), num(B.b), num(B.i)]) };
}
function restore(s) {
  Object.assign(G, { L: s.L, prog: s.prog, eatenVol: s.ev, bites: s.bites, snacks: s.snacks, time: s.time, tastes: {} }); s.tastes.forEach(t => G.tastes[t] = 1);
  Planet.setBites(s.b.map(a => { const B = { t: a[0], x: a[1], y: a[2], z: a[3], ax: a[4], ay: a[5], az: a[6], bx: a[7], by: a[8], bz: a[9], p: a[10], q: a[11], r: a[12], w: a[13], wc: a[14], ws: a[15], b: a[16], i: a[17] }; B.cx = B.ay * B.bz - B.az * B.by; B.cy = B.az * B.bx - B.ax * B.bz; B.cz = B.ax * B.by - B.ay * B.bx; return B; }));
  me.fromArray(s.me); up.fromArray(s.up).normalize(); Q.setFromUnitVectors(up, UP); Qi.copy(Q).invert(); vel.set(0, 0, 0); lag.set(0, 0, 0); Field.dropLandmarks(s.lm || []);
}
let saveT = 0; const saveGame = () => { if (G.mode === 'play' && G.bites > 2) store('ete-save', snapshot()); };

/* ---------- eating ---------- */
const probe = (x, y, z) => Planet.density(x, y, z, G.h);
function layerAt(x, y, z) { const r = Math.sqrt(x * x + y * y + z * z), d = K.height(x / r, y / r, z / r, 1) - r, fr = GFX.U.uFrost.value; if (d < fr) return 0; for (let i = 1; i < GFX.NL; i++) if (d < GFX.uB.value[i]) return i; return GFX.NL - 1; }
/* where should this bite land? look along the camera's tilt, then lower, until there is something to eat */
function takeAim() {
  const h = G.h, reach = h * 1.22; _a.copy(me).addScaledVector(up, h * .50); const fw = _b.set(Math.sin(faceT), 0, Math.cos(faceT)).applyQuaternion(Qi).clone(); let best = null; aimSnack = null;
  // a snack right in front?
  let bs = 1e9; for (const it of Field.all) { if (it.st > 1) continue; if (it.s < h * .16) continue; Field.near(it, _a.x, _a.y, _a.z, h, _d); const dx = _d.x - _a.x, dy = _d.y - _a.y, dz = _d.z - _a.z, d = _d.distanceTo(_a) || 1e-6, edge = d - Field.girth(it, h); if (edge > reach) continue; const cs = (dx * fw.x + dy * fw.y + dz * fw.z) / d; if (cs < .35) continue; const sc = edge - it.s * .35 - cs * h * .5; if (sc < bs) { bs = sc; const k = Math.min(1, reach * .92 / d, Math.max(.3, 1 - Field.girth(it, h) * .5 / d)); best = { p: V3(_a.x + dx * k, _a.y + dy * k, _a.z + dz * k), d: V3(dx, dy, dz).normalize(), snack: it }; } }
  if (best) { aimSnack = best.snack; return best; }
  const flatAim = camPitch > -.12 && camPitch < .66; let far = null;
  if (flatAim) for (const turn of [0, .4, -.4, .8, -.8]) {              // a wall of cake ahead: tunnel straight on, floor stays level
    _d.copy(fw).applyAxisAngle(up, turn); let hit = 0; for (let t = h * .16; t < reach * .92 && !hit; t += h * .07) for (const y of [.30, .58]) if (probe(me.x + up.x * h * y + _d.x * t, me.y + up.y * h * y + _d.y * t, me.z + up.z * h * y + _d.z * t) > 0) { hit = t; break; }
    if (hit) return { p: V3().copy(me).addScaledVector(up, h * .49).addScaledVector(_d, hit), d: _d.clone(), t: hit, wall: true };
  }
  const base = clamp(.20 + camPitch * .85, -.75, 1.25);
  for (const turn of [0, .45, -.45, .95, -.95, 1.6, -1.6, 2.4, -2.4, 3.14]) {
    _d.copy(fw).applyAxisAngle(up, turn);
    for (const add of [0, .28, .56, .9, -.3, -.62, -1.0]) { const an = clamp(base + add, -1.2, 1.5); _c.copy(_d).multiplyScalar(Math.cos(an)).addScaledVector(up, -Math.sin(an)); for (let t = h * .22; t < reach; t += h * .07) { if (probe(_a.x + _c.x * t, _a.y + _c.y * t, _a.z + _c.z * t) > 0) { const e = { p: _a.clone().addScaledVector(_c, t), d: _c.clone(), t }; if (t > h * .34) return e; far = far || e; break; } } }
  }
  if (far) return far; return { p: _a.clone().addScaledVector(fw, h * .8).addScaledVector(up, -h * .3), d: fw, miss: true };
}
function startBite() {
  const il = Math.hypot(input.x, input.y); faceT = il > .25 ? camYaw + Math.PI - Math.atan2(input.x, input.y) : camYaw + Math.PI;   // eat where you walk, or where you look
  const a = takeAim(); aimP = a; eatT = 0; eatDone = 0; const t = Tools.LIST[G.level]; eatDur = (.60 - Math.min(.10, G.level * .008)) / (G.rush > 0 ? 1.55 : 1);
  _a.copy(a.p).sub(me).applyQuaternion(Q); if (_a.x * _a.x + _a.z * _a.z > (G.h * .1) ** 2) faceT = Math.atan2(_a.x, _a.z);
  _q.setFromAxisAngle(UP, -faceT); aimLocal.copy(_a).applyQuaternion(_q).divideScalar(G.h); aimLocal.x *= .5; Sound.play('scoop');
}
const BALL = Array.from({ length: 150 }, (_, i) => { const r = Math.cbrt((i + .5) / 150), y = 1 - 2 * ((i * .7548776662) % 1), a = i * 2.39996, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q * r, y * r, Math.sin(a) * q * r]; });
function shapeBite(a, rb) {
  const b = Tools.LIST[G.level].bite, d = a.d, B = { t: b.t }; let X = V3(), Y = V3(), Z = V3(); const flatF = d.clone().addScaledVector(up, -d.dot(up)); if (flatF.lengthSq() < 1e-6) flatF.set(Math.sin(faceT), 0, Math.cos(faceT)).applyQuaternion(Qi); flatF.normalize();
  if (b.t === 4 || b.t === 6) { Y.copy(d).negate(); X.crossVectors(flatF, Y); if (X.lengthSq() < 1e-4) X.crossVectors(up, flatF); X.normalize(); Z.crossVectors(X, Y); } else if (b.t === 5 || b.t === 2) { Y.copy(up); X.crossVectors(Y, flatF).normalize(); Z.crossVectors(X, Y); } else { Z.copy(d); X.crossVectors(up, Z); if (X.lengthSq() < 1e-4) X.crossVectors(flatF, up); X.normalize(); Y.crossVectors(Z, X); }
  B.p = (b.p || 1) * rb; B.q = (b.q || 1) * rb; B.r = (b.r || 1) * rb; B.w = (b.w || .1) * rb; let bound = 1, inner = 1;
  if (b.t === 0) bound = inner = B.p; else if (b.t === 1 || b.t === 6) { bound = Math.max(B.p, B.q, B.r) * (b.t === 6 ? 1.06 : 1); inner = Math.min(B.p, B.q, B.r) * .94; } else if (b.t === 2) { bound = B.p + B.q; inner = B.q; } else if (b.t === 4) { bound = Math.hypot(B.p, B.q); inner = Math.min(B.p, B.q) * .95; } else if (b.t === 5) { B.wc = Math.cos(b.ang); B.ws = Math.sin(b.ang); bound = Math.hypot(B.r * 2 * Math.tan(b.ang), B.q, B.r); inner = B.q * .5; }
  const sink = b.t === 5 ? .30 : b.t === 4 ? .30 : .20, c = a.p.clone().addScaledVector(d, rb * sink); if (b.t === 5) c.addScaledVector(Z, rb * .25);
  Object.assign(B, { x: c.x, y: c.y, z: c.z, ax: X.x, ay: X.y, az: X.z, bx: Y.x, by: Y.y, bz: Y.z, cx: Z.x, cy: Z.y, cz: Z.z, b: bound, i: inner * .97 }); return B;
}
const cols = GFX.LAYERS.map(l => [new T3.Color(l[2]), new T3.Color(l[3])]); const KIND = GFX.LAYERS.map(l => /sponge|velvet|cake$|Honey cake/i.test(l[0]) ? 0 : /jam|jelly/i.test(l[0]) ? 3 : /honeycomb|core/i.test(l[0]) ? 2 : 1);
let mouthful = null;
function frostColor() { const d = _d.copy(me).normalize(), b = K.biomeAt(d.x, d.y, d.z), P = GFX.uPal.value, i = b.ice > .5 ? 11 : b.sd < 0 ? 1 : b.el > .2 ? 10 : b.dry > .62 ? 8 : b.dry > .36 ? 7 : b.dry > .14 ? 6 : 5; return new T3.Color(P[i].x, P[i].y, P[i].z); }
function landBite() {
  const h = G.h, tool = Tools.LIST[G.level], rb = h * mix(.49, .32, clamp((G.L + G.prog - 8) / 5, 0, 1)) * (G.rush > 0 ? 1.22 : 1), B = shapeBite(aimP, rb); let gain = 0; const caught = Field.bitten(B, h, G.rush > 0 ? 1.6 : 1, aimSnack); mouthful = { gain: 0, kind: 0, color: null, layer: -1 }; let inside = 0, solid = 0; const hist = {};
  if (!(aimSnack && caught.n)) {
    for (const s of BALL) { const x = B.x + s[0] * B.b, y = B.y + s[1] * B.b, z = B.z + s[2] * B.b; if (K.sdBite(B, x, y, z) >= 0) continue; inside++; if (probe(x, y, z) > 0) { solid++; const l = layerAt(x, y, z); hist[l] = (hist[l] || 0) + 1; } }
    if (solid) {
      const vol = 4 / 3 * Math.PI * B.b ** 3 * solid / BALL.length; G.eatenVol += vol; Planet.carve(B); biteLog.push(1); gain = Math.min(1.35, solid / inside * 1.75); let top = 0, tl = 0; for (const l in hist) if (hist[l] > top) { top = hist[l]; tl = +l; }
      const fc = frostColor(), pal = []; for (const l in hist) { const n = Math.max(1, Math.round(hist[l] / solid * 6)); for (let i = 0; i < n; i++) pal.push(+l === 0 ? fc : cols[l][i % 2]); }
      _c.copy(aimP.p); Fx.crumb(_c, up, h, pal, qName === 'low' ? 6 : 12); for (let i = 0; i < 4; i++) Fx.puff(_c, _d.set(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(h * 2.4), h * .16, pal[i % pal.length], .5, 0, 1.4);
      mouthful = { gain, kind: KIND[tl], color: tl === 0 ? fc : cols[tl][0], side: tl === 0 ? cols[1][0] : cols[tl][1], layer: tl, hist }; chunkLook(mouthful, tl, fc, hist); hero.chunk.visible = true; hero.chunkSize = .155;
      if (tl === GFX.NL - 1) { for (let i = 0; i < 8; i++) Fx.puff(_c, _d.set(Math.random() - .5, Math.random() * 1.4, Math.random() - .5).multiplyScalar(h * 3.4), h * .06, new T3.Color(2.2, .8, .12), .8, 1, .4); }
    }
  }
  if (caught.big) { Fx.crumb(aimP.p, up, h, [caught.big.col, new T3.Color('#d99a50'), new T3.Color('#fff6e8')], 9); Sound.play('munch', 2, .7); gain += .55; mouthful.gain += .55; mouthful.kind = 2; }
  G.bites++; if (gain > 0 || caught.n) { shake = Math.min(1, shake + .22); G.combo++; G.comboT = 1.6; Planet.V && 0; } if (h > 14 && G.bites % 12 === 0) Planet.forgetSmall(h * .035);
}
const chunkGeo = {};
function chunkLook(m, tl, fc, hist) {     // a little cube of cake with the right layers on it
  const ids = Object.keys(hist).map(Number).sort((a, b) => a - b).slice(0, 4); const g = Model.organic((x, y, z) => { const a = Math.abs(x) - .36, b = Math.abs(y) - .34, c = Math.abs(z) - .36; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - .13 + .05 * Math.sin(x * 9) * Math.sin(y * 8 + 1) * Math.sin(z * 9); }, [-.6, -.6, -.6], [.6, .6, .6], .15);
  if (hero.chunk.geometry) hero.chunk.geometry.dispose(); const cs = ids.map(l => l === 0 ? [fc.r, fc.g, fc.b] : [cols[l][0].r, cols[l][0].g, cols[l][0].b]); hero.chunk.geometry = Model.build([[g, { c: (x, y) => cs[clamp(Math.floor((.5 - y) * cs.length), 0, cs.length - 1)], s: Model.S.sponge }]]);
}
function swallow() {
  if (!mouthful || mouthful.gain <= 0) { hero.chew = Math.max(hero.chew, .3); return; } hero.chew = 1; hero.bump(.9); Sound.play('munch', mouthful.kind, 1); if (Math.random() < .4) setTimeout(() => Sound.play('gulp'), 190);
  feed(mouthful.gain); if (mouthful.layer >= 0) for (const l in mouthful.hist) if (mouthful.hist[l] > 5) taste('layer' + GFX.LAYERS[l][0], GFX.LAYERS[l][0], +l === 0 ? null : GFX.LAYERS[l][2]); mouthful = null;
}
function swallowSnack(it) {
  const h = G.h, k = it.s / h; G.snacks++; hero.chew = Math.max(hero.chew, .5); G.combo++; G.comboT = 1.6; const nm = it.cloud ? 'Cotton candy cloud' : it.lm || Field.TY[it.type][0];
  feed(it.cloud ? .9 : clamp(1.7 * k * k, .05, 3.2) + (it.lm ? 3 : 0)); if (k > .3) { Sound.play('munch', /cookie|house|man|cane|tower|pyr|clock|henge|gal|wind/.test(it.type) ? 2 : /gummy|bean|drop|berry|straw/.test(it.type) ? 3 : 1, .9); hero.bump(.7); } else Sound.play('pop', G.combo);
  _a.copy(hero.mouthW || UP).applyQuaternion(Qi).add(me); Fx.burst(_a, up, h, it.col, k > .3 ? 5 : 2, 1, 2.2, .045); if (it.lm) { taste('lm' + it.type, it.lm, '#ffd23f', true); Fx.burst(_a, up, h, new T3.Color('#ffd23f'), 26, 1, 5, .08); shake = 1; } else taste(nm, nm, '#' + it.col.getHexString(), it.cloud);
}
function taste(id, name, color, big) { if (G.tastes[id]) return; G.tastes[id] = 1; UI.taste(name, color, big); Sound.play('taste'); }
function feed(g) {
  const need = NEED[Math.min(G.L, NEED.length - 1)]; G.prog += g / need * (G.L >= 12 ? .8 : 1); hero.fat = clamp(G.prog, 0, 1); UI.nom(g); if (G.prog >= 1) levelUp();
}
function levelUp() {
  G.prog = Math.min(.12, G.prog - 1); G.L++; hero.bump(5); const i = Math.min(LAST, G.L), fresh = i !== G.level; if (fresh) { wield(i); cheer = 1.7; cheerCam = 1; hero.happy = 1.7; UI.party(1700); UI.banner(Tools.LIST[i].name, i, tallText()); Sound.play('burp', 1); setTimeout(() => Sound.play('grow'), 260); } else { cheer = .8; Sound.play('grow'); }
  _a.copy(me).addScaledVector(up, G.h * .5); Fx.burst(_a, up, G.h, new T3.Color('#ffd23f'), 30, 1, 5.5, .09); Fx.burst(_a, up, G.h, new T3.Color('#ff8fd0'), 16, 1, 4.5, .07); flash = .25; shake = .8; saveGame();
}
function tallText() { const m = tall(); return m < 1 ? Math.round(m * 100) + ' cm' : m < 10 ? m.toFixed(1) + ' m' : m < 1000 ? Math.round(m) + ' m' : m < 1e4 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 1000).toLocaleString('en') + ' km'; }

/* ---------- the sugar star: eat faster, bite bigger ---------- */
function starStep(dt) {
  const s = Fx.star, h = G.h; if (G.rush > 0) { G.rush -= dt; if (Math.random() < dt * 30) { _a.set(Math.random() - .5, Math.random(), Math.random() - .5).multiplyScalar(h).add(me); Fx.puff(_a, _b.copy(up).multiplyScalar(h * .8), h * .06, new T3.Color().setHSL(Math.random(), .9, .6), .8, 1, .3); } if (G.rush <= 0) { G.rush = 0; Sound.rush = 0; G.starIn = 26 + Math.random() * 14; } }
  else if (!s.on) { G.starIn -= dt; if (G.starIn <= 0 && grounded && G.L < 12) { const a = camYaw + Math.PI + (Math.random() - .5) * 2.2, d = h * (6 + Math.random() * 3); _a.set(Math.sin(a) * d, 0, Math.cos(a) * d).applyQuaternion(Qi).add(me).normalize(); const r = K.height(_a.x, _a.y, _a.z, .1); s.p.copy(_a).multiplyScalar(r); if (Math.abs(r - me.length()) < h * 5 && probe(s.p.x, s.p.y, s.p.z) > -h * .4) { s.up.copy(_a); s.on = true; s.t = 0; s.s = h * .62; } else G.starIn = 1.5; } }
  if (s.on) { s.t += dt; s.s = mix(s.s, h * .62, dt); if (s.p.distanceTo(me) < h * 1.0) { s.on = false; G.rush = 9; Sound.rush = 1; Sound.play('star'); hero.happy = 1; cheer = .5; UI.toast('Sugar rush!'); _a.copy(me).addScaledVector(up, h * .5); Fx.burst(_a, up, h, new T3.Color('#ffd23f'), 34, 1, 6, .1); flash = .3; } else if (s.t > 40 || s.p.distanceTo(me) > h * 22) { s.on = false; G.starIn = 10; } }
}

/* ---------- moving ---------- */
/* a ball of feelers: where bites overlap, distances lie, so we feel for real cake instead */
const FEEL = [[0, -1, 0]]; for (const [a, n, o] of [[.62, 6, 0], [1.12, 8, .4], [1.62, 8, 0], [2.3, 5, .3]]) for (let i = 0; i < n; i++) { const t = i / n * 6.2832 + o; FEEL.push([Math.sin(a) * Math.cos(t), -Math.cos(a), Math.sin(a) * Math.sin(t)]); }
const feltP = V3(); let felt = 0;
function feel(x, y, z, rc) {               // deepest feeler inside the cake
  felt = 0; const e = Qi.elements || null; for (const f of FEEL) { _e.set(f[0], f[1], f[2]).multiplyScalar(rc).applyQuaternion(Qi); const d = probe(x + _e.x, y + _e.y, z + _e.z); if (d > felt) { felt = d; feltP.set(x + _e.x, y + _e.y, z + _e.z); } } return felt;
}
function grad(x, y, z, e, out) { const a = probe(x + e, y - e, z - e), b = probe(x - e, y - e, z + e), c = probe(x - e, y + e, z - e), d = probe(x + e, y + e, z + e); return out.set(-(a - b - c + d), -(-a - b + c + d), -(-a + b - c + d)); }
function move(dt) {
  const h = G.h, eating = eatT >= 0, sp = h * 3.15 * (G.rush > 0 ? 1.45 : 1) * (eating && grounded ? .52 : 1); let ix = input.x, iy = input.y; const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; } const m = Math.min(1, l);
  // wish: relative to where the camera looks
  const s = Math.sin(camYaw), c = Math.cos(camYaw), wx = (ix * c - iy * s) * sp, wz = (-ix * s - iy * c) * sp, k = 1 - Math.exp(-dt * (grounded ? 13 : 4.5)); vel.x += (wx - vel.x) * k; vel.z += (wz - vel.z) * k;
  if (m > .05 && !eating) { faceT = Math.atan2(wx, wz); } const df = Math.atan2(Math.sin(faceT - face), Math.cos(faceT - face)); face += df * Math.min(1, dt * (eating ? 22 : 12));
  // hop
  if (input.hop && (grounded || airT < .12) && vel.y < h) { vel.y = h * 5.1; grounded = false; airT = 1; Sound.play('hop'); hero.bump(2.2); } input.hop = false;
  vel.y -= h * 13 * dt; if (vel.y < -h * 11) vel.y = -h * 11; if (climb > 0) { vel.y = Math.max(vel.y, h * 2.5); climb -= dt; }
  const px = me.x, py = me.y, pz = me.z; _a.copy(vel).multiplyScalar(dt).applyQuaternion(Qi); me.add(_a);
  // ball at your feet against the cake
  const rc = h * .235, was = grounded; let gnd = false, wall = false; blocked = 0;
  for (let i = 0; i < 6; i++) {
    if (feel(me.x + up.x * rc, me.y + up.y * rc, me.z + up.z * rc, rc) <= h * .002) break;
    grad(feltP.x, feltP.y, feltP.z, h * .05, _b); const gl = _b.length(); if (gl < 1e-9) _b.copy(up); else _b.divideScalar(gl); const nu = _b.dot(up); if (nu < -.3) _b.addScaledVector(up, -nu + .15).normalize(); if (felt > rc * 1.2) _b.lerp(up, .5).normalize();
    me.addScaledVector(_b, Math.min(felt, h * .25) + h * .001); if (nu > .42) gnd = true; else wall = true; _c.copy(_b).applyQuaternion(Q); const vn = vel.dot(_c); if (vn < 0) vel.addScaledVector(_c, -vn);
  }
  // glue to gentle slopes
  if (!gnd && was && vel.y <= h * .6 && climb <= 0) { let k = 0; for (; k < 6; k++) { if (feel(me.x + up.x * (rc - h * .055), me.y + up.y * (rc - h * .055), me.z + up.z * (rc - h * .055), rc) > 0) { gnd = true; break; } me.addScaledVector(up, -h * .055); } if (!gnd) me.addScaledVector(up, h * .33); }
  if (gnd) { if (!was && vel.y < -h * 1.2 || !was && airT > .35) { Sound.play('land'); hero.bump(-2.6); if (h > 20) shake = Math.min(1, shake + .3); } grounded = true; airT = 0; vel.y = Math.max(vel.y, 0) * .2; } else { grounded = false; airT += dt; }
  // big snacks are solid
  const hit = Field.bump(me, up, h, h * .17, _d); if (_d.lengthSq() > 0) me.add(_d);
  // scramble up walls
  if (m > .3) { _a.set(me.x - px, me.y - py, me.z - pz).applyQuaternion(Q); const want = Math.hypot(wx, wz) * dt, got = (_a.x * wx + _a.z * wz) / (Math.hypot(wx, wz) || 1); if (got < want * .45 && wall && !hit) blockedT += dt; else blockedT = Math.max(0, blockedT - dt * 2); if (blockedT > (eating ? .7 : .05) && wall && !hit) { blocked = 1; climb = .12; } } else blockedT = 0;
  // turn the world so that up stays up
  Planet.upAt(me, _e); { const rr = me.length() / h; if (rr < 2.6) _e.lerp(up, 1 - sm(.4, 2.6, rr)).normalize(); } up.lerp(_e, 1 - Math.exp(-dt * 6)).normalize(); _a.copy(up).applyQuaternion(Q); _q.setFromUnitVectors(_a, UP); Q.premultiply(_q).normalize(); vel.applyQuaternion(_q); lag.applyQuaternion(_q); Qi.copy(Q).invert();
  _a.set(me.x - px, me.y - py, me.z - pz).applyQuaternion(Q); lag.sub(_a); const lk = Math.exp(-dt * 9), ly = Math.exp(-dt * 6.5); lag.x *= lk; lag.z *= lk; lag.y *= ly; if (lag.length() > h * .9) lag.setLength(h * .9);
  // footsteps
  const mv = Math.hypot(vel.x, vel.z) / (h * 3.15); if (grounded && mv > .2) { stepPh += dt * (6.2 + 6.4 * mv); if (stepPh > Math.PI) { stepPh -= Math.PI; Sound.play('step'); if (h > 12) shake = Math.min(1, shake + .05); if (G.L > 3 && qName !== 'low') for (let i = 0; i < 2; i++) { _a.set((Math.random() - .5) * .4, .04, (Math.random() - .5) * .4).multiplyScalar(h).applyQuaternion(Qi).add(me); Fx.puff(_a, _b.copy(up).multiplyScalar(h * .5), h * .10, new T3.Color(1, .97, .9), .5, 0, 1.6); } } }
  // lost in space? drift back to the cake
  if (!grounded) { lostT += dt; if (lostT > 3.2 || me.length() > R * 3.2) rescue(); } else lostT = 0; return mv;
}
function rescue() { lostT = 0; const l = Planet.lump(); if (!l) return; _a.set(l[0], l[1], l[2]); const d = _a.clone().sub(me); if (d.lengthSq() < 1) d.set(0, -1, 0); d.normalize(); let p = me.clone(); for (let i = 0; i < 900; i++) { if (probe(p.x, p.y, p.z) > 0) break; p.addScaledVector(d, Math.max(G.h * .1, -probe(p.x, p.y, p.z) * .6)); if (p.distanceTo(me) > 2600) return; } me.copy(p).addScaledVector(d, -G.h * .25); Planet.upAt(me, up); Q.setFromUnitVectors(up, UP); Qi.copy(Q).invert(); vel.set(0, 0, 0); lag.set(0, 0, 0); Sound.play('whoosh'); flash = .2; }

/* ---------- camera ---------- */
function blockedTo(x, y, z, sy) {          // is there cake between the camera and the baby?
  const h = G.h; _c.set(x, y, z).applyQuaternion(Qi).add(me); _d.set(0, h * sy, 0).add(lag).applyQuaternion(Qi).add(me); const L = _c.distanceTo(_d); _c.sub(_d).divideScalar(L || 1);
  for (let t = h * .30; t < L; ) { const d = probe(_d.x + _c.x * t, _d.y + _c.y * t, _d.z + _c.z * t); if (d > 0) return true; t += Math.max(-d * .85, h * .10); } return false;
}
/* the sliced face: a disc through the baby, solid wherever there is cake */
const CN = 28; let capM = null, capA = null;
function capInit() { const g = new T3.BufferGeometry(), n = CN * CN; capA = { position: new Float32Array(n * 3), nor: new Float32Array(n * 4), aux: new Float32Array(n * 2), den: new Float32Array(n) }; for (const k in capA) g.setAttribute(k, new T3.BufferAttribute(capA[k], capA[k].length / n)); const ix = []; for (let j = 0; j < CN - 1; j++) for (let i = 0; i < CN - 1; i++) { const a = j * CN + i; ix.push(a, a + 1, a + CN + 1, a, a + CN + 1, a + CN); } g.setIndex(ix); capM = new T3.Mesh(g, GFX.makeCakeMaterial(true)); capM.frustumCulled = false; capM.receiveShadow = false; capM.visible = false; GFX.scene.add(capM); }
capDraw.n = 0; function capDraw() {
  const h = G.h, U = GFX.U.uCut.value, on = U.w > .01; capM.visible = on; if (!on) { capDraw.on = false; return; } const c = _a.set(U.x, U.y, U.z), n = _b.copy(cam.position).sub(c), nl = n.length(); n.divideScalar(nl); c.addScaledVector(n, -h * .30); const rt = _c.set(0, 1, 0).cross(n); if (rt.lengthSq() < 1e-4) rt.set(1, 0, 0); rt.normalize(); const u2 = _d.crossVectors(n, rt), S = U.w * h * 1.03 * (1 + h * .30 / nl), st = 2 * S / (CN - 1), A = capA, D = A.den;
  if (capDraw.n++ % (qName === 'high' ? 1 : 2) && capDraw.on) return; capDraw.on = true;   // slower devices refresh it every other frame
  const nP = n.clone().applyQuaternion(Qi), rP = rt.clone().applyQuaternion(Qi), uP = u2.clone().applyQuaternion(Qi), cP = c.clone().applyQuaternion(Qi).add(me); Planet.focus(cP.x, cP.y, cP.z, S * 1.45);
  const H = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = -S + i * S * 2 / 3, y = -S + j * S * 2 / 3, X = cP.x + rP.x * x + uP.x * y, Y = cP.y + rP.y * x + uP.y * y, Z = cP.z + rP.z * x + uP.z * y, r = Math.hypot(X, Y, Z) || 1; H.push(K.height(X / r, Y / r, Z / r, h * .4)); } const co = K.coast, dep = A.aux;
  for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const k = j * CN + i, x = -S + i * st, y = -S + j * st, o = k * 3; A.position[o] = c.x + rt.x * x + u2.x * y; A.position[o + 1] = c.y + rt.y * x + u2.y * y; A.position[o + 2] = c.z + rt.z * x + u2.z * y; const X = cP.x + rP.x * x + uP.x * y, Y = cP.y + rP.y * x + uP.y * y, Z = cP.z + rP.z * x + uP.z * y, fi = i / (CN - 1) * 3, fj = j / (CN - 1) * 3, a = Math.min(2, Math.floor(fi)), b = Math.min(2, Math.floor(fj)), u = fi - a, v = fj - b, q = b * 4 + a; const HH = (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + 4] * (1 - u) + H[q + 5] * u) * v; dep[k * 2] = HH - Math.sqrt(X * X + Y * Y + Z * Z); dep[k * 2 + 1] = co; A.nor[k * 4] = nP.x; A.nor[k * 4 + 1] = nP.y; A.nor[k * 4 + 2] = nP.z; A.nor[k * 4 + 3] = 1; }
  const at = (i, j) => { const x = -S + i * st, y = -S + j * st, t = dep[(j * CN + i) * 2]; return t < -st * 2 ? t : Math.min(t, Planet.hollow(cP.x + rP.x * x + uP.x * y, cP.y + rP.y * x + uP.y * y, cP.z + rP.z * x + uP.z * y)); };
  // coarse first, then only refine where the edge runs
  for (let j = 0; j < CN; j += 2) for (let i = 0; i < CN; i += 2) D[j * CN + i] = at(i, j);
  const lim = st * 3.2; for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { if (!(i & 1) && !(j & 1)) continue; const i0 = i & ~1, j0 = j & ~1, i1 = Math.min(CN - 2, i0 + 2), j1 = Math.min(CN - 2, j0 + 2), a = D[j0 * CN + i0], b = D[j0 * CN + i1], e = D[j1 * CN + i0], f = D[j1 * CN + i1], m = (a + b + e + f) / 4; D[j * CN + i] = Math.min(Math.abs(a), Math.abs(b), Math.abs(e), Math.abs(f)) < lim || i > CN - 3 || j > CN - 3 ? at(i, j) : m; }
  for (let k = 0; k < CN * CN; k++) if (dep[k * 2] < 0) dep[k * 2] = 0;
  for (const k in capA) capM.geometry.attributes[k].needsUpdate = true;
}
const inCake = (x, y, z) => { _c.set(x, y, z).applyQuaternion(Qi).add(me); return probe(_c.x, _c.y, _c.z) > -G.h * .02; };
let inside = 0, insideT = 0, cut = 0, hidT = 0;
let pitchUp = 0, fpv = 0;
function camera(dt) {
  const h = G.h, sn = set.sense; camYaw -= input.lookX * sn; camPitch = clamp(camPitch + input.lookY * sn * (set.invert ? -1 : 1), -.95, 1.42); if (input.lookX || input.lookY) lookIdle = 0; else lookIdle += dt; input.lookX = input.lookY = 0;
  // gently swing behind you while you walk (helps on touch)
  if (UI.lazyCam() && lookIdle > .7 && Math.hypot(input.x, input.y) > .3 && G.mode === 'play') { const a = -Math.atan2(input.x, input.y); if (Math.abs(a) < 2.4) camYaw += a * dt * (eatT >= 0 ? .45 : .9); }
  fpv += ((set.view === 'eyes' && G.mode === 'play' && cheerCam < .02 ? 1 : 0) - fpv) * Math.min(1, dt * 7); if (fpv > .995) fpv = 1; if (fpv < .005) fpv = 0;
  cheerCam = Math.max(0, cheerCam - dt / 1.75); const cc = sm(0, .22, cheerCam) * sm(1.02, .80, cheerCam) * (G.mode === 'play' ? 1 : 0);
  const yaw = camYaw + cc * 2.55, want = (camDist + Math.min(1, G.L / 10) * .55) * h * (1 - cc * .44); let pit = mix(camPitch, .16, cc);
  // the camera never bumps into things: it looks over the edge of a pit, and straight through the cake when you tunnel
  const ex = lag.x, ey = lag.y + h * .66, ez = lag.z; let bp = 0, buried = true; for (const add of [0, .16, .34, .55, .8]) { const p = Math.min(1.40, pit + add), cp = Math.cos(p); if (!inCake(ex + Math.sin(yaw) * cp * want, ey + Math.sin(p) * want, ez + Math.cos(yaw) * cp * want)) { bp = add; buried = false; break; } }
  pitchUp += ((buried ? 0 : bp) - pitchUp) * Math.min(1, dt * 4);   const p = Math.min(1.42, pit + pitchUp), cp = Math.cos(p), D = want * (1 - .22 * inside); camD = D / h;
  cam.position.set(ex + Math.sin(yaw) * cp * D, ey + Math.sin(p) * D, ez + Math.cos(yaw) * cp * D); _a.set(0, h * mix(.66, .52, cc), 0).add(lag);
  const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; insideT = inCake(cx, cy, cz) ? Math.min(.3, insideT + dt) : Math.max(0, insideT - dt * 2); const under = insideT > .06 && fpv < .5; inside += ((under ? 1 : 0) - inside) * Math.min(1, dt * 11); const nb = fpv < .5 ? blockedTo(cx, cy, cz, .88 * room) + blockedTo(cx, cy, cz, .55 * room) + blockedTo(cx, cy, cz, .22) : 0; hidT = nb >= (cut > .1 ? 1 : 2) ? .35 : hidT - dt; const hid = hidT > 0 && fpv < .5; cut += ((under ? 2.5 : hid ? 1.22 : 0) - cut) * Math.min(1, dt * 8); if (cut < .03 && !hid && !under) cut = 0; _a.set(0, h * mix(.66, .52, cc), 0).add(lag);
  if (fpv > 0) { const e = _b.set(Math.sin(face) * h * .10, h * .80 * room * (1 + hero.squash * .5), Math.cos(face) * h * .10), dx = -Math.sin(camYaw) * Math.cos(camPitch), dy = -Math.sin(camPitch), dz = -Math.cos(camYaw) * Math.cos(camPitch); cam.position.lerp(e, fpv); _c.set(dx, dy, dz).multiplyScalar(h).add(e); _a.lerp(_c, fpv); }
  const fov = (innerWidth < innerHeight ? 68 : 55) + fpv * 13 + GFX.U.uRush.value * 7; if (Math.abs(fov - cam.fov) > .05) cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
  if (shake > 0 && set.shake) { const a = shake * shake * h * .045, t = performance.now() / 1000; cam.position.x += Math.sin(t * 61) * a; cam.position.y += Math.sin(t * 73 + 1) * a; } shake = Math.max(0, shake - dt * 2.4);
  cam.lookAt(_a); lens(h);
}
function lens(h) { cam.near = Math.max(.02, h * (fpv > .5 ? .02 : .06)); cam.far = Math.max(2800, h * 40 + 1500); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }

/* ---------- one frame ---------- */
let last = 0, slow = 0, fast = 0, warm = 0, avg = 16, resCap = 1, raisedT = 1e9;
function loop(t) {
  requestAnimationFrame(loop); if (API.manual) { last = t; return; } let dt = (t - last) / 1000; last = t; if (dt < 0) dt = .016; if (!document.hidden) adapt(dt * 1000); dt = Math.min(dt, .12); try { frame(dt, false); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); UI.crash(e); } }
}
function adapt(ms) {                       // keep it smooth on slower tablets by drawing fewer pixels first (all times in ms)
  if (G.mode !== 'play' && !(G.mode === 'dive' && ms > 120) || G.paused) { warm = 0; return; } if (ms > 4000) return; ms = Math.min(ms, 1000); warm += ms; raisedT += ms; if (warm < 1500) return;
  avg += (ms - avg) * (1 - Math.exp(-ms / 350)); slow = avg > 23 ? slow + ms * (avg > 42 ? 2.2 : 1) : Math.max(0, slow - ms * 2); fast = avg < 17.6 ? fast + ms : 0;
  if (slow > 900) {
    slow = fast = 0; warm = 700; if (raisedT < 12000) resCap = resK / 1.08; const step = set.quality === 'auto' && qName !== 'low';
    if (step && (avg > 48 || resK <= .62)) applyQ(qName === 'high' ? 'medium' : 'low'); else if (resK > .62) { resK = Math.max(.6, resK * .87); fit(); } avg = 20;
  } else if (fast > 15000 && resK < resCap - .01) { fast = 0; raisedT = 0; resK = Math.min(resCap, resK * 1.08); fit(); }
}
function frame(dt, warmUp) {
  const live = G.mode === 'play' && !G.paused; let mv = 0; Input.poll(dt, live);
  if (live) {
    G.time += dt; let left = dt; const target = sizeOf(); G.h += (target - G.h) * Math.min(1, dt * 5);
    while (left > 1e-4) { const s = Math.min(left, 1 / 40); mv = move(s); left -= s; }
    if (cheer > 0) cheer = Math.max(0, cheer - dt); if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
    // eat, eat, eat
    if (eatT < 0 && input.eat && cheer < 1.2) startBite();
    if (eatT >= 0) { eatT += dt / eatDur; if (eatDone === 0 && eatT >= .36) { eatDone = 1; landBite(); } if (eatDone === 1 && eatT >= .72) { eatDone = 2; swallow(); } if (eatT >= 1) { eatT = -1; if (input.eat && cheer < 1.2) startBite(); } }
    if (qName !== 'low' && Math.random() < dt * 9) { const hh = G.h; _a.set((Math.random() - .5) * 7, .3 + Math.random() * 2.4, (Math.random() - .5) * 7).multiplyScalar(hh).applyQuaternion(Qi).add(me); if (probe(_a.x, _a.y, _a.z) < 0) Fx.puff(_a, _b.copy(up).multiplyScalar(hh * (.1 + Math.random() * .3)), hh * (.018 + Math.random() * .026), Math.random() < .5 ? airA : airB, 2.2 + Math.random() * 1.6, 1, .2); }
    Field.graze(me, up, G.h, 3); for (const it of Field.fresh) if (Math.random() < .8) Sound.play('eek'); starStep(dt);
    saveT += dt; if (saveT > 12) { saveT = 0; saveGame(); } checkEnd();
  } else if (G.mode === 'title') { titleT += dt; }
  Ending.step(dt);
  if (live) feelRoom(dt); else if (G.mode !== 'play') { room = 1; GFX.U.uLamp.value = shelter = 0; }
  // baby
  const h = G.h, hg = hero.group, st = { move: live ? mv : 0, air: !grounded && airT > .14 && live, climb: climb > 0 ? 1 : 0, eat: eatT, aim: aimLocal, cheer: Math.max(cheer > 0 ? sm(0, .25, cheer) : 0, Ending.cheer || 0), look: G.mode === 'title' ? Math.sin(titleT * .6) * .35 : 0, eyes: fpv > .5 };
  if (G.mode === 'title') { const c = titleT % 5.2; st.eat = c < .95 ? c / .95 : -1; st.aim = aimLocal.set(.05, .02, .62); face = faceT = .30; if (c > .7 && c < .75) hero.chew = 1; }
  hero.update(dt, st); hg.scale.y *= room; hg.scale.x *= 1 + (1 - room) * .35; hg.scale.z *= 1 + (1 - room) * .35; hg.rotation.y = face; const sq = hg.scale.clone(); hg.scale.multiplyScalar(h); hg.position.set(0, -h * .012, 0); hg.updateMatrixWorld(true); hero.mouthW = hero.mouthW || V3(); hero.mouthW.set(0, .632 - .53, .27); hero.bones.head.localToWorld(hero.mouthW); hero.mesh.visible = true; hero.group.scale.copy(sq); hg.scale.multiplyScalar(h);
  // camera
  if (cam.view && G.mode !== 'title' && G.mode !== 'load') cam.clearViewOffset();
  if (Ending.active) Ending.camera(cam, dt); else if (G.mode === 'title' || G.mode === 'load') { const t = titleT, wide = innerWidth > innerHeight; const D = wide ? 1450 : 2250; camYaw = .30 + Math.sin(t * .16) * .16; cam.position.set(Math.sin(camYaw) * D, 210 + Math.sin(t * .23) * 60, Math.cos(camYaw) * D); _a.set(0, wide ? -190 : -40, 0); cam.lookAt(_a); if (wide) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .19, 0, innerWidth, innerHeight); lens(h); }
  else if (G.mode === 'dive') { diveT += dt / 2.6; const k = Math.min(1, diveT), e = 1 - Math.pow(1 - k, 3); camera(dt); _b.copy(cam.position); const d0 = 1500, d = Math.exp(mix(Math.log(d0), Math.log(Math.max(.5, _b.length())), e)), a = (1 - e) * 2.1; _c.set(Math.sin(camYaw + a), mix(1.5, _b.y / Math.max(.1, Math.hypot(_b.x, _b.z)), e), Math.cos(camYaw + a)).normalize().multiplyScalar(d); cam.position.copy(_c); _a.set(0, h * .6 * e, 0); cam.lookAt(_a); lens(Math.max(h, d * .10)); if (k >= 1) { G.mode = 'play'; UI.intro(); } }
  else camera(live ? dt : Math.min(dt, .016));
  hideHead(fpv > .55 && G.mode === 'play');
  draw(dt, warmUp);
}
let room = 1, shelter = 0, roomN = 0;
function feelRoom(dt) {                    // low ceiling: the baby squishes. roof overhead: a cosy lamp comes on
  const h = G.h; let y = 1.1; for (let k = .55; k < 1.1; k += .09) if (probe(me.x + up.x * h * k, me.y + up.y * h * k, me.z + up.z * h * k) > 0) { y = k; break; } room += (clamp((y - .04) / 1.0, .55, 1) - room) * Math.min(1, dt * 14);
  if (roomN++ % 5 === 0) { let n = 0; for (const [a, b] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6], [.9, .9], [-.9, -.9]]) { _c.set(a, 1, b).normalize().applyQuaternion(Qi); for (let t = h * 1.1; t < h * 9; t += h * .55) if (probe(me.x + _c.x * t, me.y + _c.y * t, me.z + _c.z * t) > 0) { n++; break; } } feelRoom.t = n / 7; } shelter += ((feelRoom.t || 0) - shelter) * Math.min(1, dt * 3.5); GFX.U.uLamp.value = shelter;
}
const insideCol = new T3.Color('#6b3a22');
function hideHead(on) { const b = hero.bones.head; if (on) b.scale.setScalar(.0001); }
const _colT = new T3.Color(), airA = new T3.Color(1, .93, .78), airB = new T3.Color(1, .72, .84);
function draw(dt, warmUp) {
  const h = G.h, U = GFX.U; U.uH.value = h; U.uTime.value = performance.now() / 1000 % 3600; U.uFeet.value.set(0, 0, 0, h); U.uFrost.value = clamp(.25 * h, .25, 15); U.uRush.value += ((G.rush > 0 ? Math.min(1, G.rush) : 0) - U.uRush.value) * Math.min(1, dt * 4);
  const lg = Math.log2(h) - .30, k = Math.floor(lg), f = lg - k, sc = q => .40 / Math.pow(2, q); U.uDet.value.set(sc(k), sc(k + 1), clamp((f - .7) / .3, 0, 1));
  const camUp = cam.position.length(); _a.copy(cam.position).applyQuaternion(Qi).add(me); const alt = Math.max(0, _a.length() - R); U.uAir.value = Math.exp(-Math.max(0, alt - 10) / 85); U.uFogK.value = .0046 * Math.pow(Math.max(1, h), -.42); U.uHalo.value = clamp((1 - Planet.eaten) * 1.25, 0, 1);
  _m4.makeRotationFromQuaternion(Qi); U.uToPl.value.setFromMatrix4(_m4); U.uPl.value.copy(me); _b.copy(me).negate().applyQuaternion(Q); GFX.sky.uniforms.uC.value.copy(_b).sub(cam.position); GFX.sky.uniforms.uPR.value = R - 2;
  const g = GFX.envSky.uniforms.uGnd.value; if (!draw.n || draw.n++ > 40) { draw.n = 1; const c = frostColor(); draw.g = [c.r * .75, c.g * .75, c.b * .75]; U.uGndA.value.set(.16 + c.r * .22, .14 + c.g * .16, .14 + c.b * .16); } g.set(...draw.g);
  const see = G.mode === 'play'; U.uCut.value.set(lag.x, lag.y + h * .5, lag.z, see && !G.spy ? cut : 0); U.uInside.value = see && !G.spy ? inside : 0; if (see && inside > .01) { _c.copy(cam.position).applyQuaternion(Qi).add(me); const l = layerAt(_c.x, _c.y, _c.z); insideCol.lerp(l ? cols[l][1] : _colT.setRGB(...draw.g), Math.min(1, dt * 5)); U.uInsideCol.value.set(insideCol.r, insideCol.g, insideCol.b); }
  const sun = GFX.sun, r = h * (G.L > 9 ? 5.5 : 7.5), sd = U.uSunDir.value; sun.position.copy(sd).multiplyScalar(h * 26); const s = sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = h * 2; s.far = h * 60; s.updateProjectionMatrix(); sun.shadow.normalBias = .028 * h; sun.shadow.bias = -.0009;
  const spy = G.spy && G.mode === 'play'; if (spy) { U.uAir.value = 0; U.uHalo.value = 0; }                  // everything asleep shows as empty night
  Planet.update(cam, me, Q, G.mode === 'title' || G.mode === 'load' ? 90 : G.mode === 'dive' ? Math.max(h, cam.position.length() * .12) : h, sd, spy); Field.update(warmUp ? 0 : dt, me, up, Q, h, hero.mouthW, cam.position, spy, G.mode === 'play' && inside > .5); Fx.update(dt, me, up, Q, h, hero.mouthW); Fx.drawStar(me, Q, h);
  flash = Math.max(0, flash - dt * 1.4); GFX.fin.uniforms.flash.value = flash * .5; Ending.draw(dt);
  let view = cam; if (spy) { const D = h * 13; spyCam.position.set(Math.sin(camYaw + .55) * D * .62, D * .95, Math.cos(camYaw + .55) * D * .62); spyCam.lookAt(-Math.sin(camYaw) * h * 5, 0, -Math.cos(camYaw) * h * 5); spyCam.near = h * .1; spyCam.far = Math.max(3000, h * 60); spyCam.updateProjectionMatrix(); spyCam.updateMatrixWorld(); view = spyCam; Fx.drawCone(cam, h * 14); } else Fx.drawCone(null);
  capDraw(); if (!warmUp) GFX.render(view); UI.tick(dt, G);
}
/* small picture of each utensil for the menus */
function toolIcon(i, size) {
  const sc = new T3.Scene(), m = new T3.Mesh(Tools.geo(i), objMat), c = new T3.OrthographicCamera(-.5, .5, .5, -.5, .01, 10), t = Tools.LIST[i], rt = new T3.WebGLRenderTarget(size, size, { type: T3.UnsignedByteType, samples: 4 }), rn = GFX.renderer; sc.add(new T3.DirectionalLight(0xffffff, 1)); m.receiveShadow = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, cy = (b.min.y + b.max.y) / 2, half = (b.max.y - b.min.y) / 2 * .80; m.position.y = -cy; const gr = new T3.Group(); gr.add(m); gr.rotation.set(.1, Math.PI + .35, .72); sc.add(gr); c.left = c.bottom = -half; c.right = c.top = half; c.position.z = 3; c.updateProjectionMatrix(); c.updateMatrixWorld();
  const fk = GFX.U.uFogK.value; GFX.U.uFogK.value = 0; const cc = rn.getClearColor(new T3.Color()), ca = rn.getClearAlpha(); rn.setClearColor(0, 0); rn.setRenderTarget(rt); rn.clear(true, true, false); rn.render(sc, c); const px = new Uint8Array(size * size * 4); rn.readRenderTargetPixels(rt, 0, 0, size, size, px); rn.setRenderTarget(null); rn.setClearColor(cc, ca); rt.dispose(); GFX.U.uFogK.value = fk;
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d'), im = x.createImageData(size, size); for (let y = 0; y < size; y++) for (let q = 0; q < size; q++) { const s = ((size - 1 - y) * size + q) * 4, d = (y * size + q) * 4, a = px[s + 3]; for (let k = 0; k < 3; k++) im.data[d + k] = Math.pow(px[s + k] / 255, 1 / 2.2) * 255; im.data[d + 3] = a; } x.putImageData(im, 0, 0); return cv.toDataURL();
}

/* ---------- the last bite, and dessert ---------- */
function checkEnd() { if (G.L >= 10 && Planet.eaten > .985) Ending.start(); }
const FIRE = ['#ffd23f', '#ff8fd0', '#8fe3ff', '#b6f27a', '#ff9a5c', '#d9b3ff'].map(c => new T3.Color(c));
const Ending = {
  active: false, cheer: 0, t: 0, ball: null, moon: null, stage: 0,
  start() { if (this.active) return; this.active = true; this.t = 0; this.stage = 0; G.mode = 'end'; eatT = -1; Sound.music(false); this.yaw = camYaw; Input.unlock(); UI.hideAll(); Fx.star.on = false; drop('ete-save');
    if (!this.ball) { this.ball = new T3.Mesh(Model.build([[Model.organic((x, y, z) => Math.hypot(x, y, z) - .44 + .035 * Math.sin(x * 11) * Math.sin(y * 10 + 1) * Math.sin(z * 12), [-.6, -.6, -.6], [.6, .6, .6], .042), { c: (x, y) => { const l = [[1, .35, .05], [.8, .16, .02], [.35, .08, .03], [.65, .30, .05]][Math.floor((y + .6) * 6) % 4]; return l; }, s: [CakeTextures.LAYERS.lava, .4, .7, .4, 0, .10] }]]), objMat); this.ball.frustumCulled = false; this.ball.castShadow = true; GFX.scene.add(this.ball); }
    this.ball.visible = true; },
  step(dt) {
    if (!this.active) return; this.t += dt; const t = this.t, h = G.h, m = hero.mouthW;
    if (this.stage === 0) { const k = clamp(t / 2.2, 0, 1); if (!this.boomed) { this.boomed = 1; Sound.play('whoosh'); Planet.group.visible = false; Field.clearAll(); flash = .45; for (let i = 0; i < 46; i++) { _c.set(Math.random() - .5, Math.random() - .6, Math.random() - .5).normalize().multiplyScalar(h * (.7 + Math.random())).add(me); Fx.crumb(_c, up, h, [cols[1][0], cols[2][0], cols[9][0], cols[13][0], cols[15][0], new T3.Color('#2f8df0'), new T3.Color('#7db35a')].sort(() => Math.random() - .5), 2, 1.5); } } _a.set(Math.sin(face) * h * .95, h * (.35 + .5 * sm(0, .7, k)), Math.cos(face) * h * .95); if (m && k > .72) _a.lerp(m, sm(.72, 1, k)); this.ball.position.copy(_a); this.ball.rotation.set(t * 1.6, t * 2.1, 0); this.ball.scale.setScalar(h * mix(.75, .10, sm(.70, 1, k)) * sm(0, .15, k)); hero.mouthOpen = Math.max(hero.mouthOpen, sm(.45, .7, k) * 1.15); if (k >= 1) { this.stage = 1; this.t = 0; this.ball.visible = false; hero.chew = 1.6; Sound.play('munch', 2, 1.2); setTimeout(() => Sound.play('gulp'), 700); hero.fat = 1.5; hero.bump(6); } }
    else if (this.stage === 1 && t > 1.6) { this.stage = 2; this.t = 0; Sound.play('burp', 1.6); shake = 1; flash = .4; hero.bump(7); _a.copy(m).applyQuaternion(Qi).add(me); Fx.burst(_a, up, h, new T3.Color('#ffd23f'), 60, 1, 7, .09); Fx.burst(_a, up, h, new T3.Color('#ff8fd0'), 40, 1, 6, .08); setTimeout(() => { Sound.play('fanfare'); }, 900); }
    else if (this.stage === 2 && t > 1.3) { this.stage = 3; UI.finale(G); store('ete-best', { time: Math.min(G.time, (load('ete-best') || { time: 1e9 }).time) }); }
    else if (this.stage === 4) { // dessert
      const k = clamp(t / 1.6, 0, 1), M2 = this.moon; _a.set(Math.sin(face) * h * mix(9, 1.05, sm(0, 1, k)), h * mix(4, .62, sm(0, 1, k)), Math.cos(face) * h * mix(9, 1.05, sm(0, 1, k))); M2.position.copy(_a); M2.rotation.y = t * .6; const eatN = clamp(Math.floor((t - 1.7) / .62), 0, 5); if (t > 1.7 && eatN > this.moonN) { this.moonN = eatN; eatT = 0; aimLocal.set(0, .55, .75); Sound.play('munch', 2, 1.1); hero.chew = 1; hero.bump(1.6); _b.copy(_a).applyQuaternion(Qi).add(me); Fx.crumb(_b, up, h, [new T3.Color('#f7d774'), new T3.Color('#fff0b8')], 14); } if (eatT >= 0) { eatT += dt / .55; if (eatT >= 1) eatT = -1; } M2.scale.setScalar(h * .62 * Math.max(0, 1 - this.moonN * .2)); if (this.moonN >= 5) { M2.visible = false; this.stage = 5; this.t = 0; eatT = -1; Sound.play('burp', 2); shake = 1; flash = .5; hero.bump(8); hero.fat = 2; } }
    else if (this.stage === 5 && t > 1.4) { this.stage = 6; UI.dessertDone(); Sound.play('fanfare'); }
    if (this.stage === 3 || this.stage === 6) { this.fw = (this.fw || 0) - dt; if (this.fw <= 0) { this.fw = .22 + Math.random() * .36; const fc = FIRE[Math.floor(Math.random() * FIRE.length)]; _a.set((Math.random() - .5) * 4.2, .1 + Math.random() * 1.7, -1.0 - Math.random() * 1.6).applyAxisAngle(UP, this.yaw + .3).multiplyScalar(h).applyQuaternion(Qi).add(me); Fx.burst(_a, up, h, fc, 34, 1, 4.2, .085); Fx.crumb(_a, up, h, [fc, cols[1][0], cols[9][0]], 3, 1.1); } }   // sugar fireworks
    const party = this.stage >= 2 && this.stage !== 4 ? .5 + .5 * Math.sin(this.t * 3.2) : 0; this.cheer += (party - this.cheer) * Math.min(1, dt * 6); hero.happy = this.stage >= 2 ? .4 : 0;
    G.h += (Math.pow(STEP, 14) - G.h) * Math.min(1, dt * .8); vel.set(0, 0, 0); grounded = true; me.addScaledVector(up, 0); face += Math.atan2(Math.sin(this.yaw - face), Math.cos(this.yaw - face)) * Math.min(1, dt * 3);
  },
  dessert() { if (!this.moon) { this.moon = new T3.Mesh(Model.build([[Model.organic((x, y, z) => { let d = Math.hypot(x, y, z) - .5; for (const [a, b, c, r] of [[.3, .25, .35, .13], [-.28, .1, .42, .10], [.05, -.32, .40, .12], [-.42, -.22, .12, .11], [.45, -.12, .12, .10], [-.12, .44, .2, .10], [.1, .1, -.5, .16], [-.3, .2, -.38, .12]]) d = Math.max(d, r - Math.hypot(x - a, y - b, z - c)); return d; }, [-.6, -.6, -.6], [.6, .6, .6], .036), { c: '#f7d774', s: [CakeTextures.LAYERS.soft, .5, 0, .5, 0, 0] }]]), objMat); this.moon.castShadow = true; this.moon.frustumCulled = false; GFX.scene.add(this.moon); } this.moon.visible = true; this.moonN = 0; this.stage = 4; this.t = 0; UI.hideAll(); Sound.play('whoosh'); },
  camera(c, dt) { const h = G.h, t = this.t, wide = innerWidth > innerHeight, a = this.yaw + (this.stage >= 3 ? .34 + Math.sin(performance.now() / 5200) * .18 : .42), D = h * (wide ? 2.9 : 4.1); const k = Math.min(1, dt * 2.2); _a.set(Math.sin(a) * D, h * .72, Math.cos(a) * D); if (!this.cp) this.cp = c.position.clone(); this.cp.lerp(_a, k); c.position.copy(this.cp); if (shake > 0) { const s = shake * shake * h * .03; c.position.x += Math.sin(t * 60) * s; c.position.y += Math.sin(t * 71) * s; shake = Math.max(0, shake - dt * 1.5); } const side = wide && (this.stage === 3 || this.stage === 6) ? h * .75 : 0; _b.set(Math.cos(a) * side, h * (wide ? .52 : this.stage === 3 || this.stage === 6 ? -.70 : .30), -Math.sin(a) * side); this.look = this.look || _b.clone(); this.look.lerp(_b, k); c.lookAt(this.look); lens(h); },
  draw() { if (this.active) { for (const k of ['uHalo']) GFX.U[k].value = 0; } },
  reset() { this.active = false; this.boomed = 0; this.stage = 0; this.cheer = 0; this.cp = this.look = null; if (this.ball) this.ball.visible = false; if (this.moon) this.moon.visible = false; Planet.group.visible = true; }
};
function toTitle() { Ending.reset(); Sound.music(false); G.rush = 0; Sound.rush = 0; G.spy = false; eatT = -1; cheer = cheerCam = 0; UI.fade(true); setTimeout(() => { titleScene(); G.mode = 'title'; UI.show('title'); UI.fade(false); }, 420); }
function restart() { Ending.reset(); begin(null); }

/* keep going after the page updates itself */
const live = window.claude && window.claude.hot; if (live && live.snapshot) live.snapshot(() => G.mode === 'play' ? { save: snapshot() } : {}); if (live && live.ready) live.ready(d => { if (d && d.save && d.save.b) { store('ete-save', d.save); if (G.mode === 'title') UI.show('title'); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(); Sound.pause(); if (G.mode === 'play' && !G.paused) UI.pause(); } else Sound.resume(); });
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); addEventListener('pagehide', saveGame);

const API = { boot, begin, restart, toTitle, G, set, input, Ending, setQuality, saveGame, tallText, snapshot, get save() { return load('ete-save'); }, get best() { return load('ete-best'); }, clearSave() { drop('ete-save'); }, storeSet() { store('ete-settings', set); }, get quality() { return qName; }, get res() { return resK; }, me, up, Q, get cam() { return cam; }, get hero() { return hero; }, sizeOf, levelUp, feed, get camYaw() { return camYaw; }, set camYaw(v) { camYaw = v; }, get camPitch() { return camPitch; }, set camPitch(v) { camPitch = v; }, get grounded() { return grounded; }, stand, wield, frame, get avg() { return avg; }, rescue, touch, fit, manual: false, _t: { takeAim, shapeBite, get vel() { return vel; }, get eatT() { return eatT; }, get cheer() { return cheer; }, get climb() { return climb; }, get blocked() { return blocked; } } };
return API;
})();
