// Kampüs Patileri 3D • Boğaziçi Akşamı — Ana Oyun Döngüsü & Durum Yönetimi
import * as THREE from '../vendor/three/build/three.module.min.js';
import {
  PLAYER_CATS, NPC_CATS, ROUND_SECONDS, START_HOUR, END_HOUR, MENU_HOUR, STORAGE, TIPS
} from './config.js';
import { World } from './world.js';
import { Environment } from './environment.js';
import { PostFX } from './postfx.js';
import { ParticleSystem } from './particles.js';
import { AudioEngine } from './audio.js';
import { Player } from './player.js';
import { Entities } from './entities.js';
import { CatRig } from './catModel.js';
import { UI } from './ui.js';

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE.save) || '{}');
    const s = Object.assign({ quality: 'ultra', music: 0.55, sfx: 0.8, sens: 1.0, invertY: false, snow: true }, raw.settings || {});
    if (!raw.ultraMigrated && s.quality === 'high') { s.quality = 'ultra'; }
    return {
      bestScore: raw.bestScore || 0,
      album: Array.isArray(raw.album) ? raw.album : [],
      ultraMigrated: true,
      settings: s
    };
  } catch {
    return { bestScore: 0, album: [], ultraMigrated: true, settings: { quality: 'ultra', music: 0.55, sfx: 0.8, sens: 1.0, invertY: false, snow: true } };
  }
}

function writeSave(save) {
  try { localStorage.setItem(STORAGE.save, JSON.stringify(save)); } catch { /* ignore */ }
}

function getKindness() {
  try { return Math.max(0, parseInt(localStorage.getItem(STORAGE.kindness) || '0', 10) || 0); } catch { return 0; }
}

function addKindness(delta) {
  const next = getKindness() + Math.max(0, Math.round(delta));
  try { localStorage.setItem(STORAGE.kindness, String(next)); } catch { /* ignore */ }
  return next;
}

class Game {
  constructor() {
    this.save = loadSave();
    this.screen = 'loading';    // loading, menu, select, play, pause, photo, summary
    this.mode = 'story';
    this.elapsed = 0;
    this.roundTime = 0;
    this.freeHour = 17.4;
    this.tipTimer = 28;
    this.tipIdx = 0;
    this.fpsFrames = 0;
    this.fpsAcc = 0;
    this.hudTick = 0;
    this._focusZero = new THREE.Vector3(0, 0, 0);
    this._selFocus = new THREE.Vector3(0, 0, 5.2);
    this._selCamGoal = new THREE.Vector3(0, 1.15, 7.9);
    this._timePresetIdx = 0;

    this.state = {
      score: 0,
      kibble: 0,
      kibbleTotal: 0,
      combo: 1,
      comboTimer: 0,
      maxCombo: 1,
      albumCount: this.save.album.length
    };

    this.ui = new UI({
      onClick: () => this.audio.playClick(),
      onOpenSelect: () => this.openSelect(),
      onBackToMenu: () => this.openMenu(),
      onOpenAlbum: () => {
        this.audio.playClick();
        this.ui.renderAlbum(this.save.album);
        this.ui.openModal('screen-album');
      },
      onSelectCat: (idx) => this.updatePreviewCat(idx),
      onStartGame: (idx, mode) => this.startGame(idx, mode),
      onPause: () => this.setPaused(true),
      onResume: () => this.setPaused(false),
      onQuitToMenu: () => this.openMenu(),
      onPhotoShot: () => this.takePhoto(),
      onPhotoExit: () => this.togglePhotoMode(false),
      onSettingChange: (patch) => this.updateSettings(patch),
      onTouchMove: (x, y) => { if (this.player) { this.player.touchMove.x = x; this.player.touchMove.y = y; } },
      onTouchJump: () => { if (this.player && this.screen === 'play') this.player.triggerJump(); },
      onTouchMeow: () => { if (this.player && this.screen === 'play') this.player.triggerMeow(); },
      onTouchInteract: () => { if (this.screen === 'play') this.tryInteract(); },
      onTouchSprint: (on) => { if (this.player) this.player.touchSprint = on; },
      onCycleTime: () => this.cycleFreeTime()
    });

    this.audio = new AudioEngine();
    this._init().catch((err) => {
      console.error(err);
      this.ui.setLoading('WebGL başlatılamadı: ' + err.message, 1);
    });
  }

