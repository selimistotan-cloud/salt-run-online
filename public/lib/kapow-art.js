// Kapow Bazaar art: every hero, skin, prop and projectile is built from simple shapes in code.
import * as T from './three.module.min.js';
const V = new T.Vector3(), M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), NM = new T.Matrix3(), C = new T.Color();
function roundBox(sg = 4) { const g = new T.BoxGeometry(1, 1, 1, sg, sg, sg), p = g.attributes.position, n = g.attributes.normal, r = .16, h = .5-r; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const c = V.clone().clampScalar(-h, h), d = V.clone().sub(c).normalize(); p.setXYZ(i, c.x+d.x*r, c.y+d.y*r, c.z+d.z*r); n.setXYZ(i, d.x, d.y, d.z); } return g; }
const cyl = (a, b, h, s = 14, o = false) => new T.CylinderGeometry(a, b, h, s, 1, o);
export const G = { ball: new T.SphereGeometry(1, 16, 12), lo: new T.IcosahedronGeometry(1, 1), cyl: cyl(1, 1, 1), tap: cyl(.72, 1, 1), flare: cyl(1, .7, 1), cone: cyl(0, 1, 1), hex: cyl(1, 1, 1, 6), box: roundBox(), cube: new T.BoxGeometry(1, 1, 1), tor: new T.TorusGeometry(1, .32, 9, 20), thin: new T.TorusGeometry(1, .12, 7, 22), arc: new T.TorusGeometry(1, .3, 8, 14, Math.PI), half: new T.SphereGeometry(1, 16, 8, 0, Math.PI*2, 0, Math.PI/2), oct: new T.OctahedronGeometry(1), spike: cyl(0, 1, 1, 6) };
const GL = { ...G, ball: new T.SphereGeometry(1, 9, 6), lo: new T.IcosahedronGeometry(1, 0), cyl: cyl(1, 1, 1, 9), tap: cyl(.72, 1, 1, 9), flare: cyl(1, .7, 1, 9), cone: cyl(0, 1, 1, 8), box: roundBox(2), tor: new T.TorusGeometry(1, .32, 5, 12), thin: new T.TorusGeometry(1, .12, 4, 14), arc: new T.TorusGeometry(1, .3, 5, 9, Math.PI), half: new T.SphereGeometry(1, 10, 4, 0, Math.PI*2, 0, Math.PI/2), spike: cyl(0, 1, 1, 4) };
const GT = { ...GL, ball: new T.SphereGeometry(1, 7, 4), cyl: cyl(1, 1, 1, 7), box: G.cube };
let LOD = G; export const lod = k => { LOD = k === 2 ? GT : k ? GL : G; };
export class Build {
  constructor() { this.p = []; this.off = [0, 0, 0]; }
  add(g, col, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) { this.p.push([LOD[g], col, x+this.off[0], y+this.off[1], z+this.off[2], sx, sy, sz, rx, ry, rz]); return this; }
  geo() {
    let nv = 0, ni = 0; for (const a of this.p) { nv += a[0].attributes.position.count; ni += a[0].index ? a[0].index.count : a[0].attributes.position.count; }
    const P = new Float32Array(nv*3), N = new Float32Array(nv*3), K = new Float32Array(nv*3), O = new Float32Array(nv*3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0;
    for (const [g, col, x, y, z, sx, sy, sz, rx, ry, rz] of this.p) {
      M4.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)); NM.getNormalMatrix(M4); C.set(col); const p = g.attributes.position, n = g.attributes.normal, base = v, sm = new Map();
      for (let i = 0; i < p.count; i++, v++) { V.fromBufferAttribute(p, i); const key = (V.x*50|0)+','+(V.y*50|0)+','+(V.z*50|0); V.applyMatrix4(M4).toArray(P, v*3); V.fromBufferAttribute(n, i).applyMatrix3(NM).normalize().toArray(N, v*3); C.toArray(K, v*3); const s = sm.get(key); if (s) { s[0] += V.x; s[1] += V.y; s[2] += V.z; s[3].push(v); } else sm.set(key, [V.x, V.y, V.z, [v]]); }
      for (const s of sm.values()) { const l = Math.hypot(s[0], s[1], s[2])||1; for (const i of s[3]) { O[i*3] = s[0]/l; O[i*3+1] = s[1]/l; O[i*3+2] = s[2]/l; } }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = base+g.index.array[i]; else for (let i = 0; i < p.count; i++) I[k++] = base+i;
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('color', new T.BufferAttribute(K, 3)); o.setAttribute('onorm', new T.BufferAttribute(O, 3)); o.setIndex(new T.BufferAttribute(I, 1)); return o;
  }
}
const ramp = new T.DataTexture(new Uint8Array([120, 190, 235, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = (o = {}) => new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
export const lam = (o = {}) => new T.MeshLambertMaterial({ vertexColors: true, ...o });
export const outline = new T.ShaderMaterial({ side: T.BackSide, uniforms: { c: { value: new T.Color('#24122b') }, w: { value: .028 } }, vertexShader: 'attribute vec3 onorm;uniform float w;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+onorm*w,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });

/* ---------- looks: [skin, hair, main, second, accent, trousers] + shape parts ---------- */
const L = (pal, b, hat, hair, face, wep, back, sc = 1) => ({ pal: pal.split(' ').map(c => '#'+c), b, hat, hair, face, wep, back, sc });
export const LOOKS = {
 simra:   L('f0b98d 5a2d1a e8553d fff1d6 f2b233 3d4f7c', 'slim', 'scarf', 'bun', 'freckles', 'simit', ''),
 demli:   L('d99a6c 2b1c1a fff4e0 b3262e d9a441 2f2a3a', 'round', 'fez', 'short', 'mustache', 'teapot', ''),
 kilim:   L('b87a50 1d1420 6b2fa0 f0a92e e23e57 2a1a4a', 'slim', 'goggles', 'pony', 'smile', 'dart', 'carpet'),
 fener:   L('e8b48c c9c2d8 23366e ffcf4a ff8a2b 1b2348', 'slim', 'wizard', 'long', 'beard', 'lantern', ''),
 bakir:   L('c98a5e 20151a 8a4b2a d9803f f3b36b 4a3428', 'big', 'band', 'none', 'beard', 'hammer', '', 1.12),
 zehra:   L('c48658 1a1014 d13b6a f7c948 5fbf62 7a2350', 'slim', 'turban', 'long', 'smile', 'sack', ''),
 pisi:    L('f2a04a f2a04a 2f8f83 fff1dc f7d154 f2a04a', 'cat', 'ears', 'none', 'whiskers', 'claw', 'tail', .92),
 marti:   L('ffffff e9eef5 2f6fb0 ffffff ff9d2e ff9d2e', 'gull', 'sailor', 'none', 'beak', 'feather', 'wings', .95),
 fistik:  L('eebb92 3a1f14 ffffff 7fb84a 9ccc52 5a4a3a', 'round', 'chef', 'curly', 'smile', 'tray', ''),
 kaptan:  L('dfa279 e6e6ea 1f3a5f ffffff e7b93c 14243c', 'big', 'captain', 'short', 'beard', 'cannon', '', 1.05),
 tilsim:  L('a86f4a 241318 2463c4 ffffff 57c7f2 173a7a', 'slim', 'eyecrown', 'braids', 'smile', 'eye', 'cape'),
 cark:    L('f3c6a2 c4552d 3f7d6b c9923e f0c560 40322c', 'slim', 'goggles', 'buns', 'glasses', 'gear', 'key', .95),
 davul:   L('9a6240 150d10 e07b1f ffe6b8 c92f3b 3a2350', 'big', 'fez2', 'none', 'mustache', 'stick', 'drum', 1.08),
 ela:     L('e9ad82 7a3b1e 3f8b4d e9d9a6 c23b3b 5d4327', 'slim', 'feather', 'braid', 'smile', 'bow', 'quiver'),
 dondi:   L('f0bd94 2a1a1a f48fb1 ffffff 7ad3c9 b03a5b', 'round', 'cone', 'none', 'mustache', 'scoop', ''),
 yilan:   L('b57a4e 15110e 1f7a55 f2d25c 9bd94a 6a3a1f', 'slim', 'turban', 'none', 'goatee', 'flute', 'basket'),
 cam:     L('e6b08a 6a4a9c 37b0c4 e8fbff ff7a45 2d4b66', 'slim', 'visor', 'mohawk', 'smile', 'pipe', ''),
 pehlivan:L('d08c5a 1a1210 2a1c18 5c3a24 e0a030 2a1c18', 'bare', 'none', 'short', 'bigmustache', 'fist', '', 1.15),
 perde:   L('8f86a8 1a1426 2b2140 d23a55 f0e0c0 1a1426', 'slim', 'tophat', 'none', 'mask', 'puppet', 'cape'),
 nalbur:  L('dca27a 4a3020 f2b61f 3d6db5 e9e9e9 3d6db5', 'round', 'hardhat', 'short', 'stubble', 'nailer', 'pack'),
 lale:    L('f4c7a4 a23a2a 5aa45a f7a1b8 e8374f 3e6b3e', 'slim', 'tulip', 'long', 'smile', 'can', ''),
 miknatis:L('c78d63 2a2030 4a5568 e23b3b dfe5ee 2c3444', 'slim', 'magnethat', 'curly', 'shades', 'magnet', 'pack', .95),
 topac:   L('dba57c 8a3a1a 2a9d8f ffd24a e8453c 2a9d8f', 'top', 'propeller', 'curly', 'smile', 'none', ''),
 simsek:  L('d79a70 fff06a 21497a ffd21f 63e2ff 1a2c4c', 'slim', 'headset', 'spiky', 'smile', 'coil', 'tank'),
 tingir:  L('c9ced8 c9ced8 c9ced8 d9483b f2b33d 7d8594', 'robot', 'lid', 'none', 'robo', 'nozzle', 'chimney', 1.1)
};
// two unlockable skins per hero: [name, price, overrides]
const S = (name, price, pal, o = {}) => ({ name, price, pal: pal && pal.split(' ').map(c => c === '-' ? null : '#'+c), ...o });
export const SKINS = {
 simra: [S('Midnight Simra', 120, '- 1a1a3a 2a2f6b c9d4ff 8be0ff 14183a', { hat: 'beanie' }), S('Astro Simra', 300, '- - f4f6fb 4a90e2 ff8a3d f4f6fb', { hat: 'astro', back: 'pack' })],
 demli: [S('Mint Tea Demli', 120, '- - e8fff2 2e9e6b b8e986 1d4a3a'), S('Sultan Demli', 300, '- 111111 7a1fa2 ffd700 ffd700 4a148c', { hat: 'crown', back: 'cape' })],
 kilim: [S('Desert Kilim', 120, '- - c97b2f fff0cf 2fa39a 6a3f1a', { hat: 'turban' }), S('Neon Kilim', 280, '- ff4fd8 12122a 27f5d4 ff4fd8 12122a', { hat: 'shadesup' })],
 fener: [S('Frost Fener', 160, 'dfe9ff ffffff 4aa3df e6f7ff 9be8ff 23557f'), S('Pumpkin Fener', 260, '- 2a1a10 3a1a4a ff8a1f ff8a1f 1f1028', { hat: 'pumpkin' })],
 bakir: [S('Iron Bakır', 140, '- 2a2a30 5b6472 aab4c2 e04f3a 30343c', { hat: 'viking' }), S('Lava Bakır', 320, '5a2a20 ff7a1f 2a1512 ff5a1f ffc23a 2a1512', { hat: 'horns' })],
 zehra: [S('Saffron Zehra', 120, '- - f29c1f 7a2a8a ffe08a a85a10'), S('Flamenco Zehra', 240, '- 0e0a0c c9141f 0f0f14 ffffff 0f0f14', { hat: 'flower' })],
 pisi: [S('Smokey Pisi', 100, '6d7480 6d7480 c2374a eef0f4 ffd34d 6d7480'), S('Ninja Pisi', 280, '1f2028 1f2028 2a2c38 e23e57 e23e57 1f2028', { face: 'mask', hat: 'earsband' })],
 marti: [S('Crow Martı', 140, '2a2d38 2a2d38 6a2fa0 454a5a f2b632 f2b632', { hat: 'tophat' }), S('Flamingo Martı', 260, 'ff9ebb ff9ebb 23b5a6 ffc7d8 2a2a34 ff7aa2', { hat: 'shadesup' })],
 fistik: [S('Chocolate Fıstık', 120, '- - 6b3a22 f3d9b0 d9903a 3a2014'), S('Birthday Fıstık', 240, '- ff6fae ffffff ff6fae 5ad1ff 7a5cff', { hat: 'party' })],
 kaptan: [S('Pirate Poyraz', 180, '- 5a2a1a 7a1820 1a1a1a ffd34d 1a1a1a', { hat: 'pirate', face: 'patchbeard' }), S('Arctic Poyraz', 260, '- ffffff d8ecf7 4a8fc0 e8453c 3f6f94', { hat: 'ushanka' })],
 tilsim: [S('Emerald Tılsım', 140, '- - 0f8a5f eafff4 7dffb8 0a4a38'), S('Moon Tılsım', 280, '6f7bb8 e8ecff 1a1c48 f7f3c0 f7e27a 1a1c48', { hat: 'moon' })],
 cark: [S('Rosegold Çark', 140, '- 3a1a20 c86a6a f4c7b8 ffd9c0 5a2a34'), S('Robot Çark', 300, 'b8c4d0 ff5a4a 8896a8 ffcf3a 5ef0ff 566074', { face: 'visorface', hat: 'antenna' })],
 davul: [S('Marching Davul', 140, '- - 1f4fa8 ffffff ffd21f ffffff', { hat: 'marching' }), S('Rock Davul', 280, '- ff3d3d 16161c ff3d3d d8d8e0 2a2a34', { hat: 'none', hair: 'mohawk', face: 'shades' })],
 ela: [S('Autumn Ela', 120, '- b0451e b5541f f3d08a 7a2a1a 5a3018', { hat: 'leaves' }), S('Elf Ela', 260, 'fbe3d0 f6e27a 1f9a8a ffffff f6d84a 14594f', { hat: 'leaves', hair: 'long' })],
 dondi: [S('Pistachio Dondi', 100, '- - 9ccc65 fffde7 8d5a3a 5a7a2f'), S('Snowman Dondi', 280, 'ffffff ffffff ffffff e8f4ff e23b3b ffffff', { hat: 'tophat', face: 'carrot' })],
 yilan: [S('Sand Viper Yılan', 140, '- - c9a24a 5a3a1a e86a2a 7a5a2a'), S('Neon Cobra Yılan', 280, '3a2a5a 27f58a 1a1030 27f58a ff3ad0 1a1030', { hat: 'hood' })],
 cam: [S('Amber Cam', 120, '- ff8f1f d9781a fff0c9 ffcf4a 5a3414'), S('Deep Sea Cam', 280, '7fd8c8 1f5a8a 0f4a6a 9ff5ff ffb13a 0f3550', { hat: 'dive' })],
 pehlivan: [S('Golden Pehlivan', 200, '- - b8860b ffd700 ffffff b8860b', { hat: 'crown' }), S('Luchador Pehlivan', 280, '- - 1f6fd6 ffd21f e8322e 1f6fd6', { face: 'luchador' })],
 perde: [S('Red Curtain Perde', 140, '- - 8a1020 ffd34d ffd34d 3a0810'), S('Ghost Perde', 260, 'd8f0f0 ffffff bfe3e6 7fb8c0 5affd0 8fc0c8', { hat: 'hood' })],
 nalbur: [S('Night Shift Nalbur', 120, '- - ff6a1f 20242e c8ff3a 20242e'), S('Racer Nalbur', 260, '- - e8322e ffffff 111111 e8322e', { hat: 'helmet' })],
 lale: [S('Blue Iris Lale', 120, '- 2a2a6a 4a5ad8 c9d0ff 7a5cff 2a3a8a'), S('Cactus Lale', 260, '8fd07a 3f8a3a 4a9a44 d9f0b0 ff7ab0 2f6a2f', { hat: 'cactus' })],
 miknatis: [S('Copper Mıknatıs', 120, '- - 7a4a2a f2933a ffe0b0 3f2818'), S('Hero Mıknatıs', 280, '- - 2a4fd8 ff3a3a ffe13a 1a2f8a', { back: 'cape', face: 'mask' })],
 topac: [S('Candy Topaç', 160, '- ff8fc0 ff7ab0 ffffff 7ad3f0 ff7ab0'), S('Galaxy Topaç', 320, '5a4a9a ffffff 1a1040 9a6aff 5ae0ff 1a1040', { hat: 'moon' })],
 simsek: [S('Red Line Şimşek', 140, '- ff5a3a a81f2a ffffff ffd21f 3a1018'), S('Storm Şimşek', 280, 'a8b8d8 e8f4ff 3a4058 9fd8ff ffffff 262a3e', { hat: 'antenna' })],
 tingir: [S('Copper Tıngır', 160, 'd98a4a d98a4a d98a4a 2f7a6a ffe0a0 8a5028'), S('Toy Box Tıngır', 300, 'ffcf3a ffcf3a e8453c 2f7fd6 5fd068 2f7fd6', { hat: 'party' })]
};
export function lookOf(id, skin) { const b = LOOKS[id]; if (!skin) return b; const s = SKINS[id][skin-1]; return { ...b, ...s, pal: b.pal.map((c, i) => (s.pal && s.pal[i]) || c) }; }

function hat(b, k, p, y) { // y = top-of-head centre
  const [sk, hr, m, s, a] = p;
  const f = {
    scarf: () => b.add('half', m, 0, y+.03, -.03, .4, .37, .41, -.3).add('ball', m, 0, y-.1, -.38, .12, .1, .1).add('cone', m, 0, y-.28, -.42, .1, .28, .05, .3).add('ball', a, .2, y+.26, .24, .05).add('ball', a, -.05, y+.31, .24, .05).add('ball', a, -.26, y+.24, .16, .05),
    fez: () => b.add('tap', s, 0, y+.36, 0, .27, .34, .27).add('cyl', a, 0, y+.54, 0, .03, .04, .03).add('cyl', '#1c1420', .16, y+.46, .1, .02, .2, .02, 0, 0, .3).add('ball', '#1c1420', .22, y+.35, .12, .05),
    fez2: () => b.add('tap', a, 0, y+.34, 0, .3, .26, .3).add('cyl', '#ffd45c', 0, y+.25, 0, .315, .06, .315).add('ball', '#ffd45c', 0, y+.5, 0, .06),
    goggles: () => b.add('thin', '#33262b', 0, y+.08, 0, .38, .38, .5, 1.45).add('cyl', a, .14, y+.17, .33, .12, .08, .12, 1.2).add('cyl', a, -.14, y+.17, .33, .12, .08, .12, 1.2).add('cyl', '#9be8ff', .14, y+.185, .365, .085, .06, .085, 1.2).add('cyl', '#9be8ff', -.14, y+.185, .365, .085, .06, .085, 1.2),
    shadesup: () => b.add('box', '#15151d', .15, y+.18, .3, .24, .13, .06, -.5).add('box', '#15151d', -.15, y+.18, .3, .24, .13, .06, -.5).add('box', s, 0, y+.2, .29, .1, .04, .05, -.5),
    wizard: () => b.add('cyl', m, 0, y+.17, 0, .52, .04, .52, -.08).add('cone', m, 0, y+.52, -.04, .32, .72, .32, -.12).add('cyl', a, 0, y+.24, 0, .315, .08, .315, -.08).add('oct', s, .1, y+.5, .2, .07).add('oct', s, -.09, y+.38, .26, .05),
    band: () => b.add('cyl', a, 0, y+.12, 0, .365, .1, .365).add('box', a, .1, y+.05, -.38, .08, .22, .05, .3, 0, .3).add('box', a, -.06, y+.03, -.38, .08, .24, .05, .3, 0, -.2),
    turban: () => b.add('ball', s, 0, y+.18, -.02, .43, .25, .42).add('tor', s, 0, y+.16, 0, .33, .33, .4, 1.35, .2).add('ball', s, 0, y+.34, -.03, .26, .16, .26).add('oct', a, 0, y+.24, .4, .08, .11, .06).add('cone', '#ffffff', 0, y+.46, .32, .05, .28, .03, -.2),
    ears: () => b.add('cone', sk, .23, y+.32, 0, .14, .28, .09, 0, 0, -.3).add('cone', sk, -.23, y+.32, 0, .14, .28, .09, 0, 0, .3).add('cone', '#ffb7b0', .225, y+.3, .06, .08, .18, .05, 0, 0, -.3).add('cone', '#ffb7b0', -.225, y+.3, .06, .08, .18, .05, 0, 0, .3),
    earsband: () => { f.ears(); b.add('cyl', a, 0, y+.13, 0, .37, .1, .37).add('box', a, .08, y+.03, -.4, .07, .28, .04, .5, 0, .3); },
    sailor: () => b.add('cyl', '#ffffff', 0, y+.24, 0, .27, .1, .27).add('ball', '#ffffff', 0, y+.31, 0, .32, .1, .32).add('cyl', m, 0, y+.2, 0, .28, .05, .28).add('ball', '#e8322e', 0, y+.42, 0, .06),
    chef: () => b.add('cyl', '#ffffff', 0, y+.3, 0, .29, .28, .29).add('ball', '#ffffff', .15, y+.5, .05, .2).add('ball', '#ffffff', -.15, y+.5, .05, .2).add('ball', '#ffffff', 0, y+.53, -.12, .21).add('cyl', s, 0, y+.2, 0, .3, .07, .3),
    captain: () => b.add('cyl', '#ffffff', 0, y+.25, 0, .33, .14, .33).add('cyl', '#ffffff', 0, y+.34, 0, .4, .07, .4).add('cyl', m, 0, y+.19, 0, .345, .08, .345).add('ball', '#14141c', 0, y+.15, .28, .28, .04, .2, .25).add('ball', a, 0, y+.26, .34, .06, .08, .03),
    pirate: () => b.add('half', '#1a1a1a', 0, y+.12, 0, .38, .3, .38).add('ball', '#1a1a1a', 0, y+.22, .22, .5, .2, .08, -.35).add('ball', '#1a1a1a', 0, y+.22, -.22, .46, .2, .08, .35).add('ball', '#ffffff', 0, y+.27, .31, .07).add('box', '#ffffff', 0, y+.17, .32, .18, .035, .03, 0, 0, .5).add('box', '#ffffff', 0, y+.17, .32, .18, .035, .03, 0, 0, -.5),
    ushanka: () => b.add('half', s, 0, y+.08, 0, .4, .36, .4).add('box', '#ffffff', 0, y+.18, .32, .46, .2, .12).add('ball', '#ffffff', .39, y-.1, 0, .1, .22, .16).add('ball', '#ffffff', -.39, y-.1, 0, .1, .22, .16).add('oct', a, 0, y+.19, .4, .06),
    eyecrown: () => b.add('thin', '#ffd45c', 0, y+.17, 0, .36, .36, .5, 1.5).add('ball', m, 0, y+.26, .34, .12, .12, .05).add('ball', '#ffffff', 0, y+.26, .37, .085, .085, .04).add('ball', a, 0, y+.26, .395, .055, .055, .03).add('ball', '#111122', 0, y+.26, .415, .028, .028, .02),
    moon: () => b.add('thin', a, 0, y+.16, 0, .36, .36, .5, 1.5).add('arc', s, 0, y+.42, .1, .15, .15, .15, 0, 0, Math.PI*.75).add('oct', s, .02, y+.44, .1, .06),
    feather: () => b.add('cone', m, 0, y+.24, .02, .4, .34, .46, .15).add('ball', m, 0, y+.13, .2, .33, .05, .3, .1).add('cone', a, -.24, y+.4, -.12, .06, .5, .03, -.7, 0, .3),
    leaves: () => { for (let i = 0; i < 9; i++) { const q = i/9*6.28; b.add('oct', i%2 ? m : s, Math.sin(q)*.36, y+.16+(i%2)*.04, Math.cos(q)*.36, .1, .14, .06, .3, q); } },
    cone: () => b.add('ball', m, 0, y+.24, 0, .3, .26, .3).add('ball', s, .02, y+.48, 0, .24, .22, .24).add('ball', a, 0, y+.68, 0, .17).add('ball', '#e8322e', 0, y+.86, 0, .07).add('tor', '#d9984f', 0, y+.12, 0, .3, .3, .28, 1.57),
    visor: () => b.add('thin', '#4a4a55', 0, y+.1, 0, .37, .37, .7, 1.5).add('box', '#4a4a55', 0, y+.26, .3, .5, .26, .08, -.7).add('box', a, 0, y+.27, .345, .34, .13, .05, -.7),
    tophat: () => b.add('cyl', '#17131f', 0, y+.17, 0, .44, .05, .44).add('flare', '#17131f', 0, y+.42, 0, .3, .5, .3).add('cyl', s, 0, y+.25, 0, .275, .1, .275),
    hardhat: () => b.add('half', a === '#e9e9e9' ? m : m, 0, y+.05, 0, .41, .4, .41).add('cyl', m, 0, y+.08, .1, .43, .04, .46).add('box', '#ffffff', 0, y+.36, 0, .09, .14, .56).add('ball', a, 0, y+.28, .36, .06),
    helmet: () => b.add('ball', m, 0, y-.02, -.03, .45, .44, .45).add('box', '#1a2233', 0, y+.02, .3, .56, .24, .22).add('box', s, 0, y+.34, 0, .13, .16, .6).add('ball', '#7fd8ff', .14, y+.06, .41, .08, .05, .03),
    tulip: () => { for (let i = 0; i < 6; i++) { const q = i/6*6.28; b.add('ball', a, Math.sin(q)*.17, y+.42, Math.cos(q)*.17, .15, .27, .08, Math.cos(q)*.25, q*0, -Math.sin(q)*.25); } b.add('ball', '#ffe07a', 0, y+.42, 0, .13, .2, .13).add('cyl', '#3f8a3a', 0, y+.2, 0, .2, .08, .2).add('ball', '#3f8a3a', .3, y+.2, .1, .2, .04, .1, 0, 0, .3); },
    cactus: () => b.add('ball', m, 0, y+.42, 0, .2, .34, .2).add('ball', m, .24, y+.46, 0, .08, .16, .08).add('ball', m, -.22, y+.38, 0, .08, .14, .08).add('oct', a, 0, y+.78, 0, .13, .08, .13).add('cyl', '#c96a3a', 0, y+.16, 0, .3, .12, .3),
    magnethat: () => b.add('arc', s, 0, y+.3, 0, .26, .3, .26).add('cyl', '#dfe5ee', .26, y+.24, 0, .085, .14, .085).add('cyl', '#dfe5ee', -.26, y+.24, 0, .085, .14, .085).add('cyl', '#33262b', 0, y+.16, 0, .37, .07, .37),
    propeller: () => { b.add('half', m, 0, y+.05, -.01, .4, .38, .4).add('half', s, 0, y+.07, .02, .2, .39, .41).add('ball', a, 0, y+.06, .3, .28, .04, .2, .2).add('cyl', '#5a4a4a', 0, y+.48, 0, .025, .14, .025).add('box', a, .17, y+.55, 0, .32, .04, .11, .3).add('box', s, -.17, y+.55, 0, .32, .04, .11, -.3).add('ball', '#ffffff', 0, y+.56, 0, .05); },
    headset: () => b.add('arc', '#20242e', 0, y-.02, 0, .41, .44, .3).add('cyl', a, .41, y-.04, 0, .13, .1, .13, 0, 0, 1.57).add('cyl', a, -.41, y-.04, 0, .13, .1, .13, 0, 0, 1.57).add('cyl', '#20242e', .33, y-.17, .22, .02, .24, .02, 1.2, 0, .4),
    antenna: () => b.add('cyl', '#8a94a6', .14, y+.38, 0, .025, .3, .025, 0, 0, -.2).add('ball', a, .17, y+.54, 0, .08).add('cyl', '#8a94a6', -.14, y+.38, 0, .025, .3, .025, 0, 0, .2).add('ball', a, -.17, y+.54, 0, .08).add('half', s, 0, y+.14, 0, .33, .16, .33),
    lid: () => b.add('half', s, 0, y+.22, 0, .36, .2, .36).add('cyl', a, 0, y+.22, 0, .4, .06, .4).add('ball', a, 0, y+.46, 0, .09).add('cyl', a, 0, y+.55, 0, .03, .12, .03),
    crown: () => { b.add('cyl', '#ffd21f', 0, y+.22, 0, .3, .14, .3); for (let i = 0; i < 6; i++) { const q = i/6*6.28; b.add('cone', '#ffd21f', Math.sin(q)*.26, y+.36, Math.cos(q)*.26, .09, .2, .06, 0, q).add('ball', i%2 ? '#e8322e' : '#3ab0ff', Math.sin(q)*.3, y+.22, Math.cos(q)*.3, .04); } },
    party: () => b.add('cone', s, 0, y+.45, 0, .24, .5, .24).add('tor', a, 0, y+.32, 0, .18, .18, .1, 1.57).add('tor', '#ffffff', 0, y+.46, 0, .12, .12, .08, 1.57).add('ball', '#ffe13a', 0, y+.72, 0, .09),
    pumpkin: () => { for (let i = 0; i < 7; i++) { const q = i/7*6.28; b.add('ball', '#ff8a1f', Math.sin(q)*.2, y+.22, Math.cos(q)*.2, .22, .24, .22); } b.add('cyl', '#3f7a2a', .02, y+.5, 0, .05, .16, .05, 0, 0, -.3); },
    viking: () => b.add('half', '#aab4c2', 0, y+.06, 0, .4, .38, .4).add('cyl', a, 0, y+.1, 0, .41, .08, .41).add('cone', '#fff1d6', .46, y+.32, 0, .09, .36, .09, 0, 0, -.5).add('cone', '#fff1d6', -.46, y+.32, 0, .09, .36, .09, 0, 0, .5),
    horns: () => b.add('cone', a, .24, y+.36, .08, .1, .36, .1, .2, 0, -.4).add('cone', a, -.24, y+.36, .08, .1, .36, .1, .2, 0, .4).add('cyl', hr, 0, y+.14, 0, .36, .08, .36),
    astro: () => b.add('thin', '#c9d2e0', 0, y-.33, 0, .36, .36, .7, 1.57).add('half', '#ffffff', 0, y-.04, -.08, .46, .46, .42, -.5).add('cyl', s, .45, y, 0, .1, .1, .1, 0, 0, 1.57).add('cyl', s, -.45, y, 0, .1, .1, .1, 0, 0, 1.57).add('box', a, 0, y+.42, -.02, .12, .06, .3),
    dive: () => b.add('thin', '#d9a441', 0, y, .22, .33, .33, .7).add('half', '#d9a441', 0, y, -.05, .46, .45, .42, -.6).add('cyl', '#d9a441', .4, y+.06, .06, .1, .12, .1, 0, 0, 1.57).add('cyl', '#d9a441', -.4, y+.06, .06, .1, .12, .1, 0, 0, 1.57),
    beanie: () => b.add('half', m, 0, y+.03, -.01, .4, .42, .4).add('cyl', s, 0, y+.08, 0, .41, .11, .41).add('ball', s, 0, y+.48, 0, .11),
    flower: () => { for (let i = 0; i < 6; i++) { const q = i/6*6.28; b.add('ball', '#ff4a5a', .28+Math.sin(q)*.09, y+.2+Math.cos(q)*.09, .18, .08, .08, .05); } b.add('ball', '#ffd21f', .28, y+.2, .22, .06); },
    hood: () => b.add('half', m, 0, y-.06, -.06, .46, .52, .44, -.25).add('cone', m, 0, y+.36, -.24, .2, .4, .2, -.7).add('ball', m, 0, y-.28, -.1, .4, .16, .36),
    marching: () => b.add('flare', m, 0, y+.4, 0, .34, .46, .34).add('cyl', a, 0, y+.22, 0, .29, .07, .29).add('ball', '#14141c', 0, y+.16, .24, .24, .03, .18, .2).add('cone', '#e8322e', 0, y+.84, .1, .1, .4, .1).add('oct', a, 0, y+.42, .29, .1, .12, .04),
    none: () => 0
  }; (f[k]||f.none)();
}
function hair(b, k, c, y, hatted) {
  const f = {
    short: () => b.add('half', c, 0, y+.02, -.05, .385, .37, .38, -.25),
    bun: () => b.add('half', c, 0, y, -.05, .385, .37, .38, -.3).add('ball', c, 0, y+.04, -.42, .16),
    buns: () => b.add('half', c, 0, y+.02, -.05, .385, .36, .38, -.3).add('ball', c, .32, y+.24, -.08, .15).add('ball', c, -.32, y+.24, -.08, .15),
    long: () => b.add('half', c, 0, y+.02, -.05, .39, .37, .39, -.25).add('ball', c, 0, y-.22, -.22, .34, .36, .18),
    pony: () => b.add('half', c, 0, y+.02, -.05, .385, .37, .38, -.25).add('ball', c, 0, y-.02, -.5, .12, .28, .12, .5),
    braid: () => { f.short(); for (let i = 0; i < 4; i++) b.add('ball', c, .24, y-.2-i*.13, -.24+i*.02, .1-i*.01); },
    braids: () => { f.short(); for (let i = 0; i < 4; i++) b.add('ball', c, .32, y-.16-i*.13, -.1, .09).add('ball', c, -.32, y-.16-i*.13, -.1, .09); },
    curly: () => { for (let i = 0; i < 9; i++) { const q = i/9*6.28; b.add('ball', c, Math.sin(q)*.29, y+.12+(i%2)*.08, Math.cos(q)*.25-.1, .15); } b.add('ball', c, 0, y+.26, -.05, .24, .16, .24); },
    mohawk: () => { for (let i = 0; i < 6; i++) b.add('ball', c, 0, y+.34-Math.abs(i-1.5)*.05, .24-i*.13, .08, .17, .1); },
    spiky: () => { b.add('half', c, 0, y+.03, -.04, .385, .35, .38, -.25); for (let i = 0; i < 7; i++) { const q = i/7*6.28; b.add('cone', c, Math.sin(q)*.2, y+.36, Math.cos(q)*.2-.05, .1, .3, .1, Math.cos(q)*.7, 0, -Math.sin(q)*.7); } b.add('cone', c, 0, y+.44, 0, .11, .34, .11); },
    none: () => 0
  }; (f[k]||f.none)();
}
function face(b, k, p, y, cat) {
  const [sk, hr, m, s, a] = p, dark = '#1b1220', z = .315;
  const eyes = (h = .1) => b.add('ball', '#ffffff', .135, y+.03, z-.01, .092, h, .05).add('ball', '#ffffff', -.135, y+.03, z-.01, .092, h, .05).add('ball', dark, .125, y+.025, z+.032, .046, .058, .02).add('ball', dark, -.125, y+.025, z+.032, .046, .058, .02).add('ball', '#ffffff', .14, y+.05, z+.05, .015).add('ball', '#ffffff', -.11, y+.05, z+.05, .015);
  const brows = (t = .25) => b.add('box', hr === sk ? dark : hr, .14, y+.16, z, .15, .04, .05, 0, 0, t).add('box', hr === sk ? dark : hr, -.14, y+.16, z, .15, .04, .05, 0, 0, -t);
  const nose = () => b.add('ball', sk, 0, y-.05, .37, .055, .05, .05), smile = () => b.add('ball', '#7a1f2a', 0, y-.155, .315, .075, .04, .04);
  const F = {
    smile: () => { eyes(); brows(.12); nose(); smile(); }, freckles: () => { F.smile(); for (const x of [.2, .25, -.2, -.25]) b.add('ball', '#c97a4a', x, y-.07+(Math.abs(x) > .22 ? .02 : 0), .29, .014); },
    calm: () => { b.add('box', dark, .135, y+.02, .345, .13, .028, .03, 0, 0, -.12).add('box', dark, -.135, y+.02, .345, .13, .028, .03, 0, 0, .12); brows(-.05); nose(); smile(); },
    mustache: () => { eyes(); brows(.2); nose(); b.add('ball', hr, .09, y-.12, .345, .11, .05, .05, 0, 0, .25).add('ball', hr, -.09, y-.12, .345, .11, .05, .05, 0, 0, -.25); },
    bigmustache: () => { eyes(.08); brows(.4); nose(); b.add('ball', hr, .13, y-.13, .34, .16, .065, .06, 0, 0, .1).add('ball', hr, -.13, y-.13, .34, .16, .065, .06, 0, 0, -.1).add('cone', hr, .3, y-.09, .29, .05, .16, .05, 0, 0, -.9).add('cone', hr, -.3, y-.09, .29, .05, .16, .05, 0, 0, .9); },
    beard: () => { eyes(); brows(.25); nose(); b.add('ball', hr, 0, y-.24, .16, .3, .2, .22).add('ball', hr, .08, y-.12, .34, .1, .045, .05, 0, 0, .3).add('ball', hr, -.08, y-.12, .34, .1, .045, .05, 0, 0, -.3).add('cone', hr, 0, y-.42, .22, .16, .26, .12, Math.PI); },
    patchbeard: () => { F.beard(); b.add('ball', '#111111', -.135, y+.03, .33, .11, .1, .05).add('thin', '#111111', 0, y+.06, 0, .37, .37, .25, 1.35, .25); },
    goatee: () => { eyes(); brows(.35); nose(); smile(); b.add('cone', hr, 0, y-.32, .28, .07, .18, .06, Math.PI); },
    stubble: () => { eyes(); brows(.1); nose(); b.add('ball', '#8a6a55', 0, y-.2, .12, .28, .15, .22); smile(); },
    glasses: () => { F.smile(); b.add('thin', '#4a2a1a', .14, y+.02, .355, .115, .115, .15).add('thin', '#4a2a1a', -.14, y+.02, .355, .115, .115, .15).add('box', '#4a2a1a', 0, y+.03, .38, .06, .025, .03); },
    shades: () => { b.add('box', '#15151d', .14, y+.03, .33, .23, .15, .08).add('box', '#15151d', -.14, y+.03, .33, .23, .15, .08).add('box', '#15151d', 0, y+.06, .35, .12, .04, .05).add('box', '#ffffff', .17, y+.06, .375, .06, .03, .01, 0, 0, .5).add('box', '#ffffff', -.11, y+.06, .375, .06, .03, .01, 0, 0, .5); nose(); smile(); },
    mask: () => { b.add('ball', s, 0, y+.03, .05, .37, .13, .33); eyes(.075); b.add('ball', cat ? '#ffb7b0' : sk, 0, y-.07, .36, .05, .04, .04); },
    luchador: () => { b.add('ball', m, 0, y+.01, -.01, .375, .372, .365); b.add('ball', s, .14, y+.03, .24, .14, .14, .1).add('ball', s, -.14, y+.03, .24, .14, .14, .1); eyes(); b.add('ball', a, 0, y-.15, .3, .12, .07, .07).add('ball', '#7a1f2a', 0, y-.15, .345, .07, .035, .04).add('oct', a, 0, y+.24, .27, .08, .12, .05); },
    whiskers: () => { eyes(.115); b.add('ball', s, 0, y-.12, .28, .15, .1, .1).add('ball', '#ff8f8f', 0, y-.07, .375, .04, .03, .03); for (const q of [-1, 1]) b.add('box', '#ffffff', q*.28, y-.1, .29, .2, .014, .014, 0, 0, q*.12).add('box', '#ffffff', q*.28, y-.15, .28, .2, .014, .014, 0, 0, -q*.12); },
    beak: () => { eyes(.11); b.add('cone', a, 0, y-.08, .48, .11, .34, .09, 1.65).add('ball', '#e8322e', 0, y-.12, .58, .025); b.add('box', '#555a66', .14, y+.16, .3, .14, .035, .05, 0, 0, .35).add('box', '#555a66', -.14, y+.16, .3, .14, .035, .05, 0, 0, -.35); },
    carrot: () => { b.add('ball', dark, .13, y+.05, .33, .045).add('ball', dark, -.13, y+.05, .33, .045).add('cone', '#ff8a1f', 0, y-.04, .48, .06, .32, .06, 1.57); for (let i = -2; i <= 2; i++) b.add('ball', dark, i*.06, y-.17+Math.abs(i)*.02, .315, .022); },
    robo: () => { b.add('box', '#1b2230', 0, y+.02, .28, .5, .24, .14).add('ball', '#ffd84a', .12, y+.03, .35, .07, .08, .03).add('ball', '#ffd84a', -.12, y+.03, .35, .07, .08, .03); for (let i = -2; i <= 2; i++) b.add('box', '#1b2230', i*.07, y-.2, .31, .035, .1, .06); },
    visorface: () => b.add('box', '#1b2230', 0, y+.02, .26, .52, .2, .2).add('box', a, 0, y+.02, .36, .4, .05, .03)
  }; (F[k]||F.smile)();
}
function weapon(b, k, p) { // origin at the right hand, pointing +z
  const [sk, hr, m, s, a] = p, wood = '#8a5a34', met = '#aeb7c4', dk = '#3a3340';
  const f = {
    simit: () => { b.add('tor', '#d98a3a', 0, .02, .2, .22, .22, .24, 1.2); for (let i = 0; i < 8; i++) { const q = i/8*6.28; b.add('ball', '#fff0cf', Math.cos(q)*.22, .08+Math.sin(q)*-.08, .2+Math.sin(q)*.2, .022); } },
    teapot: () => b.add('ball', met, 0, .04, .2, .19, .17, .19).add('cone', met, 0, .1, .44, .06, .28, .06, 1.1).add('half', a, 0, .17, .2, .12, .08, .12).add('ball', dk, 0, .27, .2, .04).add('arc', dk, 0, .06, 0, .12, .12, .1, 0, 1.57, 1.57),
    dart: () => b.add('cyl', wood, 0, 0, .15, .03, .4, .03, 1.57).add('cone', a, 0, 0, .42, .07, .2, .07, 1.57).add('oct', s, 0, 0, -.08, .1, .02, .1),
    lantern: () => b.add('cyl', dk, 0, .22, .18, .02, .24, .02).add('hex', s, 0, 0, .18, .13, .24, .13).add('cone', a, 0, .18, .18, .17, .14, .17).add('cyl', a, 0, -.13, .18, .15, .05, .15).add('ball', '#fff6c8', 0, 0, .18, .1, .14, .1),
    hammer: () => b.add('cyl', wood, 0, .1, .1, .045, .8, .045, .5).add('box', s, 0, .5, .28, .52, .28, .28, .5).add('box', a, .27, .5, .28, .06, .3, .3, .5).add('box', a, -.27, .5, .28, .06, .3, .3, .5),
    sack: () => b.add('ball', '#c9a06a', 0, -.02, .16, .17, .19, .17).add('cone', '#c9a06a', 0, .2, .16, .1, .16, .1, Math.PI).add('ball', '#e8453c', 0, .26, .16, .09, .05, .09).add('tor', s, 0, .14, .16, .07, .07, .08, 1.57),
    claw: () => { for (let i = -1; i <= 1; i++) b.add('cone', '#ffffff', i*.07, .02, .17, .03, .2, .03, 1.57); },
    feather: () => b.add('cyl', wood, 0, 0, .12, .05, .7, .05, 1.57).add('cyl', met, 0, .04, .42, .035, .5, .035, 1.57).add('box', dk, 0, -.06, -.1, .07, .16, .16).add('cyl', a, 0, .13, .14, .04, .2, .04, 1.57),
    tray: () => { b.add('cyl', met, 0, .02, .2, .3, .03, .3); for (const [x, z] of [[-.1, .1], [.1, .1], [-.1, .28], [.1, .28]]) b.add('box', '#d99a3a', x, .08, z, .16, .1, .14, 0, .6).add('ball', '#8fc24a', x, .14, z, .035); },
    cannon: () => b.add('cyl', dk, 0, .05, .24, .15, .66, .15, 1.57).add('tor', a, 0, .05, .56, .13, .13, .14).add('tor', a, 0, .05, .1, .14, .14, .12).add('ball', dk, 0, .05, -.1, .15),
    eye: () => b.add('ball', m, 0, .06, .2, .19, .19, .09).add('ball', '#ffffff', 0, .06, .26, .13, .13, .05).add('ball', a, 0, .06, .295, .085, .085, .03).add('ball', '#111122', 0, .06, .32, .042, .042, .02).add('cyl', '#ffd45c', 0, .28, .2, .02, .1, .02),
    gear: () => { b.add('cyl', s, 0, .02, .22, .2, .07, .2); for (let i = 0; i < 8; i++) { const q = i/8*6.28; b.add('cube', s, Math.cos(q)*.22, .02, .22+Math.sin(q)*.22, .09, .07, .09, 0, -q); } b.add('cyl', a, 0, .03, .22, .08, .09, .08); },
    stick: () => b.add('cyl', wood, 0, .1, .18, .035, .55, .035, 1).add('ball', '#ffffff', 0, .26, .42, .11),
    bow: () => b.add('arc', wood, 0, .02, .1, .36, .36, .13, 0, 1.57, 0).add('cyl', '#ffffff', 0, .02, .1, .01, .72, .01, 1.57).add('cyl', a, 0, .1, .2, .02, .6, .02, 1.57).add('cone', met, 0, .1, .54, .05, .12, .05, 1.57),
    scoop: () => b.add('cyl', met, 0, .02, .14, .035, .5, .035, 1.3).add('ball', m, 0, .12, .44, .15).add('half', met, 0, .08, .44, .16, .16, .16, Math.PI),
    flute: () => b.add('cyl', wood, 0, .08, .18, .04, .56, .04, 1.1).add('ball', wood, 0, .18, 0, .09).add('cone', wood, 0, -.04, .44, .09, .16, .09, -2),
    pipe: () => b.add('cyl', met, 0, .04, .2, .03, .8, .03, 1.4).add('ball', '#bff4ff', 0, .12, .66, .17).add('ball', a, 0, .12, .62, .09),
    puppet: () => b.add('box', wood, 0, .24, .16, .3, .03, .05).add('box', wood, 0, .24, .16, .05, .03, .3).add('box', s, 0, -.04, .18, .16, .2, .03).add('ball', a, 0, .11, .18, .08, .08, .03).add('cyl', '#ffffff', 0, .18, .18, .006, .14, .006),
    nailer: () => b.add('box', m, 0, .06, .16, .15, .18, .4).add('box', dk, 0, -.08, .04, .09, .2, .11, .2).add('cyl', met, 0, .06, .42, .04, .18, .04, 1.57).add('cyl', a, 0, -.05, .24, .07, .1, .07),
    can: () => b.add('cyl', m, 0, .02, .16, .15, .24, .15).add('cyl', m, 0, .06, .38, .035, .32, .035, .9).add('cone', s, 0, .17, .5, .08, .08, .08, -2.2).add('arc', m, 0, .12, .12, .13, .13, .08, 0, 1.57),
    magnet: () => b.add('arc', s, 0, .04, .22, .17, .22, .22, 1.57, 0, Math.PI).add('cyl', a, .17, .04, .28, .07, .14, .07, 1.57).add('cyl', a, -.17, .04, .28, .07, .14, .07, 1.57),
    coil: () => { b.add('cyl', dk, 0, .04, .14, .06, .44, .06, 1.57); for (let i = 0; i < 4; i++) b.add('tor', s, 0, .04, .14+i*.08, .09, .09, .09); b.add('ball', a, 0, .04, .5, .11); },
    nozzle: () => b.add('cyl', s, 0, .02, .1, .12, .3, .12, 1.57).add('flare', a, 0, .02, .32, .16, .2, .16, 1.57).add('cyl', '#2a2030', 0, .02, .425, .12, .02, .12, 1.57),
    fist: () => b.add('ball', sk, 0, 0, .08, .17, .16, .17).add('cyl', a, 0, 0, -.06, .13, .08, .13, 1.57), none: () => 0
  }; (f[k]||f.none)();
}
function back(b, k, p) {
  const [sk, hr, m, s, a, t] = p;
  const f = {
    tank: () => b.add('cyl', a, .12, .56, -.36, .11, .4, .11).add('cyl', a, -.12, .56, -.36, .11, .4, .11).add('ball', s, .12, .78, -.36, .1).add('ball', s, -.12, .78, -.36, .1),
    wings: () => { for (const q of [-1, 1]) b.add('ball', '#d5dde8', q*.36, .5, -.08, .08, .28, .22, .3, 0, q*.25).add('ball', '#7d8796', q*.4, .3, -.2, .05, .14, .14, .6, 0, q*.25); },
    cape: () => b.add('tap', s, 0, .42, -.2, .42, .62, .2, .18).add('tor', a, 0, .74, 0, .22, .22, .16, 1.57),
    drum: () => b.add('cyl', a, 0, .46, .38, .3, .3, .3, 1.35).add('cyl', '#fff4dc', 0, .5, .54, .27, .03, .27, 1.35).add('thin', '#ffd45c', 0, .5, .53, .3, .3, .4, -.2).add('thin', '#ffd45c', 0, .43, .25, .3, .3, .4, -.2),
    quiver: () => { b.add('cyl', '#7a4a28', .1, .62, -.3, .1, .46, .1, .2, 0, -.4); for (let i = -1; i <= 1; i++) b.add('cone', i ? '#ffffff' : a, .2+i*.05, .92, -.34, .04, .16, .02, .2, 0, -.4); },
    key: () => b.add('cyl', a, 0, .56, -.36, .04, .22, .04, 1.57).add('thin', a, .13, .56, -.48, .12, .12, .3, 0, 0, 0).add('thin', a, -.13, .56, -.48, .12, .12, .3, 0, 0, 0),
    basket: () => { b.add('tap', '#c98f4a', 0, .5, -.36, .24, .36, .2, Math.PI).add('tor', '#a8703a', 0, .68, -.36, .2, .2, .15, 1.57).add('ball', '#7fc24a', .06, .8, -.36, .1).add('ball', '#111111', .1, .83, -.28, .02); },
    pack: () => b.add('box', s, 0, .56, -.34, .42, .44, .24).add('box', a, 0, .5, -.47, .28, .18, .07),
    tail: () => b.add('ball', sk, 0, .3, -.36, .07, .07, .18, .5).add('ball', sk, 0, .48, -.5, .065, .2, .065, -.2).add('ball', s, 0, .68, -.48, .07),
    chimney: () => b.add('cyl', '#7d8594', .2, .95, -.3, .08, .56, .08).add('cyl', a, .2, 1.24, -.3, .11, .07, .11),
    carpet: () => { b.add('box', m, 0, .1, 0, .86, .08, 1.18).add('box', s, 0, .115, 0, .7, .08, 1).add('box', a, 0, .13, 0, .5, .08, .78).add('oct', s, 0, .15, .16, .17, .05, .26); for (let i = -3; i <= 3; i++) b.add('cone', s, i*.12, .1, .66, .035, .14, .03, 1.57).add('cone', s, i*.12, .1, -.66, .035, .14, .03, -1.57); }
  }; if (f[k]) f[k]();
}
const cache = new Map();
export function heroGeo(id, skin, light) {
  const key = id+skin+(light ? 'l' : ''); if (cache.has(key)) return cache.get(key);
  lod(light ? 1 : 0); const o = lookOf(id, skin), p = o.pal, [sk, hr, m, s, a, t] = p, b = new Build(), hy = 1.06, cat = o.b === 'cat', ride = o.back === 'carpet'; let w = .27;
  if (ride) b.off[1] = .12;
  if (o.b === 'slim') b.add('tap', m, 0, .5, 0, .28, .42, .23).add('cyl', a, 0, .36, 0, .27, .07, .225).add('box', s, 0, .54, .19, .16, .3, .08);
  if (o.b === 'round') { w = .33; b.add('ball', m, 0, .48, 0, .36, .33, .32).add('ball', s, 0, .44, .08, .29, .27, .27).add('box', s, 0, .66, .22, .24, .14, .08); }
  if (o.b === 'big') { w = .4; b.add('ball', m, 0, .58, 0, .42, .3, .3).add('tap', m, 0, .42, 0, .34, .34, .27).add('box', s, 0, .5, .24, .36, .38, .1).add('cyl', a, 0, .32, 0, .345, .08, .28); }
  if (o.b === 'bare') { w = .43; b.add('ball', sk, 0, .62, 0, .45, .28, .31).add('ball', sk, 0, .44, .03, .36, .25, .3).add('ball', sk, .16, .64, .2, .17, .13, .12).add('ball', sk, -.16, .64, .2, .17, .13, .12).add('cyl', a, 0, .32, 0, .35, .12, .29).add('oct', s, 0, .32, .29, .1); }
  if (cat) b.add('ball', m, 0, .5, 0, .28, .28, .24).add('ball', s, 0, .44, .1, .19, .2, .17).add('tor', a, 0, .72, 0, .19, .19, .16, 1.57).add('ball', '#ffd21f', 0, .67, .22, .055);
  if (o.b === 'gull') b.add('ball', sk, 0, .48, 0, .33, .34, .33).add('tor', m, 0, .7, .02, .22, .22, .22, 1.57).add('cone', m, 0, .56, .3, .12, .2, .06, Math.PI).add('ball', '#7d8796', 0, .36, -.36, .12, .06, .16);
  if (o.b === 'top') b.add('tap', m, 0, .62, 0, .25, .26, .22).add('box', s, 0, .64, .19, .14, .2, .06).add('cyl', s, 0, .46, 0, .5, .08, .5).add('flare', a, 0, .36, 0, .5, .14, .5).add('flare', s, 0, .24, 0, .36, .12, .36).add('flare', a, 0, .13, 0, .25, .12, .25).add('cone', '#5a4a4a', 0, .04, 0, .1, .14, .1, Math.PI);
  if (o.b === 'robot') { w = .42; b.add('cyl', m, 0, .5, 0, .37, .46, .33).add('cyl', a, 0, .72, 0, .38, .05, .34).add('cyl', a, 0, .28, 0, .38, .05, .34).add('cyl', '#ffffff', 0, .52, .32, .14, .05, .14, 1.57).add('box', s, .02, .55, .355, .02, .11, .02, 0, 0, -.6).add('thin', s, 0, .52, .34, .14, .14, .3); }
  // neck + head
  if (o.b === 'robot') b.add('cyl', m, 0, hy, 0, .35, .46, .32).add('cyl', a, .36, hy, 0, .09, .1, .09, 0, 0, 1.57).add('cyl', a, -.36, hy, 0, .09, .1, .09, 0, 0, 1.57);
  else b.add('ball', sk, 0, hy, 0, .36, .345, .34); if (!cat && !['gull', 'robot'].includes(o.b)) b.add('ball', sk, .35, hy-.03, 0, .06, .08, .05).add('ball', sk, -.35, hy-.03, 0, .06, .08, .05);
  hair(b, o.hair, hr, hy); hat(b, o.hat, p, hy); face(b, o.face, p, hy, cat); back(b, ride ? '' : o.back, p);
  // left arm
  const sleeve = o.b === 'bare' || cat ? sk : o.b === 'robot' ? '#7d8594' : m, hand = o.b === 'gull' ? sk : o.b === 'robot' ? s : sk;
  b.add('ball', sleeve, -w-.05, .56, .03, .1, .17, .1, -.3, 0, -.25).add('ball', hand, -w-.1, .4, .12, .095);
  const arm = new Build(); arm.add('ball', sleeve, 0, .1, -.1, .1, .16, .1, .7).add('ball', hand, 0, 0, 0, .1); weapon(arm, o.wep, p);
  const leg = x => { const l = new Build(); if (o.b === 'top') l.add('ball', a, 0, .1, 0, .04); else if (o.b === 'gull') l.add('cyl', t, 0, -.1, 0, .035, .2, .035).add('ball', t, 0, -.2, .07, .11, .03, .14); else l.add('cyl', t, 0, -.07, 0, .11, .2, .11).add('ball', cat ? s : '#3a2630', 0, -.17, .05, .12, .08, .17); return l.geo(); };
  const r = { body: b.geo(), arm: arm.geo(), legL: leg(-1), legR: leg(1), w, sc: o.sc, ride: null, look: o };
  if (ride) { const c = new Build(); back(c, 'carpet', p); r.ride = c.geo(); }
  lod(0); for (const q of [r.body, r.arm, r.legL, r.legR, r.ride]) if (q) q.userData.keep = 1; cache.set(key, r); return r;
}
export function makeHero(id, skin, light) {
  const g = heroGeo(id, skin, light), root = new T.Group(), mat = toon(), inner = new T.Group(); root.add(inner);
  const part = (geo, x, y, z) => { const h = new T.Group(); h.position.set(x, y, z); const a = new T.Mesh(geo, mat); a.castShadow = !light; const o = new T.Mesh(geo, outline); h.add(a, o); inner.add(h); return h; };
  const o = { root, inner, mat, body: part(g.body, 0, 0, 0), arm: part(g.arm, g.w+.08, .44+(g.ride ? .12 : 0), .16), legL: part(g.legL, -.13, .25, 0), legR: part(g.legR, .13, .25, 0), ride: g.ride ? part(g.ride, 0, 0, 0) : null, sc: g.sc, walk: 0, robe: false };
  if (g.ride) { o.legL.position.set(-.13, .3, .1); o.legR.position.set(.13, .3, .1); o.legL.rotation.x = o.legR.rotation.x = -1.2; }
  inner.scale.setScalar(g.sc); return o;
}
export function animate(o, dt, speed, act, t) { // act: 0..1 attack swing remaining
  o.walk += dt*speed*3.6; const s = Math.sin(o.walk), k = Math.min(1, speed/2);
  if (!o.ride) { o.legL.rotation.x = s*.9*k; o.legR.rotation.x = -s*.9*k; o.inner.position.y = Math.abs(Math.cos(o.walk))*.07*k+(k < .1 ? Math.sin(t*3)*.012 : 0); o.body.rotation.z = s*.06*k; }
  else { o.inner.position.y = .12+Math.sin(t*3.2)*.05; o.inner.rotation.x = k*.13; o.ride.rotation.z = Math.sin(t*4)*.05; }
  o.body.rotation.x = k*.1-act*.12; o.arm.rotation.x = -act*1.3+s*.35*k*(1-act); o.arm.position.z = .16+act*.16;
}

/* ---------- other actors ---------- */
const one = (fn, mat) => { let g; return () => { g ??= (() => { lod(1); const b = new Build(); fn(b); const q = b.geo(); q.userData.keep = 1; lod(0); return q; })(); const r = new T.Group(), m = new T.Mesh(g, mat ? mat : toon()); r.add(m, new T.Mesh(g, outline)); r.userData.m = m; return r; }; };
export const actors = {
  turret: one(b => b.add('cyl', '#7a4a28', 0, .1, 0, .4, .2, .4).add('box', '#a8653a', 0, .55, 0, .56, .7, .44).add('cone', '#c0392b', 0, 1.06, 0, .5, .4, .42).add('cyl', '#fff6df', 0, .6, .23, .19, .04, .19, 1.57).add('box', '#22222c', 0, .66, .26, .025, .13, .02).add('box', '#22222c', .05, .6, .26, .1, .025, .02).add('cyl', '#5a6472', 0, .33, .32, .07, .3, .07, 1.57).add('ball', '#ffd21f', 0, .92, .24, .1).add('cone', '#ff8a1f', 0, .92, .37, .05, .12, .05, 1.57)),
  pet: one(b => { for (let i = 0; i < 4; i++) b.add('tor', i%2 ? '#1f7a55' : '#2f9a5f', 0, .12+i*.12, -.12, .36-i*.06, .36-i*.06, .34, 1.57); b.add('ball', '#2f9a5f', 0, .78, .02, .14, .34, .12, -.15).add('ball', '#2f9a5f', 0, .95, -.02, .38, .34, .1).add('ball', '#f2d25c', 0, .92, .05, .22, .24, .07).add('ball', '#2f9a5f', 0, 1.2, .16, .2, .15, .26).add('ball', '#ffffff', .1, 1.28, .32, .06).add('ball', '#ffffff', -.1, 1.28, .32, .06).add('ball', '#c0101a', .1, 1.28, .37, .03).add('ball', '#c0101a', -.1, 1.28, .37, .03).add('box', '#e8322e', 0, 1.14, .5, .03, .02, .2); }),
  mini: one(b => b.add('flare', '#fff4e0', 0, .3, 0, .27, .4, .27).add('cyl', '#b3541f', 0, .49, 0, .24, .03, .24).add('cyl', '#d9483b', 0, .34, 0, .255, .07, .255).add('arc', '#fff4e0', .27, .3, 0, .12, .12, .1, 0, 0, -1.57).add('ball', '#1b1220', .09, .32, .24, .05).add('ball', '#1b1220', -.09, .32, .24, .05).add('box', '#1b1220', .1, .42, .23, .12, .03, .04, 0, 0, .4).add('box', '#1b1220', -.1, .42, .23, .12, .03, .04, 0, 0, -.4).add('ball', '#7d3a20', .12, .07, .04, .1, .07, .14).add('ball', '#7d3a20', -.12, .07, .04, .1, .07, .14)),
  vault0: one(b => vault(b, '#2f9fd0', '#8fe0ff')), vault1: one(b => vault(b, '#d8443c', '#ffb09a')),
  crate: one(b => b.add('cube', '#a8703a', 0, .42, 0, .84, .84, .84).add('cube', '#7a4a24', 0, .8, .0, .9, .1, .9).add('cube', '#7a4a24', 0, .05, 0, .9, .1, .9).add('box', '#58d68d', 0, .42, .42, .34, .34, .08, 0, 0, .78).add('box', '#58d68d', 0, .42, -.42, .34, .34, .08, 0, 0, .78).add('box', '#58d68d', 0, .86, 0, .34, .08, .34, 0, .78)),
  boss: one(b => { b.add('tap', '#c97a3a', 0, .35, 0, 1.05, .5, 1.05).add('ball', '#e0954a', 0, 1.35, 0, 1.12, 1.05, 1.08).add('tor', '#ffd27a', 0, 1.35, 0, 1.06, 1.06, .5, 1.57).add('cyl', '#c97a3a', 0, 2.3, 0, .62, .3, .62).add('ball', '#fff4e0', 0, 2.72, 0, .44, .4, .44).add('half', '#d9483b', 0, 2.98, 0, .3, .16, .3).add('ball', '#ffd27a', 0, 3.2, 0, .1).add('cone', '#fff4e0', 0, 2.8, .6, .12, .5, .12, 1.2);
    b.add('ball', '#fff3b0', .4, 1.62, .9, .24, .26, .14).add('ball', '#fff3b0', -.4, 1.62, .9, .24, .26, .14).add('ball', '#c0101a', .38, 1.58, 1.02, .1, .13, .06).add('ball', '#c0101a', -.38, 1.58, 1.02, .1, .13, .06).add('box', '#5a2a14', .42, 1.93, .92, .56, .13, .2, 0, 0, .4).add('box', '#5a2a14', -.42, 1.93, .92, .56, .13, .2, 0, 0, -.4).add('box', '#3a1010', 0, 1.08, 1.0, .86, .32, .2);
    for (let i = -3; i <= 3; i++) b.add('cone', '#ffffff', i*.13, 1.18, 1.1, .06, .16, .06, Math.PI); for (const q of [-1, 1]) b.add('arc', '#ffd27a', q*1.12, 1.5, 0, .34, .34, .3, 0, 0, -q*1.57).add('ball', '#c97a3a', q*1.3, .95, .4, .3).add('ball', '#8a4a20', q*.55, .1, .25, .38, .16, .5); b.add('cyl', '#ffd27a', 0, .72, 1.12, .12, .3, .12, 1.57).add('ball', '#1b1220', 0, .74, 1.3, .1); }),
  ball: one(b => { b.add('ball', '#3fa34d', 0, 0, 0, .36, .33, .33); for (let i = 0; i < 5; i++) b.add('thin', '#1f6a33', 0, 0, 0, .335, .345, .3, 0, i/5*3.14); b.add('cyl', '#7a5a2a', .0, .36, 0, .03, .1, .03); }),
  lokum: one(b => b.add('box', '#ff7ab0', 0, 0, 0, .34, .3, .34).add('box', '#ffd9e8', 0, .13, 0, .31, .07, .31).add('ball', '#8fc24a', .06, .17, .04, .04).add('ball', '#8fc24a', -.07, .17, -.05, .04)),
  cube: one(b => b.add('box', '#58d68d', 0, 0, 0, .34).add('oct', '#eafff2', 0, .02, 0, .23)),
  bead: one(b => b.add('ball', '#2463c4', 0, 0, 0, .3, .3, .12).add('ball', '#ffffff', 0, 0, .07, .2, .2, .08).add('ball', '#57c7f2', 0, 0, .12, .13, .13, .05).add('ball', '#111122', 0, 0, .155, .06, .06, .03).add('ball', '#ffffff', 0, 0, -.07, .2, .2, .08).add('ball', '#111122', 0, 0, -.13, .08, .08, .04)),
  mine: one(b => { b.add('half', '#5a6472', 0, 0, 0, .24, .13, .24).add('ball', '#e8322e', 0, .13, 0, .06); for (let i = 0; i < 6; i++) { const q = i/6*6.28; b.add('cone', '#c8d0dc', Math.cos(q)*.2, .08, Math.sin(q)*.2, .04, .16, .04, Math.sin(q)*.9, 0, -Math.cos(q)*.9); } }),
  fountain: one(b => b.add('cyl', '#e9dcc4', 0, .1, 0, .95, .2, .95).add('cyl', '#ff9ec4', 0, .21, 0, .8, .03, .8))
};
function vault(b, c, l) { b.add('box', '#5a6472', 0, .75, 0, 1.6, 1.4, 1.3).add('box', c, 0, .75, .06, 1.42, 1.22, 1.3).add('cyl', '#c8d0dc', 0, .78, .72, .46, .1, .46, 1.57).add('thin', '#ffd27a', 0, .78, .8, .3, .3, .5).add('ball', '#ffd27a', 0, .78, .82, .1).add('box', l, 0, 1.46, 0, 1.5, .12, 1.2).add('ball', '#ffd21f', .35, 1.6, .1, .2, .1, .2).add('ball', '#ffd21f', -.2, 1.62, -.1, .26, .13, .26).add('oct', '#ff5a8a', .05, 1.72, .1, .14); for (const x of [-.65, .65]) for (const z of [-.5, .5]) b.add('cyl', '#3a4250', x, .06, z, .12, .14, .12); for (let i = 0; i < 4; i++) { const q = i*1.57+.78; b.add('cyl', '#ffd27a', Math.cos(q)*.3, .78+Math.sin(q)*.3, .8, .04, .06, .04, 1.57); } }

/* ---------- projectiles (point along +z) ---------- */
export const SHOTS = {
  ring: b => b.add('tor', '#e09a44', 0, 0, 0, .26, .26, .26, 1.57), bigring: b => { b.add('tor', '#e09a44', 0, 0, 0, .72, .72, .72, 0, 1.57); for (let i = 0; i < 14; i++) { const q = i/14*6.28; b.add('ball', '#fff0cf', .15, Math.sin(q)*.72, Math.cos(q)*.72, .05).add('ball', '#fff0cf', -.15, Math.sin(q+.2)*.72, Math.cos(q+.2)*.72, .05); } },
  drop: b => b.add('ball', '#e2782a', 0, 0, 0, .15, .15, .2).add('ball', '#ffd27a', 0, .05, .05, .07), kettle: b => { b.add('ball', '#aeb7c4', 0, 0, 0, .34).add('cone', '#aeb7c4', 0, .1, .42, .09, .4, .09, 1.1).add('ball', '#3a3340', 0, .36, 0, .08); },
  bolt: b => b.add('cone', '#f0a92e', 0, 0, .1, .1, .36, .1, 1.57).add('ball', '#e23e57', 0, 0, -.16, .08, .08, .16), lantern: b => b.add('hex', '#ffcf4a', 0, 0, 0, .2, .34, .2).add('cone', '#ff6a2b', 0, .26, 0, .26, .2, .26).add('cyl', '#ff6a2b', 0, -.2, 0, .22, .07, .22),
  puff: b => b.add('lo', '#ff9a5a', 0, 0, 0, .22).add('lo', '#ffc98a', .14, .06, -.08, .14).add('lo', '#ff7a4a', -.13, .03, -.1, .15), sack: b => b.add('ball', '#c9a06a', 0, 0, 0, .32).add('ball', '#e8322e', 0, .28, 0, .16, .1, .16),
  feather: b => b.add('ball', '#ffffff', 0, 0, 0, .09, .04, .36).add('cone', '#2f6fb0', 0, 0, .4, .06, .16, .04, 1.57), cube: b => b.add('box', '#d99a3a', 0, 0, 0, .28, .2, .28, 0, .78).add('ball', '#8fc24a', 0, .11, 0, .08), pot: b => b.add('ball', '#b5651d', 0, 0, 0, .32).add('cyl', '#ffc23a', 0, .26, 0, .2, .1, .2),
  bomb: b => b.add('ball', '#2a2a36', 0, 0, 0, .28).add('cyl', '#8a8a9a', 0, .28, 0, .08, .08, .08).add('ball', '#ffb02a', .02, .37, 0, .07), eye: b => b.add('ball', '#2463c4', 0, 0, 0, .28, .28, .14).add('ball', '#ffffff', 0, 0, .09, .18, .18, .08).add('ball', '#111122', 0, 0, .16, .08, .08, .04),
  gear: b => { b.add('cyl', '#e0ac4a', 0, 0, 0, .2, .1, .2); for (let i = 0; i < 8; i++) { const q = i/8*6.28; b.add('cube', '#e0ac4a', Math.cos(q)*.23, 0, Math.sin(q)*.23, .1, .1, .1, 0, -q); } b.add('cyl', '#7a4a24', 0, .01, 0, .07, .12, .07); }, wave: b => b.add('arc', '#ffd27a', 0, 0, 0, .4, .3, .3, 1.57).add('arc', '#ff8a4a', 0, 0, -.18, .3, .24, .24, 1.57),
  arrow: b => b.add('cyl', '#8a5a34', 0, 0, 0, .03, .8, .03, 1.57).add('cone', '#e8eef6', 0, 0, .46, .08, .2, .08, 1.57).add('oct', '#c23b3b', 0, 0, -.38, .1, .03, .14), arrowdn: b => b.add('cyl', '#8a5a34', 0, 0, 0, .03, .8, .03).add('cone', '#e8eef6', 0, -.46, 0, .08, .2, .08, Math.PI).add('oct', '#c23b3b', 0, .38, 0, .1, .14, .03),
  scoop: b => b.add('ball', '#f48fb1', 0, 0, 0, .24).add('ball', '#ffffff', .08, .12, .08, .08), ice: b => b.add('oct', '#bff0ff', 0, 0, 0, .24, .3, .36).add('oct', '#ffffff', .12, .05, -.1, .12), snake: b => b.add('ball', '#4fc27a', 0, 0, .2, .13, .1, .18).add('ball', '#2f9a5f', .08, 0, -.03, .09).add('ball', '#2f9a5f', -.06, 0, -.18, .08).add('ball', '#2f9a5f', .05, 0, -.32, .06).add('ball', '#fff06a', .07, .08, .28, .03).add('ball', '#fff06a', -.07, .08, .28, .03),
  glass: b => b.add('ball', '#9ff0ff', 0, 0, 0, .27).add('ball', '#ffffff', .09, .13, .09, .08), shard: b => b.add('oct', '#bff6ff', 0, 0, 0, .09, .07, .26), knife: b => b.add('oct', '#f0e0c0', 0, 0, .06, .08, .02, .34).add('box', '#d23a55', 0, 0, -.22, .06, .05, .16), nail: b => b.add('cyl', '#dfe5ee', 0, 0, 0, .035, .36, .035, 1.57).add('cyl', '#dfe5ee', 0, 0, -.18, .08, .03, .08, 1.57),
  bulb: b => b.add('ball', '#e8374f', 0, 0, 0, .22, .28, .22).add('cone', '#5aa45a', 0, .34, 0, .06, .26, .06), vine: b => { for (let i = 0; i < 4; i++) b.add('cone', i%2 ? '#3e8a3e' : '#6abf5a', (i%2-.5)*.24, .02, .2-i*.18, .1, .44, .1, .5-(i*.2)); }, magnet: b => b.add('arc', '#e23b3b', 0, 0, 0, .2, .26, .26, 1.57, 0, Math.PI).add('cyl', '#ffffff', .2, 0, .08, .085, .14, .085, 1.57).add('cyl', '#ffffff', -.2, 0, .08, .085, .14, .085, 1.57),
  core: b => b.add('lo', '#5a6472', 0, 0, 0, .3).add('oct', '#e23b3b', 0, 0, 0, .4, .16, .16).add('oct', '#dfe5ee', 0, 0, 0, .16, .4, .16), spark: b => b.add('oct', '#fff6a0', 0, 0, 0, .14, .14, .36).add('oct', '#63e2ff', 0, 0, -.12, .22, .08, .2), steam: b => b.add('lo', '#f4f8ff', 0, 0, 0, .28).add('lo', '#d6e2ee', .1, .1, -.12, .18), zap: null, slam: null
};

/* ---------- themes and world pieces ---------- */
export const THEMES = {
  bazaar:  { bg: '#4a2350', f: ['#e0b27c', '#d6a56e'], gr: '#b98552', sun: '#ffe2b8', si: 2.5, amb: '#c9a6d8', ai: 1.5, wall: 'stall', out: '#8a4f4a', bush: ['#3f9a78', '#58b58c', '#2f7f66'], water: '#3a9fb5' },
  garden:  { bg: '#1f5a4a', f: ['#8fc25a', '#85b952'], gr: '#79ad49', sun: '#fff4d0', si: 2.7, amb: '#b8e0d0', ai: 1.5, wall: 'hedge', out: '#4f8f45', bush: ['#3f9a4a', '#57b557', '#2f7f42'], water: '#4fc0d8' },
  night:   { bg: '#141433', f: ['#8a5f86', '#7f5680'], gr: '#6b4470', sun: '#b8c8ff', si: 2.1, amb: '#8a7ad8', ai: 1.7, wall: 'chimney', out: '#3a2a5a', bush: ['#4a8fa0', '#5fb0b0', '#3a7088'], water: '#2f5fb0' },
  desert:  { bg: '#a8542f', f: ['#f0cd8a', '#ebc47d'], gr: '#dcb069', sun: '#fff0c8', si: 2.8, amb: '#f0c8a0', ai: 1.4, wall: 'ruin', out: '#d99a58', bush: ['#b5a83a', '#ccc050', '#938a2c'], water: '#3ab8b0' },
  harbour: { bg: '#12465e', f: ['#c09468', '#b5895e'], gr: '#8f6640', sun: '#fff0d8', si: 2.6, amb: '#a0d0e8', ai: 1.5, wall: 'crates', out: '#2a7f9a', bush: ['#4fa06a', '#68b87a', '#3a8055'], water: '#2f9fd0' },
  foundry: { bg: '#2a1410', f: ['#7d6a66', '#74615e'], gr: '#54433f', sun: '#ffc890', si: 2.4, amb: '#d08a78', ai: 1.6, wall: 'vat', out: '#4a2a24', bush: ['#c96a3a', '#e08a4a', '#a04f28'], water: '#ff7a2a' },
  bath:    { bg: '#0f4a52', f: ['#e6f2ec', '#c5e4e0'], gr: '#58a8a8', sun: '#ffffff', si: 2.4, amb: '#b0e8e8', ai: 1.5, wall: 'column', out: '#2f8a8f', bush: ['#e88aa8', '#f5a8c0', '#c86a8c'], water: '#38c8d8' }
};
export function wallGeo(kind, v) {
  lod(2); const b = new Build();
  if (kind === 'stall') { const c = [['#c9382f', '#fff0d8'], ['#2f7f8a', '#fff0d8'], ['#e09a2a', '#fff6e0']][v]; b.add('cube', '#8a5434', 0, .36, 0, .98, .72, .98).add('cube', '#a86a42', 0, .72, 0, 1, .08, 1); for (let i = 0; i < 4; i++) b.add('cube', c[i%2], -.375+i*.25, 1.02, 0, .25, .1, 1.02, .0); b.add('ball', ['#e8453c', '#f2a02a', '#7fb84a'][v], .22, .82, .3, .13).add('ball', '#f2c23a', -.05, .82, .32, .12).add('ball', '#b04a8a', -.28, .82, .28, .12).add('cube', '#6a3c24', -.44, .88, -.44, .07, .34, .07).add('cube', '#6a3c24', .44, .88, -.44, .07, .34, .07).add('cube', '#6a3c24', .44, .88, .44, .07, .34, .07).add('cube', '#6a3c24', -.44, .88, .44, .07, .34, .07); }
  if (kind === 'hedge') { b.add('cube', '#e8dcc0', 0, .2, 0, 1, .4, 1).add('cube', '#cdbd98', 0, .4, 0, 1.02, .06, 1.02).add('box', '#3f8a44', 0, .74, 0, .98, .72, .98).add('box', '#54a552', 0, 1.02, 0, .84, .24, .84); const c = ['#ff7a9a', '#fff0a0', '#ffffff'][v]; for (const [x, y, z] of [[.3, 1.13, .2], [-.25, 1.14, .3], [0, 1.15, -.28], [.4, .8, .48], [-.35, .7, .5]]) b.add('ball', c, x, y, z, .08, .06, .08); }
  if (kind === 'chimney') { b.add('cube', '#a85a4a', 0, .5, 0, .98, 1, .98).add('cube', '#7a3a3a', 0, .3, 0, 1, .06, 1).add('cube', '#7a3a3a', 0, .62, 0, 1, .06, 1).add('cube', '#d08a6a', 0, 1.02, 0, 1.04, .12, 1.04); if (v) b.add('cyl', '#c9704a', .2, 1.22, .1, .13, .3, .13).add('cyl', '#c9704a', -.2, 1.18, -.1, .13, .24, .13); if (v !== 1) b.add('box', '#ffd86a', 0, .48, .48, .3, .34, .05); }
  if (kind === 'ruin') { b.add('cube', '#d8a462', 0, .42, 0, .98, .84, .98).add('cube', '#e8bb7a', 0, .9, 0, [1.02, .8, 1.02][v], .16, 1.02).add('cube', '#b8844a', .1, .3, .47, .5, .06, .1).add('cube', '#b8844a', -.2, .6, .47, .4, .06, .1); if (v === 2) b.add('oct', '#3aa8a0', 0, .5, .5, .2, .2, .05); if (v === 1) b.add('box', '#d8a462', .2, 1.06, 0, .4, .24, .6, 0, .3); }
  if (kind === 'crates') { const c = ['#3f7fae', '#c96a3a', '#5a9a6a'][v]; b.add('cube', c, 0, .5, 0, .96, 1, .96); for (const x of [-.44, .44]) for (const z of [-.44, .44]) b.add('cube', '#e8d8b8', x, .5, z, .12, 1.04, .12); b.add('cube', '#e8d8b8', 0, .98, .44, 1, .1, .12).add('cube', '#e8d8b8', 0, .98, -.44, 1, .1, .12).add('cube', '#e8d8b8', .44, .98, 0, .12, .1, 1).add('cube', '#e8d8b8', -.44, .98, 0, .12, .1, 1).add('cube', '#e8d8b8', 0, .5, .48, .1, 1.1, .04, 0, 0, .7); }
  if (kind === 'vat') b.add('cube', '#4a3a3a', 0, .1, 0, 1, .2, 1).add('cyl', '#d08040', 0, .56, 0, .47, .8, .47).add('cyl', '#f0b070', 0, .36, 0, .49, .07, .49).add('cyl', '#f0b070', 0, .78, 0, .49, .07, .49).add('cyl', '#8a4a24', 0, .98, 0, .42, .08, .42).add(v === 0 ? 'cyl' : 'ball', v === 0 ? '#ff9a3a' : '#e89a58', 0, 1.02, 0, .34, v === 0 ? .04 : .22, .34);
  if (kind === 'column') b.add('cube', '#f2ede0', 0, .1, 0, 1, .2, 1).add('cyl', '#ffffff', 0, .55, 0, .38, .8, .38).add('cube', '#f2ede0', 0, 1, 0, 1, .2, 1).add('cube', ['#2a8a9a', '#d9a441', '#2463c4'][v], 0, 1.11, 0, .7, .06, .7).add('cyl', '#d9a441', 0, .25, 0, .42, .08, .42);
  lod(0); return b.geo();
}
export function bushGeo(c) { lod(1); const b = new Build(); lod(0); let s = 7; const r = () => (s = (s*16807)%2147483647)/2147483647; for (let i = 0; i < 13; i++) { const x = (i%4-1.5)*.27+(r()-.5)*.12, z = ((i>>2)-1.2)*.3+(r()-.5)*.1; b.add('spike', c[i%3], x, .42, z, .17, .84+r()*.24, .17, (r()-.5)*.35, r()*3, (r()-.5)*.35); } return b.geo(); }
export function floorTex(M, th, map) {
  const px = 48, cv = document.createElement('canvas'); cv.width = M.W*px; cv.height = M.H*px; const g = cv.getContext('2d'); let s = 11; const r = () => (s = (s*16807)%2147483647)/2147483647;
  const name = map.theme;
  for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
    const X = x*px, Y = y*px; g.fillStyle = th.f[(x+y)%2]; g.fillRect(X, Y, px, px); g.strokeStyle = g.fillStyle = th.gr;
    if (name === 'bazaar') { g.lineWidth = 2; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { g.globalAlpha = .25+r()*.3; g.beginPath(); g.roundRect(X+i*16+1+(j%2)*4, Y+j*16+1, 13, 13, 5); g.stroke(); } }
    if (name === 'garden') { g.globalAlpha = .7; for (let i = 0; i < 5; i++) { const a = X+r()*px, b = Y+r()*px; g.fillRect(a, b, 2, 6); } if (r() < .12) { g.globalAlpha = 1; g.fillStyle = ['#fff', '#ffd84a', '#ff9ab0'][r()*3|0]; const a = X+10+r()*28, b = Y+10+r()*28; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(a+Math.cos(k*1.26)*3.4, b+Math.sin(k*1.26)*3.4, 2.6, 0, 7); g.fill(); } } }
    if (name === 'night') { g.globalAlpha = .55; g.lineWidth = 3; for (let j = 0; j < 3; j++) for (let i = -1; i < 3; i++) { g.beginPath(); g.arc(X+i*16+8+(j%2)*8, Y+j*16, 8, .2, 2.94); g.stroke(); } }
    if (name === 'desert') { g.globalAlpha = .5; g.lineWidth = 2; g.beginPath(); const o = r()*20; g.moveTo(X, Y+o+8); g.quadraticCurveTo(X+px/2, Y+o-2, X+px, Y+o+8); g.stroke(); }
    if (name === 'harbour') { g.globalAlpha = .6; for (let j = 0; j < 4; j++) g.fillRect(X, Y+j*12, px, 2); g.fillRect(X+(y%2 ? 10 : 34), Y+(x%4)*12, 2, 12); g.fillStyle = '#6a4a2a'; g.beginPath(); g.arc(X+(y%2 ? 15 : 39), Y+(x%4)*12+6, 1.6, 0, 7); g.fill(); }
    if (name === 'foundry') { g.globalAlpha = .8; g.lineWidth = 3; g.strokeRect(X+1, Y+1, px-2, px-2); g.fillStyle = '#b09a90'; for (const [a, b] of [[8, 8], [40, 8], [8, 40], [40, 40]]) { g.beginPath(); g.arc(X+a, Y+b, 2.4, 0, 7); g.fill(); } }
    if (name === 'bath') { g.globalAlpha = .9; g.lineWidth = 1.5; g.strokeRect(X, Y, px, px); if ((x+y)%2) { g.save(); g.translate(X+24, Y+24); g.fillStyle = '#2a8a9a'; for (let k = 0; k < 2; k++) { g.rotate(Math.PI/4); g.fillRect(-11, -11, 22, 22); } g.fillStyle = '#f2c65c'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.restore(); } }
    g.globalAlpha = 1;
  }
  // soft shade around walls
  g.fillStyle = 'rgba(30,10,30,.16)'; for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.g[y*M.W+x] === 1) g.fillRect(x*px-7, y*px-4, px+14, px+16);
  const kil = (cx, cy, w, h) => { const c = ['#9a1f3a', '#f2b63a', '#1f5a6a', '#fff0d0', '#d8443c']; for (let i = 0; i < 5; i++) { g.fillStyle = c[i]; const q = i*px*.17; g.fillRect((cx-w/2)*px+q, (cy-h/2)*px+q, w*px-q*2, h*px-q*2); } g.fillStyle = '#9a1f3a'; g.beginPath(); g.moveTo(cx*px, (cy-h*.26)*px); g.lineTo((cx+w*.26)*px, cy*px); g.lineTo(cx*px, (cy+h*.26)*px); g.lineTo((cx-w*.26)*px, cy*px); g.fill(); g.fillStyle = '#fff0d0'; for (let i = 0; i < w*4; i++) { g.fillRect((cx-w/2)*px+i*12+4, (cy-h/2)*px-9, 4, 9); g.fillRect((cx-w/2)*px+i*12+4, (cy+h/2)*px, 4, 9); } };
  M.zones.forEach(z => kil(z[0], z[1], 3.4, 3.4));
  if (map.mode === 'melon') { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6; g.beginPath(); g.arc(M.W/2*px, M.H/2*px, px*2.4, 0, 7); g.moveTo(0, M.H/2*px); g.lineTo(M.W*px, M.H/2*px); g.stroke(); for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.g[y*M.W+x] === 4) { g.fillStyle = (x+y)%2 ? (y < 3 ? '#e2574c' : '#3fa8d8') : '#fff4e0'; g.fillRect(x*px, y*px, px, px); } }
  if (map.mode === 'sugar') { g.fillStyle = '#fff0d8'; g.beginPath(); g.arc(M.W/2*px, M.H/2*px, px*1.9, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { g.fillStyle = i%2 ? '#ff8ab5' : '#7ad3c9'; const q = i/12*6.283; g.beginPath(); g.ellipse((M.W/2+Math.cos(q)*1.45)*px, (M.H/2+Math.sin(q)*1.45)*px, 15, 9, q, 0, 7); g.fill(); } }
  if (map.mode === 'eye' || map.mode === 'boss' || map.mode === 'stand') { g.globalAlpha = .55; const c = ['#2463c4', '#ffffff', '#57c7f2', '#14142a']; [2.2, 1.6, 1, .5].forEach((q, i) => { g.fillStyle = c[i]; g.beginPath(); g.arc(M.W/2*px, M.H/2*px, q*px, 0, 7); g.fill(); }); g.globalAlpha = 1; }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
