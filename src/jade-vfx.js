// Board-space reactions and screen-space flight effects share the particle,
// shockwave and gold foil pools. Overlay coordinates are local CSS pixels.
import * as THREE from 'three';
import { clamp, lerp, ease, rand } from './jade-clock.js';
import { advancePair, isSlam } from './jade-pair.js';
import { createEdgePulse, edgeTravel } from './jade-edge.js';
import { createOffscreenCanvas, prefersReducedMotion } from './platform.js';

const TAU = Math.PI * 2;
const WHITE = new THREE.Color(0xffffff);
const GOLD_HOT = new THREE.Color(0xfff6d2);
const GOLD = new THREE.Color(0xf6c968);
const GOLD_DEEP = new THREE.Color(0xc98a2c);
const JADE_BRIGHT = new THREE.Color(0xdaf7cf);
const JADE = new THREE.Color(0x74cc95);
const MINT = new THREE.Color(0x64e5ae);
const AMBER = new THREE.Color(0xff9c42);
const CRIMSON = new THREE.Color(0xff5238);
const BLUSH = new THREE.Color(0xffcbbe);
const ROSE = new THREE.Color(0xef5871);

export const TILE = { glow: 0, spark: 1, plum: 2, petal: 3, flare: 4, diamond: 5, streak: 6, disc: 7 };

