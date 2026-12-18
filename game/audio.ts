// Tiny synthesized sound-effect engine (WebAudio, no assets).
class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  volume = 0.6;

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.2, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master || this.volume <= 0) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur: number, vol = 0.2, freq = 1200, delay = 0) {
    if (!this.ctx || !this.master || this.volume <= 0) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t0);
  }

  mine() {
    this.noise(0.06, 0.18, 900 + Math.random() * 500);
  }
  breakBlock() {
    this.noise(0.18, 0.3, 1800);
    this.tone(120, 0.12, "triangle", 0.15, 60);
  }
  place() {
    this.tone(260, 0.07, "triangle", 0.2, 180);
    this.noise(0.04, 0.1, 700);
  }
  jump() {
    this.tone(220, 0.1, "square", 0.05, 420);
  }
  land() {
    this.noise(0.08, 0.12, 500);
  }
  hurt() {
    this.tone(260, 0.25, "sawtooth", 0.2, 70);
  }
  hit() {
    this.noise(0.08, 0.25, 2200);
    this.tone(180, 0.08, "square", 0.12, 90);
  }
  pickup() {
    this.tone(700, 0.07, "sine", 0.15, 1100);
  }
  eat() {
    for (let i = 0; i < 3; i++) this.noise(0.07, 0.2, 1500, i * 0.12);
  }
  craft() {
    this.tone(660, 0.1, "triangle", 0.2);
    this.tone(990, 0.16, "triangle", 0.2, undefined, 0.09);
  }
  groan() {
    this.tone(90 + Math.random() * 20, 0.5, "sawtooth", 0.1, 55);
  }
  splash() {
    this.noise(0.25, 0.2, 1000);
  }
  die() {
    this.tone(300, 0.8, "sawtooth", 0.25, 40);
  }
  click() {
    this.tone(500, 0.04, "square", 0.08);
  }
}

export const sfx = new Sfx();
