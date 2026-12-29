// WebGL2 Derinlik-Tamponlu HBAO + Bilateral Denoise + Atmosferik Hava Perspektifi (CSP-uyumlu relative import!)
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { Pass, FullScreenQuad } from '../../vendor/three/addons/postprocessing/Pass.js';

const AOVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HBAOFragment = `
  uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform vec3 uSunViewDir;
  uniform float uNear, uFar, uTanHalfFov, uAspect, uStrength, uContactStrength;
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
      gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0);
      return;
    }
    float zC = linearizeDepth(rawD);
    float zNorm = clamp(zC / 180.0, 0.0, 1.0);
    if (zC > 68.0) {
      gl_FragColor = vec4(1.0, zNorm, 0.0, 1.0);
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
    if (length(N) < 0.01) N = vec3(0.0, 0.0, 1.0);

    float worldR = 0.85;
    float screenR = clamp((worldR / max(zC * uTanHalfFov * 2.0, 0.05)), 0.003, 0.042);
    float rot = ign(gl_FragCoord.xy) * 6.2831853;
    float occ = 0.0;

    for (int i = 0; i < 8; i++) {
      float fi = float(i) + 0.5;
      float ang = rot + fi * 2.3999632; // altın açı spiral dağılımı
      float rad = screenR * sqrt(fi / 8.0);
      vec2 suv = clamp(vUv + vec2(cos(ang), sin(ang) * uAspect) * rad, 0.002, 0.998);
      float sRaw = texture2D(tDepth, suv).x;
      if (sRaw >= 0.9998) continue;
      float zS = linearizeDepth(sRaw);
      vec3 diff = viewPosFromUv(suv, zS) - pC;
      float dist = length(diff);
      if (dist < 0.02) continue;
      float ndl = max(0.0, dot(N, diff / dist) - 0.14);
      float atten = 1.0 - smoothstep(0.0, worldR * 1.45, dist);
      occ += ndl * atten;
    }

    float fade = 1.0 - smoothstep(14.0, 68.0, zC);
    float ao = clamp(1.0 - (occ / 8.0) * 2.4 * uStrength * fade, 0.46, 1.0);

    // Kısa menzilli ekran-uzayı güneş temas gölgesi (patiler, bordürler, merdivenler & pilastırlar)
    if (uContactStrength > 0.01 && zC < 26.0) {
      float cOcc = 0.0;
      vec3 sStepDir = normalize(uSunViewDir + vec3(0.0, 0.0001, 0.0));
      float cFade = 1.0 - smoothstep(11.0, 26.0, zC);
      for (int s = 1; s <= 4; s++) {
        vec3 pS = pC + sStepDir * (float(s) * 0.095);
        if (pS.z >= -uNear) break;
        vec2 cUv = vec2(
          pS.x / (-pS.z * uAspect * uTanHalfFov),
          pS.y / (-pS.z * uTanHalfFov)
        ) * 0.5 + 0.5;
        if (cUv.x < 0.002 || cUv.x > 0.998 || cUv.y < 0.002 || cUv.y > 0.998) break;
        float dSamp = texture2D(tDepth, cUv).x;
        if (dSamp >= 0.9998) continue;
        float zSamp = linearizeDepth(dSamp);
        float dz = (-pS.z) - zSamp;
        if (dz > 0.018 && dz < 0.28) {
          cOcc = max(cOcc, (1.0 - smoothstep(0.04, 0.28, dz)) * (1.0 - float(s - 1) * 0.18));
        }
      }
      ao *= clamp(1.0 - cOcc * uContactStrength * cFade, 0.62, 1.0);
    }

    gl_FragColor = vec4(ao, zNorm, 0.0, 1.0);
  }
`;

const BilateralBlurFragment = `
  uniform sampler2D tAO;
  uniform vec2 uTexel;
  uniform vec2 uDir;
  varying vec2 vUv;

  void main() {
    vec2 center = texture2D(tAO, vUv).rg;
    float cAO = center.r;
    float cZ = center.g;
    if (cZ >= 0.995) {
      gl_FragColor = vec4(1.0, cZ, 0.0, 1.0);
      return;
    }
    float acc = 0.0;
    float wSum = 0.0;
    vec2 stepUv = uTexel * uDir;

    for (int i = -4; i <= 4; i++) {
      float fi = float(i);
      vec2 suv = clamp(vUv + stepUv * fi, 0.002, 0.998);
      vec2 s = texture2D(tAO, suv).rg;
      float wSp = exp(-(fi * fi) * 0.14);
      float wZ = exp(-abs(s.g - cZ) * 52.0);
      float w = wSp * wZ;
      acc += s.r * w;
      wSum += w;
    }
    gl_FragColor = vec4(acc / max(wSum, 0.0001), cZ, 0.0, 1.0);
  }
`;

