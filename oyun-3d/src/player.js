// Pro Kedi Kontrolcüsü: Dayanıklılık (Stamina), Sinsi Çömelme (Ctrl/V), Atılma (F), Otomatik Kenar Tırmanma (Ledge Mantle), Skid, Groom/Stretch & Akıllı Kamera
import * as THREE from '../vendor/three/build/three.module.min.js';
import { CatRig } from './catModel.js';
import { YUVA } from './config.js';
import { ProParkourSystem } from './systems/proParkour.js';
import { FlowEngine } from './systems/flowEngine.js';

export class Player {
  constructor(scene, camera, world, audio, particles, bus = null) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;

    this.catData = null;
    this.rig = null;
    this.pos = new THREE.Vector3(0, 0, 5.5);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI;
    this.grounded = true;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.jumpsUsed = 0;
    this.radius = 0.34;
    this.height = 0.62;
    this.zoomiesTimer = 0;
    this.meowCooldown = 0;
    this.stepDist = 0;
    this.stunTimer = 0;
    this.turnRate = 0;
    this.interactAnim = 0;
    this.idleTimer = 0;
    this.compassTimer = 0;
    this.compassTarget = null;
    this.lookInterest = null;

    // Gerçekçi kedi mekanikleri
    this.stamina = 100;
    this.exhausted = false;
    this.crouchToggle = false;
    this.crouching = false;
    this.isStealth = false;
    this.pounceTimer = 0;
    this.pounceCooldown = 0;
    this.mantle = null;            // { startX,startY,startZ,endX,endY,endZ,t,dur }
    this.mantleCooldown = 0;
    this.skidCooldown = 0;
    this.groomMode = null;         // 'groom' | 'stretch' | null
    this.groomTimer = 0;
    this.nextGroomAt = 7.0;

    // Pro parkur & kamera hissi
    this.crouchCharge = 0;
    this.wallJumpsUsed = 0;
    this.wallJumpCooldown = 0;
    this.airPounceUsed = false;
    this.parkourChain = 0;
    if (this.flow) this.flow.reset();
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this._slideFxTimer = 0;
    this.wallRun = null;
    this.wallRunCooldown = 0;
    this._wallCoyote = 0;
    this._lastWall = null;
    this._camLeadX = 0;
    this._camLeadZ = 0;
    this._camLandDip = 0;
    this._breathTimer = 1.6;
    this.camRoll = 0;
    this.speedFX = 0;
    this.clawBuffTimer = 0;
    this.scratchTimer = 0;
    this.inBox = null;
    this.slopePitch = 0;
    this.rankLevel = 1;
    this.rollBuffer = 0;
    this.rollTimer = 0;
    this.rollBoostTimer = 0;
    this.emoteMode = null;
    this.emoteTimer = 0;
    this.photoPose = 'idle';
    this.windBoostTimer = 0;
    this.freshBuffTimer = 0;
    this.simitBuffTimer = 0;
    this.skidBoostTimer = 0;
    this.skidBoostCooldown = 0;
    this._camRecenterTimer = 0;
    this.tourOrbit = false;
    this.parkour = new ProParkourSystem(scene);
    this.flow = new FlowEngine();
    this.parkourArc = null;
    this.treeClimb = null;
    this.onBalanceBeam = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideDirX = 0;
    this.slideDirZ = 1;
    this._slideFxTimer = 0;
    this.wallRun = null;
    this.wallRunCooldown = 0;
    this._wallCoyote = 0;
    this._lastWall = null;
    this._camLeadX = 0;
    this._camLeadZ = 0;
    this._camLandDip = 0;
    this._breathTimer = 1.6;
    this._lastWetness = 0;
    this.carriedItem = null;
    this.abilityCooldown = 0;
    this.ghostStealthTimer = 0;
    this.superMagnetTimer = 0;
    this.touchChargeHold = false;
    this._camDistSmooth = 6.2;
    this.onAbility = null;
    this.onLandingRoll = null;
    this.onBouncePad = null;
    this.onWindBoost = null;
    this.onSkidBoost = null;
    this.onTrick = null;
    this.onParkourCombo = null;

