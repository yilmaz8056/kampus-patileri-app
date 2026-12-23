// Kampüs canlıları ve toplanabilirler: 12 gerçek kedi, 3 kayıp yavru, Haydut, mama, altın balık, kedi nanesi
import * as THREE from '../vendor/three/build/three.module.min.js';
import { NPC_CATS, KITTENS, YUVA } from './config.js';
import { CatRig, DogRig } from './catModel.js';

const FEED_COST = 3;

export class Entities {
  constructor(scene, world, audio, particles) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.npcs = [];
    this.kittens = [];
    this.kibbles = [];
    this.fishes = [];
    this.catnips = [];
    this.bowls = [];
    this.dog = null;

    this._dummy = new THREE.Object3D();
    this._buildCollectibles();
    this._buildNPCs();
    this._buildKittens();
    this._buildDog();
  }

  // ---------- Toplanabilirler ----------
  _buildCollectibles() {
    // Kibble (InstancedMesh)
    const pts = this.world.spawnPoints;
    const g = new THREE.DodecahedronGeometry(0.18, 0);
    g.scale(1.15, 0.62, 1.0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ff9d3b',
      emissive: '#ff6d1f',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.15
    });
    this.kibbleMesh = new THREE.InstancedMesh(g, mat, pts.length);
    this.kibbleMesh.castShadow = false;
    this.root.add(this.kibbleMesh);

    this.kibbles = pts.map((p, i) => ({
      i,
      x: p.x, y: p.y + 0.34, z: p.z,
      baseX: p.x, baseY: p.y + 0.34, baseZ: p.z,
      active: true,
      respawn: 0,
      phase: i * 0.73,
      flying: false
    }));

    // Altın Balıklar + Yumuşak Fresnel Işık Huzmesi (katı sarı koni yerine zarif optik ışıltı!)
    const fishMat = new THREE.MeshPhysicalMaterial({
      color: '#ffd047', emissive: '#cc7a00', emissiveIntensity: 0.45,
      roughness: 0.14, metalness: 0.92, clearcoat: 1.0
    });
    this.fishBeamUniform = { value: 0 };
    const beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.fishBeamUniform },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
          float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          float shimmer = 0.78 + 0.22 * sin(vUv.y * 12.0 - uTime * 3.0);
          gl_FragColor = vec4(1.0, 0.84, 0.36, edge * vFade * shimmer * 0.26);
        }`
    });
    const beamG = new THREE.CylinderGeometry(0.14, 0.46, 3.6, 16, 1, true);

    for (const sp of this.world.fishSpots) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), fishMat);
      body.scale.set(0.55, 0.85, 1.55);
      grp.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.32, 4).rotateX(-Math.PI / 2), fishMat);
      tail.scale.set(0.45, 1, 1);
      tail.position.z = -0.38;
      grp.add(tail);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), fishMat);
      fin.position.set(0, 0.2, 0);
      grp.add(fin);
      const beam = new THREE.Mesh(beamG, beamMat);
      beam.position.y = 1.9;
      grp.add(beam);

      grp.position.set(sp.x, sp.y + 0.58, sp.z);
      this.root.add(grp);
      this.fishes.push({ grp, x: sp.x, y: sp.y + 0.58, z: sp.z, active: true });
    }

    // Kedi Nanesi (Zoomies)
    const nipMat = new THREE.MeshStandardMaterial({
      color: '#38e87e', emissive: '#10b981', emissiveIntensity: 0.65,
      roughness: 0.35
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: '#4dff9a', transparent: true, opacity: 0.26,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    for (const sp of this.world.catnipSpots) {
      const grp = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 5), nipMat);
        leaf.position.set(Math.cos(a) * 0.14, 0.18, Math.sin(a) * 0.14);
        leaf.rotation.z = Math.cos(a) * 0.5;
        leaf.rotation.x = Math.sin(a) * 0.5;
        grp.add(leaf);
      }
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.52, 20).rotateX(-Math.PI / 2), glowMat);
      halo.position.y = -0.15;
      grp.add(halo);
      grp.position.set(sp.x, sp.y + 0.35, sp.z);
      this.root.add(grp);
      this.catnips.push({ grp, x: sp.x, y: sp.y + 0.35, z: sp.z, active: true, respawn: 0 });
    }
  }

  // ---------- 12 Gerçek Kampüs Kedisi ----------
  _buildNPCs() {
    const bowlG = new THREE.CylinderGeometry(0.24, 0.18, 0.12, 16);
    const bowlMat = new THREE.MeshStandardMaterial({ color: '#ff8c42', roughness: 0.45 });
    const kFillMat = new THREE.MeshStandardMaterial({ color: '#b56727', roughness: 0.7 });

    NPC_CATS.forEach((data, idx) => {
      let x, z, y;
      if (data.onCar !== undefined && this.world.carSpots.length) {
        const car = this.world.carSpots[Math.min(data.onCar, this.world.carSpots.length - 1)];
        x = car.x; z = car.z; y = car.top;
      } else {
        [x, z] = data.pos;
        y = this.world.physics.topAt(x, z);
      }
      const rig = new CatRig(data.look, { seed: 600 + idx * 41 });
      const yaw = Math.atan2(-x, -z);
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = yaw;
      this.root.add(rig.root);

      // Mama kabı (beslenince belirir)
      const bowl = new THREE.Group();
      const bm = new THREE.Mesh(bowlG, bowlMat); bm.position.y = 0.06; bm.castShadow = true; bowl.add(bm);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2), kFillMat);
      fill.position.y = 0.115; bowl.add(fill);
      bowl.position.set(x + Math.sin(yaw) * 0.55, y, z + Math.cos(yaw) * 0.55);
      bowl.visible = false;
      this.root.add(bowl);

      this.npcs.push({
        data, rig, bowl,
        homeX: x, homeY: y, homeZ: z,
        x, y, z, yaw,
        state: 'hungry',    // hungry, eating, fed
        eatTimer: 0,
        purrTimer: 0,
        petCooldown: 0,
        meowTimer: 4 + Math.random() * 8,
        awake: !data.sleepy
      });
    });
  }

  // ---------- 3 Kayıp Yavru ----------
  _buildKittens() {
    const beaconG = new THREE.CylinderGeometry(0.06, 0.35, 9, 12, 1, true);
    KITTENS.forEach((data, idx) => {
      const [x, z] = data.pos;
      const y = this.world.physics.topAt(x, z);
      const rig = new CatRig(data.look, { seed: 900 + idx * 53 });
      rig.root.position.set(x, y, z);
      this.root.add(rig.root);

      // Miyav yanıtı ışığı
      const bMat = new THREE.MeshBasicMaterial({
        color: '#ff6ba6', transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const beacon = new THREE.Mesh(beaconG, bMat);
      beacon.position.y = 4.5;
      rig.root.add(beacon);

      this.kittens.push({
        data, rig, beacon,
        homeX: x, homeY: y, homeZ: z,
        x, y, z, vy: 0, yaw: 0,
        state: 'lost',      // lost, following, rescued
        beaconTimer: 0,
        hopPhase: idx * 2.1
      });
    });
  }

  // ---------- Haydut (Kampüs Köpeği) ----------
  _buildDog() {
    const rig = new DogRig();
    const waypoints = [
      [-18, -18], [-32, 10], [-24, 42], [12, 42], [24, 14], [32, -26], [10, -40], [-8, -54]
    ];
    rig.root.position.set(waypoints[0][0], 0, waypoints[0][1]);
    this.root.add(rig.root);
    this.dog = {
      rig,
      waypoints,
      wpIdx: 1,
      x: waypoints[0][0], y: 0, z: waypoints[0][1],
      yaw: 0,
      state: 'patrol',   // patrol, chase, bark
      barkTimer: 0,
      tagCooldown: 0,
      barkSfxTimer: 0
    };
  }

  reset() {
    for (const k of this.kibbles) {
      k.active = true; k.respawn = 0; k.flying = false;
      k.x = k.baseX; k.y = k.baseY; k.z = k.baseZ;
    }
    for (const f of this.fishes) { f.active = true; f.grp.visible = true; }
    for (const n of this.catnips) { n.active = true; n.respawn = 0; n.grp.visible = true; }
    for (const n of this.npcs) {
      n.state = 'hungry'; n.eatTimer = 0; n.purrTimer = 0; n.petCooldown = 0;
      n.awake = !n.data.sleepy;
      n.bowl.visible = false;
      n.x = n.homeX; n.y = n.homeY; n.z = n.homeZ;
      n.rig.root.position.set(n.x, n.y, n.z);
    }
    for (const k of this.kittens) {
      k.state = 'lost'; k.beaconTimer = 0;
      k.x = k.homeX; k.y = k.homeY; k.z = k.homeZ; k.vy = 0;
      k.rig.root.position.set(k.x, k.y, k.z);
      k.beacon.material.opacity = 0;
    }
    const d = this.dog;
    d.x = d.waypoints[0][0]; d.z = d.waypoints[0][1]; d.wpIdx = 1;
    d.state = 'patrol'; d.tagCooldown = 0; d.barkTimer = 0;
    d.rig.root.position.set(d.x, 0, d.z);
  }

  // Oyuncu Q ile miyavlayınca kayıp yavrular cevap verir & uykucu Berat uyanır!
  onPlayerMeow(pos) {
    let answered = false;
    for (const k of this.kittens) {
      if (k.state === 'lost') {
        k.beaconTimer = 7.5;
        answered = true;
      }
    }
    if (answered) {
      setTimeout(() => this.audio.playKittenMew(), 380);
    }
    for (const n of this.npcs) {
      if (!n.awake && Math.hypot(n.x - pos.x, n.z - pos.z) < 12) {
        n.awake = true;
        n.rig.triggerSquash(-0.18);
        this.audio.playMeow(1.25);
      }
    }
  }

  // En yakın etkileşim hedefini bul
  getPrompt(playerPos, bagCount) {
    let best = null, bestD = 2.75;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - playerPos.x, n.z - playerPos.z);
      const dy = Math.abs(n.y - playerPos.y);
      if (d < bestD && dy < 1.35) {
        bestD = d;
        best = n;
      }
    }
    if (!best) return null;
    if (best.state === 'hungry') {
      return {
        npc: best,
        action: 'feed',
        canDo: bagCount >= FEED_COST,
        text: bagCount >= FEED_COST
          ? `${best.data.name} kedisini besle (${FEED_COST} mama)`
          : `${best.data.name} aç — ${FEED_COST - bagCount} mama daha topla!`
      };
    }
    if (best.petCooldown <= 0) {
      return { npc: best, action: 'pet', canDo: true, text: `${best.data.name} kedisini okşa ♥` };
    }
    return null;
  }

  interact(player, state, callbacks) {
    const p = this.getPrompt(player.pos, state.kibble);
    if (!p) return false;
    if (!p.canDo) {
      this.audio.playError();
      callbacks.toast(`Önce en az ${FEED_COST} mama topla!`, 'warn');
      return false;
    }
    const n = p.npc;
    if (p.action === 'feed') {
      state.kibble -= FEED_COST;
      n.state = 'eating';
      n.eatTimer = 3.2;
      n.awake = true;
      // Kabı kedinin önüne koy
      const ang = Math.atan2(player.pos.x - n.x, player.pos.z - n.z);
      n.yaw = ang;
      n.bowl.position.set(n.x + Math.sin(ang) * 0.52, n.y, n.z + Math.cos(ang) * 0.52);
      n.bowl.visible = true;
      n.rig.triggerSquash(-0.2);
      player.interactAnim = 0.65;
      this.audio.playFeed();
      this.particles.hearts(n.x, n.y + 0.3, n.z, 12);
      this.particles.stars(n.x, n.y + 0.4, n.z, '#ff9d3b', 10);
      callbacks.onCatFed(n.data, n);
      return true;
    }
    if (p.action === 'pet') {
      n.purrTimer = 2.6;
      n.petCooldown = 4.0;
      n.rig.triggerSquash(-0.18);
      player.interactAnim = 0.55;
      this.audio.playPurr();
      this.particles.hearts(n.x, n.y + 0.4, n.z, 9);
      callbacks.onCatPetted(n.data, n);
      return true;
    }
    return false;
  }

  // En yakın ilgi çekici nesne/canlı (oyuncu kedisinin baş bakışı ve Q-pusula rehberi için)
  getNearestTarget(pos) {
    let best = null, bestD = Infinity;
    for (const k of this.kittens) {
      if (k.state === 'lost') {
        const d = Math.hypot(k.x - pos.x, k.z - pos.z);
        if (d < bestD) { bestD = d; best = { x: k.x, y: k.y + 0.4, z: k.z, kind: 'kitten' }; }
      }
    }
    if (best) return best;
    for (const n of this.npcs) {
      if (n.state === 'hungry') {
        const d = Math.hypot(n.x - pos.x, n.z - pos.z);
        if (d < bestD) { bestD = d; best = { x: n.x, y: n.y + 0.45, z: n.z, kind: 'cat' }; }
      }
    }
    return best;
  }

  getLookInterest(pos) {
    let best = null, bestD = 7.5;
    if (this.dog) {
      const dd = Math.hypot(this.dog.x - pos.x, this.dog.z - pos.z);
      if (dd < bestD) { bestD = dd; best = { x: this.dog.x, y: 0.85, z: this.dog.z }; }
    }
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - pos.x, n.z - pos.z);
      if (d < bestD) { bestD = d; best = { x: n.x, y: n.y + 0.48, z: n.z }; }
    }
    for (const k of this.kittens) {
      if (k.state !== 'lost') continue;
      const d = Math.hypot(k.x - pos.x, k.z - pos.z);
      if (d < bestD) { bestD = d; best = { x: k.x, y: k.y + 0.35, z: k.z }; }
    }
    return best;
  }

  update(dt, t, player, state, callbacks) {
    if (this.fishBeamUniform) this.fishBeamUniform.value = t;
    const pPos = player.pos;
    const bagFull = state.kibble >= player.getBagMax();
    const magR = 1.95 * player.getMagnetStat();

    // 1) Mamalar
    const d = this._dummy;
    for (const k of this.kibbles) {
      if (!k.active) {
        k.respawn -= dt;
        if (k.respawn <= 0) {
          k.active = true; k.flying = false;
          k.x = k.baseX; k.y = k.baseY; k.z = k.baseZ;
        } else {
          d.scale.setScalar(0); d.updateMatrix();
          this.kibbleMesh.setMatrixAt(k.i, d.matrix);
          continue;
        }
      }
      const dx = pPos.x - k.x, dy = (pPos.y + 0.35) - k.y, dz = pPos.z - k.z;
      const dist = Math.hypot(dx, dy, dz);
      if (!bagFull && dist < magR) {
        k.flying = true;
        const pull = Math.min(1, dt * 13);
        k.x += dx * pull; k.y += dy * pull; k.z += dz * pull;
      }
      if (!bagFull && dist < 0.72) {
        k.active = false;
        k.respawn = 55;
        d.scale.setScalar(0); d.updateMatrix();
        this.kibbleMesh.setMatrixAt(k.i, d.matrix);
        this.particles.stars(k.x, k.y, k.z, '#ffb84d', 6);
        callbacks.onKibble(k);
        continue;
      }
      const bob = k.flying ? 0 : Math.sin(t * 3.2 + k.phase) * 0.08;
      d.position.set(k.x, k.y + bob, k.z);
      d.rotation.set(0.3, t * 2.2 + k.phase, 0.2);
      d.scale.setScalar(1);
      d.updateMatrix();
      this.kibbleMesh.setMatrixAt(k.i, d.matrix);
    }
    this.kibbleMesh.instanceMatrix.needsUpdate = true;

    // 2) Altın Balıklar
    for (const f of this.fishes) {
      if (!f.active) continue;
      f.grp.rotation.y = t * 1.9;
      f.grp.position.y = f.y + Math.sin(t * 2.8) * 0.14;
      if (Math.hypot(pPos.x - f.x, pPos.z - f.z) < 1.05 && Math.abs(pPos.y - (f.y - 0.5)) < 1.1) {
        f.active = false;
        f.grp.visible = false;
        this.particles.confetti(f.x, f.y, f.z, 26);
        this.particles.stars(f.x, f.y, f.z, '#ffe066', 18);
        this.audio.playFish();
        callbacks.onFish(f);
      }
    }

    // 3) Kedi Nanesi
    for (const n of this.catnips) {
      if (!n.active) {
        n.respawn -= dt;
        if (n.respawn <= 0) { n.active = true; n.grp.visible = true; }
        continue;
      }
      n.grp.rotation.y = t * 1.4;
      n.grp.position.y = n.y + Math.sin(t * 3.5) * 0.07;
      if (Math.hypot(pPos.x - n.x, pPos.z - n.z) < 1.05 && Math.abs(pPos.y - (n.y - 0.3)) < 1.0) {
        n.active = false;
        n.respawn = 45;
        n.grp.visible = false;
        this.particles.burst(n.x, n.y, n.z, { count: 22, sprite: 6, color: '#4dff9a', speed: 4.5, life: 1.0, size: 0.55, gravity: -1.5 });
        this.audio.playZoomies();
        callbacks.onCatnip(n);
      }
    }

    // 4) 12 NPC Kedi
    for (const n of this.npcs) {
      n.petCooldown = Math.max(0, n.petCooldown - dt);
      n.purrTimer = Math.max(0, n.purrTimer - dt);
      const dist = Math.hypot(pPos.x - n.x, pPos.z - n.z);

      let mode = 'idle';
      let lookTarget = null;
      if (n.state === 'eating') {
        n.eatTimer -= dt;
        mode = 'eat';
        if (n.eatTimer <= 0) n.state = 'fed';
      } else if (n.purrTimer > 0) {
        mode = 'happy';
      } else if (!n.awake) {
        mode = 'sleep';
      } else {
        mode = n.state === 'fed' ? 'sit' : 'idle';
        if (dist < 7) {
          const wantYaw = Math.atan2(pPos.x - n.x, pPos.z - n.z);
          let diff = ((wantYaw - n.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          if (dist < 3.6 && n.state === 'hungry') n.yaw += diff * Math.min(1, dt * 4);
          lookTarget = { yaw: diff, pitch: THREE.MathUtils.clamp((n.y - pPos.y) * 0.25, -0.35, 0.35) };
        }
      }

      if (n.state === 'hungry' && dist < 8.5 && n.awake) {
        n.meowTimer -= dt;
        if (n.meowTimer <= 0) {
          n.meowTimer = 7 + Math.random() * 8;
          this.audio.playMeow(0.85 + Math.random() * 0.45, Math.max(0.15, 1 - dist / 10));
        }
      }
      n.rig.root.rotation.y = n.yaw;
      n.rig.update(dt, { mode, lookTarget, purr: n.purrTimer > 0 ? 1 : 0 });
    }

    // 5) 3 Kayıp Yavru
    let trailIdx = 0;
    for (const k of this.kittens) {
      if (k.beaconTimer > 0) {
        k.beaconTimer = Math.max(0, k.beaconTimer - dt);
        k.beacon.material.opacity = Math.min(0.42, k.beaconTimer * 0.15) * (0.65 + 0.35 * Math.sin(t * 7));
      } else {
        k.beacon.material.opacity = 0;
      }

      if (k.state === 'lost') {
        const dist = Math.hypot(pPos.x - k.x, pPos.z - k.z);
        const dy = Math.abs(pPos.y - k.y);
        k.yaw = Math.atan2(pPos.x - k.x, pPos.z - k.z);
        k.rig.root.rotation.y = k.yaw;
        k.rig.update(dt, { mode: Math.sin(t * 3 + k.hopPhase) > 0.65 ? 'happy' : 'sit' });
        if (dist < 1.85 && dy < 1.2) {
          k.state = 'following';
          k.beacon.material.opacity = 0;
          this.audio.playKittenMew();
          this.particles.hearts(k.x, k.y + 0.4, k.z, 10);
          callbacks.onKittenFound(k.data);
        }
      } else if (k.state === 'following') {
        trailIdx++;
        const followDist = 1.2 + trailIdx * 0.95;
        const tx = pPos.x - Math.sin(player.yaw) * followDist;
        const tz = pPos.z - Math.cos(player.yaw) * followDist;
        const dx = tx - k.x, dz = tz - k.z;
        const dist = Math.hypot(dx, dz);
        let spd = 0;
        if (dist > 0.45) {
          spd = Math.min(11, dist * 3.8);
          k.x += (dx / dist) * spd * dt;
          k.z += (dz / dist) * spd * dt;
          k.yaw = Math.atan2(dx, dz);
        }
        // Yavru oyuncunun seviyesine yumuşakça zıplasın
        const targetY = this.world.physics.groundAt(k.x, k.z, 0.25, Math.max(k.y, pPos.y + 0.5));
        k.y += (targetY - k.y) * Math.min(1, dt * 9);
        if (dist > 18) { // çok uzak kaldıysa ışınlan
          k.x = tx; k.z = tz; k.y = pPos.y;
        }
        k.rig.root.position.set(k.x, k.y, k.z);
        k.rig.root.rotation.y = k.yaw;
        k.rig.update(dt, { mode: spd > 5 ? 'run' : spd > 0.5 ? 'walk' : 'idle', speed: spd });

        // BUHAY Yuvası'na ulaştı mı?
        if (Math.hypot(k.x - YUVA.x, k.z - (YUVA.z - 1.5)) < YUVA.radius + 1.5) {
          k.state = 'rescued';
          const angle = (this.kittens.filter((q) => q.state === 'rescued').length - 1) * 1.1 - 0.8;
          k.x = YUVA.x + Math.sin(angle) * 2.2;
          k.z = YUVA.z + 0.6 + Math.cos(angle) * 1.1;
          k.y = 0;
          k.rig.root.position.set(k.x, k.y, k.z);
          this.particles.confetti(k.x, k.y + 0.6, k.z, 40);
          this.particles.hearts(k.x, k.y + 0.5, k.z, 12);
          this.audio.playRescue();
          callbacks.onKittenRescued(k.data, k);
        }
      } else {
        // Kurtarıldı — Yuva önünde neşeyle oynar
        k.yaw = Math.atan2(pPos.x - k.x, pPos.z - k.z);
        k.rig.root.rotation.y = k.yaw;
        k.rig.update(dt, { mode: Math.sin(t * 2 + k.hopPhase) > 0.5 ? 'happy' : 'idle' });
      }
    }

    // 6) Haydut (Kampüs Köpeği)
    this._updateDog(dt, t, player, state, callbacks);
  }

  _updateDog(dt, t, player, state, callbacks) {
    const d = this.dog;
    const p = player.pos;
    d.tagCooldown = Math.max(0, d.tagCooldown - dt);
    d.barkSfxTimer = Math.max(0, d.barkSfxTimer - dt);

    const distToPlayer = Math.hypot(p.x - d.x, p.z - d.z);
    const playerInYuva = Math.hypot(p.x - YUVA.x, p.z - YUVA.z) < 10.5;
    const playerHigh = p.y >= 0.95;
    const canChase = state.kibble > 0 && player.zoomiesTimer <= 0 && !playerInYuva && d.tagCooldown <= 0;

    if (d.state === 'patrol') {
      if (canChase && distToPlayer < 13.5 && !playerHigh) {
        d.state = 'chase';
        this.audio.playBark();
        d.barkSfxTimer = 2.0;
        callbacks.onDogAlert(true);
      } else {
        const [wx, wz] = d.waypoints[d.wpIdx];
        const dx = wx - d.x, dz = wz - d.z, dist = Math.hypot(dx, dz);
        if (dist < 1.5) d.wpIdx = (d.wpIdx + 1) % d.waypoints.length;
        else {
          const spd = 3.2;
          d.x += (dx / dist) * spd * dt;
          d.z += (dz / dist) * spd * dt;
          this.world.physics.resolve(d, 0.55, 0, 1.1);
          const ty = Math.atan2(dx, dz);
          d.yaw += (((ty - d.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
        }
        d.rig.update(dt, 'patrol');
      }
    } else if (d.state === 'chase') {
      if (!canChase || distToPlayer > 22) {
        d.state = 'patrol';
        callbacks.onDogAlert(false);
      } else if (playerHigh) {
        d.state = 'bark';
        d.barkTimer = 2.4;
        this.audio.playBark();
        callbacks.onDogAlert(false);
      } else {
        const dx = p.x - d.x, dz = p.z - d.z, dist = Math.max(0.01, distToPlayer);
        const spd = 7.3;
        d.x += (dx / dist) * spd * dt;
        d.z += (dz / dist) * spd * dt;
        this.world.physics.resolve(d, 0.55, 0, 1.1);
        const ty = Math.atan2(dx, dz);
        d.yaw += (((ty - d.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
        if (d.barkSfxTimer <= 0) {
          this.audio.playBark();
          d.barkSfxTimer = 2.3;
        }
        d.rig.update(dt, 'chase');

        if (distToPlayer < 1.15 && p.y < 0.75) {
          const stolen = Math.min(3, state.kibble);
          state.kibble -= stolen;
          d.tagCooldown = 6.0;
          d.state = 'patrol';
          player.vel.x = (dx / dist) * 6;
          player.vel.z = (dz / dist) * 6;
          player.vel.y = 4.5;
          player.shake = 0.28;
          this.particles.stars(p.x, p.y + 0.5, p.z, '#ff9d3b', 14);
          this.audio.playBark();
          callbacks.onDogAlert(false);
          callbacks.onDogSteal(stolen);
        }
      }
    } else if (d.state === 'bark') {
      d.barkTimer -= dt;
      d.yaw = Math.atan2(p.x - d.x, p.z - d.z);
      d.rig.update(dt, 'bark');
      if (d.barkTimer <= 0 || distToPlayer > 14) d.state = 'patrol';
    }

    d.rig.root.position.set(d.x, 0, d.z);
    d.rig.root.rotation.y = d.yaw;
  }
}
