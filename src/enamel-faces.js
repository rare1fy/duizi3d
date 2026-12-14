// Decals use 144 × 192 design units and are baked into the shared Three.js atlas.
// ID order: numerals, bamboo, circles, winds, dragons, flowers, pictures, back.
export const enamelNames = [
  ...Array.from({ length: 42 }, (_, i) => 'vita-tile-face-enamel-' + (i + 1)),
  'vita-tile-back-enamel-1',
];

const blue = ['#74bcff', '#114eea', '#0024ab', '#000746'];
const green = ['#9ffff0', '#00b770', '#008944', '#002d22'];
const red = ['#ffbc8d', '#ff1806', '#dc0000', '#6a0003'];
const black = ['#645447', '#28211e', '#1a110f', '#070404'];

function ramp(g, x, y, dx, dy, stops) {
  const gradient = g.createLinearGradient(x, y, x + dx, y + dy);
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  return gradient;
}

// A dark undercut, reflective gold lip and a narrow catchlight give the wire
// a legible edge even on the smallest nine-dot and nine-bamboo faces.
function inlay(g, x, y, w, h, fill, rim = 2) {
  const gold = ramp(g, x, y, w * 0.52, h * 0.7,
    ['#994100', '#fff9a9', '#ffba16', '#853100', '#fff198', '#bc5600', '#ffe960']);
  g.lineJoin = 'round';
  g.strokeStyle = '#622300a6';
  g.lineWidth = 2 * rim + 2.5;
  g.stroke();
  g.strokeStyle = '#421400';
  g.lineWidth = 2 * rim + 1.6;
  g.stroke();
  g.strokeStyle = gold;
  g.lineWidth = 2 * rim;
  g.stroke();
  g.strokeStyle = '#3f1400';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

function disc(g, x, y, r, palette) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  const color = g.createRadialGradient(x - r * 0.32, y - r * 0.37, 0, x, y, r);
  palette.forEach((stop, i) => color.addColorStop(i / (palette.length - 1), stop));
  inlay(g, x - r, y - r, 2 * r, 2 * r, color, Math.max(1.8, r * 0.15));
  g.beginPath();
  g.ellipse(x - r * 0.45, y - r * 0.54, r * 0.25, r * 0.11, -0.64, 0, Math.PI * 2);
  g.fillStyle = '#fffef4';
  g.fill();
}

function pip(g, x, y, r, color, center) {
  disc(g, x, y, r, color);
  g.beginPath();
  g.arc(x, y, r * 0.57, 0, 2 * Math.PI);
  g.strokeStyle = '#fff1ac';
  g.lineWidth = Math.max(2.7, r * 0.17);
  g.stroke();
  disc(g, x, y, r * 0.43, center);
}

function circles(g, n) {
  const teal = ['#9cffff', '#00d6d8', '#0097ac', '#006885'];
  const rows = n === 8 ? 4 : n >= 6 ? 3 : 2;
  const columns = n === 2 ? 1 : n === 9 ? 3 : 2;
  const radius = [0, 0, 33, 25, 24, 24, 22, 18, 18, 16.5][n];
  const dy = [0, 0, 90, 0, 77, 108, 59, 0, 46, 51][n];
  if (n === 3 || n === 7) {
    for (let i = 0; i < 3; i++) {
      const offset = i - 1;
      pip(g, 72 + offset * (n === 3 ? 34 : 41), n === 3 ? 96 + offset * 56 : 46 + offset * 21,
        radius, blue, i === 1 ? red : green);
    }
    if (n === 3) return;
  }
  for (let row = 0; row < (n === 7 ? 2 : rows); row++) {
    for (let col = 0; col < columns; col++) {
      const x = 72 + (col - (columns - 1) / 2) * (columns === 3 ? 44 : n === 8 ? 51 : 64);
      const y = n === 7 ? 111 + row * 47 : 96 + (row - (rows - 1) / 2) * dy;
      const outer = n === 9 ? [red, blue, green][row] : n === 6 && row === 0 ? red : blue;
      const center = n === 8 ? teal : n === 4 && row === col ? red : outer === green ? blue : green;
      pip(g, x, y, radius, outer, center);
    }
  }
  if (n === 5) pip(g, 72, 96, radius, red, red);
}

