/**
 * Procedural retro WebAudio sound synthesizer ($0, zero external audio assets).
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  _tone(freqStart, freqEnd, dur, type = "square", gainPeak = 0.08) {
    if (this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
      }
      gain.gain.setValueAtTime(gainPeak, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (_) {}
  }

  jump() {
    this._tone(220, 440, 0.11, "triangle", 0.09);
  }

  breakBlock() {
    this._tone(190, 75, 0.09, "square", 0.08);
  }

  placeBlock() {
    this._tone(260, 340, 0.07, "triangle", 0.09);
  }

  portal() {
    this._tone(330, 660, 0.22, "sine", 0.1);
  }

  tick() {
    this._tone(740, 620, 0.05, "square", 0.05);
  }

  boom() {
    this._tone(130, 35, 0.35, "sawtooth", 0.16);
  }

  win() {
    if (this.muted || !this.ctx) return;
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this._tone(f, f * 1.02, 0.14, "triangle", 0.09), idx * 85);
    });
  }
}
