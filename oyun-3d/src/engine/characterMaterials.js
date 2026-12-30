// Birleşik Fotogerçekçi Karakter & Canlı Shader Altyapısı (Kürk, SSS Deri, Anizotropik Saç, Dokuma Kumaş, Yanardöner Tüy)
import * as THREE from '../../vendor/three/build/three.module.min.js';

const _charUniforms = {
  uCharSunDir: { value: new THREE.Vector3(0.7, 0.5, 0.3).normalize() },
  uCharSunCol: { value: new THREE.Color('#ffd39e') },
  uCharWetness: { value: 0.0 },
  uCharNight: { value: 0.0 }
};

export function updateCharacterLighting(sunDir, sunCol, wetness = null, night = null) {
  if (sunDir) _charUniforms.uCharSunDir.value.copy(sunDir).normalize();
  if (sunCol) _charUniforms.uCharSunCol.value.copy(sunCol);
  if (wetness !== null && wetness !== undefined) _charUniforms.uCharWetness.value = THREE.MathUtils.clamp(wetness, 0, 1);
  if (night !== null && night !== undefined) _charUniforms.uCharNight.value = THREE.MathUtils.clamp(night, 0, 1);
}

// Kürk ana yüzeyi: Kajiya-Kay anizotropik çift-lob kürk parıltısı + karın AO + ters-ışık saçılımı + ıslaklık
export function enhanceFurMaterial(mat, { tint = '#f5e6d6', power = 3.4, strength = 0.24 } = {}) {
  const c = new THREE.Color(tint);
  mat.customProgramCacheKey = () => 'char-fur-kk-v3';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRimCol = { value: c };
    sh.uniforms.uRimPow = { value: power };
    sh.uniforms.uRimStr = { value: strength };
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.fragmentShader =
      'uniform vec3 uRimCol, uCharSunDir, uCharSunCol;\nuniform float uRimPow, uRimStr, uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nView = normalize(normal);
        vec3 vView = normalize(vViewPosition);
        vec3 sunV = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        vec3 hVec = normalize(sunV + vView);
        // Kajiya-Kay anizotropik kıl akış parıltısı (çift lob: ipeksi yüzey + sıcak altın agouti iç kıl)
        vec3 tRef = abs(nView.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec3 tFur = normalize(cross(nView, cross(tRef, nView)) + vec3(0.0001));
        float td1 = dot(normalize(tFur + nView * 0.14), hVec);
        float td2 = dot(normalize(tFur - nView * 0.18), hVec);
        float kk1 = pow(max(sqrt(max(1.0 - td1 * td1, 0.0001)), 0.0001), 34.0) * 0.17;
        float kk2 = pow(max(sqrt(max(1.0 - td2 * td2, 0.0001)), 0.0001), 12.0) * 0.10;
        float rimF = pow(max(1.0 - clamp(abs(dot(nView, vView)), 0.0, 1.0), 0.0001), uRimPow);
        float backLit = pow(max(dot(-vView, sunV), 0.0001), 3.0) * smoothstep(-0.08, 0.5, uCharSunDir.y);
        float topBias = smoothstep(-0.35, 0.9, nView.y);
        float ao = smoothstep(-0.85, 0.35, nView.y);
        vec3 dynRim = mix(uRimCol, uCharSunCol, 0.62);
        gl_FragColor.rgb *= mix(0.72, 1.0, ao) * mix(1.0, 0.85, uCharWetness);
        gl_FragColor.rgb += dynRim * rimF * uRimStr * (0.34 + 0.66 * topBias) * (1.0 + backLit * 0.95);
        gl_FragColor.rgb += (uCharSunCol * kk1 + dynRim * kk2) * (0.55 + 0.45 * topBias) * (1.0 + uCharWetness * 0.42);
        float wetSpec = pow(max(dot(nView, hVec), 0.0001), 24.0) * uCharWetness * 0.16;
        gl_FragColor.rgb += uCharSunCol * wetSpec;
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// Yerçekimi sarkmalı çok-katmanlı hacimsel kürk kabuğu (yağmurda hafif yatar ve ıslanır)
export function createFurShellMaterial(
  baseParams,
  {
    offset = 0.006,
    layerFrac = 0.5,
    alphaMap = null,
    alphaTest = 0.42,
    rimTint = '#f7e4c8',
    rimStr = 0.34,
    gravityDrop = 0.0042
  } = {}
) {
  const c = new THREE.Color(rimTint);
  const mat = new THREE.MeshStandardMaterial({
    ...baseParams,
    alphaMap,
    alphaTest,
    transparent: false,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.FrontSide
  });
  mat.customProgramCacheKey = () => 'char-fur-shell-kk-v2';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShellOffset = { value: offset };
    sh.uniforms.uLayerFrac = { value: layerFrac };
    sh.uniforms.uGravityDrop = { value: gravityDrop };
    sh.uniforms.uRimCol = { value: c };
    sh.uniforms.uRimStr = { value: rimStr };
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.vertexShader =
      'uniform float uShellOffset, uGravityDrop, uCharWetness;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += normalize(objectNormal) * (uShellOffset * (1.0 - uCharWetness * 0.32));
        transformed.y -= uGravityDrop * (1.0 + uCharWetness * 0.35);`
      );
    sh.fragmentShader =
      'uniform vec3 uRimCol, uCharSunDir, uCharSunCol;\nuniform float uLayerFrac, uRimStr, uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nSh = normalize(normal);
        vec3 vSh = normalize(vViewPosition);
        vec3 sunSh = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        float rimSh = pow(max(1.0 - clamp(abs(dot(nSh, vSh)), 0.0, 1.0), 0.0001), 3.0);
        float backSh = pow(max(dot(-vSh, sunSh), 0.0001), 2.8) * smoothstep(-0.08, 0.5, uCharSunDir.y);
        float upSh = smoothstep(-0.4, 0.9, nSh.y);
        vec3 hSh = normalize(sunSh + vSh);
        vec3 tSh = normalize(cross(nSh, abs(nSh.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
        float tdSh = dot(tSh, hSh);
        float kkSh = pow(max(sqrt(max(1.0 - tdSh * tdSh, 0.0001)), 0.0001), 20.0) * 0.09;
        vec3 dynRim = mix(uRimCol, uCharSunCol, 0.62);
        gl_FragColor.rgb *= mix(0.82, 1.04, uLayerFrac) * mix(1.0, 0.86, uCharWetness);
        gl_FragColor.rgb += dynRim * rimSh * uRimStr * (0.42 + 0.58 * upSh) * (1.0 + backSh * 0.82);
        gl_FragColor.rgb += uCharSunCol * kkSh * upSh * uLayerFrac;
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// Kedi dış kulağı: güneşe göre değişen sıcak şeftali-kehribar SSS ışık geçirgenliği
export function enhanceEarSSS(mat, rimTint = '#f5e6d6') {
  const c = new THREE.Color(rimTint);
  mat.customProgramCacheKey = () => 'char-ear-sss-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRimCol = { value: c };
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharNight = _charUniforms.uCharNight;
    sh.fragmentShader =
      'uniform vec3 uRimCol, uCharSunDir, uCharSunCol;\nuniform float uCharNight;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nE = normalize(normal);
        vec3 vE = normalize(vViewPosition);
        vec3 sunE = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        float rimE = pow(max(1.0 - clamp(abs(dot(nE, vE)), 0.0, 1.0), 0.0001), 2.4);
        float backE = pow(max(dot(-vE, sunE), 0.0001), 2.2) * (1.0 - uCharNight * 0.65);
        gl_FragColor.rgb += mix(uRimCol, uCharSunCol, 0.55) * rimE * 0.22;
        gl_FragColor.rgb += vec3(0.95, 0.42, 0.20) * rimE * (0.20 + backE * 0.42) * (1.0 - uCharNight * 0.55);
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// İnsan derisi: ön-entegre hemoglobin alt-yüzey saçılımı (Subsurface Wrap Scattering)
export function createSkinMaterial(params = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.0, ...params });
  mat.customProgramCacheKey = () => 'char-skin-sss-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharNight = _charUniforms.uCharNight;
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.fragmentShader =
      'uniform vec3 uCharSunDir, uCharSunCol;\nuniform float uCharNight, uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nS = normalize(normal);
        vec3 vS = normalize(vViewPosition);
        vec3 sunS = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        float ndl = dot(nS, sunS);
        float sssBand = exp(-pow((ndl - 0.05) * 3.2, 2.0));
        gl_FragColor.rgb += vec3(0.86, 0.27, 0.13) * uCharSunCol * sssBand * 0.16 * (1.0 - uCharNight * 0.55);
        float skinRim = pow(max(1.0 - clamp(abs(dot(nS, vS)), 0.0, 1.0), 0.0001), 3.4);
        gl_FragColor.rgb += uCharSunCol * skinRim * (0.09 + uCharWetness * 0.08);
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// İnsan saçı: Kajiya-Kay çift loblu anizotropik saç taç parıltısı
export function createHairMaterial(params = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04, ...params });
  mat.customProgramCacheKey = () => 'char-hair-kk-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.fragmentShader =
      'uniform vec3 uCharSunDir, uCharSunCol;\nuniform float uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nH = normalize(normal);
        vec3 vH = normalize(vViewPosition);
        vec3 sunH = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        vec3 refAxis = abs(nH.x) > 0.85 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
        vec3 tH = normalize(cross(nH, refAxis));
        vec3 hH = normalize(sunH + vH);
        vec3 tShift1 = normalize(tH + nH * 0.16);
        vec3 tShift2 = normalize(tH - nH * 0.12);
        float td1 = dot(tShift1, hH);
        float td2 = dot(tShift2, hH);
        float sin1 = sqrt(max(1.0 - td1 * td1, 0.0001));
        float sin2 = sqrt(max(1.0 - td2 * td2, 0.0001));
        float spec1 = pow(max(sin1, 0.0001), 28.0) * 0.22;
        float spec2 = pow(max(sin2, 0.0001), 16.0) * 0.09;
        gl_FragColor.rgb *= mix(1.0, 0.84, uCharWetness);
        gl_FragColor.rgb += (uCharSunCol * spec1 + vec3(0.85, 0.72, 0.58) * spec2) * (1.0 + uCharWetness * 0.45);
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// Dokuma kumaş (yün kaban, denim, triko, kanvas çanta): Charlie mikrofiber parlaklık + ıslaklık koyulaşması
export function createFabricMaterial(params = {}, { sheenTint = '#e6e2da', sheenStr = 0.18 } = {}) {
  const c = new THREE.Color(sheenTint);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.02, ...params });
  mat.customProgramCacheKey = () => 'char-fabric-sheen-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSheenCol = { value: c };
    sh.uniforms.uSheenStr = { value: sheenStr };
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.fragmentShader =
      'uniform vec3 uSheenCol;\nuniform float uSheenStr, uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nF = normalize(normal);
        vec3 vF = normalize(vViewPosition);
        float sheen = pow(max(1.0 - clamp(abs(dot(nF, vF)), 0.0, 1.0), 0.0001), 3.6) * uSheenStr;
        gl_FragColor.rgb *= mix(1.0, 0.82, uCharWetness);
        gl_FragColor.rgb += uSheenCol * sheen * (1.0 - uCharWetness * 0.35);
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// Güvercin boyun halkası: ince-film Fresnel yapısal yanardönerlik (zümrüt ↔ camgöbeği ↔ ametist mor)
export function createIridescentFeatherMaterial(params = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.22, ...params });
  mat.customProgramCacheKey = () => 'char-irid-feather-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharNight = _charUniforms.uCharNight;
    sh.fragmentShader =
      'uniform vec3 uCharSunDir, uCharSunCol;\nuniform float uCharNight;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nI = normalize(normal);
        vec3 vI = normalize(vViewPosition);
        vec3 sunI = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        float f = clamp(abs(dot(nI, vI)), 0.0, 1.0);
        float sAng = clamp(dot(nI, sunI) * 0.5 + 0.5, 0.0, 1.0);
        vec3 emCol = vec3(0.08, 0.72, 0.48);
        vec3 cyCol = vec3(0.10, 0.52, 0.68);
        vec3 viCol = vec3(0.56, 0.22, 0.78);
        float phase = clamp((1.0 - f) * 0.72 + sAng * 0.48, 0.0, 1.0);
        vec3 irid = phase < 0.5 ? mix(emCol, cyCol, phase * 2.0) : mix(cyCol, viCol, (phase - 0.5) * 2.0);
        float iridAmt = (0.34 + 0.46 * pow(max(1.0 - f, 0.0001), 1.45)) * (1.0 - uCharNight * 0.52);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.65 + irid * 0.58, iridAmt);
        gl_FragColor.rgb += irid * uCharSunCol * pow(max(sAng, 0.0001), 4.0) * 0.16 * (1.0 - uCharNight * 0.6);
        #include <dithering_fragment>`
      );
  };
  return mat;
}

