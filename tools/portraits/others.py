from lib import *
import mathutils
RNG=lambda s:np.random.default_rng(s)
def rim(color,k=1.,k2=.6,keyc='ffd9b0',key=1.,fill=.12,c2=None,fillc='7080b0',keypos=(-55,-85,45)):
    T=(0,-4,-4); light(keypos,(0,-6,-3),330000*key,keyc,34); light((85,-60,0),T,330000*fill,fillc,70); light((40,88,26),T,480000*k,color,20,60); light((-54,80,22),T,480000*k2,c2 or color,20,60)
def starworld(s=1.,dens=1.):
    w=bpy.context.scene.world; N,L=w.node_tree.nodes,w.node_tree.links; bg=N['Background']; tc=N.new('ShaderNodeTexCoord'); v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=26*dens; L.new(tc.outputs['Generated'],v.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(6,6.5,8,1); r.color_ramp.elements[0].position=.0; r.color_ramp.elements[1].color=(0,0,0,1); r.color_ramp.elements[1].position=.11; L.new(v.outputs['Distance'],r.inputs[0])
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=9; n.inputs['Distortion'].default_value=.9; L.new(tc.outputs['Generated'],n.inputs['Vector']); r2=N.new('ShaderNodeValToRGB'); e=r2.color_ramp.elements; e[0].position=.42; e[0].color=(.004,.008,.03,1); e[1].position=.78; e[1].color=(1.2,.62,.2,1); m=e.new(.58); m.color=(.05,.10,.26,1); L.new(n.outputs['Fac'],r2.inputs[0]); a=N.new('ShaderNodeVectorMath'); a.operation='ADD'; L.new(r.outputs[0],a.inputs[0]); L.new(r2.outputs[0],a.inputs[1]); L.new(a.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=s
def rrect(w,h,r,n=12):
    out=[]; 
    for cx,cz,a0 in((w-r,h-r,0),(-w+r,h-r,90),(-w+r,-h+r,180),(w-r,-h+r,270)):
        for k in range(n+1): a=math.radians(a0+90*k/n); out.append((cx+r*math.cos(a),cz+r*math.sin(a)))
    return np.array(out)
def slab(outline,y0,y1,mat,bev=.8,name='slab'):
    n=len(outline); v=[(x,y0,z) for x,z in outline]+[(x,y1,z) for x,z in outline]; f=[list(range(n)),list(range(2*n-1,n-1,-1))]+[[i,i+n,(i+1)%n+n,(i+1)%n] for i in range(n)]; o=mesh(name,v,f,mat); m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=5; m.limit_method='ANGLE'; m.angle_limit=.9; o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def rot(o,rx=0,ry=0,rz=0,piv=(0,0,0)):
    p=mathutils.Matrix.Translation(piv); bpy.context.view_layer.update(); o.matrix_world=p@mathutils.Euler([math.radians(a) for a in(rx,ry,rz)]).to_matrix().to_4x4()@p.inverted()@o.matrix_world
def tilt(rx,ry,rz,piv,skip=('LIGHT','CAMERA')):
    for o in bpy.context.scene.objects:
        if o.type not in skip: rot(o,rx,ry,rz,piv)
# ================= HOB
def hob(mood):
    en=pbr('enam','c9efe2',.16,coat=.9,var=.10,vscale=.25,bump=.012,bscale=2.5); cream=pbr('cream','f3e6c8',.2,coat=.8,var=.06,vscale=.4); ch=pbr('chrome','cfd3d8',.14,1); iron=pbr('iron','15161a',.5,.6,bump=.05,bscale=4); dk=pbr('dark','0a0706',.8); brass=pbr('brass','d79a3a',.22,1)
    en=pbr('enam','1c7a72',.16,coat=.9,var=.14,vscale=.25,bump=.012,bscale=2.5)
    slab(rrect(16.5,19,5),-7,12,en,1.6).location=(0,0,-8); slab(rrect(14.2,8.0,4),-8.0,-5,cream,.8).location=(0,0,.6)
    slab(rrect(18,1.7,1.2),-9.5,13,iron,.6).location=(0,0,11.6)  # hot plate
    glow={'neutral':1.,'pleased':1.7,'cross':1.15}[mood]
    # eyes: dials
    for sx in(1,-1):
        c=A(sx*6.7,-8.2,1.0); cyl(c+A(0,1.5,0),c+A(0,-1.0,0),5.3,ch,64,.35); cyl(c+A(0,0,0),c+A(0,-1.15,0),4.6,pbr('face','fff3d6',.35,coat=.6,emit='ffb060',estr=.16),64,.1)
        for k in range(21): 
            a=math.radians(-130+k*13); R1,R2=4.2,(3.35 if k%5==0 else 3.75); d=A(math.sin(a),0,math.cos(a)); tube([c+A(0,-1.2,0)+d*R1,c+A(0,-1.2,0)+d*R2],.10 if k%5==0 else .055,pbr('tick','b02a14' if k>15 else '1a1412',.6),6)
        gx,gz={'neutral':(.9,-.15),'pleased':(.75,.35),'cross':(.55,-.5)}[mood]; p=c+A(gx,-1.25,gz); pr={'neutral':2.15,'pleased':2.5,'cross':1.75}[mood]; sphere(p,(pr,.75,pr),pbr('pup','0c0806',.08,coat=1)); 
        an={'neutral':25,'pleased':40,'cross':62}[mood]*(1 if sx>0 else .9); a=math.radians(an); d=A(math.sin(a),0,math.cos(a)); tube([p+A(0,-.8,0)-d*.5,p+A(0,-.75,0)+d*3.0*(pr/2.15)**0],[.24,.05],pbr('needle','e2401c',.35,coat=.5),8)
        disc(p+A(-.75,-.95,.85),A(0,-1,0),.50*pr/2.15,emissive('cl','fff6e6',7)); disc(p+A(.7,-.92,-.8),A(0,-1,0),.2,emissive('cl2','ffd0a0',3))
        cyl(c+A(0,-1.6,0),c+A(0,-1.75,0),.01,ch)
        # enamel lids
        up={'neutral':.26,'pleased':.18,'cross':.42}[mood]; lo={'neutral':0,'pleased':.34,'cross':.10}[mood]; ti={'neutral':-3,'pleased':-10,'cross':-22}[mood]*sx
        for amt,s in((up,1),(lo,-1)):
            if amt<=0: continue
            zz=5.0*(1-2*amt); xs=math.sqrt(max(0,5.0**2-zz**2)); a0=math.atan2(zz,xs); aa=np.linspace(a0,np.pi-a0,40); ol=np.stack([5.0*np.cos(aa),5.0*np.sin(aa)*s],1); ol=ol if s>0 else ol[::-1]
            if s<0: ol[:,1]+=0
            o=slab(ol,-2.75,-1.3,en,.25,'lid'); o.location=c; rot(o,0,ti if s>0 else 0,0,c); 
            e0,e1=ol[0],ol[-1]; tt=tube([(e0[0],-2.5,e0[1]),(e1[0],-2.5,e1[1])],.28,ch,10); tt.location=c; rot(tt,0,ti if s>0 else 0,0,c)
    # nose: gas knob
    cyl((0,-7.5,-3.4),(0,-10.4,-3.4),1.5,brass,40,.3); box((0,-10.5,-3.4),(.5,.7,2.6),brass,.15)
    # mouth grille
    cv={'neutral':.35,'pleased':3.3,'cross':-2.2}[mood]; W={'neutral':9.2,'pleased':11.,'cross':9.0}[mood]; Hh={'neutral':2.6,'pleased':3.3,'cross':2.5}[mood]; zc={'neutral':-13.,'pleased':-14.3,'cross':-12.6}[mood]
    zz=lambda x:zc+cv*((x/W)**2)*1.0; hh=lambda x:Hh*(1-np.abs(x/W)**3.2)**.6
    def F(u,v): x=lerp(-W,W,u); return np.stack([x,-7.25+0*u,zz(x)+(v*2-1)*hh(x)],1)
    fm=bpy.data.materials.new('fire'); fm.use_nodes=True; N,L=fm.node_tree.nodes,fm.node_tree.links; e=N.new('ShaderNodeEmission'); tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.33; n.inputs['Detail'].default_value=5; n.inputs['Distortion'].default_value=1.2; r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.22; r.color_ramp.elements[0].color=(.30,.010,.001,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(1,.50,.05,1); q=r.color_ramp.elements.new(.45); q.color=(.95,.10,.004,1); L.new(tc.outputs['Object'],n.inputs['Vector']); sp=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],sp.inputs[0]); mm=N.new('ShaderNodeMath'); mm.operation='MULTIPLY_ADD'; mm.inputs[1].default_value=-.42; mm.inputs[2].default_value=.52; L.new(sp.outputs[2],mm.inputs[0]); m4=N.new('ShaderNodeMath'); m4.operation='MULTIPLY_ADD'; m4.inputs[1].default_value=.32; L.new(n.outputs['Fac'],m4.inputs[0]); L.new(mm.outputs[0],m4.inputs[2]); L.new(m4.outputs[0],r.inputs[0]); L.new(r.outputs[0],e.inputs[0]); e.inputs[1].default_value=1.0*glow; L.new(e.outputs[0],N['Material Output'].inputs['Surface'])
    grid(F,60,10,fm,'fire'); xx=np.r_[np.linspace(-W,W,60),np.linspace(W,-W,60)]; pp=np.stack([xx,0*xx-7.8,zz(xx)+np.r_[np.ones(60),-np.ones(60)]*hh(xx)],1); tube(np.vstack([pp,pp[:2]]),.62,ch,14)
    for x in np.linspace(-W,W,11)[1:-1]: tube([(x,-8.0,zz(x)-hh(x)),(x,-8.15,zz(x)),(x,-8.0,zz(x)+hh(x))],.34,iron,10)
    light((0,-14,zc),(0,-60,zc-6),2600*glow*9,'ff6a1c',16,6); light((0,-13,zc+2),(0,-8,2),2200*glow*5,'ff8a3c',12,3)
    # rail + tea towel
    tube([(-15,-11.6,-20.3),(15,-11.6,-20.3)],.7,ch,16); 
    for x in(-14.5,14.5): cyl((x,-7,-20.3),(x,-11.6,-20.3),.8,ch)
    tw=pbr('towel','f0ead8',.9,sheen=.4,weave=5,attr='col'); o=grid(lambda u,v:np.stack([lerp(5.0,12.4,u)+.35*np.sin(v*5),-11.6-.95*np.cos(np.clip(v*8,0,np.pi))*1+.35*np.sin(u*13+v*2)*np.clip(v*2,0,1),-20.3+.85*np.sin(np.clip(v*8,0,np.pi))-np.clip(v-.39,0,1)*22],1),50,70,None,'towel',.25,1); o.data.materials.append(tw); vs=np.array([v.co for v in o.data.vertices]); st=((vs[:,2]<-24)&(vs[:,2]>-25))|((vs[:,2]<-25.8)&(vs[:,2]>-26.2)); a=o.data.color_attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.where(st[:,None],srgb('c0301c')[None],srgb('f0ead8')[None]),np.ones(len(vs))].astype(np.float32).ravel())
    # kettle + stovepipe
    k=pbr('kett','d2451e',.15,coat=1,var=.08,vscale=.5); C=A(6.2,0,16.6); sphere(C,(5.2,5.2,3.9),k,fn=lambda co,q:co*np.array([1,1,1])); sphere(C+A(0,0,3.7),(2.2,2.2,.7),k); sphere(C+A(0,0,4.8),.75,iron); a=np.linspace(.15,np.pi-.15,30); tube(np.stack([C[0]+4.1*np.cos(a),0*a,C[2]+2.0+5.0*np.sin(a)],1),.42,iron,10); tube(C+A((-4.2,0,-.6),(-6.6,-.3,.8),(-8.0,-.5,3.2)),[1.2,.85,.6],k,14); 
    cyl((-10,5,12),(-10,5,34),3.3,iron,48,.3); torus((-10,5,16),3.5,.5,ch)
    # chips in the enamel
    rg=RNG(4); 
    for x,z,r in((-14.4,-21,1.1),(13.6,6.8,.8),(15.0,-14,.7),(-13.6,5.6,.5)): a=np.linspace(0,2*np.pi,14,endpoint=False); q=r*(.7+.5*rg.random(14)); mesh('chip',np.stack([x+q*np.cos(a),0*a-7.04,z+q*np.sin(a)],1),[list(range(14))],iron)
    # steam
    tilt({'neutral':0,'pleased':-3,'cross':3}[mood],{'neutral':0,'pleased':5,'cross':-2}[mood],{'neutral':6,'pleased':10,'cross':8}[mood],(0,0,-28))
    rim('ff8a3a',1.0,.7,keyc='ffe6c4',key=.8,fill=.16,c2='38d0c0',fillc='4a90a0'); camera(22,5,(0,-2,-2.4),52,focus=(2,-9,0),fstop=4); return .1
