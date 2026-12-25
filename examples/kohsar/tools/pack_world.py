# Packs the baked valley into small PNG/JPEG files for the page.
import numpy as np, json, os
from PIL import Image

B = '../build/'
O = '../site/tex/'
rings = np.fromfile(B + 'rings.f32', '<f4')
NR = len(rings)
NA = 1024
h = np.fromfile(B + 'meshh.f32', '<f4').reshape(NR, NA)
lo, hi = float(h.min()) - 1, float(h.max()) + 1
q = np.round((h - lo) / (hi - lo) * 65535).astype(np.int64)


def save16(path, cols):  # each column array is stored as two 8-bit planes stacked below each other, delta coded along the row
    rows = []
    for c, bits in cols:
        c = c.astype(np.int64)
        d = np.diff(c, axis=1, prepend=0) & ((1 << bits) - 1)
        if bits == 16:
            rows += [(d >> 8) & 255, d & 255]
        else:
            rows.append(d & 255)
    im = np.concatenate(rows, 0).astype(np.uint8)
    Image.fromarray(im, 'L').save(path, compress_level=9)
    return im.shape, os.path.getsize(path)


print('heights', save16(O + 'heights.png', [(q, 16)]))
t = np.fromfile(B + 'trees.f32', '<f4').reshape(-1, 10)
n = len(t)
# near trees first, then sorted along a spiral so that deltas stay small
r = np.hypot(t[:, 0], t[:, 1])
key = np.floor(r / 40) * 1000 + np.degrees(np.arctan2(t[:, 1], t[:, 0])) + 180
t = t[np.argsort(key)]
W = 1024
pad = (-n) % W


def col(v, a, b, bits):
    return np.pad(np.round((np.clip(v, a, b) - a) / (b - a) * ((1 << bits) - 1)).astype(np.int64), (0, pad)).reshape(-1, W), bits


cols = [
    col(t[:, 0], -1500, 1500, 16),
    col(t[:, 1], -1500, 1500, 16),
    col(t[:, 2], -100, 500, 16),
    col(t[:, 3], 0, 32, 8),
    col(t[:, 4], 0, 2 * np.pi, 8),
    col(t[:, 5] * 16 + np.clip((t[:, 9] - 0.9) / 0.25, 0, 1) * 15, 0, 255, 8),
    col(t[:, 6], 0, 1, 8),
    col(t[:, 7], 0, 1, 8),
    col(t[:, 8], 0, 1, 8),
]
print('trees', n, save16(O + 'trees.png', cols))
cu = np.fromfile(B + 'curtain.u8', np.uint8).reshape(16, 4096)
Image.fromarray(cu, 'L').save(O + 'curtain.png')
print('curtain', os.path.getsize(O + 'curtain.png'))
im = Image.open(B + 'ground.ppm')
im.save(O + 'ground.jpg', quality=82, subsampling=1, optimize=True, progressive=True)
print('ground', im.size, os.path.getsize(O + 'ground.jpg') / 1e6)
rv = np.fromfile(B + 'river.f32', '<f4').reshape(-1, 4)
keep = np.hypot(rv[:, 0], rv[:, 1]) < 3500
rv = rv[keep]
json.dump(
    {
        'rings': [round(float(x), 2) for x in rings],
        'NA': NA,
        'lo': lo,
        'hi': hi,
        'trees': n,
        'river': [[round(float(a), 1) for a in p] for p in rv[::2]],
    },
    open(O + 'world.json', 'w'),
    separators=(',', ':'),
)
print('json', os.path.getsize(O + 'world.json'))
