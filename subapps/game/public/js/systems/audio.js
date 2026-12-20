/**
 * Module 18 — Spatial Environmental & UI Audio System (Web Audio API)
 * Synthesizes footsteps, rain/wind ambience, city traffic hum, doors, ATM beeps, and phone chimes.
 */

export function createAudioSystem() {
  let ctx = null;
  let masterGain = null;
  let rainGain = null;
  let trafficGain = null;
  let enabled = true;
  let volume = 0.45;
  let noiseBuf = null;

  function ensureInit() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? volume : 0;
      masterGain.connect(ctx.destination);

      // Shared white-noise buffer for rain & footsteps
      const sampleRate = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Continuous Rain Loop
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = "bandpass";
      rainFilter.frequency.value = 1850;
      rainFilter.Q.value = 0.65;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(masterGain);
      rainSrc.start();

      // Subtle Urban City Ambience
      const citySrc = ctx.createBufferSource();
      citySrc.buffer = noiseBuf;
      citySrc.loop = true;
      const cityFilter = ctx.createBiquadFilter();
      cityFilter.type = "lowpass";
      cityFilter.frequency.value = 260;
      trafficGain = ctx.createGain();
      trafficGain.gain.value = 0.035;
      citySrc.connect(cityFilter);
      cityFilter.connect(trafficGain);
      trafficGain.connect(masterGain);
      citySrc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function unlock() {
    if (ensureInit() && ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }

  function updateAmbience(rainIntensity, indoors) {
    if (!ctx || !rainGain || !trafficGain) return;
    const now = ctx.currentTime;
    const targetRain = rainIntensity * (indoors ? 0.04 : 0.16);
    const targetTraffic = indoors ? 0.008 : 0.038;
    rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    trafficGain.gain.setTargetAtTime(targetTraffic, now, 0.25);
  }

  function playFootstep(indoors = false, wet = false) {
    if (!enabled || !ctx || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = wet ? 1400 : indoors ? 520 : 880;
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (wet ? 0.11 : 0.075));
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  function playTone(freq = 660, dur = 0.08, type = "sine", gainVal = 0.12) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  return {
    unlock,
    updateAmbience,
    playFootstep,
    playDoor: () => {
      playTone(190, 0.07, "triangle", 0.16);
      setTimeout(() => playTone(135, 0.09, "triangle", 0.12), 55);
    },
    playPhoneChime: () => {
      playTone(784, 0.08, "sine", 0.09);
      setTimeout(() => playTone(1046, 0.12, "sine", 0.09), 75);
    },
    playAtmBeep: () => playTone(1180, 0.06, "square", 0.045),
    playPaymentSuccess: () => {
      playTone(587, 0.08, "sine", 0.1);
      setTimeout(() => playTone(880, 0.14, "sine", 0.11), 80);
    },
    setEnabled: (val) => {
      enabled = Boolean(val);
      if (masterGain && ctx) masterGain.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.05);
    },
    setVolume: (v) => {
      volume = Math.max(0, Math.min(1, v));
      if (masterGain && ctx && enabled) masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
    },
    getConfig: () => ({ enabled, volume }),
  };
}
