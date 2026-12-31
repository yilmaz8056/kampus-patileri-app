// Kampüs canlıları ve toplanabilirler: 12 gerçek kedi, 3 kayıp yavru, Haydut, mama, altın balık, kedi nanesi
import * as THREE from '../vendor/three/build/three.module.min.js';
import { NPC_CATS, KITTENS, YUVA } from './config.js';
import { CatRig, DogRig } from './catModel.js';
import { NoiseManager, updateSmartDog, updateSocialCats } from './systems/campusAI.js';
import { isMobileDevice } from './engine/rendererBackend.js';

const FEED_COST = 3;

export class Entities {
  constructor(scene, world, audio, particles, bus = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.npcs = [];
    this.kittens = [];
    this.kibbles = [];
    this.fishes = [];
    this.catnips = [];
    this.props = [];
    this.bowls = [];
    this.dog = null;
    this.yuvaBowlCooldown = 0;
    this.dispenserCooldown = 0;
    this.fountainCooldown = 0;
    this.simitCooldown = 0;
    this.senseOrbTimer = 0;
    this.convoyTimer = 0;
    this.convoyCount = 0;
    this.noise = new NoiseManager();
    this.navGrid = null;
    this.weatherRef = null;
    this.carryables = [];
    this.leafPiles = [];
    this._animTick = 0;
    this._isMob = isMobileDevice();

    this._dummy = new THREE.Object3D();
    this._buildCollectibles();
    this._buildInteractiveProps();
    this._buildCarryables();
    this._buildLeafPiles();
    this._buildNPCs();
    this._buildKittens();
    this._buildDog();
  }

