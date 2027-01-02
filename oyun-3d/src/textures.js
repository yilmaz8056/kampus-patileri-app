// Fotogerçekçi Prosedürel PBR Doku Üreticisi: Albedo + Tangent-Space Normal + Roughness + Emissive + Botanik Yaprak + İris
import * as THREE from '../vendor/three/build/three.module.min.js';

if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii = 0) {
    const arr = Array.isArray(radii) ? radii : [radii];
    const tl = Math.max(0, Number(arr[0]) || 0);
    const tr = Math.max(0, Number(arr[1] ?? tl) || 0);
    const br = Math.max(0, Number(arr[2] ?? tl) || 0);
    const bl = Math.max(0, Number(arr[3] ?? tr) || 0);
    const lim = Math.min(Math.abs(w), Math.abs(h)) / 2;
    const r0 = Math.min(tl, lim), r1 = Math.min(tr, lim), r2 = Math.min(br, lim), r3 = Math.min(bl, lim);
    this.moveTo(x + r0, y);
    this.lineTo(x + w - r1, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r1);
    this.lineTo(x + w, y + h - r2);
    this.quadraticCurveTo(x + w, y + h, x + w - r2, y + h);
    this.lineTo(x + r3, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r3);
    this.lineTo(x, y + r0);
    this.quadraticCurveTo(x, y, x + r0, y);
    this.closePath();
    return this;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(canvas, { repeat = null, srgb = true, aniso = 12, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  t.needsUpdate = true;
  return t;
}

export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color('#ffffff'), amt);
  else c.lerp(new THREE.Color('#000000'), -amt);
  return '#' + c.getHexString();
}

// GERÇEK Tangent-Space Normal Map (Sobel gradyanı — yüzeylere gerçek 3B ışık derinliği!)
export function normalFromCanvas(src, { repeat = null, strength = 2.6, invert = false } = {}) {
  const w = src.width, h = src.height;
  const ctx = src.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const l = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
    lum[i] = invert ? 1 - l : l;
  }
  const out = makeCanvas(w, h), octx = out.getContext('2d');
  const oimg = octx.createImageData(w, h), od = oimg.data;
  const at = (x, y) => lum[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l = at(x - 1, y), r = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = ((tr + 2 * r + br) - (tl + 2 * l + bl)) * strength;
      const dy = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invL = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      od[idx] = Math.round((-dx * invL * 0.5 + 0.5) * 255);
      od[idx + 1] = Math.round((dy * invL * 0.5 + 0.5) * 255);
      od[idx + 2] = Math.round((dz * invL * 0.5 + 0.5) * 255);
      od[idx + 3] = 255;
    }
  }
  octx.putImageData(oimg, 0, 0);
  return canvasTexture(out, { repeat, srgb: false, aniso: 8 });
}

export function bumpFromCanvas(src, { repeat = null, contrast = 1.6, invert = false } = {}) {
  const w = src.width, h = src.height;
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    l = (l - 0.5) * contrast + 0.5;
    if (invert) l = 1 - l;
    const v = Math.max(0, Math.min(255, Math.round(l * 255)));
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(c, { repeat, srgb: false, aniso: 6 });
}

export function roughnessFromCanvas(src, { repeat = null, min = 0.42, max = 0.96, invert = true } = {}) {
  const w = src.width, h = src.height;
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    if (invert) l = 1 - l;
    const v = Math.max(0, Math.min(255, Math.round((min + l * (max - min)) * 255)));
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(c, { repeat, srgb: false, aniso: 6 });
}

function speckle(ctx, w, h, count, colors, rnd, sizeMin = 1, sizeMax = 3, alpha = 0.25) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + rnd() * 0.6);
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    const s = sizeMin + rnd() * (sizeMax - sizeMin);
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

// ---------- Doğal Gerçekçi Mimari Yüzeyler (1024px Granit/Küfeki) ----------
export function stoneTileTexture() {
  const S = 1024, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(11);
  // Gerçekçi Boğaziçi kesme granit/küfeki taşı derzleri (zengin çok tonlu + derin pah + yosun)
  ctx.fillStyle = '#3f3d37'; ctx.fillRect(0, 0, S, S);
  const rows = 12;
  const rh = S / rows;
  const palettes = ['#9e9688', '#8f8b84', '#a79b89', '#83817c', '#988f82', '#7e7d79'];
  for (let y = 0; y < rows; y++) {
    let x = (y % 2) * -48;
    while (x < S) {
      const w = 68 + r() * 64;
      const pick = palettes[(r() * palettes.length) | 0];
      const base = shade(pick, (r() - 0.5) * 0.16);
      const g = ctx.createLinearGradient(x, y * rh, x + w, (y + 1) * rh);
      g.addColorStop(0, shade(base, 0.08));
      g.addColorStop(0.55, base);
      g.addColorStop(1, shade(base, -0.09));
      ctx.fillStyle = g;
      ctx.fillRect(x + 3.2, y * rh + 3.2, w - 6.4, rh - 6.4);
      // Derin pah: üst/sol sıcak aydınlık, alt/sağ gölge
      ctx.strokeStyle = 'rgba(255,248,234,0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y * rh + rh - 5);
      ctx.lineTo(x + 4, y * rh + 4);
      ctx.lineTo(x + w - 5, y * rh + 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(24,22,18,0.28)';
      ctx.beginPath();
      ctx.moveTo(x + w - 4, y * rh + 5);
      ctx.lineTo(x + w - 4, y * rh + rh - 4);
      ctx.lineTo(x + 5, y * rh + rh - 4);
      ctx.stroke();
      // İnce taş damarları
      if (r() < 0.38) {
        ctx.strokeStyle = 'rgba(255,250,242,0.08)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x + 8 + r() * 14, y * rh + 10 + r() * 20);
        ctx.lineTo(x + w - 8 - r() * 14, y * rh + rh - 10 - r() * 20);
        ctx.stroke();
      }
      // Doğal yosun/toprak eskitmesi derzlerde
      if (r() < 0.28) {
        ctx.fillStyle = 'rgba(56,74,40,0.26)';
        ctx.fillRect(x + 2, y * rh + 2, w - 4, 5.5);
      }
      x += w;
    }
  }
  speckle(ctx, S, S, 32000, ['#5a554c', '#c8c2b6', '#7b7569', '#38352f', '#a69e90'], r, 1, 2.8, 0.24);
  return c;
}

export function terracottaTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(83);
  ctx.fillStyle = '#a45b3d'; ctx.fillRect(0, 0, S, S);
  // Pişmiş toprak yatay ton geçişleri + taban nemi
  const vg = ctx.createLinearGradient(0, 0, 0, S);
  vg.addColorStop(0, '#b96d49');
  vg.addColorStop(0.45, '#9d5336');
  vg.addColorStop(0.82, '#7d412b');
  vg.addColorStop(1, '#583123');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  // Hafif mineral tuz / kireç patinası
  for (let i = 0; i < 48; i++) {
    const px = r() * S, py = r() * S, rad = 12 + r() * 34;
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(232,216,196,0.16)' : 'rgba(72,34,20,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  // Çömlek çarkı ince yatay izleri
  for (let y = 0; y < S; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,220,195,0.06)' : 'rgba(40,18,10,0.08)';
    ctx.fillRect(0, y, S, 1.5);
  }
  speckle(ctx, S, S, 3500, ['#63301f', '#d9a482', '#8c492f'], r, 1, 2.2, 0.22);
  return c;
}

export function brickTexture(base = '#86422f') {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(21);
  ctx.fillStyle = '#a9a093'; ctx.fillRect(0, 0, S, S);
  const bh = 22, bw = 64;
  for (let y = 0; y < S / bh; y++) {
    for (let x = -1; x < S / bw + 1; x++) {
      const ox = (y % 2) * (bw / 2);
      const col = shade(base, (r() - 0.5) * 0.28);
      ctx.fillStyle = col;
      ctx.fillRect(x * bw + ox + 2.5, y * bh + 2.5, bw - 5, bh - 5);
      // tuğla üst kenar gölgesi
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x * bw + ox + 2.5, y * bh + bh - 4.5, bw - 5, 2);
    }
  }
  speckle(ctx, S, S, 9000, ['#1a0d08', '#d6c5b4', '#4d2114'], r, 1, 2.4, 0.16);
  return c;
}

export function woodTexture() {
  const c = makeCanvas(256, 512), ctx = c.getContext('2d'), r = mulberry32(31);
  ctx.fillStyle = '#63462e'; ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 8; i++) {
    const px = i * 32;
    const base = shade('#66472f', (r() - 0.5) * 0.22);
    ctx.fillStyle = base;
    ctx.fillRect(px + 2, 0, 29, 512);
    ctx.fillStyle = 'rgba(20,12,6,0.7)';
    ctx.fillRect(px, 0, 2.5, 512);
    // ahşap damar lifleri
    for (let k = 0; k < 22; k++) {
      ctx.strokeStyle = k % 2 ? 'rgba(32,18,8,0.28)' : 'rgba(140,104,70,0.16)';
      ctx.lineWidth = 0.8 + r() * 1.4;
      ctx.beginPath();
      const gx = px + 3 + r() * 26;
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + (r() - 0.5) * 6, 170, gx + (r() - 0.5) * 6, 340, gx, 512);
      ctx.stroke();
    }
    // budak
    if (r() < 0.4) {
      ctx.fillStyle = 'rgba(30,16,8,0.45)';
      ctx.beginPath(); ctx.ellipse(px + 10 + r() * 12, r() * 480, 3.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  return c;
}

export function roofTileTexture(base = '#8c412c') {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(41);
  ctx.fillStyle = shade(base, -0.52); ctx.fillRect(0, 0, S, S);
  const cols = 14, rows = 14, cw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x <= cols; x++) {
      const ox = (y % 2) * (cw * 0.5);
      const tx = x * cw + ox;
      const ty = y * rh;
      const col = shade(base, (r() - 0.5) * 0.28);
      // Kavisli Akdeniz kiremit alt gölge dudağı (güçlü 3B normal derinliği)
      ctx.fillStyle = 'rgba(22,8,4,0.52)';
      ctx.beginPath();
      ctx.roundRect(tx + 1.0, ty + 4, cw - 2.0, rh + 3.5, [0, 0, 11, 11]);
      ctx.fill();
      // Dikey örtüşme gölge gradyanı
      const gv = ctx.createLinearGradient(tx, ty, tx, ty + rh + 2);
      gv.addColorStop(0, shade(col, -0.36));
      gv.addColorStop(0.22, shade(col, 0.18));
      gv.addColorStop(0.78, col);
      gv.addColorStop(1, shade(col, -0.44));
      ctx.fillStyle = gv;
      ctx.beginPath();
      ctx.roundRect(tx + 1.2, ty + 1, cw - 2.4, rh + 2.5, [0, 0, 10, 10]);
      ctx.fill();
      // Yatay silindirik oluk/sırt gölgeleme (gerçek kavisli barrel-tile kabartması)
      const gh = ctx.createLinearGradient(tx + 1.2, ty, tx + cw - 1.2, ty);
      gh.addColorStop(0, 'rgba(18,7,4,0.44)');
      gh.addColorStop(0.28, 'rgba(255,222,196,0.22)');
      gh.addColorStop(0.55, 'rgba(255,232,210,0.08)');
      gh.addColorStop(0.82, 'rgba(24,10,6,0.28)');
      gh.addColorStop(1, 'rgba(14,5,3,0.52)');
      ctx.fillStyle = gh;
      ctx.beginPath();
      ctx.roundRect(tx + 1.2, ty + 1, cw - 2.4, rh + 2.5, [0, 0, 10, 10]);
      ctx.fill();
    }
  }
  speckle(ctx, S, S, 8500, ['#241009', '#d29371', '#4c5439', '#3a2216'], r, 1, 2.4, 0.18);
  return c;
}

