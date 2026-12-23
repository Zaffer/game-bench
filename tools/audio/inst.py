"""Instruments + circular (loop-exact) mixing desk for the TENDERHOOK score."""
from dsp import *
from dsp import _blep
from functools import lru_cache
from scipy.ndimage import uniform_filter1d
C=lru_cache(maxsize=4000)
# ================= desk =================
class Desk:
    """Everything is placed on a circle of n samples, so loops are seamless by construction."""
    def __init__(s,D,seed=0): s.n=n_(D); s.D=s.n/SR; s.b={}; s.r=rng(seed); s.irs={}
    def bus(s,k):
        if k not in s.b: s.b[k]=np.zeros((s.n,2))
        return s.b[k]
    def put(s,k,x,t,g=1.,pan=0.,hum=.0):
        if x.ndim==1: x=st(x,pan)
        elif pan: x=x*np.array([min(1,1-pan),min(1,1+pan)])
        b=s.bus(k); t=t+(s.r.normal(0,hum) if hum else 0); i=int(round(t*SR))%s.n; x=x*g
        while len(x):
            m=min(len(x),s.n-i); b[i:i+m]+=x[:m]; x=x[m:]; i=0
def ctile(f,x,pre=3.):
    """run a causal processor with the loop's own tail as warm-up"""
    k=min(len(x),n_(pre)); return f(np.concatenate([x[-k:],x]))[k:]
def cconv(x,h):
    n=len(x); H=np.zeros((n,2)); 
    for i in range(0,len(h),n): m=min(n,len(h)-i); H[:m]+=h[i:i+m]
    return np.fft.irfft(np.fft.rfft(x,axis=0)*np.fft.rfft(H,axis=0),n,axis=0)
_IR={}
def irc(k):
    if k not in _IR: _IR[k]=ir(**dict(room=dict(rt=.6,pre=.006,bright=6500,size=.02,seed=11,early=18),plate=dict(rt=1.9,pre=.018,bright=7000,size=.02,seed=12,early=6,low=.8),hall=dict(rt=4.2,pre=.035,bright=4200,size=.09,seed=13,low=1.1),sea=dict(rt=8.,pre=.05,bright=3200,size=.3,seed=14,low=.9))[k])
    return _IR[k]
def send(x,k='plate',wet=.25,lo=180): return x+cconv(chp(x,lo),irc(k))*wet
def csym(x,h):
    n=len(x); H=np.zeros(n); H[:len(h)]=h; return np.fft.irfft(np.fft.rfft(x,axis=0)*np.fft.rfft(H)[:,None],n,axis=0)
def wetonly(x,k,lo=180): return cconv(chp(x,lo),irc(k))
def chp(x,f,o=2): return ctile(lambda q:hp(q,f,o),x,1.)
def clp(x,f,o=2): return ctile(lambda q:lp(q,f,o),x,1.)
def ceq(x,*b): return ctile(lambda q:eq(q,*b),x,1.)
def ccomp(x,**k): return ctile(lambda q:comp(q,**k),x,3.)
def ctape(x,drive=1.2,**k): return ctile(lambda q:tape(q,drive,**k),x,1.)
def climit(x,c=-1.): return ctile(lambda q:limit(q,c),x,1.)
def echo(x,dt,fb=.4,wet=.25,lp_=2800,hp_=250,pp=True):
    """circular tape echo, ping-pong"""
    n=len(x); f=np.fft.rfftfreq(n,1/SR); X=np.fft.rfft(x,axis=0); L=1/(1+1j*f/lp_)/(1-1j*hp_/np.maximum(f,1e-3)); o=np.zeros_like(X); G=np.ones_like(L)
    for k in range(1,9):
        G=G*L*np.exp(-2j*np.pi*f*dt)*(fb if k>1 else 1); Y=X[:,::-1] if (pp and k%2) else X; o+=Y*G[:,None]
    return x+np.fft.irfft(o,n,axis=0)*wet
