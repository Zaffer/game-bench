from reg import *
SHELL, SHELL2, FR = PAINT, PAINT2, DARK
G_EYE = G_RED


@mesh('e_pip', sub=0.50, chips=10)
def e_pip(m):
    m.plate(sym([(.95, 0), (.78, .1), (.2, .24), (-.35, .26), (-.5, .16), (-.5, 0)]), -.16, .16, SHELL, .06, bottom=True)
    m.plate(sym([(.5, 0), (.3, .12), (-.1, .15), (-.25, 0)]), .16, .25, FR, .04)
    m.plate(sym([(.42, 0), (.28, .08), (.1, .1), (.06, 0)]), .25, .275, GT, .01, skirt=0)
    m.plate(sym([(.12, 0), (.05, .5), (-.12, .62), (-.32, .6), (-.36, 0)]), -.1, .06, SHELL2, .04)
    for s in m.both():
        m.plate([(.4, .5), (.44, .57), (.38, .64), (-.72, .7), (-.78, .62), (-.74, .52), (.0, .46)], -.1, .14, SHELL, .045)
        m.box(-.2, .59, .14, .3, .1, .04, RED, .015)
        with m.at(.36, .57, .02): m.lathe([(.035, 0), (.03, .22), (.001, .22)], STEEL, 6)
        m.box(-.76, .61, -.06, .08, .12, .14, FR, .02)
    m.nozzle(-.44, 0, 0, .19, .3, FR, GT, 10)
    m.anchor('muzzle0', .6, .57, .02); m.anchor('muzzle1', .6, -.57, .02); m.anchor('eng0', -.76, 0, 0)


@mesh('e_lancer', sub=0.62, chips=20)
def e_lancer(m):
    # spike
    with m.at(1.0, 0, .02): m.lathe([(.16, 0), (.14, .1), (.06, .16), (.045, .3), (.001, .56)], LIGHT, 8, wear=.9, split=30)
    # ram prow: heavy arrowhead
    m.convex([(1.28, 0, .1), (1.28, 0, -.1), (.35, .52, .06), (.35, -.52, .06), (.3, .5, -.18), (.3, -.5, -.18), (.1, .3, .3), (.1, -.3, .3), (.05, .42, -.2), (.05, -.42, -.2), (.7, 0, .3)], SHELL, .05)
    for s in m.both(): m.bar((1.1, .1, .14), (.4, .46, .16), .1, .1, LIGHT, .03)
    m.plate(sym([(.3, 0), (.3, .34), (-.5, .4), (-.6, 0)]), -.2, .2, FR, .05, bottom=True)
    m.plate(sym([(.06, 0), (.0, .2), (-.42, .24), (-.42, 0)]), .2, .32, SHELL2, .04)
    m.lathe([(.07, .3), (.06, .35), (.001, .37)], GT, 8, at=(-.02, 0, 0), axis='z', wear=0)
    # one absurd engine
    with m.at(-.42, 0, .04):
        m.lathe([(.3, .1), (.46, .0), (.56, -.2), (.56, -.5), (.5, -.56), (.5, -.66), (.62, -.72), (.72, -1.02), (.72, -1.08), (.6, -1.08), (.4, -.72), (.001, -.66)][::-1], SHELL, 18,
                mats=[GT, GT, COPPER, COPPER, FR, FR, FR, FR, SHELL, SHELL, FR][:11])
        m.lathe([(.34, -.8), (.26, -1.2), (.001, -1.42)][::-1], GT, 10, wear=0)
        for i in range(5):
            a = math.pi * (i + .5) / 5
            with m.at(rx=a - math.pi / 2): m.box(-.3, 0, .52, .5, .09, .12, FR, .025)
    for s in m.both():
        m.plate([(.0, .4), (-.35, .8), (-.85, .82), (-.7, .5)], -.06, .08, SHELL, .035); m.box(-.55, .74, .08, .3, .07, .03, RED, .01)
    m.anchor('eng0', -1.62, 0, .04); m.anchor('muzzle0', 1.5, 0, .02)


