// Kalıcı Kayıt & Kampüs Patileri İyilik Puanı Senkronizasyon Katmanı
import { STORAGE } from '../config.js';
import { isMobileDevice } from './rendererBackend.js';

const DEFAULT_SETTINGS = {
  quality: 'ultra',
  music: 0.55,
  sfx: 0.8,
  sens: 1.0,
  invertY: false,
  snow: true,
  ao: true,
  agx: true,
  cinematic: true,
  vibration: true,
  batterySaver: false
};

export class SaveStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    const isMob = isMobileDevice();
    const fallbackQuality = isMob ? 'medium' : 'ultra';
    const fallbackSaver = isMob;
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE.save) || '{}');
      const hasSavedQuality = Boolean(raw.settings && typeof raw.settings.quality === 'string');
      const settings = Object.assign({}, DEFAULT_SETTINGS, { quality: fallbackQuality, batterySaver: fallbackSaver }, raw.settings || {});
      if (!isMob && !raw.ultraMigrated && settings.quality === 'high') settings.quality = 'ultra';
      if (isMob && !hasSavedQuality) settings.quality = 'medium';
      let explicitSaver = null;
      try {
        const vibPref = localStorage.getItem('kampus_patileri_vibration');
        if (vibPref === '0') settings.vibration = false;
        else if (vibPref === '1') settings.vibration = true;
        const batPref = localStorage.getItem('kampus_patileri_battery_saver');
        if (batPref === '0') { settings.batterySaver = false; explicitSaver = false; }
        else if (batPref === '1') { settings.batterySaver = true; explicitSaver = true; }
      } catch { /* ignore */ }
      if (isMob && !raw.mobilePerfV51) {
        if (settings.quality === 'ultra' || settings.quality === 'high') settings.quality = 'medium';
        if (explicitSaver !== false) settings.batterySaver = true;
      }
      return {
        bestScore: raw.bestScore || 0,
        album: Array.isArray(raw.album) ? raw.album : [],
        ultraMigrated: true,
        mobilePerfV51: true,
        settings
      };
    } catch {
      const settings = Object.assign({}, DEFAULT_SETTINGS, { quality: fallbackQuality, batterySaver: fallbackSaver });
      try {
        if (localStorage.getItem('kampus_patileri_vibration') === '0') settings.vibration = false;
        const batPref = localStorage.getItem('kampus_patileri_battery_saver');
        if (batPref === '0') settings.batterySaver = false;
        else if (batPref === '1') settings.batterySaver = true;
      } catch { /* ignore */ }
      return {
        bestScore: 0,
        album: [],
        ultraMigrated: true,
        settings
      };
    }
  }

  write() {
    try { localStorage.setItem(STORAGE.save, JSON.stringify(this.data)); } catch { /* ignore */ }
  }

  getKindness() {
    try { return Math.max(0, parseInt(localStorage.getItem(STORAGE.kindness) || '0', 10) || 0); } catch { return 0; }
  }

  _notifyParent() {
    try {
      if (window.self !== window.top) {
        window.parent.postMessage({ type: 'kampus3d:score', kindness: this.getKindness() }, location.origin);
      }
    } catch { /* ignore */ }
  }

  addKindness(delta) {
    const next = this.getKindness() + Math.max(0, Math.round(delta));
    try { localStorage.setItem(STORAGE.kindness, String(next)); } catch { /* ignore */ }
    this._notifyParent();
    return next;
  }

  unlockCat(id) {
    if (this.data.album.includes(id)) return false;
    this.data.album.push(id);
    this.write();
    this._notifyParent();
    return true;
  }

  recordBest(score) {
    const isNew = score > (this.data.bestScore || 0);
    if (isNew) {
      this.data.bestScore = score;
      this.write();
      this._notifyParent();
    }
    return isNew;
  }

  updateSettings(patch) {
    Object.assign(this.data.settings, patch);
    if ('vibration' in patch) {
      try { localStorage.setItem('kampus_patileri_vibration', patch.vibration ? '1' : '0'); } catch { /* ignore */ }
    }
    if ('batterySaver' in patch) {
      try { localStorage.setItem('kampus_patileri_battery_saver', patch.batterySaver ? '1' : '0'); } catch { /* ignore */ }
    }
    this.write();
    if ('vibration' in patch || 'batterySaver' in patch) {
      try {
        if (window.self !== window.top) {
          window.parent.postMessage({
            type: 'kampus3d:settingsSync',
            batterySaver: Boolean(this.data.settings.batterySaver),
            vibration: this.data.settings.vibration !== false
          }, location.origin);
        }
      } catch { /* ignore */ }
    }
    return this.data.settings;
  }
}
