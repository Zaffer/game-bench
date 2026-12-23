from reg import *


# ================================================================ TUGS =========================================
def rail(m, pts, z, h=.14, r=.022, c=STEEL):
    m.tube([(x, y, z + h) for x, y in pts], r, c, 4)
    for x, y in pts:
        m.tube([(x, y, z), (x, y, z + h)], r, c, 4, caps=False)


@mesh('tug1', sub=0.53, chips=46)
def tug1(m):
    half = [(1.36, 0), (1.34, .38), (1.12, .74), (.62, .95), (-.85, .98), (-1.2, .74), (-1.22, 0)]
    o = sym(half)
    m.plate(offset(clean(o), .07), -.34, -.02, RUBBER, .06, bottom=True)
    m.plate(o, -.1, .2, PAINT2, .06, skirt=0)
    m.plate(offset(clean(o), -.17), .19, .215, DECK, .015, skirt=0)
    # foredeck: two mismatched plates and a teal one off some other boat
    m.plate([(1.16, .02), (1.13, .34), (.92, .62), (.6, .76), (.6, .02)], .2, .27, PAINT, .035)
    m.plate([(1.16, -.03), (1.14, -.36), (.98, -.6), (.6, -.76), (.6, -.03)], .2, .255, TEAL, .035)
    m.box(.86, .1, .27, .34, .2, .035, RUST, .015, rot=.22)
    m.rivets([(1.05, .2), (.7, .66), (.7, .1), (1.0, -.14), (.7, -.62), (.72, -.12)], .262, .034)
    # hull numbers and side plates
    m.plate(rect(-.35, .8, .8, .24), .2, .26, PAINT, .03)
    m.plate(rect(-.1, -.79, .5, .24, .03), .2, .27, YELLOW, .03)
    m.plate(rect(-.72, -.8, .5, .22, -.04), .2, .25, RUST, .03)
    # wheelhouse, slightly off centre
    cabin(m, .12, .06, .21, .66, .78, .48, BONE, PAINT, rake=.2)
    m.box(.0, .26, .76, .3, .2, .05, RUST, .02, rot=.12)
    m.tube([(-.14, -.2, .74), (-.18, -.26, 1.12)], .02, STEEL, 4)
    m.lamp(.12, -.16, .75, .055, G_RED)
    # engine hatch + crooked funnel
    m.cbox(-.72, .02, .21, .62, .8, .2, DARK, .1, .04)
    m.vent(-.6, .2, .41, .32, .3, 3, g=G_ENGW)
    m.lathe([(.17, .38), (.15, .8), (.18, .82), (.18, .92), (.11, .92), (.09, .7), (.001, .7)], RED, n=12, at=(-.74, -.2, 0), axis='z',
            mats=[RED, BONE, BONE, BLACK, BLACK, BLACK])
    # nose winch + bull bar
    m.drum(1.06, .0, .36, .15, .5, turns=4)
    m.box(1.28, 0, .1, .14, .72, .16, YELLOW, .035)
    m.hazard(1.28, 0, .268, .6, .11, 4, rot=math.pi / 2)
    m.anchor('winch', 1.32, 0, .15)
    # one lamp, on the wrong side
    m.headlamp(.84, .58, .4, .13, .26); m.tube([(.8, .58, .2), (.88, .58, .36)], .035, STEEL, 5)
    m.anchor('lamp', 1.1, .58, .4)
    # tyres: three one side, two the other
    for x, y, r in ((.62, 1.03, -.35), (-.05, 1.06, 0), (-.78, 1.06, 0)): m.tyre(x, y, .02, .2, .15, r)
    for x, y, r in ((.6, -1.03, .35), (-.55, -1.06, 0)): m.tyre(x, y, .02, .2, .15, r)
    # engines: one real, one borrowed
    m.nozzle(-1.16, .2, .08, .33, .46, DARK, G_ENGW); m.nozzle(-1.14, -.46, .06, .2, .34, RUST, G_ENGW, n=10)
    m.anchor('eng0', -1.62, .2, .08); m.anchor('eng1', -1.48, -.46, .06)
    m.cable((-.4, -.45, .3), (-1.0, -.62, .3), .035, COPPER, .08, .08)
    m.cable((-.95, .55, .28), (-.2, .62, .28), .03, RUBBER, .06, -.06)
    m.box(-1.0, .62, .21, .22, .2, .22, ORANGE, .03, rot=.1)
    m.anchor('gun0', .3, .74, .3); m.anchor('gun1', .3, -.74, .3); m.anchor('gun2', -.55, .8, .28); m.anchor('gun3', -.55, -.8, .28)
    m.anchor('rcsL', .5, 1.0, .1); m.anchor('rcsR', .5, -1.0, .1)


