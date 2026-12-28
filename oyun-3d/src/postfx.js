// Fotogerçekçi Post-Processing: 4x Hardware MSAA HalfFloat HDR + Doğal Optik Bloom + ACES + Film Greni & CAS Keskinlik
import * as THREE from '../vendor/three/build/three.module.min.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/addons/postprocessing/ShaderPass.js';
import { PhotorealAOPass } from './engine/photorealAO.js';

const CinemaShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.22 },
    uZoomies: { value: 0.0 },
    uWarmth: { value: 0.025 },
    uSharp: { value: 0.26 },
    uGrain: { value: 0.015 },
    uTime: { value: 0.0 },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.65) },
    uSunVis: { value: 0.0 },
    uSunCol: { value: new THREE.Color('#ffba73') },
    uRainLens: { value: 0.0 },
    uLightning: { value: 0.0 },
    uNight: { value: 0.0 },
    uAnamorphic: { value: 0.0 },
    uWetGrade: { value: 0.0 },
    uSense: { value: 0.0 },
    uSpeedFX: { value: 0.0 },
    uLensSoft: { value: 0.0 },
    uPhotoFilter: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution, uSunScreen;
    uniform vec3 uSunCol;
    uniform float uVignette, uZoomies, uWarmth, uSharp, uGrain, uTime, uSunVis, uRainLens, uLightning, uNight, uAnamorphic, uWetGrade, uSense, uSpeedFX, uLensSoft;
    uniform int uPhotoFilter;
    varying vec2 vUv;
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      vec2 uv = vUv;
      vec2 dc = uv - 0.5;
      float dist = length(dc);
      vec2 px = 1.0 / max(uResolution, vec2(1.0));

      // Yağmurda mercek kenarlarında süzülen ince su damlaları
      float lensDropGlint = 0.0;
      if (uRainLens > 0.05) {
        float edge = smoothstep(0.26, 0.62, dist);
        vec2 gUv = uv * vec2(14.0, 9.0) + vec2(0.0, uTime * 1.15);
        vec2 cell = floor(gUv);
        vec2 f = fract(gUv) - 0.5;
        float h = hash12(cell);
        float drop = smoothstep(0.16, 0.02, length(f * vec2(1.0, 0.65) - vec2((h - 0.5) * 0.5, 0.0))) * step(0.62, h);
        lensDropGlint = drop * edge * uRainLens;
        uv += f * lensDropGlint * 0.026;
      }

      vec3 center = texture2D(tDiffuse, uv).rgb;
      vec3 col = center + vec3(0.18, 0.22, 0.26) * lensDropGlint * 0.34;

      // Kontrast uyumlu filmik keskinleştirme (CAS)
      if (uSharp > 0.01) {
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        col = clamp(center + (center - blur) * uSharp, 0.0, 1.0);
      }

      // Ekran-Uzayı Hacimsel Güneş/Ay Işık Huzmeleri (Crepuscular God-Rays!)
      if (uSunVis > 0.02) {
        vec2 rayDelta = (uSunScreen - uv) * 0.068;
        vec2 ruv = uv;
        float shaft = 0.0;
        float decay = 1.0;
        for (int i = 0; i < 10; i++) {
          ruv += rayDelta;
          vec3 sc = texture2D(tDiffuse, clamp(ruv, 0.0, 1.0)).rgb;
          float sl = dot(sc, vec3(0.299, 0.587, 0.114));
          shaft += smoothstep(0.68, 1.05, sl) * decay;
          decay *= 0.84;
        }
        col += uSunCol * shaft * uSunVis * 0.064;
      }

      if (uZoomies > 0.01) {
        float off = uZoomies * dist * 0.008;
        col.r = texture2D(tDiffuse, uv + dc * off).r;
        col.b = texture2D(tDiffuse, uv - dc * off).b;
        col += vec3(0.05, 0.22, 0.14) * smoothstep(0.32, 0.72, dist) * uZoomies * (0.7 + 0.3 * sin(uTime * 10.0));
      }

      // Yumuşak yatay anamorfik sinema parlama şeridi (gölgelenme/ghosting yok!)
      if (uAnamorphic > 0.01) {
        vec3 flare = vec3(0.0);
        float wAcc = 0.0;
        for (int i = -4; i <= 4; i++) {
          if (i == 0) continue;
          float fi = float(i);
          vec2 fuv = clamp(uv + vec2(fi * px.x * 4.5, 0.0), 0.0, 1.0);
          vec3 fs = texture2D(tDiffuse, fuv).rgb;
          float fl = dot(fs, vec3(0.299, 0.587, 0.114));
          float wt = exp(-abs(fi) * 0.42);
          flare += fs * smoothstep(0.93, 1.0, fl) * wt;
          wAcc += wt;
        }
        col += (flare / max(wAcc, 1.0)) * mix(vec3(1.0, 0.88, 0.72), vec3(0.72, 0.86, 1.0), uNight * 0.55) * uAnamorphic;
      }

      // Fırtına şimşek pozlama parlaması
      col += vec3(0.75, 0.85, 1.0) * uLightning * 0.22;

      // Doğal fotoğraf kalibrasyonu (gerçekçi renk sıcaklığı, dengeli doygunluk, filmik S-eğrisi)
      col.r *= 1.0 + uWarmth;
      col.b *= 1.0 - uWarmth * 0.4;
      // Sinematik split-toning: soğuk gölgeler + sıcak altın saat ışıkları + yağmurda serin İstanbul arduvaz tonu!
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col += vec3(0.0, 0.015, 0.032) * (1.0 - luma);
      col += vec3(0.032, 0.014, -0.008) * luma * (1.0 - uNight);
      col += vec3(-0.008, 0.004, 0.018) * (1.0 - luma) * uWetGrade;
      col += vec3(0.022, 0.010, -0.008) * smoothstep(0.62, 1.0, luma) * uWetGrade;
      col = mix(vec3(luma), col, 1.06 + uZoomies * 0.12);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
      // Yumuşak parlaklık omuz sönümlemesi (highlight shoulder rolloff)
      col = col / (1.0 + max(vec3(0.0), col - 0.82) * 0.28);

      // Kenarlarda çok hafif sinematik lens yumuşaklığı (merkez jilet gibi keskin kalır!)
      if (uLensSoft > 0.0001) {
        float lAmt = smoothstep(0.48, 0.94, dist) * uLensSoft;
        vec3 s1 = texture2D(tDiffuse, clamp(uv + vec2(lAmt, 0.0), 0.0, 1.0)).rgb;
        vec3 s2 = texture2D(tDiffuse, clamp(uv - vec2(lAmt, 0.0), 0.0, 1.0)).rgb;
        vec3 s3 = texture2D(tDiffuse, clamp(uv + vec2(0.0, lAmt), 0.0, 1.0)).rgb;
        vec3 s4 = texture2D(tDiffuse, clamp(uv - vec2(0.0, lAmt), 0.0, 1.0)).rgb;
        col = mix(col, (col + s1 + s2 + s3 + s4) * 0.2, smoothstep(0.48, 0.94, dist) * 0.52);
      }

      // Fotoğraf Modu sinema filtreleri (0: Doğal, 1: Altın Film, 2: Yağmur Noir, 3: Rüya)
      if (uPhotoFilter == 1) {
        col = vec3(col.r * 1.12 + 0.03, col.g * 1.02 + 0.01, col.b * 0.84);
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.25);
      } else if (uPhotoFilter == 2) {
        float gL = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(gL) * vec3(0.92, 0.96, 1.08), col, 0.22);
        col = pow(max(col, vec3(0.0001)), vec3(1.12)) * 1.05;
      } else if (uPhotoFilter == 3) {
        col = mix(col, col * vec3(1.06, 0.94, 1.12) + vec3(0.04, 0.02, 0.06), 0.55);
      }

      // İnce sinema sensör greni (CG bantlaşmasını giderir, doğal kamera hissi verir)
      float g = (hash12(uv * uResolution + fract(uTime * 60.0)) - 0.5) * uGrain;
      col = clamp(col + g, 0.0, 1.0);

      // Kedi İçgüdüsü (odaklanmış altın-indigo kenar vinyeti + hafif kontrast)
      if (uSense > 0.01) {
        float sEdge = smoothstep(0.28, 0.78, dist);
        col = mix(col, col * vec3(0.76, 0.80, 0.96), sEdge * uSense * 0.42);
        col += vec3(0.18, 0.11, 0.02) * smoothstep(0.62, 0.25, dist) * uSense * 0.16;
        float sL = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(sL), col, 1.0 + uSense * 0.12);
      }

      // Sprint / atılma / duvar sıçraması hafif hız derinliği
      if (uSpeedFX > 0.02) {
        float sOff = uSpeedFX * dist * 0.0035;
        col.r = mix(col.r, texture2D(tDiffuse, uv + dc * sOff).r, uSpeedFX * 0.65);
        col.b = mix(col.b, texture2D(tDiffuse, uv - dc * sOff).b, uSpeedFX * 0.65);
      }

      // Hafif dış-köşe optik kromatik mikro-dağılım (merkez jilet gibi net kalır!)
      if (dist > 0.45 && uLensSoft > 0.0001) {
        float ca = (dist - 0.45) * 0.0016;
        col.r = mix(col.r, texture2D(tDiffuse, clamp(uv + dc * ca, 0.0, 1.0)).r, 0.55);
        col.b = mix(col.b, texture2D(tDiffuse, clamp(uv - dc * ca, 0.0, 1.0)).b, 0.55);
      }

      // Yumuşak optik mercek vinyeti
      float vig = smoothstep(0.98, 0.38, dist);
      col *= mix(1.0 - (uVignette + uSense * 0.14 + uSpeedFX * 0.05), 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }`
};

export class PostFX {
  constructor(renderer, scene, camera, quality = 'ultra') {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = quality !== 'low';

    const w = window.innerWidth, h = window.innerHeight;
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? 4 : 0
    });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.aoPass = new PhotorealAOPass(scene, camera, w, h);
    this.composer.addPass(this.aoPass);
    this._userAO = true;

    // Doğal yüksek eşikli optik bloom (yalnızca gerçek parlak ışıklar ve yansımalar parlar!)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 1.04);
    this.composer.addPass(this.bloom);

    this.output = new OutputPass();
    this.composer.addPass(this.output);

    this.cinema = new ShaderPass(CinemaShader);
    this.composer.addPass(this.cinema);
    this.applyQuality(quality);
  }

  setAOEnabled(on) {
    this._userAO = !!on;
    if (this._baseQuality) this.applyQuality(this._baseQuality);
  }

  applyQuality(q) {
    this.enabled = q !== 'low';
    const isMob = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 820;
    this._baseQuality = q;
    this._dynScale = 1.0;
    const rawDpr = q === 'ultra' ? (isMob ? 1.45 : 2)
      : q === 'high' ? (isMob ? 1.3 : 1.6)
      : q === 'medium' ? 1.15 : 1;
    this._baseDpr = Math.min(window.devicePixelRatio || 1, rawDpr);
    this.renderer.setPixelRatio(this._baseDpr);
    if (this.aoPass) {
      this.aoPass.enabled = this._userAO && (q === 'ultra' || q === 'high') && !isMob;
      this.aoPass.intensity = q === 'ultra' ? 0.82 : 0.62;
    }
    this.bloom.enabled = q === 'high' || q === 'ultra';
    this.cinema.uniforms.uSharp.value = q === 'ultra' ? 0.24 : q === 'high' ? 0.16 : 0.0;
    this.cinema.uniforms.uGrain.value = q === 'ultra' ? 0.014 : 0.008;
    this.cinema.uniforms.uAnamorphic.value = q === 'ultra' ? 0.16 : q === 'high' ? 0.09 : 0.0;
    this.cinema.uniforms.uLensSoft.value = q === 'ultra' ? 0.0022 : q === 'high' ? 0.0012 : 0.0;
    this.resize(window.innerWidth, window.innerHeight);
  }

  setDynamicScale(scale) {
    const s = Math.max(0.75, Math.min(1.0, scale));
    if (Math.abs(s - (this._dynScale || 1.0)) < 0.04) return;
    this._dynScale = s;
    const dpr = Math.max(0.75, (this._baseDpr || 1.0) * s);
    this.renderer.setPixelRatio(dpr);
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(w, h) {
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    if (this.aoPass) this.aoPass.setSize(w, h);
    this.bloom.resolution.set(w, h);
    const pr = this.renderer.getPixelRatio();
    this.cinema.uniforms.uResolution.value.set(w * pr, h * pr);
  }

  render(t, night = 0, zoomies = 0, fx = null) {
    if (!this.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.bloom.strength = (0.16 + night * 0.28) * (this.bloom.enabled ? 1 : 0);
    this.cinema.uniforms.uTime.value = t;
    this.cinema.uniforms.uZoomies.value = zoomies;
    this.cinema.uniforms.uWarmth.value = 0.03 * (1 - night) - 0.01 * night;
    this.cinema.uniforms.uNight.value = night;
    this.cinema.uniforms.uRainLens.value = fx ? (fx.rainLens || 0) : 0;
    this.cinema.uniforms.uLightning.value = fx ? (fx.lightning || 0) : 0;
    this.cinema.uniforms.uWetGrade.value = fx ? (fx.wetness || 0) : 0;
    this.cinema.uniforms.uSense.value = fx ? (fx.sense || 0) : 0;
    this.cinema.uniforms.uSpeedFX.value = fx ? (fx.speedFX || 0) : 0;
    this.cinema.uniforms.uPhotoFilter.value = fx ? (fx.photoFilter || 0) : 0;
    if (fx && fx.sunDir && this.bloom.enabled) {
      if (!this._sunProj) this._sunProj = new THREE.Vector3();
      if (!this._camFwd) this._camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwd);
      const facing = this._camFwd.dot(fx.sunDir);
      if (facing > 0.15) {
        this._sunProj.copy(this.camera.position).addScaledVector(fx.sunDir, 220).project(this.camera);
        this.cinema.uniforms.uSunScreen.value.set(this._sunProj.x * 0.5 + 0.5, this._sunProj.y * 0.5 + 0.5);
        this.cinema.uniforms.uSunVis.value = THREE.MathUtils.smoothstep(facing, 0.15, 0.8) * (1 - (fx.cloud || 0) * 0.78);
        if (fx.sunCol) this.cinema.uniforms.uSunCol.value.copy(fx.sunCol);
      } else {
        this.cinema.uniforms.uSunVis.value = 0;
      }
    } else {
      this.cinema.uniforms.uSunVis.value = 0;
    }
    if (this.aoPass && this.aoPass.enabled) {
      this.aoPass.setFog(fx ? fx.fogCol : null, 0.14 + (fx ? (fx.rainLens || 0) * 0.14 : 0));
      if (fx && fx.sunDir) {
        const cStr = (1 - night * 0.65) * (1 - (fx.cloud || 0) * 0.55) * 0.30;
        this.aoPass.setSunDir(this.camera, fx.sunDir, cStr);
      } else {
        this.aoPass.setSunDir(this.camera, null, 0);
      }
    }
    this.composer.render();
  }
}
