// gfx.js - light, air and lens: shared shader code, the shadow map, and the final image pass.
import * as THREE from 'three';
export const SUN = (() => {
  const az = (-43 * Math.PI) / 180,
    el = (11.5 * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
})();
const v3 = (v) => `vec3(${v.x.toFixed(6)},${v.y.toFixed(6)},${v.z.toFixed(6)})`;
export const U = {
  tCurtain: { value: null },
  tShadow: { value: null },
  uShadowM: { value: new THREE.Matrix4() },
  uShadowT: { value: new THREE.Vector3(1 / 2048, 1.6, 0.06) },
  uTime: { value: 0 },
  uSun: { value: new THREE.Color(1.0, 0.6, 0.27).multiplyScalar(5.2) },
  uSkyA: { value: new THREE.Color(0.27, 0.4, 0.68).multiplyScalar(0.92) },
  uWarmA: { value: new THREE.Color(1.0, 0.6, 0.32).multiplyScalar(0.42) },
  uHaze: { value: 1 },
  uClay: { value: 0 },
  uWire: { value: 70 },
};

export const COMMON = /* glsl */ `
#define SUN ${v3(SUN)}
#define TAU 6.2831853
uniform sampler2D tCurtain; uniform highp sampler2DShadow tShadow; uniform mat4 uShadowM; uniform vec3 uShadowT; uniform float uTime, uHaze; uniform vec3 uSun, uSkyA, uWarmA;
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// sunlight that gets past mountains and trees to a point near the rails: slide the point along the sun ray onto the baked curtain
float curtain(vec3 p){float r=length(p.xz),sn=dot(SUN.xz,p.xz/r);float t=abs(sn)>.12?clamp((${(220).toFixed(1)}-r)/sn,-9.,9.):0.;vec3 q=p+SUN*t;return texture2D(tCurtain,vec2(atan(-q.z,q.x)/TAU,clamp((q.y-.3)/5.7,.03,.97))).r;}
// shadow of the train on itself, on the bridge and on the snow
float trainShadow(vec3 p,vec3 n,float soft){vec4 c=uShadowM*vec4(p+n*uShadowT.z,1.);vec3 s=c.xyz*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;
  float a=hash12(gl_FragCoord.xy)*TAU;float sh=0.;for(int i=0;i<6;i++){float q=sqrt((float(i)+.5)/6.),b=a+float(i)*2.399963;sh+=texture(tShadow,vec3(s.xy+vec2(cos(b),sin(b))*q*uShadowT.x*uShadowT.y*soft,s.z));}return sh/6.;}
vec3 haze(vec3 v){float mu=dot(v,SUN),w=pow(clamp(mu*.5+.5,0.,1.),8.);vec3 c=mix(vec3(.30,.40,.60),vec3(1.22,.64,.29),w);c+=vec3(1.5,.78,.30)*pow(max(mu,0.),18.)*.55;return c*(1.-.22*smoothstep(.05,.6,v.y));}
vec3 air(vec3 col,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);v/=d;float y0=cameraPosition.y,y1=wp.y,dy=y1-y0;
  float h1=210.,h2=17.;float a1=abs(dy)<.5?exp(-(y0+66.)/h1):h1*(exp(-(y0+66.)/h1)-exp(-(y1+66.)/h1))/dy;float a2=abs(dy)<.5?exp(-max(y0+64.,0.)/h2):h2*(exp(-max(y0+64.,0.)/h2)-exp(-max(y1+64.,0.)/h2))/dy;
  float mu=max(dot(v,SUN),0.);float od=d*(a1*.00034+a2*.0022)*uHaze*(1.+.7*mu*mu*mu);float f=1.-exp(-od);return mix(col,haze(v),f);}
`;
// ---- fog in every built-in material becomes the same air
const C = THREE.ShaderChunk;
C.fog_pars_vertex = `varying vec3 vWP; varying vec3 vWN;`;
C.fog_vertex = `vec4 wpF=vec4(transformed,1.);vec3 wnF=normal;\n#ifdef USE_INSTANCING\nwpF=instanceMatrix*wpF;wnF=mat3(instanceMatrix)*wnF;\n#endif\nvWP=(modelMatrix*wpF).xyz;vWN=normalize(mat3(modelMatrix)*wnF);`;
C.fog_pars_fragment = `varying vec3 vWP; varying vec3 vWN;\n` + COMMON;
C.fog_fragment = `gl_FragColor.rgb = air(gl_FragColor.rgb, vWP);`;

// ---- a standard material that knows the curtain, the train shadow, and a baked light map.
// lm: {tex, mode:'ao'|'room', u:{...}} room maps hold lamp light (r) and sky light from the left (g) and right (b) windows
export function litMaterial(params, o = {}) {
  const Cls = o.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial,
    m = new Cls(params);
  m.fog = true;
  if (o.lm) {
    m.lightMap = o.lm;
  }
  const un = o.u || {};
  m.userData.o = o;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, un);
    if (o.lm) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n');
    let f = s.fragmentShader;
    const head =
      (o.pars || '') +
      (o.room ? 'uniform vec3 uLamp,uLeft,uRight,uBounce,uBoxMin,uBoxMax,uBoxC;uniform mat4 uCar,uCarI;' : '') +
      (o.hall ? 'uniform sampler2D tHall; uniform vec3 uHallC; bool gHall=false;' : '') +
      '\n';
    f = f
      .replace('#include <fog_pars_fragment>', '')
      .replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>\n' + head + 'float gSun=0.; float gLum=1.;');
    if (o.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.metal);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emissive) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emissive);
    // direct sun
    let lb = C.lights_fragment_begin.replace(
      'getDirectionalLightInfo( directionalLight, directLight );',
      `getDirectionalLightInfo( directionalLight, directLight ); { vec3 wn=normalize(vWN)*(gl_FrontFacing?1.:-1.); gSun=dot(wn,SUN)>-.2?curtain(vWP)*trainShadow(vWP,wn,1.):0.; directLight.color*=gSun${o.room ? '*vec3(1.7,1.95,2.35)' : ''}; }`,
    );
    f = f.replace('#include <lights_fragment_begin>', lb);
    // baked light
    let mp = C.lights_fragment_maps;
    if (o.room) {
      mp = mp.replace(
        'irradiance += lightMapIrradiance;',
        `vec3 q=lightMapTexel.rgb*lightMapTexel.rgb; float l0=max(q.r*${(o.lampMax || 4).toFixed(2)},${(o.floor || 0).toFixed(2)}); vec3 lamp=uLamp*(mix(vec3(1.03,.88,.74),vec3(1.),smoothstep(.0,1.1,l0))*l0+.045); vec3 dayl=(q.g*uLeft+q.b*uRight)*${(o.skyMax || 1).toFixed(2)}; irradiance += lamp+dayl+uBounce*(.35+.65*lightMapTexel.r)*(.25+q.g+q.b); gLum=clamp(dot(irradiance,vec3(.33))*${(o.occ || 1.6).toFixed(2)},0.,1.);`,
      );
      mp = mp.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, '');
      mp = mp
        .replace(/radiance \+= iblRadiance;/, 'radiance += iblRadiance*(.12+.88*gLum);')
        .replace(/clearcoatRadiance \+= getIBLRadiance\( ([^)]*) \);/, 'clearcoatRadiance += getIBLRadiance( $1 )*(.15+.85*gLum);');
      f = f.replace(
        '#include <envmap_physical_pars_fragment>',
        C.envmap_physical_pars_fragment.replace(
          'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
          `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
        { vec3 lp=(uCarI*vec4(vWP,1.)).xyz, ld=mat3(uCarI)*reflectVec, b0=uBoxMin, b1=uBoxMax, eye=uBoxC;${o.hall ? ' gHall=lp.z<-.6; if(gHall){b0=vec3(-10.8,uBoxMin.y,-1.42);b1=vec3(10.8,uBoxMax.y,-.6);eye=uHallC;}' : ''} vec3 a=(b1-lp)/ld, b=(b0-lp)/ld, t=max(a,b); float k=min(min(t.x,t.y),t.z); reflectVec=normalize(lp+ld*max(k,0.)-eye); }`,
        ),
      );
      if (o.hall)
        f = f.replace(
          'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
          'vec4 envMapColor = gHall ? textureCubeUV( tHall, envMapRotation * reflectVec, roughness ) : textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
        );
    } else if (o.lm)
      mp = mp
        .replace('irradiance += lightMapIrradiance;', 'gLum=min(pow(lightMapTexel.r,.72)*1.24,1.08);')
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += getIBLIrradiance( geometryNormal )*gLum;')
        .replace(/radiance \+= iblRadiance;/, 'radiance += iblRadiance*(.15+.85*gLum);')
        .replace(/clearcoatRadiance \+= getIBLRadiance\( ([^)]*) \);/, 'clearcoatRadiance += getIBLRadiance( $1 )*(.2+.8*gLum);');
    f = f.replace('#include <lights_fragment_maps>', mp);
    if (o.out) f = f.replace('#include <opaque_fragment>', o.out + '\n#include <opaque_fragment>');
    s.fragmentShader = f;
    if (o.vert)
      s.vertexShader = s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vert)
        .replace('void main() {', (o.vpars || '') + '\nvoid main() {');
  };
  m.customProgramCacheKey = () =>
    JSON.stringify([
      o.physical,
      !!o.lm,
      o.room,
      o.color,
      o.rough,
      o.metal,
      o.normal,
      o.emissive,
      o.out,
      o.vert,
      o.pars,
      o.glassSun,
      o.lampMax,
      o.skyMax,
      o.occ,
      o.hall,
      o.floor,
    ]);
  return m;
}

