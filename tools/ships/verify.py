"""Re-parse the shipped pack, check it, and render contact sheets FROM THE PACK DATA.
blender -b --factory-startup --python tools/ships/verify.py -- [--out f.png] [--px 40 (pixels/metre) | --cell 260] [--tint conc|berth|none] [--tilt deg] [--cols n] [globs...]
No globs = checks only.  Exit code 1 on any failed check."""
import sys, os, json, math, fnmatch, argparse
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = os.path.join(ROOT, 'assets/models')
ap = argparse.ArgumentParser(); ap.add_argument('names', nargs='*'); ap.add_argument('--out', default=os.path.join(ROOT, '.cache/ships/sheet.png'))
ap.add_argument('--px', type=float, default=0); ap.add_argument('--cell', type=int, default=300); ap.add_argument('--tint', default='auto'); ap.add_argument('--tilt', type=float, default=0)
ap.add_argument('--cols', type=int, default=0); ap.add_argument('--anchors', action='store_true'); ap.add_argument('--ao', action='store_true'); ap.add_argument('--spp', type=int, default=48); ap.add_argument('--yaw', type=float, default=0)
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
J = json.load(open(os.path.join(D, 'ships.json')))['meshes']; B = open(os.path.join(D, 'ships.bin'), 'rb').read()
REQ = {'tug[1-5]': 'gun0 gun1 gun2 gun3 winch eng0 eng1 rcsL rcsR lamp', 'w_*': 'muzzle0', 'e_*': 'eng0 muzzle0', 'e_gunship': 'mod0 mod1 mod2 mod3', 'e_bulwark': 'mod0', 'm_gun': 'muzzle0', 'm_turret': 'muzzle0',
       'b_auditor_hull': ' '.join([f'mod{i}' for i in range(8)] + ['core eng0 eng1 eng2 eng3 bay0 bay1']), 'tender': 'dock stern'}
WANT = '''pan tug1 tug2 tug3 tug4 tug5 w_rivet w_auto w_scatter w_rail w_arc w_cutter w_flak w_seeker p_radiator p_armor p_thruster p_winch p_reactor p_dish hook pod bollard recorder drone
e_pip e_lancer e_bulwark e_stitcher e_cantor e_herald e_snare e_gunship e_wick m_shield m_gun m_mortar m_lance m_engine m_repair m_turret b_auditor_hull b_auditor_core b_auditor_plate b_qm_ring b_qm_eye b_qm_arm
b_qm_shutter b_qm_node tender rock1 rock2 rock3 rock4 rock5 rock6 rock7 rock8 hulk1 hulk2 hulk3 hulk4 hulk5 wreck1 wreck2 wreck3 wreck4 container crate scrap1 scrap2 scrap3 scrap4 mine missile bomb buoy clamp relay girder pylon'''.split()
bad = [f'missing {n}' for n in WANT if n not in J]; end = 0; tot = 0; data = {}
for n, m in J.items():
    v, i, o = m['v'], m['i'], m['off']
    if o % 4 or o < end: bad.append(n + ' offset')
    p = np.frombuffer(B, '<i2', v * 4, o).reshape(v, 4); q = o + v * 8
    nr = np.frombuffer(B, 'i1', v * 4, q).reshape(v, 4); c0 = np.frombuffer(B, 'u1', v * 4, q + v * 4).reshape(v, 4); c1 = np.frombuffer(B, 'u1', v * 4, q + v * 8).reshape(v, 4)
    ix = np.frombuffer(B, '<u4', i, q + v * 12); end = q + v * 12 + i * 4; tot += i // 3
    P = p[:, :3] / 32767 * np.array(m['half']) + np.array(m['center'])
    if ix.max() >= v: bad.append(n + ' index range')
    if i % 3: bad.append(n + ' index count')
    l = np.linalg.norm(nr[:, :3] / 127, axis=1)
    if l.min() < .9 or l.max() > 1.1: bad.append(f'{n} normals {l.min():.2f}..{l.max():.2f}')
    if abs(np.linalg.norm(P, axis=1).max() - m['radius']) > .02 + m['radius'] * .001: bad.append(n + ' radius')
    if np.any(np.abs(p[:, :3]).max(0) < 32000): bad.append(n + ' bounds not tight')
    T = ix.reshape(-1, 3); g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(g, axis=1); av = nr[T, :3].sum(1)
    flip = ((g * av).sum(1) < 0) & (ar > 1e-5 * m['radius'] ** 2)
    if flip.mean() > .02: bad.append(f'{n} winding disagrees with normals on {flip.mean():.1%}')
    for k, x in m['anchors'].items():
        if np.linalg.norm(x) > m['radius'] * 1.35 + .1: bad.append(f'{n} anchor {k} far out')
    for pat, need in REQ.items():
        if fnmatch.fnmatch(n, pat):
            for k in need.split():
                if k not in m['anchors']: bad.append(f'{n} lacks anchor {k}')
    data[n] = (P, nr, c0, c1, T)
