import { createOffscreenCanvas } from './platform.js';
import { ruyiPlaque } from './enamel-dialogs.js';

const brass = ['#fffdd7','#ffcf56','#ffe89b','#d68219','#90430a','#ffca49','#fff2a0'];
const ivory = ['#ffffff','#fffce6','#fff1c5','#ffe1a2','#ffefcb'];
const red = ['#ffc262','#ff6326','#f9350e','#dc1f07','#a61605','#ff6623'];

function fill(g, top, h, colors) {
  const grad = g.createLinearGradient(0, top, 0, top+h);
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
  return grad;
}
function pill(g,x,y,w,h,colors) {
  g.beginPath();
  const r=h/2;
  g.arc(x+w-r,y+r,r,-Math.PI*.5,Math.PI*.5);
  g.arc(x+r,y+r,r,Math.PI*.5,Math.PI*1.5);
  g.closePath();
  g.fillStyle=Array.isArray(colors)?fill(g,y,h,colors):colors;
  g.fill();
}

function type(g,label,x,y,size,colors,stroke,width=0) {
  g.save();
  g.font='900 '+size+'px EnamelRounded, "PingFang SC", "Microsoft YaHei", sans-serif';
  g.textBaseline='alphabetic';
  const bounds=g.measureText(label);
  g.translate(x-(bounds.actualBoundingBoxLeft!=null?(bounds.actualBoundingBoxRight-bounds.actualBoundingBoxLeft)*.5:bounds.width*.5),
    y+((bounds.actualBoundingBoxAscent??size*.8)-(bounds.actualBoundingBoxDescent??size*.12))*.5);
  g.lineJoin='round';
  if (stroke) {
    g.lineWidth=width;
    g.strokeStyle=stroke;
    g.strokeText(label,0,width*.68);
    g.strokeText(label,0,0);
  }
  g.fillStyle=Array.isArray(colors)?fill(g,-size*.87,size,colors):colors;
  g.fillText(label,0,0);
  g.restore();
}

function tablet(g,w,h,large) {
  g.save();
  const rim=large?5:3,base=large?9:5;
  g.shadowColor='#011d18ca';
  g.shadowBlur=large?18:12;
  g.shadowOffsetY=large?15:9;
  pill(g,-w/2,-h/2+base,w,h,'#562104');
  g.shadowColor='transparent';
  pill(g,-w/2,-h/2+base-1,w,h,['#ffefa8','#ffc640','#884009','#da8727','#7e3303']);
  pill(g,-w/2,-h/2,w,h,brass);
  pill(g,-w/2+rim+1,-h/2+rim+1,w-2*rim-2,h-2*rim-2,large?'#a62e09':'#b67119');
  const d=rim+(large?3:1.5);
  pill(g,-w/2+d,-h/2+d,w-2*d,h-2*d,large?red:ivory);
  g.clip();
  g.beginPath();
  g.ellipse(-w*.11,-h*.42,w*.64,h*.32,-.018,0,Math.PI*2);
  g.fillStyle=fill(g,-h*.5,h*.48,['#ffffff66','#ffffff0a']);
  g.fill();
  if (large) {
    for (const side of [-1,1]) {
      g.save();
      g.translate(side*(w/2-39),-1);
      g.scale(side,1);
      g.lineWidth=2;
      g.lineCap='round';
      for (let i=0;i<2;i++) {
        g.strokeStyle=i?'#fff39c':'#9d2306';
        g.beginPath();
        g.moveTo(-18,5);g.lineTo(0,5);
        g.bezierCurveTo(14,5,12,-8,5,-7);
        g.bezierCurveTo(11,-21,-10,-24,-10,-12);
        g.bezierCurveTo(-10,-5,-3,-6,-4,-10);
        g.moveTo(-4,11);g.lineTo(-19,11);
        g.arc(-20,15,4,-Math.PI*.5,-Math.PI*1.6,true);
        g.stroke();
        g.translate(0,-1.5);
      }
      g.restore();
    }
  }
  g.restore();
}

function miniTile(g,x,y,angle,ink) {
  g.save();g.translate(x,y);g.rotate(angle);
  for(const [offset,c] of [[4,'#012a24'],[2,'#049462'],[1,'#cb7910'],[0,'#fffdf3']]) {
    g.fillStyle=c;g.beginPath();
    g.roundRect(-7,-10+offset,14,19,3);g.fill();
  }
  g.strokeStyle=ink;g.lineWidth=2;
  g.beginPath();g.rect(-3,-4,6,6);g.moveTo(0,-7);g.lineTo(0,6);g.stroke();
  g.restore();
}

export function courtButton(id, level, sound, table, resume) {
  const play=id==='home:play', icon=id==='sound'||id==='settings';
  const w=icon?60:play?354:180,h=icon?60:play?136:76;
  const cv=createOffscreenCanvas(w*3,h*3),g=cv.getContext('2d');
  g.scale(3,3);g.translate(w/2,h/2);
  if (icon) {
    g.save();g.shadowColor='#133a2977';g.shadowBlur=12;g.shadowOffsetY=5;
    g.beginPath();g.arc(0,0,22,0,Math.PI*2);g.fillStyle='#e4ac46';g.fill();
    g.clip();
    g.drawImage(table,id==='sound'?636:740,36,86,88,-22,-22,44,45);
    if (!sound && id==='sound') {
      g.beginPath();g.moveTo(-12,12);g.lineTo(12,-13);g.lineCap='round';
      g.strokeStyle='#511e10';g.lineWidth=6;g.stroke();g.strokeStyle='#ff5139';g.lineWidth=3;g.stroke();
    }
    g.restore();
  } else if (play) {
    g.translate(0,4);
    tablet(g,324,83,true);
    type(g,resume ? '继续游戏' : '开始游戏',0,5,36,['#fff','#fff8cc','#ffda76'],'#991807',3.5);
    g.translate(0,-42);g.scale(.68,.68);
    ruyiPlaque(g);
    type(g,'第 '+level+' 关',0,-.5,26,ivory,'#003c31',1.6);
  } else {
    tablet(g,157,47,false);
    if (id==='home:levels') {
      g.save();g.translate(-49,0);
      for (const [x,y] of [[-7,-7],[6,-7],[-7,6],[6,6]]) {
        g.fillStyle='#763a05';g.beginPath();g.roundRect(x-5.5,y-4.5,11,11,3);g.fill();
        g.fillStyle=fill(g,y-6,11,(x>0&&y<0)?red:['#4dcca0','#008365','#02614e']);
        g.beginPath();g.roundRect(x-5.5,y-6,11,11,3);g.fill();
      }
      g.restore();
      type(g,'选择关卡',16,-1,20,'#064c40');
    } else {
      miniTile(g,-54,-1,-.28,'#03846d');
      miniTile(g,-45,0,.2,'#d5371d');
      type(g,'牌面图鉴',16,-1,20,'#064c40');
    }
  }
  return cv;
}
