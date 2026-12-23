"""Re-parse the PACK, check the contract, render it with the in-game camera.  blender -b -P verify.py -- outdir shot[,shot..]"""
import sys,os,math;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import bpy,numpy as np
from mathutils import Vector,Matrix
from kit import readpack
a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [];OUT=a[0] if a else '/tmp';SHOTS=(a[1] if len(a)>1 else 'all').split(',')
PATH=os.path.join(HERE,'../../assets/models/base');J,O=readpack(PATH);err=[]
sz=os.path.getsize(PATH+'.bin');IDS=['hire1','hire2','hire3','hire4','pym','tam','quill','tutt']
need='floor walls_n walls_low galley bar bridge workshop quiet stern dock bunks chart_holo_base furnace_door press_head winch_drum hob_lid fan lamp_hang billet crate_small mug plate_food recorder_niche_lamp c_gasket_body c_gasket_eyeL c_gasket_eyeR'.split()+[f'c_{i}_{p}' for i in IDS for p in('body','head','armL','armR','legL','legR')]
for n in need:
    if n not in O:err.append('missing '+n)
for i in IDS:
    for k in('neck','shoulderL','shoulderR','hipL','hipR'):
        if k not in O[f'c_{i}_body'][5]:err.append(f'anchor {i}.{k}')
for n,(P,N,c0,c1,T,an) in O.items():
    if J['meshes'][n]['off']%4:err.append('align '+n)
    l=np.linalg.norm(N,axis=1);
    if (l<.9).any():err.append(f'normals {n} {(l<.9).sum()}')
def hit(x,y,r=.45):
    for c in J['colliders']:
        if 'r' in c:
            if math.hypot(x-c['x'],y-c['y'])<r+c['r']-1e-3:return True
        else:
            dx=x-min(max(x,c['x0']),c['x1']);dy=y-min(max(y,c['y0']),c['y1'])
            if dx*dx+dy*dy<(r-1e-3)**2:return True
    for h in J['holes']:
        if h['kind']=='hatch' and math.hypot(x-h['x'],y-h['y'])<h['r']+r:return True
    return False
from collections import deque
st=J['stations'];g=.2;s0=(round(st['spawn'][0]/g),round(st['spawn'][1]/g));seen={s0};Q=deque([s0])
while Q:
    q=Q.popleft()
    for d in((1,0),(-1,0),(0,1),(0,-1)):
        n=(q[0]+d[0],q[1]+d[1])
        if n in seen or abs(n[0]*g)>24.5 or abs(n[1]*g)>14 or hit(n[0]*g,n[1]*g):continue
        seen.add(n);Q.append(n)
for k,(x,y) in st.items():
    ok=any((round(x/g)+i,round(y/g)+j) in seen for i in(-1,0,1) for j in(-1,0,1))
    if (hit(x,y) or not ok) and not k.startswith('npc'):err.append(f'station {k} blocked={hit(x,y)} reach={ok}')
if any(abs(x*g)>24 or abs(y*g)>13.2 for x,y in seen):err.append('walkable area leaks out of the deck')
tris=sum(len(o[4]) for o in O.values());print('PACK bin %.2f MB tris %d meshes %d lights %d colliders %d walkable %.0f m2'%(sz/1e6,tris,len(O),len(J['lights']),len(J['colliders']),len(seen)*g*g))
if sz>3.5e6:err.append('over 3.5 MB')
if not 30<=len(J['lights'])<=50:err.append(f"lights {len(J['lights'])}")
print('PROBLEMS' if err else 'OK',err)
if SHOTS==['none']:sys.exit(0)
# ------------------------------------------------------------ scene
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
mat=bpy.data.materials.new('m');mat.use_nodes=True;nt=mat.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Specular IOR Level'].default_value=.35
def at(n):q=nt.nodes.new('ShaderNodeAttribute');q.attribute_name=n;return q
A,X=at('c0'),at('c1');sp=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(X.outputs['Color'],sp.inputs[0]);mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
nt.links.new(A.outputs['Color'],mx.inputs[6]);nt.links.new(sp.outputs[0],mx.inputs[7]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);nt.links.new(sp.outputs[1],b.inputs['Metallic']);nt.links.new(sp.outputs[2],b.inputs['Roughness'])
nt.links.new(A.outputs['Color'],b.inputs['Emission Color']);mm=nt.nodes.new('ShaderNodeMath');mm.operation='MULTIPLY';mm.inputs[1].default_value=2.2;nt.links.new(A.outputs['Alpha'],mm.inputs[0]);nt.links.new(mm.outputs[0],b.inputs['Emission Strength'])
ME={}
def mesh(n):
    if n in ME:return ME[n]
    P,N,c0,c1,T,_=O[n];m=bpy.data.meshes.new(n);m.from_pydata(P.tolist(),[],T.tolist());m.update()
    for k,v in(('c0',np.c_[lin(c0[:,:3]),c0[:,3]]),('c1',c1)):
        l=m.attributes.new(k,'FLOAT_COLOR','POINT');l.data.foreach_set('color',v.astype(np.float32).ravel())
    m.shade_smooth();m.normals_split_custom_set_from_vertices(N.tolist());m.materials.append(mat);ME[n]=m;return m
def put(n,x=0,y=0,z=0,rz=0,par=None,rx=0,ry=0):
    o=bpy.data.objects.new(n,mesh(n));o.location=(x,y,z);o.rotation_euler=(rx,ry,rz);S.collection.objects.link(o);o.parent=par;return o
