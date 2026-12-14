// Master-grade Real 3D Carved Nephrite Jade & 24K Brushed Gold UI Geometry (matching concepts/jade.png):
// - Organic domain-warped 4-octave fBm nephrite jade shader with Fresnel rim translucency (zero stripes!)
// - Multi-ring lofted pillowed cabochon 6-lobe Ruyi Cloud (祥云) 3D jade buttons + rounded Tube/Lathe 3D gold icons
// - Real 3D deeply recessed 4-slot carved jade rack with stepped 回字纹 wings & clean velvet pockets
// - Sculpted jade cabinet frame with inlaid 24K gold groove + soft felt drop shadow
import * as THREE from 'three';
import { JADE_NOISE_GLSL } from './jade-model.js';
import { clamp, damp, rand } from './jade-clock.js';
import { createOffscreenCanvas } from './platform.js';

function makeSoftShadowTex() {
  const cv = createOffscreenCanvas(128, 128);
  const g = cv.getContext('2d');
  const rad = g.createRadialGradient(64, 64, 16, 64, 64, 64);
  rad.addColorStop(0, 'rgba(2, 14, 9, 0.72)');
  rad.addColorStop(0.55, 'rgba(2, 14, 9, 0.36)');
  rad.addColorStop(1, 'rgba(2, 14, 9, 0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeNephriteJadeMaterial(deepHex, midHex, mistHex, seed = 0, sssBoost = 1.0, scale = 0.022) {
  const cDeep = new THREE.Color(deepHex);
  const cMid = new THREE.Color(midHex);
  const cMist = new THREE.Color(mistHex);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.20,
    metalness: 0.01,
    clearcoat: 0.96,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.15,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uDeep = { value: cDeep };
    shader.uniforms.uMid = { value: cMid };
    shader.uniforms.uMist = { value: cMist };
    shader.uniforms.uSeed = { value: seed };
    shader.uniforms.uSSS = { value: sssBoost };
    shader.uniforms.uScale = { value: scale };
    shader.vertexShader =
      'varying vec3 vJPos; varying vec3 vJNorm;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvJPos = position; vJNorm = normalize(normalMatrix * normal);'
      );
    shader.fragmentShader =
      'uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uMist; uniform float uSeed; uniform float uSSS; uniform float uScale; varying vec3 vJPos; varying vec3 vJNorm;\n' +
      JADE_NOISE_GLSL +
      shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Silky imperial Hetian nephrite jade translucency (refined, subtle organic clouding — zero blotches!)
          vec3 jp = vJPos * uScale + vec3(uSeed * 13.7, uSeed * 7.3, uSeed * 19.1);
          float w = jFbm(jp);
          float c = jFbm(jp * 1.38 + vec3(w * 1.4, -w * 0.9, w * 0.8));
          vec3 jade = mix(uDeep, uMid, smoothstep(0.28, 0.68, c));
          jade = mix(jade, uMist, smoothstep(0.60, 0.90, c) * 0.36);
          diffuseColor.rgb = jade;
        `)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.16, 0.25, clamp(c, 0.0, 1.0));
        `)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 V = normalize(vViewPosition);
          vec3 N = normalize(vJNorm);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 2.3);
          totalEmissiveRadiance += diffuseColor.rgb * (0.08 + 0.30 * fres) * uSSS;
        `);
  };
  return mat;
}

function makeGoldMaterial(emissivePower = 0.38, dim = false) {
  return new THREE.MeshPhysicalMaterial({
    color: dim ? 0x867c66 : 0xf9d57a,
    metalness: dim ? 0.45 : 0.92,
    roughness: dim ? 0.46 : 0.16,
    clearcoat: dim ? 0.25 : 0.78,
    clearcoatRoughness: 0.12,
    envMapIntensity: dim ? 0.65 : 1.48,
    emissive: new THREE.Color(dim ? 0x16120a : 0x52340a),
    emissiveIntensity: dim ? 0.10 : emissivePower,
  });
}

function roundedRectPath(x, y, w, h, r) {
  const p = new THREE.Path();
  const rad = Math.min(r, w * 0.5, h * 0.5);
  p.moveTo(x + rad, y);
  p.lineTo(x + w - rad, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rad);
  p.lineTo(x + w, y + h - rad);
  p.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  p.lineTo(x + rad, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rad);
  p.lineTo(x, y + rad);
  p.quadraticCurveTo(x, y, x + rad, y);
  return p;
}

function makeRackOuterShape(w, h, pad = 0) {
  const hw = w * 0.5 + pad;
  const hh = h * 0.5 + pad;
  const earX = hw * 0.79;
  const earY = hh * 0.44;
  const r = Math.min(13, h * 0.16);

  const s = new THREE.Shape();
  s.moveTo(-earX + r, hh);
  s.lineTo(earX - r, hh);
  s.quadraticCurveTo(earX, hh, earX, hh - r);
  s.lineTo(earX, earY + 3.5);
  s.lineTo(hw - 7, earY + 3.5);
  s.quadraticCurveTo(hw, earY + 3.5, hw, earY - 3.5);
  s.lineTo(hw, -earY + 3.5);
  s.quadraticCurveTo(hw, -earY - 3.5, hw - 7, -earY - 3.5);
  s.lineTo(earX, -earY - 3.5);
  s.lineTo(earX, -hh + r);
  s.quadraticCurveTo(earX, -hh, earX - r, -hh);
  s.lineTo(-earX + r, -hh);
  s.quadraticCurveTo(-earX, -hh, -earX, -hh + r);
  s.lineTo(-earX, -earY - 3.5);
  s.lineTo(-hw + 7, -earY - 3.5);
  s.quadraticCurveTo(-hw, -earY - 3.5, -hw, -earY + 3.5);
  s.lineTo(-hw, earY - 3.5);
  s.quadraticCurveTo(-hw, earY + 3.5, -hw + 7, earY + 3.5);
  s.lineTo(-earX, earY + 3.5);
  s.lineTo(-earX, hh - r);
  s.quadraticCurveTo(-earX, hh, -earX + r, hh);
  return s;
}

// Compute exact plump 6-lobe Chinese Ruyi Cloud (祥云) contour from overlapping circles (zero pointy diamonds!)
function computeCloudContour(N = 72) {
  // Overlapping plump circles matching concepts/jade.png's carved cloud silhouette
  const lobes = [
    [0, 14.5, 21.5],     // broad top crown dome
    [0, -14.5, 21.5],    // broad bottom base dome
    [-28.5, 0, 21.5],    // plump left cloud cheek
    [28.5, 0, 21.5],     // plump right cloud cheek
    [-19.5, 11.2, 16.8], // upper-left shoulder scallop
    [19.5, 11.2, 16.8],  // upper-right shoulder scallop
    [-19.5, -11.2, 16.8],// lower-left shoulder scallop
    [19.5, -11.2, 16.8], // lower-right shoulder scallop
  ];
  let radii = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let maxR = 10;
    for (const [cx, cy, r] of lobes) {
      // Ray-circle intersection from origin along (dx, dy)
      const b = cx * dx + cy * dy;
      const c = cx * cx + cy * cy - r * r;
      const disc = b * b - c;
      if (disc >= 0) {
        const hit = b + Math.sqrt(disc);
        if (hit > maxR) maxR = hit;
      }
    }
    radii[i] = maxR;
  }
  // 4 passes of gentle circular smoothing to turn lobe intersections into lush organic carved stone fillets!
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const prev = radii[(i - 1 + N) % N];
      const cur = radii[i];
      const fwd = radii[(i + 1) % N];
      next[i] = prev * 0.24 + cur * 0.52 + fwd * 0.24;
    }
    radii = next;
  }
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    pts.push([Math.cos(a) * radii[i], Math.sin(a) * radii[i]]);
  }
  return pts;
}

// Multi-ring lofted pillowed cabochon cloud geometry (plump rounded jade stone, NOT flat cookie-cutter extrusion!)
function makePillowedCloudGeo(contour, sections) {
  const N = contour.length;
  const vertices = [];
  const indices = [];
  for (let r = 0; r < sections.length; r++) {
    const [scale, z] = sections[r];
    for (let i = 0; i < N; i++) {
      vertices.push(contour[i][0] * scale, contour[i][1] * scale, z);
    }
    if (r > 0) {
      for (let i = 0; i < N; i++) {
        const next = (i + 1) % N;
        const a = (r - 1) * N + i;
        const b = (r - 1) * N + next;
        const c = r * N + i;
        const d = r * N + next;
        indices.push(a, b, d, a, d, c);
      }
    }
  }
  // Smooth front dome cap center vertex
  const topRingStart = (sections.length - 1) * N;
  const topCenterIdx = vertices.length / 3;
  const lastZ = sections[sections.length - 1][1];
  vertices.push(0, 0, lastZ + 0.9);
  for (let i = 0; i < N; i++) {
    const next = (i + 1) % N;
    indices.push(topRingStart + i, topRingStart + next, topCenterIdx);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Rounded 3D Sculpted Gold Icons (TubeGeometry + LatheGeometry + Capsules -> silky specular highlights!)
function buildShuffleIcon(mat) {
  const group = new THREE.Group();
  const makeStrand = flip => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = -19 + t * 32;
      const y = Math.cos(t * Math.PI) * 8.4 * flip;
      // Weave 3D over/under cleanly at the center crossing!
      const z = Math.sin(t * Math.PI) * 2.2 * flip;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 2.35, 10, false), mat));
    // Rounded tail cap
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.35, 10, 8), mat);
    cap.position.copy(pts[0]);
    group.add(cap);
    // Smooth sculpted 3D cone/pyramid arrowhead pointing right
    const head = new THREE.Mesh(new THREE.ConeGeometry(5.6, 11.2, 12), mat);
    head.rotation.z = -Math.PI * 0.5;
    head.scale.set(1, 1, 0.52);
    head.position.set(15.2, -8.4 * flip, 0);
    group.add(head);
  };
  makeStrand(1);
  makeStrand(-1);
  return group;
}

function buildHintIcon(mat) {
  const group = new THREE.Group();
  // Smooth lathe-turned 3D glass-gold lightbulb!
  const profile = [
    new THREE.Vector2(0.01, -13.5),
    new THREE.Vector2(3.6, -13.2),
    new THREE.Vector2(4.4, -10.8),
    new THREE.Vector2(4.6, -6.5),
    new THREE.Vector2(6.6, -2.5),
    new THREE.Vector2(10.8, 3.0),
    new THREE.Vector2(11.4, 7.2),
    new THREE.Vector2(9.6, 12.2),
    new THREE.Vector2(5.4, 15.6),
    new THREE.Vector2(0.01, 16.6),
  ];
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), mat);
  bulb.scale.set(1, 1, 0.52);
  bulb.position.y = -1.2;
  group.add(bulb);

  // Two rounded 3D gold screw-collar rings around bulb base
  for (const [ry, rr] of [[-9.6, 4.9], [-12.2, 4.3]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 1.15, 8, 18), mat);
    ring.rotation.x = Math.PI * 0.5;
    ring.scale.set(1, 0.52, 1);
    ring.position.y = ry;
    group.add(ring);
  }

  // 5 plump rounded 3D golden light-ray capsules radiating from the crown
  const rayAngles = [-0.28, 0.35, Math.PI * 0.5, Math.PI - 0.35, Math.PI + 0.28];
  for (const ang of rayAngles) {
    const ray = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 3.4, 6, 10), mat);
    const dist = 17.6;
    ray.position.set(Math.cos(ang) * dist, 5.2 + Math.sin(ang) * dist * 0.92, 0.5);
    ray.rotation.z = ang - Math.PI * 0.5;
    ray.scale.set(1, 1, 0.65);
    group.add(ray);
  }
  return group;
}

function buildUndoIcon(mat) {
  const group = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    if (t < 0.34) {
      const f = t / 0.34;
      pts.push(new THREE.Vector3(-8 + f * 15, -10.5, 0));
    } else if (t < 0.72) {
      const f = (t - 0.34) / 0.38;
      const a = -Math.PI * 0.5 + f * Math.PI;
      pts.push(new THREE.Vector3(7 + Math.cos(a) * 8.8, -1.7 + Math.sin(a) * 8.8, 0));
    } else {
      const f = (t - 0.72) / 0.28;
      pts.push(new THREE.Vector3(7 - f * 14.5, 7.1, 0));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 2.75, 10, false), mat));
  const tail = new THREE.Mesh(new THREE.SphereGeometry(2.75, 10, 8), mat);
  tail.position.copy(pts[0]);
  group.add(tail);

  const head = new THREE.Mesh(new THREE.ConeGeometry(6.6, 12.6, 12), mat);
  head.rotation.z = Math.PI * 0.5;
  head.scale.set(1, 1, 0.54);
  head.position.set(-12.2, 7.1, 0);
  group.add(head);
  return group;
}

export function createJade3DUI(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // Authentic imperial teal-emerald jade tones matching concepts/jade.png (zero olive/yellow mud!)
  const rackJadeMat = makeNephriteJadeMaterial(0x13443a, 0x266356, 0x458678, 1.3, 0.92, 0.018);
  const rackInnerMat = makeNephriteJadeMaterial(0x0a2a23, 0x154037, 0x24584d, 2.7, 0.55, 0.02);
  const btnJadeMat = makeNephriteJadeMaterial(0x144438, 0x286252, 0x4a8774, 4.1, 1.0, 0.024);
  const hintJadeMat = makeNephriteJadeMaterial(0x1a503e, 0x347458, 0x629e7a, 6.4, 1.12, 0.024);

  const goldMat = makeGoldMaterial(0.42, false);
  const goldDisabledMat = makeGoldMaterial(0.10, true);
  const hintGoldMat = makeGoldMaterial(0.92, false);
  const feltRecessMat = new THREE.MeshStandardMaterial({ color: 0x0c281e, roughness: 0.94, metalness: 0.02 });
  feltRecessMat.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 vRPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRPos = position;');
    shader.fragmentShader =
      'varying vec3 vRPos;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // Recessed top-wall shadow inside the 4 carved jade pockets!
        float topShadow = smoothstep(26.0, -8.0, vRPos.y);
        diffuseColor.rgb *= mix(0.55, 1.05, topShadow);
      `);
  };
  const softShadowTex = makeSoftShadowTex();
  const shadowMat = new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, opacity: 0.95, depthWrite: false });

  const dynLights = [];
  for (let i = 0; i < 2; i++) {
    const l = new THREE.PointLight(0xffdfa0, 0, 560, 1.4);
    scene.add(l);
    dynLights.push({ light: l, t: 0, life: 0.3, peak: 0, busy: false });
  }

  let rackGroup = new THREE.Group();
  root.add(rackGroup);

  // Build plump pillowed 6-lobe Ruyi Cloud geometry once (shared across all 3 buttons!)
  const cloudContour = computeCloudContour(72);
  const cloudStoneGeo = makePillowedCloudGeo(cloudContour, [
    [0.92, 0.0],
    [0.985, 2.4],
    [1.00, 6.5],
    [0.985, 10.6],
    [0.935, 13.6],
    [0.84, 15.6],
    [0.68, 16.5],
    [0.44, 16.1], // subtle sculpted shallowjade dish in center so curved upper rim gleams like a cabochon!
    [0.20, 15.8],
  ]);
  const cloudGoldGeo = makePillowedCloudGeo(cloudContour, [
    [0.97, 0.0],
    [1.045, 2.2],
    [1.055, 5.4],
    [1.032, 8.2],
    [0.97, 9.6],
  ]);
  const shadowCircleGeo = new THREE.CircleGeometry(1, 32);

  const buttons = {};
  const btnConfigs = [
    { key: 'shuffle', jade: btnJadeMat, iconMat: goldMat, iconFn: buildShuffleIcon },
    { key: 'hint', jade: hintJadeMat, iconMat: hintGoldMat, iconFn: buildHintIcon },
    { key: 'undo', jade: btnJadeMat, iconMat: goldMat, iconFn: buildUndoIcon },
  ];

  for (const cfg of btnConfigs) {
    const g = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(132, 96), shadowMat);
    shadow.position.set(0, -8, -2);
    g.add(shadow);

    const goldRim = new THREE.Mesh(cloudGoldGeo, goldMat);
    goldRim.position.z = 1.5;
    g.add(goldRim);

    const stone = new THREE.Mesh(cloudStoneGeo, cfg.jade);
    stone.position.z = 3.0;
    g.add(stone);

    const icon = cfg.iconFn(cfg.iconMat);
    icon.position.set(0, 0.5, 19.6);
    g.add(icon);

    root.add(g);
    buttons[cfg.key] = {
      group: g, stone, goldRim, icon,
      baseX: 0, baseY: 0, baseScale: 1, press: 0, disabled: false,
    };
  }

  // 5 delicate 3D metallic gold-leaf flakes resting near margins (like concepts/jade.png)
  const decorFlakes = [];
  const flakeGeo = new THREE.OctahedronGeometry(1, 0);
  flakeGeo.scale(1.15, 0.68, 0.14);
  const decorCoords = [
    [0.09, 0.30], [0.91, 0.31], [0.92, 0.76], [0.895, 0.79], [0.095, 0.78],
  ];
  for (let i = 0; i < decorCoords.length; i++) {
    const m = new THREE.Mesh(flakeGeo, goldMat);
    m.rotation.set(rand(-0.25, 0.25), rand(-0.25, 0.25), rand(0, Math.PI * 2));
    m.scale.setScalar(rand(2.8, 5.2));
    root.add(m);
    decorFlakes.push({ mesh: m, u: decorCoords[i][0], v: decorCoords[i][1], phase: rand(0, Math.PI * 2), rustle: 0 });
  }

  let builtKey = '';
  let rackBaseY = 0;
  let rackRecoil = 0;
  let rackRecoilVel = 0;
  let clockT = 0;

  function disposeGroup(grp) {
    for (const child of [...grp.children]) {
      grp.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
  }

  function rebuildStaticGeometry(layout) {
    const W = layout.W, H = layout.H;
    const rk = layout.rack;
    const key = `${Math.round(W)}x${Math.round(H)}:${Math.round(rk.w)}x${Math.round(rk.h)}`;
    if (key === builtKey) return;
    builtKey = key;

    // ---- 1. Rebuild Sculpted 3D Carved Jade 4-Slot Rack ----
    disposeGroup(rackGroup);
    const rw = rk.w * 0.95;
    const rh = rk.h * 0.86;
    const rackCx = rk.x + rk.w * 0.5;
    const rackCy = H - (rk.y + rk.h * 0.45);
    rackBaseY = rackCy;

    const addPocketHoles = (shape, inset = 1.4) => {
      for (const s of layout.slots) {
        const hx = (s.left - rackCx) + inset;
        const hy = (H - (s.top + s.boxH) - rackCy) + inset;
        shape.holes.push(roundedRectPath(hx, hy, s.boxW - inset * 2, s.boxH - inset * 2, Math.min(11, s.boxW * 0.17)));
      }
    };

    // Soft feathered drop shadow behind the carved jade rack (zero hard rectangle!)
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(rw * 1.18, rh * 1.55), shadowMat);
    shadowPlane.position.set(0, -10, 19);
    rackGroup.add(shadowPlane);

    // Outer 24K Gold stepped base flange (ALSO has the 4 pocket holes cut out -> ZERO yellow corner triangles!)
    const goldBaseShape = makeRackOuterShape(rw, rh, 2.2);
    addPocketHoles(goldBaseShape, 0.5);
    const goldBaseGeo = new THREE.ExtrudeGeometry(goldBaseShape, {
      depth: 6.5, curveSegments: 6, bevelEnabled: true, bevelThickness: 1.8, bevelSize: 1.3, bevelSegments: 2,
    });
    const goldBaseMesh = new THREE.Mesh(goldBaseGeo, goldMat);
    goldBaseMesh.position.z = 24;
    rackGroup.add(goldBaseMesh);

    // Deep recessed emerald velvet pocket floor (wide rounded rectangle cleanly covering all 4 pocket corners!)
    const floorW = rw * 0.77, floorH = rh * 0.82;
    const floorShape = new THREE.Shape(roundedRectPath(-floorW * 0.5, -floorH * 0.5, floorW, floorH, 8).getPoints(12));
    const floorMesh = new THREE.Mesh(new THREE.ShapeGeometry(floorShape), feltRecessMat);
    floorMesh.position.z = 32;
    rackGroup.add(floorMesh);

    // Deep darker-jade stepped inner pocket collar (gives double-tiered recessed shadow depth!)
    const innerTrayShape = makeRackOuterShape(rw * 0.96, rh * 0.94, 0);
    addPocketHoles(innerTrayShape, 2.4);
    const innerTrayGeo = new THREE.ExtrudeGeometry(innerTrayShape, {
      depth: 7, curveSegments: 6, bevelEnabled: true, bevelThickness: 2.0, bevelSize: 1.5, bevelSegments: 3,
    });
    const innerTrayMesh = new THREE.Mesh(innerTrayGeo, rackInnerMat);
    innerTrayMesh.position.z = 33.5;
    rackGroup.add(innerTrayMesh);

    // Main sculpted nephrite jade 4-slot tray body with smooth rounded outer & pocket bevels
    const trayShape = makeRackOuterShape(rw, rh, 0);
    addPocketHoles(trayShape, 1.0);
    const trayGeo = new THREE.ExtrudeGeometry(trayShape, {
      depth: 10.5, curveSegments: 6, bevelEnabled: true, bevelThickness: 3.4, bevelSize: 2.2, bevelSegments: 4,
    });
    const trayMesh = new THREE.Mesh(trayGeo, rackJadeMat);
    trayMesh.position.z = 37; // rises cleanly to z ≈ 50.9
    rackGroup.add(trayMesh);

    // Delicate 24K brushed gold inlay line tracing the stepped upper rim
    const lipOuter = makeRackOuterShape(rw - 3.5, rh - 3.5, 0);
    const lipInner = makeRackOuterShape(rw - 7.0, rh - 7.0, 0);
    lipOuter.holes.push(lipInner);
    const lipGeo = new THREE.ExtrudeGeometry(lipOuter, {
      depth: 1.6, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.45, bevelSegments: 2,
    });
    const lipMesh = new THREE.Mesh(lipGeo, goldMat);
    lipMesh.position.z = 50.2;
    rackGroup.add(lipMesh);

    rackGroup.position.set(rackCx, rackCy, 0);
    rackGroup.rotation.x = 0.08;

    // Hide old ortho decorFlakes (moved into true 3D perspective table scene!)
    for (const df of decorFlakes) df.mesh.visible = false;

    // ---- 2. Position the 3 Plump 3D Ruyi Cloud Jade Buttons ----
    for (const key of ['shuffle', 'hint', 'undo']) {
      const bRect = layout.toolButtons[key];
      const btn = buttons[key];
      btn.baseX = bRect.x + bRect.w * 0.5;
      btn.baseY = H - (bRect.y + bRect.h * 0.5);
      btn.baseScale = Math.min(bRect.w / 104, bRect.h / 74);
      btn.group.position.set(btn.baseX, btn.baseY, 34);
      btn.group.scale.setScalar(btn.baseScale);
    }
  }

  function flashLight(x, y, vp, intensity = 1450, color = 0xffdfa0) {
    const p = dynLights.find(d => !d.busy) || dynLights[0];
    p.busy = true;
    p.t = 0;
    p.life = 0.32;
    p.peak = intensity;
    p.light.color.set(color);
    p.light.position.set(x, vp.height - y, 185);
    for (const df of decorFlakes) df.rustle = Math.max(df.rustle, rand(0.4, 1.0));
  }

  function bumpRack(strength = 1) {
    rackRecoilVel -= 78 * strength;
  }

  function update(rdt, layout, { pressedId, undoEnabled, hintPulse }) {
    clockT += rdt;
    if (layout && layout.rack) rebuildStaticGeometry(layout);

    let active = false;

    if (Math.abs(rackRecoil) > 0.04 || Math.abs(rackRecoilVel) > 0.04) {
      const acc = -270 * rackRecoil - 18 * rackRecoilVel;
      rackRecoilVel += acc * rdt;
      rackRecoil += rackRecoilVel * rdt;
      rackGroup.position.y = rackBaseY + rackRecoil;
      rackGroup.rotation.x = 0.08 - rackRecoil * 0.012;
      active = true;
    } else if (rackRecoil !== 0) {
      rackRecoil = 0;
      rackRecoilVel = 0;
      rackGroup.position.y = rackBaseY;
      rackGroup.rotation.x = 0.08;
    }

    for (const key of ['shuffle', 'hint', 'undo']) {
      const btn = buttons[key];
      const disabled = key === 'undo' && !undoEnabled;
      if (btn.disabled !== disabled) {
        btn.disabled = disabled;
        btn.icon.traverse(obj => { if (obj.isMesh) obj.material = disabled ? goldDisabledMat : goldMat; });
        btn.goldRim.material = disabled ? goldDisabledMat : goldMat;
      }
      const targetPress = !disabled && pressedId === key ? 1 : 0;
      const nextPress = damp(btn.press, targetPress, 26, rdt);
      if (Math.abs(nextPress - btn.press) > 0.002) {
        btn.press = nextPress;
        active = true;
      }
      const p = btn.press;
      const sc = btn.baseScale * (1 - p * 0.075);
      btn.group.scale.setScalar(sc);
      btn.group.position.set(btn.baseX, btn.baseY - p * 3.5, 34 - p * 10);
      btn.group.rotation.x = 0.16 + p * 0.16;
    }

    const targetEmissive = hintPulse ? 0.62 + 0.52 * (0.5 + 0.5 * Math.sin(clockT * 5.8)) : 0.52;
    hintGoldMat.emissiveIntensity = damp(hintGoldMat.emissiveIntensity, targetEmissive, 10, rdt);
    if (hintPulse) active = true;

    for (const df of decorFlakes) {
      if (df.rustle > 0.01) {
        df.rustle = Math.max(0, df.rustle - rdt * 2.2);
        df.mesh.rotation.z += rdt * 3.5 * df.rustle;
        df.mesh.rotation.x = Math.sin(clockT * 14 + df.phase) * 0.55 * df.rustle;
        active = true;
      }
    }

    for (const p of dynLights) {
      if (!p.busy) { p.light.intensity = 0; continue; }
      p.t += rdt;
      const k = p.t / p.life;
      if (k >= 1) { p.busy = false; p.light.intensity = 0; continue; }
      active = true;
      p.light.intensity = p.peak * (k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 2));
    }

    return active;
  }

  return { update, bumpRack, flashLight, getRackOffset: () => rackRecoil };
}

