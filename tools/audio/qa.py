"""objective checks: python qa.py music|sfx  -> PNGs + tables in scratch"""
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dsp import *; import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
A=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),'assets/audio'); O='/tmp/claude-1000/s/816617195776/scratchpad/audio/png'; os.makedirs(O,exist_ok=True)
M=json.load(open(f'{A}/audio.json'))
BANDS=[(20,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)]
def bal(x):
    f,p=ss.welch(mono(x),SR,nperseg=8192); t=p.sum(); return [10*np.log10(p[(f>=a)&(f<b)].sum()/t+1e-9) for a,b in BANDS]
def spec(ax,x,fmax=16000,log=True):
    x=mono(x); n=4096 if len(x)>SR*4 else 1024; f,t,S=ss.spectrogram(x,SR,nperseg=n,noverlap=n//2 if len(x)>SR*20 else n*3//4); S=10*np.log10(S+1e-12); ax.pcolormesh(t,f[1:],S[1:],vmin=S.max()-75,vmax=S.max(),cmap='magma',shading='nearest',rasterized=True); ax.set_yscale('log'); ax.set_ylim(30,fmax)
def seam(x,e):
    a=n_(e['loopStart']); b=n_(e['loopEnd']); y=mono(x); k=480; j=abs(y[b-1]-y[a]); loc=np.percentile(abs(np.diff(y[b-k*4:b+k])),99) ; d=y[b:b+k]-y[a:a+k]; return j/ (loc+1e-6), 20*np.log10(d.std()/(y[a:a+k*20].std()+1e-9)+1e-9)
if sys.argv[1]=='music':
    for t,e in M['music'].items():
        if len(sys.argv)>2 and t not in sys.argv[2:]: continue
        X=[read_ogg(f'{A}/{s}') for s in e['stems']]; Y=X+([sum(fit(x,len(X[0])) for x in X)] if len(X)>1 else [])
        fig,ax=plt.subplots(len(Y),1,figsize=(18,3.6*len(Y)),squeeze=False)
        for i,x in enumerate(Y):
            nm=(e['stems']+['SUM'])[i]; ms=20*np.log10(x[:,0].std()+1e-9),; mid=(x[:,0]+x[:,1])/2; sd=(x[:,0]-x[:,1])/2; j,d=seam(x,e)
            print(f"{nm:24s} {len(x)/SR:.3f}s LUFS {lufs(x):6.1f} crest {20*np.log10(abs(x).max()/x.std()):4.1f} S/M {20*np.log10(sd.std()/mid.std()):5.1f} seam {j:.2f}/{d:.0f}dB | "+' '.join(f'{v:4.0f}' for v in bal(x)))
            spec(ax[i,0],x); ax[i,0].set_title(nm)
        plt.tight_layout(); plt.savefig(f'{O}/m_{t}.png',dpi=60); plt.close()
else:
    N=[n for n in M['sfx'] if len(sys.argv)<3 or n in sys.argv[2:]]
    for g in range(0,len(N),30):
        fig,ax=plt.subplots(5,6,figsize=(24,16)); 
        for a,n in zip(ax.flat,N[g:g+30]):
            e=M['sfx'][n]; x=read_ogg(f"{A}/{e['files'][0]}",ch=1); spec(a,x); a.set_title(f"{n} {len(x)/SR:.2f}s")
            pk=abs(x).max(); env=np.convolve(abs(x),np.ones(240)/240,'same'); ta=env.argmax()/SR*1000; b=bal(x); print(f"{n:20s} {len(x)/SR:5.2f}s crest {20*np.log10(pk/x.std()):4.1f} tpeak {ta:5.0f}ms | "+' '.join(f'{v:4.0f}' for v in b)+(' seam %.2f/%.0f'%seam(x,e) if e['loop'] else ''))
        plt.tight_layout(); plt.savefig(f'{O}/s_{g//30}.png',dpi=55); plt.close()
