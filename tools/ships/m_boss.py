from reg import *
CONC = mat('9a9c98', .0, .75, 1.0, wearc='d6d6d0', wear=.45, grime=1.1)     # brutalist slab, tintable
CONC2 = mat('74777a', .0, .8, .8, wearc='b4b6b6', wear=.45, grime=1.1)
IVORY = mat('d9d3c0', .05, .4, wearc='fffaf0', wear=.5, grime=.55)
CAB = mat('6f7f78', .1, .5, wearc='b8c8c0', wear=.55, grime=.8)          # filing-cabinet green-grey
CAB2 = mat('55625e', .1, .5, wearc='a0b0a8', wear=.55, grime=.8)
BR = mat('c79a45', .55, .35, wearc='ffe6a8', wear=.7, grime=.5)


@mesh('b_auditor_hull', sub=3.6, ao_dist=1.6, chips=120, view=.45)
def hull(m):
    # keel slab
    m.plate(sym([(12.4, 0), (12.4, 2.6), (11.2, 3.9), (9.6, 4.3), (-10.8, 4.3), (-11.8, 3.6), (-11.8, 0)]), -2.0, -.35, FR, .25, bottom=True)
    # two side slabs leave a spine trench 3.4 wide; every slab is a stack of identical offices
    for s in m.both():
        for i, (x0, x1) in enumerate(((7.0, 11.0), (2.6, 6.8), (-1.8, 2.4), (-6.2, -2.0))):
            w = 4.9 + (.3 if i % 2 else 0)
            new = s < 0 and i == 2                            # one slab is a recent replacement, in the Quartermaster's livery
            A, B = (CAB, IVORY) if new else (CONC, CONC2)
            q = [rect(0, 0, 1, 1), [(6.8, 1.75), (6.8, w), (2.6, w), (2.6, 2.62), (4.3, 2.62), (4.7, 1.75)], [(2.4, 2.62), (2.4, w), (-1.8, w), (-1.8, 1.75), (-.7, 1.75), (-.3, 2.62)], rect((x0 + x1) / 2, (1.75 + w) / 2, x1 - x0, w - 1.75)][i]
            if i == 0: q = [(x1, 1.75), (x1, w - .7), (x1 - .7, w), (x0, w), (x0, 1.75)]
            m.plate(q, -.35, .75, A, .16)
            o0, o1 = ((x0 + .25, x1 - .25), (4.85, 6.6), (-1.6, -.8), (x0 + .25, x1 - .25))[i]
            m.plate(rect((o0 + o1) / 2, 2.4, o1 - o0, .95), .75, 1.15, B, .12); nw = max(1, round((o1 - o0) / .88))
            for k in range(nw):                               # window slots = inboxes
                xx = o0 + (k + .5) * (o1 - o0) / nw; m.box(xx, 2.42, 1.15, .52, .52, .05, BLACK, .02, skirt=0); m.box(xx, 2.2, 1.16, .42, .16, .06, GT if (k + i + (s > 0)) % 3 else BLACK, .01, skirt=0)
            if new:
                for k in range(3): m.box(-1.2 + k * 1.2, 4.85, .75, .8, .42, .1, IVORY, .04); m.box(-1.2 + k * 1.2, 4.85, .85, .4, .1, .06, BR, .02, skirt=0)
            elif i in (0, 2): m.digits('%02d' % (i * 2 + (3 if s > 0 else 4)), x0 + .75, w - .75 if i else 4.3, .757, .8, IVORY, rot=-math.pi / 2)
            else: m.flat([(x1 - .5, w - .1), (x1 - 1.1, w - .1), (x1 - 1.9, 3.1), (x1 - 1.3, 3.1)], .757, RED) if i == 1 else m.hazard(x1 - .35, 3.9, .757, 2.0, .3, 6, rot=math.pi / 2)
            for k in range(5): m.box(x0 + .5 + k * .8, w + .02, -.6, .3, .36, 1.1, CONC2, .06, skirt=0)    # buttresses
        turret_socket(m, 9.0, 3.75, .75, .85, 0 if s > 0 else 1, .16); turret_socket(m, 4.7, 3.95, .75, .85, 2 if s > 0 else 3, .16)
        turret_socket(m, .3, 3.75, .75, .85, 4 if s > 0 else 5, .16); turret_socket(m, -4.1, 3.95, .75, .85, 6 if s > 0 else 7, .16)
        # drone bays between slabs and the aft block
        m.plate(rect(-7.6, 4.0, 2.2, 2.6), -.5, .1, BLACK, .1); m.box(-7.6, 4.2, .1, 1.7, 1.9, .02, G_AMBER if 0 else BLACK, .01, skirt=0)
        for k in range(3): m.box(-8.3 + k * .7, 4.1, .12, .1, 2.0, .04, GT, .01, skirt=0)
        m.hazard(-7.6, 5.16, .13, 2.0, .3, 6); m.anchor('bay0' if s > 0 else 'bay1', -7.6, 5.6, 0)
        # trench walls plumbing
        m.tube([(10.6, 1.5, .1), (4.8, 1.5, .1), (4.3, 1.62, .3), (-.4, 1.62, .3), (-.9, 1.5, .1), (-5.6, 1.5, .1)], .14, COPPER, 6); m.tube([(10.6, 1.15, -.1), (4.6, 1.15, -.1)], .1, RED, 5); m.tube([(-1, 1.15, -.1), (-5.6, 1.15, -.1)], .1, RED, 5)
        # engine block
        m.plate([(-8.9, 1.2), (-8.9, 5.2), (-10.8, 5.4), (-11.6, 4.8), (-11.6, 1.2)], -1.2, .6, CONC2, .2); m.vent(-10.1, 4.2, .6, 1.5, 1.3, 5, g=GT, h=.25)
        m.nozzle(-11.3, 3.9, -.35, .95, 1.6, FR, GT, 12); m.nozzle(-11.4, 1.35, -.35, .95, 1.6, FR, GT, 12)
    for i, (x, y) in enumerate(((-12.9, 3.9), (-12.9, -3.9), (-13.0, 1.35), (-13.0, -1.35))): m.anchor(f'eng{i}', x, y, -.35)
    # bow: a flat rubber-stamp ram
    m.plate(sym([(12.2, 0), (12.2, 2.4), (11.1, 3.3), (11.1, 0)]), -.35, .9, CONC, .2); m.plate(rect(12.75, 0, .7, 6.2), -1.1, .7, STEEL, .16); m.hazard(12.78, 0, .72, 5.6, .42, 14, rot=math.pi / 2)
    m.digits('404', 11.55, 0, .912, .8, IVORY, rot=-math.pi / 2)
    # trench floor ribs + core socket
    for x in (9.8, 8.6, 7.4, 6.2, -2.2, -3.3, -4.4, -5.5): m.box(x, 0, -.35, .35, 2.2, .22, DECK, .05)
    m.ring(2.0, 0, -.4, 2.0, 2.5, .8, STEEL, n=24, bevel=.1); m.disc(2.0, 0, -.36, 1.95, .05, BLACK, 20, .02, skirt=0)
    for k in range(8):
        a = TAU * (k + .5) / 8; m.box(2 + 2.2 * math.cos(a), 2.2 * math.sin(a), .3, .5, .35, .2, YELLOW, .05, rot=a)
    m.anchor('core', 2.0, 0, 0)
    # bridge: wide monolith across the stern with a slot of cold windows, little pulpit in front
    m.plate(rect(-7.2, 0, 2.8, 5.0), -.35, 1.5, CONC, .2); m.plate(rect(-7.4, 0, 2.0, 7.4), 1.5, 2.5, CONC, .22)
    for s in m.both():
        for k in range(6): m.box(-6.36, .35 + k * .58, 2.02, .16, .38, .5, GT, .02, skirt=0)
        m.box(-7.6, 2.7, 2.5, 1.2, 1.3, .3, CONC2, .1); m.vent(-7.6, 1.2, 2.5, .9, 1.0, 4, h=.2)
    m.box(-7.4, 0, 2.5, 1.7, .9, .55, CONC2, .12); m.disc(-7.4, 0, 3.05, .3, .12, GT, 12, .04)
    m.cbox(-5.4, 0, -.35, 1.2, 1.5, 1.6, IVORY, .2, .1); m.box(-5.1, 0, 1.25, .5, .9, .06, G_RED, .02)
    m.tube([(-8.1, 2.4, 2.5), (-8.1, 2.4, 4.6)], .07, STEEL, 5); m.bar((-8.1, 1.6, 4.4), (-8.1, 3.2, 4.4), .1, .1, STEEL, .02, skirt=0)
    m.box(-9.9, 0, -.4, 2.0, 2.0, .9, FR, .15); m.vent(-9.9, 0, .5, 1.6, 1.6, 5, h=.2)


