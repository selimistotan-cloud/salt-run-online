import sys
import cv2,numpy as np,OpenEXR
def load(p):
    ch=OpenEXR.File(p).channels(); k=list(ch)
    a=ch['RGBA'].pixels if 'RGBA' in ch else np.dstack([ch[c].pixels for c in(('R','G','B','A') if 'R' in ch else [q for s_ in 'RGBA' for q in k if q.endswith(s_)])])
    return np.asarray(a,np.float32)[...,[2,1,0,3]]
def tone(x): # filmic curve, then sRGB
    x=np.clip(x,0,None); x=np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
    return np.where(x<=.0031308,x*12.92,1.055*np.power(x,1/2.4)-.055)
if __name__=='__main__':
    o=sys.argv[1]; ims=[load(f'{o}-{p}.exr')[...,:3] for p in sys.argv[2].split(',')]; out=[tone(i) for i in ims]
    if len(ims)==4: out.append(tone(ims[0]*.6+ims[1]+ims[2]))
    cv2.imwrite(o+'.jpg',(np.hstack(out)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,90])
