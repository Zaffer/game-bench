from humans import *
def mouthopen(H,o,smile=0): H.jaw(o)
# ================= TAM
def tam(mood):
    H=Head('female'); H.eyesize(1.12)
    body=sstep(-16,-24,H.N[:,2]); H.P[:,0]*=1-.02*body; H.move((9,1,-19),(4.5,5,3.5),(.3,0,1.1)); H.move((17,-1,-23),(4,6,5),(1.2,-.6,.5)); nk=sstep(-9,-12,H.N[:,2])*(1-body); H.P[:,0]*=1+.0*nk
    H.move((1.75,-14.3,-3.7),(.9,1.6,.9),(.42,-.05,.05)); H.move((0,-16.5,-3.0),(1.2,2,1),(0,.2,.1)); H.move((0,-14.5,H.slit),(2.6,3,1.5),(0,-.38,0)); H.scale((0,-14,H.slit),(3,3,1.7),(1.08,1,1.22))
    H.move((5.6,-6.5,-8),(1.9,4,1.8),(.12,-.1,.05)); H.move((0,-14,-10),(1.8,3,1.2),(.05,-.3,-.1)); H.move((5.2,-10,-2.9),(1.7,3,1.2),(.38,-.35,.15))
    o={'neutral':0,'grin':.75,'angry':.95,'hurt':.12}[mood]
    if mood=='neutral': H.brow(-.18,.0,.15,.15); H.lids(.14,.12); H.frown(.12)
    if mood=='grin': H.brow(.1,.35,.25); H.brow(0,.2,.15,sd=1); H.smile(1.15); H.smile(.25,1); H.lids(.04,.16)
    if mood=='angry': H.brow(-.85,-.45,.45,.55); H.frown(.35); H.lids(.02,.30); H.move((1.6,-14.6,-4.2),(.9,2,.9),(.22,0,.32)); H.fold([(2.0,-3.0),(2.9,-4.4),(3.5,-6.2)],.14,.24,tint=.45); H.move((1.5,-14,H.slit+.7),(1,3,.7),(0,0,.25))
    if mood=='hurt': H.brow(.72,.05,-.35,.3); H.frown(.55); H.lids(.18,.10); H.move((0,-15,H.slit-.7),(1.4,3,.6),(0,-.15,.2))
    if o: H.jaw(o)
    H.done(); ps={'neutral':(10,0,0),'grin':(15,-3,-7),'angry':(20,5,3),'hurt':(-2,7,5)}[mood]; gz={'neutral':(16,0),'grin':(12,2),'angry':(7,4),'hurt':(-14,-11)}[mood]
    pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N))
    bp=[(1.05,1.8),(2.4,2.3),(3.9,2.75),(5.5,2.1),(5.6,2.22),(3.9,3.12),(2.3,2.8),(1.0,2.4)]
    def ex(H,c,mix,r):
        q=np.stack([-H.N[:,1],H.N[:,2]],1); k=np.zeros(len(c)); 
        for L,w in(([(13.2,-2.6),(11.2,-3.9),(9.6,-4.6)],.42),([(12.6,-3.6),(10.8,-4.7)],.3)): d,t=polydist(q,L); k=np.maximum(k,np.exp(-(d/w)**2)*(H.N[:,0]>0)*(.7+.5*noise(H.N,3.,2)))
        k=np.maximum(k,np.clip(H.g((1.6,-14,5.0),(1.3,3,.5))*(H.N[:,0]<0)*(.6+.8*noise(H.N,2.2,8)),0,1)*.8); c=mix(c,np.clip(k,0,1)*.88,srgb('0c0a0a'))
        sp=np.clip(noise(H.N,3.4,31)-.72,0,1)*4*H.g((3.5,-13,-2),(2.5,4,1.5)); return c*(1-.35*np.clip(sp,0,1))[:,None]
    skin(H,'6e4430',blush='8a2f1a',blusha=.3,lip='7a2c26',lipa=.6,lipr=.32,liner=.9,under=.2,brow=bp,browc='0d0705',browa=.75,extra=ex,rough=.38,sss=.18)
    eyeball(H,pose,'5a2c12',gz,pupil=.24,irisr=.64,scl='e4d6c6'); blk=hairmat('blk','0d0a09',.3,var=.5); lashes(H,pose,blk,.72); brows(H,pose,bp,blk,520,.75,.03)
    if o>.3: teeth(H,pose,z=-.42 if mood=='grin' else -.28 if mood=='angry' else -.05,w=1.03,c='efe6d6'); 
    if mood=='angry': 
        t=teeth(H,pose,z=-1.58,w=.98,c='d8cfc0')
    if mood=='hurt': wet(H,pose,1)
    rng=RNG(3); sd=scalpmask(H,front=5.9,temple=5.2,side=1.4,ear=2.0,back=-7.5); S=Surf(H.P,H.nrm)
    # hairline fuzz + scalp darkness via cap
    cap=pbr('cap','0d0908',.8,bump=.2,bscale=5); m=sd>-.1; f=H.f[m[H.f].all(1)]; mesh('cap',pose(H.P+H.nrm*.12),f,cap)
    # scarf band
    yel=pbr('yel','e39a12',.72,sheen=.6,sheenc='ffd070',var=.12,vscale=.6,weave=5.); N=H.N; ph=np.degrees(np.arctan2(np.abs(N[:,0]),-(N[:,1]+3.))); lo=np.interp(ph,[0,60,90,130,180],[5.2,4.2,2.2,-3.2,-4.5]); hi=np.interp(ph,[0,60,90,130,180],[9.6,8.6,6.6,1.8,.4]); mk=(N[:,2]>lo)&(N[:,2]<hi)&(~np.isin(H.vs,[4,5])); tt=(N[:,2]-lo)/(hi-lo)
    f=H.f[mk[H.f].all(1)]; u,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,4); co=laplace(H.P[u],f,25,.6); n=vnormals(co,f); T=tt[u]; az=np.arctan2(N[u,0],-(N[u,1]+3)); fo=np.sin(T*17+2.2*np.sin(az*2.5+1)+noise(co,.35,2)*2.5); co=co+n*(.55+.16*fo*np.sin(T*np.pi)+.25*np.sin(T*np.pi))[:,None]; o_=mesh('scarf',pose(co),f,yel); mm=o_.modifiers.new('s','SOLIDIFY'); mm.thickness=.35; mm.offset=-1
    # knot, front-left, with two tails
    kc=A(7.6,2.6,.6); 
    for d,r in((A(0,0,0),(1.25,1.5,1.35)),): sphere(pose(kc),r,yel,fn=lambda co,q:co*(1+.13*np.sin(q[:,1]*7+q[:,2]*5))[:,None])
    for L,wd,sg in(([(0,0,0),(1.9,.2,-1.2),(3.6,.0,-5.2),(4.6,-.8,-11.5)],2.5,1),([(0,0,0),(.8,1.6,-2.2),(1.6,1.8,-7),(1.5,1.0,-14.5)],2.3,-1)):
        c=smoothline(A(*L),24)+kc; 
        def F(u,v,c=c,wd=wd,sg=sg): 
            p=np.stack([np.interp(u*(len(c)-1),range(len(c)),c[:,k]) for k in range(3)],1); w=wd*(.35+.8*np.sin(np.clip(u*1.2,0,1)*np.pi*.62))*(1-.55*sstep(.85,1,u)*np.abs(v-.5)*2); 
            return pose(p+np.stack([(v-.5)*w*1.25+.2*np.sin(v*9+u*5),(v-.5)*w*.55+.22*np.cos(v*9+u*5),(v-.5)*w*.35],1))
        grid(F,28,14,yel,'tail',.14,1)
    # locs
    idx=np.flatnonzero((N[:,2]>hi-.6)&(sd>0)); a=H.area()[idx]; pts=[]; cand=rng.choice(idx,2500,p=a/a.sum()); 
    for i in cand:
        if all(np.sum((H.P[i]-H.P[j])**2)>1.15**2 for j in pts): pts.append(i)
    paths=[];rad=[]; K=26; s=np.linspace(0,1,K)[:,None]
    for i in pts:
        r=H.P[i]; n=H.nrm[i]; out=A(r[0],r[1]+2.,0); out/=np.linalg.norm(out)+1e-6; fr=sstep(-3,-9,r[1]); L=5.2+2.8*rng.random()+1.6*(r[1]>0); j=rng.normal(0,.30,3); 
        side=np.sign(r[0]+.6*rng.normal())or 1; d1=n*.9+A(0,0,.75)+j; d2=out*.55+A(side*.5*fr,-.25*fr,0)+j*.8; 
        p=r+d1/np.linalg.norm(d1)*L*.62*(s-.42*s**2)*1.2+d2*L*.62*s**1.6+A(0,0,-1)*L*.95*s**2.1; p=p+.22*np.stack([noise(np.c_[s*3.2,s*0+i%97,s*0],1.,k) for k in range(3)],1)*s
        q=np.array([S.near(x) for x in p]); h=((p-q[:,0])*q[:,1]).sum(1); p=p+q[:,1]*np.maximum(0,(.75-h)*s[:,0]**.3)[:,None]; paths.append(pose(p)); rad.append((.47+.13*rng.random())*(1-.18*s[:,0]**2)*np.minimum(1,(1.02-s[:,0])*9)**.5)
    lm=pbr('loc','1a100c',.62,sheen=.7,sheenc='a06a48',var=.5,vscale=1.6,bump=.12,bscale=5.); 
    tubes(paths,rad,lm,14,'locs',prof=lambda t,a,i:1+.10*np.sin(a*2+t*42+i)+.09*np.sin(t*27+i*1.7)+.05*np.sin(a*5-t*60))
    P=np.array(paths); fz=[]; g=rng.integers(0,len(P),5200); k=rng.integers(1,K-2,5200); b=P[g,k]; T=P[g,k+1]-b; T/=np.linalg.norm(T,axis=1)[:,None]; d=rng.normal(0,1,(5200,3)); d-=T*(d*T).sum(1)[:,None]; d/=np.linalg.norm(d,axis=1)[:,None]; ss=np.linspace(0,1,6)[None,:,None]; curves(b[:,None]+d[:,None]*(.40+.24*ss)+T[:,None]*ss*.75*rng.random((5200,1,1)),.014,.004,hairmat('fz','2a1a12',var=.5),'fuzz')
    torus(pose(A(8.15,-4.6,-6.0)),.95,.11,pbr('gold','e8a93a',.18,1),(math.pi/2,0,1.2))
    # brass cuffs on some locs
    br=pbr('brass','d69a3c',.25,1)
    for i in rng.choice(len(P),7,replace=False): c=P[i][15]; e=P[i][17]; cyl(c,e,.62,br)
    # tank + vest
    tk=pbr('tank','2a2c30',.85,sheen=.3,weave=7.); nz=lambda n:np.interp(np.abs(n[:,0]),[0,4,7.5,9,10.5,13,14,33],[-24.5,-23.6,-19,-10,-10,-19,-26,-26])
    garment(H,(N[:,2]<nz(N))&(H.ax<14),.22,tk,12,.12,.3,2,.2)
    vs=pbr('vest','2c4a4c',.75,sheen=.35,sheenc='80b0a8',var=.3,vscale=.4,weave=4.,bump=.06,bscale=2.); vm=(N[:,2]<-14)&(H.ax<15.8)&(H.ax>np.interp(N[:,2],[-40,-28,-21,-15],[5.0,6.2,7.6,8.2])+4*(N[:,1]>1)*-3)
    o_,co,f=garment(H,vm,1.05,vs,60,.45,.12,6,.55); S2=Proj(co,f); web=pbr('web','1b1c1f',.6,weave=6.); 
    hv=pbr('hv','cfd6d8',.35,coat=.4)
    for sx in(1,-1):
        S2.patch(lambda u,v,sx=sx:(sx*lerp(9.2,12.2,u),lerp(-17.,-34,v)),8,24,web,.35,.25,1); S2.patch(lambda u,v,sx=sx:(sx*lerp(7.0,14.4,u),lerp(-19.6,-20.9,v)),20,5,hv,.55,.12)
        S2.patch(lambda u,v,sx=sx:(sx*lerp(7.4,14.2,u),lerp(-22.6,-31,v)),12,12,vs,1.0,.5)
    # torque driver + pencil light in the pocket
    p,n=S2.hit(11.8,-21.6,1.7); cyl(p+A(-.4,.2,-4),p+A(.2,0,1.5),.55,pbr('hnd','c0281c',.35,coat=.6)); cyl(p+A(.2,0,1.5),p+A(.75,0,6.0),.2,pbr('stl','aab0b8',.25,1)); 
    p,n=S2.hit(9.0,-21.6,1.7); cyl(p+A(0,.2,-4),p+A(-.1,0,2.4),.42,pbr('hnd2','1c1d20',.4,coat=.3)); sphere(p+A(-.1,0,2.6),.36,emissive('led','bfe8ff',5))
    # chain tag
    rim('ff7a1e',1.25,.8,keyc='ffeedd',key=1.35,fill=.2,fillc='4a7a9a',c2='ff9a3c'); camera(27,1.5,(1.4,-3,-2.6),46.5,focus=(3,-12,0),fstop=3.5); return .15
