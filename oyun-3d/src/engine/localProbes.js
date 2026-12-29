// Yerel Yansıma Probları (Local CubeCamera -> PMREM): Cam, metal ve çeşme yüzeylerinde gerçek kampüs çevresi yansıması
import * as THREE from '../../vendor/three/build/three.module.min.js';

const LANDMARK_PROBES = [
  { id: 'meydan', pos: new THREE.Vector3(0, 2.2, 0) },
  { id: 'buhay', pos: new THREE.Vector3(0, 1.8, -3.2) },
  { id: 'guney', pos: new THREE.Vector3(67, 2.5, 61) },
  { id: 'manzara', pos: new THREE.Vector3(82, 2.6, 0) }
];

export class LocalReflectionProbes {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.ready = false;
    this.currentId = null;
    this.currentPhase = null;
    this.currentRT = null;
    this.probeCount = LANDMARK_PROBES.length;
    this._targets = [];
    this._enabled = true;

    try {
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem.compileCubemapShader();
      this.cubeRT = new THREE.WebGLCubeRenderTarget(128, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter
      });
      this.cubeCam = new THREE.CubeCamera(0.3, 420, this.cubeRT);
      this.scene.add(this.cubeCam);
    } catch {
      this._enabled = false;
      this.pmrem = null;
      this.cubeRT = null;
      this.cubeCam = null;
    }
  }

  registerMaterials(materials = [], intensity = 1.05) {
    for (const mat of materials) {
      if (!mat) continue;
      this._targets.push({ mat, intensity });
    }
  }

  _nearestLandmark(focusPos) {
    let best = LANDMARK_PROBES[0];
    let bestD2 = Infinity;
    for (const p of LANDMARK_PROBES) {
      const dx = focusPos.x - p.pos.x;
      const dz = focusPos.z - p.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  bakeIfNeeded(focusPos, phaseKey, hideList = []) {
    if (!this._enabled || !this.cubeCam || !this.pmrem || !focusPos) return false;
    const lm = this._nearestLandmark(focusPos);
    if (lm.id === this.currentId && phaseKey === this.currentPhase && this.ready) {
      return false;
    }

    const prevVis = [];
    for (const obj of hideList) {
      if (obj) {
        prevVis.push([obj, obj.visible]);
        obj.visible = false;
      }
    }

    const prevTarget = this.renderer.getRenderTarget();
    const prevAuto = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;

    try {
      this.cubeCam.position.copy(lm.pos);
      this.cubeCam.update(this.renderer, this.scene);
      const nextRT = this.pmrem.fromCubemap(this.cubeRT.texture);
      if (this.currentRT) this.currentRT.dispose();
      this.currentRT = nextRT;
      this.currentId = lm.id;
      this.currentPhase = phaseKey;
      this.ready = true;

      for (const t of this._targets) {
        t.mat.envMap = nextRT.texture;
        t.mat.envMapIntensity = t.intensity;
        t.mat.needsUpdate = true;
      }
    } catch {
      // Güvenli geri dönüş: global HDRI PMREM aktif kalır
    } finally {
      this.renderer.setRenderTarget(prevTarget);
      this.renderer.shadowMap.autoUpdate = prevAuto;
      for (const [obj, vis] of prevVis) obj.visible = vis;
    }
    return this.ready;
  }

  dispose() {
    if (this.currentRT) this.currentRT.dispose();
    if (this.cubeRT) this.cubeRT.dispose();
    if (this.pmrem) this.pmrem.dispose();
    if (this.cubeCam && this.cubeCam.parent) this.cubeCam.parent.remove(this.cubeCam);
  }
}
