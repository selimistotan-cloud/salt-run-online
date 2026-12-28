// The plain: heights, roads, river, the painted ground and the grass.
const R=300; // playable radius
const PL={
 home:{n:'Rancho',x:0,z:0,r:17},hut:{n:'Fisher’s hut',x:58,z:-34,r:9},corral:{n:'Cattle pen',x:-95,z:115,r:20},
 mill:{n:'Windmill',x:35,z:200,r:12},tree:{n:'Hanging samán',x:-35,z:-215,r:13},sugar:{n:'Sugar mill',x:205,z:95,r:19},
 village:{n:'Empty village',x:175,z:-150,r:34},chapel:{n:'Chapel',x:-140,z:-120,r:15},grave:{n:'Graveyard',x:-205,z:-55,r:17},palms:{n:'Palm swamp',x:-215,z:130,r:26}};
const PLA=Object.entries(PL).map(([k,p])=>Object.assign(p,{k}));
const ROADS=[['home','hut'],['home','corral'],['corral','mill'],['home','chapel'],['chapel','grave'],['chapel','tree'],['corral','palms'],['home',[116,40]],[[116,40],'sugar'],['tree',[56,-130]],[[56,-130],'village'],['village','sugar'],['grave','palms']].map(r=>r.map(p=>typeof p=='string'?[PL[p].x,PL[p].z]:p));
const riverX=z=>95+40*Math.sin(z*.013),BR=[40,-130],TV={x:-62,z:44};
const WATER=-.55,POOL=.12;
const roadE=(x,z)=>{let m=1e9;const w=(vn(x*.03,z*.03)-.5)*9;for(const[[a,b],[c,d]]of ROADS){const ex=c-a,ez=d-b,t=clamp(((x-a)*ex+(z-b)*ez)/(ex*ex+ez*ez)),k=Math.sin(t*Math.PI)*w;m=Math.min(m,Math.hypot(x-a-ex*t+k,z-b-ez*t+k))}return m};
const S0=384,GN=1024,GC=.75; // map half-size, cells, cell size
let RD;const roadGrid=()=>{const n=257;RD=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++)RD[j*n+i]=roadE(i*3-S0,j*3-S0)};
const roadD=(x,z)=>{const u=clamp((x+S0)/3,0,255.99),v=clamp((z+S0)/3,0,255.99),i=u|0,j=v|0,f=u-i,g=v-j,q=j*257+i;return(RD[q]*(1-f)+RD[q+1]*f)*(1-g)+(RD[q+257]*(1-f)+RD[q+258]*f)*g};
const raw=(x,z)=>(fbm(x*.011+3,z*.011+8)-.5)*13+1.6+(vn(x*.13+50,z*.13)-.5)*.75;
for(const p of PLA)p.y=Math.max(.7,raw(p.x,p.z));
function H0(x,z){let h=raw(x,z),fl=1;for(const p of PLA){const a=x-p.x,b=z-p.z,d2=a*a+b*b,r=p.r;if(d2<r*r*4){const s=smooth(r,r*2,Math.sqrt(d2));h=lerp(p.y,h,s);fl=Math.min(fl,s)}}
 const rd=Math.abs(x-riverX(z));if(rd<34)h=lerp(-2.1,Math.max(h,.6),smooth(5,24,rd));
 const pd=Math.hypot(x-PL.palms.x,z-PL.palms.z);if(pd<30)h=Math.min(h,lerp(-.35+vn(x*.2,z*.2)*.9,h,smooth(16,30,pd)));
 const wr=roadD(x,z);h+=(vn(x*.45,z*.45+9)-.5)*.2*(.25+.75*fl);if(wr<2.6)h-=.09*(1-smooth(.4,2.6,wr))+.035*Math.cos(clamp(wr,0,2)*4.2);
 return h+smooth(R+4,R+45,Math.hypot(x,z))*9}