const CompositeFragment = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tAO;
  uniform vec3 uFogCol;
  uniform vec3 uCamWorldPos;
  uniform mat4 uCamWorldMat;
  uniform float uIntensity, uAerialAmt, uTanHalfFov, uAspect, uHeightFogDens;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    vec2 aoData = texture2D(tAO, vUv).rg;
    float ao = clamp(aoData.r, 0.46, 1.0);
    float zNorm = aoData.g;
    vec3 col = base.rgb * mix(1.0, ao, uIntensity);

    // Hafif fiziksel Boğaz hava perspektifi + yükseklik tabanlı vadi sisi (kuleler net, su yüzeyi buğulu!)
    if (zNorm < 0.995 && (uAerialAmt > 0.002 || uHeightFogDens > 0.0005)) {
      float distM = zNorm * 180.0;
      float aerial = smoothstep(38.0, 175.0, distM) * uAerialAmt;
      vec2 ndc = vUv * 2.0 - 1.0;
      vec3 viewPos = vec3(ndc.x * uAspect * uTanHalfFov * distM, ndc.y * uTanHalfFov * distM, -distM);
      float worldY = (uCamWorldMat * vec4(viewPos, 1.0)).y;
      float hBand = exp(-max(worldY + 12.0, 0.0) * 0.11);
      float heightFog = (1.0 - exp(-distM * uHeightFogDens * hBand)) * 0.34;
      col = mix(col, uFogCol, clamp(aerial + heightFog, 0.0, 0.48));
    }
    gl_FragColor = vec4(col, base.a);
  }
