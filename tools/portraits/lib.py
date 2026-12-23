"""TENDERHOOK portraits: sculpting / hair / cloth / material helpers.  Units: 1 BU = 1 cm, origin between the eyes, -Y is forward."""
import bpy, numpy as np, math, os
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE=os.path.join(ROOT,'.cache/portraits')
A=lambda *a:np.array(a,np.float64)
def sstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def srgb(h):
    if isinstance(h,str): h=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return np.array([c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in h])
def lerp(a,b,t): return a+(b-a)*t
# ---------- noise (vectorised value noise)
def _h(i,j,k,s): 
    n=(i*374761393+j*668265263+k*2147483647+s*1274126177)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535.
def noise(p,scale=1.,seed=0):
    p=np.asarray(p)*scale; i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                r=r+_h(i[...,0]+a,i[...,1]+b,i[...,2]+c,seed)*np.abs(1-a-f[...,0])*np.abs(1-b-f[...,1])*np.abs(1-c-f[...,2])
    return r*2-1
def fbm(p,scale=1.,oct=4,seed=0): return sum(noise(p,scale*2**o,seed+o)*.5**o for o in range(oct))
def polydist(pts,line):
    """distance of Nx2 pts to polyline, plus param t in 0..1"""
    line=np.asarray(line,float); best=np.full(len(pts),1e9); bt=np.zeros(len(pts)); n=len(line)-1
    for i in range(n):
        a,b=line[i],line[i+1]; ab=b-a; t=np.clip(((pts-a)@ab)/(ab@ab+1e-12),0,1); d=np.linalg.norm(pts-a-t[:,None]*ab,axis=1)
        m=d<best; best[m]=d[m]; bt[m]=(i+t[m])/n
    return best,bt
def inpoly(pts,poly):
    poly=np.asarray(poly,float); c=np.zeros(len(pts),bool); j=len(poly)-1
    for i in range(len(poly)):
        a,b=poly[i],poly[j]
        m=((a[1]>pts[:,1])!=(b[1]>pts[:,1]))&(pts[:,0]<(b[0]-a[0])*(pts[:,1]-a[1])/((b[1]-a[1]) or 1e-9)+a[0]); c^=m; j=i
    return c
def polymask(pts,poly,soft=.08):
    d,_=polydist(pts,list(poly)+[poly[0]]); s=np.where(inpoly(pts,poly),d,-d); return sstep(-soft,soft,s)
def smoothline(pts,n=40):
    pts=np.asarray(pts,float); t=np.linspace(0,len(pts)-1,n); out=[]
    P=np.vstack([2*pts[0]-pts[1],pts,2*pts[-1]-pts[-2]])
    for x in t:
        i=min(int(x),len(pts)-2); f=x-i; a,b,c,d=P[i],P[i+1],P[i+2],P[i+3]
        out.append(.5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f*f+(-a+3*b-3*c+d)*f**3))
    return np.array(out)
def vnormals(co,f):
    n=np.cross(co[f[:,2]]-co[f[:,0]],co[f[:,3]]-co[f[:,1]]); v=np.zeros_like(co)
    for k in range(4): 
        for a in range(3): v[:,a]+=np.bincount(f[:,k],n[:,a],len(co))
    return v/(np.linalg.norm(v,axis=1)[:,None]+1e-12)
def laplace(co,f,it,lam=.5,mask=None):
    e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,3]],f[:,[3,0]]]); e=np.vstack([e,e[:,::-1]]); cnt=np.bincount(e[:,0],minlength=len(co))[:,None]+1e-9
    for _ in range(it):
        s=np.stack([np.bincount(e[:,0],co[e[:,1],a],len(co)) for a in range(3)],1)/cnt
        d=(s-co)*lam; co=co+(d if mask is None else d*mask[:,None])
    return co
