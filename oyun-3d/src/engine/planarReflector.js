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

  applyQuality(quality, batterySaver = false) {
    this.isMobile = Boolean(
      window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900
    );
    if (quality === 'low' || batterySaver || (this.isMobile && quality !== 'ultra')) {
      this.enabled = false;
      this.resolution = 0;
      if (this.rt) {
        this.rt.dispose();
        this.rt = null;
      }
      return;
    }

    const res = this.isMobile ? 256 : quality === 'ultra' ? 768 : quality === 'high' ? 512 : 320;
    this.enabled = true;
    if (this.rt && this.resolution === res) return;
    if (this.rt) this.rt.dispose();
    this.resolution = res;
    this.rt = new THREE.WebGLRenderTarget(res, res, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: (this.isWebGL2 && !this.isMobile) ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false
    });
  }

  get texture() {
    return this.rt ? this.rt.texture : null;
  }

  render(scene, camera, hiddenObjects = [], wetness = 1.0) {
    if (!this.enabled || !this.rt) return false;
    camera.getWorldPosition(this._pos);
    if (this._pos.y <= 0.08) return false;

    this._frame++;
    // Mobilde kuru havada düzlemsel yansıma sahnesini hiç çizme; ıslakken her 3. karede güncelle!
    if (this.isMobile) {
      if (wetness < 0.15) return false;
      if (this._frame % 3 !== 1) return true;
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