def cwow(x,ms=.5,cyc_=5,flut=.03,fc=300,seed=0):
    n=len(x); t=np.arange(n)/n*TAU; off=ms*SR/1000*(1+smoothloop(n,cyc_,seed))+flut*SR/1000*(1+np.sin(fc*t)); p=200
    X=np.concatenate([x[-p-int(3*ms*SR/1000)-300:],x,x[:50]]); b=len(X)-n-50; return warp(X,np.arange(n)+b-off)
def cchorus(x,ms=11,dep=2.2,rate=.45,wet=.5):
    n=len(x); k=2000; X=np.concatenate([x[-k:],x,x[:50]]); r=max(1,round(rate*n/SR)); t=np.arange(n)/n*TAU*r; o=[]
    for c in range(2): o.append(x[:,c]*(1-.4*wet)+wet*.7*sum(_vd(X[:,c],np.arange(n)+k-(ms+q*4.7+dep*np.sin(t+c*np.pi/2+q*2.2))*SR/1000) for q in range(2)))
    return np.stack(o,1)
def _vd(x,p): return warp(x,p)
def duck(x,times,depth=.5,rel=.18,D=None):
    n=len(x); g=np.ones(n); L=n_(rel*2.2); c=1-depth*np.exp(-np.arange(L)/SR/rel*2.2)*np.minimum(1,np.arange(L)/n_(.003))
    for t in times: i=(int(t*SR)+np.arange(L))%n; g[i]=np.minimum(g[i],c)
    return x*g[:,None]
def width(x,w): m=x.mean(1,keepdims=True); return m+(x-m)*w
def monolow(x,f=140): 
    l=clp(x,f,2); return x-l+l.mean(1,keepdims=True)
def cauto(x,fc,q=.8,mode='lp'):
    """circular automated filter; fc array len n"""
    k=n_(.5); return svf(np.concatenate([x[-k:],x]),np.concatenate([fc[-k:],fc]),q,mode)[k:]
# ================= melodic, per-note =================
def _stv(a,b): return np.stack([a,b],1)
@C
def accordion(m,d,vel=.8,reg='m',seed=0,bend=1):
    """musette: three free reeds per key, bellows, key noise, cassotto"""
    r=rng(int(m*7+seed)); n=n_(d+.12); t=np.arange(n)/SR; D=n/SR; f=float(midi(m))
    fb=f*2**((-.18*np.exp(-t/.018)*bend+.02*np.sin(TAU*.9*t+r.uniform(0,6)))/12)
    a=reed(fb,D,.75+.25*vel,seed+1); b=reed(fb*2**(-.085/12),D,.7,seed+2); c=reed(fb*2**(.1/12),D,.75,seed+3)
    L=.6*a+.75*b+.25*c; R=.6*a+.25*b+.75*c
    if reg in('b','f'): lo=reed(fb/2*2**(.03/12),D,.7,seed+4)*.7; L=L+lo; R=R+lo
    if reg=='f': hi=reed(fb*2*2**(-.05/12),D,.5,seed+5)*.25; L=L+hi; R=R+hi
    e=(1-np.exp(-t/.022))*(.8+.2*np.sin(np.pi*np.clip(t/d,0,1)))*np.clip((d+.06-t)/.07,0,1)**1.2
    br=np.exp(-t/.12)*.25+.8; x=_stv(L,R)*(e*br)[:,None]*vel
    x=svf(x,np.minimum(1100+6500*vel*e+f,13000),.7,'lp'); x=eq(x,('pk',480,1.5,.8),('pk',1700,2.5,1.),('hs',5000,1,.7))
    k=n_(.03); x[:k]+=st(burst_(.03,.004,400,2600,int(m)),0)[:k]*.05*vel
    return x*.34
