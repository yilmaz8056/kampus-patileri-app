// Fotogerçekçi Atmosfer: Fiziksel Gökyüzü, FBM Bulut Katmanı, Botanik Dallı Ağaçlar, Gerçekçi Boğaz & Köprü Trafiği
import * as THREE from '../vendor/three/build/three.module.min.js';
import { mulberry32, barkTexture, canvasTexture, normalFromCanvas, leafSprigTexture, pineBranchTexture, blobShadowTexture, glowPoolTexture } from './textures.js';
import { WORLD_SIZE, MANZARA_WALL_X } from './world.js';
import { IBLManager } from './engine/iblManager.js';
import { LightingRig } from './engine/lightingRig.js';
import { setGlobalWetness, updatePbrGlobals } from './engine/pbrMaterials.js';
import { buildCampusTrees } from './engine/treeBuilder.js';
import { createPhysicalSkyMaterial } from './engine/atmosphereSky.js';
import { createCurvedGrassGeometry, buildMeadowCloverLayer } from './engine/botanicalGround.js';
import { NearFieldGrass } from './engine/decalsAndFlora.js';
import { isMobileDevice } from './engine/rendererBackend.js';

// Gerçekçi İstanbul gün ışığı ve akşam renk sıcaklığı eğrisi (güçlü kontrast & sinematik altın saat!)
const SKY_KEYS = [
  { h: 16.0, top: '#244e85', mid: '#6e9ac4', hor: '#e6d3ba', fog: '#d6c9b8', sunCol: '#fff0cf', sunInt: 3.55, ambSky: '#9ec0e0', ambGnd: '#484f39', ambInt: 0.46, exp: 1.06, night: 0.0, sunElev: 24, sunAz: 0.35 },
  { h: 17.8, top: '#233d6b', mid: '#c27454', hor: '#efb06c', fog: '#cc9b78', sunCol: '#ffb363', sunInt: 3.30, ambSky: '#e0a980', ambGnd: '#3f352a', ambInt: 0.42, exp: 1.05, night: 0.16, sunElev: 12, sunAz: 0.12 },
  { h: 18.8, top: '#141f3d', mid: '#804152', hor: '#e07850', fog: '#5c4152', sunCol: '#f57f50', sunInt: 2.05, ambSky: '#9e6276', ambGnd: '#261e2b', ambInt: 0.42, exp: 1.04, night: 0.46, sunElev: 3.4, sunAz: -0.05 },
  { h: 20.0, top: '#070e21', mid: '#141f3b', hor: '#323452', fog: '#151d33', sunCol: '#9cb8e8', sunInt: 0.80, ambSky: '#394d7d', ambGnd: '#141926', ambInt: 0.40, exp: 1.02, night: 0.85, sunElev: 24, sunAz: -0.4 },
  { h: 24.0, top: '#030712', mid: '#0a1226', hor: '#17223a', fog: '#0d1426', sunCol: '#b5cbf2', sunInt: 0.88, ambSky: '#2e426e', ambGnd: '#0f141f', ambInt: 0.38, exp: 1.02, night: 1.0, sunElev: 38, sunAz: -0.6 }
];

const _lerpTmpColor = new THREE.Color();
function lerpHex(a, b, t, out) {
  out.set(a).lerp(_lerpTmpColor.set(b), t);
  return out;
}

export class Environment {
  constructor(scene, renderer, world, quality = 'ultra') {
    this.scene = scene;
    this.renderer = renderer;
    this.world = world;
    this.quality = quality;
    this.rnd = mulberry32(777);
    this.hour = 16;
    this.night = 0;
    this.sunDir = new THREE.Vector3(1, 0.4, 0.2).normalize();
    this.playerPos = new THREE.Vector3();
    this._tmpC = new THREE.Color();
    this._bridgeHueCol = new THREE.Color('#c882ff');
    this._batterySaver = false;
    this._setupLights();
    this._buildSky();
    this._buildBosphorus();
    this._buildBridge();
    this._buildFerry();
    this._buildTrees();
    this._buildGrass();
    this._buildLampLights();
    this._buildSeagulls();
    this._buildAmbientLife();
    this._buildSunShafts();
    this.setHour(18.7);
  }

  _setupLights() {
    this.lighting = new LightingRig(this.scene, this.quality);
    this.hemi = this.lighting.hemi;
    this.sun = this.lighting.sun;
    this.lampLights = this.lighting.lampLights;

    this.scene.fog = new THREE.FogExp2('#cfa282', 0.0020);

    // 5 Durumlu HDR PMREM Ortam Aydınlatması + Asenkron Gerçek Radiance .hdr IBL
    this.ibl = new IBLManager(this.renderer);
    this.ibl.apply(this.scene, 18.7, 0.45, 0);
    this.ibl.loadHDRIPresets(this.renderer);
  }

  applyQuality(q, batterySaver = false) {
    this.quality = q;
    const isMob = isMobileDevice();
    const saver = Boolean(batterySaver);
    this._batterySaver = saver;
    if (this.driftingLeaves) {
      for (const lf of this.driftingLeaves) lf.m.visible = !saver;
    }
    if (this.fireflies && saver) {
      this.fireflies.visible = false;
    }
    if (this.lighting) this.lighting.applyQuality(q, saver);
    if (this.skyUniforms && this.skyUniforms.uMobileSky) {
      this.skyUniforms.uMobileSky.value = (isMob || saver) ? 1.0 : 0.0;
    }
    if (this.grassMesh) {
      const counts = (isMob && saver)
        ? { low: 1500, medium: 2200, high: 2200, ultra: 2800 }
        : isMob
          ? { low: 2000, medium: 3600, high: 4500, ultra: 4500 }
          : { low: 3500, medium: 10000, high: 20000, ultra: 32000 };
      this.grassMesh.count = Math.min(this.grassMaxCount, counts[q] || 14000);
    }
    if (this.nearGrass) this.nearGrass.applyQuality((isMob || saver) ? 'low' : q);
  }

  // ---------- Fotogerçekçi Gökyüzü + Gerçek FBM Hacimsel Bulut Katmanı + Samanyolu + Kraterli Ay ----------
  _buildSky() {
    this.skyUniforms = {
      uTop: { value: new THREE.Color('#2b598f') },
      uMid: { value: new THREE.Color('#7aa4cc') },
      uHor: { value: new THREE.Color('#e6d8c3') },
      uSunDir: { value: this.sunDir.clone() },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uCloudCover: { value: 0.16 },
      uLightning: { value: 0.0 },
      uMobileSky: { value: isMobileDevice() ? 1.0 : 0.0 }
    };
    const skyMat = createPhysicalSkyMaterial(this.skyUniforms);
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(740, 48, 28), skyMat);
    this.skyMesh.userData.aoSkip = true;
    this.scene.add(this.skyMesh);

