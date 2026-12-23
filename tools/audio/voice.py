#!/usr/bin/env python
"""TENDERHOOK voice director.
  tools/audio/.venv/bin/python tools/audio/voice.py [--lines src/story/voice-lines.json] [--out assets/audio/voice]
        [--only id,id] [--force] [--qa] [--jobs 8] [--keep]
lines: [{"id","who","text","say"?,"speed"?,"fx"?}]
 say : respelling. Also understands [0.6] = silence of 0.6 s, and [word](/fəˈnɛmɪks/) misaki phoneme overrides.
 fx  : radio|room|dead|qm|none (defaults per character)
Kokoro-82M (Apache-2.0) + our own DSP. Incremental: .cache/voice/<hash>.ogg."""
import sys,os,json,re,hashlib,shutil,argparse,time,warnings; warnings.filterwarnings('ignore')
os.environ.setdefault('OMP_NUM_THREADS','4')
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0,HERE)
import numpy as np
import dsp
from dsp import *
VSR=24000; VERSION=7
# blend = kokoro style embeddings; semi = resample shift (pitch+formant, timing compensated); spd = base rate
CAST={
 'pym':   dict(blend={'bf_emma':.4,'bf_isabella':.2,'af_kore':.18,'bm_lewis':.22},semi=-2.9,spd=.86,gb=1,fx='room',age=1.,eq=[('pk',230,2.5,.8),('hs',6500,-3,.7)],gap=.34),
 'tam':   dict(blend={'af_bella':.45,'bf_alice':.3,'if_sara':.25},semi=-.9,spd=1.1,gb=1,fx='room',eq=[('pk',260,2,.8),('pk',2800,2,1)],gap=.16,drive=1.5),
 'quill': dict(blend={'af_nicole':.55,'bf_emma':.3,'bf_lily':.15},semi=-.8,spd=.92,gb=1,fx='room',eq=[('ls',200,3,.7),('hs',7000,2.5,.7)],gap=.36),
 'tutt':  dict(blend={'bm_george':.5,'bm_fable':.32,'am_puck':.18},semi=-1.2,spd=.93,gb=1,fx='room',eq=[('pk',140,3,.9),('pk',3200,1.5,1)],gap=.26),
 'wick':  dict(blend={'am_michael':.5,'bm_lewis':.3,'am_onyx':.2},semi=.4,spd=.87,gb=1,fx='dead',hoarse=1.,eq=[],gap=.36),
 'dobbs': dict(blend={'am_liam':.45,'am_puck':.3,'bm_daniel':.25},semi=2.0,spd=1.04,gb=1,fx='dead',eq=[],gap=.16),
 'hob':   dict(blend={'am_fenrir':.45,'bm_fable':.25,'am_onyx':.3},semi=-5.2,spd=.95,gb=1,fx='oven',eq=[],gap=.3),
 'qm':    dict(blend={'af_alloy':.4,'bm_daniel':.35,'af_nova':.25},semi=-.3,spd=.92,gb=1,fx='qm',eq=[],gap=.3),
 'system':dict(blend={'af_sarah':.5,'bf_isabella':.5},semi=.3,spd=1.02,gb=1,fx='system',eq=[],gap=.18),
 'c1':    dict(blend={'am_adam':.5,'bm_daniel':.5},semi=0,spd=1.05,gb=1,fx='dead',eq=[],gap=.12),
 'c2':    dict(blend={'af_nova':.5,'bf_lily':.5},semi=0,spd=1.05,gb=1,fx='dead',eq=[],gap=.12),
 'c3':    dict(blend={'am_onyx':.55,'bm_lewis':.45},semi=-1.6,spd=1.02,gb=1,fx='dead',eq=[],gap=.12),
 'c4':    dict(blend={'af_jessica':.45,'bf_alice':.3,'ef_dora':.25},semi=.9,spd=1.,gb=1,fx='dead',eq=[],gap=.12),
 'c5':    dict(blend={'am_eric':.6,'pm_alex':.4},semi=1.2,spd=1.05,gb=0,fx='dead',eq=[],gap=.12),
 'c6':    dict(blend={'af_kore':.6,'pf_dora':.4},semi=-1.5,spd=1.03,gb=1,fx='dead',eq=[],gap=.12),
}
LEX={ # names the G2P gets wrong
 'Oyelaran':'ˌɔɪəlˈɑːɹæn','Halloran':'hˈaləɹən','Tamsin':'tˈamzɪn','Tenderhook':'tˈɛndəhˌʊk',"Tenderhook's":'tˈɛndəhˌʊks','Tutt':'tˈʌt','Pym':'pˈɪm','Quartermaster':'kwˈɔːtəmˌɑːstə',
}
_K=None;_G=None
def models():
    global _K,_G
    if _K is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        from misaki import en,espeak
        o=ort.SessionOptions(); o.intra_op_num_threads=4; o.inter_op_num_threads=1
        s=ort.InferenceSession(f'{HERE}/downloads/kokoro-v1.0.onnx',o,providers=['CPUExecutionProvider'])
        _K=Kokoro.from_session(s,f'{HERE}/downloads/voices-v1.0.bin')
        _G={b:en.G2P(trf=False,british=bool(b),fallback=espeak.EspeakFallback(british=bool(b))) for b in(0,1)}
    return _K,_G
