import { clamp, ease } from './jade-clock.js';

// Coordinates are shared by the painting, the touch targets and the star effects.
const heights = { settings: 532, win: 455, lost: 262 };
export const victoryBeats = [.28, .51, .76];
export const scoreText = score => String(Math.round(score * 10) / 10);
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
  if (title) titlePlaque(g, title, width);
}

function sparkle(g, x, y, radius) {
  g.save();
  g.translate(x, y);
  g.scale(radius, radius);
  g.fillStyle = '#fffde5';
  g.beginPath();
  g.moveTo(1, 0);
  for (let i = 0; i < 4; i++) {
    g.quadraticCurveTo(.12, .12, 0, 1);
    g.rotate(Math.PI / 2);
  }
  g.fill();
  g.restore();
}

// Work in a 40-unit mould and bevel each facet around its own inner fold.
const points = Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * i / 5, radius = i % 2 ? 22 : 40;
  return [Math.sin(a) * radius, -Math.cos(a) * radius];
});

function gem(g, filled) {
  const layer = (dy, stroke, fill, edge) => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y + dy);
    g.closePath();
    g.lineWidth = stroke;
    g.strokeStyle = edge;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  g.lineJoin = 'round';
  if (!filled) {
    layer(2, 10, '#03382c', '#249680');
    layer(0, 8, gradient(g, -40, 80, ['#001d18', '#064136']), '#003329');
    return;
  }
  layer(6, 9, '#8e3204', '#762e05');
  layer(4, 8, '#ffb20c', gradient(g, -38, 68, ['#ffe180', '#ae4500', '#f59809']));
  layer(0, 9, '#ffbf20', gradient(g, -40, 75, ['#fffcd9', '#fff8b7', '#ffa217', '#ffec80']));
  layer(0, 4, gradient(g, -36, 65, ['#fff6a4', '#ffce26', '#f7870a']), '#e89810');
  const facets = ['#fff5a58f','#fff6ad85','#ed790793','#fff27757','#ef740388',
    '#fff5a339','#b939043b','#fff8c475','#fff8cb80','#fffbdcce'];
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    g.moveTo(-2, -3);
    g.lineTo(...points[i]);
    g.lineTo(...points[(i + 1) % 10]);
    g.fillStyle = facets[i];
    g.fill();
  }
  sparkle(g, -14, -14, 7);
}

function stampStar(g, d, i, x, y, radius) {
  const lead = clamp((d.elapsed - victoryBeats[i] + .118) / .118, 0, 1);
  const landed = i < d.stampedStars;
  const rebound = landed ? d.starAnims[i] : 0;
  const tilt = (i - 1) * .17;
  g.save();
  g.translate(x, y);
  g.scale(radius / 40, radius / 40);
  g.rotate(tilt);
  gem(g, false);
  if (i < d.stars && (landed || lead > 0)) {
    const t = landed ? 1 : lead;
    const spring = Math.cos(rebound * 9.4) * (1 - rebound) ** 3;
    g.globalAlpha *= Math.min(1, t * 1.8);
    g.translate(0, -(i === 1 ? 9 : 19) * (1 - t * t) + spring * 3);
    g.rotate((1 - t) * (i === 0 ? .45 : -.45));
    const size = 1 + (i === 1 ? .26 : .4) * (1 - t * t) - .11 * spring;
    g.scale(size, size);
    gem(g, true);
    const flash = clamp((d.elapsed - victoryBeats[i]) / .38, 0, 1);
    if (flash > 0 && flash < 1) {
      const shine = Math.sin(Math.PI * flash);
      sparkle(g, 21, -16, 15 * shine);
      sparkle(g, -24, 22, 7 * shine);
    }
  }
  g.restore();
}