@mesh('tug2', sub=0.60, chips=36)
def tug2(m):
    o = sym([(1.56, 0), (1.54, .46), (1.3, .84), (.8, 1.02), (-.7, 1.02), (-1.22, .84), (-1.3, .5), (-1.3, 0)])
    m.plate(offset(clean(o), .07), -.36, -.04, RUBBER, .06, bottom=True)
    m.plate(o, -.12, .2, PAINT2, .06, skirt=0)
    m.plate(offset(clean(o), -.16), .19, .215, DECK, .015, skirt=0)
    for s in m.both():
        m.plate([(1.36, .04), (1.34, .42), (1.16, .7), (.76, .86), (.56, .86), (.56, .04)], .2, .28, PAINT, .04)
        # strapped-on sponsons
        m.plate([(.7, .98), (.5, 1.22), (-.75, 1.24), (-1.0, 1.08), (-1.0, .92), (.7, .92)], -.16, .3, PAINT, .06)
        m.plate([(.42, 1.0), (.36, 1.13), (-.6, 1.14), (-.6, 1.0)], .3, .34, ORANGE, .02)
        m.nozzle(-1.22, .5, .06, .3, .48, DARK, G_ENGW)
        for x in (.3, -.45): m.tyre(x, 1.27, .0, .18, .13)
        m.rivets([(1.2, .16), (1.2, .5), (.68, .74), (.68, .14)], .275, .035)
    m.box(.98, -.42, .28, .34, .26, .035, TEAL, .015, rot=.1)
    m.digits('02', .84, .42, .29, .3, ORANGE, rot=-math.pi / 2)
    cabin(m, .14, 0, .21, .74, .86, .52, BONE, PAINT, rake=.24)
    m.box(-.06, .12, .8, .34, .4, .05, ORANGE, .02); m.tube([(-.2, -.28, .8), (-.24, -.3, 1.2)], .022, STEEL, 4)
    m.lamp(.12, -.26, .79, .06, G_RED)
    m.cbox(-.78, 0, .21, .72, 1.1, .22, DARK, .1, .04)
    m.vent(-.72, .3, .43, .44, .34, 4, g=G_ENGW); m.vent(-.72, -.3, .43, .44, .34, 4, g=G_ENGW)
    m.lathe([(.16, .4), (.15, .82), (.18, .84), (.18, .94), (.1, .94), (.09, .7), (.001, .7)], RED, n=12, at=(-.78, 0, 0), axis='z',
            mats=[RED, BONE, BONE, BLACK, BLACK, BLACK])
    m.drum(1.22, 0, .4, .17, .62, turns=5)
    m.box(1.5, 0, .06, .16, .9, .2, YELLOW, .04); m.hazard(1.5, 0, .268, .76, .11, 5, rot=math.pi / 2)
    m.headlamp(1.08, .66, .38, .12, .26); m.headlamp(1.08, -.66, .38, .12, .26)
    m.cable((-.3, .62, .28), (.5, .6, .28), .03, COPPER, .06, .08)
    m.anchor('winch', 1.56, 0, .15); m.anchor('lamp', 1.36, .66, .38)
    m.anchor('eng0', -1.7, .5, .06); m.anchor('eng1', -1.7, -.5, .06)
    m.anchor('gun0', .34, .78, .3); m.anchor('gun1', .34, -.78, .3); m.anchor('gun2', -.3, 1.08, .36); m.anchor('gun3', -.3, -1.08, .36)
    m.anchor('rcsL', .6, 1.15, .1); m.anchor('rcsR', .6, -1.15, .1)


def tug3_hull(m, wick=False):
    pass


