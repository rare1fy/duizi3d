import { ruyiPlaque } from './enamel-dialogs.js';
import * as THREE from 'three';
import { createOffscreenCanvas, loadImage } from './platform.js';
import { projectedTileRatio } from './jade-model.js';

// Artwork has three independent bands. The well centres and hit regions use the
// same coordinate transform as their frames, including on shorter phones.
const WIDTH = 852, HEADER = 434, FOOT = 1606, HEIGHT = 1846;
const PANEL = FOOT - HEADER;
export function tableLayout(vp) {
  const { width: W, height: H } = vp;
  const top = vp.capsule?.bottom ?? Math.max(0, vp.safeTop - H * .015);
  const bottom = Math.max(0, vp.safeBottom - H * .012);
  const room = H - top - bottom;
  // The centre board, the header and each tool keep their native aspect.
  // Landscape moves the controls to the sides instead of squeezing them.
  const wide = W >= room * 1.24;
  const sx = Math.min(W / WIDTH, room / (wide ? 1425 : HEIGHT));
  const sy = sx;
  const stageW = WIDTH * sx;
  const dx = (W - stageW) * .5;
  const origin = top + (room - (wide ? 1414 : HEIGHT) * sx) * .5;
  const headerY = origin - (wide ? 192*sx : 0);
  const boardY = headerY + HEADER * sx;
  const boardH = PANEL * sx;
  const footY = boardY + boardH;
  const row = (x,y,w,h) => ({
    x: dx + x * sx, w: w * sx, h: h * sx, y: headerY + y * sx,
    scale: sx, ax:x, ay:y, aw:w, ah:h,
  });
  const side = Math.min(dx*.5,room*.209);
  const hs = Math.min((dx - 14)/415, room/1090);
  const ts = Math.min((dx - 16)/200, room/1250);
  function place(rect,cx,cy,scale) {
    if (!wide) return rect;
    return { ...rect, x:cx-rect.aw*scale*.5,y:top+cy*room-rect.ah*scale*.5,
             scale, w:rect.aw*scale,h:rect.ah*scale };
  }
  const left = dx - side, right = W - left;
  const levelPlaque = place(row(271,18,310,84),left,.30,hs);
  const scorePlaque = place(row(29,48,226,70),left,.544,hs*1.12);
  const progress = place(row(225,153,403,30),left,.424,hs*.824);
  const soundBtn = place(row(635,36,86,88),left-hs*65,.694,hs*1.15);
  const settingsBtn = place(row(739,36,86,88),left+hs*65,.694,hs*1.15);
  const tileRatio = projectedTileRatio();
  const slots = [187,350,508,667].map(cx => {
    const slot = row(cx - 69, 228, 138, 157);
    const width = Math.min(slot.w * .89, slot.h * .95 / tileRatio);
    return {left:slot.x, top:slot.y, boxW:slot.w, boxH:slot.h,
      x:slot.x + slot.w/2, y:slot.y + slot.h*.52, width, height:width * tileRatio};
  });
  const toolButtons = {
    shuffle: { ...place(row(95,1619,179,155),right,.259,ts), label: '洗牌' },
    hint: { ...place(row(334,1619,179,155),right,.48,ts), label: '提示' },
    undo: { ...place(row(571,1619,179,155),right,.701,ts), label: '撤回' },
  };
  return {
    W,H,top:headerY,sx,sy,boardY,boardH,footY,stageX:dx,stageW,stageRight:dx+stageW,wide,
    scorePlaque,levelPlaque,soundBtn,settingsBtn,progress,
    rack:row(67,213,717,205),slots,toolButtons,toolsY:footY, toolsH:H-footY,
    field: { left: dx + 31*sx, top: boardY + boardH*.01, width:stageW - 62*sx, height:boardH*.975 },
  };
}

