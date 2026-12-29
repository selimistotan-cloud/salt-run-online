// The Iştoot Niche loading screen.
// The emperor of games sleeps on his throne in a storm. Each time one of the eight game pictures has loaded, a gem on his crown lights up
// and throws lightning into that game's arch. When all eight are lit he opens his eyes, strikes, and the palace appears.
// The emperor, the arches and the clouds are pictures rendered once, each kind of light on its own, and mixed here on the graphics chip.
(() => {
'use strict';
const root = document.documentElement, box = document.getElementById('throne'), cv = box.querySelector('canvas'), stat = document.getElementById('tstat');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { min, max, abs, sin, cos, PI, exp, hypot, random, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const P = /*PLACES*/{}/*END*/; // where things are on the pictures, 0 to 1
const arches = [...document.querySelectorAll('.arch')].sort((a, b) => a.dataset.wall - b.dataset.wall), names = arches.map(a => a.querySelector('.name').textContent), pics = arches.map(a => a.querySelector('img'));
const ORDER = [0, 7, 1, 6, 2, 5, 3, 4], N = 8;
let gl, dead = false, raf = 0, sound = null;
window.__throne = 1; // tells the page that this file has arrived
const rest = [...document.body.children].filter(e => e !== box && e.tagName !== 'SCRIPT'), bar = document.querySelector('meta[name=theme-color]'), barWas = bar && bar.content;
rest.forEach(e => e.inert = true); if (bar) bar.content = '#0b0e1c';

/* ---------- leaving: always possible, whatever happens ---------- */
const leave = quick => {
  if (dead) return; dead = true; cancelAnimationFrame(raf); clearTimeout(guard);
  removeEventListener('resize', size); box.classList.add('out'); root.classList.remove('waiting'); rest.forEach(e => e.inert = false); if (bar) bar.content = barWas;
  setTimeout(() => { root.classList.remove('throne'); box.classList.remove('out', 'on', 'white'); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } cv.replaceWith(cv.cloneNode()); }, quick ? 60 : 750);
};
const guard = setTimeout(() => leave(), 25000);

/* ---------- drawing ---------- */
const VS = 'attribute vec2 p;uniform vec4 r;uniform vec2 res;varying vec2 v;void main(){v=p;vec2 q=(r.xy+p*r.zw)/res;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}';
const HEAD = 'precision highp float;varying vec2 v;vec3 tone(vec3 x){x=max(x,0.);return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));}const vec3 SUN=vec3(1.,.55,.17),ICE=vec3(.74,.84,1.);';
const FS = {
  sky: HEAD + `uniform sampler2D a;uniform vec2 res,sun,sc,mid;uniform float t,amb,halo,bl,br;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=v*res,uv=(q-sun)/sc+mid;uv+=.006*vec2(sin(t*.16+uv.y*5.),cos(t*.13+uv.x*6.));uv=abs(uv);uv=1.-abs(1.-uv);
vec3 s=texture2D(a,uv).rgb;s*=s;float side=smoothstep(.36,.64,uv.x);
vec3 c=pow(s.r,1.5)*vec3(.15,.205,.40)*amb+pow(s.g*1.5,1.3)*SUN*halo+pow(s.b,1.2)*ICE*mix(bl,br,side);
vec2 d=q-sun;float r=length(d)/res.y;d=normalize(d+.001);float y=n(d*6.1+t*.10)*.55+n(d*17.-t*.13)*.45;c+=SUN*pow(y,3.2)*exp(-r*3.1)*halo*3.4*(.35+s.g);
c*=1.-.5*smoothstep(.5,1.1,length((v-.5)*vec2(1.1,1.)*1.35));gl_FragColor=vec4(tone(c),1.);}`,
  king: HEAD + `uniform sampler2D a,b,c,d;uniform vec4 w;uniform vec2 eL,eR;uniform float un,eye,cut,rage;
vec2 lid(vec2 p,float s){p.x*=s;float o=length(p/vec2(4.7,6.2));return vec2(smoothstep(1.05,.95,o)*smoothstep(-.35,.35,p.y+2.7-p.x*.46-(1.-eye)*8.),o);}
void main(){vec4 s=texture2D(a,v);if(cut>.5){float e=v.y<.246?.251:.196;s*=smoothstep(e-.003,e+.003,.5-abs(v.x-.5));}if(s.a<.004)discard;vec3 x=s.rgb/s.a,k=texture2D(b,v).rgb,h=texture2D(c,v).rgb,l=texture2D(d,v).rgb;x=x*x*w.x+k*k*2.*w.y+h*h*4.*w.z+l*l*3.*w.w;
if(eye>.0){vec2 u=vec2(un,un*.875),p=(v-eL)/u,q=(v-eR)/u;vec2 a=lid(p,1.),b=lid(q,-1.);float m=max(a.x,b.x),g=exp(-dot(p,p)*.012)+exp(-dot(q,q)*.012);vec3 e=mix(vec3(4.2,3.3,1.9),vec3(2.4,1.15,.16),smoothstep(.45,1.,a.x>b.x?a.y:b.y));e=mix(e,vec3(1.25,.27,.008)*mix(1.35,.8,smoothstep(.2,1.,a.x>b.x?a.y:b.y)),rage);x=mix(x+SUN*g*eye*.55,e,m*smoothstep(0.,.25,eye));}
gl_FragColor=vec4(tone(x)*s.a,s.a);}`,
  arch: HEAD + `uniform sampler2D a,b,m;uniform vec4 cell,op;uniform float lit,show,fl,amb,bolt;
void main(){vec4 s=texture2D(a,v);float hw=(op.y-op.x)*.5,cx=(op.x+op.y)*.5,X=(v.x-cx)/hw,Y=(v.y-op.z)*1.5/hw,e=Y<0.?1.-length(vec2(X,Y)):1.-abs(X),mk=smoothstep(-.06,.0,e)*step(v.y,op.w+.004);
float top=op.z-hw/1.5,oh=(op.w-top)*1.5/(2.*hw);vec2 z=vec2(X*.5+.5,(v.y-top)/(op.w-top));float ar=1.3333/oh;if(ar>1.)z.y=(z.y-.5)/ar+.5;else z.x=(z.x-.5)*ar+.5;
vec3 g=texture2D(m,cell.xy+cell.zw*clamp(z,.004,.996)).rgb,o=mix(vec3(.018,.024,.05)*(1.+amb),g,show)*mix(.35,1.,smoothstep(0.,.22,e))+vec3(1.,.90,.66)*fl;
vec3 x=s.rgb/max(s.a,.004),k=texture2D(b,v).rgb;x=tone(x*x*amb*.8+k*k*2.*lit+x*x*ICE*bolt);float al=max(s.a,mk);if(al<.004)discard;gl_FragColor=vec4(mix(o*mk,x,s.a),al);}`,
  bank: HEAD + `uniform sampler2D a;uniform float amb,halo,bl,op,sh;void main(){vec2 u=vec2(v.x+sh,v.y);u=1.-abs(1.-abs(u));vec4 s=texture2D(a,u);if(s.a<.004)discard;vec3 x=s.rgb/s.a;x*=x;x=x.r*vec3(.12,.155,.28)*amb+x.g*1.6*SUN*halo+x.b*ICE*bl;float k=s.a*op;gl_FragColor=vec4(tone(x)*k,k);}`,
  fire: `precision highp float;varying vec2 v;uniform float t,s,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(v.x*2.-1.,1.-v.y);float a=n(vec2(p.x*2.1+s,p.y*2.3-t*2.4)),b=n(vec2(p.x*4.6-s,p.y*4.9-t*4.3)),m=a*.62+b*.38,x=p.x+(a-.5)*1.1*p.y,w=mix(.60,.05,pow(p.y,.8))*(.75+.5*b),f=smoothstep(w,w*.1,abs(x))*smoothstep(1.02,.30,p.y+(1.-m)*.62)*smoothstep(0.,.11,p.y-.22*p.x*p.x);
vec3 c=mix(vec3(1.,.22,.02),vec3(1.,.66,.16),smoothstep(.1,.7,f));c=mix(c,vec3(1.,.95,.72),smoothstep(.55,1.,f)*.85);gl_FragColor=vec4(c*f*1.25*k,f*.35*k);}`,
  glow: 'precision highp float;varying vec3 q;varying vec4 k;void main(){float r=length(q.xy),g;if(q.z<.5){float m=max(0.,1.-r);g=m*m*m*.75+exp(-r*r*46.);}else if(q.z<1.5){vec2 a=abs(q.xy);float m=max(0.,1.-r);g=(exp(-a.y*34.)*exp(-a.x*3.4)+exp(-a.x*34.)*exp(-a.y*5.))*m+m*m*m*.5;}else if(q.z<2.5){float y=abs(q.y);g=smoothstep(1.,.35,y)*1.6;}else{float y=1.-abs(q.y);g=y*y*y*.6;}gl_FragColor=vec4(k.rgb*g*k.a,0.);}',
  fill: 'precision highp float;varying vec2 v;uniform vec2 res,sun;uniform float f;void main(){float r=length(v*res-sun)/length(res);float a=clamp(f*2.3-r*1.35,0.,1.);a=max(a*a*(3.-2.*a),smoothstep(.72,1.,f));vec3 c=mix(vec3(1.,.80,.40),vec3(1.),smoothstep(.0,.75,a)*mix(.86,1.,f));gl_FragColor=vec4(c*a,a);}',
};
const GV = 'attribute vec2 p;attribute vec3 u;attribute vec4 c;uniform vec2 res;varying vec3 q;varying vec4 k;void main(){q=u;k=c;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}';
const prog = {}, tex = {}; let quad, batch;
function make(name, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(name + ' ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(name + ' link');
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  prog[name] = { p, u };
}
function texture(src, mips) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const k of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t;
}
const use = (n, set) => { const { p, u } = prog[n]; gl.useProgram(p); gl.uniform2f(u.res, W, H); let s = 0; for (const k in set) { const x = set[k]; if (!u[k]) continue; if (x instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + s); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[k], s++); } else if (typeof x === 'number') gl.uniform1f(u[k], x); else gl['uniform' + x.length + 'f'](u[k], ...x); } };
const rect = (n, r, set) => { use(n, { ...set, r }); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const a = gl.getAttribLocation(prog[n].p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(a); };

/* ---------- layout ---------- */
let W = 1, H = 1, dpr = 1, sharp = 1, king, spots = [], cut = 0, high = 0, tall = innerWidth < innerHeight * .95;
function size() {
  W = box.clientWidth || innerWidth; H = box.clientHeight || innerHeight; const d = min(devicePixelRatio || 1, 2); dpr = d * min(1, sqrt(3.2e6 / (W * H * d * d))) * sharp;
  const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const up = W / H < .95, h1 = up ? min(H * .86, W * 1.86) : min(H * 1.02, W * .92), w1 = h1 * .875; king = [(W - w1) / 2, H - h1 * (up ? .905 : .93), w1, h1]; high = up ? 0 : .04;
  // each layout gives the four places on the left; the right side mirrors them
  const top = king[1] + P.keystone[1] * h1, put = (list) => { spots = list.concat(list.slice().reverse().map(q => [-q[0], q[1], q[2]])).map(([x, y, h]) => ({ x: W / 2 + x, y, h })); };
  if (up) { // two rows above the throne. A narrow screen would cut through the columns, so it hides them; on a wide one the outer arches go above their fires
    cut = W < w1 * .9 ? 1 : 0; const s = min(W * .37, top * .44, 250), f = W * .482 - s * .33, y = k => top * k + 8;
    put(cut ? [[-f, y(.77), s * .89], [-f, y(.29), s * .93], [-f / 3, y(.72), s * .89], [-f / 3, y(.24), s * .93]] : [[-f, y(.27), s], [-W * .205, y(.76), s * .78], [-f / 3, y(.225), s], [-W * .0695, y(.73), s * .78]]);
  } else { // three on each side of the throne, two above it
    let free = king[0] + w1 * .054; cut = free < H * .30 ? 1 : 0; if (cut) free = king[0] + w1 * .20;
    const a = min(free * .55, H * .225), g = max(0, (free - 2 * a) / 3), o = W / 2 - g - a / 2, i = W / 2 - free + g + a / 2, h = min(top * 1.02, H * .25);
    put([[-o, H * .61, a * 1.5], [-i, H * .405, a * 1.5], [-o, H * .20, a * 1.5], [-h * .36, h / 2 + 12, h]]);
  }
}

/* ---------- lightning, sparks and glows, all in one batch ---------- */
let V = [], n = 0; const buf = new Float32Array(9 * 6 * 2600);
const vert = (x, y, a, b, t, r, g, bl, k) => { if (n + 9 > buf.length) return; buf[n++] = x; buf[n++] = y; buf[n++] = a; buf[n++] = b; buf[n++] = t; buf[n++] = r; buf[n++] = g; buf[n++] = bl; buf[n++] = k; };
const dot = (x, y, s, c, k, t = 0, sy = s) => { if (k < .004) return; const q = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]; for (const [a, b] of q) vert(x + a * s, y + b * sy, a, b, t, c[0], c[1], c[2], k); };
const GOLD = [1, .74, .32], WHITE = [1, .95, .82], ICE = [.72, .84, 1];
function crack(ax, ay, bx, by, rough) { // a jagged path between two points
  let p = [[ax, ay], [bx, by]], d = hypot(bx - ax, by - ay) * rough; while (p.length < 34) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (random() - .5) * d; o.push([(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * k], b); } p = o; d *= .54; } return p;
}
const bolts = [], sparks = [];
function strike(ax, ay, bx, by, wide, col = ICE, life = .42, fade = 7.5) {
  if (calm) return; const m = crack(ax, ay, bx, by, .30), L = [[m, 1]];
  for (let i = 0; i < 3; i++) { const k = 6 + (random() * 20 | 0), a = m[k], an = Math.atan2(by - ay, bx - ax) + (random() - .5) * 1.9, l = hypot(bx - ax, by - ay) * (.16 + random() * .22); L.push([crack(a[0], a[1], a[0] + cos(an) * l, a[1] + sin(an) * l, .34), .45]); }
  bolts.push({ L, wide, col, t: 0, life, fade });
}
function line(p, w, c, k, kind) { // a ribbon along the path, with square corners so its width stays even
  let on = 0, A, B, C, D; for (let i = 0; i < p.length; i++) {
    const a = p[max(0, i - 1)], m = p[i], b = p[min(p.length - 1, i + 1)], l1 = hypot(m[0] - a[0], m[1] - a[1]) || 1, l2 = hypot(b[0] - m[0], b[1] - m[1]) || 1;
    let x1 = (m[0] - a[0]) / l1, y1 = (m[1] - a[1]) / l1, x2 = (b[0] - m[0]) / l2, y2 = (b[1] - m[1]) / l2; if (!i) { x1 = x2; y1 = y2; } if (i === p.length - 1) { x2 = x1; y2 = y1; }
    let tx = x1 + x2, ty = y1 + y2; const l = hypot(tx, ty) || 1; tx /= l; ty /= l; const e = w * (1 - .55 * i / p.length) / max(.45, tx * x1 + ty * y1), X = m[0] - ty * e, Y = m[1] + tx * e, Z = m[0] + ty * e, U = m[1] - tx * e;
    if (on) { const f = (x, y, s) => vert(x, y, 0, s, kind, c[0], c[1], c[2], k); f(A, B, 1); f(C, D, -1); f(X, Y, 1); f(X, Y, 1); f(C, D, -1); f(Z, U, -1); } A = X; B = Y; C = Z; D = U; on = 1;
  }
}
const burst = (x, y, c, sp, col = GOLD) => { for (let i = 0; i < c && !calm; i++) { const a = random() * 2 * PI, v = sp * (.25 + random()); sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - sp * .35, t: 0, life: .5 + random() * .7, s: 1.6 + random() * 2.6, g: sp * 1.4, col }); } };