    // Renkli yıldızlar (2200)
    const N = 2200;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    const r = this.rnd;
    const starCols = [new THREE.Color('#ffffff'), new THREE.Color('#cfe4ff'), new THREE.Color('#ffe8c4'), new THREE.Color('#ffdce8')];
    for (let i = 0; i < N; i++) {
      const th = r() * Math.PI * 2;
      const phi = Math.acos(0.07 + r() * 0.93);
      const R = 650;
      pos[i * 3] = Math.sin(phi) * Math.cos(th) * R;
      pos[i * 3 + 1] = Math.cos(phi) * R;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(th) * R;
      const c = starCols[(r() * starCols.length) | 0];
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      sz[i] = 1.1 + Math.pow(r(), 2.2) * 3.0;
      ph[i] = r() * 6.28;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    sg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    sg.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    this.starUniforms = { uTime: { value: 0 }, uAlpha: { value: 0 } };
    this.stars = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      uniforms: this.starUniforms,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize, aPhase;
        uniform float uTime;
        varying float vTw;
        varying vec3 vCol;
        void main() {
          vCol = aColor;
          vTw = 0.55 + 0.45 * sin(uTime * 2.4 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (270.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying float vTw;
        varying vec3 vCol;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = pow(1.0 - smoothstep(0.0, 0.5, d), 1.8) * vTw * uAlpha;
          gl_FragColor = vec4(vCol * 1.15, a);
        }`
    }));
    this.scene.add(this.stars);
  }

  // ---------- Gerçekçi Boğaz, Ormanlı Yamaç & Anadolu Yakası ----------
  _buildBosphorus() {
    const slopeG = new THREE.PlaneGeometry(54, 900, 14, 42);
    slopeG.rotateX(-Math.PI / 2);
    const sp = slopeG.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i), z = sp.getZ(i);
      const t = (x + 27) / 54;
      sp.setY(i, -t * 16.5 - Math.sin(z * 0.04) * 1.2 * t);
    }
    slopeG.computeVertexNormals();
    const slope = new THREE.Mesh(slopeG, new THREE.MeshStandardMaterial({ color: '#2b4022', roughness: 0.95 }));
    slope.position.set(MANZARA_WALL_X + 27, -0.3, 0);
    slope.receiveShadow = true;
    this.scene.add(slope);

    this.waterUniforms = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#082035') },
      uShallow: { value: new THREE.Color('#1e6e78') },
      uSkyRefl: { value: new THREE.Color('#86abc9') },
      uSunDir: { value: this.sunDir.clone() },
      uSunCol: { value: new THREE.Color('#ffe0b5') },
      uBridgeCol: { value: new THREE.Color('#c882ff') },
      uFogCol: { value: new THREE.Color('#cfa282') },
      uFogDens: { value: 0.0019 },
      uNight: { value: 0 },
      uCloudCover: { value: 0.16 },
      uFerryPos: { value: new THREE.Vector3(175, -14.4, -40) }
    };
    const waterG = new THREE.PlaneGeometry(360, 1200, 64, 120);
    waterG.rotateX(-Math.PI / 2);
    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      vertexShader: `
        uniform float uTime, uCloudCover;
        varying vec3 vWorld;
        varying vec3 vGerstnerN;
        varying float vCrest;
        vec3 gerstnerWave(vec2 posXZ, vec2 dir, float freq, float amp, float steep, float spd, inout vec3 tang, inout vec3 binorm) {
          float ph = dot(posXZ, dir) * freq + uTime * spd;
          float c = cos(ph), s = sin(ph);
          tang += vec3(-dir.x * dir.x * steep * s, dir.x * steep * c, -dir.x * dir.y * steep * s);
          binorm += vec3(-dir.x * dir.y * steep * s, dir.y * steep * c, -dir.y * dir.y * steep * s);
          return vec3(dir.x * (steep / max(freq, 0.01)) * c, amp * s, dir.y * (steep / max(freq, 0.01)) * c);
        }
        void main() {
          vec3 p = position;
          float wScale = 1.0 + uCloudCover * 0.52;
          vec3 tang = vec3(1.0, 0.0, 0.0);
          vec3 binorm = vec3(0.0, 0.0, 1.0);
          vec3 disp = vec3(0.0);
          // 6 yönlü fiziksel Gerstner dalga spektrumu (Jacobian analitik normallerle!)
          disp += gerstnerWave(p.xz, normalize(vec2( 0.86,  0.51)), 0.082, 0.16 * wScale, 0.018 * wScale, 1.48, tang, binorm);
          disp += gerstnerWave(p.xz, normalize(vec2(-0.34,  0.94)), 0.068, 0.13 * wScale, 0.015 * wScale, 1.18, tang, binorm);
          disp += gerstnerWave(p.xz, normalize(vec2( 0.62, -0.78)), 0.155, 0.075 * wScale, 0.016 * wScale, 2.15, tang, binorm);
          disp += gerstnerWave(p.xz, normalize(vec2(-0.78, -0.62)), 0.240, 0.045 * wScale, 0.014 * wScale, 2.82, tang, binorm);
          disp += gerstnerWave(p.xz, normalize(vec2( 0.18,  0.98)), 0.365, 0.028 * wScale, 0.012 * wScale, 3.35, tang, binorm);
          disp += gerstnerWave(p.xz, normalize(vec2( 0.96, -0.28)), 0.520, 0.018 * wScale, 0.010 * wScale, 3.95, tang, binorm);
          p += disp;
          vGerstnerN = normalize(cross(binorm, tang));
          vCrest = clamp((disp.y + 0.36) / 0.72, 0.0, 1.0);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime, uFogDens, uNight, uCloudCover;
        uniform vec3 uDeep, uShallow, uSkyRefl, uSunDir, uSunCol, uBridgeCol, uFogCol, uFerryPos;
        varying vec3 vWorld;
        varying vec3 vGerstnerN;
        varying float vCrest;
        float hashW(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noiseW(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hashW(i), hashW(i+vec2(1.0,0.0)), f.x), mix(hashW(i+vec2(0.0,1.0)), hashW(i+vec2(1.0,1.0)), f.x), f.y);
        }
        void main() {
          vec2 p = vWorld.xz;
          // 6-dalga Jacobian Gerstner normal + kılcal rüzgar detayı
          float w1 = sin(p.x * 0.25 + uTime * 2.0 + sin(p.y * 0.14)) * 0.5;
          float w2 = cos(p.y * 0.34 - uTime * 1.6 + cos(p.x * 0.18)) * 0.5;
          float w3 = sin((p.x * 0.85 + p.y * 0.65) + uTime * 3.1) * 0.28;
          float w4 = cos((p.x * 1.45 - p.y * 0.95) - uTime * 3.9) * 0.18;
          float w5 = (noiseW(p * 0.62 + vec2(uTime * 0.45, -uTime * 0.32)) - 0.5) * 0.42;
          vec3 microN = vec3((w1 + w3 + w4 + w5) * 0.11, 0.0, (w2 - w3 + w4 - w5) * 0.11);
          vec3 N = normalize(vGerstnerN + microN);
          vec3 V = normalize(cameraPosition - vWorld);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fres = 0.02 + 0.98 * pow(max(1.0 - ndotv, 0.0001), 4.2);

          // Fiziksel Beer-Lambert kıyı-derin su soğurma geçişi + sığ kıyı sualtı kostik kırılması!
          float shoreDist = clamp((vWorld.x - 125.0) / 48.0, 0.0, 1.0);
          float optDepth = shoreDist * 2.6 + (1.0 - vCrest) * 0.35;
          vec3 absorb = exp(-vec3(0.95, 0.34, 0.20) * optDepth);
          vec3 waterCol = mix(uDeep, uShallow, clamp(absorb.g * 0.72 + (1.0 - shoreDist) * 0.45, 0.0, 1.0));
          float shallowMask = (1.0 - smoothstep(126.0, 150.0, vWorld.x)) * (1.0 - uNight * 0.65);
          if (shallowMask > 0.01) {
            float caust1 = noiseW(p * 0.85 + vec2(uTime * 0.55, uTime * 0.32));
            float caust2 = noiseW(p * 1.15 - vec2(uTime * 0.42, -uTime * 0.48));
            float caust = pow(clamp(1.0 - abs(caust1 - caust2) * 3.8, 0.0, 1.0), 3.0);
            waterCol += vec3(0.18, 0.44, 0.42) * caust * shallowMask * 0.55;
          }
          // Hafif kromatik Fresnel yansıma geçişi
          vec3 skyTint = uSkyRefl * mix(vec3(0.94, 0.98, 1.04), vec3(0.42, 0.46, 0.54), uNight);
          vec3 col = mix(waterCol, skyTint, fres * 0.76);

          // Dalga sırtı zümrüt alt-yüzey ışık geçirgenliği (Subsurface Crest SSS)
          vec3 L = normalize(uSunDir);
          float sss = pow(max(dot(-V, L), 0.0001), 3.2) * vCrest * (1.0 - uNight * 0.85) * (1.0 - uCloudCover * 0.5);
          col += vec3(0.08, 0.42, 0.38) * uSunCol * sss * 0.42;

          // Güneş / Ay parlama yolu
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0001), mix(160.0, 210.0, uNight));
          float glint = pow(max(dot(N, H), 0.0001), 24.0) * 0.26;
          col += uSunCol * (spec * 2.7 + glint) * (1.0 - uCloudCover * 0.45);

          // Köprü LED yansıması
          float bridgeZ = exp(-abs(vWorld.z + 95.0) * 0.015);
          float bridgeX = smoothstep(135.0, 175.0, vWorld.x) * (1.0 - smoothstep(320.0, 370.0, vWorld.x));
          float ripple = 0.3 + 0.7 * pow(max(0.0, 0.5 + 0.5 * sin(p.y * 0.65 + w1 * 3.2 + uTime * 2.5)), 2.0);
          col += uBridgeCol * bridgeZ * bridgeX * ripple * uNight * 0.56;

          // Karşı kıyı şehir yansımaları
          float shoreRefl = smoothstep(260.0, 355.0, vWorld.x) * uNight * (0.22 + 0.45 * max(0.0, w2 + w3));
          col += vec3(1.0, 0.74, 0.42) * shoreRefl * 0.28;

          // Dantelli kıyı köpüğü
          float foamN = noiseW(p * 0.55 + vec2(uTime * 0.25, uTime * 0.15));
          float surf = (1.0 - smoothstep(127.0, 141.0, vWorld.x)) * smoothstep(0.28, 0.74, foamN + 0.28 * sin(p.y * 0.35 + uTime * 2.2));
          float crestFoam = smoothstep(0.84, 0.99, vCrest + (foamN - 0.5) * 0.25) * uCloudCover * 0.42;

          // V-şekilli vapur dümen suyu köpüğü (ferry wake!)
          float dzF = uFerryPos.z - vWorld.z;
          float wake = 0.0;
          if (dzF > 1.5 && dzF < 48.0) {
            float dxF = abs(vWorld.x - uFerryPos.x);
            float spread = 1.8 + dzF * 0.26;
            float vLine = exp(-pow((dxF - spread) * 0.58, 2.0));
            float centerTur = exp(-pow(dxF * 0.38, 2.0)) * 0.55;
            float fadeW = (1.0 - smoothstep(6.0, 48.0, dzF)) * (0.55 + 0.45 * foamN);
            wake = (vLine + centerTur) * fadeW * 0.78;
          }
          float totalFoam = clamp(surf * 0.68 + crestFoam + wake, 0.0, 0.85);
          col = mix(col, vec3(0.88, 0.92, 0.95) * mix(1.0, 0.38, uNight), totalFoam);

          float dist = length(cameraPosition - vWorld);
          float fogF = 1.0 - exp(-pow(dist * uFogDens, 2.0));
          col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const water = new THREE.Mesh(waterG, waterMat);
    water.position.set(280, -14.5, 0);
    this.scene.add(water);

    const hillG = new THREE.PlaneGeometry(240, 1200, 30, 64);
    hillG.rotateX(-Math.PI / 2);
    const hp = hillG.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), z = hp.getZ(i);
      const t = Math.max(0, (x + 120) / 240);
      hp.setY(i, t * 52 + Math.sin(z * 0.018) * 14 * t + Math.cos(z * 0.043 + x * 0.02) * 8 * t);
    }
    hillG.computeVertexNormals();
    const hill = new THREE.Mesh(hillG, new THREE.MeshStandardMaterial({ color: '#213528', roughness: 0.96 }));
    hill.position.set(440, -15, 0);
    this.scene.add(hill);

