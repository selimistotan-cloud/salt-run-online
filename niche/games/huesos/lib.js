// Toolbox: maths, seeded random, noise, mesh building with real UVs, and signed-distance sculpting.
const $=i=>document.getElementById(i),V3=THREE.Vector3,TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},rr=(a,b)=>a+rnd()*(b-a),pick=a=>a[rnd()*a.length|0];
const hsh=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const vn=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return lerp(lerp(hsh(a,b),hsh(a+1,b),u),lerp(hsh(a,b+1),hsh(a+1,b+1),u),v)};
const fbm=(x,y)=>vn(x,y)*.55+vn(x*2.1+9,y*2.1)*.3+vn(x*4.3,y*4.3+5)*.15;
const hs3=(x,y,z)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
// 3D value noise, 0..1
const n3=(x,y,z)=>{const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);let u=x-a,v=y-b,w=z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 return lerp(lerp(lerp(hs3(a,b,c),hs3(a+1,b,c),u),lerp(hs3(a,b+1,c),hs3(a+1,b+1,c),u),v),lerp(lerp(hs3(a,b,c+1),hs3(a+1,b,c+1),u),lerp(hs3(a,b+1,c+1),hs3(a+1,b+1,c+1),u),v),w)};
const f3=(x,y,z)=>n3(x,y,z)*.6+n3(x*2.1+3,y*2.1,z*2.1)*.28+n3(x*4.3,y*4.3+7,z*4.3)*.12;

// texture layers, shared by the baker, the materials and the models
const L={dirt:0,litter:1,mud:2,rock:3,bark:4,wood:5,rings:6,plaster:7,brick:8,thatch:9,cloth:10,skin:11,metal:12,palm:13,clay:14,weave:15,bone:16,leaves:17,fur:18,linen:19};
const TRI=32; // add to a layer to project it from three sides instead of using UVs

