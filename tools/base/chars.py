"""Miniature cast. +X is forward, +Y is the figure's left, metres, feet at z=0."""
from props import *
from kit import _cap
ANCH={'head':'neck','armL':'shoulderL','armR':'shoulderR','legL':'hipL','legR':'hipR','eyeL':'eyeL','eyeR':'eyeR'}
UF=(1,0,0)
def tb(m,pts,r,mat,seg=8,**k): m.tube(pts,r,mat,seg,up=UF,**k)
class Fig:
    def __init__(s,hip=.80,hw=.105,sh=1.33,sw=.245,neck=1.43):
        s.p={k:M() for k in('body','head','armL','armR','legL','legR')};s.b=s.p['body']
        for m in s.p.values():m.jit=.02
        s.b.anchor('neck',(0.0,0,neck));s.b.anchor('shoulderL',(0,sw,sh));s.b.anchor('shoulderR',(0,-sw,sh));s.b.anchor('hipL',(0,hw,hip));s.b.anchor('hipR',(0,-hw,hip))
        s.hip,s.hw,s.sh,s.sw,s.neck=hip,hw,sh,sw,neck
    def arms(s): return ((s.p['armL'],1),(s.p['armR'],-1))
    def legs(s): return ((s.p['legL'],1),(s.p['legR'],-1))
def skull(m,skin,stub=0,rx=.158,ry=.142,rz=.178,jaw=.2,z=.19,chin=.0,ears=True,neck=.062,nl=.08):
    def f(u,P):
        q=np.clip(-u[:,2],0,1);P=P.copy();P[:,1]*=1-jaw*q**1.3;P[:,0]+=np.where(u[:,0]>0,(chin+.012)*q,-0.0)-.012*(1-q);P[:,0]*=1-.1*q*(u[:,0]<0);t=np.clip(u[:,2],0,1);P[:,1]*=1+.03*t;return P
    vc=None
    if stub:th=np.linspace(PI,0,12);u=np.array([(math.sin(t)*cos(a),cos(t)) for t in th for a in np.arange(14)*2*PI/14]);vc=1-stub*np.clip((u[:,1]-.45+(-u[:,0])*.55)*4,0,1)
    m.ell(0,0,z,rx,ry,rz,skin,14,11,f=f,jit=0,hq=True,vcol=vc);m.tube([(-.012,0,-.05),(-.004,0,nl)],neck,skin,10,cap=False,jit=0)
    if ears:
        for s in(-1,1):m.ell(-.012,s*(ry+.004),z-.0,.03,.018,.042,skin,7,5,jit=0)
def face(m,skin,brow='dark',lip=None,z=.19,iris='dark',lash=0,nose=1.,bw=.012,browup=0.,smile=.012,lid=None,mw=.04,blush=None,ew=1.):
    zz=z+.028
    for s in(-1,1):
        with m.at(.128,s*.056,zz,s*.3):
            m.ell(0,0,0,.024,.036*ew,.032,'white',10,6,jit=0,hq=True);m.ell(.0135,-s*.003,-.001,.0145,.021,.025,iris,10,6,jit=0,hq=True);m.ell(.0262,s*.005,.0095,.004,.0065,.007,'white',6,3,emis=150,jit=0,hq=True)
            m.tube([(.011,-.036*ew,.013),(.0245,-.013,.0295),(.0245,.013,.0295),(.011,.037*ew,.013)],[.006,.0085+.003*lash,.0085+.003*lash,.006+.002*lash],lid or ('black' if lash else brow),5,jit=0)
            m.tube([(.018,-s*.034,.052+browup*.4),(.027,s*.002,.062+browup),(.010,s*.04,.05+browup*.6)],[bw*.8,bw,bw*.5],brow,5,jit=0)
    m.ell(.158,0,z-.018,.026*nose,.0205*nose,.028*nose,skin,8,6,jit=0);m.tube([(.143,0,z+.04),(.166*(.94+.06*nose),0,z-.008)],[.01,.015*nose],skin,6,jit=0)
    lc=lip or skin;w=mw
    m.tube([(.136,-w,z-.078+smile),(.149,-w*.45,z-.084),(.152,0,z-.083),(.149,w*.45,z-.084),(.136,w,z-.078+smile)],[.004,.0095,.011,.0095,.004],lc,6,jit=0,**({} if lip else {'vcol':[.62]*5}))
    if blush:
        for s in(-1,1):m.ell(.118,s*.083,z-.03,.022,.026,.022,blush,7,5,jit=0)
def hand(m,mat,s,z=-.6,sc=1.15,curl=.35,thumb=None,x=0,y=0):
    """s: +1 left; palm faces the body, fingers down"""
    with m.at(x,y,z,0,0,-curl*.4,sc):
        m.ell(0,0,-.01,.052,.034,.058,mat,8,5,jit=0)
        for i in range(4):
            fx=-.036+i*.024;m.tube([(fx,0,-.045),(fx*1.05+.006,-s*.006,-.085),(fx+.018,-s*.02,-.115)],[.0165,.0155,.012],mat,4,jit=0)
        m.tube([(.04,-s*.006,.005),(.068,-s*.016,-.025),(.07,-s*.022,-.058)],[.019,.0175,.013],mat,6,jit=0)
def boot(m,mat,sole,z,h=.26,w=.078,L=.15,toe=None,cuff=None):
    """z: ground height in the leg's frame"""
    tb(m,[(-.015,0,z+.07),(-.015,0,z+h*.6),(-.01,0,z+h)],[(w*.98,w*.88),(w*.95,w*.86),(w*1.06,w*.98)],mat,10,jit=0)
    def f(u,P):
        P=P.copy();k=np.clip(u[:,0],0,1);P[:,2]=np.where(P[:,2]<0,P[:,2]*.75,P[:,2]*(1-.18*k));return P
    m.ell(.045,0,z+.07,L,w*1.08,.082,toe or mat,12,8,f=f,jit=0)
    m.loft([(.045,0,z,L*.99,w*1.06,2.5),(.045,0,z+.012,L*1.05,w*1.16,2.5),(.045,0,z+.044,L*1.03,w*1.12,2.5)],sole,14,(False,True),ang=50,jit=0)
    if cuff:m.lathe(-.01,0,z+h-.035,[(w*1.05,0),(w*1.2,.012),(w*1.2,.05),(w*1.05,.06)],cuff,12,jit=0)
def coat(m,rings,mat,lining,op=(.5,.25),nu=22,amp=.0,kf=7,ph=0.,edge=None,seg_v=None):
    """open-front cloth shell; rings bottom->top (cx,cy,z,rx,ry,pow); op = half opening angle bottom/top"""
    n=len(rings)
    def f(u,v):
        q=v*(n-1);i=min(int(q),n-2);t=q-i;a,b=[np.array((list(r)+[2.])[:6],float) for r in(rings[i],rings[i+1])];r=a*(1-t)+b*t;o=op[0]*(1-v)+op[1]*v
        th=o+(2*PI-2*o)*u;c,s_=cos(th),sin(th);p=r[5];k=(abs(c)**p+abs(s_)**p)**(-1/p)*(1+amp*(1-v)**1.4*sin(kf*th+ph));return (r[0]+c*k*r[3],r[1]+s_*k*r[4],r[2])
    vc=lambda u,v:1+.16*(1-v)*sin(kf*(op[0]+(2*PI-2*op[0])*u)+ph)*(amp>0)
    m.grid(f,nu,(n-1)*1,mat,vcol=vc,jit=0)
    g=lambda u,v:tuple(np.array(f(1-u,v))*[.965,.965,1])
    m.grid(g,nu,(n-1),lining,jit=0)
    if edge:
        for u in(0.,1.):m.tube([f(u,v) for v in np.linspace(0,1,n)],edge[1],edge[0],5,jit=0)
        m.tube([f(u,0) for u in np.linspace(0,1,nu+1)],edge[1],edge[0],5,jit=0)
    return f
