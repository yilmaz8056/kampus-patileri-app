// Botanik 2x2 Yaprak & Çam İğnesi PBR Atlasları + Derin Çatlaklı Gövde Kabuğu Dokusu
import { makeCanvas, canvasTexture, normalFromCanvas, roughnessFromCanvas, mulberry32, shade } from '../textures.js';

let _broadleafAtlas = null;
let _pineAtlas = null;
let _barkSet = null;

function drawPlaneLeaf(ctx, x, y, size, angle, col, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // 5-loplu İstanbul Doğu Çınarı (Platanus orientalis) yaprağı
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.24);
  ctx.lineTo(-size * 0.56, size * 0.14);
  ctx.lineTo(-size * 0.34, -size * 0.06);
  ctx.lineTo(-size * 0.68, -size * 0.24);
  ctx.lineTo(-size * 0.24, -size * 0.32);
  ctx.lineTo(0, -size * 0.78);
  ctx.lineTo(size * 0.24, -size * 0.32);
  ctx.lineTo(size * 0.68, -size * 0.24);
  ctx.lineTo(size * 0.34, -size * 0.06);
  ctx.lineTo(size * 0.56, size * 0.14);
  ctx.closePath();
  ctx.fill();

  // İnce orta damar & yan damarlar
  ctx.strokeStyle = shade(col, 0.26);
  ctx.lineWidth = Math.max(1.0, size * 0.032);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.20); ctx.lineTo(0, -size * 0.68);
  ctx.moveTo(0, -size * 0.10); ctx.lineTo(-size * 0.54, -size * 0.22);
  ctx.moveTo(0, -size * 0.10); ctx.lineTo(size * 0.54, -size * 0.22);
  ctx.stroke();

  // Yaprak kenar hafif güneş vurgusu
  if (r() < 0.55) {
    ctx.strokeStyle = shade(col, 0.16);
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  ctx.restore();
}

export function broadleafAtlasTextures() {
  if (_broadleafAtlas) return _broadleafAtlas;
  const S = 512, Q = 256;
  const cv = makeCanvas(S, S), ctx = cv.getContext('2d');
  const rc = makeCanvas(S, S), rx = rc.getContext('2d');
  const r = mulberry32(4501);

  ctx.clearRect(0, 0, S, S);
  rx.fillStyle = '#a0a0a0';
  rx.fillRect(0, 0, S, S);

  const greens = ['#4c723e', '#5d8848', '#6e9a54', '#81a85e', '#446838', '#989a56'];

  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * Q;
    const oy = Math.floor(q / 2) * Q;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 2, oy + 2, Q - 4, Q - 4);
    ctx.clip();

    // Merkez odunsu ince dal
    ctx.strokeStyle = '#534131';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + Q * 0.5, oy + Q * 0.94);
    ctx.quadraticCurveTo(ox + Q * (0.44 + (q % 2) * 0.12), oy + Q * 0.54, ox + Q * 0.5, oy + Q * 0.14);
    ctx.stroke();

    const nLeaves = 12 + (q % 3);
    for (let i = 0; i < nLeaves; i++) {
      const t = i / (nLeaves - 1);
      const lx = ox + Q * (0.20 + r() * 0.60);
      const ly = oy + Q * (0.18 + t * 0.68);
      const distC = Math.hypot((lx - (ox + Q * 0.5)) / Q, (ly - (oy + Q * 0.5)) / Q);
      if (distC > 0.42) continue;
      const col = r() < 0.11 ? '#b28b4a' : greens[(r() * greens.length) | 0];
      const sz = 44 + r() * 28;
      const ang = Math.atan2(lx - (ox + Q * 0.5), (oy + Q * 0.52) - ly) + (r() - 0.5) * 0.6;
      drawPlaneLeaf(ctx, lx, ly, sz, ang, shade(col, (r() - 0.45) * 0.16), r);

      // Roughness kütikül parlaklık çeşitlemesi (yağmur ve güneşte doğal yaprak parıltısı)
      const rv = Math.round(112 + r() * 68);
      rx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rx.beginPath();
      rx.arc(lx, ly, sz * 0.45, 0, Math.PI * 2);
      rx.fill();
    }
    ctx.restore();
  }

  _broadleafAtlas = {
    map: canvasTexture(cv, { aniso: 8 }),
    normal: normalFromCanvas(cv, { strength: 2.4 }),
    roughness: canvasTexture(rc, { srgb: false, aniso: 4 })
  };
  return _broadleafAtlas;
}