def burst_(d,tau,lo,hi,seed): return bp(white(d,seed),lo,hi,2)*exp_(d,tau,.0005)*3
@C
def harmonium(m,d,vel=.7,att=.25,rel=.5,seed=0,dark=1.):
    n=n_(d+rel); t=np.arange(n)/SR; D=n/SR; f=float(midi(m)); a=reed(f,D,.45,seed+int(m)); b=reed(f*2**(.045/12),D,.45,seed+int(m)+50); c=reed(f/2,D,.35,seed+90)*.4
    e=np.minimum(1,t/att)**1.4*np.clip((d+rel-t)/rel,0,1)**1.5; x=_stv(.75*a+.35*b+c,.35*a+.75*b+c)*e[:,None]*vel
    return lp(x,min(1500*dark+f*1.2,9000),2)*.3
@C
def musicbox(m,d=2.2,vel=.8,seed=0):
    f=float(midi(m)); r=rng(int(m*3+seed)); q=2**(r.normal(0,.05)/12); n=n_(d); t=np.arange(n)/SR; o=np.zeros((n,2))
    for h,a,k in((1,.8,.75),(2.0,.08,.4),(2.76,.24,.22),(5.4,.13,.09),(8.93,.05,.04)):
        ff=f*h*q
        if ff>18000: continue
        o[:,0]+=a*np.exp(-t/k/(1.2 if f<500 else 1))*np.sin(TAU*ff*2**(-.05/12)*t); o[:,1]+=a*np.exp(-t/k/(1.2 if f<500 else 1))*np.sin(TAU*ff*2**(.05/12)*t+.3)
    k=n_(.02); o[:k]+=st(burst_(.02,.0015,2500,9000,int(m)))[:k]*.10
    return fade(o,.0004,.2)*vel*.5
@C
def epiano(m,d,vel=.7,seed=0):
    """tine piano: FM + asymmetric pickup"""
    f=float(midi(m)); n=n_(d+.25); t=np.arange(n)/SR; dk=2.4*(220/f)**.45
    b=np.sin(TAU*f*t+ (1.1*vel*np.exp(-t/.6)+.25)*np.sin(TAU*f*t)+ .35*vel*np.exp(-t/.035)*np.sin(TAU*f*14*t))
    x=b*np.exp(-t/dk)*np.minimum(1,t/.0015)*np.clip((d+.25-t)/.25,0,1)**2; x=os_sat(x*vel,1.6,.35); tr=.16*np.sin(TAU*4.4*t)
    return _stv(x*(1+tr),x*(1-tr))*.42
@C
def guitar(m,d=2.5,vel=.7,seed=0):
    f=float(midi(m)); x=pluck(f,d,2.6*(196/f)**.5,.35+.4*vel,.22,int(m)+seed); x=eq(x,('pk',105,4,2),('pk',210,3,2),('pk',2400,-3,1),('hs',5000,-4,.7)); return fade(st(x),.0003,.3)*vel*.55
@C
def upright(m,d,vel=.8,seed=0):
    f=float(midi(m)); n=n_(d+.12); t=np.arange(n)/SR; x=pluck(f,d+.12,1.5,.16,.3,int(m)+seed); x=x+.75*np.sin(TAU*f*t)*np.exp(-t/.55)*np.minimum(1,t/.006)+.3*burst_(d+.12,.006,300,1800,int(m))
    x=os_sat(lp(x,1500,1)*vel,1.6); return x*np.clip((d+.1-t)/.1,0,1)*.6
@C
def subbass(m,d,vel=.8,drive=1.5,att=.015,rel=.08):
    f=float(midi(m)); n=n_(d+rel); t=np.arange(n)/SR; x=np.sin(TAU*f*t)+.18*np.sin(TAU*2*f*t+.4)+.07*np.sin(TAU*3*f*t); return os_sat(x*np.minimum(1,t/att)*np.clip((d+rel-t)/rel,0,1)*vel,drive)*.55
