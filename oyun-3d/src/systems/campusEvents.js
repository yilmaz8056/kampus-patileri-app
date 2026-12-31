// Dinamik Kampüs Mini-Olayları: 5 Halkalı Parkur Yarışı & Sürpriz Altın Mama Yağmuru
import * as THREE from '../../vendor/three/build/three.module.min.js';

const START_GATE_POS = { x: 9.2, z: 7.4 };
const PARKOUR_ROUTE = [
  { x: 14.5, y: 1.0, z: 11.5 },
  { x: 22.0, y: 1.3, z: 16.5 },
  { x: 34.0, y: 2.0, z: 22.0 },
  { x: 25.0, y: 1.2, z: 5.0 },
  { x: 11.5, y: 1.0, z: -2.0 }
];
const RAIN_SPOTS = [
  { x: 14, z: -18, name: 'Kuzey Park' },
  { x: -24, z: 24, name: 'Meydan Çayırı' },
  { x: -16, z: -24, name: 'Kütüphane Yolu' },
  { x: 26, z: 6, name: 'Stepler Önü' }
];

export class CampusEvents {
  constructor(scene, world, audio, particles, bus = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.mode = 'idle';      // 'idle' | 'parkour' | 'rain' | 'laser'
    this.timer = 0;
    this.nextRainTimer = 24;
    this._eventToggle = 0;
    this.idx = 0;
    this.rainDrops = [];
    this.rainGot = 0;
    this.laserHits = 0;
    this.laserTarget = { x: 2.5, z: 3.5 };
    this.laserPause = 0;

    // Kuzey Meydan kenarında davetkâr Parkur Başlangıç Kapısı
    const gateGeo = new THREE.TorusGeometry(0.95, 0.06, 12, 32);
    this.startGateMat = new THREE.MeshBasicMaterial({
      color: '#2dd4bf', transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    this.startGate = new THREE.Mesh(gateGeo, this.startGateMat);
    this.startGate.position.set(START_GATE_POS.x, 1.05, START_GATE_POS.z);
    this.startGate.rotation.y = -0.65;
    this.root.add(this.startGate);

    const baseGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.92, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#ffcf6e', transparent: true, opacity: 0.34,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    baseGlow.position.set(START_GATE_POS.x, 0.04, START_GATE_POS.z);
    this.root.add(baseGlow);
    this.startBaseGlow = baseGlow;

    // Aktif parkur halkası
    this.activeGateMat = new THREE.MeshBasicMaterial({
      color: '#ffd047', transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    this.activeGate = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.075, 12, 32), this.activeGateMat);
    this.activeGate.visible = false;
    this.root.add(this.activeGate);

    // Altın Mama Yağmuru tanecikleri havuzu
    this.dropGeo = new THREE.OctahedronGeometry(0.22, 0);
    this.dropMat = new THREE.MeshStandardMaterial({
      color: '#ffd047', emissive: '#ffaa22', emissiveIntensity: 1.4,
      roughness: 0.16, metalness: 0.85, toneMapped: false
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.dropGeo, this.dropMat);
      m.visible = false;
      this.root.add(m);
      this.rainDrops.push({ m, x: 0, y: 0, z: 0, active: false, phase: i * 1.1 });
    }

    // Kırmızı Lazer Avı noktası & yumuşak zemin halesi
    this.laserGroup = new THREE.Group();
    const lDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#ff2442', toneMapped: false })
    );
    lDot.position.y = 0.06;
    const lHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.22, 22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#ff2442', transparent: true, opacity: 0.65,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      })
    );
    lHalo.position.y = 0.036;
    this.laserGroup.add(lDot, lHalo);
    this.laserGroup.visible = false;
    this.root.add(this.laserGroup);
    this.laserHalo = lHalo;
  }

  reset() {
    this.mode = 'idle';
    this.timer = 0;
    this.nextRainTimer = 24;
    this._eventToggle = 0;
    this.idx = 0;
    this.rainGot = 0;
    this.laserHits = 0;
    this.startGate.visible = true;
    this.startBaseGlow.visible = true;
    this.activeGate.visible = false;
    this.laserGroup.visible = false;
    for (const d of this.rainDrops) { d.active = false; d.m.visible = false; }
  }

  _startParkour(callbacks) {
    this.mode = 'parkour';
    this.idx = 0;
    this.timer = 35;
    this.startGate.visible = false;
    this.startBaseGlow.visible = false;
    this._placeActiveGate();
    if (this.audio && this.audio.playGatePass) this.audio.playGatePass(0);
    if (callbacks && callbacks.toast) callbacks.toast('Parkur Yarışı Başladı! 5 halkayı 35 sn içinde geç!', 'gold');
  }

