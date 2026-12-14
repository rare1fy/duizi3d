import { ruyiPlaque } from './enamel-dialogs.js';
import { clamp, ease } from './jade-clock.js';

const gold = ['#fff7c0', '#ffbe49', '#b06714', '#ffda89', '#ffed9e', '#a25108'];
const ivory = ['#fffef1', '#fffbe8', '#ffedc8', '#f7d18d'];
const jade = ['#29b29b', '#06856c', '#025c4d', '#024438'];
const vermilion = ['#ff8d44', '#ff471f', '#d7240e', '#a61309'];

export function paintLevels(g, layout, state, hitZones) {
  const { page, number, records } = state.levels;
  const wide = layout.W > layout.H * 1.38 && layout.H < 560;
  const W = wide ? 644 : 352, H = wide ? 312 : 514;
  const columns = wide ? 10 : 4, rows = 20 / columns;
  const first = 1 + 20 * page;
  const fit = Math.min((layout.W - 22) / W, (layout.H - 28) / H, 1.24);
  const scale = Math.min(fit * ease.outBack(clamp(state.modalAnim, 0, 1)),
    (layout.W - 5) / W, (layout.H - 5) / H);
  if (scale <= 0) return;
  const left = (layout.W - W * scale) / 2, top = (layout.H - H * scale) / 2;
  function touch(id, x, y, w, h) {
    hitZones.push({ id, x: left + x * scale, y: top + y * scale, w: w * scale, h: h * scale });
    return state.pressedId === id;
  }
  touch('levels:close', -left/scale, -top/scale, layout.W/scale, layout.H/scale);
  touch('modal:noop', 0, 0, W, H);
  function box(x, y, w, h, radius, paint) {
    const r = Math.min(radius, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    if (Array.isArray(paint)) {
      const fill = g.createLinearGradient(0, y, 0, y + h);
      paint.forEach((color, i) => fill.addColorStop(i / (paint.length - 1), color));
      paint = fill;
    }
    g.fillStyle = paint;
    g.fill();
  }
  function label(value, x, y, size, color, maxWidth) {
    g.font = '900 ' + size + 'px EnamelRounded,"PingFang SC","Microsoft YaHei",sans-serif';
    const ink = g.measureText(value);
    const dy = ((ink.actualBoundingBoxAscent ?? size * .8) - (ink.actualBoundingBoxDescent ?? size * .15)) / 2;
    g.fillStyle = color;
    g.fillText(value, x, y + dy, maxWidth);
  }
  function knob(x, y, size, pressed, fill, sign) {
    const cy = y + (pressed ? 2 : 0);
    box(x - size / 2, y - size / 2 + 3, size, size, size, '#001c18');
    box(x - size / 2, cy - size / 2, size, size, size, gold);
    box(x - size / 2 + 2, cy - size / 2 + 2, size - 4, size - 4, size, fill);
    g.beginPath();
    if (sign) {
      g.moveTo(x - sign * 3, cy - 7);
      g.lineTo(x + sign * 4, cy);
      g.lineTo(x - sign * 3, cy + 7);
    } else {
      g.moveTo(x - 5, cy - 5); g.lineTo(x + 5, cy + 5);
      g.moveTo(x + 5, cy - 5); g.lineTo(x - 5, cy + 5);
    }
    g.strokeStyle = '#fff7df';
    g.lineWidth = 3.5;
    g.stroke();
  }

  g.save();
  g.translate(left, top);
  g.scale(scale, scale);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineCap = g.lineJoin = 'round';
  box(0, 22, W, H - 22, 25, '#45210a');
  box(0, 19, W, H - 25, 25, gold);
  box(6, 25, W - 12, H - 37, 20, '#593608');
  box(8, 27, W - 16, H - 41, 18, ['#078575', '#045445', '#01362f']);
  g.save();
  g.translate(W / 2, 28);
  ruyiPlaque(g);
  g.restore();
  label('选择关卡', W / 2, 30, 23, '#542604', 156);
  label('选择关卡', W / 2, 28, 23, '#fff3cf', 156);
  knob(W - 27, 35, 34, touch('levels:close', W - 49, 13, 44, 44), vermilion, 0);
  const center = W * .5;
  label('第 ' + first + ' – ' + (first + 19) + ' 关', center - 74, 78, 15, '#ffdc8d', 132);
  label('当前第 ' + number + ' 关', center + 74, 78, 15, '#fff6de', 130);
  box(center - .5, 70, 1, 16, 0, '#fed37f80');
  const cellW = (W - 44) / columns, cellH = (H - 180) / rows;
  box(18, 95, W - 36, H - 169, 16, '#002c28');
  for (let i = 0; i < 20; i++) {
    const n = first + i, selected = n === number;
    const x = 22 + cellW * (i % columns), y = 100 + cellH * Math.floor(i / columns);
    const pressed = touch('levels:go:' + n, x, y, cellW, cellH);
    const cap = y + (pressed ? 7 : 3);
    const w = cellW - 8, h = cellH - 13;
    const col = (i % columns) / (columns - 1);
    const delay = (state.direction < 0 ? 1-col : col) * .35;
    const lift = 1 - ease.outBack(clamp(((state.pageAnim ?? 1) - delay) / .65,0,1));
    g.save();
    g.translate(0, -6*lift);
    g.globalAlpha *= 1 - .72*Math.max(0, lift);
    box(x + 4, y + 10, w, h, 10, '#001a16');
    box(x + 4, y + 8, w, h, 10, selected ? '#761807' : jade);
    box(x + 4, cap, w, h, 10, gold);
    box(x + 5.7, cap + 1.7, w - 3.4, h - 3.4, 8.3, selected ? vermilion : ivory);
    box(x + 12, cap + 3.5, w - 16, 1.7, 1, '#ffffffa0');
    const cx = x + cellW / 2, cy = cap + h / 2;
    const size = n === 100 ? 19 : wide ? 23 : 25;
    label(String(n), cx, cy + 1.7, size, selected ? '#8d2508' : '#ffffff', w - 10);
    label(String(n), cx, cy, size, selected ? '#fffce2' : '#02594c', w - 10);
    if (records?.[n]) {
      const bx = x + cellW - 10, by = cap + h - 5;
      box(bx - 9, by - 9, 18, 18, 9, gold);
      box(bx - 7.6, by - 7.6, 15.2, 15.2, 8, jade);
      g.beginPath();
      g.moveTo(bx - 3.6, by); g.lineTo(bx - .8, by + 3); g.lineTo(bx + 4, by - 3);
      g.strokeStyle = '#fff7b3';
      g.lineWidth = 2.2;
      g.stroke();
    }
    g.restore();
  }
  const y = H - 46;
  for (const sign of [-1, 1]) {
    const x = center + sign * 119, next = page + sign;
    const locked = next < 0 || next >= 5;
    g.save();
    if (locked) g.globalAlpha *= .35;
    const down = !locked && touch('levels:page:' + next, x - 22, y - 22, 44, 44);
    knob(x, y, 38, down, jade, sign);
    g.restore();
  }
  for (let i = 0; i < 5; i++) {
    const x = center + (i - 2) * 38;
    const down = touch('levels:page:' + i, x - 19, y - 21, 38, 42);
    const cy = y + (down ? 2 : 0);
    if (page === i) box(x - 16, cy - 16, 32, 32, 12, gold);
    label(String(i + 1), x, cy, 16, page === i ? '#623509' : '#ffebac', 24);
  }
  g.restore();
}
