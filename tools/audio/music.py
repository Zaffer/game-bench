#!/usr/bin/env python
"""TENDERHOOK score.  python tools/audio/music.py [track ...]
The tune (6/8, D):  haul on, love - hold - on ...  rises D E F#, drops home to A (rocking), then bars 5-6 mirror it an octave up,
and bar 7 borrows the minor fourth (Gm6: E D Bb A) before it lets you sleep."""
import sys,os,json,time; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from inst import *
import inst
OUT=os.path.join(os.path.dirname(os.path.dirname(HERE)),'assets/audio/music')
# ---- the tune: (start, duration, midi) in eighths of 6/8 ----
TUNE=[(-1,1,69),(0,2,74),(2,1,76),(3,2,78),(5,1,69),(6,3,71),(9,2,69),(11,1,69),(12,2,74),(14,1,76),(15,2,79),(17,1,78),(18,5,76),(23,1,69),
 (24,2,74),(26,1,76),(27,2,78),(29,1,81),(30,3,83),(33,2,81),(35,1,78),(36,2,76),(38,1,74),(39,2,70),(41,1,69),(42,5,74)]
_MN={78:77,71:70,83:82}
TMIN=[(s,d,_MN.get(m,m)) for s,d,m in TUNE]; TMIN=[(s,d,75) if s==36 else (s,d,m) for s,d,m in TMIN]
BRIDGE=[(0,2,78),(2,1,76),(3,2,74),(5,1,71),(6,3,73),(9,3,69),(12,2,71),(14,1,73),(15,2,74),(17,1,76),(18,3,78),(21,2,74),
 (24,2,79),(26,1,78),(27,2,76),(29,1,74),(30,2,78),(32,1,76),(33,2,73),(35,1,70),(36,2,71),(38,1,74),(39,3,79),(42,3,76),(45,2,73)]
CELLO=[(0,3,54),(3,3,57),(6,3,59),(9,3,57),(12,3,55),(15,3,59),(18,3,62),(21,3,61),(24,3,57),(27,3,62),(30,4,66),(34,2,64),(36,3,62),(39,3,58),(42,3,57),(45,3,54)]
CMIN=[(0,3,53),(3,3,57),(6,3,58),(9,3,57),(12,3,55),(15,3,58),(18,3,62),(21,3,61),(24,3,57),(27,3,62),(30,4,65),(34,2,62),(36,3,63),(39,3,58),(42,3,57),(45,3,53)]
# chords: (bass, [voicing])
HT=[(38,[50,57,62,66]),(35,[50,57,59,66]),(31,[55,59,62,66]),(33,[55,57,62,64]),(30,[54,57,62,66]),(31,[54,59,62,66]),(31,[55,58,62,64]),(38,[50,57,62,66])]
HB=[(35,[50,54,59,66]),(30,[49,54,57,61]),(31,[50,55,59,62]),(30,[50,54,57,62]),(28,[50,55,59,64]),(34,[49,54,58,64]),(31,[50,55,59,62]),(33,[49,55,57,64])]
HM=[(38,[50,57,62,65]),(34,[50,57,58,65]),(31,[50,55,58,62]),(33,[52,57,62,64]),(29,[53,57,62,65]),(34,[53,57,62,65]),(31,[55,58,63,67]),(38,[50,57,62,65])]
def tr(notes,k=0,s=1.,off=0.,sel=None): return [(a*s+off,d*s,m+k) for a,d,m in notes if sel is None or sel[0]<=a<sel[1]]
class Song(Desk):
    def play(s,k,fn,notes,t0,E,/,g=1.,vel=.75,dyn=None,pan=0.,hum=.006,leg=.94,**kw):
        r=s.r
        for i,(a,d,m) in enumerate(notes):
            v=vel*(dyn(a) if dyn else 1)*(1.06 if a%6==0 else .97 if a%3==0 else .9)*r.uniform(.94,1.04); v=round(float(np.clip(v,.08,1.1))*20)/20
            s.put(k,fn(m,round(d*E*leg,3),v,**kw),t0+a*E,g,pan,hum)
    def line(s,k,fn,notes,t0,E,/,g=1.,vel=.75,dyn=None,pan=0.,leg=.98,**kw):
        a0=min(a for a,_,_ in notes); N=[((a-a0)*E+.05,d*E*leg,m,vel*(dyn(a) if dyn else 1)*(1.05 if a%6==0 else .94)) for a,d,m in notes]
        s.put(k,fn(N,**kw),t0+a0*E-.05,g,pan)
    def chords(s,k,fn,H,t0,barlen,/,g=1.,vel=.6,dyn=None,ov=1.03,vary=None,**kw):
        for i,(b,v) in enumerate(H):
            for j,m in enumerate(v): s.put(k,fn(m,round(barlen*ov,3),round(vel*(dyn(i) if dyn else 1),2),**kw),t0+i*barlen,g,(j/(len(v)-1)-.5)*.5,.006)
    def bassl(s,k,fn,H,t0,barlen,pat,/,g=1.,vel=.8,**kw):
        """pat: [(pos frac, dur frac, interval, vel)]"""
        for i,(b,v) in enumerate(H):
            for p,d,iv,ve in (pat(i) if callable(pat) else pat): s.put(k,fn(b+iv if not isinstance(iv,str) else v[int(iv)]-12,round(d*barlen,3),round(vel*ve,2),**kw),t0+(i+p)*barlen,g,0,.003)
    def arpg(s,k,fn,H,t0,barlen,steps,order,/,g=1.,vel=.6,acc=None,dyn=None,oct=0,gate=.8,panw=.5,**kw):
        st_=barlen/steps
        for i,(b,v) in enumerate(H):
            vv=v+[x+12 for x in v]
            for q in range(steps):
                o=order[(q+i*0)%len(order)]
                if o is None: continue
                a=(acc[q%len(acc)] if acc else 1.)*(dyn((i*steps+q)/(len(H)*steps)) if dyn else 1); a=round(vel*a*20)/20
                if a<=.04: continue
                s.put(k,fn(vv[o]+oct,round(st_*gate,3),a,**kw),t0+i*barlen+q*st_,g,panw*(-1)**q*(.3+.7*((o%4)/3)),.002)
    def drum(s,k,fn,t0,barlen,bars,steps,pat,/,g=1.,pan=0.,hum=.003,swing=0.,seeded=True,**kw):
        """pat: string per bar cycle; chars 0-9 velocity, . rest"""
        pats=pat if isinstance(pat,list) else [pat]
        for b in range(bars):
            p=pats[b%len(pats)].replace(' ','').replace('|','')
            for q,c in enumerate(p):
                if c=='.': continue
                v=round((int(c)+1)/10,1); a=dict(kw)
                if seeded: a['seed']=int(s.r.integers(0,6))
                else: a['seed']=0
                s.put(k,fn(vel=v,**a),t0+b*barlen+q*barlen/len(p)+(swing if q%2 else 0),g,pan,hum)