function makeParticleSheet() {
  const canvas = createOffscreenCanvas(512, 64);
  const g = canvas.getContext('2d');
  // Five overlapping petals, a tiny open centre and five filaments.
  const petals = Array.from({length: 5}, (_, i) => {
    const a = (i / 5) * TAU;
    return [Math.sin(a), Math.cos(a)];
  });
  const shapes = [
    (x, y) => Math.max(0, 1 - Math.hypot(x, y) / 8) ** 2.1,
    (x, y) => Math.max(0, 1 - Math.hypot(x, y) / 4.2) ** 1.4,
    (x, y) => {
      const radius = Math.hypot(x, y);
      if (radius < 1.15) return 0;
      let d = 10;
      for (const [px, py] of petals) {
        if (Math.hypot(x - px * 2.1, y - py * 2.1) < 0.48) return 0;
        d = Math.min(d, Math.hypot(x - px * 4, y - py * 4));
      }
      return clamp((3.0 - d) * 3, 0, 1);
    },
    // A curled petal with a notched tip. Keep it in the common atlas.
    (x, y) => {
      const v = (y+7)/14;
      if (v<=0 || v>=1) return 0;
      const stem = x - 1.9*v*v + .75;
      const edge = Math.min(5.3*Math.sin(Math.PI*v)**.5*(1.32-v)-Math.abs(stem),
        y+7-2.8*Math.exp(-stem*stem));
      return clamp(edge*3,0,1);
    },
    (x, y) => {
      const ax = Math.abs(x), ay = Math.abs(y);
      // Four tapering rays, pinched into a single high-intensity center.
      const d = Math.sqrt(ax / 8) + Math.sqrt(ay / 8);
      return clamp((1.10 - d) * 7.5, 0, 1);
    },
    (x, y) => {
      const d = Math.abs(x) * 1.45 + Math.abs(y) * 0.9;
      return d < 5.2 ? 1 : d < 6.4 ? (6.4 - d) / 1.2 : 0;
    },
    (x, y) => (Math.abs(y) < 1.55 ? Math.max(0, (x + 8) / 16) ** 1.2 * (1 - Math.abs(y) / 1.55) : 0),
    (x, y) => clamp((7.0 - Math.hypot(x, y)) * 1.4, 0, 1),
  ];
  const n = 64;
  shapes.forEach((fn, tile) => {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const a = fn((x + 0.5) * (16 / n) - 8, (y + 0.5) * (16 / n) - 8);
        if (a <= 0.003) continue;
        if (tile === TILE.petal) {
          const fold = x/n - .46 - .12*(y/n)**2;
          const shine = Math.exp(-Math.abs(fold)*27);
          const tint = clamp(.84-.38*y/n+(fold>0 ? .09 : -.08)+.4*shine,.22,1);
          g.fillStyle = `rgba(255,${Math.round(255*tint)},${Math.round(214*tint+40)},${a})`;
        } else g.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`;
        g.fillRect(tile * 64 + x, y, 1, 1);
      }
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

const PARTICLE_VS = `
attribute vec3 aPos;
attribute vec3 aVel;
attribute vec4 aCol;
attribute vec4 aMisc;
varying vec2 vUv;
varying vec4 vCol;
varying float vTile;
void main() {
  vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
  float size = aMisc.x;
  float rot = aMisc.y;
  float st = aMisc.w;
  vec2 ax, ay;
  if (st > 0.0) {
    vec2 d = (modelViewMatrix * vec4(aVel, 0.0)).xy;
    float L = length(d);
    d = L > 1e-4 ? d / L : vec2(1.0, 0.0);
    ax = d * size * (1.0 + min(L * st, 6.0));
    ay = vec2(-d.y, d.x) * size;
  } else {
    float c = cos(rot), s = sin(rot);
    float fold = abs(aMisc.z-3.)<.1 ? .14+.86*abs(sin(rot*1.22)) : 1.;
    ax = vec2(c, s) * size * fold;
    ay = vec2(-s, c) * size;
  }
  mv.xy += ax * position.x + ay * position.y;
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vCol = aCol;
  vTile = aMisc.z;
}
`;

const PARTICLE_FS = `
uniform sampler2D uTex;
varying vec2 vUv;
varying vec4 vCol;
varying float vTile;
void main() {
  vec4 t = texture2D(uTex, vec2((clamp(vUv.x, .008, .992) + vTile) / 8.0, vUv.y));
  float a = t.a * vCol.a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb * t.rgb, a);
  #include <colorspace_fragment>
}
`;

class ParticlePool {
  constructor(scene, max, additive, order, tex, depthTest = false) {
    this.max = max;
    this.n = 0;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const makeAttr = (name, size) => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, attr);
      return attr;
    };
    this.aPos = makeAttr('aPos', 3);
    this.aVel = makeAttr('aVel', 3);
    this.aCol = makeAttr('aCol', 4);
    this.aMisc = makeAttr('aMisc', 4);
    geo.instanceCount = 0;
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: tex } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthTest,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.c0 = new Float32Array(max * 3);
    this.c1 = new Float32Array(max * 3);
    this.s = new Float32Array(max * 2);
    this.lf = new Float32Array(max * 2);
    this.m = new Float32Array(max * 8);
  }

  emit(o) {
    if (this.n >= this.max) return -1;
    const i = this.n++;
    const i3 = i * 3, i2 = i * 2, i8 = i * 8;
    const c0 = o.c0 || WHITE, c1 = o.c1 || c0;
    const b0 = o.bright ?? 1, b1 = o.bright1 ?? b0;
    this.p[i3] = o.px; this.p[i3 + 1] = o.py; this.p[i3 + 2] = o.pz ?? 0;
    this.v[i3] = o.vx ?? 0; this.v[i3 + 1] = o.vy ?? 0; this.v[i3 + 2] = o.vz ?? 0;
    this.c0[i3] = c0.r * b0; this.c0[i3 + 1] = c0.g * b0; this.c0[i3 + 2] = c0.b * b0;
    this.c1[i3] = c1.r * b1; this.c1[i3 + 1] = c1.g * b1; this.c1[i3 + 2] = c1.b * b1;
    this.s[i2] = o.s0 ?? 12;
    this.s[i2 + 1] = o.s1 ?? this.s[i2];
    this.lf[i2] = -(o.delay || 0);
    this.lf[i2 + 1] = o.life ?? 0.5;
    this.m[i8] = o.grav ?? 0;
    this.m[i8 + 1] = o.drag ?? 0;
    this.m[i8 + 2] = o.alpha ?? 1;
    this.m[i8 + 3] = o.rot ?? Math.random() * TAU;
    this.m[i8 + 4] = o.spin ?? 0;
    this.m[i8 + 5] = o.tile ?? 0;
    this.m[i8 + 6] = o.stretch ?? 0;
    this.m[i8 + 7] = o.fadeIn ?? 0.06;
    return i;
  }

  kill(i) {
    const j = --this.n;
    if (i === j) return;
    const cp = (arr, stride) => {
      const a = i * stride, b = j * stride;
      for (let k = 0; k < stride; k++) arr[a + k] = arr[b + k];
    };
    cp(this.p, 3); cp(this.v, 3); cp(this.c0, 3); cp(this.c1, 3);
    cp(this.s, 2); cp(this.lf, 2); cp(this.m, 8);
  }

  update(dt) {
    const P = this.p, V = this.v;
    const ap = this.aPos.array, av = this.aVel.array, ac = this.aCol.array, am = this.aMisc.array;
    for (let i = 0; i < this.n; i++) {
      const i2 = i * 2;
      this.lf[i2] += dt;
      if (this.lf[i2] >= this.lf[i2 + 1]) {
        this.kill(i);
        i--;
        continue;
      }
      const i3 = i * 3, i4 = i * 4, i8 = i * 8;
      const k = this.lf[i2] / this.lf[i2 + 1];
      if (k <= 0) {
        am[i4] = ac[i4 + 3] = 0;
        continue;
      }
      const step = Math.min(dt, this.lf[i2]);
      const dr = Math.exp(-this.m[i8 + 1] * step);
      V[i3] *= dr;
      V[i3 + 1] = V[i3 + 1] * dr - this.m[i8] * step;
      V[i3 + 2] *= dr;
      P[i3] += V[i3] * step;
      P[i3 + 1] += V[i3 + 1] * step;
      P[i3 + 2] += V[i3 + 2] * step;
      this.m[i8 + 3] += this.m[i8 + 4] * step;
      ap[i3] = P[i3]; ap[i3 + 1] = P[i3 + 1]; ap[i3 + 2] = P[i3 + 2];
      av[i3] = V[i3]; av[i3 + 1] = V[i3 + 1]; av[i3 + 2] = V[i3 + 2];
      const fi = this.m[i8 + 7];
      const alpha = (k < fi ? k / Math.max(0.001, fi) : 1 - Math.pow((k - fi) / (1 - fi), 1.55)) * this.m[i8 + 2];
      ac[i4] = lerp(this.c0[i3], this.c1[i3], k);
      ac[i4 + 1] = lerp(this.c0[i3 + 1], this.c1[i3 + 1], k);
      ac[i4 + 2] = lerp(this.c0[i3 + 2], this.c1[i3 + 2], k);
      ac[i4 + 3] = alpha;
      const flower = this.m[i8+5] === TILE.plum || this.m[i8+5] === TILE.petal;
      const scaleT = flower ? Math.pow(k, 2.6) : ease.outCubic(k);
      am[i4] = lerp(this.s[i2], this.s[i2 + 1], scaleT);
      am[i4 + 1] = this.m[i8 + 3];
      am[i4 + 2] = this.m[i8 + 5];
      am[i4 + 3] = this.m[i8 + 6];
    }
    this.geo.instanceCount = this.n;
    if (this.n > 0) {
      this.aPos.needsUpdate = true;
      this.aVel.needsUpdate = true;
      this.aCol.needsUpdate = true;
      this.aMisc.needsUpdate = true;
    }
    return this.n > 0;
  }

  clear() {
    this.n = 0;
    this.geo.instanceCount = 0;
  }
}

// Smooth radial shockwave ring shader
const RING_VS = `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const RING_FS = `
uniform vec3 uCol;
uniform float uA;
uniform float uW;
uniform float uIn;
uniform float uAge;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  if (uW < .05) {
    float d = abs(r - .948);
    float aa = max(.001, fwidth(r));
    if (d > .065) discard;
    float line = 1. - smoothstep(0., uW * .21 + aa, d);
    float glint = pow(max(0., dot(vUv / r, vec2(cos(uAge * 5.), sin(uAge * 5.)))), 12.);
    float halo = exp(-72. * d);
    vec3 gold = mix(uCol, vec3(1.,1.,.86), line * (.4 + .56 * glint));
    gl_FragColor = vec4(gold, (line * .79 + halo * (.21 + .36 * glint)) * uA);
    #include <colorspace_fragment>
    return;
  }
  if (r > 1.0) discard;
  float inner = 1.0 - uW;
  float band = smoothstep(inner, inner + uW * 0.42, r) * (1.0 - smoothstep(1.0 - uW * 0.28, 1.0, r));
  float coreLine = smoothstep(inner + uW * 0.35, inner + uW * 0.62, r) * (1.0 - smoothstep(inner + uW * 0.62, 1.0 - uW * 0.1, r));
  float fill = pow(1.0 - r, 1.8) * uIn;
  float a = (band * 0.72 + coreLine * 0.55 + fill) * uA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uCol * (0.9 + coreLine * 0.65) * a, a);
}
`;

class RingPool {
  constructor(scene, count, order, depthTest = false) {
    this.items = [];
    this.depthTest = depthTest;
    const geo = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uCol: { value: new THREE.Color(0xffffff) },
          uA: { value: 0 },
          uW: { value: 0.22 },
          uIn: { value: 0.1 },
          uAge: { value: 0 },
        },
        vertexShader: RING_VS,
        fragmentShader: RING_FS,
        transparent: true,
        depthTest,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      mat.forceSinglePass = true;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.items.push({ mesh, mat, t: 0, life: 0.4, busy: false, r0: 10, r1: 80, sy: 1, alpha: 1 });
    }
  }

  spawn({ x, y, z = 0, color = GOLD_HOT, bright = 1.5, r0 = 12, r1 = 90, life = 0.36, width = 0.24, fill = 0.12, sy = 1, flat = false, alpha = 1, delay = 0 }) {
    const r = this.items.find(it => !it.busy) || this.items[0];
    r.busy = true;
    r.t = -delay;
    r.life = life;
    r.r0 = r0;
    r.r1 = r1;
    r.sy = sy;
    r.alpha = alpha;
    r.mesh.position.set(x, y, z);
    r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    const fine = width < 0.05;
    r.mat.blending = fine ? THREE.NormalBlending : THREE.AdditiveBlending;
    r.mat.depthTest = fine || this.depthTest;
    r.mat.uniforms.uCol.value.copy(color).multiplyScalar(bright);
    r.mat.uniforms.uW.value = width;
    r.mat.uniforms.uIn.value = fill;
    r.mesh.visible = true;
  }

  update(dt) {
    let any = false;
    for (const r of this.items) {
      if (!r.busy) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) {
        r.busy = false;
        r.mesh.visible = false;
        continue;
      }
      any = true;
      r.mesh.visible = k >= 0;
      if (k < 0) continue;
      r.mat.uniforms.uAge.value = k;
      const rad = lerp(r.r0, r.r1, r.r0 < r.r1 ? ease.outCubic(k) : ease.inCubic(k));
      r.mesh.scale.set(rad, rad * r.sy, 1);
      r.mat.uniforms.uA.value = r.alpha * (r.mat.uniforms.uW.value < 0.05 ? 1 - k * k : (1 - k) * (1 - k));
    }
    return any;
  }

  clear() {
    for (const r of this.items) {
      r.busy = false;
      r.mesh.visible = false;
    }
  }
}

