"""TENDERHOOK DSP kit. Everything the game sounds like is made from this file: no samples."""
import numpy as np, scipy.signal as ss, subprocess, os
from numba import njit
SR=48000
TAU=2*np.pi
def rng(seed=0): return np.random.default_rng(seed)
def db(x): return 10**(np.asarray(x)/20)
def n_(d,sr=SR): return int(round(d*sr))
def T(d,sr=SR): return np.arange(n_(d,sr))/sr
def midi(m): return 440*2**((np.asarray(m,float)-69)/12)
def fit(x,n):
    if len(x)>=n: return x[:n]
    return np.concatenate([x,np.zeros((n-len(x),)+x.shape[1:])])
def mix(*xs):
    n=max(len(x) for x in xs); o=np.zeros((n,)+xs[0].shape[1:])
    for x in xs: o[:len(x)]+=x
    return o
def at(x,t,total=None,sr=SR):
    k=n_(t,sr); y=np.concatenate([np.zeros((k,)+x.shape[1:]),x])
    return y if total is None else fit(y,n_(total,sr))
def st(x,pan=0.):
    a=(pan+1)*np.pi/4
    return np.stack([x*np.cos(a),x*np.sin(a)],1)*np.sqrt(2)*.7071*1.0
def mono(x): return x.mean(1) if x.ndim>1 else x
# ---------- oscillators ----------
def phase(f,n,ph=0.,sr=SR):
    f=np.broadcast_to(np.asarray(f,float),(n,)); return ph+np.cumsum(f)/sr
def sine(f,d,ph=0.,sr=SR):
    n=n_(d,sr); return np.sin(TAU*phase(f,n,ph,sr))
@njit(cache=True,fastmath=True)
def _blep(ph,dt,pw,kind):
    n=len(ph); o=np.empty(n)
    def pb(t,d):
        if t<d: 
            t=t/d; return t+t-t*t-1.
        if t>1.-d:
            t=(t-1.)/d; return t*t+t+t+1.
        return 0.
    for i in range(n):
        t=ph[i]%1.; d=max(dt[i],1e-9)
        if kind==0: o[i]=2*t-1-pb(t,d)
        else:
            v=1. if t<pw[i] else -1.
            o[i]=v+pb(t,d)-pb((t-pw[i])%1.,d)-(2*pw[i]-1)
    return o
def saw(f,d,ph=0.,sr=SR):
    n=n_(d,sr); f=np.broadcast_to(np.asarray(f,float),(n,)).copy(); return _blep(phase(f,n,ph,sr),f/sr,np.zeros(n)+.5,0)
def pulse(f,d,pw=.5,ph=0.,sr=SR):
    n=n_(d,sr); f=np.broadcast_to(np.asarray(f,float),(n,)).copy(); p=np.broadcast_to(np.asarray(pw,float),(n,)).copy()
    return _blep(phase(f,n,ph,sr),f/sr,p,1)
