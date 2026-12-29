// Pillar 1: Yüksek Detaylı PBR Asset Hattı (glTF 2.0 / .glb, KTX2/Meshopt kayıt, LOD & Heykelsi Kampüs Donatıları)
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { makeCanvas, canvasTexture, normalFromCanvas } from '../textures.js';

// ---------- Self-contained Binary glTF 2.0 (.glb) Loader + LOD + Decoder Registry ----------
export class AssetPipeline {
  constructor() {
    this.cache = new Map();
    this.decoders = { ktx2: null, meshopt: null };
  }

  registerDecoders({ ktx2 = null, meshopt = null } = {}) {
    if (ktx2) this.decoders.ktx2 = ktx2;
    if (meshopt) this.decoders.meshopt = meshopt;
  }

  getCapabilities() {
    return {
      glb: true,
      lod: true,
      ktx2Header: true,
      ktx2Ready: Boolean(this.decoders.ktx2),
      meshoptReady: Boolean(this.decoders.meshopt)
    };
  }

  enableCompressedTextures(_renderer, { ktx2Loader = null, meshoptDecoder = null } = {}) {
    if (ktx2Loader) this.decoders.ktx2 = ktx2Loader;
    if (meshoptDecoder) this.decoders.meshopt = meshoptDecoder;
  }

  parseKTX2Header(arrayBuffer) {
    const dv = new DataView(arrayBuffer);
    if (dv.byteLength < 80) return { valid: false, reason: 'KTX2 başlık boyutu yetersiz' };
    const sig = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
    for (let i = 0; i < sig.length; i++) {
      if (dv.getUint8(i) !== sig[i]) return { valid: false, reason: 'KTX2 imza uyuşmazlığı' };
    }
    return {
      valid: true,
      vkFormat: dv.getUint32(12, true),
      pixelWidth: dv.getUint32(20, true),
      pixelHeight: dv.getUint32(24, true),
      levelCount: dv.getUint32(40, true),
      supercompressionScheme: dv.getUint32(44, true)
    };
  }

  async loadPBRMaterialSet({ map = null, normalMap = null, roughnessMap = null, roughness = 0.72, metalness = 0.0 } = {}) {
    const loader = new THREE.TextureLoader();
    const loadTex = (u, srgb) => u ? loader.loadAsync(u).then((t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }) : Promise.resolve(null);
    const [m, n, r] = await Promise.all([loadTex(map, true), loadTex(normalMap, false), loadTex(roughnessMap, false)]);
    return new THREE.MeshStandardMaterial({ map: m, normalMap: n, roughnessMap: r, roughness, metalness });
  }

  createLODGroup(levels = []) {
    const lod = new THREE.LOD();
    for (const lvl of levels) {
      if (lvl && lvl.object) lod.addLevel(lvl.object, lvl.distance || 0);
    }
    return lod;
  }

