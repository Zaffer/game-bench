"""Extract the CC0 realistic male/female busts (same topology) to npz, head-centred."""
import bpy,sys,numpy as np
out=sys.argv[-1]
dg=bpy.context.evaluated_depsgraph_get()
res={}
for s in ('female','male'):
    o=bpy.data.objects[f'GEO-body_{s}_realistic']
    for m in o.modifiers:
        if m.type=='MULTIRES': m.levels=m.render_levels=min(3,m.total_levels); m.show_viewport=True
    me0=o.data
    print('base',s,len(me0.vertices),[a.name for a in me0.attributes])
    o.hide_viewport=False;o.hide_set(False)
    for c in o.users_collection: c.hide_viewport=False
    dg=bpy.context.evaluated_depsgraph_get();dg.update()
    e=o.evaluated_get(dg);me=e.to_mesh()
    n=len(me.vertices);co=np.zeros(n*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    f=np.zeros(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',f);f=f.reshape(-1,4)
    fs=np.zeros(len(me.polygons),np.int32)
    if '.sculpt_face_set' in me.attributes: me.attributes['.sculpt_face_set'].data.foreach_get('value',fs)
    ey=[]
    for k in 'LR':
        eo=bpy.data.objects[f'GEO-body_{s}_realistic.eye.{k}']
        M=np.array(o.matrix_world.inverted()@eo.matrix_world);ec=np.zeros(len(eo.data.vertices)*3,np.float32);eo.data.vertices.foreach_get('co',ec);ec=ec.reshape(-1,3)@M[:3,:3].T+M[:3,3]
        print(s,k,'eye',ec.min(0),ec.max(0));ey.append(ec)
        if k=='L':
            ef=[list(p.vertices) for p in eo.data.polygons]
    print(s,n,len(f),co.min(0),co.max(0),np.unique(fs,return_counts=True))
    res[s+'_co']=co;res[s+'_f']=f;res[s+'_fs']=fs;res[s+'_eyeL']=ey[0];res[s+'_eyeR']=ey[1]
np.savez(out,**res)
