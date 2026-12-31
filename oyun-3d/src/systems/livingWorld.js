// Yaşayan Kampüs Dünyası: Fotogerçekçi 2-Eklemli Öğrenciler (+8-Telli Şemsiye), Kampüs Trafiği & Yanardöner Kaya Güvercinleri
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { PATHS } from '../world.js';
import { blobShadowTexture } from '../textures.js';
import {
  createSkinMaterial,
  createHairMaterial,
  createFabricMaterial,
  createIridescentFeatherMaterial,
  enhanceFeatherMaterial
} from '../engine/characterMaterials.js';
import {
  humanFaceTextures,
  hairStrandTextures,
  fabricWeaveTextures,
  pigeonPlumageTextures,
  pigeonWingTexture,
  pigeonTailTexture
} from '../engine/creatureTextures.js';
import { buildSculptedShuttle, buildSculptedMovingSedan } from '../engine/assetPipeline.js';
import { applyStudentFootIK } from '../engine/characterRigIK.js';
import { isMobileDevice } from '../engine/rendererBackend.js';

const STUDENT_LINES = [
  'Ayy çok tatlı!',
  'Pisi pisi!',
  'BUHAY güzeli!',
  'Şeker şey!',
  'Mamasını yemiş mi?',
  'Sınav öncesi terapi!'
];
const MISCHIEF_LINES = ['Yaramaz kedi!', 'Aman kahvem!', 'Vay kerata!'];

const ROAD_LOOP = [
  [28, -47],
  [68, -47],
  [68, -74],
  [28, -74]
];

export class LivingWorld {
  constructor(scene, world, audio, particles, bus = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.students = [];
    this.vehicles = [];
    this.flocks = [];
    this.speechBubbles = [];
    this._tmpV = new THREE.Vector3();
    this._tmpTan = new THREE.Vector3();
    this._ikTick = 0;
    this._isMob = isMobileDevice();

    this._buildStudents();
    this._buildTraffic();
    this._buildPigeons();
  }

