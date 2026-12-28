// Fotogerçekçi Canlı & Karakter PBR Doku Üreticisi (İnsan Yüzü/Saçı, Dokuma Kumaşlar, Kaya Güvercini Tüyleri, Kedi Burun Derisi)
import { makeCanvas, canvasTexture, normalFromCanvas, roughnessFromCanvas, mulberry32, shade } from '../textures.js';

const _faceCache = new Map();
const _hairCache = new Map();
const _fabricCache = new Map();
const _pigeonBodyCache = new Map();
const _pigeonWingCache = new Map();
const _pigeonTailCache = new Map();
let _catNoseNorm = null;

// SphereGeometry.rotateY(-PI/2) sonrası u=0.50 (cx=256) tam +Z ön yüz, u=0/1 ense (-Z dikiş gizli!)
export function humanFaceTextures(skinHex = '#e2b898', seed = 1) {
  const key = `${skinHex}|${seed}`;
  if (_faceCache.has(key)) return _faceCache.get(key);
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(seed * 97 + 13);
  const cx = S / 2;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, S, S);

  // Doğal bölgesel yüz tonları (alın sıcak, elmacık pembe, çene/boyun yumuşak gölge)
  const foreG = ctx.createRadialGradient(cx, 185, 8, cx, 185, 88);
  foreG.addColorStop(0, shade(skinHex, 0.14));
  foreG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = foreG; ctx.fillRect(0, 0, S, S);

  for (const ox of [-52, 52]) {
    const chG = ctx.createRadialGradient(cx + ox, 268, 4, cx + ox, 268, 42);
    chG.addColorStop(0, 'rgba(214,114,104,0.30)');
    chG.addColorStop(1, 'rgba(214,114,104,0)');
    ctx.fillStyle = chG; ctx.fillRect(0, 0, S, S);
  }
  const noseW = ctx.createRadialGradient(cx, 266, 2, cx, 266, 24);
  noseW.addColorStop(0, 'rgba(216,120,106,0.18)');
  noseW.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = noseW; ctx.fillRect(0, 0, S, S);

  const jawG = ctx.createLinearGradient(0, 345, 0, S);
  jawG.addColorStop(0, 'rgba(65,36,24,0)');
  jawG.addColorStop(0.55, 'rgba(65,36,24,0.18)');
  jawG.addColorStop(1, 'rgba(42,24,18,0.32)');
  ctx.fillStyle = jawG; ctx.fillRect(0, 345, S, S - 345);

  // İnce cilt mikro-gözenekleri
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = r() < 0.55 ? 'rgba(92,58,42,0.08)' : 'rgba(255,244,232,0.07)';
    ctx.fillRect(r() * S, r() * S, 1.3, 1.3);
  }

  // Kaşlar (ince yönlü kıl darbeleriyle doğal kavis)
  for (const side of [-1, 1]) {
    ctx.strokeStyle = shade(skinHex, -0.68);
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.2;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(cx + side * 16, 224);
    ctx.quadraticCurveTo(cx + side * 34, 214, cx + side * 54, 226);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      const bx = cx + side * (16 + t * 38);
      const by = 224 - Math.sin(t * Math.PI) * 7;
      ctx.beginPath(); ctx.moveTo(bx, by + 2); ctx.lineTo(bx + side * 3.5, by - 4.5); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Üst göz kapağı kıvrımı & ince kirpik gölge hattı (3B parlak gözlerin çerçevesi)
  for (const side of [-1, 1]) {
    const ex = cx + side * 34;
    ctx.strokeStyle = 'rgba(54,32,24,0.34)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - 16, 244);
    ctx.quadraticCurveTo(ex, 236, ex + 16, 244);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(26,18,16,0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - 15, 250);
    ctx.quadraticCurveTo(ex, 242, ex + 15, 250);
    ctx.stroke();
  }

  // Yumuşak burun kanadı & burun deliği gölgeleri
  ctx.fillStyle = 'rgba(84,48,36,0.34)';
  for (const ox of [-9, 9]) {
    ctx.beginPath(); ctx.ellipse(cx + ox, 286, 4.8, 2.8, ox > 0 ? 0.25 : -0.25, 0, Math.PI * 2); ctx.fill();
  }

  // Doğal Cupid yayı dudaklar
  const lipTone = shade(skinHex, -0.22);
  ctx.fillStyle = lipTone;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 314);
  ctx.quadraticCurveTo(cx - 8, 305, cx, 310);
  ctx.quadraticCurveTo(cx + 8, 305, cx + 22, 314);
  ctx.quadraticCurveTo(cx, 317, cx - 22, 314);
  ctx.fill();
  ctx.fillStyle = 'rgba(182,92,86,0.58)';
  ctx.beginPath();
  ctx.moveTo(cx - 20, 314);
  ctx.quadraticCurveTo(cx, 328, cx + 20, 314);
  ctx.quadraticCurveTo(cx, 317, cx - 20, 314);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = 'rgba(86,40,38,0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 21, 314);
  ctx.quadraticCurveTo(cx, 317, cx + 21, 314);
  ctx.stroke();
  // Alt dudak yumuşak ışık parıltısı
  ctx.fillStyle = 'rgba(255,226,218,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, 320, 8.5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  const out = {
    map: canvasTexture(c, { aniso: 8 }),
    normal: normalFromCanvas(c, { strength: 1.25 }),
    roughness: roughnessFromCanvas(c, { min: 0.46, max: 0.72 })
  };
  _faceCache.set(key, out);
  return out;
}