@mesh('b_auditor_core', sub=.9, full=True)
def core(m):
    HOT = glow('ff5a26', 1); W = glow('ffd8a0', 1)
    m.lathe([(.001, -1.0), (.9, -.8), (1.2, -.2), (1.2, .2), (.95, .7), (.5, .95), (.001, 1.0)], HOT, 16, axis='z', wear=0, split=60)
    m.disc(0, 0, .9, .42, .16, W, 14, .05, skirt=0)
    m.ring(0, 0, -.25, 1.38, 1.72, .5, STEEL, n=24, bevel=.08)
    for i in range(6):
        a = TAU * i / 6; c, s = math.cos(a), math.sin(a)
        m.tube([(1.5 * c, 1.5 * s, .1), (1.32 * c, 1.32 * s, .7), (.8 * c, .8 * s, 1.12), (.45 * c, .45 * s, 1.16)], .1, FR, 6, rs=[.14, .13, .11, .08])
        m.tube([(1.5 * c, 1.5 * s, -.1), (1.3 * c, 1.3 * s, -.7), (.7 * c, .7 * s, -1.05), (.2 * c, .2 * s, -1.05)], .1, FR, 5)
        a += TAU / 12; m.box(1.56 * math.cos(a), 1.56 * math.sin(a), .2, .3, .5, .16, YELLOW if i % 2 else COPPER, .04, rot=a)


