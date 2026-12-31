// Dinamik Hava Sistemi: Açık Altın Saat / İstanbul Yağmuru / Boğaz Fırtınası / Yılbaşı Karı
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { isMobileDevice } from '../engine/rendererBackend.js';

export const WEATHERS = [
  { id: 'clear', label: 'Açık', fullLabel: 'Açık Altın Saat', icon: 'fa-sun', rain: 0, snow: 0, wet: 0.0, cloud: 0.16, wind: 1.0, storm: false },
  { id: 'rain', label: 'Yağmur', fullLabel: 'İstanbul Yağmuru', icon: 'fa-cloud-rain', rain: 0.78, snow: 0, wet: 0.92, cloud: 0.78, wind: 1.75, storm: false },
  { id: 'storm', label: 'Fırtına', fullLabel: 'Boğaz Fırtınası', icon: 'fa-cloud-bolt', rain: 1.0, snow: 0, wet: 1.0, cloud: 0.96, wind: 2.55, storm: true },
  { id: 'snow', label: 'Kar', fullLabel: 'Yılbaşı Karı', icon: 'fa-snowflake', rain: 0, snow: 1, wet: 0.28, cloud: 0.54, wind: 1.25, storm: false }
];

const RAIN_COUNT = 1200;
const SPLASH_COUNT = 36;

export class WeatherSystem {
  constructor(scene, audio, particles, quality = 'ultra') {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.quality = quality;

    this.idx = 0; // Varsayılan: Açık Altın Saat (R ile geçiş)
    this.rainIntensity = 0;
    this.wetness = 0;
    this.cloudCover = 0.16;
    this.windBoost = 1.0;
    this.lightningFlash = 0;

    this._lightningSeq = 0;
    this._lightningTimer = 7 + Math.random() * 5;
    this._thunderDelay = -1;

    this._activeRainCount = RAIN_COUNT;
    this._buildRain();
    this._buildSplashes();
    this._buildSpray();
    this.applyQuality(quality);
  }

  get current() {
    return WEATHERS[this.idx];
  }

  setWeatherById(id) {
    const found = WEATHERS.findIndex((w) => w.id === id);
    if (found >= 0) this.idx = found;
    return this.current;
  }

  cycle() {
    this.idx = (this.idx + 1) % WEATHERS.length;
    const cur = this.current;
    if (this.particles) {
      this.particles.snowEnabled = cur.snow > 0.5;
    }
    if (cur.storm) {
      this._lightningTimer = 2.8 + Math.random() * 3.0;
    }
    return cur;
  }

  syncSnowSetting(snowOn) {
    if (this.current.id === 'snow' && !snowOn) {
      this.idx = 0;
    }
    if (this.particles) {
      this.particles.snowEnabled = this.current.snow > 0.5 || snowOn;
    }
  }

  applyQuality(q, batterySaver = false) {
    this.quality = q;
    const isMob = isMobileDevice();
    const active = (isMob && batterySaver) ? 260 : isMob ? Math.min(520, q === 'low' ? 260 : 520) : (q === 'low' ? 360 : q === 'medium' ? 680 : q === 'high' ? 960 : RAIN_COUNT);
    this._activeRainCount = active;
    if (this.rainLines) {
      this.rainLines.geometry.setDrawRange(0, active * 2);
    }
  }

