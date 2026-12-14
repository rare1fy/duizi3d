import { ruyiPlaque } from './enamel-dialogs.js';
import { enamelNames } from './enamel-faces.js';
import { clamp, ease } from './jade-clock.js';

const groups = [
  ['万', 0, 9], ['条', 9, 18], ['筒', 18, 27], ['字', 27, 34], ['花', 34, 42],
];
const names = [
  ...['万', '条', '筒'].flatMap(suit => [...'一二三四五六七八九'].map(n => n + suit)),
  '东风', '南风', '西风', '北风', '红中', '发财', '白板',
  '梅', '兰', '竹', '菊', '红梅', '彩蝶', '金鱼', '荷花',
];
const gold = ['#fff9bf', '#ffcb5b', '#a25212', '#ffc25a', '#fff5a3', '#a35813'];
const jade = ['#29ad91', '#097564', '#025045', '#002c2a'];

function paint(g, y, h, colors) {
  const p = g.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => p.addColorStop(i / (colors.length - 1), color));
  return p;
}

function box(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = Array.isArray(fill) ? paint(g, y, h, fill) : fill;
  g.fill();
}

function label(g, value, x, y, size, color = '#fff5cc') {
  g.font = '900 ' + size + 'px EnamelRounded, "PingFang SC", "Microsoft YaHei", sans-serif';
  const m = g.measureText(value);
  const dx = ((m.actualBoundingBoxLeft || 0) - (m.actualBoundingBoxRight || m.width)) / 2;
  const dy = ((m.actualBoundingBoxAscent ?? size * .8) - (m.actualBoundingBoxDescent ?? 0)) / 2;
  g.fillStyle = '#001d19aa';
  g.fillText(value, x + dx, y + dy + 1.6);
  g.fillStyle = color;
  g.fillText(value, x + dx, y + dy);
}

// Use the same atlas cell and 3:4 ceramic face as the table. Atlas origins
// are GL bottom-left, but the source canvas has its origin at the top left.
function tile(g, art, index, x, y, w) {
  const cell = art(enamelNames[index]);
  const sheet = art.texture.image;
  const sw = Math.round(sheet.width * art.cell.x);
  const sh = Math.round(sheet.height * art.cell.y);
  g.save();
  g.translate(x, y);
  g.scale(w / 100, w / 100);
  box(g, -50, -51, 100, 131, 14, '#00191599');
  box(g, -50, -57, 100, 131, 14, ['#7fd8af', '#005a39', '#008858', '#002a20']);
  box(g, -50, -64, 100, 132, 14, gold);
  box(g, -50, -70, 100, 134, 14, ['#fff9ec', '#f7d487', '#d9974b']);
  box(g, -50, -75, 100, 133, 14, ['#fffef7', '#ffefce', '#fffef5']);
  box(g, -47, -72, 94, 126, 11, ['#fffdf5', '#fff6e6', '#e8d4b6']);
  g.drawImage(sheet, Math.round(cell.left * sheet.width), Math.round((1 - cell.bottom) * sheet.height) - sh,
    sw, sh, -45, -68, 90, 120);
  g.transform(1, 0, -.24, 1, -35, -66);
  for (const dx of [0, 8]) {
    box(g, dx, 0, 7, 6, 1, '#ffffffae');
    box(g, dx, 7, 7, 5, 1, '#ffffff55');
  }
  g.restore();
}

// Receding hills in a round garden window behind the enlarged piece.
function moonWindow(g, x, y) {
  g.save();
  g.translate(x, y);
  box(g, -101, -101, 202, 202, 101, gold);
  box(g, -99, -99, 198, 198, 99, '#013932');
  box(g, -95, -95, 190, 190, 95, ['#bde9b0', '#74d4b3', '#1c9880', '#023d3b']);
  g.clip();
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(-100, 98);
    for (let u = -100; u <= 100; u += 3) {
      const z = 9 + 23 * i - .45 * Math.abs(u) + 12 * Math.sin(u * .076 + i * 2) + 3 * Math.sin(u * .19);
      g.lineTo(u, z);
    }
    g.lineTo(100, 98);
    g.fillStyle = ['#299c8fab', '#08776aaf', '#005850c0'][i];
    g.fill();
  }
  for (let i = 0; i < 11; i++) {
    const d = i * 2.41, s = i % 4 === 0 ? 6 : 2.5;
    g.save();
    g.translate(84 * Math.cos(d), 74 * Math.sin(d));
    g.fillStyle = '#fffbc6';
    g.beginPath();
    for (let j = 0; j < 4; j++) {
      g.rotate(Math.PI / 2);
      g.lineTo(-s, 0);
      g.quadraticCurveTo(0, 0, 0, -s);
    }
    g.fill();
    g.restore();
  }
  g.restore();
}

