import bpy,sys,mathutils,math
# render candidate heads for a look
out=sys.argv[-1]
sc=bpy.context.scene
names=['GEO-body_female_realistic','GEO-body_male_realistic','GEO-body_female_stylized','GEO-body_male_stylized']
for o in bpy.data.objects:
    if o.type=='MESH' and any(k in o.name for k in ['head_','Head']): print('HEAD',o.name,o.dimensions[:],o.location[:])
sc.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in [i.identifier for i in sc.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_WORKBENCH'
sc.render.engine='BLENDER_WORKBENCH'
sc.display.shading.show_cavity=True
sc.render.resolution_x=500;sc.render.resolution_y=560
allo=[o for o in bpy.data.objects if o.type=='MESH']
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);sc.collection.objects.link(cam);sc.camera=cam;cd.lens=85
def shot(root,i,ang):
    keep={root}|set(root.children_recursive)
    for o in allo: o.hide_render=o not in keep
    for o in keep:
        for c in o.users_collection: c.hide_render=False
        for m in o.modifiers:
            if m.type=='MULTIRES': m.render_levels=m.total_levels; print(o.name,'multires',m.total_levels)
    bb=[root.matrix_world@mathutils.Vector(c) for c in root.bound_box]
    top=max(b.z for b in bb);cx=root.matrix_world.translation.x
    t=mathutils.Vector((cx,-0.03,top-0.14)); d=mathutils.Vector((math.sin(ang),-math.cos(ang),0.03))
    cam.location=t+d*1.15; cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'{out}/probe_{i}.png';bpy.ops.render.render(write_still=True)
i=0
hs=names+[o.name for o in bpy.data.objects if o.type=='MESH' and o.parent is None and 'ead' in o.name and 'primit' not in o.name]
for n in hs:
    if n in bpy.data.objects: print('SHOT',i,n);shot(bpy.data.objects[n],i,math.radians(35));i+=1
