import numpy as np
from scipy.ndimage import gaussian_filter as G, zoom
def nz(rng,h,w,s): a=G(rng.normal(size=(h//2,w//2)),s/2); a=(a-a.mean())/a.std(); return np.repeat(np.repeat(a,2,0),2,1)[:h,:w]
def shift_rows(a,dx):
    h,w=a.shape[:2]; i=np.clip(np.arange(w)[None]-dx[:,None],0,w-1).astype(int); return a[np.arange(h)[:,None],i]
def tear(rgb,al,rng,n,amp,split):
    h,w=al.shape; dx=np.zeros(h)
    for _ in range(n): y=rng.integers(0,h); y=y if not(.27*h<y<.53*h) else int(y*.45); k=int(rng.integers(3,26)); dx[y:y+k]+=rng.normal(0,amp)
    dx=np.rint(dx/4)*4; al2=shift_rows(al,dx); r=np.dstack([shift_rows(rgb[...,0],dx+split*(1+np.abs(dx)/8)),shift_rows(rgb[...,1],dx),shift_rows(rgb[...,2],dx-split*(1+np.abs(dx)/8))]); return r,al2
def over(rgb,al,c,a):
    o=a+al*(1-a); return (c*a[...,None]+rgb*(al*(1-a))[...,None])/np.maximum(o,1e-4)[...,None],o
def wick(mood):
    def fx(rgb,al):
        h,w=al.shape; rng=np.random.default_rng({'neutral':3,'pain':5,'peace':9}[mood]); y,x=np.mgrid[0:h,0:w].astype(float); X,Y=x/w,y/h
        k={'neutral':0,'pain':.05,'peace':.02}[mood]; rgb,al=tear(rgb,al,rng,{'neutral':9,'pain':26,'peace':4}[mood],{'neutral':13,'pain':34,'peace':8}[mood],2.5)
        n=.55*nz(rng,h,w,34)+.35*nz(rng,h,w,12)+.22*nz(rng,h,w,4); cell=10; blk=np.repeat(np.repeat(rng.normal(size=(h//cell+1,w//cell+1)),cell,0),cell,1)[:h,:w]
        f=(X-.60-k*-1)*3.4+(Y-.62)*1.5+.42*n+.16*blk    # >0 dissolved
        f=np.where(Y<.62,f-.35*(1-np.clip((X-.62)*6,0,1)),f)
        keep=1-np.clip((f+.02)/.05,0,1); edge=np.exp(-(np.clip(-f,0,9)/.13)**2)*al; hot=np.exp(-(np.clip(-f,0,9)/.045)**2)*al
        ghost=np.clip(1-f*.75,0,1)*(f>0)*al*.42*((y//4)%2)     # scanline ghost of what is missing
        lum=rgb@np.array([.3,.59,.11]); gcol=np.clip(lum[...,None]*1.7+.10,0,1)*np.array([1.,.55,.16]); a=al*keep; rgb=rgb*(1-.55*edge)[...,None]+np.array([1.,.34,.05])*edge[...,None]*.65+np.array([1.,.86,.45])*hot[...,None]*.8
        sc=1-.16*((y//4)%2)*np.clip(.35+f*.5+.5,0,1); rgb=rgb*sc[...,None]; o=a+ghost*(1-a); rgb=(rgb*a[...,None]+gcol*(ghost*(1-a))[...,None])/np.maximum(o,1e-4)[...,None]; al=o
        # embers
        core=np.zeros((h,w)); src=np.argwhere((np.abs(f)<.5)&(shift_rows(al,np.zeros(h))>.1)); N={'neutral':420,'pain':620,'peace':560}[mood]; s=src[rng.integers(0,len(src),N)]
        for (yy,xx) in s:
            t=rng.random()**1.6; px=xx+t*w*.30*(.5+rng.random())+rng.normal(0,8); py=yy-t*h*(.22 if mood!='peace' else .42)*(rng.random()+.2)+rng.normal(0,8); r=max(1,(3.4*(1-t)+.8)*rng.random()**.6*1.5); ln=int(1+4*t*rng.random()); 
            for q in range(ln):
                a0,b0=int(py+q*1.2-r),int(px-q*1.6-r); a1,b1=int(a0+2*r+1),int(b0+2*r+1)
                if a0>=0 and b0>=0 and a1<h and b1<w: core[a0:a1,b0:b1]=np.maximum(core[a0:a1,b0:b1],(1-t*.55)*(.55+.45*rng.random()))
        gl=np.clip(G(core,7)*2.2+G(core,20)*2.0,0,.75); rgb,al=over(rgb,al,np.array([1.,.40,.07]),gl*.8); rgb,al=over(rgb,al,np.array([1.,.80,.42]),np.clip(G(core,.8)*1.15,0,1))
        return np.clip(rgb,0,1),np.clip(al,0,1)
    return fx
def dobbs(mood):
    def fx(rgb,al):
        h,w=al.shape; rng=np.random.default_rng({'neutral':1,'scared':2,'smile':4}[mood]); y,x=np.mgrid[0:h,0:w].astype(float); X,Y=x/w,y/h; rgb,al=tear(rgb,al,rng,{'neutral':8,'scared':22,'smile':5}[mood],{'neutral':10,'scared':24,'smile':7}[mood],3)
        lum=rgb@np.array([.3,.59,.11]); rgb=rgb*.80+.20*(lum[...,None]*np.array([.62,.95,1.45])); cell=12; blk=np.repeat(np.repeat(rng.normal(size=(h//cell+1,w//cell+1)),cell,0),cell,1)[:h,:w]; f=(Y-.985)*6.5+np.abs(X-.5)*2.2-.6+.35*nz(rng,h,w,26)+.25*blk; f=np.where(Y>.7,f,-1); keep=1-np.clip(f/.05,0,1); edge=np.exp(-(np.clip(-f,0,9)/.10)**2)*al*(Y>.6); ghost=np.clip(1-f,0,1)*(f>0)*al*.35*((y//4)%2)
        rgb=rgb*(1-.12*((y//4)%2))[...,None]; rgb=rgb+np.array([.15,.5,1.])*edge[...,None]*.55; a=al*keep; o=a+ghost*(1-a); g=np.clip(lum*1.5+.1,0,1)[...,None]*np.array([.3,.65,1.]); rgb=(rgb*a[...,None]+g*(ghost*(1-a))[...,None])/np.maximum(o,1e-4)[...,None]
        band=np.exp(-((Y-{'neutral':.72,'scared':.40,'smile':.80}[mood])/.022)**2); rgb=rgb+band[...,None]*np.array([.05,.09,.14]); return np.clip(rgb,0,1),np.clip(o,0,1)
    return fx
def late(j):
    i,m=j.split('_'); return {'wick':wick,'dobbs':dobbs}[i](m) if i in('wick','dobbs') else None
