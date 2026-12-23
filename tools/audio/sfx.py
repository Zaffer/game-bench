#!/usr/bin/env python
"""TENDERHOOK sound effects: python tools/audio/sfx.py [name ...]   (all synthesised, see dsp.py)"""
import sys,os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from dsp import *
OUT=os.path.join(os.path.dirname(os.path.dirname(HERE)),'assets/audio/sfx')
REG={}
def s(name,var=1,lev=-16,kbps=44,loop=0.,top=None):
    """lev: target max-200ms K-weighted loudness when played at gain. loop: seconds."""
    def d(f): REG[name]=dict(f=f,var=var,lev=lev,kbps=kbps,loop=loop,top=top); return f
    return d
# ---- building blocks ----
def thump(f0,f1,d,tau=.08,sw=.03,drive=2.,ph=0.):
    t=T(d); f=f1+(f0-f1)*np.exp(-t/sw); return os_sat(np.sin(TAU*phase(f,len(t),ph))*exp_(d,tau,.0008),drive)*.8
def burst(d,tau,lo,hi,seed,a=.0005,o=2): return bp(white(d,seed),lo,hi,o)*exp_(d,tau,a)*3
def click(seed,f=3500,tau=.0012,d=.02): return burst(d,tau,f*.5,min(f*2.2,20000),seed,.0001,1)
def gas(d,f0,f1,tau,seed,q=.8,a=.002): 
    t=T(d); return svf(pink(d,seed)*3,f1+(f0-f1)*np.exp(-t/(tau*.6)),q,'lp')*exp_(d,tau,a)
def debris(d,n,lo,hi,seed,dec=.03,t0=.0,spread=.4):
    r=rng(seed); o=np.zeros(n_(d))
    for _ in range(n):
        k=n_(t0+r.exponential(spread)); L=n_(.09)
        if k+L>=len(o): continue
        f=np.exp(r.uniform(np.log(lo),np.log(hi))); o[k:k+L]+=modal([f,f*2.32,f*3.9],[dec,dec*.5,dec*.3],[1,.5,.3],.09,int(r.integers(1e6)),click=.5)[:L]*r.uniform(.1,1)*np.exp(-k/SR/spread*.8)
    return o
def rumble(d,tau,seed,f=110,a=.01): return lp(brown(d,seed)*3,f,2)*exp_(d,tau,a)
def loopify(x,n,xf):
    xf=min(xf,len(x)-n); w=np.linspace(0,1,xf); o=x[:n].copy(); o[:xf]=x[:xf]*np.sqrt(w)+x[n:n+xf]*np.sqrt(1-w); return o
def lnoise(gen,D,seed,xf=.4): return loopify(gen(D+xf,seed),n_(D),n_(xf))
def cyc(f,D): return max(1,round(f*D))/D
IRS={}
def space(k='hall'):
    if k not in IRS: IRS[k]=ir(**dict(hall=dict(rt=1.8,pre=.012,bright=4500,size=.05,seed=1),big=dict(rt=3.6,pre=.03,bright=3000,size=.12,seed=2),deck=dict(rt=.55,pre=.004,bright=5500,size=.018,seed=3,early=16),small=dict(rt=.22,pre=.002,bright=7000,size=.008,seed=4,early=16))[k])[:,0]
    return IRS[k]
def verb(x,k='hall',w=.2): return mix(x,ss.fftconvolve(x,space(k))*w)
def pad(x,d): return np.concatenate([x,np.zeros(n_(d))])
def arcnoise(d,seed,rate=90,f=(900,5200)):
    """electric discharge: random-restart chirped bursts"""
    r=rng(seed); o=np.zeros(n_(d)); k=0
    while k<len(o):
        L=int(SR/rate*r.uniform(.3,1.8)); L=min(L,len(o)-k); 
        if L<8: break
        tt=np.arange(L)/SR; ff=r.uniform(*f); o[k:k+L]=np.sign(np.sin(TAU*ff*tt*(1-tt*20*r.random())))*np.exp(-tt/(L/SR*.35))*r.uniform(.2,1); k+=L
    return .55*lp(o,7500,1)+.5*bp(white(d,seed+1),1800,8500,1)*abs(lp(o,300,1))*3
# ================= weapons =================
@s('shot_rivet',3,-17.5)
def _(v): # pneumatic rivet gun: valve, slug, plate
    d=.26; r=rng(v+10); p=r.uniform(.95,1.06)
    return pad(mix(thump(230*p,62*p,d,.05,.014,2.6),.55*burst(d,.016,700,4200,v),.22*metal(1240*p,d,9,40+v%2,.05,.6,.7),.3*gas(d,5200,600,.05,v+5),.35*click(v,2600)),.02)
@s('shot_auto',3,-19)
def _(v):
    d=.17; p=rng(v+20).uniform(.94,1.07)
    return mix(thump(310*p,88*p,d,.032,.009,3.),.55*burst(d,.011,900,5200,v+3),.3*burst(d,.045,250,1300,v+7),.2*click(v+9,3400),.1*metal(2100*p,d,5,7,.02))
@s('shot_scatter',3,-15)
def _(v):
    d=.55; p=rng(v+30).uniform(.95,1.05)
    x=mix(thump(260*p,44*p,d,.1,.02,3.2),1.0*gas(d,7500,380,.075,v+1),.5*burst(d,.02,500,3500,v+2),at(.25*metal(480*p,.3,8,3,.07),.13),at(.35*burst(.08,.012,900,3500,v),.14))
    x=mix(x,*[at(.16*burst(.05,.008,1500,6000,v*9+i),.012+.011*i+.004*rng(v+i).random()) for i in range(6)])
    return verb(os_sat(x,1.4),'deck',.18)
@s('shot_rail',1,-12.5,48)
def _(v):
    d=1.1; t=T(d); f=140+5200*np.exp(-t/.022)
    zap=np.sin(TAU*phase(f,len(t))+3*np.sin(TAU*phase(f*1.51,len(t)))*np.exp(-t/.05))*np.exp(-t/.09)
    ring=modal([311,466,702,1174,1761],[.5,.35,.28,.2,.12],[.5,.4,.3,.2,.12],d,3)
    x=mix(1.1*thump(420,36,d,.17,.024,4),.8*zap,.9*burst(d,.012,1200,9000,5),.6*gas(d,9000,300,.16,6),.22*ring*np.exp(-t/.3))
    return verb(os_sat(x,1.5),'hall',.3)
@s('charge_rail',1,-20)
def _(v):
    d=1.0; t=T(d); u=t/d; f=110*2**(u**1.4*3.2)
    x=saw(f,d)*.4+pulse(f*1.498,d,.3)*.3; x=svf(x,400+u**2*6500,2.2,'lp')
    w=np.sin(TAU*phase(f*8.02,len(t)))*u**2*.2
    trem=1-.5*(.5+.5*np.sin(TAU*phase(12+34*u,len(t))))*(1-u*.6)
    return fade((x+w)*trem*(.12+.88*u**1.5),.01,.012)
@s('shot_arc',3,-17.5)
def _(v):
    d=.34; t=T(d); p=rng(v+40).uniform(.92,1.1)
    x=mix(.9*arcnoise(d,v+50,120)*exp_(d,.085),.5*saw(118*p+60*np.exp(-t/.03),d)*exp_(d,.06),.6*burst(d,.006,2000,9000,v),.6*thump(260,70,d,.045,.012))
    return lp(x,8500,1)
