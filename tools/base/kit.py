"""Tiny numpy mesh kit for TENDERHOOK's base deck. No bpy in here: geometry, materials, AO, pack writing."""
import math, json, os, random, sys
PROF=None
import numpy as np

# name: (sRGB hex, metal, rough, emissive)
MATS = {
 'rust':('9c4a30',.1,.72,0),'rustd':('74321f',.1,.78,0),'rustl':('b8623f',.1,.68,0),
 'teal':('2f7a74',.1,.62,0),'teald':('1f5552',.1,.68,0),'teall':('55a096',.1,.6,0),
 'cream':('ead9b4',0,.5,0),'creamd':('c9b388',0,.6,0),'enamel':('f3e6c6',.05,.28,0),
 'brass':('d09a45',.9,.32,0),'brassd':('97682a',.85,.45,0),'copper':('c9713f',.9,.35,0),
 'steel':('9aa1a6',.6,.42,0),'steeld':('6a737b',.4,.5,0),'iron':('4c535c',.3,.62,0),'dark':('2e3138',.2,.7,0),
 'black':('15161a',.1,.6,0),'gap':('1a1512',0,.95,0),'hull':('626a73',.3,.6,0),'hulld':('4a505a',.3,.65,0),
 'wood':('a06a3e',0,.6,0),'woodd':('6e4327',0,.65,0),'woodl':('c79258',0,.55,0),'plank':('8c5a36',0,.62,0),
 'red':('c23b2c',0,.6,0),'redd':('7d2320',0,.75,0),'yellow':('e0a92e',0,.55,0),'orange':('dd7430',0,.6,0),
 'plum':('70406e',0,.7,0),'navy':('2a3558',0,.75,0),'green':('4d7f42',0,.7,0),'greend':('315c33',0,.75,0),'greenl':('83ab54',0,.65,0),
 'emerald':('14785a',.1,.45,0),'pink':('dd7f8e',0,.65,0),'white':('efeae0',0,.6,0),'grey':('8d8a86',0,.8,0),
 'denim':('48648a',0,.85,0),'mustard':('cf9b30',0,.75,0),'terra':('bd6a45',0,.8,0),'soil':('3b281c',0,.95,0),
 'leather':('7a4427',0,.5,0),'couch':('9a5a3c',0,.8,0),'glass':('37535a',.1,.12,0),'paper':('dccba2',0,.85,0),
 'rubber':('2b2c30',0,.85,0),'water':('2e8f98',.1,.08,45),
 'e_warm':('ffb765',0,.5,255),'e_bulb':('ffdc9c',0,.5,255),'e_fire':('ff7a24',0,.5,255),'e_core':('ffc85a',0,.5,255),
 'e_red':('ff3b2e',0,.5,235),'e_green':('6dff9a',0,.5,220),'e_cyan':('5fe6ff',0,.5,235),'e_blue':('5a8cff',0,.5,230),
 'e_pink':('ff5fa8',0,.5,250),'e_amber':('ff9a35',0,.5,240),'e_dim':('b56a2c',0,.6,110),'scr':('0d2a30',0,.25,40),
}
def hexrgb(h): return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
rng = random.Random(7)

def rotm(rx=0,ry=0,rz=0):
    cx,sx,cy,sy,cz,sz=math.cos(rx),math.sin(rx),math.cos(ry),math.sin(ry),math.cos(rz),math.sin(rz)
    X=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Y=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Z=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return Z@Y@X
def unit(v): 
    v=np.asarray(v,float); n=np.linalg.norm(v,axis=-1,keepdims=True); return v/np.maximum(n,1e-9)