def wet(H,pose,sd,a=1.):
    tm=pbr('tear','ffffff',.02,trans=1,coat=1,spec=.8); fr=np.flatnonzero(H.front&(H.N[:,0]*sd>0))
    for L,r in(([(2.0,-.42),(2.6,-.55),(3.2,-.62),(3.9,-.5),(4.4,-.3)],.07),): 
        pts=np.array([H.P[fr[np.argmin(((np.abs(H.N[fr][:,[0]])-q[0])**2+(H.N[fr][:,[2]]-q[1])**2)[:,0])]]+A(0,-.02,0) for q in smoothline(L,16)]); tube(pose(pts),r,tm,10)
# ================= QUILL
def quill(mood):
    H=Head('female'); H.eyesize(1.16); H.P[:,0]*=.97; H.P[:,0]*=1-.12*sstep(-13.5,-20,H.N[:,2])
    H.move((5.3,-10,-2.7),(1.6,3,1.1),(.42,-.35,.2)); H.move((4.6,-10.5,-6.2),(1.7,3.5,1.7),(-.5,.45,0)); H.move((0,-14,-10),(1.4,3,1.1),(-.1,-.25,-.1)); H.move((5.8,-6,-8),(1.8,4,1.6),(-.1,0,.35)); H.move((0,-16.5,-3.0),(.9,2,.9),(0,-.05,.12)); H.move((1.3,-14.5,-3.6),(.7,2,.9),(-.2,0,.05)); H.scale((0,-14,H.slit),(2.6,3,1.5),(.96,1,1.14)); H.move((0,-14.5,H.slit),(2.2,3,1.3),(0,-.2,0)); H.move((0,0,10),(6,6,4),(0,0,.4)); nk=sstep(-10,-14,H.N[:,2])*sstep(-23,-18,H.N[:,2]); H.P[:,0]*=1-.05*nk
    if mood=='neutral': H.brow(-.1,0,.1); H.lids(.42,.04)
    if mood=='smirk': H.brow(-.1,-.05,.05); H.brow(.15,.7,.5,sd=1); H.lids(.34,.10); H.smile(1.05,1,cheek=.7); H.smile(.12,-1)
    if mood=='solemn': H.brow(.35,.0,-.2,.1); H.lids(.93,.06); H.frown(.18)
    H.done(); ps={'neutral':(12,-3,0),'smirk':(20,2,-8),'solemn':(4,11,3)}[mood]; gz={'neutral':(14,0),'smirk':(7,2),'solemn':(0,-15)}[mood]; pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N))
    bp=[(1.1,1.75),(2.5,2.25),(3.9,2.75),(5.5,2.15),(5.6,2.28),(3.9,3.12),(2.4,2.72),(1.05,2.32)]
    rg=RNG(12); strokes=[]
    for row in range(5):
        z=-11.2-row*1.35; y=9.2-row*.35
        while y>1.0-row*.2: 
            h=.42+.28*rg.random(); strokes.append([(y,z-h),(y-.12*rg.random(),z+h*.8)]); 
            if rg.random()<.22: strokes.append([(y+.55,z-.1),(y-.35,z+.12)])
            y-=.42+.5*rg.random()
    def ex(H,c,mix,r):
        N=H.N; sh=scalpmask(H,front=6.8,temple=5.3,side=.2,ear=1.5,back=-8); k=sstep(-.3,.8,sh)*(.42+.13*noise(N,7.,3)); c=mix(c,k,srgb('5b5560'))
        q=np.stack([-N[:,1],N[:,2]],1); L=N[:,0]>2.; ink=np.zeros(len(c)); add=lambda d,w:np.maximum(ink,(1-sstep(w-.05,w+.05,d))*L)
        C=A(8.6,3.4)
        rr=np.hypot(q[:,0]-C[0],q[:,1]-C[1]); a=np.arctan2(q[:,1]-C[1],q[:,0]-C[0])
        ink=add(np.abs(rr-1.75),.11); ink=np.maximum(ink,(1-sstep(.08,.16,np.abs(rr-1.28)))*L*(np.sin(a*9)>-.2)); ink=add(rr,.55); 
        for an in np.linspace(0,2*np.pi,16,endpoint=False): d,_=polydist(q,[C+2.05*A(np.cos(an),np.sin(an)),C+(2.55+.5*(an==0 or abs(an-np.pi)<.1))*A(np.cos(an),np.sin(an))]); ink=add(d,.07)
        d,_=polydist(q,[(8.6,6.2),(8.6,9.8)]); ink=add(d,.12); d,_=polydist(q,[(7.8,8.6),(9.4,8.6)]); ink=add(d,.10)
        d,_=polydist(q,[(8.6,.7),(8.6,-2.2)]); ink=add(d,.1)
        for z in(-2.9,-3.6,-4.3): ink=add(np.hypot(q[:,0]-8.6,q[:,1]-z),.17)
        for s_ in strokes: d,_=polydist(q,s_); ink=add(d,.095)
        fr=(N[:,1]<-11); d=np.abs(N[:,0]); chin=(1-sstep(.13,.23,d))*fr*(N[:,2]<H.lipL[3][1]-.1)*(N[:,2]>-11.2); ink=np.maximum(ink,chin)
        for x in(.75,): ink=np.maximum(ink,(1-sstep(.10,.2,np.hypot(H.ax-x,N[:,2]+8.95)))*fr)
        c=mix(c,ink*.94,srgb('0a0a10')); return c
    skin(H,'e3c9be',blush='c06a70',blusha=.22,lip='5e1e34',lipa=.85,lipr=.3,liner=1.0,shadow='2a1a2e',shadowa=.6,under=.35,brow=bp,browc='1c1618',browa=.6,extra=ex,rough=.42)
    eyeball(H,pose,'7a8f7c',gz,pupil=.2,irisr=.62); blk=hairmat('blk','0c0a0c',var=.4); lashes(H,pose,blk,.85); brows(H,pose,bp,blk,430,.75,.026)
    # shaved stubble
    rng=RNG(2); sd=scalpmask(H,front=6.8,temple=5.3,side=.2,ear=1.5,back=-8)+.4*noise(H.N,1.5,3); idx=np.flatnonzero(sd>0); a=H.area()[idx]*sstep(0,.8,sd[idx]); i=rng.choice(idx,30000,p=a/a.sum()); s=np.linspace(0,1,3)[None,:,None]; d=H.nrm[i]+A(0,.6,-.1)+rng.normal(0,.2,(len(i),3)); curves(pose(H.P[i][:,None]+d[:,None]*s*.16),.012,.006,hairmat('stb','2a2428',var=.3),'stub')
    # small silver ear cuffs
    sv=pbr('sv','c8ccd4',.2,1); 
    for y,z in((-2.9,-1.0),(-2.55,-1.9),(-2.6,-2.8)): torus(pose(A(8.6,y,z)),.36,.09,sv,(0,1.5,.3))
    # black wrap collar - crossed bands
    bk=pbr('wrap','101014',.88,sheen=.55,sheenc='7a6a9a',weave=4.5,bump=.06,bscale=2.); bk2=pbr('wrap2','1b1920',.85,sheen=.55,sheenc='7a6a9a',weave=4.5)
    N=H.N; mk=N[:,2]<-14.8-.35*np.maximum(0,-N[:,1]-3); garment(H,mk,.9,bk,70,.75,.13,9,.35)
    for k,(z0,h,ex_,tl,ph,mt) in enumerate([(-20.8,3.6,3.4,2.6,0.,bk),(-19.6,3.4,2.6,2.2,.9,bk2),(-18.6,3.2,1.6,1.7,-.7,bk),(-17.5,2.9,.7,1.2,.5,bk2)]):
        def F(u,v,k=k,z0=z0,h=h,ex_=ex_,tl=tl,ph=ph):
            a=u*2*np.pi+np.pi; R=A(6.0+ex_,6.2+ex_); bul=.75*np.sin(np.clip(v,0,1)*np.pi)**.7; rr=1+(bul-.55*v)/6; x=np.sin(a)*R[0]*rr; y=-2.6-np.cos(a)*R[1]*rr; z=z0-tl*np.cos(a)+1.0*np.sin(a+ph)*(1 if k%2 else -1)+v*h*(1+.12*np.sin(a*2+k)); f=.22*np.sin(v*11+2*np.sin(a*1.5+k*2)+noise(np.stack([a*1.4,v*1.3,0*a+k],1),1.,3)*2.4); n=np.stack([np.sin(a),-np.cos(a),0*a],1); return np.stack([x,y,z],1)+n*f[:,None]
        grid(F,140,26,mt,'wrap',.25,1)
    rim('8a3cff',1.2,.8,keyc='ffe0cc',key=.95,fill=.12,c2='b06aff'); camera(27,1.5,(.9,-4,-5.0),42.5,focus=(3,-12,0),fstop=3.2); return .05