function scoreCard(g, d, x, y, w) {
  g.save();
  const rise = ease.outCubic(clamp((d.elapsed - .18) / .24, 0, 1));
  g.globalAlpha *= rise;
  g.translate(x, y + (1 - rise) * 12);
  rect(g, 0, 4, w, 116, 16, '#001f19');
  rect(g, 0, 0, w, 116, 16, gold);
  rect(g, 2, 2, w - 4, 112, 14, ['#fff9da', '#ffe8aa', '#ecc57d']);
  rect(g, 4, 4, w - 8, 108, 12, ['#fffff1', '#fff2cc', '#ffdda0']);
  const center = w * .5;
  for (const sign of [-1, 1]) {
    rect(g, center + sign * 55 - 13, 18, 26, 1, .5, '#c48831');
    rect(g, center + sign * 72 - 2, 16.5, 4, 4, 2, '#bd8024');
  }
  text(g, '脑力积分', center, 19, 15, '#804717', 80);
  const settle = clamp((d.elapsed - .89) / .24, 0, 1);
  const size = 42 + 5 * Math.sin(settle * Math.PI);
  const points = scoreText(d.rollScore);
  text(g, points, center, 52, size, '#bc792a', w - 128);
  text(g, points, center, 50, size, gradient(g, 30, 37, ['#068977', '#004a3e']), w - 128);
  rect(g, 8, 78, w - 16, 30, 8, ['#b7681c22', '#fffef15e']);
  rect(g, center - .5, 83, 1, 20, .5, '#bc7f3e77');
  for (const [cx, label, value] of [
    [w * .25 + 3, '最高连击', '×' + d.maxCombo],
    [w * .75 - 3, '通关用时', (d.elapsedMs / 1000).toFixed(1) + 's'],
  ]) {
    text(g, label, cx - 29, 93, 13, '#85511a', 54);
    text(g, value, cx + 30, 93, 17, '#053f38', w * .25 - 12);
  }
  if (d.isRecord && d.elapsed > .95) {
    const t = clamp((d.elapsed - .95) / .115, 0, 1);
    const size = 1 + .3 * (1 - t * t);
    g.save();
    g.globalAlpha *= Math.min(1, t * 1.75);
    g.translate(w - 36, 38);
    g.rotate(-.18);
    g.scale(size, size);
    rect(g, -30, -12, 60, 27, 7, '#ac340d');
    rect(g, -28.5, -10.5, 57, 24, 5.5, '#ffeba9');
    rect(g, -27.2, -9.2, 54.4, 21.4, 4.2, red);
    text(g, '新纪录', 0, 1, 14, '#fffae0', 46);
    g.restore();
  }
  g.restore();
}

