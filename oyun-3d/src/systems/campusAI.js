// Akıllı Kampüs Yapay Zekâsı: 100×100 A* Yol Bulma, Gürültü Dikkat Dağıtma, Haydut Farkındalık (? / !) & Sosyal Yağmur Kedileri
import { YUVA } from '../config.js';

const GRID_N = 100;
const CELL = 2.0;
const HALF = 100.0;

export class CampusNavGrid {
  constructor(world) {
    this.grid = new Uint8Array(GRID_N * GRID_N); // 0=geçilebilir, 1=engel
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

  // Hızlı sınırlı A* (max 260 açılım, octile sezgisel)
  findPath(sx, sz, tx, tz) {
    const scx = this._toCell(sx), scz = this._toCell(sz);
    const tcx = this._toCell(tx), tcz = this._toCell(tz);
    if (scx === tcx && scz === tcz) return [{ x: tx, z: tz }];

    const startK = scz * GRID_N + scx;
    const goalK = tcz * GRID_N + tcx;
    const open = [startK];
    const came = new Int32Array(GRID_N * GRID_N).fill(-1);
    const gScore = new Float32Array(GRID_N * GRID_N).fill(1e9);
    const fScore = new Float32Array(GRID_N * GRID_N).fill(1e9);
    const closed = new Uint8Array(GRID_N * GRID_N);
    gScore[startK] = 0;
    const heur = (ax, az) => {
      const dx = Math.abs(ax - tcx), dz = Math.abs(az - tcz);
      return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz);
    };
    fScore[startK] = heur(scx, scz);

    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]];
    let bestK = startK, bestH = fScore[startK];
    let iter = 0;

    while (open.length > 0 && iter++ < 260) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bi]]) bi = i;
      }
      const cur = open.splice(bi, 1)[0];
      if (cur === goalK) { bestK = cur; break; }
      if (closed[cur]) continue;
      closed[cur] = 1;

      const cx = cur % GRID_N, cz = (cur / GRID_N) | 0;
      const ch = heur(cx, cz);
      if (ch < bestH) { bestH = ch; bestK = cur; }

      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= GRID_N || nz >= GRID_N) continue;
        const nk = nz * GRID_N + nx;
        if (closed[nk] || (this.isBlocked(nx, nz) && nk !== goalK)) continue;
        const tg = gScore[cur] + cost;
        if (tg < gScore[nk]) {
          came[nk] = cur;
          gScore[nk] = tg;
          fScore[nk] = tg + heur(nx, nz);
          open.push(nk);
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
    if (!out.length) out.push({ x: tx, z: tz });
    return out;
  }

  getSteer(x, z, gx, gz) {
    const path = this.findPath(x, z, gx, gz);
    const wp = path.length > 1 ? path[1] : path[0];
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
    d.fetchTimer = 7.5;
    d.fetchBall = fetchBall;
    if (entities.audio.playDogFetch) entities.audio.playDogFetch();
    callbacks.onDogAlert(false);
    if (entities.bus) entities.bus.emit('dog:distract');
    if (callbacks.onDogDistract) callbacks.onDogDistract(d);
  }

  const moveToward = (tx, tz, spd, turnRate = 7.5) => {
    const steer = navGrid ? navGrid.getSteer(d.x, d.z, tx, tz) : (() => {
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
      d.state = d.chaseTimer > 12 ? 'tired' : 'patrol';
      d.tiredTimer = 4.0;
      d.awareness = d.state === 'tired' ? 0 : 0.45;
      callbacks.onDogAlert(false);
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
          callbacks.onDogAlert(false);
          if (callbacks.onDogTag) callbacks.onDogTag();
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
  d.rig.root.position.set(d.x, 0, d.z);
  d.rig.root.rotation.y = d.yaw;
}

// Yağmurda sığınan ve miyavla çağrılınca peşinden gelen sosyal kediler
export function updateSocialCats(npcs, player, weather, dt) {
  const raining = weather && weather.rainIntensity > 0.35;
  let companions = 0;
  for (const n of npcs) {
    if (n.state !== 'fed' && n.state !== 'happy') continue;
    if (n.companionTimer > 0) {
      n.companionTimer -= dt;
      if (companions < 2) {
        companions++;
        const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
        if (d > 2.4 && d < 14.0 && n.y < 0.2) {
          const dx = (player.pos.x - n.x) / d, dz = (player.pos.z - n.z) / d;
          n.x += dx * 2.8 * dt;
          n.z += dz * 2.8 * dt;
          n.yaw = Math.atan2(dx, dz);
          n.rig.root.position.set(n.x, n.y, n.z);
          n.rig.root.rotation.y = n.yaw;
        }
      }
      continue;
    }
    // Yağmur yağıyorsa açık alandaki tok kediler BUHAY Yuvası saçağına yaklaşır
    if (raining && n.y < 0.2 && Math.hypot(n.x - 0, n.z - (-1.8)) < 24 && Math.hypot(n.x - 0, n.z - (-1.8)) > 2.2) {
      const dx = 0 - n.x, dz = -1.8 - n.z, d = Math.hypot(dx, dz) || 1;
      n.x += (dx / d) * 2.2 * dt;
      n.z += (dz / d) * 2.2 * dt;
      n.yaw = Math.atan2(dx, dz);
      n.rig.root.position.set(n.x, n.y, n.z);
      n.rig.root.rotation.y = n.yaw;
    }
  }
}
