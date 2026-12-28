// Every surface texture is baked on the graphics card at start-up: colour + height, then normal + roughness + occlusion.
const canvas=$('c');const ren=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});
ren.toneMapping=THREE.NoToneMapping;ren.info.autoReset=false;ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
const fsS=new THREE.Scene(),fsC=new THREE.Camera(),fsQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2));fsQ.frustumCulled=false;fsS.add(fsQ);
const blit=(m,t,ly)=>{fsQ.material=m;ren.setRenderTarget(t,ly);ren.render(fsS,fsC)};
const FSV='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NL=20;
const BN=`precision highp float;precision highp int;varying vec2 u;
uint hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return v.x^v.y;}
float h1(vec2 p,float s){return float(hu(uvec3(ivec3(ivec2(floor(p))+4096,int(s*17.)+77)))&0xffffffu)/16777215.;}
vec2 h2(vec2 p,float s){return vec2(h1(p,s),h1(p,s+3.7));}
vec2 md(vec2 p,vec2 r){return mod(p,r);}
// tileable gradient noise, -1..1
float pn(vec2 p,vec2 r,float s){vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);float v[4];for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1);float a=h1(md(i+o,r),s)*6.2831853;v[k]=dot(vec2(cos(a),sin(a)),f-o);}return mix(mix(v[0],v[1],w.x),mix(v[2],v[3],w.x),w.y)*1.5;}
float fb(vec2 p,vec2 r,float s,int n){float a=.5,v=0.;for(int i=0;i<n;i++){v+=a*pn(p,r,s+float(i));p*=2.;r*=2.;a*=.5;}return v;}
float rdg(vec2 p,vec2 r,float s,int n){float a=.5,v=0.;for(int i=0;i<n;i++){float q=1.-abs(pn(p,r,s+float(i)));v+=a*q*q;p*=2.;r*=2.;a*=.5;}return v;}
// tileable cells: F1, F2, id
vec3 vo(vec2 p,vec2 r,float s,float j){vec2 i=floor(p),f=fract(p);vec3 d=vec3(9.,9.,0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=md(i+g,r),o=(h2(c,s)-.5)*j+.5;float q=length(g+o-f);if(q<d.x){d.y=d.x;d.x=q;d.z=h1(c,s+9.);}else if(q<d.y)d.y=q;}return d;}
// distance to cell borders
float edge(vec2 p,vec2 r,float s,float j){vec2 i=floor(p),f=fract(p),mg,mr;float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=(h2(md(i+g,r),s)-.5)*j+.5,q=g+o-f;float d=dot(q,q);if(d<m){m=d;mr=q;mg=g;}}m=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),o=(h2(md(i+g,r),s)-.5)*j+.5,q=g+o-f;if(dot(mr-q,mr-q)>1e-5)m=min(m,dot(.5*(mr+q),normalize(q-mr)));}return m;}
// scattered straws/fibres: x=coverage height, y=id
vec2 straw(vec2 p,vec2 r,float s,float ln,float wd,float dir,float spr){vec2 i=floor(p),f=fract(p),b=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=md(i+g,r),o=h2(c,s);float a=dir+(h1(c,s+5.)-.5)*spr,id=h1(c,s+8.);vec2 q=f-g-o,t=vec2(cos(a),sin(a));float al=dot(q,t),ac=dot(q,vec2(-t.y,t.x))+al*al*(id-.5)*.8,w=wd*(.5+id);float k=(1.-abs(ac)/w)*step(abs(al),ln*(.5+.5*id));if(k>0.){float z=sqrt(k)*.35+id*.65;if(z>b.x)b=vec2(z,h1(c,s+11.));}}return b;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 hx(float r,float g,float b){return vec3(r,g,b);}
`;
const LAYER=[
// 0 trodden llano earth: clods, pebbles, cracks, bits of straw
`float lo=fb(u*4.,vec2(4.),1.,5),hi=fb(u*32.,vec2(32.),2.,4);float ck=edge(u*7.+vec2(fb(u*8.,vec2(8.),3.,3))*.5,vec2(7.),4.,.9);float cm=ss(-.1,.35,fb(u*3.,vec2(3.),5.,3));float cr=(1.-ss(.0,.05,ck))*cm;
 float h=.5+lo*.35+hi*.16-cr*.3;vec3 c=mix(hx(.42,.29,.19),hx(.64,.47,.32),ss(-.5,.6,lo+hi*.6));c*=1.-cr*.55;
 for(int i=0;i<3;i++){float n=i==0?8.:i==1?17.:38.;vec2 pw=u*n+vec2(fb(u*n,vec2(n),16.,3),fb(u*n,vec2(n),17.,3))*.3;vec3 v=vo(pw,vec2(n),6.+float(i),.9);float on=step(i==0?.93:i==1?.9:.84,v.z),e=edge(pw,vec2(n),6.+float(i),.9),q=on*ss(.1,.36,e)*(1.-.5*v.x);if(q>0.){float hh=.42+lo*.35+q*(i==0?.5:i==1?.34:.2);if(hh>h){h=hh;c=mix(hx(.4,.32,.25),hx(.62,.53,.43),fract(v.z*37.))*(.72+.4*q+fb(u*60.,vec2(60.),19.,2)*.3);}}}
 vec2 s=straw(u*13.,vec2(13.),20.,.42,.018,0.,6.28);if(s.x>.5&&s.y>.45){h=max(h,.5+lo*.35+s.x*.14);c=mix(hx(.55,.44,.26),hx(.78,.68,.44),s.y);}
 return vec4(c,h);`,
// 1 dead grass mat over soil
`float lo=fb(u*4.,vec2(4.),1.,4);float h=.12+lo*.12;vec3 c=mix(hx(.36,.27,.17),hx(.48,.37,.24),.5+lo);
 for(int i=0;i<9;i++){float n=6.+float(i)*2.;vec2 s=straw(u*n+float(i)*.37,vec2(n),30.+float(i)*7.,.62,.03+.012*float(i&1),1.57,float(i)<4.?6.3:3.4);if(s.x>0.){float hh=.14+float(i)*.075+s.x*.18+lo*.1;if(hh>h){h=hh;vec3 g=mix(hx(.44,.35,.2),hx(.76,.65,.41),s.y);g=mix(g,hx(.38,.4,.2),step(.78,fract(s.y*13.))*.7);c=g*(.74+.3*s.x)*(.74+.03*float(i));}}}
 return vec4(c,h);`,
// 2 wet river mud with ripples
`float w=fb(u*3.,vec2(3.),1.,4);float rp=sin((u.y*9.+w*1.5+fb(u*6.,vec2(6.),4.,3)*.7)*6.2831853)*.5+.5;float h=.35+w*.4+rp*.14+fb(u*24.,vec2(24.),2.,4)*.13;vec2 pw=u*13.+vec2(fb(u*13.,vec2(13.),16.,3),fb(u*13.,vec2(13.),17.,3))*.35;vec3 v=vo(pw,vec2(13.),3.,.9);float p=step(.93,v.z)*ss(.08,.3,edge(pw,vec2(13.),3.,.9))*(1.-.4*v.x);h=max(h,.33+w*.4+p*.35);vec3 c=mix(hx(.2,.155,.11),hx(.37,.29,.21),ss(.2,.75,h));c=mix(c,hx(.45,.4,.34),step(.01,p));return vec4(c,h);`,
// 3 weathered stone with cracks and lichen
`vec2 q=u*4.+vec2(fb(u*5.,vec2(5.),7.,4),fb(u*5.,vec2(5.),8.,4))*.55;float r=rdg(q,vec2(4.),1.,6),f=fb(u*28.,vec2(28.),2.,5);float e=edge(u*4.+vec2(fb(u*6.,vec2(6.),9.,4))*.7,vec2(4.),3.,.95);float ck=(1.-ss(0.,.022,e))*ss(-.15,.3,fb(u*3.,vec2(3.),21.,3));float h=.28+r*.55+f*.16-ck*.24;
 vec3 c=mix(hx(.33,.3,.27),hx(.63,.59,.53),ss(.25,.85,h));c*=1.-ck*.5;c=mix(c,hx(.52,.44,.34),ss(.1,.5,fb(u*3.,vec2(3.),11.,3))*.5);float li=ss(.15,.28,fb(u*7.,vec2(7.),12.,5));c=mix(c,mix(hx(.6,.62,.5),hx(.74,.7,.52),f+.5),li*.65);h+=li*.05;return vec4(c,h);`,
// 4 bark: long broken plates with furrows between
`vec2 w=vec2(fb(u*vec2(4.,5.),vec2(4.,5.),1.,4)*.55,fb(u*vec2(5.,4.),vec2(5.,4.),2.,3)*.9);vec2 p=u*vec2(9.,3.)+w;float e=edge(p,vec2(9.,3.),3.,.95);float e2=edge(u*vec2(20.,10.)+w*2.2,vec2(20.,10.),4.,.95),e3=edge(u*vec2(44.,15.)+w*3.,vec2(44.,15.),14.,.95);
 float dv=ss(-.25,.35,fb(u*3.,vec2(3.),9.,3));float pl=mix(.45,1.,ss(.0,mix(.05,.13,dv),e)),fi=rdg(u*vec2(30.,5.)+w*2.,vec2(30.,5.),5.,4),sc=ss(0.,.07,e2),s3=ss(0.,.1,e3);float gr=fb(u*vec2(70.,30.),vec2(70.,30.),6.,3);float h=pl*(.36+.2*sc+.1*s3+.26*fi)+.09*gr-(1.-pl)*.18;
 vec3 c=mix(hx(.27,.21,.165),hx(.47,.4,.33),ss(.22,.7,h));c=mix(c,hx(.62,.555,.475),ss(.55,.98,h+gr*.15));c=mix(c,hx(.46,.32,.22),ss(.12,.42,fb(u*vec2(6.,3.),vec2(6.,3.),12.,3))*.5);c*=.88+.3*gr;c*=mix(.62,1.,pl*pl);
 float li=ss(.14,.26,fb(u*9.,vec2(9.),13.,5))*ss(.4,.62,h);c=mix(c,mix(hx(.52,.55,.44),hx(.7,.71,.62),fi),li*.5);return vec4(c,h);`,
// 5 split and weathered wood: grain, checks, knots
`vec2 p=u;float kn=0.;vec2 off=vec2(0.);for(int i=0;i<3;i++){vec2 c=h2(vec2(float(i),3.),4.);vec2 d=fract(u-c+.5)-.5;d.x*=2.6;float r=length(d*vec2(1.,.8));float g=exp(-r*r*140.);kn=max(kn,g);off+=normalize(d+1e-4)*exp(-r*r*46.)*.055;}p-=off*vec2(1.,.2);
 float wv=fb(vec2(p.x*3.,p.y*2.),vec2(3.,2.),1.,3)*.05;float x=p.x+wv;float gr=fb(vec2(x*30.,p.y*2.),vec2(30.,2.),2.,4),fi=fb(vec2(x*110.,p.y*5.),vec2(110.,5.),3.,3);float rg=.5+.5*sin((x*17.+fb(vec2(x*5.,p.y*1.),vec2(5.,1.),5.,3)*2.2)*6.2831853);
 float ch=abs(pn(vec2(x*13.+fi*.12,p.y*2.),vec2(13.,2.),7.));float mk=ss(.05,.4,fb(u*vec2(5.,3.),vec2(5.,3.),8.,3));float ck=(1.-ss(.0,.06,ch))*mk;
 float h=.58+gr*.28+fi*.22+rg*.1-ck*.55-kn*.1;vec3 c=mix(hx(.4,.27,.17),hx(.74,.57,.39),clamp(.5+gr*.75+fi*.35+(rg-.5)*.35,0.,1.));c=mix(c,hx(.24,.14,.08),kn*.85);c*=1.-ck*.75;c=mix(c,hx(.55,.51,.46),ss(0.,.5,fb(u*vec2(2.,3.),vec2(2.,3.),10.,4))*.55);return vec4(c,h);`,
// 6 sawn log end: growth rings, drying cracks, saw marks, bark rim
`vec2 d=u-.5;float a=atan(d.y,d.x);d+=vec2(.025,-.018)*(1.-ss(0.,.5,length(d)));float wb=pn(vec2(cos(a),sin(a))*2.+7.,vec2(64.),1.)*.05+pn(vec2(cos(a),sin(a))*5.+17.,vec2(64.),2.)*.016;float r=length(d)*2./.94*(1.+wb*ss(.05,.7,length(d)*2.));
 float q=r*17.+pn(vec2(r*9.,3.),vec2(64.),3.)*1.6+pn(d*26.+20.,vec2(64.),14.)*.12;float rg=fract(q),lt=ss(.35,.93,rg)*(1.-ss(.93,1.,rg));float ry=pn(vec2(a*22.,r*3.),vec2(256.),4.);
 float ck=0.;for(int i=0;i<9;i++){float fa=h1(vec2(float(i),1.),6.)*6.2831853,ln=.35+.65*h1(vec2(float(i),2.),6.);float da=abs(mod(a-fa+pn(vec2(r*7.,float(i)*3.),vec2(64.),8.)*.09+3.14159,6.2831853)-3.14159)*r;float w=.021*ss(1.-ln,1.05,r)*(i<3?1.7:.8);if(i<2)w=max(w,.016*ss(.95,.0,r)+.004);ck=max(ck,1.-ss(w*.4,w,da));}
 float sw=pn(vec2((d.x*.8+d.y*.6)*46.+pn(d*7.+9.,vec2(64.),11.)*.8,(d.y-d.x)*3.)+50.,vec2(256.),9.);float bk=ss(.955,.985,r);float gr=pn(d*170.+90.,vec2(512.),12.);
 float h=.6+lt*.16+sw*.12+ry*.04+gr*.08-ck*.6;vec3 c=mix(hx(.8,.63,.42),hx(.55,.35,.2),lt*.8);c=mix(c*hx(.78,.6,.48),c,ss(.3,.62,r+wb));c*=.9+.16*ry+.12*sw+.12*gr;c=mix(c,hx(.6,.54,.45),ss(-.1,.5,pn(d*5.+3.,vec2(64.),13.))*.5);c=mix(c,hx(.14,.08,.045),ck*.93);
 vec3 bc=mix(hx(.12,.08,.05),hx(.36,.26,.18),.5+.5*pn(vec2(a*14.,r*30.),vec2(512.),15.));c=mix(c,bc,bk);h=mix(h,.55+.3*pn(vec2(a*14.,r*22.),vec2(512.),15.),bk);h-=.25*exp(-pow((r-.955)*70.,2.));return vec4(c,h);`,
// 7 limewashed mud plaster: trowel sweeps, hairline cracks, chips
`float lo=fb(u*3.,vec2(3.),1.,5),md2=fb(u*11.,vec2(11.),2.,4);float sw=fb(vec2(u.x*5.+lo,u.y*17.+lo*3.),vec2(5.,17.),3.,3);float ck=edge(u*3.+vec2(fb(u*6.,vec2(6.),5.,5),fb(u*6.,vec2(6.),15.,5))*.9,vec2(3.),4.,.95);float cm=ss(-.05,.3,fb(u*2.,vec2(2.),6.,3));float cr=(1.-ss(.0,.013,ck))*cm;
 float ch=ss(.27,.31,fb(u*5.,vec2(5.),8.,6));float h=.66+lo*.2+md2*.12+sw*.1+fb(u*50.,vec2(50.),9.,3)*.07-cr*.35-ch*.3;vec3 c=mix(hx(.7,.62,.5),hx(.9,.85,.74),clamp(.55+lo*.8+sw*.4,0.,1.));c=mix(c,hx(.6,.45,.31)*(.85+md2*.5),ch);c*=1.-cr*.5;vec2 s=straw(u*12.,vec2(12.),21.,.4,.014,0.,6.28);if(s.x>.62&&s.y>.5){c=mix(c,hx(.72,.6,.36),.6);h+=.04;}return vec4(c,h);`,
// 8 mud bricks
`vec2 g=u*vec2(4.,8.);g+=vec2(fb(u*6.,vec2(6.),3.,3),fb(u*6.,vec2(6.),4.,3))*.12;g.x+=mod(floor(g.y),2.)*.5;vec2 id=mod(floor(g),vec2(4.,8.)),f=abs(fract(g)-.5);float e=min((.5-f.x)*2.,(.5-f.y));e+=fb(u*20.,vec2(20.),5.,4)*.09;float b=ss(.03,.15,e);float n=fb(u*14.,vec2(14.),6.,5),i=h1(id,7.);
 float h=b*(.62+.16*i+n*.3)+(1.-b)*(.2+n*.2);vec3 c=mix(hx(.47,.33,.22),hx(.68,.5,.34),clamp(i*.7+n*.7+.2,0.,1.));c=mix(hx(.52,.43,.33)*(.8+n*.4),c,b);vec2 s=straw(u*16.,vec2(16.),21.,.4,.02,0.,6.28);if(s.x>.5&&s.y>.4){c=mix(c,hx(.74,.62,.38),.7);h+=.05;}return vec4(c,h);`,
// 9 thatch: packed palm straw running down the slope
`float h=0.;vec3 c=hx(.1,.07,.04);for(int i=0;i<8;i++){float n=8.+float(i)*2.;vec2 s=straw(u*vec2(n*2.2,n*.5)+float(i)*.31,vec2(floor(n*2.2),floor(n*.5)),40.+float(i)*5.,1.,.085,1.5708,.55);if(s.x>0.){float hh=.08+float(i)*.095+s.x*.2;if(hh>h){h=hh;c=mix(hx(.36,.28,.17),hx(.74,.63,.4),s.y);c=mix(c,hx(.5,.48,.42),step(.6,fract(s.y*7.))*.7);c*=.42+.075*float(i)+.2*s.x;}}}return vec4(c,h);`,
// 10 coarse handwoven cotton
`vec2 n=vec2(46.);vec2 p=u*n+vec2(fb(u*8.,vec2(8.),1.,3),fb(u*8.,vec2(8.),2.,3))*1.1;vec2 i=floor(p),f=fract(p)-.5;float ck=mod(i.x+i.y,2.);float a=ck>.5?f.x:f.y,b=ck>.5?f.y:f.x;float th=(.7+.6*h1(md(ck>.5?vec2(i.x,0.):vec2(0.,i.y),n),3.));float h=sqrt(max(0.,1.-a*a*4.2/th))*(1.-b*b*1.6);float d=fb(u*4.,vec2(4.),5.,4);vec3 c=vec3(.7+.2*h1(md(i,n),4.)*.5+d*.22)*(.55+.45*h);c=mix(c,c*hx(.7,.58,.45),ss(.0,.5,fb(u*3.,vec2(3.),6.,4))*.6);return vec4(c,h*.8);`,
// 11 old dry skin: fine creases, pores, a few veins
`vec2 w=vec2(fb(u*5.,vec2(5.),1.,4),fb(u*5.,vec2(5.),2.,4));float e=edge(u*vec2(22.,34.)+w*2.4,vec2(22.,34.),3.,.95),e2=edge(u*62.+w*2.,vec2(62.),4.,.95);float cr=ss(0.,.13,e),po=ss(0.,.22,e2);float vn=1.-ss(0.,.1,abs(pn(u*vec2(2.,1.)+w*.9,vec2(2.,1.),5.)));float lo=fb(u*4.,vec2(4.),6.,5);float h=.46+.16*cr+.09*po+lo*.22+vn*.12;vec3 c=mix(hx(.54,.49,.45),hx(.76,.71,.65),clamp(.5+lo*.9+.2*(cr-.5),0.,1.));c=mix(c,hx(.5,.5,.55),vn*.25);c=mix(c,hx(.6,.42,.36),ss(.15,.5,fb(u*5.,vec2(5.),8.,4))*.45);c*=.88+.12*cr;return vec4(c,h);`,
// 12 worn iron with rust. Bare metal sits low, rust sits high.
`float lo=fb(u*4.,vec2(4.),1.,6),fi=fb(u*40.,vec2(40.),2.,4);float ru=ss(-.02,.2,lo+fi*.3);float sc=ss(.86,1.,1.-abs(pn(vec2(u.x*3.+u.y*2.,u.y*60.),vec2(1.,60.),3.)));vec3 v=vo(u*30.,vec2(30.),4.,.9);float pit=(1.-ss(.1,.35,v.x))*step(.6,v.z);float h=mix(.3+fi*.05+sc*.05,.62+lo*.3+fi*.28-pit*.2,ru);vec3 c=mix(hx(.4,.4,.41)*(1.+fi*.2+sc*.4),mix(hx(.3,.16,.09),hx(.62,.34,.16),clamp(.5+fi+lo,0.,1.)),ru);return vec4(c,h);`,
// 13 palm trunk: ringed leaf scars over fibre
`float w=fb(u*vec2(4.,3.),vec2(4.,3.),1.,4)*.35;float y=u.y*7.+w;float f=fract(y),rg=ss(0.,.16,f)*(1.-ss(.72,1.,f));float fi=fb(vec2(u.x*60.,u.y*8.),vec2(60.,8.),2.,4);float ck=(1.-ss(0.,.16,abs(pn(vec2(u.x*26.+w,u.y*2.),vec2(26.,2.),3.))))*ss(-.1,.3,fb(u*4.,vec2(4.),8.,3));float h=.3+rg*.36+fi*.3-ck*.25;vec3 c=mix(hx(.24,.18,.13),hx(.6,.53,.44),clamp(h+fi*.3,0.,1.));c=mix(c,hx(.55,.56,.46),ss(.15,.35,fb(u*8.,vec2(8.),5.,4))*.5);return vec4(c,h);`,
// 14 fired clay
`float lo=fb(u*4.,vec2(4.),1.,5),ln=fb(vec2(u.x*2.,u.y*44.),vec2(2.,44.),2.,3),g=fb(u*60.,vec2(60.),3.,3);float h=.55+ln*.22+lo*.15+g*.15;vec3 c=mix(hx(.52,.3,.2),hx(.8,.52,.36),clamp(.5+lo*.9+ln*.4,0.,1.));c=mix(c,hx(.16,.12,.1),ss(.12,.5,fb(u*2.,vec2(2.),5.,4))*.55);c*=.9+g*.3;return vec4(c,h);`,
// 15 plaited palm straw
`vec2 n=vec2(14.);vec2 q=u*n;vec2 r=vec2(q.x+q.y,q.x-q.y+28.);vec2 i=floor(r),f=fract(r)-.5;float ck=mod(i.x+i.y,2.);float a=ck>.5?f.x:f.y,b=ck>.5?f.y:f.x;float st=.5+.5*sin(a*44.+h1(md(i,vec2(28.)),2.)*6.);float h=(1.-a*a*3.2)*(1.-b*b*1.3)*(.86+.14*st);float t=h1(md(i,vec2(28.)),5.);vec3 c=mix(hx(.6,.47,.26),hx(.87,.76,.5),t*.6+.4*st)*(.45+.6*h);c=mix(c,hx(.4,.3,.18),ss(.1,.5,fb(u*3.,vec2(3.),6.,4))*.5);return vec4(c,h);`,
// 16 dry bone
`float lo=fb(u*4.,vec2(4.),1.,5),g=fb(vec2(u.x*40.,u.y*9.),vec2(40.,9.),2.,4);vec3 v=vo(u*34.,vec2(34.),3.,.95);float p=(1.-ss(.08,.3,v.x))*step(.86,v.z);float ck=1.-ss(0.,.03,abs(pn(vec2(u.x*9.+lo,u.y*2.),vec2(9.,2.),5.)));ck*=ss(0.,.3,lo+.1);float h=.7+lo*.15+g*.1-p*.28-ck*.4;vec3 c=mix(hx(.62,.52,.37),hx(.91,.86,.73),clamp(.6+lo+g*.4,0.,1.));c*=1.-.45*p;c=mix(c,hx(.3,.21,.14),ck*.7);return vec4(c,h);`,
// 17 fallen leaves on dark soil
`float lo=fb(u*5.,vec2(5.),1.,4);float h=.1+lo*.15;vec3 c=mix(hx(.13,.1,.07),hx(.27,.2,.13),.5+lo);for(int k=0;k<8;k++){float n=5.+float(k);vec2 p=u*n+float(k)*.41,i=floor(p),f=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),cc=md(i+g,vec2(n)),o=h2(cc,50.+float(k)*3.);float id=h1(cc,60.+float(k)),a=id*6.28;vec2 d=f-g-o;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d/=.42*(.6+.5*fract(id*7.));float w=.42*(1.-d.x*d.x)*(1.-.35*d.x);float m=w-abs(d.y);if(abs(d.x)<1.&&m>0.){float rib=1.-ss(0.,.05,abs(d.y)),vv=1.-ss(0.,.05,abs(fract(d.x*4.-abs(d.y)*3.)-.5));float hh=.16+float(k)*.085+(abs(d.y)*.5+d.x*d.x*.12)*.3+fract(id*13.)*.05;if(hh>h){h=hh;c=mix(hx(.34,.2,.1),hx(.67,.47,.25),fract(id*31.));c=mix(c,hx(.36,.35,.16),step(.8,fract(id*17.)));c*=(.55+.06*float(k))*(1.+.3*rib+.12*vv);}}}}return vec4(c,h);`,
// 18 short animal coat
`float h=0.;float lo=fb(u*4.,vec2(4.),1.,4);for(int i=0;i<6;i++){float n=26.+float(i)*6.;vec2 s=straw(u*vec2(n,n*.6)+float(i)*.3+lo*.3,vec2(n,floor(n*.6)),70.+float(i)*4.,.8,.1,1.5708,1.);h=max(h,float(i)*.11+s.x*.4);}vec3 c=vec3(.5+.42*h+lo*.2);return vec4(c,h);`,
// 19 a shirt slept in for a hundred years: creases, pulled threads, a stitched patch, stains
`vec2 w=vec2(fb(u*3.,vec2(3.),1.,4),fb(u*3.,vec2(3.),2.,4));float f1=rdg(u*vec2(4.,2.)+w*.9,vec2(4.,2.),3.,2),f2=rdg(u*vec2(4.,5.)+w*1.6+3.,vec2(4.,5.),5.,3),f3=rdg(u*vec2(11.,8.)+w*2.4,vec2(11.,8.),7.,3);
 vec2 n=vec2(104.),p=u*n+w*2.2,i=floor(p),q=fract(p)-.5;float ck=mod(i.x+i.y,2.),a=ck>.5?q.x:q.y,b=ck>.5?q.y:q.x;float id=h1(ck>.5?vec2(mod(i.x,104.),5.):vec2(7.,mod(i.y,104.)),8.);float th=sqrt(max(0.,1.-a*a*(3.4+1.6*id)))*(1.-b*b*1.5);
 float h=.03+f1*f1*.78+f2*.5+f3*.2+th*.02+(id-.5)*.012;vec3 c=vec3(.76+.1*(id-.5))*(.84+.16*th);
 for(int k=0;k<3;k++){vec2 o=h2(vec2(float(k),2.),31.),sz=vec2(.05,.045)+.035*h2(vec2(float(k),4.),32.),d=abs(fract(u-o+w*.02+.5)-.5)-sz;float m=max(d.x,d.y),in_=1.-ss(-.003,.003,m),al2=(d.x>d.y?u.y:u.x)*70.;float st=(1.-ss(.0012,.0032,abs(m+.009)))*step(.42,fract(al2));c=mix(c,c*mix(vec3(.72,.76,.86),vec3(.9,.8,.66),h1(vec2(float(k),1.),33.)),in_*.8);h+=in_*.03;c=mix(c,vec3(.2,.17,.14),st);h+=st*.02;h-=(1.-ss(0.,.006,abs(m)))*.025;}
 float ho=ss(.385,.43,fb(u*8.,vec2(8.),12.,5)+f3*.03);c=mix(c,vec3(.13,.11,.1),ho*.8);h-=ho*.12;c*=mix(.6,1.1,ss(.12,.8,h));c=mix(c,c*vec3(.68,.53,.4),ss(-.02,.42,fb(u*3.,vec2(3.),15.,5))*.75);c=mix(c,c*vec3(.5,.42,.36),ss(.2,.34,fb(u*5.,vec2(5.),17.,5))*.6);return vec4(c,h);`
];
// tile size in metres, parallax depth (share of a tile), normal strength, base roughness, roughness swing, metal
const LP=[[2.4,.022,1.1,.95,-.1,0],[1.5,.02,.8,.95,-.05,0],[2.6,.012,1,.45,.45,0],[2.2,.03,1.3,.88,.05,0],[.95,.04,1.25,.92,-.08,0],[.95,.014,1.1,.78,.1,0],[1,.035,1.5,.84,0,0],[2.4,.007,1,.9,.02,0],[1.8,.024,1.3,.95,0,0],[1.3,.04,1.5,.9,0,0],[.2,.01,.85,.95,0,0],[.15,.004,.6,.76,.12,0],[.7,.006,.8,.38,.5,1],[1.1,.03,1.2,.92,0,0],[.7,.006,.8,.72,.05,0],[.42,.025,1.2,.8,0,0],[.5,.012,1,.6,.1,0],[1.7,.03,1.3,.86,0,0],[.36,.02,1.1,.85,0,0],[.56,.012,4.2,.95,0,0]];
let TS=1024,texA,texB,tNoise;
const bakeU={ta:{value:null},ly:{value:0},sz:{value:1024},ns:{value:1},rb:{value:new THREE.Vector2()}};
// the array target ignores filter options, so set them on its texture directly
const arr=()=>{const t=new THREE.WebGLArrayRenderTarget(TS,TS,NL,{depthBuffer:false}),x=t.texture;x.minFilter=THREE.LinearMipmapLinearFilter;x.magFilter=THREE.LinearFilter;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.generateMipmaps=false;x.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());return t};
let bakeB;
function bakeInit(sz){TS=sz;texA=arr();texB=arr();bakeU.sz.value=sz;
 bakeB=new THREE.ShaderMaterial({vertexShader:FSV,uniforms:bakeU,depthTest:false,depthWrite:false,fragmentShader:`precision highp float;precision highp sampler2DArray;varying vec2 u;uniform sampler2DArray ta;uniform int ly;uniform float sz,ns;uniform vec2 rb;
 float H(ivec2 p){int s=int(sz);return texelFetch(ta,ivec3((p%s+s)%s,ly),0).a;}
 void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=H(p),k=sz/1024.;float dx=(H(p+ivec2(1,0))-H(p-ivec2(1,0)))*2.+H(p+ivec2(1,1))-H(p+ivec2(-1,1))+H(p+ivec2(1,-1))-H(p+ivec2(-1,-1)),dy=(H(p+ivec2(0,1))-H(p-ivec2(0,1)))*2.+H(p+ivec2(1,1))-H(p+ivec2(1,-1))+H(p+ivec2(-1,1))-H(p+ivec2(-1,-1));
 vec3 n=normalize(vec3(-dx,-dy,1./(ns*3.2*k)));float o=0.;for(int r=0;r<4;r++){float R=(2.+float(r*r)*4.)*k+1.;for(int i=0;i<8;i++){float a=float(i)*.7853982+float(r)*.4;o+=max(0.,H(p+ivec2(vec2(cos(a),sin(a))*R))-h)*(1.-float(r)*.16);}}
 float ao=clamp(1.-o/32.*3.7,.12,1.);gl_FragColor=vec4(n.xy*.5+.5,clamp(rb.x+rb.y*(h-.5)*2.,.05,1.),ao);}`})}