@s('cutter_loop',1,-19,48,2.)
def _(v): # plasma torch: three locked partials, spitting
    D=2.; t=T(D); o=np.zeros(len(t))
    for i,(f,a) in enumerate([(98,.8),(196.5,.5),(294,.3)]): o+=a*saw(cyc(f,D),D,i*.3)
    o=svf(np.tile(o,2),1500,1.2,'lp')[len(t):]; am=1+.35*np.sin(TAU*cyc(47,D)*t)
    n=lnoise(lambda d,q:bp(white(d,q),1400,6500,1),D,3); sp=lnoise(lambda d,q:arcnoise(d,q,60,(1500,5000)),D,4,.1)
    return o*am*.5+n*.55*(1+.4*smoothloop(len(t),24,2))+sp*.25
@s('shot_flak',1,-15.5)
def _(v): # mortar tube 'thoonk'
    d=.5; x=mix(thump(190,55,d,.11,.03,2.4),.7*modal([148,297,451],[.12,.07,.05],[1,.5,.3],d),.6*burst(d,.02,300,1800,2),.35*gas(d,3500,300,.09,4),.2*click(3)); return verb(x,'deck',.2)
@s('burst_flak',1,-14)
def _(v):
    d=.8; x=mix(thump(300,48,d,.12,.018,3.5),1.1*gas(d,9000,500,.09,11),.6*burst(d,.008,1500,9000,12),.22*debris(d,26,1800,6000,5,.02,.01,.12)); return verb(os_sat(x,1.6),'hall',.25)
@s('shot_seeker',1,-17)
def _(v): # ignition pop then fizzing motor
    d=.85; t=T(d); m=bp(pink(d,5)*3,350,5200,1)*(1-np.exp(-t/.05))*np.exp(-t/.28); wh=np.sin(TAU*phase(520+900*(1-np.exp(-t/.25)),len(t))+1.5*np.sin(TAU*31*t))*np.exp(-t/.3)*.16
    return mix(thump(210,80,d,.05,.02,2),.5*burst(d,.012,800,5000,2),at(m*.9,.03),at(wh,.03))
@s('shot_enemy',3,-21)
def _(v): # duller, hollower: never masks the player's own gun
    d=.2; p=[1,.93,1.08][(v-1)%3]; t=T(d)
    return lp(mix(thump(420*p,130*p,d,.04,.018,1.8),.45*np.sin(TAU*phase(620*p*np.exp(-t/.09),len(t)))*exp_(d,.035),.3*burst(d,.014,500,2400,v+60)),4200,1)
@s('shot_mortar',1,-16)
def _(v): d=.7; return verb(mix(thump(150,42,d,.16,.04,2.6),.6*modal([101,205,322,518],[.2,.12,.09,.05],[1,.6,.4,.2],d),.6*gas(d,1800,180,.14,3),.25*burst(d,.02,300,1500,4)),'hall',.25)
@s('mortar_land',1,-13)
def _(v): d=1.2; return verb(os_sat(mix(1.1*thump(170,34,d,.2,.035,3.4),.9*gas(d,5000,200,.17,7),.5*rumble(d,.35,8),.25*debris(d,30,500,3000,9,.03,.03,.2)),1.4),'hall',.28)
@s('lance_charge',1,-17,48)
def _(v): # orderly, chilling: three pipes gliding into a chord
    d=1.6; t=T(d); u=t/d; o=np.zeros(len(t))
    for r_,g in((1,1.),(1.5,.7),(2,.6),(3.01,.35)): 
        f=146.8*r_*(1-.26*(1-u)**2); o+=g*(np.sin(TAU*phase(f,len(t)))+.35*np.sin(TAU*2*phase(f*1.003,len(t))))
    n=svf(white(d,3),600+6000*u**2,3,'bp')*u**2*1.4; tk=sum((at(click(9,2500)*.5,q,d) for q in 1.55*(1-.78**np.arange(1,15))))
    return fade((o*.35*(.08+.92*u**1.7)*(1-.35*np.sin(TAU*phase(6+26*u*u,len(t)))**2)+n+tk),.03,.008)
@s('lance_go',1,-12,48)
def _(v):
    d=1.2; t=T(d); o=sum(g*np.sin(TAU*phase(f*(1+.6*np.exp(-t/.02)),len(t))) for f,g in((146.8,1),(220.5,.7),(293.6,.6),(441,.4),(587,.3)))
    x=mix(os_sat(o*.8,2.4)*np.exp(-t/.22)*.6,.8*thump(300,40,d,.2,.03,3),.9*burst(d,.014,1500,9000,1),.5*gas(d,8000,900,.2,2)); return verb(x,'hall',.28)
# ================= hits =================
@s('hit_hull',3,-19)
def _(v): d=.24; p=[1,1.14,.89][(v-1)%3]; return mix(.8*metal(520*p,d,12,v+70,.06,1,.8),.5*thump(260*p,110*p,d,.03,.01,2),.4*burst(d,.007,1200,6000,v),.12*debris(d,5,2500,6000,v,.015,.01,.05))
@s('hit_rock',3,-21)
def _(v): d=.26; return mix(.7*burst(d,.018,250,1900,v+80),.6*thump(190,80,d,.03,.012,1.8),.25*debris(d,12,500,2200,v+3,.008,.004,.05),.2*burst(d,.004,2000,7000,v))
@s('hit_shield',3,-20)
def _(v): # glass harmonica struck through water
    d=.42; p=[1,1.122,.944][(v-1)%3]; t=T(d); x=modal([587*p,880*p,1319*p,2217*p],[.13,.1,.07,.03],[.8,.7,.4,.25],d,v); x*=1+.4*np.sin(TAU*38*t)
    return mix(x*.7,.4*thump(340,150,d,.03,.012,1.5),.3*svf(white(d,v),2600*np.exp(-t/.12)+500,2.5,'bp')*exp_(d,.06))
@s('hit_player',3,-13.5)
def _(v): # must read instantly: hull boom + bent plate + rattling cabin
    d=.5; p=[1,.92,1.07][(v-1)%3]
    x=mix(1.1*thump(210*p,46*p,d,.1,.02,3.2),.6*metal(233*p,d,12,v+90,.12,1,.6),.6*burst(d,.012,700,5000,v+1),at(.2*debris(.4,8,900,3000,v,.02,.0,.07),.03),.35*saw(92*p,d)*exp_(d,.05)); return verb(os_sat(x,1.5),'small',.25)
# ================= explosions =================
def boom(d,f,size,v,dirt=1.,crack=1.,deb=20):
    t=T(d); x=mix(1.15*thump(f*5,f,d,.11*size,.03*size**.5,3.6),1.05*gas(d,9500,240/size**.5,.12*size,v+100),crack*.8*burst(d,.012,900,8000,v+101),.55*at(gas(d*.8,2600,200,.16*size,v+102),.035*size),.7*rumble(d,.28*size,v+103,100+60/size),dirt*.22*debris(d,deb,350,3800,v+104,.03,.03,.16*size))
    return os_sat(x,1.6)
@s('explode_s',3,-15.5)
def _(v): return verb(boom(.62,[66,72,61][(v-1)%3],.6,v*7,1,.9,10),'deck',.2)
@s('explode_m',3,-13)
def _(v): return verb(boom(1.15,[47,51,44][(v-1)%3],1.1,v*13),'hall',.24)
@s('explode_l',2,-11,48)
def _(v): d=2.2; x=boom(d,[36,33][(v-1)%2],2.1,v*17,1.2,1.,46); y=at(boom(1.4,52,1.,v*19,.6,.6)*.55,.13,d); m=.25*metal(74,d,16,v+5,.9,1,.6); return verb(mix(x,y,m),'big',.3)
@s('explode_boss',1,-9.5,56)
def _(v): # structure fails in stages, then the breath goes out of the room
    d=5.2; r=rng(3); xs=[at(boom(1.3,r.uniform(45,70),1.,i*31,.8,.8)*(.35+.09*i),q,d) for i,q in enumerate((0,.22,.39,.52,.62,.7))]
    main=at(boom(4.2,28,3.6,77,1.3,1.2,80)*1.35,.86,d); groan=at(.55*bowed(np.linspace(62,31,n_(3.2)),3.2,.22,.7,4,.6)*seg([(0,0),(.3,1),(2.2,.6),(3.2,0)],3.2),1.2,d); bell=at(.3*metal(55,3.6,18,8,1.8,1,.7),.86,d)
    return verb(limit(os_sat(mix(*xs,main,groan,bell)*.8,1.5),-1),'big',.4)