/* ---------- the story ---------- */
const on = arches.map(() => ({ go: false, t: 0 })), loaded = arches.map(() => false); let T = 0, wait = .75, count = 0, end = -1, hurry = false, struck = false, shake = 0, left = 0, right = 0, keyL = 0, haloL = .03, front = 0, frames = 0, slow = 0, last = 0, dark = 0, eye = 0, B = { eye: .20, strike: .92, white: 1.24, out: 1.80 };
const atlas = document.createElement('canvas'); atlas.width = atlas.height = 1024; const ax = atlas.getContext('2d'); ax.imageSmoothingQuality = 'high';
const cell = i => [(i % 4) * 256, (i >> 2) * 384, 256, 342];
const pt = p => [king[0] + p[0] * king[2], king[1] + p[1] * king[3]];
function light(i) {
  const o = on[i], s = spots[i]; if (o.go) return; o.go = true; count++; const c = cell(i), im = pics[i];
  if (im.naturalWidth) { ax.drawImage(im, ...c); gl.deleteTexture(tex.art); tex.art = texture(atlas, true); }
  const g = pt(P.tips[i]), y = s.y - s.h * .12; strike(g[0], g[1], s.x, y, max(14, s.h * .19)); burst(s.x, y, 16, s.h * 1.1); shake = max(shake, .5); if (i < 4) left = max(left, .85); else right = max(right, .85);
  stat.textContent = names[i] + ' is here'; if (sound) sound.crack(.16);
}
function finale() { if (end >= 0) return; end = 0; if (hurry) B = { eye: 0, strike: .16, white: .40, out: .92 }; stat.textContent = ''; box.classList.add('end'); }
function step(dt) {
  T += dt; wait -= dt;
  if (count < N && wait <= 0) { const i = ORDER.find(i => !on[i].go && loaded[i]); if (i !== undefined) { light(i); wait = hurry ? .05 : calm ? .3 : .40; if (count === N) wait = hurry ? .12 : .62; } else { const j = ORDER.find(i => !on[i].go); if (stat.dataset.n !== '' + j) { stat.dataset.n = '' + j; stat.textContent = 'Summoning ' + names[j]; } } }
  if (count === N && wait <= 0) finale();
  on.forEach(o => { if (o.go) o.t += dt; });
  keyL += ((.02 + .686 * count / N + (struck ? .06 : 0)) - keyL) * min(1, dt * (struck ? 14 : 4)); haloL += ((.035 + .616 * count / N + (struck ? .75 : 0)) - haloL) * min(1, dt * (struck ? 12 : 4));
  left *= exp(-dt * 5.2); right *= exp(-dt * 5.2); front *= exp(-dt * 6); shake *= exp(-dt * 6.5);
  if (end >= 0) {
    end += dt; dark = calm || hurry ? 0 : ease(end / .20) * (struck ? 0 : 1); eye = ease((end - B.eye) / (hurry ? .12 : .34));
    if (calm && end > .9) return leave();
    if (!struck && end > B.strike) { struck = true; dark = 0; shake = 2.2; front = 1; left = right = 1; const b = pt(P.ball), o = pt(P.orb); strike(b[0] + W * .05, -20, b[0], b[1], max(20, H * .034), WHITE, .9, 3.2); strike(o[0] + W * .10, -20, o[0], o[1], max(16, H * .028), WHITE, .9, 3.2); spots.forEach((s, i) => strike(b[0], b[1], s.x, s.y, max(9, s.h * .11), GOLD, .7, 4.5)); burst(b[0], b[1], 46, H * .55, WHITE); burst(o[0], o[1], 30, H * .4, WHITE); if (sound) sound.boom(); }
    if (end > B.out) { box.classList.add('white'); return leave(); }
  }
  for (let i = bolts.length; i--;) if ((bolts[i].t += dt) > bolts[i].life) bolts.splice(i, 1);
  if (T < .06 && T + dt >= .06) left = right = .5; // a far flash first shows who is sitting there
  if (!calm && random() < dt * 26) sparks.push({ x: random() * W, y: H * (.55 + random() * .5), vx: (random() - .5) * 14, vy: -H * (.03 + random() * .05), t: 0, life: 3 + random() * 2.5, s: .9 + random() * 1.7, g: 0, col: GOLD, soft: 1 });
  if (!calm && !cut) for (const c of P.columns) if (random() < dt * 9) { const q = pt(c), k = king[3]; sparks.push({ x: q[0] + (random() - .5) * k * .05, y: q[1] - k * .03, vx: (random() - .5) * k * .05, vy: -k * (.06 + random() * .08), t: 0, life: .7 + random() * .9, s: k * (.0012 + random() * .0016), g: -k * .02, col: [1, .62, .20], soft: 1 }); }
  for (let i = sparks.length; i--;) { const p = sparks[i]; if ((p.t += dt) > p.life) { sparks.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
}
function draw() {
  const push = 1 + .055 * exp(-T * .55) + (end > 0 ? .07 * ease(end / B.out) : 0), sx = calm ? 0 : sin(T * 71) * shake * 3.2, sy = calm ? 0 : cos(T * 83) * shake * 2.6, amb = (.40 + .21 * count / N) * (1 - .5 * dark), lit = 1 - .93 * dark, sun = pt(P.shell); sun[0] += sx; sun[1] = mix(H * .5, sun[1], push) + sy;
  const z = r => [W / 2 + (r[0] - W / 2) * push + sx, H * .62 + (r[1] - H * .62) * push + sy, r[2] * push, r[3] * push];
  gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); const mid = tall ? [.5, .645] : [.5, .5], sh = 1.03 * max(sun[1] / mid[1], (H - sun[1]) / (1 - mid[1]), tall ? W * 2 : W * .74), sc = [max(W * 1.03, tall ? sh / 2 : sh), sh];
  rect('sky', [0, 0, W, H], { a: tex.sky, sun, t: T, amb, halo: haloL * .62 * lit, bl: left * .85, br: right * .85, sc, mid });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  [...ORDER].reverse().forEach(i => { const s = spots[i], o = on[i], bob = calm ? 0 : sin(T * .9 + i * 1.7) * s.h * .018, h = s.h, w = h / 1.5, l = o.go ? ease(o.t / .22) : 0, fl = o.go && !calm ? exp(-o.t * 5.5) : 0, c = cell(i); rect('arch', z([s.x - w / 2, s.y - h / 2 + bob, w, h]), { a: tex.archA, b: tex.archB, m: tex.art, cell: c.map(v => v / 1024), op: [P.arch.left[0], P.arch.right[0], P.arch.spring[1], P.arch.base[1]], lit: l * (1 + fl * 1.6) * (1 - .8 * dark), show: l * (1 - .55 * dark), fl: fl * .9, amb, bolt: (i < 4 ? left : right) * .8 }); });
  rect('king', z(king), { a: tex.storm, b: tex.key, c: tex.halo, d: tex.bolt, w: [amb, keyL * lit, haloL * .62 * lit, max(front, (left + right) * .20)], eL: P.eyeL, eR: P.eyeR, un: P.unit, eye, cut, rage: struck ? ease((end - B.strike) / .1) : 0 });
  if (!cut) P.columns.forEach((c, i) => { const k = king[3], q = pt(c); rect('fire', z([q[0] - k * .055, q[1] - k * .128, k * .11, k * .135]), { t: calm ? 1 : T, s: i * 7.3 + 1, k: 1 }); });
  const bw = max(W * 1.3, H * .92), bh = bw * .375; [[.775, .86, .02, .004, .62], [.815, 1, .33, -.006, .86], [.885, 1.12, .12, .009, .96]].forEach(([y, k, sh, v, op], i) => rect('bank', [W / 2 - bw * k / 2, H * (y - high) - bh * k * .42 + sy * i * .4, bw * k, bh * k * 1.25], { a: tex.bank, amb: amb * 1.15, halo: haloL * (.50 - .08 * i) * lit, bl: (left + right) * .22 + front * .4, op, sh: sh + T * v }));
  n = 0; const S = king[3] * push, zp = p => { const q = pt(p); return [W / 2 + (q[0] - W / 2) * push + sx, H * .62 + (q[1] - H * .62) * push + sy]; };
  { const q = zp(P.shell); dot(q[0], q[1], S * .62, GOLD, haloL * .10 * lit); }
  P.tips.forEach((t, i) => { const o = on[i]; if (!o.go) return; const q = zp(t), f = exp(-o.t * 4); dot(q[0], q[1], S * (.034 + .06 * f), WHITE, .9 - .3 * dark, 1); dot(q[0], q[1], S * (.024 + .09 * f), GOLD, .45 + .9 * f); });
  if (eye > 0) for (const p of [P.eyeL, P.eyeR]) { const q = zp(p); dot(q[0], q[1], S * .085 * eye, GOLD, eye * .26, 1); }
  if (struck) { const e = ease((end - B.strike) / .12), b = zp(P.ball), o = zp(P.orb); dot(b[0], b[1], S * .17 * e, WHITE, e, 1); dot(b[0], b[1], S * .13 * e, GOLD, e); dot(o[0], o[1], S * .15 * e, WHITE, e, 1); dot(o[0], o[1], S * .12 * e, GOLD, e); }
  if (!cut) for (const c of P.columns) { const q = zp(c); dot(q[0], q[1] - S * .02, S * (.13 + .006 * sin(T * 13)), [1, .5, .14], .30 + .03 * sin(T * 21)); }
  on.forEach((o, i) => { if (o.go && o.t < .8 && !calm) { const s = spots[i], f = exp(-o.t * 6); dot(s.x + sx, s.y - s.h * .10 + sy, s.h * (.75 + .5 * (1 - f)), GOLD, f * .95); dot(s.x + sx, s.y - s.h * .10 + sy, s.h * .9, WHITE, f, 1); } });
  for (const b of bolts) { const k = exp(-b.t * b.fade) * (.72 + .28 * cos(b.t * 95)) * min(1, (b.life - b.t) * 8); for (const [p, a] of b.L) { line(p, b.wide * .13 * (.5 + .5 * a), WHITE, k * a * 1.3, 2); line(p.filter((_, i) => i % 4 === 0 || i === p.length - 1), b.wide * 1.9 * (.4 + .6 * a), b.col, k * a * .9, 3); } }
  for (const p of sparks) { const k = 1 - p.t / p.life; dot(p.x, p.y, p.s * (p.soft ? 1.6 : 2.2) * (p.soft ? 1 : .4 + .6 * k), p.col, (p.soft ? sin(PI * min(1, p.t / p.life)) * .75 : k)); }
  gl.blendFunc(gl.ONE, gl.ONE); use('glow', {}); gl.bindBuffer(gl.ARRAY_BUFFER, batch); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, n), gl.DYNAMIC_DRAW);
  const A = ['p', 'u', 'c'].map(k => gl.getAttribLocation(prog.glow.p, k)); [[2, 0], [3, 8], [4, 20]].forEach(([c, o], i) => { gl.enableVertexAttribArray(A[i]); gl.vertexAttribPointer(A[i], c, gl.FLOAT, false, 36, o); }); gl.drawArrays(gl.TRIANGLES, 0, n / 9); A.forEach(a => gl.disableVertexAttribArray(a));
  const f = calm ? 0 : clamp((end - B.white) / (B.out - B.white - .06)); if (f > 0) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); rect('fill', [0, 0, W, H], { sun: zp(P.head), f }); }
}
function frame(now) {
  if (dead) return; raf = requestAnimationFrame(frame); const d = last ? (now - last) / 1000 : .016; last = now;
  // if this device is struggling, draw fewer pixels
  if (++frames > 8 && d < .5) { slow = slow * .9 + d * .1; if (frames > 26 && slow > .037 && sharp > .5) { sharp *= .74; frames = 0; slow = 0; size(); } }
  if (frames === 24 && slow > .15) hurry = true; // far too slow for a show: finish quickly
  step(min(d, .11)); if (!dead) draw();
}

