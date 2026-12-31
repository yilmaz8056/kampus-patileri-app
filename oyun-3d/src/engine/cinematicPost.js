// Pillar 6: Zamansal Kenar Yumuşatma (TAA), Bokeh Alan Derinliği (DoF), Hareket Bulanıklığı, 3D LUT & Otomatik Pozlama
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { Pass, FullScreenQuad } from '../../vendor/three/addons/postprocessing/Pass.js';

// 8-örnekli Halton (2, 3) alt-piksel titreşim tablosu
export const HALTON_23 = [
  [0.0, -0.1666667],
  [-0.25, 0.1666667],
  [0.25, -0.3888889],
  [-0.375, -0.0555556],
  [0.125, 0.2777778],
  [-0.125, -0.2777778],
  [0.375, 0.0555556],
  [-0.4375, 0.3888889]
];

const _savedProj = { m8: 0, m9: 0 };
export function applyProjectionJitter(camera, frameIdx, width, height) {
  _savedProj.m8 = camera.projectionMatrix.elements[8];
  _savedProj.m9 = camera.projectionMatrix.elements[9];
  const [jx, jy] = HALTON_23[frameIdx % HALTON_23.length];
  camera.projectionMatrix.elements[8] += (jx * 2.0) / Math.max(width, 1);
  camera.projectionMatrix.elements[9] += (jy * 2.0) / Math.max(height, 1);
  return _savedProj;
}

export function restoreProjection(camera, saved) {
  if (!saved) return;
  camera.projectionMatrix.elements[8] = saved.m8;
  camera.projectionMatrix.elements[9] = saved.m9;
}

const QuadVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// ---------- Temporal Anti-Aliasing (YCoCg Variance-Clipped History) ----------
const TAAFrag = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tHistory;
  uniform sampler2D tDepth;
  uniform sampler2D tMotionMeta;
  uniform mat4 uInvViewProj;
  uniform mat4 uPrevViewProj;
  uniform vec2 uTexel;
  uniform float uBlendMin, uBlendMax, uReset, uHasMotion;
  varying vec2 vUv;

  vec3 toYCoCg(vec3 c) {
    return vec3(
      dot(c, vec3(0.25, 0.50, 0.25)),
      dot(c, vec3(0.50, 0.00, -0.50)),
      dot(c, vec3(-0.25, 0.50, -0.25))
    );
  }

  vec3 toRGB(vec3 ycc) {
    return max(vec3(0.0), vec3(
      ycc.x + ycc.y - ycc.z,
      ycc.x + ycc.z,
      ycc.x - ycc.y - ycc.z
    ));
  }

  // 5-tap Catmull-Rom Bicubic sharp history sampling (bilinear TAA bulanıklığını giderir!)
  vec3 sampleHistoryCatmullRom(sampler2D tex, vec2 uv, vec2 texel) {
    vec2 samplePos = uv / texel;
    vec2 texPos1 = floor(samplePos - 0.5) + 0.5;
    vec2 f = samplePos - texPos1;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 offset12 = w2 / max(w12, vec2(0.0001));
    vec2 t0 = clamp((texPos1 - 1.0) * texel, vec2(0.002), vec2(0.998));
    vec2 t3 = clamp((texPos1 + 2.0) * texel, vec2(0.002), vec2(0.998));
    vec2 t12 = clamp((texPos1 + offset12) * texel, vec2(0.002), vec2(0.998));
    vec3 res = vec3(0.0);
    res += texture2D(tex, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y);
    res += texture2D(tex, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y);
    res += texture2D(tex, vec2(t12.x, t12.y)).rgb * (w12.x * w12.y);
    res += texture2D(tex, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y);
    res += texture2D(tex, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
    float wSum = (w12.x * w0.y) + (w0.x * w12.y) + (w12.x * w12.y) + (w3.x * w12.y) + (w12.x * w3.y);
    return max(vec3(0.0), res / max(wSum, 0.0001));
  }

  void main() {
    vec4 cur4 = texture2D(tDiffuse, vUv);
    vec3 cur = cur4.rgb;
    if (uReset > 0.5) {
      gl_FragColor = cur4;
      return;
    }

    vec2 prevUv;
    if (uHasMotion > 0.5) {
      vec2 vel = texture2D(tMotionMeta, vUv).rg;
      prevUv = vUv - vel;
    } else {
      float rawD = texture2D(tDepth, vUv).x;
      vec4 clip = vec4(vUv * 2.0 - 1.0, rawD * 2.0 - 1.0, 1.0);
      vec4 worldH = uInvViewProj * clip;
      vec3 worldP = worldH.xyz / max(abs(worldH.w), 0.0001);
      vec4 prevClip = uPrevViewProj * vec4(worldP, 1.0);
      prevUv = (prevClip.xy / max(abs(prevClip.w), 0.0001)) * 0.5 + 0.5;
    }

    if (prevUv.x < 0.002 || prevUv.x > 0.998 || prevUv.y < 0.002 || prevUv.y > 0.998) {
      gl_FragColor = cur4;
      return;
    }

    // 3x3 YCoCg varyans kırpma kutusu (hareket eden kedilerde/araçlarda hayaletlenmeyi önler!)
    vec3 m1 = vec3(0.0);
    vec3 m2 = vec3(0.0);
    vec3 mn = vec3(9999.0);
    vec3 mx = vec3(-9999.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 s = toYCoCg(texture2D(tDiffuse, clamp(vUv + vec2(float(x), float(y)) * uTexel, 0.001, 0.999)).rgb);
        m1 += s;
        m2 += s * s;
        mn = min(mn, s);
        mx = max(mx, s);
      }
    }
    vec3 mean = m1 / 9.0;
    vec3 stdv = sqrt(max(vec3(0.0), m2 / 9.0 - mean * mean));
    vec3 boxMin = max(mn, mean - stdv * 1.15);
    vec3 boxMax = min(mx, mean + stdv * 1.15);

    vec3 histYcc = clamp(toYCoCg(sampleHistoryCatmullRom(tHistory, prevUv, uTexel)), boxMin, boxMax);
    vec3 hist = toRGB(histYcc);

    float velLen = length(vUv - prevUv);
    float blend = mix(uBlendMin, uBlendMax, clamp(velLen * 32.0, 0.0, 1.0));
    gl_FragColor = vec4(mix(hist, cur, blend), cur4.a);
  }