export function paintAlbum(g, layout, state, hitZones, art) {
  const { W, H } = layout;
  const wide = H < 580 && W > H * 1.3;
  const w = wide ? 644 : 352, h = wide ? 352 : 558;
  const fit = Math.min((W - 22) / w, (H - 24) / h, 1.32);
  const scale = Math.min((W - 4) / w, (H - 4) / h, fit * ease.outBack(clamp(state.modalAnim, 0, 1)));
  const left = (W - w * scale) / 2, top = (H - h * scale) / 2;
  const selected = clamp(state.albumIndex ?? 9, 0, names.length - 1);
  const [, first, end] = groups.find(([, start, stop]) => selected >= start && selected < stop);
  function target(id, x, y, width, height) {
    hitZones.push({ id, x: left + (x - width / 2) * scale, y: top + (y - height / 2) * scale,
      w: width * scale, h: height * scale });
    return state.pressedId === id ? 2 : 0;
  }
  hitZones.push({ id: 'album:close', x: 0, y: 0, w: W, h: H });
  target('modal:noop', w / 2, h / 2, w, h);
  if (!scale) return;
  g.save();
  g.translate(left, top);
  g.scale(scale, scale);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.lineCap = g.lineJoin = 'round';
  box(g, 0, 33, w, h - 33, 23, '#693512');
  box(g, 0, 26, w, h - 32, 23, gold);
  box(g, 5, 31, w - 10, h - 42, 18, ['#117767', '#03413f', '#002525']);
  box(g, 9, 35, w - 18, h - 50, 15, '#f0da8566');
  box(g, 10, 36, w - 20, h - 52, 14, ['#07635a', '#063f38', '#022f2c']);
  g.save();
  g.clip();
  g.lineWidth = .8;
  g.strokeStyle = '#a4ebbf12';
  for (let row = 0; row < h / 14; row++) {
    g.beginPath();
    for (let col = -1; col < w / 36; col++) {
      const x = col * 36 + (row % 2) * 18, y = row * 14 + 40;
      for (let r = 6; r <= 18; r += 6) {
        g.moveTo(x - r, y);
        g.arc(x, y, r, Math.PI, 2 * Math.PI);
      }
    }
    g.stroke();
  }
  g.restore();
  g.save();
  g.translate(w / 2, 28);
  ruyiPlaque(g);
  label(g, '牌面图鉴', 0, 0, 24);
  g.restore();

  const hero = wide ? 163 : 176, center = wide ? 169 : 161;
  moonWindow(g, hero, center);
  const lag = 1 - ease.outBack(state.pageAnim ?? 1);
  const tilt = lag * (state.direction ?? 1);
  g.save();
  g.translate(hero + 25*tilt, center - 6*lag);
  g.rotate(.15*tilt);
  tile(g, art, selected, 0, 0, 111 - 18*lag);
  g.restore();
  box(g, hero - 57, center + 90, 114, 35, 17, gold);
  box(g, hero - 55, center + 92, 110, 31, 15, jade);
  label(g, names[selected], hero, center + 107, 19);
  function discButton(id, x, y, side) {
    y += target(id, x, y, 48, 48);
    box(g, x - 19, y - 16, 38, 38, 19, '#001914');
    box(g, x - 19, y - 19, 38, 38, 19, gold);
    box(g, x - 17, y - 17, 34, 34, 17, side ? jade : ['#ff7448', '#ca2913', '#81100d']);
    g.beginPath();
    if (side) {
      g.moveTo(x - 3 * side, y - 7);
      g.lineTo(x + 4 * side, y);
      g.lineTo(x - 3 * side, y + 7);
    } else {
      g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6);
      g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6);
    }
    g.lineWidth = 4;
    g.strokeStyle = '#fff7cd';
    g.stroke();
  }
  discButton('album:close', w - 32, 39, 0);
  for (const d of [-1, 1]) {
    discButton('album:' + ((selected + d + names.length) % names.length), hero + d * 122, center, d);
  }
  const shelf = wide ? 472 : 176, tabs = wide ? 88 : 313;
  for (const [i, [title, start]] of groups.entries()) {
    const x = shelf + (i - 2) * 59;
    const y = tabs + target('album:' + start, x, tabs, 58, 43);
    const active = first === start;
    box(g, x - 26, y - 17, 52, 35, 12, active ? gold : '#41977d');
    box(g, x - 24, y - 15, 48, 31, 10, active ? ['#fc763d', '#c52910', '#941d0d'] : jade);
    label(g, title, x, y, 18);
  }
  const count = end - first, cols = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    const num = first + i, row = Math.floor(i / cols);
    const x = shelf + (i % cols - ((row ? count - cols : cols) - 1) / 2) * 59;
    const y = tabs + 69 + row * 80;
    const press = target('album:' + num, x, y, 58, 78);
    if (num === selected) {
      box(g, x - 27, y - 38, 54, 76, 10, gold);
      box(g, x - 25, y - 36, 50, 72, 8, '#dd6211');
    }
    tile(g, art, num, x, y + press, 44);
  }
  label(g, (selected + 1) + ' / ' + names.length, shelf, tabs + 207, 15, '#f9df95');
  g.restore();
}
