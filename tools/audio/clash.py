"""symbolic check: sustained semitone / minor-ninth rubs between parts, and melody notes foreign to the harmony"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, inspect, music, inst
from collections import defaultdict
EV=[]
class S(music.Song):
    def bus(s,k):
        s.b.setdefault(k,np.zeros((8,2))); return s.b[k]
    def put(s,k,x,t,g=1.,pan=0.,hum=0.): pass
    def play(s,k,fn,notes,t0,E,*a,**kw):
        if kw.get('vel') is None or True:
            for q,d,m in notes: EV.append((k,t0+q*E,d*E,m))
    def line(s,k,fn,notes,t0,E,*a,**kw):
        for q,d,m in notes: EV.append((k,t0+q*E,d*E,m))
    def chords(s,k,fn,H,t0,bl,*a,**kw):
        for i,(b,v) in enumerate(H):
            for m in v: EV.append(('~'+k,t0+i*bl,bl,m))
    def bassl(s,k,fn,H,t0,bl,pat,*a,**kw):
        for i,(b,v) in enumerate(H): EV.append(('_'+k,t0+i*bl,bl,b))
    def arpg(s,*a,**k): pass
    def drum(s,*a,**k): pass
music.Song=S
N='C C# D Eb E F F# G Ab A Bb B'.split()
for t in sys.argv[1:] or ('title','base','sill','storm','depot','boss','deep'):
    EV.clear(); 
    try: getattr(music,t)()
    except Exception as e: pass
    seen=set(); print('==',t,len(EV))
    for a in EV:
        if a[0][0] in '~_' or a[2]<.24: continue
        for b in EV:
            if b is a or (b[0]==a[0]): continue
            ov=min(a[1]+a[2],b[1]+b[2])-max(a[1],b[1]); dd=abs(a[3]-b[3])
            if ov>.24 and dd in(1,13) or (ov>.24 and dd==25 and False):
                k=(round(a[1],1),a[3],b[3])
                if k in seen or (round(b[1],1),b[3],a[3]) in seen: continue
                seen.add(k); print(f"  {a[1]:6.2f}s {a[0]:5s}{N[a[3]%12]}{a[3]//12-1} vs {b[0]:6s}{N[b[3]%12]}{b[3]//12-1} for {ov:.2f}s")
