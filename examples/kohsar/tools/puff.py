# Steam puffs as real volumes, lit from six sides, so the page can relight them from any sun angle.
import os

HERE = os.path.dirname(os.path.abspath(__file__))  # this folder
ROOT = os.path.dirname(HERE) + '/'  # examples/kohsar/
import bpy, math, time, os
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
S = 256
OUT = ROOT + 'build/puff/'
os.makedirs(OUT, exist_ok=True)
bpy.ops.mesh.primitive_cube_add(size=2.0)
cube = bpy.context.object
cube.scale = (1.15, 1.15, 1.15)
m = bpy.data.materials.new('v')
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
N = nt.nodes.new
L = nt.links.new
out = N('ShaderNodeOutputMaterial')
vol = N('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = (0.97, 0.97, 0.97, 1)
vol.inputs['Anisotropy'].default_value = 0.15
tc = N('ShaderNodeTexCoord')
off = N('ShaderNodeVectorMath')
off.operation = 'ADD'
L(tc.outputs['Object'], off.inputs[0])
n1 = N('ShaderNodeTexNoise')
n1.inputs['Scale'].default_value = 1.7
n1.inputs['Detail'].default_value = 7
n1.inputs['Roughness'].default_value = 0.58
n1.inputs['Distortion'].default_value = 0.35
L(off.outputs[0], n1.inputs['Vector'])
ln = N('ShaderNodeVectorMath')
ln.operation = 'LENGTH'
L(tc.outputs['Object'], ln.inputs[0])
# density = smooth( 0.62 - radius + (noise-.5)*k )
a = N('ShaderNodeMath')
a.operation = 'MULTIPLY_ADD'
L(n1.outputs[0], a.inputs[0])
a.inputs[1].default_value = 1.75
a.inputs[2].default_value = -0.875 + 0.60
b = N('ShaderNodeMath')
b.operation = 'SUBTRACT'
L(a.outputs[0], b.inputs[0])
L(ln.outputs['Value'], b.inputs[1])
c = N('ShaderNodeMapRange')
c.interpolation_type = 'SMOOTHSTEP'
L(b.outputs[0], c.inputs['Value'])
c.inputs['From Min'].default_value = 0
c.inputs['From Max'].default_value = 0.38
c.inputs['To Min'].default_value = 0
c.inputs['To Max'].default_value = 9.5
L(c.outputs[0], vol.inputs['Density'])
L(vol.outputs[0], out.inputs['Volume'])
cube.data.materials.append(m)
cam = bpy.data.cameras.new('c')
cam.type = 'ORTHO'
cam.ortho_scale = 2.3
co = bpy.data.objects.new('c', cam)
co.location = (0, 0, 6)
sc.collection.objects.link(co)
sc.camera = co
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0
sl = bpy.data.lights.new('s', 'SUN')
sl.energy = 6.0
sl.angle = 0.25
so = bpy.data.objects.new('s', sl)
sc.collection.objects.link(so)
sc.render.resolution_x = sc.render.resolution_y = S
sc.render.film_transparent = True
sc.cycles.samples = 40
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
sc.cycles.volume_bounces = 5
sc.view_settings.view_transform = 'Raw'
sc.render.image_settings.file_format = 'OPEN_EXR'
sc.render.image_settings.color_mode = 'RGBA'
from mathutils import Vector

dirs = {'right': (1, 0, 0), 'left': (-1, 0, 0), 'top': (0, 1, 0), 'bottom': (0, -1, 0), 'front': (0, 0, 1), 'back': (0, 0, -1)}
t0 = time.time()
for p, o in enumerate([(3.1, 1.7, 0.4), (9.4, -4.2, 2.2), (-6.3, 7.9, 5.1), (14.2, 3.3, -8.8)]):
    off.inputs[1].default_value = o
    for k, d in dirs.items():
        so.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
        sc.render.filepath = OUT + f'{p}_{k}.exr'
        bpy.ops.render.render(write_still=True)
    print('puff', p, time.time() - t0, flush=True)
