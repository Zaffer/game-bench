import sys,os,time
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from kit import *
import kit,deck,parts,chars
t0=time.time();OUT=os.path.join(HERE,'../../assets/models/base');RAYS=int(os.environ.get('RAYS','40'))
kit.PROF=1 if os.environ.get('PROF') else None;kit.LOD='deck';pk=Pack();D=deck.deck();P=parts.parts();kit.LOD='char';CH=chars.chars()
rd=math.radians
# camera sits south, 37 deg off vertical, perspective: every direction it can look from
CAM=[(math.sin(rd(a))*math.sin(rd(t)),-math.cos(rd(a))*math.sin(rd(t)),math.cos(rd(t))) for t in(20,37,54) for a in(-29,0,29)]
ALL=[(math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)) for e in(.12,.5,.9,1.3) for a in np.arange(10)*.6283]
def fixao(ao,T):
    """a sample buried in a neighbouring prop would smear black over a visible face: borrow from the rest of the face"""
    for _ in range(2):
        m=ao[T].max(1);b=np.zeros(len(ao));
        for j in range(3):np.maximum.at(b,T[:,j],m)
        ao=np.where(ao<.12,np.maximum(ao,b*.62),ao)
    return ao
# deck: one AO solve over everything static
names=list(D);G=[list(D[n].get()) for n in names];off=0;TT=[]
for g in G:TT.append(g[4]+off);off+=len(g[0])
V=np.vstack([g[0] for g in G]);N=np.vstack([g[1] for g in G]);T=np.vstack(TT)
AP=np.vstack([np.vstack(D[n].AP)+([0,0,.035] if n=='floor' else [0,0,0]) for n in names]);ao=bake_ao(AP,N,T,1.3,RAYS,1.0,occ=(V,T));ao=fixao(ao,T);ao=np.clip(ao*1.15,0,1)**1.1;p=0;vis=visible(V,T,CAM)
# sub-pixel slivers (sides of paper, painted lines...) are never worth their bytes
E_=[np.linalg.norm(V[T[:,i]]-V[T[:,(i+1)%3]],axis=1) for i in range(3)];AR=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1);FN=unit(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]));vis&=AR/np.maximum(np.max(E_,axis=0),1e-9)*np.clip((FN@unit(CAM).T).max(1),0,1)>.0098
tp=0;print('hidden %.0f%%'%(100-100*vis.mean()))
def grime(V,C,ao,s=1.):
    n=np.sin(V[:,0]*1.7+np.sin(V[:,1]*1.3)*2)*np.sin(V[:,1]*2.1+np.cos(V[:,0]*.9)*2)+.5*np.sin(V[:,0]*5.1+V[:,2]*4)*np.sin(V[:,1]*4.7)
    k=(1+.055*n*s)*(.86+.14*ao);w=C[:,3]>.6;k[w]=1;C[:,:3]=np.clip(C[:,:3]*k[:,None],0,1)
tot=0
from collections import Counter;PR=Counter();PR2=Counter()
for n,g in zip(names,G):
    a=ao[p:p+len(g[0])];p+=len(g[0]);g[3][:,0]=np.where(g[2][:,3]>.6,1,a);grime(g[0],g[2],a);L=len(g[4]);g[4]=g[4][vis[tp:tp+L]];tp+=L;PR.update(q for q,z in zip(D[n].P,vis[tp-L:tp]) if z);k=pk.add(n,g,D[n].anchors);tot+=k;print(f'{n:22s}{k:7d}')
for n,m in P.items():
    g=m.get();g[3][:,0]=np.where(g[2][:,3]>.6,1,bake_ao(g[0],g[1],g[4],.5,24,.9));k=pk.add(n,g,m.anchors);tot+=k;print(f'{n:22s}{k:7d}')
for cid,parts_ in CH.items():
    # AO on the assembled miniature
    A=parts_['body'].anchors;pos={'body':np.zeros(3)}
    for q in parts_:
        if q!='body':pos[q]=np.array(A[chars.ANCH[q]])
    gs={q:list(m.get()) for q,m in parts_.items()};o=0;VV=[];TT=[]
    for q,g in gs.items():VV.append(g[0]+pos[q]);TT.append(g[4]+o);o+=len(g[0])
    ao=bake_ao(np.vstack(VV),np.vstack([g[1] for g in gs.values()]),np.vstack(TT),.32,40,.85);ao=np.clip(ao*1.1,0,1);o=0;ct=0
    for q,g in gs.items():
        a=ao[o:o+len(g[0])];o+=len(g[0]);g[3][:,0]=np.where(g[2][:,3]>.6,1,a);vs=visible(g[0],g[4],ALL,dist=2.);PR2.update((cid,)+z for z,q_ in zip(parts_[q].P,vs) if q_);g[4]=g[4][vs];ct+=pk.add(f'c_{cid}_{q}',g,parts_[q].anchors)
    tot+=ct;print(f'c_{cid:20s}{ct:7d}')
bay=deck.BAY
pk.j.update(colliders=deck.COL,lights=deck.LIGHTS,stations=deck.STATIONS,smoke=deck.SMOKE,props=deck.PROPS,niches=deck.NICHES,
  holes=[dict(kind='hatch',x=deck.HX,y=deck.HY,r=2.2),dict(kind='bay',x0=bay[0],y0=bay[1],x1=bay[2],y1=bay[3])],
  rooms=dict(commons=[-8,-6,8,7],bridge=[9,-6,23,8],workshop=[-23,-1,-9,12],quiet=[-7,8,7,13],stern=[-23,-12,-9,-2],dock=[-8,-13,8,-7],bunks=[9,-12,23,-7]),doors=[list(d) for d in deck.DOORS])
pk.write(OUT);[print(v,k) for k,v in PR.most_common(60)+[z for z in PR2.most_common(200) if z[0][0] in('hire1','tutt')]]
print('tris',tot,'bin %.2f MB'%(len(pk.b)/1e6),'lights',len(deck.LIGHTS),'colliders',len(deck.COL),'%.1fs'%(time.time()-t0))
