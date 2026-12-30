// Shared night lighting: one moon with a shadow map, one torch with a shadow map, a few moving lights,
// lamp light that was baked into the map, height fog. Every material in the game uses this file.
import * as THREE from 'three';
import { LAYERS, TILE } from './tex.js';

export const MAXL = 5;   // moving lights without shadows (friends' torches, gadgets)
export const MAXP = 18;  // sound rings on screen at once
export const MAXH = 6;   // lamps that glow in the fog
export const MAXF = 7;   // soft shadows under characters

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const fill = (n, f) => Array.from({ length: n }, f);

export const U = {
  uTime: { value: 0 }, uMode: { value: 0 }, uNoise: { value: null }, uA: { value: null }, uB: { value: null },
  uLay: { value: fill(LAYERS, () => V4()) },
  uMoonDir: { value: V3(0, 1, 0) }, uMoonCol: { value: new THREE.Color(0) }, uMoonMap: { value: null }, uMoonMat: { value: new THREE.Matrix4() }, uMoonPx: { value: 1 / 2048 }, uMoonOn: { value: 0 },
  uSky: { value: new THREE.Color(0) }, uGnd: { value: new THREE.Color(0) }, uNear: { value: new THREE.Color(0) },
  uFog: { value: V4(.02, .1, 0, 0) }, uFogCol: { value: new THREE.Color(0) }, uFogTop: { value: new THREE.Color(0) },
  uTPos: { value: V3() }, uTDir: { value: V3(0, 0, -1) }, uTCol: { value: new THREE.Color(0) }, uTCone: { value: new THREE.Vector2(.79, .955) }, uTMap: { value: null }, uTMat: { value: new THREE.Matrix4() }, uTPx: { value: 1 / 1024 }, uTSh: { value: 0 },
  uLp: { value: fill(MAXL, () => V4(0, 0, 0, 0)) }, uLc: { value: fill(MAXL, () => V3()) }, uLd: { value: fill(MAXL, () => V4(0, -1, 0, -2)) }, uLb: { value: fill(MAXL, () => V4(-999, -999, 999, 999)) },
  uFlick: { value: 1 }, uFeet: { value: fill(MAXF, () => V4()) }, uWet: { value: 0 }, uWind: { value: 1 }, uPush: { value: V3(0, -99, 0) }, uSoft: { value: 1 },
};
for (let i = 0; i < LAYERS; i++) U.uLay.value[i].set(1 / TILE[i], 0, .8, 0);

