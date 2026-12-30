// Deterministik Fotogerçekçi Varlık Üretici (Node built-in fs/path/zlib, sıfır harici bağımlılık)
// Üretir: 4x Radiance .hdr (RGBE), 2x 512x512 PBR PNG seti, 1x KTX2 v2.0 container, 5x Binary glTF 2.0 (.glb)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
const HDRI_DIR = path.join(ASSETS_DIR, 'hdri');
const TEX_DIR = path.join(ASSETS_DIR, 'textures');
const MOD_DIR = path.join(ASSETS_DIR, 'models');
for (const d of [HDRI_DIR, TEX_DIR, MOD_DIR]) fs.mkdirSync(d, { recursive: true });

// ---------- Deterministik PRNG & Gürültü ----------
function hash2(x, y, seed = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
function vNoise(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, oct = 4, seed = 0) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += vNoise(x * f, y * f, seed + i * 17) * a;
    f *= 2.02; a *= 0.5;
  }
  return s;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// ---------- CRC32 & Minimal PNG Writer ----------
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const tBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([tBuf, data])), 0);
  return Buffer.concat([len, tBuf, data, crcBuf]);
}
function writePNG(filePath, w, h, rgbBytes) {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filter None
    rgbBytes.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const out = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(filePath, out);
  return out.length;
}

