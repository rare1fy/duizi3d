import * as THREE from 'three';
import { frontCamera, jadeBatch, projectedTileRatio, tileSize } from './jade-model.js';
import { clamp, lerp, ease, pairProgress } from './jade-clock.js';
import { createOverlayVfx } from './jade-vfx.js';
import { createJadeUI } from './jade-ui.js';

// Milliseconds. Measure travel in tile widths to keep the cadence across
// viewport sizes. Both halves use the same beat, set by the longer trip.
const travel = (from, to) => Math.hypot(from.x - to.x, from.y - to.y) / to.width;
export function pairTiming(a, b, to) {
  const distance = Math.max(travel(a, to), travel(b, to));
  const contact = Math.round(195 + 30 * clamp((distance - 1) / 4, 0, 1));
  return { contact, duration: contact + 228 };
}
export function rackDuration(from, to) {
  return Math.round(175 + 60 * clamp((travel(from, to) - 1) / 8, 0, 1));
}

const capacity = 40;

// Project a short, soft contact shadow back onto the table. Drawing the
// shadow in the ortho pass keeps it attached even when crossing the frame.
function makeShadows() {
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy * 1.68;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 p;
      void main() {
        vec2 q = abs(p) - vec2(0.34, 0.38);
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 0.13;
        float alpha = 0.31 * (1. - smoothstep(-0.12, 0.18, d))
                    + 0.21 * (1. - smoothstep(-0.14, 0.34, d));
        gl_FragColor = vec4(0.085, 0.048, 0.016, alpha);
      }
    `,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  return mesh;
}

// One shared curve drives both the real tile and the fine after-image.
// Start towards the join immediately. The last segment drives the edges together.
function pairPath(from, to, side, field) {
  const x = to.x + side * to.width * .503;
  const lift = to.width * .26;
  const dy = to.y - from.y;
  // Leave room for the outside corners as the tile banks into the join.
  const margin = to.width * .56;
  const inside = x => clamp(x, field.left + margin, field.left + field.width - margin);
  return new THREE.CubicBezierCurve(
    new THREE.Vector2(from.x, from.y),
    new THREE.Vector2(inside(lerp(from.x, x, .43) + side * to.width * .48), from.y + dy * .64 - lift),
    new THREE.Vector2(inside(x + side * to.width * .82), to.y),
    new THREE.Vector2(x, to.y)
  );
}

export function tileFlights(atlas) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 3000);
  camera.position.z = 1800;

  const shadows = makeShadows();
  const shadow = new THREE.Object3D();
  scene.add(shadows);
  const ui = createJadeUI(scene, atlas.table);
  const batch = jadeBatch(capacity, atlas);
  batch.mesh.renderOrder = 20;
  scene.add(batch.mesh);

  const vfx = createOverlayVfx(scene);
  // A pool of reflected green shadow under the meeting point separates
  // the gold filaments from the bright ivory of the remaining stack.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    uniforms: { weight: { value: 0 } },
    vertexShader: `
      varying vec2 v;
      void main(){
        v = position.xy * 2.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float weight;
      void main(){
        float a = 1. - smoothstep(.12,1.,dot(v,v));
        gl_FragColor=vec4(.016,.096,.07,a*weight);
      }`,
  }));
  shade.renderOrder = 18;
  shade.visible = false;
  scene.add(shade);

  const pivot = new THREE.Object3D();
  const model = new THREE.Object3D();
  model.position.y = -tileSize.thickness * .5;
  pivot.add(model);

  const flights = new Map();
  const rackLandings = new Map();
  let rack = [];
  let litMask = 0;
  let resonantIds = new Set();
  let vfxTime = 0;

  function sample(flight) {
    const { from, to, mode, side, elapsed, duration } = flight;
    if (elapsed < 0) {
      return {
        x: from.x, y: from.y, width: from.width,
        tilt: 0, roll: 0, twist: 0, style: 0, visible: true,
      };
    }
    const t = clamp(elapsed / duration, 0, 1);

    if (mode === 'pair') {
      if (elapsed < flight.contact) {
        const k = elapsed / flight.contact;
        const progress = pairProgress(k);
        const arc = Math.sin(Math.PI * k);
        const center = flight.path.getPoint(progress);
        // The matching tap can intercept a tile still travelling to the rack.
        const carry = 1 - ease.outCubic(Math.min(1, k * 2));
        return {
          x: center.x,
          y: center.y,
          altitude: arc,
          width: lerp(from.width, to.width, ease.outCubic(k)) * (1 + arc * 0.097),
          tilt: (from.tilt || 0) * carry + .096 * arc,
          roll: (from.roll || 0) * carry - side * (.034 * k + .11 * arc),
          twist: (from.twist || 0) * carry + side * arc * .09,
          style: 4 + arc * 0.23,
          visible: true,
        };
      }

      // One short recoil while both faces are still full size, then close
      // towards the join. The contact freeze is handled by the game clock.
      const post = elapsed - flight.contact;
      const recoil = clamp(post / .102, 0, 1);
      const kick = Math.sin(Math.PI * recoil) * (1.4 - recoil);
      const snap = clamp((post - .092) / (duration - flight.contact - .092), 0, 1);
      const cut = snap * snap * (3 - 2 * snap);
      return {
        x: to.x + side * to.width * (.503 + .077 * kick) * (1 - cut),
        y: to.y - to.width * (.042 * kick + .04 * cut),
        width: to.width * (1 - cut) * (1 + .045 * kick),
        tilt: -.049 * kick,
        roll: -side * (.034 + .078 * kick - cut * .17),
        twist: side * .04 * kick,
        style: 4 + .35 * kick + .58 * cut,
        visible: cut < .94,
      };
    }

    if (mode === 'shift') {
      const p = ease.outBack(t);
      const arc = Math.sin(Math.PI * t);
      return {
        x: lerp(from.x, to.x, p),
        y: lerp(from.y, to.y, p) - arc * 4,
        width: lerp(from.width, to.width, ease.outCubic(t)),
        tilt: arc * 0.07,
        roll: side * arc * 0.06,
        twist: 0,
        style: 0,
        visible: true,
      };
    }

    // Accelerate out of the stack and tip into the well with some
    // downward velocity remaining to carry into the landing spring.
    const p = mode === 'rack' ? t * t * (2.36 - 1.36 * t) : ease.inOutCubic(t);
    const arc = Math.sin(Math.PI * t);
    const lift = Math.min(to.width * .34, Math.hypot(from.x - to.x, from.y - to.y) * .14 + 9);
    const scalePop = 1 + arc * .055;
    return {
      x: lerp(from.x, to.x, p) - side * arc * lift * .28,
      y: lerp(from.y, to.y, p) - arc * lift,
      altitude: arc,
      width: lerp(from.width, to.width, p) * scalePop,
      tilt: arc * .24 * Math.cos(2.4 * t),
      roll: side * arc * .083,
      twist: side * arc * .096,
      style: 4 + arc * 0.32,
      visible: true,
    };
  }

  function point(id) {
    const flight = flights.get(id);
    return flight && sample(flight);
  }

  function launch(id, frame, from, to, mode, side, delayMs = 0, callbacks = null) {
    if (flights.size >= 34 && !flights.has(id)) flights.delete(flights.keys().next().value);
    const duration = mode === 'pair' ? callbacks.timing.duration
      : mode === 'shift' ? 108 : rackDuration(from, to);
    rackLandings.delete(id);
    flights.set(id, {
      id, frame, from, to, mode, side,
      path: mode === 'pair' ? pairPath(from, to, side, ui.getLayout().field) : null,
      elapsed: -(delayMs / 1000),
      duration: duration / 1000,
      contact: mode === 'pair' ? callbacks.timing.contact / 1000 : 0,
      impacted: false,
      prevX: from.x,
      prevY: from.y,
      onImpact: callbacks?.onImpact || null,
      onDone: callbacks?.onDone || null,
    });
  }

  function step(dt, rdt, vp, reduced, onStarStamp) {
    vfxTime += rdt;
    let flying = false;
    let focus = 0;

    for (const [id, land] of rackLandings) {
      land.t += rdt;
      if (land.t >= land.dur) rackLandings.delete(id);
      else flying = true;
    }

    for (const [id, flight] of flights) {
      const prevElapsed = flight.elapsed;
      // New touches are never caught in an earlier pair's hit stop.
      flight.elapsed += flight.impacted ? dt : rdt;
      if (flight.path && !flight.impacted && flight.elapsed >= flight.contact) {
        flight.elapsed = flight.contact;
      }
      const t = clamp(flight.elapsed / flight.duration, 0, 1);

      if (!reduced && flight.path && prevElapsed <= 0 && flight.elapsed > 0) {
        vfx.silkArc(flight.path, vp, flight.contact, flight.side < 0 ? flight.to : null, flight.elapsed);
      }
      if (!reduced && flight.path && flight.side < 0 && t > .16) {
        const value = Math.min(1, (t - .16) / .29, (1 - t) / .38);
        if (value > focus) {
          focus = value;
          const {x,y,width} = flight.to;
          shade.position.set(x,vp.height-y,-150);
          shade.scale.set(width * 5.2, width * 3.9, 1);
        }
      }
      if (flight.mode === 'pair' && !flight.impacted && flight.elapsed >= flight.contact) {
        flight.impacted = true;
        flight.onImpact?.();
      }

      if (!reduced && vp && flight.elapsed > 0 && !flight.path && flight.mode !== 'shift') {
        const pose = sample(flight);
        if (prevElapsed > 0) {
          vfx.trail(flight.prevX, flight.prevY, pose.x, pose.y, vp);
        }
        flight.prevX = pose.x;
        flight.prevY = pose.y;
      }

      if (flight.elapsed >= flight.duration) {
        flights.delete(id);
        if (flight.mode === 'rack') {
          rackLandings.set(id, { t: 0, dur: .096 });
        }
        flight.onDone?.();
      } else {
        flying = true;
      }
    }

    shade.visible = focus > 0;
    shade.material.uniforms.weight.value = .255 * focus * focus * (3 - 2 * focus);

    const uiActive = ui.update(rdt, onStarStamp, reduced);
    const vfxActive = vfx.update(dt, rdt, vp, ui.allSlots(), litMask, reduced);
    const hasResonance = resonantIds.size > 0 && rack.some(tile => resonantIds.has(tile.id));
    return flying || uiActive || vfxActive || hasResonance;
  }

  function draw(renderer, vp) {
    let count = 0;

    function write(id, frame, pose, zPos) {
      if (pose.visible === false || count >= capacity) return;
      const w = Math.max(0.01, pose.width);
      const tilt = frontCamera.pitch + (pose.tilt || 0);
      const roll = pose.roll || 0;
      // The rack, flights and recoils use the same rigid porcelain tile.
      // The slot controls its size, never its proportions.
      pivot.position.set(pose.x, vp.height - pose.y, zPos);
      pivot.rotation.set(Math.PI / 2 - tilt, pose.twist || 0, roll, 'ZYX');
      pivot.scale.setScalar(w / tileSize.width);
      pivot.updateMatrixWorld(true);

      const shift = zPos > 100 ? .115 + (pose.altitude || 0) * .14 : .07;
      shadow.position.set(pose.x + w * shift * 0.32, vp.height - pose.y - w * shift, -100);
      shadow.scale.set(w * 1.68, w * 1.68 * projectedTileRatio(tilt), 1);
      shadow.rotation.z = roll;
      shadow.updateMatrix();
      shadows.setMatrixAt(count, shadow.matrix);
      batch.mesh.setMatrixAt(count, model.matrixWorld);
      batch.style.setXYZW(count++, frame.left, frame.bottom, pose.style ?? 0, id * 0.718);
    }

    for (const tile of rack) {
      if (flights.has(tile.id)) continue;
      const base = tile.anchor();
      if (!base) continue;
      const pose = {
        x: base.x, y: base.y, width: base.width,
        tilt: 0, roll: 0, twist: 0, style: 0,
      };
      const land = rackLandings.get(tile.id);
      if (land) {
        const k = clamp(land.t / land.dur, 0, 1);
        const env = Math.exp(-k * 5.2) * Math.cos(k * Math.PI * 2.95);
        pose.y += base.width * .026 * env;
        pose.tilt = -.085 * env;
      }
      if (resonantIds.has(tile.id)) {
        const pulse = 0.5 + 0.5 * Math.sin(vfxTime * 11.5);
        pose.y -= base.width * (.035 + pulse * .012);
        pose.width *= 1.03 + pulse * .02;
        pose.roll = 0;
        pose.tilt = -.042 - pulse * .023;
        pose.style = 7.45 + pulse * 0.5;
      }
      write(tile.id, tile.frame, pose, 74);
    }

    let flyIdx = 0;
    for (const [id, flight] of flights) {
      write(id, flight.frame, sample(flight), 300 + flyIdx++ * 3);
    }

    camera.left = 0;
    camera.right = vp.width;
    camera.top = vp.height;
    camera.bottom = 0;
    camera.updateProjectionMatrix();
    batch.mesh.count = shadows.count = count;
    shadows.instanceMatrix.needsUpdate = count > 0;
    if (count > 0) {
      batch.mesh.instanceMatrix.needsUpdate = true;
      batch.style.needsUpdate = true;
    }
    renderer.clearDepth();
    renderer.render(scene, camera);
  }

  function retarget(id, to) {
    const flight = flights.get(id);
    if (to && flight?.mode === 'rack') flight.to = to;
  }

  function setRack(tiles, animate, lit = 0) {
    litMask = lit;
    for (const [index, tile] of tiles.entries()) {
      const old = rack.findIndex(item => item.id === tile.id);
      if (animate && old >= 0 && old !== index && !flights.has(tile.id)) {
        const from = rack[old].anchor();
        const to = tile.anchor();
        if (from && to) launch(tile.id, tile.frame, from, to, 'shift', to.x < from.x ? -1 : 1);
      }
    }
    rack = tiles;
  }

  function setResonance(ids) {
    resonantIds = ids instanceof Set ? ids : new Set(ids || []);
  }

  function clear() {
    flights.clear();
    rackLandings.clear();
    rack = [];
    litMask = 0;
    resonantIds.clear();
    vfx.clear();
  }

  return {
    ui,
    vfx,
    step,
    draw,
    point,
    launch,
    retarget,
    setRack,
    setResonance,
    clear,
    returning: id => flights.get(id)?.mode === 'undo',
    busy: () => flights.size > 0 || rackLandings.size > 0,
  };
}
