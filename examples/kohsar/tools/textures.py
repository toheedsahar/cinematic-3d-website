# Every surface on the train and in the valley, drawn from maths. No photos.
import numpy as np, math, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
import cairocffi as cairo
from PIL import ImageFile

ImageFile.MAXBLOCK = 2**24
O = '../site/tex/'
F = '../fonts/'


def fftn(n, beta, seed, ax=1, ay=1, lo=0, hi=1e9):  # tileable noise; ax/ay stretch it along x / y
    r = np.random.default_rng(seed)
    fx = np.fft.fftfreq(n, 1 / n)[None, :] * ax
    fy = np.fft.fftfreq(n, 1 / n)[:, None] * ay
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    s = f ** (-beta / 2) * np.exp(2j * np.pi * r.random((n, n))) * ((f >= lo) & (f <= hi))
    s[0, 0] = 0
    a = np.fft.ifft2(s).real
    return (a - a.mean()) / a.std()


def n01(a, k=2.2):
    return np.clip(a / (2 * k) + 0.5, 0, 1)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def warp(a, dx, dy):
    n = a.shape[0]
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    return nd.map_coordinates(a, [y + dy, x + dx], order=1, mode='wrap')


def normal(h, s):  # height in pixels*s -> OpenGL normal map
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * s
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * s
    nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
    return np.dstack([-gx * nz, gy * nz, nz]) * 0.5 + 0.5


def lin(c):
    c = np.asarray(c, float) / 255
    return c


def ramp(t, stops):
    t = np.asarray(t)
    xs = [s[0] for s in stops]
    return np.dstack([np.interp(t, xs, [s[1][i] / 255 for s in stops]) for i in range(3)])


def save(name, a, q=88):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    im.save(O + name, quality=q, subsampling=0 if '_n' in name else 1, optimize=True)
    return im


