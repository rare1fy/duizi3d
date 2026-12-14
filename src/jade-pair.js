import { Vector2 } from 'three';
import { clamp, ease, lerp } from './jade-clock.js';

// Ease distance independently of the shape of the arc. Both endpoints
// have zero speed so the pair can reverse with no visible kink.
export const sweep = t => t * t * t * (10 + t * (6 * t - 15));
const drive = t => t * t * (.3 + .7 * t);

// The slower of the two lifts determines the beat. Keep room for both
// the outside edge and the bank even when the pair starts on a rail.
export function planPair(a, b, field, index, combo, final) {
  const width = Math.min(field.width * .205, field.height * .15) * (final ? 1.13 : index ? .86 : 1);
  const x = final ? field.left + field.width*.5 : clamp((a.x + b.x) / 2, field.left + 2 * width, field.left + field.width - 2 * width);
  // Pull a streak towards the rack and leave the playable centre clear.
  // A flower bonus needs its own lane. The very last pair owns the table.
  const y = final ? field.top + field.height*.51 : combo >= 2 && !index
    ? field.top + width * 1.03
    : clamp((a.y + b.y) / 2 + (index ? width * 1.64 : 0),
        field.top + 1.76 * width, field.top + field.height - 1.18 * width);
  const reach = Math.max(Math.hypot(a.x - x, a.y - y), Math.hypot(b.x - x, b.y - y)) / width;
  const distance = clamp((reach - 1) / 3.6, 0, 1);
  // Neighbouring tiles in one column need lateral clearance before they converge.
  const lead = clamp(1 - Math.abs(a.x - b.x) / width, 0, 1)
    * clamp(3 - Math.abs(a.y - b.y) / width, 0, 1);
  const streak = clamp((combo-1)/5,0,1);
  const stride = .77 + distance * .09 + .08*streak;
  const contact = Math.round(318 + distance * 52 + (final ? 32 : -16*streak));
  const draw = contact - (final ? 130 : 124);
  const hold = final ? 90 : combo >= 3 ? 82 : 76;
  const scatter = 380;
  return { x, y, width, stride, lead, draw, contact, hold, scatter, duration: contact + hold + scatter };
}

// Distribute the last stroke over whole display frames. Otherwise the
// last sample can be only a fraction of a pixel after the previous one.
export function advancePair(elapsed, dt, contact, strikeStart) {
  if (dt <= 0 || elapsed >= contact || elapsed < contact * strikeStart) return elapsed + dt;
  const remaining = contact - elapsed;
  const frames = Math.max(1, Math.round(remaining / dt));
  return frames === 1 ? contact : elapsed + remaining / frames;
}

// A bowed lift into a shared apex, then gravity and a rising inward
// force. Streaks sample these same centres in screen space.
export function pairPath(from, to, side) {
  const { x, y, width, stride } = to;
  const strikeStart = to.draw / to.contact;
  const ready = x + side * width * (.5 + stride);
  const drop = width * .31;
  const apex = y - drop;
  const dx = ready - from.x, dy = apex - from.y;
  // Swing out early on a vertical draw, and arc up for a lateral one.
  const bow = Math.min(width * .52, width * .1 + Math.abs(dy) * .19);
  const lift = Math.min(width * .6, width * .15 + Math.abs(dx) * .21);
  const rail = x + side * width * 1.27;
  const cx = side * Math.min(side * (from.x + ready) * .5 + 2 * bow, side * rail);
  const cy = (from.y + apex) * .5 - 2 * lift;
  function getPoint(k, out = new Vector2()) {
    if (k >= strikeStart) {
      const t = clamp((k - strikeStart) / (1 - strikeStart), 0, 1);
      return out.set(ready - side * width * stride * drive(t), apex + drop * t * t);
    }
    const u = clamp(k / strikeStart, 0, 1);
    const s = .64 * sweep(u) + .36 * u * u * (3 - 2 * u);
    const split = to.lead * s * (1 - s);
    const sx = s + .8 * split, sy = s - .48 * split;
    // Preserve a little momentum when a fast match interrupts a rack trip.
    const carry = Math.max(0, 1 - u * 2) ** 3 * u * to.draw / 1000;
    return out.set(
      (1 - sx) ** 2 * from.x + 2 * sx * (1 - sx) * cx + sx * sx * ready + (from.vx || 0) * carry,
      (1 - sy) ** 2 * from.y + 2 * sy * (1 - sy) * cy + sy * sy * apex + (from.vy || 0) * carry
    );
  }
  return { getPoint, width, strikeStart };
}

export function pairPose(flight) {
  const { from, to, side, elapsed, contact, path } = flight;
  if (elapsed < contact) {
    const k = elapsed / contact;
    const u = Math.min(1, k / path.strikeStart);
    const t = Math.max(0, (k - path.strikeStart) / (1 - path.strikeStart));
    const lift = ease.outCubic(Math.min(1, elapsed / .086));
    const carry = 1 - lift;
    const bank = lift * (1 - .6 * sweep(u)) * (1 - sweep(Math.min(1, t / .88)));
    const center = path.getPoint(k);
    return {
      x: center.x, y: center.y,
      altitude: lift * (1 - t * t),
      width: lerp(from.width, to.width, sweep(Math.min(1, u / .9))),
      tilt: (from.tilt || 0) * carry - .13 * bank,
      roll: (from.roll || 0) * carry - side * .19 * bank,
      twist: (from.twist || 0) * carry + side * .22 * bank,
      style: 4 + .36 * lift + .56 * drive(t),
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