// ---- GLSL shared by all surfaces -------------------------------------------------------------
export const HEAD = `
#include <packing>
precision highp sampler2DArray;
uniform float uTime,uMode,uMoonPx,uMoonOn,uTPx,uTSh,uFlick,uWet,uSoft;
uniform sampler2D uNoise,uMoonMap,uTMap;uniform sampler2DArray uA,uB;uniform vec4 uLay[${LAYERS}];
uniform vec3 uMoonDir,uMoonCol,uSky,uGnd,uNear,uFogCol,uFogTop,uTPos,uTDir,uTCol;uniform mat4 uMoonMat,uTMat;uniform vec2 uTCone;uniform vec4 uFog;
uniform vec4 uLp[${MAXL}],uLd[${MAXL}],uLb[${MAXL}],uFeet[${MAXF}];uniform vec3 uLc[${MAXL}];
float tapSh(sampler2D m,vec2 p,float z){return step(z,unpackRGBAToDepth(textureLod(m,p,0.)));}
float box4(sampler2D m,vec3 c,float px){vec2 p=c.xy/px-.5,f=fract(p),b=(floor(p)+.5)*px;return mix(mix(tapSh(m,b,c.z),tapSh(m,b+vec2(px,0.),c.z),f.x),mix(tapSh(m,b+vec2(0.,px),c.z),tapSh(m,b+px,c.z),f.x),f.y);}
float softSh(sampler2D m,vec3 c,float px){if(uSoft<.5)return box4(m,c,px);float o=px*1.1;return(box4(m,c+vec3(-o,-o*.4,0.),px)+box4(m,c+vec3(o*.4,-o,0.),px)+box4(m,c+vec3(o,o*.4,0.),px)+box4(m,c+vec3(-o*.4,o,0.),px))*.25;}
float moonSh(vec3 P,vec3 G){if(uMoonOn<.5)return 1.;vec3 c=(uMoonMat*vec4(P+G*.022,1.)).xyz;if(c.x<.002||c.x>.998||c.y<.002||c.y>.998)return 1.;return softSh(uMoonMap,vec3(c.xy,c.z-.00016),uMoonPx);}
float torchSh(vec3 P,vec3 G){if(uTSh<.5)return 1.;vec4 q=uTMat*vec4(P+G*.02,1.);if(q.w<=0.)return 1.;vec3 c=q.xyz/q.w;if(c.x<.002||c.x>.998||c.y<.002||c.y>.998)return 1.;return softSh(uTMap,vec3(c.xy,c.z-.0009),uTPx);}
vec3 gN,gV,gAl,gF0;float gRo,gA2;
// one light on one surface: soft diffuse plus a glossy highlight
vec3 lobe(vec3 L,vec3 c){float nl=dot(gN,L);if(nl<=0.)return vec3(0.);vec3 H=normalize(L+gV);float nh=max(dot(gN,H),0.),lh=max(dot(L,H),0.),d=nh*nh*(gA2-1.)+1.00001;float s=gA2/(d*d*max(.1,lh*lh)*(gRo*gRo*4.+2.));return c*nl*(gAl+gF0*min(s,24.));}
vec3 air(vec3 c,vec3 P){vec3 r=P-cameraPosition;float d=length(r),k=uFog.x*exp(-uFog.y*(cameraPosition.y-uFog.z)),t=uFog.y*r.y;float od=k*d*(abs(t)>1e-3?(1.-exp(-t))/t:1.);vec3 v=r/max(d,1e-3);vec3 f=mix(uFogCol,uFogTop,clamp(v.y*1.8+.25,0.,1.))+uMoonCol*pow(max(dot(v,uMoonDir),0.),7.)*.06*uFog.w;return mix(f,c,exp(-max(od,0.)));}
// torch beam: bright centre, a dimmer ring, slightly dirty lens
float beam(vec3 P,out vec3 l){l=uTPos-P;float d2=dot(l,l),d=sqrt(d2);l/=d;float c=dot(-l,uTDir);if(c<uTCone.x)return 0.;float k=smoothstep(uTCone.x,uTCone.x+.13,c);k=k*k*.34+pow(smoothstep(uTCone.x+.05,1.,c),2.6)*.95;k*=1.-.10*smoothstep(.014,.0,abs(c-uTCone.y+.05));return k/(1.75+.10*d+.040*d2)*smoothstep(30.,18.,d)*1.12;}
vec3 lit(vec3 P,vec3 N,vec3 G,vec3 al,float ro,float mt,float ao,vec3 bk,vec3 bd,float tr){
 gV=normalize(cameraPosition-P);gN=N;gRo=max(ro,.08);gA2=gRo*gRo;gA2*=gA2;gAl=al*(1.-mt);gF0=mix(vec3(.04),al,mt);
 if(G.y>.25)for(int i=0;i<${MAXF};i++){vec4 f=uFeet[i];if(f.w>0.){vec3 q=P-f.xyz;ao*=1.-.72*exp(-dot(q.xz,q.xz)/(f.w*f.w))*smoothstep(f.w*2.2,0.,abs(q.y))*smoothstep(.1,.8,G.y);}}
 vec3 c=(gAl+gF0*.35)*mix(uGnd,uSky,N.y*.5+.5)*ao;
 float cd=distance(P,cameraPosition);c+=gAl*uNear*ao*(.35+.65*max(dot(N,gV),0.))/(1.+cd*cd*.09);
 if(bk.r+bk.g+bk.b>.0005){float w=clamp(dot(N,bd),0.,1.),w0=max(dot(G,bd),.22);c+=gAl*bk*(.34+.66*min(w/w0,1.7))*mix(ao,1.,.35);c+=lobe(bd,bk)*.55*step(.01,gF0.r)*max(w,.0)*(1.-gRo);}
 if(uMoonCol.r+uMoonCol.g>.001){float nl=dot(N,uMoonDir);if(nl>0.||tr>0.){float s=moonSh(P,G);if(s>0.){c+=lobe(uMoonDir,uMoonCol*s);if(tr>0.)c+=gAl*uMoonCol*s*tr*(max(-nl,0.)*.6+.12+pow(max(dot(-gV,uMoonDir),0.),4.)*.9);}}}
 if(uTCol.r>.001){vec3 l;float k=beam(P,l);if(k>.0004){float s=torchSh(P,G);if(s>0.){c+=lobe(l,uTCol*k*s);if(tr>0.)c+=gAl*uTCol*k*s*tr*(.12+max(-dot(N,l),0.)*.4);}}}
 for(int i=0;i<${MAXL};i++){vec4 p=uLp[i];if(p.w<=0.)continue;vec3 l=p.xyz-P;float d2=dot(l,l),r2=p.w*p.w;if(d2>r2)continue;vec4 b=uLb[i];if(P.x<b.x||P.z<b.y||P.x>b.z||P.z>b.w)continue;float d=sqrt(d2);l/=d;float k=1.-d2/r2;k=k*k/(.45+.3*d2);vec4 q=uLd[i];if(q.w>-1.)k*=smoothstep(q.w,mix(q.w,1.,.55),dot(-l,q.xyz));if(k>.0005)c+=lobe(l,uLc[i]*k)+gAl*uLc[i]*k*tr*.3;}
 return c;}
`;