@mesh('tug3', sub=0.62, chips=30)
def tug3(m):
    core = sym([(1.72, 0), (1.7, .4), (1.45, .72), (.7, .86), (-1.2, .86), (-1.42, .6), (-1.42, 0)])
    m.plate(offset(clean(core), .06), -.4, -.06, RUBBER, .06, bottom=True)
    m.plate(core, -.14, .22, PAINT2, .06, skirt=0)
    m.plate(offset(clean(core), -.14), .21, .235, DECK, .015, skirt=0)
    for s in m.both():
        m.plate([(1.5, .05), (1.48, .36), (1.3, .58), (.72, .72), (.72, .05)], .22, .32, PAINT, .045)
        # outboard engine nacelles on stub pylons
        m.plate([(.45, .8), (.2, 1.1), (-.7, 1.1), (-.7, .8)], -.1, .16, DARK, .05)
        m.plate([(1.0, 1.12), (.86, 1.42), (.55, 1.5), (-1.0, 1.5), (-1.3, 1.38), (-1.3, 1.06), (-1.0, .98), (.8, .98)], -.22, .3, PAINT, .08)
        m.plate([(.76, 1.12), (.66, 1.34), (.3, 1.38), (.3, 1.1)], .3, .35, ORANGE, .025)
        m.plate([(.18, 1.1), (.18, 1.38), (-.4, 1.38), (-.4, 1.1)], .3, .34, PAINT2, .025)
        m.vent(-.74, 1.24, .3, .5, .32, 4, g=G_ENG)
        m.nozzle(-1.24, 1.22, .05, .27, .46, DARK, G_ENG)
        m.nozzle(-1.34, .36, .04, .27, .4, DARK, G_ENG)
        m.headlamp(.94, 1.2, .1, .13, .22)
        m.hazard(1.1, .64, .33, .34, .09, 3, rot=-.35)
        m.rivets([(1.36, .14), (1.36, .4), (.8, .62), (.8, .14)], .318, .035)
        m.tyre(1.58, .64, .0, .17, .14, -.95)
    m.digits('3', 1.02, .36, .33, .36, ORANGE, rot=-math.pi / 2)
    cabin(m, .22, 0, .23, .82, .92, .56, BONE, PAINT, rake=.28)
    m.box(.02, 0, .85, .46, .24, .06, ORANGE, .025); m.lamp(.2, .3, .86, .06, G_RED); m.lamp(.2, -.3, .86, .06, G_GREEN)
    m.tube([(-.16, .3, .86), (-.2, .32, 1.35)], .022, STEEL, 4)
    m.disc(-.1, -.28, .86, .13, .07, LIGHT, n=10)
    m.cbox(-.74, 0, .23, .78, 1.2, .22, DARK, .12, .04)
    m.lathe([(.27, .45), (.27, .6), (.23, .64), (.15, .64), (.13, .56), (.001, .56)], STEEL, n=16, at=(-.74, 0, 0), axis='z', mats=[STEEL, LIGHT, LIGHT, G_ENG, G_ENG])
    m.vent(-.74, .42, .45, .5, .22, 4); m.vent(-.74, -.42, .45, .5, .22, 4)
    m.drum(1.34, 0, .46, .19, .7, turns=5)
    m.box(1.7, 0, .0, .2, .92, .28, YELLOW, .05); m.hazard(1.7, 0, .288, .8, .13, 5, rot=math.pi / 2)
    m.anchor('winch', 1.8, 0, .18); m.anchor('lamp', 1.2, 1.2, .1)
    m.anchor('eng0', -1.72, 1.22, .05); m.anchor('eng1', -1.72, -1.22, .05)
    m.anchor('eng2', -1.76, .36, .04); m.anchor('eng3', -1.76, -.36, .04)
    m.anchor('gun0', .36, .72, .34); m.anchor('gun1', .36, -.72, .34); m.anchor('gun2', -.1, 1.24, .36); m.anchor('gun3', -.1, -1.24, .36)
    m.anchor('rcsL', .9, 1.45, .05); m.anchor('rcsR', .9, -1.45, .05)


@mesh('tug4', sub=0.69, chips=30)
def tug4(m):
    core = sym([(1.5, 0), (1.46, .5), (1.2, .82), (.4, .95), (-1.4, .95), (-1.7, .66), (-1.7, 0)])
    m.plate(offset(clean(core), .05), -.44, -.06, BLACK, .06, bottom=True)
    m.plate(core, -.14, .24, DARK, .06, skirt=0)
    for s in m.both():
        # push-knees: two armoured tusks
        m.plate([(2.2, .5), (2.24, .74), (1.95, 1.02), (.9, 1.16), (.5, .98), (.6, .72), (1.5, .62), (1.9, .46)], -.24, .34, PAINT, .09)
        m.plate([(2.26, .5), (2.3, .76), (2.06, .92), (1.98, .56)], -.16, .4, STEEL, .06)
        m.hazard(1.5, .9, .35, .6, .15, 4, rot=-.1)
        # shoulder armour, layered
        m.plate([(.75, 1.05), (.55, 1.55), (.1, 1.8), (-1.1, 1.8), (-1.5, 1.6), (-1.5, .95), (.6, .95)], -.24, .22, PAINT2, .08)
        m.plate([(.52, 1.16), (.38, 1.5), (.0, 1.68), (-.42, 1.68), (-.42, 1.06), (.4, 1.06)], .22, .36, PAINT, .06)
        m.plate([(.3, 1.24), (.2, 1.46), (-.04, 1.55), (-.28, 1.55), (-.28, 1.2)], .36, .41, RED, .03)
        m.vent(-.92, 1.36, .22, .74, .56, 5, g=G_ENG, h=.1)
        m.nozzle(-1.5, 1.4, .02, .32, .56, DARK, G_ENG); m.nozzle(-1.62, .42, .04, .34, .54, DARK, G_ENG)
        m.plate([(1.3, .06), (1.28, .42), (1.06, .62), (.74, .66), (.74, .06)], .24, .33, PAINT, .045)
        m.headlamp(1.0, .98, .42, .11, .24)
        m.cable((-.3, .84, .4), (-1.3, .8, .4), .045, COPPER, .05, .06)
        m.bar((-.5, 1.8, .1), (-.05, 1.8, .1), .1, .2, STEEL, .03)
    cabin(m, .3, 0, .24, .84, .86, .58, DARK, PAINT, g=glow('ffa21e', .55), rake=.32)
    m.plate([(.5, 0.0), (.0, .16), (-.12, 0), (.0, -.16)], .88, .95, RED, .03)
    m.tube([(-.1, .34, .88), (-.3, .4, 1.4)], .022, STEEL, 4); m.tube([(-.1, -.34, .88), (-.3, -.4, 1.4)], .022, STEEL, 4)
    m.cbox(-.84, 0, .24, .94, 1.3, .2, DARK, .14, .04)
    m.lathe([(.4, .44), (.4, .6), (.34, .66), (.27, .66), (.25, .54), (.001, .6)], STEEL, n=18, at=(-.84, 0, 0), axis='z', mats=[STEEL, LIGHT, LIGHT, G_ENG, G_ENG])
    for i in range(6):
        a = TAU * i / 6; m.box(-.84 + .33 * math.cos(a), .33 * math.sin(a), .62, .2, .08, .08, DARK, .02, rot=a, skirt=0)
    m.drum(1.34, 0, .5, .21, .72, turns=5, m=RED)
    m.anchor('winch', 1.62, 0, .2); m.anchor('lamp', 1.26, .98, .42)
    for i, (x, y) in enumerate(((-2.08, 1.4), (-2.08, -1.4), (-2.18, .42), (-2.18, -.42))): m.anchor(f'eng{i}', x, y, .03)
    m.anchor('gun0', .5, .82, .36); m.anchor('gun1', .5, -.82, .36); m.anchor('gun2', .05, 1.38, .44); m.anchor('gun3', .05, -1.38, .44)
    m.anchor('rcsL', .6, 1.6, .0); m.anchor('rcsR', .6, -1.6, .0)