@C
def anabass(m,d,vel=.8,cut=900,res=1.6,env=.14,wave='saw',seed=0):
    """moog-ish: 2 osc + sub -> ladder-ish"""
    f=float(midi(m)); D=d+.05; n=n_(D); t=np.arange(n)/SR; r=rng(int(m)+seed)
    o=saw(f,D,r.random())*.5+(pulse(f*1.004,D,.42,r.random()) if wave!='saw' else saw(f*1.005,D,r.random()))*.4+.6*np.sin(TAU*f*t)
    o=lp4(o,70+f+cut*vel*(np.exp(-t/env)*.85+.15),res); return os_sat(o*np.minimum(1,t/.003)*np.clip((D-t)/.04,0,1)*vel,1.8)*.5
@C
def reese(m,d,vel=.8,cut=700,seed=0):
    f=float(midi(m)); D=d+.08; n=n_(D); t=np.arange(n)/SR; L=saw(f*2**(-.13/12),D,.1)+saw(f*2**(.09/12),D,.5); R=saw(f*2**(.13/12),D,.7)+saw(f*2**(-.09/12),D,.3); e=np.minimum(1,t/.01)*np.clip((D-t)/.08,0,1)
    x=_stv(L,R)*.33; x=os_sat(x*e[:,None]*vel,2.2); return svf(x,cut*(1+.3*np.sin(TAU*.6*t)),.9,'lp')*.55
@C
def arp(m,d,vel=.7,cut=2600,res=2.2,env=.09,det=.07,wave='saw',seed=0):
    f=float(midi(m)); D=d+.12; n=n_(D); t=np.arange(n)/SR; r=rng(int(m*5)+seed)
    a=saw(f*2**(-det/12),D,r.random()); b=(saw if wave=='saw' else lambda f,D,p:pulse(f,D,.3,p))(f*2**(det/12),D,r.random()); e=np.exp(-t/env)
    fc=220+f*1.2+cut*2.3*vel**1.3*e; am=np.minimum(1,t/.002)*(.25*np.clip((D-t)/.12,0,1)+.75*np.exp(-t/(env*2.2)))*np.clip((D-t)/.05,0,1)
    return _stv(lp4(.7*a+.3*b,fc,res),lp4(.3*a+.7*b,fc,res))*am[:,None]*vel*.42
@C
def pad(m,d,vel=.7,att=1.2,rel=1.5,cut=1400,seed=0):
    """warm polysynth: 3-voice saws, slow filter"""
    f=float(midi(m)); D=d+rel; n=n_(D); t=np.arange(n)/SR; e=np.minimum(1,t/att)**1.5*np.clip((D-t)/rel,0,1)**1.6; r=rng(int(m)+seed); o=np.zeros((n,2))
    for i,(c,p) in enumerate(((-.09,-.8),(.0,0),(.08,.8))): o+=st(saw(f*2**((c+.03*np.sin(TAU*r.uniform(.15,.4)*t+i))/12),D,r.random()),p)
    return svf(o,200+cut*(.35+.65*e),.8,'lp')*e[:,None]*vel*.16
@C
def glass(m,d=5.,vel=.7,att=.35,seed=0):
    """bowed glass / armonica"""
    f=float(midi(m)); n=n_(d); t=np.arange(n)/SR; r=rng(int(m)+seed); e=np.minimum(1,t/att)**1.6*np.exp(-np.maximum(0,t-att)/(d*.3))*np.clip((d-t)/.6,0,1); o=np.zeros((n,2))
    for h,a in((1,1),(2.003,.22),(3.01,.09),(4.6,.05)):
        p=TAU*f*h*t; o[:,0]+=a*np.sin(p+.5*np.sin(TAU*.7*t)+r.uniform(0,6)); o[:,1]+=a*np.sin(p*1.0012+.5*np.sin(TAU*.6*t+1)+r.uniform(0,6))
    return o*(e*(1+.12*np.sin(TAU*r.uniform(3,4.5)*t)))[:,None]*vel*.3