export function asphaltTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(51);
  ctx.fillStyle = '#33363b'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    const g = ctx.createRadialGradient(r() * S, r() * S, 4, r() * S, r() * S, 60 + r() * 90);
    g.addColorStop(0, r() < 0.5 ? 'rgba(22,24,28,0.28)' : 'rgba(72,76,82,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  }
  speckle(ctx, S, S, 24000, ['#1e2024', '#4a4d54', '#63676e', '#282a2e'], r, 1, 2.2, 0.45);
  return c;
}

export function concreteTexture(base = '#b3ada1') {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(61);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 35; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(60,55,48,0.08)' : 'rgba(240,236,228,0.08)';
    ctx.fillRect(r() * S, r() * S, 30 + r() * 140, 20 + r() * 90);
  }
  speckle(ctx, S, S, 12000, [shade(base, -0.2), shade(base, 0.14)], r, 1, 2.8, 0.3);
  return c;
}

export function travertineTexture(base = '#e4dfd2') {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(83);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  // Yatay gözenekli kireçtaşı / traverten damar katmanları
  for (let i = 0; i < 64; i++) {
    const y = r() * S;
    const h = 1.5 + r() * 7;
    ctx.fillStyle = r() < 0.55 ? 'rgba(138,126,108,0.10)' : 'rgba(250,248,242,0.14)';
    ctx.fillRect(0, y, S, h);
  }
  // 8 sıra yontulmuş kesme taş derzleri + hafif dikey yağmur patinası
  const rows = 8, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    const ry = y * rh;
    ctx.fillStyle = shade(base, (r() - 0.5) * 0.06);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, ry + 2, S, rh - 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(115,104,88,0.22)';
    ctx.fillRect(0, ry, S, 2.2);
    ctx.fillStyle = 'rgba(255,253,248,0.24)';
    ctx.fillRect(0, ry + 2.2, S, 1.5);
    const cols = 4, cw = S / cols, ox = (y % 2) * (cw * 0.5);
    for (let x = -1; x <= cols; x++) {
      const vx = x * cw + ox;
      ctx.fillStyle = 'rgba(115,104,88,0.16)';
      ctx.fillRect(vx, ry, 1.8, rh);
    }
  }
  for (let i = 0; i < 24; i++) {
    const px = r() * S, pw = 6 + r() * 20;
    const pg = ctx.createLinearGradient(px, 0, px, S);
    pg.addColorStop(0, 'rgba(92,84,70,0.08)');
    pg.addColorStop(0.5, 'rgba(92,84,70,0.02)');
    pg.addColorStop(1, 'rgba(92,84,70,0.10)');
    ctx.fillStyle = pg;
    ctx.fillRect(px, 0, pw, S);
  }
  // İnce mineral gözenekler
  speckle(ctx, S, S, 10000, ['#9e9584', '#f4f1ea', '#b8ae9c'], r, 1, 2.2, 0.24);
  return c;
}

export function hedgeTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(71);
  ctx.fillStyle = '#1b3119'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = shade('#2d4f27', (r() - 0.48) * 0.55);
    ctx.beginPath();
    ctx.ellipse(r() * S, r() * S, 4 + r() * 6, 2.2 + r() * 3, r() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function barkTexture() {
  const c = makeCanvas(256, 512), ctx = c.getContext('2d'), r = mulberry32(91);
  ctx.fillStyle = '#473628'; ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 110; i++) {
    const x = r() * 256, w = 3 + r() * 11;
    ctx.fillStyle = shade('#4b3a2b', (r() - 0.52) * 0.52);
    ctx.fillRect(x, 0, w, 512);
  }
  // derin dikey kabuk çatlakları + gri-yeşil liken lekeleri
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = r() < 0.65 ? 'rgba(18,12,7,0.6)' : 'rgba(125,112,96,0.28)';
    ctx.fillRect(r() * 256, r() * 512, 1.5 + r() * 3.5, 18 + r() * 55);
  }
  for (let i = 0; i < 35; i++) {
    ctx.fillStyle = 'rgba(105,120,86,0.2)';
    ctx.beginPath(); ctx.ellipse(r() * 256, r() * 512, 6 + r() * 12, 10 + r() * 18, 0, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

// ---------- Botanik Gerçekçi Alpha-Cutout Yaprak & Çam Dalı Dokuları ----------
// Çınar / Geniş yapraklı ağaç dalı (512x512 alpha)
export function leafSprigTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(314);
  ctx.clearRect(0, 0, S, S);
  // İnce kahverengi dallar
  ctx.strokeStyle = '#3b2b1d'; ctx.lineCap = 'round';
  const drawBranch = (x0, y0, x1, y1, w) => {
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  drawBranch(256, 480, 256, 130, 8);
  drawBranch(256, 360, 120, 230, 5);
  drawBranch(256, 340, 390, 215, 5);
  drawBranch(256, 230, 145, 110, 4);
  drawBranch(256, 220, 370, 105, 4);

  // Çok katmanlı organik yaprak kümeleri (gölgeden ışığa derinlik)
  const leafPalette = ['#2c4a22', '#385c29', '#456e31', '#547d37', '#688c3e', '#243c1c'];
  for (let i = 0; i < 155; i++) {
    const ang = r() * Math.PI * 2;
    const rad = Math.pow(r(), 0.65) * 195;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 245 + Math.sin(ang) * rad * 0.92;
    const sz = 20 + r() * 26;
    const rot = r() * Math.PI * 2;
    const col = leafPalette[Math.min(leafPalette.length - 1, Math.floor(r() * leafPalette.length))];
    ctx.save();
    ctx.translate(lx, ly); ctx.rotate(rot);
    // 3 loblu gerçekçi çınar/meşe yaprağı
    const g = ctx.createLinearGradient(0, -sz, 0, sz);
    g.addColorStop(0, shade(col, 0.22));
    g.addColorStop(1, shade(col, -0.22));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.85);
    ctx.quadraticCurveTo(sz * 0.72, sz * 0.2, sz * 0.45, -sz * 0.25);
    ctx.quadraticCurveTo(sz * 0.22, -sz * 0.65, 0, -sz);
    ctx.quadraticCurveTo(-sz * 0.22, -sz * 0.65, -sz * 0.45, -sz * 0.25);
    ctx.quadraticCurveTo(-sz * 0.72, sz * 0.2, 0, sz * 0.85);
    ctx.fill();
    // orta yaprak damarı
    ctx.strokeStyle = 'rgba(220,235,170,0.22)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, sz * 0.7); ctx.lineTo(0, -sz * 0.75); ctx.stroke();
    ctx.restore();
  }
  return canvasTexture(c, { aniso: 8 });
}

// Gerçekçi iğne yapraklı çam & yılbaşı dalı dokusu (512x512 alpha)
export function pineBranchTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(515);
  ctx.clearRect(0, 0, S, S);
  const needles = ['#1b3822', '#23472a', '#2d5933', '#386b3d', '#152c1b'];
  // Merkezden dışa ışınsal çam dalları
  for (let b = 0; b < 11; b++) {
    const a = (b / 11) * Math.PI * 2 + (r() - 0.5) * 0.2;
    const len = 145 + r() * 65;
    const ex = 256 + Math.cos(a) * len, ey = 256 + Math.sin(a) * len;
    ctx.strokeStyle = '#3d2a1b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(256, 256); ctx.lineTo(ex, ey); ctx.stroke();
    // İnce çam iğneleri
    for (let s = 18; s < len; s += 3.5) {
      const bx = 256 + Math.cos(a) * s, by = 256 + Math.sin(a) * s;
      for (const side of [-1, 1]) {
        const na = a + side * (0.55 + r() * 0.45);
        const nl = (26 + r() * 24) * (1 - (s / len) * 0.35);
        ctx.strokeStyle = needles[(r() * needles.length) | 0];
        ctx.lineWidth = 2.2 + r() * 1.4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(na) * nl, by + Math.sin(na) * nl);
        ctx.stroke();
      }
    }
  }
  return canvasTexture(c, { aniso: 8 });
}