def tri(f,d,ph=0.,sr=SR):
    n=n_(d,sr); p=phase(f,n,ph,sr)*TAU; o=np.zeros(n); f0=np.max(f)
    for k in range(1,16,2):
        if k*f0>sr*.45: break
        o+=(-1)**((k-1)//2)*np.sin(k*p)/k**2
    return o*8/np.pi**2
def supersaw(f,d,det=.12,v=5,seed=0,sr=SR):
    r=rng(seed); n=n_(d,sr); o=np.zeros((n,2))
    for i in range(v):
        s=(i/(v-1)*2-1) if v>1 else 0
        o+=st(saw(np.asarray(f)*2**(s*det/12),d,r.random(),sr),s*.8)
    return o/np.sqrt(v)
def white(d,seed=0,sr=SR): return rng(seed).standard_normal(n_(d,sr))*.33
def pink(d,seed=0,sr=SR):
    n=n_(d,sr); X=np.fft.rfft(rng(seed).standard_normal(n)); f=np.fft.rfftfreq(n,1/sr); f[0]=f[1]
    X/=np.sqrt(f/20+.2); x=np.fft.irfft(X,n); return x/np.std(x)*.25
def brown(d,seed=0,sr=SR):
    n=n_(d,sr); X=np.fft.rfft(rng(seed).standard_normal(n)); f=np.fft.rfftfreq(n,1/sr)
    X/=(f+15); X[f<18]*=0; x=np.fft.irfft(X,n); return x/np.std(x)*.25
def smoothrand(d,rate,seed=0,sr=SR):
    """slow random curve in ~[-1,1]"""
    n=n_(d,sr); k=max(4,int(d*rate)+4); p=rng(seed).uniform(-1,1,k)
    from scipy.interpolate import CubicSpline
    return np.clip(CubicSpline(np.arange(k),p)(np.linspace(0,k-1,n)),-1.3,1.3)
def smoothloop(n,rate_cycles,seed=0):
    """slow periodic random curve over n samples"""
    r=rng(seed); t=np.arange(n)/n*TAU; o=np.zeros(n)
    for k in range(1,rate_cycles+1): o+=np.cos(k*t+r.uniform(0,TAU))*r.uniform(.4,1)/np.sqrt(k)
    return o/np.max(abs(o))
# ---------- envelopes ----------
def exp_(d,tau,a=.001,sr=SR):
    t=T(d,sr); return np.exp(-t/tau)*np.minimum(1,t/max(a,1e-5))
def adsr(d,a,dc,s,r,sr=SR,curve=3.):
    n=n_(d,sr); t=np.arange(n)/sr; e=np.where(t<a,t/max(a,1e-5),s+(1-s)*np.exp(-(t-a)/max(dc/curve,1e-4)))
    rel=np.clip((d-t)/max(r,1e-5),0,1); return e*(rel**1.5)
def seg(pts,d,sr=SR,exp=False):
    t=T(d,sr); x=[p[0] for p in pts]; y=[p[1] for p in pts]
    return np.exp(np.interp(t,x,np.log(np.maximum(y,1e-5)))) if exp else np.interp(t,x,y)
def fade(x,i=.002,o=.01,sr=SR):
    x=x.copy(); a=min(n_(i,sr),len(x)); b=min(n_(o,sr),len(x))
    sh=(-1,)+(1,)*(x.ndim-1)
    if a: x[:a]*=(.5-.5*np.cos(np.pi*np.arange(a)/a)).reshape(sh)
    if b: x[-b:]*=(.5+.5*np.cos(np.pi*np.arange(1,b+1)/b)).reshape(sh)
    return x
# ---------- filters ----------
@njit(cache=True,fastmath=True)
def _svf(x,g,k,mode):
    n=len(x); o=np.empty(n); a=0.; b=0.
    for i in range(n):
        gi=g[i]; ki=k[i]; h=1./(1.+gi*(gi+ki))
        v3=x[i]-b; v1=h*a+gi*h*v3; v2=b+gi*v1
        a=2*v1-a; b=2*v2-b
        if mode==0:o[i]=v2
        elif mode==1:o[i]=v1*ki
        else:o[i]=x[i]-ki*v1-v2
    return o
def svf(x,fc,q=.7,mode='lp',sr=SR):
    if x.ndim>1: return np.stack([svf(x[:,c],fc,q,mode,sr) for c in range(x.shape[1])],1)
    n=len(x); fc=np.clip(np.broadcast_to(np.asarray(fc,float),(n,)),10,sr*.46)
    return _svf(x.astype(float),np.tan(np.pi*fc/sr),np.broadcast_to(1/np.asarray(q,float),(n,)).astype(float).copy(),dict(lp=0,bp=1,hp=2)[mode])
def lp4(x,fc,q=.9,sr=SR): return svf(svf(x,fc,.6,'lp',sr),fc,q,'lp',sr)
def but(x,fc,kind='lowpass',o=2,sr=SR):
    return ss.sosfilt(ss.butter(o,fc,kind,fs=sr,output='sos'),x,axis=0)
def lp(x,f,o=2,sr=SR): return but(x,min(f,sr*.48),'lowpass',o,sr)
def hp(x,f,o=2,sr=SR): return but(x,f,'highpass',o,sr)
def bp(x,a,b,o=2,sr=SR): return but(x,[a,min(b,sr*.48)],'bandpass',o,sr)
def _rbj(kind,f,g,q,sr):
    A=10**(g/40); w=TAU*f/sr; c=np.cos(w); s=np.sin(w); al=s/(2*q)
    if kind=='pk': b=[1+al*A,-2*c,1-al*A]; a=[1+al/A,-2*c,1-al/A]
    else:
        r=2*np.sqrt(A)*al; sg=1 if kind=='ls' else -1
        b=[A*((A+1)-sg*(A-1)*c+r),sg*2*A*((A-1)-sg*(A+1)*c),A*((A+1)-sg*(A-1)*c-r)]
        a=[(A+1)+sg*(A-1)*c+r,-sg*2*((A-1)+sg*(A+1)*c),(A+1)+sg*(A-1)*c-r]
    return np.array(b)/a[0],np.array(a)/a[0]
def eq(x,*bands,sr=SR):
    """bands: ('pk'|'ls'|'hs', f, gain_db, q)"""
    for k,f,g,q in bands:
        b,a=_rbj(k,f,g,q,sr); x=ss.lfilter(b,a,x,axis=0)
    return x
# ---------- dynamics / colour ----------
def sat(x,drive=1.5,asym=0.): 
    y=np.tanh(x*drive+asym)-np.tanh(asym); return y/np.tanh(drive)
def os_sat(x,drive=2.,asym=0.,k=4):
    """oversampled saturation"""
    u=ss.resample_poly(x,k,1,axis=0); return fit(ss.resample_poly(sat(u,drive,asym),1,k,axis=0),len(x))
def tape(x,drive=1.2,sr=SR,hf=12000,bump=2.):
    y=eq(x,('hs',5000,4,.7),sr=sr); y=os_sat(y,drive,.04); y=eq(y,('hs',5000,-4.5,.7),('pk',90,bump,.8),sr=sr); return lp(y,hf,1,sr)
@njit(cache=True,fastmath=True)
def _comp(d,th,ratio,at_,rl,knee):
    n=len(d); g=np.empty(n); e=0.
    for i in range(n):
        l=20*np.log10(d[i]+1e-9); o=l-th
        if o<-knee: r=0.
        elif o>knee: r=o*(1-1/ratio)
        else: r=(1-1/ratio)*(o+knee)**2/(4*knee)
        c=at_ if r>e else rl
        e=c*e+(1-c)*r; g[i]=e
    return g
def comp(x,th=-18,ratio=3,a=.01,r=.15,makeup=0,knee=6,sr=SR,side=None,det=None):
    s=side if side is not None else x
    d=np.max(abs(s),1) if s.ndim>1 else abs(s)
    g=_comp(d.astype(float),th,ratio,np.exp(-1/(a*sr)),np.exp(-1/(r*sr)),knee)
    g=db(makeup-g); return x*(g[:,None] if x.ndim>1 else g)
def limit(x,ceil=-1.,look=.0025,rel=.06,sr=SR):
    c=db(ceil); d=np.max(abs(x),1) if x.ndim>1 else abs(x); k=n_(look,sr)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    p=maximum_filter1d(d,2*k+1); need=np.minimum(1,c/np.maximum(p,1e-9))
    g=_relmin(need,np.exp(-1/(rel*sr))); g=uniform_filter1d(g,k+1)
    y=x*(g[:,None] if x.ndim>1 else g); return np.clip(y,-c,c)
@njit(cache=True)
def _relmin(n,c):
    o=np.empty(len(n)); g=1.
    for i in range(len(n)):
        g=min(n[i],1-(1-g)*c); o[i]=g
    return o
def transient(x,amt=6.,sr=SR):
    d=np.max(abs(x),1) if x.ndim>1 else abs(x)
    f=ss.lfilter([1-np.exp(-1/(.002*sr))],[1,-np.exp(-1/(.002*sr))],d); s=ss.lfilter([1-np.exp(-1/(.03*sr))],[1,-np.exp(-1/(.03*sr))],d)
    g=db(np.clip((f-s)/(s+f+1e-5),0,1)*amt); return x*(g[:,None] if x.ndim>1 else g)
@njit(cache=True,fastmath=True)
def _vdelay(x,pos):
    n=len(x); o=np.zeros(len(pos))
    for i in range(len(pos)):
        p=pos[i]; k=int(np.floor(p)); f=p-k
        if k<1 or k>n-3: continue
        a,b,c,d=x[k-1],x[k],x[k+1],x[k+2]
        o[i]=((((d-a)*.5+(b-c)*1.5)*f+(a-2.5*b+2*c-.5*d))*f+(c-a)*.5)*f+b
    return o
def warp(x,pos):
    if x.ndim>1: return np.stack([_vdelay(x[:,c].astype(float),pos) for c in range(x.shape[1])],1)
    return _vdelay(x.astype(float),pos)
def pitchshift_rs(x,semi):
    """resample: pitch AND formants AND time"""
    r=2**(semi/12); return warp(x,np.arange(int(len(x)/r)-3)*r+1)
def wow(x,depth_ms=.6,rate=.7,flut_ms=.05,frate=7.,seed=0,sr=SR):
    n=len(x); d=n/sr; r=rng(seed); t=np.arange(n)/sr
    off=depth_ms*sr/1000*(1+smoothrand(d,rate*2,seed)[:n] if d>.5 else 1)+flut_ms*sr/1000*np.sin(TAU*frate*t+r.uniform(0,6))
    return warp(x,np.arange(n)-off)
def chorus(x,ms=12,dep=2.,rate=.5,wet=.5,sr=SR,loopn=None):
    """mono -> stereo or stereo -> stereo; if loopn, rate is snapped to loop period"""
    n=len(x); t=np.arange(n)/sr
    if loopn: rate=max(1,round(rate*loopn/sr))*sr/loopn
    if x.ndim==1: x=np.stack([x,x],1)
    o=[]
    for c in range(2):
        w=sum(warp(x[:,c],np.arange(n)-(ms+dep*np.sin(TAU*rate*t+c*np.pi/2+k*2.1)+k*4.3)*sr/1000) for k in range(2))*.7
        o.append(x[:,c]*(1-wet*.5)+w*wet)
    return np.stack(o,1)
# ---------- space ----------
def ir(rt=2.,pre=.015,bright=6000,seed=0,early=10,size=.03,low=1.2,sr=SR,dens=1.):
    """stereo synthesised room: early taps + multiband decaying noise"""
    n=n_(rt*1.15+pre,sr); o=np.zeros((n,2)); r=rng(seed); t=np.arange(n)/sr
    bands=[(40,250,low),(250,1000,1.),(1000,3000,.8),(3000,8000,.5),(8000,16000,.28)]
    for c in range(2):
        w=r.standard_normal(n)
        for lo,hi,m in bands:
            if lo>=sr*.45: continue
            tau=rt*m/6.91
            o[:,c]+=bp(w,lo,min(hi,sr*.45),2,sr)*np.exp(-t/tau)
        o[:,c]*=1-np.exp(-t/max(.004,size*.7))
        for _ in range(early):
            k=int((pre*.2+r.random()**1.3*size)*sr); 
            if k<n: o[k,c]+=r.choice([-1,1])*r.uniform(2,6)*np.exp(-k/sr/size)
    o=np.concatenate([np.zeros((n_(pre,sr),2)),o]); o=lp(o,min(bright,sr*.45),1,sr); o=hp(o,60,1,sr)
    return o/np.sqrt((o**2).sum()/2)
def rev(x,h,wet=.3,dry=1.,tail=True):
    if x.ndim==1: xs=np.stack([x,x],1)
    else: xs=x
    w=np.stack([ss.fftconvolve(xs[:,c],h[:,c]) for c in range(2)],1)
    if not tail: w=w[:len(x)]
    return mix(xs*dry,w*wet)
def rev1(x,h,wet=.3,dry=1.): return mix(x*dry,ss.fftconvolve(x,h[:,0])*wet)
# ---------- physical models ----------
@njit(cache=True,fastmath=True)
def _ks(exc,n,per,damp,fb,stiff):
    L=int(per)+4; buf=np.zeros(L); o=np.zeros(n); w=0; z=0.; ap=0.; apx=0.
    D=per-.5-(stiff*.0)
    for i in range(n):
        p=w-D
        while p<0:p+=L
        k=int(p); f=p-k; s=buf[k%L]*(1-f)+buf[(k+1)%L]*f
        z=s*(1-damp)+z*damp
        y=-stiff*z+apx+stiff*ap; apx=z; ap=y
        v=y*fb+(exc[i] if i<len(exc) else 0.)
        buf[w]=v; w=(w+1)%L; o[i]=v
    return o
def pluck(f,d,t60=2.,bright=.6,pick=.18,seed=0,stiff=.0,sr=SR):
    per=sr/f; m=int(per); e=rng(seed).uniform(-1,1,m+2); e=lp(np.concatenate([e,e]),800+bright*9000,1,sr)[m:][:m+2]
    k=max(1,int(per*pick)); e=e-np.concatenate([np.zeros(k),e])[:len(e)]
    dmp=np.clip(.5-.42*bright,.02,.9); 
    # compensate loop filter delay
    fb=10**(-3*per/sr/t60); dl=dmp/(1-dmp)
    x=_ks(e,n_(d,sr),per-dl-.5,dmp,fb,stiff); return x/(np.max(abs(x))+1e-9)
def modal(freqs,decays,amps,d,seed=0,sr=SR,click=0.):
    n=n_(d,sr); t=np.arange(n)/sr; r=rng(seed); o=np.zeros(n)
    for f,k,a in zip(freqs,decays,amps):
        if f<sr*.46: o+=a*np.exp(-t/k)*np.sin(TAU*f*t+r.uniform(0,.6))
    if click: o+=click*hp(white(d,seed+1,sr),2000,1,sr)*np.exp(-t/.0012)
    return o
def metal(f0,d,n=14,seed=0,dec=.4,spread=1.,bright=1.,sr=SR):
    """struck-plate inharmonic modes"""
    r=rng(seed); k=np.arange(1,n+1); fr=f0*(k**1.32)*(1+.12*spread*r.uniform(-1,1,n))
    dc=dec/(1+.35*k)*r.uniform(.6,1.4,n); am=r.uniform(.3,1,n)/k**(1.1-.5*bright)
    return modal(fr,dc,am,d,seed,sr)
@njit(cache=True,fastmath=True)
def _bow(f,vb,pb,n,sr,noise,damp):
    L=int(sr/20.); nb=np.zeros(L); br=np.zeros(L); w=0; o=np.zeros(n); lpn=0.
    for i in range(n):
        per=sr/f[i]-1.; bn=per*.13; bb=per-bn
        a=w-bn; a+=L*(a<0); k=int(a); q=a-k; n1=nb[k%L]*(1-q)+nb[(k+1)%L]*q
        a=w-bb; a+=L*(a<0); k=int(a); q=a-k; b1=br[k%L]*(1-q)+br[(k+1)%L]*q
        lpn=lpn*damp+(1-damp)*(-b1*.985); vn=-n1; vs=lpn+vn; dv=vb[i]*(1+noise[i])-vs
        t=abs((dv+.001)*(5.-4.*pb[i]))+.75; r=t**-4; r=min(1.,r); fv=dv*r
        nb[w]=lpn+fv; br[w]=vn+fv; w=(w+1)%L; o[i]=b1
    return o
def bowed(f,d,vel=.2,press=.55,seed=0,damp=.35,sr=SR,env=None):
    n=n_(d,sr); f=np.broadcast_to(np.asarray(f,float),(n,)).copy()
    e=np.ones(n) if env is None else env
    x=_bow(f,vel*e,np.full(n,press),n,sr,lp(white(d,seed,sr),3000,1,sr)*.25,damp)
    return x/(np.max(abs(x))+1e-9)
def reed(f,d,br=1.,seed=0,sr=SR,vib=0.):
    """free reed (harmonium/accordion): pulse-ish spectrum with formant shelf; f scalar or array"""
    n=n_(d,sr); r=rng(seed); t=np.arange(n)/sr
    f=np.asarray(f,float)*(1+.0007*smoothrand(d,3,seed,sr)[:n] if d>.05 else 1)
    if vib: f=f*(1+vib*np.sin(TAU*5.1*t+r.uniform(0,6)))
    p=phase(f,n,r.random(),sr)*TAU; fm=float(np.max(f)); o=np.zeros(n)
    K=int(min(40,sr*.42/fm)); 
    for k in range(1,K+1):
        a=(abs(np.sin(np.pi*k*.22))+.12)/k**(1.25-.35*br)
        ff=k*fm; a*=1+1.2*np.exp(-((ff-900)/500)**2)+.8*np.exp(-((ff-2400)/800)**2)
        a/=1+(ff/6500)**2
        o+=a*np.sin(k*p+k*k*.1)
    return o/2.2
VOWEL=dict(a=[(730,1.,90),(1090,.55,110),(2440,.2,150),(3300,.12,200)],o=[(500,1.,80),(850,.45,90),(2500,.09,150),(3300,.06,200)],
  u=[(320,1.,70),(700,.22,80),(2400,.04,150),(3200,.03,200)],m=[(250,1.,60),(1000,.06,100),(2200,.03,150),(3000,.01,200)],e=[(500,1,80),(1750,.4,120),(2500,.25,150),(3400,.12,200)])
def sing(f,d,v='a',seed=0,sr=SR,vib=.006,breath=.05,v2=None):
    """one wordless singer. f scalar/array"""
    n=n_(d,sr); r=rng(seed); t=np.arange(n)/sr
    vr=r.uniform(4.7,5.8); on=np.clip((t-.25)/.6,0,1)
    f=np.asarray(f,float)*2**(r.normal(0,.05)/12)*(1+vib*on*np.sin(TAU*vr*t+r.uniform(0,6))+.0025*(smoothrand(d,5,seed+7,sr)[:n] if d>.1 else 0))
    g=saw(f,d,r.random(),sr); g=lp(g,2200,1,sr)+breath*white(d,seed+3,sr)
    sc=r.uniform(.94,1.07)
    def fm(vv):
        o=np.zeros(n)
        for F,a,b in VOWEL[vv]: o+=a*svf(g,F*sc,F*sc/b*.8,'bp',sr)
        return o
    x=fm(v)
    if v2: m=np.clip(t/d*1.4-.2,0,1); x=x*(1-m)+fm(v2)*m
    return x
# ---------- io ----------
def lufs(x,sr=SR):
    import pyloudnorm as p
    n=int(sr*.5)
    if len(x)<n: x=np.concatenate([x,np.zeros((n-len(x),)+x.shape[1:])])
    m=p.Meter(sr) 
    return float(m.integrated_loudness(x))
def norm(x,peak=-1.): return x/(np.max(abs(x))+1e-9)*db(peak)
def write_ogg(path,x,kbps=48,sr=SR,app='audio',vbr=True):
    os.makedirs(os.path.dirname(path),exist_ok=True); ch=1 if x.ndim==1 else x.shape[1]
    p=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac',str(ch),'-i','-','-c:a','libopus','-b:a',f'{kbps}k','-vbr','on' if vbr else 'off','-compression_level','10','-application',app,'-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',path],input=np.asarray(x,np.float32).tobytes(),capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr.decode())
def read_ogg(path,sr=SR,ch=None):
    a=['ffmpeg','-loglevel','error','-i',path,'-ar',str(sr)]+(['-ac',str(ch)] if ch else [])+['-f','f32le','-']
    c=ch or int(subprocess.run(['ffprobe','-v','error','-show_entries','stream=channels','-of','csv=p=0',path],capture_output=True).stdout.split()[0])
    x=np.frombuffer(subprocess.run(a,capture_output=True).stdout,np.float32); return x.reshape(-1,c) if c>1 else x
# ---------- match EQ ----------
OCT=[35,85,175,355,710,1410,2830,5660,11300]
def balance(x,sr=SR):
    """energy per octave band, dB relative to total"""
    f,p=ss.welch(mono(x),sr,nperseg=min(8192,len(x))); t=p.sum()+1e-20
    return np.array([10*np.log10(p[(f>=c/1.42)&(f<c*1.42)].sum()/t+1e-9) for c in OCT])
def match_fir(b,target,strength=.7,cap=10,taps=4096,sr=SR):
    """minimum-phase FIR nudging a measured balance towards a target one"""
    g=np.asarray(target,float)-b; w=10**(np.asarray(target)/10); g=np.clip((g-np.sum(g*w)/w.sum())*strength,-cap,cap)
    f=np.fft.rfftfreq(taps,1/sr); G=np.interp(np.log2(np.maximum(f,20)),np.log2(OCT),g)
    L=np.concatenate([G,G[-2:0:-1]])*np.log(10)/20; c=np.fft.ifft(L).real; c[1:taps//2]*=2; c[taps//2+1:]=0
    h=np.fft.ifft(np.exp(np.fft.fft(c))).real[:taps//2]; h[taps//4:]*=np.hanning(taps//2)[taps//4:]; return h