@mesh('tug5', sub=0.75, chips=8)
def tug5(m):
    P = mat('e2e0d8', .1, .32, 1.0, wearc='ffffff', wear=.6, grime=.35)
    GOLD = mat('e0ac3a', .4, .3, wearc='fff0b0', wear=.8, grime=.4)
    core = sym([(1.9, 0), (1.7, .42), (.9, .66), (-1.3, .66), (-1.7, .4), (-1.7, 0)])
    m.plate(offset(clean(core), .05), -.4, -.02, BLACK, .06, bottom=True)
    m.plate(core, -.12, .22, DARK, .06, skirt=0)
    m.plate(offset(clean(core), -.07), .22, .235, G_CYAN, .004, skirt=0)      # light leaks round every plate
    m.plate(offset(clean(core), -.13), .235, .3, DARK, .03, skirt=0)
    for s in m.both():
        # long bow plates
        m.plate([(2.34, .05), (2.1, .3), (1.3, .52), (.86, .52), (.86, .05)], .2, .38, P, .06)
        m.plate([(1.96, .1), (1.86, .2), (1.3, .38), (1.02, .38), (1.02, .1)], .38, .41, GOLD, .02)
        # mantle: three swept feathers each side, floating clear of the hull over a glowing bed
        m.plate([(1.0, .74), (.4, 1.7), (-1.5, 1.95), (-1.6, .74)], -.1, -.02, BLACK, .03)
        m.plate([(.84, .8), (.32, 1.6), (-1.4, 1.84), (-1.45, .8)], -.02, .0, G_CYAN, .004, skirt=0)
        for k, (q, z) in enumerate((([(1.62, .78), (1.1, 1.5), (.55, 1.7), (.28, 1.62), (.5, .8)], .3),
                                    ([(.36, .8), (.12, 1.72), (-.1, 2.06), (-.5, 2.12), (-.4, .8)], .24),
                                    ([(-.54, .8), (-.64, 2.14), (-1.06, 2.2), (-1.66, 1.9), (-1.34, .8)], .18))):
            m.plate(q, z - .2, z, P, .07)
            c = np.mean(q, axis=0); m.plate([tuple(c + (np.array(v) - c) * .5) for v in q], z, z + .045, GOLD if k != 1 else PAINT2, .025)
        m.nozzle(-1.5, 1.2, .02, .3, .6, GOLD, G_CYAN); m.nozzle(-1.62, .34, .04, .3, .56, GOLD, G_CYAN)
        m.bar((1.5, .9, .32), (2.0, .62, .32), .09, .1, GOLD, .03)
        # aft crown tines
        m.plate([(-1.55, .7), (-2.45, .98), (-2.5, .86), (-1.7, .5)], .1, .3, P, .05)
        m.plate([(-1.66, .06), (-2.2, .06), (-2.3, .16), (-1.7, .3)], .16, .34, P, .05)
        m.headlamp(1.42, .64, .3, .1, .24, G_LAMP, GOLD)
    cabin(m, .34, 0, .23, .74, .7, .54, DARK, P, g=G_WARM, rake=.34)
    m.plate([(.42, 0), (.02, .16), (-.12, 0), (.02, -.16)], .83, .9, GOLD, .03)
    # open reactor with a gold halo standing over it
    m.lathe([(.46, .22), (.46, .42), (.4, .5), (.3, .5), (.28, .36), (.001, .48)], GOLD, n=20, at=(-.8, 0, 0), axis='z', mats=[DARK, GOLD, GOLD, G_CYAN, G_CYAN])
    m.ring(-.8, 0, .62, .56, .68, .08, GOLD, n=24, bevel=.02)
    for i in range(4):
        a = TAU * (i + .5) / 4; m.bar((-.8 + .4 * math.cos(a), .4 * math.sin(a), .5), (-.8 + .62 * math.cos(a), .62 * math.sin(a), .66), .07, .06, GOLD, .015, skirt=0)
    m.drum(1.12, 0, .52, .18, .6, turns=5, m=GOLD, cab=LIGHT)
    m.anchor('winch', 2.3, 0, .16); m.anchor('lamp', 1.7, .64, .3)
    for i, (x, y) in enumerate(((-2.12, 1.2), (-2.12, -1.2), (-2.2, .34), (-2.2, -.34))): m.anchor(f'eng{i}', x, y, .03)
    m.anchor('gun0', .84, 1.14, .36); m.anchor('gun1', .84, -1.14, .36); m.anchor('gun2', -.22, 1.44, .32); m.anchor('gun3', -.22, -1.44, .32)
    m.anchor('rcsL', .4, 1.8, .0); m.anchor('rcsR', .4, -1.8, .0)


