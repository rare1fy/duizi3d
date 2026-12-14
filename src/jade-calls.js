// Kokoro-82M-v1.1-zh, zf_006 and zf_003. The MP3 uses the enamel album
// order, followed by seasons, paired blessings, rewards and short praise.
// Times are in ms, with a quiet tail for MP3 decoders that retain padding.
const calls = [
  ['一万', 48, 526],
  ['二万', 588, 555],
  ['三万', 1157, 603],
  ['四万', 1774, 555],
  ['五万', 2343, 536],
  ['六万', 2893, 570],
  ['七万', 3477, 571],
  ['八万', 4062, 564],
  ['九万', 4640, 582],
  ['一条', 5236, 611],
  ['二条', 5861, 614],
  ['三条', 6489, 636],
  ['四条', 7139, 591],
  ['五条', 7744, 635],
  ['六条', 8393, 627],
  ['七条', 9034, 581],
  ['八条', 9629, 611],
  ['九条', 10254, 663],
  ['一筒', 10931, 598],
  ['二筒', 11543, 598],
  ['三筒', 12155, 597],
  ['四筒', 12766, 593],
  ['五筒', 13373, 633],
  ['六筒', 14020, 613],
  ['七筒', 14647, 569],
  ['八筒', 15230, 610],
  ['九筒', 15854, 607],
  ['东风', 16475, 577],
  ['南风', 17066, 592],
  ['西风', 17672, 580],
  ['北风', 18266, 560],
  ['红中', 18840, 556],
  ['发财', 19410, 587],
  ['白板', 20011, 593],
  ['梅', 20618, 437],
  ['兰', 21069, 430],
  ['竹', 21513, 390],
  ['菊', 21917, 405],
  ['红梅', 22336, 571],
  ['彩蝶', 22921, 624],
  ['金鱼', 23559, 608],
  ['荷花', 24181, 564],
  ['夏', 24759, 432],
  ['秋', 25205, 405],
  ['冬', 25624, 383],
  ['春', 26021, 425],
  ['马上有钱', 26460, 1094],
  ['诸事皆宜', 27568, 1030],
  ['鸿运当头', 28612, 983],
  ['升职加薪', 29609, 1051],
  ['心想事成', 30674, 1079],
  ['拼图', 31767, 662],
  ['好一对', 32443, 699],
  ['漂亮', 33156, 631],
  ['太棒了', 33801, 812],
  ['通关啦', 34627, 758],
].map(([text, start, duration]) => ({ text, start: start / 1000, duration: duration / 1000 }));

// The three original sprite sheets share a different tile order.
const original = [
  28, 29, 30, 31, 34, 33,
  10, 11, 12, 13, 14, 15, 16, 17, 18,
  1, 2, 3, 4, 5, 6, 7, 8, 9,
  19, 20, 21, 22, 23, 24, 25, 26, 27,
  32, 43, 44, 45, 46, 35, 36, 37, 38,
];

const byName = new Map(calls.map(call => [call.text, call]));
for (let n = 1; n <= 42; n++) {
  byName.set(n, calls[n - 1]);
  byName.set('vita-tile-face-enamel-' + n, calls[n - 1]);
  for (const skin of ['basic', 'playful', 'traditional']) {
    byName.set('vita-tile-face-' + skin + '-' + n, calls[original[n - 1] - 1]);
  }
}
for (let n = 1; n <= 5; n++) {
  for (const side of ['a', 'b']) byName.set('vita-flower-tile-face-00' + n + '-' + side, calls[45 + n]);
}
byName.set('vita-jigsaw-tile', byName.get('拼图'));
byName.set('combo', byName.get('漂亮'));
byName.set('praise', byName.get('太棒了'));
byName.set('win', byName.get('通关啦'));

// Accept the resolved sprite name, a one-based enamel index or the spoken text.
export function callFor(face) {
  if (typeof face === 'string' && /^vita-extra-tile-face-\d+$/.test(face)) return byName.get('好一对');
  return byName.get(face) ?? null;
}
