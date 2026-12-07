// LANTERN CUP — every sound is synthesized with WebAudio: no audio files,
// no network, nothing to load. Each effect is a short envelope over an
// oscillator or filtered noise. Safe to call before any user gesture: the
// context is created lazily and every call is guarded.

export function createSounds() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function resume() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    resume();
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'bandpass') {
    const c = ensure();
    if (!c || muted) return;
    resume();
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  function startCrowdBed() {
    const c = ensure();
    if (!c || crowdNodes) return;
    const len = c.sampleRate * 2;
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.4;
    const gain = c.createGain();
    gain.gain.value = 0.0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    crowdNodes = { gain };
  }

  return {
    unlock() { resume(); startCrowdBed(); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() { return muted; },

    /** A boot hitting the ball: low thump, louder with power. */
    kick(power = 0.5) {
      tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.45, 55);
      noise(0.05, 0.12 + power * 0.2, 900, 'lowpass');
    },
    /** A short pass: soft tick. */
    pass() {
      tone(320, 0.06, 'triangle', 0.16, 180);
    },
    /** Ball bouncing off a post: metallic ping. */
    post() {
      tone(1180, 0.22, 'square', 0.1, 900);
      tone(1760, 0.16, 'sine', 0.08, 1400);
    },
    /** The ball hitting the ground after a high ball. */
    bounce() {
      noise(0.05, 0.1, 500, 'lowpass');
    },
    /** Referee's whistle: one blast, or two for full time. */
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i++) {
        const delay = i * 0.32;
        setTimeout(() => tone(2350, 0.28, 'square', 0.1, 2250), delay * 1000);
        setTimeout(() => tone(2450, 0.28, 'sine', 0.06, 2350), delay * 1000);
      }
    },
    /** The crowd erupts: a noise swell plus a goal horn. */
    cheer() {
      noise(1.6, 0.5, 1100);
      noise(1.2, 0.3, 2400);
      tone(392, 0.9, 'sawtooth', 0.1, 392);
      tone(494, 0.9, 'sawtooth', 0.08, 494);
      tone(587, 0.7, 'sawtooth', 0.07, 587);
    },
    /** A small groan when the crowd's team concedes. */
    groan() {
      noise(0.9, 0.22, 500);
      tone(220, 0.7, 'sawtooth', 0.05, 160);
    },
    /** UI click on menus. */
    click() {
      tone(660, 0.05, 'triangle', 0.12, 520);
    },
    /** Crowd bed follows the excitement level 0..1 (call every frame). */
    crowdBed(level) {
      if (!crowdNodes || muted) return;
      const target = 0.02 + level * 0.05;
      crowdNodes.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    },
  };
}