let HG;const HN=GN+1;
// the same triangles the mesh uses, so feet, logs and grass all sit exactly on the ground
const H=(x,z)=>{const u=clamp((x+S0)/GC,0,GN-.001),v=clamp((z+S0)/GC,0,GN-.001),i=u|0,j=v|0,f=u-i,g=v-j,q=j*HN+i,a=HG[q],b=HG[q+1],c=HG[q+HN],d=HG[q+HN+1];return f+g<1?a+(b-a)*f+(c-a)*g:d+(c-d)*(1-f)+(b-d)*(1-g)};
const tall0=(x,z)=>{for(const p of PLA)if(Math.hypot(x-p.x,z-p.z)<p.r*.95)return 0;if(Math.abs(x-riverX(z))<13)return 0;const n=vn(x*.035+40,z*.035)*.65+vn(x*.11,z*.11+70)*.35;return smooth(.44,.53,n)*smooth(2.5,5,roadD(x,z))};
let SP,tSplat,tHeight;
const tallD=(x,z)=>{const u=clamp((x+S0)/GC-.5,0,GN-1.01),v=clamp((z+S0)/GC-.5,0,GN-1.01),i=u|0,j=v|0,f=u-i,g=v-j,q=(j*GN+i)*4+2;return((SP[q]*(1-f)+SP[q+4]*f)*(1-g)+(SP[q+GN*4]*(1-f)+SP[q+GN*4+4]*f)*g)/255};
const DECK=1.05,onDeck=(x,z)=>BR.some(b=>Math.abs(z-b)<1.7&&Math.abs(x-riverX(b))<15);
const gy=(x,z)=>onDeck(x,z)?Math.max(DECK,H(x,z)):H(x,z);

// ---- collision
const GR=new Map(),gk=(x,z)=>Math.floor(x/8)*1000+Math.floor(z/8);
function solid(o){const x0=o.r?o.x-o.r:o.x0,x1=o.r?o.x+o.r:o.x1,z0=o.r?o.z-o.r:o.z0,z1=o.r?o.z+o.r:o.z1;for(let i=Math.floor((x0-1)/8);i<=Math.floor((x1+1)/8);i++)for(let j=Math.floor((z0-1)/8);j<=Math.floor((z1+1)/8);j++){const k=i*1000+j;GR.has(k)||GR.set(k,[]);GR.get(k).push(o)}}
const circ=(x,z,r)=>LD<.6||solid({x,z,r}),rect=(x,z,w,d)=>LD<.6||solid({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
function collide(p,r){for(const o of GR.get(gk(p.x,p.z))||[]){if(o.r){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz)||.01,m=o.r+r;if(d<m){p.x=o.x+dx/d*m;p.z=o.z+dz/d*m}}else{const cx=clamp(p.x,o.x0,o.x1),cz=clamp(p.z,o.z0,o.z1),dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz);if(d<r){if(d>.001){p.x=cx+dx/d*r;p.z=cz+dz/d*r}else{const l=p.x-o.x0,q=o.x1-p.x,u=p.z-o.z0,v=o.z1-p.z,m=Math.min(l,q,u,v);if(m==l)p.x=o.x0-r;else if(m==q)p.x=o.x1+r;else if(m==u)p.z=o.z0-r;else p.z=o.z1+r}}}}}

// ---- build the maps in slices so the loading bar can move
const shade=[]; // tree shade stamps {x,z,r}
const gjobs=[roadGrid,()=>{HG=new Float32Array(HN*HN)},...[0,1,2,3,4,5].map(k=>()=>{for(let j=Math.floor(HN*k/6);j<Math.floor(HN*(k+1)/6);j++)for(let i=0;i<HN;i++)HG[j*HN+i]=H0(i*GC-S0,j*GC-S0)}),
 ()=>{const d=new Float32Array(HN*HN*4);for(let j=0;j<HN;j++)for(let i=0;i<HN;i++){const q=j*HN+i,a=HG[j*HN+Math.min(GN,i+1)]-HG[j*HN+Math.max(0,i-1)],b=HG[Math.min(GN,j+1)*HN+i]-HG[Math.max(0,j-1)*HN+i],l=Math.hypot(a,b,2*GC);d[q*4]=HG[q];d[q*4+1]=-a/l;d[q*4+2]=-b/l;d[q*4+3]=0}
  tHeight=new THREE.DataTexture(d,HN,HN,THREE.RGBAFormat,THREE.FloatType);tHeight.needsUpdate=true}];