@s('implode',1,-13,48)
def _(v):
    d=1.1; t=T(d); u=np.clip(t/.62,0,1); suck=svf(pink(d,4)*3,200+5200*u**3,1.6,'bp')*u**2.6*(t<.62)*2.2; tone=np.sin(TAU*phase(60*2**(u*3),len(t)))*u**2*(t<.62)*.5
    return verb(mix(suck,tone,at(os_sat(mix(thump(120,30,.48,.2,.03,3.5),.6*burst(.48,.01,900,6000,3)),1.5),.62)),'hall',.25)
@s('shatter',1,-15.5)
def _(v): d=.9; return verb(mix(.6*burst(d,.012,2500,12000,1),.55*thump(330,95,d,.05,.014,2),.55*debris(d,60,1900,8500,3,.035,.0,.11),.3*modal([2093,2794,3951,5274],[.1,.12,.08,.05],[.6,.5,.4,.2],d)),'small',.2)
@s('ignite_dust',1,-14.5)
def _(v): # whoomph
    d=1.3; t=T(d); e=np.minimum(1,t/.09)**2*np.exp(-np.maximum(0,t-.09)/.28); return mix(svf(pink(d,8)*3,250+3200*np.exp(-((t-.12)/.16)**2),1.,'lp')*e*1.6,.9*np.sin(TAU*phase(38+42*np.exp(-((t-.1)/.1)**2),len(t)))*e,.12*debris(d,30,800,4000,2,.01,.15,.3))
# ================= flight & hook =================
@s('kick',2,-16)
def _(v): # thruster slam
    d=.42; t=T(d); return mix(thump(170,50,d,.07,.02,2.6),1.1*svf(pink(d,v+3)*3,500+5500*np.exp(-t/.06),1.3,'lp')*exp_(d,.1,.004),.3*click(v,1800),.18*np.sin(TAU*phase(300+700*np.exp(-t/.05),len(t)))*exp_(d,.08))
@s('hook_fire',1,-15.5)
def _(v): # spring clack, then line whipping off the drum
    d=.5; t=T(d); zip_=svf(white(d,3),900+4200*np.exp(-t/.16),3.,'bp')*np.exp(-t/.14)*(.6+.4*np.sign(np.sin(TAU*phase(120-60*t/d,len(t)))))*2
    return mix(thump(270,85,d,.045,.012,2.6),.45*metal(760,d,10,4,.05,1,.8),.45*click(4,2600),at(zip_*.7,.012))
@s('hook_bite',1,-12.5)
def _(v): # THE satisfying one: clamp, plate, taut cable note (D)
    d=.75; x=mix(1.1*thump(240,58,d,.085,.014,3.4),.75*metal(392,d,13,12,.12,.9,.9),.55*burst(d,.006,1500,8000,2),at(.7*metal(910,.3,8,5,.035)+.4*thump(180,90,.3,.03,.01),.052),at(.6*pluck(73.4,.7,.5,.75,.1,3),.03)); return verb(os_sat(x,1.35),'deck',.2)
@s('hook_miss',1,-20)
def _(v): d=.4; t=T(d); return mix(.5*metal(1480,d,7,8,.06,1,.6)*.6,.8*svf(white(d,2),2600-1600*t/d,2.5,'bp')*np.exp(-t/.1),.3*thump(200,120,d,.02))
@s('reel_loop',1,-21,44,1.6)
def _(v): # ratchet drum + motor
    D=1.6; o=np.zeros(n_(D)); r=rng(4); N=32
    for i in range(N):
        c=metal(1650*r.uniform(.96,1.04),.05,7,i%4,.012,1,.8)+.5*click(i,2500,d=.05)+.5*thump(320,190,.05,.012); k=int(i*len(o)/N); idx=(k+np.arange(len(c)))%len(o); o[idx]+=c*(1 if i%4 else 1.25)
    t=T(D); m=sum(a*np.sin(TAU*cyc(f,D)*t+p) for f,a,p in((74,.5,0),(148,.35,1),(222,.25,2),(371,.12,.4),(592,.08,3)))
    return .5*o+.42*m*(1+.2*np.sin(TAU*20*t))+.12*lnoise(lambda d,q:bp(white(d,q),700,3500,1),D,5)
@s('cable_twang',1,-17)
def _(v): d=1.3; t=T(d); p=pluck(98,d,.9,.95,.07,2,.3)+.6*pluck(98.9,d,.7,.8,.12,3,.4); return verb(mix(.7*p,.22*np.sin(TAU*phase(1900*np.exp(-t/.05)+300,len(t)))*np.exp(-t/.06),.4*thump(200,98,d,.05)),'deck',.25)
@s('cable_snap',1,-13)
def _(v): # whip crack + singing recoil
    d=.95; t=T(d); return verb(mix(1.*burst(d,.005,1800,14000,3),.8*thump(520,70,d,.05,.012,3),at(.6*pluck(196,.8,.5,1,.05,5,.5),.01),at(.5*svf(white(.6,3),5000*np.exp(-T(.6)/.1)+500,4,'bp')*np.exp(-T(.6)/.13),.03),at(.3*burst(.2,.01,900,5000,8),.21)),'hall',.25)
@s('tear_strain_loop',1,-18,48,2.)
def _(v): # plates groaning
    D=2.; n=n_(D); w=smoothloop(n,5,3); f=np.concatenate([82*(1+.09*w)]*2); a=bowed(f,2*D,.2,.75,2,.45)[n:]; b=bowed(np.concatenate([139*(1-.07*w)]*2),2*D,.17,.8,5,.5)[n:]
    a2=bowed(np.concatenate([82*(1+.09*w)]*2),2*D,.2,.75,2,.45)
    x=.7*a+.45*b; xf=n_(.15); q=np.linspace(0,1,xf); prev=(.7*a2)[n-xf:n]; x[-xf:]=x[-xf:]*np.sqrt(1-q)+ (.7*a2[n-xf:n]+0)*np.sqrt(q)
    cr=np.zeros(n); r=rng(6)
    for i in range(26): 
        c=metal(r.uniform(500,1500),.06,6,i,.02)*r.uniform(.1,.5); cr[(int(r.random()*n)+np.arange(len(c)))%n]+=c
    x=svf(np.tile(x,2),1900+900*np.tile(w,2),1.1,'lp')[n:]; return x*(1+.25*np.sin(TAU*cyc(23,D)*T(D)))+cr
@s('tear_off',1,-12.5)
def _(v):
    d=1.1; t=T(d); sc=bowed(np.linspace(210,70,n_(.42)),.42,.25,.8,3,.3)*seg([(0,.2),(.25,1),(.42,0)],.42)
    return verb(os_sat(mix(.7*sc,at(mix(1.1*thump(230,48,.75,.11,.02,3.2),.8*metal(187,.75,14,4,.16,1,.9),.7*burst(.75,.014,900,7000,3),.35*debris(.75,24,700,4500,5,.03,.02,.14)),.24)),1.4),'deck',.22)