  async _init() {
    const canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 950);

    // Dünya inşası
    this.world = new World(this.scene, this.save.settings.quality, (step, p) => this.ui.setLoading(step, p));
    await this.world.build();

    this.ui.setLoading('Boğaz, köprü ve ağaçlar ekleniyor', 0.72);
    await new Promise((r) => setTimeout(r, 0));
    this.env = new Environment(this.scene, this.renderer, this.world, this.save.settings.quality);

    this.ui.setLoading('Işıklar ve parçacıklar hazırlanıyor', 0.84);
    await new Promise((r) => setTimeout(r, 0));
    this.postfx = new PostFX(this.renderer, this.scene, this.camera, this.save.settings.quality);
    this.particles = new ParticleSystem(this.scene);

    this.ui.setLoading('Kampüs patileri uyanıyor', 0.94);
    await new Promise((r) => setTimeout(r, 0));
    this.player = new Player(this.scene, this.camera, this.world, this.audio, this.particles);
    this.player.onMeow = (pos) => {
      this.entities.onPlayerMeow(pos);
      const tgt = this.entities.getNearestTarget(pos);
      if (tgt) {
        this.player.compassTarget = tgt;
        this.player.compassTimer = 5.5;
      }
    };
    this.player.onInteract = () => this.tryInteract();

    this.entities = new Entities(this.scene, this.world, this.audio, this.particles);

    // Kedi seçimi 3B vitrin podyumu
    this._buildPreviewStage();

    // Ayarları uygula
    this.applySettings();
    this.ui.applySettingsUI(this.save.settings);
    this.ui.setLoading('Hazır!', 1);