`;

export class PhotorealAOPass extends Pass {
  constructor(scene, camera, width, height) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    this.aoEnabled = true;
    this.intensity = 0.82;
    this.aerialAmt = 0.14;
    this.heightFogDens = 0.008;
    this.needsSwap = true;

    const dw = Math.max(160, Math.floor(width * 0.5));
    const dh = Math.max(90, Math.floor(height * 0.5));

    const depthTex = new THREE.DepthTexture(dw, dh, THREE.UnsignedIntType);
    depthTex.format = THREE.DepthFormat;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.depthRT = new THREE.WebGLRenderTarget(dw, dh, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depthTex
    });

    this.aoRT = new THREE.WebGLRenderTarget(dw, dh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false
    });
    this.blurHRT = this.aoRT.clone();
    this.blurRT = this.aoRT.clone();
    this._tmpSunV = new THREE.Vector3(0, 0.6, 0.8);

    this.depthOnlyMat = new THREE.MeshBasicMaterial({ colorWrite: false });

    this.aoMat = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: depthTex },
        uTexel: { value: new THREE.Vector2(1 / dw, 1 / dh) },
        uSunViewDir: { value: new THREE.Vector3(0, 0.6, 0.8) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) },
        uAspect: { value: camera.aspect },
        uStrength: { value: 1.0 },
        uContactStrength: { value: 0.28 }
      },
      vertexShader: AOVertex,
      fragmentShader: HBAOFragment,
      depthTest: false,
      depthWrite: false
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tAO: { value: this.aoRT.texture },
        uTexel: { value: new THREE.Vector2(1 / dw, 1 / dh) },
        uDir: { value: new THREE.Vector2(1, 0) }
      },
      vertexShader: AOVertex,
      fragmentShader: BilateralBlurFragment,
      depthTest: false,
      depthWrite: false
    });

    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tAO: { value: this.blurRT.texture },
        uFogCol: { value: new THREE.Color('#cc9b78') },
        uCamWorldPos: { value: new THREE.Vector3() },
        uCamWorldMat: { value: new THREE.Matrix4() },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) },
        uAspect: { value: camera.aspect },
        uIntensity: { value: this.intensity },
        uAerialAmt: { value: this.aerialAmt },
        uHeightFogDens: { value: this.heightFogDens }
      },
      vertexShader: AOVertex,
      fragmentShader: CompositeFragment,
      depthTest: false,
      depthWrite: false
    });

    this.aoQuad = new FullScreenQuad(this.aoMat);
    this.blurQuad = new FullScreenQuad(this.blurMat);
    this.compQuad = new FullScreenQuad(this.compMat);
  }

  get depthTexture() {
    return this.depthRT.depthTexture;
  }

  setFog(color, aerialAmt = 0.14, heightFogDens = 0.008) {
    if (color) this.compMat.uniforms.uFogCol.value.copy(color);
    this.compMat.uniforms.uAerialAmt.value = aerialAmt;
    this.compMat.uniforms.uHeightFogDens.value = heightFogDens;
  }

  setSunDir(camera, worldSunDir, contactStrength = 0.28) {
    if (worldSunDir && camera) {
      this._tmpSunV.copy(worldSunDir).transformDirection(camera.matrixWorldInverse).normalize();
      this.aoMat.uniforms.uSunViewDir.value.copy(this._tmpSunV);
      this.aoMat.uniforms.uContactStrength.value = THREE.MathUtils.clamp(contactStrength, 0, 0.36);
    } else {
      this.aoMat.uniforms.uContactStrength.value = 0;
    }
  }

  setSize(w, h) {
    const dw = Math.max(160, Math.floor(w * 0.5));
    const dh = Math.max(90, Math.floor(h * 0.5));
    this.depthRT.setSize(dw, dh);
    this.aoRT.setSize(dw, dh);
    this.blurHRT.setSize(dw, dh);
    this.blurRT.setSize(dw, dh);
    this.aoMat.uniforms.uTexel.value.set(1 / dw, 1 / dh);
    this.blurMat.uniforms.uTexel.value.set(1 / dw, 1 / dh);
  }

  render(renderer, writeBuffer, readBuffer) {
    const hidden = [];
    this.scene.traverse((obj) => {
      if (!obj.visible) return;
      const mat = obj.material;
      const skip = obj.userData.aoSkip || obj.isPoints || obj.isLine || obj.isSprite
        || (mat && !Array.isArray(mat) && (mat.transparent || mat.alphaTest > 0 || mat.depthWrite === false));
      if (skip) {
        hidden.push(obj);
        obj.visible = false;
      }
    });

    const prevTarget = renderer.getRenderTarget();
    const prevOverride = this.scene.overrideMaterial;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    renderer.shadowMap.autoUpdate = false;
    this.scene.overrideMaterial = this.depthOnlyMat;
    renderer.setRenderTarget(this.depthRT);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = prevOverride;
    renderer.shadowMap.autoUpdate = prevShadowAuto;

    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    this.aoMat.uniforms.uNear.value = this.camera.near;
    this.aoMat.uniforms.uFar.value = this.camera.far;
    this.aoMat.uniforms.uTanHalfFov.value = tanHalf;
    this.aoMat.uniforms.uAspect.value = this.camera.aspect;
    this.compMat.uniforms.uTanHalfFov.value = tanHalf;
    this.compMat.uniforms.uAspect.value = this.camera.aspect;
    this.compMat.uniforms.uCamWorldPos.value.copy(this.camera.position);
    this.compMat.uniforms.uCamWorldMat.value.copy(this.camera.matrixWorld);
    this.compMat.uniforms.uIntensity.value = this.aoEnabled ? this.intensity : 0.0;

    if (this.aoEnabled) {
      renderer.setRenderTarget(this.aoRT);
      this.aoQuad.render(renderer);

      // 2 geçişli ayrılabilir H + V derinlik duyarlı bilateral denoise
      this.blurMat.uniforms.tAO.value = this.aoRT.texture;
      this.blurMat.uniforms.uDir.value.set(1, 0);
      renderer.setRenderTarget(this.blurHRT);
      this.blurQuad.render(renderer);

      this.blurMat.uniforms.tAO.value = this.blurHRT.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1);
      renderer.setRenderTarget(this.blurRT);
      this.blurQuad.render(renderer);
    }

    this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.compQuad.render(renderer);

    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.depthRT.dispose();
    this.aoRT.dispose();
    this.blurHRT.dispose();
    this.blurRT.dispose();
    this.depthOnlyMat.dispose();
    this.aoMat.dispose();
    this.blurMat.dispose();
    this.compMat.dispose();
    this.aoQuad.dispose();
    this.blurQuad.dispose();
    this.compQuad.dispose();
  }
}