@mesh('b_auditor_plate', sub=1.3, full=True, chips=24)
def plate(m):
    m.plate(crect(0, 0, 6, 4, .7), -.3, .12, CONC, .14)
    for s in m.both(): m.plate([(2.6, .1), (2.6, 1.2), (2.0, 1.72), (-2.0, 1.72), (-2.6, 1.2), (-2.6, .1)], .12, .34, CONC2, .1); m.hazard(0, 1.42, .35, 3.6, .36, 8)
    for x in (-2.2, 2.2):
        for y in (-.75, .75): m.disc(x, y, .34, .26, .14, STEEL, 6, .04)
    m.digits('7-B', 0, .62, .35, .75, FR); m.box(-1.2, -.62, .34, .9, .5, .05, IVORY, .02); m.seam(-1.5, -.55, -.9, -.55, .4, .06); m.seam(-1.5, -.7, -1.05, -.7, .4, .06)
    m.tube([(.6, -.62, .34), (.65, -.62, .6), (1.5, -.62, .6), (1.55, -.62, .34)], .08, YELLOW, 6)


@mesh('b_qm_ring', sub=9, ao_dist=2.2, view=.55, chips=60)
def ring(m):
    N = 12
    for i in range(N):
        a = TAU * i / N; h = TAU / N / 2
        with m.at(rz=a):
            # deck sectors: outer quay, inner rail, trusses between
            m.plate(arc(0, 0, 26.2, 28.6, -h + .008, h - .008, 4), -.8, .1, CAB2, .18, skirt=0); m.plate(arc(0, 0, 26.7, 28.1, -h + .03, h - .03, 3), .1, .35, CAB, .12, skirt=0)
            m.plate(arc(0, 0, 22.0, 22.9, -h, h, 4), -.6, .15, DECK, .12, skirt=0)
            for k in range(4):
                b0, b1 = -h + k * h / 2, -h + (k + 1) * h / 2; p = (22.7, 26.4) if k % 2 else (26.4, 22.7)
                m.bar((p[0] * math.cos(b0), p[0] * math.sin(b0), -.25), (p[1] * math.cos(b1), p[1] * math.sin(b1), -.25), .28, .3, STEEL, .05, skirt=0)
            # drawers along the quay with brass pulls
            for k in range(5):
                b = -h * .72 + k * h * .36
                with m.at(27.4 * math.cos(b), 27.4 * math.sin(b), .35, rz=b): m.box(0, 0, 0, 1.0, 1.15, .22, IVORY if (i * 5 + k) % 7 else ORANGE, .06, skirt=0); m.flat(rect(.22, 0, .16, .55), .226, BR); m.flat(rect(-.18, 0, .34, .7), .226, CAB2)
            m.plate(arc(0, 0, 22.8, 26.4, -h * .62, h * .62, 3), -.62, -.42, FR, .06, skirt=0)      # service deck behind the lattice
            for b in (-.86, .86): m.box(24.6 * math.cos(b * h), 24.6 * math.sin(b * h), -.7, 3.8, .7, .75, CAB, .12, rot=b * h, skirt=0)
            if i % 2 == 0:   # berth: a finger pier each side of a slip, landing lamps, a small luffing crane
                for s in (-1, 1):
                    m.box(20.2, s * 1.9, -.6, 4.2, .7, .7, CAB, .12); m.box(18.4, s * 1.9, .1, .3, .5, .12, G_AMBER, .03)
                    m.hazard(20.4, s * 1.9, .11, 2.6, .4, 4); m.box(28.9, s * 2.2, -.6, 1.6, 1.4, .8, YELLOW, .12, skirt=0)
                m.box(23.4, 0, -.5, 1.8, 2.6, .75, CAB2, .15); m.box(23.2, 0, .25, .5, 1.6, .08, G_WARM, .03)
                m.disc(24.4, 0, .1, 1.15, .7, YELLOW, 12, .14); m.box(25.3, -.15, .8, 1.5, 1.5, .6, YELLOW, .12); m.truss((24.4, 0, 1.2), (18.3, 1.1, 1.3), .85, YELLOW, 4, .18); m.box(18.1, 1.13, .9, .8, 1.1, .7, FR, .1)
                # somebody's hull on the slip, being put back together
                if i % 4 == 0:
                    m.box(19.6, 0, -.5, 3.4, .3, .3, STEEL, .06, skirt=0); m.plate([(18.0, 0), (18.7, -.5), (19.4, -.6), (19.4, .6), (18.7, .5)], -.3, .15, PAINT, .1, skirt=0)
                    for x in (19.9, 20.5, 21.1): m.box(x, 0, -.35, .16, 1.5, .3, ORANGE, .04, skirt=0)
                else: m.plate([(17.9, 0), (18.6, -.55), (20.6, -.8), (21.4, -.5), (21.4, .5), (20.6, .8), (18.6, .55)], -.5, .05, PAINT2, .14, skirt=0); m.box(19.6, 0, .05, .7, .5, .12, FR, .04, skirt=0)
            else:            # office block with cold windows + radiator
                m.cbox(24.4, 0, -.5, 3.0, 4.6, 1.2, CAB, .5, .18); m.cbox(24.3, 0, .7, 1.9, 3.2, .4, IVORY, .3, .1)
                for k in range(5): m.box(25.6, -1.6 + k * .8, .7, .22, .5, .08, G_CYAN, .02, skirt=0)
                m.disc(24.2, 0, 1.1, .5, .2, BR, 12, .06); m.box(29.2, 0, -.5, 1.5, 3.4, .5, FR, .1, skirt=0)
                for k in range(5): m.box(29.25, -1.4 + k * .7, 0, 1.3, .2, .3, COPPER, .04, skirt=0)
        m.anchor(f'node{i}', 25 * math.cos(a), 25 * math.sin(a), .5)


