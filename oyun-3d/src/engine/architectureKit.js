// Modüler Instanced 3B Mimari Kit: Pencere Denizlikleri, Köşe Kesme Taşlar, Kat Silmeleri, Mahya Kiremitleri, Oluk & İniş Boruları, Aplikler
import * as THREE from '../../vendor/three/build/three.module.min.js';

export function buildArchitectureKit(world, buildings, whiteTrimMat, darkMetalMat, roofTileMat) {
  const pools = {
    sill: [],
    quoin: [],
    stringCourse: [],
    ridgeCap: [],
    gutter: [],
    sconce: []
  };
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  const push = (key, x, y, z, sx, sy, sz, ry = 0, rz = 0) => {
    _p.set(x, y, z);
    _e.set(0, ry, rz);
    _q.setFromEuler(_e);
    _s.set(sx, sy, sz);
    pools[key].push(_m.clone().compose(_p, _q, _s));
  };

  const addBuildingTrim = ({ x, z, w, d, h, floors, bayW, roof = 'flat', roofH = 0, isHistoric = true, skipFront = false, skipBack = false }) => {
    // 1) Kat silmeleri (horizontal string courses)
    for (let f = 1; f < floors; f++) {
      const sy = (f / floors) * h;
      push('stringCourse', x, sy, z + d / 2 + 0.08, w + 0.24, 0.16, 0.18, 0);
      push('stringCourse', x, sy, z - d / 2 - 0.08, w + 0.24, 0.16, 0.18, 0);
      push('stringCourse', x + w / 2 + 0.08, sy, z, d + 0.24, 0.16, 0.18, Math.PI / 2);
      push('stringCourse', x - w / 2 - 0.08, sy, z, d + 0.24, 0.16, 0.18, Math.PI / 2);
    }

    // 2) Çıkıntılı 3B pencere denizlikleri & ince üst lentolar
    const baysX = Math.max(2, Math.round(w / bayW));
    const baysZ = Math.max(2, Math.round(d / bayW));
    const fh = h / floors;
    const addFaceSills = (faceX, faceZ, count, span, ry, nx, nz) => {
      const bw = (span - 0.6) / count;
      for (let f = 0; f < floors; f++) {
        const yBot = f * fh + fh * 0.20;
        const yTop = f * fh + fh * 0.78;
        for (let b = 0; b < count; b++) {
          // Giriş kapısı orta açıklığını atla
          if (f === 0 && b === Math.floor(count / 2) && h > 5) continue;
          const off = -span / 2 + 0.3 + b * bw + bw / 2;
          const px = faceX + (ry === 0 ? off : 0) + nx * 0.10;
          const pz = faceZ + (ry !== 0 ? off : 0) + nz * 0.10;
          push('sill', px, yBot, pz, Math.min(bw * 0.56, 1.55), 0.12, 0.22, ry);
          if (isHistoric) {
            push('sill', px, yTop, pz, Math.min(bw * 0.52, 1.45), 0.09, 0.14, ry);
          }
        }
      }
    };
    if (!skipFront) addFaceSills(x, z + d / 2, baysX, w, 0, 0, 1);
    if (!skipBack) addFaceSills(x, z - d / 2, baysX, w, 0, 0, -1);
    addFaceSills(x + w / 2, z, baysZ, d, Math.PI / 2, 1, 0);
    addFaceSills(x - w / 2, z, baysZ, d, Math.PI / 2, -1, 0);

    // 3) Köşe kesme beyaz taşları (interlocking corner quoins)
    if (isHistoric) {
      const qStep = 0.62;
      const rows = Math.floor((h - 0.6) / qStep);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (let r = 0; r < rows; r++) {
            const wide = r % 2 === 0;
            const qy = 0.5 + r * qStep;
            push('quoin', x + sx * (w / 2 + 0.02), qy, z + sz * (d / 2 + 0.02), wide ? 0.60 : 0.36, 0.34, wide ? 0.36 : 0.60, 0);
          }
        }
      }
    }

    // 4) Beşik çatı terakota mahya kiremiti (ridge cap)
    if (roof === 'pitched' && roofH > 0) {
      push('ridgeCap', x, h + roofH + 0.06, z, w + 1.05, 0.34, 0.34, 0);
    }

    // 5) Koyu çinko yağmur olukları & dikey iniş boruları
    push('gutter', x, h - 0.04, z + d / 2 + 0.30, w + 0.72, 0.12, 0.14, 0);
    push('gutter', x, h - 0.04, z - d / 2 - 0.30, w + 0.72, 0.12, 0.14, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        push('gutter', x + sx * (w / 2 + 0.12), h / 2, z + sz * (d / 2 + 0.12), 0.11, h, 0.11, 0);
      }
    }

    // 6) Giriş yanı sıcak pirinç duvar aplikleri
    const dx = -x, dz = -z;
    if (Math.abs(dx) / w > Math.abs(dz) / d) {
      const sideX = Math.sign(dx);
      const ex = x + sideX * (w / 2 + 0.16);
      push('sconce', ex, 2.35, z - 2.1, 0.18, 0.28, 0.18, 0);
      push('sconce', ex, 2.35, z + 2.1, 0.18, 0.28, 0.18, 0);
    } else {
      const sideZ = Math.sign(dz);
      const ez = z + sideZ * (d / 2 + 0.16);
      const bx = x + (isHistoric ? 0 : 4);
      push('sconce', bx - 2.1, 2.35, ez, 0.18, 0.28, 0.18, 0);
      push('sconce', bx + 2.1, 2.35, ez, 0.18, 0.28, 0.18, 0);
    }
  };

  // Kuzey Kampüs binaları
  for (const b of buildings) {
    if (b.low) continue;
    addBuildingTrim({
      x: b.x, z: b.z, w: b.w, d: b.d, h: b.h,
      floors: Math.max(2, Math.floor(b.h / 3.4)),
      bayW: b.style === 'modern' ? 3.6 : 2.9,
      roof: b.roof,
      roofH: b.roof === 'pitched' ? 4.0 : 0,
      isHistoric: b.style === 'stone' || b.style === 'brick'
    });
  }

  // Güney Kampüs tarihi binaları (Saatli Bina, 1. Erkek Yurdu, Rektörlük)
  addBuildingTrim({ x: 67, z: 43.5, w: 18, d: 9, h: 7.8, floors: 2, bayW: 3.1, roof: 'pitched', roofH: 3.0, isHistoric: true, skipFront: true });
  addBuildingTrim({ x: 53.5, z: 46.5, w: 7.2, d: 13.5, h: 7.2, floors: 2, bayW: 3.1, roof: 'flat', roofH: 0, isHistoric: true });
  addBuildingTrim({ x: 53.5, z: 74.5, w: 12.5, d: 8.5, h: 7.0, floors: 2, bayW: 3.1, roof: 'pitched', roofH: 2.5, isHistoric: true });

  const sconceMat = new THREE.MeshStandardMaterial({
    color: '#ffe5a8',
    emissive: '#ffbe66',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.35
  });
  world.nightMaterials.push({ mat: sconceMat, base: 0.25, night: 2.1 });

  const makePool = (key, geo, mat, cast = true) => {
    const arr = pools[key];
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, arr[i]);
    im.castShadow = cast;
    im.receiveShadow = true;
    im.name = `arch_${key}`;
    world.root.add(im);
  };

  makePool('sill', new THREE.BoxGeometry(1, 1, 1), whiteTrimMat, true);
  makePool('quoin', new THREE.BoxGeometry(1, 1, 1), whiteTrimMat, true);
  makePool('stringCourse', new THREE.BoxGeometry(1, 1, 1), whiteTrimMat, true);
  makePool('ridgeCap', new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), roofTileMat, true);
  makePool('gutter', new THREE.BoxGeometry(1, 1, 1), darkMetalMat, false);
  makePool('sconce', new THREE.BoxGeometry(1, 1, 1), sconceMat, false);
}
