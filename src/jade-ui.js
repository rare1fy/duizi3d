import { createDialogs, ruyiPlaque, victoryBeats, reviveGleamEnd, scoreText } from './enamel-dialogs.js';
import { paintAlbum } from './jade-album.js';
import { paintLevels } from './jade-levels.js';
import { tableLayout } from './enamel-table.js';
import * as THREE from 'three';
import { createOffscreenCanvas } from './platform.js';
import { clamp, damp } from './jade-clock.js';

function roundRect(g, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}


function raised(g, text, x, y, size, width, depth = .065) {
  g.save();
  const type = 'px EnamelRounded,"PingFang SC","Microsoft YaHei",sans-serif';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.font = '900 ' + size + type;
  let ink = g.measureText(text);
  if (ink.width > width) {
    size *= width / ink.width;
    g.font = '900 ' + size + type;
    ink = g.measureText(text);
  }
  const d = depth * size;
  const left = ink.actualBoundingBoxLeft || 0;
  x -= ((ink.actualBoundingBoxRight || ink.width) - left) * .5;
  y += ((ink.actualBoundingBoxAscent ?? size * .8) - (ink.actualBoundingBoxDescent ?? size * .15) - d) * .5;
  const pixelScale = g.getTransform?.().a || 1;
  g.shadowBlur = size * pixelScale * .13;
  g.shadowColor = '#170d02df';
  g.shadowOffsetY = d * 1.15 * pixelScale;
  g.fillStyle = '#53200a';
  g.fillText(text,x,y+d);
  g.shadowColor = 'transparent';
  if (depth > .07) {
    g.fillStyle = '#ce780f';
    g.fillText(text,x,y+d*.63);
  }
  const glaze = g.createLinearGradient(0,y-size*.42,0,y+size*.46);
  glaze.addColorStop(0,'#fffef4');
  glaze.addColorStop(.47,'#fff7dc');
  glaze.addColorStop(1,depth > .07 ? '#ffdda1' : '#ffe9b9');
  g.fillStyle = glaze;
  g.fillText(text,x,y);
  g.restore();
}

function paintCounters(g, layout, state) {
  const {scorePlaque,progress} = layout;
  function anchor(r) {
    g.save();
    g.translate(r.x,r.y);
    g.scale(r.scale,r.scale);
    g.translate(-r.ax,-r.ay);
  }
  anchor(scorePlaque);
  if (state.scorePop) {
    g.save();
    roundRect(g,31,49,223,66,33);
    g.clip();
    const gleam = g.createRadialGradient(185,80,3,185,80,95);
    gleam.addColorStop(0,'#fff2a87f'); gleam.addColorStop(1,'#ff992000');
    g.fillStyle = gleam;
    g.globalAlpha = state.scorePop;
    g.fill();
    g.restore();
  }
  const points = scoreText(state.displayScore);
  const scoreWidth = Math.min(107, 24 * points.length);
  raised(g,'脑力',142-(scoreWidth+17)/2,80,31,66);
  raised(g,points,142+(64+17)/2,80,38*(1+state.scorePop*.12),scoreWidth+3);
  if (state.award) {
    const t = state.award.t;
    const k = 1 - (1-Math.min(1,t/.19))**3;
    g.globalAlpha = clamp((.62-t)/.17,0,1);
    raised(g,'+'+scoreText(state.award.points),122,161-k*19,34+6*Math.sin(k*Math.PI),146,.09);
  }
  g.restore();
  anchor(progress);
  raised(g,state.remainingTiles + '/' + state.totalTiles,426,131,32,215);
  const fraction = clamp(state.remainingTiles / Math.max(1,state.totalTiles), 0, 1);
  if (fraction > 0) {
    const w = Math.max(15,fraction * 393);
    const fill = g.createLinearGradient(0,157,0,178);
    fill.addColorStop(0,'#f4ffbc'); fill.addColorStop(.18,'#b9f35d');
    fill.addColorStop(.45,'#84cf20'); fill.addColorStop(.86,'#63af0c');
    fill.addColorStop(1,'#3e7b04');
    roundRect(g,230,158,w,20,11);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = '#ddff86cc';
    g.lineWidth = 1.25;
    g.stroke();
    if (state.progressFlash) {
      g.fillStyle = 'rgba(255,248,181,'+state.progressFlash*.54+')';
      g.fill();
    }
  }
  g.restore();
}

