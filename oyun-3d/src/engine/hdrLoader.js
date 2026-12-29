// Bağımsız Radiance .hdr (RGBE + RLE) Yükleyici — CSP uyumlu, harici bağımlılıksız Equirectangular HDRI
import * as THREE from '../../vendor/three/build/three.module.min.js';

function readLine(bytes, state) {
  let out = '';
  while (state.pos < bytes.length) {
    const ch = bytes[state.pos++];
    if (ch === 0x0a) break;
    if (ch !== 0x0d) out += String.fromCharCode(ch);
  }
  return out;
}

export function parseRGBE(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const state = { pos: 0 };

  const magic = readLine(bytes, state);
  if (!magic.startsWith('#?RADIANCE') && !magic.startsWith('#?RGBE')) {
    throw new Error(`Geçersiz Radiance HDR imzası: ${magic}`);
  }

  let format = '';
  while (state.pos < bytes.length) {
    const line = readLine(bytes, state);
    if (line === '') break;
    if (line.startsWith('FORMAT=')) format = line.slice(7).trim();
  }
  if (format && format !== '32-bit_rle_rgbe') {
    throw new Error(`Desteklenmeyen HDR formatı: ${format}`);
  }

  const resLine = readLine(bytes, state);
  const m = resLine.match(/^-Y\s+(\d+)\s+\+X\s+(\d+)/);
  if (!m) {
    throw new Error(`HDR çözünürlük satırı okunamadı: ${resLine}`);
  }
  const height = parseInt(m[1], 10);
  const width = parseInt(m[2], 10);
  if (!width || !height || width > 4096 || height > 4096) {
    throw new Error(`Geçersiz HDR boyutları: ${width}x${height}`);
  }

  const floatData = new Float32Array(width * height * 4);
  const scanline = new Uint8Array(width * 4);

  for (let y = 0; y < height; y++) {
    const b0 = bytes[state.pos];
    const b1 = bytes[state.pos + 1];
    const b2 = bytes[state.pos + 2];
    const b3 = bytes[state.pos + 3];
    const isNewRLE = (b0 === 2 && b1 === 2 && ((b2 & 0x80) === 0) && (((b2 << 8) | b3) === width));

    if (!isNewRLE || width < 8 || width > 0x7fff) {
      // Sıkıştırılmamış RGBE satırı
      for (let i = 0; i < width * 4; i++) {
        scanline[i] = bytes[state.pos++];
      }
    } else {
      state.pos += 4;
      for (let ch = 0; ch < 4; ch++) {
        let x = 0;
        while (x < width && state.pos < bytes.length) {
          let count = bytes[state.pos++];
          if (count > 128) {
            count -= 128;
            const val = bytes[state.pos++];
            for (let k = 0; k < count && x < width; k++) {
              scanline[ch * width + x++] = val;
            }
          } else {
            for (let k = 0; k < count && x < width; k++) {
              scanline[ch * width + x++] = bytes[state.pos++];
            }
          }
        }
      }
    }

    // Üstten alta -> Three.js DataTexture için alttan üste çevir (flipY=false ile tutarlı)
    const dstY = (height - 1 - y);
    for (let x = 0; x < width; x++) {
      let r, g, b, e;
      if (isNewRLE && width >= 8 && width <= 0x7fff) {
        r = scanline[x];
        g = scanline[width + x];
        b = scanline[width * 2 + x];
        e = scanline[width * 3 + x];
      } else {
        const si = x * 4;
        r = scanline[si];
        g = scanline[si + 1];
        b = scanline[si + 2];
        e = scanline[si + 3];
      }
      const di = (dstY * width + x) * 4;
      if (e > 0) {
        const scale = Math.pow(2.0, e - 128 - 8);
        floatData[di] = r * scale;
        floatData[di + 1] = g * scale;
        floatData[di + 2] = b * scale;
        floatData[di + 3] = 1.0;
      } else {
        floatData[di] = 0;
        floatData[di + 1] = 0;
        floatData[di + 2] = 0;
        floatData[di + 3] = 1.0;
      }
    }
  }

  return { width, height, data: floatData };
}

export async function loadRGBE(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HDR yüklenemedi (${res.status}): ${url}`);
  const buf = await res.arrayBuffer();
  const parsed = parseRGBE(buf);
  const tex = new THREE.DataTexture(parsed.data, parsed.width, parsed.height, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
