"""blender -b --factory-startup --python tools/parts/render.py -- <out dir> <worker k/n> [ids]  : path-traced pictures of every part and hull"""
import sys, os, json, math
import numpy as np, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'ships')); sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(HERE)); a = sys.argv[sys.argv.index('--') + 1:]; OUT, (k, n) = a[0], map(int, a[1].split('/')); only = a[2:]
import kit; from models import PARTS
CELL = 176; HULL = 420
CAT = dict(g=(1., .42, .12), r=(1., .68, .08), c=(.25, .66, .86), h=(.62, .52, .40), d=(.42, .74, .2), t=(.86, .42, .72), k=(.58, .34, 1.), a=(1., .26, .2))
SIZE = json.load(open(os.path.join(ROOT, '.cache/parts/size.json')))
jobs = [(i, PARTS[i], SIZE[i]) for i in SIZE if i in PARTS] + [(f'hull{i}', None, [1, 1]) for i in range(5)]
miss = [i for i in SIZE if i not in PARTS]
if miss and k == 0: print('NO MODEL', miss)
jobs = [j for q, j in enumerate(jobs) if q % n == k and (not only or j[0] in only)]
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.cycles.samples = 160; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = .1
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.22, .26, .34, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
def light(loc, e, c, s): d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.color = c; d.size = s; o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (-__import__('mathutils').Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
light((-2.6, 2.4, 3.6), 260, (1., .86, .68), 1.2); light((3.4, 1.4, 1.6), 130, (.5, .74, 1.), 1.); light((0, -3.4, 2.2), 45, (1., .8, .7), 2.5)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam
mt = bpy.data.materials.new('m'); mt.use_nodes = True; T = mt.node_tree; B = T.nodes['Principled BSDF']
def attr(nm): x = T.nodes.new('ShaderNodeAttribute'); x.attribute_name = nm; return x
A0, E0, S0 = attr('alb'), attr('emi'), attr('mr'); sep = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(S0.outputs['Color'], sep.inputs[0])
T.links.new(A0.outputs['Color'], B.inputs['Base Color']); T.links.new(sep.outputs[0], B.inputs['Metallic']); T.links.new(sep.outputs[1], B.inputs['Roughness']); T.links.new(E0.outputs['Color'], B.inputs['Emission Color']); B.inputs['Emission Strength'].default_value = 1.15
TILT = math.radians(27)
for id, fn, (cw, ch) in jobs:
    hull = fn is None
    if hull: z = np.load(os.path.join(ROOT, f'.cache/ships/parts/tug{int(id[4]) + 1}.npz')); import ast; meta = ast.literal_eval(str(z['meta'])); rec, F = z['rec'], z['F']; tint = np.array([1., .62, .2])
    else: m = kit.Mesh('x_' + id, sub=0, full=True); fn(m); meta, rec, F = m.finish(rays=32); tint = np.array(CAT[id[0]])
    P = np.array(meta['center']) + rec['p'][:, :3] / 32767 * np.array(meta['half']); c0 = rec['a'] / 255.; c1 = rec['b'] / 255.
    if hull: ang = 0
    lo, hi = P.min(0), P.max(0); P = P - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]
    # fit to the footprint as seen from the tilted camera
    c, s = math.cos(TILT), math.sin(TILT); v = P[:, 1] * c + P[:, 2] * s; x = P[:, 0]; W, H = (1., .86) if hull else (cw - .1, ch - .1); f = min(W / (x.max() - x.min()), H / (v.max() - v.min())); P = P * f; v = v * f
    me = bpy.data.meshes.new(id); me.from_pydata(P.tolist(), [], F.reshape(-1, 3).tolist()); me.update()
    alb = c0[:, :3] ** 2; tm = c1[:, 3:4]; alb = alb * (1 - tm) + alb * tint * 1.35 * tm; emi = c0[:, :3] ** 2 * c0[:, 3:4]; mr = np.column_stack([c1[:, 1], c1[:, 2], c1[:, 0]])
    for nm, dat in (('alb', alb * (.55 + .45 * c1[:, :1])), ('emi', emi), ('mr', mr)): at = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.column_stack([dat, np.ones(len(dat))]).ravel().astype('f4'))
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); nn = rec['n'][:, :3] / 127.; nn = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); me.normals_split_custom_set_from_vertices(nn.tolist()); me.materials.append(mt)
    o = bpy.data.objects.new(id, me); sc.collection.objects.link(o)
    cy = (v.max() + v.min()) / 2; up = np.array([0, c, s]); fwd = np.array([0, s, -c]); cam.location = (up * cy - fwd * 12).tolist(); cam.rotation_euler = (TILT, 0, 0); cam.rotation_euler = (-TILT, 0, 0) if False else (TILT, 0, 0)
    look = __import__('mathutils').Matrix((( 1, 0, 0), (0, up[1], -fwd[1]), (0, up[2], -fwd[2]))); cam.rotation_euler = look.to_euler()
    if hull: q = max(1., 1.); sc.render.resolution_x = HULL; sc.render.resolution_y = int(HULL * .9); cam.data.ortho_scale = 1.04
    else: sc.render.resolution_x = cw * CELL; sc.render.resolution_y = ch * CELL; cam.data.ortho_scale = max(cw, ch)
    sc.render.filepath = os.path.join(OUT, id + '.png'); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
print('DONE', k, len(jobs))
