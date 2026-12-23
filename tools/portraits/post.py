"""Painterly post: generalised Kuwahara, ink edges, grade, grain -> webp with alpha.  post.py id_mood ..."""
import sys,os,numpy as np
from PIL import Image,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); C=R+'/.cache/portraits'; OUT=R+'/assets/portraits'
from scipy.ndimage import gaussian_filter as G, uniform_filter, map_coordinates
def g(a,s): return np.stack([G(a[...,i],s) for i in range(a.shape[-1])],-1) if a.ndim==3 else G(a,s)
def lum(a): return a@np.array([.3,.59,.11])
def aniso_kuwahara(rgb,al,r=5,q=9.):
    """anisotropic Kuwahara, 8 sectors sampled along structure-tensor ellipses"""
    H,W,_=rgb.shape; L=G(lum(rgb),1.); gx=np.gradient(L,axis=1); gy=np.gradient(L,axis=0); s=3.; E,F,K=G(gx*gx,s),G(gx*gy,s),G(gy*gy,s)
    d=np.sqrt((E-K)**2+4*F*F); l1=(E+K+d)/2; l2=(E+K-d)/2; th=np.arctan2(2*F,E-K)/2+np.pi/2; an=(l1-l2)/(l1+l2+1e-7); a=r*np.clip(1+an,1,1.9); b=r/np.clip(1+an,1,1.9)
    c,sn=np.cos(th),np.sin(th); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); f4=np.float32; m=np.zeros((8,H,W,3),f4); v=np.zeros((8,H,W),f4); w=np.zeros((8,H,W),f4); al=al.astype(f4); rgb=rgb.astype(f4); a,b,c,sn=[q_.astype(f4) for q_ in(a,b,c,sn)]; Lr=lum(rgb).astype(f4); pre=np.dstack([rgb*al[...,None],al,Lr]).reshape(-1,5)
    for ring,rr in enumerate((.0,.3,.55,.8,1.)):
        na=1 if ring==0 else 8*(ring+1)
        for k in range(na):
            ph=2*np.pi*k/na; u,vv=rr*np.cos(ph),rr*np.sin(ph); dx=u*a*c-vv*b*sn; dy=u*a*sn+vv*b*c
            ix=np.clip(np.rint(xx+dx),0,W-1).astype(int); iy=np.clip(np.rint(yy+dy),0,H-1).astype(int); g_=f4(np.exp(-2*rr*rr)); smp=pre[iy*W+ix]; p=smp[...,:3]*g_; ww=smp[...,3]*g_+f4(1e-6); L2=smp[...,4]**2*ww
            for sct in range(8):
                dd=abs((ph/(np.pi/4)-sct+4)%8-4) if ring else 0
                if ring and dd>.75: continue
                f=1 if ring==0 else (1-dd*.5); f=f4(f); m[sct]+=p*f; v[sct]+=L2*f; w[sct]+=ww*f
    mm=m/w[...,None]; var=np.sqrt(np.clip(v/w-lum(mm)**2,0,None)); al8=1/(1+(var*255)**(q/2)*.02+1e-9); al8/=al8.sum(0); return (mm*al8[...,None]).sum(0)
def finish(j,ink=1.,kr=5,out=None,size=(640,720),grain=.012,sat=1.06,fx=None):
    from postfx import late as _l; late=_l(j) if '_' in j else None
    im=np.asarray(Image.open(f'{C}/raw/{j}.png').convert('RGBA')).astype(np.float32)/255; al=im[...,3]; rgb=im[...,:3]
    # bleed colour outward so filters do not pull black in
    b=g(rgb*al[...,None],6)/(G(al,6)[...,None]+1e-4); rgb=rgb*al[...,None]+b*(1-al[...,None])
    if fx: rgb,al=fx(rgb,al)
    k=aniso_kuwahara(rgb,al,kr); L0=lum(rgb); d1=np.abs(L0-G(L0,2.2)); det=np.clip(d1*9-.18,0,1)[...,None]*.42; o=k*(1-det)+rgb*det
    # ink: flow-less XDoG on luminance + silhouette
    L=lum(g(k,.8)); D=G(L,1.3)-.985*G(L,3.6); e=np.clip(-D*26,0,1)*np.clip(1.25-L*1.1,.25,1); sil=np.clip(al-G(al,3.),0,1)*al*1.5; o=o*(1-ink*np.clip(e*.62+sil*.55,0,.85))[...,None]
    # local contrast + brush canvas
    L=lum(o); o=o*(1+.55*(L-G(L,26)))[...,None]; rng=np.random.default_rng(7); h,w=al.shape; n=rng.normal(size=(h,w)); st=G(n,(.8,4.5)); st/=st.std(); st2=G(n[::-1],(5,.9)); st2/=st2.std(); L=lum(o)
    o=o*(1+.013*st+.009*st2)[...,None]
    # grade: lift shadows to teal-ink, warm highlights
    L=np.clip(lum(o),0,1)[...,None]; o=L+(o-L)*sat; o=o*(1-.10*(1-L)**4)+np.array([.010,.014,.030])*(1-L)**3; o=o+np.array([.018,.006,-.014])*L*L; o=np.clip(o,0,1); o=o*.90+.10*o*o*(3-2*o)
    o=o+rng.normal(size=(h,w))[...,None]*grain*(1-.5*L); a=np.clip(al*1.02-.01,0,1)
    if late: o,a=late(o,a)
    x=(np.clip(np.dstack([o,a]),0,1)*255).astype(np.uint8); pm=Image.fromarray(x).convert('RGBa').resize(size,Image.LANCZOS).convert('RGBA'); pm=Image.merge('RGBA',(*pm.convert('RGB').filter(ImageFilter.UnsharpMask(1.1,45,2)).split(),pm.split()[3]))
    y=np.asarray(pm).copy(); y[y[...,3]<3]=0; pm=Image.fromarray(y); out=out or f'{OUT}/{j}.webp'; pm.save(out+'.tmp','WEBP',quality=81,method=6,alpha_quality=88); os.replace(out+'.tmp',out); return out
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor as P
    with P(int(os.environ.get('PJ','15'))) as p:
        fs=[p.submit(finish,j) for j in sys.argv[1:]]
        for f in fs: r=f.result(); print(r,os.path.getsize(r)//1024,'KB')
