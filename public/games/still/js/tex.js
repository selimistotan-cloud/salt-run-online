// Every surface texture is painted on the graphics card at load time: colour + height first,
// then normal + roughness + occlusion worked out from that height.
import * as THREE from 'three';
import { noise2, hash2, lerp } from './util.js';

const LIB = `precision highp float; precision highp int; varying vec2 u;
uint hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return v.x^v.y;}
float h1(vec2 p,float s){return float(hu(uvec3(ivec3(ivec2(floor(p))+4096,int(s*17.)+77)))&0xffffffu)/16777215.;}
vec2 h2(vec2 p,float s){return vec2(h1(p,s),h1(p,s+3.7));}
vec2 md(vec2 p,vec2 r){return mod(p,r);}
// tileable gradient noise, -1..1
float pn(vec2 p,vec2 r,float s){vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);float v[4];for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1);float a=h1(md(i+o,r),s)*6.2831853;v[k]=dot(vec2(cos(a),sin(a)),f-o);}return mix(mix(v[0],v[1],w.x),mix(v[2],v[3],w.x),w.y)*1.5;}
float fb(vec2 p,vec2 r,float s,int n){float a=.5,v=0.;for(int i=0;i<n;i++){v+=a*pn(p,r,s+float(i));p*=2.;r*=2.;a*=.5;}return v;}
float rdg(vec2 p,vec2 r,float s,int n){float a=.5,v=0.;for(int i=0;i<n;i++){float q=1.-abs(pn(p,r,s+float(i)));v+=a*q*q;p*=2.;r*=2.;a*=.5;}return v;}
// tileable cells: nearest, second nearest, id
vec3 vo(vec2 p,vec2 r,float s,float j){vec2 i=floor(p),f=fract(p);vec3 d=vec3(9.,9.,0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=md(i+g,r),o=(h2(c,s)-.5)*j+.5;float q=length(g+o-f);if(q<d.x){d.y=d.x;d.x=q;d.z=h1(c,s+9.);}else if(q<d.y)d.y=q;}return d;}
// distance to the cell borders
float edge(vec2 p,vec2 r,float s,float j){vec2 i=floor(p),f=fract(p),mg,mr;float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=(h2(md(i+g,r),s)-.5)*j+.5,q=g+o-f;float d=dot(q,q);if(d<m){m=d;mr=q;mg=g;}}m=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),o=(h2(md(i+g,r),s)-.5)*j+.5,q=g+o-f;if(dot(mr-q,mr-q)>1e-5)m=min(m,dot(.5*(mr+q),normalize(q-mr)));}return m;}
// scattered needles and fibres: x = height, y = id
vec2 straw(vec2 p,vec2 r,float s,float ln,float wd,float dir,float spr){vec2 i=floor(p),f=fract(p),b=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=md(i+g,r),o=h2(c,s);float a=dir+(h1(c,s+5.)-.5)*spr,id=h1(c,s+8.);vec2 q=f-g-o,t=vec2(cos(a),sin(a));float al=dot(q,t),ac=dot(q,vec2(-t.y,t.x))+al*al*(id-.5)*.8,w=wd*(.5+id);float k=(1.-abs(ac)/w)*step(abs(al),ln*(.5+.5*id));if(k>0.){float z=sqrt(k)*.35+id*.65;if(z>b.x)b=vec2(z,h1(c,s+11.));}}return b;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
#define V vec3
`;