`;

const CopyFrag = `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(tDiffuse, vUv); }
`;

export class TemporalAAPass extends Pass {
  constructor(camera, depthTexture, width, height, motionMetaTexture = null) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.motionMetaTexture = motionMetaTexture;
    this.enabled = false;
    this.needsSwap = true;
    this._firstFrame = true;
    this._prevViewProj = new THREE.Matrix4();
    this._curViewProj = new THREE.Matrix4();
    this._invViewProj = new THREE.Matrix4();
    this._lastCamPos = new THREE.Vector3();

    this.historyRT = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false
    });

    this.taaMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tHistory: { value: this.historyRT.texture },
        tDepth: { value: depthTexture },
        tMotionMeta: { value: motionMetaTexture },
        uInvViewProj: { value: new THREE.Matrix4() },
        uPrevViewProj: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1 / Math.max(width, 1), 1 / Math.max(height, 1)) },
        uBlendMin: { value: 0.18 },
        uBlendMax: { value: 0.48 },
        uReset: { value: 1.0 },
        uHasMotion: { value: motionMetaTexture ? 1.0 : 0.0 }
      },
      vertexShader: QuadVert,
      fragmentShader: TAAFrag,
      depthTest: false,
      depthWrite: false
    });

    this.copyMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: QuadVert,
      fragmentShader: CopyFrag,
      depthTest: false,
      depthWrite: false
    });

    this.taaQuad = new FullScreenQuad(this.taaMat);
    this.copyQuad = new FullScreenQuad(this.copyMat);
  }

  resetHistory() {
    this._firstFrame = true;
  }

  setSize(w, h) {
    this.historyRT.setSize(Math.max(1, w), Math.max(1, h));
    this.taaMat.uniforms.uTexel.value.set(1 / Math.max(w, 1), 1 / Math.max(h, 1));
    this._firstFrame = true;
  }

  render(renderer, writeBuffer, readBuffer) {
    this._curViewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._invViewProj.copy(this._curViewProj).invert();

    const jumped = this.camera.position.distanceTo(this._lastCamPos) > 2.2;
    const doReset = this._firstFrame || jumped;

    const u = this.taaMat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.depthTexture;
    if (this.motionMetaTexture) {
      u.tMotionMeta.value = this.motionMetaTexture;
      u.uHasMotion.value = 1.0;
    }
    u.uInvViewProj.value.copy(this._invViewProj);
    u.uPrevViewProj.value.copy(this._prevViewProj);
    u.uReset.value = doReset ? 1.0 : 0.0;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.taaQuad.render(renderer);

    // Çözümlenmiş kareyi geçmiş tamponuna kopyala
    this.copyMat.uniforms.tDiffuse.value = this.renderToScreen ? readBuffer.texture : writeBuffer.texture;
    renderer.setRenderTarget(this.historyRT);
    this.copyQuad.render(renderer);

    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);

    this._prevViewProj.copy(this._curViewProj);
    this._lastCamPos.copy(this.camera.position);
    this._firstFrame = false;
  }

  dispose() {
    this.historyRT.dispose();
    this.taaMat.dispose();
    this.copyMat.dispose();
    this.taaQuad.dispose();
    this.copyQuad.dispose();
  }
}

// ---------- Derinlik Duyarlı Bokeh DoF + Kamera Hız Bulanıklığı ----------
const LensFrag = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform sampler2D tMotionMeta;
  uniform mat4 uInvViewProj;
  uniform mat4 uPrevViewProj;
  uniform vec2 uTexel;
  uniform float uNear, uFar, uFocusDist, uDofStrength, uMotionBlurAmt, uHasMotion;
  varying vec2 vUv;

  float linearizeDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
  }

  void main() {
    vec4 center4 = texture2D(tDiffuse, vUv);
    vec3 col = center4.rgb;
    float rawD = texture2D(tDepth, vUv).x;
    float zC = rawD >= 0.9998 ? uFar : linearizeDepth(rawD);

    // 1) Derinlik duyarlı 12-tap Golden-Angle Vogel Disk Bokeh DoF (kedi tamamen jilet gibi keskin kalır!)
    if (uDofStrength > 0.01) {
      float nearBand = mix(3.4, 0.85, uDofStrength);
      float farBand = mix(62.0, 3.4, uDofStrength);
      float coc = 0.0;
      if (zC < uFocusDist - nearBand) {
        coc = clamp(((uFocusDist - nearBand) - zC) / max(uFocusDist, 2.5), 0.0, 1.0) * 0.35;
      } else if (zC > uFocusDist + farBand) {
        coc = clamp((zC - (uFocusDist + farBand)) / max(zC * 0.90, 14.0), 0.0, 1.0);
      }
      float radiusPx = coc * mix(2.4, 7.2, uDofStrength);
      if (radiusPx > 0.45) {
        vec3 acc = col;
        float wSum = 1.0;
        for (int i = 0; i < 12; i++) {
          float fi = float(i) + 0.5;
          float ang = fi * 2.3999632;
          float rad = sqrt(fi / 12.0) * radiusPx;
          vec2 suv = clamp(vUv + vec2(cos(ang), sin(ang)) * rad * uTexel, 0.002, 0.998);
          float sRaw = texture2D(tDepth, suv).x;
          float sZ = sRaw >= 0.9998 ? uFar : linearizeDepth(sRaw);
          // Ön plan siluet koruması: odaktaki kedi bulanık arka plana taşmaz!
          float fgGuard = sZ < uFocusDist - nearBand * 0.4 ? 0.35 : 1.0;
          vec3 sCol = texture2D(tDiffuse, suv).rgb;
          float bokehBoost = 1.0 + smoothstep(0.95, 1.8, dot(sCol, vec3(0.299, 0.587, 0.114))) * 0.45;
          float w = fgGuard * bokehBoost;
          acc += sCol * w;
          wSum += w;
        }
        col = acc / max(wSum, 0.0001);
      }
    }

    // 2) Kısa sınırlı motion-vector hız bulanıklığı (yalnızca hızlı dönüş/sprintte devrede!)
    if (uMotionBlurAmt > 0.01 && rawD < 0.9995) {
      vec2 vel;
      if (uHasMotion > 0.5) {
        vel = texture2D(tMotionMeta, vUv).rg * uMotionBlurAmt;
      } else {
        vec4 worldH = uInvViewProj * vec4(vUv * 2.0 - 1.0, rawD * 2.0 - 1.0, 1.0);
        vec3 worldP = worldH.xyz / max(abs(worldH.w), 0.0001);
        vec4 pClip = uPrevViewProj * vec4(worldP, 1.0);
        vec2 prevUv = (pClip.xy / max(abs(pClip.w), 0.0001)) * 0.5 + 0.5;
        vel = (vUv - prevUv) * uMotionBlurAmt;
      }
      float vLen = length(vel);
      if (vLen > 0.0008) {
        vel *= min(vLen, 0.009) / vLen;
        vec3 mbAcc = col;
        for (int s = 1; s <= 4; s++) {
          float f = float(s) / 4.0 - 0.5;
          mbAcc += texture2D(tDiffuse, clamp(vUv + vel * f, 0.002, 0.998)).rgb;
        }
        col = mbAcc * 0.2;
      }
    }

    gl_FragColor = vec4(col, center4.a);
  }
`;

