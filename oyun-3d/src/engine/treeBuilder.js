// 3-Seviyeli Prosedürel Ağaç Motoru: Kök Çıkıntılı Gövde, 2./3. Seviye Dallar, Taç İçi AO, 3-Katmanlı Rüzgar & Benekli Gölge
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { blobShadowTexture } from '../textures.js';
import { enhancePhotorealMaterial, pbrGlobals } from './pbrMaterials.js';
import { broadleafAtlasTextures, pineAtlasTextures, enhancedBarkTextures } from './foliageTextures.js';

function createOrganicTrunkGeometry() {
  const g = new THREE.CylinderGeometry(0.14, 0.34, 4.0, 14, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = THREE.MathUtils.clamp((y + 2.0) / 4.0, 0, 1);
    const ang = Math.atan2(z, x);
    // 5 köklü doğal payanda genişlemesi (buttress root flare)
    const rootMask = Math.pow(Math.max(0, 1 - t / 0.32), 2.2);
    const flare = 1.0 + rootMask * (0.48 + 0.24 * Math.cos(ang * 5.0));
    x *= flare;
    z *= flare;
    // Hafif organik gövde kıvrımı
    x += Math.sin(t * Math.PI) * 0.11;
    z += Math.sin(t * Math.PI * 1.35) * 0.06;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function createVolumetricCanopyGeometry(isPine = false) {
  const cards = [
    { rx: 0, ry: 0, rz: 0, q: 0, ox: 0, oy: 0, oz: 0 },
    { rx: 0, ry: Math.PI / 3, rz: 0, q: 1, ox: 0.06, oy: 0.04, oz: 0 },
    { rx: 0, ry: -Math.PI / 3, rz: 0, q: 2, ox: -0.06, oy: 0.02, oz: 0 },
    { rx: Math.PI / 2.6, ry: 0.25, rz: 0, q: 3, ox: 0, oy: 0.22, oz: 0 },
    { rx: -Math.PI / 3.2, ry: 0.9, rz: 0, q: 1, ox: 0, oy: -0.18, oz: 0.05 }
  ];
  const pos = [], norm = [], uv = [], col = [], wind = [], idx = [];
  let off = 0;
  const vTmp = new THREE.Vector3();
  const sTmp = new THREE.Vector3();
  const size = isPine ? 2.55 : 2.65;

  for (const cfg of cards) {
    const pg = new THREE.PlaneGeometry(size, size);
    pg.rotateX(cfg.rx);
    pg.rotateY(cfg.ry);
    pg.rotateZ(cfg.rz);
    pg.translate(cfg.ox, cfg.oy, cfg.oz);
    if (isPine) pg.scale(1.18, 0.72, 1.18);

    const gp = pg.attributes.position, gn = pg.attributes.normal, gu = pg.attributes.uv, gi = pg.index;
    const uOff = (cfg.q % 2) * 0.5;
    const vOff = Math.floor(cfg.q / 2) * 0.5;

    for (let i = 0; i < gp.count; i++) {
      const px = gp.getX(i), py = gp.getY(i), pz = gp.getZ(i);
      pos.push(px, py, pz);

      // Küresel dışa yönelik normal aktarımı (kart birleşim izlerini gizler)
      sTmp.set(px, py + 0.45, pz).normalize();
      vTmp.set(gn.getX(i), gn.getY(i), gn.getZ(i)).lerp(sTmp, 0.75).normalize();
      norm.push(vTmp.x, vTmp.y, vTmp.z);

      uv.push(uOff + gu.getX(i) * 0.5, vOff + gu.getY(i) * 0.5);

      // Taç içi hacimsel AO (derin gölgeli iç hacim, aydınlık dış yaprak uçları)
      const rNorm = THREE.MathUtils.clamp(Math.hypot(px, py, pz) / 1.85, 0, 1);
      const ao = THREE.MathUtils.lerp(0.42, 1.08, rNorm * 0.7 + THREE.MathUtils.clamp(py * 0.35 + 0.5, 0, 1) * 0.3);
      col.push(ao, ao, ao);

      // 3-katmanlı hiyerarşik rüzgar ağırlıkları (R: gövde salınımı, G: dal esnemesi, B: yaprak titreşimi)
      wind.push(
        THREE.MathUtils.clamp((py + 1.3) / 2.6, 0.15, 1.0),
        THREE.MathUtils.clamp(Math.hypot(px, pz) / 1.4, 0.1, 1.0),
        THREE.MathUtils.clamp(Math.hypot(px, py, pz) / 1.6, 0.2, 1.0)
      );
    }
    for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + off);
    off += gp.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('aWind', new THREE.Float32BufferAttribute(wind, 3));
  out.setIndex(idx);
  return out;
}

const WIND_VERTEX_CHUNK = `
#include <begin_vertex>
vec4 wpW = instanceMatrix * vec4(transformed, 1.0);
float tSway = sin(uWind * 1.45 + wpW.x * 0.26 + wpW.z * 0.22) * 0.14 * aWind.x;
float bFlex = sin(uWind * 2.85 + wpW.x * 0.8 + wpW.z * 0.7) * 0.055 * aWind.y;
float lFlut = sin(uWind * 5.6 + wpW.x * 2.4 + wpW.y * 1.9 + wpW.z * 2.1) * 0.028 * aWind.z;
transformed.x += tSway + bFlex + lFlut;
transformed.z += (tSway + bFlex) * 0.65 - lFlut * 0.7;
transformed.y += lFlut * 0.4;
`;

function makeFoliageMaterial(atlas, windUniform, sunUniform, wetUniform, key) {
  const m = new THREE.MeshStandardMaterial({
    map: atlas.map,
    normalMap: atlas.normal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: atlas.roughness,
    roughness: 1.0,
    metalness: 0.01,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true
  });
  m.customProgramCacheKey = () => `foliage-v45-${key}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.uniforms.uSun = sunUniform;
    sh.uniforms.uWet = wetUniform;
    sh.uniforms.uNight = pbrGlobals.uPbrNight;
    sh.vertexShader =
      'uniform float uWind;\nattribute vec3 aWind;\nvarying vec3 vWorldPos;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `${WIND_VERTEX_CHUNK}\nvWorldPos = (instanceMatrix * vec4(transformed, 1.0)).xyz;`
      );
    sh.fragmentShader =
      'uniform vec3 uSun;\nuniform float uWet, uNight;\nvarying vec3 vWorldPos;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 viewDirW = normalize(cameraPosition - vWorldPos);
         vec3 sDirW = normalize(uSun);
         vec3 nLeaf = normalize(normal);
         float dayLift = clamp(1.0 - uNight, 0.0, 1.0);
         // Çift taraflı yaprak ışık geçirgenliği (Foliage Translucency + güneşli yaprak kenarı!)
         float sssBack = pow(max(dot(-viewDirW, sDirW), 0.0001), 2.5) * smoothstep(-0.08, 0.65, sDirW.y) * dayLift;
         float wrapTrans = max(0.0, dot(-nLeaf, normalize((viewMatrix * vec4(sDirW, 0.0)).xyz))) * 0.45 * dayLift;
         float canopyLift = smoothstep(-0.2, 1.0, (vWorldPos.y - 1.5) * 0.2) * (0.04 + 0.96 * dayLift);
         float leafRim = pow(max(1.0 - abs(dot(nLeaf, normalize(vViewPosition))), 0.0001), 2.8) * dayLift;
         float cuticleSpec = pow(max(dot(nLeaf, normalize(viewDirW + sDirW)), 0.0001), 22.0) * 0.18 * dayLift;
         float wetLeaf = pow(max(dot(nLeaf, normalize(viewDirW + vec3(0.0, 0.8, 0.0))), 0.0001), 16.0) * uWet * (0.03 + 0.11 * dayLift);
         gl_FragColor.rgb *= mix(1.0, 0.86, uWet);
         gl_FragColor.rgb += vec3(0.08, 0.12, 0.08) * canopyLift * 0.28;
         gl_FragColor.rgb += vec3(0.38, 0.42, 0.13) * (sssBack * 0.48 + wrapTrans * 0.30);
         gl_FragColor.rgb += vec3(0.45, 0.44, 0.20) * leafRim * 0.12;
         gl_FragColor.rgb += vec3(0.95, 0.88, 0.68) * cuticleSpec;
         gl_FragColor.rgb += vec3(0.84, 0.90, 0.96) * wetLeaf;
         #include <dithering_fragment>`
      );
  };

  // Yaprak desenli canlı sallanan benekli gölgeler (Dappled Shadows!)
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: atlas.map,
    alphaTest: 0.42
  });
  depthMat.customProgramCacheKey = () => `foliage-depth-v45-${key}`;
  depthMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.vertexShader =
      'uniform float uWind;\nattribute vec3 aWind;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', WIND_VERTEX_CHUNK);
  };
  return { mat: m, depthMat };
}