def phon(text,gb):
    K,G=models()
    for w,p in LEX.items(): text=re.sub(rf'(?<![\[\w]){re.escape(w)}(?!\w|\]\()',f'[{w}](/{p}/)',text)
    text=text.replace('’',"'").replace('–','—')
    return G[gb](text)[0].strip()
def say(ph,blend,speed):
    K,_=models(); tk=K.tokenizer.tokenize(ph)
    if not tk: return np.zeros(100)
    V=sum(w*K.get_voice_style(v).reshape(510,1,256) for v,w in blend.items())/sum(blend.values())
    idx=int(np.clip(len(tk),45,300))        # short lines borrow the prosody style of a longer one
    a,_d=K._infer(tk,V[idx].astype(np.float32),float(np.clip(speed,.5,2.)))
    return np.asarray(a,float).ravel()
def trim(x,th=-44,pad=.03):
    e=np.sqrt(np.convolve(x**2,np.ones(240)/240,'same')); k=np.where(e>e.max()*db(th+6))[0]
    if len(k)==0: return x
    p=int(pad*VSR); return fade(x[max(0,k[0]-p):k[-1]+p*3],.004,.05,VSR)
def uncap(t): # Hob shouts; the G2P must not spell him out
    if not t.isupper(): return t
    t=re.sub(r'(^|[.!?…]\s+)([a-z])',lambda m:m[1]+m[2].upper(),t.lower()); return re.sub(r'\bi\b','I',t)
def dry(line):
    c=CAST[line['who']]; text=uncap(line.get('say') or line['text']); r=2**(c['semi']/12)
    spd=c['spd']*float(line.get('speed') or 1)/r
    out=[]
    for part in re.split(r'(\[\d*\.?\d+\])',text):
        if re.fullmatch(r'\[\d*\.?\d+\]',part): out.append(np.zeros(int(float(part[1:-1])*VSR))); continue
        if not part.strip(): continue
        # sentence-wise for characterful pauses, but glue very short sentences together
        sents=re.split(r'(?<=[.!?…])\s+(?=[\["“‘A-Z0-9])',part.strip()); g=[]
        for s in sents:
            if g and (len(g[-1])<22 or len(s)<14) and len(g[-1])+len(s)<220: g[-1]+=' '+s
            else: g.append(s)
        for i,s in enumerate(g):
            a=trim(say(phon(s,c['gb']),c['blend'],spd))
            if c['semi']: a=pitchshift_rs(a,c['semi'])
            if i: out.append(np.zeros(int(c['gap']*VSR/max(.6,float(line.get('speed') or 1)))))
            out.append(a)
    return np.concatenate(out) if out else np.zeros(2400)