export function createDialogs(state, layout, hitZones) {
  // Use two columns in a short landscape viewport so the smaller labels and
  // controls remain readable. The same scale applies to both axes and touches.
  const wide = state.modal === 'settings' && layout.H < 540 && layout.W > layout.H * 1.4;
  const split = state.modal === 'win' && layout.H < 535 && layout.W > layout.H * 1.36;
  const width = wide ? 674 : split ? 594 : 352;
  const height = wide ? 344 : split ? 306 : heights[state.modal];
  const starX = split ? 153 : 176;
  const stars = [[starX - 85, 126, 34], [starX, 117, 42], [starX + 85, 126, 34]];
  // Fit against the final footprint so the panel can unfold without
  // rescaling the score, the title or the star impacts on short screens.
  const unfold = state.modal === 'win' && state.winData
    ? ease.inOutCubic(clamp((state.winData.elapsed - .84) / .29, 0, 1)) : 1;
  const folded = (1 - unfold) * (split ? 86 : 111);
  const panelHeight = height - folded;
  const fit = Math.min((layout.W - 22) / width, (layout.H - 28) / height, 1.24);
  const scale = Math.min(fit * ease.outBack(clamp(state.modalAnim, 0, 1)), (layout.W - 4) / width, (layout.H - 4) / height);
  const left = (layout.W - width * scale) / 2;
  const top = (layout.H - height * scale) / 2 + folded * .23 * scale;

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
    panel(g, width, panelHeight, title);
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
    for (const [key, label, x, w] of [
      ['sound', '声音', 25, 63], ['ambience', '环境音', 94, 91],
      ['voice', '报牌', 191, 67], ['haptics', '震动', 264, 63],
    ]) {
      const enabled = key === 'voice' ? d.voice !== false : d[key];
      const muted = (key === 'ambience' || key === 'voice') && enabled && !d.sound;
      const status = muted ? '暂停' : enabled ? '开' : '关';
      button(g, 'set:' + key, label + ' ' + status, x, wide ? 221 : 408, w, 37, enabled && !muted ? emerald : cream, 14);
    }
    if (!state.home) button(g, 'set:home', '主界面', width / 2 - 151, height - 72, 74, 45, cream, 15);
    button(g, 'set:cancel', state.home ? '返回' : '继续本局', width / 2 - (state.home ? 151 : 71), height - 72, state.home ? 124 : 98, 45, cream, 16);
    button(g, 'set:apply', '按设置开局', width / 2 + (state.home ? -19 : 33), height - 72, state.home ? 170 : 118, 45, red, 16);
    g.restore();
  }

  function paintWinModal(g) {
    const d = state.winData;
    start(g, null);
    // Rays stay inside the felt inset. All motion ends at the last glint.
    g.save();
    rect(g, 11, 38, width - 22, panelHeight - 56, 14, '#00000000');
    g.clip();
    g.translate(starX, 119);
    const t = Math.min(1, d.elapsed / 1.58);
    const light = g.createRadialGradient(0, 0, 4, 0, 0, 145);
    light.addColorStop(0, '#fff59573');
    light.addColorStop(.46, '#fff38c29');
    light.addColorStop(1, '#ffdc5b00');
    g.fillStyle = light;
    g.rotate(.34 * ease.outCubic(t));
    for (let i = 0; i < 22; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-9, -150);
      g.lineTo(10, -150);
      g.fill();
      g.rotate(Math.PI / 11);
    }
    g.restore();
    g.save();
    g.translate(width / 2, 32);
    g.scale(1.26, 1.26);
    ruyiPlaque(g);
    const title = d.title || '清盘大吉';
    text(g, title, 0, 2.5, 27, '#00271e', 130);
    text(g, title, 0, 0, 27, gradient(g, -13, 26, ['#fffef2', '#ffefc0', '#ffba31']), 130);
    g.restore();
    stars.forEach(([x, y, r], i) => stampStar(g, d, i, x, y, r));
    text(g, d.message || '', starX, split ? 182 : 177, 14, '#fff4cf', split ? 265 : 302);
    scoreCard(g, d, split ? 299 : 25, split ? 73 : 197, split ? 270 : 302);
    const drop = clamp((d.elapsed - 1.08) / .28, 0, 1);
    if (drop > 0) {
      // Use the same settling coordinates for the caps and the tap rectangles.
      const y = (split ? 221 : 330) - 16 * (1 - ease.outBack(drop));
      const x = split ? 25 : 41;
      g.save();
      g.globalAlpha *= Math.min(1, drop * 3);
      button(g, 'modal:next', '进入下一关', x, y, 270, 51, red, 22);
      const gleam = clamp((d.elapsed - 1.25) / .33, 0, 1);
      if (gleam > 0 && gleam < 1) {
        g.save();
        rect(g, x + 2, y + 2, 266, 44, 13, '#00000000');
        g.clip();
        const edge = x - 40 + gleam * 355;
        const beam = g.createLinearGradient(edge - 26, y, edge + 20, y + 16);
        beam.addColorStop(0, '#fff9dd00');
        beam.addColorStop(.57, '#fff9dd6b');
        beam.addColorStop(1, '#fff9dd00');
        g.fillStyle = beam;
        g.fillRect(x, y, 270, 51);
        g.restore();
      }
      const sy = split ? y : y + 59;
      button(g, 'modal:replay', '重玩本关', split ? 306 : 41, sy, 130, split ? 51 : 38, cream, 16);
      button(g, 'modal:home', '主界面', split ? 443 : 181, sy, split ? 126 : 130, split ? 51 : 38, cream, 16);
      g.restore();
    }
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
