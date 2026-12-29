// Storm clouds, ray-marched. Four grey pictures: skylight, sun from behind the throne, lightning left, lightning right.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
#include <pthread.h>
typedef float f;
static inline f clampf(f x,f a,f b){return x<a?a:x>b?b:x;}
static inline f mixf(f a,f b,f t){return a+(b-a)*t;}
static inline f smooth(f a,f b,f x){x=clampf((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static uint32_t hh(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static f G[256];
static inline f vn(f x,f y,f z){int X=floorf(x),Y=floorf(y),Z=floorf(z);f a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
#define N(i,j,k) (hh(X+i,Y+j,Z+k)&0xffff)/65535.f
 return mixf(mixf(mixf(N(0,0,0),N(1,0,0),a),mixf(N(0,1,0),N(1,1,0),a),b),mixf(mixf(N(0,0,1),N(1,0,1),a),mixf(N(0,1,1),N(1,1,1),a),b),c);}
static f fbm(f x,f y,f z,int o){f s=0,a=.5,t=0;for(int i=0;i<o;i++){s+=a*vn(x,y,z);t+=a;a*=.52;f nx=x*1.62+y*1.21+z*.1,ny=-x*1.2+y*1.63+z*.12,nz=z*2.03;x=nx+3.1f;y=ny+1.7f;z=nz+5.3f;}return s/t;}
static int W,H;static f *out;static int MODE;
// density: a bank of cloud with a tunnel of clear air behind the throne
static f bil(f x,f y,f z,int o){f s=0,a=.5,t=0;for(int i=0;i<o;i++){f v=fabsf(2*vn(x,y,z)-1);s+=a*v;t+=a;a*=.5;f nx=x*1.7+y*1.1,ny=-x*1.1+y*1.7;x=nx+2.3f;y=ny+7.1f;z=z*2.05f+3.7f;}return s/t;}
static int BANK=0,SQ=0,TALL=0;
static f bankd(f x,f y,f z,int o){f w=fbm(x*.55f+y*.3f+4,y*.5f-x*.2f,z*.5f,2);f top=.30f+.95f*(fbm(x*.62f+11,z*.55f+2,.5f,3)-.5f)-.10f*fabsf(z-1.5f);f d=(top-y)*1.15f+ .62f*(w-.5f);if(d<-.25f)return 0;d-=.40f*(1-bil(x*1.7f+w*2,y*1.9f+w,z*1.5f,o>3?4:2));d+=.08f;return clampf(d*6.5f,0,2.4f);}
static f dens(f x,f y,f z,int o){
 if(BANK)return bankd(x,y,z,o);
 f r=sqrtf(x*x*.62f+(y-.45f)*(y-.45f)*.95f);
 f qx=x*.80f+y*.60f,qy=-x*.60f+y*.80f;f warp=(fbm(qx*.62f+9,qy*.62f+3,z*.45f,2)*1.15f+.2f)*1.6f;
 f n=fbm(qx*.86f+warp,qy*.98f-warp*.35f,z*.7f,3);
 f hole=smooth(.45f,2.7f,r+z*.06f);
 f floorb=smooth(-.35f,-1.7f,y);
 f d=n-.60f+.27f*hole+.20f*floorb;
 if(d<-.10f)return 0;
 d-=.30f*(1-bil(qx*2.1f+warp,qy*2.3f,z*1.7f,o>3?4:2))*(1-.35f*floorb);d+=.115f;
 return clampf(d*9.0f,0,2.4f);}
static f lit(f x,f y,f z,f lx,f ly,f lz,int point,f reach){ // light left after crossing the cloud
 f dx=lx,dy=ly,dz=lz,L=reach;if(point){dx-=x;dy-=y;dz-=z;f q=sqrtf(dx*dx+dy*dy+dz*dz);dx/=q;dy/=q;dz/=q;L=q<reach?q:reach;}
 f s=0,st=L/7;for(int i=0;i<7;i++){f t=(i+.5f)*st;s+=dens(x+dx*t,y+dy*t,z+dz*t,3)*st;}return s;}
static void *work(void*arg){int id=(int)(intptr_t)arg;for(int j=id;j<H;j+=2)for(int i=0;i<W;i++){
  f asp=(f)W/H,u=((i+.5f)/W-.5f)*2*asp,v=(.5f-(j+.5f)/H)*2;if(SQ){u*=1.22f;v=v*1.22f+.36f;}if(TALL){f k=1.18f;u=((i+.5f)/W-.5f)*2*k;v=(.645f-(j+.5f)/H)*2*k*H/W+.36f;}f T=1,c[4]={0,0,0,0};
  f jit=(hh(i,j,7)&1023)/1024.f;const int S=64;f z0=0,z1=7.5f,st=(z1-z0)/S;
  for(int k=0;k<S&&T>.015f;k++){f z=z0+(k+jit)*st,sc=.86f+z*.115f,x=u*sc*1.55f,y=v*sc*1.55f+.15f;if(BANK){z*=.45f;x=u*1.9f*(.9f+z*.1f);y=v*1.05f*(.9f+z*.1f);}f d=dens(x,y,z,5);if(d<=.004f)continue;
   f a=1-expf(-d*st*1.55f);
   f up=expf(-lit(x,y,z,.25f,.92f,-.30f,0,2.2f)*1.55f);
   f sx=0,sy=.55f,sz=6.2f;f ds=lit(x,y,z,sx,sy,sz,1,3.2f);f rr=sqrtf((x-sx)*(x-sx)+(y-sy)*(y-sy));f sun=(expf(-ds*1.15f)+.16f*expf(-ds*.22f))*expf(-rr*.52f)*1.9f;
   f q0=(x+3.0f)*(x+3.0f)+(y-1.35f)*(y-1.35f)+(z-3.2f)*(z-3.2f),q1=(x-2.9f)*(x-2.9f)+(y-1.0f)*(y-1.0f)+(z-2.6f)*(z-2.6f);
   f b0=expf(-lit(x,y,z,-3.0f,1.35f,3.2f,1,2.4f)*.85f)/(.35f+q0*.55f),b1=expf(-lit(x,y,z,2.9f,1.0f,2.6f,1,2.4f)*.85f)/(.35f+q1*.55f);
   f pw=1-expf(-d*3.2f);
   c[0]+=T*a*(.16f+.84f*up)*(.55f+.45f*pw);c[1]+=T*a*sun*(.6f+.4f*pw);c[2]+=T*a*b0;c[3]+=T*a*b1;T*=1-a;}
  f rr=sqrtf(u*u*.8f+(v-.36f)*(v-.36f));if(!BANK)c[0]+=T*(.10f+.10f*smooth(-1,1,v));if(!BANK)c[1]+=T*(.95f*expf(-rr*rr*3.2f)+.38f*expf(-rr*1.5f));
  if(BANK){c[2]=c[2]+c[3];c[3]=1-T;}
  for(int k=0;k<4;k++)out[(j*W+i)*4+k]=c[k];}
 return 0;}
int main(int n,char**a){W=atoi(a[1]);H=atoi(a[2]);BANK=n>4&&a[4][0]=='b';SQ=n>4&&a[4][0]=='s';TALL=n>4&&a[4][0]=='t';out=malloc(sizeof(f)*W*H*4);pthread_t t[2];for(int i=0;i<2;i++)pthread_create(t+i,0,work,(void*)(intptr_t)i);for(int i=0;i<2;i++)pthread_join(t[i],0);FILE*o=fopen(a[3],"wb");fwrite(out,sizeof(f),W*H*4,o);fclose(o);return 0;}
