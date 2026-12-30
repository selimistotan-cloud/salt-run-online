/* Eat The Earth - the baby
   One smooth sculpted body on a skeleton, with a sprinkle-print onesie, bib and curl.
   Everything here is modelled for a baby exactly 1 unit tall, facing +Z. */
const Hero = (function () {
'use strict';
const T3 = THREE, M = Model, S = M.S, sd = M.sd, smin = sd.smin, smax = sd.smax, V = (x, y, z) => new T3.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const SH = [.128, .447, 0], EL = [.222, .388, .0], WR = [.298, .330, .008], HP = [.082, .215, 0], KN = [.097, .125, .012], AN = [.102, .054, .0];
const torso = (x, y, z) => {
  let d = sd.egg(x, y, z, [0, .405, -.004], [.134, .125, .108]); d = smin(d, sd.egg(x, y, z, [0, .325, .026], [.158, .135, .140]), .06);
  return smin(d, sd.egg(x, y, z, [0, .245, -.022], [.150, .102, .130]), .05);
};
const armD = (ax, y, z) => { let a = sd.bone(ax, y, z, SH, EL, .057, .050); a = smin(a, sd.bone(ax, y, z, EL, WR, .051, .042), .015); a = smin(a, sd.egg(ax, y, z, [.338, .300, .014], [.052, .047, .050]), .016); return smin(a, sd.bone(ax, y, z, [.320, .315, .045], [.342, .328, .076], .020, .018), .014); };
const legD = (ax, y, z) => { let l = sd.bone(ax, y, z, HP, KN, .074, .064); l = smin(l, sd.bone(ax, y, z, KN, AN, .062, .053), .016); return smin(l, sd.egg(ax, y, z, [.106, .037, .036], [.054, .039, .084]), .02); };
const headD = (x, y, z) => {
  const ax = Math.abs(x); let h = sd.egg(x, y, z, [0, .718, 0], [.258, .242, .246]); h = smin(h, sd.egg(ax, y, z, [.116, .652, .124], [.112, .094, .100]), .075);
  h = smin(h, sd.egg(x, y, z, [0, .596, .130], [.080, .050, .080]), .06); h = smin(h, sd.egg(ax, y, z, [.262, .700, -.012], [.030, .058, .044]), .018);
  return smin(h, sd.ball(x, y, z, [0, .690, .258], .027), .02);
};
const skinD = (x, y, z) => { const ax = Math.abs(x); let d = torso(x, y, z); d = smin(d, sd.bone(x, y, z, [0, .47, 0], [0, .56, 0], .078, .078), .04); d = smin(d, armD(ax, y, z), .04); d = smin(d, legD(ax, y, z), .035); return smin(d, headD(x, y, z), .02); };
const cuts = (ax, y, z) => Math.max(Math.min((ax - .196) * .847 + (.405 - y) * .531, ax - .15, y - .27), (ax - .10) * .20 - (y - .118) * .98, y - .506 + z * .18);   // sleeve, leg, collar
const suitB = (x, y, z, k) => { const ax = Math.abs(x); let d = torso(x, y, z) - k; d = smin(d, sd.bone(ax, y, z, SH, EL, .057, .050) - k, .045); d = smin(d, sd.bone(ax, y, z, HP, KN, .074, .066) - k, .04); return smin(d, sd.bone(x, y, z, [0, .44, 0], [0, .52, 0], .070, .070) - k, .03); };
const suitD = (x, y, z) => smax(suitB(x, y, z, .015), cuts(Math.abs(x), y, z), .010);
const trimE = (ax, y, z) => Math.min(Math.max(Math.abs((ax - .196) * .847 + (.405 - y) * .531 + .009) - .0125, .165 - ax, .29 - y), Math.max(Math.abs((ax - .10) * .20 - (y - .118) * .98 + .009) - .0125, y - .2), Math.max(Math.abs(y - .506 + z * .18 + .009) - .0125, ax - .13));
const trimD = (x, y, z) => smax(suitB(x, y, z, .0215), trimE(Math.abs(x), y, z), .009);
const bibB = (x, y, z, k) => Math.min(torso(x, y, z), sd.bone(x, y, z, [0, .47, 0], [0, .56, 0], .078, .078)) - k, bibR = (x, y) => Math.hypot(x * .90, y - .412) - .102;
const bibD = (x, y, z) => smax(smax(bibB(x, y, z, .027), bibR(x, y), .010), .02 - z, .01);
const bibT = (x, y, z) => smax(smax(bibB(x, y, z, .034), Math.abs(bibR(x, y) + .004) - .0105, .008), .02 - z, .01);

/* bones: name, joint, parent, reach (segment end), thickness */
const BONES = [
  ['root', [0, .24, 0], -1, [0, .25, 0], .12], ['spine', [0, .32, 0], 0, [0, .36, 0], .13], ['chest', [0, .42, 0], 1, [0, .47, 0], .10], ['head', [0, .53, 0], 2, [0, .74, 0], .24],
  ['lArm', SH, 2, EL, .05], ['lFore', EL, 4, WR, .046], ['lHand', WR, 5, [.345, .296, .015], .045],
  ['rArm', [-SH[0], SH[1], SH[2]], 2, [-EL[0], EL[1], EL[2]], .05], ['rFore', [-EL[0], EL[1], EL[2]], 7, [-WR[0], WR[1], WR[2]], .046], ['rHand', [-WR[0], WR[1], WR[2]], 8, [-.345, .296, .015], .045],
  ['lLeg', HP, 0, KN, .066], ['lShin', KN, 10, AN, .056], ['lFoot', AN, 11, [.106, .035, .08], .045],
  ['rLeg', [-HP[0], HP[1], HP[2]], 0, [-KN[0], KN[1], KN[2]], .066], ['rShin', [-KN[0], KN[1], KN[2]], 13, [-AN[0], AN[1], AN[2]], .056], ['rFoot', [-AN[0], AN[1], AN[2]], 14, [-.106, .035, .08], .045],
  ['belly', [0, .315, .035], 1, [0, .315, .035], .1], ['cheek', [0, .645, .10], 3, [0, .645, .1], .1]
];
function skinWeights(g) {
  const P = g.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = [];
    const headness = ease((y - .515) / .045);
    for (let b = 0; b < 16; b++) {
      const B = BONES[b]; let k; if (b === 3) k = headness * 1e6; else {
        const side = B[1][0]; if (side !== 0 && side * x < -.012) continue; if (b >= 4 && b <= 9 && Math.abs(x) < .06) continue; if (b >= 10 && y > .30) continue;
        const d = Math.max(sd.bone(x, y, z, B[1], B[3], B[4], B[4]), 0) + .012; k = (1 - headness) / (d * d * d * d) * 1e-6; }
      if (k > 0) w.push([b, k]);
    }
    let s = 0; for (const q of w) s += q[1]; for (const q of w) q[1] /= s;
    const bel = .85 * ease(1 - Math.hypot(x * .9, (y - .315), (z - .10) * 1.05) / .19) * (1 - headness), chk = .9 * ease(1 - Math.hypot(Math.abs(x) - .13, y - .648, z - .15) / .13) * headness;
    if (bel > .01) { for (const q of w) q[1] *= 1 - bel; w.push([16, bel]); } if (chk > .01) { for (const q of w) q[1] *= 1 - chk; w.push([17, chk]); }
    w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); s = 0; for (const q of w) s += q[1]; w.forEach((q, j) => { si[i * 4 + j] = q[0]; sw[i * 4 + j] = q[1] / s; });
  }
  g.setAttribute('skinIndex', new T3.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T3.BufferAttribute(sw, 4)); return g;
}

