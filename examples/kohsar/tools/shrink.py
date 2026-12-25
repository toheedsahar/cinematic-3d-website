# final web copies of the pictures; originals stay in build/src
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import os, shutil, sys
from PIL import Image, ImageFile

ImageFile.MAXBLOCK = 2**24
T = ROOT + 'site/tex/'
S = ROOT + 'build/src/'
Q = {
    'rock.jpg': 80,
    'rock_n.jpg': 78,
    'stone.jpg': 82,
    'stone_n.jpg': 78,
    'snow_n.jpg': 82,
    'ballast.jpg': 80,
    'ballast_n.jpg': 76,
    'wood.jpg': 84,
    'burl.jpg': 82,
    'carpet.jpg': 84,
    'parquet.jpg': 80,
    'cloth_n.jpg': 84,
    'drum.jpg': 88,
    'glow.jpg': 84,
    'ground.jpg': 80,
}
L = {'letters.png', 'plates.png', 'inlay.png'}
tot = 0
for f, q in Q.items():
    if os.path.exists(T + f):
        shutil.move(T + f, S + f)
    if not os.path.exists(S + f):
        continue
    im = Image.open(S + f).convert('RGB')
    o = T + f.replace('.jpg', '.webp')
    im.save(o, quality=q, method=6)
    print(f, os.path.getsize(S + f) // 1024, '->', os.path.getsize(o) // 1024)
    tot += os.path.getsize(o)
for f in L:
    if os.path.exists(T + f):
        shutil.move(T + f, S + f)
    im = Image.open(S + f)
    o = T + f.replace('.png', '.webp')
    im.save(o, quality=92, method=6, alpha_quality=95, lossless=(f == 'inlay.png'))
    print(f, os.path.getsize(S + f) // 1024, '->', os.path.getsize(o) // 1024)
    tot += os.path.getsize(o)
print('sum', tot // 1024)
