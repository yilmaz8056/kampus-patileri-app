// Fotogerçekçi Post-Processing: 4x Hardware MSAA HalfFloat HDR + Doğal Optik Bloom + ACES + Film Greni & CAS Keskinlik
import * as THREE from '../vendor/three/build/three.module.min.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/addons/postprocessing/ShaderPass.js';

const CinemaShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.22 },
    uZoomies: { value: 0.0 },
    uWarmth: { value: 0.025 },
    uSharp: { value: 0.26 },
    uGrain: { value: 0.015 },
    uTime: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uVignette, uZoomies, uWarmth, uSharp, uGrain, uTime;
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

      vec3 center = texture2D(tDiffuse, uv).rgb;
      vec3 col = center;

      // Kontrast uyumlu filmik keskinleştirme (CAS)
      if (uSharp > 0.01) {
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        col = clamp(center + (center - blur) * uSharp, 0.0, 1.0);
      }

      if (uZoomies > 0.01) {
        float off = uZoomies * dist * 0.008;
        col.r = texture2D(tDiffuse, uv + dc * off).r;
        col.b = texture2D(tDiffuse, uv - dc * off).b;
        col += vec3(0.05, 0.22, 0.14) * smoothstep(0.32, 0.72, dist) * uZoomies * (0.7 + 0.3 * sin(uTime * 10.0));
      }

      // Doğal fotoğraf kalibrasyonu (gerçekçi renk sıcaklığı, dengeli doygunluk, filmik S-eğrisi)
      col.r *= 1.0 + uWarmth;
      col.b *= 1.0 - uWarmth * 0.4;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 1.03 + uZoomies * 0.12);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);

      // İnce sinema sensör greni (CG bantlaşmasını giderir, doğal kamera hissi verir)
      float g = (hash12(uv * uResolution + fract(uTime * 60.0)) - 0.5) * uGrain;
      col = clamp(col + g, 0.0, 1.0);

      // Yumuşak optik mercek vinyeti
      float vig = smoothstep(0.98, 0.38, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);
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

    // Doğal yüksek eşikli optik bloom (yalnızca gerçek parlak ışıklar ve yansımalar parlar!)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 1.02);
    this.composer.addPass(this.bloom);

    this.output = new OutputPass();
    this.composer.addPass(this.output);

    this.cinema = new ShaderPass(CinemaShader);
    this.composer.addPass(this.cinema);
    this.applyQuality(quality);
  }

  applyQuality(q) {
    this.enabled = q !== 'low';
    const dpr = q === 'ultra' ? Math.min(window.devicePixelRatio, 2)
      : q === 'high' ? Math.min(window.devicePixelRatio, 1.6)
      : q === 'medium' ? Math.min(window.devicePixelRatio, 1.25) : 1;
    this.renderer.setPixelRatio(dpr);
    this.bloom.enabled = q === 'high' || q === 'ultra';
    this.cinema.uniforms.uSharp.value = q === 'ultra' ? 0.26 : q === 'high' ? 0.16 : 0.0;
    this.cinema.uniforms.uGrain.value = q === 'ultra' ? 0.014 : 0.008;
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(w, h) {
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w, h);
    const pr = this.renderer.getPixelRatio();
    this.cinema.uniforms.uResolution.value.set(w * pr, h * pr);
  }

  render(t, night = 0, zoomies = 0) {
    if (!this.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.bloom.strength = (0.16 + night * 0.28) * (this.bloom.enabled ? 1 : 0);
    this.cinema.uniforms.uTime.value = t;
    this.cinema.uniforms.uZoomies.value = zoomies;
    this.cinema.uniforms.uWarmth.value = 0.03 * (1 - night) - 0.01 * night;
    this.composer.render();
  }
}