def _boxtopo():
    ids={};P=[]
    for a in range(3):
        o=[k for k in range(3) if k!=a]
        for s in (-1,1):
            for sb in (-1,1):
                for sc in (-1,1):
                    sg=[0,0,0]; sg[a]=s; sg[o[0]]=sb; sg[o[1]]=sc
                    ids[(a,)+tuple(sg)]=len(P); P.append((a,tuple(sg)))
    pos=np.array([[sg[k]*(1 if k==a else .8) for k in range(3)] for a,sg in P]); T=[]
    def q(l):
        c=pos[l].mean(0)
        # order around centre
        n=c/np.linalg.norm(c); u=pos[l[0]]-c; u/=np.linalg.norm(u); w=np.cross(n,u)
        l=sorted(l,key=lambda i:math.atan2((pos[i]-c)@w,(pos[i]-c)@u))
        for k in range(1,len(l)-1): T.append((l[0],l[k],l[k+1]))
    S=(-1,1)
    for a in range(3):
        for s in S: q([i for i,(b,sg) in enumerate(P) if b==a and sg[a]==s])
    nm=len(T)
    for c in range(3):
        a,b=[k for k in range(3) if k!=c]
        for sa in S:
            for sb in S: q([i for i,(f,sg) in enumerate(P) if f!=c and sg[a]==sa and sg[b]==sb])
    for x in S:
        for y in S:
            for z in S: q([i for i,(f,sg) in enumerate(P) if sg==(x,y,z)])
    A=np.array([p[0] for p in P]);SG=np.array([p[1] for p in P],float)
    N=np.zeros((24,3)); N[np.arange(24),A]=SG[np.arange(24),A]
    return A,SG,N,np.array(T)
_A,_SG,_BN,_BT=_boxtopo()

LOD=None   # 'deck' (static, ~55-110 px/m) or 'char'
_CAP={'deck':((.03,3),(.05,4),(.075,5),(.12,6),(.2,8),(.34,11),(.6,15),(1.2,22)),'char':((.0125,3),(.022,4),(.04,5),(.062,7),(.1,9),(.13,10),(.165,12))}
def _cap(seg,r):
    if LOD:
        for q,n in _CAP[LOD]:
            if r<q:return min(seg,n)
    return seg
