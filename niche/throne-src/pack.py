# Turn the renders into small web pictures. Light is stored as a square root, so dark parts keep their detail.
import sys,json,os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from view import *
from PIL import Image
src,arc=sys.argv[1],sys.argv[2]; OUT=os.path.join(HERE,'../site/throne/')
def straight(a): # colour without its edge fade, bled outwards so edges stay clean
    rgb,al=a[...,:3],np.clip(a[...,3:],0,1); acc=np.zeros_like(rgb); w=np.zeros_like(al); base=np.where(al>.02,rgb/np.maximum(al,.02),0); solid=(al>.6).astype(np.float32)
    for s in(2,6,18,60):
        c=cv2.GaussianBlur(base*solid,(0,0),s); k=cv2.GaussianBlur(solid[...,0],(0,0),s)[...,None]; m=(w<.5)&(k>1e-3); acc=np.where(m,c/np.maximum(k,1e-3),acc); w=np.where(m,1,w)
    t=np.clip((al-.25)/.6,0,1); return base*t+acc*(1-t),al
enc=lambda x,m:np.clip(np.sqrt(np.clip(x/m,0,1)),0,1)
def save(name,rgb,al=None,q=80):
    b=(np.clip(rgb,0,1)*255+.5).astype(np.uint8)[...,::-1]
    im=Image.fromarray(b if al is None else np.dstack([b,(np.clip(al[...,0],0,1)*255+.5).astype(np.uint8)])); im.save(OUT+name+'.webp',quality=q,method=6,exact=True); print(name,im.size,os.path.getsize(OUT+name+'.webp')//1024,'KB')
for n,m,q in(('storm',1,82),('key',2,80),('halo',4,80),('bolt',3,74)):
    c,al=straight(load(f'{src}-{n}.exr')); fade=np.clip(cv2.GaussianBlur(al[...,0],(0,0),3)[...,None]*3,0,1); save(n,enc(c,m)*(1 if n=='storm' else fade),al if n=='storm' else None,q)
for n,o,m in(('storm','archA',1),('lit','archB',2)):
    c,al=straight(load(f'{arc}-{n}.exr')); save(o,enc(c,m),al if o=='archA' else None,82)
for nm,f,W,H in(('sky','sky.bin',1152,1152),('tall','tall.bin',720,1440)):
    a=np.fromfile(HERE+f,np.float32).reshape(H,W,4); a=cv2.GaussianBlur(a,(0,0),1.1); x=np.linspace(0,1,W)[None,:]; t=np.clip((x-.36)/.28,0,1); t=t*t*(3-2*t); b=a[...,2]*(1-t)+a[...,3]*t
    save(nm,np.dstack([enc(b,1.0),enc(a[...,1],1.5),enc(a[...,0],1.0)]),None,84)
W,H=1280,480; a=np.fromfile(HERE+'bank.bin',np.float32).reshape(H,W,4); a=cv2.GaussianBlur(a,(0,0),1.2); al=np.clip(a[...,3:],0,1); c=a[...,:3]/np.maximum(al,.03); fadeb=np.clip((np.linspace(1,0,H)[:,None,None])*30,0,1); save('bank',np.dstack([enc(c[...,2],1),enc(c[...,1],1.6),enc(c[...,0],1)]),al,80)
P=json.load(open(f'{src}.json')); P['arch']=json.load(open(f'{arc}.json')); json.dump(P,open(os.path.join(HERE,'../throne.json'),'w')); print(P)
