import { isWeChat, onAppVisibility } from './platform.js';

// Short, close-miked Foley, generated locally with Stable Audio 3 Medium.
// All attacks, rebounds and their relative timing are in the samples.
const takes = {
  gate: ['gate'],
  touch: ['touch-a', 'touch-b'], lift: ['lift', 'lift-b'],
  rack: ['rack-a', 'rack-b'], pair: ['pair-a', 'pair-b', 'pair-c', 'pair-d'],
  crack: ['crack-a', 'crack-b'], ring: ['ring'], shuffle: ['shuffle'], win: ['win'],
};
const level = { gate: .32, touch: .40, lift: .34, rack: .51, pair: .96, crack: .47, ring: .15, shuffle: .46, win: .30 };
const priority = { gate: 4, touch: 0, lift: 1, rack: 2, pair: 3, crack: 2, ring: 1, shuffle: 1, win: 4 };
const polyphony = { crack: 2, ring: 3, shuffle: 1, win: 1 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Some MP3 decoders compensate for encoder padding and some don't.
// Locate the first transient once and keep 1.5 ms ahead of it.
function prepare(buffer) {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const end = Math.min(buffer.length, Math.floor(buffer.sampleRate * .048));
  for (let i = 0; i < end; i++) {
    if (Math.max(Math.abs(left[i]), Math.abs(right[i])) > .018) {
      return { buffer, offset: Math.max(0, i / buffer.sampleRate - .0015) };
    }
  }
  return { buffer, offset: 0 };
}

function createContext() {
  if (typeof globalThis.__ubWxAudio === 'function') return globalThis.__ubWxAudio();
  if (typeof wx !== 'undefined' && wx.createWebAudioContext) return wx.createWebAudioContext();
  const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  return Ctor ? new Ctor({ latencyHint: 'interactive' }) : null;
}

// Transparent at normal levels, rounded peaks under simultaneous bonus hits.
// Avoid compressor make-up gain raising the background on quiet touches.
function makeOutput(ctx) {
  if (!ctx.createWaveShaper) {
    const gain = ctx.createGain();
    gain.gain.value = .78;
    gain.connect(ctx.destination);
    return gain;
  }
  const limiter = ctx.createWaveShaper();
  limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1, a = Math.abs(x);
    return a <= .62 ? x : Math.sign(x) * (.62 + .32 * Math.tanh((a - .62) / .32));
  });
  limiter.connect(ctx.destination);
  return limiter;
}

