# shared helpers: bring the page's geometry into Blender
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, json, numpy as np

B = ROOT + 'build/'
ALB = {
    'wood': (0.17, 0.075, 0.035),
    'burl': (0.24, 0.10, 0.042),
    'girih': (0.28, 0.13, 0.06),
    'medal': (0.28, 0.13, 0.06),
    'velvetG': (0.012, 0.09, 0.06),
    'velvetpanel': (0.012, 0.09, 0.06),
    'velvetR': (0.27, 0.008, 0.016),
    'velvetB': (0.012, 0.12, 0.17),
    'velvetY': (0.55, 0.20, 0.015),
    'linen': (0.80, 0.74, 0.64),
    'carpet': (0.16, 0.02, 0.02),
    'rug': (0.16, 0.02, 0.02),
    'parquet': (0.12, 0.05, 0.025),
    'cream': (0.78, 0.66, 0.45),
    'brass': (0.55, 0.40, 0.20),
    'gold': (0.55, 0.38, 0.18),
    'silver': (0.6, 0.58, 0.55),
    'mirror': (0.6, 0.6, 0.6),
    'onyx': (0.06, 0.20, 0.10),
    'porcelain': (0.85, 0.82, 0.76),
    'petal': (0.4, 0.01, 0.02),
    'petalb': (0.85, 0.66, 0.42),
    'leaf': (0.02, 0.08, 0.02),
    'anaar': (0.30, 0.01, 0.015),
    'tea': (0.2, 0.03, 0.005),
    'leather': (0.12, 0.03, 0.012),
    'paper': (0.8, 0.72, 0.55),
    'nameplate': (0.05, 0.04, 0.03),
    'shade': (0.75, 0.62, 0.42),
    'opal': (0.8, 0.75, 0.65),
    'cove': (0.8, 0.7, 0.5),
    'red': (0.22, 0.006, 0.010),
    'cream_': (0.7, 0.6, 0.4),
    'black': (0.01, 0.01, 0.012),
    'steel': (0.5, 0.5, 0.5),
    'roof': (0.12, 0.11, 0.10),
    'snow': (0.85, 0.89, 0.95),
}


def geo(name):
    h = json.load(open(B + f'geo_{name}.json'))
    d = np.fromfile(B + f'geo_{name}.bin', np.uint8)
    g = lambda r, t: np.frombuffer(d[r[0] : r[0] + r[1] * 4].tobytes(), t)
    return h, {
        m: {
            'pos': g(p['pos'], '<f4').reshape(-1, 3),
            'nrm': g(p['nrm'], '<f4').reshape(-1, 3),
            'uv': g(p['uv'], '<f4').reshape(-1, 2),
            'uv2': g(p['uv2'], '<f4').reshape(-1, 2) if p['uv2'] else None,
            'idx': g(p['idx'], '<u4').reshape(-1, 3).astype(np.int64),
        }
        for m, p in h['parts'].items()
    }


def zup(a):
    return np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)


def make(name, parts, mats, uv2=True, coll=None):
    P = []
    N = []
    U = []
    V = []
    I = []
    MI = []
    o = 0
    names = []
    for i, (m, p) in enumerate(parts.items()):
        n = len(p['pos'])
        P.append(zup(p['pos']))
        N.append(zup(p['nrm']))
        U.append(p['uv'])
        V.append(p['uv2'] if p['uv2'] is not None else p['uv'] * 0)
        I.append(p['idx'] + o)
        MI.append(np.full(len(p['idx']), i))
        o += n
        names.append(m)
    P = np.concatenate(P)
    N = np.concatenate(N)
    U = np.concatenate(U)
    V = np.concatenate(V)
    I = np.concatenate(I)
    MI = np.concatenate(MI)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', P.astype(np.float32).ravel())
    me.loops.add(I.size)
    me.loops.foreach_set('vertex_index', I.ravel().astype(np.int32))
    me.polygons.add(len(I))
    me.polygons.foreach_set('loop_start', np.arange(0, I.size, 3, dtype=np.int32))
    me.polygons.foreach_set('material_index', MI.astype(np.int32))
    a = me.uv_layers.new(name='tile')
    a.data.foreach_set('uv', U[I.ravel()].astype(np.float32).ravel())
    if uv2:
        b = me.uv_layers.new(name='light')
        b.data.foreach_set('uv', V[I.ravel()].astype(np.float32).ravel())
    for m in names:
        me.materials.append(mats(m))
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    try:
        me.normals_split_custom_set_from_vertices([tuple(x) for x in N])
    except Exception as e:
        print('normals', e)
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob
