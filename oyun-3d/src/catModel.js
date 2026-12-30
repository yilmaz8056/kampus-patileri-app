// Fotogerçekçi Artiküle 3B Kedi & Kampüs Köpeği (Haydut) — 2-Eklemli Gerçekçi Bacaklar, İris Gözler, Tangent Fur Normal Map
import * as THREE from '../vendor/three/build/three.module.min.js';
import { furBodyTexture, furHeadTexture, furNormalTexture, furShellAlphaTexture, tailRingTexture, catEyeTexture, blobShadowTexture } from './textures.js';
import { enhanceFurMaterial, createFurShellMaterial, enhanceEarSSS, enhanceCorneaEyeMaterial, updateCharacterLighting } from './engine/characterMaterials.js';
import { catNoseNormalTexture } from './engine/creatureTextures.js';
import { createSkinnedCatTorso, createSkinnedCatTail, createSkinnedCatLeg, applyCatGroundIK } from './engine/characterRigIK.js';
import { isMobileDevice } from './engine/rendererBackend.js';

let _blobMat = null;
function getBlobMat() {
  if (!_blobMat) {
    _blobMat = new THREE.MeshBasicMaterial({
      map: blobShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.52
    });
  }
  return _blobMat;
}

// Paylaşılan dinamik güneş/ay rengi (geriye dönük uyumluluk sarmalayıcısı)
export function updateFurSunColor(color) {
  updateCharacterLighting(null, color);
}

// Doğal tüy kenar saçılımı + karın AO + güneş ters-ışık geçişi (characterMaterials.js)
function applyFurSheen(mat, tint = '#f5e6d6', power = 3.1, strength = 0.24) {
  return enhanceFurMaterial(mat, { tint, power, strength });
}

// Yerçekimi sarkmalı çok-katmanlı hacimsel kürk kabuğu
function makeFurShellMat(baseParams, offset, layerFrac, alphaTest, rimTint = '#f7e4c8', rimStr = 0.34, gravityDrop = 0.0042) {
  return createFurShellMaterial(baseParams, {
    offset,
    layerFrac,
    alphaMap: furShellAlphaTexture(),
    alphaTest,
    rimTint,
    rimStr,
    gravityDrop
  });
}

// Yumuşak kıvrımlı, dikişsiz & gölge çizgisiz gerçekçi kedi kulağı geometrisi
let _earOuterGeo = null;
let _earInnerGeo = null;
function getEarGeos() {
  if (_earOuterGeo) return [_earOuterGeo, _earInnerGeo];
  const g = new THREE.SphereGeometry(0.064, 18, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = THREE.MathUtils.clamp((y + 0.064) / 0.128, 0, 1); // clamp prevents NaN in Math.pow
    const taper = Math.max(0.18, 1.0 - Math.pow(t, 1.35) * 0.82);
    x *= taper * 1.06;
    y = (t - 0.5) * 0.148;
    z *= taper * 0.56;
    if (z > 0) z *= 0.65;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  _earOuterGeo = g;

  const sh = new THREE.Shape();
  sh.moveTo(-0.032, -0.046);
  sh.quadraticCurveTo(0, -0.054, 0.032, -0.046);
  sh.quadraticCurveTo(0.018, 0.014, 0, 0.050);
  sh.quadraticCurveTo(-0.018, 0.014, -0.032, -0.046);
  _earInnerGeo = new THREE.ShapeGeometry(sh, 8);
  return [_earOuterGeo, _earInnerGeo];
}

let _seedCounter = 100;

export class CatRig {
  constructor(look = {}, { isPlayer = false, seed = null } = {}) {
    this.look = look;
    this.isPlayer = isPlayer;
    this.scaleBase = look.size || 1.0;
    this.chub = look.chub || 1.0;
    this.shortLegs = !!look.shortLegs;

    const s = seed ?? (_seedCounter += 17);
    const bodyTex = furBodyTexture(look, s);
    const headTex = furHeadTexture(look, s);
    const furNorm = furNormalTexture();
    const nScale = new THREE.Vector2(0.38, 0.38);
    const sheenCol = (look.white || 0) > 0.5 ? '#f8f6f2' : '#f7e4c8';

    const furMat = applyFurSheen(new THREE.MeshStandardMaterial({
      map: bodyTex, normalMap: furNorm, normalScale: nScale, roughness: 0.90, metalness: 0.01
    }), sheenCol, 2.8, 0.30);
    const headMat = applyFurSheen(new THREE.MeshStandardMaterial({
      map: headTex, normalMap: furNorm, normalScale: nScale, roughness: 0.88, metalness: 0.01
    }), sheenCol, 3.0, 0.26);
    const baseMat = applyFurSheen(new THREE.MeshStandardMaterial({
      color: look.base || '#d48e44', normalMap: furNorm, normalScale: nScale, roughness: 0.90
    }), sheenCol, 3.0, 0.22);
    const tailRingTex = look.stripe ? tailRingTexture(look, s) : null;
    const tailBandMat = tailRingTex
      ? applyFurSheen(new THREE.MeshStandardMaterial({
          map: tailRingTex, normalMap: furNorm, normalScale: nScale, roughness: 0.90
        }), sheenCol, 3.0, 0.24)
      : baseMat;
    // Dış kulak için pürüzsüz düz kadife malzeme + güneşe duyarlı şeftali-kehribar SSS ışık geçirgenliği!
    const earOuterMat = enhanceEarSSS(new THREE.MeshStandardMaterial({
      color: look.base || '#d48e44', roughness: 0.86
    }), sheenCol);
    const whiteMat = applyFurSheen(new THREE.MeshStandardMaterial({
      color: '#f0ece4', normalMap: furNorm, normalScale: nScale, roughness: 0.90
    }), '#ffffff', 2.8, 0.24);
    const bellyMat = applyFurSheen(new THREE.MeshStandardMaterial({
      color: look.belly || '#ede7dc', normalMap: furNorm, normalScale: nScale, roughness: 0.92
    }), '#f5ece0', 2.9, 0.22);
    const earInMat = new THREE.MeshStandardMaterial({ color: '#d9989e', roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -1 });
    const noseMat = new THREE.MeshPhysicalMaterial({
      color: (look.white || 0) > 0.35 ? '#df8b93' : '#b86870',
      normalMap: catNoseNormalTexture(),
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.20, clearcoat: 0.95, clearcoatRoughness: 0.12
    });
    const pawPadMat = new THREE.MeshStandardMaterial({
      color: (look.white || 0) > 0.35 ? '#d48d94' : '#3a2d2b',
      roughness: 0.62
    });
    const irisTex = catEyeTexture(look.eye || '#8fa83b');
    const irisMat = enhanceCorneaEyeMaterial(new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color(look.eye || '#8fa83b'),
      emissiveIntensity: 0.06
    }));
    const corneaMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.18,
      roughness: 0.015,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      envMapIntensity: 2.2,
      depthWrite: false
    });
    const eyeRimMat = new THREE.MeshStandardMaterial({ color: '#171210', roughness: 0.68 });
    this.irisMat = irisMat;
    const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const tailTipMat = look.tailTip
      ? applyFurSheen(new THREE.MeshStandardMaterial({ color: look.tailTip, normalMap: furNorm, normalScale: nScale, roughness: 0.90 }), sheenCol)
      : (look.white || 0) > 0.6 ? baseMat : furMat;
    const sockMat = (look.white || 0) > 0.32 ? whiteMat : baseMat;
    this.coatMats = [furMat, headMat, baseMat, tailBandMat, earOuterMat, sockMat, bellyMat, whiteMat];

    // Oyuncu kedisi için çok-katmanlı yerçekimi sarkmalı kürk kabuğu; mobilde NPC/yavrularda kabuk kapalı!
    const isMobCat = isMobileDevice();
    const addFurShells = (mesh, baseParams, scaleMul = 1.0, npcSoft = false, isHead = false) => {
      if (!isPlayer && (isMobCat || !npcSoft)) return;
      if (!isPlayer) {
        const sh = new THREE.Mesh(
          mesh.geometry,
          makeFurShellMat(baseParams, 0.0075 * scaleMul, 0.65, 0.50, sheenCol, 0.28, (isHead ? 0.0010 : 0.0025) * scaleMul)
        );
        sh.castShadow = false;
        sh.receiveShadow = true;
        sh.userData.aoSkip = true;
        mesh.add(sh);
        return;
      }
      const gDrop = (isHead ? 0.0010 : 0.0042) * scaleMul;
      const tiers = scaleMul < 0.8
        ? (isMobCat
          ? [
              [0.0030 * scaleMul / 0.55, 0.40, 0.36, 0.24],
              [0.0066 * scaleMul / 0.55, 0.86, 0.62, 0.32]
            ]
          : [
              [0.0022 * scaleMul / 0.55, 0.28, 0.30, 0.20],
              [0.0046 * scaleMul / 0.55, 0.58, 0.48, 0.26],
              [0.0070 * scaleMul / 0.55, 0.90, 0.64, 0.32]
            ])
        : isHead
          ? (isMobCat
            ? [
                [0.0034 * scaleMul, 0.40, 0.40, 0.26],
                [0.0082 * scaleMul, 0.92, 0.72, 0.40]
              ]
            : [
                [0.0022 * scaleMul, 0.25, 0.32, 0.20],
                [0.0046 * scaleMul, 0.50, 0.48, 0.28],
                [0.0072 * scaleMul, 0.75, 0.64, 0.36],
                [0.0098 * scaleMul, 1.00, 0.78, 0.42]
              ])
          : (isMobCat
            ? [
                [0.0048 * scaleMul, 0.38, 0.38, 0.26],
                [0.0120 * scaleMul, 0.92, 0.68, 0.42]
              ]
            : [
                [0.0032 * scaleMul, 0.25, 0.30, 0.22],
                [0.0068 * scaleMul, 0.50, 0.44, 0.30],
                [0.0106 * scaleMul, 0.75, 0.58, 0.38],
                [0.0145 * scaleMul, 1.00, 0.72, 0.44]
              ]);
      for (const [off, lFrac, aTest, rStr] of tiers) {
        const sh = new THREE.Mesh(
          mesh.geometry,
          makeFurShellMat(baseParams, off, lFrac, aTest, sheenCol, rStr, gDrop)
        );
        sh.castShadow = false;
        sh.receiveShadow = true;
        sh.userData.aoSkip = true;
        mesh.add(sh);
      }
    };

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.32).rotateX(-Math.PI / 2), getBlobMat());
    this.shadowBlob.position.y = 0.02;
    this.root.add(this.shadowBlob);

    const legH = this.shortLegs ? 0.24 : 0.34;
    const bodyY = legH + 0.085;
    this.baseBodyY = bodyY;

    // Anatomik kedi gövdesi (ince bel + kaslı göğüs kafesi + kalça + zarif boyun!)
    this.torso = new THREE.Group();
    this.torso.position.set(0, bodyY, 0);
    this.bodyPivot.add(this.torso);

    // Tek parça 4-kemikli iskeletli (SkinnedMesh) organik kedi gövdesi + uyumlu kürk kabukları
    const makeShellMats = (baseParams, scaleMul = 1.0, npcSoft = false, isHead = false) => {
      if (!isPlayer && !npcSoft) return [];
      if (!isPlayer) {
        return [makeFurShellMat(baseParams, 0.0075 * scaleMul, 0.65, 0.50, sheenCol, 0.28, (isHead ? 0.0010 : 0.0025) * scaleMul)];
      }
      const gDrop = (isHead ? 0.0010 : 0.0042) * scaleMul;
      const tiers = scaleMul < 0.8
        ? [
            [0.0022 * scaleMul / 0.55, 0.28, 0.30, 0.20],
            [0.0046 * scaleMul / 0.55, 0.58, 0.48, 0.26],
            [0.0070 * scaleMul / 0.55, 0.90, 0.64, 0.32]
          ]
        : [
            [0.0032 * scaleMul, 0.25, 0.30, 0.22],
            [0.0068 * scaleMul, 0.50, 0.44, 0.30],
            [0.0106 * scaleMul, 0.75, 0.58, 0.38],
            [0.0145 * scaleMul, 1.00, 0.72, 0.44]
          ];
      return tiers.map(([off, lFrac, aTest, rStr]) => makeFurShellMat(baseParams, off, lFrac, aTest, sheenCol, rStr, gDrop));
    };

    const skinnedBody = createSkinnedCatTorso(furMat, this.chub, () => makeShellMats({ map: bodyTex }, 1.0, true));
    const bodyMesh = skinnedBody.mesh;
    this.spineBones = skinnedBody.bones;
    this.torso.add(bodyMesh);
    for (const sh of skinnedBody.shells) this.torso.add(sh);
    this.bodyMesh = bodyMesh;

    // Göğüs kemiği dünya-öncesi yerel ofseti: pelvis(0,0,-0.22) + waist(0,0,0.20) + chest(0,0,0.22) = (0, 0, +0.20)
    const chestBone = this.spineBones.chest;
    const pelvisBone = this.spineBones.pelvis;

    // Omuz ve kabarık göğüs (omurga göğüs kemiğine bağlı!)
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), (look.white || 0) > 0.2 ? whiteMat : bellyMat);
    chest.scale.set(0.92 * this.chub, 0.94, 0.92);
    chest.position.set(0, -0.01, 0.08);
    chest.castShadow = true;
    chestBone.add(chest);

    // Zarif kedi boynu (omurga göğüs kemiğine bağlı!)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.132, 0.17, 16), furMat);
    neck.position.set(0, 0.085, 0.11);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    addFurShells(neck, { map: bodyTex }, 0.55);
    chestBone.add(neck);

    // Oyuncu kedisi: gerçekçi kumaş BUHAY tasması & pirinç zil (omurga göğüs kemiğine bağlı!)
    if (isPlayer) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.116, 0.018, 12, 24),
        new THREE.MeshStandardMaterial({ color: '#d96226', roughness: 0.65 })
      );
      collar.position.set(0, 0.072, 0.105);
      collar.rotation.x = Math.PI / 2 + 0.42;
      chestBone.add(collar);
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 14, 10),
        new THREE.MeshStandardMaterial({ color: '#e6b84c', roughness: 0.18, metalness: 0.92, emissive: '#aa6f00', emissiveIntensity: 0.2 })
      );
      bell.position.set(0, -0.005, 0.215);
      chestBone.add(bell);
      // 3B parlayan altın BUHAY madalyon künyesi
      const goldCharmMat = new THREE.MeshStandardMaterial({
        color: '#f2c95a', roughness: 0.14, metalness: 0.96, emissive: '#b87e12', emissiveIntensity: 0.24
      });
      const charmDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.007, 14).rotateX(Math.PI / 2), goldCharmMat);
      charmDisc.position.set(0, -0.038, 0.222);
      chestBone.add(charmDisc);
      const charmRim = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 14), goldCharmMat);
      charmRim.position.set(0, -0.038, 0.226);
      chestBone.add(charmRim);
    }

    // Baş grubu (omurga göğüs kemiğine bağlı -> dönüşlerde ve zıplamalarda gövdeyle bütün!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.16, 0.16);
    chestBone.add(this.headGroup);

    const hw = look.roundHead ? 1.12 : 1.04;
    const headG = new THREE.SphereGeometry(0.178, 26, 20);
    headG.scale(hw, 0.91, 0.98);
    const headMesh = new THREE.Mesh(headG, headMat);
    headMesh.position.set(0, 0.055, 0.055);
    headMesh.castShadow = true; headMesh.receiveShadow = true;
    addFurShells(headMesh, { map: headTex }, 1.0, true, true);
    this.headGroup.add(headMesh);

    // Kedi burnu köprüsü ve incelen ağız/namlu yapısı
    const muzzleBridge = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), headMat);
    muzzleBridge.scale.set(0.88, 0.72, 1.32);
    muzzleBridge.position.set(0, 0.032, 0.165);
    this.headGroup.add(muzzleBridge);

    const cheekMat = (look.white || 0) > 0.25 ? whiteMat : bellyMat;
    for (const sx of [-1, 1]) {
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 10), cheekMat);
      ck.scale.set(1.06, 0.72, 0.88);
      ck.position.set(sx * 0.040, 0.0, 0.178);
      this.headGroup.add(ck);

      // Yumuşak kabarık yanak tüy katmanı (daha gerçekçi kedi yüz silueti)
      const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), headMat);
      ruff.scale.set(1.18, 0.72, 0.85);
      ruff.position.set(sx * 0.108, -0.008, 0.132);
      ruff.rotation.y = sx * -0.35;
      this.headGroup.add(ruff);
    }
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), cheekMat);
    chin.position.set(0, -0.036, 0.18);
    this.headGroup.add(chin);

    // Islak gözenekli kalp formlu kedi burnu + ince filtrum yarığı
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), noseMat);
    nose.scale.set(1.26, 0.84, 0.82);
    nose.position.set(0, 0.028, 0.242);
    this.headGroup.add(nose);
    const philtrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.0018, 0.026, 5),
      new THREE.MeshStandardMaterial({ color: '#3b2424', roughness: 0.72 })
    );
    philtrum.position.set(0, 0.008, 0.240);
    this.headGroup.add(philtrum);

    // Doğal kıvrımlı bıyıklar (TubeGeometry) + göz üstü kaş bıyıkları
    this.whiskers = [];
    const whiskMat = new THREE.MeshStandardMaterial({ color: (look.white || 0) > 0.4 ? '#f2f0ec' : '#d2cbc0', roughness: 0.45 });
    for (const sx of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const len = 0.145 + (i === 0 ? 0.025 : 0);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(sx * len * 0.52, -0.004 + i * 0.004, 0.012),
          new THREE.Vector3(sx * len, -0.024 + i * 0.010, -0.016)
        ]);
        const wg = new THREE.TubeGeometry(curve, 6, 0.0012, 4, false);
        const w = new THREE.Mesh(wg, whiskMat);
        w.position.set(sx * 0.052, 0.008 + i * 0.011, 0.214);
        w.rotation.y = sx * -0.14;
        const baseZ = sx * (i * 0.06);
        w.rotation.z = baseZ;
        this.headGroup.add(w);
        this.whiskers.push({ w, sx, i, baseZ });
      }
      // 2 adet zarif kavisli göz üstü (supraorbital) bıyık
      for (let e = 0; e < 2; e++) {
        const bc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(sx * (0.028 + e * 0.01), 0.028 + e * 0.006, 0.012),
          new THREE.Vector3(sx * (0.062 + e * 0.014), 0.036 + e * 0.008, -0.006)
        ]);
        const bw = new THREE.Mesh(new THREE.TubeGeometry(bc, 5, 0.0009, 4, false), whiskMat);
        bw.position.set(sx * (0.052 + e * 0.012), 0.122, 0.200);
        this.headGroup.add(bw);
      }
    }

    // Çift katmanlı optik kedi gözleri + ağız içi BlendShape çene + ağızda eşya taşıma çapası (mouthAnchor)
    this.mouthAnchor = new THREE.Group();
    this.mouthAnchor.position.set(0, -0.025, 0.285);
    this.headGroup.add(this.mouthAnchor);
    this.jawMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#c45b68', roughness: 0.62 })
    );
    this.jawMesh.scale.set(0.95, 0.12, 0.72);
    this.jawMesh.position.set(0, -0.012, 0.205);
    this.headGroup.add(this.jawMesh);
    this._meowAmt = 0;

    // Rütbe aksesuarları (Lv.3 Boğaziçi bandanası, Lv.4 altın taç!)
    this.rankScarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.028, 10, 20),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.72 })
    );
    this.rankScarf.position.set(0, 0.095, 0.105);
    this.rankScarf.rotation.x = Math.PI * 0.44;
    this.rankScarf.visible = false;
    chestBone.add(this.rankScarf);
    if (!look.crown) {
      const rCrown = new THREE.Group();
      const rgMat = new THREE.MeshStandardMaterial({ color: '#f2c94c', roughness: 0.18, metalness: 0.92 });
      rCrown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.036, 12), rgMat));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.044, 6), rgMat);
        pt.position.set(Math.cos(a) * 0.048, 0.036, Math.sin(a) * 0.048);
        rCrown.add(pt);
      }
      rCrown.position.set(0, 0.232, 0.045);
      rCrown.rotation.x = 0.1;
      rCrown.visible = false;
      this.headGroup.add(rCrown);
      this.rankCrown = rCrown;
    }

    const eyeScale = look.bigEyes ? 1.18 : 1.0;
    this.eyelids = [];
    for (const sx of [-1, 1]) {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(sx * 0.066, 0.079, 0.205);
      eyeHolder.rotation.y = sx * 0.25;
      this.headGroup.add(eyeHolder);

      const isClosedOne = look.oneEye && sx === -1;
      if (!isClosedOne) {
        const ballG = new THREE.SphereGeometry(0.0405 * eyeScale, 20, 16);
        ballG.rotateY(-Math.PI / 2); // texture merkezi +Z'ye baksın
        ballG.scale(1.0, 1.02, 0.78);
        const ball = new THREE.Mesh(ballG, irisMat);
        eyeHolder.add(ball);

        const rimG = new THREE.TorusGeometry(0.039 * eyeScale, 0.0048 * eyeScale, 8, 18);
        rimG.scale(1.02, 1.04, 0.65);
        const rim = new THREE.Mesh(rimG, eyeRimMat);
        rim.position.z = 0.018 * eyeScale;
        eyeHolder.add(rim);

        const corneaG = new THREE.SphereGeometry(0.0432 * eyeScale, 18, 14);
        corneaG.scale(1.0, 1.02, 0.80);
        const cornea = new THREE.Mesh(corneaG, corneaMat);
        cornea.userData.aoSkip = true;
        eyeHolder.add(cornea);

        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0045 * eyeScale, 8, 8), glintMat);
        glint.position.set(0.010 * eyeScale, 0.011 * eyeScale, 0.0345 * eyeScale);
        eyeHolder.add(glint);
      }

      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0442 * eyeScale, 12, 10), baseMat);
      lid.scale.set(1.06, isClosedOne ? 1.06 : 0.08, 0.82);
      lid.position.set(0, isClosedOne ? 0 : 0.035 * eyeScale, 0.003);
      eyeHolder.add(lid);
      this.eyelids.push({ lid, sx, forcedClosed: isClosedOne, squint: !!look.squint && sx === -1, eyeScale });
    }

    // Yumuşak kıvrımlı kulaklar
    this.ears = [];
    const [earG, earInG] = getEarGeos();
    for (const sx of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(sx * 0.106, 0.19, 0.025);
      eg.rotation.set(0.14, sx * 0.22, sx * -0.26);
      const outer = new THREE.Mesh(earG, earOuterMat);
      outer.position.y = 0.056; outer.castShadow = true; outer.receiveShadow = false; eg.add(outer);
      const inner = new THREE.Mesh(earInG, earInMat);
      inner.position.set(0, 0.048, 0.024);
      inner.rotation.x = -0.22;
      eg.add(inner);
      // Yumuşak krem iç kulak tüyü tutamı
      const earFluff = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.036, 5), cheekMat);
      earFluff.position.set(0, 0.025, 0.026);
      earFluff.rotation.x = -0.18;
      eg.add(earFluff);
      // Zarif kulak ucu tüyü (ear-tip tuft)
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.034, 6), earOuterMat);
      tuft.position.set(sx * 0.002, 0.125, -0.002);
      tuft.rotation.z = sx * -0.14;
      tuft.rotation.x = 0.12;
      eg.add(tuft);
      this.headGroup.add(eg);
      this.ears.push(eg);
    }

    if (look.crown) {
      const crown = new THREE.Group();
      const goldMat = new THREE.MeshStandardMaterial({ color: '#e5bc4f', roughness: 0.18, metalness: 0.92 });
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.04, 14), goldMat);
      crown.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.05, 6), goldMat);
        pt.position.set(Math.cos(a) * 0.052, 0.04, Math.sin(a) * 0.052);
        crown.add(pt);
      }
      crown.position.set(0, 0.232, 0.045);
      crown.rotation.x = 0.1;
      this.headGroup.add(crown);
    }

    // 4 ADET TEK PARÇA 2-KEMİKLİ İSKELETLİ (SkinnedMesh) KEDİ BACAĞI (sıfır eklem dikişi + uyumlu kürk kabukları!)
    this.legs = [];
    const lLen = legH * 0.50;
    const toePadG = new THREE.SphereGeometry(0.015, 7, 6);
    toePadG.scale(0.9, 0.65, 1.35);
    const hipY = 1.04 * legH + 0.006;
    const pawMat = (look.white || 0) > 0.32 ? whiteMat : bellyMat;
    const pawG = new THREE.SphereGeometry(0.045, 12, 10);
    pawG.scale(0.92, 0.58, 1.28);

    const tailBaseParams = tailRingTex ? { map: tailRingTex } : { color: look.base || '#d48e44' };
    const socketY = hipY - bodyY;
    const legPos = [
      { x: -0.105 * this.chub, z: 0.23, front: true },
      { x: 0.105 * this.chub, z: 0.23, front: true },
      { x: -0.112 * this.chub, z: -0.23, front: false },
      { x: 0.112 * this.chub, z: -0.23, front: false }
    ];
    for (const lp of legPos) {
      const skLeg = createSkinnedCatLeg(tailBandMat, {
        front: lp.front,
        side: Math.sign(lp.x),
        legH,
        createShellsFn: () => makeShellMats(tailBaseParams, 0.50, false)
      });
      const holder = new THREE.Group();
      if (lp.front) {
        holder.position.set(lp.x, socketY, lp.z - 0.20);
        chestBone.add(holder);
      } else {
        holder.position.set(lp.x, socketY, lp.z + 0.22);
        pelvisBone.add(holder);
      }
      holder.add(skLeg.mesh);
      for (const sh of skLeg.shells) holder.add(sh);

      const paw = new THREE.Mesh(pawG, pawMat);
      paw.position.set(0, -lLen + 0.02, 0.032);
      paw.castShadow = true;
      skLeg.knee.add(paw);
      const padBase = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), pawPadMat);
      padBase.scale.set(1.0, 0.28, 0.85);
      padBase.position.set(0, -lLen + 0.002, 0.030);
      skLeg.knee.add(padBase);

      for (const tx of [-0.021, 0, 0.021]) {
        const toe = new THREE.Mesh(toePadG, pawMat);
        toe.position.set(tx, -lLen + 0.011, 0.071 + (tx === 0 ? 0.008 : 0));
        toe.castShadow = false;
        skLeg.knee.add(toe);
      }

      this.legs.push({ hip: skLeg.hip, knee: skLeg.knee, holder, front: lp.front, side: Math.sign(lp.x), baseY: 0, homeY: hipY, localX: lp.x, localZ: lp.z });
    }

    // Kuyruk kökü yumuşak geçiş kapağı (pelvis kemiğine bağlı -> sıfır ayrılma!)
    const tailRoot = new THREE.Mesh(new THREE.SphereGeometry(0.050, 12, 10), furMat);
    tailRoot.position.set(0, 0.048, -0.13);
    tailRoot.scale.set(1.0, 0.92, 1.15);
    pelvisBone.add(tailRoot);

    // 6 Kemikli Kesintisiz Konik Kuyruk (tailHolder üzerinden pelvis kemiğine kilitli!)
    const skinnedTail = createSkinnedCatTail(tailBandMat, () => makeShellMats(tailBaseParams, 0.72, false));
    this.tailHolder = new THREE.Group();
    this.tailHolder.position.set(0, 0.05, -0.14);
    this.tailHolder.add(skinnedTail.mesh);
    for (const sh of skinnedTail.shells) this.tailHolder.add(sh);
    pelvisBone.add(this.tailHolder);
    this.tailSegs = skinnedTail.bones;
    this.bentTail = !!look.bentTail;
    this._tailLiftSmooth = 0.48;

    this.root.scale.setScalar(this.scaleBase);
    if (!isPlayer && isMobCat) {
      this.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }

    this.phase = Math.random() * 10;
    this.blinkTimer = 1.5 + Math.random() * 3;
    this.blinkProg = 0;
    this.earTimer = 1 + Math.random() * 4;
    this.earWhich = 0;
    this.earTwitch = 0;
    this.squashY = 1;
    this.squashVel = 0;
    this.flipAngle = 0;
    this.headYaw = 0;
    this.headPitch = 0;
    this.tailSwaySpring = 0;
    this.tailSwayVel = 0;
  }

  setEnvLook(wetness = 0, night = 0) {
    if (this.irisMat) {
      this.irisMat.emissiveIntensity = 0.06 + night * 0.36;
    }
    if (this.coatMats) {
      const r = 0.90 - wetness * 0.28;
      for (const m of this.coatMats) m.roughness = r;
    }
  }

  triggerSquash(amount = 0.26) {
    this.squashY = 1 - amount;
    this.squashVel = amount * 6;
  }

  triggerFlip() {
    this.flipAngle = Math.PI * 2;
  }

  triggerMeowMorph() {
    this._meowAmt = 1.0;
  }

  setRankCosmetics(rankLevel = 1) {
    if (this.rankScarf) this.rankScarf.visible = rankLevel >= 3;
    if (this.rankCrown) this.rankCrown.visible = rankLevel >= 4;
  }

  update(dt, {
    mode = 'idle',
    speed = 0,
    vy = 0,
    turnRate = 0,
    lookTarget = null,
    purr = 0,
    groundDist = 0,
    crouchCharge = 0,
    slopePitch = 0,
    worldPos = null,
    yaw = 0,
    physics = null,
    grounded = true,
    onBalanceBeam = false,
    wallRunSide = 0
  } = {}) {
    if (this._meowAmt > 0) this._meowAmt = Math.max(0, this._meowAmt - dt * 2.8);
    if (this.jawMesh) {
      this.jawMesh.scale.y = 0.12 + this._meowAmt * 0.52;
      this.jawMesh.position.y = -0.012 - this._meowAmt * 0.016;
    }
    const gaitFreq = mode === 'wallrun' ? 15.0 : (mode === 'walk' || mode === 'run') ? (7.5 + Math.min(9.5, speed * 0.82)) : mode === 'climb' ? 13.0 : 2.6;
    this.phase += dt * gaitFreq;

    const k = 120, damp = 14;
    this.squashVel += ((1 - this.squashY) * k - this.squashVel * damp) * dt;
    this.squashY += this.squashVel * dt;
    const invXZ = 1 / Math.sqrt(Math.max(0.55, this.squashY));
    this.bodyPivot.scale.set(invXZ, this.squashY, invXZ);

    if (this.flipAngle > 0.001) this.flipAngle = Math.max(0, this.flipAngle - dt * 15);

    const sF = Math.max(0.28, 1 - groundDist * 0.22);
    this.shadowBlob.scale.setScalar(sF);
    this.shadowBlob.position.y = Math.max(-groundDist + 0.025, -4);

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) { this.blinkProg = 1; this.blinkTimer = 2.4 + Math.random() * 3.8; }
    if (this.blinkProg > 0) this.blinkProg = Math.max(0, this.blinkProg - dt * 6.5);
    const blinkAmt = Math.sin(this.blinkProg * Math.PI);

    const eyesClosed = mode === 'sleep' || mode === 'happy' || purr > 0.4;
    for (const e of this.eyelids) {
      if (e.forcedClosed) continue;
      const close = eyesClosed ? 0.98 : Math.max(blinkAmt, e.squint ? 0.42 : 0);
      e.lid.scale.y = 0.08 + close * 0.98;
      e.lid.position.y = (1 - close) * 0.035 * e.eyeScale;
    }

    this.earTimer -= dt;
    if (this.earTimer <= 0) { this.earWhich = Math.random() < 0.5 ? 0 : 1; this.earTwitch = 1; this.earTimer = 2 + Math.random() * 4.5; }
    if (this.earTwitch > 0) this.earTwitch = Math.max(0, this.earTwitch - dt * 7);
    this.ears.forEach((ear, idx) => {
      const sx = idx === 0 ? -1 : 1;
      const tw = (idx === this.earWhich ? Math.sin(this.earTwitch * Math.PI) * 0.32 : 0);
      const back = (mode === 'run' || mode === 'slide' || mode === 'wallrun') ? -0.22 : mode === 'sleep' ? -0.15 : 0;
      ear.rotation.z = sx * (-0.26 - tw);
      ear.rotation.x = 0.14 + back;
    });

    let bodyY = this.baseBodyY;
    let bodyPitch = 0;
    let bodyRoll = -turnRate * 0.18;
    let headPitch = 0;
    let headYaw = 0;
    let tailLift = 0.42;
    let tailSway = 0.22;

    if (mode === 'idle') {
      const br = Math.sin(this.phase * 0.9);
      bodyY += br * 0.01;
      headPitch = br * 0.035;
      tailLift = 0.48;
      for (const l of this.legs) {
        // Arka bacaklarda gerçekçi doğal kedi duruş bükülmesi!
        const restHip = l.front ? 0.08 : -0.24;
        const restKnee = l.front ? -0.10 : 0.30;
        l.hip.rotation.x += (restHip - l.hip.rotation.x) * Math.min(1, dt * 10);
        l.knee.rotation.x += (restKnee - l.knee.rotation.x) * Math.min(1, dt * 10);
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'walk' || mode === 'run') {
      const isRun = mode === 'run';
      const amp = isRun ? 0.56 : 0.38;
      const bounce = Math.abs(Math.sin(this.phase)) * (isRun ? 0.08 : 0.028);
      bodyY += bounce;
      bodyPitch = Math.sin(this.phase) * (isRun ? 0.12 : 0.035);
      tailLift = isRun ? 0.34 : 0.72;
      tailSway = isRun ? 0.18 : 0.30;
      for (const l of this.legs) {
        const ph = isRun
          ? (l.front ? this.phase : this.phase + 2.6) + (l.side > 0 ? 0.35 : 0)
          : this.phase + (l.front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0);
        const s = Math.sin(ph), c = Math.cos(ph);
        const hipAng = (l.front ? 0.04 : -0.14) + s * amp;
        l.hip.rotation.x = hipAng;
        // Diz/bilek bükülmesi adımın havadayken katlanması (arka bacak aşırı yatay açılmasın!)
        const rawKnee = l.front
          ? Math.max(0, c) * (isRun ? 0.58 : 0.40) - 0.08
          : 0.22 + Math.max(0, -c) * (isRun ? 0.42 : 0.28);
        l.knee.rotation.x = l.front ? rawKnee : Math.min(rawKnee, Math.max(0.18, 0.92 - hipAng));
        l.hip.position.y = l.baseY + Math.max(0, c) * 0.022;
      }
    } else if (mode === 'jump' || mode === 'fall') {
      bodyPitch = THREE.MathUtils.clamp(-vy * 0.062, -0.4, 0.4);
      tailLift = -0.15; tailSway = 0.12;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? (vy > 0 ? -0.62 : 0.42) : (vy > 0 ? 0.68 : -0.32);
        l.knee.rotation.x = l.front ? (vy > 0 ? 0.45 : -0.15) : (vy > 0 ? -0.25 : 0.45);
      }
    } else if (mode === 'sit') {
      bodyY = this.baseBodyY - 0.05;
      bodyPitch = -0.36; headPitch = 0.32; tailLift = -0.18; tailSway = 0.22;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? 0.44 : -0.82;
        l.knee.rotation.x = l.front ? -0.08 : 1.25;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'sleep') {
      const br = Math.sin(this.phase * 0.55);
      bodyY = 0.19 + br * 0.01;
      bodyPitch = 0.06; headPitch = 0.34; headYaw = 0.46; tailLift = -0.28; tailSway = 0.04;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -1.15 : 0.95;
        l.knee.rotation.x = l.front ? 1.25 : -1.05;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'eat') {
      bodyY = this.baseBodyY - 0.04;
      bodyPitch = 0.2; headPitch = 0.45 + Math.sin(this.phase * 3.2) * 0.15; tailLift = 0.8; tailSway = 0.4;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -0.14 : -0.44;
        l.knee.rotation.x = l.front ? -0.06 : 0.32;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'crouch') {
      // Avcı / sinsi çömelme duruşu: gövde yere yakın, şarj dolarken heyecanlı popo/kalça titremesi!
      const step = speed > 0.25 ? Math.sin(this.phase * 0.95) : 0;
      bodyY = this.baseBodyY - 0.12 - crouchCharge * 0.025 + Math.abs(step) * 0.015;
      bodyPitch = 0.08 + step * 0.025 + crouchCharge * 0.05;
      if (crouchCharge > 0.12) {
        bodyRoll += Math.sin(this.phase * 5.2) * 0.10 * crouchCharge;
      }
      headPitch = -0.05 - crouchCharge * 0.08;
      tailLift = -0.22 + crouchCharge * 0.14;
      tailSway = 0.12 + crouchCharge * 0.36;
      for (const l of this.legs) {
        const ph = speed > 0.25 ? this.phase * 0.95 + (l.front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0) : 0;
        const sw = speed > 0.25 ? Math.sin(ph) * 0.32 : 0;
        l.hip.rotation.x = (l.front ? -0.52 : -0.72) + sw;
        l.knee.rotation.x = l.front ? 0.72 : 1.02;
        l.hip.position.y = l.baseY + 0.015;
      }
    } else if (mode === 'pounce') {
      // İleri doğru atılma (uzanmış pençeler ve aerodinamik sırt!)
      bodyY = this.baseBodyY + 0.04;
      bodyPitch = -0.18;
      headPitch = 0.18;
      tailLift = 0.08;
      tailSway = 0.08;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -1.05 : 1.05;
        l.knee.rotation.x = l.front ? 0.12 : -0.15;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'groom') {
      // Otururken ön patisini yalama / temizlenme
      bodyY = this.baseBodyY - 0.05;
      bodyPitch = -0.34;
      headPitch = 0.68 + Math.sin(this.phase * 3.8) * 0.16;
      headYaw = 0.32;
      tailLift = -0.18;
      tailSway = 0.18;
      for (const l of this.legs) {
        if (l.front && l.side > 0) {
          l.hip.rotation.x = -0.52;
          l.knee.rotation.x = 0.62;
          l.hip.position.y = l.baseY + 0.015;
        } else {
          l.hip.rotation.x = l.front ? 0.44 : -0.82;
          l.knee.rotation.x = l.front ? -0.08 : 1.25;
          l.hip.position.y = l.baseY;
        }
      }
    } else if (mode === 'stretch') {
      // Gerçekçi kedi gerinmesi (ön göğüs alçakta, kalça havada!)
      bodyY = this.baseBodyY - 0.04;
      bodyPitch = 0.34;
      headPitch = -0.22;
      tailLift = 0.92;
      tailSway = 0.14;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -1.18 : -0.16;
        l.knee.rotation.x = l.front ? 0.15 : 0.16;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'scratch') {
      // Tırmalama direği animasyonu: ön gövde kalkık, ön patiler seri yukarı-aşağı tırmalar!
      bodyY = this.baseBodyY + 0.06;
      bodyPitch = -0.58;
      headPitch = 0.26;
      tailLift = 0.52;
      tailSway = 0.42;
      for (const l of this.legs) {
        if (l.front) {
          const scr = Math.sin(this.phase * 4.5 + (l.side > 0 ? Math.PI : 0));
          l.hip.rotation.x = -0.65 + scr * 0.38;
          l.knee.rotation.x = 0.45 + Math.max(0, scr) * 0.4;
          l.hip.position.y = l.baseY + 0.02;
        } else {
          l.hip.rotation.x = 0.42;
          l.knee.rotation.x = 0.25;
          l.hip.position.y = l.baseY;
        }
      }
    } else if (mode === 'roll') {
      // Parkur iniş taklası: yumuşak toplanmış ön yuvarlanma!
      bodyY = this.baseBodyY - 0.04;
      bodyPitch = this.phase * 1.45;
      headPitch = 0.45;
      tailLift = -0.3;
      tailSway = 0.08;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -0.95 : 0.95;
        l.knee.rotation.x = l.front ? 1.1 : -1.05;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'wave') {
      // Otur & sağ ön patiyle sevimli selam ver! (derin arka oturuş)
      bodyY = this.baseBodyY - 0.06;
      bodyPitch = -0.38;
      headPitch = -0.06;
      headYaw = 0.14;
      tailLift = -0.18;
      tailSway = 0.34;
      for (const l of this.legs) {
        if (l.front && l.side > 0) {
          l.hip.rotation.x = -0.88;
          l.knee.rotation.x = 0.28 + Math.sin(this.phase * 4.2) * 0.44;
          l.hip.position.y = l.baseY + 0.015;
        } else {
          l.hip.rotation.x = l.front ? 0.44 : -0.82;
          l.knee.rotation.x = l.front ? -0.08 : 1.25;
          l.hip.position.y = l.baseY;
        }
      }
    } else if (mode === 'boxHide') {
      // Karton kutu gizliliği: alçak vücut, merakla dışarı bakan baş ve oynayan kulaklar!
      bodyY = 0.22;
      bodyPitch = -0.14;
      headPitch = -0.18 + Math.sin(this.phase * 1.4) * 0.06;
      headYaw = Math.sin(this.phase * 0.9) * 0.34;
      tailLift = -0.32;
      tailSway = 0.14;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -0.95 : 0.85;
        l.knee.rotation.x = l.front ? 1.1 : -1.0;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'climb') {
      bodyY = this.baseBodyY;
      bodyPitch = -1.28;
      headPitch = 0.45;
      tailLift = -0.35;
      for (const l of this.legs) {
        const sc = Math.sin(this.phase + (l.side > 0 ? Math.PI : 0) + (l.front ? 0 : 1.4));
        l.hip.rotation.x = -0.85 + sc * 0.42;
        l.knee.rotation.x = 0.55 + Math.max(0, sc) * 0.35;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'slide') {
      // Aerodinamik düşük sprint kayışı (ön patiler ileri uzanmış, kulaklar geride, kuyruk alçak!)
      bodyY = this.baseBodyY - 0.14;
      bodyPitch = 0.18;
      headPitch = -0.18;
      tailLift = -0.22;
      tailSway = 0.14;
      for (const l of this.legs) {
        l.hip.rotation.x = l.front ? -1.08 : 0.78;
        l.knee.rotation.x = l.front ? 0.22 : -0.18;
        l.hip.position.y = l.baseY + 0.01;
      }
    } else if (mode === 'wallrun') {
      // Yatay duvar koşusu: duvara yaslanmış hızlı dörtnala adımlar
      bodyY += Math.abs(Math.sin(this.phase)) * 0.05;
      bodyPitch = -0.06;
      bodyRoll += wallRunSide * 0.42;
      tailLift = 0.12;
      tailSway = 0.35;
      for (const l of this.legs) {
        const ph = (l.front ? this.phase : this.phase + 2.5) + (l.side > 0 ? 0.35 : 0);
        l.hip.rotation.x = Math.sin(ph) * 0.52;
        l.knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.5;
        l.hip.position.y = l.baseY;
      }
    } else if (mode === 'happy') {
      bodyY += Math.abs(Math.sin(this.phase * 2.5)) * 0.13;
      headPitch = -0.16 + Math.sin(this.phase * 3) * 0.09; tailLift = 1.0; tailSway = 0.5;
      for (const l of this.legs) { l.hip.rotation.x = Math.sin(this.phase * 2.5) * 0.28; l.knee.rotation.x = 0.2; }
    }

    const purrVib = purr > 0 ? Math.sin(this.phase * 14) * 0.013 * purr : 0;
    const breathOff = Math.sin(this.phase * 0.9);
    if (this.spineBones) {
      const spineBend = THREE.MathUtils.clamp(-turnRate * 0.14, -0.24, 0.24);
      const spineArch = mode === 'run' ? Math.sin(this.phase) * 0.08 : mode === 'stretch' ? -0.14 : mode === 'crouch' ? -0.05 : 0;
      this.spineBones.waist.rotation.y += (spineBend - this.spineBones.waist.rotation.y) * Math.min(1, dt * 10);
      this.spineBones.waist.rotation.x += (spineArch - this.spineBones.waist.rotation.x) * Math.min(1, dt * 10);
      this.spineBones.chest.rotation.y += (spineBend * 0.65 - this.spineBones.chest.rotation.y) * Math.min(1, dt * 10);
      // Bağlı bacak ve başı esnetmeden yumuşak göğüs nefes hareketi
      this.spineBones.chest.position.y = breathOff * 0.0045;
      this.spineBones.chest.rotation.x = breathOff * 0.014;
    } else if (this.bodyMesh) {
      const breath = 1 + breathOff * 0.016;
      this.bodyMesh.scale.set(breath, breath, 1);
    }
    this.torso.position.y = bodyY;
    const rightingRoll = !grounded && mode === 'fall' ? Math.sin(this.phase * 1.6) * 0.08 : 0;
    this.torso.rotation.x = bodyPitch + slopePitch + this.flipAngle;
    this.torso.rotation.z = bodyRoll + purrVib + rightingRoll + (onBalanceBeam ? Math.sin(this.phase * 1.1) * 0.045 : 0);

    if (this.legs) {
      for (const l of this.legs) {
        if (l.holder && mode === 'climb') {
          l.hip.position.y = 0;
        }
      }
    }
    // Analitik 2-kemikli pati zemin IK uyumu (bordür, basamak & eğim)
    if (physics && worldPos) {
      applyCatGroundIK(this, worldPos, yaw, physics, dt, mode, grounded);
    }

    if (lookTarget) {
      headYaw += THREE.MathUtils.clamp(lookTarget.yaw, -0.75, 0.75);
      headPitch += THREE.MathUtils.clamp(lookTarget.pitch, -0.4, 0.45);
    }
    this.headYaw += (headYaw - this.headYaw) * Math.min(1, dt * 10);
    this.headPitch += (headPitch - this.headPitch) * Math.min(1, dt * 10);
    this.headGroup.rotation.set(this.headPitch, this.headYaw, purr > 0 ? Math.sin(this.phase * 3) * 0.1 : 0);

    // Canlı bıyık mikro titreşimi (mırlarken veya sakin dururken)
    if (this.whiskers && (purr > 0 || mode === 'idle' || mode === 'sit')) {
      const amp = purr > 0 ? 0.048 : 0.018;
      for (const wh of this.whiskers) {
        wh.w.rotation.z = wh.baseZ + Math.sin(this.phase * 5.2 + wh.i * 1.4 + wh.sx) * amp;
      }
    }

    // Yaylı denge kuyruğu fiziği (yumuşak kök geçişli S-eğrisi & dönüş dengesi!)
    this._tailLiftSmooth = this._tailLiftSmooth === undefined ? tailLift : (this._tailLiftSmooth + (tailLift - this._tailLiftSmooth) * Math.min(1, dt * 8));
    const targetTailBend = THREE.MathUtils.clamp(-turnRate * 0.22, -0.48, 0.48);
    this.tailSwayVel += ((targetTailBend - this.tailSwaySpring) * 42 - this.tailSwayVel * 7.5) * dt;
    this.tailSwaySpring += this.tailSwayVel * dt;

    const aeroTrail = mode === 'run' || mode === 'pounce' || mode === 'slide';
    for (let i = 0; i < this.tailSegs.length; i++) {
      const seg = this.tailSegs[i];
      if (mode === 'sleep') {
        seg.rotation.x = i === 0 ? -0.15 : 0.05; seg.rotation.y = 0.45;
      } else if (aeroTrail) {
        const segCurve = i === 0 ? this._tailLiftSmooth * 0.42 : (i <= 2 ? 0.04 : -0.05);
        seg.rotation.x = segCurve + Math.sin(this.phase * 0.9 - i * 0.55) * 0.06;
        seg.rotation.y = this.tailSwaySpring * (0.45 + i * 0.12) + Math.sin(this.phase * 1.15 - i * 0.62) * tailSway;
        if (this.bentTail && i === 3) { seg.rotation.y += 0.68; seg.rotation.x -= 0.35; }
      } else {
        const segCurve = i === 0 ? this._tailLiftSmooth : (i <= 2 ? 0.14 : i <= 4 ? -0.09 : 0.22);
        seg.rotation.x = segCurve + Math.sin(this.phase * 0.8 - i * 0.55) * 0.08;
        seg.rotation.y = this.tailSwaySpring * (0.45 + i * 0.12) + Math.sin(this.phase * 1.1 - i * 0.65) * tailSway;
        if (this.bentTail && i === 3) { seg.rotation.y += 0.68; seg.rotation.x -= 0.35; }
      }
    }
  }
}