@mesh('b_qm_eye', sub=2.0, ao_dist=1.1, view=.45)
def eye(m):
    m.plate(ngon(0, 0, 6, 24, TAU / 48), -1.6, -.3, CAB2, .25, bottom=True)
    # outer race of 16 filing drawers, a few not quite shut
    for i in range(16):
        a = TAU * i / 16; o = (0, 0, .35, 0, 0, .12, 0, 0, 0, .55, 0, 0, .2, 0, 0, 0)[i]
        with m.at(rz=a):
            m.plate([(4.35 + o, -.72), (5.7 + o, -.98), (5.85 + o, -.8), (5.85 + o, .8), (5.7 + o, .98), (4.35 + o, .72)], -.3, .32, CAB if i % 2 else IVORY, .1)
            m.box(5.45 + o, 0, .32, .16, .7, .12, BR, .04); m.box(4.95 + o, 0, .32, .42, .74, .035, IVORY if i % 2 else CAB2, .02)
            m.seam(4.95 + o, -.24, 4.95 + o, .2, .365, .05, FR); m.seam(4.86 + o, -.24, 4.86 + o, .05, .365, .05, FR)
    m.ring(0, 0, -.1, 3.85, 4.35, .75, BR, n=32, bevel=.12)
    # iris: twelve overlapping ivory blades
    for i in range(12):
        with m.at(rz=TAU * i / 12): m.plate([(3.85, -.95), (3.85, .75), (3.3, 1.15), (2.15, .75), (1.95, -.1), (2.6, -.5)], .05 + .02 * (i % 2), .34 + .02 * (i % 3), IVORY, .07)
    m.disc(0, 0, -.1, 2.9, .2, BLACK, 24, .05, skirt=0)
    m.ring(0, 0, .1, 1.95, 2.2, .55, STEEL, n=28, bevel=.07)
    m.disc(0, 0, .1, 1.92, .3, mat('0c1a24', .3, .12, wear=0, grime=0), 24, .1, skirt=0)
    m.ring(0, 0, .4, 1.3, 1.44, .1, G_CYAN, n=28, bevel=.02); m.ring(0, 0, .4, .98, 1.04, .1, BR, n=24, bevel=.02)
    m.disc(0, 0, .4, .8, .12, mat('10222e', .3, .12, wear=0, grime=0), 20, .05, skirt=0); m.disc(0, 0, .5, .42, .16, G_AMBER, 18, .06, skirt=0)
    m.disc(.62, -.62, .42, .16, .14, glow('f4fbff', .9), 10, .04, skirt=0)
    # two small secondary lenses, like spectacles pushed up
    for y in (-2.9, 2.9): m.ring(-2.3 * 1.0, y, .3, .5, .66, .3, BR, n=16, bevel=.05); m.disc(-2.3, y, .3, .5, .16, BLACK, 14, .04, skirt=0); m.disc(-2.3, y, .46, .18, .07, G_AMBER, 10, .02, skirt=0)
    m.anchor('eye', 0, 0, .7); m.anchor('muzzle0', 1.0, 0, .6)


