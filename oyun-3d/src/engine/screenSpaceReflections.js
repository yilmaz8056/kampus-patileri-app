// Pillar 4: Tam Sahne Ekran-Uzayı Yansımaları (SSR — aoPass.depthTexture üzerinden sıfır ek sahne geçişi!)
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { Pass, FullScreenQuad } from '../../vendor/three/addons/postprocessing/Pass.js';

const SSRVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SSRFrag = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform sampler2D tNormalRough;
  uniform mat4 uViewMat;
  uniform mat4 uCamWorldMat;
  uniform vec2 uTexel;
  uniform float uNear, uFar, uTanHalfFov, uAspect, uWetness, uNight, uStrength, uFrameSeed;
  varying vec2 vUv;

  float linearizeDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
  }

  vec3 viewPosFromUv(vec2 uv, float zLin) {
    vec2 ndc = uv * 2.0 - 1.0;
    return vec3(ndc.x * uAspect * uTanHalfFov * zLin, ndc.y * uTanHalfFov * zLin, -zLin);
  }

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    float rawD = texture2D(tDepth, vUv).x;
    if (rawD >= 0.9998) {
      gl_FragColor = vec4(0.0);
      return;
    }
    float zC = linearizeDepth(rawD);
    if (zC > 92.0 || zC < 0.35) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec3 pC = viewPosFromUv(vUv, zC);
    // Gerçek MRT normal + roughness (mat yüzeylerde sıfır gereksiz ışın!)
    vec4 nr = texture2D(tNormalRough, vUv);
    vec3 worldN = normalize(nr.xyz * 2.0 - 1.0);
    float surfRough = nr.w;
    if (surfRough > 0.62) { gl_FragColor = vec4(0.0); return; }
    vec3 N = normalize(mat3(uViewMat) * worldN);
    if (length(N) < 0.01) { gl_FragColor = vec4(0.0); return; }

    vec3 V = normalize(-pC);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(max(1.0 - ndotv, 0.0001), 3.6);
    float gloss = 1.0 - smoothstep(0.06, 0.58, surfRough);

    float flatMask = smoothstep(0.84, 0.96, worldN.y) * (0.14 + uWetness * 0.86);
    float vertGlass = (1.0 - smoothstep(0.28, 0.55, abs(worldN.y))) * smoothstep(0.28, 0.78, fresnel) * (0.30 + uWetness * 0.35 + uNight * 0.25);
    float surfMask = max(flatMask * fresnel, vertGlass * 0.58) * (0.35 + 0.65 * gloss);
    if (surfMask < 0.04) { gl_FragColor = vec4(0.0); return; }

    vec3 R = normalize(reflect(-V, N));
    if (R.z > 0.2) { gl_FragColor = vec4(0.0); return; }

    float stepLen = clamp(zC * 0.065, 0.35, 1.65);
    float jitter = ign(gl_FragCoord.xy + vec2(uFrameSeed * 19.3, uFrameSeed * 7.7)) * stepLen;
    vec3 rayP = pC + N * 0.04 + R * (0.18 + jitter);
    vec2 hitUv = vec2(-1.0);
    float hitOk = 0.0;
    float travel = 0.0;

    for (int i = 0; i < 16; i++) {
      if (rayP.z >= -uNear) break;
      vec2 pUv = vec2(
        rayP.x / (-rayP.z * uAspect * uTanHalfFov),
        rayP.y / (-rayP.z * uTanHalfFov)
      ) * 0.5 + 0.5;
      if (pUv.x < 0.004 || pUv.x > 0.996 || pUv.y < 0.004 || pUv.y > 0.996) break;
      float sRaw = texture2D(tDepth, pUv).x;
      if (sRaw < 0.9997) {
        float zS = linearizeDepth(sRaw);
        float dz = (-rayP.z) - zS;
        if (dz > 0.025 && dz < max(0.68, stepLen * 1.15)) {
          // 3 adımlı ikili (binary) kesişim inceltme
          vec3 lo = rayP - R * stepLen;
          vec3 hi = rayP;
          for (int b = 0; b < 3; b++) {
            vec3 mid = (lo + hi) * 0.5;
            vec2 mUv = vec2(mid.x / (-mid.z * uAspect * uTanHalfFov), mid.y / (-mid.z * uTanHalfFov)) * 0.5 + 0.5;
            float mZ = linearizeDepth(texture2D(tDepth, clamp(mUv, 0.002, 0.998)).x);
            if ((-mid.z) - mZ > 0.0) hi = mid; else lo = mid;
          }
          vec3 fp = (lo + hi) * 0.5;
          hitUv = vec2(fp.x / (-fp.z * uAspect * uTanHalfFov), fp.y / (-fp.z * uTanHalfFov)) * 0.5 + 0.5;
          hitOk = 1.0;
          travel = float(i) / 16.0;
          break;
        }
      }
      rayP += R * stepLen;
      stepLen *= 1.08;
    }

    if (hitOk < 0.5) { gl_FragColor = vec4(0.0); return; }

    vec2 eFade2 = smoothstep(0.0, 0.08, hitUv) * (1.0 - smoothstep(0.92, 1.0, hitUv));
    float edgeFade = eFade2.x * eFade2.y;
    float rayFade = 1.0 - smoothstep(0.45, 1.0, travel);
    float distFade = 1.0 - smoothstep(32.0, 92.0, zC);
    float alpha = clamp(surfMask * edgeFade * rayFade * distFade * uStrength, 0.0, 0.42);
    vec3 rCol = min(texture2D(tDiffuse, clamp(hitUv, 0.002, 0.998)).rgb, vec3(2.8));
    gl_FragColor = vec4(rCol, alpha);
  }
