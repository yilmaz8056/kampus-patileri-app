// 3-Noktalı Fiziksel Aydınlatma Altyapısı: Güneş/Ay + Boğaz Gökyüzü Dolgu Işığı + Yarıküre Bounce + Yumuşak Lamba Havuzu
import * as THREE from '../../vendor/three/build/three.module.min.js';

export class LightingRig {
  constructor(scene, quality = 'ultra') {
    this.scene = scene;
    this.quality = quality;
    this._baseSunInt = 2.6;
    this._baseHemiInt = 0.88;
    this._baseFillInt = 0.36;
    this._fillDayCol = new THREE.Color('#86b2de');
    this._fillGoldenCol = new THREE.Color('#6f88b8');
    this._fillNightCol = new THREE.Color('#314878');

    // Yarıküre gökyüzü / zemin sıçrama ışığı
    this.hemi = new THREE.HemisphereLight('#a4c4e0', '#545b42', 0.88);
    this.scene.add(this.hemi);

    // Ana anahtar ışık (Güneş / Ay) — texel-snapped yüksek çözünürlüklü PCFSoft gölge
    this.sun = new THREE.DirectionalLight('#fff2db', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 220;
    this.sun.shadow.bias = -0.00032;
    this.sun.shadow.normalBias = 0.024;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Karşı yön soğuk Boğaz suyu & gökyüzü dolgu ışığı (gölgeleri çamurlu griden kurtarır)
    this.skyFill = new THREE.DirectionalLight('#86b0dc', 0.36);
    this.skyFill.castShadow = false;
    this.scene.add(this.skyFill);
    this.scene.add(this.skyFill.target);

    // Yakınlık tabanlı yumuşak geçişli sokak & bollard lamba havuzu (8 ışık)
    this.lampLights = [];
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight('#ffbd72', 0, 22, 1.5);
      l.userData.curInt = 0;
      this.scene.add(l);
      this.lampLights.push(l);
    }

    this.applyQuality(quality);
  }

  applyQuality(q) {
    this.quality = q;
    const isMob = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 820;
    const mapSize = q === 'ultra' ? (isMob ? 2048 : 4096) : q === 'high' ? (isMob ? 1024 : 2048) : q === 'medium' ? 1024 : 512;
    if (this.sun.shadow.mapSize.width !== mapSize) {
      this.sun.shadow.mapSize.set(mapSize, mapSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    const sBound = q === 'ultra' && !isMob ? 36 : 44;
    if (this.sun.shadow.camera.right !== sBound) {
      this.sun.shadow.camera.left = -sBound;
      this.sun.shadow.camera.right = sBound;
      this.sun.shadow.camera.top = sBound;
      this.sun.shadow.camera.bottom = -sBound;
      this.sun.shadow.camera.updateProjectionMatrix();
    }
    this.sun.castShadow = q !== 'low';
    this.skyFill.visible = q !== 'low';

    const active = q === 'low' ? 2 : q === 'medium' ? 4 : q === 'high' ? 6 : (isMob ? 6 : 8);
    this.lampLights.forEach((l, i) => { l.visible = i < active; });
  }

  setAtmosphere({ sunCol, sunInt, ambSky, ambGnd, ambInt, night = 0 }) {
    if (sunCol) this.sun.color.copy(sunCol);
    if (sunInt !== undefined) {
      this.sun.intensity = sunInt;
      this._baseSunInt = sunInt;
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

  update(dt, focusPos, sunDir, { cloud = 0.16, rain = 0, effNight = 0, lightFlash = 0, lampPositions = [] } = {}) {
    const baseSun = this._baseSunInt ?? this.sun.intensity;
    const baseHemi = this._baseHemiInt ?? this.hemi.intensity;
    const baseFill = this._baseFillInt ?? 0.36;

    this.sun.intensity = Math.max(0.28, baseSun * (1 - cloud * 0.42)) + lightFlash * 3.8;
    this.hemi.intensity = baseHemi + lightFlash * 1.4;
    this.skyFill.intensity = baseFill * (1 + cloud * 0.22 + rain * 0.10) + lightFlash * 0.6;

    const tx = Math.round(focusPos.x * 4) * 0.25;
    const tz = Math.round(focusPos.z * 4) * 0.25;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + sunDir.x * 95, sunDir.y * 95, tz + sunDir.z * 95);

    this.skyFill.target.position.set(tx, 0, tz);
    this.skyFill.position.set(tx - sunDir.x * 65, 46, tz - sunDir.z * 65);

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
      }
    } else {
      for (const l of this.lampLights) {
        l.userData.curInt += (0 - l.userData.curInt) * damp;
        l.intensity = l.userData.curInt;
      }
    }
  }
}