@s('graft',1,-15)
def _(v): # three bolts and a weld: ka-chunk-chunk-FZZT, up a fifth each: 'mine now'
    d=.95; return verb(mix(*[at(mix(.9*thump(210,80,.3,.04,.012,2.6),.5*metal(f,.3,9,6,.05,.7,.8),.3*click(i,2600)),q) for i,(q,f) in enumerate(((0,440),(.12,554),(.24,740)))],at(.6*arcnoise(.3,4,140)*exp_(.3,.1),.36),at(.35*modal([740,1110,1480],[.25,.2,.12],[1,.6,.4],.55),.36)),'small',.25)
def ventx(d,f,w,seed):
    t=T(d); return mix(1.1*thump(200,45,d,.1,.025,2.8),1.3*svf(pink(d,seed)*3,700+f*np.exp(-t/w),1.1,'lp')*(1-np.exp(-t/.004))*np.exp(-t/(w*1.25)),.35*svf(white(d,seed+1),f*.7*np.exp(-t/(w*2))+900,3,'bp')*np.exp(-t/w))
@s('vent',1,-14)
def _(v): return verb(ventx(.9,6000,.16,3),'deck',.18)
@s('vent_white',1,-10.5,52)
def _(v): # skill shot reward: huge gas slam with a D major chord ringing inside the steam
    d=1.9; t=T(d); ch=modal([293.7,440,587.3,740,880,1174.7],[.7,.6,.55,.45,.35,.25],[.7,.6,.6,.45,.35,.25],d,2)*(1-np.exp(-t/.006)); return verb(os_sat(mix(1.2*ventx(d,9500,.24,5),.9*thump(330,36,d,.2,.03,3.6),.45*ch,.5*burst(d,.008,2500,12000,4)),1.35),'hall',.3)
@s('overheat',1,-15)
def _(v): # seize: descending clank-clank + choking hiss
    d=1.2; t=T(d); f=np.interp(t,[0,.5,1.2],[330,196,82]); return mix(.5*svf(pulse(f,d,.35),1100,1.5,'lp')*np.exp(-t/.5)*(.5+.5*np.sign(np.sin(TAU*phase(22-12*t,len(t))))),*[at(mix(.8*thump(190,70,.3,.05,.015,2.6),.5*metal(311,.3,9,i,.07)),q)*(.9-.15*i) for i,q in enumerate((0,.13,.3,.56))],.35*bp(white(d,3),1500,7000,1)*np.exp(-t/.4))
@s('heat_hum_loop',1,-24,40,2.4)
def _(v): D=2.4; t=T(D); o=sum(a*np.sin(TAU*cyc(f,D)*t+i) for i,(f,a) in enumerate([(110,.7),(165.4,.5),(220.8,.45),(331,.25),(441,.16)])); return os_sat(o*(1+.3*np.sin(TAU*cyc(5,D)*t)),1.4)*.5+.5*lnoise(lambda d,q:bp(pink(d,q),900,3600,1),D,2)*(1+.3*np.sin(TAU*cyc(5,D)*t))
@s('engine_loop',1,-24,44,2.4)
def _(v): # old two-stroke soul under a reactor: dense partials of 48 Hz, uneven firing
    D=2.4; t=T(D); f=cyc(48.3,D); o=np.zeros(len(t)); r=rng(3)
    for k in range(1,26): o+=np.sin(TAU*f*k*t+r.uniform(0,6))*[1,.8,.95,.5,.6,.32][(k-1)%6]/k**.85
    half=sum(a*np.sin(TAU*cyc(f*q,D)*t+q) for q,a in((.5,.35),(1.5,.4),(2.5,.25)))
    n=lnoise(lambda d,q:bp(pink(d,q)*2,180,1500,1),D,6)*(1+.5*np.sin(TAU*f*t)); x=o*.45+half+n*.35; return lp(np.tile(os_sat(x*.7,1.5),2),1800,1)[len(t):]
# ================= pickups & abilities =================
@s('pickup_scrap',3,-21)
def _(v): f=[1318.5,1480,1760][(v-1)%3]; d=.22; return mix(.6*modal([f,f*1.503,f*2.76],[.06,.05,.025],[.8,.4,.35],d),.35*metal(900,d,6,v,.02),.3*thump(400,220,d,.02))
@s('pickup_core',1,-17)
def _(v): return verb(mix(.5*thump(180,75,.5,.07),*[at(.45*modal([f,f*2.01,f*3.02],[.35,.18,.1],[1,.35,.15],.8,i),.07*i) for i,f in enumerate((293.7,440,587.3,740))]),'small',.3)
@s('pickup_recorder',1,-18,48)
def _(v): # tape spools up, somebody breathes in, two notes of the tune (D' A)
    d=2.; t=T(d); tp=bp(white(d,3),700,4500,1)*.10*np.exp(-t/.8); wh=np.sin(TAU*phase(np.interp(t,[0,.35],[90,420]),len(t)))*np.exp(-t/.25)*.2
    br=svf(white(.6,5),1300,2,'bp')*np.sin(np.pi*T(.6)/.6)**2*.35; n1=mbox(440,1.4)*.5; n2=mbox(587.3,1.4)*.6
    return verb(wow(mix(.5*metal(620,.4,8,3,.05),.4*thump(200,90,.3,.04),tp,wh,at(br,.25),at(n1,.62),at(n2,.9)),1.2,1.4,.12,8,2),'hall',.3)
def mbox(f,d,det=.0): # detuned music-box tine
    return modal([f,f*(1.004+det),f*2.76,f*5.4,f*8.9],[.55,.5,.13,.05,.02],[.7,.35,.22,.12,.06],d,int(f),click=.05)
@s('heal',1,-19)
def _(v): d=1.; return verb(mix(*[at(.4*modal([f,f*2],[.4,.2],[1,.3],.8,i)*np.minimum(1,T(.8)/.02),.08*i) for i,f in enumerate((440,554.4,659.3,880))],.2*svf(white(d,1),1500+2500*T(d),2,'bp')*np.sin(np.pi*T(d)/d)**2),'deck',.3)
@s('bollard',1,-13.5)
def _(v): # a mooring post slammed into nothing
    d=1.1; return verb(mix(1.2*thump(180,40,d,.16,.018,3.6),.7*metal(131,d,14,9,.3,.8,.7),.5*burst(d,.01,600,4500,3),at(.4*thump(110,60,.5,.09),.09)),'hall',.25)
