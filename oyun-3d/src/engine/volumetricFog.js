// Faz 4: Yarım-Çözünürlüklü 10-Adımlı Hacimsel Sis + Henyey-Greenstein Mie Güneş Saçılımı + Yakın Sokak Feneri Halesi
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { Pass, FullScreenQuad } from '../../vendor/three/addons/postprocessing/Pass.js';

const VolVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VolFrag = `
  uniform sampler2D tDepth;
  uniform mat4 uInvViewProj;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uFogCol;
  uniform float uDensity;
  uniform float uScatter;
  uniform float uNight;
  uniform float uRain;
  uniform float uTime;
  uniform float uFrameSeed;
  uniform vec3 uLampPos[4];
  uniform float uLampInt[4];
  varying vec2 vUv;

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float mistNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i);
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / max(4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.02), 1.5), 0.001);
  }

  void main() {
    float rawD = texture2D(tDepth, vUv).x;
    vec4 clipEnd = vec4(vUv * 2.0 - 1.0, rawD * 2.0 - 1.0, 1.0);
    vec4 worldEndH = uInvViewProj * clipEnd;
    vec3 worldEnd = worldEndH.xyz / max(abs(worldEndH.w), 0.0001);
    vec3 rayVec = worldEnd - uCamPos;
    float rayLen = length(rayVec);
    vec3 rayDir = rayVec / max(rayLen, 0.0001);
    float maxDist = min(rawD >= 0.9998 ? 72.0 : rayLen, 72.0);
    if (maxDist < 0.8) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float jitter = ign(gl_FragCoord.xy + vec2(uFrameSeed * 17.3, uFrameSeed * 9.7));
    const int STEPS = 10;
    float stepLen = maxDist / float(STEPS);
    float cosSun = dot(rayDir, normalize(uSunDir));
    float mie = hgPhase(cosSun, 0.62) * (1.0 - uNight * 0.72) * (1.0 - uRain * 0.45);
    vec3 lampCol = vec3(1.0, 0.76, 0.46);

    vec3 inScatter = vec3(0.0);
    float trans = 1.0;

    for (int i = 0; i < STEPS; i++) {
      float t = (float(i) + jitter) * stepLen;
      vec3 p = uCamPos + rayDir * t;

      // Yükseklik bazlı Boğaziçi nem/vadi sisi + ön plan 0..6m tamamen berrak!
      float hFactor = exp(-max(p.y + 1.5, 0.0) * 0.14);
      float drift = 0.72 + 0.52 * mistNoise(p * 0.08 + vec3(uTime * 0.05, 0.0, uTime * 0.03));
      float d = uDensity * hFactor * drift * smoothstep(6.0, 24.0, t);

      vec3 stepLight = uFogCol * 0.28 + uSunCol * mie * uScatter * 0.65;

      // En yakın 4 aktif sokak fenerinden ters-kare hacimsel saçılım
      for (int l = 0; l < 4; l++) {
        if (uLampInt[l] > 0.01) {
          vec3 toL = uLampPos[l] - p;
          float d2 = dot(toL, toL) + 1.4;
          if (d2 < 140.0) {
            stepLight += lampCol * (uLampInt[l] / d2) * (0.28 + uRain * 0.34);
          }
        }
      }

      float segOpt = d * stepLen;
      float segTrans = exp(-segOpt);
      inScatter += trans * stepLight * (1.0 - segTrans);
      trans *= segTrans;
      if (trans < 0.05) break;
    }

    float alpha = clamp(1.0 - trans, 0.0, 0.42);
    gl_FragColor = vec4(min(inScatter, vec3(1.5)), alpha);
  }
`;

const VolCompFrag = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tVol;
  uniform vec2 uTexel;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    vec4 v0 = texture2D(tVol, vUv);
    vec4 v1 = texture2D(tVol, clamp(vUv + vec2(uTexel.x, 0.0), 0.002, 0.998));
    vec4 v2 = texture2D(tVol, clamp(vUv - vec2(uTexel.x, 0.0), 0.002, 0.998));
    vec4 v3 = texture2D(tVol, clamp(vUv + vec2(0.0, uTexel.y), 0.002, 0.998));
    vec4 v4 = texture2D(tVol, clamp(vUv - vec2(0.0, uTexel.y), 0.002, 0.998));
    vec4 vol = (v0 * 2.0 + v1 + v2 + v3 + v4) / 6.0;
    vec3 col = base.rgb * (1.0 - vol.a * 0.55) + vol.rgb;
    gl_FragColor = vec4(col, base.a);
  }