# ---------- head
class Head:
    """Bust from the CC0 base mesh. N = neutral coords (cm), P = working coords."""
    def __init__(s,sex):
        d=np.load(os.path.join(CACHE,'base.npz')); co=d[sex+'_co'].astype(float)*100; f=d[sex+'_f']; fs=d[sex+'_fs']
        ez=float(d[sex+'_eyeL'][:,2].min()+d[sex+'_eyeL'][:,2].max())*50; co[:,2]-=ez
        c=co[f]; m=(c[:,:,2].min(1)>-42)&(np.abs(c[:,:,0]).max(1)<33); f=f[m]; fs=fs[m]
        u,inv=np.unique(f,return_inverse=True); s.f=inv.reshape(-1,4); s.N=co[u]; s.fs=fs
        s.vs=np.zeros(len(u),int); 
        for k in range(4): s.vs[s.f[:,k]]=fs
        s.sex=sex; s.P=s.N.copy(); s.P_=s.P; e=d[sex+'_eyeL']*100
        s.eye=A(*( (e.min(0)+e.max(0))/2)); s.eye[2]=0; s.er=1.2; s.es=1.0
        F=sex=='female'; s.slit=-6.85 if F else -7.33; s.xc=2.65 if F else 3.0
        s.lipU=[(-s.xc,s.slit),(-2.2,s.slit+.42),(-1.6,s.slit+.8),(-1.0,s.slit+1.06),(-.6,s.slit+1.13),(-.25,s.slit+1.06),(0,s.slit+1.0),(.25,s.slit+1.06),(.6,s.slit+1.13),(1.0,s.slit+1.06),(1.6,s.slit+.8),(2.2,s.slit+.42),(s.xc,s.slit)]
        s.lipL=[(s.xc,s.slit),(1.85,s.slit-.62),(.85,s.slit-.98),(0,s.slit-1.05),(-.85,s.slit-.98),(-1.85,s.slit-.62),(-s.xc,s.slit)]
        s.eyeU=smoothline([(1.72,-.12),(2.2,.4),(2.75,.74),(3.35,.86),(3.95,.72),(4.45,.36),(4.78,-.02)] if F else [(1.85,-.35),(2.25,.12),(2.8,.42),(3.4,.52),(4.0,.42),(4.5,.15),(4.75,-.1)])
        s.eyeD=smoothline([(1.72,-.12),(2.4,-.38),(3.2,-.55),(4.0,-.42),(4.78,-.02)] if F else [(1.85,-.35),(2.4,-.55),(3.2,-.72),(4.0,-.5),(4.75,-.1)])
        s.front=s.N[:,1]<-9; s.ax=np.abs(s.N[:,0]); s.xz=np.stack([s.ax,s.N[:,2]],1); s.sg=np.sign(s.N[:,0]+1e-9)
        s.lower=np.where(np.isin(s.vs,[8]),1.,np.where(np.isin(s.vs,[7]),0.,(s.N[:,2]<s.slit)*1.))
        # which lip does a vertex belong to?  flood from the inner mouth faces so the curved lip edge separates cleanly
        lab=np.where(np.isin(s.vs,[7]),0,np.where(np.isin(s.vs,[8]),1,-1)); reg=(s.ax<s.xc+.2)&(s.N[:,1]<-12)&(s.N[:,2]<s.slit+1.3)&(s.N[:,2]>s.slit-1.3)
        e=np.vstack([s.f[:,[0,1]],s.f[:,[1,2]],s.f[:,[2,3]],s.f[:,[3,0]]]); e=np.vstack([e,e[:,::-1]]); e=e[reg[e[:,0]]]
        for _ in range(60):
            t=(lab[e[:,0]]<0)&(lab[e[:,1]]>=0)
            if not t.any(): break
            lab[e[t,0]]=lab[e[t,1]]
        s.lower=np.where(reg&(lab>=0),lab,s.lower).astype(float)
        s.dark=np.zeros(len(s.N))
    def g(s,c,r):
        c=np.asarray(c,float); r=np.broadcast_to(np.asarray(r,float),3)
        q=np.stack([s.ax,s.N[:,1],s.N[:,2]],1)-c; return np.exp(-(q*q/(r*r)).sum(1))
    def side(s,sd): return {0:np.ones(len(s.N)),1:sstep(-.5,.5,s.N[:,0]),-1:sstep(-.5,.5,-s.N[:,0])}[sd]
    def move(s,c,r,d,sd=0,w=1):
        k=s.g(c,r)*s.side(sd)*w; d=np.asarray(d,float); s.P=s.P+np.stack([d[0]*s.sg,np.full_like(k,d[1]),np.full_like(k,d[2])],1)*k[:,None]
    def scale(s,c,r,k,sd=0):
        """scale locally about centre"""
        w=s.g(c,r)*s.side(sd); C=np.stack([c[0]*s.sg,np.full_like(w,c[1]),np.full_like(w,c[2])],1); s.P=s.P+(s.P-C)*(np.broadcast_to(np.asarray(k,float),3)-1)*w[:,None]
    def eyesize(s,k,r=2.6):
        rho=np.linalg.norm(s.N-np.stack([s.eye[0]*s.sg,np.full(len(s.N),s.eye[1]),np.zeros(len(s.N))],1),axis=1)
        w=1-sstep(1.7,r+1.2,rho); C=np.stack([s.eye[0]*s.sg,np.full(len(s.N),s.eye[1]),np.zeros(len(s.N))],1)
        s.P=s.P+(s.P-C)*(k-1)*w[:,None]; s.es*=k
    def fold(s,line,amp,w=.22,sd=0,tint=.5,bulge=.5,both=True):
        L=smoothline(line,30); d,t=polydist(s.xz if both else s.N[:,[0,2]],L); m=s.front*np.sin(np.clip(t,.04,.96)*np.pi)**.6*s.side(sd)
        k=np.exp(-(d/w)**2)*m; b=np.exp(-((d-1.9*w)/(1.1*w))**2)*m
        n=vnormals(s.P,s.f); s.P=s.P+n*(-amp*k+amp*bulge*b)[:,None]; s.dark=np.maximum(s.dark,k*tint)
    # --- expression
    def lids(s,up,lo,sd=0):
        """up 0=open 1=shut, negative=wide. lo raises lower lid (squint)"""
        for sx in(1,-1):
            if sd and sd!=sx: continue
            C=A(s.eye[0]*sx,s.eye[1],0); q=s.P-C; e=s.es; x=q[:,0]/e; z=q[:,2]/e; y=-q[:,1]/e; rho=np.hypot(np.hypot(y,z),x)
            nz=s.N[:,2]; 
            w=(1-sstep(1.55,2.35,rho))*(1-sstep(1.42,1.75,np.abs(x)))*(y>-.3)
            th=np.arctan2(z,np.maximum(y,-.2)); open_=np.sqrt(np.clip(1-(x/1.5)**2,0,1))
            mu=(.78 if s.sex=='female' else .47)*open_; ml=(-.45 if s.sex=='female' else -.62)*open_
            isup=sstep(-.05,.05,th-(mu+ml)/2)
            top=1.35
            f_up=np.where(th>mu,np.clip((top-th)/(top-mu),0,1),1); f_lo=np.where(th<ml,np.clip((th+top)/(ml+top),0,1),1)
            dth=-up*(mu-ml)*f_up*isup+lo*(mu-ml)*f_lo*(1-isup); dth*=w
            c,sn=np.cos(dth),np.sin(dth); yy=y*c-z*sn; zz=y*sn+z*c
            s.P=s.P+np.stack([0*x,-(yy-y)*e,(zz-z)*e],1)*(w>0)[:,None]
    def brow(s,inn=0,mid=0,out=0,squeeze=0,sd=0):
        keep=sstep(.7,1.7,s.N[:,2]); 
        s.move((1.3,-14,2.3),(1.3,3,1.3),(-squeeze,-.1*squeeze,inn),sd,keep); s.move((3.1,-13.6,2.4),(1.3,3,1.3),(-.3*squeeze,0,mid),sd,keep); s.move((5.0,-12,2.2),(1.4,3,1.4),(0,0,out),sd,keep)
        if squeeze>0: s.fold([(.55,1.4),(.65,2.2),(.5,3.0)],.12*squeeze/.3,.16,tint=.45)
        if inn>.2: 
            for k in(3.6,4.4,5.2): s.fold([(0,k),(1.2,k+.08),(2.3,k-.1)],.05*inn/.3,.14,sd,tint=.25)
    def smile(s,a,sd=0,wide=1.,cheek=1.):
        c=(s.xc,-13.4,s.slit); s.move(c,(1.5,3.5,1.6),(.55*a*wide,.38*a,.62*a),sd); s.move((1.3,-14.5,s.slit),(1.1,3,1.2),(0,.12*a,.06*a),sd)
        s.move((4.1,-12.3,-3.4),(2.,3.5,1.7),(.22*a*cheek,-.42*a*cheek,.42*a*cheek),sd)
        s.fold([(2.0,-3.0),(2.75,-4.3),(3.45,-5.8),(3.75,-7.2)],.13*a*cheek,.24,sd,tint=.42*min(1,a))
    def frown(s,a,sd=0): 
        s.move((s.xc,-13.4,s.slit),(1.2,3.5,1.4),(.1*a,0,-.6*a),sd); s.fold([(s.xc+.15,s.slit-.15),(s.xc+.45,s.slit-.8),(s.xc+.4,s.slit-1.6)],.1*a,.2,sd,tint=.4*min(1,a))
        s.move((0,-15,s.slit-2.6),(1.6,3,1.),(0,-.18*a,.22*a))
    def jaw(s,o,teeth=False):
        """open the mouth o cm"""
        d=np.maximum(0,s.slit-s.N[:,2]); p=np.clip(1-(s.ax/s.xc)**2,0,1)**.95; w=s.lower*lerp(p,1,sstep(0,2.8,d))
        w=w*(1-sstep(-9.5,-3.5,s.N[:,1]))*(1-sstep(8.5,16,-s.N[:,2])); w=np.where(np.isin(s.vs,[8]),s.lower*np.maximum(p,.0),w)
        s.P[:,2]-=w*o; s.P[:,1]+=w*o*.25; up=(1-s.lower)*p*np.exp(-((s.N[:,2]-s.slit)/1.6)**2)*s.front; s.P[:,2]+=up*o*.12
        s.jo=o
    def done(s): s.nrm=vnormals(s.P,s.f); return s
    def lipmask(s,soft=.07):
        p=s.N[:,[0,2]]; fr=(s.N[:,1]<-13); return polymask(p,s.lipU+s.lipL[1:-1],soft)*fr
    def anchors(s,poly,n,rng,both=True,front=True):
        """random vertex anchors inside polygon in |x|,z"""
        m=inpoly(s.xz,poly)&(s.front if front else True)&(s.vnf()); i=np.flatnonzero(m); a=s.area()[i]; return rng.choice(i,n,p=a/a.sum())
    def vnf(s):
        if not hasattr(s,'_n0'): s._n0=vnormals(s.N,s.f)
        return s._n0[:,1]<.15
    def area(s):
        if not hasattr(s,'_ar'):
            c=s.N[s.f]; ar=np.linalg.norm(np.cross(c[:,2]-c[:,0],c[:,3]-c[:,1]),axis=1); s._ar=sum(np.bincount(s.f[:,k],ar,len(s.N)) for k in range(4))
        return s._ar
