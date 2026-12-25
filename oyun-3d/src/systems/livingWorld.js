// Yaşayan Kampüs Dünyası (GTA 6 Hissi): Yürüyen Öğrenciler (+Yağmur Şemsiyesi), Hareketli Kampüs Trafiği & Ürken Güvercin Sürüleri
import * as THREE from '../../vendor/three/build/three.module.min.js';
import { PATHS } from '../world.js';
import { blobShadowTexture } from '../textures.js';

const STUDENT_LINES = [
  'Ayy çok tatlı!',
  'Pisi pisi!',
  'BUHAY güzeli!',
  'Şeker şey!',
  'Mamasını yemiş mi?',
  'Sınav öncesi terapi!'
];
const MISCHIEF_LINES = ['Yaramaz kedi!', 'Aman kahvem!', 'Vay kerata!'];

const ROAD_LOOP = [
  [28, -47],
  [68, -47],
  [68, -74],
  [28, -74]
];

export class LivingWorld {
  constructor(scene, world, audio, particles, bus = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.particles = particles;
    this.bus = bus;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.students = [];
    this.vehicles = [];
    this.flocks = [];
    this.speechBubbles = [];
    this._tmpV = new THREE.Vector3();
    this._tmpTan = new THREE.Vector3();

    this._buildStudents();
    this._buildTraffic();
    this._buildPigeons();
  }

  _buildStudents() {
    const coats = ['#2a4666', '#8a3240', '#3f6240', '#b5842e', '#414c5e', '#d9d1c3', '#3d5e80', '#694a6e', '#5c5044', '#2e5e5a'];
    const pants = ['#2a3a52', '#3a4252', '#52493e', '#2f455c'];
    const skins = ['#e6c1a3', '#d4a683', '#f0cfba', '#b88864'];
    const hairs = ['#211b17', '#4a3222', '#6b492b', '#141316', '#332820'];
    const bags = ['#c95f36', '#2e4f6e', '#2d5a48', '#52405e', '#383d45', '#a67b32'];
    const umbCols = ['#2b547e', '#8c2b22', '#2f6b56', '#c48f29', '#4f3a6b', '#1d2633'];

    const headG = new THREE.SphereGeometry(0.132, 16, 12);
    const hairG = new THREE.SphereGeometry(0.144, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const neckG = new THREE.CylinderGeometry(0.052, 0.058, 0.10, 10);
    const torsoG = new THREE.CapsuleGeometry(0.195, 0.34, 8, 14);
    torsoG.scale(1.06, 1.0, 0.72);
    const pelvisG = new THREE.SphereGeometry(0.168, 12, 10);
    pelvisG.scale(1.08, 0.62, 0.78);
    const bagG = new THREE.BoxGeometry(0.27, 0.36, 0.13);
    const limbG = new THREE.CapsuleGeometry(0.072, 0.56, 6, 10);
    const shoeG = new THREE.BoxGeometry(0.115, 0.062, 0.21);
    const soleG = new THREE.BoxGeometry(0.118, 0.024, 0.215);
    const armG = new THREE.CapsuleGeometry(0.052, 0.42, 6, 10);
    const handG = new THREE.SphereGeometry(0.048, 8, 8);
    const umbCanopyG = new THREE.SphereGeometry(0.74, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.36);
    const umbPoleG = new THREE.CylinderGeometry(0.011, 0.011, 1.14, 6);
    const umbHandleG = new THREE.TorusGeometry(0.036, 0.013, 6, 10, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2);
    const umbTipG = new THREE.ConeGeometry(0.015, 0.08, 6);
    const eyeG = new THREE.SphereGeometry(0.015, 6, 5);
    const noseG = new THREE.SphereGeometry(0.014, 6, 5);
    const cheekG = new THREE.SphereGeometry(0.016, 6, 5);
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a1818', roughness: 0.28 });
    const cheekMat = new THREE.MeshStandardMaterial({ color: '#d68c7c', roughness: 0.75 });
    const umbHandleMat = new THREE.MeshStandardMaterial({ color: '#5c3820', roughness: 0.72 });
    const umbTipMat = new THREE.MeshStandardMaterial({ color: '#c9a048', metalness: 0.85, roughness: 0.28 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.78 });
    const soleMat = new THREE.MeshStandardMaterial({ color: '#ebe7df', roughness: 0.72 });
    const studentAOG = new THREE.PlaneGeometry(0.78, 0.78).rotateX(-Math.PI / 2);
    const studentAOMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.46, depthWrite: false });

