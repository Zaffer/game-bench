"""Reusable set dressing. Every function draws at the mesh's current origin (z=0 on its support), front to -Y."""
from kit import *
from math import pi,sin,cos
U=rng.uniform; PI=pi
FONT={'T':[[(0,1),(1,1)],[(.5,1),(.5,0)]],'U':[[(0,1),(0,.25),(.25,0),(.75,0),(1,.25),(1,1)]],"'":[[(.4,1),(.3,.7)]],
'S':[[(1,.85),(.75,1),(.2,1),(0,.8),(.15,.55),(.85,.45),(1,.2),(.8,0),(.2,0),(0,.15)]],'E':[[(1,1),(0,1),(0,0),(1,0)],[(0,.5),(.8,.5)]],
'C':[[(1,.85),(.75,1),(.25,1),(0,.75),(0,.25),(.25,0),(.75,0),(1,.15)]],'O':[[(.25,0),(0,.25),(0,.75),(.25,1),(.75,1),(1,.75),(1,.25),(.75,0),(.25,0)]],
'N':[[(0,0),(0,1),(1,0),(1,1)]],'D':[[(0,0),(0,1),(.65,1),(1,.7),(1,.3),(.65,0),(0,0)]],'H':[[(0,0),(0,1)],[(1,0),(1,1)],[(0,.5),(1,.5)]],
'L':[[(0,1),(0,0),(1,0)]],'P':[[(0,0),(0,1),(.75,1),(1,.8),(1,.6),(.75,.45),(0,.45)]],'I':[[(.5,0),(.5,1)]],'V':[[(0,1),(.5,0),(1,1)]],
'G':[[(1,.85),(.75,1),(.25,1),(0,.75),(0,.25),(.25,0),(.75,0),(1,.25),(1,.5),(.6,.5)]],'M':[[(0,0),(0,1),(.5,.4),(1,1),(1,0)]],
'R':[[(0,0),(0,1),(.75,1),(1,.8),(1,.6),(.75,.45),(0,.45)],[(.5,.45),(1,0)]],'A':[[(0,0),(.5,1),(1,0)],[(.2,.4),(.8,.4)]],'B':[[(0,0),(0,1),(.7,1),(.95,.78),(.7,.52),(0,.52)],[(.7,.52),(1,.27),(.7,0),(0,0)]],
'K':[[(0,0),(0,1)],[(1,1),(0,.4)],[(.3,.6),(1,0)]],' ':[],'F':[[(0,0),(0,1),(1,1)],[(0,.5),(.8,.5)]],'Y':[[(0,1),(.5,.5),(1,1)],[(.5,.5),(.5,0)]]}
def text(m,s,w,h,r,mat,sp=.35,flat=1.,seg=5,**k):
    """strokes in the local XZ plane, centred on x, facing -Y"""
    A=lambda ch:w*{'I':.16,' ':.55,'L':.85,'E':.88,'F':.85,'P':.92,'M':1.15}.get(ch,1.);W=sum(map(A,s))+(len(s)-1)*w*sp;x=-W/2
    for ch in s:
        for st in FONT[ch]: m.tube([(x+a*A(ch),0,b*h) for a,b in st],r,mat,seg,flat=flat,up=(0,1,0),jit=0,**k)
        x+=A(ch)+w*sp
def leaf(m,a,l,w,lift,droop,mat,x=0,y=0,z=0,n=2):
    ca,sa=cos(a),sin(a)
    def f(u,v):
        t=v;q=(u-.5)*2*w*(1. if .2<t<.99 else (.55 if t<.2 else .08));r=l*t*.92;h=lift*t-droop*t*t+abs(u-.5)*w*.5
        return (x+ca*r-sa*q,y+sa*r+ca*q,z+h)
    # single layer: every triangle is wound to face the fixed camera
    P=np.array([f(i/2,j/n) for j in range(n+1) for i in range(3)]);T=[]
    for j_ in range(n):
        for i in(0,1):k=j_*3+i;T+=[(k,k+1,k+4),(k,k+4,k+3)]
    T=np.array(T);W=P@m.st[-1][0].T;fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]]);fl=fn@np.array([0,-.6,.8])<0;T[fl]=T[fl][:,::-1];fn[fl]*=-1
    N=np.zeros_like(P)
    for q in range(3):np.add.at(N,T[:,q],fn)
    N=unit(unit(N)@m.st[-1][0]+np.array([0,0,.5]));m.raw(P,N,T,mat,vcol=np.array([(.85+.5*j/n if i!=1 else .7+.4*j/n) for j in range(n+1) for i in range(3)]),jit=.12)
