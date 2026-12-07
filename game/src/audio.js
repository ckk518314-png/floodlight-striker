// Synthesized match audio: whistle, kicks, crowd and rain, all WebAudio.
export class MatchAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainGain = null;
    this.crowdGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startRain();
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  noiseBuffer(seconds = 2) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // pinkish
      data[i] = last * 1.6;
    }
    return buf;
  }

  loopedNoise(filterType, freq, gainValue) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    return gain;
  }

  startRain() { this.rainGain = this.loopedNoise("highpass", 1400, 0.028); }
  startCrowdBed() { this.crowdGain = this.loopedNoise("bandpass", 520, 0.020); }

  crowdSwell(amount = 1) {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    const g = this.crowdGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.02 + 0.16 * amount, t + 0.18);
    g.exponentialRampToValueAtTime(0.022, t + 2.6);
  }

  tone(freq, dur, type = "sine", gainValue = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  thump(power = 0.5) {
    if (!this.ctx) return;
    this.tone(120 + power * 60, 0.13, "sine", 0.10 + power * 0.16, 48);
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05 + power * 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  whistle(blasts = 1) {
    if (!this.ctx) return;
    for (let i = 0; i < blasts; i++) {
      const start = this.ctx.currentTime + i * 0.34;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.value = 2350;
      lfo.frequency.value = 38;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(osc.frequency);
      const dur = blasts > 1 && i === blasts - 1 ? 0.55 : 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.03);
      gain.gain.setValueAtTime(0.055, start + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(this.master);
      osc.start(start); lfo.start(start);
      osc.stop(start + dur + 0.02); lfo.stop(start + dur + 0.02);
    }
  }

  postPing() { this.tone(1560, 0.5, "triangle", 0.09, 1180); }
  saveThud() { this.thump(0.85); this.crowdSwell(0.45); }
  goalRoar() {
    this.crowdSwell(1);
    this.whistle(1);
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.34, "triangle", 0.07), i * 110));
  }
  uiClick() { this.tone(880, 0.07, "triangle", 0.05, 660); }
}
