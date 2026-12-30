/* Eat The Earth - graphics
   Renderer, Unity-style lit shaders (colour + bump + gloss maps, soft shadows, sky reflections),
   the candy sky that fades to space, and the final glow / colour pass. */
const GFX = (function () {
'use strict';
const T3 = THREE, L = CakeTextures.LAYERS;
const lin = hex => { const c = new T3.Color(hex); return new T3.Vector3(c.r, c.g, c.b); };   // three converts sRGB hex to linear

/* ---------- uniforms shared by every material ---------- */
const U = {
  uTex: { value: null }, uEnv: { value: null }, uMap: { value: null },
  uSunDir: { value: new T3.Vector3(0.52, 0.70, 0.42).normalize() }, uSunCol: { value: new T3.Vector3(1.72, 1.52, 1.26) },
  uSkyA: { value: new T3.Vector3(0.40, 0.50, 0.68) }, uGndA: { value: new T3.Vector3(0.27, 0.21, 0.20) },
  uFogCol: { value: lin('#cfe6ff') }, uFogSun: { value: lin('#ffe3c2') }, uFogK: { value: 0.004 },
  uH: { value: 1 }, uTime: { value: 0 }, uAir: { value: 1 }, uEnvI: { value: 1 },
  uToPl: { value: new T3.Matrix3() }, uPl: { value: new T3.Vector3() }, uDet: { value: new T3.Vector3(1, 0.5, 0) },
  uFrost: { value: 0.24 }, uFeet: { value: new T3.Vector4(0, 0, 0, 1) }, uHalo: { value: 1 }, uRush: { value: 0 }, uLamp: { value: 0 }, uCut: { value: new T3.Vector4(0, 0, 0, 0) }, uInside: { value: 0 }, uInsideCol: { value: new T3.Vector3(.3, .15, .08) }
};

/* ---------- the cake layers, from the frosting down to the lava-cake core ---------- */
const LAYERS = [
  /* name, bottom depth, light colour, dark colour, texture, gloss 0-1, bump, softness, glow */
  ['Frosting',            0.55, '#ffffff', '#ffffff', L.frost,  0.55, 0.8, 0.5, 0],
  ['Vanilla sponge',      1.9,  '#ffdf95', '#eeb65c', L.sponge, 0.10, 1.0, 0.35, 0],
  ['Strawberry jam',      2.35, '#ff3b57', '#c4102e', L.glaze,  0.95, 0.7, 0.9, 0.04],
  ['Vanilla sponge',      4.3,  '#ffdf95', '#eeb65c', L.sponge, 0.10, 1.0, 0.35, 0],
  ['Whipped cream',       5.1,  '#fffaf0', '#f3e2cc', L.cream,  0.55, 0.7, 0.8, 0],
  ['Chocolate sponge',    9.5,  '#93583a', '#5c3220', L.sponge, 0.12, 1.0, 0.2, 0],
  ['Runny caramel',       11.2, '#ffb52e', '#d97a0c', L.glaze,  0.96, 0.6, 0.9, 0.03],
  ['Chocolate sponge',    20,   '#93583a', '#5c3220', L.sponge, 0.12, 1.0, 0.2, 0],
  ['Mint cream',          23.5, '#c9fbe0', '#8fe6bd', L.cream,  0.55, 0.7, 0.8, 0],
  ['Red velvet',          44,   '#d43a50', '#96202f', L.sponge, 0.12, 1.0, 0.3, 0],
  ['Cream cheese',        51,   '#fffaf0', '#f6e6d2', L.cream,  0.55, 0.7, 0.8, 0],
  ['Red velvet',          88,   '#d43a50', '#96202f', L.sponge, 0.12, 1.0, 0.3, 0],
  ['Blueberry jelly',     100,  '#5b57e8', '#2d1f9e', L.glaze,  0.96, 0.7, 0.9, 0.05],
  ['Honey cake',          182,  '#ffc26a', '#dc8c38', L.sponge, 0.12, 1.0, 0.35, 0],
  ['Crunchy honeycomb',   212,  '#ffd152', '#e88a12', L.comb,   0.88, 1.0, 0.6, 0.04],
  ['Double fudge',        352,  '#6b3a22', '#3a1a0d', L.choc,   0.72, 0.9, 0.15, 0],
  ['Hot caramel mantle',  430,  '#ffa726', '#e8590c', L.glaze,  0.95, 0.7, 0.9, 0.35],
  ['Lava cake core',      9999, '#ff7a1a', '#5a1405', L.lava,   0.7,  1.0, 0.3, 2.6]
];
const NL = LAYERS.length;
const uB = { value: LAYERS.map(l => l[1]) };
const uMA = { value: LAYERS.map(l => { const c = lin(l[2]); return new T3.Vector4(c.x, c.y, c.z, l[4]); }) };
const uMB = { value: LAYERS.map(l => { const c = lin(l[3]); return new T3.Vector4(c.x, c.y, c.z, l[5]); }) };
const uMC = { value: LAYERS.map(l => new T3.Vector3(l[6], l[7], l[8])) };
const uPal = { value: ['#1c4aa8', '#2a7fd6', '#5cc7de', '#fff1dc', '#e3b77c', '#3c8a58', '#7db35a', '#bdb75c', '#eaaa5a', '#f3cd8c', '#66392a', '#fff8ee', '#cfe2f4'].map(lin) };
const uCandy = { value: ['#ff4d6d', '#ffd23f', '#3ec1ff', '#ffffff', '#ff8fd0', '#7ee081'].map(lin) };

/* ---------- GLSL shared by everything ---------- */
const LIB = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform samplerCube uEnv;
uniform vec3 uSunDir,uSunCol,uSkyA,uGndA,uFogCol,uFogSun; uniform float uFogK,uH,uTime,uAir,uEnvI,uRush,uLamp; uniform vec4 uFeet;
struct Surf{vec3 alb;vec3 n;float rough;float metal;float sss;float ao;vec3 emi;float f0;};
float sq(float x){return x*x;}
vec3 lightIt(Surf s,vec3 V,float sh,vec3 P){
  vec3 L=uSunDir,H=normalize(V+L); float ndl=dot(s.n,L),nl=max(ndl,0.),nv=max(dot(s.n,V),.03),nh=max(dot(s.n,H),0.),vh=max(dot(V,H),0.);
  float a=max(s.rough*s.rough,.015),a2=a*a,d=nh*nh*(a2-1.)+1.,k=a*.5;
  vec3 f0=mix(vec3(s.f0),s.alb,s.metal);
  vec3 F=f0+(max(vec3(1.-s.rough),f0)-f0)*pow(1.-vh,5.);
  vec3 spec=F*(a2/(d*d))*(.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)))*nl*sh;
  float w=max((ndl+.55)/1.55,0.); vec3 soft=mix(vec3(w*w),pow(vec3(w),2.4-1.5*s.alb),.6);
  vec3 dif=mix(vec3(nl),soft,s.sss*.85)*mix(sh,1.,.12*s.sss);
  float back=pow(max(dot(-V,L),0.),3.)*s.sss*.35*(.4+.6*sh);
  vec3 hemi=mix(uGndA,uSkyA,sq(s.n.y*.5+.5))+uSkyA*.10;
  vec3 aoC=mix(vec3(s.ao),pow(vec3(s.ao),1.35-.8*s.alb),.7);            // coloured bounce inside creases
  float ld=length(P-vec3(0.,uH*.8,0.))/uH, lamp=uLamp/(1.+ld*ld*.055); vec3 Lp=normalize(vec3(0.,uH*1.05,0.)+(cameraPosition-vec3(0.,uH,0.))*.45-P); float lpd=max(dot(s.n,Lp)*.75+.25,0.);
  vec3 col=s.alb*(1.-s.metal)*(uSunCol*(dif+back)*mix(1.,s.ao,.35)+hemi*mix(aoC,vec3(1.),.35*uLamp)+vec3(1.18,1.0,.80)*lamp*lpd*mix(1.,s.ao,.5));
  vec3 R=reflect(-V,s.n); vec3 env=textureLod(uEnv,R,s.rough*5.5).rgb*uEnvI;
  vec3 Fr=f0+(max(vec3(1.-s.rough),f0)-f0)*pow(1.-nv,5.);
  float so=clamp(sq(s.ao)+.12,0.,1.);
  return col+uSunCol*spec*mix(1.,s.ao,.5)+env*Fr*so+s.emi;
}
vec3 fogIt(vec3 c,vec3 P){
  vec3 d=P-cameraPosition; float D=length(d); d/=D; float f=1.-exp(-pow(D*uFogK,1.5));
  vec3 fc=mix(uFogCol,uFogSun,pow(max(dot(d,uSunDir),0.),5.)*.6); return mix(c,fc,f*uAir);
}`;

/* three's own shadow map, sampled our way */
const SHV = /* glsl */`
#include <shadowmap_pars_vertex>
varying vec3 vW;
void shadowV(vec4 worldPosition,vec3 wn){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(worldPosition+vec4(wn*directionalLightShadows[0].shadowNormalBias,0.));
  #endif
}`;
const SHF = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
float sunShadow(){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if(!receiveShadow) return 1.;
  vec4 c=vDirectionalShadowCoord[0]; vec3 q=c.xyz/c.w; float e=max(abs(q.x-.5),abs(q.y-.5));
  if(e>.5||q.z>1.) return 1.;
  #ifdef SOFT_SHADOW
  float s=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,c);
  #else
  vec2 t=1./directionalLightShadows[0].shadowMapSize; float z=q.z+directionalLightShadows[0].shadowBias; vec2 f=fract(q.xy/t-.5),b=(floor(q.xy/t-.5)+.5)*t; float s=0.;
  vec4 g=vec4(texture2DCompare(directionalShadowMap[0],b,z),texture2DCompare(directionalShadowMap[0],b+vec2(t.x,0.),z),texture2DCompare(directionalShadowMap[0],b+vec2(0.,t.y),z),texture2DCompare(directionalShadowMap[0],b+t,z));
  s=mix(mix(g.x,g.y,f.x),mix(g.z,g.w,f.x),f.y);
  #endif
  return mix(s,1.,smoothstep(.42,.5,e));
  #else
  return 1.;
  #endif
}`;