  _buildRain() {
    this.rainPos = new Float32Array(RAIN_COUNT * 6);
    this.rainSeeds = new Float32Array(RAIN_COUNT * 3);
    const fracs = new Float32Array(RAIN_COUNT * 2);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 22;
      const rz = (Math.random() - 0.5) * 44;
      this.rainSeeds[i * 3] = rx;
      this.rainSeeds[i * 3 + 1] = ry;
      this.rainSeeds[i * 3 + 2] = rz;
      const k = i * 6;
      this.rainPos[k] = rx; this.rainPos[k + 1] = ry; this.rainPos[k + 2] = rz;
      this.rainPos[k + 3] = rx + 0.08; this.rainPos[k + 4] = ry - 0.85; this.rainPos[k + 5] = rz + 0.04;
      fracs[i * 2] = 0.0;
      fracs[i * 2 + 1] = 1.0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    g.setAttribute('aFrac', new THREE.BufferAttribute(fracs, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color('#dce8f8') }
      },
      vertexShader: `
        attribute float aFrac;
        varying float vFrac;
        varying float vCamFade;
        void main() {
          vFrac = aFrac;
          vCamFade = smoothstep(2.4, 5.2, length(cameraPosition - position));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vFrac;
        varying float vCamFade;
        void main() {
          float a = smoothstep(0.0, 0.85, vFrac) * vCamFade * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }`
    });
    this.rainLines = new THREE.LineSegments(g, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  _buildSplashes() {
    this.splashes = [];
    const ringG = new THREE.RingGeometry(0.036, 0.044, 18).rotateX(-Math.PI / 2);
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const m = new THREE.Mesh(
        ringG,
        new THREE.MeshBasicMaterial({
          color: '#c8d8ee',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        })
      );
      m.visible = false;
      this.scene.add(m);
      this.splashes.push({ m, life: Math.random() * 0.28, maxLife: 0.26 });
    }
  }

  _buildSpray() {
    this.sprays = [];
    const dropG = new THREE.SphereGeometry(0.010, 5, 4);
    for (let i = 0; i < 24; i++) {
      const dropMat = new THREE.MeshBasicMaterial({
        color: '#b8d0ea', transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(dropG, dropMat);
      m.scale.set(0.7, 1.55, 0.7);
      m.visible = false;
      this.scene.add(m);
      this.sprays.push({ m, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.24 });
    }
  }

  update(dt, focusPos) {
    const tgt = this.current;
    const rate = Math.min(1, dt * 1.45);
    this.rainIntensity += (tgt.rain - this.rainIntensity) * rate;
    this.wetness += (tgt.wet - this.wetness) * Math.min(1, dt * 0.65);
    this.cloudCover += (tgt.cloud - this.cloudCover) * rate;
    this.windBoost += (tgt.wind - this.windBoost) * rate;

    if (this.audio && this.audio.setRainLevel) {
      this.audio.setRainLevel(this.rainIntensity);
    }

    // Yağmur çizgileri
    const showRain = this.rainIntensity > 0.03;
    this.rainLines.visible = showRain;
    if (showRain && focusPos) {
      this.rainMat.uniforms.uOpacity.value = Math.min(0.46, this.rainIntensity * 0.38);
      const speed = 25 + this.rainIntensity * 6;
      const sx = 0.09 * this.windBoost;
      const sz = 0.045 * this.windBoost;
      const lenY = 0.72 + this.rainIntensity * 0.42;
      const arr = this.rainPos;
      const s = this.rainSeeds;
      const activeN = this._activeRainCount || RAIN_COUNT;
      for (let i = 0; i < activeN; i++) {
        let rx = s[i * 3] + sx * 12 * dt;
        let ry = s[i * 3 + 1] - speed * dt;
        let rz = s[i * 3 + 2] + sz * 12 * dt;
        if (ry < 0) ry += 22;
        if (rx > 22) rx -= 44; else if (rx < -22) rx += 44;
        if (rz > 22) rz -= 44; else if (rz < -22) rz += 44;
        s[i * 3] = rx; s[i * 3 + 1] = ry; s[i * 3 + 2] = rz;

        const wx = focusPos.x + rx;
        const wz = focusPos.z + rz;
        const k = i * 6;
        arr[k] = wx;
        arr[k + 1] = ry;
        arr[k + 2] = wz;
        arr[k + 3] = wx + sx * 1.15;
        arr[k + 4] = ry - lenY;
        arr[k + 5] = wz + sz * 1.15;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // Zemin yağmur damlası sıçrama halkaları
    const showSplash = this.rainIntensity > 0.16 && focusPos;
    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      if (!showSplash) {
        sp.m.visible = false;
        continue;
      }
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.life = 0.18 + Math.random() * 0.18;
        sp.maxLife = sp.life;
        sp.m.position.set(
          focusPos.x + (Math.random() - 0.5) * 26,
          0.032,
          focusPos.z + (Math.random() - 0.5) * 26
        );
        sp.m.visible = true;
      }
      const p = 1 - sp.life / sp.maxLife;
      sp.m.scale.setScalar(0.45 + p * 1.35);
      sp.m.material.opacity = (1 - p) * 0.22 * this.rainIntensity;
    }

    // Zıplayan mikro yağmur damlası spreyi
    const showSpray = this.rainIntensity > 0.35 && focusPos && this.sprays;
    if (this.sprays) {
      for (let i = 0; i < this.sprays.length; i++) {
        const dr = this.sprays[i];
        if (!showSpray) { dr.m.visible = false; continue; }
        dr.life -= dt;
        if (dr.life <= 0) {
          dr.life = 0.20 + Math.random() * 0.14;
          dr.maxLife = dr.life;
          dr.x = focusPos.x + (Math.random() - 0.5) * 18;
          dr.z = focusPos.z + (Math.random() - 0.5) * 18;
          dr.y = 0.04;
          dr.vx = (Math.random() - 0.5) * 0.85;
          dr.vy = 1.45 + Math.random() * 1.1;
          dr.vz = (Math.random() - 0.5) * 0.85;
          dr.m.material.opacity = 0;
          dr.m.visible = true;
        } else {
          dr.x += dr.vx * dt;
          dr.y += dr.vy * dt;
          dr.z += dr.vz * dt;
          dr.vy -= 9.2 * dt;
          if (dr.y < 0.03) {
            dr.m.visible = false;
          } else {
            const frac = Math.max(0, Math.min(1, dr.life / dr.maxLife));
            dr.m.material.opacity = Math.sin(frac * Math.PI) * 0.28 * this.rainIntensity;
          }
        }
        dr.m.position.set(dr.x, Math.max(0.03, dr.y), dr.z);
      }
    }

    // Fırtına şimşek ve gök gürültüsü
    if (tgt.storm) {
      this._lightningTimer -= dt;
      if (this._lightningTimer <= 0) {
        this._lightningSeq = 0.48;
        this._lightningTimer = 6.5 + Math.random() * 6.5;
        this._thunderDelay = 0.32 + Math.random() * 0.58;
      }
    }
    if (this._lightningSeq > 0) {
      this._lightningSeq = Math.max(0, this._lightningSeq - dt);
      const t = this._lightningSeq;
      // Çift çakma (gerçekçi şimşek darbesi!)
      this.lightningFlash = (t > 0.34 || (t > 0.14 && t < 0.25)) ? Math.min(1, t * 2.6) : 0.12 * t;
    } else {
      this.lightningFlash *= Math.exp(-dt * 12);
    }

    if (this._thunderDelay > 0) {
      this._thunderDelay -= dt;
      if (this._thunderDelay <= 0 && this.audio && this.audio.playThunder) {
        this.audio.playThunder();
      }
    }
  }
}