@C
def drop(m,vel=.7,seed=0):
    """water-marimba"""
    f=float(midi(m)); d=.9; t=T(d); x=np.sin(TAU*phase(f*(1+.06*np.exp(-t/.012)),len(t)))*np.exp(-t/.2)+.3*np.sin(TAU*f*3.93*t)*np.exp(-t/.035)+.1*np.sin(TAU*f*9.2*t)*np.exp(-t/.012); return fade(x*np.minimum(1,t/.001),.0003,.1)*vel*.45
@C
def choir(m,d,vel=.7,v='o',v2=None,k=4,att=.5,rel=.9,seed=0,br=.05):
    D=d+rel; n=n_(D); t=np.arange(n)/SR; e=np.minimum(1,t/att)**1.3*np.clip((D-t)/rel,0,1)**1.4; o=np.zeros((n,2)); r=rng(int(m)*3+seed)
    for i in range(k): 
        x=sing(float(midi(m)),D,v,int(m)*10+i+seed*100,v2=v2,breath=br); dl=n_(r.uniform(0,.045)); x=np.concatenate([np.zeros(dl),x])[:n]; o+=st(x,((i+.5)/k*2-1)*.85)
    return eq(o*e[:,None]*vel/np.sqrt(k)*1.1,('ls',220,-3,.7),('pk',2800,2,1.))
@C
def horn(m,d,vel=.8,att=.07,seed=0,growl=0.):
    f=float(midi(m)); D=d+.18; n=n_(D); t=np.arange(n)/SR; e=np.minimum(1,t/att)**.8*(.8+.2*np.exp(-t/.25))*np.clip((D-t)/.18,0,1)**1.3; o=np.zeros((n,2))
    for i,c in enumerate((-.07,0,.06)):
        fm=f*2**((c-.35*np.exp(-t/.025))/12)*(1+.0035*np.sin(TAU*4.9*t+i*2)*np.minimum(1,t/.5)); x=saw(fm,D,i*.29); o+=st(svf(x,180+f*.8+3200*vel*e**1.7,.95,'lp'),(i-1)*.5)
    o=os_sat(o/3*e[:,None]*vel,1.6+growl); return eq(o,('pk',650,2,.9),('hs',4500,-3,.7))*.55
# ================= mono lines (portamento, phrase-level dynamics) =================
def _line(notes,glide,tail=.5,vib=(5.3,.28,.25),seed=0,legato=.72,att=.04,rel=.12):
    """notes [(t,d,m,vel)] -> n, midi curve, amplitude; t relative"""
    D=max(t+d for t,d,_,_ in notes)+tail; n=n_(D); mc=np.zeros(n); am=np.zeros(n); vb=np.zeros(n); notes=sorted(notes)
    for i,(t0,d,m,v) in enumerate(notes):
        a=n_(t0); b=n_(notes[i+1][0]) if i+1<len(notes) else n; mc[a:b]=m; L=n_(d+rel); L=min(L,n-a); t=np.arange(L)/SR; pg=i and t0-(notes[i-1][0]+notes[i-1][1])<.05
        e=np.minimum(1,t/att)*(1+.12*np.sin(np.pi*np.clip(t/d,0,1)))*np.clip((d+rel-t)/rel,0,1)*v; am[a:a+L]=np.maximum(am[a:a+L]*np.clip(1-t/(att*2.),0,1),e) if not pg else np.maximum(np.maximum(am[a:a+L]*np.clip(1-t/(att*1.5),0,1),e),legato*min(v,notes[i-1][3])*np.clip(1-t/(att*2),0,1))
        w=np.clip((t-vib[2])/.35,0,1)*np.clip((d+rel-t)/rel,0,1); vb[a:a+L]=w
    if len(notes): mc[:n_(notes[0][0])]=notes[0][2]-.5
    k=np.exp(-1/(glide*SR)); z=mc[0]; mc=ss.lfilter([1-k],[1,-k],mc,zi=[z*k])[0]; mc=ss.lfilter([1-k],[1,-k],mc,zi=[z*k])[0]
    am=lp(am,40,1); vb=lp(vb,6,1); t=np.arange(n)/SR; dr=smoothrand(D+.1,2.2,seed)[:n]
    mc=mc+vib[1]*vb*np.sin(TAU*(vib[0]*t+.12*dr))+.035*dr; return n,mc,am