/* ---------- the planet's shader ---------- */
const cakeVert = /* glsl */`
attribute vec4 nor; attribute vec2 aux;
#ifdef CAP
attribute float den; varying float vDen;
#endif
uniform mat3 uToPl; uniform vec3 uPl;
varying vec3 vP,vN; varying vec3 vD;
${SHV}
void main(){
  vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vP=uToPl*wp.xyz+uPl; vN=nor.xyz; vD=vec3(aux,nor.w);
  #ifdef CAP
  vDen=den;
  #endif
  shadowV(wp,normalize(mat3(modelMatrix)*nor.xyz)); gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const cakeFrag = /* glsl */`
#define NL ${NL}
varying vec3 vP,vN,vD; varying vec3 vW;
uniform mat3 uToPl; uniform sampler2D uMap; uniform vec3 uDet; uniform float uFrost,uHalo;
uniform float uB[NL]; uniform vec4 uMA[NL],uMB[NL]; uniform vec3 uMC[NL]; uniform vec3 uPal[13]; uniform vec3 uCandy[6]; uniform vec4 uCut; uniform float uInside; uniform vec3 uInsideCol;
#ifdef CAP
varying float vDen;
#endif
${SHF}
${LIB}
vec3 gx,gy;
vec4 tap(vec2 u,float l,vec2 a,vec2 b){return textureGrad(uTex,vec3(u,l),a,b);}
/* three-sided projection: bump + height + gloss, skipping sides that don't matter */
void tri(float l,vec3 p,float k,vec3 w,inout vec3 dn,inout vec2 hg,float amt){
  vec3 q=p*k,a=gx*k,b=gy*k;
  if(w.x>.04){vec4 t=tap(q.zy,l,a.zy,b.zy);vec2 n=t.gb*2.-1.;dn+=vec3(0.,n.y,n.x)*w.x*amt;hg+=t.ra*w.x*amt;}
  if(w.y>.04){vec4 t=tap(q.xz,l,a.xz,b.xz);vec2 n=t.gb*2.-1.;dn+=vec3(n.x,0.,n.y)*w.y*amt;hg+=t.ra*w.y*amt;}
  if(w.z>.04){vec4 t=tap(q.xy,l,a.xy,b.xy);vec2 n=t.gb*2.-1.;dn+=vec3(n.x,n.y,0.)*w.z*amt;hg+=t.ra*w.z*amt;}
}
void tri2(float l,vec3 w,float k,out vec3 dn,out vec2 hg){
  dn=vec3(0.);hg=vec2(0.);
  if(uDet.z<.995)tri(l,vP,uDet.x*k,w,dn,hg,1.-uDet.z);
  if(uDet.z>.005)tri(l,vP,uDet.y*k,w,dn,hg,uDet.z);
}
vec4 soft(vec3 w,float k){vec2 u=w.x>w.y?(w.x>w.z?vP.zy:vP.xy):(w.y>w.z?vP.xz:vP.xy);return texture(uTex,vec3(u*k,${L.soft}.));}
void main(){
  float ce=9.;
  if(uCut.w>.01){                                     /* cutaway: never lose sight of the baby */
    vec3 a=cameraPosition-uCut.xyz; float L=length(a); a/=L; vec3 q=vW-uCut.xyz; float al=dot(q,a); ce=length(q-a*al)/(uH*uCut.w*max(1.-al/L,.001));
    #ifdef CAP
    if(vDen<-.035*uH||ce>1.) discard;               /* reaches a little past the edge so no gap shows */
    #else
    if(al>uH*-.29&&ce<1.) discard; if(al<uH*-.29) ce=ce<1.?ce:9.;
    #endif
  }
  #ifdef CAP
  else discard;
  #endif
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),w=abs(N);w*=w;w*=w;w*=w;w/=w.x+w.y+w.z;w=max(w-.04,0.);w/=w.x+w.y+w.z;
  gx=dFdx(vP);gy=dFdy(vP);
  float dist=length(cameraPosition-vW),r=length(vP); vec3 D=vP/r;
  vec4 nz=mix(soft(w,uDet.x*.23),soft(w,uDet.y*.23),uDet.z);
  float depth=max(vD.x,0.),fr=max(uFrost,dist*.022)*(.82+.42*nz.r);
  Surf s; s.metal=0.; s.emi=vec3(0.); s.f0=.04; vec3 dn; vec2 hg; float ao=clamp(vD.z,0.,1.);
  if(depth<fr){
    /* --- frosting: the real map of the Earth --- */
    vec2 uv=vec2(atan(-D.z,D.x)/6.2831853+.5,.5-asin(clamp(D.y,-1.,1.))/3.14159265),ux=dFdx(uv),uy=dFdy(uv);ux.x-=floor(ux.x+.5);uy.x-=floor(uy.x+.5);
    vec4 m=textureGrad(uMap,uv,ux,uy); float far=smoothstep(50.,150.,dist);
    float c=mix(vD.y,m.x,far),el=m.y,dry=clamp(m.z+(nz.g-.5)*.34,0.,1.),ice=m.w+(nz.b-.5)*.5;
    float up=dot(N,D),px=length(gx)+length(gy);
    float land=smoothstep(-.35-px*.3,.35+px*.3,c-.1);
    vec3 sea=mix(uPal[1],uPal[0],smoothstep(10.,95.,-c+(nz.r-.5)*30.)); sea=mix(uPal[2],sea,smoothstep(0.,15.,-c+(nz.g-.5)*7.));
    vec3 g=mix(uPal[5],uPal[6],smoothstep(.02,.30,dry)); g=mix(g,uPal[7],smoothstep(.36,.56,dry)); g=mix(g,uPal[8],smoothstep(.55,.72,dry)); g=mix(g,uPal[9],smoothstep(.76,1.,dry)*.75);
    float lay=${L.frost}.,rg=.42,bp=.66,ss=.42,k=1.; vec3 col=g; float spr=1.-smoothstep(.45,.7,dry);
    float hi=el+(nz.b-.5)*.10-(up-.8)*.12; float mt=smoothstep(.17,.23,hi);
    if(mt>.5&&ice<.5){lay=${L.choc}.;rg=.30;bp=.8;ss=.2;} col=mix(col,uPal[10],mt); spr*=1.-mt;
    float cap=smoothstep(.36,.42,hi+(up-.8)*.25); if(cap>.5){lay=${L.cream}.;rg=.5;bp=.7;ss=.8;} col=mix(col,uPal[11],cap);
    float ic=smoothstep(.44,.56,ice); if(ic>.5){lay=${L.rosette}.;rg=.42;bp=.75;ss=.8;k=.45;spr=0.;} col=mix(col,mix(uPal[12],uPal[11],nz.r),ic);
    float sand=(1.-smoothstep(2.6,5.2+nz.r*3.,c))*(1.-ic); col=mix(col,uPal[4],sand); if(sand>.6){lay=${L.cookie}.;rg=.7;bp=.9;ss=.3;} spr*=1.-sand;
    float bead=(1.-smoothstep(1.9,2.5+px*.4,c))*land; col=mix(col,uPal[3],bead); if(bead>.5){lay=${L.cream}.;rg=.42;bp=.6;ss=.85;}
    float line=(1.-smoothstep(1.6+px*.55,2.6+px*1.25,abs(c-.6)))*far; col=mix(col,uPal[3],line*.9);
    if(land<.5&&ic<.5){lay=${L.glaze}.;rg=.13;bp=.42;ss=.85;spr=0.;}
    col=mix(mix(sea,col,ic),col,land);
    tri2(lay,w,k,dn,hg);
    col*=.80+.42*hg.x;
    if(lay==${L.rosette}.||lay==${L.cream}.){col*=.86+.2*hg.x;}
    if(spr>.05){                                        /* sugar strands pressed into the icing */
      vec2 u2=w.x>w.y?(w.x>w.z?vP.zy:vP.xy):(w.y>w.z?vP.xz:vP.xy); vec2 a2=w.x>w.y?(w.x>w.z?gx.zy:gx.xy):(w.y>w.z?gx.xz:gx.xy),b2=w.x>w.y?(w.x>w.z?gy.zy:gy.xy):(w.y>w.z?gy.xz:gy.xy);
      float ks=(uDet.z<.5?uDet.x:uDet.y)*.62; vec4 q=textureGrad(uTex,vec3(u2*ks,${L.sprinkles}.),a2*ks,b2*ks);
      float fd=spr*smoothstep(.30,.12,px*ks*14.)*smoothstep(.62,.80,max(w.x,max(w.y,w.z))),mk=smoothstep(.55,.75,q.a)*fd;
      int ci=int(clamp(floor(q.r*255./40.),0.,5.)); col=mix(col,uCandy[ci],mk); rg=mix(rg,.22,mk); dn=mix(dn,vec3(0.),mk*.8); ao*=1.-.4*smoothstep(.08,.42,q.a)*(1.-smoothstep(.55,.75,q.a))*fd;
    }
    s.alb=col; s.rough=clamp(mix(rg*1.25,rg*.8,hg.y),.06,1.); s.sss=ss; N=normalize(N+dn*bp);
    s.f0=.045;
    s.alb=mix(s.alb*vec3(.86,.80,.74),s.alb,smoothstep(0.,1.,1.-depth/fr));     /* cut edge of the icing */
  }else{
    /* --- inside: layer after layer of cake --- */
    float dd=depth+(nz.g-.5)*.16*depth*smoothstep(0.,1.,depth); int id=1; for(int i=1;i<NL-1;i++){if(dd>uB[i])id=i+1;}
    vec4 A=uMA[id],B=uMB[id]; vec3 C=uMC[id];
    tri2(A.w,w,1.,dn,hg);
    float top=uB[id-1],bot=uB[id],e=max(fwidth(depth)*.8,.004*depth);
    float cav=smoothstep(.05,.58,hg.x);
    s.alb=mix(B.rgb,A.rgb,cav*(.72+.5*nz.r)); s.rough=clamp(mix(1.-B.w*.62,1.-B.w,hg.y),.07,.95); s.sss=C.y;
    ao=mix(.30,1.,ao)*mix(.72,1.,cav); s.emi=A.rgb*(C.z+.035*(1.-ao));
    if(id==NL-1){float g=hg.y; float pulse=.75+.25*sin(uTime*1.4+nz.r*9.); s.emi=(vec3(1.75,.40,.025)*g*g+vec3(.95,.10,.004)*g)*1.25*pulse+vec3(.10,.012,0.); s.alb=mix(vec3(.10,.03,.015),vec3(.30,.06,.01),g);}
    float ed=1.-smoothstep(0.,e*2.+.025*(bot-top),min(dd-top,bot-dd)); s.alb*=1.-.22*ed*(1.-step(.5,C.z));          /* thin dark seam between layers */
    N=normalize(N+dn*C.x*1.05);
  }
  s.n=normalize(N*uToPl); s.ao=ao*mix(.86,1.,nz.b);
  float q=dot(vW-uFeet.xyz,vW-uFeet.xyz)/(uFeet.w*uFeet.w); s.ao*=1.-.55*exp(-q*13.);
  vec3 col=lightIt(s,V,sunShadow(),vW);
  vec3 upW=D*uToPl; float rim=pow(1.-max(dot(upW,V),0.),3.2)*(1.-uAir)*uHalo; col=mix(col,vec3(.42,.72,1.25)*(max(dot(upW,uSunDir),0.)*1.1+.05),rim*.62*step(depth,40.));
  #ifdef CAP
  col=mix(col,s.alb*.62,.45); float rimc=1.-smoothstep(-.035*uH,.03*uH,vDen); col*=1.-.35*rimc;
  #endif
  #ifndef CAP
  if(ce>=1.&&ce<1.05&&uInside<.5){ float k=(ce-1.)/.05; col=vec3(1.,.93,.80)*(.62+.55*sin(k*3.14159))*(uSunCol*.42+.25); }
  #endif
  col=fogIt(col,vW); if(uInside>.002) col=mix(col,uInsideCol*.22,uInside*smoothstep(.42,.98,ce));
  gl_FragColor=vec4(col,1.);
}`;

/* ---------- shader for the baby, utensils, snacks: painted by vertex ---------- */
const objVert = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 color; attribute vec4 surf; attribute vec2 glow;
varying vec3 vC,vL,vNl,vNw,vR,vS2; varying vec4 vS; varying vec2 vG;
uniform float uTile;
${SHV}
void main(){
  vec3 objectNormal=normal; vec3 transformed=position; vL=position*uTile; vNl=normal; vC=color; vS=surf; vG=glow;
  #ifdef USE_INSTANCING_COLOR
  vC*=mix(vec3(1.),instanceColor,glow.y);
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat3 rot=mat3(modelMatrix);
  vec4 lp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  lp=instanceMatrix*lp; objectNormal=mat3(instanceMatrix)*objectNormal; rot=rot*mat3(instanceMatrix);
  #endif
  vec4 wp=modelMatrix*lp; vNw=normalize(mat3(modelMatrix)*objectNormal); vW=wp.xyz;
  vR=normalize(rot[0]); vS2=normalize(rot[1]);
  shadowV(wp,vNw); gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const objFrag = /* glsl */`