class Pose:
    """head turn (yaw+ = towards camera), pitch(+ = down), roll about the neck; applies to anything"""
    def __init__(s,yaw=0,pitch=0,roll=0,piv=(0,-3,-13)):
        y,p,r=[math.radians(v) for v in(yaw,pitch,roll)]
        Rz=np.array([[math.cos(y),-math.sin(y),0],[math.sin(y),math.cos(y),0],[0,0,1]]); Rx=np.array([[1,0,0],[0,math.cos(p),-math.sin(p)],[0,math.sin(p),math.cos(p)]]); Ry=np.array([[math.cos(r),0,math.sin(r)],[0,1,0],[-math.sin(r),0,math.cos(r)]])
        s.R=Rz@Ry@Rx; s.piv=np.array(piv,float)
    def __call__(s,P,w=1.):
        Q=(P-s.piv)@s.R.T+s.piv; w=np.asarray(w,float); return P+(Q-P)*(w[...,None] if w.ndim else w)
    @staticmethod
    def weight(N): 
        """neck blend from neutral coords"""
        return sstep(-19,-9.5,N[:,2]+.35*(N[:,1]+4))
# ---------- blender objects
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name,co,f,mat,smooth=True,attrs={},uv=None):
    me=bpy.data.meshes.new(name); co=np.asarray(co,np.float32)
    if isinstance(f,np.ndarray):
        k=f.shape[1]; me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,k,dtype=np.int32)); me.update(calc_edges=True); me.validate()
    else: me.from_pydata(co.tolist(),[],f)
    for n,v in attrs.items():
        v=np.asarray(v,np.float32)
        if v.ndim==2: a=me.color_attributes.new(n,'FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[v,np.ones(len(v))].astype(np.float32).ravel())
        else: a=me.attributes.new(n,'FLOAT','POINT'); a.data.foreach_set('value',v)
    if smooth: me.shade_smooth()
    o=link(bpy.data.objects.new(name,me)); 
    if mat: me.materials.append(mat)
    return o
def grid(fn,nu,nv,mat,name='grid',thick=0,sub=0,closed=False,bevel=0):
    u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); co=np.asarray(fn(u.ravel(),v.ravel())); idx=np.arange(nu*nv).reshape(nu,nv)
    if closed: idx=np.vstack([idx[:-1],idx[:1]])
    f=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4); o=mesh(name,co,f,mat)
    if thick: m=o.modifiers.new('s','SOLIDIFY'); m.thickness=thick; m.offset=0
    if bevel: m=o.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=2
    if sub: m=o.modifiers.new('u','SUBSURF'); m.levels=m.render_levels=sub
    return o
