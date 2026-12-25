# Renders snowy spruce sprays (real needles, real snow clumps) into a texture atlas with Cycles.
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, math, random, sys, time
import numpy as np
from mathutils import Vector, Matrix

random.seed(4)
np.random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'


def mat(name, col, rough=0.7, sss=0, trans=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    return m


needle = [mat('n%d' % i, c, 0.55) for i, c in enumerate([(0.036, 0.100, 0.052), (0.055, 0.140, 0.062), (0.026, 0.074, 0.046), (0.085, 0.150, 0.058)])]
bark = mat('bark', (0.11, 0.065, 0.04))
snow = mat('snow', (0.93, 0.95, 0.98), 0.6)


def twig_points(p0, d, L, droop, n=10, wob=0.04):
    pts = [Vector(p0)]
    d = Vector(d).normalized()
    for i in range(n):
        d = (d + Vector((random.uniform(-wob, wob), random.uniform(-wob, wob), -droop / n))).normalized()
        pts.append(pts[-1] + d * (L / n))
    return pts


class MB:
    def __init__(s):
        s.v = []
        s.f = []
        s.m = []

    def add(s, vs, fs, m):
        o = len(s.v)
        s.v += vs
        s.f += [tuple(i + o for i in f) for f in fs]
        s.m += [m] * len(fs)


def tube(mb, pts, r0, r1, m, seg=5):
    vs = []
    fs = []
    n = len(pts)
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        a = t.orthogonal().normalized()
        b = t.cross(a)
        r = r0 + (r1 - r0) * i / (n - 1)
        for k in range(seg):
            q = 2 * math.pi * k / seg
            vs.append(p + a * (math.cos(q) * r) + b * (math.sin(q) * r))
    for i in range(n - 1):
        for k in range(seg):
            fs.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    mb.add(vs, fs, m)


def needles(mb, pts, dens, ln):
    # needles all round the twig, swept forward
    seglen = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    for i, L in enumerate(seglen):
        n = max(1, int(L * dens))
        t = (pts[i + 1] - pts[i]).normalized()
        a = t.orthogonal().normalized()
        b = t.cross(a)
        for _ in range(n):
            p = pts[i].lerp(pts[i + 1], random.random())
            q = random.uniform(0, 2 * math.pi)
            side = a * math.cos(q) + b * math.sin(q)
            d = (side * random.uniform(0.7, 1) + t * random.uniform(0.55, 1.1) + Vector((0, 0, 0.12))).normalized()
            l = ln * random.uniform(0.7, 1.15)
            w = t.cross(d).normalized() * 0.0030
            up = d.cross(w).normalized() * 0.0022
            e = p + d * l
            m = p + d * l * 0.55
            mb.add(
                [p - w * 0.6, p + w * 0.6, m + w, m - w, m + up, e],
                [(0, 1, 2, 3), (3, 2, 5), (3, 4, 5), (4, 2, 5)],
                random.choice([0, 0, 1, 1, 2, 2, 3]) if True else 0,
            )


def spray(ox, oy, L, W, snowamt, droop, tip=False):
    mb = MB()
    path = twig_points((ox, oy, 0), (1, 0, 0.02), L, droop, 16, 0.03)
    tube(mb, path, 0.011, 0.002, 4)
    twigs = [path]
    n = 34
    for k in range(n):
        f = (k + 0.6) / n
        f = 0.05 + 0.93 * f
        idx = f * (len(path) - 1)
        i = int(idx)
        p = path[i].lerp(path[min(i + 1, len(path) - 1)], idx - i)
        t = (path[min(i + 1, len(path) - 1)] - path[i]).normalized() if i < len(path) - 1 else (path[-1] - path[-2]).normalized()
        s = 1 if k % 2 else -1
        prof = min(1, (f + 0.10) / 0.32) * (1 - f) ** 0.62 * 1.25
        ang = math.radians(random.uniform(46, 62))
        d = t * math.cos(ang) + Vector((0, s, 0)) * math.sin(ang) + Vector((0, 0, random.uniform(-0.08, 0.06)))
        l = W * prof * random.uniform(0.82, 1.12) + 0.03
        tp = twig_points(p, d, l, random.uniform(0.05, 0.3), 8, 0.05)
        tube(mb, tp, 0.005, 0.0014, 4, 4)
        twigs.append(tp)
        for j in range(int(l / 0.045)):
            g = (j + 0.8) / (l / 0.045 + 0.8)
            ii = g * (len(tp) - 1)
            a = int(ii)
            q = tp[a].lerp(tp[min(a + 1, len(tp) - 1)], ii - a)
            tt = (tp[min(a + 1, len(tp) - 1)] - tp[a]).normalized() if a < len(tp) - 1 else t
            s2 = 1 if j % 2 else -1
            pr = Vector((-tt.y, tt.x, 0)).normalized() * s2
            an = math.radians(random.uniform(38, 55))
            dd = tt * math.cos(an) + pr * math.sin(an)
            ll = (0.055 + 0.13 * (1 - g)) * random.uniform(0.7, 1.2) * min(1, l / 0.3)
            t3 = twig_points(q, dd, ll, random.uniform(0, 0.3), 4, 0.06)
            tube(mb, t3, 0.0025, 0.001, 4, 3)
            twigs.append(t3)
    for tp in twigs:
        needles(mb, tp, 560, 0.040)
    me = bpy.data.meshes.new('spray')
    me.from_pydata([tuple(v) for v in mb.v], [], mb.f)
    for m in needle + [bark]:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', mb.m)
    ob = bpy.data.objects.new('spray', me)
    sc.collection.objects.link(ob)
    # snow clumps lying on the twigs
    if snowamt > 0:
        sm = MB()
        ico = []

        def blob(c, rx, ry, rz, ang):
            nu, nv = 10, 6
            vs = []
            fs = []
            for j in range(nv + 1):
                ph = math.pi * j / nv
                for i in range(nu):
                    th = 2 * math.pi * i / nu
                    x = math.sin(ph) * math.cos(th) * rx
                    y = math.sin(ph) * math.sin(th) * ry
                    z = math.cos(ph) * rz
                    vs.append(Vector((c.x + x * math.cos(ang) - y * math.sin(ang), c.y + x * math.sin(ang) + y * math.cos(ang), c.z + z)))
            for j in range(nv):
                for i in range(nu):
                    fs.append((j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i))
            sm.add(vs, fs, 0)

        for tp in twigs:
            for i in range(len(tp) - 1):
                L_ = (tp[i + 1] - tp[i]).length
                for _ in range(max(1, int(L_ / 0.011))):
                    if random.random() < snowamt * max(
                        0, (0.15 + 0.95 * (0.5 + 0.5 * math.sin(tp[i].x * 11 + tp[i].y * 17 + ox * 5 + 3 * math.sin(tp[i].x * 23))))
                    ):
                        p = tp[i].lerp(tp[i + 1], random.random())
                        e = 1 - min(1, abs(p.y - oy) / (W * 1.1))
                        r = random.uniform(0.009, 0.024) * (0.65 + 0.75 * e)
                        dirv = tp[i + 1] - tp[i]
                        blob(
                            p + Vector((random.uniform(-0.012, 0.012), random.uniform(-0.012, 0.012), 0.020 + r * 0.25)),
                            r * random.uniform(1.4, 2.6),
                            r * random.uniform(0.8, 1.15),
                            r * 0.8,
                            math.atan2(dirv.y, dirv.x) + random.uniform(-0.3, 0.3),
                        )
        me = bpy.data.meshes.new('snow')
        me.from_pydata([tuple(v) for v in sm.v], [], sm.f)
        me.materials.append(snow)
        so = bpy.data.objects.new('snow', me)
        sc.collection.objects.link(so)
        md = so.modifiers.new('r', 'REMESH')
        md.mode = 'VOXEL'
        md.voxel_size = 0.0045
        md.use_smooth_shade = True
        sd = so.modifiers.new('s', 'SMOOTH')
        sd.iterations = 3
        sd.factor = 0.6


t0 = time.time()
S = 2.0
spray(-S + 0.03, S * 0.5, 1.92, 0.80, 0.17, 0.10)
spray(0.03, S * 0.5, 1.92, 0.80, 0.40, 0.16)
spray(-S + 0.03, -S * 0.5, 1.90, 0.70, 0.26, 0.12)
spray(0.03, -S * 0.5, 1.88, 0.80, 0.045, 0.05)
print('built', time.time() - t0, flush=True)
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
w.node_tree.nodes['Background'].inputs[1].default_value = 0.62
sl = bpy.data.lights.new('s', 'SUN')
sl.energy = 1.25
sl.angle = 0.9
so = bpy.data.objects.new('s', sl)
so.rotation_euler = (math.radians(38), math.radians(-28), 0)
sc.collection.objects.link(so)
cam = bpy.data.cameras.new('c')
cam.type = 'ORTHO'
cam.ortho_scale = 2 * S
co = bpy.data.objects.new('c', cam)
co.location = (0, 0, 5)
sc.collection.objects.link(co)
sc.camera = co
sc.render.resolution_x = sc.render.resolution_y = 1024
sc.render.film_transparent = True
sc.cycles.samples = 48
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 5
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = ROOT + 'build/branch.png'
bpy.ops.render.render(write_still=True)
print('done', time.time() - t0, flush=True)

# For the page: carry the colour outwards into the empty parts. Without it, dark seams show around the needles at a distance.
from PIL import Image
from scipy.ndimage import gaussian_filter as blur

a = np.asarray(Image.open(ROOT + 'build/branch.png').convert('RGBA')).astype(np.float32) / 255
rgb, alpha = a[..., :3], a[..., 3]
out, have = rgb.copy(), alpha > 0.02
for r in (1, 2, 4, 8, 16, 32, 64):
    w = blur(alpha, r)
    near = np.dstack([blur(rgb[..., c] * alpha, r) for c in range(3)]) / np.maximum(w, 1e-6)[..., None]
    new = ~have & (w > 1e-3)
    out[new] = near[new]
    have |= new
im = np.dstack([out, alpha])
Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(
    ROOT + 'site/tex/branch.webp', quality=88, alpha_quality=92, method=6, exact=True
)
print('branch.webp', os.path.getsize(ROOT + 'site/tex/branch.webp') // 1024, 'KB')
