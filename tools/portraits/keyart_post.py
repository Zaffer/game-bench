import json,os,sys,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image,ImageDraw,ImageFilter
from post import *
k=json.load(open(C+'/keyart.json')); im=np.asarray(Image.open(C+'/raw/keyart.png').convert('RGB')).astype(np.float32)/255; h,w,_=im.shape; S=w/1920; al=np.ones((h,w)); y,x=np.mgrid[0:h,0:w].astype(np.float32); X,Y=x/w,y/h
p=aniso_kuwahara(im,al,int(5*S)); L=lum(im); det=np.clip(np.abs(L-G(L,2.2*S))*8-.15,0,1)[...,None]*.6; o=p*(1-det)+im*det
L=lum(g(p,.8)); D=G(L,1.4*S)-.985*G(L,4*S); e=np.clip(-D*20,0,1)*np.clip(1.2-L,.2,1); o=o*(1-.5*e)[...,None]
# stars where it is dark, calm left third
rng=np.random.default_rng(4); st=np.zeros((h,w)); 
for _ in range(620):
    a,b=rng.random(),rng.random()*.75; q=int(b*h),int(a*w); st[q]=rng.random()**4*3*S*S+.3
dk=np.clip(1-lum(g(im,18*S))*5.5,0,1)*np.clip((.46-X)/.14,0,1)*np.clip(1-Y*1.1,0,1); o=o+(np.clip(G(st,.7*S)*5+G(st,3*S)*8,0,1)*dk)[...,None]*np.array([.8,.9,1.])
vig=1-.84*np.clip((.46-X)/.42,0,1)**1.1*(.75+.25*Y); o=o*vig[...,None]; o=o+(1-vig)[...,None]*np.array([.010,.014,.034])
def layer(draw,blur):
    I=Image.new('L',(w,h),0); draw(ImageDraw.Draw(I)); return G(np.asarray(I).astype(np.float32)/255,blur)
cp=[(a*w,b*h) for a,b in k['cable']]; ln=lambda W:(lambda d:d.line(cp,fill=255,width=max(1,int(W*S))))
o=1-(1-np.clip(o,0,1))*(1-np.clip(layer(ln(7),7*S)*1.3,0,1)[...,None]*np.array([1.,.45,.08]))*(1-np.clip(layer(ln(16),24*S)*1.3,0,1)[...,None]*np.array([1.,.36,.05]))*(1-np.clip(layer(ln(3.4),.8*S)*1.2,0,1)[...,None]*np.array([1.,.86,.55]))
for (a,b),(c_,d_) in zip(k['thr'],k['thrend']):
    def pl(d,W): 
        for t in np.linspace(0,1,40): r=W*S*(1-t)**.8+1; d.ellipse([a*w+(c_-a)*w*t-r,b*h+(d_-b)*h*t-r,a*w+(c_-a)*w*t+r,b*h+(d_-b)*h*t+r],fill=int(255*(1-t)**1.4))
    I=Image.new('L',(w,h),0); D_=ImageDraw.Draw(I)
    for t in np.linspace(1,0,60): r=13*S*(1-t)**.7+1; D_.ellipse([a*w+(c_-a)*w*t-r,b*h+(d_-b)*h*t-r,a*w+(c_-a)*w*t+r,b*h+(d_-b)*h*t+r],fill=int(255*(1-t)**1.5))
    f=np.asarray(I).astype(np.float32)/255; o=1-(1-np.clip(o,0,1))*(1-(np.clip(G(f,3*S)*.75+G(f,16*S)*.9,0,1))[...,None]*np.array([.30,.68,1.]))
sx,sy=k['sun']; r2=((X-sx)**2+((Y-sy)*h/w)**2); o=1-(1-np.clip(o,0,1))*(1-(.55*np.exp(-r2/.0012)+.22*np.exp(-r2/.016))[...,None]*np.array([1.,.82,.52]))
# bloom, grade, grain
b=np.clip(o-.72,0,1); o=o+g(b,14*S)*.8; L=lum(o)[...,None]; o=L+(o-L)*1.04; o=o+np.array([.004,.010,.030])*(1-np.clip(L,0,1))**3; st=G(rng.normal(size=(h,w)),(.8*S,5*S)); o=o*(1+.012*st/st.std())[...,None]; o=np.clip(o,0,1); o=o*.85+.15*o*o*(3-2*o); o=o+rng.normal(size=(h,w))[...,None]*.012
im=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).resize((1920,1080),Image.LANCZOS)
q=86
while True:
    im.save(OUT+'/keyart.webp.tmp','WEBP',quality=q,method=6)
    if os.path.getsize(OUT+'/keyart.webp.tmp')<345*1024: break
    q-=3
os.replace(OUT+'/keyart.webp.tmp',OUT+'/keyart.webp'); print(q,os.path.getsize(OUT+'/keyart.webp')//1024)
