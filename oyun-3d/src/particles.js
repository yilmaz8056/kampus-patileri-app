// GPU parçacık motoru (kalp, yıldız, toz, konfeti, yaprak, şok dalgası, yılbaşı karı, ateşböceği)
import * as THREE from '../vendor/three/build/three.module.min.js';
import { particleAtlas, pawDecalTexture } from './textures.js';
import { isMobileDevice } from './engine/rendererBackend.js';

const MAX_P = 700;
const SNOW_N = 900;
const FIREFLY_N = 120;

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.atlas = particleAtlas();

    // Ana havuzlanmış parçacıklar
    this.pos = new Float32Array(MAX_P * 3);
    this.vel = new Float32Array(MAX_P * 3);
    this.col = new Float32Array(MAX_P * 3);
    this.size = new Float32Array(MAX_P);
    this.sprite = new Float32Array(MAX_P);
    this.alpha = new Float32Array(MAX_P);
    this.life = new Float32Array(MAX_P);
    this.maxLife = new Float32Array(MAX_P);
    this.grav = new Float32Array(MAX_P);
    this.cursor = 0;
    this._tmpCol = new THREE.Color();

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aSprite', new THREE.BufferAttribute(this.sprite, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: this.atlas } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize, aSprite, aAlpha;
        varying vec3 vColor;
        varying float vSprite, vAlpha;
        void main() {
          vColor = aColor; vSprite = aSprite; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (290.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vSprite, vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          float idx = floor(vSprite + 0.5);
          float cx = mod(idx, 4.0);
          float cy = floor(idx / 4.0);
          vec2 uv = vec2((cx + gl_PointCoord.x) * 0.25, 1.0 - (cy + gl_PointCoord.y) * 0.5);
          vec4 tex = texture2D(uMap, uv);
          if (tex.a < 0.04) discard;
          gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
        }`
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // Genişleyen ince zarif 3B halkalar (miyav, süper zıplama & Kedi İçgüdüsü)
    this.rings = [];
    this.ringG = new THREE.RingGeometry(0.52, 0.59, 40).rotateX(-Math.PI / 2);

    // Yılbaşı karı
    this.snowEnabled = true;
    this._activeSnowCount = isMobileDevice() ? 480 : SNOW_N;
    this._buildSnow();
    this.applyQuality('ultra', false);

    // Gece ateşböcekleri
    this._buildFireflies();

    // Altın saat süzülen güneş tozları (volumetrik atmosfer hissi!)
    this._buildSunMotes();

    // Zemine düz yapışık ıslak pati izi dekal havuzu (24 bağımsız sönen iz)
    this._pawDecalTex = pawDecalTexture();
    this._pawDecalG = new THREE.PlaneGeometry(0.19, 0.23).rotateX(-Math.PI / 2);
    this.pawDecals = [];
    this._pawCursor = 0;
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        this._pawDecalG,
        new THREE.MeshBasicMaterial({
          map: this._pawDecalTex,
          color: '#1b2430',
          transparent: true,
          opacity: 0,
          depthWrite: false
        })
      );
      m.visible = false;
      this.scene.add(m);
      this.pawDecals.push({ m, life: 0, maxLife: 4.2 });
    }
  }

  _buildSunMotes() {
    const N = 180;
    const pos = new Float32Array(N * 3);
    const phase = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 36;
      phase[i] = Math.random() * 6.283;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.motePos = pos;
    this.moteMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0.48 } },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vA;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.42 + aPhase) * 0.9;
          p.y += cos(uTime * 0.55 + aPhase * 1.4) * 0.35;
          p.z += cos(uTime * 0.38 + aPhase * 0.8) * 0.9;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = (1.0 - smoothstep(4.0, 26.0, -mv.z)) * (0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 2.0));
          gl_PointSize = clamp((1.6 + sin(aPhase) * 0.6) * (95.0 / max(1.8, -mv.z)), 1.2, 6.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(1.0, 0.86, 0.62, (1.0 - smoothstep(0.05, 0.5, d)) * vA * uAlpha);
        }`
    });
    this.moteMesh = new THREE.Points(g, this.moteMat);
    this.moteMesh.frustumCulled = false;
    this.scene.add(this.moteMesh);
  }

  _buildSnow() {
    const pos = new Float32Array(SNOW_N * 3);
    const phase = new Float32Array(SNOW_N);
    for (let i = 0; i < SNOW_N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
      phase[i] = Math.random() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.snowPos = pos;
    this.snowPhase = phase;
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.72 } },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vA;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 1.1 + aPhase) * 0.6;
          p.z += cos(uTime * 0.9 + aPhase * 1.3) * 0.6;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = (1.0 - smoothstep(8.0, 32.0, -mv.z)) * smoothstep(1.2, 4.5, -mv.z);
          gl_PointSize = clamp((1.8 + sin(aPhase) * 0.8) * (135.0 / max(1.5, -mv.z)), 1.5, 11.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(0.95, 0.98, 1.0, (1.0 - smoothstep(0.08, 0.5, d)) * vA * uOpacity);
        }`
    });
    this.snowMesh = new THREE.Points(g, this.snowMat);
    this.snowMesh.frustumCulled = false;
    this.scene.add(this.snowMesh);
  }

  _buildFireflies() {
    const pos = new Float32Array(FIREFLY_N * 3);
    const phase = new Float32Array(FIREFLY_N);
    for (let i = 0; i < FIREFLY_N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 160;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 160;
      phase[i] = Math.random() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.ffMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vGlow;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.7 + aPhase) * 1.2;
          p.y += sin(uTime * 1.3 + aPhase * 2.0) * 0.45;
          p.z += cos(uTime * 0.65 + aPhase) * 1.2;
          vGlow = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 3.0 + aPhase * 3.0), 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 18.0 * (40.0 / max(2.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = 1.0 - smoothstep(0.0, 0.5, d);
          gl_FragColor = vec4(1.0, 0.88, 0.42, a * a * vGlow * uAlpha);
        }`
    });
    this.ffMesh = new THREE.Points(g, this.ffMat);
    this.ffMesh.frustumCulled = false;
    this.scene.add(this.ffMesh);
  }

  emit({ x, y, z, vx = 0, vy = 1, vz = 0, color = '#ffffff', size = 0.5, sprite = 0, life = 0.8, gravity = 0 }) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_P;
    const c = this._tmpCol.set(color);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.size[i] = size;
    this.sprite[i] = sprite;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.alpha[i] = 1;
    this.grav[i] = gravity;
  }

  burst(x, y, z, { count = 12, sprite = 2, color = '#ffd166', speed = 3, life = 0.85, size = 0.48, gravity = -5, spreadY = 1.0 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (0.3 + Math.random() * 0.7) * speed;
      const c = Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color;
      this.emit({
        x: x + (Math.random() - 0.5) * 0.25,
        y: y + Math.random() * 0.2,
        z: z + (Math.random() - 0.5) * 0.25,
        vx: Math.cos(a) * r,
        vy: (0.4 + Math.random() * 0.9) * speed * spreadY,
        vz: Math.sin(a) * r,
        color: c,
        size: size * (0.7 + Math.random() * 0.6),
        sprite,
        life: life * (0.7 + Math.random() * 0.5),
        gravity
      });
    }
  }

  hearts(x, y, z, count = 8) {
    this.burst(x, y + 0.5, z, { count, sprite: 1, color: ['#ff5c8a', '#ff85a2', '#ff3366', '#ffb3c6'], speed: 1.4, life: 1.35, size: 0.55, gravity: 1.1, spreadY: 1.2 });
  }

  stars(x, y, z, color = '#ffd166', count = 14) {
    this.burst(x, y + 0.35, z, { count, sprite: 2, color, speed: 3.4, life: 0.75, size: 0.52, gravity: -3.5 });
  }

  dust(x, y, z, count = 5) {
    this.burst(x, y, z, { count, sprite: 0, color: '#dfd6c7', speed: 1.3, life: 0.45, size: 0.42, gravity: 0.8, spreadY: 0.4 });
  }

  splash(x, y, z, count = 5) {
    this.burst(x, y + 0.06, z, { count, sprite: 0, color: '#e2f0ff', speed: 2.3, life: 0.34, size: 0.24, gravity: -9.5, spreadY: 0.95 });
  }

  breathPuff(x, y, z, fx = 0, fz = 1) {
    for (let i = 0; i < 2; i++) {
      this.emit({
        x: x + (Math.random() - 0.5) * 0.05,
        y: y + (Math.random() - 0.5) * 0.03,
        z: z + (Math.random() - 0.5) * 0.05,
        vx: fx * (0.45 + Math.random() * 0.25) + (Math.random() - 0.5) * 0.12,
        vy: 0.26 + Math.random() * 0.14,
        vz: fz * (0.45 + Math.random() * 0.25) + (Math.random() - 0.5) * 0.12,
        color: '#e8f1ff',
        size: 0.24 + i * 0.05,
        sprite: 0,
        life: 0.72,
        gravity: 0.18
      });
    }
  }

  leafScatter(x, y, z, count = 14) {
    this.burst(x, y, z, {
      count, sprite: 5,
      color: ['#d97706', '#b45309', '#f59e0b', '#dc2626', '#ca8a04'],
      speed: 3.1, life: 1.35, size: 0.36, gravity: -2.4, spreadY: 1.15
    });
  }

  slideTrail(x, y, z, vx = 0, vz = 0, wet = false) {
    const col = wet ? '#dbeafe' : '#e5d5bc';
    const spd = Math.hypot(vx, vz) || 1;
    const bx = -vx / spd, bz = -vz / spd;
    for (let i = 0; i < 3; i++) {
      this.emit({
        x: x + (Math.random() - 0.5) * 0.28,
        y: y + 0.06 + Math.random() * 0.08,
        z: z + (Math.random() - 0.5) * 0.28,
        vx: bx * (1.2 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.1,
        vy: (wet ? 1.55 : 0.75) + Math.random() * 0.7,
        vz: bz * (1.2 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.1,
        color: i === 2 && !wet ? '#fde68a' : col,
        size: wet ? 0.24 : 0.32,
        sprite: wet ? 0 : (i === 2 ? 2 : 0),
        life: wet ? 0.32 : 0.42,
        gravity: wet ? -7.5 : -0.6
      });
    }
  }

  pawPrint(x, y, z, yaw = 0) {
    if (!this.pawDecals || !this.pawDecals.length) return;
    const d = this.pawDecals[this._pawCursor];
    this._pawCursor = (this._pawCursor + 1) % this.pawDecals.length;
    const side = (this._pawCursor % 2 ? 1 : -1) * 0.085;
    d.m.position.set(x + Math.cos(yaw) * side, y, z - Math.sin(yaw) * side);
    d.m.rotation.set(0, yaw, 0);
    d.m.material.opacity = 0.38;
    d.m.visible = true;
    d.life = 4.2;
    d.maxLife = 4.2;
  }

  scentOrb(x, y, z, color = '#ffbe4f') {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_P;
    const c = this._tmpCol.set(color);
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = (Math.random() - 0.5) * 0.14;
    this.vel[i * 3 + 1] = 0.28 + Math.random() * 0.16;
    this.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    this.col[i * 3] = c.r;
    this.col[i * 3 + 1] = c.g;
    this.col[i * 3 + 2] = c.b;
    this.size[i] = 0.34;
    this.sprite[i] = 0;
    this.alpha[i] = 0.72;
    this.life[i] = 0.85;
    this.maxLife[i] = 0.85;
    this.grav[i] = 0;
  }

  confetti(x, y, z, count = 42) {
    this.burst(x, y + 0.6, z, {
      count, sprite: 5,
      color: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff8c42', '#c77dff'],
      speed: 5.5, life: 1.8, size: 0.48, gravity: -6.5, spreadY: 1.45
    });
  }

  ring(x, y, z, color = '#ff8c42', maxScale = 2.5) {
    const m = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    m.position.set(x, y, z);
    m.scale.setScalar(0.35);
    this.scene.add(m);
    this.rings.push({ m, t: 0, dur: 0.55, maxScale });
  }

  applyQuality(q, batterySaver = false) {
    const isMob = isMobileDevice();
    const count = batterySaver ? 260 : isMob ? Math.min(480, q === 'low' ? 260 : 480) : (q === 'low' ? 360 : q === 'medium' ? 620 : SNOW_N);
    this._activeSnowCount = count;
    if (this.snowMesh && this.snowMesh.geometry) {
      this.snowMesh.geometry.setDrawRange(0, count);
    }
  }

  reset() {
    this.life.fill(0);
    this.alpha.fill(0);
    this.size.fill(0);
    this.cursor = 0;
    this.points.geometry.attributes.aAlpha.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;
    for (const r of this.rings) {
      this.scene.remove(r.m);
      if (r.m.material) r.m.material.dispose();
    }
    this.rings.length = 0;
    if (this.pawDecals) {
      for (const d of this.pawDecals) {
        d.life = 0;
        d.m.visible = false;
        d.m.material.opacity = 0;
      }
    }
  }

  update(dt, t, focusPos, night = 0, rain = 0) {
    let dirty = false;
    for (let i = 0; i < MAX_P; i++) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, f * 1.6);
    }
    if (dirty) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.aColor.needsUpdate = true;
      this.points.geometry.attributes.aSize.needsUpdate = true;
      this.points.geometry.attributes.aSprite.needsUpdate = true;
      this.points.geometry.attributes.aAlpha.needsUpdate = true;
    }

    // Halkalar
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const p = r.t / r.dur;
      if (p >= 1) {
        this.scene.remove(r.m);
        r.m.material.dispose();
        this.rings.splice(i, 1);
      } else {
        const ease = 1 - (1 - p) * (1 - p);
        r.m.scale.setScalar(0.35 + ease * r.maxScale);
        r.m.material.opacity = (1 - p) * 0.58;
      }
    }

    // Kar
    this.snowMesh.visible = this.snowEnabled;
    if (this.snowEnabled && focusPos) {
      this.snowMat.uniforms.uTime.value = t;
      const p = this.snowPos;
      const activeSnow = this._activeSnowCount || SNOW_N;
      for (let i = 0; i < activeSnow; i++) {
        p[i * 3 + 1] -= (1.55 + (i % 5) * 0.25) * dt;
        if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 24;
        // Oyuncu etrafında 60x60 kutuda sar
        let dx = p[i * 3] - focusPos.x;
        let dz = p[i * 3 + 2] - focusPos.z;
        if (dx > 30) p[i * 3] -= 60; else if (dx < -30) p[i * 3] += 60;
        if (dz > 30) p[i * 3 + 2] -= 60; else if (dz < -30) p[i * 3 + 2] += 60;
      }
      this.snowMesh.geometry.attributes.position.needsUpdate = true;
    }

    // Ateşböcekleri (akşam ve gece parlar)
    this.ffMat.uniforms.uTime.value = t;
    this.ffMat.uniforms.uAlpha.value = THREE.MathUtils.smoothstep(night, 0.2, 0.75);

    // Altın saat güneş tozları
    if (this.moteMat && focusPos) {
      const mAlpha = Math.max(0, (1 - THREE.MathUtils.smoothstep(night, 0.2, 0.7)) * (1 - rain * 0.9)) * 0.52;
      this.moteMesh.visible = mAlpha > 0.02;
      if (this.moteMesh.visible) {
        this.moteMat.uniforms.uTime.value = t;
        this.moteMat.uniforms.uAlpha.value = mAlpha;
        const mp = this.motePos;
        for (let i = 0; i < 180; i++) {
          let dx = mp[i * 3] - focusPos.x;
          let dz = mp[i * 3 + 2] - focusPos.z;
          if (dx > 18) mp[i * 3] -= 36; else if (dx < -18) mp[i * 3] += 36;
          if (dz > 18) mp[i * 3 + 2] -= 36; else if (dz < -18) mp[i * 3 + 2] += 36;
        }
        this.moteMesh.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Islak pati izi dekalleri sönümlemesi
    if (this.pawDecals) {
      for (const d of this.pawDecals) {
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) {
          d.m.visible = false;
          d.m.material.opacity = 0;
        } else {
          d.m.material.opacity = (d.life / d.maxLife) * 0.38;
        }
      }
    }
  }
}
