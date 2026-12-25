// valley.js - mountains, forest, river, sky and weather. Terrain and tree positions were eroded and lit offline; everything here only draws them.
import * as THREE from 'three';
import { COMMON, U, SUN } from './gfx.js';
import { spruce, P, R } from './outside.js';
import { TAU, lerp, clamp, rng } from './kit.js';

// PNG decoded by hand, so the numbers inside stay exact (a canvas may round or blur them)
export async function readPng(buf) {
  const d = new DataView(buf),
    b = new Uint8Array(buf);
  let p = 8,
    w = 0,
    h = 0,
    bpp = 1;
  const parts = [];
  while (p < b.length) {
    const n = d.getUint32(p),
      t = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (t === 'IHDR') {
      w = d.getUint32(p + 8);
      h = d.getUint32(p + 12);
      bpp = { 0: 1, 2: 3, 4: 2, 6: 4 }[b[p + 17]];
    }
    if (t === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n));
    p += 12 + n;
  }
  const raw = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),
    L = w * bpp,
    out = new Uint8Array(L * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (L + 1)],
      s = y * (L + 1) + 1,
      o = y * L;
    for (let x = 0; x < L; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0,
        u = y ? out[o + x - L] : 0,
        c = x >= bpp && y ? out[o + x - L - bpp] : 0;
      let v = raw[s + x];
      if (f === 1) v += a;
      else if (f === 2) v += u;
      else if (f === 3) v += (a + u) >> 1;
      else if (f === 4) {
        const q = a + u - c,
          pa = Math.abs(q - a),
          pb = Math.abs(q - u),
          pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      out[o + x] = v;
    }
  }
  return { w, h, bpp, data: out };
}
// columns were stored as differences along each row, 16-bit ones as two planes
function planes(img, list) {
  const { w } = img,
    H = img.h / list.reduce((s, b) => s + b / 8, 0),
    res = [];
  let y = 0;
  for (const bits of list) {
    const a = new Uint16Array(w * H);
    for (let j = 0; j < H; j++) {
      let v = 0;
      for (let i = 0; i < w; i++) {
        const d = bits === 16 ? (img.data[(y + j) * w + i] << 8) | img.data[(y + H + j) * w + i] : img.data[(y + j) * w + i];
        v = (v + d) & (bits === 16 ? 65535 : 255);
        a[j * w + i] = v;
      }
    }
    res.push(a);
    y += (H * bits) / 8;
  }
  return res;
}