  _placeActiveGate() {
    const pt = PARKOUR_ROUTE[this.idx];
    const gy = this.world.physics.topAt(pt.x, pt.z);
    this.activeGate.position.set(pt.x, gy + pt.y, pt.z);
    this.activeGate.visible = true;
  }

  _startRain(callbacks) {
    const sp = RAIN_SPOTS[(Math.random() * RAIN_SPOTS.length) | 0];
    this.mode = 'rain';
    this.timer = 28;
    this.rainGot = 0;
    this.startGate.visible = false;
    this.startBaseGlow.visible = false;
    this.rainDrops.forEach((d, i) => {
      const a = (i / this.rainDrops.length) * Math.PI * 2;
      const rad = 2.6 + (i % 2) * 1.8;
      d.x = sp.x + Math.cos(a) * rad;
      d.z = sp.z + Math.sin(a) * rad;
      d.y = this.world.physics.groundAt(d.x, d.z, 0.35, 2.2) + 0.55;
      d.active = true;
      d.m.position.set(d.x, d.y, d.z);
      d.m.visible = true;
    });
    if (callbacks && callbacks.toast) callbacks.toast(`Sürpriz! ${sp.name} bölgesinde Altın Mama Yağmuru!`, 'gold');
  }

  _startLaser(callbacks) {
    this.mode = 'laser';
    this.timer = 24;
    this.laserHits = 0;
    this.laserPause = 0.4;
    this.startGate.visible = false;
    this.startBaseGlow.visible = false;
    const startLy = this.world.physics.groundAt(2.5, 3.5, 0.22, 1.8);
    this.laserGroup.position.set(2.5, startLy, 3.5);
    this.laserGroup.visible = true;
    this._pickLaserSpot(0, 3);
    if (callbacks && callbacks.toast) callbacks.toast('Kırmızı Lazer Avı! 24 sn içinde 5 kez yakala!', 'warn');
  }