export function hairStrandTextures(hairHex = '#2a1f18', seed = 1) {
  const key = `${hairHex}|${seed}`;
  if (_hairCache.has(key)) return _hairCache.get(key);
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(seed * 73 + 5);
  ctx.fillStyle = hairHex;
  ctx.fillRect(0, 0, S, S);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3500; i++) {
    const x = r() * S, y = r() * S;
    const len = 18 + r() * 44;
    const sway = (r() - 0.5) * 8;
    ctx.strokeStyle = r() < 0.45 ? shade(hairHex, -0.34) : shade(hairHex, 0.24);
    ctx.globalAlpha = 0.22 + r() * 0.28;
    ctx.lineWidth = 0.8 + r() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway, y + len * 0.5, x + sway * 0.35, y + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const out = {
    map: canvasTexture(c, { repeat: [2, 2], aniso: 6 }),
    normal: normalFromCanvas(c, { repeat: [2, 2], strength: 2.2 })
  };
  _hairCache.set(key, out);
  return out;
}

export function fabricWeaveTextures(colorHex = '#2a4666', kind = 'wool', seed = 1) {
  const key = `${colorHex}|${kind}|${seed}`;
  if (_fabricCache.has(key)) return _fabricCache.get(key);
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(seed * 41 + 9);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, S, S);

  if (kind === 'denim') {
    ctx.strokeStyle = 'rgba(218,228,242,0.14)';
    ctx.lineWidth = 1.4;
    for (let i = -S; i < S * 2; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
    }
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(230,238,248,0.12)' : 'rgba(12,18,28,0.14)';
      ctx.fillRect(r() * S, r() * S, 2.2, 1.0);
    }
  } else if (kind === 'knit') {
    const colW = 10, rowH = 8;
    for (let y = 0; y < S; y += rowH) {
      for (let x = 0; x < S; x += colW) {
        ctx.strokeStyle = x % (colW * 2) === 0 ? shade(colorHex, 0.18) : shade(colorHex, -0.22);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(x + 1, y); ctx.lineTo(x + colW * 0.5, y + rowH - 1); ctx.lineTo(x + colW - 1, y);
        ctx.stroke();
      }
    }
  } else if (kind === 'canvas') {
    for (let y = 0; y < S; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, S, 2);
    }
    for (let x = 0; x < S; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, 0, 2, S);
    }
    // İnce çanta dikiş hattı
    ctx.strokeStyle = 'rgba(240,230,210,0.22)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(10, 10, S - 20, S - 20);
    ctx.setLineDash([]);
  } else {
    // 'wool' herringbone / tweed
    for (let y = 0; y < S; y += 6) {
      for (let x = 0; x < S; x += 12) {
        ctx.strokeStyle = ((x / 12) | 0) % 2 ? shade(colorHex, 0.10) : shade(colorHex, -0.14);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 6, y + 6); ctx.lineTo(x + 12, y);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(r() * S, r() * S, 1.5, 1.5);
    }
  }

  const out = {
    map: canvasTexture(c, { repeat: [2, 2], aniso: 6 }),
    normal: normalFromCanvas(c, { repeat: [2, 2], strength: 2.0 }),
    roughness: roughnessFromCanvas(c, { repeat: [2, 2], min: 0.72, max: 0.96 })
  };
  _fabricCache.set(key, out);
  return out;
}

