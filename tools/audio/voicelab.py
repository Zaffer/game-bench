"""Proxy listening: f0 / centroid / tilt / rate for candidate voices."""
import sys, numpy as np, scipy.signal as ss
from concurrent.futures import ThreadPoolExecutor
def f0track(x,sr=24000):
    n=1200;h=360;out=[]
    for i in range(0,len(x)-n,h):
        w=x[i:i+n]*np.hanning(n)
        if np.sqrt(np.mean(w**2))<.01: continue
        r=np.fft.irfft(abs(np.fft.rfft(w,4096))**2); r/=r[0]+1e-9
        lo,hi=sr//420,sr//55
        k=lo+np.argmax(r[lo:hi])
        if r[k]>.45: out.append(sr/k)
    return np.array(out) if out else np.array([0.])
def measure(x,sr=24000,text=''):
    f=f0track(x,sr); fr,p=ss.welch(x,sr,nperseg=2048)
    c=(fr*p).sum()/p.sum(); hi=10*np.log10(p[fr>4000].sum()/p.sum())
    e=ss.hilbert; 
    return dict(f0=float(np.median(f)),f0sd=float(np.std(12*np.log2(np.maximum(f,1)/max(np.median(f),1)))),cent=float(c),hf=float(hi),
      wps=len(text.split())/(len(x)/sr),dur=len(x)/sr)
if __name__=='__main__':
    from kokoro_onnx import Kokoro
    k=Kokoro('downloads/kokoro-v1.0.onnx','downloads/voices-v1.0.bin')
    T="I have buried better pilots than you in worse weather. Sit down, eat something, and tell me what you saw out there."
    vs=[v for v in sorted(k.get_voices()) if v[0] in 'ab' or v in('ff_siwis','if_sara','im_nicola','ef_dora','em_alex','pf_dora','pm_alex','hm_omega')]
    for v in vs:
        a,sr=k.create(T,voice=v,lang='en-gb'); m=measure(a,sr,T)
        print(f"{v:12s} f0 {m['f0']:5.0f} sd {m['f0sd']:4.1f} cent {m['cent']:5.0f} hf {m['hf']:5.1f} wps {m['wps']:.2f}")
