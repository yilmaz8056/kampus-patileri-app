// Mesh Decal Sistemi (Islak Pati İzleri, Ağaç Altı Yaprak/Yosun Halısı, Çatlaklar, BUHAY Afişleri) + Near-Field Clipmap Çim
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { isMobileDevice } from './rendererBackend.js';
import { makeCanvas, canvasTexture, mulberry32, signTexture } from '../textures.js';
import { WORLD_SIZE } from '../world.js';

function pawDecalTexture() {
  const cv = makeCanvas(64, 64);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(18, 22, 26, 0.72)';
  ctx.beginPath(); ctx.ellipse(32, 42, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy] of [[18, 24], [27, 17], [37, 17], [46, 24]]) {
    ctx.beginPath(); ctx.ellipse(dx, dy, 5.2, 6.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  return canvasTexture(cv, { aniso: 2 });
}

function leafCarpetTexture() {
  const cv = makeCanvas(256, 256);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const r = mulberry32(4801);
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  g.addColorStop(0, 'rgba(34, 48, 22, 0.56)');
  g.addColorStop(0.55, 'rgba(64, 48, 26, 0.36)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const cols = ['#8c5425', '#a66b28', '#6b4220', '#485928', '#c48636'];
  for (let i = 0; i < 65; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 102;
    ctx.save();
    ctx.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    ctx.rotate(r() * Math.PI * 2);
    ctx.fillStyle = cols[(r() * cols.length) | 0];
    ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.ellipse(0, 0, 7 + r() * 6, 3.5 + r() * 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return canvasTexture(cv, { aniso: 4 });
}

function crackDecalTexture() {
  const cv = makeCanvas(128, 128);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const r = mulberry32(4802);
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.42)';
  ctx.lineWidth = 2.0;
  for (let b = 0; b < 3; b++) {
    ctx.beginPath();
    let x = 64, y = 64;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += Math.cos(b * 2.1 + (r() - 0.5) * 0.8) * 14;
      y += Math.sin(b * 2.1 + (r() - 0.5) * 0.8) * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvasTexture(cv, { aniso: 2 });
}

export class DecalSystem {
  constructor(scene) {
    this.scene = scene;
    this.paws = [];
    this._pawCursor = 0;
    this._staticBuilt = false;
    this._pawGeo = new THREE.PlaneGeometry(0.16, 0.18).rotateX(-Math.PI / 2);
    this._pawTex = pawDecalTexture();
    const MAX_PAWS = 48;
    for (let i = 0; i < MAX_PAWS; i++) {
      const m = new THREE.Mesh(
        this._pawGeo,
        new THREE.MeshBasicMaterial({
          map: this._pawTex, transparent: true, opacity: 0,
          depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
        })
      );
      m.visible = false;
      m.userData.aoSkip = true;
      scene.add(m);
      this.paws.push({ m, life: 0, maxLife: 14 });
    }
  }

  addPawPrint(x, y, z, yaw, sideOffset = 0.08) {
    const slot = this.paws[this._pawCursor % this.paws.length];
    this._pawCursor++;
    const sign = this._pawCursor % 2 === 0 ? 1 : -1;
    const rx = Math.cos(yaw) * sideOffset * sign;
    const rz = -Math.sin(yaw) * sideOffset * sign;
    slot.m.position.set(x + rx, y + 0.022, z + rz);
    slot.m.rotation.y = yaw;
    slot.m.visible = true;
    slot.life = slot.maxLife;
    slot.m.material.opacity = 0.62;
  }

  buildStaticDecals(world) {
    if (this._staticBuilt) return;
    this._staticBuilt = true;
    const r = mulberry32(4809);

    // 1) Ağaç dipleri: doğal yaprak döküntüsü & kök yosunu decal halısı
    const trunks = world.treeTrunks || [];
    if (trunks.length) {
      const cGeo = new THREE.PlaneGeometry(2.8, 2.8).rotateX(-Math.PI / 2);
      const cMat = new THREE.MeshStandardMaterial({
        map: leafCarpetTexture(),
        transparent: true,
        depthWrite: false,
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -1
      });
      const mesh = new THREE.InstancedMesh(cGeo, cMat, trunks.length);
      mesh.receiveShadow = true;
      mesh.userData.aoSkip = true;
      const d = new THREE.Object3D();
      for (let i = 0; i < trunks.length; i++) {
        const t = trunks[i];
        d.position.set(t.x, 0.018, t.z);
        d.rotation.set(0, r() * Math.PI * 2, 0);
        const s = 0.78 + Math.min(1.4, t.r * 2.2);
        d.scale.set(s, 1, s);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
    }

    // 2) Meydan granit çatlak mikro decal'leri
    const crackGeo = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2);
    const crackMat = new THREE.MeshBasicMaterial({
      map: crackDecalTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const cracks = [];
    for (let i = 0; i < 24; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 2.5 + r() * 9.5;
      cracks.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
    }
    for (let i = 0; i < 10; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 2.2 + r() * 6.2;
      cracks.push([67 + Math.cos(ang) * rad, 61 + Math.sin(ang) * rad]);
    }
    const crMesh = new THREE.InstancedMesh(crackGeo, crackMat, cracks.length);
    crMesh.userData.aoSkip = true;
    const dd = new THREE.Object3D();
    for (let i = 0; i < cracks.length; i++) {
      dd.position.set(cracks[i][0], 0.016, cracks[i][1]);
      dd.rotation.set(0, r() * Math.PI * 2, 0);
      const s = 0.65 + r() * 0.7;
      dd.scale.set(s, 1, s);
      dd.updateMatrix();
      crMesh.setMatrixAt(i, dd.matrix);
    }
    crMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(crMesh);

    // 3) Kütüphane ve Yemekhane avlularında net BUHAY duyuru panosu afişleri
    const posterSpecs = [
      { x: -19.2, y: 1.85, z: -24.5, ry: Math.PI / 2, t1: 'BUHAY', t2: 'MAMA DESTEK', col: '#d97236' },
      { x: -33.2, y: 1.85, z: 58.2, ry: Math.PI / 2, t1: 'PATİ EVİ', t2: 'SU & MAMA', col: '#2563eb' }
    ];
    for (const ps of posterSpecs) {
      const pTex = signTexture(ps.t1, ps.t2, ps.col, { aspect: 1.25 });
      const pm = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.76),
        new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1 })
      );
      pm.position.set(ps.x, ps.y, ps.z);
      pm.rotation.y = ps.ry;
      this.scene.add(pm);
    }
  }

  reset() {
    this._pawCursor = 0;
    for (const p of this.paws) {
      p.life = 0;
      p.m.visible = false;
      p.m.material.opacity = 0;
    }
  }

  update(dt) {
    for (const p of this.paws) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.m.visible = false;
        p.m.material.opacity = 0;
      } else {
        p.m.material.opacity = Math.min(0.62, (p.life / p.maxLife) * 0.75);
      }
    }
  }
}

