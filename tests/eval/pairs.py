# Makes test pairs: two views of a room from different standing points, a change of light, and drawn-in damage on the second in 2 of 3 pairs.
import sys,os,json,random,io,glob
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
src,out,seed,n=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
rnd=random.Random(seed); np.random.seed(seed); os.makedirs(out)
f=sorted(glob.glob(src+'/**/rgb/*.png',recursive=True),key=lambda p:int(os.path.basename(p)[:-4])); print(len(f))
meta=[]
for k in range(n):
    gap=rnd.randint(8,40); i=rnd.randrange(0,len(f)-gap); a=Image.open(f[i]).convert('RGB'); b=Image.open(f[i+gap]).convert('RGB'); W,H=b.size; box=None; kind='none'
    if k%3:
        kind=rnd.choice(['hole','stain','scratch','peel']); cx,cy=rnd.randint(int(W*.2),int(W*.8)),rnd.randint(int(H*.2),int(H*.8)); m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
        if kind=='scratch':
            L=rnd.randint(40,100); t=rnd.uniform(0,3.14); dx,dy=np.cos(t)*L/2,np.sin(t)*L/2; pts=[(cx-dx+dx*2*s/6+rnd.uniform(-2,2),cy-dy+dy*2*s/6+rnd.uniform(-2,2)) for s in range(7)]; d.line(pts,fill=235,width=rnd.choice([2,3])); m=m.filter(ImageFilter.GaussianBlur(.6)); col=rnd.choice([(60,50,45),(235,232,225)])
        else:
            r=rnd.randint(7,16) if kind=='hole' else rnd.randint(16,34); pts=[(cx+np.cos(t)*r*rnd.uniform(.7,1.2),cy+np.sin(t)*r*rnd.uniform(.7,1.2)) for t in np.linspace(0,6.1,14)]; d.polygon(pts,fill={'hole':240,'stain':115,'peel':215}[kind]); m=m.filter(ImageFilter.GaussianBlur({'hole':1,'stain':4,'peel':1}[kind])); col={'hole':(35,30,28),'stain':(95,65,35),'peel':(228,222,210)}[kind]
        arr=np.asarray(m)>40; ys,xs=np.where(arr); box=[int(xs.min())/W,int(ys.min())/H,int(xs.max()-xs.min()+1)/W,int(ys.max()-ys.min()+1)/H]
        diff=np.abs(np.asarray(b,float)[arr]-np.array(col)).mean()
        b=Image.composite(Image.new('RGB',(W,H),col),b,m)
    else: diff=0
    x=np.asarray(b,float)/255; gx=np.linspace(rnd.uniform(.8,1.1),rnd.uniform(.8,1.1),W)[None,:,None]; x=np.clip(x**rnd.uniform(.8,1.25)*rnd.uniform(.75,1.2)*gx*np.array([rnd.uniform(.93,1.07),1,rnd.uniform(.93,1.07)]),0,1); b=Image.fromarray((x*255).astype('uint8'))
    for im,s in((a,'a'),(b,'b')):
        q=io.BytesIO(); im.save(q,'JPEG',quality=rnd.randint(70,92)); Image.open(q).convert('RGBA').save(f'{out}/{k:03d}{s}.png'); open(f'{out}/{k:03d}{s}.raw','wb').write(Image.open(q).convert('RGBA').tobytes())
    meta.append(dict(k=k,kind=kind,box=box,w=W,h=H,gap=gap,contrast=float(diff)))
json.dump(meta,open(out+'/meta.json','w'))