export class CinematicLensPass extends Pass {
  constructor(camera, depthTexture, width, height, motionMetaTexture = null) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.motionMetaTexture = motionMetaTexture;
    this.enabled = false;
    this.needsSwap = true;
    this._curVP = new THREE.Matrix4();
    this._prevVP = new THREE.Matrix4();
    this._invVP = new THREE.Matrix4();
    this._first = true;

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: depthTexture },
        tMotionMeta: { value: motionMetaTexture },
        uInvViewProj: { value: new THREE.Matrix4() },
        uPrevViewProj: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1 / Math.max(width, 1), 1 / Math.max(height, 1)) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uFocusDist: { value: 6.5 },
        uDofStrength: { value: 0.35 },
        uMotionBlurAmt: { value: 0.30 },
        uHasMotion: { value: motionMetaTexture ? 1.0 : 0.0 }
      },
      vertexShader: QuadVert,
      fragmentShader: LensFrag,
      depthTest: false,
      depthWrite: false
    });
    this.quad = new FullScreenQuad(this.mat);
  }

  setParams(focusDist = 6.5, dofStrength = 0.35, motionBlurAmt = 0.30) {
    this.mat.uniforms.uFocusDist.value = Math.max(0.8, focusDist);
    this.mat.uniforms.uDofStrength.value = dofStrength;
    this.mat.uniforms.uMotionBlurAmt.value = motionBlurAmt;
  }

  setSize(w, h) {
    this.mat.uniforms.uTexel.value.set(1 / Math.max(w, 1), 1 / Math.max(h, 1));
  }

  render(renderer, writeBuffer, readBuffer) {
    this._curVP.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._invVP.copy(this._curVP).invert();
    if (this._first) {
      this._prevVP.copy(this._curVP);
      this._first = false;
    }

    const u = this.mat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.depthTexture;
    if (this.motionMetaTexture) {
      u.tMotionMeta.value = this.motionMetaTexture;
      u.uHasMotion.value = 1.0;
    }
    u.uInvViewProj.value.copy(this._invVP);
    u.uPrevViewProj.value.copy(this._prevVP);
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);
    this._prevVP.copy(this._curVP);
  }

  dispose() {
    this.mat.dispose();
    this.quad.dispose();
  }
}

