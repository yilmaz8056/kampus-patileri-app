// Akıllı Kampüs Yapay Zekâsı: 100×100 A* Yol Bulma, Gürültü Dikkat Dağıtma, Haydut Farkındalık (? / !) & Sosyal Yağmur Kedileri
import { YUVA } from '../config.js';

const GRID_N = 100;
const CELL = 2.0;
const HALF = 100.0;

const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]];

export class CampusNavGrid {
  constructor(world) {
    const total = GRID_N * GRID_N;
    this.grid = new Uint8Array(total); // 0=geçilebilir, 1=engel
    // Sıfır-tahsisli (zero-GC) yeniden kullanılabilir A* tamponları
    this._came = new Int32Array(total);
    this._gScore = new Float32Array(total);
    this._fScore = new Float32Array(total);
    this._visited = new Uint32Array(total);
    this._closed = new Uint32Array(total);
    this._open = new Int32Array(640);
    this._runId = 0;

    if (world && world.physics) {
      for (const b of world.physics.boxes) {
        if (b.top <= 0.75 || b.bottom >= 1.2) continue;
        const x0 = Math.max(0, Math.floor((b.minX + HALF - 0.45) / CELL));
        const x1 = Math.min(GRID_N - 1, Math.floor((b.maxX + HALF + 0.45) / CELL));
        const z0 = Math.max(0, Math.floor((b.minZ + HALF - 0.45) / CELL));
        const z1 = Math.min(GRID_N - 1, Math.floor((b.maxZ + HALF + 0.45) / CELL));
        for (let gz = z0; gz <= z1; gz++) {
          for (let gx = x0; gx <= x1; gx++) {
            this.grid[gz * GRID_N + gx] = 1;
          }
        }
      }
    }
  }

  _toCell(v) {
    return Math.max(0, Math.min(GRID_N - 1, Math.floor((v + HALF) / CELL)));
  }

  _toWorld(c) {
    return c * CELL - HALF + CELL * 0.5;
  }

  isBlocked(gx, gz) {
    if (gx < 0 || gz < 0 || gx >= GRID_N || gz >= GRID_N) return true;
    return this.grid[gz * GRID_N + gx] === 1;
  }

