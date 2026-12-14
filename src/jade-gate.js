import * as THREE from 'three';
import { createOffscreenCanvas } from './platform.js';

const turn = Math.PI * 2;
const brass = ['#fff6be', '#cd761b', '#ffdc82', '#fff6b1', '#cc7616', '#85420c', '#ffcd5c'];
const jade = ['#069c85', '#086756', '#004136', '#003d35', '#077460'];
const ivory = ['#fffef5', '#fff7e1', '#ffefd1', '#e2b26b'];

function glaze(g, x1, y1, x2, y2, colors) {
  const fill = g.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
  return fill;
}

function trace(g, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

// Lines are in short-edge design units. Both halves are painted together
// so the sun, lacquer reflections and carving meet exactly at the seam.
function paintGate(canvas) {
  const g = canvas.getContext('2d');
  const scale = Math.min(canvas.width, canvas.height) / 390;
  const w = canvas.width / (scale * 2), h = canvas.height / (scale * 2);
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  g.lineJoin = g.lineCap = 'round';
  const sun = g.createRadialGradient(-50, -90, 0, -50, -90, Math.hypot(w, h) + 80);
  sun.addColorStop(0, '#108777');
  sun.addColorStop(.52, '#005443');
  sun.addColorStop(1, '#002121');
  g.fillStyle = sun;
  g.fillRect(-w, -h, w * 2, h * 2);

  // Woven overlapping fans beneath the openwork.
  g.beginPath();
  for (let row = -Math.ceil(h / 12); row <= h / 12 + 2; row++) {
    for (let x = (row % 2) * 24 - 48 * Math.ceil(w / 48); x < w + 48; x += 48) {
      for (const r of [24, 20, 16, 12, 8, 4]) {
        const angle = Math.asin((Math.sqrt(2 * 24 ** 2 - r * r) - r) / 48);
        g.moveTo(x - r * Math.cos(angle), row * 12 - r * Math.sin(angle));
        g.arc(x, row * 12, r, Math.PI + angle, turn - angle);
      }
    }
  }
  trace(g, .8, '#82ffce1c');
  const gold = glaze(g, -50, -90, 120, 170, brass);
  // Octagonal window lattice with a narrow recessed gold fillet.
  const span = 92;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.beginPath();
    g.rect(10, -h, w - 10, 2 * h);
    g.clip();
    g.beginPath();
    for (let x = 10; x < w + span; x += span) {
      for (let y = -Math.ceil(h / span) * span; y < h + span; y += span) {
        g.moveTo(x, y - 19);
        g.lineTo(x + 27, y - 46);
        g.lineTo(x + 65, y - 46);
        g.lineTo(x + 92, y - 19);
        g.lineTo(x + 92, y + 19);
        g.lineTo(x + 65, y + 46);
        g.lineTo(x + 27, y + 46);
        g.lineTo(x, y + 19);
        g.closePath();
        g.moveTo(x - 13, y + 46);
        g.lineTo(x, y + 33);
        g.lineTo(x + 13, y + 46);
        g.lineTo(x, y + 59);
        g.closePath();
      }
    }
    g.save();
    g.translate(0, 3);
    trace(g, 8, '#00191577');
    g.restore();
    trace(g, 7, '#00352e');
    trace(g, 5, '#178274');
    trace(g, 3.4, '#025e50');
    trace(g, .82, '#efdb8ca3');
    g.restore();
  }
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const band = (x, size, colors) => {
      g.fillStyle = glaze(g, x, 0, x + size, 0, colors);
      g.fillRect(x, -h, size, h * 2);
    };
    band(0, 27, ['#001f1b', '#001915bd', '#00191500']);
    band(0, 15, ['#161304', '#6f330a', '#ffcf68', '#075c4b', '#00392c', '#149675']);
    band(11, 4.2, brass);
    band(3, 1.5, brass);
    for (let y = -Math.ceil(h / 92) * 92; y < h; y += 92) {
      g.save();
      g.translate(8, y);
      g.rotate(Math.PI / 4);
      g.fillStyle = glaze(g, -4, -4, 3, 3, brass);
      g.fillRect(-3.2, -3.2, 6.4, 6.4);
      g.restore();
    }
    g.restore();
  }

  function disk(r, colors, y = 0) {
    g.beginPath();
    g.arc(0, y, r, 0, turn);
    g.fillStyle = typeof colors === 'string' ? colors : glaze(g, -r * .4, -r, r * .4, r, colors);
    g.fill();
  }
  // The scalloped mount behind the lock is cut right through the rails.
  g.save();
  g.shadowColor = '#001b17df';
  g.shadowBlur = 13 * scale;
  g.shadowOffsetY = 7 * scale;
  disk(95, '#002b25');
  g.restore();
  trace(g, 1.6, gold);
  disk(89, jade);
  trace(g, 1, '#fff6aeaf');
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate(i * turn / 16);
    g.beginPath();
    g.moveTo(-13, -68);
    g.quadraticCurveTo(-15, -77, 0, -85);
    g.quadraticCurveTo(15, -77, 13, -68);
    g.closePath();
    g.fillStyle = glaze(g, 0, -86, 0, -67, ['#4ec29c', '#087364', '#003b35']);
    g.fill();
    trace(g, 1.35, gold);
    disk(1.85, brass, -79);
    g.restore();
  }
  disk(72, '#451c02', 3);
  disk(72, brass);
  disk(66, ['#954909', '#ffedb6', '#a65608', '#fffbc5']);
  disk(63, ivory);
  disk(57, ['#ffefcd', '#fffbe9', '#fff5d5']);
  trace(g, .95, gold);
  disk(48, jade);
  trace(g, 3.5, gold);
  // Hand-cut five-lobed plum blossom with a deep crimson vitreous core.
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate(turn * i / 5);
    g.beginPath();
    g.moveTo(0, -5);
    g.bezierCurveTo(-31, -15, -19, -49, 0, -41);
    g.bezierCurveTo(19, -49, 31, -15, 0, -5);
    g.fillStyle = glaze(g, -9, -42, 10, -8, ['#ffffff', '#ffe7d3', '#ff9180', '#c72015']);
    g.fill();
    trace(g, 2.6, '#863a09');
    trace(g, 1.8, gold);
    for (const sign of [-1, 1]) {
      g.save();
      g.rotate(sign * .19);
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(0, -23);
      trace(g, 1.5, '#e59a24');
      disk(2, brass, -23);
      g.restore();
    }
    g.restore();
  }
  disk(11.5, brass);
  disk(8.5, ['#ff9570', '#d22a0b', '#840707']);
  g.translate(-2.6, -3.8);
  disk(2.4, '#fff0cc');
}