const LOOKS = [
  { skin: '#ffd2b0', blush: '#ff927e', hair: '#7a4526', suit: '#ff6276', trim: '#fff2dc', bib: '#fffaf0' },
  { skin: '#8d5a3c', blush: '#b8553f', hair: '#2b1a14', suit: '#ffb52e', trim: '#fff2dc', bib: '#fffaf0' },
  { skin: '#e8b084', blush: '#f0785e', hair: '#1f1512', suit: '#7a5cff', trim: '#e6f7ff', bib: '#fff3b8' },
  { skin: '#ffdcc2', blush: '#ff9d92', hair: '#e8a33a', suit: '#19b5c9', trim: '#fff2dc', bib: '#ffd9e4' },
  { skin: '#c68a5e', blush: '#e0684e', hair: '#4a2414', suit: '#ff7f3f', trim: '#fff2dc', bib: '#dff5e4' }
];

function bodyGeometry(k) {
  const res = .0138, sk = M.lin(k.skin), bl = M.lin(k.blush), su = M.lin(k.suit), tr = M.lin(k.trim);
  const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const skin = skinWeights(M.organic(skinD, [-.42, -.012, -.28], [.42, .985, .315], res));
  const og = (f, a, b, r) => skinWeights(M.organic(f, a, b, r)), hr = M.lin(k.hair);
  const SPR = [CakeTextures.LAYERS.sprinkles, .85, .3, .35, 0, 0], bo = [[-.27, .05, -.2], [.27, .55, .23]];
  return M.merge([
    M.paint(skin, { s: S.skin, c: (x, y, z) => { const ax = Math.abs(x);
      let b = ease(1 - Math.hypot(ax - .148, y - .655, z - .19) / .085) * .75; b = Math.max(b, ease(1 - Math.hypot(x, y - .69, z - .275) / .05) * .5, ease(1 - Math.hypot(ax - .285, y - .70, z) / .06) * .5);
      b = Math.max(b, ease(1 - Math.hypot(ax - .345, y - .29, z - .02) / .07) * .35, ease(1 - Math.hypot(ax - .10, y - .125, z - .07) / .05) * .4, ease((.04 - y) / .04) * .35);
      const fuzz = ease((y - .70 - z * .85 - ax * .12) / .20) * .34 * (y > .6 ? 1 : 0); return lerp3(lerp3(sk, bl, b), hr, fuzz); } }),
    M.paint(og(suitD, bo[0], bo[1], res * .95), { s: SPR, c: k.suit }), M.paint(og(trimD, bo[0], bo[1], res * .62), { s: S.cloth, c: k.trim }),
    M.paint(og(bibD, [-.14, .28, -.02], [.14, .54, .22], res * .85), { s: S.cloth, c: k.bib }), M.paint(og(bibT, [-.14, .28, -.02], [.14, .54, .23], res * .62), { s: S.cloth, c: k.trim2 || '#ffd23f' })
  ]);
}
const rigid = parts => M.build(parts);