  // Izgara üzerinde hızlı görüş hattı (LOS) kontrolü (köşe yumuşatma / string-pulling için)
  hasLineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const dist = Math.hypot(dx, dz);
    const steps = Math.ceil(dist / (CELL * 0.65));
    if (steps <= 1) return true;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const gx = this._toCell(ax + dx * f);
      const gz = this._toCell(az + dz * f);
      if (this.grid[gz * GRID_N + gx] === 1) return false;
    }
    return true;
  }

  // Sıfır-GC damgalı hızlı sınırlı A* (max 260 açılım, octile sezgisel + köşe yumuşatma)
  findPath(sx, sz, tx, tz) {
    const scx = this._toCell(sx), scz = this._toCell(sz);
    const tcx = this._toCell(tx), tcz = this._toCell(tz);
    if (scx === tcx && scz === tcz) return [{ x: tx, z: tz }];

    this._runId++;
    if (this._runId > 0xFFFFFF00) {
      this._visited.fill(0);
      this._closed.fill(0);
      this._runId = 1;
    }
    const runId = this._runId;
    const came = this._came;
    const gScore = this._gScore;
    const fScore = this._fScore;
    const visited = this._visited;
    const closed = this._closed;
    const open = this._open;

    const startK = scz * GRID_N + scx;
    const goalK = tcz * GRID_N + tcx;
    const heur = (ax, az) => {
      const dx = Math.abs(ax - tcx), dz = Math.abs(az - tcz);
      return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz);
    };

    let openLen = 1;
    open[0] = startK;
    visited[startK] = runId;
    came[startK] = -1;
    gScore[startK] = 0;
    fScore[startK] = heur(scx, scz);

    let bestK = startK, bestH = fScore[startK];
    let iter = 0;

    while (openLen > 0 && iter++ < 260) {
      let bi = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < openLen; i++) {
        const fi = fScore[open[i]];
        if (fi < bestF) { bestF = fi; bi = i; }
      }
      const cur = open[bi];
      openLen--;
      open[bi] = open[openLen];

      if (cur === goalK) { bestK = cur; break; }
      if (closed[cur] === runId) continue;
      closed[cur] = runId;

      const cx = cur % GRID_N, cz = (cur / GRID_N) | 0;
      const ch = heur(cx, cz);
      if (ch < bestH) { bestH = ch; bestK = cur; }

      const cg = gScore[cur];
      for (let di = 0; di < 8; di++) {
        const d = DIRS[di];
        const nx = cx + d[0], nz = cz + d[1];
        if (nx < 0 || nz < 0 || nx >= GRID_N || nz >= GRID_N) continue;
        const nk = nz * GRID_N + nx;
        if (closed[nk] === runId) continue;
        if (this.grid[nk] === 1 && nk !== goalK) continue;
        const tg = cg + d[2];
        const isVis = visited[nk] === runId;
        if (!isVis || tg < gScore[nk]) {
          visited[nk] = runId;
          came[nk] = cur;
          gScore[nk] = tg;
          fScore[nk] = tg + heur(nx, nz);
          if (!isVis && openLen < open.length) {
            open[openLen++] = nk;
          }
        }
      }
    }

    const out = [];
    let k = bestK;
    while (k !== -1 && k !== startK) {
      out.push({ x: this._toWorld(k % GRID_N), z: this._toWorld((k / GRID_N) | 0) });
      k = came[k];
    }
    out.reverse();
    if (!out.length) {
      out.push({ x: tx, z: tz });
    } else if (out.length > 2) {
      // Hafif köşe yumuşatma: doğrudan görüş hattı varsa ara düğümleri atla
      if (this.hasLineOfSight(sx, sz, out[out.length - 1].x, out[out.length - 1].z)) {
        return [{ x: tx, z: tz }];
      }
      if (this.hasLineOfSight(sx, sz, out[2].x, out[2].z)) {
        out.splice(0, 2);
      } else if (this.hasLineOfSight(sx, sz, out[1].x, out[1].z)) {
        out.splice(0, 1);
      }
    }
    return out;
  }

  getSteer(x, z, gx, gz) {
    const path = this.findPath(x, z, gx, gz);
    const wp = path.length > 1 ? path[1] : path[0];
    const dx = wp.x - x, dz = wp.z - z;
    const d = Math.hypot(dx, dz) || 1;
    return { dx: dx / d, dz: dz / d };
  }

  // Yol önbellekleme (0.26s aralıkla veya hedef >2.2m kaydığında A* çalıştırır -> 10× daha az CPU!)
  getSteerCached(agent, x, z, gx, gz, dt = 0.016) {
    agent._navTimer = (agent._navTimer || 0) - dt;
    const goalMoved = agent._navGoalX === undefined || Math.hypot(gx - agent._navGoalX, gz - agent._navGoalZ) > 2.2;
    let wp = null;
    if (agent._navPath && agent._navPath.length) {
      while (agent._navPath.length > 1 && Math.hypot(agent._navPath[0].x - x, agent._navPath[0].z - z) < 1.35) {
        agent._navPath.shift();
      }
      wp = agent._navPath[0];
    }
    if (!wp || agent._navTimer <= 0 || goalMoved) {
      const p = this.findPath(x, z, gx, gz);
      agent._navPath = p;
      agent._navTimer = 0.26;
      agent._navGoalX = gx;
      agent._navGoalZ = gz;
      wp = p[0];
    }
    const dx = wp.x - x, dz = wp.z - z;
    const d = Math.hypot(dx, dz) || 1;
    return { dx: dx / d, dz: dz / d };
  }
}

export class NoiseManager {
  constructor() {
    this.events = []; // { x, z, radius, kind, life }
  }

  emit(x, z, radius = 16, kind = 'knock') {
    this.events.push({ x, z, radius, kind, life: 6.5 });
    if (this.events.length > 10) this.events.shift();
  }

  update(dt) {
    for (let i = this.events.length - 1; i >= 0; i--) {
      this.events[i].life -= dt;
      if (this.events[i].life <= 0) this.events.splice(i, 1);
    }
  }

  getLoudestNear(x, z) {
    let best = null;
    let bestScore = 0;
    for (const e of this.events) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < e.radius) {
        const sc = (1 - d / e.radius) * (e.kind === 'alarm' ? 1.8 : 1.0);
        if (sc > bestScore) { bestScore = sc; best = e; }
      }
    }
    return best;
  }

  clear() {
    this.events.length = 0;
  }
}