// ---- one orthographic depth map that follows whatever the camera is looking at
export class SunShadow {
  constructor(size) {
    this.size = size;
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare;
    d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, depthBuffer: true, stencilBuffer: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
    this.cam.layers.set(3);
    this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.mat.fog = false;
    U.tShadow.value = d;
    this.m = new THREE.Matrix4();
  }
  render(renderer, scene, center, half, depth = 160) {
    const c = this.cam,
      tx = (2 * half) / this.size;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.near = 1;
    c.far = depth * 2;
    c.position.copy(center).addScaledVector(SUN, depth);
    c.up.set(0, 1, 0);
    c.lookAt(center);
    c.updateMatrixWorld();
    // keep the texel grid still in light space
    const o = new THREE.Vector3().applyMatrix4(c.matrixWorldInverse),
      dx = o.x - Math.round(o.x / tx) * tx,
      dy = o.y - Math.round(o.y / tx) * tx;
    c.translateX(dx);
    c.translateY(dy);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    U.uShadowM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    U.uShadowT.value.set(1 / this.size, Math.max(1.2, 0.035 / tx), Math.min(0.09, tx * 1.4));
    const t = renderer.getRenderTarget(),
      bg = scene.background;
    scene.overrideMaterial = this.mat;
    scene.background = null;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, c);
    scene.overrideMaterial = null;
    scene.background = bg;
    renderer.setRenderTarget(t);
  }
}

