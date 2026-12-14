import { isWeChat, onAppVisibility } from './platform.js';
import { callFor } from './jade-calls.js';

// Short, close-miked Foley, generated locally with Stable Audio 3 Medium.
// All attacks, rebounds and their relative timing are in the samples.
const takes = {
  gate: ['gate'],
  touch: ['touch-a', 'touch-b'], lift: ['lift', 'lift-b'],
  rack: ['rack-a', 'rack-b'], pair: ['pair-a', 'pair-b', 'pair-c', 'pair-d'],
  crack: ['crack-a', 'crack-b'], ring: ['ring'], shuffle: ['shuffle'], win: ['win'],
};
const level = { gate: .34, touch: .37, lift: .34, rack: .65, pair: 1.20, crack: .61, ring: .24, shuffle: .46, win: .39 };
const priority = { gate: 4, touch: 0, lift: 1, rack: 2, pair: 3, crack: 2, ring: 1, shuffle: 1, win: 4 };
const polyphony = { crack: 2, ring: 6, pair: 4, shuffle: 1, win: 1 };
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

// Short porcelain hits stay dry and immediate. Only the bell and garden
// make room for the centred voice. Use the audio clock for both envelopes.
function createMix(ctx) {
  const out = makeOutput(ctx);
  function bus(freq, gain, q) {
    const node = ctx.createGain();
    if (!ctx.createBiquadFilter) node.connect(out);
    else {
      const eq = ctx.createBiquadFilter();
      eq.type = 'peaking';
      eq.frequency.value = freq;
      eq.gain.value = gain;
      eq.Q.value = q;
      node.connect(eq);
      eq.connect(out);
    }
    return node;
  }
  const hits = bus(860,2.2,.82);
  const bell = bus(3100,-2.3,.95);
  const speech = bus(2200,1.7,.7);
  const garden = bus(1900,-2,.75);
  // Reinforce the body of the recorded click, and the tuned fundamental
  // below the glass sample. Bake these two short resonances once.
  function resonance(length, sample) {
    if (!ctx.createBuffer) return null;
    const rate = ctx.sampleRate;
    const b = ctx.createBuffer(1, Math.ceil(rate*length), rate);
    const data = b.getChannelData(0);
    for (let i=0; i<data.length; i++) {
      const t = i/rate;
      data[i] = sample(t) * Math.min(1,t*650,(length-t)*110);
    }
    return b;
  }
  const tau = 2*Math.PI;
  const body = resonance(.094, t =>
    .26*Math.sin(tau*(196*t+.96*(1-Math.exp(-t*162))))*Math.exp(-t*56)
    + .14*Math.sin(tau*438*t)*Math.exp(-t*76));
  const chime = resonance(.48, t => {
    const a = tau * 783.99 * t;
    return .118*Math.sin(a)*Math.exp(-t*9.8) + .043*Math.sin(a*2.007)*Math.exp(-t*19)
      + .029*Math.sin(a*3.88)*Math.exp(-t*33);
  });
  // Early reflected sound gives the clack body on a phone speaker.
  if (ctx.createDelay && ctx.createBiquadFilter) {
    const echo = ctx.createDelay(.08), wall = ctx.createBiquadFilter(), wet = ctx.createGain();
    echo.delayTime.value = .024;
    wall.type = 'lowpass';
    wall.frequency.value = 2350;
    wet.gain.value = .135;
    hits.connect(echo);
    echo.connect(wall);
    wall.connect(wet);
    wet.connect(out);
  }
  function envelope(node, depth, start, end) {
    const p = node.gain;
    if (!p.setTargetAtTime || !p.cancelScheduledValues) return;
    const t = Math.max(ctx.currentTime,start-.028);
    p.cancelScheduledValues(t);
    p.setTargetAtTime(depth,t,.011);
    p.setTargetAtTime(1,end,.092);
  }
  return {
    speech, garden, body, chime,
    forCue(cue) {
      if (cue === 'pair' || cue === 'rack' || cue === 'crack') return hits;
      if (cue === 'ring' || cue === 'win') return bell;
      return out;
    },
    underVoice(start,end) {
      envelope(garden,.38,start,end);
      envelope(bell,.52,start,end);
    },
    reset() {
      for (const bus of [garden,bell]) {
        bus.gain.cancelScheduledValues?.(ctx.currentTime);
        if (bus.gain.setTargetAtTime) bus.gain.setTargetAtTime(1,ctx.currentTime,.042);
      }
    },
  };
}