// name, tile size in metres, bump strength, roughness, roughness swing with height, metal, painter
const DEF = [
  ['litter', 1.7, 1.3, .92, 0, 0, `
    float lo=fb(u*5.,vec2(5.),1.,4);float h=.1+lo*.15;vec3 c=mix(V(.12,.10,.08),V(.25,.20,.14),.5+lo);
    for(int i=0;i<5;i++){float n=9.+float(i)*3.;vec2 s=straw(u*n+float(i)*.37,vec2(n),30.+float(i)*7.,.7,.03,0.,6.28);if(s.x>0.){float hh=.12+float(i)*.05+s.x*.12;if(hh>h){h=hh;c=mix(V(.32,.20,.11),V(.56,.38,.21),s.y)*(.6+.4*s.x);}}}
    for(int k=0;k<6;k++){float n=4.+float(k);vec2 p=u*n+float(k)*.41,i=floor(p),f=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),cc=md(i+g,vec2(n)),o=h2(cc,50.+float(k)*3.);float id=h1(cc,60.+float(k)),a=id*6.28;if(fract(id*41.)>.55)continue;vec2 d=f-g-o;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d/=.40*(.6+.5*fract(id*7.));float w=.42*(1.-d.x*d.x)*(1.-.35*d.x);float m=w-abs(d.y);if(abs(d.x)<1.&&m>0.){float rib=1.-ss(0.,.05,abs(d.y)),vv=1.-ss(0.,.05,abs(fract(d.x*4.-abs(d.y)*3.)-.5));float hh=.2+float(k)*.095+(abs(d.y)*.5+d.x*d.x*.12)*.3+fract(id*13.)*.05;if(hh>h){h=hh;c=mix(V(.30,.17,.10),V(.62,.40,.20),fract(id*31.));c=mix(c,V(.34,.36,.18),step(.8,fract(id*17.)));c*=(.58+.07*float(k))*(1.+.3*rib+.12*vv);}}}}
    return vec4(c,h);`],
  ['moss', 1.5, 1.5, .96, 0, 0, `
    float lo=fb(u*4.,vec2(4.),1.,5);float h=.3+lo*.45;float t=0.;vec3 v1=vo(u*16.+fb(u*8.,vec2(8.),3.,3)*.6,vec2(16.),4.,.95),v2=vo(u*42.,vec2(42.),5.,.95);
    h+=(1.-v1.x)*.26+(1.-v2.x)*.12;for(int i=0;i<4;i++){float n=22.+float(i)*7.;vec2 s=straw(u*n+float(i)*.3,vec2(n),20.+float(i)*4.,.6,.07,0.,6.28);if(s.x>0.){h+=s.x*.06;t=max(t,s.x*s.y);}}
    vec3 c=mix(V(.13,.20,.10),V(.36,.47,.20),clamp(h*1.1-.15+t*.35,0.,1.));c=mix(c,V(.42,.40,.20),ss(.15,.5,fb(u*3.,vec2(3.),9.,4))*.45);c*=.75+.4*(1.-v2.x);return vec4(c,h*.8);`],
  ['path', 2.4, 1.1, .95, -.1, 0, `
    float lo=fb(u*4.,vec2(4.),1.,5),hi=fb(u*32.,vec2(32.),2.,4);float ck=edge(u*7.+vec2(fb(u*8.,vec2(8.),3.,3))*.5,vec2(7.),4.,.9);float cm=ss(.0,.4,fb(u*3.,vec2(3.),5.,3));float cr=(1.-ss(.0,.05,ck))*cm;
    float h=.5+lo*.35+hi*.16-cr*.25;vec3 c=mix(V(.27,.21,.16),V(.47,.38,.29),ss(-.5,.6,lo+hi*.6));c*=1.-cr*.5;
    for(int i=0;i<3;i++){float n=i==0?8.:i==1?17.:38.;vec2 pw=u*n+vec2(fb(u*n,vec2(n),16.,3),fb(u*n,vec2(n),17.,3))*.3;vec3 v=vo(pw,vec2(n),6.+float(i),.9);float on=step(i==0?.9:i==1?.86:.82,v.z),e=edge(pw,vec2(n),6.+float(i),.9),q=on*ss(.1,.36,e)*(1.-.5*v.x);if(q>0.){float hh=.42+lo*.35+q*(i==0?.5:i==1?.34:.2);if(hh>h){h=hh;c=mix(V(.33,.31,.29),V(.56,.53,.49),fract(v.z*37.))*(.72+.4*q+fb(u*60.,vec2(60.),19.,2)*.3);}}}
    return vec4(c,h);`],
  ['rock', 2., 1.7, .86, .06, 0, `
    vec2 q=u*4.+vec2(fb(u*5.,vec2(5.),7.,4),fb(u*5.,vec2(5.),8.,4))*.55;float r=rdg(q,vec2(4.),1.,6),f=fb(u*28.,vec2(28.),2.,5);float e=edge(u*4.+vec2(fb(u*6.,vec2(6.),9.,4))*.7,vec2(4.),3.,.95);float ck=(1.-ss(0.,.022,e))*ss(-.15,.3,fb(u*3.,vec2(3.),21.,3));
    float st=fb(vec2(u.x*2.,u.y*14.)+vec2(0.,fb(u*3.,vec2(3.),31.,3)*1.4),vec2(2.,14.),32.,4);float h=.26+r*.52+f*.16+st*.14-ck*.26;
    vec3 c=mix(V(.25,.25,.26),V(.55,.54,.53),ss(.22,.85,h));c*=1.-ck*.5;c=mix(c,V(.46,.38,.30),ss(.1,.5,fb(u*3.,vec2(3.),11.,3))*.45);c*=.9+f*.4;return vec4(c,h);`],
  ['bark', 1., 1.35, .93, -.06, 0, `
    vec2 w=vec2(fb(u*vec2(5.,3.),vec2(5.,3.),1.,4)*.9,fb(u*vec2(5.,4.),vec2(5.,4.),2.,3)*.6);float a=abs(pn(u*vec2(9.,2.)+w,vec2(9.,2.),3.)),b=abs(pn(u*vec2(17.,4.)+w*1.7,vec2(17.,4.),7.)),k=abs(pn(u*vec2(12.,15.)+w*1.2,vec2(12.,15.),8.));
    float fu=ss(.02,.26,a),f2=ss(.0,.20,b),cr=mix(1.,ss(.0,.10,k),ss(.1,.5,a)*.8);float fi=rdg(u*vec2(34.,5.)+w*2.,vec2(34.,5.),5.,4),gr=fb(u*vec2(70.,34.),vec2(70.,34.),6.,3),fl=fb(u*vec2(24.,9.)+w,vec2(24.,9.),9.,3);float pl=fu*mix(.62,1.,f2)*mix(.72,1.,cr);float h=.10+pl*(.46+.24*fi+.12*fl)+.08*gr;
    vec3 c=mix(V(.15,.11,.09),V(.38,.29,.22),ss(.15,.62,h));c=mix(c,V(.52,.43,.35),ss(.55,.95,h+gr*.2));c=mix(c,V(.42,.25,.16),ss(.12,.42,fb(u*vec2(6.,3.),vec2(6.,3.),12.,3))*.5);c*=.86+.34*gr+.2*fl;c*=mix(.5,1.,fu);
    float li=ss(.16,.28,fb(u*9.,vec2(9.),13.,5))*ss(.4,.62,h);c=mix(c,mix(V(.40,.47,.36),V(.58,.62,.50),fi),li*.45);return vec4(c,h);`],
  ['planks', 1.2, 1.1, .74, .1, 0, `
    float n=6.;float py=u.y*n,id=floor(py),f=py-id;float r=h1(vec2(id,1.),3.);float jx=fract(r+.13);float dx=abs(fract(u.x-jx+.5)-.5)*1.2,gy=min(f,1.-f)*.2;float gap=ss(.0,.012,min(gy,dx));
    vec2 q=vec2(u.x*2.,u.y*26.)+vec2(r*8.,0.);float wv=fb(u*vec2(3.,6.),vec2(3.,6.),4.+id,3)*.7;float gr=fb(vec2(u.x*3.,u.y*60.+wv*5.),vec2(3.,60.),5.+id,4),fi=fb(vec2(u.x*6.,u.y*160.),vec2(6.,160.),7.,2);float rg=.5+.5*sin((u.y*90.+wv*9.+r*20.));
    float nail=1.-ss(.004,.0065,length(vec2(dx-.035,(f-.28)*.2)));nail=max(nail,1.-ss(.004,.0065,length(vec2(dx-.035,(f-.72)*.2))));
    float h=(.62+gr*.26+fi*.12+rg*.07+(r-.5)*.12)*gap;vec3 c=mix(V(.35,.25,.17),V(.66,.51,.36),clamp(.5+gr*.8+fi*.3+(rg-.5)*.3+(r-.5)*.5,0.,1.));c=mix(c,V(.46,.43,.40),ss(.0,.5,fb(u*vec2(2.,3.),vec2(2.,3.),10.,4))*.5);c*=mix(.25,1.,gap);c=mix(c,V(.16,.14,.13),nail);h-=nail*.12;return vec4(c,h);`],
  ['rings', 1., 1.5, .84, 0, 0, `
    vec2 d=u-.5;float a=atan(d.y,d.x);d+=vec2(.025,-.018)*(1.-ss(0.,.5,length(d)));float wb=pn(vec2(cos(a),sin(a))*2.+7.,vec2(64.),1.)*.05+pn(vec2(cos(a),sin(a))*5.+17.,vec2(64.),2.)*.016;float r=length(d)*2./.94*(1.+wb*ss(.05,.7,length(d)*2.));
    float q=r*17.+pn(vec2(r*9.,3.),vec2(64.),3.)*1.6+pn(d*26.+20.,vec2(64.),14.)*.12;float rg=fract(q),lt=ss(.35,.93,rg)*(1.-ss(.93,1.,rg));float ry=pn(vec2(a*22.,r*3.),vec2(256.),4.);
    float ck=0.;for(int i=0;i<9;i++){float fa=h1(vec2(float(i),1.),6.)*6.2831853,ln=.35+.65*h1(vec2(float(i),2.),6.);float da=abs(mod(a-fa+pn(vec2(r*7.,float(i)*3.),vec2(64.),8.)*.09+3.14159,6.2831853)-3.14159)*r;float w=.021*ss(1.-ln,1.05,r)*(i<3?1.7:.8);if(i<2)w=max(w,.016*ss(.95,.0,r)+.004);ck=max(ck,1.-ss(w*.4,w,da));}
    float bk=ss(.955,.985,r),gr=pn(d*170.+90.,vec2(512.),12.);float h=.6+lt*.16+ry*.04+gr*.08-ck*.6;vec3 c=mix(V(.74,.57,.38),V(.50,.31,.18),lt*.8);c=mix(c*V(.78,.6,.48),c,ss(.3,.62,r+wb));c*=.9+.16*ry+.12*gr;c=mix(c,V(.52,.48,.40),ss(-.1,.5,pn(d*5.+3.,vec2(64.),13.))*.5);c=mix(c,V(.13,.08,.05),ck*.93);
    vec3 bc=mix(V(.12,.08,.05),V(.34,.25,.18),.5+.5*pn(vec2(a*14.,r*30.),vec2(512.),15.));c=mix(c,bc,bk);h=mix(h,.55+.3*pn(vec2(a*14.,r*22.),vec2(512.),15.),bk);h-=.25*exp(-pow((r-.955)*70.,2.));return vec4(c,h);`],
  ['wood', .9, .9, .62, .12, 0, `
    vec2 p=u;float kn=0.;vec2 off=vec2(0.);for(int i=0;i<2;i++){vec2 c=h2(vec2(float(i),3.),4.);vec2 d=fract(u-c+.5)-.5;d.y*=2.6;float r=length(d*vec2(.8,1.));float g=exp(-r*r*150.);kn=max(kn,g);off+=normalize(d+1e-4)*exp(-r*r*46.)*.055;}p-=off*vec2(.2,1.);
    float wv=fb(vec2(p.x*2.,p.y*3.),vec2(2.,3.),1.,3)*.05;float y=p.y+wv;float gr=fb(vec2(p.x*2.,y*30.),vec2(2.,30.),2.,4),fi=fb(vec2(p.x*5.,y*110.),vec2(5.,110.),3.,3);float rg=.5+.5*sin((y*17.+fb(vec2(p.x,y*5.),vec2(1.,5.),5.,3)*2.2)*6.2831853);
    float h=.6+gr*.2+fi*.14+rg*.08-kn*.1;vec3 c=mix(V(.55,.40,.27),V(.84,.68,.49),clamp(.5+gr*.75+fi*.35+(rg-.5)*.35,0.,1.));c=mix(c,V(.34,.21,.12),kn*.8);return vec4(c,h);`],
  ['paint', .9, .55, .46, .1, 0, `
    float lo=fb(u*3.,vec2(3.),1.,4),pe=fb(u*48.,vec2(48.),2.,3);float ch=ss(.42,.46,fb(u*6.,vec2(6.),5.,6)+pe*.08);float sc=0.;for(int i=0;i<5;i++){vec2 o=h2(vec2(float(i),1.),7.);float a=h1(vec2(float(i),2.),7.)*3.;vec2 q=fract(u-o+.5)-.5;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;sc=max(sc,(1.-ss(.0,.0022,abs(q.y+q.x*q.x*.3)))*step(abs(q.x),.05+.16*fract(float(i)*.37)));}
    float dr=ss(.1,.5,fb(vec2(u.x*9.,u.y*2.),vec2(9.,2.),9.,4))*.12;vec3 c=vec3(.80+lo*.10-dr);c=mix(c,V(.42,.36,.32),ch*.75);c=mix(c,vec3(.55),sc*.7);return vec4(c,.62+pe*.10+lo*.05-ch*.3-sc*.12);`],
  ['rust', .6, .8, .55, .3, .3, `
    float lo=fb(u*4.,vec2(4.),1.,6),fi=fb(u*40.,vec2(40.),2.,4);float ru=ss(-.25,.45,lo*1.2+fi*.5);float sc=ss(.86,1.,1.-abs(pn(vec2(u.x*3.+u.y*2.,u.y*60.),vec2(1.,60.),3.)));vec3 v=vo(u*30.,vec2(30.),4.,.9);float pit=(1.-ss(.1,.35,v.x))*step(.6,v.z);float h=mix(.3+fi*.05+sc*.05,.62+lo*.3+fi*.28-pit*.2,ru);vec3 c=mix(V(.36,.36,.37)*(1.+fi*.25+sc*.5),mix(V(.24,.17,.13),V(.44,.30,.21),clamp(.5+fi+lo,0.,1.)),ru);c*=1.-pit*.35;return vec4(c,h);`],
  ['canvas', .24, .9, .95, 0, 0, `
    vec2 n=vec2(40.);vec2 p=u*n+vec2(fb(u*8.,vec2(8.),1.,3),fb(u*8.,vec2(8.),2.,3))*.8;vec2 i=floor(p),f=fract(p)-.5;float ck=mod(i.x+i.y,2.);float a=ck>.5?f.x:f.y,b=ck>.5?f.y:f.x;float th=(.7+.6*h1(md(ck>.5?vec2(i.x,0.):vec2(0.,i.y),n),3.));float h=sqrt(max(0.,1.-a*a*4.2/th))*(1.-b*b*1.6);float d=fb(u*4.,vec2(4.),5.,4);vec3 c=vec3(.74+.16*h1(md(i,n),4.)*.5+d*.16)*(.62+.38*h);return vec4(c,h*.8);`],
  ['vinyl', 1.2, .35, .26, .1, 0, `
    vec2 g=u*4.,id=mod(floor(g),4.),f=abs(fract(g)-.5);float e=.5-max(f.x,f.y);float gr=ss(.004,.012,e);float r=h1(id,2.);vec2 q=u*vec2(6.)+vec2(fb(u*7.,vec2(7.),3.+r,4),fb(u*7.,vec2(7.),5.+r,4))*1.3;float m=fb(q,vec2(6.),6.,5),fl=vo(u*70.,vec2(70.),9.,.9).z;
    vec3 c=vec3(.72+m*.14+(r-.5)*.07);c=mix(c,c*V(.72,.76,.80),step(.86,fl)*.7);c=mix(c,vec3(.32),(1.-gr)*.8);
    float sk=0.;for(int i=0;i<4;i++){vec2 o=h2(vec2(float(i),1.),17.);float a=h1(vec2(float(i),2.),17.)*3.1;vec2 z=fract(u-o+.5)-.5;z=mat2(cos(a),-sin(a),sin(a),cos(a))*z;sk=max(sk,(1.-ss(.001,.007,abs(z.y+z.x*z.x*1.2)))*step(abs(z.x),.03+.07*fract(float(i)*.41))*ss(-.2,.2,pn(z*60.+9.,vec2(256.),3.)));}
    c=mix(c,vec3(.22),sk*.55);float dt=ss(.05,.5,fb(u*3.,vec2(3.),21.,5));c*=1.-dt*.18;return vec4(c,.55+gr*.12+m*.03+dt*.35);`],
  ['block', .8, .9, .62, .08, 0, `
    vec2 g=u*vec2(2.,4.);g.x+=mod(floor(g.y),2.)*.5;vec2 id=mod(floor(g),vec2(2.,4.)),f=abs(fract(g)-.5);float e=min((.5-f.x)*2.,(.5-f.y));float b=ss(.015,.05,e+fb(u*24.,vec2(24.),5.,3)*.01);float n=fb(u*30.,vec2(30.),6.,4),lo=fb(u*3.,vec2(3.),8.,4);vec3 v=vo(u*46.,vec2(46.),4.,.95);float pit=(1.-ss(.05,.32,v.x))*step(.72,v.z);
    float h=.3+b*.4+n*.12-pit*.16+(h1(id,7.)-.5)*.05;vec3 c=vec3(.80+n*.07+lo*.08)*mix(.82,1.,b);c*=1.-pit*.25;return vec4(c,h);`],
  ['acoustic', 1.2, .8, .95, 0, 0, `
    vec2 g=u*2.,f=abs(fract(g)-.5);float e=.5-max(f.x,f.y);float bar=1.-ss(.016,.02,e);vec3 v=vo(u*64.,vec2(64.),4.,.95);float pit=(1.-ss(.12,.34,v.x))*step(.35,v.z);float n=fb(u*40.,vec2(40.),6.,3);float st=ss(.28,.34,fb(u*2.,vec2(2.),12.,5))*(1.-ss(.34,.44,fb(u*2.,vec2(2.),12.,5)));
    vec3 c=vec3(.80+n*.06)*(1.-pit*.35);c=mix(c,V(.55,.44,.30),st*.5);c=mix(c,vec3(.86),bar);return vec4(c,mix(.5-pit*.25+n*.08,.75,bar));`],
  ['parquet', 1.4, .4, .28, .12, 0, `
    float n=20.;float py=u.y*n,id=floor(py),f=py-id;float r=h1(vec2(id,1.),3.);float x=u.x*2.+r*2.;float bx=floor(x),fx=x-bx;float r2=h1(vec2(mod(bx,2.),id),5.);float gap=ss(.0,.0016,min(min(f,1.-f)*.07,min(fx,1.-fx)*.7));float gr=fb(vec2(u.x*3.+r2*4.,u.y*90.),vec2(3.,90.),5.,4),lo=fb(u*3.,vec2(3.),8.,4);
    vec3 c=mix(V(.58,.40,.24),V(.86,.66,.43),clamp(.5+gr*.6+(r2-.5)*.7,0.,1.));c*=mix(.45,1.,gap)*(1.+lo*.12);return vec4(c,.5+gap*.16+gr*.05+ss(.1,.5,lo)*.3);`],
  ['gravel', 1.6, 1.7, .9, .05, 0, `
    float lo=fb(u*4.,vec2(4.),1.,4);float h=.16+lo*.16+fb(u*40.,vec2(40.),2.,3)*.1;vec3 c=mix(V(.17,.15,.14),V(.30,.27,.24),.5+lo+h*.3);
    for(int i=0;i<4;i++){float n=i==0?7.:i==1?13.:i==2?24.:44.;vec2 pw=u*n+vec2(fb(u*n,vec2(n),16.,3),fb(u*n,vec2(n),17.,3))*.35;vec3 v=vo(pw,vec2(n),6.+float(i),.9);float on=step(i==0?.72:i==1?.45:.25,v.z),e=edge(pw,vec2(n),6.+float(i),.9),q=on*ss(.03,.3,e)*(1.-.45*v.x);if(q>0.){float hh=.16+lo*.16+q*(i==0?.62:i==1?.42:i==2?.27:.17);if(hh>h){h=hh;c=mix(V(.24,.23,.23),V(.52,.49,.46),fract(v.z*37.))*(.7+.35*q+fb(u*60.,vec2(60.),19.,2)*.35);c=mix(c,V(.42,.28,.18),step(.82,fract(v.z*71.))*.5);}}}
    return vec4(c,h);`],
  ['concrete', 2.2, .7, .84, .06, 0, `
    float lo=fb(u*3.,vec2(3.),1.,5),n=fb(u*36.,vec2(36.),2.,4);vec3 v=vo(u*50.,vec2(50.),4.,.95);float pit=(1.-ss(.05,.28,v.x))*step(.78,v.z);float e=edge(u*2.+vec2(fb(u*5.,vec2(5.),9.,5),fb(u*5.,vec2(5.),19.,5))*.8,vec2(2.),3.,.95);float ck=(1.-ss(0.,.012,e))*ss(.0,.3,fb(u*2.,vec2(2.),21.,3));float h=.6+lo*.12+n*.12-pit*.2-ck*.35;vec3 c=vec3(.55+lo*.16+n*.10);c*=V(1.,.98,.94);c*=1.-ck*.5-pit*.2;c=mix(c,c*V(.72,.68,.62),ss(.1,.4,fb(u*4.,vec2(4.),12.,4))*.6);return vec4(c,h);`],
  ['birch', 1., .8, .7, .1, 0, `
    float lo=fb(u*vec2(3.,5.),vec2(3.,5.),1.,4);float ln=0.;for(int i=0;i<3;i++){float n=i==0?5.:i==1?9.:14.;vec2 g=u*vec2(n*.8,n*2.2)+float(i)*.3;vec2 r=vec2(floor(n*.8),floor(n*2.2));g=u*r;vec2 id=md(floor(g),r),f=fract(g)-.5;float a=h1(id,20.+float(i));if(a>.55){float w=.2+.28*h1(id,24.);ln=max(ln,(1.-ss(.05,.16,abs(f.y+(h1(id,27.)-.5)*.5)+abs(f.x)*.12))*step(abs(f.x),w));}}
    float sc=ss(.30,.36,fb(u*vec2(4.,6.),vec2(4.,6.),8.,5));vec3 c=mix(V(.70,.67,.62),V(.90,.88,.84),.5+lo);c=mix(c,V(.16,.13,.12),max(ln*.85,sc*.9));c=mix(c,V(.72,.52,.40),ss(.2,.5,fb(u*vec2(3.,2.),vec2(3.,2.),31.,3))*.3);return vec4(c,.6+lo*.12-ln*.2+sc*.25+fb(u*vec2(12.,50.),vec2(12.,50.),33.,3)*.08);`],
  ['hide', .30, .9, .55, .16, 0, `
    vec2 w=vec2(fb(u*5.,vec2(5.),1.,4),fb(u*5.,vec2(5.),2.,4));float e=edge(u*vec2(12.)+w*1.6,vec2(12.),3.,.95),e2=edge(u*34.+w*2.,vec2(34.),4.,.95);float cr=ss(0.,.16,e),po=ss(0.,.22,e2);float lo=fb(u*4.,vec2(4.),6.,5);float h=.40+.26*cr+.12*po+lo*.18;vec3 c=vec3(.66+.22*lo+.12*(cr-.5)+.08*po);return vec4(c,h);`],
  ['plain', .5, .25, .5, .1, 0, `
    float n=fb(u*40.,vec2(40.),1.,4),lo=fb(u*3.,vec2(3.),2.,4);return vec4(vec3(.84+n*.05+lo*.05),.5+n*.2);`],
  ['carpet', .5, 1.2, .98, 0, 0, `
    vec3 v=vo(u*44.,vec2(44.),4.,.7);float lo=fb(u*4.,vec2(4.),2.,4);float h=(1.-v.x)*.8;vec3 c=vec3(.60+.22*v.z+lo*.12)*(.55+.55*(1.-v.x));return vec4(c,h);`],
  ['ceramic', .6, .7, .16, .5, 0, `
    vec2 g=u*6.,id=mod(floor(g),6.),f=abs(fract(g)-.5);float e=.5-max(f.x,f.y);float t=ss(.03,.07,e);float r=h1(id,2.),n=fb(u*30.,vec2(30.),3.,3);vec3 c=vec3(.84+(r-.5)*.09+n*.03);c=mix(V(.44,.41,.37)*(1.+n*.4),c,t);return vec4(c,mix(.78+n*.1,.5+t*.04,t));`],
];
export const L = Object.fromEntries(DEF.map((d, i) => [d[0], i]));
export const TILE = DEF.map(d => d[1]);
export const LAYERS = DEF.length;
// add to a layer number to project the texture from the side it faces, for shapes without texture coordinates
export const TRI = 32;

