// Gerçek zamanlı HDR düzlemsel ayna yansıma motoru (y = 0 su birikintileri & ıslak taş zemin)
import * as THREE from '../../vendor/three/build/three.module.min.js';

export class PlanarReflector {
  constructor(renderer, quality = 'ultra') {
    this.renderer = renderer;
    this.isWebGL2 = renderer.capabilities.isWebGL2;
    this.refCam = new THREE.PerspectiveCamera();
    this.vpMatrix = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._tgt = new THREE.Vector3();
    this._frame = 0;
    this.enabled = false;
    this.isMobile = false;
    this.rt = null;
    this.resolution = 0;
    this.applyQuality(quality);
  }

  applyQuality(quality) {
    this.isMobile = Boolean(
      window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 820
    );
    if (quality === 'low') {
      this.enabled = false;
      this.resolution = 0;
      if (this.rt) {
        this.rt.dispose();
        this.rt = null;
      }
      return;
    }

    const res = this.isMobile || quality === 'medium' ? 320 : 512;
    this.enabled = true;
    if (this.rt && this.resolution === res) return;
    if (this.rt) this.rt.dispose();
    this.resolution = res;
    this.rt = new THREE.WebGLRenderTarget(res, res, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: this.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false
    });
  }

  get texture() {
    return this.rt ? this.rt.texture : null;
  }

  render(scene, camera, hiddenObjects = []) {
    if (!this.enabled || !this.rt) return false;
    camera.getWorldPosition(this._pos);
    if (this._pos.y <= 0.08) return false;

    this._frame++;
    if (this.isMobile && (this._frame & 1) === 1) {
      return true;
    }

    camera.getWorldDirection(this._fwd);
    this._tgt.copy(this._pos).addScaledVector(this._fwd, 12);

    const rc = this.refCam;
    rc.fov = camera.fov;
    rc.aspect = camera.aspect;
    rc.near = camera.near;
    rc.far = Math.min(camera.far, 260);
    rc.position.set(this._pos.x, -this._pos.y, this._pos.z);
    rc.up.set(0, 1, 0);
    rc.lookAt(this._tgt.x, -this._tgt.y, this._tgt.z);
    rc.updateProjectionMatrix();
    rc.updateMatrixWorld(true);

    this.vpMatrix.multiplyMatrices(rc.projectionMatrix, rc.matrixWorldInverse);

    const prevVis = [];
    for (let i = 0; i < hiddenObjects.length; i++) {
      const obj = hiddenObjects[i];
      if (!obj) { prevVis.push(false); continue; }
      prevVis.push(obj.visible);
      obj.visible = false;
    }

    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevShadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, rc);
    r.setRenderTarget(prevTarget);
    r.shadowMap.autoUpdate = prevShadowAuto;

    for (let i = 0; i < hiddenObjects.length; i++) {
      const obj = hiddenObjects[i];
      if (obj) obj.visible = prevVis[i];
    }

    return true;
  }

  dispose() {
    if (this.rt) {
      this.rt.dispose();
      this.rt = null;
    }
  }
}
