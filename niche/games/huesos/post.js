// After the scene: occlusion and contact shadows, water, particles, light shafts, bloom, colour grade, edge smoothing.
const pass=(fragmentShader,uniforms,o={})=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:'precision highp sampler2D;\n'+fragmentShader,uniforms,depthTest:false,depthWrite:false,...o});
const RT=(w,h,o={})=>new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
let hdr,hdr2,aoT,aoT2,volT,volT2,ldr,mips=[];
const DU={tD:{value:null},tCol:{value:null},pj:{value:new THREE.Vector4()},rs:{value:new THREE.Vector2()},cw:{value:new THREE.Matrix4()},vm:{value:new THREE.Matrix4()},cp:{value:new V3()}};
// pj = tan(fov/2)*aspect, tan(fov/2), near, far
const DG=`uniform sampler2D tD;uniform vec4 pj;uniform vec2 rs;uniform mat4 cw,vm;uniform vec3 cp;
float lz(vec2 u){return pj.z*pj.w/(pj.w-textureLod(tD,u,0.).x*(pj.w-pj.z));}
vec3 vp(vec2 u,float d){return vec3((u*2.-1.)*pj.xy*d,-d);}
vec2 pv(vec3 p){return p.xy/(pj.xy*-p.z)*.5+.5;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const AU={...DU,lv:{value:new V3()},ls:{value:1},tx:{value:null}};
const aoM=n=>pass(`varying vec2 u;uniform vec3 lv;${DG}
void main(){float d=lz(u);if(d>95.){gl_FragColor=vec4(1.,1.,d,1.);return;}vec2 t=1./rs;vec3 p=vp(u,d);float xa=lz(u+vec2(t.x,0.)),xb=lz(u-vec2(t.x,0.)),ya=lz(u+vec2(0.,t.y)),yb=lz(u-vec2(0.,t.y));vec3 dx=abs(xa-d)<abs(xb-d)?vp(u+vec2(t.x,0.),xa)-p:p-vp(u-vec2(t.x,0.),xb),dy=abs(ya-d)<abs(yb-d)?vp(u+vec2(0.,t.y),ya)-p:p-vp(u-vec2(0.,t.y),yb);vec3 n=normalize(cross(dx,dy));
 float j=ign(gl_FragCoord.xy),ph=j*6.2831853,o=0.;for(int i=0;i<${n};i++){float f=(float(i)+.4+j*.6)/${n}.,R=(i&1)==0?.32:1.5,a=ph+float(i)*2.39996;vec2 r=vec2(cos(a),sin(a))*max(R*f/(d*pj.y)*.5,1.5*t.y);r.x*=pj.y/pj.x;vec2 q=u+r;vec3 s=vp(q,lz(q))-p;float l=dot(s,s);o+=max(0.,dot(s,n)-.004*d-.006)/(l+.012)*R*smoothstep(R*R*2.2,R*R*.2,l);}
 float ao=pow(clamp(1.-o*${(1.25/n).toFixed(4)},0.,1.),1.35);
 float cs=0.;if(d<45.){float L=.1+d*.035;vec3 b=p+n*(.004+.0016*d);for(int i=0;i<9;i++){float f=(float(i)+j)/9.;vec3 s=b+lv*L*(f*f*.9+.02);vec2 q=pv(s);float dz=-s.z-lz(q);if(dz>.0015*d+.003&&dz<.06+.05*d*f){cs=1.-f*.55;break;}}cs*=smoothstep(45.,20.,d);}
 gl_FragColor=vec4(ao,1.-cs,d,1.);}`,AU);
const aoBl=pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 rs;void main(){vec2 t=1./rs;vec4 c=texture2D(tx,u);vec3 s=vec3(c.rg,1.);for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec4 q=textureLod(tx,u+(vec2(x,y)+.5)*t,0.);float w=exp(-abs(q.b-c.b)*14./(.25+c.b*.12));s+=vec3(q.rg,1.)*w;}gl_FragColor=vec4(s.rg/s.z,c.b,1.);}`,AU);
const CU={...DU,tA2:{value:null},hr:{value:new THREE.Vector2()},ls:AU.ls,on:{value:0}};
const compM=pass(`varying vec2 u;uniform sampler2D tCol,tA2;uniform vec2 hr;uniform float ls,on;${DG}
void main(){vec4 c4=texture2D(tCol,u);vec3 c=c4.rgb;float gm=mix(.4,1.,c4.a);if(on>.5){float d=lz(u);if(d<95.){vec2 p=u*hr-.5,f=fract(p);vec2 b=(floor(p)+.5)/hr;vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 q=textureLod(tA2,b+o/hr,0.);float w=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y);w=w*exp(-abs(q.b-d)*10./(.2+d*.1))+1e-4;s+=vec3(q.rg,1.)*w;}s/=s.z;float k=smoothstep(95.,30.,d)*gm;float a=mix(1.,s.x,k);c*=mix(vec3(a),vec3(1.),vec3(.16,.08,.05)*(1.-a)*2.)*mix(1.,s.y,ls*gm);}}gl_FragColor=vec4(c,1.);}`,CU);