// ---- lens: multisampled HDR frame, soft bloom pyramid, light shafts, film curve
const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Lens {
  constructor(renderer, o = {}) {
    this.r = renderer;
    this.samples = o.samples ?? 4;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.levels = [];
    const mk = (fs, u) =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: fs,
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    this.down = mk(
      `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(float x,float y){vec3 c=texture2D(t,vUv+px*vec2(x,y)).rgb;return min(c,vec3(40.));}
      vec3 k(vec3 c){return first>.5?c/(1.+max(c.r,max(c.g,c.b))):c;}void main(){vec3 a=k(s(-1.,-1.))+k(s(1.,-1.))+k(s(-1.,1.))+k(s(1.,1.));vec3 b=k(s(-2.,0.))+k(s(2.,0.))+k(s(0.,-2.))+k(s(0.,2.));vec3 d=k(s(-2.,-2.))+k(s(2.,-2.))+k(s(-2.,2.))+k(s(2.,2.));vec3 c=a*.125+b*.0625+d*.03125+k(s(0.,0.))*.125;if(first>.5)c=c/max(1.-max(c.r,max(c.g,c.b)),.02);gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } },
    );
    this.up = mk(
      `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;vec3 s(float x,float y){return texture2D(t,vUv+px*vec2(x,y)).rgb;}void main(){vec3 c=s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625;gl_FragColor=vec4(c*k,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
    );
    this.up.blending = THREE.CustomBlending;
    this.up.blendSrc = THREE.OneFactor;
    this.up.blendDst = THREE.OneFactor;
    this.up.transparent = true;
    this.rays = mk(
      `varying vec2 vUv;uniform sampler2D t;uniform vec2 sun;uniform float amt,asp;float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){vec2 d=(sun-vUv);float L=length(d*vec2(asp,1.));vec2 st=d*min(1.,.95/max(L,1e-3))/40.;vec2 p=vUv;vec3 c=vec3(0.);float w=1.;for(int i=0;i<40;i++){vec3 s=texture2D(t,p).rgb;float l=max(s.r,max(s.g,s.b));c+=min(s*smoothstep(1.5,4.5,l),vec3(3.))*w;w*=.965;p+=st;}gl_FragColor=vec4(c/40.*amt*exp(-L*1.9),1.);}`,
      { t: { value: null }, sun: { value: new THREE.Vector2() }, amt: { value: 0 }, asp: { value: 1.7 } },
    );
    this.final = mk(
      `varying vec2 vUv;uniform sampler2D t,b,g;uniform float exp_,bloom,vig,fade,grain,time,dim;uniform vec2 res;
      vec3 agx(vec3 v){const mat3 i=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);const mat3 o=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
        v=mat3(.627403896,.069097289,.016391439,.329283038,.919540395,.088013308,.043313065,.011362316,.895595253)*v;v=i*v;v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.32,1.34,1.36));l=dot(v,vec3(.2126,.7152,.0722));v=mix(vec3(l),v,1.34);v=o*v;v=pow(max(v,0.),vec3(2.2));v=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*v;return clamp(v,0.,1.);}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec3 c=texture2D(t,vUv).rgb;vec3 bl=texture2D(b,vUv).rgb*.27;c=mix(c,bl,bloom)+texture2D(g,vUv).rgb;vec2 q=vUv-.5;c*=1.-vig*smoothstep(.22,.95,length(q*vec2(1.05,1.)));c*=exp_*dim;c=agx(c);c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.3,.59,.11));c+=vec3(.010,.002,-.010)*smoothstep(.35,.9,l)+vec3(-.012,-.001,.016)*(1.-smoothstep(0.,.45,l));c+=(h(gl_FragCoord.xy+fract(time)*vec2(91.7,37.1))-.5)*grain;gl_FragColor=vec4(c*fade,1.);}`,
      {
        t: { value: null },
        b: { value: null },
        g: { value: null },
        exp_: { value: 1 },
        bloom: { value: 0.1 },
        vig: { value: 0.42 },
        fade: { value: 1 },
        grain: { value: 0.022 },
        time: { value: 0 },
        dim: { value: 1 },
        res: { value: new THREE.Vector2() },
      },
    );
    this.sunUv = new THREE.Vector3();
  }
  size(w, h) {
    this.w = w;
    this.h = h;
    for (const l of this.levels) l.dispose();
    this.levels = [];
    this.hdr?.dispose();
    this.gr?.dispose();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.hdr = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.samples });
    let a = w,
      b = h;
    for (let i = 0; i < 6; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      this.levels.push(new THREE.WebGLRenderTarget(a, b, o));
    }
    this.gr = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
  }
  pass(m, rt) {
    this.quad.material = m;
    this.r.setRenderTarget(rt);
    this.r.render(this.scene, this.cam);
  }
  // the mesh view: no bloom, only the left part of the screen
  plain(x) {
    const f = this.final.uniforms,
      r = this.r,
      ac = r.autoClear,
      k = [f.bloom.value, f.exp_.value, f.vig.value];
    this.black =
      this.black ||
      (() => {
        const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
        t.needsUpdate = true;
        return t;
      })();
    f.t.value = this.hdr.texture;
    f.b.value = f.g.value = this.black;
    f.bloom.value = 0;
    f.exp_.value = 1.15;
    f.vig.value = 0.2;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setScissor(0, 0, x, this.h);
    this.pass(this.final, null);
    r.setScissorTest(false);
    [f.bloom.value, f.exp_.value, f.vig.value] = k;
    r.autoClear = ac;
  }
  finish(camera, sunSeen, out = null) {
    const r = this.r,
      ac = r.autoClear;
    r.autoClear = false;
    const D = this.down.uniforms,
      Up = this.up.uniforms,
      L = this.levels;
    let src = this.hdr.texture,
      w = this.w,
      h = this.h;
    L.forEach((l, i) => {
      D.t.value = src;
      D.px.value.set(1 / w, 1 / h);
      D.first.value = i === 0 ? 1 : 0;
      this.pass(this.down, l);
      src = l.texture;
      w = l.width;
      h = l.height;
    });
    const s = this.sunUv.copy(SUN).multiplyScalar(4000).add(camera.position).project(camera),
      F = camera.getWorldDirection(new THREE.Vector3()).dot(SUN),
      R = this.rays.uniforms,
      on =
        F > 0.25 && Math.abs(s.x) < 1.9 && Math.abs(s.y) < 1.9
          ? Math.min(1, (F - 0.25) * 3) * Math.min(1, (1.9 - Math.abs(s.x)) * 2) * sunSeen
          : 0;
    R.amt.value = on * 0.42;
    if (on > 0.001) {
      R.t.value = L[1].texture;
      R.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5);
      R.asp.value = this.w / this.h;
      this.pass(this.rays, this.gr);
    } else {
      r.setRenderTarget(this.gr);
      r.clearColor();
    }
    for (let i = L.length - 1; i > 0; i--) {
      Up.t.value = L[i].texture;
      Up.px.value.set(1 / L[i].width, 1 / L[i].height);
      Up.k.value = 0.86;
      this.pass(this.up, L[i - 1]);
    }
    const f = this.final.uniforms;
    f.t.value = this.hdr.texture;
    f.b.value = L[0].texture;
    f.g.value = this.gr.texture;
    f.time.value = U.uTime.value;
    this.pass(this.final, out);
    r.autoClear = ac;
  }
}