def char(i,x,y,rz,pose=None,z=0):
    b_=put(f'c_{i}_body',x,y,z,rz);an=O[f'c_{i}_body'][5];pose=pose or {}
    if i=='gasket':
        for e in('eyeL','eyeR'):put('c_gasket_'+e,*an[e],0,b_)
        return b_
    for p,k in(('head','neck'),('armL','shoulderL'),('armR','shoulderR'),('legL','hipL'),('legR','hipR')):put(f'c_{i}_{p}',*an[k],0,b_,ry=pose.get(p,0))
    return b_
WALK=dict(armL=-.45,armR=.4,legL=.38,legR=-.38)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));S.collection.objects.link(cam);S.camera=cam
def look(x,y,z,h,tilt=37,fov=32,az=0):
    cam.data.angle_y=math.radians(fov);cam.data.sensor_fit='VERTICAL';d=h/2/math.tan(math.radians(fov/2));t=math.radians(tilt);a=math.radians(az);p=Vector((x+d*math.sin(t)*math.sin(a),y-d*math.sin(t)*math.cos(a),z+d*math.cos(t)));cam.location=p;cam.rotation_euler=(Vector((x,y,z))-p).to_track_quat('-Z','Y').to_euler();cam.data.clip_end=500
def lamps(on=1.):
    for l in J['lights']:
        q=bpy.data.lights.new('l','POINT');q.energy=l['i']*42*on;q.color=l['color'];q.shadow_soft_size=l['r'];o=bpy.data.objects.new('l',q);o.location=(l['x'],l['y'],max(l['z'],.3)+.25);S.collection.objects.link(o)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(.35,.45,.75,1);bg.inputs[1].default_value=.16
S.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices();[setattr(d,'use',d.type=='OPTIX') for d in p.devices];S.cycles.device='GPU';S.cycles.samples=48;S.cycles.use_denoising=True;S.cycles.max_bounces=5
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.55
def shot(n,w_=1600,h_=900):
    S.render.resolution_x,S.render.resolution_y=w_,h_;S.render.filepath=os.path.join(OUT,n+'.png');bpy.ops.render.render(write_still=True)
def want(n):return 'all' in SHOTS or n in SHOTS
def clear():
    for o in list(S.collection.objects):
        if o is not cam:bpy.data.objects.remove(o)
rooms=dict(commons=(0,.6),bar=(4.5,2.5),galley=(-4,3),bridge=(15.5,1),workshop=(-16,5.5),quiet=(0,9.5),stern=(-16.5,-7),dock=(0,-9.6),bunks=(16,-9.2),overview=(0,-.5))
if want('close') or any(want(k) for k in rooms):
    for n in need[:11]:put(n)
    for q in J['props']:put(q['mesh'],q['x'],q['y'],q['z'],q['rz'])
    lamps()
    st_=-math.pi/2
    char('hire1',*st['spawn'],-.9,WALK);char('hire2',1.2,-.6,-2.2,WALK);char('pym',*st['npc_pym'],-1.2);char('tam',*st['npc_tam'],st_-.3);char('quill',*st['npc_quill'],st_-.4);char('tutt',*st['npc_tutt'],st_);char('gasket',*st['npc_gasket'],st_+.3);char('hire3',-6.6,-9,-.4,WALK);char('hire4',*st['longline'],1.57)
    char('hire1',-12,8.4,1.6);char('hire2',14,-1.8,1.2);char('hire4',12.4,-9.4,-2,WALK);char('hire2',.9,9.4,1.9,WALK)
    for k,(x,y) in rooms.items():
        if not want(k):continue
        if k=='overview':look(x,y,0,31);shot(k,2000,1200)
        else:look(x,y,0,20 if k in('commons',) else 12.5);shot(k)
    if want('close'):
        for k,(x,y,h) in dict(hob=(-3.5,5.3,5),couch=(4,-3.2,6),tutt=(6,4.8,5),chapel=(0,11.4,6),bath=(17.5,-9.6,6),bench=(-18.5,7.8,6)).items():look(x,y,.6,h);shot('close_'+k,1100,620)
ALL=IDS+['gasket']
if want('cast') or want('castb') or want('face') or want('mini'):
    clear();bg.inputs[1].default_value=.35;pm=bpy.data.meshes.new('fl');pm.from_pydata([(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[],[(0,1,2,3)]);fm=bpy.data.materials.new('f');fm.use_nodes=True;next(n for n in fm.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.13,.085,.06,1);pm.materials.append(fm);S.collection.objects.link(bpy.data.objects.new('fl',pm))
    def L(x,y,z,e,c,r=.5):q=bpy.data.lights.new('l','POINT');q.energy=e;q.color=c;q.shadow_soft_size=r;o=bpy.data.objects.new('l',q);o.location=(x,y,z);S.collection.objects.link(o)
    L(-3,-5,4.5,420,(1,.75,.5),.8);L(4,-3,4,260,(1,.62,.35),.6);L(0,4,3.5,220,(.4,.65,1),.6)
    R_=[]
    for r,(yaw,pose) in enumerate(((-math.pi/2+.25,None),)):
        for i,c in enumerate(ALL):R_.append(char(c,(i-4)*1.05,0,yaw,pose))
    if want('cast'):look(0,0,.85,3.6,58);S.cycles.samples=96;shot('cast',2200,800)
    if want('face'):
        for i in range(0,9,3):look((i-3)*1.05,0,1.15,1.75,60);shot(f'face{i//3}',1500,760)
    if want('castb'):
        for o in R_:o.rotation_euler[2]+=2.6
        look(0,0,.85,3.6,50);shot('castb',2200,800)
        for o in R_:o.rotation_euler[2]-=2.6
    if want('mini'):
        for i,c in enumerate(ALL):char(c,(i-4)*1.05,-2.4,-.3,WALK);char(c,(i-4)*1.05,2.4,1.9,WALK)
        look(0,0,.5,9,37);shot('mini',1100,500)
