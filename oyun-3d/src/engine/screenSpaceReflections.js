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
  uniform mat4 uCamWorldMat;
  uniform vec2 uTexel;
  uniform float uNear, uFar, uTanHalfFov, uAspect, uWetness, uNight, uStrength;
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
    float zR = linearizeDepth(texture2D(tDepth, vUv + vec2(uTexel.x, 0.0)).x);
    float zL = linearizeDepth(texture2D(tDepth, vUv - vec2(uTexel.x, 0.0)).x);
    float zU = linearizeDepth(texture2D(tDepth, vUv + vec2(0.0, uTexel.y)).x);
    float zD = linearizeDepth(texture2D(tDepth, vUv - vec2(0.0, uTexel.y)).x);

    vec3 dX = abs(zR - zC) < abs(zC - zL)
      ? viewPosFromUv(vUv + vec2(uTexel.x, 0.0), zR) - pC
      : pC - viewPosFromUv(vUv - vec2(uTexel.x, 0.0), zL);
    vec3 dY = abs(zU - zC) < abs(zC - zD)
      ? viewPosFromUv(vUv + vec2(0.0, uTexel.y), zU) - pC
      : pC - viewPosFromUv(vUv - vec2(0.0, uTexel.y), zD);
    vec3 N = normalize(cross(dX, dY));
    if (length(N) < 0.01) { gl_FragColor = vec4(0.0); return; }

    vec3 worldN = normalize(mat3(uCamWorldMat) * N);
    vec3 V = normalize(-pC);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(max(1.0 - ndotv, 0.0001), 3.6);

    // Aday yüzey maskesi: ıslak yatay taş/asfalt + eğik açılı cam/kaporta yüzeyler
    float flatMask = smoothstep(0.84, 0.96, worldN.y) * (0.14 + uWetness * 0.86);
    float vertGlass = (1.0 - smoothstep(0.28, 0.55, abs(worldN.y))) * smoothstep(0.32, 0.78, fresnel) * (0.28 + uWetness * 0.35 + uNight * 0.25);
    float surfMask = max(flatMask * fresnel, vertGlass * 0.55);
    if (surfMask < 0.04) { gl_FragColor = vec4(0.0); return; }

    vec3 R = normalize(reflect(-V, N));
    if (R.z > 0.2) { gl_FragColor = vec4(0.0); return; }

    float stepLen = clamp(zC * 0.065, 0.35, 1.65);
    float jitter = ign(gl_FragCoord.xy) * stepLen;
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
  constructor(camera, depthTexture, width, height) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.enabled = false;
    this.strength = 0.65;
    this.needsSwap = true;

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

    this.ssrMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: depthTexture },
        uCamWorldMat: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1 / sw, 1 / sh) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) },
        uAspect: { value: camera.aspect },
        uWetness: { value: 0.0 },
        uNight: { value: 0.0 },
        uStrength: { value: this.strength }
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
    this.compQuad = new FullScreenQuad(this.compMat);
  }

  setState(wetness = 0, night = 0) {
    this.ssrMat.uniforms.uWetness.value = wetness;
    this.ssrMat.uniforms.uNight.value = night;
  }

  setSize(w, h) {
    const sw = Math.max(160, Math.floor(w * 0.5));
    const sh = Math.max(90, Math.floor(h * 0.5));
    this.ssrRT.setSize(sw, sh);
    this.ssrMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
    this.compMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.ssrMat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.depthTexture;
    u.uCamWorldMat.value.copy(this.camera.matrixWorld);
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    u.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    u.uAspect.value = this.camera.aspect;
    u.uStrength.value = this.strength;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.ssrRT);
    this.ssrQuad.render(renderer);

    this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.compQuad.render(renderer);

    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.ssrRT.dispose();
    this.ssrMat.dispose();
    this.compMat.dispose();
    this.ssrQuad.dispose();
    this.compQuad.dispose();
  }
}