`;

const SSRTemporalFrag = `
  uniform sampler2D tCur;
  uniform sampler2D tHist;
  uniform sampler2D tMotionMeta;
  uniform vec2 uTexel;
  uniform float uReset, uHasMotion;
  varying vec2 vUv;

  void main() {
    vec4 cur = texture2D(tCur, vUv);
    if (uReset > 0.5 || uHasMotion < 0.5) {
      gl_FragColor = cur;
      return;
    }
    vec2 vel = texture2D(tMotionMeta, vUv).rg;
    vec2 prevUv = vUv - vel;
    if (prevUv.x < 0.002 || prevUv.x > 0.998 || prevUv.y < 0.002 || prevUv.y > 0.998) {
      gl_FragColor = cur;
      return;
    }
    // 3x3 komşuluk kırpması (hayaletlenme/ghosting yok!)
    vec4 mn = cur;
    vec4 mx = cur;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        if (x == 0 && y == 0) continue;
        vec4 s = texture2D(tCur, clamp(vUv + vec2(float(x), float(y)) * uTexel, 0.002, 0.998));
        mn = min(mn, s);
        mx = max(mx, s);
      }
    }
    vec4 hist = clamp(texture2D(tHist, prevUv), mn, mx);
    float blend = clamp(0.24 + length(vel) * 20.0, 0.24, 0.58);
    gl_FragColor = mix(hist, cur, blend);
  }
`;

const SSRCompFrag = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tSSR;
  uniform vec2 uTexel;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    vec4 sC = texture2D(tSSR, vUv);
    vec4 s1 = texture2D(tSSR, clamp(vUv + vec2(uTexel.x, 0.0), 0.002, 0.998));
    vec4 s2 = texture2D(tSSR, clamp(vUv - vec2(uTexel.x, 0.0), 0.002, 0.998));
    vec4 s3 = texture2D(tSSR, clamp(vUv + vec2(0.0, uTexel.y), 0.002, 0.998));
    vec4 s4 = texture2D(tSSR, clamp(vUv - vec2(0.0, uTexel.y), 0.002, 0.998));
    vec4 ssr = (sC * 2.0 + s1 + s2 + s3 + s4) / 6.0;
    vec3 col = mix(base.rgb, ssr.rgb, clamp(ssr.a, 0.0, 0.42));
    gl_FragColor = vec4(col, base.a);
  }
`;

export class ScreenSpaceReflectionPass extends Pass {
  constructor(camera, depthTexture, width, height, normalRoughTexture = null, motionMetaTexture = null) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.normalRoughTexture = normalRoughTexture;
    this.motionMetaTexture = motionMetaTexture;
    this.enabled = false;
    this.strength = 0.65;
    this.needsSwap = true;
    this._frameSeed = 0;
    this._first = true;

