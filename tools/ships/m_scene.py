from reg import *
NAVY = mat('3f4c5a', .2, .7, wearc='93a2b0', wear=.6, grime=1.4); NAVY2 = mat('566472', .2, .7, wearc='a8b6c2', wear=.6, grime=1.4)
OCHRE = mat('7d6238', .15, .7, wearc='c8ac78', wear=.6, grime=1.4); HULLG = mat('585a58', .2, .7, wearc='a0a29c', wear=.6, grime=1.5)
CREAM = mat('cfc3a4', 0, .6, wearc='fff4d8', wear=.45, grime=1.1); SAGE = mat('5f7d68', 0, .6, wearc='b4d0b8', wear=.5, grime=1.1); BRICK = mat('9c4a34', 0, .65, wearc='e0a48c', wear=.5, grime=1.1)
WOOD = mat('7a5a3c', 0, .8, wearc='b09068', wear=.4, grime=1.2)


# ================================================================ MV SECOND HELPING ===========================
@mesh('tender', sub=6.2, ao_dist=2.6, chips=90, view=.5)
def tender(m):
    R = random.Random(4)
    o = sym([(35, 0), (34.4, 3), (32, 6.6), (27.5, 9.4), (20, 10.6), (-26, 10.6), (-31.5, 9), (-33, 6.5), (-33, 0)])
    m.plate(offset(clean(o), .45), -3.2, -.8, RUBBER, .4, bottom=True); m.plate(o, -1.2, 0, BRICK, .35, skirt=0); m.plate(offset(clean(o), -.9), -.02, .08, DECK, .05, skirt=0)
    for s in (-1, 1):
        for k in range(13): m.tyre(-25 + k * 3.7, s * 11.1, -.6, .95, .7)
    for s in (-1, 1): m.tyre(30.2, s * 8.7, -.6, .95, .7, -s * .62); m.tyre(33.6, s * 5.0, -.6, .95, .7, -s * 1.0)
    # deck laid in odd lots of plate over nineteen years, with a yellow walkway worn into it
    tones = (mat('4a4c4c', .1, .75), mat('565650', .1, .75), mat('3f4448', .1, .75), mat('5c564a', .1, .8), mat('4b524c', .1, .75))
    for i in range(17):
        for j in range(5):
            x0 = -31.2 + i * 3.35; y0 = -9.5 + j * 3.8
            if (i == 0 and j in (0, 4)): continue
            m.flat([(x0, y0), (x0 + 3.27, y0), (x0 + 3.27, y0 + 3.72), (x0, y0 + 3.72)], .086, R.choice(tones), R.uniform(.88, 1.12))
    for x0, x1, y in ((-22, 24.4, -.6), (16, 24.4, .9)): m.flat([(x0, y - .13), (x1, y - .13), (x1, y + .13), (x0, y + .13)], .1, YELLOW, .8)
    # ---- foredeck: timbered, anchor winch, bell lamp, hazard bow
    for k in range(9): m.box(24.6 + k * .98, 0, .08, .9, 2 * min(8.4, (34.6 - (24.6 + k * .98)) * 1.15 + 1.4), .1, WOOD, .04, skirt=0)
    m.drum(29.5, 0, 1.3, 1.1, 3.4, turns=6, m=YELLOW); m.box(29.5, 2.3, .18, 1.5, 1.0, 1.0, RED, .1); m.box(29.5, -2.3, .18, 1.5, 1.0, 1.4, FR, .1)
    m.cable((30.4, 0, 1.4), (34.6, 0, .4), .13, STEEL); m.lamp(33.2, 0, .3, .4, G_LAMP); m.hazard(32.6, 3.4, .22, 3.2, .6, 6, rot=-1.02); m.hazard(32.6, -3.4, .22, 3.2, .6, 6, rot=1.02)
    # ---- container garden: two stacks forward of the house
    cols = (TEAL, ORANGE, CREAM, BLUE, YELLOW, SAGE, BRICK, NAVY2)
    for i, (x, y, z, c) in enumerate(((21, 7.4, .08, 0), (21, 4.9, .08, 1), (17.6, 7.4, .08, 2), (21, 7.4, 1.6, 3), (21.2, -7.4, .08, 4), (21.2, -4.9, .08, 0), (17.4, -7.4, .08, 6))):
        m.box(x, y, z, 3.2, 2.2, 1.5, cols[c], .1)
        for k in range(5): m.box(x - 1.2 + k * .6, y, z + 1.5, .22, 1.9, .06, cols[c], .03, skirt=0)
    # vegetable dome
    m.ring(17.6, 4.4, .08, 1.35, 1.75, .6, STEEL, n=20, bevel=.1); m.lathe([(1.35, .5), (1.1, 1.2), (.6, 1.6), (.001, 1.72)], mat('6fbf5a', 0, .3, 0, .35, wear=0, grime=.2), 14, at=(17.6, 4.4, 0), axis='z', split=70, wear=0)
    for k in range(4): a = math.pi * k / 4; c, s = 1.4 * math.cos(a), 1.4 * math.sin(a); m.tube([(17.6 - c, 4.4 - s, .6), (17.6 - c * .5, 4.4 - s * .5, 1.6), (17.6 + c * .5, 4.4 + s * .5, 1.6), (17.6 + c, 4.4 + s, .6)], .05, STEEL, 4, caps=False)
    # ---- main house: three wandering storeys, warm windows all round
    m.cbox(7.4, 0.4, .08, 15, 12.6, 1.5, CREAM, 1.0, .18)
    for s in (-1, 1):
        for k in range(8): m.box(1.4 + k * 1.7, .4 + s * 6.36, .75, .95, .3, .5, G_WARM, .05, skirt=0)
    m.cbox(8.0, .9, 1.58, 11.5, 9.0, 1.3, CREAM, .9, .16)
    for s in (-1, 1):
        for k in range(6): m.box(3.6 + k * 1.75, .9 + s * 4.55, 2.1, .95, .28, .45, G_WARM, .05, skirt=0)
    m.box(3.2, -2.0, 2.88, 2.6, 2.4, .16, BRICK, .08, rot=.04); m.box(4.0, 3.2, 2.88, 3.0, 2.0, .14, SAGE, .07, rot=-.03); m.box(6.6, -2.2, 2.88, 2.0, 1.6, .12, RUST, .06)
    for k in range(3): m.box(6.4 + k * 1.35, 3.3, 2.88, .95, 1.9, .16, STEEL, .05); m.box(6.4 + k * 1.35, 3.3, 3.04, .7, 1.6, .05, G_WARM, .02, skirt=0)     # galley skylights
    cabin(m, 11.1, .9, 2.88, 3.4, 6.2, 1.7, CREAM, BRICK, rake=.9, tap=.35, c=.5, roofh=.25, posts=False)
    for y in (-1.6, -.2, 1.2, 2.6): m.bar((12.75 + .3, y + .2, 3.7), (11.95, y + .2, 4.62), .16, .12, FR, .03, skirt=0)
    m.box(10.4, .9, 4.82, 1.6, 1.0, .22, YELLOW, .06); m.lamp(10.3, 3.0, 4.82, .26, G_RED); m.lamp(10.3, -1.3, 4.82, .26, G_GREEN)
    with m.at(9.4, -3.0, 3.4, ry=.2, rz=.6): m.lathe([(.001, 0), (.8, .1), (1.5, .5), (1.6, .62), (1.4, .6), (.7, .22), (.001, .16)], PORCELAIN, 18, axis='z', mats=[STEEL, STEEL, RED, RED, PORCELAIN, PORCELAIN], split=45); m.tube([(0, 0, .1), (0, 0, 1.0)], .07, STEEL, 4)
    # washing line, because people live here
    m.cable((2.2, 5.2, 3.6), (9.2, 5.9, 3.6), .04, STEEL)
    for k, c in enumerate((RED, PORCELAIN, BLUE, YELLOW, PORCELAIN, VIOLET, TEAL)): m.flat(rect(2.9 + k * .92, 5.45 + k * .07, .62, .9 + .25 * (k % 3), .1), 3.55, c)
    # roof terrace: striped umbrella, table, planters
    for k in range(8):
        a, b = TAU * k / 8, TAU * (k + 1) / 8; c = RED if k % 2 else PORCELAIN; q = [(4.6, .7, 4.5), (4.6 + 1.35 * math.cos(a), .7 + 1.35 * math.sin(a), 3.95), (4.6 + 1.35 * math.cos(b), .7 + 1.35 * math.sin(b), 3.95)]
        m.add(q, [np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))] * 3, [(0, 1, 2)], c)
    for x, y in ((2.7, .2), (2.7, 1.5), (7.3, -3.3), (8.2, 5.2)): m.box(x, y, 2.88 if y < 5 else 1.58, .7, .7, .35, WOOD, .06); m.lathe([(.42, .3), (.34, .65), (.001, .8)], GREEN, 7, at=(x, y, 2.88 if y < 5 else 1.58), axis='z')
    # ---- dock: a slip cut into the port side amidships, lamps, fender cradle, amber chevrons
    m.box(-7.0, 6.2, .06, 10.4, 8.4, .1, BLACK, .05); m.box(-7.0, 5.6, .16, 8.6, 6.4, .08, DECK, .05, skirt=0)
    for k in range(3): x = -9.8 + k * 1.6; m.plate([(x, 3.4), (x + .5, 3.4), (x + 1.4, 5.6), (x + .5, 7.8), (x, 7.8), (x + .9, 5.6)], .24, .28, YELLOW, .01, skirt=0)
    for x in (-12.0, -2.0):
        m.box(x, 6.4, .1, .9, 8.2, .9, YELLOW, .15); m.hazard(x, 6.4, 1.02, 7.6, .55, 14, rot=math.pi / 2)
        for k in range(4): m.lathe([(.2, 1.0), (.16, 1.2), (.001, 1.26)], G_LAMP, 8, at=(x, 3.4 + k * 2.2, 0), axis='z', wear=0)
    m.box(-7.0, 1.7, .1, 9.6, .7, 1.0, FR, .12)
    for k in range(4): m.box(-10 + k * 2, 1.7, 1.1, 1.1, .3, .1, G_WARM, .03, skirt=0)
    m.anchor('dock', -7.0, 6.0, .4)
    # ---- workshop, starboard: corrugated roof, half open, light spilling
    m.box(-7.0, -5.4, .08, 10.0, 7.6, 1.5, SAGE, .16)
    for k in range(9): m.box(-11.2 + k * .95, -5.4, 1.58, .5, 7.0, .14, SAGE if k not in (3, 7) else (RUST if k == 3 else CREAM), .05, skirt=0)
    m.box(-3.0, -5.2, 1.58, 1.6, 4.6, .12, FR, .05); m.box(-3.0, -5.2, 1.7, 1.2, 4.0, .04, G_WARM, .02, skirt=0)
    m.box(-7.6, -5.4, 1.72, 2.8, 2.6, .18, ORANGE, .06, rot=.05); m.digits('2', -7.6, -5.4, 1.92, 1.9, PORCELAIN, rot=-math.pi / 2)
    # ---- cranes
    m.disc(-.2, 8.6, .08, 1.3, 1.6, YELLOW, 14, .16); m.box(-.2, 8.6, 1.68, 1.8, 1.7, 1.0, YELLOW, .16); m.truss((-.2, 8.6, 2.6), (13.5, 11.2, 3.4), 1.25, YELLOW, 9, .2, .3); m.box(13.6, 11.2, 2.9, .9, 1.4, .7, FR, .1)
    m.box(-1.7, 8.3, 1.8, 1.4, 1.6, .9, FR, .1); m.lamp(12.6, 11.0, 3.6, .22, G_RED)
    m.disc(-15.6, -8.0, .08, 1.2, 1.4, ORANGE, 14, .16); m.box(-15.6, -8.0, 1.48, 1.7, 1.6, .9, ORANGE, .14); m.truss((-15.6, -8.0, 2.3), (-26.5, -12.0, 3.0), 1.1, ORANGE, 8, .18, .28); m.box(-26.6, -12.05, 2.6, .8, 1.2, .6, FR, .08)
    # ---- the reel: lifeline drum, biggest thing aft of the house
    m.box(-18.6, 1.2, .08, 7.0, 8.6, .5, FR, .15); m.drum(-18.6, 1.2, 2.5, 2.5, 6.4, turns=8, cab=COPPER, m=YELLOW, n=20)
    for y in (-2.6, 5.0): m.plate([(-21.0, y - .35), (-16.2, y - .35), (-16.2, y + .35), (-21, y + .35)], .5, 2.5, FR, .14); m.disc(-18.6, y, 2.45, .5, .2, BR if 0 else BRASS, 10, .05)
    m.tube([(-18.6, .5, 4.9), (-22, .3, 4.0), (-27, 0, 2.2), (-32.8, 0, 1.2)], .16, COPPER, 6); m.box(-32.4, 0, .08, 1.0, 2.4, 1.3, YELLOW, .12); m.anchor('stern', -33.6, 0, .6); m.anchor('reel', -18.6, 1.2, 4.6)
    # ---- engine house, funnels
    m.cbox(-26.6, 0, .08, 6.4, 13.4, 1.7, HULLG, 1.0, .2); m.box(-26.0, 3.6, 1.78, 3.4, 3.0, .15, TEAL, .07, rot=.03); m.vent(-28.2, -.2, 1.78, 2.0, 3.8, 6, h=.3, g=G_ENGW)
    for x, y, r, k in ((-25.4, -3.4, 1.25, 0), (-28.0, -4.6, .95, .12)):
        m.lathe([(r * 1.12, 1.78), (r, 2.1), (r * .92, 4.2), (r, 4.3), (r, 4.9), (r * .72, 4.9), (r * .66, 3.2), (.001, 3.2)], RED, 16, at=(x, y, 0), axis='z', mats=[FR, RED, FR, CREAM, FR, BLACK, G_ENGW])
    for y, r in ((7.2, 1.7), (2.4, 1.5), (-2.4, 1.5), (-7.2, 1.7)): m.nozzle(-32.2, y, -1.4, r, 2.7, FR, G_ENGW, 12)
    # lifeboats, tanks, clutter, rail lamps
    for x in (-23.5, -28.5): m.convex([(x + 1.9, 8.9, .9), (x + 1.2, 8.0, 1.0), (x + 1.2, 9.8, 1.0), (x - 1.5, 8.0, 1.0), (x - 1.5, 9.8, 1.0), (x + 1.0, 8.5, 1.7), (x + 1.0, 9.3, 1.7), (x - 1.3, 8.5, 1.7), (x - 1.3, 9.3, 1.7), (x, 8.9, .3)], ORANGE, .12)
    for k, c in enumerate((STEEL, CREAM, STEEL)): m.lathe([(.001, -2), (.6, -1.9), (.85, -1.4), (.85, 1.4), (.6, 1.9), (.001, 2)], c, 12, at=(-.8 + k * 1.95, -8.6, .95), axis='y', split=50)
    for k in range(16):
        x, y = R.uniform(-22, 26), R.choice((-9.3, 9.2)); s = R.uniform(.5, 1.0)
        if -13 < x < -1 and y > 0: continue
        m.box(x, y, .08, s, s * R.uniform(.7, 1.3), s * .8, R.choice(cols), .06, rot=R.uniform(-.4, .4))
    for s in (-1, 1):
        for k in range(12):
            x = -24 + k * 4.2
            if s > 0 and -13 < x < -1: continue
            m.lathe([(.2, .3), (.17, .5), (.001, .56)], G_WARM, 6, at=(x, s * 10.1, 0), axis='z', wear=0)
    # hull patches on the brick coaming
    for x, y, w, c in ((14, 10.2, 3.2, SAGE), (22, -10.0, 2.6, CREAM), (-20, -10.2, 4, RUST), (3, -10.2, 3, TEAL), (-22, 10.2, 2.4, YELLOW)): m.box(x, y, 0, w, .7, .1, c, .05, rot=R.uniform(-.03, .03))


