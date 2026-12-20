// Skyward Vale - synthesized sound. No audio files: the engine is two
// detuned oscillators plus filtered noise whose pitch follows throttle
// and airspeed, wind rush follows speed, and every event (ring chime,
// near-miss whoosh, damage thud, stall horn, fanfare) is a small
// WebAudio recipe. M mutes everything.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineNodes = null;
  }

  // Browsers require a user gesture; main calls this on first input.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  }

  startEngine() {
    const ctx = this.ctx;
    const oscA = ctx.createOscillator();
    oscA.type = "sawtooth";
    const oscB = ctx.createOscillator();
    oscB.type = "square";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    oscA.start();
    oscB.start();

    // Wind: looping noise through a bandpass, gain follows airspeed.
    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 780;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.master);
    noise.start();

    this.engineNodes = { oscA, oscB, filter, gain, windGain, windFilter };
  }

  // Called every frame while flying; silent on menus via gain ramp.
  updateEngine(plane, flying) {
    if (!this.ctx || !this.engineNodes) return;
    const t = this.ctx.currentTime;
    const n = this.engineNodes;
    const rpm = plane.engineOut ? 0 : 0.35 + plane.throttle * 0.65;
    const base = 52 + rpm * 88 + plane.speed * 0.12;
    n.oscA.frequency.setTargetAtTime(base, t, 0.08);
    n.oscB.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.08);
    n.filter.frequency.setTargetAtTime(320 + rpm * 720, t, 0.1);
    n.gain.gain.setTargetAtTime(flying && !plane.engineOut ? 0.055 + plane.throttle * 0.05 : 0, t, 0.15);
    const wind = flying ? Math.max(0, (plane.speed - 70) / 220) * 0.11 : 0;
    n.windGain.gain.setTargetAtTime(wind, t, 0.2);
    n.windFilter.frequency.setTargetAtTime(560 + plane.speed * 3.4, t, 0.2);
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, vol, freq, when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  ring(combo) {
    const base = 660 + Math.min(combo, 8) * 55;
    this.tone(base, 0.34, "sine", 0.22);
    this.tone(base * 1.5, 0.42, "sine", 0.16, 0.07);
    this.tone(base * 2, 0.5, "triangle", 0.1, 0.14);
  }

  miss() {
    this.tone(320, 0.3, "triangle", 0.12, 0, 210);
  }

  nearMiss() {
    this.noiseBurst(0.28, 0.2, 2400);
    this.tone(880, 0.18, "sine", 0.08, 0, 1320);
  }

  thud() {
    this.noiseBurst(0.32, 0.5, 320);
    this.tone(72, 0.4, "sine", 0.42, 0, 44);
  }

  stallHorn() {
    this.tone(1180, 0.16, "square", 0.045);
    this.tone(1180, 0.16, "square", 0.045, 0.22);
  }

  thunder() {
    this.noiseBurst(0.9, 0.34, 220);
    this.noiseBurst(0.5, 0.2, 900, 0.05);
  }

  click() {
    this.tone(740, 0.07, "triangle", 0.1);
  }

  fanfare() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => this.tone(f, 0.42, "triangle", 0.16, i * 0.14));
  }

  crash() {
    this.noiseBurst(1.1, 0.6, 420);
    this.tone(96, 1.0, "sawtooth", 0.24, 0, 34);
  }
}
