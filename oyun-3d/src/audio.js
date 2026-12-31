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

export const RADIO_STATIONS = [
  { id: 'lofi', name: 'Boğaziçi Lo-Fi', short: 'Lo-Fi' },
  { id: 'acoustic', name: 'Gün Batımı Akustik', short: 'Akustik' },
  { id: 'jazz', name: 'Gece Cazı FM', short: 'Caz' },
  { id: 'breeze', name: 'Boğaz Dalga', short: 'Dalga' },
  { id: 'off', name: 'Radyo Kapalı', short: 'Sessiz' }
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxVol = 0.8;
    this.musicVol = 0.55;
    this.nightness = 0;
    this.radioIdx = 0;
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmActive = false;
    this._rainGain = null;
    this._rainLevel = 0;
    this._intensity = { chase: 0, parkour: 0, rain: 0, night: 0 };
  }

  setIntensity({ chase = 0, parkour = 0, rain = 0, night = 0 } = {}) {
    this._intensity.chase = chase;
    this._intensity.parkour = parkour;
    this._intensity.rain = rain;
    this._intensity.night = night;
    this.nightness = night;
  }

  updateListener(camera) {
    if (!this.ctx || !camera || !this.ctx.listener) return;
    try {
      const L = this.ctx.listener;
      const p = camera.position;
      if (L.positionX) {
        L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      } else if (L.setPosition) {
        L.setPosition(p.x, p.y, p.z);
      }
      if (!this._fwdTmp) {
        this._fwdTmp = camera.position.clone();
      }
      camera.getWorldDirection(this._fwdTmp);
      if (L.forwardX) {
        L.forwardX.value = this._fwdTmp.x; L.forwardY.value = this._fwdTmp.y; L.forwardZ.value = this._fwdTmp.z;
        L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
      } else if (L.setOrientation) {
        L.setOrientation(this._fwdTmp.x, this._fwdTmp.y, this._fwdTmp.z, 0, 1, 0);
      }
    } catch { /* ignore */ }
  }

  playSpatial(pos, buildFn, maxDist = 36) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    if (!pos || !ctx.createPanner) { buildFn(this.masterSfx, ctx); return; }
    try {
      const pan = ctx.createPanner();
      pan.panningModel = 'HRTF';
      pan.distanceModel = 'inverse';
      pan.refDistance = 3.5;
      pan.maxDistance = maxDist;
      pan.rolloffFactor = 1.4;
      if (pan.positionX) {
        pan.positionX.value = pos.x; pan.positionY.value = pos.y || 0.6; pan.positionZ.value = pos.z;
      } else if (pan.setPosition) {
        pan.setPosition(pos.x, pos.y || 0.6, pos.z);
      }
      pan.connect(this.masterSfx);
      buildFn(pan, ctx);
      setTimeout(() => { try { pan.disconnect(); } catch {} }, 1800);
    } catch {
      buildFn(this.masterSfx, ctx);
    }
  }

  playSurfaceStep(surface = 'stone', fast = false) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    if (surface === 'puddle') {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(620, now); osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
      g.gain.setValueAtTime(fast ? 0.14 : 0.09, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g); g.connect(this.masterSfx); osc.start(now); osc.stop(now + 0.09);
      return;
    }
    if (surface === 'metal') {
      this._tone({ type: 'square', f0: fast ? 720 : 540, f1: 280, dur: 0.055, vol: fast ? 0.09 : 0.055, filter: 1800 });
      return;
    }
    if (surface === 'wood') {
      this._tone({ type: 'triangle', f0: fast ? 240 : 190, f1: 95, dur: 0.06, vol: fast ? 0.11 : 0.07, filter: 520 });
      return;
    }
    if (surface === 'grass') {
      this._tone({ type: 'sawtooth', f0: 900, f1: 350, dur: 0.045, vol: fast ? 0.04 : 0.025, filter: 1100 });
      return;
    }
    this._tone({ type: 'triangle', f0: fast ? 380 : 300, f1: 140, dur: 0.038, vol: fast ? 0.08 : 0.05, filter: 1200 });
  }

  playAbility() {
    this._tone({ type: 'sine', f0: 440, f1: 880, dur: 0.22, vol: 0.20 });
    this._tone({ type: 'triangle', f0: 660, f1: 1320, dur: 0.28, vol: 0.14, delay: 0.06 });
  }

  playCarry(pickup = true) {
    this._tone({ type: 'sine', f0: pickup ? 480 : 620, f1: pickup ? 740 : 380, dur: 0.10, vol: 0.15 });
  }

  cycleRadio() {
    this.radioIdx = (this.radioIdx + 1) % RADIO_STATIONS.length;
    return RADIO_STATIONS[this.radioIdx];
  }

  get radioStation() {
    return RADIO_STATIONS[this.radioIdx];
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
      this._initRainLoop();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _initRainLoop() {
    try {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        b0 = 0.92 * b0 + (Math.random() * 2 - 1) * 0.22;
        data[i] = b0 * 0.7 + (Math.random() * 2 - 1) * 0.08;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1150;
      flt.Q.value = 0.55;
      this._rainGain = this.ctx.createGain();
      this._rainGain.gain.value = 0;
      src.connect(flt);
      flt.connect(this._rainGain);
      this._rainGain.connect(this.masterSfx);
      src.start();
    } catch { /* ignore */ }
  }

  setRainLevel(level) {
    this._rainLevel = level;
    if (this._rainGain && this.ctx) {
      const target = Math.max(0, level) * 0.22;
      this._rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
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
      const tempo = (this._intensity && (this._intensity.chase > 0.3 || this._intensity.parkour > 0.3)) ? 470 : 680;
      this._bgmTimer = setTimeout(tick, tempo);
    };
    tick();
  }

  stopMusic() {
    this._bgmActive = false;
    clearTimeout(this._bgmTimer);
  }

  suspend() {
    this._bgmWasActive = this._bgmActive;
    if (this._bgmActive) {
      this._bgmActive = false;
      clearTimeout(this._bgmTimer);
    }
    if (this.ctx && this.ctx.state === 'running' && this.ctx.suspend) {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended' && this.ctx.resume) {
      this.ctx.resume().catch(() => {});
    }
    if (this._bgmWasActive && !this._bgmActive) {
      this._bgmWasActive = false;
      this.startMusic();
    }
  }

  _playMusicBeat() {
    const station = RADIO_STATIONS[this.radioIdx].id;
    if (station === 'off') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this._bgmStep++;
    const chords = this.nightness > 0.55 ? CHORDS_NIGHT : CHORDS_DAY;
    const ch = chords[Math.floor(step / 4) % chords.length];

    if (station === 'breeze') {
      // Sadece yumuşak Boğaz rüzgarı & dalga tonu (buffer önbellekli)
      if (step % 4 === 0) {
        if (!this._breezeBuf || this._breezeBuf.sampleRate !== ctx.sampleRate) {
          const len = Math.floor(ctx.sampleRate * 2.1);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
          this._breezeBuf = buf;
        }
        const src = ctx.createBufferSource(); src.buffer = this._breezeBuf;
        const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 420;
        const g = ctx.createGain(); g.gain.value = 0.09;
        src.connect(flt); flt.connect(g); g.connect(this.masterMusic);
        src.start(now);
      }
      return;
    }

    if (station === 'acoustic') {
      // Sıcak akustik arpej
      const note = ch[step % ch.length] * (step % 8 < 4 ? 1 : 2);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
      osc.connect(g); g.connect(this.masterMusic);
      osc.start(now); osc.stop(now + 1.0);
      return;
    }

    if (station === 'jazz') {
      // Walking bass + gece cazı akorları
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(ch[step % 2] * 0.5, now);
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.22, now + 0.03);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      bass.connect(bg); bg.connect(this.masterMusic);
      bass.start(now); bass.stop(now + 0.58);
      if (step % 2 === 0) {
        ch.slice(0, 3).forEach((freq) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.09, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);
          osc.connect(g); g.connect(this.masterMusic);
          osc.start(now); osc.stop(now + 0.75);
        });
      }
      return;
    }

    // Varsayılan: Boğaziçi Lo-Fi (Rhodes + Kalimba)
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
    if (!this._stepBuf || this._stepBuf.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * 0.04);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      this._stepBuf = buf;
    }
    const src = ctx.createBufferSource(); src.buffer = this._stepBuf;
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

  playBark(pos = null) {
    this.playSpatial(pos, (dest, ctx) => {
      const now = ctx.currentTime;
      for (const [f0, f1, delay, vol] of [[290, 145, 0, 0.18], [320, 160, 0.15, 0.14]]) {
        const osc = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f0, now + delay); osc.frequency.exponentialRampToValueAtTime(f1, now + delay + 0.11);
        flt.type = 'bandpass'; flt.frequency.value = 580; flt.Q.value = 1.6;
        g.gain.setValueAtTime(vol, now + delay); g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);
        osc.connect(flt); flt.connect(g); g.connect(dest); osc.start(now + delay); osc.stop(now + delay + 0.13);
      }
    }, 34);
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

  playCarAlarm(scale = 1) {
    this._tone({ type: 'square', f0: 980, f1: 1180, dur: 0.08, vol: 0.09 * scale, filter: 1400 });
    this._tone({ type: 'square', f0: 980, f1: 1180, dur: 0.08, vol: 0.09 * scale, delay: 0.14, filter: 1400 });
  }

  playHorn() {
    this._tone({ type: 'sawtooth', f0: 392, f1: 392, dur: 0.18, vol: 0.065, filter: 850 });
    this._tone({ type: 'sawtooth', f0: 493.88, f1: 493.88, dur: 0.18, vol: 0.06, filter: 920 });
  }

  playThunder() {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    if (!this._thunderBuf || this._thunderBuf.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * 1.9);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.exp(-i / (len * 0.32));
        last = 0.88 * last + (Math.random() * 2 - 1) * 0.26;
        d[i] = last * env;
      }
      this._thunderBuf = buf;
    }
    const src = ctx.createBufferSource(); src.buffer = this._thunderBuf;
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 180;
    const g = ctx.createGain(); g.gain.value = 0.65;
    src.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    src.start(now);
  }

  playPigeonFlap() {
    for (let i = 0; i < 4; i++) {
      this._tone({ type: 'triangle', f0: 210 + i * 25, f1: 110, dur: 0.055, vol: 0.08, delay: i * 0.055, filter: 580 });
    }
  }

  playStarUp() {
    this._tone({ type: 'sawtooth', f0: 420, f1: 560, dur: 0.09, vol: 0.11, filter: 1200 });
    this._tone({ type: 'triangle', f0: 660, f1: 880, dur: 0.14, vol: 0.11, delay: 0.08 });
  }

  playEscaped() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.03, dur: 0.22, vol: 0.17, delay: i * 0.06 });
    });
  }

  playWallJump() {
    this._tone({ type: 'triangle', f0: 320, f1: 760, dur: 0.12, vol: 0.18 });
    this._tone({ type: 'sine', f0: 520, f1: 980, dur: 0.10, vol: 0.12, delay: 0.03 });
  }

  playSuperJump() {
    this._tone({ type: 'sine', f0: 220, f1: 880, dur: 0.22, vol: 0.2 });
    [440, 659.25, 880].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.04, dur: 0.18, vol: 0.11, delay: 0.04 + i * 0.035 });
    });
  }

  playSense() {
    this._tone({ type: 'sine', f0: 523.25, f1: 528, dur: 0.42, vol: 0.15 });
    this._tone({ type: 'triangle', f0: 783.99, f1: 790, dur: 0.55, vol: 0.11, delay: 0.09 });
  }

  playScratch() {
    for (let i = 0; i < 3; i++) {
      this._tone({ type: 'sawtooth', f0: 520 + i * 90, f1: 280, dur: 0.06, vol: 0.075, delay: i * 0.11, filter: 1600 });
    }
  }

  playBoxHide() {
    this._tone({ type: 'triangle', f0: 210, f1: 115, dur: 0.11, vol: 0.14 });
    this._tone({ type: 'sine', f0: 320, f1: 420, dur: 0.08, vol: 0.08, delay: 0.06 });
  }

  playGatePass(idx = 0) {
    const f = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, idx))];
    this._tone({ type: 'sine', f0: f, f1: f * 1.06, dur: 0.16, vol: 0.18 });
    this._tone({ type: 'triangle', f0: f * 1.5, f1: f * 1.52, dur: 0.12, vol: 0.1, delay: 0.04 });
  }

  playEventWin() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.02, dur: 0.28, vol: 0.2, delay: i * 0.07 });
    });
  }

  playLevelUp() {
    [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.015, dur: 0.30, vol: 0.19, delay: i * 0.065 });
    });
  }

  playRoll() {
    this._tone({ type: 'sine', f0: 260, f1: 540, dur: 0.16, vol: 0.15 });
    this._tone({ type: 'triangle', f0: 420, f1: 210, dur: 0.18, vol: 0.10, delay: 0.07 });
  }

  playLaserCatch(n = 1) {
    const f = 620 + Math.min(5, n) * 110;
    this._tone({ type: 'sine', f0: f, f1: f * 1.35, dur: 0.09, vol: 0.15 });
  }

  playDispenser() {
    for (let i = 0; i < 4; i++) {
      this._tone({ type: 'triangle', f0: 760 - i * 85, f1: 520 - i * 40, dur: 0.07, vol: 0.13, delay: i * 0.065 });
    }
  }

  playBounce() {
    this._tone({ type: 'sine', f0: 190, f1: 680, dur: 0.22, vol: 0.20 });
    this._tone({ type: 'triangle', f0: 360, f1: 920, dur: 0.16, vol: 0.10, delay: 0.04 });
  }

  playEmoteFlip() {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.12, dur: 0.11, vol: 0.13, delay: i * 0.04 });
    });
  }

  playDogFetch() {
    this._tone({ type: 'sawtooth', f0: 340, f1: 210, dur: 0.09, vol: 0.14, filter: 680 });
    this._tone({ type: 'sawtooth', f0: 420, f1: 260, dur: 0.09, vol: 0.13, delay: 0.12, filter: 720 });
  }

  playWindBoost() {
    this._tone({ type: 'sine', f0: 320, f1: 980, dur: 0.28, vol: 0.16 });
    this._tone({ type: 'triangle', f0: 480, f1: 1240, dur: 0.22, vol: 0.12, delay: 0.05 });
    this._tone({ type: 'sine', f0: 740, f1: 1480, dur: 0.18, vol: 0.08, delay: 0.11 });
  }

  playPerfectDodge() {
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f * 1.15, dur: 0.18, vol: 0.17, delay: i * 0.045 });
    });
  }

  playFountainDrink() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.08, dur: 0.16, vol: 0.13, delay: i * 0.075 });
    });
  }

  playSimitBell() {
    [1318.5, 1760, 1318.5, 1760].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.01, dur: 0.22, vol: 0.11, delay: i * 0.065 });
    });
  }

  playDriftBoost() {
    this._tone({ type: 'triangle', f0: 280, f1: 720, dur: 0.16, vol: 0.14 });
    this._tone({ type: 'sine', f0: 520, f1: 1040, dur: 0.14, vol: 0.09, delay: 0.04 });
  }

  playSlide(wet = false) {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    const dur = 0.28;
    if (!this._slideBuf || this._slideBuf.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        d[i] = (Math.random() * 2 - 1) * env;
      }
      this._slideBuf = buf;
    }
    const src = ctx.createBufferSource(); src.buffer = this._slideBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(wet ? 1900 : 880, now);
    flt.frequency.exponentialRampToValueAtTime(wet ? 780 : 380, now + dur);
    flt.Q.value = wet ? 1.8 : 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(wet ? 0.18 : 0.14, now);
    src.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    src.start(now);
    this._tone({ type: 'sine', f0: 220, f1: 420, dur: 0.18, vol: 0.08 });
  }

  playFlowUp(level = 1) {
    const base = 392 * Math.pow(1.06, Math.min(5, level) * 2);
    this._tone({ type: 'triangle', f0: base, f1: base * 1.25, dur: 0.12, vol: 0.11 });
    this._tone({ type: 'sine', f0: base * 1.5, f1: base * 1.55, dur: 0.14, vol: 0.07, delay: 0.045 });
  }

  playLeafRustle() {
    const ctx = this.ensure();
    if (!ctx || this.sfxVol <= 0.001) return;
    const now = ctx.currentTime;
    const dur = 0.22;
    if (!this._leafBuf || this._leafBuf.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      }
      this._leafBuf = buf;
    }
    const src = ctx.createBufferSource(); src.buffer = this._leafBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 1450;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    src.connect(flt); flt.connect(g); g.connect(this.masterSfx);
    src.start(now);
  }

  playStealthEscape() {
    [440, 554.37, 659.25].forEach((f, i) => {
      this._tone({ type: 'sine', f0: f, f1: f * 1.03, dur: 0.18, vol: 0.11, delay: i * 0.055 });
    });
  }
}
