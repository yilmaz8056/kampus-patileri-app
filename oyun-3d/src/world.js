// Kampüs Patileri 3D — Boğaziçi Kuzey Kampüs (stilize) dünya inşası
import * as THREE from '../vendor/three/build/three.module.min.js';
import { Physics } from './physics.js';
import {
  makeCanvas, canvasTexture, normalFromCanvas, roughnessFromCanvas, mulberry32, stoneTileTexture, brickTexture, woodTexture, roofTileTexture,
  asphaltTexture, concreteTexture, travertineTexture, hedgeTexture, leafSprigTexture, pineBranchTexture, terracottaTexture, alcoveInteriorTexture, kilimMatTexture, simitTexture, pyramidGlassTexture, facadeTextures, glowPoolTexture, lightConeTexture, signTexture, blobShadowTexture,
  southCampusStoneTexture, clockDialTexture, basketballCourtTexture, boGateSignTexture
} from './textures.js';
import { enhancePhotorealMaterial, pbrGlobals } from './engine/pbrMaterials.js';
import { buildArchitectureKit } from './engine/architectureKit.js';
import {
  AssetPipeline,
  createSculptedBenchGeos,
  createSculptedLampGeos,
  createSculptedCarGeos,
  buildStreetMicroFurniture,
  buildSculptedFountain,
  buildSculptedSimitCart
} from './engine/assetPipeline.js';
import { buildBotanicalFlowerBeds } from './engine/botanicalGround.js';
import { DecalSystem } from './engine/decalsAndFlora.js';
import { isMobileDevice } from './engine/rendererBackend.js';

export const WORLD_SIZE = 200;      // kampüs zemini (metre)
const PPM = 10.24;                  // zemin dokusu piksel/metre (2048 / 200)

// ---------- Yerleşim ----------
export const PATHS = [
  [[0, 0], [-20, -20], [-40, -40]],
  [[-20, -20], [-31, -17]],
  [[0, 0], [-30, 10], [-55, 14]],
  [[0, 0], [-20, 35], [-38, 54]],
  [[-38, 54], [-60, 52], [-80, 78], [-92, 81]],
  [[0, 0], [10, 40], [18, 68]],
  [[18, 68], [44, 61]],
  [[0, 0], [26, 16], [30, 22]],
  [[26, 16], [30, 4], [60, 2], [86, 0]],
  [[0, 0], [18, -26], [42, -40]],
  [[0, 0], [-4, -40], [-8, -62]],
  [[86, -46], [86, 46]],
  [[44, 61], [54, 61], [67, 61], [86, 61]],
  [[67, 61], [67, 49]],
  [[67, 61], [67, 90]],
  [[86, 46], [86, 86]]
];
const PATH_W = 4.6;

export const BUILDINGS = [
  { id: 'kutuphane', name: 'Kütüphane', x: -54, z: -50, w: 32, d: 18, h: 10, style: 'modern', roof: 'flat' },
  { id: 'annex', name: 'Kütüphane Eki', x: -33.5, z: -50, w: 9, d: 10, h: 3.4, style: 'stone', roof: 'flat', low: true },
  { id: 'kareblok', name: 'Kare Blok', x: -66, z: 14, w: 20, d: 20, h: 12, style: 'brick', roof: 'flat' },
  { id: 'yemekhane', name: 'Yemekhane', x: -40, z: 66, w: 28, d: 14, h: 8, style: 'stone', roof: 'pitched' },
  { id: 'newhall', name: 'New Hall', x: 18, z: 76, w: 36, d: 12, h: 14, style: 'modern2', roof: 'flat' },
  { id: 'booth', name: 'C Kapı Güvenlik', x: -80, z: 70, w: 3, d: 3, h: 2.6, style: 'booth', roof: 'slab', low: true }
];

export const PIRAMIT = { x: -42, z: -24, base: 12, h: 8 };
export const STEPLER = { x0: 32, x1: 56, z0: 10, z1: 34, steps: 5, stepW: 4.5, stepH: 1.0 };
export const OTOPARK = { x0: 30, x1: 62, z0: -64, z1: -30 };
export const MANZARA_WALL_X = 91;

export class World {
  constructor(scene, quality, onProgress = () => {}) {
    this.scene = scene;
    this.quality = quality;
    this.physics = new Physics();
    this.root = new THREE.Group();
    scene.add(this.root);
    this.cameraBlockers = [];
    this.spawnPoints = [];
    this.fishSpots = [];
    this.catnipSpots = [];
    this.lampPositions = [];
    this.nightMaterials = [];     // {mat, base} emissive yoğunluğu gece artar
    this.carSpots = [];
    this.minimap = { rects: [], paths: PATHS, circles: [] };
    this.rnd = mulberry32(2026);
    this._inst = new Map();
    this.onProgress = onProgress;
    this.assets = new AssetPipeline();
    this.treeTrunks = [];
    this.decals = new DecalSystem(scene);
    this.mats = this._makeMaterials();
  }

