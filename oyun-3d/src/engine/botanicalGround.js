// Pillar 3: Alfa-Kartlı Botanik Çiçekler (512px 2x2 Atlas), Kıvrımlı 7-Yapraklı Çim & Çayır Yoncası
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { makeCanvas, canvasTexture, mulberry32 } from '../textures.js';
import { WORLD_SIZE } from '../world.js';
import { pbrGlobals } from './pbrMaterials.js';

let _flowerAtlas = null;

function drawLeaf(ctx, x, y, len, w, ang, colDark, colLight) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const grad = ctx.createLinearGradient(0, 0, 0, -len);
  grad.addColorStop(0, colDark);
  grad.addColorStop(1, colLight);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-w, -len * 0.45, 0, -len);
  ctx.quadraticCurveTo(w, -len * 0.45, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(210, 232, 165, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawDaisy(ctx, cx, cy, r, rnd) {
  const petals = 11 + ((rnd() * 4) | 0);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + (rnd() - 0.5) * 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#f6f5ee' : '#e6e4d8';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, r * 0.18, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const cGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 0.34);
  cGrad.addColorStop(0, '#f4b41a');
  cGrad.addColorStop(0.7, '#d98a16');
  cGrad.addColorStop(1, '#9c5a0d');
  ctx.fillStyle = cGrad;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.fill();
}

function drawGeranium(ctx, cx, cy, r, hueBase, rnd) {
  const clusters = 5;
  for (let c = 0; c < clusters; c++) {
    const ox = cx + Math.cos(c * 1.28) * r * 0.42;
    const oy = cy + Math.sin(c * 1.28) * r * 0.34;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rnd() * 0.3;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a);
      ctx.fillStyle = hueBase === 'rose'
        ? (p % 2 === 0 ? '#e85d7e' : '#f2829c')
        : (p % 2 === 0 ? '#eb6c44' : '#f58e67');
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.25, r * 0.18, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fff0b3';
    ctx.beginPath(); ctx.arc(ox, oy, r * 0.08, 0, Math.PI * 2); ctx.fill();
  }
}

export function botanicalFlowerAtlasTexture() {
  if (_flowerAtlas) return _flowerAtlas;
  const S = 512;
  const H = 256;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const rnd = mulberry32(4703);

  // Cell (0,0): Papatya (White Daisy)
  for (let i = 0; i < 6; i++) {
    const bx = 54 + i * 28 + (rnd() - 0.5) * 10;
    const topX = bx + (rnd() - 0.5) * 36;
    const topY = 58 + rnd() * 58;
    ctx.strokeStyle = '#3b6428';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bx, H - 4); ctx.quadraticCurveTo((bx + topX) * 0.5, 185, topX, topY); ctx.stroke();
    drawLeaf(ctx, bx + (topX - bx) * 0.3, 210 - i * 4, 48 + rnd() * 20, 14, (rnd() - 0.5) * 1.1, '#2c4f1d', '#548236');
    drawDaisy(ctx, topX, topY, 24 + rnd() * 10, rnd);
  }
  for (let i = 0; i < 8; i++) {
    drawLeaf(ctx, 40 + i * 24, H - 2, 62 + rnd() * 26, 15, (i - 3.5) * 0.24, '#29481a', '#4d7a31');
  }

  // Cell (1,0): İstanbul Lavantası (Purple Lavender spikes)
  for (let i = 0; i < 7; i++) {
    const bx = H + 46 + i * 26;
    const topX = bx + (rnd() - 0.5) * 30;
    const topY = 30 + rnd() * 34;
    ctx.strokeStyle = '#536e4c';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, H - 4); ctx.quadraticCurveTo((bx + topX) * 0.5, 145, topX, topY); ctx.stroke();
    drawLeaf(ctx, bx, H - 6, 78 + rnd() * 30, 8, (rnd() - 0.5) * 0.75, '#466141', '#77966e');
    for (let b = 0; b < 9; b++) {
      const t = b / 9;
      const sx = topX + (bx - topX) * (t * 0.35);
      const sy = topY + t * 88;
      const w = 8 + Math.sin(t * Math.PI) * 7;
      ctx.fillStyle = b % 2 === 0 ? '#7856a8' : '#9672c9';
      ctx.beginPath(); ctx.ellipse(sx - 5, sy, w, 5.5, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 5, sy + 2, w, 5.5, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0a2eb';
      ctx.beginPath(); ctx.arc(sx, sy - 2, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Cell (0,1): Sardunya / Kır Gülü (Coral-Pink Geranium)
  for (let i = 0; i < 6; i++) {
    const bx = 48 + i * 32;
    drawLeaf(ctx, bx, S - 4, 86 + rnd() * 34, 24, (i - 2.5) * 0.28, '#26441d', '#497334');
  }
  drawGeranium(ctx, 88, H + 106, 46, 'rose', rnd);
  drawGeranium(ctx, 168, H + 118, 44, 'coral', rnd);
  drawGeranium(ctx, 128, H + 76, 42, 'rose', rnd);

  // Cell (1,1): Yonca & Sarı Kır Çiçeği (Clover & Buttercup Herbs)
  for (let i = 0; i < 12; i++) {
    const lx = H + 28 + rnd() * 200;
    const ly = H + 150 + rnd() * 90;
    drawLeaf(ctx, lx, S - 4, 58 + rnd() * 44, 20 + rnd() * 10, (rnd() - 0.5) * 1.15, '#2b4d1b', '#568838');
    if (i % 3 === 0) {
      const fx = lx + (rnd() - 0.5) * 18;
      const fy = ly - 55 - rnd() * 30;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.fillStyle = '#f5cb42';
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#d48712';
      ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    drawDaisy(ctx, H + 56 + i * 48 + (rnd() - 0.5) * 14, H + 112 + (rnd() - 0.5) * 32, 18 + rnd() * 6, rnd);
  }

  _flowerAtlas = canvasTexture(cv, { aniso: 8 });
  return _flowerAtlas;
}

// 3 kesişen hafif kavisli alfa-karttan oluşan 3B botanik çiçek kümesi (her açıdan hacimli!)
function createFlowerClusterGeo(cellIdx, width = 0.56, height = 0.46) {
  const cx = cellIdx % 2;
  const cy = Math.floor(cellIdx / 2);
  // CanvasTexture flipY=true -> üst satır (cy=0) V=[0.5..1.0]
  const u0 = cx * 0.5 + 0.01;
  const u1 = cx * 0.5 + 0.49;
  const v0 = cy === 0 ? 0.51 : 0.01;
  const v1 = cy === 0 ? 0.99 : 0.49;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const planes = 3;

  for (let p = 0; p < planes; p++) {
    const ang = (p / planes) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const base = p * 4;
    const hw = width * 0.5;
    const tilt = 0.08; // Üst kenar hafif dışa eğik (kuşbakışı görünümde dolgunluk!)

    // alt-sol, alt-sağ, üst-sol, üst-sağ
    positions.push(-hw * ca, 0, -hw * sa);
    positions.push(hw * ca, 0, hw * sa);
    positions.push(-hw * ca - tilt * sa, height, -hw * sa + tilt * ca);
    positions.push(hw * ca - tilt * sa, height, hw * sa + tilt * ca);

    // Hafif yukarı bakan yumuşak normaller (sert koyu ters yüzeyleri engeller!)
    for (let k = 0; k < 4; k++) normals.push(-sa * 0.18, 0.96, ca * 0.18);

    uvs.push(u0, v0, u1, v0, u0, v1, u1, v1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

function createBotanicalMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    map: botanicalFlowerAtlasTexture(),
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.80,
    metalness: 0.0
  });
  mat.customProgramCacheKey = () => 'botanical-flower-v47';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPbrTime = pbrGlobals.uPbrTime;
    sh.uniforms.uPbrWetness = pbrGlobals.uPbrWetness;
    sh.uniforms.uPbrSunDir = pbrGlobals.uPbrSunDir;
    sh.uniforms.uPbrNight = pbrGlobals.uPbrNight;
    sh.vertexShader = 'uniform float uPbrTime;\nvarying float vBotH;\nvarying vec3 vBotW;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vBotH = clamp(position.y / 0.46, 0.0, 1.0);
      vec4 bBase = vec4(0.0, 0.0, 0.0, 1.0);
      #ifdef USE_INSTANCING
        bBase = instanceMatrix * bBase;
      #endif
      float bW = sin(uPbrTime * 2.1 + bBase.x * 0.42 + bBase.z * 0.37) * 0.045 * vBotH * vBotH;
      transformed.x += bW;
      transformed.z += bW * 0.55;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 botWp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        botWp = instanceMatrix * botWp;
      #endif
      vBotW = (modelMatrix * botWp).xyz;`
    );
    sh.fragmentShader = 'uniform float uPbrWetness, uPbrNight;\nuniform vec3 uPbrSunDir;\nvarying float vBotH;\nvarying vec3 vBotW;\n' + sh.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 bV = normalize(cameraPosition - vBotW);
      float bBack = pow(max(dot(-bV, normalize(uPbrSunDir)), 0.0001), 2.8) * vBotH * (1.0 - uPbrNight * 0.85);
      gl_FragColor.rgb *= mix(0.76, 1.06, vBotH) * mix(1.0, 0.86, uPbrWetness);
      gl_FragColor.rgb += vec3(0.42, 0.36, 0.16) * bBack * 0.24;
      #include <dithering_fragment>`
    );
  };
  return mat;
}

// Eski düşük poligonlu icosahedron çiçek topları yerine 4-türlü gerçekçi botanik çiçek tarhları
export function buildBotanicalFlowerBeds(world, beds, rnd) {
  const geos = [
    createFlowerClusterGeo(0, 0.58, 0.46), // Papatya
    createFlowerClusterGeo(1, 0.50, 0.62), // Lavanta
    createFlowerClusterGeo(2, 0.62, 0.44), // Sardunya
    createFlowerClusterGeo(3, 0.60, 0.36)  // Yonca & Sarı Kır Çiçeği
  ];
  const mat = createBotanicalMaterial();
  const tints = ['#ffffff', '#f5f2ff', '#fff0eb', '#f4f8e8'];

  for (const [bx, bz, br] of beds) {
    const count = Math.round(br * 22);
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * br;
      const x = bx + Math.cos(a) * d;
      const z = bz + Math.sin(a) * d;
      if (!world.isGrass(x, z) || world.physics.topAt(x, z) > 0) continue;
      const kind = (i + ((bx * 3) | 0)) % 4;
      const s = 0.72 + rnd() * 0.52;
      world.inst(
        `botFlower_${kind}`,
        geos[kind],
        mat,
        world.M(x, -0.02, z, rnd() * Math.PI * 2, s, s * (0.85 + rnd() * 0.36), s),
        { color: tints[kind], cast: false, receive: true }
      );
    }
  }
}

// ---------- Doğal 11-Yapraklı İnce Kıvrımlı Çayır Çimi Demeti ----------
export function createCurvedGrassGeometry() {
  const positions = [];
  const normals = [];

  const addBlade = (ox, oz, ang, h, lean, w0) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const pt = (lx, ly, lz) => [ox + lx * ca - lz * sa, ly, oz + lx * sa + lz * ca];
    const segs = 3;
    const rings = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = h * t * (1 - t * 0.10);
      const curveZ = lean * t * t;
      const w = w0 * (1 - t * 0.94);
      rings.push({ l: pt(-w, y, curveZ), r: pt(w, y, curveZ), c: pt(0, y, curveZ) });
    }
    const nUp = [-sa * 0.22, 0.96, ca * 0.22];
    for (let s = 0; s < segs; s++) {
      const a = rings[s], b = rings[s + 1];
      if (s === segs - 1) {
        positions.push(...a.l, ...a.r, ...b.c);
        normals.push(...nUp, ...nUp, ...nUp);
      } else {
        positions.push(...a.l, ...a.r, ...b.l);
        positions.push(...a.r, ...b.r, ...b.l);
        for (let k = 0; k < 6; k++) normals.push(...nUp);
      }
    }
  };

  addBlade(-0.052, 0.014, 0.08, 0.23, 0.092, 0.016);
  addBlade(0.050, -0.022, 0.68, 0.19, 0.084, 0.015);
  addBlade(0.012, 0.054, 1.24, 0.17, 0.072, 0.015);
  addBlade(-0.036, -0.048, 1.82, 0.21, 0.088, 0.016);
  addBlade(0.040, 0.038, 2.38, 0.15, 0.068, 0.014);
  addBlade(-0.014, -0.006, 2.96, 0.22, 0.076, 0.017);
  addBlade(0.020, -0.052, 3.52, 0.14, 0.062, 0.014);
  addBlade(-0.046, 0.040, 4.10, 0.18, 0.080, 0.015);
  addBlade(0.056, 0.006, 4.68, 0.16, 0.074, 0.014);
  addBlade(-0.004, 0.028, 5.24, 0.13, 0.058, 0.014);
  addBlade(0.028, -0.018, 5.82, 0.11, 0.050, 0.014);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