def env_follow(x,ms=20): 
    k=np.exp(-1/(ms*.001*VSR)); import scipy.signal as ss; return ss.lfilter([1-k],[1,-k],abs(x))
def character(x,c,seed):
    n=len(x); t=np.arange(n)/VSR; d=n/VSR
    if c.get('age'):    # 68 years and a cannula: slow tremor, a little grain
        w=.00016*VSR*np.sin(TAU*4.6*t+smoothrand(d+.1,2,seed,VSR)[:n]*1.5)+.0002*VSR*smoothrand(d+.1,3,seed+1,VSR)[:n]
        x=warp(x,np.arange(n)-3-w-8); x*=1+.05*np.sin(TAU*4.6*t+1)
        x=x+.10*bp(white(d+.1,seed,VSR)[:n],1800,6500,1,VSR)*env_follow(x)*6*.5
    if c.get('hoarse'):
        e=env_follow(x,8); x=.8*x+.35*np.sign(x)*abs(x)**.7*.4+ .9*bp(white(d+.1,seed,VSR)[:n],1200,5200,1,VSR)*e
        x*=1+.22*np.sin(np.pi*np.cumsum(110+20*smoothrand(d+.1,6,seed+2,VSR)[:n])/VSR*2)
    if c.get('drive'): x=os_sat(x/ (abs(x).max()+1e-9),c['drive'])
    return eq(x,*c['eq'],sr=VSR) if c['eq'] else x
_IR={}
def room(k):
    if k not in _IR:
        a=dict(cabin=dict(rt=.32,pre=.004,bright=4500,size=.012,early=14,seed=3),tiny=dict(rt=.16,pre=.002,bright=7000,size=.006,early=18,seed=9),oven=dict(rt=.5,pre=.002,bright=3000,size=.008,early=22,seed=5))[k]
        _IR[k]=ir(sr=VSR,**a)
    return _IR[k]