if end != len(B): bad.append(f'bin size {len(B)} != {end}')
if len(B) > 3.2e6: bad.append(f'bin over budget {len(B)}')
print(f'VERIFY {len(J)} meshes {tot} tris {len(B) / 1e6:.3f} MB', 'OK' if not bad else 'PROBLEMS:'); [print('VERIFY  -', b) for b in bad]
if a.names:
    import bpy
    from mathutils import Matrix
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    names = [n for pat in a.names for n in J if fnmatch.fnmatch(n, pat)]
    TINT = {'conc': (.62, .78, 1.0), 'berth': (1.0, .62, .2), 'player': (1.0, .42, .12), 'none': (1, 1, 1)}
    s2l = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; t = mt.node_tree; t.nodes.clear(); N = t.nodes.new; Lk = t.links.new
    out = N('ShaderNodeOutputMaterial'); pb = N('ShaderNodeBsdfPrincipled'); at = N('ShaderNodeVertexColor'); at.layer_name = 'col'; am = N('ShaderNodeVertexColor'); am.layer_name = 'mat'; sp = N('ShaderNodeSeparateColor')
    Lk(am.outputs[0], sp.inputs[0]); Lk(at.outputs[0], pb.inputs['Base Color']); Lk(sp.outputs[1], pb.inputs['Metallic']); Lk(sp.outputs[2], pb.inputs['Roughness'])
    Lk(at.outputs[0], pb.inputs['Emission Color']); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 2.2; Lk(at.outputs['Alpha'], mu.inputs[0]); Lk(mu.outputs[0], pb.inputs['Emission Strength'])
    ge = N('ShaderNodeNewGeometry'); tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); Lk(ge.outputs['Backfacing'], mx.inputs[0]); Lk(pb.outputs[0], mx.inputs[1]); Lk(tr.outputs[0], mx.inputs[2]); Lk(mx.outputs[0], out.inputs[0])
    rad = {n: max(J[n]['half'][0] + abs(J[n]['center'][0]), J[n]['half'][1] + abs(J[n]['center'][1])) for n in names}
    cols = a.cols or max(1, round(math.sqrt(len(names) * 1.7))); rows = math.ceil(len(names) / cols)
    cell = a.cell; W, H = cols * cell, rows * (cell + 18)
    if a.px: # true scale: cell = biggest mesh
        cell = int(max(rad.values()) * 2 * a.px * 1.15); W, H = cols * cell, rows * (cell + 18)
    for k, n in enumerate(names):
        P, nr, c0, c1, T = data[n]; me = bpy.data.meshes.new(n); me.from_pydata(P.tolist(), [], T.tolist()); me.normals_split_custom_set_from_vertices((nr[:, :3] / 127).tolist())
        tn = a.tint if a.tint != 'auto' else ('player' if n.startswith(('tug', 'w_', 'p_')) else 'none' if n.startswith(('b_', 'tender', 'rock', 'e_wick')) else ('conc', 'berth')[k % 2])
        tint = np.array(TINT[tn]); rgb = s2l(c0[:, :3] / 255); tm = c1[:, 3:4] / 255; rgb = rgb * (1 - tm + tm * tint); ao = c1[:, :1] / 255; rgb = rgb * (.25 + .75 * ao) if not a.ao else np.repeat(ao, 3, 1)
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.column_stack([rgb, c0[:, 3] / 255 * (0 if a.ao else 1)]).astype('f').ravel())
        cm = me.color_attributes.new('mat', 'FLOAT_COLOR', 'POINT'); cm.data.foreach_set('color', np.column_stack([c1[:, :1] / 255, c1[:, 1:3] / 255, c1[:, 3:4] / 255]).astype('f').ravel())
        me.materials.append(mt); ob = bpy.data.objects.new(n, me); S.collection.objects.link(ob)
        cx = (k % cols + .5) * cell; cy = H - (k // cols) * (cell + 18) - cell / 2
        s = a.px if a.px else cell * .46 / (rad[n] if not a.tilt else J[n]['radius'])
        ob.matrix_world = Matrix.Translation((cx, cy, 0)) @ Matrix.Rotation(-math.radians(a.tilt), 4, 'X') @ Matrix.Rotation(math.radians(a.yaw), 4, 'Z') @ Matrix.Scale(s, 4)
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = f'{n}  {len(T)}t'; cu.size = 13; to = bpy.data.objects.new('t', cu); S.collection.objects.link(to); to.location = (cx - cell / 2 + 4, cy - cell / 2 - 14, 400)
        tm2 = bpy.data.materials.get('txt') or bpy.data.materials.new('txt'); tm2.use_nodes = True; tm2.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (.6, .7, .8, 1); tm2.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1; cu.materials.append(tm2)
        if a.anchors:
            for kx, x in J[n]['anchors'].items():
                q = ob.matrix_world @ __import__('mathutils').Vector(x); cu = bpy.data.curves.new('t', 'FONT'); cu.body = '+' + kx; cu.size = 10; to = bpy.data.objects.new('t', cu); S.collection.objects.link(to); to.location = (q.x - 3, q.y - 3, 390); cu.materials.append(tm2)
    wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.035, .05, .075, 1); bg.inputs[1].default_value = 6
    # invisible-to-camera bright sky, dark backdrop
    lp = wd.node_tree.nodes.new('ShaderNodeLightPath'); b2 = wd.node_tree.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value = (.012, .017, .026, 1); mw = wd.node_tree.nodes.new('ShaderNodeMixShader')
    wd.node_tree.links.new(lp.outputs['Is Camera Ray'], mw.inputs[0]); wd.node_tree.links.new(bg.outputs[0], mw.inputs[1]); wd.node_tree.links.new(b2.outputs[0], mw.inputs[2]); wd.node_tree.links.new(mw.outputs[0], wd.node_tree.nodes['World Output'].inputs[0])
    for e, col, ang, sz in ((3.6, (1, .9, .78), (.75, .0, 2.3), .15), (1.1, (.5, .7, 1), (1.1, 0, -.9), .5)):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = col; l.angle = sz; o = bpy.data.objects.new('s', l); o.rotation_euler = ang; S.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(W, H); c.clip_end = 5000; o = bpy.data.objects.new('c', c); o.location = (W / 2, H / 2, 2000); S.collection.objects.link(o); S.camera = o
    S.render.engine = 'CYCLES'; pr = bpy.context.preferences; pr.addons['cycles'].preferences.compute_device_type = 'OPTIX'; pr.addons['cycles'].preferences.get_devices()
    for d in pr.addons['cycles'].preferences.devices: d.use = d.type == 'OPTIX'
    S.cycles.device = 'GPU'; S.cycles.samples = a.spp; S.cycles.use_denoising = False; S.cycles.max_bounces = 3; S.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
    S.view_settings.view_transform = 'Standard'; S.render.resolution_x, S.render.resolution_y = W, H; S.render.resolution_percentage = 100; S.render.filepath = a.out; S.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True); print('RENDER', a.out, W, H)
sys.exit(1 if bad else 0)