def whistle(notes,seed=0):
    """somebody whistling with their hands full"""
    n,mc,am=_line(notes,.022,.4,(5.6,.32,.18),seed,.6,.05,.1); f=midi(mc); x=np.sin(TAU*np.cumsum(f)/SR)+.05*np.sin(TAU*2*np.cumsum(f)/SR); D=n/SR
    nz=svf(white(D,seed+3)[:n],f,14,'bp')*1.2+bp(white(D,seed+4)[:n],1500,7000,1)*.05; return (x*.5+nz*.55)*am*.5
BODY=[(275,1.0,7),(460,.9,9),(690,.7,8),(1180,.7,5),(2650,.75,3)]
def strings(notes,seed=0,k=2,cello=False,bright=1.):
    n,_,_=_line(notes,.02,.5); o=np.zeros((n,2)); D=n/SR
    for i in range(k):
        N=[(t+(rng(seed+i*31+j).normal(0,.008) if k>1 else 0),d,m,v) for j,(t,d,m,v) in enumerate(notes)]; N=[(max(0,a),b,c,e) for a,b,c,e in N]
        nn,mc,am=_line(N,.016+.006*i,.5,(5.2+.35*i,.2,.16),seed+i*7,.62,.06,.14); mc=fit(mc,n); mc[-50:]=mc[-60]; am=fit(am,n); f=midi(mc+(i-(k-1)/2)*.07); x=_blep(np.cumsum(f)/SR+i*.37,f/SR,np.zeros(n)+.5,0)
        x=x*(1+.10*lp(white(D,seed+i)[:n],60,1)*3)+.10*bp(white(D,seed+i+9)[:n],1500,7000,1); y=.35*x; s=.62 if cello else 1.
        for F,a,Q in BODY: y=y+a*svf(x,F*s,Q,'bp')*.55
        y=svf(y,500+f+4200*bright*am,.7,'lp')*am; o+=st(y,(i-(k-1)/2)*.9)
    return hp(eq(o,('hs',4500,0,.7),('pk',2200,-1.5,1)),90 if not cello else 45,1)*.76/np.sqrt(k)
def hum(notes,v='m',seed=0,k=1,v2=None,br=.09):
    """solo voice / small unison group singing the line"""
    n,_,_=_line(notes,.02,.6); o=np.zeros((n,2)); D=n/SR
    for i in range(k):
        nn,mc,am=_line(notes,.03+.008*i,.6,(5.1+.3*i,.25,.22),seed+i*5,.7,.07,.2); f=midi(mc+rng(seed+i).normal(0,.04)); x=_blep(np.cumsum(f)/SR,f/SR,np.zeros(n)+.5,0); x=lp(x,1900,1)+br*white(D,seed+i+3)[:n]; y=np.zeros(n); sc=rng(seed+i+50).uniform(.96,1.1)
        for F,a,b in VOWEL[v]: y+=a*svf(x,np.maximum(F*sc,f*1.02) if F<600 else F*sc,F*sc/b*.8,'bp')
        o+=st(y*am,((i+.5)/k*2-1)*.7 if k>1 else 0)
    return o/np.sqrt(k)*.9