@s('polarity',1,-15)
def _(v): d=.85; t=T(d); f=np.interp(t,[0,.3,.36,.85],[70,420,420,95]); x=np.sin(TAU*phase(f,len(t))+2.2*np.sin(TAU*phase(f*.5,len(t)))); return verb(mix(os_sat(x*seg([(0,.0),(.03,.7),(.3,1),(.34,.1),(.38,1),(.85,0)],d),1.6)*.7,at(.8*thump(230,55,.4,.08),.33),.25*svf(white(d,3),f*6,3,'bp')),'deck',.2)
@s('cryo',1,-15.5)
def _(v): d=1.1; t=T(d); return verb(mix(.9*svf(white(d,3),1200+7000*np.exp(-t/.12),1.2,'bp')*np.exp(-t/.22),.5*debris(d,50,3000,9500,4,.03,.03,.25),.35*modal([1174.7,1760,2637,3520],[.35,.3,.2,.12],[.6,.5,.35,.2],d),.7*thump(200,65,d,.07)),'hall',.22)
@s('flare',1,-15)
def _(v): d=1.3; t=T(d); return mix(.9*thump(240,75,d,.06,.02,2.4),.5*burst(d,.012,1000,7000,2),1.*bp(pink(d,3)*3,900,7500,1)*(1-np.exp(-t/.02))*np.exp(-t/.38)*(1+.5*smoothrand(d,45,3)[:len(t)]),.1*np.sin(TAU*phase(880+660*np.exp(-t/.4),len(t)))*np.exp(-t/.4))
@s('sinkhole',1,-13,48)
def _(v): d=1.9; t=T(d); f=30+120*np.exp(-t/.5); x=np.sin(TAU*phase(f,len(t))+3*np.exp(-t/.6)*np.sin(TAU*phase(f*1.5,len(t)))); return verb(mix(os_sat(x*np.minimum(1,t/.05)*np.exp(-np.maximum(0,t-.4)/.6),2)*.9,.9*svf(pink(d,2)*3,120+2600*np.exp(-t/.4),3,'bp')*(.5+.5*np.sin(TAU*phase(4+14*t,len(t))))*np.exp(-t/.8)),'big',.25)
@s('echo',1,-18)
def _(v): x=mix(*[at(mix(.6*modal([587.3*q,880*q],[.12,.09],[1,.5],.4),.4*svf(white(.4,2),2200,3,'bp')*exp_(.4,.05))*g,p) for p,g,q in((0,.35,.5),(.11,.6,.75),(.22,1,1))]); return verb(chorus(x,8,1.5,2,.5).mean(1),'hall',.35)
@s('overclock',1,-14)
def _(v): d=1.1; t=T(d); f=73.4*2**(2*np.clip(t/.35,0,1)**.7); x=svf(saw(f,d)*.5+saw(f*1.006,d,.3)*.5+pulse(f*1.5,d,.4)*.35,500+6500*np.clip(t/.35,0,1)**2*np.exp(-np.maximum(0,t-.35)/.25),2.4,'lp'); return verb(mix(x*np.minimum(1,t/.02)*np.exp(-np.maximum(0,t-.35)/.25)*.8,at(.9*thump(280,55,.7,.12,.02,3),.33)),'deck',.22)
@s('mine_arm',1,-20)
def _(v): return mix(.6*metal(820,.2,8,3,.03),.4*thump(260,130,.2,.03),*[at(.35*lp(pulse(f,.07,.5),3000)*exp_(.07,.04),q) for q,f in((.14,880),(.25,880),(.36,1318.5))])
# ================= alerts =================
def brass(f,d,v=0,bright=1.,a=.06):
    n=n_(d); t=np.arange(n)/SR; o=0
    for i,c in enumerate((-.06,.0,.07)): o=o+saw(np.asarray(f)*2**(c/12)*(1+.004*np.sin(TAU*4.8*t+i)*np.minimum(1,t/.6)),d,i*.31+v*.1)
    e=np.minimum(1,t/a)*np.minimum(1,(d-t)/.12); return svf(o/3,250+2600*bright*e**1.6*(1-.25*t/d),1.1,'lp')*e
@s('enemy_alert',1,-18)
def _(v): # bosun's whistle through a dead speaker
    d=.5; t=T(d); f=np.interp(t,[0,.12,.16,.5],[1175,1175,1568,1540]); x=(np.sin(TAU*phase(f,len(t)))+.3*np.sin(TAU*2*phase(f,len(t))))*seg([(0,0),(.01,1),(.12,.8),(.135,.15),(.16,1),(.42,.7),(.5,0)],d); return verb(bp(os_sat(x*(1+.3*np.sin(TAU*47*t)),2.5),600,4200,1)*.6,'deck',.25)
@s('herald_horn',1,-13,52)
def _(v): d=2.6; return verb(mix(.7*brass(np.where(T(d)<.55,73.4,110),d,1,.9,.05),.5*brass(np.where(T(d)<.55,146.8,220),d,2,.7,.05),.3*rumble(d,1,3)),'big',.45)
@s('boss_horn',1,-10.5,56)
def _(v): # D - Eb - low A. The shift siren of a dead shipyard
    d=4.4; t=T(d); f=np.interp(t,[0,1.35,1.5,2.6,2.8,4.4],[73.4,73.4,77.8,77.8,55,54]); return verb(os_sat(mix(.8*brass(f,d,0,1.2,.12),.55*brass(f*2,d,3,.9,.16),.45*brass(f*1.498,d,5,.5,.3),.5*np.sin(TAU*phase(f/2,len(t)))*np.minimum(1,(d-t)/.4),.12*metal(147,d,14,3,1.4)),1.5),'big',.5)
@s('stun',1,-17)
def _(v): d=.7; t=T(d); return mix(.6*arcnoise(d,8,70)*np.exp(-t/.2),.5*np.sin(TAU*phase(900*np.exp(-t/.12)+140,len(t))+2*np.sin(TAU*61*t))*np.exp(-t/.2),.6*thump(260,80,d,.05))
@s('hail_success',1,-15.5,48)
def _(v): # the line opens: static clears into the tune's first interval, accordion-warm
    d=2.; t=T(d); n=bp(white(d,3),600,4000,1)*np.exp(-t/.16)*.6; c=sum(at(reed(f,1.6-.0*i,.7,i)*adsr(1.6-.0*i,.05,.4,.7,.7)*.22,q,d) for i,(f,q) in enumerate(((220,.1),(293.7,.1),(440,.28),(587.3,.46),(740,.46)))); return verb(mix(n,c,at(.4*mbox(1174.7,1.4),.46)),'hall',.35)
@s('hail_loop',1,-22,44,3.2)
def _(v): # carrier tone searching: two reeds beating, tape hiss, soft morse-ish pulse
    D=3.2; t=T(D); o=np.zeros(len(t))
    for f,a in((220,.5),(220+1/D*4,.5),(330,.25),(440,.15)): o+=a*(np.sin(TAU*cyc(f,D)*t)+.3*np.sin(TAU*2*cyc(f,D)*t))
    p=np.zeros(len(t))
    for q in(0,.2,.4,.8,1.6,1.8,2.4): k=n_(q); b=np.sin(TAU*1174.7*T(.09))*np.sin(np.pi*T(.09)/.09); p[k:k+len(b)]+=b
    return o*.3*(1+.3*np.sin(TAU*t/D*2))+.16*lp(p,2500,1)+.12*lnoise(lambda d,q:bp(white(d,q),700,4200,1),D,4)
@s('reel_out_pod',1,-13,48)
def _(v): # you died; the lifeline takes up: bang, slack, then a long hauling ratchet
    d=2.6; r=rng(2); xs=[boom(1.,58,.9,5)*.8]; q=.55; g=.10
    while q<2.4: xs.append(at(mix(.35*metal(1300*r.uniform(.95,1.05),.08,7,3,.02),.4*thump(260,120,.08,.02)),q)); q+=g; g=max(.045,g*.95)
    t=T(1.95); xs.append(at(svf(saw(np.interp(t,[0,1.95],[48,130]),1.95),700,1.2,'lp')*.35*np.minimum(1,t/.2)*np.minimum(1,(1.95-t)/.2),.55)); xs.append(at(.6*pluck(73.4,1.2,1.,.8,.1,2),.5)); return verb(mix(*xs),'deck',.25)
@s('revive',1,-14.5,48)
def _(v): d=1.8; t=T(d); return verb(mix(.9*thump(170,50,d,.12,.02,2.6),at(.8*thump(170,55,1,.1,.02,2.6),.2),*[at(.3*reed(f,1.3,.8,i)*adsr(1.3,.04,.3,.7,.6),.3+.09*i) for i,f in enumerate((146.8,220,293.7,370,440))],at(.4*mbox(880,1.2),.66)),'hall',.3)
@s('objective_ping',1,-19)
def _(v): return verb(mix(*[at(.5*modal([f,f*2.0,f*3.01,f*4.2],[.3,.16,.08,.05],[1,.4,.2,.1],.8,i,click=.1),.11*i) for i,f in enumerate((587.3,880))]),'deck',.3)
@s('objective_done',1,-16.5)
def _(v): return verb(mix(*[at(.42*mbox(f,1.3),q) for f,q in((587.3,0),(740,.1),(880,.2),(1174.7,.32))],at(.4*modal([293.7,440,587.3],[.5,.4,.3],[1,.8,.6],1.2)+.6*thump(180,73.4,1.2,.15),.32)),'deck',.3)
def tune(notes,v=.3): 
    return mix(*[at(mix(v*reed(midi(m),d,.8,i,vib=.004)*adsr(d,.035,.3,.75,.12),v*.6*reed(midi(m-12),d,.5,i+9)*adsr(d,.05,.3,.7,.12)),q) for i,(m,q,d) in enumerate(notes)])
