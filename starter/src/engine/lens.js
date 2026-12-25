// lens.js - the camera's glass and film: soft glow around bright things, a film-like tone curve, darker corners, a little grain.
import * as THREE from 'three';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DOWN = /* glsl */ `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;
vec3 s(float x,float y){vec3 c=min(texture2D(t,vUv+px*vec2(x,y)).rgb,vec3(40.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))):c;}
void main(){vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+s(0.,0.)*.125;
if(first>.5)c/=max(1.-max(c.r,max(c.g,c.b)),.02);gl_FragColor=vec4(c,1.);}`;
const UP = /* glsl */ `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,vUv+px*vec2(x,y)).rgb;}
void main(){gl_FragColor=vec4((s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625)*.86,1.);}`;
const FILM = /* glsl */ `varying vec2 vUv;uniform sampler2D t,b;uniform float exposure,bloom,corners,grain,time;
// AgX: keeps bright lamps and orange skies from turning into flat yellow
vec3 film(vec3 v){const mat3 i=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);const mat3 o=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
v=mat3(.627403896,.069097289,.016391439,.329283038,.919540395,.088013308,.043313065,.011362316,.895595253)*v;v=clamp((log2(max(i*v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,c=a*a;v=15.5*c*a-40.14*c*v+31.96*c-6.868*a*v+.4298*a+.1191*v-.00232;
v=pow(max(v,0.),vec3(1.30));v=mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.20);v=pow(max(o*v,0.),vec3(2.2));return clamp(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*v,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=mix(texture2D(t,vUv).rgb,texture2D(b,vUv).rgb*.27,bloom);c*=1.-corners*smoothstep(.22,.95,length(vUv-.5));
c=pow(film(c*exposure),vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(time)*vec2(91.7,37.1))-.5)*grain;gl_FragColor=vec4(c,1.);}`;

export class Lens {
  constructor(renderer, samples = 4) {
    this.r = renderer;
    this.samples = samples;
    this.levels = [];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.quad);
    const pass = (fs, u, o = {}) =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: fs,
        uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        ...o,
      });
    this.down = pass(DOWN, { t: null, px: new THREE.Vector2(), first: 0 });
    this.up = pass(
      UP,
      { t: null, px: new THREE.Vector2() },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
    );
    this.film = pass(FILM, { t: null, b: null, exposure: 1, bloom: 0.1, corners: 0.4, grain: 0.022, time: 0 });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
  }
  size(w, h) {
    this.w = w;
    this.h = h;
    [this.frame, ...this.levels].forEach((t) => t && t.dispose());
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.frame = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.samples });
    this.levels = [];
    for (let i = 0, a = w, b = h; i < 6; i++)
      this.levels.push(
        new THREE.WebGLRenderTarget((a = Math.max(2, a >> 1)), (b = Math.max(2, b >> 1)), { ...o, depthBuffer: false }),
      );
  }
  pass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  // this.frame holds the finished scene in full brightness; put it on the screen
  develop(time) {
    const r = this.r,
      auto = r.autoClear,
      D = this.down.uniforms,
      U = this.up.uniforms,
      L = this.levels,
      F = this.film.uniforms;
    r.autoClear = false;
    let src = this.frame;
    L.forEach((l, i) => {
      D.t.value = src.texture;
      D.px.value.set(1 / src.width, 1 / src.height);
      D.first.value = i ? 0 : 1;
      this.pass(this.down, l);
      src = l;
    });
    for (let i = L.length - 1; i > 0; i--) {
      U.t.value = L[i].texture;
      U.px.value.set(1 / L[i].width, 1 / L[i].height);
      this.pass(this.up, L[i - 1]);
    }
    F.t.value = this.frame.texture;
    F.b.value = L[0].texture;
    F.time.value = time;
    this.pass(this.film, null);
    r.autoClear = auto;
  }
  // only the left x pixels, without glow: used by the mesh view
  plain(x) {
    const r = this.r,
      auto = r.autoClear,
      F = this.film.uniforms,
      keep = [F.bloom.value, F.exposure.value, F.corners.value];
    F.t.value = this.frame.texture;
    F.b.value = this.black;
    F.bloom.value = 0;
    F.exposure.value = 1.1;
    F.corners.value = 0.2;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setScissor(0, 0, x, this.h);
    this.pass(this.film, null);
    r.setScissorTest(false);
    r.autoClear = auto;
    [F.bloom.value, F.exposure.value, F.corners.value] = keep;
  }
}