function bamboo(g, x, y, w, h, palette) {
  g.save();
  g.translate(x - w / 2, y - h / 2);
  g.beginPath();
  for (let side = 0; side < 2; side++) {
    if (!side) g.moveTo(0, 0);
    g.lineTo(w, 0);
    g.bezierCurveTo(w * 1.13, h * 0.09, w * 0.73, h * 0.08, w * 0.76, h * 0.2);
    g.lineTo(w * 0.76, h * 0.4);
    g.bezierCurveTo(w * 0.78, h * 0.47, w * 1.05, h * 0.46, w * 0.99, h * 0.5);
    g.bezierCurveTo(w * 1.05, h * 0.54, w * 0.78, h * 0.53, w * 0.76, h * 0.6);
    g.lineTo(w * 0.76, h * 0.8);
    g.bezierCurveTo(w * 0.73, h * 0.92, w * 1.13, h * 0.91, w, h);
    g.translate(w, h);
    g.rotate(Math.PI);
  }
  g.closePath();
  inlay(g, 0, 0, w, h, ramp(g, w * 0.15, 0, w * 0.69, 0,
    [palette[3], palette[1], palette[2], palette[3]]), Math.max(1.85, w * 0.106));
  g.fillStyle = '#fffee5dd';
  g.fillRect(w * 0.35, h * 0.18, w * 0.07, h * 0.15);
  g.fillRect(w * 0.35, h * 0.6, w * 0.07, h * 0.1);
  g.restore();
}

function sticks(g, n) {
  const rows = [[], [], [2], [1, 2], [2, 2], [2, 1, 2], [3, 3], [1, 3, 3], [2, 2, 2, 2], [3, 3, 3]][n];
  const h = [0, 0, 110, 76, 76, 66, 74, 48, 36, 48][n];
  const w = Math.min(29, h * 0.35);
  for (const [j, count] of rows.entries()) {
    for (let i = 0; i < count; i++) {
      const swing = n === 8 ? (j % 2 === 0 ? 1 : -1) * (i === 0 ? 1 : -1) * 0.52 : 0;
      const x = 72 + (i - (count - 1) / 2) * (count === 2 ? (n === 5 ? 91 : 67) : 44);
      const y = 96 + (j - (rows.length - 1) / 2) * (n === 5 ? 52 : 174 / rows.length);
      const color = count === 1 || (n === 9 && i === 1) ? red : green;
      g.save();
      g.translate(x, y);
      g.rotate(swing);
      bamboo(g, 0, 0, w, h, color);
      g.restore();
    }
  }
}

function glyph(g, text, palette, floral) {
  g.save();
  g.font = '126px KaiTi, STKaiti, "Kaiti SC", "Songti SC", SimSun, EnamelRounded, serif';
  const m = g.measureText(text);
  const width = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) || m.width;
  const height = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 125;
  const sx = 120 / width, sy = Math.min(149 / height, sx * 1.2);
  g.translate(72, 96);
  g.scale(sx, sy);
  const x = (m.actualBoundingBoxLeft || 0) - width / 2;
  const y = (m.actualBoundingBoxAscent || 110) - height / 2;
  const weight = palette === blue ? 2 : 0;
  const draw = (color, line, dx, dy) => {
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = (line + weight) / sx;
    if (line + weight > 0) g.strokeText(text, x + dx, y + dy);
    g.fillText(text, x + dx, y + dy);
  };
  g.lineJoin = 'round';
  draw('#63270095', 7.6, 0.7, 1.4);
  draw('#482000', 7.2, 0, 0);
  draw(ramp(g, -60, -55, 72, 94, ['#e2780a', '#fffaaa', '#b45d00', '#ffe86f', '#892e00']), 5.3, 0, 0);
  draw('#341701', 1, 0, 0);
  draw(palette[0], 0, 0, 0);
  draw(ramp(g, -40, -38, 40, 86, palette.slice(1)), 0, 0.6, 1.15);
  g.restore();
  if (floral) {
    for (const [x, y] of [[34, 22], [98, 166]]) {
      if (text === '竹') {
        g.save();
        g.translate(x, y);
        g.rotate(0.5);
        g.beginPath();
        g.moveTo(-22, 6);
        g.quadraticCurveTo(-10, -10, 22, -6);
        g.quadraticCurveTo(13, 4, -22, 6);
        inlay(g, -20, -7, 40, 14, ramp(g, 0, -6, 0, 11, green));
        g.restore();
      } else {
        const petals = text === '蘭' ? ['#ffbaff', '#af3ab9', '#62268a'] : ['#fff855', '#ff9c00', '#d14c00'];
        for (let i = 0; i < 5; i++) {
          const a = i * 2 * Math.PI / 5 - 1.57;
          disc(g, x + 11 * Math.cos(a), y + 11 * Math.sin(a), 8, petals);
        }
        disc(g, x, y, 5, red);
      }
    }
  }
}

function frame(g, back) {
  g.save();
  g.beginPath();
  g.roundRect(13, 12, 118, 168, 12);
  if (!back) {
    g.roundRect(30, 29, 84, 134, 4);
    g.strokeStyle = '#813d00';
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = ramp(g, 31, 12, 71, 126, ['#efae29','#fff49e','#b85500','#ffef95','#cd7814']);
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = ramp(g, 13, 8, 110, 110, blue);
    g.fill('evenodd');
    for (const x of [22, 122]) {
      for (const y of [21, 171]) disc(g, x, y, 4, green);
    }
    g.restore();
    return;
  }
  inlay(g, 13, 12, 118, 168, ramp(g, 28, 15, 85, 132, green), 3);
  g.clip();
  g.translate(72, 96);
  g.rotate(Math.PI / 4);
  for (let i = -6; i <= 6; i++) {
    g.fillStyle = '#dbffca3d';
    g.fillRect(i * 21, -120, 1.7, 240);
    g.fillRect(-120, i * 21, 240, 1.7);
  }
  g.rotate(-Math.PI / 4);
  g.beginPath();
  g.roundRect(-49, -74, 98, 148, 8);
  g.strokeStyle = '#f3c867';
  g.lineWidth = 1.6;
  g.stroke();
  g.scale(0.46, 0.69);
  g.translate(-72, -96);
  glyph(g, '?', ['#fffbb4', '#ffdc77', '#f6b941', '#bd6512']);
  g.restore();
}

