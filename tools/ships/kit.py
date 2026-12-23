"""TENDERHOOK hard-surface kitbash kernel.

Everything is authored from code as stacks of bevelled plates, lathes, pipes and convex chunks. Generators emit
explicit normals and a 'wear' mask so that every bevel ring carries bright worn metal, then `finish()` subdivides,
grimes, ray-traces ambient occlusion, drops buried triangles, and welds.  Z up, +X forward, metres.
"""
import math, random
from collections import namedtuple
import numpy as np
import bmesh
from mathutils import Vector, noise as mnoise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

TAU = math.tau
Mat = namedtuple('Mat', 'rgb metal rough team emit wearc wear grime')


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mat(h, metal=0.0, rough=0.6, team=0.0, emit=0.0, wearc='c9c4b8', wear=0.6, grime=1.0):
    return Mat(hexrgb(h), metal, rough, team, emit, hexrgb(wearc), wear, grime)


# ---- palette -------------------------------------------------------------------------------------------------
PAINT = mat('eaeae4', 0.05, 0.5, 1.0, wearc='f4f2ea', wear=.55, grime=.8)        # team-tinted panel
PAINT2 = mat('b8b8b4', 0.05, 0.55, 1.0, wearc='e6e4dc', wear=.55, grime=.9)      # team, darker tone
BONE = mat('d8cfb8', 0.0, 0.55, wearc='fff6e0', wear=.5)                         # cabin cream
DARK = mat('2c3036', 0.25, 0.55, wearc='7c8086', wear=.6, grime=.6)               # structure
DECK = mat('474c52', 0.15, 0.7, wearc='8b8f94', wear=.5)                         # deck plate
STEEL = mat('7b8188', 0.45, 0.42, wearc='c8ccd0', wear=.6)                        # bare metal
LIGHT = mat('b4b9be', 0.5, 0.35, wearc='eef0f2', wear=.6, grime=.7)             # bright machined
RUBBER = mat('17181a', 0.0, 0.9, wearc='3a3b3d', wear=.4, grime=.5)
RUST = mat('7a4228', 0.3, 0.8, wearc='c08a5a', wear=.5)
COPPER = mat('b8693a', 0.45, 0.35, wearc='f0b080', wear=.6)
BRASS = mat('d2a040', 0.45, 0.32, wearc='ffe09a', wear=.6)
YELLOW = mat('f0b020', 0.0, 0.5, wearc='fff0b0', wear=.45, grime=.7)
ORANGE = mat('ee5f14', 0.0, 0.5, wearc='ffc49a', wear=.45, grime=.7)
RED = mat('c8281e', 0.0, 0.5, wearc='ff9a80', wear=.45, grime=.7)
TEAL = mat('1f8f8c', 0.0, 0.5, wearc='a0e8e0', wear=.45)
BLUE = mat('2b5fa8', 0.0, 0.5, wearc='a8c8f0', wear=.45)
GREEN = mat('4c7a3a', 0.0, 0.55, wearc='b8d8a0', wear=.45)
VIOLET = mat('6a45a8', 0.0, 0.5, wearc='d0b8f8', wear=.45)
BLACK = mat('111214', 0.3, 0.65, wearc='4a4c50', wear=.5, grime=.4)
CHAR = mat('1c1a1b', 0.25, 0.75, wearc='6a5648', wear=.55, grime=.8)
PORCELAIN = mat('e6e2d4', 0.0, 0.4, wearc='ffffff', wear=.4, grime=.6)


def glow(h, e=1.0):
    return Mat(hexrgb(h), 0, .4, 0, e, hexrgb(h), 0, 0)


G_WARM = glow('ffc877', .6)
G_LAMP = glow('fff2cc', 1.)
G_AMBER = glow('ffa21e', 1.)
G_ENG = glow('5fd0ff', 1.)
G_ENGW = glow('ff8a3a', 1.)
G_RED = glow('ff3420', 1.)
G_BLUE = glow('4aa8ff', 1.)
G_GREEN = glow('5dff9a', .9)
G_VIOLET = glow('b070ff', 1.)
G_GOLD = glow('ffd060', 1.)
G_CYAN = glow('6ff0ff', 1.)


# ---- 2D helpers ----------------------------------------------------------------------------------------------
def rect(cx, cy, sx, sy, rot=0):
    c, s = math.cos(rot), math.sin(rot)
    return [(cx + c * x - s * y, cy + s * x + c * y) for x, y in
            ((-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2))]


def crect(cx, cy, sx, sy, c, rot=0):
    """rect with chopped corners"""
    a, b = sx / 2, sy / 2
    p = [(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)]
    k, s = math.cos(rot), math.sin(rot)
    return [(cx + k * x - s * y, cy + s * x + k * y) for x, y in p]


def ngon(cx, cy, r, n, rot=0.0, ry=None):
    ry = r if ry is None else ry
    return [(cx + r * math.cos(rot + TAU * i / n), cy + ry * math.sin(rot + TAU * i / n)) for i in range(n)]


def sym(half):
    """half = [(x, y>=0)] nose->tail along the +Y side; returns full CCW outline"""
    left = [(x, y) for x, y in half]
    right = [(x, -y) for x, y in reversed(half) if y > 1e-6]
    return left + right