class M:
    """mesh accumulator with a transform stack"""
    def __init__(s): 
        s.V=[];s.N=[];s.C=[];s.X=[];s.T=[];s.n=0; s.st=[(np.eye(3),np.zeros(3))]; s.jit=.05; s.anchors={}; s.P=[]; s.AP=[]
    def at(s,x=0,y=0,z=0,rz=0,rx=0,ry=0,sc=1.0):
        R,t=s.st[-1]; s.st.append((R@rotm(rx,ry,rz)*sc, t+R@np.array([x,y,z],float))); return s
    def __enter__(s): return s
    def __exit__(s,*a): s.st.pop()
    def anchor(s,n,p): R,t=s.st[-1]; s.anchors[n]=[round(float(k),4) for k in (R@np.array(p,float)+t)]
    def raw(s,v,n,t,mat,col=None,jit=None,vcol=None,emis=None,ao=None,ap=None):
        """vcol: per-vertex rgb multiplier (n,) or absolute (n,3)"""
        v=np.asarray(v,float);n=np.asarray(n,float);t=np.asarray(t,int).reshape(-1,3)
        h,me,ro,em=MATS[mat]; c=hexrgb(col or h).copy()
        if emis is not None: em=emis
        j=s.jit if jit is None else jit
        if j: 
            f=1+rng.uniform(-j,j); c=np.clip(c*f*np.array([1+rng.uniform(-j,j)*.35,1,1-rng.uniform(-j,j)*.35]),0,1)
        C=np.tile(c,(len(v),1))
        if vcol is not None:
            vcol=np.asarray(vcol,float); C=vcol if vcol.ndim==2 else C*vcol[:,None]
        R,tr=s.st[-1]; Rn=R/np.cbrt(np.linalg.det(R))
        s.AP.append((v if ap is None else np.asarray(ap,float))@R.T+tr);s.V.append(v@R.T+tr); s.N.append(unit(n@Rn.T)); s.C.append(np.c_[np.clip(C,0,1),np.full(len(v),em/255.)])
        s.X.append(np.c_[np.ones(len(v)) if ao is None else ao,np.full(len(v),me),np.full(len(v),ro),np.zeros(len(v))])
        s.T.append(t+s.n); s.n+=len(v)
        if PROF is not None:
            fr=sys._getframe(1)
            while fr.f_code.co_filename.endswith(('kit.py',)):fr=fr.f_back
            o=fr
            while o.f_back and o.f_code.co_filename.endswith('props.py'):o=o.f_back
            s.P+=[(fr.f_code.co_name,os.path.basename(o.f_code.co_filename),o.f_lineno)]*len(t)
    def auto(s,v,t,mat,ang=40,**k):
        """smooth by angle"""
        v=np.asarray(v,float);t=np.asarray(t,int).reshape(-1,3)
        fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); ar=np.linalg.norm(fn,axis=1); ok=ar>1e-12; t=t[ok];fn=fn[ok]; un=unit(fn)
        if ang>=179:
            N=np.zeros_like(v); 
            for j in range(3): np.add.at(N,t[:,j],fn)
            return s.raw(v,unit(N),t,mat,**k)
        adj=[[] for _ in v]
        for f,tr in enumerate(t):
            for i in tr: adj[i].append(f)
        ca=math.cos(math.radians(ang)); out={};VV=[];NN=[];TT=[];src=[]
        for f,tr in enumerate(t):
            r=[]
            for i in tr:
                a=np.array(adj[i]); m=un[a]@un[f]>ca; nn=unit(fn[a[m]].sum(0)); key=(int(i),)+tuple(np.round(nn,2))
                if key not in out: out[key]=len(VV);VV.append(v[i]);NN.append(nn);src.append(i)
                r.append(out[key])
            TT.append(r)
        for q in ('vcol','ao'):
            if k.get(q) is not None: k[q]=np.asarray(k[q])[src]
        s.raw(VV,NN,TT,mat,**k)
    # ---- primitives
    def box(s,x,y,z,sx,sy,sz,mat,bev=.02,taper=1.,rz=0,rx=0,ry=0,**k):
        """z is the BOTTOM; bev<=0 plain"""
        if LOD and bev<(.0225 if LOD=='deck' else .0075):bev=0
        h=np.array([sx,sy,sz])/2.; b=min(max(bev,0),h.min()*.45); V=_SG*h
        if b>0:
            for a in range(3): V[_A!=a,a]-=_SG[_A!=a,a]*b
        if taper!=1: 
            f=1+(taper-1)*(V[:,2:]/(2*h[2])+.5); V[:,:2]*=f
        if LOD and b<=0 and sorted(h)[1]<(.075 if LOD=='deck' else .012):   # trinkets: 8 shared corners, soft normals
            K=np.array([[x_,y_,z_] for x_ in(-1,1) for y_ in(-1,1) for z_ in(-1,1)],float);V8=K*h
            if taper!=1:V8[:,:2]*=1+(taper-1)*(V8[:,2:]/(2*h[2])+.5)
            F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];T8=[t for q in F for t in((q[0],q[1],q[2]),(q[0],q[2],q[3]))];n8=unit(K/np.maximum(h,h.max()*.12))
            with s.at(x,y,z+h[2],rz,rx,ry):s.raw(V8,n8,T8,mat,**k)
            return
        T=_BT if b>0 else _BT[:12]
        W=V.copy()   # AO is sampled a little way in from the corners, so big flat panels are not blackened by their neighbours
        for a in range(3):
            q=_A!=a;W[q,a]-=np.sign(W[q,a])*min(.14,h[a]*.24)
        if rz or rx or ry:
            with s.at(x,y,z+h[2],rz,rx,ry): s.raw(V,_BN,T,mat,ap=W,**k)
        else: s.raw(V+[x,y,z+h[2]],_BN,T,mat,ap=W+[x,y,z+h[2]],**k)
    def lathe(s,x,y,z,prof,mat,seg=16,split=32,sx=1,sy=1,**k):
        """prof: [(r,z)..] bottom to top, outward facing"""
        p=np.array(prof,float);seg=_cap(seg,p[:,0].max());split=110 if LOD=='deck' and p[:,0].max()<.075 else split; d=np.diff(p,axis=0); sn=unit(np.c_[d[:,1],-d[:,0]]); rows=[]
        for i in range(len(p)):
            if i==0: rows.append([(p[i],sn[0])])
            elif i==len(p)-1: rows.append([(p[i],sn[-1])])
            elif sn[i-1]@sn[i]>math.cos(math.radians(split)): rows.append([(p[i],unit(sn[i-1]+sn[i]+1e-9))])
            else: rows.append([(p[i],sn[i-1]),(p[i],sn[i])])
        an=np.arange(seg)*2*math.pi/seg+math.pi/seg; ca,sa=np.cos(an),np.sin(an); V=[];N=[];T=[];idx=[]
        for r in rows:
            e=[]
            for (rr,zz),(nr,nz) in r:
                e.append(len(V)*seg); V.append(np.c_[rr*ca*sx,rr*sa*sy,np.full(seg,zz)]);N.append(np.c_[nr*ca,nr*sa,np.full(seg,nz)])
            idx.append(e)
        i0=np.arange(seg);i1=(i0+1)%seg
        for i in range(len(p)-1):
            a=idx[i][-1];b=idx[i+1][0]
            if p[i][0]>1e-6: T.append(np.c_[a+i0,a+i1,b+i1])
            if p[i+1][0]>1e-6: T.append(np.c_[a+i0,b+i1,b+i0])
        s.raw(np.vstack(V)+[x,y,z],np.vstack(N),np.vstack(T),mat,**k)
    def cyl(s,x,y,z,r,h,mat,seg=14,bev=.015,r2=None,**k):
        r2=r if r2 is None else r2; b=min(bev,r*.4,h*.4)
        pr=[(r,0),(r2,h-b),(r2-b,h),(0,h)] if b>0 else [(r,0),(r2,h),(0,h)]
        s.lathe(x,y,z,pr,mat,seg,**k)
    def cylx(s,x,y,z,r,l,mat,seg=12,ax='x',bev=.01,**k):
        """cylinder lying on x or y axis, centred"""
        kw=dict(ry=math.pi/2) if ax=='x' else dict(rx=math.pi/2); b=min(bev,r*.4,l*.3)
        with s.at(x,y,z,**kw): s.lathe(0,0,-l/2,[(0,0),(r-b,0),(r,b),(r,l-b),(r-b,l),(0,l)],mat,seg,**k)
    def ell(s,x,y,z,rx,ry,rz,mat,seg=12,rings=8,f=None,lo=0.,hi=1.,hq=False,**k):
        """ellipsoid; f(unit dirs)->positions multiplier/deform; lo..hi range of latitude (0 bottom,1 top)"""
        q_=seg if hq else _cap(seg,max(rx,ry,rz));rings=max(2 if q_<5 or hi-lo<=.7 else 3,int(round(rings*q_/seg)));seg=q_
        th=np.linspace(math.pi*(1-lo),math.pi*(1-hi),rings+1); an=np.arange(seg)*2*math.pi/seg
        V=[];
        for t in th: V.append(np.c_[math.sin(t)*np.cos(an),math.sin(t)*np.sin(an),np.full(seg,math.cos(t))])
        U=np.vstack(V); P=U*[rx,ry,rz]
        if f: P=f(U,P)
        i0=np.arange(seg);i1=(i0+1)%seg;T=[]
        for i in range(rings):
            a=i*seg;b=a+seg
            if math.sin(th[i])>1e-6:T.append(np.c_[a+i0,a+i1,b+i1])
            if math.sin(th[i+1])>1e-6:T.append(np.c_[a+i0,b+i1,b+i0])
        T=np.vstack(T); N=np.zeros_like(P); fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
        for j in range(3): np.add.at(N,T[:,j],fn)
        for i in (0,rings): 
            if math.sin(th[i])<1e-6: N[i*seg:(i+1)*seg]=N[i*seg:(i+1)*seg].sum(0)
        s.raw(P+[x,y,z],unit(N),T,mat,**k)
    def tube(s,path,r,mat,seg=6,cap=True,closed=False,flat=1.,smooth=0,up=(0,0,1),vcol=None,hq=False,**k):
        if LOD=='char':smooth=min(smooth,2)
        """sweep; r scalar or list or list of (a,b); flat squashes the second axis"""
        P=np.asarray(path,float); n=len(P)
        R=np.asarray(r,float) 
        if R.ndim==0: R=np.full((n,2),float(R))
        elif R.ndim==1: R=np.c_[R,R]
        R=R*[1,flat]
        if not hq:seg=max(3,_cap(seg,R.max())-(1 if LOD=='deck' and R.max()<.022 else 0))
        if LOD=='deck' and R.max()<.036:cap=False
        if smooth and n>2:
            P,R=_catmull(P,R,smooth,closed); n=len(P)
        if closed: tn=unit(np.roll(P,-1,0)-np.roll(P,1,0))
        else: tn=unit(np.gradient(P,axis=0))
        u=np.asarray(up,float); u=u-tn[0]*(u@tn[0])
        if np.linalg.norm(u)<1e-3: u=np.array([1.,0,0])-tn[0]*tn[0][0]
        if np.linalg.norm(u)<1e-3: u=np.array([0,1.,0])
        u=unit(u); an=np.arange(seg)*2*math.pi/seg; V=[]
        for i in range(n):
            u=unit(u-tn[i]*(u@tn[i])); w=np.cross(tn[i],u); V.append(P[i]+np.outer(np.cos(an)*R[i,0],u)+np.outer(np.sin(an)*R[i,1],w))
        V=np.vstack(V);i0=np.arange(seg);i1=(i0+1)%seg;T=[]
        for i in range(n if closed else n-1):
            a=i*seg;b=((i+1)%n)*seg;T+= [np.c_[a+i0,a+i1,b+i1],np.c_[a+i0,b+i1,b+i0]]
        T=np.vstack(T);N=np.zeros_like(V);fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
        for j in range(3): np.add.at(N,T[:,j],fn)
        N=unit(N); vc=None if vcol is None else np.repeat(np.asarray(vcol,float),seg,axis=0)
        s.raw(V,N,T,mat,vcol=vc,**k)
        if cap and not closed:
            for i,sg in ((0,-1),(n-1,1)):
                if R[i].max()<.004: continue
                a=V[i*seg:(i+1)*seg]; t=[(0,j,j+1) if sg>0 else (0,j+1,j) for j in range(1,seg-1)]
                s.raw(a,np.tile(tn[i]*sg,(seg,1)),t,mat,vcol=None if vc is None else vc[i*seg:(i+1)*seg],**k)
    def loft(s,rings,mat,seg=16,cap=(False,True),ang=180,fold=None,**k):
        """rings: (cx,cy,z,rx,ry[,pow]) stacked; fold(theta,i)->radial multiplier"""
        an=np.arange(seg)*2*math.pi/seg;V=[]
        for i,r in enumerate(rings):
            cx,cy,z,rx,ry=r[:5];p=r[5] if len(r)>5 else 2.
            c,q=np.cos(an),np.sin(an);m=(np.abs(c)**p+np.abs(q)**p)**(-1./p)
            if fold is not None: m=m*np.array([fold(t,i) for t in an])
            V.append(np.c_[cx+c*m*rx,cy+q*m*ry,np.full(seg,z)])
        n=len(rings);V=np.vstack(V);i0=np.arange(seg);i1=(i0+1)%seg;T=[]
        for i in range(n-1):a=i*seg;b=a+seg;T+=[np.c_[a+i0,a+i1,b+i1],np.c_[a+i0,b+i1,b+i0]]
        T=np.vstack(T); s.auto(V,T,mat,ang,**k)
        for i,on,sg in ((0,cap[0],-1),(n-1,cap[1],1)):
            if on: a=V[i*seg:(i+1)*seg]; s.raw(a,np.tile([0,0,sg*1.],(seg,1)),[(0,j,j+1) if sg>0 else (0,j+1,j) for j in range(1,seg-1)],mat,jit=0,**{q:w for q,w in k.items() if q!='jit'})
    def grid(s,f,nu,nv,mat,two=False,vcol=None,**k):
        """f(u,v)->xyz ; normal = du x dv"""
        P=np.array([f(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)],float);T=[]
        for j in range(nv):
            for i in range(nu): a=j*(nu+1)+i;T+=[(a,a+1,a+nu+2),(a,a+nu+2,a+nu+1)]
        T=np.array(T);N=np.zeros_like(P);fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
        for j in range(3):np.add.at(N,T[:,j],fn)
        N=unit(N);vc=None
        if vcol is not None: vc=np.array([vcol(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)],float)
        s.raw(P,N,T,mat,vcol=vc,**k)
        if two: s.raw(P-N*.004,-N,T[:,::-1],mat,vcol=vc,**k)
    def quad(s,a,b,c,d,mat,**k):
        a,b,c,d=[np.array(q,float) for q in (a,b,c,d)];n=unit(np.cross(b-a,c-a));s.raw([a,b,c,d],[n]*4,[(0,1,2),(0,2,3)],mat,**k)
    def poly(s,pts,h,mat,z=0,bev=0,**k):
        """extruded star-shaped polygon (ccw, xy) from z to z+h with optional chamfer"""
        p=np.array(pts,float);n=len(p);c=p.mean(0);i0=np.arange(n);i1=(i0+1)%n
        ins=c+(p-c)*(1-bev/np.maximum(np.linalg.norm(p-c,axis=1,keepdims=True),1e-6))
        V=np.vstack([np.c_[p,np.full(n,z)],np.c_[p,np.full(n,z+h-bev)],np.c_[ins,np.full(n,z+h)],[[c[0],c[1],z+h]]])
        T=[np.c_[i0,i1,n+i1],np.c_[i0,n+i1,n+i0]]+([np.c_[n+i0,n+i1,2*n+i1],np.c_[n+i0,2*n+i1,2*n+i0]] if bev else [])+[np.c_[(2*n if bev else n)+i0,(2*n if bev else n)+i1,np.full(n,3*n)]]
        s.auto(V,np.vstack(T),mat,35,**k)
    def get(s):
        return [np.vstack(s.V),np.vstack(s.N),np.vstack(s.C),np.vstack(s.X),np.vstack(s.T)]