@mesh('e_bulwark', sub=0.75, chips=20)
def e_bulwark(m):
    # crescent barge, blunt and wide
    hull = sym([(.95, 0), (.92, .7), (.7, 1.3), (.4, 1.66), (-.3, 1.7), (-.62, 1.5), (-.62, .95), (-1.1, .8), (-1.25, .5), (-1.25, 0)])
    m.plate(hull, -.4, .12, FR, .08, bottom=True)
    for s in m.both():
        m.plate([(.82, .06), (.8, .64), (.62, 1.16), (.1, 1.1), (.12, .06)], .12, .26, SHELL, .06)
        m.plate([(.56, 1.24), (.34, 1.56), (-.26, 1.6), (-.5, 1.46), (-.5, 1.0), (.04, 1.18)], .12, .34, SHELL2, .06)
        m.hazard(.0, 1.38, .35, .5, .14, 4)
        m.nozzle(-.56, 1.24, -.08, .22, .34, FR, GT, 10); m.nozzle(-1.18, .38, -.06, .28, .42, FR, GT, 12)
        m.bar((.9, .55, .2), (1.25, .5, .1), .14, .16, STEEL, .03); m.bar((.75, 1.1, .1), (1.02, 1.16, .05), .12, .14, STEEL, .03)
        m.tube([(-.2, .5, .3), (.05, .72, .4), (.35, .7, .34)], .055, COPPER, 6)
        m.rivets([(.7, .16), (.7, .56), (.2, .16), (.2, .98), (.56, 1.02)], .255, .045)
    # field generator: big capacitor bank amidships
    m.cbox(-.42, 0, .12, .9, 1.3, .22, FR, .14, .05)
    m.ring(-.42, 0, .34, .26, .42, .14, STEEL, n=16); m.disc(-.42, 0, .34, .24, .1, GT, 14, .03, skirt=0)
    for y in (-.5, .5): m.vent(-.44, y, .34, .6, .2, 4)
    m.box(-1.0, 0, .12, .24, .6, .12, SHELL, .03)
    m.box(1.02, 0, -.12, .26, .5, .26, STEEL, .04)
    m.anchor('mod0', 1.2, 0, .05); m.anchor('muzzle0', 1.3, 0, .1)
    m.anchor('eng0', -1.62, .38, -.06); m.anchor('eng1', -1.62, -.38, -.06); m.anchor('eng2', -.92, 1.24, -.08); m.anchor('eng3', -.92, -1.24, -.08)


@mesh('e_stitcher', sub=0.56, chips=20)
def e_stitcher(m):
    m.plate(ngon(-.1, 0, .66, 8, math.pi / 8), -.3, .16, SHELL, .07, bottom=True)
    m.plate(ngon(-.1, 0, .44, 8, math.pi / 8), .16, .28, SHELL2, .05)
    # medical-ish cross in glow
    m.box(-.1, 0, .28, .5, .16, .04, GREEN, .015); m.box(-.1, 0, .285, .16, .5, .04, GREEN, .015, skirt=0)
    m.lathe([(.08, .32), (.06, .37), (.001, .39)], G_GREEN, 8, at=(-.1, 0, 0), axis='z', wear=0)
    for s in m.both():
        # spools like panniers
        m.drum(-.22, .84, .06, .32, .3, turns=4, cab=COPPER, m=SHELL2, n=14)
        m.box(-.22, .68, -.05, .2, .2, .14, FR, .03)
        # long front arm: shoulder, elbow, needle
        m.disc(.34, .42, .08, .15, .14, FR, 10, .03)
        m.bar((.34, .42, .16), (.62, .86, .2), .14, .12, YELLOW, .03); m.disc(.62, .86, .12, .11, .2, FR, 8, .03)
        m.bar((.62, .86, .22), (1.12, .5, .2), .1, .1, YELLOW, .025); m.disc(1.12, .5, .14, .08, .14, FR, 8, .02)
        m.tube([(1.12, .5, .2), (1.4, .3, .1)], .03, LIGHT, 5, rs=[.045, .008])
        # short aft arm
        m.bar((-.62, .34, .1), (-.98, .7, .12), .11, .1, YELLOW, .025); m.disc(-.98, .7, .04, .09, .16, FR, 8, .02)
        m.tube([(-.98, .7, .12), (-1.22, .48, .08)], .03, LIGHT, 5, rs=[.04, .01])
        m.lamp(1.12, .5, .28, .04, G_GREEN, n=6)
    m.nozzle(-.7, 0, -.06, .24, .34, FR, GT, 12)
    m.box(.52, 0, -.16, .24, .5, .3, FR, .05); m.box(.6, 0, .14, .1, .36, .03, GT, .01, skirt=0)
    m.anchor('muzzle0', 1.4, .3, .1); m.anchor('muzzle1', 1.4, -.3, .1); m.anchor('eng0', -1.08, 0, -.06); m.anchor('mod0', -.1, 0, .32)