    // 3B zemin iniş hedef halkası & çömelme süper zıplama şarj halkası
    this.dropRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffcf86', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })
    );
    this.dropRing.visible = false;
    this.scene.add(this.dropRing);

    this.chargeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.40, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffd047', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    this.chargeRing.visible = false;
    this.scene.add(this.chargeRing);

    // Q-Miyav / Kedi İçgüdüsü zarif parlayan 3B yön ok ucu (chevron)
    const chShape = new THREE.Shape();
    chShape.moveTo(0, 0.22);
    chShape.lineTo(0.14, -0.09);
    chShape.lineTo(0, -0.01);
    chShape.lineTo(-0.14, -0.09);
    chShape.closePath();
    const arrG = new THREE.ExtrudeGeometry(chShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    arrG.translate(0, 0, -0.018);
    arrG.rotateX(Math.PI / 2);
    this.compassMesh = new THREE.Mesh(
      arrG,
      new THREE.MeshBasicMaterial({ color: '#ff9f43', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    this.compassMesh.visible = false;
    this.scene.add(this.compassMesh);

    // Kamera durumu (4 GTA tarzı kamera modu!)
    this.camMode = 0; // 0: Klasik, 1: Sinematik Yakın, 2: Geniş Panoramik, 3: Kedi Gözü POV
    this.camModeLabels = ['Klasik', 'Yakın', 'Geniş', '1. Şahıs'];
    this.onCameraMode = null;
    this.camYaw = 0;
    this.camPitch = 0.34;
    this.camDist = 5.8;
    this.camCurrent = new THREE.Vector3(0, 4, 12);
    this.camTarget = new THREE.Vector3(0, 1, 5.5);
    this.shake = 0;
    this.fov = 56;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.photoYaw = 0.6;
    this.photoPitch = 0.25;
    this.photoDist = 3.2;

    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.touchSprint = false;
    this.dragging = false;
    this.lastPtr = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();

    this.onMeow = null;
    this.onInteract = null;
    this._bindInputs();
  }

  setCat(catData) {
    if (this.rig) this.scene.remove(this.rig.root);
    this.catData = catData;
    this.rig = new CatRig(catData.look, { isPlayer: true, seed: 300 + catData.id.length * 31 });
    this.scene.add(this.rig.root);
    this.reset();
  }

  reset() {
    this.pos.set(0, 0, 5.5);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.camMode = 0;
    this.camYaw = 0;
    this.camPitch = 0.32;
    this.camDist = 5.8;
    this.grounded = true;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.jumpsUsed = 0;
    this.zoomiesTimer = 0;
    this.meowCooldown = 0;
    this.stunTimer = 0;
    this.interactAnim = 0;
    this.idleTimer = 0;
    this.stamina = 100;
    this.exhausted = false;
    this.crouchToggle = false;
    this.crouching = false;
    this.isStealth = false;
    this.pounceTimer = 0;
    this.pounceCooldown = 0;
    this.mantle = null;
    this.mantleCooldown = 0;
    this.groomMode = null;
    this.groomTimer = 0;
    this.nextGroomAt = 7.0;
    this.crouchCharge = 0;
    this.wallJumpsUsed = 0;
    this.wallJumpCooldown = 0;
    this.airPounceUsed = false;
    this.parkourChain = 0;
    if (this.flow) this.flow.reset();
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this._slideFxTimer = 0;
    this.wallRun = null;
    this.wallRunCooldown = 0;
    this._wallCoyote = 0;
    this._lastWall = null;
    this._camLeadX = 0;
    this._camLeadZ = 0;
    this._camLandDip = 0;
    this._breathTimer = 1.6;
    this.camRoll = 0;
    this.speedFX = 0;
    this.clawBuffTimer = 0;
    this.scratchTimer = 0;
    this.inBox = null;
    this.slopePitch = 0;
    this.rankLevel = 1;
    this.rollBuffer = 0;
    this.rollTimer = 0;
    this.rollBoostTimer = 0;
    this.emoteMode = null;
    this.emoteTimer = 0;
    this.photoPose = 'idle';
    this.windBoostTimer = 0;
    this.freshBuffTimer = 0;
    this.simitBuffTimer = 0;
    this.skidBoostTimer = 0;
    this.skidBoostCooldown = 0;
    this._camRecenterTimer = 0;
    this.tourOrbit = false;
    this.dropRing.visible = false;
    this.chargeRing.visible = false;
    this.fov = 56;
    if (this.rig) {
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw;
    }
    this.camCurrent.set(0, 3.2, 11.2);
    this.camTarget.set(0, 0.85, 5.5);
  }

  teleportTo(x, z, yaw, camYaw, camPitch = 0.20) {
    this.inBox = null;
    this.mantle = null;
    this.vel.set(0, 0, 0);
    this.crouching = false;
    this.crouchToggle = false;
    this.crouchCharge = 0;
    this.tourOrbit = false;
    const gy = this.world.physics.topAt(x, z);
    this.pos.set(x, gy, z);
    this.yaw = yaw;
    this.camYaw = camYaw;
    this.camPitch = camPitch;
    this.grounded = true;
    const yOff = this.camMode === 1 ? 0.58 : this.camMode === 2 ? 1.15 : 0.85;
    this.camTarget.set(x, gy + yOff, z);
    const cosP = Math.cos(camPitch), sinP = Math.sin(camPitch);
    this.camCurrent.set(
      x + Math.sin(camYaw) * cosP * this.camDist,
      Math.max(0.45, gy + yOff + sinP * this.camDist),
      z + Math.cos(camYaw) * cosP * this.camDist
    );
    if (this.rig) {
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw;
    }
  }

  triggerZoomies(duration = 12) {
    this.zoomiesTimer = Math.max(this.zoomiesTimer, duration);
    this.stamina = 100;
    this.exhausted = false;
    this.shake = Math.max(this.shake, 0.25);
  }

  triggerJump() {
    this.jumpBuf = 0.15;
  }

  triggerPounce() {
    if (!this.rig || this.mantle || this.pounceCooldown > 0 || this.stunTimer > 0) return false;
    const isAir = !this.grounded;
    if (isAir && this.airPounceUsed) return false;
    const inZoom = this.zoomiesTimer > 0;
    if (!inZoom && this.stamina < 22) return false;
    if (!inZoom) this.stamina = Math.max(0, this.stamina - 22);

    const bonus = this.crouching ? 1.22 : 1.0;
    const clawMul = this.clawBuffTimer > 0 ? 1.22 : 1.0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const launchSpd = 12.6 * this.getSpeedStat() * bonus * clawMul * (inZoom ? 1.18 : 1.0) * (isAir ? 1.06 : 1.0);
    this.vel.x = fx * launchSpd;
    this.vel.z = fz * launchSpd;
    this.vel.y = isAir ? Math.max(this.vel.y, 4.4 * this.getJumpStat()) : 5.4 * this.getJumpStat() * bonus;
    this.grounded = false;
    this.coyote = 0;
    this.crouching = false;
    this.crouchToggle = false;
    this.crouchCharge = 0;
    this.pounceTimer = 0.36;
    this.pounceCooldown = 0.65;
    if (isAir) {
      this.airPounceUsed = true;
      this.parkourChain++;
      this.rollBuffer = 0.28;
      if (this.onTrick) this.onTrick('HAVADA ATILMA!', this.pos);
    }
    this.idleTimer = 0;
    this.fov = Math.min(72, this.fov + 5.5);
    this.shake = Math.max(this.shake, 0.14);
    this.rig.triggerSquash(-0.34);
    this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 8);
    this.particles.ring(this.pos.x, this.pos.y + 0.1, this.pos.z, inZoom ? '#4dff9a' : '#ffcf86', 1.15);
    this.audio.playPounce();
    if (this.bus) this.bus.emit('player:pounce', this.pos);
    return true;
  }

  triggerEmote(num) {
    if (!this.rig || this.inBox || !this.grounded) return false;
    this.idleTimer = 0;
    this.groomMode = null;
    if (num === 1) {
      this.emoteMode = 'happy';
      this.emoteTimer = 1.7;
      this.audio.playPurr();
      this.particles.hearts(this.pos.x, this.pos.y + 0.45, this.pos.z, 6);
    } else if (num === 2) {
      this.emoteMode = 'stretch';
      this.emoteTimer = 1.7;
      this.stamina = Math.min(100, this.stamina + 45);
      this.exhausted = false;
      this.audio.playMeow(1.15, 0.16);
    } else if (num === 3) {
      this.emoteMode = 'wave';
      this.emoteTimer = 1.9;
      this.audio.playMeow(1.28, 0.16);
    } else if (num === 4) {
      this.emoteMode = null;
      this.emoteTimer = 0;
      this.vel.y = 6.2;
      this.grounded = false;
      this.rig.triggerFlip();
      this.particles.ring(this.pos.x, this.pos.y + 0.12, this.pos.z, '#ffcf6e', 1.25);
      if (this.audio.playEmoteFlip) this.audio.playEmoteFlip();
    }
    return true;
  }

  triggerMeow() {
    if (this.meowCooldown > 0) return false;
    this.meowCooldown = 0.75;
    if (this.rig) {
      this.rig.triggerSquash(-0.14);
      if (this.rig.triggerMeowMorph) this.rig.triggerMeowMorph();
    }
    this.audio.playMeow(1.0 + (Math.random() - 0.5) * 0.16);
    this.particles.ring(this.pos.x, this.pos.y + 0.45, this.pos.z, '#ff9f5a', 1.4);
    if (this.onMeow) this.onMeow(this.pos);
    return true;
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (!document.activeElement || document.activeElement === document.body) e.preventDefault();
      }
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') this.triggerJump();
      if (e.code === 'KeyF' && this.activePlay) {
        if (!this.grounded) this.rollBuffer = 0.24;
        this.triggerPounce();
      }
      if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && this.activePlay && this.grounded && Math.hypot(this.vel.x, this.vel.z) > 6.2) {
        this.triggerSlide();
      }
      if ((e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.activePlay && !this.grounded) {
        this.rollBuffer = 0.24;
      }
      if (e.code === 'KeyV' && this.activePlay) {
        if (this.grounded && Math.hypot(this.vel.x, this.vel.z) > 6.2) this.triggerSlide();
        else this.crouchToggle = !this.crouchToggle;
      }
      if (e.code === 'KeyQ' && this.activePlay) this.triggerMeow();
      if (e.code === 'KeyX' && this.activePlay) this.triggerActiveAbility();
      if (e.code === 'KeyE' && this.activePlay && this.onInteract) this.onInteract();
      if (e.code === 'KeyC' && this.activePlay) this.cycleCameraMode();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });

    const canvas = document.getElementById('game-canvas');
    const pointers = new Map();
    let prevPinch = 0;
    let lastTouchTapTime = 0;
    let lastTouchTapX = 0;
    let lastTouchTapY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, downAt: performance.now(), type: e.pointerType });
      this.dragging = true;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        prevPinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const curPinch = Math.hypot(a.x - b.x, a.y - b.y);
        if (prevPinch > 8) {
          const delta = (prevPinch - curPinch) * 0.018;
          if (this.inPhotoMode) this.photoDist = THREE.MathUtils.clamp(this.photoDist + delta, 1.4, 7.5);
          else if (this.activePlay) this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 3.0, 9.8);
        }
        prevPinch = curPinch;
        return;
      }

      const touchMul = e.pointerType === 'touch' ? 1.38 : 1.0;
      const sens = 0.0052 * this.sensitivity * touchMul;
      const sy = this.invertY ? -1 : 1;
      if (this.inPhotoMode) {
        this.photoYaw -= dx * sens * 1.2;
        this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dy * sens * sy, -0.25, 1.25);
      } else if (this.activePlay) {
        this.camYaw -= dx * sens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * sy, 0.06, 1.18);
      }
    });
    const dropPtr = (e) => {
      const info = pointers.get(e.pointerId);
      if (info && info.type === 'touch' && pointers.size === 1 && this.activePlay) {
        const now = performance.now();
        const moved = Math.hypot(e.clientX - info.startX, e.clientY - info.startY);
        if (now - info.downAt < 240 && moved < 18) {
          if (now - lastTouchTapTime < 300 && Math.hypot(e.clientX - lastTouchTapX, e.clientY - lastTouchTapY) < 42) {
            this._camRecenterTimer = 0.32;
            lastTouchTapTime = 0;
          } else {
            lastTouchTapTime = now;
            lastTouchTapX = e.clientX;
            lastTouchTapY = e.clientY;
          }
        }
      }
      pointers.delete(e.pointerId);
      if (pointers.size < 2) prevPinch = 0;
      if (pointers.size === 0) this.dragging = false;
    };
    window.addEventListener('pointerup', dropPtr);
    window.addEventListener('pointercancel', dropPtr);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      const d = Math.sign(e.deltaY) * 0.45;
      if (this.inPhotoMode) this.photoDist = THREE.MathUtils.clamp(this.photoDist + d * 0.6, 1.4, 7.5);
      else if (this.activePlay) this.camDist = THREE.MathUtils.clamp(this.camDist + d, 3.2, 9.5);
    }, { passive: true });
  }

  toggleCrouch() {
    if (!this.grounded) {
      this.rollBuffer = 0.28;
      return this.crouchToggle;
    }
    if (Math.hypot(this.vel.x, this.vel.z) > 6.2 && this.triggerSlide()) {
      return false;
    }
    this.crouchToggle = !this.crouchToggle;
    return this.crouchToggle;
  }

  triggerSlide() {
    if (!this.rig || !this.grounded || this.inBox || this.mantle || this.slideTimer > 0 || this.slideCooldown > 0 || this.stunTimer > 0) return false;
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    if (hSpd <= 6.2) return false;
    this.slideDirX = this.vel.x / hSpd;
    this.slideDirZ = this.vel.z / hSpd;
    const boostSpd = Math.max(10.8, hSpd * 1.18);
    this.vel.x = this.slideDirX * boostSpd;
    this.vel.z = this.slideDirZ * boostSpd;
    this.yaw = Math.atan2(this.slideDirX, this.slideDirZ);
    this.slideTimer = 0.46;
    this.slideCooldown = 0.92;
    this._slideFxTimer = 0;
    this._camLandDip = Math.min(this._camLandDip, -0.12);
    this.idleTimer = 0;
    this.crouching = false;
    this.crouchToggle = false;
    if (this.flow) this.flow.addMove('slide', this.pos);
    if (this.particles.slideTrail) this.particles.slideTrail(this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.z, this._lastWetness > 0.28);
    if (this.audio.playSlide) this.audio.playSlide(this._lastWetness > 0.28);
    if (this.onTrick) this.onTrick('PATİ KAYIŞI!', this.pos);
    return true;
  }

  cycleCameraMode() {
    this.camMode = (this.camMode + 1) % 4;
    this.camYaw = this.yaw + Math.PI;
    if (this.camMode === 0) { this.camDist = 5.8; this.camPitch = 0.32; }
    else if (this.camMode === 1) { this.camDist = 3.1; this.camPitch = 0.16; }
    else if (this.camMode === 2) { this.camDist = 8.9; this.camPitch = 0.50; }
    else { this.camPitch = 0.04; }
    if (this.rig) this.rig.root.visible = this.camMode !== 3;
    if (this.onCameraMode) this.onCameraMode(this.camModeLabels[this.camMode], this.camMode);
    return this.camModeLabels[this.camMode];
  }

  getSpeedStat() { return (this.catData ? this.catData.stats.speed : 1) * (this.rankLevel >= 2 ? 1.10 : 1.0); }
  getJumpStat() { return (this.catData ? this.catData.stats.jump : 1) * (this.rankLevel >= 4 ? 1.10 : 1.0); }
  getBagMax() { return (this.catData ? this.catData.stats.bag : 12) + (this.rankLevel >= 3 ? 4 : 0); }
  getMagnetStat() { return (this.catData ? this.catData.stats.magnet : 1) * (this.rankLevel >= 3 ? 1.35 : 1.0) * (this.simitBuffTimer > 0 ? 1.45 : 1.0) * (this.superMagnetTimer > 0 ? 2.4 : 1.0); }

  triggerActiveAbility() {
    if (!this.activePlay || !this.catData || !this.catData.ability) return false;
    if (this.abilityCooldown > 0) return false;
    const ab = this.catData.ability;
    this.abilityCooldown = ab.cooldown || 14;
    const id = this.catData.id;
    if (this.audio.playAbility) this.audio.playAbility();
    if (id === 'cheddar') {
      this.superMagnetTimer = 8.0;
      this.particles.ring(this.pos.x, this.pos.y + 0.16, this.pos.z, '#ffcf6e', 3.4);
    } else if (id === 'ponpon') {
      this.vel.y = 13.5 * this.getJumpStat();
      this.grounded = false;
      this.rig.triggerFlip();
      this.particles.stars(this.pos.x, this.pos.y + 0.3, this.pos.z, '#ffffff', 16);
    } else if (id === 'domino') {
      this.ghostStealthTimer = 5.0;
      this.windBoostTimer = Math.max(this.windBoostTimer, 3.0);
      this.particles.ring(this.pos.x, this.pos.y + 0.16, this.pos.z, '#a855f7', 2.8);
    } else if (id === 'mirmircan') {
      this.triggerMeow();
      this.particles.hearts(this.pos.x, this.pos.y + 0.5, this.pos.z, 14);
    } else if (id === 'limon') {
      this.superMagnetTimer = 6.5;
      this.particles.ring(this.pos.x, this.pos.y + 0.16, this.pos.z, '#fbbf24', 4.0);
    }
    if (this.onAbility) this.onAbility(ab, id, this.pos);
    return true;
  }

  update(dt, t, wetness = 0, night = 0) {
    if (!this.rig) return;
    this._lastWetness = wetness;
    if (this.flow) this.flow.update(dt, this.pos);
    this.meowCooldown = Math.max(0, this.meowCooldown - dt);
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.interactAnim = Math.max(0, this.interactAnim - dt);
    this.pounceTimer = Math.max(0, this.pounceTimer - dt);
    this.pounceCooldown = Math.max(0, this.pounceCooldown - dt);
    this.mantleCooldown = Math.max(0, this.mantleCooldown - dt);
    this.wallJumpCooldown = Math.max(0, this.wallJumpCooldown - dt);
    this.wallRunCooldown = Math.max(0, this.wallRunCooldown - dt);
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    this.skidCooldown = Math.max(0, this.skidCooldown - dt);
    if (this.clawBuffTimer > 0) this.clawBuffTimer = Math.max(0, this.clawBuffTimer - dt);
    if (this.scratchTimer > 0) this.scratchTimer = Math.max(0, this.scratchTimer - dt);
    if (this.rollBuffer > 0) this.rollBuffer = Math.max(0, this.rollBuffer - dt);
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    if (this.rollBoostTimer > 0) this.rollBoostTimer = Math.max(0, this.rollBoostTimer - dt);
    if (this.emoteTimer > 0) this.emoteTimer = Math.max(0, this.emoteTimer - dt);
    if (this.windBoostTimer > 0) this.windBoostTimer = Math.max(0, this.windBoostTimer - dt);
    if (this.freshBuffTimer > 0) this.freshBuffTimer = Math.max(0, this.freshBuffTimer - dt);
    if (this.simitBuffTimer > 0) this.simitBuffTimer = Math.max(0, this.simitBuffTimer - dt);
    if (this.skidBoostTimer > 0) this.skidBoostTimer = Math.max(0, this.skidBoostTimer - dt);
    if (this.skidBoostCooldown > 0) this.skidBoostCooldown = Math.max(0, this.skidBoostCooldown - dt);
    if (this.zoomiesTimer > 0) this.zoomiesTimer = Math.max(0, this.zoomiesTimer - dt);
    if (this.jumpBuf > 0) this.jumpBuf = Math.max(0, this.jumpBuf - dt);

    // Otomatik Kenar Tırmanma (Ledge Mantle) animasyon aşaması
    if (this.mantle) {
      const m = this.mantle;
      m.t += dt;
      const p = Math.min(1, m.t / m.dur);
      const ease = 1 - (1 - p) * (1 - p);
      this.pos.x = m.startX + (m.endX - m.startX) * ease;
      this.pos.z = m.startZ + (m.endZ - m.startZ) * ease;
      this.pos.y = m.startY + (m.endY - m.startY) * ease + Math.sin(p * Math.PI) * 0.24;
      this.vel.set(0, 0, 0);
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw;
      this.rig.update(dt, { mode: 'pounce', vy: 2, turnRate: 0, groundDist: 0.1 });
      if (p >= 1) {
        this.pos.set(m.endX, m.endY, m.endZ);
        this.grounded = true;
        this.jumpsUsed = 0;
        this.wallJumpsUsed = 0;
        this.airPounceUsed = false;
        this.mantle = null;
        this.mantleCooldown = 0.28;
        this.parkourChain++;
        if (this.flow) this.flow.addMove('mantle', this.pos);
        this.rig.triggerSquash(0.2);
        this.particles.dust(this.pos.x, this.pos.y + 0.04, this.pos.z, 5);
        if (this.parkourChain >= 2 && this.onParkourCombo) {
          this.onParkourCombo(this.parkourChain, this.pos);
        }
        this.parkourChain = 0;
    if (this.flow) this.flow.reset();
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this._slideFxTimer = 0;
    this.wallRun = null;
    this.wallRunCooldown = 0;
    this._wallCoyote = 0;
    this._lastWall = null;
    this._camLeadX = 0;
    this._camLeadZ = 0;
    this._camLandDip = 0;
    this._breathTimer = 1.6;
      }
      this.updateCamera(dt, t);
      return;
    }

    // Hareket girdisi
    let ix = this.touchMove.x;
    let iz = this.touchMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; }
    if (mag > 0.25 && this.emoteTimer > 0) { this.emoteTimer = 0; this.emoteMode = null; }
    if (mag > 0.15 && this.tourOrbit) this.tourOrbit = false;

    // Karton kutu gizliliği: hareket tuşu veya Space ile kutudan neşeyle çık!
    if (this.inBox) {
      if (mag > 0.25 || this.jumpBuf > 0) {
        this.inBox = null;
        this.vel.y = 4.2;
        this.grounded = false;
        this.jumpBuf = 0;
        if (this.audio.playBoxHide) this.audio.playBoxHide();
        this.rig.triggerSquash(-0.18);
      } else {
        this.vel.set(0, 0, 0);
        this.pos.x += (this.inBox.x - this.pos.x) * Math.min(1, dt * 12);
        this.pos.z += (this.inBox.z - this.pos.z) * Math.min(1, dt * 12);
        this.pos.y = 0;
        this.isStealth = true;
        this.rig.root.position.copy(this.pos);
        this.rig.root.rotation.y = this.yaw;
        this.rig.update(dt, { mode: 'boxHide', groundDist: 0 });
        this.updateCamera(dt, t);
        return;
      }
    }

    const catId = this.catData ? this.catData.id : 'cheddar';
    const inZoom = this.zoomiesTimer > 0;
    const wantCrouch = this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.crouchToggle;
    this.crouching = this.grounded && wantCrouch && !inZoom && this.slideTimer <= 0;
    this.isStealth = this.crouching;
    if (this.crouching) {
      this.crouchCharge = Math.min(1, this.crouchCharge + dt * 1.35);
    } else {
      this.crouchCharge = 0;
    }

    const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && mag > 0.1 && !this.crouching;
    const sprinting = wantSprint && (inZoom || (!this.exhausted && this.stamina > 2));

    // Dayanıklılık (Stamina) yenilenmesi / tüketimi (Domino %25 daha az tüketir!)
    if (inZoom) {
      this.stamina = 100;
      this.exhausted = false;
    } else if (sprinting) {
      const drain = catId === 'domino' ? 13.5 : 18;
      this.stamina = Math.max(0, this.stamina - drain * dt);
      if (this.stamina <= 0.5) this.exhausted = true;
    } else {
      const nearYuva = Math.hypot(this.pos.x - YUVA.x, this.pos.z - YUVA.z) < 8.5;
      const rankRegen = this.rankLevel >= 2 ? 1.15 : 1.0;
      const freshRegen = this.freshBuffTimer > 0 ? 1.30 : 1.0;
      const flowRegen = this.flow ? this.flow.getStaminaRegenMul() : 1.0;
      const regen = (mag < 0.08 && this.grounded ? 32 : 22) * (nearYuva ? 1.45 : 1.0) * rankRegen * freshRegen * flowRegen;
      this.stamina = Math.min(100, this.stamina + regen * dt);
      if (this.exhausted && this.stamina >= 28) this.exhausted = false;
    }

    const rollMul = this.rollBoostTimer > 0 ? 1.26 : 1.0;
    const windMul = this.windBoostTimer > 0 ? 1.32 : 1.0;
    const skidMul = this.skidBoostTimer > 0 ? 1.20 : 1.0;
    const flowSpdMul = this.flow ? this.flow.getSpeedMul() : 1.0;
    const baseSpd = 6.2 * this.getSpeedStat() * (this.clawBuffTimer > 0 ? 1.14 : 1.0) * rollMul * windMul * skidMul * flowSpdMul;
    const maxSpd = baseSpd * (this.crouching ? 0.48 : sprinting ? 1.56 : 1.0) * (inZoom ? 1.38 : 1.0);

    const sinY = Math.sin(this.camYaw), cosY = Math.cos(this.camYaw);
    const moveX = ix * cosY + iz * sinY;
    const moveZ = -ix * sinY + iz * cosY;

    const accel = this.pounceTimer > 0 ? 6 : (this.grounded ? 36 : 20);
    const drag = this.pounceTimer > 0 ? 1.8 : (this.grounded ? 14 : 3.2);
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      const decay = Math.exp(-1.9 * dt);
      this.vel.x *= decay;
      this.vel.z *= decay;
      this._slideFxTimer -= dt;
      if (this._slideFxTimer <= 0 && this.particles.slideTrail) {
        this._slideFxTimer = 0.06;
        this.particles.slideTrail(this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.z, wetness > 0.28);
      }
      if (this.jumpBuf > 0 && this.grounded) {
        const jStat = this.getJumpStat() * (this.flow ? this.flow.getJumpMul() : 1.0);
        this.vel.y = 10.7 * jStat;
        this.vel.x += this.slideDirX * 2.4;
        this.vel.z += this.slideDirZ * 2.4;
        this.slideTimer = 0;
        this.grounded = false;
        this.jumpBuf = 0;
        this.coyote = 0;
        this.jumpsUsed = 1;
        this.parkourChain++;
        if (this.flow) this.flow.addMove('slidehop', this.pos);
        this.rig.triggerFlip();
        this.particles.ring(this.pos.x, this.pos.y + 0.08, this.pos.z, '#fbbf24', 1.35);
        this.audio.playJump(true);
        if (this.onTrick) this.onTrick('KAYIŞ SIÇRAMASI!', this.pos);
      }
    } else if (mag > 0.06 && this.stunTimer <= 0) {
      // Keskin dönüşte pati kayması (skid dust!)
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && hSpd > 6.5 && this.skidCooldown <= 0) {
        const dot = (this.vel.x * moveX + this.vel.z * moveZ) / hSpd;
        if (dot < -0.3) {
          this.skidCooldown = 0.28;
          this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 5);
          this.rig.triggerSquash(0.16);
          if (this.skidBoostCooldown <= 0) {
            this.skidBoostTimer = 0.95;
            this.skidBoostCooldown = 2.8;
            if (this.flow) this.flow.addMove('skid', this.pos);
            this.particles.stars(this.pos.x, this.pos.y + 0.14, this.pos.z, '#ffd047', 6);
            if (this.audio.playDriftBoost) this.audio.playDriftBoost();
            if (this.onSkidBoost) this.onSkidBoost(this.pos);
          }
        }
      }

      this.vel.x += (moveX * maxSpd - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (moveZ * maxSpd - this.vel.z) * Math.min(1, accel * dt);

      const targetYaw = Math.atan2(moveX, moveZ);
      const diff = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const prevYaw = this.yaw;
      this.yaw += diff * Math.min(1, dt * 13);
      this.turnRate = THREE.MathUtils.clamp((this.yaw - prevYaw) / Math.max(dt, 0.001), -4, 4);

      if (!this.dragging && Math.abs(ix) > 0.2) this.camYaw -= ix * dt * 0.72;
    } else {
      const f = Math.exp(-drag * dt);
      this.vel.x *= f;
      this.vel.z *= f;
      this.turnRate *= 0.85;
    }

    if (this.abilityCooldown > 0) this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    if (this.ghostStealthTimer > 0) this.ghostStealthTimer = Math.max(0, this.ghostStealthTimer - dt);
    if (this.superMagnetTimer > 0) this.superMagnetTimer = Math.max(0, this.superMagnetTimer - dt);

    // Parabolik hedefli parkur sıçraması (Stray-tarzı yay)
    if (this.parkourArc) {
      const a = this.parkourArc;
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      this.pos.x = THREE.MathUtils.lerp(a.sx, a.ex, u);
      this.pos.z = THREE.MathUtils.lerp(a.sz, a.ez, u);
      this.pos.y = (1 - u) * a.sy + u * a.ey + 4 * u * (1 - u) * (a.apex - 0.5 * (a.sy + a.ey));
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw;
      this.rig.update(dt, { mode: u < 0.5 ? 'jump' : 'fall', vy: (0.5 - u) * 14, groundDist: 0.4 });
      if (u >= 1) {
        this.parkourArc = null;
        this.grounded = true;
        this.vel.set(a.exitVx || 0, 0, a.exitVz || 0);
        this.rig.triggerSquash(0.22);
        this.particles.dust(this.pos.x, this.pos.y + 0.04, this.pos.z, 5);
        this.audio.playLand(6);
      }
      this.updateCamera(dt, t);
      return;
    }

    // Ağaç gövdesi pençe tırmanışı
    if (this.treeClimb) {
      const tc = this.treeClimb;
      tc.timer += dt;
      const climbIn = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchMove.y < -0.25;
      tc.y += (climbIn ? 3.4 : 0.0) * dt;
      if (tc.y >= tc.maxY || this.jumpBuf > 0 || tc.timer > 2.6) {
        this.jumpBuf = 0;
        const outX = Math.sin(tc.angle), outZ = Math.cos(tc.angle);
        this.vel.set(outX * 5.8, 8.6, outZ * 5.8);
        this.yaw = Math.atan2(outX, outZ);
        this.treeClimb = null;
        this.parkourChain++;
        if (this.flow) this.flow.addMove('treeclimb', this.pos);
        this.rig.triggerFlip();
        this.audio.playJump(true);
        if (this.onTrick) this.onTrick('AĞAÇ TIRMANIŞI!', this.pos);
      } else {
        this.pos.x = tc.trunk.x + Math.sin(tc.angle) * (tc.trunk.r + 0.24);
        this.pos.z = tc.trunk.z + Math.cos(tc.angle) * (tc.trunk.r + 0.24);
        this.pos.y = tc.y;
        this.yaw = Math.atan2(-Math.sin(tc.angle), -Math.cos(tc.angle));
        this.rig.root.position.copy(this.pos);
        this.rig.root.rotation.y = this.yaw;
        this.rig.update(dt, { mode: 'climb', speed: climbIn ? 4 : 0, groundDist: tc.y });
      }
      this.updateCamera(dt, t);
      return;
    }

    if (this.parkour) {
      this.parkour.scanTarget(this, this.world, t);
      this.parkour.updateBalanceBeam(this, this.world, dt);
    }

    // Kısa Yatay Duvar Koşusu (Wall-Run)
    if (!this.grounded && !this.wallRun && !this.mantle && !this.treeClimb && this.wallRunCooldown <= 0 && this.vel.y > -5.5 && mag > 0.25 && sprinting) {
      const wrWall = this.world.physics.findWall(this.pos.x, this.pos.z, this.radius + 0.08, this.pos.y, this.height);
      if (wrWall) {
        const txA = -wrWall.nz, tzA = wrWall.nx;
        const dotA = this.vel.x * txA + this.vel.z * tzA;
        if (Math.abs(dotA) >= 3.2) {
          const sign = dotA >= 0 ? 1 : -1;
          const tx = txA * sign, tz = tzA * sign;
          this.wallRun = { nx: wrWall.nx, nz: wrWall.nz, tx, tz, side: sign, timer: 0, maxDur: 0.72 };
          this.yaw = Math.atan2(tx, tz);
        }
      }
    }
    if (this.wallRun) {
      const wr = this.wallRun;
      wr.timer += dt;
      const stillWall = this.world.physics.findWall(this.pos.x, this.pos.z, this.radius + 0.18, this.pos.y, this.height);
      if (this.jumpBuf > 0) {
        const jStat = this.getJumpStat() * (this.flow ? this.flow.getJumpMul() : 1.0);
        this.vel.x = wr.nx * 7.8 + wr.tx * 4.5;
        this.vel.z = wr.nz * 7.8 + wr.tz * 4.5;
        this.vel.y = 10.0 * jStat;
        this.yaw = Math.atan2(this.vel.x, this.vel.z);
        this.wallRun = null;
        this.wallRunCooldown = 0.45;
        this.jumpBuf = 0;
        this.parkourChain++;
        if (this.flow) this.flow.addMove('wallrun', this.pos);
        this.rig.triggerFlip();
        this.particles.ring(this.pos.x, this.pos.y + 0.25, this.pos.z, '#fbbf24', 1.25);
        if (this.audio.playWallJump) this.audio.playWallJump();
        if (this.onTrick) this.onTrick('DUVAR KOŞUSU!', this.pos);
      } else if (!stillWall || wr.timer >= wr.maxDur || this.grounded) {
        this.wallRun = null;
        this.wallRunCooldown = 0.45;
      } else {
        const wrSpd = Math.max(8.2, baseSpd * 1.35);
        this.vel.x = wr.tx * wrSpd;
        this.vel.z = wr.tz * wrSpd;
        this.vel.y = Math.max(-0.8, this.vel.y - 3.6 * dt);
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        this.pos.y += this.vel.y * dt;
        this.world.physics.resolve(this.pos, this.radius, this.pos.y, this.height);
        this.yaw = Math.atan2(wr.tx, wr.tz);
        if (Math.random() < dt * 14) this.particles.dust(this.pos.x - wr.nx * 0.2, this.pos.y + 0.15, this.pos.z - wr.nz * 0.2, 1);
        this.rig.root.position.copy(this.pos);
        this.rig.root.rotation.y = this.yaw;
        this.rig.update(dt, { mode: 'wallrun', speed: wrSpd, vy: this.vel.y, turnRate: 0, groundDist: this.pos.y, wallRunSide: wr.side });
        this.updateCamera(dt, t);
        return;
      }
    }

    // Zıplama (coyote + buffer + bağlamsal hedefli sıçrama + süper çömelme sıçraması + duvar coyote/sıçrama + çift/üçlü zıplama)
    if (this.grounded) { this.coyote = 0.14; this.jumpsUsed = 0; this.wallJumpsUsed = 0; this.airPounceUsed = false; this._wallCoyote = 0; this._lastWall = null; }
    else {
      this.coyote = Math.max(0, this.coyote - dt);
      const touchWall = this.world.physics.findWall(this.pos.x, this.pos.z, this.radius + 0.04, this.pos.y, this.height);
      if (touchWall) {
        this._lastWall = touchWall;
        this._wallCoyote = 0.14;
      } else {
        this._wallCoyote = Math.max(0, this._wallCoyote - dt);
      }
    }

    const maxJumps = inZoom ? 3 : 2;
    const maxWallJumps = catId === 'ponpon' ? 3 : 2;
    if (this.jumpBuf > 0) {
      const canFirst = this.coyote > 0;
      const wall = (!canFirst && this.wallJumpCooldown <= 0 && this.wallJumpsUsed < maxWallJumps)
        ? (this.world.physics.findWall(this.pos.x, this.pos.z, this.radius, this.pos.y, this.height) || (this._wallCoyote > 0 ? this._lastWall : null))
        : null;
      const canAir = !canFirst && !wall && this.jumpsUsed < maxJumps;
      if (canFirst && this.parkour && this.parkour.target && this.crouchCharge < 0.45) {
        this.parkour.launchArc(this, this.parkour.target);
        return;
      }
      if (canFirst) {
        const jStat = this.getJumpStat() * (inZoom ? 1.1 : 1.0) * (this.flow ? this.flow.getJumpMul() : 1.0);
        const charge = this.crouchCharge;
        if (charge >= 0.45) {
          this.vel.y = (9.8 + 3.4 * charge) * jStat;
          this.vel.x += Math.sin(this.yaw) * 2.4;
          this.vel.z += Math.cos(this.yaw) * 2.4;
          this.shake = Math.max(this.shake, 0.15);
          this.parkourChain++;
          if (this.flow) this.flow.addMove('superjump', this.pos);
          this.particles.ring(this.pos.x, this.pos.y + 0.08, this.pos.z, '#ffd047', 1.65);
          if (this.audio.playSuperJump) this.audio.playSuperJump();
          if (this.bus) this.bus.emit('player:acrobat', { kind: 'superjump', chain: this.parkourChain });
          if (this.onTrick) this.onTrick('SÜPER SIÇRAMA!', this.pos);
        } else {
          this.vel.y = 9.8 * jStat;
          this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 6);
          this.audio.playJump(false);
        }
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuf = 0;
        this.crouching = false;
        this.crouchToggle = false;
        this.crouchCharge = 0;
        this.jumpsUsed = 1;
        this.rig.triggerSquash(-0.26);
      } else if (wall) {
        const jStat = this.getJumpStat() * (inZoom ? 1.08 : 1.0) * (this.flow ? this.flow.getJumpMul() : 1.0);
        this.vel.x = wall.nx * 8.6;
        this.vel.z = wall.nz * 8.6;
        this.vel.y = 9.4 * jStat;
        this.yaw = Math.atan2(wall.nx, wall.nz);
        this.wallJumpsUsed++;
        this.wallJumpCooldown = 0.32;
        this.jumpBuf = 0;
        this.jumpsUsed = Math.min(this.jumpsUsed, maxJumps - 1);
        this.parkourChain++;
        if (this.flow) this.flow.addMove('walljump', this.pos);
        this.rig.triggerFlip();
        this.rig.triggerSquash(-0.28);
        this.particles.ring(this.pos.x, this.pos.y + 0.25, this.pos.z, '#38bdf8', 1.15);
        this.particles.dust(this.pos.x, this.pos.y + 0.12, this.pos.z, 6);
        if (this.audio.playWallJump) this.audio.playWallJump();
        if (this.bus) this.bus.emit('player:acrobat', { kind: 'walljump', chain: this.parkourChain });
        if (this.onTrick) this.onTrick('DUVAR SIÇRAMA!', this.pos);
      } else if (canAir) {
        const jStat = this.getJumpStat() * (inZoom ? 1.1 : 1.0);
        this.vel.y = 8.9 * jStat;
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuf = 0;
        this.crouching = false;
        this.crouchToggle = false;
        this.jumpsUsed++;
        this.rig.triggerSquash(-0.26);
        this.rig.triggerFlip();
        this.particles.ring(this.pos.x, this.pos.y + 0.15, this.pos.z, inZoom ? '#4dff9a' : '#ffcf7a', 0.9);
        this.audio.playJump(true);
      }
    }

    // Yerçekimi (Beyaz Ponpon havada Space basılı tutulursa tüy gibi süzülür; zıplama tepe noktasında hafif apex hang-time!)
    const glide = !this.grounded && this.vel.y < 0 && catId === 'ponpon' && this.keys.has('Space');
    const grav = glide ? 10 : (!this.grounded && Math.abs(this.vel.y) < 1.8 ? 24.5 * 0.80 : 24.5);
    this.vel.y = Math.max(glide ? -4.4 : -28, this.vel.y - grav * dt);

    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.world.physics.resolve(this.pos, this.radius, this.pos.y, this.height);

    this.pos.y += this.vel.y * dt;
    if (this.vel.y > 0) {
      const ceil = this.world.physics.ceilingAt(this.pos.x, this.pos.z, this.radius, prevY);
      if (this.pos.y + this.height > ceil) {
        this.pos.y = ceil - this.height;
        this.vel.y = 0;
      }
    }

    // Havadayken ağaç gövdesine pençe tırmanışı
    if (!this.grounded && mag > 0.25 && this.parkour && this.parkour.tryTreeClimb(this, this.world)) {
      return;
    }

    // Havadayken ileri gidiyorsa otomatik kenar tutunma & tırmanma!
    if (!this.grounded && this.vel.y > -7 && this.mantleCooldown <= 0 && mag > 0.25) {
      const ledge = this.world.physics.findLedge(this.pos.x, this.pos.z, this.yaw, this.pos.y, this.radius);
      if (ledge) {
        this.mantle = {
          startX: this.pos.x, startY: this.pos.y, startZ: this.pos.z,
          endX: ledge.lx, endY: ledge.top, endZ: ledge.lz,
          t: 0, dur: 0.18
        };
        this.audio.playJump(false);
        this.rig.triggerSquash(-0.18);
        return;
      }
    }

    // Kampüs rüzgar hızlandırıcı platformu kontrolü
    if (this.world.speedBoosters && this.pos.y < 0.75) {
      for (const sb of this.world.speedBoosters) {
        if (sb.cooldown > 0) continue;
        if (Math.hypot(this.pos.x - sb.x, this.pos.z - sb.z) < 1.55) {
          sb.cooldown = 4.0;
          this.windBoostTimer = 2.6;
          this.stamina = Math.min(100, this.stamina + 25);
          this.exhausted = false;
          this.parkourChain++;
          if (this.flow) this.flow.addMove('windboost', this.pos);
          this.vel.x += Math.sin(sb.yaw) * 6.5;
          this.vel.z += Math.cos(sb.yaw) * 6.5;
          this.shake = Math.max(this.shake, 0.14);
          this.particles.ring(sb.x, 0.08, sb.z, '#2dd4bf', 2.2);
          if (this.audio.playWindBoost) this.audio.playWindBoost();
          if (this.bus) this.bus.emit('player:windBoost');
          if (this.onWindBoost) this.onWindBoost(sb);
          break;
        }
      }
    }

    // Yaylı kafe şemsiyesi trambolini kontrolü
    if (!this.grounded && this.vel.y <= 1.5 && this.world.bouncePads) {
      for (const bp of this.world.bouncePads) {
        if (Math.hypot(this.pos.x - bp.x, this.pos.z - bp.z) < bp.r && Math.abs(this.pos.y - bp.y) < 0.65) {
          this.vel.y = 14.8 * this.getJumpStat();
          bp.squash = 1.0;
          this.jumpsUsed = 1;
          this.airPounceUsed = false;
          this.parkourChain++;
          if (this.flow) this.flow.addMove('bounce', this.pos);
          this.rig.triggerFlip();
          this.shake = Math.max(this.shake, 0.16);
          this.particles.ring(bp.x, bp.y + 0.1, bp.z, '#ffcf6e', 2.0);
          if (this.audio.playBounce) this.audio.playBounce();
          if (this.onBouncePad) this.onBouncePad(bp);
          break;
        }
      }
    }

    const groundY = this.world.physics.groundAt(this.pos.x, this.pos.z, this.radius, Math.max(prevY, this.pos.y));
    const wasGrounded = this.grounded;
    if (this.pos.y <= groundY + 0.01 && this.vel.y <= 0) {
      const impact = -this.vel.y;
      this.pos.y = groundY;
      this.vel.y = 0;
      this.grounded = true;
      if (!wasGrounded) {
        if (wetness > 0.25 && impact > 3.5 && this.pos.y < 0.05 && !this.world.isGrass(this.pos.x, this.pos.z) && this.world.triggerRipple) {
          this.world.triggerRipple(this.pos.x, this.pos.z, 1.0);
        }
        if (this.parkourChain >= 2 && this.onParkourCombo) {
          this.onParkourCombo(this.parkourChain, this.pos);
        }
        this.parkourChain = 0;
    if (this.flow) this.flow.reset();
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this._slideFxTimer = 0;
    this.wallRun = null;
    this.wallRunCooldown = 0;
    this._wallCoyote = 0;
    this._lastWall = null;
    this._camLeadX = 0;
    this._camLeadZ = 0;
    this._camLandDip = 0;
    this._breathTimer = 1.6;
        if (impact > 7.2 && (this.rollBuffer > 0 || this.pounceTimer > 0)) {
          this.rollTimer = 0.34;
          this.rollBoostTimer = 1.8;
          this.rollBuffer = 0;
          this.stamina = Math.min(100, this.stamina + 22);
          this.exhausted = false;
          this._camLandDip = -Math.min(0.24, impact * 0.018);
          if (this.flow) this.flow.addMove('roll', this.pos);
          if (this.audio.playRoll) this.audio.playRoll();
          this.particles.ring(this.pos.x, this.pos.y + 0.06, this.pos.z, '#38bdf8', 1.25);
          if (this.onLandingRoll) this.onLandingRoll(this.pos);
        } else if (impact > 4.5) {
          this._camLandDip = -Math.min(0.24, impact * 0.018);
          this.rig.triggerSquash(Math.min(0.32, impact * 0.024));
          this.particles.dust(this.pos.x, this.pos.y + 0.04, this.pos.z, impact > 11 ? 10 : 5);
          this.audio.playLand(impact);
          if (impact > 12) this.shake = Math.max(this.shake, 0.16);
        }
      }
    } else {
      this.grounded = false;
    }

    // Yüksek platform başarımı bildirimi
    if (this.grounded && this.pos.y >= 1.4 && this.bus) {
      const bucket = `${Math.round(this.pos.x / 8)}_${Math.round(this.pos.z / 8)}`;
      this.bus.emit('player:elevated', bucket);
    }

    // Adım sesleri
    const horizSpd = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizSpd > 0.9 && !this.crouching) {
      this.stepDist += horizSpd * dt;
      const stride = sprinting || inZoom ? 1.55 : 1.15;
      if (this.stepDist >= stride) {
        this.stepDist = 0;
        const surf = this.world.detectSurface ? this.world.detectSurface(this.pos, wetness) : (this.pos.y < 0.05 && this.world.isGrass(this.pos.x, this.pos.z) ? 'grass' : 'stone');
        const onGrass = surf === 'grass';
        if (this.audio.playSurfaceStep) this.audio.playSurfaceStep(surf, sprinting || inZoom);
        else this.audio.playStep(onGrass, sprinting || inZoom);
        if (wetness > 0.28 && !onGrass && this.world.decals) {
          this.world.decals.addPawPrint(this.pos.x, this.pos.y, this.pos.z, this.yaw);
        }
        if (wetness > 0.25 && !onGrass && this.world.triggerRipple) {
          this.world.triggerRipple(this.pos.x, this.pos.z, sprinting || inZoom ? 0.65 : 0.42);
        }
        if (sprinting || inZoom) {
          if (wetness > 0.32 && !onGrass && this.particles.splash) {
            this.particles.splash(this.pos.x, this.pos.y + 0.04, this.pos.z, 5);
          } else {
            this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 2);
          }
        }
      }
    }
    if (inZoom && Math.random() < dt * 28) {
      this.particles.burst(this.pos.x, this.pos.y + 0.3, this.pos.z, {
        count: 1, sprite: 6, color: '#4dff9a', speed: 1.2, life: 0.65, size: 0.36, gravity: -0.5
      });
    }
    if (this.windBoostTimer > 0 && Math.random() < dt * 22) {
      this.particles.scentOrb(
        this.pos.x + (Math.random() - 0.5) * 0.45,
        this.pos.y + 0.34,
        this.pos.z + (Math.random() - 0.5) * 0.45,
        Math.random() < 0.55 ? '#5eead4' : '#fde047'
      );
    }
    if (this.simitBuffTimer > 0 && Math.random() < dt * 8) {
      this.particles.scentOrb(
        this.pos.x + (Math.random() - 0.5) * 0.45,
        this.pos.y + 0.34,
        this.pos.z + (Math.random() - 0.5) * 0.45,
        '#fbbf24'
      );
    }
    if (this.freshBuffTimer > 0 && Math.random() < dt * 9) {
      this.particles.scentOrb(
        this.pos.x + (Math.random() - 0.5) * 0.42,
        this.pos.y + 0.30,
        this.pos.z + (Math.random() - 0.5) * 0.42,
        '#7dd3fc'
      );
    }
    if (this.rankLevel >= 5 && Math.random() < dt * 5.5) {
      this.particles.scentOrb(this.pos.x + (Math.random() - 0.5) * 0.5, this.pos.y + 0.38, this.pos.z + (Math.random() - 0.5) * 0.5, '#ffd047');
    }
    if (this.flow && this.flow.level >= 2 && horizSpd > 6 && Math.random() < dt * (4 + this.flow.level * 2.2)) {
      this.particles.scentOrb(this.pos.x + (Math.random() - 0.5) * 0.4, this.pos.y + 0.28, this.pos.z + (Math.random() - 0.5) * 0.4, '#fbbf24');
    }
    // Serin akşam veya karlı havada kedinin ağzından yumuşak nefes buharı
    if ((night > 0.42 || this.particles.snowEnabled) && horizSpd < 2.2) {
      this._breathTimer -= dt;
      if (this._breathTimer <= 0) {
        this._breathTimer = 2.4 + Math.random() * 0.9;
        const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw);
        if (this.particles.breathPuff) {
          this.particles.breathPuff(this.pos.x + nfx * 0.34, this.pos.y + (this.crouching ? 0.30 : 0.44), this.pos.z + nfz * 0.34, nfx, nfz);
        }
      }
    }

    // Kedi rig güncelleme
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.yaw;

    let mode = 'idle';
    if (this.slideTimer > 0) {
      mode = 'slide'; this.idleTimer = 0; this.groomMode = null;
    } else if (this.rollTimer > 0) {
      mode = 'roll'; this.idleTimer = 0; this.groomMode = null;
    } else if (this.scratchTimer > 0) {
      mode = 'scratch'; this.idleTimer = 0; this.groomMode = null;
    } else if (this.emoteTimer > 0 && this.emoteMode) {
      mode = this.emoteMode; this.idleTimer = 0; this.groomMode = null;
    } else if (this.pounceTimer > 0) {
      mode = 'pounce'; this.idleTimer = 0; this.groomMode = null;
    } else if (!this.grounded) {
      mode = this.vel.y > 0.5 ? 'jump' : 'fall'; this.idleTimer = 0; this.groomMode = null;
    } else if (this.interactAnim > 0) {
      mode = 'happy'; this.idleTimer = 0; this.groomMode = null;
    } else if (this.crouching) {
      mode = 'crouch'; this.idleTimer = 0; this.groomMode = null;
    } else if (horizSpd > 7.2) {
      mode = 'run'; this.idleTimer = 0; this.groomMode = null;
    } else if (horizSpd > 0.65) {
      mode = 'walk'; this.idleTimer = 0; this.groomMode = null;
    } else {
      this.idleTimer += dt;
      if (this.idleTimer > 3.8) {
        if (this.groomTimer > 0) {
          this.groomTimer -= dt;
          mode = this.groomMode || 'sit';
        } else {
          mode = 'sit';
          if (this.idleTimer >= this.nextGroomAt) {
            this.groomMode = Math.random() < 0.68 ? 'groom' : 'stretch';
            this.groomTimer = 1.9;
            this.nextGroomAt = this.idleTimer + 6.5 + Math.random() * 3.5;
          }
        }
      }
    }

    let lookTarget = null;
    if (this.lookInterest && mode !== 'run' && mode !== 'pounce' && mode !== 'groom') {
      const dx = this.lookInterest.x - this.pos.x;
      const dz = this.lookInterest.z - this.pos.z;
      const dy = this.lookInterest.y - (this.pos.y + 0.5);
      const targetYaw = Math.atan2(dx, dz);
      const diff = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(diff) < 1.35) {
        lookTarget = { yaw: diff * 0.72, pitch: THREE.MathUtils.clamp(-dy * 0.25, -0.3, 0.3) };
      }
    }

    if (this.compassTimer > 0 && this.compassTarget) {
      this.compassTimer -= dt;
      const a = Math.atan2(this.compassTarget.x - this.pos.x, this.compassTarget.z - this.pos.z);
      this.compassMesh.visible = true;
      this.compassMesh.position.set(this.pos.x + Math.sin(a) * 1.15, this.pos.y + 0.58 + Math.sin(t * 6) * 0.06, this.pos.z + Math.cos(a) * 1.15);
      this.compassMesh.rotation.y = a;
      this.compassMesh.material.color.set(this.compassTarget.kind === 'kitten' ? '#ff6ba6' : '#ff9f43');
      this.compassMesh.material.opacity = Math.min(0.92, this.compassTimer * 0.6);
    } else {
      this.compassMesh.visible = false;
    }

    const groundDist = Math.max(0, this.pos.y - this.world.physics.groundAt(this.pos.x, this.pos.z, this.radius, this.pos.y));
    const dropY = this.pos.y - groundDist;
    if (!this.grounded && groundDist > 0.18 && this.camMode !== 3) {
      this.dropRing.visible = true;
      this.dropRing.position.set(this.pos.x, dropY + 0.032, this.pos.z);
      const ds = THREE.MathUtils.clamp(1.25 - groundDist * 0.06, 0.58, 1.15);
      this.dropRing.scale.setScalar(ds);
      this.dropRing.material.opacity = THREE.MathUtils.clamp(0.55 - groundDist * 0.05, 0.14, 0.52);
    } else {
      this.dropRing.visible = false;
    }

    if (this.crouchCharge > 0.08 && this.grounded && this.camMode !== 3) {
      this.chargeRing.visible = true;
      this.chargeRing.position.set(this.pos.x, this.pos.y + 0.034, this.pos.z);
      this.chargeRing.scale.setScalar(0.75 + this.crouchCharge * 1.15);
      this.chargeRing.material.opacity = 0.28 + this.crouchCharge * 0.52;
      this.chargeRing.material.color.set(this.crouchCharge >= 0.45 ? '#ffd047' : '#38bdf8');
    } else {
      this.chargeRing.visible = false;
    }

    const wantSpeedFX = (sprinting && horizSpd > 7 ? 0.55 : 0) + (this.pounceTimer > 0 ? 0.45 : 0) + (inZoom ? 0.4 : 0) + (this.windBoostTimer > 0 ? 0.55 : 0) + (this.skidBoostTimer > 0 ? 0.35 : 0);
    this.speedFX += (Math.min(1, wantSpeedFX) - this.speedFX) * Math.min(1, dt * 8);

    // Zemin eğim açısı (basamak/rampa geçişinde doğal gövde uyumu)
    let targetSlope = 0;
    if (this.grounded) {
      const fxS = Math.sin(this.yaw) * 0.38, fzS = Math.cos(this.yaw) * 0.38;
      const gF = this.world.physics.groundAt(this.pos.x + fxS, this.pos.z + fzS, 0.16, this.pos.y + 0.45);
      const gB = this.world.physics.groundAt(this.pos.x - fxS, this.pos.z - fzS, 0.16, this.pos.y + 0.45);
      targetSlope = THREE.MathUtils.clamp(Math.atan2(gB - gF, 0.76), -0.32, 0.32);
    }
    this.slopePitch += (targetSlope - this.slopePitch) * Math.min(1, dt * 10);

    this.rig.update(dt, {
      mode,
      speed: horizSpd,
      vy: this.vel.y,
      turnRate: this.turnRate,
      lookTarget,
      groundDist,
      crouchCharge: this.crouchCharge,
      slopePitch: this.slopePitch,
      worldPos: this.pos,
      yaw: this.yaw,
      physics: this.world.physics,
      grounded: this.grounded,
      onBalanceBeam: this.onBalanceBeam
    });

    const flowFov = this.flow ? this.flow.level * 1.15 : 0;
    const wantFov = Math.min(73, ((inZoom || this.windBoostTimer > 0) ? 70 : (this.pounceTimer > 0 ? 67 : (sprinting && horizSpd > 7 ? 63 : (this.crouching ? 52 : 56)))) + flowFov);
    this.fov += (wantFov - this.fov) * Math.min(1, dt * 6);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    this.updateCamera(dt, t);
  }

  updateCamera(dt, t) {
    this.shake = Math.max(0, this.shake - dt * 1.4);
    if (this.tourOrbit && !this.dragging) {
      this.camYaw += dt * 0.30;
    }
    if (this._camRecenterTimer > 0) {
      this._camRecenterTimer = Math.max(0, this._camRecenterTimer - dt);
      const goalYaw = this.yaw + Math.PI;
      const diff = ((goalYaw - this.camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.camYaw += diff * Math.min(1, dt * 12);
    }
    if (this.rig && !this.inPhotoMode) {
      this.rig.root.visible = this.camMode !== 3;
    }

    // 3: Kedi Gözü (1. Şahıs POV)
    if (this.camMode === 3 && !this.inPhotoMode) {
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      const bob = this.grounded && hSpd > 0.5 ? Math.sin(t * (hSpd > 6 ? 15 : 10)) * 0.028 : 0;
      const eyeY = this.pos.y + (this.crouching ? 0.28 : 0.44) + bob;
      const fx = Math.sin(this.camYaw + Math.PI);
      const fz = Math.cos(this.camYaw + Math.PI);
      const lookX = this.pos.x + fx * 6;
      const lookZ = this.pos.z + fz * 6;
      const lookY = eyeY - Math.sin(this.camPitch - 0.12) * 3.5;
      this.camera.position.set(this.pos.x + fx * 0.16, eyeY, this.pos.z + fz * 0.16);
      if (this.shake > 0.005) {
        this.camera.position.x += Math.sin(t * 58) * this.shake * 0.08;
        this.camera.position.y += Math.cos(t * 72) * this.shake * 0.07;
      }
      this.camTarget.set(lookX, lookY, lookZ);
      this.camera.lookAt(this.camTarget);
      return;
    }

    const yOff = this.crouching ? 0.58 : (this.camMode === 1 ? 0.58 : this.camMode === 2 ? 1.15 : 0.85);
    const sideOff = this.camMode === 1 ? 0.38 : 0;
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const leadTgtX = THREE.MathUtils.clamp(this.vel.x * 0.065, -0.68, 0.68);
    const leadTgtZ = THREE.MathUtils.clamp(this.vel.z * 0.065, -0.68, 0.68);
    const leadDamp = Math.min(1, dt * 6);
    this._camLeadX += (leadTgtX - this._camLeadX) * leadDamp;
    this._camLeadZ += (leadTgtZ - this._camLeadZ) * leadDamp;
    this._camLandDip *= Math.exp(-dt * 9);
    const target = this._tmpV.set(
      this.pos.x + rightX * sideOff + this._camLeadX,
      this.pos.y + yOff + this._camLandDip,
      this.pos.z + rightZ * sideOff + this._camLeadZ
    );
    this.camTarget.lerp(target, Math.min(1, dt * 14));

    const cosP = Math.cos(this.camPitch), sinP = Math.sin(this.camPitch);
    const dir = this._tmpV2.set(Math.sin(this.camYaw) * cosP, sinP, Math.cos(this.camYaw) * cosP);

    let dist = this.camDist;
    this.raycaster.set(this.camTarget, dir);
    this.raycaster.far = dist + 0.4;
    const hits = this.raycaster.intersectObjects(this.world.cameraBlockers, false);
    if (hits.length && hits[0].distance < dist) dist = Math.max(1.3, hits[0].distance - 0.35);
    const pullRate = dist < this._camDistSmooth ? 18 : 6;
    this._camDistSmooth += (dist - this._camDistSmooth) * Math.min(1, dt * pullRate);
    dist = this._camDistSmooth;

    const desired = this._tmpV3.copy(this.camTarget).addScaledVector(dir, dist);
    if (desired.y < 0.45) desired.y = 0.45;
    this.camCurrent.lerp(desired, Math.min(1, dt * 12));

    this.camera.position.copy(this.camCurrent);
    if (this.shake > 0.005) {
      this.camera.position.x += Math.sin(t * 58) * this.shake * 0.16;
      this.camera.position.y += Math.cos(t * 72) * this.shake * 0.14;
    }
    this.camera.lookAt(this.camTarget);
    // Yüksek hızda dönüşlerde ve duvar koşusunda sinematik kamera yatması
    const hSpdC = Math.hypot(this.vel.x, this.vel.z);
    const wrRoll = this.wallRun ? this.wallRun.side * 0.075 : 0;
    const wantRoll = (hSpdC > 4.5 ? THREE.MathUtils.clamp(-this.turnRate * 0.011, -0.032, 0.032) : 0) + wrRoll;
    this.camRoll += (wantRoll - this.camRoll) * Math.min(1, dt * 8);
    if (Math.abs(this.camRoll) > 0.0005) {
      this.camera.rotateZ(this.camRoll);
    }
  }

  updatePhotoCamera(dt) {
    if (this.compassMesh) this.compassMesh.visible = false;
    if (this.rig) {
      this.rig.root.visible = true;
      this.rig.update(dt, { mode: this.photoPose || 'idle', groundDist: 0 });
    }
    const focus = this._tmpV.set(this.pos.x, this.pos.y + 0.45, this.pos.z);
    const cosP = Math.cos(this.photoPitch), sinP = Math.sin(this.photoPitch);
    const px = focus.x + Math.sin(this.photoYaw) * cosP * this.photoDist;
    const py = Math.max(0.25, focus.y + sinP * this.photoDist);
    const pz = focus.z + Math.cos(this.photoYaw) * cosP * this.photoDist;
    this.camera.position.lerp(this._tmpV2.set(px, py, pz), Math.min(1, dt * 10));
    this.camera.lookAt(focus);
  }
}
