// Turns the rendered scene into the final picture. Two very different finishes share it:
//   eyes  – what a human sees: light shafts, torch beam in the fog, glow, colour grade, faint noise rings on the ground
//   sense – what the monster "sees": nothing but sound waves washing over shapes, and anything that moves
import * as THREE from 'three';
import { U, HEAD, MAXP, MAXH } from './gfx.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const val = v => ({ value: v }), arr = (n, f) => val(Array.from({ length: n }, f));
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });

export const P = { // shared by the full-screen passes
  tS: val(null), tD: val(null), tB: val(null), tV: val(null), uIP: val(new THREE.Matrix4()), uCW: val(new THREE.Matrix4()), uEye: val(new THREE.Vector3()), uPx: val(new THREE.Vector2()), uNF: val(new THREE.Vector2(.05, 200)),
  uPul: arr(MAXP, () => new THREE.Vector4()), uPuB: arr(MAXP, () => new THREE.Vector4()), uPulN: val(0),
  uLift: val(new THREE.Color(0, 0, 0)), uGain: val(new THREE.Color(1, 1, 1)), uSat: val(1), uExp: val(1), uBloom: val(.5), uFear: val(0), uBeat: val(0), uHide: val(0), uFade: val(1), uFlash: val(new THREE.Color(0)), uBlind: val(0), uShake: val(0), uRings: val(1), uAsp: val(1), uVol: val(0), uEdgeW: val(1),
  uInk: val(new THREE.Color(0x000000)), uBone: val(new THREE.Color(0xdfe3e0)), uOwn: val(new THREE.Color(0x8d9694)), uHot: val(new THREE.Color(0xfff3a8)),
};
const POS = `varying vec2 u;uniform sampler2D tS,tD,tB,tV;uniform mat4 uIP,uCW;uniform vec3 uEye;uniform vec2 uPx,uNF;
vec3 wpos(vec2 q,float z){vec4 c=uIP*vec4(vec3(q,z)*2.-1.,1.);return(uCW*vec4(c.xyz/c.w,1.)).xyz;}
float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.halo = { uHp: arr(MAXH, () => new THREE.Vector4()), uHc: arr(MAXH, () => new THREE.Vector3()), uDust: val(1), uShaft: val(1), uJit: val(1) };
    // light in the air: moon shafts and torch beam are tested against the real shadow maps
    const vol = n => pass(HEAD + POS.replace('uniform sampler2D tS,tD,tB,tV;', 'uniform sampler2D tD;') + `uniform vec4 uHp[${MAXH}];uniform vec3 uHc[${MAXH}];uniform float uDust,uShaft,uJit;
      void main(){float z=texture2D(tD,u).x;vec3 W=wpos(u,z),r=W-uEye;float D=length(r);vec3 v=r/D;D=min(D,34.);float j=fract(ign(gl_FragCoord.xy)+fract(uTime*7.31)*.618*uJit);vec3 s=vec3(0.);float mu=dot(v,uMoonDir),ph=.35+1.9*pow(max(mu,0.),5.);float pt=0.;
       ${n ? `for(int i=0;i<${n};i++){float a=(float(i)+j)/${n}.,x=a*a*D,dx=x-pt;pt=x;vec3 p=uEye+v*x;float dn=uDust*(.45+1.1*textureLod(uNoise,p.xz*.05+vec2(uTime*.006,p.y*.07-uTime*.004),0.).r)*exp(-max(p.y-uFog.z,0.)*uFog.y*.8);
        if(uShaft>0.&&uMoonOn>.5){vec3 c=(uMoonMat*vec4(p,1.)).xyz;float l=1.;if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.)l=tapSh(uMoonMap,c.xy,c.z-.001);s+=uMoonCol*l*ph*uShaft*dn*dx;}
        if(uTCol.r>.001){vec3 l;float k=beam(p,l);if(k>.001){float h=1.;if(uTSh>.5){vec4 q=uTMat*vec4(p,1.);vec3 c=q.xyz/q.w;h=tapSh(uTMap,c.xy,c.z);}s+=uTCol*k*h*dn*dx*.30*smoothstep(.3,2.4,x);}}}` : `if(uTCol.r>.001){for(int i=0;i<4;i++){float x=(float(i)+j)/4.;x=x*x*min(D,16.);vec3 l;float k=beam(uEye+v*x,l);s+=uTCol*k*uDust*.06*x;}}`}
       for(int i=0;i<${MAXH};i++){vec4 h=uHp[i];if(h.w<=0.)continue;vec3 o=h.xyz-uEye;float b=dot(o,v),q=max(length(o-v*b),.07);float a=(atan((D-b)/q)+atan(b/q))/q;s+=uHc[i]*a*h.w*uDust*exp(-max(b,0.)*.03)*smoothstep(7.,.4,q);}
       gl_FragColor=vec4(min(s,vec3(12.)),lin(z));}`, { ...U, ...P, ...this.halo });
    this.vols = { 0: vol(0), 7: vol(7), 14: vol(14) };
    const blurU = { tx: val(null), px: val(new THREE.Vector2()) };
    this.volBlur = pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;void main(){vec4 c=texture2D(tx,u);vec4 s=vec4(0.);for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec4 q=texture2D(tx,u+(vec2(x,y)+.5)*px);float w=exp(-abs(q.a-c.a)*3./(.5+c.a*.25));s+=vec4(q.rgb,1.)*w;}gl_FragColor=vec4(s.rgb/max(s.a,1e-4),c.a);}`, blurU);
    this.down = pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(tx,u+o*px).rgb,vec3(24.));}
      void main(){vec3 c=s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*2.2,l);}gl_FragColor=vec4(c,1.);}`, { ...blurU, th: val(0) });
    this.up = pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;vec3 s(float x,float y){return texture2D(tx,u+vec2(x,y)*px).rgb;}void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.*.85,1.);}`, blurU, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

    this.eyes = pass(POS + `uniform sampler2D uNoise;uniform float uTime,uSat,uExp,uBloom,uFear,uBeat,uHide,uFade,uRings,uAsp,uVol,uPulN;uniform vec3 uLift,uGain,uFlash;uniform vec4 uPul[${MAXP}],uPuB[${MAXP}];
      vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 c=u-.5;float r=dot(c,c);vec2 ca=c*r*(.004+.03*uFear);vec3 a=texture2D(tS,u).rgb;a.r=mix(a.r,texture2D(tS,u+ca).r,step(.0005,uFear+.4));a.b=mix(a.b,texture2D(tS,u-ca).b,step(.0005,uFear+.4));
       if(uVol>.5)a+=texture2D(tV,u).rgb;a+=texture2D(tB,u).rgb*uBloom;
       if(uPulN>.5&&uRings>0.){float z=texture2D(tD,u).x;if(z<.99999){vec3 W=wpos(u,z);vec3 n=normalize(cross(dFdx(W),dFdy(W)));float up=smoothstep(.35,.9,abs(n.y))*.9+.1;vec3 g=vec3(0.);
        for(int i=0;i<${MAXP};i++){vec4 p=uPul[i];if(p.w<=0.)continue;vec4 q=uPuB[i];float d=distance(W,p.xyz),w=.045+.02*p.w;float e=(d-p.w)/w;if(abs(e)>4.)continue;float k=exp(-e*e)+.35*exp(-pow((d-p.w*.86)/w,2.));k*=q.x*pow(max(1.-p.w/q.y,0.),.7);vec3 h=q.z<.5?vec3(.50,.78,.95):q.z<1.5?vec3(1.7,.16,.14):q.z<2.5?vec3(1.5,.30,.38):vec3(.55,.62,.60);g+=h*k;}
        a+=g*up*uRings*.36;}}
       a*=uExp;a=film(a);float l=dot(a,vec3(.2126,.7152,.0722));a=mix(vec3(l),a,uSat*(1.-.5*uFear));a+=uLift*(1.-l)*(1.-l);a*=mix(vec3(1.),uGain,smoothstep(.05,.8,l));a=mix(a,a*a*(3.-2.*a),.18);
       a*=1.-r*(.55+1.5*uFear+.7*uBeat);a+=vec3(.35,.02,.03)*uBeat*smoothstep(.12,.5,r)*(.25+l);
       if(uHide>0.){float m=1.;if(uHide<1.5){float y=(u.y+.02*sin(uTime*.7))*7.;float f=abs(fract(y)-.5);m=smoothstep(.36,.30,f)*smoothstep(.40,.36,abs(c.x*uAsp)/max(uAsp,.75));m=mix(.012,1.,m);}else if(uHide<2.5){float w=.10+.09*u.y+.012*sin(u.y*9.+uTime*.6);m=smoothstep(w+.03,w-.02,abs(c.x*uAsp+.02*sin(u.y*5.)));m=mix(.015,1.,m);}else{float d=length(vec2(c.x*uAsp,c.y+.02*sin(uTime*.8)))-.30;d+=.02*texture2D(uNoise,u*2.).r;m=mix(.012,1.,smoothstep(.02,-.05,d));}a*=m;}
       a+=uFlash;a*=uFade;a=pow(max(a,0.),vec3(1./2.2));float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5453);a+=(g-.5)*(.020+.03*uFear);gl_FragColor=vec4(a,1.);}`, { ...P, uTime: U.uTime, uNoise: U.uNoise });

    this.sense = pass(POS + `uniform sampler2D uNoise;uniform float uTime,uFade,uAsp,uBlind,uShake,uEdgeW,uFear,uBloom;uniform vec3 uInk,uBone,uOwn,uHot,uFlash;uniform vec4 uPul[${MAXP}],uPuB[${MAXP}];
      void main(){vec2 v=u;v+=vec2(sin(u.y*40.+uTime*50.),cos(u.x*34.+uTime*43.))*.0022*uShake;vec4 g=texture2D(tS,v);float z=texture2D(tD,v).x,lz=lin(z);vec3 W=wpos(v,z);float D=distance(W,uEye);bool sky=z>.99999;
       vec2 e=uPx*uEdgeW;vec4 a=texture2D(tS,v+vec2(e.x,0.)),b=texture2D(tS,v-vec2(e.x,0.)),c=texture2D(tS,v+vec2(0.,e.y)),d=texture2D(tS,v-vec2(0.,e.y));
       float za=lin(texture2D(tD,v+vec2(e.x,0.)).x),zb=lin(texture2D(tD,v-vec2(e.x,0.)).x),zc=lin(texture2D(tD,v+vec2(0.,e.y)).x),zd=lin(texture2D(tD,v-vec2(0.,e.y)).x);
       vec3 n=normalize(g.xyz+1e-5);float E=clamp((4.-dot(n,a.xyz)-dot(n,b.xyz)-dot(n,c.xyz)-dot(n,d.xyz))*.55,0.,1.);E=max(E,smoothstep(.018,.09,max(abs(za+zb-2.*lz),abs(zc+zd-2.*lz))/lz));
       vec3 L=vec3(0.);float wave=0.,F=0.;
       if(!sky)for(int i=0;i<${MAXP};i++){vec4 p=uPul[i];if(p.w<=0.)continue;vec4 q=uPuB[i];float r=distance(W,p.xyz),be=p.w-r;if(be<-.6)continue;float at=q.x*(1.-smoothstep(.5,1.,r/q.y));float tr=be>0.?exp(-be*.26):0.,fr=exp(-be*be*5.);vec3 k=q.z>1.5&&q.z<2.5?uOwn:mix(uBone,uHot,q.z<.5?0.:.5);L+=k*at*(tr*.75+fr*.9);wave+=at*cos(be*9.5)*exp(-abs(be)*.55);F+=at*fr;}
       float gr=texture2D(uNoise,W.xz*.35+W.y*.21).b;float touch=exp(-D*D*.055);
       vec3 o=uInk;
       float rip=smoothstep(.15,.55,wave)+.5*smoothstep(.75,.0,abs(wave-.05)*9.)*step(.02,F+length(L)*.4);
       float con=1.-smoothstep(.0,.09,abs(fract(W.y*3.2+gr*.15)-.5)*2.*.5);
       if(!sky){o+=uOwn*E*(.085+.42*touch)*exp(-D*.035);o+=uOwn*.012*touch*(.4+gr);
        float Lm=min(length(L),2.5);vec3 Lc=L/(1.+Lm*.35);o+=Lc*(E*1.3+.030+.30*rip+.10*con*(1.-abs(n.y))+.07*smoothstep(.6,.9,gr));}
       float m=g.a;if(m<-1.2){vec3 V=normalize(uEye-W);float rim=pow(1.-abs(dot(n,V)),1.7);o=mix(o,uOwn*(rim*1.0+E*.7+.045),.96);}
       else if(m>1.01){m-=1.;vec3 V=normalize(uEye-W);float rim=pow(1.-abs(dot(n,V)),1.2),ln=.5+.5*sin(W.y*70.-uTime*16.+gr*4.);o=mix(o,uHot*(.35+1.25*rim+.35*ln*rim+E*.8),clamp(m*1.6,0.,1.));}
       else if(m>.02){o+=uBone*m*.16*smoothstep(.45,.62,texture2D(uNoise,W.xz*.5+uTime*.12).g);}
       o+=texture2D(tB,v).rgb*uBloom;
       vec2 q=v-.5;o*=1.-dot(q,q)*(.75+uFear);if(uBlind>0.){float s=fract(sin(dot(floor(gl_FragCoord.xy*.5)+fract(uTime)*77.,vec2(12.9898,78.233)))*43758.5453);o=mix(o,uBone*(.35+.55*s),uBlind*(.45+.35*smoothstep(.0,.6,length(q))));}
       o+=uFlash;o*=uFade;o=o/(1.+max(o-.7,0.)*.55);o=pow(max(o,0.),vec3(1./2.2));float gn=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(o+(gn-.5)*.03,1.);}`, { ...P, uTime: U.uTime, uNoise: U.uNoise });
    // the same line drawing without colour finishing, so bloom can pick up the bright parts
    this.senseMask = pass(`varying vec2 u;uniform sampler2D tS;uniform vec3 uHot;void main(){float m=texture2D(tS,u).a;gl_FragColor=vec4(m>1.01&&m<2.5?uHot*(m-1.)*1.3:vec3(0.),1.);}`, P);
    this.fxaa = pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;float Y(vec3 c){return dot(c,vec3(.299,.587,.114));}
      void main(){vec3 m=texture2D(tx,u).rgb;float a=Y(texture2D(tx,u+vec2(-1,-1)*px).rgb),b=Y(texture2D(tx,u+vec2(1,-1)*px).rgb),c=Y(texture2D(tx,u+vec2(-1,1)*px).rgb),d=Y(texture2D(tx,u+px).rgb),k=Y(m);float lo=min(k,min(min(a,b),min(c,d))),hi=max(k,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.10)){gl_FragColor=vec4(m,1.);return;}
      vec2 g=vec2(-((a+b)-(c+d)),((a+c)-(b+d)));float q=max((a+b+c+d)*.03125,.0078125),s=1./(min(abs(g.x),abs(g.y))+q);g=clamp(g*s,-8.,8.)*px;vec3 A=.5*(texture2D(tx,u+g*(1./3.-.5)).rgb+texture2D(tx,u+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tx,u-g*.5).rgb+texture2D(tx,u+g*.5).rgb);float y=Y(B);gl_FragColor=vec4(y<lo||y>hi?A:B,1.);}`, blurU);
    this.blurU = blurU; this.w = 0;
  }
  resize(w, h, msaa) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (w === this.w && h === this.h && msaa === this.msaa) return; this.w = w; this.h = h; this.msaa = msaa; this.free();
    const half = { type: THREE.HalfFloatType, depthBuffer: false }, rt = (a, b, o = half) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), o);
    this.main = rt(w, h, { type: THREE.HalfFloatType, depthBuffer: true, samples: msaa }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.v1 = rt(w / 2, h / 2); this.v2 = rt(w / 2, h / 2); this.out = rt(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.mips = []; for (let i = 1; i <= 5; i++) this.mips.push(rt(w >> i, h >> i));
  }
  free() { this.main?.depthTexture?.dispose(); for (const t of [this.main, this.v1, this.v2, this.out, ...(this.mips || [])]) t?.dispose(); }
  go(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam, o) {
    const r = this.r, sense = o.sense; U.uMode.value = sense ? 1 : 0;
    r.setRenderTarget(this.main); r.setClearColor(0, sense ? 0 : 1); r.render(scene, cam);
    P.tS.value = this.main.texture; P.tD.value = this.main.depthTexture; P.uIP.value.copy(cam.projectionMatrixInverse); P.uCW.value.copy(cam.matrixWorld); P.uEye.value.setFromMatrixPosition(cam.matrixWorld); P.uPx.value.set(1 / this.w, 1 / this.h); P.uNF.value.set(cam.near, cam.far); P.uAsp.value = this.w / this.h; P.uEdgeW.value = Math.max(1, this.h / 800);
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const u = this.blurU;
    if (sense) this.go(this.senseMask, this.v2);
    P.uVol.value = !sense && o.vol >= 0 ? 1 : 0;
    if (P.uVol.value) { this.go(this.vols[o.vol] || this.vols[0], this.v1); u.tx.value = this.v1.texture; u.px.value.set(1 / this.v1.width, 1 / this.v1.height); this.go(this.volBlur, this.v2); P.tV.value = this.v2.texture; }
    let s = sense ? this.v2 : this.main; this.mips.forEach((m, i) => { u.tx.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); this.down.uniforms.th.value = i || sense ? 0 : o.th ?? 1; this.go(this.down, m); s = m; });
    r.autoClear = false; for (let i = this.mips.length - 1; i > 0; i--) { u.tx.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.go(this.up, this.mips[i - 1]); } r.autoClear = true;
    P.tB.value = this.mips[0].texture; this.go(sense ? this.sense : this.eyes, this.out);
    u.tx.value = this.out.texture; u.px.value.set(1 / this.w, 1 / this.h); this.go(this.fxaa, null); r.shadowMap.autoUpdate = auto;
  }
}
