from props import *
D={k:M() for k in('floor','walls_n','walls_low','galley','bar','bridge','workshop','quiet','stern','dock','bunks')}
COL=[];LIGHTS=[];SMOKE=[];PROPS=[];NICHES=[]
WARM=(1,.52,.2);AMB=(1,.4,.11);FIRE=(1,.3,.06);CYAN=(.2,.75,1);PINK=(1,.16,.42);RED=(1,.09,.05);GRN=(.2,1,.4);PALE=(.75,.88,1);GOLD=(1,.62,.28)
def col(x0,y0,x1,y1,h=1.,wall=False): COL.append(dict(x0=round(x0,3),y0=round(y0,3),x1=round(x1,3),y1=round(y1,3),wall=wall,h=h))
def cc(x,y,r,h=1.): COL.append(dict(x=x,y=y,r=r,wall=False,h=h))
def light(x,y,z,r,c,i,fl=0.,tag='lamp'): LIGHTS.append(dict(x=round(x,3),y=round(y,3),z=round(z,3),r=r,color=list(c),i=i,flicker=fl,tag=tag))
def smoke(x,y,z,r=.2,rate=1.,tag='steam'): SMOKE.append(dict(x=x,y=y,z=z,r=r,rate=rate,tag=tag))
def prop(mesh,x,y,z,rz=0,s=1): PROPS.append(dict(mesh=mesh,x=round(x,3),y=round(y,3),z=round(z,3),rz=rz,s=s))
HX,HY,HR=-17,-7,2.2; BAY=(-2.5,-12.5,2.5,-8.5)

# =============================================================== FLOOR
def near(x0,x1,y0,y1,g=.3):
    for c in COL:
        a=(c['x']-c['r'],c['x']+c['r'],c['y']-c['r'],c['y']+c['r']) if 'r' in c else (c['x0'],c['x1'],c['y0'],c['y1'])
        if x1>a[0]-g and x0<a[1]+g and y1>a[2]-g and y0<a[3]+g:return True
    return False
def strip(m,x0,x1,y0,y1,mat,ny=1,nx=1,rnd=.12,z=0,jit=.1,seg=.95,**k):
    """one board/plate: shallow pillowed edges"""
    if near(x0,x1,y0,y1):seg=.5   # spend vertices (= AO samples) only where furniture meets floor
    else:seg=9
    nx=max(1,int(round((x1-x0)/seg)));ny=max(1,int(round((y1-y0)/seg)));g=.012
    V=[];N=[]
    for j in range(ny+1):
        for i in range(nx+1):
            V.append((x0+g+(x1-x0-2*g)*i/nx,y0+g+(y1-y0-2*g)*j/ny,z));N.append((-rnd if i==0 else rnd if i==nx else 0,-rnd if j==0 else rnd if j==ny else 0,1))
    T=[]
    for j in range(ny):
        for i in range(nx):a=j*(nx+1)+i;T+=[(a,a+1,a+nx+2),(a,a+nx+2,a+nx+1)]
    m.raw(V,unit(N),T,mat,jit=jit,**k)
def planks(m,x0,x1,y0,y1,w=.34,mats=('plank','wood','woodd'),wt=(6,2,2),L=(1.4,2.8),dirx=True):
    n=int(round(((y1-y0) if dirx else (x1-x0))/w));w=((y1-y0) if dirx else (x1-x0))/n
    for j in range(n):
        a,b=(x0,x1) if dirx else (y0,y1);p=a
        first=True
        while p<b-1e-6:
            q=min(b,p+(U(.5,2) if first else U(*L)));first=False
            if b-q<.4:q=b
            mt=rng.choices(mats,wt)[0]
            if dirx: strip(m,p,q,y0+j*w,y0+(j+1)*w,mt)
            else: strip(m,x0+j*w,x0+(j+1)*w,p,q,mt)
            p=q
def tiles(m,x0,x1,y0,y1,s,mats,check=True,skip=None,seg=.6,jit=.07,rivet=None):
    nx=max(1,int(round((x1-x0)/s)));ny=max(1,int(round((y1-y0)/s)));sx=(x1-x0)/nx;sy=(y1-y0)/ny
    for j in range(ny):
        for i in range(nx):
            a,b=x0+i*sx,y0+j*sy
            if skip and skip(a,b,a+sx,b+sy):continue
            mt=mats[(i+j)%len(mats)] if check else rng.choice(mats)
            strip(m,a,a+sx,b,b+sy,mt,seg=seg,jit=jit)
            if rivet:
                for u in(.09,.91):
                    for v in(u,):m.raw([(a+sx*u+.03*cos(t),b+sy*v+.03*sin(t),.004) for t in(.5,2.6,4.7)],[(0,0,1)]*3,[(0,1,2)],rivet)
def hazard(m,x0,x1,y0,y1,z=.006,s=.22):
    """yellow/black chevrons along the longer side"""
    lx=(x1-x0)>=(y1-y0);L=(x1-x0) if lx else (y1-y0);n=int(round(L/s));s=L/n
    for i in range(n):
        mt='mustard' if i%2 else 'dark';a=i*s;b=a+s;k=s*.0
        if lx:m.quad((x0+a,y0,z),(x0+b,y0,z),(x0+b,y1,z),(x0+a,y1,z),mt,jit=.12)
        else:m.quad((x0,y0+a,z),(x1,y0+a,z),(x1,y0+b,z),(x0,y0+b,z),mt,jit=.12)