def level(x): return comp(x/(np.sqrt(np.mean(x[abs(x)>.02*abs(x).max()]**2))+1e-9)*db(-20),-24,2.6,.004,.12,2,sr=VSR)
def fx_chain(x,fx,who,seed):
    n=len(x); d=n/VSR; r=rng(seed); t=np.arange(n)/VSR
    if fx=='none': return level(hp(x,70,2,VSR))
    if fx=='room':
        y=level(hp(x,75,2,VSR)); return rev1(y,room('cabin'),.16)
    if fx=='system':
        y=level(hp(x,160,2,VSR)); y=eq(y,('pk',1800,3,.8),sr=VSR); return rev1(y,room('tiny'),.3)
    if fx=='radio':
        y=level(x); y=bp(y,260,3900,2,VSR); y=os_sat(y*3,1.6); y=eq(y,('pk',1700,4,.9),sr=VSR)
        nz=bp(white(d+.1,seed,VSR)[:n],500,4500,1,VSR)*.018; clk=np.zeros(n); return y+nz
    if fx=='dead':
        h=who=='wick'; y=level(x); y=bp(y,280,3700 if not h else 3300,2,VSR); y=os_sat(y*2.6,1.8)
        # ring-mod flutter, sample-and-hold, bit crush in parallel
        fl=smoothrand(d+.1,3,seed,VSR)[:n]; ring=y*np.sin(TAU*np.cumsum(47+19*fl)/VSR)
        hold=3; q=np.repeat(y[::hold],hold)[:n]; q=np.round(q*18)/18
        y=.8*y+(.3 if h else .17)*ring+.24*lp(q,4200,2,VSR)
        w=warp(np.concatenate([y,np.zeros(200)]),np.arange(n)-2-(.0005*VSR)*(1+np.sin(TAU*(6.3)*t+2*fl))) ; y=w
        # short fades: the ember nearly goes out, never in the first word
        g=np.ones(n)
        for _ in range(int(d*(.5 if h else .35)+r.random())):
            if d<1.: break
            k=int(r.uniform(.6,d-.15)*VSR); L=int(r.uniform(.03,.07)*VSR); g[k:k+L]*=.35
        y*=lp(g,60,1,VSR)
        # embers: crackle that follows life
        cr=np.zeros(n); k=(r.random(int(d*(42 if h else 26)))*n).astype(int); cr[k]=r.uniform(.2,1,len(k))**3*r.choice([-1,1],len(k))
        cr=bp(cr,900,7000,1,VSR)*1.1+bp(brown(d+.1,seed,VSR)[:n],120,500,1,VSR)*.05
        tail=np.zeros(int(.22*VSR)); y=np.concatenate([y,tail]); y=rev1(y,room('oven'),.22 if h else .14)[:len(y)]
        y[:n]+=cr*(.75 if h else .5); return y
    if fx=='oven':
        x=x/(abs(x).max()+1e-9); e=env_follow(x,10)
        y=.75*x; # comb = flue pipe, brass modes
        for f,a in((92,.35),(137,.22)):
            import scipy.signal as ss
            D=int(VSR/f); b=np.zeros(D+1); b[0]=1; A=np.zeros(D+1); A[0]=1; A[-1]=-.62; y+=a*ss.lfilter(b,A,x)*.45
        for f,Q,a in((410,9,.5),(745,12,.45),(1310,14,.35),(2180,16,.25)): y+=a*svf(x,f,Q,'bp',VSR)
        y+=.18*x*np.sin(TAU*68*t)
        y=os_sat(level(y)*2.2,1.7,.12); y=eq(y,('ls',160,3,.7),('hs',5000,-4,.7),sr=VSR); return rev1(y,room('oven'),.28)
    if fx=='qm':
        y=level(hp(x,90,2,VSR)); m=n/2; i=np.arange(n)
        a=warp(np.concatenate([np.zeros(600),y,np.zeros(900)]),m+(i-m)*2**(9/1200)+600-60)
        b=warp(np.concatenate([np.zeros(600),y,np.zeros(900)]),m+(i-m)*2**(-9/1200)+600-300)
        z=.62*a+.55*b; z=eq(z,('pk',3000,1.5,.7),('ls',180,-2,.7),sr=VSR)
        # someone, somewhere, is typing this
        ty=np.zeros(n); k=int(.05*VSR)
        while k<n-2000:
            c=metal(1900*r.uniform(.9,1.1),.05,8,int(r.integers(1e6)),.012,sr=VSR)+hp(white(.05,int(r.integers(1e6)),VSR),1500,1,VSR)*np.exp(-np.arange(1200)/90)
            ty[k:k+1200]+=c[:1200]*r.uniform(.4,1); k+=int(r.choice([.09,.11,.13,.13,.24,.42])*VSR*r.uniform(.9,1.1))
        z+=ty*.012; return rev1(z,room('tiny'),.42)
    raise ValueError(fx)
def finish(x,target=-18.):
    x=trim(x,-46,.02) ; x=hp(x,55,1,VSR); 
    for _ in range(2):
        x=x*db(target-lufs(x,VSR)); x=limit(x,-1.5,sr=VSR)
    return x