let bakeM;
function bakeCompile(){bakeM=LAYER.map(l=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:BN+'vec4 f(){'+l+'}void main(){vec4 c=f();gl_FragColor=clamp(c,0.,1.);}',depthTest:false,depthWrite:false}));const sc=new THREE.Scene();for(const m of[...bakeM,bakeB]){const q=new THREE.Mesh(fsQ.geometry,m);q.frustumCulled=false;sc.add(q)}ren.setRenderTarget(texA,0);return ren.compileAsync(sc,fsC)}
function bakeLayer(i){const m=bakeM[i];blit(m,texA,i);m.dispose();
 bakeU.ta.value=texA.texture;bakeU.ly.value=i;bakeU.ns.value=LP[i][2];bakeU.rb.value.set(LP[i][3],LP[i][4]);blit(bakeB,texB,i)}
function bakeDone(){ren.setRenderTarget(null);const gl=ren.getContext();for(const t of[texA,texB]){const g=ren.properties.get(t.texture).__webglTexture;ren.state.activeTexture(gl.TEXTURE0);ren.state.bindTexture(gl.TEXTURE_2D_ARRAY,g);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);ren.state.unbindTexture()}}
// one small tiling noise picture used by wind, clouds, water, dust and colour variation
function noiseTex(){const S=256,d=new Uint8Array(S*S*4),per=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);const h=(a,b)=>hs3((a%p+p)%p,(b%p+p)%p,s);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)},fb=(x,y,p,s,n)=>{let a=.5,t=0,w=0;for(let i=0;i<n;i++){t+=a*per(x*p,y*p,p,s+i);w+=a;p*=2;a*=.5}return t/w};
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=i/S,y=j/S,q=(j*S+i)*4;d[q]=fb(x,y,4,1,5)*255;d[q+1]=fb(x,y,8,11,5)*255;d[q+2]=fb(x,y,16,21,4)*255;d[q+3]=hs3(i,j,99)*255}
 tNoise=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);tNoise.wrapS=tNoise.wrapT=THREE.RepeatWrapping;tNoise.minFilter=THREE.LinearMipmapLinearFilter;tNoise.magFilter=THREE.LinearFilter;tNoise.generateMipmaps=true;tNoise.needsUpdate=true}