const FSV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class TextureBank {
  free() { this.a.dispose(); this.b.dispose(); }
  constructor(renderer, size) {
    this.r = renderer; this.size = size; this.done = new Set();
    const make = () => {
      const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { depthBuffer: false }), t = rt.texture;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.generateMipmaps = false; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return rt;
    };
    this.a = make(); this.b = make();
    this.info = DEF.map(d => new THREE.Vector4(1 / d[1], d[5], d[3], d[4]));
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.bu = { ta: { value: null }, ly: { value: 0 }, sz: { value: size }, ns: { value: 1 }, rb: { value: new THREE.Vector2() } };
    this.second = new THREE.ShaderMaterial({
      vertexShader: FSV, uniforms: this.bu, depthTest: false, depthWrite: false, fragmentShader: `precision highp float;precision highp sampler2DArray;varying vec2 u;uniform sampler2DArray ta;uniform int ly;uniform float sz,ns;uniform vec2 rb;
      float H(ivec2 p){int s=int(sz);return texelFetch(ta,ivec3((p%s+s)%s,ly),0).a;}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=H(p),k=sz/1024.;
        float dx=(H(p+ivec2(1,0))-H(p-ivec2(1,0)))*2.+H(p+ivec2(1,1))-H(p+ivec2(-1,1))+H(p+ivec2(1,-1))-H(p+ivec2(-1,-1));
        float dy=(H(p+ivec2(0,1))-H(p-ivec2(0,1)))*2.+H(p+ivec2(1,1))-H(p+ivec2(1,-1))+H(p+ivec2(-1,1))-H(p+ivec2(-1,-1));
        vec3 n=normalize(vec3(-dx,-dy,1./(ns*3.2*k)));float o=0.;
        for(int r=0;r<4;r++){float R=(2.+float(r*r)*4.)*k+1.;for(int i=0;i<8;i++){float a=float(i)*.7853982+float(r)*.4;o+=max(0.,H(p+ivec2(vec2(cos(a),sin(a))*R))-h)*(1.-float(r)*.16);}}
        gl_FragColor=vec4(n.xy*.5+.5,clamp(rb.x+rb.y*(h-.5)*2.,.05,1.),clamp(1.-o/32.*3.7,.12,1.));}`
    });
  }
  // paint only the surfaces a map needs
  async bake(names, tick) {
    const todo = names.map(n => L[n]).filter(i => i !== undefined && !this.done.has(i)); if (!todo.length) return;
    const mats = todo.map(i => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: LIB + 'vec4 paint(){' + DEF[i][6] + '}\nvoid main(){gl_FragColor=clamp(paint(),0.,1.);}', depthTest: false, depthWrite: false }));
    const warm = new THREE.Scene(); for (const m of [...mats, this.second]) { const q = new THREE.Mesh(this.quad.geometry, m); q.frustumCulled = false; warm.add(q); }
    const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.a, 0);
    try { await this.r.compileAsync(warm, this.cam); } catch { /* compiles on first use instead */ }
    for (let k = 0; k < todo.length; k++) {
      const i = todo[k]; this.quad.material = mats[k]; this.r.setRenderTarget(this.a, i); this.r.render(this.scene, this.cam); mats[k].dispose();
      this.bu.ta.value = this.a.texture; this.bu.ly.value = i; this.bu.ns.value = DEF[i][2]; this.bu.rb.value.set(DEF[i][3], DEF[i][4]);
      this.quad.material = this.second; this.r.setRenderTarget(this.b, i); this.r.render(this.scene, this.cam); this.done.add(i);
      if (tick) await tick((k + 1) / todo.length);
    }
    this.r.setRenderTarget(old); const gl = this.r.getContext();
    for (const t of [this.a, this.b]) { const g = this.r.properties.get(t.texture).__webglTexture; this.r.state.activeTexture(gl.TEXTURE0); this.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, g); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.r.state.unbindTexture(); }
  }
}

// One small tiling noise picture used by wind, clouds, water, dust and colour variation.
export function noiseTexture() {
  const S = 128, d = new Uint8Array(S * S * 4);
  const per = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const h = (a, b) => hash2(((a % p) + p) % p + s * 91, ((b % p) + p) % p + s * 37); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  const f = (x, y, p, s, n) => { let a = .5, t = 0, w = 0; for (let i = 0; i < n; i++) { t += a * per(x * p, y * p, p, s + i); w += a; p *= 2; a *= .5; } return t / w; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, q = (j * S + i) * 4; d[q] = f(x, y, 4, 1, 4) * 255; d[q + 1] = f(x, y, 8, 11, 4) * 255; d[q + 2] = f(x, y, 16, 21, 3) * 255; d[q + 3] = hash2(i, j + 99) * 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
