// Board-space reactions and screen-space flight effects share the particle,
// shockwave and gold foil pools. Overlay coordinates are local CSS pixels.
import * as THREE from 'three';
import { clamp, lerp, ease, rand, pairProgress } from './jade-clock.js';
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
const COMBO_DELAY = .065;

export const TILE = { glow: 0, spark: 1, plum: 2, ring: 3, flare: 4, diamond: 5, streak: 6, disc: 7 };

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
    (x, y) => Math.max(0, 1 - Math.abs(Math.hypot(x, y) - 5.9) / 1.45),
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
        g.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`;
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
    ax = vec2(c, s) * size;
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
      const scaleT = this.m[i8 + 5] === TILE.plum ? Math.pow(k, 2.6) : ease.outCubic(k);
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

  spawn({ x, y, z = 0, vx, vy, vz = 0, size, color, life, grav = 420, drag = 1.6, floorY = null }) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({
      x, y, z, vx, vy, vz,
      rx: rand(0, TAU), ry: rand(0, TAU), rz: rand(0, TAU),
      wx: rand(-11, 11), wy: rand(-14, 14), wz: rand(-10, 10),
      size, col: color.clone(), t: 0, life, grav, drag, floorY, phase: rand(0, TAU),
    });
  }

  update(dt) {
    const arr = this.list;
    for (let i = arr.length - 1; i >= 0; i--) {
      const d = arr[i];
      d.t += dt;
      if (d.t >= d.life) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      const dr = Math.exp(-d.drag * dt);
      d.vx *= dr;
      d.vy = d.vy * dr - d.grav * dt;
      d.vz *= dr;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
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
      d.rx += d.wx * dt;
      d.ry += d.wy * dt;
      d.rz += d.wz * dt;
    }
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      const k = d.t / d.life;
      const scale = d.size * Math.min(1, (1 - k) / .48);
      this._p.set(d.x, d.y, d.z);
      this._e.set(d.rx, d.ry, d.rz);
      this._q.setFromEuler(this._e);
      this._s.setScalar(scale);
      this._m4.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m4);
      const glint = 0.78 + 0.55 * Math.abs(Math.sin(d.ry * 1.4 + d.phase));
      this._c.copy(d.col).multiplyScalar(glint);
      this.mesh.setColorAt(i, this._c);
    }
    this.mesh.count = arr.length;
    if (arr.length > 0) {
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


// Slot glow & fever edge aura shader
const GLOW_QUAD_FS = `
uniform vec3 uCol;
uniform float uAlpha;
uniform float uMode;
uniform float uPulse;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2. - 1.;
  if (uMode < .5) {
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
  } else {
    float edge = max(abs(p.x), abs(p.y));
    float frame = smoothstep(.79, 1., edge);
    float corner = smoothstep(.91, 1.38, length(p));
    float a = (frame * .52 + corner * .42) * uAlpha;
    if (a < .002) discard;
    gl_FragColor = vec4(uCol, a);
  }
}
`;

// The light sits on the bevels where the tiles meet. Keep it narrow so
// neither symbol is obscured. uAge is in seconds relative to first contact.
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
        // Distances are measured in tile widths. The impact has a white
        // cutting edge, a warm shoulder, and only a few frames of falloff.
        vec2 p = abs((vUv - .5) * vec2(3.86, 1.54));
        float t = max(0., uAge);
        float entry = smoothstep(-.055, 0., uAge);
        float snap = step(0., uAge) * (1. - smoothstep(.015,.079,t));
        float edge = abs(p.x - (.017 + .077 * p.y));
        float bounce = exp(-edge * 14.) * (1. - smoothstep(.12, .68, p.y));
        float seam = exp(-edge * 74.) * (1. - smoothstep(.15, .49, p.y));
        float warm = (.46 * bounce + .4 * seam) * entry * (1. - smoothstep(.01,.115,t));
        vec2 d = p / vec2(.46,.66);
        float aa = max(.006, fwidth(d.x) * .6);
        float point = sqrt(d.x) + sqrt(d.y);
        float star = 1. - smoothstep(.95 - aa, 1. + aa, point);
        float rays = exp(-d.x * 69.) * (1. - smoothstep(.3,1.,d.y))
                   + exp(-d.y * 55.) * (1. - smoothstep(.3,1.,d.x));
        float core = (star + rays + 1.62 * exp(-dot(d,d) * 36.)) * snap;

        // Paired, travelling chisel-shaped sparks start at the outside
        // edges. A break over each suit keeps the glyph readable.
        float run = min(t * 13., 1.);
        float x = p.x - run * .35;
        float line = abs(p.y - (.035 + .126 * (x - .87)));
        float taper = smoothstep(.85,1.02,x) * (1. - smoothstep(1.08,1.55,x));
        float width = (.011 + .026 * taper) * (1. - .67 * run);
        float jet = (1. - smoothstep(.003,width + .003,line)) * taper;
        float hot = (jet + .49 * exp(-line * 23.) * taper) * snap;
        float gold = (exp(-point * 2.18) + 1.1 * exp(-dot(d,d) * 14.)) * snap;
        // Six small flecks converge with the faces. They share the
        // approach clock so a prior pair cannot delay the cue.
        float cue = 0.;
        if (uAge < 0.) {
          vec2 q = p / vec2(.65,.37);
          float d = min(q.x, abs(q.x * .5 - q.y * .8660254));
          float fraction = clamp(-uAge / .064, 0., 1.);
          float radial = abs(length(q) - fraction);
          cue = (1. - smoothstep(.008,.032,d)) * (1. - smoothstep(.014,.18,radial))
              * smoothstep(.02,.21,fraction) * (1. - smoothstep(.72,1.,fraction));
        }
        float alpha = warm + core + hot + gold + cue;
        if (alpha < .003) discard;
        vec3 color = mix(vec3(1.,.55,.01), vec3(1.,1.,.96), min(1., core + jet * .93 + cue * .82));
        gl_FragColor = vec4(color, min(1., alpha));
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
  function start(x, y, width, lead = 0) {
    // A second approaching pair must not erase the previous contact.
    if (lead && mesh.visible && mat.uniforms.uAge.value >= 0) return;
    fresh = lead === 0;
    mesh.position.set(x, y, 164);
    mesh.scale.set(width * 3.86, width * 1.54, 1);
    mat.uniforms.uAge.value = -lead;
    mesh.visible = true;
  }
  function update(dt) {
    if (!mesh.visible) return false;
    if (mat.uniforms.uAge.value < 0) {
      // The silk pass sets each approaching sample from the exact
      // remaining travel time. Only pairImpact starts a white flash.
      mesh.visible = false;
      return false;
    }
    // Trigger happens inside the simulation step. Display t = 0 once
    // before advancing, even when a 30 Hz frame straddles the impact.
    if (!fresh) mat.uniforms.uAge.value += dt;
    fresh = false;
    mesh.visible = mat.uniforms.uAge.value < .115;
    return mesh.visible;
  }
  return { start, update, clear: () => { mesh.visible = false; } };
}

function paintComboBadge(canvas, combo) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  const label = '连击×' + combo;
  const cx = w * 0.5, cy = h * 0.46;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = '900 128px "EnamelRounded", "PingFang SC", "Microsoft YaHei", sans-serif';
  const available = w - 78;
  const m = g.measureText(label);
  const y = cy + ((m.actualBoundingBoxAscent || 0) - (m.actualBoundingBoxDescent || 0)) * 0.5;
  const edge = (color, width, dy) => {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.strokeText(label, cx, y + dy, available);
  };

  // A raised ivory face with an inset gilt bevel over deep jade enamel.
  const grade = combo >= 8 ? 3 : combo >= 5 ? 2 : combo >= 3 ? 1 : 0;
  const rim = g.createLinearGradient(0, cy - 76, 0, cy + 80);
  rim.addColorStop(0, '#fff4ab');
  rim.addColorStop(.29, '#d98522');
  rim.addColorStop(.49, '#fff4a2');
  rim.addColorStop(.85, '#c97b11');
  rim.addColorStop(1, '#694008');
  const enamel = g.createLinearGradient(0, cy - 76, 0, cy + 72);
  enamel.addColorStop(0, grade >= 2 ? '#36bb88' : '#18936c');
  enamel.addColorStop(.38, '#0d6045');
  enamel.addColorStop(1, '#002921');
  g.shadowColor = 'rgba(10,19,7,0.55)';
  g.shadowBlur = 12;
  g.shadowOffsetY = 8;
  edge('#130f02', 44, 17);
  g.shadowColor = 'transparent';
  edge('#866022', 44, 14);
  edge('#031e18', 42, 11);
  edge(rim, 46, -1);
  edge(enamel, 37, 0);
  edge('#00281b', 23, 3);
  edge('#9e5e13', 13, 6);
  edge(grade >= 2 ? '#ffdf6c' : '#f2b938', 8, 3);
  edge('#fffdea', 2, -2);
  const grad = g.createLinearGradient(0, cy - 53, 0, cy + 56);
  grad.addColorStop(0, '#fffef0');
  grad.addColorStop(.38, grade === 3 ? '#fff2ac' : '#fff7dc');
  grad.addColorStop(1, ['#ffe1a0', '#ffcd5b', '#ffb630', '#ff9c12'][grade]);
  g.fillStyle = grad;
  g.fillText(label, cx, y, available);
}

// Reuse short, curved strips instead of dropping a chain of dots along
// the path. The narrow ivory core and warm falloff stay smooth at any FPS.
function silkPool(scene, contact) {
  const slots = [];
  function makeStrip() {
    const geo = new THREE.PlaneGeometry(1, 1, 48, 1);
    const material = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: 0 }, uFade: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uHead;
        uniform float uFade;
        void main() {
          float x = vUv.x;
          float taper = smoothstep(0., 0.13, x) * smoothstep(0., 0.09, uHead - x);
          float v = 2. * vUv.y - 1.;
          float y = abs(v);
          float core = 1. - smoothstep(0.035, 0.11, y / max(0.01, taper));
          float halo = exp(-5. * y) * 0.84;
          vec3 color = mix(vec3(1., .61, .035), vec3(1., .995, .82), core);
          float thread = abs(v - .38 * sin(x * 9. - uHead * 5.));
          float silk = .51 * (1. - smoothstep(.012, .085, thread));
          float tip = 1. - smoothstep(.01, .21, abs(uHead - x));
          color = mix(color, vec3(1., .94, .42), silk);
          gl_FragColor = vec4(color, min(1., halo + core + silk + tip * halo) * taper * uFade);
        }
      `,
      transparent: true, depthWrite: false,
      side: THREE.DoubleSide,
    });
    material.forceSinglePass = true;
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = 22;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const slot = { mesh, phase: material.uniforms, elapsed: 0, duration: 0 };
    slots.push(slot);
    return slot;
  }

  function start(curve, vp, duration, target, firstElapsed) {
    const slot = slots.find(s => !s.mesh.visible) || (slots.length < 12 ? makeStrip() : slots[0]);
    const { position, uv } = slot.mesh.geometry.attributes;
    const p = new THREE.Vector2(), tangent = new THREE.Vector2();
    const halfWidth = clamp(vp.height * .009, 6, 12);
    for (let i = 0; i < position.count; i++) {
      const f = uv.getX(i);
      curve.getPoint(f, p);
      curve.getTangent(f, tangent);
      const d = halfWidth * (uv.getY(i) * 2 - 1);
      position.setXYZ(i, p.x - d * tangent.y, vp.height - p.y - d * tangent.x, -50);
    }
    position.needsUpdate = true;
    slot.mesh.visible = true;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.firstElapsed = firstElapsed;
    slot.target = target;
  }

  function update(rdt, vp) {
    let active = false;
    for (const s of slots) {
      if (!s.mesh.visible) continue;
      // A staggered flight may have started partway through this frame.
      // The caller already knows exactly how much of it was travelled.
      s.elapsed += s.firstElapsed ?? rdt;
      s.firstElapsed = null;
      const k = Math.min(1, s.elapsed / s.duration);
      const lead = s.duration - s.elapsed;
      if (s.target && lead > 0 && lead <= .064) {
        contact.start(s.target.x, vp.height - s.target.y, s.target.width, lead);
      }
      const fade = clamp((-lead - .022) / .084, 0, 1);
      s.phase.uHead.value = pairProgress(k);
      s.phase.uFade.value = (1 - fade) * (1 - fade);
      if (fade >= 1) s.mesh.visible = false;
      else active = true;
    }
    return active;
  }
  return { start, update, clear: () => slots.forEach(s => { s.mesh.visible = false; }) };
}