def floors():
    m=D['floor']
    def under(x0,x1,y0,y1):
        x0-=.15 if x0!=2.5 else 0;x1+=.15 if x1!=-2.5 else 0;y0-=.02;y1+=.02;m.quad((x0,y0,-.02),(x1,y0,-.02),(x1,y1,-.02),(x0,y1,-.02),'gap',jit=0)
    under(-8,8,-6,7);under(9,23,-6,8);under(-23,-9,-1,12);under(-7,7,8,13);under(9,23,-12,-7);under(-8,-2.5,-13,-7);under(2.5,8,-13,-7);under(-2.5,2.5,-8.5,-7);under(-2.5,2.5,-13,-12.5)
    under(-23,HX-2.72,-12,-2);under(HX+2.72,-9,-12,-2);under(HX-2.7,HX+2.7,-12,HY-2.7);under(HX-2.7,HX+2.7,HY+2.7,-2)
    # commons: planks, galley corner in checker tile
    planks(m,-8,8,-6,3.7);tiles(m,-8,-1.4,3.7,7,.66,('creamd','teald'));planks(m,-1.4,8,3.7,7);m.box(-4.7,3.7,-.005,6.6,.06,.02,'brass',.004);m.box(-1.4,5.35,-.005,.06,3.3,.02,'brass',.004)
    # bridge
    tiles(m,9,23,-6,8,1.,('teald','hull','teald','iron'),False,rivet=None,jit=.05)
    for r in(2.35,2.75): m.tube([(15+r*cos(a),1+r*sin(a),.0) for a in np.arange(36)*PI/18],.025,'brass',4,closed=True)
    for i in range(16): a=i*PI/8;m.box(15+2.55*cos(a),1+2.55*sin(a),-.01,.34 if i%2 else .2,.05,.025,'brass',.004,rz=a)
    # workshop
    tiles(m,-23,-9,-1,12,1.,('iron','hulld','steeld','iron'),False,rivet='steel',jit=.08)
    hazard(m,-14.2,-9.8,8.5,8.72);hazard(m,-14.2,-14.0,8.72,12);hazard(m,-11.9,-9.7,2.75,2.93);hazard(m,-19.9,-19.7,1.4,4.6)
    # quiet: black slate and brass inlay
    tiles(m,-7,7,8,13,.7,('dark','black','navy'),False,jit=.12)
    # stern: wet gratings
    def sk(a,b,c,d): return c>HX-2.69 and a<HX+2.69 and d>HY-2.69 and b<HY+2.69
    for (a,b,c,d) in((-23,HX-2.7,-12,-2),(HX+2.7,-9,-12,-2),(HX-2.7,HX+2.7,-12,HY-2.7),(HX-2.7,HX+2.7,HY+2.7,-2)): tiles(m,a,b,c,d,1.1,('steeld','teald','iron'),False,jit=.1)
    n=40;a=np.arange(n)*2*PI/n
    def ring(r0,r1,sq,z,mat,alt=None):
        for i in range(n):
            a0,a1=a[i],a[i]+2*PI/n
            def pt(r,t,s=False):
                if s: k=1/max(abs(cos(t)),abs(sin(t)));return(HX+r*k*cos(t),HY+r*k*sin(t),z)
                return(HX+r*cos(t),HY+r*sin(t),z)
            m.quad(pt(r0,a0),pt(r1,a0,sq),pt(r1,a1,sq),pt(r0,a1),(alt if alt and (i//1)%2 else mat),jit=.08)
    ring(2.62,2.76,True,-.004,'steeld','iron');ring(2.45,2.63,False,.004,'mustard','dark')
    # dock: big plates around the bay
    for (p,q,r,s) in((-8,-2.5,-13,-7),(2.5,8,-13,-7),(-2.5,2.5,-8.5,-7),(-2.5,2.5,-13,-12.5)):tiles(m,p,q,r,s,1.1 if q-p>3 or 1 else .5,('hull','iron','steeld'),False,rivet='steel',jit=.07)
    x0,y0,x1,y1=BAY;w=.24
    hazard(m,x0-w,x1+w,y1,y1+w);hazard(m,x0-w,x0,y0,y1);hazard(m,x1,x1+w,y0,y1);hazard(m,x0-w,x1+w,y0-w,y0)
    # bunks: planks + tiled wet corner
    planks(m,9,16,-12,-7,.3,('woodl','wood','plank'),(3,4,3),dirx=False);tiles(m,16,23,-12,-7,.58,('teall','cream','teal'),False,jit=.08)
    # door sills
    for (p,q,r,s) in DOORS:
        m.box((p+q)/2,(r+s)/2,-.04,q-p+.04,s-r+.04,.045,'steeld',.01);lx=(q-p)>(s-r)
        for i in range(5):
            if lx:m.box((p+q)/2,r+(i+.5)*(s-r)/5,.0,q-p-.2,.07,.015,'brassd',.004)
            else:m.box(p+(i+.5)*(q-p)/5,(r+s)/2,.0,.07,s-r-.2,.015,'brassd',.004)
DOORS=[(-1.3,1.3,7,8),(8,9,0,2.6),(-9,-8,-.6,2.),(-5.8,-3.2,-7,-6),(-13.5,-10.9,-2,-1),(-9,-8,-10.8,-8.2),(8,9,-10.8,-8.2),(10.5,13.1,-7,-6)]

# =============================================================== WALLS
def wall_n(x0,x1,y,h,up='rust',lo='teal',thick=.3,back=1.,det=True):
    m=D['walls_n'];n=max(1,int(round((x1-x0)/1.25)));w=(x1-x0)/n
    col(x0,y,x1,y+back,h,True)
    for i in range(n):
        c=x0+(i+.5)*w
        m.box(c,y+thick/2,0,w,thick,h-.05,'hulld',.0);m.box(c,y-.035,0,w,.09,.16,'dark',.02);m.box(c,y-.02,.16,w-.05,.06,.74,lo,.02)
        m.box(c,y-.035,.9,w,.1,.07,'brass',.015);m.box(c,y-.012,.99,w-.09,.05,h-1.18,up,.02)
        m.box(c-w/2,y-.03,.97,.1,.1,h-1.1,up+'d' if up+'d' in MATS else up,.02)
        for q in range(2):m.box(c-w/2,y-.085,1.08+q*(h-1.42),.045,.02,.045,'brass',0)
        m.box(c,y+thick/2-.02,h-.1,w,thick+.1,.1,'steeld',.02)
    m.box((x0+x1)/2,y+thick+.02,h-.0,x1-x0,.05,.05,'brassd',.01)
def ledge(x0,x1,y0,y1,h=.5,body='teald',top='plank',wall=True,collide=True):
    m=D['walls_low'];lx=(x1-x0)>=(y1-y0);L=(x1-x0) if lx else(y1-y0);n=max(1,int(round(L/1.5)));s=L/n
    if collide:col(x0,y0,x1,y1,h,wall)
    for i in range(n):
        if lx:cx,cy,sx,sy=x0+(i+.5)*s,(y0+y1)/2,s,y1-y0
        else:cx,cy,sx,sy=(x0+x1)/2,y0+(i+.5)*s,x1-x0,s
        m.box(cx,cy,0,sx-.02,sy-.02,h-.06,body,.02)
        m.box(cx,cy,h-.07,sx+(.0 if lx else .06),sy+(.06 if lx else 0),.07,top,.02,jit=.1)
        if lx and sy>.3:
            m.box(cx,y0-.012,.17,sx*.7,.03,h-.32,'rust' if body!='rustd' else 'teal',.012)
    m.box((x0+x1)/2,(y0+y1)/2,0,x1-x0,y1-y0+(.03 if lx else 0),.1,'dark',0)
    if lx:
        for yy in(y0-.005,y1+.005):m.box((x0+x1)/2,yy,h-.0,x1-x0,.05,.03,'brass',.01)
    else:
        for xx in(x0+.02,x1-.02):m.box(xx,(y0+y1)/2,h-.0,.05,y1-y0,.03,'brass',.01)
def doorframe(x0,x1,y0,y1,tall,lamp=None):
    m=D['walls_n'];lx=(x1-x0)>(y1-y0)
    if lx:
        for x,s in((x0,1),(x1,-1)):
            m.box(x-s*.07,y0+.1,0,.24,.5,tall,'teald',.04);m.box(x-s*.07,y0-.16,0,.28,.06,.25,'brassd',.015);m.box(x-s*.07,y0+.1,tall-.02,.32,.56,.1,'brass',.03)
            with m.at(x-s*.07,y0+.05,tall+.08):lantern(m,1.15)
    else:
        for y,s in((y0,1),(y1,-1)):
            m.box((x0+x1)/2,y-s*.07,0,.62,.22,.95,'teald',.04);m.box((x0+x1)/2,y-s*.07,.93,.7,.3,.09,'brass',.03)
        with m.at((x0+x1)/2,y1+.07,1.02):lantern(m,1.15)
        light((x0+x1)/2,y1+.07,1.2,.18,WARM,1.1,.12,'door')
        return
    light((x0+x1)/2,y0-.1,tall+.1,.3,WARM,1.3,.1,'door')
def walls():
    H=2.2;T=2.6
    wall_n(-8,-1.3,7,H);wall_n(1.3,8,7,H);wall_n(-23,-9,12,T,'rust','teald');wall_n(-7,7,13,T,'plum','dark')
    wall_n(-23,-13.5,-2,H,'teal','rustd');wall_n(-10.9,-9,-2,H,'teal','rustd');wall_n(-8,-5.8,-7,H,'cream','rust');wall_n(-3.2,8,-7,H,'cream','rust')
    wall_n(9,10.5,-7,H,'mustard','teal');wall_n(13.1,23,-7,H,'mustard','teal')
    # ledges behind the tall walls
    for x0,x1,y in((-8,-1.3,7),(1.3,8,7),(-23,-13.5,-2),(-10.9,-9,-2),(-8,-5.8,-7),(-3.2,8,-7),(9,10.5,-7),(13.1,23,-7)):ledge(x0,x1,y+.32,y+1,.5,collide=False)
    # verticals between rooms
    for y0,y1 in((2.,8),(-8.2,-.6),(-13,-10.8)):ledge(-9,-8,y0,y1)
    for y0,y1 in((2.6,8),(-8.2,0),(-13,-10.8)):ledge(8,9,y0,y1)
    ledge(-24,-23,-13,13,top='steeld',body='rustd');ledge(23,24,-13,-6.6,top='steeld',body='rustd')
    ledge(-23,-9,-13,-12,top='steeld',body='rustd');ledge(9,23,-13,-12,top='steeld',body='rustd');ledge(-8,8,-13.5,-13,top='steeld',body='rustd')
    ledge(-9,-7,8,13,top='steeld',body='rustd');ledge(7,8,8,13.3,top='steeld',body='rustd');ledge(-23,-9,12.32,13,.5,top='steeld',collide=False)
    ledge(23,24,-6.6,8.6,.6,top='plank',body='navy')
    for d in DOORS:doorframe(*d,2.3)
    m=D['walls_n']
    # bridge window: sill + bronze mullions, sky left open for the engine
    ledge(9,23,8,8.6,.7,top='plank',body='navy')
    for i in range(8):
        x=9+i*2;m.box(x,8.35,.68,.16,.3,1.95,'teald',.04);m.box(x,8.18,.72,.07,.06,1.85,'brass',.015)
        if i<7:
            m.quad((x+.35,8.4,.8),(x+.5,8.4,.8),(x+1.35,8.4,2.4),(x+1.2,8.4,2.4),'glass',emis=36,jit=0);m.quad((x+.62,8.4,.8),(x+.67,8.4,.8),(x+1.52,8.4,2.4),(x+1.47,8.4,2.4),'glass',emis=36,jit=0)
    m.box(16.05,8.35,2.58,14.4,.4,.14,'teald',.04);m.box(16.05,8.14,2.6,14.3,.05,.06,'brass',.015);m.box(16.05,8.33,1.62,14,.1,.06,'teald',.015)
    for i in range(8):
        y=-6.4+i*2.13;m.tube([(23.5,y,.55),(23.75,y,1.),(23.7,y,1.5),(23.35,y,1.85)],[(.1,.07)]*4,'teald',6,smooth=2);m.ell(23.35,y,1.85,.06,.06,.06,'brass',7,5)
    for z,x in((1.05,23.74),(1.8,23.4)):m.tube([(x,-6.4,z),(x,8.5,z)],.035,'brass',6)
    # exterior skirt: hull plates, ribs, portholes, the name
    m=D['walls_low']
    def skirt(x0,x1,y):
        n=int((x1-x0)/1.9);w=(x1-x0)/n
        for i in range(n):
            c=x0+(i+.5)*w;m.box(c,y+.1,-1.7,w-.03,.3,2.1,rng.choice(['rustd','rust','hull','rustd']),0,jit=.12);m.box(c-w/2,y-.06,-1.75,.12,.16,2.15,'iron',0)
            if i%2==1 and abs(c)>8.3:
                with m.at(c,y-.05,-.5,rx=PI/2):m.lathe(0,0,0,[(.27,0),(.27,.05),(.2,.07),(.19,.03),(0,.03)],'brass',14);m.cyl(0,0,.03,.18,.012,'e_warm',12,0,emis=170)
        m.tube([(x0,y-.12,.3),(x1,y-.12,.3)],.05,'brassd',6);m.box((x0+x1)/2,y-.02,-1.9,x1-x0,.5,.2,'dark',.05)
    skirt(-24,-8,-13.02);skirt(8,24,-13.02);skirt(-8.2,8.2,-13.55)
    with m.at(0,-13.66,-1.05):text(m,'SECOND HELPING',.6,.92,.078,'cream',.42,seg=4,emis=70)
    for s in(-1,1):
        n=9
        for i in range(n):
            y=-13+(i+.5)*26/n
            m.box(s*24.08,y,-1.6,.25,26/n-.03,2.0,rng.choice(['rustd','hull','rust']),0,jit=.1)
    # odds and ends on ledges
    def put(x,y,f,z=.53,rz=0,*a,**k):
        with m.at(x,y,z,rz):f(m,*a,**k)
    spots=[(-8.5,5.6,0,1.2),(-8.5,3.,3,1.),(-8.5,-1.6,0,1.1),(-8.5,-4.3,1,1.1),(8.5,3.6,0,1.1),(8.5,6.8,4,1.1),(8.5,-1.2,0,1.2),(8.5,-3.6,2,1.2),(8.5,-5.4,3,1.1),(-6.9,7.68,3,.8),(3.,7.68,0,.8),(6.2,7.68,1,.8),(-20,-1.35,1,.9),(-15.5,-1.35,2,1.),
      (14.6,-6.35,0,.9),(20.8,-6.35,3,.9),(23.5,-9,4,1.1),(23.5,-11.4,0,1.),(10.6,-12.5,1,1.),(20,-12.5,3,1.),(-23.5,6,2,1.2),(-23.5,1.2,0,1.),(-7.9,9,0,1.),(-7.9,12.2,1,1.1),(5,-6.35,0,.8),(23.4,-5.9,0,.9),(23.4,.2,2,.8),(9.6,8.3,0,.8),(-8.5,-12,3,1.)]
    for x,y,k,s in spots:put(x,y,plant,.6 if x>23 and y>-6.6 else (.73 if y>8.2 and x>8 else .53),U(0,6),k,s)
    for x,y,c in((-8.4,4.4,'red'),(8.35,4.6,'mustard'),(-8.35,-3.,'teall'),(8.6,-2.5,'pink'),(-4,-6.4,'cream') if 0 else (1.5,-6.3,'cream'),(23.4,2,'red')):put(x,y,mug,.53 if x<23 else .6,U(0,6),c)
    for x,y in((-8.5,6.6),(-23.5,8.5)):put(x,y,toolbox,.53,1.3)
    put(-23.5,-4,cablecoil,.53);put(-23.45,-9,barrel,.53,0,.25,.5,'orange');put(8.5,-7.2,toolbox,.53,1.4,'teal');put(-12,-12.45,cablecoil,.53,0,.24,'teall')
    put(-8.55,-5.6,crate,.53,1.5,.5,.4,.35);put(-20.5,-12.5,crate,.53,.1,.6,.5,.4);put(-14,12.7,crate,.53,0,.6,.45,.4)
    with m.at(8.5,-4.5,.53,PI/2):books(m,7)
    with m.at(-8.6,.0 if 0 else -2.4,.53,PI/2):books(m,6)
    # hull furniture on the outer decks: hatches, vents, a solar panel, aerials
    for x,y in((-18.2,-12.5),(12.6,-12.5),(17.2,-12.5),(3.4,-13.25)):m.box(x,y,.52,.9,.6 if y>-13 else .36,.06,'steeld',.03);m.box(x,y,.58,.6,.36 if y>-13 else .2,.04,'rust',.0);m.box(x-.22,y,.62,.05,.24,.04,'brass',0)
    for x in(-16.2,-10.4,14.9,22.):m.cyl(x,-12.5,.52,.2,.16,'hull',12);m.cyl(x,-12.5,.68,.28,.06,'steeld',12)
    for i in range(4):m.box(-12.9+i*.0 if 0 else 18.55+i*.36,-12.5,.6,.33,.7,.03,'navy',0,col='2b4f8f');
    m.box(19.1,-12.5,.53,1.5,.78,.06,'steel',0)
    m.tube([(-22.8,-12.2,.58),(-9.4,-12.2,.58)],.045,'copper',6);m.tube([(9.4,-12.8,.58),(23.4,-12.8,.58)],.045,'copper',6);m.tube([(-23.75,-12.8,.58),(-23.75,12.6,.58)],.045,'copper',6)
    m=D['walls_n']
    # wall furniture on the north faces
    m=D['walls_n'];C_=['e_bulb','e_amber','e_pink','e_cyan','e_bulb','e_green']
    string_lights(m,(-7.9,6.9,2.15),(-1.5,6.9,2.15),13,.22,C_);string_lights(m,(1.5,6.9,2.15),(4.1,6.9,2.15),6,.16,C_);string_lights(m,(13.3,-7.1,2.15),(22.8,-7.1,2.15),18,.25,('e_bulb','e_amber'))
    string_lights(m,(-22.8,-2.1,2.15),(-13.7,-2.1,2.15),14,.25,('e_cyan','e_bulb','e_green'))
    pipe(m,[(-22.9,11.85,2.35),(-14.2,11.85,2.35),(-14.2,11.85,1.7)],.07,'copper');pipe(m,[(-22.9,11.83,2.15),(-15,11.83,2.15),(-15,11.83,.1)],.045,'steel')
    pipe(m,[(-22.8,-2.12,1.9),(-19.5,-2.12,1.9),(-19.5,-2.12,.2)],.05,'copper');pipe(m,[(-3.1,-7.13,2.),(7.9,-7.13,2.)],.055,'steel');pipe(m,[(13.4,-7.12,1.95),(18,-7.12,1.95),(18,-7.12,1.2),(18,-7.8,1.2)],.05,'copper')
    pipe(m,[(1.45,6.86,1.95),(4.,6.86,1.95),(4.,6.86,.1)],.05,'copper')
    def on(x,y,z,f,*a,**k):
        with m.at(x,y,z):f(m,*a,**k)
    on(-17,11.94,1.25,vent,.8,.5);on(-21.7,11.94,1.3,poster,.6,.8,'cream',0);on(-10.0,11.94,1.3,valvebox);on(-18.6,11.94,1.6,gauge,.13,1.);on(-18.2,11.94,1.5,gauge,.1,2.);on(-15.4,11.94,1.2,valve,.13)
    on(2.1,6.95,1.15,poster,.7,.6,'woodd',2);on(3.25,6.95,1.1,poster,.5,.75,'teall',1);on(-21.6,-2.06,1.15,poster,.6,.75,'navy',0);on(-10,-2.06,1.15,vent,.7,.45)
    on(-7.,-7.06,1.1,poster,.6,.8,'mustard',1);on(-2.4,-7.06,1.15,valvebox);on(-1.2,-7.06,1.5,gauge,.14,.6);on(-.8,-7.06,1.4,gauge,.1,2.4);on(.3,-7.06,1.05,poster,.9,.7,'red',1);on(1.6,-7.06,1.3,vent,.7,.4)
    on(9.8,-7.06,1.1,poster,.6,.75,'pink',0);on(19,-7.06,1.2,poster,.5,.7,'plum',0);on(-21,-2.1,1.5,valve,.12)
    for x,y,z in((-6.4,6.95,1.7),(2.7,6.95,1.75) if 0 else (3.6,6.95,1.75),(-22.4,11.95,2.),(-16,11.95,2.),(-22.4,-2.05,1.7),(-14.3,-2.05,1.7),(6.9,-7.05,1.75),(-6.3 if 0 else -7.7,-7.05,1.75),(14.,-7.05,1.7),(22.4,-7.05,1.7)):
        on(x,y,z,sconce)
        if x in(-6.4,-22.4,22.4,-7.7) and z!=1.7 or x in(22.4,):light(x,y-.3,z,.16,WARM,1.2,.06,'sconce')

# =============================================================== COMMONS
def galley():
    m=D['galley']
    # --- HOB
    with m.at(-3.5,6.3):
        for x in(-.85,.85):
            for y in(-.4,.45):m.lathe(x,y,0,[(.05,0),(.09,.03),(.06,.09),(.1,.17)],'brass',10)
        def body(u,P): return P
        m.box(0,.05,.16,2.1,1.15,.98,'enamel',.1);m.box(0,.05,.14,2.16,1.2,.1,'teal',.03);m.box(0,.03,1.1,2.24,1.28,.1,'teal',.045)
        # mouth: a broad warm smile
        def smile(rx,rz,y,mat,h,zc=.66,em=None):
            a=np.linspace(PI*1.0,PI*2.0,13);p=[(rx*cos(t),rz*sin(t)) for t in a]+[(rx*.96*cos(t),rz*.32*sin(t)) for t in np.linspace(.12,PI-.12,7)]
            with m.at(0,y,zc,rx=PI/2):m.poly(p,h,mat,0,.012,jit=0,**({} if em is None else {'emis':em}))
        smile(.78,.42,-.5,'brass',.075);smile(.7,.355,-.55,'dark',.045);smile(.655,.32,-.575,'e_fire',.03)
        for i in range(7):
            x=-.48+i*.16;zz=.27+.07*abs(i-3)*.55;m.box(x,-.625,.66-.30+.012*abs(i-3)**2,.06,.03,.33-.012*abs(i-3)**2,'iron',.01)
        m.ell(0,-.62,.44,.3,.03,.075,'e_core',10,5)
        m.tube([(-.62,-.6,.86),(-.5,-.72,.84),(0,-.76,.8),(.5,-.72,.84),(.62,-.6,.86)],.035,'brass',8,smooth=2)
        for s in(-1,1):m.ell(s*.86,-.53,.7,.1,.035,.08,'pink',10,5)
        # sloped brow panel with dial eyes
        with m.at(0,-.5,1.17,rx=-.75):
            m.box(0,.02,-.02,2.0,.12,.52,'enamel',.04);m.box(0,.0,-.04,2.06,.14,.05,'brass',.015)
            for s in(-1,1):
                with m.at(s*.42,-.04,.26,rx=PI/2):
                    m.lathe(0,0,0,[(.25,0),(.25,.05),(.215,.075),(.2,.05),(0,.05)],'brass',20);m.cyl(0,0,.05,.195,.012,'white',18,0,emis=90,jit=0)
                    for q in range(9):t=-.6+q*.53;m.box(.165*cos(t),.165*sin(t),.06,.04,.014,.006,'dark',0,rz=t)
                    m.lathe(s*-.035,-.03,.06,[(.095,0),(.095,.02),(.07,.035),(0,.035)],'dark',14);m.cyl(s*-.035+.035,.012,.09,.027,.012,'e_bulb',8,0)
                with m.at(s*.42,-.1,.5,ry=s*.28):m.box(0,0,0,.4,.07,.075,'rust',.03)
            for x in(-.1,0,.1):m.cyl(x,0,0,.001,.001,'brass',3,0) if 0 else None
            for x in(-.85,-.0,.85):
                with m.at(x,-.05,.16,rx=PI/2):m.cyl(0,0,0,.06,.06,'red',10,.015);m.box(0,.0,.06,.02,.1,.015,'cream',0)
        # top burners, pots
        for x,y in((-.62,.3),(.0,.36),(.62,.3)):
            m.lathe(x,y,1.2,[(.22,0),(.22,.02),(.16,.03),(0,.03)],'iron',14)
        with m.at(-.62,.3,1.23):m.lathe(0,0,0,[(.2,0),(.23,.03),(.23,.3),(.245,.31),(.2,.31),(.19,.24),(0,.24)],'copper',16);m.cyl(0,0,.24,.19,.012,'orange',12,0);[m.box(s*.27,0,.22,.1,.08,.025,'brass',.008) for s in(-1,1)]
        with m.at(.62,.3,1.23):m.lathe(0,0,0,[(.14,0),(.19,.05),(.17,.15),(.08,.22),(0,.23)],'red',14,split=50);m.ell(0,0,.25,.03,.03,.03,'brass',6,4);m.tube([(.15,0,.1),(.25,0,.17),(.28,0,.22)],[.035,.025,.02],'red',6);m.tube([(-.13,0,.17),(-.08,0,.34),(.08,0,.34),(.13,0,.17)],.016,'woodd',5,smooth=2)
        with m.at(0,.36,1.23):m.lathe(0,0,0,[(.18,0),(.21,.03),(.2,.05),(.18,.06),(.17,.02),(0,.02)],'iron',14);m.box(0,-.32,.03,.045,.26,.025,'iron',.008);m.ell(.03,.02,.03,.08,.07,.012,'white',9,4);m.ell(.03,.02,.045,.032,.032,.02,'e_core',7,4,emis=90)
        pipe(m,[(.8,.55,1.15),(.8,.55,2.55)],.13,'iron',seg=12);m.lathe(.8,.55,2.5,[(.2,0),(.2,.06),(.12,.16),(0,.16)],'brass',12)
        m.tube([(-1.12,-.62,1.0),(1.12,-.62,1.0)],.022,'brass',6)
        with m.at(-.95,-.635,.98):m.grid(lambda u,v:((u-.5)*.3,-.03-.015*sin(u*9),-.42*(1-v)),4,2,'cream',vcol=lambda u,v:.9+.12*sin(u*9))
        for i in range(2):m.quad((-.95-.15,-.685,.62+i*.07),(-.95+.15,-.685,.62+i*.07),(-.95+.15,-.685,.655+i*.07),(-.95-.15,-.685,.655+i*.07),'red')
    col(-4.65,5.62,-2.35,7,1.2);prop('hob_lid',-4.12,6.6,1.545);light(-3.5,5.45,.6,.4,FIRE,2.2,.35,'hob');smoke(-4.12,6.55,1.7,.15,.8,'pot');smoke(-2.7,6.85,2.7,.12,.5,'flue')
    # counters
    def counter(x0,x1,front='teal',top='woodl'):
        w=x1-x0;m.box((x0+x1)/2,6.6,.1,w,.75,.78,front,.02);m.box((x0+x1)/2,6.62,0,w-.06,.65,.1,'dark',0);m.box((x0+x1)/2,6.57,.88,w+.04,.84,.07,top,.02);n=max(1,int(round(w/.65)))
        for i in range(n):c=x0+(i+.5)*w/n;m.box(c,6.215,.16,w/n-.07,.03,.66,front if i%2 else 'teall',.012);m.box(c,6.18,.66,.2,.03,.03,'brass',.008)
        col(x0,6.18,x1,7,.95)
    counter(-7.1,-4.72);counter(-2.3,-1.55)
    m.box(-7.58,6.5,0,.8,.9,1.75,'mustard',.09);m.box(-7.58,6.03,.62,.7,.05,1.08,'yellow',.03);m.box(-7.58,6.03,.08,.7,.05,.48,'yellow',.03);m.tube([(-7.3,5.99,.8),(-7.3,5.95,.85),(-7.3,5.95,1.25),(-7.3,5.99,1.3)],.018,'steel',6);col(-8,6.,-7.15,7,1.75)
    for i in range(8):m.box(-7.75+U(-.1,.35),5.995,U(.75,1.55),.09,.01,.08,rng.choice(['red','teall','cream','pink','navy']),0,ry=U(-.4,.4))
    with m.at(-7.7,6.6,1.75):plant(m,3,1.1,'red')
    with m.at(-7.4,6.5,1.75):crate(m,.3,.3,.2)
    # sink, board, jars
    m.box(-6.5,6.6,.93,.62,.5,.03,'steel',.01);m.box(-6.5,6.6,.945,.52,.4,.02,'dark',.004);m.tube([(-6.5,6.85,.95),(-6.5,6.85,1.25),(-6.5,6.72,1.33),(-6.5,6.62,1.24)],.022,'brass',7,smooth=2)
    m.box(-5.65,6.5,.95,.5,.34,.03,'wood',.01,rz=.1)
    for i in range(5):m.ell(-5.8+i*.07,6.48+.02*(i%2),.99,.035,.035,.03,'orange' if i<3 else 'greenl',7,4)
    m.box(-5.45,6.45,.985,.3,.045,.012,'steel',0,rz=.5)
    for i,c in enumerate(['red','mustard','creamd','greend','orange']):
        with m.at(-5.05-i*.0,0,0):pass
        m.cyl(-6.02+i*.17 if i<2 else -5.3+i*.13,6.87,.95,.06,.17,c,8,.01);m.cyl(-6.02+i*.17 if i<2 else -5.3+i*.13,6.87,1.12,.045,.03,'woodl',7,0)
    with m.at(-1.95,6.65,.95):plant(m,0,.9,'cream')
    with m.at(-2.2,6.4,.95):mug(m,'red')
    # hanging pans + shelf with mugs over the counter
    m.box(-5.9,6.88,1.52,2.2,.22,.045,'wood',.012)
    for i in range(5):
        with m.at(-6.75+i*.2,6.85,1.565,U(0,6)):mug(m,rng.choice(['cream','red','teall','mustard','pink']))
    with m.at(-5.6,6.88,1.565):books(m,9,.22,.15)
    for i,(c,r) in enumerate((('copper',.15),('iron',.18),('copper',.12))):
        with m.at(-6.6+i*.42,6.86,1.2,rx=PI/2):m.lathe(0,0,0,[(r*.85,0),(r,.07),(r*.93,.07),(r*.8,.015),(0,.015)],c,12);m.box(0,r+.09,.04,.03,.2,.018,'iron',0)
    # --- TABLE
    with m.at(-2,1):
        rug(m,6.2,3.6,['7a2a26','c08a42','1f4a50','a5452f'],0,.27)
        for i in range(4):m.box(0,-.45+i*.3,.74,4.6,.285,.07,rng.choice(['wood','plank','woodl']),.016,jit=.1)
        for x in(-1.95,1.95):
            m.box(x,0,.05,.12,.85,.1,'woodd',.02);m.box(x,0,.1,.14,.3,.6,'woodd',.03);m.box(x,0,.66,.12,1.1,.08,'woodd',.02)
        m.box(0,0,.3,3.8,.08,.12,'woodd',.02)
        for s in(-1,1):
            m.box(0,s*1.0,.42,4.2,.36,.06,'plank',.02);[m.box(x,s*1.,0,.1,.3,.43,'woodd',.02) for x in(-1.7,0,1.7)]
        with m.at(-1.2,-1.,.48):cushion(m,.42,.36,.09,'red',.1)
        with m.at(.9,1.,.48):cushion(m,.42,.36,.09,'teall',-.1)
        with m.at(1.6,-1.,.48):cushion(m,.42,.36,.09,'mustard',.2)
        def tb(x,y,f,*a,rz=0,**k):
            with m.at(x,y,.81,rz):f(m,*a,**k)
        def plate(m,food=1):
            m.lathe(0,0,0,[(.08,0),(.16,.022),(.15,.026),(.08,.01),(0,.01)],'cream',14,split=60)
            if food:m.ell(.02,.02,.02,.07,.06,.03,'orange',8,4);m.ell(-.05,-.02,.02,.05,.05,.025,'greenl',7,4)
        for x,y,f in((-1.6,-.36,1),(-.6,-.36,0),(.5,-.36,1),(1.5,.34,1),(-.9,.36,1),(.3,.38,0)):
            tb(x,y,plate,f);m.box(x+.21,y,.812,.018,.17,.008,'steel',0);tb(x+.24,y+.15,mug,rng.choice(['red','cream','teall','mustard']),rz=U(0,6))
        tb(0,0,candle,.16);tb(.13,.05,candle,.1);tb(-.12,.04,candle,.12);tb(-1.95,.2,bottle,'greend',.36,.055,'cream');tb(1.0,0,bottle,'redd',.32,.05,'mustard');tb(2.0,-.25,lantern,.8)
        with m.at(1.15,.0,.81):m.lathe(.35,0,0,[(.1,0),(.2,.1),(.19,.11),(.09,.03),(0,.03)],'teall',14,split=60);[m.ell(.35+.07*cos(i*1.3),.07*sin(i*1.3),.11,.05,.05,.05,['red','greenl','orange','mustard','red'][i],8,5) for i in range(5)]
        for i in range(9):m.box(-1.25+U(-.2,.2),.05+U(-.12,.12),.812+i*.002,.075,.11,.004,rng.choice(['white','cream','red']),0,rz=U(0,3))
    col(-4.3,.42,.3,1.58,.8);col(-4.1,-.2,.1,.2,.45);col(-4.1,1.8,.1,2.2,.45);light(-2,1.,1.05,.22,AMB,1.6,.3,'candles');prop('lamp_hang',-3.2,1.1,2.5);light(-3.2,1.1,2.35,.35,GOLD,1.5,.05,'hang')
    # --- COUCH CORNER
    with m.at(4,-3.6):ruground(m,2.35,['b04a32','e0b060','2a6a66','e8d5a8','7a2f3a','d98a45','2a6a66'])
    with m.at(4,-2.15):
        m.box(0,.05,.1,3.3,1.,.32,'couch',.07);m.box(0,.46,.3,3.4,.32,.68,'couch',.13);[m.box(s*1.62,-.02,.1,.34,1.06,.6,'couch',.13) for s in(-1,1)]
        for i,c in enumerate(('couch','rustl','couch')):
            with m.at(-.96+i*.96,-.06,.4+(.0 if i!=1 else -.035)):cushion(m,.98,.9,.24,c)
            with m.at(-.96+i*.96,.27,.52,rx=-.2):cushion(m,.92,.26,.55,c)
        for x,c,r in((-1.2,'mustard',.5),(1.25,'teal',-.45),(.85,'plum',.2)):
            with m.at(x,.02,.6,r,rx=-.5):cushion(m,.48,.16,.44,c)
        # throw blanket, patched arm, duct tape
        def bl(u,v):
            x=-.35+u*.8;t=v*1.5;return (x+.03*sin(v*8),(.3-t*.0) if 0 else (.62-min(t,.32)/.32*.3 if t<.32 else .32-(t-.32)*.62),(1.0+.01*sin(u*8)) if t<.32 else (.99-(t-.32)*.5 if t<.6 else .68-(t-.6)*.12) )
        m.grid(lambda u,v:bl(1-u,v),6,10,'mustard',vcol=lambda u,v:.65 if int(v*10)%3==0 else 1.05)
        m.box(-1.62,-.1,.695,.2,.24,.012,'grey',.002,rz=.3);m.box(-1.5,-.56,.3,.18,.02,.16,'denim',0,ry=.2)
        for x in(-1.5,1.5):m.cyl(x,-.35,0,.05,.1,'brass',8)
    col(2.2,-2.75,5.8,-1.5,.95)
    with m.at(4,-4.5):
        m.box(0,0,.32,1.5,.75,.07,'woodd',.02);m.box(0,0,.12,1.3,.55,.03,'wood',.01);[m.box(x,y,0,.08,.08,.33,'woodd',.015) for x in(-.65,.65) for y in(-.28,.28)]
        with m.at(-.45,.05,.39,.3):mug(m,'teall')
        with m.at(-.25,-.15,.39,2.):mug(m,'red')
        m.box(.1,.05,.39,.34,.25,.03,'navy',.006,rz=.2);m.box(.12,.05,.42,.3,.22,.03,'creamd',.006,rz=-.1);m.cyl(.52,0,.39,.11,.03,'cream',12);[m.ell(.52+.04*cos(i*2),.04*sin(i*2),.43,.035,.03,.02,'wood',6,3) for i in range(4)]
        with m.at(-.6,-.2,.39):candle(m,.09,.045)
    col(3.25,-4.9,4.75,-4.1,.4);light(-4.4,-3.2,2.2,.35,GOLD,1.6,.04,'hang');prop('lamp_hang',-4.4,-3.2,2.8)
    with m.at(6.7,-4.1,0,PI/2*-1+.25):
        m.box(0,.05,.12,.95,.85,.3,'teald',.08);m.box(0,.42,.3,.98,.26,.72,'teald',.12);[m.box(s*.46,0,.12,.2,.86,.5,'teald',.09) for s in(-1,1)]
        with m.at(0,-.04,.4):cushion(m,.74,.72,.2,'teal')
        with m.at(0,.2,.5,rx=-.25):cushion(m,.44,.15,.4,'orange')
    cc(6.7,-4.1,.58,.8)
    with m.at(6.9,-2.3):
        m.cyl(0,0,0,.2,.04,'brassd',14);m.tube([(0,0,.03),(0,0,1.4),(-.12,0,1.62),(-.3,0,1.6)],.02,'brass',6,smooth=2);m.lathe(-.3,0,1.28,[(.27,0),(.13,.3),(.0,.3)],'mustard',14,emis=120);m.ell(-.3,0,1.3,.1,.1,.07,'e_bulb',8,5)
    cc(6.9,-2.3,.2,1.6);light(6.6,-2.35,1.35,.3,GOLD,1.9,.02,'floorlamp')
    # bookshelf + record player + aquarium along the south ledge
    with m.at(1.3,-5.72):
        m.box(0,0,0,2.2,.5,.62,'woodd',.03);m.box(0,-.0,.62,2.3,.56,.05,'wood',.015);m.box(-.55,.05,.67,.6,.42,.12,'wood',.02);m.cyl(-.6,.05,.79,.17,.015,'black',16,.004);m.cyl(-.6,.05,.805,.055,.004,'red',10,0);m.tube([(-.36,.2,.83),(-.38,.0,.85),(-.47,-.03,.82)],.01,'steel',5)
        m.lathe(.0,.05,.67,[(.05,0),(.07,.05),(.03,.1),(.05,.2),(.2,.38),(.19,.38),(.04,.2),(0,.2)],'brass',14,split=60);
        m.box(.72,.02,.67,.62,.36,.38,'water',.02,emis=95);m.box(.72,.02,1.05,.66,.4,.04,'brassd',.01);m.box(.72,.02,.67,.66,.4,.05,'brassd',.01);m.ell(.6,-.17,.88,.06,.02,.035,'orange',7,4);m.ell(.84,-.17,.8,.05,.02,.03,'pink',7,4)
    col(.15,-6,2.45,-5.42,.7);light(2.02,-5.6,.95,.25,CYAN,.9,.08,'aquarium')
    with m.at(-7.3,-3.6,0,PI/2):
        m.box(0,.1,0,3.,.45,1.05,'woodd',.03)
        for r in range(3):
            m.box(0,-.0,.06+r*.33,2.85,.4,.03,'wood',0);
            for q in range(2):
                with m.at(-1.38+q*1.42,-.06,.09+r*.33):books(m,rng.randint(16,22),.24,.18)
        m.box(0,.08,1.05,3.1,.52,.05,'wood',.015)
        with m.at(-1.1,0,1.1):lantern(m,1.1)
        with m.at(-.3,.05,1.1):plant(m,3,1.,'teal')
        with m.at(.6,0,1.1,.3):books(m,5)
        with m.at(1.2,.05,1.1):m.ell(0,0,.2,.17,.17,.17,'navy',14,9);m.tube([(.2*cos(a),0,.2+.2*sin(a)) for a in np.linspace(-1.2,1.9,9)],.012,'brass',5);m.cyl(0,0,0,.09,.03,'brass',10)
    col(-8,-5.15,-7.,-2.05,1.1)
    with m.at(-6.2,-4.9,0,.6):  # beanbag + guitar
        m.ell(0,0,.28,.55,.5,.32,'plum',14,8,f=lambda u,P:P*np.c_[1-.25*np.clip(u[:,2:],0,1),1-.25*np.clip(u[:,2:],0,1),np.ones(len(u))])
    cc(-6.2,-4.9,.5,.5)
    # gasket's basket by the warm pipe
    with m.at(2.1,6.35):
        m.lathe(0,0,0,[(.34,0),(.42,.18),(.36,.2),(.3,.08),(0,.08)],'woodl',16,split=60)
        with m.at(0,0,.08):cushion(m,.55,.55,.12,'pink')
        m.box(0,-.42,.05,.3,.02,.1,'cream',.004);m.ell(.5,-.1,.05,.07,.07,.05,'yellow',8,5)
    cc(2.1,6.4,.42,.2)
    # strings across the room, on ledge poles
    for x,y in((-8.2,2.3),(8.2,3.),(-8.2,-5.7),(8.2,-5.7)):m.tube([(x,y,.5),(x,y,2.35)],.03,'woodd',6);m.ell(x,y,2.36,.05,.05,.05,'brass',6,4)
    string_lights(m,(-8.2,-5.7,2.3),(8.2,-5.7,2.3),24,.6,('e_bulb','e_amber','e_bulb','e_pink'));string_lights(m,(-8.2,2.3,2.3),(-8.2,-5.7,2.3),12,.4,('e_bulb','e_amber'));string_lights(m,(8.2,3.,2.3),(8.2,-5.7,2.3),12,.4,('e_bulb','e_amber'))
    for x in(-5,5):light(x,-5.7,1.8,.3,AMB,.7,.05,'fairy')
    prop('mug',-1.76,.8,.81);prop('fan',-7.0,11.9,1.6) if 0 else None

def bar():
    m=D['bar']
    # counter
    for i in range(5):
        x=4.45+i*.7;m.box(x+.0,4.3,.08,.68,.5,.92,'rustd',.02);m.box(x,4.03,.18,.54,.04,.66,'emerald',.02);m.box(x,4.0,.32,.36,.03,.38,'emerald',.012,col='1d9470')
    m.box(5.85,4.28,0,3.5,.56,.1,'dark',.01);m.box(5.85,4.26,1.0,3.75,.72,.08,'woodd',.025);m.box(5.85,4.26,1.075,3.6,.58,.012,'copper',.004);m.tube([(4.1,3.84,.22),(7.6,3.84,.22)],.03,'brass',7);[m.tube([(x,3.84,.22),(x,4.02,.22)],.018,'brass',5) for x in(4.4,5.4,6.4,7.4)]
    col(3.98,3.85,7.72,4.62,1.1)
    for x in(4.6,5.5,6.4,7.3):
        with m.at(x,3.45):stool(m,.68,.2,'redd')
    # on the bar
    def on(x,y,f,*a,rz=0,**k):
        with m.at(x,y,1.09,rz):f(m,*a,**k)
    on(4.35,4.35,lantern,.9,'e_warm')
    for i in range(4):m.lathe(4.75+i*.11,4.42+.03*(i%2),1.09,[(.025,0),(.035,.09),(.03,.09),(.02,.015),(0,.015)],'e_amber' if i<2 else 'glass',7,emis=70 if i<2 else 40)
    on(5.4,4.3,mug,'steel');on(7.2,4.35,bottle,'emerald',.34,.055,'cream')
    with m.at(6.75,4.3,1.09):m.box(0,0,0,.42,.3,.16,'brass',.03);m.box(0,.05,.16,.36,.16,.16,'brass',.03,rx=-.4);[m.cyl(-.13+i*.09,-.08,.16,.025,.03,'cream',6,.005) for i in range(4)];m.box(0,-.04,.24,.26,.01,.07,'e_green',0,rx=-.4)
    with m.at(5.85,4.35,1.09):m.lathe(0,0,0,[(.09,0),(.05,.03),(.02,.1),(.14,.2),(.13,.2),(0,.12)],'glass',12,split=60);m.ell(.02,0,.2,.05,.05,.04,'e_pink',7,4)
    # back shelves with bottles, awning, neon
    m.box(6.,6.72,.0,3.7,.5,.9,'woodd',.03);m.box(6.,6.7,.9,3.8,.58,.05,'wood',.015)
    for i in range(5):m.box(4.52+i*.74,6.46,.12,.62,.03,.66,'rustd',.015);m.cyl(4.52+i*.74,6.44,.5,.02,.02,'brass',5,0)
    for z in(1.28,1.62):m.box(6.,6.86,z,3.6,.2,.035,'wood',.008)
    m.box(6.,6.965,.95,3.6,.02,1.0,'emerald',0,emis=26)
    cols=['greend','emerald','redd','mustard','teall','plum','orange','pink','glass','leather']
    for z,n in((.95,14),(1.315,15),(1.655,14)):
        for i in range(n):
            c=rng.choice(cols)
            with m.at(4.35+(i+.5)*3.3/n+U(-.02,.02),6.84 if z>1 else 6.72+U(-.12,.12),z):
                bottle(m,c,U(.2,.3),U(.035,.055),rng.choice(['cream',None,'paper','red']))
    for i in range(12):
        c='red' if i%2 else 'cream';x=4.05+i*.325;m.quad((x,6.35,1.98),(x+.325,6.35,1.98),(x+.325,6.95,2.28),(x,6.95,2.28),c,jit=.03);m.quad((x,6.35,1.84),(x+.325,6.35,1.84),(x+.325,6.35,1.98),(x,6.35,1.98),c,jit=.03)
    with m.at(5.35,6.55,2.32,rx=-.35):text(m,"TUTT'S",.3,.5,.035,'e_pink',.32,seg=6);m.tube([(-1.2,0,-.1),(1.2,0,-.1)],.022,'e_cyan',5)
    with m.at(7.15,6.55,2.32,rx=-.35):m.tube([(-.25,0,.45),(.25,0,.45),(0,0,.18),(-.25,0,.45)],.026,'e_cyan',5);m.tube([(0,0,.18),(0,0,0)],.026,'e_cyan',5);m.tube([(-.14,0,0),(.14,0,0)],.026,'e_cyan',5);m.ell(.1,-.02,.42,.04,.04,.04,'e_green',6,4)
    m.box(6,6.72,2.27,3.6,.06,.06,'iron',.01)
    col(4.1,6.4,7.9,7,1.7);light(5.4,6.2,2.4,.45,PINK,1.9,.08,'neon');
    # contraband
    with m.at(7.45,5.7,0,-.1):crate(m,.75,.7,.6,'wood','iron','red')
    with m.at(7.5,5.72,.63,.15):crate(m,.55,.5,.42,'woodl','brass','cream')
    m.ell(7.35,5.55,1.1,.09,.08,.07,'mustard',8,5) 
    col(7.02,5.3,7.95,6.1,1.05)
    with m.at(3.55,4.35,0,.2):crate(m,.6,.55,.5,'teal','brass','cream')
    with m.at(3.5,4.4,.52):m.lathe(0,0,0,[(.1,0),(.16,.12),(.08,.25),(.09,.32),(.06,.32),(0,.2)],'redd',12,split=60)
    col(3.2,4.02,3.9,4.7,.55)
    with m.at(3.55,6.5):barrel(m,.3,.8,'woodd','brass')
    cc(3.55,6.5,.32,.8)
    with m.at(6.,5.25):rug(m,2.6,1.1,['5a2440','c79a4a','1a5a4a','8a3550'],1,.16)

# =============================================================== BRIDGE
def bridge():
    m=D['bridge']
    # holo table
    with m.at(15,1):
        m.lathe(0,0,0,[(1.05,0),(1.1,.05),(.85,.18),(.75,.5),(1.35,.72),(1.5,.78),(1.5,.88),(1.42,.92),(1.3,.92),(1.28,.86),(0,.86)],'teald',36);m.lathe(0,0,.79,[(1.525,0),(1.545,.03),(1.525,.07)],'brass',36);m.cyl(0,0,.855,1.27,.012,'scr',36,0,emis=70)
        for r in(.4,.8,1.15):m.tube([(r*cos(a),r*sin(a),.872) for a in np.arange(24)*PI/12],.008,'e_cyan',3,closed=True,emis=150)
        for i in range(12):a=i*PI/6;m.box(1.18*cos(a),1.18*sin(a),.867,.12,.014,.006,'e_cyan',0,rz=a)
        for i in range(8):
            a=i*PI/4+.2
            with m.at(1.4*cos(a),1.4*sin(a),.92,a+PI/2):m.box(-.12,0,0,.1,.09,.03,'cream',.01);m.cyl(.02,0,0,.03,.04,rng.choice(['e_red','e_amber','e_green']),7,.008);m.cyl(.12,0,0,.022,.05,'brass',6,.006)
        for i in range(6):a=i*PI/3;m.box(.92*cos(a),.92*sin(a),.1,.14,.1,.6,'brassd',.03,rz=a,ry=.35)
        with m.at(1.0,-.85,.93,.6):m.box(0,0,0,.4,.28,.006,'paper',0);m.box(.06,.02,.006,.2,.14,.006,'cream',0,rz=.4)
        with m.at(-1.1,-.8,.92):mug(m,'navy')
    cc(15,1,1.52,.92);prop('chart_holo_base',15,1,.93);light(15,1,1.3,.6,CYAN,1.6,.06,'holo')
    # dais + captain's chair (faces the window, a touch west so we see it)
    with m.at(19,3):
        m.lathe(0,0,0,[(1.55,0),(1.55,.04),(1.47,.07),(0,.07)],'woodd',32);m.lathe(0,0,.05,[(1.57,0),(1.57,.018),(1.48,.03)],'brass',32);m.cyl(0,0,.07,1.15,.012,'redd',28,0)
        with m.at(0,0,.08,-1.95):  # +X forward: she faces her crew, the window at her back
            m.cyl(0,0,0,.42,.06,'brassd',18);m.cyl(0,0,.06,.09,.34,'brass',10);m.box(.02,0,.4,.72,.74,.14,'leather',.05);m.tube([(.05,-.3,.3),(.05,.3,.3)],.03,'brass',6)
            with m.at(.04,0,.5):cushion(m,.66,.66,.16,'redd')
            with m.at(-.34,0,.5,ry=-.18):
                m.box(0,0,0,.14,.78,.98,'leather',.06)
                for r in range(3):
                    for q in range(3):
                        with m.at(.09,-.23+q*.23,.14+r*.27):m.ell(0,0,.1,.05,.115,.135,'redd',8,6)
                m.box(-.0,0,.96,.2,.84,.1,'woodd',.04);[m.ell(0,s*.4,1.08,.05,.05,.06,'brass',8,6) for s in(-1,1)]
            for s in(-1,1):
                m.box(.05,s*.42,.68,.62,.13,.07,'woodd',.03);m.tube([(-.2,s*.42,.45),(-.2,s*.42,.7)],.025,'brass',6);m.tube([(.28,s*.42,.45),(.28,s*.42,.7)],.025,'brass',6)
            [m.cyl(.22+.07*i,-.42,.75,.02,.02,c,6,.004) for i,c in enumerate(('e_red','e_amber','e_green'))]
            m.lathe(.2,.42,.75,[(.03,0),(.045,.08),(.035,.08),(0,.02)],'cream',8)
            m.grid(lambda u,v:(-.46-.03*sin(u*6),(u-.5)*.6,.3+v*1.32),4,4,'navy',vcol=lambda u,v:.8+.25*sin(u*8))
            m.grid(lambda u,v:(-.46+v*.24,(u-.5)*.6,1.62+.02*sin(v*3)),4,2,'navy')
        # oxygen trolley
        with m.at(-.95,-.75,.08):m.cyl(0,0,.05,.09,.55,'greend',10,.04);m.cyl(0,0,.6,.03,.07,'brass',6);m.tube([(0,0,.66),(.2,.1,.7),(.35,.35,.5),(.5,.5,.55)],.01,'glass',4,smooth=2);m.box(0,-.05,0,.24,.2,.05,'steel',.01)
    cc(19,3,.62,1.3)
    # consoles under the north window
    def console(x,w,st,colr,rz=0,y=7.35):
        with m.at(x,y,0,rz):
            m.box(0,.12,0,w,.75,.72,'teald',.03);m.box(0,-.2,.0,w-.1,.2,.5,'dark',.02);m.box(0,-.02,.7,w+.02,.95,.09,'woodd',.03)
            with m.at(0,.18,.78):monitor(m,min(w*.6,1.),.42,colr,.5,st,'creamd')
            with m.at(0,-.27,.79):
                m.box(0,0,0,w*.86,.3,.04,'hull',.012)
                for i in range(int(w/.13)):
                    xx=-w*.4+i*.8*w/int(w/.13)
                    if i%4==3:m.tube([(xx,-.02,.04),(xx,.02,.15)],.012,'steel',5);m.ell(xx,.02,.16,.024,.024,.024,rng.choice(['red','brass','black']),6,4)
                    else:
                        for q in range(2):b=-.07+q*.12;m.quad((xx-.036,b-.032,.052),(xx+.036,b-.032,.052),(xx+.036,b+.032,.06),(xx-.036,b+.032,.06),rng.choice(['cream','cream','mustard','e_amber','e_cyan','e_red','teall']))
    for i,(x,w,s,c) in enumerate(((10.6,1.7,1,'e_green'),(12.6,1.7,0,'e_amber'),(14.6,1.7,3,'e_cyan'),(16.6,1.7,2,'e_amber'),(18.6,1.7,1,'e_cyan'),(20.5,1.6,0,'e_green'))):console(x,w,s,c)
    col(9.7,6.85,21.4,8,.95)
    for x,c in((11.6,AMB),(15.6,CYAN),(20.2,GRN)):light(x,6.7,1.1,.4,c,1.2,.1,'screen')
    for i,y in enumerate((-4.6,-2.6,-.6,5.9 if 0 else 1.4)):console(22.35,1.7,(2,0,3,1)[i],('e_cyan','e_amber','e_cyan','e_green')[i],-PI/2,y)
    col(21.85,-5.5,23,2.3,.95);light(21.6,-1.6,1.1,.5,CYAN,1.2,.1,'screen')
    # ship's wheel facing the bow
    with m.at(21.9,4.6,0,-PI/2):
        m.box(0,.1,0,.4,.36,.95,'woodd',.05);m.box(0,.1,.95,.48,.44,.08,'brass',.02)
        with m.at(0,-.16,1.02,rx=PI/2-.5):
            m.tube([(.42*cos(a),.42*sin(a),0) for a in np.arange(20)*PI/10],.035,'wood',7,closed=True);m.tube([(.3*cos(a),.3*sin(a),.0) for a in np.arange(16)*PI/8],.014,'brass',5,closed=True);m.cyl(0,0,-.05,.08,.1,'brass',10)
            for i in range(8):a=i*PI/4;m.tube([(.06*cos(a),.06*sin(a),0),(.42*cos(a),.42*sin(a),0),(.5*cos(a),.5*sin(a),0),(.6*cos(a),.6*sin(a),0)],[.018,.02,.026,.02],'woodl',5)
    cc(21.9,4.6,.45,1.)
    # telescope
    with m.at(21.9,6.7):
        for i in range(3):a=i*2.1+.5;m.tube([(0,0,1.),(.38*cos(a),.38*sin(a),0)],.022,'woodd',5)
        with m.at(0,0,1.08,.9,ry=-.45):m.cylx(0,0,0,.085,.7,'brass',12);m.cylx(.42,0,0,.105,.25,'brassd',12);m.cylx(-.42,0,0,.05,.2,'brassd',10)
    cc(21.9,6.7,.35,1.2)
    # orrery on a stand
    with m.at(10.7,4.4):
        m.lathe(0,0,0,[(.4,0),(.42,.06),(.12,.14),(.1,.7),(.45,.78),(.45,.84),(0,.84)],'woodd',18);m.cyl(0,0,.84,.02,.4,'brass',6,0);m.ell(0,0,1.28,.13,.13,.13,'e_core',12,8,emis=190)
        for r,a,c,q in((.28,.5,'teall',.05),(.42,2.4,'rust',.07),(.58,4.3,'creamd',.055)):
            m.tube([(r*cos(t),r*sin(t),1.2) for t in np.arange(20)*PI/10],.008,'brass',4,closed=True);m.ell(r*cos(a),r*sin(a),1.24,q,q,q,c,9,6)
    cc(10.7,4.4,.46,.9);light(10.7,4.3,1.35,.18,GOLD,.9,.03,'orrery')
    # runner + lounge corner
    with m.at(11.,-.9 if 0 else 1.3):rug(m,3.4,1.5,['22304f','c2944c','8a2f2a','2e4a70'],1,.2)
    with m.at(11.2,-4.5):rug(m,3.2,2.2,['6a2a24','c79a4a','23484a','8f4a30'],0,.22)
    with m.at(9.75,-4.4,0,PI/2):
        m.box(0,.1,0,2.2,.6,1.15,'woodd',.03);[m.box(-.72+i*.72,-.21,.08+j*.36,.66,.03,.32,'wood',.015) for i in range(3) for j in range(3)];[m.box(-.72+i*.72,-.235,.24+j*.36,.14,.02,.03,'brass',.004) for i in range(3) for j in range(3)]
        with m.at(-.7,.1,1.15):plant(m,1,1.,'navy')
        with m.at(.1,.1,1.15):books(m,6)
        with m.at(.8,.1,1.15):lantern(m,1.2)
    col(9,-5.5,10.08,-3.3,1.2);light(17.4,-3.,2.5,.5,GOLD,2.0,.03,'hang');prop('lamp_hang',17.4,-3.,3.1)
    with m.at(12.6,-4.9,0,.25):
        m.box(0,0,.7,1.5,.8,.06,'woodd',.02);[m.box(x,y,0,.08,.08,.7,'woodd',.015) for x in(-.65,.65) for y in(-.3,.3)];m.box(-.2,0,.76,.6,.42,.006,'paper',0,rz=.1);m.box(.1,.05,.768,.5,.36,.006,'cream',0,rz=-.2);m.box(.02,.02,.776,.26,.02,.01,'red',0,rz=.4)
        with m.at(.55,.2,.76):lantern(m,.9)
        with m.at(.5,-.2,.76):mug(m,'red')
        m.lathe(-.55,.22,.76,[(.08,0),(.09,.02),(.02,.05),(.02,.1),(.13,.22),(.12,.22),(0,.1)],'brass',12,split=60)
    col(11.8,-5.4,13.4,-4.4,.8);light(12.8,-4.3,1.15,.25,WARM,1.4,.12,'desk')
    with m.at(12.4,-3.75):stool(m,.5,.2,'navy')
    # rail around the well, flag lockers on the south side
    with m.at(17.4,-5.6):
        m.box(0,0,0,5.6,.5,.55,'navy',.03);m.box(0,0,.55,5.7,.56,.05,'woodd',.015)
        for i in range(4):
            with m.at(-2.05+i*1.37,0,.6):cushion(m,1.3,.5,.12,'redd' if i%2 else 'rust')
        for i in range(3):
            with m.at(-2.1+i*2.,.08,.7,U(-.4,.4),rx=-.5):cushion(m,.42,.15,.4,('mustard','teal','plum')[i])
    col(14.55,-6,20.25,-5.3,.65)
    with m.at(21.2,-5.6):plant(m,4,1.8,'brass' if 0 else 'cream')
    cc(21.2,-5.6,.3,.5)

# =============================================================== WORKSHOP
def tool(m,k):
    """hung on a board, facing -Y, origin at the hook"""
    if k==0:m.box(0,-.03,-.42,.05,.025,.36,'steel',.008);m.lathe(0,-.03,-.06,[(.07,0),(.07,.03)],'steel',6);m.box(0,-.03,-.09,.13,.03,.1,'steel',.012)
    elif k==1:m.box(0,-.03,-.4,.04,.04,.34,'woodl',.012);m.box(0,-.035,-.1,.2,.06,.08,'iron',.015)
    elif k==2:m.box(0,-.03,-.24,.045,.045,.2,'red',.014);m.box(0,-.03,-.4,.016,.016,.18,'steel',0)
    elif k==3:m.box(0,-.03,-.36,.34,.015,.1,'steel',.0,ry=.9);m.box(.08,-.03,-.12,.12,.04,.12,'orange',.02,ry=.9)
    elif k==4:[m.box(s*.03,-.03,-.34,.025,.03,.32,'yellow' if 1 else 'steel',.008,ry=s*.12) for s in(-1,1)];m.box(0,-.03,-.06,.08,.03,.08,'steel',.012)
def workshop():
    m=D['workshop']
    # --- BENCH
    with m.at(-19,8.15):
        for i in range(4):m.box(0,-.48+i*.32,.84,4.6,.31,.08,rng.choice(['wood','plank','woodd']),.016,jit=.1)
        m.box(0,-.63,.76,4.62,.05,.16,'steeld',.01)
        for x in(-2.1,2.1):m.box(x,0,0,.14,1.1,.84,'iron',.025)
        m.box(-1.35,.1,.08,1.3,.9,.68,'rust',.02);[m.box(-1.35,-.37,.12+i*.21,1.2,.03,.19,'rustl',.012) for i in range(3)];[m.box(-1.35,-.4,.2+i*.21,.3,.03,.03,'brass',.006) for i in range(3)]
        m.box(1.2,.1,.2,1.6,.9,.04,'steeld',.01)
        with m.at(.9,.05,.24):toolbox(m,'teal')
        with m.at(1.65,.1,.24):barrel(m,.17,.36,'red')
        # pegboard
        m.box(0,.68,0,4.6,.08,2.0,'woodl',.015);[m.box(s*2.25,.68,0,.1,.14,2.06,'iron',.02) for s in(-1,1)];m.box(0,.68,2.0,4.7,.16,.07,'iron',.02)
        for i in range(13):
            with m.at(-2.0+i*.33,.63,1.82-.12*(i%2)):tool(m,(i*3+i//4)%5)
        m.box(0,.5,1.22,4.4,.28,.04,'iron',.008)
        for i in range(14):
            if i in(5,6,7):continue
            m.cyl(-2.0+i*.3,.5,1.26,.055,U(.1,.16),rng.choice(['red','cream','mustard','teall','steel','orange']),7,.008)
        # tug thruster on the bench, half taken apart
        with m.at(.15,-.02,.92):
            m.box(-.45,0,0,.1,.5,.18,'iron',.02);m.box(.35,0,0,.1,.5,.18,'iron',.02)
            with m.at(0,0,.38,ry=PI/2):m.lathe(0,0,-.7,[(0,0),(.12,0),(.2,.1),(.24,.35),(.24,.75),(.15,.9),(.2,1.05),(.32,1.3),(.29,1.3),(.12,.95),(0,.95)],'steel',18);m.lathe(0,0,-.3,[(.26,0),(.27,.04),(.26,.08)],'copper',18);m.lathe(0,0,-.05,[(.26,0),(.27,.04),(.26,.08)],'copper',18);m.cyl(0,0,.27,.14,.02,'e_cyan',10,0,emis=120)
            pipe(m,[(-.5,-.2,.35),(-.3,-.32,.45),(.1,-.3,.4),(.2,-.2,.3)],.025,'orange',False,6);m.box(-.15,0,.6,.3,.2,.12,'orange',.03)
        # vices
        for x in(-1.7,1.85):
            with m.at(x,-.5,.92):m.box(0,0,0,.2,.2,.1,'teald',.02);m.box(0,.05,.1,.26,.1,.14,'teald',.02);m.box(0,-.12,.1,.26,.08,.14,'teald',.02);m.cylx(0,-.24,.13,.022,.24,'steel',6,'y');m.tube([(-.1,-.35,.13),(.1,-.35,.13)],.012,'steel',5)
        # drawings, lamp, mug
        m.box(-.95,-.25,.921,.6,.42,.004,'denim',0,rz=.12);m.box(-.95,-.25,.926,.4,.02,.003,'white',0,rz=.12);m.box(-.9,-.2,.926,.02,.3,.003,'white',0,rz=.12)
        with m.at(-1.25,.15,.92):mug(m,'yellow')
        m.cyl(1.35,.25,.92,.09,.03,'iron',10);m.tube([(1.35,.25,.94),(1.4,.3,1.25),(1.2,.05,1.45)],.018,'red',6);m.lathe(1.17,.0,1.33,[(.14,0),(.07,.12),(0,.14)],'red',12);m.ell(1.17,0,1.33,.07,.07,.05,'e_bulb',7,4)
        for i in range(12):m.cyl(.9+U(-.3,.3),-.35+U(-.12,.12),.92,.02,.018,rng.choice(['brass','steel']),6,0)
    col(-21.35,7.45,-16.65,8.95,1.);light(-17.85,7.7,1.35,.25,GOLD,2.,.03,'bench')
    # --- FURNACE
    with m.at(-12,10.75):
        m.box(0,.1,0,3.2,2.2,.18,'dark',.04)
        # brick body
        rows=7
        for r in range(rows):
            n=6;off=(r%2)*.25
            for i in range(n):
                w=3./n;x=-1.5+(i+.5)*w
                if abs(x)<.95 and r<4:continue
                m.box(x+(off-.125)*.5,-.86,.18+r*.23,w-.03,.24,.215,rng.choice(['rust','rustd','terra','rust']),.025,jit=.14)
        m.box(0,.2,.18,3.,1.9,1.62,'rustd',.04)
        m.box(0,.1,1.78,3.2,2.2,.16,'iron',.05);[m.box(x,.05,.18,.12,2.18,1.64,'iron',.02) for x in(-1.5,1.5)]
        m.lathe(0,.25,1.92,[(1.05,0),(1.,.18),(.5,.55),(.42,.6),(.42,1.05),(.5,1.07),(.5,1.18),(.0,1.18)],'iron',20)
        m.lathe(0,.25,2.12,[(1.02,0),(1.04,.05),(.98,.1)],'copper',20);m.lathe(0,.25,2.75,[(.45,0),(.47,.04),(.45,.08)],'copper',16)
        # mouth
        a=[(-.85,0),(.85,0),(.85,.5)]+[(.85*cos(t),.5+.5*sin(t)) for t in np.linspace(.2,PI-.2,9)]+[(-.85,.5)]
        with m.at(0,-.82,.28,rx=PI/2):
            m.poly([(x*1.2,(y-.05)*1.13) for x,y in a],.24,'iron',0,.04);m.poly(a,.26,'e_fire',0,0,jit=0);m.poly([(x*.7,y*.62+.02) for x,y in a],.275,'e_core',0,0,jit=0)
        for i in range(5):m.box(-.6+i*.3,-1.1,.3,.06,.05,.24,'iron',.01)
        for i in range(9):m.ell(-.65+i*.16,-1.06,.34+U(0,.05),.1,.07,.075,rng.choice(['e_fire','e_red','dark','e_core']),6,4,jit=.15)
        m.box(0,-1.2,.14,2.,.36,.1,'iron',.03)
        for x in(-1.25,1.25):
            with m.at(x,-1.02,1.35):gauge(m,.14,U(.4,2.))
        pipe(m,[(-1.62,.3,.4),(-1.62,.3,1.5),(-1.62,.9,1.5)],.08,'copper');pipe(m,[(1.6,-.4,1.8),(1.6,-.4,.5),(1.6,.6,.5)],.06,'brass')
        with m.at(1.3,-1.0,1.0):valve(m,.13)
        [m.tube([(-1.2+i*.12,-1.2,.15),(-1.35+i*.1,-1.02,1.1)],.016,'steel',5) for i in range(3)]
    col(-13.7,9.45,-10.3,12,2.);light(-12,9.2,.7,.6,FIRE,3.,.4,'furnace');prop('furnace_door',-12.95,9.58,.28,-2.5);smoke(-12,11,3.1,.35,1.,'flue')
    # --- FABRICATOR
    with m.at(-21.75,3):
        m.box(0,0,0,2.2,2.4,.5,'cream',.06);m.box(0,0,.08,2.26,2.46,.14,'orange',.02);m.box(0,0,.5,1.8,2.,.05,'iron',.015);m.box(0,0,.55,1.5,1.7,.015,'scr',.004,emis=110)
        for i in range(8):m.box(-.65+i*.186,0,.566,.012,1.6,.004,'e_cyan',0,emis=120);m.box(0,-.7+i*.2,.566,1.4,.012,.004,'e_cyan',0,emis=120)
        for x in(-1,1):
            for y in(-1.1,1.1):m.box(x,y,.5,.14,.14,1.3,'cream',.03)
        for y in(-1.1,1.1):m.box(0,y,1.72,2.16,.16,.12,'orange',.03)
        for x in(-1,1):m.box(x,0,1.74,.13,2.3,.1,'cream',.025)
        m.box(0,.3,1.5,2.,.16,.14,'steel',.02);m.box(.25,.22,1.35,.3,.3,.32,'orange',.04);m.lathe(.25,.2,1.1,[(0,0),(.03,.02),(.09,.14),(.09,.26)],'brass',10);m.ell(.25,.2,1.09,.03,.03,.03,'e_cyan',6,4)
        # part being printed: a small gear-ish hull rib
        m.lathe(.25,.2,.57,[(.3,0),(.3,.14),(.2,.14),(.2,.02)],'steel',14);[m.box(.25+.32*cos(i*PI/4),.2+.32*sin(i*PI/4),.57,.1,.1,.14,'steel',.012,rz=i*PI/4) for i in range(8)];m.lathe(.25,.2,.7,[(.31,0),(.31,.015),(.19,.015)],'e_cyan',14)
        with m.at(1.12,-.5,.75,PI/2):monitor(m,.5,.34,'e_green',.4,2,'cream')
        with m.at(-.6,1.0,1.85):[m.cylx(i*.32,0,.17,.17,.16,c,12) for i,c in enumerate(('red','teall','mustard'))]
    col(-22.95,1.7,-20.55,4.3,1.8);light(-21.5,3.1,1.,.45,CYAN,1.6,.12,'fabricator')
    # --- QUENCH
    with m.at(-15,3.7):
        m.box(0,0,0,2.,1.2,.12,'dark',.03)
        for s in(-1,1):m.box(0,s*.55,.1,2.,.12,.68,'steeld',.03);m.box(s*.95,0,.1,.12,1.2,.68,'steeld',.03)
        m.box(0,0,.1,1.8,1.,.5,'dark',0);m.grid(lambda u,v:(-.9+1.8*u,-.5+v,.63+.012*sin(u*17+v*5)*cos(v*13)),10,6,'water',vcol=lambda u,v:.85+.35*abs(sin(u*9+v*6)));m.tube([(-1.02,-.62,.78),(1.02,-.62,.78),(1.02,.62,.78),(-1.02,.62,.78)],.035,'brassd',6,closed=True)
        for x in(-.6,0,.6):m.box(x,-.62,.1,.09,.05,.68,'iron',.012)
        with m.at(-.7,.68,.0):pipe(m,[(0,0,0),(0,0,1.25),(.25,-.35,1.25),(.25,-.35,1.05)],.045,'copper');
        with m.at(-.7,.62,.9):valve(m,.1)
        m.tube([(.7,-.75,.02),(.55,-.62,.82),(.4,.0,1.0)],.018,'steel',5);m.tube([(.62,-.75,.02),(.6,-.62,.82),(.42,.02,1.0)],.018,'steel',5)
    col(-16.1,3.05,-13.9,4.35,.8);smoke(-15,3.7,.75,.6,1.2,'quench');light(-14.2,1.2,2.4,.4,GOLD,2.2,.03,'hang');prop('lamp_hang',-14.2,1.2,3.0)
    # --- PRESS
    with m.at(-10.8,4.15):
        m.box(0,0,0,1.5,1.1,.2,'dark',.03);m.box(0,0,.2,1.3,.95,.5,'teald',.05);m.box(0,-.05,.7,1.05,.8,.12,'steel',.025)
        for s in(-1,1):m.box(s*.56,.15,.7,.2,.55,1.35,'teal',.04);m.cyl(s*.33,.05,.8,.045,1.2,'steel',10,0)
        m.box(0,.12,2.0,1.4,.7,.34,'teal',.06);m.box(0,-.235,2.06,.9,.03,.2,'mustard',.01);m.cyl(0,.1,2.32,.22,.24,'steeld',14,.03);m.cyl(0,.1,2.5,.08,.16,'brass',10)
        with m.at(-.45,-.5,.45):gauge(m,.1,1.8)
        m.box(.45,-.49,.35,.22,.04,.22,'cream',.01);m.cyl(.45,-.5,.42,.001,.001,'red',3,0) if 0 else None;m.ell(.45,-.53,.46,.05,.03,.05,'e_red',8,5)
        pipe(m,[(.7,.3,.3),(.82,.3,.6),(.82,.3,2.1),(.6,.3,2.2)],.045,'red',False)
    col(-11.6,3.55,-10.,4.75,2.);prop('press_head',-10.8,4.2,1.42);pass
    # --- dressing: fan, shelves, gas, chain hoist, half a tug, tyres
    prop('fan',-20.1,11.86,1.75);D['workshop'].box(-20.1,11.97,1.25,1.05,.06,1.05,'iron',.02);m.lathe(0,0,0,[(.0001,0),(.0001,.0001)],'iron',3) if 0 else None
    with m.at(-22.2,11.4):
        [m.box(x,0,0,.06,.6,1.15 if 1 else 2,'iron',.01) for x in(-.7,.7)]
        for z in(.12,.55,.98):m.box(0,0,z,1.4,.62,.04,'steeld',.01)
        for z in(.16,.59,1.02):
            for i in range(4):m.box(-.5+i*.33,U(-.08,.05),z,U(.2,.3),.35,U(.16,.3),rng.choice(['red','teal','creamd','orange','wood','steel']),.02,rz=U(-.1,.1))
    col(-23,11.05,-21.4,12,1.2)
    with m.at(-16.6,10.7,0,.0):   # nose cone + ribs of a tug on a cradle
        m.box(0,-.3,0,1.9,.12,.35,'mustard',.02);m.box(0,.4,0,1.9,.12,.35,'mustard',.02);[m.box(x,.05,0,.12,1.1,.12,'mustard',.02) for x in(-.8,.8)]
        with m.at(0,.05,.75,ry=PI/2):m.lathe(0,0,-1.0,[(.42,0),(.52,.05),(.52,.85),(.46,1.3),(.28,1.75),(.1,1.98),(0,2.0)],'orange',20,split=45);m.lathe(0,0,-.55,[(.535,0),(.545,.03),(.535,.22)],'cream',20);m.cyl(0,0,-1.03,.36,.05,'dark',16,.0)
        m.ell(.35,-.02,1.12,.38,.24,.24,'glass',14,8,emis=30);m.tube([(.0,-.05,1.24),(.35,-.05,1.38),(.7,-.05,1.15)],.022,'steel',5)
        for i in range(3):m.box(-.85+i*.22,-.42,.95,.12,.06,.12,'e_amber' if i==1 else 'dark',.01)
        text_y=-.5
        with m.at(-.35,-.49,.62):m.box(0,0,0,.35,.02,.25,'navy',.0);m.box(0,-.012,.1,.22,.01,.05,'cream',0)
    col(-17.75,9.95,-15.45,11.4,1.3)
    for i,(x,y,c) in enumerate(((-9.55,7.6,'teal'),(-9.6,7.15,'red'),(-9.5,6.7,'creamd'))):m.cyl(x,y,0,.17,1.15,c,12,.09);m.cyl(x,y,1.13,.05,.12,'brass',7);m.lathe(x,y,.7,[(.178,0),(.178,.06)],'steel',12)
    col(-9.8,6.45,-9,7.85,1.2);m.tube([(-9.42,6.4,.75),(-9.42,7.9,.75)],.018,'steel',5)
    for i in range(3):
        with m.at(-22.3+.03*i,9.6,.01+i*.17):m.lathe(0,0,0,[(.24,0),(.38,.02),(.42,.08),(.38,.15),(.24,.17),(.22,.08),(.24,0)],'rubber',16,split=60)
    cc(-22.3,9.6,.42,.5)
    with m.at(-22.2,6.2,0,PI/2):crate(m,.9,.8,.65,'teald','orange','cream')
    with m.at(-22.25,6.25,.68,1.8):crate(m,.6,.5,.4)
    col(-22.7,5.7,-21.75,6.7,1.1)
    with m.at(-22.3,-.1):barrel(m,.32,.85,'orange')
    with m.at(-21.6,-.35):barrel(m,.3,.8,'teald')
    col(-23,-1,-21.25,.25,.85)
    with m.at(-16.3,0,0,.1):crate(m,.9,.6,.5,'wood','iron')
    with m.at(-16.3,0,.52):cushion(m,.7,.5,.12,'yellow')
    col(-16.8,-.35,-15.8,.35,.5)
    with m.at(-17.6,-.4):cablecoil(m,.3,'orange',4)
    with m.at(-14.4,8.1,0,.5):toolbox(m)
    with m.at(-18.5,6.55,0):m.box(0,0,.0,1.2,.6,.02,'rubber',.006);[m.box(-.5+i*.2,0,.02,.05,.56,.006,'yellow',0) for i in range(6)]
    with m.at(-20.9,6.4):stool(m,.6,.2,'orange')
    # overhead chain hoist rail along the back, off the walk path
    m.box(-17.,11.2,2.5,6.,.14,.12,'mustard',.02)
    for x in(-19.6,-14.6):m.box(x,11.55,2.45,.12,.9,.1,'iron',.02)
    m.box(-16.6,11.1,2.25,.4,.3,.26,'red',.04);[m.tube([(-16.6+U(-.01,.01),10.95,2.25-.11*i),(-16.6,10.95,2.25-.11*i-.09)],.018,'steel',4) for i in range(8)]
    m.box(-20,-.75,.0,2.6,.42,.45,'iron',.02);[m.box(-21+i*.5,-.75,.45,.42,.34,U(.15,.3),rng.choice(['steel','rust','copper','teal']),.03,rz=U(-.2,.2)) for i in range(5)];col(-21.3,-1,-18.7,-.5,.6)

# =============================================================== QUIET ROOM
def quiet():
    m=D['quiet'];Y=12.93
    # niches: 13 cols x 3 rows, the centre is the shrine
    m.box(0,Y-.02,.62,13.4,.14,.08,'brass',.02)
    for c in range(16):
        x=-6.35+c*.847
        if abs(x)<1.2:continue
        for r in range(3):
            z=.78+r*.56;m.box(x,Y,z,.7,.06,.48,'black',.0);
            m.box(x-.38,Y-.08,z-.02,.06,.2,.52,'woodd',.015);m.box(x+.38,Y-.08,z-.02,.06,.2,.52,'woodd',.015) if c in(15,6) else None
            m.box(x,Y-.1,z-.05,.82,.24,.05,'woodd',.012)
            q=rng.random()
            if q<.86:
                cc_=rng.choice(['orange','orange','rust','creamd','steel','navy']);m.box(x-.08,Y-.09,z,.3,.18,.2,cc_,.02);m.cylx(x-.08,Y-.19,z+.1,.035,.02,'dark',8,'y');m.box(x+.0,Y-.185,z+.04,.1,.008,.04,'cream',0)
                NICHES.append([round(x+.2,3),round(Y-.12,3),round(z,3)]);prop('recorder_niche_lamp',x+.2,Y-.12,z)
            if rng.random()<.35:m.box(x+.02,Y-.19,z-.16,.12,.01,.14,rng.choice(['paper','cream','pink']),0,ry=U(-.2,.2))
        m.box(x,Y-.08,2.42,.84,.22,.07,'woodd',.015)
    for x in(-4.2,4.2):light(x,12.2,1.4,.6,AMB,1.7,.25,'niches')
    # shrine
    a=[(-1.05,0),(1.05,0),(1.05,1.2)]+[(1.05*cos(t),1.2+.8*sin(t)) for t in np.linspace(.25,PI-.25,9)]+[(-1.05,1.2)]
    with m.at(0,Y+.02,.45,rx=PI/2):m.poly([(x*1.12,y*1.06) for x,y in a],.14,'brass',0,.03);m.poly(a,.17,'black',0,0)
    m.box(0,12.55,0,2.5,.75,.6,'woodd',.04);m.box(0,12.53,.6,2.66,.86,.07,'dark',.02);m.grid(lambda u,v:((u-.5)*.9,12.09-.02*sin(u*9)-(0.004),.25+v*.44),6,3,'redd');m.grid(lambda u,v:((u-.5)*.9,12.09+v*.7,.68),4,2,'redd')
    with m.at(0,12.6,.68):   # the Auditor's recorder: bigger, orange, listening
        m.box(0,0,0,.62,.4,.4,'orange',.05);m.box(0,0,.36,.66,.44,.06,'steel',.02);m.box(0,-.21,.08,.46,.02,.22,'dark',.01);[m.cylx(s*.12,-.225,.19,.075,.02,'steel',12,'y') for s in(-1,1)];m.ell(0,-.225,.3,.03,.02,.03,'e_amber',7,5)
        for i in range(9):t=PI*(i+.5)/9;m.tube([(.5*cos(t),.17,.42+.42*sin(t)),(.82*cos(t),.17,.42+.8*sin(t))],[.016,.006],'brass',5)
    for i,(x,y,h) in enumerate(((-1.05,12.5,.22),(-.85,12.35,.14),(-.95,12.7,.3),(-.65,12.5,.1),(1.05,12.5,.26),(.85,12.38,.12),(.95,12.72,.18),(.65,12.45,.2))):
        with m.at(x,y,.67):candle(m,h,.04)
    col(-1.35,12.1,1.35,13,.7);light(0,12.,1.1,.4,AMB,1.6,.4,'candles')
    # kneeler
    with m.at(0,10.55):
        m.box(0,-.1,.08,1.3,.36,.1,'woodd',.02)
        with m.at(0,-.1,.17):cushion(m,1.2,.34,.12,'plum')
        [m.box(s*.6,.1,0,.08,.6,.14,'woodd',.015) for s in(-1,1)];[m.box(s*.6,.32,.1,.08,.1,.62,'woodd',.02) for s in(-1,1)];m.box(0,.34,.7,1.4,.26,.05,'wood',.015,rx=.15);m.box(.1,.32,.77,.28,.2,.03,'navy',.006,rz=.1)
    col(-.72,10.3,.72,11.05,.75)
    with m.at(0,9.7):rug(m,1.5,3.,['4a1830','b8863c','1d2438','6a2338'],0,.2)
    # little pews
    for s in(-1,1):
        for y in(8.95,10.1):
            x=s*2.7;m.box(x,y,.4,2.1,.42,.06,'woodd',.02);[m.box(x+q*.95,y,0,.08,.42,.42,'woodd',.015) for q in(-1,1)];m.box(x,y-.22,.4,2.1,.06,.36,'woodd',.02,rx=.12);m.box(x,y-.24,.74,2.16,.09,.05,'wood',.015);col(x-1.05,y-.25,x+1.05,y+.22,.75)
        with m.at(s*2.2,10.12,.46):cushion(m,.4,.34,.08,'plum' if s<0 else 'navy')
        # candelabra
        with m.at(s*2.1,11.75):
            m.cyl(0,0,0,.18,.04,'brassd',10);m.tube([(0,0,.03),(0,0,1.15)],.02,'brass',6)
            for i in range(5):
                q=(i-2)*.14;zz=1.15+.0*abs(q);m.tube([(0,0,.85),(q*.7,0,.95),(q,0,zz)],.012,'brass',4)
                with m.at(q,0,zz):candle(m,.12-.015*abs(i-2),.024)
        cc(s*2.1,11.75,.2,1.2);light(s*2.1,11.5,1.35,.2,AMB,1.3,.4,'candelabra')
    # Quill's desk: reel to reel
    with m.at(5.6,10.6,0,-PI/2*.0):
        m.box(0,0,.7,1.7,.8,.06,'woodd',.02);[m.box(x,0,0,.1,.7,.7,'woodd',.02) for x in(-.75,.75)];m.box(-.3,.12,.76,.75,.4,.42,'steeld',.03,rx=-.12)
        for s in(-1,1):
            with m.at(-.3+s*.19,-.12,1.04,rx=PI/2-.12):m.cyl(0,0,0,.15,.02,'dark',14,.004);[m.box(.07*cos(q*2.1),.07*sin(q*2.1),.02,.1,.03,.006,'steel',0,rz=q*2.1) for q in range(3)];m.cyl(0,0,.02,.03,.02,'brass',7,0)
        m.box(-.3,-.14,.8,.5,.02,.06,'e_amber',0);m.tube([(.2,0,.78),(.25,-.12,.8),(.45,-.15,.8),(.5,0,.78)],.02,'black',5);[m.ell(x,y,.8,.06,.05,.03,'red',8,4) for x,y in((.2,0),(.5,0))]
        with m.at(.65,.2,.76):lantern(m,.8,'e_amber')
        m.box(.2,-.27,.76,.3,.2,.02,'paper',.004,rz=.2)
    col(4.7,10.15,6.5,11.05,.8);light(6.,10.2,1.15,.2,AMB,1.2,.1,'desk')
    with m.at(5.5,9.75):stool(m,.5,.2,'plum')
    # curtains framing the doorway side + hanging paper notes
    for s in(-1,1):
        m.tube([(s*6.8,8.25,.0),(s*6.8,8.25,1.9)],.035,'brassd',6)
    string_lights(m,(-6.8,8.25,1.9),(-1.4,7.4,2.1),9,.3,('e_dim',));string_lights(m,(6.8,8.25,1.9),(1.4,7.4,2.1),9,.3,('e_dim',))
    with m.at(-5.8,10.9):
        m.box(0,0,0,1.1,.5,.8,'woodd',.03);m.box(0,0,.8,1.2,.56,.05,'wood',.015)
        with m.at(-.45,0,.85):books(m,8)
        with m.at(.35,0,.85):plant(m,1,.9,'steel','plum')
    col(-6.4,10.6,-5.2,11.2,.9)

# =============================================================== STERN HATCH
def stern():
    m=D['stern']
    with m.at(HX,HY):
        n=40
        m.lathe(0,0,0,[(2.42,0),(2.42,.1),(2.36,.16),(2.26,.16),(2.2,.1),(2.2,0),(2.2,-.35),(2.25,-.36),(2.25,-.9)][:6],'brass',n);
        a=np.arange(n)*2*PI/n;i0=np.arange(n);i1=(i0+1)%n
        for r0,z0,r1,z1,mt in((2.2,.02,2.2,-.4,'steeld'),(2.2,-.4,2.1,-.45,'brassd'),(2.1,-.45,2.1,-1.1,'iron')):
            V=np.vstack([np.c_[r0*np.cos(a),r0*np.sin(a),np.full(n,z0)],np.c_[r1*np.cos(a),r1*np.sin(a),np.full(n,z1)]]);N=np.vstack([np.c_[-np.cos(a),-np.sin(a),np.zeros(n)]]*2);m.raw(V,N,np.vstack([np.c_[i0,n+i1,n+i0],np.c_[i0,i1,n+i1]]),mt)
        for i in range(12):t=i*PI/6+.13;m.ell(2.31*cos(t),2.31*sin(t),.16,.035,.035,.025,'steel',6,3);m.ell(2.17*cos(t),2.17*sin(t),-.2,.05,.05,.05,'e_cyan',6,4)
        # rail with rope, open at the south where you fish
        for i in range(9):t=-.65+i*(PI+1.3)/8;m.tube([(2.62*cos(t),2.62*sin(t),0),(2.62*cos(t),2.62*sin(t),.62)],.035,'mustard',6);m.ell(2.62*cos(t),2.62*sin(t),.64,.05,.05,.05,'brass',6,4)
        for z in(.35,.58):m.tube([(2.62*cos(t),2.62*sin(t),z-.05*abs(sin((t+.65)*8/(PI+1.3)*PI))) for t in np.linspace(-.65,PI+.65,33)],.018,'creamd',4)
    cc(HX,HY,2.5,.16);light(HX,HY,-.4,.6,(.15,.7,.9),1.2,.15,'hatch')
    # gantry
    with m.at(HX,HY):
        for s in(-1,1):
            m.tube([(s*3.1,3.3,0),(s*2.3,2.5,2.5)],[(.1,.08)]*2,'mustard',6);m.tube([(s*3.3,1.7,0),(s*2.3,2.4,2.5)],[(.08,.06)]*2,'mustard',6);m.box(s*3.1,3.3,0,.4,.36,.08,'iron',.02);m.box(s*3.3,1.7,0,.36,.36,.08,'iron',.02)
        m.box(0,2.45,2.45,4.9,.2,.2,'mustard',.03);[m.box(-2.1+i*.6,2.34,2.47,.3,.02,.16,'dark',0,ry=.0) for i in range(8)]
        m.box(0,1.2,2.5,.18,2.6,.16,'mustard',.03);m.box(0,.0,2.3,.14,.3,.3,'iron',.03);m.cylx(0,0,2.28,.17,.08,'brass',14);m.tube([(0,.0,2.1),(0,0,-1.2)],.014,'steel',4);m.tube([(0,.15,2.35),(0,3.1,1.0)],.014,'steel',4)
        m.ell(0,0,1.0,.09,.09,.13,'orange',10,6);m.lathe(0,0,.92,[(.09,0),(.095,.03),(.09,.06)],'cream',10)
        # winch bed; the drum is a prop
        m.box(0,3.35,0,1.7,.9,.35,'iron',.04);[m.box(s*.68,3.35,.35,.14,.6,.75,'rust',.04) for s in(-1,1)];m.box(1.05,3.35,.3,.5,.5,.6,'teald',.05);m.cylx(.9,3.35,.72,.12,.3,'copper',10);m.box(-1.05,3.2,.0,.3,.3,.95,'steeld',.04)
        m.tube([(-1.05,3.1,.95),(-1.05,2.98,1.25)],.018,'steel',5);m.ell(-1.05,2.98,1.27,.045,.045,.045,'red',7,5);m.box(-1.05,3.04,.6,.2,.02,.2,'e_green',.004,emis=130)
    prop('winch_drum',HX,HY+3.35,.82);col(HX-1.35,HY+2.85,HX+1.4,HY+3.85,1.2);cc(HX-3.1,HY+3.2,.24,2);cc(HX+3.1,HY+3.2,.24,2);cc(HX-3.3,HY+1.7,.22,2);cc(HX+3.3,HY+1.7,.22,2)
    light(HX,HY+2.1,2.2,.5,GOLD,2.2,.05,'gantry')
    for s in(-1,1):m.lathe(HX+s*2.3,HY+2.3,2.22,[(.12,0),(.06,.14),(0,.16)],'red',10);m.ell(HX+s*2.3,HY+2.3,2.22,.07,.07,.06,'e_bulb',7,4)
    # drying racks with the catch
    def rack(x,y,w,ks,rz=0):
        with m.at(x,y,0,rz):
            for s in(-1,1):m.tube([(s*w/2,-.3,0),(s*w/2,0,1.75)],.03,'woodd',5);m.tube([(s*w/2,.3,0),(s*w/2,0,1.75)],.03,'woodd',5)
            m.tube([(-w/2-.1,0,1.72),(w/2+.1,0,1.72)],.028,'wood',6)
            for i,k in enumerate(ks):
                with m.at(-w/2+(i+.5)*w/len(ks),0,1.62):m.tube([(0,0,.0),(0,0,.1)],.006,'steel',3);fish(m,k,U(.85,1.1))
        if rz==0:col(x-w/2-.1,y-.3,x+w/2+.1,y+.3,1.7)
        else:col(x-.3,y-w/2-.1,x+.3,y+w/2+.1,1.7)
    rack(-21.5,-3.3,2.2,(0,1,2,0));rack(-11.2,-11.3,2.6,(2,3,1,5,4))
    # bait bench with glowing jars
    with m.at(-22.35,-7.3,0,PI/2):
        m.box(0,0,.75,2.4,.8,.07,'steeld',.02);[m.box(x,0,0,.12,.7,.75,'iron',.02) for x in(-1.1,1.1)];m.box(0,.36,.82,2.4,.05,.25,'steeld',.01)
        for i in range(6):c=('e_cyan','e_green','e_pink','e_amber','e_cyan','e_green')[i];x=-.95+i*.25;m.cyl(x,.2,.82,.08,.18,c,9,.012,emis=140);m.cyl(x,.2,1.0,.07,.04,'brass',8,.008)
        m.box(.75,-.05,.82,.5,.4,.03,'woodl',.01);m.ell(.75,-.05,.88,.16,.07,.05,'teall',9,5);m.box(.55,-.2,.85,.25,.04,.012,'steel',0,rz=.3)
    col(-22.8,-8.55,-21.92,-6.05,.95);light(-22.1,-7.9,1.05,.3,(.3,1,.7),.7,.12,'jars')
    for x,y,c in((-20.2,-10.6,'steel'),(-19.7,-11.1,'red'),(-14.1,-9.9,'teal')):
        m.lathe(x,y,0,[(.15,0),(.21,.32),(.2,.32),(.14,.05),(0,.05)],c,12,split=60);m.cyl(x,y,.2,.175,.02,'water',10,0);m.tube([(x-.2,y,.31),(x,y+.05,.44),(x+.2,y,.31)],.009,'steel',4,smooth=2);cc(x,y,.2,.3)
    m.ell(-20.2,-10.6,.25,.08,.05,.05,'pink',7,4)
    with m.at(-22.2,-10.9,0,.1):crate(m,1.,.8,.6,'teal','steeld','cream')
    with m.at(-22.1,-10.9,.62):cablecoil(m,.25,'creamd',3)
    col(-22.8,-11.4,-21.6,-10.4,.65)
    with m.at(-10.1,-4.2):
        m.box(0,0,0,1.3,1.,.85,'cream',.05);m.box(0,0,.85,1.36,1.06,.1,'teall',.03);m.box(0,-.52,.7,.2,.05,.06,'brass',.01)
        with m.at(.3,.1,.95):mug(m,'cream')
        m.box(-.3,.1,.95,.4,.3,.1,'red',.02);m.cylx(-.3,-.06,1.0,.05,.02,'dark',8,'y')
    col(-10.8,-4.75,-9.4,-3.65,.95)
    # nets, floats and a life ring on the wall
    with m.at(-16.9,-2.08,1.5,rx=PI/2):m.lathe(0,0,0,[(.2,0),(.32,.02),(.36,.07),(.32,.12),(.2,.12),(.17,.06),(.2,0)],'orange',18,split=60);[m.box(.28*cos(q*PI/2+.7),.28*sin(q*PI/2+.7),.02,.1,.2,.115,'white',.02,rz=q*PI/2+.7) for q in range(4)]
    for i in range(7):m.tube([(-19.+i*.22,-2.1,2.),(-18.95+i*.2,-2.16,1.6),(-19.05+i*.24,-2.14,1.05)],.011,'creamd',3)
    for j in range(5):m.tube([(-19.1+q*.36,-2.15,1.85-j*.18-.06*(q%2)) for q in range(5)],.011,'creamd',3)
    for i,c in enumerate(('red','mustard','teall')):m.ell(-18.9+i*.5,-2.2,1.05,.1,.1,.12,c,9,6)
    for i in range(3):m.tube([(-15.6+i*.18,-2.12,.35),(-15.5+i*.16,-2.14,2.0)],[.02,.008],('woodl','brass','rust')[i],5)
    with m.at(-18.3,-10.6,0,.4):stool(m,.42,.22,'teal')
    with m.at(-15.6,-10.5):cablecoil(m,.27,'teall',4)

# =============================================================== DOCK
def dock():
    m=D['dock'];x0,y0,x1,y1=BAY
    # bay frame, lip and mullions over open space
    for (cx,cy,sx,sy) in((0,y1+.0,5.3,.2),(0,y0,5.3,.2),(x0,(y0+y1)/2,.2,4.2),(x1,(y0+y1)/2,.2,4.2)):m.box(cx,cy,-.02,sx,sy,.14,'brass',.03);m.box(cx,cy,-.55,sx*(1 if sx>1 else .9),sy*(1 if sy>1 else .9),.54,'steeld',.02)
    for x in(-.85,.85):m.box(x,-10.5,-.12,.1,4.,.12,'teald',.03)
    for y in(-11.15,-9.85):m.box(0,y,-.12,5.,.1,.12,'teald',.03)
    for i in range(6):
        for y in(y1-.16,y0+.16):m.ell(-2.1+i*.84,y,-.2,.05,.05,.04,'e_amber',6,4)
    col(x0-.1,y0-.1,x1+.1,y1+.1,.14)
    for sx in(-1,1):
        for sy in(-1,1):
            with m.at(sx*2.62,-10.5+sy*2.1,0):m.cyl(0,0,0,.11,.62,'mustard',10,.03);m.lathe(0,0,.2,[(.114,0),(.114,.12)],'dark',10);m.ell(0,0,.68,.07,.07,.08,'e_red' if sy<0 else 'e_amber',8,5)
            light(sx*2.62,-12.4,.75,.12,RED,.7,.5,'beacon') if sy<0 else None
    for sx in(-1,1):   # clamp arms reaching over the bay
        with m.at(sx*2.75,-11.3,0):m.box(sx*.25,0,0,.7,.9,.5,'rust',.05);m.box(-sx*.3,0,.35,.9,.3,.2,'steeld',.04);m.box(-sx*.78,0,.1,.18,.5,.4,'mustard',.04);m.cylx(-sx*.1,0,.6,.08,.5,'steel',10);m.box(sx*.25,-.46,.12,.5,.02,.2,'mustard',0)
        col(sx*3.0-.4,-11.78,sx*3.0+.4,-10.82,.6)
    # control post
    with m.at(3.6,-9):
        m.box(0,.05,0,.9,.55,.1,'dark',.02);m.box(0,.08,.1,.7,.4,.75,'teal',.05)
        with m.at(0,0,.86,rx=.45):
            m.box(0,.05,0,1.05,.6,.09,'steeld',.03);m.box(-.25,.1,.09,.4,.32,.015,'scr',0,emis=80);m.tube([(-.4,.05,.112),(-.3,.18,.112),(-.2,.05,.112),(-.12,.2,.112)],.009,'e_green',4)
            m.lathe(.25,.12,.09,[(.13,0),(.13,.03),(.1,.04)],'mustard',14);m.lathe(.25,.12,.1,[(.09,0),(.09,.05),(.07,.08),(0,.085)],'e_red',14);[m.box(-.4+i*.11,-.16,.09,.08,.07,.025,('cream','e_amber','e_green','cream','mustard','cream','e_cyan','cream')[i],.008) for i in range(8)]
        m.tube([(.6,.15,0),(.6,.15,1.5)],.025,'steel',6);m.lathe(.6,.15,1.5,[(.07,0),(.07,.16),(0,.2)],'e_green',10)
    col(3.05,-9.3,4.15,-8.65,1.);light(4.2,-8.9,1.6,.14,GRN,.8,.1,'signal');
    # suits on hooks
    m.box(5.,-7.1,1.72,5.2,.08,.09,'woodd',.015)
    for i,(c,hc) in enumerate((('orange','cream'),('teal','mustard'),('mustard','teal'),('plum','orange'))):
        with m.at(2.95+i*.98,-7.3,0):
            m.tube([(0,.15,1.72),(0,.05,1.62)],.015,'brass',5);m.box(0,0,.95,.44,.24,.62,c,.09);m.lathe(0,0,1.54,[(.14,0),(.14,.05),(.1,.05),(.1,.01),(0,.01)],'steel',12)
            for s in(-1,1):m.tube([(s*.22,0,1.48),(s*.32,-.02,1.2),(s*.31,-.04,.92)],[.085,.075,.065],c,8);m.ell(s*.31,-.05,.86,.06,.05,.07,'leather',7,5);m.tube([(s*.12,0,1.),(s*.13,-.0,.6),(s*.13,0,.3)],[.11,.09,.085],c,8);m.box(s*.13,-.06,.08,.17,.3,.18,'dark',.05)
            m.box(0,-.13,1.2,.26,.05,.18,'hull',.02);m.box(-.06,-.16,1.27,.05,.02,.04,'e_green',0);m.box(0,-.135,1.02,.4,.04,.05,'leather',.01);m.box(.1,-.13,1.42,.12,.012,.07,'cream',0)
            m.ell(0,.02,1.98,.17,.17,.18,hc,14,9);m.ell(0,-.05,1.98,.14,.13,.12,'glass',12,7,emis=30);m.lathe(0,.02,1.8,[(.15,0),(.16,.03),(.13,.05)],'brass',12)
    m.box(5.,-7.14,1.76,5.,.3,.04,'wood',.01);col(2.45,-7.55,6.4,-7,1.8)
    with m.at(7.4,-7.65,0,.05):
        m.box(0,.1,0,.9,.6,1.7,'teald',.03);[m.box(-.22+i*.44,-.215,.06,.4,.03,1.58,'teal',.015) for i in range(2)];[m.box(-.22+i*.44,-.24,1.3+q*.07,.26,.01,.03,'dark',0) for i in range(2) for q in range(3)];m.box(.1,-.24,.7,.16,.012,.16,'pink',0,ry=.3);m.box(-.3,-.24,1.,.12,.012,.12,'cream',0,ry=-.2)
    col(6.9,-7.95,7.95,-7,1.7)
    # benches + dressing
    with m.at(7.2,-11.9):m.box(0,0,.42,1.4,.45,.06,'wood',.02);[m.box(x,0,0,.08,.4,.42,'iron',.015) for x in(-.55,.55)];m.box(.3,0,.48,.35,.3,.1,'orange',.04)
    col(6.5,-12.15,7.9,-11.65,.5)
    with m.at(-6.9,-12.1,0,.05):crate(m,1.3,.9,.8,'teald','mustard','cream')
    with m.at(-6.9,-12.,.83,.3):crate(m,.7,.6,.45,'wood','iron','red')
    with m.at(-5.6,-12.35,0,-.1):crate(m,.8,.7,.55,'rust','steel','cream')
    col(-7.6,-12.7,-5.15,-11.55,1.)
    with m.at(-7.5,-7.6):m.cyl(0,0,0,.24,1.25,'red',14,.12);m.cyl(0,0,1.23,.06,.14,'brass',8)
    cc(-7.5,-7.6,.3,1.3)
    m.tube([(-7.3,-7.6,1.1),(-6.7,-7.9,.4),(-6.2,-8.4,.05),(-5.2,-9.3,.05),(-5.6,-10.3,.05),(-4.4,-10.6,.05)],.045,'orange',7,smooth=4);m.cylx(-4.2,-10.62,.07,.075,.3,'brass',9)
    with m.at(5.8,-9.9):cablecoil(m,.3,'yellow',3)
    with m.at(5.2,-12.5,0,.1):toolbox(m)
    with m.at(-1.2,-7.55):m.box(0,.1,0,1.9,.45,.45,'steeld',.03);m.box(0,.1,.45,1.96,.5,.05,'wood',.015);[m.box(-.6+i*.6,-.13,.08,.5,.03,.32,('orange','cream','teal')[i],.012) for i in range(3)]
    col(-2.2,-7.7,-.2,-7,.5)
    with m.at(-.6,-7.45,.5):m.ell(0,0,.15,.15,.15,.15,'cream',12,8);m.ell(0,-.05,.16,.12,.12,.1,'glass',10,6,emis=30)
    light(-1.2,-7.5,2.,.4,PALE,1.3,.02,'work');light(6.2,-10.9,2.3,.4,GOLD,1.5,.03,'hang');prop('lamp_hang',6.2,-10.9,2.9);light(-6.,-10.6,2.3,.4,GOLD,1.5,.03,'hang');prop('lamp_hang',-6.,-10.6,2.9)
    m.box(-1.2,-7.1,2.02,1.2,.12,.08,'steel',.02);m.box(-1.2,-7.14,1.98,1.1,.07,.05,'e_bulb',0)
    for y in(-9.,-12.):m.box(-7.86,y,.55 if 0 else .56,.0001,.0001,.0001,'red',0) if 0 else None

# =============================================================== BUNKS + BATH
def bunks():
    m=D['bunks']
    def quilt(x0,x1,y0,y1,z,pal,n=5,k=3):
        for i in range(n):
            for j in range(k):
                a=x0+(x1-x0)*i/n;b=x0+(x1-x0)*(i+1)/n;c=y0+(y1-y0)*j/k;d=y0+(y1-y0)*(j+1)/k;mt=pal[(i*2+j*3+(i*j)%2)%len(pal)]
                V=[(a,c,z),(b,c,z),(b,d,z),(a,d,z),((a+b)/2,(c+d)/2,z+.035)];N=unit([(-.4,-.4,1),(.4,-.4,1),(.4,.4,1),(-.4,.4,1),(0,0,1)]);m.raw(V,N,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mt)
                if j==0:m.quad((a,c-.02,z-.26),(b,c-.02,z-.26),(b,c,z),(a,c,z),mt)
    def bunk(x,pal1,pal2,cur):
        with m.at(x,-7.72):
            for sx in(-1.1,1.1):
                for sy in(-.5,.5):m.box(sx,sy,0,.1,.1,1.75,'woodd',.02)
            for z in(.32,1.2):m.box(0,0,z,2.2,1.05,.14,'wood',.025);m.box(0,.02,z+.13,2.06,.92,.12,'cream',.05)
            for z,p in((.585,pal1),(1.465,pal2)):
                quilt(-1.0,.45,-.5,.42,z,p)
                with m.at(.75,.0,z-.05):cushion(m,.46,.66,.17,'white',.05)
            m.box(-.3,-.53,1.36,1.5,.05,.12,'woodd',.015)
            for i in range(4):m.box(-1.32,-.35,.3+i*.32,.3 if 0 else .05,.5,.05,'brass',.01)
            m.grid(lambda u,v:(.75+u*.36,-.56-.03*sin(u*22),.46+v*.72),8,2,cur,two=False,vcol=lambda u,v:.8+.3*sin(u*22))
            m.box(.35,-.4,.02,.7,.4,.24,'woodl',.02);m.box(.35,-.61,.1,.16,.02,.04,'brass',.004)
            m.ell(.95,.38,1.05,.05,.05,.05,'e_warm',7,5)
        col(x-1.35,-8.3,x+1.18,-7,1.7)
    bunk(15.,['mustard','red','cream','teal'],['navy','teall','cream'],'rust')
    bunk(21.6,['pink','plum','cream','mustard'],['greend','orange','cream'],'teal')
    m.ell(14.3,-7.5,1.55,.1,.09,.12,'woodl',9,6);m.ell(14.3,-7.52,1.7,.09,.08,.08,'woodl',9,6);[m.ell(14.3+s*.07,-7.5,1.77,.03,.02,.03,'woodl',6,4) for s in(-1,1)]  # bear
    # plunge bath
    with m.at(18,-9.5):
        R=1.32;m.lathe(0,0,0,[(R+.08,0),(R+.08,.06),(R,.08),(R+.03,.7),(R+.08,.72),(R+.08,.78),(R-.06,.8),(R-.1,.78),(R-.1,.5)],'copper',32)
        for i in range(22):
            t=i*2*PI/22;m.box((R+.03)*cos(t),(R+.03)*sin(t),.07,.05,.36,.62,rng.choice(['wood','woodl','plank']),.012,rz=t,jit=.1)
        for z in(.2,.55):m.lathe(0,0,z,[(R+.065,0),(R+.075,.03),(R+.065,.06)],'brass',32)
        m.ell(0,0,.64,R-.09,R-.09,.012,'water',28,6,lo=.5,emis=80,col='3fb0b4');[m.ell(.75*cos(q*1.1+2)*U(.5,1.1),.75*sin(q*1.1+2)*U(.5,1.1),.655,U(.08,.2),U(.08,.2),.05,'white',8,4,lo=.5) for q in range(9)]
        m.ell(.35,-.3,.7,.075,.055,.05,'yellow',9,5);m.ell(.41,-.3,.77,.04,.04,.04,'yellow',7,5);m.ell(.455,-.3,.765,.02,.018,.01,'orange',5,3)
        pipe(m,[(0,2.38,1.2) if 0 else (0,1.72,1.2),(0,1.3,1.2),(0,1.05,1.0)],.055,'brass',False);
        for s in(-1,1):
            m.lathe(s*1.75,.75,0,[(.16,0),(.16,.05),(.08,.1),(.08,.55),(.13,.6),(.13,.66),(.0,.6)],'copper',12)
        m.box(-.2,-1.55,0,1.1,.4,.18,'wood',.02);m.box(-.2,-1.4,.18,1.,.28,.17,'woodl',.02)
        with m.at(1.05,-.95,.8):candle(m,.1,.035)
        with m.at(1.18,-.75,.8):candle(m,.07,.035)
        with m.at(-1.15,-.8,.8):bottle(m,'redd',.28,.04,'cream')
        m.lathe(-.98,-1.0,.8,[(.03,0),(.008,.01),(.008,.08),(.035,.12),(.03,.18),(0,.1)],'glass',8,split=60)
        m.grid(lambda u,v:(-1.42+.0*u-.06*sin(v*3)-.05,-.35+u*.5,.3+v*.52),4,3,'red',vcol=lambda u,v:1.35 if int(v*6)%2 else .9) 
    cc(18,-9.5,1.44,.8);smoke(18,-9.5,.8,1.,1.6,'bath');smoke(16.25,-8.75,.7,.12,.7,'vent');smoke(19.75,-8.75,.7,.12,.7,'vent');light(18,-9.5,.9,.6,(.35,.85,.85),.7,.08,'bath');light(12.2,-9.6,2.3,.35,GOLD,1.6,.03,'hang');prop('lamp_hang',12.2,-9.6,2.9)
    # towels, vanity
    with m.at(18.,-7.12,1.4):
        m.tube([(-.95,-.06,0),(.95,-.06,0)],.022,'brass',6)
        for i,c in enumerate(('cream','teall','pink')):m.grid(lambda u,v:(-.85+i*.58+u*.48,-.1-.012*sin(u*12),-.6*(1-v)),5,2,c,vcol=lambda u,v:.9+.12*sin(u*12))
    with m.at(22.4,-10.2,0,-PI/2):
        m.box(0,0,.7,1.5,.6,.06,'woodl',.02);m.box(0,.05,0,1.4,.5,.7,'pink',.03);[m.box(-.35+i*.7,-.21,.35,.6,.03,.28,'cream',.015) for i in range(2)];m.box(0,.2,.76,1.1,.06,.75,'brass',.03);m.box(0,.165,.81,1.,.02,.65,'glass',0,emis=60)
        for i in range(5):
            for s in(-1,1):m.ell(s*.56,.15,.86+i*.15,.04,.04,.04,'e_bulb',6,4)
        for i,c in enumerate(('red','brass','plum')):m.cyl(-.5+i*.12,-.1,.76,.03,.1,c,7,.01)
    col(22.05,-11.,23,-9.4,1.5);light(21.9,-10.2,1.1,.25,GOLD,1.,.02,'vanity')
    with m.at(21.6,-10.2):stool(m,.42,.2,'pink') if 0 else None
    # laundry line at the south ledge
    a,b=(9.5,-11.55,2.0),(15.2,-11.55,2.0)
    for p in(a,b):m.tube([(p[0],p[1],0),(p[0],p[1],2.05)],.035,'woodd',6);m.box(p[0],p[1],0,.3,.3,.06,'woodd',.015);cc(p[0],p[1],.16,2)
    f=lambda t:(a[0]+(b[0]-a[0])*t,a[1],2.0-.18*4*t*(1-t));m.tube([f(t) for t in np.linspace(0,1,13)],.01,'creamd',4)
    for t,g in((.1,('s','red',None)),(.26,('k','teall')),(.31,('k','mustard')),(.45,('s','cream','navy')),(.6,('p','pink')),(.72,('k','orange')),(.77,('k','plum')),(.9,('s','denim',None))):
        p=f(t)
        with m.at(*p):
            m.box(0,-.02,-.02,.02,.03,.06,'woodl',0)
            if g[0]=='s':shirt(m,g[1],.5,.55,g[2])
            elif g[0]=='k':sock(m,g[1])
            else: # polka-dot bloomers
                m.grid(lambda u,v:((u-.5)*.42,.015*sin(u*9),-.2*(1-v)),4,1,'pink',two=True);[m.grid(lambda u,v:(s*.11+(u-.5)*.2,.0,-.2-.12*(1-v)),2,1,'pink',two=True) for s in(-1,1)];[m.box(U(-.17,.17),-.025,-U(.05,.27),.035,.008,.035,'white',0) for _ in range(9)]
    with m.at(12.6,-11.2):m.lathe(0,0,0,[(.24,0),(.32,.3),(.3,.3),(.22,.06),(0,.06)],'woodl',14,split=60);m.ell(0,0,.28,.25,.24,.1,'cream',9,5);m.ell(.1,-.05,.33,.13,.1,.07,'red',7,4)
    cc(12.6,-11.2,.32,.35)
    with m.at(12.3,-9.3):rug(m,2.6,1.7,['c25a3a','ead2a0','2f6f6c','d98f3c'],2,.2)
    with m.at(9.55,-7.55):m.box(0,0,0,.8,.8,.55,'leather',.05);[m.box(x,-.0,0,.08,.84,.57,'brass',.01) for x in(-.25,.25)];m.box(0,0,.55,.84,.84,.05,'leather',.02)
    col(9.05,-7.98,9.98,-7,.6)
    with m.at(9.55,-7.55,.6):plant(m,0,1.,'yellow')
    col(16.7,-7.3,19.2,-7,1.)
    for i in range(3):
        with m.at(19.9+i*.02,-11.65,0) if i==0 else m.at(20.5+i*.4,-11.6):plant(m,(4,0,1)[i],(1.5,1.2,1.1)[i])
    col(19.6,-11.95,21.7,-11.35,.4)

def flat(m,x,y,r,mat,z=.007,sq=.7,n=14,**k):
    """irregular puddle / stain / decal"""
    p=U(0,6);a=np.arange(n)*2*PI/n;q=1+.18*np.sin(a*2+p)+.1*np.sin(a*3+p*2);V=np.vstack([[x,y,z],np.c_[x+r*q*np.cos(a),y+r*sq*q*np.sin(a),np.full(n,z)]]);m.raw(V,np.tile([0,0,1.],(n+1,1)),[(0,1+i,1+(i+1)%n) for i in range(n)],mat,**k)
def arrow(m,x,y,rz,mat='mustard',s=1.):
    with m.at(x,y,.006,rz,sc=s):m.quad((-.5,-.09,0),(.1,-.09,0),(.1,.09,0),(-.5,.09,0),mat);m.raw([(.1,-.26,0),(.5,0,0),(.1,.26,0)],[(0,0,1)]*3,[(0,1,2)],mat)
def dressing():
    # commons: card table, papers, runner to the chapel
    m=D['galley']
    with m.at(-4.4,-3.2):
        ruground(m,1.75,['23474a','c79a4a','23474a','7a2a26','c79a4a'],n=24);m.cyl(0,0,.66,.72,.06,'woodd',24,.02);m.cyl(0,0,.722,.62,.008,'greend',22,0);m.cyl(0,0,.05,.07,.62,'brassd',8);m.cyl(0,0,0,.36,.05,'iron',14)
        for i in range(4):
            a=i*PI/2+.5
            for q in range(3):m.box(.42*cos(a+q*.16-.16),.42*sin(a+q*.16-.16),.732+q*.002,.11,.075,.003,'white',0,rz=a+q*.2)
        for i in range(9):m.cyl(U(-.18,.18),U(-.18,.18),.73,.035,U(.012,.05),rng.choice(['red','mustard','teall','cream']),8,0)
        with m.at(.45,.3,.73):mug(m,'red')
        with m.at(-.5,-.05,.73):bottle(m,'emerald',.3,.05,'cream')
        with m.at(.1,.45,.73):candle(m,.08,.04)
        for a in(.5,2.2,3.6,5.3):
            with m.at(1.12*cos(a),1.12*sin(a)):stool(m,.46,.2,'redd')
    cc(-4.4,-3.2,.74,.75)
    for a in(.5,2.2,3.6,5.3):cc(-4.4+1.12*cos(a),-3.2+1.12*sin(a),.17,.45)
    with m.at(.0,4.6):rug(m,1.5,3.6,['7a2a26','c79a4a','23474a','a5452f'],0,.2)
    for x,y,r in((2.2,-4.7,.3),(2.45,-4.55,1.2),(5.9,-3.3,2.),(-6.8,3.1,.4)):m.box(x,y,.004,.32,.22,.006,rng.choice(['paper','cream']),0,rz=r)
    for s in(0,.16):m.ell(5.1+s,-3.05,.045,.05,.12,.045,'pink',8,5)          # slippers
    with m.at(1.9,1.6,.02,.4):m.ell(0,0,.05,.06,.06,.05,'yellow',8,5)
    # workshop: walkway paint, an exploded gun on a tarp, trolley, stains
    m=D['workshop']
    for x0,x1,y0,y1 in((-13.4,-9.1,2.13,2.2),(-13.4,-9.1,-.68,-.61),(-13.55,-13.48,-1,2.2)):
        if x1-x0>1:m.quad((x0,y0,.005),(x1,y0,.005),(x1,y1,.005),(x0,y1,.005),'mustard')
    arrow(m,-12.2,.75,PI);arrow(m,-12.2,-.3,-PI/2,'cream',.8)
    for x,y,r in((-16.,7.,.5),(-14.6,5.6,.32),(-18.6,4.2,.45),(-12.6,6.6,.6),(-20.2,.9,.4)):flat(m,x,y,r,'dark',.004,U(.5,.9))
    with m.at(-18.1,2.0,0,.12):
        m.grid(lambda u,v:((u-.5)*3.,(v-.5)*1.9,.012+.012*sin(u*14+v*3)*sin(v*11)),8,5,'denim',vcol=lambda u,v:.9+.2*sin(u*14+v*3));m.quad((-1.4,-.9,.03),(-1.25,-.9,.03),(-1.25,.9,.03),(-1.4,.9,.03),'cream')
        m.cylx(-.35,.45,.12,.085,1.4,'steel',12);m.cylx(.5,.45,.12,.12,.35,'orange',12);m.cylx(-1.05,.45,.12,.11,.14,'iron',12);m.box(.1,-.05,.03,.75,.32,.2,'steeld',.03);m.box(.1,-.22,.1,.5,.02,.08,'mustard',0);m.cylx(-.75,-.05,.08,.06,.5,'copper',8)
        for i in range(5):m.lathe(-1.1+i*.26,-.6,.03,[(.09-.008*i,0),(.09-.008*i,.05),(.05,.06),(.05,0)],('brass','steel','copper','steel','brass')[i],10)
        for i in range(8):m.cyl(.35+.1*(i%4),-.6+.12*(i//4),.03,.028,.05,'brass',6,0)
        m.box(.95,-.35,.03,.09,.4,.05,'red',.0,rz=.3)
    with m.at(-13.3,6.9,0,.2):
        for z in(.18,.62):m.box(0,0,z,.95,.6,.05,'red',.02)
        for sx in(-.42,.42):
            for sy in(-.25,.25):m.box(sx,sy,.05,.05,.05,.75,'steel',0);m.cyl(sx,sy,0,.05,.07,'rubber',8)
        m.tube([(.5,-.25,.7),(.62,-.25,.9),(.62,.25,.9),(.5,.25,.7)],.02,'steel',5)
        for i in range(5):m.cyl(-.33+i*.14,.12,.67,.05,U(.08,.2),rng.choice(['steel','brass','teall','cream']),8)
        m.box(-.1,-.14,.67,.5,.05,.03,'steel',0,rz=.2)
        with m.at(.3,-.12,.67):mug(m,'yellow')
        with m.at(-.1,0,.23):toolbox(m,'teal')
    col(-13.85,6.5,-12.65,7.3,.9)
    m=D['bridge']
    for p in([(14.2,2.4,.03),(13.6,4.2,.03),(14.,5.6,.03),(14.4,6.9,.03)],[(16.4,.3,.03),(18.4,-.6,.03),(20.,-1.4,.03),(21.8,-1.2,.03)]):m.tube(p,.045,'rubber',6,smooth=4)
    for x,y in((13.65,4.5),(18.6,-.7)):m.box(x,y,0,.5,.34,.04,'mustard',.01,rz=.1)
    with m.at(18.2,-2.9,0,-.2):
        for z in(.2,.68):m.box(0,0,z,.95,.55,.04,'wood',.02)
        for sx in(-.43,.43):
            for sy in(-.23,.23):m.box(sx,sy,.05,.04,.04,.85,'brass',0)
        m.lathe(-.15,0,.72,[(.08,0),(.14,.06),(.13,.15),(.05,.2),(0,.2)],'cream',12,split=60);m.ell(-.15,0,.94,.025,.025,.025,'red',6,4);m.tube([(-.03,0,.78),(.05,0,.85),(.08,0,.9)],[.03,.02,.018],'cream',6)
        for x,y in((.2,.12),(.32,-.08)):
            with m.at(x,y,.72):mug(m,'cream')
        with m.at(-.1,0,.24):crate(m,.5,.35,.22)
    col(17.7,-3.25,18.7,-2.5,.9)
    m.raw([(15+3.6*cos(a+d),1+3.6*sin(a+d) if 0 else 1+q*sin(a+d),.004) for a in np.arange(4)*PI/2 for q,d in((3.5,0),)] ,[(0,0,1)]*4,[(0,1,2)],'brass') if 0 else None
    for i in range(4):
        a=i*PI/2+PI/4;c,s_=cos(a),sin(a);m.raw([(15+2.85*c-.12*s_,1+2.85*s_+.12*c,.004),(15+2.85*c+.12*s_,1+2.85*s_-.12*c,.004),(15+3.5*c,1+3.5*s_,.004)],[(0,0,1)]*3,[(0,1,2)],'brass')
    m=D['stern']
    for x,y,r in((-14.2,-9.2,.55),(-19.9,-9.6,.7),(-18.2,-10.9,.4),(-12.6,-6.4,.45),(-20.9,-5.6,.4)):flat(m,x,y,r,'water',.006,U(.5,.8),emis=10,col='4d7f86')
    for s in(0,.2):m.box(-13.2+s,-3.05,0,.13,.3,.08,'mustard',.03);m.cyl(-13.2+s,-2.98,.05,.075,.3,'mustard',9)
    with m.at(-9.7,-6.6,0,.1):crate(m,.8,.7,.55,'wood','iron','teal')
    with m.at(-9.65,-6.6,.57,.3):m.lathe(0,0,0,[(.2,0),(.24,.2),(.2,.2),(.18,.04),(0,.04)],'steel',12);[m.ell(U(-.1,.1),U(-.1,.1),.16,.09,.045,.05,('teall','pink','orange')[i],8,5) for i in range(3)]
    col(-10.15,-7.,-9.2,-6.2,.6)
    m=D['dock']
    arrow(m,-4.4,-8.4,0);arrow(m,5.9,-8.6,PI,'mustard')
    for x,y,r in((4.6,-11.5,.4),(-4.2,-11.9,.5)):flat(m,x,y,r,'dark',.004)
    m=D['bunks']
    for x,y,c in((13.7,-8.9,'red'),(13.95,-8.82,'red')):m.box(x,y,0,.11,.27,.07,c,.03)
    m.box(11.6,-10.6,.005,.3,.42,.02,'navy',0,rz=.5);m.grid(lambda u,v:(19.6+u*.6,-8.2+v*.35+.05*sin(u*9),.03+.03*sin(u*11)*sin(v*7)),5,3,'cream')
def deck():
    dressing();walls();galley();bar();bridge();workshop();quiet();stern();dock();bunks();floors()
    return D
STATIONS={'hob':[-3.5,5.05],'table':[-2,2.75],'couch':[4,-3.4],'bar':[5.95,3.05],'chart':[15,-1.05],'chair':[18.4,1.75],'bench':[-19,6.75],'furnace':[-12,8.7],'fabricator':[-19.95,3.],'quench':[-15,2.45],'press':[-10.8,2.95],
 'recorders':[1.35,11.45],'longline':[HX,HY-3.05],'launch':[3.8,-9.87],'bath':[18.5,-11.45],'bunks':[15.,-8.85],
 'npc_pym':[17.5,3.6],'npc_tam':[-16.2,7.1],'npc_quill':[4.1,10.],'npc_tutt':[6,5.2],'npc_gasket':[2.1,5.6],'spawn':[0,-1.8]}