// Kedi kornea kırılmalı iris + gözyaşı menisküsü Fresnel + gece tapetum lucidum parlaması
export function enhanceCorneaEyeMaterial(irisMat) {
  if (!irisMat || irisMat.userData._corneaEnhanced) return irisMat;
  irisMat.userData._corneaEnhanced = true;
  irisMat.customProgramCacheKey = () => 'char-cornea-eye-v1';
  irisMat.onBeforeCompile = (sh) => {
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharNight = _charUniforms.uCharNight;
    sh.fragmentShader =
      'uniform vec3 uCharSunDir, uCharSunCol;\nuniform float uCharNight;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nEye = normalize(normal);
        vec3 vEye = normalize(vViewPosition);
        vec3 sunEye = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        vec3 hEye = normalize(sunEye + vEye);
        // Kornea kırılma (IOR 1.376) derinlik algısı + ıslak gözyaşı menisküsü parıltısı
        float ndotvE = clamp(abs(dot(nEye, vEye)), 0.0, 1.0);
        float eyeFres = pow(max(1.0 - ndotvE, 0.0001), 3.2);
        float cornealSpec = pow(max(dot(nEye, hEye), 0.0001), 96.0) * 0.65;
        float tapetum = pow(max(ndotvE, 0.0001), 2.6) * uCharNight * 0.22;
        gl_FragColor.rgb += uCharSunCol * cornealSpec;
        gl_FragColor.rgb += vec3(0.62, 0.78, 0.92) * eyeFres * 0.11;
        gl_FragColor.rgb += vec3(0.45, 0.88, 0.56) * tapetum;
        #include <dithering_fragment>`
      );
  };
  irisMat.needsUpdate = true;
  return irisMat;
}

