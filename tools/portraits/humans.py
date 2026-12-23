from lib import *
import numpy as np, math
RNG=lambda s:np.random.default_rng(s)
def scalpmask(H,front=6.6,temple=5.6,side=.5,ear=1.2,back=-9.,peak=0.):
    N=H.N; ph=np.degrees(np.arctan2(np.abs(N[:,0]),-(N[:,1]+3.))); zl=np.interp(ph,[0,18,38,58,74,88,108,122,180],[front-peak,front,front-.1,temple,side,side+.2,ear,-6.,back]); return N[:,2]-zl
def skin(H,base,blush='b0503c',blusha=.35,lip=None,lipa=.75,lipr=None,liner=.7,linec='120a0a',shadow=None,shadowa=0,under=.25,stub=None,stubc='3a2018',extra=None,rough=.46,sss=.25,brow=None,browc='2a1c14',browa=.6,mott=.08):
    N=H.N; p=H.xz; c=np.tile(srgb(base),(len(N),1)); mixc=lambda c,k,q: c*(1-k[:,None])+np.asarray(q)[None]*k[:,None]
    c=c*(1+mott*fbm(N,.55,4,3))[:,None]; bl=srgb(blush)
    k=blusha*(H.g((0,-16,-3),(1.7,3,1.5))*.8+H.g((4.6,-11,-3.2),(2.2,4,1.7))+H.g((7.9,-4,-2.5),(1.6,3,3))*.9+H.g((0,-14,-9.5),(1.6,3,1))*.4); c=mixc(c,np.clip(k,0,1),bl)
    # under-eye, sockets
    d,_=polydist(p,[(2.0,-.85),(3.0,-1.35),(4.2,-1.05)]); c=c*(1-under*np.exp(-(d/.45)**2)*H.front)[:,None]
    c=c*(1-.30*H.g((2.2,-12,1.1),(1.3,2.5,.6)))[:,None]
    if shadow: 
        d,_=polydist(p,H.eyeU+A(0,.35)); k=np.exp(-(d/.55)**2)*shadowa*H.front; c=mixc(c,k,srgb(shadow))
    c=c*(1-np.clip(H.dark,0,1)[:,None]*np.array([.45,.6,.62]))
    if stub: # shaven / stubble shadow
        k=polymask(p,[(0,-4.6),(1.5,-4.7),(3.6,-5.6),(5.6,-3.5),(7.2,-1.),(8,-4),(8,-14),(0,-16)],.7)*(N[:,1]<-1.5)*sstep(-15,-11.5,N[:,2]); c=mixc(c,k*stub*(.75+.25*noise(N,6.,4)),srgb(stubc))
    lm=H.lipmask(); r=np.full(len(N),rough)
    ld=np.exp(-((N[:,2]-H.slit)/.13)**2)*lm
    lc=srgb(lip) if lip else srgb(base)*np.array([.82,.52,.5]); c=mixc(c,lm*lipa,lc); c=c*(1-.55*ld)[:,None]; r=lerp(r,lipr if lipr else rough*.75,lm)
    inn=np.isin(H.vs,[7,8])&(N[:,1]>-12.6)&(H.ax<H.xc-.1); c[inn]=srgb('2a0808')
    if brow: k=polymask(p,brow,.22)*H.front*browa; c=mixc(c,k,srgb(browc))
    if liner:
        d,_=polydist(p,H.eyeU+A(0,.03)); k=np.exp(-(d/.13)**2)*liner*H.front; c=mixc(c,np.clip(k,0,1),srgb(linec)); d,_=polydist(p,H.eyeD); k=np.exp(-(d/.10)**2)*liner*.45*H.front; c=mixc(c,k,srgb(linec))
    nos=H.g((.95,-15.2,-4.1),(.42,1.,.3)); c=c*(1-.8*nos)[:,None]
    if extra: c=extra(H,c,mixc,r)
    m=pbr('skin',rough=rough,attr='col',rattr='rgh',sss=sss,sssc=.45,bump=.018,bscale=5.5,bdet=8,spec=.45)
    return mesh('head',H.Pp,H.f,m,attrs={'col':c,'rgh':r})
