import { isWeChat, onAppVisibility } from './platform.js';
import { callFor } from './jade-calls.js';
import { fractureGapMs, isSlam } from './jade-pair.js';

// Short, close-miked Foley, generated locally with Stable Audio 3 Medium.
// The original transients supply the close contact for each material.
const takes = {
  gate: ['gate'],
  touch: ['touch-a', 'touch-b'], lift: ['lift', 'lift-b'],
  rack: ['rack-a', 'rack-b'], pair: ['pair-a', 'pair-b', 'pair-c', 'pair-d'],
  crack: ['crack-a', 'crack-b'], ring: ['ring'], shuffle: ['shuffle'], win: ['win'],
};
const level = { gate: .34, touch: .37, lift: .34, rack: .65, pair: 1.20, crack: .61, ring: .24, shuffle: .46, win: .39 };
const priority = { gate: 4, touch: 0, lift: 1, rack: 2, pair: 3, crack: 2, ring: 1, shuffle: 1, win: 4,
  weight: 3, detail: 1, air: 1, seal: 4, finish: 3 };
const polyphony = { crack: 3, ring: 2, pair: 3, shuffle: 1, win: 1, weight: 3, detail: 4, air: 3, seal: 3 };
const transitions = new Set(['enter','home','next','restart']);
const cooldown = { windup:.18, relief:.35, danger:.6, loss:.72, tally:.6, settle:.4, reward:.16, revive:.5 };
const textureBus = { body:'weight', weight:'weight', draw:'air', release:'air', chips:'detail', tally:'detail', finish:'finish' };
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

// Pre-render the little sounds between contacts. A whole spray of chips is
// one source, even on a phone. No oscillators or JS timers per particle.
function makeTextures(ctx) {
  if (!ctx.createBuffer) return {};
  const rate = ctx.sampleRate, tau = Math.PI*2;
  // Keep a repeatable noise floor independent of the deal's random stream.
  let seed = 2913;
  function noise() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function bake(length, sample) {
    const b = ctx.createBuffer(1, Math.ceil(rate*length), rate);
    const data = b.getChannelData(0);
    for (let i=0; i<data.length; i++) {
      const t = i/rate;
      data[i] = sample(t,t/length)*Math.min(1,t*650,(length-t)*110);
    }
    return b;
  }
  const body = bake(.094, t =>
    .26*Math.sin(tau*(196*t+.96*(1-Math.exp(-t*162))))*Math.exp(-t*56)
    + .14*Math.sin(tau*438*t)*Math.exp(-t*76));
  const weight = bake(.155, t => {
    const phase = tau*(87*t+1.5*(1-Math.exp(-t*94)));
    return (.34*Math.sin(phase) + .15*Math.sin(phase*2.08))*Math.exp(-t*27);
  });

  // Band-limited rush, dark at the start of the draw and bright as it
  // closes. The opposite gesture vents the pressure at the perimeter.
  function silk(draw) {
    let low = 0, high = 0;
    const cutoff = 1-Math.exp(-tau*190/rate);
    return bake(draw ? .265 : .206, (_,u) => {
      const a = draw ? u : 1-u;
      const edge = 1-Math.exp(-tau*(530+3100*a*a)/rate);
      low += edge*(noise()*2-1-low);
      high += cutoff*(low-high);
      return (low-high)*a*a*Math.min(1,(1-a)*10);
    });
  }
  // Damped impacts scatter irregularly on ceramic. On the score wheel
  // the intervals instead open out as the wheel slows down.
  function grains(wheel) {
    const length = wheel ? .56 : .226;
    const count = wheel ? 12 : 21;
    const b = ctx.createBuffer(1,Math.ceil(length*rate),rate);
    const out = b.getChannelData(0);
    for (let i=0; i<count; i++) {
      const p = i/count, dt = wheel ? .4*p+.6*p*p : p**1.75;
      const first = Math.floor(rate*(dt*(length-.018)+noise()*.004));
      const f = (wheel ? 770 : 1820)*(1+noise()*.55);
      const amplitude = (wheel ? .34 : .32*(1-p*.8))*(.55+.45*noise());
      const decay = wheel ? 304 : 472;
      for (let j=first; j<Math.min(first+.019*rate,out.length); j++) {
        const t = (j-first)/rate, phase = tau*f*t;
        out[j] += amplitude*Math.exp(-t*decay)*Math.min(1,5300*t)*
          (.52*Math.sin(phase)+.34*Math.sin(phase*2.31)+(noise()-.5)*.86);
      }
    }
    return b;
  }
  // Give the results screen a single warm decay in the register below
  // the victory sample. This layer is never triggered by a tile match.
  const finish = ctx.createBuffer(1,Math.ceil(rate*1.24),rate);
  const data = finish.getChannelData(0);
  for (const [hz,amp,decay] of [[263,.09,3.6],[394,.076,3],[526.8,.061,4],[659,.044,4.7],[788,.03,6.2]]) {
    const w = tau*hz/rate, r = Math.exp(-decay/rate), a = 2*r*Math.cos(w);
    let y1 = 0, y2 = -amp*Math.sin(w)/r;
    for (let i=0;i<data.length;i++) {
      const y = a*y1 - r*r*y2;
      y2 = y1;
      y1 = y;
      data[i] += y*Math.min(1,i/(rate*.021),(data.length-i)/(rate*.15));
    }
  }
  return {body,weight,draw:silk(true),release:silk(false),chips:grains(false),tally:grains(true),finish};
}

