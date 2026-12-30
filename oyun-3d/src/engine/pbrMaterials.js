// Dünya-Uzayı PBR Eskitme, Zemin Nem/AO, Çatı/Gövde Yosunu, Yağmur Akıntıları, POM Derinlik & Interior Mapping 3B Odalar
import * as THREE from '../../vendor/three/build/three.module.min.js';

export const pbrGlobals = {
  uPbrWetness: { value: 0.0 },
  uPbrTime: { value: 0.0 },
  uPbrNight: { value: 0.0 },
  uPbrSunDir: { value: new THREE.Vector3(0.7, 0.5, 0.3).normalize() }
};

export function setGlobalWetness(wet) {
  pbrGlobals.uPbrWetness.value = Math.max(0, Math.min(1, wet || 0));
}

export function updatePbrGlobals(t, wetness = null, night = null, sunDir = null) {
  if (t !== undefined && t !== null) pbrGlobals.uPbrTime.value = t;
  if (wetness !== null && wetness !== undefined) pbrGlobals.uPbrWetness.value = Math.max(0, Math.min(1, wetness));
  if (night !== null && night !== undefined) pbrGlobals.uPbrNight.value = Math.max(0, Math.min(1, night));
  if (sunDir) pbrGlobals.uPbrSunDir.value.copy(sunDir).normalize();
}