const splatJobs=[()=>{SP=new Uint8Array(GN*GN*4)},...[0,1,2,3,4,5].map(k=>()=>{for(let j=Math.floor(GN*k/6);j<Math.floor(GN*(k+1)/6);j++)for(let i=0;i<GN;i++){const x=(i+.5)*GC-S0,z=(j+.5)*GC-S0,q=(j*GN+i)*4,n=vn(x*.3,z*.3),m=vn(x*1.1+4,z*1.1);
  const rd=roadD(x,z);let e=1-smooth(.9,2.5,rd+(n-.5)*1.2+(m-.5)*.7);for(const p of PLA){if(p.k=='palms'||p.k=='tree')continue;const d=Math.hypot(x-p.x,z-p.z);if(d<p.r)e=Math.max(e,(1-smooth(p.r*.42,p.r*.95,d+(n-.5)*6))*.96)}
  const w=Math.abs(x-riverX(z)),pd=Math.hypot(x-PL.palms.x,z-PL.palms.z);let g=1-smooth(10.5,17,w+(n-.5)*4);if(pd<32)g=Math.max(g,1-smooth(.15,.55,H(x,z)+(n-.5)*.3));SP[q]=e*255;SP[q+1]=g*255;SP[q+2]=tall0(x,z)*255;SP[q+3]=smooth(.62,.74,vn(x*.02+77,z*.02))*170}}),
 ()=>{for(const s of shade){const r=s.r,i0=Math.max(0,((s.x-r+S0)/GC)|0),i1=Math.min(GN-1,((s.x+r+S0)/GC)|0),j0=Math.max(0,((s.z-r+S0)/GC)|0),j1=Math.min(GN-1,((s.z+r+S0)/GC)|0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot((i+.5)*GC-S0-s.x,(j+.5)*GC-S0-s.z)/r;if(d<1){const q=(j*GN+i)*4+3;SP[q]=Math.min(255,SP[q]+(1-smooth(.25,1,d))*200)}}}
  tSplat=new THREE.DataTexture(SP,GN,GN,THREE.RGBAFormat);tSplat.minFilter=tSplat.magFilter=THREE.LinearFilter;tSplat.needsUpdate=true}];

