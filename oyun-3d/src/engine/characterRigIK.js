// Pillar 2: Tek Parça İskeletli (SkinnedMesh) Omurga & Kuyruk + Analitik 2-Kemikli Pati/Ayak IK
import * as THREE from '../../vendor/three/build/three.module.min.js';

// ---------- Yontulmuş Anatomik Evcil Kedi Kafatası & Namlu Geometrisi (Tek Parça!) ----------
export function createSculptedCatHeadGeometry(roundHead = false) {
  const g = new THREE.SphereGeometry(1, 36, 28);
  const p = g.attributes.position;
  const wMul = roundHead ? 1.07 : 1.0;
  let maxNoseZ = 0;
  let maxMouthSplitZ = 0;
  let maxChinZ = 0;

  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i);
    let x = nx * 0.138 * wMul;
    let y = ny * 0.118;
    let z = nz * 0.130;

    // Hafif yassılaştırılmış kedi kafatası tepesi (doğal kubbe)
    if (ny > 0.46) {
      y -= (ny - 0.46) * 0.014 * (1.0 - Math.abs(nx) * 0.55);
    }

    // Yumuşak dolgun yanak tüyü açısı (sevimli evcil kedi yüz silueti)
    const cheekAmt = Math.exp(-Math.pow((ny + 0.14) / 0.36, 2)) * Math.exp(-Math.pow((nz - 0.10) / 0.46, 2));
    x += Math.sign(nx) * cheekAmt * 0.018 * Math.abs(nx) * wMul;

    // Kısa, yumuşak ve doğal evcil kedi namlusu (tilki/sivri burun DEĞİL!)
    const fwd = THREE.MathUtils.smoothstep(nz, 0.22, 0.94);
    const muzMask = fwd * Math.exp(-Math.pow((ny + 0.18) / 0.36, 2)) * Math.exp(-Math.pow(nx / 0.54, 2));
    z += muzMask * 0.036;

    // Namluyu hafifçe ve yumuşakça daralt
    const muzNarrow = fwd * Math.exp(-Math.pow((ny + 0.16) / 0.42, 2));
    x *= 1.0 - muzNarrow * 0.14;

    // Burun sırtının hafif doğal eğimi
    const bridgeDrop = THREE.MathUtils.smoothstep(nz, 0.42, 0.96)
      * Math.exp(-Math.pow(nx / 0.40, 2))
      * THREE.MathUtils.smoothstep(ny, -0.04, 0.55);
    y -= bridgeDrop * 0.010;

    // Dolgun üst dudak bıyık yastıkları (whisker pads — doğal kedi ağzı)
    const padMask = THREE.MathUtils.smoothstep(nz, 0.46, 0.95)
      * Math.exp(-Math.pow((Math.abs(nx) - 0.21) / 0.19, 2))
      * Math.exp(-Math.pow((ny + 0.25) / 0.18, 2));
    x += Math.sign(nx) * padMask * 0.011;
    z += padMask * 0.018;
    y -= padMask * 0.005;

    // Anatomik orta filtrum yarığı ve kavisli :3 / ω ağız kıvrımı
    const philCleft = THREE.MathUtils.smoothstep(nz, 0.55, 0.96)
      * Math.exp(-Math.pow(nx / 0.09, 2))
      * Math.exp(-Math.pow((ny + 0.33) / 0.14, 2));
    z -= philCleft * 0.009;

    const mouthY = -0.44 + Math.min(0.10, nx * nx * 0.55);
    const mouthGroove = THREE.MathUtils.smoothstep(nz, 0.46, 0.95)
      * Math.exp(-Math.pow(nx / 0.34, 2))
      * Math.exp(-Math.pow((ny - mouthY) / 0.075, 2));
    z -= mouthGroove * 0.011;

    // Ağız kıvrımının altında belirgin yuvarlak alt dudak / çene çıkıntısı
    const chinMask = THREE.MathUtils.smoothstep(nz, 0.38, 0.92)
      * Math.exp(-Math.pow(nx / 0.28, 2))
      * Math.exp(-Math.pow((ny + 0.57) / 0.17, 2));
    z += chinMask * 0.022;
    y += chinMask * 0.004;

    // Çok hafif doğal kaş kemeri (çatık/kızgın ifade YOK!)
    const browMask = THREE.MathUtils.smoothstep(nz, 0.26, 0.86)
      * Math.exp(-Math.pow((Math.abs(nx) - 0.33) / 0.22, 2))
      * Math.exp(-Math.pow((ny - 0.36) / 0.15, 2));
    z += browMask * 0.005;
    y += browMask * 0.002;

    // Öne dönük göz çukurları (doğal kedi bakışı)
    const socketMask = THREE.MathUtils.smoothstep(nz, 0.36, 0.95)
      * Math.exp(-Math.pow((Math.abs(nx) - 0.33) / 0.19, 2))
      * Math.exp(-Math.pow((ny - 0.14) / 0.18, 2));
    z -= socketMask * 0.018;

    // Arka kafatası-ense zarif geçişi
    const occiput = THREE.MathUtils.smoothstep(-nz, 0.35, 0.95) * THREE.MathUtils.smoothstep(-ny, 0.05, 0.65);
    y += occiput * 0.010;

    p.setXYZ(i, x, y, z);
    if (z > 0.08) {
      if (Math.abs(x) < 0.022 && y > -0.045 && y < 0.025 && z > maxNoseZ) {
        maxNoseZ = z;
      }
      if (Math.abs(x) < 0.016 && y > -0.056 && y < -0.038 && z > maxMouthSplitZ) {
        maxMouthSplitZ = z;
      }
      if (Math.abs(x) < 0.020 && y > -0.078 && y < -0.056 && z > maxChinZ) {
        maxChinZ = z;
      }
    }
  }
  g.computeVertexNormals();
  g.userData.noseTipZ = maxNoseZ;
  g.userData.mouthSplitZ = maxMouthSplitZ || (maxNoseZ - 0.018);
  g.userData.chinZ = maxChinZ || (maxNoseZ - 0.036);
  return g;
}