  _buildLeafPiles() {
    const spots = [
      [12, -16], [-14, -12], [18, 22], [-22, 24],
      [60, 52], [74, 54], [-18, -36], [28, -22]
    ];
    const leafGeo = new THREE.CircleGeometry(0.46, 7).rotateX(-Math.PI / 2);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#c26a23', roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide
    });
    const tints = ['#d97706', '#b45309', '#9a3412', '#ca8a04', '#dc2626'];
    for (let s = 0; s < spots.length; s++) {
      const [x, z] = spots[s];
      const y = this.world.physics.topAt(x, z) + 0.025;
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + s * 0.6;
        const r = i === 0 ? 0.08 : 0.36 + (i % 2) * 0.18;
        const m = new THREE.Mesh(leafGeo, leafMat);
        m.position.set(Math.cos(a) * r, i * 0.012, Math.sin(a) * r);
        m.rotation.set((i % 2 ? 0.08 : -0.06), a, (i % 3 ? -0.06 : 0.07));
        m.scale.setScalar(0.8 + (i % 3) * 0.16);
        m.receiveShadow = true;
        m.castShadow = false;
        if (i === 0) m.material = leafMat;
        grp.add(m);
      }
      grp.userData.tint = tints[s % tints.length];
      this.root.add(grp);
      this.leafPiles.push({ grp, x, y, z, active: true, cooldown: 0 });
    }
  }

  _buildCarryables() {
    const specs = [
      { id: 'simit', name: 'Sıcak Simit', x: -6.2, z: -1.4, col: '#c47b2b', kind: 'simit' },
      { id: 'sardine', name: 'Parlak Sardalya', x: 11.5, z: -6.5, col: '#90c2e7', kind: 'fish' },
      { id: 'notebook', name: 'Öğrenci Defteri', x: -16.5, z: -18.5, col: '#2563eb', kind: 'book' },
      { id: 'toyball', name: 'Zıplayan Top', x: 64.5, z: 60.5, col: '#ef4444', kind: 'ball' }
    ];
    for (const sp of specs) {
      const geo = sp.kind === 'simit'
        ? new THREE.TorusGeometry(0.11, 0.032, 8, 14).rotateX(Math.PI / 2)
        : sp.kind === 'book'
          ? new THREE.BoxGeometry(0.24, 0.05, 0.30)
          : new THREE.SphereGeometry(0.11, 10, 8);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.42, emissive: sp.col, emissiveIntensity: 0.14 }));
      const y = this.world.physics.topAt(sp.x, sp.z) + 0.12;
      mesh.position.set(sp.x, y, sp.z);
      mesh.castShadow = true;
      this.root.add(mesh);
      this.carryables.push({ ...sp, homeX: sp.x, homeY: y, homeZ: sp.z, x: sp.x, y, z: sp.z, mesh, carried: false, delivered: false });
    }
  }

  // ---------- Toplanabilirler (Gerçekçi Kavrulu Mama Kümesi + Altın Balık + Kedi Nanesi) ----------
  _buildCollectibles() {
    const pts = this.world.spawnPoints;
    // 3'lü gerçekçi fırınlanmış mama tanesi kümesi (parlak çizgi film tek küre yerine!)
    const pos = [], norm = [], idx = [];
    let off = 0;
    const pelletOffsets = [[0, 0, 0], [0.11, -0.02, 0.08], [-0.10, -0.01, -0.07]];
    for (const [ox, oy, oz] of pelletOffsets) {
      const pg = new THREE.DodecahedronGeometry(0.105, 0);
      pg.scale(1.18, 0.56, 1.05);
      pg.translate(ox, oy, oz);
      const pp = pg.attributes.position, pn = pg.attributes.normal;
      for (let i = 0; i < pp.count; i++) {
        pos.push(pp.getX(i), pp.getY(i), pp.getZ(i));
        norm.push(pn.getX(i), pn.getY(i), pn.getZ(i));
        idx.push(off + i);
      }
      off += pp.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({
      color: '#c97b34',
      emissive: '#a85116',
      emissiveIntensity: 0.36,
      roughness: 0.52,
      metalness: 0.08
    });
    this.kibbleMesh = new THREE.InstancedMesh(g, mat, pts.length);
    this.kibbleMesh.castShadow = false;
    this.root.add(this.kibbleMesh);

    this.kibbles = pts.map((p, i) => ({
      i,
      x: p.x, y: p.y + 0.28, z: p.z,
      baseX: p.x, baseY: p.y + 0.28, baseZ: p.z,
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
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.9);
          float vFade = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.18, 1.0, vUv.y));
          float shimmer = 0.78 + 0.22 * sin(vUv.y * 10.0 - uTime * 2.8);
          gl_FragColor = vec4(1.0, 0.72, 0.22, edge * vFade * shimmer * 0.13);
        }`
    });
    const beamG = new THREE.CylinderGeometry(0.08, 0.34, 1.35, 16, 1, true);
    const fishRingG = new THREE.RingGeometry(0.32, 0.38, 24).rotateX(-Math.PI / 2);
    const fishRingMat = new THREE.MeshBasicMaterial({
      color: '#ffbe4f', transparent: true, opacity: 0.42,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });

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
      beam.position.y = 0.72;
      grp.add(beam);
      const ring = new THREE.Mesh(fishRingG, fishRingMat);
      ring.position.y = -0.44;
      grp.add(ring);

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
    // Haydut farkındalık zemin halkası (? sarı -> ! kırmızı)
    const alertRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.92, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b', transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
      })
    );
    alertRing.position.y = 0.04;
    alertRing.visible = false;
    alertRing.userData.aoSkip = true;
    rig.root.add(alertRing);
    this.root.add(rig.root);
    this.dog = {
      rig,
      alertRing,
      waypoints,
      wpIdx: 1,
      x: waypoints[0][0], y: 0, z: waypoints[0][1],
      yaw: 0,
      state: 'patrol',   // patrol, curious, chase, bark, tired
      curiousTimer: 0,
      chaseTimer: 0,
      tiredTimer: 0,
      barkTimer: 0,
      tagCooldown: 0,
      dodgeCooldown: 0,
      barkSfxTimer: 0
    };
  }

  // ---------- Devrilebilir Karton Kahve Bardakları & Yuvarlanan Kampüs Topu ----------
  _buildInteractiveProps() {
    const cupMat = new THREE.MeshStandardMaterial({ color: '#ede7db', roughness: 0.76 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#8f5f3a', roughness: 0.86 });
    const lidMat = new THREE.MeshStandardMaterial({ color: '#262320', roughness: 0.55 });
    const makeCup = (x, z) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.064, 0.24, 14), cupMat);
      body.position.y = 0.12; body.castShadow = true; grp.add(body);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.072, 0.10, 14), sleeveMat);
      sleeve.position.y = 0.12; grp.add(sleeve);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.095, 0.03, 14), lidMat);
      lid.position.y = 0.25; grp.add(lid);
      const y = this.world.physics.topAt(x, z);
      grp.position.set(x, y, z);
      this.root.add(grp);
      this.props.push({
        grp, kind: 'cup', r: 0.14, knocked: false,
        homeX: x, homeY: y, homeZ: z,
        x, y, z, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, vrx: 0, vrz: 0, cooldown: 0
      });
    };
    const cupCoords = [
      [-48, 53], [-44, 53], [-36, 52.8],
      [-5.6, 8.9], [88.2, -15], [8.5, 6.2]
    ];
    for (const [cx, cz] of cupCoords) makeCup(cx, cz);

    // Kuzey Park + Kuzey Meydan'da yuvarlanabilen 2 kırmızı-beyaz kampüs topu!
    const ballGeo = new THREE.SphereGeometry(0.24, 18, 14);
    const ballMat = new THREE.MeshPhysicalMaterial({ color: '#e04f3e', roughness: 0.35, clearcoat: 0.6 });
    const stripeGeo = new THREE.TorusGeometry(0.24, 0.025, 8, 22);
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f5f2eb', roughness: 0.4 });
    const makeBall = (bx, bz) => {
      const ball = new THREE.Mesh(ballGeo, ballMat);
      ball.add(new THREE.Mesh(stripeGeo, stripeMat));
      ball.castShadow = true;
      const by = this.world.physics.topAt(bx, bz) + 0.24;
      ball.position.set(bx, by, bz);
      this.root.add(ball);
      this.props.push({
        grp: ball, kind: 'ball', r: 0.24, knocked: false,
        homeX: bx, homeY: by, homeZ: bz,
        x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, vrx: 0, vrz: 0, cooldown: 0
      });
    };
    makeBall(14, -22);
    makeBall(-7.5, 7.2);
  }

  _updateProps(dt, player, callbacks) {
    const p = player.pos;
    for (const pr of this.props) {
      pr.cooldown = Math.max(0, pr.cooldown - dt);
      const dx = pr.x - p.x, dz = pr.z - p.z;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(pr.y - (p.y + 0.22));
      if (dist < 0.72 + pr.r && dy < 0.85 && pr.cooldown <= 0) {
        const d = Math.max(0.01, dist);
        const pounceMul = player.pounceTimer > 0 ? 1.65 : 1.0;
        const kick = Math.max(4.5, Math.hypot(player.vel.x, player.vel.z) * 1.15) * pounceMul;
        pr.vx = (dx / d) * kick + player.vel.x * 0.4;
        pr.vz = (dz / d) * kick + player.vel.z * 0.4;
        pr.vy = (pr.kind === 'ball' ? 3.2 : 3.8) * (player.pounceTimer > 0 ? 1.32 : 1.0);
        pr.vrx = (Math.random() - 0.5) * 14 * pounceMul;
        pr.vrz = (Math.random() - 0.5) * 14 * pounceMul;
        pr.cooldown = 0.65;
        if (player.pounceTimer > 0) player.shake = Math.max(player.shake, 0.14);
        this.audio.playPropKnock(pr.kind === 'ball');
        if (this.noise) this.noise.emit(pr.x, pr.z, pr.kind === 'ball' ? 19 : 16, pr.kind);
        this.particles.dust(pr.x, pr.y + 0.05, pr.z, 4);
        if (!pr.knocked) {
          pr.knocked = true;
          if (this.bus) this.bus.emit('prop:knock', pr);
          if (callbacks.onPropKnock) callbacks.onPropKnock(pr);
        }
      }

      // Basit yerçekimi, sürtünme ve sekme fiziği
      const speed2 = pr.vx * pr.vx + pr.vz * pr.vz;
      const minY = this.world.physics.groundAt(pr.x, pr.z, pr.r, pr.y + 0.2) + (pr.kind === 'ball' ? pr.r : 0);
      if (speed2 > 0.002 || Math.abs(pr.vy) > 0.01 || pr.y > minY + 0.01) {
        pr.vy -= 18 * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.z += pr.vz * dt;
        this.world.physics.resolve(pr, pr.r, pr.y, 0.3);
        const gY = this.world.physics.groundAt(pr.x, pr.z, pr.r, pr.y + 0.2) + (pr.kind === 'ball' ? pr.r : 0);
        if (pr.y <= gY) {
          pr.y = gY;
          if (Math.abs(pr.vy) > 1.2) {
            pr.vy = -pr.vy * (pr.kind === 'ball' ? 0.58 : 0.32);
          } else {
            pr.vy = 0;
          }
          const damp = Math.exp(-(pr.kind === 'ball' ? 1.4 : 4.2) * dt);
          pr.vx *= damp; pr.vz *= damp;
          pr.vrx *= damp; pr.vrz *= damp;
        }
        pr.rx += (pr.kind === 'ball' ? pr.vz * 3.8 : pr.vrx) * dt;
        pr.rz -= (pr.kind === 'ball' ? pr.vx * 3.8 : pr.vrz) * dt;
        pr.grp.position.set(pr.x, pr.y, pr.z);
        pr.grp.rotation.set(pr.rx, 0, pr.rz);
      }
    }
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
      n.companionTimer = 0; n.playfulTag = false; n.movingSocial = false;
      n.awake = !n.data.sleepy;
      n.bowl.visible = false;
      n.x = n.homeX; n.y = n.homeY; n.z = n.homeZ;
      n.rig.root.position.set(n.x, n.y, n.z);
      n.rig.root.visible = true;
    }
    for (const k of this.kittens) {
      k.state = 'lost'; k.beaconTimer = 0;
      k.x = k.homeX; k.y = k.homeY; k.z = k.homeZ; k.vy = 0;
      k.rig.root.position.set(k.x, k.y, k.z);
      k.rig.root.visible = true;
      k.beacon.material.opacity = 0;
    }
    for (const pr of this.props) {
      pr.knocked = false; pr.x = pr.homeX; pr.y = pr.homeY; pr.z = pr.homeZ;
      pr.vx = pr.vy = pr.vz = pr.rx = pr.rz = pr.vrx = pr.vrz = 0; pr.cooldown = 0;
      pr.grp.position.set(pr.x, pr.y, pr.z);
      pr.grp.rotation.set(0, 0, 0);
    }
    const d = this.dog;
    d.x = d.waypoints[0][0]; d.z = d.waypoints[0][1]; d.wpIdx = 1;
    d.state = 'patrol'; d.tagCooldown = 0; d.dodgeCooldown = 0; d.barkTimer = 0; d.curiousTimer = 0; d.chaseTimer = 0; d.tiredTimer = 0;
    d.calmTimer = 0; d.investigatePos = null; d.investigateTimer = 0; d.fetchBall = null; d.fetchTimer = 0;
    d._navPath = null; d._navTimer = 0; d._navGoalX = undefined; d._navGoalZ = undefined;
    if (d.rig && d.rig.head) d.rig.head.rotation.z = 0;
    d.rig.root.position.set(d.x, 0, d.z);
    this.yuvaBowlCooldown = 0;
    this.dispenserCooldown = 0;
    this.fountainCooldown = 0;
    this.simitCooldown = 0;
    this.senseOrbTimer = 0;
    this.convoyTimer = 0;
    this.convoyCount = 0;
    if (this.noise) this.noise.clear();
    if (this.dog && this.dog.alertRing) {
      this.dog.alertRing.visible = false;
      this.dog.awareness = 0;
    }
    if (this.leafPiles) {
      for (const lp of this.leafPiles) {
        lp.active = true; lp.cooldown = 0; lp.grp.visible = true; lp.grp.scale.setScalar(1);
      }
    }
    this.carriedRef = null;
    this.inBoxRef = false;
    for (const c of this.carryables) {
      c.carried = false; c.delivered = false;
      c.x = c.homeX; c.y = c.homeY; c.z = c.homeZ;
      this.root.add(c.mesh);
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.scale.setScalar(1);
      c.mesh.visible = true;
    }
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
      if ((n.state === 'fed' || n.state === 'happy') && Math.hypot(n.x - pos.x, n.z - pos.z) < 13.0) {
        n.companionTimer = 11.0;
        n.playfulTag = true;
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
    if (!best) {
      // Ağızda eşya taşınıyorsa BUHAY Yuvası'na teslim et!
      if (this.carriedRef && Math.hypot(playerPos.x - 0, playerPos.z - (-0.8)) < 3.4) {
        return { action: 'deliver', canDo: true, text: `BUHAY Yuvası'na Teslim Et (${this.carriedRef.name})` };
      }
      // Taşınabilir kampüs eşyaları
      if (!this.carriedRef && this.carryables) {
        for (const c of this.carryables) {
          if (c.carried || c.delivered) continue;
          if (Math.hypot(playerPos.x - c.x, playerPos.z - c.z) < 2.0 && Math.abs(playerPos.y - c.y) < 1.2) {
            return { action: 'pickup', item: c, canDo: true, text: `Ağızda Taşı: ${c.name}` };
          }
        }
      }
      // Karton kutu içindeyse çık
      if (this.inBoxRef) {
        return { action: 'exitBox', canDo: true, text: 'Karton Kutudan Çık' };
      }
      // BUHAY Yuvası mama/su kabı dinlenme ve ikram etkileşimi
      const bowlDist = Math.hypot(playerPos.x - 0, playerPos.z - (-0.58));
      if (bowlDist < 2.15 && Math.abs(playerPos.y) < 0.8) {
        const hasRefill = this.yuvaBowlCooldown <= 0 && bagCount < 3;
        return {
          action: 'yuvaBowl',
          canDo: true,
          text: hasRefill ? 'BUHAY Kabı: Dinlen & +3 Yedek Mama' : 'BUHAY Kabı: Su İç & Enerji Yenile'
        };
      }
      // Tırmalama direği
      if (this.world.scratchPost) {
        const sp = this.world.scratchPost;
        if (Math.hypot(playerPos.x - sp.x, playerPos.z - sp.z) < 2.0 && Math.abs(playerPos.y) < 0.8) {
          return { action: 'scratch', canDo: true, text: 'Tırmalama Direği: Pençe Keskinliği' };
        }
      }
      // Karton kutu saklanma noktaları
      if (this.world.hideBoxes) {
        for (const box of this.world.hideBoxes) {
          if (Math.hypot(playerPos.x - box.x, playerPos.z - box.z) < 1.85 && Math.abs(playerPos.y) < 0.8) {
            return { action: 'hideBox', box, canDo: true, text: 'Karton Kutuya Saklan' };
          }
        }
      }
      // Nostaljik İstanbul Simitçi Arabası
      if (this.world.simitCart) {
        const sc = this.world.simitCart;
        if (Math.hypot(playerPos.x - sc.x, playerPos.z - sc.z) < 2.35 && Math.abs(playerPos.y) < 0.8) {
          const ready = this.simitCooldown <= 0;
          return {
            action: 'simit',
            canDo: ready,
            text: ready ? 'Simitçi Arabası: Sıcak Simit Kap (+4 Mama)' : `Yeni simitler pişiyor (${Math.ceil(this.simitCooldown)}s)`
          };
        }
      }
      // Boğaziçi Taş Kedi Çeşmesi (Su İç & Tazelen)
      if (this.world.fountain) {
        const fn = this.world.fountain;
        if (Math.hypot(playerPos.x - fn.x, playerPos.z - fn.z) < 2.15 && Math.abs(playerPos.y) < 0.8) {
          const ready = this.fountainCooldown <= 0;
          return {
            action: 'fountain',
            canDo: ready,
            text: ready ? 'Boğaziçi Çeşmesi: Su İç & Tazelen' : `Çeşme tazeleniyor (${Math.ceil(this.fountainCooldown)}s)`
          };
        }
      }
      // Yemekhane önü BUHAY Mama Otomatı
      if (this.world.dispenser) {
        const dp = this.world.dispenser;
        if (Math.hypot(playerPos.x - dp.x, playerPos.z - dp.z) < 2.2 && Math.abs(playerPos.y) < 0.8) {
          const ready = this.dispenserCooldown <= 0;
          return {
            action: 'dispenser',
            canDo: ready,
            text: ready ? 'BUHAY Mama Otomatı: +5 Mama Al' : `Otomat hazırlanıyor (${Math.ceil(this.dispenserCooldown)}s)`
          };
        }
      }
      return null;
    }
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
    if (player && player.inBox) {
      player.inBox = null;
      this.inBoxRef = false;
      if (this.audio.playBoxHide) this.audio.playBoxHide();
      if (callbacks.onBoxToggle) callbacks.onBoxToggle(false);
      return true;
    }
    const p = this.getPrompt(player.pos, state.kibble);
    if (!p) return false;
    if (p.action === 'pickup' && p.item && player.rig && player.rig.mouthAnchor) {
      const it = p.item;
      it.carried = true;
      player.carriedItem = it;
      this.carriedRef = it;
      player.rig.mouthAnchor.add(it.mesh);
      it.mesh.position.set(0, 0, 0);
      it.mesh.scale.setScalar(0.68);
      if (this.audio.playCarry) this.audio.playCarry(true);
      if (callbacks.toast) callbacks.toast(`${it.name} ağzında! BUHAY Yuvası'na götür.`, 'gold');
      return true;
    }
    if (p.action === 'deliver' && player.carriedItem) {
      const it = player.carriedItem;
      it.carried = false; it.delivered = true;
      it.mesh.visible = false;
      it.mesh.scale.setScalar(1);
      this.root.add(it.mesh);
      player.carriedItem = null;
      this.carriedRef = null;
      state.score += 180;
      if (this.audio.playCarry) this.audio.playCarry(false);
      this.particles.hearts(player.pos.x, player.pos.y + 0.5, player.pos.z, 12);
      if (this.bus) this.bus.emit('player:deliver', it);
      if (callbacks.toast) callbacks.toast(`${it.name} teslim edildi! +180`, 'good');
      return true;
    }
    if (p.action === 'scratch') {
      player.scratchTimer = 1.45;
      player.clawBuffTimer = 25;
      player.yaw = Math.atan2(this.world.scratchPost.x - player.pos.x, this.world.scratchPost.z - player.pos.z);
      if (this.audio.playScratch) this.audio.playScratch();
      this.particles.stars(this.world.scratchPost.x, 0.75, this.world.scratchPost.z, '#ffcf6e', 8);
      if (callbacks.onScratch) callbacks.onScratch();
      return true;
    }
    if (p.action === 'simit') {
      if (!p.canDo) {
        this.audio.playError();
        callbacks.toast(`Yeni simitler pişiyor (${Math.ceil(this.simitCooldown)} sn)`, 'info');
        return false;
      }
      this.simitCooldown = 35;
      state.kibble = Math.min(player.getBagMax(), state.kibble + 4);
      player.simitBuffTimer = 12;
      player.interactAnim = 0.65;
      if (player.rig) player.rig.triggerSquash(-0.18);
      if (this.audio.playSimitBell) this.audio.playSimitBell();
      this.particles.stars(this.world.simitCart.x, 1.0, this.world.simitCart.z, '#fbbf24', 12);
      if (this.bus) this.bus.emit('player:simitCart');
      if (callbacks.onSimitCart) callbacks.onSimitCart();
      return true;
    }
    if (p.action === 'fountain') {
      if (!p.canDo) {
        this.audio.playError();
        callbacks.toast(`Çeşme tazeleniyor (${Math.ceil(this.fountainCooldown)} sn)`, 'info');
        return false;
      }
      this.fountainCooldown = 20;
      player.stamina = 100;
      player.exhausted = false;
      player.freshBuffTimer = 15;
      player.interactAnim = 0.65;
      if (player.rig) player.rig.triggerSquash(-0.16);
      if (this.audio.playFountainDrink) this.audio.playFountainDrink();
      this.particles.ring(this.world.fountain.x, 0.62, this.world.fountain.z, '#7dd3fc', 1.8);
      if (this.bus) this.bus.emit('player:fountainDrink');
      if (callbacks.onFountainDrink) callbacks.onFountainDrink();
      return true;
    }
    if (p.action === 'dispenser') {
      if (!p.canDo) {
        this.audio.playError();
        callbacks.toast(`Otomat doluyor (${Math.ceil(this.dispenserCooldown)} sn)`, 'info');
        return false;
      }
      this.dispenserCooldown = 45;
      state.kibble = Math.min(player.getBagMax(), state.kibble + 5);
      if (this.audio.playDispenser) this.audio.playDispenser();
      this.particles.stars(this.world.dispenser.x, 0.7, this.world.dispenser.z, '#ffb84d', 12);
      if (callbacks.onDispenser) callbacks.onDispenser();
      return true;
    }
    if (p.action === 'hideBox') {
      player.inBox = p.box;
      this.inBoxRef = true;
      if (this.audio.playBoxHide) this.audio.playBoxHide();
      this.particles.dust(p.box.x, 0.25, p.box.z, 6);
      if (callbacks.onBoxToggle) callbacks.onBoxToggle(true);
      return true;
    }
    if (!p.canDo) {
      this.audio.playError();
      callbacks.toast(`Önce en az ${FEED_COST} mama topla!`, 'warn');
      return false;
    }
    if (p.action === 'yuvaBowl') {
      const refilled = this.yuvaBowlCooldown <= 0 && state.kibble < 3;
      if (refilled) {
        state.kibble = Math.min(player.getBagMax(), state.kibble + 3);
        this.yuvaBowlCooldown = 30;
      }
      player.stamina = 100;
      player.exhausted = false;
      player.interactAnim = 0.65;
      if (player.rig) player.rig.triggerSquash(-0.18);
      this.audio.playFeed();
      this.particles.hearts(0, 0.35, -0.58, 10);
      if (callbacks.onYuvaRest) callbacks.onYuvaRest(refilled);
      return true;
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
        if (d < bestD) { bestD = d; best = { x: k.x, y: k.y + 0.4, z: k.z, kind: 'kitten', name: k.data.name || 'Kayıp Yavru' }; }
      }
    }
    if (best) return best;
    for (const n of this.npcs) {
      if (n.state === 'hungry') {
        const d = Math.hypot(n.x - pos.x, n.z - pos.z);
        if (d < bestD) { bestD = d; best = { x: n.x, y: n.y + 0.45, z: n.z, kind: 'cat', name: n.data.name || 'Aç Kedi' }; }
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

  // Kedi İçgüdüsü aktifken en yakın hedefe uzanan koku parçacıkları + yavru ışığı
  updateSense(dt, t, player, senseActive) {
    if (!senseActive || !player) return;
    this.senseOrbTimer -= dt;
    for (const k of this.kittens) {
      if (k.state === 'lost') {
        k.beacon.material.opacity = Math.max(k.beacon.material.opacity, 0.36 + 0.14 * Math.sin(t * 6));
      }
    }
    if (this.senseOrbTimer > 0) return;
    this.senseOrbTimer = 0.18;

    let tgt = null;
    let bestD = Infinity;
    let orbCol = '#ffbe4f';
    for (const k of this.kittens) {
      if (k.state !== 'lost') continue;
      const d = Math.hypot(k.x - player.pos.x, k.z - player.pos.z);
      if (d < bestD) { bestD = d; tgt = k; orbCol = '#ff6ba6'; }
    }
    if (!tgt) {
      for (const n of this.npcs) {
        if (n.state !== 'hungry') continue;
        const d = Math.hypot(n.x - player.pos.x, n.z - player.pos.z);
        if (d < bestD) { bestD = d; tgt = n; orbCol = '#ff9f43'; }
      }
    }
    if (!tgt) {
      for (const f of this.fishes) {
        if (!f.active) continue;
        const d = Math.hypot(f.x - player.pos.x, f.z - player.pos.z);
        if (d < bestD) { bestD = d; tgt = f; orbCol = '#ffd047'; }
      }
    }
    if (!tgt || bestD < 0.8) return;
    this._senseRingTimer = (this._senseRingTimer || 0) - 0.18;
    if (this._senseRingTimer <= 0 && this.particles && this.particles.ring) {
      this._senseRingTimer = 1.2;
      this.particles.ring(tgt.x, Math.max(0.06, tgt.y - 0.1), tgt.z, orbCol, 1.5);
    }
    const dx = tgt.x - player.pos.x;
    const dy = (tgt.y + 0.35) - (player.pos.y + 0.45);
    const dz = tgt.z - player.pos.z;
    for (let i = 1; i <= 4; i++) {
      const f = Math.min(1, (i * 1.45) / bestD);
      const sx = player.pos.x + dx * f + Math.sin(t * 3 + i * 1.3) * 0.14;
      const sy = player.pos.y + 0.42 + dy * f;
      const sz = player.pos.z + dz * f + Math.cos(t * 2.6 + i * 1.1) * 0.14;
      this.particles.scentOrb(sx, sy, sz, orbCol);
    }
  }

  update(dt, t, player, state, callbacks, heatBoost = 1.0) {
    this.inBoxRef = !!(player && player.inBox);
    if (this.yuvaBowlCooldown > 0) this.yuvaBowlCooldown = Math.max(0, this.yuvaBowlCooldown - dt);
    if (this.dispenserCooldown > 0) this.dispenserCooldown = Math.max(0, this.dispenserCooldown - dt);
    if (this.fountainCooldown > 0) this.fountainCooldown = Math.max(0, this.fountainCooldown - dt);
    if (this.simitCooldown > 0) this.simitCooldown = Math.max(0, this.simitCooldown - dt);
    if (this.fishBeamUniform) this.fishBeamUniform.value = t;
    // Limon pasif yeteneği: Altın Balığa 18m yaklaşınca koku kıvılcımı
    if (player && player.catData && player.catData.id === 'limon' && Math.random() < dt * 3.2) {
      for (const f of this.fishes) {
        if (!f.active) continue;
        if (Math.hypot(f.x - player.pos.x, f.z - player.pos.z) < 18) {
          this.particles.scentOrb(f.x, f.y + 0.35, f.z, '#ffd047');
        }
      }
    }
    const pPos = player.pos;
    const bagFull = state.kibble >= player.getBagMax();
    const magR = 1.95 * player.getMagnetStat() * (state.combo >= 5 ? 1.20 : 1.0);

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
    if (!this._isMob || (this._animTick % 2 === 0)) {
      this.kibbleMesh.instanceMatrix.needsUpdate = true;
    }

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

    this._animTick++;
    // 4) 12 NPC Kedi (mobilde mesafe culling + dönüşümlü animasyon -> büyük CPU/GPU tasarrufu!)
    for (let ni = 0; ni < this.npcs.length; ni++) {
      const n = this.npcs[ni];
      n.petCooldown = Math.max(0, n.petCooldown - dt);
      n.purrTimer = Math.max(0, n.purrTimer - dt);
      const dist = Math.hypot(pPos.x - n.x, pPos.z - n.z);
      if (this._isMob) {
        const vis = dist < 36;
        n.rig.root.visible = vis;
        if (!vis) continue;
        if (dist > 16 && ((this._animTick + ni) % 2 !== 0)) continue;
      }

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
      } else if (n.movingSocial) {
        mode = n.playfulTag ? 'run' : 'walk';
      } else {
        // Tok kediler oturur, temizlenir (groom) veya kestirir!
        if (n.state === 'fed') {
          const cycle = (t + n.homeX * 0.3) % 14;
          mode = cycle < 5.5 ? 'sit' : cycle < 7.8 ? 'groom' : cycle < 11.2 ? 'sleep' : 'idle';
        } else {
          mode = 'idle';
        }
        if (dist < 7 && mode !== 'sleep') {
          const wantYaw = Math.atan2(pPos.x - n.x, pPos.z - n.z);
          const diff = ((wantYaw - n.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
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
      if (this._isMob && dist > 16) {
        n.rig.update(dt * 2, { mode, lookTarget, purr: n.purrTimer > 0 ? 1 : 0 });
      } else {
        n.rig.update(dt, { mode, lookTarget, purr: n.purrTimer > 0 ? 1 : 0 });
      }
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
        if (this._isMob) {
          k.rig.root.visible = dist < 42 || k.beaconTimer > 0 || k.beacon.material.opacity > 0.02;
          if (!k.rig.root.visible) continue;
        }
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
          if (this.convoyTimer > 0) {
            this.convoyCount++;
          } else {
            this.convoyCount = 1;
          }
          this.convoyTimer = 3.5;
          if (this.convoyCount >= 2 && callbacks.onKittenConvoy) {
            callbacks.onKittenConvoy(this.convoyCount, k);
          }
        }
      } else {
        // Kurtarıldı — Yuva önünde neşeyle oynar
        k.yaw = Math.atan2(pPos.x - k.x, pPos.z - k.z);
        k.rig.root.rotation.y = k.yaw;
        k.rig.update(dt, { mode: Math.sin(t * 2 + k.hopPhase) > 0.5 ? 'happy' : 'idle' });
      }
    }

    if (this.convoyTimer > 0) {
      this.convoyTimer = Math.max(0, this.convoyTimer - dt);
      if (this.convoyTimer <= 0) this.convoyCount = 0;
    }
    // 6) Etkileşimli Eşyalar, Yaprak Yığınları & Gürültü güncellemesi
    if (this.noise) this.noise.update(dt);
    this._updateProps(dt, player, callbacks);
    if (this.leafPiles && player) {
      const pSpd = Math.hypot(player.vel.x, player.vel.z);
      for (const lp of this.leafPiles) {
        if (!lp.active) {
          lp.cooldown -= dt;
          if (lp.cooldown <= 0) {
            lp.active = true; lp.grp.visible = true; lp.grp.scale.setScalar(1);
          }
          continue;
        }
        if (pSpd > 3.2 && Math.hypot(pPos.x - lp.x, pPos.z - lp.z) < 1.35 && pPos.y < lp.y + 0.7) {
          lp.active = false;
          lp.cooldown = 22.0;
          lp.grp.visible = false;
          if (this.particles.leafScatter) this.particles.leafScatter(lp.x, lp.y + 0.15, lp.z, this._isMob ? 9 : 16);
          if (this.audio.playLeafRustle) this.audio.playLeafRustle();
          if (player.flow) player.flow.addMove('leafpile', lp);
          const bonusKibble = Math.random() < 0.45 && state.kibble < player.getBagMax();
          if (bonusKibble) {
            state.kibble++;
            state.kibbleTotal++;
          }
          if (callbacks && callbacks.onLeafPile) callbacks.onLeafPile(lp, bonusKibble);
        }
      }
    }
    updateSocialCats(this.npcs, player, this.weatherRef, dt, this.particles);

    // 7) Akıllı Haydut (A* Yol Bulma, Görüş Konisi, Farkındalık ? / !)
    this._updateDog(dt, t, player, state, callbacks, heatBoost);
  }

  _updateDog(dt, t, player, state, callbacks, heatBoost = 1.0) {
    updateSmartDog(this.dog, player, state, this, this.world, this.navGrid, this.noise, dt, t, callbacks, heatBoost);
  }
}