export class Valley {
  constructor(world, hPng, tPng, tex, quality) {
    this.q = quality;
    this.group = new THREE.Group();
    const { rings, NA, lo, hi } = world,
      NR = rings.length,
      [q] = planes(hPng, [16]);
    this.rings = rings;
    this.NA = NA;
    this.H = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) this.H[i] = lo + (q[i] / 65535) * (hi - lo);
    this.terrain(NR, tex);
    this.river(world.river, tex);
    this.trees(world.trees, tPng, tex);
    this.snow();
  }
  // height of the ground at angle a (radians, counter-clockwise) and radius r
  ground(a, r) {
    const g = this.rings,
      n = g.length;
    let i = 0,
      j = n - 1;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      g[m] <= r ? (i = m) : (j = m);
    }
    const t = clamp((r - g[i]) / (g[j] - g[i]), 0, 1),
      u = ((((a / TAU) % 1) + 1) % 1) * this.NA,
      k = Math.floor(u),
      f = u - k,
      A = k % this.NA,
      B = (k + 1) % this.NA,
      H = this.H,
      N = this.NA;
    return lerp(lerp(H[i * N + A], H[i * N + B], f), lerp(H[j * N + A], H[j * N + B], f), t);
  }

  terrain(NR, tex) {
    const { NA, rings, H } = this,
      SEC = 16,
      bands = [
        [0, 70],
        [70, 150],
        [150, NR - 1],
      ],
      step = NA / SEC,
      mat = new THREE.ShaderMaterial({
        uniforms: { ...U, tG: { value: tex.ground }, tR: { value: tex.rock }, tRn: { value: tex.rock_n }, tS: { value: tex.snow_n } },
        extensions: {},
        vertexShader: `varying vec3 vP,vN;varying vec2 vG;attribute vec2 g;void main(){vP=position;vN=normal;vG=g;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
        fragmentShader:
          COMMON +
          `varying vec3 vP,vN;varying vec2 vG;uniform sampler2D tG,tR,tRn,tS;uniform float uClay;
      void main(){if(uClay>1.5){float dd=distance(vP,cameraPosition);gl_FragColor=vec4(mix(vec3(.115,.085,.080),vec3(1.35,1.02,.62),.55*exp(-dd/90.)+.05),1.);return;}vec3 m=texture2D(tG,vG).rgb;vec3 N=normalize(vN);vec3 V=vP-cameraPosition;float d=length(V);V/=d;float sun=m.r*m.r,sky=m.g,rock=m.b;
        float near=exp(-d/55.),mid=exp(-d/420.);
        // cliff rock, projected from three sides
        vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;float sc=.105;vec3 rc=texture2D(tR,vP.zy*sc).rgb*w.x+texture2D(tR,vP.xz*sc).rgb*w.y+texture2D(tR,vP.xy*sc).rgb*w.z;vec3 rc2=texture2D(tR,vP.zy*sc*.13+.3).rgb*w.x+texture2D(tR,vP.xz*sc*.13).rgb*w.y+texture2D(tR,vP.xy*sc*.13).rgb*w.z;rc=rc*rc*(.5+1.5*rc2);
        vec3 rn=(texture2D(tRn,vP.zy*sc).rgb*2.-1.).zyx*w.x+(texture2D(tRn,vP.xz*sc).rgb*2.-1.).xzy*w.y+(texture2D(tRn,vP.xy*sc).rgb*2.-1.).xyz*w.z;
        vec2 s1=texture2D(tS,vP.xz*.11).xy*2.-1.,s2=texture2D(tS,vP.xz*.83+.4).xy*2.-1.;vec2 sn=s1*.55*(.25+.75*mid)+s2*.5*near;
        float h1=(texture2D(tR,vP.xz*.021+vP.y*.004).g-.38)*9.,h2=(texture2D(tR,(w.x>w.z?vP.zy:vP.xy)*vec2(.09,.06)).g-.38)*9.,h3=(texture2D(tR,vP.xz*.37).g-.38)*9.;float rk=smoothstep(.40,.40+mix(.34,.10,mid),rock+(.075*h1+.10*h2*mid+.055*h3*near)*smoothstep(.02,.25,rock));
        vec3 dn=mix(vec3(sn.x,0.,-sn.y),rn*vec3(1.,.35,1.)*1.25*(.35+.65*mid),rk);float k=dot(dn,vec3(SUN.x,.25,SUN.z));
        sun=max(0.,sun*(1.+k*mix(2.2,2.0,rk))+max(k,0.)*sun*.4);
        vec3 alb=mix(vec3(.86,.90,.97),rc*.95,rk);if(uClay>.5)alb=vec3(.40,.33,.31);
        float ts=trainShadow(vP,N,1.6);
        vec3 S=uSun*sun*ts;float hz=max(dot(normalize(N+dn*.5),normalize(vec3(SUN.x,.35,SUN.z))),0.);
        vec3 A=uSkyA*sky*(.80+.35*N.y)+uWarmA*sky*hz*.55;
        vec3 c=alb/3.14159*(S+A*3.14159);
        // light glowing through the snow crust when you look toward the sun, and a few glints
        float mu=pow(max(dot(V,SUN),0.),3.);c+=vec3(1.,.62,.32)*sun*mu*(1.-rk)*.35*ts;
        float g=texture2D(tS,vP.xz*2.7).x*texture2D(tS,vP.zx*3.9+V.xz*.6).y;c+=vec3(1.,.85,.6)*smoothstep(.40,.47,g)*near*near*sun*(1.-rk)*2.2;
        gl_FragColor=vec4(air(c,vP),1.);}`,
      });
    this.terrainMat = mat;
    mat.uniforms.uClay = U.uClay;
    const px = (a, r) => r * Math.cos((a / NA) * TAU),
      pz = (a, r) => -r * Math.sin((a / NA) * TAU);
    for (const [b0, b1] of bands)
      for (let s = 0; s < SEC; s++) {
        const w = step + 1,
          h = b1 - b0 + 1,
          pos = new Float32Array(w * h * 3),
          nrm = new Float32Array(w * h * 3),
          g = new Float32Array(w * h * 2),
          idx = new Uint32Array(step * (b1 - b0) * 6);
        let q = 0;
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            const a = s * step + i,
              A = a % NA,
              k = b0 + j,
              r = rings[k],
              y = H[k * NA + A],
              n = (j * w + i) * 3;
            pos[n] = px(a, r);
            pos[n + 1] = y;
            pos[n + 2] = pz(a, r);
            const k0 = Math.max(k - 1, 0),
              k1 = Math.min(k + 1, NR - 1),
              dr = (H[k1 * NA + A] - H[k0 * NA + A]) / (rings[k1] - rings[k0]),
              da = (H[k * NA + ((A + 1) % NA)] - H[k * NA + ((A + NA - 1) % NA)]) / ((2 * r * TAU) / NA),
              c = Math.cos((a / NA) * TAU),
              t = Math.sin((a / NA) * TAU),
              gx = dr * c - da * t,
              gy = dr * t + da * c,
              l = Math.hypot(gx, gy, 1);
            nrm[n] = -gx / l;
            nrm[n + 1] = 1 / l;
            nrm[n + 2] = gy / l;
            g[(j * w + i) * 2] = a / NA;
            g[(j * w + i) * 2 + 1] = k / (NR - 1);
          }
        for (let j = 0; j < h - 1; j++)
          for (let i = 0; i < step; i++) {
            const o = j * w + i;
            idx[q++] = o;
            idx[q++] = o + w;
            idx[q++] = o + 1;
            idx[q++] = o + 1;
            idx[q++] = o + w;
            idx[q++] = o + w + 1;
          }
        const G = new THREE.BufferGeometry();
        G.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        G.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        G.setAttribute('g', new THREE.BufferAttribute(g, 2));
        G.setIndex(new THREE.BufferAttribute(idx, 1));
        const m = new THREE.Mesh(G, mat);
        m.matrixAutoUpdate = false;
        this.group.add(m);
      }
  }
  river(path, tex) {
    const pos = [],
      uv = [],
      idx = [];
    path.forEach(([x, y, s, z], i) => {
      const a = path[Math.max(i - 1, 0)],
        b = path[Math.min(i + 1, path.length - 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1,
        w = 7 + Math.max(0, s) * 0.012;
      for (const e of [-1, 1]) {
        pos.push(x - (dy / l) * w * e, z - 0.35, -(y + (dx / l) * w * e));
        uv.push(e, s);
      }
      if (i) {
        const o = i * 2;
        idx.push(o - 2, o, o - 1, o - 1, o, o + 1);
      }
    });
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    G.setIndex(idx);
    this.water = new THREE.Mesh(
      G,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: { ...U, tS: { value: tex.snow_n }, tR: { value: tex.rock }, tSky: (this.skyU = { value: null }) },
        vertexShader: `varying vec3 vP;varying vec2 vU;void main(){vP=position;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
        fragmentShader:
          COMMON +
          `varying vec3 vP;varying vec2 vU;uniform sampler2D tS,tR,tSky;void main(){vec3 V=normalize(vP-cameraPosition);float d=distance(vP,cameraPosition);vec2 f=vec2(vU.x*3.,vU.y*.35);vec2 n=(texture2D(tS,f*.55+vec2(0.,uTime*.11)).xy+texture2D(tS,f*.9+vec2(.3,uTime*.16)).xy-1.)*.34;vec3 N=normalize(vec3(n.x,1.,n.y));vec3 r=reflect(V,N);r.y=abs(r.y)+.02;float F=.04+.96*pow(1.-max(dot(-V,N),0.),5.);
        vec3 sky=texture2D(tSky,vec2(atan(-r.z,r.x)/TAU+.5,asin(clamp(r.y,-1.,1.))/3.14159+.5)).rgb;vec3 deep=vec3(.006,.034,.040);vec3 c=mix(deep*(.6+uSkyA.b),min(sky,vec3(3.))*.8,F);
        // shelves of ice along both banks and floes in midstream
        float e=texture2D(tR,vec2(vU.y*.017,vU.x*.13),2.).g+.35*texture2D(tR,vP.xz*.09,2.).g;float qi=abs(vU.x)-(1.06-e*.80),wi=max(.03,fwidth(qi));float ice=smoothstep(-wi,wi,qi);float qf=texture2D(tR,vP.xz*.028+vec2(0.,uTime*.0012),2.).g*.74+.26*texture2D(tR,vP.xz*.17,2.).g,wf=max(.006,fwidth(qf));float fl=smoothstep(.462-wf,.462+wf,qf);ice=max(ice,fl);c=mix(c,vec3(.80,.87,.95)*(uSkyA*.95+vec3(.05,.03,.01)),ice);gl_FragColor=vec4(air(c,vP),smoothstep(1.,.93,abs(vU.x)));}`,
      }),
    );
    this.water.frustumCulled = false;
    this.group.add(this.water);
  }

  trees(count, png, tex) {
    const [x, y, z, h, rot, vw, s0, s1, s2] = planes(png, [16, 16, 16, 8, 8, 8, 8, 8, 8]),
      n = (this.n = count),
      D = (this.D = new Float32Array(n * 9)); // x y z h rot var s0 s1 s2 in page axes
    for (let i = 0; i < n; i++) {
      const o = i * 9;
      D[o] = (x[i] / 65535) * 3000 - 1500;
      D[o + 1] = (z[i] / 65535) * 600 - 100;
      D[o + 2] = -((y[i] / 65535) * 3000 - 1500);
      D[o + 3] = (h[i] / 255) * 32;
      D[o + 4] = (rot[i] / 255) * TAU;
      D[o + 5] = (vw[i] >> 4) + (vw[i] & 15) / 16;
      D[o + 6] = s0[i] / 255;
      D[o + 7] = s1[i] / 255;
      D[o + 8] = s2[i] / 255;
    }
    const head = `attribute vec4 iP;attribute vec4 iS;varying vec3 vP,vN;varying vec2 vU;varying vec3 vL;`; // iP: xyz height, iS: rotation, sun at three heights
    const light = `vec3 shade(vec3 alb,vec3 N,vec3 P,vec3 L,float back){vec3 V=normalize(P-cameraPosition);float sv=L.x,ao=L.y;float nl=clamp(dot(N,SUN)*.62+.38,0.,1.);float thru=pow(max(dot(V,SUN),0.),2.5);vec3 s=uSun*sv*(nl*.92+thru*.55*(.3+.7*back));vec3 a=uSkyA*(.62+.38*N.y)*ao*1.02+uWarmA*max(dot(N,normalize(vec3(SUN.x,.2,SUN.z))),0.)*ao*.6*(.3+.7*sv);return alb/3.14159*(s+a*3.14159);}`;
    const geo = (g) => {
      const G = new THREE.InstancedBufferGeometry();
      G.setAttribute('position', new THREE.BufferAttribute(g.pos, 3));
      G.setAttribute('normal', new THREE.BufferAttribute(g.nrm, 3));
      G.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
      G.setAttribute('att', new THREE.BufferAttribute(g.att, 1));
      G.setIndex(new THREE.BufferAttribute(g.idx, 1));
      return G;
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...U, t: { value: tex.branch } },
      alphaToCoverage: false,
      vertexShader:
        head +
        `attribute float att;uniform float uTime;void main(){float c=cos(iS.x),s=sin(iS.x);vec3 p=position;float y=p.y;float w=sin(uTime*1.3+iP.x*.13+iP.z*.21)*.004*y*y;p.x+=w;p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)*iP.w;vP=p+iP.xyz;vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);vU=uv;float sv=y<.52?mix(iS.y,iS.z,clamp((y-.18)/.34,0.,1.)):mix(iS.z,iS.w,clamp((y-.52)/.36,0.,1.));vL=vec3(sv,att,y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader:
        COMMON +
        `varying vec3 vP,vN,vL;varying vec2 vU;uniform sampler2D t;uniform float uClay;` +
        light +
        `void main(){if(uClay>1.5){float dd=distance(vP,cameraPosition);gl_FragColor=vec4(mix(vec3(.115,.085,.080),vec3(1.35,1.02,.62),.55*exp(-dd/90.)+.05),1.);return;}vec4 c=texture2D(t,vU);float cv=(c.a-.42)/max(fwidth(c.a),1e-4)+.5;if(cv<=0.)discard;vec3 a=c.rgb*c.rgb;vec3 N=normalize(vN);float b=0.;if(!gl_FrontFacing){N=-N*vec3(1.,.6,1.);a=mix(a,vec3(.018,.034,.020),.80);b=1.;}if(uClay>.5)a=vec3(.34,.29,.27);float d=distance(vP,cameraPosition);gl_FragColor=vec4(air(shade(a,N,vP,vL,b),vP),min(cv,1.));}`,
    });
    mat.alphaToCoverage = true;
    this.treeMat = mat;
    this.lods = [0, 1].map((l) =>
      [0, 1, 2, 3].map((v) => {
        const G = geo(spruce(v, l)),
          cap = l ? 5200 : 420;
        for (const [k, s] of [
          ['iP', 4],
          ['iS', 4],
        ]) {
          const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), s);
          a.setUsage(THREE.DynamicDrawUsage);
          G.setAttribute(k, a);
        }
        G.instanceCount = 0;
        const m = new THREE.Mesh(G, mat);
        m.frustumCulled = false;
        m.userData.cap = cap;
        this.group.add(m);
        return m;
      }),
    );
    // distant trees: two crossed cards with a picture of the real tree, rendered below in bake()
    const cards = { pos: [], nrm: [], uv: [], att: [], idx: [] };
    for (let k = 0; k < 2; k++) {
      const a = (k * Math.PI) / 2,
        c = Math.cos(a) * 0.235,
        s = Math.sin(a) * 0.235,
        b = cards.pos.length / 3;
      for (const [e, y] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        cards.pos.push(c * e, y * 1.02, s * e);
        cards.nrm.push(c * e * 2.2, 0.75, s * e * 2.2);
        cards.uv.push(e * 0.5 + 0.5, y);
        cards.att.push(0.55 + 0.45 * y);
      }
      cards.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const G = geo({
        pos: new Float32Array(cards.pos),
        nrm: new Float32Array(cards.nrm),
        uv: new Float32Array(cards.uv),
        att: new Float32Array(cards.att),
        idx: new Uint16Array(cards.idx),
      }),
      cap = n;
    for (const [k, s] of [
      ['iP', 4],
      ['iS', 4],
    ]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), s);
      a.setUsage(THREE.DynamicDrawUsage);
      G.setAttribute(k, a);
    }
    G.instanceCount = 0;
    this.farU = { value: null };
    this.far = new THREE.Mesh(
      G,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...U, t: this.farU },
        vertexShader:
          head +
          `attribute float att;varying float vV;\nvoid main(){float r=floor(iS.x),a=fract(iS.x)*TAU;float c=cos(a),s=sin(a);vec3 p=position*iP.w;p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);vP=p+iP.xyz;vec3 nn=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);vN=nn;vU=vec2((uv.x+mod(r,4.))/4.,uv.y);float y=position.y;float sv=y<.52?mix(iS.y,iS.z,clamp((y-.18)/.34,0.,1.)):mix(iS.z,iS.w,clamp((y-.52)/.36,0.,1.));vL=vec3(sv,att,y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`.replace(
            'void main',
            '#define TAU 6.2831853\nvoid main',
          ),
        fragmentShader:
          COMMON +
          `varying vec3 vP,vN,vL;varying vec2 vU;uniform sampler2D t;uniform float uClay;` +
          light +
          `void main(){if(uClay>1.5){float dd=distance(vP,cameraPosition);gl_FragColor=vec4(mix(vec3(.115,.085,.080),vec3(1.35,1.02,.62),.55*exp(-dd/90.)+.05),1.);return;}vec4 c=texture2D(t,vU);float cv=(c.a-.36)/max(fwidth(c.a),1e-4)+.5;if(cv<=0.)discard;vec3 a=c.rgb/max(c.a,.3);if(uClay>.5)a=vec3(.42);vec3 N=normalize(vN);gl_FragColor=vec4(air(shade(a,N,vP,vL,.4),vP),min(cv,1.));}`,
      }),
    );
    this.far.material.alphaToCoverage = true;
    this.far.frustumCulled = false;
    this.group.add(this.far);
  }
  // photograph each spruce once, flat lit, for use in the distance
  bake(renderer) {
    const w = 192,
      h = 408,
      rt = new THREE.WebGLRenderTarget(w * 4, h, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        type: THREE.HalfFloatType,
      }),
      sc = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-0.235, 0.235, 1.02, 0, -2, 2),
      src = this.treeMat;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { t: src.uniforms.t },
      vertexShader: `attribute float att;varying vec2 vU;varying float a;varying vec3 vN;void main(){vU=uv;a=att;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vU;varying float a;varying vec3 vN;uniform sampler2D t;void main(){vec4 c=texture2D(t,vU);if(c.a<.42)discard;vec3 q=c.rgb*c.rgb;if(!gl_FrontFacing)q=mix(q,vec3(.018,.034,.020),.8);gl_FragColor=vec4(q*(.45+.75*a),1.);}`,
    });
    const old = renderer.getRenderTarget(),
      cc = renderer.getClearColor(new THREE.Color()),
      ca = renderer.getClearAlpha(),
      ac = renderer.autoClear;
    renderer.setClearColor(0x0a120c, 0);
    renderer.setRenderTarget(rt);
    renderer.autoClear = false;
    renderer.clear();
    this.lods[0].forEach((l, i) => {
      const G = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv', 'att']) G.setAttribute(k, l.geometry.attributes[k]);
      G.setIndex(l.geometry.index);
      const mesh = new THREE.Mesh(G, m);
      sc.add(mesh);
      rt.viewport.set(i * w, 0, w, h);
      renderer.setRenderTarget(rt);
      renderer.render(sc, cam);
      sc.remove(mesh);
    });
    rt.viewport.set(0, 0, w * 4, h);
    renderer.setRenderTarget(old);
    renderer.setClearColor(cc, ca);
    renderer.autoClear = ac;
    this.farU.value = rt.texture;
  }
  // choose detail for every tree in view
  cull(camera) {
    const D = this.D,
      F = this.F || (this.F = new THREE.Frustum()),
      M = this.PM || (this.PM = new THREE.Matrix4());
    F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const pl = F.planes.map((p) => [p.normal.x, p.normal.y, p.normal.z, p.constant]),
      c = camera.position,
      k = this.q.treeDist * (45 / camera.fov),
      d0 = (34 * k) ** 2,
      d1 = (165 * k) ** 2,
      cnt = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      A = this.lods.map((l) => l.map((m) => [m.geometry.attributes.iP.array, m.geometry.attributes.iS.array])),
      fp = this.far.geometry.attributes.iP.array,
      fs = this.far.geometry.attributes.iS.array;
    let fn = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 9,
        x = D[o],
        y = D[o + 1],
        z = D[o + 2],
        h = D[o + 3],
        cy = y + h * 0.5,
        r = h * 0.56;
      let out = false;
      for (let j = 0; j < 5; j++) {
        const p = pl[j];
        if (p[0] * x + p[1] * cy + p[2] * z + p[3] < -r) {
          out = true;
          break;
        }
      }
      if (out) continue;
      const dx = x - c.x,
        dy = cy - c.y,
        dz = z - c.z,
        d = dx * dx + dy * dy + dz * dz,
        v = D[o + 5] | 0;
      let l = d < d0 ? 0 : d < d1 ? 1 : 2;
      if (l < 2) {
        if (cnt[l][v] >= this.lods[l][v].userData.cap) l = 2;
      }
      if (l < 2) {
        const q = cnt[l][v]++ * 4,
          [a, b] = A[l][v];
        a[q] = x;
        a[q + 1] = y;
        a[q + 2] = z;
        a[q + 3] = h;
        b[q] = D[o + 4];
        b[q + 1] = D[o + 6];
        b[q + 2] = D[o + 7];
        b[q + 3] = D[o + 8];
      } else {
        const q = fn++ * 4;
        fp[q] = x;
        fp[q + 1] = y;
        fp[q + 2] = z;
        fp[q + 3] = h;
        fs[q] = v + (D[o + 4] / 6.2832) * 0.999;
        fs[q + 1] = D[o + 6];
        fs[q + 2] = D[o + 7];
        fs[q + 3] = D[o + 8];
      }
    }
    const put = (g, n) => {
      g.instanceCount = n;
      for (const k of ['iP', 'iS']) {
        const a = g.attributes[k];
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
    };
    this.lods.forEach((l, i) =>
      l.forEach((m, v) => {
        m.visible = cnt[i][v] > 0;
        put(m.geometry, cnt[i][v]);
      }),
    );
    put(this.far.geometry, fn);
    this.counts = [cnt[0].reduce((a, b) => a + b), cnt[1].reduce((a, b) => a + b), fn];
  }
  // a little falling snow in a box that travels with the camera
  snow() {
    const n = this.q.flakes,
      p = new Float32Array(n * 3),
      r = rng(9);
    for (let i = 0; i < n * 3; i++) p[i] = r();
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.flakeU = { amt: { value: 1 }, px: { value: 1 }, drift: { value: new THREE.Vector3() } };
    this.flakes = new THREE.Points(
      G,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...U, ...this.flakeU },
        vertexShader: `uniform float uTime,px;uniform vec3 drift;varying float a;varying vec3 vP;void main(){vec3 b=vec3(46.,26.,46.);float s=fract(position.x*37.7);vec3 p=position*b+vec3(sin(uTime*.6+s*40.)*.6,-uTime*(.75+.6*s),cos(uTime*.5+s*70.)*.6)+drift;p=mod(p-cameraPosition+b*.5,b)-b*.5+cameraPosition;vP=p;vec4 q=viewMatrix*vec4(p,1.);float d=-q.z;a=smoothstep(23.,12.,length(p-cameraPosition))*smoothstep(.5,1.6,d);if(abs(length(p.xz)-220.)<1.75&&p.y<4.3)a=0.;gl_PointSize=clamp((.030+.030*s)*px/max(d,.1),1.,9.);gl_Position=projectionMatrix*q;}`,
        fragmentShader:
          `uniform float amt;varying float a;varying vec3 vP;` +
          COMMON +
          `void main(){vec2 q=gl_PointCoord-.5;float k=smoothstep(.5,.08,length(q))*a*amt;vec3 V=normalize(vP-cameraPosition);vec3 c=vec3(.42,.50,.66)*.8+vec3(2.2,1.35,.65)*pow(max(dot(V,SUN),0.),4.);gl_FragColor=vec4(c,1.)*k*.8;}`,
      }),
    );
    this.flakes.frustumCulled = false;
    this.flakes.renderOrder = 20;
    this.group.add(this.flakes);
  }
}

// ---- sky painted once into a panorama, used as backdrop, reflection source and for the river
export function paintSky(renderer, w = 2048) {
  const rt = new THREE.WebGLRenderTarget(w, w / 2, {
      type: THREE.HalfFloatType,
      wrapS: THREE.RepeatWrapping,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    }),
    sc = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sc.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        uniforms: U,
        vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:
          COMMON +
          `varying vec2 vUv;
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    void main(){float az=(vUv.x-.5)*TAU,el=(vUv.y-.5)*3.14159;vec3 d=vec3(cos(az)*cos(el),sin(el),-sin(az)*cos(el));float mu=dot(d,SUN),h=max(d.y,0.),w=pow(clamp(mu*.5+.5,0.,1.),9.);
      vec3 c=mix(vec3(.060,.135,.36),vec3(.22,.38,.68),exp(-h*3.2));c=mix(c,vec3(.72,.60,.62),exp(-h*6.));c=mix(c,vec3(1.55,.74,.28),w*exp(-h*2.6)*.92);
      float an=pow(clamp(-mu*.5+.5,0.,1.),2.);c=mix(c,vec3(.78,.50,.54),exp(-pow((h-.15)/.10,2.))*an*.55);c=mix(c,vec3(.36,.42,.60),exp(-pow((h-.02)/.06,2.))*an*.5);
      c+=vec3(1.7,.86,.34)*pow(max(mu,0.),12.)*.50+vec3(2.6,1.6,.8)*pow(max(mu,0.),110.)*.75;
      // thin high cloud, lit from below
      vec2 p=d.xz/(h+.16);vec2 pr=mat2(.73,-.68,.68,.73)*p*vec2(1.,1.);float s=fbm(pr*vec2(1.55,.40)+4.+.5*fbm(pr*vec2(.9,.5)));float cl=smoothstep(.40,.72,s+.18*(fbm(pr*vec2(5.2,1.5))-.5))*smoothstep(.05,.20,h);float body=smoothstep(.50,.85,s);float lit=pow(clamp(mu*.5+.5,0.,1.),6.);vec3 cc=mix(mix(vec3(.60,.42,.50),vec3(.26,.27,.42),body),mix(vec3(2.5,1.25,.50),vec3(.95,.50,.34),body),lit);c=mix(c,cc,cl*.78);
      float bk=fbm(vec2(az*3.1,h*21.)+2.);float bank=smoothstep(.44,.66,bk)*exp(-pow((h-.135)/.045,2.));c=mix(c,mix(vec3(.34,.33,.48),vec3(1.05,.52,.32),lit),bank*.75);c+=vec3(1.5,.7,.25)*lit*lit*smoothstep(.40,.47,bk)*smoothstep(.56,.47,bk)*exp(-pow((h-.135)/.05,2.))*.9;
      if(d.y<0.)c=mix(c,vec3(.34,.40,.52)*.55,smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);}`,
      }),
    ),
  );
  const t = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(sc, cam);
  renderer.setRenderTarget(t);
  return rt.texture;
}
export function skyDome(tex) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...U, t: { value: tex }, disc: { value: 1 } },
      vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
      fragmentShader:
        `varying vec3 d;uniform sampler2D t;uniform float disc;` +
        COMMON +
        `void main(){vec3 v=normalize(d);vec2 u=vec2(atan(-v.z,v.x)/TAU+.5,asin(clamp(v.y,-1.,1.))/3.14159+.5);vec3 c=textureLod(t,u,0.).rgb;c=mix(c,haze(v),.5*exp(-max(v.y,0.)*15.));float mu=dot(v,SUN);c+=vec3(70.,46.,24.)*smoothstep(.99990,.99996,mu)*disc;c=min(c,vec3(mix(5.,200.,disc)));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
