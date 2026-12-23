from kit import *
MESHES = {}


def mesh(name, **opt):
    def d(fn):
        MESHES[name] = (fn, opt)
        return fn
    return d


def cabin(m, x, y, z, sx, sy, h, wall=BONE, roof=PAINT, g=G_WARM, rake=.18, tap=.1, c=.08, roofh=.07, posts=True):
    """wheelhouse: solid sill, glowing raked window band, overhanging roof set back so the windscreen reads from above"""
    m.plate(crect(x, y, sx + 2 * tap, sy + 2 * tap, c + .03), z, z + h * .45, wall, .03)
    zb, zt = z + h * .45, z + h
    # raked band
    lo = crect(x, y, sx + 2 * tap - .04, sy + 2 * tap - .04, c + .02); hi = crect(x - rake / 2, y, sx - rake, sy, c)
    n = len(lo); P, N, F = [], [], []
    for i in range(n):
        j = (i + 1) % n
        q = [(*lo[i], zb), (*lo[j], zb), (*hi[j], zt), (*hi[i], zt)]
        nn = np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0])); k = len(P)
        P += q; N += [nn] * 4; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    m.add(P, N, F, g)
    m.plate(crect(x - rake / 2 - .02, y, sx - rake + .02, sy + .03, c), zt - .01, zt + roofh, roof, .03, skirt=0)
    if posts:
        for yy in (-.5, -.17, .17, .5):
            a = (x + sx / 2 + tap - .03, y + yy * (sy + tap * 1.4), zb + .01); b = (x + sx / 2 - rake, y + yy * sy, zt + .015)
            m.bar(a, b, .045, .04, DARK, .01, skirt=0)
        for sgn in (-1, 1):
            for xx in (-.3, .15):
                m.bar((x + xx * sx, y + sgn * (sy / 2 + tap - .02), zb + .01), (x + xx * sx - rake * .3, y + sgn * sy / 2, zt + .015), .045, .04, DARK, .01, skirt=0)


def turret_socket(m, x, y, z, r, i, h=.1):
    m.disc(x, y, z, r * 1.18, h, DARK, n=16, bevel=.04)
    m.ring(x, y, z + h, r * .72, r, h * .7, STEEL, n=16, bevel=.02)
    m.disc(x, y, z + h, r * .5, h * .4, BLACK, n=10, bevel=.02)
    m.anchor(f'mod{i}', x, y, z + h * 1.4)


FR = DARK
GT = G_TEAM = Mat((1., 1., 1.), 0, .4, 1.0, 1.0, (1, 1, 1), 0, 0)