function paintControls(g, layout, state, hits, art) {
  const {sx,toolButtons,soundBtn} = layout;
  function anchor(r) {
    g.save();
    g.translate(r.x,r.y);
    g.scale(r.scale,r.scale);
    g.translate(-r.ax,-r.ay);
  }
  anchor(soundBtn);
  if (!state.soundOn) {
    g.lineCap='round';
    g.beginPath(); g.moveTo(653,103); g.lineTo(703,52);
    g.lineWidth=13; g.strokeStyle='#332b1b'; g.stroke();
    g.lineWidth=8; g.strokeStyle='#ff5035'; g.stroke();
  }
  g.restore();

  for (const [id,b] of Object.entries({sound:layout.soundBtn, settings:layout.settingsBtn, ...toolButtons})) {
    const tool = !!b.label;
    const sy = b.scale;
    const cx = b.x+b.w*.5;
    const pressed = state.pressedId===id;
    if (tool) {
      // Move just the ivory cap. Its gold shoe stays fixed on the felt.
      const rebound = state.released?.id === id ? state.released.t / .24 : 1;
      const press = pressed ? 1 : Math.exp(-4.2 * rebound) * Math.cos(rebound * 10.9) * (1 - rebound);
      if (press && art) {
        const x = b.ax;
        const w = b.w * (1 - .022 * press);
        const offset = 10 * sy * press;
        g.save();
        roundRect(g,b.x,b.y,b.w,b.h-sy*13,b.w*.23);
        g.fillStyle = '#90500f';
        g.fill();
        roundRect(g,cx-w*.5,b.y+offset,w,b.h-sy*13,b.w*.23);
        g.clip();
        g.drawImage(art,x,1619,179,143,cx-w*.5,b.y+offset,w,b.h-sy*13);
        g.restore();
      }
      raised(g,b.label,cx,b.y+b.h+sy*(32+press*3),38*sy,b.w*.86);
    }
    if (!state.modal) {
      const extraX = id === 'sound' || id === 'settings' ? 3 : 7;
      hits.push({id,x:b.x-extraX,y:b.y-4,w:b.w+extraX*2,h:b.h+8+(tool?sy*57:0)});
    }
    if (pressed || (id==='undo' && !state.undoEnabled) || (state.stashCount===3 && id==='hint')) {
      g.save();
      roundRect(g,b.x,b.y,b.w,b.h,b.w*(tool ? .225 : .5));
      g.fillStyle = pressed ? 'rgba(71,32,2,.15)' : id==='undo' ? '#09291e29' : '#ffba3316';
      g.fill();
      if (pressed || id==='hint') {
        g.strokeStyle='#fff1a1'; g.lineWidth=2; g.shadowColor='#ffb82e'; g.shadowBlur=13; g.stroke();
      }
      g.restore();
    }
  }
  if (state.stashCount===3 && !state.modal) {
    const r = layout.slots[3];
    g.save();
    roundRect(g,r.left,r.top,r.boxW,r.boxH,20*sx);
    g.shadowColor='#ff7a28'; g.shadowBlur=14; g.strokeStyle='#ff793e'; g.lineWidth=3; g.stroke();
    g.restore();
  }
}

function makeHudTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