// ---------- Fotogerçekçi Mimari Bina Cephesi (Albedo + Normal + Roughness + Emissive) ----------
export function facadeTextures({ widthM, heightM, style, seed = 1 }) {
  const ppm = 22;
  const w = Math.min(1024, Math.max(128, Math.round(widthM * ppm)));
  const h = Math.min(512, Math.max(128, Math.round(heightM * ppm)));
  const map = makeCanvas(w, h), em = makeCanvas(w, h), rough = makeCanvas(w, h);
  const ctx = map.getContext('2d'), ex = em.getContext('2d'), rx = rough.getContext('2d');
  const r = mulberry32(seed * 977 + 13);

  const S = {
    stone: { wall: '#b8ae99', trim: '#8c8370', win: '#1f2c38', frame: '#d8d0c0', floorH: 3.4, bayW: 3.2, winW: 0.48, winH: 0.56, arch: true },
    brick: { wall: '#894632', trim: '#663222', win: '#1b2630', frame: '#d9d0be', floorH: 3.2, bayW: 2.8, winW: 0.52, winH: 0.54, arch: false },
    modern: { wall: '#c7c3ba', trim: '#8e8a82', win: '#25384a', frame: '#636870', floorH: 3.5, bayW: 3.6, winW: 0.80, winH: 0.60, arch: false, band: true },
    modern2: { wall: '#cfc8b8', trim: '#9c9484', win: '#223445', frame: '#e5dfd2', floorH: 3.5, bayW: 2.6, winW: 0.58, winH: 0.62, arch: false },
    booth: { wall: '#cfd6dc', trim: '#88919a', win: '#2b3e4f', frame: '#eef2f5', floorH: 2.6, bayW: 1.5, winW: 0.72, winH: 0.46, arch: false }
  }[style] || {};

  ctx.fillStyle = S.wall; ctx.fillRect(0, 0, w, h);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, w, h);
  rx.fillStyle = '#e2e2e2'; rx.fillRect(0, 0, w, h); // duvarlar mat (~0.89 roughness)

  // Gerçekçi kesme taş veya tuğla örgü derzleri
  if (style === 'stone') {
    const rowH = 12;
    for (let y = 0; y < h; y += rowH) {
      let x = ((y / rowH) % 2) * -18;
      while (x < w) {
        const bw = 28 + r() * 20;
        ctx.fillStyle = shade(S.wall, (r() - 0.5) * 0.14);
        ctx.fillRect(x + 1, y + 1, bw - 2, rowH - 2);
        x += bw;
      }
    }
  } else if (style === 'brick') {
    for (let y = 0; y < h; y += 6) {
      ctx.fillStyle = 'rgba(35,14,8,0.22)'; ctx.fillRect(0, y, w, 1);
      for (let x = ((y / 6) % 2) * 8; x < w; x += 16) {
        ctx.fillStyle = shade(S.wall, (r() - 0.5) * 0.22);
        ctx.fillRect(x + 1, y + 1, 14, 4.5);
      }
    }
  }
  // Yağmur akıntısı ve zemin hizası doğal eskitme (AO)
  const aoG = ctx.createLinearGradient(0, h * 0.72, 0, h);
  aoG.addColorStop(0, 'rgba(30,28,24,0)'); aoG.addColorStop(1, 'rgba(30,28,24,0.34)');
  ctx.fillStyle = aoG; ctx.fillRect(0, h * 0.72, w, h * 0.28);
  speckle(ctx, w, h, w * h * 0.045, [shade(S.wall, -0.16), shade(S.wall, 0.12)], r, 1, 2.2, 0.26);

  const floors = Math.max(1, Math.floor(heightM / S.floorH));
  const bays = Math.max(1, Math.round(widthM / S.bayW));
  const fh = h / (heightM / S.floorH);
  const bw = w / bays;

  // Kat silmeleri & gölge şeridi
  for (let f = 0; f <= floors; f++) {
    const y = h - f * fh;
    ctx.fillStyle = S.trim;
    ctx.fillRect(0, y - 4, w, S.band ? 7 : 4);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, y + (S.band ? 3 : 0), w, 3);
  }
  ctx.fillStyle = S.trim; ctx.fillRect(0, 0, w, 8);

  const warm = ['#ffcb78', '#ffd898', '#ffe6b5', '#ffc066', '#fff0cf', '#c4e0ff'];
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      if (style === 'booth' && f === 0 && b === 0) continue;
      const ww = bw * S.winW, wh = fh * S.winH;
      const x = b * bw + (bw - ww) / 2;
      const y = h - (f + 1) * fh + (fh - wh) * 0.42;

      if (f === 0 && b === Math.floor(bays / 2) && style !== 'booth' && heightM > 5) {
        // Derin giriş kapısı
        ctx.fillStyle = '#332820';
        const dh = fh * 0.82;
        ctx.fillRect(x - 6, h - dh, ww + 12, dh);
        ctx.fillStyle = '#5c4632'; ctx.fillRect(x - 2, h - dh + 4, ww + 4, dh - 4);
        rx.fillStyle = '#181818'; rx.fillRect(x, h - dh + 6, ww, dh - 6);
        ex.fillStyle = '#ffca7a'; ex.globalAlpha = 0.78; ex.fillRect(x, h - dh + 6, ww, dh - 6); ex.globalAlpha = 1;
        continue;
      }

      // Pencere oyuğu gölgesi (3B derinlik hissi!)
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(x - 3, y - 4, ww + 6, wh + 8);
      // Taş denizlik (alt çıkıntı)
      ctx.fillStyle = shade(S.frame, 0.08);
      ctx.fillRect(x - 5, y + wh + 1, ww + 10, 5);
      // Çerçeve
      ctx.fillStyle = S.frame;
      ctx.fillRect(x - 2, y - 2, ww + 4, wh + 4);

      // Gerçekçi gökyüzü yansıtmalı cam + pürüzsüz roughness (0.06!)
      const g = ctx.createLinearGradient(x, y, x, y + wh);
      g.addColorStop(0, '#6a8ba8');
      g.addColorStop(0.36, '#395169');
      g.addColorStop(0.75, S.win);
      g.addColorStop(1, '#0e141c');
      ctx.fillStyle = g;
      rx.fillStyle = '#121212'; // cam çok parlak ve yansıtıcı!
      const drawPane = (targetCtx) => {
        if (S.arch) {
          targetCtx.beginPath();
          targetCtx.moveTo(x, y + wh);
          targetCtx.lineTo(x, y + ww / 2);
          targetCtx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0);
          targetCtx.lineTo(x + ww, y + wh);
          targetCtx.closePath(); targetCtx.fill();
        } else targetCtx.fillRect(x, y, ww, wh);
      };
      drawPane(ctx);
      drawPane(rx);

      // İçeride hafif perde / jaluzi silueti
      if (r() < 0.55) {
        ctx.fillStyle = 'rgba(235,230,220,0.16)';
        ctx.fillRect(x + 1, y + 1, ww - 2, wh * (0.2 + r() * 0.35));
      }

      // Pencere kayıtları (+ roughness haritasına mat çerçeve maskesi — Interior Mapping kayıtları kesmez!)
      ctx.fillStyle = S.frame;
      ctx.fillRect(x + ww / 2 - 1.2, y, 2.4, wh);
      if (style !== 'modern') ctx.fillRect(x, y + wh * 0.45, ww, 2.2);
      rx.fillStyle = '#d0d0d0';
      rx.fillRect(x + ww / 2 - 1.2, y, 2.4, wh);
      if (style !== 'modern') rx.fillRect(x, y + wh * 0.45, ww, 2.2);

      // Gece iç mekan ışığı (gerçekçi sıcak ton ve perde gölgesi)
      if (r() < 0.52) {
        const wc = warm[(r() * warm.length) | 0];
        const eg = ex.createLinearGradient(x, y, x, y + wh);
        eg.addColorStop(0, shade(wc, -0.25));
        eg.addColorStop(0.45, wc);
        eg.addColorStop(1, shade(wc, -0.35));
        ex.fillStyle = eg;
        ex.globalAlpha = 0.55 + r() * 0.45;
        drawPane(ex);
        ex.globalAlpha = 1;
        ex.fillStyle = '#000';
        ex.fillRect(x + ww / 2 - 1.2, y, 2.4, wh);
        if (style !== 'modern') ex.fillRect(x, y + wh * 0.45, ww, 2.2);
      }
    }
  }

  return {
    map: canvasTexture(map, { aniso: 12 }),
    normal: normalFromCanvas(map, { strength: 2.2 }),
    roughness: canvasTexture(rough, { srgb: false, aniso: 8 }),
    emissive: canvasTexture(em, { aniso: 8 })
  };
}

// ---------- Fotogerçekçi Kedi İrisi Dokusu (512x512 Fibroz Stroma + Altın İç Halka + Limbal Halka + Dikey Göz Bebeği) ----------
const _eyeCache = new Map();
export function catEyeTexture(eyeHex = '#9db844') {
  if (_eyeCache.has(eyeHex)) return _eyeCache.get(eyeHex);
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(eyeHex.charCodeAt(1) * 97 + 3);
  const cx = S / 2, cy = S / 2;
  ctx.fillStyle = '#090b0a'; ctx.fillRect(0, 0, S, S);

  // SphereGeometry 360°x180° (2:1) UV oranını dengelemek için X eksenini 0.5 ölçekle -> 1:1 ön yarımküre!
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.5, 1.0);

  const R = 176;
  const g = ctx.createRadialGradient(0, 0, 26, 0, 0, R);
  g.addColorStop(0.0, '#e6b84c');
  g.addColorStop(0.26, '#c89a3c');
  g.addColorStop(0.48, shade(eyeHex, 0.12));
  g.addColorStop(0.72, shade(eyeHex, -0.22));
  g.addColorStop(0.89, shade(eyeHex, -0.58));
  g.addColorStop(0.95, '#0a0d0b');
  g.addColorStop(1.0, '#060706');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

  // İris dairesi içine kırp (koyu limbal halka net kalsın)
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, Math.PI * 2); ctx.clip();

  // 320 keskin radial iris stroma lifi
  for (let i = 0; i < 320; i++) {
    const a = (i / 320) * Math.PI * 2 + (r() - 0.5) * 0.025;
    ctx.strokeStyle = i % 5 === 0 ? shade('#f6d98a', 0.20) : (i % 3 === 0 ? shade(eyeHex, 0.34) : shade(eyeHex, -0.46));
    ctx.globalAlpha = 0.22 + r() * 0.36;
    ctx.lineWidth = 1.0 + r() * 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
    ctx.lineTo(Math.cos(a) * (130 + r() * 40), Math.sin(a) * (130 + r() * 40));
    ctx.stroke();
  }
  for (let i = 0; i < 52; i++) {
    const a = r() * Math.PI * 2, d = 70 + r() * 82;
    ctx.fillStyle = 'rgba(12,16,10,0.28)';
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, 4 + r() * 5, 10 + r() * 12, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Keskin simsiyah dikey badem kedi göz bebeği (gerçek ölçekte ±39px!)
  ctx.fillStyle = '#020304';
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.quadraticCurveTo(78, 0, 0, 124);
  ctx.quadraticCurveTo(-78, 0, 0, -124);
  ctx.closePath();
  ctx.fill();

  // Yumuşak kavisli üst göz kapağı gölgesi
  const topSh = ctx.createRadialGradient(0, -175, 24, 0, -110, 195);
  topSh.addColorStop(0, 'rgba(0,0,0,0.52)');
  topSh.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  topSh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topSh;
  ctx.fillRect(-R, -R, R * 2, R * 2);

  ctx.restore();
  ctx.restore();

  const tex = canvasTexture(c, { aniso: 8 });
  _eyeCache.set(eyeHex, tex);
  return tex;
}