def ramp(a,b,n): return lambda x:a+(b-a)*np.clip(x/n,0,1)
# ==================================================== tracks
def title():
    E=1/3.; B=2.; S=Song(64.,1)
    # A0: music box alone over the drone
    S.play('box',lambda m,d,v:musicbox(m,2.4,v),tr(TUNE,12),0,E,.95,.7)
    for i,(b,v) in enumerate(HT):
        for q,m in ((0,v[1]+12),(1.5*E*2,v[2]+12),(4*E,v[3]+12)) if i<7 else ((0,62),): S.put('box',musicbox(m,2.,.35),i*B+q,.8,.25,.01)
    S.put('drone',bowmetal(146.8,18,.5,3),0,.35); S.put('drone',bowmetal(73.4,30,.5,5),44,.5)
    S.chords('harm',harmonium,HT,0,B,.42,.55,ramp(.4,1,7),att=.5,rel=.7)
    S.chords('harm',harmonium,HT,16,B,.62,.6); S.chords('harm',harmonium,HB,32,B,.5,.6); S.chords('harm',harmonium,HT,48,B,.5,.7)
    # A1 accordion
    S.play('acc',accordion,tr(TUNE),16,E,1.,.78,reg='m'); S.play('acc',accordion,tr(TUNE,0),48,E,1.05,.92,reg='b')
    S.line('str',strings,tr(CELLO),16,E,.55,.6,k=2,cello=True,seed=3); S.line('str',strings,tr(BRIDGE),32,E,.85,.8,dyn=ramp(.75,1.1,40),k=3,seed=5); S.line('str',strings,tr(CELLO,12),48,E,.6,.8,k=3,seed=8)
    S.line('voc',hum,tr(BRIDGE,-12),32,E,.4,.6,v='u',k=5,seed=4); S.line('voc',hum,tr(TUNE),48,E,.62,.85,v='a',k=7,seed=9)
    S.line('whi',whistle,tr(TUNE,12),48,E,.42,.6,seed=2)
    S.play('box',lambda m,d,v:musicbox(m,2.4,v),tr(TUNE,12,sel=(-1,30)),48,E,.45,.6)
    S.chords('voc',choir,HB,32,B,.22,.7,ramp(.7,1.1,7),v='o',k=3); S.chords('voc',choir,HT,48,B,.27,.8,v='a',k=3)
    # pulse
    S.arpg('arp',arp,HT,16,B,12,[0,2,1,3,2,4,1,3,2,5,3,1],.55,.55,[1,.5,.7,.85,.5,.7],ramp(.4,1,1),cut=1200)
    S.arpg('arp',arp,HB,32,B,12,[0,2,1,3,2,4,1,3,2,5,3,1],.62,.65,[1,.5,.7,.85,.5,.7],ramp(.8,1.2,1),cut=2200)
    S.arpg('arp',arp,HT[:7],48,B,12,[0,2,4,3,5,4,6,5,4,3,2,1],.62,.75,[1,.5,.7,.9,.5,.7],cut=2600)
    for t0,H,p in((0,HT,[(0,.9,-12,.35)]),(16,HT,[(0,.45,0,.8),(.5,.3,7,.5)]),(32,HB,[(0,.45,0,.9),(.5,.2,7,.6),(5/6,.14,0,.5)]),(48,HT,[(0,.45,0,1.),(.5,.22,7,.7),(5/6,.14,0,.6)])): 
        S.bassl('bass',upright if t0 else subbass,H,t0,B,p,.8); 
        if t0: S.bassl('bass',subbass,H,t0,B,[(0,.8,0 if t0<48 else 0,.55)],.62)
    S.drum('dr',lambda vel,seed:stomp(vel,seed),24,B,4,2,['4.','4.'],.7); S.drum('dr',lambda vel,seed:chain(vel,seed),24,B,4,2,['.3'],.7,.3)
    S.drum('dr',lambda vel,seed:stomp(vel,seed),32,B,15,6,['7.....','7....4'],.9); S.drum('dr',lambda vel,seed:clap(vel,seed),32,B,15,6,['...6..'],.75); S.drum('dr',lambda vel,seed:brush(vel,seed),32,B,14,6,['4.35.3'],.6,.2); S.drum('dr',lambda vel,seed:kick(50,vel),48,B,6,6,['8.....','8..4.4'],.6,seeded=False); S.drum('dr',lambda vel,seed:shaker(vel,seed),48,B,6,12,['525152515251'],.5,-.3); S.drum('dr',lambda vel,seed:chain(vel,seed),32,B,14,6,['......','...4..'],.6,.35)
    b=S.b; X=[]
    X.append(send(cwow(b['box'],.9,9,.04,64*7),'hall',.5)); X.append(b['drone']); X.append(send(cchorus(chp(b['harm'],110),wet=.4),'plate',.3))
    X.append(send(b['acc'],'plate',.32)); X.append(send(b['str'],'hall',.35)*1.1); X.append(send(b['voc'],'hall',.55)); X.append(send(b['whi'],'hall',.6)); X.append(echo(send(chp(b['arp'],150),'plate',.25),E*3,.4,.35))
    X.append(monolow(b['bass'])*1.1); X.append(send(ccomp(b['dr'],th=-20,ratio=3),'room',.35)*1.35)
    return S,dict(title=sum(X))
G5=[(43,[53,57,59,62]),(40,[54,55,59,62])] 
def base():
    """72 bpm swung; tune bar = 2 beats"""
    q=60/72.; E=q/3; B=4*q; S=Song(24*B,2)
    # harmony in G, two chords per bar
    k=-7; HTG=[(b+5 if b+5<43 else b-7,[m-7 if m-7>=48 else m+5 for m in v]) for b,v in HT]
    V=[(43,[54,59,62,66]),(40,[55,59,62,66]),(36,[55,59,62,64]),(38,[54,57,60,64]),(43,[54,59,62,66]),(46,[56,61,62,65]),(45,[55,60,64,67]),(38,[54,58,60,63])]  # G^7 Em9 C^7 D9 G^7 Bb13 Am7 D7#9
    N=[(40,[55,59,62,66]),(39,[54,57,59,63]),(38,[55,59,62,66]),(37,[55,59,61,64]),(36,[55,59,62,64]),(35,[54,57,62,66]),(45,[55,60,62,64]),(38,[54,60,62,64])] # line cliche Em9 Em^/D# Em7/D C#m7b5 C^9 Bm7 Am11 D9
    T=HTG; form=[V,T,N,T,V,N[:4]+[(36,[55,59,62,64]),(36,[55,57,60,63]),(43,[54,57,59,62]),(38,[54,58,60,63])]]
    for u,H in enumerate(form):
        t0=u*4*B
        for i,(b,v) in enumerate(H):
            t=t0+i*2*q; pat=[[(0,1.8,.55),(5/3,.3,.3)],[(0,.5,.5),(2/3,1.1,.42)]][(i+u)%2]
            for p,d,ve in pat:
                for j,m in enumerate(v): S.put('ep',epiano(m,round(d*q,3),ve),t+p*q+j*.009,.62,(j-1.5)*.18,.006)
            nb=H[(i+1)%len(H)][0]; ap=nb+(1 if i%3 else -1)
            for p,m,d,ve in ((0,b-12 if b>=40 else b,1.05,.85),(1,(b-12 if b>=40 else b)+7,.62,.55),(5/3,ap-12 if ap>=40 else ap,.3,.45)): S.put('bass',upright(m,round(d*q,3),ve),t+p*q,.95,0,.006)
        S.chords('harm',harmonium,H,t0,2*q,.30,.55,att=.4,rel=.6)
    S.drum('dr',lambda vel,seed:brush(vel,seed),0,B,24,12,['5..4.35..4.3','5..4.35..4.4'],.8,.25,.008); S.drum('dr',lambda vel,seed:rim(vel),0,B,24,12,['...3.....3..','...3.....3.2'],.5,-.25,.006); S.drum('dr',lambda vel,seed:kick(48,vel,.3,.15),0,B,24,12,['4.....3....2'],.6)
    # the pipes keep time: ticks, a drip, a spoon on a mug
    S.drum('tick',lambda vel,seed:rim(vel*.6,2600),0,B,24,12,['..2..1..2..1','..2..1..2.11'],.5,.6,.004); S.drum('tick',lambda vel,seed:anvil(1180,vel*.4,2),0,B,24,12,['............','............','............','........2...'],.5,-.6)
    for i,b in enumerate((7,15,19)): S.put('tick',drop(79+i*3,.3),b*B+2.5*q,.5,.5)
    # --- melody stem
    S.play('acc',accordion,tr(TUNE,-7),4*B,E*1.,.95,.7,reg='m',hum=.012)
    S.line('whi',whistle,[(1,2,71),(3,1,74),(4,2,76),(6,3,78),(9,2,75),(11,1,71),(13,2,74),(15,1,76),(16,2,79),(18,3,78),(21,3,73),(24,2,71),(26,1,74),(27,2,79),(29,1,78),(30,3,74),(33,2,69),(35,1,71),(36,2,72),(38,1,74),(39,2,76),(41,1,79),(42,4,78)],8*B,E,.62,.7,seed=5)
    S.play('gtr',lambda m,d,v:guitar(m,2.2,v),[(i*6+a,2,v[o]) for i,(b,v) in enumerate(N) for a,o in((0,0),(2,2),(3,1),(5,3))],8*B,E,.9,.42,pan=-.35,hum=.012)
    S.play('box',lambda m,d,v:musicbox(m,2.2,v),tr(TUNE,5),12*B,E,.75,.6,hum=.01); S.play('acc',accordion,[(a,d,m) for a,d,m in tr(CELLO,5)],12*B,E,.45,.5,reg='m',hum=.01)
    # guitar's own slow remark in the vamp, and the answer
    S.play('gtr',lambda m,d,v:guitar(m,2.6,v),[(5,1,66),(6,2,67),(8,1,71),(9,3,74),(14,1,73),(15,2,71),(17,1,67),(18,4,64),(23,1,66),(24,2,69),(26,1,71),(27,3,74),(30,2,73),(32,1,70),(33,2,68),(35,1,65),(36,2,67),(38,1,64),(39,5,60)],0,E,1.6,.62,hum=.012)
    S.line('str',strings,[(0,3,62),(3,3,66),(6,6,67),(12,3,64),(15,3,62),(18,6,60),(24,3,59),(27,3,62),(30,3,65),(33,3,68),(36,6,67),(42,5,66)],16*B,E,.42,.55,k=2,cello=True,seed=7)
    S.play('acc',accordion,[(8,1,74),(9,2,78),(11,1,76),(12,4,71),(20,1,71),(21,2,74),(23,1,69),(24,5,66),(32,1,74),(33,2,77),(35,1,74),(36,3,72),(39,3,67),(42,4,66)],16*B,E,1.05,.6,reg='m',hum=.012)
    S.line('whi',whistle,tr(TUNE,-7+12-12,sel=(-1,12))+[(12,5,67)],20*B,E,.0001,.6); S.play('acc',accordion,[(-1,1,62),(0,2,67),(2,1,69),(3,2,71),(5,1,62),(6,3,64),(9,2,62),(11,1,62),(12,2,67),(14,1,69),(15,3,71),(18,5,68),(24,2,67),(26,1,69),(27,2,71),(29,1,74),(30,2,75),(32,1,74),(33,2,72),(35,1,69),(36,5,67)],20*B,E,.8,.6,reg='m',hum=.012)
    b=S.b; a=cwow(send(cchorus(b['ep'],wet=.35),'room',.25)+send(cchorus(chp(b['harm'],160),wet=.4),'plate',.35)+monolow(b['bass'])*1.05,.7,11,.03,80*7)+send(b['dr'],'room',.35)*1.5+send(b['tick'],'plate',.5)*2.5
    m=send(b['acc'],'room',.35)+cconv(chp(b['acc'],250),irc('plate'))*.15+send(b['whi'],'plate',.45)*1.9+send(b['gtr'],'room',.3)*2.3+send(cwow(b['box'],.8,9),'hall',.35)+send(b['str'],'plate',.4)
    return S,dict(base_a=ceq(a,('hs',7000,-2,.7)),base_b=m)
