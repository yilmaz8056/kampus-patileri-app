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
import { CatRig, updateFurSunColor } from './catModel.js';
import { updateCharacterLighting } from './engine/characterMaterials.js';
import { UI } from './ui.js';
import { EventBus } from './engine/eventBus.js';
import { SaveStore } from './engine/saveStore.js';
import { PlanarReflector } from './engine/planarReflector.js';
import { QuestSystem } from './systems/questSystem.js';
import { WeatherSystem } from './systems/weatherSystem.js';
import { LivingWorld } from './systems/livingWorld.js';
import { MischiefSystem } from './systems/mischiefSystem.js';
import { CampusEvents } from './systems/campusEvents.js';
import { CampusNavGrid } from './systems/campusAI.js';
import { LocalReflectionProbes } from './engine/localProbes.js';
import { AssetStreamer } from './engine/assetPipeline.js';
import { createAdaptiveRenderer, updateRenderTelemetry, isMobileDevice } from './engine/rendererBackend.js';

const RANK_TIERS = [
  { lv: 1, min: 0, title: 'Yavru Kaşif' },
  { lv: 2, min: 350, title: 'Çevik Pati' },
  { lv: 3, min: 900, title: 'Mahalle Ustası' },
  { lv: 4, min: 1700, title: 'Kampüs Efsanesi' },
  { lv: 5, min: 2700, title: 'Kampüs Kralı' }
];
const PHOTO_FILTERS = ['Doğal', 'Altın Film', 'Yağmur Noir', 'Rüya'];
const PHOTO_POSES = ['idle', 'sit', 'stretch', 'happy'];
const PHOTO_POSE_LABELS = ['Duruş', 'Otur', 'Gerin', 'Mutlu'];

