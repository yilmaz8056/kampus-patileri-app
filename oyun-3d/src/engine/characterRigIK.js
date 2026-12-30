// Pillar 2: Tek Parça İskeletli (SkinnedMesh) Omurga & Kuyruk + Analitik 2-Kemikli Pati/Ayak IK
import * as THREE from '../../vendor/three/build/three.module.min.js';

// ---------- 4-Kemikli Dikişsiz Kedi Gövdesi (SkinnedMesh) ----------
export function createSkinnedCatTorso(furMat, chub = 1.0, createShellsFn = null) {
  const bodyG = new THREE.SphereGeometry(0.21, 34, 24);
  bodyG.rotateX(Math.PI / 2);
  const bp = bodyG.attributes.position;
  const boneCentersZ = [-0.24, -0.02, 0.20, 0.36];
  const sigma = 0.155;
  const skinIdx = new Uint16Array(bp.count * 4);
  const skinWt = new Float32Array(bp.count * 4);

  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    z *= 2.02;
    const waist = 1.0 - 0.14 * Math.exp(-Math.pow((z + 0.02) / 0.14, 2));
    const hip = 1.0 + 0.13 * Math.exp(-Math.pow((z + 0.22) / 0.16, 2));
    const shoulder = 1.0 + 0.08 * Math.exp(-Math.pow((z - 0.20) / 0.14, 2));
    x *= 0.88 * chub * waist * hip * shoulder;
    y *= 0.89 * chub * (1.0 - 0.05 * (z < 0 ? 0 : z * 0.36)) * (1.0 + 0.04 * Math.exp(-Math.pow((z + 0.22) / 0.16, 2)));
    if (y > 0.04) y += 0.012 * Math.exp(-Math.pow(x / 0.075, 2));
    bp.setXYZ(i, x, y, z);

    let wSum = 0;
    const ws = [0, 0, 0, 0];
    for (let b = 0; b < 4; b++) {
      const dz = z - boneCentersZ[b];
      ws[b] = Math.exp(-(dz * dz) / (2 * sigma * sigma));
      wSum += ws[b];
    }
    const inv = wSum > 1e-6 ? 1 / wSum : 1;
    for (let b = 0; b < 4; b++) {
      skinIdx[i * 4 + b] = b;
      skinWt[i * 4 + b] = ws[b] * inv;
    }
  }
  bodyG.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  bodyG.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  bodyG.computeVertexNormals();

  const pelvis = new THREE.Bone(); pelvis.position.set(0, 0, -0.22);
  const waist = new THREE.Bone(); waist.position.set(0, 0, 0.20);
  const chest = new THREE.Bone(); chest.position.set(0, 0, 0.22);
  const neck = new THREE.Bone(); neck.position.set(0, 0.06, 0.14);
  pelvis.add(waist);
  waist.add(chest);
  chest.add(neck);

  const mesh = new THREE.SkinnedMesh(bodyG, furMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const skeleton = new THREE.Skeleton([pelvis, waist, chest, neck]);
  mesh.add(pelvis);
  mesh.bind(skeleton);

  const shells = [];
  if (typeof createShellsFn === 'function') {
    const mats = createShellsFn();
    for (const sMat of mats) {
      const sh = new THREE.SkinnedMesh(bodyG, sMat);
      sh.castShadow = false;
      sh.receiveShadow = true;
      sh.frustumCulled = false;
      sh.userData.aoSkip = true;
      sh.bind(skeleton);
      shells.push(sh);
    }
  }

  return { mesh, shells, skeleton, bones: { pelvis, waist, chest, neck } };
}