`;

export class VolumetricFogPass extends Pass {
  constructor(camera, depthTexture, width, height) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.enabled = false;
    this.needsSwap = true;
    this._invVP = new THREE.Matrix4();
    this._vp = new THREE.Matrix4();
    this._frameSeed = 0;
    this._activeLamps = [];

    const vw = Math.max(160, Math.floor(width * 0.5));
    const vh = Math.max(90, Math.floor(height * 0.5));
    this.volRT = new THREE.WebGLRenderTarget(vw, vh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false
    });

    this.volMat = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: depthTexture },
        uInvViewProj: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uSunDir: { value: new THREE.Vector3(0.8, 0.4, 0.2).normalize() },
        uSunCol: { value: new THREE.Color('#ffd39c') },
        uFogCol: { value: new THREE.Color('#9faab8') },
        uDensity: { value: 0.0085 },
        uScatter: { value: 0.34 },
        uNight: { value: 0.0 },
        uRain: { value: 0.0 },
        uTime: { value: 0.0 },
        uFrameSeed: { value: 0.0 },
        uLampPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
        uLampInt: { value: [0, 0, 0, 0] }
      },
      vertexShader: VolVert,
      fragmentShader: VolFrag,
      depthTest: false,
      depthWrite: false
    });

    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tVol: { value: this.volRT.texture },
        uTexel: { value: new THREE.Vector2(1 / vw, 1 / vh) }
      },
      vertexShader: VolVert,
      fragmentShader: VolCompFrag,
      depthTest: false,
      depthWrite: false
    });

    this.volQuad = new FullScreenQuad(this.volMat);
    this.compQuad = new FullScreenQuad(this.compMat);
  }

  setState({ time = 0, night = 0, rain = 0, sunDir = null, sunCol = null, fogCol = null, lampLights = null } = {}) {
    const u = this.volMat.uniforms;
    u.uTime.value = time;
    u.uNight.value = night;
    u.uRain.value = rain;
    u.uDensity.value = 0.0052 + rain * 0.0115 + night * 0.0036;
    u.uScatter.value = 0.24 + (1 - night) * 0.14 + rain * 0.10;
    if (sunDir) u.uSunDir.value.copy(sunDir).normalize();
    if (sunCol) u.uSunCol.value.copy(sunCol);
    if (fogCol) u.uFogCol.value.copy(fogCol);
    if (lampLights && lampLights.length) {
      const active = this._activeLamps;
      active.length = 0;
      for (let i = 0; i < lampLights.length; i++) {
        const l = lampLights[i];
        if (l && l.visible && l.intensity > 0.2) active.push(l);
      }
      const camPos = this.camera.position;
      active.sort((a, b) => a.position.distanceToSquared(camPos) - b.position.distanceToSquared(camPos));
      for (let i = 0; i < 4; i++) {
        if (active[i]) {
          u.uLampPos.value[i].copy(active[i].position);
          u.uLampInt.value[i] = Math.min(18, active[i].intensity) * 0.055;
        } else {
          u.uLampInt.value[i] = 0;
        }
      }
    }
  }

  setSize(w, h) {
    const vw = Math.max(160, Math.floor(w * 0.5));
    const vh = Math.max(90, Math.floor(h * 0.5));
    this.volRT.setSize(vw, vh);
    this.compMat.uniforms.uTexel.value.set(1 / vw, 1 / vh);
  }

  render(renderer, writeBuffer, readBuffer) {
    this._vp.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._invVP.copy(this._vp).invert();
    const u = this.volMat.uniforms;
    u.tDepth.value = this.depthTexture;
    u.uInvViewProj.value.copy(this._invVP);
    u.uCamPos.value.copy(this.camera.position);
    u.uFrameSeed.value = (this._frameSeed++) % 64;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.volRT);
    this.volQuad.render(renderer);

    this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.compQuad.render(renderer);
    if (!this.renderToScreen) renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.volRT.dispose();
    this.volMat.dispose();
    this.compMat.dispose();
    this.volQuad.dispose();
    this.compQuad.dispose();
  }
}