// Overlay WebGL VFX (runs in fullscreen ortho scene: coordinates are canvas-local CSS pixels!)
export function createOverlayVfx(scene) {
  const tex = makeParticleSheet();
  const padd = new ParticlePool(scene, 460, true, 30, tex, false);
  const palpha = new ParticlePool(scene, 140, false, 29, tex, false);
  const rings = new RingPool(scene, 24, 28, false);
  const flakes = new FlakePool(scene, 220, 31, false);

  const slotGlows = [];
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const contact = contactLight(scene, quadGeo);
  let impactFrame = false;
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(0xffb554) }, uAlpha: { value: 0 }, uMode: { value: 0 }, uPulse: { value: 0 } },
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

  const feverMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(0xf6c45a) }, uAlpha: { value: 0 }, uMode: { value: 1 }, uPulse: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLOW_QUAD_FS,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const feverMesh = new THREE.Mesh(quadGeo, feverMat);
  feverMesh.visible = false;
  feverMesh.renderOrder = 25;
  feverMesh.frustumCulled = false;
  scene.add(feverMesh);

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
  const silk = silkPool(scene, contact);

  // Flying golden score orbs (Bezier curves from pair impact → top-left score plaque!)
  const orbs = [];

  let dangerLevel = 0;
  let feverLevel = 0;
  let feverTarget = 0;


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

  function pairImpact(x, y, width, combo, bonus, vp, isFinal = false) {
    const { ox, oy } = toOrtho(x, y, vp);
    const tier = clamp(combo, 1, 8);
    const strength = (bonus ? 0.8 : 1) * (1 + (tier - 1) * 0.035);

    contact.start(ox, oy, width);
    impactFrame = true;
    sparkle(ox, oy, width * .57, .105);
    // A narrow leading wave, then an echo while the porcelain recedes.
    rings.spawn({
      x: ox, y: oy, z: 0, color: GOLD,
      r0: width * 1.10, r1: width * 2.09,
      life: .144, width: .042, fill: 0, sy: .58, alpha: 1, bright: 1.22,
    });
    rings.spawn({
      x: ox, y: oy, color: tier >= 5 ? MINT : GOLD_HOT, bright: 1,
      r0: width * .88, r1: width * 1.90, life: .18,
      delay: .046, width: .018, sy: .59, alpha: tier >= 3 ? .64 : .50,
    });

    // Short outward needles start beyond the lifted faces. No long rays
    // across the rest of the board, even at the highest combo.
    for (let i = 0; i < 10; i++) {
      const a = (i + .5) * TAU / 10;
      const dx = Math.cos(a), dy = Math.sin(a) * .61;
      padd.emit({
        px: ox + dx * width * 1.12, py: oy + dy * width * 1.12,
        vx: dx * width * 8.6, vy: dy * width * 8.6,
        c0: WHITE, c1: GOLD, s0: width * .176, s1: width * .074,
        tile: TILE.streak, stretch: .007, life: .105, drag: 9, alpha: .98, fadeIn: .024,
      });
    }

    // Particles start on a projected ellipse rather than over the artwork.
    const sparkCount = Math.round(15 * strength);
    for (let i = 0; i < sparkCount; i++) {
      const ang = (i + rand(-0.25, 0.25)) * TAU / sparkCount;
      const dx = Math.cos(ang), dy = Math.sin(ang) * 0.65;
      const radius = width * rand(.78, 1.08);
      const spd = width * rand(4.2, 9.1);
      const star = i % 2 === 0;
      const delay = i % 4 === 0 ? .061 : 0;
      const px = ox + dx * radius, py = oy + dy * radius;
      palpha.emit({
        px, py, pz: 145,
        vx: dx * spd, vy: dy * spd + width * 0.38,
        c0: star ? GOLD_HOT : GOLD, c1: GOLD_DEEP, bright: 1.15,
        s0: width * (star ? .225 : .094), s1: 1.5,
        life: rand(.104, .189), grav: width * 9.2, drag: 5.1,
        tile: star ? TILE.flare : TILE.diamond, rot: 0, spin: star ? 0.65 : 4.0,
        delay, fadeIn: .055,
      });
      if (star) padd.emit({
        px, py, pz: 144, vx: dx * spd, vy: dy * spd + width * 0.38,
        c0: GOLD, c1: GOLD_HOT, life: .114, delay, grav: width * 9.2, drag: 5.1,
        s0: width * 0.31, s1: width * 0.08, tile: TILE.glow, alpha: 0.55,
      });
    }

    const flakeCount = Math.round(17 * strength + (isFinal ? 8 : 0));
    for (let i = 0; i < flakeCount; i++) {
      const ang = (i + rand(0.05, 0.95)) * TAU / flakeCount;
      const dx = Math.cos(ang), dy = Math.sin(ang) * 0.65;
      const spd = width * rand(6.8, 12.8);
      const radius = width * (Math.abs(dx) < .34 ? .26 : .86);
      flakes.spawn({
        x: ox + dx * radius, y: oy + dy * radius,
        z: 150,
        vx: dx * spd, vy: dy * spd + width * 1.03, vz: rand(-40, 40),
        size: rand(width * .082, width * .16),
        color: i % (tier >= 3 ? 3 : 4) === 0 ? MINT : i % 2 === 0 ? GOLD : GOLD_HOT,
        life: rand(.164, .272), grav: width * 22, drag: 6.5,
      });
    }

    // Brief five-petal accents follow the first splinters.
    // Flower bonuses and extended streaks get a fuller, jade-tinted spray.
    const flowerCount = bonus || isFinal || tier >= 8 ? 6 : tier >= 5 ? 4 : tier >= 2 ? 2 : 0;
    for (let i = 0; i < flowerCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const level = Math.floor(i / 2);
      const size = width * rand(.156,.205);
      palpha.emit({
        px: ox + side * width * (.82 + level * .13),
        py: oy + width * (.21 - level * .27), pz: 141,
        vx: side * width * rand(3.8,5.1), vy: width * (2.86 - level * 1.42),
        c0: level === 1 ? MINT : GOLD_HOT, c1: level === 1 ? JADE : GOLD,
        s0: size, s1: size * .12, life: .21 + level * .022, delay: .066 + level * .011,
        fadeIn: .062, grav: width * 16, drag: 3.8, tile: TILE.plum,
        spin: side * 8.2, alpha: .93,
      });
    }

    if (combo >= 2 && !bonus) {
      // The newest multiplier replaces the previous one on rapid pairs.
      const st = stamp;
      st.busy = true;
      st.pending = combo;
      st.first = true;
      st.t = -COMBO_DELAY;
      st.life = combo >= 5 ? .424 : .395;
      st.baseW = Math.min(vp.width * .48, width * (combo < 10 ? 1.78 : 1.97));
      st.baseH = st.baseW * st.cv.height / st.cv.width;
      st.x = clamp(ox, st.baseW * .56, vp.width - st.baseW * .56);
      st.y = oy + width * 1.093;
      st.mesh.visible = false;
    }

    if (combo >= 3) {
      feverMat.uniforms.uCol.value.copy(combo >= 5 ? MINT : GOLD);
      feverTarget = clamp((combo - 2) * .064, .10, .20);
      feverLevel = feverTarget;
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
  function resetFever() { feverTarget = 0; }
  function getFever() { return feverLevel; }

  function updateStamp(rdt, vp, well) {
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
    const rackBottom = well ? well.y + (well.boxH || well.width * 1.31) * .5 : 0;
    const limit = vp.height - rackBottom - st.baseH * .61 - 3;
    const y = Math.min(limit, st.y + st.baseH * .11 * ease.outCubic(k));
    if (!st.mesh.visible) {
      // Rasterize on the accent beat, keeping the collision frame light.
      if (st.combo !== st.pending) {
        st.combo = st.pending;
        paintComboBadge(st.cv, st.combo);
        st.tex.needsUpdate = true;
      }
      st.mesh.visible = true;
      if (st.combo >= 3) {
        for (const sign of [-1,1]) {
          padd.emit({
            px: st.x + sign * st.baseW * .456, py: y + st.baseH * .31,
            vx: sign * st.baseW * .17, vy: st.baseH * .54, pz: 177,
            tile: TILE.flare, spin: sign * .9, rot: 0, c0: WHITE, c1: GOLD,
            s0: st.baseH * .33, s1: st.baseH * .13, delay: sign < 0 ? .016 : .053,
            life: .137, fadeIn: .07,
          });
        }
      }
    }
    const pop = 1 + .1 * (1 - Math.min(1, k * 4)) ** 2;
    st.mesh.position.set(st.x, y, 165);
    st.mesh.scale.set(st.baseW * pop, st.baseH * pop, 1);
    st.mat.opacity = Math.min(1, (1 - k) / .22);
    return true;
  }

  function update(dt, rdt, vp, slotAnchors, litMask = 0, reduced = prefersReducedMotion()) {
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
    impactFrame = false;
    if (updateStamp(rdt, vp, slotAnchors?.[0])) active = true;
    if (padd.update(burstDt)) active = true;
    if (palpha.update(burstDt)) active = true;
    if (rings.update(burstDt)) active = true;
    if (flakes.update(burstDt)) active = true;

    if (contact.update(dt)) active = true;
    if (silk.update(rdt, vp)) active = true;

    if (slotAnchors && vp) {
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

    feverTarget = Math.max(0, feverTarget - rdt * 1.68);
    feverLevel += (feverTarget - feverLevel) * Math.min(1, rdt * 24);
    if (feverLevel > 0.008 && vp) {
      feverMesh.visible = true;
      feverMesh.position.set(vp.width * 0.5, vp.height * 0.5, 110);
      feverMesh.scale.set(vp.width, vp.height, 1);
      feverMat.uniforms.uAlpha.value = feverLevel * .74;
      active = true;
    } else {
      feverMesh.visible = false;
    }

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
    for (const g of slotGlows) { g.flash = 0; g.age = 0; g.signal = 0; g.mesh.visible = false; }
    dangerLevel = 0;
    feverLevel = 0;
    feverTarget = 0;
    feverMesh.visible = false;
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
