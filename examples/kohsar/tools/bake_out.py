# sky shadow (ambient light) for the outside of the train and the bridge
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, sys, time, json, numpy as np, pyoidn, os

sys.path.insert(0, HERE)
import blendlib as L
from PIL import Image
from scipy import ndimage as nd

for name in sys.argv[1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    c.max_bounces = 3
    c.samples = 40
    h, parts = L.geo('o_' + name)
    S = h['S']
    img = bpy.data.images.new('lm', S, S, float_buffer=True, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    MM = {}

    def mat(m):
        if m in MM:
            return MM[m]
        q = bpy.data.materials.new(m)
        q.use_nodes = True
        nt = q.node_tree
        nt.nodes.clear()
        o = nt.nodes.new('ShaderNodeOutputMaterial')
        d = nt.nodes.new('ShaderNodeBsdfDiffuse')
        a = 0.75 if m == 'snow' else 0.25
        d.inputs[0].default_value = (a, a, a, 1)
        nt.links.new(d.outputs[0], o.inputs[0])
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        nt.nodes.active = t
        MM[m] = q
        return q

    ob = L.make('o', {k: v for k, v in parts.items() if k != 'glass'}, mat)
    ob.data.uv_layers.active_index = 1
    ob.data.uv_layers['light'].active_render = True
    if name != 'bridge':  # track bed, and a rough stand-in for wheels
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -0.2))
        g = bpy.context.object
        g.scale = (40, 5.0, 1)
        g.data.materials.append(mat('ground'))
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    mr = nt.nodes.new('ShaderNodeMapRange')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    nt.links.new(sp.outputs[2], mr.inputs[0])
    mr.inputs[1].default_value = -0.2
    mr.inputs[2].default_value = 0.35
    mr.inputs[3].default_value = 0.42
    mr.inputs[4].default_value = 1.05
    nt.links.new(mr.outputs[0], bg.inputs[0])
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    a = np.empty(S * S * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(S, S, 4)[..., :3].copy()
    cov = a.sum(-1) > 0
    near = nd.distance_transform_edt(~cov, return_distances=False, return_indices=True)
    d = pyoidn.denoise(np.ascontiguousarray(a[near[0], near[1]]), hdr=True)[near[0], near[1]][..., 0]
    Image.fromarray((np.clip(d, 0, 1) * 255 + 0.5).astype(np.uint8), 'L').save(f'../site/tex/ao_{name}.webp', quality=80, method=6)
    print(name, '%.0fs' % (time.time() - t), 'mean %.2f' % d[cov].mean(), os.path.getsize(f'../site/tex/ao_{name}.webp') // 1024, 'KB', flush=True)