@mesh('b_qm_arm', sub=3.0, full=True)
def arm(m):
    m.disc(0, 0, -.6, 1.25, 1.1, CAB2, 16, .15); m.disc(0, 0, .5, .8, .25, BR, 14, .08); m.box(-1.5, 0, -.5, 1.5, 1.9, .9, STEEL, .15)
    m.truss((.9, 0, 0), (8.6, 0, 0), 1.3, YELLOW, 7, .22, .35, STEEL); m.disc(8.9, 0, -.45, .85, .9, CAB, 14, .12); m.disc(8.9, 0, .45, .4, .15, BR, 10, .05)
    m.truss((9.6, 0, 0), (14.4, 0, 0), .95, YELLOW, 5, .18, .3, STEEL); m.tube([(1.2, .35, .35), (5, .1, .5), (8.4, .3, .4)], .12, COPPER, 5); m.hazard(6.6, 0, .19, .9, .9, 3)
    m.cbox(15.0, 0, -.45, 1.4, 1.5, .9, CAB2, .3, .12); m.box(15.0, 0, .45, .6, .5, .08, G_AMBER, .03)
    for s in m.both(): m.plate([(15.3, .55), (15.9, 1.35), (16.9, 1.6), (17.9, 1.0), (18.2, .35), (17.5, .75), (16.7, 1.0), (16.1, .7), (15.7, .3)], -.3, .3, IVORY, .1); m.disc(15.7, .75, .3, .22, .12, BR, 8, .04)
    m.anchor('claw', 17.2, 0, 0); m.anchor('elbow', 8.9, 0, 0); m.anchor('muzzle0', 17.8, 0, 0)


@mesh('b_qm_shutter', sub=1.6, full=True)
def shutter(m):
    # orbit radius 9: circle centre is at local (-9,0)
    h = 2.5 / 9
    m.plate(arc(-9, 0, 7.6, 10.4, -h, h, 6), -.4, .2, CAB, .14); m.plate(arc(-9, 0, 9.7, 10.55, -h * .94, h * .94, 6), .2, .5, IVORY, .1)
    for k in (-1, 0, 1):
        with m.at(-9, 0, .2, rz=k * h * .62): m.box(8.65, 0, 0, 1.3, 1.2, .16, IVORY, .06); m.box(8.95, 0, .16, .16, .6, .14, BR, .04); m.box(8.4, 0, .16, .3, .7, .03, CAB2, .01)
    m.box(-1.3, 0, -.25, .4, 1.6, .4, G_CYAN, .05, skirt=0)


@mesh('b_qm_node', sub=1.2, ao_dist=.7)
def node(m):
    m.plate(ngon(0, 0, 2.0, 6), -.8, -.2, CAB2, .15, bottom=True); m.plate(ngon(0, 0, 1.45, 6, .52), -.2, .3, CAB, .12)
    for i in range(3):
        a = TAU * i / 3; m.box(1.45 * math.cos(a), 1.45 * math.sin(a), -.2, 1.1, .55, .7, YELLOW, .1, rot=a); m.disc(1.72 * math.cos(a), 1.72 * math.sin(a), .5, .18, .1, G_AMBER, 8, .03)
    pr = [(.6, .3)]
    for k in range(4): r = 1.0 - k * .14; z = .4 + k * .34; pr += [(r, z), (r, z + .16), (.5 - k * .05, z + .18)]
    pr += [(.34, 1.8), (.001, 1.8)]
    m.lathe(pr, IVORY, 16, axis='z', mats=[COPPER] + [IVORY, IVORY, COPPER] * 4 + [COPPER][:0] + [COPPER]); m.lathe([(.001, 1.75), (.3, 1.85), (.36, 2.1), (.2, 2.35), (.001, 2.4)], G_CYAN, 12, axis='z', wear=0, split=70)
    m.anchor('core', 0, 0, 2.1)