// ---------- 6-Kemikli Kesintisiz Konik Kedi Kuyruğu (SkinnedMesh) ----------
export function createSkinnedCatTail(tailMat, createShellsFn = null) {
  const rings = 24;
  const radSegs = 12;
  const totalLen = 0.64;
  const boneCount = 6;
  const segLen = totalLen / (boneCount - 1);

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings;
    // Kuyruk kökünü kalça içine 2.5cm gömerek keskin bükülmelerde sıfır boşluk sağla
    const z = (1 - v) * 0.025 - v * totalLen;
    // Yuvarlatılmış kuyruk ucu kapağı
    let r = 0.044 - v * 0.020;
    if (v > 0.88) {
      const tipT = Math.min(1, (v - 0.88) / 0.12);
      r *= Math.sqrt(Math.max(0.02, 1 - tipT * tipT));
    }

    const posB = v * (boneCount - 1);
    const b0 = Math.min(boneCount - 1, Math.floor(posB));
    const b1 = Math.min(boneCount - 1, b0 + 1);
    const frac = posB - b0;
    const bPrev = Math.max(0, b0 - 1);

    const w0 = (1 - frac) * 0.85;
    const w1 = frac * 0.85;
    const wPrev = 0.15;
    const sum = w0 + w1 + wPrev;

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang) * r, Math.sin(ang) * r, z);
      uvs.push(u, v * 3.0);
      skinIdx.push(b0, b1, bPrev, 0);
      skinWt.push(w0 / sum, w1 / sum, wPrev / sum, 0);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = a + radSegs + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const tailG = new THREE.BufferGeometry();
  tailG.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tailG.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  tailG.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  tailG.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  tailG.setIndex(indices);
  tailG.computeVertexNormals();

  const bones = [];
  let parent = null;
  for (let i = 0; i < boneCount; i++) {
    const bone = new THREE.Bone();
    // bones[0] geometri yerel orijini (0,0,0) ile birebir hizalı -> sıfır yörünge kayması!
    if (i === 0) bone.position.set(0, 0, 0);
    else bone.position.set(0, 0, -segLen);
    if (parent) parent.add(bone);
    bones.push(bone);
    parent = bone;
  }

  const mesh = new THREE.SkinnedMesh(tailG, tailMat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  const skeleton = new THREE.Skeleton(bones);
  mesh.add(bones[0]);
  mesh.bind(skeleton);

  const shells = [];
  if (typeof createShellsFn === 'function') {
    const mats = createShellsFn();
    for (const sMat of mats) {
      const sh = new THREE.SkinnedMesh(tailG, sMat);
      sh.castShadow = false;
      sh.receiveShadow = true;
      sh.frustumCulled = false;
      sh.userData.aoSkip = true;
      sh.bind(skeleton);
      shells.push(sh);
    }
  }

  return { mesh, shells, skeleton, bones };
}

// ---------- Analitik 2-Kemikli Ters Kinematik Çözücü (Sagittal YZ Düzlemi) ----------
export function solveTwoBoneIK(dy, dz, L1, L2, bendSign = 1) {
  const minD = Math.abs(L1 - L2) + 0.015;
  const maxD = L1 + L2 - 0.005;
  const rawD = Math.hypot(dy, dz);
  const d = Math.max(minD, Math.min(maxD, rawD || minD));

  const cosKnee = THREE.MathUtils.clamp((d * d - L1 * L1 - L2 * L2) / Math.max(2 * L1 * L2, 1e-5), -1, 1);
  const kneeAngle = Math.acos(cosKnee) * bendSign;

  const cosHip = THREE.MathUtils.clamp((d * d + L1 * L1 - L2 * L2) / Math.max(2 * L1 * d, 1e-5), -1, 1);
  const basePitch = Math.atan2(dz, -dy);
  const hipX = basePitch - Math.acos(cosHip) * bendSign;
  const kneeX = kneeAngle;

  return {
    hipX: Number.isFinite(hipX) ? hipX : 0,
    kneeX: Number.isFinite(kneeX) ? kneeX : 0
  };
}