def key(l):
    c=CAST[l['who']]; return hashlib.sha1(json.dumps([VERSION,c,LEX,l['who'],l.get('say') or l['text'],l.get('speed') or 1,l.get('fx') or c['fx']],sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:20]
def render(line):
    c=CAST[line['who']]; seed=int(key(line)[:7],16)
    fx=line.get('fx') or c['fx']
    if line['who']=='hob' and fx in('room',): fx='oven'
    if line['who']=='qm' and fx=='room': fx='qm'
    x=dry(line); x=character(x,c,seed); return finish(fx_chain(x,fx,line['who'],seed))
def job(a):
    line,cache=a
    try:
        x=render(line); write_ogg(cache+'.tmp.ogg',x,24,VSR,'voip'); os.replace(cache+'.tmp.ogg',cache); return line['id'],len(x)/VSR,None
    except Exception as e:
        import traceback; return line['id'],0,traceback.format_exc()
def dur(p):
    import soundfile as sf
    try: i=sf.info(p); return i.frames/i.samplerate
    except Exception: return len(read_ogg(p,VSR,1))/VSR
def main():
    p=argparse.ArgumentParser(); p.add_argument('--lines',default=f'{ROOT}/src/story/voice-lines.json'); p.add_argument('--out',default=f'{ROOT}/assets/audio/voice')
    p.add_argument('--only'); p.add_argument('--force',action='store_true'); p.add_argument('--qa',action='store_true'); p.add_argument('--jobs',type=int,default=8); p.add_argument('--keep',action='store_true',help='do not delete orphans')
    a=p.parse_args(); L=json.load(open(a.lines)); C=f'{ROOT}/.cache/voice'; os.makedirs(C,exist_ok=True); os.makedirs(a.out,exist_ok=True)
    ids=[l['id'] for l in L]; assert len(set(ids))==len(ids),'duplicate ids: '+str([i for i in set(ids) if ids.count(i)>1])
    bad=[l['id'] for l in L if l['who'] not in CAST]; 
    if bad: print('UNKNOWN who, skipped:',bad); L=[l for l in L if l['who'] in CAST]
    only=set(a.only.split(',')) if a.only else None; t0=time.time()
    todo=[(l,f"{C}/{key(l)}.ogg") for l in L if (only is None or l['id'] in only) and (a.force or not os.path.exists(f"{C}/{key(l)}.ogg"))]
    print(f'{len(L)} lines, {len(todo)} to render'); fails=[]
    if todo:
        import multiprocessing as mp
        todo.sort(key=lambda q:-len(q[0]['text']))
        with mp.get_context('spawn').Pool(min(a.jobs,len(todo))) as P:
            for i,(id_,d,err) in enumerate(P.imap_unordered(job,todo)):
                if err: fails.append(id_); print('FAIL',id_,err)
                if i%50==49: print(i+1,f'{time.time()-t0:.0f}s',flush=True)
    M={}
    for l in L:
        c=f"{C}/{key(l)}.ogg"; o=f"{a.out}/{l['id']}.ogg"
        if not os.path.exists(c): continue
        if not os.path.exists(o) or open(o,'rb').read()!=open(c,'rb').read(): shutil.copyfile(c,o)
        M[l['id']]=round(dur(o),3)
    if not a.keep:
        for f in os.listdir(a.out):
            if f.endswith('.ogg') and f[:-4] not in M: os.remove(f'{a.out}/{f}')
    json.dump(M,open(f'{os.path.dirname(a.out)}/voice.json','w'),indent=0,sort_keys=True)
    sz=sum(os.path.getsize(f'{a.out}/{f}') for f in os.listdir(a.out)); print(f'{len(M)} files, {sum(M.values()):.0f}s, {sz/1e6:.2f} MB, {time.time()-t0:.0f}s; failed {fails}')
    if a.qa:
        from faster_whisper import WhisperModel; from voicelab import measure
        W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=16,download_root=f'{HERE}/downloads')
        nz=lambda s:re.sub(r"[^a-z0-9 ]",'',re.sub(r'\[[\d.]+\]',' ',s.lower().replace('-',' '))).split()
        import difflib
        for l in L:
            if only and l['id'] not in only: continue
            x=read_ogg(f"{a.out}/{l['id']}.ogg",16000,1); s=' '.join(q.text for q in W.transcribe(x,beam_size=3,language='en')[0])
            sc=difflib.SequenceMatcher(None,nz(l['text']),nz(s)).ratio(); m=measure(read_ogg(f"{a.out}/{l['id']}.ogg",VSR,1),VSR,l['text'])
            print(f"{'  ' if sc>.75 else '!!'} {l['id']:16s} {l['who']:6s} match {sc:.2f} f0 {m['f0']:.0f} cent {m['cent']:.0f} wps {m['wps']:.2f} | {s.strip() if sc<.97 else 'ok'}")
if __name__=='__main__': main()
