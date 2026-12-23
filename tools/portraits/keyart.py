"""Title key art: tug on a taut glowing cable, recorder in tow, facing the Sill."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import mathutils
RNG=lambda s:np.random.default_rng(s); reset(); sc=bpy.context.scene
bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.004,.006,.014,1); bg.inputs[1].default_value=1
og=pbr('og','d9510c',.42,.15,var=.35,vscale=.9,coat=.2,bump=.03,bscale=3); og2=pbr('og2','8a2f08',.6,.1,var=.4,vscale=1.2); st=pbr('st','6a7078',.38,.85,var=.3,vscale=1.5); dk=pbr('dk','111318',.55,.5,var=.3); wh=pbr('wh','cfc8b8',.45,var=.25,vscale=1.); glow=emissive('thr','4aa8ff',2.6); warm=emissive('win','ffa040',2); red=emissive('red','ff2a10',10); cab=emissive('cab','ff9a30',3.2)
def grp(fn,M):
    n=set(sc.collection.objects); fn(); bpy.context.view_layer.update()
    for o in set(sc.collection.objects)-n: o.matrix_world=M@o.matrix_world
def tug():
    # nose +Y (away from camera), up +Z
    box((0,0,0),(5.6,9.5,3.0),og,.7); box((0,1.6,1.9),(4.2,4.2,1.8),wh,.55); box((0,3.75,2.1),(3.4,.3,.9),warm,.1); box((0,-.55,2.1),(2.6,.12,.7),warm,.08); box((0,5.2,-.1),(3.6,2.2,2.0),og2,.6); 
    for sx in(1,-1):
        cyl((sx*3.9,-5.6,.1),(sx*3.9,2.6,.1),1.45,st,40,.15); cyl((sx*3.9,-6.7,.1),(sx*3.9,-5.6,.1),1.75,dk,40,.12,r2=1.3); disc(A(sx*3.9,-6.72,.1),A(0,-1,0),1.35,glow); torus((sx*3.9,-4.2,.1),1.5,.16,og,(math.pi/2,0,0)); torus((sx*3.9,.6,.1),1.5,.16,og,(math.pi/2,0,0)); box((sx*2.7,-1.5,.2),(1.4,2.2,.7),dk,.15); box((sx*3.9,2.9,.1),(1.6,1.2,1.6),dk,.3); box((sx*2.2,2.8,3.1),(.35,.9,.35),dk,.08); 
        sphere((sx*5.3,-1.0,.4),.22,red if sx<0 else emissive('grn','30ff90',8)); box((sx*1.7,-4.0,1.62),(.9,2.4,.25),wh,.06)
        light((sx*3.9,-9.5,.1),(sx*3.9,-20,.1),900,'7ac4ff',3)
    # winch gantry at the stern
    tube([(-1.5,-4.4,1.2),(-1.2,-5.0,3.2),(1.2,-5.0,3.2),(1.5,-4.4,1.2)],.24,dk,10); cyl((-1.1,-4.9,1.0),(1.1,-4.9,1.0),.8,st,32); torus((0,-5.0,2.6),.45,.16,st,(0,math.pi/2,0)); box((0,-4.78,-.2),(2.6,.12,1.2),dk,.05)
    for i in range(4): box((-1.05+.7*i,-4.86,-.2),(.34,.06,1.0),pbr('hz','e8b01e',.5),.02,(0,.5,0))
    cyl((1.1,.2,2.8),(1.1,.2,5.0),.06,st); sphere((1.1,.2,5.1),.16,red); cyl((-1.2,.6,2.8),(-1.2,.6,3.9),.05,st); cyl((-1.2,.5,3.8),(-1.2,.9,4.1),.75,wh,30,.03,r2=.2)
    for x,y in((-1.9,-2.5),(1.6,-2.9),(0,3.0)): box((x,y,1.55),(1.2,1.3,.12),og2,.03,(0,0,.15))
def recorder():
    box((0,0,0),(3.6,4.6,2.6),pbr('rec','f0560a',.35,coat=.4,var=.25,vscale=1.4),.45); 
    for y in(-1.4,1.4): box((0,y,0),(3.8,.42,2.8),wh,.1)
    box((0,-2.36,.1),(1.9,.15,1.2),dk,.08); disc(A(.5,-2.46,.25),A(0,-1,0),.24,red); disc(A(-.35,-2.46,.1),A(0,-1,0),.34,emissive('scr','8affc0',5)); torus((0,2.5,0),.6,.15,st,(0,math.pi/2,0)); cyl((-1.2,-.4,1.3),(-1.2,-.4,2.9),.06,st); sphere((-1.2,-.4,3.0),.2,red)
    for sx in(1,-1): tube([(sx*1.9,-1.0,-.2),(sx*2.35,-1.0,.2),(sx*2.35,1.0,.2),(sx*1.9,1.0,-.2)],.13,st,8)
    light((0,-4,3.2),(0,0,0),260,'ff8a40',1.5)
L=lambda t,s=1,r=(0,0,0):mathutils.Matrix.Translation(t)@mathutils.Euler([math.radians(a) for a in r]).to_matrix().to_4x4()@mathutils.Matrix.Scale(s,4)
TP=A(9.0,62,-9.0); RP=A(12.6,37,-9.6)
KT,KR=.66,.60; grp(tug,L(TP,KT,(2,-14,16))); grp(recorder,L(RP,KR,(12,22,24)))
bpy.context.view_layer.update()
RT=mathutils.Euler([math.radians(a) for a in(2,-14,16)]).to_matrix(); RR=mathutils.Euler([math.radians(a) for a in(12,22,24)]).to_matrix()
a=np.array(TP)+np.array(RT@Vector((0,-5.2,2.6))); b=np.array(RP)+np.array(RR@Vector((0,2.7,0)))*KR; s=np.linspace(0,1,90)[:,None]; c=a+(b-a)*s-A(0,0,.35)*np.sin(s*np.pi); tube(c,.075,cab,10)
tw=lambda ph:c+.12*np.stack([np.cos(s[:,0]*120+ph),0*s[:,0],np.sin(s[:,0]*120+ph)],1); tube(tw(0),.035,emissive('cab2','ff6a10',2.5),6); tube(tw(np.pi),.035,emissive('cab2','ff6a10',2.5),6)
for q in(.12,.35,.6,.85): light(a+(b-a)*q+A(0,0,.6),a,420,'ffa040',1.2)
# the cable carries on ahead: hooked into the wrecks? no - it is the tow only.
# ---- dead warships along the shelf
hull=pbr('hull','343a44',.6,.6,var=.45,vscale=.05,bump=.4,bscale=.3); hull2=pbr('hull2','4a3a2c',.7,.4,var=.5,vscale=.06,bump=.4,bscale=.3)
def warship(L_,seed,mat,broken=False):
    r=RNG(seed); segs=9; 
    for i in range(segs):
        t=i/(segs-1); 
        if broken and i in(5,): continue
        w=L_*.085*(.55+.75*math.sin(math.pi*min(1,.18+t*.8))); h=w*1.15; box(((t-.5)*L_,r.normal(0,.004*L_),r.normal(0,.004*L_)),(L_/segs*1.1,w*2,h*(1.1+.25*r.random())),mat,L_*.008,(r.normal(0,.04),0,0))
        for k in range(16): box(((t-.5)*L_+r.uniform(-.05,.05)*L_,r.uniform(-.9,.9)*w,h*.55+r.random()*.012*L_),(L_*r.uniform(.012,.05),L_*r.uniform(.01,.04),L_*r.uniform(.012,.05)),mat,L_*.002)
        for sgn in(1,-1): 
            for k in range(3): box(((t-.5)*L_+r.uniform(-.04,.04)*L_,sgn*w*1.0,r.uniform(-.4,.4)*h),(L_*r.uniform(.02,.07),L_*.012,L_*r.uniform(.006,.02)),mat,L_*.001)
    box((-.16*L_,0,L_*.12),(L_*.13,L_*.05,L_*.10),mat,L_*.006); box((-.18*L_,0,L_*.19),(L_*.06,L_*.03,L_*.06),mat,L_*.004); cyl((-.2*L_,0,L_*.2),(-.2*L_,0,L_*.33),L_*.0025,mat); cyl((-.15*L_,0,L_*.2),(-.13*L_,0,L_*.29),L_*.002,mat)
    for x in(.12,.25,.36): sphere((x*L_,0,L_*.085),L_*.022,mat); cyl((x*L_,.006*L_,L_*.09),((x+.09)*L_,.006*L_,L_*.10),L_*.004,mat); cyl((x*L_,-.006*L_,L_*.09),((x+.09)*L_,-.006*L_,L_*.10),L_*.004,mat)
    for k in range(4): cyl((-.5*L_,(k%2-.5)*.06*L_,(k//2-.5)*.06*L_),(-.55*L_,(k%2-.5)*.06*L_,(k//2-.5)*.06*L_),L_*.022,mat,24,r2=L_*.03)
for (x,y,z,L_,rx,ry,rz,sd,m,br) in ((198,470,64,250,8,-24,28,1,hull,True),(-30,620,-18,210,-14,12,-18,2,hull2,False),(330,640,-40,260,24,18,50,3,hull,True),(60,860,70,240,-10,-38,8,4,hull,False),(-250,900,-10,230,10,8,36,5,hull2,True),(250,900,120,200,-30,30,-20,6,hull,False),(420,1000,20,300,5,-55,10,7,hull,False),(-110,1150,60,260,0,48,20,8,hull,False),(120,330,-60,90,30,-20,70,9,hull2,True),(215,300,8,50,-40,32,20,10,hull,True)):
    grp(lambda:warship(L_,sd,m,br),L((x,y,z),1,(rx,ry,rz)))
# debris + rocks
rg=RNG(5); rk=pbr('rock','2c2620',.9,var=.4,vscale=.2); 
for i in range(230):
    y=rg.uniform(90,900); x=rg.uniform(-.55,.62)*y*1.0+20; z=-(.10+.05*rg.random())*y+rg.normal(0,.05)*y; r=y*rg.uniform(.0012,.009)*(1 if rg.random()<.93 else 2.2); 
    if rg.random()<.6: s_=int(rg.integers(1,99)); sphere((x,y,z),r,rk,nu=20,nv=12,fn=lambda co,q,s_=s_:co*(1+.45*noise(q*1.6,1.,s_))[:,None]*np.array([1.3,1,.8]))
    else: box((x,y,z),(r*rg.uniform(.5,3),r*rg.uniform(.5,2),r*.3),hull,.1*r,tuple(rg.uniform(0,3,3)))
# star
SUN=A(92,1500,22); disc(SUN,A(-.08,-1,-.05),19,emissive('sun','ffc27a',5)); light(SUN-A(0,60,0),(60,300,-20),3.6e7,'ffd6a0',90); light(SUN-A(0,60,0),(0,50,0),6e6,'ffd6a0',60,spread=60)
# ---- golden dust shelf (volume)
def dust(name,c,s,dens,color,scale,lo,hi,seed,falloff=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,K=m.node_tree.nodes,m.node_tree.links; N.remove(N['Principled BSDF']); vs=N.new('ShaderNodeVolumePrincipled'); vs.inputs['Color'].default_value=(*srgb(color),1); vs.inputs['Anisotropy'].default_value=.55; tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value=(seed,seed*2,0); mp.inputs['Scale'].default_value=(1,.7,2.1); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.62; n.inputs['Distortion'].default_value=1.4
    K.new(tc.outputs['Object'],mp.inputs[0]); K.new(mp.outputs[0],n.inputs['Vector']); r=N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=lo; r.inputs['From Max'].default_value=hi; K.new(n.outputs['Fac'],r.inputs['Value']); sp=N.new('ShaderNodeSeparateXYZ'); K.new(tc.outputs['Generated'],sp.inputs[0]); z=N.new('ShaderNodeValToRGB'); e=z.color_ramp.elements; e[0].position=0; e[0].color=(0,0,0,1); e[1].position=1; e[1].color=(0,0,0,1); q=e.new(.35); q.color=(1,1,1,1); q=e.new(.55); q.color=(.5,.5,.5,1); K.new(sp.outputs[2],z.inputs[0]); mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; K.new(r.outputs[0],mu.inputs[0]); K.new(z.outputs[0],mu.inputs[1]); 
    x=N.new('ShaderNodeMapRange'); x.inputs['From Min'].default_value=.10; x.inputs['From Max'].default_value=.52; K.new(sp.outputs[0],x.inputs['Value']); m3=N.new('ShaderNodeMath'); m3.operation='MULTIPLY'; K.new(mu.outputs[0],m3.inputs[0]); K.new(x.outputs[0],m3.inputs[1]); m2=N.new('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value=dens; K.new(m3.outputs[0],m2.inputs[0]); K.new(m2.outputs[0],vs.inputs['Density']); K.new(vs.outputs[0],N['Material Output'].inputs['Volume']); o=box(c,s,m,.01); o.modifiers.clear(); return o
dust('shelf',(120,820,-95),(1700,1300,270),.0085,'f0c47a',.0042,.46,.72,3)
dust('veil',(160,900,60),(1700,900,420),.0016,'d8a868',.0028,.45,.8,9)
# key + rim on the tug
light((-60,10,60),(12,62,-8),42000,'7fb2ff',30); light((70,110,40),(12,62,-8),60000,'ffc27a',30); light((40,-20,10),(16,44,-9),16000,'ffd0a0',26)
cam=camera(0,0,(0,60,0),30,lens=32,fstop=9999,res=(1920,1080)); cam.location=(8,-6,5.5); d=Vector((-1.5,60,-6.2))-cam.location; cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); cam.data.dof.use_dof=False; cam.data.clip_end=6000
cy=sc.cycles; cy.volume_step_rate=2. if hasattr(cy,'volume_step_rate') else 1
import json; from bpy_extras.object_utils import world_to_camera_view as wv
sc.view_layers.update() if hasattr(sc.view_layers,'update') else None; bpy.context.view_layer.update(); pr=lambda p:(lambda v:[v.x,1-v.y])(wv(sc,cam,Vector(p)))
th=[pr(np.array(TP)+np.array(RT@Vector((sx*3.9,-6.8,.1)))*KT) for sx in(1,-1)]; te=[pr(np.array(TP)+np.array(RT@Vector((sx*3.9,-17,.1)))*KT) for sx in(1,-1)]
json.dump(dict(cable=[pr(p) for p in c],thr=th,thrend=te,sun=pr(SUN)),open(CACHE+'/keyart.json','w'))
a=sys.argv; q=float(a[a.index('--')+1]) if '--' in a else 1; spp=int(a[a.index('--')+2]) if '--' in a else 256
sc.cycles.volume_bounces=1; render(CACHE+'/raw/keyart.png',q,spp,transparent=False,exposure=-.75); print('DONE keyart')
