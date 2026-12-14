// Breeze TTS 2 voice design. The MP3 uses the enamel album order,
// followed by seasons, paired blessings, rewards and short praise.
// Times are in ms, with a quiet tail for MP3 decoders that retain padding.
const calls = [
  ['一万', 72, 512],
  ['二万', 610, 502],
  ['三万', 1138, 557],
  ['四万', 1721, 532],
  ['五万', 2279, 542],
  ['六万', 2847, 572],
  ['七万', 3445, 537],
  ['八万', 4008, 502],
  ['九万', 4536, 502],
  ['一条', 5064, 502],
  ['二条', 5592, 532],
  ['三条', 6150, 562],
  ['四条', 6738, 642],
  ['五条', 7406, 597],
  ['六条', 8029, 527],
  ['七条', 8582, 617],
  ['八条', 9225, 532],
  ['九条', 9783, 627],
  ['一筒', 10436, 572],
  ['二筒', 11034, 507],
  ['三筒', 11567, 557],
  ['四筒', 12150, 582],
  ['五筒', 12758, 502],
  ['六筒', 13286, 532],
  ['七筒', 13844, 567],
  ['八筒', 14437, 582],
  ['九筒', 15045, 552],
  ['东风', 15623, 517],
  ['南风', 16166, 642],
  ['西风', 16834, 642],
  ['北风', 17502, 552],
  ['红中', 18080, 592],
  ['发财', 18698, 547],
  ['白板', 19271, 537],
  ['梅', 19834, 397],
  ['兰', 20257, 372],
  ['竹', 20655, 407],
  ['菊', 21088, 357],
  ['红梅', 21471, 502],
  ['彩蝶', 21999, 642],
  ['金鱼', 22667, 562],
  ['荷花', 23255, 527],
  ['夏', 23808, 362],
  ['秋', 24196, 462],
  ['冬', 24684, 277],
  ['春', 24987, 392],
  ['马上有钱', 25405, 942],
  ['诸事皆宜', 26373, 962],
  ['鸿运当头', 27361, 962],
  ['升职加薪', 28349, 957],
  ['心想事成', 29332, 922],
  ['拼图', 30280, 612],
  ['好一对', 30918, 607],
  ['漂亮', 31551, 642],
  ['太棒了', 32219, 757],
  ['通关啦', 33002, 812],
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