# ================= TUTT
def tutt(mood):
    H=Head('male'); H.eyesize(1.12); H.move((5.8,-6,-9.2),(2.1,4,1.8),(.35,-.1,-.15)); H.move((0,-14,-10.6),(2.0,3,1.3),(.35,-.5,-.15)); H.move((0,-15.5,-10.4),(.35,2,.7),(0,.28,0)); H.move((5.3,-10,-3),(1.7,3,1.2),(.25,-.3,.2)); H.move((4.8,-10.5,-6.6),(1.6,3,1.6),(-.4,.35,0)); H.move((1.6,-14.5,-4.0),(.8,2,.9),(-.3,0,.1)); H.move((0,-16.5,-3.4),(.9,2,.9),(0,.05,.18)); H.move((0,-14.8,1.7),(4,3,1.),(0,-.18,-.1))
    if mood=='neutral': H.brow(.05,.15,.15); H.brow(0,.2,.15,sd=1); H.lids(.16,.16); H.smile(.32,1); H.smile(.12,-1)
    if mood=='charm': H.brow(-.05,.0,.05); H.brow(.2,.85,.6,sd=1); H.lids(.14,.12); H.smile(1.1,cheek=.7); H.smile(.45,1); H.jaw(.55)
    if mood=='worried': H.brow(.85,.2,-.3,.25); H.lids(-.16,.0); H.frown(.55); H.jaw(.35)
    H.done(); ps={'neutral':(14,-3,-4),'charm':(22,4,-9),'worried':(6,-1,5)}[mood]; gz={'neutral':(12,0),'charm':(5,3),'worried':(26,-2)}[mood]; pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N))
    bp=[(.95,1.35),(2.4,1.85),(3.9,2.3),(5.6,1.5),(5.7,1.72),(4.0,2.95),(2.3,2.6),(.9,2.25)]
    skin(H,'b57c56',blush='a03c22',blusha=.38,lip='a8584a',lipa=.6,lipr=.34,liner=.75,under=.16,stub=.34,stubc='2c1c16',brow=bp,browc='120a08',browa=.8,rough=.4,sss=.22)
    eyeball(H,pose,'4f7a3a',gz,pupil=.21,irisr=.62,scl='e8ddd0'); blk=hairmat('blk','0b0807',.18,.25,.5,.5); lashes(H,pose,blk,.62); brows(H,pose,bp,blk,760,.95,.034,up=.55)
    if mood=='charm': teeth(H,pose,z=-.34,w=1.1,c='f6f0e4')
    if mood=='worried': 
        teeth(H,pose,z=-.2,w=1.05,c='e0d6c6')
        dr=pbr('sweat','e8f4ff',.05,coat=1,emit='bfe0ff',estr=.25); 
        for x,z in((6.0,3.8),(5.0,5.4),(6.6,.2)): 
            j=np.argmin((H.N[:,0]-x)**2+(H.N[:,2]-z)**2+(H.N[:,1]>-3)*99); sphere(pose(H.P[j]+H.nrm[j]*.08),(.17,.17,.32),dr)
    rng=RNG(5); S=Surf(H.P,H.nrm)
    # moustache
    mp=[(.10,-5.15),(1.2,-5.0),(2.2,-5.6),(3.4,-6.5),(3.5,-6.85),(2.4,-6.25),(1.0,-5.8),(.10,-5.75)]; n=2300; i=H.anchors(mp,n,rng); x=H.ax[i]; t=np.clip(x/3.6,0,1); s=np.linspace(0,1,9)[None,:,None]
    d=np.stack([H.sg[i]*(.15+.95*np.minimum(1,t*3.2)),0*t-.25+.2*t,-.62+.25*t],1)+rng.normal(0,.10,(n,3)); nn=H.nrm[i]; d-=nn*(d*nn).sum(1)[:,None]*.85; d/=np.linalg.norm(d,axis=1)[:,None]; l=(1.1+.7*rng.random(n))*(1-.25*(t>.8)); P=H.P[i][:,None]+d[:,None]*s*l[:,None,None]+nn[:,None]*(.32*np.sin(s*2.2)+.05)+np.stack([H.sg[i]*0,0*t,t*.75],1)[:,None]*s**2.5; curves(pose(P),.034,.008,blk,'tache')
    # slick hair: side part on +x, combed back with a wave, one rebellious curl
    sd=scalpmask(H,front=6.5,temple=5.4,side=-.8,ear=1.8,back=-9,peak=.35)+.3*noise(H.N,1.1,2); idx=np.flatnonzero(sd>0); a=H.area()[idx]; g=rng.choice(idx,800,p=a/a.sum(),replace=False); R=H.P[g]; px=2.6
    top=sstep(1.,6.5,R[:,2])*sstep(5,-7,R[:,1]); clump=noise(R*np.array([1,.3,.3]),.8,4)
    def dr(p,i,t):
        r=R[i]; sgn=-1 if r[0]<px else 1; tp=top[i]; back=A(sgn*.5*tp*(1-t),1.0,.55*tp*(1-t)-.55*(1-tp)-.55*t); 
        return back+A(.35*math.sin(t*5+r[0]*.6)*tp,0,0)
    gd=flow(S,R,dr,lambda i:lerp(7.5,13.5,top[i]),lambda i,t:.10+(1.75*top[i]+.28)*np.sin(min(1,t*1.25+.03)*np.pi*.62)**.8*(1+.18*clump[i]),24); gd=smoothp(gd,3)
    n=36000; w=a*sstep(0,.8,sd[idx]); r=rng.choice(idx,n,p=w/w.sum()); ch=kids(H.P[r],R,gd,rng,.03,.75,.14,.4,.08,lay=.05); curves(pose(ch),.028,.014,blk,'hair')
    cap=pbr('cap','0a0706',.6); m=sd>.3; f=H.f[m[H.f].all(1)]; mesh('cap',pose(H.P+H.nrm*.07),f,cap)
    bb=np.flatnonzero((sd>-.3)&(sd<.2)&(H.N[:,1]<0)); r=rng.choice(bb,800); ch=kids(H.P[r],R,gd,rng,.05,.1,.3,.5,.5,lay=.08)[:,:12]; curves(pose(ch),.015,.004,blk,'baby')
    # gold hoop, chain
    gold=pbr('gold','e8a93a',.18,1); torus(pose(A(8.35,-4.4,-5.95)),.85,.15,gold,(math.pi/2,0,1.2))
    N=H.N; body=pbr('x','000000'); f=H.f[(N[H.f][:,:,2]<-10).all(1)]; PB=Proj(H.Pp,f)
    ln=smoothline([(-7.2,-17.6),(-5.2,-23),(-2.2,-27.6),(0,-29.),(2.2,-27.6),(5.2,-23),(7.2,-17.6)],90); ps_=np.array([PB.hit(x,z,.16)[0] for x,z in ln]); tubes([ps_],[np.full(90,.16)],gold,8,prof=lambda t,a,i:1+.45*np.sin(t*330)); p,n=PB.hit(0,-29.6,.3); cyl(p+A(0,.1,0),p+A(0,-.15,0),1.05,gold)
    # chest hair: restrained
    ci=np.flatnonzero((N[:,2]<-22)&(N[:,2]>-40)&(H.ax<5.5)&(N[:,1]<-4)); w=np.exp(-(N[ci,0]/2.6)**2)*sstep(-21.5,-29,N[ci,2]); i=rng.choice(ci,700,p=w/w.sum()); s=np.linspace(0,1,8)[None,:,None]; d=np.stack([-N[i,0]*.12+rng.normal(0,.5,700),0*i-.35,-.3+rng.normal(0,.5,700)],1); P=H.Pp[i][:,None]+d[:,None]*s*.95+H.nrm[i][:,None]*.12*np.sin(s*3); curves(P+.12*s*np.stack([np.sin(s*6+k) [...,0] for k in range(3)],-1),.016,.004,blk,'chest')
    # brocade gown
    def damask(n):
        x=(n[:,0]+.35*n[:,1])*.34; z=n[:,2]*.26+.04*np.sin(n[:,0]*.7); lat=np.abs(np.cos(np.pi*x)+np.cos(np.pi*z)); ln=1-sstep(.07,.15,lat)
        u1=np.mod(x+z,2)-1; ux=np.mod(x+1,2)-1; uz=np.mod(z+1,2)-1; far=np.hypot(ux,uz)>.75; ux=np.where(far,np.mod(x,2)-1,ux); uz=np.where(far,np.mod(z,2)-1,uz); r=np.hypot(ux,uz); th=np.arctan2(uz,ux); fl=(1-sstep(-.02,.03,r-(.27+.17*np.cos(4*th))))*sstep(.05,.09,np.abs(r-.15)); k=np.clip(np.maximum(ln,fl),0,1)
        return {'col':srgb('04452c')[None]*(1-k[:,None])+srgb('c9922e')[None]*k[:,None]*.9,'rgh':lerp(.42,.26,k)}
    em=pbr('broc','04452c',.45,attr='col',rattr='rgh',sheen=.5,sheenc='30e09a',coat=.15,bump=.03,bscale=6); nodes=em.node_tree.nodes; 
    op=lambda z:np.interp(z,[-42,-30,-22,-16],[1.6,5.2,8.0,8.8]); mk=(N[:,2]<-14.5)&(H.ax>op(N[:,2])*(N[:,1]<0))&((N[:,1]<2)|(N[:,2]<-16)); o,co,f=garment(H,mk,1.15,em,70,.85,.10,3,.4,attrs=damask); S2=Proj(co,f)
    sat=pbr('satin','073a2a',.42,sheen=.8,sheenc='40c090',coat=.05,var=.2,vscale=.5)
    # shawl collar: swept band from nape down the opening
    for sx in(1,-1):
        L=[(1.0,5.6,-13.0),(5.4,4.0,-13.2),(8.1,-.4,-14.2),(8.4,-4.6,-17.2),(7.7,-7.9,-21.5),(6.2,-9.9,-27),(3.6,-11.2,-33),(.8,-11.8,-40)]; c=smoothline(A(*L)*A(sx,1,1),60); wd=np.interp(np.linspace(0,1,60),[0,.25,.5,.75,1],[3.2,3.8,5.2,5.6,4.2])
        def F(u,v,c=c,sx=sx,wd=wd):
            i=u*59; p=np.stack([np.interp(i,range(60),c[:,k]) for k in range(3)],1); w=np.interp(i,range(60),wd); o_=np.stack([sx*np.interp(u,[0,.25,.5,1],[.1,.75,.95,.95]),np.interp(u,[0,.25,.5,1],[1,.5,-.05,.25]),np.interp(u,[0,.25,.5,1],[-.6,-.45,-.05,.12])],1); o_/=np.linalg.norm(o_,axis=1)[:,None]; roll=np.sin(v*np.pi*.9)*.38-.25*np.exp(-((v-.80)/.06)**2); fr=np.stack([sx*.15+0*u,-.8+0*u,.55+0*u],1); return p+o_*(w*(v-.12))[:,None]+fr*(roll+.55)[:,None]+.14*np.stack([noise(np.stack([u*9,v*2,0*u],1),1,k) for k in range(3)],1)
        grid(F,60,16,sat,'shawl',.5,2)
        e=F(np.linspace(0,1,120),np.ones(120)*1.0); tube(e,.17,gold,8)
    rim('ff2aa0',1.25,.8,keyc='ffdcae',key=1.05,fill=.14,c2='ff5ad0'); camera(27,1.5,(1.2,-4,-4.6),46.5,focus=(3,-12,0),fstop=3.2); return .08