# ================================================================ WEAPONS ======================================
@mesh('w_rivet', sub=0)
def w_rivet(m):   # pneumatic nail gun: fat body, side magazine, stub nose
    m.disc(0, 0, 0, .15, .08, DARK, 10)
    m.cbox(-.02, 0, .08, .5, .3, .24, YELLOW, .06, .04)
    m.box(-.3, 0, .1, .14, .22, .18, DARK, .03)
    m.disc(-.02, .2, .1, .17, .2, STEEL, 12, .03); m.disc(-.02, .2, .3, .08, .03, RED, 8, .01)
    with m.at(.2, 0, .2):
        m.lathe([(.1, 0), (.1, .14), (.06, .18), (.06, .34), (.085, .34), (.085, .42), (.045, .42), (.04, .34), (.001, .34)], STEEL, 10, mats=[DARK, DARK, STEEL, LIGHT, LIGHT, LIGHT, BLACK, BLACK])
    m.cable((-.3, .05, .24), (-.1, -.2, .12), .025, RUBBER, .05, .1)
    m.hazard(.0, -.04, .326, .3, .1, 3)
    m.anchor('muzzle0', .62, 0, .2)


@mesh('w_auto', sub=0)
def w_auto(m):    # twin long barrels, big ammo box
    m.disc(0, 0, 0, .16, .08, DARK, 10)
    m.cbox(-.06, 0, .08, .56, .34, .22, PAINT2, .06, .04)
    m.box(-.1, .27, .06, .34, .22, .24, GREEN, .03); m.box(-.1, .27, .3, .34, .05, .02, YELLOW, .008, skirt=0)
    m.box(-.38, 0, .1, .12, .24, .16, DARK, .03)
    for y in (-.085, .085):
        with m.at(.18, y, .2):
            m.lathe([(.07, 0), (.07, .2), (.04, .22), (.04, .66), (.065, .66), (.065, .84), (.03, .84), (.001, .78)], STEEL, 8, mats=[DARK, DARK, STEEL, LIGHT, LIGHT, LIGHT, BLACK])
    m.box(.5, 0, .15, .07, .3, .1, DARK, .02)
    m.vent(-.06, 0, .3, .3, .2, 3)
    m.anchor('muzzle0', 1.02, 0, .2)


@mesh('w_scatter', sub=0)
def w_scatter(m):  # five fanned pipes in a trumpet
    m.disc(0, 0, 0, .16, .08, DARK, 10)
    m.plate([(-.3, -.14), (.05, -.2), (.3, -.3), (.3, .3), (.05, .2), (-.3, .14)], .08, .28, ORANGE, .05)
    for i in range(5):
        a = (i - 2) * .2
        with m.at(.16, (i - 2) * .075, .19, rz=a):
            m.lathe([(.055, 0), (.06, .34), (.085, .46), (.085, .5), (.055, .5), (.045, .4), (.001, .4)], STEEL, 8, mats=[STEEL, STEEL, LIGHT, LIGHT, BLACK, BLACK])
    m.plate(arc(-.2, 0, .5, .58, -.62, .62, 6), .22, .3, DARK, .02)
    m.drum(-.24, 0, .26, .13, .4, turns=3, cab=RED, m=DARK, n=10)
    m.anchor('muzzle0', .72, 0, .19)


@mesh('w_rail', sub=0)
def w_rail(m):    # two long rails with a hot gap
    m.disc(0, 0, 0, .17, .08, DARK, 10)
    m.cbox(-.24, 0, .06, .56, .4, .26, PAINT2, .08, .04)
    m.box(-.3, 0, .32, .34, .16, .05, G_BLUE, .01); m.box(-.3, 0, .32, .06, .3, .08, DARK, .015, skirt=0)
    for y in (-.12, .12):
        m.plate([(0, y - .055), (1.2, y - .045), (1.3, y - .02), (1.3, y + .02), (1.2, y + .045), (0, y + .055)], .1, .27, LIGHT, .025)
    m.box(.6, 0, .13, 1.12, .1, .05, G_BLUE, .01, skirt=0)
    for x in (.2, .52, .84): m.cbox(x, 0, .09, .09, .42, .22, DARK, .04, .025)
    m.cable((-.45, .16, .2), (.2, .2, .2), .03, COPPER, .04, .07); m.cable((-.45, -.16, .2), (.2, -.2, .2), .03, COPPER, .04, -.07)
    m.anchor('muzzle0', 1.32, 0, .18)