varying vec3 vC,vL,vNl,vNw,vR,vS2; varying vec4 vS; varying vec2 vG; varying vec3 vW;
uniform float uFade; uniform vec3 uFlash; uniform vec3 uCandy[6]; uniform vec4 uCut;
${SHF}
${LIB}
void main(){
  #ifdef FADE
  { ivec2 p=ivec2(gl_FragCoord.xy)&3; int b=(p.x^p.y)*4+p.y*0+p.x; float t=(float((b*7)%16)+.5)/16.; if(t>uFade) discard; }
  #endif
  if(uCut.w>.01){ vec3 a=cameraPosition-uCut.xyz; float L=length(a); a/=L; vec3 q=vW-uCut.xyz; float al=dot(q,a); if(al>uH*.8&&length(q-a*al)<uH*uCut.w*(1.-al/L)) discard; }
  vec3 N=normalize(vNw),V=normalize(cameraPosition-vW); if(!gl_FrontFacing)N=-N;
  float lay=floor(vS.x*255./16.+.5); vec3 base=vC; vec3 dn=vec3(0.); vec2 hg=vec2(.7,.5);
  if(vS.z>.02){ vec3 w=abs(normalize(vNl));w*=w;w*=w;w/=w.x+w.y+w.z;
    vec4 a=texture(uTex,vec3(vL.zy,lay)),b=texture(uTex,vec3(vL.xz,lay)),c=texture(uTex,vec3(vL.xy,lay)); vec2 na=a.gb*2.-1.,nb=b.gb*2.-1.,nc=c.gb*2.-1.;
    dn=vec3(0.,na.y,na.x)*w.x+vec3(nb.x,0.,nb.y)*w.y+vec3(nc.x,nc.y,0.)*w.z; hg=a.ra*w.x+b.ra*w.y+c.ra*w.z;
    vec3 X=vR,Y=vS2,Z=cross(X,Y); 
    if(lay==${L.sprinkles}.){ vec2 u=w.x>w.y?(w.x>w.z?vL.zy:vL.xy):(w.y>w.z?vL.xz:vL.xy); vec4 q=texture(uTex,vec3(u*1.5,lay)); float mk=smoothstep(.55,.75,q.a); base=mix(base,uCandy[int(clamp(floor(q.r*255./40.),0.,5.))],mk); dn=vec3(0.); hg=vec2(.75,.4); }
    N=normalize(N+(X*dn.x+Y*dn.y+Z*dn.z)*vS.z*1.1); }
  Surf s; float met=vG.x<.5?vG.x*2.:0.,em=vG.x>=.5?(vG.x-.5)*2.:0.;
  s.alb=base*mix(1.,.62+.62*hg.x,min(vS.z*1.4,1.)); s.n=N; s.rough=clamp(vS.y*mix(1.25,.8,hg.y),.05,1.); s.metal=met; s.sss=vS.w; s.ao=mix(1.,.55+.6*hg.x,vS.z*.6); s.emi=vC*em*4.+uFlash*(.25+.75*pow(1.-max(dot(N,V),0.),2.)); s.f0=.045;
  vec3 col=lightIt(s,V,sunShadow(),vW);
  gl_FragColor=vec4(fogIt(col,vW),1.);
}`;

function lightUniforms(extra) { return Object.assign(T3.UniformsUtils.clone(T3.UniformsLib.lights), U, extra || {}); }
function makeCakeMaterial(cap) {
  return new T3.ShaderMaterial({ uniforms: lightUniforms({ uB, uMA, uMB, uMC, uPal, uCandy }), vertexShader: cakeVert, fragmentShader: cakeFrag, lights: true, defines: cap ? { CAP: 1 } : {}, side: cap ? T3.DoubleSide : T3.FrontSide });
}
function makeObjMaterial(o) {
  o = o || {};
  const m = new T3.ShaderMaterial({ uniforms: lightUniforms({ uTile: { value: o.tile || 1.6 }, uFade: { value: 1 }, uFlash: { value: new T3.Vector3() }, uCandy }),
    vertexShader: objVert, fragmentShader: objFrag, lights: true, side: o.double ? T3.DoubleSide : T3.FrontSide, defines: o.fade ? { FADE: 1 } : {} });
  return m;
}

/* ---------- sky: candy blue near the ground, stars once you outgrow the air ---------- */
const skyFrag = /* glsl */`
varying vec3 vDir; uniform vec3 uSunDir,uSunCol,uFogCol,uFogSun,uC,uGnd; uniform float uAir,uTime,uPR,uStar,uIsEnv,uHalo,uInside; uniform vec3 uInsideCol;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 stars(vec3 d,float k,float th){vec3 p=d*k,i=floor(p),f=fract(p)-.5;float h=h13(i);vec3 o=(vec3(h13(i+7.),h13(i+13.),h13(i+29.))-.5)*.6;float r=length(f-o);float s=smoothstep(.12,.0,r)*step(th,h);float tw=.7+.3*sin(uTime*2.+h*90.);return mix(vec3(1.,.82,.62),vec3(.7,.85,1.),h13(i+3.))*s*s*tw*(h-th)/(1.-th)*3.4;}
void main(){
  vec3 d=normalize(vDir); float sd=max(dot(d,uSunDir),0.);
  float D=length(uC),dip=D>uPR?-sqrt(max(1.-(uPR/D)*(uPR/D),0.)):0.; float y=(d.y-dip)/(1.-dip);
  vec3 zen=vec3(.115,.36,.86),mid=vec3(.33,.66,1.),hor=uFogCol;
  vec3 air=mix(hor,mid,smoothstep(0.,.26,y));air=mix(air,zen,smoothstep(.18,.95,y));
  air+=vec3(1.,.55,.42)*.20*exp(-abs(y-.03)*9.)*(1.-.4*sd);
  air+=uFogSun*(.30*pow(sd,6.)+.55*pow(sd,48.));
  vec3 space=vec3(.006,.008,.030);
  float mw=exp(-sq2(dot(d,normalize(vec3(.35,.62,-.7))))*7.);
  float n=vn(d*3.+4.)*.6+vn(d*7.)*.3+vn(d*15.)*.1; space+=(vec3(.10,.05,.20)*mw+vec3(.02,.06,.13))*n*n*1.25+vec3(.16,.05,.13)*pow(n*mw,3.)*1.3;
  if(uStar>.5) space+=stars(d,60.,.965)+stars(d+3.1,115.,.972)*.7+stars(d+7.7,30.,.985)*1.6;
  float a=smoothstep(0.,1.,uAir);
  vec3 col=mix(space,air,a);
  float cd=dot(uC,d),b=length(uC-d*max(cd,0.)),hz=max((b-uPR)/uPR,0.); vec3 hd=normalize(d*max(cd,0.)-uC+1e-3); float lit=smoothstep(-.35,.5,dot(hd,uSunDir));
  col+=vec3(.28,.60,1.25)*(exp(-hz*13.)*.75+exp(-hz*48.)*.9)*lit*(1.-a)*uHalo*smoothstep(-.55,.12,cd/max(D,1.))*mix(1.,smoothstep(.90,1.,b/uPR),step(uPR,D)*step(0.,cd));
  float disc=smoothstep(.99925,.99955,sd); col+=uSunCol*(disc*9.+pow(sd,900.)*1.8+pow(sd,90.)*.22*(1.-.5*a));
  if(uIsEnv>.5){ col=mix(uGnd,col,smoothstep(-.10,.06,d.y)); col+=vec3(1.)*smoothstep(.86,.95,dot(d,normalize(vec3(-.62,.55,.56))))*1.5+vec3(1.,.95,.9)*smoothstep(.90,.97,dot(d,normalize(vec3(.2,.35,-.91))))*1.1; col=min(col,vec3(9.)); }
  if(uInside>.002){ col=mix(col,uInsideCol*.22,uInside); }
  gl_FragColor=vec4(col,1.);
}`.replace('float h13', 'float sq2(float x){return x*x;}\nfloat h13');
const skyVert = `varying vec3 vDir; void main(){ vDir=(modelMatrix*vec4(position,0.)).xyz; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(vDir,1.); gl_Position=p.xyww; }`;

/* ---------- final image: glow, colour, lens ---------- */
const quadVert = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const downFrag = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb; return min(c,vec3(24.));}
void main(){ vec3 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); vec3 c=s(vec2(0.))*4.+a+ (s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.5; c/=10.;
 if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.92,2.2,l); } gl_FragColor=vec4(c,1.); }`;