const SURF_V = `
attribute vec3 aCol;attribute vec4 aMat;attribute vec4 aLit;attribute vec3 aDir;
#ifdef GROUND
attribute vec3 aWgt;varying vec3 vWg;
#endif
varying vec3 vP,vN,vC,vB,vBn,vLd;varying vec2 vT;varying vec4 vLt;varying vec3 vM;flat varying float vLy;
void main(){vec3 p=position,n=normal;vB=position;vBn=normal;
#ifdef USE_INSTANCING
 p=(instanceMatrix*vec4(p,1.)).xyz;n=mat3(instanceMatrix)*n;vB*=length(instanceMatrix[1].xyz);
#endif
#ifdef GROUND
 vWg=aWgt;
#endif
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=aCol;vT=uv;vLt=aLit;vLd=aDir;vLy=aMat.x;vM=aMat.yzw;gl_Position=projectionMatrix*viewMatrix*w;}`;

const SURF_F = HEAD + `
uniform vec3 uProbe,uProbeDir,uTint;uniform float uHasProbe,uGlow,uMotion;
#ifdef GROUND
varying vec3 vWg;uniform vec3 uGl;
#endif
varying vec3 vP,vN,vC,vB,vBn,vLd;varying vec2 vT;varying vec4 vLt;varying vec3 vM;flat varying float vLy;
mat3 tbn(vec3 N,vec3 a,vec3 b,vec2 s,vec2 t){vec3 q=cross(b,N),r=cross(N,a),T=q*s.x+r*t.x,B=q*s.y+r*t.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));return mat3(T*m,B*m,N);}
vec3 un(vec2 e){vec2 n=e*2.-1.;return vec3(n,sqrt(max(.04,1.-dot(n,n))));}
void main(){vec3 G=normalize(vN);
#ifdef TWO
 if(!gl_FrontFacing)G=-G;
#endif
 if(uMode>.5){gl_FragColor=vec4(G,uMotion);return;}
 vec3 dx=dFdx(vP),dy=dFdy(vP),N;vec4 A,B;int ly=int(mod(vLy,32.)+.5);vec4 lp=uLay[ly];
#ifdef GROUND
 vec3 w=vWg;vec2 t=vP.xz;vec2 tx=dFdx(t),ty=dFdy(t);vec4 a[3],b[3];float mx=0.;
 for(int i=0;i<3;i++){float l=i==0?uGl.x:i==1?uGl.y:uGl.z;a[i]=vec4(0.);b[i]=vec4(.5,.5,1.,1.);if(w[i]>.02){float k=uLay[int(l)].x;a[i]=textureGrad(uA,vec3(t*k,l),tx*k,ty*k);b[i]=textureGrad(uB,vec3(t*k,l),tx*k,ty*k);w[i]*=.35+a[i].a;}else w[i]=0.;mx=max(mx,w[i]);}
 w=max(w-mx+.16,0.);w/=w.x+w.y+w.z;A=a[0]*w.x+a[1]*w.y+a[2]*w.z;B=b[0]*w.x+b[1]*w.y+b[2]*w.z;N=normalize(tbn(G,dx,dy,tx,ty)*un(B.xy));lp=vec4(1.,0.,1.,0.);
#else
 if(vLy<31.5){vec2 t=vT*lp.x,tx=dFdx(t),ty=dFdy(t);A=textureGrad(uA,vec3(t,float(ly)),tx,ty);B=textureGrad(uB,vec3(t,float(ly)),tx,ty);N=normalize(tbn(G,dx,dy,tx,ty)*un(B.xy));}
 else{vec3 w=pow(abs(normalize(vBn)),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vB*lp.x,qx=dFdx(q),qy=dFdy(q);A=B=vec4(0.);N=vec3(0.);float f=float(ly),s=0.;
  if(w.x>.06){vec4 b=textureGrad(uB,vec3(q.zy,f),qx.zy,qy.zy);A+=w.x*textureGrad(uA,vec3(q.zy,f),qx.zy,qy.zy);B+=w.x*b;N+=w.x*(tbn(G,dx,dy,qx.zy,qy.zy)*un(b.xy));s+=w.x;}
  if(w.y>.06){vec4 b=textureGrad(uB,vec3(q.xz,f),qx.xz,qy.xz);A+=w.y*textureGrad(uA,vec3(q.xz,f),qx.xz,qy.xz);B+=w.y*b;N+=w.y*(tbn(G,dx,dy,qx.xz,qy.xz)*un(b.xy));s+=w.y;}
  if(w.z>.06){vec4 b=textureGrad(uB,vec3(q.xy,f),qx.xy,qy.xy);A+=w.z*textureGrad(uA,vec3(q.xy,f),qx.xy,qy.xy);B+=w.z*b;N+=w.z*(tbn(G,dx,dy,qx.xy,qy.xy)*un(b.xy));s+=w.z;}
  A/=s;B/=s;N=normalize(N);}
#endif
 vec4 mv=texture2D(uNoise,vP.xz*.046875+vP.y*.031);vec3 al=A.rgb*A.rgb*vC*uTint*(.78+.44*mv.r);float ro=B.z,ao=B.a*vM.x;
 // damp and puddles
 if(uWet>0.){float q=uWet*smoothstep(.45,.7,mv.g+.25*(1.-A.a)-.12)*smoothstep(.6,.95,G.y);al*=1.-.4*q;ro=mix(ro,.30,q*.85);N=normalize(mix(N,G,q*.8));}
 float mt=lp.y*(1.-smoothstep(.42,.58,A.a));
 vec3 bk=vLt.rgb*mix(1.,uFlick,vLt.a),bd=vLd;if(uHasProbe>.5){bk=uProbe;bd=uProbeDir;}
 vec3 c=lit(vP,N,G,al,ro,mt,ao,bk,length(bd)>.01?normalize(bd):G,0.);
 float e=vM.y;c+=vC*uTint*(e<0.?-e*uFlick:e)*uGlow;
 gl_FragColor=vec4(air(c,vP),1.);}`;