def frames(P):
    T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; u=np.cross(T[0],[0,0,1.]); 
    if np.linalg.norm(u)<.1: u=np.cross(T[0],[1.,0,0])
    U=[]; 
    for t in T: u=u-t*(u@t); u=u/(np.linalg.norm(u)+1e-9); U.append(u)
    U=np.array(U); return T,U,np.cross(T,U)
def tube(P,r,mat,seg=12,name='tube',prof=None,cap=True,build=True):
    """prof(t,ang)->radius multiplier"""
    P=np.asarray(P,float); n=len(P); r=np.broadcast_to(np.asarray(r,float),n); T,U,V=frames(P); a=np.linspace(0,2*np.pi,seg,endpoint=False); t=np.linspace(0,1,n)
    R=r[:,None]*(np.ones((n,seg)) if prof is None else prof(t[:,None],a[None,:])); co=P[:,None]+R[...,None]*(np.cos(a)[None,:,None]*U[:,None]+np.sin(a)[None,:,None]*V[:,None])
    co=co.reshape(-1,3); i=np.arange(n*seg).reshape(n,seg); j=np.roll(i,-1,1); f=np.stack([i[:-1],j[:-1],j[1:],i[1:]],-1).reshape(-1,4)
    if cap: co=np.vstack([co,P[0]-T[0]*r[0]*.5,P[-1]+T[-1]*r[-1]*.5]); c0,c1=n*seg,n*seg+1; f=np.vstack([f,np.stack([i[0],np.full(seg,c0),np.full(seg,c0),j[0]],-1)[:, [0,1,3,3]],np.stack([i[-1],j[-1],np.full(seg,c1),np.full(seg,c1)],-1)]) if False else f
    return mesh(name,co,f,mat) if build else (co,f)
def tubes(paths,radii,mat,seg=10,name='tubes',prof=None):
    cs=[];fs=[];k=0
    for i,(p,r) in enumerate(zip(paths,radii)):
        c,f=tube(p,r,None,seg,prof=(lambda t,a,i=i:prof(t,a,i)) if prof else None,build=False); cs.append(c); fs.append(f+k); k+=len(c)
    return mesh(name,np.vstack(cs),np.vstack(fs),mat)
def curves(paths,r0,r1,mat,name='hair',taper=1.):
    """paths: array S x K x 3"""
    S,K,_=paths.shape; h=bpy.data.hair_curves.new(name); h.add_curves([K]*S); h.attributes['position'].data.foreach_set('vector',paths.astype(np.float32).ravel())
    t=np.linspace(0,1,K)**taper; r=np.broadcast_to(np.asarray(r0,float).reshape(-1,1),(S,1))*(1-t)+r1*t
    a=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',r.astype(np.float32).ravel())
    rnd=h.attributes.new('rnd','FLOAT','CURVE'); rnd.data.foreach_set('value',np.random.default_rng(3).random(S).astype(np.float32))
    h.materials.append(mat); return link(bpy.data.objects.new(name,h))