# ================= GASKET
def gasket(mood):
    rg=RNG(11); body=pbr('gbody','e8728a',.12,sss=.6,sssr=(1,.4,.35),sssc=1.6,coat=1,attr='col',bump=.02,bscale=2.); sk=pbr('gst','f08a94',.15,sss=.6,sssr=(1,.4,.35),sssc=1.,coat=1)
    sq={'neutral':1.,'happy':1.05,'scared':.88}[mood]; C=A(0,0,-13)
    def dome(co,q):
        a=np.arctan2(q[:,0],-q[:,1]); el=q[:,2]; rib=1+.045*np.abs(np.sin(a*7))**.6*np.clip(1-el**2,0,1); co=co*np.stack([rib,rib,np.ones_like(rib)],1); co[:,2]=np.where(co[:,2]<0,co[:,2]*.42,co[:,2]*(1+.1*el)); return co
    o=sphere(C,(14.2,12.6,12.5*sq),body,'dome',224,120,dome); vs=np.array([v.co for v in o.data.vertices]); a=np.arctan2(vs[:,0],-vs[:,1]); t=np.clip((vs[:,2]-C[2]+4)/17,0,1); col=lerp(srgb('ff7a62')[None],srgb('a02a78')[None],(t**1.3)[:,None]); col=col*(1-.18*(np.abs(np.sin(a*7))<.22))[:,None]
    sp=np.zeros(len(vs)); 
    for i in rg.choice(np.flatnonzero(t>.32),46): sp=np.maximum(sp,1-sstep(.8,1.,np.linalg.norm(vs-vs[i],axis=1)/(.35+.75*rg.random())))
    col=col*(1-sp[:,None]*.75)+srgb('ffe0a8')[None]*sp[:,None]*.75
    for sx in(1,-1): k=np.exp(-(np.linalg.norm((vs-A(sx*7.6,-10.4,-8.6))/A(2.2,3.,1.4),axis=1))**2); col=col*(1-k[:,None]*.65)+srgb('ff3a4a')[None]*k[:,None]*.65
    at=o.data.color_attributes.new('col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.c_[col,np.ones(len(vs))].astype(np.float32).ravel())
    # frill of tube feet
    ps=[];rs=[]; n=0
    for ring,(R,L,m) in enumerate(((13.2,5.6,30),(11.9,6.4,26),(13.9,4.2,34))):
        for i in range(m):
            a=2*np.pi*(i+.5*ring)/m+rg.normal(0,.04); d=A(np.sin(a),-np.cos(a)*.9,0); s=np.linspace(0,1,14)[:,None]; w=rg.random()*6; cu={'neutral':.8,'happy':1.5,'scared':-.1}[mood]; l=L*(.72 if mood=='scared' else 1)*(.8+.35*rg.random()); tw=A(np.cos(a),np.sin(a),0); p=C+A(0,0,-3.2)+d*(R*.93)+d*l*(s*.72)+A(0,0,-1)*l*.62*s+A(0,0,cu)*l*.42*s**2.3+tw*.5*np.sin(s*4+w); ps.append(p); q=s[:,0]; rs.append(.80*(1-.52*q)+.62*np.exp(-((q-.97)/.07)**2)*(1))
    tubes(ps,rs,pbr('feet','ffb09a',.15,sss=.7,sssc=1.,coat=1),12,'feet')
    # eyes
    lid_={'neutral':(.14,.0),'happy':(.10,.36),'scared':(0,0)}[mood]; er={'neutral':4.7,'happy':4.7,'scared':5.2}[mood]; zeye={'neutral':2.2,'happy':2.8,'scared':.8}[mood]
    for sx in(1,-1):
        c=A(sx*6.3,-7.4,zeye+(.5 if sx<0 else 0)); tube(smoothline([(sx*4.2,-5,-6),(sx*5.2,-6.2,-2.6),tuple(c+A(0,1.,-2.))],14),np.linspace(3.1,2.4,14),sk,28)
        d=A(.18*(1 if mood!='scared' else -1.6)*.8,-1,{'neutral':.02,'happy':.08,'scared':.12}[mood]); d/=np.linalg.norm(d); u=np.cross(d,[0,0,1.]); u/=np.linalg.norm(u); v=np.cross(u,d)
        ir={'neutral':.98,'happy':1.05,'scared':.60}[mood]; pu={'neutral':.70,'happy':.80,'scared':.26}[mood]
        o=sphere(c,er,pbr('geye',rough=.12,attr='col',coat=1),'ge',120,90); vs=np.array([w.co for w in o.data.vertices])-0; q=(np.array([o.matrix_world@w.co for w in o.data.vertices])-c)/er; ang=np.arccos(np.clip(q@d,-1,1)); th=np.arctan2(q@v,q@u); t=ang/ir; ic=lerp(srgb('1c0c38')[None],srgb('5a34a0')[None],np.clip(.75-.75*(q@v)/np.sin(ir),0,1)[:,None])*(.8+.35*noise(np.stack([th*5,t*2,0*t],1),1.,3))[:,None]; col=ic*(sstep(pu/ir,pu/ir+.12,t)*(1-.7*sstep(.85,1,t)))[:,None]+srgb('120a1e')[None]*(1-sstep(pu/ir,pu/ir+.12,t))[:,None]; k=sstep(.98,1.06,t)[:,None]; col=col*(1-k)+srgb('f6ece6')[None]*k; at=o.data.color_attributes.new('col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.c_[col,np.ones(len(vs))].astype(np.float32).ravel())
        for (a,b,r_,s_) in((-.32,.36,.27,8.),(.30,-.34,.12,4.),(-.08,.52,.07,6.)):
            dd=d+u*(-a if 0 else a)*1.+v*b; dd/=np.linalg.norm(dd); disc(c+dd*er*1.012,dd,er*r_,emissive('cl','ffffff',s_))
        if mood=='happy' or lid_[0]:
            def lidf(top,amt,c=c,sx=sx):
                def F(u_,v_): 
                    az=lerp(-np.pi*.62,np.pi*.62,u_); e1=np.radians(90); e0=np.radians(lerp(78,-40,amt) if top else lerp(-78,40,amt)); el=lerp(e0-(.25*np.abs(az)/2 if top else -.25*np.abs(az)/2),e1 if top else -e1,v_); R=er*1.05; return c+np.stack([np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)],1)*R
                return F
            if lid_[0]: grid(lidf(True,lid_[0]+.12),50,20,sk,'lid',.4,1)
            if lid_[1]: grid(lidf(False,lid_[1]+.18),50,20,sk,'lid',.4,1)
    # mouth
    mk=pbr('mo','5a1030',.3,coat=.6); 
    if mood=='neutral': tube(smoothline([(-1.5,-12.4,-7.6),(0,-12.9,-8.3),(1.5,-12.4,-7.6)],20),.28,mk,10)
    if mood=='happy':
        a=np.linspace(np.pi,2*np.pi,24); P=np.stack([2.5*np.cos(a),-12.75+.25*np.abs(np.cos(a)),-6.9+2.7*np.sin(a)],1); mesh('m',P,[list(range(24))],mk); tube(np.vstack([P,P[:1]]),.26,mk,8); sphere((0,-12.7,-8.8),(1.35,.35,.7),pbr('tng','ff6a7a',.3,coat=.6))
    if mood=='scared': t=np.linspace(-1,1,40); tube(np.stack([t*2.1,-12.6+.4*t*t,-8.0+.36*np.sin(t*9)],1),.27,mk,10)
    # knitted hat
    HC=A(0.4,2.6,2.9 if mood!='scared' else .6); hs=1.22; hz={'neutral':0,'happy':1.0,'scared':0}[mood]; wool=pbr('wool','ffffff',.92,sheen=.8,sheenc='ffffff',attr='col')
    nu,nv=360,150; u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); u=u.ravel();v=v.ravel(); a=u*2*np.pi; cuff=v<.24; R=np.where(cuff,6.1+.55*np.sin(np.clip(v/.24,0,1)*np.pi)**.5,6.0*np.cos(np.clip((v-.24)/.76,0,1)*np.pi/2)**.62); z=np.where(cuff,v/.24*2.6,2.6+(v-.24)/.76*7.0); col_n=44; ph=a*col_n/2; rows=v*34; s1=np.abs(np.sin(ph)); br=np.abs(np.sin(rows*np.pi+np.where(np.sin(ph*2)>0,1,-1)*0+s1*1.6)); disp=.20*s1**.6+.16*br*s1; P=HC+A(0,0,hz)+np.stack([np.sin(a)*(R+disp*np.minimum(1,R/2)),-np.cos(a)*(R+disp*np.minimum(1,R/2)),z+1.6*np.sin(v*np.pi*.5)*0],1)
    P[:,0]+=np.clip(v-.55,0,1)**1.5*3.6; cs=[srgb(h) for h in('f2c14a','2a8f8a','f4ead6')]; band=np.where(cuff,1,np.where((v>.40)&(v<.47),2,np.where((v>.52)&(v<.59),1,0))); cc=np.array(cs)[band]*(.72+.42*s1*(.6+.4*br))[:,None]; idx=np.arange(nu*nv).reshape(nu,nv); f=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4); P=HC+(P-HC)*hs; hobj=mesh('hat',P,f,wool,attrs={'col':cc}); tipp=P[idx[:,-1]].mean(0)
    n=9000; d=rg.normal(0,1,(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; s=np.linspace(0,1,5)[None,:,None]; pc=tipp+A(.4,0,1.1); curves(pc+d[:,None]*s*3.0*(.85+.15*rg.random((n,1,1)))+.1*noise(d*4,1.,2)[:,None,None]*s,.045,.03,hairmat('pom','f4ead6',.6,.6,.2),'pom')
    fz=rg.integers(0,len(P),7000); b=P[fz]; dd=b-HC-A(0,0,3); dd/=np.linalg.norm(dd,axis=1)[:,None]; dd+=rg.normal(0,.7,dd.shape); curves(b[:,None]+dd[:,None]*s*.45,.014,.006,hairmat('fzz','ffe6a8',.6,.6,.2),'fuzz')
    for o in bpy.context.scene.objects:
        if o.name.split('.')[0] in('hat','pom','fuzz'): rot(o,4,9,0,HC)
    if mood=='scared': 
        dr=pbr('sw','bfe8ff',.05,trans=.8,coat=1)
        for x,z in((13.4,3.5),(-13.0,5.5),(12.4,8.6)): sphere((x,-5,z),(.55,.55,.95),dr)
    rim('46f0d0',1.2,.8,keyc='ffecd4',key=.8,fill=.2,c2='ff9ad0',fillc='a090e0'); camera(18,5,(.4,-2,-3.6),46,focus=(0,-9,0),fstop=3.2); return .15
# ================= QUARTERMASTER
def qm(mood):
    st=pbr('steel','b9c0c6',.32,.85,var=.08,vscale=.4,bump=.01,bscale=6); wh=pbr('white','8d959b',.35,coat=.3,var=.05,vscale=.3); dk=pbr('gun','15181c',.38,.7); bk=pbr('blk','050608',.3,coat=.6); red='ff1c14'
    on=mood!='still'; ec={'neutral':'dff1ff','displeased':'ff2008','still':'10151a'}[mood]
    # cabinet: tall filing column with drawers
    slab(rrect(17,26,1.6),-2,14,wh,.5).location=(0,0,-6)
    for sx in(1,-1):
        for k in range(7):
            z=13-k*6.; x=sx*14.; b=box((x,-2.6,z),(4.6,1.6,5.2),wh,.25); box((x,-3.6,z+.9),(2.9,.35,1.5),st,.1); box((x,-3.72,z+.9),(2.4,.25,1.05),pbr('lbl','f4efe0',.8),.03); cyl((x-.9,-3.9,z-1.3),(x+.9,-3.9,z-1.3),.24,dk); 
            for q in range(3): box((x-.1+.0*q,-3.9,z+1.18-.28*q),(1.8-.5*(q+k)%2*.6,.06,.09),bk,.01)
    # eye housing
    C=A(0,-3.4,3.2); 
    for R,y0,y1,m in((11.6,2,-1.2,st),(10.9,0,-1.6,dk),(10.2,0,-1.1,bk)): cyl(C+A(0,y0,0),C+A(0,y1,0),R,m,120,.25)
    for i in range(24): a=2*np.pi*i/24; p=C+A(11.25*np.cos(a),-1.25,11.25*np.sin(a)); cyl(p,p+A(0,-.35,0),.26,dk,16)
    prof=[(9.6,.9,st),(8.4,.5,dk),(7.2,.55,st),(6.1,.45,dk),(5.1,.4,st)]
    for i,(R,r,m) in enumerate(prof): torus(C+A(0,-1.1-.42*i,0),R,r,m,(math.pi/2,0,0))
    for i,R in enumerate((9.0,7.8,6.65,5.6)): torus(C+A(0,-1.35-.42*i,0),R,.13,emissive('ring',ec,(1.5 if mood=='neutral' else 1.0)*(1-.15*i) if on else .1),(math.pi/2,0,0))
    lens=pbr('lens','0a1420',.03,coat=1,spec=1.); sphere(C+A(0,-1.0,0),(4.8,3.2,4.8),lens)
    if on:
        for R,s in((2.9,1.1),(1.9,1.4),(.9 if mood=='neutral' else .55,2.2)): torus(C+A(.35,-4.25 if R<1 else -3.95 if R<2.5 else -3.55,0),R,.10 if R>1 else .28,emissive('ir',ec,s),(math.pi/2,0,0))
        disc(C+A(.35,-4.4,0),A(0,-1,0),.62 if mood=='neutral' else .45,emissive('pp','ffffff' if mood=='neutral' else 'ffb09a',3.5))
        disc(C+A(-1.6,-4.1,1.7),A(-.35,-1,.35),.55,emissive('cl','ffffff',6))
    # filing-shutter blades: horizontal slats retracting like eyelids
    op={'neutral':(5.9,-6.6,0,0),'displeased':(2.5,-3.4,13,-4),'still':(.0,-.35,0,0)}[mood]; bl=pbr('blade','8f979e',.28,.95,bump=.006,bscale=9,var=.06,vscale=.5)
    pitch=1.85
    for s,lim,ang in((1,op[0],op[2]),(-1,op[1],op[3])):
        z=lim+s*pitch/2; k=0
        while abs(z)<10.2:
            half=math.sqrt(max(.1,10.5**2-z*z)); hb=half; 
            o=box((0,0,0),(2*hb,.34,pitch*1.18),bl,.1); o.location=C+A(0,-5.6-.16*k,z); o.rotation_euler=(math.radians(-16*s),0,0); 
            if ang: rot(o,0,ang*(1 if s>0 else 1)*(1-.07*k),0,C)
            z+=s*pitch; k+=1
        # leading blade with tab
        o=box((0,0,0),(2*math.sqrt(10.5**2-lim*lim),.75,.6),dk,.15); o.location=C+A(0,-6.0,lim); 
        if ang: rot(o,0,ang,0,C)
        if s>0: t_=box((0,0,0),(3.6,.9,1.0),st,.2); t_.location=C+A(-5.0,-6.2,lim+.2); 
        if s>0 and ang: rot(t_,0,ang,0,C)
    if mood=='displeased': light(C+A(0,-9,0),C+A(0,-30,-14),26000,'ff2008',5)
    # brow hood
    a=np.linspace(.12*np.pi,.88*np.pi,60); 
    def hood(u,v): b=lerp(.10*np.pi,.90*np.pi,u); R=11.9+0*v; return np.stack([C[0]+np.cos(b)*R,C[1]-1-v*6.4,C[2]+np.sin(b)*R],1)
    grid(hood,60,8,st,'hood',.5,1)
    # pilot lamp
    p=A(14.2,-4,18.2); cyl(p+A(0,2,0),p+A(0,-.4,0),1.25,st); sphere(p+A(0,-.5,0),.95,emissive('pilot',red,1.5 if on else 1.)); light(p+A(0,-6,0),(8,-3,8),2600 if on else 2200,red,2)
    # desk
    wood=pbr('desk','23282c',.3,coat=.5,var=.1,vscale=.2); slab(rrect(24,1.2,.6),-26,-1,wood,.3).location=(0,0,-19.6)
    # small desk lamp (left)
    L0=A(-12.5,-15,-18.4); cyl(L0,L0+A(0,0,.8),3.0,dk,60,.25); j1=L0+A(-.6,0,8.2); j2=j1+A(5.6,-1.5,4.6); tube([L0+A(0,0,.6),j1],.36,st,12); tube([j1,j2],.36,st,12); sphere(j1,.7,dk); sphere(j2,.7,dk); dn=A(.55,-.35,-1.); dn/=np.linalg.norm(dn); T=j2+dn*4.2; cyl(j2+dn*.2,T,1.0,pbr('shade','1d6b4e',.25,coat=.8),60,.1,r2=3.3); 
    if on: disc(T-dn*.4,dn,2.7,emissive('bulb','ffd488',3.5)); light(T+dn*.4,T+dn*20,30000 if mood=='neutral' else 20000,'ffc878',4,spread=130)
    # rubber stamp + pad + form (right)
    S=A(7.6,-17,-18.4); box(S+A(-1.2,-1.6,.08),(9.5,8,.08),pbr('form','f6f2e6',.8),.02,(0,0,.12)); 
    for i in range(5): box(S+A(-1.6+.1*i,-.2-1.0*i,.16),(5.5-(i%3),.14,.04),bk,.01,(0,0,.12))
    s0=S+A(2.2,.3,.2); box(s0+A(0,0,.8),(4.2,2.8,1.3),dk,.25); box(s0+A(0,0,.12),(3.9,2.5,.35),pbr('rubber','a01410',.6),.08); cyl(s0+A(0,0,1.4),s0+A(0,0,3.8),.62,pbr('wd','8a4a22',.25,coat=.8),30,.1); sphere(s0+A(0,0,5.0),(1.35,1.35,1.6),pbr('wd2','9a5426',.2,coat=1))
    tilt(0,0,5,(0,0,0)); k={'neutral':.75,'displeased':.42,'still':.16}[mood]
    rim('f0f6ff',1.2*max(k,.45),.9*max(k,.45),keyc='e8f2ff',key=.8*k,fill=.12*k,c2='ffffff',fillc='90a0b0'); camera(20,7,(-.2,-4,-1.6),49,focus=(0,-9,2),fstop=4.); return {'neutral':-.1,'displeased':0,'still':-.2}[mood]
# ================= HIRE
def hire(mood):
    H=Head('male'); H.done(); H.Pp=H.P; N=H.N; starworld(1.5,.62)
    og=pbr('orange','d9560f',.72,sheen=.35,sheenc='ffb070',var=.18,vscale=.35,weave=4.,bump=.08,bscale=1.6); og2=pbr('orange2','a83c0a',.8,weave=4,var=.2,vscale=.5); wh=pbr('shell','ded8cc',.32,coat=.45,attr='col',bump=.015,bscale=3); dk=pbr('dk','17181c',.5,.4); st=pbr('st','a8adb4',.28,1); gr=pbr('gr','5a6068',.85,weave=5); yel=pbr('yl','e8b01e',.5,coat=.3)
    mk=N[:,2]<-15.; o,co,f=garment(H,mk,2.6,og,90,1.35,.11,23,.6); S2=Proj(co,f)
    # quilted patches with stitches
    th=hairmat('th','f0e6d0',var=.1)
    def patch(cx,cz,w,h,a,m):
        ca,sa=math.cos(a),math.sin(a); X=lambda u,v:(cx+(u-.5)*w*ca-(v-.5)*h*sa,cz+(u-.5)*w*sa+(v-.5)*h*ca); S2.patch(X,14,14,m,.35,.28); T=[]
        for e in range(4):
            for q in np.linspace(.06,.94,9):
                u,v={0:(q,0),1:(q,1),2:(0,q),3:(1,q)}[e]; du,dv={0:(0,.09),1:(0,-.09),2:(.09,0),3:(-.09,0)}[e]; p0=S2.hit(*X(u-du*.5,v-dv*.5),.62)[0]; p1=S2.hit(*X(u+du*.9,v+dv*.9),.72)[0]; s=np.linspace(0,1,5)[:,None]; T.append(p0+(p1-p0)*s+A(0,-.12,.0)*np.sin(s*np.pi))
        curves(np.array(T),.085,.08,th,'st')
    patch(12.2,-24.5,6.5,5.2,.18,gr); patch(-13.0,-27,5.6,6.4,-.22,og2); patch(16.8,-20.4,4.6,4.4,-.3,pbr('pt3','2f5a66',.8,weave=5))
    # chest harness
    for sx in(1,-1): S2.patch(lambda u,v,sx=sx:(sx*lerp(6.4,9.0,u),lerp(-20,-38,v)),6,26,dk,.6,.35)
    S2.patch(lambda u,v:(lerp(-9,9,u),lerp(-30.8,-33.0,v)),26,6,dk,.75,.35); p,n=S2.hit(0,-31.9,1.4); box(p,(5,1.2,3.4),st,.35); cyl(p+A(0,-.4,0),p+A(0,-1.0,0),1.0,pbr('btn','c0201a',.3,coat=.8))
    # neck ring
    t=np.linspace(0,2*np.pi,120)
    for z,R,r,m in((-14.6,11.0,1.25,st),(-13.0,10.6,.6,dk),(-16.4,11.8,1.0,dk)): tube(np.stack([np.sin(t)*R,-3.-np.cos(t)*R,z-1.6*np.cos(t)],1),r,m,18)
    for a in(-.9,-.3,.3,.9): p=A(np.sin(a)*12.1,-3-np.cos(a)*12.1,-14.6-1.6*np.cos(a)); box(p,(1.6,1.2,2.0),yel,.2,(0,0,a))
    # helmet
    pose=Pose(8,3,-5); C=A(0,-2.8,-1.9); Rr=A(13.2,14.2,13.4)
    def cols(q,P):
        k=np.clip(noise(P,.35,5)*.5+.5,0,1); c=srgb('e2dccf')[None]*(.82+.22*k)[:,None]; a=np.arctan2(q[:,0],-q[:,1]); s=(np.abs(q[:,0])<.20)&(q[:,2]>.2); c[s]=srgb('d9560f'); sc=np.clip(noise(P*np.array([.5,.5,4.]),1.1,9)-.62,0,1)*5; c=c*(1-.75*np.clip(sc,0,1))[:,None]+srgb('55504a')[None]*(.75*np.clip(sc,0,1))[:,None]; return c
    nu,nv=200,140; u,v=np.meshgrid(np.linspace(0,2*np.pi,nu,endpoint=False),np.linspace(0,np.pi,nv),indexing='ij'); q=np.stack([np.sin(v)*np.cos(u),np.sin(v)*np.sin(u),np.cos(v)],-1).reshape(-1,3); P=C+q*Rr; P[:,2]=np.maximum(P[:,2],-13.6)
    az=np.arctan2(q[:,0],-q[:,1]); el=np.arcsin(q[:,2]); sup=((np.abs(az)/1.18)**3.2+(np.abs(el-.04)/.60)**3.2)**(1/3.2); hole=sup<1.; i=np.arange(nu*nv).reshape(nu,nv); j=np.roll(i,-1,0); f=np.stack([i[:,:-1],i[:,1:],j[:,1:],j[:,:-1]],-1).reshape(-1,4); f=f[~hole[f].all(1)]; o=mesh('helm',pose(P),f,wh,attrs={'col':cols(q,P)}); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.8; m.offset=1
    b=np.linspace(0,2*np.pi,160); se=lambda k:np.stack([1.18*k*np.sign(np.cos(b))*np.abs(np.cos(b))**(2/3.2),.04+.60*k*np.sign(np.sin(b))*np.abs(np.sin(b))**(2/3.2)],1)
    def on(ae,k):
        k=np.asarray(k)[...,None] if np.ndim(k) else k; a,e=ae[:,0],ae[:,1]; return pose(C+np.stack([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)],1)*Rr*k)
    tube(on(se(1.0),1.045),.72,dk,16); tube(on(se(1.07),1.05),.28,st,10)
    vis=pbr('vis','8a96b4',.035,1.,coat=1,spec=1); 
    def V(u,v): r=np.sqrt(v); a=u*2*np.pi; ae=np.stack([1.2*r*np.sign(np.cos(a))*np.abs(np.cos(a))**(2/3.2),.04+.61*r*np.sign(np.sin(a))*np.abs(np.sin(a))**(2/3.2)],1); return on(ae,1.0-.0*v+.025*(1-v))
    grid(V,140,50,vis,'visor',0,1)
    # reflected golden shelf + star painted as emissive ghost inside the visor
    disc(on(A((-.42,.24)),1.032)[0],on(A((-.42,.24)),2.)[0]-pose(C),.42,emissive('star','fff2d8',14)); 
    for sx in(1,-1): c=pose(C+A(sx*12.8,0,.6)); d=pose(C+A(sx*15.0,0,.6)); cyl(c,d,3.6,dk,60,.3); cyl(c+(d-c)*.9,c+(d-c)*1.15,2.5,yel,60,.2); cyl(c+(d-c)*1.1,c+(d-c)*1.25,1.1,st)
    # lamp + antenna
    p=pose(C+A(8.0,-3.5,11.8)); box(p,(3.2,4.4,2.4),dk,.4,(0,.5,.1)); disc(p+A(-.2,-2.35,0),A(0,-1,0),.95,emissive('lmp','ffe2b0',14)); tube([pose(C+A(13.6,2,4)),pose(C+A(14.4,3,16.5))],[.2,.1],st,8); sphere(pose(C+A(14.4,3,16.7)),.38,emissive('r','ff3a20',8))
    # tether hose
    tube(smoothline([(9.5,-11,-19),(12.5,-15,-23),(12,-15.5,-30),(7,-14.5,-37)],50),1.0,dk,16,prof=lambda t,a:1+.10*np.sign(np.sin(t*150)))
    rim('ff7a24',.95,.8,keyc='fff0dc',key=.85,fill=.16,c2='5ab0ff'); [setattr(o,'visible_glossy',False) for o in bpy.context.scene.objects if o.type=='LIGHT' and o.location.y<-50]; camera(25,2,(.6,-3,-6.6),52,focus=(2,-16,0),fstop=4.); return .1
CH=dict(hob=hob,gasket=gasket,qm=qm,hire=hire)