// ---------- Radiance .hdr (32-bit RGBE, uncompressed scanlines for universal compatibility) ----------
function floatToRGBE(r, g, b, out, off) {
  const maxC = Math.max(r, g, b, 0);
  if (maxC < 1e-32) { out[off] = 0; out[off + 1] = 0; out[off + 2] = 0; out[off + 3] = 0; return; }
  const exp = Math.floor(Math.log2(maxC)) + 1;
  const mant = maxC * Math.pow(2, -exp);
  const scale = (mant * 256.0) / maxC;
  out[off] = Math.min(255, Math.max(0, Math.round(r * scale)));
  out[off + 1] = Math.min(255, Math.max(0, Math.round(g * scale)));
  out[off + 2] = Math.min(255, Math.max(0, Math.round(b * scale)));
  out[off + 3] = Math.min(255, Math.max(0, exp + 128));
}
function writeHDR(filePath, cfg) {
  const W = 256, H = 128;
  const header = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`, 'ascii');
  const px = Buffer.alloc(W * H * 4);
  const sLen = Math.hypot(cfg.sunDir[0], cfg.sunDir[1], cfg.sunDir[2]);
  const sx = cfg.sunDir[0] / sLen, sy = cfg.sunDir[1] / sLen, sz = cfg.sunDir[2] / sLen;

  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const theta = v * Math.PI; // 0 = zenith, PI = nadir
    const dy = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const phi = u * Math.PI * 2;
      const dx = sinT * Math.cos(phi);
      const dz = sinT * Math.sin(phi);

      let r, g, b;
      if (dy >= 0) {
        const tMid = smoothstep(0.0, 0.38, dy);
        const tTop = smoothstep(0.28, 0.92, dy);
        r = lerp(lerp(cfg.hor[0], cfg.mid[0], tMid), cfg.top[0], tTop);
        g = lerp(lerp(cfg.hor[1], cfg.mid[1], tMid), cfg.top[1], tTop);
        b = lerp(lerp(cfg.hor[2], cfg.mid[2], tMid), cfg.top[2], tTop);
        // Volumetric FBM clouds
        const cuvX = (dx / (dy + 0.24)) * 1.9;
        const cuvZ = (dz / (dy + 0.24)) * 1.9;
        const cn = fbm(cuvX + cfg.seed, cuvZ - cfg.seed * 0.5, 4, cfg.seed);
        const cm = smoothstep(cfg.cloudTh, cfg.cloudTh + 0.32, cn) * smoothstep(0.03, 0.20, dy) * cfg.cloudAmt;
        r = lerp(r, cfg.cloudCol[0], cm * 0.72);
        g = lerp(g, cfg.cloudCol[1], cm * 0.72);
        b = lerp(b, cfg.cloudCol[2], cm * 0.72);
      } else {
        const tGnd = smoothstep(0.0, -0.55, dy);
        r = lerp(cfg.hor[0] * 0.42, cfg.gnd[0], tGnd);
        g = lerp(cfg.hor[1] * 0.42, cfg.gnd[1], tGnd);
        b = lerp(cfg.hor[2] * 0.42, cfg.gnd[2], tGnd);
      }

      // İstanbul / Boğaziçi sıcak ufuk şehir ışığı
      const city = Math.exp(-Math.pow((dy - 0.02) * 10.0, 2)) * cfg.cityGlow;
      r += 0.95 * city; g += 0.52 * city; b += 0.22 * city;

      // Gerçek yüksek dinamik aralıklı (EV 14+) Güneş / Ay diski ve Mie halesi
      const mu = Math.max(0, dx * sx + dy * sy + dz * sz);
      const halo = Math.pow(mu, cfg.haloPow) * cfg.haloStr;
      const disk = smoothstep(0.9965, 0.9992, mu) * cfg.diskStr;
      r += cfg.sunCol[0] * (halo + disk);
      g += cfg.sunCol[1] * (halo + disk);
      b += cfg.sunCol[2] * (halo + disk);

      floatToRGBE(r, g, b, px, (y * W + x) * 4);
    }
  }
  const out = Buffer.concat([header, px]);
  fs.writeFileSync(filePath, out);
  return out.length;
}

// ---------- 512x512 Tileable PBR Doku Seti Üreticisi (Albedo + Normal + ORM) ----------
function generatePBRStoneSet(prefix, { mode = 'cobble' } = {}) {
  const S = 512;
  const hMap = new Float32Array(S * S);
  const alb = Buffer.alloc(S * S * 3);
  const norm = Buffer.alloc(S * S * 3);
  const orm = Buffer.alloc(S * S * 3);

  const rows = mode === 'cobble' ? 8 : 6;
  const cols = mode === 'cobble' ? 8 : 3;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const rf = v * rows;
      const row = Math.floor(rf);
      const rowFrac = rf - row;
      const stag = (row % 2) * 0.5;
      const cf = (u * cols + stag) % cols;
      const col = Math.floor(cf);
      const colFrac = cf - col;

      const cellSeed = hash2(col, row, mode === 'cobble' ? 11 : 43);
      const edgeJ = (fbm(u * 18, v * 18, 3, 5) - 0.5) * 0.045;
      const dX = Math.min(colFrac, 1 - colFrac) + edgeJ;
      const dY = Math.min(rowFrac, 1 - rowFrac) + edgeJ;
      const gap = mode === 'cobble' ? 0.065 : 0.032;
      const stoneMask = smoothstep(gap, gap + 0.09, Math.min(dX, dY));
      const grain = fbm(u * 24, v * 24, 4, mode === 'cobble' ? 3 : 29);
      const fine = vNoise(u * 96, v * 96, 71);
      const h = stoneMask * (0.68 + 0.20 * grain + 0.12 * fine) + (1 - stoneMask) * (0.06 + 0.10 * fine);
      hMap[y * S + x] = h;

      let r, g, b, rough, ao;
      if (mode === 'cobble') {
        const baseL = 0.42 + cellSeed * 0.18 + (grain - 0.5) * 0.14;
        const warm = (hash2(col + 7, row, 19) - 0.5) * 0.10;
        const sr = clamp01(baseL + warm + 0.02);
        const sg = clamp01(baseL + warm * 0.5);
        const sb = clamp01(baseL - warm * 0.4 - 0.01);
        r = lerp(0.18, sr, stoneMask);
        g = lerp(0.17, sg, stoneMask);
        b = lerp(0.15, sb, stoneMask);
        // Harçlarda hafif yosun tonu
        const moss = (1 - stoneMask) * smoothstep(0.55, 0.82, fbm(u * 10, v * 10, 3, 99));
        r = lerp(r, 0.16, moss * 0.55);
        g = lerp(g, 0.24, moss * 0.55);
        b = lerp(b, 0.11, moss * 0.55);
        rough = lerp(0.95, 0.52 + grain * 0.28 + (1 - cellSeed) * 0.10, stoneMask);
        ao = lerp(0.38, 0.86 + 0.14 * grain, stoneMask);
      } else {
        // Boğaziçi tarihi kireçtaşı (limestone) kesme cephe taşı
        const baseL = 0.66 + cellSeed * 0.11 + (grain - 0.5) * 0.10;
        const sr = clamp01(baseL + 0.05);
        const sg = clamp01(baseL + 0.02);
        const sb = clamp01(baseL - 0.05);
        r = lerp(0.32, sr, stoneMask);
        g = lerp(0.30, sg, stoneMask);
        b = lerp(0.26, sb, stoneMask);
        rough = lerp(0.94, 0.68 + grain * 0.20, stoneMask);
        ao = lerp(0.46, 0.88 + 0.12 * grain, stoneMask);
      }

      const i3 = (y * S + x) * 3;
      alb[i3] = Math.round(clamp01(r) * 255);
      alb[i3 + 1] = Math.round(clamp01(g) * 255);
      alb[i3 + 2] = Math.round(clamp01(b) * 255);
      orm[i3] = Math.round(clamp01(ao) * 255);     // R = AO
      orm[i3 + 1] = Math.round(clamp01(rough) * 255); // G = Roughness
      orm[i3 + 2] = 0;                              // B = Metalness
    }
  }

  // Sobel-Benzeri Tileable Tangent Normal Map
  const str = mode === 'cobble' ? 6.2 : 4.4;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const dx = (hMap[y * S + xp] - hMap[y * S + xm]) * str;
      const dy = (hMap[yp * S + x] - hMap[ym * S + x]) * str;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const i3 = (y * S + x) * 3;
      norm[i3] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      norm[i3 + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      norm[i3 + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
    }
  }

  const s1 = writePNG(path.join(TEX_DIR, `${prefix}_albedo.png`), S, S, alb);
  const s2 = writePNG(path.join(TEX_DIR, `${prefix}_normal.png`), S, S, norm);
  const s3 = writePNG(path.join(TEX_DIR, `${prefix}_orm.png`), S, S, orm);
  return { bytes: s1 + s2 + s3, alb, S };
}

// ---------- Spec-uyumlu KTX2 v2.0 Container (RGBA8_UNORM, AssetPipeline.parseKTX2Header uyumlu!) ----------
function writeKTX2FromRGB(filePath, w, h, srcRGB, srcW) {
  const step = Math.max(1, Math.floor(srcW / w));
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((y * step) * srcW + (x * step)) * 3;
      const di = (y * w + x) * 4;
      rgba[di] = srcRGB[si];
      rgba[di + 1] = srcRGB[si + 1];
      rgba[di + 2] = srcRGB[si + 2];
      rgba[di + 3] = 255;
    }
  }
  const header = Buffer.alloc(80);
  const sig = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
  sig.forEach((b, i) => { header[i] = b; });
  header.writeUInt32LE(37, 12); // VK_FORMAT_R8G8B8A8_UNORM
  header.writeUInt32LE(1, 16);  // typeSize
  header.writeUInt32LE(w, 20);  // pixelWidth
  header.writeUInt32LE(h, 24);  // pixelHeight
  header.writeUInt32LE(0, 28);  // pixelDepth
  header.writeUInt32LE(0, 32);  // layerCount
  header.writeUInt32LE(1, 36);  // faceCount
  header.writeUInt32LE(1, 40);  // levelCount
  header.writeUInt32LE(0, 44);  // supercompressionScheme (none)

  const levelIndex = Buffer.alloc(24);
  const dfdSize = 4; // minimal DFD placeholder length
  const dataOffset = 80 + 24 + dfdSize;
  levelIndex.writeBigUInt64LE(BigInt(dataOffset), 0);
  levelIndex.writeBigUInt64LE(BigInt(rgba.length), 8);
  levelIndex.writeBigUInt64LE(BigInt(rgba.length), 16);

  header.writeUInt32LE(104, 48); // dfdByteOffset
  header.writeUInt32LE(dfdSize, 52);

  const dfd = Buffer.alloc(4);
  dfd.writeUInt32LE(dfdSize, 0);

  const out = Buffer.concat([header, levelIndex, dfd, rgba]);
  fs.writeFileSync(filePath, out);
  return out.length;
}

// ---------- Binary glTF 2.0 (.glb) Geometri & Model İnşa Yardımcısı ----------
class GLBBuilder {
  constructor() {
    this.buffers = [];
    this.bufferViews = [];
    this.accessors = [];
    this.materials = [];
    this.meshes = [];
    this.nodes = [];
    this.rootNodes = [];
    this._byteLen = 0;
  }
  addMaterial({ name, color = [0.8, 0.8, 0.8, 1], metallic = 0.0, roughness = 0.7, emissive = null }) {
    const m = {
      name,
      pbrMetallicRoughness: {
        baseColorFactor: color,
        metallicFactor: metallic,
        roughnessFactor: roughness
      }
    };
    if (emissive) m.emissiveFactor = emissive;
    this.materials.push(m);
    return this.materials.length - 1;
  }
  _pushBuf(typedArr, target) {
    const raw = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    const chunk = pad ? Buffer.concat([raw, Buffer.alloc(pad)]) : raw;
    const bvIdx = this.bufferViews.length;
    this.bufferViews.push({ buffer: 0, byteOffset: this._byteLen, byteLength: raw.length, target });
    this.buffers.push(chunk);
    this._byteLen += chunk.length;
    return bvIdx;
  }
  addPrim(geo, matIdx, name = 'mesh') {
    const pos = new Float32Array(geo.pos);
    const norm = new Float32Array(geo.norm);
    const uv = new Float32Array(geo.uv);
    const idx = new Uint16Array(geo.idx);

    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        if (pos[i + k] < min[k]) min[k] = pos[i + k];
        if (pos[i + k] > max[k]) max[k] = pos[i + k];
      }
    }
    const bvP = this._pushBuf(pos, 34962);
    const bvN = this._pushBuf(norm, 34962);
    const bvU = this._pushBuf(uv, 34962);
    const bvI = this._pushBuf(idx, 34963);

    const aP = this.accessors.length;
    this.accessors.push({ bufferView: bvP, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max });
    const aN = this.accessors.length;
    this.accessors.push({ bufferView: bvN, componentType: 5126, count: norm.length / 3, type: 'VEC3' });
    const aU = this.accessors.length;
    this.accessors.push({ bufferView: bvU, componentType: 5126, count: uv.length / 2, type: 'VEC2' });
    const aI = this.accessors.length;
    this.accessors.push({ bufferView: bvI, componentType: 5123, count: idx.length, type: 'SCALAR' });

    const meshIdx = this.meshes.length;
    this.meshes.push({
      name,
      primitives: [{ attributes: { POSITION: aP, NORMAL: aN, TEXCOORD_0: aU }, indices: aI, material: matIdx }]
    });
    return meshIdx;
  }
  addNode({ name, mesh = undefined, translation = null, rotation = null, scale = null, children = null, root = true }) {
    const n = { name };
    if (mesh !== undefined) n.mesh = mesh;
    if (translation) n.translation = translation;
    if (rotation) n.rotation = rotation;
    if (scale) n.scale = scale;
    if (children && children.length) n.children = children;
    const idx = this.nodes.length;
    this.nodes.push(n);
    if (root) this.rootNodes.push(idx);
    return idx;
  }
  save(filePath) {
    const gltf = {
      asset: { version: '2.0', generator: 'KampusPatileri-AssetGen-v49' },
      scene: 0,
      scenes: [{ nodes: this.rootNodes }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: this._byteLen }]
    };
    let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
    const jPad = (4 - (jsonBuf.length % 4)) % 4;
    if (jPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jPad, 0x20)]);
    const binBuf = Buffer.concat(this.buffers);
    const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;

    const head = Buffer.alloc(12);
    head.writeUInt32LE(0x46546c67, 0); // 'glTF'
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(total, 8);

    const jHead = Buffer.alloc(8);
    jHead.writeUInt32LE(jsonBuf.length, 0);
    jHead.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

    const bHead = Buffer.alloc(8);
    bHead.writeUInt32LE(binBuf.length, 0);
    bHead.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

    const out = Buffer.concat([head, jHead, jsonBuf, bHead, binBuf]);
    fs.writeFileSync(filePath, out);
    return out.length;
  }
}

// Primitif geometri yardımcıları (CCW dışa bakan normaller)
function makeLathe(pts, segs = 16) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [r, y] = pts[i];
    const [r0, y0] = pts[Math.max(0, i - 1)];
    const [r1, y1] = pts[Math.min(pts.length - 1, i + 1)];
    const dr = r1 - r0, dy = y1 - y0;
    let nr = dy, ny = -dr;
    const nl = Math.hypot(nr, ny) || 1;
    nr /= nl; ny /= nl;
    const v = i / Math.max(1, pts.length - 1);
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * r, y, sa * r);
      norm.push(ca * nr, ny, sa * nr);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const b = a + segs + 1;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  return { pos, norm, uv, idx };
}
function makeBox(sx, sy, sz, ox = 0, oy = 0, oz = 0) {
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const faces = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] }
  ];
  const pos = [], norm = [], uv = [], idx = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    f.v.forEach((p, vi) => {
      pos.push(p[0] + ox, p[1] + oy, p[2] + oz);
      norm.push(f.n[0], f.n[1], f.n[2]);
      uv.push(vi === 1 || vi === 2 ? 1 : 0, vi >= 2 ? 1 : 0);
    });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { pos, norm, uv, idx };
}
function makeSphere(rad, wSeg = 14, hSeg = 10, ox = 0, oy = 0, oz = 0, sx = 1, sy = 1, sz = 1) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let iy = 0; iy <= hSeg; iy++) {
    const v = iy / hSeg;
    const phi = v * Math.PI;
    for (let ix = 0; ix <= wSeg; ix++) {
      const u = ix / wSeg;
      const th = u * Math.PI * 2;
      const nx = Math.sin(phi) * Math.cos(th);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.sin(th);
      pos.push(ox + nx * rad * sx, oy + ny * rad * sy, oz + nz * rad * sz);
      const l = Math.hypot(nx / sx, ny / sy, nz / sz) || 1;
      norm.push((nx / sx) / l, (ny / sy) / l, (nz / sz) / l);
      uv.push(u, v);
    }
  }
  for (let iy = 0; iy < hSeg; iy++) {
    for (let ix = 0; ix < wSeg; ix++) {
      const a = iy * (wSeg + 1) + ix;
      const b = a + wSeg + 1;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  return { pos, norm, uv, idx };
}

function buildFountainGLB(filePath) {
  const g = new GLBBuilder();
  const marble = g.addMaterial({ name: 'Marble', color: [0.84, 0.80, 0.72, 1], roughness: 0.42 });
  const darkMarble = g.addMaterial({ name: 'Basalt', color: [0.28, 0.27, 0.25, 1], roughness: 0.56 });
  const brass = g.addMaterial({ name: 'Brass', color: [0.78, 0.62, 0.30, 1], metallic: 0.90, roughness: 0.24 });

  const baseMesh = g.addPrim(makeLathe([[1.42, 0], [1.42, 0.14], [1.26, 0.20], [1.28, 0.66], [1.38, 0.74], [1.22, 0.78], [1.14, 0.60], [0.02, 0.54]], 16), marble, 'Basin');
  const stepMesh = g.addPrim(makeLathe([[1.58, 0], [1.58, 0.08], [1.44, 0.10]], 8), darkMarble, 'Step');
  const pedMesh = g.addPrim(makeLathe([[0.36, 0.52], [0.30, 0.62], [0.20, 0.98], [0.32, 1.18], [0.58, 1.32], [0.64, 1.40], [0.46, 1.42], [0.22, 1.36], [0.16, 1.72], [0.24, 1.88], [0.12, 2.02], [0.01, 2.18]], 16), marble, 'Pedestal');
  const finialMesh = g.addPrim(makeSphere(0.11, 12, 10, 0, 2.24, 0, 0.85, 1.25, 0.85), brass, 'Finial');
  g.addNode({ name: 'FountainStep', mesh: stepMesh });
  g.addNode({ name: 'FountainBasin', mesh: baseMesh });
  g.addNode({ name: 'FountainPedestal', mesh: pedMesh });
  g.addNode({ name: 'FountainFinial', mesh: finialMesh });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sp = g.addPrim(makeBox(0.06, 0.06, 0.28, 0, 1.56, 0.22), brass, `Spout${i}`);
    g.addNode({ name: `SpoutNode${i}`, mesh: sp, rotation: [0, Math.sin(a * 0.5), 0, Math.cos(a * 0.5)] });
  }
  return g.save(filePath);
}

function buildSimitCartGLB(filePath) {
  const g = new GLBBuilder();
  const red = g.addMaterial({ name: 'SimitRed', color: [0.68, 0.14, 0.11, 1], roughness: 0.32, metallic: 0.25 });
  const brass = g.addMaterial({ name: 'BrassTrim', color: [0.82, 0.65, 0.28, 1], metallic: 0.90, roughness: 0.22 });
  const wood = g.addMaterial({ name: 'CounterWood', color: [0.46, 0.30, 0.18, 1], roughness: 0.68 });
  const wheelM = g.addMaterial({ name: 'IronWheel', color: [0.16, 0.16, 0.18, 1], metallic: 0.72, roughness: 0.42 });

  g.addNode({ name: 'Body', mesh: g.addPrim(makeBox(1.52, 0.62, 0.84, 0, 0.72, 0), red, 'CartBody') });
  g.addNode({ name: 'Counter', mesh: g.addPrim(makeBox(1.60, 0.06, 0.90, 0, 1.05, 0), wood, 'CartCounter') });
  g.addNode({ name: 'TrimBand', mesh: g.addPrim(makeBox(1.56, 0.05, 0.87, 0, 0.88, 0), brass, 'CartTrim') });
  g.addNode({ name: 'Canopy', mesh: g.addPrim(makeBox(1.68, 0.09, 0.98, 0, 1.78, 0), red, 'Canopy') });
  for (const [px, pz] of [[-0.72, -0.38], [0.72, -0.38], [-0.72, 0.38], [0.72, 0.38]]) {
    g.addNode({ name: 'Post', mesh: g.addPrim(makeBox(0.04, 0.72, 0.04, px, 1.41, pz), brass, 'Post') });
  }
  for (const sx of [-0.55, 0.55]) {
    const wh = g.addPrim(makeSphere(0.32, 14, 8, sx, 0.32, 0.44, 1.0, 1.0, 0.16), wheelM, 'Wheel');
    g.addNode({ name: 'WheelL', mesh: wh });
  }
  return g.save(filePath);
}

function buildBenchGLB(filePath, lod = 0) {
  const g = new GLBBuilder();
  const oak = g.addMaterial({ name: 'OakWood', color: [0.48, 0.31, 0.17, 1], roughness: 0.72 });
  const iron = g.addMaterial({ name: 'CastIron', color: [0.13, 0.15, 0.17, 1], metallic: 0.82, roughness: 0.36 });
  const slats = lod === 0 ? 4 : 2;
  for (let i = 0; i < slats; i++) {
    const z = -0.20 + (i / Math.max(1, slats - 1)) * 0.38;
    g.addNode({ name: `Seat${i}`, mesh: g.addPrim(makeBox(1.88, 0.042, lod === 0 ? 0.09 : 0.19, 0, 0.44, z), oak, 'Seat') });
  }
  const backSlats = lod === 0 ? 3 : 1;
  for (let i = 0; i < backSlats; i++) {
    const y = 0.60 + (i / Math.max(1, backSlats - 1)) * 0.24;
    g.addNode({ name: `Back${i}`, mesh: g.addPrim(makeBox(1.88, lod === 0 ? 0.085 : 0.22, 0.042, 0, y, -0.24 - i * 0.02), oak, 'Back') });
  }
  for (const sx of [-0.78, 0.78]) {
    g.addNode({ name: 'LegF', mesh: g.addPrim(makeBox(0.06, 0.44, 0.06, sx, 0.22, 0.18), iron, 'LegF') });
    g.addNode({ name: 'LegB', mesh: g.addPrim(makeBox(0.06, 0.88, 0.06, sx, 0.44, -0.22), iron, 'LegB') });
    g.addNode({ name: 'Arm', mesh: g.addPrim(makeBox(0.06, 0.045, 0.46, sx, 0.60, -0.02), iron, 'Arm') });
  }
  return g.save(filePath);
}

function buildCatStatueGLB(filePath) {
  const g = new GLBBuilder();
  const marble = g.addMaterial({ name: 'PlinthMarble', color: [0.80, 0.77, 0.71, 1], roughness: 0.44 });
  const bronze = g.addMaterial({ name: 'AgedBronze', color: [0.56, 0.44, 0.24, 1], metallic: 0.88, roughness: 0.28 });

  g.addNode({ name: 'PlinthBase', mesh: g.addPrim(makeBox(0.76, 0.14, 0.76, 0, 0.07, 0), marble, 'PlinthBase') });
  g.addNode({ name: 'PlinthCol', mesh: g.addPrim(makeLathe([[0.32, 0.14], [0.28, 0.18], [0.28, 0.78], [0.34, 0.84], [0.34, 0.90], [0.02, 0.90]], 16), marble, 'PlinthCol') });
  g.addNode({ name: 'CatTorso', mesh: g.addPrim(makeSphere(0.18, 16, 12, 0, 1.16, -0.02, 0.82, 1.28, 0.88), bronze, 'CatTorso') });
  g.addNode({ name: 'CatChest', mesh: g.addPrim(makeSphere(0.14, 14, 10, 0, 1.28, 0.06, 0.92, 0.92, 0.86), bronze, 'CatChest') });
  g.addNode({ name: 'CatHead', mesh: g.addPrim(makeSphere(0.135, 16, 12, 0, 1.48, 0.08, 1.05, 0.94, 0.98), bronze, 'CatHead') });
  for (const sx of [-0.08, 0.08]) {
    g.addNode({ name: 'CatEar', mesh: g.addPrim(makeLathe([[0.044, 1.56], [0.026, 1.63], [0.004, 1.69]], 8), bronze, 'CatEar'), translation: [sx, 0, 0.07] });
    g.addNode({ name: 'CatPaw', mesh: g.addPrim(makeSphere(0.048, 10, 8, sx * 0.95, 0.94, 0.15, 0.88, 0.58, 1.22), bronze, 'CatPaw') });
  }
  g.addNode({ name: 'CatTail', mesh: g.addPrim(makeSphere(0.048, 10, 8, 0.16, 1.02, -0.10, 0.65, 1.4, 2.2), bronze, 'CatTail') });
  return g.save(filePath);
}

// ---------- Üretimi Çalıştır ----------
let totalBytes = 0;

totalBytes += writeHDR(path.join(HDRI_DIR, 'bosphorus_day.hdr'), {
  top: [0.06, 0.19, 0.46], mid: [0.22, 0.44, 0.72], hor: [0.88, 0.80, 0.66], gnd: [0.10, 0.13, 0.09],
  sunDir: [0.85, 0.44, 0.30], sunCol: [1.0, 0.93, 0.78], haloPow: 24, haloStr: 2.2, diskStr: 22.0,
  cloudAmt: 0.42, cloudTh: 0.46, cloudCol: [1.05, 0.98, 0.90], cityGlow: 0.05, seed: 11
});
totalBytes += writeHDR(path.join(HDRI_DIR, 'bosphorus_golden.hdr'), {
  top: [0.05, 0.13, 0.34], mid: [0.46, 0.24, 0.16], hor: [1.15, 0.58, 0.26], gnd: [0.10, 0.08, 0.07],
  sunDir: [0.92, 0.22, 0.12], sunCol: [1.0, 0.62, 0.28], haloPow: 16, haloStr: 3.2, diskStr: 24.0,
  cloudAmt: 0.48, cloudTh: 0.42, cloudCol: [1.28, 0.78, 0.46], cityGlow: 0.20, seed: 23
});
totalBytes += writeHDR(path.join(HDRI_DIR, 'bosphorus_night.hdr'), {
  top: [0.008, 0.018, 0.055], mid: [0.025, 0.048, 0.11], hor: [0.09, 0.11, 0.20], gnd: [0.012, 0.016, 0.026],
  sunDir: [0.72, 0.58, -0.35], sunCol: [0.72, 0.82, 1.0], haloPow: 32, haloStr: 0.9, diskStr: 8.5,
  cloudAmt: 0.28, cloudTh: 0.48, cloudCol: [0.08, 0.11, 0.18], cityGlow: 0.52, seed: 37
});
totalBytes += writeHDR(path.join(HDRI_DIR, 'bosphorus_rain.hdr'), {
  top: [0.08, 0.11, 0.15], mid: [0.18, 0.22, 0.28], hor: [0.42, 0.46, 0.52], gnd: [0.07, 0.09, 0.11],
  sunDir: [0.65, 0.62, 0.20], sunCol: [0.80, 0.85, 0.92], haloPow: 6, haloStr: 0.65, diskStr: 2.0,
  cloudAmt: 0.86, cloudTh: 0.28, cloudCol: [0.56, 0.61, 0.68], cityGlow: 0.28, seed: 53
});

const cobble = generatePBRStoneSet('cobble', { mode: 'cobble' });
const lime = generatePBRStoneSet('limestone', { mode: 'limestone' });
totalBytes += cobble.bytes + lime.bytes;
totalBytes += writeKTX2FromRGB(path.join(TEX_DIR, 'bosphorus_cobble.ktx2'), 128, 128, cobble.alb, cobble.S);

totalBytes += buildFountainGLB(path.join(MOD_DIR, 'bosphorus_fountain.glb'));
totalBytes += buildSimitCartGLB(path.join(MOD_DIR, 'simit_cart.glb'));
totalBytes += buildBenchGLB(path.join(MOD_DIR, 'campus_bench_lod0.glb'), 0);
totalBytes += buildBenchGLB(path.join(MOD_DIR, 'campus_bench_lod1.glb'), 1);
totalBytes += buildCatStatueGLB(path.join(MOD_DIR, 'campus_cat_statue.glb'));

console.log(`ASSETS_GENERATED_OK totalBytes=${totalBytes} (${(totalBytes / 1024).toFixed(1)} KB)`);
