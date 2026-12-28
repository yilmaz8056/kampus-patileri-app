// Kalıcı Kayıt & Kampüs Patileri İyilik Puanı Senkronizasyon Katmanı
import { STORAGE } from '../config.js';

const DEFAULT_SETTINGS = {
  quality: 'ultra',
  music: 0.55,
  sfx: 0.8,
  sens: 1.0,
  invertY: false,
  snow: true,
  ao: true,
  agx: true
};

export class SaveStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE.save) || '{}');
      const settings = Object.assign({}, DEFAULT_SETTINGS, raw.settings || {});
      if (!raw.ultraMigrated && settings.quality === 'high') settings.quality = 'ultra';
      return {
        bestScore: raw.bestScore || 0,
        album: Array.isArray(raw.album) ? raw.album : [],
        ultraMigrated: true,
        settings
      };
    } catch {
      return {
        bestScore: 0,
        album: [],
        ultraMigrated: true,
        settings: Object.assign({}, DEFAULT_SETTINGS)
      };
    }
  }

  write() {
    try { localStorage.setItem(STORAGE.save, JSON.stringify(this.data)); } catch { /* ignore */ }
  }

  getKindness() {
    try { return Math.max(0, parseInt(localStorage.getItem(STORAGE.kindness) || '0', 10) || 0); } catch { return 0; }
  }

  addKindness(delta) {
    const next = this.getKindness() + Math.max(0, Math.round(delta));
    try { localStorage.setItem(STORAGE.kindness, String(next)); } catch { /* ignore */ }
    try {
      if (window.self !== window.top) {
        window.parent.postMessage({ type: 'kampus3d:score', kindness: next }, location.origin);
      }
    } catch { /* ignore */ }
    return next;
  }

  unlockCat(id) {
    if (this.data.album.includes(id)) return false;
    this.data.album.push(id);
    this.write();
    return true;
  }

  recordBest(score) {
    const isNew = score > (this.data.bestScore || 0);
    if (isNew) {
      this.data.bestScore = score;
      this.write();
    }
    return isNew;
  }

  updateSettings(patch) {
    Object.assign(this.data.settings, patch);
    this.write();
    return this.data.settings;
  }
}