class Game {
  constructor() {
    this.bus = new EventBus();
    this.store = new SaveStore();
    this.save = this.store.data;
    this.quests = new QuestSystem(this.bus);
    this.bus.on('quest:bonus', ({ label, points }) => {
      this.state.score += points;
      this.audio.playBonus();
      this.ui.toast(`Başarım: ${label} (+${points})`, 'gold');
    });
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
    this.senseTimer = 0;
    this.senseCooldown = 0;
    this.hitStopTimer = 0;
    this.rankLevel = 1;
    this.photoFilter = 0;
    this.photoPoseIdx = 0;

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
      onTouchPounce: () => { if (this.player && this.screen === 'play') this.player.triggerPounce(); },
      onTouchMeow: () => { if (this.player && this.screen === 'play') this.player.triggerMeow(); },
      onTouchInteract: () => { if (this.screen === 'play') this.tryInteract(); },
      onTouchSprint: (on) => { if (this.player) this.player.touchSprint = on; },
      onTouchCrouch: () => { if (this.player && this.screen === 'play') this.player.toggleCrouch(); },
      onTouchAbility: () => { if (this.player && this.screen === 'play') this.player.triggerActiveAbility(); },
      onTouchChargeStart: () => { if (this.player && this.screen === 'play') { this.player.touchChargeHold = true; this.player.crouching = true; } },
      onTouchChargeEnd: () => {
        if (!this.player || this.screen !== 'play') return;
        this.player.touchChargeHold = false;
        this.player.triggerJump();
      },
      onCycleTime: () => this.cycleFreeTime(),
      onCycleWeather: () => this.cycleWeather(),
      onCycleRadio: () => this.cycleRadio(),
      onCycleCamera: () => { if (this.player && this.screen === 'play') this.player.cycleCameraMode(); },
      onTriggerSense: () => this.triggerSense(),
      onCycleEmote: () => this.cycleEmote(),
      onOpenPhoto: () => { this.setPaused(false); this.togglePhotoMode(true); },
      onPhotoFilter: (idx) => this.cyclePhotoFilter(idx),
      onPhotoPose: () => this.cyclePhotoPose()
    });

    this.audio = new AudioEngine();
    this._init().catch((err) => {
      console.error(err);
      this.ui.setLoading('WebGL başlatılamadı: ' + err.message, 1);
    });
  }

  async _init() {
    const canvas = document.getElementById('game-canvas');
    const backend = createAdaptiveRenderer(canvas);
    this.renderer = backend.renderer;
    this.renderInfo = backend.info;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    const isMobInit = isMobileDevice();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, isMobInit ? 260 : 950);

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
    this.reflector = (isMobInit && this.save.settings.batterySaver) ? null : new PlanarReflector(this.renderer, this.save.settings.quality);
    if (!isMobInit) {
      this.localProbes = new LocalReflectionProbes(this.renderer, this.scene);
      this.localProbes.registerMaterials([
        this.world.mats.glass,
        this.world.mats.metal,
        this.world.mats.metalLight,
        this.world.mats.water
      ], 1.15);
    } else {
      this.localProbes = null;
    }
    this.assetStreamer = new AssetStreamer();
    this.world.streamHighDetailAssets(this.assetStreamer).then((res) => {
      if (res) {
        updateRenderTelemetry(this.renderInfo, {
          glbLoaded: res.loadedModels,
          texturesLoaded: res.loadedTextures,
          ktx2Verified: res.ktx2Verified
        });
      }
    }).catch(() => {});

    this.ui.setLoading('Kampüs patileri uyanıyor', 0.94);
    await new Promise((r) => setTimeout(r, 0));
    this.player = new Player(this.scene, this.camera, this.world, this.audio, this.particles, this.bus);
    this.player.onCameraMode = (label) => {
      this.audio.playClick();
      this.ui.toast(`Kamera: ${label}`, 'info');
    };
    this.player.onMeow = (pos) => {
      this.entities.onPlayerMeow(pos);
      if (this.living) this.living.onPlayerMeow(pos, this._callbacks());
      const tgt = this.entities.getNearestTarget(pos);
      if (tgt) {
        this.player.compassTarget = tgt;
        this.player.compassTimer = 5.5;
      }
    };
    this.player.onInteract = () => this.tryInteract();
    this.player.onLandingRoll = (pos) => {
      this.state.combo = Math.min(5, this.state.combo + 1);
      this.state.comboTimer = 3.8;
      this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
      this.state.score += 35;
      this.ui.popScore(pos.x, pos.y + 0.85, pos.z, 'İNİŞ TAKLASI +35!', 'info', this.camera);
    };
    this.player.onTrick = (label, pos) => {
      this.ui.popScore(pos.x, pos.y + 0.9, pos.z, label, 'info', this.camera);
    };
    if (this.player.flow) {
      this.player.flow.onLevelUp = (lv, kind, pos) => {
        if (this.audio.playFlowUp) this.audio.playFlowUp(lv);
        if (lv >= 3 && pos) {
          this.ui.popScore(pos.x, pos.y + 1.12, pos.z, `AKIŞ x${lv}!`, 'gold', this.camera);
        }
      };
      this.player.flow.onCashout = (lv, bonus, pos) => {
        if (bonus <= 0) return;
        this.state.score += bonus;
        if (this.audio.playBonus) this.audio.playBonus();
        if (pos) this.ui.popScore(pos.x, pos.y + 1.2, pos.z, `AKIŞ BONUSU +${bonus}!`, 'green', this.camera);
        this.ui.toast(`Akış Serisi (x${lv}) tamamlandı! (+${bonus})`, 'gold');
      };
    }
    this.player.onBouncePad = (bp) => {
      this.state.score += 45;
      this.ui.popScore(bp.x, bp.y + 0.8, bp.z, 'ŞEMSİYE ZIPLAMA +45!', 'gold', this.camera);
    };
    this.player.onWindBoost = (sb) => {
      this.state.score += 60;
      this.ui.popScore(sb.x, 0.9, sb.z, 'RÜZGAR HIZI +60!', 'info', this.camera);
      this.ui.toast('Rüzgar Patisi aktif! 2.6 sn süper hız!', 'gold');
    };
    this.player.onSkidBoost = (pos) => {
      this.state.score += 25;
      this.ui.popScore(pos.x, pos.y + 0.85, pos.z, 'PATİ DRİFT +25!', 'gold', this.camera);
    };
    this.player.onParkourCombo = (chain, pos) => {
      const cheddarMul = this.player.catData && this.player.catData.id === 'cheddar' ? 1.2 : 1.0;
      const pts = Math.round(75 * chain * cheddarMul);
      this.state.score += pts;
      this.player.stamina = Math.min(100, this.player.stamina + 25);
      this.player.exhausted = false;
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.048);
      if (this.audio.playBonus) this.audio.playBonus();
      this.particles.stars(pos.x, pos.y + 0.5, pos.z, '#38bdf8', 10);
      this.ui.popScore(pos.x, pos.y + 1.05, pos.z, `PARKUR x${chain} +${pts}!`, 'green', this.camera);
      this.ui.toast(`Akrobasi Kombo x${chain}! (+${pts})`, 'gold');
    };

    this.entities = new Entities(this.scene, this.world, this.audio, this.particles, this.bus);
    this.navGrid = new CampusNavGrid(this.world);
    this.entities.navGrid = this.navGrid;
    if (this.world.decals) this.world.decals.buildStaticDecals(this.world);
    this.weather = new WeatherSystem(this.scene, this.audio, this.particles, this.save.settings.quality);
    this.entities.weatherRef = this.weather;
    this.living = new LivingWorld(this.scene, this.world, this.audio, this.particles, this.bus);
    this.mischief = new MischiefSystem(this.scene, this.world, this.audio, this.particles, this.bus);
    this.mischief.noiseMgr = this.entities.noise;
    this.events = new CampusEvents(this.scene, this.world, this.audio, this.particles, this.bus);
    this.player.onAbility = (ab, id) => {
      if (id === 'mirmircan' && this.entities.dog) this.entities.dog.calmTimer = 6.0;
      this.ui.toast(`${ab.name} aktif!`, 'gold');
    };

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
        const openModalId = ['screen-settings', 'screen-album', 'screen-howto'].find((id) => {
          const el = document.getElementById(id);
          return el && !el.hidden;
        });
        if (openModalId) {
          this.audio.playClick();
          this.ui.closeModal(openModalId);
          return;
        }
        if (this.screen === 'play') this.setPaused(true);
        else if (this.screen === 'pause') this.setPaused(false);
        else if (this.screen === 'photo') this.togglePhotoMode(false);
        else if (this.screen === 'select') this.openMenu();
      } else if (e.code === 'KeyP') {
        if (this.screen === 'play') this.togglePhotoMode(true);
        else if (this.screen === 'photo') this.togglePhotoMode(false);
      } else if (e.code === 'KeyT' && this.screen === 'play') {
        this.cycleFreeTime();
      } else if (e.code === 'KeyR' && this.screen === 'play') {
        this.cycleWeather();
      } else if (e.code === 'KeyM' && this.screen === 'play') {
        this.cycleRadio();
      } else if (e.code === 'KeyG' && this.screen === 'play') {
        this.triggerSense();
      } else if (this.screen === 'play' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
        this.triggerEmote(Number(e.code.slice(5)));
      } else if (this.screen === 'photo' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
        this.cyclePhotoFilter(Number(e.code.slice(5)) - 1);
      } else if (e.code === 'F3') {
        e.preventDefault();
        const m = document.getElementById('fps-meter');
        m.hidden = !m.hidden;
      }
    });

    const handleResize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.postfx.resize(w, h);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', handleResize);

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

    // Arka plan / sekme değişimi / ebeveyn iframe uyku modu (mobil ısınma & şarj önleme!)
    this._sleeping = false;
    this._rafId = 0;
    this._lastRenderT = 0;
    this._shadowTick = 0;
    this._pauseRendered = false;

    const enterSleep = () => {
      if (this._sleeping) return;
      this._sleeping = true;
      if (this.player && this.player.resetInputs) this.player.resetInputs();
      if (this.ui && this.ui.resetTouch) this.ui.resetTouch();
      if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = 0; }
      if (this.audio && this.audio.suspend) this.audio.suspend();
    };
    const exitSleep = () => {
      if (!this._sleeping) return;
      this._sleeping = false;
      this._lastT = performance.now();
      this._lastRenderT = 0;
      this._pauseRendered = false;
      if (this.audio && this.audio.resume) this.audio.resume();
      if (!this._rafId) this._rafId = requestAnimationFrame((now) => this._loop(now));
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) enterSleep();
      else exitSleep();
    });
    window.addEventListener('pagehide', enterSleep);
    window.addEventListener('pageshow', exitSleep);
    const glCanvas = document.getElementById('game-canvas');
    if (glCanvas) {
      glCanvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        enterSleep();
        if (this.ui) this.ui.toast('3B grafik bağlamı duraklatıldı, geri dönünce yenileniyor…', 'info');
      }, false);
      glCanvas.addEventListener('webglcontextrestored', () => {
        exitSleep();
        if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
        if (this.ui) this.ui.toast('3B sahne geri yüklendi!', 'good');
      }, false);
    }
    window.addEventListener('message', (ev) => {
      if (ev.origin !== location.origin || !ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'kampus3d:sleep') enterSleep();
      else if (ev.data.type === 'kampus3d:wake') exitSleep();
      else if (ev.data.type === 'kampus3d:batterySaver') {
        const on = Boolean(ev.data.enabled);
        this.updateSettings({ batterySaver: on });
        this.ui.applySettingsUI(this.save.settings);
      } else if (ev.data.type === 'kampus3d:vibration') {
        const on = Boolean(ev.data.enabled);
        this.updateSettings({ vibration: on });
        this.ui.applySettingsUI(this.save.settings);
      }
    });

    this._lastT = performance.now();
    this._rafId = requestAnimationFrame((now) => this._loop(now));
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
    this.previewRim = new THREE.PointLight('#ffbd72', 6, 6, 1.4);
    this.previewRim.position.set(-1.2, 1.35, -1.35);
    this.previewGroup.add(this.previewSpot, this.previewSpot.target, this.previewRim);

    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);
    this.previewRig = null;
  }

  updatePreviewCat(idx) {
    this.audio.playClick();
    if (!this._previewRigs) this._previewRigs = new Map();
    if (this.previewRig) this.previewRig.root.visible = false;
    const cat = PLAYER_CATS[idx];
    let rig = this._previewRigs.get(cat.id);
    if (!rig) {
      rig = new CatRig(cat.look, { isPlayer: true, seed: 300 + cat.id.length * 31 });
      rig.root.position.set(0, 0.16, 0);
      this.previewGroup.add(rig.root);
      this._previewRigs.set(cat.id, rig);
    }
    this.previewRig = rig;
    rig.root.visible = true;
    rig.triggerSquash(-0.22);
    if (this.screen === 'select') this.audio.playMeow(1.0 + (idx - 2) * 0.08, 0.15);
  }

  openMenu() {
    this.screen = 'menu';
    this.player.activePlay = false;
    this.player.inPhotoMode = false;
    if (this.player && this.player.resetInputs) this.player.resetInputs();
    if (this.ui && this.ui.resetTouch) this.ui.resetTouch();
    if (this.player.rig) this.player.rig.root.visible = false;
    this.previewGroup.visible = false;
    this.env.setHour(MENU_HOUR);
    this.ui.updateMenuMeta(this.save, this.store.getKindness());
    this.ui.showScreen('screen-menu');
    if (this.postfx && this.postfx.resetTemporal) this.postfx.resetTemporal();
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
    if (this.postfx && this.postfx.resetTemporal) this.postfx.resetTemporal();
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
    this.quests.reset();
    if (this.mischief) this.mischief.reset();
    if (this.events) this.events.reset();
    if (this.particles && this.particles.reset) this.particles.reset();
    if (this.living && this.living.reset) this.living.reset();
    if (this.world && this.world.decals && this.world.decals.reset) this.world.decals.reset();
    this.senseTimer = 0;
    this.senseCooldown = 0;
    this.hitStopTimer = 0;
    this.rankLevel = 1;
    if (this.player) this.player.rankLevel = 1;
    if (this.ui) this.ui.currentZone = '';
    this.photoFilter = 0;
    this.photoPoseIdx = 0;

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
    if (this.postfx && this.postfx.resetTemporal) this.postfx.resetTemporal();
    this.ui.toast(`${PLAYER_CATS[catIdx].name} ile Boğaziçi turu başladı!`, 'good');
  }

  setPaused(paused) {
    this.audio.playClick();
    if (paused) {
      this.screen = 'pause';
      this._pauseRendered = false;
      this.player.activePlay = false;
      if (this.player && this.player.resetInputs) this.player.resetInputs();
      if (this.ui && this.ui.resetTouch) this.ui.resetTouch();
      this.ui.showScreen('screen-pause');
    } else {
      this.screen = 'play';
      this._pauseRendered = false;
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
      if (this.player && this.player.resetInputs) this.player.resetInputs();
      if (this.ui && this.ui.resetTouch) this.ui.resetTouch();
      this.player.photoYaw = this.player.yaw + 0.55;
      this.player.photoPitch = 0.22;
      this.player.photoDist = 3.1;
      this.photoFilter = 0;
      this.photoPoseIdx = 0;
      this.player.photoPose = PHOTO_POSES[0];
      this.ui.setPhotoUI(PHOTO_FILTERS[0], PHOTO_POSE_LABELS[0]);
      this.ui.showScreen('photo');
      if (this.postfx && this.postfx.resetTemporal) this.postfx.resetTemporal();
    } else {
      this.screen = 'play';
      this.player.activePlay = true;
      this.player.inPhotoMode = false;
      this.photoFilter = 0;
      this.ui.showScreen('play');
      if (this.postfx && this.postfx.resetTemporal) this.postfx.resetTemporal();
    }
  }

  cyclePhotoFilter(targetIdx = null) {
    this.photoFilter = typeof targetIdx === 'number'
      ? Math.max(0, Math.min(PHOTO_FILTERS.length - 1, targetIdx))
      : (this.photoFilter + 1) % PHOTO_FILTERS.length;
    this.audio.playClick();
    this.ui.setPhotoUI(PHOTO_FILTERS[this.photoFilter], PHOTO_POSE_LABELS[this.photoPoseIdx]);
  }

  cyclePhotoPose() {
    this.photoPoseIdx = (this.photoPoseIdx + 1) % PHOTO_POSES.length;
    if (this.player) this.player.photoPose = PHOTO_POSES[this.photoPoseIdx];
    this.audio.playClick();
    this.ui.setPhotoUI(PHOTO_FILTERS[this.photoFilter], PHOTO_POSE_LABELS[this.photoPoseIdx]);
  }

  checkRankUp() {
    let want = RANK_TIERS[0];
    for (const r of RANK_TIERS) {
      if (this.state.score >= r.min) want = r;
    }
    if (want.lv > this.rankLevel) {
      this.rankLevel = want.lv;
      if (this.player) this.player.rankLevel = want.lv;
      if (this.audio.playLevelUp) this.audio.playLevelUp();
      this.hitStopTimer = 0.055;
      if (this.player) {
        this.particles.confetti(this.player.pos.x, this.player.pos.y + 0.85, this.player.pos.z, 32);
        this.ui.popScore(this.player.pos.x, this.player.pos.y + 1.25, this.player.pos.z, `RÜTBE Lv.${want.lv}!`, 'gold', this.camera);
      }
      this.ui.toast(`Seviye Atladın: Lv.${want.lv} • ${want.title}!`, 'gold');
    }
  }

  getRankInfo() {
    const cur = RANK_TIERS[this.rankLevel - 1] || RANK_TIERS[0];
    const next = RANK_TIERS[this.rankLevel];
    const pct = next ? Math.max(0, Math.min(100, ((this.state.score - cur.min) / (next.min - cur.min)) * 100)) : 100;
    return { lv: cur.lv, title: cur.title, pct };
  }

  _buildPostFxParams(focusPos, dt = 0.016, forcePhoto = false) {
    const o = this._postFxOpts || (this._postFxOpts = {});
    const isPhoto = forcePhoto || this.screen === 'photo';
    o.sunDir = this.env.sunDir;
    o.sunCol = this.env.sun.color;
    o.cloud = this.weather ? this.weather.cloudCover : 0.16;
    o.rainLens = this.weather ? this.weather.rainIntensity : 0;
    o.wetness = this.weather ? this.weather.wetness : 0;
    o.lightning = this.weather ? this.weather.lightningFlash : 0;
    o.sense = this.senseTimer > 0 ? Math.min(1, this.senseTimer * 0.85) : 0;
    o.speedFX = this.screen === 'play' && this.player ? this.player.speedFX : 0;
    o.flowGlow = this.screen === 'play' && this.player && this.player.flow ? Math.max(0, (this.player.flow.level - 1) / 4) : 0;
    o.photoFilter = isPhoto ? this.photoFilter : 0;
    o.fogCol = this.scene.fog ? this.scene.fog.color : null;
    o.lampLights = this.env && this.env.lampLights ? this.env.lampLights : null;
    o.dt = dt;
    o.focusDist = this.camera.position.distanceTo(focusPos);
    o.isPhoto = isPhoto;
    o.baseExp = this.env._baseExp || 1.05;
    return o;
  }

  takePhoto() {
    this.audio.playShutter();
    this.ui.flash();
    // Son kareyi kesin çizdir ve PNG indir (aktif fotoğraf filtresiyle, async blob!)
    const photoFocus = this.player ? this.player.pos : this._focusZero;
    this.postfx.render(this.elapsed, this.env.night, 0, this._buildPostFxParams(photoFocus, 0.016, true));
    const canvas = document.getElementById('game-canvas');
    if (canvas && canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kampus-patileri-3d-${Date.now()}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        this.ui.toast('Fotoğraf kaydedildi!', 'good');
      }, 'image/png');
    } else if (canvas) {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `kampus-patileri-3d-${Date.now()}.png`;
      a.click();
      this.ui.toast('Fotoğraf kaydedildi!', 'good');
    }
  }

  updateSettings(patch) {
    this.store.updateSettings(patch);
    this.applySettings();
  }

  applySettings() {
    const s = this.save.settings;
    const isMob = isMobileDevice();
    const saver = Boolean(s.batterySaver);
    this.audio.setMusicVol(s.music);
    this.audio.setSfxVol(s.sfx);
    if (this.player) {
      this.player.sensitivity = s.sens;
      this.player.invertY = s.invertY;
    }
    if (this.particles) this.particles.snowEnabled = s.snow;
    if (this.particles && this.particles.applyQuality) this.particles.applyQuality(s.quality, saver);
    if (this.weather) {
      this.weather.applyQuality(s.quality, saver);
      this.weather.syncSnowSetting(s.snow);
    }
    if (this.env) this.env.applyQuality(s.quality, saver);
    if (this.world && this.world.groundUniforms && this.world.groundUniforms.uMobileLite) {
      this.world.groundUniforms.uMobileLite.value = (isMob || saver) ? 1.0 : 0.0;
    }
    if (this.renderer) {
      this.renderer.toneMapping = s.agx !== false ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
      // Pil tasarrufu veya mobilde gölge haritası otomatik güncellemeyi kapat -> 2 karede 1 güncelle (%50 tasarruf!)
      this.renderer.shadowMap.autoUpdate = !(isMob || saver);
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.ui) this.ui.vibrationEnabled = s.vibration !== false;
    if (this.postfx) {
      if (this.postfx.setBatterySaver) this.postfx.setBatterySaver(saver);
      if (this.postfx.setAOEnabled) this.postfx.setAOEnabled(s.ao !== false);
      if (this.postfx.setCinematicEnabled) this.postfx.setCinematicEnabled(s.cinematic !== false);
      this.postfx.applyQuality(s.quality);
    }
    if (this.reflector) this.reflector.applyQuality(s.quality, saver);
    updateRenderTelemetry(this.renderInfo, {
      isMobile: isMob,
      batterySaver: saver,
      targetFps: saver ? 30 : (isMob ? 45 : 60)
    });
  }

  cycleWeather() {
    if (!this.weather) return;
    const w = this.weather.cycle();
    this.audio.playClick();
    this.ui.toast(`Hava Durumu: ${w.fullLabel}`, w.storm ? 'warn' : w.rain > 0 ? 'info' : 'gold');
  }

  cycleRadio() {
    const st = this.audio.cycleRadio();
    this.audio.playClick();
    this.ui.toast(`Radyo: ${st.name}`, 'info');
  }

  triggerEmote(num) {
    if (!this.player || !this.player.triggerEmote(num)) return;
    if (this.living) this.living.onPlayerEmote(this.player.pos, num, this._callbacks());
  }

  cycleEmote() {
    this._emoteCycle = ((this._emoteCycle || 0) % 4) + 1;
    this.triggerEmote(this._emoteCycle);
  }

  triggerSense() {
    if (this.screen !== 'play') return;
    if (this.senseTimer > 0) return;
    if (this.senseCooldown > 0) {
      this.ui.toast(`Kedi İçgüdüsü hazırlanıyor (${Math.ceil(this.senseCooldown)} sn)`, 'info');
      return;
    }
    this.senseTimer = this.player && this.player.catData && this.player.catData.id === 'cheddar' ? 7.5 : 5.5;
    this.senseCooldown = this.rankLevel >= 4 ? 5.0 : 8.0;
    if (this.audio.playSense) this.audio.playSense();
    if (this.player) {
      this.particles.ring(this.player.pos.x, this.player.pos.y + 0.14, this.player.pos.z, '#ffcf6e', 2.6);
      const tgt = this.entities.getNearestTarget(this.player.pos);
      if (tgt) {
        this.player.compassTarget = tgt;
        this.player.compassTimer = 5.5;
      }
    }
    this.ui.toast('Kedi İçgüdüsü aktif! Koku izini takip et.', 'gold');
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
    if (this._cachedCallbacks) return this._cachedCallbacks;
    this._cachedCallbacks = {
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
        this.bus.emit('combo:change', this.state.combo);
        if (k) this.ui.popScore(k.x, k.y + 0.45, k.z, this.state.combo > 1 ? `+${pts} x${this.state.combo}` : `+${pts}`, 'gold', this.camera);
      },
      onPropKnock: (pr) => {
        this.state.score += 30;
        this.ui.popScore(pr.x, pr.y + 0.5, pr.z, pr.kind === 'ball' ? 'PATİ GOLÜ +30!' : 'YARAMAZ +30!', 'pink', this.camera);
      },
      onFish: (f) => {
        this.state.score += 350;
        this.state.kibble = Math.min(this.player.getBagMax(), this.state.kibble + 6);
        this.hitStopTimer = 0.055;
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
        if (this.player && this.player.catData && this.player.catData.id === 'mirmircan') {
          this.state.combo = Math.min(5, this.state.combo + 1);
          this.state.comboTimer = 4.2;
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        }
        const pts = 250 * this.state.combo;
        this.state.score += pts;
        if (n) this.ui.popScore(n.x, n.y + 1.15, n.z, `+${pts} ♥`, 'good', this.camera);
        const isNew = this.store.unlockCat(cat.id);
        if (isNew) {
          this.state.albumCount = this.save.album.length;
          this.ui.showUnlock(cat);
          if (this.mode === 'free') this.store.addKindness(25);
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
        this.hitStopTimer = 0.055;
        if (this.mode === 'free') this.store.addKindness(40);
        if (k) this.ui.popScore(k.x, k.y + 1.2, k.z, `${kit.name} KURTARILDI +500!`, 'pink', this.camera);
        this.ui.toast(`${kit.name} BUHAY Yuvası'nda güvende! +500`, 'gold');
      },
      onKittenConvoy: (count, k) => {
        const bonus = count >= 3 ? 750 : 350;
        this.state.score += bonus;
        this.hitStopTimer = 0.065;
        if (k) this.ui.popScore(k.x, k.y + 1.75, k.z, `KONVOY x${count} +${bonus}!`, 'gold', this.camera);
        this.ui.toast(`Yavru Konvoyu x${count}! Ekstra kurtarma bonusu (+${bonus})`, 'gold');
      },
      onYuvaRest: (refilled) => {
        this.player.triggerZoomies(1.8);
        this.ui.toast(refilled ? 'BUHAY Yuvası: Enerjin doldu & +3 yedek mama!' : 'BUHAY Yuvası: Su içtin, enerjin yenilendi!', 'good');
        this.ui.popScore(0, 1.0, -0.58, refilled ? 'DİNLENDİN +3 MAMA ♥' : 'ENERJİ %100 ♥', 'good', this.camera);
      },
      onFountainDrink: () => {
        this.state.score += 40;
        if (this.mischief && this.mischief.stars > 0) this.mischief.stars--;
        this.ui.popScore(6.4, 1.15, -0.8, 'TAZE PATİ +40!', 'info', this.camera);
        this.ui.toast('Boğaziçi Çeşmesi: 15 sn hızlı enerji yenilenmesi!', 'good');
      },
      onSimitCart: () => {
        this.state.score += 65;
        this.state.combo = Math.min(5, this.state.combo + 1);
        this.state.comboTimer = 4.0;
        this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        this.ui.popScore(-7.8, 1.45, -2.2, 'SİMİT KAPTI +65 & +4!', 'gold', this.camera);
        this.ui.toast('Sıcak Simit! +4 mama & 12 sn mıknatıs aurası!', 'gold');
      },
      onPigeonScatter: (fl, isPounce = false) => {
        if (isPounce) {
          this.state.score += 80;
          this.state.combo = Math.min(5, this.state.combo + 1);
          this.state.comboTimer = 3.8;
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
          this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
          this.ui.popScore(fl.cx, 1.5, fl.cz, 'KANAT ŞÖLENİ +80!', 'gold', this.camera);
        } else {
          this.state.score += 40;
          this.ui.popScore(fl.cx, 1.35, fl.cz, 'GÜVERCİNLER +40!', 'info', this.camera);
        }
      },
      onScratch: () => {
        this.state.score += 50;
        this.ui.popScore(-3.55, 1.15, -2.4, 'PENÇE KESKİN +50!', 'gold', this.camera);
        this.ui.toast('Pençeler keskinleşti! 25 sn +hız ve güçlü atılma!', 'gold');
      },
      onBoxToggle: (entered) => {
        if (entered) this.ui.toast('Karton kutuya saklandın! Haydut seni göremez.', 'good');
      },
      onDispenser: () => {
        this.state.score += 35;
        this.ui.popScore(-33.5, 1.4, 56.8, '+5 MAMA & +35!', 'gold', this.camera);
        this.ui.toast('BUHAY Mama Otomatı: Heybene +5 mama eklendi!', 'good');
      },
      onEventGate: (x, y, z, pts) => {
        this.state.score += pts;
        this.ui.popScore(x, y + 0.5, z, `+${pts}!`, 'gold', this.camera);
      },
      onEventComplete: (bonus) => {
        this.state.score += bonus;
        this.hitStopTimer = 0.055;
        this.ui.popScore(this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z, `MİNİ-OLAY +${bonus}!`, 'gold', this.camera);
        this.ui.toast(`Tebrikler! Mini-olay tamamlandı (+${bonus})`, 'gold');
      },
      onDogAlert: (on) => this.ui.setDogWarning(on),
      onDogSteal: (n) => {
        this.ui.toast(`Haydut oyunbazca ${n} mamanı kaptı!`, 'warn');
      },
      onDogDistract: (d) => {
        this.state.score += 120;
        this.ui.popScore(d.x, 1.4, d.z, 'TOP OYALADI +120!', 'good', this.camera);
        this.ui.toast('Haydut kırmızı topun peşine düştü! (+120)', 'gold');
      },
      onPerfectDodge: (pos) => {
        this.state.score += 150;
        this.hitStopTimer = 0.065;
        this.state.combo = Math.min(5, this.state.combo + 1);
        this.state.comboTimer = 4.0;
        this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        this.ui.popScore(pos.x, pos.y + 1.25, pos.z, 'MÜKEMMEL KAÇIŞ +150!', 'green', this.camera);
        this.ui.toast('Haydut\'tan son anda sıyrıldın! Enerjin doldu (+150)', 'gold');
      },
      onBoldPaw: (pos) => {
        this.state.score += 100;
        this.hitStopTimer = 0.055;
        this.ui.popScore(pos.x, pos.y + 1.2, pos.z, 'CESUR PATİ +100!', 'gold', this.camera);
        this.ui.toast('Süper hızla Haydut\'u şaşırttın! (+100)', 'gold');
      },
      onEmoteCheer: (st, num) => {
        this.state.score += 50;
        this.state.kibble = Math.min(this.player.getBagMax(), this.state.kibble + 1);
        this.state.kibbleTotal++;
        this.audio.playKibble(3);
        this.particles.hearts(st.x, 1.0, st.z, 6);
        this.ui.popScore(st.x, 1.5, st.z, num === 4 ? 'ALKIŞ +50 & +1!' : 'TATLI +50 & +1!', 'pink', this.camera);
      },
      onStudentTreat: (st) => {
        this.state.kibble = Math.min(this.player.getBagMax(), this.state.kibble + 1);
        this.state.kibbleTotal++;
        this.state.score += 25;
        this.audio.playKibble(2);
        this.particles.hearts(st.x, 0.8, st.z, 5);
        this.ui.popScore(st.x, 1.4, st.z, '+25 & +1 Mama!', 'good', this.camera);
      },
      onMischief: (pts, reason, up) => {
        this.state.score += pts;
        this.ui.popScore(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z, `YARAMAZ +${pts}!`, 'gold', this.camera);
        if (up) this.ui.toast(reason, 'warn');
      },
      onEscaped: () => {
        this.state.score += 150;
        this.ui.popScore(this.player.pos.x, this.player.pos.y + 1.15, this.player.pos.z, 'İZİNİ KAYBETTİRDİN +150!', 'green', this.camera);
        this.ui.toast('İzini kaybettirdin! Yaramazlık yıldızları temizlendi (+150)', 'gold');
      },
      onStealthEscape: (pos) => {
        this.state.score += 75;
        if (this.player && this.player.flow) this.player.flow.addMove('stealth', pos);
        if (this.audio.playStealthEscape) this.audio.playStealthEscape();
        this.ui.popScore(pos.x, pos.y + 1.15, pos.z, 'GİZLİ KAÇIŞ +75!', 'green', this.camera);
        this.ui.toast('Haydut izini kaybetti! (+75)', 'good');
      },
      onLeafPile: (lp, bonusKibble) => {
        this.state.score += 35;
        const msg = bonusKibble ? 'YAPRAK +35 & +1 MAMA!' : 'YAPRAK HIŞIRTISI +35!';
        this.ui.popScore(lp.x, lp.y + 0.9, lp.z, msg, bonusKibble ? 'gold' : 'info', this.camera);
      }
    };
    return this._cachedCallbacks;
  }

  finishRound() {
    this.screen = 'summary';
    this._pauseRendered = false;
    this.player.activePlay = false;
    if (this.player && this.player.resetInputs) this.player.resetInputs();
    if (this.ui && this.ui.resetTouch) this.ui.resetTouch();
    const fed = this.entities.npcs.filter((n) => n.state !== 'hungry').length;
    const kittens = this.entities.kittens.filter((k) => k.state === 'rescued').length;
    const isNewBest = this.store.recordBest(this.state.score);
    const kindnessGain = Math.max(15, Math.round(this.state.score / 25) + fed * 10 + kittens * 25);
    this.store.addKindness(kindnessGain);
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
    if (this._sleeping) { this._rafId = 0; return; }
    this._rafId = requestAnimationFrame((t) => this._loop(t));

    // Duraklatma / özet ekranında tek kare çiz, ardından 4 FPS ile sınırlı bekle (GPU ısınmaz!)
    const isIdleScreen = this.screen === 'pause' || this.screen === 'summary';
    const isMob = isMobileDevice();
    const saver = Boolean(this.save.settings.batterySaver);
    let minFrameMs = 0;
    if (isIdleScreen) {
      if (this._pauseRendered) minFrameMs = 250;
    } else if (saver) {
      minFrameMs = (this.screen === 'menu' || this.screen === 'select') ? 41.0 : 32.5; // ~24 / 30 FPS
    } else if (isMob) {
      minFrameMs = (this.screen === 'menu' || this.screen === 'select') ? 32.5 : 21.5; // ~30 / 45 FPS
    }
    if (minFrameMs > 0 && this._lastRenderT > 0 && (now - this._lastRenderT) < minFrameMs) {
      return;
    }
    this._lastRenderT = now;
    if (isIdleScreen) this._pauseRendered = true;

    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastT) / 1000));
    this._lastT = now;
    this.elapsed += dt;

    // Mobilde/Pil tasarrufunda gölge haritasını her 2. karede bir güncelle
    if (this.renderer && !this.renderer.shadowMap.autoUpdate) {
      this._shadowTick = (this._shadowTick + 1) % 2;
      if (this._shadowTick === 0 || this.screen === 'photo') {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    // FPS sayacı (F3) & masaüstü/mobil histerezis korumalı Dynamic Resolution Scaling (DRS)
    this.fpsFrames++;
    this.fpsAcc += dt;
    if (this.fpsAcc >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAcc);
      const m = document.getElementById('fps-meter');
      if (!m.hidden) m.textContent = `${fps} FPS`;
      this._drsFpsSum = (this._drsFpsSum || 0) + fps;
      this._drsFpsCnt = (this._drsFpsCnt || 0) + 1;
      if (this._drsFpsCnt >= 3) {
        const avg = this._drsFpsSum / this._drsFpsCnt;
        if (this.screen === 'play' && this.postfx && this.postfx.setDynamicScale) {
          const curScale = this.postfx._dynScale || 1.0;
          const loTarget = saver ? 22 : (isMob ? 34 : 48);
          const hiTarget = saver ? 28 : (isMob ? 43 : 57);
          if (avg < loTarget && curScale > 0.78) this.postfx.setDynamicScale(Math.max(0.78, curScale - 0.08));
          else if (avg > hiTarget && curScale < 1.0) this.postfx.setDynamicScale(Math.min(1.0, curScale + 0.06));
        }
        updateRenderTelemetry(this.renderInfo, {
          fpsAvg: Math.round(avg),
          drsScale: Number((this.postfx && this.postfx._dynScale || 1.0).toFixed(2)),
          csmCascades: this.env && this.env.lighting ? this.env.lighting.csmMode : 1,
          hdriLoaded: this.env && this.env.ibl ? this.env.ibl.hdrLoadedCount : 0,
          localProbesReady: Boolean(this.localProbes && this.localProbes.ready),
          volumetricFog: Boolean(this.postfx && this.postfx.volFogPass && this.postfx.volFogPass.enabled),
          drawCalls: this.renderer ? this.renderer.info.render.calls : 0,
          triangles: this.renderer ? this.renderer.info.render.triangles : 0,
          gpuTextures: this.renderer ? this.renderer.info.memory.textures : 0
        });
        this._drsFpsSum = 0; this._drsFpsCnt = 0;
      }
      this.fpsFrames = 0; this.fpsAcc = 0;
    }

    let focusPos = this._focusZero;

    if (this.screen === 'menu') {
      const ang = this.elapsed * 0.12;
      this.camera.position.set(Math.cos(ang) * 28, 12 + Math.sin(this.elapsed * 0.35) * 2.2, Math.sin(ang) * 28);
      this.camera.lookAt(12, 2.5, -2);
      this.world.update(dt, this.elapsed);
      if (!this._camFwdTmp) this._camFwdTmp = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwdTmp);
      this.env.update(dt, this.elapsed, focusPos, this.weather, this._camFwdTmp);
      if (this.weather) { this.weather.update(dt, focusPos); this.world.setWeather(this.weather.wetness); }
      if (this.living) this.living.update(dt, this.elapsed, this.player, this.weather, this.env, 0, null);
      this.particles.update(dt, this.elapsed, focusPos, this.env.night, this.weather ? this.weather.rainIntensity : 0);
    } else if (this.screen === 'select') {
      if (this.previewRig) {
        this.previewRig.root.rotation.y = this.elapsed * 0.65;
        this.previewRig.update(dt, { mode: Math.sin(this.elapsed * 0.9) > 0.7 ? 'happy' : 'idle' });
      }
      this.camera.position.lerp(this._selCamGoal, Math.min(1, dt * 6));
      this.camera.lookAt(0, 0.18, 5.2);
      focusPos = this._selFocus;
      this.world.update(dt, this.elapsed);
      if (!this._camFwdTmp) this._camFwdTmp = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwdTmp);
      this.env.update(dt, this.elapsed, focusPos, this.weather, this._camFwdTmp);
      if (this.weather) this.weather.update(dt, focusPos);
      this.particles.update(dt, this.elapsed, focusPos, this.env.night, this.weather ? this.weather.rainIntensity : 0);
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

      const cb = this._callbacks();
      let simDt = dt;
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        simDt = dt * 0.18;
      }
      if (this.senseTimer > 0) this.senseTimer = Math.max(0, this.senseTimer - dt);
      else if (this.senseCooldown > 0) this.senseCooldown = Math.max(0, this.senseCooldown - dt);

      this.player.lookInterest = this.entities.getLookInterest(this.player.pos);
      this.player.update(simDt, this.elapsed, this.weather ? this.weather.wetness : 0, this.env.night);
      focusPos = this.player.pos;
      const heatBoost = this.mischief ? this.mischief.getHaydutBoost() : 1.0;
      this.entities.update(simDt, this.elapsed, this.player, this.state, cb, heatBoost);
      this.entities.updateSense(dt, this.elapsed, this.player, this.senseTimer > 0);
      if (this.weather) {
        this.weather.update(simDt, focusPos);
        this.world.setWeather(this.weather.wetness);
      }
      if (this.living) {
        this.living.update(simDt, this.elapsed, this.player, this.weather, this.env, this.mischief ? this.mischief.stars : 0, cb);
      }
      if (this.mischief) {
        this.mischief.update(simDt, this.elapsed, this.player, this.entities.dog, cb);
      }
      if (this.events) {
        this.events.update(simDt, this.elapsed, this.player, cb);
      }
      this.checkRankUp();
      if (this.player.rig && this.player.rig.setRankCosmetics) this.player.rig.setRankCosmetics(this.rankLevel);
      if (this.world.decals) this.world.decals.update(simDt);
      this.audio.updateListener(this.camera);
      this.audio.setIntensity({
        chase: this.entities.dog && this.entities.dog.state === 'chase' ? 1 : 0,
        parkour: Math.max(this.player.parkourChain >= 2 ? 1 : 0, this.player.flow && this.player.flow.level >= 2 ? 1 : 0),
        rain: this.weather ? this.weather.rainIntensity : 0,
        night: this.env.night
      });
      if (this.player.rig && this.player.rig.setEnvLook) {
        this.player.rig.setEnvLook(this.weather ? this.weather.wetness : 0, this.env.night);
      }
      for (const n of this.entities.npcs) {
        if (n.rig.setEnvLook) n.rig.setEnvLook(this.weather ? this.weather.wetness : 0, this.env.night);
      }
      if (this.entities.kittens) {
        for (const k of this.entities.kittens) {
          if (k.rig && k.rig.setEnvLook) k.rig.setEnvLook(this.weather ? this.weather.wetness : 0, this.env.night);
        }
      }
      if (this.entities.dog && this.entities.dog.rig && this.entities.dog.rig.setEnvLook) {
        this.entities.dog.rig.setEnvLook(this.weather ? this.weather.wetness : 0, this.env.night);
      }
      this.world.update(simDt, this.elapsed);
      if (!this._camFwdTmp) this._camFwdTmp = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwdTmp);
      this.env.update(simDt, this.elapsed, focusPos, this.weather, this._camFwdTmp);
      this.particles.update(simDt, this.elapsed, focusPos, this.env.night, this.weather ? this.weather.rainIntensity : 0);

      this.ui.updateWorldLabels(this.camera, this.player, this.entities, this.living);
      this.hudTick += dt;
      const hudInterval = isMob ? 0.16 : 0.08;
      if (this.hudTick >= hudInterval) {
        this.hudTick = 0;
        const buffText = this.player.inBox
          ? 'Kutu Gizliliği'
          : (this.player.windBoostTimer > 0
            ? `Rüzgar Hızı ${Math.ceil(this.player.windBoostTimer)}s`
            : (this.player.simitBuffTimer > 0
              ? `Sıcak Simit ${Math.ceil(this.player.simitBuffTimer)}s`
              : (this.player.freshBuffTimer > 0
                ? `Taze Pati ${Math.ceil(this.player.freshBuffTimer)}s`
                : (this.player.clawBuffTimer > 0 ? `Pençe Keskin ${Math.ceil(this.player.clawBuffTimer)}s` : ''))));
        this.ui.updateHUD(this.state, this.player, this.entities, hour, prog, this.mode, this.quests, this.bus, {
          weather: this.weather ? this.weather.current : null,
          radio: this.audio.radioStation,
          camLabel: this.player.camModeLabels[this.player.camMode],
          mischief: this.mischief,
          senseActive: this.senseTimer > 0,
          senseCooldown: this.senseCooldown,
          eventState: this.events ? this.events.getHUDState() : null,
          buffText,
          rankInfo: this.getRankInfo(),
          flowState: this.player.flow ? this.player.flow.getHudState() : null
        });
        this._mmTick = ((this._mmTick || 0) + 1) % 2;
        if (!isMob || this._mmTick === 0) {
          this.ui.renderMinimap(this.world, this.player, this.entities, this.living, this.events);
        }
      }
    } else if (this.screen === 'photo') {
      focusPos = this.player.pos;
      this.player.updatePhotoCamera(dt);
      this.world.update(dt, this.elapsed);
      if (!this._camFwdTmp) this._camFwdTmp = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwdTmp);
      this.env.update(dt, this.elapsed, focusPos, this.weather, this._camFwdTmp);
      if (this.weather) this.weather.update(dt, focusPos);
    }

    updateFurSunColor(this.env.sun.color);
    if (this.world.groundUniforms && this.world.groundUniforms.uSunDir) {
      this.world.groundUniforms.uSunDir.value.copy(this.env.sunDir);
    }
    updateCharacterLighting(
      this.env.sunDir,
      this.env.sun.color,
      this.weather ? this.weather.wetness : 0,
      this.env.night
    );
    if (this.localProbes && !isMob && !saver && (this.screen === 'play' || this.screen === 'photo' || this.screen === 'menu')) {
      const phaseKey = this.env.ibl && this.env.ibl.phase ? this.env.ibl.phase : 'day';
      const ph = this._probeHideList || (this._probeHideList = [null, null, null]);
      ph[0] = this.player ? this.player.rig && this.player.rig.root : null;
      ph[1] = this.particles ? this.particles.snowMesh : null;
      ph[2] = this.particles ? this.particles.moteMesh : null;
      this.localProbes.bakeIfNeeded(focusPos, phaseKey, ph);
    }
    if (this.reflector && (this.screen === 'menu' || this.screen === 'select' || this.screen === 'play' || this.screen === 'photo')) {
      const wetNow = this.weather ? this.weather.wetness : 0;
      const rh = this._reflHideList || (this._reflHideList = [null, null, null]);
      rh[0] = this.world.groundGroup;
      rh[1] = this.particles.snowMesh;
      rh[2] = this.particles.moteMesh;
      const reflOk = this.reflector.render(this.scene, this.camera, rh, wetNow);
      this.world.setReflection(this.reflector.texture, this.reflector.vpMatrix, reflOk);
    }

    const zoomFX = this.screen === 'play' && this.player.zoomiesTimer > 0 ? Math.min(1, this.player.zoomiesTimer * 0.5) : 0;
    this.postfx.render(this.elapsed, this.env.night, zoomFX, this._buildPostFxParams(focusPos, dt, false));
  }
}

new Game();