def tin(m,r=.12,h=.2,mat='red',band='cream'):
    m.lathe(0,0,0,[(r*.94,0),(r,.02),(r,h-.02),(r*1.05,h),(r*.9,h),(r*.88,h-.03)],mat,10)
    if band: m.lathe(0,0,h*.28,[(r*1.03,0),(r*1.03,h*.42)],band,10)
    m.cyl(0,0,h-.035,r*.88,.02,'soil',8,0)
def plant(m,kind=0,s=1.,pot=None,mat=None):
    pot=pot or rng.choice(['red','teal','terra','mustard','cream','steel']);r=.13*s;h=.24*s
    tin(m,r,h,pot,None if pot in('terra','steel') else ('cream' if pot!='cream' else 'red'))
    g=['green','greenl','greend']
    if kind==0:
        n=8
        for i in range(n): leaf(m,i*2.4+U(-.2,.2),U(.32,.5)*s,U(.1,.14)*s,U(.25,.5)*s,U(.1,.35)*s,mat or rng.choice(g),0,0,h*.9)
        for i in range(3): leaf(m,i*2.1+.5,U(.18,.26)*s,.06*s,.45*s,.05,'greenl',0,0,h*.9)
    elif kind==1: # snake plant
        for i in range(8): leaf(m,i*2.4,U(.08,.2)*s,.075*s,U(.5,.85)*s,0,mat or rng.choice(g),U(-.04,.04)*s,U(-.04,.04)*s,h*.9)
    elif kind==2: # cactus
        m.ell(0,0,h+.13*s,.1*s,.1*s,.2*s,'green',10,6);m.ell(.1*s,0,h+.17*s,.045*s,.045*s,.09*s,'greenl',7,5);m.ell(-.09*s,0,h+.1*s,.04*s,.04*s,.08*s,'greenl',7,5)
        for i in range(5): m.ell(.05*s*cos(i*1.26),.05*s*sin(i*1.26),h+.31*s,.03*s,.03*s,.02*s,'pink',5,3)
    elif kind==3: # trailing
        for i in range(8):
            a=i*.8+U(-.2,.2)
            for q in range(3): leaf(m,a+U(-.5,.5),.17*s,.07*s,.05,.12,rng.choice(g),cos(a)*r*(.6+q*.5),sin(a)*r*(.6+q*.5),h+.04-q*.1*s,2)
    elif kind==4: # little tree / fern
        m.tube([(0,0,h),(.03,0,h+.35*s),(-.02,.03,h+.7*s)],[.03*s,.025*s,.02*s],'woodd',6)
        for i in range(9): a=i*2.4;q=.16*s*math.sqrt(i/9+.05)*1.5;m.ell(q*cos(a),q*sin(a),h+(.92-.035*i)*s,.17*s,.17*s,.14*s,mat or g[i%3],9,6,f=lambda u,P:P*(1+.16*np.sin(u[:,:1]*9+1)*np.sin(u[:,1:2]*9)*np.cos(u[:,2:]*8)),jit=.12)
        for i in range(8): leaf(m,i*2.4,U(.34,.46)*s,.11*s,.12*s,.25*s,rng.choice(g),0,0,h+.72*s)
def mug(m,mat='cream',steam=0):
    m.lathe(0,0,0,[(.045,0),(.052,.01),(.055,.11),(.047,.11),(.045,.085),(0,.085)],mat,9)
    m.cyl(0,0,.08,.045,.008,'woodd',8,0);m.tube([(.05,0,.09),(.095,0,.085),(.095,0,.04),(.05,0,.025)],.011,mat,5)
