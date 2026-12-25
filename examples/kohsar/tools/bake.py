# Bakes three separate lights (lamps, left windows, right windows) into the light map of one carriage with Cycles.
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, sys, time, math, numpy as np

sys.path.insert(0, HERE)
import blendlib as L

name = sys.argv[1]
S = int(sys.argv[2])
spp = [int(x) for x in sys.argv[3].split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
c = sc.cycles
c.device = 'CPU'
c.max_bounces = 7
c.diffuse_bounces = 6
c.glossy_bounces = 1
c.sample_clamp_indirect = 4
c.caustics_reflective = c.caustics_refractive = False
c.use_adaptive_sampling = False
img = bpy.data.images.new('lm', S, S, float_buffer=True, alpha=False)
img.colorspace_settings.name = 'Non-Color'
MM = {}
EM = {}


def mat(m, bake=True):
    k = m.split('|')[0]
    key = (k, bake)
    if key in MM:
        return MM[key]
    q = bpy.data.materials.new(k + ('' if bake else '_s'))
    q.use_nodes = True
    nt = q.node_tree
    nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    d = nt.nodes.new('ShaderNodeBsdfDiffuse')
    d.inputs[0].default_value = (*(L.ALB.get(k, (0.3, 0.3, 0.3)) if bake else (0.03, 0.03, 0.03)), 1)
    if k in ('shade', 'cove') and bake:
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value = (1, 1, 1, 1)
        e.inputs[1].default_value = 0
        a = nt.nodes.new('ShaderNodeAddShader')
        nt.links.new(d.outputs[0], a.inputs[0])
        nt.links.new(e.outputs[0], a.inputs[1])
        nt.links.new(a.outputs[0], o.inputs[0])
        EM[k] = e
    else:
        nt.links.new(d.outputs[0], o.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img
    nt.nodes.active = t
    MM[key] = q
    return q


h, parts = L.geo(name)
skip = ('crystal', 'etched', 'opal', 'glass', 'tea')
base = {k: v for k, v in parts.items() if k.split('|')[0] not in skip}
ob = L.make('room', base, mat)
_, s = L.geo(name + '_shell')
s = {
    k: v
    for k, v in s.items()
    if k not in ('glass', 'darkglass', 'letters') and not k.startswith('num') and k not in ('black', 'steel', 'snow', 'bellows')
}
L.make('shell', s, lambda m: mat(m, False), False)
_, r = L.geo(name + '_roof')
L.make('roof', r, lambda m: mat(m, False), False)
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
bg.inputs[1].default_value = 0
lights = []
for x, y, z, p, rad in h['lights']:
    l = bpy.data.lights.new('p', 'POINT')
    l.energy = p * 10
    l.shadow_soft_size = max(rad, 0.03)
    q = bpy.data.objects.new('p', l)
    q.location = (x, -z, y)
    sc.collection.objects.link(q)
    lights.append(q)
# daylight from one side only: sky above, snow below
tc = nt.nodes.new('ShaderNodeTexCoord')
sp = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Generated'], sp.inputs[0])
side = nt.nodes.new('ShaderNodeMath')
side.operation = 'MULTIPLY'
nt.links.new(sp.outputs[1], side.inputs[0])
side.inputs[1].default_value = 1
sm = nt.nodes.new('ShaderNodeMapRange')
sm.interpolation_type = 'SMOOTHSTEP'
nt.links.new(side.outputs[0], sm.inputs[0])
sm.inputs[1].default_value = -0.05
sm.inputs[2].default_value = 0.25
el = nt.nodes.new('ShaderNodeMapRange')
nt.links.new(sp.outputs[2], el.inputs[0])
el.inputs[1].default_value = -0.3
el.inputs[2].default_value = 0.4
el.inputs[3].default_value = 0.42
el.inputs[4].default_value = 1.0
mu = nt.nodes.new('ShaderNodeMath')
mu.operation = 'MULTIPLY'
nt.links.new(sm.outputs[0], mu.inputs[0])
nt.links.new(el.outputs[0], mu.inputs[1])
nt.links.new(mu.outputs[0], bg.inputs[0])
ob.data.uv_layers.active_index = 1
ob.data.uv_layers['light'].active_render = True
bpy.context.view_layer.objects.active = ob
ob.select_set(True)


def run(tag, n):
    t = time.time()
    c.samples = n
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    a = np.empty(S * S * 4, np.float32)
    img.pixels.foreach_get(a)
    np.save(L.B + f'raw_{name}_{tag}.npy', a.reshape(S, S, 4)[..., :3].astype(np.float16))
    print(name, tag, '%.0fs' % (time.time() - t), 'mean', a.reshape(-1, 4)[:, :3].mean(), flush=True)


if spp[0]:
    EM['shade'].inputs[1].default_value = 17
    EM['cove'].inputs[1].default_value = 9
    run('lamp', spp[0])
    EM['shade'].inputs[1].default_value = 0
    EM['cove'].inputs[1].default_value = 0
for q in lights:
    q.hide_render = True
bg.inputs[1].default_value = 1
if spp[1]:
    side.inputs[1].default_value = 1
    run('left', spp[1])  # Blender +y is the kit's -z: the left side of the train
if spp[2]:
    side.inputs[1].default_value = -1
    run('right', spp[2])
