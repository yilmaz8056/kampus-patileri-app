// GTA Tarzı Yaramazlık Yıldızları (★☆☆) • Araç Alarmı & İzini Kaybettirme Sistemi
import * as THREE from '../../vendor/three/build/three.module.min.js';

export class MischiefSystem {
  constructor(scene, world, audio, particles, bus = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;

    this.stars = 0;           // 0..3
    this.heatTimer = 0;
    this.cooling = false;
    this.carCooldowns = new Map();
    this.activeAlarms = [];
    this._hazardG = new THREE.SphereGeometry(0.11, 8, 6);

    if (this.bus) {
      this.bus.on('prop:knock', (pr) => {
        const msg = pr && pr.kind === 'ball' ? 'Kampüs topunu koşturdun!' : 'Kahve bardağını devirdin!';
        if (this._cb) this.addStar(msg, this._cb, 0);
      });
    }
  }

  reset() {
    this.stars = 0;
    this.heatTimer = 0;
    this.cooling = false;
    this.carCooldowns.clear();
    for (const al of this.activeAlarms) {
      al.orbs.forEach((o) => this.scene.remove(o));
      if (al.mat) al.mat.dispose();
    }
    this.activeAlarms.length = 0;
  }

  getHaydutBoost() {
    return 1 + this.stars * 0.12;
  }

  addStar(reason, callbacks = null, bonusScore = 60) {
    const prev = this.stars;
    this.stars = Math.min(3, this.stars + 1);
    this.heatTimer = 11 + this.stars * 2.5;
    this.cooling = false;
    if (this.audio && this.audio.playStarUp) this.audio.playStarUp();
    if (callbacks) {
      if (bonusScore > 0 && callbacks.onMischief) callbacks.onMischief(bonusScore, reason, this.stars > prev);
      else if (callbacks.toast) callbacks.toast(`${reason} (★${this.stars})`, 'warn');
    }
  }

  _spawnAlarm(carIdx, spot) {
    const orbs = [];
    const mat = new THREE.MeshBasicMaterial({ color: '#ffae2b', toneMapped: false });
    const corners = [[-0.85, -1.9], [0.85, -1.9], [-0.85, 1.9], [0.85, 1.9]];
    for (const [cx, cz] of corners) {
      const m = new THREE.Mesh(this._hazardG, mat);
      m.position.set(spot.x + cx, 0.82, spot.z + cz);
      this.scene.add(m);
      orbs.push(m);
    }
    this.activeAlarms.push({ carIdx, timer: 5.5, mat, orbs, chirpT: 0 });
  }

  update(dt, t, player, dog, callbacks) {
    this._cb = callbacks;

    // Soğuma zamanlayıcıları
    for (const [k, v] of this.carCooldowns) {
      if (v - dt <= 0) this.carCooldowns.delete(k);
      else this.carCooldowns.set(k, v - dt);
    }

    // Park halindeki araçların tavanına zıplayınca araç alarmı tetiklenir!
    if (player.grounded && player.pos.y >= 1.38 && this.world.carSpots.length) {
      for (let i = 0; i < this.world.carSpots.length; i++) {
        if (this.carCooldowns.has(i)) continue;
        const sp = this.world.carSpots[i];
        const d = Math.hypot(player.pos.x - sp.x, player.pos.z - sp.z);
        if (d < 1.35 && Math.abs(player.pos.y - sp.top) < 0.35) {
          this.carCooldowns.set(i, 22);
          this._spawnAlarm(i, sp);
          this.particles.ring(sp.x, sp.top + 0.15, sp.z, '#ffae2b', 2.4);
          if (this.audio && this.audio.playCarAlarm) this.audio.playCarAlarm(1.0);
          if (this.noiseMgr) this.noiseMgr.emit(sp.x, sp.z, 24, 'alarm');
          this.addStar('Araç alarmını çaldırdın! +60', callbacks, 60);
          break;
        }
      }
    }

    // Aktif dörtlü flaşör animasyonu
    for (let i = this.activeAlarms.length - 1; i >= 0; i--) {
      const al = this.activeAlarms[i];
      al.timer -= dt;
      al.chirpT += dt;
      const blink = Math.sin(t * 14) > 0;
      al.orbs.forEach((o) => { o.visible = blink; });
      if (al.chirpT > 1.35 && al.timer > 0.6) {
        al.chirpT = 0;
        if (this.audio && this.audio.playCarAlarm) this.audio.playCarAlarm(0.65);
      }
      if (al.timer <= 0) {
        al.orbs.forEach((o) => this.scene.remove(o));
        al.mat.dispose();
        this.activeAlarms.splice(i, 1);
      }
    }

    // Yaramazlık Yıldızı soğuması & "İZİNİ KAYBETTİRDİN" bonusu
    if (this.stars > 0) {
      const chased = dog && dog.state === 'chase';
      if (chased) {
        this.cooling = false;
        this.heatTimer = Math.max(this.heatTimer, 7.5);
      } else {
        this.cooling = true;
        const mult = player.inBox ? 3.2 : ((player.isStealth || player.pos.y > 1.25) ? 2.1 : 1.0);
        this.heatTimer -= dt * mult;
        if (this.heatTimer <= 0) {
          this.stars = 0;
          this.heatTimer = 0;
          this.cooling = false;
          if (this.audio && this.audio.playEscaped) this.audio.playEscaped();
          if (callbacks && callbacks.onEscaped) callbacks.onEscaped();
        }
      }
    }
  }
}
