// steam.js - puffs of real rendered volume, relit from the sun every frame.
import * as THREE from 'three';
import { COMMON, U, SUN } from './gfx.js';
import { rng, lerp } from './kit.js';
export class Steam {
  constructor(tex, cap = 260) {
    this.cap = cap;
    this.p = [];
    this.r = rng(33);
    this.acc = 0;
    const G = new THREE.InstancedBufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    G.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of [
      ['a', 4],
      ['b', 4],
    ]) {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), s);
      t.setUsage(THREE.DynamicDrawUsage);
      G.setAttribute(k, t);
    }
    this.G = G;
    this.mesh = new THREE.Mesh(
      G,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...U, A: { value: tex.puff_a }, B: { value: tex.puff_b }, fire: { value: 0 } },
        vertexShader: `attribute vec4 a,b;varying vec2 vU,vC;varying vec3 vP,vR,vT,vF;varying vec3 vK;void main(){vec3 F=normalize(cameraPosition-a.xyz);vec3 R=normalize(cross(vec3(0.,1.,0.),F));vec3 T=cross(F,R);float c=cos(b.x),s=sin(b.x);vR=R*c+T*s;vT=T*c-R*s;vF=F;vC=position.xy;float k=floor(b.y);vU=(position.xy*.5+.5+vec2(mod(k,2.),1.-floor(k/2.)))*.5;vP=a.xyz+(vR*position.x+vT*position.y)*a.w;vK=vec3(b.z,b.w,fract(b.y));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
        fragmentShader:
          COMMON +
          `varying vec2 vU,vC;varying vec3 vP,vR,vT,vF,vK;uniform sampler2D A,B;uniform float fire;void main(){vec4 a=texture2D(A,vU),b=texture2D(B,vU);float er=vK.y*.70+.10*vK.z;float al=smoothstep(er,min(1.,er+.70),a.a)*vK.x;if(al<.004)discard;
        vec3 l=vec3(dot(SUN,vR),dot(SUN,vT),dot(SUN,vF));vec3 q=l*l;float e=(l.x>0.?a.r:a.g)*q.x+(l.y>0.?a.b:b.r)*q.y+(l.z>0.?b.g:b.b)*q.z;float amb=a.b*.5+(a.r+a.g+b.g)*.17;float sv=max(curtain(vP),smoothstep(6.,16.,vP.y)*.85);vec3 V=normalize(vP-cameraPosition);float mu=max(dot(V,SUN),0.);float ph=.66+1.1*pow(mu,4.)+1.9*pow(mu,22.)*(1.-a.a*.55);
        vec3 c=uSun*e*sv*ph*.62+(uSkyA*1.2+uWarmA*.25)*amb*1.5+vec3(3.,1.1,.3)*fire*vK.z*0.;c=air(c,vP);gl_FragColor=vec4(c*al,al);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }
  puff(pos, vel, size, life, dens) {
    if (this.p.length >= this.cap) this.p.shift();
    const r = this.r,
      j = size * 2.4,
      k = 0.55 + 1.1 * r() * r();
    this.p.push({
      x: pos.x + (r() - 0.5) * size * 0.6,
      y: pos.y,
      z: pos.z + (r() - 0.5) * size * 0.6,
      vx: vel.x + (r() - 0.5) * j,
      vy: vel.y * (0.72 + 0.56 * r()),
      vz: vel.z + (r() - 0.5) * j,
      s: size * (0.7 + 0.7 * r()),
      g: size * (0.55 + 1.9 * k * r()),
      t: 0,
      l: life * (0.8 + 0.4 * r()),
      rot: r() * 6.28,
      w: (r() - 0.5) * 0.5,
      k: Math.floor(r() * 4),
      d: dens * (0.7 + 0.3 * r()),
    });
  }
  step(dt, wind) {
    for (const q of this.p) {
      q.t += dt;
      const dr = Math.exp(-dt * 1.1);
      q.vx = lerp(wind.x, q.vx, dr);
      q.vz = lerp(wind.z, q.vz, dr);
      q.vy = lerp(0.75, q.vy, dr);
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.rot += q.w * dt;
    }
    this.p = this.p.filter((q) => q.t < q.l);
  }
  draw(camera) {
    const c = camera.position,
      L = this.p;
    for (const q of L) q.dd = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2;
    L.sort((a, b) => b.dd - a.dd);
    const A = this.G.attributes.a,
      B = this.G.attributes.b;
    L.forEach((q, i) => {
      const f = q.t / q.l,
        s = q.s + q.g * 2.6 * Math.pow(f, 0.62) * (q.l / 4),
        near = Math.min(1, Math.max(0, (Math.sqrt(q.dd) - s * 0.8) / (s * 1.2 + 0.5)));
      A.setXYZW(i, q.x, q.y, q.z, s);
      B.setXYZW(i, q.rot, q.k, q.d * Math.min(1, f * 14) * Math.pow(1 - f, 1.7) * near, f);
    });
    A.needsUpdate = B.needsUpdate = true;
    this.G.instanceCount = L.length;
  }
}