def band(m,path,r,z0,z1,g,mat,seg=9,e=.008,**k):
    """cuff that hugs a limb built by tb(): same path and radii, grown by g"""
    P=np.array(path,float);R=np.array([(q,q) if np.ndim(q)==0 else q for q in r],float);o=np.argsort(P[:,2]);z=P[o,2];zs=[z1,(z0+z1)/2+(z1-z0)*.2,z0]
    pts=[[np.interp(q,z,P[o,0]),np.interp(q,z,P[o,1]),q] for q in zs];rr=[[np.interp(q,z,R[o,j])+g*(.15 if i in(0,2) else 1) for j in(0,1)] for i,q in enumerate(zs)]
    m.tube(pts,rr,mat,_cap(12,R.max()),up=UF,jit=0,cap=False,hq=True,**k)
# ---------------------------------------------------------------- the hires' pressure suit
def suit(F,mat,acc,trim='cream',pack='steeld',glove='leather',bootm='dark',patches=('teal','cream'),w=1.):
    b=F.b;D_=mat+'d' if mat+'d' in MATS else None
    dark=''.join('%02x'%int(255*c*.72) for c in hexrgb(MATS[mat][0]))
    b.loft([(0,0,.74,.115,.165,2.4),(0,0,.80,.145,.19*w,2.5),(0,0,.9,.145,.185*w,2.5),(0,0,.98,.13,.17*w,2.4)],mat,18,(True,False),jit=0)
    b.loft([(0,0,.97,.135,.175*w,2.4),(.0,0,1.06,.15,.19*w,2.5),(.005,0,1.17,.165,.21*w,2.5),(0,0,1.28,.155,.225*w,2.4),(-.005,0,1.36,.125,.19*w,2.2),(-.005,0,1.41,.095,.11,2)],mat,20,jit=0)
    for z,rx,ry in((1.075,.158,.198*w),(1.0,.143,.183*w)):b.tube([(rx*cos(a),ry*sin(a),z) for a in np.arange(20)*PI/10],.011,mat,5,closed=True,col=dark,jit=0)
    # belt, buckle, pouches
    b.loft([(0,0,.93,.155,.196*w,2.4),(0,0,.985,.152,.192*w,2.4)],'leather',18,jit=0);b.box(.155,0,.928,.02,.075,.062,'brass',.008)
    for a,c in((.75,acc),(-.75,'leather'),(2.4,'leather'),(-2.4,acc)):b.box(.165*cos(a),.2*sin(a)*w,.87,.075,.09,.12,c,.02,rz=a*.9);b.box(.172*cos(a),.21*sin(a)*w,.945,.08,.095,.03,'leather',.01,rz=a*.9)
    # collar ring
    b.lathe(-.005,0,1.385,[(.125,0),(.14,.012),(.142,.04),(.128,.052),(.108,.05),(.1,.02)],'steel',18,jit=0);b.lathe(-.005,0,1.392,[(.1435,0),(.1455,.012),(.1435,.024)],acc,18,jit=0)
    # chest unit + harness
    b.box(.165,0,1.12,.06,.15,.12,'hull',.018,ry=-.08);b.box(.198,.035,1.175,.01,.04,.035,'e_green',.0);b.box(.199,-.025,1.175,.01,.05,.035,'scr',0,emis=120);[b.cyl(.2,-.045+i*.03,1.135,.009,.02,c,6,0,ry=0) if 0 else b.ell(.198,-.045+i*.03,1.145,.01,.01,.01,c,6,4) for i,c in enumerate(('red','cream','yellow','cream'))]
    for s in(-1,1):
        tb(b,[(.158,s*.085,1.0),(.172,s*.095,1.15),(.145,s*.115,1.3),(.05,s*.12,1.395),(-.09,s*.11,1.36),(-.16,s*.1,1.2)],[(.012,.022)]*6,trim,6,jit=0)
        # shoulder yoke
        b.box(-.0,s*.115,1.388,.13,.07,.035,acc,.012,rx=-s*.35,jit=0)
        b.tube([(.18,s*.05,1.13),(.2,s*.12,1.06),(.1,s*.215*w,1.08),(-.1,s*.2,1.15)],.014,'dark',6,smooth=3)
    # patch + name tape
    b.box(.155,.115,1.22,.018,.075,.03,'cream',.004,rz=.25);b.box(.142,-.135,1.235,.02,.07,.06,patches[0],.004,rz=-.35,rx=.1);b.box(.148,-.137,1.25,.02,.035,.03,patches[1],.002,rz=-.35)
    # backpack
    b.box(-.235,0,1.02,.15,.3,.36,pack,.045);b.box(-.235,0,1.37,.13,.24,.03,'steel',.012);b.box(-.315,0,1.08,.03,.18,.2,acc,.012)
    for s in(-1,1):b.cyl(-.24,s*.17,1.03,.042,.32,trim,9,.03);b.ell(-.24,s*.17,1.37,.022,.022,.03,'brass',6,4)
    b.ell(-.315,.06,1.33,.014,.016,.016,'e_amber',6,4);b.tube([(-.24,-.1,1.39),(-.27,-.1,1.52)],.006,'steel',4);b.ell(-.27,-.1,1.53,.014,.014,.014,'red',6,4)
    # limbs
    for m,s in F.arms():
        ap=[(0,-s*.045,.045),(0,s*.012,.015),(-.004,s*.036,-.08),(-.022,s*.052,-.18),(-.024,s*.06,-.26),(.012,s*.058,-.34),(.058,s*.046,-.43)];ar=[.05,.082,.094,.088,.084,.086,.076]
        tb(m,ap,ar,mat,10,jit=0);band(m,ap,ar,-.165,-.12,.007,trim);band(m,ap,ar,-.232,-.22,.004,mat,col=dark);band(m,ap,ar,-.3,-.288,.004,mat,col=dark)
        m.ell(-.002,s*.016,.0,.132,.126,.114,acc,12,4,lo=.44,jit=0,f=lambda u,P:P+np.c_[0*u[:,0],s*.035*np.clip(-u[:,2]+.1,0,1),0*u[:,0]]);m.tube([(-.002+.133*cos(a),s*.016+s*.008+.127*sin(a),-.02) for a in np.arange(12)*PI/6],.0085,trim,4,closed=True,jit=0)
        m.ell(-.075,s*.066,-.255,.045,.06,.062,acc,8,5,jit=0)
        with m.at(.066,s*.044,-.475,0,0,-.35):m.lathe(0,0,0,[(.068,0),(.092,.01),(.092,.055),(.072,.065)],'steel',12,jit=0);m.lathe(0,0,-.035,[(.056,0),(.08,.01),(.07,.04)],glove,10,jit=0)
        hand(m,glove,s,-.535,1.48,.9,x=.092,y=s*.04)
        if s>0:m.box(.105,s*.062,-.41,.03,.065,.075,'dark',.01,ry=-.3);m.box(.125,s*.062,-.397,.006,.05,.052,'e_cyan',0,emis=170,ry=-.3)
    for m,s in F.legs():
        z=-F.hip;lp=[(0,-s*.01,.03),(0,0,-.05),(.008,s*.008,-.2),(.014,s*.01,-.36),(.0,s*.01,-.48),(-.008,s*.01,-.6)];lr=[(.118,.1),(.125,.104),(.114,.097),(.098,.088),(.1,.09),(.09,.084)]
        tb(m,lp,lr,mat,10,jit=0);m.ell(.085,s*.01,-.38,.05,.074,.085,acc,10,7,jit=0);m.box(.13,s*.01,-.385,.012,.06,.012,'dark',0)
        m.box(.02,s*.105,-.24,.13,.05,.15,mat,.018,col=dark,jit=0);m.box(.02,s*.12,-.11,.135,.03,.03,trim,.008)
        band(m,lp,lr,-.305,-.292,.004,mat,col=dark);band(m,lp,lr,-.505,-.492,.004,mat,col=dark)
        with m.at(0,s*.014,0):boot(m,bootm,'rubber',z,.25,.096,.172,cuff=acc)