  // ---------- Fotogerçekçi PBR Malzemeler (Gerçek Tangent Normal + Roughness!) ----------
  _makeMaterials() {
    const stoneCv = stoneTileTexture();
    const woodCv = woodTexture();
    const roofCv = roofTileTexture();
    const concCv = concreteTexture();
    const brickCv = brickTexture();
    const hedgeCv = hedgeTexture();

    const stoneTex = canvasTexture(stoneCv, { repeat: [1, 1] });
    const stoneNorm = normalFromCanvas(stoneCv, { repeat: [1, 1], strength: 3.0 });
    const stoneRough = roughnessFromCanvas(stoneCv, { repeat: [1, 1], min: 0.44, max: 0.94 });

    const woodTex = canvasTexture(woodCv, { repeat: [1, 1] });
    const woodNorm = normalFromCanvas(woodCv, { repeat: [1, 1], strength: 2.8 });

    const roofTex = canvasTexture(roofCv, { repeat: [6, 3] });
    const roofNorm = normalFromCanvas(roofCv, { repeat: [6, 3], strength: 3.8 });

    const concTex = canvasTexture(concCv, { repeat: [4, 4] });
    const concNorm = normalFromCanvas(concCv, { repeat: [4, 4], strength: 2.0 });

    const brickTex = canvasTexture(brickCv, { repeat: [2, 2] });
    const brickNorm = normalFromCanvas(brickCv, { repeat: [2, 2], strength: 3.2 });

    const hedgeTex = canvasTexture(hedgeCv, { repeat: [3, 1] });
    const hedgeNorm = normalFromCanvas(hedgeCv, { repeat: [3, 1], strength: 3.0 });

    const mats = {
      stone: new THREE.MeshStandardMaterial({ map: stoneTex, normalMap: stoneNorm, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: stoneRough, roughness: 0.92 }),
      stepStone: new THREE.MeshStandardMaterial({
        map: canvasTexture(stoneCv, { repeat: [6, 0.6] }),
        normalMap: normalFromCanvas(stoneCv, { repeat: [6, 0.6], strength: 2.8 }),
        normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.84
      }),
      wood: new THREE.MeshStandardMaterial({ map: woodTex, normalMap: woodNorm, normalScale: new THREE.Vector2(0.95, 0.95), roughness: 0.72 }),
      woodDark: new THREE.MeshStandardMaterial({ color: '#47301e', normalMap: woodNorm, normalScale: new THREE.Vector2(0.90, 0.90), roughness: 0.74 }),
      roof: new THREE.MeshStandardMaterial({ map: roofTex, normalMap: roofNorm, normalScale: new THREE.Vector2(1.12, 1.12), roughness: 0.68 }),
      roofX: new THREE.MeshStandardMaterial({
        map: canvasTexture(roofCv, { repeat: [0.3, 0.3] }),
        normalMap: normalFromCanvas(roofCv, { repeat: [0.3, 0.3], strength: 3.8 }),
        normalScale: new THREE.Vector2(1.12, 1.12), roughness: 0.68
      }),
      concrete: new THREE.MeshStandardMaterial({ map: concTex, normalMap: concNorm, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.88 }),
      roofFlat: new THREE.MeshStandardMaterial({ color: '#78756e', map: concTex, normalMap: concNorm, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9 }),
      brick: new THREE.MeshStandardMaterial({ map: brickTex, normalMap: brickNorm, normalScale: new THREE.Vector2(0.95, 0.95), roughness: 0.86 }),
      metal: new THREE.MeshStandardMaterial({ color: '#21252b', roughness: 0.34, metalness: 0.82 }),
      metalLight: new THREE.MeshStandardMaterial({ color: '#9aa2ad', roughness: 0.26, metalness: 0.88 }),
      hedge: new THREE.MeshStandardMaterial({ map: hedgeTex, normalMap: hedgeNorm, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.94 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#243c4a', roughness: 0.05, metalness: 0.85, clearcoat: 1.0, transparent: true, opacity: 0.84, emissive: '#ffb45e', emissiveIntensity: 0 }),
      white: new THREE.MeshStandardMaterial({ color: '#e3dfd6', roughness: 0.7 }),
      red: new THREE.MeshStandardMaterial({ color: '#9e3828', roughness: 0.58 }),
      orange: new THREE.MeshStandardMaterial({ color: '#d97236', roughness: 0.45 }),
      blue: new THREE.MeshStandardMaterial({ color: '#2d5fa8', roughness: 0.25 }),
      kibble: new THREE.MeshStandardMaterial({ color: '#7a4720', roughness: 0.65 }),
      water: new THREE.MeshPhysicalMaterial({ color: '#6ba8d6', roughness: 0.03, clearcoat: 1.0, metalness: 0.2 }),
      lampHead: new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffcf86', emissiveIntensity: 0.25, roughness: 0.18 }),
      dark: new THREE.MeshStandardMaterial({ color: '#171a1f', roughness: 0.55 })
    };
    enhancePhotorealMaterial(mats.stone, { groundAO: 0.28, macroVar: 0.08, wetDarken: 0.28, wetRough: 0.44, pomAmt: 0.14, microDetail: 0.10 });
    enhancePhotorealMaterial(mats.stepStone, { groundAO: 0.22, macroVar: 0.07, wetDarken: 0.26, wetRough: 0.42, microDetail: 0.09 });
    enhancePhotorealMaterial(mats.wood, { groundAO: 0.22, macroVar: 0.06, wetDarken: 0.22, wetRough: 0.52, microDetail: 0.10 });
    enhancePhotorealMaterial(mats.woodDark, { groundAO: 0.24, macroVar: 0.06, wetDarken: 0.20, wetRough: 0.50, microDetail: 0.10 });
    enhancePhotorealMaterial(mats.roof, { groundAO: 0.0, macroVar: 0.08, wetDarken: 0.24, wetRough: 0.42, roofMoss: 0.24, pomAmt: 0.16, microDetail: 0.08 });
    enhancePhotorealMaterial(mats.roofX, { groundAO: 0.0, macroVar: 0.08, wetDarken: 0.24, wetRough: 0.42, roofMoss: 0.24, pomAmt: 0.16, microDetail: 0.08 });
    enhancePhotorealMaterial(mats.concrete, { groundAO: 0.26, macroVar: 0.08, wetDarken: 0.26, wetRough: 0.46, microDetail: 0.10 });
    enhancePhotorealMaterial(mats.brick, { groundAO: 0.30, macroVar: 0.08, wetDarken: 0.24, wetRough: 0.48, pomAmt: 0.14, microDetail: 0.10 });
    return mats;
  }

  // ---------- Örnekleme yardımcıları ----------
  inst(key, geometry, material, matrix, opts = {}) {
    let e = this._inst.get(key);
    if (!e) {
      e = { geometry, material, matrices: [], colors: [], opts };
      this._inst.set(key, e);
    }
    e.matrices.push(matrix.clone());
    e.colors.push(opts.color ? new THREE.Color(opts.color) : null);
  }

  _flushInstances() {
    const isMob = isMobileDevice();
    const skipCastMob = new Set(['plazaCurb', 'lampPlinth', 'lampAO', 'lampHead', 'lampCap', 'lampCollar', 'bench', 'benchAO', 'hedge']);
    for (const [key, e] of this._inst) {
      const m = new THREE.InstancedMesh(e.geometry, e.material, e.matrices.length);
      e.matrices.forEach((mat, i) => m.setMatrixAt(i, mat));
      if (e.colors.some(Boolean)) e.colors.forEach((c, i) => m.setColorAt(i, c || new THREE.Color('#ffffff')));
      m.castShadow = isMob ? (e.opts.cast !== false && !skipCastMob.has(key)) : (e.opts.cast !== false);
      m.receiveShadow = e.opts.receive !== false;
      m.name = key;
      m.computeBoundingSphere();
      this.root.add(m);
      if (key === 'lampHead') { m.userData.aoSkip = true; this.lampHeads = m; }
    }
    this._inst.clear();
  }

  M(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
    return m;
  }

  // ---------- İnşa ----------
  async build() {
    const steps = [
      ['Zemin ve yollar çiziliyor', () => this._buildGround()],
      ['Binalar yükseliyor', () => this._buildBuildings()],
      ['Piramit ve Stepler', () => { this._buildPiramit(); this._buildStepler(); }],
      ['Otopark ve araçlar', () => this._buildOtopark()],
      ['BUHAY Yuvası kuruluyor', () => this._buildYuva()],
      ['Banklar, lambalar, çitler', () => this._buildProps()],
      ['Manzara terası', () => this._buildManzara()],
      ['Güney Kampüs', () => this._buildSouthCampus()],
      ['Mama noktaları', () => this._buildSpawnPoints()]
    ];
    let i = 0;
    for (const [label, fn] of steps) {
      this.onProgress(label, (i++ / steps.length) * 0.6);
      fn();
      await new Promise((r) => setTimeout(r, 0));
    }
    this._flushInstances();
  }

  // ---------- Zemin ----------
  _buildGround() {
    const isMob = isMobileDevice();
    const S = isMob ? 1024 : 2048;
    const cv = makeCanvas(S, S), ctx = cv.getContext('2d');
    const mask = makeCanvas(512, 512), mctx = mask.getContext('2d');
    const r = this.rnd;
    const toPx = (v) => (v + WORLD_SIZE / 2) * PPM;
    ctx.save();
    if (S !== 2048) ctx.scale(S / 2048, S / 2048);

    // Gerçekçi İstanbul doğa çim tabanı (canlı nemli Boğaziçi çayırı)
    ctx.fillStyle = '#486b32'; ctx.fillRect(0, 0, 2048, 2048);
    const patchN = isMob ? 420 : 1100;
    for (let i = 0; i < patchN; i++) {
      const x = r() * 2048, y = r() * 2048, rad = 22 + r() * 120;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const cols = ['rgba(92,126,58,0.36)', 'rgba(54,84,38,0.34)', 'rgba(104,114,62,0.22)', 'rgba(44,70,32,0.28)'];
      g.addColorStop(0, cols[(r() * cols.length) | 0]); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const speckN = isMob ? 24000 : 110000;
    for (let i = 0; i < speckN; i++) {
      ctx.fillStyle = r() < 0.52 ? 'rgba(30,52,20,0.34)' : 'rgba(126,144,80,0.28)';
      ctx.fillRect(r() * 2048, r() * 2048, 1.4, 2.8);
    }
    mctx.fillStyle = '#fff'; mctx.fillRect(0, 0, 512, 512);
    const mScale = 512 / 2048;

    const paver = ctx.createPattern(stoneTileTexture(), 'repeat');
    const drawPaved = (pathFn, edge = true) => {
      ctx.save();
      if (edge) {
        ctx.strokeStyle = 'rgba(78,72,62,0.45)'; ctx.fillStyle = 'rgba(78,72,62,0.45)';
        pathFn(ctx, 0.28);
      }
      ctx.strokeStyle = paver; ctx.fillStyle = paver;
      pathFn(ctx, 0);
      ctx.restore();
      mctx.save(); mctx.scale(mScale, mScale); mctx.strokeStyle = '#000'; mctx.fillStyle = '#000';
      pathFn(mctx, 0.22); mctx.restore();
    };

    // yollar
    for (const p of PATHS) {
      drawPaved((c, extra) => {
        c.lineWidth = (PATH_W + extra) * PPM; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath();
        p.forEach(([x, z], i) => (i ? c.lineTo(toPx(x), toPx(z)) : c.moveTo(toPx(x), toPx(z))));
        c.stroke();
      });
    }
    // meydan — Radyal yelpaze granit döşeme + traverten vurgu şeritleri + merkez madalyon
    drawPaved((c, extra) => { c.beginPath(); c.arc(toPx(0), toPx(0), (13 + extra) * PPM, 0, Math.PI * 2); c.fill(); });
    {
      const cx0 = toPx(0), cz0 = toPx(0);
      const fanPal = ['#9b9387', '#8b8781', '#a69c8b', '#817e79', '#948b7f', '#7d7a75'];
      const travPal = ['#c2b69f', '#b8ab92', '#cabfa8'];
      const ringStep = 0.58;
      // Derz zemini
      ctx.fillStyle = '#3b3832';
      ctx.beginPath(); ctx.arc(cx0, cz0, 12.8 * PPM, 0, Math.PI * 2); ctx.fill();
      for (let r0 = 0.9; r0 < 12.8; r0 += ringStep) {
        const r1 = Math.min(12.8, r0 + ringStep);
        const rMid = (r0 + r1) * 0.5;
        const isAccent = Math.abs(rMid - 5.5) < 0.34 || Math.abs(rMid - 9.5) < 0.34 || Math.abs(rMid - 12.4) < 0.34;
        const segCount = Math.max(8, Math.floor((Math.PI * 2 * Math.max(rMid, 0.5)) / 0.68));
        const ringIdx = Math.round((r0 - 0.9) / ringStep);
        const angOff = (ringIdx % 2) * (Math.PI / segCount);
        const dAng = (Math.PI * 2) / segCount;
        for (let si = 0; si < segCount; si++) {
          const a0 = si * dAng + angOff;
          const a1 = a0 + dAng;
          const padR = 0.028;
          const padA = 0.032 / Math.max(rMid, 0.7);
          const pick = isAccent
            ? travPal[(r() * travPal.length) | 0]
            : fanPal[(r() * fanPal.length) | 0];
          const shadeVar = (r() - 0.5) * 0.14;
          const cCol = new THREE.Color(pick);
          cCol.offsetHSL(0, 0, shadeVar * 0.5);
          ctx.beginPath();
          ctx.arc(cx0, cz0, (r1 - padR) * PPM, a0 + padA, a1 - padA, false);
          ctx.arc(cx0, cz0, (r0 + padR) * PPM, a1 - padA, a0 + padA, true);
          ctx.closePath();
          ctx.fillStyle = '#' + cCol.getHexString();
          ctx.fill();
          // İç kenar aydınlık pah + dış kenar koyu derz gölgesi
          ctx.strokeStyle = 'rgba(255,248,232,0.18)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx0, cz0, (r0 + padR + 0.015) * PPM, a0 + padA, a1 - padA, false);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(24,22,18,0.28)';
          ctx.beginPath();
          ctx.arc(cx0, cz0, (r1 - padR - 0.012) * PPM, a0 + padA, a1 - padA, false);
          ctx.stroke();
        }
      }
      // Merkez dairesel traverten madalyon & koyu bazalt halka
      ctx.fillStyle = '#3d3933';
      ctx.beginPath(); ctx.arc(cx0, cz0, 0.90 * PPM, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b9ad96';
      ctx.beginPath(); ctx.arc(cx0, cz0, 0.80 * PPM, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c554c';
      ctx.beginPath(); ctx.arc(cx0, cz0, 0.44 * PPM, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,225,0.26)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx0, cz0, 0.62 * PPM, 0, Math.PI * 2); ctx.stroke();
    }
    // bina önleri (apron)
    // Güney Meydan (Üstün Ergüder Meydanı) yarım dairesel yelpaze taş meydan + Güney Kampüs bina avluları
    drawPaved((c, extra) => { c.beginPath(); c.arc(toPx(67), toPx(61), (9.2 + extra) * PPM, 0, Math.PI * 2); c.fill(); });
    {
      const gcx = toPx(67), gcz = toPx(61);
      ctx.fillStyle = '#3b3d3a';
      ctx.beginPath(); ctx.arc(gcx, gcz, 8.9 * PPM, 0, Math.PI * 2); ctx.fill();
      for (let rr = 1.0; rr < 8.8; rr += 0.62) {
        const cnt = Math.max(10, Math.floor((Math.PI * 2 * rr) / 0.72));
        for (let si = 0; si < cnt; si++) {
          const a0 = (si / cnt) * Math.PI * 2;
          const a1 = ((si + 1) / cnt) * Math.PI * 2;
          const shadeV = 138 + Math.round((r() - 0.5) * 34);
          ctx.fillStyle = `rgb(${shadeV + 4},${shadeV + 2},${shadeV - 6})`;
          ctx.beginPath();
          ctx.arc(gcx, gcz, (rr + 0.56) * PPM, a0 + 0.02, a1 - 0.02, false);
          ctx.arc(gcx, gcz, (rr + 0.04) * PPM, a1 - 0.02, a0 + 0.02, true);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = '#c8c0ad';
      ctx.beginPath(); ctx.arc(gcx, gcz, 1.15 * PPM, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5f635e';
      ctx.beginPath(); ctx.arc(gcx, gcz, 0.75 * PPM, 0, Math.PI * 2); ctx.fill();
    }
    this.minimap.circles.push({ x: 67, z: 61, r: 9.2, c: '#c8bea8' });
    for (const [ax, az, aw, ad] of [
      [67, 43.5, 22, 13],   // Saatli Bina avlusu
      [53.5, 46.5, 11, 17], // Hamlin Hall avlusu
      [53.5, 74.5, 16, 12], // Rektörlük avlusu
      [80, 77.5, 13.5, 17], // Açık Basketbol Sahası
      [67, 90.5, 18, 7]     // Etiler Kapı girişi
    ]) {
      drawPaved((c, extra) => {
        c.fillRect(toPx(ax - aw / 2 - extra), toPx(az - ad / 2 - extra), (aw + extra * 2) * PPM, (ad + extra * 2) * PPM);
      });
    }
    for (const b of BUILDINGS) {
      drawPaved((c, extra) => {
        const pad = (b.low ? 1.2 : 2.4) + extra;
        c.fillRect(toPx(b.x - b.w / 2 - pad), toPx(b.z - b.d / 2 - pad), (b.w + pad * 2) * PPM, (b.d + pad * 2) * PPM);
      });
    }
    // piramit avlusu
    drawPaved((c, extra) => {
      const s = PIRAMIT.base / 2 + 3 + extra;
      c.fillRect(toPx(PIRAMIT.x - s), toPx(PIRAMIT.z - s), s * 2 * PPM, s * 2 * PPM);
    });
    // stepler & manzara promenadı
    drawPaved((c, extra) => {
      c.fillRect(toPx(STEPLER.x0 - 2 - extra), toPx(STEPLER.z0 - 2 - extra), (STEPLER.x1 - STEPLER.x0 + 4 + extra * 2) * PPM, (STEPLER.z1 - STEPLER.z0 + 4 + extra * 2) * PPM);
    });
    drawPaved((c, extra) => {
      c.fillRect(toPx(82 - extra), toPx(-46 - extra), (9.6 + extra) * PPM, (92 + extra * 2) * PPM);
    });
    // C kapı plazası
    drawPaved((c, extra) => { c.beginPath(); c.arc(toPx(-84), toPx(78), (8 + extra) * PPM, 0, Math.PI * 2); c.fill(); });

    // otopark asfaltı + kuzey ring araç yolu
    const asph = ctx.createPattern(asphaltTexture(), 'repeat');
    ctx.fillStyle = asph;
    const O = OTOPARK;
    ctx.fillRect(toPx(O.x0), toPx(O.z0), (O.x1 - O.x0) * PPM, (O.z1 - O.z0) * PPM);
    ctx.save();
    ctx.strokeStyle = asph; ctx.lineWidth = 5.6 * PPM; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(toPx(28), toPx(-47));
    ctx.lineTo(toPx(68), toPx(-47));
    ctx.lineTo(toPx(68), toPx(-74));
    ctx.lineTo(toPx(28), toPx(-74));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,90,0.58)'; ctx.lineWidth = 0.16 * PPM; ctx.setLineDash([1.8 * PPM, 1.4 * PPM]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.14 * PPM;
    for (const rowZ of [-38, -56]) {
      for (let x = O.x0 + 2; x <= O.x1 - 2; x += 4.4) {
        ctx.beginPath(); ctx.moveTo(toPx(x), toPx(rowZ - 3)); ctx.lineTo(toPx(x), toPx(rowZ + 3)); ctx.stroke();
      }
    }
    ctx.setLineDash([2 * PPM, 1.5 * PPM]); ctx.strokeStyle = 'rgba(255,220,80,0.7)';
    ctx.beginPath(); ctx.moveTo(toPx(O.x0), toPx(-47)); ctx.lineTo(toPx(O.x1), toPx(-47)); ctx.stroke();
    ctx.setLineDash([]);
    mctx.fillStyle = '#000';
    mctx.fillRect(toPx(O.x0) * mScale, toPx(O.z0) * mScale, (O.x1 - O.x0) * PPM * mScale, (O.z1 - O.z0) * PPM * mScale);
    mctx.save(); mctx.scale(mScale, mScale); mctx.strokeStyle = '#000'; mctx.lineWidth = 6.2 * PPM; mctx.lineJoin = 'round';
    mctx.beginPath();
    mctx.moveTo(toPx(28), toPx(-47));
    mctx.lineTo(toPx(68), toPx(-47));
    mctx.lineTo(toPx(68), toPx(-74));
    mctx.lineTo(toPx(28), toPx(-74));
    mctx.closePath();
    mctx.stroke();
    mctx.restore();

    // Meydanda taşa oyulmuş zarif BUHAY pati kabartması (çizgi film turuncusu yerine doğal taş tonunda!)
    ctx.fillStyle = 'rgba(74,66,56,0.34)';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const px = toPx(Math.cos(a) * 7.5), pz = toPx(Math.sin(a) * 7.5);
      ctx.save(); ctx.translate(px, pz); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.ellipse(0, 4, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
      for (const [dx, dy] of [[-7, -3], [-2.5, -8], [2.5, -8], [7, -3]]) { ctx.beginPath(); ctx.ellipse(dx, dy, 2.2, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    this.groundMask = mctx.getImageData(0, 0, 512, 512).data;
    ctx.restore();
    // Zemin PBR pürüzlülük haritası: İstanbul akşam çiyi/nemli taş yansıması + mat çim!
    const rCv = makeCanvas(512, 512), rCtx = rCv.getContext('2d');
    const rImg = rCtx.createImageData(512, 512);
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const idx = (y * 512 + x) * 4;
        const isGr = this.groundMask[idx] > 128;
        // Nemli akşam taşı lekeleri (düşük roughness = yumuşak sokak lambası yansıması!)
        const damp = Math.sin(x * 0.08) * Math.cos(y * 0.09) + Math.sin((x + y) * 0.04) * 0.6;
        const v = isGr ? 248 : Math.max(72, Math.min(185, Math.round(132 - damp * 34)));
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = v;
        rImg.data[idx + 3] = 255;
      }
    }
    rCtx.putImageData(rImg, 0, 0);
    const groundRough = canvasTexture(rCv, { srgb: false, aniso: 8 });
    // İki katmanlı yüksek frekanslı detay normal haritası (taşta 8mm keskin granit derz, çimde pürüzsüz toprak!)
    const maskTex = canvasTexture(mask, { srgb: false, aniso: 4 });
    const tileStoneNorm = normalFromCanvas(stoneTileTexture(), { repeat: [44, 44], strength: 2.6 });
    const tex = canvasTexture(cv, { aniso: 16 });
    const groundMat = new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: tileStoneNorm,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: groundRough,
      roughness: 1.0,
      metalness: 0.06
    });
    this.groundUniforms = {
      uGrassMask: { value: maskTex },
      uRainWetness: { value: 0.0 },
      uTime: { value: 0.0 },
      uCloudShadow: { value: 0.45 },
      uSunDir: { value: new THREE.Vector3(0.8, 0.45, 0.25).normalize() },
      uMobileLite: { value: 0.0 },
      uStepRipple: { value: new THREE.Vector4(0, 0, -99, 0) },
      tReflect: { value: null },
      uReflVP: { value: new THREE.Matrix4() },
      uReflEnabled: { value: 0.0 }
    };
    groundMat.onBeforeCompile = (sh) => {
      sh.uniforms.uGrassMask = this.groundUniforms.uGrassMask;
      sh.uniforms.uRainWetness = this.groundUniforms.uRainWetness;
      sh.uniforms.uTime = this.groundUniforms.uTime;
      sh.uniforms.uCloudShadow = this.groundUniforms.uCloudShadow;
      sh.uniforms.uSunDir = this.groundUniforms.uSunDir;
      sh.uniforms.uMobileLite = this.groundUniforms.uMobileLite;
      sh.uniforms.uStepRipple = this.groundUniforms.uStepRipple;
      sh.uniforms.tReflect = this.groundUniforms.tReflect;
      sh.uniforms.uReflVP = this.groundUniforms.uReflVP;
      sh.uniforms.uReflEnabled = this.groundUniforms.uReflEnabled;
      sh.vertexShader = 'uniform mat4 uReflVP;\nvarying vec3 vGndWorld;\nvarying vec4 vReflClip;\n' + sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vGndWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vReflClip = uReflVP * vec4(vGndWorld, 1.0);`
      );
      sh.fragmentShader = `uniform sampler2D uGrassMask;
uniform sampler2D tReflect;
uniform float uRainWetness;
uniform float uTime;
uniform float uCloudShadow;
uniform vec3 uSunDir;
uniform float uMobileLite;
uniform vec4 uStepRipple;
uniform float uReflEnabled;
varying vec3 vGndWorld;
varying vec4 vReflClip;
float hash12g(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22g(vec2 p){ return vec2(hash12g(p), hash12g(p + vec2(37.2, 17.5))); }
float vNoiseG(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12g(i), hash12g(i + vec2(1.0, 0.0)), f.x),
    mix(hash12g(i + vec2(0.0, 1.0)), hash12g(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
// 2-oktav domain-warped organik su birikintisi fonksiyonu
float calcPuddle(vec2 p, float stoneAmt, float wet){
  vec2 warp = vec2(vNoiseG(p * 0.13 + vec2(1.7, 9.2)), vNoiseG(p * 0.13 + vec2(8.3, 2.8))) - 0.5;
  float n1 = vNoiseG(p * 0.17 + warp * 1.35);
  float n2 = vNoiseG(p * 0.37 - warp * 0.85);
  float pd = n1 * 0.68 + n2 * 0.32;
  return smoothstep(0.41, 0.67, pd) * stoneAmt * wet;
}
// Sonsuz çözünürlüklü analitik taş detay + taş kimlik hash (Kuzey Meydan, Güney Meydan & yürüyüş yolları)
vec2 cobbleDetail(vec2 wp){
  float r = length(wp);
  if (r < 12.8 && r > 0.9) {
    float rF = (r - 0.9) / 0.58;
    float rIdx = floor(rF);
    float rLoc = fract(rF);
    float rMid = 0.9 + (rIdx + 0.5) * 0.58;
    float segC = max(8.0, floor((6.2831853 * max(rMid, 0.5)) / 0.68));
    float ang = atan(wp.y, wp.x) + 3.14159265;
    float aVal = ((ang + mod(rIdx, 2.0) * (3.14159265 / segC)) / 6.2831853) * segC;
    float aIdx = floor(aVal);
    float aF = fract(aVal);
    float er = smoothstep(0.0, 0.12, rLoc) * (1.0 - smoothstep(0.88, 1.0, rLoc));
    float ea = smoothstep(0.0, 0.11, aF) * (1.0 - smoothstep(0.89, 1.0, aF));
    return vec2(er * ea, hash12g(vec2(rIdx, aIdx)));
  }
  vec2 gm = wp - vec2(67.0, 61.0);
  float gmR = length(gm);
  if (gmR < 8.8 && gmR > 0.95) {
    float grF = (gmR - 1.0) / 0.62;
    float grIdx = floor(grF);
    float grLoc = fract(grF);
    float grMid = 1.0 + (grIdx + 0.5) * 0.62;
    float gSegC = max(10.0, floor((6.2831853 * max(grMid, 0.6)) / 0.72));
    float gAng = atan(gm.y, gm.x) + 3.14159265;
    float gaVal = (gAng / 6.2831853) * gSegC;
    float gaIdx = floor(gaVal);
    float gaF = fract(gaVal);
    float ger = smoothstep(0.0, 0.11, grLoc) * (1.0 - smoothstep(0.89, 1.0, grLoc));
    float gea = smoothstep(0.0, 0.10, gaF) * (1.0 - smoothstep(0.90, 1.0, gaF));
    return vec2(ger * gea, hash12g(vec2(grIdx + 31.0, gaIdx)));
  }
  vec2 gw = wp * 1.65;
  vec2 gId = floor(gw);
  vec2 g = fract(gw);
  float ex = smoothstep(0.0, 0.12, g.x) * (1.0 - smoothstep(0.88, 1.0, g.x));
  float ey = smoothstep(0.0, 0.12, g.y) * (1.0 - smoothstep(0.88, 1.0, g.y));
  return vec2(ex * ey, hash12g(gId + vec2(11.3, 7.7)));
}
// Arnavut kaldırımı / radyal meydan taş yükseklik haritası (Steep POM için!)
float cobbleHeight(vec2 wp){
  float r = length(wp);
  if (r < 12.8 && r > 0.9) {
    float rF = (r - 0.9) / 0.58;
    float rIdx = floor(rF);
    float rLoc = fract(rF);
    float rMid = 0.9 + (rIdx + 0.5) * 0.58;
    float segC = max(8.0, floor((6.2831853 * max(rMid, 0.5)) / 0.68));
    float ang = atan(wp.y, wp.x) + 3.14159265;
    float aF = fract(((ang + mod(rIdx, 2.0) * (3.14159265 / segC)) / 6.2831853) * segC);
    float er = smoothstep(0.0, 0.12, rLoc) * (1.0 - smoothstep(0.88, 1.0, rLoc));
    float ea = smoothstep(0.0, 0.11, aF) * (1.0 - smoothstep(0.89, 1.0, aF));
    return er * ea;
  }
  vec2 g = fract(wp * 1.65);
  float ex = smoothstep(0.0, 0.12, g.x) * (1.0 - smoothstep(0.88, 1.0, g.x));
  float ey = smoothstep(0.0, 0.12, g.y) * (1.0 - smoothstep(0.88, 1.0, g.y));
  return ex * ey;
}
`
        + sh.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float gMaskC = texture2D(uGrassMask, vMapUv).r;
            // 4-katmanlı gürültü kırılmalı organik zemin splatting (taş ↔ toprak/çakıl ↔ sonbahar yaprak ↔ yosun)
            float edgeN = vNoiseG(vGndWorld.xz * 1.45) * 0.65 + vNoiseG(vGndWorld.xz * 4.2) * 0.35;
            float gBreak = clamp(gMaskC + (edgeN - 0.5) * 0.28, 0.0, 1.0);
            float stoneAmtC = 1.0 - smoothstep(0.24, 0.56, gBreak);
            float borderBand = smoothstep(0.14, 0.44, gBreak) * (1.0 - smoothstep(0.56, 0.88, gBreak));
            // Tekrarlayan taş ızgarasını kıran dünya-uzayı doğal eskitme ve yosun kenarı
            float wVar = sin(vGndWorld.x * 0.11 + cos(vGndWorld.z * 0.09)) * 0.5 + cos(vGndWorld.z * 0.27 - vGndWorld.x * 0.21) * 0.28;
            vec3 stoneTint = mix(vec3(0.95, 0.94, 0.92), vec3(1.06, 1.01, 0.93), smoothstep(-0.6, 0.6, wVar));
            diffuseColor.rgb *= mix(vec3(1.0), stoneTint, stoneAmtC * 0.65);
            // Yakın mesafe 6-adımlı Steep Parallax Occlusion Mapping (POM) + derz öz-gölgeleme (mobilde atlanır!)
            float pomDist = length(cameraPosition - vGndWorld);
            // Sonsuz çözünürlüklü analitik taş tonu, derin derz & granit mineral greni (masaüstü & mobil!)
            float detailFade = 1.0 - smoothstep(8.0, 26.0, pomDist);
            if (stoneAmtC * detailFade > 0.01) {
              vec2 cd = cobbleDetail(vGndWorld.xz);
              vec3 stoneIdTint = mix(vec3(0.90, 0.90, 0.89), vec3(1.09, 1.05, 0.98), cd.y);
              float jointAO = mix(0.60, 1.0, smoothstep(0.05, 0.45, cd.x));
              float mineral = (vNoiseG(vGndWorld.xz * 28.0) - 0.5) * 0.11;
              vec2 sunStep2 = normalize(uSunDir.xz + vec2(0.0001)) * 0.055;
              float cdSun = cobbleDetail(vGndWorld.xz + sunStep2).x;
              float bevelSun = 1.0 + clamp((cd.x - cdSun) * 0.28, -0.14, 0.18);
              diffuseColor.rgb *= mix(vec3(1.0), stoneIdTint * (jointAO * bevelSun + mineral), stoneAmtC * detailFade);
            }
            // Çim altında yüksek frekanslı toprak / yaprak mikro dokusu
            if (gBreak > 0.45 && detailFade > 0.01) {
              float gMicro = (vNoiseG(vGndWorld.xz * 19.0) - 0.5) * 0.14;
              diffuseColor.rgb *= 1.0 + gMicro * smoothstep(0.45, 0.78, gBreak) * detailFade;
            }
            float pomFadeG = (1.0 - smoothstep(5.0, 16.0, pomDist)) * stoneAmtC * (1.0 - uMobileLite);
            if (pomFadeG > 0.02) {
              vec3 vDirG = normalize(cameraPosition - vGndWorld);
              vec2 vStep = (vDirG.xz / max(abs(vDirG.y), 0.32)) * 0.032;
              vec2 pUv = vGndWorld.xz;
              float bestH = 0.0;
              for (int pi = 1; pi <= 6; pi++) {
                float tL = float(pi) / 6.0;
                vec2 tst = vGndWorld.xz - vStep * tL;
                float hv = cobbleHeight(tst);
                if (hv >= 1.0 - tL && bestH < 0.01) {
                  bestH = hv;
                  pUv = tst;
                }
              }
              float hHere = cobbleHeight(pUv);
              float hSun = cobbleHeight(pUv + normalize(uSunDir.xz + vec2(0.0001)) * 0.065);
              float mortAO = mix(0.68, 1.0, hHere);
              float selfShad = 1.0 - clamp((hSun - hHere) * 0.45, 0.0, 0.34);
              diffuseColor.rgb *= mix(1.0, mortAO * selfShad, pomFadeG);
            }
            // Katman 1: Nemli toprak & kenar çakıl benekleri
            float peb = vNoiseG(vGndWorld.xz * 11.5);
            vec3 soilCol = mix(vec3(0.24, 0.19, 0.14), vec3(0.49, 0.46, 0.41), smoothstep(0.56, 0.84, peb));
            diffuseColor.rgb = mix(diffuseColor.rgb, soilCol, borderBand * 0.52);
            // Katman 2: Dağınık sonbahar yaprak döküntüsü
            float leafN = vNoiseG(vGndWorld.xz * 2.8 + vec2(3.1, 7.4));
            float leafMask = smoothstep(0.58, 0.86, leafN) * smoothstep(0.32, 0.72, gBreak);
            vec3 leafCol = mix(vec3(0.48, 0.28, 0.13), vec3(0.60, 0.41, 0.18), peb);
            diffuseColor.rgb = mix(diffuseColor.rgb, leafCol, leafMask * 0.34);
            // Katman 3: Yosunlu kaldırım kenarı
            float mossEdge = smoothstep(0.16, 0.52, gMaskC) * stoneAmtC;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.24, 0.11), mossEdge * 0.42);
            float puddleC = calcPuddle(vGndWorld.xz, stoneAmtC, uRainWetness);
            // Su birikintisi kenarı menisküs koyulaşması
            float puddleEdge = smoothstep(0.02, 0.26, puddleC) * (1.0 - smoothstep(0.26, 0.75, puddleC));
            diffuseColor.rgb *= mix(1.0, 0.50, clamp(stoneAmtC * uRainWetness * 0.74 + puddleC * 0.24 + puddleEdge * 0.22, 0.0, 0.92));
            // Hareketli atmosfer bulut gölgeleri
            float cloudPatch = smoothstep(0.36, 0.76, vNoiseG(vGndWorld.xz * 0.024 + vec2(uTime * 0.036, uTime * 0.018)));
            diffuseColor.rgb *= 1.0 - cloudPatch * uCloudShadow * 0.26;`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float gMaskR = texture2D(uGrassMask, vMapUv).r;
            float stoneAmtR = 1.0 - smoothstep(0.25, 0.55, gMaskR);
            float puddleR = calcPuddle(vGndWorld.xz, stoneAmtR, uRainWetness);
            roughnessFactor *= mix(1.0, 0.42, stoneAmtR * uRainWetness);
            roughnessFactor = mix(roughnessFactor, 0.028, puddleR);`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `vec2 reflDistort = vec2(0.0);
            #ifdef USE_NORMALMAP_TANGENTSPACE
              vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
              float gMask = texture2D( uGrassMask, vMapUv ).r;
              float stoneAmt = 1.0 - smoothstep(0.25, 0.55, gMask);
              float puddleN = calcPuddle(vGndWorld.xz, stoneAmt, uRainWetness);
              mapN.xy *= normalScale * stoneAmt;
              // Kuzey Meydan analitik radyal granit pah normali (canvas ile birebir!)
              float pRad = length(vGndWorld.xz);
              float plazaM = (1.0 - smoothstep(12.3, 13.2, pRad)) * smoothstep(0.88, 0.95, pRad);
              if (plazaM > 0.01) {
                float rF = (pRad - 0.9) / 0.58;
                float rIdx = floor(rF);
                float rLocal = fract(rF);
                float rMid = 0.9 + (rIdx + 0.5) * 0.58;
                float segC = max(8.0, floor((6.2831853 * max(rMid, 0.5)) / 0.68));
                float ang = atan(vGndWorld.z, vGndWorld.x) + 3.14159265;
                float angOff = mod(rIdx, 2.0) * (3.14159265 / segC);
                float aF = fract(((ang + angOff) / 6.2831853) * segC);
                float rBevel = (1.0 - smoothstep(0.0, 0.12, rLocal)) - smoothstep(0.88, 1.0, rLocal);
                float aBevel = (1.0 - smoothstep(0.0, 0.11, aF)) - smoothstep(0.89, 1.0, aF);
                vec2 rDir = normalize(vGndWorld.xz + vec2(0.0001));
                vec2 tDir = vec2(-rDir.y, rDir.x);
                vec2 pNW = (rDir * rBevel + tDir * aBevel) * 0.72;
                mapN.xy = mix(mapN.xy, vec2(pNW.x, -pNW.y), plazaM);
              }
              // Güney Meydan (67, 61) analitik 3B radyal parke taşı pah normali!
              vec2 gm = vGndWorld.xz - vec2(67.0, 61.0);
              float gmRad = length(gm);
              float gmM = (1.0 - smoothstep(8.5, 9.0, gmRad)) * smoothstep(0.95, 1.08, gmRad);
              if (gmM > 0.01) {
                float grF = (gmRad - 1.0) / 0.62;
                float grIdx = floor(grF);
                float grLoc = fract(grF);
                float grMid = 1.0 + (grIdx + 0.5) * 0.62;
                float gSegC = max(10.0, floor((6.2831853 * max(grMid, 0.6)) / 0.72));
                float gAng = atan(gm.y, gm.x) + 3.14159265;
                float gaF = fract((gAng / 6.2831853) * gSegC);
                float grB = (1.0 - smoothstep(0.0, 0.11, grLoc)) - smoothstep(0.89, 1.0, grLoc);
                float gaB = (1.0 - smoothstep(0.0, 0.10, gaF)) - smoothstep(0.90, 1.0, gaF);
                vec2 grD = normalize(gm + vec2(0.0001));
                vec2 gtD = vec2(-grD.y, grD.x);
                vec2 gNW = (grD * grB + gtD * gaB) * 0.78;
                mapN.xy = mix(mapN.xy, vec2(gNW.x, -gNW.y), gmM);
              }
              // Yakın mesafe mikro granit/taş pürüz normali (< 6m keskin mikro doku!)
              float camD = length(cameraPosition - vGndWorld);
              float microFade = (1.0 - smoothstep(4.0, 22.0, camD)) * (1.0 - puddleN * 0.85);
              if (microFade > 0.01) {
                float mg1 = sin(vGndWorld.x * 18.0 + cos(vGndWorld.z * 21.0));
                float mg2 = cos(vGndWorld.z * 19.0 - sin(vGndWorld.x * 17.0));
                float ultraFade = (1.0 - smoothstep(2.0, 7.5, camD)) * stoneAmt * (1.0 - puddleN * 0.9);
                float ug1 = sin(vGndWorld.x * 58.0 + vGndWorld.z * 43.0) * 0.055 * ultraFade;
                float ug2 = cos(vGndWorld.z * 62.0 - vGndWorld.x * 47.0) * 0.055 * ultraFade;
                float edgeNorm = smoothstep(0.18, 0.52, gMask) * (1.0 - smoothstep(0.52, 0.86, gMask));
                mapN.xy += vec2(mg1, mg2) * (0.09 * stoneAmt + 0.16 * edgeNorm) * microFade + vec2(ug1, ug2);
              }
              mapN.xy *= (1.0 - puddleN * 0.94);
              if (puddleN > 0.06) {
                vec2 gPos = vGndWorld.xz * 0.72;
                vec2 cid = floor(gPos);
                vec2 f = fract(gPos) - 0.5;
                vec2 rnd2 = hash22g(cid);
                float life = fract(uTime * (0.75 + rnd2.x * 0.55) + rnd2.y * 6.283);
                vec2 center = (rnd2 - 0.5) * 0.42;
                float rDist = length(f - center);
                float waveR = life * 0.36;
                float ring = exp(-pow((rDist - waveR) * 28.0, 2.0)) * (1.0 - life) * sin((rDist - waveR) * 65.0);
                // Hafif rüzgar dalgacığı + yağmur halkaları
                vec2 windRip = vec2(
                  sin(vGndWorld.x * 3.8 + uTime * 2.1 + vGndWorld.z * 1.4),
                  cos(vGndWorld.z * 4.2 - uTime * 1.9 + vGndWorld.x * 1.2)
                ) * 0.022;
                mapN.xy += (normalize(f - center + 0.0005) * ring * 0.24 + windRip) * puddleN;
              }
              // Gerçek zamanlı pati/iniş su dalgası (yansımayı canlı büker!)
              if (uStepRipple.w > 0.01 && stoneAmt > 0.2) {
                float sAge = uTime - uStepRipple.z;
                if (sAge > 0.0 && sAge < 1.35) {
                  vec2 sDiff = vGndWorld.xz - uStepRipple.xy;
                  float sDist = length(sDiff);
                  float sWaveR = sAge * 2.45;
                  float sRing = exp(-pow((sDist - sWaveR) * 4.5, 2.0)) * (1.0 - sAge / 1.35) * sin((sDist - sWaveR) * 18.0);
                  vec2 sDir = normalize(sDiff + vec2(0.0005));
                  mapN.xy += vec2(sDir.x, -sDir.y) * sRing * uStepRipple.w * stoneAmt * 0.44;
                }
              }
              reflDistort = mapN.xy;
              normal = normalize( tbn * mapN );
            #endif`
          )
          .replace(
            '#include <opaque_fragment>',
            `if (uReflEnabled > 0.5 && vReflClip.w > 0.05) {
              float gMaskF = texture2D(uGrassMask, vMapUv).r;
              float stoneAmtF = 1.0 - smoothstep(0.25, 0.55, gMaskF);
              float puddleF = calcPuddle(vGndWorld.xz, stoneAmtF, uRainWetness);
              vec3 vDirF = normalize(cameraPosition - vGndWorld);
              float ndotvF = clamp(vDirF.y, 0.0, 1.0);
              float fresnelF = 0.045 + 0.955 * pow(1.0 - ndotvF, 4.2);
              float distFade = 1.0 - smoothstep(18.0, 115.0, length(cameraPosition - vGndWorld));
              float reflWeight = stoneAmtF * distFade * (
                puddleF * mix(0.28, 0.88, fresnelF) +
                (1.0 - puddleF) * uRainWetness * 0.26 * fresnelF +
                0.065 * (1.0 - uRainWetness) * fresnelF
              );
              if (reflWeight > 0.006) {
                vec2 rUv = (vReflClip.xy / vReflClip.w) * 0.5 + 0.5;
                float dScale = mix(0.030, 0.013, puddleF);
                rUv = clamp(rUv + reflDistort * dScale, 0.002, 0.998);
                float blurR = (1.0 - puddleF) * 0.0055;
                vec3 reflCol = texture2D(tReflect, rUv).rgb;
                if (blurR > 0.0006) {
                  reflCol = reflCol * 0.5
                    + texture2D(tReflect, clamp(rUv + vec2(blurR, blurR * 0.5), 0.002, 0.998)).rgb * 0.25
                    + texture2D(tReflect, clamp(rUv - vec2(blurR, blurR * 0.5), 0.002, 0.998)).rgb * 0.25;
                }
                reflCol = clamp(reflCol, vec3(0.0), vec3(12.0));
                reflCol = reflCol / (1.0 + max(vec3(0.0), reflCol - 1.15) * 0.45);
                outgoingLight = mix(outgoingLight, reflCol, clamp(reflWeight, 0.0, 0.86));
              }
              // Islak granit mikro-kristal parıltısı (mineral sparkle)
              float spHash = hash12g(floor(vGndWorld.xz * 26.0));
              float spAngle = pow(max(dot(normalize(vDirF + vec3(0.35, 0.55, 0.25)), vec3(0.0, 1.0, 0.0)), 0.0), 18.0);
              float microSparkle = step(0.985, spHash) * spAngle * stoneAmtF * uRainWetness * (1.0 - puddleF) * distFade;
              outgoingLight += vec3(1.0, 0.90, 0.72) * microSparkle * 0.55;
            } else if (uRainWetness > 0.04) {
              float gMaskM = texture2D(uGrassMask, vMapUv).r;
              float stoneAmtM = 1.0 - smoothstep(0.25, 0.55, gMaskM);
              float puddleM = calcPuddle(vGndWorld.xz, stoneAmtM, uRainWetness);
              vec3 vDirM = normalize(cameraPosition - vGndWorld);
              float fresM = 0.04 + 0.96 * pow(max(1.0 - clamp(vDirM.y, 0.0, 1.0), 0.0001), 4.0);
              vec3 hVecM = normalize(normalize(uSunDir) + vDirM);
              float specM = pow(max(dot(vec3(0.0, 1.0, 0.0), hVecM), 0.0001), mix(24.0, 92.0, puddleM));
              float sheenAmt = stoneAmtM * uRainWetness * (0.14 + puddleM * 0.36);
              outgoingLight += mix(vec3(0.18, 0.24, 0.34), vec3(0.95, 0.84, 0.68), specM) * sheenAmt * (fresM * 0.75 + specM * 0.85);
            }
            #include <opaque_fragment>`
          );
    };
    this.groundGroup = new THREE.Group();
    this.root.add(this.groundGroup);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.groundGroup.add(ground);
    this.ground = ground;

    // dış zemin (batı/kuzey/güney şeritleri)
    const outerTex = makeCanvas(256, 256), oc = outerTex.getContext('2d');
    oc.fillStyle = '#4f7a35'; oc.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6000; i++) { oc.fillStyle = r() < 0.5 ? 'rgba(35,60,22,0.4)' : 'rgba(120,150,70,0.3)'; oc.fillRect(r() * 256, r() * 256, 2, 3); }
    const outerBase = canvasTexture(outerTex, { repeat: [1, 1] });
    const strip = (cx, cz, w, d) => {
      const t = outerBase.clone(); t.repeat.set(w / 30, d / 30); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
      m.rotation.x = -Math.PI / 2; m.position.set(cx, -0.02, cz); m.receiveShadow = true;
      this.groundGroup.add(m);
    };
    strip(-400, 0, 600, 1400);
    strip(-2.5, -400, 195, 600);
    strip(-2.5, 400, 195, 600);
  }

  isGrass(x, z) {
    const px = Math.floor(((x + WORLD_SIZE / 2) / WORLD_SIZE) * 512);
    const pz = Math.floor(((z + WORLD_SIZE / 2) / WORLD_SIZE) * 512);
    if (px < 0 || pz < 0 || px >= 512 || pz >= 512) return false;
    return this.groundMask[(pz * 512 + px) * 4] > 128;
  }

  // ---------- Binalar ----------
  _buildBuildings() {
    let seed = 1;
    for (const b of BUILDINGS) {
      const fx = facadeTextures({ widthM: b.w, heightM: b.h, style: b.style, seed: seed++ });
      const fz = facadeTextures({ widthM: b.d, heightM: b.h, style: b.style, seed: seed++ });
      const mk = (f) => {
        const m = new THREE.MeshStandardMaterial({
          map: f.map,
          normalMap: f.normal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: f.roughness,
          roughness: 1.0,
          metalness: 0.08,
          emissiveMap: f.emissive,
          emissive: '#ffffff',
          emissiveIntensity: 0
        });
        this.nightMaterials.push({ mat: m, base: 0.14, night: 1.05 });
        return enhancePhotorealMaterial(m, {
          groundAO: 0.28, macroVar: 0.07, wetDarken: 0.24, wetRough: 0.46,
          rainStreaks: 0.22, pomAmt: 0.18,
          interiorMapping: !b.low,
          roomW: b.style === 'modern' ? 3.6 : 3.0,
          roomH: 3.4
        });
      };
      const mX = mk(fz), mZ = mk(fx);
      const top = b.roof === 'flat' || b.roof === 'slab' ? this.mats.roofFlat : this.mats.concrete;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), [mX, mX, top, top, mZ, mZ]);
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.root.add(mesh);
      // Bina taban yumuşak temas gölgesi (Ground Contact AO)
      if (!this._bldgAOMat) {
        this._bldgAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.42, depthWrite: false });
      }
      const bAO = new THREE.Mesh(new THREE.PlaneGeometry(b.w + 4.8, b.d + 4.8).rotateX(-Math.PI / 2), this._bldgAOMat);
      bAO.position.set(b.x, 0.021, b.z);
      this.root.add(bAO);
      // 3B mimari su basmanı ve çatı korniş çıkıntısı (düz kutu görünümünü kırar!)
      if (!b.low) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.36, 0.75, b.d + 0.36), this.mats.stone);
        plinth.position.set(b.x, 0.375, b.z); plinth.receiveShadow = true; this.root.add(plinth);
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.55, 0.32, b.d + 0.55), this.mats.concrete);
        cornice.position.set(b.x, b.h - 0.12, b.z); cornice.castShadow = true; this.root.add(cornice);
      }
      this.cameraBlockers.push(mesh);
      this.physics.addBox(b.x, b.z, b.w, b.d, b.h, 0, b.id);
      this.minimap.rects.push({ x: b.x, z: b.z, w: b.w, d: b.d, c: b.low ? '#a89a84' : '#8b7f6d', label: b.low ? null : b.name });

      // çatı detayları
      if (b.roof === 'flat') {
        const par = 0.5;
        const pm = this.mats.concrete;
        const addPar = (x, z, w, d) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(w, par, d), pm);
          p.position.set(x, b.h + par / 2, z); p.castShadow = true; this.root.add(p);
        };
        addPar(b.x, b.z - b.d / 2 + 0.2, b.w, 0.4); addPar(b.x, b.z + b.d / 2 - 0.2, b.w, 0.4);
        addPar(b.x - b.w / 2 + 0.2, b.z, 0.4, b.d); addPar(b.x + b.w / 2 - 0.2, b.z, 0.4, b.d);
        if (!b.low) {
          for (let i = 0; i < 3; i++) {
            const ac = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 1.6), this.mats.metalLight);
            ac.position.set(b.x + (i - 1) * b.w * 0.25, b.h + 0.6, b.z + (i % 2 ? 2 : -2));
            ac.castShadow = true; this.root.add(ac);
          }
        }
      } else if (b.roof === 'pitched') {
        const rh = 4;
        const shape = new THREE.Shape();
        shape.moveTo(-b.d / 2 - 0.6, 0); shape.lineTo(0, rh); shape.lineTo(b.d / 2 + 0.6, 0); shape.lineTo(-b.d / 2 - 0.6, 0);
        const g = new THREE.ExtrudeGeometry(shape, { depth: b.w + 1.2, bevelEnabled: false });
        g.translate(0, 0, -(b.w + 1.2) / 2);
        g.rotateY(Math.PI / 2);
        const roof = new THREE.Mesh(g, [this.mats.stone, this.mats.roofX]);
        // ExtrudeGeometry grupları: 0 = ön/arka yüz, 1 = yan yüzeyler
        roof.position.set(b.x, b.h, b.z);
        roof.castShadow = true; roof.receiveShadow = true;
        this.root.add(roof);
        this.cameraBlockers.push(roof);
        // baca
        const ch = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 1), this.mats.brick);
        ch.position.set(b.x + b.w * 0.3, b.h + 3, b.z - 2); ch.castShadow = true; this.root.add(ch);
      } else if (b.roof === 'slab') {
        const s = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.2, b.d + 0.8), this.mats.white);
        s.position.set(b.x, b.h + 0.1, b.z); s.castShadow = true; this.root.add(s);
        this.physics.boxes[this.physics.boxes.length - 1].top = b.h + 0.2;
      }

      // kampüs tabelası + modern giriş saçağı (entrance canopy) & sıcak kapı ışığı
      if (!b.low) {
        const st = signTexture(b.name, 'Boğaziçi Üniversitesi', '#1f3a5f', { aspect: 4.2 / 2.1 });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), new THREE.MeshStandardMaterial({ map: st, roughness: 0.6, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0 }));
        this.nightMaterials.push({ mat: sign.material, base: 0.08, night: 0.55 });
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 1.6), this.mats.metal);
        const doorGlowMat = new THREE.MeshStandardMaterial({ color: '#ffdfa0', emissive: '#ffba66', emissiveIntensity: 0.5, roughness: 0.3 });
        this.nightMaterials.push({ mat: doorGlowMat, base: 0.35, night: 1.6 });
        const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), doorGlowMat);
        if (!this._entPoolMat) {
          this._entPoolMat = new THREE.MeshBasicMaterial({
            map: glowPoolTexture(), color: '#ffbe70', transparent: true, opacity: 0.28,
            depthWrite: false, blending: THREE.AdditiveBlending
          });
        }
        let entPool;
        // meydana bakan yüze yerleştir
        const dx = -b.x, dz = -b.z;
        if (Math.abs(dx) / b.w > Math.abs(dz) / b.d) {
          const sx = Math.sign(dx);
          sign.position.set(b.x + sx * (b.w / 2 + 0.05), 4.2, b.z);
          sign.rotation.y = sx * Math.PI / 2;
          canopy.position.set(b.x + sx * (b.w / 2 + 0.78), 2.75, b.z);
          canopy.rotation.y = Math.PI / 2;
          doorGlow.position.set(b.x + sx * (b.w / 2 + 0.06), 1.45, b.z);
          doorGlow.rotation.y = sx * Math.PI / 2;
          entPool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.8).rotateX(-Math.PI / 2), this._entPoolMat);
          entPool.position.set(b.x + sx * (b.w / 2 + 2.2), 0.026, b.z);
        } else {
          const sz = Math.sign(dz);
          sign.position.set(b.x + 4, 4.2, b.z + sz * (b.d / 2 + 0.05));
          sign.rotation.y = sz > 0 ? 0 : Math.PI;
          canopy.position.set(b.x + 4, 2.75, b.z + sz * (b.d / 2 + 0.78));
          doorGlow.position.set(b.x + 4, 1.45, b.z + sz * (b.d / 2 + 0.06));
          doorGlow.rotation.y = sz > 0 ? 0 : Math.PI;
          entPool = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.6).rotateX(-Math.PI / 2), this._entPoolMat);
          entPool.position.set(b.x + 4, 0.026, b.z + sz * (b.d / 2 + 2.2));
        }
        canopy.castShadow = true;
        this.root.add(sign, canopy, doorGlow, entPool);
      }
    }

    // C Kapı: taş sütunlar ve bariyer
    for (const z of [73.5, 89]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), this.mats.stone);
      p.position.set(-92.5, 1.6, z); p.castShadow = true; this.root.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 1.7), this.mats.concrete);
      cap.position.set(-92.5, 3.35, z); this.root.add(cap);
      this.physics.addCyl(-92.5, z, 0.9, 3.5);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 13), this.mats.red);
    arm.position.set(-91.6, 1.1, 81.2); this.root.add(arm);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.19, 1.1), this.mats.white);
      s.position.set(-91.6, 1.1, 75.5 + i * 2.2); this.root.add(s);
    }
    const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshStandardMaterial({ map: signTexture('C KAPI', 'Kuzey Kampüs', '#1f3a5f', { aspect: 2.0 }) }));
    gateSign.position.set(-91.7, 2.4, 73.5); gateSign.rotation.y = Math.PI / 2; this.root.add(gateSign);

    // Kütüphane eki yanındaki kasalar (yavruya giden yol)
    const crateMat = this.mats.wood;
    const crate = (x, z, s, h) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(s, h, s), crateMat);
      c.position.set(x, h / 2, z); c.castShadow = true; c.receiveShadow = true; this.root.add(c);
      this.physics.addBox(x, z, s, s, h);
    };
    crate(-26.3, -45.6, 1.4, 1.0);
    crate(-28.0, -47.2, 1.6, 2.0);
  }

  _buildPiramit() {
    const P = PIRAMIT;
    const g = new THREE.ConeGeometry(P.base / Math.SQRT2, P.h, 4, 1, true);
    g.rotateY(Math.PI / 4);
    const pyrTex = pyramidGlassTexture();
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#a8d0e6',
      map: pyrTex,
      emissiveMap: pyrTex,
      roughness: 0.18,
      metalness: 0.10,
      clearcoat: 0.32,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.24,
      emissive: '#d8ecff',
      emissiveIntensity: 0.06,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94
    });
    this.nightMaterials.push({ mat: glass, base: 0.06, night: 0.38 });
    const pyr = new THREE.Mesh(g, glass);
    pyr.position.set(P.x, P.h / 2, P.z);
    pyr.castShadow = true;
    this.root.add(pyr);
    // Gerçek 3B koyu çelik köşe nervürleri, orta & üst halka ve metal tepe alemi
    const ribR = P.base / Math.SQRT2;
    const ribMat = new THREE.MeshStandardMaterial({ color: '#1a2028', roughness: 0.30, metalness: 0.86 });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const sx = Math.cos(ang) * ribR, sz = Math.sin(ang) * ribR;
      const curve = new THREE.LineCurve3(new THREE.Vector3(P.x + sx, 0.2, P.z + sz), new THREE.Vector3(P.x, P.h + 0.04, P.z));
      const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.12, 6, false), ribMat);
      rib.castShadow = true;
      this.root.add(rib);
    }
    const midS = P.base * 0.52;
    for (const [ox, oz, rw, rd] of [[0, midS / 2, midS, 0.16], [0, -midS / 2, midS, 0.16], [midS / 2, 0, 0.16, midS], [-midS / 2, 0, 0.16, midS]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd), ribMat);
      bar.position.set(P.x + ox, P.h * 0.48, P.z + oz);
      this.root.add(bar);
    }
    const upS = P.base * 0.26;
    for (const [ox, oz, rw, rd] of [[0, upS / 2, upS, 0.12], [0, -upS / 2, upS, 0.12], [upS / 2, 0, 0.12, upS], [-upS / 2, 0, 0.12, upS]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, rd), ribMat);
      bar.position.set(P.x + ox, P.h * 0.74, P.z + oz);
      this.root.add(bar);
    }
    const apexCap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 4), ribMat);
    apexCap.rotation.y = Math.PI / 4;
    apexCap.position.set(P.x, P.h + 0.12, P.z);
    this.root.add(apexCap);
    // Cam panellerden süzülen sıcak atrium çekirdek ışığı
    const coreMat = new THREE.MeshStandardMaterial({ color: '#fff2d6', emissive: '#ffbe66', emissiveIntensity: 0.22, roughness: 0.4 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 3.6, 8), coreMat);
    core.position.set(P.x, 2.0, P.z);
    this.nightMaterials.push({ mat: coreMat, base: 0.22, night: 1.8 });
    this.root.add(core);
    // beton taban
    const base = new THREE.Mesh(new THREE.BoxGeometry(P.base + 0.6, 0.5, P.base + 0.6), this.mats.concrete);
    base.position.set(P.x, 0.25, P.z); base.receiveShadow = true; this.root.add(base);
    // kademeli çarpışma (eğime yaklaşık)
    this.physics.addBox(P.x, P.z, P.base + 0.6, P.base + 0.6, 0.5, 0, 'piramit-base');
    for (let i = 1; i <= 6; i++) {
      const f = i / 7;
      const s = P.base * (1 - f);
      this.physics.addBox(P.x, P.z, s, s, 0.5 + P.h * f + 0.6, 0, 'piramit');
    }
    this.cameraBlockers.push(pyr);
    this.minimap.rects.push({ x: P.x, z: P.z, w: P.base, d: P.base, c: '#6fa6c4', label: 'Piramit', diamond: true });
    this.fishSpots.push([P.x, P.z]); // tepe (zorlu)
  }

  _buildStepler() {
    const S = STEPLER;
    for (let i = 0; i < S.steps; i++) {
      const x0 = S.x0 + i * S.stepW;
      const w = S.x1 - x0, d = S.z1 - S.z0, top = (i + 1) * S.stepH;
      const g = new THREE.BoxGeometry(w, top, d);
      const m = new THREE.Mesh(g, [this.mats.stepStone, this.mats.stepStone, this.mats.stone, this.mats.stone, this.mats.stepStone, this.mats.stepStone]);
      m.position.set(x0 + w / 2, top / 2, (S.z0 + S.z1) / 2);
      m.castShadow = true; m.receiveShadow = true;
      this.root.add(m);
      this.physics.addBox(x0 + w / 2, (S.z0 + S.z1) / 2, w, d, top, 0, 'step');
      // basamak kenarı (açık renk şerit)
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, d), this.mats.white);
      lip.position.set(x0 + 0.12, top + 0.02, (S.z0 + S.z1) / 2);
      this.root.add(lip);
      // basamaklarda mama sırası
      for (let z = S.z0 + 2; z < S.z1 - 1; z += 2.6) this.spawnPoints.push({ x: x0 + 1.6, y: top, z, kind: 'plat' });
    }
    this.cameraBlockers.push(...this.root.children.slice(-S.steps * 2));
    this.minimap.rects.push({ x: (S.x0 + S.x1) / 2, z: (S.z0 + S.z1) / 2, w: S.x1 - S.x0, d: S.z1 - S.z0, c: '#c8b89a', label: 'Stepler', steps: true });
    this.fishSpots.push([S.x1 - 1.2, S.z0 + 1.4]);
    // tepe saksıları (botanik defne çalısı)
    for (const z of [S.z0 + 1, S.z1 - 1]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.8, 16), this.mats.concrete);
      pot.position.set(S.x1 - 1, 5.4, z); pot.castShadow = true; pot.receiveShadow = true; this.root.add(pot);
      const bush = this._makeBotanicalShrub(0.76);
      bush.position.set(S.x1 - 1, 5.82, z);
      this.root.add(bush);
      this.physics.addCyl(S.x1 - 1, z, 0.6, 5.8);
    }
  }

  _buildOtopark() {
    const r = this.rnd;
    const carColors = ['#8c2b22', '#263442', '#d9d8d4', '#636c73', '#235c85', '#1d695b', '#b89430', '#483b5c', '#9c4e24', '#2b3540'];
    // Heykelsi aerodinamik sedan profilleri, 5-kollu alaşım jant, krom çıta, DRL & TR plaka
    const cg = createSculptedCarGeos();
    const bodyG = cg.sedanBodyG;
    const cabG = cg.sedanCabG;
    const tireG = cg.tireG;
    const rimG = cg.rimG;
    const hubG = cg.hubG;
    const bumperG = cg.bumperG;
    const grilleG = cg.grilleG;
    const mirrorG = cg.mirrorG;
    const lightG = cg.drlG;
    const chromeTrimG = cg.chromeTrimG;
    const plateG = cg.plateG;
    const plateMat = cg.plateMat;

    const bodyMat = new THREE.MeshPhysicalMaterial({ roughness: 0.18, metalness: 0.68, clearcoat: 1.0, clearcoatRoughness: 0.06 });
    const cabMat = new THREE.MeshPhysicalMaterial({ color: '#141e29', roughness: 0.04, metalness: 0.9, clearcoat: 1.0 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c4cad1', roughness: 0.2, metalness: 0.92 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1c2026', roughness: 0.65, metalness: 0.3 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff2c4', emissiveIntensity: 0.12 });
    const tailMat = new THREE.MeshStandardMaterial({ color: '#7a0a0a', emissive: '#ff2a2a', emissiveIntensity: 0.12 });
    const carAOG = new THREE.PlaneGeometry(2.8, 5.2).rotateX(-Math.PI / 2);
    const carAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.56, depthWrite: false });
    this.nightMaterials.push({ mat: headMat, base: 0.12, night: 2.3 }, { mat: tailMat, base: 0.12, night: 1.7 });

    let idx = 0;
    for (const rowZ of [-38, -56]) {
      for (let x = OTOPARK.x0 + 4.2; x <= OTOPARK.x1 - 2; x += 4.4) {
        if (r() < 0.3 && idx !== 1) { idx++; continue; }
        const flip = rowZ < -47 ? 0 : Math.PI;
        const fz = flip ? -1 : 1;
        const col = carColors[(r() * carColors.length) | 0];
        this.inst('carAO', carAOG, carAOMat, this.M(x, 0.024, rowZ, flip), { cast: false, receive: false });
        this.inst('carBody', bodyG, bodyMat, this.M(x, 0.26, rowZ, flip), { color: col });
        this.inst('carCab', cabG, cabMat, this.M(x, 1.07, rowZ - fz * 0.08, flip));
        this.inst('carTrim', chromeTrimG, rimMat, this.M(x, 1.08, rowZ - fz * 0.10, flip), { cast: false });
        this.inst('carBumperF', bumperG, trimMat, this.M(x, 0.36, rowZ + fz * 2.14, flip));
        this.inst('carBumperR', bumperG, trimMat, this.M(x, 0.38, rowZ - fz * 2.14, flip));
        this.inst('carGrille', grilleG, rimMat, this.M(x, 0.62, rowZ + fz * 2.20, flip), { cast: false });
        this.inst('carPlate', plateG, plateMat, this.M(x, 0.40, rowZ + fz * 2.26, flip), { cast: false });
        for (const sx of [-0.95, 0.95]) {
          this.inst('carMirror', mirrorG, bodyMat, this.M(x + sx, 1.14, rowZ + fz * 0.68, flip), { color: col, cast: false });
        }
        for (const [wx, wz] of [[-0.86, -1.36], [0.86, -1.36], [-0.86, 1.36], [0.86, 1.36]]) {
          this.inst('carWheel', tireG, tireMat, this.M(x + wx, 0.34, rowZ + wz));
          this.inst('carRim', rimG, rimMat, this.M(x + wx, 0.34, rowZ + wz), { cast: false });
          this.inst('carHub', hubG, trimMat, this.M(x + wx, 0.34, rowZ + wz), { cast: false });
        }
        for (const lx of [-0.62, 0.62]) {
          this.inst('carHead', lightG, headMat, this.M(x + lx, 0.72, rowZ + fz * 2.20), { cast: false });
          this.inst('carTail', lightG, tailMat, this.M(x + lx, 0.80, rowZ - fz * 2.20), { cast: false });
        }
        this.physics.addBox(x, rowZ, 1.9, 4.2, 1.03, 0, 'car');
        this.physics.addBox(x, rowZ - fz * 0.14, 1.65, 2.2, 1.62, 0, 'carcab');
        this.carSpots.push({ x, z: rowZ - fz * 0.14, top: 1.62 });
        this.spawnPoints.push({ x, y: 1.03, z: rowZ + 1.6 * fz, kind: 'plat' });
        idx++;
      }
    }
    this.minimap.rects.push({ x: (OTOPARK.x0 + OTOPARK.x1) / 2, z: (OTOPARK.z0 + OTOPARK.z1) / 2, w: OTOPARK.x1 - OTOPARK.x0, d: OTOPARK.z1 - OTOPARK.z0, c: '#4a4d52', label: 'Otopark', ground: true });
    const c5 = this.carSpots[Math.min(5, this.carSpots.length - 1)];
    this.fishSpots.push([c5.x, c5.z]);
  }

  _buildYuva() {
    const g = new THREE.Group();
    g.position.set(0, 0, -3.2);
    const W = 3.2, D = 2.4, H = 1.4;
    const contactTex = blobShadowTexture();
    const yuvaAO = new THREE.Mesh(
      new THREE.PlaneGeometry(4.9, 4.1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    yuvaAO.position.set(0, 0.025, 0.35);
    g.add(yuvaAO);

    // Arka ve yan ana ahşap gövde (gerçek derinlikli girintili kedi yuvası!)
    const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), this.mats.wood);
    walls.position.y = H / 2 + 0.15; walls.castShadow = true; walls.receiveShadow = true; g.add(walls);
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, 0.16, D + 0.44), this.mats.woodDark);
    base.position.y = 0.08; base.receiveShadow = true; g.add(base);

    // Ön ahşap veranda güvertesi & 2 pahlı sundurma direği
    const porch = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.12, 0.96), this.mats.woodDark);
    porch.position.set(0, 0.06, D / 2 + 0.46); porch.receiveShadow = true; porch.castShadow = true; g.add(porch);
    const porchStep = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, 0.06, 0.32), this.mats.wood);
    porchStep.position.set(0, 0.03, D / 2 + 1.05); porchStep.receiveShadow = true; g.add(porchStep);
    // Anadolu geometrik kilim paspas
    const kilim = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.74).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: kilimMatTexture(), roughness: 0.94 })
    );
    kilim.position.set(0, 0.125, D / 2 + 0.48); kilim.receiveShadow = true; g.add(kilim);
    const vineLeafMat = new THREE.MeshStandardMaterial({
      map: leafSprigTexture(), alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.78
    });
    const budMatCream = new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.65 });
    const budMatPink = new THREE.MeshStandardMaterial({ color: '#f5a3b7', roughness: 0.65 });
    const lanternPoolMat = new THREE.MeshBasicMaterial({
      map: glowPoolTexture(), color: '#ffbe66', transparent: true, opacity: 0.34,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: '#ffe8b0', emissive: '#ffaa44', emissiveIntensity: 1.6, roughness: 0.22
    });
    this.nightMaterials.push({ mat: lanternGlassMat, base: 0.75, night: 2.8 });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, H + 0.02, 0.11), this.mats.woodDark);
      post.position.set(sx * (W / 2 - 0.08), H / 2 + 0.12, D / 2 + 0.78);
      post.castShadow = true; g.add(post);

      // Veranda direğine sarılan tırmanıcı sarmaşık & minik çiçek tomurcukları
      for (let vi = 0; vi < 6; vi++) {
        const va = vi * 1.15 + (sx > 0 ? 0.5 : 0);
        const vy = 0.24 + vi * 0.21;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), vineLeafMat);
        leaf.position.set(
          sx * (W / 2 - 0.08) + Math.cos(va) * 0.09,
          vy,
          D / 2 + 0.78 + Math.sin(va) * 0.09
        );
        leaf.rotation.set(-0.3 + (vi % 2) * 0.2, va, 0.25 * sx);
        g.add(leaf);
        if (vi % 2 === 1) {
          const bud = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), vi === 3 ? budMatPink : budMatCream);
          bud.position.set(
            sx * (W / 2 - 0.08) + Math.cos(va + 0.35) * 0.125,
            vy + 0.03,
            D / 2 + 0.78 + Math.sin(va + 0.35) * 0.125
          );
          g.add(bud);
        }
      }

      // Basamağın iki yanında oymalı taş veranda fenerleri (world z = -0.95)
      const ln = new THREE.Group();
      ln.position.set(sx * 1.42, 0, D / 2 + 1.05);
      const lnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 6), this.mats.stone);
      lnBase.position.y = 0.07; lnBase.castShadow = true; ln.add(lnBase);
      const lnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 6), this.mats.stone);
      lnPost.position.y = 0.27; lnPost.castShadow = true; ln.add(lnPost);
      const lnDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.06, 6), this.mats.stone);
      lnDeck.position.y = 0.43; ln.add(lnDeck);
      const lnGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.18, 6), lanternGlassMat);
      lnGlass.position.y = 0.55; ln.add(lnGlass);
      const lnRoof = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.16, 6), this.mats.stone);
      lnRoof.position.y = 0.72; lnRoof.castShadow = true; ln.add(lnRoof);
      const lnCap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), this.mats.stone);
      lnCap.position.y = 0.82; ln.add(lnCap);
      const lnPool = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55).rotateX(-Math.PI / 2), lanternPoolMat);
      lnPool.position.y = 0.028; ln.add(lnPool);
      g.add(ln);
    }

    // Doğal kiremit/shingle çatı + koyu ahşap alın tahtası + dışarı taşan mertek uçları
    const rh = 0.88;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-W / 2 - 0.42, 0); roofShape.lineTo(0, rh); roofShape.lineTo(W / 2 + 0.42, 0); roofShape.closePath();
    const rg = new THREE.ExtrudeGeometry(roofShape, { depth: D + 1.38, bevelEnabled: false });
    rg.translate(0, 0, -(D + 0.4) / 2);
    const roof = new THREE.Mesh(rg, [this.mats.woodDark, this.mats.roofX]);
    roof.position.y = H + 0.14; roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, D + 1.44), this.mats.metal);
    ridge.position.set(0, H + 0.14 + rh + 0.04, 0.49); g.add(ridge);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.13, H, 0.13), this.mats.woodDark);
        corner.position.set(sx * (W / 2 - 0.01), H / 2 + 0.15, sz * (D / 2 - 0.01));
        g.add(corner);
      }
      // Sundurma kirişi
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.0), this.mats.woodDark);
      beam.position.set(sx * (W / 2 - 0.08), H + 0.11, D / 2 + 0.40); g.add(beam);
      // 45° ahşap sundurma göğüslemesi (knee brace)
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.46, 0.075), this.mats.woodDark);
      brace.position.set(sx * (W / 2 - 0.08), H - 0.08, D / 2 + 0.61);
      brace.rotation.x = Math.PI / 4;
      brace.castShadow = true; g.add(brace);
    }
    // Ön üçgen alınlığı çerçeveleyen koyu/krem pahlı çatı alın tahtaları (bargeboards), panjur ızgara & mahya alemi
    const bargeLen = Math.hypot(W / 2 + 0.44, rh) + 0.06;
    const bargeAng = Math.atan2(rh, W / 2 + 0.44);
    const creamTrimMat = new THREE.MeshStandardMaterial({ color: '#d8cdbc', roughness: 0.72 });
    for (const sx of [-1, 1]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(bargeLen, 0.11, 0.08), this.mats.woodDark);
      barge.position.set(sx * (W / 4 + 0.22), H + 0.14 + rh * 0.5, D / 2 + 0.99);
      barge.rotation.z = sx * -bargeAng;
      barge.castShadow = true; g.add(barge);
      const bargeTrim = new THREE.Mesh(new THREE.BoxGeometry(bargeLen * 0.98, 0.032, 0.092), creamTrimMat);
      bargeTrim.position.set(sx * (W / 4 + 0.22), H + 0.14 + rh * 0.5 - 0.038, D / 2 + 0.995);
      bargeTrim.rotation.z = sx * -bargeAng;
      g.add(bargeTrim);
    }
    // Üçgen alınlık havalandırma panjuru (yatay çıtalı ızgara)
    for (let li = 0; li < 4; li++) {
      const lw = 0.78 - li * 0.15;
      const louver = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.042, 0.05), creamTrimMat);
      louver.position.set(0, H + 0.34 + li * 0.085, D / 2 + 0.99);
      louver.rotation.x = 0.28;
      g.add(louver);
    }
    // Mahya ucu ahşap alem (finial)
    const finialPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 0.26, 8), this.mats.woodDark);
    finialPost.position.set(0, H + 0.14 + rh + 0.14, D / 2 + 0.99); g.add(finialPost);
    const finialCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.28, metalness: 0.86 }));
    finialCap.position.set(0, H + 0.14 + rh + 0.27, D / 2 + 0.99); g.add(finialCap);
    for (let r = 0; r < 6; r++) {
      const rz = -D / 2 + r * 0.56;
      for (const sx of [-1, 1]) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.07), this.mats.woodDark);
        rafter.position.set(sx * (W / 2 + 0.34), H + 0.13, rz + 0.25);
        rafter.rotation.z = sx * -0.44;
        g.add(rafter);
      }
    }

    // 2 adet gerçek 0.42m derinlikli kemerli kedi girişi + sıcak ahşap iç doku + fener + ekoseli battaniye!
    const alcTex = alcoveInteriorTexture();
    const innerGlowMat = new THREE.MeshStandardMaterial({
      map: alcTex, emissiveMap: alcTex, emissive: '#ffba66', emissiveIntensity: 0.36, roughness: 0.88
    });
    const recessWallMat = new THREE.MeshStandardMaterial({ color: '#2b190d', roughness: 0.92 });
    const frameMat = this.mats.woodDark;
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#dfd5c3', roughness: 0.94 });
    const blanketMat = new THREE.MeshStandardMaterial({ color: '#a84f34', roughness: 0.96 });
    const brassLanternMat = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffaa44', emissiveIntensity: 1.8, roughness: 0.2 });
    this.nightMaterials.push({ mat: innerGlowMat, base: 0.36, night: 1.05 });
    this.nightMaterials.push({ mat: brassLanternMat, base: 1.2, night: 3.4 });
    for (const ox of [-0.68, 0.68]) {
      const alcove = new THREE.Group();
      alcove.position.set(ox, 0.16, D / 2 + 0.015);
      // Gerçek 0.42m derinlikli girinti yan/üst/alt çerçevesi
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.42), recessWallMat); jambL.position.set(-0.39, 0.37, 0.21); alcove.add(jambL);
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.42), recessWallMat); jambR.position.set(0.39, 0.37, 0.21); alcove.add(jambR);
      const hoodArch = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.42, 22, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), recessWallMat);
      hoodArch.material = new THREE.MeshStandardMaterial({ color: '#2b190d', roughness: 0.92, side: THREE.DoubleSide });
      hoodArch.position.set(0, 0.72, 0.21); alcove.add(hoodArch);
      // Derin ahşap iç duvar + sıcak fener ışık düşüşü
      const archBack = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.72), innerGlowMat);
      archBack.position.set(0, 0.36, 0.015); alcove.add(archBack);
      const archCap = new THREE.Mesh(new THREE.CircleGeometry(0.38, 22, 0, Math.PI), innerGlowMat);
      archCap.position.set(0, 0.72, 0.015); alcove.add(archCap);
      // Katlanmış krem yastık + terakota ekoseli polar battaniye
      const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 0.09, 16), cushionMat);
      cush.scale.set(1.0, 1.0, 0.72); cush.position.set(0, 0.05, 0.14); alcove.add(cush);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.24), blanketMat);
      blanket.position.set(0.06, 0.095, 0.18); blanket.rotation.y = 0.16; alcove.add(blanket);
      const blanketFold = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.10), cushionMat);
      blanketFold.position.set(0.05, 0.118, 0.24); blanketFold.rotation.y = 0.16; alcove.add(blanketFold);
      // Kemer tepesinde asılı küçük pirinç fener küresi (kemer tepesi y=1.10)
      const lanternCord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.19, 6), this.mats.metal);
      lanternCord.position.set(0, 1.005, 0.18); alcove.add(lanternCord);
      const lanternGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), brassLanternMat);
      lanternGlobe.position.set(0, 0.90, 0.18); alcove.add(lanternGlobe);
      // Kalın dış ahşap kemer çerçeve
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.09), frameMat); trimL.position.set(-0.40, 0.37, 0.42); alcove.add(trimL);
      const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.09), frameMat); trimR.position.set(0.40, 0.37, 0.42); alcove.add(trimR);
      const trimArc = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.045, 8, 22, Math.PI), frameMat); trimArc.position.set(0, 0.72, 0.42); alcove.add(trimArc);
      g.add(alcove);
    }

    // Ön saçak altı sarkık siyah kablo + pirinç duylu 9 sıcak Edison ampulü (tabelanın üstünde temiz hizada!)
    const eavePts = [];
    for (let ei = 0; ei <= 10; ei++) {
      const et = ei / 10;
      const ex = -W / 2 + 0.12 + et * (W - 0.24);
      const sag = Math.sin(et * Math.PI) * 0.08;
      eavePts.push(new THREE.Vector3(ex, H + 0.16 - sag, D / 2 + 0.92));
    }
    const eaveCurve = new THREE.CatmullRomCurve3(eavePts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(eaveCurve, 18, 0.009, 4, false), new THREE.MeshBasicMaterial({ color: '#18181c' })));
    const brassSockMat = new THREE.MeshStandardMaterial({ color: '#c99b42', roughness: 0.28, metalness: 0.9 });
    const edisonBulbMat = new THREE.MeshBasicMaterial({ color: '#ffdfa0', toneMapped: false });
    for (let bi = 0; bi < 9; bi++) {
      const p = eaveCurve.getPoint((bi + 0.5) / 9);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.04, 8), brassSockMat);
      sock.position.set(p.x, p.y - 0.022, p.z); g.add(sock);
      const eb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), edisonBulbMat);
      eb.position.set(p.x, p.y - 0.058, p.z); g.add(eb);
    }

    // Köknar ve yuva köşelerinde 2 adet alçak sıcak kehribar zemin uplight armatürü
    const uplightGlowMat = new THREE.MeshBasicMaterial({ map: glowPoolTexture(), color: '#ffc270', transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [ux, uz] of [[-1.92, -1.55], [4.35, -3.55]]) {
      const uCan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.08, 12), this.mats.metal);
      uCan.position.set(ux, 0.04, uz); this.root.add(uCan);
      const uLens = new THREE.Mesh(new THREE.CircleGeometry(0.068, 12).rotateX(-Math.PI / 2), brassLanternMat);
      uLens.position.set(ux, 0.082, uz); this.root.add(uLens);
      const uPool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2), uplightGlowMat);
      uPool.position.set(ux, 0.029, uz); this.root.add(uPool);
    }

    // Yuva önü sıcak karşılama ışığı
    this.yuvaLight = new THREE.PointLight('#ffaa55', 2.2, 16, 1.5);
    this.yuvaLight.position.set(0, 1.55, -1.0);
    this.root.add(this.yuvaLight);
    // tabela (sundurma alınlığında, saçaktan ve ampullerden net ayrılmış)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.62), new THREE.MeshStandardMaterial({ map: signTexture('BUHAY', 'Kedi Yuvası', '#253954', { aspect: 1.48 / 0.62 }), emissive: '#ffffff', emissiveIntensity: 0 }));
    sign.material.emissiveMap = sign.material.map;
    this.nightMaterials.push({ mat: sign.material, base: 0, night: 0.28 });
    sign.position.set(0, 1.18, D / 2 + 0.97); g.add(sign);
    this.root.add(g);
    this.cameraBlockers.push(walls);
    this.physics.addBox(0, -3.2, W + 0.4, D + 0.4, 1.55);
    this.physics.addBox(0, -3.2, 1.2, D + 0.4, 2.3);
    this.fishSpots.push([0, -3.2]);

    // Ahşap tepsi içinde fırçalanmış çelik mama ve su kapları
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.78), this.mats.woodDark);
    tray.position.set(0, 0.025, -3.2 + D / 2 + 1.42); tray.receiveShadow = true; this.root.add(tray);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.22, metalness: 0.92 });
    const bowlG = new THREE.CylinderGeometry(0.28, 0.22, 0.14, 22);
    for (const [bx, isWater] of [[-0.48, false], [0.48, true]]) {
      const b = new THREE.Mesh(bowlG, steelMat);
      b.position.set(bx, 0.10, -3.2 + D / 2 + 1.42); b.castShadow = true; this.root.add(b);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 22).rotateX(Math.PI / 2), steelMat);
      rim.position.set(bx, 0.17, -3.2 + D / 2 + 1.42); this.root.add(rim);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), isWater ? this.mats.water : this.mats.kibble);
      fill.rotation.x = -Math.PI / 2; fill.position.set(bx, 0.155, -3.2 + D / 2 + 1.42); this.root.add(fill);
      if (!isWater) {
        // 3B fırınlanmış mama tanesi tepeciği
        const pelletG = new THREE.DodecahedronGeometry(0.036, 0);
        pelletG.scale(1.15, 0.65, 1.0);
        const pelletMat = new THREE.MeshStandardMaterial({ color: '#7a451c', roughness: 0.68 });
        for (let pi = 0; pi < 18; pi++) {
          const pa = pi * 2.39996;
          const pr = Math.sqrt(pi / 18) * 0.17;
          const py = 0.168 + (1 - pr / 0.19) * 0.045;
          const pel = new THREE.Mesh(pelletG, pelletMat);
          pel.position.set(bx + Math.cos(pa) * pr, py, -3.2 + D / 2 + 1.42 + Math.sin(pa) * pr);
          pel.rotation.set(pi * 0.5, pa, pi * 0.3);
          this.root.add(pel);
        }
      }
    }

    // Sıcak kehribar Edison ampul dizisi (göz yormayan sinematik tungsten tonları!)
    const bulbG = new THREE.SphereGeometry(0.044, 8, 6);
    const colors = ['#ffdf9e', '#ffc266', '#ffaa44', '#ffe9bd'];
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const bulbs = new THREE.InstancedMesh(bulbG, bulbMat, 46);
    let k = 0;
    for (let i = 0; i < 23; i++) {
      const t = i / 22;
      const x = -W / 2 - 0.38 + t * (W + 0.76);
      const y = H + 0.14 + (1 - Math.abs(t - 0.5) * 2) * rh + 0.03;
      for (const z of [D / 2 + 0.88, -D / 2 - 0.18]) {
        bulbs.setMatrixAt(k, this.M(x, y, -3.2 + z));
        bulbs.setColorAt(k, new THREE.Color(colors[k % colors.length]));
        k++;
      }
    }
    this.root.add(bulbs);
    this.festive = { mesh: bulbs, colors };

    // Gerçekçi botanik köknar ağacı (slatlı sedir saksı + katı koni YOK, 12 kademeli tüylü iğne yaprak dalları + şampanya/bakır süsler!)
    const tree = new THREE.Group();
    tree.position.set(5.2, 0, -4.5);
    const treeAO = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.58, depthWrite: false })
    );
    treeAO.position.y = 0.025; tree.add(treeAO);
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 1.18), this.mats.woodDark);
    planter.position.y = 0.27; planter.castShadow = true; planter.receiveShadow = true; tree.add(planter);
    // Ferforje demir kuşak bantları & dikey köşe çıtaları
    for (const hy of [0.16, 0.40]) {
      const hoop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.048, 1.22), this.mats.metal);
      hoop.position.y = hy; hoop.castShadow = true; tree.add(hoop);
    }
    for (const sx of [-0.57, 0.57]) {
      for (const sz of [-0.57, 0.57]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.56, 0.085), this.mats.wood);
        slat.position.set(sx, 0.28, sz); tree.add(slat);
      }
    }
    const planterRim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 1.28), this.mats.wood);
    planterRim.position.y = 0.54; tree.add(planterRim);
    const planterGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.05, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffbe6b', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    planterGlow.position.y = 0.031; tree.add(planterGlow);
    const mulch = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b2016', roughness: 0.98 }));
    mulch.position.y = 0.545; tree.add(mulch);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.145, 3.6, 10), this.mats.woodDark);
    trunk.position.y = 2.0; trunk.castShadow = true; tree.add(trunk);

    const pineTex = pineBranchTexture();
    const boughColors = ['#2d5431', '#234527', '#38633b'];
    const boughMats = boughColors.map((col) => {
      const bm = new THREE.MeshStandardMaterial({
        map: pineTex, alphaTest: 0.24, side: THREE.DoubleSide, roughness: 0.78, color: col
      });
      bm.customProgramCacheKey = () => 'buhay-fir-bough-v53';
      bm.onBeforeCompile = (sh) => {
        sh.uniforms.uPbrNight = pbrGlobals.uPbrNight;
        sh.fragmentShader = 'uniform float uPbrNight;\n' + sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `vec3 vBough = normalize(vViewPosition);
          float bss = pow(max(1.0 - clamp(abs(dot(normalize(normal), vBough)), 0.0, 1.0), 0.0001), 2.4);
          gl_FragColor.rgb += vec3(0.24, 0.34, 0.14) * bss * 0.16 * (1.0 - uPbrNight * 0.75);
          #include <dithering_fragment>`
        );
      };
      return bm;
    });
    const boughCardG = new THREE.PlaneGeometry(1.0, 1.0);
    // 12 organik sarkık dal kademesi (her açıdan hacimli ve aydınlık çam silueti!)
    for (let tier = 0; tier < 12; tier++) {
      const f = tier / 11;
      const y = 0.82 + f * 3.0;
      const rad = 1.62 * (1 - Math.pow(f, 0.95) * 0.82);
      const count = Math.max(4, Math.round(9 - f * 5));
      for (let bi = 0; bi < count; bi++) {
        const ang = (bi / count) * Math.PI * 2 + tier * 0.61;
        const bm = boughMats[(tier + bi) % boughMats.length];
        const card = new THREE.Mesh(boughCardG, bm);
        const sz = rad * 1.15 + 0.22;
        card.scale.set(sz, sz, 1);
        card.position.set(Math.cos(ang) * rad * 0.36, y, Math.sin(ang) * rad * 0.36);
        card.rotation.order = 'YXZ';
        card.rotation.y = -ang + Math.PI / 2;
        card.rotation.x = 0.72 + (1 - f) * 0.24;
        card.castShadow = true; card.receiveShadow = true;
        tree.add(card);
      }
    }
    // Köknar etrafına sarılı 28 sıcak altın mikro peri ışığı
    const microBulbG = new THREE.SphereGeometry(0.028, 7, 5);
    const microBulbMat = new THREE.MeshBasicMaterial({ color: '#ffe19c', toneMapped: false });
    const microBulbs = new THREE.InstancedMesh(microBulbG, microBulbMat, 28);
    for (let mi = 0; mi < 28; mi++) {
      const f = mi / 27;
      const my = 0.92 + f * 2.86;
      const mrad = 1.38 * (1 - Math.pow(f, 0.92) * 0.82);
      const ma = f * Math.PI * 8.5;
      microBulbs.setMatrixAt(mi, this.M(Math.cos(ma) * mrad, my, Math.sin(ma) * mrad));
    }
    tree.add(microBulbs);
    this.treeMicroBulbs = microBulbs;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: '#ffeaab', toneMapped: false }));
    star.position.y = 4.02; tree.add(star);
    this.festiveStar = star;
    const ornCols = ['#e8c878', '#c97f4a', '#efe8dc', '#d4a652'];
    const orn = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.068, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.14, metalness: 0.9, clearcoat: 1.0, emissive: '#ffcf80', emissiveIntensity: 0.16 }),
      34
    );
    for (let i = 0; i < 34; i++) {
      const lvl = i / 34;
      const y = 0.92 + lvl * 2.7;
      const rad = (1.28 - lvl * 0.98);
      const a = i * 2.4;
      orn.setMatrixAt(i, this.M(Math.cos(a) * rad, y, Math.sin(a) * rad));
      orn.setColorAt(i, new THREE.Color(ornCols[i % ornCols.length]));
    }
    tree.add(orn);
    this.festiveOrn = orn;
    this.festiveOrnCols = ornCols;
    this.root.add(tree);
    this.physics.addCyl(5.2, -4.5, 1.2, 4);

    // Kuzey Meydan mimari granit bordür halkası (düşük, kedi takılmaz)
    const curb = new THREE.Mesh(new THREE.TorusGeometry(12.85, 0.16, 8, 56).rotateX(Math.PI / 2), this.mats.stone);
    curb.scale.set(1, 0.42, 1);
    curb.position.y = 0.032;
    curb.receiveShadow = true;
    this.root.add(curb);

    // BUHAY Yuvası iki yanında çömlekçi çarkı amfora terakota saksılar & botanik defne çalıları
    const terraCv = terracottaTexture();
    const urnMat = enhancePhotorealMaterial(new THREE.MeshStandardMaterial({
      map: canvasTexture(terraCv, { repeat: [1, 1] }),
      normalMap: normalFromCanvas(terraCv, { repeat: [1, 1], strength: 2.4 }),
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.74
    }), { groundAO: 0.28, macroVar: 0.07, wetDarken: 0.24, wetRough: 0.45, microDetail: 0.09 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#332418', roughness: 0.98 });
    const urnProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.20, 0.0),
      new THREE.Vector2(0.22, 0.05),
      new THREE.Vector2(0.19, 0.10),
      new THREE.Vector2(0.31, 0.25),
      new THREE.Vector2(0.35, 0.38),
      new THREE.Vector2(0.31, 0.47),
      new THREE.Vector2(0.36, 0.52),
      new THREE.Vector2(0.34, 0.55),
      new THREE.Vector2(0.28, 0.53)
    ];
    const urnGeo = new THREE.LatheGeometry(urnProfile, 24);
    for (const ux of [-2.45, 2.45]) {
      const ug = new THREE.Group();
      ug.position.set(ux, 0, -1.75);
      const uAO = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.54, depthWrite: false }));
      uAO.position.y = 0.024; ug.add(uAO);
      const pot = new THREE.Mesh(urnGeo, urnMat);
      pot.castShadow = true; pot.receiveShadow = true; ug.add(pot);
      const soil = new THREE.Mesh(new THREE.CircleGeometry(0.29, 18).rotateX(-Math.PI / 2), soilMat);
      soil.position.y = 0.50; ug.add(soil);
      const bush = this._makeBotanicalShrub(0.46);
      bush.position.y = 0.48;
      ug.add(bush);
      this.root.add(ug);
      this.physics.addCyl(ux, -1.75, 0.38, 0.92);
    }

    // 6 adet alçak bronz bahçe aydınlatma babası (bollard)
    const bollGlowMat = new THREE.MeshStandardMaterial({ color: '#ffe5ad', emissive: '#ffbc61', emissiveIntensity: 0.3, roughness: 0.2 });
    this.nightMaterials.push({ mat: bollGlowMat, base: 0.3, night: 4.5 });
    for (let bi = 0; bi < 6; bi++) {
      const ang = (bi / 6) * Math.PI * 2 + 0.52;
      const bx = Math.cos(ang) * 10.2, bz = Math.sin(ang) * 10.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.62, 10), this.mats.metal);
      post.position.set(bx, 0.31, bz); post.castShadow = true; this.root.add(post);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), bollGlowMat);
      band.position.set(bx, 0.68, bz); this.root.add(band);
      const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.07, 10), this.mats.metal);
      bCap.position.set(bx, 0.78, bz); this.root.add(bCap);
      this.physics.addCyl(bx, bz, 0.14, 0.85);
    }

    this.minimap.circles.push({ x: 0, z: 0, r: 13, c: '#cbbd9f' });

    // BUHAY Yuvası sol yanında Jüt Halatlı Kedi Tırmalama Direği (Pençe Keskinliği buff!)
    const spX = -3.55, spZ = -2.4;
    const spGrp = new THREE.Group();
    spGrp.position.set(spX, 0, spZ);
    const spAO = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.5, depthWrite: false }));
    spAO.position.y = 0.024; spGrp.add(spAO);
    const spBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.39, 0.08, 18), this.mats.woodDark);
    spBase.position.y = 0.04; spBase.castShadow = true; spBase.receiveShadow = true; spGrp.add(spBase);
    // Jüt halat sarımlı gövde (prosedürel yatay çizgili)
    const sisalCv = makeCanvas(64, 128), sctx = sisalCv.getContext('2d');
    sctx.fillStyle = '#c2a46d'; sctx.fillRect(0, 0, 64, 128);
    for (let sy = 0; sy < 128; sy += 4) {
      sctx.fillStyle = sy % 8 === 0 ? 'rgba(92,68,36,0.45)' : 'rgba(235,216,172,0.28)';
      sctx.fillRect(0, sy, 64, 2);
    }
    const sisalMat = new THREE.MeshStandardMaterial({ map: canvasTexture(sisalCv, { repeat: [2, 3] }), roughness: 0.96 });
    const spPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.88, 14), sisalMat);
    spPole.position.y = 0.52; spPole.castShadow = true; spGrp.add(spPole);
    const spTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 16), new THREE.MeshStandardMaterial({ color: '#dfd6c5', roughness: 0.98 }));
    spTop.position.y = 0.98; spTop.castShadow = true; spGrp.add(spTop);
    const spToy = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: '#d96b38', roughness: 0.7 }));
    spToy.position.set(0.18, 0.82, 0.06); spGrp.add(spToy);
    const spCord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), sisalMat);
    spCord.position.set(0.18, 0.91, 0.06); spGrp.add(spCord);
    this.root.add(spGrp);
    this.physics.addCyl(spX, spZ, 0.34, 1.04);
    this.scratchPost = { x: spX, z: spZ };

    // Kampüste 3 adet Karton Kutu Saklanma Noktası (Haydut'tan gizlenme & hızlı yıldız soğuma!)
    this.hideBoxes = [];
    const boxMat = new THREE.MeshStandardMaterial({ color: '#b88c58', roughness: 0.92, side: THREE.DoubleSide });
    const boxDarkMat = new THREE.MeshStandardMaterial({ color: '#6b4e2f', roughness: 0.96 });
    const boxCoords = [[7.2, 2.6, -0.4], [-32.5, 57.5, 0.3], [36.0, -34.0, 0.8]];
    for (const [bx, bz, bry] of boxCoords) {
      const bg = new THREE.Group();
      bg.position.set(bx, 0, bz);
      bg.rotation.y = bry;
      const bAO = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.5, depthWrite: false }));
      bAO.position.y = 0.023; bg.add(bAO);
      const bw = 0.78, bh = 0.44, bd = 0.66;
      const bot = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd).rotateX(-Math.PI / 2), boxDarkMat);
      bot.position.y = 0.02; bg.add(bot);
      const sideF = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.03), boxMat); sideF.position.set(0, bh / 2, bd / 2); sideF.castShadow = true; bg.add(sideF);
      const sideB = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.03), boxMat); sideB.position.set(0, bh / 2, -bd / 2); sideB.castShadow = true; bg.add(sideB);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.03, bh, bd), boxMat); sideL.position.set(-bw / 2, bh / 2, 0); sideL.castShadow = true; bg.add(sideL);
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.03, bh, bd), boxMat); sideR.position.set(bw / 2, bh / 2, 0); sideR.castShadow = true; bg.add(sideR);
      // 4 açık karton kapak
      const flapF = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.02, 0.24), boxMat); flapF.position.set(0, bh + 0.03, bd / 2 + 0.10); flapF.rotation.x = 0.55; bg.add(flapF);
      const flapB = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.02, 0.24), boxMat); flapB.position.set(0, bh + 0.03, -bd / 2 - 0.10); flapB.rotation.x = -0.55; bg.add(flapB);
      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, bd), boxMat); flapL.position.set(-bw / 2 - 0.10, bh + 0.04, 0); flapL.rotation.z = 0.45; bg.add(flapL);
      const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, bd), boxMat); flapR.position.set(bw / 2 + 0.10, bh + 0.04, 0); flapR.rotation.z = -0.45; bg.add(flapR);
      this.root.add(bg);
      this.hideBoxes.push({ x: bx, z: bz, ry: bry });
    }

    // Heykelsi sekizgen oymalı traverten Boğaziçi Kedi Çeşmesi (x=6.4, z=-0.8)
    const fnX = 6.4, fnZ = -0.8;
    const fBuilt = buildSculptedFountain(this.mats);
    const fn = fBuilt.group;
    fn.position.set(fnX, 0, fnZ);
    const fnAO = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.50, depthWrite: false }));
    fnAO.position.y = 0.024; fn.add(fnAO);
    this.fountainStream = fBuilt.stream;
    this.fountainRipple = fBuilt.ripple;
    this.fountainGroup = fn;
    this.root.add(fn);
    this.physics.addCyl(fnX, fnZ, 0.88, 1.05);
    this.fountain = { x: fnX, z: fnZ };

    // Nostaljik detaylı kırmızı-pirinç Simitçi Arabası (x=-7.8, z=-2.2)
    const scX = -7.8, scZ = -2.2;
    const sc = buildSculptedSimitCart(this.mats);
    sc.position.set(scX, 0, scZ);
    sc.rotation.y = 0.42;
    this.simitCartGroup = sc;
    const scAO = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.50, depthWrite: false }));
    scAO.position.y = 0.024; sc.add(scAO);
    const scGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: glowPoolTexture(), color: '#ffbe66', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    scGlow.position.y = 0.027; sc.add(scGlow);
    const scSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.26),
      new THREE.MeshStandardMaterial({ map: signTexture('SİMİTÇİ', 'Boğaziçi', '#b82924', { aspect: 0.84 / 0.26 }) })
    );
    scSign.position.set(0, 0.64, 0.402); sc.add(scSign);
    this.root.add(sc);
    this.physics.addBox(scX, scZ, 1.5, 1.0, 2.02, 0, 'simit');
    this.simitCart = { x: scX, z: scZ };
  }

  // ---------- Aksesuarlar ----------
  _buildProps() {
    const r = this.rnd;
    // Heykelsi S-kıvrımlı döküm demir ayak & pahlı teak çıtalı park bankları
    const benchGeos = createSculptedBenchGeos();
    const slatG = benchGeos.seatSlatG;
    const frameG = benchGeos.frameG;
    const backG = benchGeos.backSlatG;
    const boltG = benchGeos.boltG;
    const brassBoltMat = new THREE.MeshStandardMaterial({ color: '#c49a45', roughness: 0.28, metalness: 0.88 });
    const propAOG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const propAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.44, depthWrite: false });
    this.benches = [];
    const bench = (x, z, ry) => {
      const c = Math.cos(ry), s = Math.sin(ry);
      this.inst('benchAO', propAOG, propAOMat, this.M(x, 0.022, z, ry, 2.35, 1, 0.95), { cast: false, receive: false });
      const local = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      for (let i = 0; i < 3; i++) {
        const [px, pz] = local(0, -0.17 + i * 0.165);
        this.inst('benchSlat', slatG, this.mats.wood, this.M(px, 0.52, pz, ry));
      }
      const [bx1, bz1] = local(0, -0.29);
      const [bx2, bz2] = local(0, -0.33);
      this.inst('benchBack', backG, this.mats.wood, this.M(bx1, 0.78, bz1, ry, 1, 1, 1, -0.14));
      this.inst('benchBack', backG, this.mats.wood, this.M(bx2, 0.98, bz2, ry, 1, 1, 1, -0.14));
      for (const lx of [-0.86, 0.86]) {
        const [fpx, fpz] = local(lx, 0);
        this.inst('benchFrame', frameG, this.mats.metal, this.M(fpx, 0.0, fpz, ry));
        for (const bz of [-0.17, 0.16]) {
          const [blx, blz] = local(lx, bz);
          this.inst('benchBolt', boltG, brassBoltMat, this.M(blx, 0.555, blz, ry), { cast: false });
        }
      }
      const w = Math.abs(c) * 1.94 + Math.abs(s) * 0.55, d = Math.abs(s) * 1.94 + Math.abs(c) * 0.55;
      this.physics.addBox(x, z, w, d, 0.55, 0, 'bench');
      this.spawnPoints.push({ x, y: 0.55, z, kind: 'plat' });
      this.benches.push({ x, z, ry });
    };

    // yol kenarlarına banklar ve lambalar
    const lampPts = [];
    for (const p of PATHS) {
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const dx = (bx - ax) / len, dz = (bz - az) / len;
        const nx = -dz, nz = dx;
        for (let s = 9; s < len - 4; s += 15) {
          const side = (Math.floor(s / 15) % 2) ? 1 : -1;
          const lx = ax + dx * s + nx * side * (PATH_W / 2 + 0.6);
          const lz = az + dz * s + nz * side * (PATH_W / 2 + 0.6);
          if (Math.hypot(lx, lz) < 15) continue;
          lampPts.push([lx, lz]);
          if (r() < 0.55) {
            const bxp = ax + dx * (s + 5) + nx * -side * (PATH_W / 2 + 0.9);
            const bzp = az + dz * (s + 5) + nz * -side * (PATH_W / 2 + 0.9);
            if (bxp < 81 && this.physics.topAt(bxp, bzp) === 0 && !this.benches.some((b) => Math.hypot(b.x - bxp, b.z - bzp) < 4.0)) {
              bench(bxp, bzp, Math.atan2(nx * side, nz * side));
            }
          }
        }
      }
    }
    // meydan halkası
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      lampPts.push([Math.cos(a) * 12, Math.sin(a) * 12]);
      if (i % 2 === 0 && i !== 6) { const b = a + 0.4; bench(Math.cos(b) * 10.6, Math.sin(b) * 10.6, Math.atan2(-Math.cos(b), -Math.sin(b))); }
    }
    // Kuzey Meydan çevresi pahlı 3B granit bordür halkası (yalnızca çim kenarlarında!)
    const curbG = new THREE.BoxGeometry(1.18, 0.10, 0.26);
    for (let ci = 0; ci < 72; ci++) {
      const a = (ci / 72) * Math.PI * 2;
      if (!this.isGrass(Math.cos(a) * 13.55, Math.sin(a) * 13.55)) continue;
      this.inst('plazaCurb', curbG, this.mats.stepStone, this.M(Math.cos(a) * 13.02, 0.04, Math.sin(a) * 13.02, -a + Math.PI / 2), { cast: false });
    }
    // C kapı yanında bank + çöp kutusu (kulübeye çıkış)
    bench(-77, 67.2, 0);
    // Manzara bankları (Boğaz'a bakan)
    for (const z of [-30, -15, 15, 30]) bench(88.2, z, Math.PI / 2);
    this.catnipSpots.push([88.2, -15]);

    // Viktoryen altıgen ferforje Boğaziçi park fenerleri + hacimsel ışık konileri
    const lampGeos = createSculptedLampGeos();
    const plinthG = lampGeos.plinthG;
    const poleG = lampGeos.poleG;
    const collarG = lampGeos.bracketG;
    const headG = lampGeos.lanternGlassG;
    const capG = lampGeos.lanternCapG;
    const cageRingG = lampGeos.cageRingG;
    const poolG = new THREE.PlaneGeometry(7.6, 7.6).rotateX(-Math.PI / 2);
    const coneG = new THREE.ConeGeometry(2.15, 4.15, 14, 1, true);
    const poolMat = new THREE.MeshBasicMaterial({ map: glowPoolTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color('#ffd394') }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldN;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 localPos = vec4(position, 1.0);
          vec3 localN = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            localN = mat3(instanceMatrix) * localN;
          #endif
          vec4 wp = modelMatrix * localPos;
          vWorldN = normalize(mat3(modelMatrix) * localN);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vWorldN;
        varying vec3 vViewDir;
        void main() {
          float fres = pow(max(dot(normalize(vWorldN), normalize(vViewDir)), 0.0), 2.8);
          float vFade = smoothstep(0.0, 0.45, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y)) * (0.28 + 0.72 * vUv.y);
          float a = fres * vFade * uOpacity;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor, a);
        }`
    });
    const haloMat = new THREE.SpriteMaterial({ map: glowPoolTexture(), color: '#ffcf88', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.poolMat = poolMat;
    this.coneMat = coneMat;
    this.lampHaloMat = haloMat;
    for (const [x, z] of lampPts) {
      if (this.physics.topAt(x, z) > 0) continue;
      this.inst('lampPole', poleG, this.mats.metal, this.M(x, 2.38, z));
      this.inst('lampPlinth', plinthG, this.mats.metal, this.M(x, 0.0, z));
      this.inst('lampAO', propAOG, propAOMat, this.M(x, 0.022, z, 0, 1.15, 1, 1.15), { cast: false, receive: false });
      this.inst('lampCollar', collarG, this.mats.metal, this.M(x, 3.96, z));
      this.inst('lampHead', headG, this.mats.lampHead, this.M(x, 4.38, z), { cast: false });
      this.inst('lampCage', cageRingG, this.mats.metal, this.M(x, 4.58, z), { cast: false });
      this.inst('lampCap', capG, this.mats.metal, this.M(x, 4.59, z));
      this.inst('lampPool', poolG, poolMat, this.M(x, 0.03, z), { cast: false, receive: false });
      this.inst('lampCone', coneG, coneMat, this.M(x, 2.20, z), { cast: false, receive: false });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(x, 4.30, z);
      halo.scale.set(2.8, 2.8, 1);
      this.root.add(halo);
      this.physics.addCyl(x, z, 0.18, 4.2);
      this.lampPositions.push([x, z]);
    }
    this.nightMaterials.push({ mat: this.mats.lampHead, base: 0.25, night: 3.6 });

    // Kuzey Meydan'da sarkan sıcak yılbaşı / kampüs ışık dizileri (catenary fairy lights!)
    const ringLamps = this.lampPositions
      .filter(([x, z]) => Math.hypot(x, z) < 13.5)
      .sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    if (ringLamps.length >= 4) {
      const wireMat = new THREE.MeshBasicMaterial({ color: '#1b1d24' });
      const fBulbG = new THREE.SphereGeometry(0.068, 8, 6);
      const fBulbMat = new THREE.MeshBasicMaterial({ color: '#ffd98e', toneMapped: false });
      this.fairyLightMat = fBulbMat;
      const bulbMats = [];
      for (let i = 0; i < ringLamps.length; i++) {
        const [ax, az] = ringLamps[i];
        const [bx, bz] = ringLamps[(i + 1) % ringLamps.length];
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const t = s / 10;
          const sag = Math.sin(t * Math.PI) * 0.95;
          const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = 4.05 - sag;
          pts.push(new THREE.Vector3(px, py, pz));
          if (s > 0 && s < 10) bulbMats.push(this.M(px, py - 0.07, pz));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        this.root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.016, 4, false), wireMat));
      }
      const fMesh = new THREE.InstancedMesh(fBulbG, fBulbMat, bulbMats.length);
      const fCols = ['#ffe39f', '#ffb36b', '#fff4d1', '#ff8c42'];
      bulbMats.forEach((m, idx) => {
        fMesh.setMatrixAt(idx, m);
        fMesh.setColorAt(idx, new THREE.Color(fCols[idx % fCols.length]));
      });
      this.root.add(fMesh);
    }

    // Yollara serpiştirilmiş doğal yaprak siluetli sonbahar yaprakları
    const lfShape = new THREE.Shape();
    lfShape.moveTo(0, -0.11);
    lfShape.quadraticCurveTo(0.085, -0.02, 0, 0.13);
    lfShape.quadraticCurveTo(-0.085, -0.02, 0, -0.11);
    const leafG = new THREE.ShapeGeometry(lfShape, 5).rotateX(-Math.PI / 2);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide });
    const leafCols = ['#c96f2d', '#d99636', '#a84e24', '#b88232', '#8f5928'];
    for (let i = 0; i < 280; i++) {
      const a = r() * Math.PI * 2, d = 3 + r() * 82;
      const lx = Math.cos(a) * d, lz = Math.sin(a) * d;
      if (this.physics.topAt(lx, lz) > 0.05) continue;
      this.inst('groundLeaf', leafG, leafMat, this.M(lx, 0.022, lz, r() * 6.28, 0.75 + r() * 0.65, 1, 0.75 + r() * 0.65), { color: leafCols[(r() * leafCols.length) | 0], cast: false });
    }

    // çöp kutuları
    const binG = new THREE.CylinderGeometry(0.33, 0.3, 1.0, 12);
    const binMat = new THREE.MeshStandardMaterial({ color: '#2f5d50', roughness: 0.6, metalness: 0.3 });
    const binPts = [[-78.2, 65.6], [4, 14], [-14, -16], [22, 38], [-22, 40], [84, 6], [40, -28]];
    for (const [x, z] of binPts) {
      this.inst('bin', binG, binMat, this.M(x, 0.5, z));
      this.physics.addCyl(x, z, 0.34, 1.0);
    }

    // yemekhane önü masalar + şık kafe şemsiyeleri
    const tableTop = new THREE.BoxGeometry(2.2, 0.08, 1.2);
    const tableLeg = new THREE.CylinderGeometry(0.06, 0.06, 0.86, 6);
    const parasG = new THREE.ConeGeometry(1.65, 0.52, 8, 1, true);
    const parasPoleG = new THREE.CylinderGeometry(0.04, 0.045, 2.35, 8);
    const parasCols = ['#b85437', '#e6ded1', '#264666'];
    this.bouncePads = [];
    const tables = [[-48, 53], [-44, 53], [-48, 56.2], [-44, 56.2], [-36, 52.8]];
    tables.forEach(([x, z], ti) => {
      this.inst('tableTop', tableTop, this.mats.wood, this.M(x, 0.9, z));
      this.inst('tableLeg', tableLeg, this.mats.metal, this.M(x, 0.45, z));
      this.physics.addBox(x, z, 2.2, 1.2, 0.94, 0, 'table');
      this.spawnPoints.push({ x: x + 0.5, y: 0.94, z, kind: 'plat' });
      if (ti === 0 || ti === 1 || ti === 4) {
        const pm = new THREE.MeshStandardMaterial({ color: parasCols[ti % 3], roughness: 0.78, side: THREE.DoubleSide });
        const pPole = new THREE.Mesh(parasPoleG, this.mats.metal);
        pPole.position.set(x, 1.22, z); pPole.castShadow = true; this.root.add(pPole);
        const pTop = new THREE.Mesh(parasG, pm);
        pTop.position.set(x, 2.52, z); pTop.castShadow = true; this.root.add(pTop);
        this.bouncePads.push({ x, y: 2.52, z, r: 1.65, mesh: pTop, squash: 0 });
      }
    });
    this.catnipSpots.push([-44, 53]);

    // Kütüphane önü bisiklet parklığı & 3 bisiklet
    const bikeGroup = new THREE.Group();
    bikeGroup.position.set(-22, 0, -24);
    const rackBarG = new THREE.CylinderGeometry(0.03, 0.03, 3.6, 8).rotateZ(Math.PI / 2);
    const rackBar = new THREE.Mesh(rackBarG, this.mats.metalLight);
    rackBar.position.set(0, 0.42, 0); rackBar.castShadow = true; bikeGroup.add(rackBar);
    const wheelG = new THREE.TorusGeometry(0.32, 0.035, 8, 18);
    const frameCols = ['#2563eb', '#dc2626', '#16a34a'];
    for (let bi = 0; bi < 3; bi++) {
      const bg = new THREE.Group();
      bg.position.set(-1.1 + bi * 1.1, 0, 0.45);
      bg.rotation.y = 0.08 * (bi - 1);
      const fm = new THREE.MeshStandardMaterial({ color: frameCols[bi], roughness: 0.3, metalness: 0.65 });
      const w1 = new THREE.Mesh(wheelG, this.mats.dark); w1.position.set(0, 0.34, -0.45); w1.rotation.y = Math.PI / 2;
      const w2 = new THREE.Mesh(wheelG, this.mats.dark); w2.position.set(0, 0.34, 0.45); w2.rotation.y = Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.88), fm); bar.position.set(0, 0.68, 0);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), fm); post.position.set(0, 0.62, -0.25);
      const steer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), this.mats.metalLight); steer.position.set(0, 0.88, -0.42);
      bg.add(w1, w2, bar, post, steer);
      bikeGroup.add(bg);
    }
    this.root.add(bikeGroup);
    this.physics.addBox(-22, -24, 3.8, 1.3, 0.9, 0, 'bikerack');

    // Durak (New Hall yanı)
    const stop = new THREE.Group();
    stop.position.set(44, 0, 63.2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5, 0.15, 2.2), this.mats.white);
    roof.position.y = 2.55; roof.castShadow = true; stop.add(roof);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 0.06), new THREE.MeshStandardMaterial({ color: '#a9cbe0', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.5 }));
    back.position.set(0, 1.35, 1.0); stop.add(back);
    for (const x of [-2.4, 2.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), this.mats.metal);
      post.position.set(x, 1.25, 1.0); stop.add(post);
    }
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), new THREE.MeshStandardMaterial({ map: signTexture('PATİLER', 'Mama ver, sev, sahiplen!', '#1e3a5f', { aspect: 1.4 / 1.9 }), emissive: '#ffffff', emissiveIntensity: 0 }));
    ad.material.emissiveMap = ad.material.map;
    this.nightMaterials.push({ mat: ad.material, base: 0, night: 0.7 });
    ad.position.set(1.6, 1.4, 0.96); ad.rotation.y = Math.PI; stop.add(ad);
    this.root.add(stop);
    this.physics.addBox(44, 63.2, 5, 2.2, 2.63, 2.48, 'stoproof');
    this.physics.addBox(44, 64.2, 5, 0.2, 2.4, 0, 'stopback');
    bench(44, 63.6, Math.PI);
    this.fishSpots.push([45.6, 62.6]);

    // Çitler: çalı sıraları ve ahşap çitler
    const hedgeG = new THREE.BoxGeometry(1, 1, 1);
    const hedgeRow = (z, x0, x1, h, seg = 8, gap = 2.6) => {
      for (let x = x0; x < x1; x += seg + gap) {
        const len = Math.min(seg, x1 - x);
        this.inst('hedge', hedgeG, this.mats.hedge, this.M(x + len / 2, h / 2, z, 0, len, h, 1.3));
        this.physics.addBox(x + len / 2, z, len, 1.3, h, 0, 'hedge');
        for (let s = x + 1; s < x + len - 0.5; s += 2.2) this.spawnPoints.push({ x: s, y: h, z, kind: 'plat' });
        this.minimap.rects.push({ x: x + len / 2, z, w: len, d: 1.3, c: '#3f6e35' });
      }
    };
    hedgeRow(-66, -34, 18, 1.1);
    hedgeRow(-80, -30, 16, 1.5, 10, 3);
    this.fishSpots.push([14.5, -80]);
    const picket = new THREE.BoxGeometry(0.1, 1.0, 0.06);
    const rail = new THREE.BoxGeometry(1, 0.07, 0.05);
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
      for (let s = 0; s <= len; s += 0.32) {
        const t = s / len;
        this.inst('picket', picket, this.mats.white, this.M(x0 + (x1 - x0) * t, 0.5, z0 + (z1 - z0) * t, ry), { cast: true });
      }
      for (const y of [0.35, 0.8]) this.inst('rail', rail, this.mats.white, this.M((x0 + x1) / 2, y, (z0 + z1) / 2, ry, len, 1, 1));
      const w = Math.abs(x1 - x0) + 0.15, d = Math.abs(z1 - z0) + 0.15;
      this.physics.addBox((x0 + x1) / 2, (z0 + z1) / 2, w, d, 1.0, 0, 'fence');
    };
    fence(-40, -88, -40, -60);
    fence(24, -88, 24, -62);
    fence(-90, 40, -90, 66);
    fence(-60, -12, -45, -12);

    // kampüs sınırı: taş duvar (batı/kuzey/güney)
    const wallMat = this.mats.stone;
    const bWall = (cx, cz, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), wallMat);
      m.position.set(cx, 0.6, cz); m.castShadow = true; m.receiveShadow = true; this.root.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.55, d + 0.15), this.mats.hedge);
      cap.position.set(cx, 1.45, cz); cap.receiveShadow = true; this.root.add(cap);
    };
    bWall(-95, -10, 1, 170);
    bWall(-2.5, -95, 186, 1);
    bWall(-2.5, 95, 186, 1);

    // Kuzey Park & Güney Kampüs: alfa-kartlı yüksek detaylı botanik çiçek tarhları + sokak mikro donatıları
    this.catnipSpots.push([15.5, -27]);
    const beds = [
      [12, -30, 4], [22, -14, 3], [-6, 8, 2.5], [6, 8, 2.5],
      [-16, 22, 3], [-28, -6, 3], [60, 14, 3], [70, -16, 3],
      [-60, 40, 3], [-12, -52, 3.5], [63, 56, 2.8], [73, 56, 2.6], [62, 70, 2.5]
    ];
    buildBotanicalFlowerBeds(this, beds, r);
    buildStreetMicroFurniture(this, this.mats.metal, this.mats.stepStone);

    // Yemekhane önü 3B BUHAY Pati Mama Otomatı (x=-33.5, z=56.8)
    const disp = new THREE.Group();
    const dx = -33.5, dz = 56.8;
    disp.position.set(dx, 0, dz);
    const dAO = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.5, depthWrite: false }));
    dAO.position.y = 0.024; disp.add(dAO);
    const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.15, 0.62), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.45, metalness: 0.25 }));
    dBody.position.y = 0.575; dBody.castShadow = true; dBody.receiveShadow = true; disp.add(dBody);
    const dTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.66), this.mats.woodDark);
    dTrim.position.y = 1.15; disp.add(dTrim);
    const dHopper = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.44, 16), new THREE.MeshPhysicalMaterial({ color: '#d8e8f2', transparent: true, opacity: 0.48, roughness: 0.08, clearcoat: 1.0 }));
    dHopper.position.y = 1.40; disp.add(dHopper);
    const dFill = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.28, 14), this.mats.kibble);
    dFill.position.y = 1.32; disp.add(dFill);
    const dCap = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.06, 16), this.mats.orange);
    dCap.position.y = 1.64; disp.add(dCap);
    const dChute = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.26), this.mats.metalLight);
    dChute.position.set(0, 0.16, 0.36); disp.add(dChute);
    const dKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10).rotateX(Math.PI / 2), this.mats.orange);
    dKnob.position.set(0, 0.72, 0.34); disp.add(dKnob);
    const dSign = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.28), new THREE.MeshStandardMaterial({ map: signTexture('MAMA', 'BUHAY', '#d97236', { aspect: 0.68 / 0.28 }) }));
    dSign.position.set(0, 0.94, 0.32); disp.add(dSign);
    this.root.add(disp);
    this.physics.addBox(dx, dz, 0.9, 0.7, 1.65, 0, 'dispenser');
    this.dispenser = { x: dx, z: dz };

    // 3 adet turkuaz-altın parlayan kampüs rüzgar hızlandırıcı platformu (speed booster pads)
    this.speedBoosters = [];
    const boostCoords = [
      [-12, -12, -0.78],
      [18, 10, 0.55],
      [-14, 24, 2.55]
    ];
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.46);
    chevShape.lineTo(0.42, 0.04);
    chevShape.lineTo(0.28, -0.10);
    chevShape.lineTo(0, 0.18);
    chevShape.lineTo(-0.28, -0.10);
    chevShape.lineTo(-0.42, 0.04);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    chevGeo.rotateX(-Math.PI / 2);
    const bronzeMat = new THREE.MeshStandardMaterial({ color: '#3a342c', metalness: 0.72, roughness: 0.38 });
    const bezelGeo = new THREE.TorusGeometry(1.08, 0.036, 8, 32).rotateX(Math.PI / 2);
    const boostPoolGeo = new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2);
    const boostPoolTex = glowPoolTexture();
    for (const [bx, bz, rotY] of boostCoords) {
      const bg = new THREE.Group();
      bg.position.set(bx, 0.032, bz);
      bg.rotation.y = rotY;
      const bezel = new THREE.Mesh(bezelGeo, bronzeMat);
      bezel.position.y = -0.008;
      bezel.receiveShadow = true;
      bg.add(bezel);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#38d9c4', transparent: true, opacity: 0.62,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.03, 32).rotateX(-Math.PI / 2), ringMat);
      bg.add(ring);
      const discMat = new THREE.MeshBasicMaterial({
        map: boostPoolTex, color: '#28bfa8', transparent: true, opacity: 0.36,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const disc = new THREE.Mesh(boostPoolGeo, discMat);
      bg.add(disc);
      const chevs = [];
      for (let ci = 0; ci < 2; ci++) {
        const cm = new THREE.MeshBasicMaterial({
          color: ci === 0 ? '#5eead4' : '#fde047', transparent: true, opacity: 0.78,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const ch = new THREE.Mesh(chevGeo, cm);
        ch.position.set(0, 0.012, ci === 0 ? -0.18 : 0.22);
        bg.add(ch);
        chevs.push(ch);
      }
      this.root.add(bg);
      this.speedBoosters.push({ x: bx, z: bz, yaw: rotY, cooldown: 0, ring, chevs });
    }
  }

  _buildManzara() {
    const W = MANZARA_WALL_X;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 92), this.mats.stone);
    wall.position.set(W, 0.55, 0); wall.castShadow = true; wall.receiveShadow = true;
    this.root.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 92.2), this.mats.concrete);
    cap.position.set(W, 1.16, 0); cap.receiveShadow = true; this.root.add(cap);
    this.physics.addBox(W, 0, 0.9, 92, 1.22, 0, 'wall');
    for (let z = -44; z <= 44; z += 2.6) this.spawnPoints.push({ x: W - 0.1, y: 1.22, z, kind: 'wall', sparse: true });
    // demir korkuluk uçları (duvar dışında kalan kısım)
    const rail = (z0, z1) => {
      const g = new THREE.BoxGeometry(0.08, 0.08, Math.abs(z1 - z0));
      const m = new THREE.Mesh(g, this.mats.metal); m.position.set(W, 1.0, (z0 + z1) / 2); this.root.add(m);
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 2) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), this.mats.metal);
        p.position.set(W, 0.5, z); this.root.add(p);
      }
      this.physics.addBox(W, (z0 + z1) / 2, 0.4, Math.abs(z1 - z0), 2.4, 0, 'rail');
    };
    rail(-94, -46); rail(88, 94);
    // teleskop (manzara dürbünü)
    const tel = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.1, 8), this.mats.metal);
    post.position.y = 0.55; tel.add(post);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 12).rotateZ(Math.PI / 2), this.mats.orange);
    scope.position.y = 1.2; tel.add(scope);
    tel.position.set(89.6, 0, 2.5); this.root.add(tel);
    this.physics.addCyl(89.6, 2.5, 0.25, 1.4);
    this.minimap.rects.push({ x: W, z: 0, w: 1.2, d: 92, c: '#cbbd9f' });
  }

  // ---------- Boğaziçi Güney Kampüs ----------
  _buildSouthCampus() {
    this.clockHands = [];
    this.southFlags = [];
    const contactTex = blobShadowTexture();
    const aoMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.44, depthWrite: false });
    const entPoolMat = new THREE.MeshBasicMaterial({
      map: glowPoolTexture(), color: '#ffbe70', transparent: true, opacity: 0.30,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const travCv = travertineTexture('#e6e1d5');
    const whiteTrimMat = enhancePhotorealMaterial(new THREE.MeshStandardMaterial({
      map: canvasTexture(travCv, { repeat: [1, 1] }),
      normalMap: normalFromCanvas(travCv, { repeat: [1, 1], strength: 2.2 }),
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: roughnessFromCanvas(travCv, { repeat: [1, 1], min: 0.56, max: 0.90 }),
      roughness: 1.0,
      metalness: 0.04
    }), { groundAO: 0.28, macroVar: 0.06, wetDarken: 0.22, wetRough: 0.44 });
    const darkSlateMat = enhancePhotorealMaterial(new THREE.MeshStandardMaterial({
      color: '#384654',
      normalMap: this.mats.roof.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.58,
      metalness: 0.16
    }), { groundAO: 0.12, macroVar: 0.06, wetDarken: 0.20, wetRough: 0.34, roofMoss: 0.18, pomAmt: 0.12 });
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: '#cfd4dc', roughness: 0.28, metalness: 0.85 });

    const makeFlag = (w, h) => {
      const fc = makeCanvas(128, 84), fctx = fc.getContext('2d');
      fctx.fillStyle = '#d62828'; fctx.fillRect(0, 0, 128, 84);
      fctx.fillStyle = '#ffffff';
      fctx.beginPath(); fctx.arc(46, 42, 20, 0, Math.PI * 2); fctx.fill();
      fctx.fillStyle = '#d62828';
      fctx.beginPath(); fctx.arc(52, 42, 16, 0, Math.PI * 2); fctx.fill();
      fctx.fillStyle = '#ffffff';
      fctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5;
        const px = 76 + Math.cos(a) * 10, py = 42 + Math.sin(a) * 10;
        if (k === 0) fctx.moveTo(px, py); else fctx.lineTo(px, py);
      }
      fctx.closePath(); fctx.fill();
      const mat = new THREE.MeshStandardMaterial({ map: canvasTexture(fc, { aniso: 4 }), roughness: 0.75, side: THREE.DoubleSide });
      const fg = new THREE.PlaneGeometry(w, h, 4, 1);
      fg.translate(w / 2, 0, 0);
      const fm = new THREE.Mesh(fg, mat);
      this.southFlags.push(fm);
      return fm;
    };

    const mkStoneMat = (opts) => {
      const t = southCampusStoneTexture(opts);
      const m = new THREE.MeshStandardMaterial({
        map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: t.roughness, roughness: 1.0, metalness: 0.06,
        emissiveMap: t.emissive, emissive: '#ffffff', emissiveIntensity: 0.14
      });
      this.nightMaterials.push({ mat: m, base: 0.14, night: 1.05 });
      return enhancePhotorealMaterial(m, {
        groundAO: 0.28, macroVar: 0.07, wetDarken: 0.24, wetRough: 0.45,
        rainStreaks: 0.26, pomAmt: 0.22,
        interiorMapping: true,
        roomW: 3.1,
        roomH: 3.8
      });
    };

    // ===== A) BÜ KÜLTÜR MERKEZİ (SAATLİ BİNA / ALBERT LONG HALL) =====
    {
      const cx = 67, cz = 43.5, W = 18, D = 9, H = 7.8;
      const mFront = mkStoneMat({ widthM: W, heightM: H, arched: true, seed: 41 });
      const mSide = mkStoneMat({ widthM: D, heightM: H, arched: true, seed: 44 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [mSide, mSide, this.mats.concrete, this.mats.concrete, mFront, mFront]);
      body.position.set(cx, H / 2, cz); body.castShadow = true; body.receiveShadow = true;
      this.root.add(body); this.cameraBlockers.push(body);
      const ao = new THREE.Mesh(new THREE.PlaneGeometry(W + 4.4, D + 4.4).rotateX(-Math.PI / 2), aoMat);
      ao.position.set(cx, 0.022, cz); this.root.add(ao);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.65, D + 0.4), whiteTrimMat);
      plinth.position.set(cx, 0.325, cz); plinth.receiveShadow = true; this.root.add(plinth);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.34, D + 0.6), whiteTrimMat);
      cornice.position.set(cx, H - 0.1, cz); cornice.castShadow = true; this.root.add(cornice);

      // Kırmızı kiremit beşik çatı + orta ışıklık feneri (ridge skylight lantern)
      const rShape = new THREE.Shape();
      rShape.moveTo(-D / 2 - 0.5, 0); rShape.lineTo(0, 3.0); rShape.lineTo(D / 2 + 0.5, 0); rShape.closePath();
      const rg = new THREE.ExtrudeGeometry(rShape, { depth: W + 0.9, bevelEnabled: false });
      rg.translate(0, 0, -(W + 0.9) / 2); rg.rotateY(Math.PI / 2);
      const roof = new THREE.Mesh(rg, [whiteTrimMat, this.mats.roofX]);
      roof.position.set(cx, H, cz); roof.castShadow = true; roof.receiveShadow = true;
      this.root.add(roof); this.cameraBlockers.push(roof);

      const lanternBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 1.5), whiteTrimMat);
      lanternBase.position.set(cx, H + 2.8, cz); this.root.add(lanternBase);
      const lanternGlassMat = new THREE.MeshStandardMaterial({ color: '#ffdfa0', emissive: '#ffbe66', emissiveIntensity: 0.45, roughness: 0.25 });
      this.nightMaterials.push({ mat: lanternGlassMat, base: 0.35, night: 1.9 });
      const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.58, 1.62), lanternGlassMat);
      lanternGlass.position.set(cx, H + 2.85, cz); this.root.add(lanternGlass);
      const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 1.9), darkSlateMat);
      lanternCap.position.set(cx, H + 3.42, cz); this.root.add(lanternCap);

      // Ön çift kemerli giriş portalı + tabela + sıcak ışık havuzu
      const pFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 0.65), whiteTrimMat);
      pFrame.position.set(cx, 1.8, cz + D / 2 + 0.16); pFrame.castShadow = true; this.root.add(pFrame);
      const pGlowMat = new THREE.MeshStandardMaterial({ color: '#ffdfa0', emissive: '#ffba66', emissiveIntensity: 0.42, roughness: 0.3 });
      this.nightMaterials.push({ mat: pGlowMat, base: 0.32, night: 1.75 });
      const pDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.5), pGlowMat);
      pDoor.position.set(cx, 1.28, cz + D / 2 + 0.50); this.root.add(pDoor);
      const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.6, 10), whiteTrimMat);
      pCol.position.set(cx, 1.3, cz + D / 2 + 0.52); this.root.add(pCol);
      const sSignTex = signTexture('SAATLİ BİNA', 'BÜ Kültür Merkezi • 1892', '#1b3b66', { aspect: 3.8 / 1.15 });
      const sSignMat = new THREE.MeshStandardMaterial({ map: sSignTex, emissive: '#ffffff', emissiveMap: sSignTex, emissiveIntensity: 0.14, roughness: 0.5 });
      this.nightMaterials.push({ mat: sSignMat, base: 0.12, night: 0.44 });
      const sSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.15), sSignMat);
      sSign.position.set(cx, 4.35, cz + D / 2 + 0.52); this.root.add(sSign);
      const ePool = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 4.8).rotateX(-Math.PI / 2), entPoolMat);
      ePool.position.set(cx, 0.026, cz + D / 2 + 2.3); this.root.add(ePool);

      // Gerçek 3B mimari cephe kabartması: 4 çıkıntılı beyaz pilastır, 5 taş denizlik & 3 kademeli giriş merdiveni!
      for (const pxOff of [-8.6, -3.2, 3.2, 8.6]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.46, H - 0.5, 0.24), whiteTrimMat);
        pil.position.set(cx + pxOff, H / 2, cz + D / 2 + 0.08);
        pil.castShadow = true; pil.receiveShadow = true; this.root.add(pil);
      }
      for (const sxOff of [-6.0, -3.8, 0, 3.8, 6.0]) {
        for (const sy of [3.95, 1.35]) {
          if (sy < 2 && Math.abs(sxOff) < 1.5) continue;
          const sill = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.24), whiteTrimMat);
          sill.position.set(cx + sxOff, sy, cz + D / 2 + 0.09);
          sill.castShadow = true; this.root.add(sill);
        }
      }
      for (let st = 0; st < 3; st++) {
        const stepM = new THREE.Mesh(new THREE.BoxGeometry(4.4 + (2 - st) * 0.45, 0.14, 0.65 + (2 - st) * 0.34), whiteTrimMat);
        stepM.position.set(cx, 0.07 + st * 0.13, cz + D / 2 + 0.92 - st * 0.20);
        stepM.receiveShadow = true; this.root.add(stepM);
      }

      // İkonik Kare Saat Kulesi (4 yüzde canlı çalışan saat kadranı!)
      const tx = 73.5, tz = 47.4, tw = 3.2, th = 11.4;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), mSide);
      tower.position.set(tx, th / 2, tz); tower.castShadow = true; tower.receiveShadow = true;
      this.root.add(tower); this.cameraBlockers.push(tower);
      const tTrim = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.42, 0.35, tw + 0.42), whiteTrimMat);
      tTrim.position.set(tx, th - 0.1, tz); this.root.add(tTrim);
      const tRoof = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.78, 2.1, 4).rotateY(Math.PI / 4), darkSlateMat);
      tRoof.position.set(tx, th + 1.05, tz); tRoof.castShadow = true; this.root.add(tRoof);
      const tSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.4, 6), flagPoleMat);
      tSpire.position.set(tx, th + 2.6, tz); this.root.add(tSpire);

      const dialTex = clockDialTexture();
      const dialMat = new THREE.MeshStandardMaterial({
        map: dialTex, transparent: true, alphaTest: 0.2, roughness: 0.32,
        emissive: '#fff1d0', emissiveMap: dialTex, emissiveIntensity: 0.22
      });
      this.nightMaterials.push({ mat: dialMat, base: 0.18, night: 1.25 });
      const handMat = new THREE.MeshBasicMaterial({ color: '#111827' });
      const dialGeo = new THREE.CircleGeometry(0.68, 24);
      const hGeo = new THREE.BoxGeometry(0.06, 0.38, 0.02); hGeo.translate(0, 0.16, 0);
      const mGeo = new THREE.BoxGeometry(0.04, 0.52, 0.02); mGeo.translate(0, 0.22, 0);
      for (const [ox, oz, ry] of [[0, tw / 2 + 0.04, 0], [0, -tw / 2 - 0.04, Math.PI], [tw / 2 + 0.04, 0, Math.PI / 2], [-tw / 2 - 0.04, 0, -Math.PI / 2]]) {
        const fg = new THREE.Group();
        fg.position.set(tx + ox, 9.95, tz + oz);
        fg.rotation.y = ry;
        fg.add(new THREE.Mesh(dialGeo, dialMat));
        const hourHand = new THREE.Mesh(hGeo, handMat); hourHand.position.z = 0.02;
        const minHand = new THREE.Mesh(mGeo, handMat); minHand.position.z = 0.03;
        fg.add(hourHand, minHand);
        this.root.add(fg);
        this.clockHands.push({ hourHand, minHand });
      }
      this.physics.addBox(cx, cz, W, D, H, 0, 'saatli');
      this.physics.addBox(tx, tz, tw + 0.1, tw + 0.1, th, 0, 'saatli-tower');
      this.minimap.rects.push({ x: cx, z: cz, w: W, d: D, c: '#9e9788', label: 'Saatli Bina' });
      this.fishSpots.push([67, 52]);
    }

    // ===== B) 1. ERKEK YURDU (HAMLIN HALL) =====
    {
      const hx = 53.5, hz = 46.5, W = 7.2, D = 13.5, H = 7.2;
      const hm = mkStoneMat({ widthM: D, heightM: H, arched: true, seed: 42 });
      const hSide = mkStoneMat({ widthM: W, heightM: H, arched: true, seed: 45 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [hm, hm, this.mats.concrete, this.mats.concrete, hSide, hSide]);
      body.position.set(hx, H / 2, hz); body.castShadow = true; body.receiveShadow = true;
      this.root.add(body); this.cameraBlockers.push(body);
      const corn = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.3, D + 0.5), whiteTrimMat);
      corn.position.set(hx, H - 0.08, hz); this.root.add(corn);

      // Arduvaz-mavi mansart çatı + 6 beyaz kemerli çatı penceresi (dormer)
      const mRoof = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.1, 2.2, 4).rotateY(Math.PI / 4), darkSlateMat);
      mRoof.scale.set(W / 7.2, 1, D / 7.2);
      mRoof.position.set(hx, H + 1.1, hz); mRoof.castShadow = true; this.root.add(mRoof);
      for (const sx of [-1, 1]) {
        for (const dz of [-4.2, 0, 4.2]) {
          const dorm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 1.15), whiteTrimMat);
          dorm.position.set(hx + sx * (W / 2 - 0.25), H + 0.85, hz + dz);
          this.root.add(dorm);
        }
      }
      const hSignTex = signTexture('1. ERKEK YURDU', 'Hamlin Hall • 1871', '#26384d', { aspect: 3.4 });
      const hSignMat = new THREE.MeshStandardMaterial({ map: hSignTex, emissive: '#ffffff', emissiveMap: hSignTex, emissiveIntensity: 0.14, roughness: 0.5 });
      this.nightMaterials.push({ mat: hSignMat, base: 0.12, night: 0.44 });
      const hSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.0), hSignMat);
      hSign.position.set(hx + W / 2 + 0.06, 3.6, hz); hSign.rotation.y = Math.PI / 2; this.root.add(hSign);
      this.physics.addBox(hx, hz, W, D, H, 0, 'hamlin');
      this.minimap.rects.push({ x: hx, z: hz, w: W, d: D, c: '#7a828c', label: 'Hamlin' });
    }

    // ===== C) REKTÖRLÜK BİNASI (VAN MILLINGEN HALL) + SARMAŞIK + BAYRAK DİREĞİ =====
    {
      const rx = 53.5, rz = 74.5, W = 12.5, D = 8.5, H = 7.0;
      const rm = mkStoneMat({ widthM: W, heightM: H, arched: false, seed: 43 });
      const rSide = mkStoneMat({ widthM: D, heightM: H, arched: false, seed: 46 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [rSide, rSide, this.mats.concrete, this.mats.concrete, rm, rm]);
      body.position.set(rx, H / 2, rz); body.castShadow = true; body.receiveShadow = true;
      this.root.add(body); this.cameraBlockers.push(body);
      const rShape = new THREE.Shape();
      rShape.moveTo(-D / 2 - 0.55, 0); rShape.lineTo(0, 2.5); rShape.lineTo(D / 2 + 0.55, 0); rShape.closePath();
      const rg = new THREE.ExtrudeGeometry(rShape, { depth: W + 1.0, bevelEnabled: false });
      rg.translate(0, 0, -(W + 1.0) / 2); rg.rotateY(Math.PI / 2);
      const roof = new THREE.Mesh(rg, [this.mats.woodDark, this.mats.roofX]);
      roof.position.set(rx, H, rz); roof.castShadow = true; this.root.add(roof);

      // Yoğun 3B yeşil sarmaşık (ivy) örtüsü
      const ivyMat = new THREE.MeshStandardMaterial({
        map: leafSprigTexture(), color: '#4b7a3c', alphaTest: 0.30, side: THREE.DoubleSide, roughness: 0.86
      });
      for (let i = 0; i < 14; i++) {
        const ix = rx - W * 0.42 + (i % 7) * (W * 0.14);
        const iy = 1.6 + Math.floor(i / 7) * 2.6 + (i % 2) * 0.4;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), ivyMat);
        leaf.position.set(ix, iy, rz - D / 2 - 0.08);
        leaf.rotation.y = Math.PI;
        this.root.add(leaf);
      }
      // Beyaz mermer giriş halısı + tabela + ışık havuzu
      const marble = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2).rotateX(-Math.PI / 2), whiteTrimMat);
      marble.position.set(rx, 0.032, rz - D / 2 - 2.1); marble.receiveShadow = true; this.root.add(marble);
      const rSignTex = signTexture('REKTÖRLÜK', 'Van Millingen Hall', '#1b3b66', { aspect: 3.4 });
      const rSignMat = new THREE.MeshStandardMaterial({ map: rSignTex, emissive: '#ffffff', emissiveMap: rSignTex, emissiveIntensity: 0.14, roughness: 0.5 });
      this.nightMaterials.push({ mat: rSignMat, base: 0.12, night: 0.44 });
      const rSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.0), rSignMat);
      rSign.position.set(rx, 4.2, rz - D / 2 - 0.12); rSign.rotation.y = Math.PI; this.root.add(rSign);
      const rPool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.4).rotateX(-Math.PI / 2), entPoolMat);
      rPool.position.set(rx, 0.026, rz - D / 2 - 2.2); this.root.add(rPool);

      // Türk Bayrağı Direği (9.2m)
      const fpx = 59.0, fpz = 68.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 9.2, 10), flagPoleMat);
      pole.position.set(fpx, 4.6, fpz); pole.castShadow = true; this.root.add(pole);
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.35, 10), whiteTrimMat);
      fBase.position.set(fpx, 0.175, fpz); this.root.add(fBase);
      const flag = makeFlag(2.1, 1.38);
      flag.position.set(fpx + 0.06, 8.2, fpz);
      this.root.add(flag);
      this.physics.addCyl(fpx, fpz, 0.38, 1.2);

      this.physics.addBox(rx, rz, W, D, H, 0, 'rektorluk');
      this.minimap.rects.push({ x: rx, z: rz, w: W, d: D, c: '#6e7f68', label: 'Rektörlük' });
    }

    // ===== D) GÜNEY MEYDAN ANIT SÜTUNU, BOLLARD LAMBALAR & ARDIÇ ÇALILARI =====
    {
      const mx = 62.5, mz = 64.5;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.55, 8), this.mats.stone);
      plinth.position.set(mx, 0.275, mz); plinth.castShadow = true; this.root.add(plinth);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.40, 2.7, 14), whiteTrimMat);
      shaft.position.set(mx, 1.85, mz); shaft.castShadow = true; this.root.add(shaft);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.36, 12), this.mats.stone);
      cap.position.set(mx, 3.38, mz); this.root.add(cap);
      this.physics.addCyl(mx, mz, 0.72, 3.6);

      const bolLensMat = new THREE.MeshStandardMaterial({ color: '#ffe5a3', emissive: '#ffba52', emissiveIntensity: 0.45 });
      this.nightMaterials.push({ mat: bolLensMat, base: 0.3, night: 2.2 });
      for (const [bx, bz] of [[61, 56], [73, 56], [61, 66], [73, 66]]) {
        const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.75, 10), this.mats.metal);
        bp.position.set(bx, 0.375, bz); bp.castShadow = true; this.root.add(bp);
        const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.16, 10), bolLensMat);
        bl.position.set(bx, 0.78, bz); this.root.add(bl);
        this.physics.addCyl(bx, bz, 0.14, 0.9);
        this.lampPositions.push([bx, bz, 1.25]);
      }
      // Güney Kampüs giriş dinamik ışıkları (Saatli Bina, Rektörlük, Etiler Kapı)
      this.lampPositions.push([67, 49.5, 3.6], [53.5, 69.5, 3.6], [67, 90.5, 4.0]);
      for (const [sx, sz] of [[60.5, 53.5], [73.5, 53.5], [59.5, 62.5], [74.5, 62.5]]) {
        const sh = this._makeBotanicalShrub(0.68);
        sh.position.set(sx, 0, sz); this.root.add(sh);
      }
    }

    // ===== E) AÇIK BASKETBOL SAHASI ("SPORTS COMMITTEE Since 1896") & GÖKKUŞAĞI MERDİVENLERİ =====
    {
      const bx = 80.0, bz = 77.5, bw = 11.2, bd = 15.2;
      const court = new THREE.Mesh(
        new THREE.PlaneGeometry(bw, bd).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: basketballCourtTexture(), roughness: 0.62 })
      );
      court.position.set(bx, 0.036, bz); court.receiveShadow = true; this.root.add(court);

      // 2 adet gerçekçi cam panyalı basketbol potası
      const hoopMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.38, metalness: 0.35 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: '#e2f1ff', transparent: true, opacity: 0.55, roughness: 0.06, side: THREE.DoubleSide });
      const netMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.62, side: THREE.DoubleSide, wireframe: true });
      for (const [hz, dir] of [[71.2, 1], [83.8, -1]]) {
        const hg = new THREE.Group();
        hg.position.set(bx, 0, hz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.3, 8), this.mats.metal);
        pole.position.set(0, 1.65, -dir * 0.4); pole.castShadow = true; hg.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.9), this.mats.metal);
        arm.position.set(0, 3.05, 0); hg.add(arm);
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.06), glassMat);
        board.position.set(0, 3.05, dir * 0.45); hg.add(board);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 16).rotateX(Math.PI / 2), hoopMat);
        rim.position.set(0, 2.75, dir * 0.72); hg.add(rim);
        const net = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.40, 10, 2, true), netMat);
        net.position.set(0, 2.55, dir * 0.72); hg.add(net);
        this.root.add(hg);
        this.physics.addCyl(bx, hz - dir * 0.4, 0.14, 3.3);
      }

      // "SPORTS COMMITTEE Since 1896" duvar tabelası
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.0, 5.4), this.mats.stone);
      wall.position.set(74.2, 1.0, bz); wall.castShadow = true; this.root.add(wall);
      const spSignTex = signTexture('SPORTS COMMITTEE', 'Since 1896 • Boğaziçi', '#174880', { aspect: 4.6 / 1.5 });
      const spSignMat = new THREE.MeshStandardMaterial({ map: spSignTex, emissive: '#ffffff', emissiveMap: spSignTex, emissiveIntensity: 0.14, roughness: 0.48 });
      this.nightMaterials.push({ mat: spSignMat, base: 0.12, night: 0.42 });
      const spSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.5), spSignMat);
      spSign.position.set(74.38, 1.15, bz); spSign.rotation.y = Math.PI / 2; this.root.add(spSign);
      this.physics.addBox(74.2, bz, 0.4, 5.4, 2.0, 0, 'sports-wall');

      // Gökkuşağı Merdivenleri (Rainbow Campus Stairs)
      const rCols = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#3b82f6', '#8b5cf6'];
      for (let i = 0; i < rCols.length; i++) {
        const sh = (i + 1) * 0.22;
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, sh, 0.55), new THREE.MeshStandardMaterial({ color: rCols[i], roughness: 0.65 }));
        step.position.set(72.4, sh / 2, 71.5 + i * 0.56);
        step.castShadow = true; step.receiveShadow = true;
        this.root.add(step);
        this.physics.addBox(72.4, 71.5 + i * 0.56, 2.6, 0.55, sh, 0, 'rainbow-step');
      }
      this.minimap.rects.push({ x: bx, z: bz, w: bw, d: bd, c: '#1c5fa8', label: 'Basketbol' });
    }

    // ===== F) GÜNEY MANZARA BALKONU (O-halkalı ahşap küpeşteli Boğaz korkuluğu) =====
    {
      const rx = 90.8;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 42), this.mats.wood);
      topRail.position.set(rx, 1.06, 67); topRail.castShadow = true; this.root.add(topRail);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 42), this.mats.metal);
      botRail.position.set(rx, 0.22, 67); this.root.add(botRail);
      const postG = new THREE.BoxGeometry(0.07, 1.06, 0.07);
      for (let z = 46; z <= 88; z += 2.0) {
        const p = new THREE.Mesh(postG, this.mats.metal);
        p.position.set(rx, 0.53, z); this.root.add(p);
      }
      const oRingG = new THREE.TorusGeometry(0.19, 0.022, 6, 14).rotateY(Math.PI / 2);
      for (let z = 46.5; z <= 87.5; z += 1.0) {
        const o = new THREE.Mesh(oRingG, this.mats.metal);
        o.position.set(rx, 0.64, z); this.root.add(o);
      }
      this.physics.addBox(rx, 67, 0.45, 42, 1.25, 0, 'guney-rail');
      this.catnipSpots.push([84, 62]);
    }

    // ===== G) ETİLER KAPI (BOĞAZİÇİ ÜNİVERSİTESİ 1863) =====
    {
      const gz = 92.0;
      for (const px of [59.5, 63.5, 70.5, 74.5]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 1.1), whiteTrimMat);
        pil.position.set(px, 2.1, gz); pil.castShadow = true; pil.receiveShadow = true; this.root.add(pil);
        this.physics.addBox(px, gz, 1.15, 1.15, 4.2, 0, 'etiler-pillar');
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.62, 1.25), whiteTrimMat);
      lintel.position.set(67, 4.72, gz); lintel.castShadow = true; this.root.add(lintel);
      const gateTex = boGateSignTexture('BOĞAZİÇİ ÜNİVERSİTESİ', '1863');
      const gateSignMat = new THREE.MeshStandardMaterial({ map: gateTex, emissive: '#fff4dc', emissiveMap: gateTex, emissiveIntensity: 0.12, roughness: 0.48 });
      this.nightMaterials.push({ mat: gateSignMat, base: 0.12, night: 0.65 });
      const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.45), gateSignMat);
      gateSign.position.set(67, 4.72, gz - 0.64); gateSign.rotation.y = Math.PI; this.root.add(gateSign);
      const gPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 8), flagPoleMat);
      gPole.position.set(67, 6.55, gz); this.root.add(gPole);
      const gFlag = makeFlag(1.6, 1.05); gFlag.position.set(67.05, 7.20, gz); this.root.add(gFlag);

      // Modern ahşap-beyaz güvenlik kulübesi + bariyer + mavi yönlendirme totemi
      const boothBot = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 2.1), this.mats.wood);
      boothBot.position.set(61.5, 0.55, 91.6); boothBot.castShadow = true; this.root.add(boothBot);
      const boothTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.1), whiteTrimMat);
      boothTop.position.set(61.5, 1.85, 91.6); boothTop.castShadow = true; this.root.add(boothTop);
      this.physics.addBox(61.5, 91.6, 2.65, 2.15, 2.7, 0, 'etiler-booth');
      const boom = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.14), this.mats.red);
      boom.position.set(67, 1.05, 90.6); this.root.add(boom);

      const totem = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 0.28), new THREE.MeshStandardMaterial({ color: '#174880', roughness: 0.4 }));
      totem.position.set(62.2, 1.6, 87.2); totem.castShadow = true; this.root.add(totem);
      const tTex = signTexture('GÜNEY KAMPÜS', 'Saatli Bina →', '#174880', { aspect: 0.86 / 1.8 });
      const tFaceMat = new THREE.MeshStandardMaterial({
        map: tTex, emissive: '#ffffff', emissiveMap: tTex, emissiveIntensity: 0.14, roughness: 0.45
      });
      this.nightMaterials.push({ mat: tFaceMat, base: 0.12, night: 0.44 });
      const tFace = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.8), tFaceMat);
      tFace.position.set(62.2, 2.0, 87.05); tFace.rotation.y = Math.PI; this.root.add(tFace);
      this.physics.addBox(62.2, 87.2, 1.0, 0.35, 3.2, 0, 'etiler-totem');
      this.minimap.rects.push({ x: 67, z: gz, w: 16, d: 1.4, c: '#e6e1d5', label: 'Etiler Kapı' });
    }

    // Tüm Kuzey & Güney kampüs binalarına modüler Instanced 3B mimari kit (denizlik, köşe taşı, kat silmesi, mahya, oluk, aplik)
    buildArchitectureKit(this, BUILDINGS, whiteTrimMat, this.mats.metal, this.mats.roof);
  }

  detectSurface(pos, wetness = 0) {
    if (pos.y > 0.25) {
      const near = this.physics._near(pos.x, pos.z, 0.45);
      for (const o of near) {
        if (!o.cyl && Math.abs(o.top - pos.y) < 0.16) {
          if (o.tag === 'car' || o.tag === 'carcab') return 'metal';
          if (o.tag === 'bench' || o.tag === 'yuva') return 'wood';
        }
      }
    }
    if (pos.y < 0.06 && this.isGrass(pos.x, pos.z)) return 'grass';
    if (wetness > 0.28 && pos.y < 0.08) return 'puddle';
    return 'stone';
  }

  setClockHour(hour) {
    if (!this.clockHands || !this.clockHands.length) return;
    const hAng = -((hour % 12) / 12) * Math.PI * 2;
    const mAng = -((hour % 1) * Math.PI * 2);
    for (const ch of this.clockHands) {
      ch.hourHand.rotation.z = hAng;
      ch.minHand.rotation.z = mAng;
    }
  }

  // ---------- Mama doğma noktaları ----------
  _buildSpawnPoints() {
    const r = this.rnd;
    for (const p of PATHS) {
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx;
        let phase = r() * 6;
        for (let s = 3; s < len - 1; s += 2.1) {
          if (Math.floor((s + phase) / 11) % 2 === 1) continue;
          const off = Math.sin((s + phase) * 0.5) * 1.3;
          const x = ax + dx * s + nx * off, z = az + dz * s + nz * off;
          if (Math.hypot(x, z) < 7) continue;
          const top = this.physics.topAt(x, z);
          if (top > 0.6) continue;
          this.spawnPoints.push({ x, y: top, z, kind: 'path' });
        }
      }
    }
    // çimlerde rastgele kümeler
    for (let i = 0; i < 26; i++) {
      const cx = (r() - 0.5) * 170, cz = (r() - 0.5) * 170;
      if (!this.isGrass(cx, cz) || this.physics.topAt(cx, cz) > 0) continue;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const x = cx + Math.cos(a) * 1.4, z = cz + Math.sin(a) * 1.4;
        if (this.physics.topAt(x, z) > 0) continue;
        this.spawnPoints.push({ x, y: 0, z, kind: 'grass' });
      }
    }
    // seyrek duvar noktalarını incelt
    this.spawnPoints = this.spawnPoints.filter((s, i) => !s.sparse || i % 3 === 0);
    // balık noktalarına gerçek yükseklik
    this.fishSpots = this.fishSpots.map(([x, z]) => ({ x, z, y: this.physics.topAt(x, z) }));
    this.catnipSpots = this.catnipSpots.map(([x, z]) => ({ x, z, y: this.physics.topAt(x, z) }));
  }

  // Botanik 3-tonlu yaprak dalları + koyu iç gölge çekirdeğinden oluşan hacimli çalı
  _makeBotanicalShrub(radius = 0.45) {
    if (!this._shrubMats) {
      const sprigTex = leafSprigTexture();
      const mkTone = (col) => {
        const m = new THREE.MeshStandardMaterial({
          map: sprigTex,
          alphaTest: 0.28,
          side: THREE.DoubleSide,
          roughness: 0.82,
          color: col,
          emissive: '#132210',
          emissiveIntensity: 0.14
        });
        m.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader.replace(
            '#include <dithering_fragment>',
            `vec3 vShrub = normalize(vViewPosition);
            float sssS = pow(max(1.0 - clamp(abs(dot(normalize(normal), vShrub)), 0.0, 1.0), 0.0001), 2.1);
            gl_FragColor.rgb += vec3(0.16, 0.24, 0.09) * (0.18 + 0.40 * sssS);
            #include <dithering_fragment>`
          );
        };
        return m;
      };
      this._shrubMats = [mkTone('#4b733e'), mkTone('#68924f'), mkTone('#83ac5f')];
      this._shrubCoreMat = new THREE.MeshStandardMaterial({
        color: '#c8e4a8',
        map: this.mats.hedge.map,
        normalMap: this.mats.hedge.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.88,
        emissive: '#223d1b',
        emissiveIntensity: 0.38
      });
    }
    const g = new THREE.Group();
    // Opak doğal yeşil iç yaprak hacmi — dış yapraklarla bütünleşik derinlik sağlar
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.44, 1), this._shrubCoreMat);
    core.scale.set(1.06, 0.82, 1.06);
    core.position.y = radius * 0.48;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    const cardG = new THREE.PlaneGeometry(radius * 1.48, radius * 1.48);
    const cPos = cardG.attributes.position, cNorm = cardG.attributes.normal;
    const vN = new THREE.Vector3();
    for (let k = 0; k < cPos.count; k++) {
      vN.set(cPos.getX(k), cPos.getY(k) + radius * 0.35, cPos.getZ(k) + radius * 0.25).normalize();
      cNorm.setXYZ(k, vN.x, vN.y, vN.z);
    }

    // Merkezde kesişen 2 dolgu kartı (ön açıdan koyu çekirdek deliği görünmez!)
    for (let c = 0; c < 2; c++) {
      const centerCard = new THREE.Mesh(cardG, this._shrubMats[c]);
      centerCard.position.set(0, radius * 0.56, 0);
      centerCard.rotation.y = c * (Math.PI / 2) + 0.35;
      centerCard.scale.setScalar(1.05);
      centerCard.castShadow = true;
      centerCard.receiveShadow = true;
      centerCard.userData.aoSkip = true;
      g.add(centerCard);
    }

    const layers = 12;
    for (let i = 0; i < layers; i++) {
      const a = (i / layers) * Math.PI * 2 + (i % 2) * 0.28;
      const isTop = i >= 7;
      const elev = isTop ? 0.72 : 0.32 + (i % 3) * 0.08;
      const card = new THREE.Mesh(cardG, this._shrubMats[i % this._shrubMats.length]);
      card.position.set(
        Math.cos(a) * radius * (isTop ? 0.18 : 0.34),
        radius * (isTop ? 0.86 : 0.50 + (i % 2) * 0.10),
        Math.sin(a) * radius * (isTop ? 0.18 : 0.34)
      );
      card.rotation.order = 'YXZ';
      card.rotation.y = a;
      card.rotation.x = elev - 0.52;
      card.scale.setScalar(isTop ? 0.82 : 0.96 + (i % 2) * 0.08);
      card.castShadow = true;
      card.receiveShadow = true;
      card.userData.aoSkip = true;
      g.add(card);
    }
    return g;
  }

  // Faz 2/3: Asenkron PBR doku + KTX2 + gerçek binary .glb model & LOD akışı
  async streamHighDetailAssets(streamer) {
    if (!streamer) return null;
    const isMob = isMobileDevice();
    if (isMob) {
      // Mobilde ağır 512x512 sıkıştırılmamış PNG shader yeniden derlemesini atla; yalnızca hafif bronz kedi .glb yükle!
      try {
        const statue = await streamer.pipeline.loadGLB('./assets/models/campus_cat_statue.glb');
        if (statue && !this._catStatueMounted) {
          statue.position.set(3.45, 0, -2.65);
          statue.rotation.y = -0.35;
          statue.scale.setScalar(1.05);
          statue.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
          this.root.add(statue);
          this.physics.addCyl(3.45, -2.65, 0.46, 1.0);
          this._catStatueMounted = true;
          streamer.loadedModels++;
        }
      } catch { /* ignore */ }
      return { loadedModels: streamer.loadedModels, loadedTextures: 0, ktx2Verified: false, models: {}, textures: {} };
    }
    const res = await streamer.streamCampusAssets('./assets');
    if (res.textures.cobbleAlbedo && this.mats.stone) {
      this.mats.stone.map = res.textures.cobbleAlbedo;
      if (res.textures.cobbleNormal) this.mats.stone.normalMap = res.textures.cobbleNormal;
      if (res.textures.cobbleOrm) {
        this.mats.stone.aoMap = res.textures.cobbleOrm;
        this.mats.stone.roughnessMap = res.textures.cobbleOrm;
      }
      this.mats.stone.needsUpdate = true;
    }
    if (res.textures.limestoneAlbedo && this.mats.brick) {
      this.mats.brick.map = res.textures.limestoneAlbedo;
      if (res.textures.limestoneNormal) this.mats.brick.normalMap = res.textures.limestoneNormal;
      if (res.textures.limestoneOrm) this.mats.brick.roughnessMap = res.textures.limestoneOrm;
      this.mats.brick.needsUpdate = true;
    }
    // BUHAY Yuvası yanına mermer kaideli bronz Boğaziçi Kedi Anıt Heykeli (.glb)
    if (res.models.catStatue && !this._catStatueMounted) {
      const statue = res.models.catStatue.clone(true);
      statue.position.set(3.45, 0, -2.65);
      statue.rotation.y = -0.35;
      statue.scale.setScalar(1.05);
      this.root.add(statue);
      this.physics.addCyl(3.45, -2.65, 0.46, 1.0);
      this._catStatueMounted = true;
    }
    // Hero LOD Bank (.glb LOD0 -> LOD1)
    if (res.models.benchLod0 && res.models.benchLod1 && !this._lodBenchMounted) {
      const lod = streamer.pipeline.createLODGroup([
        { object: res.models.benchLod0.clone(true), distance: 0 },
        { object: res.models.benchLod1.clone(true), distance: 18 }
      ]);
      lod.position.set(8.2, 0, -5.6);
      lod.rotation.y = -Math.PI * 0.35;
      this.root.add(lod);
      this.physics.addBox(8.2, -5.6, 1.9, 0.65, 0.55, 0, 'bench');
      this._lodBenchMounted = true;
    }
    // Çeşme ve Simit Arabasını gerçek binary .glb detay katmanıyla değiştir (z-fighting yok; su/etiket korunur!)
    if (res.models.fountain && this.fountainGroup && !this._glbFountainMounted) {
      for (const ch of this.fountainGroup.children) {
        if (ch !== this.fountainStream && ch !== this.fountainRipple && ch.type === 'Group') ch.visible = false;
        else if (ch.isMesh && ch !== this.fountainStream && ch !== this.fountainRipple && ch.position.y > 0.05) ch.visible = false;
      }
      const fg = res.models.fountain.clone(true);
      fg.scale.setScalar(0.72);
      fg.position.y = 0.01;
      this.fountainGroup.add(fg);
      this._glbFountainMounted = true;
    }
    if (res.models.simitCart && this.simitCartGroup && !this._glbCartMounted) {
      for (const ch of this.simitCartGroup.children) {
        if (ch.isMesh && ch.position.y > 0.05 && ch.geometry && ch.geometry.type !== 'PlaneGeometry') ch.visible = false;
      }
      const cg = res.models.simitCart.clone(true);
      cg.position.y = 0.01;
      cg.scale.setScalar(0.95);
      this.simitCartGroup.add(cg);
      this._glbCartMounted = true;
    }
    return res;
  }

  setReflection(tex, vpMatrix, enabled) {
    if (!this.groundUniforms) return;
    if (tex) this.groundUniforms.tReflect.value = tex;
    if (vpMatrix) this.groundUniforms.uReflVP.value.copy(vpMatrix);
    this.groundUniforms.uReflEnabled.value = enabled ? 1.0 : 0.0;
  }

  // Gece/gündüz & hava durumu emissive/ıslaklık güncellemesi
  setNight(n, wetness = 0) {
    this._lastNight = n;
    for (const e of this.nightMaterials) e.mat.emissiveIntensity = e.base + (e.night - e.base) * n;
    if (this.poolMat) this.poolMat.opacity = Math.min(1.0, n * (0.82 + wetness * 0.42));
    if (this.coneMat) this.coneMat.uniforms.uOpacity.value = Math.min(0.18, n * (0.11 + wetness * 0.07));
    if (this.lampHaloMat) this.lampHaloMat.opacity = Math.min(0.55, n * (0.28 + wetness * 0.28));
    if (this.yuvaLight) {
      this._baseYuvaInt = 1.5 + n * 14;
      this.yuvaLight.intensity = this._baseYuvaInt;
    }
    if (this.fairyLightMat) {
      const lum = 0.65 + n * 1.95;
      this.fairyLightMat.color.setRGB(lum, lum * 0.88, lum * 0.62);
    }
    if (this.mats.glass) this.mats.glass.emissiveIntensity = n * 0.65;
    if (this.groundUniforms) {
      this.groundUniforms.uRainWetness.value = wetness;
      this.groundUniforms.uCloudShadow.value = (1.0 - n * 0.85) * (0.48 + wetness * 0.42);
    }
  }

  setWeather(wetness) {
    if (this.groundUniforms) this.groundUniforms.uRainWetness.value = wetness;
    if (this.poolMat) this.poolMat.opacity = Math.min(1.0, (this._lastNight || 0) * (0.82 + wetness * 0.42));
    if (this.coneMat) this.coneMat.uniforms.uOpacity.value = Math.min(0.18, (this._lastNight || 0) * (0.11 + wetness * 0.07));
    if (this.lampHaloMat) this.lampHaloMat.opacity = Math.min(0.55, (this._lastNight || 0) * (0.28 + wetness * 0.28));
  }

  triggerRipple(x, z, strength = 1.0) {
    if (!this.groundUniforms || !this.groundUniforms.uStepRipple) return;
    this.groundUniforms.uStepRipple.value.set(x, z, this.groundUniforms.uTime.value, strength);
  }

  update(dt, t) {
    if (this.groundUniforms) this.groundUniforms.uTime.value = t;
    if (this.fountainStream) {
      this.fountainStream.material.opacity = 0.48 + 0.18 * Math.sin(t * 14);
      this.fountainStream.scale.set(1 + Math.sin(t * 9) * 0.14, 1, 1 + Math.cos(t * 11) * 0.14);
    }
    if (this.fountainRipple) {
      const rp = (t * 0.65) % 1;
      this.fountainRipple.scale.setScalar(0.55 + rp * 1.15);
      this.fountainRipple.material.opacity = (1 - rp) * 0.52;
    }
    if (this.speedBoosters) {
      for (let i = 0; i < this.speedBoosters.length; i++) {
        const sb = this.speedBoosters[i];
        if (sb.cooldown > 0) sb.cooldown = Math.max(0, sb.cooldown - dt);
        const ready = sb.cooldown <= 0;
        const pulse = 0.55 + 0.45 * Math.sin(t * 4.5 + i * 1.4);
        sb.ring.material.opacity = ready ? (0.48 + 0.34 * pulse) : 0.18;
        sb.ring.scale.setScalar(ready ? (0.97 + 0.06 * pulse) : 0.92);
        for (let ci = 0; ci < sb.chevs.length; ci++) {
          const ch = sb.chevs[ci];
          ch.material.opacity = ready ? (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 6.5 - ci * 1.3))) : 0.16;
        }
      }
    }
    if (this.southFlags) {
      for (let i = 0; i < this.southFlags.length; i++) {
        this.southFlags[i].rotation.y = Math.sin(t * 3.2 + i * 1.4) * 0.14;
      }
    }
    if (this.bouncePads) {
      for (const bp of this.bouncePads) {
        if (bp.squash > 0.005) {
          bp.squash = Math.max(0, bp.squash - dt * 4.2);
          const s = Math.sin(bp.squash * Math.PI * 2.5) * bp.squash * 0.22;
          bp.mesh.scale.set(1 + s, 1 - s * 1.4, 1 + s);
          bp.mesh.position.y = bp.y - bp.squash * 0.12;
        } else {
          bp.mesh.scale.set(1, 1, 1);
          bp.mesh.position.y = bp.y;
        }
      }
    }
    if (this.yuvaLight && this._baseYuvaInt !== undefined) {
      this.yuvaLight.intensity = this._baseYuvaInt * (1 + Math.sin(t * 3.1) * 0.035 + Math.sin(t * 7.3) * 0.015);
    }
    if (!this._tmpCol) this._tmpCol = new THREE.Color();
    const c = this._tmpCol;
    if (this.festive) {
      const { mesh, colors } = this.festive;
      for (let i = 0; i < mesh.count; i++) {
        const flicker = 1.05 + 0.35 * Math.sin(t * 2.2 + i * 1.9);
        c.set(colors[i % colors.length]).multiplyScalar(flicker);
        mesh.setColorAt(i, c);
      }
      mesh.instanceColor.needsUpdate = true;
    }
    if (this.festiveStar) {
      this.festiveStar.rotation.y += dt * 0.9;
      this.festiveStar.material.color.setRGB(2.0, 1.75, 1.1);
    }
    if (this.festiveOrn && this.festiveOrnCols) {
      for (let i = 0; i < this.festiveOrn.count; i++) {
        c.set(this.festiveOrnCols[i % this.festiveOrnCols.length]).multiplyScalar(0.95 + Math.max(0, Math.sin(t * 1.8 + i * 1.7)) * 0.55);
        this.festiveOrn.setColorAt(i, c);
      }
      this.festiveOrn.instanceColor.needsUpdate = true;
    }
  }
}