# ================= WICK
def wick(mood):
    H=Head('male'); H.eyesize(1.10); H.move((4.9,-10.5,-6.4),(1.9,3.5,1.9),(-1.0,.85,0)); H.move((5.4,-10,-2.8),(1.5,3,1.1),(.35,-.3,.25)); H.move((5.8,-6,-8.8),(1.9,4,1.6),(-.05,0,.1)); H.move((0,-14,-10.4),(1.5,3,1.2),(-.1,-.35,-.35)); H.move((0,-16.5,-1.6),(.8,3,1),(.05,-.3,0)); H.move((5.6,-10,1.6),(1.4,2,1.6),(-.3,.3,0)); H.move((3.2,-12.8,1.3),(1.6,1.6,.8),(0,.25,-.1)); H.P[:,2]=np.where(H.N[:,2]<0,H.P[:,2]*1.03,H.P[:,2])
    H.fold([(1.95,-3.4),(2.8,-5.0),(3.4,-6.8)],.10,.22,tint=.35); H.fold([(1.9,-1.1),(3.0,-1.75),(4.3,-1.3)],.10,.18,tint=.4); H.fold([(5.0,.0),(5.8,.2),(6.4,.5)],.05,.1,tint=.25); H.fold([(5.2,-3.8),(4.8,-5.8),(4.2,-7.6)],.12,.45,tint=.25)
    if mood=='neutral': H.brow(.15,0,-.1,.1); H.lids(.16,.08); H.jaw(.12)
    if mood=='pain': H.brow(-.35,-.5,-.05,.6); H.lids(.60,.36); H.frown(.3); H.smile(.5,cheek=1.3); H.jaw(.85); H.move((1.6,-14.6,-4.2),(.9,2,.9),(.2,0,.35))
    if mood=='peace': H.brow(.25,.15,.0); H.lids(.36,.06); H.smile(.72,cheek=.7); H.smile(.2,1)
    H.done(); ps={'neutral':(10,2,2),'pain':(2,-9,9),'peace':(16,3,-5)}[mood]; gz={'neutral':(17,-1),'pain':(4,-4),'peace':(10,0)}[mood]; pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N)); bp=[(1.0,1.25),(2.4,1.7),(3.9,2.15),(5.5,1.35),(5.6,1.55),(4.0,2.7),(2.3,2.35),(.95,2.05)]
    skin(H,'c98f74',blush='a8402a',blusha=.4,lip='a05a50',lipa=.55,under=.42,stub=.42,stubc='7a3416',brow=bp,browc='5a2510',browa=.6,rough=.5)
    eyeball(H,pose,'6f9a8c',gz,pupil=.18,irisr=.6); red=hairmat('red','8a3512',.3,.3,.4,tint2='c86428'); lashes(H,pose,hairmat('l','2a120a'),.5); brows(H,pose,bp,red,560,.85,.03)
    if mood=='pain': teeth(H,pose,z=-.32,w=1.05,c='e0d6c4'); teeth(H,pose,z=-1.5,w=1.0,c='c8beac')
    rng=RNG(7); S=Surf(H.P,H.nrm); bdp=[(0,-4.7),(1.4,-4.8),(3.2,-5.6),(5.0,-4.8),(6.6,-1.5),(7.6,-1.),(7.6,-11),(0,-13)]; m=inpoly(H.xz,bdp)&(H.N[:,1]<-2.5)&(H.lipmask(.2)<.05)&(~np.isin(H.vs,[4,5]))&(H.N[:,2]>-12.8)&~(np.isin(H.vs,[7,8])&(H.N[:,1]>-12.8)); idx=np.flatnonzero(m); a=H.area()[idx]; i=rng.choice(idx,9000,p=a/a.sum()); s=np.linspace(0,1,4)[None,:,None]; d=H.nrm[i]*.6+A(0,.1,-.8)+rng.normal(0,.35,(9000,3)); curves(pose(H.P[i][:,None]+d[:,None]*s*(.20+.25*rng.random((9000,1,1)))),.017,.006,red,'stub')
    sd=scalpmask(H,front=6.7,temple=4.9,side=-.5,ear=1.8,back=-9,peak=.0)+.45*noise(H.N,1.0,2); idx=np.flatnonzero(sd>0); a=H.area()[idx]; g=rng.choice(idx,520,p=a/a.sum(),replace=False); R=H.P[g]; top=sstep(2,8,R[:,2]); jit=rng.normal(0,.55,(len(g),3))
    def dr(p,i,t): r=R[i]; return A(.35*np.sign(r[0])*(1-top[i])-.55*top[i]*(1-t),-.75*top[i]+.6*(1-top[i]),.6*top[i]*(1-t)-1.0*t-.5*(1-top[i]))+jit[i]
    gd=flow(S,R,dr,lambda i:lerp(2.2,5.6,top[i])*(.75+.5*(i%7)/7),lambda i,t:.1+(1.9*top[i]+.35)*np.sin(min(1,t*1.1+.05)*np.pi*.6)+jit[i,0]*.4*t,18,.85); n=26000; w=a*sstep(0,.9,sd[idx]); r=rng.choice(idx,n,p=w/w.sum()); ch=kids(H.P[r],R,gd,rng,.05,.72,.35,.5,.25,lay=.08); curves(pose(ch),.026,.008,red,'hair'); cap=pbr('cap','3a180a',.8); m=sd>.4; f=H.f[m[H.f].all(1)]; mesh('cap',pose(H.P+H.nrm*.05),f,cap)
    # burnt flight jacket
    N=H.N
    def burn(n): k=sstep(-.1,.45,fbm(n,.16,4,21)+.25*sstep(0,14,n[:,0])); e=np.exp(-((k-.5)/.16)**2); return {'col':(srgb('4a3520')[None]*(1-k[:,None])+srgb('0a0807')[None]*k[:,None])*(1+.3*noise(n,.8,4))[:,None]+srgb('3a1404')[None]*e[:,None]}
    jk=pbr('jacket','4a3520',.55,attr='col',bump=.10,bscale=1.6,coat=.12,sheen=.2); mk=(N[:,2]<-15.5)&(H.ax>np.interp(N[:,2],[-42,-24,-16],[.6,2.6,6.0])*(N[:,1]<-2)); o,co,f=garment(H,mk,1.7,jk,70,1.1,.12,13,.6,attrs=burn); S2=Proj(co,f)
    ts=pbr('tee','6a6660',.9,sheen=.3,weave=7); garment(H,N[:,2]<-17.2-.45*np.maximum(0,-N[:,1]-3),.25,ts,20,.2,.25,3,.2)
    fur=hairmat('fur','a88a62',.5,.6,.4); fc=pbr('furb','6a5238',.95)
    fur_col=collar(fc,R=(7.6,7.8),cy=-1.8,z0=-18.5,h=5.4,flare=3.0,gap=.55,tilt=3.6,thick=1.2,folds=.35); me=fur_col.data; co_=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co_); co_=co_.reshape(-1,3); q=rng.integers(0,len(co_),16000); b=co_[q]+rng.normal(0,.35,(16000,3)); nn=b-A(0,-1.8,-17); nn[:,2]*=.6; nn/=np.linalg.norm(nn,axis=1)[:,None]; sg=np.where(rng.random(16000)<.55,1,-.8)[:,None]; d=nn*sg+rng.normal(0,.6,(16000,3)); s=np.linspace(0,1,6)[None,:,None]; curves(b[:,None]+d[:,None]*s*.95-A(0,0,.35)*s**2,.03,.008,fur,'fur')
    st=pbr('zip','8a8c90',.3,1); 
    for sx in(1,-1): S2.patch(lambda u,v,sx=sx:(sx*(np.interp(lerp(-20,-38,v),[-42,-24,-16],[.6,2.6,6.0])+lerp(.1,.7,u)),lerp(-20,-38,v)),4,40,st,.45,.2,0)
    S2.patch(lambda u,v:(lerp(8.6,14.0,u),lerp(-23.6,-25.6,v)),10,6,pbr('tag','c9a24a',.7,weave=5),.35,.12); S2.patch(lambda u,v:(lerp(9.3,13.3,u),lerp(-24.25,-24.95,v)),10,4,pbr('tag2','1a1410',.7),.5,.05)
    rim('ff9a20',1.35,1.0,keyc='ffc890',key=.85,fill=.16,c2='ff6a10',fillc='5a7a90'); camera(27,1.5,(1.2,-4,-4.4),45,focus=(3,-12,0),fstop=3.5); return .05