// ---------- 256×16 (16×16×16) 3D Sinema Renk Kalibrasyon LUT Dokusu ----------
let _lutTex = null;
export function createFilmicLUTTexture() {
  if (_lutTex) return _lutTex;
  const N = 16;
  const W = N * N;
  const H = N;
  const data = new Uint8Array(W * H * 4);

  for (let b = 0; b < N; b++) {
    const bf = b / (N - 1);
    for (let g = 0; g < N; g++) {
      const gf = g / (N - 1);
      for (let r = 0; r < N; r++) {
        const rf = r / (N - 1);
        const luma = 0.2126 * rf + 0.7152 * gf + 0.0722 * bf;

        // Kodak 2383 esintili soğuk-arduvaz gölgeler + sıcak altın orta-ton + yumuşak tepe sönümü
        let cr = rf + (1 - luma) * (-0.010) + luma * 0.022;
        let cg = gf + (1 - luma) * 0.004 + luma * 0.008;
        let cb = bf + (1 - luma) * 0.024 + luma * (-0.014);

        // Yumuşak S-eğrisi kontrastı (derin gölgelerde kürk ve taş detayı korunur!)
        const sr = cr * cr * (3 - 2 * cr);
        const sg = cg * cg * (3 - 2 * cg);
        const sb = cb * cb * (3 - 2 * cb);
        const sMix = 0.16 * Math.min(1, luma * 3.5);
        cr = cr * (1 - sMix) + sr * sMix;
        cg = cg * (1 - sMix) + sg * sMix;
        cb = cb * (1 - sMix) + sb * sMix;

        // Doğal yeşil & kedi kürk tonlarını koruyan hafif doygunluk dengesi
        const nl = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
        cr = nl + (cr - nl) * 1.05;
        cg = nl + (cg - nl) * 1.04;
        cb = nl + (cb - nl) * 1.03;

        const x = b * N + r;
        const y = g;
        const idx = (y * W + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round(cr * 255)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(cg * 255)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round(cb * 255)));
        data[idx + 3] = 255;
      }
    }
  }

  _lutTex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  _lutTex.minFilter = THREE.LinearFilter;
  _lutTex.magFilter = THREE.LinearFilter;
  _lutTex.wrapS = THREE.ClampToEdgeWrapping;
  _lutTex.wrapT = THREE.ClampToEdgeWrapping;
  _lutTex.generateMipmaps = false;
  _lutTex.needsUpdate = true;
  return _lutTex;
}

// ---------- Yumuşak Göz Uyumu / Otomatik Pozlama (Auto-Exposure) ----------
export function computeAutoExposure(dt, state, { night = 0, cloud = 0.16, camPitch = 0, baseExp = 1.05 } = {}) {
  if (state.current === undefined) state.current = baseExp;
  const skyLook = Math.max(0, Math.min(1, (-camPitch - 0.05) * 1.8));
  const shadeLook = Math.max(0, Math.min(1, (camPitch - 0.18) * 1.4));
  let target = baseExp + shadeLook * 0.07 - skyLook * 0.10 * (1 - night * 0.7) + cloud * 0.04 * (1 - night * 0.6);
  target = Math.max(0.92, Math.min(1.18, target));
  const alpha = 1 - Math.exp(-Math.max(dt, 0.001) * 2.4);
  state.current += (target - state.current) * alpha;
  return state.current;
}