@mesh('e_cantor', sub=0.69, chips=20)
def e_cantor(m):
    # tuning-fork cradle with the tube lying in it
    for s in m.both():
        m.plate([(.9, .34), (.8, .56), (.2, .72), (-1.1, .86), (-1.5, .7), (-1.5, .3), (.2, .3)], -.3, .18, SHELL, .07)
        m.plate([(.6, .4), (.1, .6), (-.4, .66), (-.4, .4)], .18, .24, SHELL2, .035)
        m.vent(-.86, .6, .18, .56, .3, 4, g=GT)
        # recoil outriggers
        m.bar((-.1, .66, .0), (.24, 1.06, -.04), .15, .14, FR, .03); m.cbox(.3, 1.1, -.2, .34, .24, .28, YELLOW, .06, .04)
        m.bar((-1.0, .8, .0), (-1.3, 1.08, -.04), .15, .14, FR, .03); m.cbox(-1.34, 1.1, -.2, .34, .24, .28, YELLOW, .06, .04)
        m.nozzle(-1.44, .52, -.04, .2, .32, FR, GT, 10)
        m.tube([(-.5, .3, .2), (.5, .3, .22)], .06, LIGHT, 6); 
    m.box(-.6, 0, -.34, 1.8, .8, .3, FR, .05, bottom=True)
    with m.at(-1.1, 0, .3):   # mortar tube, 2.9 m of it
        m.lathe([(.001, -.24), (.24, -.22), (.32, -.12), (.32, .4), (.26, .46), (.22, 1.3), (.3, 1.32), (.3, 1.44), (.21, 1.46), (.19, 2.3), (.28, 2.36), (.3, 2.72), (.21, 2.72), (.17, 2.5), (.001, 2.4)], STEEL, 16,
                mats=[FR, FR, SHELL2, FR, STEEL, YELLOW, YELLOW, YELLOW, STEEL, FR, FR, LIGHT, GT, GT])
        for x in (0, .2): m.lathe([(.33, x), (.35, x + .02), (.35, x + .08), (.33, x + .1)], LIGHT, 16)
    m.box(-.62, 0, .5, .3, .24, .16, SHELL, .04); m.lathe([(.06, .66), (.05, .7), (.001, .72)], G_EYE, 8, at=(-.62, 0, 0), axis='z', wear=0)
    m.anchor('muzzle0', 1.66, 0, .3); m.anchor('mod0', -.6, 0, .5); m.anchor('eng0', -1.8, .52, -.04); m.anchor('eng1', -1.8, -.52, -.04)


