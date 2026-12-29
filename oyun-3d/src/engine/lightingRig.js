// 3-Noktalı Fiziksel Aydınlatma + 2-Kademeli Enerji-Korunumlu CSM Gölge Sistemi + Boğaz Gökyüzü Dolgu + Yumuşak Lamba Havuzu
import * as THREE from '../../vendor/three/build/three.module.min.js';

export class LightingRig {
  constructor(scene, quality = 'ultra') {
    this.scene = scene;
    this.quality = quality;
    this.useCsm = true;
    this._baseSunInt = 2.6;
    this._baseHemiInt = 0.88;
    this._baseFillInt = 0.36;
    this._fillDayCol = new THREE.Color('#86b2de');
    this._fillGoldenCol = new THREE.Color('#6f88b8');
    this._fillNightCol = new THREE.Color('#314878');

    // Yarıküre gökyüzü / zemin sıçrama ışığı
    this.hemi = new THREE.HemisphereLight('#a4c4e0', '#545b42', 0.88);
    this.scene.add(this.hemi);

    // Kademe 0 (Yakın CSM): +/-20m keskin gölge haritası (1.95cm texel -> benekli yaprak gölgesi!)
    this.sun = new THREE.DirectionalLight('#fff2db', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 200;
    this.sun.shadow.bias = -0.00026;
    this.sun.shadow.normalBias = 0.018;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Kademe 1 (Uzak CSM): +/-86m tüm kampüs & koru siluet gölgesi
    this.sunFar = new THREE.DirectionalLight('#fff2db', 0);
    this.sunFar.castShadow = true;
    this.sunFar.shadow.camera.near = 5;
    this.sunFar.shadow.camera.far = 280;
    const F = 86;
    this.sunFar.shadow.camera.left = -F;
    this.sunFar.shadow.camera.right = F;
    this.sunFar.shadow.camera.top = F;
    this.sunFar.shadow.camera.bottom = -F;
    this.sunFar.shadow.bias = -0.00045;
    this.sunFar.shadow.normalBias = 0.038;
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

  applyQuality(q) {
    this.quality = q;
    const isMob = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 820;
    this.useCsm = (q === 'ultra' || q === 'high') && !isMob;

    if (this.useCsm) {
      const map0 = q === 'ultra' ? 2048 : 1024;
      const map1 = q === 'ultra' ? 2048 : 1024;
      if (this.sun.shadow.mapSize.width !== map0) {
        this.sun.shadow.mapSize.set(map0, map0);
        if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      }
      if (this.sunFar.shadow.mapSize.width !== map1) {
        this.sunFar.shadow.mapSize.set(map1, map1);
        if (this.sunFar.shadow.map) { this.sunFar.shadow.map.dispose(); this.sunFar.shadow.map = null; }
      }
      const b0 = 20;
      if (this.sun.shadow.camera.right !== b0) {
        this.sun.shadow.camera.left = -b0;
        this.sun.shadow.camera.right = b0;
        this.sun.shadow.camera.top = b0;
        this.sun.shadow.camera.bottom = -b0;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
      this.sun.castShadow = true;
      this.sunFar.visible = true;
      this.sunFar.castShadow = true;
    } else {
      const mapSize = q === 'ultra' ? 2048 : (q === 'high' || q === 'medium') ? 1024 : 512;
      if (this.sun.shadow.mapSize.width !== mapSize) {
        this.sun.shadow.mapSize.set(mapSize, mapSize);
        if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      }
      const sBound = 44;
      if (this.sun.shadow.camera.right !== sBound) {
        this.sun.shadow.camera.left = -sBound;
        this.sun.shadow.camera.right = sBound;
        this.sun.shadow.camera.top = sBound;
        this.sun.shadow.camera.bottom = -sBound;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
      this.sun.castShadow = q !== 'low';
      this.sunFar.visible = false;
      this.sunFar.castShadow = false;
      this.sunFar.intensity = 0;
    }
    this.skyFill.visible = q !== 'low';

    const active = q === 'low' ? 2 : q === 'medium' ? 4 : q === 'high' ? 6 : (isMob ? 6 : 8);
    this._shadowLampCap = isMob ? 0 : (q === 'ultra' ? 2 : q === 'high' ? 1 : 0);
    this.lampLights.forEach((l, i) => {
      l.visible = i < active;
      if (i >= this._shadowLampCap) l.castShadow = false;
    });
  }

  setAtmosphere({ sunCol, sunInt, ambSky, ambGnd, ambInt, night = 0 }) {
    if (sunCol) {
      this.sun.color.copy(sunCol);
      this.sunFar.color.copy(sunCol);
    }
    if (sunInt !== undefined) {
      this._baseSunInt = sunInt;
      if (this.useCsm) {
        this.sun.intensity = sunInt * 0.64;
        this.sunFar.intensity = sunInt * 0.36;
      } else {
        this.sun.intensity = sunInt;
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

    if (this.useCsm) {
      // Enerji korunumlu CSM bölüşümü: 0.64 + 0.36 = 1.00
      this.sun.intensity = totalSun * 0.64;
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
      this.sunFar.intensity = 0;
      const tx = Math.round(focusPos.x * 4) * 0.25;
      const tz = Math.round(focusPos.z * 4) * 0.25;
      this.sun.target.position.set(tx, 0, tz);
      this.sun.position.set(tx + sunDir.x * 95, sunDir.y * 95, tz + sunDir.z * 95);
    }

    this.hemi.intensity = baseHemi + lightFlash * 1.4;
    // Kampüs bölge Irradiance Probe renk sıçrama harmanlaması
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
      const near = lampPositions
        .map((lp) => {
          const x = lp[0], z = lp[1], y = lp.length > 2 ? lp[2] : 4.1;
          return { x, y, z, d2: (x - focusPos.x) ** 2 + (z - focusPos.z) ** 2 };
        })
        .sort((a, b) => a.d2 - b.d2);
      for (let i = 0; i < this.lampLights.length; i++) {
        const l = this.lampLights[i];
        const p = near[i];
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