export function enhancePhotorealMaterial(mat, opts = {}) {
  if (!mat || mat.userData._pbrEnhanced) return mat;
  const {
    groundAO = 0.26,
    macroVar = 0.08,
    wetDarken = 0.26,
    wetRough = 0.48,
    microRough = 0.08,
    roofMoss = 0.0,
    rainStreaks = 0.0,
    barkMoss = 0.0,
    pomAmt = 0.0,
    microDetail = 0.06,
    interiorMapping = false,
    roomW = 3.2,
    roomH = 3.4
  } = opts;
  mat.userData._pbrEnhanced = true;

  const prevCompile = mat.onBeforeCompile;
  const cacheKey = `pbr_v53_${groundAO}_${macroVar}_${wetDarken}_${wetRough}_${microRough}_${roofMoss}_${rainStreaks}_${barkMoss}_${pomAmt}_${microDetail}_${interiorMapping ? 1 : 0}_${roomW}_${roomH}`;
  const needEmissiveHook = interiorMapping || pomAmt > 0.01;

  mat.onBeforeCompile = (sh, renderer) => {
    if (typeof prevCompile === 'function') prevCompile(sh, renderer);
    sh.uniforms.uPbrWetness = pbrGlobals.uPbrWetness;
    sh.uniforms.uPbrTime = pbrGlobals.uPbrTime;
    sh.uniforms.uPbrNight = pbrGlobals.uPbrNight;
    sh.uniforms.uPbrSunDir = pbrGlobals.uPbrSunDir;
    sh.uniforms.uGroundAO = { value: groundAO };
    sh.uniforms.uMacroVar = { value: macroVar };
    sh.uniforms.uWetDarken = { value: wetDarken };
    sh.uniforms.uWetRough = { value: wetRough };
    sh.uniforms.uMicroRough = { value: microRough };
    sh.uniforms.uRoofMoss = { value: roofMoss };
    sh.uniforms.uRainStreaks = { value: rainStreaks };
    sh.uniforms.uBarkMoss = { value: barkMoss };
    sh.uniforms.uPomAmt = { value: pomAmt };
    sh.uniforms.uMicroDetail = { value: microDetail };
    sh.uniforms.uRoomW = { value: roomW };
    sh.uniforms.uRoomH = { value: roomH };

    sh.vertexShader = 'varying vec3 vPbrWorld;\nvarying vec3 vPbrNormalW;\n' + sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 pbrWp = vec4(transformed, 1.0);
      vec3 pbrNw = objectNormal;
      #ifdef USE_INSTANCING
        pbrWp = instanceMatrix * pbrWp;
        pbrNw = mat3(instanceMatrix) * pbrNw;
      #endif
      vPbrWorld = (modelMatrix * pbrWp).xyz;
      vPbrNormalW = normalize(mat3(modelMatrix) * pbrNw);`
    );

    sh.fragmentShader = `uniform float uPbrWetness, uPbrTime, uPbrNight;
uniform vec3 uPbrSunDir;
uniform float uGroundAO, uMacroVar, uWetDarken, uWetRough, uMicroRough;
uniform float uRoofMoss, uRainStreaks, uBarkMoss, uPomAmt, uMicroDetail, uRoomW, uRoomH;
varying vec3 vPbrWorld;
varying vec3 vPbrNormalW;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float pbrHash = sin(vPbrWorld.x * 0.27 + cos(vPbrWorld.z * 0.23 + vPbrWorld.y * 0.7)) * 0.6
          + cos(vPbrWorld.z * 0.61 - vPbrWorld.x * 0.47 + vPbrWorld.y * 0.35) * 0.4;
        diffuseColor.rgb *= 1.0 + pbrHash * uMacroVar;
        float pbrBaseAO = 1.0 - (1.0 - smoothstep(0.0, 1.55, vPbrWorld.y)) * uGroundAO;
        diffuseColor.rgb *= pbrBaseAO;
        // Dikey mimari yağmur/kir akıntısı izleri
        if (uRainStreaks > 0.005) {
          float sNoise = sin(vPbrWorld.x * 2.1 + vPbrWorld.z * 2.3) * 0.5 + 0.5;
          float sCol = pow(max(sNoise, 0.0001), 3.0);
          float sBand = 1.0 - smoothstep(0.0, 0.9, fract(vPbrWorld.y / max(uRoomH, 1.5)));
          diffuseColor.rgb *= 1.0 - sCol * sBand * uRainStreaks * (0.65 + uPbrWetness * 0.55);
        }
        // Çatı yosunu / liken lekeleri
        if (uRoofMoss > 0.005) {
          float upFace = smoothstep(0.2, 0.85, vPbrNormalW.y);
          float mossN = smoothstep(0.25, 0.78, sin(vPbrWorld.x * 0.85 + cos(vPbrWorld.z * 0.92)) * 0.5 + 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.25, 0.11), upFace * mossN * uRoofMoss);
        }
        // Ağaç gövdesi alt yosun/nem geçişi
        if (uBarkMoss > 0.005) {
          float bmH = 1.0 - smoothstep(0.05, 1.35, vPbrWorld.y);
          float bmN = smoothstep(0.2, 0.8, sin(vPbrWorld.x * 4.2 + vPbrWorld.z * 3.8 + vPbrWorld.y * 2.6) * 0.5 + 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.22, 0.09), bmH * bmN * uBarkMoss);
        }
        float pbrWetMask = clamp(uPbrWetness * smoothstep(-0.2, 0.35, vPbrWorld.y), 0.0, 1.0);
        diffuseColor.rgb *= mix(1.0, 1.0 - uWetDarken, pbrWetMask);
        if (uMicroDetail > 0.005) {
          float mdFade = 1.0 - smoothstep(4.0, 16.0, length(cameraPosition - vPbrWorld));
          float mdG = sin(vPbrWorld.x * 23.0 + cos(vPbrWorld.z * 29.0 + vPbrWorld.y * 19.0)) * 0.55
            + cos(vPbrWorld.y * 41.0 - vPbrWorld.x * 37.0 + vPbrWorld.z * 31.0) * 0.45;
          diffuseColor.rgb *= 1.0 + mdG * uMicroDetail * mdFade;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Pencere camının parlak pürüzlülüğünü koru (Interior Mapping maskesi!)
        float pbrWallMask = smoothstep(0.18, 0.42, roughnessFactor);
        float pbrRHash = sin(vPbrWorld.x * 0.53 + vPbrWorld.z * 0.41 + vPbrWorld.y * 0.29);
        roughnessFactor = clamp(roughnessFactor + pbrRHash * uMicroRough * pbrWallMask, 0.05, 0.98);
        roughnessFactor = clamp(roughnessFactor * mix(1.0, mix(1.0, uWetRough, uPbrWetness), pbrWallMask), 0.05, 0.98);`
      );

    if (needEmissiveHook) {
      const emCode = `
        #include <emissivemap_fragment>
        float gMask = 1.0 - smoothstep(0.12, 0.26, roughnessFactor);
        vec3 wN = normalize(vPbrNormalW);
        vec3 wV = normalize(vPbrWorld - cameraPosition);
        vec3 wT = normalize(cross(abs(wN.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), wN));
        vec3 wB = normalize(cross(wN, wT));
        ${interiorMapping ? `
        if (gMask > 0.02 && abs(wN.y) < 0.5) {
          float dx = dot(wV, wT);
          float dy = dot(wV, wB);
          float dz = max(dot(wV, -wN), 0.08);
          vec2 rCoord = vec2(dot(vPbrWorld, wT) / uRoomW, vPbrWorld.y / uRoomH);
          vec2 rUv = fract(rCoord);
          vec2 rId = floor(rCoord);
          float rSeed = fract(sin(dot(rId, vec2(127.1, 311.7))) * 43758.5453);
          float tx = dx > 0.001 ? (1.0 - rUv.x) / dx : (dx < -0.001 ? -rUv.x / dx : 99.0);
          float ty = dy > 0.001 ? (1.0 - rUv.y) / dy : (dy < -0.001 ? -rUv.y / dy : 99.0);
          float tz = 0.78 / dz;
          float tmin = min(min(tx, ty), tz);
          vec3 hP = clamp(vec3(rUv, 0.0) + vec3(dx, dy, dz) * tmin, 0.0, 1.0);
          vec3 roomCol = vec3(0.56, 0.50, 0.42);
          float lampGlow = 0.0;
          if (hP.y > 0.94) {
            roomCol = vec3(0.76, 0.72, 0.65);
            lampGlow = (1.0 - smoothstep(0.04, 0.24, length(hP.xz - vec2(0.5, 0.36)))) * 1.4;
          } else if (hP.y < 0.06) {
            roomCol = vec3(0.24, 0.16, 0.11);
          } else if (hP.z > 0.73) {
            // Akademik oda arka duvarı + kitaplık/masa siluet bantları
            float shelf = step(0.18, hP.y) * step(hP.y, 0.62) * smoothstep(0.06, 0.08, abs(sin(hP.y * 28.0)));
            roomCol = mix(vec3(0.52, 0.46, 0.38), vec3(0.22, 0.15, 0.10), shelf * (0.45 + rSeed * 0.4));
          } else {
            roomCol = vec3(0.40, 0.36, 0.32);
          }
          float depthAO = mix(1.0, 0.46, hP.z);
          float litMask = clamp(length(totalEmissiveRadiance) * 1.4 + (rSeed > 0.38 ? uPbrNight * 0.75 : 0.0), 0.0, 1.0);
          vec3 warmRoom = roomCol * vec3(1.0, 0.80, 0.52) * (0.42 + lampGlow);
          vec3 coolRoom = roomCol * vec3(0.32, 0.42, 0.52) * depthAO;
          float gFres = pow(max(1.0 - clamp(abs(dot(wN, -wV)), 0.0, 1.0), 0.0001), 3.6);
          // Yağmurda cam yüzeyden aşağı süzülen hareketli su damlası şeritleri
          float dropStreak = 0.0;
          if (uPbrWetness > 0.05) {
            float dX = fract(dot(vPbrWorld, wT) * 5.4);
            float dY = fract(vPbrWorld.y * 1.8 + uPbrTime * (0.45 + 0.3 * sin(dX * 12.0)));
            dropStreak = (1.0 - smoothstep(0.02, 0.16, abs(dX - 0.5))) * smoothstep(0.0, 0.4, dY) * (1.0 - smoothstep(0.6, 1.0, dY)) * uPbrWetness;
          }
          vec3 skyRefl = mix(vec3(0.46, 0.60, 0.76), vec3(0.14, 0.20, 0.34), uPbrNight);
          vec3 finalRoom = mix(coolRoom, warmRoom, litMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, finalRoom * 0.55 + skyRefl * (0.28 + gFres * 0.55 + dropStreak * 0.24), gMask * 0.72);
          totalEmissiveRadiance = mix(totalEmissiveRadiance, warmRoom * litMask * 0.92 + skyRefl * dropStreak * 0.14, gMask * 0.65);
        }` : ''}
        ${pomAmt > 0.01 ? `
        if (gMask < 0.2) {
          float camDistP = length(cameraPosition - vPbrWorld);
          float pomFade = 1.0 - smoothstep(5.0, 22.0, camDistP);
          if (pomFade > 0.01) {
            vec2 baseP = vec2(dot(vPbrWorld, wT) * 2.4, vPbrWorld.y * 3.8);
            vec2 viewStep = vec2(dot(wV, wT), dot(wV, wB)) * (0.045 * uPomAmt);
            float hBest = 0.0;
            vec2 uvP = baseP;
            // 4-adımlı Steep Parallax Occlusion Mapping (gerçek taş derz derinliği!)
            for (int pi = 1; pi <= 4; pi++) {
              float tL = float(pi) * 0.25;
              vec2 testUv = baseP + viewStep * tL;
              float mh = smoothstep(0.40, 0.50, abs(fract(testUv.y) - 0.5));
              float mv = smoothstep(0.42, 0.50, abs(fract(testUv.x + floor(testUv.y) * 0.5) - 0.5));
              float hVal = 1.0 - max(mh, mv);
              if (hVal >= 1.0 - tL && hBest < 0.01) {
                hBest = hVal;
                uvP = testUv;
              }
            }
            float mortH = smoothstep(0.41, 0.50, abs(fract(uvP.y) - 0.5));
            float mortV = smoothstep(0.43, 0.50, abs(fract(uvP.x + floor(uvP.y) * 0.5) - 0.5));
            float mortar = max(mortH, mortV);
            // Güneş yönünde kısa derz içi öz-gölgeleme (self-shadowing)
            vec2 lOff = vec2(dot(uPbrSunDir, wT), dot(uPbrSunDir, wB)) * 0.032;
            vec2 uvL = uvP + lOff;
            float lMort = max(smoothstep(0.41, 0.50, abs(fract(uvL.y) - 0.5)), smoothstep(0.43, 0.50, abs(fract(uvL.x + floor(uvL.y) * 0.5) - 0.5)));
            float selfShad = 1.0 - clamp((lMort - mortar) * 0.85, 0.0, 0.45) * pomFade;
            float bevel = clamp(1.0 - mortar * uPomAmt * pomFade * 0.62, 0.62, 1.0);
            float microGrain = (sin(vPbrWorld.x * 38.0 + cos(vPbrWorld.y * 34.0)) * 0.5 + 0.5) * 0.04 * (1.0 - smoothstep(2.0, 12.0, camDistP));
            diffuseColor.rgb *= bevel * selfShad * (0.98 + microGrain);
          }
        }` : ''}
      `;
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', emCode);
    }
  };

  mat.customProgramCacheKey = () => cacheKey;
  mat.needsUpdate = true;
  return mat;
}
