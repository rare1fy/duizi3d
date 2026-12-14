// Game-feel clock (inspired by unseen-blade/src/present/engine/clock.ts):
// hitstop (real-time freeze), slowmo, trauma-based screen shake, timers, easings, and WeChat haptics.

import { vibrate } from './platform.js';

export const HITSTOP_SCALE = 0.04;
export const TRAUMA_DECAY = 4.7;

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a, b) => a + Math.random() * (b - a);

export const ease = {
  outBack(k) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
  },
  inBack(k) {
    const c1 = 1.70158, c3 = c1 + 1;
    return c3 * k * k * k - c1 * k * k;
  },
  outCubic: k => 1 - Math.pow(1 - k, 3),
  inCubic: k => k * k * k,
  inQuart: k => k * k * k * k,
  outQuart: k => 1 - Math.pow(1 - k, 4),
  inOutCubic: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outElastic(k) {
    if (k <= 0 || k >= 1) return k;
    return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

// Integrate a smooth velocity ramp. Its average speed is exactly midway
// between the two endpoints, so the joins have no stop or speed jump.
function rampDistance(u, v0, v1) {
  return u * v0 + (v1 - v0) * u * u * u * (1 - .5 * u);
}

// Tile and silk share the same path parameter. In a 210 ms approach the
// first 40 ms allow the lift to read and the last 65 ms drive the strike.
export function pairProgress(k) {
  const u = clamp(k, 0, 1);
  const lift = .19, strike = .69, cruise = .98, start = .16;
  if (u < lift) return lift * rampDistance(u / lift, start, cruise);
  const lifted = lift * (start + cruise) * .5;
  if (u <= strike) return lifted + (u - lift) * cruise;
  const drawn = lifted + (strike - lift) * cruise;
  const span = 1 - strike;
  const end = 2 * (1 - drawn) / span - cruise;
  return drawn + span * rampDistance((u - strike) / span, cruise, end);
}

export function createClock() {
  const fx = {
    trauma: 0,
    hitstop: 0,
    slowmo: 0,
    slowmoScale: 1,
    timeScale: 1,
    zoomPunch: 0,
    time: 0,
    rtime: 0,
  };
  const timers = [];

  function shake(amount) {
    fx.trauma = Math.min(1, fx.trauma + amount);
  }
  function hitstop(sec) {
    fx.hitstop = Math.max(fx.hitstop, sec);
  }
  function slowmo(sec, scale = 0.32) {
    fx.slowmo = Math.max(fx.slowmo, sec);
    fx.slowmoScale = scale;
  }
  function zoom(amount) {
    fx.zoomPunch = Math.min(0.12, Math.max(fx.zoomPunch, amount));
  }
  function after(sec, fn, real = false) {
    if (sec <= 0) { fn(); return; }
    timers.push({ t: sec, fn, real });
  }
  function clear() {
    fx.trauma = 0;
    fx.hitstop = 0;
    fx.slowmo = 0;
    fx.slowmoScale = 1;
    fx.timeScale = 1;
    fx.zoomPunch = 0;
    timers.length = 0;
  }
  function tick(rdt) {
    const dtReal = Math.min(0.05, Math.max(0, rdt));
    // Consume only the fraction of this frame covered by each effect.
    // Hit stop takes precedence, then slow motion, then normal playback.
    const held = Math.min(dtReal, fx.hitstop);
    const slowed = Math.min(dtReal - held, fx.slowmo);
    fx.hitstop -= held;
    fx.slowmo -= slowed;
    const dtGame = held * HITSTOP_SCALE + slowed * fx.slowmoScale + (dtReal - held - slowed);
    fx.timeScale = dtReal ? dtGame / dtReal : 1;
    fx.rtime += dtReal;
    fx.time += dtGame;
    fx.trauma = Math.max(0, fx.trauma - dtReal * TRAUMA_DECAY);
    fx.zoomPunch = damp(fx.zoomPunch, 0, 7.5, dtReal);

    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      if (!tm) break; // A level change can clear all remaining timers.
      tm.t -= tm.real ? dtReal : dtGame;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        tm.fn();
      }
    }
    return { dt: dtGame, rdt: dtReal };
  }
  function active() {
    return fx.trauma > 0.002 || fx.hitstop > 0 || fx.slowmo > 0 || fx.zoomPunch > 0.0005 || timers.length > 0;
  }
  return { fx, shake, hitstop, slowmo, zoom, after, clear, tick, active };
}

export function haptic(type = 'light') {
  vibrate(type);
}