// ---------- Haydut (Fotogerçekçi PBR Kampüs Köpeği) ----------
export class DogRig {
  constructor() {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.95).rotateX(-Math.PI / 2), getBlobMat());
    this.shadowBlob.position.y = 0.02;
    this.root.add(this.shadowBlob);

    const furNorm = furNormalTexture();
    const nS = new THREE.Vector2(0.7, 0.7);
    const coatMat = applyFurSheen(new THREE.MeshStandardMaterial({ color: '#261e1a', normalMap: furNorm, normalScale: nS, roughness: 0.92 }), '#c89b72', 3.0, 0.24);
    const ruffMat = applyFurSheen(new THREE.MeshStandardMaterial({ color: '#78421f', normalMap: furNorm, normalScale: nS, roughness: 0.92 }), '#e8b98a', 2.8, 0.28);
    const tanMat = applyFurSheen(new THREE.MeshStandardMaterial({ color: '#cbb08a', normalMap: furNorm, normalScale: nS, roughness: 0.90 }), '#f0e2cc', 2.9, 0.22);
    const whiteMat = applyFurSheen(new THREE.MeshStandardMaterial({ color: '#e3ddd0', normalMap: furNorm, normalScale: nS, roughness: 0.90 }), '#ffffff', 2.8, 0.22);
    const noseMat = new THREE.MeshPhysicalMaterial({
      color: '#111114',
      normalMap: catNoseNormalTexture(),
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.08
    });
    const eyeMat = new THREE.MeshPhysicalMaterial({
      map: catEyeTexture('#b87822'), roughness: 0.14, clearcoat: 0.25,
      emissive: new THREE.Color('#b87822'), emissiveIntensity: 0.04
    });
    const dogCorneaMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff', transparent: true, opacity: 0.16,
      roughness: 0.015, clearcoat: 1.0, clearcoatRoughness: 0.01, envMapIntensity: 2.0, depthWrite: false
    });
    this.eyeMat = eyeMat;
    this.coatMats = [coatMat, ruffMat, tanMat, whiteMat];
    const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.68, 0);
    this.bodyPivot.add(this.torso);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 16), coatMat);
    body.scale.set(0.92, 0.9, 1.88);
    body.castShadow = true;
    const bodySh = new THREE.Mesh(body.geometry, makeFurShellMat({ color: '#261e1a' }, 0.016, 0.7, 0.46, '#c89b72', 0.28, 0.006));
    bodySh.userData.aoSkip = true;
    body.add(bodySh);
    this.torso.add(body);

    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.365, 20, 14), applyFurSheen(new THREE.MeshStandardMaterial({ color: '#8c4e26', normalMap: furNorm, normalScale: nS, roughness: 0.90 }), '#e8b98a', 2.8, 0.28));
    ruff.scale.set(1.08, 1.02, 0.88);
    ruff.position.set(0, 0.06, 0.42);
    ruff.castShadow = true;
    const ruffSh = new THREE.Mesh(ruff.geometry, makeFurShellMat({ color: '#8c4e26' }, 0.018, 0.75, 0.45, '#e8b98a', 0.32, 0.006));
    ruffSh.userData.aoSkip = true;
    ruff.add(ruffSh);
    this.torso.add(ruff);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.22, 0.62);
    this.torso.add(this.head);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), coatMat);
    cranium.scale.set(1.0, 0.94, 1.06);
    cranium.castShadow = true;
    const cranSh = new THREE.Mesh(cranium.geometry, makeFurShellMat({ color: '#261e1a' }, 0.012, 0.68, 0.48, '#c89b72', 0.26, 0.004));
    cranSh.userData.aoSkip = true;
    cranium.add(cranSh);
    this.head.add(cranium);

    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.20, 8, 12).rotateX(Math.PI / 2), tanMat);
    snout.scale.set(1.05, 0.85, 1.0);
    snout.position.set(0, -0.045, 0.26);
    snout.castShadow = true;
    this.head.add(snout);

    const snoutTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 6, 10).rotateX(Math.PI / 2), coatMat);
    snoutTop.position.set(0, 0.035, 0.23);
    this.head.add(snoutTop);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), noseMat);
    nose.scale.set(1.22, 0.9, 0.82);
    nose.position.set(0, -0.015, 0.425);
    this.head.add(nose);

    for (const sx of [-1, 1]) {
      const eg = new THREE.SphereGeometry(0.042, 14, 10); eg.rotateY(-Math.PI / 2);
      const eye = new THREE.Mesh(eg, eyeMat);
      eye.position.set(sx * 0.108, 0.06, 0.22);
      this.head.add(eye);
      const dogCornea = new THREE.Mesh(new THREE.SphereGeometry(0.0445, 14, 10), dogCorneaMat);
      dogCornea.position.copy(eye.position);
      dogCornea.userData.aoSkip = true;
      this.head.add(dogCornea);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 6), glintMat);
      gl.position.set(sx * 0.108 + 0.011, 0.071, 0.258);
      this.head.add(gl);
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), tanMat);
      brow.scale.set(1.2, 0.7, 0.6);
      brow.position.set(sx * 0.105, 0.14, 0.21);
      this.head.add(brow);
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 6, 8), coatMat);
      ear.scale.set(0.75, 1.0, 1.1);
      ear.position.set(sx * 0.245, 0.06, -0.02);
      ear.rotation.z = sx * -0.28;
      ear.castShadow = true;
      this.head.add(ear);
    }

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.034, 10, 22), new THREE.MeshStandardMaterial({ color: '#a82c22', roughness: 0.65 }));
    collar.position.set(0, 0.1, 0.50);
    collar.rotation.x = Math.PI / 2 - 0.35;
    this.torso.add(collar);

    this.legs = [];
    const capG = new THREE.SphereGeometry(0.145, 10, 8);
    capG.scale(0.86, 1.15, 1.05);
    const legG = new THREE.CylinderGeometry(0.088, 0.062, 0.44, 10);
    const pawG = new THREE.SphereGeometry(0.094, 12, 10);
    pawG.scale(1, 0.6, 1.25);
    const toeG = new THREE.SphereGeometry(0.028, 7, 6);
    toeG.scale(0.9, 0.65, 1.3);
    const pos = [
      { x: -0.20, z: 0.40, front: true }, { x: 0.20, z: 0.40, front: true },
      { x: -0.22, z: -0.40, front: false }, { x: 0.22, z: -0.40, front: false }
    ];
    for (const p of pos) {
      const hip = new THREE.Group();
      // Bacakları doğrudan gövdeye (torso) bağla: 0.58 - 0.68 = -0.10 yerel Y
      hip.position.set(p.x, -0.10, p.z);
      this.torso.add(hip);
      const cap = new THREE.Mesh(capG, coatMat);
      cap.position.set(0, -0.04, p.front ? 0.02 : -0.02);
      cap.castShadow = true; hip.add(cap);
      const leg = new THREE.Mesh(legG, p.front ? whiteMat : coatMat);
      leg.position.y = -0.26; leg.castShadow = true; hip.add(leg);
      const paw = new THREE.Mesh(pawG, whiteMat);
      paw.position.set(0, -0.52, 0.04); paw.castShadow = true; hip.add(paw);
      for (const tx of [-0.042, 0, 0.042]) {
        const toe = new THREE.Mesh(toeG, whiteMat);
        toe.position.set(tx, -0.535, 0.125 + (tx === 0 ? 0.015 : 0));
        hip.add(toe);
      }
      this.legs.push({ hip, front: p.front, side: Math.sign(p.x) });
    }

    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.14, -0.60);
    const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.30, 8, 10).rotateX(Math.PI / 2), ruffMat);
    tm.position.set(0, 0.10, -0.16);
    tm.rotation.x = 0.55;
    tm.castShadow = true;
    this.tail.add(tm);
    this.tailTip = new THREE.Group();
    this.tailTip.position.set(0, 0.22, -0.32);
    const tt = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 7, 9).rotateX(Math.PI / 2), tanMat);
    tt.position.set(0, 0.06, -0.11);
    tt.rotation.x = 0.35;
    tt.castShadow = true;
    this.tailTip.add(tt);
    this.tail.add(this.tailTip);
    this.torso.add(this.tail);

    this.phase = 0;
  }

  setEnvLook(wetness = 0, night = 0) {
    if (this.eyeMat) this.eyeMat.emissiveIntensity = 0.04 + night * 0.28;
    if (this.coatMats) {
      const r = 0.91 - wetness * 0.26;
      for (const m of this.coatMats) m.roughness = r;
    }
  }

  update(dt, mode = 'patrol') {
    const spd = mode === 'chase' ? 14 : mode === 'patrol' ? 7.5 : 4;
    this.phase += dt * spd;
    if (mode === 'chase' || mode === 'patrol') {
      const amp = mode === 'chase' ? 0.68 : 0.42;
      this.torso.position.y = 0.68 + Math.abs(Math.sin(this.phase)) * (mode === 'chase' ? 0.11 : 0.04);
      this.torso.rotation.x = Math.sin(this.phase) * (mode === 'chase' ? 0.12 : 0.03);
      for (const l of this.legs) {
        const ph = mode === 'chase'
          ? (l.front ? this.phase : this.phase + 2.5) + (l.side > 0 ? 0.3 : 0)
          : this.phase + (l.front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0);
        l.hip.rotation.x = Math.sin(ph) * amp - this.torso.rotation.x * 0.5;
      }
      this.tail.rotation.y = Math.sin(this.phase * 1.4) * 0.55;
      if (this.tailTip) this.tailTip.rotation.y = Math.sin(this.phase * 1.4 - 0.65) * 0.42;
      this.head.rotation.x = mode === 'chase' ? 0.08 : 0.0;
    } else if (mode === 'bark') {
      const h = Math.max(0, Math.sin(this.phase * 2.2));
      this.torso.position.y = 0.68 + h * 0.16;
      this.torso.rotation.x = -0.18 - h * 0.15;
      this.head.rotation.x = -0.32 - h * 0.12;
      this.tail.rotation.y = Math.sin(this.phase * 4.5) * 0.7;
      if (this.tailTip) this.tailTip.rotation.y = Math.sin(this.phase * 4.5 - 0.6) * 0.5;
      for (const l of this.legs) l.hip.rotation.x = (l.front ? -h * 0.35 : 0.15) - this.torso.rotation.x * 0.7;
    }
  }
}
