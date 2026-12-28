// Renderer: PBR surface shader with parallax relief, cascaded shadows, sky, height fog, water, occlusion, light shafts, bloom, grade.
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(70,1,.045,900);scene.add(cam);cam.layers.enable(0);
const TIER=[{n:'Low',pr:.75,aa:0,s0:1024,s1:1024,ls:256,ao:0,vol:0,pom:0,grass:.3,gr:44,tex:512,ssr:0,every:3},
 {n:'Medium',pr:1,aa:0,s0:2048,s1:1024,ls:512,ao:7,vol:12,pom:8,grass:.55,gr:60,tex:1024,ssr:12,every:2},
 {n:'High',pr:1.25,aa:4,s0:2048,s1:2048,ls:512,ao:10,vol:18,pom:14,grass:1,gr:76,tex:1024,ssr:18,every:1},
 {n:'Ultra',pr:2,aa:4,s0:4096,s1:2048,ls:1024,ao:16,vol:28,pom:26,grass:1.6,gr:92,tex:1024,ssr:28,every:1}];
let gfx=2,Q=TIER[2];
const U={t:{value:0},wind:{value:1},wet:{value:0},inn:{value:1}};
const SK={top:{value:new THREE.Color()},mid:{value:new THREE.Color()},hor:{value:new THREE.Color()},sun:{value:new V3(0,1,0)},moon:{value:new V3(0,1,0)},night:{value:0},mc:{value:new THREE.Color(0xf4ecd2)},sc:{value:new THREE.Color(0xffd08a)},cl:{value:0},t:U.t,ms:{value:.035},mg:{value:1},tN:{value:null},fl:{value:0}};
const AIR={uSky:{value:null},uAir:{value:new THREE.Vector4(.01,.05,0,0)}};
const AIRG=`uniform sampler2D uSky;uniform vec4 uAir;
vec2 eqr(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
vec4 airT(vec3 p){vec3 r=p-cameraPosition;float d=length(r);vec3 v=r/max(d,1e-3);float q=uAir.y*r.y,od=uAir.x*exp(-uAir.y*(cameraPosition.y-uAir.z))*d*(abs(q)>1e-3?(1.-exp(-q))/q:1.);return vec4(textureLod(uSky,eqr(normalize(vec3(v.x,max(v.y,0.)*.7+.04,v.z))),3.).rgb,exp(-max(od,0.)));}
vec3 air(vec3 c,vec3 p){vec4 a=airT(p);return mix(a.rgb,c,a.a);}
`;
const SU={tA:{value:null},tB:{value:null},tN:{value:null},uLP:{value:LP.map(l=>new THREE.Vector4(1/l[0],l[1],l[5],0))},uT:U.t,uW:U.wind,uWet:U.wet,...AIR};