/* ---------- sound: only after a tap, as browsers ask ---------- */
function speaker() {
  const A = new (window.AudioContext || window.webkitAudioContext)(), out = A.createGain(); out.gain.value = .5; out.connect(A.destination); A.resume && A.resume();
  const nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (random() * 2 - 1) * .28; d[i] = b; }
  const noise = (g, from, to, len) => { const s = A.createBufferSource(), f = A.createBiquadFilter(), v = A.createGain(), t = A.currentTime; s.buffer = nb; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(v); v.connect(out); s.start(t, random()); s.stop(t + len); };
  return { crack: g => noise(g * 2, 3800, 300, .5), boom: () => { noise(1.5, 2600, 70, 2.7); const t = A.currentTime, s = A.createOscillator(), v = A.createGain(); s.frequency.setValueAtTime(74, t); s.frequency.exponentialRampToValueAtTime(27, t + 1.3); v.gain.setValueAtTime(.9, t); v.gain.exponentialRampToValueAtTime(.001, t + 1.6); s.connect(v); v.connect(out); s.start(t); s.stop(t + 1.7); [146.8, 220, 293.7, 370, 587.3].forEach((q, i) => { const o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = q * (1 + (i % 2 ? .002 : -.002)); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(2100, t + .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075, t + .22); g.gain.exponentialRampToValueAtTime(.001, t + 2.6); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 2.7); }); setTimeout(() => A.close && A.close(), 3400); } };
}
const skip = e => { if (dead || hurry) return; e.preventDefault(); if (!box.classList.contains('on')) return leave(true); hurry = true; wait = 0; arches.forEach((_, i) => loaded[i] = true); try { sound = speaker(); } catch (x) {} };
box.addEventListener('click', skip); addEventListener('keydown', e => { if (!dead && ['Escape', ' ', 'Enter'].includes(e.key)) skip(e); });

