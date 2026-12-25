// mesh-view.js - the proof: left of a line the visitor can drag, the same scene is shown as bare triangles.
import * as THREE from 'three';

const VS =
  'varying vec3 vP;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';

export class MeshView {
  // hide: things that would only confuse here (sky, water, glass)
  constructor(renderer, lens, hide = []) {
    Object.assign(this, { r: renderer, lens, hide });
    this.uReach = { value: 14 }; // metres after which the lines fade
    this.clay = new THREE.ShaderMaterial({
      vertexShader: VS,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1.2,
      polygonOffsetUnits: 2,
      fragmentShader:
        'varying vec3 vP;void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;gl_FragColor=vec4(vec3(.105,.125,.150)*(.35+.55*dot(N,V)+.35*N.y),1.);}',
    });
    this.wire = new THREE.ShaderMaterial({
      vertexShader: VS,
      side: THREE.DoubleSide,
      wireframe: true,
      transparent: true,
      depthWrite: false,
      uniforms: { uReach: this.uReach },
      fragmentShader:
        'varying vec3 vP;uniform float uReach;void main(){float d=distance(vP,cameraPosition);gl_FragColor=vec4(vec3(.62,.86,1.12),.50*exp(-d/uReach)+.05);}',
    });
    this.dark = new THREE.Color(0.012, 0.018, 0.026);
  }
  // draws the left x pixels. Call it after the finished picture is on the screen.
  draw(scene, camera, x) {
    const r = this.r,
      t = this.lens.frame,
      back = r.getClearColor(new THREE.Color()),
      alpha = r.getClearAlpha(),
      was = this.hide.map((o) => o.visible);
    this.hide.forEach((o) => (o.visible = false));
    r.setClearColor(this.dark, 1);
    t.scissorTest = true;
    t.scissor.set(0, 0, x, this.lens.h);
    r.setRenderTarget(t);
    r.clear();
    scene.overrideMaterial = this.clay;
    r.render(scene, camera);
    scene.overrideMaterial = this.wire;
    const auto = r.autoClear;
    r.autoClear = false;
    r.render(scene, camera);
    r.autoClear = auto;
    scene.overrideMaterial = null;
    t.scissorTest = false;
    this.hide.forEach((o, i) => (o.visible = was[i]));
    r.setClearColor(back, alpha);
    this.lens.plain(x);
  }
}