// ---- lights: one sun/moon with two shadow cascades, one shadow-casting lamp, two nearby glows
const C_=THREE.ShaderChunk;
C_.lights_pars_begin='float gSun=1.,gSh=1.;vec3 gTrans=vec3(0.);\n'+C_.lights_pars_begin;
C_.shadowmap_pars_fragment+=`
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>1
float pcfq(sampler2D m,vec2 sz,vec3 c){vec2 t=1./sz,q=c.xy*sz-.5,f=fract(q);vec2 b=(floor(q)+.5)*t;return mix(mix(texture2DCompare(m,b,c.z),texture2DCompare(m,b+vec2(t.x,0.),c.z),f.x),mix(texture2DCompare(m,b+vec2(0.,t.y),c.z),texture2DCompare(m,b+t,c.z),f.x),f.y);}
float sunSh(){vec3 a=vDirectionalShadowCoord[0].xyz,b=vDirectionalShadowCoord[1].xyz;vec2 e=abs(a.xy-.5);float m=max(e.x,e.y),s=1.;vec2 e2=abs(b.xy-.5);float m2=max(e2.x,e2.y);
 if(m>.42&&m2<.49){b.z+=directionalLightShadows[1].shadowBias;s=pcfq(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,b);s=mix(s,1.,smoothstep(.42,.49,m2));}
 if(m<.48){float s0;
 #ifdef CHEAPSH
 a.z+=directionalLightShadows[0].shadowBias;s0=pcfq(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,a);
 #else
 s0=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,1.,vec4(a,1.));
 #endif
 s=mix(s0,s,smoothstep(.42,.48,m));}
 return s;}
#endif
`;
{const o=C_.lights_fragment_begin,tail=o.slice(o.indexOf('#if defined( RE_IndirectDiffuse )'));
C_.lights_fragment_begin=`
vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
IncidentLight directLight;
#if NUM_DIR_LIGHTS>0
{directLight.color=directionalLights[0].color;directLight.direction=directionalLights[0].direction;directLight.visible=true;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>1
gSun=receiveShadow?sunSh():1.;
#endif
#ifdef RELIEF
gSun*=relief(directLight.direction);
#endif
directLight.color*=gSun;RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#ifdef LEAFY
gTrans+=directLight.color*(pow(saturate(dot(-geometryViewDir,directLight.direction)),5.)*1.1+saturate(-dot(normal,directLight.direction))*.42);
#endif
}
#endif
#if NUM_POINT_LIGHTS>0
for(int i=0;i<NUM_POINT_LIGHTS;i++){PointLight pl=pointLights[i];vec3 lv=pl.position-geometryPosition;float d2=dot(lv,lv),c2=pl.distance*pl.distance;if(d2<c2){directLight.direction=normalize(lv);float w=1.-d2*d2/(c2*c2);directLight.color=pl.color*w*w/(d2*.6+sqrt(d2)*.9+1.2);directLight.visible=true;
#if defined(USE_SHADOWMAP)&&NUM_POINT_LIGHT_SHADOWS>0
if(i==0&&receiveShadow)directLight.color*=getPointShadow(pointShadowMap[0],pointLightShadows[0].shadowMapSize,pointLightShadows[0].shadowBias,pointLightShadows[0].shadowRadius,vPointShadowCoord[0],pointLightShadows[0].shadowCameraNear,pointLightShadows[0].shadowCameraFar);
#endif
#ifdef RELIEF
if(i==0)directLight.color*=relief(directLight.direction);
#endif
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#ifdef LEAFY
gTrans+=directLight.color*(pow(saturate(dot(-geometryViewDir,directLight.direction)),4.)*.6+saturate(-dot(normal,directLight.direction))*.4);
#endif
}}
#endif
`+tail}
const sun=new THREE.DirectionalLight(0xffffff,3),sun2=new THREE.DirectionalLight(0xffffff,0);const CAS=[15,74];
[sun,sun2].forEach((l,i)=>{l.castShadow=true;const c=l.shadow.camera,r=CAS[i];Object.assign(c,{left:-r,right:r,top:r,bottom:-r,near:1,far:i?360:220});l.shadow.bias=i?-.0009:-.00035;l.shadow.normalBias=i?.12:.028;l.shadow.autoUpdate=false;scene.add(l,l.target)});
const lamp=new THREE.PointLight(0xffa552,0,24,2);lamp.castShadow=true;Object.assign(lamp.shadow.camera,{near:.12,far:22});lamp.shadow.bias=-.0035;lamp.shadow.normalBias=.03;lamp.shadow.radius=1.6;scene.add(lamp);
const glow=[0,1].map(()=>{const l=new THREE.PointLight(0xff9040,0,16,2);scene.add(l);return l});
const hemi=new THREE.HemisphereLight(0xffffff,0x554433,1);scene.add(hemi);
const sdir=new V3(0,1,0),_a=new V3(),_b=new V3(),_c=new V3();let sfr=0;
// snap each cascade to whole texels so shadow edges stay still while you walk
function aimShadows(px,py,pz,dir){[sun,sun2].forEach((l,i)=>{const r=CAS[i],n=l.shadow.mapSize.x,tx=2*r/n;_a.copy(dir).normalize();_b.set(0,1,0).cross(_a).normalize();_c.copy(_a).cross(_b);let u=_b.x*px+_b.y*py+_b.z*pz,v=_c.x*px+_c.y*py+_c.z*pz,w=_a.x*px+_a.y*py+_a.z*pz;u=Math.round(u/tx)*tx;v=Math.round(v/tx)*tx;const X=_b.x*u+_c.x*v+_a.x*w,Y=_b.y*u+_c.y*v+_a.y*w,Z=_b.z*u+_c.z*v+_a.z*w;
 const far=i&&sfr%6&&sfr>3;if(far)return;l.target.position.set(X,Y,Z);l.position.set(X+_a.x*(i?170:100),Y+_a.y*(i?170:100),Z+_a.z*(i?170:100));l.target.updateMatrixWorld();l.updateMatrixWorld();l.shadow.needsUpdate=true});sfr++}

