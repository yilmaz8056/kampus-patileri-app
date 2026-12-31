// Basit ve hızlı kampüs fiziği: AABB kutular + silindirler, üstlerine çıkılabilir platformlar
export class Physics {
  constructor() {
    this.boxes = [];     // {minX,maxX,minZ,maxZ,top,bottom, tag}
    this.cyls = [];      // {x,z,r,top,bottom}
    this.bounds = { minX: -94, maxX: 90.6, minZ: -94, maxZ: 94 };
    this.stepUp = 0.42;
    this._grid = new Map();
    this._cell = 12;
    this._queryStamp = 0;
    this._bufMain = [];
    this._bufGround = [];
  }

  addBox(cx, cz, w, d, top, bottom = 0, tag = '') {
    const b = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top, bottom, tag };
    this.boxes.push(b);
    this._index(b, b.minX, b.maxX, b.minZ, b.maxZ);
    return b;
  }

  addCyl(x, z, r, top, bottom = 0) {
    const c = { x, z, r, top, bottom, cyl: true };
    this.cyls.push(c);
    this._index(c, x - r, x + r, z - r, z + r);
    return c;
  }

  _index(o, minX, maxX, minZ, maxZ) {
    const s = this._cell;
    for (let gx = Math.floor(minX / s); gx <= Math.floor(maxX / s); gx++) {
      for (let gz = Math.floor(minZ / s); gz <= Math.floor(maxZ / s); gz++) {
        const k = gx * 1000 + gz;
        let arr = this._grid.get(k);
        if (!arr) { arr = []; this._grid.set(k, arr); }
        arr.push(o);
      }
    }
  }

  _near(x, z, r, out = this._bufMain, stampKey = '_qsM') {
    const s = this._cell;
    const stamp = ++this._queryStamp;
    out.length = 0;
    for (let gx = Math.floor((x - r) / s); gx <= Math.floor((x + r) / s); gx++) {
      for (let gz = Math.floor((z - r) / s); gz <= Math.floor((z + r) / s); gz++) {
        const arr = this._grid.get(gx * 1000 + gz);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const o = arr[i];
          if (o[stampKey] !== stamp) {
            o[stampKey] = stamp;
            out.push(o);
          }
        }
      }
    }
    return out;
  }

  // (x,z) noktasında, y yüksekliğinden aşağıdaki en yüksek zemin
  groundAt(x, z, r, y) {
    let g = 0;
    const rr = r * 0.55;
    for (const o of this._near(x, z, r, this._bufGround, '_qsG')) {
      if (o.top > y + this.stepUp) continue;
      if (o.top <= g) continue;
      if (o.cyl) {
        const dx = x - o.x, dz = z - o.z;
        if (dx * dx + dz * dz <= (o.r + rr * 0.3) * (o.r + rr * 0.3)) g = o.top;
      } else if (x >= o.minX - rr && x <= o.maxX + rr && z >= o.minZ - rr && z <= o.maxZ + rr) {
        g = o.top;
      }
    }
    return g;
  }

  // Bir noktanın en üst yüzeyi (yerleştirme için)
  topAt(x, z) { return this.groundAt(x, z, 0.3, 1e6); }

  // Yatay çarpışma çözümü (pos: {x,z}), ayak yüksekliği y, boy h
  resolve(pos, r, y, h = 0.8) {
    let hit = false;
    for (let iter = 0; iter < 2; iter++) {
      for (const o of this._near(pos.x, pos.z, r + 0.5)) {
        if (o.top <= y + this.stepUp) continue;
        if (o.bottom >= y + h) continue;
        if (o.cyl) {
          const dx = pos.x - o.x, dz = pos.z - o.z;
          const d2 = dx * dx + dz * dz, m = o.r + r;
          if (d2 < m * m) {
            const d = Math.sqrt(d2) || 0.0001;
            pos.x = o.x + (dx / d) * m; pos.z = o.z + (dz / d) * m; hit = true;
          }
        } else {
          const cx = Math.max(o.minX, Math.min(pos.x, o.maxX));
          const cz = Math.max(o.minZ, Math.min(pos.z, o.maxZ));
          const dx = pos.x - cx, dz = pos.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              pos.x = cx + (dx / d) * r; pos.z = cz + (dz / d) * r;
            } else {
              // merkez kutunun içinde: en kısa eksenden dışarı it
              const pl = pos.x - o.minX, pr = o.maxX - pos.x, pb = pos.z - o.minZ, pf = o.maxZ - pos.z;
              const m = Math.min(pl, pr, pb, pf);
              if (m === pl) pos.x = o.minX - r; else if (m === pr) pos.x = o.maxX + r;
              else if (m === pb) pos.z = o.minZ - r; else pos.z = o.maxZ + r;
            }
            hit = true;
          }
        }
      }
    }
    const B = this.bounds;
    if (pos.x < B.minX) { pos.x = B.minX; hit = true; }
    if (pos.x > B.maxX) { pos.x = B.maxX; hit = true; }
    if (pos.z < B.minZ) { pos.z = B.minZ; hit = true; }
    if (pos.z > B.maxZ) { pos.z = B.maxZ; hit = true; }
    return hit;
  }

  // Tavan kontrolü (zıplarken kafa çarpması)
  ceilingAt(x, z, r, y) {
    let c = Infinity;
    for (const o of this._near(x, z, r)) {
      if (o.bottom <= y + 0.1) continue;
      if (o.cyl) continue;
      if (x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ) c = Math.min(c, o.bottom);
    }
    return c;
  }

  // Kedilerin otomatik kenar tutunma & tırmanma (ledge mantle) algılaması
  findLedge(x, z, yaw, y, r = 0.34) {
    const lx = x + Math.sin(yaw) * 0.52;
    const lz = z + Math.cos(yaw) * 0.52;
    let bestTop = -1;
    for (const o of this._near(lx, lz, r + 0.15)) {
      if (o.cyl) continue;
      if (o.top <= y + 0.12 || o.top > y + 0.95) continue;
      if (lx >= o.minX - 0.12 && lx <= o.maxX + 0.12 && lz >= o.minZ - 0.12 && lz <= o.maxZ + 0.12) {
        if (o.top > bestTop) bestTop = o.top;
      }
    }
    if (bestTop < 0) return null;
    // Üst yüzeyin kedi sığacak kadar boş olduğundan emin ol
    const blockedAbove = this.groundAt(lx, lz, r * 0.65, bestTop + 0.72) > bestTop + 0.18;
    if (blockedAbove) return null;
    return { top: bestTop, lx, lz };
  }

  // Duvar sıçraması (Wall-Jump) için yakındaki en yakın duvar normali
  findWall(x, z, r, y, h = 0.62) {
    let best = null;
    let bestD = r + 0.24;
    for (const o of this._near(x, z, r + 0.32)) {
      if (o.cyl) continue;
      if (o.top <= y + 0.65 || o.bottom >= y + h) continue;
      const cx = Math.max(o.minX, Math.min(x, o.maxX));
      const cz = Math.max(o.minZ, Math.min(z, o.maxZ));
      let dx = x - cx, dz = z - cz;
      let d = Math.hypot(dx, dz);
      if (d < 1e-5) {
        const pl = x - o.minX, pr = o.maxX - x, pb = z - o.minZ, pf = o.maxZ - z;
        const m = Math.min(pl, pr, pb, pf);
        if (m === pl) { dx = -1; dz = 0; }
        else if (m === pr) { dx = 1; dz = 0; }
        else if (m === pb) { dx = 0; dz = -1; }
        else { dx = 0; dz = 1; }
        d = 0;
      } else {
        dx /= d; dz /= d;
      }
      if (d < bestD) {
        bestD = d;
        best = { nx: dx, nz: dz, tag: o.tag || '' };
      }
    }
    return best;
  }
}