function paintTable(canvas, art, cloth, layout) {
  const {W,H,top,stageW,stageX,boardY,boardH,footY,sy} = layout;
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  c.imageSmoothingQuality = 'high';
  if (stageX < .5 && top < .5 && H-footY-sy*(HEIGHT-FOOT) < .5) {
    // At phone size the original contact shadows fit the whole screen.
    const band = (a,b,y,h) => c.drawImage(art,0,a,WIDTH,b-a,stageX,y,stageW,h+.5);
    band(0,HEADER,top,boardY-top);
    // Reserve the centre of the HUD for the shared jade level plaque.
    c.save();
    c.translate(stageX,top);
    c.scale(layout.sx,sy);
    const felt = createOffscreenCanvas(365,151);
    const f = felt.getContext('2d');
    f.drawImage(art,245,1340,365,151,0,0,365,151);
    f.fillStyle = '#00191455';
    f.fillRect(0,0,365,151);
    f.globalCompositeOperation = 'destination-in';
    const fade = f.createLinearGradient(0,0,365,0);
    fade.addColorStop(0,'#0000'); fade.addColorStop(.055,'#000');
    fade.addColorStop(.9,'#000'); fade.addColorStop(1,'#0000');
    f.fillStyle = fade;
    f.fillRect(0,0,365,151);
    const hem = f.createLinearGradient(0,124,0,151);
    hem.addColorStop(0,'#000'); hem.addColorStop(1,'#0000');
    f.fillStyle = hem;
    f.fillRect(0,0,365,151);
    c.drawImage(felt,255,0);
    c.restore();
    band(HEADER,FOOT,boardY,boardH);
    band(FOOT,HEIGHT,footY,(HEIGHT-FOOT)*sy);
  } else {
    // At larger widths isolate each piece of hardware so that the cloth
    // spans the entire window, without a stretched edge of the mobile art.
    const dpr = canvas.width / W;
    c.drawImage(art, 75,530,698,940,0,0,W,H);
    const vignette = c.createRadialGradient(W*.5,H*.4,0,W*.5,H*.44,Math.max(W,H)*.63);
    vignette.addColorStop(0,'#04332705');
    vignette.addColorStop(.64,'#001a17a2');
    vignette.addColorStop(1,'#001211e8');
    c.fillStyle=vignette;
    c.fillRect(0,0,W,H);
    const ray = c.createLinearGradient(stageX - stageW*.64,H*.26,stageX + stageW*.24,0);
    for (const [u,alpha] of [[0,0],[.44,.02],[.51,.12],[.57,.04],[.67,.015],[.75,.22],[.82,.25],[.93,.03],[1,0]])
      ray.addColorStop(u,'rgba(255,231,140,'+alpha+')');
    c.fillStyle=ray;
    c.fillRect(0,0,W,H);
    function hardware(y,scaleY,origin,outline,depth=13) {
      c.save();
      c.translate(stageX,y-origin*scaleY);
      c.scale(layout.sx,scaleY);
      c.beginPath();
      outline();
      c.save();
      c.fillStyle='#030e0c';
      c.shadowColor='#000b09f0';
      c.shadowBlur=depth*layout.sx*dpr*1.3;
      c.shadowOffsetY=depth*layout.sx*dpr;
      c.shadowOffsetX=depth*layout.sx*dpr*.3;
      c.fill();
      c.restore();
      c.clip();
      c.drawImage(art,0,0,WIDTH,HEIGHT);
      c.restore();
    }
    // Use exactly the same rectangle for the art, live lettering and hit test.
    for (const r of [layout.soundBtn,layout.settingsBtn,layout.scorePlaque,
                     layout.progress,...Object.values(layout.toolButtons)]) {
      c.save();
      c.beginPath();
      c.roundRect(r.x,r.y,r.w,r.h,r.label ? r.w*.226 : r.h*.5);
      c.shadowColor = '#000b09e0';
      c.shadowBlur = r.scale * dpr * 14;
      c.shadowOffsetY = r.scale * dpr * (r.label ? 13 : 9);
      c.fillStyle='#002921';
      c.fill();
      c.shadowColor = 'transparent';
      c.clip();
      c.drawImage(art,r.ax,r.ay,r.aw,r.ah,r.x,r.y,r.w,r.h);
      c.restore();
    }
    hardware(top,sy,0,()=>{
      c.moveTo(126,213); c.lineTo(717,213);
      c.quadraticCurveTo(768,213,773,257); c.lineTo(784,367);
      c.quadraticCurveTo(786,415,736,418); c.lineTo(115,418);
      c.quadraticCurveTo(60,414,67,361); c.lineTo(75,254);
      c.quadraticCurveTo(81,215,126,213); c.closePath();
    },18);
    hardware(boardY,boardH/PANEL,HEADER,()=>{
      c.moveTo(72,440); c.lineTo(780,440);
      c.quadraticCurveTo(830,440,834,489); c.lineTo(852,1510);
      c.quadraticCurveTo(854,1590,790,1592);
      c.lineTo(61,1592); c.quadraticCurveTo(-3,1590,0,1511);
      c.lineTo(18,490); c.quadraticCurveTo(22,441,72,440); c.closePath();
    },24);
  }
  c.save();
  const pl = layout.levelPlaque;
  c.translate(pl.x + pl.w/2,pl.y + pl.h/2);
  c.scale(pl.scale * 1.42,pl.scale * 1.72);
  ruyiPlaque(c);
  c.restore();
  if (cloth) {
    c.save();
    c.translate(stageX,boardY);
    c.scale(stageW/WIDTH,boardH/PANEL);
    c.beginPath();
    c.moveTo(84,29); c.lineTo(766,29);
    c.quadraticCurveTo(808,29,809,73);
    c.lineTo(829,1060); c.quadraticCurveTo(830,1117,784,1117);
    c.lineTo(67,1117); c.quadraticCurveTo(23,1117,24,1066);
    c.lineTo(43,73); c.quadraticCurveTo(44,29,84,29);
    c.closePath();
    c.clip();
    c.globalAlpha = .82;
    c.drawImage(cloth,22,28,810,1091);
    c.strokeStyle = '#081812b0';
    c.shadowColor = '#081812';
    c.shadowBlur = 12;
    c.lineWidth = 8;
    c.stroke();
    c.restore();
  }
}

export function tableSurface(scene, art, request) {
  const cloths = new Map();
  let layout, chosen = '', cloth = null;
  const refresh = () => {
    if (!layout) return;
    paintTable(scene.background.image, art, cloth, layout);
    scene.background.needsUpdate = true;
    request();
  };
  return {
    resize(next, dpr) {
      layout = next;
      const canvas = createOffscreenCanvas(next.W*dpr, next.H*dpr);
      scene.background?.dispose();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      scene.background = tex;
      refresh();
    },
    async setTheme(name) {
      if (chosen === name) return;
      chosen = name;
      if (/^background-[2-7]$/.test(name) && !cloths.has(name)) {
        try { cloths.set(name,await loadImage('./data/' + name + '.jpg')); }
        catch (error) { console.warn('桌布未加载', error); }
      }
      if (chosen !== name) return;
      cloth = cloths.get(name);
      refresh();
    },
  };
}