// ---------- Kedi 4-Pati Zemin IK Uyumu (Merdiven, Bordür, Bank Kenarı) ----------
export function applyCatGroundIK(rig, worldPos, yaw, physics, dt, mode, grounded) {
  if (!rig || !rig.legs || !physics || !worldPos) return;
  const active = grounded && (mode === 'idle' || mode === 'walk' || mode === 'run' || mode === 'crouch' || mode === 'eat');
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const sc = rig.scaleBase || 1.0;

  let leftSum = 0;
  let rightSum = 0;

  for (const l of rig.legs) {
    if (l._ikOffsetY === undefined) l._ikOffsetY = 0;
    let targetDelta = 0;
    if (active) {
      const lx = (l.localX !== undefined ? l.localX : (l.holder ? l.holder.position.x : l.hip.position.x)) * sc;
      const lz = (l.localZ !== undefined ? l.localZ : (l.holder ? l.holder.position.z : l.hip.position.z)) * sc;
      const wx = worldPos.x + lx * c + lz * s;
      const wz = worldPos.z - lx * s + lz * c;
      const gH = physics.groundAt(wx, wz, 0.08, worldPos.y + 0.35);
      targetDelta = THREE.MathUtils.clamp(gH - worldPos.y, -0.18, 0.18);
    }
    l._ikOffsetY += (targetDelta - l._ikOffsetY) * Math.min(1, dt * 14);
    if (l.side < 0) leftSum += l._ikOffsetY;
    else rightSum += l._ikOffsetY;

    if (Math.abs(l._ikOffsetY) > 0.004) {
      const L1 = rig.shortLegs ? 0.125 : 0.175;
      const L2 = rig.shortLegs ? 0.115 : 0.165;
      const reachY = -(L1 + L2) + l._ikOffsetY;
      const ik = solveTwoBoneIK(reachY, 0, L1, L2, l.front ? -1 : 1);
      const blend = Math.min(0.65, Math.abs(l._ikOffsetY) * 4.5);
      l.hip.position.y = THREE.MathUtils.clamp(l.hip.position.y + l._ikOffsetY * 0.25, -0.022, 0.028);
      l.hip.rotation.x = THREE.MathUtils.lerp(l.hip.rotation.x, ik.hipX, blend * 0.45);
      l.knee.rotation.x = THREE.MathUtils.lerp(l.knee.rotation.x, ik.kneeX, blend * 0.55);
    }
  }

  if (rig.torso && active) {
    const ikRoll = THREE.MathUtils.clamp((leftSum - rightSum) * 0.55, -0.16, 0.16);
    rig.torso.rotation.z += ikRoll;
  }
}

// ---------- Öğrenci 2-Ayak Zemin IK Uyumu (Kaldırım / Avlu Geçişlerinde Sıfır Havada Kalma) ----------
export function applyStudentFootIK(st, physics, dt) {
  if (!st || !st.grp || !physics) return;
  const s = Math.sin(st.yaw);
  const c = Math.cos(st.yaw);
  const base = st.grp.position.y;
  const gxL = st.x - 0.11 * c;
  const gzL = st.z + 0.11 * s;
  const gxR = st.x + 0.11 * c;
  const gzR = st.z - 0.11 * s;
  const hL = physics.groundAt(gxL, gzL, 0.10, base + 0.35);
  const hR = physics.groundAt(gxR, gzR, 0.10, base + 0.35);
  const tgtY = Math.min(hL, hR);
  st.grp.position.y += (tgtY - st.grp.position.y) * Math.min(1, dt * 12);

  // Yüksek basamakta öndeki dizin doğal kırılması
  const stepDiff = Math.abs(hL - hR);
  if (stepDiff > 0.03 && st.legL && st.legR) {
    const flex = Math.min(0.45, stepDiff * 2.2);
    if (hL > hR) st.legL.knee.rotation.x += flex;
    else st.legR.knee.rotation.x += flex;
  }
}