def helmet(m,r=.15,shell='cream',stripe='red'):
    m.ell(0,0,0,r,r*.95,r*1.02,shell,14,9,jit=0);m.ell(.035,0,.01,r*.88,r*.83,r*.76,'glass',12,8,emis=25,jit=0);m.lathe(0,0,-r*1.0,[(r*.8,0),(r*.86,.02),(r*.8,.045)],'steel',14,jit=0)
    m.tube([(-r*.75,0,r*.75),(0,0,r*1.03),(r*.5,0,r*.93)],.018,stripe,6,flat=.5,smooth=3,jit=0)
    for s in(-1,1):m.ell(0,s*r*.94,0,.045,.022,.045,'steel',8,5,jit=0)
SK={'fair':'eebd9a','tan':'c98a5a','brown':'9a603c','deep':'6b3d27','pale':'f1d3c0','olive':'d6a273'}
def reg(n,h): MATS['sk_'+n]=(h,0,.55,0)
for a,h in SK.items():reg(a,h)
MATS.update({'h_brown':('5a3520',0,.6,0),'h_black':('1d1719',.1,.35,0),'h_auburn':('8c3b1e',0,.6,0),'h_ginger':('cc6a28',0,.65,0),'h_silver':('d9dde4',.15,.35,0),'h_mint':('3fe0b0',0,.5,14),'h_loc':('2d1c17',0,.75,0),'lip':('c8182c',0,.3,0),'ink':('2c3550',0,.6,0),'habit':('25222b',0,.85,0),'habitl':('3a3542',0,.85,0),'brocade':('0f8a62',.15,.38,0),'gold':('f0b83e',.85,.28,0),'coatn':('2b3c70',0,.7,0),'olivev':('77793a',0,.8,0),'shell':('ef8f7c',0,.5,0),'shelld':('c95f58',0,.6,0),'shelll':('ffd9b8',0,.5,0)})

def hire1():
    F=Fig();suit(F,'orange','cream','teal','steeld','leather','dark',('teal','yellow'))
    F.b.box(-.09,.1,.8,.02,.12,.1,'denim',.004,rz=.1) ;F.p['legR'].box(.095,-.02,-.22,.03,.09,.08,'teal',.006,rx=.2);F.p['legL'].box(.088,.03,-.14,.03,.07,.07,'mustard',.006,rx=-.3);F.p['armR'].box(.07,-.05,-.16,.03,.06,.06,'red',.006,rx=.2)
    with F.b.at(-.02,.315,.84,.9,.25):helmet(F.b,.135,'cream','teal')
    F.b.tube([(-.02,.2,.97),(-.02,.27,1.0),(-.02,.31,.97)],.014,'brass',5)
    h=F.p['head'];skull(h,'sk_olive',jaw=.16);face(h,'sk_olive','h_brown','sk_brown',bw=.013,smile=.016,blush=None)
    # hair peeking out under a soft canvas cap
    h.ell(-.022,0,.205,.158,.152,.165,'h_brown',16,8,f=lambda u,P:np.where((u[:,0:1]>.35)&(u[:,2:]<.45),P*.8,P),lo=.22,jit=0)
    for i in range(9):a=PI*.45+i*PI*1.1/8;h.tube([(-.02+.15*cos(a),.148*sin(a),.19),(-.02+.172*cos(a),.166*sin(a),.12),(-.02+.18*cos(a),.172*sin(a),.07)],[.034,.03,.008],'h_brown',6,jit=.08)
    def cap(u,P):
        P=P.copy();t=np.clip(u[:,2],0,1);P[:,0]+=-.045*t;P[:,1]+=.03*t;P*= (1+.045*np.sin(np.arctan2(u[:,1],u[:,0])*8)*(1-t)*(t>.0))[:,None];return P
    h.st.append((rotm(0,-.2,0),np.array([-.022,0,.04])));h.ell(-.02,0,.262,.196,.186,.145,'teal',20,8,f=cap,lo=.46,jit=0);h.lathe(-.02,0,.245,[(.167,0),(.172,.006),(.17,.036),(.165,.042)],'teald',20,jit=0)
    h.grid(lambda u,v:(.095+.185*(1-abs(u*2-1)**2.6)*v+.045*(1-abs(u*2-1)**2),(u*2-1)*.15,.266-.05*v-.02*abs(u*2-1)**2),8,3,'teald',two=True,jit=0);h.ell(-.066,.03,.405,.018,.018,.012,'cream',7,4);h.box(.172,.0,.272,.014,.055,.034,'brass',0);h.st.pop()
    return F
def hire2():
    F=Fig(sw=.238);suit(F,'teal','pink','cream','iron','cream','cream',('mustard','red'),.95)
    h=F.p['head'];skull(h,'sk_brown',jaw=.2,rx=.155,ry=.138);face(h,'sk_brown','h_loc','red',lash=1,bw=.0095,smile=.014,mw=.034,browup=.004)
    R=random.Random(4)  # big curls: bold lumps, layered
    h.ell(-.045,0,.245,.165,.17,.165,'h_auburn',14,8,jit=0)
    for ring,(n,el,rr,q) in enumerate(((9,-.25,.215,.082),(10,.18,.235,.088),(9,.6,.205,.088),(6,1.0,.14,.085),(1,1.5,0,.09))):
        for i in range(n):
            a=2*PI*(i+.5*(ring%2))/n+R.uniform(-.12,.12);c=cos(a)
            if c>.45 and el<.35:continue
            if c>.72 and el<.7:continue
            x=-.055+rr*c*1.0;y=rr*sin(a)*1.08;z=.245+.2*sin(el)*1.05;s=q*R.uniform(.85,1.15)
            with h.at(x,y,z,R.uniform(0,3),R.uniform(-.5,.5)):h.ell(0,0,0,s,s*.9,s*.92,'h_auburn',9,6,jit=.16)
    for s in(-1,1): # headphones
        with h.at(-.0,s*.162,.19):h.cylx(0,0,0,.068,.05,'cream',14,'y',.014);h.cylx(0,s*.03,0,.045,.02,'pink',12,'y',.006);h.ell(0,s*.042,0,.014,.006,.014,'e_cyan',6,4)
    h.tube([(0,s*.178*1.0,z) if 0 else p for p in [(0,-.182,.22),(-.005,-.205,.33),(-.01,-.14,.455),(-.01,0,.50),(-.01,.14,.455),(-.005,.205,.33),(0,.182,.22)]],[(.026,.012)]*7,'cream',7,smooth=3,up=(1,0,0),jit=0)
    return F