// ---- volumetric light, tested against the real shadow map
const VU={...DU,tS:{value:null},sm:{value:null},ld:{value:new V3()},lc:{value:new THREE.Color()},pp:{value:[new V3(),new V3(),new V3()]},pc:{value:[0,1,2].map(()=>new THREE.Color())},den:{value:.02},t:U.t,on:{value:0},hf:{value:0},tN:SU.tN,tx:{value:null}};
const volM=n=>pass(`#include <packing>
varying vec2 u;uniform sampler2D tS,tN;uniform mat4 sm;uniform vec3 ld,lc,pp[3],pc[3];uniform float den,t,on,hf;${DG}
void main(){float d=min(lz(u),900.);vec3 v=vp(u,1.);float vl=length(v);vec3 rd=normalize((cw*vec4(v,0.)).xyz);float L=min(d*vl,62.),c=dot(rd,ld),g=.72,ph=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.075+.022,j=ign(gl_FragCoord.xy);vec3 s=vec3(0.);float tr=1.,pt=0.;
 for(int i=0;i<${n};i++){float a=(float(i)+j)/${n}.,q=a*a*L,st=max(q-pt,.001);pt=q;vec3 p=cp+rd*q;float f=den*(.3+1.5*textureLod(tN,p.xz*.021+vec2(t*.006,p.y*.04-t*.002),0.).r)*(.25+1.5*exp(-max(p.y-hf,0.)*.3));float lit=1.;
  if(on>.5){vec3 z=(sm*vec4(p,1.)).xyz;if(z.x>0.&&z.x<1.&&z.y>0.&&z.y<1.&&z.z<1.)lit=step(z.z-.0012,unpackRGBAToDepth(textureLod(tS,z.xy,0.)));}
  vec3 l=lc*ph*lit;for(int k=0;k<3;k++){vec3 e=pp[k]-p;l+=pc[k]/(.9+dot(e,e)*1.3);}s+=l*f*st*tr;tr*=exp(-f*st*.6);}
 gl_FragColor=vec4(s,d);}`,VU);