@mesh('b_barge', sub=2.2, ao_dist=1.2, chips=70, view=.45)
def barge(m):
    """a goods barge: two lanes of other people's boxes, a wheelhouse nobody has washed, and a gantry"""
    HULL = mat('6e4a3a', .1, .6, .6, wearc='c08a6a', wear=.6, grime=1.1); TEAL = mat('3d7f7a', .05, .5, wearc='bfe0da', wear=.5, grime=.8); MUS = mat('c9973a', .05, .5, wearc='ffe9b0', wear=.55, grime=.8); BRICK = mat('9c4334', .05, .55, wearc='f0b09a', wear=.5, grime=.9); PALE = mat('b9b2a0', .05, .5, wearc='ffffff', wear=.45, grime=.8)
    m.plate(sym([(8.8, 0), (8.6, 1.5), (7.2, 2.9), (-7.4, 2.9), (-8.0, 2.3), (-8.0, 0)]), -1.5, -.3, HULL, .22, bottom=True)
    m.plate(sym([(8.2, 0), (8.0, 1.3), (6.9, 2.45), (-7.2, 2.45), (-7.2, 0)]), -.3, -.12, DECK, .06)
    for s in m.both():
        m.box(-.2, 2.72, -.3, 14.0, .22, .36, HULL, .06); m.hazard(5.9, 2.1, -.115, 1.8, .26, 6)
        for k in range(9): m.box(-6.6 + k * 1.6, 2.86, -.9, .26, .22, .8, STEEL, .05, skirt=0)
        cols = [TEAL, MUS, BRICK, PALE] if s > 0 else [BRICK, PALE, TEAL, MUS]
        for k in range(4):                                            # container lanes, one missing on the port side
            if s < 0 and k == 2: m.box(-4.3 + k * 2.5, 1.55, -.12, 2.1, 1.2, .05, BLACK, .02, skirt=0); continue
            x = -4.3 + k * 2.5; h = 1.0 + (.95 if (k + (s > 0)) % 3 == 0 else 0); c = cols[k]
            m.box(x, 1.55, -.12, 2.2, 1.3, h, c, .06)
            for j in range(6): m.box(x - .9 + j * .36, 1.55, -.12 + h, .12, 1.15, .05, c, .015, skirt=0)
            m.box(x + 1.1, 1.55, .1, .05, 1.0, h - .4, STEEL, .02, skirt=0)
            if k == 1: m.digits('19' if s > 0 else '07', x, 1.55, h - .06, .6, PALE, rot=0)
        m.nozzle(-8.0, 1.9, -.75, .8, 1.3, FR, GT, 12); m.lamp(7.6, 1.5, -.1, .16)
        m.disc(6.6, 1.1, -.12, .28, .5, STEEL, 10, .06); m.disc(7.3, .5, -.12, .2, .4, STEEL, 10, .05)
    # wheelhouse aft, washing line and all
    m.cbox(-6.5, 0, -.12, 1.7, 3.2, 1.5, PALE, .25, .1); m.cbox(-6.4, 0, 1.38, 1.3, 2.2, .8, TEAL, .2, .08)
    for k in range(5): m.box(-5.72, -.8 + k * .4, 1.6, .06, .28, .34, GT, .02, skirt=0)
    m.vent(-6.9, .9, 2.2, .5, .5, 4, h=.12); m.tube([(-6.9, -.7, 2.1), (-6.9, -.7, 3.4)], .06, STEEL, 5); m.lathe([(.001, 0), (.3, .06), (.36, .2), (.3, .22), (.001, .1)], PALE, 12, at=(-6.6, .1, 2.2), axis='z')
    # gantry crane straddling the lanes
    for s in m.both(): m.bar((3.6, 2.5, -.1), (3.6, 2.5, 2.7), .22, .22, YELLOW, .04)
    m.truss((3.6, -2.6, 2.7), (3.6, 2.6, 2.7), .5, YELLOW, 7, .1); m.drum(3.6, .3, 2.5, .28, .6); m.hazard(3.6, 0, 3.0, .4, 1.4, 5, rot=math.pi / 2)
    # the empty cradle in the middle, where the grey one sits
    for k in range(5): m.box(-3.6 + k * 1.7, 0, -.12, .18, 1.5, .16, YELLOW, .03)
    m.digits('88', 7.55, 0, -.11, .7, PALE, rot=-math.pi / 2)
    for i, (x, y) in enumerate(((-9.0, 1.9), (-9.0, -1.9))): m.anchor(f'eng{i}', x, y, -.75)