// True 3D Perspective Carved Jade Table Cabinet Frame & Resting Gold-Leaf Flakes (lives INSIDE board.js 3D scene!)
// Shares the EXACT same PerspectiveCamera, vanishing point, shadows & lights as the 3D Mahjong Stack!
export function createPerspectiveTableFrame(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const tableJadeMat = makeNephriteJadeMaterial(0x103b32, 0x20574c, 0x387466, 9.1, 0.80, 0.42);
  const goldMat = makeGoldMaterial(0.42, false);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x020f09, transparent: true, opacity: 0.36, depthWrite: false });
  const flakes = [];
  const flakeGeo = new THREE.OctahedronGeometry(0.11, 0);
  flakeGeo.scale(1.15, 0.14, 0.72);
  let lastKey = '';

  function dispose() {
    for (const child of [...group.children]) {
      group.remove(child);
      if (child.geometry && child.geometry !== flakeGeo) child.geometry.dispose();
    }
    flakes.length = 0;
  }

  // Fit the sculpted 3D jade table rails in 3D world space around (centerX, centerZ) with half-extents (halfW, halfD)
  function fit(centerX, centerZ, halfW, halfD) {
    const key = `${centerX.toFixed(2)}:${centerZ.toFixed(2)}:${halfW.toFixed(2)}:${halfD.toFixed(2)}`;
    if (key === lastKey) return;
    lastKey = key;
    dispose();

    const minSpan = Math.min(halfW, halfD);
    const thick = clamp(minSpan * 0.088, 0.24, 0.44);
    const step = clamp(minSpan * 0.19, 0.52, 0.95);
    const makeLoop = (inset, isPath = false) => {
      const p = isPath ? new THREE.Path() : new THREE.Shape();
      const x0 = -halfW + inset, x1 = halfW - inset;
      const y0 = -halfD + inset, y1 = halfD - inset;
      // Stepped 回字纹 bottom corners matching concepts/jade.png!
      p.moveTo(x0 + step, y0);
      p.lineTo(x1 - step, y0);
      p.lineTo(x1 - step, y0 + step * 0.62);
      p.lineTo(x1, y0 + step * 0.62);
      p.lineTo(x1, y1);
      p.lineTo(x0, y1);
      p.lineTo(x0, y0 + step * 0.62);
      p.lineTo(x0 + step, y0 + step * 0.62);
      p.closePath();
      return p;
    };

    // Sculpted beveled 3D jade molding resting directly on y = 0 table surface (rotated -PI/2 into XZ plane!)
    const fShape = makeLoop(0, false);
    fShape.holes.push(makeLoop(thick, true));
    const fGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.24, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.085, bevelSize: 0.065, bevelSegments: 3,
    });
    const fMesh = new THREE.Mesh(fGeo, tableJadeMat);
    fMesh.rotation.x = -Math.PI / 2;
    fMesh.position.set(centerX, 0.01, centerZ);
    fMesh.receiveShadow = true;
    fMesh.castShadow = true;
    group.add(fMesh);

    // Delicate gleaming 24K brushed gold inlay trim running along the top ridge of the jade rails!
    const gShape = makeLoop(thick * 0.36, false);
    gShape.holes.push(makeLoop(thick * 0.36 + 0.048, true));
    const gGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: 0.04, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1,
    });
    const gMesh = new THREE.Mesh(gGeo, goldMat);
    gMesh.rotation.x = -Math.PI / 2;
    gMesh.position.set(centerX, 0.31, centerZ);
    group.add(gMesh);

    // Soft recessed shadow strip along inner edge of the jade frame on the felt
    const sShape = makeLoop(thick * 0.92, false);
    sShape.holes.push(makeLoop(thick + 0.24, true));
    const sMesh = new THREE.Mesh(new THREE.ShapeGeometry(sShape), shadowMat);
    sMesh.rotation.x = -Math.PI / 2;
    sMesh.position.set(centerX, 0.004, centerZ);
    group.add(sMesh);

    // 5 tiny gleaming 3D gold-leaf flakes resting on the 3D perspective felt table near margins!
    const spots = [
      [-halfW * 0.78, -halfD * 0.45],
      [halfW * 0.79, -halfD * 0.42],
      [halfW * 0.76, halfD * 0.56],
      [halfW * 0.70, halfD * 0.64],
      [-halfW * 0.75, halfD * 0.58],
    ];
    for (const [fx, fz] of spots) {
      const m = new THREE.Mesh(flakeGeo, goldMat);
      m.position.set(centerX + fx, 0.022, centerZ + fz);
      m.rotation.set(rand(-0.15, 0.15), rand(0, Math.PI * 2), rand(-0.15, 0.15));
      m.scale.setScalar(rand(0.75, 1.35));
      group.add(m);
      flakes.push({ mesh: m, phase: rand(0, Math.PI * 2), rustle: 0 });
    }
  }

  function rustle() {
    for (const f of flakes) f.rustle = Math.max(f.rustle, rand(0.5, 1.0));
  }

  function update(rdt) {
    let active = false;
    for (const f of flakes) {
      if (f.rustle > 0.01) {
        f.rustle = Math.max(0, f.rustle - rdt * 2.2);
        f.mesh.rotation.y += rdt * 4.5 * f.rustle;
        f.mesh.position.y = 0.022 + Math.sin(f.rustle * Math.PI) * 0.08;
        active = true;
      } else {
        f.mesh.position.y = 0.022;
      }
    }
    return active;
  }

  return { fit, rustle, update };
}