export function pigeonPlumageTextures(variant = 0) {
  if (_pigeonBodyCache.has(variant)) return _pigeonBodyCache.get(variant);
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(301 + variant * 59);
  const palettes = [
    { base: '#8592a2', edge: '#a6b1be', dark: '#545f6e', patch: '#3b4450' }, // Klasik İstanbul kaya güvercini
    { base: '#5f6a78', edge: '#8c97a6', dark: '#2c343e', patch: '#20262e' }, // Çakıllı / benekli
    { base: '#d7dde4', edge: '#eef2f6', dark: '#8d99a8', patch: '#647284' }  // Gümüş-beyaz alaca
  ];
  const P = palettes[variant % palettes.length];
  ctx.fillStyle = P.base;
  ctx.fillRect(0, 0, S, S);

  // Örtüşen kiremit biçimli gövde tüyleri (scalloped plumage)
  const rows = 20, cols = 14, rh = S / rows, cw = S / cols;
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x <= cols; x++) {
      const ox = (y % 2) * (cw * 0.5);
      const fx = x * cw + ox, fy = y * rh;
      const isCheck = variant === 1 ? r() < 0.48 : (variant === 2 ? r() < 0.22 : r() < 0.14);
      const col = isCheck ? P.dark : shade(P.base, (r() - 0.5) * 0.16);
      const fg = ctx.createRadialGradient(fx + cw * 0.5, fy + rh * 0.4, 2, fx + cw * 0.5, fy + rh * 0.5, cw * 0.65);
      fg.addColorStop(0, shade(col, 0.12));
      fg.addColorStop(0.76, col);
      fg.addColorStop(1, P.edge);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(fx + cw * 0.5, fy + rh * 0.55, cw * 0.56, rh * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,26,34,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  const out = {
    map: canvasTexture(c, { aniso: 8 }),
    normal: normalFromCanvas(c, { strength: 2.1 })
  };
  _pigeonBodyCache.set(variant, out);
  return out;
}

export function pigeonWingTexture(variant = 0) {
  if (_pigeonWingCache.has(variant)) return _pigeonWingCache.get(variant);
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const palettes = [
    { covert: '#8c99a8', bar: '#1e242c', prim: '#4d5866', tip: '#181e24' },
    { covert: '#586472', bar: '#171c22', prim: '#38424d', tip: '#12161c' },
    { covert: '#dfe4ea', bar: '#3f4a58', prim: '#b4bec9', tip: '#495564' }
  ];
  const P = palettes[variant % palettes.length];
  ctx.clearRect(0, 0, S, S);

  // 7 yelpaze şeklinde ayrılmış uçuş teleği (primary feathers — dış kenar şeffaf boşluklu!)
  for (let i = 0; i < 7; i++) {
    const f = i / 6;
    const x0 = 18 + f * 36;
    const y0 = 26 + f * 12;
    const len = 212 - f * 48;
    const ang = -0.10 + f * 0.58;
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(ang);
    const fg = ctx.createLinearGradient(0, 0, len, 0);
    fg.addColorStop(0, P.covert);
    fg.addColorStop(0.55, P.prim);
    fg.addColorStop(1, P.tip);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(len * 0.5, 0, len * 0.52, 16 - f * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Telek orta sapı (rachis)
    ctx.strokeStyle = 'rgba(235,240,245,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.96, 0); ctx.stroke();
    ctx.restore();
  }

  // Üst örtü tüyleri (3 örtüşen sıra + ikonik çift siyah kaya güvercini kanat bandı!)
  for (let row = 0; row < 3; row++) {
    const rx = 20 + row * 34;
    for (let j = 0; j < 6; j++) {
      const ry = 22 + j * 28 + (row % 2) * 8;
      ctx.fillStyle = row === 2 ? P.bar : shade(P.covert, row * -0.06);
      ctx.beginPath();
      ctx.ellipse(rx + 26, ry, 28, 17, 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // İkinci koyu kanat bandı
  ctx.fillStyle = P.bar;
  ctx.beginPath();
  ctx.ellipse(126, 98, 14, 72, 0.24, 0, Math.PI * 2);
  ctx.fill();

  const out = {
    map: canvasTexture(c, { aniso: 8 }),
    normal: normalFromCanvas(c, { strength: 2.0 })
  };
  _pigeonWingCache.set(variant, out);
  return out;
}

export function pigeonTailTexture(variant = 0) {
  if (_pigeonTailCache.has(variant)) return _pigeonTailCache.get(variant);
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const baseCol = variant === 2 ? '#e2e7ec' : (variant === 1 ? '#616c7a' : '#7b8898');
  const bandCol = variant === 2 ? '#3d4754' : '#1b2028';
  ctx.clearRect(0, 0, S, S);

  // 9 yelpaze şeklinde kuyruk tüyü (dış kenarda beyaz şerit + koyu uç bandı)
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4; // -1..1
    const isOuter = Math.abs(i - 4) === 4;
    ctx.save();
    ctx.translate(S / 2, 16);
    ctx.rotate(u * 0.42);
    const fg = ctx.createLinearGradient(0, 0, 0, 218);
    fg.addColorStop(0, baseCol);
    fg.addColorStop(0.68, baseCol);
    fg.addColorStop(0.72, bandCol);
    fg.addColorStop(0.95, bandCol);
    fg.addColorStop(1, isOuter ? '#f2f5f8' : shade(bandCol, 0.12));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(0, 112, 18, 112, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isOuter) {
      ctx.strokeStyle = 'rgba(245,248,252,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(u > 0 ? 15 : -15, 22);
      ctx.lineTo(u > 0 ? 15 : -15, 196);
      ctx.stroke();
    }
    ctx.restore();
  }
  const tex = canvasTexture(c, { aniso: 8 });
  _pigeonTailCache.set(variant, tex);
  return tex;
}

export function catNoseNormalTexture() {
  if (_catNoseNorm) return _catNoseNorm;
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(991);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) {
    const x = r() * S, y = r() * S, rad = 1.2 + r() * 1.8;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(235,235,235,0.75)');
    g.addColorStop(1, 'rgba(65,65,65,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  }
  _catNoseNorm = normalFromCanvas(c, { repeat: [1, 1], strength: 2.0 });
  return _catNoseNorm;
}