// Optical bounds on enamel-motifs.png and final size inside each decal.
const icons = {
  10: [67, 41, 332, 367, 137, 158],
  19: [444, 40, 350, 353, 137, 137],
  39: [858, 25, 348, 381, 134, 156],
  40: [26, 470, 381, 322, 136, 119],
  41: [414, 455, 381, 339, 137, 127],
  42: [834, 455, 384, 341, 137, 122],
  32: [66, 843, 314, 383, 112, 168],
  33: [430, 848, 375, 365, 131, 151],
  35: [844, 827, 360, 400, 134, 161],
};

// Only the nine hand-painted motifs need a high-frequency pass. Restore
// the rim and pin highlights lost when the artwork is reduced to tile size.
// Ignore transparent neighbours so no dark fringe bleeds into the gold.
function polish(g, w, h) {
  const frame = g.getImageData(0, 0, w, h);
  const out = frame.data, src = out.slice(), row = w * 4;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * row + x * 4;
      if (src[i + 3] < 110) continue;
      const contrast = Math.min(src[i - 1], src[i + 7], src[i - row + 3], src[i + row + 3]) / 255;
      for (let k = i; k < i + 3; k++) {
        const mean = (src[k - 4] + src[k + 4] + src[k - row] + src[k + row]) * .25;
        out[k] = 1.055 * src[k] - 10 + .56 * contrast * (src[k] - mean);
      }
    }
  }
  g.putImageData(frame, 0, 0);
}

export function paintEnamelFace(g, id, art, scratch) {
  if (icons[id]) {
    const [x, y, w, h, dw, dh] = icons[id];
    const {width, height} = scratch.canvas;
    scratch.clearRect(0, 0, width, height);
    scratch.imageSmoothingQuality = 'high';
    scratch.drawImage(art, x, y, w, h, (144 - dw) * width / 288, (192 - dh) * height / 384,
      dw * width / 144, dh * height / 192);
    polish(scratch, width, height);
    g.shadowColor = '#3d1803b8';
    g.shadowOffsetX = .7;
    g.shadowOffsetY = 1.65;
    g.shadowBlur = 1.67;
    g.drawImage(scratch.canvas, 0, 0, 144, 192);
  } else if (id <= 9) glyph(g, '一二三四五六七八九'[id - 1], blue, false);
  else if (id <= 18) sticks(g, id - 9);
  else if (id <= 27) circles(g, id - 18);
  else if (id <= 31) glyph(g, '東南西北'[id - 28], black, false);
  else if (id <= 38 && id >= 36) glyph(g, '蘭竹菊'[id - 36], black, true);
  else frame(g, id === 43);
}

// Distinguish the two halves of a blessing from ordinary matching faces.
// Both halves of the same phrase have the same enamel ground.
export function paintBonus(g, name) {
  if (name === 'vita-jigsaw-tile') {
    g.save();
    g.translate(72,96);
    g.rotate(.32);
    g.beginPath();
    g.moveTo(-47,-44); g.lineTo(-12,-44);
    g.bezierCurveTo(-36,-84,36,-84,12,-44);
    g.lineTo(47,-44); g.lineTo(47,-14);
    g.bezierCurveTo(12,-36,12,36,47,14);
    g.lineTo(47,53); g.lineTo(10,53);
    g.bezierCurveTo(38,14,-38,14,-10,53);
    g.lineTo(-47,53); g.lineTo(-47,13);
    g.bezierCurveTo(-78,34,-78,-34,-47,-13);
    g.closePath();
    inlay(g,-70,-74,120,132,ramp(g,-15,-60,12,121,['#9ef8ff','#16abd9','#1467ce','#142a7f']),4);
    g.restore();
    return;
  }
  const group = Number(name.slice(-3,-2));
  const glazes = [['#ff6931','#9f0300'],['#65d47f','#005344'],['#4fbdff','#122777'],
    ['#e67fff','#501783'],['#ff7293','#9c073d']];
  g.beginPath();
  g.roundRect(15,7,114,178,24);
  inlay(g,15,7,114,178,ramp(g,23,0,94,177,glazes[group-1]),3);
  g.beginPath();
  g.roundRect(21,13,102,166,19);
  g.lineWidth=2;
  g.strokeStyle='#ffd36a';
  g.stroke();
}
