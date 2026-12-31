// 3-Noktalı Fiziksel Aydınlatma + 3-Kademeli Enerji-Korunumlu CSM + PCSS-tarzı Yumuşak Gölge + Boğaz Gökyüzü Dolgu
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { isMobileDevice } from './rendererBackend.js';

export class LightingRig {
  constructor(scene, quality = 'ultra') {
    this.scene = scene;
    this.quality = quality;
    this.csmMode = 3; // 3 = ultra masaüstü (3 kademe), 2 = high masaüstü, 1 = tek kademe
    this.useCsm = true;
    this._baseSunInt = 2.6;
    this._baseHemiInt = 0.88;
    this._baseFillInt = 0.36;
    this._fillDayCol = new THREE.Color('#86b2de');
    this._fillGoldenCol = new THREE.Color('#6f88b8');
    this._fillNightCol = new THREE.Color('#314878');
    this._lampScratch = [];

    // Yarıküre gökyüzü / zemin sıçrama ışığı
    this.hemi = new THREE.HemisphereLight('#a4c4e0', '#545b42', 0.88);
    this.scene.add(this.hemi);

    // Kademe 0 (Hero Yakın CSM): +/-10m yüksek çözünürlüklü gölge haritası (~0.98cm texel -> pati, çim & bordür!)
    this.sun = new THREE.DirectionalLight('#fff2db', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 190;
    this.sun.shadow.bias = -0.00014;
    this.sun.shadow.normalBias = 0.010;
    this.sun.shadow.radius = 1.35;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Kademe 1 (Orta CSM): +/-32m yakın yapılar, ağaçlar & benekli yaprak gölgesi
    this.sunMid = new THREE.DirectionalLight('#fff2db', 0);
    this.sunMid.castShadow = true;
    this.sunMid.shadow.camera.near = 5;
    this.sunMid.shadow.camera.far = 230;
    const M = 32;
    this.sunMid.shadow.camera.left = -M;
    this.sunMid.shadow.camera.right = M;
    this.sunMid.shadow.camera.top = M;
    this.sunMid.shadow.camera.bottom = -M;
    this.sunMid.shadow.bias = -0.00034;
    this.sunMid.shadow.normalBias = 0.026;
    this.sunMid.shadow.radius = 2.6;
    this.scene.add(this.sunMid);
    this.scene.add(this.sunMid.target);

    // Kademe 2 (Uzak CSM): +/-96m tüm kampüs & koru siluet gölgesi
    this.sunFar = new THREE.DirectionalLight('#fff2db', 0);
    this.sunFar.castShadow = true;
    this.sunFar.shadow.camera.near = 5;
    this.sunFar.shadow.camera.far = 300;
    const F = 96;
    this.sunFar.shadow.camera.left = -F;
    this.sunFar.shadow.camera.right = F;
    this.sunFar.shadow.camera.top = F;
    this.sunFar.shadow.camera.bottom = -F;
    this.sunFar.shadow.bias = -0.00050;
    this.sunFar.shadow.normalBias = 0.042;
    this.sunFar.shadow.radius = 4.2;
    this.scene.add(this.sunFar);
    this.scene.add(this.sunFar.target);

    // Karşı yön soğuk Boğaz suyu & gökyüzü dolgu ışığı
    this.skyFill = new THREE.DirectionalLight('#86b0dc', 0.36);
    this.skyFill.castShadow = false;
    this.scene.add(this.skyFill);
    this.scene.add(this.skyFill.target);

    // Yakınlık tabanlı yumuşak geçişli sokak & bollard lamba havuzu (8 ışık + masaüstü yakın 2 gölgeli fener!)
    this.lampLights = [];
    this._shadowLampCap = 0;
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight('#ffbd72', 0, 22, 1.5);
      l.userData.curInt = 0;
      l.shadow.mapSize.set(256, 256);
      l.shadow.bias = -0.002;
      l.shadow.camera.near = 0.4;
      l.shadow.camera.far = 15;
      this.scene.add(l);
      this.lampLights.push(l);
    }
    this._probeCol = new THREE.Color('#545b42');
    this._biomeProbes = [
      { x: 0, z: 0, c: new THREE.Color('#5b5244') },     // Kuzey Meydan sıcak traverten
      { x: 67, z: 61, c: new THREE.Color('#645947') },   // Güney Meydan kireçtaşı
      { x: 16, z: -26, c: new THREE.Color('#3d5430') },  // Kuzey Park yeşil çayır
      { x: 86, z: 0, c: new THREE.Color('#364d5e') },    // Manzara serin Boğaz
      { x: 0, z: -3.2, c: new THREE.Color('#694c34') }   // BUHAY Yuva sıcak ahşap
    ];

    this.applyQuality(quality);
  }