@mesh('w_arc', sub=0)
def w_arc(m):     # stacked insulators, two horns, violet ball
    m.disc(0, 0, 0, .16, .08, DARK, 10)
    m.cbox(-.18, 0, .06, .4, .38, .24, DARK, .1, .04); m.disc(-.2, 0, .3, .12, .05, COPPER, 10, .02)
    with m.at(0, 0, .2):
        pr = [(.09, 0)]
        for i in range(4):
            r = .2 - i * .025; x = .06 + i * .14
            pr += [(.09, x), (r, x), (r, x + .06), (.09, x + .06)]
        pr += [(.06, .62), (.001, .62)]
        m.lathe(pr, COPPER, 12, mats=[DARK] + [x for i in range(4) for x in (PORCELAIN, PORCELAIN, PORCELAIN, COPPER)] + [COPPER][:0] + [COPPER])
        m.lathe([(.001, .6), (.09, .64), (.11, .72), (.09, .8), (.001, .84)], G_VIOLET, 10, wear=0, split=80)
    for s in (-1, 1):
        m.tube([(.0, s * .18, .2), (.3, s * .3, .2), (.62, s * .28, .2), (.86, s * .12, .2)], .035, BRASS, 6, rs=[.05, .045, .035, .015])
    m.anchor('muzzle0', .9, 0, .2)


@mesh('w_cutter', sub=0)
def w_cutter(m):  # plasma torch: tank, angled jaw, white-hot slit
    m.disc(0, 0, 0, .16, .08, DARK, 10)
    m.cbox(.0, 0, .08, .5, .28, .2, RED, .05, .04)
    for y in (-.22, .22):
        m.lathe([(.001, -.42), (.07, -.4), (.1, -.34), (.1, .1), (.07, .16), (.001, .18)], (YELLOW if y > 0 else STEEL), 10, at=(0, y, .18), split=50)
    m.plate([(.22, -.12), (.5, -.2), (.86, -.1), (.86, -.05), (.3, -.04)], .1, .3, STEEL, .03)
    m.plate([(.22, .12), (.5, .2), (.86, .1), (.86, .05), (.3, .04)], .1, .3, STEEL, .03)
    m.box(.58, 0, .15, .6, .07, .08, G_ENGW, .01, skirt=0)
    m.box(-.02, 0, .28, .12, .5, .05, DARK, .02)
    m.anchor('muzzle0', .9, 0, .2)


@mesh('w_flak', sub=0)
def w_flak(m):    # one fat barrel, revolver drum
    m.disc(0, 0, 0, .18, .08, DARK, 10)
    m.box(-.28, 0, .08, .2, .4, .28, PAINT2, .04)
    with m.at(0, 0, .25):
        m.lathe([(.001, -.2), (.25, -.18), (.25, .14), (.2, .18), (.13, .18), (.13, .42), (.19, .44), (.19, .74), (.14, .74), (.12, .55), (.001, .55)], STEEL, 12,
                mats=[DARK, YELLOW, DARK, DARK, STEEL, LIGHT, LIGHT, LIGHT, BLACK, BLACK])
        for i in range(6):
            a = TAU * (i + .5) / 6
            m.lathe([(.075, -.16), (.075, .12), (.04, .15), (.001, .15)], BRASS, 6, at=(0, .2 * math.cos(a), .2 * math.sin(a)))
    m.anchor('muzzle0', .78, 0, .25)


@mesh('w_seeker', sub=0)
def w_seeker(m):  # open crate of six missiles
    m.disc(0, 0, 0, .18, .08, DARK, 10)
    m.cbox(-.05, 0, .08, .78, .62, .1, DARK, .06, .03)
    for y in (-.31, .31): m.box(-.05, y, .1, .8, .07, .24, PAINT2, .025)
    m.box(-.4, 0, .1, .1, .6, .26, PAINT2, .03); m.box(-.02, 0, .28, .12, .6, .08, DARK, .025, skirt=0)
    for y in (-.18, 0, .18):
        with m.at(-.05, y, .24):
            m.lathe([(.07, -.3), (.075, .32), (.05, .43), (.001, .5)], PORCELAIN, 8, mats=[PORCELAIN, RED, RED], split=50)
    m.hazard(-.41, 0, .368, .5, .07, 5, rot=math.pi / 2)
    m.anchor('muzzle0', .5, 0, .24)


# ================================================================ BOLT-ONS =====================================
@mesh('p_radiator', sub=0)
def p_radiator(m):
    m.box(0, 0, 0, .8, .7, .06, DARK, .02)
    for i in range(7):
        x = -.33 + i * .11; m.box(x, 0, .06, .045, .62, .2, COPPER, .015, skirt=0)
        if i < 6: m.flat(rect(x + .055, 0, .05, .56), .075, G_ENGW)
    for y in (-.35, .35): m.tube([(-.42, y, .12), (.42, y, .12)], .05, STEEL, 6)