// ---- ground mesh: tiles that read the height map, coarser with distance, skirts hide the seams
const GU={tH:{value:null},tS:{value:null},uG0:{value:new THREE.Color(.22,.17,.065)},uG1:{value:new THREE.Color(.3,.215,.085)}};
const HGT=`uniform highp sampler2D tH;uniform sampler2D tS;
vec4 hf(ivec2 p){return texelFetch(tH,clamp(p,ivec2(0),ivec2(${GN})),0);}
float hgt(vec2 w){vec2 q=(w+${S0}.)/${GC};ivec2 i=ivec2(floor(q));vec2 f=fract(q);float a=hf(i).x,b=hf(i+ivec2(1,0)).x,c=hf(i+ivec2(0,1)).x,d=hf(i+ivec2(1,1)).x;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
`;
let groundMat;const TILE=64,tilesG=[],lodG=[];
function groundM(){const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,SU,GU,{uIn:{value:1}});
 s.vertexShader=('varying vec3 vWp;varying vec3 vWn;\n'+HGT+s.vertexShader).replace('#include <beginnormal_vertex>',`vec2 wx=modelMatrix[3].xz+position.xz;vec4 hh=hf(ivec2(floor((wx+${S0}.)/${GC}+.5)));vec3 objectNormal=vec3(hh.y,sqrt(max(0.,1.-hh.y*hh.y-hh.z*hh.z)),hh.z);`).replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,hh.x-position.y*1.6,position.z);vWn=objectNormal;').replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n#define RELIEF\n#define POM ${Q.pom}\nvarying vec3 vWn;uniform sampler2D tS;uniform vec3 uG0,uG1;float gGr=0.;\n${SURF.replace(/varying vec2 vU2[^\n]*\n/,'varying vec3 vWp;\n')}${AIRG}`).replace('#include <normal_fragment_maps>',`
 {float dist=length(vViewPosition);vec4 sp=texture2D(tS,(vWp.xz+${S0}.)/${2*S0}.),mv=texture2D(tN,vWp.xz*.031),mf=texture2D(tN,vWp.xz*.19);float e=(mf.r-.5)*.5;
 vec4 w;w.z=smoothstep(.3,.7,sp.g+e);w.x=smoothstep(.3,.7,sp.r+e)*(1.-w.z);w.w=smoothstep(.35,.75,sp.a+e)*(1.-w.z)*(1.-w.x);w.y=max(0.,1.-w.x-w.z-w.w);
 int a=0;if(w.y>w[a])a=1;if(w.z>w[a])a=2;if(w.w>w[a])a=3;int b=a==0?1:0;for(int i=0;i<4;i++)if(i!=a&&w[i]>w[b])b=i;ivec4 L4=ivec4(${L.dirt},${L.litter},${L.mud},${L.leaves});int la=L4[a],lb=L4[b];float wb=w[b]/(w[a]+w[b]+1e-4);
 vec2 P=vWp.xz,px=dFdx(P),py=dFdy(P);rL=la;float sa=uLP[la].x,sb=uLP[lb].x;rUv=P*sa;rDx=px*sa;rDy=py*sa;vec3 gN=normalize(vWn);rM=mat3((viewMatrix*vec4(1.,0.,0.,0.)).xyz,(viewMatrix*vec4(0.,0.,1.,0.)).xyz,normal);
 #if POM>0
 float fd=smoothstep(7.,2.5,dist);if(fd>0.){vec3 V=normalize(cameraPosition-vWp);rD=uLP[la].y*fd*(1.-wb);const float N=float(POM);vec2 st=-V.xz/(max(V.y,0.)+.25)*rD/N;float h=1.,s=textureGrad(tA,vec3(rUv,float(la)),rDx,rDy).a,q=s;for(int i=0;i<POM;i++){if(s>=h)break;h-=1./N;rUv+=st;q=s;s=textureGrad(tA,vec3(rUv,float(la)),rDx,rDy).a;}float a1=s-h,a0=h+1./N-q;rUv-=st*clamp(a1/(a1+a0+1e-4),0.,1.);}
 #endif
 vec4 A=textureGrad(tA,vec3(rUv,float(la)),rDx,rDy),B=textureGrad(tB,vec3(rUv,float(la)),rDx,rDy);rH=A.a;float k=0.;
 if(wb>.02){vec2 u2=P*sb;vec4 A2=textureGrad(tA,vec3(u2,float(lb)),px*sb,py*sb),B2=textureGrad(tB,vec3(u2,float(lb)),px*sb,py*sb);k=clamp((A2.a+wb*1.6-A.a-(1.-wb)*1.6)*2.5+.5,0.,1.);A=mix(A,A2,k);B=mix(B,B2,k);rD*=1.-k;}
 vec3 al=A.rgb*A.rgb;float fr=smoothstep(5.,26.,dist);if(fr>0.){vec2 u3=mat2(.8,.6,-.6,.8)*P*sa*.21;vec3 c=textureGrad(tA,vec3(u3,float(la)),rDx*.21,rDy*.21).rgb;al=mix(al,c*c,fr*.55);}
 al*=.55+.9*mv.r;al*=mix(vec3(1.08,.96,.84),vec3(.92,1.,1.04),mv.g);
 float gw=w.y+w.w*.4;vec3 gc=mix(uG0,uG1,smoothstep(.2,.7,sp.b))*(.45+1.1*mf.r*(.6+.8*mv.b));al=mix(al,gc,gw*smoothstep(20.,78.,dist)*.92);
 vec3 n=unN(B.xy);n.xy*=mix(1.,.35,fr);vec3 wn=normalize(vec3(gN.x/gN.y+n.x/n.z,1.,gN.z/gN.y+n.y/n.z));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
 float nr=smoothstep(70.,25.,dist),sg=sp.b*nr;gCav=B.a;gAO=B.a*mix(1.,.38,sg)*mix(1.,.62,w.w*nr);al*=mix(1.,.55,sg);
 float wt=uWet;float pd=wt*smoothstep(.52,.6,mv.b*.5+mf.g*.5)*(1.-w.y*.7);al*=mix(1.,.48,wt);roughnessFactor=mix(mix(B.z,min(B.z,.55),wt),.07,pd);normal=normalize(mix(normal,(viewMatrix*vec4(gN,0.)).xyz,pd*.92));
 float shore=smoothstep(.22,.0,vWp.y+.55)*step(.3,sp.g);al*=1.-shore*.45;roughnessFactor=mix(roughnessFactor,.3,shore);
 gGr=gw;diffuseColor.rgb=al;metalnessFactor=0.;}`).replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;reflectedLight.directDiffuse*=mix(.45,1.,gCav);reflectedLight.directSpecular*=gCav;`).replace('#include <fog_fragment>','gl_FragColor=vec4(air(gl_FragColor.rgb,vWp),1.-gGr*.85);')};
 m.customProgramCacheKey=()=>'ground'+Q.pom;PBR.push(m);return m}
