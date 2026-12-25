# Denoises the raw bakes chart by chart and packs lamps / left / right daylight into one picture.
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import numpy as np, sys, json, os, pyoidn
from PIL import Image
from scipy import ndimage as nd

B = ROOT + 'build/'
LAMP, SKY = 6.0, 1.6
for name in sys.argv[1:]:
    h = json.load(open(B + f'geo_{name}.json'))
    L = {t: np.load(B + f'raw_{name}_{t}.npy').astype(np.float32) for t in ('lamp', 'left', 'right')}
    S = L['lamp'].shape[0]
    k = S / 2048
    ids = np.zeros((S, S), np.int32)
    for i, (x, y, w, hh, _) in enumerate(h['rects']):
        ids[int(np.floor(y * k)) : int(np.ceil((y + hh) * k)), int(np.floor(x * k)) : int(np.ceil((x + w) * k))] = i + 1
    cov = sum(l.sum(-1) for l in L.values()) > 0
    ids[~cov] = 0
    print(name, S, 'covered %.0f%%' % (cov.mean() * 100))
    near = nd.distance_transform_edt(~cov, return_distances=False, return_indices=True)
    r = np.random.default_rng(1)
    pal = r.random((len(h['rects']) + 1, 3)).astype(np.float32)
    al = pal[ids[near[0], near[1]]]
    nn = r.normal(size=pal.shape).astype(np.float32)
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    no = nn[ids[near[0], near[1]]]
    out = []
    for t in ('lamp', 'left', 'right'):
        c = L[t][near[0], near[1]]
        c = np.maximum(c, 0)
        d = pyoidn.denoise(np.ascontiguousarray(c), np.ascontiguousarray(al), np.ascontiguousarray(no), hdr=True, clean_aux=True)
        d = d[near[0], near[1]]
        v = (d @ np.array([0.55, 0.32, 0.13] if t == 'lamp' else [0.33, 0.34, 0.33], np.float32)) * np.pi
        print(' ', t, 'percentiles 50/90/99/99.9', np.percentile(v[cov], [50, 90, 99, 99.9]).round(2))
        out.append(np.sqrt(np.clip(v / (LAMP if t == 'lamp' else SKY), 0, 1)))
    im = Image.fromarray((np.dstack(out) * 255 + 0.5).astype(np.uint8))
    if S < 2048:
        im = im.resize((2048, 2048), Image.BILINEAR)
    im.save(f'../site/tex/light_{name}.webp', quality=int(os.environ.get('WQ', '88')), method=5)
    im.resize((1024, 1024)).save(B + f'light_{name}.jpg')
    print('  webp', os.path.getsize(f'../site/tex/light_{name}.webp') // 1024, 'KB')