// ---- the surface shader
const WINDG=`uniform sampler2D tN;uniform float uT,uW;
vec3 windAt(vec3 ip,float fx,vec3 p){float g=textureLod(tN,ip.xz*.0045-uT*vec2(.021,.012),0.).r;float a=(sin(uT*1.15+ip.x*.4+ip.z*.3)*.35+(g-.38)*2.4)*uW;vec3 s=vec3(a,-abs(a)*.12*fx,cos(uT*.83+ip.z*.5)*.3*uW)*fx*fx;s+=vec3(sin(uT*3.7+p.y*2.1+ip.x),sin(uT*4.6+p.x*3.),cos(uT*3.1+p.z*2.7))*.022*uW*fx*(.5+g);return s;}
`;
const swayV=k=>`#ifdef USE_INSTANCING
{vec3 ip=instanceMatrix[3].xyz;transformed+=windAt(ip,aX.w,position)*${k.toFixed(2)};}
#else
{vec3 ip=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;transformed+=windAt(ip+position*.6,aX.w,position)*${k.toFixed(2)};}
#endif`;
const SURF=`precision highp sampler2DArray;uniform sampler2DArray tA,tB;uniform sampler2D tN;uniform vec4 uLP[${NL}];uniform float uWet,uIn;
varying vec2 vU2;flat varying float vLy;varying vec4 vX2;varying vec3 vWp,vBp,vBn;
float gAO=1.,gCav=1.;vec2 rUv,rDx,rDy;float rH=1.,rD=0.;mat3 rM;int rL=0;
mat3 tbnF(vec3 N,vec3 q0,vec3 q1,vec2 a,vec2 b){vec3 p1=cross(q1,N),p0=cross(N,q0),T=p1*a.x+p0*b.x,B=p1*a.y+p0*b.y;float d=max(dot(T,T),dot(B,B));float s=d==0.?0.:inversesqrt(d);return mat3(T*s,B*s,N);}
#define NZ(p,s) textureLod(tN,(p)*(s),max(0.,log2(length(vViewPosition)*.42*(s))))
vec3 unN(vec2 e){vec2 n=e*2.-1.;return vec3(n,sqrt(max(.04,1.-dot(n,n))));}
// does the relief itself block this light?
float relief(vec3 l){
#if POM>0
 if(rD<=0.)return 1.;vec3 t=vec3(dot(rM[0],l),dot(rM[1],l),dot(rM[2],l));if(t.z<.02)return 1.;vec2 st=t.xy/(t.z+.12)*rD*(1.-rH);float o=0.;for(int i=1;i<=6;i++){float f=float(i)/6.;float h=textureGrad(tA,vec3(rUv+st*f,float(rL)),rDx,rDy).a;o=max(o,(h-mix(rH,1.,f))*(1.35-f));}return 1.-clamp(o*5.5,0.,.82);
#else
 return 1.;
#endif
}
`;
const PBR=[];
function patchSurf(m,o){m.onBeforeCompile=s=>{Object.assign(s.uniforms,SU,{uIn:o.dyn?U.inn:{value:1}});
 s.vertexShader=(`attribute vec4 aX;varying vec2 vU2;flat varying float vLy;varying vec4 vX2;varying vec3 vWp,vBp,vBn;\n${WINDG}`+s.vertexShader).replace('#include <begin_vertex>',`#include <begin_vertex>
 vU2=uv;vLy=aX.x;vX2=aX;vBp=position;vBn=normal;
 #ifdef USE_INSTANCING
 vBp*=length(instanceMatrix[1].xyz);
 #endif
 ${o.sway?swayV(o.sway):''}`).replace('#include <project_vertex>',`#include <project_vertex>
 {vec4 w=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 w=instanceMatrix*w;
 #endif
 vWp=(modelMatrix*w).xyz;}`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n#define RELIEF\n#define TSC '+(o.ts||1).toFixed(2)+'\n#define POM '+Q.pom+'\n'+SURF+AIRG).replace('#include <normal_fragment_maps>',`
 {rL=int(mod(vLy,32.)+.5);bool tri=vLy>31.5;vec4 lp=uLP[rL];vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition),bp=vBp*lp.x*TSC,bx=dFdx(bp),by=dFdy(bp);rUv=vU2*lp.x;rDx=dFdx(rUv);rDy=dFdy(rUv);float dist=length(vViewPosition);vec4 A,B;float ly=float(rL);vec3 gN=normal;
 if(!tri){rM=tbnF(normal,q0,q1,rDx,rDy);
 #if POM>0
 float fd=smoothstep(9.,3.5,dist);if(fd>0.&&lp.y>.004){vec3 V=normalize(vViewPosition),vt=vec3(dot(rM[0],V),dot(rM[1],V),max(dot(normal,V),0.));rD=lp.y*fd;const float N=float(POM);vec2 st=-vt.xy/(vt.z+.22)*rD/N;float h=1.,s=textureGrad(tA,vec3(rUv,ly),rDx,rDy).a,sp=s;for(int i=0;i<POM;i++){if(s>=h)break;h-=1./N;rUv+=st;sp=s;s=textureGrad(tA,vec3(rUv,ly),rDx,rDy).a;}float a1=s-h,a0=h+1./N-sp;rUv-=st*clamp(a1/(a1+a0+1e-4),0.,1.);}
 #endif
 A=textureGrad(tA,vec3(rUv,ly),rDx,rDy);B=textureGrad(tB,vec3(rUv,ly),rDx,rDy);rH=A.a;normal=normalize(rM*unN(B.xy));
 }else{vec3 w=pow(abs(normalize(vBn)),vec3(5.));w/=w.x+w.y+w.z;A=B=vec4(0.);vec3 nn=vec3(0.);
 if(w.x>.03){vec4 b=textureGrad(tB,vec3(bp.zy,ly),bx.zy,by.zy);A+=w.x*textureGrad(tA,vec3(bp.zy,ly),bx.zy,by.zy);B+=w.x*b;nn+=w.x*(tbnF(gN,q0,q1,bx.zy,by.zy)*unN(b.xy));}
 if(w.y>.03){vec4 b=textureGrad(tB,vec3(bp.xz,ly),bx.xz,by.xz);A+=w.y*textureGrad(tA,vec3(bp.xz,ly),bx.xz,by.xz);B+=w.y*b;nn+=w.y*(tbnF(gN,q0,q1,bx.xz,by.xz)*unN(b.xy));}
 if(w.z>.03){vec4 b=textureGrad(tB,vec3(bp.xy,ly),bx.xy,by.xy);A+=w.z*textureGrad(tA,vec3(bp.xy,ly),bx.xy,by.xy);B+=w.z*b;nn+=w.z*(tbnF(gN,q0,q1,bx.xy,by.xy)*unN(b.xy));}normal=normalize(nn);}
 vec4 mv=NZ(vWp.xz+vWp.y*.73,.13);float ed=0.;
 // plaster fallen away from the mud bricks underneath
 if(!tri&&rL==7&&vX2.z>1.02){float q=vX2.z-1.,m=smoothstep(.93-q,.99-q,NZ(vU2,.21).r*.6+mv.g*.25+NZ(vU2,.9).b*.15);if(m>.004){float k8=uLP[8].x/lp.x;vec3 c8=vec3(vU2*uLP[8].x,8.);vec4 A2=textureGrad(tA,c8,rDx*k8,rDy*k8),B2=textureGrad(tB,c8,rDx*k8,rDy*k8);A=mix(A,A2,m);B=mix(B,B2,m);normal=normalize(mix(normal,rM*unN(B2.xy),m));ed=4.*m*(1.-m);}}
 vec3 al=A.rgb*A.rgb;al*=(.7+.6*mv.r)*(1.-.6*ed);
 float upf=dot(gN,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 float ms=vX2.z;if(ms>.01&&ms<.985){vec4 mq=NZ(vWp.xz+vWp.y*.66,.47);float q=smoothstep(1.-ms,1.34-ms,mv.g*.45+mq.r*.42+A.a*.07+upf*.27+.06);al=mix(al,mix(vec3(.06,.07,.025),vec3(.15,.16,.06),mq.b*.6+A.a*.4)*(.55+.6*A.a),q*.85);B.z=mix(B.z,.95,q);}else if(ms<0.){float q=clamp(-ms*(.25+1.5*mv.g),0.,1.);al=mix(al,vec3(.17,.105,.062)*(.6+.6*A.a),q);B.z=mix(B.z,.96,q);}
 float wt=uWet*smoothstep(.5,.8,vX2.y);al*=mix(1.,.5,wt);roughnessFactor=mix(B.z,min(B.z,.3+.25*A.a),wt*(.45+.55*max(upf,0.)));
 metalnessFactor=lp.z*(1.-smoothstep(.42,.58,A.a));diffuseColor.rgb*=al;gCav=B.a;gAO=B.a*vX2.y*uIn;
 ${o.frag||''}}`).replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;reflectedLight.directDiffuse*=mix(.5,1.,gCav);reflectedLight.directSpecular*=gCav;${o.frag2||''}`).replace('#include <fog_fragment>','gl_FragColor.rgb=air(gl_FragColor.rgb,vWp);')};
 m.customProgramCacheKey=()=>'surf'+(o.sway||0)+(o.key||'')+Q.pom+'_'+(o.ts||1);PBR.push(m);return m}