// ---------- Kamera Odaklı 10.000 İnce Near-Field Clipmap Çim (Sıfır CPU Döngüsü!) ----------
export class NearFieldGrass {
  constructor(scene, world, grassUniforms) {
    this.scene = scene;
    this.world = world;
    this.maxCount = 10000;
    const SPAN = 16.0;

    // 3 bıçaklı ince mikro çim kümesi
    const pos = [];
    const norm = [];
    const addFine = (ox, oz, ang, h, lean) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pt = (lx, ly, lz) => [ox + lx * ca - lz * sa, ly, oz + lx * sa + lz * ca];
      const w0 = 0.014, w1 = 0.007;
      const n = [-sa * 0.2, 0.96, ca * 0.2];
      pos.push(...pt(-w0, 0, 0), ...pt(w0, 0, 0), ...pt(-w1, h * 0.55, lean * 0.35));
      pos.push(...pt(w0, 0, 0), ...pt(w1, h * 0.55, lean * 0.35), ...pt(-w1, h * 0.55, lean * 0.35));
      pos.push(...pt(-w1, h * 0.55, lean * 0.35), ...pt(w1, h * 0.55, lean * 0.35), ...pt(0, h, lean));
      for (let k = 0; k < 9; k++) norm.push(...n);
    };
    addFine(-0.02, 0.0, 0.2, 0.16, 0.045);
    addFine(0.022, -0.01, 2.3, 0.14, 0.040);
    addFine(0.0, 0.024, 4.4, 0.13, 0.036);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));

    const offsets = new Float32Array(this.maxCount * 3);
    const r = mulberry32(4810);
    for (let i = 0; i < this.maxCount; i++) {
      offsets[i * 3] = (r() - 0.5) * SPAN;
      offsets[i * 3 + 1] = r() * Math.PI * 2;
      offsets[i * 3 + 2] = 0.7 + r() * 0.65;
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));

    const zSeeds = new Float32Array(this.maxCount);
    for (let i = 0; i < this.maxCount; i++) zSeeds[i] = (r() - 0.5) * SPAN;
    g.setAttribute('aOffZ', new THREE.InstancedBufferAttribute(zSeeds, 1));

    this.uniforms = {
      uFocusXZ: { value: new THREE.Vector2(0, 0) },
      uTime: grassUniforms.uTime,
      uPlayer: grassUniforms.uPlayer,
      uSunDir: grassUniforms.uSunDir,
      uLightCol: grassUniforms.uLightCol,
      uAmbCol: grassUniforms.uAmbCol,
      uFogCol: grassUniforms.uFogCol,
      uFogDens: grassUniforms.uFogDens,
      uWetness: grassUniforms.uWetness,
      uNight: grassUniforms.uNight,
      uGrassMask: world.groundUniforms ? world.groundUniforms.uGrassMask : { value: null }
    };

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: this.uniforms,
      vertexShader: `
        attribute vec3 aOffset;
        attribute float aOffZ;
        uniform vec2 uFocusXZ;
        uniform float uTime;
        uniform vec3 uPlayer;
        uniform sampler2D uGrassMask;
        varying float vH, vMask, vDist;
        void main() {
          float span = 16.0;
          vec2 cell = vec2(aOffset.x, aOffZ);
          vec2 wxz = mod(cell - uFocusXZ + span * 0.5, span) - span * 0.5 + uFocusXZ;
          // Yalnızca çim maskesinde (>0.62) çiz; yol/plaza üstündekileri gizle
          vec2 mUv = vec2((wxz.x + ${WORLD_SIZE * 0.5}.0) / ${WORLD_SIZE}.0, 1.0 - (wxz.y + ${WORLD_SIZE * 0.5}.0) / ${WORLD_SIZE}.0);
          float gM = texture2D(uGrassMask, clamp(mUv, 0.0, 1.0)).r;
          vMask = smoothstep(0.62, 0.85, gM);
          if (vMask < 0.05) {
            gl_Position = vec4(0.0, -2.0, 0.0, 1.0);
            vH = 0.0;
            vDist = 0.0;
            return;
          }
          float ry = aOffset.y;
          float sc = aOffset.z * vMask;
          float ca = cos(ry), sa = sin(ry);
          vec3 p = position * sc;
          vec3 rp = vec3(p.x * ca - p.z * sa, p.y, p.x * sa + p.z * ca);
          vH = clamp(position.y / 0.16, 0.0, 1.0);
          float w = sin(uTime * 2.4 + wxz.x * 0.4 + wxz.y * 0.35) * 0.055 * vH * vH;
          rp.x += w;
          vec2 dp = wxz - uPlayer.xz;
          float pd = length(dp);
          float push = (1.0 - smoothstep(0.15, 0.95, pd)) * (1.0 - smoothstep(0.0, 0.8, uPlayer.y)) * vH;
          if (pd > 0.001) {
            rp.xz += (dp / pd) * push * 0.22;
            rp.y -= push * 0.06;
          }
          vec3 wp = vec3(wxz.x + rp.x, rp.y, wxz.y + rp.z);
          vDist = length(cameraPosition - wp);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uLightCol, uAmbCol, uFogCol;
        uniform float uFogDens, uWetness, uNight;
        varying float vH, vMask, vDist;
        void main() {
          if (vMask < 0.05) discard;
          vec3 baseC = mix(vec3(0.09, 0.17, 0.06), vec3(0.24, 0.38, 0.14), vH);
          vec3 col = baseC * (uAmbCol * mix(0.75, 0.38, uNight) + uLightCol * 0.55) * mix(1.0, 0.28, uNight);
          col *= mix(1.0, 0.84, uWetness);
          float fogF = 1.0 - exp(-pow(vDist * uFogDens, 2.0));
          col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    });

    this.mesh = new THREE.InstancedMesh(g, mat, this.maxCount);
    const id = new THREE.Matrix4();
    for (let i = 0; i < this.maxCount; i++) this.mesh.setMatrixAt(i, id);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.aoSkip = true;
    scene.add(this.mesh);
  }

  applyQuality(q) {
    const isMob = isMobileDevice();
    const on = !isMob && (q === 'ultra' || q === 'high');
    this.mesh.visible = on;
    if (on) this.mesh.count = q === 'ultra' ? this.maxCount : Math.floor(this.maxCount * 0.55);
  }

  update(focusPos) {
    if (!this.mesh.visible) return;
    this.uniforms.uFocusXZ.value.set(focusPos.x, focusPos.z);
  }
}
