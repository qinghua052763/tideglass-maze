// Tiny WebAudio synth: bubbles, pearl chimes and the sunken bell. No audio files.
export class TideAudio {
  constructor() { this.ctx = null; this.enabled = true; }
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur = 0.12, type = 'sine', gain = 0.05, slide = 0) {
    if (!this.enabled) return;
    this.wake();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  step() { this.tone(180 + Math.random() * 60, 0.05, 'sine', 0.012, 90); }
  bump() { this.tone(95, 0.09, 'triangle', 0.035, -30); }
  pearl(n = 0) { this.tone(880 + n * 70, 0.16, 'sine', 0.045); this.tone(1320 + n * 70, 0.2, 'sine', 0.025); }
  key() { [660, 880, 1174].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.04), i * 70)); }
  gate() { this.tone(220, 0.35, 'sawtooth', 0.02, 220); }
  bubble() { this.tone(420, 0.18, 'sine', 0.04, 520); }
  tide() { this.tone(300, 0.22, 'sine', 0.03, -160); }
  bell() { [523, 784, 1046, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.55, 'sine', 0.055), i * 180)); }
  lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.04), i * 160)); }
}