@mesh('p_armor', sub=.5, chips=12)
def p_armor(m):
    m.plate([(.5, -.25), (.6, 0), (.5, .25), (.2, .45), (-.45, .45), (-.55, .3), (-.55, -.3), (-.45, -.45), (.2, -.45)], 0, .14, PAINT, .05)
    m.plate([(.36, -.16), (.42, 0), (.36, .16), (.1, .28), (-.3, .28), (-.3, -.28), (.1, -.28)], .14, .2, PAINT2, .035)
    m.rivets([(.42, .3), (.42, -.3), (-.4, .37), (-.4, -.37), (0, .37), (0, -.37)], .14, .04); m.hazard(-.42, 0, .15, .5, .1, 4, rot=math.pi / 2)


@mesh('p_thruster', sub=0)
def p_thruster(m):
    m.cbox(.18, 0, 0, .5, .44, .3, PAINT2, .08, .04); m.vent(.2, 0, .3, .3, .28, 3, g=G_ENG)
    m.nozzle(-.02, 0, .16, .24, .5, DARK, G_ENG, 12); m.anchor('eng0', -.54, 0, .16)


@mesh('p_winch', sub=0)
def p_winch(m):
    m.box(0, 0, 0, .56, .8, .08, DARK, .03); m.drum(-.02, 0, .27, .22, .56, turns=5, n=12)
    for y in (-.34, .34): m.box(0, y, .08, .3, .09, .3, STEEL, .025)
    m.box(-.02, .42, .12, .2, .12, .2, RED, .03); m.anchor('winch', .28, 0, .2)


@mesh('p_reactor', sub=0)
def p_reactor(m):
    m.disc(0, 0, 0, .42, .1, DARK, 12, .03)
    m.lathe([(.32, .1), (.32, .34), (.26, .4), (.18, .4), (.16, .28), (.001, .36)], STEEL, 14, axis='z', mats=[STEEL, LIGHT, LIGHT, G_CYAN, G_CYAN])
    for i in range(3):
        a = TAU * i / 3 + .5; m.box(.32 * math.cos(a), .32 * math.sin(a), .06, .2, .16, .3, YELLOW, .03, rot=a)


@mesh('p_dish', sub=0)
def p_dish(m):
    m.disc(0, 0, 0, .16, .1, DARK, 10); m.tube([(0, 0, .1), (0, 0, .22)], .06, STEEL, 6)
    with m.at(0, 0, .22, ry=.35):
        m.lathe([(.001, -.02), (.2, .0), (.44, .14), (.46, .17), (.42, .17), (.2, .05), (.001, .03)], PORCELAIN, 16, axis='z', mats=[STEEL, STEEL, RED, RED, PORCELAIN, PORCELAIN], split=45)
        m.tube([(0, 0, .04), (0, 0, .3)], .025, STEEL, 5); m.lathe([(.001, .26), (.05, .3), (.001, .35)], G_RED, 6, axis='z', wear=0)
        for i in range(3):
            a = TAU * i / 3; m.tube([(.4 * math.cos(a), .4 * math.sin(a), .15), (0, 0, .3)], .014, STEEL, 4, caps=False)


# ================================================================ SMALL ACTORS =================================
@mesh('hook', sub=0, full=True)
def hook(m):      # three-tine grapnel, tines forward
    m.lathe([(.001, -.3), (.07, -.3), (.07, -.2), (.11, -.18), (.11, .02), (.07, .1), (.001, .1)], YELLOW, 10, mats=[STEEL, STEEL, DARK, YELLOW, YELLOW, STEEL])
    for i in range(3):
        with m.at(0, 0, 0, rx=TAU * i / 3 + math.pi / 2):
            m.tube([(-.02, .06, 0), (.08, .22, 0), (.24, .3, 0), (.38, .2, 0), (.4, .1, 0)], .05, STEEL, 6, rs=[.055, .055, .05, .04, .012], wear=.8)
    m.lathe([(.05, -.4), (.05, -.3)], STEEL, 8); m.anchor('cable', -.4, 0, 0)


@mesh('pod', sub=.35, full=True)
def pod(m):
    m.lathe([(.001, -.5), (.2, -.5), (.3, -.42), (.36, -.3), (.36, .16), (.3, .34), (.17, .47), (.001, .5)], ORANGE, 16, split=50,
            mats=[DARK, DARK, PORCELAIN, ORANGE, ORANGE, PORCELAIN, PORCELAIN], at=(0, 0, 0))
    m.lathe([(.37, -.1), (.4, -.08), (.4, .0), (.37, .02)], DARK, 16)
    with m.at(.14, 0, .27): m.disc(0, 0, 0, .16, .08, STEEL, 12, .02, bottom=False); m.disc(0, 0, .06, .115, .045, G_WARM, 10, .02, skirt=0, bottom=False)
    for s in (-1, 1): m.tube([(-.36, s * .36, .05), (-.36, s * .42, .05), (.0, s * .44, .05), (.05, s * .36, .05)], .03, STEEL, 5)
    m.lamp(-.3, 0, .34, .05, G_RED); m.anchor('cable', -.5, 0, 0)