def hire3():
    F=Fig(sw=.255);suit(F,'mustard','navy','cream','teald','navy','leather',('red','cream'),1.06)
    h=F.p['head'];skull(h,'sk_fair',jaw=.08,rx=.16,ry=.15);face(h,'sk_fair','h_ginger',None,nose=1.25,bw=.012,mw=.03,browup=-.012)
    # beard + moustache
    def bf(u,P):P=P.copy();P[:,0]+=.02*np.clip(-u[:,2],0,1);return P
    h.ell(.022,0,.125,.142,.143,.135,'h_ginger',16,8,f=bf,lo=0,hi=.46,jit=0)
    for i in range(7):q=(i-3)/3;h.tube([(.148-.05*q*q,q*.1,.1),(.152-.06*q*q,q*.095,.045),(.12-.05*q*q,q*.07,-.012)],[.034,.036,.012],'h_ginger',7,jit=.08)
    for s in(-1,1):h.tube([(.168,s*.006,.137),(.155,s*.045,.132),(.125,s*.082,.112)],[.02,.019,.008],'h_ginger',6,jit=0);h.tube([(.04,s*.147,.2),(.045,s*.143,.12)],[.022,.03],'h_ginger',6,jit=0)
    for i in range(9):a=PI*.5+i*PI/8;h.tube([(-.02+.15*cos(a),.145*sin(a),.22),(-.02+.172*cos(a),.165*sin(a),.13),(-.02+.165*cos(a),.16*sin(a),.07)],[.036,.034,.01],'h_ginger',6,jit=.08)
    # chunky ribbed beanie
    n=26
    def bn(u,P):
        th=np.arctan2(u[:,1],u[:,0]);return P*(1+.035*np.cos(th*13)*np.clip(1-u[:,2]**4,0,1))[:,None]
    h.ell(-.022,0,.262,.182,.178,.185,'red',n,7,f=bn,lo=.5,jit=0)
    h.tube([(-.02+.172*cos(a),.166*sin(a),.274-.0*cos(a)) for a in np.arange(26)*2*PI/26],[(.036,.026) if i%2 else (.038,.031) for i in range(26)],'redd',7,closed=True,jit=0)
    h.ell(-.035,0,.468,.066,.062,.058,'cream',12,8,f=lambda u,P:P*(1+.12*np.sin(u[:,:1]*14)*np.sin(u[:,1:2]*14+1)*np.cos(u[:,2:]*9)),jit=0)
    return F
def hire4():
    F=Fig(sw=.238);suit(F,'plum','h_mint','dark','hull','dark','dark',('yellow','dark'),.94)
    h=F.p['head'];skull(h,'sk_tan',jaw=.22,rx=.155,ry=.138);face(h,'sk_tan','h_black','plum',lash=1,bw=.011,browup=.006,smile=.01,mw=.034)
    h.ell(-.014,0,.2,.157,.146,.172,'h_black',16,8,f=lambda u,P:np.where((u[:,0:1]>.3)&(u[:,2:]<.62),P*.85,P),lo=.4,jit=0,col='4a3530')
    for i in range(10):  # mohawk blades
        t=i/9;a=.12+t*2.6;cx=.0;r=.17;x=-.012+r*cos(PI/2-a+.55)*-1 if 0 else -.012+.172*sin(.85-a*1.05);z=.2+.178*cos(.85-a*1.05);dx,dz=sin(.85-a*1.05),cos(.85-a*1.05);L=.15*(1-.5*abs(t-.4)**1.3*1.6)
        h.tube([(x-dx*.02,0,z-dz*.02),(x+dx*L*.5-.012,0,z+dz*L*.5),(x+dx*L-.045,0,z+dz*L+.01)],[(.045,.034),(.042,.026),(.008,.006)],'h_mint',7,jit=.1,up=(dz,0,-dx))
    for i in range(3):h.ell(-.025+i*.016,.152,.17-i*.014 if 0 else .215-i*.026,.009,.007,.009,'gold',5,4)
    h.ell(.183,0,.155,.007,.009,.007,'gold',5,4);h.tube([(.03,-.15,.15),(.02,-.158,.12)],.008,'gold',5)
    F.b.tube([(.13*cos(a)-.005,.13*sin(a),1.45) for a in np.arange(16)*PI/8],.02,'dark',6,closed=True)
    return F
def pym():
    F=Fig(hip=.88,hw=.085,sh=1.43,sw=.205,neck=1.53);b=F.b
    b.loft([(0,0,.82,.1,.13),(0,0,1.0,.095,.125),(0,0,1.1,.09,.115),(.004,0,1.28,.115,.15,2.2),(0,0,1.42,.1,.17,2.2),(0,0,1.5,.07,.09),(0,0,1.54,.055,.058)],'cream',16,(True,False),jit=0)
    # greatcoat: scarlet lining, flared skirts, double-breasted
    rs=[(-.045,0,.17,.29,.29,2.2),(-.035,0,.4,.235,.245,2.2),(-.02,0,.7,.175,.2,2.2),(-.008,0,.98,.128,.158,2.2),(0,0,1.12,.122,.15,2.2),(.004,0,1.3,.142,.182,2.3),(-.002,0,1.42,.13,.2,2.3),(-.008,0,1.49,.1,.13,2)]
    coat(b,rs,'coatn','redd',(.5,.3),22,.075,7,.4,('gold',.0085))
    for s in(-1,1):
        for i in range(4):b.ell(.128+.01*sin(i),s*(.062+.012*i),1.04+i*.095,.012,.017,.017,'gold',7,5)
        # lapels + tall collar
        b.tube([(.148,s*.05,1.15),(.158,s*.075,1.27),(.145,s*.1,1.38),(.1,s*.1,1.475)],[(.007,.012),(.008,.034),(.009,.044),(.01,.03)],'redd',6,smooth=2,up=(.9,0,.4),jit=0)
        b.tube([(.03,s*.2,1.462),(-.02,s*.16,1.49)],[(.06,.018),(.06,.02)],'coatn',6,up=UF,jit=0)
        b.box(.0,s*.185,1.478,.085,.05,.008,'navy',.002);[b.box(.0+q*.035,s*.185,1.484,.006,.05,.003,'creamd',0) for q in(-1,1)]  # unpicked stitches
        b.box(.02-.0,s*.165,.78,.14,.03,.05,'coatn',.01,rz=s*-.3)
    b.grid(lambda u,v:(-.005+cos(.75+u*(2*PI-1.5))*(.1+.03*v),sin(.75+u*(2*PI-1.5))*(.105+.03*v),1.49+.1*v-.02*cos((u-.5)*3)),16,2,'coatn',jit=0);b.grid(lambda u,v:(-.005+cos(.75+(1-u)*(2*PI-1.5))*(.096+.026*v),sin(.75+(1-u)*(2*PI-1.5))*(.1+.026*v),1.49+.1*v-.02*cos((.5-u)*3)),16,2,'redd',jit=0)
    b.tube([(-.005+cos(.75+u*(2*PI-1.5))*.13,sin(.75+u*(2*PI-1.5))*.135,1.59-.02*cos((u-.5)*3)) for u in np.linspace(0,1,17)],.008,'gold',5)
    b.loft([(-.004,0,1.075,.13,.158,2.2),(-.004,0,1.115,.13,.158,2.2)],'navy',18,jit=0);b.box(.125,0,1.07,.02,.05,.05,'gold',.006)
    b.box(.118,.105,1.31,.012,.06,.04,'navy',.002,rz=.45) # ghost of a medal bar
    # oxygen bottle on a strap, left hip
    with b.at(-.05,.235,.86,0,.12):b.cyl(0,0,0,.055,.27,'greend',12,.04);b.cyl(0,0,.26,.02,.05,'brass',7);b.lathe(0,0,.15,[(.057,0),(.057,.04)],'cream',12);b.ell(.03,0,.3,.018,.018,.018,'brass',6,4)
    b.tube([(-.05,.235,1.12),(.02,.21,1.2),(.09,.1,1.36),(.075,-.06,1.5),(-.06,-.1,1.5),(-.13,.05,1.35),(-.12,.2,1.16)],[(.006,.018)]*7,'leather',5,smooth=2)
    for m,s in F.arms():
        tb(m,[(0,-s*.04,.035),(0,s*.008,.01),(-.008,s*.034,-.1),(-.026,s*.05,-.26),(.02,s*.046,-.39),(.068,s*.034,-.48)],[.056,.075,.067,.062,.064,.074],'coatn',12,jit=0)
        
        with m.at(.072,s*.034,-.51,0,0,-.4):m.lathe(0,0,0,[(.07,0),(.09,.005),(.088,.085),(.07,.093)],'redd',12,jit=0);m.lathe(0,0,.076,[(.088,0),(.092,.007),(.088,.014)],'gold',12,jit=0);m.lathe(0,0,-.02,[(.05,0),(.064,.005),(.055,.03)],'cream',10,jit=0)
        hand(m,'sk_pale',s,-.565,1.3,.9,x=.1,y=s*.032)
        if s<0: # cane: hand rests on the brass knob
            m.tube([(.155,s*.02,-.62),(.19,s*.02,-1.42)],[.021,.016],'woodd',8);m.ell(.153,s*.02,-.6,.044,.042,.038,'gold',9,6);m.cyl(.19,s*.02,-1.43,.025,.05,'rubber',7);m.lathe(.158,s*.02,-.71,[(.024,0),(.027,.024)],'gold',8)
    for m,s in F.legs():
        tb(m,[(0,0,.0),(0,0,-.2),(.004,0,-.42),(-.005,0,-.7)],[(.085,.078),(.08,.07),(.065,.06),(.055,.052)],'dark',10,jit=0);boot(m,'black','black',-F.hip,.36,.058,.125);m.lathe(-.012,0,-F.hip+.33,[(.06,0),(.066,.01),(.064,.03)],'leather',10)
    h=F.p['head'];skull(h,'sk_pale',jaw=.26,rx=.146,ry=.128,rz=.178,neck=.048,nl=.09);face(h,'sk_pale','grey','lip',lash=1,bw=.0085,nose=1.02,browup=.008,smile=.006,mw=.036,blush=None)
    [h.ell(.112,s*.078,.15,.024,.026,.018,'sk_pale',7,5,col='e8a694',jit=0) for s in(-1,1)]
    for s in(-1,1):h.ell(-.0,s*.142,.145,.013,.011,.013,'white',6,4)
    # cannula: under the nose, over the ears
    h.tube([(.02,-.146,.225),(.1,-.12,.16),(.168,-.03,.148),(.178,0,.15),(.168,.03,.148),(.1,.12,.16),(.02,.146,.225),(-.05,.13,.17),(-.02,.12,.06),(.06,.07,-.0),(.075,.04,-.07)],.0065,'glass',5,smooth=3,col='c8ecf2',jit=0)
    # silver swept-up hair: rising waves into a rolled crest
    h.ell(-.03,0,.23,.15,.145,.16,'h_silver',18,9,f=lambda u,P:np.where((u[:,0:1]>.4)&(u[:,2:]<.35),P*.8,P),lo=.3,jit=0)
    for i in range(13):
        a=-2.6+i*5.2/12;x0,y0=.13*cos(a)-.02,.135*sin(a);z0=.285 if abs(a)<1.2 else (.21 if abs(a)<2 else .13)
        h.tube([(x0,y0,z0),(x0*1.18-.02,y0*1.12,z0+.09),(x0*.75-.05,y0*.75,.41),(-.075+x0*.2,y0*.25,.462)],[(.03,.034),(.036,.042),(.036,.042),(.02,.026)],'h_silver',7,smooth=2,jit=.09)
    h.tube([(-.075+.062*cos(t)*(1-t/16),.062*sin(t)*(1-t/16),.44+t*.0085) for t in np.linspace(0,9.5,20)],[.042*(1-.04*i) for i in range(20)],'h_silver',8,jit=0)
    h.tube([(.135,-.05,.29),(.175,.0,.335),(.12,.075,.385),(.02,.09,.42)],[(.02,.03),(.036,.042),(.036,.04),(.015,.02)],'h_silver',8,smooth=3,jit=0);h.tube([(-.15,-.09,.36),(-.06,.06,.5)],.006,'gold',5);h.ell(-.06,.06,.5,.016,.016,.016,'red',6,4)
    return F