export function pineAtlasTextures() {
  if (_pineAtlas) return _pineAtlas;
  const S = 512, Q = 256;
  const cv = makeCanvas(S, S), ctx = cv.getContext('2d');
  const rc = makeCanvas(S, S), rx = rc.getContext('2d');
  const r = mulberry32(4507);

  ctx.clearRect(0, 0, S, S);
  rx.fillStyle = '#9c9c9c';
  rx.fillRect(0, 0, S, S);

  const needles = ['#2a4a30', '#39603c', '#4b744b', '#5e8856', '#26422b'];

  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * Q;
    const oy = Math.floor(q / 2) * Q;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 2, oy + 2, Q - 4, Q - 4);
    ctx.clip();

    const cx = ox + Q * 0.5, cy = oy + Q * 0.52;
    ctx.strokeStyle = '#4c3828';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, oy + Q * 0.92);
    ctx.lineTo(cx + (q % 2 ? 12 : -12), oy + Q * 0.24);
    ctx.stroke();

    // 190 ışın şeklinde Akdeniz Fıstık Çamı iğne kümesi
    const count = 190;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (r() - 0.5) * 0.24;
      const rad0 = 8 + r() * 44;
      const len = 34 + r() * 42;
      const bx = cx + Math.cos(ang) * rad0 * 0.72;
      const by = cy + Math.sin(ang) * rad0 * 0.68;
      const ex = bx + Math.cos(ang + (r() - 0.5) * 0.35) * len;
      const ey = by + Math.sin(ang + (r() - 0.5) * 0.35) * len;
      ctx.strokeStyle = needles[(r() * needles.length) | 0];
      ctx.lineWidth = 2.6 + r() * 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo((bx + ex) * 0.5, (by + ey) * 0.5 - 5, ex, ey);
      ctx.stroke();
    }
    // Küçük kahverengi çam kozalağı vurgusu
    const coneN = 1 + (q % 2);
    for (let k = 0; k < coneN; k++) {
      const px = cx + (r() - 0.5) * 42, py = cy + (r() - 0.5) * 34;
      ctx.fillStyle = '#5e3d24';
      ctx.beginPath(); ctx.ellipse(px, py, 9, 13, (r() - 0.5) * 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3b2414'; ctx.lineWidth = 1.4; ctx.stroke();
    }

    const rv = Math.round(138 + r() * 42);
    rx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rx.beginPath(); rx.arc(cx, cy, Q * 0.38, 0, Math.PI * 2); rx.fill();
    ctx.restore();
  }

  _pineAtlas = {
    map: canvasTexture(cv, { aniso: 8 }),
    normal: normalFromCanvas(cv, { strength: 2.6 }),
    roughness: canvasTexture(rc, { srgb: false, aniso: 4 })
  };
  return _pineAtlas;
}

export function enhancedBarkTextures() {
  if (_barkSet) return _barkSet;
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), r = mulberry32(4519);
  ctx.fillStyle = '#473628';
  ctx.fillRect(0, 0, S, S);

  // Dikey derin çatlaklı kabuk plakaları
  for (let i = 0; i < 160; i++) {
    const x = r() * S;
    const w = 6 + r() * 20;
    const col = shade('#4a392a', (r() - 0.5) * 0.44);
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, w, S);
    ctx.fillStyle = 'rgba(18,12,8,0.58)';
    ctx.fillRect(x, 0, 2.2, S);
  }
  // Çınar ağacı karakteristik pul pul dökülen açık kabuk lekeleri
  for (let i = 0; i < 36; i++) {
    const px = r() * S, py = r() * S;
    ctx.fillStyle = shade('#867c6a', (r() - 0.5) * 0.18);
    ctx.globalAlpha = 0.28 + r() * 0.22;
    ctx.beginPath();
    ctx.ellipse(px, py, 12 + r() * 22, 26 + r() * 44, (r() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // İnce dikey yarıklar & liken/yosun benekleri
  for (let i = 0; i < 420; i++) {
    const x = r() * S, y = r() * S;
    ctx.strokeStyle = 'rgba(15,10,6,0.52)';
    ctx.lineWidth = 1.4 + r() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 8, y + 26, x + (r() - 0.5) * 6, y + 54);
    ctx.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = r() < 0.28 ? 'rgba(84,108,58,0.34)' : 'rgba(28,22,16,0.28)';
    ctx.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 4);
  }

  _barkSet = {
    map: canvasTexture(c, { repeat: [1, 2], aniso: 8 }),
    normal: normalFromCanvas(c, { repeat: [1, 2], strength: 4.0 }),
    roughness: roughnessFromCanvas(c, { repeat: [1, 2], min: 0.78, max: 0.98 })
  };
  return _barkSet;
}
