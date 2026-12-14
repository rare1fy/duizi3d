import { Vector2 } from 'three';
import { clamp, ease, lerp } from './jade-clock.js';

// Ease distance independently of the shape of the arc. Both endpoints
// have zero speed so the pair can reverse with no visible kink.
export const sweep = t => t * t * t * (10 + t * (6 * t - 15));
const drive = t => t * t * (.3 + .7 * t);
export const fractureGapMs = 50;
export const rackBeat = { flight: 420, rebound: 120 };
export const approach = t => .75 * (1 - (1 - t) ** 2.36) + .25 * sweep(t);
export const isSlam = (combo, bonus, final) => final || (!bonus && combo > 0 && combo % 5 === 0);

// The first tile owns the left well. Its partner can still be in flight
// when the rack closes up behind them. Keep their destinations independent
// of later moves, including a third tile landing in a newly freed well.
function planRackPair(field, slots, occupied, combo) {
  const slam = isSlam(combo, false, false);
  const i = slam ? 1 : clamp(occupied, 0, 2);
  const a = slots[i], next = slots[i+1];
  const x = (a.x + next.x) / 2;
  const width = a.width * (slam ? 1.34 : 1.08);
  // On a milestone raise the pair just clear of the incoming rack row.
  const y = a.y + (slam ? width * .92 : 0);
  const landing = rackBeat.flight;
  const windup = slam ? 300 : 50;
  const draw = landing + (slam ? rackBeat.rebound : 0) + windup;
  const contact = draw + (slam ? 67 : rackBeat.rebound - windup);
  const hold = slam ? 84 : 55;
  const gap = slam ? 0 : fractureGapMs;
  const scatter = slam ? 430 : 340;
  return { x, y, width, landing, windup, draw, contact, hold, gap, scatter, slam,
    home: (next.x-a.x)*.5, field, duration: contact + hold + gap + scatter };
}

// The slower of the two lifts determines the beat. Keep room for both
// the outside edge and the bank even when the pair starts on a rail.
export function planPair(a, b, field, index, combo, final, slots, occupied = 0) {
  if (!index && !final && slots?.length === 4) return planRackPair(field, slots, occupied, combo);
  const width = Math.min(field.width * .205, field.height * .15) * (final ? 1.13 : index ? .86 : 1);
  const x = final ? field.left + field.width*.5 : clamp((a.x + b.x) / 2, field.left + 2 * width, field.left + field.width - 2 * width);
  // A flower bonus needs its own lane. The very last pair owns the table.
  const y = final ? field.top + field.height*.51
    : clamp((a.y + b.y) / 2 + (index ? width * 1.64 : 0),
        field.top + 1.76 * width, field.top + field.height - 1.18 * width);
  const reach = Math.max(Math.hypot(a.x - x, a.y - y), Math.hypot(b.x - x, b.y - y)) / width;
  const distance = clamp((reach - 1) / 3.6, 0, 1);
  // Neighbouring tiles in one column need lateral clearance before they converge.
  const lead = clamp(1 - Math.abs(a.x - b.x) / width, 0, 1)
    * clamp(3 - Math.abs(a.y - b.y) / width, 0, 1);
  const streak = clamp((combo-1)/5,0,1);
  const stride = .77 + distance * .09 + .08*streak;
  const contact = Math.round(318 + distance * 52 + (final ? 160 : -16*streak));
  const draw = contact - (final ? 130 : 124);
  const hold = final ? 90 : combo >= 3 ? 82 : 76;
  const scatter = 380;
  return { x, y, width, stride, lead, draw, contact, hold, gap:0, scatter,
    slam:final, duration: contact + hold + scatter };
}

// Distribute the last stroke over whole display frames. Otherwise the
// last sample can be only a fraction of a pixel after the previous one.
export function advancePair(elapsed, dt, contact, strikeStart) {
  if (dt <= 0 || elapsed >= contact || elapsed < contact * strikeStart) return elapsed + dt;
  const remaining = contact - elapsed;
  const frames = Math.max(1, Math.round(remaining / dt));
  return frames === 1 ? contact : elapsed + remaining / frames;
}

// Share the exact path between the flying tile and its glint.
function rackPath(from, to, side) {
  const { x, y, home, field, landing, draw, contact, width, slam } = to;
  const edge = x + side*width*.5;
  const dock = x + side*home;
  const reach = slam ? Math.min(width*.96, field.width*.165) : width*.16;
  const rise = width*(slam ? .12 : .065);
  const ready = dock + side*reach;
  const start = draw/contact;
  const arrival = landing/contact;
  const dist = Math.hypot(dock-from.x, y-from.y);
  // A waiting tile that is already resting stays planted as its mate
  // arcs up. A fast double tap preserves the first tile's outgoing speed.
  const arc = clamp((from.x-field.left)/field.width-.5,-.5,.5) * Math.min(width*1.65,dist*.43);
  const bend = clamp((from.x+dock)*.5+arc,field.left+width*.48,field.left+field.width-width*.48);
  const getPoint = (k,out=new Vector2()) => {
    if (k >= start) {
      const t = clamp((k-start)/(1-start),0,1);
      return out.set(lerp(ready,edge,drive(t)),y - rise*(1-t*t));
    }
    if (k >= arrival) {
      const t = Math.max(0,1-(start-k)*contact/to.windup);
      const p = 1-(1-t*t)**3;
      return out.set(lerp(dock,ready,p),y-rise*p);
    }
    const t = clamp(k/arrival*(side < 0 ? 1.27 : 1),0,1);
    const p = from.vx || from.vy ? sweep(t) : approach(t);
    const carry = t * (1-t)**6 * landing/1000;
    return out.set(lerp(from.x,dock,p)+2*p*(1-p)*(bend-(from.x+dock)*.5)+(from.vx||0)*carry,
      lerp(from.y,y,p)+(from.vy||0)*carry);
  };
  return {getPoint,width,strikeStart:start,arrival,dist};
}

export function pairPath(from, to, side) {
  if (to.landing) return rackPath(from,to,side);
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
    if (to.landing) {
      const arriving = clamp(k/path.arrival,0,1);
      const bank = 4*arriving*(1-arriving)**2 * Math.min(1,path.dist/to.width);
      const pull = to.slam ? sweep(clamp(1-(to.draw-k*to.contact)/to.windup,0,1))*(1-drive(t)) : 0;
      const recoil = sweep(clamp((arriving-.72)/.28,0,1))
        * (1-sweep(clamp((k*to.contact-to.landing)/rackBeat.rebound,0,1)));
      const scale = lerp(from.width,to.width,sweep(clamp((arriving-.22)/.78,0,1)));
      return {x:center.x, y:center.y, altitude:bank+pull,
        width:scale*(1+bank*.11+.065*pull-.09*recoil*Math.min(1,path.dist/to.width)),
        tilt:(from.tilt||0)*carry-.17*bank-.08*pull,
        roll:(from.roll||0)*carry-side*(.20*bank+.092*pull),
        twist:(from.twist||0)*carry+side*.17*bank,
        style:4+.14*bank+.28*pull+.42*drive(t)};
    }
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
  const age = Math.max(0,(elapsed - contact)*1000 - (side<0 ? to.gap : 0));
  if (!age && side < 0 && to.gap) {
    return {x:to.x-to.width*.5, y:to.y, width:to.width, style:4.27};
  }
  return {
    x: to.x + side * to.width * .5, y: to.y, width: to.width,
    style: 4.91, side,
    pressure: clamp(age / to.hold, 0, 1),
    fracture: clamp((age - to.hold) / to.scatter, 0, 1),
  };
}
