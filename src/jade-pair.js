import { Vector2 } from 'three';
import { clamp, ease, lerp } from './jade-clock.js';

// Plan once per pair. The slower of the two lifts determines the beat.
// Keep enough space for a full stroke even against the left or right rail.
export function planPair(a, b, field, index, combo, final) {
  const width = Math.min(field.width * .205, field.height * .15) * (index ? .86 : 1);
  const x = clamp((a.x + b.x) / 2, field.left + 1.72 * width, field.left + field.width - 1.72 * width);
  const y = clamp((a.y + b.y) / 2 + (index ? width * 1.64 : 0),
    field.top + 1.76 * width, field.top + field.height - 1.18 * width);
  const reach = Math.max(Math.hypot(a.x - x, a.y - y), Math.hypot(b.x - x, b.y - y)) / width;
  const distance = clamp((reach - 1) / 3.6, 0, 1);
  const stride = .54 + distance * .10;
  const draw = Math.round(222 + distance * 52);
  const contact = draw + 96;
  const hold = final ? 90 : combo >= 3 ? 82 : 76;
  const scatter = 380;
  return { x, y, width, stride, draw, contact, hold, scatter, duration: contact + hold + scatter };
}

// Time-parametrised path in CSS pixels. Settle the vertical motion first,
// cock the outside edges, then drive straight through the final stroke.
// The streak renderer samples the very same positions as the solid tiles.
export function pairPath(from, to, side) {
  const { x, y, width, stride } = to;
  const strikeStart = to.draw / to.contact;
  const ready = x + side * width * (.5 + stride);
  const expanding = (ready - from.x) * side > 0;
  const bend = Math.min(.42 * width, .24 * Math.abs(ready - from.x) + .19 * width);
  function getPoint(k, out = new Vector2()) {
    if (k >= strikeStart) {
      const t = clamp((k - strikeStart) / (1 - strikeStart), 0, 1);
      const drive = t * t * (.76 + .24 * t);
      return out.set(ready - side * width * stride * drive, y);
    }
    const u = clamp(k / strikeStart, 0, 1);
    // Split a same-column pair early. Wide pairs keep their separation
    // until they clear the underlying stack. No loop at the turning point.
    const split = 1 - (1 - u) ** 2;
    const across = expanding ? split : u * u * (3 - 2 * u);
    const v = Math.min(1, u / .84);
    const vertical = v * (.56 + v * (1.88 - 1.44 * v));
    const lift = 6.75 * v * (1 - v) ** 2;
    return out.set(lerp(from.x, ready, across), lerp(from.y, y, vertical) - bend * lift);
  }
  return { getPoint, width, strikeStart };
}

export function pairPose(flight) {
  const { from, to, side, elapsed, contact, path } = flight;
  if (elapsed < contact) {
    const k = elapsed / contact;
    const u = Math.min(1, k / path.strikeStart);
    const drive = Math.max(0, (k - path.strikeStart) / (1 - path.strikeStart));
    const lift = ease.outCubic(Math.min(1, elapsed / .086));
    const carry = 1 - lift;
    const bank = lift * (1 - ease.outCubic(clamp((u - .46) / .54, 0, 1)));
    const center = path.getPoint(k);
    return {
      x: center.x, y: center.y,
      altitude: lift * (1 - drive),
      width: lerp(from.width, to.width, ease.outCubic(Math.min(1, u / .85))),
      tilt: (from.tilt || 0) * carry - .13 * bank,
      roll: (from.roll || 0) * carry - side * .19 * bank,
      twist: (from.twist || 0) * carry + side * .22 * bank,
      style: 4 + .36 * lift + .56 * drive,
    };
  }

  // Keep opening the cracks and throwing the pieces on separate clocks.
  // The shader takes normalized progress so timing never changes the range.
  const age = (elapsed - contact) * 1000;
  return {
    x: to.x + side * to.width * .5, y: to.y, width: to.width,
    style: 4.91, side,
    pressure: clamp(age / to.hold, 0, 1),
    fracture: clamp((age - to.hold) / to.scatter, 0, 1),
  };
}