// Keep the first porcelain strike dry. Lower the trailing effects and
// garden under the centred voice, using the same audio clock throughout.
function createMix(ctx,textures) {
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
  const tails = bus(2600,-2,.82);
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
    speech, garden, textures,
    forCue(cue) {
      if (cue === 'pair' || cue === 'rack' || cue === 'crack') return hits;
      if (cue === 'ring' || cue === 'win' || cue === 'finish') return bell;
      if (cue === 'air' || cue === 'detail') return tails;
      return out;
    },
    underVoice(start,end) {
      envelope(garden,.38,start,end);
      envelope(bell,.52,start,end);
      envelope(tails,.56,start,end);
    },
    reset() {
      for (const bus of [garden,bell,tails]) {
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
  let decoder = primed, textures;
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
  })).then(() => {
    // Use the loading screen rather than the first press for synthesis
    // when an audio device or offline decoder is available.
    if (decoder && !mix) {
      try { textures = makeTextures(decoder); } catch {}
    }
    decoder = null;
  });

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
      if (!visible) clear();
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
      if (!textures) {
        try { textures = makeTextures(context); } catch {}
      }
      try { mix = createMix(context,textures); } catch {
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
    return enabled && visible && context && (context.state === 'running' || waking) &&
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

  async function play(cue, { x, gain = 1, pitch = 1, jitter = .016, delay = 0, at, resonance, transition = false } = {}) {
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
        const width = cue === 'air' || cue === 'detail' ? .62 : .32;
        pan.pan.value = clamp(x / Math.max(1, getWidth()) - .5, -width, width);
        pan.connect(master);
      } catch { pan = null; }
    }
    volume.connect(pan || master);

    const voice = {
      cue, transition: transition || cue === 'gate',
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

  // Anchor every layer to one clock tick. The last arguments give delay
  // in seconds and horizontal offset as a fraction of the screen width.
  function layers(x, at, transition = false) {
    const width = getWidth();
    return (name, gain, pitch = 1, delay = 0, offset = 0, jitter = .016) => {
      const resonance = mix.textures?.[name];
      if (textureBus[name] && !resonance) return;
      const position = offset ? (x ?? width*.5) + offset*width : x;
      play(transition && resonance ? 'seal' : textureBus[name] ?? name,
        {at, x:position, gain, pitch, delay, jitter, resonance, transition});
    };
  }

  function playPairImpact({ x, combo = 1, bonus = false, isFinal = false, rescue = false, fractureDelay = .034, call } = {}) {
    if (!audible()) return;
    const t = context.currentTime;
    const rapid = t - (lastStart.get('pair') ?? -Infinity) < .085;
    lastStart.set('pair', t);
    const slam = isSlam(combo,bonus,isFinal);
    const gain = (bonus && !isFinal ? .78 : 1) * (rapid ? .72 : 1);
    const add = layers(x,t);
    const build = bonus ? 0 : clamp((combo-1)/3,0,1);
    // Chain intensity comes from extra mass, splinters and stereo width.
    // On a milestone, the two fractures become one centre strike.
    const span = .105+.087*build;
    add('pair',gain*(slam ? 1.05 : .86+.09*build),slam ? .935 : 1);
    if (!rapid) {
      add('body',gain*(slam ? 1.23 : .8+.19*build),slam ? .89 : .99,.004);
      add('rack',gain*(slam ? 1.18 : .78+.16*build),slam ? .56 : .68,.008,0,.025);
    }
    add('crack',gain*(rapid ? .62 : slam ? 1.38 : 1.03),1,fractureDelay,slam ? 0 : span,.042);
    if (!rapid && (!bonus || isFinal)) {
      if (slam) {
        add('weight',isFinal ? 1.2 : .98,.92,fractureDelay-.01);
        add('touch',.81,.88,fractureDelay+.065);
        // Send the recoil wide in two unequal bursts so the phone mono
        // downmix still has a clear double bounce.
        add('release',.48,.77,fractureDelay,-.6);
        add('release',.38,1.06,fractureDelay+.019,.6);
        add('chips',.88,.85,fractureDelay+.018,-.5,.082);
        add('chips',.66,1.09,fractureDelay+.054,.5,.075);
      } else {
        const second = fractureDelay+fractureGapMs/1000;
        add('crack',.76,.94,second,-span,.045);
        if (rescue || combo >= 2) {
          add('chips',rescue ? .93 : .32+build*.38,1,second-.014,-span,.13);
          add('release',rescue ? .37 : .13+build*.1,1.4,fractureDelay,span);
        }
        if (rescue || combo >= 3) add('weight',rescue ? .88 : .56,1.11,second);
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
    if (!allow('blocked', .13)) return;
    const add = layers(x,context.currentTime);
    add('rack',.63,.63);
    add('body',.52,.76,.006);
    add('touch',.49,.62,.065);
  }

  function playFlip(x) {
    if (!allow('flip',.05)) return;
    play('lift', { x, pitch: .8 });
    play('touch', { x, delay: .063, pitch: 1.06 });
  }

  function playScene(cue,x) {
    if (!allow('scene:'+cue,cooldown[cue] ?? .075)) return;
    const add = layers(x,context.currentTime,transitions.has(cue));
    switch (cue) {
      // The gate latch in the recording lands at 310 ms. Arrange the
      // reveal behind it, keeping these tails alive across a new deal.
      case 'enter':
        add('release',.28,.68,.33);
        add('rack',.63,.88,.36,-.19);
        add('chips',.38,.72,.413,.21);
        break;
      case 'home':
        add('body',.75,.85,.331);
        add('release',.27,.54,.36);
        add('touch',.74,.87,.495);
        break;
      case 'next':
        add('chips',.41,.77,.345,-.32);
        add('rack',.68,1,.423,.22);
        add('release',.34,.83,.448,.31);
        break;
      case 'restart':
        add('rack',.71,.72,.345);
        add('shuffle',.66,1.21,.391);
        break;
      case 'open':
        add('release',.22,1.18,.009);
        add('touch',.77,.87,.089);
        break;
      case 'close':
        add('draw',.24,2.52);
        add('rack',.41,.76,.102);
        break;
      case 'levels':
        add('release',.22,.9,.01,-.3);
        add('touch',.72,.84,.126,-.16);
        add('touch',.58,.98,.166,.18);
        break;
      case 'album':
        add('release',.23,.81,.01);
        add('chips',.32,.64,.045);
        add('rack',.44,.95,.172);
        break;
      case 'page':
        add('draw',.28,2.19,0,-.17);
        add('release',.19,1.79,.103,.17);
        add('touch',.57,.83,.126);
        break;
      case 'select':
        add('body',.48,1.34,.012);
        add('touch',.78,1.22,.062);
        break;
      case 'on':
        add('touch',.92,1.13,.032);
        add('touch',.47,.93,.063);
        break;
      case 'off':
        add('rack',.46,.79,.036);
        break;
      case 'hint':
        add('draw',.21,2.27);
        add('touch',1.02,1.16,.111,-.24);
        add('touch',.88,1.09,.202,.24);
        break;
      case 'undo':
        add('draw',.31,1.39,.015);
        add('touch',.67,.86,.186);
        break;
      case 'windup':
        add('draw',.48,1,0,0,0);
        add('touch',.62,.7,.01);
        break;
      case 'danger':
        // The third tile has already supplied the first dry knock.
        add('body',1,.74);
        if (context.currentTime - (lastStart.get('rack') ?? -Infinity) > .045) add('rack',.73,.66);
        add('weight',.78,1.27,.134);
        add('rack',.51,.61,.138);
        break;
      case 'relief':
        add('release',.27,1.08);
        add('chips',.46,1.08,.032);
        break;
      case 'loss':
        add('rack',.92,.73,.01,-.19);
        add('release',.29,.51,.073);
        add('rack',.7,.55,.138,.13);
        add('weight',.96,.8,.304);
        add('touch',.72,.66,.318);
        break;
      case 'revive':
        add('draw',.37,1.1);
        add('shuffle',.86,1.06,.077);
        add('rack',.87,.95,.227);
        add('chips',.69,.83,.248);
        break;
      case 'reward':
        add('chips',.64,.81,.024);
        add('touch',.77,1.09,.108);
        add('release',.23,1.11,.12);
        break;
      case 'tally':
        if (mix.textures?.tally) add('tally',.86,1,0,0,0);
        else for (const delay of [.01,.19,.45]) add('touch',.52,.8,delay);
        break;
      case 'settle':
        add('body',.76,.93);
        add('touch',1,1.03,.004);
        add('finish',.86,1,.024,0,0);
        break;
    }
  }

  function playStarStamp(index) {
    if (!allow('star:'+index,.2)) return;
    const add = layers(getWidth()*(.29+.21*index),context.currentTime);
    add('rack',.75+index*.14,.89);
    add('body',.63+index*.12,.98,.005);
    add('touch',.87,1.08,.014);
    add('chips',.38+index*.11,1.09,.028);
    if (index === 2) add('ring',.68,1,.042,0,0);
  }

  function playWinFanfare(announce = false) {
    if (!allow('win',.6)) return;
    const at = context.currentTime;
    const add = layers(undefined,at);
    add('win',1.1,1,0,0,0);
    add('weight',.79,.87);
    add('release',.32,.65,.013,-.39);
    add('chips',.62,.76,.023,.39);
    if (announce) void nameTile(callFor('praise'),at+.075);
  }
  function playRecord() {
    if (!allow('record',.46)) return;
    const add = layers(undefined,context.currentTime);
    add('rack',1.03,.69);
    add('body',1.01,.82,.008);
    add('touch',.79,1.20,.033);
    add('chips',.77,.73,.056,-.31);
    add('release',.29,.57,.09,.31);
  }

  function clear(keepGate=false) {
    generation++;
    stopCall();
    firstImpactAt = 0;
    lastStart.clear();
    for (const voice of voices) if (!keepGate || !voice.transition) voice.fade();
  }

  return {
    ready, unlock, play, playScene, playPairImpact, playTouch, playUiTap, playDealTick,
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