class Surf:
    """nearest-surface queries on a vertex cloud"""
    def __init__(s,P,n,step=3):
        s.P=P[::step]; s.n=n[::step]; s.k=KDTree(len(s.P)); 
        for i,p in enumerate(s.P): s.k.insert(p,i)
        s.k.balance()
    def near(s,p): i=s.k.find(p)[1]; return s.P[i],s.n[i]
def flow(surf,roots,dirfn,length,height,K=20,hug=1.):
    """grow guides hugging the surface. dirfn(p,i,t)->dir; length(i); height(i,t) above skin"""
    out=np.zeros((len(roots),K,3))
    for i,p in enumerate(np.asarray(roots,float)):
        L=length(i)/(K-1); out[i,0]=p
        for k in range(1,K):
            t=k/(K-1); q,n=surf.near(p); d=np.asarray(dirfn(p,i,t),float); d=d-n*(d@n)*hug; d/=np.linalg.norm(d)+1e-9; p=p+d*L
            q,n=surf.near(p); h=(p-q)@n; p=p+n*((height(i,t,p) if height.__code__.co_argcount==3 else height(i,t))-h)*hug; out[i,k]=p
    return out
def smoothp(P,it=2):
    P=P.copy()
    for _ in range(it): P[:,1:-1]=P[:,1:-1]*.5+(P[:,:-2]+P[:,2:])*.25
    return P
def children(guides,n,rng,spread=.35,tip=.15,frizz=.05,freq=.6,lenvar=.1):
    G,K,_=guides.shape; g=rng.integers(0,G,n); P=guides[g].copy(); t=np.linspace(0,1,K)[None,:,None]
    # clump offset in frame of the guide
    T=np.gradient(P,axis=1); T/=np.linalg.norm(T,axis=2)[...,None]+1e-9; ref=np.array([.3,.2,1.]); U=np.cross(T,ref); U/=np.linalg.norm(U,axis=2)[...,None]+1e-9; V=np.cross(T,U)
    a=rng.random(n)*2*np.pi; r=np.sqrt(rng.random(n)); o=(np.cos(a)*r)[:,None,None]*U+(np.sin(a)*r)[:,None,None]*V
    P=P+o*(spread*(1-t)+tip*t)
    s=rng.random((n,1,3))*50; P=P+frizz*t*np.stack([noise(P*freq*1.0+s,1.,k) for k in range(3)],-1)
    if lenvar:
        L=1-lenvar*rng.random(n); idx=np.linspace(0,1,K)[None]*L[:,None]*(K-1); i0=np.minimum(idx.astype(int),K-2); f=(idx-i0)[...,None]; r_=np.arange(n)[:,None]; P=P[r_,i0]*(1-f)+P[r_,i0+1]*f
    return P
