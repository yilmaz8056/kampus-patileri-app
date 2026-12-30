// Fotogerçekçi Post-Processing: 4x Hardware MSAA HalfFloat HDR + Doğal Optik Bloom + ACES + Film Greni & CAS Keskinlik
import * as THREE from '../vendor/three/build/three.module.min.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/addons/postprocessing/ShaderPass.js';
import { PhotorealAOPass } from './engine/photorealAO.js';
import { ScreenSpaceReflectionPass } from './engine/screenSpaceReflections.js';
import { VolumetricFogPass } from './engine/volumetricFog.js';
import { isMobileDevice } from './engine/rendererBackend.js';
import {
  TemporalAAPass,
  CinematicLensPass,
  createFilmicLUTTexture,
  applyProjectionJitter,
  restoreProjection,
  computeAutoExposure
} from './engine/cinematicPost.js';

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
    uFlowGlow: { value: 0.0 },
    uLensSoft: { value: 0.0 },
    uPhotoFilter: { value: 0 },
    tLUT: { value: null },
    uLutStrength: { value: 0.45 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tLUT;
    uniform vec2 uResolution, uSunScreen;
    uniform vec3 uSunCol;
    uniform float uVignette, uZoomies, uWarmth, uSharp, uGrain, uTime, uSunVis, uRainLens, uLightning, uNight, uAnamorphic, uWetGrade, uSense, uSpeedFX, uFlowGlow, uLensSoft, uLutStrength;
    uniform int uPhotoFilter;
    varying vec2 vUv;
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }
    vec3 applyFilmicLUT(vec3 c) {
      vec3 cc = clamp(c, 0.0, 1.0);
      float N = 16.0;
      float bScaled = cc.b * (N - 1.0);
      float b0 = floor(bScaled);
      float b1 = min(b0 + 1.0, N - 1.0);
      float bFrac = bScaled - b0;
      float uOff = 0.5 / (N * N);
      float vOff = 0.5 / N;
      float rSpan = (N - 1.0) / (N * N);
      float gSpan = (N - 1.0) / N;
      vec2 uv0 = vec2(b0 / N + uOff + cc.r * rSpan, vOff + cc.g * gSpan);
      vec2 uv1 = vec2(b1 / N + uOff + cc.r * rSpan, vOff + cc.g * gSpan);
      return mix(texture2D(tLUT, uv0).rgb, texture2D(tLUT, uv1).rgb, bFrac);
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
        float drop = (1.0 - smoothstep(0.02, 0.16, length(f * vec2(1.0, 0.65) - vec2((h - 0.5) * 0.5, 0.0)))) * step(0.62, h);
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

      // 16-tap IGN-jittered Ekran-Uzayı Hacimsel Güneş/Ay Işık Huzmeleri (Crepuscular God-Rays!)
      if (uSunVis > 0.02) {
        vec2 rayDelta = (uSunScreen - uv) * 0.048;
        vec2 ruv = uv + rayDelta * ign(gl_FragCoord.xy);
        float shaft = 0.0;
        float decay = 1.0;
        for (int i = 0; i < 16; i++) {
          ruv += rayDelta;
          vec3 sc = texture2D(tDiffuse, clamp(ruv, 0.0, 1.0)).rgb;
          float sl = dot(sc, vec3(0.299, 0.587, 0.114));
          shaft += smoothstep(0.66, 1.05, sl) * decay;
          decay *= 0.89;
        }
        col += uSunCol * shaft * uSunVis * 0.046;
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

      // 3D Sinema Renk Kalibrasyon LUT geçişi
      if (uLutStrength > 0.01) {
        col = mix(col, applyFilmicLUT(col), uLutStrength);
      }

      // İnce sinema sensör greni (CG bantlaşmasını giderir, doğal kamera hissi verir)
      float g = (hash12(uv * uResolution + fract(uTime * 60.0)) - 0.5) * uGrain;
      col = clamp(col + g, 0.0, 1.0);

      // Kedi İçgüdüsü (odaklanmış altın-indigo kenar vinyeti + hafif kontrast)
      if (uSense > 0.01) {
        float sEdge = smoothstep(0.28, 0.78, dist);
        col = mix(col, col * vec3(0.76, 0.80, 0.96), sEdge * uSense * 0.42);
        col += vec3(0.18, 0.11, 0.02) * (1.0 - smoothstep(0.25, 0.62, dist)) * uSense * 0.16;
        float sL = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(sL), col, 1.0 + uSense * 0.12);
      }

      // Sprint / atılma / duvar sıçraması hafif hız derinliği
      if (uSpeedFX > 0.02) {
        float sOff = uSpeedFX * dist * 0.0035;
        col.r = mix(col.r, texture2D(tDiffuse, uv + dc * sOff).r, uSpeedFX * 0.65);
        col.b = mix(col.b, texture2D(tDiffuse, uv - dc * sOff).b, uSpeedFX * 0.65);
      }

      // Parkur Akış (Flow x2..x5) sıcak-altın kinetik kenar ışıltısı
      if (uFlowGlow > 0.01) {
        col += vec3(1.0, 0.78, 0.34) * smoothstep(0.45, 0.92, dist) * uFlowGlow * 0.09;
      }

      // Hafif dış-köşe optik kromatik mikro-dağılım (merkez jilet gibi net kalır!)
      if (dist > 0.45 && uLensSoft > 0.0001) {
        float ca = (dist - 0.45) * 0.0016;
        col.r = mix(col.r, texture2D(tDiffuse, clamp(uv + dc * ca, 0.0, 1.0)).r, 0.55);
        col.b = mix(col.b, texture2D(tDiffuse, clamp(uv - dc * ca, 0.0, 1.0)).b, 0.55);
      }

      // Yumuşak optik mercek vinyeti
      float vig = 1.0 - smoothstep(0.38, 0.98, dist);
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
    const isMob = isMobileDevice();
    this._isMob = isMob;
    this._batterySaver = isMob;
    this._userAO = true;
    this._userCinematic = true;
    this._frameIdx = 0;
    this._expState = { current: undefined };
    this._focusSmooth = 6.5;

    // Mobilde EffectComposer ve ağır HalfFloat hedefleri hiç oluşturulmaz (~180 MB VRAM + gölgelendirici takılma sıfır!)
    if (isMob) {
      this.enabled = false;
      this.composer = null;
      this.aoPass = null;
      this.ssrPass = null;
      this.taaPass = null;
      this.volFogPass = null;
      this.lensPass = null;
      this.bloom = null;
      this.output = null;
      this.cinema = null;
      this.applyQuality(quality);
      return;
    }

    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? 4 : 0
    });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.aoPass = new PhotorealAOPass(scene, camera, w, h);
    this.composer.addPass(this.aoPass);

    this.ssrPass = new ScreenSpaceReflectionPass(
      camera,
      this.aoPass.depthTexture,
      w,
      h,
      this.aoPass.normalRoughTexture,
      this.aoPass.motionMetaTexture
    );
    this.composer.addPass(this.ssrPass);

    this.taaPass = new TemporalAAPass(
      camera,
      this.aoPass.depthTexture,
      w,
      h,
      this.aoPass.motionMetaTexture
    );
    this.composer.addPass(this.taaPass);

    this.volFogPass = new VolumetricFogPass(camera, this.aoPass.depthTexture, w, h);
    this.composer.addPass(this.volFogPass);

    this.lensPass = new CinematicLensPass(
      camera,
      this.aoPass.depthTexture,
      w,
      h,
      this.aoPass.motionMetaTexture
    );
    this.composer.addPass(this.lensPass);

    // Doğal yüksek eşikli optik bloom (yalnızca gerçek parlak ışıklar ve yansımalar parlar!)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 1.04);
    this.composer.addPass(this.bloom);

    this.output = new OutputPass();
    this.composer.addPass(this.output);

    this.cinema = new ShaderPass(CinemaShader);
    this.cinema.uniforms.tLUT.value = createFilmicLUTTexture();
    this.composer.addPass(this.cinema);
    this.applyQuality(quality);
  }

  setAOEnabled(on) {
    this._userAO = !!on;
    if (this._baseQuality) this.applyQuality(this._baseQuality);
  }

  setCinematicEnabled(on) {
    this._userCinematic = !!on;
    this.resetTemporal();
    if (this._baseQuality) this.applyQuality(this._baseQuality);
  }

  resetTemporal() {
    if (this.aoPass && this.aoPass.resetHistory) this.aoPass.resetHistory();
    if (this.ssrPass && this.ssrPass.resetHistory) this.ssrPass.resetHistory();
    if (this.taaPass) this.taaPass.resetHistory();
  }

  setBatterySaver(on) {
    this._batterySaver = Boolean(on);
    if (this._baseQuality) this.applyQuality(this._baseQuality);
  }

  applyQuality(q) {
    const isMob = isMobileDevice();
    const saver = Boolean(this._batterySaver);
    this._isMob = isMob;
    this._baseQuality = q;
    this._dynScale = 1.0;

    // Mobilde her zaman doğrudan tek geçişli hızlı WebGL çizimi (sifir composer maliyeti)
    if (isMob || !this.composer) {
      this.enabled = false;
      const mobRawDpr = saver ? 1.0 : q === 'ultra' ? 1.25 : q === 'high' ? 1.15 : 1.0;
      this._baseDpr = Math.min(window.devicePixelRatio || 1, mobRawDpr);
      this.renderer.setPixelRatio(this._baseDpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      return;
    }

    this.enabled = (q !== 'low') && !(saver && q === 'medium');

    const rawDpr = saver ? 1.15 : q === 'ultra' ? 2 : q === 'high' ? 1.6 : q === 'medium' ? 1.15 : 1;
    this._baseDpr = Math.min(window.devicePixelRatio || 1, rawDpr);
    this.renderer.setPixelRatio(this._baseDpr);
    const deskHi = (q === 'ultra' || q === 'high') && !saver;
    const cineOn = this._userCinematic && deskHi;
    if (this.aoPass) {
      this.aoPass.enabled = deskHi && (this._userAO || cineOn);
      this.aoPass.aoEnabled = this._userAO && deskHi;
      this.aoPass.intensity = q === 'ultra' ? 0.82 : 0.62;
    }
    if (this.ssrPass) {
      this.ssrPass.enabled = cineOn;
      this.ssrPass.strength = q === 'ultra' ? 0.72 : 0.52;
    }
    if (this.taaPass) {
      this.taaPass.enabled = cineOn;
      this.taaPass.resetHistory();
    }
    if (this.volFogPass) {
      this.volFogPass.enabled = cineOn;
    }
    if (this.lensPass) {
      this.lensPass.enabled = cineOn;
    }
    if (this.bloom) this.bloom.enabled = !saver && (q === 'high' || q === 'ultra');
    if (this.cinema) {
      this.cinema.uniforms.uSharp.value = !saver ? (q === 'ultra' ? 0.28 : q === 'high' ? 0.18 : 0.0) : 0.0;
      this.cinema.uniforms.uGrain.value = !saver ? (q === 'ultra' ? 0.013 : 0.008) : 0.0;
      this.cinema.uniforms.uAnamorphic.value = !saver ? (q === 'ultra' ? 0.16 : q === 'high' ? 0.09 : 0.0) : 0.0;
      this.cinema.uniforms.uLensSoft.value = !saver ? (q === 'ultra' ? 0.0009 : q === 'high' ? 0.0004 : 0.0) : 0.0;
      this.cinema.uniforms.uLutStrength.value = (this._userCinematic && !saver) ? (q === 'ultra' ? 0.52 : q === 'high' ? 0.42 : 0.25) : 0.0;
    }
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
    if (!this.composer) return;
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    if (this.aoPass) this.aoPass.setSize(w, h);
    if (this.ssrPass) this.ssrPass.setSize(w, h);
    if (this.taaPass) this.taaPass.setSize(Math.round(w * pr), Math.round(h * pr));
    if (this.volFogPass) this.volFogPass.setSize(w, h);
    if (this.lensPass) this.lensPass.setSize(Math.round(w * pr), Math.round(h * pr));
    if (this.bloom) this.bloom.resolution.set(w, h);
    if (this.cinema) this.cinema.uniforms.uResolution.value.set(w * pr, h * pr);
  }

  render(t, night = 0, zoomies = 0, fx = null) {
    if (!this.enabled || !this.composer) {
      if (fx && fx.baseExp !== undefined) {
        this.renderer.toneMappingExposure = fx.baseExp;
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const dt = fx && fx.dt ? fx.dt : 0.016;
    const wet = fx ? (fx.wetness || 0) : 0;
    const cloud = fx ? (fx.cloud || 0) : 0.16;
    const isPhoto = fx ? Boolean(fx.isPhoto) : false;

    // Yumuşak göz uyumu (Auto-Exposure)
    if (fx && fx.baseExp !== undefined) {
      if (!this._camDirTmp) this._camDirTmp = new THREE.Vector3();
      this.camera.getWorldDirection(this._camDirTmp);
      const camPitch = -Math.asin(THREE.MathUtils.clamp(this._camDirTmp.y, -1, 1));
      this.renderer.toneMappingExposure = computeAutoExposure(dt, this._expState, {
        night, cloud, camPitch, baseExp: fx.baseExp
      });
    }

    this.bloom.strength = (0.16 + night * 0.28) * (this.bloom.enabled ? 1 : 0);
    this.cinema.uniforms.uTime.value = t;
    this.cinema.uniforms.uZoomies.value = zoomies;
    this.cinema.uniforms.uWarmth.value = 0.03 * (1 - night) - 0.01 * night;
    this.cinema.uniforms.uNight.value = night;
    this.cinema.uniforms.uRainLens.value = fx ? (fx.rainLens || 0) : 0;
    this.cinema.uniforms.uLightning.value = fx ? (fx.lightning || 0) : 0;
    this.cinema.uniforms.uWetGrade.value = wet;
    this.cinema.uniforms.uSense.value = fx ? (fx.sense || 0) : 0;
    this.cinema.uniforms.uSpeedFX.value = fx ? (fx.speedFX || 0) : 0;
    this.cinema.uniforms.uFlowGlow.value = fx ? (fx.flowGlow || 0) : 0;
    this.cinema.uniforms.uPhotoFilter.value = fx ? (fx.photoFilter || 0) : 0;
    if (fx && fx.sunDir && this.bloom.enabled) {
      if (!this._sunProj) this._sunProj = new THREE.Vector3();
      if (!this._camFwd) this._camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(this._camFwd);
      const facing = this._camFwd.dot(fx.sunDir);
      if (facing > 0.15) {
        this._sunProj.copy(this.camera.position).addScaledVector(fx.sunDir, 220).project(this.camera);
        this.cinema.uniforms.uSunScreen.value.set(this._sunProj.x * 0.5 + 0.5, this._sunProj.y * 0.5 + 0.5);
        this.cinema.uniforms.uSunVis.value = THREE.MathUtils.smoothstep(facing, 0.15, 0.8) * (1 - cloud * 0.78);
        if (fx.sunCol) this.cinema.uniforms.uSunCol.value.copy(fx.sunCol);
      } else {
        this.cinema.uniforms.uSunVis.value = 0;
      }
    } else {
      this.cinema.uniforms.uSunVis.value = 0;
    }
    if (this.aoPass && this.aoPass.enabled) {
      if (this.aoPass.setWetness) this.aoPass.setWetness(wet);
      const hFog = (0.0065 + (fx ? (fx.rainLens || 0) * 0.006 : 0)) * (0.65 + night * 0.35);
      this.aoPass.setFog(fx ? fx.fogCol : null, 0.14 + (fx ? (fx.rainLens || 0) * 0.14 : 0), hFog);
      if (fx && fx.sunDir) {
        const cStr = (1 - night * 0.65) * (1 - cloud * 0.55) * 0.30;
        this.aoPass.setSunDir(this.camera, fx.sunDir, cStr);
      } else {
        this.aoPass.setSunDir(this.camera, null, 0);
      }
    }
    if (this.ssrPass && this.ssrPass.enabled) {
      this.ssrPass.setState(wet, night);
    }
    if (this.volFogPass && this.volFogPass.enabled) {
      this.volFogPass.setState({
        time: t,
        night,
        rain: fx ? (fx.rainLens || 0) : 0,
        sunDir: fx ? fx.sunDir : null,
        sunCol: fx ? fx.sunCol : null,
        fogCol: fx ? fx.fogCol : null,
        lampLights: fx ? fx.lampLights : null
      });
    }
    if (this.lensPass && this.lensPass.enabled) {
      const tgtFocus = fx && fx.focusDist ? fx.focusDist : 6.5;
      this._focusSmooth += (tgtFocus - this._focusSmooth) * Math.min(1, dt * 7);
      const speedFX = fx ? (fx.speedFX || 0) : 0;
      this.lensPass.setParams(
        this._focusSmooth,
        isPhoto ? 0.88 : 0.09,
        isPhoto ? 0.0 : (0.14 + speedFX * 0.36)
      );
    }

    // Halton alt-piksel titreşimini TAA aktifken uygula ve kare bitince temizle
    let savedProj = null;
    if (this.taaPass && this.taaPass.enabled) {
      const pr = this.renderer.getPixelRatio();
      savedProj = applyProjectionJitter(
        this.camera,
        this._frameIdx++,
        window.innerWidth * pr,
        window.innerHeight * pr
      );
    }
    this.composer.render();
    restoreProjection(this.camera, savedProj);
  }
}