export function createJadeUI(overlayScene, art) {
  let frontCv = createOffscreenCanvas(512, 512);
  let frontTex = makeHudTex(frontCv);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const frontMat = new THREE.MeshBasicMaterial({ map: frontTex, transparent: true, depthTest: false, depthWrite: false });
  const frontMesh = new THREE.Mesh(quadGeo, frontMat);
  frontMesh.renderOrder = 27;
  frontMesh.frustumCulled = false;
  overlayScene.add(frontMesh);
  // Score and progress change on most impact frames. Keep them on a
  // small independent surface, behind the popup and the travelling plaque.
  const counters = new THREE.Mesh(quadGeo, new THREE.MeshBasicMaterial({
    transparent: true, depthTest: false, depthWrite: false,
  }));
  counters.frustumCulled = false;
  counters.renderOrder = 26;
  overlayScene.add(counters);
  let counterDirty = true, counterX = 0, counterY = 0;
  const modalScene = new THREE.Scene();
  const modalCamera = new THREE.OrthographicCamera(-.5,.5,.5,-.5,0,10);
  modalCamera.position.z = 1;
  modalScene.add(new THREE.Mesh(quadGeo, frontMat));

  let vp = { width: 390, height: 844, dpr: 2, safeTop: 12, safeBottom: 10, capsule: null };
  let layout = {};
  let frontDirty = true;

  const state = {
    level: 1,
    totalTiles: 2,
    remainingTiles: 2,
    targetScore: 0,
    displayScore: 0,
    scorePop: 0,
    progressFlash: 0,
    stashCount: 0,
    undoEnabled: false,
    soundOn: true,
    hapticsOn: true,
    intro: null,
    toast: null,
    modal: null,
    modalAnim: 0,
    dismiss: null,
    pageAnim: 1,
    direction: 1,
    winData: null,
    lostElapsed: 0,
    settingsDraft: null,
    pressedId: null,
  };

  let hitZones = [];
  let scoreDue = null;

  function computeLayout(nextVp) {
    vp = nextVp;
    const { width:W, height:H } = vp;
    layout = tableLayout(vp);
    const a = layout.scorePlaque, b = layout.progress;
    counterX = Math.floor(Math.min(a.x,b.x) - 5);
    counterY = Math.floor(Math.min(a.y, b.y - 50*b.scale) - 5);
    const width = Math.ceil(Math.max(a.x+a.w,b.x+b.w) + 5 - counterX);
    const height = Math.ceil(Math.max(a.y+a.h+74*a.scale,b.y+b.h) + 5 - counterY);
    const cv = createOffscreenCanvas(width*vp.dpr, height*vp.dpr);
    counters.material.map?.dispose();
    counters.material.map = makeHudTex(cv);
    counters.material.needsUpdate = true;
    counters.position.set(counterX + width/2, H - counterY - height/2, 158);
    counters.scale.set(width, height, 1);
    counterDirty = true;

    // WebGL2 texStorage2D resize-safe: recreate CanvasTexture when dimensions change!
    const cw = Math.max(1, Math.round(W * vp.dpr));
    const ch = Math.max(1, Math.round(H * vp.dpr));
    if (frontCv.width !== cw || frontCv.height !== ch) {
      frontCv = createOffscreenCanvas(cw, ch);
      const oldTex = frontTex;
      frontTex = makeHudTex(frontCv);
      frontMat.map = frontTex;
      frontMat.needsUpdate = true;
      oldTex.dispose();
    }
    frontMesh.position.set(W * 0.5, H * 0.5, 160);
    frontMesh.scale.set(W, H, 1);
    frontDirty = true;
  }

  function drawToast(g,x,y,w,h) {
    roundRect(g,x,y,w,h,h/2);
    const gr = g.createLinearGradient(x,y,x,y+h);
    gr.addColorStop(0,'#246d58');
    gr.addColorStop(1,'#02332d');
    g.fillStyle=gr;
    g.fill();
    g.lineWidth=1.5;
    g.strokeStyle='#eac275';
    g.stroke();
  }

  function paintFront() {
    frontDirty = false;
    hitZones = [];
    const g = frontCv.getContext('2d');
    const dpr = vp.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, layout.W, layout.H);

    if (!state.home) paintControls(g,layout,state,hitZones,art);
    // The travelling plaque becomes the HUD itself. Its lettering always
    // uses a uniform scale even when the frame settles into a wider slot.
    if (!state.home) {
      const p=state.arrival ? clamp((state.arrival-.42)/.36,0,1) : 1;
      const u=p*p*(3-2*p);
      const dst=layout.levelPlaque;
      const start=Math.min(layout.field.width/302,layout.H/464)*(1-u);
      const end=dst.scale*u;
      g.save();
      g.translate(layout.W*.5*(1-u)+(dst.x+dst.w*.5)*u,layout.H*.47*(1-u)+(dst.y+dst.h*.5)*u);
      g.save();
      g.scale(start+1.42*end,start+1.72*end);
      ruyiPlaque(g);
      g.restore();
      const size=start*32+end*45;
      g.scale(size/45,size/45);
      raised(g,'第'+state.level+'关',0,0,45,173,.085);
      g.restore();
    }
    if (state.intro && !state.arrival && !state.modal && !state.home) {
      const k = clamp(state.intro.t / state.intro.dur, 0, 1);
      g.save();
      g.globalAlpha = Math.min(1,k * 8,(1-k) * 4);
      const field = layout.field;
      raised(g,state.intro.sub,layout.W*.5,field.top+field.height*.14,Math.min(18,field.width*.047),field.width*.92);
      g.restore();
    }

    if (state.toast && !state.modal && !state.home) {
      const k = clamp(state.toast.t / state.toast.dur, 0, 1);
      const alpha = k < 0.12 ? k / 0.12 : k > 0.78 ? (1 - k) / 0.22 : 1;
      g.save();
      g.globalAlpha = alpha;
      g.font = '700 13px EnamelRounded, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = Math.min(layout.W - 44, g.measureText(state.toast.text).width + 32);
      const th = 32;
      const tx = (layout.W - tw) * 0.5;
      const ty = layout.toolsY - th - 10;
      drawToast(g, tx, ty, tw, th);
      g.fillStyle = '#fff1cf';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(state.toast.text, layout.W * 0.5, ty + th * 0.5,tw-18);
      g.restore();
    }

    if (state.modal) {
      const exit = (state.dismiss?.t ?? 0) ** 2;
      const dimAlpha = clamp(state.modalAnim, 0, 1) * 0.74 * (1-exit);
      g.fillStyle = `rgba(6, 20, 14, ${dimAlpha})`;
      g.fillRect(0, 0, layout.W, layout.H);

      g.save();
      if (exit) {
        g.globalAlpha = 1-exit;
        g.translate(layout.W*.05*exit, layout.H*.066*exit);
        g.scale(1-.1*exit, 1-.1*exit);
      }
      if (state.modal === 'album') paintAlbum(g,layout,state,hitZones,state.art);
      else if (state.modal === 'levels') paintLevels(g,layout,state,hitZones);
      else {
        const dialogs=createDialogs(state,layout,hitZones);
        if (state.modal === 'win' && state.winData) dialogs.paintWinModal(g);
        else if (state.modal === 'lost') dialogs.paintLostModal(g);
        else if (state.modal === 'settings' && state.settingsDraft) dialogs.paintSettingsModal(g);
      }
      g.restore();
    }

    frontTex.needsUpdate = true;
  }

  function update(rdt, onStarStamp, reduced) {
    let active = false;
    if (state.dismiss) {
      state.dismiss.t += rdt / .145;
      if (reduced || state.dismiss.t >= 1) {
        const { done } = state.dismiss;
        closeModal();
        done?.();
      }
      frontDirty = active = true;
    }
    if (state.arrival) {
      state.arrival += rdt;
      if (state.arrival >= .79 || reduced) state.arrival=0;
      frontDirty = active = true;
    }
    if (state.released) {
      state.released.t += rdt;
      if (reduced || state.released.t >= .24) state.released = null;
      frontDirty = true;
      active = true;
    }
    if (state.award) {
      state.award.t += rdt;
      if (state.award.t>=.62 || reduced) state.award = null;
      counterDirty = active = true;
    }
    if (state.displayScore !== state.targetScore) {
      state.displayScore = reduced ? state.targetScore : damp(state.displayScore, state.targetScore, 15, rdt);
      if (Math.abs(state.displayScore - state.targetScore) <= .05) state.displayScore = state.targetScore;
      counterDirty = true;
      active = true;
    }
    if (state.scorePop > 0.005) {
      state.scorePop = Math.max(0, state.scorePop - rdt * 4.2);
      counterDirty = true;
      active = true;
    }
    if (state.progressFlash > 0.005) {
      state.progressFlash = Math.max(0, state.progressFlash - rdt * 3.5);
      counterDirty = true;
      active = true;
    }

    if (state.intro && !state.arrival && !state.home && !state.modal) {
      state.intro.t += rdt;
      if (state.intro.t >= state.intro.dur) state.intro = null;
      frontDirty = true;
      active = true;
    }

    if (state.toast) {
      state.toast.t += rdt;
      if (state.toast.t >= state.toast.dur) state.toast = null;
      frontDirty = true;
      active = true;
    }

    if (state.modal) {
      if (state.pageAnim < 1) {
        state.pageAnim = reduced ? 1 : Math.min(1, state.pageAnim + rdt / .24);
        frontDirty = active = true;
      }
      if (state.modalAnim < 1 && !state.dismiss) {
        state.modalAnim = reduced ? 1 : Math.min(1, state.modalAnim + rdt * 3.8);
        frontDirty = true;
        active = true;
      }
      if (state.modal === 'lost' && state.lostElapsed < reviveGleamEnd) {
        state.lostElapsed = reduced ? reviveGleamEnd : Math.min(reviveGleamEnd, state.lostElapsed + rdt);
        frontDirty = active = true;
      }
      if (state.modal === 'win' && state.winData) {
        const d = state.winData;
        if (d.elapsed < 1.6) {
          const previous = d.elapsed;
          d.elapsed = reduced ? 1.6 : Math.min(1.6, d.elapsed + rdt);
          const stamps = reduced ? 0 : Math.min(d.stars, victoryBeats.length);
          for (let i = 0; i < stamps; i++) {
            if (previous >= victoryBeats[i] || d.elapsed < victoryBeats[i]) continue;
            const [x,y] = createDialogs(state,layout,hitZones).starCoords()[i];
            onStarStamp?.(x,y,i);
          }
          frontDirty = active = true;
        }
      }
    }

    if (counterDirty && !state.home) {
      const map = counters.material.map;
      const g = map.image.getContext('2d');
      g.setTransform(1,0,0,1,0,0);
      g.clearRect(0,0,map.image.width,map.image.height);
      g.setTransform(vp.dpr,0,0,vp.dpr,-counterX*vp.dpr,-counterY*vp.dpr);
      paintCounters(g,layout,state);
      map.needsUpdate = true;
      counterDirty = false;
    }
    if (frontDirty) paintFront();
    return active;
  }

  function hitTest(x, y) {
    if (state.dismiss) return null;
    for (let i = hitZones.length - 1; i >= 0; i--) {
      const z = hitZones[i];
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.id;
    }
    return null;
  }

  function setPressed(id) {
    if (state.pressedId !== id) {
      state.released = !id && layout.toolButtons?.[state.pressedId] ? { id: state.pressedId, t: 0 } : null;
      state.pressedId = id;
      frontDirty = true;
    }
  }

  function syncGame({ level, totalTiles, remainingTiles, score, stashCount, undoEnabled, soundOn, hapticsOn }) {
    if (level != null && state.level !== level) { state.level = level; frontDirty = true; }
    if (totalTiles != null && state.totalTiles !== totalTiles) { state.totalTiles = totalTiles; counterDirty = true; }
    if (remainingTiles != null && state.remainingTiles !== remainingTiles) { state.remainingTiles = remainingTiles; counterDirty = true; }
    if (score != null && score !== scoreDue && state.targetScore !== score) {
      state.targetScore = score;
      if (score === 0) state.displayScore = 0;
      counterDirty = true;
    }
    if (stashCount !== state.stashCount) { state.stashCount = stashCount; frontDirty = true; }
    if (undoEnabled != null && state.undoEnabled !== undoEnabled) { state.undoEnabled = undoEnabled; frontDirty = true; }
    if (soundOn != null && state.soundOn !== soundOn) { state.soundOn = soundOn; frontDirty = true; }
    if (hapticsOn != null && state.hapticsOn !== hapticsOn) { state.hapticsOn = hapticsOn; frontDirty = true; }
  }

  // Show the earned points on contact even if another pair is already
  // airborne. The final mote landing gives the digits their second accent.
  function holdScore(score) { scoreDue = score; }
  function creditScore(score, points) {
    if (scoreDue === score) scoreDue = null;
    if (points > 0) state.award = {t:0,points};
    state.targetScore = Math.max(score, state.targetScore);
    state.progressFlash = 1;
    state.scorePop = .45;
    counterDirty = true;
  }
  function pulseScore() { state.scorePop = 1; counterDirty = true; }
  function showIntro(sub) { state.intro = sub ? { sub, t: 0, dur: 2.4 } : null; frontDirty = true; }
  function showToast(text, dur = 1.8) { if (!text && !state.toast) return; state.toast = text ? { text, t: 0, dur } : null; frontDirty = true; }
  function openWin(data) { state.modal = 'win'; state.modalAnim = 0; state.winData = { ...data, elapsed: 0 }; frontDirty = true; }
  function openLost() { state.modal = 'lost'; state.modalAnim = 0; state.lostElapsed = 0; frontDirty = true; }
  function openSettings(draft) { state.modal = 'settings'; state.modalAnim = 0; state.settingsDraft = { ...draft }; frontDirty = true; }
  function updateSettingsDraft(patch) { if (!state.settingsDraft) return; Object.assign(state.settingsDraft, patch); frontDirty = true; }
  function closeModal() {
    state.modal = state.winData = state.settingsDraft = state.dismiss = null;
    state.pageAnim = 1;
    hitZones = [];
    frontDirty = true;
  }
  function dismissModal(done) {
    if (state.modal && !state.dismiss) state.dismiss = { t: 0, done };
  }

  return {
    computeLayout,
    setHome(value) { state.home=value; state.arrival=0; state.pressedId=null; frontDirty=true; hitZones=[]; },
    arrival() { state.arrival=.001; frontDirty=true; },
    drawHomeModal(renderer) { if(state.modal) renderer.render(modalScene,modalCamera); },
    album(sheet,index) {
      if (state.modal!=='album') state.modalAnim=0;
      else if (state.albumIndex!==index) {
        const step=index-state.albumIndex;
        state.direction=Math.sign(step)*(Math.abs(step)===41 ? -1 : 1);
        state.pageAnim=0;
      }
      state.art=sheet; state.modal='album'; state.albumIndex=index; frontDirty=true;
    },
    levels(data) {
      if (state.modal!=='levels') state.modalAnim=0;
      else if (state.levels.page!==data.page) {
        state.direction=Math.sign(data.page-state.levels.page);
        state.pageAnim=0;
      }
      state.modal='levels'; state.levels=data; frontDirty=true;
    },
    update,
    hitTest,
    setPressed,
    syncGame,
    holdScore,
    creditScore,
    pulseScore,
    showIntro,
    dismissIntro() {
      if (state.intro) state.intro.t = Math.max(state.intro.t, state.intro.dur * .94);
    },
    resetFeedback() {
      scoreDue = null;
      state.targetScore = state.displayScore = state.progressFlash = state.scorePop = 0;
      state.award = null;
      counterDirty = true;
      state.pressedId = state.released = null;
      frontDirty = true;
    },
    showToast,
    openWin,
    openLost,
    openSettings,
    updateSettingsDraft,
    closeModal,
    dismissModal,
    getLayout: () => layout,
    getModal: () => state.modal,
    getSettingsDraft: () => state.dismiss ? null : state.settingsDraft,
    slotRect: i => layout.slots?.[i] || null,
    allSlots: () => layout.slots || [],
    scoreTarget: () => layout.scorePlaque
      ? { x: layout.scorePlaque.x + layout.scorePlaque.w * .68, y: layout.scorePlaque.y + layout.scorePlaque.h * 0.5 }
      : { x: 160, y: 36 },
  };
}