def lashes(H,pose,mat,L=.75,n=70,seed=5):
    rng=RNG(seed); t=rng.random(n)**.8; U=H.eyeU; idx=t*(len(U)-1); base=np.stack([np.interp(idx,range(len(U)),U[:,0]),np.interp(idx,range(len(U)),U[:,1])+.02],1); fr=np.flatnonzero((H.N[:,1]<-10.5)&(H.ax<6)&(np.abs(H.N[:,2])<2)); out=[]
    for sx in(1,-1):
        for i in range(n):
            j=fr[np.argmin((H.N[fr,0]*sx-base[i,0])**2+(H.N[fr,2]-base[i,1])**2+(H.N[fr,1]+13)*.02)]; r=H.P[j]; o=(base[i,0]-3.3)/1.5; d=A(sx*(o*.7),-.8,.28); d/=np.linalg.norm(d); l=L*(.55+.6*max(0,o))*(.7+.4*rng.random()); s=np.linspace(0,1,8)[:,None]; out.append(r+d*l*s+A(0,0,.42)*l*s**2)
    curves(pose(np.array(out)),.035,.004,mat,'lash')
def brows(H,pose,poly,mat,n=420,L=1.0,r=.032,up=.5,seed=4,lift=.05):
    rng=RNG(seed); i=H.anchors(poly,n,rng); K=7; s=np.linspace(0,1,K)[None,:,None]; P=H.P[i]; nn=H.nrm[i]; x=H.ax[i]; x0,x1=min(p[0] for p in poly),max(p[0] for p in poly); t=((x-x0)/(x1-x0))
    top=(H.N[i,2]-np.interp(x,[x0,x1],[poly[0][1],poly[-1][1]])); a=lerp(1.25,-.25,sstep(0,.45,t))*up/.5*.8
    d=np.stack([np.cos(a)*H.sg[i],np.sin(a)*0,np.sin(a)],1)+rng.normal(0,.13,(n,3)); d-=nn*(d*nn).sum(1)[:,None]; d/=np.linalg.norm(d,axis=1)[:,None]; l=L*(.6+.5*rng.random(n))
    Q=P[:,None]+d[:,None]*s*l[:,None,None]+nn[:,None]*(lift+.10*np.sin(s*np.pi)); curves(pose(Q),r,.006,mat,'brow')
def teeth(H,pose,z=0,w=1.,c='d8cdb8',gap=0,y=0):
    m=pbr('teeth',c,.3,coat=.5,emit=c,estr=.27); 
    def F(u,v): a=lerp(-1.5,1.5,u); s=np.clip(np.abs(np.sin((u*15+.5)*np.pi))*7,0,1)**.5; s=.78+.22*s; R=2.62*w; return np.stack([np.sin(a)*R,-11.2-y-np.cos(a)*2.2+(1-s)*.05,H.slit+.95+z-v*1.05*(.94+.06*s)],1)
    o=grid(F,161,8,m,'teeth',.2); me=o.data; co=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); me.vertices.foreach_set('co',pose(co.reshape(-1,3).astype(float)).astype(np.float32).ravel())
    return o
def rim(color,k=1.,k2=.6,keyc='ffd9b0',key=1.,fill=.12,c2=None,fillc='7080b0',keypos=(-55,-85,45),top=.0):
    T=(0,-4,-4); light(keypos,(0,-6,-3),330000*key,keyc,34); light((85,-60,0),T,330000*fill,fillc,70)
    light((37,90,26),T,430000*k,color,20,60); light((-52,82,22),T,430000*k2,c2 or color,20,60); 
    if top: light((0,40,95),T,500000*top,color,40)