# ---------- materials
def _nt(m): return m.node_tree.nodes,m.node_tree.links
def pbr(name,color=(.5,.5,.5),rough=.5,metal=0,sss=0,sssr=(1,.35,.2),sssc=.35,coat=0,sheen=0,sheenc=None,attr=None,rattr=None,bump=0,bscale=5.,bdet=6,emit=None,estr=0,aniso=0,var=0,vscale=1.,spec=.5,weave=0,trans=0,alpha=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,L=_nt(m); b=N['Principled BSDF']; I=b.inputs
    c=srgb(color) if isinstance(color,str) else np.array(color,float); I['Base Color'].default_value=(*c,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Specular IOR Level'].default_value=spec
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=sssr; I['Subsurface Scale'].default_value=sssc
    if coat: I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.08
    if sheen: I['Sheen Weight'].default_value=sheen; I['Sheen Roughness'].default_value=.4; I['Sheen Tint'].default_value=(*(srgb(sheenc) if sheenc else c),1)
    if trans: I['Transmission Weight'].default_value=trans
    if emit is not None: e=srgb(emit) if isinstance(emit,str) else emit; I['Emission Color'].default_value=(*e,1); I['Emission Strength'].default_value=estr
    tc=N.new('ShaderNodeTexCoord'); src=None
    if attr: a=N.new('ShaderNodeAttribute'); a.attribute_name=attr; src=a.outputs['Color']
    if rattr: a=N.new('ShaderNodeAttribute'); a.attribute_name=rattr; L.new(a.outputs['Fac'],I['Roughness'])
    if var:
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=vscale; n.inputs['Detail'].default_value=6; L.new(tc.outputs['Object'],n.inputs['Vector'])
        mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=1-var; mr.inputs['To Max'].default_value=1+var; L.new(n.outputs['Fac'],mr.inputs['Value'])
        mx=N.new('ShaderNodeVectorMath'); mx.operation='SCALE'; mx.inputs[0].default_value=c
        if src: L.new(src,mx.inputs[0])
        L.new(mr.outputs['Result'],mx.inputs['Scale']); src=mx.outputs[0]
    if src: L.new(src,I['Base Color'])
    if bump or weave:
        prev=None
        if bump:
            n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=bdet; L.new(tc.outputs['Object'],n.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=bump; L.new(n.outputs['Fac'],bp.inputs['Height']); prev=bp
        if weave:
            w=N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=weave; w.bands_direction='DIAGONAL'; w.inputs['Distortion'].default_value=.6; L.new(tc.outputs['Object'],w.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.03; bp.inputs['Strength'].default_value=.5; L.new(w.outputs['Fac'],bp.inputs['Height'])
            if prev: L.new(prev.outputs[0],bp.inputs['Normal'])
            prev=bp
        L.new(prev.outputs[0],I['Normal'])
    return m
def hairmat(name,color,rough=.3,rrough=.35,var=.25,coat=0.,tint2=None,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,L=_nt(m); h=N.new('ShaderNodeBsdfHairPrincipled'); h.parametrization='COLOR'; h.inputs['Roughness'].default_value=rough; h.inputs['Radial Roughness'].default_value=rrough; h.inputs['Coat'].default_value=coat
    c=srgb(color); a=N.new('ShaderNodeAttribute'); a.attribute_name='rnd'; r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*(c*(1-var)),1); r.color_ramp.elements[1].color=(*np.clip(srgb(tint2) if tint2 else c*(1+var),0,1),1); L.new(a.outputs['Fac'],r.inputs[0]); L.new(r.outputs[0],h.inputs['Color']); L.new(h.outputs[0],N['Material Output'].inputs['Surface']); return m
def emissive(name,color,s=1.):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,L=_nt(m); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*srgb(color),1); e.inputs[1].default_value=s; L.new(e.outputs[0],N['Material Output'].inputs['Surface']); return m
def eyeball(H,pose,iris,gaze=(0,0),pupil=.24,irisr=.60,scl='d9cfc4',wet=1.,shade=.75,cl=True,glow=0):
    """gaze: (yaw,pitch) deg in head space, yaw+ to +x."""
    for sx in(1,-1):
        C=A(H.eye[0]*sx,H.eye[1],0); r=H.er*H.es*.985; nu,nv=128,96
        u,v=np.meshgrid(np.linspace(0,2*np.pi,nu,endpoint=False),np.linspace(0,np.pi,nv),indexing='ij'); q=np.stack([np.sin(v)*np.cos(u),-np.cos(v),np.sin(v)*np.sin(u)],-1).reshape(-1,3)
        ang=np.arccos(np.clip(-q[:,1],-1,1)); th=np.arctan2(q[:,2],q[:,0]); R=irisr/H.er
        t=ang/R; ic=srgb(iris); fib=.75+.5*noise(np.stack([th*9,t*1.5,0*t],-1),1.,5)+.35*noise(np.stack([th*22,t*2,0*t+9],-1),1.,6)
        inner=np.clip(1.65-.8*t,.6,2)
        col=ic[None]*(fib*inner)[:,None]; col=col*(1-.82*sstep(.8,1.0,t))[:,None]; pu=pupil/irisr; col=col*sstep(pu,pu+.1,t)[:,None]
        sc=srgb(scl)[None]*np.array([1,.97,.95])*(1-.25*sstep(1.6,3.0,t))[:,None]; k=sstep(.97,1.1,t)[:,None]; col=col*(1-k)+sc*k
        # painted upper-lid shadow
        rr=1+ .07*np.sqrt(np.clip(1-(t/1.0)**2,0,1)); co=q*r*rr[:,None]
        y,p=math.radians(gaze[0]),math.radians(gaze[1]); Rm=np.array([[math.cos(y),-math.sin(y),0],[math.sin(y),math.cos(y),0],[0,0,1]])@np.array([[1,0,0],[0,math.cos(p),math.sin(p)],[0,-math.sin(p),math.cos(p)]])
        co=co@Rm.T; sh=1-shade*sstep(.0,.85,co[:,2]/r+.12); col=col*sh[:,None]
        i=np.arange(nu*nv).reshape(nu,nv); j=np.roll(i,-1,0); f=np.stack([i[:,:-1],j[:,:-1],j[:,1:],i[:,1:]],-1).reshape(-1,4)
        mat=pbr('eye',rough=.25,attr='col',coat=wet,sss=.0,spec=.4); 
        if glow: mat.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(*srgb(iris),1); mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=glow
        mesh('eye',pose(co+C),f,mat,attrs={'col':col})
        if cl:
            em=emissive('cl','fff4e2',9.); d=(A(math.sin(y),-math.cos(y),math.sin(p))+A(-.20,0,.235)*(irisr/.6)); d/=np.linalg.norm(d); c=C+d*r*1.075; disc(pose(c),pose(c+d)-pose(c),.125*H.es,em); d2=A(math.sin(y),-math.cos(y),math.sin(p))+A(.2,0,-.19); d2/=np.linalg.norm(d2); c=C+d2*r*1.07; disc(pose(c),pose(c+d2)-pose(c),.055*H.es,emissive('cl2','bcd0ff',2.))
def disc(c,n,r,mat,k=20):
    n=n/np.linalg.norm(n); u=np.cross(n,[0,0,1.]); u/=np.linalg.norm(u); v=np.cross(n,u); a=np.linspace(0,2*np.pi,k,endpoint=False); return mesh('disc',c+r*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v),[list(range(k))],mat)
def sphere(c,r,mat,name='sph',nu=48,nv=32,fn=None):
    u,v=np.meshgrid(np.linspace(0,2*np.pi,nu,endpoint=False),np.linspace(0,np.pi,nv),indexing='ij'); q=np.stack([np.sin(v)*np.cos(u),np.sin(v)*np.sin(u),np.cos(v)],-1).reshape(-1,3); co=q*np.broadcast_to(np.asarray(r,float),3)
    if fn: co=fn(co,q)
    i=np.arange(nu*nv).reshape(nu,nv); j=np.roll(i,-1,0); f=np.stack([i[:,:-1],i[:,1:],j[:,1:],j[:,:-1]],-1).reshape(-1,4); return mesh(name,co+np.asarray(c),f,mat)
def box(c,s,mat,bevel=.2,rot=(0,0,0),name='box',seg=4):
    s=np.asarray(s,float)/2; v=[(x*s[0],y*s[1],z*s[2]) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; o=mesh(name,v,[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],mat); o.location=c; o.rotation_euler=rot
    m=o.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=seg; m.limit_method='NONE'; return o
def cyl(a,b,r,mat,seg=40,bevel=0,r2=None,name='cyl'):
    a,b=A(*a),A(*b); import mathutils; d=b-a; L=np.linalg.norm(d); bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=L,location=(a+b)/2,rotation=Vector(d).to_track_quat('Z','Y').to_euler()); o=bpy.context.object; o.data.materials.append(mat); o.data.shade_smooth(); 
    m=o.modifiers.new('b','BEVEL'); m.width=bevel or r*.05; m.segments=3; m.angle_limit=.6; m2=o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def torus(c,R,r,mat,rot=(0,0,0),name='tor'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=64,minor_segments=16,location=c,rotation=rot); o=bpy.context.object; o.data.materials.append(mat); o.data.shade_smooth(); return o
def parent_pose(objs,pose):
    """apply head pose to rigid objects"""
    from mathutils import Matrix
    M=Matrix.Translation(pose.piv)@Matrix(pose.R.tolist()).to_4x4()@Matrix.Translation(-pose.piv)
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world=M@o.matrix_world
# ---------- garments
def edgesmooth(co,f,it=40):
    """straighten ragged open borders"""
    e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,3]],f[:,[3,0]]]),1); k=e[:,0].astype(np.int64)*len(co)+e[:,1]; u,c=np.unique(k,return_counts=True); u=u[c==1]; b=np.stack([u//len(co),u%len(co)],1); b=np.vstack([b,b[:,::-1]]); n=np.bincount(b[:,0],minlength=len(co)); m=n==2; ring=n>0
    e2=np.vstack([e,e[:,::-1]]); cn=np.bincount(e2[:,0],minlength=len(co))
    co=co.copy(); near=np.zeros(len(co)); near[ring]=1
    for _ in range(6): near=np.maximum(near,.75*np.bincount(e2[:,0],near[e2[:,1]],len(co))/cn)
    for _ in range(it):
        s=np.stack([np.bincount(b[:,0],co[b[:,1],a],len(co)) for a in range(3)],1); co[m]=co[m]*.4+.6*s[m]/2
    q=np.where(ring,0,np.clip(near*3,0,1))
    for _ in range(12):
        s=np.stack([np.bincount(e2[:,0],co[e2[:,1],a],len(co)) for a in range(3)],1)/cn[:,None]; co=co+(s-co)*(q*.6)[:,None]
    return co
def garment(H,mask,offset,mat,smooth=60,folds=0,fscale=.12,seed=0,thick=.25,P=None,name='cloth',lift=None,attrs=None):
    """offset the body surface into cloth.  mask(N)->bool per vertex"""
    P=H.Pp if P is None else P; mk=mask(H.N) if callable(mask) else mask; f=H.f[mk[H.f].all(1)]; u,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,4); co=P[u].copy(); co=laplace(co,f,smooth,.6); n=vnormals(co,f)
    off=np.full(len(co),float(offset)) if not callable(offset) else offset(H.N[u]); co=co+n*off[:,None]
    if folds: 
        q=H.N[u]*np.array([1,1,.45]); r=1-np.abs(fbm(q,fscale,3,seed)); co=co+n*(folds*(r**3-.35))[:,None]
    co=edgesmooth(co,f,60)
    o=mesh(name,co,f,mat,attrs=attrs(H.N[u]) if attrs else {}); 
    if thick: m=o.modifiers.new('s','SOLIDIFY'); m.thickness=thick; m.offset=-1
    o['nv']=len(co); return o,co,f
class Proj:
    """project (x,z) patches onto a cloth surface from the front"""
    def __init__(s,co,f): s.b=BVHTree.FromPolygons(co.tolist(),f.tolist())
    def hit(s,x,z,lift=.2,dirn=(0,1,0),oy=-60):
        h=s.b.ray_cast(Vector((x,oy,z)),Vector(dirn)); 
        if h[0] is None: return np.array([x,-8,z]),np.array([0,-1,0.])
        n=np.array(h[1]); n=-n if n[1]>0 else n; return np.array(h[0])+n*lift,n
    def patch(s,fn,nu,nv,mat,lift=.3,thick=.25,sub=1,name='patch',lf=None):
        def F(u,v):
            out=[]
            for a,b in zip(u,v): x,z=fn(a,b); l=lift if lf is None else lf(a,b); out.append(s.hit(x,z,l)[0])
            return np.array(out)
        return grid(F,nu,nv,mat,name,thick,sub)
def collar(mat,H=None,R=(6.6,7.2),cy=-3.4,z0=-14.5,h=5.,flare=.8,gap=.35,tilt=1.6,lean=0,thick=.35,nu=90,nv=14,folds=.12,seed=2,point=0,name='collar',top=None,sub=1,wrapz=None):
    """standing collar: ring round the neck with a front gap (radians half-angle)"""
    def F(u,v):
        a=lerp(gap,2*np.pi-gap,u); fr=np.cos(a); hh=h*(1 if top is None else top(a)); rr=1+flare/R[0]*v
        x=np.sin(a)*R[0]*rr; y=cy-np.cos(a)*R[1]*rr; z=z0-tilt*fr*1.+v*(hh+point*np.clip(fr,0,1)**6)+(0 if wrapz is None else wrapz(a,v))
        p=np.stack([x,y-lean*v*(-fr),z],1); return p+folds*np.stack([noise(np.stack([a*2.2,v*1.5,0*a],1),1,seed+k) for k in range(3)],1)
    return grid(F,nu,nv,mat,name,thick,sub)
# ---------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.025,.04,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6; return sc
def light(loc,target,power,color,size=20,sizey=None,spread=None,spot=False):
    l=bpy.data.lights.new('L','AREA'); l.energy=power; l.color=srgb(color) if isinstance(color,str) else color; l.size=size
    if sizey: l.shape='RECTANGLE'; l.size_y=sizey
    if spread: l.spread=math.radians(spread)
    o=link(bpy.data.objects.new('L',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def camera(az=26,el=2,target=(0,-3.5,-6),h=44,lens=90,fstop=1.8,focus=None,res=(640,720),shift=0):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); sc.camera=o; c.lens=lens; D=h*lens/36; a,e=math.radians(az),math.radians(el); d=Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))); t=Vector(target); o.location=t+d*D; o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); c.clip_end=5000; c.shift_x=shift
    f=Vector(focus) if focus is not None else t; c.dof.use_dof=True; c.dof.focus_distance=(o.location-f).dot(d); c.dof.aperture_fstop=fstop/ 100 *1.0; sc.render.resolution_x,sc.render.resolution_y=res; return o