export function buildCampusTrees(scene, world, r, sunDir, MANZARA_WALL_X) {
  const spots = [];
  for (let i = 0; i < 280; i++) {
    const x = (r() - 0.5) * 184;
    const z = (r() - 0.5) * 184;
    if (Math.hypot(x, z) < 16.5) continue;
    if (!world.isGrass(x, z)) continue;
    if (world.physics.topAt(x, z) > 0) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 6.8)) continue;
    const type = r() < 0.24 ? 'cypress' : r() < 0.52 ? 'pine' : 'plane';
    spots.push({ x, z, type, s: 0.85 + r() * 0.52, ry: r() * 6.28 });
    if (spots.length >= 94) break;
  }
  for (let z = -120; z <= 120; z += 14) {
    spots.push({
      x: MANZARA_WALL_X + 7 + r() * 14,
      z: z + (r() - 0.5) * 5,
      y: -3.2 - r() * 4,
      type: r() < 0.5 ? 'cypress' : 'plane',
      s: 1.0 + r() * 0.5,
      ry: r() * 6.28,
      noCol: true
    });
  }

  const barkSet = enhancedBarkTextures();
  const trunkMat = enhancePhotorealMaterial(new THREE.MeshStandardMaterial({
    map: barkSet.map,
    normalMap: barkSet.normal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: barkSet.roughness,
    roughness: 1.0
  }), { groundAO: 0.30, barkMoss: 0.42, macroVar: 0.08, wetDarken: 0.28, wetRough: 0.48 });

  const windUniform = { value: 0 };
  const sunUniform = { value: sunDir.clone() };
  const wetUniform = { value: 0 };

  const leafBundle = makeFoliageMaterial(broadleafAtlasTextures(), windUniform, sunUniform, wetUniform, 'leaf');
  const pineBundle = makeFoliageMaterial(pineAtlasTextures(), windUniform, sunUniform, wetUniform, 'pine');

  const trunkG = createOrganicTrunkGeometry();
  const limbG = new THREE.CylinderGeometry(0.06, 0.14, 2.3, 8);
  const twigG = new THREE.CylinderGeometry(0.024, 0.055, 1.25, 6);
  const sprigG = createVolumetricCanopyGeometry(false);
  const pineCardG = createVolumetricCanopyGeometry(true);

  const trunks = [], limbs = [], twigs = [], leaves = [], leavesFar = [], pines = [], pinesFar = [], treeAOs = [];
  const M = (x, y, z, rx, ry, rz, sx, sy, sz) => {
    const m = new THREE.Matrix4();
    m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    return m;
  };
  const UP = new THREE.Vector3(0, 1, 0);
  const branchM = (bx, by, bz, azim, tiltRad, scaleXZ, scaleY, baseLen = 2.3) => {
    const dir = new THREE.Vector3(
      Math.cos(azim) * Math.sin(tiltRad),
      Math.cos(tiltRad),
      Math.sin(azim) * Math.sin(tiltRad)
    ).normalize();
    const halfLen = baseLen * 0.5 * scaleY;
    const embed = 0.11 * scaleY;
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(bx + dir.x * (halfLen - embed), by + dir.y * (halfLen - embed), bz + dir.z * (halfLen - embed)),
      q,
      new THREE.Vector3(scaleXZ, scaleY, scaleXZ)
    );
    return { m, tip: new THREE.Vector3(bx + dir.x * (baseLen * scaleY * 0.62), by + dir.y * (baseLen * scaleY * 0.62), bz + dir.z * (baseLen * scaleY * 0.62)) };
  };

  const leafTints = ['#b8d69e', '#c8ddaa', '#9cc28a', '#d4d898', '#d9a468', '#c98856'];
  const pineTints = ['#82ab86', '#729b78', '#668f6d'];

  for (const sp of spots) {
    const y0 = sp.y || 0, s = sp.s;
    const isFar = !!sp.noCol;
    const leafArr = isFar ? leavesFar : leaves;
    const pineArr = isFar ? pinesFar : pines;

    if (sp.type === 'plane') {
      trunks.push({ m: M(sp.x, y0 + 2.0 * s, sp.z, 0, sp.ry, 0, s, s, s) });
      const tint = r() < 0.22 ? leafTints[4 + ((r() * 2) | 0)] : leafTints[(r() * 4) | 0];
      const bCount = isFar ? 2 : 4;
      for (let b = 0; b < bCount; b++) {
        const ba = sp.ry + (b / bCount) * Math.PI * 2 + (r() - 0.5) * 0.35;
        const br = branchM(sp.x, y0 + 3.05 * s, sp.z, ba, 0.72, s * 0.88, s * 0.86, 2.3);
        limbs.push({ m: br.m });
        // Seviye-3 ikincil dallar (yalnızca yakın kampüs ağaçları LOD-0!)
        if (!isFar) {
          for (const side of [-1, 1]) {
            const tw = branchM(br.tip.x, br.tip.y, br.tip.z, ba + side * 0.58, 0.48 + (r() * 0.16), s * 0.85, s * 0.82, 1.25);
            twigs.push({ m: tw.m });
          }
        }
        leafArr.push({ m: M(sp.x + Math.cos(ba) * 1.45 * s, y0 + (4.55 + (r() - 0.5) * 0.4) * s, sp.z + Math.sin(ba) * 1.45 * s, 0, ba, 0, 1.12 * s, 1.0 * s, 1.12 * s), c: tint });
      }
      leafArr.push({ m: M(sp.x, y0 + 5.6 * s, sp.z, 0, sp.ry + 0.5, 0, 1.32 * s, 1.18 * s, 1.32 * s), c: tint });
      if (!isFar) {
        for (let m = 0; m < 2; m++) {
          const ma = sp.ry + m * Math.PI + 0.78;
          leafArr.push({ m: M(sp.x + Math.cos(ma) * 0.9 * s, y0 + 3.7 * s, sp.z + Math.sin(ma) * 0.9 * s, 0, ma, 0, 1.06 * s, 0.94 * s, 1.06 * s), c: tint });
        }
      }
    } else if (sp.type === 'cypress') {
      trunks.push({ m: M(sp.x, y0 + 2.6 * s, sp.z, 0, sp.ry, 0, s * 0.48, s * 1.25, s * 0.48) });
      const steps = isFar ? 3 : 5;
      for (let k = 0; k < steps; k++) {
        const f = k / Math.max(1, steps - 1);
        const sc = (0.78 - Math.abs(f - 0.35) * 0.38) * s;
        pineArr.push({ m: M(sp.x, y0 + (2.3 + k * (4.5 / steps)) * s, sp.z, 0, sp.ry + k * 1.1, 0, sc, sc * 1.45, sc), c: '#6e9073' });
      }
    } else {
      // Akdeniz Fıstık Çamı — 3-seviyeli dallanma + şemsiye taç
      trunks.push({ m: M(sp.x, y0 + 2.4 * s, sp.z, 0, sp.ry, 0, s * 0.72, s * 1.25, s * 0.72) });
      const pt = pineTints[(r() * pineTints.length) | 0];
      for (let b = 0; b < 3; b++) {
        const ba = sp.ry + (b / 3) * Math.PI * 2;
        const br = branchM(sp.x, y0 + 3.72 * s, sp.z, ba, 0.74, s * 0.72, s * 0.72, 2.3);
        limbs.push({ m: br.m });
        if (!isFar) {
          for (const side of [-1, 1]) {
            const tw = branchM(br.tip.x, br.tip.y, br.tip.z, ba + side * 0.55, 0.52, s * 0.78, s * 0.75, 1.25);
            twigs.push({ m: tw.m });
          }
        }
      }
      const pCount = isFar ? 3 : 5;
      for (let k = 0; k < pCount; k++) {
        const ang = sp.ry + k * 1.25;
        const off = k < pCount - 1 ? 0.96 * s : 0;
        const sc = (k < pCount - 1 ? 1.06 : 1.24) * s;
        pineArr.push({ m: M(sp.x + Math.cos(ang) * off, y0 + (4.95 + (k === pCount - 1 ? 0.85 : (k % 2) * 0.35)) * s, sp.z + Math.sin(ang) * off, 0, ang, 0, sc, sc, sc), c: pt });
      }
    }

    if (!isFar) {
      world.physics.addCyl(sp.x, sp.z, 0.34 * s, 3.6 * s);
      if (!world.treeTrunks) world.treeTrunks = [];
      world.treeTrunks.push({ x: sp.x, z: sp.z, r: 0.34 * s, h: 3.6 * s });
      treeAOs.push({ m: M(sp.x, y0 + 0.023, sp.z, 0, 0, 0, 2.8 * s, 1, 2.8 * s) });
    }
  }

  const addInst = (geom, mat, arr, { cast = true, depthMat = null, aoSkip = false } = {}) => {
    if (!arr.length) return null;
    const im = new THREE.InstancedMesh(geom, mat, arr.length);
    arr.forEach((o, i) => {
      im.setMatrixAt(i, o.m);
      if (o.c) im.setColorAt(i, new THREE.Color(o.c));
    });
    im.castShadow = cast;
    im.receiveShadow = true;
    if (depthMat) im.customDepthMaterial = depthMat;
    if (aoSkip) im.userData.aoSkip = true;
    scene.add(im);
    return im;
  };

  const treeAOG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const treeAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.44, depthWrite: false });
  addInst(treeAOG, treeAOMat, treeAOs, { cast: false, aoSkip: true });
  addInst(trunkG, trunkMat, trunks, { cast: true });
  addInst(limbG, trunkMat, limbs, { cast: true });
  addInst(twigG, trunkMat, twigs, { cast: true });
  const leafMesh = addInst(sprigG, leafBundle.mat, leaves, { cast: true, depthMat: leafBundle.depthMat, aoSkip: true });
  addInst(sprigG, leafBundle.mat, leavesFar, { cast: false, aoSkip: true });
  const pineMesh = addInst(pineCardG, pineBundle.mat, pines, { cast: true, depthMat: pineBundle.depthMat, aoSkip: true });
  addInst(pineCardG, pineBundle.mat, pinesFar, { cast: false, aoSkip: true });

  return { windUniform, sunUniform, wetUniform, leafMesh, pineMesh };
}
