import * as THREE from 'three';
import { createOffscreenCanvas, loadImage } from './platform.js';
import { enamelNames, paintEnamelFace, paintBonus } from './enamel-faces.js';

export async function atlas() {
  const frames = await (await fetch('./data/frames.json')).json();
  const sources = new Map();
  const motifs = 'enamel-motifs.png';
  await Promise.all(
    [...new Set([motifs, ...Object.values(frames).map(frame => frame.atlas)])].map(async name => {
      const image = await loadImage('./data/' + name);
      sources.set(name, image);
    })
  );
  const names = [...enamelNames, ...Object.keys(frames)];
  const columns = 20;
  const rows = Math.ceil(names.length / columns);
  // Keep even the gold wires above one texel on high-DPI phones. The full
  // 20 × 17 grid still fits a 4096px texture, including all legacy skins.
  const width = 168;
  const height = 224;
  const sheet = createOffscreenCanvas(columns * width, rows * height);
  const scratch = createOffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  const context = sheet.getContext('2d');
  const entries = new Map();
  for (const [index, name] of names.entries()) {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const left = col * width;
    const top = row * height;
    entries.set(name, { left: col / columns, bottom: 1 - (row + 1) / rows });
    if (index < enamelNames.length) {
      context.save();
      context.translate(left, top);
      context.scale(width / 144, height / 192);
      context.beginPath();
      context.rect(0, 0, 144, 192);
      context.clip();
      paintEnamelFace(context, index + 1, sources.get(motifs), scratch);
      context.restore();
      continue;
    }
    const { rect, offset, size, rotated, atlas: source } = frames[name];
    context.save();
    context.translate(left, top);
    if (name === 'vita-jigsaw-tile' || name.startsWith('vita-flower-tile-face-')) {
      context.save();
      context.scale(width / 144, height / 192);
      paintBonus(context,name);
      context.restore();
      if (name === 'vita-jigsaw-tile') {
        context.restore();
        continue;
      }
      context.translate(width*.085,height*.085);
      context.scale(.83,.83);
    }
    context.scale(width / size.width, height / size.height);
    context.translate((size.width - rect.width) / 2 + offset.x, (size.height - rect.height) / 2 - offset.y);
    if (rotated) {
      context.translate(0, rect.height);
      context.rotate(-Math.PI / 2);
    }
    const wide = rotated ? rect.height : rect.width;
    const tall = rotated ? rect.width : rect.height;
    context.drawImage(sources.get(source), rect.x, rect.y, wide, tall, 0, 0, wide, tall);
    context.restore();
  }
  const art = name => {
    const result = entries.get(name);
    if (!result) throw Error('缺少牌面：' + name);
    return result;
  };
  art.texture = new THREE.CanvasTexture(sheet);
  art.texture.colorSpace = THREE.SRGBColorSpace;
  art.cell = new THREE.Vector2(1 / columns, 1 / rows);
  return art;
}