def worley(n, cells, seed):  # tileable F1,F2, cell id
    r = np.random.default_rng(seed)
    px = (np.arange(cells)[None, :] + r.random((cells, cells))) / cells * n
    py = (np.arange(cells)[:, None] + r.random((cells, cells))) / cells * n
    pts = np.stack([px.ravel(), py.ravel()], 1)
    from scipy.spatial import cKDTree

    al = np.concatenate([pts + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = np.mgrid[0:n, 0:n]
    d, i = cKDTree(al).query(np.stack([x.ravel() + 0.5, y.ravel() + 0.5], 1), k=2)
    return d[:, 0].reshape(n, n) / n * cells, d[:, 1].reshape(n, n) / n * cells, (i[:, 0] % len(pts)).reshape(n, n)


def ctx(w, h):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h)
    return s, cairo.Context(s)


def arr(s):
    b = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(s.get_height(), s.get_width(), 4).astype(np.float32) / 255
    a = b[..., 3:]
    return np.dstack([b[..., 2], b[..., 1], b[..., 0]]) / np.maximum(a, 1e-4), b[..., 3]


which = set(sys.argv[1:])


def want(n):
    return not which or n in which


if want('rock'):
    n = 1024
    a = fftn(n, 2.6, 1)
    b = fftn(n, 2.2, 2)
    st = fftn(n, 2.4, 3, ax=0.35, ay=2.6)
    h = a * 0.5 + st * 0.65
    h = warp(h, b * 14, a * 9)
    f1, f2, _ = worley(n, 9, 4)
    f1 = warp(f1, a * 16, b * 16)
    cr = ss(0.0, 0.16, warp(f2 - worley(n, 9, 4)[0], a * 16, b * 16))
    g, _, _ = worley(n, 31, 5)
    h = h * 1.0 + cr * 0.9 - f1 * 0.7 + fftn(n, 1.6, 6) * 0.12 - g * 0.25
    h = (h - h.mean()) / h.std()
    t = n01(h * 0.7 + fftn(n, 2, 7) * 0.6)
    c = ramp(t, [(0, (52, 47, 45)), (0.35, (92, 84, 78)), (0.65, (126, 116, 107)), (1, (158, 148, 138))])
    c *= (0.86 + 0.14 * cr)[..., None]
    w = n01(fftn(n, 2.6, 8))
    c = c * (1 - 0.18 * ss(0.55, 0.8, w))[..., None] + np.array([0.34, 0.27, 0.20]) * (0.18 * ss(0.55, 0.8, w))[..., None]
    save('rock.jpg', c, 84)
    save('rock_n.jpg', normal(h, 2.6), 86)
if want('snow'):
    n = 512
    h = fftn(n, 3.0, 11) * 2.2 + fftn(n, 2.0, 12) * 0.7 + fftn(n, 0.6, 13) * 0.10
    save('snow_n.jpg', normal(h, 0.55), 88)
if want('stone'):
    n = 1024
    r = np.random.default_rng(5)
    rows = []
    y = 0
    while y < n - 40:
        hh = int(r.integers(74, 116))
        hh = hh if y + hh < n - 60 else n - y
        rows.append((y, hh))
        y += hh
    H = np.zeros((n, n))
    tone = np.zeros((n, n))
    tint = np.zeros((n, n))
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    wx = fftn(n, 2.6, 21) * 2.2
    wy = fftn(n, 2.6, 22) * 2.2
    for y0, hh in rows:
        x = int(r.integers(0, 120))
        x0s = x
        L = []
        while x < n + x0s - 50:
            w = int(r.integers(110, 250))
            w = w if x + w < n + x0s - 90 else n + x0s - x
            L.append((x, w))
            x += w
        for x0, w in L:
            X = np.mod(xx + wx - x0, n)
            Y = yy + wy - y0
            m = (X < w) & (Y >= 0) & (Y < hh)
            e = np.minimum(np.minimum(X, w - X), np.minimum(Y, hh - Y))
            rr = 7 + 5 * r.random()
            b = np.clip(e / rr, 0, 1)
            b = np.sqrt(1 - (1 - b) ** 2)
            H = np.where(m, b * (1.0 + 0.35 * r.random()) + ((X / w - 0.5) * (r.random() - 0.5) + (Y / hh - 0.5) * (r.random() - 0.5)) * 0.8, H)
            tone = np.where(m, r.random(), tone)
            tint = np.where(m, r.random(), tint)
    rough = fftn(n, 1.9, 23) * 0.22 + fftn(n, 1.2, 24) * 0.10
    pits = worley(n, 46, 25)[0]
    h = H * 2.0 + rough * (H > 0.3) - ss(0.24, 0.05, pits) * 0.35 * (H > 0.5)
    c = ramp(
        n01(fftn(n, 2.2, 26) * 0.55 + (tone - 0.5) * 3.0 + rough * 0.8),
        [(0, (96, 87, 78)), (0.4, (132, 121, 108)), (0.7, (158, 146, 131)), (1, (182, 171, 156))],
    )
    c = c * (1 + (tint - 0.5)[..., None] * np.array([0.16, 0.03, -0.14]))
    joint = ss(0.55, 0.12, H)
    c = c * (1 - joint[..., None]) + np.array([0.27, 0.245, 0.22]) * joint[..., None]
    stain = n01(fftn(n, 2.6, 27, ax=2.2, ay=0.35))
    c *= (1 - 0.26 * ss(0.55, 0.85, stain))[..., None]
    save('stone.jpg', c, 86)
    save('stone_n.jpg', normal(h, 3.4), 86)
if want('ballast'):
    n = 512
    f1, f2, i = worley(n, 26, 31)
    g1, g2, j = worley(n, 17, 32)
    r = np.random.default_rng(3)
    ta = r.random(26 * 26)[i]
    h = np.sqrt(np.clip(1 - f1 * 1.25, 0, 1)) + 0.5 * np.sqrt(np.clip(1 - g1 * 1.3, 0, 1))
    c = ramp(ta * 0.7 + 0.3 * n01(fftn(n, 1.5, 33)), [(0, (58, 54, 52)), (0.5, (98, 92, 87)), (1, (142, 134, 126))]) * ss(0.0, 0.55, h)[..., None]
    sn = ss(-0.35, 0.55, fftn(n, 2.6, 34) + 0.9 * (h - 1) + 0.25)
    c = c * (1 - sn[..., None]) + np.array([0.86, 0.89, 0.95]) * sn[..., None]
    save('ballast.jpg', c, 84)
    save('ballast_n.jpg', normal(h * (1 - 0.75 * sn) + sn * 0.6 + fftn(n, 2.4, 35) * 0.1 * sn, 5), 84)
if want('wood'):
    n = 1024
    yy, xx = np.mgrid[0:n, 0:n] / n
    w1 = fftn(n, 3.4, 41, ax=3.2, ay=0.8)
    w2 = fftn(n, 2.8, 42, ax=6, ay=1.2)
    v = yy * 11 + w1 * 0.55 + w2 * 0.10
    ring = 0.5 + 0.5 * np.sin(2 * np.pi * v)
    ring = ring**1.7
    streak = fftn(n, 1.7, 43, ax=26, ay=1)
    fine = fftn(n, 0.7, 44, ax=60, ay=1.0)
    pores = ss(1.35, 2.3, fftn(n, 0.35, 45, ax=42, ay=0.9))
    chat = fftn(n, 2.2, 46, ax=0.9, ay=2.6)
    t = np.clip(0.50 + 0.17 * (ring - 0.4) + 0.13 * streak + 0.05 * fine + 0.05 * chat, 0, 1)
    c = ramp(t, [(0, (38, 17, 10)), (0.3, (74, 35, 19)), (0.55, (112, 57, 30)), (0.8, (148, 83, 44)), (1, (178, 110, 62))])
    c *= (1 - 0.45 * pores)[..., None]
    save('wood.jpg', c, 88)
    # burl veneer: swirling eyes for the inlaid panels
    a = fftn(n, 3.0, 47)
    b = fftn(n, 3.0, 48)
    f1, _, _ = worley(n, 7, 49)
    f1 = warp(f1, a * 26, b * 26)
    g = warp(fftn(n, 2.3, 50), a * 30, b * 30)
    v = f1 * 6.5 + g * 0.55 + a * 0.5
    ring = 0.5 + 0.5 * np.sin(2 * np.pi * v)
    t = np.clip(0.52 + 0.20 * (ring - 0.5) + 0.16 * g + 0.05 * fftn(n, 1, 51), 0, 1)
    eye = ss(0.16, 0.03, f1)
    c = ramp(t, [(0, (52, 22, 10)), (0.3, (98, 46, 21)), (0.6, (146, 78, 36)), (0.85, (181, 108, 54)), (1, (206, 138, 76))])
    c *= (1 - 0.5 * eye)[..., None]
    save('burl.jpg', c, 86)


def girih(c, w, lw, cells, col, th=67.5):  # 8-fold stars grown from an octagon-and-square tiling (polygons in contact)
    a = w / cells
    s = a / (1 + math.sqrt(2))
    c.set_line_width(lw)
    c.set_line_join(cairo.LINE_JOIN_MITER)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_source_rgba(*col)

    def poly(cx, cy, n, rot):
        ap = s / 2 / math.tan(math.pi / n)
        M = [(cx + ap * math.cos(rot + 2 * math.pi * i / n), cy + ap * math.sin(rot + 2 * math.pi * i / n)) for i in range(n)]
        for i in range(n):
            a0 = rot + 2 * math.pi * i / n
            a1 = rot + 2 * math.pi * (i + 1) / n
            t = math.radians(90 - th)
            d0 = a0 + math.pi - t
            d1 = a1 + math.pi + t
            (x0, y0), (x1, y1) = M[i], M[(i + 1) % n]
            den = math.cos(d0) * math.sin(d1) - math.sin(d0) * math.cos(d1)
            if abs(den) < 1e-6:
                continue
            k = ((x1 - x0) * math.sin(d1) - (y1 - y0) * math.cos(d1)) / den
            X = (x0 + k * math.cos(d0), y0 + k * math.sin(d0))
            c.move_to(x0, y0)
            c.line_to(*X)
            c.line_to(x1, y1)
        c.stroke()

    for i in range(-1, cells + 2):
        for j in range(-1, cells + 2):
            poly(i * a, j * a, 8, 0)
            poly((i + 0.5) * a, (j + 0.5) * a, 4, math.pi / 4)


def shamsa(c, cx, cy, r, lw, col, n=16):  # sun medallion: rings of pointed petals
    c.set_source_rgba(*col)
    c.set_line_width(lw)
    for k, (r0, r1, off) in enumerate([(0.20, 0.46, 0), (0.40, 0.72, 0.5), (0.62, 1.0, 0)]):
        for i in range(n):
            a = (i + off) / n * 2 * math.pi
            h = math.pi / n
            p = lambda q, b: (cx + r * q * math.cos(b), cy + r * q * math.sin(b))
            c.move_to(*p(r0, a - h))
            c.curve_to(*p(r0 + (r1 - r0) * 0.55, a - h * 1.02), *p(r0 + (r1 - r0) * 0.8, a - h * 0.42), *p(r1, a))
            c.curve_to(*p(r0 + (r1 - r0) * 0.8, a + h * 0.42), *p(r0 + (r1 - r0) * 0.55, a + h * 1.02), *p(r0, a + h))
        c.stroke()
    for q in (0.20, 0.155):
        c.arc(cx, cy, r * q, 0, 2 * math.pi)
        c.stroke()
    for i in range(n // 2):
        a = i / (n // 2) * 2 * math.pi
        c.move_to(cx + r * 0.155 * math.cos(a), cy + r * 0.155 * math.sin(a))
        c.line_to(cx - r * 0.155 * math.cos(a + math.pi * 3 / 4), cy - r * 0.155 * math.sin(a + math.pi * 3 / 4))
        c.stroke()


if want('inlay'):  # brass mask: R = girih field, G = medallion panel (1:1), B = spare lattice, finer
    n = 1024
    out = []
    s, c = ctx(n, n)
    girih(c, n, 7.5, 3, (1, 1, 1, 1))
    out.append(arr(s)[1])
    s, c = ctx(n, n)
    c.set_source_rgba(1, 1, 1, 1)
    shamsa(c, n / 2, n / 2, n * 0.40, 5.5, (1, 1, 1, 1))
    c.set_line_width(7)
    for m, w in ((0.035, 7), (0.058, 3)):
        c.set_line_width(w)
        c.rectangle(n * m, n * m, n * (1 - 2 * m), n * (1 - 2 * m))
        c.stroke()
    for sx in (0, 1):
        for sy in (0, 1):
            c.save()
            c.translate(n * sx, n * sy)
            c.scale(1 - 2 * sx, 1 - 2 * sy)
            for q in (0.12, 0.16, 0.20):
                c.set_line_width(4)
                c.arc(n * 0.058, n * 0.058, n * q, 0, math.pi / 2)
                c.stroke()
            c.restore()
    out.append(arr(s)[1])
    s, c = ctx(n, n)
    girih(c, n, 20, 2, (1, 1, 1, 1))
    out.append(arr(s)[1])
    save('inlay.png', np.dstack(out))
if want('carpet'):
    W, H = 1024, 1024
    s, c = ctx(W, H)
    R = lambda a, b, cc: tuple(x / 255 for x in (a, b, cc))
    field = R(104, 14, 22)
    navy = R(24, 24, 48)
    ivory = R(226, 204, 170)
    gold = R(196, 140, 70)
    rust = R(158, 50, 34)
    c.set_source_rgb(*field)
    c.paint()

    def octa(x, y, r, col, k=0.41):
        c.set_source_rgb(*col)
        c.new_path()
        [c.line_to(x + r * px, y + r * py) for px, py in ((k, -1), (1, -k), (1, k), (k, 1), (-k, 1), (-1, k), (-1, -k), (-k, -1))]
        c.close_path()
        c.fill()

    def dia(x, y, rx, ry, col):
        c.set_source_rgb(*col)
        c.new_path()
        c.move_to(x, y - ry)
        c.line_to(x + rx, y)
        c.line_to(x, y + ry)
        c.line_to(x - rx, y)
        c.close_path()
        c.fill()

    for i in range(3):  # rows of guls between the borders (v runs across the runner)
        for j in range(4):
            x = (j + 0.5) * W / 4
            y = H * (0.5 + (i - 1) * 0.19)
            octa(x, y, 82, navy)
            octa(x, y, 75, ivory)
            octa(x, y, 68, rust)
            octa(x, y, 46, navy)
            octa(x, y, 40, field)
            dia(x, y, 30, 30, ivory)
            dia(x, y, 20, 20, navy)
            dia(x, y, 9, 9, gold)
            for q in range(8):
                a = q * math.pi / 4
                dia(x + 57 * math.cos(a), y + 57 * math.sin(a), 6, 6, ivory if q % 2 else gold)
            X = j * W / 4
            dia(X, y + H * 0.095, 26, 40, navy)
            dia(X, y + H * 0.095, 18, 30, gold)
            dia(X, y + H * 0.095, 10, 18, field)
            dia(X + W / 8, y + H * 0.095, 7, 7, ivory)
            if j == 0:
                dia(W, y + H * 0.095, 26, 40, navy)
                dia(W, y + H * 0.095, 18, 30, gold)
                dia(W, y + H * 0.095, 10, 18, field)
    for m in (0, 1):
        c.save()
        if m:
            c.translate(0, H)
            c.scale(1, -1)
        y = 0
        for h, col in ((22, navy), (8, ivory), (14, rust), (8, navy), (70, field), (8, navy), (12, gold), (8, navy), (10, ivory), (6, navy)):
            c.set_source_rgb(*col)
            c.rectangle(0, y, W, h + 1)
            c.fill()
            y += h
        for j in range(16):
            x = (j + 0.5) * W / 16
            dia(x, 87, 22, 28, navy)
            dia(x, 87, 15, 20, ivory if j % 2 else gold)
            dia(x, 87, 7, 10, rust)
            c.set_source_rgb(*gold)
            c.rectangle(x + W / 32 - 2, 64, 4, 46)
            c.fill()
        for j in range(64):
            c.set_source_rgb(*navy)
            c.rectangle(j * W / 64, 31, W / 128, 11)
            c.fill()
        c.restore()
    a, _ = arr(s)
    kn = np.kron(np.random.default_rng(2).random((256, 256)), np.ones((4, 4)))
    y, x = np.mgrid[0:H, 0:W]
    a = nd.zoom(nd.zoom(a, (0.25, 0.25, 1), order=1), (4, 4, 1), order=0) * 0.55 + a * 0.45
    a *= (0.84 + 0.22 * kn + 0.05 * np.sin(y * np.pi / 2))[..., None]
    a *= (1 + 0.05 * fftn(W, 2.4, 61))[..., None]
    save('carpet.jpg', a, 86)
if want('letters'):

    def grad(m, top=(255, 232, 170), mid=(214, 164, 84), bot=(150, 98, 38)):
        h = m.shape[0]
        t = np.linspace(0, 1, h)[:, None] * np.ones(m.shape)
        return ramp(t, [(0, top), (0.45, mid), (0.55, (236, 196, 118)), (1, bot)])

    def text(img, xy, s, font, anchor='mm', track=0, fill=255, **k):
        d = ImageDraw.Draw(img)
        if not track:
            d.text(xy, s, font=font, fill=fill, anchor=anchor, **k)
            return
        w = [d.textlength(ch, font=font) for ch in s]
        tot = sum(w) + track * (len(s) - 1)
        x = xy[0] - tot / 2
        for ch, q in zip(s, w):
            d.text((x, xy[1]), ch, font=font, fill=fill, anchor='l' + anchor[1])
            x += q + track

    ma = ImageFont.truetype(F + 'marcellus.ttf', 148)
    ur = ImageFont.truetype(F + 'nastaliq.ttf', 92)
    m = Image.new('L', (1536, 248), 0)
    text(m, (560, 132), 'KOHSAR', ma, track=44)
    text(m, (1290, 118), 'کوہسار', ur, direction='rtl', language='ur')
    d = ImageDraw.Draw(m)
    d.rectangle((1050, 112, 1100, 117), fill=255)
    d.ellipse((1068, 104, 1082, 125), fill=255)
    a = np.asarray(m) / 255.0
    sh = np.asarray(m.filter(ImageFilter.GaussianBlur(2))) / 255.0
    rgb = grad(a)
    edge = np.roll(np.roll(sh, 3, 0), 3, 1) * (1 - a)
    al = np.clip(a + edge * 0.8, 0, 1)
    rgb = rgb * (a / np.maximum(al, 1e-3))[..., None]
    save('letters.png', np.dstack([rgb, al]))

    def plate(name, w, h, draw):
        im = Image.new('L', (w, h), 0)
        draw(im)
        a = np.asarray(im) / 255.0
        nn = np.random.default_rng(1).random((h, w)) * 0.03
        bg = np.array([0.055, 0.05, 0.05]) + nn[..., None]
        rgb = bg * (1 - a[..., None]) + grad(a) * a[..., None]
        save(name, rgb, 92)

    b = lambda z: ImageFont.truetype(F + 'marcellus.ttf', z)
    atlas = Image.new('L', (1024, 1024), 0)

    def cell(y, h, s, z, tr, frame=True):
        text(atlas, (512, y + h / 2 + 2), s, b(z), track=tr)
        if frame:
            ImageDraw.Draw(atlas).rounded_rectangle((14, y + 10, 1010, y + h - 10), 22, outline=255, width=5)

    cell(0, 256, '8611', 210, 40)
    cell(256, 256, 'KOHSAR', 150, 60)
    for i, num in enumerate(['8126', '8080', '8051', '8035']):
        text(atlas, (256 + 512 * (i % 2), 512 + 128 * (i // 2) + 66), num, b(104), track=16)
    text(atlas, (512, 768 + 66), 'کوہسار ایکسپریس', ImageFont.truetype(F + 'nastaliq.ttf', 70), direction='rtl', language='ur')
    a = np.asarray(atlas) / 255.0
    bg = np.zeros((1024, 1024, 3)) + np.array([0.06, 0.05, 0.05])
    bg[512:768] = np.array([0.36, 0.018, 0.03])
    save('plates.png', bg * (1 - a[..., None]) + grad(np.tile(a[:256] * 0, (4, 1))) * a[..., None])
    # drumhead: glowing glass sign with mountains and a star
    n = 512
    s, c = ctx(n, n)
    c.translate(n / 2, n / 2)
    g = cairo.RadialGradient(0, 0, 10, 0, 0, n / 2)
    g.add_color_stop_rgb(0, 1, 0.93, 0.72)
    g.add_color_stop_rgb(1, 0.98, 0.74, 0.38)
    c.set_source(g)
    c.arc(0, 0, n / 2, 0, 7)
    c.fill()
    c.set_source_rgb(0.42, 0.02, 0.05)
    c.set_line_width(26)
    c.arc(0, 0, n * 0.455, 0, 7)
    c.stroke()
    c.set_line_width(4)
    c.arc(0, 0, n * 0.40, 0, 7)
    c.stroke()
    c.save()
    c.arc(0, 0, n * 0.40, 0, 7)
    c.clip()
    c.set_source_rgb(0.10, 0.17, 0.33)
    c.move_to(-210, 70)
    [c.line_to(x, y) for x, y in ((-150, -5), (-118, 22), (-48, -92), (-8, -34), (28, -68), (96, 26), (128, 4), (210, 82), (210, 210), (-210, 210))]
    c.fill()
    c.set_source_rgb(1, 0.97, 0.9)
    [
        (c.move_to(*p[0]), [c.line_to(*q) for q in p[1:]], c.fill())
        for p in (
            ((-48, -92), (-74, -50), (-56, -58), (-44, -40), (-30, -60), (-20, -52)),
            ((28, -68), (6, -46), (20, -44), (30, -30), (42, -46), (52, -36)),
            ((-150, -5), (-168, 18), (-152, 14), (-140, 22), (-134, 8)),
        )
    ]
    c.set_source_rgb(0.42, 0.02, 0.05)
    c.rectangle(-210, 62, 420, 92)
    c.fill()
    c.restore()
    c.set_source_rgb(0.42, 0.02, 0.05)
    c.new_path()
    [
        c.line_to((30 if i % 2 == 0 else 12.5) * math.sin(i * math.pi / 5), -138 - (30 if i % 2 == 0 else 12.5) * math.cos(i * math.pi / 5))
        for i in range(10)
    ]
    c.close_path()
    c.fill()
    a, al = arr(s)
    im = Image.fromarray((np.clip(a * al[..., None], 0, 1) * 255).astype(np.uint8))
    d = Image.new('L', (n, n), 0)
    text(d, (n / 2, n / 2 + 108), 'KOHSAR', b(52), track=9)
    m = np.asarray(d)[..., None] / 255.0
    save('drum.jpg', np.asarray(im) / 255.0 * (1 - m) + np.array([1, 0.9, 0.66]) * m, 92)
if want('glow'):  # glimpse of lit compartments for the carriages one never enters
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n
    base = np.array([0.20, 0.085, 0.03])
    w = np.exp(-(((x - 0.5) / 0.16) ** 2) - ((y - 0.40) / 0.20) ** 2)
    lamp = np.exp(-(((x - 0.5) / 0.05) ** 2) - ((y - 0.46) / 0.05) ** 2)
    c = base * (0.5 + 0.5 * (1 - y))[..., None] + np.array([1, 0.55, 0.2]) * w[..., None] * 0.55 + np.array([1, 0.78, 0.45]) * lamp[..., None] * 1.2
    seat = (ss(0.60, 0.62, y) * (ss(0.10, 0.13, x) * ss(0.34, 0.31, x) + ss(0.66, 0.69, x) * ss(0.90, 0.87, x)))[..., None]
    c = c * (1 - seat) + np.array([0.03, 0.10, 0.08]) * seat * (1 + w[..., None])
    wood = (np.abs((x * 4) % 1 - 0.5) > 0.485)[..., None]
    c *= 1 - 0.5 * wood
    save('glow.jpg', c, 88)
print({f: os.path.getsize(O + f) // 1024 for f in sorted(os.listdir(O))})
if want('parquet') or want('extra'):
    # herringbone oak laid from strips of the wood texture
    n = 1024
    w = np.asarray(Image.open(O + 'wood.jpg')).astype(np.float32) / 255
    r = np.random.default_rng(12)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    u = (x + y) / math.sqrt(2)
    v = (x - y) / math.sqrt(2)
    # classic herringbone on a square lattice: block W x 4W, computed in unrotated space, tile = 8W
    W = n // 16
    gx = np.floor(x / W).astype(int)
    gy = np.floor(y / W).astype(int)
    L = 4
    k = (gx - gy) % (2 * L)
    hor = k < L
    bx = np.where(hor, gx - k, gx)
    by = np.where(hor, gy, gy - (2 * L - 1 - k))
    lx = np.where(hor, x - bx * W, y - by * W)
    ly = np.where(hor, y - gy * W, x - gx * W)
    idd = ((bx % 16) * 31 + (by % 16) * 17 + hor * 7) % 997
    ou = (r.random(997) * n)[idd]
    ov = (r.random(997) * n)[idd]
    tn = (0.78 + 0.44 * r.random(997))[idd]
    U = ((lx * 1.5 + ou) % n).astype(int)
    V = ((ly * 1.3 + ov) % n).astype(int)
    c = w[V, U] * tn[..., None] * np.array([1.02, 0.92, 0.84])
    e = np.minimum(np.minimum(lx, L * W - lx), np.minimum(ly, W - ly))
    c *= ss(0, 2.6, e)[..., None] * 0.75 + 0.25
    save('parquet.jpg', c, 84)
if want('cloth') or want('extra'):
    # one small normal map for woven and pile fabrics (R,G) with a fleck channel (B)
    n = 256
    y, x = np.mgrid[0:n, 0:n]
    wv = np.sin(x * 2 * np.pi / 8) * np.where((y // 4) % 2, 1, -1) + np.sin(y * 2 * np.pi / 8) * np.where((x // 4) % 2, 1, -1)
    h = wv * 0.5 + fftn(n, 1.0, 71) * 0.35
    m = normal(h, 0.8)
    m[..., 2] = n01(fftn(n, 1.4, 72))
    save('cloth_n.jpg', m, 86)