def bottle(m,mat='greend',h=.3,r=.045,label=None,cap='brass'):
    m.lathe(0,0,0,[(r*.9,0),(r,.02),(r,h*.58),(r*.38,h*.76),(r*.36,h),(0,h)],mat,8,split=60)
    if label: m.lathe(0,0,h*.15,[(r*1.03,0),(r*1.03,h*.28)],label,8)
    m.cyl(0,0,h*.96,r*.45,h*.07,cap,6,0)
def books(m,n,h=.24,d=.17):
    x=0
    for i in range(n):
        w=U(.028,.06);hh=h*U(.75,1.05);m.box(x+w/2,U(-.01,.01),0,w*.94,d,hh,rng.choice(['redd','teald','mustard','navy','creamd','plum','greend','leather']),.004,ry=U(-.03,.03) if rng.random()<.8 else .16);x+=w
    return x
def crate(m,w=.7,d=.6,h=.5,mat='wood',band='steeld',label=None):
    m.box(0,0,0.02,w*.94,d*.94,h*.94,'woodd' if mat=='wood' else mat,.01)
    n=4
    for i in range(n): m.box(0,-d*.47,.03+i*h/n*.96,w*.98,.03,h/n*.84,mat,.008)
    for i in range(n): m.box((i-(n-1)/2)*w/n,0,h*.95,w/n*.9,d*.99,.03,mat,.008)
    for sx in(-1,1):
        m.box(sx*w*.47,-d*.485,0,.07,.05,h*1.0,band,.008);m.box(sx*w*.3,0,h*.97,.06,d*1.02,.025,band,.006)
    if label: m.box(0,-d*.495,h*.3,w*.42,.012,h*.35,label,.003)
def barrel(m,r=.28,h=.75,mat='teald',lid='steeld'):
    m.lathe(0,0,0,[(r*.96,0),(r,.03),(r,h*.31),(r*1.05,h*.33),(r,h*.35),(r,h*.64),(r*1.05,h*.66),(r,h*.68),(r,h-.03),(r*.97,h),(r*.9,h),(r*.9,h-.03),(0,h-.03)],mat,16)
    m.cyl(r*.4,0,h-.03,.05,.04,lid,7)
def gauge(m,r=.1,needle=.7,face='enamel'):
    """wall mounted, faces -Y"""
    with m.at(0,0,0,rx=PI/2):
        m.lathe(0,0,0,[(r*1.15,0),(r*1.15,.04),(r,.055),(r*.92,.05),(0,.05)],'brass',12);m.cyl(0,0,.045,r*.9,.012,face,12,0,emis=40)
        m.box(cos(needle)*r*.35,sin(needle)*r*.35,.058,r*.75,.012,.006,'red',0,rz=needle)
def vent(m,w=.6,h=.35,mat='steeld'):
    m.box(0,0,0,w,.05,h,mat,.012);n=int(h/.07)
    for i in range(n): m.box(0,-.03,.03+i*(h-.05)/n,w*.86,.03,.03,'iron',0,rx=.5)
def pipe(m,pts,r=.05,mat='copper',fl=True,seg=8,bend=3):
    P=[np.array(p,float) for p in pts];Q=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1];d1=unit(a-b);d2=unit(c-b);q=min(r*2.4,np.linalg.norm(a-b)*.45,np.linalg.norm(c-b)*.45)
        for t in np.linspace(0,1,bend): Q.append((1-t)**2*(b+d1*q)+2*t*(1-t)*b+t*t*(b+d2*q))
    Q.append(P[-1]);m.tube(Q,r,mat,seg)
    if fl:
        for i in range(len(P)-1):
            d=P[i+1]-P[i];l=np.linalg.norm(d);dd=d/l;n=max(1,int(l/1.4))
            for j in range(n): c=P[i]+d*((j+.5)/n);m.tube([c-dd*.03,c+dd*.03],r*1.32,'brassd',seg)