const C3=new THREE.Color(),lin=c=>{C3.set(c);return[C3.r,C3.g,C3.b]};
const vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vadd=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],vcross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vlen=a=>Math.hypot(a[0],a[1],a[2]),vnorm=a=>{const l=vlen(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},vdot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

// A Kit collects surfaces. Each vertex carries position, normal, uv in metres, tint, and x = (layer, occlusion, moss/dirt, flex).
let LD=1; // detail multiplier: the same builders also make the far-away and shadow-only versions
class Kit{
 constructor(){this.P=[];this.N=[];this.T=[];this.X=[];this.C=[];this.I=[];this.m=null;this.st=[]}
 get n(){return this.P.length/3}
 push(x=0,y=0,z=0,ry=0,rx=0,rz=0,s=1){const m=new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),Array.isArray(s)?new V3(...s):new V3(s,s,s));this.st.push([this.m,this.nm]);this.m=this.m?this.m.clone().multiply(m):m;this.nm=new THREE.Matrix3().getNormalMatrix(this.m).elements;return this}
 pop(){[this.m,this.nm]=this.st.pop()||[null,null];return this}
 v(p,n,u,w,o,c){let[x,y,z]=p,[a,b,d]=n;if(this.m){const e=this.m.elements,X=x,Y=y,Z=z,A=a,B=b,D=d;x=e[0]*X+e[4]*Y+e[8]*Z+e[12];y=e[1]*X+e[5]*Y+e[9]*Z+e[13];z=e[2]*X+e[6]*Y+e[10]*Z+e[14];const q=this.nm;a=q[0]*A+q[3]*B+q[6]*D;b=q[1]*A+q[4]*B+q[7]*D;d=q[2]*A+q[5]*B+q[8]*D;const l=Math.hypot(a,b,d)||1;a/=l;b/=l;d/=l}
  this.P.push(x,y,z);this.N.push(a,b,d);this.T.push(u,w);this.X.push(o.l||0,o.ao??1,o.ms||0,o.fx||0);this.C.push(c[0],c[1],c[2]);return this.P.length/3-1}
 // surface patch from fn(u,v) -> [x,y,z,uvx,uvy,ao?,moss?,flex?]; normals come from the displaced shape itself
 grid(nu,nv,fn,o={}){const c=lin(o.c??0xffffff),g=[],W=o.wrap;for(let j=0;j<=nv;j++){const r=[];for(let i=0;i<=nu;i++)r.push(fn(i/nu,j/nv));g.push(r)}const base=this.n;
  const nm=[];for(let j=0;j<=nv;j++){const r=[];for(let i=0;i<=nu;i++){const a=W?g[j][(i+1)%nu||0]:g[j][Math.min(nu,i+1)],b=W?g[j][(i-1+nu)%nu]:g[j][Math.max(0,i-1)],d=g[Math.min(nv,j+1)][i],e=g[Math.max(0,j-1)][i];let n=vcross(vsub(a,b),vsub(d,e));n=vlen(n)<1e-10?null:vnorm(n);if(n&&o.flip)n=[-n[0],-n[1],-n[2]];r.push(n)}nm.push(r)}
  const av=j=>{const s=[0,0,0];for(const n of nm[j]||[])if(n)for(let q=0;q<3;q++)s[q]+=n[q];return vlen(s)>1e-6?vnorm(s):null};
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=g[j][i];let n=nm[j][i]||(j==0?av(1):j==nv?av(nv-1):null)||o.n0||[0,1,0];
   this.v(p,n,p[3],p[4],{l:o.l,ao:(p[5]??1)*(o.ao??1),ms:p[6]??o.ms,fx:p[7]??o.fx},p[8]!=null?[c[0]*p[8],c[1]*p[8],c[2]*p[8]]:c)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=base+j*(nu+1)+i,b=a+1,d=a+nu+1,e=d+1;o.flip?this.I.push(a,d,b,b,d,e):this.I.push(a,b,d,b,e,d)}return this}
 // tube along points; disp(th,s,t) gives a radius multiplier
 tube(pts,rad,o={}){const seg=Math.max(3,Math.round((o.seg||8)*LD)),m=pts.length-1,fr=[];let S=0;const Ls=[0];for(let i=0;i<m;i++){S+=vlen(vsub(pts[i+1],pts[i]));Ls.push(S)}
  let t0=vnorm(vsub(pts[1],pts[0])),s0=vnorm(vcross(Math.abs(t0[1])<.95?[0,1,0]:[1,0,0],t0));for(let i=0;i<=m;i++){const t=vnorm(vsub(pts[Math.min(m,i+1)],pts[Math.max(0,i-1)]));let s=vsub(s0,[t[0]*vdot(s0,t),t[1]*vdot(s0,t),t[2]*vdot(s0,t)]);s=vnorm(s);s0=s;fr.push([s,vcross(t,s),t])}
  const R=i=>Array.isArray(rad)?rad[i]:rad,rm=Math.max(...(Array.isArray(rad)?rad:[rad])),tl=LP[(o.l||0)%TRI][0],nw=Math.max(1,Math.round(TAU*rm/(tl*(o.fs??clamp(rm/.24,.22,1))))),cu=nw*tl,us=cu/(TAU*rm);const ed=[[],[]];
  this.grid(seg,m,(u,v)=>{const i=Math.round(v*m),th=u*TAU,[s,b]=fr[i],q=R(i)*(o.disp?o.disp(th,Ls[i],v):1),c=Math.cos(th)*q,d=Math.sin(th)*q,p=pts[i];const r=[p[0]+s[0]*c+b[0]*d,p[1]+s[1]*c+b[1]*d,p[2]+s[2]*c+b[2]*d,u*cu,Ls[i]*us+(o.vo||0),o.aoF?o.aoF(th,v):1,o.msF?o.msF(th,v,(s[1]*c+b[1]*d)/q):o.ms,o.fxF?o.fxF(v):o.fx];if(i==0)ed[0].push(r);if(i==m)ed[1].push(r);return r},{...o,wrap:1});
  if(o.ends)for(const e of[0,1])if(o.ends===true||o.ends[e])this.cap(ed[e],pts[e?m:0],e?fr[m][2]:fr[0][2].map(x=>-x),R(e?m:0),e,o);return this}
 // sawn end: growth rings, a raised bark lip and a slightly dished, rough cut
 cap(ring,ctr,dir,r,e,o){const n=ring.length-1,fr=o.capR||(LD<.6?[0,.9,1]:[0,.45,.85,.96,1]),sd=(o.seed||0)*7.3+e*3.1,ro=sd*2.7,mi=Math.sin(sd*9)>0?1:-1,rows=[];for(const f of fr){const row=[];for(let i=0;i<=n;i++){const p=ring[i],th=i/n*TAU,x=f*Math.cos(th),y=f*Math.sin(th);let d=(-(1-f*f)*.1+(n3(x*3+sd,y*3,sd)-.5)*.16)*r;if(f>.99)d=-.02*r;else if(f>.9)d+=.03*r;row.push([lerp(ctr[0],p[0],f)+dir[0]*d,lerp(ctr[1],p[1],f)+dir[1]*d,lerp(ctr[2],p[2],f)+dir[2]*d,.5+Math.cos(th*mi+ro)*f*.487,.5+Math.sin(th*mi+ro)*f*.487])}rows.push(row)}
  const nv=rows.length-1;this.grid(n,nv,(u,v)=>rows[Math.round(v*nv)][Math.round(u*n)],{l:L.rings,c:o.endC??0xffffff,wrap:1,flip:e==1,ao:o.ao,n0:dir})}
 // a real log: crooked, lumpy, with bark ridges cut into the mesh, knots, and ringed ends
 log(a,b,r1,r2,o={}){const sd=o.seed??rr(0,99),d=vsub(b,a),len=vlen(d),rows=Math.max(2,Math.round((o.rows||Math.max(3,Math.ceil(len/(o.step||.18))))*LD)),t=vnorm(d),s=vnorm(vcross(Math.abs(t[1])<.9?[0,1,0]:[1,0,0],t)),u=vcross(t,s),bd=(o.bend??.03)*len,pts=[],rad=[];
  for(let i=0;i<=rows;i++){const q=i/rows,w=Math.sin(q*Math.PI),x=(n3(q*2+sd,sd,1)-.5)*2*bd*w,y=(n3(sd,q*2+sd,5)-.5)*2*bd*w;pts.push([a[0]+d[0]*q+s[0]*x+u[0]*y,a[1]+d[1]*q+s[1]*x+u[1]*y,a[2]+d[2]*q+s[2]*x+u[2]*y]);rad.push(lerp(r1,r2,q)*(1+(n3(q*len*1.7+sd,3,sd)-.5)*.16))}
  const kn=[];for(let i=0;i<(o.knots??Math.round(len*1.2))&&LD>.6;i++)kn.push([rr(0,TAU),rr(.08,.92)*len,rr(.5,1)]);const am=(o.amp??.13)*(LD<.6?.3:1),F=o.F||2.6,G=(o.G||1.5)/Math.max(r1,.05)*.16;
  return this.tube(pts,rad,{seg:o.seg||16,l:o.l??L.bark,c:o.c,ends:o.ends??true,seed:sd,ao:o.ao,ms:o.ms,msF:o.msF,fx:o.fx,aoF:o.aoF,vo:sd,endC:o.endC,fs:o.fs,
   disp:(th,z)=>{const x=Math.cos(th),y=Math.sin(th);let k=1+(n3(x*1.1+sd,y*1.1,z*2.2+sd)-.5)*.2;const w=(n3(x*2+sd,y*2,z*G*2)-.5)*1.4,g=n3(x*F+w+sd,y*F-w,z*G);k+=(Math.min(1,Math.abs(g-.5)*4.4)-.62)*am;for(const[kt,kz,ks]of kn){let q=Math.abs(th-kt);q=Math.min(q,TAU-q)*r1*1.1;const e=Math.hypot(q,(z-kz)*.8)/(r1*.62*ks);if(e<2)k+=Math.exp(-e*e*2.2)*.34*ks-Math.exp(-e*e*18)*.3*ks}return k}})}
 // split firewood: a bark-backed wedge with torn, fibrous faces
 split(len,r,a0,a1,o={}){const sd=o.seed??rr(0,99),n=LD<.6?3:7,rows=LD<.6?1:o.rows||7,out=(th,z)=>r*(1+(n3(Math.cos(th)*1.3+sd,Math.sin(th)*1.3,z*2+sd)-.5)*.22+(Math.min(1,Math.abs(n3(Math.cos(th)*3+sd,Math.sin(th)*3,z*2.6)-.5)*4.4)-.6)*.12),ex=z=>len*(z-.5);
  this.grid(n,rows,(u,v)=>{const th=lerp(a0,a1,u),z=ex(v),q=out(th,z);return[Math.cos(th)*q,Math.sin(th)*q,z,th*r,z+sd]},{l:L.bark,c:o.c});
  for(const[th,fl]of[[a0,0],[a1,1]])this.grid(LD<.6?1:4,rows,(u,v)=>{const z=ex(v),q=out(th,z)*u,f=((n3(u*9+sd,z*1.4,th+sd)-.5)*.13+(n3(u*2.4,z*2.2+sd,th*3)-.5)*.2)*r*Math.sin(Math.min(1,u*1.02)*Math.PI),nx=-Math.sin(th),ny=Math.cos(th);return[Math.cos(th)*q+nx*f,Math.sin(th)*q+ny*f,z,q*2.7+sd,z*1.2+sd]},{l:L.wood,c:o.wc??0xffefd4,flip:fl});
  for(const e of[0,1])this.grid(n,LD<.6?1:2,(u,v)=>{const th=lerp(a0,a1,u),z=ex(e),q=out(th,z)*v;return[Math.cos(th)*q,Math.sin(th)*q,z+(n3(u*4,v*4,sd+e)-.5)*.02*(e?1:-1),.5+Math.cos(th)*.487*v,.5+Math.sin(th)*.487*v]},{l:L.rings,flip:!!e,n0:[0,0,e?1:-1]});return this}
 // box with worn, rounded edges. Texture grain follows the longest side unless told otherwise.
 box(w,h,d,x,y,z,o={}){const r=Math.min(o.r??.012,w*.45,h*.45,d*.45),q=[w/2,h/2,d/2],ii=q.map(e=>e-r),gr=o.gr??(w>=h&&w>=d?0:h>=d?1:2),sd=o.seed??0,st=o.step||1.2,am=o.amp??0,F=o.F||3;if(o.ry||o.rx||o.rz)this.push(x,y,z,o.ry||0,o.rx||0,o.rz||0);const ox=o.ry||o.rx||o.rz?0:x,oy=o.ry||o.rx||o.rz?0:y,oz=o.ry||o.rx||o.rz?0:z;
  const cut=L0=>{if(LD<.6)return[-1,1];const n=Math.max(1,Math.round(L0*2/st)),a=[-1];for(let i=0;i<=n;i++)a.push(-1+r/L0+(2-2*r/L0)*i/n);a.push(1);return a};
  for(let ax=0;ax<3;ax++)for(const sg of[-1,1]){const U=(ax+1)%3,Vv=(ax+2)%3,cu=cut(q[U]),cv=cut(q[Vv]);if(o.skip&&o.skip.includes(ax*2+(sg>0?1:0)))continue;
   this.grid(cu.length-1,cv.length-1,(u,v)=>{const p=[0,0,0];p[ax]=sg*q[ax];p[U]=cu[Math.round(u*(cu.length-1))]*q[U];p[Vv]=cv[Math.round(v*(cv.length-1))]*q[Vv];const c=p.map((e,i)=>clamp(e,-ii[i],ii[i]));let n=vsub(p,c);n=vnorm(n);const m=vadd(c,n,r);
    if(am){const f=(f3((m[0]+ox)*F+sd,(m[1]+oy)*F,(m[2]+oz)*F)-.5)*2*am;m[0]+=n[0]*f;m[1]+=n[1]*f;m[2]+=n[2]*f}const W=[m[0]+ox+sd,m[1]+oy,m[2]+oz+sd*.7];let a,b;if(ax==gr){a=W[U];b=W[Vv]}else{b=W[gr];a=W[3-ax-gr]}
    return[m[0]+ox,m[1]+oy,m[2]+oz,a,b,o.aoF?o.aoF(m[0]+ox,m[1]+oy,m[2]+oz,n):1,o.msF?o.msF(m[0]+ox,m[1]+oy,m[2]+oz):o.ms,o.fx,o.cF?o.cF(m[0]+ox,m[1]+oy,m[2]+oz):null]},{l:o.l??L.wood,c:o.c,ao:o.ao,ms:o.ms,flip:sg<0,fx:o.fx})}
  if(o.ry||o.rx||o.rz)this.pop();return this}
 lathe(pr,x,y,z,o={}){const seg=Math.max(5,Math.round((o.seg||20)*(LD<.6?.45:1)));let S=0;const Ls=[0];for(let i=1;i<pr.length;i++){S+=Math.hypot(pr[i][0]-pr[i-1][0],pr[i][1]-pr[i-1][1]);Ls.push(S)}const rm=Math.max(...pr.map(p=>p[0]));this.push(x,y,z,o.ry||0,o.rx||0,o.rz||0);this.grid(seg,pr.length-1,(u,v)=>{const i=Math.round(v*(pr.length-1)),th=-u*TAU,k=o.disp?o.disp(th,i/(pr.length-1)):1,q=pr[i][0]*k;return[Math.cos(th)*q,pr[i][1]+(o.dy?o.dy(th,i/(pr.length-1)):0),Math.sin(th)*q,u*TAU*rm*(o.us||1),Ls[i]*(o.us||1),o.aoF?o.aoF(i/(pr.length-1)):1]},{...o,wrap:1});return this.pop()}
 // merge a sculpted or displaced mesh, triplanar by default
 raw(g,o={}){const c=lin(o.c??0xffffff),b=this.n;for(let i=0;i<g.P.length;i+=3){const k=i/3;this.v([g.P[i],g.P[i+1],g.P[i+2]],[g.N[i],g.N[i+1],g.N[i+2]],g.T?g.T[k*2]:0,g.T?g.T[k*2+1]:0,{l:g.L?g.L[k]:(o.l??L.rock)+TRI,ao:(g.A?g.A[k]:1)*(o.ao??1),ms:g.M?g.M[k]:o.ms,fx:g.F?g.F[k]:o.fx},g.C?[g.C[i]*c[0],g.C[i+1]*c[1],g.C[i+2]*c[2]]:c)}for(const i of g.I)this.I.push(b+i);return this}
 rock(r,x,y,z,o={}){return this.raw(rockG(o.d??3,o.seed??rr(0,99),o.sh||.42),o.noT?o:{...o}).last(x,y,z,r,o)}
 last(x,y,z,r,o){const g=this._l;return this}
 geo(){const g=new THREE.BufferGeometry(),f=(n,a,s)=>g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));f('position',this.P,3);f('normal',this.N,3);f('uv',this.T,2);f('aX',this.X,4);f('color',this.C,3);g.setIndex(this.n>65535?new THREE.BufferAttribute(new Uint32Array(this.I),1):new THREE.BufferAttribute(new Uint16Array(this.I),1));g.computeBoundingSphere();g.computeBoundingBox();return g}
}
// displaced stone, cached unit shapes
function rockG(det,sd,sh){const s=new THREE.IcosahedronGeometry(1,det),p=s.attributes.position,M=new Map(),P=[],I=[];for(let i=0;i<p.count;i++){const k=(p.getX(i)*1e4|0)+','+(p.getY(i)*1e4|0)+','+(p.getZ(i)*1e4|0);if(!M.has(k)){M.set(k,P.length/3);P.push(p.getX(i),p.getY(i),p.getZ(i))}I.push(M.get(k))}
 const pl=[];let q=seed;seed=(sd*9973+13)>>>0;for(let i=0;i<13;i++){const a=rnd()*TAU,u=rnd()*2-1,c=Math.sqrt(1-u*u);pl.push([Math.cos(a)*c,u,Math.sin(a)*c,rr(.5,.86)+Math.max(0,.4-sh)*.9])}seed=q;
 for(let i=0;i<P.length;i+=3){let x=P[i],y=P[i+1],z=P[i+2],r=1;for(const[a,b,c,d]of pl){const e=x*a+y*b+z*c;if(e*r>d)r=lerp(r,d/e,.94)}r*=1+(f3(x*1.7+sd,y*1.7,z*1.7)-.5)*sh+(f3(x*5+sd,y*5,z*5)-.5)*sh*.3;P[i]=x*r;P[i+1]=y*r;P[i+2]=z*r}
 return fin({P,I})}