@s('sortie_win',1,-14,56)
def _(v): # last phrase of the tune, bells and accordion, home to D
    n=[(69,0,.42),(74,.36,.42),(76,.72,.24),(78,.9,.62),(76,1.44,.3),(74,1.8,2.1)]; b=mix(*[at(.3*mbox(midi(m+12),1.8),q) for m,q,_ in n])
    ch=mix(*[at(.16*reed(midi(m),2.1,.6,m)*adsr(2.1,.06,.4,.75,1.),1.8) for m in(50,57,62,66,69)],*[at(.16*reed(midi(m),1.,.5,m)*adsr(1.,.06,.4,.75,.2),.9) for m in(45,57,61,64)]); return verb(mix(tune(n,.26),b,ch,at(.9*thump(150,73.4/2,1.6,.3),1.8),.6*thump(150,55,.8,.15)),'hall',.35)
@s('sortie_lose',1,-16,52)
def _(v): # same phrase, minor, drooping, bellows running out
    n=[(69,0,.55),(70,.5,.55),(69,1.0,.55),(65,1.5,.6),(62,2.05,1.9)]; x=tune(n,.3); x=mix(x,*[at(.13*reed(midi(m),1.9,.4,m)*adsr(1.9,.1,.4,.7,1.2),2.05) for m in(38,45,50,53)]); k=np.arange(len(x)); return verb(warp(x,k*(1-.018*(k/len(k))**3)-60),'hall',.4)
@s('radio_open',1,-24,32)
def _(v): d=.16; return bp(mix(.6*click(2,2200),.5*bp(white(d,3),700,3500,1)*exp_(d,.045),at(.4*np.sin(TAU*1250*T(.05))*exp_(.05,.02),.03)),350,4200,1)
@s('radio_close',1,-24,32)
def _(v): d=.2; return bp(mix(.8*bp(white(d,5),700,3500,1)*seg([(0,.6),(.09,1),(.1,0),(.2,0)],d),at(.6*click(4,1800),.1)),350,4200,1)
# ================= UI: a workshop bench, not a computer =================
@s('ui_move',1,-28,40)
def _(v): d=.06; return mix(.5*modal([1050,1720],[.008,.005],[1,.5],d),.3*burst(d,.002,1500,6000,1))
@s('ui_ok',1,-22,40)
def _(v): d=.2; return mix(.6*thump(330,165,d,.025,.008,1.6),.4*modal([587.3,1174.7,1762],[.06,.04,.02],[1,.5,.2],d),.35*click(1,2200))
@s('ui_back',1,-24,40)
def _(v): d=.16; return mix(.6*thump(240,120,d,.025,.01,1.5),.35*modal([440,880],[.04,.02],[1,.4],d),.25*click(2,1500))
@s('ui_error',1,-20,40)
def _(v): x=mix(*[at(lp(pulse(f,.12,.4),1400)*exp_(.12,.05,.003)*.6,q) for q,f in((0,155.6),(.1,146.8))]); return mix(x,.4*thump(160,80,.2,.03))
@s('ui_place',1,-18.5,44)
def _(v): d=.3; return verb(mix(.9*thump(230,78,d,.04,.01,2.6),.5*metal(640,d,10,5,.045,.8,.7),.4*click(3,2400),at(.35*metal(980,.1,6,2,.02),.045)),'small',.25)
@s('ui_rotate',1,-23,40)
def _(v): return mix(*[at(.5*metal(1400+150*i,.05,6,i,.01)+.3*click(i,2600,d=.05),.028*i) for i in range(4)])
@s('ui_buy',1,-18,44)
def _(v): return verb(mix(.5*metal(880,.3,8,3,.05),.6*thump(220,90,.3,.04),*[at(.35*modal([f,f*2.7,f*4.4],[.12,.05,.03],[1,.4,.2],.4,i),q) for i,(f,q) in enumerate(((1480,.07),(1976,.14)))],at(.25*debris(.3,10,2500,6500,2,.02,0,.06),.1)),'small',.25)
@s('ui_timer_done',1,-17,44)
def _(v): # egg-timer / ship's bell pair
    return verb(mix(*[at(.5*modal([1046.5,2093*1.01,2810,4190],[.5,.3,.16,.08],[1,.5,.35,.2],1.2,3,click=.3),q) for q in(0,.17)]),'small',.3)
@s('page',1,-24,40)
def _(v): d=.38; t=T(d); return svf(white(d,3),1600+3400*np.sin(np.pi*t/d)**2,1.1,'bp')*(np.sin(np.pi*t/d)**1.5)*(1+.8*smoothrand(d,70,2)[:len(t)])*1.2
@s('typewriter',1,-22,40)
def _(v): d=.12; return mix(.6*metal(1700,d,9,3,.014,1,.9),.6*thump(300,150,d,.012,.004),.5*burst(d,.003,1500,8000,2),at(.2*metal(2600,.06,5,2,.01),.03))
@s('stamp',1,-16.5,44)
def _(v): d=.4; return verb(mix(1.1*thump(170,62,d,.055,.012,2.8),.6*burst(d,.014,250,1800,3),.25*metal(520,d,8,2,.04),.3*click(1,1600)),'small',.3)
@s('footstep_metal',4,-25,40)
def _(v): d=.2; p=[1,.93,1.08,.98][(v-1)%4]; r=rng(v); return verb(mix(.7*thump(150*p,85*p,d,.03,.01,1.6),.35*metal(290*p,d,10,v+3,.045,1,.5),.3*burst(d,.012,250,1500,v),at(.2*burst(.05,.008,900,3000,v+9),.03+.02*r.random())),'deck',.25)
@s('door',1,-17.5,44)
def _(v): d=1.; t=T(.6); return verb(mix(.6*metal(230,.3,9,2,.06),.6*thump(180,70,.3,.05),at(.7*bp(pink(.6,4)*3,300,3000,1)*np.sin(np.pi*t/.6)**.7+.12*bowed(np.linspace(120,170,len(t)),.6,.15,.8,2,.5),.08),at(mix(1.*thump(160,55,.35,.07,.015,2.6),.5*metal(190,.35,11,7,.08)),.66)),'deck',.3)
@s('oven_ding',1,-18,44)
def _(v): return verb(mix(.55*modal([1396.9,2794*1.008,3920,5480],[.8,.45,.2,.1],[1,.45,.3,.15],1.5,2,click=.4),.3*thump(200,110,.2,.03)),'small',.3)
@s('furnace_loop',1,-24,48,5.)
def _(v):
    D=5.; n=n_(D); w=smoothloop(n,30,4); w2=smoothloop(n,9,5); a=lnoise(lambda d,q:lp(brown(d,q)*3,260,1),D,2)*(1+.4*w); b=lnoise(lambda d,q:bp(pink(d,q)*2,300,1600,1),D,3)*(.35+.25*w2); c=np.zeros(n); r=rng(5)
    for i in range(38): x=burst(.03,.002+.004*r.random(),900,5500,i)*r.uniform(.05,.6)**1.5; c[(int(r.random()*n)+np.arange(len(x)))%n]+=x
    t=T(D); return a+b+c*.8+.12*np.sin(TAU*cyc(55,D)*t)