def valve(m,r=.1,mat='red'):
    """wheel facing -Y"""
    with m.at(0,-.09,0,rx=PI/2):
        m.tube([(r*cos(a),r*sin(a),0) for a in np.arange(10)*PI/5],.016,mat,5,closed=True)
        for i in range(3): m.box(0,0,-.008,r*2,.018,.016,mat,0,rz=i*PI/3)
        m.cyl(0,0,-.09,.02,.12,'brass',6,0)
def monitor(m,w=.6,h=.42,col='e_cyan',tilt=.35,style=0,case='creamd'):
    """screen facing -Y tilted up; glyphs in emissive geometry"""
    with m.at(0,0,0,rx=-tilt):
        m.box(0,.06,0,w+.1,.16,h+.1,case,.025);m.box(0,-.022,.05,w,.012,h,'scr',.003)
        if style==0:
            for i in range(6): m.box(-w*.4+U(.0,.25)*w,-.032,.08+i*h*.14,U(.15,.5)*w,.004,h*.05,col,0,jit=.2)
        elif style==1:
            P=[(-w*.45+w*.9*t,-.034,.05+h*(.5+.33*sin(t*11)*sin(t*3.4+.4))) for t in np.linspace(0,1,14)];m.tube(P,.009,col,4)
            m.box(0,-.031,.05+h*.48,w*.9,.003,.006,col,0,emis=90)
        elif style==2:
            for i in range(7): b=h*U(.15,.8);m.box(-w*.4+i*w*.133,-.032,.07,w*.09,.004,b,col,0,jit=.25)
        elif style==3:
            for r in(.4,.26,.12): m.tube([(r*h*cos(a),-.033,.05+h/2+r*h*sin(a)) for a in np.arange(12)*PI/6],.011,col,4,closed=True)
            m.box(w*.12,-.034,h*.7,.045,.005,.045,'e_red',0)
        for i in range(4): m.cyl(w/2-.03-i*.05,-.03,.012,.012,.012,rng.choice(['e_red','e_green','e_amber','brass']),5,0)
def stool(m,h=.62,r=.19,mat='leather'):
    m.lathe(0,0,h-.09,[(r*.9,0),(r,.03),(r*.98,.075),(r*.8,.1),(0,.105)],mat,14,split=50);m.cyl(0,0,.03,.035,h-.1,'brassd',8,0);m.cyl(0,0,0,r*.85,.035,'iron',12)
    m.tube([(r*.72*cos(a),r*.72*sin(a),.22) for a in np.arange(10)*PI/5],.014,'brass',5,closed=True)
def cushion(m,w,d,h,mat,rz=0,puff=1.):
    def f(Uv,P):
        q=np.sign(Uv)*np.abs(Uv)**.42;q/=np.maximum(np.abs(q).max(1,keepdims=True)**.35,.1);return q*[w/2,d/2,h/2]
    with m.at(0,0,h/2,rz): m.ell(0,0,0,.33,.33,.33,mat,12,6,f=lambda a,b:f(a,b))