  _ensureMapSize(light, sz) {
    if (light.shadow.mapSize.width !== sz) {
      light.shadow.mapSize.set(sz, sz);
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
    }
  }

  applyQuality(q, batterySaver = false) {
    this.quality = q;
    const isMob = isMobileDevice();
    const saver = Boolean(batterySaver);
    this.csmMode = (isMob || saver) ? 1 : (q === 'ultra' ? 3 : q === 'high' ? 2 : 1);
    this.useCsm = this.csmMode >= 2;

    if (this.csmMode === 3) {
      this._ensureMapSize(this.sun, 2048);
      this._ensureMapSize(this.sunMid, 1024);
      this._ensureMapSize(this.sunFar, 1024);
      const b0 = 10;
      if (this.sun.shadow.camera.right !== b0) {
        this.sun.shadow.camera.left = -b0;
        this.sun.shadow.camera.right = b0;
        this.sun.shadow.camera.top = b0;
        this.sun.shadow.camera.bottom = -b0;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
      this.sun.shadow.radius = 1.35;
      this.sun.castShadow = true;
      this.sunMid.visible = true;
      this.sunMid.castShadow = true;
      this.sunFar.visible = true;
      this.sunFar.castShadow = true;
    } else if (this.csmMode === 2) {
      this._ensureMapSize(this.sun, 1024);
      this._ensureMapSize(this.sunFar, 1024);
      const b0 = 20;
      if (this.sun.shadow.camera.right !== b0) {
        this.sun.shadow.camera.left = -b0;
        this.sun.shadow.camera.right = b0;
        this.sun.shadow.camera.top = b0;
        this.sun.shadow.camera.bottom = -b0;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
      this.sun.shadow.radius = 2.0;
      this.sun.castShadow = true;
      this.sunMid.visible = false;
      this.sunMid.castShadow = false;
      this.sunMid.intensity = 0;
      this.sunFar.visible = true;
      this.sunFar.castShadow = true;
    } else {
      const mapSize = (saver && isMob) ? 512 : isMob ? 1024 : (q === 'ultra' ? 2048 : (q === 'high' || q === 'medium') ? 1024 : 512);
      this._ensureMapSize(this.sun, mapSize);
      const sBound = (saver && isMob) ? 20 : isMob ? 24 : 44;
      if (this.sun.shadow.camera.right !== sBound) {
        this.sun.shadow.camera.left = -sBound;
        this.sun.shadow.camera.right = sBound;
        this.sun.shadow.camera.top = sBound;
        this.sun.shadow.camera.bottom = -sBound;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
      this.sun.shadow.radius = (saver && isMob) ? 1.5 : 2.4;
      this.sun.castShadow = q !== 'low';
      this.sunMid.visible = false;
      this.sunMid.castShadow = false;
      this.sunMid.intensity = 0;
      this.sunFar.visible = false;
      this.sunFar.castShadow = false;
      this.sunFar.intensity = 0;
    }
    this.skyFill.visible = q !== 'low' && !(saver && isMob);

    const active = (saver && isMob) ? 2 : isMob ? 4 : (q === 'low' ? 2 : q === 'medium' ? 4 : q === 'high' ? 6 : 8);
    this._shadowLampCap = (isMob || saver) ? 0 : (q === 'ultra' ? 2 : q === 'high' ? 1 : 0);
    this.lampLights.forEach((l, i) => {
      l.visible = i < active;
      if (i >= this._shadowLampCap) l.castShadow = false;
    });
  }

  setAtmosphere({ sunCol, sunInt, ambSky, ambGnd, ambInt, night = 0 }) {
    if (sunCol) {
      this.sun.color.copy(sunCol);
      this.sunMid.color.copy(sunCol);
      this.sunFar.color.copy(sunCol);
    }
    if (sunInt !== undefined) {
      this._baseSunInt = sunInt;
      if (this.csmMode === 3) {
        this.sun.intensity = sunInt * 0.48;
        this.sunMid.intensity = sunInt * 0.30;
        this.sunFar.intensity = sunInt * 0.22;
      } else if (this.csmMode === 2) {
        this.sun.intensity = sunInt * 0.64;
        this.sunMid.intensity = 0;
        this.sunFar.intensity = sunInt * 0.36;
      } else {
        this.sun.intensity = sunInt;
        this.sunMid.intensity = 0;
        this.sunFar.intensity = 0;
      }
    }
    if (ambSky) this.hemi.color.copy(ambSky);
    if (ambGnd) this.hemi.groundColor.copy(ambGnd);
    if (ambInt !== undefined) {
      this.hemi.intensity = ambInt;
      this._baseHemiInt = ambInt;
    }
    if (night < 0.5) {
      this.skyFill.color.copy(this._fillDayCol).lerp(this._fillGoldenCol, night * 2.0);
    } else {
      this.skyFill.color.copy(this._fillGoldenCol).lerp(this._fillNightCol, (night - 0.5) * 2.0);
    }
    this._baseFillInt = THREE.MathUtils.lerp(0.42, 0.20, night);
    this.skyFill.intensity = this._baseFillInt;
  }

  update(dt, focusPos, sunDir, { cloud = 0.16, rain = 0, effNight = 0, lightFlash = 0, lampPositions = [], camFwd = null } = {}) {
    const baseSun = this._baseSunInt ?? this.sun.intensity;
    const baseHemi = this._baseHemiInt ?? this.hemi.intensity;
    const baseFill = this._baseFillInt ?? 0.36;
    const totalSun = Math.max(0.28, baseSun * (1 - cloud * 0.42)) + lightFlash * 3.8;

    if (this.csmMode === 3) {
      // Enerji korunumlu 3-kademeli CSM bölüşümü: 0.48 + 0.30 + 0.22 = 1.00
      this.sun.intensity = totalSun * 0.48;
      this.sunMid.intensity = totalSun * 0.30;
      this.sunFar.intensity = totalSun * 0.22;

      const fx0 = focusPos.x + (camFwd ? camFwd.x * 2.8 : 0);
      const fz0 = focusPos.z + (camFwd ? camFwd.z * 2.8 : 0);
      const nx = Math.round(fx0 * 8) * 0.125;
      const nz = Math.round(fz0 * 8) * 0.125;
      this.sun.target.position.set(nx, 0, nz);
      this.sun.position.set(nx + sunDir.x * 75, sunDir.y * 75, nz + sunDir.z * 75);

      const mx = Math.round((focusPos.x + (camFwd ? camFwd.x * 10 : 0)) * 2) * 0.5;
      const mz = Math.round((focusPos.z + (camFwd ? camFwd.z * 10 : 0)) * 2) * 0.5;
      this.sunMid.target.position.set(mx, 0, mz);
      this.sunMid.position.set(mx + sunDir.x * 100, sunDir.y * 100, mz + sunDir.z * 100);

      const fx = Math.round(focusPos.x);
      const fz = Math.round(focusPos.z);
      this.sunFar.target.position.set(fx, 0, fz);
      this.sunFar.position.set(fx + sunDir.x * 145, sunDir.y * 145, fz + sunDir.z * 145);
    } else if (this.csmMode === 2) {
      this.sun.intensity = totalSun * 0.64;
      this.sunMid.intensity = 0;
      this.sunFar.intensity = totalSun * 0.36;

      const fx0 = focusPos.x + (camFwd ? camFwd.x * 5 : 0);
      const fz0 = focusPos.z + (camFwd ? camFwd.z * 5 : 0);
      const nx = Math.round(fx0 * 4) * 0.25;
      const nz = Math.round(fz0 * 4) * 0.25;
      this.sun.target.position.set(nx, 0, nz);
      this.sun.position.set(nx + sunDir.x * 80, sunDir.y * 80, nz + sunDir.z * 80);

      const fx = Math.round(focusPos.x);
      const fz = Math.round(focusPos.z);
      this.sunFar.target.position.set(fx, 0, fz);
      this.sunFar.position.set(fx + sunDir.x * 130, sunDir.y * 130, fz + sunDir.z * 130);
    } else {
      this.sun.intensity = totalSun;
      this.sunMid.intensity = 0;
      this.sunFar.intensity = 0;
      const ahead = isMobileDevice() ? 3.5 : 0;
      const fx = focusPos.x + (camFwd ? camFwd.x * ahead : 0);
      const fz = focusPos.z + (camFwd ? camFwd.z * ahead : 0);
      const tx = Math.round(fx * 4) * 0.25;
      const tz = Math.round(fz * 4) * 0.25;
      this.sun.target.position.set(tx, 0, tz);
      this.sun.position.set(tx + sunDir.x * 95, sunDir.y * 95, tz + sunDir.z * 95);
    }

    this.hemi.intensity = baseHemi + lightFlash * 1.4;
    if (this._biomeProbes) {
      let wSum = 0.001, pr = 0, pg = 0, pb = 0;
      for (const prb of this._biomeProbes) {
        const d2 = (focusPos.x - prb.x) ** 2 + (focusPos.z - prb.z) ** 2;
        const w = 1 / (1 + d2 * 0.0045);
        wSum += w; pr += prb.c.r * w; pg += prb.c.g * w; pb += prb.c.b * w;
      }
      this._probeCol.setRGB(pr / wSum, pg / wSum, pb / wSum);
      this.hemi.groundColor.lerp(this._probeCol, Math.min(1, (dt || 0.016) * 2.5) * 0.25);
    }
    this.skyFill.intensity = baseFill * (1 + cloud * 0.22 + rain * 0.10) + lightFlash * 0.6;

    const sx = Math.round(focusPos.x * 4) * 0.25;
    const sz = Math.round(focusPos.z * 4) * 0.25;
    this.skyFill.target.position.set(sx, 0, sz);
    this.skyFill.position.set(sx - sunDir.x * 65, 46, sz - sunDir.z * 65);

    const damp = 1 - Math.exp(-Math.min(dt || 0.016, 0.1) * 9);
    if (effNight > 0.08 && lampPositions && lampPositions.length) {
      const scratch = this._lampScratch;
      const nLamps = lampPositions.length;
      scratch.length = nLamps;
      for (let i = 0; i < nLamps; i++) {
        const lp = lampPositions[i];
        const x = lp[0], z = lp[1], y = lp.length > 2 ? lp[2] : 4.1;
        let slot = scratch[i];
        if (!slot) slot = scratch[i] = { x: 0, y: 0, z: 0, d2: 0 };
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.d2 = (x - focusPos.x) ** 2 + (z - focusPos.z) ** 2;
      }
      scratch.sort((a, b) => a.d2 - b.d2);
      for (let i = 0; i < this.lampLights.length; i++) {
        const l = this.lampLights[i];
        const p = scratch[i];
        if (!l.visible || !p) {
          l.userData.curInt += (0 - l.userData.curInt) * damp;
          l.intensity = l.userData.curInt;
          continue;
        }
        l.position.set(p.x, p.y, p.z);
        const targetInt = effNight * (p.y < 2.2 ? 13 : 18);
        l.userData.curInt += (targetInt - l.userData.curInt) * damp;
        l.intensity = l.userData.curInt;
        l.castShadow = i < this._shadowLampCap && effNight > 0.15 && l.intensity > 1.5;
      }
    } else {
      for (const l of this.lampLights) {
        l.userData.curInt += (0 - l.userData.curInt) * damp;
        l.intensity = l.userData.curInt;
        l.castShadow = false;
      }
    }
  }
}
