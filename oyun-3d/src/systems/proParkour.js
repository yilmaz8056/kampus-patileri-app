// Pro Parkur Sistemi: Bağlamsal Hedefli Sıçrama (Stray-Tarzı Yay Önizlemesi), Denge Yürüyüşü & Ağaç Tırmanma
import * as THREE from '../../vendor/three/build/three.module.min.js';

export class ProParkourSystem {
  constructor(scene) {
    this.scene = scene;
    this.target = null;

    // 3B hedef halkası + 7-noktalı parabolik yay önizlemesi
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8', transparent: true, opacity: 0.78,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
      })
    );
    this.ring.visible = false;
    this.ring.userData.aoSkip = true;
    scene.add(this.ring);

    this.dots = [];
    const dGeo = new THREE.SphereGeometry(0.042, 8, 6);
    const dMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc', transparent: true, opacity: 0.72,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(dGeo, dMat);
      m.visible = false;
      m.userData.aoSkip = true;
      scene.add(m);
      this.dots.push(m);
    }
  }

  scanTarget(player, world, t = 0) {
    if (!player || !player.activePlay || player.inPhotoMode || player.inBox || player.treeClimb || player.parkourArc) {
      this.target = null;
      this.ring.visible = false;
      for (const d of this.dots) d.visible = false;
      return null;
    }

    const px = player.pos.x, py = player.pos.y, pz = player.pos.z;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    const hasFlow = Boolean(player.flow && player.flow.level >= 1);
    const maxDist = hasFlow ? 4.9 : 4.6;
    const minDot = hasFlow ? 0.65 : 0.72;
    const near = world.physics._near(px + fx * 2.4, pz + fz * 2.4, hasFlow ? 3.9 : 3.6);
    let best = null;
    let bestScore = Infinity;

    for (const o of near) {
      if (o.top < py + 0.40 || o.top > py + 2.85) continue;
      let cx, cz;
      if (o.cyl) {
        if ((o.r || 0) < 0.42) continue;
        const rdx = px - o.x, rdz = pz - o.z;
        const rd = Math.hypot(rdx, rdz) || 1;
        const rEdge = Math.max(0.15, o.r - 0.26);
        cx = o.x + (rdx / rd) * rEdge;
        cz = o.z + (rdz / rd) * rEdge;
      } else {
        cx = Math.max(o.minX + 0.22, Math.min(px + fx * 2.2, o.maxX - 0.22));
        cz = Math.max(o.minZ + 0.22, Math.min(pz + fz * 2.2, o.maxZ - 0.22));
      }
      const dx = cx - px, dz = cz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.95 || dist > maxDist) continue;
      const dot = (dx * fx + dz * fz) / dist;
      if (dot < minDot) continue;
      // Üstte boşluk var mı?
      if (world.physics.groundAt(cx, cz, 0.22, o.top + 0.7) > o.top + 0.15) continue;
      const score = dist + (1 - dot) * 3.0 + Math.abs(o.top - (py + 1.2)) * 0.4;
      if (score < bestScore) {
        bestScore = score;
        best = { x: cx, y: o.top, z: cz, tag: o.tag || 'ledge' };
      }
    }

    this.target = best;
    if (best) {
      const flowLv = player.flow ? player.flow.level : 0;
      const colHex = flowLv >= 2 ? '#fbbf24' : (best.y <= py + 1.35 ? '#34d399' : '#38bdf8');
      const dotHex = flowLv >= 2 ? '#fde68a' : (best.y <= py + 1.35 ? '#6ee7b7' : '#7dd3fc');
      this.ring.material.color.set(colHex);
      if (this.dots[0]) this.dots[0].material.color.set(dotHex);
      this.ring.visible = true;
      this.ring.position.set(best.x, best.y + 0.04, best.z);
      const s = 0.92 + 0.14 * Math.sin(t * 7);
      this.ring.scale.setScalar(s);
      const apex = Math.max(py, best.y) + 0.85;
      for (let i = 0; i < this.dots.length; i++) {
        const u = (i + 1) / (this.dots.length + 1);
        const mx = THREE.MathUtils.lerp(px, best.x, u);
        const mz = THREE.MathUtils.lerp(pz, best.z, u);
        const my = (1 - u) * py + u * best.y + 4 * u * (1 - u) * (apex - 0.5 * (py + best.y));
        this.dots[i].visible = true;
        this.dots[i].position.set(mx, my, mz);
      }
    } else {
      this.ring.visible = false;
      for (const d of this.dots) d.visible = false;
    }
    return best;
  }

  launchArc(player, target) {
    if (!target) return false;
    const dur = 0.36;
    const dx = target.x - player.pos.x;
    const dz = target.z - player.pos.z;
    player.parkourArc = {
      sx: player.pos.x, sy: player.pos.y, sz: player.pos.z,
      ex: target.x, ey: target.y, ez: target.z,
      exitVx: (dx / dur) * 0.45,
      exitVz: (dz / dur) * 0.45,
      apex: Math.max(player.pos.y, target.y) + 0.88,
      t: 0, dur
    };
    player.yaw = Math.atan2(dx, dz);
    player.grounded = false;
    player.jumpBuf = 0;
    player.coyote = 0;
    player.parkourChain++;
    if (player.flow) player.flow.addMove('arc', target);
    player.rig.triggerSquash(-0.28);
    this.ring.visible = false;
    for (const d of this.dots) d.visible = false;
    if (player.bus) player.bus.emit('player:contextualJump', target);
    if (player.onTrick) player.onTrick('HEDEF SIÇRAMA!', target);
    return true;
  }

  updateBalanceBeam(player, world, dt) {
    player.onBalanceBeam = false;
    if (!player.grounded || player.pos.y < 0.55) return;
    const near = world.physics._near(player.pos.x, player.pos.z, 0.55);
    for (const o of near) {
      if (o.cyl || Math.abs(o.top - player.pos.y) > 0.14) continue;
      const w = o.maxX - o.minX, d = o.maxZ - o.minZ;
      if (Math.min(w, d) <= 0.56) {
        player.onBalanceBeam = true;
        // Dar çit/duvar merkezine nazikçe oturt
        if (w < d) {
          const cx = (o.minX + o.maxX) * 0.5;
          player.pos.x += (cx - player.pos.x) * Math.min(1, dt * 6);
        } else {
          const cz = (o.minZ + o.maxZ) * 0.5;
          player.pos.z += (cz - player.pos.z) * Math.min(1, dt * 6);
        }
        break;
      }
    }
  }

  tryTreeClimb(player, world) {
    const trunks = world.treeTrunks || [];
    if (!trunks.length || player.grounded || player.treeClimb || player.vel.y < -6) return false;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    for (const tr of trunks) {
      const dx = tr.x - player.pos.x, dz = tr.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < tr.r + 0.55 && player.pos.y < tr.h - 0.8 && (dx * fx + dz * fz) > 0) {
        player.treeClimb = {
          trunk: tr,
          angle: Math.atan2(player.pos.x - tr.x, player.pos.z - tr.z),
          y: Math.max(0.4, player.pos.y),
          maxY: Math.min(tr.h - 0.4, 3.25),
          timer: 0
        };
        player.vel.set(0, 0, 0);
        return true;
      }
    }
    return false;
  }
}
