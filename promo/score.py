"""Two Calls • original trailer arrangement of the D-minor Lantern motif."""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
from pathlib import Path
root=Path('/tmp/wake')
sr=48000
length=44*sr
rng=np.random.default_rng(126)
r=rng.uniform
music=np.zeros((length,2))
air=music.copy()
perc=music.copy()
tau=2*np.pi
def times(seconds):return np.arange(int(sr*seconds))/sr
def add(track,t,wave,vol,pan=0):
 i=int(sr*t)
 n=min(length-i,len(wave))
 if n<=0:return
 track[i:i+n]+=vol*wave[:n,None]*np.sqrt([1-pan,1+pan])
def band(t,low,high):
 sos=signal.butter(2,[low,high],btype='bandpass',fs=sr,output='sos')
 a=signal.sosfilt(sos,rng.normal(size=t.shape))
 return a/a.std()
def hz(n):return 440*2**((n-69)/12)
def env(t,a,release):return np.minimum(1,t/a)*np.minimum(1,(t[-1]-t)/release)
def pluck(t0,n,v,p=0,short=False):
 t=times(.46 if short else 2.7)
 a=np.zeros_like(t)
 for h,g in enumerate([1,.44,.28,.09,.17,.06,.08,.03,.04,.06],1):
  ph=tau*hz(n)*h*(1+.00014*h*h)*t
  a+=g*np.sin(ph)*(.63+.37*np.cos(tau*.53*h*t))*np.exp(-t*(1+h**.72)*(3.72 if short else .92))
 a+=band(t,880,5790)*np.exp(-t*65)*.08
 add(music,t0,a*env(t,.003,.16),v,p)
def section(t0,n,d,v,brass=False):
 t=times(d+.38)
 # Detuned desks with different bow speed, pitch drift, vibrato and attack.
 for i,p in enumerate([-.66,.15,.65]):
  vib=5.1+r(-.55,.55)
  ph=tau*hz(n)*(t*(1+.003*(i-1)+r(-.0007,.0007))+.000093*np.sin(tau*vib*t+r(0,6))+.00039*np.sin(tau*.52*t+r(0,6)))
  a=np.zeros_like(t)
  for h,g in enumerate(([.9,.78,.39,.45,.23,.12,.14,.08] if brass else [1,.48,.48,.26,.15,.23,.075,.09,.13,.07,.08,.05,.03,.03,.04]),1):
   a+=g*np.sin(h*ph+r(-.35,.35))
  a+=band(t,610,3400)*.032
  a*=env(t,.11 if brass else .24,.48)*(.81+.18*np.sin(t*5+i*.5))
  add(music,t0+r(0,.02),a,v*.49,p)
def whistle(t0,n,d,v):
 t=times(d+.19)
 ph=tau*hz(n)*(t+.00012*np.sin(tau*5.3*t)*np.minimum(1,3*t)+.0007*np.exp(-t*44))
 a=np.sin(ph)+.12*np.sin(ph*2)+.17*np.sin(ph*3)+.046*band(t,1600,4150)
 add(music,t0,a*env(t,.063,.24)*(.9+.1*np.sin(t*27)),v,.06)
def drum(t0,v,p=0,base=53):
 t=times(1.52)
 a=np.zeros_like(t)
 for h,f,k in [(1,1,3.9),(.54,1.56,5.1),(.43,2.04,7.6),(.18,3.38,11),(.11,4.65,17)]:
  a+=h*np.sin(tau*f*base*(t-.013*np.exp(-t*67)))*np.exp(-k*t)
 a+=band(t,270,2300)*np.exp(-t*32)*.3
 add(perc,t0,a*env(t,.002,.25),v,p)
def boom(at,v):
 t=times(3.4)
 add(perc,at,(np.sin(tau*36.7*(t-.18*np.exp(-t*8)))+.58*band(t,40,104)+.12*band(t,135,2900))*env(t,.011,.67)*np.exp(-t*1.48),v)
def swell(at,d,v,reverse=False,hi=4500):
 for p in [-.64,.64]:
  t=times(d)
  a=(.34*band(t,120,410)+.41*band(t,400,hi)+.25*band(t,hi,12200))*np.exp(-t*3.81/d)*env(t,.023,d*.35)
  add(air,at-d if reverse else at,a[::-1] if reverse else a,v,p)
# The ferry and response are left clear for the two actual game whistles.
for i in range(17):
 t=times(6.1)
 for p in [-.89,.89]:
  a=.56*band(t,58,234)+.35*band(t,345,2600)+.13*band(t,2300,7500)
  add(air,i*2.6+r(0,.4),a*np.sin(np.pi*t/6.1)**2,.017 if i<3 or i>=13 else .007,p)
for t,n,d,v in [(0,38,7.52,.048),(0,45,3.6,.036),(2,50,2,.032),(4,34,3.93,.07),(4,53,2,.034),(6,45,1.94,.044),(6.52,52,1.41,.036)]:
 section(t,n,d,v)