export function jadeSound(getWidth = () => 390, prewarm = false) {
  let context, mix, waking, enabled = true, generation = 0;
  let firstImpactAt = 0;
  let ambience = true, visible = typeof document === 'undefined' || !document.hidden;
  let garden, loadingGarden = false, playingGarden, cursor = 0;
  let voiceOn = true, narration = null;
  const calls = new Set();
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
  const ready = Promise.all([...Object.values(takes).flat(),'calls'].map(async name => {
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
    volume.connect(mix.garden);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
    source.start(now, begin + cursor);
    playingGarden = { source, volume, started: now };
  }

  if (isWeChat || typeof document !== 'undefined') {
    onAppVisibility(value => {
      visible = value;
      if (!visible) stopCall();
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
      try { mix = createMix(context); } catch {
        const out = context.destination;
        mix = { speech:out, garden:out, forCue:()=>out, underVoice(){}, reset(){} };
      }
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

  function stopCall() {
    for (const call of calls) call.fade(context.currentTime);
    calls.clear();
    mix?.reset();
    narration = null;
  }

  // Keep at most one intelligible call. Finish a nearby syllable, but
  // never build a backlog of obsolete names behind a rapid streak.
  async function nameTile(call, at) {
    if (!call || !voiceOn || !audible()) return;
    const stamp = generation;
    let take = buffers.get('calls');
    if (take?.then) {
      await take;
      take = buffers.get('calls');
    }
    if (!take?.buffer || !voiceOn || stamp !== generation || !audible()) return;
    const now = context.currentTime;
    let start = Math.max(now,at);
    if (narration && narration.end > start) {
      // Replace an unstarted call first. Let the current word finish
      // even when a new pair arrives in less than one spoken syllable.
      if (narration.start > now && narration.end-start > .54) {
        narration.fade(now);
        calls.delete(narration);
        narration = null;
        for (const voice of calls) if (voice.end>now) narration=voice;
      }
      if (narration) start = Math.max(start,narration.end-.052);
    }
    const source = context.createBufferSource(), volume = context.createGain();
    source.buffer = take.buffer;
    const rate = 1 + clamp((start-at)*.36,0,.085);
    source.playbackRate.value = rate;
    // The sprite offsets are absolute, independent of the Foley attack trim.
    volume.gain.value = .79;
    source.connect(volume);
    volume.connect(mix.speech);
    const active = {
      start, end: start + call.duration/rate,
      fade(t) {
        if (volume.gain.setTargetAtTime) volume.gain.setTargetAtTime(0,t,.004);
        else volume.gain.value = 0;
        source.stop(t+.020);
      },
    };
    narration = active;
    calls.add(active);
    mix.underVoice(start,active.end-.055);
    source.onended = () => {
      calls.delete(active);
      if (narration === active) narration = null;
      source.disconnect();
      volume.disconnect();
    };
    source.start(start,call.start,call.duration);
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

  async function play(cue, { x, gain = 1, pitch = 1, jitter = .016, delay = 0, at, resonance } = {}) {
    if (!audible()) return;
    // A quick release belongs to the touch-down. Give a held tile its
    // own light release, then leave the approach to the collision silent.
    if (cue === 'lift' && (!allow('lift', .045) ||
        context.currentTime - (lastStart.get('touch') ?? -Infinity) < .085)) return;
    if (cue === 'shuffle' && !allow('shuffle', .17)) return;
    let name;
    if (!resonance) {
      const group = takes[cue];
      const i = lastTake.get(cue) ?? Math.floor(Math.random() * group.length);
      lastTake.set(cue, (i + 1) % group.length);
      name = group[i];
    }
    const stamp = generation;
    const now = at ?? context.currentTime;
    // A locked mobile device may still report time zero at the first
    // landing. Preserve a gap on the audio timeline even in that case.
    if (cue === 'touch' && now < .035 && !firstImpactAt) firstImpactAt = now + .125;
    const impact = cue === 'rack' || cue === 'pair' || cue === 'crack' || cue === 'ring';
    const when = (impact ? Math.max(now, firstImpactAt) : now) + delay;
    let take = resonance ? {buffer: resonance, offset:0} : buffers.get(name);
    if (take?.then) {
      await take;
      take = buffers.get(name);
    }
    if (!take?.buffer || generation !== stamp || !audible() || context.currentTime - when > .055) return;
    if (!reserve(cue)) return;

    const source = context.createBufferSource(), volume = context.createGain();
    source.buffer = take.buffer;
    source.playbackRate.value = pitch * (1 + (Math.random() - .5) * jitter);
    volume.gain.value = resonance ? gain : level[cue] * gain;
    source.connect(volume);
    const master = mix.forCue(cue);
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

  function playPairImpact({ x, combo = 1, bonus = false, isFinal = false, fractureDelay = .034, call } = {}) {
    if (!audible()) return;
    const t = context.currentTime;
    const rapid = t - (lastStart.get('pair') ?? -Infinity) < .085;
    lastStart.set('pair', t);
    const tier = clamp(combo - 1, 0, 8);
    const gain = (bonus ? .86 : 1) * (rapid ? .72 : 1);
    const pitch = (bonus ? 1.045 : .98) + tier * .016;
    // Keep the hard contact in front. The two short porcelain takes include
    // their own falling chips, with no separate source per visual fragment.
    play('pair', { x, gain, pitch, at: t });
    if (!rapid) {
      if (mix.body) play('pair',{at:t,delay:.004,resonance:mix.body,pitch:.96,gain:isFinal ? 1.22 : .94});
      // A lower, short wooden contact under the ceramic attack.
      play('rack', { x, at: t, pitch: .62, delay: .008,
        gain: gain * (isFinal ? 1.23 : .84 + .041*tier), jitter: .025 });
    }
    play('crack', {
      x, at: t, delay: fractureDelay, pitch: 1 + tier * .004, jitter: .048,
      gain: gain * (rapid ? .58 : bonus ? .75 : 1.22),
    });
    if (!rapid && !bonus && (combo >= 2 || isFinal)) {
      // The recorded bell is near G6. Rise through the pentatonic scale,
      // answering every milestone with a higher, lighter chime.
      const melody = [.444,.5,.594,.667,.75,.89,1,1.123,1.334];
      const note = isFinal ? 1 : melody[(combo-2)%melody.length];
      if (mix.chime) play('ring',{at:t,delay:fractureDelay+.016,resonance:mix.chime,
        pitch:note, gain:.89+.052*tier, jitter:0});
      play('ring', { x, at:t, delay:fractureDelay+.024, pitch:note, gain:1.14+tier*.055, jitter:.002 });
      if (isFinal || combo===3 || combo%5===0) {
        play('ring',{at:t,delay:fractureDelay+.119,pitch:Math.min(1.5,note*1.5),gain:.70,jitter:0});
      }
    }
    if (!bonus) void nameTile(call,t+fractureDelay+.108);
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
    if (mix?.chime) play('ring',{resonance:mix.chime,pitch:[.667,.89,1.334][index],gain:1.12,jitter:0});
    play('ring', { gain: 1.46, pitch: [.667, .89, 1.334][index], jitter: .002 });
    play('rack', { gain: .90, pitch: .84 + index * .103 });
    if (index === 2) play('ring', { delay: .09, pitch: 1, gain: .81, jitter: 0 });
  }

  function playWinFanfare(announce = false) {
    play('win', { jitter: 0, gain: 1 });
    if (announce && audible()) void nameTile(callFor('praise'),context.currentTime+.075);
  }
  function playRecord() {
    play('rack',{gain:.97,pitch:.69,jitter:.008});
    play('touch',{gain:.76,pitch:1.20,delay:.033});
    play('ring',{gain:.95,pitch:1.5,delay:.054,jitter:0});
  }

  function clear(keepGate=false) {
    generation++;
    stopCall();
    firstImpactAt = 0;
    lastStart.clear();
    for (const voice of voices) if (!keepGate || voice.cue!=='gate') voice.fade();
  }

  return {
    ready, unlock, play, playPairImpact, playTouch, playUiTap, playDealTick,
    playRackLand, playBlocked, playFlip, playStarStamp, playWinFanfare, playRecord, clear,
    setVoice(value) {
      voiceOn = value !== false;
      if (!voiceOn) stopCall();
    },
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