@mesh('e_herald', sub=0.62, chips=20)
def e_herald(m):
    m.plate(sym([(1.5, 0), (1.3, .2), (.5, .34), (-.2, .62), (-1.0, .62), (-1.3, .4), (-1.3, 0)]), -.3, .1, SHELL, .07, bottom=True)
    m.plate(sym([(1.2, 0), (.95, .13), (.44, .2), (.44, 0)]), .1, .16, SHELL2, .03)
    m.plate(sym([(.4, 0), (.36, .2), (-.1, .42), (-.95, .42), (-.95, 0)]), .1, .24, FR, .04)
    for s in m.both():
        m.nozzle(-1.2, .3, -.06, .2, .34, FR, GT, 10); m.box(-1.02, .5, .1, .3, .12, .08, RED, .03)
    # crown: mast ring, eight radial spars, alternating dishes and lamps
    cx, z = -.3, .24
    m.disc(cx, 0, z, .3, .2, SHELL2, 12, .04); m.disc(cx, 0, z + .2, .2, .16, FR, 10, .03); m.disc(cx, 0, z + .36, .12, .06, GT, 10, .02)
    m.ring(cx, 0, z + .16, .62, .72, .08, BRASS, n=24, bevel=.02)
    for i in range(8):
        a = TAU * (i + .5) / 8; c, s = math.cos(a), math.sin(a)
        R = 1.16 if i % 2 == 0 else .98
        m.bar((cx + .24 * c, .24 * s, z + .2), (cx + R * c, R * s, z + .24), .07, .07, LIGHT, .015)
        if i % 2 == 0:
            with m.at(cx + R * c, R * s, z + .24, rz=a, ry=.3):
                m.lathe([(.001, -.05), (.1, -.03), (.24, .06), (.25, .09), (.1, .02), (.001, .0)], PORCELAIN, 12, axis='z', mats=[FR, FR, SHELL, PORCELAIN, PORCELAIN], split=45)
                m.lathe([(.05, .01), (.04, .1), (.001, .13)], RED, 6, axis='z')
        else:
            m.lathe([(.06, z + .22), (.05, z + .32), (.001, z + .34)], GT, 7, at=(cx + R * c, R * s, 0), axis='z', wear=0)
    m.tube([(1.3, 0, .1), (1.9, 0, .12)], .03, LIGHT, 5, rs=[.04, .012])
    m.box(.62, 0, .16, .2, .28, .06, GT, .02)
    m.anchor('muzzle0', 1.5, 0, .1); m.anchor('mod0', .3, 0, .24); m.anchor('eng0', -1.56, .3, -.06); m.anchor('eng1', -1.56, -.3, -.06)


@mesh('e_snare', sub=0.62, chips=20)
def e_snare(m):
    m.plate(sym([(.3, 0), (.34, .5), (.0, .82), (-.6, .8), (-1.0, .5), (-1.1, 0)]), -.32, .1, SHELL, .07, bottom=True)
    m.box(-.3, 0, .1, .86, 1.24, .06, FR, .03)
    m.drum(-.28, 0, .36, .38, .84, turns=6, cab=LIGHT, m=YELLOW, n=16)
    for s in m.both():
        m.box(-.28, .52, .12, .5, .12, .36, FR, .04)
        # claw: shoulder, forearm, two hooked fingers
        m.disc(.2, .78, .0, .24, .24, FR, 12, .04)
        m.bar((.2, .78, .16), (.62, 1.1, .16), .3, .22, SHELL, .05)
        m.disc(.66, 1.1, .02, .22, .26, SHELL2, 12, .05); m.disc(.66, 1.1, .28, .1, .04, RED, 8, .015)
        m.plate([(.62, 1.22), (.9, 1.46), (1.3, 1.44), (1.6, 1.14), (1.66, .92), (1.4, 1.1), (1.12, 1.18), (.86, 1.1)], .02, .26, SHELL, .06)
        m.plate([(.7, 1.0), (.9, 1.04), (1.16, .94), (1.4, .72), (1.44, .56), (1.2, .64), (.9, .74), (.66, .9)], .04, .24, LIGHT, .05)
        m.nozzle(-.92, .42, -.08, .22, .34, FR, GT, 10)
        m.tube([(-.1, .5, .3), (.1, .62, .36), (.4, .86, .34)], .04, COPPER, 5)
    m.plate(sym([(.5, 0), (.46, .2), (.18, .34), (.18, 0)]), -.1, .18, FR, .05); m.box(.34, 0, .18, .1, .3, .04, GT, .015, skirt=0)
    m.anchor('muzzle0', .55, 0, .1); m.anchor('claw0', 1.35, .9, .14); m.anchor('claw1', 1.35, -.9, .14)
    m.anchor('eng0', -1.28, .42, -.08); m.anchor('eng1', -1.28, -.42, -.08); m.anchor('mod0', -.28, 0, .5)