function create(mat, matSkin) {
  const g = new T3.Group(), bones = BONES.map(b => { const o = new T3.Bone(); o.name = b[0]; return o; }), B = {};
  BONES.forEach((b, i) => { const p = b[2] < 0 ? [0, 0, 0] : BONES[b[2]][1]; bones[i].position.set(b[1][0] - p[0], b[1][1] - p[1], b[1][2] - p[2]); bones[i].userData.rest = bones[i].position.clone(); if (b[2] >= 0) bones[b[2]].add(bones[i]); B[b[0]] = bones[i]; });
  g.add(bones[0]); g.updateMatrixWorld(true);
  const mesh = new T3.SkinnedMesh(new T3.BufferGeometry(), matSkin); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  mesh.bind(new T3.Skeleton(bones), new T3.Matrix4());
  const onHead = (geo, name) => { const m = new T3.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = name; m.position.set(0, -.53, 0); B.head.add(m); return m; };
  // face
  const eyeG = rigid([].concat(...[1, -1].map(s => [
    [M.sphere(1, 18, 14), { c: '#1c1210', s: S.eye, sc: [.036, .049, .020], rot: [-.10, s * .40, 0], at: [s * .094, .722, .2295] }],
    [M.sphere(1, 10, 8), { c: '#ffffff', s: S.glowing, sc: [.0125, .0155, .007], rot: [-.1, s * .4, 0], at: [s * .094 + .011, .741, .2475] }],
    [M.sphere(1, 8, 6), { c: '#ffffff', s: S.glowing, sc: [.0062, .0072, .005], rot: [-.1, s * .4, 0], at: [s * .094 - .011, .704, .2475] }]])));
  const eyes = new T3.Mesh(eyeG, mat); const eyeP = new T3.Group(); eyeP.position.set(0, .722 - .53, .22); eyes.position.set(0, -.722, -.22); eyeP.add(eyes); B.head.add(eyeP); eyes.frustumCulled = false;
  const lidG = rigid([1, -1].map(s => [M.torus(.034, .0075, 6, 12, Math.PI), { c: '#4a2a1c', s: S.rubber, rot: [-.08, s * .38, 0], at: [s * .094, .716, .243] }])), lids = onHead(lidG, 'lids'); lids.visible = false;
  const browG = c => rigid([1, -1].map(s => [M.taper([[-.026, 0, 0], [0, .010, .003], [.026, .002, 0]], t => .0072 * Math.sin(Math.PI * (t * .8 + .1)) + .001, 8, 6), { c, s: S.rubber, rot: [0, s * .4, s * .10], at: [s * .098, .806, .223] }]));
  const brows = onHead(browG('#7a4526'), 'brows');
  const mouth = new T3.Group(); mouth.position.set(0, .628 - .53, .232); mouth.rotation.x = .16; B.head.add(mouth);
  const mm = new T3.Mesh(rigid([[M.sphere(1, 18, 12), { c: '#5a1018', s: S.rubber, sc: [.056, .050, .020] }], [M.sphere(1, 12, 8), { c: '#ff6f7f', s: S.jelly, sc: [.036, .022, .014], at: [0, -.024, .011] }], [M.rbox(.022, .017, .012, .005, 1), { c: '#ffffff', s: S.enamel, at: [.0, .038, .014] }]]), mat); mm.frustumCulled = false; mouth.add(mm);
  const smile = onHead(rigid([[M.taper([[-.042, .010, -.006], [-.022, -.006, .004], [0, -.011, .008], [.022, -.006, .004], [.042, .010, -.006]], t => .0062 * Math.sin(Math.PI * (t * .7 + .15)), 14, 6), { c: '#8c2a2a', s: S.rubber, at: [0, .632, .2445] }]]), 'smile');
  const hairG = c => rigid([
    [M.taper([[0, .940, .03], [.01, 1.0, .04], [.055, 1.035, .03], [.085, 1.0, .015], [.060, .968, .02], [.040, .985, .025]], t => .021 * (1 - t * .75), 24, 8), { c, s: S.rubber }],
    [M.taper([[-.02, .945, .0], [-.035, .995, -.02], [-.075, 1.005, -.03], [-.090, .975, -.03]], t => .017 * (1 - t * .8), 16, 7), { c, s: S.rubber }],
    [M.taper([[.0, .945, -.05], [.0, .985, -.09], [.02, .985, -.13], [.03, .955, -.14]], t => .016 * (1 - t * .8), 16, 7), { c, s: S.rubber }]]);
  const hair = onHead(new T3.BufferGeometry(), 'hair');
  // bow of the bib at the back of the neck
  const bow = new T3.Mesh(new T3.BufferGeometry(), mat); bow.position.set(0, -.42, 0); bow.castShadow = true; bow.frustumCulled = false; B.chest.add(bow);
  // things to wear, earned while growing
  const hats = {
    none: null,
    party: () => rigid([[M.cyl(.004, .088, .19, 20), { c: (x, y) => (Math.floor((y + x * .6) * 22) & 1) ? M.lin('#ffd23f') : M.lin('#3ec1ff'), s: S.paper, rot: [-.12, 0, .12], at: [-.02, 1.035, -.01] }], [M.organic((x, y, z) => sd.ball(x, y, z, [0, 0, 0], .026 + .006 * Math.sin(x * 260) * Math.sin(y * 260) * Math.sin(z * 260)), [-.04, -.04, -.04], [.04, .04, .04], .006), { c: '#ff6fa8', s: S.cloth, at: [-.032, 1.132, -.022] }]]),
    chef: () => rigid([[M.cyl(.150, .142, .075, 28), { c: '#fffdf8', s: S.cloth, rot: [-.1, 0, .05], at: [0, .962, -.02] }], [M.organic((x, y, z) => { let d = sd.egg(x, y, z, [0, 0, 0], [.17, .07, .17]); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; d = smin(d, sd.ball(x, y, z, [Math.cos(a) * .11, .03, Math.sin(a) * .11], .072), .02); } return smin(d, sd.ball(x, y, z, [0, .075, 0], .08), .03); }, [-.23, -.09, -.23], [.23, .17, .23], .016), { c: '#fffdf8', s: S.cloth, at: [-.008, 1.045, -.03] }]]),
    crown: () => rigid([[M.lathe([[.142, 0], [.150, .008], [.152, .05], [.146, .055], [.138, .05], [.136, .004], [.142, 0]], 30), { c: '#ffc93c', s: S.gold, at: [0, .915, -.01] }], ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return [M.cyl(.0, .036, .085, 4), { c: '#ffc93c', s: S.gold, rot: [0, .78, 0], sc: 1, at: [Math.sin(a) * .143, 1.0, Math.cos(a) * .143 - .01] }]; }), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return [M.sphere(.017, 10, 8), { c: ['#ff4d6d', '#3ec1ff', '#7ee081'][i % 3], s: S.jelly, at: [Math.sin(a) * .143, 1.05, Math.cos(a) * .143 - .01] }]; })])
  }, hatG = {};
  const hat = onHead(new T3.BufferGeometry(), 'hat'); hat.visible = false;

  const me = { group: g, bones: B, mesh, look: 0, hatName: 'none', tool: null, t: 0, walk: 0, blink: 2, chew: 0, puff: 0, fat: 0, age: 0, lean: 0, happy: 0, mouthOpen: 0, squash: 0, squashV: 0 };
  const bodyCache = {};
  me.setLook = i => { i = ((i % LOOKS.length) + LOOKS.length) % LOOKS.length; me.look = i; const k = LOOKS[i]; mesh.geometry = bodyCache[i] || (bodyCache[i] = bodyGeometry(k)); mesh.geometry.boundingSphere = new T3.Sphere(V(0, .5, 0), 1.2);
    hair.geometry = hairG(k.hair); brows.geometry = browG(k.hair);
    bow.geometry = rigid([[M.torus(.084, .0105, 6, 26), { c: k.suit, s: S.cloth, rot: [Math.PI / 2 + .1, 0, 0], at: [0, .500, .002] }], ...[1, -1].map(s => [M.sphere(1, 12, 8), { c: k.suit, s: S.cloth, sc: [.040, .025, .014], rot: [0, s * .25, s * .25], at: [s * .040, .502, -.098] }]), [M.sphere(.014, 8, 6), { c: k.trim, s: S.cloth, at: [0, .498, -.104] }], ...[1, -1].map(s => [M.cap(.008, .05, 3, 6), { c: k.suit, s: S.cloth, rot: [.15, 0, s * .4], at: [s * .02, .462, -.106] }])]); };
  me.wear = n => { me.hatName = n; if (!hats[n]) { hat.visible = false; return; } hat.geometry = hatG[n] || (hatG[n] = hats[n]()); hat.visible = true; };

  /* ---- the utensil in the right hand ---- */
  const toolP = new T3.Group(); g.add(toolP); me.toolPivot = toolP; me.toolLen = .5;
  me.hold = (geo, len, thick) => { if (!me.tool) { me.tool = new T3.Mesh(geo, mat); me.tool.castShadow = me.tool.receiveShadow = true; me.tool.frustumCulled = false; toolP.add(me.tool); } me.tool.geometry = geo; me.toolLen = len; };
  const chunk = new T3.Mesh(new T3.BufferGeometry(), mat); chunk.visible = false; chunk.castShadow = true; chunk.frustumCulled = false; g.add(chunk); me.chunk = chunk;

  /* ---- poses ---- */
  const q1 = new T3.Quaternion(), q2 = new T3.Quaternion(), va = V(), vb = V(), vc = V(), ve = V(), vt = V(), up = V(0, 1, 0);
  const rest = { r: { a: V(-EL[0] + SH[0], EL[1] - SH[1], EL[2] - SH[2]), b: V(-WR[0] + EL[0], WR[1] - EL[1], WR[2] - EL[2]) }, l: { a: V(EL[0] - SH[0], EL[1] - SH[1], EL[2] - SH[2]), b: V(WR[0] - EL[0], WR[1] - EL[1], WR[2] - EL[2]) } };
  const L1 = rest.r.a.length(), L2 = rest.r.b.length();
  function reach(side, target, pole) {       // two-bone arm towards a point in chest space
    const A = B[side + 'Arm'], F = B[side + 'Fore'], R0 = rest[side], s = A.userData.rest; va.copy(target).sub(s); let d = va.length(); const st = clamp(d / (L1 + L2) * 1.02, 1, 1.45), l1 = L1 * st, l2 = L2 * st; d = clamp(d, .03, (l1 + l2) * .999); va.normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = Math.sqrt(1 - c * c) * l1; vb.copy(pole).addScaledVector(va, -pole.dot(va)).normalize();
    ve.copy(va).multiplyScalar(c * l1).addScaledVector(vb, h); vc.copy(va).multiplyScalar(d).sub(ve);
    q1.setFromUnitVectors(vt.copy(R0.a).normalize(), ve.normalize()); A.quaternion.copy(q1); q2.setFromUnitVectors(vt.copy(R0.b).normalize(), vc.normalize()); F.quaternion.copy(q1).invert().multiply(q2);
    F.position.copy(F.userData.rest).multiplyScalar(st); B[side + 'Hand'].position.copy(B[side + 'Hand'].userData.rest).multiplyScalar(st);
  }
  const key = { G: V(), D: V(), l: .5 }, G0 = V(), D0 = V(), G1 = V(), D1 = V(), tmp = V(), tmp2 = V();
  const POSE = { idle0: [V(-.300, .345, .115), V(-.16, .90, .34)], idleE: [V(-.215, .560, .285), V(.10, .80, .42)], idle: null, wind: [V(-.255, .565, -.03), V(-.10, .66, -.74)], feed: [V(-.235, .500, .235), V(.52, .42, .22)], cheer: [V(-.27, .66, .06), V(-.10, .98, .12)] };
  function lerpPose(a, b, t, la, lb) { key.G.lerpVectors(a[0], b[0], t); D0.copy(a[1]).normalize(); D1.copy(b[1]).normalize(); key.D.lerpVectors(D0, D1, t).normalize(); key.l = mix(la, lb, t); }

  /* st: { move 0..1.4, air, climb, eat (0..1 phase, or -1), aim (bite point in baby space), cheer 0..1, look (yaw to look at) } */
  me.update = (dt, st) => {
    POSE.idle = st.eyes ? POSE.idleE : POSE.idle0; me.t += dt; const t = me.t, mv = st.move; me.walk += dt * (6.2 + 6.4 * mv) * (mv > .03 ? 1 : 0); const ph = me.walk, sw = Math.sin(ph), amp = clamp(mv * 1.25, 0, 1.1);
    const eat = st.eat, eating = eat >= 0; const A = me.age;
    // springy squash when growing or landing
    for (let r = Math.min(dt, .25); r > 1e-6; r -= .012) { const s = Math.min(r, .012); me.squashV += (-me.squash * 260 - me.squashV * 15) * s; me.squash = clamp(me.squash + me.squashV * s, -.5, .6); }   // small steps: a spring blows up on a slow device
    // eating keyframes
    let lean = 0, tilt = 0, open = 0, twist = 0; const tl = me.toolLen;
    const aim = st.aim || tmp2.set(0, .12, .7);
    if (eating) {
      const strike = POSE.strike || (POSE.strike = [V(), V()]); tmp.set(-.09, .46, .16); D1.copy(aim).sub(tmp); const far = D1.length(); D1.normalize(); const l = Math.min(tl, Math.max(.22, far - .10)); strike[1].copy(D1); strike[0].copy(aim).addScaledVector(D1, -l); const gd = strike[0].distanceTo(tmp); if (gd > .33) strike[0].lerpVectors(tmp, strike[0], .33 / gd);
      const fl = Math.min(tl, .34);
      if (eat < .20) { const k = ease(eat / .20); lerpPose(POSE.idle, POSE.wind, k, tl * .92, tl); lean = -.16 * k; tilt = -.12 * k; open = .3 * k; twist = -.25 * k; }
      else if (eat < .36) { const k = Math.pow((eat - .20) / .16, 1.6); lerpPose(POSE.wind, strike, k, tl, l); lean = mix(-.16, .52, k); tilt = mix(-.12, .05, k); open = mix(.3, .15, k); twist = mix(-.25, .30, k); }
      else if (eat < .46) { const k = (eat - .36) / .10; lerpPose(strike, strike, 0, l, l); key.D.applyAxisAngle(tmp.set(1, 0, 0), -.42 * ease(k)); key.G.y += .02 * k; lean = .52; tilt = .05; open = mix(.15, .6, k); twist = .30; }
      else if (eat < .70) { const k = ease((eat - .46) / .24); D0.copy(strike[1]).applyAxisAngle(tmp.set(1, 0, 0), -.42); lerpPose([strike[0], D0.clone()], POSE.feed, k, l, fl); lean = mix(.52, .06, k); tilt = mix(.05, -.22, k); open = mix(.6, 1.05, k); twist = mix(.30, .05, k); }
      else if (eat < .80) { lerpPose(POSE.feed, POSE.feed, 0, fl, fl); const k = (eat - .70) / .10; lean = .06; tilt = mix(-.22, .16, ease(k)); open = mix(1.05, 0, ease(k)); }
      else { const k = ease((eat - .80) / .20); lerpPose(POSE.feed, POSE.idle, k, fl, tl * .92); lean = mix(.06, 0, k); tilt = mix(.16, 0, k); }
    } else lerpPose(POSE.idle, POSE.cheer, ease(st.cheer || 0), tl * .92, tl * .8);
    // chewing
    me.chew = Math.max(0, me.chew - dt * 1.5); me.puff += ((me.chew > .05 ? 1 : 0) - me.puff) * Math.min(1, dt * 9); const munch = me.chew > .02 ? Math.max(0, Math.sin(t * 24)) * .34 * Math.min(1, me.chew * 3) : 0; if (!eating || eat > .8 || eat < .2) open = Math.max(open, munch);
    open = Math.max(open, (st.cheer || 0) * .85); me.mouthOpen += (open - me.mouthOpen) * Math.min(1, dt * 34);
    // body
    const br = Math.sin(t * 2.3) * .5 + .5, bob = Math.abs(Math.cos(ph)) * .030 * amp; const sy = 1 + me.squash, sxz = 1 - me.squash * .5; g.scale.set(sxz, sy, sxz);
    const legL = 1 + A * .75, R = B.root; R.position.copy(R.userData.rest); R.position.y = .24 + (legL - 1) * .175 + bob - .012 * amp; R.rotation.set(lean * .35 + mv * .10, sw * .13 * amp + twist * .35, sw * .10 * amp);
    B.spine.rotation.set(lean * .45 + br * .012, twist * .4, -sw * .06 * amp); B.chest.rotation.set(lean * .30, twist * .35 - sw * .10 * amp, 0); B.chest.scale.setScalar(1 + br * .012 + A * .05);
    const hs = mix(1, .80, A); B.head.scale.setScalar(hs); B.head.rotation.set(tilt - lean * .62 - mv * .06 + Math.sin(t * 1.7) * .012 + munch * .12, (st.look || 0) * .55 - twist * .75, -sw * .05 * amp + Math.sin(t * 1.1) * .02);
    const fat = 1 + me.fat * .42 + A * .10, jig = Math.sin(t * 13) * .02 * Math.min(1, me.chew); B.belly.scale.set(fat + jig, fat - jig, fat * (1 + me.fat * .12) + jig); B.cheek.scale.set(1 + me.puff * .17, 1 + me.puff * .10, 1 + me.puff * .12);
    // legs
    for (const [s, k] of [['l', 1], ['r', -1]]) { const p = ph + (k > 0 ? 0 : Math.PI), T = B[s + 'Leg'], K2 = B[s + 'Shin'], F = B[s + 'Foot']; let th = -Math.sin(p) * .80 * amp, kn = Math.max(0, Math.cos(p)) * 1.05 * amp; let sp = 0;
      if (st.air) { th = -.55 + k * .25; kn = .95; } if (st.climb > .1) { th = -.9 - Math.sin(t * 14 + k) * .55; kn = 1.0; } if (eating && !st.air) { sp = .10 * Math.min(1, lean * 2); th -= lean * .30 * (mv < .1 ? 1 : .2); }
      T.rotation.set(th - lean * .30, 0, k * (.04 + sp)); K2.rotation.set(kn, 0, 0); F.rotation.set(-th * .35 - kn * .35, k * .12, 0); T.scale.set(1, legL, 1); }
    // left arm
    const LA = B.lArm, LF = B.lFore; const ch = st.cheer || 0; LF.position.copy(LF.userData.rest); B.lHand.position.copy(B.lHand.userData.rest);
    LA.rotation.set(sw * .75 * amp - lean * .55, 0, mix(-.42 + Math.sin(t * 2.3) * .03, 1.75 + Math.sin(t * 16) * .18, ch) + (st.air ? 1.2 * (1 - ch) : 0) + (eating ? .35 * ease(lean * 2) : 0)); LF.rotation.set(-.35 * amp - .15, -.55 * (1 - ch), ch * .2); if (st.climb > .1) LA.rotation.set(-2.4 + Math.sin(t * 14) * .5, 0, .2);
    if (ch > 0) key.D.applyAxisAngle(tmp.set(0, 0, 1), Math.sin(t * 9) * .22 * ch);
    // right arm + utensil
    g.updateMatrixWorld(true); tmp.copy(key.G); if (!eating && !ch) { tmp.y += bob * .8 + br * .004; tmp.z -= sw * .055 * amp; tmp.y += (legL - 1) * .175; } else tmp.y += (legL - 1) * .175 * .8;
    vt.copy(tmp); g.localToWorld(vt); B.chest.worldToLocal(vt); ve.set(-.75, -.75, -.25).normalize(); const tgt = vc.copy(vt).clone(); reach('r', tgt, ve.clone());
    B.rArm.updateMatrixWorld(true); B.rHand.getWorldPosition(vt); g.worldToLocal(vt); toolP.position.copy(vt); q1.setFromUnitVectors(up, key.D); toolP.quaternion.copy(q1); if (me.tool) me.tool.position.y = key.l - tl;
    B.rHand.rotation.set(0, 0, 0); key.head = key.head || V(); key.head.copy(key.D).multiplyScalar(key.l).add(toolP.position);
    // cake on the utensil
    if (chunk.visible) { chunk.position.copy(key.head); if (eating && eat > .62) { const k = ease((eat - .62) / .10); tmp.set(0, .628 - .53, .27); B.head.localToWorld(tmp); g.worldToLocal(tmp); chunk.position.lerp(tmp, k); chunk.scale.setScalar(me.chunkSize * (1 - .75 * k)); } else chunk.scale.setScalar(me.chunkSize || .1); chunk.rotation.set(t * 2, .4, .3); if (!eating || eat > .73) chunk.visible = false; }
    // face
    me.blink -= dt; if (me.blink < 0) me.blink = 2 + Math.random() * 3; const joy = Math.max(ch, me.happy), shut = me.blink < .12 || joy > .5 || (eating && eat > .70 && eat < .9); eyeP.scale.y = shut ? .01 : 1; eyeP.visible = !shut; lids.visible = shut; me.happy = Math.max(0, me.happy - dt);
    const o = me.mouthOpen; mouth.visible = o > .07; mouth.scale.set(.85 + .25 * o, .10 + .98 * o, 1); smile.visible = !mouth.visible; brows.position.y = -.53 + open * .012 + joy * .01;
    hair.rotation.z = -sw * .03 * amp;
  };
  me.bump = k => { me.squashV += k; }; me.headOfTool = () => key.head; me.setLook(0); return me;
}
return { create, LOOKS };
})();