  _buildStudents() {
    const coats = ['#2a4666', '#8a3240', '#3f6240', '#b5842e', '#414c5e', '#d9d1c3', '#3d5e80', '#694a6e', '#5c5044', '#2e5e5a', '#4a5d4a', '#7c4534'];
    const sweaters = ['#d8d0c2', '#4c5664', '#c9a67a', '#314454', '#b58a82', '#3a4a3f'];
    const pants = ['#2a3a52', '#3a4252', '#52493e', '#2f455c'];
    const skins = ['#e6c1a3', '#d4a683', '#f0cfba', '#b88864'];
    const hairs = ['#211b17', '#4a3222', '#6b492b', '#141316', '#332820'];
    const irisCols = ['#4d321c', '#2c3d2a', '#634328', '#2a221d'];
    const bags = ['#c95f36', '#2e4f6e', '#2d5a48', '#52405e', '#383d45', '#a67b32'];
    const scarfCols = ['#b83b32', '#d98a2b', '#2d6b66', '#d8cfc0', '#6d4468', '#334e68'];
    const umbCols = ['#2b547e', '#8c2b22', '#2f6b56', '#c48f29', '#4f3a6b', '#1d2633'];

    // Şekillendirilmiş anatomik insan başı (rotateY(-PI/2) -> u=0.50 tam +Z ön yüz, dikiş ensede gizli!)
    const headG = new THREE.SphereGeometry(0.128, 22, 16);
    const hp = headG.attributes.position;
    for (let k = 0; k < hp.count; k++) {
      let x = hp.getX(k), y = hp.getY(k), z = hp.getZ(k);
      y *= 1.12;
      if (y < -0.02) {
        const t = THREE.MathUtils.clamp((-y - 0.02) / 0.12, 0, 1);
        x *= 1.0 - t * 0.24;
        z *= 1.0 - t * 0.18;
      }
      hp.setXYZ(k, x, y, z);
    }
    headG.rotateY(-Math.PI / 2);
    headG.computeVertexNormals();

    const neckG = new THREE.CylinderGeometry(0.050, 0.060, 0.12, 12);
    const earG = new THREE.SphereGeometry(0.022, 8, 6);
    earG.scale(0.48, 1.18, 0.78);
    const noseBridgeG = new THREE.CapsuleGeometry(0.011, 0.026, 4, 6);
    const scleraG = new THREE.SphereGeometry(0.016, 10, 8);
    const irisDiscG = new THREE.SphereGeometry(0.0095, 8, 6);
    const eyeLidG = new THREE.SphereGeometry(0.017, 10, 8);

    // Gövde, dikişsiz ceket etek ucu, yakalar, kazak V-yaka, kemer, çanta + askı kayışları
    const torsoG = new THREE.CapsuleGeometry(0.188, 0.36, 10, 16);
    torsoG.scale(1.06, 1.0, 0.72);
    const coatHemG = new THREE.CylinderGeometry(0.194, 0.204, 0.22, 16);
    coatHemG.scale(1.05, 1.0, 0.72);
    const pelvisG = new THREE.SphereGeometry(0.172, 14, 10);
    pelvisG.scale(1.06, 0.74, 0.76);
    const collarG = new THREE.TorusGeometry(0.095, 0.026, 8, 16, Math.PI * 1.45);
    const lapelG = new THREE.BoxGeometry(0.052, 0.18, 0.022);
    const sweaterVG = new THREE.PlaneGeometry(0.09, 0.19);
    const zipG = new THREE.BoxGeometry(0.011, 0.50, 0.014);
    const beltG = new THREE.BoxGeometry(0.37, 0.042, 0.255);
    const buckleG = new THREE.BoxGeometry(0.052, 0.046, 0.018);

    const bagBodyG = new THREE.BoxGeometry(0.26, 0.35, 0.13);
    const bagPocketG = new THREE.BoxGeometry(0.20, 0.15, 0.04);
    const strapG = new THREE.TorusGeometry(0.13, 0.018, 6, 14, Math.PI);

    // 2-eklemli dikişsiz bacaklar (hipY=0.86, örtüşen diz kapağı & kalça bağlantısı, tam y=0.00!)
    const thighG = new THREE.CylinderGeometry(0.082, 0.068, 0.45, 12);
    const kneeCapG = new THREE.SphereGeometry(0.068, 12, 10);
    const shinG = new THREE.CylinderGeometry(0.066, 0.054, 0.41, 12);
    const shoeUpperG = new THREE.BoxGeometry(0.106, 0.058, 0.215);
    const shoeMidsoleG = new THREE.BoxGeometry(0.114, 0.026, 0.228);
    const shoeToeG = new THREE.SphereGeometry(0.054, 10, 8);
    shoeToeG.scale(1.0, 0.56, 1.15);
    const shoeHeelG = new THREE.BoxGeometry(0.108, 0.054, 0.045);
    const laceG = new THREE.BoxGeometry(0.068, 0.010, 0.072);

    // 2-eklemli dikişsiz kollar (omuz kapağı + dirsek kapağı + ön kol + manşet + el!)
    const shoulderCapG = new THREE.SphereGeometry(0.066, 12, 10);
    const uArmG = new THREE.CylinderGeometry(0.058, 0.048, 0.27, 10);
    const elbowCapG = new THREE.SphereGeometry(0.048, 10, 8);
    const fArmG = new THREE.CylinderGeometry(0.047, 0.039, 0.24, 10);
    const cuffG = new THREE.CylinderGeometry(0.043, 0.045, 0.036, 10);
    const handG = new THREE.SphereGeometry(0.038, 10, 8);
    handG.scale(0.86, 1.18, 0.72);
    const thumbG = new THREE.CapsuleGeometry(0.011, 0.026, 4, 6);

    // 8-telli parlak ıslak şemsiye
    const umbCanopyG = new THREE.SphereGeometry(0.74, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.37);
    const umbPoleG = new THREE.CylinderGeometry(0.010, 0.010, 1.06, 8);
    const umbHandleG = new THREE.TorusGeometry(0.034, 0.012, 6, 10, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2);
    const umbTipG = new THREE.ConeGeometry(0.014, 0.085, 8);
    const umbRibG = new THREE.CylinderGeometry(0.0045, 0.0045, 0.68, 5);

    const scleraMat = new THREE.MeshPhysicalMaterial({ color: '#f5f2ed', roughness: 0.12, clearcoat: 0.8 });
    const leatherDarkMat = new THREE.MeshStandardMaterial({ color: '#1f1b1a', roughness: 0.50, metalness: 0.10 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#c4cbd4', metalness: 0.88, roughness: 0.24 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a048', metalness: 0.88, roughness: 0.26 });
    const umbHandleMat = new THREE.MeshStandardMaterial({ color: '#5c3820', roughness: 0.68 });
    const umbRibMat = new THREE.MeshStandardMaterial({ color: '#1d2229', metalness: 0.78, roughness: 0.30 });
    const soleMat = new THREE.MeshStandardMaterial({ color: '#efebe2', roughness: 0.76 });
    const studentAOG = new THREE.PlaneGeometry(0.78, 0.78).rotateX(-Math.PI / 2);
    const studentAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.46, depthWrite: false });

    const routes = [
      [[-4.0, 2.2], [-20, -20], [-40, -40]],
      [[-2.8, 3.0], [-30, 10], [-55, 14]],
      [[-1.2, 3.6], [-20, 35], [-38, 54]],
      [[1.6, 3.6], [10, 40], [18, 68]],
      [[3.2, 4.6], [26, 16], [30, 22]],
      [[3.8, -1.2], [18, -26], [42, -40]],
      [[-4.5, -6.0], [-4, -40], [-8, -62]],
      PATHS[11],
      [[10, 4], [18, -26], [30, 4], [10, 4]],
      [[-20, -20], [-30, 10], [-20, 35], [-10, -4]],
      // 2 yeni Güney Kampüs rotası (Güney Meydan & Etiler Kapı bulvarı)
      [[58.5, 55.5], [71.5, 56.5], [71.5, 67.5], [58.5, 67.0]],
      [[64.5, 86.0], [67.0, 63.0], [75.5, 64.0], [67.5, 86.0]]
    ];

    const isMob = this._isMob;
    const activeRoutes = isMob ? routes.filter((_, idx) => idx % 2 === 0).slice(0, 5) : routes;
    const mobSkinPool = isMob ? skins.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.68 })) : null;
    const mobHairPool = isMob ? hairs.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 })) : null;
    const mobCoatPool = isMob ? coats.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })) : null;
    const mobPantPool = isMob ? pants.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.90 })) : null;
    const mobBagPool = isMob ? bags.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })) : null;
    const mobSwPool = isMob ? sweaters.slice(0, 3).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.90 })) : null;

    activeRoutes.forEach((pts, i) => {
      const grp = new THREE.Group();
      const sAO = new THREE.Mesh(studentAOG, studentAOMat);
      sAO.position.y = 0.022;
      grp.add(sAO);

      const skinHex = skins[i % skins.length];
      const hairHex = hairs[i % hairs.length];
      const coatHex = coats[i % coats.length];
      const pantHex = pants[i % pants.length];
      const bagHex = bags[i % bags.length];
      const sweaterHex = sweaters[i % sweaters.length];

      let skinFaceMat, skinLimbMat, hairMat, coatMat, pantMat, bagMat, shoeMat, eyeIrisMat;
      if (isMob) {
        skinFaceMat = mobSkinPool[i % 3];
        skinLimbMat = mobSkinPool[i % 3];
        hairMat = mobHairPool[i % 3];
        coatMat = mobCoatPool[i % 3];
        pantMat = mobPantPool[i % 3];
        bagMat = mobBagPool[i % 3];
        shoeMat = leatherDarkMat;
        eyeIrisMat = leatherDarkMat;
      } else {
        const faceTex = humanFaceTextures(skinHex, i + 1);
        const hairTex = hairStrandTextures(hairHex, i + 1);
        const coatTex = fabricWeaveTextures(coatHex, i % 3 === 0 ? 'wool' : 'canvas', i + 1);
        const pantTex = fabricWeaveTextures(pantHex, 'denim', i + 1);
        const bagTex = fabricWeaveTextures(bagHex, 'canvas', i + 11);

        skinFaceMat = createSkinMaterial({
          map: faceTex.map,
          normalMap: faceTex.normal,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughnessMap: faceTex.roughness,
          roughness: 0.65
        });
        skinLimbMat = createSkinMaterial({
          color: skinHex,
          normalMap: faceTex.normal,
          normalScale: new THREE.Vector2(0.18, 0.18),
          roughness: 0.62
        });
        hairMat = createHairMaterial({
          map: hairTex.map,
          normalMap: hairTex.normal,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughness: 0.56
        });
        coatMat = createFabricMaterial({
          map: coatTex.map,
          normalMap: coatTex.normal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: coatTex.roughness,
          roughness: 0.90
        }, { sheenTint: '#e8e2d8', sheenStr: 0.18 });
        pantMat = createFabricMaterial({
          map: pantTex.map,
          normalMap: pantTex.normal,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: pantTex.roughness,
          roughness: 0.92
        }, { sheenTint: '#ced6e0', sheenStr: 0.14 });
        bagMat = createFabricMaterial({
          map: bagTex.map,
          normalMap: bagTex.normal,
          normalScale: new THREE.Vector2(0.80, 0.80),
          roughness: 0.86
        }, { sheenTint: '#d8d0c4', sheenStr: 0.15 });
        shoeMat = new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? '#2b3440' : '#1b1d22', roughness: 0.58 });
        eyeIrisMat = new THREE.MeshPhysicalMaterial({
          color: irisCols[i % irisCols.length],
          roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.02
        });
      }

      // --- ÜST GÖVDE GRUBU ---
      const torsoGrp = new THREE.Group();
      torsoGrp.position.y = 1.15;
      grp.add(torsoGrp);

      const torso = new THREE.Mesh(torsoG, coatMat);
      torso.castShadow = true; torso.receiveShadow = true;
      torsoGrp.add(torso);
      const coatHem = new THREE.Mesh(coatHemG, coatMat);
      coatHem.position.y = -0.22;
      coatHem.castShadow = true; coatHem.receiveShadow = true;
      torsoGrp.add(coatHem);

      const pelvis = new THREE.Mesh(pelvisG, pantMat);
      pelvis.position.y = -0.31;
      pelvis.castShadow = true;
      torsoGrp.add(pelvis);

      // Ceket yakası, iç kazak V-yaka, fermuar şeridi & kemer
      const collar = new THREE.Mesh(collarG, coatMat);
      collar.position.set(0, 0.25, -0.01);
      collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.78);
      torsoGrp.add(collar);
      for (const lx of [-0.048, 0.048]) {
        const lapel = new THREE.Mesh(lapelG, coatMat);
        lapel.position.set(lx, 0.15, 0.118);
        lapel.rotation.z = lx > 0 ? -0.24 : 0.24;
        lapel.rotation.x = -0.14;
        torsoGrp.add(lapel);
      }
      const sweater = new THREE.Mesh(
        sweaterVG,
        isMob ? mobSwPool[i % 3] : createFabricMaterial({ color: sweaterHex, roughness: 0.92 }, { sheenStr: 0.14 })
      );
      sweater.position.set(0, 0.14, 0.128);
      torsoGrp.add(sweater);
      const zip = new THREE.Mesh(zipG, metalMat);
      zip.position.set(0, -0.05, 0.132);
      torsoGrp.add(zip);
      const belt = new THREE.Mesh(beltG, leatherDarkMat);
      belt.position.set(0, -0.23, 0);
      torsoGrp.add(belt);
      const buckle = new THREE.Mesh(buckleG, metalMat);
      buckle.position.set(0, -0.23, 0.132);
      torsoGrp.add(buckle);

      // Boyun
      const neck = new THREE.Mesh(neckG, skinLimbMat);
      neck.position.y = 0.295;
      torsoGrp.add(neck);

      // Her 2. öğrenciye örgü atkı + omuzdan sarkan uç
      if (!isMob && i % 2 === 0) {
        const scHex = scarfCols[(i >> 1) % scarfCols.length];
        const scTex = fabricWeaveTextures(scHex, 'knit', i + 23);
        const scMat = createFabricMaterial({ map: scTex.map, normalMap: scTex.normal, roughness: 0.95 }, { sheenStr: 0.22 });
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.028, 8, 16).rotateX(Math.PI / 2), scMat);
        scarf.position.set(0, 0.275, 0.012);
        torsoGrp.add(scarf);
        const scTail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.022), scMat);
        scTail.position.set(0.058, 0.16, 0.122);
        scTail.rotation.z = -0.10;
        torsoGrp.add(scTail);
      }

      // Detaylı kanvas sırt çantası + ön cep + fermuar + 2 omuz askısı
      const bag = new THREE.Mesh(bagBodyG, bagMat);
      bag.position.set(0, 0.02, -0.165);
      bag.castShadow = true;
      torsoGrp.add(bag);
      const bagPocket = new THREE.Mesh(bagPocketG, bagMat);
      bagPocket.position.set(0, -0.04, -0.238);
      torsoGrp.add(bagPocket);
      const bagZip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.014), metalMat);
      bagZip.position.set(0, 0.026, -0.258);
      torsoGrp.add(bagZip);
      for (const sx of [-0.108, 0.108]) {
        const strap = new THREE.Mesh(strapG, leatherDarkMat);
        strap.position.set(sx, 0.135, -0.01);
        strap.rotation.y = Math.PI / 2;
        strap.rotation.x = 0.08;
        strap.scale.set(1.06, 1.0, 1.0);
        torsoGrp.add(strap);
      }

      // --- BAŞ & YÜZ GRUBU ---
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.42, 0.008);
      torsoGrp.add(headGroup);

      const head = new THREE.Mesh(headG, skinFaceMat);
      head.castShadow = true; head.receiveShadow = true;
      headGroup.add(head);

      // 3B kulaklar ve hafif burun köprüsü
      for (const ex of [-0.122, 0.122]) {
        const ear = new THREE.Mesh(earG, skinLimbMat);
        ear.position.set(ex, -0.004, -0.008);
        headGroup.add(ear);
      }
      const noseBridge = new THREE.Mesh(noseBridgeG, skinLimbMat);
      noseBridge.position.set(0, -0.006, 0.123);
      noseBridge.rotation.x = -0.18;
      headGroup.add(noseBridge);

      // 3B parlak gözler + göz kırpan üst kapak
      const eyelids = [];
      for (const ex of [-0.039, 0.039]) {
        const eg = new THREE.Group();
        eg.position.set(ex, 0.013, 0.114);
        eg.add(new THREE.Mesh(scleraG, scleraMat));
        const iris = new THREE.Mesh(irisDiscG, eyeIrisMat);
        iris.position.set(0, 0, 0.0092);
        eg.add(iris);
        const lid = new THREE.Mesh(eyeLidG, skinLimbMat);
        lid.scale.set(1.04, 0.08, 1.0);
        lid.position.set(0, 0.011, 0.001);
        eg.add(lid);
        headGroup.add(eg);
        eyelids.push(lid);
      }

      // 4 farklı hacimli katmanlı saç stili (alın, kaşlar ve gözler tam görünür!)
      const hairStyle = i % 4;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.140, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      crown.scale.set(1.02, 1.06, 1.04);
      crown.position.set(0, 0.028, -0.026);
      crown.rotation.x = -0.44;
      crown.castShadow = true;
      headGroup.add(crown);

      if (hairStyle === 0) {
        // Kısa modern yana taranmış kampüs kesimi
        const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), hairMat);
        fringe.scale.set(1.32, 0.36, 0.62);
        fringe.position.set(0.018, 0.112, 0.072);
        fringe.rotation.set(0.32, 0.12, -0.24);
        headGroup.add(fringe);
        const nape = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8), hairMat);
        nape.scale.set(1.0, 0.85, 0.55);
        nape.position.set(0, -0.025, -0.082);
        headGroup.add(nape);
      } else if (hairStyle === 1) {
        // Uzun katmanlı dökümlü saç
        const backDrape = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.18, 6, 12), hairMat);
        backDrape.scale.set(1.18, 1.0, 0.56);
        backDrape.position.set(0, -0.075, -0.086);
        backDrape.castShadow = true;
        headGroup.add(backDrape);
        for (const sx of [-1, 1]) {
          const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 6, 8), hairMat);
          lock.position.set(sx * 0.106, -0.048, 0.028);
          lock.rotation.z = sx * 0.08;
          headGroup.add(lock);
        }
      } else if (hairStyle === 2) {
        // Yüksek topuz + yumuşak yan tutamlar
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), hairMat);
        bun.position.set(0, 0.118, -0.108);
        bun.castShadow = true;
        headGroup.add(bun);
        const backPull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8), hairMat);
        backPull.scale.set(1.0, 0.92, 0.62);
        backPull.position.set(0, 0.015, -0.072);
        headGroup.add(backPull);
      } else {
        // Orta boy dalgalı ikiye ayrılmış saç
        for (const sx of [-1, 1]) {
          const wave = new THREE.Mesh(new THREE.SphereGeometry(0.094, 12, 8), hairMat);
          wave.scale.set(0.84, 0.72, 1.08);
          wave.position.set(sx * 0.064, 0.078, 0.018);
          wave.rotation.z = sx * -0.28;
          headGroup.add(wave);
        }
        const midBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.09, 6, 10), hairMat);
        midBack.scale.set(1.14, 1.0, 0.56);
        midBack.position.set(0, -0.042, -0.082);
        headGroup.add(midBack);
      }

      // --- 2-EKLEMLİ DİKİŞSİZ BACAKLAR (Kalça -> Uyluk -> Diz Kapağı -> Baldır -> Sneaker, tam y=0.00!) ---
      const makeLeg = (sx) => {
        const hip = new THREE.Group();
        hip.position.set(sx * 0.095, 0.86, 0);
        const thigh = new THREE.Mesh(thighG, pantMat);
        thigh.position.y = -0.195; thigh.castShadow = true; hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.set(0, -0.41, 0);
        hip.add(knee);

        const kCap = new THREE.Mesh(kneeCapG, pantMat);
        kCap.castShadow = true; knee.add(kCap);

        const shin = new THREE.Mesh(shinG, pantMat);
        shin.position.y = -0.20; shin.castShadow = true; knee.add(shin);

        const upper = new THREE.Mesh(shoeUpperG, shoeMat);
        upper.position.set(0, -0.408, 0.046); upper.castShadow = true; knee.add(upper);
        const toe = new THREE.Mesh(shoeToeG, soleMat);
        toe.position.set(0, -0.416, 0.146); knee.add(toe);
        const heel = new THREE.Mesh(shoeHeelG, soleMat);
        heel.position.set(0, -0.406, -0.056); knee.add(heel);
        const laces = new THREE.Mesh(laceG, soleMat);
        laces.position.set(0, -0.376, 0.072); knee.add(laces);
        const midsole = new THREE.Mesh(shoeMidsoleG, soleMat);
        midsole.position.set(0, -0.437, 0.046); midsole.receiveShadow = true; knee.add(midsole);

        grp.add(hip);
        return { hip, knee };
      };
      const legL = makeLeg(-1);
      const legR = makeLeg(1);

      // --- 2-EKLEMLİ DİKİŞSİZ KOLLAR (Omuz Kapağı -> Üst Kol -> Dirsek Kapağı -> Ön Kol + Manşet -> El!) ---
      const makeArm = (sx) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(sx * 0.218, 1.38, 0);
        const sCap = new THREE.Mesh(shoulderCapG, coatMat);
        sCap.castShadow = true; shoulder.add(sCap);
        const uArm = new THREE.Mesh(uArmG, coatMat);
        uArm.position.y = -0.13; uArm.castShadow = true; shoulder.add(uArm);

        const elbow = new THREE.Group();
        elbow.position.set(0, -0.26, 0);
        shoulder.add(elbow);

        const eCap = new THREE.Mesh(elbowCapG, coatMat);
        eCap.castShadow = true; elbow.add(eCap);

        const fArm = new THREE.Mesh(fArmG, coatMat);
        fArm.position.y = -0.118; fArm.castShadow = true; elbow.add(fArm);
        const cuff = new THREE.Mesh(cuffG, coatMat);
        cuff.position.y = -0.215; elbow.add(cuff);
        const hand = new THREE.Mesh(handG, skinLimbMat);
        hand.position.set(0, -0.255, 0.006); elbow.add(hand);
        const thumb = new THREE.Mesh(thumbG, skinLimbMat);
        thumb.position.set(-sx * 0.022, -0.245, 0.024);
        thumb.rotation.z = sx * 0.48;
        elbow.add(thumb);

        grp.add(shoulder);
        return { shoulder, elbow };
      };
      const armL = makeArm(-1);
      const armR = makeArm(1);

      // --- 8-TELLİ PARLAK ISLAK ŞEMSİYE (sağ ele bağlı, yağmurda açılır!) ---
      const umbrella = new THREE.Group();
      const umbPole = new THREE.Mesh(umbPoleG, umbRibMat);
      umbPole.position.set(0, 0.50, 0);
      const umbHandle = new THREE.Mesh(umbHandleG, umbHandleMat);
      umbHandle.position.set(0, -0.02, -0.034);
      const umbCanopyMat = new THREE.MeshPhysicalMaterial({
        color: umbCols[i % umbCols.length],
        roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.14, side: THREE.DoubleSide
      });
      const umbTop = new THREE.Mesh(umbCanopyG, umbCanopyMat);
      umbTop.position.set(0, 0.31, 0);
      const umbTip = new THREE.Mesh(umbTipG, brassMat);
      umbTip.position.set(0, 1.07, 0);
      for (let rb = 0; rb < 8; rb++) {
        const ra = (rb / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(umbRibG, umbRibMat);
        rib.position.set(Math.cos(ra) * 0.31, 0.78, Math.sin(ra) * 0.31);
        rib.rotation.z = Math.cos(ra) * -0.96;
        rib.rotation.x = Math.sin(ra) * 0.96;
        umbrella.add(rib);
      }
      umbrella.add(umbPole, umbHandle, umbTop, umbTip);
      umbrella.position.set(0, -0.255, 0.025);
      umbrella.visible = false;
      armR.elbow.add(umbrella);

      const route = pts.length > 2 ? [...pts, ...pts.slice(1, -1).reverse()] : [pts[0], pts[1]];
      const startIdx = route.length > 1 ? 1 : 0;
      const startPt = route[startIdx];

      const st = {
        id: `st_${i}`,
        grp, torsoGrp, headGroup, eyelids,
        legL, legR, armL, armR, umbrella,
        route,
        wpIdx: (startIdx + 1) % route.length,
        x: startPt[0], z: startPt[1],
        yaw: 0,
        phase: i * 1.37,
        speed: 1.50 + (i % 3) * 0.24,
        admireTimer: 0,
        treatCooldown: 0,
        stuckTime: 0,
        blinkTimer: 1.8 + Math.random() * 3.2,
        blinkProg: 0,
        line: '',
        bubbleTimer: 0
      };
      if (this.world && this.world.physics) this.world.physics.resolve(st, 0.36, 0, 1.7);
      grp.position.set(st.x, 0, st.z);
      if (isMob) {
        grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      }
      this.root.add(grp);
      this.students.push(st);
    });
  }

  _buildTraffic() {
    const loopPts = ROAD_LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.roadCurve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.28);

    const tireG = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14).rotateZ(Math.PI / 2);
    const rimG = new THREE.CylinderGeometry(0.20, 0.20, 0.26, 8).rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c8ced6', roughness: 0.22, metalness: 0.92 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#132230', roughness: 0.05, metalness: 0.9, clearcoat: 1.0 });
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3d1', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.headBeamMat = beamMat;

    const specs = [
      { kind: 'shuttle', color: '#edeae2', stripe: '#e86f2c', t: 0.0, spd: 0.048, len: 5.0, w: 2.05, h: 2.05 },
      { kind: 'sedan', color: '#24527a', stripe: null, t: 0.34, spd: 0.062, len: 4.1, w: 1.82, h: 1.38 },
      { kind: 'sedan', color: '#8f98a1', stripe: null, t: 0.67, spd: 0.058, len: 4.1, w: 1.82, h: 1.38 }
    ];

    specs.forEach((sp, i) => {
      const grp = new THREE.Group();
      const vAO = new THREE.Mesh(
        new THREE.PlaneGeometry(sp.w + 0.9, sp.len + 1.0).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.56, depthWrite: false })
      );
      vAO.position.y = 0.024;
      grp.add(vAO);
      const bodyMat = new THREE.MeshPhysicalMaterial({ color: sp.color, roughness: 0.2, metalness: sp.kind === 'shuttle' ? 0.28 : 0.68, clearcoat: 1.0, clearcoatRoughness: 0.08 });
      const headMat = new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#ffefc2', emissiveIntensity: 0.25 });
      const brakeMat = new THREE.MeshStandardMaterial({ color: '#7a0b0b', emissive: '#ff2222', emissiveIntensity: 0.2 });

      const built = sp.kind === 'shuttle'
        ? buildSculptedShuttle(grp, sp, bodyMat, glassMat, rimMat, tireMat, headMat, brakeMat, beamMat)
        : buildSculptedMovingSedan(grp, sp, bodyMat, glassMat, rimMat, tireMat, headMat, brakeMat, beamMat);
      if (built.shuttleLedMat) this.shuttleLedMat = built.shuttleLedMat;
      const wheels = built.wheels;

      if (this._isMob) {
        grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      }
      this.root.add(grp);
      this.vehicles.push({
        id: `veh_${i}`,
        grp, wheels, headMat, brakeMat,
        t: sp.t,
        baseSpd: sp.spd,
        curSpd: sp.spd,
        len: sp.len,
        w: sp.w,
        hornCooldown: 0,
        x: 0, z: 0, yaw: 0
      });
    });
  }

  _buildPigeons() {
    // 4 sürü x 6 = 24 İstanbul Kaya Güvercini (Güney Meydan dahil!)
    const centers = [
      [-6, 6],
      [-34, 54],
      [85, -8],
      [69.5, 58.0]
    ];

    // Şekillendirilmiş damla formlu güvercin gövdesi (dolgun göğüs + incelen kuyruk kökü)
    const bodyG = new THREE.SphereGeometry(0.105, 16, 12);
    const bp = bodyG.attributes.position;
    for (let k = 0; k < bp.count; k++) {
      let x = bp.getX(k), y = bp.getY(k), z = bp.getZ(k);
      z *= 1.56;
      const frontBulge = z > 0 ? 1.0 + z * 0.95 : 1.0 + z * 1.45;
      x *= 0.80 * Math.max(0.45, frontBulge);
      y *= 0.84 * Math.max(0.55, frontBulge);
      if (z > 0.02 && y < 0) y -= 0.018 * (z / 0.16);
      bp.setXYZ(k, x, y, z);
    }
    bodyG.computeVertexNormals();

    const neckG = new THREE.CylinderGeometry(0.044, 0.068, 0.095, 14);
    const headG = new THREE.SphereGeometry(0.052, 14, 10);
    const eyeG = new THREE.SphereGeometry(0.0115, 8, 6);
    const pupilG = new THREE.SphereGeometry(0.0062, 6, 5);
    const cereG = new THREE.SphereGeometry(0.014, 8, 6);
    cereG.scale(1.2, 0.72, 1.0);
    const beakG = new THREE.ConeGeometry(0.014, 0.052, 7).rotateX(Math.PI / 2);

    // Kavisli tüylü kanat (sağ kanat: root x=0, tips x=+0.26, leading edge +Z!)
    const wingRG = new THREE.PlaneGeometry(0.26, 0.16, 4, 2);
    wingRG.rotateX(Math.PI / 2);
    const wrp = wingRG.attributes.position;
    for (let k = 0; k < wrp.count; k++) {
      const px = wrp.getX(k), pz = wrp.getZ(k);
      const u = (px + 0.13) / 0.26;
      const camber = Math.sin(u * Math.PI) * 0.015 - pz * 0.06;
      wrp.setY(k, camber);
    }
    wingRG.translate(0.13, 0, 0);
    wingRG.computeVertexNormals();
    const wingLG = wingRG.clone();
    wingLG.scale(-1, 1, 1);
    wingLG.computeVertexNormals();

    // Hafif kavisli yelpaze kuyruk
    const tailG = new THREE.PlaneGeometry(0.14, 0.17, 2, 1);
    tailG.rotateX(Math.PI / 2);
    tailG.translate(0, 0, -0.085);

    const tarsusG = new THREE.CylinderGeometry(0.0075, 0.0065, 0.105, 6);
    const toeG = new THREE.CylinderGeometry(0.0042, 0.0032, 0.052, 5).rotateX(Math.PI / 2);
    const shGeo = new THREE.PlaneGeometry(0.36, 0.42).rotateX(-Math.PI / 2);
    const shTex = blobShadowTexture();

    const bodyMats = [0, 1, 2].map((v) => {
      const pt = pigeonPlumageTextures(v);
      return enhanceFeatherMaterial(new THREE.MeshStandardMaterial({
        map: pt.map, normalMap: pt.normal, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.78
      }), { rimStr: 0.22 });
    });
    const wingMats = [0, 1, 2].map((v) => {
      const wt = pigeonWingTexture(v);
      return enhanceFeatherMaterial(new THREE.MeshStandardMaterial({
        map: wt.map, normalMap: wt.normal, normalScale: new THREE.Vector2(0.65, 0.65),
        alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.80
      }), { rimStr: 0.22 });
    });
    const tailMats = [0, 1, 2].map((v) => enhanceFeatherMaterial(new THREE.MeshStandardMaterial({
      map: pigeonTailTexture(v), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.82
    }), { rimStr: 0.18 }));

    const neckIridMat = createIridescentFeatherMaterial({ color: '#2b4a4e', roughness: 0.34, metalness: 0.24 });
    const headMats = [0, 1, 2].map((v) => enhanceFeatherMaterial(new THREE.MeshStandardMaterial({
      color: v === 2 ? '#e2e7ec' : (v === 1 ? '#47505c' : '#586474'), roughness: 0.74
    }), { rimStr: 0.22 }));
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#e87818', roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.02 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#090a0c' });
    const cereMat = new THREE.MeshStandardMaterial({ color: '#ece7e0', roughness: 0.68 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#2c2f36', roughness: 0.42 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#cf6b66', roughness: 0.56 });

    const birdsPerFlock = this._isMob ? 3 : 6;
    centers.forEach(([cx, cz], fi) => {
      const birds = [];
      for (let i = 0; i < birdsPerFlock; i++) {
        const v = (i + fi) % 3;
        const g = new THREE.Group();

        const shadowMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.44, depthWrite: false });
        const shadow = new THREE.Mesh(shGeo, shadowMat);
        shadow.position.y = 0.015;
        this.root.add(shadow);

        const body = new THREE.Mesh(bodyG, bodyMats[v]);
        body.position.set(0, 0.155, 0);
        body.rotation.x = -0.14;
        body.castShadow = true;
        g.add(body);

        const neck = new THREE.Mesh(neckG, neckIridMat);
        neck.position.set(0, 0.222, 0.088);
        neck.rotation.x = 0.24;
        neck.castShadow = true;
        g.add(neck);

        const head = new THREE.Group();
        head.position.set(0, 0.268, 0.116);
        const hBall = new THREE.Mesh(headG, headMats[v]);
        hBall.scale.set(0.92, 0.94, 1.06);
        hBall.castShadow = true;
        head.add(hBall);
        for (const sx of [-1, 1]) {
          const e = new THREE.Mesh(eyeG, eyeMat);
          e.position.set(sx * 0.036, 0.010, 0.024);
          head.add(e);
          const p = new THREE.Mesh(pupilG, pupilMat);
          p.position.set(sx * 0.043, 0.010, 0.028);
          head.add(p);
        }
        const cere = new THREE.Mesh(cereG, cereMat);
        cere.position.set(0, -0.002, 0.050);
        head.add(cere);
        const beak = new THREE.Mesh(beakG, beakMat);
        beak.position.set(0, -0.008, 0.072);
        head.add(beak);
        g.add(head);

        // İç içe yaw + flap kanat pivotları (Euler karmaşası yok -> yerde jilet gibi katlı, havada tam açık!)
        const wlYaw = new THREE.Group();
        wlYaw.position.set(-0.072, 0.172, 0.022);
        const wl = new THREE.Mesh(wingLG, wingMats[v]);
        wl.castShadow = true;
        wl.userData.aoSkip = true;
        wlYaw.add(wl);
        g.add(wlYaw);

        const wrYaw = new THREE.Group();
        wrYaw.position.set(0.072, 0.172, 0.022);
        const wr = new THREE.Mesh(wingRG, wingMats[v]);
        wr.castShadow = true;
        wr.userData.aoSkip = true;
        wrYaw.add(wr);
        g.add(wrYaw);

        const tail = new THREE.Mesh(tailG, tailMats[v]);
        tail.position.set(0, 0.140, -0.135);
        tail.rotation.x = 0.06;
        tail.userData.aoSkip = true;
        g.add(tail);

        const makeBirdLeg = (sx) => {
          const lg = new THREE.Group();
          lg.position.set(sx * 0.032, 0.105, 0.0);
          const tarsus = new THREE.Mesh(tarsusG, legMat);
          tarsus.position.y = -0.050;
          lg.add(tarsus);
          for (const [ta, tl] of [[-0.42, 0.020], [0, 0.026], [0.42, 0.020]]) {
            const toe = new THREE.Mesh(toeG, legMat);
            toe.position.set(Math.sin(ta) * 0.016, -0.101, tl);
            toe.rotation.y = ta;
            lg.add(toe);
          }
          g.add(lg);
          return lg;
        };
        const legL = makeBirdLeg(-1);
        const legR = makeBirdLeg(1);

        const a = (i / birdsPerFlock) * Math.PI * 2;
        const rad0 = 0.9 + (i % 2) * 1.15;
        const x = cx + Math.cos(a) * rad0;
        const z = cz + Math.sin(a) * rad0;
        g.position.set(x, 0, z);
        if (this._isMob) {
          g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
        }
        this.root.add(g);

        // Yerde başlangıç katlı kanat duruşu
        wlYaw.rotation.y = -1.42;
        wl.rotation.set(-1.18, 0, 0.14);
        wrYaw.rotation.y = 1.42;
        wr.rotation.set(-1.18, 0, -0.14);

        birds.push({
          g, head, neck, wlYaw, wl, wrYaw, wr, tail, legL, legR, shadow, shadowMat,
          x, y: 0, z,
          homeX: x, homeZ: z,
          targetX: x, targetZ: z,
          yaw: Math.random() * Math.PI * 2,
          phase: i * 1.7 + fi,
          peckTimer: 1.5 + Math.random() * 4.0,
          walkTimer: Math.random() * 2.5,
          ang: a,
          rad: 6 + Math.random() * 6,
          alt: 7 + Math.random() * 5
        });
      }
      this.flocks.push({ idx: fi, cx, cz, state: 'ground', timer: 0, birds });
    });
  }

  onPlayerMeow(pos, callbacks = null) {
    for (const st of this.students) {
      const d = Math.hypot(st.x - pos.x, st.z - pos.z);
      if (d < 9.5) {
        st.admireTimer = 4.2;
        st.line = STUDENT_LINES[(Math.random() * STUDENT_LINES.length) | 0];
        st.bubbleTimer = 3.2;
        if (st.treatCooldown <= 0 && callbacks && callbacks.onStudentTreat) {
          st.treatCooldown = 28;
          callbacks.onStudentTreat(st);
        }
      }
    }
    this._scatterNear(pos, 6.8, true, callbacks);
  }

  onPlayerEmote(pos, num, callbacks = null) {
    if (num !== 1 && num !== 4) return;
    for (const st of this.students) {
      const d = Math.hypot(st.x - pos.x, st.z - pos.z);
      if (d < 7.5 && st.treatCooldown <= 0) {
        st.treatCooldown = 20;
        st.admireTimer = 3.8;
        st.line = num === 4 ? 'Harika takla!' : 'Gel buraya tatlım!';
        st.bubbleTimer = 3.0;
        if (callbacks && callbacks.onEmoteCheer) callbacks.onEmoteCheer(st, num);
        break;
      }
    }
  }

  _scatterNear(pos, radius, force = false, callbacks = null, isPounce = false) {
    for (const fl of this.flocks) {
      if (fl.state !== 'ground') continue;
      const d = Math.hypot(fl.cx - pos.x, fl.cz - pos.z);
      if (d < radius && (force || true)) {
        fl.state = 'flight';
        fl.timer = 8.5 + Math.random() * 3.0;
        if (this.audio && this.audio.playPigeonFlap) this.audio.playPigeonFlap();
        this.particles.dust(fl.cx, 0.25, fl.cz, 10);
        if (this.bus) this.bus.emit('pigeon:scatter', { idx: fl.idx, x: fl.cx, z: fl.cz });
        if (callbacks && callbacks.onPigeonScatter) callbacks.onPigeonScatter(fl, isPounce);
      }
    }
  }

  reset() {
    this.speechBubbles.length = 0;
    for (const st of this.students) {
      st.admireTimer = 0;
      st.treatCooldown = 0;
      st.bubbleTimer = 0;
      st.line = '';
    }
    for (const fl of this.flocks) {
      fl.state = 'ground';
      fl.timer = 0;
      for (const b of fl.birds) {
        b.x = b.homeX; b.y = 0; b.z = b.homeZ;
        b.targetX = b.homeX; b.targetZ = b.homeZ;
        b.wlYaw.rotation.y = -1.42;
        b.wl.rotation.set(-1.18, 0, 0.14);
        b.wrYaw.rotation.y = 1.42;
        b.wr.rotation.set(-1.18, 0, -0.14);
        b.tail.scale.set(1, 1, 1);
        b.tail.rotation.x = 0.06;
        b.legL.rotation.x = 0;
        b.legR.rotation.x = 0;
        b.g.position.set(b.x, 0, b.z);
        b.g.rotation.set(0, b.yaw, 0);
        b.shadow.position.set(b.x, 0.015, b.z);
        b.shadow.scale.setScalar(1);
        b.shadowMat.opacity = 0.44;
      }
    }
  }

  getSpeechBubbles() {
    return this.speechBubbles;
  }

  update(dt, t, player, weather, env, mischiefStars = 0, callbacks = null) {
    const pPos = player.pos;
    const pSpd = Math.hypot(player.vel.x, player.vel.z);
    const rain = weather ? weather.rainIntensity : 0;
    const night = env ? env.night : 0;
    this.speechBubbles.length = 0;

    // 1) Artiküle 2-eklemli Boğaziçi öğrencileri
    for (const st of this.students) {
      const raining = rain > 0.24;
      st.umbrella.visible = raining;
      st.treatCooldown = Math.max(0, st.treatCooldown - dt);
      st.bubbleTimer = Math.max(0, st.bubbleTimer - dt);

      // Doğal göz kırpma
      st.blinkTimer -= dt;
      if (st.blinkTimer <= 0) { st.blinkProg = 1; st.blinkTimer = 2.8 + Math.random() * 3.8; }
      if (st.blinkProg > 0) st.blinkProg = Math.max(0, st.blinkProg - dt * 7.0);
      const bl = Math.sin(st.blinkProg * Math.PI);
      for (const lid of st.eyelids) {
        lid.scale.y = 0.08 + bl * 0.96;
        lid.position.y = (1 - bl) * 0.010;
      }

      const d = Math.hypot(st.x - pPos.x, st.z - pPos.z);
      if (this._isMob) {
        st.grp.visible = d < 36;
        if (!st.grp.visible) continue;
      }
      if (d < 4.2 && st.admireTimer <= 0) {
        st.admireTimer = 3.8;
        st.line = mischiefStars > 0 && Math.random() < 0.55
          ? MISCHIEF_LINES[(Math.random() * MISCHIEF_LINES.length) | 0]
          : STUDENT_LINES[(Math.random() * STUDENT_LINES.length) | 0];
        st.bubbleTimer = 3.0;
        if (mischiefStars === 0 && st.treatCooldown <= 0 && callbacks && callbacks.onStudentTreat) {
          st.treatCooldown = 28;
          callbacks.onStudentTreat(st);
        }
      }

      let walkBob = 0;
      let torsoTwist = 0;
      let headPitch = 0;
      let headYaw = 0;

      if (st.admireTimer > 0) {
        st.admireTimer -= dt;
        const ty = Math.atan2(pPos.x - st.x, pPos.z - st.z);
        st.yaw += (((ty - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8);
        st.legL.hip.rotation.x *= 0.85;
        st.legR.hip.rotation.x *= 0.85;
        st.legL.knee.rotation.x *= 0.85;
        st.legR.knee.rotation.x *= 0.85;
        st.armL.shoulder.rotation.x = -0.58 + Math.sin(t * 7 + st.phase) * 0.24;
        st.armL.elbow.rotation.x = -0.52;
        if (raining) {
          st.armR.shoulder.rotation.x = -0.24;
          st.armR.elbow.rotation.x = -1.12;
          st.umbrella.rotation.x = 1.36;
        } else {
          st.armR.shoulder.rotation.x = -0.22;
          st.armR.elbow.rotation.x = -0.35;
        }
        headPitch = THREE.MathUtils.clamp(0.32 - pPos.y * 0.14, 0.05, 0.42);
      } else {
        const [wx, wz] = st.route[st.wpIdx];
        const dx = wx - st.x, dz = wz - st.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.85) {
          st.wpIdx = (st.wpIdx + 1) % st.route.length;
        } else {
          st.x += (dx / dist) * st.speed * dt;
          st.z += (dz / dist) * st.speed * dt;
          if (this.world && this.world.physics && this.world.physics.resolve(st, 0.36, 0, 1.7)) {
            st.stuckTime += dt;
            if (st.stuckTime > 1.4) {
              st.wpIdx = (st.wpIdx + 1) % st.route.length;
              st.stuckTime = 0;
            }
          } else {
            st.stuckTime = 0;
          }
          const ty = Math.atan2(dx, dz);
          st.yaw += (((ty - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
        }
        st.phase += dt * st.speed * 4.1;
        const sw = Math.sin(st.phase);
        const co = Math.cos(st.phase);
        st.legL.hip.rotation.x = -sw * 0.44;
        st.legR.hip.rotation.x = sw * 0.44;
        st.legL.knee.rotation.x = Math.max(0, co) * 0.58 + 0.05;
        st.legR.knee.rotation.x = Math.max(0, -co) * 0.58 + 0.05;
        st.armL.shoulder.rotation.x = sw * 0.36;
        st.armL.elbow.rotation.x = -0.22 - Math.max(0, sw) * 0.35;
        if (raining) {
          st.armR.shoulder.rotation.x = -0.24;
          st.armR.elbow.rotation.x = -1.12;
          st.umbrella.rotation.x = 1.36;
        } else {
          st.armR.shoulder.rotation.x = -sw * 0.36;
          st.armR.elbow.rotation.x = -0.22 - Math.max(0, -sw) * 0.35;
        }
        walkBob = Math.abs(sw) * 0.024;
        torsoTwist = sw * 0.07;
        headYaw = Math.sin(t * 0.65 + st.phase * 0.1) * 0.08;
      }

      st.grp.position.set(st.x, walkBob, st.z);
      st.grp.rotation.y = st.yaw;
      if (this.world && this.world.physics && (!this._isMob || (d < 18 && this._ikTick === 0))) {
        applyStudentFootIK(st, this.world.physics, dt);
      }
      st.torsoGrp.rotation.y += (torsoTwist - st.torsoGrp.rotation.y) * Math.min(1, dt * 8);
      st.torsoGrp.position.y = 1.15 + Math.sin(t * 2.1 + st.phase) * 0.008;
      st.headGroup.rotation.x += (headPitch - st.headGroup.rotation.x) * Math.min(1, dt * 7);
      st.headGroup.rotation.y += (headYaw - st.headGroup.rotation.y) * Math.min(1, dt * 7);

      if (st.bubbleTimer > 0 && st.line) {
        this.speechBubbles.push({ id: st.id, x: st.x, y: 1.98, z: st.z, text: st.line });
      }
    }

    // 2) Otopark Ring Yolu hareketli kampüs trafiği
    if (this.headBeamMat) this.headBeamMat.opacity = night * 0.20;
    if (this.shuttleLedMat) this.shuttleLedMat.emissiveIntensity = 0.55 + night * 2.2;
    for (const v of this.vehicles) {
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      const pos = this.roadCurve.getPointAt(v.t, this._tmpV);
      const tan = this.roadCurve.getTangentAt(v.t, this._tmpTan);
      const fx = tan.x, fz = tan.z;
      const rx = -fz, rz = fx;

      const dx = pPos.x - pos.x, dz = pPos.z - pos.z;
      const ahead = dx * fx + dz * fz;
      const lateral = Math.abs(dx * rx + dz * rz);
      const blocked = ahead > 1.2 && ahead < 7.2 && lateral < 2.25 && pPos.y < 1.8;

      const targetSpd = blocked ? 0 : v.baseSpd;
      v.curSpd += (targetSpd - v.curSpd) * Math.min(1, dt * (blocked ? 7.5 : 2.8));
      v.t = (v.t + v.curSpd * dt) % 1;

      if (blocked && v.hornCooldown <= 0 && v.curSpd < v.baseSpd * 0.45) {
        v.hornCooldown = 4.5;
        if (this.audio && this.audio.playHorn) this.audio.playHorn();
      }

      const np = this.roadCurve.getPointAt(v.t, this._tmpV);
      const nt = this.roadCurve.getTangentAt(v.t, this._tmpTan);
      v.x = np.x; v.z = np.z;
      v.yaw = Math.atan2(nt.x, nt.z);
      v.grp.position.set(v.x, 0, v.z);
      v.grp.rotation.y = v.yaw;

      const wheelRot = v.curSpd * 115 * dt;
      for (const wg of v.wheels) wg.rotation.x += wheelRot;
      v.headMat.emissiveIntensity = 0.22 + night * 2.5;
      v.brakeMat.emissiveIntensity = blocked ? 4.4 : (0.18 + night * 1.45);

      const cdx = pPos.x - v.x, cdz = pPos.z - v.z;
      const dist = Math.hypot(cdx, cdz);
      if (dist < 1.95 && pPos.y < 1.2) {
        const push = (1.95 - dist) / Math.max(0.01, dist);
        pPos.x += cdx * push * 0.55;
        pPos.z += cdz * push * 0.55;
        if (this.world && this.world.physics) this.world.physics.resolve(pPos, 0.34, pPos.y, 0.55);
      }
    }

    this._ikTick = (this._ikTick + 1) % 2;
    // 3) Ürken & Yemlenen Gerçekçi İstanbul Kaya Güvercinleri
    if (pSpd > 2.4 || player.pounceTimer > 0) {
      this._scatterNear(pPos, player.pounceTimer > 0 ? 6.4 : 4.6, false, callbacks, player.pounceTimer > 0);
    }
    for (const fl of this.flocks) {
      if (this._isMob) {
        const fd = Math.hypot(fl.cx - pPos.x, fl.cz - pPos.z);
        const fVis = fd < 36 || fl.state === 'flight';
        for (const b of fl.birds) { b.g.visible = fVis; b.shadow.visible = fVis; }
        if (!fVis) continue;
      }
      if (fl.state === 'flight') {
        fl.timer -= dt;
        for (const b of fl.birds) {
          b.ang += dt * 1.42;
          const tx = fl.cx + Math.cos(b.ang) * b.rad;
          const tz = fl.cz + Math.sin(b.ang) * b.rad;
          const landing = fl.timer < 2.2;
          const ty = landing ? Math.max(0, (fl.timer / 2.2) * b.alt) : b.alt + Math.sin(t * 2 + b.phase) * 0.8;
          const prevY = b.y;
          b.x += (tx - b.x) * Math.min(1, dt * 3.5);
          b.y += (ty - b.y) * Math.min(1, dt * 3.5);
          b.z += (tz - b.z) * Math.min(1, dt * 3.5);
          b.yaw = -b.ang;
          const flap = Math.sin(t * 17 + b.phase) * 0.92;
          b.wlYaw.rotation.y = -0.08;
          b.wrYaw.rotation.y = 0.08;
          b.wl.rotation.set(0.08, 0, flap);
          b.wr.rotation.set(0.08, 0, -flap);
          b.tail.scale.set(landing ? 1.55 : 1.38, 1, 1.12);
          b.tail.rotation.x = landing ? 0.42 : 0.14;
          b.legL.rotation.x = 1.18;
          b.legR.rotation.x = 1.18;
          b.g.position.set(b.x, b.y, b.z);
          b.g.rotation.set(THREE.MathUtils.clamp(-(b.y - prevY) * 1.8, -0.35, 0.35), b.yaw, -0.26);
          b.shadow.position.set(b.x, 0.015, b.z);
          b.shadow.scale.setScalar(1.0 + Math.min(1.5, b.y * 0.18));
          b.shadowMat.opacity = Math.max(0, 0.44 * (1 - b.y / 3.5));
        }
        if (fl.timer <= 0) {
          fl.state = 'ground';
          for (const b of fl.birds) {
            b.y = 0;
            b.wlYaw.rotation.y = -1.32;
            b.wl.rotation.set(-1.18, 0, 0.14);
            b.wrYaw.rotation.y = 1.32;
            b.wr.rotation.set(-1.18, 0, -0.14);
            b.tail.scale.set(1, 1, 1);
            b.tail.rotation.x = 0.14;
            b.legL.rotation.x = 0;
            b.legR.rotation.x = 0;
            b.g.rotation.set(0, b.yaw, 0);
            b.shadow.scale.setScalar(1);
            b.shadowMat.opacity = 0.44;
          }
        }
      } else {
        for (const b of fl.birds) {
          b.walkTimer -= dt;
          b.peckTimer -= dt;
          const dx = b.targetX - b.x, dz = b.targetZ - b.z;
          const dist = Math.hypot(dx, dz);
          let walking = false;
          if (dist > 0.08) {
            walking = true;
            const step = Math.min(dist, dt * 0.42);
            b.x += (dx / dist) * step;
            b.z += (dz / dist) * step;
            const ty = Math.atan2(dx, dz);
            b.yaw += (((ty - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
          } else if (b.walkTimer <= 0) {
            const ra = Math.random() * Math.PI * 2;
            const rr = 0.5 + Math.random() * 1.9;
            b.targetX = fl.cx + Math.cos(ra) * rr;
            b.targetZ = fl.cz + Math.sin(ra) * rr;
            b.walkTimer = 2.4 + Math.random() * 3.8;
          }

          if (walking) {
            const wp = t * 11.5 + b.phase;
            const bob = Math.sin(wp);
            b.legL.rotation.x = bob * 0.44;
            b.legR.rotation.x = -bob * 0.44;
            b.head.position.set(0, 0.268 - Math.max(0, bob) * 0.014, 0.116 + Math.max(0, bob) * 0.036);
            b.head.rotation.x = Math.max(0, bob) * 0.12;
            b.neck.rotation.x = 0.24 + Math.max(0, bob) * 0.18;
            b.g.rotation.set(0, b.yaw, 0);
          } else if (b.peckTimer <= 0.45 && b.peckTimer > 0) {
            const pk = Math.sin((b.peckTimer / 0.45) * Math.PI);
            b.legL.rotation.x *= 0.85;
            b.legR.rotation.x *= 0.85;
            b.g.rotation.set(pk * 0.46, b.yaw, 0);
            b.head.rotation.x = pk * 0.62;
            b.head.position.set(0, 0.268 - pk * 0.06, 0.116 + pk * 0.04);
            b.neck.rotation.x = 0.24 + pk * 0.45;
          } else {
            if (b.peckTimer <= 0) b.peckTimer = 2.2 + Math.random() * 4.5;
            b.legL.rotation.x *= 0.85;
            b.legR.rotation.x *= 0.85;
            b.g.rotation.set(0, b.yaw + Math.sin(t * 0.7 + b.phase) * 0.14, 0);
            b.head.rotation.x = Math.sin(t * 1.4 + b.phase) * 0.08;
            b.head.position.set(0, 0.268, 0.116);
            b.neck.rotation.x = 0.24;
          }
          b.g.position.set(b.x, 0, b.z);
          b.shadow.position.set(b.x, 0.015, b.z);
        }
      }
    }
  }
}