for t,n in [(1.5,57),(2,62),(3.25,69),(4,65),(5.51,62),(6,57),(7,52),(7.5,57),(7.75,61)]:pluck(t,n,.078,-.19)
# Chords are voiced for bowed low strings, open fifths and hammered strings.
harm={'d':[38,45,50,53,57,62,65],'b':[34,41,46,53,58,62,65],'f':[41,48,53,57,60,65,69],
 'c':[36,43,48,52,55,60,64],'g':[31,38,43,50,55,58,62],'a':[33,40,45,52,57,61,64]}
for i,key in enumerate('dbfcdbgadbcgad'):
 t=8+i*2
 c=harm[key]
 section(t,c[0],1.89,.088)
 section(t,c[3],1.84,.044)
 section(t,c[4],1.93,.042)
 if t>=22:section(t,c[1],1.64,.069,True)
 for j,h in enumerate([2,4,5,3,4,6,5,4]):
  if t==34 and j>=3:break
  pluck(t+j*.25+r(0,.009),c[h]+(12 if j%2 else 0),.058 if j%2 else .083,(-1)**j*.41)
  if t>=22:pluck(t+j*.25,c[0 if j%3 else 1]+12,.117,.07,True)
 if t==34:continue
 for j in ([0,3,6] if t<20 else [0,2,3,4.5,6,7]):
  drum(t+j*.25,.245 if j==0 else (.18 if j==6 else .104),0 if j==0 else r(-.5,.5),55 if j==0 else r(73,108))
 for j in range(8):
  s=times(.17)
  add(perc,t+j*.25+r(0,.012),band(s,5260,13300)*np.exp(-s*30)*env(s,.006,.07),.014 if j%2 else .026,r(-.66,.66))
 if t>=16:
  s=times(.55)
  add(perc,t+.999,(band(s,1140,6000)*.63+band(s,230,735))*env(s,.003,.11)*np.exp(-s*11),.076,-.2)
# Low, high, middle, high. The second phrase doubles the whistle with horns.
for t,n,d in [(8,69,.77),(8.75,74,.78),(9.5,77,.5),(10,76,.7),(10.75,74,.49),(11.25,72,.76),
 (12,69,1.3),(13.25,72,.48),(13.75,69,.26),(14,67,1.61),(15.5,69,.39),
 (16,74,.8),(16.75,77,.74),(17.5,81,.45),(18,82,1),(19,81,.54),(19.5,77,.56),
 (20,79,.7),(20.75,77,.44),(21.25,74,.75),(22,76,.86),(23,73,.72),
 (24,69,.71),(24.75,74,.74),(25.5,77,.52),(26,82,.94),(27,81,.52),(27.5,77,.47),
 (28,79,.78),(28.75,76,.72),(29.5,72,.5),(30,74,.91),(31,70,.7),(31.75,69,.3),
 (32,76,.71),(32.75,73,.44),(33.25,69,.55),(34,74,.75)]:
 whistle(t,n,d,.066 if t<24 else .054)
 if t>=24:section(t,n-12,d,.074,True)
for t,v in [(0,.145),(4,.103),(8,.245),(12,.21),(16,.17),(22,.26),(25.07,.215),(28,.21),(30,.275),(34,.31),(38,.29)]:
 boom(t,v)
 swell(t,2.2,v*.25)
 if t:swell(t,.77 if t<30 else 1.25,v*.29,True)
for t in (7.25,7.5,7.75,21.5,21.75,23.5,23.625,23.75,29.625,29.75,33.25,33.5,33.625,33.75):
 drum(t,.14,r(-.36,.36),r(67,132))
for t,n,v in [(35.52,62,.055),(36.13,69,.063),(36.8,65,.052),(37.45,69,.048),(38,50,.16),(38.25,57,.09),(38.5,62,.11),(38.75,65,.09),(39,69,.13),(39.75,74,.1),(40.5,77,.09),(41.25,76,.08),(42,74,.1)]:
 pluck(t,n,v,r(-.41,.41))
for n in (38,45,50,53,57,62):section(38,n,3.83,.076 if n<50 else .039)
# Damped early reflections and diffuse stereo tail.
fx=np.fromfile(root/'fx.f32',dtype='<f4').reshape(-1,2)
fx[:8*sr]*=1.39
mix=music+perc+air+fx*.61
for k in range(2):
 t=times(3.6)
 ir=band(t,120,6400)*np.exp(-t*2.15)*env(t,.064,.42)
 ir[:1344]=0
 ir/=np.linalg.norm(ir)
 mix[:,k]+=signal.oaconvolve(music[:,k]*.32+perc[:,k]*.19+fx[:,k]*.31,ir)[:length]
mix=signal.sosfilt(signal.butter(2,30,fs=sr,output='sos',btype='highpass'),mix,axis=0)
mix*=env(times(44),.034,1.36)[:,None]
master=.92*np.tanh(mix*1.64)
for name,a in [('orchestra',music),('drums',perc),('game',fx),('master',master)]:
 print(name,'peak',round(np.max(abs(a)),3),'rms dB by 2s',np.round(10*np.log10(1e-10+(a**2).reshape(22,-1).mean(axis=1))).astype(int))
write(root/'two-calls.wav',sr,(master*32767).astype('<i2'))