const upFrag = /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
void main(){ vec3 c=texture2D(t,vUv+vec2(-1.,-1.)*px).rgb+texture2D(t,vUv+vec2(1.,-1.)*px).rgb+texture2D(t,vUv+vec2(-1.,1.)*px).rgb+texture2D(t,vUv+px).rgb; c+=2.*(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)+4.*texture2D(t,vUv).rgb; gl_FragColor=vec4(c/16.*k,1.); }`;
const finFrag = /* glsl */`varying vec2 vUv; uniform sampler2D t,b; uniform float bl,asp,vig,flash,uRush,uTime; uniform vec2 px;
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); const float s=.76; if(p<s) return c; float d=1.-s,n=1.-d*d/(p+d-s); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
void main(){ vec2 q=vUv-.5; float r2=dot(q*vec2(asp,1.)/max(asp,1.),q*vec2(asp,1.)/max(asp,1.));
 vec3 c; if(uRush>.01){ vec2 o=q*r2*.035*uRush; c=vec3(texture2D(t,vUv-o).r,texture2D(t,vUv).g,texture2D(t,vUv+o).b); } else c=texture2D(t,vUv).rgb;
 c+=texture2D(b,vUv).rgb*bl;
 c*=1.-vig*smoothstep(.06,.52,r2); c=neutral(c*.92);
 float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.10); c=mix(c,c*c*(3.-2.*c),.22); c=clamp(c+flash,0.,1.);
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 gl_FragColor=vec4(c,1.); }`;

let hdr = true, maxS = 4, renderer, W = 1, H = 1, main, chain = [], tri, quadScene, quadCam, mDown, mUp, mFin, sky, skyMat, envRT, envCam, envScene, envSkyMat, sun, scene, quality;

function init(canvas, q) {
  quality = q;
  renderer = new T3.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.autoClear = false; renderer.info.autoReset = false;
  const gl = renderer.getContext(); hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); try { const s = hdr ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) : gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES); maxS = s && s.length ? s[0] : 0; } catch (e) { maxS = 0; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
  scene = new T3.Scene(); scene.matrixWorldAutoUpdate = true;
  sun = new T3.DirectionalLight(0xffffff, 1); sun.castShadow = true; scene.add(sun, sun.target); sun.shadow.bias = -0.0006;
  // sky
  skyMat = new T3.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag, depthTest: false, depthWrite: false, side: T3.BackSide,
    uniforms: Object.assign({ uC: { value: new T3.Vector3(0, -600, 0) }, uPR: { value: 600 }, uStar: { value: 1 }, uIsEnv: { value: 0 }, uGnd: { value: new T3.Vector3(0.3, 0.3, 0.25) } }, pick(U, 'uSunDir uSunCol uFogCol uFogSun uAir uTime uHalo uInside uInsideCol')) });
  sky = new T3.Mesh(new T3.IcosahedronGeometry(1, 3), skyMat); sky.frustumCulled = false; sky.renderOrder = -1000; scene.add(sky);
  envSkyMat = skyMat.clone(); Object.assign(envSkyMat.uniforms, pick(U, 'uSunDir uSunCol uFogCol uFogSun uAir uTime uHalo')); envSkyMat.uniforms.uIsEnv.value = 1; envSkyMat.uniforms.uStar.value = 0; envSkyMat.uniforms.uInside = { value: 0 };
  envSkyMat.uniforms.uC = skyMat.uniforms.uC; envSkyMat.uniforms.uPR = skyMat.uniforms.uPR;
  envScene = new T3.Scene(); const es = new T3.Mesh(sky.geometry, envSkyMat); es.frustumCulled = false; envScene.add(es);
  envRT = new T3.WebGLCubeRenderTarget(64, { type: hdr ? T3.HalfFloatType : T3.UnsignedByteType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter });
  envCam = new T3.CubeCamera(0.1, 10, envRT); U.uEnv.value = envRT.texture;
  // post
  quadCam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1); quadScene = new T3.Scene();
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new T3.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  tri = new T3.Mesh(g, null); tri.frustumCulled = false; quadScene.add(tri);
  const pm = (f, u) => new T3.ShaderMaterial({ vertexShader: quadVert, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  mDown = pm(downFrag, { t: { value: null }, px: { value: new T3.Vector2() }, first: { value: 0 } });
  mUp = pm(upFrag, { t: { value: null }, px: { value: new T3.Vector2() }, k: { value: 1 } }); mUp.blending = T3.AdditiveBlending; mUp.transparent = true;
  mFin = pm(finFrag, { t: { value: null }, b: { value: null }, bl: { value: 0.5 }, asp: { value: 1 }, vig: { value: 0.42 }, flash: { value: 0 }, px: { value: new T3.Vector2() }, uRush: U.uRush, uTime: U.uTime });
  applyQuality(q);
}
function pick(o, names) { const r = {}; names.split(' ').forEach(n => r[n] = o[n]); return r; }

function setTextures(S, data, mapW, mapH, half) {
  const t = new T3.DataArrayTexture(data, S, S, CakeTextures.COUNT); t.format = T3.RGBAFormat; t.type = T3.UnsignedByteType;
  t.wrapS = t.wrapT = T3.RepeatWrapping; t.minFilter = T3.LinearMipmapLinearFilter; t.magFilter = T3.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(quality.aniso, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; U.uTex.value = t;
  const m = new T3.DataTexture(half, mapW, mapH, T3.RGBAFormat, T3.HalfFloatType); m.wrapS = T3.RepeatWrapping; m.minFilter = hdr ? T3.LinearMipmapLinearFilter : T3.LinearFilter; m.magFilter = T3.LinearFilter; m.generateMipmaps = hdr; m.anisotropy = 4; m.needsUpdate = true; U.uMap.value = m;
}

function applyQuality(q) {
  quality = q; sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  sun.castShadow = q.shadow > 0; resize(W, H, true);
}
function resize(w, h, force) {
  w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); if (!force && w === W && h === H) return; W = w; H = h;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  if (main) main.dispose(); chain.forEach(c => c.dispose()); chain = [];
  const TT = hdr ? T3.HalfFloatType : T3.UnsignedByteType; main = new T3.WebGLRenderTarget(W, H, { type: TT, format: T3.RGBAFormat, samples: Math.min(maxS, quality.msaa), minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
  let a = W, b = H; for (let i = 0; i < quality.bloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(new T3.WebGLRenderTarget(a, b, { type: TT, depthBuffer: false, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, generateMipmaps: false })); }
}
function pass(mat, target, clear) { tri.material = mat; renderer.setRenderTarget(target); if (clear) renderer.clear(); renderer.render(quadScene, quadCam); }

let envT = 0;
function updateEnv() { envCam.update(renderer, envScene); }
function render(camera) {
  renderer.info.reset();
  if (envT-- <= 0) { envT = 40; updateEnv(); }
  renderer.setRenderTarget(main); renderer.clear(true, true, false); renderer.render(scene, camera);
  const n = chain.length;
  if (n) {
    let src = main; for (let i = 0; i < n; i++) { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); mDown.uniforms.first.value = i === 0 ? 1 : 0; pass(mDown, chain[i], true); src = chain[i]; }
    for (let i = n - 1; i > 0; i--) { mUp.uniforms.t.value = chain[i].texture; mUp.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height); mUp.uniforms.k.value = 0.86; pass(mUp, chain[i - 1], false); }
    mFin.uniforms.b.value = chain[0].texture;
  }
  mFin.uniforms.t.value = main.texture; mFin.uniforms.bl.value = n ? 0.30 : 0; mFin.uniforms.asp.value = W / H; mFin.uniforms.px.value.set(1 / W, 1 / H);
  pass(mFin, null, false);
}

/* some phones promise the fancy picture formats and then draw nothing: look at a few pixels, and step down if they are empty */
function blank() { const gl = renderer.getContext(), p = new Uint8Array(4); let top = 0; renderer.setRenderTarget(null); for (const [x, y] of [[.5, .5], [.2, .8], [.8, .3], [.6, .6], [.35, .35]]) { gl.readPixels(W * x | 0, H * y | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); top = Math.max(top, p[0], p[1], p[2]); } return top < 3; }
function plainer() { if (maxS > 0) maxS = 0; else if (hdr) hdr = false; else return false; applyQuality(quality); return true; }

return { U, LAYERS, NL, uB, uPal, lin, init, setTextures, applyQuality, resize, render, updateEnv, blank, plainer, makeCakeMaterial, makeObjMaterial,
  get renderer() { return renderer; }, get scene() { return scene; }, get sun() { return sun; }, get sky() { return skyMat; }, get envSky() { return envSkyMat; }, get fin() { return mFin; }, get size() { return [W, H]; }, get quality() { return quality; } };
})();