def tam():
    F=Fig(sh=1.34,sw=.262,neck=1.44);b=F.b;sk='sk_deep'
    b.loft([(0,0,.74,.12,.165),(0,0,.82,.15,.195,2.3),(0,0,.92,.14,.18,2.3),(0,0,.98,.125,.16,2.3)],'denim',18,(True,False),jit=0,col='56616e')
    b.loft([(0,0,.96,.122,.156,2.3),(0,0,1.06,.125,.155,2.3),(.012,0,1.2,.158,.185,2.3),(.004,0,1.28,.145,.195,2.3)],'dark',18,jit=0)
    b.loft([(.003,0,1.275,.142,.195,2.3),(0,0,1.36,.118,.2,2.2),(-.004,0,1.42,.075,.1),(-.004,0,1.47,.06,.062)],sk,18,jit=0)
    for s in(-1,1):b.ell(.095,s*.075,1.19,.075,.07,.07,'dark',10,7,jit=0);tb(b,[(.125,s*.085,1.25),(.09,s*.1,1.36),(-.03,s*.1,1.4)],[(.008,.024)]*3,'dark',6)
    # tool vest
    v=[(0,0,.95,.142,.182,2.4),(0,0,1.06,.143,.176,2.4),(.006,0,1.2,.176,.206,2.4),(0,0,1.31,.16,.222,2.4),(-.006,0,1.4,.12,.17,2.2)]
    coat(b,v,'olivev','leather',(.62,.8),20,0,edge=('leather',.012))
    for s in(-1,1):
        b.box(.128,s*.125,1.02,.05,.085,.09,'leather',.014,rz=s*.6);b.box(.132,s*.128,1.095,.058,.09,.028,'olivev',.01,rz=s*.6)
        b.ell(-.0,s*.185,1.385,.1,.06,.035,'olivev',10,6,jit=0,col='8d8f48')
    b.tube([(.155,.12,1.1),(.158,.118,1.19)],.011,'red',6);b.tube([(.15,.145,1.1),(.15,.145,1.17)],.01,'steel',6);b.tube([(.155,-.12,1.1),(.16,-.118,1.2)],.012,'yellow',6);b.ell(.16,-.118,1.205,.015,.015,.015,'e_cyan',6,4)
    b.box(-.165,0,1.08,.03,.2,.17,'leather',.012);b.box(-.183,0,1.12,.01,.12,.05,'orange',.002)
    b.loft([(0,0,.92,.155,.196,2.3),(0,0,.985,.15,.188,2.3)],'leather',18,jit=0);b.box(.155,0,.915,.02,.08,.075,'brass',.01)
    for a,c in((1.2,'leather'),(2.3,'rust'),(-2.3,'leather')):b.box(.165*cos(a),.21*sin(a),.8,.1,.09,.15,c,.02,rz=a)
    with b.at(.02,-.225,.95,0,-.08):b.box(0,0,-.32,.05,.026,.34,'steel',.008);b.lathe(0,0,0,[(.045,0),(.045,.03)],'steel',6);b.box(.03,0,.0,.05,.03,.05,'steel',.006);b.box(0,0,-.32,.055,.032,.16,'red',.01)
    b.tube([(.12*cos(a),.115*sin(a),1.43+.025*cos(a)*-1) for a in np.arange(14)*PI/7],.013,'black',5,closed=True) # goggles strap
    for s in(-1,1):
        with b.at(.135,s*.042,1.385,0,0,1.25):b.lathe(0,0,0,[(.042,0),(.044,.025),(.034,.034),(0,.03)],'brass',10);b.cyl(0,0,.028,.032,.006,'e_cyan',10,0,emis=60)
    for m,s in F.arms():
        AP=[(0,-s*.05,.03),(0,0,.02),(-.002,s*.026,-.05),(-.006,s*.042,-.14),(-.024,s*.052,-.24),(.004,s*.054,-.31),(.052,s*.05,-.41)];AR=[.06,.086,.1,.096,.07,.08,.062]
        tb(m,AP,AR,sk,12,jit=0)
        band(m,AP,AR,-.125,-.1,.003,'ink');band(m,AP,AR,-.145,-.135,.003,'ink')
        
        with m.at(.075,s*.05,-.5,0,0,-.42):m.lathe(0,0,0,[(.064,0),(.084,.01),(.106,.1),(.098,.115),(.07,.11)],'leather',12,jit=0,col='c98a48');m.lathe(0,0,.075,[(.097,0),(.108,.01),(.107,.024)],'rust',12,jit=0)
        
        MATS['tglove']=('c98a48',0,.75,0);hand(m,'tglove',s,-.55,1.68,.9,x=.108,y=s*.045)
        m.box(.112,s*.098,-.585,.08,.014,.055,'rust',.0)
    for m,s in F.legs():
        tb(m,[(0,-s*.01,.03),(0,0,-.05),(.006,s*.01,-.2),(.01,s*.012,-.36),(.0,s*.012,-.5),(-.008,s*.01,-.62)],[(.122,.104),(.128,.108),(.112,.1),(.096,.09),(.098,.092),(.095,.09)],'denim',12,jit=0,col='56616e')
        m.box(.01,s*.11,-.3,.14,.05,.15,'denim',.02,col='4a545f');m.box(.01,s*.118,-.17,.145,.045,.03,'denim',.01,col='66727f');m.box(.095,s*.012,-.44,.035,.1,.13,'leather',.018)
        with m.at(0,s*.014,0):boot(m,'leather','rubber',-F.hip,.27,.09,.165,toe='steeld',cuff='rust')
    h=F.p['head'];skull(h,sk,jaw=.18,rx=.156,ry=.14,neck=.066);face(h,sk,'h_loc','redd',lash=1,bw=.013,nose=1.15,smile=.008,mw=.038)
    h.ell(-.022,0,.225,.158,.152,.165,'h_loc',16,8,f=lambda u,P:np.where((u[:,0:1]>.35)&(u[:,2:]<.4),P*.8,P),lo=.3,jit=0)
    # scarf band, knot and tails
    h.tube([(-.014+.172*cos(a),.162*sin(a),.272+.03*cos(a)) for a in np.arange(24)*PI/12],[(.042,.02)]*24,'yellow',8,closed=True,jit=0,up=(0,0,1))
    h.tube([(-.014+.177*cos(a),.167*sin(a),.258+.03*cos(a)) for a in np.arange(24)*PI/12],[(.007,.02)]*24,'orange',5,closed=True,jit=0)
    for s,l in((1,.17),(-1,.13)):h.tube([(-.18,s*.01,.25),(-.235,s*.05,.24),(-.27,s*.085,.24-l)],[(.024,.03),(.014,.042),(.008,.034)],'yellow',7,smooth=3,jit=.05)
    h.ell(-.195,0,.25,.036,.042,.038,'yellow',9,6)
    R=random.Random(9)
    for i in range(30): # cropped locs bursting out over the band
        a=i*2.39996;q=math.sqrt((i+.5)/30);x,y=-.03+.128*q*cos(a),.125*q*sin(a);z=.385-.1*q*q;l=R.uniform(.07,.1)
        ox,oy=cos(a)*q,sin(a)*q;h.tube([(x,y,z-.03),(x+ox*.045,y+oy*.045,z+l*.7),(x+ox*.1+R.uniform(-.015,.015),y+oy*.1+R.uniform(-.015,.015),z+l*(1-.75*q))],[.025,.0255,.017],'h_loc',6,jit=.18)
    for i in(3,8,14,21):a=i*2.39996;q=math.sqrt((i+.5)/30);h.lathe(-.03+.172*q*cos(a),.165*q*sin(a),.42-.09*q*q,[(.029,0),(.029,.016)],'gold',7)
    for s in(-1,1):h.tube([(-.005,s*(.152+.0),.15),(.012,s*.158,.125),(-.005,s*.16,.1),(-.022,s*.158,.125)],.006,'gold',5,closed=True)
    return F