@s('quench',1,-15.5,48)
def _(v): d=1.9; t=T(d); return mix(1.1*bp(white(d,3),1200,9000,1)*(1-np.exp(-t/.015))*(.8*np.exp(-t/.3)+.3*np.exp(-t/.9))*(1+.5*smoothrand(d,60,2)[:len(t)]),.7*thump(140,60,d,.08),.5*bubbles(d,60,250,1100,4)*np.exp(-t/.7),.12*metal(420,d,9,3,.5))
def bubbles(d,n,lo,hi,seed,up=.5):
    r=rng(seed); o=np.zeros(n_(d))
    for i in range(n):
        f=np.exp(r.uniform(np.log(lo),np.log(hi))); L=r.uniform(.03,.09); t=T(L); k=int(r.random()*(len(o)-len(t)-1))
        if k<0: continue
        o[k:k+len(t)]+=np.sin(TAU*np.cumsum(f*(1+up*t/L))/SR)*np.sin(np.pi*t/L)*np.exp(-t/L*2)*r.uniform(.2,1)
    return o
@s('press_clank',1,-13.5,48)
def _(v): d=1.; return verb(mix(1.2*thump(150,44,d,.12,.014,3.4),.8*metal(166,d,15,3,.18,.9,.8),.5*burst(d,.008,800,6000,2),at(.5*gas(.5,4500,900,.12,4),.12)),'deck',.35)
@s('gasket_purr_loop',1,-23,44,3.)
def _(v): # wet, contented limpet: 24 Hz flutter through a vowel, breathing in and out
    D=3.; n=n_(D); t=T(D); br=.5-.5*np.cos(TAU*t/D*2); f=cyc(24,D); g=np.maximum(0,np.sin(TAU*f*t+.8*np.sin(TAU*t/D*2)))**6
    x=g*(pink(1,1)[0]+1); x=x-x.mean(); y=np.tile(x*(.55+.45*br),2); F=np.tile(430+140*br,2); y=svf(y,F,4,'bp')+.5*svf(y,F*2.4,5,'bp')+.6*lp(y,190,2); return y[n:]+.06*lnoise(lambda d,q:bp(white(d,q),500,2200,1),D,3)*br
@s('gasket_chirp',3,-20,44)
def _(v): # squeaky rubber question
    d=.34; t=T(d); c=[[(0,520),(.1,900),(.18,760),(.34,1250)],[(0,900),(.08,620),(.34,1050)],[(0,640),(.06,980),(.12,700),(.2,1100),(.34,820)]][(v-1)%3]
    f=seg(c,d); x=np.sin(TAU*phase(f,len(t))+.9*np.sin(TAU*phase(f*2,len(t)))); return verb(svf(x*seg([(0,0),(.02,1),(.22,.8),(.34,0)],d)*(1+.4*np.sin(TAU*34*t)),f*1.8,1.4,'lp')*.7,'small',.2)
# ================= the Deep =================
@s('fish_drop_loop',1,-24,48,4.)
def _(v): D=4.; n=n_(D); w=smoothloop(n,6,3); t=T(D); a=lnoise(lambda d,q:lp(brown(d,q)*3,320,1),D,4); b=lnoise(lambda d,q:bubbles(d,70,300,1500,q),D,5,.1); h=sum(.12*np.sin(TAU*cyc(f,D)*t+f)*(1+.5*np.sin(TAU*t/D*k)) for f,k in((73.4,1),(110,2),(164.8,3))); return a*(1+.4*w)+b*.35+h
@s('fish_bite',3,-16.5)
def _(v): d=.45; p=[1,1.12,.9][(v-1)%3]; return verb(mix(.9*thump(320*p,90*p,d,.05,.015,2.2),.5*pluck(220*p,d,.3,.8,.1,v),.4*bubbles(d,14,500,1800,v),at(.5*thump(280*p,110*p,.2,.03),.09)),'small',.2)
@s('fish_rare',1,-15.5,48)
def _(v): return verb(mix(.5*thump(200,60,1.,.15),*[at(.33*modal([f,f*1.005,f*2.99],[.7,.6,.15],[1,.6,.2],1.6,i)*np.minimum(1,T(1.6)/.01),.1*i) for i,f in enumerate((440,659.3,830.6,987.8,1318.5))],.3*bubbles(1.2,40,600,2600,3)),'hall',.4)
@s('fish_line_snap',1,-15.5)
def _(v): d=.7; return verb(mix(.9*burst(d,.004,1500,10000,1),.7*pluck(330,d,.35,1,.06,2,.4),.5*thump(420,110,d,.03),at(.4*bubbles(.5,18,300,900,2),.08)),'deck',.25)
@s('fish_reel_loop',1,-23,44,1.6)
def _(v):
    D=1.6; o=np.zeros(n_(D)); r=rng(4); N=24
    for i in range(N): c=modal([1900*r.uniform(.97,1.03),3100],[.006,.004],[1,.5],.04,i,click=.4); o[(int(i*len(o)/N)+np.arange(len(c)))%len(o)]+=c
    t=T(D); return .6*o+.25*sum(np.sin(TAU*cyc(f,D)*t)*a for f,a in((130,.6),(262,.4),(393,.2)))+.3*lnoise(lambda d,q:bubbles(d,24,400,1300,q),D,3,.1)
@s('splash',1,-16)
def _(v): d=1.1; t=T(d); return mix(.9*svf(white(d,2),900+4500*np.exp(-t/.12),.8,'bp')*(1-np.exp(-t/.008))*np.exp(-t/.2),.8*thump(210,70,d,.06),.6*bubbles(d,50,300,1700,3)*np.exp(-t/.4))
# ================= weather & places =================
@s('thunder',2,-13,48)
def _(v): # lightning in gas: tearing crack, rolling body
    d=4.; r=rng(v+5); t=T(d); x=.8*burst(d,.03,700,9000,v,.001)*(1+np.sign(smoothrand(d,300,v)[:len(t)])); env=np.zeros(len(t))
    for i in range(9): q=r.exponential(.55); env+=np.where(t>q,np.exp(-(t-q)/r.uniform(.15,.7)),0)*r.uniform(.3,1)*np.exp(-q*.6)
    k=np.ones(n_(.012))/n_(.012); env=np.convolve(env,k)[:len(t)]; return verb(os_sat(mix(x*[1,.35][(v-1)%2],1.5*svf(brown(d,v+2)*3,140+900*np.exp(-t/.5),.8,'lp')*env,.5*thump(120,34,d,.35,.06)),1.4),'big',.35)
@s('storm_loop',1,-22,48,8.)
def _(v): D=8.; n=n_(D); w=smoothloop(n,7,3); w2=smoothloop(n,13,9); a=np.tile(lnoise(lambda d,q:pink(d,q)*2,D,2,1.),2); f=np.tile(480+300*w,2); x=svf(a,f,1.6,'bp')[n:]*(1+.5*w)+.35*svf(a,np.tile(1700+700*w2,2),6,'bp')[n:]*(.6+.5*w2); return x+1.1*lnoise(lambda d,q:lp(brown(d,q)*3,120,1),D,5,1.)*(1+.3*w2)
def place(o,x,k): o[(k+np.arange(len(x)))%len(o)]+=x
@s('base_ambience_loop',1,-27,48,12.)
def _(v): # pumps, pipes ticking, somebody working two decks down
    D=12.; n=n_(D); t=T(D); r=rng(9); h=sum(a*np.sin(TAU*cyc(f,D)*t+f)*(1+.25*np.sin(TAU*t/D*k+k)) for f,a,k in((49,.5,1),(98,.35,2),(147.2,.18,3),(196.3,.08,5),(293.6,.03,4))); a=lnoise(lambda d,q:lp(brown(d,q)*3,420,1),D,2,1.)*.5+.10*lnoise(lambda d,q:bp(pink(d,q)*2,900,2800,1),D,3,1.)*(1+.5*smoothloop(n,5,2)); o=np.zeros(n)
    for q in np.arange(0,12,1.5): place(o,.22*lp(thump(95,52,.4,.09,.03),400)+.05*bp(white(.4,int(q*9)),500,1600,1)*np.sin(np.pi*T(.4)/.4),n_(q)); place(o,.12*lp(thump(80,60,.3,.07,.03),300),n_(q+.42))
    for i in range(7): place(o,verb(metal(r.uniform(300,900),.3,8,i,.05),'deck',.8)*r.uniform(.02,.07),int(r.random()*n))
    for q,f in((3.1,392),(3.35,392),(7.9,440),(8.1,440),(8.3,440)): place(o,verb(lp(metal(f,.6,10,4,.2),1500),'hall',1.)*.035,n_(q))
    return h*.5+a+o
