"""Generate low-poly military GLB assets for IRONHAIL."""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "models")
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")


def mat(name, color, metallic=0.15, roughness=0.55, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emit
    return m


def assign(obj, material):
    if obj.data.materials:
        obj.data.materials[0] = material
    else:
        obj.data.materials.append(material)


def cube(name, loc, scale, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign(obj, material)
    return obj


def cyl(name, loc, radius, depth, material, rot=(0, 0, 0), verts=12):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, material)
    return obj


def sphere(name, loc, radius, material, segs=10):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segs, ring_count=max(6, segs // 2), radius=radius, location=loc
    )
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, material)
    return obj


def cone(name, loc, r1, depth, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(
        vertices=10, radius1=r1, radius2=0.02, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, material)
    return obj


def join_all(name):
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    obj.location = (0, 0, 0)
    # sit on ground
    min_z = min((obj.matrix_world @ Vector(c)).z for c in obj.bound_box)
    obj.location.z -= min_z
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def export(name):
    path = os.path.join(OUT, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print("wrote", path)


def make_soldier(name, cloth, vest, skin, accent, bulk=1.0):
    reset()
    m_cloth = mat("cloth", cloth, 0.05, 0.7)
    m_vest = mat("vest", vest, 0.2, 0.5)
    m_skin = mat("skin", skin, 0.0, 0.6)
    m_boot = mat("boot", (0.08, 0.07, 0.06), 0.1, 0.8)
    m_gun = mat("gun", (0.12, 0.12, 0.13), 0.7, 0.35)
    m_helm = mat("helm", accent, 0.25, 0.45)
    m_eye = mat("eye", (0.05, 0.05, 0.05), 0.0, 0.3)
    m_pack = mat("pack", (vest[0] * 0.7, vest[1] * 0.7, vest[2] * 0.7), 0.15, 0.6)
    w = 1.0 * bulk

    # legs
    cube("lleg", (-0.12 * w, 0.0, 0.38), (0.16 * w, 0.18, 0.72), m_cloth)
    cube("rleg", (0.12 * w, 0.0, 0.38), (0.16 * w, 0.18, 0.72), m_cloth)
    cube("lknee", (-0.12 * w, 0.08, 0.42), (0.18 * w, 0.16, 0.12), m_vest)
    cube("rknee", (0.12 * w, 0.08, 0.42), (0.18 * w, 0.16, 0.12), m_vest)
    cube("lboot", (-0.12 * w, 0.06, 0.08), (0.18 * w, 0.28, 0.14), m_boot)
    cube("rboot", (0.12 * w, 0.06, 0.08), (0.18 * w, 0.28, 0.14), m_boot)
    # torso
    cube("torso", (0, 0, 0.98), (0.46 * w, 0.28, 0.52), m_cloth)
    cube("vest", (0, 0.02, 1.02), (0.52 * w, 0.34, 0.42), m_vest)
    cube("belt", (0, 0, 0.74), (0.48 * w, 0.30, 0.08), m_boot)
    cube("lpad", (-0.30 * w, 0.02, 1.18), (0.16 * w, 0.22, 0.12), m_vest)
    cube("rpad", (0.30 * w, 0.02, 1.18), (0.16 * w, 0.22, 0.12), m_vest)
    cube("pack", (0, -0.22, 1.02), (0.32 * w, 0.16, 0.38), m_pack)
    cube("pouch", (0.18 * w, 0.16, 0.86), (0.12, 0.10, 0.14), m_boot)
    # arms
    cube("larm", (-0.34 * w, 0.08, 1.02), (0.14 * w, 0.16, 0.46), m_cloth)
    cube("rarm", (0.34 * w, 0.12, 1.00), (0.14 * w, 0.16, 0.46), m_cloth)
    cube("lhand", (-0.34 * w, 0.18, 0.78), (0.12, 0.12, 0.12), m_skin)
    cube("rhand", (0.28 * w, 0.28, 0.82), (0.12, 0.12, 0.12), m_skin)
    # head
    sphere("head", (0, 0.02, 1.40), 0.16, m_skin, 12)
    cube("helm", (0, 0.0, 1.50), (0.36 * w, 0.38, 0.16), m_helm)
    cube("brim", (0, 0.12, 1.46), (0.38 * w, 0.16, 0.05), m_helm)
    cube("visor", (0, 0.16, 1.40), (0.22, 0.08, 0.08), m_eye)
    cube("rail", (0.16 * w, -0.02, 1.52), (0.05, 0.18, 0.08), m_gun)
    # rifle
    cube("rifle", (0.18, 0.42, 0.92), (0.08, 0.72, 0.10), m_gun)
    cube("stock", (0.18, 0.10, 0.90), (0.07, 0.18, 0.12), m_gun)
    cube("mag", (0.18, 0.38, 0.80), (0.06, 0.10, 0.16), m_gun)
    cube("sight", (0.18, 0.40, 1.00), (0.04, 0.10, 0.06), m_gun)
    cyl("barrel", (0.18, 0.82, 0.94), 0.025, 0.22, m_gun, rot=(math.pi / 2, 0, 0), verts=8)
    join_all(name)
    export(name)


def make_crate():
    reset()
    wood = mat("wood", (0.42, 0.30, 0.16), 0.05, 0.75)
    band = mat("band", (0.25, 0.22, 0.18), 0.4, 0.5)
    mark = mat("mark", (0.55, 0.18, 0.12), 0.1, 0.6)
    cube("box", (0, 0, 0.69), (0.9, 0.9, 1.38), wood)
    cube("b1", (0, 0, 0.69), (0.94, 0.12, 1.42), band)
    cube("b2", (0, 0, 0.69), (0.12, 0.94, 1.42), band)
    cube("lbl", (0, 0.46, 0.82), (0.35, 0.02, 0.18), mark)
    join_all("crate")
    export("crate")


def make_barrel():
    reset()
    body = mat("body", (0.45, 0.12, 0.08), 0.45, 0.4)
    ring = mat("ring", (0.2, 0.2, 0.2), 0.6, 0.35)
    yel = mat("yel", (0.75, 0.62, 0.12), 0.2, 0.45)
    cyl("drum", (0, 0, 0.5), 0.32, 1.0, body, verts=14)
    cyl("r1", (0, 0, 0.22), 0.335, 0.06, ring, verts=14)
    cyl("r2", (0, 0, 0.78), 0.335, 0.06, ring, verts=14)
    cube("haz", (0, 0.32, 0.5), (0.18, 0.02, 0.22), yel)
    join_all("barrel")
    export("barrel")


def make_sandbag():
    reset()
    bag = mat("bag", (0.45, 0.40, 0.26), 0.0, 0.85)
    cube("a", (0, 0, 0.16), (1.1, 0.38, 0.28), bag)
    cube("b", (0.08, 0.02, 0.40), (1.0, 0.36, 0.26), bag)
    cube("c", (-0.05, -0.01, 0.64), (0.95, 0.34, 0.24), bag)
    cube("d", (0.04, 0.01, 0.88), (0.92, 0.32, 0.24), bag)
    cube("e", (-0.03, -0.02, 1.12), (0.88, 0.30, 0.22), bag)
    cube("f", (0.02, 0.01, 1.34), (0.84, 0.28, 0.22), bag)
    join_all("sandbag")
    export("sandbag")


def make_wall():
    reset()
    conc = mat("conc", (0.38, 0.37, 0.34), 0.05, 0.8)
    trim = mat("trim", (0.22, 0.22, 0.2), 0.1, 0.7)
    cube("wall", (0, 0, 1.1), (2.4, 0.38, 2.2), conc)
    cube("cap", (0, 0, 2.22), (2.5, 0.46, 0.12), trim)
    join_all("wall")
    export("wall")


def make_building():
    reset()
    wall = mat("wall", (0.40, 0.36, 0.30), 0.05, 0.78)
    roof = mat("roof", (0.22, 0.20, 0.18), 0.15, 0.7)
    win = mat("win", (0.15, 0.22, 0.28), 0.4, 0.2, emit=0.4)
    door = mat("door", (0.18, 0.14, 0.10), 0.1, 0.7)
    cube("body", (0, 0, 1.6), (4.2, 3.4, 3.2), wall)
    cube("roof", (0, 0, 3.35), (4.5, 3.7, 0.28), roof)
    cube("door", (0, 1.72, 0.85), (0.9, 0.08, 1.7), door)
    cube("w1", (-1.2, 1.72, 2.0), (0.7, 0.06, 0.6), win)
    cube("w2", (1.2, 1.72, 2.0), (0.7, 0.06, 0.6), win)
    cube("w3", (-1.2, -1.72, 2.0), (0.7, 0.06, 0.6), win)
    cube("w4", (1.2, -1.72, 2.0), (0.7, 0.06, 0.6), win)
    join_all("building")
    export("building")


def make_tank():
    reset()
    hull = mat("hull", (0.28, 0.32, 0.22), 0.35, 0.5)
    track = mat("track", (0.08, 0.08, 0.08), 0.2, 0.8)
    metal = mat("metal", (0.18, 0.18, 0.18), 0.7, 0.35)
    cube("hull", (0, 0, 0.7), (2.4, 3.4, 0.7), hull)
    cube("glacis", (0, 1.3, 0.85), (2.2, 1.0, 0.45), hull, rot=(0.35, 0, 0))
    cube("ltrack", (-1.25, 0, 0.38), (0.4, 3.5, 0.7), track)
    cube("rtrack", (1.25, 0, 0.38), (0.4, 3.5, 0.7), track)
    cube("turret", (0, -0.15, 1.25), (1.5, 1.7, 0.55), hull)
    cyl("barrel", (0, 1.5, 1.28), 0.09, 2.2, metal, rot=(math.pi / 2, 0, 0), verts=10)
    cube("hatch", (0.25, -0.2, 1.58), (0.45, 0.45, 0.12), metal)
    join_all("tank")
    export("tank")


def make_drone():
    reset()
    body = mat("body", (0.32, 0.18, 0.12), 0.45, 0.38)
    arm = mat("arm", (0.18, 0.14, 0.12), 0.4, 0.45)
    glow = mat("glow", (0.95, 0.22, 0.08), 0.1, 0.3, emit=3.4)
    cube("core", (0, 0, 0.2), (0.55, 0.55, 0.22), body)
    cube("ax", (0, 0, 0.2), (1.5, 0.1, 0.07), arm)
    cube("az", (0, 0, 0.2), (0.1, 1.5, 0.07), arm)
    for x, y in ((0.65, 0.65), (0.65, -0.65), (-0.65, 0.65), (-0.65, -0.65)):
        cyl("rotor", (x, y, 0.28), 0.26, 0.03, arm, verts=10)
    sphere("eye", (0, 0.26, 0.18), 0.11, glow, 8)
    join_all("drone")
    export("drone")


def make_heli():
    reset()
    body = mat("body", (0.38, 0.28, 0.16), 0.35, 0.42)
    glass = mat("glass", (0.35, 0.55, 0.62), 0.55, 0.12, emit=0.35)
    metal = mat("metal", (0.22, 0.22, 0.2), 0.65, 0.28)
    red = mat("red", (0.95, 0.18, 0.08), 0.15, 0.3, emit=2.4)
    stripe = mat("stripe", (0.72, 0.16, 0.08), 0.2, 0.4)
    cube("fuse", (0, 0, 0.9), (1.3, 3.6, 1.1), body)
    cube("stripe", (0, 0.1, 0.95), (1.34, 2.4, 0.18), stripe)
    cube("nose", (0, 1.9, 0.85), (1.0, 0.9, 0.8), body)
    cube("cockpit", (0, 1.7, 1.15), (0.9, 0.8, 0.5), glass)
    cube("tail", (0, -2.4, 1.15), (0.28, 2.0, 0.28), body)
    cube("fin", (0, -3.3, 1.55), (0.08, 0.5, 0.8), body)
    cube("rotor", (0, 0, 1.7), (5.6, 0.22, 0.06), metal)
    cube("rotor2", (0, 0, 1.7), (0.22, 5.6, 0.06), metal)
    cyl("mast", (0, 0, 1.55), 0.08, 0.3, metal, verts=8)
    cube("tailr", (0.2, -3.3, 1.55), (0.04, 0.7, 0.7), metal)
    cube("gun", (0, 1.4, 0.4), (0.2, 0.8, 0.2), metal)
    sphere("lamp", (0, 2.3, 0.7), 0.16, red, 8)
    sphere("lamp2", (-0.55, 0.2, 0.55), 0.1, red, 8)
    sphere("lamp3", (0.55, 0.2, 0.55), 0.1, red, 8)
    join_all("heli")
    export("heli")


def make_pickup(name, color):
    reset()
    box = mat("box", color, 0.2, 0.45, emit=0.6)
    dark = mat("dark", (0.1, 0.1, 0.1), 0.3, 0.5)
    cube("c", (0, 0, 0.22), (0.4, 0.4, 0.4), box)
    cube("cross", (0, 0, 0.22), (0.42, 0.12, 0.12), dark)
    join_all(name)
    export(name)


def make_technical():
    reset()
    paint = mat("paint", (0.35, 0.28, 0.16), 0.25, 0.55)
    metal = mat("metal", (0.12, 0.12, 0.12), 0.6, 0.4)
    glass = mat("glass", (0.15, 0.2, 0.22), 0.5, 0.2)
    cube("bed", (0, -0.4, 0.7), (1.6, 2.0, 0.35), paint)
    cube("cab", (0, 0.9, 1.05), (1.55, 1.1, 0.9), paint)
    cube("wind", (0, 1.4, 1.2), (1.3, 0.08, 0.5), glass)
    cube("gun", (0, -0.5, 1.15), (0.12, 1.1, 0.12), metal)
    for x, y in ((-0.75, 0.9), (0.75, 0.9), (-0.75, -0.9), (0.75, -0.9)):
        cyl("wh", (x, y, 0.38), 0.38, 0.28, metal, rot=(0, math.pi / 2, 0), verts=10)
    join_all("technical")
    export("technical")


def make_tree():
    reset()
    bark = mat("bark", (0.22, 0.14, 0.08), 0.0, 0.9)
    leaf = mat("leaf", (0.16, 0.28, 0.12), 0.0, 0.8)
    cyl("trunk", (0, 0, 0.7), 0.16, 1.4, bark, verts=7)
    cone("c1", (0, 0, 1.8), 0.9, 1.4, leaf)
    cone("c2", (0, 0, 2.5), 0.65, 1.1, leaf)
    join_all("tree")
    export("tree")


def make_tower():
    reset()
    metal = mat("metal", (0.25, 0.25, 0.24), 0.5, 0.45)
    wood = mat("wood", (0.3, 0.24, 0.16), 0.05, 0.75)
    cube("p1", (-0.7, -0.7, 1.6), (0.16, 0.16, 3.2), metal)
    cube("p2", (0.7, -0.7, 1.6), (0.16, 0.16, 3.2), metal)
    cube("p3", (-0.7, 0.7, 1.6), (0.16, 0.16, 3.2), metal)
    cube("p4", (0.7, 0.7, 1.6), (0.16, 0.16, 3.2), metal)
    cube("deck", (0, 0, 3.2), (1.8, 1.8, 0.12), wood)
    cube("rail", (0, 0, 3.55), (1.8, 1.8, 0.08), metal)
    join_all("tower")
    export("tower")


if __name__ == "__main__":
    make_soldier("soldier", (0.22, 0.28, 0.18), (0.18, 0.22, 0.14), (0.55, 0.42, 0.32), (0.16, 0.2, 0.14), 1.0)
    make_soldier("enemy", (0.32, 0.22, 0.16), (0.28, 0.16, 0.12), (0.5, 0.38, 0.28), (0.35, 0.12, 0.1), 1.0)
    make_soldier("heavy", (0.2, 0.2, 0.22), (0.15, 0.15, 0.16), (0.48, 0.36, 0.28), (0.12, 0.12, 0.13), 1.22)
    make_crate()
    make_barrel()
    make_sandbag()
    make_wall()
    make_building()
    make_tank()
    make_drone()
    make_heli()
    make_technical()
    make_tree()
    make_tower()
    make_pickup("medkit", (0.75, 0.15, 0.12))
    make_pickup("ammobox", (0.2, 0.45, 0.2))
    print("all models done")