// Kuş gövde ve kanat tüyleri: yumuşak ince tüy kenar ışığı ve yağmur nem parıltısı
export function enhanceFeatherMaterial(mat, { rimStr = 0.20 } = {}) {
  mat.customProgramCacheKey = () => 'char-feather-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRimStr = { value: rimStr };
    sh.uniforms.uCharSunDir = _charUniforms.uCharSunDir;
    sh.uniforms.uCharSunCol = _charUniforms.uCharSunCol;
    sh.uniforms.uCharWetness = _charUniforms.uCharWetness;
    sh.fragmentShader =
      'uniform vec3 uCharSunDir, uCharSunCol;\nuniform float uRimStr, uCharWetness;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nB = normalize(normal);
        vec3 vB = normalize(vViewPosition);
        vec3 sunB = normalize((viewMatrix * vec4(uCharSunDir, 0.0)).xyz);
        float fRim = pow(max(1.0 - clamp(abs(dot(nB, vB)), 0.0, 1.0), 0.0001), 3.0);
        float bWet = pow(max(dot(nB, normalize(sunB + vB)), 0.0001), 18.0) * uCharWetness * 0.14;
        gl_FragColor.rgb *= mix(1.0, 0.86, uCharWetness);
        gl_FragColor.rgb += uCharSunCol * (fRim * uRimStr + bWet);
        #include <dithering_fragment>`
      );
  };
  return mat;
}
