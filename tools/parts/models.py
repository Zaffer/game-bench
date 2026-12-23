"""One small model for every part you can buy. 1 cell = 1 unit, +X is the nose. Only ever seen as pictures (see render.py)."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ships')); sys.dont_write_bytecode = True
from kit import *
import m_player as P
PARTS = {}
def part(id):
    def d(fn): PARTS[id] = fn; return fn
    return d
def ball(m, x, y, z, r, mt, n=16, k=8, sq=1): m.lathe([(max(.001, r * math.sin(math.pi * i / k)), -r * sq * math.cos(math.pi * i / k)) for i in range(k + 1)], mt, n, at=(x, y, z), axis='z', split=80, wear=.3)
def base(m, w=.86, h=.86, c=.12): m.cbox(0, 0, 0, w, h, .08, DARK, c, .03)
def bolts(m, w, h, z=.08):
    for x in (-w, w):
        for y in (-h, h): m.disc(x, y, z, .045, .03, LIGHT, 6, .012)
for a, b in dict(g_rivet='w_rivet', g_auto='w_auto', g_scatter='w_scatter', g_arc='w_arc', g_flak='w_flak', g_cutter='w_cutter', g_seeker='w_seeker', g_rail='w_rail', h_plate='p_armor', d_jet='p_thruster').items(): PARTS[a] = getattr(P, b)

@part('r_pile')
def _(m):  # a pot-bellied stove that happens to be nuclear
    base(m); bolts(m, .34, .34)
    m.lathe([(.36, .08), (.4, .2), (.4, .38), (.33, .5), (.24, .54), (.22, .46), (.001, .46)], STEEL, 18, axis='z', mats=[DARK, YELLOW, YELLOW, STEEL, LIGHT, G_ENGW, G_ENGW])
    for i in range(6):
        a = TAU * i / 6; m.bar((.21 * math.cos(a), .21 * math.sin(a), .52), (.03 * math.cos(a), .03 * math.sin(a), .54), .05, .05, DARK, .01, skirt=0)
    m.tube([(-.34, .2, .3), (-.42, .34, .3), (-.3, .42, .3)], .05, COPPER, 8); m.disc(.0, 0, .52, .07, .06, RED, 10)
@part('r_twin')
def _(m):
    base(m, 1.84, .86); bolts(m, .84, .34)
    for x in (-.45, .45):
        m.lathe([(.34, .08), (.36, .34), (.3, .46), (.22, .46), (.2, .38), (.001, .42)], STEEL, 18, at=(x, 0, 0), axis='z', mats=[YELLOW, YELLOW, LIGHT, LIGHT, G_CYAN, G_CYAN])
        for i in range(3):
            a = TAU * i / 3 + .5; m.box(x + .34 * math.cos(a), .34 * math.sin(a), .06, .16, .13, .36, DARK, .03, rot=a)
    for y in (-.22, 0, .22): m.tube([(-.2, y, .4), (0, y, .5), (.2, y, .4)], .045, COPPER, 8)
@part('r_star')
def _(m):  # do not tap on the glass
    base(m, 1.84, 1.84, .4); m.ring(0, 0, .08, .62, .86, .16, YELLOW, 28, segs=8, gap=.06); m.ring(0, 0, .08, .5, .6, .3, STEEL, 28)
    ball(m, 0, 0, .42, .46, G_GOLD, 24, 12)
    for i in range(4):
        a = TAU * i / 4 + .4; c, s = math.cos(a), math.sin(a); m.tube([(.7 * c, .7 * s, .2), (.62 * c, .62 * s, .62), (.3 * c, .3 * s, .92), (0, 0, .97)], .05, DARK, 8)
    m.disc(0, 0, .93, .14, .1, BRASS, 12)
    for i in range(4):
        a = TAU * i / 4 + .4 + TAU / 8; m.cbox(.72 * math.cos(a), .72 * math.sin(a), .1, .26, .2, .34, DARK, .05, .03, rot=a); m.disc(.72 * math.cos(a), .72 * math.sin(a), .44, .06, .04, G_CYAN, 8)
@part('c_fin')
def _(m):
    base(m); m.tube([(-.36, -.3, .16), (.36, -.3, .16)], .06, COPPER, 8); m.tube([(-.36, .3, .16), (.36, .3, .16)], .06, COPPER, 8)
    for i in range(7): m.box(-.33 + i * .11, 0, .08, .045, .78, .34, LIGHT if i % 2 else TEAL, .012, skirt=0)
@part('c_wing')
def _(m):
    base(m, .8, 2.84)
    for y in (-.28, .28): pass
    m.box(-.3, 0, .08, .14, 2.7, .24, STEEL, .04)
    for i in range(17): m.box(.08, -1.28 + i * .16, .08, .62, .05, .34 + .05 * math.sin(i * .37), TEAL if i % 4 else LIGHT, .012, skirt=0)
    m.tube([(.32, -1.36, .2), (.32, 1.36, .2)], .06, COPPER, 8); m.hazard(-.3, 0, .325, .1, 2.2, 14)
@part('c_pipe')
def _(m):
    base(m, .7, .7); m.tube([(-.46, 0, .24), (-.2, 0, .24), (-.05, .06, .24), (.05, .2, .24), (.05, .46, .24)], .15, COPPER, 14); m.tube([(.46, -.16, .2), (.1, -.24, .2), (-.12, -.46, .2)], .09, TEAL, 12)
    with m.at(-.4, 0, .24): m.lathe([(.2, -.05), (.2, .05)], LIGHT, 12)
    with m.at(.05, .4, .24, rz=math.pi / 2): m.lathe([(.2, -.05), (.2, .05)], LIGHT, 12)
    m.disc(.02, .1, .38, .1, .05, RED, 8)
@part('c_sink')
def _(m):
    base(m); m.cbox(0, 0, .08, .76, .76, .12, STEEL, .06, .03)
    for i in range(4):
        for j in range(4): m.box(-.27 + i * .18, -.27 + j * .18, .2, .1, .1, .32, COPPER if (i + j) % 2 else LIGHT, .02, skirt=0)
@part('c_cryo')
def _(m):
    base(m, 1.84, .84); m.lathe([(.001, -.62), (.2, -.58), (.3, -.46), (.3, .3), (.2, .42), (.001, .46)], PORCELAIN, 20, at=(-.18, 0, .36), split=50, mats=[LIGHT, PORCELAIN, PORCELAIN, PORCELAIN, LIGHT, LIGHT])
    for i in range(5): m.lathe([(.32, -.03), (.35, 0), (.32, .03)], TEAL if i % 2 else G_CYAN, 20, at=(-.56 + i * .19, 0, .36))
    m.cbox(.62, 0, .08, .42, .66, .36, BLUE, .08, .04); m.vent(.62, 0, .44, .3, .44, 4, g=G_CYAN); m.tube([(.3, .2, .5), (.46, .3, .56), (.6, .28, .46)], .05, COPPER, 8); m.tube([(.3, -.2, .5), (.46, -.3, .56), (.6, -.28, .46)], .05, COPPER, 8)
@part('h_belt')
def _(m):
    for i, x in enumerate((-.92, 0, .92)):
        m.plate([(x + .5, -.3), (x + .58, 0), (x + .5, .3), (x + .36, .44), (x - .36, .44), (x - .44, .3), (x - .36, 0), (x - .44, -.3), (x - .36, -.44), (x + .36, -.44)], .0 + .05 * (2 - i), .2 + .05 * (2 - i), PAINT, .05)
        m.cbox(x + .04, 0, .2 + .05 * (2 - i), .5, .44, .07, PAINT2, .08, .03); m.rivets([(x + .34, .32), (x + .34, -.32), (x - .28, .34), (x - .28, -.34)], .2 + .05 * (2 - i), .045)
    m.hazard(0, 0, .325, .4, .16, 5)
@part('h_mender')
def _(m):  # a box of small helpful things
    base(m); m.cbox(-.1, 0, .08, .6, .72, .22, GREEN, .08, .04); m.box(-.1, 0, .3, .5, .6, .02, BLACK, .01)
    for x, y, a in ((-.24, -.17, .3), (.02, -.15, 2.), (-.22, .14, 4.), (.05, .17, 1.), (.36, -.24, .8), (.35, .2, 2.6)):
        ball(m, x, y, .38, .1, PORCELAIN, 10, 6, .7); m.disc(x + .05 * math.cos(a), y + .05 * math.sin(a), .43, .035, .03, G_GREEN, 8, .01)
        for k in range(4): b = a + TAU * k / 4 + .6; m.tube([(x + .08 * math.cos(b), y + .08 * math.sin(b), .38), (x + .16 * math.cos(b), y + .16 * math.sin(b), .4), (x + .18 * math.cos(b), y + .18 * math.sin(b), .32)], .014, STEEL, 4)
@part('h_second')
def _(m):  # a lifebelt, and the winch to use it with
    base(m, 1.84, .84); n = 24
    for i in range(8): m.ring(-.44, 0, .1, .2, .38, .18, ORANGE if i % 2 else PORCELAIN, 6, a0=TAU * i / 8, a1=TAU * (i + 1) / 8, bevel=.05)
    m.drum(.46, 0, .34, .26, .56, turns=6, cab=PORCELAIN, m=RED)
    for y in (-.34, .34): m.box(.46, y, .08, .3, .08, .36, DARK, .025)
    m.cable((.2, .0, .4), (-.24, .2, .28), .03, PORCELAIN, .05, .1)
@part('d_torch')
def _(m):
    m.cbox(.35, 0, 0, .96, .74, .4, PAINT2, .14, .05); m.vent(.5, 0, .4, .44, .4, 5, g=G_ENGW)
    for y in (-.32, .32): m.lathe([(.001, -.3), (.1, -.24), (.1, .4), (.001, .46)], YELLOW, 12, at=(.1, y, .38), split=50)
    m.nozzle(-.1, 0, .26, .36, .78, STEEL, G_ENG, 18); m.lathe([(.4, -.3), (.42, -.2), (.4, -.1)], COPPER, 18, at=(-.3, 0, .26))
@part('d_gyro')
def _(m):
    base(m); m.disc(0, 0, .08, .36, .06, STEEL, 20); ball(m, 0, 0, .36, .2, BRASS, 16)
    for rx, ry, r, mt in ((0, 0, .4, LIGHT), (1.0, .3, .34, YELLOW), (-.5, .9, .28, RED)):
        with m.at(0, 0, .36, rx=rx, ry=ry): m.lathe([(r - .035, -.03), (r + .03, -.03), (r + .03, .03), (r - .035, .03), (r - .035, -.03)], mt, 26, axis='z')
@part('t_drum')
def _(m):
    base(m); m.drum(0, 0, .36, .34, .74, turns=8, cab=STEEL, m=YELLOW, n=18); m.cable((.26, .1, .3), (.44, .0, .12), .035, STEEL, .03, .05); m.lathe([(.001, -.45), (.08, -.45), (.08, .45), (.001, .45)], DARK, 10, at=(0, 0, .36), axis='y')
@part('t_winch')
def _(m):
    base(m, 1.84, .86); m.drum(.3, 0, .38, .33, .62, turns=6, cab=STEEL, m=RED, n=18)
    for y in (-.37, .37): m.cbox(.3, y, .08, .5, .08, .44, DARK, .1, .02)
    m.cbox(-.5, 0, .08, .62, .6, .36, PAINT, .1, .05); m.vent(-.5, 0, .44, .36, .4, 4); m.tube([(-.2, .2, .3), (.1, .2, .38)], .07, LIGHT, 8); m.hazard(.78, 0, .09, .08, .7, 5); m.cable((.58, 0, .3), (.9, 0, .1), .04, STEEL, .02)
@part('t_fly')
def _(m):
    base(m, .8, .8, .2); m.ring(0, 0, .12, .28, .42, .2, STEEL, 28, bevel=.04); m.ring(0, 0, .32, .33, .37, .02, YELLOW, 28)
    for i in range(5):
        a = TAU * i / 5; m.bar((.05 * math.cos(a), .05 * math.sin(a), .16), (.3 * math.cos(a), .3 * math.sin(a), .16), .08, .1, PAINT, .02)
    m.disc(0, 0, .1, .11, .3, BRASS, 14); m.disc(0, 0, .4, .05, .06, DARK, 8)
@part('t_live')
def _(m):
    base(m); m.drum(0, 0, .3, .24, .5, turns=5, cab=COPPER, m=VIOLET, n=16)
    for x, y in ((-.33, -.33), (.33, .33), (.33, -.33), (-.33, .33)):
        m.lathe([(.09, .08), (.09, .14), (.05, .16), (.09, .2), (.05, .24), (.09, .28), (.04, .32), (.001, .34)], PORCELAIN, 10, at=(x, y, 0), axis='z'); ball(m, x, y, .4, .07, G_VIOLET, 8, 6)
    m.tube([(-.33, -.33, .4), (-.1, -.12, .56), (.1, .16, .5), (.33, .33, .4)], .02, G_VIOLET, 5)
@part('t_spike')
def _(m):
    m.cbox(-.18, 0, 0, .42, .86, .28, PAINT2, .08, .05); m.hazard(-.18, 0, .285, .3, .7, 5)
    for y, L in ((-.32, .4), (-.11, .52), (.11, .52), (.32, .4)): m.lathe([(.1, 0), (.09, .08), (.001, L)], LIGHT, 10, at=(.02, y, .15), mats=[DARK, LIGHT, LIGHT])
@part('t_bellows')
def _(m):
    base(m, .84, .84); pr = [(.001, -.3)]
    for i in range(6): pr += [(.2, -.3 + i * .1), (.32, -.25 + i * .1)]
    pr += [(.2, .3), (.001, .3)]; m.lathe(pr, RED, 16, at=(0, 0, .36), split=20)
    m.cbox(-.36, 0, .08, .1, .7, .56, BRASS, .1, .03); m.cbox(.34, 0, .08, .1, .7, .56, BRASS, .1, .03); m.lathe([(.12, 0), (.07, .1), (.001, .1)], DARK, 12, at=(.38, 0, .36))
@part('t_shroud')
def _(m):  # folded black petals
    base(m, .8, .8, .24)
    for i in range(8):
        a = TAU * i / 8
        with m.at(0, 0, .1 + .02 * (i % 2), rz=a): m.plate([(.06, -.05), (.3, -.17), (.43, 0), (.3, .17), (.06, .05)], 0, .12, CHAR if i % 2 else BLACK, .03)
    ball(m, 0, 0, .22, .13, BLACK, 14); m.ring(0, 0, .3, .05, .08, .04, G_VIOLET, 12, bevel=.01)
@part('t_siphon')
def _(m):
    base(m); m.lathe([(.38, .5), (.4, .54), (.34, .52), (.12, .26), (.12, .1), (.001, .1)], COPPER, 18, at=(-.06, 0, 0), axis='z', mats=[BRASS, BRASS, COPPER, COPPER, DARK, DARK]); m.disc(-.06, 0, .28, .14, .06, G_GREEN, 14, .02)
    m.tube([(.0, -.2, .2), (.2, -.36, .2), (.36, -.2, .2), (.36, .1, .2)], .05, STEEL, 8); m.lathe([(.001, .08), (.09, .1), (.09, .34), (.04, .4), (.001, .4)], G_GREEN, 10, at=(.36, .2, 0), axis='z', mats=[DARK, DARK, G_GREEN, BRASS, BRASS])
def gunbit(m, y=0, r=.13, L=.86, mt=STEEL): m.lathe([(.001, -L / 2), (r, -L / 2), (r, L / 2), (r * .55, L / 2), (r * .5, L / 2 - .1), (.001, L / 2 - .1)], mt, 14, at=(0, y, .28), mats=[mt, mt, LIGHT, BLACK, BLACK, BLACK])
@part('k_split')
def _(m):
    base(m, .8, .8); m.tube([(-.44, 0, .26), (-.1, 0, .26)], .15, VIOLET, 14)
    for s in (-1, 0, 1):
        m.tube([(-.1, 0, .26), (.12, s * .16, .26), (.42, s * .31, .26)], .085, STEEL, 12)
        with m.at(.4, s * .3, .26, rz=s * .4): m.lathe([(.11, -.05), (.11, .05), (.06, .05), (.06, -.02), (.001, -.02)], LIGHT, 12, mats=[LIGHT, LIGHT, BLACK, BLACK, BLACK])
    m.lathe([(.19, -.05), (.19, .05)], BRASS, 14, at=(-.12, 0, .26))
@part('k_pierce')
def _(m):
    base(m, .8, .56); m.lathe([(.001, -.44), (.17, -.44), (.17, -.1), (.12, -.06), (.12, .1), (.001, .5)], LIGHT, 14, at=(0, 0, .3), mats=[DARK, VIOLET, VIOLET, STEEL, LIGHT, LIGHT])
    for i in range(3): m.tube([(-.04 + k * .06, .125 * (1 - max(0, k - 2) * .13) * math.cos(k * 1.1 + i * TAU / 3), .3 + .125 * (1 - max(0, k - 2) * .13) * math.sin(k * 1.1 + i * TAU / 3)) for k in range(8)], .022, BRASS, 5)
    for x in (-.3,): m.box(x, 0, .08, .1, .5, .3, DARK, .03)
def can(m, body, band, g):
    base(m, .84, .84); m.lathe([(.001, -.36), (.18, -.33), (.25, -.24), (.25, .16), (.16, .28), (.08, .3), (.08, .4), (.001, .4)], body, 18, at=(-.02, 0, .32), split=50, mats=[body, body, body, body, LIGHT, LIGHT, DARK, DARK]); m.lathe([(.262, -.1), (.262, .02)], band, 18, at=(-.02, 0, .32)); m.disc(.32, 0, .4, .09, .05, RED, 8)
@part('k_burn')
def _(m):
    can(m, ORANGE, BLACK, 0); m.lathe([(.001, 0), (.09, .06), (.06, .16), (.001, .26)], G_ENGW, 10, at=(.28, .28, .1), axis='z', split=80); m.disc(.28, .28, .08, .1, .05, DARK, 10); m.tube([(.34, 0, .32), (.42, .14, .2), (.3, .26, .12)], .03, COPPER, 6); m.hazard(-.3, 0, .52, .06, .26, 3)
@part('k_frost')
def _(m):
    can(m, BLUE, PORCELAIN, 0)
    for i in range(3): m.lathe([(.27, -.02), (.3, 0), (.27, .02)], G_CYAN, 18, at=(-.2 + i * .13, 0, .32))
@part('k_tap')
def _(m):
    base(m); m.lathe([(.3, .08), (.3, .16), (.14, .2), (.14, .5), (.001, .5)], COPPER, 16, axis='z', mats=[DARK, DARK, COPPER, COPPER, DARK])
    for i in range(6): m.lathe([(.145, -.012), (.165, 0), (.145, .012)], BRASS, 16, at=(0, 0, .24 + i * .045), axis='z')
    m.lathe([(.12, .5), (.26, .52), (.3, .59), (.26, .66), (.12, .66), (.001, .62)], LIGHT, 20, axis='z', split=80)
    for a in (.5, 2.4, 4.4): m.tube([(.28 * math.cos(a), .28 * math.sin(a), .6), (.36 * math.cos(a + .2), .36 * math.sin(a + .2), .5), (.34 * math.cos(a - .1), .34 * math.sin(a - .1), .36), (.42 * math.cos(a), .42 * math.sin(a), .12)], .018, G_VIOLET, 5)
@part('k_mag')
def _(m):
    base(m, .84, .84); m.plate(arc(-.1, 0, .16, .36, math.pi / 2, math.pi * 1.5, 12), .1, .36, RED, .04)
    for y in (-.26, .26): m.box(.03, y, .1, .26, .2, .26, RED, .04); m.box(.26, y, .1, .2, .2, .26, LIGHT, .04)
    for i in range(4): m.lathe([(.14, -.02), (.165, 0), (.14, .02)], COPPER, 12, at=(-.08 + i * .06, .26, .24)); m.lathe([(.14, -.02), (.165, 0), (.14, .02)], COPPER, 12, at=(-.08 + i * .06, -.26, .24))
    m.tube([(.36, -.18, .24), (.42, 0, .24), (.36, .18, .24)], .02, G_BLUE, 5)
@part('k_hot')
def _(m):
    base(m, .84, .84); m.cbox(-.14, 0, .08, .46, .6, .32, VIOLET, .08, .04); m.vent(-.14, 0, .4, .3, .36, 4, g=G_ENGW)
    for i in range(6): m.lathe([(.05, -.12), (.05, .04), (.02, .14), (.001, .15)], BRASS, 8, at=(.26, -.32 + i * .125, .2), mats=[BRASS, BRASS, G_ENGW, G_ENGW])
@part('k_cold')
def _(m):
    base(m, .8, .56); gunbit(m, 0, .15, .9, LIGHT)
    for x in (-.28, -.12, .04, .2): m.lathe([(.16, -.05), (.21, -.05), (.21, .05), (.16, .05)], TEAL, 16, at=(x, 0, .28), mats=[TEAL, G_CYAN, TEAL, TEAL])
@part('k_bounce')
def _(m):
    base(m, .84, .84); m.lathe([(.001, -.3), (.17, -.3), (.17, .05), (.12, .2), (.001, .34)], BRASS, 16, at=(.02, 0, .3), split=60, mats=[DARK, BRASS, BRASS, COPPER, COPPER])
    for i in range(4): m.lathe([(.17, -.035), (.23, 0), (.17, .035)], RUBBER if i % 2 else GREEN, 16, at=(-.22 + i * .09, 0, .3), split=60)
    for s in (-1, 1): m.tube([(-.34, s * .32, .16)] + [(-.28 + k * .07, s * (.32 + .06 * (-1) ** k), .16) for k in range(9)] + [(.36, s * .32, .16)], .025, LIGHT, 6)
@part('a_bollard')
def _(m):
    m.disc(0, 0, 0, .42, .1, DARK, 16, .03); m.lathe([(.26, .1), (.2, .16), (.18, .5), (.3, .56), (.3, .66), (.2, .72), (.001, .72)], YELLOW, 18, axis='z', mats=[DARK, YELLOW, YELLOW, RED, RED, RED, RED])
    for i in range(3): m.lathe([(.19, -.03), (.24, 0), (.19, .03)], STEEL, 16, at=(0, 0, .3 + i * .06), axis='z')
    for i in range(6): a = TAU * i / 6; m.disc(.34 * math.cos(a), .34 * math.sin(a), .1, .04, .03, LIGHT, 6, .01)
    m.cable((.2, .1, .36), (.42, -.2, .08), .03, STEEL, .02, .1)
@part('a_polar')
def _(m):
    base(m, .84, .84, .24); m.ring(0, 0, .1, .3, .4, .12, STEEL, 24, segs=6, gap=.1)
    m.lathe([(.26 * math.cos(a), .34 + .26 * math.sin(a)) for a in [i * math.pi / 12 for i in range(7)]], RED, 20, axis='z', split=80); m.lathe([(.001, .08), (.26, .3), (.26, .34)], BLUE, 20, axis='z', split=80); m.lathe([(.27, .31), (.3, .34), (.27, .37)], G_BLUE, 20, axis='z')
@part('a_cryo')
def _(m):
    base(m, .84, .84, .24); ball(m, 0, 0, .34, .28, PORCELAIN, 20, 10); m.lathe([(.285, .3), (.3, .34), (.285, .38)], G_CYAN, 20, axis='z')
    for i in range(6):
        a = TAU * i / 6
        with m.at(0, 0, .34, rz=a): m.lathe([(.07, .24), (.05, .3), (.001, .46)], G_CYAN if i % 2 else TEAL, 6)
    m.disc(0, 0, .58, .1, .06, DARK, 10); m.disc(0, 0, .64, .05, .03, G_CYAN, 8)
@part('a_flare')
def _(m):
    base(m, .84, .84); m.box(-.2, 0, .08, .3, .7, .24, DARK, .04)
    for y in (-.24, 0, .24):
        with m.at(-.1, y, .3, ry=-.35): m.lathe([(.001, -.2), (.1, -.2), (.1, .3), (.07, .3), (.06, .24), (.001, .24)], RED, 12, mats=[DARK, RED, LIGHT, BLACK, G_ENGW, G_ENGW])
    m.hazard(-.28, 0, .325, .1, .6, 5)
@part('a_sink')
def _(m):
    base(m, 1.84, .86); m.ring(.42, 0, .1, .26, .38, .18, STEEL, 24, segs=6, gap=.08); m.ring(.42, 0, .14, .2, .26, .08, G_VIOLET, 24); ball(m, .42, 0, .3, .18, BLACK, 20, 10)
    m.cbox(-.5, 0, .08, .64, .66, .34, DARK, .12, .05); m.vent(-.5, 0, .42, .4, .4, 4, g=G_VIOLET)
    for y in (-.24, .24): m.tube([(-.2, y, .3), (.0, y * 1.1, .4), (.2, y * .9, .28)], .05, VIOLET, 8)
@part('a_echo')
def _(m):
    base(m, .84, .84)
    for x, y, z, s, q in ((-.14, -.12, .12, .8, PORCELAIN), (.14, .14, .3, .8, PORCELAIN)):
        with m.at(x, y, z, ry=.35, rx=-.2, s=s): m.lathe([(.001, 0), (.18, .03), (.34, .14), (.36, .17), (.32, .16), (.17, .07), (.001, .05)], q, 20, axis='z', mats=[STEEL, STEEL, G_CYAN, G_CYAN, q, q, q]); m.tube([(0, 0, .05), (0, 0, .26)], .025, STEEL, 6); ball(m, 0, 0, .28, .045, G_CYAN, 8, 6)
@part('a_over')
def _(m):
    base(m); m.cbox(0, 0, .08, .7, .7, .18, YELLOW, .1, .04); m.hazard(0, .29, .27, .6, .08, 7); m.hazard(0, -.29, .27, .6, .08, 7)
    m.disc(0, 0, .26, .22, .06, DARK, 20); m.lathe([(.17, .3), (.18, .38), (.14, .44), (.001, .46)], RED, 20, axis='z', split=60); m.ring(0, 0, .3, .19, .21, .03, G_RED, 20, bevel=.005)
@part('a_mines')
def _(m):
    base(m, .84, .84)
    for x, y in ((-.2, -.2), (-.2, .22), (.2, .0)):
        m.lathe([(.18, .08), (.2, .14), (.16, .24), (.07, .28), (.001, .28)], DARK, 14, at=(x, y, 0), axis='z', mats=[YELLOW, DARK, DARK, G_RED, G_RED])
        for i in range(4): a = TAU * i / 4 + .4; m.disc(x + .19 * math.cos(a), y + .19 * math.sin(a), .08, .045, .08, LIGHT, 8, .015)