// ---------- 4-Kemikli Dikişsiz Atletik Kedi Gövdesi (SkinnedMesh) ----------
export function createSkinnedCatTorso(furMat, chub = 1.0, createShellsFn = null) {
  const bodyG = new THREE.SphereGeometry(0.168, 36, 26);
  bodyG.rotateX(Math.PI / 2);
  const bp = bodyG.attributes.position;
  const boneCentersZ = [-0.24, -0.02, 0.20, 0.36];
  const sigma = 0.160;
  const skinIdx = new Uint16Array(bp.count * 4);
  const skinWt = new Float32Array(bp.count * 4);

  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    z *= 2.34;
    const waist = 1.0 - 0.15 * Math.exp(-Math.pow((z + 0.02) / 0.15, 2));
    const hip = 1.0 + 0.15 * Math.exp(-Math.pow((z + 0.24) / 0.15, 2));
    const shoulder = 1.0 + 0.10 * Math.exp(-Math.pow((z - 0.21) / 0.13, 2));
    x *= 0.86 * chub * waist * hip * shoulder;
    y *= 0.90 * chub * (1.0 - 0.06 * (z < 0 ? 0 : z * 0.34)) * (1.0 + 0.06 * Math.exp(-Math.pow((z + 0.24) / 0.15, 2)));
    // Kaslı kedi bel/karın yukarı kıvrımı (athletic belly tuck)
    if (y < 0) {
      const tuck = Math.exp(-Math.pow((z + 0.11) / 0.13, 2));
      y += tuck * 0.024 * (-y / 0.16);
    }
    // Kürek kemiği ve sırt omurga hattı
    if (y > 0.03) {
      const scap = Math.exp(-Math.pow((z - 0.21) / 0.11, 2));
      y += 0.011 * Math.exp(-Math.pow(x / 0.065, 2)) + scap * 0.008 * Math.exp(-Math.pow(x / 0.085, 2));
    }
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

// ---------- 3-Kemikli Kesintisiz Kedi Boynu (SkinnedMesh) ----------
export function createSkinnedCatNeck(furMat, chub = 1.0, createShellsFn = null) {
  const rings = 14;
  const radSegs = 16;
  const p0 = { x: 0, y: -0.022, z: -0.018 };
  const p1 = { x: 0, y: 0.144, z: 0.081 };
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const len = Math.hypot(dx, dy, dz);
  const tY = dy / len, tZ = dz / len;
  // Ortogonal yerel çerçeve: U = (1, 0, 0), V = (0, -T.z, T.y)
  const vY = -tZ, vZ = tY;
  const cMul = 0.92 + 0.08 * chub;

  const sm = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings;
    const cx = p0.x + dx * v;
    const cy = p0.y + dy * v;
    const cz = p0.z + dz * v;

    // Göğüs kökünden (kalın) orta boyun ve kafatası çekirdeğine (ince) yumuşak geçiş
    let rx, ry;
    if (v <= 0.50) {
      const k = sm(0, 0.50, v);
      rx = (0.112 * cMul) + (0.088 - 0.112 * cMul) * k;
      ry = (0.116 * cMul) + (0.090 - 0.116 * cMul) * k;
    } else {
      const k = sm(0.50, 1.0, v);
      rx = 0.088 + (0.080 - 0.088) * k;
      ry = 0.090 + (0.078 - 0.090) * k;
    }
    if (v > 0.92) {
      const capT = Math.min(1, (v - 0.92) / 0.08);
      const cap = Math.sqrt(Math.max(0.08, 1 - capT * capT * 0.72));
      rx *= cap;
      ry *= cap;
    }

    // Hermite deri ağırlıkları: alt uç root'a, üst uç head'e tam kaynaklı
    let w0 = 0, w1 = 0, w2 = 0;
    if (v <= 0.12) {
      w0 = 1;
    } else if (v < 0.52) {
      const t = sm(0.12, 0.52, v);
      w0 = 1 - t;
      w1 = t;
    } else if (v < 0.84) {
      const t = sm(0.52, 0.84, v);
      w1 = 1 - t;
      w2 = t;
    } else {
      w2 = 1;
    }

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const th = u * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      const px = cx + cosT * rx;
      const py = cy + vY * sinT * ry;
      const pz = cz + vZ * sinT * ry;
      positions.push(px, py, pz);
      uvs.push(u, v);
      skinIdx.push(0, 1, 2, 0);
      skinWt.push(w0, w1, w2, 0);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const neckG = new THREE.BufferGeometry();
  neckG.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  neckG.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  neckG.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  neckG.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  neckG.setIndex(indices);
  neckG.computeVertexNormals();

  const root = new THREE.Bone(); root.position.set(0, 0, 0);
  const mid = new THREE.Bone(); mid.position.set(0, 0.056, 0.026);
  const head = new THREE.Bone(); head.position.set(0, 0.056, 0.029);
  root.add(mid);
  mid.add(head);

  const mesh = new THREE.SkinnedMesh(neckG, furMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const skeleton = new THREE.Skeleton([root, mid, head]);
  mesh.add(root);
  mesh.bind(skeleton);

  const shells = [];
  if (typeof createShellsFn === 'function') {
    const mats = createShellsFn();
    for (const sMat of mats) {
      const sh = new THREE.SkinnedMesh(neckG, sMat);
      sh.castShadow = false;
      sh.receiveShadow = true;
      sh.frustumCulled = false;
      sh.userData.aoSkip = true;
      sh.bind(skeleton);
      shells.push(sh);
    }
  }

  return { mesh, shells, skeleton, bones: { root, mid, head } };
}

// ---------- 6-Kemikli Kesintisiz Zarif Kedi Kuyruğu (SkinnedMesh) ----------
export function createSkinnedCatTail(tailMat, createShellsFn = null) {
  const rings = 24;
  const radSegs = 12;
  const totalLen = 0.62;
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
    // Zarif incelen kuyruk ve yuvarlatılmış kuyruk ucu
    let r = 0.035 - v * 0.014;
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
      uvs.push(u, 1 - v);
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

// ---------- Tek Parça 2-Kemikli Digitigrade Kedi Bacağı (SkinnedMesh — Sıfır Eklem Dikişi!) ----------
export function createSkinnedCatLeg(legMat, { front = true, side = 1, legH = 0.34, createShellsFn = null } = {}) {
  const uLen = legH * 0.54;
  const lLen = legH * 0.50;
  const totalH = uLen + lLen;
  const rings = 18;
  const radSegs = 12;

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIdx = [];
  const skinWt = [];

  for (let i = 0; i <= rings; i++) {
    const v = i / rings; // 0=kalça/omuz (gövde içine 3.2cm gömülü), 1=bilek
    const y = (1 - v) * 0.032 - v * totalH;
    let rx, rz, zOff = 0;

    if (front) {
      // Genişleyen kürek kemiği -> hafif arka dirsek -> zarif ince ön kol ve bilek
      rx = THREE.MathUtils.lerp(0.044, 0.023, Math.pow(v, 0.72));
      rz = rx * (1.16 - v * 0.12);
      const shld = Math.sin(Math.min(1, v / 0.32) * Math.PI);
      rx *= 1.0 + 0.12 * shld;
      rz *= 1.0 + 0.14 * shld;
      zOff = -0.012 * Math.sin(v * Math.PI) * Math.exp(-Math.pow((v - 0.44) / 0.20, 2));
    } else {
      // Kaslı kedi uyluğu -> öne kıvrılan diz -> arkaya çıkık topuk (hock) -> ince metatarsus (kalçaya yumuşak geçiş)
      rx = v < 0.45
        ? THREE.MathUtils.lerp(0.050, 0.031, v / 0.45)
        : THREE.MathUtils.lerp(0.031, 0.023, (v - 0.45) / 0.55);
      rz = v < 0.45
        ? THREE.MathUtils.lerp(0.068, 0.039, v / 0.45)
        : THREE.MathUtils.lerp(0.039, 0.026, (v - 0.45) / 0.55);
      const thigh = Math.sin(Math.min(1, v / 0.44) * Math.PI);
      rz *= 1.0 + 0.16 * thigh;
      rx *= 1.0 + 0.06 * thigh;
      // Gerçekçi digitigrade S-eğrisi (diz öne +0.016z, topuk/hock arkaya -0.026z)
      const kneeBulge = 0.016 * Math.exp(-Math.pow((v - 0.38) / 0.16, 2));
      const hockBulge = -0.026 * Math.exp(-Math.pow((v - 0.66) / 0.16, 2));
      zOff = Math.sin(v * Math.PI) * (kneeBulge + hockBulge) * 1.15;
    }

    if (v < 0.06) {
      const topCap = Math.min(1, v / 0.06);
      const shrinkTop = 0.68 + 0.32 * Math.sin(topCap * Math.PI * 0.5);
      rx *= shrinkTop; rz *= shrinkTop;
    }
    if (v > 0.92) {
      const cap = Math.min(1, (v - 0.92) / 0.08);
      const shrink = Math.sqrt(Math.max(0.06, 1 - cap * cap));
      rx *= shrink; rz *= shrink;
    }

    // Diz (v=0.52) çevresinde yumuşak Gaussian ağırlık harmanlaması
    const tKnee = THREE.MathUtils.clamp((v - 0.36) / 0.32, 0, 1);
    const wKnee = tKnee * tKnee * (3 - 2 * tKnee);
    const wHip = 1 - wKnee;

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang) * rx, y, Math.sin(ang) * rz + zOff);
      uvs.push(u, 1 - v);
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
