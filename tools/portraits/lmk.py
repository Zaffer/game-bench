import numpy as np
from PIL import Image,ImageDraw
d=np.load('.cache/portraits/base.npz')
for s in('female','male'):
    co=d[s+'_co'];f=d[s+'_f'];fs=d[s+'_fs']
    m=co[f].mean(1)[:,2]>1.2
    ff=f[m];c=co[ff].mean(1);n=np.cross(co[ff[:,2]]-co[ff[:,0]],co[ff[:,3]]-co[ff[:,1]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    fc=fs[m]
    print(s,[(k,(fc==k).sum(),c[fc==k].min(0).round(3).tolist(),c[fc==k].max(0).round(3).tolist()) for k in np.unique(fc)])
    ims=[]
    ecz=d[s+'_eyeL'][:,2].mean()
    for view in(0,1):
        S=5000;z1=ecz+.05;z0=ecz-.13
        u=c[:,0] if view==0 else -c[:,1]; dep=-c[:,1] if view==0 else c[:,0]
        u0=-.09 if view==0 else -.02
        fac=(n[:,1]<0) if view==0 else (n[:,0]>0)
        x=((u-u0)*S).astype(int);y=((z1-c[:,2])*S).astype(int);W=900;H=900
        ok=fac&(x>=0)&(x<W-2)&(y>=0)&(y<H-2)
        o=np.argsort(dep[ok]);L=np.clip(n[:,0]*.4-n[:,1]*.5+n[:,2]*.7,0.05,1) if view==0 else np.clip(n[:,0]*.6-n[:,1]*.4+n[:,2]*.6,.05,1)
        im=np.zeros((H,W));zb=np.full((H,W),-9.)
        for dx in(0,1,2):
            for dy in(0,1,2):
                xx=x[ok][o]+dx;yy=y[ok][o]+dy;im[yy,xx]=np.where(dep[ok][o]>=zb[yy,xx]-.002,L[ok][o],im[yy,xx]);zb[yy,xx]=np.maximum(zb[yy,xx],dep[ok][o])
        I=Image.fromarray((im*255).astype('uint8')).convert('RGB');D=ImageDraw.Draw(I)
        for k in range(0,19):
            v=u0+k*.01;D.line([(k*50,0),(k*50,H)],fill=(90,40,40));D.text((k*50+1,1),f'{v*100:.0f}',fill=(255,255,0))
        zt=np.floor(z1*100)/100
        for k in range(0,19):
            zz=zt-k*.01;Y=(z1-zz)*S;D.line([(0,Y),(W,Y)],fill=(40,40,90));D.text((1,Y),f'{zz*100:.0f}',fill=(0,255,255))
        ims.append(I)
    J=Image.new('RGB',(1800,900));J.paste(ims[0],(0,0));J.paste(ims[1],(900,0));J.save(f'/tmp/claude-1000/s/816617195776/scratchpad/portraits/l_{s}.png')
