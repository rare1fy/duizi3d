import * as THREE from 'three';

// Seconds to traverse the short side, shared with the foil emitters.
export const edgeTravel = .135;

// One annulus in clip space. Only the outer strips are shaded. Both the
// enamel and its hairline inlay use short-side units, even on tall phones.
const vertexShader = `
  uniform vec2 uSize;
  varying vec2 vPoint;
  void main() {
    float unit = min(uSize.x, uSize.y);
    vec2 p = position.xy * (uSize * .5 - unit * .16 * position.z);
    vPoint = p / unit;
    gl_Position = vec4(2. * p / uSize, 0., 1.);
  }
`;

const fragmentShader = `
  uniform vec2 uSize;
  uniform float uAge, uStrength, uAlpha, uStrike;
  uniform vec3 uEnamel;
  varying vec2 vPoint;
  void main() {
    float unit = min(uSize.x, uSize.y);
    vec2 halfSize = .5 * uSize / unit;
    vec2 point = vec2(abs(vPoint.x), vPoint.y);
    vec2 q = abs(point) - halfSize + .085;
    float d = .085 - length(max(q, 0.)) - min(max(q.x, q.y), 0.);

    // Two fronts race away from the contact point on each side, curling
    // around the corners before converging on the centre of each end.
    float s = abs(point.y - uStrike * halfSize.y) + halfSize.x - point.x - d;
    float t = uAge - ${edgeTravel} * s;
    float head = 1. - smoothstep(.0, .11, abs(t - .068));
    float wake = smoothstep(-.045, .03, t) * (1. - smoothstep(.19, .54, t));
    float echo = (1. - smoothstep(.0, .19, abs(t - .305))) * uStrength;
    float sweep = head + wake * .48;
    float swell = .5 + .5 * sin(10. * s - 18. * uAge);
    float curl = .5 + .5 * cos(17. * s - 12. * uAge);
    float lift = .01 + .022 * swell + .01 * curl;
    float a = d - lift * (.45 + head + .6 * echo);
    float b = d - (.004 + .022 * curl + .014 * (1. - swell)) * (1. + echo);

    // A tight gilt crest sits over a softer, slower jade wash. The
    // secondary strand slips under the first one as the energy decays.
    float fine = .65 / unit;
    float line = 1. - smoothstep(fine, fine * 2. + .002 * head, abs(a));
    float thread = 1. - smoothstep(0., fine * 2., abs(b));
    float mist = exp(-max(d, 0.) * 27.);
    float bank = exp(-abs(b) * 86.);
    vec3 gold = vec3(1., .58, .12);
    vec3 shine = vec3(1., .92, .61);
    vec3 light = uEnamel * (
        mist * (.26 + .57 * sweep + .31 * echo) +
        bank * (.23 * wake + .38 * echo));
    light += mix(gold, shine, head) * (
        line * (.68 * sweep + .32 * echo) +
        thread * (.32 * wake + .48 * echo) * (.25 + .75 * swell) +
        exp(-abs(a) * 105.) * (.29 * sweep + .17 * echo));
    float fade = 1. - smoothstep(.104, .156, d);
    gl_FragColor = vec4(light, fade * uAlpha);
  }
`;

export function createEdgePulse(scene) {
  const frame = new THREE.BufferGeometry();
  const corners = [-1,-1, 1,-1, 1,1, -1,1];
  const vertices = [], indices = [];
  for (let i = 0; i < 4; i++) {
    const j = i * 2, k = (j + 2) % 8;
    vertices.push(corners[j], corners[j+1], 0, corners[j], corners[j+1], 1);
    indices.push(j, k, j+1, k, k+1, j+1);
  }
  frame.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  frame.setIndex(indices);
  const uniforms = {
    uSize: { value: new THREE.Vector2() },
    uAge: { value: 0 }, uStrength: { value: 0 }, uAlpha: { value: 0 },
    uStrike: { value: 0 }, uEnamel: { value: new THREE.Vector3() },
  };
  const mesh = new THREE.Mesh(frame, new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 25;
  scene.add(mesh);

  let age = 0, life = 0, protectedBeat = false;
  function start(rank, rescue, final, strikeY) {
    age = 0;
    protectedBeat = rescue || final;
    life = final ? .98 : .64 + rank * .072;
    uniforms.uStrike.value = strikeY * 2 - 1;
    uniforms.uStrength.value = .19 + rank * .22;
    const color = uniforms.uEnamel.value;
    if (final) color.set(1., .63, .13);
    else if (rescue) color.set(.05, .89, .79);
    else if (rank >= 3) color.set(.99, .33, .13);
    else if (rank === 2) color.set(.95, .56, .09);
    else color.set(.07, .69, .37);
  }
  function clear() {
    life = age = uniforms.uAlpha.value = 0;
    mesh.visible = false;
  }
  function update(dt, vp) {
    if (!life) return false;
    age += dt;
    if (age >= life || !vp) {
      clear();
      return false;
    }
    uniforms.uSize.value.set(vp.width, vp.height);
    uniforms.uAge.value = age;
    const tail = Math.min(1, (life - age) / .34);
    uniforms.uAlpha.value = tail * tail * (3 - 2 * tail) * (.64 + .28 * uniforms.uStrength.value);
    mesh.visible = true;
    return true;
  }
  function release() {
    if (!protectedBeat) life = Math.min(life, age + .34);
  }
  return { start, update, release, clear, level: () => uniforms.uAlpha.value };
}