/* ---------- begin ---------- */
const get = f => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; try { i.fetchPriority = 'high'; } catch (x) {} i.onload = () => ok(i); i.onerror = no; i.src = '/throne/' + f + '.webp'; });
(async () => {
  try {
    const o = { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }; gl = cv.getContext('webgl2', o) || cv.getContext('webgl', o); if (!gl) return leave(true); cv.addEventListener('webglcontextlost', () => leave());
    pics.forEach((im, i) => { im.loading = 'eager'; const ok = () => loaded[i] = true; if (im.complete && im.naturalWidth) ok(); else { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); setTimeout(ok, 14000); } });
    const F = ['storm', 'key', 'halo', 'bolt', 'sky', 'bank', 'archA', 'archB'], im = await Promise.race([Promise.all(F.map(f => get(f === 'sky' && tall ? 'tall' : f))), new Promise((_, no) => setTimeout(no, 8000))]); if (dead) return;
    for (const k of ['sky', 'king', 'arch', 'bank', 'fire', 'fill']) make(k, VS, FS[k]); make('glow', GV, FS.glow);
    F.forEach((k, i) => tex[k] = texture(im[i], !!window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)); tex.art = texture(atlas, true);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); batch = gl.createBuffer();
    size(); addEventListener('resize', size); draw(); box.classList.add('on'); raf = requestAnimationFrame(frame);
  } catch (e) { if (e && window.console) console.warn('Loading screen skipped:', e.message || e); leave(true); }
})();
})();
