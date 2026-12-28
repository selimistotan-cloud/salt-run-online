// Frame pipeline: HDR scene -> volumetric light + ambient occlusion -> bloom -> grading.
import * as T from 'three';
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const cam0 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); quad.frustumCulled = false; sc.add(quad);
const pass = (fs, u, extra = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
export const NL = 6;
export class Pipeline {
  constructor(r) {
    this.r = r; r.autoClear = true; this.q = null;
    this.L = { p: [], d: [], c: [], k: [] }; for (let i = 0; i < NL; i++) { this.L.p.push(new T.Vector3); this.L.d.push(new T.Vector3(0, -1, 0)); this.L.c.push(new T.Color(0)); this.L.k.push(new T.Vector2(-2, -1.5)); }
    const V = n => ({ value: n });
    this.vol = pass(`precision highp float;varying vec2 v;uniform sampler2D tD;uniform mat4 iP,iV;uniform vec3 cp;uniform float t,dens,aoOn,near,far;uniform vec2 px;
      uniform vec3 lp[${NL}],ld[${NL}],lc[${NL}];uniform vec2 lk[${NL}];
      vec3 vp(vec2 u){vec4 p=iP*vec4(vec3(u,texture2D(tD,u).x)*2.-1.,1.);return p.xyz/p.w;}
      float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 P=vp(v);float D=min(length(P),220.);vec3 rd=normalize((iV*vec4(P,0.)).xyz);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 sum=vec3(0.);
        // equi-angular sampling: spend the samples where each beam actually is
        for(int i=0;i<${NL};i++){if(lc[i].r+lc[i].g+lc[i].b<.001)continue;
          vec3 o=lp[i]-cp;float dl=dot(o,rd),h0=max(length(o-rd*dl),.12);float a=atan(-dl/h0),b=atan((D-dl)/h0),ac=0.;
          for(int s=0;s<7;s++){float th=mix(a,b,(float(s)+j)/7.),q=h0*tan(th),x=dl+q;vec3 p=cp+rd*x,w=p-lp[i];float d2=dot(w,w);
            float c=dot(w/sqrt(d2),ld[i]),cone=smoothstep(lk[i].x,lk[i].y,c);if(cone<.002)continue;
            float dn=.45+.9*n3(p*.55+vec3(t*1.4,0.,t*.4));
            ac+=cone*dn*exp(-sqrt(d2)*.035)*exp(-x*.012);}
          sum+=lc[i]*ac*(b-a)/(7.*h0);}
        float ao=1.;
        if(aoOn>.5&&D<60.){vec3 n=normalize(cross(dFdx(P),dFdy(P)));float R=clamp(-P.z*.09,.18,.8),o=0.;float sc=R/-P.z*.9;
          for(int k=0;k<10;k++){float f=(float(k)+j)/10.,an=float(k)*2.4+j*6.28;vec2 u=v+vec2(cos(an),sin(an)*px.x/px.y*0.+sin(an)*px.y/px.x)*sc*f;vec3 q=vp(u)-P;float l=length(q);o+=max(0.,dot(q/l,n)-.12)*smoothstep(R*1.6,0.,l);}
          ao=clamp(1.-o*.26,0.,1.);ao=mix(ao,1.,smoothstep(35.,60.,D));}
        gl_FragColor=vec4(min(sum*dens,vec3(8.)),ao);}`, { tD: V(null), iP: V(new T.Matrix4), iV: V(new T.Matrix4), cp: V(new T.Vector3), t: V(0), dens: V(.05), aoOn: V(1), near: V(.1), far: V(900), px: V(new T.Vector2), lp: V(this.L.p), ld: V(this.L.d), lc: V(this.L.c), lk: V(this.L.k) });
    this.mixm = pass(`varying vec2 v;uniform sampler2D tS,tV;uniform vec2 px;void main(){vec4 a=vec4(0.);float w=0.;
      for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)a+=texture2D(tV,v+(vec2(x,y)-.5)*px);a/=16.;
      gl_FragColor=vec4(texture2D(tS,v).rgb*a.a+a.rgb,1.);}`, { tS: V(null), tV: V(null), px: V(new T.Vector2) });
    this.down = pass(`varying vec2 v;uniform sampler2D t0;uniform vec2 px;uniform float th;vec3 s(float x,float y){vec3 c=min(texture2D(t0,v+vec2(x,y)*px).rgb,vec3(30.));return c;}
      void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625;
      if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,.001);}gl_FragColor=vec4(c,1.);}`, { t0: V(null), px: V(new T.Vector2), th: V(0) });
    this.up = pass(`varying vec2 v;uniform sampler2D t0;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t0,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.*k,1.);}`, { t0: V(null), px: V(new T.Vector2), k: V(.8) }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
    this.fin = pass(`precision highp float;varying vec2 v;uniform sampler2D t0,tB;uniform float t,fear,cold,exp0,bloom,fade,hurt,asp,night;uniform vec3 flash;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 c=v-.5;float r=dot(c,c);vec2 ca=c*r*(.012+.05*fear);
        vec3 a=vec3(texture2D(t0,v+ca).r,texture2D(t0,v).g,texture2D(t0,v-ca).b)+texture2D(tB,v).rgb*bloom;
        a*=exp0;a=aces(a);float l=dot(a,vec3(.2126,.7152,.0722));
        a=mix(vec3(l),a,1.14-.6*fear);
        a+=mix(vec3(-.012,.004,.022),vec3(-.004,0.,.012),1.-night)*(1.-l);a*=mix(vec3(.93,1.,1.07),vec3(1.05,1.,.94),smoothstep(.15,.8,l));
        a=mix(a,a*a*(3.-2.*a),.22);
        // frost creeps in from the glass edge as the player gets cold
        vec2 e=abs(c)*2.;float ed=max(e.x,e.y),fr=n(v*vec2(asp,1.)*9.)*.5+n(v*vec2(asp,1.)*27.)*.3+(1.-abs(n(v*vec2(asp,1.)*60.)*2.-1.))*.2;
        float f=smoothstep(1.25-cold*.85,1.55-cold*.6,ed+fr*.45);a=mix(a,vec3(.72,.86,.95)*(.35+.65*fr),f*.75*step(.01,cold));
        a*=1.-r*(.75+1.5*fear);a=mix(a,vec3(.35,.01,.0)*(.4+l),hurt*smoothstep(.05,.5,r));a+=flash;
        a+=(h(mod(gl_FragCoord.xy,509.)*.731+fract(t)*vec2(37.,91.))-.5)*(.35+l)*(.022+.05*fear);a*=fade;
        gl_FragColor=vec4(pow(max(a,0.),vec3(1./2.2)),1.);}`, { t0: V(null), tB: V(null), t: V(0), fear: V(0), cold: V(0), exp0: V(1), bloom: V(.6), fade: V(1), hurt: V(0), asp: V(1), night: V(1), flash: V(new T.Color(0)) });
  }
  size(w, h, q) {
    this.dispose(); this.q = q; const o = { type: T.HalfFloatType, depthBuffer: false }, R = (a, b, p = o) => new T.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), p);
    this.a = R(w, h, { type: T.HalfFloatType, samples: q.msaa }); this.a.depthTexture = new T.DepthTexture(w | 0, h | 0, T.UnsignedIntType);
    this.b = R(w, h); this.v = R(w * q.vol, h * q.vol); this.m = []; for (let i = 1; i <= 5; i++)this.m.push(R(w >> i, h >> i)); this.w = w; this.h = h;
  }
  dispose() { this.a?.depthTexture?.dispose(); for (const t of [this.a, this.b, this.v, ...(this.m || [])]) t?.dispose(); }
  go(m, to) { quad.material = m; this.r.setRenderTarget(to); this.r.render(sc, cam0); }
  render(scene, cam, time) {
    const r = this.r; r.setRenderTarget(this.a); r.render(scene, cam);
    const u = this.vol.uniforms; u.tD.value = this.a.depthTexture; u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.cp.value.setFromMatrixPosition(cam.matrixWorld); u.t.value = time; u.px.value.set(this.v.width, this.v.height); u.aoOn.value = this.q.ao;
    const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.go(this.vol, this.v);
    let x = this.mixm.uniforms; x.tS.value = this.a.texture; x.tV.value = this.v.texture; x.px.value.set(1 / this.v.width, 1 / this.v.height); this.go(this.mixm, this.b);
    let s = this.b; const d = this.down.uniforms; this.m.forEach((t, i) => { d.t0.value = s.texture; d.px.value.set(1 / s.width, 1 / s.height); d.th.value = i ? 0 : .9; this.go(this.down, t); s = t; });
    const p = this.up.uniforms; r.autoClear = false; for (let i = this.m.length - 1; i > 0; i--) { p.t0.value = this.m[i].texture; p.px.value.set(1 / this.m[i].width, 1 / this.m[i].height); this.go(this.up, this.m[i - 1]); } r.autoClear = true;
    const f = this.fin.uniforms; f.t0.value = this.b.texture; f.tB.value = this.m[0].texture; f.t.value = time; f.asp.value = this.w / this.h; this.go(this.fin, null); r.shadowMap.autoUpdate = sh;
  }
}
