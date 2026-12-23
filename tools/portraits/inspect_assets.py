import bpy
for o in bpy.data.objects:
    if o.type=='MESH': print("OBJ",o.name,len(o.data.vertices),[round(x,2) for x in o.dimensions],[round(x,2) for x in o.location],[m.type for m in o.modifiers],o.parent.name if o.parent else '',[u.name for u in o.data.uv_layers],len(o.vertex_groups), [a.name for a in o.data.attributes if not a.name.startswith('.')][:8])
    else: print("OTH",o.name,o.type)