  _pickLaserSpot(px, pz) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3.2 + Math.random() * 6.8;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (tz < -0.5 && Math.abs(tx) < 3.5) continue;
      if (Math.hypot(tx - px, tz - pz) > 3.2) {
        this.laserTarget.x = tx;
        this.laserTarget.z = tz;
        return;
      }
    }
    this.laserTarget.x = 4.2;
    this.laserTarget.z = 5.2;
  }

  _finishEvent(won, callbacks, bonus = 350) {
    this.mode = 'idle';
    this.nextRainTimer = 42;
    this.activeGate.visible = false;
    this.laserGroup.visible = false;
    for (const d of this.rainDrops) { d.active = false; d.m.visible = false; }
    this.startGate.visible = true;
    this.startBaseGlow.visible = true;
    if (won) {
      if (this.audio && this.audio.playEventWin) this.audio.playEventWin();
      if (this.bus) this.bus.emit('event:complete');
      if (callbacks && callbacks.onEventComplete) callbacks.onEventComplete(bonus);
    } else if (callbacks && callbacks.toast) {
      callbacks.toast('Mini-olay süresi doldu — tekrar deneyebilirsin!', 'info');
    }
  }

  getHUDState() {
    if (this.mode === 'parkour') {
      return {
        active: true,
        label: `Parkur ${this.idx}/${PARKOUR_ROUTE.length}`,
        time: Math.ceil(this.timer)
      };
    }
    if (this.mode === 'rain') {
      return {
        active: true,
        label: `Altın Yağmur ${this.rainGot}/${this.rainDrops.length}`,
        time: Math.ceil(this.timer)
      };
    }
    if (this.mode === 'laser') {
      return {
        active: true,
        label: `Lazer Avı ${this.laserHits}/5`,
        time: Math.ceil(this.timer)
      };
    }
    return null;
  }

  getMinimapTarget() {
    if (this.mode === 'parkour' && this.activeGate.visible) {
      return { x: this.activeGate.position.x, z: this.activeGate.position.z, color: '#ffd047' };
    }
    if (this.mode === 'rain') {
      const d = this.rainDrops.find((q) => q.active);
      if (d) return { x: d.x, z: d.z, color: '#fbbf24' };
    }
    if (this.mode === 'laser' && this.laserGroup.visible) {
      return { x: this.laserGroup.position.x, z: this.laserGroup.position.z, color: '#ff2442' };
    }
    return { x: START_GATE_POS.x, z: START_GATE_POS.z, color: '#2dd4bf' };
  }

  update(dt, t, player, callbacks = null) {
    if (!player) return;
    const p = player.pos;

    if (this.mode === 'idle') {
      this.startGate.rotation.y = -0.65 + Math.sin(t * 0.9) * 0.14;
      this.startGateMat.opacity = 0.56 + 0.24 * Math.sin(t * 3.0);
      this.startBaseGlow.scale.setScalar(0.95 + 0.08 * Math.sin(t * 2.5));

      const gd = Math.hypot(p.x - START_GATE_POS.x, p.z - START_GATE_POS.z);
      if (gd < 1.15 && p.y < 1.9) {
        this._startParkour(callbacks);
        return;
      }
      this.nextRainTimer -= dt;
      if (this.nextRainTimer <= 0) {
        if (this._eventToggle % 2 === 0) this._startLaser(callbacks);
        else this._startRain(callbacks);
        this._eventToggle++;
      }
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this._finishEvent(false, callbacks);
      return;
    }

    if (this.mode === 'parkour') {
      this.activeGate.rotation.y += dt * 1.4;
      this.activeGateMat.opacity = 0.72 + 0.22 * Math.sin(t * 6.0);
      const gx = this.activeGate.position.x;
      const gy = this.activeGate.position.y;
      const gz = this.activeGate.position.z;
      if (Math.hypot(p.x - gx, p.z - gz) < 1.55 && Math.abs((p.y + 0.35) - gy) < 1.65) {
        this.idx++;
        if (this.audio && this.audio.playGatePass) this.audio.playGatePass(this.idx);
        this.particles.stars(gx, gy, gz, '#ffd047', 12);
        this.particles.ring(gx, Math.max(0.06, gy - 0.6), gz, '#2dd4bf', 1.8);
        if (callbacks && callbacks.onEventGate) callbacks.onEventGate(gx, gy, gz, 60);
        if (this.idx >= PARKOUR_ROUTE.length) {
          this.particles.confetti(p.x, p.y + 0.8, p.z, 36);
          this._finishEvent(true, callbacks);
        } else {
          this._placeActiveGate();
        }
      }
    } else if (this.mode === 'rain') {
      for (const d of this.rainDrops) {
        if (!d.active) continue;
        d.m.rotation.y = t * 2.8 + d.phase;
        d.m.position.y = d.y + Math.sin(t * 3.8 + d.phase) * 0.16;
        if (Math.hypot(p.x - d.x, p.z - d.z) < 1.25 && Math.abs(p.y - (d.y - 0.4)) < 1.2) {
          d.active = false;
          d.m.visible = false;
          this.rainGot++;
          if (this.audio && this.audio.playGatePass) this.audio.playGatePass(this.rainGot);
          this.particles.stars(d.x, d.y, d.z, '#ffd047', 10);
          if (callbacks && callbacks.onEventGate) callbacks.onEventGate(d.x, d.y, d.z, 60);
          if (this.rainGot >= this.rainDrops.length) {
            this.particles.confetti(p.x, p.y + 0.8, p.z, 36);
            this._finishEvent(true, callbacks);
            return;
          }
        }
      }
    } else if (this.mode === 'laser') {
      const lp = this.laserGroup.position;
      this.laserHalo.scale.setScalar(0.9 + 0.25 * Math.sin(t * 14));
      if (this.laserPause > 0) {
        this.laserPause -= dt;
      } else {
        const dx = this.laserTarget.x - lp.x;
        const dz = this.laserTarget.z - lp.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          this.laserPause = 0.55;
          this._pickLaserSpot(p.x, p.z);
        } else {
          const spd = 7.4;
          lp.x += (dx / dist) * spd * dt;
          lp.z += (dz / dist) * spd * dt;
          lp.y = this.world.physics.groundAt(lp.x, lp.z, 0.22, 1.8);
        }
      }
      const catchR = player.pounceTimer > 0 ? 1.55 : 0.95;
      if (Math.hypot(p.x - lp.x, p.z - lp.z) < catchR && Math.abs(p.y - lp.y) < 1.1) {
        this.laserHits++;
        if (this.audio && this.audio.playLaserCatch) this.audio.playLaserCatch(this.laserHits);
        this.particles.stars(lp.x, 0.2, lp.z, '#ff2442', 10);
        if (callbacks && callbacks.onEventGate) callbacks.onEventGate(lp.x, 0.3, lp.z, 55);
        if (this.laserHits >= 5) {
          this.particles.confetti(p.x, p.y + 0.8, p.z, 36);
          this._finishEvent(true, callbacks, 320);
        } else {
          this.laserPause = 0.15;
          this._pickLaserSpot(p.x, p.z);
        }
      }
    }
  }
}
