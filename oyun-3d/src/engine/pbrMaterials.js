// Dünya-Uzayı PBR Eskitme, Zemin Nem/AO ve Dinamik Yağmur Islaklığı Sistemi
export const pbrGlobals = {
  uPbrWetness: { value: 0.0 }
};

export function setGlobalWetness(wet) {
  pbrGlobals.uPbrWetness.value = Math.max(0, Math.min(1, wet || 0));
}

export function enhancePhotorealMaterial(mat, opts = {}) {
  if (!mat || mat.userData._pbrEnhanced) return mat;
  const {
    groundAO = 0.26,
    macroVar = 0.08,
    wetDarken = 0.26,
    wetRough = 0.48,
    microRough = 0.08
  } = opts;
  mat.userData._pbrEnhanced = true;

  const prevCompile = mat.onBeforeCompile;
  const cacheKey = `pbr_v42_${groundAO}_${macroVar}_${wetDarken}_${wetRough}_${microRough}`;

  mat.onBeforeCompile = (sh, renderer) => {
    if (typeof prevCompile === 'function') prevCompile(sh, renderer);
    sh.uniforms.uPbrWetness = pbrGlobals.uPbrWetness;
    sh.uniforms.uGroundAO = { value: groundAO };
    sh.uniforms.uMacroVar = { value: macroVar };
    sh.uniforms.uWetDarken = { value: wetDarken };
    sh.uniforms.uWetRough = { value: wetRough };
    sh.uniforms.uMicroRough = { value: microRough };

    sh.vertexShader = 'varying vec3 vPbrWorld;\n' + sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 pbrWp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        pbrWp = instanceMatrix * pbrWp;
      #endif
      vPbrWorld = (modelMatrix * pbrWp).xyz;`
    );

    sh.fragmentShader = `uniform float uPbrWetness;
uniform float uGroundAO;
uniform float uMacroVar;
uniform float uWetDarken;
uniform float uWetRough;
uniform float uMicroRough;
varying vec3 vPbrWorld;
` + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float pbrHash = sin(vPbrWorld.x * 0.27 + cos(vPbrWorld.z * 0.23 + vPbrWorld.y * 0.7)) * 0.6
          + cos(vPbrWorld.z * 0.61 - vPbrWorld.x * 0.47 + vPbrWorld.y * 0.35) * 0.4;
        diffuseColor.rgb *= 1.0 + pbrHash * uMacroVar;
        float pbrBaseAO = 1.0 - (1.0 - smoothstep(0.0, 1.55, vPbrWorld.y)) * uGroundAO;
        diffuseColor.rgb *= pbrBaseAO;
        float pbrWetMask = clamp(uPbrWetness * smoothstep(-0.2, 0.35, vPbrWorld.y), 0.0, 1.0);
        diffuseColor.rgb *= mix(1.0, 1.0 - uWetDarken, pbrWetMask);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float pbrRHash = sin(vPbrWorld.x * 0.53 + vPbrWorld.z * 0.41 + vPbrWorld.y * 0.29);
        roughnessFactor = clamp(roughnessFactor + pbrRHash * uMicroRough, 0.14, 0.98);
        roughnessFactor = clamp(roughnessFactor * mix(1.0, uWetRough, uPbrWetness), 0.14, 0.98);`
      );
  };

  mat.customProgramCacheKey = () => cacheKey;
  mat.needsUpdate = true;
  return mat;
}
