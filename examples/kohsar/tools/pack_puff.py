# Packs the six light directions of every steam puff into two pictures for the page.
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, numpy as np, os
from PIL import Image

S = 256
A = np.zeros((S * 2, S * 2, 4), np.float32)
B = A.copy()


def rd(p, k):
    im = bpy.data.images.load(ROOT + f'build/puff/{p}_{k}.exr')
    im.colorspace_settings.name = 'Non-Color'
    a = np.empty(S * S * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(S, S, 4)[::-1]
    return a[..., 0], a[..., 3]


for p in range(4):
    y, x = (p // 2) * S, (p % 2) * S
    L = {k: rd(p, k) for k in ('right', 'left', 'top', 'bottom', 'front', 'back')}
    al = L['front'][1]
    un = lambda k: np.where(al > 1e-3, L[k][0] / np.maximum(al, 1e-3), 0)
    A[y : y + S, x : x + S] = np.dstack([un('right'), un('left'), un('top'), al])
    B[y : y + S, x : x + S] = np.dstack([un('bottom'), un('front'), un('back'), al])
    print(
        p,
        'alpha max %.2f' % al.max(),
        'edge %.3f' % max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()),
        {k: round(float(un(k)[al > 0.3].mean()), 2) for k in L},
    )
m = float(max(np.percentile(A[..., :3][A[..., 3] > 0.3], 99.5), np.percentile(B[..., :3][B[..., 3] > 0.3], 99.5)))
print('white level', m)


def sv(X, n):
    im = Image.fromarray((np.clip(np.dstack([X[..., :3] / m, X[..., 3]]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    im.save(ROOT + 'site/tex/' + n, quality=82, alpha_quality=88, method=6, exact=True)


sv(A, 'puff_a.webp')
sv(B, 'puff_b.webp')
print([os.path.getsize(ROOT + 'site/tex/' + n) // 1024 for n in ('puff_a.webp', 'puff_b.webp')], 'KB')
Image.fromarray((np.clip(np.dstack([A[..., 0], A[..., 2], B[..., 2]]) / m * A[..., 3:], 0, 1) * 255).astype(np.uint8)).save(ROOT + 'build/puff.jpg')