@mesh('e_gunship', sub=1.25, chips=46)
def e_gunship(m):
    spine = sym([(3.7, 0), (3.5, .5), (2.4, .85), (-2.4, .95), (-3.0, .7), (-3.0, 0)])
    m.plate(spine, -.7, .35, FR, .12, bottom=True)
    m.plate(sym([(3.45, 0), (3.28, .38), (2.3, .66), (1.7, .66), (1.7, 0)]), .35, .6, SHELL, .1)
    m.convex([(4.0, .3, -.1), (4.0, -.3, -.1), (3.3, .7, .1), (3.3, -.7, .1), (3.3, .5, -.6), (3.3, -.5, -.6), (3.9, .2, -.5), (3.9, -.2, -.5)], STEEL, .07)
    for s in m.both():
        # side hulls joined by armoured bridges: an H from above
        m.plate([(2.7, 1.5), (2.4, 2.2), (1.9, 2.48), (-2.2, 2.5), (-2.9, 2.2), (-2.9, 1.3), (2.3, 1.3)], -.6, .3, SHELL, .12)
        m.plate([(1.5, .7), (1.3, 1.4), (.3, 1.4), (.1, .7)], -.4, .12, SHELL2, .08); m.plate([(-1.1, .7), (-1.0, 1.4), (-2.2, 1.4), (-2.3, .7)], -.4, .12, SHELL2, .08)
        m.plate([(2.4, 1.62), (2.2, 2.05), (1.95, 2.2), (1.95, 1.55)], .3, .42, SHELL2, .05)
        m.plate(rect(0, 1.92, 1.0, .8), .3, .48, SHELL2, .07); m.plate(rect(.1, 1.92, .5, .5), .48, .53, RED, .03)
        m.hazard(.68, 2.3, .31, .6, .2, 4); m.hazard(-.72, 2.3, .31, .5, .2, 3)
        m.vent(-2.3, 1.9, .3, .9, .7, 5, g=GT, h=.14)
        m.nozzle(-2.82, 1.86, -.12, .46, .74, FR, GT, 12); m.nozzle(-2.9, .42, -.12, .4, .7, FR, GT, 12)
        m.tube([(.0, .85, .3), (-.4, 1.1, .35), (-.8, 1.1, .3), (-1.1, .85, .32)], .09, COPPER, 6)
        m.seam(1.9, 1.38, 1.9, 2.42, .306, .05); m.seam(-1.62, 1.38, -1.62, 2.42, .306, .05)
        m.box(-2.6, 2.42, -.2, .5, .22, .3, STEEL, .05)
        with m.at(2.5, 1.62, -.1): m.lathe([(.09, 0), (.08, .5), (.12, .52), (.12, .7), (.05, .7), (.001, .6)], STEEL, 8, mats=[STEEL, FR, FR, FR, BLACK])
    turret_socket(m, 1.42, 1.9, .3, .4, 0); turret_socket(m, 1.42, -1.9, .3, .4, 1); turret_socket(m, -1.18, 1.9, .3, .4, 2); turret_socket(m, -1.18, -1.9, .3, .4, 3)
    # bridge tower
    m.cbox(-.35, 0, .35, 2.0, 1.2, .3, SHELL2, .2, .08); cabin(m, .1, 0, .65, .8, .8, .5, FR, SHELL, g=GT, rake=.3, posts=False)
    m.cbox(-.95, 0, .65, .6, .7, .24, FR, .12, .05); m.disc(-.95, 0, .89, .22, .08, LIGHT, 12); m.tube([(-.6, .4, .65), (-.7, .45, 1.7)], .035, STEEL, 4)
    m.vent(-1.9, 0, .35, 1.0, 1.1, 5, h=.14)
    m.digits('17', 2.3, 0, .61, .55, FR, rot=-math.pi / 2)
    m.anchor('muzzle0', 3.2, 1.62, -.1); m.anchor('muzzle1', 3.2, -1.62, -.1)
    for i, (x, y) in enumerate(((-3.6, 1.86), (-3.6, -1.86), (-3.62, .42), (-3.62, -.42))): m.anchor(f'eng{i}', x, y, -.12)