    const routes = [
      [[-4.0, 2.2], [-20, -20], [-40, -40]],
      [[-2.8, 3.0], [-30, 10], [-55, 14]],
      [[-1.2, 3.6], [-20, 35], [-38, 54]],
      [[1.6, 3.6], [10, 40], [18, 68]],
      [[3.2, 4.6], [26, 16], [30, 22]],
      [[3.8, -1.2], [18, -26], [42, -40]],
      [[-4.5, -6.0], [-4, -40], [-8, -62]],
      PATHS[11],
      [[10, 4], [18, -26], [30, 4], [10, 4]],
      [[-20, -20], [-30, 10], [-20, 35], [-10, -4]]
    ];

    routes.forEach((pts, i) => {
      const grp = new THREE.Group();
      const sAO = new THREE.Mesh(studentAOG, studentAOMat);
      sAO.position.y = 0.024;
      grp.add(sAO);
      const skinMat = new THREE.MeshStandardMaterial({ color: skins[i % skins.length], roughness: 0.72 });
      const hairMat = new THREE.MeshStandardMaterial({ color: hairs[i % hairs.length], roughness: 0.85 });
      const coatMat = new THREE.MeshStandardMaterial({ color: coats[i % coats.length], roughness: 0.78 });
      const pantMat = new THREE.MeshStandardMaterial({ color: pants[i % pants.length], roughness: 0.86 });
      const bagMat = new THREE.MeshStandardMaterial({ color: bags[i % bags.length], roughness: 0.76 });

      const torso = new THREE.Mesh(torsoG, coatMat);
      torso.position.y = 1.12;
      torso.castShadow = true;
      grp.add(torso);

      const pelvis = new THREE.Mesh(pelvisG, pantMat);
      pelvis.position.y = 0.80;
      pelvis.castShadow = true;
      grp.add(pelvis);

      const neck = new THREE.Mesh(neckG, skinMat);
      neck.position.y = 1.44;
      grp.add(neck);

      // Her 2. öğrenciye sıcak İstanbul akşam atkısı
      if (i % 2 === 0) {
        const scarfCols = ['#b83b32', '#d98a2b', '#2d6b66', '#d8cfc0', '#6d4468'];
        const scarf = new THREE.Mesh(
          new THREE.TorusGeometry(0.095, 0.028, 6, 12).rotateX(Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: scarfCols[(i >> 1) % scarfCols.length], roughness: 0.94 })
        );
        scarf.position.set(0, 1.41, 0.01);
        grp.add(scarf);
      }

      const bag = new THREE.Mesh(bagG, bagMat);
      bag.position.set(0, 1.13, -0.17);
      bag.castShadow = true;
      grp.add(bag);

      const head = new THREE.Mesh(headG, skinMat);
      head.position.y = 1.56;
      head.castShadow = true;
      for (const ex of [-0.044, 0.044]) {
        const eye = new THREE.Mesh(eyeG, eyeMat);
        eye.position.set(ex, 0.012, 0.124);
        head.add(eye);
      }
      const nose = new THREE.Mesh(noseG, skinMat);
      nose.position.set(0, -0.010, 0.130);
      head.add(nose);
      for (const cx of [-0.056, 0.056]) {
        const cheek = new THREE.Mesh(cheekG, cheekMat);
        cheek.position.set(cx, -0.014, 0.112);
        head.add(cheek);
      }
      grp.add(head);

      const hair = new THREE.Mesh(hairG, hairMat);
      hair.position.set(0, 1.575, -0.022);
      hair.rotation.x = -0.34;
      grp.add(hair);

      const legL = new THREE.Group();
      legL.position.set(-0.095, 0.78, 0);
      const ml = new THREE.Mesh(limbG, pantMat); ml.position.y = -0.36; ml.castShadow = true; legL.add(ml);
      const sl = new THREE.Mesh(shoeG, shoeMat); sl.position.set(0, -0.730, 0.045); sl.castShadow = true; legL.add(sl);
      const soleL = new THREE.Mesh(soleG, soleMat); soleL.position.set(0, -0.766, 0.045); legL.add(soleL);
      grp.add(legL);

      const legR = new THREE.Group();
      legR.position.set(0.095, 0.78, 0);
      const mr = new THREE.Mesh(limbG, pantMat); mr.position.y = -0.36; mr.castShadow = true; legR.add(mr);
      const sr = new THREE.Mesh(shoeG, shoeMat); sr.position.set(0, -0.730, 0.045); sr.castShadow = true; legR.add(sr);
      const soleR = new THREE.Mesh(soleG, soleMat); soleR.position.set(0, -0.766, 0.045); legR.add(soleR);
      grp.add(legR);

      const armL = new THREE.Group();
      armL.position.set(-0.245, 1.32, 0);
      const al = new THREE.Mesh(armG, coatMat); al.position.y = -0.25; al.castShadow = true; armL.add(al);
      const hl = new THREE.Mesh(handG, skinMat); hl.position.y = -0.50; armL.add(hl);
      grp.add(armL);

      const armR = new THREE.Group();
      armR.position.set(0.245, 1.32, 0);
      const ar = new THREE.Mesh(armG, coatMat); ar.position.y = -0.25; ar.castShadow = true; armR.add(ar);
      const hr = new THREE.Mesh(handG, skinMat); hr.position.y = -0.50; armR.add(hr);
      grp.add(armR);

      // Yağmurda açılan 3B Kubbeli Şemsiye (sağ elde ahşap sap + pirinç tepe ucu)
      const umbrella = new THREE.Group();
      const umbPole = new THREE.Mesh(umbPoleG, new THREE.MeshStandardMaterial({ color: '#1e2228', metalness: 0.7, roughness: 0.35 }));
      umbPole.position.set(0.245, 1.56, 0.35);
      const umbHandle = new THREE.Mesh(umbHandleG, umbHandleMat);
      umbHandle.position.set(0.245, 0.99, 0.314);
      const umbTop = new THREE.Mesh(umbCanopyG, new THREE.MeshStandardMaterial({ color: umbCols[i % umbCols.length], roughness: 0.38, side: THREE.DoubleSide }));
      umbTop.position.set(0.245, 1.41, 0.35);
      const umbTip = new THREE.Mesh(umbTipG, umbTipMat);
      umbTip.position.set(0.245, 2.18, 0.35);
      umbrella.add(umbPole, umbHandle, umbTop, umbTip);
      umbrella.visible = false;
      grp.add(umbrella);

      // Rotayı ileri-geri dolaş; başlangıçta BUHAY Yuvası'nın tam önüne yığılmasınlar!
      const route = pts.length > 2 ? [...pts, ...pts.slice(1, -1).reverse()] : [pts[0], pts[1]];
      const startIdx = route.length > 1 ? 1 : 0;
      const startPt = route[startIdx];

      const st = {
        id: `st_${i}`,
        grp, legL, legR, armL, armR, umbrella,
        route,
        wpIdx: (startIdx + 1) % route.length,
        x: startPt[0], z: startPt[1],
        yaw: 0,
        phase: i * 1.37,
        speed: 1.55 + (i % 3) * 0.25,
        admireTimer: 0,
        treatCooldown: 0,
        stuckTime: 0,
        line: '',
        bubbleTimer: 0
      };
      if (this.world && this.world.physics) this.world.physics.resolve(st, 0.36, 0, 1.7);
      grp.position.set(st.x, 0, st.z);
      this.root.add(grp);
      this.students.push(st);
    });
  }

  _buildTraffic() {
    const loopPts = ROAD_LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.roadCurve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.28);

    const tireG = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14).rotateZ(Math.PI / 2);
    const rimG = new THREE.CylinderGeometry(0.20, 0.20, 0.26, 8).rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c8ced6', roughness: 0.22, metalness: 0.92 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#132230', roughness: 0.05, metalness: 0.9, clearcoat: 1.0 });
    const coneG = new THREE.ConeGeometry(1.15, 5.2, 12, 1, true).rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3d1', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.headBeamMat = beamMat;

    const specs = [
      { kind: 'shuttle', color: '#edeae2', stripe: '#e86f2c', t: 0.0, spd: 0.048, len: 5.0, w: 2.05, h: 2.05 },
      { kind: 'sedan', color: '#24527a', stripe: null, t: 0.34, spd: 0.062, len: 4.1, w: 1.82, h: 1.38 },
      { kind: 'sedan', color: '#8f98a1', stripe: null, t: 0.67, spd: 0.058, len: 4.1, w: 1.82, h: 1.38 }
    ];

    specs.forEach((sp, i) => {
      const grp = new THREE.Group();
      const vAO = new THREE.Mesh(
        new THREE.PlaneGeometry(sp.w + 0.9, sp.len + 1.0).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.56, depthWrite: false })
      );
      vAO.position.y = 0.024;
      grp.add(vAO);
      const bodyMat = new THREE.MeshPhysicalMaterial({ color: sp.color, roughness: 0.2, metalness: sp.kind === 'shuttle' ? 0.28 : 0.68, clearcoat: 1.0, clearcoatRoughness: 0.08 });
      const headMat = new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#ffefc2', emissiveIntensity: 0.25 });
      const brakeMat = new THREE.MeshStandardMaterial({ color: '#7a0b0b', emissive: '#ff2222', emissiveIntensity: 0.2 });

      if (sp.kind === 'shuttle') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 1.65, sp.len), bodyMat);
        box.position.y = 1.16; box.castShadow = true; box.receiveShadow = true; grp.add(box);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.04, 0.22, sp.len + 0.02), new THREE.MeshStandardMaterial({ color: sp.stripe, roughness: 0.42 }));
        stripe.position.y = 0.88; grp.add(stripe);
        const ws = new THREE.Mesh(new THREE.BoxGeometry(sp.w - 0.14, 0.66, 0.08), glassMat);
        ws.position.set(0, 1.48, sp.len / 2 + 0.01); grp.add(ws);
        const sideW = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.04, 0.56, sp.len - 1.1), glassMat);
        sideW.position.set(0, 1.48, -0.1); grp.add(sideW);
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 3.0), rimMat);
        rack.position.set(0, 2.02, -0.2); grp.add(rack);
        // Parlayan "BOĞAZİÇİ RING" LED şeridi
        const ledMat = new THREE.MeshStandardMaterial({ color: '#ffcf70', emissive: '#ffb84d', emissiveIntensity: 0.85, roughness: 0.2 });
        const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.08), ledMat);
        ledBar.position.set(0, 1.88, sp.len / 2 + 0.02); grp.add(ledBar);
        this.shuttleLedMat = ledMat;
      } else {
        const hull = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 0.68, sp.len), bodyMat);
        hull.position.y = 0.66; hull.castShadow = true; hull.receiveShadow = true; grp.add(hull);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(sp.w - 0.26, 0.54, 2.05), glassMat);
        cab.position.set(0, 1.24, -0.18); cab.castShadow = true; grp.add(cab);
      }

      const wheels = [];
      const wzOff = sp.kind === 'shuttle' ? 1.55 : 1.32;
      const wxOff = sp.w * 0.48;
      for (const [wx, wz] of [[-wxOff, -wzOff], [wxOff, -wzOff], [-wxOff, wzOff], [wxOff, wzOff]]) {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.35, wz);
        wg.add(new THREE.Mesh(tireG, tireMat), new THREE.Mesh(rimG, rimMat));
        grp.add(wg);
        wheels.push(wg);
      }

      const lightG = new THREE.BoxGeometry(0.36, 0.14, 0.08);
      for (const lx of [-sp.w * 0.32, sp.w * 0.32]) {
        const hl = new THREE.Mesh(lightG, headMat);
        hl.position.set(lx, 0.72, sp.len / 2 + 0.03);
        grp.add(hl);
        const tl = new THREE.Mesh(lightG, brakeMat);
        tl.position.set(lx, 0.78, -sp.len / 2 - 0.03);
        grp.add(tl);
        const beam = new THREE.Mesh(coneG, beamMat);
        beam.position.set(lx, 0.52, sp.len / 2 + 2.65);
        grp.add(beam);
      }

      this.root.add(grp);
      this.vehicles.push({
        id: `veh_${i}`,
        grp, wheels, headMat, brakeMat,
        t: sp.t,
        baseSpd: sp.spd,
        curSpd: sp.spd,
        len: sp.len,
        w: sp.w,
        hornCooldown: 0,
        x: 0, z: 0, yaw: 0
      });
    });
  }

  _buildPigeons() {
    const centers = [
      [-6, 6],
      [-34, 54],
      [85, -8]
    ];
    const bodyG = new THREE.SphereGeometry(0.11, 8, 7);
    bodyG.scale(0.85, 0.88, 1.45);
    const headG = new THREE.SphereGeometry(0.068, 8, 7);
    const wingG = new THREE.BoxGeometry(0.22, 0.025, 0.16);
    const beakG = new THREE.ConeGeometry(0.022, 0.06, 5).rotateX(Math.PI / 2);

    const bodyMat = new THREE.MeshStandardMaterial({ color: '#788494', roughness: 0.78 });
    const neckMat = new THREE.MeshStandardMaterial({ color: '#3b6b68', roughness: 0.35, metalness: 0.35 });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#46505e', roughness: 0.82 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#d49a4a', roughness: 0.6 });

    centers.forEach(([cx, cz], fi) => {
      const birds = [];
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const b = new THREE.Mesh(bodyG, bodyMat); b.position.y = 0.14; b.castShadow = true; g.add(b);
        const h = new THREE.Mesh(headG, neckMat); h.position.set(0, 0.24, 0.12); g.add(h);
        const bk = new THREE.Mesh(beakG, beakMat); bk.position.set(0, 0.23, 0.19); g.add(bk);
        const wl = new THREE.Group(); wl.position.set(-0.08, 0.16, 0);
        const wlm = new THREE.Mesh(wingG, wingMat); wlm.position.x = -0.10; wl.add(wlm);
        const wr = new THREE.Group(); wr.position.set(0.08, 0.16, 0);
        const wrm = new THREE.Mesh(wingG, wingMat); wrm.position.x = 0.10; wr.add(wrm);
        g.add(wl, wr);

        const a = (i / 6) * Math.PI * 2;
        const r = 0.8 + (i % 2) * 1.1;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        g.position.set(x, 0, z);
        this.root.add(g);

        birds.push({
          g, wl, wr, head: h,
          x, y: 0, z,
          yaw: Math.random() * Math.PI * 2,
          phase: i * 1.7 + fi,
          ang: a,
          rad: 6 + Math.random() * 6,
          alt: 7 + Math.random() * 5
        });
      }
      this.flocks.push({ idx: fi, cx, cz, state: 'ground', timer: 0, birds });
    });
  }

  onPlayerMeow(pos, callbacks = null) {
    // Yakındaki öğrenciler miyava tepki verir
    for (const st of this.students) {
      const d = Math.hypot(st.x - pos.x, st.z - pos.z);
      if (d < 9.5) {
        st.admireTimer = 4.2;
        st.line = STUDENT_LINES[(Math.random() * STUDENT_LINES.length) | 0];
        st.bubbleTimer = 3.2;
        if (st.treatCooldown <= 0 && callbacks && callbacks.onStudentTreat) {
          st.treatCooldown = 28;
          callbacks.onStudentTreat(st);
        }
      }
    }
    // Yakındaki güvercinler miyavdan ürküp havalanır
    this._scatterNear(pos, 6.8, true, callbacks);
  }

  onPlayerEmote(pos, num, callbacks = null) {
    if (num !== 1 && num !== 4) return;
    for (const st of this.students) {
      const d = Math.hypot(st.x - pos.x, st.z - pos.z);
      if (d < 7.5 && st.treatCooldown <= 0) {
        st.treatCooldown = 20;
        st.admireTimer = 3.8;
        st.line = num === 4 ? 'Harika takla!' : 'Gel buraya tatlım!';
        st.bubbleTimer = 3.0;
        if (callbacks && callbacks.onEmoteCheer) callbacks.onEmoteCheer(st, num);
        break;
      }
    }
  }

  _scatterNear(pos, radius, force = false, callbacks = null, isPounce = false) {
    for (const fl of this.flocks) {
      if (fl.state !== 'ground') continue;
      const d = Math.hypot(fl.cx - pos.x, fl.cz - pos.z);
      if (d < radius && (force || true)) {
        fl.state = 'flight';
        fl.timer = 8.5 + Math.random() * 3.0;
        if (this.audio && this.audio.playPigeonFlap) this.audio.playPigeonFlap();
        this.particles.dust(fl.cx, 0.25, fl.cz, 10);
        if (this.bus) this.bus.emit('pigeon:scatter', { idx: fl.idx, x: fl.cx, z: fl.cz });
        if (callbacks && callbacks.onPigeonScatter) callbacks.onPigeonScatter(fl, isPounce);
      }
    }
  }

  getSpeechBubbles() {
    return this.speechBubbles;
  }

  update(dt, t, player, weather, env, mischiefStars = 0, callbacks = null) {
    const pPos = player.pos;
    const pSpd = Math.hypot(player.vel.x, player.vel.z);
    const rain = weather ? weather.rainIntensity : 0;
    const night = env ? env.night : 0;
    this.speechBubbles.length = 0;

    // 1) Yürüyen öğrenciler
    for (const st of this.students) {
      st.umbrella.visible = rain > 0.24;
      st.treatCooldown = Math.max(0, st.treatCooldown - dt);
      st.bubbleTimer = Math.max(0, st.bubbleTimer - dt);

      const d = Math.hypot(st.x - pPos.x, st.z - pPos.z);
      if (d < 4.2 && st.admireTimer <= 0) {
        st.admireTimer = 3.8;
        st.line = mischiefStars > 0 && Math.random() < 0.55
          ? MISCHIEF_LINES[(Math.random() * MISCHIEF_LINES.length) | 0]
          : STUDENT_LINES[(Math.random() * STUDENT_LINES.length) | 0];
        st.bubbleTimer = 3.0;
        if (mischiefStars === 0 && st.treatCooldown <= 0 && callbacks && callbacks.onStudentTreat) {
          st.treatCooldown = 28;
          callbacks.onStudentTreat(st);
        }
      }

      if (st.admireTimer > 0) {
        st.admireTimer -= dt;
        const ty = Math.atan2(pPos.x - st.x, pPos.z - st.z);
        st.yaw += (((ty - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8);
        st.legL.rotation.x *= 0.85;
        st.legR.rotation.x *= 0.85;
        st.armL.rotation.x = -0.8 + Math.sin(t * 7 + st.phase) * 0.35;
        st.armR.rotation.x = rain > 0.24 ? -0.82 : -0.4;
      } else {
        const [wx, wz] = st.route[st.wpIdx];
        const dx = wx - st.x, dz = wz - st.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.85) {
          st.wpIdx = (st.wpIdx + 1) % st.route.length;
        } else {
          st.x += (dx / dist) * st.speed * dt;
          st.z += (dz / dist) * st.speed * dt;
          if (this.world && this.world.physics && this.world.physics.resolve(st, 0.36, 0, 1.7)) {
            st.stuckTime += dt;
            if (st.stuckTime > 1.4) {
              st.wpIdx = (st.wpIdx + 1) % st.route.length;
              st.stuckTime = 0;
            }
          } else {
            st.stuckTime = 0;
          }
          const ty = Math.atan2(dx, dz);
          st.yaw += (((ty - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
        }
        st.phase += dt * st.speed * 4.2;
        const sw = Math.sin(st.phase) * 0.52;
        st.legL.rotation.x = sw;
        st.legR.rotation.x = -sw;
        st.armL.rotation.x = -sw * 0.7;
        st.armR.rotation.x = rain > 0.24 ? -0.82 : sw * 0.7;
      }

      st.grp.position.set(st.x, st.admireTimer > 0 ? 0 : Math.abs(Math.sin(st.phase)) * 0.03, st.z);
      st.grp.rotation.y = st.yaw;

      if (st.bubbleTimer > 0 && st.line) {
        this.speechBubbles.push({ id: st.id, x: st.x, y: 1.98, z: st.z, text: st.line });
      }
    }

    // 2) Otopark Ring Yolu hareketli kampüs trafiği
    if (this.headBeamMat) this.headBeamMat.opacity = night * 0.20;
    if (this.shuttleLedMat) this.shuttleLedMat.emissiveIntensity = 0.55 + night * 2.2;
    for (const v of this.vehicles) {
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      const pos = this.roadCurve.getPointAt(v.t, this._tmpV);
      const tan = this.roadCurve.getTangentAt(v.t, this._tmpTan);
      const fx = tan.x, fz = tan.z;
      const rx = -fz, rz = fx;

      // Oyuncu kedi öndeyse nazikçe fren yap!
      const dx = pPos.x - pos.x, dz = pPos.z - pos.z;
      const ahead = dx * fx + dz * fz;
      const lateral = Math.abs(dx * rx + dz * rz);
      const blocked = ahead > 1.2 && ahead < 7.2 && lateral < 2.25 && pPos.y < 1.8;

      const targetSpd = blocked ? 0 : v.baseSpd;
      v.curSpd += (targetSpd - v.curSpd) * Math.min(1, dt * (blocked ? 7.5 : 2.8));
      v.t = (v.t + v.curSpd * dt) % 1;

      if (blocked && v.hornCooldown <= 0 && v.curSpd < v.baseSpd * 0.45) {
        v.hornCooldown = 4.5;
        if (this.audio && this.audio.playHorn) this.audio.playHorn();
      }

      const np = this.roadCurve.getPointAt(v.t, this._tmpV);
      const nt = this.roadCurve.getTangentAt(v.t, this._tmpTan);
      v.x = np.x; v.z = np.z;
      v.yaw = Math.atan2(nt.x, nt.z);
      v.grp.position.set(v.x, 0, v.z);
      v.grp.rotation.y = v.yaw;

      const wheelRot = v.curSpd * 115 * dt;
      for (const wg of v.wheels) wg.rotation.x += wheelRot;
      v.headMat.emissiveIntensity = 0.22 + night * 2.5;
      v.brakeMat.emissiveIntensity = blocked ? 4.4 : (0.18 + night * 1.45);

      // Hafif kedi çarpışma itmesi (clip olmasın!)
      const cdx = pPos.x - v.x, cdz = pPos.z - v.z;
      const dist = Math.hypot(cdx, cdz);
      if (dist < 1.95 && pPos.y < 1.2) {
        const push = (1.95 - dist) / Math.max(0.01, dist);
        pPos.x += cdx * push * 0.55;
        pPos.z += cdz * push * 0.55;
      }
    }

    // 3) Ürken Güvercin Sürüleri
    if (pSpd > 2.4 || player.pounceTimer > 0) {
      this._scatterNear(pPos, player.pounceTimer > 0 ? 6.4 : 4.6, false, callbacks, player.pounceTimer > 0);
    }
    for (const fl of this.flocks) {
      if (fl.state === 'flight') {
        fl.timer -= dt;
        for (const b of fl.birds) {
          b.ang += dt * 1.45;
          const tx = fl.cx + Math.cos(b.ang) * b.rad;
          const tz = fl.cz + Math.sin(b.ang) * b.rad;
          const ty = fl.timer > 2.2 ? b.alt + Math.sin(t * 2 + b.phase) * 0.8 : Math.max(0, (fl.timer / 2.2) * b.alt);
          b.x += (tx - b.x) * Math.min(1, dt * 3.5);
          b.y += (ty - b.y) * Math.min(1, dt * 3.5);
          b.z += (tz - b.z) * Math.min(1, dt * 3.5);
          b.yaw = -b.ang;
          const flap = Math.sin(t * 16 + b.phase) * 0.85;
          b.wl.rotation.z = flap;
          b.wr.rotation.z = -flap;
          b.g.position.set(b.x, b.y, b.z);
          b.g.rotation.y = b.yaw;
        }
        if (fl.timer <= 0) {
          fl.state = 'ground';
          for (const b of fl.birds) {
            b.y = 0;
            b.wl.rotation.z = 0;
            b.wr.rotation.z = 0;
          }
        }
      } else {
        for (const b of fl.birds) {
          b.head.position.z = 0.12 + Math.max(0, Math.sin(t * 4.5 + b.phase)) * 0.04;
          b.head.position.y = 0.24 - Math.max(0, Math.sin(t * 4.5 + b.phase)) * 0.05;
          b.g.position.set(b.x, 0, b.z);
          b.g.rotation.y = b.yaw + Math.sin(t * 0.8 + b.phase) * 0.2;
        }
      }
    }
  }
}