// ---------- Çayır Yonca & Kır Papatyası Alt Katmanı (1600 İnstanced Küme) ----------
export function buildMeadowCloverLayer(scene, world, rnd, grassUniforms) {
  const MAX = 1600;
  const g = createFlowerClusterGeo(3, 0.54, 0.28);
  const mat = new THREE.ShaderMaterial({
    transparent: false,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    uniforms: {
      tAtlas: { value: botanicalFlowerAtlasTexture() },
      uTime: grassUniforms.uTime,
      uPlayer: grassUniforms.uPlayer,
      uSunDir: grassUniforms.uSunDir,
      uLightCol: grassUniforms.uLightCol,
      uAmbCol: grassUniforms.uAmbCol,
      uFogCol: grassUniforms.uFogCol,
      uFogDens: grassUniforms.uFogDens,
      uWetness: grassUniforms.uWetness,
      uNight: grassUniforms.uNight
    },
    vertexShader: `
      uniform float uTime;
      uniform vec3 uPlayer;
      varying vec2 vUv;
      varying float vH, vDist;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vH = clamp(position.y / 0.28, 0.0, 1.0);
        vec3 p = position;
        vec4 wBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float w = sin(uTime * 2.0 + wBase.x * 0.25 + wBase.z * 0.21) * 0.055 * vH * vH;
        p.x += w;
        p.z += w * 0.5;
        vec2 dp = wBase.xz - uPlayer.xz;
        float pd = length(dp);
        float push = (1.0 - smoothstep(0.18, 1.15, pd)) * (1.0 - smoothstep(0.0, 1.0, uPlayer.y)) * vH;
        vec4 wp = instanceMatrix * vec4(p, 1.0);
        if (pd > 0.001) {
          wp.xz += (dp / pd) * push * 0.25;
          wp.y -= push * 0.08;
        }
        vWorld = wp.xyz;
        vDist = length(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D tAtlas;
      uniform vec3 uLightCol, uAmbCol, uFogCol, uSunDir;
      uniform float uFogDens, uWetness, uNight;
      varying vec2 vUv;
      varying float vH, vDist;
      varying vec3 vWorld;
      void main() {
        vec4 tex = texture2D(tAtlas, vUv);
        if (tex.a < 0.36) discard;
        vec3 col = tex.rgb * (uAmbCol * mix(0.80, 0.42, uNight) + uLightCol * 0.56) * mix(0.76, 1.08, vH) * mix(1.0, 0.34, uNight);
        col *= mix(1.0, 0.84, uWetness);
        vec3 V = normalize(cameraPosition - vWorld);
        float backLit = pow(max(dot(-V, normalize(uSunDir)), 0.0001), 3.0) * vH;
        col += uLightCol * vec3(0.24, 0.34, 0.14) * backLit * 0.25;
        float fogF = 1.0 - exp(-pow(vDist * uFogDens, 2.0));
        col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`
  });

  const mesh = new THREE.InstancedMesh(g, mat, MAX);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let tries = 0;
  while (placed < MAX && tries < MAX * 8) {
    tries++;
    const x = (rnd() - 0.5) * (WORLD_SIZE - 16);
    const z = (rnd() - 0.5) * (WORLD_SIZE - 16);
    if (!world.isGrass(x, z)) continue;
    if (world.physics.topAt(x, z) > 0) continue;
    dummy.position.set(x, -0.015, z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    const s = 0.65 + rnd() * 0.72;
    dummy.scale.set(s, s * (0.75 + rnd() * 0.45), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  mesh.count = placed;
  mesh.frustumCulled = false;
  mesh.userData.aoSkip = true;
  scene.add(mesh);
  return mesh;
}