def quill():
    F=Fig(hip=.82,hw=.085,sh=1.36,sw=.215,neck=1.46);b=F.b;sk='sk_pale'
    b.loft([(0,0,.9,.115,.145),(0,0,1.05,.105,.135),(.004,0,1.2,.125,.16,2.2),(0,0,1.33,.11,.18,2.2),(-.004,0,1.42,.07,.095),(-.004,0,1.48,.052,.054)],sk,18,jit=0)
    # long wrapped skirt, heavy folds, slit at the left
    rs=[(-.02,0,.07,.27,.27,2.1),(-.018,0,.25,.235,.24,2.1),(-.01,0,.55,.185,.205,2.1),(0,0,.82,.155,.185,2.1),(0,0,1.0,.122,.15,2.1),(0,0,1.06,.116,.143,2.1)]
    with b.at(0,0,0,.75):coat(b,rs,'habit','habitl',(.3,.04),22,.085,9,.0,('habitl',.009))
    # sash in recorder orange with a hanging tail and reel pendant
    b.loft([(0,0,.985,.13,.158,2.1),(0,0,1.07,.126,.152,2.1)],'orange',18,jit=0);b.tube([(.1,.1,1.03),(.15,.13,.9),(.17,.14,.62)],[(.012,.03),(.01,.034),(.008,.04)],'orange',6,smooth=3,up=UF);b.ell(.105,.105,1.03,.03,.034,.032,'orange',8,6)
    with b.at(.135,-.02,1.1,0,0,PI/2-.15):b.cyl(0,0,0,.042,.016,'brass',12,.004);b.cyl(0,0,.016,.014,.01,'e_amber',7,0)
    b.tube([(.13,-.02,1.14),(.115,-.06,1.28),(.02,-.09,1.44)],.006,'brass',4);b.tube([(.13,-.02,1.14),(.12,.03,1.28),(.02,.09,1.44)],.006,'brass',4)
    # crossed wrap bodice — front only: the back is open
    for s,dz in((1,.0),(-1,.012)):
        def wrap(u,v):
            y=s*(.165-.26*u);k=1-(y/.2)**2;return(.002+.012*(dz>0)+.136*max(k,0)**.5+.004*sin(v*9),y,1.04+.22*(1-u)**.8+v*.16*(1-.35*u)) 
        b.grid((lambda u,v:wrap(1-u,v)) if s>0 else wrap,8,4,'habit',two=True,vcol=lambda u,v:.85+.35*(.5+.5*sin(v*14)),jit=0)
        tb(b,[(.1,s*.13,1.22),(.075,s*.165,1.36),(-.02,s*.15,1.415),(-.1,s*.09,1.38)],[(.018,.055),(.022,.062),(.022,.05),(.012,.02)],'habit',8,smooth=2,jit=0)
        tb(b,[(.03,s*.158,1.12),(-.07,s*.13,1.1),(-.125,s*.05,1.075)],[(.014,.045),(.012,.04),(.01,.025)],'habit',7,smooth=2)
    # cowl resting on the shoulders
    b.tube([(-.005+.125*cos(a)*(1+.1*cos(a)),.15*sin(a),1.425+.012*sin(a*3)-.045*cos(a)*(cos(a)>0)) for a in np.linspace(-2.2,2.2,17)],[(.03+.008*sin(i*1.9),.042) for i in range(17)],'habitl',8,jit=0)
    # back tattoo: spine of open brackets and a sun
    for i in range(5):z=1.13+i*.055;x=-.118-.004*i;[b.tube([(x+.002,s*.014,z),(x+.008,s*(.045+.006*i),z+.02),(x+.028,s*(.075+.006*i),z+.012)],.0055,'ink',4) for s in(-1,1)];b.ell(x-.004,0,z,.006,.008,.012,'ink',5,4)
    for m,s in F.arms():
        AP=[(0,-s*.04,.03),(0,s*.005,.005),(-.004,s*.026,-.08),(-.02,s*.04,-.24),(.018,s*.04,-.35),(.068,s*.036,-.45)];AR=[.046,.062,.058,.049,.05,.041]
        tb(m,AP,AR,sk,12,jit=0)
        # wide wrapped cap sleeve
        tb(m,[(0,-s*.045,.075),(0,-s*.02,.06),(0,s*.014,.02),(0,s*.04,-.1)],[.02,.064,.08,.09],'habit',12,jit=0);m.tube([(.0885*cos(a),s*.04+.0885*sin(a),-.1) for a in np.arange(12)*PI/6],.008,'habitl',4,closed=True)
        for i,(z,r,x) in enumerate(((-.17,0,0),(-.195,0,0),(-.27,0,0),(-.34,0,0),(-.365,0,0),(-.42,0,0))):band(m,AP,AR,z-(.03 if i==3 else .013),z,.0028,'ink',e=.002)
        hand(m,sk,s,-.515,1.28,.9,x=.092,y=s*.036)
        if s>0:m.box(.165,s*.0,-.63,.07,.13,.12,'orange',.016);m.cylx(.203,s*.02,-.57,.032,.012,'steel',9);m.cylx(.203,-s*.035,-.57,.02,.012,'dark',8);m.ell(.195,s*.0,-.5,.013,.013,.013,'e_amber',5,3)
    for m,s in F.legs():
        tb(m,[(0,0,.0),(0,0,-.25),(.0,0,-.5),(-.005,0,-.68)],[(.085,.08),(.075,.07),(.062,.058),(.055,.052)],'dark',10,jit=0);boot(m,'black','dark',-F.hip,.3,.066,.135)
    h=F.p['head'];skull(h,sk,stub=.24,jaw=.24,rx=.153,ry=.134,rz=.178,neck=.052,nl=.09);face(h,sk,'h_black',None,lash=1,bw=.0085,browup=.002,smile=-.002,mw=.032)
    
    for i,z in enumerate((-.03,-.005,.02)):h.lathe(-.009,0,z,[(.0525,0),(.0545,.002),(.0545,.011),(.0525,.013)],'ink',12,jit=0)
    for s in(-1,1): # skull tattoo: two curling branches over the crown
        h.tube([(-.166,s*.015,.12),(-.164,s*.045,.21),(-.135,s*.06,.29),(-.1,s*.035,.33),(-.115,s*.012,.318)],.0062,'ink',4,smooth=3)
    for s in(-1,1):h.tube([(.0,s*.14,.17),(.006,s*.146,.12),(.0,s*.146,.075)],.0055,'gold',4);h.ell(0,s*.146,.07,.013,.01,.016,'orange',6,4)
    h.ell(.139,-.035,.09,.005,.005,.005,'black',4,3)
    return F