def _catmull(P,R,k,closed):
    n=len(P);O=[];Q=[];g=(lambda i:i%n) if closed else (lambda i:min(max(i,0),n-1))
    for i in range(n if closed else n-1):
        p0,p1,p2,p3=[P[g(i+j)] for j in (-1,0,1,2)]
        for j in range(k):
            t=j/k;O.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3));Q.append(R[i]*(1-t)+R[g(i+1)]*t)
    if not closed:O.append(P[-1]);Q.append(R[-1])
    return np.array(O),np.array(Q)

# ---------------- AO via BVH rays (forked)
def bake_ao(V,N,T,dist=1.2,rays=36,strength=1.,ground=None,occ=None):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    import multiprocessing as mp
    if occ is not None: OV,OT=occ
    else: OV,OT=V,T
    bvh=BVHTree.FromPolygons(OV.tolist(),OT.tolist(),all_triangles=True)
    key=np.round(np.c_[V*500,N*20]).astype(np.int64);_,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
    i=np.arange(rays);ph=i*2.399963;cz=np.sqrt(1-(i+.5)/rays);sr=np.sqrt(1-cz*cz);D=np.c_[np.cos(ph)*sr,np.sin(ph)*sr,cz]
    def job(rg):
        out=np.zeros(len(rg))
        for j,q in enumerate(rg):
            n=N[q];a=np.array([1.,0,0]) if abs(n[0])<.8 else np.array([0,1.,0]);t=unit(np.cross(n,a));b=np.cross(n,t)
            W=D@np.array([t,b,n]);o=Vector(V[q]+n*.012);h=0.
            for d in W:
                r=bvh.ray_cast(o,Vector(d),dist)
                if r[0] is not None: h+=1-(r[3]/dist)*.8
                elif ground is not None and d[2]<0 and (o.z-ground)/-d[2]<dist: h+=1-((o.z-ground)/-d[2]/dist)*.8
            out[j]=1-h/rays
        return out
    ch=np.array_split(ui,24);ctx=mp.get_context('fork');pipes=[]
    for c in ch:
        r,w=ctx.Pipe(False)
        def go(w=w,c=c): w.send(job(c));w.close();os._exit(0)
        p=ctx.Process(target=go);p.start();pipes.append((r,p))
    res=np.concatenate([r.recv() for r,_ in pipes])
    return np.clip(1-(1-res[inv])*strength,0,1)