const volBl=pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 rs;void main(){vec2 t=1./rs;vec4 c=texture2D(tx,u);vec4 s=vec4(0.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=textureLod(tx,u+vec2(x,y)*t,0.);float w=exp(-abs(q.a-c.a)*4./(1.+c.a*.25));s+=vec4(q.rgb,1.)*w;}gl_FragColor=vec4(s.rgb/s.w,c.a);}`,VU);

// ---- bloom
const BU={tx:{value:null},px:{value:new THREE.Vector2()},k:{value:0},th:{value:1}};
const downM=pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;uniform float k,th;vec3 s(vec2 o){vec3 c=min(texture2D(tx,u+o*px).rgb,vec3(30.));if(k>.5){float b=max(c.r,max(c.g,c.b));c*=smoothstep(th*.7,th*2.4,b)/(1.+b*.04);}return c;}
void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625,1.);}`,BU);
const upM=pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;vec3 s(float x,float y){return texture2D(tx,u+vec2(x,y)*px).rgb;}
void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.,1.);}`,BU,{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});

// ---- grade
const PU={...DU,tx:{value:null},tB:{value:null},tV:{value:null},px:{value:new THREE.Vector2()},vh:{value:new THREE.Vector2()},toneMappingExposure:{value:1},ex:{value:1},bl:{value:.09},sh:{value:new THREE.Color(0,0,0)},hi:{value:new THREE.Color(1,1,1)},sat:{value:1},con:{value:1.06},fear:{value:0},t:U.t,vo:{value:1},sp:{value:.25}};
const gradeM=pass(`#include <common>
#include <tonemapping_pars_fragment>
varying vec2 u;uniform sampler2D tx,tB,tV;uniform vec2 px,vh;uniform vec3 sh,hi;uniform float bl,sat,con,fear,t,vo,ex,sp;${DG}
vec3 smp(vec2 q){return texture2D(tx,q).rgb;}
void main(){vec2 d=u-.5;float ca=(.0002+fear*.0045)*dot(d,d)*4.;vec3 c0=smp(u),c=vec3(smp(u-d*ca*2.).r,c0.g,smp(u+d*ca*2.).b);
 vec3 nb=(smp(u+vec2(px.x,0.))+smp(u-vec2(px.x,0.))+smp(u+vec2(0.,px.y))+smp(u-vec2(0.,px.y)))*.25;c=max(c+clamp((c0-nb)*sp,-.35*c0,.35*c0),0.);
 if(vo>.5){float dz=min(lz(u),900.);vec2 p=u*vh-.5,f=fract(p),b=(floor(p)+.5)/vh;vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 q=textureLod(tV,b+o/vh,0.);float w=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y);w=(w+.02)*exp(-abs(q.a-dz)*7./(.6+dz*.14))+1e-5;s+=vec4(q.rgb,1.)*w;}c+=s.rgb/s.a;}c+=texture2D(tB,u).rgb*bl;c=ACESFilmicToneMapping(c*ex);float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,sat*(1.-fear*.45));c+=sh*(1.-l)*(1.-l);c*=mix(vec3(1.),hi,smoothstep(.1,.85,l));c=mix(vec3(.16),c,con);c*=1.-dot(d,d)*(.62+fear*.55);
 c=max(c,0.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));float n=fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*(.018+fear*.03);gl_FragColor=vec4(c,1.);}`,PU);
// ---- edge smoothing for tiers without multisampling
const FU={tx:{value:null},px:{value:new THREE.Vector2()}};
const fxM=pass(`varying vec2 u;uniform sampler2D tx;uniform vec2 px;float L(vec2 o){return dot(texture2D(tx,u+o*px).rgb,vec3(.299,.587,.114));}
void main(){vec3 c=texture2D(tx,u).rgb;float m=dot(c,vec3(.299,.587,.114)),n=L(vec2(0,1)),s=L(vec2(0,-1)),e=L(vec2(1,0)),w=L(vec2(-1,0)),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),r=hi-lo;if(r<max(.035,hi*.11)){gl_FragColor=vec4(c,1.);return;}
 float nw=L(vec2(-1,1)),ne=L(vec2(1,1)),sw=L(vec2(-1,-1)),se=L(vec2(1,-1));bool hz=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e)>=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);float a=hz?s:w,b=hz?n:e,g=max(abs(a-m),abs(b-m))*.25;vec2 st=hz?vec2(0.,px.y):vec2(px.x,0.);float av;if(abs(a-m)>=abs(b-m)){st=-st;av=.5*(a+m);}else av=.5*(b+m);vec2 q=u+st*.5,t=hz?vec2(px.x,0.):vec2(0.,px.y),p1=q,p2=q;float d1=0.,d2=0.;bool k1=false,k2=false;for(int i=0;i<9;i++){float z=i<3?1.:i<6?1.6:3.;if(!k1){p1-=t*z;d1=dot(textureLod(tx,p1,0.).rgb,vec3(.299,.587,.114))-av;k1=abs(d1)>=g;}if(!k2){p2+=t*z;d2=dot(textureLod(tx,p2,0.).rgb,vec3(.299,.587,.114))-av;k2=abs(d2)>=g;}if(k1&&k2)break;}
 float l1=hz?u.x-p1.x:u.y-p1.y,l2=hz?p2.x-u.x:p2.y-u.y,sh=0.;bool c1=(m<av)!=((l1<l2?d1:d2)<0.);if(c1)sh=.5-min(l1,l2)/(l1+l2);float sub=clamp(abs((2.*(n+s+e+w)+nw+ne+sw+se)/12.-m)/r,0.,1.);sub=sub*sub*(3.-2.*sub);sh=max(sh,sub*sub*.7);gl_FragColor=vec4(texture2D(tx,u+st*sh).rgb,1.);}`,FU);

// ---- water: refraction through the real depth, screen reflections, moon glitter, foam, ripples round your legs
const WU={...DU,...AIR,tN:SU.tN,ld:{value:new V3(0,1,0)},lc:{value:new THREE.Color()},lp:{value:new V3()},ll:{value:new THREE.Color()},pl:{value:new THREE.Vector4()},t:U.t,wv:{value:1},rn:{value:0},am:{value:new THREE.Color()}};
const waterM=n=>new THREE.ShaderMaterial({uniforms:WU,depthTest:false,depthWrite:false,side:THREE.DoubleSide,vertexShader:`attribute float dep;varying vec3 vW,vV;varying float vD;uniform float t,wv;
 void main(){vec3 p=position;float a=smoothstep(.1,1.2,dep)*.04*wv;p.y+=a*(sin(p.x*.9+p.z*.5+t*1.5)+sin(p.z*1.3-p.x*.4-t*1.9)*.7+sin((p.x+p.z)*2.3+t*2.6)*.4);vD=dep;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vV=(viewMatrix*w).xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 vW,vV;varying float vD;uniform sampler2D tCol,tN;uniform vec3 ld,lc,lp,ll,am;uniform vec4 pl;uniform float t,wv,rn;${DG}${AIRG}
 float hg(vec2 p){float h=texture2D(tN,p*.11+vec2(t*.008,-t*.035)).r*.5+texture2D(tN,p*.31+vec2(-t*.021,-t*.062)).g*.32+texture2D(tN,p*.83+vec2(t*.05,-t*.11)).g*.16+texture2D(tN,p*2.3-vec2(t*.09,t*.16)).b*.06;float d=distance(p,pl.xy);h+=sin(d*8.-t*9.)*exp(-d*.7)*pl.z*.16;if(rn>.5){vec2 c=floor(p*2.6),f=fract(p*2.6)-.5;float r=fract(sin(dot(c,vec2(12.99,78.23)))*43758.5),a=fract(t*1.3+r);float q=length(f+(vec2(fract(r*17.),fract(r*31.))-.5)*.5);h+=sin((q-a*.45)*50.)*exp(-abs(q-a*.45)*22.)*(1.-a)*.13;}return h*wv;}
 void main(){vec2 u=gl_FragCoord.xy/rs;float zw=-vV.z,zs=lz(u);if(zs<zw-.01)discard;vec2 p=vW.xz;float e=.045+zw*.004,h=hg(p),k=.42/(1.+zw*.022);vec3 n=normalize(vec3((h-hg(p+vec2(e,0.)))/e*k,1.,(h-hg(p+vec2(0.,e)))/e*k));vec3 V=normalize(cameraPosition-vW);
 float th=(zs-zw)*length(vV)/zw;vec2 ru=u+n.xz*vec2(.5,.5)*min(th,1.2)*.16/(1.+zw*.35);float z2=lz(ru);if(z2<zw){ru=u;z2=zs;}float th2=(z2-zw)*length(vV)/zw;vec3 bed=texture2D(tCol,ru).rgb;vec3 ab=exp(-th2*vec3(1.15,1.35,2.2));vec3 body=(am*vec3(.2,.19,.11)+lc*max(ld.y,0.)*vec3(.03,.028,.014)+ll*vec3(.05,.045,.02)/(1.+dot(lp-vW,lp-vW)))*1.1;vec3 c=bed*ab+body*(1.-ab);
 float f=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);r.y=abs(r.y)+.01;r=normalize(r);vec3 rf=textureLod(uSky,eqr(r),1.2).rgb;
 ${n?`vec3 rv=normalize((vm*vec4(r,0.)).xyz),o=vV;float j=ign(gl_FragCoord.xy),sl=.25+zw*.03;vec3 q=o;float hitA=0.;vec2 hu;for(int i=0;i<${n};i++){vec3 q0=q;q+=rv*sl*(i==0?.4+j*.6:1.);sl*=1.22;if(q.z>-.05)break;hu=pv(q);if(hu.x<0.||hu.x>1.||hu.y<0.||hu.y>1.)break;float dz=-q.z-lz(hu);if(dz>0.&&dz<sl*1.6+.4){vec3 a=q0,b=q;for(int m=0;m<4;m++){vec3 md=(a+b)*.5;if(-md.z>lz(pv(md)))b=md;else a=md;}hu=pv(b);hitA=1.;break;}}if(hitA>0.){vec2 ed=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(1.),vec2(.88),hu);rf=mix(rf,min(textureLod(tCol,hu,0.).rgb,vec3(6.)),ed.x*ed.y);}`:''}
 c=mix(c,rf,f);float sr=max(dot(r,ld),0.);c+=lc*(pow(sr,700.)*(rn>.5?3.:7.)+pow(sr,90.)*.35)*step(.02,ld.y);vec3 q3=lp-vW;float qd=length(q3);c+=ll*pow(max(dot(r,q3/qd),0.),90.)*1.4/(1.+qd*.7);
 float fo=smoothstep(.16,.0,th+(h-.5)*.12)*smoothstep(.45,.75,texture2D(tN,p*.9+vec2(0.,-t*.03)).g);c=mix(c,(am*.9+lc*.12*max(ld.y,0.))*vec3(.9,.87,.76),fo*.55);
 c=air(c,vW);c=mix(texture2D(tCol,u).rgb,c,smoothstep(0.,.05,th));gl_FragColor=vec4(c,1.);}`});
let waterMat;const waters=[];

// ---- one pooled particle system: flames, embers, smoke, mist, dust, splashes, fireflies
const PN=1100,PP=[],pg=new THREE.BufferGeometry(),pA=new Float32Array(PN*3),pC=new Float32Array(PN*4),pS=new Float32Array(PN*4);let pi=0;
for(const[n,a,s]of[['position',pA,3],['col',pC,4],['siz',pS,4]])pg.setAttribute(n,new THREE.BufferAttribute(a,s).setUsage(THREE.DynamicDrawUsage));
for(let i=0;i<PN;i++)PP.push({l:0,k:Math.random()});
const partM=new THREE.ShaderMaterial({uniforms:{...DU,...AIR,sc:{value:600},tN:SU.tN},transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
 vertexShader:'attribute vec4 col,siz;varying vec4 c,s;varying float z;varying vec3 w;uniform float sc;void main(){c=col;s=siz;w=position;vec4 v=viewMatrix*vec4(position,1.);z=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=c.a<=0.?0.:clamp(siz.x*sc/max(-v.z,.1),1.,900.);}',
 // siz: size, additive share, texture kind (0 dot, 1 smoke, 2 flame), seed
 fragmentShader:`varying vec4 c,s;varying float z;varying vec3 w;uniform sampler2D tN;${DG}${AIRG}
 void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.||c.a<=0.)discard;float k;if(s.z<.5)k=exp(-d*3.4)*(1.-d);else if(s.z<1.5){vec4 n=texture2D(tN,p*.13+s.w*7.3+vec2(0.,s.y*.1));k=(1.-d)*smoothstep(.1,.62,n.r*.75+n.g*.4-d*.42);}else{p.y=-p.y;float n=texture2D(tN,vec2(p.x*.2+s.w*9.,p.y*.16-s.w*3.)).g-.5;float x=p.x+n*.9*(p.y+1.);k=smoothstep(.62*(1.-p.y)*.62,0.,abs(x))*smoothstep(-1.,-.55,p.y)*smoothstep(1.,-.1,p.y);}
 float sf=clamp((lz(gl_FragCoord.xy/rs)-z)/(s.z<.5?.05:.45),0.,1.)*smoothstep(.12,s.z>.5&&s.z<1.5?2.2:.5,z);k*=c.a*sf*mix(airT(w).a,1.,.25);gl_FragColor=vec4(c.rgb*k,k*(1.-s.y));}`});
const partO=new THREE.Points(pg,partM);partO.frustumCulled=false;partO.renderOrder=5;partO.layers.set(1);scene.add(partO);
function emit(x,y,z,o){const p=PP[pi=(pi+1)%PN];Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,l:1,s:.1,r:1,g:1,b:1,a:1,add:1,gr:0,gw:0,dr:0,tb:0,fl:0,ty:0,k:Math.random()},o);p.L=p.l}
const J=a=>(Math.random()-.5)*2*a;
function updParts(dt){const t=U.t.value;for(let i=0;i<PN;i++){const p=PP[i];if(p.l<=0){pC[i*4+3]=0;continue}p.l-=dt;const f=1-p.dr*dt;p.vx=p.vx*f+(p.tb?Math.sin(t*2.1+i)*p.tb*dt:0);p.vz=p.vz*f+(p.tb?Math.cos(t*1.7+i*1.3)*p.tb*dt:0);p.vy=p.vy*f-p.gr*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.s+=p.gw*dt;
  const q=clamp(p.l/p.L),fd=Math.min(1,(1-q)*6)*Math.min(1,q*2.2)*(p.fl?.25+.75*Math.max(0,Math.sin(t*p.fl+i)):1);pA[i*3]=p.x;pA[i*3+1]=p.y;pA[i*3+2]=p.z;pC[i*4]=p.r;pC[i*4+1]=p.g;pC[i*4+2]=p.b;pC[i*4+3]=p.a*fd;pS[i*4]=p.s;pS[i*4+1]=p.add;pS[i*4+2]=p.ty;pS[i*4+3]=p.k+(p.ty?t*.02:0)}
 for(const n of['position','col','siz'])pg.attributes[n].needsUpdate=true}

// ---- targets and the frame
let aoP,volP;
function resizeGfx(){const s=ren.getDrawingBufferSize(new THREE.Vector2()),w=s.x,h=s.y;for(const t of[hdr,hdr2,aoT,aoT2,volT,volT2,ldr,...mips])t?.dispose();hdr?.depthTexture?.dispose();
 const dt=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);hdr=RT(w,h,{depthBuffer:true,depthTexture:dt,samples:Q.aa});hdr2=RT(w,h);const a=w/2|0,b=h/2|0;aoT=RT(a,b);aoT2=RT(a,b);volT=RT(a,b);volT2=RT(a,b);ldr=RT(w,h,{type:THREE.UnsignedByteType});mips=[];let x=w,y=h;for(let i=0;i<(gfx?6:4);i++){x/=2;y/=2;mips.push(RT(x,y))}
 aoP=Q.ao?aoM(Q.ao):null;volP=Q.vol?volM(Q.vol):null;waterMat=waterM(Q.ssr);for(const m of waters)m.material=waterMat}
let volGain=1;
function draw(){ren.info.reset();const w=hdr.width,h=hdr.height;cam.updateMatrixWorld();
 cam.layers.set(0);ren.setRenderTarget(hdr);ren.render(scene,cam);
 const th=Math.tan(cam.fov*Math.PI/360);DU.tD.value=hdr.depthTexture;DU.tCol.value=hdr.texture;DU.pj.value.set(th*cam.aspect,th,cam.near,cam.far);DU.rs.value.set(w,h);DU.cw.value.copy(cam.matrixWorld);DU.vm.value.copy(cam.matrixWorldInverse);cam.getWorldPosition(DU.cp.value);
 AU.lv.value.copy(sdir).transformDirection(cam.matrixWorldInverse);
 if(aoP){DU.rs.value.set(aoT.width,aoT.height);blit(aoP,aoT);AU.tx.value=aoT.texture;blit(aoBl,aoT2)}
 DU.rs.value.set(w,h);CU.on.value=aoP?1:0;CU.tA2.value=aoT2.texture;CU.hr.value.set(aoT2.width,aoT2.height);blit(compM,hdr2);
 cam.layers.set(1);ren.autoClear=false;ren.setRenderTarget(hdr2);ren.render(scene,cam);ren.autoClear=true;cam.layers.set(0);
 if(volP){const sm=sun2.shadow.map;VU.on.value=sm?1:0;VU.tS.value=sm?sm.texture:null;VU.sm.value=sun2.shadow.matrix;VU.ld.value.copy(sdir);VU.lc.value.copy(sun.color).multiplyScalar(sun.intensity*volGain);[lamp,...glow].forEach((l,i)=>{l.getWorldPosition(VU.pp.value[i]);VU.pc.value[i].copy(l.color).multiplyScalar(l.intensity*(i?.05:.018))});DU.rs.value.set(volT.width,volT.height);blit(volP,volT);VU.tx.value=volT.texture;blit(volBl,volT2);DU.rs.value.set(w,h)}
 let src=hdr2.texture,sw=w,sh=h;mips.forEach((m,i)=>{BU.tx.value=src;BU.px.value.set(1/sw,1/sh);BU.k.value=i?0:1;blit(downM,m);src=m.texture;sw=m.width;sh=m.height});
 ren.autoClear=false;for(let i=mips.length-1;i>0;i--){BU.tx.value=mips[i].texture;BU.px.value.set(1/mips[i].width,1/mips[i].height);blit(upM,mips[i-1])}ren.autoClear=true;
 PU.tx.value=hdr2.texture;PU.tB.value=mips[0].texture;PU.tV.value=volT2.texture;PU.px.value.set(1/w,1/h);PU.vh.value.set(volT2.width,volT2.height);PU.vo.value=volP?1:0;blit(gradeM,ldr);FU.tx.value=ldr.texture;FU.px.value.set(1/w,1/h);blit(fxM,null)}
