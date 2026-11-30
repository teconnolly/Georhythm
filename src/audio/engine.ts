export const SOUNDS = [
  { id: 'click', label: 'Click' },
  { id: 'beep', label: 'Beep' },
  { id: 'wood', label: 'Wood' },
  { id: 'cowbell', label: 'Cowbell' },
  { id: 'rim', label: 'Rim' },
  { id: 'clave', label: 'Clave' },
] as const;

export type SoundId = (typeof SOUNDS)[number]['id'];

const LAYER_FREQS = [880, 660, 520, 440];
const LAYER_GAINS = [0.22, 0.18, 0.15, 0.13];

export class RhythmEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private originTime = 0;
  private playing = false;
  private volume = 0.7;
  private scheduleAhead = 0.12;
  private lookaheadMs = 25;
  private onTick: ((phase: number, elapsed: number) => void) | null = null;
  private phaseRaf: number | null = null;

  private bpm = 120;
  private layers: number[] = [3, 2];
  private mode: 'polyrhythm' | 'polymeter' = 'polyrhythm';
  private pattern: number[] | null = null;
  private duo: { upper: number[]; lower: number[] } | null = null;
  private subdivision = 4;
  private patternIndex = 0;
  private pulseIndex = 0;
  private sound: SoundId = 'click';
  private noiseBuffer: AudioBuffer | null = null;

  async ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  setSound(id: SoundId) {
    this.sound = id;
  }

  setOnTick(cb: ((phase: number, elapsed: number) => void) | null) {
    this.onTick = cb;
  }

  configurePolyrhythm(bpm: number, layers: number[], mode: 'polyrhythm' | 'polymeter') {
    this.bpm = bpm;
    this.layers = layers.filter((n) => n >= 1 && n <= 21);
    this.mode = mode;
    this.pattern = null;
    this.duo = null;
  }

  configurePattern(bpm: number, steps: number[], subdivision: number) {
    this.bpm = bpm;
    this.pattern = steps;
    this.subdivision = Math.max(1, subdivision);
    this.layers = [steps.length];
    this.mode = 'polyrhythm';
    this.duo = null;
  }

  /** Two voices in one bar. Step values: 0 rest, 1 note, 2 accent. */
  configureIndependence(bpm: number, upper: number[], lower: number[]) {
    this.bpm = bpm;
    this.duo = { upper: upper.slice(), lower: lower.slice() };
    this.pattern = null;
    this.layers = [Math.max(1, upper.length), Math.max(1, lower.length)];
    this.mode = 'polyrhythm';
  }

  isPlaying() {
    return this.playing;
  }

  async start() {
    await this.ensure();
    if (this.playing || !this.ctx) return;
    this.playing = true;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.originTime = this.nextNoteTime;
    this.patternIndex = 0;
    this.pulseIndex = 0;
    this.scheduler();
    this.timer = window.setInterval(() => this.scheduler(), this.lookaheadMs);
    this.animatePhase();
  }

  stop() {
    this.playing = false;
    if (this.timer != null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.phaseRaf != null) {
      cancelAnimationFrame(this.phaseRaf);
      this.phaseRaf = null;
    }
    this.onTick?.(0, 0);
  }

  /** Soft-restart timing origin so tempo/layer edits stay aligned while playing */
  reanchor() {
    if (!this.playing || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.originTime = this.nextNoteTime;
    this.patternIndex = 0;
    this.pulseIndex = 0;
  }

  getCycleDuration(): number {
    if (this.duo) {
      return (60 / this.bpm) * Math.max(1, this.duo.upper.length);
    }
    if (this.pattern) {
      return (this.pattern.length * 60) / this.bpm / this.subdivision;
    }
    if (this.mode === 'polymeter') {
      return this.lcmAll(this.layers) * (60 / this.bpm);
    }
    return (60 / this.bpm) * (this.layers[0] || 4);
  }

  private animatePhase() {
    const loop = () => {
      if (!this.playing || !this.ctx) return;
      const elapsed = Math.max(0, this.ctx.currentTime - this.originTime);
      this.onTick?.(this.computePhase(this.ctx.currentTime), elapsed);
      this.phaseRaf = requestAnimationFrame(loop);
    };
    this.phaseRaf = requestAnimationFrame(loop);
  }

  private computePhase(now: number): number {
    const cycleDur = this.getCycleDuration();
    if (cycleDur <= 0) return 0;
    const elapsed = now - this.originTime;
    return (((elapsed % cycleDur) + cycleDur) % cycleDur) / cycleDur;
  }

  private scheduler() {
    if (!this.ctx || !this.playing) return;
    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAhead) {
      if (this.duo) {
        this.scheduleDuo(this.nextNoteTime);
      } else if (this.pattern) {
        this.schedulePatternHit(this.nextNoteTime);
      } else if (this.mode === 'polymeter') {
        this.schedulePolymeter(this.nextNoteTime);
      } else {
        this.schedulePolyrhythm(this.nextNoteTime);
      }
    }
  }

  private scheduleDuo(start: number) {
    if (!this.duo) return;
    const cycleDur = (60 / this.bpm) * Math.max(1, this.duo.upper.length);
    this.playVoice(start, cycleDur, this.duo.upper, 0);
    this.playVoice(start, cycleDur, this.duo.lower, 1);
    this.nextNoteTime = start + cycleDur;
  }

  private playVoice(start: number, cycleDur: number, steps: number[], layer: number) {
    if (steps.length === 0) return;
    const step = cycleDur / steps.length;
    steps.forEach((val, i) => {
      if (val <= 0) return;
      this.playClick(start + i * step, layer, val >= 2, val >= 2 ? 1.15 : 0.8);
    });
  }

  private schedulePolyrhythm(start: number) {
    const cycleDur = (60 / this.bpm) * (this.layers[0] || 4);

    this.layers.forEach((div, layer) => {
      const step = cycleDur / div;
      for (let i = 0; i < div; i++) {
        this.playClick(start + i * step, layer, i === 0);
      }
    });

    this.nextNoteTime = start + cycleDur;
  }

  private schedulePolymeter(time: number) {
    const pulseDur = 60 / this.bpm;

    this.layers.forEach((meter, layer) => {
      const pos = this.pulseIndex % meter;
      if (pos === 0) {
        this.playClick(time, layer, true);
      } else {
        this.playClick(time, layer, false, 0.28);
      }
    });

    this.pulseIndex += 1;
    const lcm = this.lcmAll(this.layers);
    if (this.pulseIndex >= lcm) this.pulseIndex = 0;
    this.nextNoteTime = time + pulseDur;
  }

  private schedulePatternHit(time: number) {
    if (!this.pattern) return;
    const stepDur = 60 / this.bpm / this.subdivision;
    const val = this.pattern[this.patternIndex % this.pattern.length];

    if (val >= 3) {
      this.playClick(time, 0, true, 1);
      this.playClick(time + 0.002, 1, false, 0.55);
    } else if (val >= 2) {
      this.playClick(time, 0, true, 1);
    } else if (val >= 1) {
      this.playClick(time, 0, false, 0.75);
    }

    this.patternIndex += 1;
    this.nextNoteTime = time + stepDur;
  }

  private playClick(time: number, layer: number, accent: boolean, gainMul = 1) {
    if (!this.ctx || !this.master) return;
    const freq = LAYER_FREQS[layer % LAYER_FREQS.length] * (accent ? 1 : 0.72);
    const peak =
      LAYER_GAINS[layer % LAYER_GAINS.length] * gainMul * (accent ? 1.2 : 0.55);

    switch (this.sound) {
      case 'beep':
        this.tone(time, freq, 'sine', peak, accent ? 0.12 : 0.07);
        break;
      case 'wood':
        this.tone(time, freq * 1.8, 'sine', peak * 1.1, accent ? 0.09 : 0.05, freq * 0.45);
        break;
      case 'cowbell':
        this.tone(time, freq * 0.62, 'square', peak * 0.45, accent ? 0.16 : 0.08);
        this.tone(time, freq * 0.93, 'square', peak * 0.28, accent ? 0.14 : 0.07);
        break;
      case 'rim':
        this.burst(time, peak * 1.1, accent ? 0.03 : 0.018, 2800);
        this.tone(time, freq * 2.1, 'triangle', peak * 0.35, 0.04);
        break;
      case 'clave':
        this.tone(time, freq * 1.15, 'sine', peak, accent ? 0.07 : 0.04);
        this.tone(time, freq * 2.4, 'sine', peak * 0.35, accent ? 0.05 : 0.03);
        break;
      default:
        this.burst(time, peak, accent ? 0.045 : 0.028, 900);
        this.tone(time, freq * 1.4, 'triangle', peak * 0.45, accent ? 0.06 : 0.035);
        break;
    }
  }

  private tone(
    time: number,
    freq: number,
    type: OscillatorType,
    peak: number,
    dur: number,
    slideTo?: number,
  ) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private burst(time: number, peak: number, dur: number, highpass: number) {
    if (!this.ctx || !this.master) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private noise() {
    if (!this.ctx) throw new Error('audio');
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(this.ctx.sampleRate * 0.2);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }

  private gcd(a: number, b: number): number {
    return b === 0 ? a : this.gcd(b, a % b);
  }

  private lcm(a: number, b: number): number {
    return (a * b) / this.gcd(a, b);
  }

  private lcmAll(nums: number[]): number {
    return nums.reduce((acc, n) => this.lcm(acc, n), 1);
  }
}

export const engine = new RhythmEngine();