    // İkinci uzak Anadolu siluet sırtı (atmosferik derinlik / aerial perspective)
    const farRidgeG = new THREE.PlaneGeometry(260, 1400, 18, 48);
    farRidgeG.rotateX(-Math.PI / 2);
    const frp = farRidgeG.attributes.position;
    for (let i = 0; i < frp.count; i++) {
      const x = frp.getX(i), z = frp.getZ(i);
      const t = Math.max(0, (x + 130) / 260);
      frp.setY(i, t * 78 + Math.sin(z * 0.011 + 1.4) * 24 * t + Math.cos(z * 0.029) * 12 * t);
    }
    farRidgeG.computeVertexNormals();
    const farRidge = new THREE.Mesh(farRidgeG, new THREE.MeshStandardMaterial({ color: '#2f4558', roughness: 0.98 }));
    farRidge.position.set(570, -14, 0);
    this.scene.add(farRidge);

    // Boğaz su yüzeyi alçak akşam/gece sis kuşağı (yumuşak ufuk geçişi)
    this.mistUniforms = { uTime: { value: 0 }, uCol: { value: new THREE.Color('#cfa282') }, uAlpha: { value: 0.25 } };
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 1100).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false,
        uniforms: this.mistUniforms,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime, uAlpha;
          uniform vec3 uCol;
          varying vec2 vUv;
          void main(){
            float band = sin(vUv.x * 3.14159);
            float drift = 0.65 + 0.35 * sin(vUv.y * 14.0 + uTime * 0.18 + sin(vUv.x * 8.0));
            gl_FragColor = vec4(uCol, band * band * drift * uAlpha);
          }`
      })
    );
    mist.position.set(275, -11.4, 0);
    this.scene.add(mist);

    const LN = 950;
    const lpos = new Float32Array(LN * 3), lcol = new Float32Array(LN * 3);
    const r = this.rnd;
    const palette = [new THREE.Color('#ffd38a'), new THREE.Color('#ffaa55'), new THREE.Color('#fff2d6'), new THREE.Color('#a4d4ff'), new THREE.Color('#ffcf99')];
    for (let i = 0; i < LN; i++) {
      const lx = r() * 150, lz = (r() - 0.5) * 950, t = lx / 240;
      lpos[i * 3] = 338 + lx;
      lpos[i * 3 + 1] = -13 + t * 52 + Math.sin(lz * 0.018) * 14 * t + r() * 4;
      lpos[i * 3 + 2] = lz;
      const c = palette[(r() * palette.length) | 0];
      lcol[i * 3] = c.r * 1.35; lcol[i * 3 + 1] = c.g * 1.35; lcol[i * 3 + 2] = c.b * 1.35;
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
    this.shoreLightsMat = new THREE.PointsMaterial({ size: 3.1, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.scene.add(new THREE.Points(lg, this.shoreLightsMat));

    // Anadolu Yakası Tarihi Deniz Feneri + Dönen Altın-Beyaz Işık Huzmesi
    const lh = new THREE.Group();
    lh.position.set(342, 14, -22);
    const lhBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.6, 12, 16),
      new THREE.MeshStandardMaterial({ color: '#c4bfb2', roughness: 0.88 })
    );
    lhBase.position.y = -20;
    lh.add(lhBase);
    const lhTower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 2.55, 26, 16),
      new THREE.MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.68 })
    );
    lhTower.position.y = -1;
    lh.add(lhTower);
    const lhBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.98, 2.18, 4.5, 16),
      new THREE.MeshStandardMaterial({ color: '#b83c2c', roughness: 0.62 })
    );
    lhBand.position.y = 4.5;
    lh.add(lhBand);
    const lhGallery = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 1.9, 1.2, 16),
      new THREE.MeshStandardMaterial({ color: '#2b323c', roughness: 0.52, metalness: 0.5 })
    );
    lhGallery.position.y = 12.2;
    lh.add(lhGallery);
    const lhLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 2.8, 12),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false })
    );
    lhLantern.position.y = 14.0;
    lh.add(lhLantern);
    const lhCap = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 2.6, 14),
      new THREE.MeshStandardMaterial({ color: '#2a3a35', roughness: 0.45, metalness: 0.5 })
    );
    lhCap.position.y = 16.5;
    lh.add(lhCap);

    // Dönen yarı saydam fener ışığı konisi (Boğaz üzerinden süpürür)
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 14.0;
    const beamGeo = new THREE.ConeGeometry(16, 165, 18, 1, true);
    beamGeo.translate(0, -82.5, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.lighthouseBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffeec2',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false
    });
    const beamA = new THREE.Mesh(beamGeo, this.lighthouseBeamMat);
    const beamB = new THREE.Mesh(beamGeo, this.lighthouseBeamMat);
    beamB.rotation.y = Math.PI;
    beamPivot.add(beamA, beamB);
    lh.add(beamPivot);
    this.lighthouseBeam = beamPivot;
    this.scene.add(lh);
  }

  // ---------- Boğaz Köprüsü + Gece Trafiği ----------
  _buildBridge() {
    const g = new THREE.Group();
    const bz = -95, deckY = 18, x1 = 155, x2 = 335, mid = (x1 + x2) / 2;
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.42, metalness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#333a44', roughness: 0.8 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(330, 1.8, 12), deckMat);
    deck.position.set(mid, deckY, bz);
    g.add(deck);

    this.towerBeacons = [];
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff2424', toneMapped: false });
    const buildTower = (tx) => {
      const tg = new THREE.Group();
      for (const dz of [-6, 6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 86, 3.2), steelMat);
        leg.position.set(tx, 26, bz + dz);
        tg.add(leg);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), beaconMat);
        beacon.position.set(tx, 70, bz + dz);
        tg.add(beacon);
        this.towerBeacons.push(beacon);
      }
      for (const cy of [16, 40, 62]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 13), steelMat);
        bar.position.set(tx, cy, bz);
        tg.add(bar);
      }
      g.add(tg);
    };
    buildTower(x1);
    buildTower(x2);

    this.bridgeLedMat = new THREE.MeshBasicMaterial({ color: '#c882ff', toneMapped: false });
    const cablePts = [];
    const segs = 40;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, x = x1 + (x2 - x1) * t, u = (t - 0.5) * 2;
      cablePts.push(new THREE.Vector3(x, deckY + 4 + u * u * 45, 0));
    }
    const curve = new THREE.CatmullRomCurve3(cablePts);
    const tubeG = new THREE.TubeGeometry(curve, 40, 0.58, 8, false);
    for (const dz of [-6, 6]) { const c = new THREE.Mesh(tubeG, steelMat); c.position.z = bz + dz; g.add(c); }

    const hangerG = new THREE.CylinderGeometry(0.16, 0.16, 1, 6);
    const hangers = new THREE.InstancedMesh(hangerG, this.bridgeLedMat, (segs - 1) * 2);
    let idx = 0;
    const dummy = new THREE.Object3D();
    for (let i = 1; i < segs; i++) {
      const pt = cablePts[i], h = pt.y - deckY;
      for (const dz of [-6, 6]) {
        dummy.position.set(pt.x, deckY + h / 2, bz + dz);
        dummy.scale.set(1, h, 1); dummy.updateMatrix();
        hangers.setMatrixAt(idx++, dummy.matrix);
      }
    }
    g.add(hangers);

    const lampG = new THREE.SphereGeometry(0.55, 6, 4);
    const roadLights = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: '#ffe0a3', toneMapped: false }), 30);
    for (let i = 0; i < 30; i++) {
      dummy.position.set(mid - 154 + i * 10.6, deckY + 1.85, bz);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      roadLights.setMatrixAt(i, dummy.matrix);
    }
    g.add(roadLights);

    const TN = 48;
    const carG = new THREE.BoxGeometry(2.2, 0.6, 0.8);
    this.trafficMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    this.trafficMesh = new THREE.InstancedMesh(carG, this.trafficMat, TN);
    this.trafficCars = [];
    const r = this.rnd;
    for (let i = 0; i < TN; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.trafficCars.push({ x: mid + (r() - 0.5) * 310, z: bz + (dir > 0 ? 3.2 : -3.2), dir, spd: 12 + r() * 9 });
      this.trafficMesh.setColorAt(i, new THREE.Color(dir > 0 ? '#fff2cc' : '#ff3838').multiplyScalar(1.7));
    }
    g.add(this.trafficMesh);
    this.bridgeBounds = { minX: mid - 160, maxX: mid + 160, deckY: deckY + 1.35 };
    this._trafficDummy = new THREE.Object3D();
    this.scene.add(g);
  }

  // ---------- Şehir Hatları Vapuru ----------
  _buildFerry() {
    const f = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 24), new THREE.MeshStandardMaterial({ color: '#ece9e2', roughness: 0.55 }));
    hull.position.y = 1.2; f.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.65, 24.1), new THREE.MeshStandardMaterial({ color: '#1b3554', roughness: 0.45 }));
    stripe.position.y = 0.7; f.add(stripe);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 16), new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.55 }));
    cabin.position.y = 3.4; f.add(cabin);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 10), new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.55 }));
    upper.position.set(0, 5.1, 1.5); f.add(upper);
    const winMat = new THREE.MeshStandardMaterial({ color: '#243546', emissive: '#ffcf80', emissiveIntensity: 0.4, roughness: 0.12 });
    this.ferryWinMat = winMat;
    const win = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.9, 13), winMat);
    win.position.y = 3.5; f.add(win);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 2.6, 12), new THREE.MeshStandardMaterial({ color: '#e0a032', roughness: 0.45 }));
    funnel.position.set(0, 6.4, -1.5); f.add(funnel);
    const funnelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.5, 12), new THREE.MeshStandardMaterial({ color: '#1a1c20', roughness: 0.6 }));
    funnelTop.position.set(0, 7.6, -1.5); f.add(funnelTop);
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8eef8', transparent: true, opacity: 0.3, depthWrite: false }));
    wake.position.set(0, 0.16, -26); f.add(wake);
    f.position.set(225, -14.4, 180);
    this.ferry = f;
    this.scene.add(f);
  }

  // ---------- 3-SEVİYELİ PROSEDÜREL BOTANİK AĞAÇLAR (treeBuilder.js) ----------
  _buildTrees() {
    const tRes = buildCampusTrees(this.scene, this.world, this.rnd, this.sunDir, MANZARA_WALL_X);
    this.windUniform = tRes.windUniform;
    this.sunUniform = tRes.sunUniform;
    this.treeWetUniform = tRes.wetUniform;
  }

  // ---------- Doğal Gerçekçi 32.000 Kıvrımlı 7-Yapraklı Çim + Çayır Yonca Katmanı ----------
  _buildGrass() {
    const MAX = 32000;
    this.grassMaxCount = MAX;
    const g = createCurvedGrassGeometry();

    this.grassUniforms = {
      uTime: { value: 0 },
      uPlayer: { value: this.playerPos },
      uSunDir: { value: this.sunDir.clone() },
      uLightCol: { value: new THREE.Color('#fff2db') },
      uAmbCol: { value: new THREE.Color('#545b42') },
      uFogCol: { value: new THREE.Color('#cfa282') },
      uFogDens: { value: 0.0020 },
      uWetness: { value: 0.0 },
      uNight: { value: 0.0 }
    };

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: this.grassUniforms,
      vertexShader: `
        uniform float uTime;
        uniform vec3 uPlayer;
        varying float vH;
        varying vec3 vColor;
        varying float vDist;
        varying vec3 vWorld;
        void main() {
          vH = clamp(position.y / 0.23, 0.0, 1.0);
          vec3 p = position;
          vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float w = sin(uTime * 2.2 + worldBase.x * 0.22 + worldBase.z * 0.17) * 0.10;
          float w2 = cos(uTime * 3.5 + worldBase.x * 0.45 - worldBase.z * 0.35) * 0.045;
          p.x += (w + w2) * vH * vH;
          p.z += (w * 0.6) * vH * vH;
          vec2 dp = worldBase.xz - uPlayer.xz;
          float pd = length(dp);
          float push = (1.0 - smoothstep(0.2, 1.3, pd)) * (1.0 - smoothstep(0.0, 1.2, uPlayer.y)) * vH;
          vec3 instCol = vec3(0.28, 0.40, 0.20);
          #ifdef USE_INSTANCING_COLOR
            instCol = instanceColor;
          #endif
          vec4 wp = instanceMatrix * vec4(p, 1.0);
          if (pd > 0.001) {
            vec2 dir = dp / pd;
            wp.xz += dir * push * 0.34;
            wp.y -= push * 0.13;
          }
          vWorld = wp.xyz;
          vDist = length(cameraPosition - wp.xyz);
          vColor = instCol;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uLightCol, uAmbCol, uFogCol, uSunDir;
        uniform float uFogDens, uWetness, uNight;
        varying float vH;
        varying vec3 vColor;
        varying float vDist;
        varying vec3 vWorld;
        void main() {
          vec3 rootC = vColor * 0.36;
          vec3 tipC = vColor * 0.98 + vec3(0.010, 0.026, 0.006) * (1.0 - uNight * 0.92);
          float nightDim = mix(1.0, 0.28, uNight);
          vec3 col = mix(rootC, tipC, vH) * (uAmbCol * mix(0.76, 0.42, uNight) + uLightCol * 0.54) * nightDim;
          col = mix(col, col * vec3(0.86, 0.94, 0.88), uWetness * 0.24);
          vec3 V = normalize(cameraPosition - vWorld);
          float backLit = pow(max(dot(-V, normalize(uSunDir)), 0.0001), 3.2) * vH * vH * (1.0 - uNight * 0.88);
          col += uLightCol * vec3(0.24, 0.38, 0.14) * backLit * 0.30;
          float wetSpec = pow(max(dot(V, reflect(-normalize(uSunDir), vec3(0.0, 1.0, 0.0))), 0.0001), 14.0) * vH * uWetness * mix(0.14, 0.05, uNight);
          col += vec3(0.78, 0.84, 0.94) * wetSpec;
          float fogF = 1.0 - exp(-pow(vDist * uFogDens, 2.0));
          col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    });

    const mesh = new THREE.InstancedMesh(g, mat, MAX);
    const r = this.rnd;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let placed = 0, tries = 0;
    while (placed < MAX && tries < MAX * 5) {
      tries++;
      const x = (r() - 0.5) * (WORLD_SIZE - 14);
      const z = (r() - 0.5) * (WORLD_SIZE - 14);
      if (!this.world.isGrass(x, z)) continue;
      if (!this.world.isGrass(x + 0.48, z) || !this.world.isGrass(x - 0.48, z) || !this.world.isGrass(x, z + 0.48) || !this.world.isGrass(x, z - 0.48)) continue;
      if (this.world.physics.topAt(x, z) > 0) continue;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, r() * Math.PI * 2, 0);
      const s = 0.68 + r() * 0.62;
      dummy.scale.set(s, s * (0.56 + r() * 0.42), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      // Gerçekçi toprağa oturan Boğaziçi çayır çimi + nadir kuru saman tutamları
      const isDry = r() < 0.035;
      col.setHSL(isDry ? 0.14 + r() * 0.03 : 0.265 + (r() - 0.5) * 0.042, isDry ? 0.24 : 0.30 + r() * 0.10, 0.21 + r() * 0.08);
      mesh.setColorAt(placed, col);
      placed++;
    }
    mesh.count = placed;
    mesh.frustumCulled = false;
    mesh.userData.aoSkip = true;
    this.grassMesh = mesh;
    this.scene.add(mesh);
    this.cloverMesh = buildMeadowCloverLayer(this.scene, this.world, this.rnd, this.grassUniforms);
    this.nearGrass = new NearFieldGrass(this.scene, this.world, this.grassUniforms);
    this.applyQuality(this.quality);
  }

  _buildLampLights() {
    // LampLights artık LightingRig tarafından yönetiliyor
  }

  _buildSeagulls() {
    this.gulls = [];
    const bodyG = new THREE.ConeGeometry(0.14, 0.7, 6).rotateX(Math.PI / 2);
    const wingG = new THREE.BoxGeometry(0.95, 0.04, 0.24);
    const wMat = new THREE.MeshStandardMaterial({ color: '#edeff2', roughness: 0.7 });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#47505c', roughness: 0.7 });
    const r = this.rnd;
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bodyG, wMat));
      const wl = new THREE.Group(), wr = new THREE.Group();
      const ml = new THREE.Mesh(wingG, wMat); ml.position.x = -0.46; wl.add(ml);
      const mr = new THREE.Mesh(wingG, tipMat); mr.position.x = 0.46; wr.add(mr);
      g.add(wl, wr);
      this.scene.add(g);
      this.gulls.push({
        g, wl, wr,
        cx: 95 + r() * 55, cz: (r() - 0.5) * 140,
        rad: 14 + r() * 24, y: 14 + r() * 18,
        ang: r() * 6.28, spd: 0.28 + r() * 0.22, ph: r() * 6.28
      });
    }
  }

  // ---------- Gündüz Kelebekleri (18), Gece Lamba Güveleri (28) & Yemekhane Baca Dumanı (10) ----------
  _buildAmbientLife() {
    const r = this.rnd;
    this.butterflies = [];
    const bfWingG = new THREE.PlaneGeometry(0.11, 0.085);
    const bfCols = ['#ffd166', '#fb923c', '#60a5fa', '#f9a8d4', '#fef08a'];
    const bfCenters = [[0, 0], [12, -26], [20, -14], [-8, 8], [8, 8], [-16, 20]];
    for (let i = 0; i < 18; i++) {
      const [cx, cz] = bfCenters[i % bfCenters.length];
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: bfCols[i % bfCols.length], side: THREE.DoubleSide });
      const wl = new THREE.Mesh(bfWingG, mat); wl.position.x = -0.055;
      const wr = new THREE.Mesh(bfWingG, mat); wr.position.x = 0.055;
      g.add(wl, wr);
      this.scene.add(g);
      this.butterflies.push({
        g, wl, wr,
        cx: cx + (r() - 0.5) * 4, cz: cz + (r() - 0.5) * 4,
        rad: 1.5 + r() * 3.0, y: 0.65 + r() * 1.15,
        ang: r() * 6.28, spd: 0.65 + r() * 0.65, ph: r() * 6.28
      });
    }

    // Akşam/gece lamba etrafında dönen minik parlayan güveler
    this.moths = [];
    const mothG = new THREE.SphereGeometry(0.022, 5, 4);
    const mothMat = new THREE.MeshBasicMaterial({ color: '#ffe8b8', toneMapped: false });
    const mothSpots = [[0, -1.8], [5.2, -4.5]];
    if (this.world.lampPositions) {
      for (const lp of this.world.lampPositions.slice(0, 12)) mothSpots.push(lp);
    }
    for (let i = 0; i < 28; i++) {
      const [mx, mz] = mothSpots[i % mothSpots.length];
      const m = new THREE.Mesh(mothG, mothMat);
      this.scene.add(m);
      this.moths.push({
        m, cx: mx, cz: mz,
        baseY: i < 4 ? 1.85 : 4.25,
        rad: 0.35 + r() * 0.72,
        ang: r() * 6.28, spd: 2.2 + r() * 2.0, ph: r() * 6.28
      });
    }

    // Yemekhane baca sıcak buhar/duman tutamları (bina: x=-40, z=66, baca: x=-31.6, z=64, y=11.4->16.5)
    this.chimneySmoke = [];
    const smG = new THREE.SphereGeometry(0.45, 7, 6);
    for (let i = 0; i < 10; i++) {
      const sm = new THREE.Mesh(
        smG,
        new THREE.MeshBasicMaterial({ color: '#e6e2da', transparent: true, opacity: 0.22, depthWrite: false })
      );
      this.scene.add(sm);
      this.chimneySmoke.push({ m: sm, t: i / 10, seed: r() * 6.28 });
    }

    // 45 Rüzgarla Süzülen 3B Sonbahar Yaprağı
    this.driftingLeaves = [];
    const lfShape = new THREE.Shape();
    lfShape.moveTo(0, -0.07);
    lfShape.quadraticCurveTo(0.055, -0.01, 0, 0.085);
    lfShape.quadraticCurveTo(-0.055, -0.01, 0, -0.07);
    const lfG = new THREE.ShapeGeometry(lfShape, 4);
    const lfCols = ['#d97724', '#c84b28', '#e5a93c', '#a84420'];
    const lfMats = lfCols.map((col) => new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(lfG, lfMats[i % lfMats.length]);
      const x = (r() - 0.5) * 34;
      const y = 0.6 + r() * 9.5;
      const z = (r() - 0.5) * 34;
      m.position.set(x, y, z);
      this.scene.add(m);
      this.driftingLeaves.push({
        m,
        x, y, z,
        fall: 0.65 + r() * 0.55,
        sway: 0.7 + r() * 0.9,
        ph: r() * 6.28,
        rs: 1.5 + r() * 2.2
      });
    }

    // 36 Altın Ateş Böceği / Polen Parıltısı (Kuzey Meydan ve çiçek tarhları)
    const FN = 36;
    const fPos = new Float32Array(FN * 3);
    this.fireflySeeds = [];
    for (let i = 0; i < FN; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 4 + r() * 24;
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      const by = 0.7 + r() * 2.7;
      fPos[i * 3] = bx; fPos[i * 3 + 1] = by; fPos[i * 3 + 2] = bz;
      this.fireflySeeds.push({ bx, by, bz, ph: r() * 6.28, spd: 0.6 + r() * 0.9, rad: 0.45 + r() * 0.85 });
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: '#ffe285', map: glowPoolTexture(), size: 0.22, sizeAttenuation: true,
      transparent: true, opacity: 0.42, alphaTest: 0.008, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: true
    });
    this.fireflies = new THREE.Points(ffGeo, this.fireflyMat);
    this.fireflies.userData.aoSkip = true;
    this.scene.add(this.fireflies);
  }

  // ---------- 5 Yumuşak Hacimsel Altın Saat Güneş Huzmesi ----------
  _buildSunShafts() {
    this.shaftUniforms = { uAlpha: { value: 0.06 }, uCol: { value: new THREE.Color('#ffcf8a') } };
    const shaftMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: this.shaftUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uAlpha;
        uniform vec3 uCol;
        varying vec2 vUv;
        void main() {
          float edge = max(sin(vUv.x * 3.14159265), 0.0001);
          float vert = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.15, 1.0, vUv.y));
          gl_FragColor = vec4(uCol, pow(edge, 2.8) * vert * uAlpha);
        }`
    });
    const shaftG = new THREE.PlaneGeometry(3.2, 16);
    this.sunShafts = [];
    const coords = [[-8, 6, -4], [-2, 6.5, -2], [4, 7, -5], [9, 6.5, 2], [-12, 6, 4]];
    for (const [sx, sy, sz] of coords) {
      const m = new THREE.Mesh(shaftG, shaftMat);
      m.position.set(sx, sy, sz);
      m.rotation.set(0, -0.35, 0.52);
      m.frustumCulled = false;
      this.scene.add(m);
      this.sunShafts.push(m);
    }
  }

  setHour(hour) {
    this.hour = hour;
    let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (hour >= SKY_KEYS[i].h && hour <= SKY_KEYS[i + 1].h) {
        a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break;
      }
    }
    const span = Math.max(0.001, b.h - a.h);
    const t = THREE.MathUtils.clamp((hour - a.h) / span, 0, 1);
    const sm = t * t * (3 - 2 * t);

    lerpHex(a.top, b.top, sm, this.skyUniforms.uTop.value);
    lerpHex(a.mid, b.mid, sm, this.skyUniforms.uMid.value);
    lerpHex(a.hor, b.hor, sm, this.skyUniforms.uHor.value);
    this.waterUniforms.uSkyRefl.value.copy(this.skyUniforms.uMid.value).lerp(this.skyUniforms.uHor.value, 0.45);
    lerpHex(a.fog, b.fog, sm, this._tmpC);
    this.scene.fog.color.copy(this._tmpC);
    this.waterUniforms.uFogCol.value.copy(this._tmpC);
    this.grassUniforms.uFogCol.value.copy(this._tmpC);

    this.night = THREE.MathUtils.lerp(a.night, b.night, sm);
    this.skyUniforms.uNight.value = this.night;
    this.waterUniforms.uNight.value = this.night;
    if (this.grassUniforms && this.grassUniforms.uNight) this.grassUniforms.uNight.value = this.night;
    this.starUniforms.uAlpha.value = THREE.MathUtils.smoothstep(this.night, 0.32, 0.88);
    this.shoreLightsMat.opacity = THREE.MathUtils.smoothstep(this.night, 0.22, 0.85) * 0.96;
    if (this.mistUniforms) {
      this.mistUniforms.uCol.value.copy(this._tmpC);
      this.mistUniforms.uAlpha.value = 0.16 + 0.16 * THREE.MathUtils.smoothstep(this.night, 0.1, 0.6);
    }
    // 5 durumlu HDR PMREM ortam haritası geçişi
    if (this.ibl) this.ibl.apply(this.scene, hour, this.night, this._lastRain || 0);

    const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(a.sunElev, b.sunElev, sm));
    const az = THREE.MathUtils.lerp(a.sunAz, b.sunAz, sm);
    this.sunDir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az)).normalize();
    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    this.waterUniforms.uSunDir.value.copy(this.sunDir);
    this.grassUniforms.uSunDir.value.copy(this.sunDir);
    if (this.sunUniform) this.sunUniform.value.copy(this.sunDir);

    lerpHex(a.sunCol, b.sunCol, sm, this.sun.color);
    const sunInt = THREE.MathUtils.lerp(a.sunInt, b.sunInt, sm);
    lerpHex(a.ambSky, b.ambSky, sm, this.hemi.color);
    lerpHex(a.ambGnd, b.ambGnd, sm, this.hemi.groundColor);
    const ambInt = THREE.MathUtils.lerp(a.ambInt, b.ambInt, sm);
    if (this.lighting) {
      this.lighting.setAtmosphere({
        sunCol: this.sun.color, sunInt,
        ambSky: this.hemi.color, ambGnd: this.hemi.groundColor, ambInt,
        night: this.night, sunDir: this.sunDir
      });
    } else {
      this.sun.intensity = sunInt;
      this.hemi.intensity = ambInt;
    }
    this._baseSunInt = sunInt;
    this._baseHemiInt = ambInt;
    this.waterUniforms.uSunCol.value.copy(this.sun.color);
    this.grassUniforms.uLightCol.value.copy(this.sun.color).multiplyScalar(0.52 + 0.5 * (1 - this.night * 0.52));
    this.grassUniforms.uAmbCol.value.copy(this.hemi.color);

    lerpHex('#0c2f44', '#061121', this.night, this.waterUniforms.uDeep.value);
    lerpHex('#1c556b', '#0d223c', this.night, this.waterUniforms.uShallow.value);

    this._baseExp = THREE.MathUtils.lerp(a.exp, b.exp, sm);
    this.renderer.toneMappingExposure = this._baseExp;
    this.world.setNight(this.night);
    if (this.world.setClockHour) this.world.setClockHour(hour);
    if (this.ferryWinMat) this.ferryWinMat.emissiveIntensity = 0.25 + this.night * 2.4;
  }

  update(dt, t, focusPos, weather = null, camFwd = null) {
    this.playerPos.copy(focusPos);
    const windBoost = weather ? weather.windBoost : 1.0;
    const cloud = weather ? weather.cloudCover : 0.16;
    const rain = weather ? weather.rainIntensity : 0.0;
    this._lastRain = rain;
    const wet = weather ? weather.wetness : 0.0;
    setGlobalWetness(wet);
    updatePbrGlobals(t, wet, this.night, this.sunDir);
    if (this.treeWetUniform) this.treeWetUniform.value = wet;
    if (this.ibl) this.ibl.apply(this.scene, this.hour, this.night, rain);
    const lightFlash = weather ? weather.lightningFlash : 0.0;

    this._windPhase = (this._windPhase || 0) + dt * windBoost;
    this.windUniform.value = this._windPhase;
    this.skyUniforms.uTime.value = t;
    this.skyUniforms.uCloudCover.value = cloud;
    this.skyUniforms.uLightning.value = lightFlash;
    if (this.world.groundUniforms && this.world.groundUniforms.uCloudShadow) {
      this.world.groundUniforms.uCloudShadow.value = (0.16 + cloud * 0.68) * (1.0 - this.night * 0.72);
    }
    this.starUniforms.uTime.value = t;
    this.starUniforms.uAlpha.value = THREE.MathUtils.smoothstep(this.night, 0.32, 0.88) * Math.max(0.08, 1 - cloud * 0.9);
    this.waterUniforms.uTime.value = t;
    this.waterUniforms.uCloudCover.value = cloud;
    if (this.ferry) this.waterUniforms.uFerryPos.value.copy(this.ferry.position);
    this.grassUniforms.uTime.value = this._windPhase;
    this.grassUniforms.uWetness.value = weather ? weather.wetness : 0.0;
    if (this.nearGrass) this.nearGrass.update(focusPos);
    if (this.mistUniforms) this.mistUniforms.uTime.value = t;

    // Yağmurda sis artar, sokak lambaları, sıcak pencere ışıkları & yuva ışığı gündüz bile yanıp ıslak zeminde parlar!
    this.scene.fog.density = 0.00145 + rain * 0.0031;
    this.waterUniforms.uFogDens.value = this.scene.fog.density;
    this.grassUniforms.uFogDens.value = this.scene.fog.density;
    const effNight = Math.max(this.night, rain * 0.68);
    if (rain > 0.05 || lightFlash > 0.02) {
      this.world.setNight(effNight, weather ? weather.wetness : 0);
    }

    if (this.lighting) {
      this.lighting.update(dt, focusPos, this.sunDir, {
        cloud, rain, effNight, lightFlash, lampPositions: this.world.lampPositions, camFwd
      });
    }

    if (this.bridgeLedMat) {
      const hue = (t * 0.032) % 1;
      const lum = 0.22 + this.night * 1.55;
      this._bridgeHueCol.setHSL(hue, 0.78, 0.55);
      this.bridgeLedMat.color.copy(this._bridgeHueCol).multiplyScalar(lum);
      this.waterUniforms.uBridgeCol.value.copy(this._bridgeHueCol);
    }

    if (this.towerBeacons && this.towerBeacons.length) {
      const blink = (Math.sin(t * 3.8) > 0.25 ? 2.4 : 0.2) * (0.2 + this.night * 0.9);
      this.towerBeacons[0].material.color.setRGB(blink, 0.08 * blink, 0.08 * blink);
    }
    if (this.lighthouseBeam && this.lighthouseBeamMat) {
      this.lighthouseBeam.rotation.y = t * 0.42;
      const duskAmt = THREE.MathUtils.smoothstep(Math.max(this.night, rain * 0.55), 0.16, 0.72);
      this.lighthouseBeamMat.opacity = duskAmt * 0.125;
    }
    if (this.trafficMesh) {
      const vis = this.night > 0.15;
      this.trafficMesh.visible = vis;
      if (vis) {
        const d = this._trafficDummy, B = this.bridgeBounds;
        for (let i = 0; i < this.trafficCars.length; i++) {
          const c = this.trafficCars[i];
          c.x += c.dir * c.spd * dt;
          if (c.x > B.maxX) c.x = B.minX;
          if (c.x < B.minX) c.x = B.maxX;
          d.position.set(c.x, B.deckY, c.z);
          d.updateMatrix();
          this.trafficMesh.setMatrixAt(i, d.matrix);
        }
        this.trafficMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.ferry) {
      this.ferry.position.z += dt * 4.2;
      this.ferry.position.y = -14.4 + Math.sin(t * 1.8) * 0.14;
      this.ferry.rotation.z = Math.sin(t * 1.4) * 0.022;
      if (this.ferry.position.z > 420) this.ferry.position.z = -420;
    }

    for (const g of this.gulls) {
      g.ang += g.spd * dt;
      const nx = g.cx + Math.cos(g.ang) * g.rad;
      const nz = g.cz + Math.sin(g.ang) * g.rad;
      g.g.position.set(nx, g.y + Math.sin(t * 1.5 + g.ph) * 1.2, nz);
      g.g.rotation.y = -g.ang;
      const flap = Math.sin(t * 6.5 + g.ph) * 0.42;
      g.wl.rotation.z = flap;
      g.wr.rotation.z = -flap;
    }

    // Kelebekler (gündüz/altın saat, yağmursuz)
    if (this.butterflies) {
      const showBf = this.night < 0.42 && rain < 0.18;
      for (const bf of this.butterflies) {
        bf.g.visible = showBf;
        if (!showBf) continue;
        bf.ang += bf.spd * dt;
        bf.g.position.set(
          bf.cx + Math.cos(bf.ang) * bf.rad,
          bf.y + Math.sin(t * 2.8 + bf.ph) * 0.26,
          bf.cz + Math.sin(bf.ang) * bf.rad
        );
        bf.g.rotation.y = -bf.ang;
        const fl = Math.sin(t * 18 + bf.ph) * 0.85;
        bf.wl.rotation.y = fl;
        bf.wr.rotation.y = -fl;
      }
    }
    // Lamba güveleri (akşam/gece aktif)
    if (this.moths) {
      const showMoth = effNight > 0.18;
      for (const mo of this.moths) {
        mo.m.visible = showMoth;
        if (!showMoth) continue;
        mo.ang += mo.spd * dt;
        mo.m.position.set(
          mo.cx + Math.cos(mo.ang) * mo.rad,
          mo.baseY + Math.sin(t * 4.2 + mo.ph) * 0.24,
          mo.cz + Math.sin(mo.ang) * mo.rad
        );
      }
    }
    // Yemekhane baca dumanı
    if (this.chimneySmoke) {
      for (const s of this.chimneySmoke) {
        s.t = (s.t + dt * 0.14) % 1;
        const y = 11.4 + s.t * 5.2;
        const driftX = Math.sin(t * 0.7 + s.seed + s.t * 3) * 0.55 + s.t * 1.4;
        const driftZ = Math.cos(t * 0.5 + s.seed) * 0.35 + s.t * 0.6;
        s.m.position.set(-31.6 + driftX, y, 64 + driftZ);
        s.m.scale.setScalar(0.55 + s.t * 1.85);
        s.m.material.opacity = Math.sin(s.t * Math.PI) * (0.20 - this.night * 0.08);
      }
    }
    // 45 Rüzgarla süzülen sonbahar yaprağı
    if (this.driftingLeaves && focusPos && !this._batterySaver) {
      for (const lf of this.driftingLeaves) {
        lf.x += (Math.sin(t * lf.sway + lf.ph) * 0.7 + 0.55 * windBoost) * dt;
        lf.z += (Math.cos(t * lf.sway * 0.8 + lf.ph) * 0.5 + 0.25 * windBoost) * dt;
        lf.y -= lf.fall * dt;
        if (lf.y < 0.08) lf.y = 8.5 + Math.random() * 2.5;
        if (lf.x - focusPos.x > 17) lf.x -= 34; else if (lf.x - focusPos.x < -17) lf.x += 34;
        if (lf.z - focusPos.z > 17) lf.z -= 34; else if (lf.z - focusPos.z < -17) lf.z += 34;
        lf.m.position.set(lf.x, lf.y, lf.z);
        lf.m.rotation.set(t * lf.rs + lf.ph, t * lf.rs * 0.7, Math.sin(t * 2 + lf.ph) * 0.6);
      }
    }
    // 36 Altın ateş böceği / polen parıltısı
    if (this.fireflies && this.fireflyMat) {
      const baseOp = 0.28 + this.night * 0.52;
      const stormDim = Math.max(0.15, 1.0 - rain * 0.72);
      const effOp = baseOp * stormDim * (0.78 + 0.22 * Math.sin(t * 2.8));
      const showFF = !this._batterySaver && effOp > 0.04;
      this.fireflies.visible = showFF;
      if (showFF) {
        const fAttr = this.fireflies.geometry.attributes.position;
        for (let i = 0; i < this.fireflySeeds.length; i++) {
          const s = this.fireflySeeds[i];
          fAttr.setXYZ(
            i,
            s.bx + Math.sin(t * s.spd + s.ph) * s.rad,
            s.by + Math.sin(t * s.spd * 1.4 + s.ph * 1.7) * 0.35,
            s.bz + Math.cos(t * s.spd * 0.85 + s.ph) * s.rad
          );
        }
        fAttr.needsUpdate = true;
        this.fireflyMat.opacity = effOp;
      }
    }
    // Yumuşak hacimsel altın saat güneş huzmeleri (gece ve yağmurda söner!)
    if (this.shaftUniforms && this.sunShafts) {
      const sA = Math.max(0, (1 - THREE.MathUtils.smoothstep(this.night, 0.15, 0.55)) * (1 - THREE.MathUtils.smoothstep(rain, 0.0, 0.32))) * 0.068;
      this.shaftUniforms.uAlpha.value = sA;
      this.shaftUniforms.uCol.value.copy(this.sun.color);
      for (const sm of this.sunShafts) sm.visible = sA > 0.004;
    }

    // Lamba havuzu güncellemesi LightingRig.update() içinde yumuşak geçişle yapılır
  }
}