def sill():
    """12/8, 112. exploration -> fight. Verse vamp / tune (minor) / vamp 2 / tune"""
    q=60/112.; E=q/3; B=4*q; S=Song(32*B,3)
    V1=[(38,[50,57,60,64]),(38,[50,57,62,65]),(34,[50,53,57,62]),(34,[50,53,58,64]),(29,[48,53,57,60]),(29,[48,53,57,64]),(36,[48,52,55,62]),(36,[48,52,55,60])]
    V2=[(38,[50,57,62,65]),(38,[50,55,62,65]),(31,[50,53,57,58]),(31,[50,55,58,62]),(34,[50,53,57,62]),(36,[48,52,55,62]),(33,[50,52,57,62]),(33,[49,52,57,61])]
    H=V1+HM+V2+HM
    # calm
    S.chords('pad',pad,H,0,B,.95,.7,ov=1.0,att=.7,rel=1.1,cut=900); S.chords('harm',harmonium,H,0,B,.34,.6,att=.35,rel=.5)
    S.bassl('sub',subbass,H,0,B,[(0,.96,0,.62)],.75,att=.08,rel=.2)
    S.put('metal',bowmetal(146.8,9,.6,1),0,.5); S.put('metal',bowmetal(110,9,.6,2),16*B,.5); S.put('metal',bowmetal(174.6,8,.5,4),12*B,.4); S.put('metal',bowmetal(146.8,8,.5,7),27*B,.4)
    S.play('box',lambda m,d,v:musicbox(m,2.6,v),[(0,1,86),(9,1,81),(24,1,84),(33,1,81),(35,1,77),(48,1,81),(57,1,76),(72,1,79),(77,1,76),(81,1,74)],0,E,.55,.45)
    S.play('box',lambda m,d,v:musicbox(m,2.6,v),tr(TMIN,12,2,96,(-1,24)),0,E,.5,.45); S.play('box',lambda m,d,v:musicbox(m,2.6,v),[(0,1,86),(9,1,81),(24,1,82),(33,1,81),(48,1,86),(57,1,84),(72,1,81),(78,1,76),(84,1,73)],16*B,E,.55,.45)
    S.line('whi',whistle,tr(TMIN,0,2,sel=(24,48)),24*B,E,.38,.6,seed=3)
    # pulse
    acc=[1,.45,.65,.8,.4,.7,.95,.45,.6,.85,.5,.75]
    S.arpg('arp',arp,V1,0,B,12,[0,2,1,3,2,4,3,1,2,5,4,3],.6,.62,acc,ramp(.8,1.05,1),cut=1500,oct=0); S.arpg('arp',arp,HM,8*B,B,12,[0,4,2,3,5,4,6,2,4,7,5,3],.6,.68,acc,cut=1900)
    S.arpg('arp',arp,V2,16*B,B,12,[0,2,1,3,2,4,3,1,2,5,4,3],.6,.65,acc,ramp(.85,1.1,1),cut=2100); S.arpg('arp',arp,HM,24*B,B,12,[0,4,2,3,5,4,6,2,4,7,5,3],.62,.75,acc,cut=2600)
    bp1=[(0,1/12,0,1.),(2/12,1/12,0,.55),(3/12,1/12,0,.8),(5/12,1/12,12,.7),(6/12,1/12,0,.95),(8/12,1/12,0,.6),(9/12,1/12,7,.8),(11/12,1/12,10,.6)]
    bp2=[(0,1/12,0,1.),(2/12,1/12,0,.55),(3/12,1/12,12,.7),(5/12,1/12,0,.7),(6/12,1/12,0,.95),(8/12,1/12,7,.6),(9/12,1/12,12,.8),(10/12,1/12,7,.5),(11/12,1/12,0,.65)]
    S.bassl('bass',anabass,H,0,B,lambda i:bp1 if i%2==0 else bp2,.62,.85,cut=700)
    # drums
    S.drum('kick',lambda vel,seed:kick(50,vel),0,B,32,12,['9.....8.....','9....48....3'],.85,seeded=False); S.drum('dr',lambda vel,seed:snare(vel,seed),0,B,32,12,['...7.....7..','...7.....7.2','...7.....7..','...7..2..7.4'],.62); S.drum('dr',lambda vel,seed:clap(vel,seed),0,B,32,12,['.........5..'],.6,.15)
    S.drum('dr',lambda vel,seed:hat(vel,seed),0,B,32,12,['5.35.25.35.3','5.35.25.3524'],.38,.3); S.drum('dr',lambda vel,seed:shaker(vel,seed),0,B,32,12,['313213313213'],.4,-.4); S.drum('dr',lambda vel,seed:anvil(740,vel,1),0,B,32,12,['............','........5...','............','.....3..5...'],.5,-.45); S.drum('dr',lambda vel,seed:stomp(vel,seed),8*B,B,8,12,['7.....6.....'],.6); S.drum('dr',lambda vel,seed:stomp(vel,seed),24*B,B,8,12,['7.....6.....'],.7)
    for bb in(7,15,23,31):
        for i,(p,f) in enumerate(((6,130),(7,130),(8,110),(9,98),(10,98),(11,82))): S.put('dr',tom(f,.5+.07*i,i),bb*B+p*E,.6,.5-.2*i)
    # lead: accordion riff answers itself, then the tune in long notes with fiddle and horn
    R=[(1,1,69),(2,1,72),(3,2,74),(5,1,72),(6,1,69),(8,1,67),(9,2,69)]; R2=[(1,1,69),(2,1,72),(3,2,74),(5,1,77),(6,2,76),(8,1,74),(9,3,72)]
    for bar,rf in((1,R),(3,[(a,d,{69:70,72:72,67:65}.get(m,m)) for a,d,m in R]),(5,R2),(7,[(1,1,67),(2,1,71),(3,2,72),(5,1,74),(6,2,76),(8,1,72),(9,1,69),(10,1,67),(11,1,69)])): S.play('acc',accordion,rf,bar*B,E,.85,.8,reg='m',leg=.8)
    S.line('str',strings,tr(TMIN,0,2),8*B,E,.95,.85,k=3,seed=2); S.play('acc',accordion,[(i*12+a,1,v[o]+12) for i,(b,v) in enumerate(HM) for a,o in((3,1),(5,2),(9,2),(11,3))],8*B,E,.45,.6,reg='m',leg=.7)
    for bar,rf in((16,R),(17,R2),(18,[(a,d,{69:70,72:74,67:67,74:77}.get(m,m)) for a,d,m in R]),(20,R2),(21,[(1,1,67),(2,1,71),(3,2,72),(5,1,74),(6,2,76),(8,1,79),(9,3,76)]),(22,[(0,2,76),(2,1,74),(3,2,76),(5,1,79),(6,2,81),(8,1,79),(9,1,76),(10,1,74),(11,1,73)])): S.play('acc',accordion,rf,bar*B,E,.85,.85,reg='b',leg=.8)
    S.play('hrn',horn,tr(TMIN,-12,2),24*B,E,.8,.85,hum=.004,leg=.95); S.line('str',strings,tr(TMIN,0,2),24*B,E,.75,.9,k=3,seed=4); S.play('acc',accordion,[(i*12+a,1,v[o]+12) for i,(b,v) in enumerate(HM) for a,o in((0,3),(2,2),(3,1),(5,2),(6,3),(8,2),(9,1),(11,2))],24*B,E,.35,.6,reg='m',leg=.7)
    b=S.b; kt=[bar*B+p*E for bar in range(32) for p in(0,6)]
    calm=send(cchorus(b['pad'],wet=.4),'hall',.4)+send(b['harm'],'plate',.35)+monolow(b['sub'])*.8+send(b['metal'],'hall',.5)+send(echo(b['box'],E*3,.45,.4),'hall',.6)*1.8+send(b['whi'],'hall',.8)*2.8
    n=S.n; fc=2600+4200*(.5-.5*np.cos(TAU*np.arange(n)/n*2))+900*smoothloop(n,12,4)
    pulse_=duck(cauto(echo(send(chp(b['arp'],170),'plate',.18),E*4,.4,.3),fc,.8),kt,.4,.16)*2.1+duck(monolow(b['bass'],160),kt,.45,.14)
    dr=ctape(ccomp(b['kick']+send(b['dr'],'room',.3)*1.4,th=-16,ratio=3,a=.012,r=.1),1.25)
    lead=send(b['acc'],'plate',.25)+send(b['str'],'plate',.35)+send(b['hrn'],'hall',.3)
    return S,dict(sill_calm=calm,sill_pulse=pulse_,sill_drums=dr,sill_lead=lead)