export function createJadeGate() {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const uniforms = {
    carving: { value: null }, size: { value: new THREE.Vector2() },
    closure: { value: 0 }, time: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main() { p = uv - .5; gl_Position = vec4(position.xy, 0., 1.); }
    `,
    fragmentShader: `
      uniform sampler2D carving;
      uniform vec2 size;
      uniform float closure, time;
      varying vec2 p;
      void main() {
        float gap = .5 * (1. - closure);
        float side = p.x < 0. ? -1. : 1.;
        vec2 uv = p - vec2(side * gap, 0.);
        vec2 q = uv * size;
        float x = q.x * side;
        float r = length(q);
        // The embossed lock projects from each leaf. Its cast shadow
        // moves with the door, including while the centre is still open.
        float shadow = min(1., closure * 7.) * .58 * exp(min(0., x) * .046);
        if (x < 0.) {
          gl_FragColor = vec4(.006, .021, .014, shadow);
        } else {
          vec3 c = texture2D(carving, uv + .5).rgb;
          c *= 1. - .76 * (1. - smoothstep(.1, 1.5, x)) * smoothstep(60., 74., r);
          float sweep = q.x - .48 * q.y + side * (1. - closure) * 455.;
          float shine = exp(-abs(sweep + 18. * sin(time * 5.)) * .039);
          vec3 light = vec3(1., .79, .35);
          c += light * shine * (.045 + c.g * .34) * mix(.46, 1., smoothstep(42., 50., r));
          float ring = smoothstep(.89, 1., closure) * exp(-.16 * abs(r - 71.));
          c += light * ring * .39;
          // Punctual glints along the inlaid studs and the rim of the lock.
          float row = floor(q.y / 92. + .5);
          vec2 stud = vec2(x - 8., q.y - 92. * row);
          vec2 rim = vec2(x - 46., q.y - 54. * side);
          vec2 d = abs(r > 90. ? stud : rim);
          float peak = r > 90. ? max(0., sin(5. * time + row * 7. + side)) : closure;
          float star = exp(-.52 * (d.x + d.y)) + exp(-.09 * dot(d,d) - 2. * min(d.x,d.y));
          c += light * star * pow(peak, 7.) * 1.8;
          gl_FragColor = vec4(c, 1.);
        }
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  function prepare(vp) {
    const { width, height } = vp;
    const ratio = Math.min(2048 / Math.max(width, height), Math.max(2, vp.dpr || 1));
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
    const old = uniforms.carving.value;
    if (old && old.image.width === w && old.image.height === h) return;
    const canvas = createOffscreenCanvas(w, h);
    paintGate(canvas);
    old?.dispose();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    uniforms.carving.value = map;
    uniforms.size.value.set(w, h).multiplyScalar(390 / Math.min(w, h));
  }

  function draw(renderer, vp, coverage, time) {
    if (coverage <= 0) return;
    prepare(vp);
    uniforms.closure.value = Math.min(1, coverage);
    uniforms.time.value = time;
    renderer.clearDepth();
    renderer.render(scene, camera);
  }
  return { draw, prepare };
}