function buildGround(){GU.tH.value=tHeight;GU.tS.value=tSplat;groundMat=groundM();const n=TILE,P=[],id=(i,j)=>j*(n+1)+i;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)P.push(i*GC,0,j*GC);const sk=[[],[],[],[]];for(let i=0;i<=n;i++){for(const[e,a,b]of[[0,i,0],[1,i,n],[2,0,i],[3,n,i]]){sk[e].push(P.length/3);P.push(a*GC,1,b*GC)}}
 const pos=new THREE.Float32BufferAttribute(P,3),nor=new THREE.Float32BufferAttribute(new Float32Array(P.length),3);for(const st of[1,2,4,8]){const I=[];for(let j=0;j<n;j+=st)for(let i=0;i<n;i+=st){const a=id(i,j),b=id(i+st,j),c=id(i,j+st),d=id(i+st,j+st);I.push(a,c,b,b,c,d)}for(let i=0;i<n;i+=st){const q=(a,b,c,d)=>I.push(a,b,c,b,d,c);q(id(i,0),id(i+st,0),sk[0][i],sk[0][i+st]);q(id(i+st,n),id(i,n),sk[1][i+st],sk[1][i]);q(id(0,i+st),id(0,i),sk[2][i+st],sk[2][i]);q(id(n,i),id(n,i+st),sk[3][i],sk[3][i+st])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',pos);g.setAttribute('normal',nor);g.setIndex(I);g.boundingSphere=new THREE.Sphere(new V3(n*GC/2,2,n*GC/2),n*GC*.72+4);lodG.push(g)}
 for(let j=0;j<GN/n;j++)for(let i=0;i<GN/n;i++){const m=new THREE.Mesh(lodG[3],groundMat);m.position.set(i*n*GC-S0,0,j*n*GC-S0);m.receiveShadow=true;m.renderOrder=20;scene.add(m);tilesG.push(m)}}

// ---- grass: every blade is a curved strip placed by the graphics card
const GB=8,GMAX=7200,grassU={...SU,...GU,s0:{value:null},s1:{value:null},m0:{value:null},m1:{value:null},sL:{value:null},hasS:{value:0},ld:{value:new V3()},lc:{value:new THREE.Color()},aT:{value:new THREE.Color()},aB:{value:new THREE.Color()},pp:{value:[new V3(),new V3(),new V3()]},pc:{value:[0,1,2].map(()=>new THREE.Color())},pr:{value:[24,16,16]},lS:{value:0},ln:{value:new THREE.Vector4(.12,22,512,0)},ps:{value:[new THREE.Vector4(),new THREE.Vector4()]},gr:{value:76},pU:{value:0}};
const grassV=`attribute vec4 aI;varying vec3 vL,vC;varying vec4 vF;varying float vT,vP,vS;uniform sampler2D tN,s0,s1,sL;uniform mat4 m0,m1;uniform float uT,uW,hasS,lS,gr,pU;uniform vec3 ld,lc,aT,aB,pp[3],pc[3],uG0,uG1;uniform float pr[3];uniform vec4 ln,ps[2];
#include <packing>
${HGT}${AIRG}
float tc(sampler2D m,vec3 c){return step(c.z,unpackRGBAToDepth(texture2D(m,c.xy)));}
vec2 cuv(vec3 v,float ty){vec3 a=abs(v);float s=1./max(a.x,max(a.y,a.z));a*=s;v*=s*(1.-2.*ty);vec2 p=v.xy;float o=1.-1.5*ty;if(a.z>=o){if(v.z>0.)p.x=4.-v.x;}else if(a.x>=o){float q=sign(v.x);p.x=v.z*q+2.*q;}else if(a.y>=o){float q=sign(v.y);p.x=v.x+2.*q+2.;p.y=v.z*q-2.;}return vec2(.125,.25)*p+vec2(.375,.75);}
void main(){vec2 p=modelMatrix[3].xz+aI.xy*${GB}.;vec4 sp=texture2D(tS,(p+${S0}.)/${2*S0}.);float d=distance(p,cameraPosition.xz);vec4 n1=textureLod(tN,p*.043,0.),n2=textureLod(tN,p*.21,0.);
 float r1=aI.z,fr=aI.w,r2=fract(r1*57.31),r3=fract(r1*131.7),r4=fract(r1*311.1),t=position.y;
 float reed=smoothstep(.25,.6,sp.g)*smoothstep(.98,.7,sp.g),tall=max(smoothstep(.2,.7,sp.b),reed);
 float base=(1.-smoothstep(.22,.62,sp.r))*(1.-smoothstep(.55,.9,sp.g)*(1.-reed))*(1.-smoothstep(.35,1.,sp.a)*.72);
 float dn=base*mix(.2+.42*smoothstep(.3,.62,n1.g),1.,tall)*mix(1.,.3+.7*step(.45,n2.g),reed);
 float kd=mix(1.,.42,smoothstep(8.,22.,d))*mix(1.,.3,smoothstep(22.,52.,d))*smoothstep(gr,gr*.72,d);
 float al=step(r2,dn)*smoothstep(kd,kd*.82,fr);float y=hgt(p);al*=step(-.9,y);
 float hh=mix(.11+.22*r3*r3+.13*n1.r,(1.02+.78*r3)*(.78+.44*n1.b),tall)*(1.-.3*smoothstep(.2,.9,sp.a));hh*=al*smoothstep(.12,.75,d);
 if(hh<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
 float plume=step(.955,r4)*tall*(1.-reed);
 float an=r2*6.2831+n1.r*4.;vec2 dr=vec2(cos(an),sin(an)),sd=vec2(-dr.y,dr.x);vec3 vd=normalize(cameraPosition-vec3(p.x,y+hh*.5,p.y));vec2 cr=normalize(vec2(-vd.z,vd.x)+1e-4);if(dot(cr,sd)<0.)cr=-cr;sd=normalize(mix(sd,cr,.62));
 float lean=(.16+.62*r3*r1)*(plume>.5?.35:1.);float g=textureLod(tN,p*.0045-uT*vec2(.021,.012),0.).r,g2=textureLod(tN,p*.03-uT*vec2(.11,.06),0.).g;float wd=((g-.3)*1.25+(g2-.45)*.55+sin(uT*2.6+p.x*.7+r1*6.)*.05)*uW*(.35+.65*tall);
 vec2 bn=dr*lean+vec2(.86,.5)*wd;float fl=0.;for(int i=0;i<2;i++){vec2 q=p-ps[i].xz;float ql=length(q)+1e-3,f=smoothstep(ps[i].w,ps[i].w*.25,ql)*step(abs(ps[i].y-y),2.5);bn+=q/ql*f*1.25;fl=max(fl,f);}
 float cv=t*t;vec3 w=vec3(p.x,y-.03,p.y);w.xz+=bn*hh*cv;w.y+=hh*(t-.22*dot(bn,bn)*cv)*(1.-.45*fl);
 float wi=(.0042+.0046*r4)*mix(.8,1.25,tall)*pow(max(kd,.02),-.62)*(1.+d*mix(.03,.012,tall));float pf=plume>.5?mix(.42,1.,step(.7,t))*(t>.7?1.75*sin((t-.66)*8.6):1.):(1.-t*t*.92);w.xz+=sd*position.x*wi*pf*(.55+.45*smoothstep(0.,.25,t+.12));
 vec3 tg=normalize(vec3(2.*t*bn.x,1.,2.*t*bn.y)),sN=vec3(sd.x,0.,sd.y),fn=normalize(cross(sN,tg)+sN*position.x*.55);if(dot(fn,vd)<0.)fn=-fn;vec3 N=normalize(fn*.75+vec3(0.,.62,0.));
 float occ=mix(mix(.72,.1,tall),1.,pow(t,mix(.8,1.25,tall)))*mix(1.,.72,tall*(1.-t));
 float sh=1.;if(hasS>.5){vec3 q=w+N*.03;vec3 a=(m0*vec4(q,1.)).xyz,b=(m1*vec4(q,1.)).xyz;vec2 e=abs(a.xy-.5);if(max(e.x,e.y)<.47){a.z-=.0006;sh=(tc(s0,a)+tc(s0,a+vec3(.0009,.0005,0.))+tc(s0,a+vec3(-.0006,.0009,0.)))/3.;}else{e=abs(b.xy-.5);if(max(e.x,e.y)<.49){b.z-=.0012;sh=tc(s1,b);}}}
 float nl=dot(N,ld),bk=pow(max(dot(-vd,ld),0.),5.);vec3 L=lc*sh*(max(nl*.72+.28,0.)*.32+bk*(.25+t)*.85*vec3(1.1,1.,.5))*mix(.3,1.,occ);L+=mix(aB,aT,N.y*.5+.5)*occ;
 for(int i=0;i<3;i++){vec3 lv=pp[i]-w;float d2=dot(lv,lv),c2=pr[i]*pr[i];if(d2<c2){vec3 l=lv/sqrt(d2);float q=1.-d2*d2/(c2*c2),at=q*q/(d2*.6+sqrt(d2)*.9+1.2);if(i==0&&lS>.5){vec3 lp=-lv;float dp=(sqrt(d2)-ln.x)/(ln.y-ln.x)-.006;at*=step(dp,unpackRGBAToDepth(texture2D(sL,cuv(normalize(lp),1./(ln.z*2.)))));}L+=pc[i]*at*(max(dot(N,l)*.7+.3,0.)*.32+pow(max(dot(-vd,l),0.),4.)*.5)*mix(.35,1.,occ);}}
 vec3 c0=mix(uG0,uG1,tall);c0=mix(c0,vec3(.13,.17,.045),smoothstep(.45,.72,n1.r)*(1.-tall*.45)*.75);c0=mix(c0,vec3(.1,.15,.04),reed*.8);vec3 dry=vec3(.52,.4,.19);c0=mix(c0,dry,r3*r3*.75);c0*=mix(.86+.28*r4,.7+.6*r4,tall);vec3 rt=c0*mix(vec3(.74,.68,.6),vec3(.42,.36,.3),tall);vC=mix(rt,c0,smoothstep(0.,.55,t));vC=mix(vC,dry*1.15,smoothstep(.72,1.,t)*(.3+.6*r2));if(plume>.5&&t>.6)vC=vec3(.6,.46,.3)*(.65+.5*r1);
 vL=L;vS=t+r1*3.;vT=position.x;vP=plume*step(.68,t);vF=airT(w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const grassF=`varying vec3 vL,vC;varying vec4 vF;varying float vT,vP,vS;void main(){float e=1.;if(vP>.02){float q=vS*620.;e=mix(fract(sin(floor(q)*91.7+sign(vT)*3.1)*4375.5),fract(sin(floor(q+1.)*91.7+sign(vT)*3.1)*4375.5),smoothstep(0.,1.,fract(q)));if(abs(vT)>.3+.62*e)discard;}vec3 c=vC*(1.-.28*smoothstep(.35,0.,abs(vT)))*vL*(.75+.25*e);gl_FragColor=vec4(mix(vF.rgb,c,vF.a),0.);}`;
let grassM;const GGe=[[],[],[]],blocks=new Map();let gHas;const NBK=6;
function buildGrass(){const n=GMAX,a=new Float32Array(n*4);seed=99;for(let i=0;i<n;i++){a[i*4]=rnd();a[i*4+1]=rnd();a[i*4+2]=rnd();a[i*4+3]=(i+.5)/n}const ia=new THREE.InstancedBufferAttribute(a,4);
 [5,3,1].forEach((sg,l)=>{const P=[],I=[];for(let i=0;i<sg;i++){const t=i/sg;P.push(-1,t,0,1,t,0)}P.push(0,1,0);for(let i=0;i<sg-1;i++){const q=i*2;I.push(q,q+1,q+2,q+1,q+3,q+2)}const q=(sg-1)*2;I.push(q,q+1,q+2);const pa=new THREE.Float32BufferAttribute(P,3);for(let b=0;b<NBK;b++){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',pa);g.setAttribute('aI',ia);g.setIndex(I);g.boundingSphere=new THREE.Sphere(new V3(GB/2,.6,GB/2),GB*.74+1.6);GGe[l].push(g)}});
 grassM=new THREE.ShaderMaterial({uniforms:grassU,vertexShader:grassV,fragmentShader:grassF,side:THREE.DoubleSide});
 const m=2*S0/GB;gHas=new Uint8Array(m*m);const st=Math.round(GB/GC);for(let j=0;j<m;j++)for(let i=0;i<m;i++){let ok=0;const x0=Math.round(i*GB/GC),z0=Math.round(j*GB/GC);for(let b=0;b<st&&!ok;b+=2)for(let c=0;c<st;c+=2){const q=(Math.min(GN-1,z0+b)*GN+Math.min(GN-1,x0+c))*4;if(SP[q]<140&&SP[q+1]<235){ok=1;break}}gHas[j*m+i]=ok}}
const kdF=d=>lerp(1,.42,smooth(8,22,d))*lerp(1,.3,smooth(22,52,d));
function updGrass(px,pz){const m=2*S0/GB,rr0=Q.gr,ci=Math.floor((px+S0)/GB),cj=Math.floor((pz+S0)/GB),n=Math.ceil(rr0/GB)+1,seen=new Set();for(let l=0;l<3;l++)for(let b=0;b<NBK;b++)GGe[l][b].instanceCount=Math.max(1,Math.round(GMAX*Math.min(1,Q.grass*.62)*[1,.8,.6,.42,.26,.13][b]));grassU.gr.value=rr0;
 for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){if(i<0||j<0||i>=m||j>=m||!gHas[j*m+i])continue;const x=i*GB-S0,z=j*GB-S0,dx=Math.max(x-px,0,px-x-GB),dz=Math.max(z-pz,0,pz-z-GB),d=Math.hypot(dx,dz);if(d>rr0)continue;const k=i*1000+j;seen.add(k);let o=blocks.get(k);if(!o){o=new THREE.Mesh(GGe[2][0],grassM);o.position.set(x,H(x+GB/2,z+GB/2),z);o.renderOrder=10;scene.add(o);blocks.set(k,o)}
  const kd=kdF(d),fr=[1,.8,.6,.42,.26,.13];let b=0;while(b<NBK-1&&fr[b+1]>=kd*.99)b++;o.geometry=GGe[d<9?0:d<27?1:2][b]}
 for(const[k,o]of blocks)if(!seen.has(k)){scene.remove(o);blocks.delete(k)}
 for(const t of tilesG){const d=Math.hypot(t.position.x+24-px,t.position.z+24-pz);t.geometry=lodG[d<64?0:d<130?1:d<230?2:3]}}
function grassFrame(){const g=grassU,has=sun.shadow.map&&sun2.shadow.map;g.hasS.value=has?1:0;if(has){g.s0.value=sun.shadow.map.texture;g.s1.value=sun2.shadow.map.texture;g.m0.value=sun.shadow.matrix;g.m1.value=sun2.shadow.matrix}else{g.m0.value??=new THREE.Matrix4();g.m1.value??=new THREE.Matrix4()}
 g.ld.value.copy(sdir);g.lc.value.copy(sun.color).multiplyScalar(sun.intensity);const L3=lamp.shadow.map;g.lS.value=L3&&lamp.intensity>.01?1:0;g.sL.value=L3?L3.texture:null;g.ln.value.set(lamp.shadow.camera.near,lamp.shadow.camera.far,lamp.shadow.mapSize.x,0);
 [lamp,...glow].forEach((l,i)=>{l.getWorldPosition(g.pp.value[i]);g.pc.value[i].copy(l.color).multiplyScalar(l.intensity);g.pr.value[i]=l.distance})}