def render(path,scale=2.,spp=96,transparent=True,exposure=0.):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices()
    for d in p.devices: d.use=d.type=='OPTIX'
    c=sc.cycles; c.device='GPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPTIX'; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.max_bounces=8; c.transparent_max_bounces=32; c.sample_clamp_indirect=6; c.film_exposure=1
    try: sc.cycles_curves.shape='RIBBONS'
    except Exception as e: print(e)
    sc.render.film_transparent=transparent; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=exposure
    sc.render.resolution_percentage=int(100*scale); sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='8'; sc.render.filepath=path; bpy.ops.render.render(write_still=True)
def kids(roots,groots,guides,rng,spread=.1,clump=.35,frizz=.1,freq=.5,lenvar=.1,k=3,lay=.12):
    """children with their own scalp roots, following the inverse-distance blend of the nearest guides, clumped toward the nearest"""
    n=len(roots); K=guides.shape[1]; out=np.zeros((n,K,3)); t=np.linspace(0,1,K)[None,:,None]
    for a in range(0,n,4000):
        r=roots[a:a+4000]; d=((r[:,None]-groots[None])**2).sum(-1); i=np.argpartition(d,k,1)[:,:k]; dd=np.take_along_axis(d,i,1); w=1/(dd+.02); w/=w.sum(1,keepdims=True); rel=guides[i]-guides[i][:,:,:1]
        base=(rel*w[...,None,None]).sum(1); o=r[:,None]+base; j=i[np.arange(len(r)),dd.argmin(1)]; off=guides[j]-o; out[a:a+4000]=o+off*clump*sstep(.1,1,t)
    s=rng.random((n,1,3))*60; out+=frizz*t*np.stack([noise(out*freq+s*.02*0+np.floor(s*.1)*7,1.,q) for q in range(3)],-1); out+=t**.7*rng.normal(0,1,(n,1,3))*lay+spread*rng.normal(0,1,(n,1,3))*np.sin(t*np.pi)
    if lenvar: 
        L=1-lenvar*rng.random(n); idx=np.linspace(0,1,K)[None]*L[:,None]*(K-1); i0=np.minimum(idx.astype(int),K-2); f=(idx-i0)[...,None]; q=np.arange(n)[:,None]; out=out[q,i0]*(1-f)+out[q,i0+1]*f
    return out
