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
  const segLen = totalLen / boneCount;

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings;
    const z = -v * totalLen;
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
    if (i === 0) bone.position.set(0, 0.05, -0.36);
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
      const lx = l.hip.position.x * sc;
      const lz = l.hip.position.z * sc;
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
      l.hip.position.y += l._ikOffsetY * 0.45;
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