// ---------- Tek Parça 2-Kemikli İskeletli Kedi Bacağı (SkinnedMesh — Sıfır Eklem Dikişi!) ----------
export function createSkinnedCatLeg(legMat, { front = true, side = 1, legH = 0.34, createShellsFn = null } = {}) {
  const uLen = legH * 0.54;
  const lLen = legH * 0.50;
  const totalH = uLen + lLen;
  const rings = 14;
  const radSegs = 10;

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings; // 0=kalça/omuz (gövde içine 2.6cm gömülü), 1=bilek
    const y = (1 - v) * 0.026 - v * totalH;
    // Kaslı uyluk -> zarif diz -> yumuşak bilek profili
    let rx = 0.036 + (1 - v) * (front ? 0.030 : 0.044);
    let rz = rx * (front ? 1.08 : 1.24);
    if (v < 0.06) {
      const topCap = Math.min(1, v / 0.06);
      const shrinkTop = 0.65 + 0.35 * Math.sin(topCap * Math.PI * 0.5);
      rx *= shrinkTop; rz *= shrinkTop;
    } else if (v < 0.42 && !front) {
      const thigh = Math.sin((v / 0.42) * Math.PI);
      rz *= 1.0 + 0.24 * thigh;
      rx *= 1.0 + 0.10 * thigh;
    } else if (v < 0.30 && front) {
      const shld = Math.sin((v / 0.30) * Math.PI);
      rx *= 1.0 + 0.12 * shld;
    }
    if (v > 0.92) {
      const cap = Math.min(1, (v - 0.92) / 0.08);
      const shrink = Math.sqrt(Math.max(0.05, 1 - cap * cap));
      rx *= shrink; rz *= shrink;
    }

    // Diz (v=0.52) çevresinde yumuşak Gaussian ağırlık harmanlaması
    const tKnee = THREE.MathUtils.clamp((v - 0.36) / 0.32, 0, 1);
    const wKnee = tKnee * tKnee * (3 - 2 * tKnee);
    const wHip = 1 - wKnee;

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang) * rx, y, Math.sin(ang) * rz);
      uvs.push(u, v * 2.0);
      skinIdx.push(0, 1, 0, 0);
      skinWt.push(wHip, wKnee, 0, 0);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = a + radSegs + 1;
      const c = b + 1;
      const d = a + 1;
      // Dışa bakan doğru CCW üçgen sarımı (düşey -Y ekseni!)
      indices.push(a, d, b, b, d, c);
    }
  }

  const legG = new THREE.BufferGeometry();
  legG.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  legG.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  legG.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  legG.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  legG.setIndex(indices);
  legG.computeVertexNormals();

  const hip = new THREE.Bone();
  const knee = new THREE.Bone();
  knee.position.set(0, -uLen, 0);
  hip.add(knee);

  const mesh = new THREE.SkinnedMesh(legG, legMat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  const skeleton = new THREE.Skeleton([hip, knee]);
  mesh.add(hip);
  mesh.bind(skeleton);

  const shells = [];
  if (typeof createShellsFn === 'function') {
    for (const sMat of createShellsFn()) {
      const sh = new THREE.SkinnedMesh(legG, sMat);
      sh.castShadow = false;
      sh.receiveShadow = true;
      sh.frustumCulled = false;
      sh.userData.aoSkip = true;
      sh.bind(skeleton);
      shells.push(sh);
    }
  }

  return { hip, knee, mesh, shells, skeleton, front, side };
}

// ---------- Tek Parça 2-Kemikli İskeletli Öğrenci Uzuv (Kol / Bacak SkinnedMesh) ----------
export function createSkinnedStudentLimb(mat, { len1 = 0.42, len2 = 0.40, rTop = 0.08, rMid = 0.066, rBot = 0.052 } = {}) {
  const total = len1 + len2;
  const rings = 12;
  const radSegs = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings;
    const y = -v * total;
    const r = v < 0.5 ? THREE.MathUtils.lerp(rTop, rMid, v * 2) : THREE.MathUtils.lerp(rMid, rBot, (v - 0.5) * 2);
    const tK = THREE.MathUtils.clamp((v - 0.36) / 0.28, 0, 1);
    const wK = tK * tK * (3 - 2 * tK);
    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const a = u * Math.PI * 2;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push(u, v);
      skinIdx.push(0, 1, 0, 0);
      skinWt.push(1 - wK, wK, 0, 0);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = a + radSegs + 1;
      const c = b + 1;
      const d = a + 1;
      // Dışa bakan doğru CCW üçgen sarımı (düşey -Y ekseni!)
      indices.push(a, d, b, b, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  g.setIndex(indices);
  g.computeVertexNormals();

  const b0 = new THREE.Bone();
  const b1 = new THREE.Bone();
  b1.position.set(0, -len1, 0);
  b0.add(b1);

  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const skeleton = new THREE.Skeleton([b0, b1]);
  mesh.add(b0);
  mesh.bind(skeleton);

  return { b0, b1, mesh, skeleton };
}