# ================= drums (tape) =================
@C
def kick(p=52,vel=1.,d=.34,clk=.5): t=T(d); return (os_sat(np.sin(TAU*phase(p+130*np.exp(-t/.012)+30*np.exp(-t/.05),len(t)))*np.exp(-t/(d*.34))*np.minimum(1,t/.0008),2.4)+clk*burst_(d,.004,1200,5500,1))*vel*.8
@C
def snare(vel=1.,seed=0,d=.26,tone=185): return os_sat(.6*modal([tone,tone*1.62,tone*2.3],[.06,.04,.03],[1,.5,.3],d,1)+1.0*bp(white(d,seed),900,7000,1)*exp_(d,.055)*1.7+.4*burst_(d,.004,1500,7000,seed+1),1.6)*vel*.55
@C
def stomp(vel=1.,seed=0): # boots on a deck plate: several people, not quite together
    r=rng(seed); d=.5; return mix(*[at(mix(1.*kick(58*r.uniform(.9,1.1),.6,.26,.15),.16*metal(170*r.uniform(.8,1.2),d-.05,10,seed*9+i,.09,1,.4),.2*burst_(.2,.02,250,1600,seed+i)),abs(r.normal(0,.012)),d) for i in range(4)])*vel*.55
@C
def clap(vel=1.,seed=0): r=rng(seed); return mix(*[at(burst_(.2,.03*r.uniform(.6,1.2),700*r.uniform(.8,1.2),4200,seed*7+i)*r.uniform(.5,1),abs(r.normal(0,.013))) for i in range(6)])*vel*.4
@C
def hat(vel=1.,seed=0,op=0): d=.07+op*.25; r=rng(seed%4); x=sum(pulse(f,d,.5,r.random()) for f in(3080,4270,5120,6330,7210))*.12+white(d,seed)*.8; return hp(x,6500,2)*exp_(d,.016+op*.09)*vel*.95
@C
def shaker(vel=1.,seed=0): d=.09; return bp(white(d,seed),4200,11000,1)*np.sin(np.pi*T(d)/d)**2*vel*.75
@C
def brush(vel=1.,seed=0,d=.3): t=T(d); return bp(pink(d,seed)*2,900,7000,1)*np.minimum(1,t/.05)*np.exp(-t/(d*.4))*vel*.4
@C
def tom(p=90,vel=1.,seed=0,d=.6): t=T(d); return os_sat(np.sin(TAU*phase(p*(1+.5*np.exp(-t/.03)),len(t)))*np.exp(-t/(d*.32))+.35*burst_(d,.012,200,1500,seed)+.25*np.sin(TAU*p*1.59*t)*np.exp(-t/.07),1.8)*vel*.7
@C
def anvil(p=880,vel=1.,seed=0): return (metal(p,1.,14,seed+3,.28,1,.9)+.4*burst_(1.,.003,2500,9000,seed))*vel*.35
@C
def chain(vel=1.,seed=0,d=.4): 
    r=rng(seed); o=np.zeros(n_(d+.1))
    for i in range(14): x=metal(r.uniform(2200,5200),.05,5,i,.01); k=int((r.beta(1.5,3)*d)*SR); o[k:k+len(x)]+=x*r.uniform(.15,.7)
    return o*vel*.3
@C
def rim(vel=1.,p=1700): d=.08; return (modal([p*.31,p,p*1.7],[.02,.012,.006],[.6,1,.5],d)+.3*burst_(d,.002,1500,7000,2))*vel*.4
@C
def typekey(vel=1.,seed=0): r=rng(seed%6); d=.09; return (.55*metal(1700*r.uniform(.9,1.1),d,8,seed%6,.012,1,.9)+.5*burst_(d,.0025,1500,8000,seed%6)+.5*np.sin(TAU*phase(150+150*np.exp(-T(d)/.004),n_(d)))*exp_(d,.012))*vel*.5
@C
def bowmetal(f,d,vel=.6,seed=0): # bowed plate drone
    n=n_(d); t=np.arange(n)/SR; r=rng(seed); o=np.zeros((n,2))
    for i,h in enumerate((1,2.76,3.9,5.4,7.1)): 
        am=np.clip(smoothrand(d,.8,seed*7+i)[:n]*.6+.5,0,1); o+=st(np.sin(TAU*f*h*t+.8*np.sin(TAU*r.uniform(.1,.3)*t)+r.uniform(0,6))*am/(1+i*.9),r.uniform(-.8,.8))
    return o*(np.sin(np.pi*t/d)**1.2)[:,None]*vel*.3