    const sw = Math.max(160, Math.floor(width * 0.5));
    const sh = Math.max(90, Math.floor(height * 0.5));
    this.ssrRT = new THREE.WebGLRenderTarget(sw, sh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false
    });
    this.ssrHistRT = this.ssrRT.clone();
    this.ssrTmpRT = this.ssrRT.clone();

    this.ssrMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: depthTexture },
        tNormalRough: { value: normalRoughTexture },
        uViewMat: { value: new THREE.Matrix4() },
        uCamWorldMat: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1 / sw, 1 / sh) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) },
        uAspect: { value: camera.aspect },
        uWetness: { value: 0.0 },
        uNight: { value: 0.0 },
        uStrength: { value: this.strength },
        uFrameSeed: { value: 0.0 }
      },
      vertexShader: SSRVert,
      fragmentShader: SSRFrag,
      depthTest: false,
      depthWrite: false
    });

    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tSSR: { value: this.ssrRT.texture },
        uTexel: { value: new THREE.Vector2(1 / sw, 1 / sh) }
      },
      vertexShader: SSRVert,
      fragmentShader: SSRCompFrag,
      depthTest: false,
      depthWrite: false
    });

    this.ssrQuad = new FullScreenQuad(this.ssrMat);
    this.tempMat = new THREE.ShaderMaterial({
      uniforms: {
        tCur: { value: this.ssrRT.texture },
        tHist: { value: this.ssrHistRT.texture },
        tMotionMeta: { value: motionMetaTexture },
        uTexel: { value: new THREE.Vector2(1 / sw, 1 / sh) },
        uReset: { value: 1.0 },
        uHasMotion: { value: motionMetaTexture ? 1.0 : 0.0 }
      },
      vertexShader: SSRVert,
      fragmentShader: SSRTemporalFrag,
      depthTest: false,
      depthWrite: false
    });
    this.copyMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: SSRVert,
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }',
      depthTest: false,
      depthWrite: false
    });
    this.tempQuad = new FullScreenQuad(this.tempMat);
    this.copyQuad = new FullScreenQuad(this.copyMat);
    this.compQuad = new FullScreenQuad(this.compMat);
  }

  resetHistory() {
    this._first = true;
  }

  setState(wetness = 0, night = 0) {
    this.ssrMat.uniforms.uWetness.value = wetness;
    this.ssrMat.uniforms.uNight.value = night;
  }

  setSize(w, h) {
    const sw = Math.max(160, Math.floor(w * 0.5));
    const sh = Math.max(90, Math.floor(h * 0.5));
    this.ssrRT.setSize(sw, sh);
    this.ssrHistRT.setSize(sw, sh);
    this.ssrTmpRT.setSize(sw, sh);
    this._first = true;
    this.ssrMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
    this.tempMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
    this.compMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.ssrMat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.depthTexture;
    if (this.normalRoughTexture) u.tNormalRough.value = this.normalRoughTexture;
    u.uViewMat.value.copy(this.camera.matrixWorldInverse);
    u.uCamWorldMat.value.copy(this.camera.matrixWorld);
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    u.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    u.uAspect.value = this.camera.aspect;
    u.uStrength.value = this.strength;
    u.uFrameSeed.value = (this._frameSeed++) % 64;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.ssrRT);
    this.ssrQuad.render(renderer);

    // Motion-vector tabanlı Temporal SSR denoiser (SVGF-lite)
    this.tempMat.uniforms.tCur.value = this.ssrRT.texture;
    this.tempMat.uniforms.tHist.value = this.ssrHistRT.texture;
    if (this.motionMetaTexture) {
      this.tempMat.uniforms.tMotionMeta.value = this.motionMetaTexture;
      this.tempMat.uniforms.uHasMotion.value = 1.0;
    }
    this.tempMat.uniforms.uReset.value = this._first ? 1.0 : 0.0;
    renderer.setRenderTarget(this.ssrTmpRT);
    this.tempQuad.render(renderer);

    this.copyMat.uniforms.tDiffuse.value = this.ssrTmpRT.texture;
    renderer.setRenderTarget(this.ssrHistRT);
    this.copyQuad.render(renderer);
    this._first = false;

    this.compMat.uniforms.tSSR.value = this.ssrTmpRT.texture;
    this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.compQuad.render(renderer);

    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.ssrRT.dispose();
    this.ssrHistRT.dispose();
    this.ssrTmpRT.dispose();
    this.ssrMat.dispose();
    this.tempMat.dispose();
    this.copyMat.dispose();
    this.compMat.dispose();
    this.ssrQuad.dispose();
    this.tempQuad.dispose();
    this.copyQuad.dispose();
    this.compQuad.dispose();
  }
}
