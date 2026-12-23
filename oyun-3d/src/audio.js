// Kampüs Patileri 3D — Prosedürel Web Audio SFX & Boğaziçi Akşamı Dinamik Lo-Fi Müzik Motoru

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
const CHORDS_DAY = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0]   // G6
];
const CHORDS_NIGHT = [
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [164.81, 196.0, 246.94, 293.66]  // Em7
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxVol = 0.8;
    this.musicVol = 0.55;
    this.nightness = 0;
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmActive = false;
  }

  ensure() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      this.ctx = new C();
      this.masterSfx = this.ctx.createGain();
      this.masterMusic = this.ctx.createGain();
      this.masterSfx.gain.value = this.sfxVol;
      this.masterMusic.gain.value = this.musicVol * 0.28;
      this.masterSfx.connect(this.ctx.destination);
      this.masterMusic.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setSfxVol(v) {
    this.sfxVol = v;
    if (this.masterSfx) this.masterSfx.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  setMusicVol(v) {
    this.musicVol = v;
    if (this.masterMusic) this.masterMusic.gain.setTargetAtTime(v * 0.28, this.ctx.currentTime, 0.08);
  }

  startMusic() {
    if (this._bgmActive) return;
    this._bgmActive = true;
    const tick = () => {
      if (!this._bgmActive) return;
      if (this.ctx && this.ctx.state === 'running' && this.musicVol > 0.01) {
        this._playMusicBeat();
      }
      this._bgmTimer = setTimeout(tick, 680);
    };
    tick();
  }

  stopMusic() {
    this._bgmActive = false;
    clearTimeout(this._bgmTimer);
  }

  _playMusicBeat() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this._bgmStep++;
    const chords = this.nightness > 0.55 ? CHORDS_NIGHT : CHORDS_DAY;
    const ch = chords[Math.floor(step / 4) % chords.length];

    // Her 4 vuruşta sıcak Rhodes akoru
    if (step % 4 === 0) {
      ch.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.035);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(this.nightness > 0.5 ? 780 : 1200, now);
        g.gain.setValueAtTime(0.0001, now + idx * 0.035);
        g.gain.linearRampToValueAtTime(0.16, now + idx * 0.035 + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 2.5);
        osc.connect(f); f.connect(g); g.connect(this.masterMusic);
        osc.start(now + idx * 0.035);
        osc.stop(now + 2.6);
      });
    }

    // Nazik kalimba melodisi
    if (step % 2 === 1 || Math.random() < 0.35) {
      const note = ch[(step + (Math.random() < 0.4 ? 2 : 0)) % ch.length] * 2;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
      osc.connect(g); g.connect(this.masterMusic);
      osc.start(now); osc.stop(now + 0.9);
    }
  }

  _tone({ type = 'sine', f0 = 440, f1 = 440, dur = 0.15, vol = 0.18, delay = 0, filter = 0 }) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (filter > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = filter; flt.Q.value = 3;
      osc.connect(flt); flt.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.masterSfx);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  playClick() {
    this._tone({ type: 'triangle', f0: 660, f1: 880, dur: 0.06, vol: 0.12 });
  }

  playError() {
    this._tone({ type: 'sawtooth', f0: 210, f1: 150, dur: 0.14, vol: 0.12 });
  }

  playKibble(combo = 1) {
    const f = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))];
    this._tone({ type: 'sine', f0: f, f1: f * 1.15, dur: 0.11, vol: 0.16 });
    this._tone({ type: 'triangle', f0: f * 1.5, f1: f * 1.5, dur: 0.08, vol: 0.08, delay: 0.04 });
  }

  playFish() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.02, dur: 0.24, vol: 0.2, delay: i * 0.07 });
    });
  }

  playZoomies() {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.12, dur: 0.22, vol: 0.18, delay: i * 0.05 });
    });
  }

  playJump(double = false) {
    this._tone({ type: 'sine', f0: double ? 390 : 260, f1: double ? 780 : 510, dur: 0.13, vol: 0.15 });
  }

  playLand(impact = 6) {
    const v = Math.min(0.18, impact * 0.012);
    this._tone({ type: 'triangle', f0: 140, f1: 55, dur: 0.08, vol: v });
  }

  playStep(onGrass = true, fast = false) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = onGrass ? 900 + Math.random() * 350 : 1850 + Math.random() * 500;
    flt.Q.value = onGrass ? 1.4 : 2.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(fast ? 0.065 : 0.038, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    src.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    src.start(now);
  }

  playMeow(pitch = 1.0, vol = 0.2) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(660 * pitch, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.34);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1100 * pitch, now);
    flt.frequency.exponentialRampToValueAtTime(1600 * pitch, now + 0.14);
    flt.frequency.exponentialRampToValueAtTime(900 * pitch, now + 0.34);
    flt.Q.value = 3.5;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    osc.start(now); osc.stop(now + 0.38);
  }

  playKittenMew() {
    this.playMeow(1.62, 0.17);
    setTimeout(() => this.playMeow(1.75, 0.13), 240);
  }

  playPurr() {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = 54;
    lfo.type = 'sine'; lfo.frequency.value = 26;
    lfoG.gain.value = 0.055;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.18);
    g.gain.linearRampToValueAtTime(0.09, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = 220;
    lfo.connect(lfoG); lfoG.connect(g.gain);
    osc.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    osc.start(now); lfo.start(now);
    osc.stop(now + 1.35); lfo.stop(now + 1.35);
  }

  playFeed() {
    this._tone({ type: 'sine', f0: 523, f1: 659, dur: 0.14, vol: 0.17 });
    this._tone({ type: 'sine', f0: 784, f1: 1046, dur: 0.22, vol: 0.17, delay: 0.1 });
    setTimeout(() => this.playPurr(), 160);
  }

  playRescue() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.28, vol: 0.22, delay: i * 0.085 });
    });
  }

  playBark() {
    this._tone({ type: 'sawtooth', f0: 290, f1: 145, dur: 0.11, vol: 0.18, filter: 560 });
    this._tone({ type: 'sawtooth', f0: 320, f1: 160, dur: 0.1, vol: 0.14, delay: 0.15, filter: 600 });
  }

  playShutter() {
    this._tone({ type: 'square', f0: 1400, f1: 300, dur: 0.04, vol: 0.16 });
    this._tone({ type: 'triangle', f0: 900, f1: 420, dur: 0.06, vol: 0.12, delay: 0.05 });
  }

  playPounce() {
    this._tone({ type: 'sine', f0: 210, f1: 680, dur: 0.12, vol: 0.16 });
    this._tone({ type: 'triangle', f0: 420, f1: 180, dur: 0.16, vol: 0.12, delay: 0.06 });
  }

  playPropKnock(isBall = false) {
    if (isBall) {
      this._tone({ type: 'sine', f0: 240, f1: 110, dur: 0.14, vol: 0.16 });
      this._tone({ type: 'sine', f0: 180, f1: 95, dur: 0.09, vol: 0.1, delay: 0.11 });
    } else {
      // Karton kahve bardağı tıkırtısı
      this._tone({ type: 'triangle', f0: 880, f1: 460, dur: 0.07, vol: 0.13 });
      this._tone({ type: 'triangle', f0: 620, f1: 320, dur: 0.06, vol: 0.09, delay: 0.06 });
    }
  }

  playBonus() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.02, dur: 0.2, vol: 0.18, delay: i * 0.065 });
    });
  }
}