export function jadeSound(getWidth = () => 390, prewarm = false) {
  let context, master, waking, enabled = true, generation = 0;
  let firstImpactAt = 0;
  let ambience = true, visible = typeof document === 'undefined' || !document.hidden;
  let garden, loadingGarden = false, playingGarden, cursor = 0;
  const voices = new Set(), lastTake = new Map(), lastStart = new Map();
  const buffers = new Map();
  const pending = new Map();
  // Some devices start the audio clock late enough to queue the first
  // touch and landing together. Open the device during loading if allowed.
  // Keep it separate from playback until a real gesture calls unlock().
  let primed;
  if (prewarm) {
    try { primed = createContext(); } catch {}
  }
  let decoder = primed;
  try {
    const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!decoder && Offline) decoder = new Offline(2, 1, 44100);
  } catch {}

  async function decode(ctx, name, bytes) {
    try {
      buffers.set(name, prepare(await ctx.decodeAudioData(bytes)));
      pending.delete(name);
    } catch {
      // A host can reject offline decoding. Retry on unlock.
      if (ctx === context) { pending.delete(name); buffers.delete(name); }
    }
  }

  // Decode concurrently with the board, falling back to decoding on unlock.
  const ready = Promise.all(Object.values(takes).flat().map(async name => {
    try {
      const res = await fetch('./data/jade-audio/' + name + '.mp3');
      if (!res.ok) return;
      const bytes = await res.arrayBuffer();
      pending.set(name, bytes);
      if (decoder) await decode(decoder, name, bytes.slice(0));
    } catch { /* One unavailable take should not prevent play. */ }
  })).then(() => { decoder = null; });

  // A continuous bed has its own lifetime. Do not include it in the Foley
  // pool, trim it as a transient, or restart it when dealing a new level.
  async function loadGarden() {
    loadingGarden = true;
    try {
      const res = await fetch('./data/jade-audio/garden.mp3');
      if (res.ok) garden = await context.decodeAudioData(await res.arrayBuffer());
    } catch { /* Play without ambience if the host cannot decode it. */ }
    finally { loadingGarden = false; }
    if (garden) syncGarden();
  }

  function syncGarden() {
    if (!context) return;
    const now = context.currentTime;
    // Both ends include identical handles outside the authored loop.
    const begin = .4, length = 51.2;
    if (!enabled || !ambience || !visible) {
      if (!playingGarden) return;
      const { source, volume, started } = playingGarden;
      playingGarden = null;
      cursor = (cursor + now - started) % length;
      if (volume.gain.setTargetAtTime) volume.gain.setTargetAtTime(0, now, .018);
      else volume.gain.value = 0;
      source.stop(now + .1);
      return;
    }
    if (playingGarden || loadingGarden) return;
    if (!garden) { void loadGarden(); return; }
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = garden;
    source.loop = true;
    source.loopStart = begin;
    source.loopEnd = begin + length;
    volume.gain.value = 0;
    if (volume.gain.setTargetAtTime) volume.gain.setTargetAtTime(.17, now, .32);
    else volume.gain.value = .17;
    source.connect(volume);
    volume.connect(master);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
    source.start(now, begin + cursor);
    playingGarden = { source, volume, started: now };
  }

  if (isWeChat || typeof document !== 'undefined') {
    onAppVisibility(value => {
      visible = value;
      if (visible && context) unlock();
      else syncGarden();
    });
  }

  function unlock() {
    if (!enabled) return;
    if (!context) {
      try {
        context = primed && primed.state !== 'closed' ? primed : createContext();
        primed = null;
      } catch { return; }
      if (!context) return;
      try { master = makeOutput(context); } catch { master = context.destination; }
      for (const [name, data] of pending) buffers.set(name, decode(context, name, data));
    }
    if (context.state !== 'running' && !waking) {
      try {
        waking = Promise.resolve(context.resume?.()).catch(() => {}).finally(() => { waking = null; });
      } catch {}
    }
    syncGarden();
  }

  function audible() {
    return enabled && context && (context.state === 'running' || waking) &&
      !(typeof document !== 'undefined' && document.hidden);
  }

  function allow(cue, seconds) {
    if (!audible()) return false;
    const now = context.currentTime;
    if (now - (lastStart.get(cue) ?? -Infinity) < seconds) return false;
    lastStart.set(cue, now);
    return true;
  }

  function reserve(cue) {
    let same = 0, oldest, quietest;
    for (const voice of voices) {
      if (voice.cue === cue) {
        oldest ??= voice;
        same++;
      }
      if (!quietest || priority[voice.cue] < priority[quietest.cue]) quietest = voice;
    }
    if (same >= (polyphony[cue] ?? 3)) oldest.fade();
    else if (voices.size >= 18) {
      if (priority[quietest.cue] > priority[cue]) return false;
      quietest.fade();
    }
    return true;
  }

  async function play(cue, { x, gain = 1, pitch = 1, jitter = .016, delay = 0, at } = {}) {
    if (!audible()) return;
    // A quick release belongs to the touch-down. Give a held tile its
    // own light release, then leave the approach to the collision silent.
    if (cue === 'lift' && (!allow('lift', .045) ||
        context.currentTime - (lastStart.get('touch') ?? -Infinity) < .085)) return;
    if (cue === 'shuffle' && !allow('shuffle', .17)) return;
    const group = takes[cue];
    const i = lastTake.get(cue) ?? Math.floor(Math.random() * group.length);
    lastTake.set(cue, (i + 1) % group.length);
    const name = group[i];
    const stamp = generation;
    const now = at ?? context.currentTime;
    // A locked mobile device may still report time zero at the first
    // landing. Preserve a gap on the audio timeline even in that case.
    if (cue === 'touch' && now < .035 && !firstImpactAt) firstImpactAt = now + .125;
    const impact = cue === 'rack' || cue === 'pair' || cue === 'crack' || cue === 'ring';
    const when = (impact ? Math.max(now, firstImpactAt) : now) + delay;
    let take = buffers.get(name);
    if (take?.then) {
      await take;
      take = buffers.get(name);
    }
    if (!take?.buffer || generation !== stamp || !audible() || context.currentTime - when > .055) return;
    if (!reserve(cue)) return;

    const source = context.createBufferSource(), volume = context.createGain();
    source.buffer = take.buffer;
    source.playbackRate.value = pitch * (1 + (Math.random() - .5) * jitter);
    volume.gain.value = level[cue] * gain;
    source.connect(volume);
    let pan;
    if (Number.isFinite(x) && context.createStereoPanner) {
      try {
        pan = context.createStereoPanner();
        pan.pan.value = clamp(x / Math.max(1, getWidth()) - .5, -.32, .32);
        pan.connect(master);
      } catch { pan = null; }
    }
    volume.connect(pan || master);

    const voice = {
      cue,
      fade() {
        voices.delete(voice);
        const now = context.currentTime;
        try {
          if (volume.gain.setTargetAtTime) volume.gain.setTargetAtTime(0, now, .003);
          else volume.gain.value = 0;
          source.stop(now + .017);
        } catch {}
      },
    };
    source.onended = () => {
      voices.delete(voice);
      try { source.disconnect(); volume.disconnect(); pan?.disconnect(); } catch {}
    };
    voices.add(voice);
    try { source.start(Math.max(context.currentTime, when), take.offset); }
    catch { voices.delete(voice); }
  }

  function playPairImpact({ x, combo = 1, bonus = false, isFinal = false, fractureDelay = .034 } = {}) {
    if (!audible()) return;
    const t = context.currentTime;
    const rapid = t - (lastStart.get('pair') ?? -Infinity) < .085;
    lastStart.set('pair', t);
    const tier = clamp(combo - 1, 0, 8);
    const gain = (bonus ? .86 : 1) * (rapid ? .72 : 1);
    const pitch = (bonus ? 1.045 : 1) + tier * .009;
    // Keep the hard contact in front. The two short porcelain takes include
    // their own falling chips, with no separate source per visual fragment.
    play('pair', { x, gain, pitch, at: t });
    play('crack', {
      x, at: t, delay: fractureDelay, pitch: 1 + tier * .004, jitter: .048,
      gain: gain * (rapid ? .55 : bonus ? .69 : 1),
    });
    if (!rapid && !bonus && (combo >= 2 || isFinal)) {
      // An ascending glass accent follows the stamp, away from the clack.
      const note = isFinal ? 1.33 : [.67, .75, .84, 1, 1.12, 1.34][Math.min(5, tier - 1)];
      play('ring', { x, at: t, delay: fractureDelay + .09, pitch: note, gain: .15 + tier * .013, jitter: .002 });
    }
  }

  function playTouch(x, hover = false) {
    if (hover) {
      if (allow('hover', .125)) play('touch', { x, gain: .32, pitch: .94 });
    } else if (allow('touch', .048)) {
      play('touch', { x });
    }
  }

  function playUiTap(x) {
    if (allow('ui', .04)) play('lift', { x, gain: .86, pitch: 1.05 });
  }

  function playDealTick(x) {
    if (allow('deal', .068)) play('touch', { x, gain: .46, pitch: .82, jitter: .13 });
  }

  function playRackLand(x) {
    if (allow('rack', .042)) play('rack', { x });
  }

  function playBlocked(x) {
    if (allow('blocked', .095)) play('rack', { x, gain: .63, pitch: .63 });
  }

  function playFlip(x) {
    play('lift', { x, pitch: .8 });
    play('touch', { x, delay: .063, pitch: 1.06 });
  }

  function playStarStamp(index) {
    play('ring', { gain: 1.09, pitch: [.84, 1, 1.34][index] ?? 1.34, jitter: .003 });
    play('touch', { gain: .72, pitch: 1.06 + index * .065 });
  }

  function playWinFanfare() {
    play('win', { jitter: 0 });
  }

  function clear(keepGate=false) {
    generation++;
    firstImpactAt = 0;
    lastStart.clear();
    for (const voice of voices) if (!keepGate || voice.cue!=='gate') voice.fade();
  }

  return {
    ready, unlock, play, playPairImpact, playTouch, playUiTap, playDealTick,
    playRackLand, playBlocked, playFlip, playStarStamp, playWinFanfare, clear,
    setEnabled(value) {
      const turningOn = value && !enabled;
      enabled = value;
      if (!value) { clear(); syncGarden(); }
      else if (turningOn) unlock();
    },
    setAmbience(value) {
      ambience = value;
      syncGarden();
    },
  };
}
