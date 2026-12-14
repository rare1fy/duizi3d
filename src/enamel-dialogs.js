import { clamp, ease } from './jade-clock.js';

// Coordinates are shared by the painting, the touch targets and the star effects.
const heights = { settings: 532, win: 348, lost: 262 };
const stars = [[113, 99, 25], [176, 93, 29], [239, 99, 25]];
const gold = ['#fff9c2', '#ffce63', '#aa580e', '#ffd978', '#ffefae', '#bb610f'];
const cream = ['#fffef3', '#fff7e5', '#ffedcb', '#eac089'];
const emerald = ['#29b099', '#098574', '#036557', '#014338'];
const red = ['#ff7045', '#f33214', '#ce1308', '#800909'];
const font = '"EnamelRounded","PingFang SC","Microsoft YaHei",sans-serif';

function gradient(g, y, h, colors) {
  const paint = g.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

function rect(g, x, y, w, h, radius, paint) {
  const r = Math.min(radius, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = Array.isArray(paint) ? gradient(g, y, h, paint) : paint;
  g.fill();
}

function text(g, label, x, y, size, color, maxWidth, depth = 0) {
  // Use the painted glyphs, including mixed CJK and Latin fallback runs. Canvas
  // 'middle' centers the font box, and fillText(maxWidth) can squeeze the glyphs.
  g.save();
  g.font = `800 ${size}px ${font}`;
  const m = g.measureText(label);
  const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const fit = Math.min(1, maxWidth / (inkW || m.width || 1), size / (inkH || size));
  g.translate(x, y - depth / 2);
  g.scale(fit, fit);
  const dx = inkW > 0 ? (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 : 0;
  const dy = inkH > 0 ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : 0;
  if (depth) {
    g.fillStyle = '#862404';
    g.fillText(label, dx, dy + depth);
    g.fillStyle = '#c97617';
    g.fillText(label, dx, dy + depth * 0.55);
  }
  g.fillStyle = color;
  g.fillText(label, dx, dy);
  g.restore();
}

function windowGlint(g, x, y) {
  g.save();
  g.translate(x, y);
  g.transform(1, -0.06, -0.24, 1, 0, 0);
  for (const dx of [0, 7]) {
    rect(g, dx, 0, 6, 5, 1, '#fffde293');
    rect(g, dx, 6, 6, 4, 1, '#fffde24c');
  }
  g.restore();
}

function ruyiOutline(g) {
  g.beginPath();
  g.moveTo(-75, -22);
  for (const d of [1, -1]) {
    g.lineTo(d * 75, -d * 22);
    g.bezierCurveTo(d * 88, -d * 22, d * 83, -d * 14, d * 94, -d * 14);
    g.bezierCurveTo(d * 113, -d * 14, d * 113, d * 14, d * 94, d * 14);
    g.bezierCurveTo(d * 83, d * 14, d * 88, d * 22, d * 75, d * 22);
  }
  g.closePath();
}

export function ruyiPlaque(g) {
  g.save();
  ruyiOutline(g);
  g.lineJoin = 'round';
  g.save();
  g.shadowColor = '#001914e6';
  g.shadowBlur = 6;
  g.shadowOffsetY = 5;
  g.lineWidth = 5.5;
  g.strokeStyle = '#734311';
  g.stroke();
  g.restore();
  g.save();
  g.translate(0, 2.3);
  ruyiOutline(g);
  g.lineWidth = 5.5;
  g.strokeStyle = gradient(g, -24, 48, ['#fff7a3','#da7511','#672604','#e8a039','#af5709']);
  g.stroke();
  g.restore();
  ruyiOutline(g);
  g.lineWidth = 5.3;
  g.strokeStyle = gradient(g, -24, 48, ['#fffad2','#feb740','#aa4d0b','#fee794','#ffc63a','#ffffbc']);
  g.stroke();
  g.lineWidth = 2.6;
  g.strokeStyle = gradient(g,-22,44,['#fdc14f','#fffabb','#ffa53a','#a45a09','#ffba29']);
  g.stroke();
  g.fillStyle = gradient(g, -22, 44, ['#61d9ac', '#057566', '#005347', '#003d33', '#002d27', '#087956']);
  g.fill();
  g.save();
  g.clip();
  g.beginPath();
  g.moveTo(-109, -17);
  g.lineTo(-109,-3);
  g.quadraticCurveTo(-58,-15,81,-5);
  g.lineTo(109,-5);
  g.lineTo(109,-24);
  g.lineTo(-109,-24);
  g.fillStyle = gradient(g,-22,18,['#b4ffbe66','#80ffd31c']);
  g.fill();
  g.restore();
  g.save();
  g.scale(0.958, 0.84);
  ruyiOutline(g);
  g.lineWidth = 1;
  g.strokeStyle = '#ffdf8777';
  g.stroke();
  g.restore();
  g.lineCap = 'round';
  g.lineWidth = 1.7;
  g.strokeStyle = gradient(g, -7, 14, ['#ffe698', '#ffcc5e', '#f6a73b']);
  for (const direction of [-1, 1]) {
    g.save();
    g.scale(direction, 1);
    g.beginPath();
    g.moveTo(93, 0);
    g.bezierCurveTo(94, -4, 89, -6, 84, -4);
    g.bezierCurveTo(80, -13, 69, -9, 71, -2);
    g.bezierCurveTo(74, 4, 81, -2, 76, -4);
    g.moveTo(86, 1);
    g.bezierCurveTo(80, 9, 71, 2, 65, 8);
    g.stroke();
    g.restore();
  }
  g.restore();
}

function titlePlaque(g, title, width) {
  g.save();
  g.translate(width / 2, 28);
  ruyiPlaque(g);
  text(g, title, 0, 2, 24, '#002721', 116);
  text(g, title, 0, 0, 24, gradient(g, -12, 24, ['#fffcd9', '#ffefb7', '#fbd176']), 116);
  g.restore();
}

function panel(g, width, h, title) {
  g.save();
  g.shadowColor = 'rgba(0, 14, 10, .72)';
  g.shadowOffsetY = 12;
  g.shadowBlur = 22;
  rect(g, 0, 33, width, h - 34, 24, ['#d09146', '#71340e']);
  g.restore();
  rect(g, 0, 27, width, h - 34, 24, gold);
  rect(g, 2, 29, width - 4, h - 38, 22, ['#ffe7b7', '#dfa064', '#ffdda8', '#c68442', '#ffe0a7']);
  // Turned metal corner caps and a dark lip where the felt meets the rail.
  g.save();
  g.clip();
  for (const x of [0, width - 25]) {
    for (const y of [29, h - 34]) rect(g, x, y, 25, 25, 1, gold);
  }
  g.restore();
  rect(g, 9, 36, width - 18, h - 52, 16, ['#9a541d', '#ffe197']);
  const felt = g.createRadialGradient(width * 0.25, 64, 5, width / 2, h * 0.38, Math.max(h * 0.68, width * 0.62));
  felt.addColorStop(0, '#177668');
  felt.addColorStop(0.57, '#064e43');
  felt.addColorStop(1, '#032f2a');
  rect(g, 11, 38, width - 22, h - 56, 14, felt);
  g.save();
  g.clip();
  g.lineWidth = 5;
  g.shadowColor = '#00241f';
  g.shadowOffsetY = 4;
  g.shadowBlur = 10;
  g.strokeStyle = '#00221977';
  g.stroke();
  g.restore();
  for (const x of [11, width - 11]) {
    for (const y of [38, h - 18]) {
      rect(g, x - 4, y - 4, 8, 8, 4, '#753c0a');
      rect(g, x - 3.5, y - 4, 7, 7, 4, gold);
      rect(g, x - 2.5, y - 1, 5, 1, 1, '#8a420a');
    }
  }
  titlePlaque(g, title, width);
}

function star(g, x, y, r, filled, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.53 : r;
    g.lineTo(Math.sin(a) * radius, -Math.cos(a) * radius);
  }
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = filled ? '#a65008' : '#2b7468';
  g.stroke();
  g.lineWidth = 2.5;
  g.strokeStyle = filled ? '#fff1a1' : '#033930';
  g.stroke();
  g.fillStyle = filled ? gradient(g, -r, r * 2, ['#fffbe1', '#ffdf40', '#ff8b00']) : '#052d27';
  g.fill();
  if (filled) {
    g.fillStyle = '#fffcdd';
    g.beginPath();
    g.moveTo(0, -r + 2);
    g.lineTo(0, 0);
    g.lineTo(-r * 0.29, -r * 0.38);
    g.fill();
  }
  g.restore();
}

export function createDialogs(state, layout, hitZones) {
  // Use two columns in a short landscape viewport so the smaller labels and
  // controls remain readable. The same scale applies to both axes and touches.
  const wide = state.modal === 'settings' && layout.H < 540 && layout.W > layout.H * 1.4;
  const width = wide ? 674 : 352;
  const height = wide ? 344 : heights[state.modal];
  const fit = Math.min((layout.W - 22) / width, (layout.H - 28) / height, 1.24);
  const scale = Math.min(fit * ease.outBack(clamp(state.modalAnim, 0, 1)), (layout.W - 4) / width, (layout.H - 4) / height);
  const left = (layout.W - width * scale) / 2;
  const top = (layout.H - height * scale) / 2;

  function touch(id, x, y, w, h) {
    hitZones.push({ id, x: left + scale * x, y: top + scale * y, w: w * scale, h: h * scale });
  }

  function start(g, title) {
    if (state.modal === 'settings') {
      hitZones.push({ id: 'set:cancel', x: 0, y: 0, w: layout.W, h: layout.H });
      touch('modal:noop', 0, 0, width, height);
    }
    g.save();
    g.translate(left, top);
    g.scale(scale, scale);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    panel(g, width, height, title);
  }

  function button(g, id, label, x, y, w, h, paint = cream, size = 15) {
    touch(id, x - 2, y - 2, w + 4, h + 4);
    const pressed = state.pressedId === id;
    const r = Math.min(15, h / 3);
    const bottom = paint === cream ? '#ae610e' : paint === red ? '#81150a' : '#012621';
    const faceY = pressed ? y + 2.5 : y;
    rect(g, x, y + 2, w, h, r, '#01241f');
    rect(g, x, y + 1, w, h - 1, r, bottom);
    rect(g, x, faceY, w, h - 3, r, gold);
    rect(g, x + 1.6, faceY + 1.6, w - 3.2, h - 6.2, r - 1.6, paint);
    rect(g, x + 6, faceY + 3, w - 12, 1.5, 1, paint === cream ? '#ffffff' : '#ffffff70');
    if (paint === red) windowGlint(g, x + 12, faceY + 7);
    text(g, label, x + w / 2, faceY + (h - 3) / 2, size, paint === cream ? '#06483e' : '#fff3cc', w - 12, paint === red ? 2 : 0);
  }

  function paintSettingsModal(g) {
    const d = state.settingsDraft;
    start(g, '3D消麻将');
    const secondColumn = wide ? 322 : 0;
    const heading = (label, y, column = 0) => {
      text(g, label, column + 54, y, 14, '#ffebac', 63);
      rect(g, column + 93, y - 0.5, 234, 1, 1, '#f6d79a55');
    };
    text(g, '选择关卡', 54, 77, 14, '#ffebac', 63);
    button(g, 'set:lv5', '体验第 5 关', 228, 63, 99, 31, d.number === 5 ? emerald : cream, 13);
    const steps = [[-10, 25], [-1, 77], [1, 229], [10, 281]];
    for (const [delta, x] of steps) {
      const label = delta > 0 ? '+' + delta : String(delta);
      button(g, 'set:lv' + label, label, x, 102, 46, 38);
    }
    rect(g, 129, 102, 94, 35, 10, ['#012821', '#0d5448']);
    text(g, '第 ' + d.number + ' 关', 176, 119.5, 17, '#fff6d2', 82);

    function choices(items, y, prefix, chosen, columns, column = 0) {
      const gap = 6;
      const itemWidth = (302 + gap) / columns - gap;
      for (const [i, item] of items.entries()) {
        const x = column + 25 + (i % columns) * (itemWidth + gap);
        const rowY = y + Math.floor(i / columns) * 43;
        button(g, prefix + item.id, item.displayName, x, rowY, itemWidth, 37,
          item.id === chosen ? emerald : cream, item.displayName.length > 3 ? 13 : 15);
      }
    }
    heading('牌面系列', 160);
    choices(d.skins, 175, 'set:skin:', d.skin, d.skins.length);
    heading('桌布主题', wide ? 77 : 232, secondColumn);
    choices(d.backgrounds.slice(0, 4), wide ? 102 : 247, 'set:bg:', d.background, 4, secondColumn);
    choices(d.backgrounds.slice(4), wide ? 145 : 290, 'set:bg:', d.background, 3, secondColumn);
    heading('选择牌谱', wide ? 202 : 347, secondColumn);
    const variants = ['a', 'b', 'c', 'd'].map(id => ({ id, displayName: id.toUpperCase() }));
    choices(variants, wide ? 221 : 362, 'set:var:', d.variant, 4, secondColumn);
    for (const [key, label, x, w] of [['sound', '声音', 25, 88], ['ambience', '环境音', 119, 114], ['haptics', '震动', 239, 88]]) {
      const muted = key === 'ambience' && d.ambience && !d.sound;
      const status = muted ? '暂停' : d[key] ? '开' : '关';
      button(g, 'set:' + key, label + '  ' + status, x, wide ? 221 : 408, w, 37, d[key] && !muted ? emerald : cream);
    }
    if (!state.home) button(g, 'set:home', '主界面', width / 2 - 151, height - 72, 74, 45, cream, 15);
    button(g, 'set:cancel', state.home ? '返回' : '继续本局', width / 2 - (state.home ? 151 : 71), height - 72, state.home ? 124 : 98, 45, cream, 16);
    button(g, 'set:apply', '按设置开局', width / 2 + (state.home ? -19 : 33), height - 72, state.home ? 170 : 118, 45, red, 16);
    g.restore();
  }

  function paintWinModal(g) {
    const d = state.winData;
    start(g, d.title || '清盘大吉');
    stars.forEach(([x, y, r], i) => {
      const filled = i < d.stars && i < d.stampedStars;
      star(g, x, y, r, filled, filled ? ease.outBack(d.starAnims[i]) : 1);
    });
    if (d.isRecord) {
      rect(g, 270, 77, 58, 23, 10, ['#fffbb9', '#ffca44', '#ffad17']);
      text(g, '新纪录', 299, 88.5, 13, '#703802', 46);
    }
    text(g, d.message || '', 176, 139, 14, '#fff2cd', 302);
    rect(g, 25, 159, 302, 66, 12, ['#012b24', '#0e6050']);
    const stats = [
      ['脑力积分', String(Math.round(d.rollScore))],
      ['最高连击', '×' + d.maxCombo],
      ['通关用时', (d.elapsedMs / 1000).toFixed(1) + 's'],
    ];
    stats.forEach(([name, value], i) => {
      const x = 76 + i * 100;
      if (i) rect(g, x - 50, 174, 1, 36, 1, '#ffe8ab66');
      text(g, name, x, 178, 13, '#f4ce85', 85);
      text(g, value, x, 205, 22, '#fff5ce', 90);
    });
    button(g, 'modal:next', '进入下一关', 51, 238, 250, 45, red, 19);
    button(g, 'modal:replay', '重玩本关', 51, 289, 121, 34, cream, 15);
    button(g, 'modal:home', '主界面', 180, 289, 121, 34, cream, 15);
    g.restore();
  }

  function paintLostModal(g) {
    start(g, '玉槽已满');
    text(g, '四格都满了，还没凑成对子', 176, 88, 19, '#fff6d7', 300);
    text(g, '把槽里的牌送回桌面，就能继续玩。', 176, 117, 15, '#f9dba0', 300);
    button(g, 'modal:revive', '腾空续局', 51, 144, 250, 47, red, 19);
    button(g, 'modal:replay', '重开本关', 51, 199, 121, 36, cream, 15);
    button(g, 'modal:home', '主界面', 180, 199, 121, 36, cream, 15);
    g.restore();
  }

  return {
    paintSettingsModal, paintWinModal, paintLostModal,
    starCoords: () => stars.map(([x, y]) => [left + x * scale, top + y * scale]),
  };
}
