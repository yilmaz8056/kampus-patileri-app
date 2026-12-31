// 5 Durumlu HDR PMREM Ortam Aydınlatması (IBL) Motoru: Gündüz / Altın Saat / Gün Batımı / Gece / Yağmur + Gerçek Radiance .hdr IBL
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { loadRGBE } from './hdrLoader.js';
import { isMobileDevice } from './rendererBackend.js';

const PRESETS = {
  day:    { gnd: '#262c20', hor: '#e8dac4', mid: '#6a9ac8', sky: '#1f4f8c', sun: '#fff3d6', dir: [0.85, 0.44, 0.30], pow: 28, str: 2.6, clouds: 0.35, cloudCol: '#f5efe6', cityGlow: 0.08 },
  golden: { gnd: '#1f1916', hor: '#f0a35c', mid: '#b86b4c', sky: '#1c3566', sun: '#ffb05c', dir: [0.92, 0.22, 0.12], pow: 18, str: 2.8, clouds: 0.45, cloudCol: '#ffd0a0', cityGlow: 0.25 },
  dusk:   { gnd: '#14121a', hor: '#d46e48', mid: '#63364c', sky: '#0f1a38', sun: '#f27c4c', dir: [0.96, 0.12, -0.05], pow: 14, str: 1.8, clouds: 0.42, cloudCol: '#c87e70', cityGlow: 0.55 },
  night:  { gnd: '#080b14', hor: '#272c46', mid: '#101b36', sky: '#040814', sun: '#b8cdf2', dir: [0.72, 0.58, -0.35], pow: 30, str: 1.1, clouds: 0.25, cloudCol: '#2e3c5c', cityGlow: 0.72 },
  rain:   { gnd: '#161a20', hor: '#7d8794', mid: '#4c5868', sky: '#2c3747', sun: '#cfd8e6', dir: [0.65, 0.62, 0.20], pow: 6, str: 0.75, clouds: 0.85, cloudCol: '#98a3b2', cityGlow: 0.32 }
};

export class IBLManager {
  constructor(renderer) {
    this.targets = {};
    this.phase = null;
    this.hdrLoadedCount = 0;
    this._sceneRef = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const isMob = isMobileDevice();
      const keys = isMob ? ['day', 'golden', 'night'] : Object.keys(PRESETS);
      for (const key of keys) {
        this.targets[key] = this._bake(pmrem, PRESETS[key]);
      }
      pmrem.dispose();
    } catch {
      this.targets = {};
    }
  }

  // Asenkron gerçek Radiance .hdr (RGBE) equirectangular sky -> PMREM sıcak değişimi (mobilde takılmayı önlemek için atlanır!)
  async loadHDRIPresets(renderer, basePath = './assets/hdri') {
    if (isMobileDevice()) return 0;
    const map = {
      day: `${basePath}/bosphorus_day.hdr`,
      golden: `${basePath}/bosphorus_golden.hdr`,
      night: `${basePath}/bosphorus_night.hdr`,
      rain: `${basePath}/bosphorus_rain.hdr`
    };
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    await Promise.all(Object.entries(map).map(async ([key, url]) => {
      try {
        const hdrTex = await loadRGBE(url);
        const rt = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        const prev = this.targets[key];
        this.targets[key] = rt;
        if (prev && prev.dispose) prev.dispose();
        if (this.phase === key && this._sceneRef) {
          this._sceneRef.environment = rt.texture;
        }
        this.hdrLoadedCount++;
      } catch {
        // Yedek prosedürel PMREM aktif kalır
      }
    }));
    pmrem.dispose();
    return this.hdrLoadedCount;
  }

  _bake(pmrem, cfg) {
    const es = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(40, 32, 24);
    const domeMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uGnd: { value: new THREE.Color(cfg.gnd) },
          uHor: { value: new THREE.Color(cfg.hor) },
          uMid: { value: new THREE.Color(cfg.mid) },
          uSky: { value: new THREE.Color(cfg.sky) },
          uSun: { value: new THREE.Color(cfg.sun) },
          uDir: { value: new THREE.Vector3(...cfg.dir).normalize() },
          uPow: { value: cfg.pow },
          uStr: { value: cfg.str },
          uCloudAmt: { value: cfg.clouds },
          uCloudCol: { value: new THREE.Color(cfg.cloudCol) },
          uCityGlow: { value: cfg.cityGlow }
        },
        vertexShader: `
          varying vec3 vP;
          void main() {
            vP = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 uGnd, uHor, uMid, uSky, uSun, uDir, uCloudCol;
          uniform float uPow, uStr, uCloudAmt, uCityGlow;
          varying vec3 vP;
          float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float vNoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
              mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          void main() {
            vec3 d = normalize(vP);
            float y = d.y;
            vec3 c = mix(uGnd, uHor, smoothstep(-0.18, 0.04, y));
            c = mix(c, uMid, smoothstep(0.02, 0.36, y));
            c = mix(c, uSky, smoothstep(0.32, 0.92, y));

            // 2-oktav prosedürel bulut kubbesi (cam, su birikintisi ve metalde gerçekçi yansıma!)
            if (y > 0.03) {
              vec2 cuv = (d.xz / (y + 0.22)) * 1.6;
              float n = vNoise(cuv) * 0.65 + vNoise(cuv * 2.3 + vec2(4.2, -1.7)) * 0.35;
              float cm = smoothstep(0.38, 0.78, n) * smoothstep(0.03, 0.22, y) * uCloudAmt;
              c = mix(c, uCloudCol, cm * 0.62);
            }

            // Şehir / fener sıcak alt-ufuk yansıma kuşağı
            float cityBand = exp(-pow(abs(y - 0.02) * 8.0, 2.0));
            c += vec3(0.42, 0.24, 0.11) * cityBand * uCityGlow * 0.45;

            // Yönlü HDR güneş / ay speküler lobu
            float sunH = pow(max(dot(d, normalize(uDir)), 0.0001), uPow);
            c += uSun * sunH * uStr;

            // Alt yarıküre doğal zemin emilimi (gölge oyuklarında derin kontrast)
            if (y < 0.0) {
              c *= mix(1.0, 0.42, 1.0 - smoothstep(-0.45, 0.0, y));
            }
            gl_FragColor = vec4(c, 1.0);
          }`
      });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    es.add(dome);
    const rt = pmrem.fromScene(es, 0.014);
    domeGeo.dispose();
    domeMat.dispose();
    return rt;
  }

  apply(scene, hour, night = 0, rain = 0) {
    this._sceneRef = scene;
    if (!this.targets.day) return;
    let want = (rain > 0.35 && night < 0.72)
      ? 'rain'
      : hour < 17.0
        ? 'day'
        : hour < 18.25
          ? 'golden'
          : hour < 19.45
            ? 'dusk'
            : 'night';
    if (!this.targets[want]) {
      want = want === 'dusk' ? 'golden' : want === 'rain' ? 'day' : 'day';
    }
    if (want !== this.phase && this.targets[want]) {
      this.phase = want;
      scene.environment = this.targets[want].texture;
    }
    scene.environmentIntensity = THREE.MathUtils.lerp(0.70, 0.42, night) * (1.0 - rain * 0.16);
  }

  dispose() {
    for (const rt of Object.values(this.targets)) {
      if (rt && rt.dispose) rt.dispose();
    }
    this.targets = {};
  }
}
