// All sound is synthesised with WebAudio: a puttering radial engine, wind
// over the wings, rain on the canopy, and little brass-band chimes for the
// post. No audio files, nothing to download.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let rainGain = null;
  let muted = false;

  function noiseBuffer() {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // brownish, for wind and rain
      data[i] = last * 2.4;
    }
    return buffer;
  }

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 520;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineSub = ctx.createOscillator();
    engineSub.type = 'square';
    engineSub.frequency.value = 31;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    engineOsc.connect(engineFilter);
    engineSub.connect(subGain);
    subGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineSub.start();
    audio.engineSub = engineSub;

    const noise = noiseBuffer();
    const windSource = ctx.createBufferSource();
    windSource.buffer = noise;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();

    const rainSource = ctx.createBufferSource();
    rainSource.buffer = noise;
    rainSource.loop = true;
    rainSource.playbackRate.value = 1.7;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1800;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSource.start();
  }

  function tone(freq, delay, length, type, volume, slideTo) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume || 0.22, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + length + 0.05);
  }

  function thump(volume, freq) {
    tone(freq || 68, 0, 0.32, 'sine', volume || 0.5, 34);
  }

  const audio = {
    engineSub: null,
    start,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    // Continuous beds, called every frame with the flight state.
    update(plane, palette, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const rpm = plane.engineOn ? 0.35 + plane.throttle * 0.85 : 0.08;
      engineOsc.frequency.setTargetAtTime(58 + rpm * 74, t, 0.08);
      if (audio.engineSub) audio.engineSub.frequency.setTargetAtTime(29 + rpm * 37, t, 0.08);
      engineGain.gain.setTargetAtTime(flying && plane.engineOn ? 0.05 + plane.throttle * 0.075 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed * 0.0016) : 0, t, 0.15);
      rainGain.gain.setTargetAtTime(flying && palette.rain ? 0.11 : 0, t, 0.4);
    },
    ring(centreRatio) {
      tone(784, 0, 0.35, 'triangle', 0.24);
      tone(1175, 0.07, 0.4, 'triangle', 0.22);
      if (centreRatio > 0.72) tone(1568, 0.14, 0.55, 'triangle', 0.24);
    },
    fuelRing() {
      tone(523, 0, 0.3, 'triangle', 0.22);
      tone(659, 0.08, 0.3, 'triangle', 0.22);
      tone(784, 0.16, 0.45, 'triangle', 0.24);
    },
    drop() { tone(900, 0, 0.5, 'sine', 0.1, 320); },
    splash() { thump(0.22, 120); tone(340, 0.02, 0.25, 'sine', 0.1, 140); },
    deckHit() {
      thump(0.4, 92);
      tone(659, 0.05, 0.35, 'triangle', 0.22);
      tone(988, 0.13, 0.5, 'triangle', 0.22);
    },
    landing(hard) {
      thump(hard ? 0.6 : 0.34, 58);
      if (!hard) {
        tone(587, 0.1, 0.4, 'triangle', 0.2);
        tone(880, 0.2, 0.55, 'triangle', 0.2);
      }
    },
    bounce() { thump(0.55, 52); },
    crash() {
      thump(0.8, 44);
      tone(160, 0, 0.8, 'sawtooth', 0.18, 40);
    },
    stallWarn() { tone(1180, 0, 0.14, 'square', 0.07); },
    skim() { tone(1047, 0, 0.22, 'sine', 0.13); tone(1319, 0.06, 0.3, 'sine', 0.12); },
    fanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.5, 'triangle', 0.24));
    },
    click() { tone(880, 0, 0.08, 'triangle', 0.14); },
  };
  return audio;
}