def visible(V,T,dirs,samples=True,dist=8.):
    """mask of triangles some camera direction can see"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    import multiprocessing as mp
    bvh=BVHTree.FromPolygons(V.tolist(),T.tolist(),all_triangles=True);D=unit(dirs);A,B,C=V[T[:,0]],V[T[:,1]],V[T[:,2]];fn=unit(np.cross(B-A,C-A));c=(A+B+C)/3;ar=np.linalg.norm(np.cross(B-A,C-A),axis=1)/2;PQ=np.random.RandomState(2).rand(60,2);PQ=np.where(PQ.sum(1,keepdims=True)>1,1-PQ,PQ);DV=[Vector(d) for d in D]
    def job(rg):
        out=np.zeros(len(rg),bool)
        for j,f in enumerate(rg):
            ds=np.nonzero(D@fn[f]>.02)[0]
            if not len(ds):continue
            if ar[f]>.35:out[j]=True;continue
            pts=[c[f],c[f]*.12+A[f]*.88,c[f]*.12+B[f]*.88,c[f]*.12+C[f]*.88]
            if ar[f]>.01:
                for a_,b_ in PQ[:min(60,int(ar[f]*400)+4)]:pts.append(A[f]+(B[f]-A[f])*a_+(C[f]-A[f])*b_)
            for p in pts:
                o=Vector(p+fn[f]*.003)
                if any(bvh.ray_cast(o,DV[k],dist)[0] is None for k in ds):out[j]=True;break
        return out
    ctx=mp.get_context('fork');ps=[]
    for c_ in np.array_split(np.random.RandomState(1).permutation(len(T)),24):
        r,w=ctx.Pipe(False)
        def go(w=w,c_=c_):w.send((c_,job(c_)));w.close();os._exit(0)
        p=ctx.Process(target=go);p.start();ps.append(r)
    m=np.zeros(len(T),bool)
    for r in ps:i,v=r.recv();m[i]=v
    return m
# ---------------- pack
class Pack:
    def __init__(s): s.j={'meshes':{}};s.b=bytearray()
    def add(s,name,g,anchors=None):
        V,N,C,X,T=g
        lo=V[np.unique(T)].min(0);hi=V[np.unique(T)].max(0);c=(lo+hi)/2;h=np.maximum((hi-lo)/2,1e-4)
        p=np.clip(np.round((V-c)/h*32767),-32767,32767).astype(np.int16);p=np.c_[p,np.zeros(len(p),np.int16)]
        n=np.c_[np.round(N*127).astype(np.int8),np.zeros(len(N),np.int8)]
        c0=np.round(np.clip(C,0,1)*255).astype(np.uint8);c1=np.round(np.clip(X,0,1)*255).astype(np.uint8)
        rec=np.concatenate([p.view(np.uint8).reshape(len(p),8),n.view(np.uint8).reshape(len(p),4),c0,c1],axis=1)
        T=T.astype(int);u,ix,inv=np.unique(rec[T.ravel()],axis=0,return_index=True,return_inverse=True);tri=inv.ravel().reshape(-1,3)
        tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]
        o=len(s.b);s.b+=u[:,0:8].tobytes()+u[:,8:12].tobytes()+u[:,12:16].tobytes()+u[:,16:20].tobytes()+tri.astype(np.uint32).tobytes()
        s.j['meshes'][name]={'v':len(u),'i':int(tri.size),'off':o,'center':[round(float(q),5) for q in c],'half':[round(float(q),5) for q in h],
            'radius':round(float(np.linalg.norm(V-c,axis=1).max()),4),'anchors':anchors or {}}
        return tri.size//3
    def write(s,path):
        for ext,d in(('.bin',bytes(s.b)),('.json',json.dumps(s.j,separators=(',',':')).encode())):
            with open(path+ext+'.tmp','wb') as f:f.write(d)
        for ext in('.bin','.json'):os.replace(path+ext+'.tmp',path+ext)
def readpack(path):
    j=json.load(open(path+'.json'));b=open(path+'.bin','rb').read();O={}
    for k,m in j['meshes'].items():
        o,v,i=m['off'],m['v'],m['i'];g=lambda dt,sz,off:np.frombuffer(b,dt,sz,off)
        P=g(np.int16,v*4,o).reshape(-1,4)[:,:3]/32767*np.array(m['half'])+m['center'];N=g(np.int8,v*4,o+8*v).reshape(-1,4)[:,:3]/127.
        c0=g(np.uint8,v*4,o+12*v).reshape(-1,4)/255.;c1=g(np.uint8,v*4,o+16*v).reshape(-1,4)/255.;T=g(np.uint32,i,o+20*v).reshape(-1,3)
        assert T.max()<v;O[k]=(P,N,c0,c1,T,m['anchors'])
    return j,O