@mesh('bollard', sub=0, full=True)
def bollard(m):   # mushroom mooring post on a hex foot
    m.plate(ngon(0, 0, .45, 6), -.2, -.05, DARK, .04); m.rivets([(.33 * math.cos(TAU * i / 6), .33 * math.sin(TAU * i / 6)) for i in range(6)], -.05, .05)
    m.lathe([(.16, -.05), (.14, .2), (.27, .26), (.29, .34), (.22, .42), (.12, .44), (.001, .44)], YELLOW, 14, axis='z', mats=[DARK, YELLOW, YELLOW, YELLOW, BLACK, BLACK])
    m.lathe([(.1, .44), (.07, .5), (.001, .52)], G_CYAN, 10, axis='z', wear=0)
    for i in range(3):
        a = TAU * i / 3; m.box(.4 * math.cos(a), .4 * math.sin(a), -.12, .14, .12, .12, YELLOW, .025, rot=a)
    m.anchor('cable', 0, 0, .3)


@mesh('recorder', sub=.25, full=True)
def recorder(m):
    OR = mat('ff5a0a', 0, .45, wearc='ffd0a8', wear=.6, grime=.6)
    m.cbox(0, 0, -.17, .6, .42, .3, OR, .06, .045)
    m.hazard(-.17, 0, .136, .36, .09, 4, a=PORCELAIN, rot=math.pi / 2); m.hazard(.2, 0, .136, .36, .06, 4, a=PORCELAIN, rot=math.pi / 2)
    m.tube([(-.2, .0, .13), (-.18, .0, .24), (.12, .0, .24), (.14, .0, .13)], .032, BLACK, 6)
    m.box(-.03, .14, .13, .16, .07, .02, BLACK, .006, skirt=0); m.lathe([(.05, .13), (.045, .17), (.001, .19)], G_AMBER, 8, at=(.04, -.13, 0), axis='z', wear=0)
    for x in (-.3, .3):
        for y in (-.2, .2): m.box(x * .95, y * .95, -.19, .1, .1, .34, STEEL, .025)
    m.tube([(.2, .15, .12), (.42, .17, .16)], .012, STEEL, 4); m.anchor('cable', 0, 0, .24)


@mesh('drone', sub=0, full=True)
def drone(m):
    m.plate(ngon(0, 0, .17, 8, .39), -.08, .12, PAINT, .04); m.lathe([(.08, .12), (.06, .16), (.001, .18)], GT, 8, at=(.05, 0, 0), axis='z', wear=0)
    for i in range(4):
        a = TAU * (i + .5) / 4; c, s = math.cos(a), math.sin(a)
        m.bar((.12 * c, .12 * s, .0), (.24 * c, .24 * s, .0), .05, .06, DARK, .012); m.ring(.25 * c, .25 * s, -.03, .045, .085, .08, STEEL, n=8, bevel=.012)
        m.flat(ngon(.25 * c, .25 * s, .05, 8), .0, G_CYAN)
    m.box(.2, 0, -.03, .16, .07, .07, YELLOW, .015)


@mesh('pan', sub=.3, full=True)
def pan(m):       # Hob's good pan, with somebody's breakfast still welded to it
    IRON = mat('2c2b30', .35, .62, wear=.5); SEASON = mat('17161a', .2, .4, wear=.15); EGG = mat('e9e2d2', 0, .42, wear=0); YOLK = mat('e8900f', 0, .25, wear=0)
    m.lathe([(.001, -.12), (.74, -.12), (.8, -.08), (1.0, .16), (1.0, .2), (.93, .2), (.75, -.01), (.7, -.04), (.001, -.04)], IRON, 30, axis='z', mats=[IRON, IRON, IRON, STEEL, STEEL, SEASON, SEASON, SEASON, SEASON], split=40)
    m.plate([(.9, -.13), (1.25, -.1), (2.0, -.15), (2.2, -.1), (2.25, 0), (2.2, .1), (2.0, .15), (1.25, .1), (.9, .13)], .02, .15, IRON, .04)
    m.disc(2.05, 0, .13, .07, .05, G_ENG if False else SEASON, 10)
    m.plate([(-.98, -.16), (-1.17, -.12), (-1.17, .12), (-.98, .16)], .06, .16, IRON, .03)
    m.plate([(.42, -.1), (.46, .14), (.2, .36), (-.06, .3), (-.3, .44), (-.52, .2), (-.4, -.06), (-.5, -.34), (-.16, -.42), (.1, -.32), (.3, -.36)], -.05, .025, EGG, .03)
    m.lathe([(.2, .0), (.19, .06), (.12, .11), (.001, .13)], YOLK, 14, axis='z', at=(-.05, 0, 0))