# ================= DOBBS
def dobbs(mood):
    H=Head('male'); H.eyesize(1.30,2.8); q=H.P; q[:,2]=np.where(H.N[:,2]<0,q[:,2]*.93,q[:,2]); H.slit_=H.slit
    H.move((4.8,-10,-5.2),(2.6,4,2.4),(1.0,-.65,0)); H.move((5.8,-6,-8.4),(2.2,4,2.0),(.25,.0,.5)); H.move((0,-13.5,-10),(2.2,3,1.5),(.35,.15,.45)); H.move((0,-16,-1.5),(.9,3,1.3),(0,.75,0)); H.move((0,-16.5,-3.3),(1.2,2,1),(0,.35,.45)); H.move((1.6,-14.5,-4),(.9,2,.9),(-.2,0,.2)); H.move((0,-13.8,2.0),(4,2.5,1.1),(0,.45,.2)); H.move((5.8,-8.5,-12),(3,5,3),(.2,0,0))
    ear=sstep(6.4,7.6,H.ax)*np.isin(H.vs,[4,5])*1.; ear=sstep(6.3,8.3,H.ax)*(H.N[:,1]>-6.6)*(H.N[:,1]<0)*(H.N[:,2]>-5.6)*(H.N[:,2]<1.4)*np.isin(H.vs,[4,5]); C=np.stack([7.0*H.sg,np.full(len(ear),-5.4),np.full(len(ear),-2.2)],1); H.P=H.P+((H.P-C)*.42+np.stack([H.sg*1.0,0*ear-.55,0*ear],1))*ear[:,None]
    if mood=='neutral': H.brow(.45,.35,.0); H.brow(.0,.35,.3,sd=1); H.lids(-.10,-.02); H.jaw(.22); H.frown(.1)
    if mood=='scared': H.brow(1.0,.5,-.15,.25); H.lids(-.34,-.12); H.frown(.55); H.jaw(.75); H.move((H.xc,-13,H.slit),(1.6,3,1.6),(.25,0,-.1))
    if mood=='smile': H.brow(.4,.6,.35); H.lids(-.06,.14); H.smile(1.35,cheek=.7); H.jaw(.5)
    H.done(); ps={'neutral':(16,0,-7),'scared':(4,3,4),'smile':(19,-2,-6)}[mood]; gz={'neutral':(10,2),'scared':(20,2),'smile':(8,1)}[mood]; pose=Pose(*ps); H.Pp=pose(H.P,Pose.weight(H.N)); bp=[(1.2,1.7),(2.5,2.1),(3.9,2.35),(5.2,1.75),(5.3,1.95),(3.9,2.85),(2.4,2.62),(1.15,2.3)]
    def ex(H,c,mix,r): 
        rg=RNG(9); fr=np.flatnonzero(H.front&(np.abs(H.N[:,0])<6)&(H.N[:,2]<-.9)&(H.N[:,2]>-4.4)); 
        for i in rg.choice(fr,70): k=np.exp(-(np.linalg.norm(H.N-H.N[i],axis=1)/(.08+.09*rg.random()))**2); c=mix(c,k*.5,srgb('8a4a28'))
        return c
    skin(H,'e0a98c',blush='d0503c',blusha=.62,lip='c06a5c',lipa=.6,under=.10,liner=.5,brow=bp,browc='6a4422',browa=.5,extra=ex,rough=.42,sss=.32); eyeball(H,pose,'5a86b8' if 0 else '6b4a2a',gz,pupil=.17 if mood=='scared' else .26,irisr=.52 if mood=='scared' else .64,scl='eee6da'); br=hairmat('br','6a4420',var=.4); lashes(H,pose,hairmat('l','24160c'),.5); brows(H,pose,bp,br,420,.7,.026)
    if mood!='neutral': teeth(H,pose,z=-.36,w=1.02,c='f2eadc')
    else: teeth(H,pose,z=-.18,w=1.,c='f2eadc')
    rng=RNG(4)
    # fringe under helmet
    i=np.flatnonzero((H.N[:,2]>5.0)&(H.N[:,2]<6.6)&(H.N[:,1]<-7)); r=rng.choice(i,1500); s=np.linspace(0,1,12)[None,:,None]; d=np.stack([.45+rng.normal(0,.35,1500),0*r-.18,-1.+rng.normal(0,.12,1500)],1); hh=H.P[r][:,None]+d[:,None]*s*(1.4+1.4*rng.random((1500,1,1)))+A(0,-.45,0)*np.sin(s*2.4); curves(pose(hh),.03,.008,br,'fringe')
    objs=[]; wh=pbr('shell','c9d4e2',.3,coat=.6,var=.08,vscale=.5,bump=.01,bscale=3); bl=pbr('blue','1f55c8',.3,coat=.6); rb=pbr('rub','14161c',.55); mt=pbr('mt','8a93a0',.3,1)
    C=A(0,-1.6,3.3); Rr=A(11.4,13.2,11.4); edge=lambda a:np.interp(np.abs(a),[0,.5,.95,1.35,2.0,np.pi],[2.7,2.5,1.5,1.9,-4.5,-7.0])
    def shell(k=1.,z_=0.,u0=-np.pi,u1=np.pi,v0=0,v1=1,cfn=None):
        def F(u,v): a=lerp(u0,u1,u); e=edge(a)+z_; phie=np.arcsin(np.clip((e-0)/Rr[2]/1.0-.0,-.99,.99)); ph=lerp(phie,np.pi/2,lerp(v0,v1,v)); q=np.stack([np.sin(a)*np.cos(ph),-np.cos(a)*np.cos(ph),np.sin(ph)],1); return pose(C+q*Rr*k)
        return F
    grid(shell(),160,50,wh,'helmet',.7,1); 
    for a0 in(.0,): grid(shell(1.012,0,-.19,.19,.02,1),16,50,bl,'stripe',.3,1); grid(shell(1.012,0,np.pi-.19,np.pi+.19,.02,1),16,50,bl,'stripe',.3,1); grid(shell(1.010,0,.34,.42,.03,.93),6,50,bl,'s2',.25,1); grid(shell(1.010,0,-.42,-.34,.03,.93),6,50,bl,'s2',.25,1)
    a=np.linspace(-np.pi,np.pi,200); e=shell(1.0)(np.linspace(0,1,200),np.zeros(200)); tube(e,.55,rb,12)
    # visor pushed up
    vz=pbr('visor','0c2038',.05,coat=1,metal=.75,spec=1); grid(shell(1.09,0,-1.12,1.12,.30,.62),70,24,vz,'visor',.25,1); vv=shell(1.09,0,-1.12,1.12,.30,.62); 
    for vv_ in(0.,1.): tube(vv(np.linspace(0,1,80),np.full(80,vv_)),.32,rb,10)
    for sx in(1,-1): c=pose(C+A(sx*10.6,-1.8,2.6)); d=pose(C+A(sx*12.2,-1.8,2.6)); cyl(c,d,2.1,mt); cyl(c,d+(d-c)*.12,1.2,bl)
    # number stencil bar
    # chin strap
    fr=np.flatnonzero(H.N[:,1]<4)
    def on(x,y,z): q=np.argmin(((H.N-A(x,y,z))**2).sum(1)); return H.P[q]+H.nrm[q]*.16
    L=[on(6.9,-7.4,1.0),on(6.8,-7.6,-2.5),on(6.2,-8.0,-6.5),on(4.4,-9.0,-10),on(1.6,-10.2,-11.3),on(-1.6,-10.2,-11.3),on(-4.4,-9,-10),on(-6.2,-8,-6.5),on(-6.9,-7.4,1.0)]; c=smoothline(L,80); T,U,V=frames(c); 
    out=c-A(0,-5,-3); out/=np.linalg.norm(out,axis=1)[:,None]; W=np.cross(T,out); W/=np.linalg.norm(W,axis=1)[:,None]
    grid(lambda u,v:pose(np.stack([np.interp(u*79,range(80),(c)[:,k]) for k in range(3)],1)+np.stack([np.interp(u*79,range(80),W[:,k]) for k in range(3)],1)*((v-.5)*1.1)[:,None]),80,4,rb,'strap',.22,1)
    # suit: Concord blue-white with ring collar
    N=H.N; su=pbr('suit','3b5f9c',.7,sheen=.4,weave=4.5,var=.15,vscale=.4); mk=N[:,2]<-16.6; o,co,f=garment(H,mk,1.9,su,80,.9,.12,17,.5); S2=Proj(co,f)
    for k,(z,R,r,m) in enumerate([(-15.6,9.4,1.25,wh),(-14.0,9.0,.6,bl),(-17.2,10.3,.95,rb)]): t=np.linspace(0,2*np.pi,100); tube(np.stack([np.sin(t)*R,-2.6-np.cos(t)*R*.98,z-1.8*np.cos(t)],1),r,m,16)
    for sx in(1,-1): S2.patch(lambda u,v,sx=sx:(sx*lerp(6.4,9.6,u),lerp(-21.,-37,v)),8,24,wh,.5,.4)
    S2.patch(lambda u,v:(lerp(11.2,16.0,u),lerp(-24.4,-26.6,v)),10,6,pbr('nm','dfe6ee',.7),.4,.12); S2.patch(lambda u,v:(lerp(11.8,15.4,u),lerp(-25.2,-25.8,v)),10,4,pbr('nm2','14203a',.7),.55,.06)
    rim('3a8cff',1.1,.9,keyc='ffe0c4',key=1.0,fill=.2,c2='7ab4ff'); camera(27,2,(1.0,-4,-3.0),51,focus=(3,-12,0),fstop=3.5); return .1
CH=dict(tam=tam,quill=quill,tutt=tutt,wick=wick,dobbs=dobbs)