# ================= PYM
def pym(mood):
    H=Head('female'); 
    bw=sstep(-13.5,-20,H.N[:,2]); H.P[:,0]*=1-.15*bw; H.P=H.P+(H.N*0+A(0,0,-1.2))*(sstep(-11,-17,H.N[:,2])*(H.ax/(H.ax+6)))[:,None]
    # tall thin severe: long narrow face, high cheekbones, hollow cheeks, aquiline nose, fine jaw
    H.eyesize(1.07); q=H.P; q[:,0]*=.93; q[:,2]=np.where(q[:,2]<0,q[:,2]*1.05,q[:,2])
    H.move((5.4,-10,-3.0),(1.6,3,1.2),(.32,-.25,.25)); H.move((4.6,-10.5,-6.3),(1.7,3.5,1.7),(-.75,.7,0)); H.move((0,-16,-1.3),(.8,3,1.2),(0,-.38,.0)); H.move((0,-16.5,-3.2),(.9,2,.8),(0,-.15,-.3)); H.move((1.3,-14.5,-3.6),(.7,2,.9),(-.22,0,.1))
    H.move((0,-14,-10),(1.6,3,1.1),(0,-.35,-.25)); H.move((5.8,-6,-8),(1.8,4,1.6),(-.25,0,.25)); H.move((0,-15,H.slit),(2.2,3,1.0),(0,.25,0)); H.move((2.8,-13,1.4),(1.7,2,.7),(0,.25,-.12))
    # age
    ag=1.
    H.fold([(1.95,-3.2),(2.7,-4.6),(3.1,-6.0)],.13*ag,.2,tint=.4); H.fold([(2.75,-7.3),(3.05,-8.3),(2.95,-9.2)],.12*ag,.2,tint=.35)
    H.fold([(1.9,-.95),(2.9,-1.55),(4.0,-1.35),(4.7,-.8)],.10*ag,.17,tint=.38); H.fold([(5.1,.1),(5.7,.35),(6.3,.75)],.05,.1,tint=.3); H.fold([(5.1,-.25),(5.7,-.35),(6.3,-.35)],.05,.1,tint=.3)
    H.fold([(5.0,-3.8),(4.7,-5.5),(4.2,-7.2)],.10,.4,tint=.22)
    for k in(4.0,4.9): H.fold([(0,k),(1.8,k+.12),(3.6,k-.15)],.04,.12,tint=.18)
    for x in(.6,1.5): H.fold([(x,-12.2),(x*1.3,-15),(x*1.1,-18)],.18,.35,tint=.2)
    E=dict(neutral=dict(lid=.30,lo=.08),amused=dict(lid=.26,lo=.20),stern=dict(lid=.24,lo=.22),grief=dict(lid=.52,lo=.12))[mood]
    ps={'neutral':(10,-1,0),'amused':(16,1,-6),'stern':(12,5,0),'grief':(4,10,5)}[mood]; gz={'neutral':(17,0),'amused':(12,1),'stern':(15,6),'grief':(-8,-16)}[mood]
    if mood=='neutral': H.brow(0,.1,.05); H.frown(.18)
    if mood=='amused': H.brow(.05,.15,.1); H.brow(.3,.8,.5,sd=1); H.smile(1.25,1,cheek=.7); H.smile(.55,-1)
    if mood=='stern': H.brow(-.5,-.25,.25,.4); H.frown(.55); H.move((0,-15,H.slit),(2.,3,.8),(0,.15,0))
    if mood=='grief': H.brow(.75,.1,-.35,.25); H.frown(.65); H.move((0,-15,H.slit-.6),(1.3,3,.6),(0,-.1,.15))
    H.lids(E['lid'],E['lo']); H.done(); pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N))
    bp=[(1.15,1.75),(2.4,2.35),(3.8,2.75),(5.2,2.0),(5.3,2.15),(3.8,3.05),(2.3,2.75),(1.05,2.3)]
    def ex(H,c,mix,r):
        k=H.g((4.6,-10.5,-6.),(1.6,4,1.6)); c=c*(1-.25*k)[:,None]
        for i,(x,y,z) in enumerate([(5.6,-9,1.2),(6.2,-7,-1.5),(4.5,-12,5.2),(5.4,-9,-5.2)]): c=c*(1-.18*np.exp(-(np.linalg.norm(H.N-A(x*(1 if i%2 else -1),y,z),axis=1)/.35)**2))[:,None]
        if mood=='grief': k=H.g((3.2,-13,-.9),(1.3,3,.7)); c=mix(c,k*.35,srgb('a04040')); 
        return c
    skin(H,'d3ab98',lip='b0060f',lipa=.97,lipr=.22,liner=.9,shadow='6a4a52',shadowa=.45,under=.3,brow=bp,browc='6b6460',browa=.45,extra=ex,rough=.5,blusha=.28)
    eyeball(H,pose,'6f93b4',gz,pupil=.2,irisr=.60); lashes(H,pose,hairmat('lash','0b0808',var=0),.62)
    sil=hairmat('silver','dfe5f0',.16,.24,.45,.4,'ffffff'); brows(H,pose,bp,hairmat('br','8d8a8c',var=.3),330,.8,.028)
    if mood=='grief':
        tm=pbr('tear','ffffff',.02,trans=1,coat=1,spec=.8); fr=np.flatnonzero(H.front&(H.N[:,0]>0)); L=[(2.9,-.75),(3.1,-1.9),(3.35,-3.0),(3.4,-4.1)]; pts=np.array([H.P[fr[np.argmin(((H.N[fr][:,[0,2]]-A(*q))**2).sum(1))]]+A(0,-.03,0) for q in smoothline(L,16)]); tube(pose(pts),np.r_[np.linspace(.05,.07,12),[.1,.13,.12,.04]],tm,12)
    # hair: swept up into a roll
    rng=RNG(1); sd=scalpmask(H,front=6.7,temple=5.2,side=.6,ear=1.5,back=-7.5,peak=.3)+.45*noise(H.N,.9,2)+.25*noise(H.N,2.5,3); idx=np.flatnonzero(sd>0); a=H.area()[idx]; g=rng.choice(idx,700,p=a/a.sum(),replace=False); S=Surf(H.P,H.nrm); G=A(0,7.6,8.6); R=H.P[g]
    fr=sstep(1,-8,R[:,1])*sstep(6.8,3.5,np.abs(R[:,0])); D=np.linalg.norm(R-G,axis=1); hv=.5+.5*noise(R*A(1,.5,.5),.55,5); sw=np.sin(R[:,0]*.9+1.2)
    def dr(p,i,t): 
        d=A(p[0]*-.03*(1+t*2),1.,0)*(.35+.65*fr[i])+(G-p)/D[i]*(1-fr[i]*.6); u=A(.55*fr[i],-.10*fr[i],1.)*np.exp(-t*4.5)*(.9+.4*fr[i]); return d+u+A(-.45*np.sin(t*5.5+.35*R[i,2])*fr[i],0,-.5*t*t)
    def ht(i,t,p): return .10+(1.0+2.5*np.exp(-((p[1]+4.5)/5.5)**2)*sstep(2,8,p[2])*sstep(8.5,3,abs(p[0]))+.5*sstep(-2,5,p[1]))*sstep(0,.30,t)*(.62+.45*hv[i])*(1-.55*sstep(.75,1,t))
    gd=flow(S,R,dr,lambda i:D[i]*1.12,ht,26); gd=smoothp(gd,5)
    n=38000; w=a*sstep(0,.9,sd[idx])**.7; r=rng.choice(idx,n,p=w/w.sum()); ch=kids(H.P[r],R,gd,rng,.05,.62,.22,.35,.05,lay=.06); curves(pose(ch),.026,.015,sil,'hair')
    bb=np.flatnonzero((sd>-.55)&(sd<.25)&(H.N[:,1]<0)); r=rng.choice(bb,2600); ch=kids(H.P[r],R,gd,rng,.05,.1,.5,.5,.5,lay=.1)[:,:14]; curves(pose(ch),.012,.003,sil,'baby')
    # french roll: swirling coil on the crown
    n=9000; th0=rng.random(n)*2*np.pi; rr=np.sqrt(rng.random(n)); K=22; s=np.linspace(0,1,K)[None]; ang=th0[:,None]+s*3.6; lat=(rng.random(n)*2-1)[:,None]*1.25+.25*np.sin(s*5+th0[:,None]); rad=(3.0+.25*np.sin(th0*3))[:,None]*(1-.10*s)*(.9+.1*rr[:,None]); C=A(0,8.6,7.6)
    P=np.stack([np.sin(lat)*rad*1.15*np.ones_like(s),np.cos(lat)*np.cos(ang)*rad,np.cos(lat)*np.sin(ang)*rad*.92],-1)+C; curves(pose(P+.08*noise(P,.8,3)[...,None]),.03,.02,sil,'roll')
    # flyaways
    fl=children(gd[::9],140,rng,.7,1.2,1.5,.3,.3); curves(pose(fl),.016,.004,sil,'fly')
    cap=pbr('cap','6d6f78',.6); m=sd>.5; f=H.f[m[H.f].all(1)]; mesh('cap',H.Pp+pose(H.nrm*.06+pose.piv)-pose(pose.piv),f,cap)
    # pearl/steel earring
    ear=pose(A(7.6,-4.9,-5.4)); sphere(ear,.42,pbr('pearl','e8e4dc',.18,coat=1,sss=.2)); 
    # nasal cannula
    tm=pbr('cann','c8dfe4',.18,trans=.35,coat=1,sss=.3); fr=np.flatnonzero((H.N[:,1]<-2)); 
    def on(x,z,l=.12): 
        q=fr[np.argmin((H.N[fr,0]-x)**2+(H.N[fr,2]-z)**2-.03*(-H.N[fr,1]))]; return H.P[q]+H.nrm[q]*l
    for sx in(1,-1):
        ln=[on(sx*.0,-4.75,.2),on(sx*1.0,-4.78,.2),on(sx*2.2,-4.2,.2),on(sx*3.6,-3.6,.18),on(sx*5.2,-2.5,.18),on(sx*6.4,-1.0,.18),A(sx*7.1,-5.2,.2),A(sx*7.7,-3.6,.6),A(sx*7.9,-2.2,-.8),A(sx*7.4,-2.4,-3.5),A(sx*6.7,-4.2,-7.6),A(sx*5.6,-6.2,-10.8),A(sx*4.6,-6.4,-14),A(sx*4.2,-6.,-19)]
        tube(pose(smoothline(ln,90)),.15,tm,14)
        p0=on(sx*.62,-4.6,.18); tube(pose(np.linspace(p0,p0+A(0,.25,.75),6)),.15,tm,12)
    # greatcoat
    navy=pbr('navy','10204a',.72,sheen=.5,sheenc='6f86c0',var=.25,vscale=.35,weave=5.,bump=.05,bscale=2.5); dk=pbr('navyL','0b1022',.6,sheen=.35,sheenc='5168a0',weave=5.); brass=pbr('brass','b98a3c',.28,1); gold=pbr('braid','a8813e',.4,.8,bump=.05,bscale=14)
    N=H.N; mk=(N[:,2]<-15.5-.25*np.maximum(0,-N[:,1]-4)); 
    o,co,f=garment(H,mk,lambda n:1.1+1.6*sstep(8,15,np.abs(n[:,0]))*sstep(-27,-18,n[:,2]),navy,80,.55,.10,4,.4); S2=Proj(co,f)
    collar(navy,R=(6.7,7.0),cy=-2.2,z0=-17.2,h=6.0,flare=1.7,gap=.62,tilt=2.2,thick=.55,folds=.15,sub=2)
    def piping(a0):
        a=np.linspace(.62,2*np.pi-.62,120); rr=1+1.7/6.7; return np.stack([np.sin(a)*6.7*rr,-2.2-np.cos(a)*7.0*rr,-17.2-2.2*np.cos(a)+6.05],1)
    tube(piping(0),.2,gold,8)
    for zz in(-1.1,-1.9): tube(piping(0)+A(0,-.02,zz)*1.0-A(0,0,0),.10,gold,8)
    # shirt + black tie
    sh=pbr('shirt','b9bcc4',.8,sheen=.3,weave=7.); collar(sh,R=(5.6,5.7),cy=-3.4,z0=-16.6,h=3.4,flare=.5,gap=.12,tilt=2.2,thick=.2,folds=.04)
    S2.patch(lambda u,v:(lerp(-3.6,3.6,u)*(1.05-.85*v),lerp(-17.6,-33,v)),16,24,sh,.35,.1,name='sf'); S2.patch(lambda u,v:(lerp(-1.,1.,u)*(.55+.7*v),lerp(-18.0,-34,v)),8,24,pbr('tie','08090c',.35,sheen=.5,weave=6),.75,.2)
    for sx in(1,-1): # lapels
        S2.patch(lambda u,v,sx=sx:(sx*lerp(lerp(3.9,.2,v),lerp(8.6+2.2*np.exp(-((v-.38)/.14)**2),1.2,v**1.3),u),lerp(-18.2,-37,v)+(1-v)*u*1.4),18,26,dk,.9,.4,2,'lapel',lf=lambda u,v:.75+.75*np.sin(u*np.pi*.9)*(1-v))
    for z,x in((-24.6,8.4),(-24.6,-8.4)): 
        p,n=S2.hit(x,z,.5); d=sphere(p,(1.15,.45,1.15),brass)
    # torn insignia: pale unfaded patch with ragged threads on the lapel/shoulder
    pat=pbr('patch','3d5486',.85,weave=5.); th=hairmat('thr','c9a860',var=.4); rg=RNG(8)
    c0=(11.4,-20.4); a=np.linspace(0,2*np.pi,26)
    S2.patch(lambda u,v:(c0[0]+v*1.75*(1+.16*np.sin(u*2*np.pi*5+1))*np.cos(u*2*np.pi),c0[1]+v*2.2*(1+.12*np.sin(u*2*np.pi*7))*np.sin(u*2*np.pi)),50,6,pat,.12,.05,0,'insig')
    T=[]; 
    for k in range(70):
        an=rg.random()*2*np.pi; p,n=S2.hit(c0[0]+1.75*np.cos(an),c0[1]+2.2*np.sin(an),.15); s=np.linspace(0,1,9)[:,None]; d=A(np.cos(an)*rg.normal(.6,.5),-.5,np.sin(an)*.4-rg.random()*.8); T.append(p+d*s*(.5+1.1*rg.random())+rg.normal(0,.12,(9,3))*s)
    curves(np.array(T),.035,.02,th,'threads')
    hl=light((-22,-46,70),(0,-3,9),210000,'e6eeff',16); hc=bpy.data.collections.new('hairlit'); [hc.objects.link(o) for o in bpy.context.scene.objects if o.name.split('.')[0] in('hair','roll','fly','cap','baby')]; hl.light_linking.receiver_collection=hc
    rim('4a8cff',1.15,.75,keyc='ffdcbc',key={'grief':.7}.get(mood,.95),fill=.10,c2='6aa6ff')
    camera(27,1.5,(1.2,-4,-4.0),45.5,focus=(3,-12,0),fstop=3.2); return 0
CH=dict(pym=pym)