class FlakePool {
  constructor(scene, max, order, depthTest = false) {
    this.max = max;
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    geo.scale(0.85, 1.35, 0.22);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthTest,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // The faceted leaf tumbles through a narrow reflected strip of light.
    // Bake the strip into vertex colours to avoid extra lights and passes.
    mat.forceSinglePass = true;
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
        #include <color_vertex>
        vec3 n = normalize(mat3(instanceMatrix) * normal);
        float window = pow(abs(dot(n, vec3(-.481, .561, .673))), 12.);
        vColor.rgb = mix(vColor.rgb * (.64 + .44 * abs(n.y)), vec3(1., .99, .84), window);
      `);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, WHITE);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
    this.list = [];
    this._m4 = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  spawn({ x, y, z = 0, vx, vy, vz = 0, size, color, life, grav = 420, drag = 1.6, floorY = null, delay = 0 }) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({
      x, y, z, vx, vy, vz,
      rx: rand(0, TAU), ry: rand(0, TAU), rz: rand(0, TAU),
      wx: rand(-11, 11), wy: rand(-14, 14), wz: rand(-10, 10),
      size, col: color.clone(), t: -delay, life, grav, drag, floorY, phase: rand(0, TAU),
    });
  }

  update(dt) {
    const arr = this.list;
    for (let i = arr.length - 1; i >= 0; i--) {
      const d = arr[i];
      d.t += dt;
      if (d.t < 0) continue;
      if (d.t >= d.life) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      const step = Math.min(dt, d.t);
      const dr = Math.exp(-d.drag * step);
      d.vx *= dr;
      d.vy = d.vy * dr - d.grav * step;
      d.vz *= dr;
      d.x += d.vx * step;
      d.y += d.vy * step;
      d.z += d.vz * step;
      if (d.floorY != null && d.y < d.floorY) {
        d.y = d.floorY;
        if (d.vy < 0) {
          d.vy *= -0.36;
          d.vx *= 0.68;
          d.vz *= 0.68;
          d.wx *= 0.6;
          d.wy *= 0.6;
        }
      }
      d.rx += d.wx * step;
      d.ry += d.wy * step;
      d.rz += d.wz * step;
    }
    let visible = 0;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      if (d.t < 0) continue;
      const k = d.t / d.life;
      const scale = d.size * Math.min(1, (1 - k) / .48);
      this._p.set(d.x, d.y, d.z);
      this._e.set(d.rx, d.ry, d.rz);
      this._q.setFromEuler(this._e);
      this._s.setScalar(scale);
      this._m4.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(visible, this._m4);
      const glint = 0.78 + 0.55 * Math.abs(Math.sin(d.ry * 1.4 + d.phase));
      this._c.copy(d.col).multiplyScalar(glint);
      this.mesh.setColorAt(visible++, this._c);
    }
    this.mesh.count = visible;
    if (visible > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor.needsUpdate = true;
    }
    return arr.length > 0;
  }

  clear() {
    this.list.length = 0;
    this.mesh.count = 0;
  }
}


// Slot glow
const GLOW_QUAD_FS = `
uniform vec3 uCol;
uniform float uAlpha;
uniform float uPulse;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2. - 1.;
  // Follow the rounded shape of the well. Start on its lower lip, then
  // trace around both brass rails and meet on the opposite side.
  vec2 q = abs(p) - vec2(.62, .65);
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .15;
  if (abs(d) > .21) discard;
  float rim = 1. - smoothstep(.004, .016 + fwidth(d), abs(d));
  float halo = exp(-17. * abs(d));
  float along = atan(abs(p.x), -p.y) * .31831;
  float head = 1. - smoothstep(0., .28, abs(along - uPulse));
  vec3 col = mix(uCol, vec3(1., .99, .81), rim * (.45 + head * .55));
  float a = (rim * .67 + halo * (.33 + .46 * head)) * uAlpha;
  gl_FragColor = vec4(col, min(1., a));
  #include <colorspace_fragment>
}
`;

// A porcelain-white edge and a thin brass lip flash along the seam.
// This is timed in real seconds, including the short freeze on contact.
function contactLight(scene, geometry) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAge: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uAge;
      void main() {
        vec2 p = abs((vUv - .5) * vec2(.86, 2.54));
        float aa = max(.002, fwidth(p.x) * .64);
        float run = min(1., uAge * 29.);
        float flash = 1. - smoothstep(.012, .048, uAge);
        float hot = 1. - smoothstep(.018, .054, uAge);

        // Needle points throw past the top and bottom bevels while the
        // core narrows. A short transverse facet marks the actual hit.
        float tip = .99 + .235 * run;
        float bevel = max(0., 1. - p.y / tip);
        float flare = max(0., 1. - p.y * 6.8);
        float width = (.038 * bevel + .144 * flare * flare) * (1. - .58 * run);
        float d = p.x - width;
        float edge = 1. - smoothstep(-aa, aa, d);
        float lip = 1. - smoothstep(-aa, aa, d - .015 * bevel);
        float shoulder = exp(-p.x * 20.) * (1. - smoothstep(.48,.88,p.y));
        float end = 1. - smoothstep(tip - .11, tip, p.y);

        // Two pairs of hot chips shear away from the ends of the seam.
        float y = p.y - .50 - .27 * run;
        float shape = clamp(1. - abs(y - .27) / .27, 0., 1.);
        float cut = abs(p.x - (.044 + .41 * y + .1 * run));
        float chip = (1. - smoothstep(.012 * shape, .012 * shape + aa, cut))
                   * smoothstep(0., .4, shape);
        float alpha = (lip * end + .65 * shoulder) * hot + chip * flash;
        if (alpha < .003) discard;
        vec3 col = mix(vec3(1., .61, .072), vec3(1., 1., .963), (edge + chip * .87) * flash);
        gl_FragColor = vec4(col, min(1., alpha));
      }
    `,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 28;
  mesh.visible = false;
  scene.add(mesh);
  let fresh = false;
  function start(x, y, width) {
    fresh = true;
    mesh.position.set(x, y, 164);
    mesh.scale.set(width * .86, width * 2.54, 1);
    mat.uniforms.uAge.value = 0;
    mesh.visible = true;
  }
  function update(rdt) {
    if (!mesh.visible) return false;
    // The first frame always displays the sharpest sample, even at 30 Hz.
    if (!fresh) mat.uniforms.uAge.value += rdt;
    fresh = false;
    mesh.visible = mat.uniforms.uAge.value < .054;
    return mesh.visible;
  }
  return { start, update, clear: () => { mesh.visible = false; } };
}

