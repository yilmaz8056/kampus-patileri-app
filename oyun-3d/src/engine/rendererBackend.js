// Faz 4: WebGPU / TSL Hazırlık Soyutlaması, Mobil TBDR Pil/Isı Optimizasyonu & Canlı Render Telemetri Köprüsü
import * as THREE from '../../vendor/three/build/three.module.min.js';

export function isMobileDevice() {
  if (typeof window === 'undefined') return false;
  const shortSide = Math.min(window.innerWidth || 9999, window.innerHeight || 9999);
  const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const mobileUA = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return (coarse || mobileUA) && shortSide < 900;
}

export function createAdaptiveRenderer(canvas) {
  const isMob = isMobileDevice();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMob,
    powerPreference: isMob ? 'default' : 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isMob ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const caps = renderer.capabilities;
  const info = {
    version: '51.0',
    backend: caps.isWebGL2 ? 'webgl2' : 'webgl1',
    isMobile: isMob,
    batterySaver: isMob,
    targetFps: isMob ? 30 : 60,
    drawCalls: 0,
    triangles: 0,
    gpuTextures: 0,
    webgpuAvailable: false,
    webgpuAdapter: null,
    mrtReady: caps.isWebGL2,
    maxAnisotropy: caps.getMaxAnisotropy ? caps.getMaxAnisotropy() : 1,
    compressedExt: {
      bptc: false,
      astc: false,
      etc2: false
    },
    csmCascades: 1,
    hdriLoaded: 0,
    glbLoaded: 0,
    texturesLoaded: 0,
    ktx2Verified: false,
    localProbesReady: false,
    volumetricFog: false,
    drsScale: 1.0,
    fpsAvg: 0
  };

  try {
    info.compressedExt.bptc = Boolean(renderer.extensions.get('EXT_texture_compression_bptc'));
    info.compressedExt.astc = Boolean(renderer.extensions.get('WEBGL_compressed_texture_astc'));
    info.compressedExt.etc2 = Boolean(renderer.extensions.get('WEBGL_compressed_texture_etc'));
  } catch {
    // sessizce yoksay
  }

  // WebGPU hazırlık taraması (gelecekteki WebGPURenderer + TSL geçiş yolu)
  if (typeof navigator !== 'undefined' && navigator.gpu && typeof navigator.gpu.requestAdapter === 'function') {
    navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
      .then((adapter) => {
        if (adapter) {
          info.webgpuAvailable = true;
          info.webgpuAdapter = adapter.info ? (adapter.info.vendor || 'gpu') : 'available';
        }
        window.__KP_RENDER_INFO__ = info;
      })
      .catch(() => {
        window.__KP_RENDER_INFO__ = info;
      });
  }

  window.__KP_RENDER_INFO__ = info;
  return { renderer, info };
}

export function updateRenderTelemetry(info, patch = {}) {
  if (!info) return;
  Object.assign(info, patch);
  if (typeof window !== 'undefined') window.__KP_RENDER_INFO__ = info;
}