function mat(o={}){return patchSurf(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:o.two?THREE.DoubleSide:THREE.FrontSide,...(o.m||{})}),o)}
// depth-only twins so moving leaves throw moving shadows
function shadowMats(o,mesh,map){const f=M=>{const m=new M({side:THREE.DoubleSide,...(M==THREE.MeshDepthMaterial?{depthPacking:THREE.RGBADepthPacking}:{}),...(map?{map,alphaTest:.45}:{})});m.onBeforeCompile=s=>{Object.assign(s.uniforms,SU);s.vertexShader=('attribute vec4 aX;\n'+WINDG+s.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\n'+swayV(o.sway||0))};m.customProgramCacheKey=()=>'sh'+(o.sway||0)+(map?1:0);return m};mesh.customDepthMaterial=f(THREE.MeshDepthMaterial);mesh.customDistanceMaterial=f(THREE.MeshDistanceMaterial)}

// ---- foliage shader: atlas cards with rounded crown normals and light passing through
let atlas,atlasN;
function leafMat(o={}){const m=new THREE.MeshStandardMaterial({vertexColors:true,map:atlas,alphaTest:.5,side:THREE.DoubleSide,roughness:.62,metalness:0,alphaToCoverage:Q.aa>0});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,SU,{tLN:{value:atlasN}});
 s.vertexShader=(`attribute vec4 aX;varying vec4 vX2;varying vec3 vWp;\n${WINDG}`+s.vertexShader).replace('#include <begin_vertex>',`#include <begin_vertex>\nvX2=aX;\n${swayV(o.sway??1)}`).replace('#include <project_vertex>',`#include <project_vertex>
 {vec4 w=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 w=instanceMatrix*w;
 #endif
 vWp=(modelMatrix*w).xyz;}`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n#define LEAFY\n#define CHEAPSH\nvarying vec4 vX2;varying vec3 vWp;uniform sampler2D tLN,tN;uniform float uWet;\n${AIRG}`)
 .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv);vec2 tw=vMapUv*vec2(textureSize(map,0));float lod=max(0.,.5*log2(max(dot(dFdx(tw),dFdx(tw)),dot(dFdy(tw),dFdy(tw)))));tx.a*=1.+lod*.11;diffuseColor.rgb*=tx.rgb*tx.rgb;diffuseColor.a=tx.a;`)
 .replace('#include <alphatest_fragment>',Q.aa>0?`diffuseColor.a=(diffuseColor.a-.45)/max(fwidth(diffuseColor.a),.001)+.5;if(diffuseColor.a<.02)discard;diffuseColor.a=min(diffuseColor.a,1.);`:`if(diffuseColor.a<.45)discard;diffuseColor.a=1.;`)
 .replace('#include <normal_fragment_begin>',`vec3 normal=normalize(vNormal)${o.rag?'*(gl_FrontFacing?1.:-1.)':''};vec3 nonPerturbedNormal=normal;{vec2 e=texture2D(tLN,vMapUv).xy*2.-1.;normal=normalize(normal+(viewMatrix*vec4(e.x,0.,e.y,0.)).xyz*.75);}`).replace('#include <normal_fragment_maps>','')
 .replace('#include <lights_fragment_begin>',`diffuseColor.rgb*=.75+.5*texture2D(tN,vWp.xz*.05).g;\n#include <lights_fragment_begin>`)
 .replace('#include <aomap_fragment>',`float ao=vX2.y;reflectedLight.indirectDiffuse*=mix(.55,1.55,ao);reflectedLight.indirectSpecular*=ao*.4;reflectedLight.directDiffuse*=mix(.35,1.,ao);reflectedLight.directSpecular*=ao*.6;reflectedLight.directDiffuse+=gTrans*diffuseColor.rgb*${o.rag?'vec3(.55,.5,.45)*ao*RECIPROCAL_PI':'vec3(1.25,1.15,.55)*ao*RECIPROCAL_PI*2.'};`)
 .replace('#include <fog_fragment>','gl_FragColor.rgb=air(gl_FragColor.rgb,vWp);')};
 m.customProgramCacheKey=()=>'leaf'+(o.sway??1)+Q.aa+(o.rag||0);PBR.push(m);return m}

// ---- sky
const SKYG=`uniform vec3 top,mid,hor,sun,moon,mc,sc;uniform float night,cl,t,ms,mg,fl;uniform sampler2D tN;
float cden(vec2 p){vec2 w=textureLod(tN,p*.021+t*.00035,0.).gb-.5;float d=textureLod(tN,p*.034+w*.05+vec2(t*.0011,0.),0.).r*.55+textureLod(tN,p*.092+w*.09+vec2(t*.0021,.3),0.).r*.27+textureLod(tN,p*.27+w*.14+vec2(t*.003,0.),0.).g*.12+textureLod(tN,p*.8,0.).b*.06;return smoothstep(.56-cl*.26,.74-cl*.14,d);}
vec3 skyF(vec3 v,int q){float h=max(v.y,0.);vec3 c=mix(hor,mid,1.-exp(-h*5.5));c=mix(c,top,1.-exp(-h*1.9));float sd=dot(v,sun)*.5+.5,md=max(dot(v,moon),0.);float dy=1.-night;
 vec3 gl=sc*(pow(sd,5.)*.34*exp(-h*2.6)+pow(sd,48.)*.55+pow(sd,700.)*1.6)*dy;c+=gl;c+=mc*mg*night*(pow(md,10.)*.03+pow(md,90.)*.1+pow(md,900.)*.28);
 vec2 p=v.xz/(h+.16)*3.2;float d=cden(p);if(d>.003){vec3 L=dy>.5?sun:moon;vec2 lo=normalize(L.xz+1e-4)*.55;float s=cden(p+lo)*.65+cden(p+lo*2.4)*.35;float lit=exp(-s*2.3);vec3 lc=dy>.5?sc*(1.1+pow(sd,8.)*1.8)*(.35+.65*smoothstep(-.12,.3,sun.y)+.3):mc*mg*(.055+pow(md,6.)*.32);vec3 cc=mix(hor,top,.45)*(.62-.3*d)+lc*lit*mix(1.,.55,d);cc+=lc*pow(1.-d,3.)*d*2.*(dy>.5?.5:1.3)*pow(dy>.5?sd:md,3.);cc+=vec3(.6,.7,1.)*fl*2.5*d;c=mix(c,cc,d*smoothstep(.0,.13,h)*.94);}
 if(q>0){float k=(1.-d*.96)*night;vec3 g=normalize(vec3(.3,.42,-.86));float bd=dot(v,g);float mw=exp(-bd*bd*16.)*smoothstep(.02,.3,h);float nb=textureLod(tN,v.xz*.7+v.y,0.).r;c+=vec3(.05,.06,.1)*mw*(.35+1.7*nb*nb)*k*(1.-.55*mg);
  for(int i=0;i<2;i++){vec3 s=v*(i==0?170.:310.),id=floor(s),f=fract(s)-.5;float r=fract(sin(dot(id,vec3(12.9898,78.233,37.719)))*43758.5453);vec3 o=(fract(r*vec3(17.3,31.7,59.1))-.5)*.5;float b=step(i==0?.9958:.9935-mw*.02,r)*smoothstep(i==0?.19:.22,.02,length(f-o));c+=1.5*b*k*(.6+.4*sin(t*(2.+r*5.)+r*60.))*mix(vec3(1.,.82,.62),vec3(.7,.84,1.),fract(r*91.))*(i==0?2.6:1.1)*smoothstep(.01,.18,h);}
  float a=acos(clamp(dot(v,moon),-1.,1.));if(a<ms*1.08&&night>.01){vec3 x=normalize(cross(vec3(0.,1.,0.),moon)),y=cross(moon,x);vec2 m=vec2(dot(v,x),dot(v,y))/ms;float r2=dot(m,m);float z=sqrt(max(0.,1.-r2));vec2 e=m/(1.+z*.6);float mr=textureLod(tN,e*.16+.31,0.).r*.6+textureLod(tN,e*.5+.1,0.).g*.4,cr=textureLod(tN,e*1.7,0.).b;float al=mix(.42,1.,smoothstep(.36,.62,mr))*(.82+.36*cr);float disc=smoothstep(1.06,.98,sqrt(r2));c=mix(c,mc*al*(.75+.25*z)*2.4,disc*night*(1.-d*.8)*smoothstep(.1,.6,mg));}
  c+=sc*smoothstep(.99958,.9998,dot(v,sun))*30.*dy*(1.-d*.9);}
 return c;}
`;
const skyM=new THREE.ShaderMaterial({uniforms:SK,side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.999999;}',fragmentShader:`varying vec3 d;\n${SKYG}void main(){gl_FragColor=vec4(skyF(normalize(d),1),1.);}`});
const skyMesh=new THREE.Mesh(new THREE.SphereGeometry(10,32,20),skyM);skyMesh.frustumCulled=false;skyMesh.renderOrder=50;scene.add(skyMesh);
const envM=new THREE.ShaderMaterial({uniforms:SK,side:THREE.BackSide,depthWrite:false,vertexShader:skyM.vertexShader,fragmentShader:`varying vec3 d;\n${SKYG}void main(){vec3 v=normalize(d);vec3 c=skyF(v,0);if(v.y<0.)c=mix(c,(hor*.35+mid*.1)*vec3(.62,.5,.36),smoothstep(0.,-.18,v.y));gl_FragColor=vec4(c,1.);}`});
const envScene=new THREE.Scene();{const e=new THREE.Mesh(skyMesh.geometry,envM);e.frustumCulled=false;envScene.add(e)}
let skyRT,pm,envT,envAt=-99;
const eqM=new THREE.ShaderMaterial({uniforms:SK,depthTest:false,depthWrite:false,vertexShader:FSV,fragmentShader:`varying vec2 u;\n${SKYG}void main(){float a=(u.x-.5)*6.2831853,e=(u.y-.5)*3.1415927;vec3 v=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));vec3 c=skyF(v,0);if(v.y<0.)c=mix(c,hor*.6,smoothstep(0.,-.3,v.y));gl_FragColor=vec4(min(c,vec3(12.)),1.);}`});
function skyEnv(force){const t=U.t.value;skyRT??=new THREE.WebGLRenderTarget(256,128,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping});
 if(force||sfr%(gfx?2:5)==0){blit(eqM,skyRT);AIR.uSky.value=skyRT.texture}
 if(force||t-envAt>(gfx>1?5:12)||t<envAt){envAt=t;pm??=new THREE.PMREMGenerator(ren);const n=pm.fromScene(envScene,.03,.1,50);envT?.dispose();envT=n;scene.environment=n.texture}}