def rug(m,w,d,pal,style=0,cell=.25,z=.012):
    cell*=1.2;nx=max(3,int(w/cell));ny=max(3,int(d/cell));nx+=1-nx%2;ny+=1-ny%2;V=[];T=[];C=[]
    P=[hexrgb(p) for p in pal]
    for j in range(ny):
        for i in range(nx):
            e=min(i,j,nx-1-i,ny-1-j);cx,cy=abs(i-nx//2),abs(j-ny//2)
            if e==0:c=P[0]
            elif e==1:c=P[1] if (i+j)%2 else P[2]
            elif e==2:c=P[0]
            else:
                k=(cx+cy)%6 if style==0 else (max(cx,cy)%4 if style==1 else (j%5));c=P[[3,3,2,1,0,2][k]%len(P)] if style!=2 else P[k%len(P)]
            c=c*U(.88,1.08);x0=-w/2+i*w/nx;y0=-d/2+j*d/ny;b=len(V);V+=[(x0,y0,z),(x0+w/nx,y0,z),(x0+w/nx,y0+d/ny,z),(x0,y0+d/ny,z)];C+=[c]*4;T+=[(b,b+1,b+2),(b,b+2,b+3)]
    m.raw(V,np.tile([0,0,1.],(len(V),1)),T,'grey',vcol=np.array(C),jit=0)
    for s in(-1,1):
        for j in range(int(d/.13)): m.box(s*(w/2+.04),-d/2+.065+j*.13,.003,.1,.026,.01,'creamd',0,rz=U(-.3,.3))
def ruground(m,r,pal,z=.012,n=28):
    P=[hexrgb(p) for p in pal];k=len(pal)
    for q in range(k):
        r0,r1=r*(k-q-1)/k,r*(k-q)/k;a=np.arange(n)*2*PI/n;V=np.vstack([np.c_[r0*np.cos(a),r0*np.sin(a),np.full(n,z)],np.c_[r1*np.cos(a),r1*np.sin(a),np.full(n,z-(.008 if q==0 else 0))]]);i0=np.arange(n);i1=(i0+1)%n
        C=np.array([P[q]*(.86 if i%2 else 1.05) for i in range(n)]*2);m.raw(V,np.tile([0,0,1.],(2*n,1)),np.vstack([np.c_[i0,n+i0,n+i1],np.c_[i0,n+i1,i1]]),'grey',vcol=C,jit=0)
def string_lights(m,a,b,n=9,sag=.35,cols=('e_bulb',),r=.032,wire='black'):
    a=np.array(a,float);b=np.array(b,float);f=lambda t:a+(b-a)*t-np.array([0,0,sag*4*t*(1-t)])
    m.tube([f(t) for t in np.linspace(0,1,max(5,n+1))],.009,wire,3,cap=False)
    for i in range(n): p=f((i+.5)/n);m.ell(p[0],p[1],p[2]-.04,r,r,r*1.35,cols[i%len(cols)],4,2,jit=0)
def candle(m,h=.14,r=.035):
    m.cyl(0,0,0,r*1.7,.015,'brassd',8,.004);m.cyl(0,0,.01,r,h,'cream',7,.008,emis=30);m.ell(0,0,h+.045,.014,.014,.035,'e_core',5,4)
def lantern(m,s=1.,col='e_warm'):
    m.cyl(0,0,0,.09*s,.04*s,'brassd',10);m.cyl(0,0,.04*s,.065*s,.16*s,col,10,0);m.lathe(0,0,.2*s,[(.1*s,0),(.1*s,.015*s),(.03*s,.07*s),(0,.07*s)],'brass',10)
    for i in range(4): m.box(.078*s*cos(i*PI/2+.78),.078*s*sin(i*PI/2+.78),.03*s,.014*s,.014*s,.18*s,'brassd',0)
    m.tube([(-.06*s,0,.25*s),(0,0,.36*s),(.06*s,0,.25*s)],.008*s,'brass',4)
def sconce(m,col='e_warm'):
    """wall lamp facing -Y"""
    m.box(0,-.02,-.12,.12,.04,.24,'brassd',.01);m.tube([(0,-.03,-.05),(0,-.13,-.07),(0,-.16,.0)],.014,'brass',5);m.ell(0,-.16,.07,.065,.065,.085,col,10,6);m.lathe(0,-.16,.12,[(.09,0),(.05,.05),(0,.055)],'brass',10)
def poster(m,w,h,bg,kind=0):
    m.box(0,-.006,0,w,.012,h,bg,0)
    if kind==0: # sun and tug
        with m.at(0,-.014,h*.62,rx=PI/2): m.cyl(0,0,0,w*.28,.004,'mustard',14,0)
        m.box(0,-.016,h*.12,w*.8,.004,h*.2,'navy',0);m.box(0,-.018,h*.4,w*.4,.004,h*.09,'red',0)
    elif kind==1: 
        for i in range(5): m.box(U(-.05,.05)*w,-.015,h*(.12+i*.16),w*U(.4,.75),.004,h*.05,'dark',0)
        m.box(0,-.015,h*.86,w*.7,.004,h*.08,'red',0)
    elif kind==2:
        for i in range(7): m.box(U(-.36,.36)*w,-.014-i*.002,h*U(.05,.7),w*U(.16,.3),.004,h*U(.14,.24),rng.choice(['paper','cream','pink','mustard','teall']),0,ry=U(-.25,.25))
def shirt(m,mat,w=.5,h=.55,stripe=None):
    """hangs from z=0 down, on a line along x"""
    vc=(lambda u,v:.82+.25*sin(u*9+v*2)) 
    m.grid(lambda u,v:((u-.5)*w*(1+.1*(1-v)),.03*sin(u*7+v*3),-h*(1-v)),5,3,mat,two=True,vcol=vc)
    for s in(-1,1): m.grid(lambda u,v:(s*(w*.45+(u if s>0 else 1-u)*w*.4),.02*sin(u*5),-.03-(u if s>0 else 1-u)*.22-(1-v)*.2),2,2,mat,two=True,vcol=vc)
    if stripe: 
        for i in range(3): m.grid(lambda u,v:((u-.5)*w*1.05,-.012+.03*sin(u*7+(.3+i*.2)*3),-h*(.72-i*.2)+v*.06),5,1,stripe)
def sock(m,mat,toe='cream'):
    m.box(0,0,-.26,.09,.03,.26,mat,.01);m.box(.045,0,-.32,.17,.03,.09,toe,.014)
def valvebox(m,w=.7,h=.5):
    m.box(0,-.06,0,w,.12,h,'teald',.02)
    for i in range(6): m.cyl(-w*.36+i*w*.145,-.125,h*.7,.02,.02,rng.choice(['e_red','e_green','e_amber']),5,0);m.box(-w*.36+i*w*.145,-.14,h*.25,.03,.05,h*.22,'cream',.006,rx=U(-.4,.4))
def cablecoil(m,r=.22,mat='orange',n=3):
    for i in range(n): m.tube([((r-i*.012)*cos(a)+U(-.01,.01),(r-i*.012)*sin(a)+U(-.01,.01),.03+i*.05) for a in np.arange(14)*PI/7],.028,mat,5,closed=True)
def toolbox(m,mat='red'):
    m.box(0,0,0,.5,.24,.2,mat,.015);m.box(0,0,.2,.48,.2,.05,mat,.015);m.tube([(-.13,0,.24),(-.12,0,.32),(.12,0,.32),(.13,0,.24)],.014,'steel',5);m.box(0,-.125,.13,.08,.02,.06,'brass',.004)
def fish(m,k=0,s=1.):
    """hangs nose-down... head up, from z=0"""
    c=['teall','plum','orange','pink','steel','mustard'][k%6]
    if k%3==0: # lantern eel
        m.tube([(0,0,0),(.05*s,0,-.25*s),(-.05*s,0,-.5*s),(.04*s,0,-.78*s)],[.05*s,.08*s,.06*s,.01],c,7,flat=.6,smooth=3)
        for i in range(4): m.ell(.0,-.05*s,-.15*s-i*.14*s,.018,.012,.018,'e_cyan',5,3)
        m.ell(0,0,-.0,.07*s,.05*s,.07*s,c,8,5);m.ell(.02,-.05*s,.01,.02,.015,.02,'white',6,4)
    elif k%3==1: # ray thing
        m.ell(0,0,-.25*s,.2*s,.035*s,.24*s,c,10,6);m.tube([(0,0,-.45*s),(.03,0,-.65*s),(-.03,0,-.85*s)],[.03*s,.018*s,.004],c,5)
        for e in(-1,1): m.ell(e*.07*s,-.035*s,-.12*s,.03,.02,.03,'white',6,4);m.ell(e*.07*s,-.052*s,-.12*s,.013,.01,.013,'black',5,3)
    else: # jelly bell with tassels
        m.ell(0,0,-.12*s,.15*s,.12*s,.13*s,c,10,4,lo=.45,emis=70)
        for i in range(6): a=i*PI/3;m.tube([(.09*s*cos(a),.07*s*sin(a),-.1*s),(.1*s*cos(a),.08*s*sin(a),-.4*s),(.06*s*cos(a),.06*s*sin(a),-U(.55,.8)*s)],[.015,.012,.004],'pink',4)