// ---------- Yüksek Çözünürlüklü Gerçekçi Kedi Tüyü (1024x512 lifli tüy + Tangent Normal Map) ----------
function blobs(ctx, w, h, colors, count, rnd, yMin = 0, yMax = 1, rMin = 0.08, rMax = 0.2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const cx = rnd() * w, cy = (yMin + rnd() * (yMax - yMin)) * h;
    const rr = (rMin + rnd() * (rMax - rMin)) * w;
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const q = rr * (0.7 + rnd() * 0.5);
      const px = cx + Math.cos(a) * q, py = cy + Math.sin(a) * q * 0.7;
      k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.fill();
    if (cx - rr < 0 || cx + rr > w) {
      ctx.save(); ctx.translate(cx < w / 2 ? w : -w, 0); ctx.fill(); ctx.restore();
    }
  }
}

function fineFurStrokes(ctx, w, h, rnd, base, count = 26000) {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h;
    const len = 3 + rnd() * 7;
    ctx.globalAlpha = 0.14 + rnd() * 0.18;
    ctx.strokeStyle = rnd() < 0.5 ? shade(base, -0.3) : shade(base, 0.26);
    ctx.lineWidth = 0.8 + rnd() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 2.2, y + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let _furNormalTex = null;
export function furNormalTexture() {
  if (_furNormalTex) return _furNormalTex;
  const c = makeCanvas(512, 512), ctx = c.getContext('2d'), r = mulberry32(404);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36000; i++) {
    const v = Math.round(70 + r() * 165);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.48)`;
    ctx.lineWidth = 1.0 + r() * 0.8;
    const x = r() * 512, y = r() * 512;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 2, y + 5 + r() * 9); ctx.stroke();
  }
  _furNormalTex = normalFromCanvas(c, { repeat: [2, 2], strength: 1.9 });
  return _furNormalTex;
}

let _furShellAlphaTex = null;
export function furShellAlphaTexture() {
  if (_furShellAlphaTex) return _furShellAlphaTex;
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(719);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, S, S);
  // 512x512 ultra ince taranmış ipeksi tüy tutamları (sıfır noktalı/zımpara efekti!)
  ctx.lineCap = 'round';
  for (let i = 0; i < 16000; i++) {
    const x = r() * S, y = r() * S;
    const len = 5.5 + r() * 10.5;
    const dx = (r() - 0.5) * 3.0;
    const lum = Math.round(135 + Math.pow(r(), 0.72) * 120);
    ctx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    ctx.lineWidth = 0.6 + r() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.45, y + len * 0.52, x + dx, y + len);
    ctx.stroke();
    if (y + len > S) {
      ctx.beginPath();
      ctx.moveTo(x, y - S);
      ctx.quadraticCurveTo(x + dx * 0.45, y - S + len * 0.52, x + dx, y - S + len);
      ctx.stroke();
    }
  }
  _furShellAlphaTex = canvasTexture(c, { repeat: [5, 5], srgb: false, aniso: 8 });
  return _furShellAlphaTex;
}

export function alcoveInteriorTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(911);
  // Derin ahşap iç duvar (dikey lambri tahtalar)
  ctx.fillStyle = '#2b180c';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) {
    const px = i * 32;
    ctx.fillStyle = shade('#3a2010', (r() - 0.5) * 0.25);
    ctx.fillRect(px + 1, 0, 30, S);
    ctx.fillStyle = 'rgba(12,6,3,0.65)';
    ctx.fillRect(px, 0, 2, S);
    for (let k = 0; k < 10; k++) {
      ctx.strokeStyle = k % 2 ? 'rgba(18,8,3,0.35)' : 'rgba(110,64,28,0.16)';
      ctx.lineWidth = 1;
      const gx = px + 3 + r() * 26;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (r() - 0.5) * 4, S);
      ctx.stroke();
    }
  }
  // Ortada sıcak kehribar fener ışık düşüşü
  const lantern = ctx.createRadialGradient(S * 0.5, S * 0.34, 6, S * 0.5, S * 0.44, S * 0.58);
  lantern.addColorStop(0, 'rgba(255,212,126,0.92)');
  lantern.addColorStop(0.28, 'rgba(244,148,62,0.68)');
  lantern.addColorStop(0.65, 'rgba(128,58,20,0.36)');
  lantern.addColorStop(1, 'rgba(18,9,4,0.88)');
  ctx.fillStyle = lantern;
  ctx.fillRect(0, 0, S, S);
  // Üst kemer derin gölge
  const topAO = ctx.createLinearGradient(0, 0, 0, S * 0.26);
  topAO.addColorStop(0, 'rgba(10,5,2,0.82)');
  topAO.addColorStop(1, 'rgba(10,5,2,0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, S, S * 0.26);
  // Alt sıcak zemin/battaniye yansıması
  const botGlow = ctx.createLinearGradient(0, S * 0.72, 0, S);
  botGlow.addColorStop(0, 'rgba(255,155,75,0)');
  botGlow.addColorStop(1, 'rgba(220,115,48,0.28)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, S * 0.72, S, S * 0.28);
  return canvasTexture(c, { aniso: 6 });
}

export function furBumpTexture() { return furNormalTexture(); }

const _furBodyCache = new Map();
export function furBodyTexture(look, seed = 1) {
  const key = JSON.stringify([look.base, look.stripe, look.belly, look.white, look.patches, seed, 'rotX']);
  if (_furBodyCache.has(key)) return _furBodyCache.get(key);
  const w = 1024, h = 512;
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const col = makeCanvas(w, h), c = col.getContext('2d');
  const rnd = mulberry32(seed);
  const white = look.white || 0;

  // rotateX(+PI/2) sonrası UV eşlemesi:
  // u = 0.75 -> sırt (+Y), u = 0.25 -> karın (-Y), u = 0/0.5 -> yanlar (-X/+X)
  // v = 1 (y = 0) -> ön göğüs (+Z), v = 0 (y = h) -> kuyruk kökü (-Z)
  b.fillStyle = white > 0.02 ? '#efeae2' : look.belly;
  b.fillRect(0, 0, w, h);

  if (white <= 0.02) {
    // Yumuşak karın/sırt geçişi (omurga koyu, karın açık krem)
    const coatGrad = b.createLinearGradient(0, 0, w, 0);
    coatGrad.addColorStop(0.0, look.base);
    coatGrad.addColorStop(0.11, look.belly);
    coatGrad.addColorStop(0.25, look.belly);
    coatGrad.addColorStop(0.39, look.belly);
    coatGrad.addColorStop(0.50, look.base);
    coatGrad.addColorStop(0.75, shade(look.base, -0.07));
    coatGrad.addColorStop(1.0, look.base);
    b.fillStyle = coatGrad;
    b.fillRect(0, 0, w, h);

    c.fillStyle = look.base;
    c.fillRect(0, 0, w, h);
    // Karın şeridini (u = 0.25 çevresi) transparan maskeyle incelt
    c.globalCompositeOperation = 'destination-out';
    const bCut = c.createLinearGradient(0.08 * w, 0, 0.42 * w, 0);
    bCut.addColorStop(0, 'rgba(0,0,0,0)');
    bCut.addColorStop(0.35, 'rgba(0,0,0,0.86)');
    bCut.addColorStop(0.5, 'rgba(0,0,0,1)');
    bCut.addColorStop(0.65, 'rgba(0,0,0,0.86)');
    bCut.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bCut;
    c.fillRect(0.08 * w, 0, 0.34 * w, h);
    c.globalCompositeOperation = 'source-over';
  } else if (white < 0.8) {
    // Yumuşak tüylü karın geçişi (4x4 keskin piksel merdivenleri yok!)
    c.fillStyle = look.base;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < h; y += 2) {
      const yn = y / h;
      const chestBib = yn < 0.38 ? (0.38 - yn) * 0.32 : 0;
      const wave = Math.sin(yn * Math.PI * 5 + seed) * 0.024 + (rnd() - 0.5) * 0.008;
      const whiteHalf = Math.min(0.42, 0.08 + white * 0.30 + chestBib + wave);
      const x0 = Math.max(0, (0.25 - whiteHalf - 0.055) * w);
      const x1 = Math.min(w, (0.25 + whiteHalf + 0.055) * w);
      const gW = c.createLinearGradient(x0, 0, x1, 0);
      gW.addColorStop(0.0, 'rgba(0,0,0,0)');
      gW.addColorStop(0.18, 'rgba(0,0,0,0.88)');
      gW.addColorStop(0.5, 'rgba(0,0,0,1)');
      gW.addColorStop(0.82, 'rgba(0,0,0,0.88)');
      gW.addColorStop(1.0, 'rgba(0,0,0,0)');
      c.fillStyle = gW;
      c.fillRect(x0, y, x1 - x0, 2.5);
    }
    c.globalCompositeOperation = 'source-over';
  } else {
    blobs(c, w, h, [look.base], 3, rnd, 0.58, 0.92, 0.16, 0.84);
  }

  if (look.patches && look.patches.length) {
    c.globalCompositeOperation = white > 0.02 && white < 0.8 ? 'source-atop' : 'source-over';
    blobs(c, w, h, look.patches, 7, rnd, 0.45, 0.98, 0.08, 0.92);
    blobs(c, w, h, look.patches, 3, rnd, 0.0, 0.14, 0.15, 0.85);
    c.globalCompositeOperation = 'source-over';
  }

  if (look.stripe) {
    c.globalCompositeOperation = 'source-atop';
    c.strokeStyle = look.stripe;
    c.lineCap = 'round';
    const spineX = 0.75 * w;
    // 14 yumuşak tüylü uskumru tekir (mackerel tabby) bandı — çok katmanlı feathered kenarlar
    for (let i = 0; i < 14; i++) {
      const y0 = (0.08 + (i / 13) * 0.84) * h + (rnd() - 0.5) * 10;
      const bandW = 9 + rnd() * 9;
      const bandAlpha = 0.34 + rnd() * 0.20;
      for (const side of [-1, 1]) {
        const drawBand = (ox, lw, al, shiftY) => {
          const passes = [[lw * 2.0, al * 0.28], [lw * 1.25, al * 0.46], [lw * 0.65, al * 0.62]];
          for (const [plw, pal] of passes) {
            c.lineWidth = plw;
            c.globalAlpha = pal;
            c.beginPath();
            const steps = 16;
            for (let s = 0; s <= steps; s++) {
              const t = s / steps;
              const dx = side * t * 0.34 * w;
              const dy = Math.pow(t, 1.35) * 28 + Math.sin(t * Math.PI * 2 + i) * 4 + shiftY;
              const px = spineX + dx + ox;
              const py = y0 + dy;
              if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.stroke();
          }
        };
        drawBand(0, bandW, bandAlpha, 0);
        drawBand(-w, bandW, bandAlpha, 0);
        drawBand(w, bandW, bandAlpha, 0);
        if (i < 13 && rnd() < 0.72) {
          drawBand(0, bandW * 0.54, bandAlpha * 0.55, 16);
          drawBand(-w, bandW * 0.54, bandAlpha * 0.55, 16);
          drawBand(w, bandW * 0.54, bandAlpha * 0.55, 16);
        }
      }
    }
    // Doğal koyu sırt omurga hattı (boyuna u = 0.75 boyunca)
    const dg = c.createLinearGradient(spineX - 0.11 * w, 0, spineX + 0.11 * w, 0);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(0.5, shade(look.stripe, -0.22));
    dg.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.34;
    c.fillStyle = dg;
    c.fillRect(spineX - 0.11 * w, 0, 0.22 * w, h);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  // Baş -> kuyruk yönünde akan 22.000 ince agouti kürk fırça darbesi
  fineFurStrokes(c, w, h, rnd, look.base, 14500);
  b.drawImage(col, 0, 0);
  fineFurStrokes(b, w, h, rnd, '#e3dcd0', 7500);

  // Yumuşak anatomik karın ortam gölgesi (u = 0.25 çevresinde)
  const bellyAO = b.createLinearGradient(0.07 * w, 0, 0.43 * w, 0);
  bellyAO.addColorStop(0, 'rgba(30,22,16,0)');
  bellyAO.addColorStop(0.5, 'rgba(30,22,16,0.22)');
  bellyAO.addColorStop(1, 'rgba(30,22,16,0)');
  b.fillStyle = bellyAO;
  b.fillRect(0.07 * w, 0, 0.36 * w, h);

  const outTex = canvasTexture(base, { aniso: 12 });
  _furBodyCache.set(key, outTex);
  return outTex;
}

const _furHeadCache = new Map();
export function furHeadTexture(look, seed = 1) {
  const key = JSON.stringify([look.base, look.stripe, look.belly, look.white, look.patches, seed, 'hd512']);
  if (_furHeadCache.has(key)) return _furHeadCache.get(key);
  const w = 512, h = 256;
  const cv = makeCanvas(w, h), ctx = cv.getContext('2d');
  const rnd = mulberry32(seed + 5);
  const white = look.white || 0;
  ctx.fillStyle = look.base; ctx.fillRect(0, 0, w, h);
  if (look.patches && look.patches.length) blobs(ctx, w, h, look.patches, 4, rnd, 0.1, 0.6, 0.06, 0.12);
  if (look.stripe) {
    ctx.strokeStyle = look.stripe; ctx.lineCap = 'round';
    const fc = 0.25 * w;
    const softStroke = (x0, y0, x1, y1, lw, al) => {
      for (const [m, a] of [[2.0, 0.26], [1.2, 0.44], [0.6, 0.62]]) {
        ctx.lineWidth = lw * m;
        ctx.globalAlpha = al * a;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    };
    // Yumuşak tüylü alın tekir "M" deseni (kalem çizgisi gibi değil!)
    for (const [x0, y0, x1, y1, lw] of [
      [fc - 24, h * 0.43, fc - 15, h * 0.18, 5.2],
      [fc - 15, h * 0.18, fc, h * 0.34, 4.6],
      [fc, h * 0.34, fc + 15, h * 0.18, 4.6],
      [fc + 15, h * 0.18, fc + 24, h * 0.43, 5.2]
    ]) {
      softStroke(x0, y0, x1, y1, lw, 0.56);
    }
    for (let i = -3; i <= 3; i++) {
      const x = fc + i * 11;
      softStroke(x, 30, x + (rnd() - 0.5) * 7, h * 0.40, 3.6 + rnd() * 2.2, 0.36);
    }
    for (let i = 0; i < 18; i++) {
      const x = (0.42 + rnd() * 0.66) * w;
      softStroke(x % w, 30, (x + 8) % w, h * 0.44, 4.2 + rnd() * 3.8, 0.34);
    }
    // İnce tüylü yanak kalem çizgileri (cheek pencil lines)
    for (const side of [-1, 1]) {
      softStroke(fc + side * 44, h * 0.50, fc + side * 88, h * 0.56, 3.8, 0.46);
      softStroke(fc + side * 42, h * 0.58, fc + side * 84, h * 0.66, 2.9, 0.38);
    }
    ctx.globalAlpha = 1;
  }
  // Tepe kutup çizgilerini yumuşatan pürüzsüz üst kafa kaplaması
  const capG = ctx.createLinearGradient(0, 0, 0, 36);
  capG.addColorStop(0, look.base);
  capG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = capG;
  ctx.fillRect(0, 0, w, 36);
  // Doğal krem namlu, bıyık yastığı & çene aydınlatması
  const fc = 0.25 * w;
  const muzCol = white > 0.15 ? '239,234,226' : '236,222,202';
  const muzFade = ctx.createRadialGradient(fc, h * 0.64, 5, fc, h * 0.64, w * (0.095 + white * 0.045));
  muzFade.addColorStop(0, `rgba(${muzCol},${white > 0.15 ? 0.94 : 0.78})`);
  muzFade.addColorStop(0.55, `rgba(${muzCol},${white > 0.15 ? 0.66 : 0.42})`);
  muzFade.addColorStop(1, `rgba(${muzCol},0)`);
  ctx.fillStyle = muzFade;
  ctx.fillRect(0, h * 0.42, w, h * 0.58);

  const chinFade = ctx.createRadialGradient(fc, h * 0.70, 3, fc, h * 0.70, 26);
  chinFade.addColorStop(0, `rgba(${muzCol},${white > 0.15 ? 0.92 : 0.72})`);
  chinFade.addColorStop(1, `rgba(${muzCol},0)`);
  ctx.fillStyle = chinFade;
  ctx.fillRect(fc - 32, h * 0.62, 64, 48);

  if (white > 0.45) {
    ctx.fillStyle = '#efeae2';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(fc - 7, h * 0.22);
    ctx.lineTo(fc + 7, h * 0.22);
    ctx.lineTo(fc + 32, h * 0.68);
    ctx.lineTo(fc - 32, h * 0.68);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (white > 0.8) {
    ctx.fillStyle = '#efeae2';
    ctx.fillRect(0, h * 0.45, w, h * 0.55);
    ctx.fillRect(fc - 80, h * 0.18, 160, h * 0.5);
  }
  // Doğal açık göz halkaları + göz çevresi hafif derinlik & bıyık yastığı benekleri
  for (const side of [-1, 1]) {
    const ex = fc + side * 32, ey = h * 0.47;
    const paleRing = ctx.createRadialGradient(ex, ey, 14, ex, ey, 34);
    paleRing.addColorStop(0, 'rgba(245,232,212,0)');
    paleRing.addColorStop(0.55, 'rgba(245,232,212,0.28)');
    paleRing.addColorStop(1, 'rgba(245,232,212,0)');
    ctx.fillStyle = paleRing; ctx.fillRect(0, 0, w, h);

    const eg = ctx.createRadialGradient(ex, ey, 3, ex, ey, 22);
    eg.addColorStop(0, 'rgba(20,14,10,0.34)');
    eg.addColorStop(1, 'rgba(20,14,10,0)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);

    // Gerçek bıyık yastığı üzerindeki tüy kök benekleri
    ctx.fillStyle = 'rgba(42,28,20,0.16)';
    for (let d = 0; d < 6; d++) {
      ctx.beginPath();
      ctx.arc(fc + side * (10 + (d % 3) * 5), h * (0.585 + Math.floor(d / 3) * 0.022), 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Kürk altı yumuşak anatomik ağız & filtrum gölgesi
  const drawMouthSeam = (isReinforce = false) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = isReinforce ? 'rgba(38,20,18,0.72)' : 'rgba(44,24,22,0.42)';
    ctx.lineWidth = isReinforce ? 2.0 : 2.6;
    ctx.beginPath();
    ctx.moveTo(fc, h * 0.575);
    ctx.lineTo(fc, h * 0.630);
    ctx.stroke();

    for (const side of [-1, 1]) {
      ctx.strokeStyle = isReinforce ? 'rgba(44,24,22,0.22)' : 'rgba(44,24,22,0.20)';
      ctx.lineWidth = isReinforce ? 4.6 : 5.4;
      ctx.beginPath();
      ctx.moveTo(fc, h * 0.630);
      ctx.quadraticCurveTo(fc + side * 12, h * 0.664, fc + side * 26, h * 0.626);
      ctx.stroke();

      ctx.strokeStyle = isReinforce ? 'rgba(38,20,18,0.72)' : 'rgba(44,24,22,0.48)';
      ctx.lineWidth = isReinforce ? 2.0 : 2.4;
      ctx.beginPath();
      ctx.moveTo(fc, h * 0.630);
      ctx.quadraticCurveTo(fc + side * 12, h * 0.664, fc + side * 26, h * 0.626);
      ctx.stroke();
    }

    ctx.fillStyle = isReinforce ? 'rgba(165,92,98,0.42)' : 'rgba(165,92,98,0.28)';
    ctx.beginPath();
    ctx.ellipse(fc, h * 0.654, 7.5, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawMouthSeam(false);
  fineFurStrokes(ctx, w, h, rnd, look.base, 14000);
  // Tüy darbelerinden sonra dudak birleşim hattını nazikçe netleştir
  drawMouthSeam(true);
  const outTex = canvasTexture(cv, { aniso: 8 });
  _furHeadCache.set(key, outTex);
  return outTex;
}

// ---------- Parçacık atlası (4x2) ----------
export function particleAtlas() {
  const S = 128, c = makeCanvas(S * 4, S * 2), ctx = c.getContext('2d');
  const cell = (i) => [(i % 4) * S, Math.floor(i / 4) * S];
  let [x, y] = cell(0);
  let g = ctx.createRadialGradient(x + 64, y + 64, 0, x + 64, y + 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, S, S);
  [x, y] = cell(1);
  ctx.save(); ctx.translate(x + 64, y + 70); ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, 36); ctx.bezierCurveTo(-60, -6, -36, -58, 0, -26); ctx.bezierCurveTo(36, -58, 60, -6, 0, 36); ctx.fill(); ctx.restore();
  [x, y] = cell(2);
  ctx.save(); ctx.translate(x + 64, y + 64);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, rr = k % 2 === 0 ? 62 : 10; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.fill(); ctx.restore();
  [x, y] = cell(3);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x + 64, y + 80, 26, 22, 0, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy] of [[-30, -10], [-11, -30], [11, -30], [30, -10]]) { ctx.beginPath(); ctx.ellipse(x + 64 + dx, y + 64 + dy, 10, 13, 0, 0, Math.PI * 2); ctx.fill(); }
  [x, y] = cell(4);
  g = ctx.createRadialGradient(x + 64, y + 64, 0, x + 64, y + 64, 40);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 64, y + 64, 40, 0, Math.PI * 2); ctx.fill();
  [x, y] = cell(5);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 40, y + 52, 48, 24);
  [x, y] = cell(6);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 64, y + 14); ctx.quadraticCurveTo(x + 112, y + 64, x + 64, y + 114); ctx.quadraticCurveTo(x + 16, y + 64, x + 64, y + 14); ctx.fill();
  [x, y] = cell(7);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x + 64, y + 64, 50, 0, Math.PI * 2); ctx.stroke();
  return canvasTexture(c, { srgb: false, aniso: 1 });
}

export function glowPoolTexture() {
  const c = makeCanvas(128, 128), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,216,155,0.85)'); g.addColorStop(0.4, 'rgba(255,186,118,0.28)'); g.addColorStop(1, 'rgba(255,165,90,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(c, { aniso: 1 });
}

export function lightConeTexture() {
  const c = makeCanvas(128, 128), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,218,158,0.38)');
  g.addColorStop(0.35, 'rgba(255,196,128,0.13)');
  g.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(c, { aniso: 1 });
}

export function blobShadowTexture() {
  const c = makeCanvas(64, 64), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.58)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return canvasTexture(c, { aniso: 1, srgb: false });
}

let _pawDecalTex = null;
export function pawDecalTexture() {
  if (_pawDecalTex) return _pawDecalTex;
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const drawPad = (x, y, rx, ry, rot = 0) => {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, Math.min(rx, ry) * 0.25, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.68)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // Yumuşak ana yastık + 4 parmak (zemine düz yapışan ıslak pati izi)
  drawPad(64, 80, 26, 22, 0);
  drawPad(31, 50, 12, 16, -0.35);
  drawPad(52, 32, 12, 17, -0.14);
  drawPad(76, 32, 12, 17, 0.14);
  drawPad(97, 50, 12, 16, 0.35);
  _pawDecalTex = canvasTexture(c, { aniso: 4, srgb: false });
  return _pawDecalTex;
}

export function kilimMatTexture() {
  const W = 256, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
  // Sıcak terakota, krem & lacivert geometrik Anadolu kilim paspas
  ctx.fillStyle = '#8f3a29';
  ctx.fillRect(0, 0, W, H);
  // Dış lacivert/krem bordür
  ctx.strokeStyle = '#1e2f47';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.strokeStyle = '#e7dcc8';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  // Orta geometrik baklava desenleri
  const drawDiamond = (cx, cy, rx, ry, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fill();
  };
  for (const cx of [58, 128, 198]) {
    drawDiamond(cx, H / 2, 26, 30, '#1e2f47');
    drawDiamond(cx, H / 2, 18, 21, '#e7dcc8');
    drawDiamond(cx, H / 2, 10, 12, '#c86a32');
    drawDiamond(cx, H / 2, 4, 5, '#1e2f47');
  }
  // Hafif dokuma iplik çizgileri
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  // İnce krem püskül kenarlar
  ctx.fillStyle = '#e7dcc8';
  for (let y = 6; y < H - 4; y += 8) {
    ctx.fillRect(0, y, 5, 3);
    ctx.fillRect(W - 5, y, 5, 3);
  }
  return canvasTexture(c, { aniso: 8 });
}

function fitFont(ctx, str, maxW, maxPx, minPx = 16, weight = '800', family = 'Outfit, system-ui, sans-serif') {
  let px = maxPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(str).width <= maxW) break;
    px -= 2;
  }
  ctx.font = `${weight} ${px}px ${family}`;
  return px;
}

export function signTexture(text, sub = '', bg = '#253954', opts = {}) {
  const aspect = opts.aspect || 2;
  const isPortrait = aspect < 1;
  const W = isPortrait ? 512 : 1024;
  const H = isPortrait
    ? Math.min(1280, Math.max(512, Math.round(512 / aspect)))
    : Math.max(256, Math.round(1024 / aspect));
  const c = makeCanvas(W, H), ctx = c.getContext('2d');

  // Fırçalanmış mimari emaye gradyanı
  const bgG = ctx.createLinearGradient(0, 0, 0, H);
  bgG.addColorStop(0, shade(bg, 0.09));
  bgG.addColorStop(0.5, bg);
  bgG.addColorStop(1, shade(bg, -0.14));
  ctx.fillStyle = bgG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1);

  // Çift bordür çerçeve + 4 köşe pirinç perçin
  const pad = Math.round(Math.min(W, H) * 0.068);
  const frameW = Math.max(5, Math.round(Math.min(W, H) * 0.024));
  ctx.strokeStyle = 'rgba(237,231,216,0.92)';
  ctx.lineWidth = frameW;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.strokeStyle = 'rgba(214,180,108,0.45)';
  ctx.lineWidth = Math.max(2, Math.round(frameW * 0.32));
  const ip = pad + frameW + 4;
  ctx.strokeRect(ip, ip, W - ip * 2, H - ip * 2);

  const rivetOff = pad + Math.round(frameW * 1.9);
  const rivetR = Math.max(4, Math.round(Math.min(W, H) * 0.014));
  for (const [rx, ry] of [[rivetOff, rivetOff], [W - rivetOff, rivetOff], [rivetOff, H - rivetOff], [W - rivetOff, H - rivetOff]]) {
    ctx.fillStyle = '#d4b068';
    ctx.beginPath(); ctx.arc(rx, ry, rivetR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,245,214,0.55)';
    ctx.beginPath(); ctx.arc(rx - rivetR * 0.25, ry - rivetR * 0.25, rivetR * 0.35, 0, Math.PI * 2); ctx.fill();
  }

  const maxW = Math.max(80, W - pad * 3.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  const titleStr = String(text || '');
  const subStr = String(sub || '');

  if (isPortrait) {
    // Dikey afiş / totem düzeni: başlık 2 dengeli satıra bölünür, alt yazı kelime bazlı sarılır
    const words = titleStr.trim().split(/\s+/);
    let titleLines = [titleStr];
    if (titleStr.includes(' ') && titleStr.length > 8 && words.length >= 2) {
      const mid = Math.ceil(words.length / 2);
      titleLines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    }
    const maxTitlePx = Math.round(W * 0.22);
    let tPx = maxTitlePx;
    for (const ln of titleLines) {
      tPx = Math.min(tPx, fitFont(ctx, ln, maxW, maxTitlePx, 26, '800'));
    }
    ctx.font = `800 ${tPx}px Outfit, system-ui, sans-serif`;
    ctx.fillStyle = '#f8f5ee';
    const tGap = tPx * 1.18;
    const tCenterY = subStr ? H * 0.34 : H * 0.50;
    titleLines.forEach((ln, i) => {
      const y = tCenterY + (i - (titleLines.length - 1) / 2) * tGap;
      ctx.fillText(ln, W / 2, y, maxW);
    });

    if (subStr) {
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = 'rgba(218,186,118,0.75)';
      ctx.fillRect(W * 0.28, H * 0.54, W * 0.44, 4);
      ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;

      ctx.font = '600 32px Outfit, system-ui, sans-serif';
      const subWords = subStr.trim().split(/\s+/);
      const subLines = [];
      let cur = '';
      for (const w of subWords) {
        const cand = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(cand).width <= maxW || !cur) {
          cur = cand;
        } else {
          subLines.push(cur);
          cur = w;
          if (subLines.length === 2) break;
        }
      }
      if (cur && subLines.length < 3) subLines.push(cur);
      const sPx = Math.min(...subLines.map((ln) => fitFont(ctx, ln, maxW, 34, 18, '600')));
      ctx.font = `600 ${sPx}px Outfit, system-ui, sans-serif`;
      ctx.fillStyle = '#e7eef6';
      const sGap = sPx * 1.32;
      const sCenterY = H * 0.72;
      subLines.forEach((ln, i) => {
        const y = sCenterY + (i - (subLines.length - 1) / 2) * sGap;
        ctx.fillText(ln, W / 2, y, maxW);
      });
    }
  } else {
    // Yatay mimari tabela düzeni: her zaman safe margin içinde otomatik ölçeklenir
    const tMax = Math.round(H * (subStr ? 0.36 : 0.48));
    fitFont(ctx, titleStr, maxW, tMax, 22, '800');
    ctx.fillStyle = '#f8f5ee';
    ctx.fillText(titleStr, W / 2, subStr ? H * 0.41 : H * 0.52, maxW);

    if (subStr) {
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = 'rgba(218,186,118,0.72)';
      const divW = W * 0.42;
      ctx.fillRect((W - divW) / 2, H * 0.63, divW, Math.max(2, Math.round(H * 0.01)));
      ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;

      const sMax = Math.round(H * 0.20);
      fitFont(ctx, subStr, maxW, sMax, 16, '600');
      ctx.fillStyle = '#e4ecf5';
      ctx.fillText(subStr, W / 2, H * 0.77, maxW);
    }
  }
  return canvasTexture(c, { aniso: 12 });
}

const _legFurCache = new Map();
export function legFurTexture(look, seed = 1) {
  const key = JSON.stringify([look.base, look.stripe, look.belly, look.white, seed, 'leg256']);
  if (_legFurCache.has(key)) return _legFurCache.get(key);
  const w = 256, h = 256;
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  const rnd = mulberry32(seed + 73);
  const base = look.base || '#d48e44';
  const belly = look.belly || '#ede4d5';
  const white = look.white || 0;

  // Dikey olarak yumuşak koyulaşan -> bilekte açılan doğal kedi bacağı kürkü (zebra halkası YOK!)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, shade(base, -0.04));
  bg.addColorStop(0.55, base);
  bg.addColorStop(1.0, white > 0.28 ? '#ede9e2' : shade(belly, 0.06));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Çok hafif üst uyluk / dirsek benekleri
  if (look.stripe) {
    const col = new THREE.Color(look.stripe);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    for (const fy of [0.16, 0.32, 0.48]) {
      const y0 = fy * h + (rnd() - 0.5) * 6;
      const g = ctx.createLinearGradient(0, y0 - 14, 0, y0 + 14);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.5, `rgba(${rgb},0.22)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y0 - 14, w, 28);
    }
  }

  // Beyaz çoraplı kedilerde bileğe yumuşak tüylü geçiş (y > 0.72 * h)
  if (white > 0.28) {
    const sockG = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.84);
    sockG.addColorStop(0, 'rgba(240,236,228,0)');
    sockG.addColorStop(0.65, 'rgba(240,236,228,0.86)');
    sockG.addColorStop(1, 'rgba(240,236,228,1)');
    ctx.fillStyle = sockG;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
  }

  fineFurStrokes(ctx, w, h, rnd, base, 4200);
  if (white > 0.28) fineFurStrokes(ctx, w, h, rnd, '#ede9e2', 900);
  const out = canvasTexture(c, { aniso: 8 });
  _legFurCache.set(key, out);
  return out;
}