# ================================================================ ROCKS ========================================
CRUST, FRESH, CRACK = hexrgb('483e39'), hexrgb('8c7d6d'), hexrgb('262120')


def chunk(r, seed, squash, cuts, amp, depth=(.5, .85), sub=3):
    """noisy boulder cleaved by real planes -> (bmesh, set of cut-face normals)"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    off = Vector((seed * 3.7, seed * 1.3, seed * .77)); planes = []
    for v in bm.verts:
        d = v.co.normalized(); v.co = d * (1 + amp * mnoise.fractal(d * 1.3 + off, 1, 2, 3) - amp * .5 * max(0, mnoise.noise(d * 2.6 + off) - .1))
    for _ in range(cuts):
        d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .9))).normalized(); k = r.uniform(*depth)
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=d * k, plane_no=d, clear_outer=True, dist=.012)
        ed = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if len(ed) > 2:
            bmesh.ops.holes_fill(bm, edges=ed, sides=0)
    for v in bm.verts: v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.03)
    ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .8 and e.calc_length() > .08]
    bmesh.ops.bevel(bm, geom=ed, offset=.022, segments=2, profile=.6, affect='EDGES', clamp_overlap=True)
    big = [f.normal.copy() for f in bm.faces if len(f.verts) > 6]
    return bm, big, off


def rock(m, seed, parts):
    """parts: [(squash, cuts, noise, position, yaw, scale)] - chunks fused by intersection, hidden faces are culled"""
    r = random.Random(seed)
    for i, (sq, cuts, amp, pos, yaw, sc) in enumerate(parts):
        bm, big, off = chunk(r, seed + i * 17, sq, cuts, amp, sub=3 if i < 1 else 2)
        def mf(p, n):
            q = Vector(p) * 2.4 + off; t = mnoise.fractal(q, 1, 2, 3) * .5 + .5; fresh = max((Vector(n).dot(b) for b in big), default=0) > .985
            a, b = (FRESH, CRUST) if fresh else (CRUST, CRACK); u = min(1, max(0, .15 + t * 1.1)); c = [b[k] + (a[k] - b[k]) * u for k in range(3)]
            st = mnoise.noise(Vector((p[2] * 5 + p[0] * 2.2, p[1] * .8, 1)) + off)
            if st > .22: c = [k * .72 for k in c]                       # strata
            return Mat(tuple(c), .02, .72 if fresh else .92, 0, 0, hexrgb('b5a48e'), .7, .9)
        with m.at(*pos, rz=yaw, s=sc): m.from_bm(bm, STEEL, 34, 1.0, mf)
    P = np.vstack(m.P); k = np.linalg.norm(P, axis=1).max(); m.P = [p / k for p in m.P]


O = (0, 0, 0)
ROCKS = [(11, [((1, .86, .8), 7, .5, O, 0, 1), ((1, .7, .7), 5, .4, (.55, .5, -.1), .8, .5)]),                       # potato with a shoulder
         (24, [((1, .55, .42), 9, .35, O, 0, 1), ((1, .6, .4), 6, .3, (-.3, .3, .12), .3, .62)]),                     # stepped slab
         (37, [((1, .95, .4), 9, .3, O, 0, 1), ((.9, .8, .5), 6, .3, (.1, -.12, .22), 1.1, .61), ((1, .8, .6), 4, .4, (-.55, .5, .1), .4, .3)]),   # mesa
         (41, [((1, .36, .45), 8, .45, O, .1, 1), ((1, .4, .5), 6, .4, (-.35, -.28, 0), -.45, .7)]),                    # splayed shard
         (59, [((1, .8, .75), 3, 1.0, O, 0, 1)]),                                                                       # lumpy, barely cut
         (66, [((1, .95, .85), 11, .25, O, 0, 1)]),                                                                     # well cut block
         (73, [((1, .5, .6), 6, .5, (-.35, .1, 0), .5, .8), ((1, .55, .6), 6, .5, (.42, -.12, 0), -.5, .78)]),          # contact binary
         (89, [((1, .3, .34), 9, .3, O, 0, 1), ((1, .35, .4), 5, .3, (.3, .2, -.05), .5, .45)])]                        # needle
for _i, (_s, _p) in enumerate(ROCKS):
    MESHES[f'rock{_i + 1}'] = ((lambda s, p: lambda m: rock(m, s, p))(_s, _p), dict(sub=.42, full=True, cavity=.55, ao_dist=.5))


# ================================================================ DEAD SHIPS ===================================
def torn(r, x, y0, y1, n, amp, d=1):
    """ripped edge from (x,y0) to (x,y1): a wandering line with a few long tongues; amp = depth of the tear"""
    ts = sorted([0, 1] + [min(.97, max(.03, (i + r.uniform(.1, .9)) / (n - 1))) for i in range(n - 1)]); out = []; w = 0
    for i, t in enumerate(ts):
        w = w * .45 + r.uniform(-.75, .6); sp = r.uniform(.5, 1.1) if r.random() < .28 and 0 < i < len(ts) - 1 else 0
        out.append((x + d * amp * (w * .8 + sp), y0 + (y1 - y0) * t))
    return out


def deadship(m, L, W, seed, pa, pb, ends=(1, 1), nose=0, holes=2, ribs=7, tower=True, num=None, k=1.0):
    """k = detail size unit in metres"""
    r = random.Random(seed); a, b = -L / 2, L / 2; H = k * 1.4
    def outline(ins, amp):
        w = W / 2 - ins; e1 = torn(r, b - ins * 1.5 - amp, -w, w, 7, amp) if ends[1] else [(b - ins - nose * .9, -w), (b - ins, -w * .35), (b - ins, w * .35), (b - ins - nose * .9, w)]
        e0 = torn(r, a + ins * 1.5 + amp, w, -w, 7, amp, -1) if ends[0] else [(a + ins, w * .8), (a + ins, -w * .8)]
        mid0 = [(L * .12, w), (-L * .2, w * .94)]; mid1 = [(-L * .2, -w * .94), (L * .12, -w)]
        return e1 + mid0 + e0 + mid1
    m.plate(outline(0, L * .07), -H * 1.6, -H * .5, pb, k * .15, bottom=True)
    m.plate(outline(W * .06, L * .08), -H * .5, 0, FR, k * .1)
    # ribs poke out past the tear
    for en, sg in ((ends[1], 1), (ends[0], -1)):
        if not en: continue
        for i in range(ribs):
            y = -W * .42 + W * .84 * i / (ribs - 1); x0 = sg * L * .36; x1 = sg * (L * .47 + r.uniform(-.02, .07) * L)
            m.bar((x0, y, -H * .3), (x1, y + r.uniform(-.3, .3) * k, -H * .3 - r.uniform(0, 1.0) * k), k * .28, k * .4, r.choice((STEEL, RUST, RUST)), k * .05, skirt=0)
        for x in (.405, .45): m.bar((sg * L * x, -W * .4, -H * .55), (sg * L * x, W * .4, -H * .55), k * .22, k * .3, RUST, k * .04, skirt=0)
    # deck plating: long strakes in one ship's paint, gaps where the skin is gone, the odd replacement plate
    ny = max(4, int(W / (k * 2.6)))
    for j in range(ny):
        y0 = -W * .41 + W * .82 * j / ny; y1 = y0 + W * .82 / ny - k * .1; x = -L * (.37 + r.uniform(-.03, .03)); up = k * (.3 + .3 * (abs(j - (ny - 1) / 2) < ny * .25))
        while x < L * .33:
            ln = r.uniform(2.2, 7.5) * k; x1 = min(x + ln, L * .4)
            if r.random() > .17:
                c = [(x, y0), (x1, y0), (x1, y1), (x, y1)]; q = r.random()
                if x1 > L * .3 or q < .16: c = [(x, y0), (x1 - r.uniform(0, 1.6) * k, y0), (x1 + r.uniform(-.8, .6) * k, (y0 + y1) / 2), (x1 - r.uniform(.2, 2) * k, y1), (x, y1)]
                m.plate(c, 0, up + r.uniform(0, .08) * k, r.choice((pa, pa, pa, pa, pb, pb, HULLG, HULLG, RUST, OCHRE)), k * .1)
            x = x1 + k * .1
    # sponsons break the slab side
    for s in (-1, 1):
        x = r.uniform(-.2, .15) * L; l = r.uniform(.1, .17) * L
        m.plate([(x - l, s * W * .46), (x + l, s * W * .46), (x + l * .7, s * W * .56), (x - l * .8, s * W * .56)], -H * 1.2, k * .2, pb, k * .14); m.box(x, s * W * .52, k * .2, l * .9, W * .05, k * .25, pa, k * .06)
    for _ in range(holes):                                           # blast wounds: curled skin round a black pit with frames showing
        x, y, q = r.uniform(-.28, .28) * L, r.uniform(-.2, .2) * W, r.uniform(1.3, 2.3) * k; pts = []
        el = r.uniform(.6, .85); th = r.random() * 3
        for i in range(13): t = TAU * i / 13; f = q * r.choice((.85, 1, 1.05, 1.15, 1.45)) * (el + (1 - el) * abs(math.cos(t - th))) * r.uniform(.9, 1.1); pts.append((x + f * math.cos(t), y + f * math.sin(t)))
        m.plate(pts, k * .3, k * .68, RUST, k * .12); m.plate([(x + (a - x) * .74, y + (b - y) * .74) for a, b in pts], k * .66, k * .7, BLACK, k * .02, skirt=0)
        for i in (-1, 0, 1): m.bar((x + i * q * .4, y - q * .8, k * .72), (x + i * q * .4 + .2 * k, y + q * .8, k * .72), k * .14, k * .08, HULLG, k * .02, skirt=0)
    if tower:
        x = r.uniform(-.16, .1) * L; y = r.uniform(-.08, .08) * W
        m.cbox(x, y, k * .5, k * 5, k * 4, k * 1.0, pa, k * .8, k * .16); m.cbox(x - k * .4, y, k * 1.5, k * 3, k * 2.6, k * .9, pb, k * .5, k * .14)
        for i in range(4): m.box(x + k * 1.13, y - k * .9 + i * k * .6, k * 1.95, k * .1, k * .4, k * .36, BLACK, k * .02, skirt=0)
        m.disc(x - k * .7, y, k * 2.4, k * .7, k * .3, STEEL, 10, k * .08); m.tube([(x - k * .8, y, k * 2.4), (x - k * 2.8, y + k * .8, k * 4.2)], k * .1, STEEL, 5)
    x = r.uniform(.12, .26) * L * (1 if ends[1] else -1); y = -W * .16
    m.disc(x, y, k * .5, k * 1.5, k * .5, FR, 14, k * .1); m.plate(rect(x, y, k * 1.9, k * 1.7, .5), k * 1.0, k * 1.8, pb, k * .15)
    for s in (-.4, .4): m.bar((x + k * .8 - s * k * .5, y + k * .4 + s * k, k * 1.4), (x + k * 3.2 - s * k * .5, y + k * 1.7 + s * k, k * 1.2), k * .3, k * .3, STEEL, k * .05)
    m.tube([(-L * .3, W * .3, k * .7), (-L * .1, W * .34, k * .8), (L * .1, W * .28, k * .7), (L * .3, W * .33, k * .5)], k * .22, COPPER, 5)
    for i in range(4): m.cable((r.uniform(-.3, .3) * L, r.uniform(-.3, .3) * W, k * .6), (r.choice((-1, 1)) * L * r.uniform(.42, .52), r.uniform(-.4, .4) * W, -k), k * .09, BLACK, .5 * k, r.uniform(-1, 1) * k * 2, 6, 4)
    if num: m.digits(num, -L * .22 if ends[1] else L * .2, W * .2, k * .93, k * 2.4, CREAM, rot=0)


@mesh('hulk1', sub=0, ao_dist=2.5, view=.55)
def h1(m): deadship(m, 52, 17, 3, NAVY2, NAVY, (1, 0), 9, 2, 8, True, '19', 1.35)


@mesh('hulk2', sub=0, ao_dist=2.5, view=.55)
def h2(m): deadship(m, 36, 20, 8, OCHRE, HULLG, (1, 1), 0, 2, 9, False, '7', 1.35)


@mesh('hulk3', sub=0, ao_dist=2.5, view=.55)
def h3(m):   # a ribcage: keel with most of the skin gone
    r = random.Random(5); L = 58
    m.plate(torn(r, 27, -1.6, 1.6, 4, 3) + [(-20, 2.2)] + torn(r, -27, 1.8, -1.8, 4, 3, -1) + [(-20, -2.2)], -2, -.4, HULLG, .3, bottom=True); m.plate(rect(0, 0, 44, 1.6), -.4, .1, NAVY2, .15)
    for i in range(15):
        x = -24 + i * 3.4; w = 11.5 * math.sqrt(max(.1, 1 - (x / 33) ** 2))
        for s in (-1, 1):
            if r.random() < .1: continue
            f = r.choice((1, 1, 1, 1, .7, .5)); m.tube([(x, s * 1.2, -.6), (x + .2, s * w * .55 * f, .1), (x + .5, s * w * .9 * f, -.4), (x + .7, s * w * f, -1.6)], .5, r.choice((RUST, NAVY2, HULLG)), 5, rs=[.75, .7, .55, .25])
    for s in (-1, 1): m.tube([(-22, s * 5.2, .1), (-6, s * 5.6, .1), (4, s * 5.4, .2), (15, s * 4.6, .1)], .4, RUST, 5)
    for x0, x1, y0, y1 in ((-24, -13, 2.4, 9), (-16, -6, -8.6, -2.2), (2, 9, 2.2, 8.4), (14, 23, -6.4, -1.8), (-3, 1, -8.8, -4)): m.plate(torn(r, x1, y0, y1, 4, 1.6) + torn(r, x0, y1, y0, 4, 1.6, -1), .45, .95, r.choice((NAVY, NAVY2, NAVY)), .16)
    m.cbox(-10, 0, -.4, 9, 3.6, 1.3, NAVY, .7, .2); m.disc(8, 0, -.4, 2.0, 1.0, FR, 14, .2); m.lathe([(1.6, .6), (1.4, 1.3), (1.0, 1.3), (.9, .8), (.001, .8)], STEEL, 14, at=(8, 0, 0), axis='z', mats=[STEEL, STEEL, FR, BLACK])


@mesh('hulk4', sub=0, ao_dist=2.5, view=.55)
def h4(m): deadship(m, 32, 13, 21, NAVY2, HULLG, (0, 1), 0, 1, 6, True, '32', 1.1)


@mesh('hulk5', sub=0, ao_dist=2.5, view=.55)
def h5(m):   # carrier deck: long flat top with a landing strip, broken in the middle
    r = random.Random(9)
    m.plate(torn(r, 5, -9, 9, 8, 3.2) + [(-10, 9), (-26, 7.5), (-29, 4), (-29, -4), (-26, -7.5), (-10, -9)], -3, -.2, HULLG, .3, bottom=True)
    m.plate(torn(r, 3, -8, 8, 8, 3) + [(-10, 8.2), (-25, 6.6), (-27.5, 3.5), (-27.5, -3.5), (-25, -6.6), (-10, -8.2)], -.2, .4, NAVY, .2)
    m.plate(torn(r, 28, -6.5, 7, 7, 2.4) + torn(r, 13, 8, -7, 7, 3, -1), -3.2, -.8, HULLG, .3, bottom=True); m.plate(torn(r, 26, -5.5, 6, 7, 2) + torn(r, 14.5, 7, -6, 7, 2.6, -1), -.8, -.2, NAVY2, .2)
    for i in range(6): m.box(-24.5 + i * 4.2, 0, .4, 2.4, .5, .04, CREAM, .02, skirt=0)
    for s in (-1, 1): m.box(-12.5, s * 4.6, .4, 25, .3, .04, YELLOW, .02, skirt=0)
    for i in range(8): y = -6 + i * 1.7; m.bar((1, y, -1), (9 + r.uniform(-2, 3), y + r.uniform(-1, 1), -1.8), .4, .5, r.choice((RUST, STEEL)), .06, skirt=0)
    m.cbox(-14, 7.2, .4, 9, 2.8, 2.2, NAVY2, .6, .2); m.cbox(-13, 7.2, 2.6, 4, 2, 1.2, HULLG, .4, .16); m.tube([(-15, 7.2, 2.6), (-18, 8.5, 6)], .14, STEEL, 5)
    for x, y in ((-21, -4), (-6, 4), (20, 1.5)): m.disc(x, y, .3 if x < 5 else -.3, 1.7, .4, FR, 12, .1); m.disc(x, y, .7 if x < 5 else .1, 1.1, .3, BLACK, 12, .06)
    m.digits('88', -20, 3.0, .43, 3, CREAM, rot=0)


@mesh('wreck1', sub=3.2, ao_dist=.9, chips=12)
def w1(m): deadship(m, 11, 5.2, 31, NAVY2, NAVY, (1, 0), 2, 1, 5, False, '4', .5)


@mesh('wreck2', sub=3.2, ao_dist=.9, chips=12)
def w2(m): deadship(m, 8, 6, 44, OCHRE, HULLG, (1, 1), 0, 1, 6, False, None, .5)


@mesh('wreck3', sub=3.2, ao_dist=.9, chips=12)
def w3(m):   # dead engine block
    r = random.Random(2)
    m.plate(torn(r, 1.6, -2, 2, 6, .9) + [(-2, 2.3), (-2.8, 1.6), (-2.8, -1.6), (-2, -2.3)], -.9, .5, NAVY, .14, bottom=True); m.plate(torn(r, .8, -1.5, 1.5, 5, .6) + [(-2.2, 1.6), (-2.2, -1.6)], .5, .8, NAVY2, .1)
    for y in (-1.15, 1.15): m.nozzle(-2.5, y, 0, 1.0, 1.7, FR, BLACK, 14, plug=False)
    for i in range(5): y = -1.6 + i * .8; m.bar((1.0, y, 0), (2.6 + r.uniform(-.5, .8), y + r.uniform(-.3, .3), -.3), .16, .2, r.choice((RUST, STEEL)), .03, skirt=0)
    m.vent(-1.1, 0, .8, 1.3, 1.6, 4, h=.16); m.tube([(-1.8, 1.7, .6), (.2, 1.8, .7), (1.6, 1.4, .3), (2.6, 1.7, -.3)], .11, COPPER, 5)


@mesh('wreck4', sub=1.4, ao_dist=.8, chips=16)
def w4(m):   # snapped-off turret barbette
    r = random.Random(6)
    m.plate([(2.6 * (1 + .25 * r.random()) * math.cos(TAU * i / 13), 2.6 * (1 + .25 * r.random()) * math.sin(TAU * i / 13)) for i in range(13)], -.8, .1, HULLG, .14, bottom=True)
    m.disc(0, 0, .1, 1.7, .3, FR, 16, .08); m.plate([(1.4, -.8), (1.7, 0), (1.4, .8), (.3, 1.35), (-1.3, 1.2), (-1.6, .5), (-1.6, -.5), (-1.3, -1.2), (.3, -1.35)], .4, 1.2, OCHRE, .16)
    m.bar((1.3, .4, .8), (4.0, .4, .9), .34, .34, STEEL, .07); m.bar((1.3, -.4, .8), (2.4, -.5, .7), .34, .34, STEEL, .07); m.box(-.5, 0, 1.2, 1.0, 1.2, .12, RUST, .04, rot=.1)
    for i in range(6): t = 2.2 + i * .45; m.bar((2.2 * math.cos(t), 2.2 * math.sin(t), -.3), (3.4 * math.cos(t + .1), 3.4 * math.sin(t + .1), -.7), .16, .2, RUST, .03, skirt=0)


# ================================================================ PROPS ========================================
@mesh('container', sub=0, full=True, chips=10)
def container(m):
    m.box(0, 0, -.7, 3, 1.4, 1.36, PAINT, .06)
    for k in range(8): m.box(-1.22 + k * .35, 0, .66, .16, 1.2, .07, PAINT2, .03, skirt=0, bottom=False)
    for x in (-1.44, 1.44):
        for y in (-.64, .64): m.box(x, y, -.72, .16, .16, 1.48, FR, .03)
    m.hazard(1.36, 0, .668, .9, .1, 6, rot=math.pi / 2)


@mesh('crate', sub=0, full=True)
def crate(m):
    m.box(0, 0, -.42, .82, .82, .84, OCHRE, .04)
    for s in (-1, 1): m.box(s * .4, 0, -.45, .12, .9, .9, FR, .03); m.box(0, s * .4, .38, .7, .1, .06, FR, .02, skirt=0, bottom=False)
    m.box(0, 0, .42, .3, .3, .03, ORANGE, .01, bottom=False, rot=.785)


@mesh('scrap1', sub=0, full=True)
def s1(m): m.plate([(.24, .02), (.1, .2), (-.12, .13), (-.24, .17), (-.2, -.1), (.02, -.18), (.12, -.1)], -.03, .03, NAVY2, .02); m.bar((-.1, 0, .05), (.14, .06, .06), .05, .05, RUST, .01)


@mesh('scrap2', sub=0, full=True)
def s2(m): m.tube([(-.22, -.05, 0), (-.05, .02, 0), (.05, .14, .03), (.2, .16, 0)], .05, COPPER, 6); m.lathe([(.05, -.03), (.09, -.03), (.09, .03), (.05, .03)], STEEL, 8, at=(-.2, -.045, 0))


@mesh('scrap3', sub=0, full=True)
def s3(m):   # gear
    p = []
    for i in range(8): t = TAU * i / 8; p += [(.22 * math.cos(t - .16), .22 * math.sin(t - .16)), (.22 * math.cos(t + .16), .22 * math.sin(t + .16)), (.16 * math.cos(t + .3), .16 * math.sin(t + .3)), (.16 * math.cos(t + .48), .16 * math.sin(t + .48))]
    m.plate(p, -.04, .04, BRASS, .02); m.disc(0, 0, .04, .08, .02, BLACK, 8, .01, bottom=False)


@mesh('scrap4', sub=0, full=True)
def s4(m): m.plate([(.2, -.1), (.16, .1), (-.06, .16), (-.2, .02), (-.1, -.14)], -.05, .05, YELLOW, .025); m.flat(rect(0, 0, .16, .06, .5), .056, BLACK); m.tube([(-.1, .0, .0), (-.28, .1, .04)], .02, STEEL, 4)


@mesh('mine', sub=0, full=True)
def mine(m):
    m.lathe([(.001, -.3), (.18, -.25), (.29, -.1), (.29, .1), (.18, .25), (.001, .3)], FR, 12, axis='z', split=60); m.ring(0, 0, -.05, .28, .325, .1, RED, n=12, bevel=.015)
    for i in range(8):
        a = TAU * i / 8
        with m.at(rz=a): m.lathe([(.05, .28), (.035, .4), (.001, .45)], LIGHT, 6)
    for i in range(3):
        with m.at(rz=TAU * i / 3 + .3, ry=-.85): m.lathe([(.05, .27), (.035, .38), (.001, .43)], LIGHT, 6)
    m.lathe([(.08, .26), (.06, .33), (.001, .36)], G_RED, 8, axis='z', wear=0)


@mesh('missile', sub=0, full=True)
def missile(m):
    m.lathe([(.001, -.3), (.07, -.3), (.085, -.24), (.085, .16), (.06, .3), (.001, .42)], PORCELAIN, 10, split=45, mats=[G_ENGW, FR, PORCELAIN, RED, RED])
    for i in range(4):
        with m.at(rx=TAU * i / 4 + TAU / 8): m.plate([(-.3, .07), (-.12, .07), (-.24, .2), (-.34, .2)], -.012, .012, RED, .005)
    m.lathe([(.09, -.02), (.09, .03)], YELLOW, 10); m.anchor('eng0', -.34, 0, 0)


@mesh('bomb', sub=0, full=True)
def bomb(m):
    m.lathe([(.001, -.2), (.1, -.18), (.18, -.06), (.2, .1), (.14, .26), (.001, .34)], FR, 12, split=50, mats=[FR, FR, YELLOW, FR, G_AMBER])
    for i in range(4):
        with m.at(rx=TAU * i / 4 + TAU / 8): m.plate([(-.36, .06), (-.1, .06), (-.2, .2), (-.36, .2)], -.015, .015, YELLOW, .006)
    m.lathe([(.16, -.36), (.2, -.36), (.2, -.28), (.16, -.28)], STEEL, 12)


@mesh('buoy', sub=0, full=True)
def buoy(m):
    m.lathe([(.001, -.3), (.4, -.3), (.58, -.18), (.58, .02), (.4, .14), (.2, .16)], ORANGE, 14, axis='z', mats=[FR, ORANGE, PORCELAIN, ORANGE, FR])
    for i in range(3): a = TAU * i / 3; m.tube([(.36 * math.cos(a), .36 * math.sin(a), .12), (.1 * math.cos(a), .1 * math.sin(a), .6)], .035, STEEL, 5)
    m.disc(0, 0, .56, .16, .05, FR, 10, .02); m.lathe([(.12, .6), (.12, .7), (.07, .78), (.001, .8)], G_AMBER, 10, axis='z', wear=0); m.anchor('lamp', 0, 0, .7)


@mesh('clamp', sub=0, full=True)
def clamp(m):
    m.cbox(-.4, 0, -.22, .7, .8, .44, STEEL, .12, .05); m.disc(-.4, 0, .22, .2, .1, YELLOW, 6, .03, bottom=False)
    for s in m.both(): m.plate([(-.2, .3), (.1, .68), (.5, .74), (.82, .46), (.86, .22), (.62, .3), (.42, .46), (.2, .42), (.0, .12)], -.16, .18, YELLOW, .05); m.disc(-.05, .42, .18, .1, .06, FR, 8, .02, bottom=False)
    m.hazard(-.62, 0, .226, .6, .14, 4, rot=math.pi / 2); m.anchor('grip', .55, 0, 0)


@mesh('relay', sub=1.0)
def relay(m):
    m.plate(ngon(0, 0, 1.3, 6), -.6, -.1, FR, .1, bottom=True)
    for i in range(3):
        a = TAU * i / 3 + .5; m.bar((.6 * math.cos(a), .6 * math.sin(a), -.2), (1.9 * math.cos(a), 1.9 * math.sin(a), -.35), .3, .25, YELLOW, .05); m.disc(1.85 * math.cos(a), 1.85 * math.sin(a), -.45, .28, .2, FR, 8, .04)
    m.disc(0, 0, -.1, .7, .4, PAINT2, 12, .08)
    with m.at(.1, 0, .5, ry=.3):
        m.lathe([(.001, -.1), (.6, .0), (1.3, .36), (1.5, .56), (1.56, .62), (1.44, .62), (1.2, .42), (.55, .1), (.001, .04)], PORCELAIN, 20, axis='z', mats=[STEEL, STEEL, STEEL, PAINT, PAINT, PORCELAIN, PORCELAIN, PORCELAIN], split=45)
        for i in range(3): a = TAU * i / 3; m.tube([(1.4 * math.cos(a), 1.4 * math.sin(a), .55), (0, 0, 1.3)], .04, STEEL, 4, caps=False)
        m.lathe([(.001, 1.15), (.16, 1.2), (.18, 1.35), (.001, 1.5)], G_RED, 10, axis='z', wear=0)
    m.anchor('lamp', 0, 0, 1.6)


@mesh('girder', sub=0, full=True)
def girder(m): m.truss((-4, 0, 0), (4, 0, 0), .62, YELLOW, 8, .16, .24, OCHRE); m.box(-3.95, 0, -.14, .2, .84, .28, FR, .04); m.bar((3.9, .2, 0), (4.0, -.36, .1), .14, .2, RUST, .03)


@mesh('pylon', sub=.9)
def pylon(m):
    m.plate(crect(0, 0, 1.7, 1.7, .4), -.6, -.1, FR, .08, bottom=True)
    for i in range(4):
        a = TAU * (i + .5) / 4; m.bar((1.35 * math.cos(a), 1.35 * math.sin(a), -.4), (.3 * math.cos(a), .3 * math.sin(a), .7), .2, .2, YELLOW, .04); m.disc(1.4 * math.cos(a), 1.4 * math.sin(a), -.5, .2, .18, FR, 8, .04)
    m.disc(0, 0, .3, .55, .4, PAINT, 12, .08); m.ring(0, 0, .7, .3, .42, .12, STEEL, n=14, bevel=.03); m.disc(0, 0, .7, .28, .14, GT, 12, .05, skirt=0); m.hazard(0, .7, -.095, .8, .16, 4); m.hazard(0, -.7, -.095, .8, .16, 4)