function paintComboBadge(canvas, combo, final, rescue) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const hot = final || (!rescue && combo >= 5);
  const grade = final || rescue || combo >= 8 ? 3 : combo >= 5 ? 2 : combo >= 3 ? 1 : 0;
  g.clearRect(0,0,w,h);
  g.save();
  g.translate(w/2,h/2-4);
  g.rotate(-.057);
  g.transform(1,0,-.14,1,0,0);
  g.lineJoin='round';
  g.textAlign='center';
  g.textBaseline='alphabetic';
  function enamel(text,x,y,size,max,accent) {
    g.font='900 '+size+'px EnamelRounded,"PingFang SC","Microsoft YaHei",sans-serif';
    const ink = g.measureText(text);
    const base=y+((ink.actualBoundingBoxAscent ?? size*.79)-(ink.actualBoundingBoxDescent ?? 0))*.5;
    const gold=g.createLinearGradient(0,y-size*.5,0,y+size*.5);
    gold.addColorStop(0,'#fff8b0');
    gold.addColorStop(.37,'#ffab22');
    gold.addColorStop(.61,'#fff9ab');
    gold.addColorStop(1,'#ac4604');
    const paint=g.createLinearGradient(0,y-size*.39,0,y+size*.42);
    paint.addColorStop(0,'#fffef3');
    paint.addColorStop(.41,accent ? '#fff39b' : '#fff9da');
    paint.addColorStop(.44,accent ? '#ffe563' : '#ffecab');
    paint.addColorStop(1,accent ? (hot ? '#ff7b13' : '#ffb323') : '#ffc26a');
    function edge(color,width,dy) {
      g.lineWidth=width; g.strokeStyle=color;
      g.strokeText(text,x,base+dy,max);
    }
    edge('#142319e8',32,12);
    edge(gold,31,4);
    edge(hot ? '#831e09' : '#024637',24,4);
    edge(hot ? '#cd3309' : '#08705a',17,-1);
    edge(hot ? '#721300' : '#002c22',9,4);
    g.fillStyle=paint;
    g.fillText(text,x,base,max);
  }
  // Flanking gilt strokes keep the centre clear at high counts.
  const length = final || rescue || combo>=10 ? 193 : 170;
  for(const side of [-1,1]){
    g.save();
    g.scale(side,1);
    for(let i=0;i<=grade;i++){
      const x=length-i*2,y=-15+i*16;
      g.beginPath();
      g.moveTo(x-8,y);
      g.lineTo(252-i*13,y-23+i*9);
      g.lineTo(x,y+12);
      g.fillStyle=i===0?'#fff5a2':'#ffc33e';
      g.lineWidth=3;
      g.strokeStyle=hot?'#a43100':'#135642';
      g.stroke();g.fill();
    }
    g.restore();
  }
  if(final || rescue) {
    enamel(final ? '清盘大吉' : '妙手解围',0,0,94,372,true);
  } else {
    const long=combo>=10;
    enamel('连消',long?-113:-89,2,82,151,false);
    enamel('×',long?-6:23,3,57,42,false);
    enamel(String(combo),108,-2,132,long?149:99,true);
  }
  g.restore();
}

