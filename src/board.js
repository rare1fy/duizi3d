import * as THREE from 'three';
import { tileSize, tilePosition, corners, fitCamera, frontCamera, contactShadows, jadeBatch } from './jade-model.js';
import { tileFlights } from './jade-flight.js';
import { createClock, clamp, ease, damp } from './jade-clock.js';
import { createBoardVfx } from './jade-vfx.js';
import { tableSurface } from './enamel-table.js';
import { createCourt } from './jade-court.js';
import { createJadeGate } from './jade-gate.js';
import { getViewportMetrics, prefersReducedMotion, bindCanvasInput, onAppVisibility } from './platform.js';
export { atlas } from './jade-atlas.js';

export function board(canvas, art, onPick, dragStart, dragEnd, hooks = {}) {
  const initialView = getViewportMetrics(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: initialView.dpr < 1.5, powerPreference: 'high-performance' });
  renderer.autoClear = false;

  art.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const table = tableSurface(scene, art.table, request);
  const camera = new THREE.PerspectiveCamera(frontCamera.fov, 1, 0.09, 100);
  const boardVfx = createBoardVfx(scene);
  const flights = tileFlights(art);
  const ui = flights.ui;
  const clock = createClock();

  const target = new THREE.Vector3();
  const baseCamPos = new THREE.Vector3();
  const baseCamQuat = new THREE.Quaternion();
  let baseFov = frontCamera.fov, baseShear = 0, baseProj8 = 0, baseProj9 = 0, boardSpan = 6;
  let vp = initialView;
  // Overlay motion often outlasts every object on the table. Keep a copy
  // of the resolved table for those frames, without capturing the HUD.
  const frozen = new THREE.Scene();
  const copy = new THREE.ShaderMaterial({
    uniforms: { still: { value: null } },
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D still; void main(){gl_FragColor=texelFetch(still,ivec2(gl_FragCoord.xy),0);}',
    depthTest: false, depthWrite: false,
  });
  const screenQuad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),copy);
  screenQuad.frustumCulled = false;
  frozen.add(screenQuad);
  let cached = false, clothVersion = -1;
  let slowFrames = 0, qualityLimit = 2;

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const scratch = new THREE.Vector3();
  const unprojPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  let batch, shadows, fitPoints = [], layoutTiles = [], nodes = new Map(), ids = [], legal = [], legalSet = new Set(), prevLegal = new Set();
  let keyboard = null, gesture = null, uiGesture = null, hoveredId = null, hoverTiltX = 0, hoverTiltZ = 0;
  let resonantBoardIds = new Set();
  let queued = false, resting = true, isVisible = true, lastNow = performance.now();
  let shuffleStart = -10, shakeBad = { id: null, time: -10 };
  const impacts = [];
  const gate = createJadeGate();
  let court, atHome=false, cut=null;

  function transition(commit, onReady) {
    if (cut) return;
    if (isReduced()) { commit(); onReady?.(); request(); return; }
    gate.prepare(vp);
    uiGesture=null;
    ui.setPressed(null);
    cut={t:0, commit, onReady};
    hooks.onGate?.();
    request();
  }

  function setHome(value, level, sound, resume) {
    cached = false;
    atHome=value;
    ui.setHome(value);
    gesture=uiGesture=null;
    hoveredId=keyboard=null;
    if (value) {
      court ??= createCourt(art);
      court.enter(level,sound,resume);
    }
    request();
  }

  function isReduced() {
    return prefersReducedMotion();
  }

  function request() {
    if (!queued && isVisible) {
      // Idle wall time must not consume the first 50 ms of a new gesture.
      if (resting) lastNow = performance.now();
      resting = false;
      queued = true;
      requestAnimationFrame(draw);
    }
  }

  function applyCameraPose() {
    if (!fitPoints.length) return;
    const fx = clock.fx;
    const fov = baseFov * (1 - (fx.zoomPunch > .002 ? fx.zoomPunch : 0) * 0.72);
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[1] = baseShear * camera.projectionMatrix.elements[5];
    }
    camera.position.copy(baseCamPos);
    camera.quaternion.copy(baseCamQuat);
    camera.projectionMatrix.elements[8] = baseProj8;
    camera.projectionMatrix.elements[9] = baseProj9;

    if (!isReduced() && fx.trauma > 0.002) {
      const tr2 = fx.trauma * fx.trauma;
      const amp = boardSpan * 0.022 * tr2;
      const t = fx.rtime * 46;
      const ox = (Math.sin(t * 1.13) + Math.cos(t * 2.37) * 0.5) * amp;
      const oy = (Math.cos(t * 1.41) + Math.sin(t * 2.83) * 0.5) * amp * 0.85;
      const roll = Math.sin(t * 1.77) * 0.014 * tr2;
      camera.position.x += ox;
      camera.position.y += oy;
      camera.rotateZ(roll);
    }
    camera.updateMatrixWorld();
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function writeInstances(dt, rdt) {
    ids.length = 0;
    let animate = false;
    const gTime = clock.fx.time;
    const rTime = clock.fx.rtime;

    for (let i = impacts.length - 1; i >= 0; i--) {
      impacts[i].t += rdt;
      if (impacts[i].t > .125) impacts.splice(i, 1);
      else animate = true;
    }

    const reduced = isReduced();
    for (const [id, node] of nodes) {
      const { object, base } = node;
      let activeFrame = node.frame;
      let style = node.emphasis;
      object.rotation.set(0, 0, 0);
      object.scale.setScalar(1);
      object.position.copy(base);

      if (!reduced) {
        // Deal from the far edge in rows. Fan out while rising, then let
        // the near edge touch first and settle the opposite bevel.
        const dealElapsed = gTime - node.enter;
        const dropDur = .255;
        if (dealElapsed < dropDur + .16) {
          const wing = clamp((base.x - target.x) * 2 / boardSpan, -1, 1);
          if (dealElapsed <= .004) {
            animate = true;
            continue;
          } else if (dealElapsed < dropDur) {
            const k = dealElapsed / dropDur;
            const fall = 1 - k * k;
            const fan = Math.sin(k * Math.PI);
            object.scale.setScalar(.015 + .985 * ease.outCubic(Math.min(1, k / .43)));
            object.position.y += fall * (.79 + .11 * fan);
            object.position.x += wing * fall * .35;
            object.position.z += fall * .08;
            object.rotation.x -= .19 * fall;
            object.rotation.y -= wing * fall * .17;
            object.rotation.z += wing * .11 * fan;
          } else {
            const t = (dealElapsed - dropDur) / .16;
            const spring = Math.sin(2.15 * t * Math.PI) * Math.exp(-3.6 * t);
            object.position.y += Math.max(0, -spring) * .25;
            object.rotation.x += spring * .068;
            object.scale.set(1 + .047 * spring, 1 - .107 * spring, 1 + .044 * spring);
            if (!node.dealLanded) {
              node.dealLanded = true;
              hooks.onDealLand?.(vp.width * .5 + wing * ui.getLayout().field.width * .5);
            }
          }
          animate = true;
        }

        // Sweep a single rolling wave down the stack. Preserve the old
        // face until it is edge-on so the shuffle never swaps a visible pip.
        const shufT = (gTime - shuffleStart - node.shufDelay) / .49;
        if (shufT < 1) {
          const t = Math.max(0, shufT);
          const k = t * t * (3 - 2 * t);
          const arc = Math.sin(Math.PI * k);
          const side = base.x < target.x ? -1 : 1;
          if (k < .5 && node.preShuffle) activeFrame = node.preShuffle;
          // Clear the adjacent bevel during rotation, including the
          // extra width of the exposed jade backing at half-turn.
          const scale = 1 - arc * .278;
          object.scale.setScalar(scale);
          object.position.x -= (base.x - target.x) * arc * .018;
          object.position.z -= (base.z - target.z) * arc * .024;
          object.position.y += arc * .87;
          object.rotation.y = side * .045 * arc;
          object.rotation.z = side * Math.PI * (k < .5 ? k : k - 1);
          object.position.x += Math.sin(object.rotation.z) * tileSize.thickness * .5 * scale;
          animate = true;
        } else {
          node.preShuffle = null;
        }

        // A short jolt through the neighbouring stack. The outer rows
        // stay firm rather than rolling up and down in a travelling wave.
        for (const hit of impacts) {
          const dx = base.x - hit.x, dz = base.z - hit.z;
          const radius = Math.hypot(dx, dz);
          const phase = (hit.t - radius * .009) / .092;
          if (radius >= 3.3 || phase < 0 || phase > 1) continue;
          const impulse = (1 - radius / 3.3) * hit.power * Math.sin(Math.PI * phase) * (1 - phase);
          object.position.x += dx * .057 * impulse;
          object.position.z += dz * .024 * impulse;
          object.rotation.z -= dx * .082 * impulse;
          object.rotation.x += dz * .041 * impulse;
        }

        // 4. Freshly unlocked tile breathing hop & jade shimmer sweep
        if (node.unlockedAt != null) {
          const uk = (gTime - node.unlockedAt) / .17;
          if (uk >= 0 && uk < 1) {
            const hop = Math.sin(Math.PI * uk);
            object.position.y += hop * .064;
            const sc = 1 + hop * .021;
            object.scale.set(sc, 1 + hop * 0.06, sc);
            if (style === 0) style = 6.0 + clamp(uk, 0.01, 0.99);
            animate = true;
          } else if (uk >= 1) {
            node.unlockedAt = null;
          }
        }

        // 5. True 180° Covered Tile Flip
        if (node.revealedAt != null) {
          const rk = (gTime - node.revealedAt) / 0.36;
          if (rk >= 0 && rk < 1) {
            const arc = Math.sin(Math.PI * rk);
            object.position.y += arc * 0.78;
            if (rk < 0.5) {
              const half = rk / 0.5;
              object.rotation.y = half * Math.PI * 0.5;
              object.rotation.x = -0.22 * arc;
              if (node.prevFrame) activeFrame = node.prevFrame;
            } else {
              const half = (rk - 0.5) / 0.5;
              object.rotation.y = -(1 - half) * Math.PI * 0.5;
              object.rotation.x = 0.16 * (1 - half);
            }
            if (rk > 0.82) {
              const sq = Math.sin(((rk - 0.82) / 0.18) * Math.PI);
              object.scale.set(1 + 0.08 * sq, 1 - 0.12 * sq, 1 + 0.08 * sq);
            }
            animate = true;
          } else if (rk >= 1) {
            node.revealedAt = null;
            node.prevFrame = null;
          }
        }

        // 6. Tactile Touch-Down & Desktop Hover
        const isLegal = legalSet.has(id);
        const pressing = gesture?.id === id && !gesture.moved;
        const isHover = hoveredId === id && !gesture && isLegal && !ui.getModal();
        const targetLift = pressing ? (isLegal ? .157 : -.04) : isHover ? .068 : 0;
        node.lift = pressing ? targetLift : damp(node.lift || 0, targetLift, 36, rdt);
        if (Math.abs(node.lift) > 0.001) {
          object.position.y += node.lift;
          const k = clamp(node.lift / 0.14, -0.4, 1.2);
          if (k > 0) {
            object.scale.setScalar(1 + k * 0.048);
            object.rotation.x -= k * 0.10;
            if (isHover) {
              object.rotation.z += hoverTiltX * 0.085 * k;
              object.rotation.x += hoverTiltZ * 0.065 * k;
            }
            if (style === 0) style = 5.0 + clamp(k * 0.85, 0.05, 0.95);
          } else {
            object.scale.set(0.985, 0.955, 0.985);
          }
          if (Math.abs(node.lift - targetLift) > 0.001) animate = true;
        }

        // 7. Match resonance subtle pulse on board tiles matching rack
        if (style === 0 && resonantBoardIds.has(id) && isLegal) {
          const pulse = 0.5 + 0.5 * Math.sin(rTime * 6.5);
          style = 7.16 + pulse * 0.33;
          if (gTime - node.resonantSince < 1.5) animate = true;
        }

        // Feedback stays on the rejected piece, never on all blockers.
        if (id === shakeBad.id) {
          const bt = (rTime - shakeBad.time) / 0.34;
          if (bt < 1) {
            object.position.x += Math.sin(bt * 28) * 0.09 * (1 - bt);
            object.rotation.z += Math.sin(bt * 28) * 0.07 * (1 - bt);
            animate = true;
          }
        }
      }

      if (node.held) {
        object.position.copy(node.held);
        object.rotation.x -= 0.08;
        object.scale.setScalar(1.05);
        if (style === 0) style = 5.75;
      } else if (node.returning) {
        const progress = reduced ? 1 : Math.min(1, (rTime - node.returning.time) / 0.19);
        object.position.lerp(node.returning.from, Math.pow(1 - progress, 3));
        if (progress === 1) node.returning = null;
        else animate = true;
      }

      if (flights.returning(id)) continue;
      object.updateMatrix();
      const index = ids.push(id) - 1;
      batch.mesh.setMatrixAt(index, object.matrix);
      shadows.geometry.attributes.restHeight.setX(index,base.y);
      batch.style.setXYZW(index, activeFrame.left, activeFrame.bottom, style, id * 0.718);
      const a = node.ao || [0, 0, 0, 1];
      batch.ao.setXYZW(index, a[0], a[1], a[2], a[3]);
    }

    batch.mesh.count = shadows.count = ids.length;
    batch.mesh.instanceMatrix.needsUpdate = true;
    shadows.geometry.attributes.restHeight.needsUpdate = true;
    batch.style.needsUpdate = true;
    batch.ao.needsUpdate = true;
    return animate;
  }

  function draw(now) {
    queued = false;
    if (!batch && !atHome) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    // Only lower the backing resolution after sustained missed frames.
    // Keep CSS coordinates, the camera, and touch geometry unchanged.
    if (!cut && vp.dpr > 1.25 && !ui.getModal()) {
      slowFrames = rawDt > .026 ? slowFrames + 1 : Math.max(0, slowFrames-2);
      if (slowFrames >= 28) {
        slowFrames = 0;
        qualityLimit = Math.max(1.25, vp.dpr - .375);
        resizeNow();
      }
    }
    renderer.clear();
    if (atHome) {
      const reduced=isReduced();
      court.draw(renderer,vp,rawDt,reduced,cut?.commit ? Math.min(1,cut.t/.30) : 0);
      const moving=ui.update(rawDt,null,reduced);
      ui.drawHomeModal(renderer);
      if (moving || (!reduced && !ui.getModal())) request();
    } else {
      drawBoard(rawDt);
    }
    if (cut) {
      const c=cut;
      c.t+=rawDt;
      // Render a completely closed frame before replacing the active scene.
      const k=clamp(c.t<.30?c.t/.30:1-(c.t-.40)/.43,0,1);
      gate.draw(renderer,vp,k*k*(3-2*k),c.t);
      if (c.t>=.30 && c.commit) {
        c.commit();
        c.commit=null;
      }
      if (c.t>=.83) {
        cut=null;
        c.onReady?.();
      }
      request();
    }
    resting = !queued;
  }

  function drawBoard(rawDt) {
    const { dt, rdt } = clock.tick(rawDt);
    applyCameraPose();
    const boardAnim = writeInstances(dt, rdt);
    const vfx3dActive = boardVfx.update(dt, rdt);
    const moving = boardAnim || vfx3dActive || gesture || hoveredId != null ||
      clock.fx.trauma > .002 || clock.fx.zoomPunch > .002 || ids.length !== nodes.size;
    if (moving || clothVersion !== scene.background.version) cached = false;
    if (cached) {
      renderer.render(frozen, camera);
    } else {
      renderer.render(scene, camera);
      if (!moving && batch.mesh.count > 6 && !cut) {
        const tex = copy.uniforms.still;
        tex.value ??= new THREE.FramebufferTexture(canvas.width, canvas.height);
        renderer.copyFramebufferToTexture(tex.value);
        clothVersion = scene.background.version;
        cached = true;
      }
    }

    const flightActive = flights.step(dt, rdt, vp, isReduced(), (sx, sy, idx) => {
      flights.vfx.starBurst(sx, sy, vp);
      hooks.onStarStamp?.(idx);
    });
    flights.draw(renderer, vp);

    if (boardAnim || vfx3dActive || flightActive || clock.active() || ids.length < nodes.size) {
      request();
    }
  }

  function pose() {
    const layout = ui.getLayout();
    const field = layout.field;
    if (!fitPoints.length || !field || field.width < 10 || field.height < 10) return;

    // Fit the full stack inside the felt inset before positioning the HUD.
    camera.fov = frontCamera.fov;
    fitCamera(camera, fitPoints, target, field.width / field.height, layoutTiles);
    baseShear = camera.projectionMatrix.elements[1] / camera.projectionMatrix.elements[5];
    const fitProj8 = camera.projectionMatrix.elements[8];
    const fitProj9 = camera.projectionMatrix.elements[9];

    // 2. Expand camera to full canvas while keeping stack pixel-exact & centered inside `field`
    const halfTan = Math.tan(THREE.MathUtils.degToRad(frontCamera.fov * 0.5)) * (vp.height / field.height);
    baseFov = THREE.MathUtils.radToDeg(2 * Math.atan(halfTan));
    camera.fov = baseFov;
    camera.aspect = vp.width / vp.height;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[1] = baseShear * camera.projectionMatrix.elements[5];

    const fieldCenterY = field.top + field.height * 0.491;
    const ndcCenterY = 1 - (2 * fieldCenterY) / vp.height;
    baseCamPos.copy(camera.position);
    baseCamQuat.copy(camera.quaternion);
    baseProj8 = fitProj8 * (field.width / vp.width);
    baseProj9 = fitProj9 * (field.height / vp.height) - ndcCenterY;

    camera.projectionMatrix.elements[8] = baseProj8;
    camera.projectionMatrix.elements[9] = baseProj9;
    camera.updateMatrixWorld();
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    request();
  }

  function resizeNow() {
    const next = getViewportMetrics(canvas);
    next.dpr = Math.min(next.dpr, qualityLimit, Math.sqrt(2600000 / (next.width * next.height)));
    if (scene.background && vp.width === next.width && vp.height === next.height &&
        vp.dpr === next.dpr && vp.safeTop === next.safeTop && vp.safeBottom === next.safeBottom) return;
    cached = false;
    copy.uniforms.still.value?.dispose();
    copy.uniforms.still.value = null;
    vp = next;
    renderer.setPixelRatio(vp.dpr);
    renderer.setSize(vp.width, vp.height, false);
    ui.computeLayout(vp);
    table.resize(ui.getLayout(), vp.dpr);
    pose();
    hooks.onResize?.();
  }
  resizeNow();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resizeNow);
    ro.observe(canvas);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', resizeNow);
  }

  function frame(list) {
    if (batch) {
      scene.remove(batch.mesh, shadows);
      shadows.dispose();
      shadows.geometry.dispose();
      shadows.material.dispose();
      batch.mesh.dispose();
      batch.mesh.geometry.dispose();
      batch.mesh.material.dispose();
    }
    batch = jadeBatch(list.length, art);
    // Restrict precise triangle picking to intersected boxes. The stack
    // bounds stay conservative even while tiles are being dragged.
    batch.mesh.geometry.computeBoundingBox();
    batch.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    shadows = contactShadows(batch);
    scene.add(batch.mesh, shadows);
    nodes.clear();
    flights.clear();
    boardVfx.clear();
    clock.clear();
    impacts.length = 0;
    cached = false;
    prevLegal.clear();
    resonantBoardIds.clear();
    ids = [];
    keyboard = null;
    gesture = null;
    uiGesture = null;
    hoveredId = null;
    shuffleStart = -10;
    shakeBad.id = null;

    layoutTiles = list;
    fitPoints = list.flatMap(tile => corners(tilePosition(tile), 0.5, tileSize.length / 2, tileSize.thickness));
    const box = new THREE.Box3().setFromPoints(fitPoints);
    box.getCenter(target);
    boardSpan = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) + 2;
    boardVfx.frameCenter(target, boardSpan);
    unprojPlane.set(new THREE.Vector3(0, 1, 0), -target.y);
    // Prevent the two-tile tutorial from zooming to fill the entire tray.
    const padX = Math.max(1.85, (box.max.x - box.min.x) * 0.5 + 0.025);
    const padZ = Math.max(1.4, (box.max.z - box.min.z) * 0.5 + 0.025);
    fitPoints.push(...corners(new THREE.Vector3(target.x, 0, target.z), padX, padZ, tileSize.thickness));
    if (cut) ui.arrival();
    pose();
  }

  function sync(game, state, highlights = [], bad = null) {
    cached = false;
    legal = state.clickableTileIds;
    legalSet = new Set(legal);
    if (!legalSet.has(keyboard)) keyboard = null;

    const lastResonance = resonantBoardIds;
    const stashTypes = new Set(state.stashTiles.map(t => t.tileType));
    resonantBoardIds = new Set();
    const live = new Set();
    const gTime = clock.fx.time;
    const isInitialDeal = nodes.size === 0;

    let minDiag = Infinity, maxDiag = -Infinity, maxZ = 0;
    for (const tile of state.remainingTiles) {
      minDiag = Math.min(minDiag, tile.x - tile.y);
      maxDiag = Math.max(maxDiag, tile.x - tile.y);
      if (tile.z > maxZ) maxZ = tile.z;
    }

    for (const tile of state.remainingTiles) {
      live.add(tile.id);
      if (!highlights.length && !bad && stashTypes.has(tile.tileType) && legalSet.has(tile.id)) {
        resonantBoardIds.add(tile.id);
      }
      // Compute exact analytical contact & overhang Ambient Occlusion from the 3D grid!
      let leftContact = 0, rightContact = 0, overhang = 0, underTile = false;
      for (const other of state.remainingTiles) {
        if (other.id === tile.id) continue;
        const dx = other.x - tile.x;
        const dy = Math.abs(other.y - tile.y);
        if (other.z === tile.z && dy < 2) {
          if (dx === -2) leftContact = 1;
          else if (dx === 2) rightContact = 1;
        } else if (other.z > tile.z) {
          const adx = Math.abs(dx);
          if (adx < 2 && dy < 2) {
            underTile = true;
            // Exact overlap fraction weighted by layer closeness
            const area = ((2 - adx) * (2 - dy)) / 4;
            const weight = other.z === tile.z + 1 ? 1.0 : 0.45;
            overhang = Math.min(1, overhang + area * weight);
          } else if (adx <= 2.2 && dy <= 2.2 && other.z === tile.z + 1) {
            // Soft bounce shadow from nearby higher stacks!
            overhang = Math.min(1, overhang + 0.14);
          }
        }
      }
      const layerHeight = maxZ > 0 ? tile.z / maxZ : 1;

      let node = nodes.get(tile.id);
      const pos = tilePosition(tile);
      if (!node) {
        const sweep = (tile.x - tile.y - minDiag) / Math.max(1, maxDiag - minDiag);
        const stagger = .186 * sweep + .129 * tile.z / Math.max(1, maxZ);
        node = {
          object: new THREE.Object3D(),
          base: pos,
          enter: isInitialDeal ? gTime + stagger + (cut ? .46 : 0) : -1,
          shufDelay: .196 * sweep + .03 * tile.z / Math.max(1, maxZ),
          lift: 0,
          dealLanded: !isInitialDeal,
          tileRef: tile,
          ao: [leftContact, rightContact, overhang, layerHeight],
        };
        nodes.set(tile.id, node);
      }
      const blocked = !legalSet.has(tile.id);
      // A tile locked only by its sides still has an exposed face.
      const shade = blocked && !underTile ? -1-overhang : overhang;
      node.ao = [leftContact, rightContact, shade, blocked ? -1-layerHeight : layerHeight];
      if (resonantBoardIds.has(tile.id) && !lastResonance.has(tile.id)) node.resonantSince = gTime;
      node.tileRef = tile;
      const hidden = tile.covered && state.openedCoveredTileId !== tile.id;
      const nextFrame = art(game.faceName(tile, hidden));
      if (node.hidden && !hidden) {
        node.prevFrame = node.frame;
        node.revealedAt = gTime;
        if (!isReduced()) boardVfx.tileBurst(pos, 'reveal');
      }
      if (!isInitialDeal && prevLegal.size > 0 && legalSet.has(tile.id) && !prevLegal.has(tile.id)) {
        node.unlockedAt = gTime;
      }
      node.hidden = hidden;
      node.base.copy(pos);
      node.frame = nextFrame;
      const marked = highlights.length ? highlights.includes(tile.id) : tile.id === keyboard;
      node.emphasis = tile.id === bad ? 2 : marked ? 1 : blocked ? 3 : 0;
    }

    for (const id of nodes.keys()) {
      if (!live.has(id)) nodes.delete(id);
    }

    if (bad != null && shakeBad.id !== bad) {
      shakeBad = { id: bad, time: clock.fx.rtime };
    }
    if (bad == null) shakeBad.id = null;

    prevLegal = new Set(legal);
    writeInstances(0, 0);
    if (!isReduced()) for (const id of resonantBoardIds) {
      if (lastResonance.has(id)) continue;
      const p = screen(id, true, tileSize.thickness);
      if (p) flights.vfx.cornerGlint(p.x,p.y,p.width,vp);
    }
    request();
  }

  function aim(x, y) {
    pointer.set(
      (x / vp.width) * 2 - 1,
      1 - (y / vp.height) * 2
    );
    ray.setFromCamera(pointer, camera);
  }

  function hitBoard(x, y) {
    if (!batch) return null;
    const field = ui.getLayout().field;
    if (y < field.top - 12 || y > field.top + field.height + 12) return null;
    aim(x, y);
    const intersection = ray.intersectObject(batch.mesh, false)[0];
    return intersection ? { id: ids[intersection.instanceId], point: intersection.point } : null;
  }

  // A flying tile pivots about the centre of the solid. Only face effects
  // (such as the corner glint) need the upper surface as their origin.
  function screen(id, base = false, elevation = tileSize.thickness * .5) {
    const node = nodes.get(id);
    if (!node) return null;
    const point = (base ? node.base : node.object.position).clone();
    point.y += elevation;
    const edge = point.clone().add(new THREE.Vector3(0.5, 0, 0)).project(camera);
    point.project(camera);
    return {
      x: ((point.x + 1) * vp.width) / 2,
      y: ((1 - point.y) * vp.height) / 2,
      width: Math.max(20, (edge.x - point.x) * vp.width),
    };
  }

  function screenToWorld(x, y) {
    const nx = (x / vp.width) * 2 - 1;
    const ny = 1 - (y / vp.height) * 2;
    ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const pt = new THREE.Vector3();
    return ray.ray.intersectPlane(unprojPlane, pt) ? pt : target.clone();
  }

  function boardImpact(screenX, screenY, combo, isFinal, fractureDelay) {
    if (isReduced()) return;
    const worldPt = screenToWorld(screenX, screenY);
    boardVfx.impactAt(worldPt, combo);
    impacts.push({ x: worldPt.x, z: worldPt.z, t: 0, power: clamp(0.75 + combo * 0.16, 0.85, 2.1) });
    clock.shake(isFinal ? .46 : .235 + Math.min(5,combo-1)*.023);
    clock.hitstop(fractureDelay);
    if (isFinal || combo >= 3) clock.zoom(isFinal ? .039 : .016);
    request();
  }

  function buttonAt(p) {
    return atHome && !ui.getModal() ? court.hit(p.x,p.y) : ui.hitTest(p.x,p.y);
  }
  function press(id) {
    if (atHome && !ui.getModal()) court.press(id);
    else ui.setPressed(id);
  }

  bindCanvasInput(canvas, {
    down(p) {
      if (cut || uiGesture || gesture) return;
      hooks.onInteract?.();
      // 1. Check Canvas UI / Modal buttons first!
      const btn = buttonAt(p);
      if (btn) {
        uiGesture = { id: btn, pointerId: p.id };
        press(btn);
        hooks.onUiPress?.(btn, p.x);
        request();
        return;
      }
      // If a modal is open, swallow clicks outside buttons (zero input leak to 3D board!)
      if (atHome || ui.getModal()) return;

      // 2. Otherwise raycast 3D mahjong board!
      if (gesture) return;
      const h = hitBoard(p.x, p.y);
      if (!h) return;
      gesture = { id: h.id, x: p.x, y: p.y, pointerId: p.id };
      if (legalSet.has(h.id)) hooks.onTouchFocus?.(h.id, p.x);
      request();
    },
    move(p) {
      if (cut) return;
      if (uiGesture && p.id === uiGesture.pointerId) {
        const cur = buttonAt(p);
        press(cur === uiGesture.id ? uiGesture.id : null);
        request();
        return;
      }
      if (atHome) return;
      if (gesture && p.id === gesture.pointerId) {
        const dx = p.x - gesture.x;
        const dy = p.y - gesture.y;
        if (!gesture.moved && Math.hypot(dx, dy) > 16) {
          gesture.moved = true;
          if (gesture.id != null && dragStart(gesture.id)) {
            const node = nodes.get(gesture.id);
            gesture.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -node.base.y - tileSize.thickness - 0.28);
            aim(gesture.x, gesture.y);
            const anchor = ray.ray.intersectPlane(gesture.plane, new THREE.Vector3());
            if (anchor) {
              gesture.offset = node.base.clone().sub(anchor);
              gesture.offset.y += 0.3;
              gesture.node = node;
              node.held = node.base.clone();
            }
          }
        }
        if (!gesture.moved) return;
        if (gesture.node) {
          aim(p.x, p.y);
          if (ray.ray.intersectPlane(gesture.plane, scratch)) {
            gesture.node.held.copy(scratch).add(gesture.offset);
          }
          request();
        }
        return;
      }

      // Desktop hover feedback
      if (p.pointerType === 'mouse' && !gesture && !ui.getModal()) {
        const h = hitBoard(p.x, p.y);
        const nextId = h && legalSet.has(h.id) ? h.id : null;
        if (nextId != null && h) {
          const node = nodes.get(nextId);
          if (node) {
            hoverTiltX = clamp((h.point.x - node.base.x) / 0.5, -1, 1);
            hoverTiltZ = clamp((h.point.z - node.base.z) / 0.66, -1, 1);
          }
        }
        if (nextId !== hoveredId) {
          hoveredId = nextId;
          hooks.onHover?.(hoveredId, p.x);
          request();
        }
      }
    },
    up(p, cancelled) {
      if (cut) return;
      if (uiGesture && p.id === uiGesture.pointerId) {
        const fired = !cancelled && buttonAt(p) === uiGesture.id ? uiGesture.id : null;
        uiGesture = null;
        press(null);
        request();
        if (fired) hooks.onAction?.(fired, p.x);
        return;
      }
      if (!gesture || p.id !== gesture.pointerId) return;
      const last = gesture;
      gesture = null;
      hooks.onTouchFocus?.(null);
      request();
      if (last.node) {
        last.node.returning = { from: last.node.held.clone(), time: clock.fx.rtime };
        last.node.held = null;
        dragEnd(last.id);
        request();
      } else if (
        !cancelled &&
        !last.moved &&
        last.id != null &&
        (Math.hypot(p.x - last.x, p.y - last.y) < 12 || last.id === hitBoard(p.x, p.y)?.id)
      ) {
        onPick(last.id);
      }
    },
    leave() {
      if (hoveredId != null) {
        hoveredId = null;
        hooks.onHover?.(null);
        request();
      }
    },
    key(event) {
      if (cut || event.repeat) return;
      if (event.key==='Escape' && ['album','levels','settings'].includes(ui.getModal())) {
        hooks.onAction?.(ui.getModal()==='settings'?'set:cancel':ui.getModal()+':close');
        return;
      }
      if (ui.getModal()) return;
      if (atHome) {
        if (event.key==='Enter' || event.key===' ') {
          event.preventDefault();
          hooks.onInteract?.();
          hooks.onAction?.('home:play');
        }
        return;
      }
      if (!legal.length) return;
      if (event.key === 'Enter' && keyboard != null) {
        event.preventDefault();
        hooks.onInteract?.();
        onPick(keyboard);
      }
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        const index = legal.indexOf(keyboard);
        keyboard = legal[index < 0 ? 0 : (index + (event.key === 'ArrowLeft' ? -1 : 1) + legal.length) % legal.length];
        hooks.onKeyNav?.();
      }
    },
  });

  onAppVisibility(vis => {
    isVisible = vis;
    cached = false;
    if (vis) {
      lastNow = performance.now();
      request();
    }
  });

  return {
    frame,
    transition, setHome,
    isHome: () => atHome,
    refreshHome(level, sound, resume) { court.sync(level,sound,resume); request(); },
    turnTiles() { court.turn(); request(); },
    sync,
    screen,
    ui,
    vfx: flights.vfx,
    clock,
    boardImpact,
    retarget: flights.retarget,
    setTheme: table.setTheme,
    viewport: () => vp,
    setRack(tiles, litMask) {
      flights.setRack(tiles, !isReduced(), litMask);
      request();
    },
    setRackResonance(ids) {
      flights.setResonance(ids);
      request();
    },
    flightPoint: flights.point,
    fly(...args) {
      flights.launch(...args);
      request();
    },
    shuffle() {
      if (isReduced()) return;
      for (const node of nodes.values()) node.preShuffle = node.frame;
      shuffleStart = clock.fx.time;
      clock.shake(0.14);
      request();
    },
    clearFx() {
      flights.clear();
      boardVfx.clear();
      clock.clear();
      impacts.length = 0;
      cached = false;
      request();
    },
    request,
  };
}