@s('space_ambience_loop',1,-28,48,12.)
def _(v): # dust hiss on the hull, a far reed chord, wreck creak
    D=12.; n=n_(D); t=T(D); w=smoothloop(n,4,8); a=np.tile(lnoise(lambda d,q:pink(d,q)*2,D,4,1.),2); x=svf(a,np.tile(700+350*w,2),.8,'lp')[n:]*.45*(1+.3*w); h=sum(a_*np.sin(TAU*cyc(f,D)*t+f)*(.6+.4*np.sin(TAU*t/D*k+f)) for f,a_,k in((73.4,.35,1),(110,.25,2),(146.9,.12,1),(220.3,.06,3),(329.6,.03,2),(440.3,.02,5))); o=np.zeros(n)
    for q,f in((2.2,70),(7.4,55),(10.1,88)): d=1.4; place(o,verb(lp(bowed(np.linspace(f,f*.9,n_(d)),d,.15,.8,int(f),.6),900)*np.sin(np.pi*T(d)/d)**2,'big',1.)*.05,n_(q))
    return x+h*.55+o
@s('choir_swell',1,-16,56)
def _(v): # D sus -> D, wordless
    d=5.; o=np.zeros(n_(d)); e=seg([(0,0),(1.9,1),(3.1,.85),(5,0)],d)**1.3; i=0
    for m,m2 in((50,50),(57,57),(62,62),(67,66),(69,69),(74,74)):
        for k in range(3): f=np.where(T(d)<2.2,midi(m),midi(m2)); f=lp(np.concatenate([np.full(2000,f[0]),f]),6,1)[2000:]; o+=sing(f,d,'o',i,v2='a')*(.9 if m<70 else .6); i+=1
    return verb(o*e*.3,'big',.6)
@s('bell_toll',1,-15,52)
def _(v): d=5.; f=146.8; return verb(mix(modal([f*.5,f,f*1.19,f*1.5,f*2,f*2.51,f*2.66,f*3.01,f*4.1,f*5.4],[2.8,1.9,1.4,1.1,1.2,.7,.6,.5,.35,.2],[.5,.9,.55,.35,.8,.3,.25,.25,.2,.12],d,3)*.5,.3*burst(d,.01,600,4000,2),.3*thump(200,73,d,.06)),'hall',.25)
# ---- master ----
P_GUN=[-22,-7,-5,-6.5,-8,-9,-11,-15,-22]; P_BOOM=[-9,-5,-6,-8,-9.5,-11,-13.5,-17,-24]; P_FOE=[-32,-15,-6,-4,-6,-10,-17,-27,-42]; P_AIR=[-14,-8,-8,-8,-8,-8,-10,-14,-21]
PROFILE={**{k:P_GUN for k in 'shot_rivet shot_auto shot_arc hit_hull hit_rock hook_fire hook_bite cable_snap ui_place stamp footstep_metal door reel_out_pod tear_off graft hit_player fish_bite mine_arm press_clank'.split()},
 **{k:P_BOOM for k in 'shot_scatter shot_rail shot_flak burst_flak shot_mortar mortar_land lance_go explode_s explode_m explode_l explode_boss implode bollard thunder'.split()},
 **{k:P_AIR for k in 'kick vent vent_white ignite_dust cryo shot_seeker flare splash quench sinkhole storm_loop'.split()},'shot_enemy':P_FOE}
_K=None
def kweight(x):
    x=eq(x,('hs',1500,4,.7)); return hp(x,55,2)
def loud(x,w=.2):
    k=kweight(np.concatenate([x,np.zeros(n_(w))]))**2; c=np.cumsum(k); n=n_(w); return 10*np.log10((np.max(c[n:]-c[:-n])/n if len(c)>n else c[-1]/n)+1e-12)-.7
def render(name):
    import random
    c=REG[name]; res=[]
    for v in range(1,c['var']+1):
        x=np.asarray(c['f'](v),float); x=hp(np.tile(x,2),26,2)[len(x):] if c['loop'] else hp(x,24,2)
        x=lp(x,c['top'] or 14500,1) if not c['loop'] else lp(np.tile(x,2),c['top'] or 14500,1)[len(x):]
        if not c['loop']:
            # trim tail at -58 dB
            e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same')); k=np.where(e>e.max()*db(-44))[0][-1]; x=x[:min(len(x),k+n_(.06))]; x=fade(x,.0005,min(.35,len(x)/SR*.3))
        if name in PROFILE:
            h=match_fir(balance(x),PROFILE[name],.72,13); x=ss.fftconvolve(np.tile(x,2),h)[len(x):2*len(x)] if c['loop'] else fade(ss.fftconvolve(x,h)[:len(x)],.0003,.03)
            if not c['loop']: x=os_sat(norm(x,0),1.35)
        x=norm(x,0); pk=limit(x*db(3),-1.5) if not c['loop'] else x*db(-3); res.append(pk)
    # equal loudness across variants, never above -1.5 dBFS
    L=[loud(x) for x in res]; m=min(L); res=[x*db(m-l) for x,l in zip(res,L)]
    files=[]; pre,post=.1,.15
    for i,x in enumerate(res):
        fn=name if c['var']==1 else f'{name}_{i+1}'
        if c['loop']: x=np.concatenate([x[-n_(pre):],x,x[:n_(post)]])
        write_ogg(f'{OUT}/{fn}.ogg',x,c['kbps']); files.append(f'sfx/{fn}.ogg')
    g=float(db(c['lev']-m)); e=dict(files=files,gain=round(min(g,1.),3),loop=bool(c['loop']))
    if c['loop']: e.update(loopStart=pre,loopEnd=round(pre+len(res[0])/SR,5))
    info=dict(name=name,dur=len(res[0])/SR,L=m,gain=g,peak=float(max(abs(x).max() for x in res)))
    return name,e,info
def job(n):
    try: return render(n)
    except Exception: 
        import traceback; return n,None,traceback.format_exc()
if __name__=='__main__':
    import json; from multiprocessing import get_context
    names=sys.argv[1:] or list(REG); os.makedirs(OUT,exist_ok=True); P=os.path.join(HERE,'.parts'); os.makedirs(P,exist_ok=True)
    pj=f'{P}/sfx.json'; M=json.load(open(pj)) if os.path.exists(pj) and sys.argv[1:] else {}
    with get_context('spawn').Pool(12) as p:
        for n,e,i in p.imap_unordered(job,names):
            if e is None: print('FAIL',n,i); continue
            M[n]=e; print(f"{n:22s} {i['dur']:.2f}s L {i['L']:6.1f} gain {i['gain']:.2f}")
    json.dump({k:M[k] for k in REG if k in M},open(pj,'w'),indent=1)
    import manifest; manifest.build()
