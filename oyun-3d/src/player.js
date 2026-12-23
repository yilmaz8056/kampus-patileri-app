// Pro Kedi Kontrolcüsü: Dayanıklılık (Stamina), Sinsi Çömelme (Ctrl/V), Atılma (F), Otomatik Kenar Tırmanma (Ledge Mantle), Skid, Groom/Stretch & Akıllı Kamera
import * as THREE from '../vendor/three/build/three.module.min.js';
import { CatRig } from './catModel.js';
import { YUVA } from './config.js';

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

    // Q-Miyav 3B pusula oku
    const arrG = new THREE.ConeGeometry(0.14, 0.36, 4).rotateX(Math.PI / 2);
    this.compassMesh = new THREE.Mesh(arrG, new THREE.MeshBasicMaterial({ color: '#ff9f43', transparent: true, opacity: 0, toneMapped: false }));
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
    this.fov = 56;
    if (this.rig) {
      this.rig.root.position.copy(this.pos);
      this.rig.root.rotation.y = this.yaw;
    }
    this.camCurrent.set(0, 3.2, 11.2);
    this.camTarget.set(0, 0.85, 5.5);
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
    const inZoom = this.zoomiesTimer > 0;
    if (!inZoom && this.stamina < 22) return false;
    if (!inZoom) this.stamina = Math.max(0, this.stamina - 22);

    const bonus = this.crouching ? 1.22 : 1.0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const launchSpd = 12.6 * this.getSpeedStat() * bonus * (inZoom ? 1.18 : 1.0);
    this.vel.x = fx * launchSpd;
    this.vel.z = fz * launchSpd;
    this.vel.y = 5.4 * this.getJumpStat() * bonus;
    this.grounded = false;
    this.coyote = 0;
    this.crouching = false;
    this.crouchToggle = false;
    this.pounceTimer = 0.36;
    this.pounceCooldown = 0.65;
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

  triggerMeow() {
    if (this.meowCooldown > 0) return false;
    this.meowCooldown = 0.75;
    if (this.rig) this.rig.triggerSquash(-0.14);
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
      if (e.code === 'KeyF' && this.activePlay) this.triggerPounce();
      if (e.code === 'KeyV' && this.activePlay) this.crouchToggle = !this.crouchToggle;
      if (e.code === 'KeyQ' && this.activePlay) this.triggerMeow();
      if (e.code === 'KeyE' && this.activePlay && this.onInteract) this.onInteract();
      if (e.code === 'KeyC' && this.activePlay) this.cycleCameraMode();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });

    const canvas = document.getElementById('game-canvas');
    const pointers = new Map();
    let prevPinch = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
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
    this.crouchToggle = !this.crouchToggle;
    return this.crouchToggle;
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

  getSpeedStat() { return this.catData ? this.catData.stats.speed : 1; }
  getJumpStat() { return this.catData ? this.catData.stats.jump : 1; }
  getBagMax() { return this.catData ? this.catData.stats.bag : 12; }
  getMagnetStat() { return this.catData ? this.catData.stats.magnet : 1; }

  update(dt, t, wetness = 0) {
    if (!this.rig) return;
    this.meowCooldown = Math.max(0, this.meowCooldown - dt);
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.interactAnim = Math.max(0, this.interactAnim - dt);
    this.pounceTimer = Math.max(0, this.pounceTimer - dt);
    this.pounceCooldown = Math.max(0, this.pounceCooldown - dt);
    this.mantleCooldown = Math.max(0, this.mantleCooldown - dt);
    this.skidCooldown = Math.max(0, this.skidCooldown - dt);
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
        this.mantle = null;
        this.mantleCooldown = 0.28;
        this.rig.triggerSquash(0.2);
        this.particles.dust(this.pos.x, this.pos.y + 0.04, this.pos.z, 5);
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

    const inZoom = this.zoomiesTimer > 0;
    const wantCrouch = this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.crouchToggle;
    this.crouching = this.grounded && wantCrouch && !inZoom;
    this.isStealth = this.crouching;

    const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && mag > 0.1 && !this.crouching;
    const sprinting = wantSprint && (inZoom || (!this.exhausted && this.stamina > 2));

    // Dayanıklılık (Stamina) yenilenmesi / tüketimi
    if (inZoom) {
      this.stamina = 100;
      this.exhausted = false;
    } else if (sprinting) {
      this.stamina = Math.max(0, this.stamina - 18 * dt);
      if (this.stamina <= 0.5) this.exhausted = true;
    } else {
      const nearYuva = Math.hypot(this.pos.x - YUVA.x, this.pos.z - YUVA.z) < 8.5;
      const regen = (mag < 0.08 && this.grounded ? 32 : 22) * (nearYuva ? 1.45 : 1.0);
      this.stamina = Math.min(100, this.stamina + regen * dt);
      if (this.exhausted && this.stamina >= 28) this.exhausted = false;
    }

    const baseSpd = 6.2 * this.getSpeedStat();
    const maxSpd = baseSpd * (this.crouching ? 0.48 : sprinting ? 1.56 : 1.0) * (inZoom ? 1.38 : 1.0);

    const sinY = Math.sin(this.camYaw), cosY = Math.cos(this.camYaw);
    const moveX = ix * cosY + iz * sinY;
    const moveZ = -ix * sinY + iz * cosY;

    const accel = this.pounceTimer > 0 ? 6 : (this.grounded ? 36 : 16);
    const drag = this.pounceTimer > 0 ? 1.8 : (this.grounded ? 14 : 3.2);
    if (mag > 0.06 && this.stunTimer <= 0) {
      // Keskin dönüşte pati kayması (skid dust!)
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && hSpd > 6.5 && this.skidCooldown <= 0) {
        const dot = (this.vel.x * moveX + this.vel.z * moveZ) / hSpd;
        if (dot < -0.3) {
          this.skidCooldown = 0.28;
          this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 5);
          this.rig.triggerSquash(0.16);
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

    // Zıplama (coyote + buffer + çift zıplama + zoomies üçlü zıplama)
    if (this.grounded) { this.coyote = 0.14; this.jumpsUsed = 0; }
    else this.coyote = Math.max(0, this.coyote - dt);

    const maxJumps = inZoom ? 3 : 2;
    if (this.jumpBuf > 0) {
      const canFirst = this.coyote > 0;
      const canAir = !canFirst && this.jumpsUsed < maxJumps;
      if (canFirst || canAir) {
        const jStat = this.getJumpStat() * (inZoom ? 1.1 : 1.0);
        this.vel.y = (canFirst ? 9.8 : 8.9) * jStat;
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuf = 0;
        this.crouching = false;
        this.crouchToggle = false;
        this.jumpsUsed = canFirst ? 1 : this.jumpsUsed + 1;
        this.rig.triggerSquash(-0.26);
        if (canAir) {
          this.rig.triggerFlip();
          this.particles.ring(this.pos.x, this.pos.y + 0.15, this.pos.z, inZoom ? '#4dff9a' : '#ffcf7a', 0.9);
          this.audio.playJump(true);
        } else {
          this.particles.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, 6);
          this.audio.playJump(false);
        }
      }
    }

    this.vel.y = Math.max(-28, this.vel.y - 24.5 * dt);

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

    const groundY = this.world.physics.groundAt(this.pos.x, this.pos.z, this.radius, Math.max(prevY, this.pos.y));
    const wasGrounded = this.grounded;
    if (this.pos.y <= groundY + 0.01 && this.vel.y <= 0) {
      const impact = -this.vel.y;
      this.pos.y = groundY;
      this.vel.y = 0;
      this.grounded = true;
      if (!wasGrounded && impact > 4.5) {
        this.rig.triggerSquash(Math.min(0.32, impact * 0.024));
        this.particles.dust(this.pos.x, this.pos.y + 0.04, this.pos.z, impact > 11 ? 10 : 5);
        this.audio.playLand(impact);
        if (impact > 12) this.shake = Math.max(this.shake, 0.16);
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
        const onGrass = this.pos.y < 0.05 && this.world.isGrass(this.pos.x, this.pos.z);
        this.audio.playStep(onGrass, sprinting || inZoom);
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

    // Kedi rig güncelleme
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.yaw;

    let mode = 'idle';
    if (this.pounceTimer > 0) {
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
    this.rig.update(dt, {
      mode,
      speed: horizSpd,
      vy: this.vel.y,
      turnRate: this.turnRate,
      lookTarget,
      groundDist
    });

    const wantFov = inZoom ? 70 : (this.pounceTimer > 0 ? 67 : (sprinting && horizSpd > 7 ? 63 : (this.crouching ? 52 : 56)));
    this.fov += (wantFov - this.fov) * Math.min(1, dt * 6);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    this.updateCamera(dt, t);
  }

  updateCamera(dt, t) {
    this.shake = Math.max(0, this.shake - dt * 1.4);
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
    const target = this._tmpV.set(
      this.pos.x + rightX * sideOff,
      this.pos.y + yOff,
      this.pos.z + rightZ * sideOff
    );
    this.camTarget.lerp(target, Math.min(1, dt * 14));

    const cosP = Math.cos(this.camPitch), sinP = Math.sin(this.camPitch);
    const dir = this._tmpV2.set(Math.sin(this.camYaw) * cosP, sinP, Math.cos(this.camYaw) * cosP);

    let dist = this.camDist;
    this.raycaster.set(this.camTarget, dir);
    this.raycaster.far = dist + 0.4;
    const hits = this.raycaster.intersectObjects(this.world.cameraBlockers, false);
    if (hits.length && hits[0].distance < dist) dist = Math.max(1.3, hits[0].distance - 0.35);

    const desired = this._tmpV3.copy(this.camTarget).addScaledVector(dir, dist);
    if (desired.y < 0.45) desired.y = 0.45;
    this.camCurrent.lerp(desired, Math.min(1, dt * 12));

    this.camera.position.copy(this.camCurrent);
    if (this.shake > 0.005) {
      this.camera.position.x += Math.sin(t * 58) * this.shake * 0.16;
      this.camera.position.y += Math.cos(t * 72) * this.shake * 0.14;
    }
    this.camera.lookAt(this.camTarget);
  }

  updatePhotoCamera(dt) {
    if (this.rig) this.rig.root.visible = true;
    const focus = this._tmpV.set(this.pos.x, this.pos.y + 0.45, this.pos.z);
    const cosP = Math.cos(this.photoPitch), sinP = Math.sin(this.photoPitch);
    const px = focus.x + Math.sin(this.photoYaw) * cosP * this.photoDist;
    const py = Math.max(0.25, focus.y + sinP * this.photoDist);
    const pz = focus.z + Math.cos(this.photoYaw) * cosP * this.photoDist;
    this.camera.position.lerp(this._tmpV2.set(px, py, pz), Math.min(1, dt * 10));
    this.camera.lookAt(focus);
  }
}