    // Global tuşlar
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        if (this.screen === 'play') this.setPaused(true);
        else if (this.screen === 'pause') this.setPaused(false);
        else if (this.screen === 'photo') this.togglePhotoMode(false);
      } else if (e.code === 'KeyP') {
        if (this.screen === 'play') this.togglePhotoMode(true);
        else if (this.screen === 'photo') this.togglePhotoMode(false);
      } else if (e.code === 'KeyT' && this.screen === 'play') {
        this.cycleFreeTime();
      } else if (e.code === 'F3') {
        e.preventDefault();
        const m = document.getElementById('fps-meter');
        m.hidden = !m.hidden;
      }
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.postfx.resize(w, h);
    });

    // İlk dokunuşta sesi uyandır
    const wakeAudio = () => {
      this.audio.ensure();
      this.audio.startMusic();
      window.removeEventListener('pointerdown', wakeAudio);
      window.removeEventListener('keydown', wakeAudio);
    };
    window.addEventListener('pointerdown', wakeAudio);
    window.addEventListener('keydown', wakeAudio);

    this.openMenu();
    window.__GAME__ = this;

    this._lastT = performance.now();
    requestAnimationFrame((now) => this._loop(now));
  }

  _buildPreviewStage() {
    this.previewGroup = new THREE.Group();
    this.previewGroup.position.set(0, 0, 5.2);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.08, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: '#26324d', roughness: 0.4, metalness: 0.3 })
    );
    pad.position.y = 0.08; pad.receiveShadow = true;
    this.previewGroup.add(pad);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.035, 10, 32).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff8c42', toneMapped: false })
    );
    ring.position.y = 0.17;
    this.previewGroup.add(ring);

    this.previewSpot = new THREE.SpotLight('#fff0d6', 24, 14, 0.6, 0.5, 1.5);
    this.previewSpot.position.set(1.5, 4.2, 2.8);
    this.previewSpot.target.position.set(0, 0.5, 0);
    this.previewGroup.add(this.previewSpot, this.previewSpot.target);

    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);
    this.previewRig = null;
  }

  updatePreviewCat(idx) {
    this.audio.playClick();
    if (this.previewRig) this.previewGroup.remove(this.previewRig.root);
    const cat = PLAYER_CATS[idx];
    this.previewRig = new CatRig(cat.look, { isPlayer: true, seed: 300 + cat.id.length * 31 });
    this.previewRig.root.position.set(0, 0.16, 0);
    this.previewRig.triggerSquash(-0.22);
    this.previewGroup.add(this.previewRig.root);
    if (this.screen === 'select') this.audio.playMeow(1.0 + (idx - 2) * 0.08, 0.15);
  }

  openMenu() {
    this.screen = 'menu';
    this.player.activePlay = false;
    this.player.inPhotoMode = false;
    if (this.player.rig) this.player.rig.root.visible = false;
    this.previewGroup.visible = false;
    this.env.setHour(MENU_HOUR);
    this.ui.updateMenuMeta(this.save, getKindness());
    this.ui.showScreen('screen-menu');
  }

  openSelect() {
    this.audio.playClick();
    this.screen = 'select';
    this.player.activePlay = false;
    if (this.player.rig) this.player.rig.root.visible = false;
    this.previewGroup.visible = true;
    this.env.setHour(17.9);
    this.ui.showScreen('screen-select');
    this.ui.renderSelect(this.ui.selIdx);
  }

  startGame(catIdx, mode) {
    this.audio.ensure();
    this.audio.startMusic();
    this.audio.playClick();
    this.mode = mode;
    this.roundTime = 0;
    this.freeHour = 16.5;
    this.tipTimer = 22;

    this.previewGroup.visible = false;
    this.player.setCat(PLAYER_CATS[catIdx]);
    this.player.rig.root.visible = true;
    this.player.activePlay = true;
    this.player.inPhotoMode = false;
    this.entities.reset();

    this.state = {
      score: 0,
      kibble: 3,               // başlangıçta 3 mama (ilk kediyi hemen doyurabilsin!)
      kibbleTotal: 0,
      combo: 1,
      comboTimer: 0,
      maxCombo: 1,
      albumCount: this.save.album.length
    };

    this.screen = 'play';
    this.env.setHour(START_HOUR);
    this.ui.setDogWarning(false);
    this.ui.showScreen('play');
    this.ui.toast(`${PLAYER_CATS[catIdx].name} ile Boğaziçi turu başladı!`, 'good');
  }

  setPaused(paused) {
    this.audio.playClick();
    if (paused) {
      this.screen = 'pause';
      this.player.activePlay = false;
      this.ui.showScreen('screen-pause');
    } else {
      this.screen = 'play';
      this.player.activePlay = true;
      this.ui.showScreen('play');
    }
  }

  togglePhotoMode(on) {
    this.audio.playClick();
    if (on) {
      this.screen = 'photo';
      this.player.activePlay = false;
      this.player.inPhotoMode = true;
      this.player.photoYaw = this.player.yaw + 0.55;
      this.player.photoPitch = 0.22;
      this.player.photoDist = 3.1;
      this.ui.showScreen('photo');
    } else {
      this.screen = 'play';
      this.player.activePlay = true;
      this.player.inPhotoMode = false;
      this.ui.showScreen('play');
    }
  }

  takePhoto() {
    this.audio.playShutter();
    this.ui.flash();
    // Son kareyi kesin çizdir ve PNG indir
    this.postfx.render(this.elapsed, this.env.night, 0);
    const canvas = document.getElementById('game-canvas');
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `kampus-patileri-3d-${Date.now()}.png`;
    a.click();
    this.ui.toast('Fotoğraf kaydedildi!', 'good');
  }

  updateSettings(patch) {
    Object.assign(this.save.settings, patch);
    writeSave(this.save);
    this.applySettings();
  }

  applySettings() {
    const s = this.save.settings;
    this.audio.setMusicVol(s.music);
    this.audio.setSfxVol(s.sfx);
    if (this.player) {
      this.player.sensitivity = s.sens;
      this.player.invertY = s.invertY;
    }
    if (this.particles) this.particles.snowEnabled = s.snow;
    if (this.env) this.env.applyQuality(s.quality);
    if (this.postfx) this.postfx.applyQuality(s.quality);
  }

  cycleFreeTime() {
    if (this.mode !== 'free') {
      this.ui.toast('Saat değişimi Serbest Gezinti modunda aktiftir!', 'info');
      return;
    }
    const presets = [
      [16.3, 'Öğleden Sonra • 16:18'],
      [17.85, 'Altın Saat • 17:51'],
      [18.75, 'Boğaz Gün Batımı • 18:45'],
      [21.5, 'Yıldızlı Gece • 21:30']
    ];
    this._timePresetIdx = (this._timePresetIdx + 1) % presets.length;
    const [h, label] = presets[this._timePresetIdx];
    this.freeHour = h;
    this.audio.playClick();
    this.ui.toast(label, 'gold');
  }

  tryInteract() {
    this.entities.interact(this.player, this.state, this._callbacks());
  }

  _callbacks() {
    return {
      toast: (m, k) => this.ui.toast(m, k),
      onKibble: (k) => {
        this.state.kibble++;
        this.state.kibbleTotal++;
        if (this.state.comboTimer > 0) {
          this.state.combo = Math.min(5, this.state.combo + 1);
        } else {
          this.state.combo = 1;
        }
        this.state.comboTimer = 3.6;
        this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        const pts = 20 * this.state.combo;
        this.state.score += pts;
        this.audio.playKibble(this.state.combo);
        if (k) this.ui.popScore(k.x, k.y + 0.45, k.z, this.state.combo > 1 ? `+${pts} x${this.state.combo}` : `+${pts}`, 'gold', this.camera);
      },
      onFish: (f) => {
        this.state.score += 350;
        this.state.kibble = Math.min(this.player.getBagMax(), this.state.kibble + 6);
        this.ui.toast('Altın Balık bulundu! +350 puan & +6 mama', 'gold');
        if (f) this.ui.popScore(f.x, f.y + 0.6, f.z, 'ALTIN BALIK +350!', 'gold', this.camera);
      },
      onCatnip: (n) => {
        this.player.triggerZoomies(12);
        this.state.score += 120;
        this.ui.toast('Kedi Nanesi! 12 sn ZOOMIES & üçlü zıplama!', 'good');
        if (n) this.ui.popScore(n.x, n.y + 0.6, n.z, 'ZOOMIES! +120', 'green', this.camera);
      },
      onCatFed: (cat, n) => {
        const pts = 250 * this.state.combo;
        this.state.score += pts;
        if (n) this.ui.popScore(n.x, n.y + 1.15, n.z, `+${pts} ♥`, 'good', this.camera);
        const isNew = !this.save.album.includes(cat.id);
        if (isNew) {
          this.save.album.push(cat.id);
          this.state.albumCount = this.save.album.length;
          writeSave(this.save);
          this.ui.showUnlock(cat);
          if (this.mode === 'free') addKindness(25);
        } else {
          this.ui.toast(`${cat.name} karnını doyurdu! +${pts}`, 'good');
        }
      },
      onCatPetted: (cat, n) => {
        this.state.score += 45;
        if (n) this.ui.popScore(n.x, n.y + 1.1, n.z, '+45 ♥', 'pink', this.camera);
        this.ui.toast(`${cat.name} mırlıyor… +45`, 'good');
      },
      onKittenFound: (kit) => {
        this.state.score += 150;
        this.ui.toast(`${kit.name} seni takip ediyor! BUHAY Yuvası'na götür!`, 'gold');
      },
      onKittenRescued: (kit, k) => {
        this.state.score += 500;
        if (this.mode === 'free') addKindness(40);
        if (k) this.ui.popScore(k.x, k.y + 1.2, k.z, `${kit.name} KURTARILDI +500!`, 'pink', this.camera);
        this.ui.toast(`${kit.name} BUHAY Yuvası'nda güvende! +500`, 'gold');
      },
      onDogAlert: (on) => this.ui.setDogWarning(on),
      onDogSteal: (n) => {
        this.ui.toast(`Haydut oyunbazca ${n} mamanı kaptı!`, 'warn');
      }
    };
  }

  finishRound() {
    this.screen = 'summary';
    this.player.activePlay = false;
    const fed = this.entities.npcs.filter((n) => n.state !== 'hungry').length;
    const kittens = this.entities.kittens.filter((k) => k.state === 'rescued').length;
    const isNewBest = this.state.score > (this.save.bestScore || 0);
    if (isNewBest) this.save.bestScore = this.state.score;
    writeSave(this.save);

    const kindnessGain = Math.max(15, Math.round(this.state.score / 25) + fed * 10 + kittens * 25);
    addKindness(kindnessGain);
    this.audio.playRescue();

    this.ui.showSummary({
      score: this.state.score,
      best: this.save.bestScore,
      isNewBest,
      fed,
      kittens,
      kibbleTotal: this.state.kibbleTotal,
      maxCombo: this.state.maxCombo,
      kindnessGain
    });
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastT) / 1000));
    this._lastT = now;
    this.elapsed += dt;

    // FPS sayacı (F3)
    this.fpsFrames++;
    this.fpsAcc += dt;
    if (this.fpsAcc >= 0.5) {
      const m = document.getElementById('fps-meter');
      if (!m.hidden) m.textContent = `${Math.round(this.fpsFrames / this.fpsAcc)} FPS`;
      this.fpsFrames = 0; this.fpsAcc = 0;
    }

    let focusPos = this._focusZero;

    if (this.screen === 'menu') {
      const ang = this.elapsed * 0.12;
      this.camera.position.set(Math.cos(ang) * 28, 12 + Math.sin(this.elapsed * 0.35) * 2.2, Math.sin(ang) * 28);
      this.camera.lookAt(12, 2.5, -2);
      this.world.update(dt, this.elapsed);
      this.env.update(dt, this.elapsed, focusPos);
      this.particles.update(dt, this.elapsed, focusPos, this.env.night);
    } else if (this.screen === 'select') {
      if (this.previewRig) {
        this.previewRig.root.rotation.y = this.elapsed * 0.65;
        this.previewRig.update(dt, { mode: Math.sin(this.elapsed * 0.9) > 0.7 ? 'happy' : 'idle' });
      }
      this.camera.position.lerp(this._selCamGoal, Math.min(1, dt * 6));
      this.camera.lookAt(0, 0.18, 5.2);
      focusPos = this._selFocus;
      this.world.update(dt, this.elapsed);
      this.env.update(dt, this.elapsed, focusPos);
      this.particles.update(dt, this.elapsed, focusPos, this.env.night);
    } else if (this.screen === 'play') {
      let hour, prog;
      if (this.mode === 'story') {
        this.roundTime += dt;
        prog = Math.min(1, this.roundTime / ROUND_SECONDS);
        hour = START_HOUR + prog * (END_HOUR - START_HOUR);
        if (this.roundTime >= ROUND_SECONDS) this.finishRound();
      } else {
        this.freeHour += dt * 0.032;
        if (this.freeHour >= 24) this.freeHour = 16;
        hour = this.freeHour;
        prog = (hour - START_HOUR) / (END_HOUR - START_HOUR);
      }
      this.env.setHour(hour);
      this.audio.nightness = this.env.night;

      if (this.state.comboTimer > 0) {
        this.state.comboTimer -= dt;
        if (this.state.comboTimer <= 0) this.state.combo = 1;
      }

      this.tipTimer -= dt;
      if (this.tipTimer <= 0) {
        this.tipTimer = 46;
        this.ui.toast(TIPS[this.tipIdx++ % TIPS.length], 'info');
      }

      this.player.lookInterest = this.entities.getLookInterest(this.player.pos);
      this.player.update(dt, this.elapsed);
      focusPos = this.player.pos;
      this.entities.update(dt, this.elapsed, this.player, this.state, this._callbacks());
      this.world.update(dt, this.elapsed);
      this.env.update(dt, this.elapsed, focusPos);
      this.particles.update(dt, this.elapsed, focusPos, this.env.night);

      this.ui.updateWorldLabels(this.camera, this.player, this.entities);
      this.hudTick += dt;
      if (this.hudTick >= 0.08) {
        this.hudTick = 0;
        this.ui.updateHUD(this.state, this.player, this.entities, hour, prog, this.mode);
        this.ui.renderMinimap(this.world, this.player, this.entities);
      }
    } else if (this.screen === 'photo') {
      focusPos.copy(this.player.pos);
      this.player.updatePhotoCamera(dt);
      this.world.update(dt, this.elapsed);
      this.env.update(dt, this.elapsed, focusPos);
    }

    const zoomFX = this.screen === 'play' && this.player.zoomiesTimer > 0 ? Math.min(1, this.player.zoomiesTimer * 0.5) : 0;
    this.postfx.render(this.elapsed, this.env.night, zoomFX);
  }
}

new Game();