  async loadGLB(url) {
    if (this.cache.has(url)) return this.cache.get(url).clone(true);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GLB yüklenemedi (${res.status}): ${url}`);
    const buf = await res.arrayBuffer();
    const group = this.parseGLB(buf);
    this.cache.set(url, group);
    return group.clone(true);
  }

  parseGLB(arrayBuffer) {
    const dv = new DataView(arrayBuffer);
    if (dv.byteLength < 20) throw new Error('Geçersiz GLB başlığı');
    const magic = dv.getUint32(0, true);
    if (magic !== 0x46546c67) throw new Error('GLB magic eşleşmedi');
    const version = dv.getUint32(4, true);
    if (version !== 2) throw new Error(`Desteklenmeyen glTF sürümü: ${version}`);

    let offset = 12;
    let gltf = null;
    let bin = null;
    while (offset + 8 <= dv.byteLength) {
      const chunkLen = dv.getUint32(offset, true);
      const chunkType = dv.getUint32(offset + 4, true);
      offset += 8;
      if (chunkType === 0x4e4f534a) {
        const jsonBytes = new Uint8Array(arrayBuffer, offset, chunkLen);
        gltf = JSON.parse(new TextDecoder().decode(jsonBytes));
      } else if (chunkType === 0x004e4942) {
        bin = arrayBuffer.slice(offset, offset + chunkLen);
      }
      offset += chunkLen;
    }
    if (!gltf) throw new Error('GLB JSON bloğu bulunamadı');

    const compTypeMap = {
      5120: Int8Array,
      5121: Uint8Array,
      5122: Int16Array,
      5123: Uint16Array,
      5125: Uint32Array,
      5126: Float32Array
    };
    const itemSizeMap = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

    const readAccessor = (idx) => {
      const acc = gltf.accessors?.[idx];
      if (!acc || !bin) return null;
      const bv = gltf.bufferViews[acc.bufferView];
      const T = compTypeMap[acc.componentType];
      if (!T) return null;
      const itemSize = itemSizeMap[acc.type] || 1;
      const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const count = acc.count * itemSize;
      return { array: new T(bin, byteOffset, count), itemSize, count: acc.count };
    };

    const mats = (gltf.materials || []).map((m) => {
      const pbr = m.pbrMetallicRoughness || {};
      const bc = pbr.baseColorFactor || [1, 1, 1, 1];
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(bc[0], bc[1], bc[2]),
        roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.72,
        metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.0,
        transparent: m.alphaMode === 'BLEND',
        opacity: bc[3] !== undefined ? bc[3] : 1.0,
        side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide
      });
    });

    const buildNode = (nodeIdx) => {
      const node = gltf.nodes?.[nodeIdx];
      const obj = new THREE.Group();
      if (!node) return obj;
      if (node.name) obj.name = node.name;
      if (node.translation) obj.position.fromArray(node.translation);
      if (node.rotation) obj.quaternion.fromArray(node.rotation);
      if (node.scale) obj.scale.fromArray(node.scale);
      if (node.mesh !== undefined && gltf.meshes?.[node.mesh]) {
        const meshDef = gltf.meshes[node.mesh];
        for (const prim of meshDef.primitives || []) {
          const geo = new THREE.BufferGeometry();
          const attrs = prim.attributes || {};
          const pos = attrs.POSITION !== undefined ? readAccessor(attrs.POSITION) : null;
          if (!pos) continue;
          geo.setAttribute('position', new THREE.BufferAttribute(pos.array, pos.itemSize));
          const norm = attrs.NORMAL !== undefined ? readAccessor(attrs.NORMAL) : null;
          if (norm) geo.setAttribute('normal', new THREE.BufferAttribute(norm.array, norm.itemSize));
          const uv = attrs.TEXCOORD_0 !== undefined ? readAccessor(attrs.TEXCOORD_0) : null;
          if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv.array, uv.itemSize));
          if (prim.indices !== undefined) {
            const ind = readAccessor(prim.indices);
            if (ind) geo.setIndex(new THREE.BufferAttribute(ind.array, 1));
          }
          if (!norm) geo.computeVertexNormals();
          const mat = prim.material !== undefined && mats[prim.material]
            ? mats[prim.material]
            : new THREE.MeshStandardMaterial({ color: '#cccccc', roughness: 0.72 });
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = true;
          m.receiveShadow = true;
          obj.add(m);
        }
      }
      if (node.children) {
        for (const ci of node.children) obj.add(buildNode(ci));
      }
      return obj;
    };

    const root = new THREE.Group();
    const sceneIdx = gltf.scene || 0;
    const sc = gltf.scenes?.[sceneIdx];
    if (sc && sc.nodes) {
      for (const ni of sc.nodes) root.add(buildNode(ni));
    }
    return root;
  }
}

// ---------- Asenkron PBR + KTX2 + GLB Asset Streamer ----------
export class AssetStreamer {
  constructor(pipeline = null) {
    this.pipeline = pipeline || new AssetPipeline();
    this.loadedModels = 0;
    this.loadedTextures = 0;
    this.ktx2Verified = false;
    this.models = {};
    this.textures = {};
  }

  async _loadTex(url, isSrgb = false) {
    const loader = new THREE.TextureLoader();
    const tex = await loader.loadAsync(url);
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    this.loadedTextures++;
    return tex;
  }

  async streamCampusAssets(basePath = './assets') {
    const modelFiles = {
      fountain: `${basePath}/models/bosphorus_fountain.glb`,
      simitCart: `${basePath}/models/simit_cart.glb`,
      benchLod0: `${basePath}/models/campus_bench_lod0.glb`,
      benchLod1: `${basePath}/models/campus_bench_lod1.glb`,
      catStatue: `${basePath}/models/campus_cat_statue.glb`
    };
    const modelJobs = Object.entries(modelFiles).map(async ([k, url]) => {
      try {
        this.models[k] = await this.pipeline.loadGLB(url);
        this.loadedModels++;
      } catch {
        // Prosedürel yedek korunur
      }
    });

    const texJobs = [
      this._loadTex(`${basePath}/textures/cobble_albedo.png`, true).then((t) => { this.textures.cobbleAlbedo = t; }).catch(() => {}),
      this._loadTex(`${basePath}/textures/cobble_normal.png`, false).then((t) => { this.textures.cobbleNormal = t; }).catch(() => {}),
      this._loadTex(`${basePath}/textures/cobble_orm.png`, false).then((t) => { this.textures.cobbleOrm = t; }).catch(() => {}),
      this._loadTex(`${basePath}/textures/limestone_albedo.png`, true).then((t) => { this.textures.limestoneAlbedo = t; }).catch(() => {}),
      this._loadTex(`${basePath}/textures/limestone_normal.png`, false).then((t) => { this.textures.limestoneNormal = t; }).catch(() => {}),
      this._loadTex(`${basePath}/textures/limestone_orm.png`, false).then((t) => { this.textures.limestoneOrm = t; }).catch(() => {})
    ];

    const ktxJob = fetch(`${basePath}/textures/bosphorus_cobble.ktx2`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return;
        const hdr = this.pipeline.parseKTX2Header(buf);
        this.ktx2Verified = Boolean(hdr && hdr.valid && hdr.pixelWidth >= 64);
      })
      .catch(() => {});

    await Promise.all([...modelJobs, ...texJobs, ktxJob]);
    return {
      loadedModels: this.loadedModels,
      loadedTextures: this.loadedTextures,
      ktx2Verified: this.ktx2Verified,
      models: this.models,
      textures: this.textures
    };
  }
}

// ---------- Paylaşılan Prosedürel Detay Dokuları (Plaka, Mazgal, Rögar Kapağı) ----------
let _plateTex = null;
let _shuttlePlateTex = null;
let _shuttleSignTex = null;
let _grateMat = null;
let _manholeMat = null;

function makePlateTexture(text = '34 BU 1863') {
  const cv = makeCanvas(256, 64);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f2f3f5';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1844a0';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR', 16, 42);
  ctx.strokeStyle = '#1b1f26';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#14171d';
  ctx.font = 'bold 31px monospace';
  ctx.fillText(text, 144, 34);
  return canvasTexture(cv, { aniso: 4 });
}

export function licensePlateTexture(text = '34 BU 1863') {
  if (text === '34 BU 1863') {
    if (!_plateTex) _plateTex = makePlateTexture(text);
    return _plateTex;
  }
  if (!_shuttlePlateTex) _shuttlePlateTex = makePlateTexture(text);
  return _shuttlePlateTex;
}

function shuttleDestTexture() {
  if (_shuttleSignTex) return _shuttleSignTex;
  const cv = makeCanvas(512, 80);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, 512, 80);
  ctx.fillStyle = '#ffb238';
  ctx.font = 'bold 40px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KUZEY • GÜNEY', 256, 41);
  _shuttleSignTex = canvasTexture(cv, { aniso: 4 });
  return _shuttleSignTex;
}

function getGrateMaterial() {
  if (_grateMat) return _grateMat;
  const cv = makeCanvas(256, 160);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#2e3338';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#485059';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 148);
  for (let i = 0; i < 9; i++) {
    const x = 22 + i * 24;
    ctx.fillStyle = '#0d1014';
    ctx.fillRect(x, 20, 14, 120);
    ctx.fillStyle = '#3d454d';
    ctx.fillRect(x - 3, 20, 2, 120);
  }
  const norm = normalFromCanvas(cv, { strength: 2.2 });
  _grateMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(cv, { aniso: 4 }),
    normalMap: norm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.62,
    metalness: 0.78
  });
  return _grateMat;
}

function getManholeMaterial() {
  if (_manholeMat) return _manholeMat;
  const cv = makeCanvas(256, 256);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#31353a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#4c525a';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#202429';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#434a52';
  for (let y = 44; y < 212; y += 20) {
    for (let x = 44; x < 212; x += 20) {
      if (Math.hypot(x - 128, y - 128) < 88) {
        ctx.fillRect(x - 4, y - 4, 8, 8);
      }
    }
  }
  ctx.fillStyle = '#1b1f24';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1863', 128, 128);
  const norm = normalFromCanvas(cv, { strength: 2.0 });
  _manholeMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(cv, { aniso: 4 }),
    normalMap: norm,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.58,
    metalness: 0.72
  });
  return _manholeMat;
}

// ---------- Heykelsi Boğaziçi Bank Geometrileri (S-kıvrımlı döküm demir ayak + pahlı teak çıta + pirinç cıvata) ----------
export function createSculptedBenchGeos() {
  const fShape = new THREE.Shape();
  fShape.moveTo(-0.27, 0.0);
  fShape.lineTo(-0.18, 0.0);
  fShape.quadraticCurveTo(-0.16, 0.34, -0.06, 0.44);
  fShape.lineTo(0.16, 0.44);
  fShape.quadraticCurveTo(0.22, 0.34, 0.24, 0.0);
  fShape.lineTo(0.31, 0.0);
  fShape.quadraticCurveTo(0.28, 0.46, 0.23, 0.68);
  fShape.quadraticCurveTo(0.21, 0.75, 0.14, 0.73);
  fShape.lineTo(-0.22, 0.68);
  fShape.quadraticCurveTo(-0.30, 0.78, -0.37, 1.04);
  fShape.lineTo(-0.43, 1.02);
  fShape.quadraticCurveTo(-0.34, 0.68, -0.26, 0.42);
  fShape.closePath();

  const frameG = new THREE.ExtrudeGeometry(fShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 2
  });
  frameG.translate(0, 0, -0.0275);
  frameG.rotateY(-Math.PI / 2); // +Z ön, +Y yukarı, X kalınlık

  const sShape = new THREE.Shape();
  sShape.moveTo(-0.97, -0.024);
  sShape.lineTo(0.97, -0.024);
  sShape.lineTo(0.97, 0.024);
  sShape.lineTo(-0.97, 0.024);
  sShape.closePath();
  const seatSlatG = new THREE.ExtrudeGeometry(sShape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  seatSlatG.translate(0, 0, -0.0625);

  const bShape = new THREE.Shape();
  bShape.moveTo(-0.97, -0.072);
  bShape.lineTo(0.97, -0.072);
  bShape.lineTo(0.97, 0.072);
  bShape.lineTo(-0.97, 0.072);
  bShape.closePath();
  const backSlatG = new THREE.ExtrudeGeometry(bShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2
  });
  backSlatG.translate(0, 0, -0.018);

  const boltG = new THREE.CylinderGeometry(0.016, 0.016, 0.018, 6);
  return { frameG, seatSlatG, backSlatG, boltG };
}

// ---------- Viktoryen Altıgen Ferforje Park Feneri Geometrileri ----------
export function createSculptedLampGeos() {
  const plinthPts = [
    new THREE.Vector2(0.00, 0.00),
    new THREE.Vector2(0.24, 0.00),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.19, 0.14),
    new THREE.Vector2(0.19, 0.42),
    new THREE.Vector2(0.21, 0.48),
    new THREE.Vector2(0.14, 0.56),
    new THREE.Vector2(0.13, 0.68),
    new THREE.Vector2(0.105, 0.72)
  ];
  const plinthG = new THREE.LatheGeometry(plinthPts, 8);
  const poleG = new THREE.CylinderGeometry(0.058, 0.105, 3.35, 10);

  const brkPts = [
    new THREE.Vector2(0.058, 0.00),
    new THREE.Vector2(0.105, 0.04),
    new THREE.Vector2(0.085, 0.09),
    new THREE.Vector2(0.17, 0.18),
    new THREE.Vector2(0.25, 0.23),
    new THREE.Vector2(0.20, 0.28)
  ];
  const bracketG = new THREE.LatheGeometry(brkPts, 8);

  const lanternGlassG = new THREE.CylinderGeometry(0.24, 0.165, 0.44, 6);

  const capPts = [
    new THREE.Vector2(0.35, 0.00),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.18, 0.17),
    new THREE.Vector2(0.09, 0.23),
    new THREE.Vector2(0.045, 0.30),
    new THREE.Vector2(0.055, 0.34),
    new THREE.Vector2(0.008, 0.46),
    new THREE.Vector2(0.00, 0.48)
  ];
  const lanternCapG = new THREE.LatheGeometry(capPts, 6);
  const cageRingG = new THREE.TorusGeometry(0.235, 0.015, 6, 6).rotateX(Math.PI / 2);

  return { plinthG, poleG, bracketG, lanternGlassG, lanternCapG, cageRingG };
}

// ---------- Aerodinamik Sedan & Boğaziçi Ring Servis Geometrileri ----------
export function createSculptedCarGeos() {
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.14, 0.04);
  bodyShape.lineTo(2.12, 0.04);
  bodyShape.quadraticCurveTo(2.22, 0.16, 2.18, 0.40);
  bodyShape.quadraticCurveTo(2.12, 0.64, 1.82, 0.70);
  bodyShape.lineTo(0.95, 0.81);
  bodyShape.lineTo(-1.05, 0.81);
  bodyShape.lineTo(-1.86, 0.77);
  bodyShape.quadraticCurveTo(-2.16, 0.70, -2.18, 0.34);
  bodyShape.closePath();

  const sedanBodyG = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3
  });
  sedanBodyG.translate(0, 0, -0.89);
  sedanBodyG.rotateY(-Math.PI / 2);

  const cabShape = new THREE.Shape();
  cabShape.moveTo(-1.34, 0.0);
  cabShape.lineTo(1.06, 0.0);
  cabShape.quadraticCurveTo(0.68, 0.44, 0.40, 0.56);
  cabShape.lineTo(-0.82, 0.57);
  cabShape.quadraticCurveTo(-1.12, 0.45, -1.34, 0.0);
  cabShape.closePath();

  const sedanCabG = new THREE.ExtrudeGeometry(cabShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3
  });
  sedanCabG.translate(0, 0, -0.74);
  sedanCabG.rotateY(-Math.PI / 2);

  const tireG = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 20).rotateZ(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12).rotateZ(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(0.08, 0.08, 0.29, 8).rotateZ(Math.PI / 2);
  const bumperG = new THREE.BoxGeometry(1.90, 0.20, 0.22);
  const grilleG = new THREE.BoxGeometry(0.96, 0.19, 0.06);
  const mirrorG = new THREE.BoxGeometry(0.23, 0.11, 0.15);
  const drlG = new THREE.BoxGeometry(0.42, 0.058, 0.055);
  const chromeTrimG = new THREE.BoxGeometry(1.56, 0.036, 1.92);
  const plateG = new THREE.PlaneGeometry(0.54, 0.13);
  const plateMat = new THREE.MeshStandardMaterial({
    map: licensePlateTexture('34 BU 1863'),
    roughness: 0.40,
    metalness: 0.15
  });

  return {
    sedanBodyG, sedanCabG, tireG, rimG, hubG, bumperG, grilleG, mirrorG,
    drlG, chromeTrimG, plateG, plateMat
  };
}

let _sharedCarGeos = null;
function getCarGeos() {
  if (!_sharedCarGeos) _sharedCarGeos = createSculptedCarGeos();
  return _sharedCarGeos;
}

export function buildSculptedShuttle(grp, sp, bodyMat, glassMat, rimMat, tireMat, headMat, brakeMat, beamMat) {
  const cg = getCarGeos();
  const sShape = new THREE.Shape();
  const hl = sp.len * 0.5;
  sShape.moveTo(-hl, 0.06);
  sShape.lineTo(hl, 0.06);
  sShape.quadraticCurveTo(hl + 0.10, 0.55, hl - 0.08, 1.38);
  sShape.quadraticCurveTo(hl - 0.16, 1.66, hl - 0.46, 1.68);
  sShape.lineTo(-hl + 0.28, 1.68);
  sShape.quadraticCurveTo(-hl, 1.66, -hl - 0.04, 1.25);
  sShape.closePath();
  const sBodyG = new THREE.ExtrudeGeometry(sShape, {
    depth: sp.w - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  sBodyG.translate(0, 0, -(sp.w - 0.14) * 0.5);
  sBodyG.rotateY(-Math.PI / 2);

  const hull = new THREE.Mesh(sBodyG, bodyMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  hull.receiveShadow = true;
  grp.add(hull);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(sp.w + 0.04, 0.20, sp.len - 0.08),
    new THREE.MeshStandardMaterial({ color: sp.stripe || '#e86f2c', roughness: 0.40 })
  );
  stripe.position.y = 0.88;
  grp.add(stripe);

  const ws = new THREE.Mesh(new THREE.BoxGeometry(sp.w - 0.18, 0.64, 0.10), glassMat);
  ws.position.set(0, 1.46, hl + 0.02);
  ws.rotation.x = -0.14;
  grp.add(ws);

  const sideW = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.04, 0.56, sp.len - 1.15), glassMat);
  sideW.position.set(0, 1.44, -0.12);
  grp.add(sideW);

  const mullionMat = new THREE.MeshStandardMaterial({ color: '#1b2128', roughness: 0.5 });
  for (let mz = -1.4; mz <= 1.2; mz += 0.88) {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.06, 0.58, 0.07), mullionMat);
    mull.position.set(0, 1.44, mz);
    grp.add(mull);
  }

  // Tavan HVAC kliması ve şık ön ızgara
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.20, 1.85), bodyMat);
  hvac.position.set(0, 2.08, -0.25);
  hvac.castShadow = true;
  grp.add(hvac);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 0.06), rimMat);
  grille.position.set(0, 0.62, hl + 0.06);
  grp.add(grille);

  for (const sx of [-sp.w * 0.52, sp.w * 0.52]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.12), mullionMat);
    mir.position.set(sx, 1.40, hl - 0.35);
    grp.add(mir);
  }

  const plate = new THREE.Mesh(
    cg.plateG,
    new THREE.MeshStandardMaterial({ map: licensePlateTexture('34 BU 01'), roughness: 0.4 })
  );
  plate.position.set(0, 0.44, hl + 0.08);
  grp.add(plate);

  const ledMat = new THREE.MeshStandardMaterial({
    map: shuttleDestTexture(),
    emissiveMap: shuttleDestTexture(),
    color: '#ffcf70',
    emissive: '#ffaa38',
    emissiveIntensity: 1.05,
    roughness: 0.22
  });
  const ledBar = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.19), ledMat);
  ledBar.position.set(0, 1.84, hl - 0.02);
  grp.add(ledBar);

  const wheels = [];
  const wzOff = 1.55;
  const wxOff = sp.w * 0.48;
  for (const [wx, wz] of [[-wxOff, -wzOff], [wxOff, -wzOff], [-wxOff, wzOff], [wxOff, wzOff]]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.35, wz);
    wg.add(new THREE.Mesh(cg.tireG, tireMat), new THREE.Mesh(cg.rimG, rimMat), new THREE.Mesh(cg.hubG, mullionMat));
    grp.add(wg);
    wheels.push(wg);
  }

  const lightG = new THREE.BoxGeometry(0.38, 0.13, 0.08);
  const coneG = new THREE.ConeGeometry(1.15, 5.2, 12, 1, true).rotateX(-Math.PI / 2);
  for (const lx of [-sp.w * 0.34, sp.w * 0.34]) {
    const hlM = new THREE.Mesh(lightG, headMat);
    hlM.position.set(lx, 0.72, hl + 0.06);
    grp.add(hlM);
    const tlM = new THREE.Mesh(lightG, brakeMat);
    tlM.position.set(lx, 0.78, -hl - 0.04);
    grp.add(tlM);
    const beam = new THREE.Mesh(coneG, beamMat);
    beam.position.set(lx, 0.52, hl + 2.65);
    grp.add(beam);
  }
  return { wheels, shuttleLedMat: ledMat };
}

export function buildSculptedMovingSedan(grp, sp, bodyMat, glassMat, rimMat, tireMat, headMat, brakeMat, beamMat) {
  const cg = getCarGeos();
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1c2026', roughness: 0.62, metalness: 0.30 });

  const body = new THREE.Mesh(cg.sedanBodyG, bodyMat);
  body.position.y = 0.26;
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  const cab = new THREE.Mesh(cg.sedanCabG, glassMat);
  cab.position.set(0, 1.07, -0.08);
  cab.castShadow = true;
  grp.add(cab);

  const cTrim = new THREE.Mesh(cg.chromeTrimG, rimMat);
  cTrim.position.set(0, 1.08, -0.10);
  grp.add(cTrim);

  const bF = new THREE.Mesh(cg.bumperG, trimMat); bF.position.set(0, 0.38, 2.14); grp.add(bF);
  const bR = new THREE.Mesh(cg.bumperG, trimMat); bR.position.set(0, 0.40, -2.14); grp.add(bR);
  const grille = new THREE.Mesh(cg.grilleG, rimMat); grille.position.set(0, 0.62, 2.20); grp.add(grille);

  for (const sx of [-0.95, 0.95]) {
    const mir = new THREE.Mesh(cg.mirrorG, bodyMat);
    mir.position.set(sx, 1.14, 0.66);
    grp.add(mir);
  }
  const plateF = new THREE.Mesh(cg.plateG, cg.plateMat);
  plateF.position.set(0, 0.40, 2.26);
  grp.add(plateF);

  const wheels = [];
  for (const [wx, wz] of [[-0.86, -1.36], [0.86, -1.36], [-0.86, 1.36], [0.86, 1.36]]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.34, wz);
    wg.add(new THREE.Mesh(cg.tireG, tireMat), new THREE.Mesh(cg.rimG, rimMat), new THREE.Mesh(cg.hubG, trimMat));
    grp.add(wg);
    wheels.push(wg);
  }

  const coneG = new THREE.ConeGeometry(1.15, 5.2, 12, 1, true).rotateX(-Math.PI / 2);
  for (const lx of [-0.62, 0.62]) {
    const hlM = new THREE.Mesh(cg.drlG, headMat);
    hlM.position.set(lx, 0.72, 2.20);
    grp.add(hlM);
    const tlM = new THREE.Mesh(cg.drlG, brakeMat);
    tlM.position.set(lx, 0.80, -2.20);
    grp.add(tlM);
    const beam = new THREE.Mesh(coneG, beamMat);
    beam.position.set(lx, 0.52, sp.len / 2 + 2.65);
    grp.add(beam);
  }
  return { wheels };
}

// ---------- Sokak Mikro Donatıları (Mazgal, Rögar Kapağı, Güney Meydan Granit Bordür) ----------
export function buildStreetMicroFurniture(world, _metalMat, stoneMat) {
  const grateG = new THREE.BoxGeometry(0.58, 0.020, 0.36);
  const grateMat = getGrateMaterial();
  const gratePts = [
    [12.1, 0, 0], [-12.1, 0, 0], [0, 12.1, Math.PI / 2], [0, -12.1, Math.PI / 2],
    [28, -44.2, 0], [42, -44.2, 0], [56, -44.2, 0], [65, -49.8, 0],
    [32, -71.2, 0], [48, -71.2, 0], [64, -71.2, 0],
    [25, -49.8, 0], [-20, 32, 0.6], [-32, 48, 0.5], [-18, -18, 0.8],
    [82.5, -24, Math.PI / 2], [82.5, 0, Math.PI / 2], [82.5, 24, Math.PI / 2],
    [60, 56, 0.4], [74, 56, -0.4], [67, 69.5, 0], [67, 52.5, 0],
    [61, 86, Math.PI / 2], [73, 86, Math.PI / 2], [44, 62, 0], [-64, 52, 0]
  ];
  for (const [gx, gz, ry] of gratePts) {
    if (world.physics.topAt(gx, gz) > 0.05) continue;
    world.inst('stormGrate', grateG, grateMat, world.M(gx, 0.012, gz, ry), { cast: false, receive: true });
  }

  const manG = new THREE.CylinderGeometry(0.36, 0.37, 0.022, 16);
  const manMat = getManholeMaterial();
  const manPts = [
    [-4.5, 5.2], [5.4, -4.8], [16, -24], [-18, 12], [-28, -14],
    [38, -47], [58, -47], [48, -62], [68, -60],
    [67, 61.5], [67, 78], [58, 71], [84, 10], [-36, 58]
  ];
  for (const [mx, mz] of manPts) {
    if (world.physics.topAt(mx, mz) > 0.05) continue;
    world.inst('manhole', manG, manMat, world.M(mx, 0.013, mz), { cast: false, receive: true });
  }

  // Güney Meydan (67, 61) pahlı granit bordür halkası (yalnızca çim kenarlarında!)
  const curbG = new THREE.BoxGeometry(1.12, 0.10, 0.26);
  for (let ci = 0; ci < 48; ci++) {
    const a = (ci / 48) * Math.PI * 2;
    const tx = 67 + Math.cos(a) * 9.65;
    const tz = 61 + Math.sin(a) * 9.65;
    if (!world.isGrass(tx, tz)) continue;
    if (world.physics.topAt(67 + Math.cos(a) * 9.2, 61 + Math.sin(a) * 9.2) > 0.1) continue;
    world.inst('southCurb', curbG, stoneMat, world.M(67 + Math.cos(a) * 9.18, 0.04, 61 + Math.sin(a) * 9.18, -a + Math.PI / 2), { cast: false });
  }
}

// ---------- Heykelsi Sekizgen Boğaziçi Taş Çeşmesi ----------
export function buildSculptedFountain(mats) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.06, 0.16, 8), mats.stepStone || mats.stone);
  base.position.y = 0.08; base.receiveShadow = true; base.castShadow = true; grp.add(base);

  const basinPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.84, 0.0),
    new THREE.Vector2(0.88, 0.42),
    new THREE.Vector2(0.98, 0.50),
    new THREE.Vector2(0.98, 0.60),
    new THREE.Vector2(0.80, 0.60),
    new THREE.Vector2(0.76, 0.44),
    new THREE.Vector2(0.0, 0.44)
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 8), mats.stone);
  basin.position.y = 0.14; basin.castShadow = true; basin.receiveShadow = true; grp.add(basin);

  const waterMat = new THREE.MeshPhysicalMaterial({ color: '#4ea2cc', roughness: 0.04, clearcoat: 1.0, metalness: 0.18, transparent: true, opacity: 0.86 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.77, 16).rotateX(-Math.PI / 2), waterMat);
  water.position.y = 0.588; grp.add(water);

  const pedPts = [
    new THREE.Vector2(0.24, 0.0), new THREE.Vector2(0.21, 0.14), new THREE.Vector2(0.14, 0.36),
    new THREE.Vector2(0.19, 0.62), new THREE.Vector2(0.22, 0.72), new THREE.Vector2(0.16, 0.84),
    new THREE.Vector2(0.08, 0.94), new THREE.Vector2(0.0, 0.98)
  ];
  const ped = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 10), mats.stepStone || mats.stone);
  ped.position.y = 0.44; ped.castShadow = true; grp.add(ped);

  const bronzeMat = new THREE.MeshStandardMaterial({ color: '#9c783c', roughness: 0.30, metalness: 0.86 });
  const spout = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 12, Math.PI * 0.75), bronzeMat);
  spout.position.set(0, 1.02, 0.14); spout.rotation.y = Math.PI / 2; grp.add(spout);

  const streamMat = new THREE.MeshBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.58, depthWrite: false });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.046, 0.46, 8, 1, true), streamMat);
  stream.position.set(0, 0.80, 0.14); grp.add(stream);

  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.16, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
  );
  ripple.position.set(0, 0.596, 0.14); grp.add(ripple);

  return { group: grp, stream, ripple };
}

// ---------- Nostaljik Detaylı Boğaziçi Simitçi Arabası ----------
export function buildSculptedSimitCart(mats) {
  const grp = new THREE.Group();
  const redMat = new THREE.MeshPhysicalMaterial({ color: '#9e2620', roughness: 0.30, metalness: 0.22, clearcoat: 0.7 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.24, metalness: 0.90 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#e6f2f8', transparent: true, opacity: 0.34, roughness: 0.05, clearcoat: 1.0 });
  const simitMat = new THREE.MeshStandardMaterial({ color: '#c47b2b', roughness: 0.82 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, 0.78), redMat);
  body.position.y = 0.62; body.castShadow = true; body.receiveShadow = true; grp.add(body);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.06, 0.88), mats.woodDark || mats.wood);
  counter.position.y = 0.95; counter.castShadow = true; grp.add(counter);

  const showcase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.54, 0.68), glassMat);
  showcase.position.y = 1.25; showcase.userData.aoSkip = true; grp.add(showcase);

  for (const sx of [-0.63, 0.63]) {
    for (const sz of [-0.34, 0.34]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.05, 8), brassMat);
      post.position.set(sx, 1.48, sz); post.castShadow = true; grp.add(post);
    }
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 0.98), redMat);
  roof.position.y = 2.02; roof.castShadow = true; grp.add(roof);
  const creamTrim = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.65 });
  for (let i = -3; i <= 3; i++) {
    const val = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.00), i % 2 === 0 ? creamTrim : redMat);
    val.position.set(i * 0.21, 1.94, 0); grp.add(val);
  }

  // Bireysel susamlı simit kuleleri
  const simitG = new THREE.TorusGeometry(0.085, 0.024, 7, 14).rotateX(Math.PI / 2);
  for (const [tx, tz, cnt] of [[-0.36, 0.05, 5], [0, -0.06, 6], [0.36, 0.04, 4]]) {
    for (let k = 0; k < cnt; k++) {
      const sm = new THREE.Mesh(simitG, simitMat);
      sm.position.set(tx, 1.01 + k * 0.042, tz);
      grp.add(sm);
    }
  }

  // İki telli ahşap tekerlek
  const wheelG = new THREE.TorusGeometry(0.32, 0.036, 8, 18).rotateY(Math.PI / 2);
  const spokeG = new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6);
  for (const wx of [-0.74, 0.74]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.34, 0);
    wg.add(new THREE.Mesh(wheelG, brassMat));
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(spokeG, mats.woodDark || mats.wood);
      sp.rotation.x = (s / 4) * Math.PI;
      wg.add(sp);
    }
    grp.add(wg);
  }
  // Ön ayak destekleri
  for (const fx of [-0.52, 0.52]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), mats.metal);
    leg.position.set(fx, 0.16, 0.32); grp.add(leg);
  }
  return grp;
}