// A single flat blade sits behind each tile. Only the most recent travel
// contributes, so even a hard change of direction cannot fold a ribbon.
function silkPool(scene, geometry) {
  const slots = [];
  const head = new THREE.Vector2(), tail = new THREE.Vector2();
  function makeBlade() {
    const material = new THREE.ShaderMaterial({
      uniforms: { intensity: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float intensity;
        void main() {
          float t = vUv.x;
          float v = vUv.y * 2. - 1.;
          float aa = max(.012, fwidth(v) * .63);
          float y = abs(v);
          float bevel = y - .228 * t;
          float edge = 1. - smoothstep(-aa, aa, bevel);
          float white = 1. - smoothstep(-aa, aa, y - .089 * t);
          float gold = exp(-abs(bevel) * 8.) * t;
          // Two staggered glints on the chased metal, cut to sharp tips.
          float start = v < 0. ? .42 : .23;
          float facet = abs(y - (v < 0. ? .76 : .55));
          float chip = (1. - smoothstep(-aa, aa, facet - .068 * (t - start)))
                     * smoothstep(start, start + .12, t);
          float a = (edge + gold * .67 + chip * .92) * smoothstep(0., .18, t);
          if (a < .003) discard;
          vec3 col = mix(vec3(1., .61, .07), vec3(1., 1., .95), white + .64 * chip);
          gl_FragColor = vec4(col, min(1., a) * intensity);
        }
      `,
      transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 22;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    const slot = { mesh, intensity: material.uniforms.intensity, curve: null };
    slots.push(slot);
    return slot;
  }

  function start(curve, vp, duration, target, firstElapsed) {
    const slot = slots.find(s => !s.curve) || (slots.length < 12 ? makeBlade() : slots[0]);
    slot.curve = curve;
    slot.width = curve.width || target?.width || vp.width * .18;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.firstElapsed = firstElapsed;
  }

  function update(rdt, vp) {
    let active = false;
    for (const s of slots) {
      const { mesh, curve, duration, width } = s;
      if (!curve) continue;
      // Match the tile's partial first frame and its exact contact sample.
      s.elapsed = advancePair(s.elapsed, s.firstElapsed ?? rdt, duration, curve.strikeStart);
      s.firstElapsed = null;
      const fade = 1 - Math.max(0, s.elapsed - duration) / .048;
      mesh.visible = false;
      if (fade <= 0) {
        s.curve = null;
        continue;
      }
      active = true;
      const k = Math.min(1, s.elapsed / duration);
      // Use a fixed 22 ms shutter independent of FPS. Never look back
      // through the turn from the lift into the inward strike.
      const strike = k >= curve.strikeStart;
      const back = Math.max(strike ? curve.strikeStart : 0, k - .022 / duration);
      const span = (k - back) * duration;
      if (span < .001) continue;
      curve.getPoint(k, head);
      curve.getPoint(back, tail);
      const dx = head.x - tail.x, dy = tail.y - head.y;
      const dist = Math.hypot(dx, dy);
      const speed = dist / (width * span);
      if (speed <= 1.8) continue;
      const force = clamp((speed - 1.8) / 11, 0, 1) * Math.min(1, span / .013);
      const reach = Math.min(strike ? 1.06 : .72, speed * (strike ? .046 : .031));
      const length = width * (.31 + reach * fade);
      const center = (length * .5 + width * .31) / dist;
      mesh.position.set(head.x - center * dx, vp.height - head.y - center * dy, -50);
      mesh.rotation.z = Math.atan2(dy, dx);
      mesh.scale.set(length, width * (.18 + .22 * force), 1);
      s.intensity.value = force * (strike ? 1 : .57) * fade;
      mesh.visible = true;
    }
    return active;
  }
  function clear() {
    for (const s of slots) {
      s.curve = null;
      s.mesh.visible = false;
    }
  }
  return { start, update, clear };
}

// Overlay WebGL VFX (runs in fullscreen ortho scene: coordinates are canvas-local CSS pixels!)
export function createOverlayVfx(scene) {
  const tex = makeParticleSheet();
  const padd = new ParticlePool(scene, 460, true, 30, tex, false);
  const palpha = new ParticlePool(scene, 140, false, 29, tex, false);
  const rings = new RingPool(scene, 24, 28, false);
  const flakes = new FlakePool(scene, 220, 31, false);

  const slotGlows = [];
  const railColors = [MINT, GOLD, AMBER, BLUSH, CRIMSON];
  let railTier = -1, railTime = 0;
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const contact = contactLight(scene, quadGeo);
  let impactFrame = false;
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(0xffb554) }, uAlpha: { value: 0 }, uPulse: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLOW_QUAD_FS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 26;
    mesh.frustumCulled = false;
    scene.add(mesh);
    slotGlows.push({ mesh, mat, flash: 0, flashCol: GOLD_HOT.clone(), signal: 0, age: 0 });
  }

  const edge = createEdgePulse(scene);

  function makeStamp() {
    const cv = createOffscreenCanvas(536, 216);
    const stTex = new THREE.CanvasTexture(cv);
    stTex.colorSpace = THREE.SRGBColorSpace;
    stTex.minFilter = THREE.LinearFilter;
    stTex.magFilter = THREE.LinearFilter;
    stTex.generateMipmaps = false;
    const mat = new THREE.MeshBasicMaterial({ map: stTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 35;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { cv, tex: stTex, mat, mesh, busy: false, combo: 0 };
  }
  const stamp = makeStamp();
  const silk = silkPool(scene, quadGeo);

  // Flying golden score orbs (Bezier curves from pair impact → top-left score plaque!)
  const orbs = [];

  let dangerLevel = 0;

  function toOrtho(x, y, vp) {
    return { ox: x, oy: vp.height - y };
  }

  function silkArc(curve, vp, duration, target, firstElapsed = null) {
    silk.start(curve, vp, duration, target, firstElapsed);
  }

  function spawnScoreOrbs(fromX, fromY, toX, toY, vp, count, onArrive) {
    const a = toOrtho(fromX, fromY, vp);
    const b = toOrtho(toX, toY, vp);
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) * 0.5) * 46 + rand(-22, 22);
      const midX = lerp(a.ox, b.ox, 0.42) + spread;
      const midY = lerp(a.oy, b.oy, 0.38) + rand(-36, 48);
      orbs.push({
        ax: a.ox + rand(-12, 12), ay: a.oy + rand(-12, 12),
        cx: midX, cy: midY,
        bx: b.ox, by: b.oy,
        t: -i * .019,
        dur: rand(.18, .23),
        px: a.ox, py: a.oy,
        onArrive: i === 0 || i === count - 1 ? onArrive : null,
      });
    }
  }

  function trail(ax, ay, bx, by, vp) {
    const a = toOrtho(ax, ay, vp);
    const b = toOrtho(bx, by, vp);
    const dist = Math.hypot(b.ox - a.ox, b.oy - a.oy);
    if (dist < 1.5) return;
    const steps = clamp(Math.ceil(dist / 7), 1, 12);
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      padd.emit({
        px: lerp(a.ox, b.ox, f) + rand(-2.5, 2.5),
        py: lerp(a.oy, b.oy, f) + rand(-2.5, 2.5),
        pz: 120,
        vx: rand(-18, 18), vy: rand(-12, 22),
        c0: JADE_BRIGHT, c1: GOLD_DEEP, bright: 0.95,
        s0: rand(8, 13), s1: 2,
        life: rand(.064,.115), tile: TILE.glow, alpha: 0.34, fadeIn: 0.02,
      });
    }
    if (Math.random() < 0.35) {
      const dx = (b.ox - a.ox) / dist, dy = (b.oy - a.oy) / dist;
      padd.emit({
        px: b.ox + rand(-4, 4), py: b.oy + rand(-4, 4), pz: 122,
        vx: -dx * rand(30, 85) + rand(-35, 35),
        vy: -dy * rand(30, 85) + rand(-25, 45),
        c0: WHITE, c1: GOLD, bright: 1.4,
        s0: rand(5, 8.5), s1: 1, life: rand(.09, .145),
        grav: 160, drag: 2.2, tile: TILE.spark, stretch: 0.012, alpha: 0.9,
      });
    }
  }

  function rackLand(x, y, width, vp, slotIndex = -1) {
    const { ox, oy } = toOrtho(x, y, vp);
    const slot = slotGlows[slotIndex];
    if (slot) {
      slot.flash = 1;
      slot.flashCol.copy(GOLD);
      for (const sign of [-1, 1]) {
        const x0 = ox + sign * width * .46;
        const y0 = oy - width * .54;
        sparkle(x0, y0, width * .32, .105);
        for (let i = 0; i < 4; i++) {
          padd.emit({
            px: x0, py: y0, pz: 132,
            vx: sign * width * rand(.12,.66), vy: width * rand(.65,1.84),
            c0: GOLD_HOT, c1: GOLD, s0: width * .09, s1: 1,
            life: rand(.074,.156), delay: .005 * i,
            grav: width * 3.4, drag: 2.8, tile: TILE.spark, stretch: .008, alpha: .95,
          });
        }
      }
    } else {
      // Undo settles on the board, without a well to light up.
      rings.spawn({
        x: ox, y: oy, color: JADE_BRIGHT, bright: 1,
        r0: width * .4, r1: width * 1.06, life: .146, width: .032, sy: .83, alpha: .69,
      });
    }
  }

  function reliefPulse(slotAnchors, vp) {
    for (let i = 0; i < slotGlows.length; i++) {
      slotGlows[i].flash = 1 + i * 0.095;
      slotGlows[i].flashCol.copy(JADE_BRIGHT);
      const a = slotAnchors[i];
      if (!a) continue;
      const { ox, oy } = toOrtho(a.x, a.y, vp);
      rings.spawn({
        x: ox, y: oy, z: 128, color: JADE_BRIGHT, bright: 1.3,
        r0: a.width * .44, r1: a.width * .92, life: .17, delay: i * .028, width: .019, alpha: .56,
      });
    }
  }

  function bloom(ox,oy,width,combo,delay,final) {
    // Light travels from the centre seam into the rail. The petals
    // decelerate quickly, then tumble below the debris on the next beat.
    if (!final) {
      const rank = clamp(Math.floor((combo-5)/10),0,railColors.length-1);
      if (rank>railTier) {
        railTier = rank;
        railTime = 1.5;
      }
      for (let i=0;i<4;i++) {
        const slot=slotGlows[i];
        slot.flash=1+Math.abs(i-1.5)*.28;
        slot.flashCol.copy(railColors[railTier]);
      }
    }
    for (const side of [-1,1]) {
      for (let i=0;i<8;i++) {
        const lane=(i+.5)/8;
        palpha.emit({
          px:ox+side*width*rand(.35,.76),py:oy+width*rand(-.34,.34),
          vx:side*width*(1.35+lane*8.4),vy:width*rand(-2.8,3.35),
          spin:side*rand(4.1,11),grav:width*rand(8,14),drag:3.85,
          s0:width*rand(.21,.43),s1:width*.075,tile:TILE.petal,
          c0:i%3 ? WHITE : BLUSH,c1:ROSE,alpha:.97,fadeIn:.055,
          delay:delay+.012*i,life:rand(.52,.87)
        });
      }
    }
  }

  function edgeBurst(vp, contactY, combo, rescue, final) {
    const rank = final ? 4 : rescue ? 2 : clamp(Math.floor(combo / 5), 1, 4);
    const unit = Math.min(vp.width, vp.height);
    // A rescue lifts the light from the foot of the table into the rack.
    const strike = rescue ? 0 : contactY;
    edge.start(rank, rescue, final, strike / vp.height);
    const accent = rescue || rank === 1 ? MINT : final || rank === 2 ? GOLD : AMBER;
    const count = Math.round((5 + rank * 2) * Math.min(1, .56 * vp.height / unit));
    for (const side of [-1, 1]) {
      const x = side < 0 ? vp.width : 0;
      for (let i = 0; i < count; i++) {
        const y = vp.height * (i + rand(.15, .85)) / count;
        const wave = edgeTravel * Math.abs(y - strike) / unit;
        const delay = wave + rand(.006, .06);
        const vx = side * unit * rand(.34, .79);
        const vy = Math.sign(y - strike) * unit * rand(.37, .83);
        // Glints surf the moving lip, then the heavier flecks turn over
        // and fall. Short-side units keep the arcs clear of the centre.
        padd.emit({
          px: x + side * unit * .033, py: y, pz: 150, vx: vx * .52, vy: vy * .72,
          s0: unit * rand(.056,.099), s1: unit * .022, c0: GOLD_HOT, c1: accent,
          tile: TILE.flare, rot: .07, spin: side * .93, delay, life: .43, drag: 4.6,
        });
        padd.emit({
          px: x + side * unit * .025, py: y, pz: 150, vx: vx * 1.6, vy: vy * 1.9,
          tile: TILE.streak, stretch: 4.1 / unit, c0: GOLD_HOT, c1: accent,
          s0: unit * .033, s1: unit * .009, delay: wave, life: .175, drag: 6,
        });
        for (let j = 0; j < 2; j++) {
          flakes.spawn({
            x, y, z: 152, vx: vx * (j ? .71 : 1.28), vy: vy + unit * rand(.07,.55),
            size: unit * rand(.013,.026), color: j ? GOLD : i % 3 ? GOLD_HOT : accent,
            delay: delay + j * .067, life: rand(.33,.55), grav: unit * 2.75, drag: 3.7,
          });
        }
        if (rank >= 2) {
          padd.emit({
            px: x + side * unit * .018, py: y, pz: 150,
            vx: side * unit * rand(.16,.51), vy: unit * rand(.09,.52),
            s0: unit * rand(.012,.024), s1: 1, c0: WHITE, c1: accent,
            tile: TILE.diamond, spin: side * 8, delay: delay + .17, life: .34,
            grav: unit * 1.86, drag: 2.2,
          });
        }
      }
    }
  }

  function pairImpact(x, y, width, combo, bonus, vp, isFinal, fractureDelay, gap=0, rescue=false) {
    const { ox, oy } = toOrtho(x, y, vp);
    const tier = clamp(combo, 1, 8);
    rescue = rescue && !isFinal && !bonus;
    contact.start(ox, oy, width);
    impactFrame = true;

    // Compression ejects two small fans from the joint. Keep the upper
    // fan clear of the multiplier and the middles of both faces clear
    // for the fracture lines. Speeds are measured in tile widths/sec.
    const hasLabel = isFinal || rescue || (combo >= 2 && !bonus);
    // A single pressure wave reads through the breaking silhouettes. A
    // delayed echo marks milestones without a permanent full-screen glow.
    const milestone = rescue || isSlam(combo,bonus,isFinal);
    if (milestone) {
      edgeBurst(vp,oy,combo,rescue,isFinal);
      bloom(ox,oy,width,combo,fractureDelay,isFinal || rescue);
      const radius = width * (isFinal ? 2.12 : 1.41 + tier * .048);
      rings.spawn({ x:ox, y:oy, z:146, r0:width*.31, r1:radius, sy:.79,
        color:rescue ? MINT : tier>=5 ? GOLD : GOLD_HOT, life:.255, width:.068, fill:.045,
        alpha:.95, bright:1.32 });
      rings.spawn({ x:ox, y:oy, z:146, r0:width*.83, r1:radius*1.10,
        sy:.79, color:GOLD, life:.27, width:.034, alpha:.84, fill:0, delay:.055 });
    }
    for (const end of [-1, 1]) {
      const lift = end > 0 && hasLabel ? .56 : 1;
      for (const side of [-1, 1]) {
        const scatterAt = fractureDelay + (side<0 ? gap : 0);
        const vx = side * rand(2.7, 5.4);
        const vy = end * lift * rand(7.1, 10.4);
        palpha.emit({
          px: ox + side * width * .024, py: oy + end * width * .60,
          vx: width * vx, vy: width * vy,
          tile: TILE.streak, stretch: .39 / width, c0: WHITE, c1: GOLD,
          s0: width * .15, s1: width * .045,
          life: .079, drag: 6, fadeIn: .015,
        });
        flakes.spawn({
          x: ox + side * width * .02, y: oy + end * width * .61, z: 150,
          vx: width * vx * .79, vy: width * vy * .74, vz: rand(-36, 36),
          size: width * rand(.054, .084), color: side === end ? WHITE : GOLD,
          life: rand(.13, .173), grav: width * 22, drag: 4.5,
        });

        // The corners flick out along the impact axis as the shell breaks.
        const x = ox + side * width * .97, y = oy + end * width * .56;
        const out = side * width * rand(6.9, 9.2);
        palpha.emit({
          px: x, py: y,
          vx: out, vy: end * width * rand(.8, 2.4),
          tile: TILE.streak, stretch: .48 / width, c0: GOLD_HOT, c1: GOLD_DEEP,
          s0: width * .108, s1: width * .03,
          delay: scatterAt - .005, life: .083, drag: 5, fadeIn: .018,
        });
        flakes.spawn({
          x, y, z: 150, vx: out * .86, vy: end * width * rand(1.2, 3.3),
          size: width * rand(.048, .09), color: end === side ? GOLD_HOT : JADE_BRIGHT,
          life: rand(.133, .19), grav: width * 18, drag: 5,
        });
        // Small bright flecks outrun the heavier pieces. Stagger their
        // release so they catch the light as the porcelain turns over.
        for (let i = 0; i < 2; i++) {
          const size = width * (i ? .105 : .21);
          palpha.emit({
            px: ox + side * width * rand(.32,.76), py: oy + end * width * .44,
            vx: side * width * rand(6.1,12), vy: end * lift * width * rand(6.3,10.2),
            tile: i ? TILE.diamond : TILE.flare, c0: WHITE, c1: GOLD,
            s0: size, s1: size * .32, rot: .18 * side, spin: side * (i ? 17 : 4),
            delay: scatterAt + i * .022, life: rand(.119,.178),
            grav: width * 25, drag: 6, fadeIn: .12,
          });
        }
        if (milestone || bonus) {
          palpha.emit({
            px: x, py: y, vx: out * .69, vy: end * width * rand(2.7, 4.6),
            tile: TILE.diamond, c0: WHITE, c1: tier >= 6 ? MINT : GOLD,
            s0: width * .093, s1: 1, spin: side * 12,
            delay: scatterAt, life: .116, grav: width * 21, drag: 4, fadeIn: .02,
          });
        }
      }
    }

    // Never overwrite a fifth-pair badge before the player can read it.
    if (hasLabel && (milestone || !stamp.busy || !stamp.slam || stamp.t>=.34)) {
      const st = stamp;
      st.busy = true;
      st.pending = combo;
      st.final = isFinal;
      st.rescue = rescue;
      st.first = true;
      st.slam = milestone;
      st.t = -(fractureDelay + (isFinal ? .18 : milestone ? .036 : .096));
      st.life = isFinal ? .56 : milestone ? .75 : .50;
      st.baseW = Math.min(vp.width*.72,width*(isFinal ? 3.16 : milestone ? 3.42 : 2.38));
      st.baseH = st.baseW * st.cv.height / st.cv.width;
      st.floor = oy + width * (isFinal ? -.28 : .66);
      st.mesh.visible = false;
    }
  }

  function sparkle(x, y, size, life) {
    palpha.emit({
      px: x, py: y, pz: 148, c0: GOLD, c1: AMBER, rot: 0,
      s0: size * 1.65, s1: size, life, tile: TILE.glow, alpha: 0.76, fadeIn: 0.02,
    });
    padd.emit({
      px: x, py: y, pz: 149, c0: GOLD, c1: AMBER, rot: 0,
      s0: size * 2, s1: size * 1.85, life, tile: TILE.glow, alpha: 0.79, fadeIn: 0.02,
    });
    padd.emit({
      px: x, py: y, pz: 150, c0: WHITE, c1: GOLD_HOT, bright: 1.25,
      s0: size, s1: size * 0.72, life, tile: TILE.flare, rot: 0, alpha: 1, fadeIn: 0.02,
    });
  }

  function cornerGlint(x, y, width, vp) {
    const { ox, oy } = toOrtho(x + width * 0.405, y - width * 0.545, vp);
    sparkle(ox, oy, width * 0.34, 0.44);
  }

  function starBurst(x, y, vp) {
    const { ox, oy } = toOrtho(x, y, vp);
    rings.spawn({
      x: ox, y: oy, z: 182, color: GOLD_HOT, bright: 1.65,
      r0: 8, r1: 58, life: 0.36, width: 0.24, fill: 0.14, alpha: 0.9,
    });
    padd.emit({
      px: ox, py: oy, pz: 184, c0: WHITE, c1: GOLD, bright: 1.9,
      s0: 76, s1: 14, life: 0.28, tile: TILE.flare, spin: 3, alpha: 0.98, fadeIn: 0.02,
    });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * TAU + rand(-0.2, 0.2);
      const spd = rand(85, 220);
      padd.emit({
        px: ox, py: oy, pz: 185,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd + 30,
        c0: WHITE, c1: GOLD_HOT, bright: 1.5,
        s0: rand(6, 11), s1: 1.5, life: rand(0.32, 0.56),
        grav: 300, drag: 2.2, tile: TILE.spark, stretch: 0.012, alpha: 0.95,
      });
    }
  }

  function victoryFountain(vp) {
    const cx = vp.width * 0.5, cy = vp.height * 0.50;
    for (let i = 0; i < 56; i++) {
      const ang = rand(-Math.PI * 0.15, Math.PI * 1.15);
      const spd = rand(180, 540);
      flakes.spawn({
        x: cx + rand(-vp.width * 0.24, vp.width * 0.24),
        y: cy + rand(-40, 40),
        z: 155,
        vx: Math.cos(ang) * spd * 0.78,
        vy: Math.abs(Math.sin(ang)) * spd + rand(130, 270),
        vz: rand(-40, 40),
        size: rand(7, 15),
        color: i % 3 === 0 ? JADE_BRIGHT : i % 2 === 0 ? GOLD_HOT : GOLD,
        life: rand(0.95, 1.7), grav: 440, drag: 1.1,
      });
    }
    for (let i = 0; i < 34; i++) {
      const ang = rand(0, TAU);
      const spd = rand(120, 390);
      padd.emit({
        px: cx + rand(-40, 40), py: cy + rand(-30, 30), pz: 152,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd + rand(80, 180),
        c0: WHITE, c1: GOLD, bright: 1.6,
        s0: rand(8, 16), s1: 2, life: rand(0.55, 1.1),
        grav: 260, drag: 1.2, tile: TILE.flare, spin: rand(-5, 5), alpha: 0.95,
      });
    }
    rings.spawn({
      x: cx, y: cy, z: 142, color: GOLD_HOT, bright: 1.6,
      r0: 20, r1: vp.width * 0.64, life: 0.68, width: 0.16, fill: 0.08, alpha: 0.85,
    });
  }

  function setDanger(isNearFull) { dangerLevel = isNearFull ? 1 : 0; }
  function resetFever() { edge.release(); }
  function getFever() { return edge.level(); }

  function updateStamp(rdt, vp, slots, occupied) {
    const st = stamp;
    if (!st.busy) return false;
    // The current frame's elapsed time belongs to the approaching pair.
    // Count the text delay from the first frame of actual contact.
    if (!st.first) st.t += rdt;
    st.first = false;
    if (st.t < 0) return true;
    const k = st.t / st.life;
    if (k >= 1) {
      st.busy = false;
      st.mesh.visible = false;
      return false;
    }
    // Rise into the vacant part of the rack. Return the space immediately
    // when another tile lands, without covering the player's next pair.
    const well = slots?.[0];
    const canDock = !st.slam && slots?.length === 4 && occupied < 1;
    const rackBottom = well ? well.y + well.boxH * .5 : 0;
    const ceiling = vp.height - rackBottom - 3;
    const fit = canDock ? Math.min(1.12,well.boxH*1.22/st.baseH) :
      clamp((ceiling - st.floor) / (st.baseH * 1.1), .84, 1);
    const h = st.baseH * fit, w = st.baseW * fit;
    const jump = ease.outCubic(Math.min(1,k*3.5));
    const y = canDock ? vp.height - well.y - h*.25*(1-jump)
      : st.final ? st.floor+h*(.34+.32*jump+.21*k)
      : ceiling-h*(.85-.34*jump);
    const center = canDock ? (slots[2].x+slots[3].x)*.5 : vp.width*.5;
    if (!st.mesh.visible) {
      // Rasterize on the accent beat, keeping the collision frame light.
      if (st.combo !== st.pending || st.wasFinal !== st.final || st.wasRescue !== st.rescue) {
        st.combo = st.pending;
        st.wasFinal = st.final;
        st.wasRescue = st.rescue;
        paintComboBadge(st.cv, st.combo, st.final, st.rescue);
        st.tex.needsUpdate = true;
      }
      st.mesh.visible = true;
      if (st.combo >= 3 || st.final || st.rescue) {
        for (const sign of [-1,1]) {
          padd.emit({
            px: center + sign * w * .456, py: y + h * .31,
            vx: sign * w * .17, vy: h * .54, pz: 177,
            tile: TILE.flare, spin: sign * .9, rot: 0, c0: WHITE, c1: GOLD,
            s0: h * .33, s1: h * .13, delay: sign < 0 ? .016 : .053,
            life: .137, fadeIn: .07,
          });
        }
      }
    }
    const pop = (.54 + .46*ease.outBack(Math.min(1,k*4))) * (1 - .14*Math.max(0,(k-.78)/.22)**2);
    st.mesh.position.set(center, y, 165);
    st.mesh.scale.set(w * pop, h * pop, 1);
    st.mat.opacity = Math.min(1, .52+9*k, (1-k)/.25);
    return true;
  }

  function update(dt, rdt, vp, slotAnchors, litMask = 0, reduced = prefersReducedMotion(), occupied = 0, windingUp = false) {
    if (reduced) {
      const danger = dangerLevel;
      clear();
      dangerLevel = danger;
    }
    let active = false;

    // Update flying score orbs
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.t += rdt;
      if (o.t < 0) { active = true; continue; }
      const k = clamp(o.t / o.dur, 0, 1);
      const f = ease.inOutCubic(k);
      const u = 1 - f;
      const nx = u * u * o.ax + 2 * u * f * o.cx + f * f * o.bx;
      const ny = u * u * o.ay + 2 * u * f * o.cy + f * f * o.by;
      padd.emit({
        px: nx, py: ny, pz: 175,
        vx: (nx - o.px) * 1.5, vy: (ny - o.py) * 1.5,
        c0: WHITE, c1: GOLD, bright: 1.65,
        s0: 14 * (1 - k * 0.35), s1: 2, life: .072,
        tile: TILE.glow, alpha: 0.85, fadeIn: 0.02,
      });
      o.px = nx;
      o.py = ny;
      if (k >= 1) {
        orbs.splice(i, 1);
        padd.emit({
          px: o.bx, py: o.by, pz: 176, c0: WHITE, c1: GOLD_HOT, bright: 1.9,
          s0: 31, s1: 6, life: .106, tile: TILE.flare, spin: 4, alpha: 0.95, fadeIn: 0.02,
        });
        o.onArrive?.();
      } else {
        active = true;
      }
    }

    // Keep the first impact sample just beyond the particles' fade-in.
    // A long frame must not consume the burst before it is presented.
    const burstDt = impactFrame ? Math.min(dt, .012) : dt;
    // Chips keep travelling while the two cracked faces hold still.
    const chipDt = impactFrame ? Math.min(rdt, .006) : rdt;
    impactFrame = false;
    if (windingUp && !stamp.slam) {
      stamp.busy = false;
      stamp.mesh.visible = false;
    } else if (updateStamp(rdt, vp, slotAnchors, occupied)) active = true;
    if (padd.update(burstDt)) active = true;
    if (palpha.update(chipDt)) active = true;
    if (rings.update(burstDt)) active = true;
    if (flakes.update(chipDt)) active = true;

    if (contact.update(rdt)) active = true;
    if (silk.update(rdt, vp)) active = true;

    if (slotAnchors && vp) {
      railTime = Math.max(0, railTime-rdt);
      for (let i = 0; i < 4; i++) {
        const g = slotGlows[i];
        const a = slotAnchors[i];
        g.flash = Math.max(0, g.flash - rdt * 5.25);
        const signal = (litMask & (1 << i)) ? 1 : dangerLevel && i === 3 ? 2 : 0;
        g.age = g.signal === signal ? g.age + rdt : 0;
        g.signal = signal;
        const pulse = reduced ? 0 : Math.max(0, 1 - g.age / 1.15);
        let alpha = 0;
        if (g.flash > .01) {
          g.mat.uniforms.uCol.value.copy(g.flashCol);
          g.mat.uniforms.uPulse.value = (1 - g.flash) * 1.49;
          alpha = g.flash > 1 ? 0 : Math.sqrt(g.flash);
          active = true;
        } else if (signal) {
          // After two breaths the outline stays visible without keeping
          // an otherwise static table in the animation loop.
          const beat = Math.cos(g.age * 11.1) * pulse;
          if (signal === 1) g.mat.uniforms.uCol.value.copy(GOLD);
          else g.mat.uniforms.uCol.value.copy(AMBER).lerp(CRIMSON, .58 + .25 * beat);
          alpha = .66 + .28 * beat;
          g.mat.uniforms.uPulse.value = -1;
          if (pulse > 0) active = true;
        } else if (railTime>0) {
          const sweep = 1.5-railTime-i*.086;
          g.mat.uniforms.uCol.value.copy(railColors[railTier]);
          g.mat.uniforms.uPulse.value = (sweep-.26)*1.6;
          alpha = (.29+.31*Math.exp(-30*(sweep-.54)**2))*Math.min(1,railTime*2.4);
          active = true;
        }
        if (a && alpha > 0.005) {
          const { ox, oy } = toOrtho(a.x, a.y, vp);
          g.mesh.position.set(ox, oy, 115);
          g.mesh.scale.set((a.boxW || a.width * 1.12) * 1.28,
            (a.boxH || a.width * 1.31) * 1.28, 1);
          g.mat.uniforms.uAlpha.value = alpha;
          g.mesh.visible = true;
        } else {
          g.mesh.visible = false;
        }
      }
    }

    if (edge.update(chipDt, vp)) active = true;

    return active;
  }

  function clear() {
    padd.clear();
    palpha.clear();
    rings.clear();
    flakes.clear();
    orbs.length = 0;
    stamp.busy = false;
    stamp.mesh.visible = false;
    silk.clear();
    contact.clear();
    impactFrame = false;
    railTime = 0;
    railTier = -1;
    for (const g of slotGlows) { g.flash = 0; g.age = 0; g.signal = 0; g.mesh.visible = false; }
    dangerLevel = 0;
    edge.clear();
  }

  return {
    silkArc,
    cornerGlint,
    spawnScoreOrbs,
    trail,
    rackLand,
    reliefPulse,
    pairImpact,
    starBurst,
    victoryFountain,
    setDanger,
    resetFever,
    getFever,
    update,
    clear,
  };
}

// 3D Perspective Board-Space WebGL VFX
export function createBoardVfx(scene) {
  const tex = makeParticleSheet();
  const padd = new ParticlePool(scene, 200, true, 16, tex, true);
  const rings = new RingPool(scene, 14, 15, true);

  const moteCount = 16;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = rand(-5.2, 5.2);
    motePos[i * 3 + 1] = rand(0.6, 3.6);
    motePos[i * 3 + 2] = rand(-5.8, 5.8);
    moteSeed[i * 3] = rand(0, TAU);
    moteSeed[i * 3 + 1] = rand(0.3, 0.75);
    moteSeed[i * 3 + 2] = rand(0.7, 1.4);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 3));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uSpan: { value: 6 },
      uPixelRatio: { value: Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1, 2) },
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uCenter;
      uniform float uSpan;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position * (uSpan / 6.0) + uCenter;
        float ph = aSeed.x + uTime * aSeed.y;
        p.x += sin(ph * 0.8) * 0.38;
        p.y += mod(uTime * 0.14 * aSeed.y + aSeed.x, 3.4);
        p.z += cos(ph * 0.65) * 0.38;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((36.0 * aSeed.z * uPixelRatio) / max(-mv.z, 1.0), 4.0, 12.0);
        vAlpha = (0.09 + 0.09 * sin(ph * 1.4)) * smoothstep(0.0, 0.7, p.y);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = pow(1.0 - d, 3.0) * vAlpha;
        gl_FragColor = vec4(1.0, 0.86, 0.50, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 14;
  scene.add(motes);

  function frameCenter(center, span) {
    moteMat.uniforms.uCenter.value.set(center.x, 0.1, center.z);
    moteMat.uniforms.uSpan.value = Math.max(4, span * 0.85);
  }

  // The enamel shader owns its lighting. Soft projected light and dust
  // are depth-tested here, so lifted pieces pass in front of the afterglow.
  function lightPulse(pos, color = GOLD_HOT, peak = 4.2, life = .28, dist = 10) {
    padd.emit({
      px: pos.x, py: pos.y, pz: pos.z,
      tile: TILE.glow, c0: color, c1: GOLD,
      s0: dist * .18, s1: dist * .42,
      fadeIn: .095, alpha: Math.min(.21, peak * .032), life,
    });
  }

  function impactAt(worldPos, combo = 1) {
    const tier = clamp(combo, 1, 8);
    lightPulse(new THREE.Vector3(worldPos.x, worldPos.y + .88, worldPos.z),
      tier >= 5 ? MINT : GOLD, 5 + .36 * tier, .105 + tier * .005, 10.5);
    for (let i = 0; i < 6 + tier; i++) {
      const a = rand(0,TAU);
      const x = Math.cos(a), z = Math.sin(a);
      padd.emit({
        px: worldPos.x + x, py: worldPos.y + .72, pz: worldPos.z + z,
        vx: x * 4.3, vy: rand(1.83, 4.25), vz: z * 4.3,
        tile: TILE.spark, c0: GOLD_HOT, c1: GOLD,
        s0: .16, s1: .02, delay: rand(.012,.045), fadeIn: .05,
        life: rand(.13,.22), drag: 3.6, grav: 14,
      });
    }
  }

  function tileBurst(worldPos, kind = 'reveal') {
    const isReveal = kind === 'reveal';
    const isUnlock = kind === 'unlock';
    const col = isReveal ? JADE_BRIGHT : isUnlock ? JADE : GOLD_HOT;
    rings.spawn({
      x: worldPos.x, y: worldPos.y + 0.06, z: worldPos.z,
      color: col, bright: isUnlock ? 1.0 : 1.4,
      r0: 0.25, r1: isUnlock ? 1.05 : 1.55,
      life: isUnlock ? .124 : .17,
      width: 0.26, fill: 0.1, flat: true, alpha: isUnlock ? 0.55 : 0.85,
    });
    if (isReveal) {
      lightPulse(new THREE.Vector3(worldPos.x, worldPos.y + 1.2, worldPos.z), JADE_BRIGHT, 11, .145, 7);
      for (let i = 0; i < 10; i++) {
        const ang = rand(0, TAU);
        const spd = rand(1.4, 3.8);
        padd.emit({
          px: worldPos.x, py: worldPos.y + 0.4, pz: worldPos.z,
          vx: Math.cos(ang) * spd, vy: rand(1.5, 3.8), vz: Math.sin(ang) * spd,
          c0: WHITE, c1: JADE_BRIGHT, bright: 1.5,
          s0: rand(0.12, 0.22), s1: 0.02,
          life: rand(.154,.25), grav: 6, drag: 2.0, tile: TILE.spark, stretch: 0.12, alpha: 0.9,
        });
      }
    }
  }

  function update(dt, rdt) {
    moteMat.uniforms.uTime.value += rdt;
    let active = false;
    if (padd.update(dt)) active = true;
    if (rings.update(dt)) active = true;
    return active;
  }

  function clear() {
    padd.clear();
    rings.clear();

  }

  return { frameCenter, lightPulse, impactAt, tileBurst, update, clear };
}