@mesh('e_wick', sub=0.60, chips=50)
def e_wick(m):
    K = mat('1e1b1c', .2, .6, wearc='9a7a62', wear=.95, grime=.7); K2 = mat('322b2b', .25, .5, wearc='c09a7c', wear=.95, grime=.7); ASH = mat('4a4542', .2, .8, wearc='a89a8c', wear=.6)
    SC = mat('8c8a86', .1, .55, 1.0, wearc='d8d0c4', wear=.5, grime=1.6); EMB = glow('ff5a14', .8)
    core = sym([(1.78, 0), (1.7, .4), (1.42, .7), (.7, .84), (-1.2, .84), (-1.44, .56), (-1.44, 0)])
    m.plate(offset(clean(core), .05), -.4, -.06, BLACK, .06, bottom=True); m.plate(core, -.14, .2, K, .06, skirt=0)
    # split prow, one tusk longer
    m.plate([(1.95, .06), (1.86, .34), (1.4, .6), (.72, .74), (.72, .06)], .2, .33, K2, .05)
    m.plate([(1.6, -.08), (1.52, -.36), (1.24, -.6), (.86, -.7), (.98, -.08)], .2, .3, K, .05)
    m.flat([(1.62, .02), (1.62, -.03), (.75, -.05), (.75, .03)], .235, EMB)
    # port nacelle: whole, long, bladed
    m.plate([(1.55, 1.2), (.9, 1.5), (-1.1, 1.52), (-1.5, 1.36), (-1.4, 1.02), (.7, .96)], -.22, .3, K2, .08)
    m.plate([(1.2, 1.22), (.76, 1.4), (.2, 1.42), (.2, 1.12), (.8, 1.1)], .3, .36, SC, .03)
    m.vent(-.7, 1.24, .3, .7, .34, 5, g=EMB); m.plate([(.45, .8), (.2, 1.1), (-.8, 1.1), (-.8, .8)], -.1, .14, K, .05)
    m.nozzle(-1.36, 1.24, .05, .27, .5, K, G_AMBER)
    # starboard nacelle: torn off, ribs and burning stub remain
    for i, x in enumerate((.4, .08, -.24, -.56)):
        L = (.62, .5, .66, .38)[i]; a = (.1, -.12, .16, -.05)[i]
        m.tube([(x, -.78, .08), (x + a * .4, -.78 - L * .6, .16), (x + a, -.78 - L, .02)], .05, ASH, 5, rs=[.06, .05, .025])
    m.tube([(.5, -1.0, .1), (-.2, -1.06, .12), (-.66, -.98, .08)], .04, RUST, 5)
    m.plate([(-.62, -.8), (-.55, -1.12), (-.86, -1.22), (-1.2, -1.1), (-1.3, -.8)], -.18, .2, K, .05); m.box(-.9, -.98, .2, .3, .14, .02, EMB, .005)
    m.nozzle(-1.22, -.98, .02, .16, .3, RUST, G_AMBER, 10)
    m.nozzle(-1.36, .32, .04, .27, .42, K, G_AMBER); m.nozzle(-1.36, -.34, .04, .22, .34, K, G_AMBER)
    # wheelhouse, blind but for one eye
    cabin(m, .2, .06, .21, .8, .86, .5, K, K2, g=BLACK, rake=.28)
    m.plate(rect(.0, .22, .4, .22, .08), .77, .81, SC, .02); m.box(.02, -.2, .77, .3, .24, .03, RUST, .01, rot=-.2)
    m.headlamp(.42, -.12, .76, .17, .36, G_AMBER, BLACK, 12); m.anchor('lamp', .82, -.12, .76)
    # tall boom raked aft over the quarter with a dead line
    m.bar((-.3, .5, .4), (-1.95, .86, .7), .11, .12, ASH, .03); m.disc(-1.95, .86, .62, .1, .14, STEEL, 8, .02); m.cable((-1.95, .86, .7), (-.7, -.6, .4), .02, STEEL, -.1, .1)
    m.cbox(-.76, 0, .2, .76, 1.1, .2, K, .12, .04)
    m.lathe([(.25, .4), (.25, .56), (.2, .6), (.14, .6), (.12, .5), (.001, .5)], K2, 14, at=(-.8, .1, 0), axis='z', mats=[K2, ASH, ASH, EMB, EMB])
    m.vent(-.7, -.36, .4, .46, .22, 3, g=EMB)
    
    def crack(pts, w):      # heat-crazed plate: a tapering ember line that forks
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]; d = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / d, (x1 - x0) / d
            a, b = w * (1 - i / (len(pts) - 1)), w * (1 - (i + 1) / (len(pts) - 1)) + .002; m.flat([(x0 - nx * a, y0 - ny * a), (x1 - nx * b, y1 - ny * b), (x1 + nx * b, y1 + ny * b), (x0 + nx * a, y0 + ny * a)], .206, EMB)
    crack([(-.62, -.8), (-.5, -.68), (-.3, -.7), (-.12, -.6), (.1, -.66), (.34, -.6), (.6, -.7)], .035); crack([(-.3, -.7), (-.22, -.52), (-.3, -.4)], .022)
    crack([(-1.36, -.45), (-1.22, -.4), (-1.24, -.2), (-1.16, -.05), (-1.24, .12), (-1.18, .3)], .03); crack([(.86, -.76), (1.1, -.7), (1.3, -.6)], .02)
    m.drum(1.3, .02, .44, .18, .62, turns=5, cab=ASH, m=RUST); m.digits('3', .98, .42, .338, .34, SC, rot=-math.pi / 2)
    m.anchor('winch', 1.85, 0, .18); m.anchor('muzzle0', 1.6, 1.2, .1); m.anchor('muzzle1', .9, -.76, .28)
    m.anchor('gun0', .36, .72, .34); m.anchor('gun1', .36, -.72, .3); m.anchor('gun2', -.1, 1.24, .36); m.anchor('gun3', -.95, -.98, .24)
    m.anchor('eng0', -1.88, 1.24, .05); m.anchor('eng1', -1.54, -.98, .02); m.anchor('eng2', -1.8, .32, .04); m.anchor('eng3', -1.72, -.34, .04)
    m.anchor('rcsL', .9, 1.45, .05); m.anchor('rcsR', .9, -.85, .05)