export function updateSmartDog(d, player, state, entities, world, navGrid, noiseMgr, dt, t, callbacks, heatBoost = 1.0) {
  const p = player.pos;
  d.tagCooldown = Math.max(0, d.tagCooldown - dt);
  d.dodgeCooldown = Math.max(0, (d.dodgeCooldown || 0) - dt);
  d.barkSfxTimer = Math.max(0, d.barkSfxTimer - dt);
  if (d.awareness === undefined) d.awareness = 0;
  if (d.calmTimer > 0) {
    d.calmTimer -= dt;
    d.awareness = Math.max(0, d.awareness - dt * 1.4);
    d.state = 'patrol';
    d.rig.update(dt, 'idle');
    return;
  }

  const distToPlayer = Math.hypot(p.x - d.x, p.z - d.z);
  const playerInYuva = Math.hypot(p.x - YUVA.x, p.z - YUVA.z) < 10.5;
  const playerHigh = p.y >= 0.95;
  const stealthActive = player.isStealth || (player.ghostStealthTimer || 0) > 0;
  const detectRange = (stealthActive ? 3.2 : 14.0) * heatBoost;
  const canSeeBase = state.kibble > 0 && player.zoomiesTimer <= 0 && !playerInYuva && !player.inBox && !playerHigh && d.tagCooldown <= 0;

  // Görüş konisi (±64°)
  const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
  const toPX = (p.x - d.x) / Math.max(distToPlayer, 0.01);
  const toPZ = (p.z - d.z) / Math.max(distToPlayer, 0.01);
  const inCone = (fx * toPX + fz * toPZ) > 0.44 || distToPlayer < 2.6;
  const seesPlayer = canSeeBase && distToPlayer < detectRange && inCone;

  if (stealthActive && distToPlayer < 7.5 && d.state === 'patrol' && entities.bus) {
    entities.bus.emit('player:stealthNearDog');
  }

  // Aktif gürültü dikkat dağıtma (bardak/kutu devirme veya araç alarmı)
  const loud = noiseMgr ? noiseMgr.getLoudestNear(d.x, d.z) : null;
  if (loud && d.state !== 'fetch' && (!d.investigatePos || Math.hypot(loud.x - d.investigatePos.x, loud.z - d.investigatePos.z) > 2.5)) {
    const wasAlerted = d.state === 'chase' || d.state === 'curious';
    d.state = 'investigate';
    if (d.rig && d.rig.head) d.rig.head.rotation.z = 0;
    d.investigatePos = { x: loud.x, z: loud.z };
    d.investigateTimer = 5.5;
    d.awareness = Math.min(0.65, Math.max(d.awareness, 0.42));
    if (wasAlerted) {
      if (entities.bus) entities.bus.emit('dog:distract');
      if (callbacks && callbacks.onDogDistract) callbacks.onDogDistract(d);
    }
  }

  // Top kovalama
  let fetchBall = null;
  for (const pr of entities.props) {
    if (pr.kind !== 'ball') continue;
    const bSpd = Math.hypot(pr.vx, pr.vz);
    const bDist = Math.hypot(pr.x - d.x, pr.z - d.z);
    if ((bSpd > 0.45 && bDist < 18) || (bDist < 8.5 && bSpd > 0.1)) { fetchBall = pr; break; }
  }
  if (fetchBall && d.state !== 'fetch') {
    d.state = 'fetch';
    if (d.rig && d.rig.head) d.rig.head.rotation.z = 0;
    d.fetchTimer = 7.5;
    d.fetchBall = fetchBall;
    if (entities.audio.playDogFetch) entities.audio.playDogFetch();
    callbacks.onDogAlert(false);
    if (entities.bus) entities.bus.emit('dog:distract');
    if (callbacks.onDogDistract) callbacks.onDogDistract(d);
  }

  const moveToward = (tx, tz, spd, turnRate = 7.5) => {
    const steer = navGrid
      ? (navGrid.getSteerCached ? navGrid.getSteerCached(d, d.x, d.z, tx, tz, dt) : navGrid.getSteer(d.x, d.z, tx, tz))
      : (() => {
        const dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz) || 1;
        return { dx: dx / dd, dz: dz / dd };
      })();
    d.x += steer.dx * spd * dt;
    d.z += steer.dz * spd * dt;
    world.physics.resolve(d, 0.55, 0, 1.1);
    const ty = Math.atan2(steer.dx, steer.dz);
    d.yaw += (((ty - d.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * turnRate);
  };

  if (d.state === 'fetch') {
    d.fetchTimer -= dt;
    d.awareness = Math.max(0, d.awareness - dt * 0.8);
    const fb = d.fetchBall;
    if (!fb || d.fetchTimer <= 0) d.state = 'patrol';
    else {
      if (Math.hypot(fb.x - d.x, fb.z - d.z) > 0.85) moveToward(fb.x, fb.z, 7.6, 10);
      else { fb.vx = Math.sin(d.yaw) * 4.5 + (Math.random() - 0.5) * 2; fb.vz = Math.cos(d.yaw) * 4.5 + (Math.random() - 0.5) * 2; fb.vy = 2.4; }
      d.rig.update(dt, 'chase');
    }
  } else if (d.state === 'investigate') {
    d.investigateTimer -= dt;
    if (seesPlayer) {
      d.awareness = Math.min(1, d.awareness + dt * (stealthActive ? 0.6 : 1.1));
      if (d.awareness >= 1) { d.state = 'chase'; d.chaseTimer = 0; callbacks.onDogAlert(true); }
    } else if (d.investigatePos && d.investigateTimer > 0) {
      if (Math.hypot(d.investigatePos.x - d.x, d.investigatePos.z - d.z) > 1.3) {
        moveToward(d.investigatePos.x, d.investigatePos.z, 4.4, 7.5);
        d.rig.update(dt, 'patrol');
      } else {
        d.yaw += Math.sin(t * 2.5) * dt * 1.4;
        d.rig.update(dt, 'idle');
      }
    } else {
      d.state = 'patrol';
      d.investigatePos = null;
    }
  } else if (d.state === 'patrol') {
    if (seesPlayer) {
      d.awareness = Math.min(1, d.awareness + dt * (stealthActive ? 0.75 : 1.35));
      d.state = 'curious';
      entities.audio.playBark(d);
      callbacks.onDogAlert(false);
    } else {
      d.awareness = Math.max(0, d.awareness - dt * 0.45);
      const [wx, wz] = d.waypoints[d.wpIdx];
      if (Math.hypot(wx - d.x, wz - d.z) < 1.6) d.wpIdx = (d.wpIdx + 1) % d.waypoints.length;
      else moveToward(wx, wz, 3.25, 6);
    }
    d.rig.update(dt, 'patrol');
  } else if (d.state === 'curious') {
    d.yaw = Math.atan2(p.x - d.x, p.z - d.z);
    d.rig.head.rotation.z = Math.sin(t * 7) * 0.22;
    d.rig.update(dt, 'bark');
    if (seesPlayer) {
      d.awareness = Math.min(1, d.awareness + dt * (stealthActive ? 0.55 : 1.25));
      if (d.awareness >= 1) {
        d.rig.head.rotation.z = 0;
        d.state = 'chase';
        d.chaseTimer = 0;
        d.barkSfxTimer = 2.0;
        entities.audio.playBark(d);
        callbacks.onDogAlert(true);
      }
    } else {
      d.awareness = Math.max(0, d.awareness - dt * 0.55);
      if (d.awareness <= 0.05) {
        d.rig.head.rotation.z = 0;
        d.state = 'patrol';
      }
    }
  } else if (d.state === 'chase') {
    d.chaseTimer = (d.chaseTimer || 0) + dt;
    if (!canSeeBase || distToPlayer > 22 || d.chaseTimer > 12) {
      const stealthEscaped = (playerHigh || player.inBox || stealthActive) && (d.chaseTimer || 0) > 1.2;
      d.state = d.chaseTimer > 12 ? 'tired' : 'patrol';
      d.tiredTimer = 4.0;
      d.awareness = d.state === 'tired' ? 0 : 0.45;
      callbacks.onDogAlert(false);
      if (stealthEscaped && callbacks && callbacks.onStealthEscape) {
        callbacks.onStealthEscape(player.pos);
      }
    } else {
      const spd = Math.min(8.1, 6.95 * heatBoost);
      moveToward(p.x, p.z, spd, 9.5);
      if (d.barkSfxTimer <= 0) { d.barkSfxTimer = 2.4; entities.audio.playBark(d); }
      if (distToPlayer < 1.15 && Math.abs(p.y) < 0.7) {
        if (player.pounceTimer > 0 && d.dodgeCooldown <= 0) {
          d.dodgeCooldown = 1.6;
          if (entities.bus) entities.bus.emit('player:perfectDodge');
          if (callbacks.onPerfectDodge) callbacks.onPerfectDodge(player.pos);
        } else {
          d.tagCooldown = 3.2;
          d.state = 'patrol';
          d.awareness = 0;
          if (d.rig && d.rig.head) d.rig.head.rotation.z = 0;
          const kx = (p.x - d.x) / Math.max(distToPlayer, 0.01);
          const kz = (p.z - d.z) / Math.max(distToPlayer, 0.01);
          player.vel.x = kx * 6.5;
          player.vel.z = kz * 6.5;
          player.vel.y = 3.8;
          player.grounded = false;
          player.stunTimer = 0.52;
          player.shake = Math.max(player.shake || 0, 0.28);
          if (player.rig) player.rig.triggerSquash(0.32);
          entities.audio.playBark(d);
          entities.particles.dust(p.x, p.y + 0.15, p.z, 8);
          const stolen = Math.min(2, state.kibble);
          if (stolen > 0) state.kibble -= stolen;
          if (callbacks && callbacks.onDogAlert) callbacks.onDogAlert(false);
          if (stolen > 0 && callbacks && callbacks.onDogSteal) callbacks.onDogSteal(stolen);
          if (callbacks && callbacks.onDogTag) callbacks.onDogTag(stolen);
        }
      }
    }
    d.rig.update(dt, 'chase');
  } else if (d.state === 'tired') {
    d.tiredTimer -= dt;
    d.awareness = Math.max(0, d.awareness - dt * 0.5);
    d.rig.update(dt, 'idle');
    if (d.tiredTimer <= 0) d.state = 'patrol';
  }
  if (d.alertRing) {
    if (d.awareness <= 0.06 && d.state !== 'chase') {
      d.alertRing.visible = false;
    } else {
      d.alertRing.visible = true;
      if (d.state === 'chase') {
        d.alertRing.material.color.set('#ef4444');
        d.alertRing.scale.setScalar(1.2 + Math.sin(t * 10) * 0.14);
        d.alertRing.material.opacity = 0.62;
      } else {
        d.alertRing.material.color.set('#f59e0b');
        d.alertRing.scale.setScalar(0.85 + d.awareness * 0.45);
        d.alertRing.material.opacity = 0.22 + d.awareness * 0.42;
      }
    }
  }
  d.rig.root.position.set(d.x, 0, d.z);
  d.rig.root.rotation.y = d.yaw;
}

// Yağmurda sığınan ve miyavla çağrılınca peşinden gelen sosyal kediler
export function updateSocialCats(npcs, player, weather, dt, particles = null) {
  const raining = weather && weather.rainIntensity > 0.35;
  let companions = 0;
  for (const n of npcs) {
    n.movingSocial = false;
    if (n.state !== 'fed' && n.state !== 'happy') continue;
    if (n.companionTimer > 0) {
      n.companionTimer -= dt;
      if (companions < 2) {
        companions++;
        const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
        if (d > 2.4 && d < 15.0 && n.y < 0.2) {
          const dx = (player.pos.x - n.x) / d, dz = (player.pos.z - n.z) / d;
          const spd = n.playfulTag ? 3.6 : 2.8;
          n.x += dx * spd * dt;
          n.z += dz * spd * dt;
          n.yaw = Math.atan2(dx, dz);
          n.movingSocial = true;
          n.rig.root.position.set(n.x, n.y, n.z);
          n.rig.root.rotation.y = n.yaw;
          if (particles && n.playfulTag && Math.random() < dt * 0.9) {
            particles.hearts(n.x, n.y + 0.5, n.z, 1);
          }
        } else if (d <= 2.4 && n.playfulTag) {
          n.playfulTag = false;
          if (particles) particles.hearts(n.x, n.y + 0.55, n.z, 3);
        }
      }
      continue;
    }
    n.playfulTag = false;
    // Yağmur yağıyorsa açık alandaki tok kediler BUHAY Yuvası saçağına yaklaşır
    if (raining && n.y < 0.2 && Math.hypot(n.x - 0, n.z - (-1.8)) < 24 && Math.hypot(n.x - 0, n.z - (-1.8)) > 2.2) {
      const dx = 0 - n.x, dz = -1.8 - n.z, d = Math.hypot(dx, dz) || 1;
      n.x += (dx / d) * 2.2 * dt;
      n.z += (dz / d) * 2.2 * dt;
      n.yaw = Math.atan2(dx, dz);
      n.movingSocial = true;
      n.rig.root.position.set(n.x, n.y, n.z);
      n.rig.root.rotation.y = n.yaw;
    }
  }
}