const _tailRingCache = new Map();
export function tailRingTexture(look, seed = 1) {
  const key = JSON.stringify([look.base, look.stripe, look.tailTip, seed, 'v55']);
  if (_tailRingCache.has(key)) return _tailRingCache.get(key);
  const w = 128, h = 256;
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  const rnd = mulberry32(seed + 41);
  const base = look.base || '#d48e44';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  if (look.stripe) {
    const col = new THREE.Color(look.stripe);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    // 7 yumuşak geçişli tekir kuyruk halkası
    for (let i = 0; i < 7; i++) {
      const y0 = (0.12 + i * 0.12) * h + (rnd() - 0.5) * 6;
      const hw = 14 + rnd() * 6;
      const g = ctx.createLinearGradient(0, y0 - hw, 0, y0 + hw);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.5, `rgba(${rgb},0.42)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y0 - hw, w, hw * 2);
    }
  }
  // Kuyruk ucu doğal koyulaşması (y > 0.78 * h)
  const tipHex = look.tailTip || look.stripe || shade(base, -0.34);
  const tc = new THREE.Color(tipHex);
  const tRgb = `${Math.round(tc.r * 255)},${Math.round(tc.g * 255)},${Math.round(tc.b * 255)}`;
  const tipG = ctx.createLinearGradient(0, h * 0.74, 0, h);
  tipG.addColorStop(0, `rgba(${tRgb},0)`);
  tipG.addColorStop(1, `rgba(${tRgb},0.78)`);
  ctx.fillStyle = tipG;
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  fineFurStrokes(ctx, w, h, rnd, base, 3200);
  const out = canvasTexture(c, { aniso: 8 });
  _tailRingCache.set(key, out);
  return out;
}

let _simitTex = null;
export function simitTexture() {
  if (_simitTex) return _simitTex;
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const rnd = mulberry32(317);
  ctx.fillStyle = '#c47422';
  ctx.fillRect(0, 0, S, S);
  // Burgu simit hamuru dokusu
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(223,147,56,0.58)' : 'rgba(130,68,14,0.34)';
    ctx.lineWidth = 6 + rnd() * 3;
    ctx.beginPath();
    const x0 = (i / 16) * S;
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 18, S * 0.35, x0 - 14, S * 0.7, x0 + 8, S);
    ctx.stroke();
  }
  // ~260 kavrulmuş susam tanesi
  for (let i = 0; i < 260; i++) {
    ctx.save();
    ctx.translate(rnd() * S, rnd() * S);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = rnd() < 0.55 ? '#f5e4bc' : '#e6ca8a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.2 + rnd() * 0.9, 1.1 + rnd() * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  _simitTex = canvasTexture(c, { repeat: [3, 1], aniso: 6 });
  return _simitTex;
}

let _pyrGlassTex = null;
export function pyramidGlassTexture() {
  if (_pyrGlassTex) return _pyrGlassTex;
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  // Derin Boğaziçi safir-arduvaz cam taban gradyanı
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#0b1f30');
  g.addColorStop(0.55, '#133147');
  g.addColorStop(1, '#1b4259');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // Alt yarıda sıcak iç mekan atrium ışıltısı
  const warm = ctx.createRadialGradient(S * 0.5, S * 0.82, 18, S * 0.5, S * 0.8, S * 0.55);
  warm.addColorStop(0, 'rgba(255, 190, 105, 0.48)');
  warm.addColorStop(0.5, 'rgba(255, 152, 76, 0.20)');
  warm.addColorStop(1, 'rgba(255, 152, 76, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, S, S);
  // İç mekan kat ışık şeritleri (koyu mullion ızgarasının arkasında sıcak mimari derinlik)
  ctx.fillStyle = 'rgba(255, 206, 128, 0.26)';
  ctx.fillRect(0, S * 0.67, S, 18);
  ctx.fillRect(0, S * 0.84, S, 22);
  // Hafif gökyüzü yansıma şeritleri
  ctx.fillStyle = 'rgba(200, 232, 248, 0.08)';
  ctx.beginPath(); ctx.moveTo(0, S * 0.25); ctx.lineTo(S, S * 0.05); ctx.lineTo(S, S * 0.18); ctx.lineTo(0, S * 0.38); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, S * 0.52); ctx.lineTo(S, S * 0.36); ctx.lineTo(S, S * 0.42); ctx.lineTo(0, S * 0.58); ctx.closePath(); ctx.fill();
  // 6x6 çelik taşıyıcı mullion ızgarası + pahlı parlama kenarı + ince çapraz gergiler
  const N = 6, step = S / N;
  ctx.strokeStyle = 'rgba(120, 152, 174, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if ((i + j) % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(i * step, j * step);
        ctx.lineTo((i + 1) * step, (j + 1) * step);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i <= N; i++) {
    const p = i * step;
    ctx.fillStyle = '#10161d';
    ctx.fillRect(p - 4.5, 0, 9, S);
    ctx.fillRect(0, p - 4.5, S, 9);
    ctx.fillStyle = 'rgba(155, 195, 222, 0.34)';
    ctx.fillRect(p + 4, 0, 2, S);
    ctx.fillRect(0, p + 4, S, 2);
  }
  _pyrGlassTex = canvasTexture(c, { aniso: 8 });
  return _pyrGlassTex;
}

// ---------- Boğaziçi Güney Kampüs 3B Sanal Tur Prosedürel PBR Dokuları ----------
const _southStoneCache = new Map();
export function southCampusStoneTexture({ widthM = 18, heightM = 8, arched = true, seed = 41 } = {}) {
  const key = `${widthM}x${heightM}_${arched ? 1 : 0}_${seed}`;
  if (_southStoneCache.has(key)) return _southStoneCache.get(key);
  const w = 1024, h = 512;
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  const rc = makeCanvas(w, h), rx = rc.getContext('2d');
  const ec = makeCanvas(w, h), ex = ec.getContext('2d');
  const r = mulberry32(seed * 97 + 13);

  ctx.fillStyle = '#7e817c';
  ctx.fillRect(0, 0, w, h);
  rx.fillStyle = '#dcdcdc';
  rx.fillRect(0, 0, w, h);
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, w, h);

  // Kaba yontma 1024x512 gri-bej kireçtaşı (ashlar limestone) örgü sıraları + pah/derz derinliği
  const rowH = 24;
  const ashPal = ['#888c88', '#99978e', '#7c807c', '#a49f93', '#717573'];
  for (let y = 0; y < h; y += rowH) {
    ctx.fillStyle = 'rgba(28,28,24,0.34)';
    ctx.fillRect(0, y, w, 2.5);
    let x = ((y / rowH) % 2) * -36;
    while (x < w) {
      const bw = 44 + r() * 46;
      const pick = ashPal[(r() * ashPal.length) | 0];
      const base = shade(pick, (r() - 0.5) * 0.16);
      const sg = ctx.createLinearGradient(x, y, x, y + rowH);
      sg.addColorStop(0, shade(base, 0.09));
      sg.addColorStop(0.55, base);
      sg.addColorStop(1, shade(base, -0.10));
      ctx.fillStyle = sg;
      ctx.fillRect(x + 2, y + 2.5, bw - 4, rowH - 4);
      ctx.fillStyle = 'rgba(255,250,240,0.12)';
      ctx.fillRect(x + 2, y + 2.5, bw - 4, 2);
      ctx.fillStyle = 'rgba(20,20,18,0.22)';
      ctx.fillRect(x + 2, y + rowH - 3, bw - 4, 2);
      x += bw;
    }
  }
  speckle(ctx, w, h, w * h * 0.025, ['#5c5f5b', '#bcb8ad', '#484a47'], r, 1, 3.2, 0.24);

  // Zemin nem/yosun AO
  const ao = ctx.createLinearGradient(0, h * 0.68, 0, h);
  ao.addColorStop(0, 'rgba(26,26,22,0)');
  ao.addColorStop(1, 'rgba(26,26,22,0.42)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  // Köşe kesme beyaz taşları (dressed-stone corner quoins + keski derzi)
  const qH = 34;
  for (let y = 0; y < h; y += qH) {
    const qw = ((y / qH) % 2 === 0) ? 44 : 28;
    ctx.fillStyle = shade('#e2ddd1', (r() - 0.5) * 0.06);
    ctx.fillRect(0, y + 2, qw, qH - 4);
    ctx.fillRect(w - qw, y + 2, qw, qH - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, y, qw, 2);
    ctx.fillRect(w - qw, y, qw, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y + 2, qw, 2);
    ctx.fillRect(w - qw, y + 2, qw, 2);
  }

  // Kat silmeleri (stringcourses) + altında ince yağmur akıntısı patinası
  const floors = heightM > 6 ? 2 : 1;
  const fh = h / floors;
  for (let f = 0; f <= floors; f++) {
    const sy = h - f * fh;
    ctx.fillStyle = '#e2ddd1';
    ctx.fillRect(0, sy - 9, w, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, sy + 7, w, 6);
    const drip = ctx.createLinearGradient(0, sy + 12, 0, sy + 42);
    drip.addColorStop(0, 'rgba(30,30,26,0.20)');
    drip.addColorStop(1, 'rgba(30,30,26,0)');
    ctx.fillStyle = drip;
    ctx.fillRect(0, sy + 12, w, 30);
  }

  // Kemerli veya çok bölmeli beyaz giyotin pencereler (yüksek çözünürlüklü 1024x512!)
  const bays = Math.max(2, Math.round(widthM / 3.1));
  const bw = (w - 104) / bays;
  const warmCols = ['#ffcf82', '#ffdc9e', '#ffc268', '#ffe9bd'];
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const cx = 52 + b * bw + bw / 2;
      const ww = Math.min(bw * 0.54, 92);
      const wh = fh * (f === 0 ? 0.58 : 0.62);
      const x = cx - ww / 2;
      const y = h - (f + 1) * fh + (fh - wh) * 0.44;
      const isArch = arched && (f === floors - 1 || bays <= 4);

      const drawWinPath = (tCtx, pad = 0) => {
        tCtx.beginPath();
        if (isArch) {
          const rad = ww / 2 + pad;
          tCtx.moveTo(x - pad, y + wh + pad);
          tCtx.lineTo(x - pad, y + ww / 2);
          tCtx.arc(cx, y + ww / 2, rad, Math.PI, 0);
          tCtx.lineTo(x + ww + pad, y + wh + pad);
        } else {
          tCtx.rect(x - pad, y - pad, ww + pad * 2, wh + pad * 2);
        }
        tCtx.closePath();
      };

      // Oyuk gölgesi + beyaz kesme taş söve + denizlik
      drawWinPath(ctx, 13);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fill();
      drawWinPath(ctx, 9);
      ctx.fillStyle = '#e5e0d4';
      ctx.fill();
      ctx.fillStyle = '#cbc5b8';
      ctx.fillRect(x - 14, y + wh + 4, ww + 28, 12);

      // Gökyüzü yansıtmalı cam + pürüzsüz roughness
      const gg = ctx.createLinearGradient(x, y, x, y + wh);
      gg.addColorStop(0, '#6a8eb0');
      gg.addColorStop(0.45, '#2b4359');
      gg.addColorStop(1, '#0e1722');
      drawWinPath(ctx, 0);
      ctx.fillStyle = gg;
      ctx.fill();
      drawWinPath(rx, 0);
      rx.fillStyle = '#101010';
      rx.fill();

      // Sıcak akşam iç mekan ışığı + perde silueti
      if (r() < 0.72) {
        drawWinPath(ex, -2);
        ex.fillStyle = warmCols[(r() * warmCols.length) | 0];
        ex.globalAlpha = 0.62 + r() * 0.30;
        ex.fill();
        ex.globalAlpha = 1;
        if (r() < 0.5) {
          ex.fillStyle = 'rgba(20,16,12,0.22)';
          ex.fillRect(x, y, ww * 0.28, wh);
        }
      }

      // Beyaz pencere kayıtları (gece emissive & roughness haritalarından da kesilerek net görünür!)
      ctx.fillStyle = '#ece8df';
      ctx.fillRect(cx - 3, y + (isArch ? ww * 0.2 : 0), 6, wh - (isArch ? ww * 0.2 : 0));
      ctx.fillRect(x, y + wh * 0.45, ww, 6);
      ctx.fillRect(x, y + wh * 0.74, ww, 5);
      rx.fillStyle = '#d0d0d0';
      rx.fillRect(cx - 3, y + (isArch ? ww * 0.2 : 0), 6, wh - (isArch ? ww * 0.2 : 0));
      rx.fillRect(x, y + wh * 0.45, ww, 6);
      rx.fillRect(x, y + wh * 0.74, ww, 5);
      ex.fillStyle = '#000000';
      ex.fillRect(cx - 4, y + (isArch ? ww * 0.16 : 0), 8, wh - (isArch ? ww * 0.16 : 0));
      ex.fillRect(x, y + wh * 0.44, ww, 8);
      ex.fillRect(x, y + wh * 0.73, ww, 7);
    }
  }

  const out = {
    map: canvasTexture(c, { aniso: 12 }),
    normal: normalFromCanvas(c, { strength: 2.8 }),
    roughness: canvasTexture(rc, { srgb: false, aniso: 6 }),
    emissive: canvasTexture(ec, { aniso: 6 })
  };
  _southStoneCache.set(key, out);
  return out;
}

let _clockDialTex = null;
export function clockDialTexture() {
  if (_clockDialTex) return _clockDialTex;
  const S = 256, cx = S / 2, cy = S / 2, rad = 114;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.beginPath(); ctx.arc(cx, cy, rad + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2633'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f4eb'; ctx.fill();
  ctx.strokeStyle = '#c8c0ad'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, rad - 8, 0, Math.PI * 2); ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHr = i % 5 === 0;
    const r0 = isHr ? rad - 26 : rad - 16;
    const r1 = rad - 8;
    ctx.strokeStyle = isHr ? '#1a2430' : '#6b7280';
    ctx.lineWidth = isHr ? 5.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = '#1f3a5f';
  ctx.font = '700 22px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1863', cx, cy + 48);
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#1a2430'; ctx.fill();
  _clockDialTex = canvasTexture(c, { aniso: 8 });
  return _clockDialTex;
}

let _bballCourtTex = null;
export function basketballCourtTexture() {
  if (_bballCourtTex) return _bballCourtTex;
  const W = 512, H = 512, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const rnd = mulberry32(1896);
  // Turuncu dış apron
  ctx.fillStyle = '#c96a2b';
  ctx.fillRect(0, 0, W, H);
  // Canlı mavi akrilik oyun alanı
  const padX = 46, padY = 40;
  ctx.fillStyle = '#1c5fa8';
  ctx.fillRect(padX, padY, W - padX * 2, H - padY * 2);
  speckle(ctx, W, H, 12000, ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.08)'], rnd, 1, 1.8, 0.25);

  // Boyalı pota altları
  ctx.fillStyle = '#164d8c';
  ctx.fillRect(W / 2 - 58, padY, 116, 108);
  ctx.fillRect(W / 2 - 58, H - padY - 108, 116, 108);

  // Beyaz çizgiler
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 6;
  ctx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);
  ctx.beginPath(); ctx.moveTo(padX, H / 2); ctx.lineTo(W - padX, H / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(W / 2 - 58, padY, 116, 108);
  ctx.strokeRect(W / 2 - 58, H - padY - 108, 116, 108);
  ctx.beginPath(); ctx.arc(W / 2, padY + 108, 42, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H - padY - 108, 42, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, padY + 26, 148, 0.16 * Math.PI, 0.84 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H - padY - 26, 148, 1.16 * Math.PI, 1.84 * Math.PI); ctx.stroke();

  _bballCourtTex = canvasTexture(c, { aniso: 8 });
  return _bballCourtTex;
}

const _boGateCache = new Map();
export function boGateSignTexture(title = 'BOĞAZİÇİ ÜNİVERSİTESİ', sub = '1863') {
  const key = `${title}|${sub}`;
  if (_boGateCache.has(key)) return _boGateCache.get(key);
  const W = 1536, H = 192, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const r = mulberry32(1863);
  ctx.fillStyle = '#e7e1d4';
  ctx.fillRect(0, 0, W, H);
  // İnce İstanbul traverten / küfeki taşı dokusu
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(130,118,98,0.08)' : 'rgba(255,252,245,0.12)';
    ctx.fillRect(0, r() * H, W, 2 + r() * 5);
  }
  speckle(ctx, W, H, 3600, ['#a59b89', '#f6f2e9', '#beb4a0'], r, 1, 2.0, 0.22);
  ctx.strokeStyle = '#c4baa6';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, H - 12, W, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.fillRect(0, 0, W, 6);

  const maxW = W - 140;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(56, 36, 12, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  fitFont(ctx, title, maxW, 68, 28, '800', 'Georgia, serif');
  ctx.fillStyle = '#b28124';
  ctx.fillText(title, W / 2, 84, maxW);
  fitFont(ctx, sub, maxW, 36, 18, '700', 'Georgia, serif');
  ctx.fillStyle = '#1c385c';
  ctx.fillText(sub, W / 2, 144, maxW);
  const out = canvasTexture(c, { aniso: 12 });
  _boGateCache.set(key, out);
  return out;
}

let _tourHotspotTex = null;
export function tourHotspotTexture() {
  if (_tourHotspotTex) return _tourHotspotTex;
  const S = 128, cx = S / 2, cy = S / 2;
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16, 62, 112, 0.78)';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#228be6';
  ctx.stroke();
  // İç beyaz yukarı/ileri chevron oku (sanaltur.bogazici.edu.tr imzası)
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy + 8);
  ctx.lineTo(cx, cy - 18);
  ctx.lineTo(cx + 22, cy + 8);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  _tourHotspotTex = canvasTexture(c, { aniso: 4 });
  return _tourHotspotTex;
}