const own = () => ({ uProbe: { value: V3() }, uProbeDir: { value: V3(0, 1, 0) }, uHasProbe: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 1 }, uMotion: { value: 0 } });
// The main surface material. opts: ground (three blended layers), two (two-sided)
export function surfaceMaterial(o = {}) {
  const defines = {}; if (o.ground) defines.GROUND = 1; if (o.two) defines.TWO = 1;
  return new THREE.ShaderMaterial({ defines, uniforms: { ...U, ...own(), uGl: { value: V3(...(o.ground || [0, 1, 2])) } }, vertexShader: SURF_V, fragmentShader: SURF_F, side: o.two ? THREE.DoubleSide : THREE.FrontSide });
}

// ---- leaves, ferns, grass --------------------------------------------------------------------
const SWAY = `
uniform float uTime,uWind;uniform vec3 uPush;uniform sampler2D uNoise;
vec3 sway(vec3 o,vec3 p,float k){float g=textureLod(uNoise,o.xz*.012-uTime*vec2(.03,.017),0.).r-.4;float a=(sin(uTime*1.3+o.x*.5+o.z*.4)*.3+g*2.2)*uWind;vec3 s=vec3(a,-abs(a)*.15,cos(uTime*.9+o.z*.6)*.3*uWind)*k*k;s+=vec3(sin(uTime*4.1+p.y*3.+o.x),0.,cos(uTime*3.3+p.x*4.+o.z))*.02*uWind*k;vec2 d=o.xz-uPush.xz;float q=length(d);s.xz+=d/max(q,.05)*smoothstep(.95,.1,q)*smoothstep(1.4,.2,abs(o.y-uPush.y))*.45*k;return s;}`;
export function foliageMaterial(atlas, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...own(), uAtlas: { value: atlas || null } }, side: THREE.DoubleSide, defines: { ...(atlas ? { CARD: 1 } : {}), ...(o.own ? { OWNLIT: 1 } : {}) },
    vertexShader: SWAY + `attribute vec3 aCol;attribute vec2 aSw;
    #ifdef OWNLIT
    attribute vec4 aLit;varying vec4 vLt;
    #endif
    varying vec3 vP,vN,vC;varying vec2 vT;varying float vA;
    void main(){vec3 p=position,n=normal;vec3 o=vec3(0.);
    #ifdef USE_INSTANCING
     p=(instanceMatrix*vec4(p,1.)).xyz;n=mat3(instanceMatrix)*n;o=instanceMatrix[3].xyz;
    #else
     o=p;
    #endif
    #ifdef OWNLIT
     vLt=aLit;
    #endif
     p+=sway(o,position,aSw.x*${(o.sway ?? 1).toFixed(2)});vA=aSw.y;vec4 t=textureLod(uNoise,o.xz*.05,0.);vC=aCol*(.7+.6*t.g);
     vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vT=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: HEAD + `uniform sampler2D uAtlas;uniform vec3 uTint;uniform float uMotion;varying vec3 vP,vN,vC;varying vec2 vT;varying float vA;
    #ifdef OWNLIT
    varying vec4 vLt;
    #endif
    void main(){vec3 al=vC*uTint;
    #ifdef CARD
     vec4 t=texture2D(uAtlas,vT);vec2 z=vT*vec2(textureSize(uAtlas,0));float lod=max(0.,.5*log2(max(dot(dFdx(z),dFdx(z)),dot(dFdy(z),dFdy(z)))));if(t.a*(1.+lod*.16)<.42)discard;al*=t.rgb*t.rgb;
    #endif
     vec3 N=normalize(vN);if(uMode>.5){gl_FragColor=vec4(gl_FrontFacing?N:-N,uMotion);return;}
     vec3 bk=vec3(0.);
    #ifdef OWNLIT
     bk=vLt.rgb*mix(1.,uFlick,vLt.a);
    #endif
     vec3 c=lit(vP,N,vec3(0.,.3,0.),al,.62,0.,vA,bk,vec3(0.,1.,0.),.34);gl_FragColor=vec4(air(c,vP),1.);}`
  });
}
export function cardShadow(atlas) { return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: .45, side: THREE.DoubleSide }); }

// ---- sky -------------------------------------------------------------------------------------
export const SKY = { uTop: { value: new THREE.Color(0x02060f) }, uMid: { value: new THREE.Color(0x071425) }, uHor: { value: new THREE.Color(0x16283a) }, uDawn: { value: 0 }, uStars: { value: 1 }, uCloud: { value: .5 } };
export const SKYG = `uniform vec3 uTop,uMid,uHor;uniform float uDawn,uStars,uCloud;
float cden(vec2 p,float t){float d=textureLod(uNoise,p*.05+vec2(t*.0012,0.),0.).r*.55+textureLod(uNoise,p*.13+vec2(t*.002,.3),0.).r*.27+textureLod(uNoise,p*.36,0.).g*.18;return smoothstep(.60-uCloud*.18,.80-uCloud*.12,d);}
vec3 sky(vec3 v,float stars){float h=max(v.y,0.);vec3 c=mix(uHor,uMid,1.-exp(-h*5.));c=mix(c,uTop,1.-exp(-h*1.7));
 float az=max(dot(normalize(v.xz+1e-4),vec2(.8,.6)),0.);c+=uDawn*(vec3(1.1,.45,.28)*exp(-h*7.)*(.25+.75*az)+vec3(.30,.34,.52)*exp(-h*1.6)*.7);
 float m=max(dot(v,uMoonDir),0.);vec3 mc=uMoonCol*1.2;c+=mc*(pow(m,12.)*.05+pow(m,120.)*.16);
 vec2 p=v.xz/(h+.2)*2.6;float d=cden(p,uTime)*smoothstep(.02,.18,h);
 if(stars>.5&&h>.01){float k=uStars*(1.-d)*(1.-uDawn);for(int i=0;i<2;i++){vec3 s=v*(i==0?150.:270.),id=floor(s),f=fract(s)-.5;float r=fract(sin(dot(id,vec3(12.9898,78.233,37.719)))*43758.5453);vec3 o=(fract(r*vec3(17.3,31.7,59.1))-.5)*.5;float b=step(i==0?.9955:.993,r)*smoothstep(i==0?.2:.23,.02,length(f-o));c+=b*k*(.6+.4*sin(uTime*(2.+r*5.)+r*60.))*mix(vec3(1.,.84,.66),vec3(.7,.84,1.),fract(r*91.))*(i==0?1.8:.7)*smoothstep(.0,.2,h);}
  float a=acos(clamp(dot(v,uMoonDir),-1.,1.)),ms=.052;if(a<ms){vec3 x=normalize(cross(vec3(0.,1.,0.),uMoonDir)),y=cross(uMoonDir,x);vec2 e=vec2(dot(v,x),dot(v,y))/ms;float z=sqrt(max(0.,1.-dot(e,e)));float mr=textureLod(uNoise,e*.16+.31,0.).r*.6+textureLod(uNoise,e*.5+.1,0.).g*.4;c=mix(c,vec3(1.,.95,.84)*mix(.55,1.15,smoothstep(.36,.62,mr))*(.7+.3*z)*2.2,smoothstep(1.,.96,length(e))*(1.-d*.75)*(1.-uDawn*.6));}}
 vec3 cc=mix(uHor,uMid,.4)*.7+mc*(.05+pow(m,8.)*.45)*(1.-d*.45)+uDawn*vec3(.75,.38,.32)*(.2+.8*az);return mix(c,cc,d*.85);}`;
export function skyMesh() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    uniforms: { ...U, ...SKY }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: HEAD + SKYG + 'varying vec3 d;void main(){if(uMode>.5){gl_FragColor=vec4(0.);return;}gl_FragColor=vec4(sky(normalize(d),1.),1.);}'
  }));
  m.frustumCulled = false; m.renderOrder = 90; return m;
}

// ---- water: moving normals, sky reflection, moon and lamp glitter, foam at the edge ------------
export function waterMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...SKY, uDeep: { value: new THREE.Color(o.deep ?? 0x050d10) }, uEdge: { value: new THREE.Color(o.edge ?? 0x1a2420) }, uFlow: { value: new THREE.Vector2(...(o.flow || [0, .05])) }, uGlowC: { value: new THREE.Color(o.glow ?? 0) } },
    transparent: true, depthWrite: true,
    vertexShader: 'attribute float aDep;attribute vec2 aFlow;varying vec3 vP;varying float vD;varying vec2 vF;void main(){vD=aDep;vF=aFlow;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: HEAD + SKYG + `uniform vec3 uDeep,uEdge,uGlowC;varying vec3 vP;varying float vD;varying vec2 vF;
    float hg(vec2 p,float t){return texture2D(uNoise,p*.16-vF*t*.10).r*.5+texture2D(uNoise,p*.42-vF*t*.19+t*.006).g*.32+texture2D(uNoise,p*1.2-vF*t*.36-t*.011).g*.18;}
    void main(){if(uMode>.5){float w=hg(vP.xz*1.6,uTime*3.);gl_FragColor=vec4(normalize(vec3((w-.5)*2.4,1.,(hg(vP.zx*1.7,uTime*2.6)-.5)*2.4)),.18);return;}
     float t=uTime,e=.05,h=hg(vP.xz,t),k=1.1;vec3 N=normalize(vec3((h-hg(vP.xz+vec2(e,0.),t))/e*k*.55,1.,(h-hg(vP.xz+vec2(0.,e),t))/e*k*.55));vec3 V=normalize(cameraPosition-vP);
     float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 r=reflect(-V,N);r.y=abs(r.y);vec3 rf=${o.cave ? 'mix(uFogCol,uFogTop,.4)' : 'sky(normalize(r),0.)*1.15'};
     vec3 body=mix(uEdge,uDeep,smoothstep(.0,.55,vD))*(uSky*1.5+uMoonCol*max(uMoonDir.y,0.)*.35*moonSh(vP,vec3(0.,1.,0.)));body+=uGlowC*(.5+.9*smoothstep(.45,.75,texture2D(uNoise,vP.xz*.09+t*.004).r))*smoothstep(.1,.7,vD);
     vec3 c=mix(body,rf,f);gN=N;gV=V;gRo=.14;gA2=.0004;gAl=vec3(.004);gF0=vec3(.05);if(uMoonCol.r>.001)c+=lobe(uMoonDir,uMoonCol*moonSh(vP,vec3(0.,1.,0.)));
     vec3 l;float b=beam(vP,l);if(b>0.){gAl=mix(uEdge,uDeep,smoothstep(.0,.6,vD));c+=lobe(l,uTCol*b);}
     for(int i=0;i<${MAXL};i++){vec4 p=uLp[i];if(p.w<=0.)continue;vec3 q=p.xyz-vP;float d=length(q);if(d<p.w){float z=1.-d/p.w;c+=lobe(q/d,uLc[i]*z*z/(.5+.3*d*d));}}
     float fo=smoothstep(.13,.0,vD+(h-.5)*.16)*smoothstep(.42,.7,texture2D(uNoise,vP.xz*.8-vF*t*.25).g)${o.cave ? '*.12' : '*.6'};c+=fo*(uSky*3.+uMoonCol*.16);
     gl_FragColor=vec4(air(c,vP),smoothstep(.0,.05,vD)*mix(.72,1.,max(f,smoothstep(.05,.4,vD))));}`
  });
}

// ---- window glass ------------------------------------------------------------------------------
export function glassMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...SKY }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: HEAD + SKYG + 'varying vec3 vP,vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;float f=.05+.95*pow(1.-max(dot(N,V),0.),4.);vec3 c=mix(uSky*.5,uFogTop,.5)*f;gN=N;gV=V;gRo=.1;gA2=.0001;gAl=vec3(0.);gF0=vec3(.08);vec3 l;float b=beam(vP,l);if(b>0.)c+=lobe(l,uTCol*b*.5);float d=texture2D(uNoise,vP.xy*.7+vP.z*.6).g;gl_FragColor=vec4(c+uMoonCol*.012*d,f*.55+d*.05);}'
  });
}

// ---- pictures, signs and posters painted on a canvas -------------------------------------------
export function pictureMaterial(tex, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uPic: { value: tex }, uEm: { value: o.glow || 0 } }, side: o.two ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.cut, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 aLit;varying vec4 vLt;varying vec3 vP,vN;varying vec2 vT;void main(){vLt=aLit;vT=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: HEAD + 'uniform sampler2D uPic;uniform float uEm;varying vec4 vLt;varying vec3 vP,vN;varying vec2 vT;void main(){vec4 t=texture2D(uPic,vT);' + (o.cut ? 'if(t.a<.03)discard;' : '') + 'vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;if(uMode>.5){' + (o.cut ? 'discard;' : 'gl_FragColor=vec4(N,0.);return;') + '}vec3 al=t.rgb*t.rgb;vec3 c=lit(vP,N,N,al,.6,0.,1.,vLt.rgb*mix(1.,uFlick,vLt.a),N,0.)+al*uEm;gl_FragColor=vec4(air(c,vP),t.a);}'
  });
}