def arc(cx, cy, r0, r1, a0, a1, n):
    """annular sector"""
    o = [(cx + r1 * math.cos(a0 + (a1 - a0) * i / n), cy + r1 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    k = [(cx + r0 * math.cos(a0 + (a1 - a0) * i / n), cy + r0 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    return o + k[::-1]


def area(p):
    return 0.5 * sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))


def clean(p):
    o = []
    for q in p:
        if not o or (q[0] - o[-1][0]) ** 2 + (q[1] - o[-1][1]) ** 2 > 1e-8:
            o.append((float(q[0]), float(q[1])))
    if len(o) > 1 and (o[0][0] - o[-1][0]) ** 2 + (o[0][1] - o[-1][1]) ** 2 < 1e-8:
        o.pop()
    return o if area(o) > 0 else o[::-1]


def miters(p):
    """per vertex outward unit normal + miter scale"""
    p = np.asarray(p)
    e = np.roll(p, -1, 0) - p
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n1 = np.stack([e[:, 1], -e[:, 0]], 1)
    n0 = np.roll(n1, 1, 0)
    m = n0 + n1
    l = np.linalg.norm(m, axis=1, keepdims=True)
    bad = l[:, 0] < 1e-3
    m = np.where(bad[:, None], n1, m / np.maximum(l, 1e-9))
    sc = 1 / np.maximum((m * n1).sum(1), 0.45)
    return m, sc, n0, n1


def offset(p, d):
    m, sc, _, _ = miters(p)
    return np.asarray(p) + m * (sc * d)[:, None]


class Mesh:
    def __init__(self, name, sub=None, full=False, seed=None, ao_dist=None, cavity=.35, grime=1.0, chips=0, view=.3):
        self.name, self.sub, self.full = name, sub, full
        self.P, self.N, self.C, self.M, self.F = [], [], [], [], []  # C: rgb,emit  M: metal rough team wear wearRGB grime
        self.n = 0
        self.stack_xf = [np.eye(4)]
        self.anchors = {}
        self.seed = seed if seed is not None else sum(ord(c) * (i + 7) for i, c in enumerate(name)) % 9973
        self.rnd = random.Random(self.seed)
        self.ao_dist, self.cavity, self.grime = ao_dist, cavity, grime
        self.chips, self.view = chips, view     # painted-metal chip decals per m^2 budget; min elevation (sin) anything is seen from

    # ---- transforms ----
    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1.0, my=False, mx=False):
        """context: with m.at(...):"""
        def R(a, i, j):
            r = np.eye(4); c, k = math.cos(a), math.sin(a)
            r[i, i] = c; r[j, j] = c; r[i, j] = -k; r[j, i] = k
            return r
        T = np.eye(4); T[:3, 3] = (x, y, z)
        S = np.diag([s * (-1 if mx else 1), s * (-1 if my else 1), s, 1.0])
        X = T @ R(rz, 0, 1) @ R(ry, 2, 0) @ R(rx, 1, 2) @ S
        outer = self

        class C:
            def __enter__(s): outer.stack_xf.append(outer.stack_xf[-1] @ X)
            def __exit__(s, *a): outer.stack_xf.pop()
        return C()

    def both(self):
        """for s in m.both(): draws the body twice, second time mirrored across the XZ plane"""
        for my in (False, True):
            with self.at(my=my):
                yield -1 if my else 1

    def anchor(self, name, x, y, z=0):
        p = self.stack_xf[-1] @ np.array([x, y, z, 1.0])
        self.anchors[name] = [round(float(v), 3) for v in p[:3]]

    # ---- raw emit ----
    def add(self, P, N, F, m, wear=0.0, shade=1.0, mats=None, decal=0):
        P = np.asarray(P, float).reshape(-1, 3); N = np.asarray(N, float).reshape(-1, 3)
        F = np.asarray(F, int).reshape(-1, 3)
        X = self.stack_xf[-1]
        P = P @ X[:3, :3].T + X[:3, 3]
        A = X[:3, :3]
        N = N @ A.T
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        if np.linalg.det(A) < 0:
            F = F[:, ::-1]
        k = len(P)
        wear = np.broadcast_to(np.asarray(wear, float), (k,))
        shade = np.broadcast_to(np.asarray(shade, float), (k,))
        ms = mats if mats is not None else [m] * k
        C = np.array([[*q.rgb, q.emit] for q in ms])
        C[:, :3] *= shade[:, None]
        M = np.array([[q.metal, q.rough, q.team, q.wear, *q.wearc, q.grime, decal] for q in ms])
        M[:, 3] *= wear
        self.P.append(P); self.N.append(N); self.C.append(C); self.M.append(M); self.F.append(F + self.n)
        self.n += k

    # ---- generators ----
    def plate(self, poly, z0, z1, m, bevel=.04, side=None, taper=0.0, bottom=None, skirt=None, hard=None, cap=True,
              wear=1.0, top=None):
        """Bevelled extrusion.  taper: how much wider the base is than the top.  skirt: painted contact-shadow ring."""
        poly = clean(poly); n = len(poly)
        side = side or m
        size = math.sqrt(abs(area(poly)))
        if hard is None:
            hard = n <= 8 and size > 1.1 and (z1 - z0) > .25 and self.view < .45
        if skirt is None:
            skirt = min(.035, size * .06)
        if bottom is None:
            bottom = self.full
        bevel = min(bevel, (z1 - z0) * .9, size * .3)
        mi, sc, n0, n1 = miters(poly)
        p = np.asarray(poly)
        def ring(d, z):
            return np.column_stack([p + mi * (sc * d)[:, None], np.full(n, z)])
        up = np.array([0, 0, 1.0])
        out = np.column_stack([mi, np.zeros(n)])
        P, N, W, S, MM, F = [], [], [], [], [], []
        def push(q, nn, w, s, mm):
            b = sum(len(a) for a in P)
            P.append(q); N.append(nn); W.append(np.full(len(q), w)); S.append(np.full(len(q), s)); MM.extend([mm] * len(q))
            return b
        def band(a, b, na=None):
            for i in range(n):
                j = (i + 1) % n
                F.append((a + i, b + i, b + j)); F.append((a + i, b + j, a + j))
        t = push(ring(-bevel, z1), np.tile(up, (n, 1)), 0, 1, top or m)
        if cap:
            tri = tessellate_polygon([[Vector((*q[:2], 0)) for q in P[0]]])
            for a, b, c in tri:
                q = P[0]
                cr = (q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])
                F.append((t + a, t + b, t + c) if cr > 0 else (t + a, t + c, t + b))
        r1 = push(ring(0, z1 - bevel), out * .72 + up * .7, wear, 1, m)
        band(t, r1)
        sl = up * (taper / max(z1 - z0, 1e-3))
        if hard:
            a = ring(0, z1 - bevel); b = ring(taper, z0)
            for i in range(n):
                j = (i + 1) % n
                nn = np.array([*n1[i], 0]) + sl
                k = push(np.array([a[i], b[i], b[j], a[j]]), np.tile(nn, (4, 1)), 0, 1, side)
                S[-1][:] = [.85, .55, .55, .85]
                F.append((k, k + 1, k + 2)); F.append((k, k + 2, k + 3))
            low = None
        else:
            low = push(ring(taper, z0), out + sl, 0, .5 if skirt <= 0 or bottom else .3, side)
            band(r1, low)
        if skirt > 0 and not bottom:
            s1 = low if low is not None else push(ring(taper, z0 + .004), np.tile(up, (n, 1)), 0, .12, BLACK)
            s2 = push(ring(taper + skirt, z0 + .004), np.tile(up, (n, 1)), 0, .3, BLACK)
            band(s1, s2)
        if bottom:
            b0 = push(ring(taper, z0), np.tile(-up, (n, 1)), 0, .6, side)
            q = P[-1]
            for a, b, c in tessellate_polygon([[Vector((*v[:2], 0)) for v in q]]):
                cr = (q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])
                F.append((b0 + a, b0 + c, b0 + b) if cr > 0 else (b0 + a, b0 + b, b0 + c))
        self.add(np.vstack(P), np.vstack(N), F, m, np.concatenate(W), np.concatenate(S), MM)

    def box(self, x, y, z0, sx, sy, sz, m, bevel=.035, rot=0, **k):
        self.plate(rect(x, y, sx, sy, rot), z0, z0 + sz, m, bevel, **k)

    def cbox(self, x, y, z0, sx, sy, sz, m, c=.1, bevel=.035, rot=0, **k):
        self.plate(crect(x, y, sx, sy, c, rot), z0, z0 + sz, m, bevel, **k)

    def disc(self, x, y, z0, r, h, m, n=16, bevel=.03, **k):
        self.plate(ngon(x, y, r, n, math.pi / n), z0, z0 + h, m, bevel, hard=False, **k)

    def ring(self, x, y, z0, r0, r1, h, m, n=20, a0=0, a1=TAU, bevel=.03, segs=1, **k):
        """annulus made of `segs` plate sectors"""
        gap = 0 if segs == 1 and a1 - a0 >= TAU - 1e-6 else k.pop('gap', .0)
        k.pop('gap', None)
        full = a1 - a0 >= TAU - 1e-6 and segs == 1
        if full:
            pr = [(r1, z0), (r1, z0 + h - bevel), (r1 - bevel, z0 + h), (r0 + bevel, z0 + h), (r0, z0 + h - bevel), (r0, z0)]
            self.lathe(pr, m, n=n, at=(x, y, 0), axis='z')
            return
        st = (a1 - a0) / segs
        for i in range(segs):
            self.plate(arc(x, y, r0, r1, a0 + st * i + gap / 2, a0 + st * (i + 1) - gap / 2, max(1, n // segs)), z0, z0 + h, m, bevel, hard=False, **k)

    def flat(self, poly, z, m, shade=1.0):
        """decal polygon"""
        poly = clean(poly)
        P = [(x, y, z) for x, y in poly]
        F = []
        for a, b, c in tessellate_polygon([[Vector((x, y, 0)) for x, y in poly]]):
            q = poly
            cr = (q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])
            F.append((a, b, c) if cr > 0 else (a, c, b))
        self.add(P, [(0, 0, 1)] * len(P), F, m, 0, shade, decal=1)

    def seam(self, x0, y0, x1, y1, z, w=.03, m=BLACK, shade=.5):
        d = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0)
        self.flat(rect((x0 + x1) / 2, (y0 + y1) / 2, d, w, a), z, m, shade)

    def hazard(self, cx, cy, z, sx, sy, n=5, a=YELLOW, b=BLACK, rot=0):
        """diagonal stripe strip"""
        c, s = math.cos(rot), math.sin(rot)
        T = lambda p: [(cx + c * x - s * y, cy + s * x + c * y) for x, y in p]
        self.flat(T(rect(0, 0, sx, sy)), z, b)
        st = sx / n; sk = min(sy, st * .9) * .5
        for i in range(n):
            x = -sx / 2 + st * (i + .5)
            w = st * .27
            q = [(x - w - sk, -sy / 2), (x + w - sk, -sy / 2), (x + w + sk, sy / 2), (x - w + sk, sy / 2)]
            q = [(min(max(u, -sx / 2), sx / 2), v) for u, v in q]
            self.flat(T(q), z + .006, a)

    def lathe(self, prof, m, n=16, at=(0, 0, 0), axis='x', a0=0, a1=TAU, mats=None, split=38, wear=.6):
        """prof=[(r,h)].. revolved about axis through `at`; outward is to the right of travel for +z ascending outer walls.
        Orientation is auto-fixed: pass profile in either direction, normals point away from the profile's left side."""
        pr = np.asarray(prof, float)
        d = pr[1:] - pr[:-1]
        L = np.linalg.norm(d, axis=1)
        nn = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(L, 1e-9)[:, None]  # (nr, nh)
        k = len(pr); seg = k - 1
        rows = []  # (r,h,nr,nh,wear,matidx)
        idx = []
        for i in range(seg):
            a = nn[i].copy(); b = nn[i].copy(); wa = wb = 0
            if i > 0:
                c = float(nn[i] @ nn[i - 1])
                if c > math.cos(math.radians(split)): a = nn[i] * L[i] + nn[i - 1] * L[i - 1]
                if c < .9: wa = wear
            if i < seg - 1:
                c = float(nn[i] @ nn[i + 1])
                if c > math.cos(math.radians(split)): b = nn[i] * L[i] + nn[i + 1] * L[i + 1]
                if c < .9: wb = wear
            idx.append((len(rows), len(rows) + 1))
            rows.append((*pr[i], *a, wa, i)); rows.append((*pr[i + 1], *b, wb, i))
        closed = a1 - a0 >= TAU - 1e-6
        na = n if closed else n + 1
        P, N, W, MM = [], [], [], []
        ax = {'x': ((0, 1, 0), (0, 0, 1), (1, 0, 0)), 'y': ((0, 0, 1), (1, 0, 0), (0, 1, 0)), 'z': ((1, 0, 0), (0, 1, 0), (0, 0, 1))}[axis]
        U, V, H = (np.array(q, float) for q in ax)
        o = np.array(at, float)
        for r, h, nr, nh, w, mi in rows:
            for i in range(na):
                t = a0 + (a1 - a0) * (i + .5) / n if closed else a0 + (a1 - a0) * i / n
                dr = U * math.cos(t) + V * math.sin(t)
                P.append(o + dr * r + H * h); N.append(dr * nr + H * nh); W.append(w)
                MM.append((mats[mi] if mats else m))
        F = []
        for s, (a, b) in enumerate(idx):
            for i in range(n):
                j = (i + 1) % na
                A, B, C, D = a * na + i, a * na + j, b * na + j, b * na + i
                if pr[s][0] > 1e-6: F.append((A, B, C) if pr[s + 1][0] > 1e-6 else (A, B, C))
                if pr[s + 1][0] > 1e-6: F.append((A, C, D))
        self.add(P, N, F, m, W, 1.0, MM)

    def tube(self, path, r, m, n=6, caps=True, wear=.35, rs=None):
        P0 = np.asarray(path, float); k = len(P0)
        T = np.zeros_like(P0)
        T[1:-1] = P0[2:] - P0[:-2]; T[0] = P0[1] - P0[0]; T[-1] = P0[-1] - P0[-2]
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        u = np.cross(T[0], (0, 0, 1.0))
        if np.linalg.norm(u) < 1e-3: u = np.array([1.0, 0, 0])
        u /= np.linalg.norm(u)
        P, N, W, F = [], [], [], []
        for i in range(k):
            u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u)
            v = np.cross(T[i], u)
            rr = rs[i] if rs is not None else r
            for j in range(n):
                a = TAU * (j + .5) / n
                d = u * math.cos(a) + v * math.sin(a)
                P.append(P0[i] + d * rr); N.append(d); W.append(wear * max(0, d[2]))
        for i in range(k - 1):
            for j in range(n):
                a, b = i * n + j, i * n + (j + 1) % n
                F += [(a, b, b + n), (a, b + n, a + n)]
        if caps:
            for e, sgn in ((0, -1), (k - 1, 1)):
                b = len(P)
                for j in range(n):
                    P.append(P[e * n + j]); N.append(T[e] * sgn); W.append(0)
                for j in range(1, n - 1):
                    F.append((b, b + j, b + j + 1) if sgn > 0 else (b, b + j + 1, b + j))
        self.add(P, N, F, m, W)

    def bar(self, a, b, w, h, m, bevel=.02, **k):
        """bevelled beam between two points on roughly the same z (yaw + pitch)"""
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d)
        yaw = math.atan2(d[1], d[0]); pit = math.asin(d[2] / L)
        with self.at(*a, rz=yaw, ry=-pit):
            self.box(L / 2, 0, -h / 2, L, w, h, m, bevel, **k)

    def cable(self, a, b, r, m, sag=.0, side=0.0, k=6, n=5):
        a, b = np.array(a, float), np.array(b, float)
        d = b - a; pn = np.array([-d[1], d[0], 0]); pn /= max(np.linalg.norm(pn), 1e-6)
        pts = [a + d * t + pn * side * 4 * t * (1 - t) + np.array([0, 0, sag * 4 * t * (1 - t)]) for t in np.linspace(0, 1, k + 1)]
        self.tube(pts, r, m, n)

    def convex(self, pts, m, bevel=.04, segs=2, smooth=50, wear=1.0):
        """bevelled convex hull of a point cloud"""
        bm = bmesh.new()
        for p in pts: bm.verts.new(p)
        g = bmesh.ops.convex_hull(bm, input=bm.verts)
        bmesh.ops.delete(bm, geom=list({v for v in g['geom_interior'] + g['geom_unused'] if isinstance(v, bmesh.types.BMVert) and v.is_valid}), context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges)
        if bevel > 0:
            ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .3]
            bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.from_bm(bm, m, smooth, wear)

    def from_bm(self, bm, m, smooth=50, wear=1.0, matf=None):
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.verts.index_update()
        P = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces])
        bm.free()
        # bmesh hands elements back in pointer order: sort them so rebuilds are byte-identical
        o = np.lexsort(np.round(P, 5).T); rk = np.empty(len(P), int); rk[o] = np.arange(len(P)); P = P[o]
        F = np.array(sorted(tuple(np.roll(f, -int(np.argmin(f)))) for f in rk[F]))
        self.soup(P, F, m, smooth, wear, matf)

    def soup(self, P, F, m, smooth=50, wear=1.0, matf=None):
        """indexed triangles -> area-weighted split normals"""
        P = np.asarray(P, float); F = np.asarray(F, int)
        c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        ar = np.linalg.norm(c, axis=1); fn = c / np.maximum(ar, 1e-12)[:, None]
        ct = math.cos(math.radians(smooth))
        vf = [[] for _ in range(len(P))]
        for i, f in enumerate(F):
            for v in f: vf[v].append(i)
        key, OP, ON, OW, OF, OM = {}, [], [], [], [], []
        for i, f in enumerate(F):
            t = []
            for v in f:
                fs = [j for j in vf[v] if fn[j] @ fn[i] > ct]
                nn = (c[fs]).sum(0); nn /= max(np.linalg.norm(nn), 1e-12)
                kk = (v, *np.round(nn, 2))
                if kk not in key:
                    key[kk] = len(OP)
                    big = max(fs, key=lambda j: ar[j])
                    OP.append(P[v]); ON.append(nn); OW.append(min(1, max(0, (1 - float(nn @ fn[big])) * 14)) * wear)
                    if matf: OM.append(matf(P[v], nn))
                t.append(key[kk])
            OF.append(t)
        self.add(OP, ON, OF, m, OW, 1.0, OM if matf else None)

    # ---- kit parts -------------------------------------------------------------------------------------------
    def nozzle(self, x, y, z, r, L, m=DARK, g=G_ENG, n=12, hot=COPPER, plug=True):
        """bell opening toward -X, with a visible glowing plug so the engine reads from straight above"""
        with self.at(x, y, z):
            self.lathe([(r * .55, L * .12), (r * .62, 0), (r * .8, -L * .3), (r * .98, -L * .72), (r, -L), (r * .86, -L), (r * .7, -L * .6), (0.001, -L * .45)][::-1],
                       m, n=n, mats=[g, g, hot, hot, m, m, m])
            self.lathe([(r * .74, -L * .15), (r * .95, -L * .22), (r * .95, -L * .34)][::-1], hot, n=n)
            if plug:
                self.lathe([(r * .5, -L * .6), (r * .42, -L * 1.02), (.001, -L * 1.3)][::-1], g, n=7, wear=0)

    def lamp(self, x, y, z, r, g=G_LAMP, h=None, m=DARK, n=10):
        """dome lamp seen from above"""
        self.disc(x, y, z, r * 1.35, r * .5, m, n=n, bevel=r * .2)
        self.lathe([(r, z + r * .5), (r * .8, z + r * 1.0), (.001, z + r * 1.25)], g, n=n, at=(x, y, 0), axis='z', wear=0)

    def headlamp(self, x, y, z, r, L, g=G_LAMP, m=DARK, n=10):
        """barrel lamp aimed +X with lens wrapping up so it is visible from above"""
        with self.at(x, y, z):
            self.lathe([(r * .6, 0), (r, L * .35), (r, L * .75), (r * .95, L * .75), (r * .75, L * 1.05), (.001, L * 1.15)], m, n=n,
                       mats=[m, m, m, g, g])

    def drum(self, x, y, z, r, L, cab=STEEL, m=YELLOW, n=14, axis='y', turns=5):
        """cable drum: flanges + ribbed windings"""
        pr = [(.001, -L / 2), (r, -L / 2), (r, -L / 2 + L * .1), (r * .74, -L / 2 + L * .1)]
        ms = [m, m, m]
        w = L * .8 / turns
        for i in range(turns):
            a = -L * .4 + w * i
            pr += [(r * .8, a + w * .5), (r * .68, a + w)]; ms += [cab, cab]
        pr += [(r, L * .4), (r, L / 2), (.001, L / 2)]; ms += [m, m, m]
        self.lathe(pr, m, n=n, at=(x, y, z), axis=axis, mats=ms, split=20, wear=.8)

    def vent(self, x, y, z, sx, sy, n=4, m=DARK, slat=STEEL, g=None, rot=0, h=.07):
        """louvre grille; slats run across Y"""
        with self.at(x, y, z, rz=rot):
            self.box(0, 0, 0, sx, sy, h * .5, m, .015)
            st = (sx * .86) / n
            for i in range(n):
                xx = -sx * .43 + st * (i + .5)
                if g: self.flat(rect(xx + st * .28, 0, st * .42, sy * .78), h * .5 + .006, g)
                self.box(xx - st * .15, 0, h * .5, st * .42, sy * .84, h * .6, slat, .014, skirt=0)

    def rivets(self, pts, z, r=.03, m=LIGHT):
        for x, y in pts:
            self.lathe([(r, z), (r * .7, z + r * .6), (.001, z + r * .75)], m, n=5, at=(x, y, 0), axis='z', wear=.4)

    def tyre(self, x, y, z, r, w, rot=0, m=RUBBER):
        """fender tyre hung on the hull side, axle along local Y"""
        with self.at(x, y, z, rz=rot):
            self.lathe([(r * .6, -w / 2), (r, -w * .3), (r, w * .3), (r * .6, w / 2)], m, n=8, axis='y', split=70)

    def ladder(self, a, b, w, r, m=STEEL, n=5):
        a, b = np.array(a, float), np.array(b, float); d = b - a; q = np.array([-d[1], d[0], 0]); q /= np.linalg.norm(q)
        self.tube([a + q * w / 2, b + q * w / 2], r, m, 4); self.tube([a - q * w / 2, b - q * w / 2], r, m, 4)
        for i in range(n):
            p = a + d * (i + .5) / n
            self.tube([p - q * w / 2, p + q * w / 2], r * .8, m, 4, caps=False)

    def truss(self, a, b, w, m=YELLOW, bays=6, t=.12, h=None, cross=None, top=True):
        """flat lattice girder between a and b (seen from above)"""
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); h = h or t * 1.4
        q = np.array([-d[1], d[0], 0]); q /= np.linalg.norm(q)
        cross = cross or m
        self.bar(a + q * w / 2, b + q * w / 2, t, h, m, t * .25)
        self.bar(a - q * w / 2, b - q * w / 2, t, h, m, t * .25)
        for i in range(bays):
            s = 1 if i % 2 else -1
            p0, p1 = a + d * i / bays, a + d * (i + 1) / bays
            self.bar(p0 + q * w / 2 * s, p1 - q * w / 2 * s, t * .62, h * .6, cross, t * .15, skirt=0)
            self.bar(p1 + q * w / 2, p1 - q * w / 2, t * .7, h * .7, cross, t * .15, skirt=0)

    def digits(self, s, x, y, z, h, m, rot=0, t=None):
        """seven-segment style stencil numbers, reading along local +X, height along +Y"""
        SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', 'B': 'abcdefg', 'A': 'abcefg'}
        t = t or h * .17; w = h * .55
        with self.at(x, y, 0, rz=rot):
            cx = -(len(s) * (w + t * 1.6) - t * 1.6) / 2
            for ch in s:
                R = {'a': (w / 2, h / 2 - t / 2, w, t), 'd': (w / 2, -h / 2 + t / 2, w, t), 'g': (w / 2, 0, w * .9, t),
                     'f': (t / 2, h / 4, t, h * .46), 'b': (w - t / 2, h / 4, t, h * .46), 'e': (t / 2, -h / 4, t, h * .46), 'c': (w - t / 2, -h / 4, t, h * .46)}
                for c in SEG[ch]:
                    a = R[c]; self.flat(rect(cx + a[0], a[1], a[2], a[3]), z, m)
                cx += w + t * 1.6

    # ---- finishing -------------------------------------------------------------------------------------------
    def _chips(self):
        """scatter paint chips and scratches over upward painted faces, denser toward plate edges"""
        P = np.vstack(self.P); N = np.vstack(self.N); M = np.vstack(self.M); F = np.vstack(self.F)
        size = float(max((P.max(0) - P.min(0))[:2])); solid = M[F[:, 0], 8] < .5
        tree = BVHTree.FromPolygons([Vector(p) for p in P], F[solid].tolist())
        ok = solid & (N[F, 2].min(1) > .98) & (M[F, 0].max(1) < .3) & (M[F, 7].max(1) > .55)
        F0 = F[ok]; F = F0; ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        if not len(F): return
        rng = np.random.default_rng(self.seed); u0 = min(max(.02, size * .0075), .085); done = 0
        for t in rng.choice(len(F), self.chips * 6, p=ar / ar.sum()):
            if done >= self.chips: break
            w = rng.dirichlet((.45, .45, .45)); c = w @ P[F[t]]; scratch = rng.random() < .3; a = rng.random() * TAU
            L = u0 * rng.uniform(2.5, 6) if scratch else u0 * rng.uniform(.7, 2.2); W = u0 * .28 if scratch else L * rng.uniform(.35, .8)
            k = 4 if scratch else 5
            q = [(L * math.cos(TAU * i / k) * rng.uniform(.7, 1.1), W * math.sin(TAU * i / k) * rng.uniform(.7, 1.1)) for i in range(k)]
            q = [(c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a)) for x, y in q]
            def top(x, y):
                h = tree.ray_cast(Vector((x, y, c[2] + size)), Vector((0, 0, -1)))[0]
                return h is not None and abs(h.z - c[2]) < 1e-3
            if not all(top(x, y) for x, y in q): continue
            self.flat(q, c[2] + .003 + size * 1.5e-4, (STEEL if M[F[t][0], 2] > .5 or rng.random() < .3 else DARK) if rng.random() < .7 else RUST, rng.uniform(.7, 1.0)); done += 1

    def finish(self, rays=80, log=True):
        if self.chips: self._chips()
        P = np.vstack(self.P); N = np.vstack(self.N); C = np.vstack(self.C); M = np.vstack(self.M); F = np.vstack(self.F)
        ext = (P.max(0) - P.min(0)); size = float(max(ext[:2]))
        # drop degenerate
        ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        F = F[ar > 1e-9]
        sub = self.sub if self.sub is not None else size / 6
        F = self._cull(P, N, F, size, sub, M)
        if sub > 0:
            P, N, C, M, F = subdivide(P, N, C, M, F, sub)
        F = self._cull(P, N, F, size, None, M)
        # AO
        used = np.unique(F)
        rm = np.full(len(P), -1); rm[used] = np.arange(len(used))
        P, N, C, M = P[used], N[used], C[used], M[used]; F = rm[F]
        tree = BVHTree.FromPolygons([Vector(p) for p in P], F[M[F[:, 0], 8] < .5].tolist())
        dist = self.ao_dist or min(max(size * .16, .25), 3.0)
        dirs = hemi(rays)
        ao = np.ones(len(P)); buried = np.zeros(len(P), bool); eps = dist * .006 + 1e-3
        # nudge each sample toward the centre of its faces so contact verts are not fully buried
        cen = np.zeros_like(P); cnt = np.zeros(len(P))
        for k in range(3):
            np.add.at(cen, F[:, k], P[F].mean(1)); np.add.at(cnt, F[:, k], 1)
        cen /= np.maximum(cnt, 1)[:, None]
        Q = P + (cen - P) * np.minimum(1, .02 * size / np.maximum(np.linalg.norm(cen - P, axis=1), 1e-6))[:, None] * .5
        for i in range(len(P)):
            nn = N[i]; t = np.array([1.0, 0, 0]) if abs(nn[0]) < .8 else np.array([0, 1.0, 0])
            u = np.cross(nn, t); u /= np.linalg.norm(u); v = np.cross(nn, u)
            D = dirs[:, :1] * u + dirs[:, 1:2] * v + dirs[:, 2:] * nn
            o = Vector(Q[i] + nn * eps); occ = 0.0; back = 0
            for d in D:
                h = tree.ray_cast(o, Vector(d), dist)
                if h[0] is not None:
                    occ += 1 - (h[3] / dist) ** 1.2
                    if h[1].x * d[0] + h[1].y * d[1] + h[1].z * d[2] > 0: back += 1
            ao[i] = 1 - occ / rays; buried[i] = back > rays * .3
        # verts swallowed by a part standing on the panel must not smear black across the open panel round it
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
        known = ~buried
        for _ in range(6):                        # flood open-air values in under the parts, with a little contact darkening
            if known.all(): break
            k = known[E[:, 1]] & ~known[E[:, 0]]; acc = np.zeros(len(P)); c = np.zeros(len(P))
            np.add.at(acc, E[k, 0], ao[E[k, 1]]); np.add.at(c, E[k, 0], 1); g = c > 0
            ao[g] = .82 * acc[g] / c[g]; known = known | g
        ao[~known] = .6
        for _ in range(2):
            acc = np.zeros(len(P)); c = np.zeros(len(P)); np.add.at(acc, E[:, 0], ao[E[:, 1]]); np.add.at(c, E[:, 0], 1)
            ao = np.maximum(ao, .74 * acc / np.maximum(c, 1))
        ao = np.clip(ao, .04, 1) ** 1.15
        ao[C[:, 3] > .3] = 1
        # grime / wear / colour
        rgb = C[:, :3].copy(); sc = 1.0 / max(size * .12, .35)
        off = Vector((self.seed * 1.37, self.seed * .73, 3.1))
        n1 = np.array([mnoise.fractal(Vector(p) * sc + off, 1.0, 2.0, 3) for p in P]) * .9
        n2 = np.array([mnoise.noise(Vector(p) * sc * 4.3 + off) for p in P])
        g = M[:, 7] * self.grime
        lit = 1 + g * (np.clip(n1, -1, 1) * .22 + n2 * .10)
        rgb *= lit[:, None]
        rust = np.clip((n1 * .8 + n2 * .5 - .28) * 1.8, 0, 1) * g * .35 * (C[:, 3] < .1)
        rgb = rgb * (1 - rust[:, None]) + np.array([.30, .17, .10]) * rust[:, None]
        dirt = np.clip((1 - ao) * 1.1 - .1, 0, 1) * g * .45 * (C[:, 3] < .1)
        rgb = rgb * (1 - dirt[:, None]) + np.array([.10, .085, .075]) * dirt[:, None]
        w = np.clip(M[:, 3] * (.65 + .8 * n2 + .3 * n1), 0, 1) * (.35 + .65 * ao)
        rgb = rgb * (1 - w[:, None]) + M[:, 4:7] * w[:, None]
        cav = 1 - self.cavity * (1 - ao)
        cav[C[:, 3] > .3] = 1
        rgb *= cav[:, None]
        metal = np.clip(M[:, 0] + w * .5 * (1 - M[:, 2]) - rust * .4, 0, 1)
        rough = np.clip(M[:, 1] + rust * .4 + dirt * .3 - w * .15 + n2 * .08 * g, .08, 1)
        team = np.clip(M[:, 2] * (1 - rust * .9) * (1 - w * .35), 0, 1)
        c0 = np.clip(np.round(np.column_stack([rgb, C[:, 3]]) * 255), 0, 255).astype(np.uint8)
        c1 = np.clip(np.round(np.column_stack([ao, metal, rough, team]) * 255), 0, 255).astype(np.uint8)
        lo, hi = P.min(0), P.max(0); cen = (lo + hi) / 2; half = np.maximum((hi - lo) / 2, 1e-4)
        q = np.round((P - cen) / half * 32767).astype(np.int16)
        qn = np.round(N * 127).astype(np.int8)
        rec = np.zeros(len(P), dtype=[('p', 'i2', 4), ('n', 'i1', 4), ('a', 'u1', 4), ('b', 'u1', 4)])
        rec['p'][:, :3] = q; rec['n'][:, :3] = qn; rec['a'] = c0; rec['b'] = c1
        # weld: same position+normal (+-tolerance) and similar colour
        kk = np.column_stack([q.astype(int), (qn // 6).astype(int), (c0 // 20).astype(int), (c1[:, 1:] // 40).astype(int)])
        _, first, inv = np.unique(kk, axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        F = inv[F]; rec = rec[first]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        # vertex order by first use (cache friendliness)
        order, pos = np.unique(F.reshape(-1), return_index=True)
        seq = order[np.argsort(pos)]; rm = np.zeros(len(rec), int); rm[seq] = np.arange(len(seq))
        rec = rec[seq]; F = rm[F]
        meta = dict(v=len(rec), i=int(F.size), center=[round(float(x), 5) for x in cen], half=[round(float(x), 5) for x in half],
                    radius=round(float(np.linalg.norm(P, axis=1).max()), 4), anchors=self.anchors)
        return meta, rec, F.astype(np.uint32)

    def _cull(self, P, N, F, size, small=None, M=None):
        """remove triangles nothing outside can see"""
        tree = BVHTree.FromPolygons([Vector(p) for p in P], F[M[F[:, 0], 8] < .5].tolist())
        dirs = hemi(64); keep = np.ones(len(F), bool); fine = size * .05
        for i, f in enumerate(F):
            a, b, c = P[f]; fn = np.cross(b - a, c - a); l = np.linalg.norm(fn)
            if l < 1e-12: keep[i] = False; continue
            fn /= l
            if not self.full and fn[2] < -.35: keep[i] = False; continue
            t = np.array([1.0, 0, 0]) if abs(fn[0]) < .8 else np.array([0, 1.0, 0])
            u = np.cross(fn, t); u /= np.linalg.norm(u); v = np.cross(fn, u)
            D = dirs[:, :1] * u + dirs[:, 1:2] * v + dirs[:, 2:] * fn
            if not self.full: D = D[D[:, 2] > self.view]
            if not len(D): keep[i] = False; continue
            D = [Vector(d) for d in D]
            ok = False
            m = (a + b + c) / 3
            le = max(np.linalg.norm(a - b), np.linalg.norm(b - c), np.linalg.norm(a - c))
            if small and le > small: continue
            pts = [m, m * .25 + a * .75, m * .25 + b * .75, m * .25 + c * .75, (a + b) * .48 + c * .04, (b + c) * .48 + a * .04, (a + c) * .48 + b * .04]
            if le > fine:
                k = min(9, 3 + int(le / fine)); pts += [(a * (i + .33) + b * (j + .33) + c * (k - i - j - .66)) / k for i in range(k) for j in range(k - i)]
            for p in pts:
                o = Vector(p + fn * (size * 2e-4 + 5e-4))
                for d in D:
                    if tree.ray_cast(o, d, size * 2)[0] is None: ok = True; break
                if ok: break
            keep[i] = ok
        return F[keep]


def hemi(n):
    """cosine weighted fibonacci hemisphere"""
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * math.pi * (3 - math.sqrt(5))
    return np.column_stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / n)])


def subdivide(P, N, C, M, F, L, maxit=6):
    """conforming edge split until no edge is longer than L (ratio-guarded so slivers stay cheap)"""
    P, N, C, M = [np.asarray(a) for a in (P, N, C, M)]
    for _ in range(maxit):
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        E.sort(1); E = np.unique(E, axis=0)
        ln = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
        s = E[ln > L]
        if not len(s): break
        k = len(P); mid = {(int(a), int(b)): k + i for i, (a, b) in enumerate(s)}
        def mx(A): return np.vstack([A, (A[s[:, 0]] + A[s[:, 1]]) / 2])
        P, N, C, M = mx(P), mx(N), mx(C), mx(M)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        out = []
        for a, b, c in F.tolist():
            g = lambda x, y: mid.get((x, y) if x < y else (y, x))
            ab, bc, ca = g(a, b), g(b, c), g(c, a)
            cnt = (ab is not None) + (bc is not None) + (ca is not None)
            if cnt == 0: out.append((a, b, c))
            elif cnt == 3: out += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
            else:
                # rotate so that the split pattern is canonical
                for _r in range(3):
                    if (cnt == 1 and ab is not None) or (cnt == 2 and ca is None): break
                    a, b, c = b, c, a; ab, bc, ca = bc, ca, ab
                if cnt == 1: out += [(a, ab, c), (ab, b, c)]
                else:  # ab, bc split
                    out += [(ab, b, bc)]
                    if np.linalg.norm(P[a] - P[bc]) < np.linalg.norm(P[ab] - P[c]): out += [(a, ab, bc), (a, bc, c)]
                    else: out += [(a, ab, c), (ab, bc, c)]
        F = np.array(out)
    return P, N, C, M, F
