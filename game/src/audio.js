// Synthesized WebAudio sounds: no audio files, everything is oscillators
// and filtered noise shaped per event. The context starts on the first
// user gesture, as browsers require, and M mutes the master gain.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(gain || 0.2, t0);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(env).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 800;
    const env = ctx.createGain();
    env.gain.value = gain || 0.15;
    src.connect(filter).connect(env).connect(master);
    src.start(t0);
  }

  const sounds = {
    step() { noise(0.05, 0.05, 500); },
    bump() { tone(90, 0.12, 'sine', 0.22, 55); noise(0.06, 0.08, 300); },
    marker() { tone(660, 0.09, 'triangle', 0.16, 880); },
    locked() { tone(180, 0.14, 'square', 0.08, 140); tone(150, 0.16, 'square', 0.08, 120, 0.13); },
    key() {
      tone(1175, 0.16, 'triangle', 0.2);
      tone(1568, 0.22, 'triangle', 0.2, null, 0.1);
      tone(2093, 0.3, 'sine', 0.16, null, 0.2);
    },
    gem() { tone(1568, 0.14, 'sine', 0.18, 2349); },
    gate() {
      tone(110, 0.7, 'sawtooth', 0.1, 82);
      noise(0.6, 0.1, 420);
      tone(392, 0.3, 'triangle', 0.14, null, 0.45);
      tone(523, 0.4, 'triangle', 0.14, null, 0.6);
    },
    clear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.2, null, i * 0.13));
    },
    victory() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
        tone(f, 0.42, 'triangle', 0.22, null, i * 0.16));
      noise(1.2, 0.05, 2400, 0.2);
    },
    nextlevel() { tone(440, 0.18, 'triangle', 0.16, 587); },
  };

  return {
    unlock: ensure,
    play(name) {
      if (sounds[name]) sounds[name]();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