def tutt():
    F=Fig(hip=.83,hw=.1,sh=1.38,sw=.25,neck=1.475);b=F.b;sk='sk_tan'
    # torso: bare chest in the V
    b.loft([(0,0,.76,.115,.155),(0,0,.86,.135,.17,2.2)],'cream',16,(True,False),jit=0)
    b.loft([(0,0,.85,.133,.168,2.2),(0,0,1.0,.118,.155,2.2),(.004,0,1.12,.13,.17,2.3),(.012,0,1.24,.158,.19,2.4),(.004,0,1.34,.135,.205,2.3),(-.004,0,1.43,.085,.11),(-.004,0,1.5,.062,.064)],sk,18,jit=0)
    for s in(-1,1):b.ell(.1,s*.062,1.255,.07,.075,.055,sk,9,6,jit=0);[b.ell(.137,s*.028,1.02+i*.055,.012,.026,.022,sk,6,4,jit=0) for i in range(3)]
    b.ell(.152,0,1.265,.022,.05,.05,'h_black',8,5,col='5b3a26',jit=0);b.tube([(.06,.09,1.44),(.14,.05,1.33),(.172,0,1.25),(.14,-.05,1.33),(.06,-.09,1.44)],.008,'gold',5,smooth=3);b.ell(.178,0,1.235,.012,.024,.026,'gold',8,5)
    # brocade gown
    rs=[(-.04,0,.24,.285,.3,2.2),(-.03,0,.45,.235,.265,2.2),(-.015,0,.72,.18,.215,2.2),(-.003,0,.95,.145,.18,2.2),(0,0,1.05,.143,.182,2.3),(.004,0,1.22,.172,.215,2.4),(-.004,0,1.35,.15,.235,2.4),(-.012,0,1.44,.115,.165,2.1)]
    f=coat(b,rs,'brocade','plum',(.62,.5),23,.06,7,.8,('gold',.011))
    for j,v in enumerate((.06,.2,.34,.62,.76,.9)): # raised gold motifs
        for i in range(7):
            u=(i+.5+.5*(j%2))/7.5
            if u>.97:continue
            p=np.array(f(u,v));a=.6+(2*PI-1.2)*u;q=.021
            with b.at(*(p+np.array([cos(a),sin(a),0])*.002),a):b.ell(0,0,0,.006,q*.55,q*1.25,'gold',6,4);b.box(.001,0,-q*.8,.006,q*2.6,q*.5,'gold',0)
    # shawl collar in black satin with gold piping
    for s in(-1,1):
        pts=[(.15,s*.055,1.0),(.17,s*.09,1.14),(.165,s*.12,1.29),(.09,s*.13,1.42),(-.03,s*.115,1.485),(-.11,s*.05,1.49),(-.12,0,1.49)]
        b.tube(pts,[(.012,.02),(.016,.036),(.02,.05),(.024,.05),(.024,.045),(.024,.045),(.024,.045)],'dark',8,smooth=3,up=(.8,0,.6),jit=0,col='1b1c26');b.tube([(p[0]+.012,p[1]+s*(.03 if i<4 else .0),p[2]-.0+(0 if i<4 else .0)) for i,p in enumerate(pts[:4])],.007,'gold',5,smooth=3)
    b.loft([(-.002,0,.955,.155,.192,2.3),(-.002,0,1.02,.152,.19,2.3)],'gold',20,jit=0);b.ell(.15,.05,.985,.035,.045,.04,'gold',8,6);[b.tube([(.155,.05,.97),(.185,.05+s*.03,.82),(.19,.06+s*.045,.66)],[(.01,.022),(.01,.026),(.012,.03)],'gold',6,smooth=2,up=UF) for s in(-1,1)]
    for m,s in F.arms():
        tb(m,[(0,-s*.06,.075),(0,-s*.035,.06),(0,s*.012,.012),(-.006,s*.04,-.1),(-.024,s*.058,-.24),(.02,s*.056,-.35),(.066,s*.044,-.43)],[(.02,.02),(.07,.066),(.092,.088),(.089,.083),(.09,.084),(.106,.09),(.128,.1)],'brocade',12,jit=0)
        m.tube([(.066+.128*cos(a),s*.044+.102*sin(a),-.435+.05*cos(a)) for a in np.arange(16)*PI/8],.017,'dark',6,closed=True,jit=0,col='1b1c26');m.tube([(.058+.126*cos(a),s*.046+.1*sin(a),-.405+.05*cos(a)) for a in np.arange(16)*PI/8],.007,'gold',4,closed=True)
        for i in range(8):a=i*2.4;z=-.05-i*.045;m.ell(.004+(.09+.012*(i>5))*cos(a),s*.036+.083*sin(a),z,.012,.012,.018,'gold',5,3)
        tb(m,[(.04,s*.045,-.34),(.085,s*.036,-.49)],[.05,.043],sk,8,jit=0);hand(m,sk,s,-.54,1.35,.9,x=.1,y=s*.034)
        for i in range(3):m.ell(.115+i*.032,s*.03,-.612+.012*i,.021,.026,.012,'gold',7,4);
        m.ell(.148,s*.056,-.595,.016,.016,.016,('e_red' if s>0 else 'e_green'),6,4)
        if s<0:  # a coupe of something illegal, held forward
            with m.at(.19,s*.0,-.6,sc=1.35):m.lathe(0,0,0,[(.034,0),(.034,.004),(.006,.01),(.006,.07),(.05,.1),(.056,.125),(.05,.125),(0,.1)],'glass',10,split=60,col='a9d4d8');m.cyl(0,0,.1,.046,.018,'e_pink',10,0,emis=110)
    for m,s in F.legs():
        tb(m,[(0,-s*.01,.02),(0,0,-.05),(.004,s*.006,-.25),(.004,s*.008,-.45),(-.004,s*.008,-.72)],[(.11,.095),(.112,.095),(.1,.09),(.092,.086),(.1,.092)],'cream',12,jit=0,vcol=[1,1,.97,.94,.98])
        m.tube([(.1,s*.006,-.1),(.092,s*.008,-.72)],.006,'gold',4)
        with m.at(0,s*.012,-F.hip):m.ell(.045,0,.055,.145,.075,.06,'redd',12,7,jit=0);m.box(.045,0,0,.28,.14,.028,'dark',.012);m.ell(.125,0,.09,.03,.03,.022,'gold',7,4);tb(m,[(-.02,0,.04),(-.015,0,.14)],.05,sk,8)
    h=F.p['head'];skull(h,sk,jaw=.1,rx=.157,ry=.142,rz=.18,chin=.012,neck=.066,nl=.09);face(h,sk,'h_black',None,bw=.0145,nose=1.12,browup=.007,smile=.018,mw=.046)
    h.tube([(.139,-.05,.118),(.153,0,.1),(.139,.05,.118)],[(.008,.006)]*3,'white',5,smooth=2,jit=0) # the smile
    for s in(-1,1):h.tube([(.17,s*.004,.138),(.166,s*.032,.136),(.146,s*.063,.128),(.128,s*.088,.146)],[(.011,.014),(.012,.017),(.009,.012),(.003,.004)],'h_black',7,smooth=3,jit=0);h.tube([(.02,s*.145,.24),(.035,s*.143,.17)],[(.02,.012),(.012,.007)],'h_black',6)
    # slick swept hair with a shine band and one errant curl
    h.ell(-.024,0,.222,.158,.152,.168,'h_black',20,9,f=lambda u,P:np.where((u[:,0:1]>.42)&(u[:,2:]<.42),P*.8,P),lo=.28,jit=0)
    for i in range(8):
        y=.105-i*.03;h.tube([(.105-.22*y*y*8*.2,y,.3-1.2*y*y),(.09,y*1.05-.008,.372-2.2*y*y),(-.03,y*1.1-.014,.408-3.*y*y),(-.14,y*.98-.01,.33-3.*y*y),(-.18,y*.75,.2)],[(.012,.017),(.026,.023),(.026,.024),(.024,.023),(.01,.014)],'h_black',7,smooth=2,jit=.1,col='2e2830' if i in(2,3) else None)
    h.tube([(.1,.03,.35),(.16,.035,.345),(.172,.02,.3),(.158,.0,.29)],[.014,.013,.01,.004],'h_black',6,smooth=3);h.ell(-.0,.15,.142,.01,.008,.01,'gold',5,4)
    return F
