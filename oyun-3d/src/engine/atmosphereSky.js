// Pillar 5: Fiziksel Rayleigh/Mie Gökyüzü, 8-Adımlı 3B Raymarched Volümetrik Bulutlar, Ay & Samanyolu
import * as THREE from '../../vendor/three/build/three.module.min.js';

export function createPhysicalSkyMaterial(skyUniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHor, uSunDir;
      uniform float uNight, uTime, uCloudCover, uLightning, uMobileSky;
      varying vec3 vDir;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

      float noise2(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          vec2 q = p.xz + p.y * 0.72;
          v += a * noise2(q);
          p.xz = rot * p.xz * 2.06 + vec2(1.7, 9.2);
          p.y *= 1.85;
          a *= 0.50;
        }
        return v;
      }

      float fbm3Fast(vec3 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          vec2 q = p.xz + p.y * 0.72;
          v += a * noise2(q);
          p.xz = rot * p.xz * 2.08 + vec2(1.7, 9.2);
          p.y *= 1.85;
          a *= 0.48;
        }
        return v;
      }

      // Henyey-Greenstein Mie ileri saçılım fazı
      float hgPhase(float cosT, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * cosT, 0.0005), 1.5));
      }

      // 3B bulut hacim yoğunluğu (taban düz, üst kümülüs kabarcıklı)
      float sampleCloudDensity(vec3 p, float cover) {
        float hFrac = clamp((p.y - 0.16) / 0.24, 0.0, 1.0);
        float shape = smoothstep(0.0, 0.22, hFrac) * (1.0 - smoothstep(0.55, 1.0, hFrac));
        if (shape < 0.01) return 0.0;
        vec3 wp = p * vec3(2.8, 3.6, 2.8) + vec3(uTime * 0.022, 0.0, uTime * 0.012);
        float n = uMobileSky > 0.5 ? fbm3Fast(wp) : fbm3(wp);
        float thLo = mix(0.50, 0.26, cover);
        return smoothstep(thLo, 0.82, n) * shape;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sDir = normalize(uSunDir);
        float cosT = dot(d, sDir);
        float sd = max(cosT, 0.0);

        // 1) Fiziksel Kasten-Young optik hava kütlesi + Rayleigh/Mie saçılımı
        float airMass = 1.0 / (max(h, 0.018) + 0.15 * pow(max(h * 90.0 + 3.885, 0.1), -1.253));
        float sunElev = clamp(sDir.y, 0.02, 1.0);
        float sunMass = 1.0 / (sunElev + 0.15 * pow(max(sunElev * 90.0 + 3.885, 0.1), -1.253));
        vec3 betaR = vec3(0.055, 0.130, 0.315);
        vec3 rayleighTrans = exp(-betaR * min(airMass * 0.55, 5.5));
        vec3 sunTrans = exp(-betaR * min(sunMass * 0.42, 4.5));
        float rayleighPhase = 0.75 * (1.0 + cosT * cosT);
        float miePhase = hgPhase(cosT, mix(0.78, 0.70, smoothstep(0.05, 0.5, uNight)));

        vec3 physDay = mix(vec3(0.74, 0.82, 0.90), vec3(0.14, 0.35, 0.72), pow(h, 0.55)) * (0.65 + 0.35 * rayleighPhase) * (0.72 + 0.28 * rayleighTrans);
        vec3 baseCol = mix(uHor, uMid, pow(h, 0.44));
        baseCol = mix(baseCol, uTop, pow(h, 1.25));
        vec3 col = mix(baseCol, physDay, (1.0 - smoothstep(0.0, 0.55, uNight)) * 0.38);

        // Fiziksel Mie güneş halesi ve altın ufuk saçılımı (yumuşak asimptotik omuz — sert kenar yok!)
        float mieSoft = miePhase / (1.0 + miePhase * 0.52);
        vec3 mieTint = mix(sunTrans * vec3(1.15, 0.92, 0.68), vec3(0.62, 0.76, 0.98), uNight);
        col += mieTint * (mieSoft * mix(0.32, 0.11, uNight) + pow(max(sd, 0.0001), 72.0) * 0.46);

        // Güneş diski / kraterli ay
        float disk = smoothstep(0.9985, 0.99935, sd);
        if (disk > 0.001) {
          vec3 sunC = vec3(2.6, 1.95, 1.22);
          vec3 moonC = vec3(1.45, 1.62, 1.92) * (0.80 + 0.28 * noise2(d.xy * 190.0));
          col += mix(sunC, moonC, uNight) * disk;
        }

        // Gün batımı ufuk atmosfer kızıllığı
        float dusk = smoothstep(0.02, 0.46, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));
        col += vec3(0.52, 0.18, 0.09) * dusk * pow(max(1.0 - h, 0.0001), 4.6) * (0.65 + 0.55 * pow(max(sd, 0.0001), 2.0));

        // Gece Samanyolu + İstanbul ufuk ışığı + belirgin meteor izi
        if (uNight > 0.32 && h > 0.04) {
          float band = exp(-pow((d.x * 0.65 + d.z * 0.55 - d.y * 0.42) * 3.5, 2.0));
          float dust = noise2(d.xz * 10.0 + d.y * 4.0) * noise2(d.xy * 18.0);
          col += vec3(0.12, 0.18, 0.34) * band * dust * smoothstep(0.32, 0.92, uNight) * smoothstep(0.08, 0.38, h);
        }
        // Deterministik gece kayan yıldız (7s aralıkla 0.45s görünür, ek draw call yok!)
        if (uNight > 0.55 && uCloudCover < 0.45 && h > 0.18) {
          float slot = floor(uTime * 0.14);
          float fracT = fract(uTime * 0.14);
          if (fracT < 0.068) {
            float prog = fracT / 0.068;
            float shA = hash(vec2(slot, 1.37));
            float shB = hash(vec2(slot, 7.91));
            vec2 sOrigin = vec2(shA * 0.8 - 0.4, 0.42 + shB * 0.34);
            vec2 sDir2 = normalize(vec2(shA > 0.5 ? -0.86 : 0.86, -0.51));
            vec2 head = sOrigin + sDir2 * (prog * 0.42);
            vec2 skyP = vec2(atan(d.z, d.x) * 0.1591549, h);
            vec2 rel = skyP - head;
            float along = dot(rel, -sDir2);
            float perp = abs(rel.x * sDir2.y - rel.y * sDir2.x);
            float tail = smoothstep(0.0, 0.095, along) * (1.0 - smoothstep(0.095, 0.115, along));
            float streak = exp(-perp * 480.0) * tail;
            float fadeT = sin(prog * 3.14159265);
            col += vec3(0.92, 0.96, 1.0) * streak * fadeT * smoothstep(0.55, 0.85, uNight) * (1.0 - uCloudCover * 1.8) * 1.65;
          }
        }

        // Boğaz ufuk atmosferik sis kuşağı (altın saat pembe-altın, gece serin İstanbul parıltısı)
        float duskBand = smoothstep(0.04, 0.46, uNight) * (1.0 - smoothstep(0.56, 0.95, uNight));
        float mistH = 1.0 - smoothstep(0.0, 0.14, h);
        vec3 horizonMist = mix(vec3(0.76, 0.72, 0.68) * 0.18, vec3(0.92, 0.56, 0.40) * 0.24, duskBand);
        horizonMist = mix(horizonMist, vec3(0.16, 0.22, 0.36) * 0.32, smoothstep(0.45, 0.95, uNight));
        col += horizonMist * mistH * mistH;

        // 2) 8-Adımlı (masaüstü) / 4-Adımlı (mobil) 3B Raymarched Volümetrik Kümülüs Bulut Katmanı
        if (d.y > 0.035) {
          float invDy = 1.0 / max(d.y, 0.085);
          float tMin = 0.16 * invDy;
          float tMax = 0.40 * invDy;
          float steps = uMobileSky > 0.5 ? 4.0 : 8.0;
          float stepT = (tMax - tMin) / steps;
          float jitter = ign(gl_FragCoord.xy) * stepT;
          float trans = 1.0;
          vec3 cloudLight = vec3(0.0);

          vec3 cDayLit = vec3(1.02, 0.98, 0.93);
          vec3 cDayShd = vec3(0.46, 0.54, 0.66);
          vec3 cDuskLit = vec3(1.08, 0.64, 0.36);
          vec3 cDuskShd = vec3(0.22, 0.16, 0.29);
          vec3 cNightLit = vec3(0.24, 0.31, 0.48);
          vec3 cNightShd = vec3(0.05, 0.08, 0.15);

          float duskF = smoothstep(0.05, 0.46, uNight);
          float nightF = smoothstep(0.48, 0.92, uNight);
          vec3 litCol = mix(mix(cDayLit, cDuskLit, duskF), cNightLit, nightF);
          vec3 shdCol = mix(mix(cDayShd, cDuskShd, duskF), cNightShd, nightF);
          vec3 stormShd = mix(vec3(0.16, 0.20, 0.28), vec3(0.48, 0.54, 0.62), 0.35) * mix(1.0, 0.36, uNight);
          shdCol = mix(shdCol, stormShd, uCloudCover * 0.72);
          float hgSilver = 0.28 + 0.86 * pow(max(sd, 0.0001), 4.0) * (1.0 + duskF * (1.0 - nightF) * 0.35);

          for (int i = 0; i < 8; i++) {
            if (uMobileSky > 0.5 && i >= 4) break;
            float tR = tMin + jitter + float(i) * stepT;
            vec3 p = d * tR;
            float dens = sampleCloudDensity(p, uCloudCover);
            if (dens > 0.01) {
              // 1-adımlı güneş yönü gölge örneği (Beer-Lambert öz-gölgelenme + pudra saçılımı)
              float sunDens = sampleCloudDensity(p + sDir * 0.085, uCloudCover);
              float lightT = exp(-sunDens * 2.4);
              float powder = 1.0 - 0.60 * exp(-dens * 3.0);
              float lit = clamp(lightT * (0.52 + 0.48 * powder) * (1.0 - uCloudCover * 0.32), 0.0, 1.0);
              vec3 stepCol = mix(shdCol, litCol, lit);
              stepCol += litCol * hgSilver * (1.0 - dens * 0.5) * mix(0.24, 0.34, uCloudCover);
              stepCol += vec3(0.85, 0.92, 1.0) * uLightning * (0.45 + 0.55 * (1.0 - dens));

              float alpha = 1.0 - exp(-dens * stepT * 2.25);
              cloudLight += trans * stepCol * alpha;
              trans *= (1.0 - alpha);
              if (trans < 0.06) break;
            }
          }

          float horizFade = smoothstep(0.035, 0.19, d.y);
          float finalAlpha = clamp((1.0 - trans) * horizFade, 0.0, 0.94);
          col = col * (1.0 - finalAlpha) + cloudLight * horizFade;
        }

        col += vec3(0.42, 0.50, 0.66) * uLightning * 0.40;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
}