def storm():
    """4/4 100, half-time and heavy. Chromatic lament bass; the tune in dotted, anxious rhythm"""
    q=60/100.; B=4*q; x=q/4; S=Song(28*B,4)
    L=[(38,[50,57,62,65]),(37,[49,55,57,64]),(36,[48,55,57,63]),(35,[50,55,59,62]),(34,[50,53,57,62]),(31,[50,52,55,58]),(39,[51,55,58,62]),(33,[49,55,57,58])]
    P=[(26,[50,57,62,64]),(26,[51,57,60,63]),(26,[50,57,62,65]),(26,[49,55,58,64])]
    H=L+HM+P+L; 
    S.chords('pad',pad,H,0,B,.95,.75,att=.5,rel=.9,cut=650); S.chords('voc',choir,L,0,B,.16,.7,v='u',k=3); S.chords('voc',choir,L,20*B,B,.2,.8,v='o',k=3)
    S.bassl('sub',subbass,H,0,B,[(0,.95,0,.7)],.8,att=.05,rel=.2); S.put('metal',bowmetal(138.6,14,.7,3),0,.6); S.put('metal',bowmetal(73.4,14,.8,5),15*B,.7); S.put('metal',bowmetal(155.6,10,.6,6),18*B,.5)
    S.play('box',lambda m,d,v:musicbox(m,2.8,v),[(2,1,81),(10,1,80),(18,1,79),(26,1,77),(34,1,74),(42,1,76),(50,1,79),(58,1,73)],0,q/2,.45,.4); S.play('box',lambda m,d,v:musicbox(m,2.8,v),[(3,1,86),(4,1,87),(11,1,81),(12,1,82),(19,1,86),(20,1,89),(27,1,88),(28,1,85)],16*B,q/2,.45,.4)
    # pulse: col legno-ish low strings + reese
    ost=[0,None,0,1,0,None,2,1,0,None,0,1,3,2,1,2]; ac=[1,0,.5,.7,.85,0,.7,.5,.95,0,.5,.7,.85,.6,.7,.5]
    S.arpg('arp',arp,H[:16],0,B,16,ost,.75,.72,ac,cut=1000,res=1.6,env=.07,wave='sq',panw=.3); S.arpg('arp',arp,H[16:],16*B,B,16,ost,.75,.8,ac,ramp(.7,1.1,.6),cut=1700,res=1.8,env=.07,wave='sq',panw=.3)
    for i,(b_,v) in enumerate(H):
        for p,d,ve,iv in((0,1.4,1.,0),(1.5,.45,.7,0),(2.5,.45,.75,0),(3,.4,.8,0 if i%2 else 7),(3.5,.4,.7,12 if i%4==3 else 0)): S.put('bass',reese(b_,round(d*q,3),ve*.9,520 if i<16 else 760),(i*4+p)*q,.75)
    # drums
    S.drum('kick',lambda vel,seed:kick(46,vel,.42),0,B,28,16,['9......4..8.....','9.....5...8....4'],.95,seeded=False); S.drum('dr',lambda vel,seed:snare(vel,seed,.34,160),0,B,28,16,['........9.......','........9.....24'],.8); S.drum('dr',lambda vel,seed:clap(vel,seed),0,B,28,16,['........7.......'],.8)
    S.drum('dr',lambda vel,seed:anvil(311,vel,2),0,B,28,16,['....4...........','............5...','....4.....3.....','..............5.'],.8,.4); S.drum('dr',lambda vel,seed:hat(vel,seed),0,B,28,16,['5.323.423.325.32'],.36,-.3); S.drum('dr',lambda vel,seed:chain(vel,seed),0,B,28,16,['............5...','........4.......'],.7,.5); S.drum('dr',lambda vel,seed:stomp(vel,seed),0,B,28,16,['7...............'],.8)
    for bb in(7,15,19,27):
        for i,p in enumerate((8,10,11,12,13,14,15)): S.put('dr',tom([98,98,82,82,73,73,62][i],.5+.07*i,i),bb*B+p*x,.75,.5-.16*i)
    # lead
    D=[(0,1.5),(1.5,.5),(2,1.5),(3.5,.5)]
    def dot(notes,k=0): # 6/8 -> dotted 4/4, one tune bar per bar
        mp={0:0,1:1,2:1.5,3:2,4:3,5:3.5,6:4}; f=lambda a:4*(a//6)+mp[int(a%6)]
        return [(f(a),f(a+d)-f(a) if (a+d)%6 or 1 else 0,m+k) for a,d,m in notes]
    S.play('hrn',horn,dot(TMIN,-12),8*B,q,.95,.95,leg=.93,growl=.5); S.line('str',strings,dot(TMIN),8*B,q,.6,.85,k=3,seed=6); 
    lam=[(0,3,77),(3,1,76),(4,3,76),(7,1,73),(8,3,75),(11,1,72),(12,3,74),(15,1,71),(16,3,74),(19,1,72),(20,2,70),(22,2,67),(24,3,70),(27,1,67),(28,2,69),(30,2,73)]
    S.line('str',strings,lam,0,q,.8,.8,k=3,seed=3); S.line('str',strings,[(a,d,m+12 if a<16 else m) for a,d,m in lam],20*B,q,.75,.9,k=3,seed=9); S.play('hrn',horn,[(a,d,m-12) for a,d,m in lam],20*B,q,.6,.8,leg=.95)
    S.play('acc',accordion,[(a,.45,m) for bar,ms in((16,(74,75,74,69)),(17,(72,75,74,72)),(18,(74,77,76,74)),(19,(73,76,79,82))) for a,m in zip(((bar-16)*4+.5,(bar-16)*4+1,(bar-16)*4+2.5,(bar-16)*4+3),ms)],16*B,q,.95,.9,reg='b')
    b=S.b; kt=[bar*B+p*x for bar in range(28) for p in(0,10)]
    calm=send(cchorus(b['pad'],wet=.5),'hall',.45)+send(b['voc'],'sea',.6)*2.2+monolow(b['sub'])*.8+send(b['metal'],'sea',.6)+send(echo(b['box'],q*.75,.5,.5),'hall',.8)*1.8
    pl=duck(echo(send(b['arp'],'room',.3),q*.75,.35,.25),kt,.35,.15)*1.5+duck(monolow(b['bass'],150),kt,.5,.18)
    dr=ctape(ccomp(b['kick']+send(b['dr'],'plate',.22),th=-16,ratio=3.5,a=.015,r=.12),1.5)
    return S,dict(storm_calm=calm,storm_pulse=pl,storm_drums=dr,storm_lead=send(b['str'],'hall',.35)+send(b['hrn'],'hall',.35)+send(b['acc'],'plate',.3))
def depot():
    """12/8 108. The Quartermaster's hall: organ, typewriters, a choir that turns out to be singing your song in major"""
    q=60/108.; E=q/3; B=4*q; S=Song(32*B,5)
    P=[(38,[50,57,62,64]),(38,[50,57,60,64]),(38,[50,55,58,62]),(38,[49,55,57,64])]
    Q=[(34,[50,53,58,62]),(36,[52,55,60,62]),(38,[50,57,62,65]),(38,[50,57,60,65]),(31,[50,55,58,62]),(36,[48,55,58,64]),(33,[50,52,57,62]),(33,[49,52,57,61])]
    H=P+P+HM+Q+HT
    def organ(m,d,v,**k): return harmonium(m,d,v,att=.06,rel=.3,seed=3,dark=1.6)
    S.chords('org',organ,H,0,B,.5,.7); S.chords('voc',choir,P+P,0,B,.3,.7,ramp(.6,1.1,7),v='u',k=4); S.chords('voc',choir,Q,16*B,B,.34,.8,ramp(.8,1.2,7),v='o',k=4); S.chords('voc',choir,HM,8*B,B,.22,.7,v='o',k=3); S.chords('voc',choir,HT,24*B,B,.26,.8,v='a',k=3)
    S.bassl('sub',subbass,H,0,B,[(0,.97,-12 if False else 0,.65)],.75,att=.1,rel=.25); S.put('metal',bowmetal(146.8,14,.6,8),0,.4)
    for i in range(0,32,4): S.put('bell',modal([73.4,146.8,174.6,220,293.6,440],[3,2.2,1.6,1.2,1,.6],[.6,1,.4,.3,.6,.2],4.5,3)*.25,i*B,.7)
    # pulse: typing pool in triplets + pedal bass
    S.drum('type',lambda vel,seed:typekey(vel,seed),0,B,32,12,['7.35.36.35.3','7335.36.3533','7.35336.35.4','73353.6.3...'],.42,.35,.004); S.drum('type',lambda vel,seed:typekey(vel,seed),0,B,32,12,['.4..4..4..4.','..4..4.4..44'],.3,-.5,.004); S.drum('type',lambda vel,seed:anvil(1760,vel*.6,3),0,B,32,12,['............','............','............','...........6'],.5,.35)
    S.arpg('arp',arp,H,0,B,12,[0,1,2,3,2,1,4,3,2,3,2,1],.6,.66,[1,.5,.6,.85,.5,.6],lambda u:.75+.4*u,cut=1500,wave='sq',panw=.4)
    S.bassl('bass',anabass,H,0,B,[(0,1/6,0,1.),(3/12,1/12,0,.7),(5/12,1/12,0,.6),(6/12,1/6,0,.95),(9/12,1/12,12,.7),(11/12,1/12,7,.6)],.62,.85,cut=520)
    # drums: funeral march with taikos
    S.drum('kick',lambda vel,seed:kick(47,vel,.42),0,B,32,12,['9.....8.....','9....48.....'],.85,seeded=False); S.drum('dr',lambda vel,seed:tom(66,vel,seed,.8),0,B,32,12,['9.....7..5.7','9..5..7..5.7'],.62,-.2); S.drum('dr',lambda vel,seed:tom(98,vel,seed,.6),0,B,32,12,['...5........','.....4......'],.5,.35)
    S.drum('dr',lambda vel,seed:snare(vel,seed,.22,210),0,B,32,12,['...7.34..734','...7.3432734'],.5); S.drum('dr',lambda vel,seed:stomp(vel,seed),16*B,B,16,12,['8.....7.....'],.8); S.drum('dr',lambda vel,seed:clap(vel,seed),24*B,B,8,12,['...6.....6..'],.7); S.drum('dr',lambda vel,seed:hat(vel,seed,1),0,B,32,12,['.....4.....4'],.3,.4)
    for bb in(7,15,23,31):
        for i,p in enumerate((6,7,8,9,10,11)): S.put('dr',snare(.4+.1*i,i,.22,210),bb*B+p*E,.6)
    # lead
    S.play('hrn',horn,[(0,9,62),(9,3,64),(12,9,60),(21,3,62),(24,9,58),(33,3,55),(36,12,57),(48,6,62),(54,3,64),(57,3,65),(60,9,67),(69,3,64),(72,6,62),(78,3,58),(81,3,55),(84,12,57)],0,E,.75,.8,leg=.96)
    S.play('hrn',horn,tr(TMIN,-12,2),8*B,E,.85,.9,leg=.95); S.line('str',strings,tr(TMIN,0,2),8*B,E,.6,.85,k=3,seed=2)
    S.line('str',strings,[(0,6,77),(6,3,74),(9,3,70),(12,6,79),(18,3,76),(21,3,72),(24,9,81),(33,3,79),(36,9,77),(45,3,74),(48,6,79),(54,3,77),(57,3,74),(60,6,76),(66,3,72),(69,3,70),(72,12,74),(84,12,73)],16*B,E,.8,.9,k=4,seed=8); S.play('hrn',horn,[(0,12,58),(12,12,60),(24,12,62),(36,12,65),(48,12,62),(60,12,64),(72,12,62),(84,12,61)],16*B,E,.55,.8,leg=.97)
    S.line('cho',hum,tr(TUNE,0,2),24*B,E,.95,.95,v='a',k=9,seed=3); S.line('cho',hum,tr(TUNE,-12,2),24*B,E,.7,.9,v='o',k=7,seed=13); S.play('acc',accordion,tr(TUNE,0,2),24*B,E,.5,.85,reg='b',leg=.96); S.play('hrn',horn,tr(CELLO,0,2),24*B,E,.5,.8,leg=.96)
    b=S.b; kt=[bar*B+p*E for bar in range(32) for p in(0,6)]
    calm=send(b['org'],'hall',.45)+send(b['voc'],'sea',.55)+monolow(b['sub'])*.8+send(b['metal'],'sea',.5)+send(b['bell'],'hall',.5)*1.4
    pl=send(b['type'],'plate',.18)*6.+duck(echo(send(chp(b['arp'],150),'plate',.25),E*3,.35,.3),kt,.35,.16)*1.4+duck(monolow(b['bass'],150),kt,.45,.15)
    dr=ctape(ccomp(b['kick']+send(b['dr'],'plate',.3),th=-16,ratio=3,a=.015,r=.12),1.35)
    return S,dict(depot_calm=calm,depot_pulse=pl,depot_drums=dr,depot_lead=send(b['hrn'],'hall',.35)+send(b['str'],'hall',.35)+send(b['cho'],'hall',.6)+send(b['acc'],'plate',.3))
def boss():
    """12/8 at 140: a reel that has been told to work until relieved"""
    q=60/140.; E=q/3; B=4*q; S=Song(36*B,6)
    Dm=(38,[50,57,62,65]); Eb=(39,[51,55,58,63]); Cm=(36,[48,55,60,63]); Bb=(34,[50,53,58,62]); A=(33,[49,52,57,61]); Gm=(31,[50,55,58,62]); F=(29,[48,53,57,60])
    A1=[Dm,Dm,Eb,Dm,Dm,Dm,Eb,A]; B1=[Gm,Gm,Dm,Dm,Bb,Bb,A,A]; H=A1+HM+B1+A1[:4]+HM
    r1=[(0,1/12,0,1.),(1/12,1/12,0,.5),(2/12,1/12,12,.7),(3/12,1/12,0,.9),(5/12,1/12,1,.7),(6/12,1/12,0,.95),(7/12,1/12,0,.5),(8/12,1/12,12,.7),(9/12,1/12,10,.8),(10/12,1/12,7,.6),(11/12,1/12,3,.7)]
    r2=[(0,1/12,0,1.),(1/12,1/12,0,.5),(2/12,1/12,12,.7),(3/12,1/12,0,.9),(4/12,1/12,0,.5),(5/12,1/12,7,.7),(6/12,1/12,0,.95),(8/12,1/12,0,.6),(9/12,1/12,12,.8),(11/12,1/12,7,.7)]
    S.bassl('bass',anabass,H,0,B,lambda i:r1 if (i<8 or 24<=i<28) else r2,.72,.95,cut=1100,res=1.9,env=.1)
    for i,(b_,v) in enumerate(H): S.put('reese',reese(b_,round(B*.98,3),.7,420),i*B,.5)
    S.arpg('arp',arp,H,0,B,12,[4,2,3,4,2,3,5,2,3,4,1,3],.5,.62,[1,.45,.6,.85,.45,.6],lambda u:.8+.35*u,cut=1700,panw=.5)
    S.drum('kick',lambda vel,seed:kick(50,vel,.28),0,B,36,12,['9..7..9..7..','9..7..9..7.5'],.8,seeded=False); S.drum('dr',lambda vel,seed:snare(vel,seed),0,B,36,12,['...8.....8..','...8..2..8.3'],.6); S.drum('dr',lambda vel,seed:hat(vel,seed),0,B,36,12,['6.46.46.46.4'],.36,.3); S.drum('dr',lambda vel,seed:shaker(vel,seed),0,B,36,12,['425425425425'],.36,-.4); S.drum('dr',lambda vel,seed:anvil(554,vel,3),0,B,36,12,['........6...','.....5......'],.6,-.4)
    for bb in(7,15,23,27,35):
        for i in range(6): S.put('dr',tom([123,110,98,87,73,65][i],.55+.07*i,i),bb*B+(6+i)*E,.65,.5-.2*i)
    # theme a: low accordion + strings unison jig, quiet enough to leave room
    jig=[(0,1,74),(1,1,69),(2,1,74),(3,1,77),(4,1,74),(5,1,69),(6,1,72),(7,1,69),(8,1,72),(9,2,74),(11,1,76),(12,1,77),(13,1,74),(14,1,77),(15,1,81),(16,1,77),(17,1,74),(18,2,76),(20,1,72),(21,3,69)]
    j2=[(0,1,75),(1,1,70),(2,1,75),(3,1,79),(4,1,75),(5,1,70),(6,1,77),(7,1,75),(8,1,74),(9,2,75),(11,1,77),(12,1,74),(13,1,69),(14,1,74),(15,1,77),(16,1,76),(17,1,74),(18,2,69),(20,1,67),(21,3,69)]
    j2e=j2[:11]+[(12,1,73),(13,1,69),(14,1,73),(15,1,76),(16,1,73),(17,1,76),(18,1,79),(19,1,76),(20,1,79),(21,1,82),(22,1,81),(23,1,79)]
    for t0 in(0,24): 
        for i,j in enumerate((jig,j2,jig,j2e) if t0==0 else (jig,j2)): S.play('jig',accordion,j,(t0+i*2)*B,E,.62,.8,reg='b',leg=.8,hum=.004)
    S.play('jig',accordion,tr(TMIN,0,2),8*B,E,.6,.8,reg='b',leg=.95)
    S.play('jig',accordion,tr(TMIN,-12,2),28*B,E,.6,.85,reg='b',leg=.93); S.play('jig',accordion,[(i*12+a,1,v[1+(a%3)]+12) for i,(b_,v) in enumerate(HM) for a in(1,2,4,5,7,8,10,11)],28*B,E,.4,.65,reg='m',leg=.7)
    # b: horns, choir stabs, fiddle fury
    st1=[(0,2),(5,1),(9,2)]
    for i,h in enumerate(H):
        if i<8 or 16<=i<28:
            for a,d in (st1 if i%2==0 else [(3,2),(6,1),(8,1),(9,2)]):
                for m in h[1][1:]: S.put('hrn',horn(m,round(d*E,3),.95,.02,growl=.8),i*B+a*E,.42,0,.004)
    S.chords('voc',choir,H[:8],0,B,.26,.9,v='o',v2='a',k=4,att=.15,rel=.3); S.chords('voc',choir,H[8:16],8*B,B,.24,.85,v='a',k=4,att=.2,rel=.4); S.chords('voc',choir,H[16:28],16*B,B,.3,.95,v='a',k=4,att=.12,rel=.3); S.chords('voc',choir,H[28:],28*B,B,.28,.95,v='a',k=4,att=.12,rel=.4)
    S.line('str',strings,tr(TMIN,12,2),8*B,E,.62,.9,k=3,seed=3); S.play('hrn',horn,tr(TMIN,-12,2),8*B,E,.85,.95,leg=.93,growl=.4)
    run=lambda ms:[(i,1,m) for i,m in enumerate(ms)]
    for i,ms in enumerate(((79,82,86,82,79,82,86,87,86,82,79,78),(79,81,82,84,82,81,79,77,79,74,75,78),(81,77,74,77,81,86,84,81,77,76,77,79),(81,86,89,86,81,77,76,77,81,74,76,77),(82,77,74,77,82,86,84,82,81,82,77,74),(82,84,86,87,86,84,82,81,79,77,75,74),(76,73,69,73,76,79,81,79,76,73,76,79),(81,82,81,79,76,79,81,85,88,85,81,79))): S.line('str',strings,run(ms),(16+i)*B,E,.8,.9,k=2,seed=i+20,leg=.85)
    S.play('hrn',horn,tr(TMIN,-12,2),28*B,E,.95,1.,leg=.93,growl=.8); S.line('cho',hum,tr(TMIN,0,2),28*B,E,.95,1.,v='a',k=8,seed=2); S.line('str',strings,tr(TMIN,12,2),28*B,E,.6,.95,k=3,seed=5)
    for i in range(0,36,2): S.put('drb',tom(55,.9,i%6,.9),i*B,.8); S.put('drb',stomp(.9,i%6),i*B+B,.8)
    b=S.b; kt=[k*q for k in range(144)]
    a=duck(monolow(b['bass'],150)+b['reese']*.8+send(chp(b['arp'],180),'plate',.2)*1.5,kt,.42,.11)+send(b['jig'],'plate',.22)+ctape(ccomp(b['kick']+send(b['dr'],'room',.3),th=-15,ratio=3,a=.012,r=.09),1.35)*.95
    bb=send(b['hrn'],'plate',.35)+send(b['voc'],'hall',.45)+send(b['str'],'plate',.35)+send(b['cho'],'hall',.5)+send(b['drb'],'hall',.3)
    return S,dict(boss_a=a,boss_b=bb)
def deep():
    """64 bpm, D lydian. The tune at the speed of sinking."""
    q=60/64.; B=4*q; S=Song(16*B,7)
    H=[(38,[57,61,64,68]),(38,[57,61,66,68]),(35,[54,57,61,62]),(35,[54,57,62,64]),(31,[54,59,61,62]),(31,[55,59,62,66]),(33,[54,57,59,64]),(33,[52,57,59,61])]
    H2=[(38,[54,57,62,66]),(35,[54,57,59,62]),(31,[54,59,62,64]),(33,[52,57,59,62]),(30,[54,57,61,62]),(31,[54,59,62,66]),(31,[55,58,62,64]),(38,[50,57,64,66])]
    for u,HH in enumerate((H,H2)):
        for i,(b_,v) in enumerate(HH):
            t=(u*8+i)*B
            for j,m in enumerate(v): S.put('gl',glass(m+(12 if (j+i)%3==0 else 0),B*1.5,.5,.9,i),t+j*.13,.62,(j-1.5)*.5); S.put('pad',pad(m,B,.55,1.5,2.,500),t,.7,(j-1.5)*.3)
            S.put('sub',subbass(b_,B*.95,.5,1.2,.5,.6),t,.7)
    S.play('mel',lambda m,d,v:glass(m,max(3.,d*1.8),v,.12),[(a,d,m) for a,d,m in tr(TUNE,12,2/3.)],8*B,q,.8,.75,hum=.015); S.line('voc',hum,tr(TUNE,0,2/3.),8*B,q,.16,.6,v='u',k=4,seed=3)
    S.play('mel',lambda m,d,v:glass(m,4.5,v,.05),[(2,1,88),(7,1,85),(10,1,90),(15,1,86),(18,1,83),(23,1,85),(26,1,88),(28,1,81)],0,q,.95,.65)
    S.put('metal',bowmetal(110,20,.6,3),2,.4); S.put('metal',bowmetal(164.8,16,.5,4),38,.3)
    # rhythm
    pt=[(0,2),(3,1),(6,3),(8,0),(11,2),(14,1)]; p2=[(2,3),(5,2),(8,1),(10,4),(13,3)]
    for i,(b_,v) in enumerate(H+H2):
        vv=v+[m+12 for m in v]
        for p,o in (pt if i%2==0 else p2): S.put('drop',drop(vv[o],.55+.2*(p%8==0)),(i*4+p/4)*q,.8,((o*37)%9/4-1)*.6,.006)
        for p,ve,iv in((0,.9,0),(1.5,.5,0),(2.5,.65,7),(3.5,.45,12)): S.put('bass',subbass(b_,round(.42*q,3),ve,2.,.008,.12),(i*4+p)*q,.7); 
        for p,ve,iv in((0,.8,0),(1.5,.4,0),(2.5,.6,7),(3.5,.4,12)): S.put('bass',anabass(b_+12+iv*0,round(.3*q,3),ve,350,1.2,.12),(i*4+p)*q,.32)
    S.drum('dr',lambda vel,seed:kick(44,vel,.4,.05),0,B,16,16,['7..3......5.....','7..3......5...3.'],.7); S.drum('dr',lambda vel,seed:shaker(vel,seed),0,B,16,16,['2.313.312.313.32'],.42,.4); S.drum('dr',lambda vel,seed:rim(vel,1250),0,B,16,16,['....4.......4..2'],.45,-.3); S.drum('dr',lambda vel,seed:brush(vel,seed,.5),0,B,16,16,['....4.......5...'],.5,.2)
    for i in range(0,16,4): S.put('ping',modal([1174.7,2349],[.5,.2],[1,.15],1.5,1)*.25,(i+1)*B+3*q,.5,.5)
    b=S.b; a=send(cchorus(b['gl'],wet=.5),'sea',.7)+send(b['pad'],'hall',.4)+monolow(b['sub'])*.8+send(echo(b['mel'],q*1.5,.5,.4),'sea',.7)+send(b['voc'],'sea',1.2)*2+send(b['metal'],'sea',.6)
    r=send(echo(b['drop'],q*.75,.5,.45),'hall',.35)+monolow(b['bass'])+send(b['dr'],'plate',.25)+send(echo(b['ping'],q*1.5,.55,.6),'sea',1.)*2.5
    return S,dict(deep_a=a,deep_b=ctape(r,1.15))
def ending():
    """Through-composed, 78 s, rubato. One voice -> the whole crew -> the music box."""
    # tempo map: eighth index -> seconds
    nb=36; e=np.arange(nb*6+13); base=np.full(len(e),.345)
    for a,b_,v in((0,24,.40),(24,48,.37),(48,96,.335),(96,120,.325),(120,144,.33),(138,144,.40),(144,180,.335),(180,186,.38),(186,190,.62),(190,192,.80),(192,300,.46)): base[a:b_]=v
    from scipy.ndimage import gaussian_filter1d as gf
    dt=gf(base,1.2); tt=np.concatenate([[0],np.cumsum(dt)])+.9; tm=lambda x:float(np.interp(x,np.arange(len(tt)),tt)); 
    S=Song(80.,8); S.tm=tm
    def tl(notes,off): return [(tm(a+off)-0,tm(a+off+d)-tm(a+off),m) for a,d,m in notes]
    def ply(k,fn,notes,off,g,vel,/,leg=.95,**kw):
        for a,d,m in notes: S.put(k,fn(m,round((tm(a+off+d)-tm(a+off))*leg,3),round(vel*(1.04 if a%6==0 else .92)*20)/20,**kw),tm(a+off),g,0,.006)
    def lin(k,fn,notes,off,g,vel,/,dyn=None,**kw):
        N=tl(notes,off); a0=N[0][0]; S.put(k,fn([(t-a0+.05,d*.98,m,vel*(dyn(notes[i][0]) if dyn else 1)*(1.04 if notes[i][0]%6==0 else .94)) for i,(t,d,m) in enumerate(N)],**kw),a0-.05,g)
    def chd(k,fn,H,off,g,vel,/,dyn=None,step=6,**kw):
        for i,(b_,v) in enumerate(H):
            for j,m in enumerate(v): S.put(k,fn(m,round((tm(off+(i+1)*step)-tm(off+i*step))*1.03,3),round(vel*(dyn(i) if dyn else 1),2),**kw),tm(off+i*step),g,(j-1.5)*.3,.008)
    def bas(H,off,g,vel,sub=.6):
        for i,(b_,v) in enumerate(H):
            t=tm(off+i*6); d=tm(off+i*6+6)-t; S.put('bass',upright(b_,round(d*.6,3),vel),t,g); S.put('bass',subbass(b_,round(d*.95,3),vel*sub,1.4,.05,.15),t,g*.8)
            if vel>.6: S.put('bass',upright(b_+7,round(d*.3,3),vel*.6),tm(off+i*6+3),g)
    up=lambda H,k:[(b_+k,[m+k for m in v]) for b_,v in H]
    # I. one voice, bars 0-7 (no pulse) — quiet reeds enter under bar 4
    lin('solo',hum,tr(TUNE,-5),6,1.05,.75,v='o',k=1,seed=21,br=.16); chd('harm',harmonium,[(b_,[m-5 for m in v]) for b_,v in HT][3:],24,.42,.55,ramp(.4,.8,5),att=.5,rel=.8)
    # II. bridge: fiddle + cello, guitar rocking
    o2=54; k=-5; 
    ply('gtr',lambda m,d,v:guitar(m,2.4,v),[(i*6+a,1,v[o]+k+(12 if o<2 else 0)) for i,(b_,v) in enumerate(HB) for a,o in((0,0),(1,2),(2,1),(3,3),(4,2),(5,1))],o2,.95,.5); lin('str',strings,tr(BRIDGE,k),o2,1.,.8,ramp(.7,1.1,44),k=1,seed=4); chd('harm',harmonium,[(b_,[m+k for m in v]) for b_,v in HB],o2,.42,.6); bas([(b_+k if b_+k>=28 else b_+k+12,v) for b_,v in HB],o2,.7,.55)
    lin('str',strings,[(0,6,54),(6,6,52),(12,6,50),(18,6,50),(24,6,52),(30,6,53),(36,6,54),(42,3,55),(45,3,52)],o2,.55,.6,k=2,cello=True,seed=9)
    # III. the crew hauls: accordion + voices, stomps, home key D
    o3=102; ply('acc',accordion,tr(TUNE),o3,1.,.85,reg='b'); lin('voc',hum,tr(TUNE,-12),o3,.75,.8,v='a',k=6,seed=2); chd('harm',harmonium,HT,o3,.6,.7); bas(HT,o3,.95,.85); lin('str',strings,tr(CELLO),o3,.65,.75,k=3,cello=True,seed=5)
    ply('gtr',lambda m,d,v:guitar(m,2.,v),[(i*6+a,1,v[o]+12) for i,(b_,v) in enumerate(HT) for a,o in((0,0),(1,2),(2,1),(3,3),(4,2),(5,1))],o3,.7,.5)
    for i in range(8): 
        S.put('dr',stomp(.8,i%6),tm(o3+i*6),.85); S.put('dr',clap(.6,i%6),tm(o3+i*6+3),.75); S.put('dr',chain(.5,i%6),tm(o3+i*6+3),.6,.4)
        for a in range(6): S.put('dr',brush(.35 if a%3 else .5,(i+a)%6),tm(o3+i*6+a),.5,.2)
    # IV. up a tone: everyone, choir, bells. Falls away on the borrowed chord
    o4=150; z=2; HU=up(HT,z); ply('acc',accordion,tr(TUNE,z,sel=(-1,36)),o4,1.,.95,reg='f'); lin('voc',hum,tr(TUNE,z,sel=(-1,42)),o4,1.,1.,v='a',k=9,seed=6); lin('voc',hum,tr(TUNE,z-12,sel=(-1,42)),o4,.7,.95,v='o',k=7,seed=16)
    lin('str',strings,tr(TUNE,z+12,sel=(-1,40)),o4,.55,.9,k=3,seed=7); lin('str',strings,tr(CELLO,z,sel=(0,42)),o4,.7,.9,k=3,cello=True,seed=11); chd('harm',harmonium,HU[:7],o4,.7,.8); chd('chr',choir,HU[:7],o4,.3,.9,v='a',k=4); bas(HU[:6],o4,1.05,.95)
    for i in range(6):
        S.put('dr',stomp(1.,i%6),tm(o4+i*6),.95); S.put('dr',kick(50,.7),tm(o4+i*6),.6); S.put('dr',clap(.8,i%6),tm(o4+i*6+3),.8); S.put('dr',tom(82,.7,i%6),tm(o4+i*6+5),.6); S.put('bell',modal([82.4*2,82.4*4,196*2,82.4*8],[2,1.5,1,.7],[1,.6,.4,.2],4,2)*.2,tm(o4+i*6),.5)
        for a in range(6): S.put('dr',brush(.45 if a%3 else .6,(i+a)%6),tm(o4+i*6+a),.5,.2)
    S.put('dr',tom(65,1.,1,1.2),tm(o4),.9)
    # V. music box finds the last bar by itself, and Hob's timer has the last word
    t5=tm(o4+42)+.9; S.put('box',musicbox(76+12,3.,.75),t5-.02,1.); chd('harm',harmonium,[(40,[52,59,64,68])],o4+45,.4,.45,att=1.2,rel=2.5)
    for i,(a,m) in enumerate(((1.5,76),(1.95,78),(2.45,80),(3.35,71),(5.0,88))): S.put('box',musicbox(m+12 if m<88 else 100-12,3.,.6-.05*i),t5+a,.95)
    S.put('bass',subbass(28,4.,.45,1.2,.4,1.8),t5,.6)
    b=S.b; X=[send(b['solo'],'hall',.5),send(cchorus(b['harm'],wet=.35),'plate',.35),send(b['gtr'],'plate',.3),send(b['str'],'hall',.4),send(b['acc'],'plate',.32),send(b['voc'],'hall',.55),send(b['chr'],'hall',.6),send(b['bell'],'hall',.5),monolow(b['bass']),send(ccomp(b['dr'],th=-18,ratio=3),'plate',.22)*1.8,send(cwow(b['box'],.9,9),'hall',.6)]
    m=sum(X); L=n_(79.2); m=m[:L].copy(); f=n_(3.2); m[-f:]*=(np.cos(np.linspace(0,np.pi/2,f))**2)[:,None]; S.n=L
    return S,dict(ending=m)
# ==================================================== mastering
TR=dict(title=(title,60,46,-15.5,{}),base=(base,72,28,-19,dict(base_a=-20.5,base_b=-21)),
 sill=(sill,112,26,-15,dict(sill_calm=-22,sill_pulse=-20.5,sill_drums=-20,sill_lead=-20)),
 storm=(storm,100,26,-14.5,dict(storm_calm=-21.5,storm_pulse=-19.5,storm_drums=-19,storm_lead=-20)),
 depot=(depot,108,26,-14.5,dict(depot_calm=-20.5,depot_pulse=-20.5,depot_drums=-19.5,depot_lead=-18.8)),
 boss=(boss,140,32,-13,dict(boss_a=-15.8,boss_b=-17)),deep=(deep,64,28,-18,dict(deep_a=-20,deep_b=-21.5)),ending=(ending,54,46,-16,{}))
KB=dict(title=33,ending=33,sill_drums=25,storm_drums=24,depot_drums=22,sill_calm=20,storm_calm=20,depot_calm=20,sill_pulse=21,storm_pulse=22,depot_pulse=22,sill_lead=20,storm_lead=20,depot_lead=22,base_a=26,base_b=21,deep_a=22,deep_b=24,boss_a=34,boss_b=30)
def master(x,target,solo):
    x=chp(x,28,2); x=ceq(x,('hs',9000,1.5,.7))
    if solo: x=ccomp(x*db(target-lufs(x)),th=-18,ratio=1.8,a=.03,r=.25); x=ctape(x,1.12,hf=17000,bump=.6)
    else: x=ctape(x*db(target-lufs(x)),1.05,hf=16000,bump=.3)
    x=x*db(target-lufs(x)); return climit(x,-1. if solo else -4.)
PROF=np.array([-9.5,-6,-7,-8,-9,-11,-14.5,-19,-25.]); PR=dict(deep=PROF+[2,1,0,0,0,-1,-3,-4,-5],base=PROF+[0,0,0,0,0,-1,-2,-2,-3])
def run(name):
    t0=time.time(); fn,bpm,kb,tgt,ST=TR[name]; S,stems=fn(); pre,post=.25,.5; loop=S.n/SR; files=[]; tot=0
    os.makedirs(OUT,exist_ok=True); D={}
    # one corrective curve for the whole track, measured on the balanced sum, applied to every stem
    sc={k:db(ST.get(k,tgt)-lufs(x)) for k,x in stems.items()}; bs=balance(sum(x*sc[k] for k,x in stems.items())); h=match_fir(bs,PR.get(name,PROF),.6,8); stems={k:csym(x,h) for k,x in stems.items()}
    for k,x in stems.items(): D[k]=master(x,ST.get(k,tgt),not ST)
    if ST:
        # linked limiter: gain reduction is computed on the full mix and shared by every stem
        s=sum(D.values()); y=climit(s,-1.); g=np.minimum(1,(abs(y).max(1)+1e-6)/(abs(s).max(1)+1e-6)); g=ctile(lambda q:uniform_filter1d(q,n_(.004)),g,.5); D={k:v*g[:,None] for k,v in D.items()}; s=sum(D.values()); p=abs(s).max(); 
        if p>db(-.4): D={k:v*db(-.4)/p for k,v in D.items()}; s=sum(D.values())
        L=lufs(s)
    else: L=lufs(list(D.values())[0])
    np.savez_compressed(f'{TMP}/{name}.npz',**{k:v.astype(np.float32) for k,v in D.items()})
    for k,x in D.items():
        y=np.concatenate([x[-n_(pre):],x,x[:n_(post)]]) if name!='ending' else np.concatenate([np.zeros((n_(pre),2)),x,np.zeros((n_(post),2))])
        write_ogg(f'{OUT}/{k}.ogg',y,KB.get(k,kb)*.94); files.append(f'music/{k}.ogg')
    e=dict(bpm=bpm,loopStart=pre,loopEnd=round(pre+loop,6),stems=files)
    if name=='ending': e['loop']=False
    return name,e,f"{name}: {loop:.3f}s sum {L:.1f} LUFS peak {20*np.log10(abs(sum(D.values())).max()):.1f} | "+' '.join(f'{k} {lufs(v):.1f}' for k,v in D.items())+f' | {time.time()-t0:.0f}s'
TMP='/tmp/claude-1000/s/816617195776/scratchpad/audio/stems' if os.path.isdir('/tmp/claude-1000/s/816617195776/scratchpad') else os.path.join(HERE,'.parts','stems'); os.makedirs(TMP,exist_ok=True)
def job(n):
    try: return run(n)
    except Exception: 
        import traceback; return n,None,traceback.format_exc()
if __name__=='__main__':
    from multiprocessing import get_context
    names=sys.argv[1:] or list(TR); P=os.path.join(HERE,'.parts'); os.makedirs(P,exist_ok=True); pj=f'{P}/music.json'; M=json.load(open(pj)) if os.path.exists(pj) else {}
    with get_context('spawn').Pool(min(8,len(names))) as p:
        for n,e,i in p.imap_unordered(job,names):
            print(i,flush=True)
            if e: M[n]=e
    json.dump({k:M[k] for k in TR if k in M},open(pj,'w'),indent=1)
    import manifest; manifest.build()