// smooth normals from an indexed mesh
function fin(g){const{P,I}=g,N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of[a,b,c]){N[k]+=x;N[k+1]+=y;N[k+2]+=z}}for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}g.N=N;return g}
Kit.prototype.rock=function(r,x,y,z,o={}){const s=Array.isArray(r)?r:[r,r,r];this.push(x,y,z,o.ry??rr(0,TAU),0,0,s);this.raw(rockG(Math.max(0,(o.d??2)-(LD<.6?1:0)),o.seed??rr(0,99),o.sh||.42),o);return this.pop()};
delete Kit.prototype.last;

// ---- signed-distance sculpting: soft organic shapes meshed with surface nets
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
const sdS=(x,y,z,a,b,c,r)=>Math.hypot(x-a,y-b,z-c)-r;
const sdE=(x,y,z,a,b,c,rx,ry,rz)=>{const u=(x-a)/rx,v=(y-b)/ry,w=(z-c)/rz,k=Math.hypot(u,v,w),m=Math.hypot(u/rx,v/ry,w/rz)||1e-6;return k*(k-1)/m};
// tapered capsule from A(r1) to B(r2)
const sdC=(x,y,z,A,B,r1,r2)=>{const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],px=x-A[0],py=y-A[1],pz=z-A[2],h=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz));return Math.hypot(px-dx*h,py-dy*h,pz-dz*h)-(r1+(r2-r1)*h)};
const sdB=(x,y,z,a,b,c,w,h,d,r)=>{const qx=Math.abs(x-a)-w+r,qy=Math.abs(y-b)-h+r,qz=Math.abs(z-c)-d+r;return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-r};
// paint(x,y,z,nx,ny,nz) may return {c:[r,g,b],l,ms}
function sculpt(f,lo,hi,h,paint){const nx=Math.ceil((hi[0]-lo[0])/h)+1,ny=Math.ceil((hi[1]-lo[1])/h)+1,nz=Math.ceil((hi[2]-lo[2])/h)+1,B=6,D=new Float32Array(nx*ny*nz).fill(9),id=(i,j,k)=>i+nx*(j+ny*k),act=[];
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const c=f(lo[0]+(i+B/2)*h,lo[1]+(j+B/2)*h,lo[2]+(k+B/2)*h);if(Math.abs(c)>B*h*1.35){if(c<0)for(let c2=k;c2<Math.min(nz,k+B);c2++)for(let b=j;b<Math.min(ny,j+B);b++)for(let a=i;a<Math.min(nx,i+B);a++)D[id(a,b,c2)]=-9;continue}act.push([i,j,k])}
 for(const[i,j,k]of act)for(let c=k;c<Math.min(nz,k+B);c++)for(let b=j;b<Math.min(ny,j+B);b++)for(let a=i;a<Math.min(nx,i+B);a++)D[id(a,b,c)]=f(lo[0]+a*h,lo[1]+b*h,lo[2]+c*h);
 const V=new Map(),P=[],I=[];const cell=(i,j,k)=>{if(i<0||j<0||k<0||i>=nx-1||j>=ny-1||k>=nz-1)return-1;const q=id(i,j,k);let r=V.get(q);if(r!==undefined)return r;let sx=0,sy=0,sz=0,n=0;const g=(a,b,c)=>D[id(i+a,j+b,k+c)];const e=(a,b,c,d,e2,f2)=>{const u=g(a,b,c),v=g(d,e2,f2);if((u<0)!=(v<0)){const t=u/(u-v);sx+=a+(d-a)*t;sy+=b+(e2-b)*t;sz+=c+(f2-c)*t;n++}};
  e(0,0,0,1,0,0);e(0,1,0,1,1,0);e(0,0,1,1,0,1);e(0,1,1,1,1,1);e(0,0,0,0,1,0);e(1,0,0,1,1,0);e(0,0,1,0,1,1);e(1,0,1,1,1,1);e(0,0,0,0,0,1);e(1,0,0,1,0,1);e(0,1,0,0,1,1);e(1,1,0,1,1,1);if(!n){V.set(q,-1);return-1}r=P.length/3;P.push(lo[0]+(i+sx/n)*h,lo[1]+(j+sy/n)*h,lo[2]+(k+sz/n)*h);V.set(q,r);return r};
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d)};
 for(const[bi,bj,bk]of act)for(let k=bk;k<Math.min(nz-1,bk+B);k++)for(let j=bj;j<Math.min(ny-1,bj+B);j++)for(let i=bi;i<Math.min(nx-1,bi+B);i++){const s=D[id(i,j,k)]<0;
  if((D[id(i+1,j,k)]<0)!=s)quad(cell(i,j-1,k-1),cell(i,j,k-1),cell(i,j,k),cell(i,j-1,k),!s);
  if((D[id(i,j+1,k)]<0)!=s)quad(cell(i-1,j,k-1),cell(i-1,j,k),cell(i,j,k),cell(i,j,k-1),!s);
  if((D[id(i,j,k+1)]<0)!=s)quad(cell(i-1,j-1,k),cell(i,j-1,k),cell(i,j,k),cell(i-1,j,k),!s)}
 const N=new Float32Array(P.length),A=[],C=[],LL=[],M=[],e=h*.7;for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];let a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(a,b,c)||1;a/=l;b/=l;c/=l;N[i]=a;N[i+1]=b;N[i+2]=c;let o=0;for(let q=1;q<5;q++){const s=q*q*h*1.6;o+=Math.max(0,s-f(x+a*s,y+b*s,z+c*s))/s/(q*.8+.6)}A.push(clamp(1-o*.62,.12,1));const w=paint?paint(x,y,z,a,b,c):null;C.push(...(w?.c||[1,1,1]));LL.push((w?.l??L.skin)+TRI);M.push(w?.ms||0)}
 return{P,I,N,A,C,L:LL,M}}