# ================================================================ MODULES ======================================
@mesh('m_shield', sub=.5, full=True)
def m_shield(m):
    # emitter bar bows forward; pivot at its back
    m.box(.12, 0, -.12, .3, .36, .26, FR, .05)
    R = 1.75; c = .42 - R
    m.plate(arc(c, 0, R - .16, R, -.84, .84, 10), -.16, .16, SHELL, .06)
    m.plate(arc(c, 0, R + .0, R + .07, -.82, .82, 10), -.07, .08, GT, .02, skirt=0)
    for a in (-.62, -.3, 0, .3, .62):
        with m.at(c + (R - .06) * math.cos(a), (R - .06) * math.sin(a), 0, rz=a): m.box(0, 0, -.2, .3, .16, .42, FR, .04)
    for s in m.both(): m.bar((.14, .12, 0), (.18, .8, 0), .1, .12, STEEL, .025)


@mesh('m_gun', sub=.5, chips=8)
def m_gun(m):
    m.disc(0, 0, 0, .36, .1, FR, 14, .03)
    m.plate([(.42, -.2), (.42, .2), (.2, .38), (-.36, .36), (-.5, .18), (-.5, -.18), (-.36, -.36), (.2, -.38)], .1, .4, SHELL, .07)
    m.plate([(.2, -.12), (.2, .12), (-.3, .16), (-.3, -.16)], .4, .46, SHELL2, .03); m.disc(-.14, .22, .4, .06, .04, GT, 8, .01)
    for y in (-.17, .17):
        with m.at(.36, y, .24): m.lathe([(.09, 0), (.09, .2), (.055, .22), (.055, .58), (.08, .6), (.08, .74), (.04, .74), (.001, .66)], STEEL, 8, mats=[FR, FR, STEEL, LIGHT, LIGHT, LIGHT, BLACK])
    m.anchor('muzzle0', 1.12, .17, .24); m.anchor('muzzle1', 1.12, -.17, .24)


