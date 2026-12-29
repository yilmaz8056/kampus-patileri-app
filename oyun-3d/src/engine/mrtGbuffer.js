// WebGL2 Çoklu Render Hedefi (MRT) G-Buffer: World Normal + Fiziksel Roughness + Kamera Motion Vector + Lineer Derinlik
import * as THREE from '../../vendor/three/build/three.module.min.js';

const GBufVertex = `
  #include <common>
  #include <skinning_pars_vertex>
  uniform mat4 uPrevViewProj;
  uniform mat4 uCurViewProj;
  out vec3 vWorldPos;
  out vec3 vWorldNormal;
  out vec4 vCurClip;
  out vec4 vPrevClip;

  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>

    vec4 localPos = vec4(transformed, 1.0);
    vec3 localNorm = objectNormal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNorm = mat3(instanceMatrix) * localNorm;
    #endif

    vec4 wp = modelMatrix * localPos;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNorm);
    vCurClip = uCurViewProj * wp;
    vPrevClip = uPrevViewProj * wp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GBufFragment = `
  layout(location = 0) out vec4 outNormRough;
  layout(location = 1) out vec4 outMotionMeta;

  uniform float uWetness;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uCamPos;

  in vec3 vWorldPos;
  in vec3 vWorldNormal;
  in vec4 vCurClip;
  in vec4 vPrevClip;

  float hash12m(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vNoiseM(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12m(i), hash12m(i + vec2(1.0, 0.0)), f.x),
      mix(hash12m(i + vec2(0.0, 1.0)), hash12m(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    // Fiziksel pürüzlülük & ıslak yansıma maskesi tahmini (yüzey eğimi + su birikintisi + nem)
    float isFlat = smoothstep(0.84, 0.96, N.y);
    float isVert = 1.0 - smoothstep(0.28, 0.55, abs(N.y));
    vec2 warp = vec2(vNoiseM(vWorldPos.xz * 0.13 + vec2(1.7, 9.2)), vNoiseM(vWorldPos.xz * 0.13 + vec2(8.3, 2.8))) - 0.5;
    float puddleN = smoothstep(0.42, 0.68, vNoiseM(vWorldPos.xz * 0.18 + warp * 1.2)) * uWetness * isFlat * (1.0 - smoothstep(0.15, 0.65, vWorldPos.y));

    float rough = 0.84;
    float reflMask = 0.0;
    if (isFlat > 0.5) {
      rough = mix(0.76, 0.28, uWetness);
      rough = mix(rough, 0.05, puddleN);
      reflMask = clamp(0.12 + uWetness * 0.55 + puddleN * 0.85, 0.0, 1.0);
    } else if (isVert > 0.5) {
      // Dikey cephelerde yalnızca nemli/cam kuşaklara hafif parlaklık ver
      float winBand = smoothstep(0.25, 0.45, fract(vWorldPos.y / 3.4));
      rough = mix(0.86, mix(0.32, 0.14, uWetness), winBand * (0.4 + 0.6 * uWetness));
      reflMask = winBand * (0.18 + 0.35 * uWetness);
    } else {
      rough = mix(0.78, 0.42, uWetness);
      reflMask = 0.08 * uWetness;
    }

    vec2 curUv = (vCurClip.xy / max(abs(vCurClip.w), 0.0001)) * 0.5 + 0.5;
    vec2 prevUv = (vPrevClip.xy / max(abs(vPrevClip.w), 0.0001)) * 0.5 + 0.5;
    vec2 vel = curUv - prevUv;
    float linZ = clamp(length(uCamPos - vWorldPos) / 180.0, 0.0, 1.0);

    outNormRough = vec4(N * 0.5 + 0.5, clamp(rough, 0.04, 0.98));
    outMotionMeta = vec4(vel, linZ, reflMask);
  }
`;

export class MRTGbuffer {
  constructor(width, height) {
    this.width = Math.max(160, Math.floor(width));
    this.height = Math.max(90, Math.floor(height));
    this._curVP = new THREE.Matrix4();
    this._prevVP = new THREE.Matrix4();
    this._firstFrame = true;

    const depthTex = new THREE.DepthTexture(this.width, this.height, THREE.UnsignedIntType);
    depthTex.format = THREE.DepthFormat;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.rt = new THREE.WebGLRenderTarget(this.width, this.height, {
      count: 2,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depthTex
    });

    this.gbufMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        uPrevViewProj: { value: new THREE.Matrix4() },
        uCurViewProj: { value: new THREE.Matrix4() },
        uWetness: { value: 0.0 },
        uNear: { value: 0.15 },
        uFar: { value: 950.0 },
        uCamPos: { value: new THREE.Vector3() }
      },
      vertexShader: GBufVertex,
      fragmentShader: GBufFragment,
      side: THREE.DoubleSide
    });
  }

  get depthTexture() { return this.rt.depthTexture; }
  get normalRoughTexture() { return this.rt.textures[0]; }
  get motionMetaTexture() { return this.rt.textures[1]; }

  setSize(w, h) {
    this.width = Math.max(160, Math.floor(w));
    this.height = Math.max(90, Math.floor(h));
    this.rt.setSize(this.width, this.height);
    this._firstFrame = true;
  }

  render(renderer, scene, camera, wetness = 0) {
    this._curVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this._firstFrame) {
      this._prevVP.copy(this._curVP);
      this._firstFrame = false;
    }

    const u = this.gbufMat.uniforms;
    u.uCurViewProj.value.copy(this._curVP);
    u.uPrevViewProj.value.copy(this._prevVP);
    u.uWetness.value = wetness;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uCamPos.value.copy(camera.position);

    const hidden = [];
    scene.traverse((obj) => {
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
    const prevOverride = scene.overrideMaterial;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    renderer.shadowMap.autoUpdate = false;
    scene.overrideMaterial = this.gbufMat;
    renderer.setRenderTarget(this.rt);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    scene.overrideMaterial = prevOverride;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.setRenderTarget(prevTarget);

    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
    this._prevVP.copy(this._curVP);
  }

  dispose() {
    this.rt.dispose();
    this.gbufMat.dispose();
  }
}