def gasket():
    b=M();eL=M();eR=M();b.jit=.03
    def dome(u,P):
        th=np.arctan2(u[:,1],u[:,0]);k=np.clip(1-np.abs(u[:,2]),0,1);return P*(1+.055*np.cos(th*9)*k**.7)[:,None]
    b.ell(0,0,.1,.265,.25,.27,'shell',36,9,f=dome,lo=.5,jit=0)
    b.tube([(.262*cos(a)*(1+.05*cos(9*a)),.248*sin(a)*(1+.05*cos(9*a)),.1) for a in np.arange(36)*PI/18],[(.03,.034)]*36,'shelll',7,closed=True,jit=0)
    b.lathe(0,0,.0,[(.2,.02),(.235,.09)],'shelld',18,jit=0);b.cyl(0,0,.02,.2,.02,'shelld',14,0)
    for i in range(15): # tube feet
        a=i*2*PI/15+.1;w=.02*sin(i*2.3);b.tube([(.215*cos(a),.205*sin(a),.085),(.285*cos(a+w),.272*sin(a+w),.05),(.305*cos(a+w*2),.292*sin(a+w*2),.014)],[.03,.026,.032],'shelll' if i%2 else 'pink',5);
    R=random.Random(3)
    for i in range(14): # barnacle freckles, kept off the face
        a=R.uniform(.9,5.4);e=R.uniform(.25,.95);x,y,z=.268*cos(a)*cos(e),.253*sin(a)*cos(e),.1+.272*sin(e);q=R.uniform(.016,.032);b.ell(x,y,z,q,q,q*.8,rng.choice(['shelll','shelld','shelll']),7,4)
    for s in(-1,1):b.ell(.226,s*.115,.17,.018,.03,.02,'red',8,5,col='ff7f86');
    b.tube([(.262,-.034,.175),(.274,-.016,.163),(.268,0,.172),(.274,.016,.163),(.262,.034,.175)],.0075,'dark',5,jit=0) # cat mouth
    # knitted hat, worn at an angle
    with b.at(-.055,-.02,.335,0,.16,-.24):
        for k,(r,z,c) in enumerate(((.135,.0,'cream'),(.13,.036,'teal'),(.118,.07,'mustard'),(.099,.102,'teal'),(.074,.13,'mustard'),(.043,.152,'teal'))):b.tube([(r*cos(a),r*sin(a),z+.004*(i%2)) for i,a in enumerate(np.arange(20)*PI/10)],[(.026,.024) if i%2 else (.029,.028) for i in range(20)],c,6,closed=True,jit=0)
        b.lathe(0,0,0,[(.12,0),(.1,.1),(.04,.16),(0,.165)],'teald',12);b.ell(0,0,.2,.05,.05,.046,'red',11,7,f=lambda u,P:P*(1+.13*np.sin(u[:,:1]*14)*np.sin(u[:,1:2]*14+1)))
    b.anchor('eyeL',(.165,.085,.285));b.anchor('eyeR',(.165,-.085,.285))
    for m,s in((eL,1),(eR,-1)):
        m.jit=0;m.tube([(-.035,-s*.01,-.05),(.0,0,.02),(.012,s*.012,.075)],[.036,.029,.028],'shell',9,smooth=2)
        with m.at(.02,s*.014,.115,s*.12,0,-.2):m.ell(0,0,0,.064,.064,.066,'white',14,9,hq=True);m.ell(.028,0,.002,.041,.043,.046,'black',12,7,hq=True);m.ell(.061,s*.012,.02,.011,.014,.014,'white',7,4,emis=200,hq=True);m.ell(.063,-s*.012,-.012,.006,.007,.007,'white',5,4,emis=160);m.ell(-.008,0,.006,.068,.069,.07,'shell',14,6,lo=.66,hi=1)
    return {'body':b,'eyeL':eL,'eyeR':eR}
HEAD=1.24;SQ=np.array([1.06,1.06,.91])
def chars():
    O={}
    for f in(hire1,hire2,hire3,hire4,pym,tam,quill,tutt):
        F=f();p=F.p
        for k,m in p.items():
            q=np.full(3,HEAD) if k=='head' else SQ
            m.V=[v*q for v in m.V];m.N=[unit(n/q) for n in m.N]
        p['body'].anchors={k:[round(float(x),4) for x in np.array(v)*SQ] for k,v in p['body'].anchors.items()};O[f.__name__]=p
    O['gasket']=gasket();return O