@mesh('m_mortar', sub=.5)
def m_mortar(m):
    m.disc(0, 0, 0, .42, .1, FR, 14, .03)
    for s in m.both(): m.plate([(.3, .26), (.2, .42), (-.4, .42), (-.4, .26)], .1, .42, YELLOW, .04)
    with m.at(-.1, 0, .32, ry=-.2):
        m.lathe([(.001, -.36), (.2, -.34), (.27, -.24), (.27, .1), (.2, .14), (.2, .6), (.28, .62), (.28, .86), (.2, .86), (.16, .6), (.001, .6)], SHELL, 14,
                mats=[FR, FR, SHELL, FR, STEEL, LIGHT, LIGHT, LIGHT, GT, GT])
    m.anchor('muzzle0', .78, 0, .52)


@mesh('m_lance', sub=.5)
def m_lance(m):
    m.disc(0, 0, 0, .3, .1, FR, 12, .03); m.cbox(-.2, 0, .1, .7, .44, .24, SHELL, .1, .05); m.box(-.24, 0, .34, .4, .14, .04, GT, .01)
    m.plate([(.1, -.1), (.1, .1), (1.1, .05), (1.5, 0), (1.1, -.05)], .14, .3, LIGHT, .04)
    for x in (.3, .55, .8): m.cbox(x, 0, .1, .08, .34 - x * .16, .24, FR, .04, .02)
    m.anchor('muzzle0', 1.5, 0, .22)


@mesh('m_engine', sub=.5, chips=8)
def m_engine(m):
    m.plate([(.5, -.2), (.5, .2), (.3, .38), (-.3, .38), (-.3, -.38), (.3, -.38)], -.2, .26, SHELL, .07); m.vent(.08, 0, .26, .5, .44, 4, g=GT)
    m.nozzle(-.24, 0, .03, .36, .6, FR, GT, 12); m.anchor('eng0', -.88, 0, .03)


@mesh('m_repair', sub=.5)
def m_repair(m):
    m.disc(0, 0, 0, .34, .14, FR, 12, .03); m.disc(0, 0, .14, .26, .14, SHELL, 12, .04)
    m.box(0, 0, .28, .34, .1, .03, GREEN, .01); m.box(0, 0, .283, .1, .34, .03, GREEN, .01, skirt=0)
    for a in (-.5, .5):
        with m.at(rz=a):
            m.bar((.2, 0, .18), (.7, a * .4, .24), .1, .1, YELLOW, .025); m.disc(.7, a * .4, .16, .08, .14, FR, 8, .02); m.tube([(.7, a * .4, .24), (1.05, -a * .3, .16)], .03, LIGHT, 5, rs=[.045, .01])
    m.disc(.1, 0, .3, .07, .08, G_GREEN, 8, .02, skirt=0); m.anchor('muzzle0', 1.05, 0, .16)


@mesh('m_turret', sub=.6, chips=8)
def m_turret(m):
    m.disc(0, 0, 0, .56, .12, FR, 16, .04)
    m.plate([(.5, -.34), (.62, 0), (.5, .34), (.16, .6), (-.5, .56), (-.72, .3), (-.72, -.3), (-.5, -.56), (.16, -.6)], .12, .5, SHELL, .1)
    m.plate([(.16, -.22), (.16, .22), (-.48, .3), (-.48, -.3)], .5, .6, SHELL2, .05); m.box(-.3, 0, .6, .2, .34, .03, RED, .01)
    m.disc(.02, .38, .5, .09, .06, GT, 8, .02); m.box(-.66, 0, .16, .26, .6, .24, FR, .05)
    for y in (-.2, .2):
        with m.at(.46, y, .3): m.lathe([(.13, 0), (.13, .22), (.08, .26), (.075, .66), (.12, .68), (.12, .9), (.06, .9), (.001, .8)], STEEL, 10, mats=[FR, FR, STEEL, LIGHT, LIGHT, LIGHT, BLACK])
    m.anchor('muzzle0', 1.38, .2, .3); m.anchor('muzzle1', 1.38, -.2, .3)
