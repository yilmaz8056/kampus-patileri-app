'use strict';

if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii = 0) {
    const arr = Array.isArray(radii) ? radii : [radii];
    const tl = Math.max(0, Number(arr[0]) || 0);
    const tr = Math.max(0, Number(arr[1] ?? tl) || 0);
    const br = Math.max(0, Number(arr[2] ?? tl) || 0);
    const bl = Math.max(0, Number(arr[3] ?? tr) || 0);
    const lim = Math.min(Math.abs(w), Math.abs(h)) / 2;
    const r0 = Math.min(tl, lim), r1 = Math.min(tr, lim), r2 = Math.min(br, lim), r3 = Math.min(bl, lim);
    this.moveTo(x + r0, y);
    this.lineTo(x + w - r1, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r1);
    this.lineTo(x + w, y + h - r2);
    this.quadraticCurveTo(x + w, y + h, x + w - r2, y + h);
    this.lineTo(x + r3, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r3);
    this.lineTo(x, y + r0);
    this.quadraticCurveTo(x, y, x + r0, y);
    this.closePath();
    return this;
  };
}

// ---------------------------------------------------------------------------
// Sabitler ve başlangıç verileri
// ---------------------------------------------------------------------------
const STORAGE_KEYS = {
  animals: 'kampus_hayvanlari_v2',
  seedVersion: 'kampus_seed_version',
  guideProgress: 'kampus_guide_progress',
  haydutMed: 'kampus_haydut_med',
  buhayTasks: 'kampus_buhay_tasks',
  buhayLive: 'kampus_buhay_live',
  viewMode: 'kampus_view_mode',
  favorites: 'kampus_favorites',
  accent: 'kampus_accent',
  score: 'kampus_score',
  streak: 'kampus_streak',
  trophies: 'kampus_trophies',
  onboarding: 'kampus_onboarding_v1',
  volunteerName: 'kampus_volunteer_name',
  memorialHearts: 'kampus_memorial_hearts',
  theme: 'kampus-theme'
};

const REGION_KEYWORDS = {
  guney: ['güney'],
  hisar: ['anadolu hisarı', 'hisar'],
  ucaksavar: ['uçaksavar'],
  citler: ['çitler', 'stepler'],
  newhall: ['new hall', 'nh ', 'kb '],
  piramit: ['piramit'],
  kutuphane: ['kütüphane'],
  yemekhane: ['yemekhane', 'ef'],
  kareblok: ['kare blok', 'ruby'],
  kuzeypark: ['kuzey park', 'kuzey meydan'],
  ckapi: ['c kapı', 'kuzey giriş', 'eczane'],
  yurtlar: ['kuzey yurt', '3. kuzey', '1. ve 3.']
};

const CURRENT_SEED_VERSION = 'kampus_patileri_v15_all_campuses';
const LEGACY_DEMO_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const REMOVED_SEED_IDS = new Set([126]);
const FEED_POINTS = 10;
const VALID_TYPES = ['cat', 'dog', 'station'];

// Görsel yüklenemediğinde veya fotoğrafı olmayan canlar için sıcak markalı kedi yer tutucusu
const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300">' +
  '<defs>' +
  '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0%" stop-color="#fff7ed"/><stop offset="55%" stop-color="#ffedd5"/><stop offset="100%" stop-color="#fed7aa"/>' +
  '</linearGradient>' +
  '<radialGradient id="halo" cx="50%" cy="44%" r="42%">' +
  '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>' +
  '</radialGradient>' +
  '</defs>' +
  '<rect width="240" height="300" fill="url(#g)"/>' +
  '<rect width="240" height="300" fill="url(#halo)"/>' +
  '<g fill="#ea580c" opacity="0.12">' +
  '<circle cx="44" cy="48" r="10"/><circle cx="30" cy="36" r="5"/><circle cx="44" cy="29" r="5"/><circle cx="58" cy="36" r="5"/>' +
  '<circle cx="198" cy="244" r="11"/><circle cx="183" cy="231" r="5.5"/><circle cx="198" cy="224" r="5.5"/><circle cx="213" cy="231" r="5.5"/>' +
  '</g>' +
  '<g fill="#ea580c" opacity="0.28">' +
  '<path d="M72 115 L64 72 L100 96 Q120 88 140 96 L176 72 L168 115 Q182 134 176 162 Q168 196 120 200 Q72 196 64 162 Q58 134 72 115 Z"/>' +
  '</g>' +
  '<circle cx="101" cy="142" r="5" fill="#9a3412" opacity="0.6"/>' +
  '<circle cx="139" cy="142" r="5" fill="#9a3412" opacity="0.6"/>' +
  '<path d="M114 154 Q120 160 126 154" fill="none" stroke="#9a3412" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>' +
  '<text x="120" y="236" text-anchor="middle" font-family="Outfit, system-ui, sans-serif" font-size="13" font-weight="600" fill="#9a3412" opacity="0.58">Fotoğraf bekleniyor</text>' +
  '</svg>'
);

const TROPHIES = [
  { id: 'ilk_merhamet', title: 'İlk Merhamet', desc: '10 iyilik puanı kazan.', icon: 'fa-medal', tone: '' },
  { id: 'kampus_kahramani', title: 'Kampüs Kahramanı', desc: '50 puana ulaş.', icon: 'fa-medal', tone: '' },
  { id: 'koruyucu_melek', title: 'Koruyucu Melek', desc: 'Bir canın sorumluluğunu üstlen.', icon: 'fa-shield-halved', tone: 'purple' }
];

const DOG_GUIDE_URL = window.DOG_GUIDE_URL || 'https://docs.google.com/document/d/1-tlypJAa7JxlLRxes-ZK4iRYQuwn98E-M06FBEUfB1Q/edit';

const initialDogs = [
  { id: 201, type: 'dog', name: 'Çiroz', gender: 'Bilinmiyor', age: 'Bilinmiyor', location: 'Kuzey Kampüs', health: 'Belirtilmedi', vaccine: 'Belirtilmedi', neutered: 'Bilinmiyor', image: './images/dogs/ciroz.jpg', isAdoptable: false, contact: '', notes: 'Kuzey Kampüs\'te gün aşırı düzenli beslenir. Mama varken kedilere karşı agresifleşebilir; kızıp el çırparak dikkatini dağıtabilirsiniz.', treatmentUrl: DOG_GUIDE_URL },
  { id: 202, type: 'dog', name: 'Dost', gender: 'Bilinmiyor', age: 'Bilinmiyor', location: 'Kuzey Kampüs', health: 'Belirtilmedi', vaccine: 'Belirtilmedi', neutered: 'Bilinmiyor', image: './images/dogs/dost.jpg', isAdoptable: false, contact: '' },
  { id: 203, type: 'dog', name: 'Haydut', gender: 'Bilinmiyor', age: 'Bilinmiyor', location: 'Kuzey Kampüs', health: 'Günlük 1 adet Cosequin ilacı alıyor', vaccine: 'Belirtilmedi', neutered: 'Bilinmiyor', image: './images/dogs/haydut.jpg', isAdoptable: false, contact: '', notes: 'İlaç sadece Haydut\'a verilir: Depodan 1 adet Cosequin alınır, Çitler\'deki havanda ezilip yaş mamayla karıştırılarak verilir. Gün aşırı beslenir.', treatmentUrl: DOG_GUIDE_URL },
  { id: 204, type: 'dog', name: 'Medet', gender: 'Bilinmiyor', age: 'Bilinmiyor', location: 'Kuzey Kampüs', health: 'Belirtilmedi', vaccine: 'Belirtilmedi', neutered: 'Bilinmiyor', image: './images/dogs/medet.jpg', isAdoptable: false, contact: '', notes: 'Kuzey Kampüs\'te gün aşırı düzenli beslenir.', treatmentUrl: DOG_GUIDE_URL },
  { id: 205, type: 'dog', name: 'Zeytin', gender: 'Bilinmiyor', age: 'Bilinmiyor', location: 'Kuzey Kampüs', health: 'Belirtilmedi', vaccine: 'Belirtilmedi', neutered: 'Bilinmiyor', image: './images/dogs/zeytin.jpg', isAdoptable: false, contact: '', notes: 'Kampüs veya çevresinde olduğunda diğer köpeklerle birlikte beslenir.', treatmentUrl: DOG_GUIDE_URL }
];

const initialStations = [
  { id: 301, type: 'station', name: 'Kuzey Çit Mama & Depo', location: 'KB Binası Yanı Yeşillik Alan', stationState: 'Dolu ✅', image: './images/guide/kuzey_02.jpg' },
  { id: 302, type: 'station', name: 'KB - NH Arkası Besleme Noktası', location: 'Kuzey Kampüs - KB Otopark Yolu', stationState: 'Dolu ✅', image: './images/guide/kuzey_04.jpg' },
  { id: 303, type: 'station', name: 'NH Yokuş Köşesi Kedi Evi', location: 'Kuzey Kampüs - New Hall Yokuşu', stationState: 'Dolu ✅', image: './images/guide/kuzey_06.jpg' },
  { id: 304, type: 'station', name: 'Güney Çit Mama Kabı', location: 'Güney Kampüs - Güney Çit', stationState: 'Dolu ✅', image: './images/guide/guney_05.jpg' },
  { id: 305, type: 'station', name: 'Güney Meydan Mama Evi', location: 'Güney Kampüs - İşletme Merdivenleri Yanı', stationState: 'Dolu ✅', image: './images/guide/guney_08.jpg' },
  { id: 306, type: 'station', name: 'Erkek Yurdu Mama Evi', location: 'Güney Kampüs - Erkek Yurdu Arkası', stationState: 'Dolu ✅', image: './images/guide/guney_10.jpg' }
];

const campusCats = Array.isArray(window.CAMPUS_CATS) ? window.CAMPUS_CATS : [];
const initialData = [...campusCats, ...initialDogs, ...initialStations];

// ---------------------------------------------------------------------------
// PWA
// ---------------------------------------------------------------------------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;

  // Yeni service worker devreye girince sayfayı yeni sürümle yenile
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return; // ilk kurulumda yenileme yapma
    const addModal = document.getElementById('add-modal');
    const posterModal = document.getElementById('poster-modal');
    const busyInModal = (addModal && !addModal.hidden) || (posterModal && !posterModal.hidden);
    if (busyInModal || currentType === 'game') {
      // Kullanıcı form/afiş dolduruyorsa veya oyundaysa verisini kaybetmesin
      showToast('Yeni sürüm hazır. İşleminiz bitince sayfayı yenileyebilirsiniz.', '', 6000);
      return;
    }
    reloading = true;
    showToast('Yeni sürüm yükleniyor...', 'success', 1500);
    setTimeout(() => location.reload(), 900);
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(reg => {
        console.log('PWA sistemi devrede. Kapsam:', reg.scope);
        const checkForUpdate = () => reg.update().catch(() => {});
        // Uygulama arka plandan öne gelince ve düzenli aralıklarla yeni sürümü ara
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) checkForUpdate();
        });
        setInterval(checkForUpdate, 30 * 60 * 1000);
      })
      .catch(err => console.warn('PWA yüklenemedi:', err));
  });
}

// ---------------------------------------------------------------------------
// Durum
// ---------------------------------------------------------------------------
let animals = [];
let currentType = 'cat';
let lastCanlarTab = 'cat';
let currentViewMode = 'grid';
let favoriteIds = new Set();
let compareIds = new Set();
let lastRenderedList = [];
let weatherCache = null;
let potdOffset = 0;
let zoomGallery = [];
let zoomIndex = 0;
let detailGallery = [];
let detailGalleryIdx = 0;
let editingGallery = [];
let obStep = 0;
let posterAnimal = null;
let posterPhotoSrc = '';
let posterFormat = 'story';
let posterTheme = 'editorial';
let posterCropY = 0.25;
let posterCustomBadge = '';
let posterCustomContact = '';
let posterDebounceTimer = null;
let posterBlob = null;
let posterPreviewUrl = '';
let posterRenderSeq = 0;
let currentCatFilter = 'all';
let currentRegion = 'all';
let currentSort = 'featured';
let currentGuideCampus = 'kuzey';
let currentBuhayTab = 'calendar';
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let calSelectedDay = new Date().getDate();
let guideMapVisible = false;
let activeLeafletMap = null;
let deferredInstallPrompt = null;
let selectedIdClues = new Set();
let editingAnimalId = null;
let currentViewedAnimal = null;
let currentScore = 0;
let unlockedTrophies = [];

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = $('install-btn');
  if (btn) btn.hidden = false;
  if (currentType === 'system') renderAnimals();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  const btn = $('install-btn');
  if (btn) btn.hidden = true;
  showToast('Kampüs Patileri cihazınıza kuruldu! 🐾', 'success');
});

const $ = id => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
  initApp();
  setupEventListeners();
  try {
    if (!localStorage.getItem(STORAGE_KEYS.onboarding) && !getDeepLinkAnimalId()) {
      setTimeout(() => openOnboarding(0), 420);
    }
  } catch { /* ignore */ }
});

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(classes) {
  const i = document.createElement('i');
  i.className = classes;
  i.setAttribute('aria-hidden', 'true');
  return i;
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (e) {
    console.warn('Kayıtlı veri okunamadı:', key, e);
    return fallback;
  }
}

function isBatterySaverEnabled() {
  try {
    const raw = localStorage.getItem('kampus_patileri_battery_saver');
    if (raw === '1') return true;
    if (raw === '0') return false;
  } catch { /* ignore */ }
  return Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < 900);
}

function applyBatterySaverClass() {
  const on = isBatterySaverEnabled();
  document.body.classList.toggle('battery-saver', on);
  return on;
}

function postToGameIframe(payload) {
  const iframe = document.querySelector('.game-tab-iframe');
  if (iframe && iframe.contentWindow) {
    try {
      iframe.contentWindow.postMessage(payload, location.origin);
    } catch { /* ignore */ }
  }
}

function setBatterySaverEnabled(enabled) {
  const on = Boolean(enabled);
  try { localStorage.setItem('kampus_patileri_battery_saver', on ? '1' : '0'); } catch { /* ignore */ }
  try {
    const raw = JSON.parse(localStorage.getItem('kampus3d_save_v1') || '{}');
    raw.settings = Object.assign({}, raw.settings || {}, { batterySaver: on });
    localStorage.setItem('kampus3d_save_v1', JSON.stringify(raw));
  } catch { /* ignore */ }
  document.body.classList.toggle('battery-saver', on);
  postToGameIframe({ type: 'kampus3d:batterySaver', enabled: on });
}

function isVibrationEnabled() {
  try { return localStorage.getItem('kampus_patileri_vibration') !== '0'; } catch { return true; }
}

function setVibrationEnabled(enabled) {
  try { localStorage.setItem('kampus_patileri_vibration', enabled ? '1' : '0'); } catch { /* ignore */ }
  try {
    const raw = JSON.parse(localStorage.getItem('kampus3d_save_v1') || '{}');
    raw.settings = Object.assign({}, raw.settings || {}, { vibration: !!enabled });
    localStorage.setItem('kampus3d_save_v1', JSON.stringify(raw));
  } catch { /* ignore */ }
  if (!enabled && 'vibrate' in navigator) {
    try { navigator.vibrate(0); } catch { /* ignore */ }
  }
  postToGameIframe({ type: 'kampus3d:vibration', enabled: !!enabled });
}

function vibrate(pattern) {
  if (!isVibrationEnabled()) return;
  if ('vibrate' in navigator && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }
}

function normalizeText(value) {
  return String(value || '').toLocaleLowerCase('tr-TR').trim();
}

function safeHref(url, allowTel = false) {
  if (typeof url !== 'string') return '#';
  const t = url.trim();
  if (/^https:\/\//i.test(t)) return t;
  if (allowTel && /^tel:[+0-9\s-]+$/i.test(t)) return t;
  return '#';
}

function showToast(message, type = '', duration = 3200) {
  const container = $('toast-container');
  const toast = el('div', ('toast ' + type).trim());
  const ic = type === 'success'
    ? 'fa-solid fa-circle-check'
    : (type === 'error' ? 'fa-solid fa-circle-exclamation' : (type === 'trophy' ? 'fa-solid fa-trophy' : 'fa-solid fa-paw'));
  toast.append(icon(ic), el('span', '', message));
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('out');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* aşağıdaki yedek yönteme geç */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

function isUnneutered(animal) {
  const n = normalizeText(animal && animal.neutered);
  return n.includes('kısırlaştırılmadı') || /\b(değil|degil)\b/.test(n);
}

function foldTR(str) {
  return String(str || '')
    .replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanField(val) {
  const t = String(val || '').trim();
  return !t || /^(belirtilmedi|bilinmiyor)$/i.test(t) ? '' : t;
}

function matchesSearch(fields, rawQuery) {
  const q = normalizeText(rawQuery);
  const fq = foldTR(rawQuery);
  if (!q && !fq) return true;
  return fields.some(f => {
    if (!f) return false;
    return (q && normalizeText(f).includes(q)) || (fq && foldTR(f).includes(fq));
  });
}

// Dışarıdan gelen (senkronizasyon / eski kayıt) veriyi güvenli hale getirir
function sanitizeAnimal(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  if (!VALID_TYPES.includes(raw.type)) return null;
  const name = String(raw.name || '').trim();
  if (!name) return null;

  const str = v => (typeof v === 'string' ? v : '');
  const safeUrl = v => (typeof v === 'string' && /^https:\/\//i.test(v.trim()) ? v.trim() : '');
  const safeImageUrl = v => {
    if (typeof v !== 'string') return '';
    const t = v.trim();
    if (/^https:\/\//i.test(t)) return t;
    if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(t)) return t;
    if (/^\.\/images\/[a-z0-9/_-]+\.(?:jpe?g|png|webp)$/i.test(t)) return t;
    return '';
  };
  const image = safeImageUrl(raw.image);

  const animal = {
    id: Number.isFinite(Number(raw.id)) ? Number(raw.id) : Date.now() + index,
    type: raw.type,
    name,
    location: str(raw.location).trim(),
    image
  };
  if (Number.isFinite(raw.lastFed)) animal.lastFed = raw.lastFed;
  if (Number.isFinite(raw.lastSeen)) animal.lastSeen = raw.lastSeen;
  if (Array.isArray(raw.seenLog)) {
    animal.seenLog = raw.seenLog
      .filter(x => x && Number.isFinite(x.ts))
      .slice(0, 3)
      .map(x => ({ ts: x.ts, note: str(x.note).trim().slice(0, 120) }));
  }
  if (Array.isArray(raw.gallery)) {
    const cleanGal = raw.gallery.map(safeImageUrl).filter(Boolean).slice(0, 5);
    if (cleanGal.length) animal.gallery = cleanGal;
  }

  if (animal.type === 'station') {
    animal.stationState = str(raw.stationState) || 'Dolu ✅';
  } else {
    animal.gender = str(raw.gender).trim() || 'Bilinmiyor';
    animal.age = str(raw.age);
    animal.health = str(raw.health);
    animal.vaccine = str(raw.vaccine);
    animal.neutered = str(raw.neutered) || 'Bilinmiyor';
    animal.isAdoptable = raw.isAdoptable === true;
    animal.contact = str(raw.contact);
    animal.isSOS = raw.isSOS === true;
    if (raw.vaccineMissing === true) animal.vaccineMissing = true;
    if (raw.inTreatment === true) animal.inTreatment = true;
    animal.traits = Array.isArray(raw.traits) ? raw.traits.filter(t => typeof t === 'string') : [];
    if (typeof raw.notes === 'string' && raw.notes.trim()) animal.notes = raw.notes.trim();
    if (typeof raw.status === 'string' && raw.status.trim()) animal.status = raw.status.trim();
    if (typeof raw.guardian === 'string' && raw.guardian.trim()) animal.guardian = raw.guardian.trim();
    const treatmentUrl = safeUrl(raw.treatmentUrl);
    const receiptUrl = safeUrl(raw.receiptUrl);
    const photoFolderUrl = safeUrl(raw.photoFolderUrl);
    if (treatmentUrl) animal.treatmentUrl = treatmentUrl;
    if (receiptUrl) animal.receiptUrl = receiptUrl;
    if (photoFolderUrl) animal.photoFolderUrl = photoFolderUrl;
  }
  return animal;
}

function sanitizeList(list) {
  const seen = new Set();
  return list.map(sanitizeAnimal).filter(a => {
    if (!a || seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Başlatma / kalıcılık
// ---------------------------------------------------------------------------
function getAnimalShareUrl(animal) {
  const base = location.href.split('#')[0].split('?')[0];
  return `${base}#can=${encodeURIComponent(animal.id)}`;
}

function getDeepLinkAnimalId() {
  const hash = location.hash || '';
  const m = hash.match(/^#(?:can|id)=([^&]+)/i);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  }
  try {
    const q = new URLSearchParams(location.search).get('can') || new URLSearchParams(location.search).get('id');
    if (q) return q;
  } catch (e) { /* önemsiz */ }
  return null;
}

function openAnimalFromUrl() {
  const targetId = getDeepLinkAnimalId();
  if (!targetId) return false;
  const found = animals.find(a => String(a.id) === String(targetId));
  if (!found) return false;
  setTab(found.type);
  openDetailModal(found);
  return true;
}

function applyAccent(accent) {
  const valid = ['orange', 'navy', 'forest', 'lavender'].includes(accent) ? accent : 'orange';
  if (valid === 'orange') document.documentElement.removeAttribute('data-accent');
  else document.documentElement.setAttribute('data-accent', valid);
  try { localStorage.setItem(STORAGE_KEYS.accent, valid); } catch (e) { /* önemsiz */ }
}

function launchCelebration() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = el('div', 'confetti-layer');
  const symbols = ['🐾', '✨', '🎉', '🧡', '💛', '💚'];
  for (let i = 0; i < 22; i++) {
    const piece = el('span', 'confetti-piece', symbols[i % symbols.length]);
    piece.style.left = Math.round(Math.random() * 94 + 3) + '%';
    piece.style.animationDelay = (Math.random() * 0.45).toFixed(2) + 's';
    piece.style.animationDuration = (1.2 + Math.random() * 0.6).toFixed(2) + 's';
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2100);
}

function toggleFavorite(animalId) {
  const id = Number(animalId);
  if (favoriteIds.has(id)) {
    favoriteIds.delete(id);
  } else {
    favoriteIds.add(id);
    vibrate(25);
  }
  try { localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(Array.from(favoriteIds))); } catch (e) { /* önemsiz */ }
  renderAnimals();
  if (currentViewedAnimal && currentViewedAnimal.id === id) {
    syncModalFavBtn(id);
  }
}

function syncModalFavBtn(animalId) {
  const btn = $('m-fav-btn');
  if (!btn) return;
  const isFav = favoriteIds.has(Number(animalId));
  btn.classList.toggle('active', isFav);
  btn.textContent = '';
  btn.appendChild(icon(isFav ? 'fa-solid fa-heart' : 'fa-regular fa-heart'));
  btn.setAttribute('aria-label', isFav ? 'Favorilerden çıkar' : 'Favorilere ekle');
}

function initApp() {
  syncThemeIcon();
  try {
    applyAccent(localStorage.getItem(STORAGE_KEYS.accent) || 'orange');
    currentViewMode = localStorage.getItem(STORAGE_KEYS.viewMode) === 'list' ? 'list' : 'grid';
    const savedFavs = readJSON(STORAGE_KEYS.favorites, []);
    favoriteIds = new Set(Array.isArray(savedFavs) ? savedFavs.map(Number) : []);
  } catch (e) { currentViewMode = 'grid'; }
  syncViewToggle();

  let savedScore = NaN;
  try { savedScore = parseInt(localStorage.getItem(STORAGE_KEYS.score), 10); } catch { /* ignore */ }
  currentScore = Number.isFinite(savedScore) ? savedScore : 0;
  renderScore(false);

  const savedTrophies = readJSON(STORAGE_KEYS.trophies, []);
  unlockedTrophies = Array.isArray(savedTrophies) ? savedTrophies : [];

  // Daha önce Google Sheets'ten canlı güncellenmiş BUHAY verisi varsa uygula
  const liveBuhay = readJSON(STORAGE_KEYS.buhayLive, null);
  if (liveBuhay && typeof liveBuhay === 'object' && window.BUHAY_DATA) {
    window.BUHAY_DATA = { ...window.BUHAY_DATA, ...liveBuhay };
  }

  const stored = readJSON(STORAGE_KEYS.animals, null);
  if (Array.isArray(stored)) {
    animals = sanitizeList(stored);
    // Önceki sürümden kalan tarayıcılara kampüs kedileri, köpekleri, aşı/tedavi ve istasyon güncellemelerini bir kez uygula
    let savedSeedVer = null;
    try { savedSeedVer = localStorage.getItem(STORAGE_KEYS.seedVersion); } catch { /* ignore */ }
    if (savedSeedVer !== CURRENT_SEED_VERSION) {
      const dogSeedById = new Map(initialDogs.map(d => [d.id, d]));
      const catSeedById = new Map(campusCats.map(c => [c.id, c]));
      const preserved = animals
        .filter(a => !(LEGACY_DEMO_IDS.has(a.id) && /^https:\/\/images\.unsplash\.com\//.test(a.image || '')))
        .filter(a => !REMOVED_SEED_IDS.has(a.id))
        .map(a => {
          if (a.id === 111) return { ...a, isSOS: true };
          const catSeed = catSeedById.get(a.id);
          if (catSeed && a.type === 'cat') {
            const next = { ...a };
            if ((!a.vaccine || a.vaccine === 'Belirtilmedi') && catSeed.vaccine && catSeed.vaccine !== 'Belirtilmedi') {
              next.vaccine = catSeed.vaccine;
            }
            if (catSeed.vaccineMissing) next.vaccineMissing = true;
            if (catSeed.inTreatment) next.inTreatment = true;
            if (catSeed.neutered && catSeed.neutered.includes('—') && !String(a.neutered || '').includes('—')) {
              next.neutered = catSeed.neutered;
            }
            if ((!a.health || a.health === 'Belirtilmedi') && catSeed.health && catSeed.health !== 'Belirtilmedi') {
              next.health = catSeed.health;
            }
            if (catSeed.isAdoptable && !a.isAdoptable) {
              next.isAdoptable = true;
              if (!a.contact && catSeed.contact) next.contact = catSeed.contact;
            }
            return next;
          }
          const dogSeed = dogSeedById.get(a.id);
          if (dogSeed && a.type === 'dog') {
            return {
              ...a,
              location: a.location === 'Kampüs' ? dogSeed.location : a.location,
              health: (!a.health || a.health === 'Belirtilmedi') ? dogSeed.health : a.health,
              notes: a.notes || dogSeed.notes,
              treatmentUrl: a.treatmentUrl || dogSeed.treatmentUrl
            };
          }
          return a;
        });
      const existingKeys = new Set(preserved.map(a => `${a.type}:${normalizeText(a.name)}`));
      const existingIds = new Set(preserved.map(a => a.id));
      const additions = sanitizeList(initialData).filter(item =>
        !existingIds.has(item.id) && !existingKeys.has(`${item.type}:${normalizeText(item.name)}`)
      );
      animals = [...additions, ...preserved];
      saveData(false);
      try { localStorage.setItem(STORAGE_KEYS.seedVersion, CURRENT_SEED_VERSION); } catch (e) { /* önemsiz */ }
    }
  } else {
    animals = sanitizeList(JSON.parse(JSON.stringify(initialData)));
    saveData(false);
    try { localStorage.setItem(STORAGE_KEYS.seedVersion, CURRENT_SEED_VERSION); } catch (e) { /* önemsiz */ }
  }

  if (!openAnimalFromUrl()) {
    setTab(currentType);
  }
}

function saveData(withFeedback = true) {
  try {
    localStorage.setItem(STORAGE_KEYS.animals, JSON.stringify(animals));
    if (withFeedback) vibrate(50);
    checkTrophies();
    return true;
  } catch (e) {
    showToast('Kayıt başarısız! Depolama alanı dolmuş olabilir. (' + e.name + ')', 'error', 5000);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Puan, seri (streak) ve kupalar
// ---------------------------------------------------------------------------
function getDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getStreakCount() {
  const st = readJSON(STORAGE_KEYS.streak, null);
  if (!st || !st.lastDay || !st.count) return 0;
  const todayKey = getDayKey();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yestKey = getDayKey(yest);
  return (st.lastDay === todayKey || st.lastDay === yestKey) ? Number(st.count) || 0 : 0;
}

function recordDailyActivity() {
  const todayKey = getDayKey();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yestKey = getDayKey(yest);
  const st = readJSON(STORAGE_KEYS.streak, { count: 0, lastDay: '' });
  if (st.lastDay === todayKey) return st.count || 1;
  const nextCount = st.lastDay === yestKey ? (Number(st.count) || 0) + 1 : 1;
  try {
    localStorage.setItem(STORAGE_KEYS.streak, JSON.stringify({ count: nextCount, lastDay: todayKey }));
  } catch { /* ignore */ }
  renderScore(false);
  return nextCount;
}

function renderScore(animate = true) {
  const scoreEl = $('user-score');
  const streak = getStreakCount();
  scoreEl.textContent = '';
  scoreEl.append(icon('fa-solid fa-gem'), ` ${currentScore}`, el('span', 'score-unit', ' Puan'));
  if (streak >= 1) {
    scoreEl.append(el('span', 'streak-inline', ` 🔥${streak}`));
  }
  scoreEl.title = streak >= 1 ? `İyilik puanınız • ${streak} günlük gönüllü serisi` : 'İyilik puanınız';
  if (animate) {
    scoreEl.classList.add('bump');
    setTimeout(() => scoreEl.classList.remove('bump'), 300);
  }
}

function updateScore(points) {
  currentScore += points;
  try { localStorage.setItem(STORAGE_KEYS.score, String(currentScore)); } catch (e) { /* önemsiz */ }
  renderScore(true);
  checkTrophies();
}

function checkTrophies() {
  const unlockedNow = [];
  const unlock = id => {
    if (!unlockedTrophies.includes(id)) {
      unlockedTrophies.push(id);
      unlockedNow.push(TROPHIES.find(t => t.id === id).title);
    }
  };

  if (currentScore >= 10) unlock('ilk_merhamet');
  if (currentScore >= 50) unlock('kampus_kahramani');
  if (animals.some(a => a.guardian)) unlock('koruyucu_melek');

  if (unlockedNow.length) {
    try { localStorage.setItem(STORAGE_KEYS.trophies, JSON.stringify(unlockedTrophies)); } catch (e) { /* önemsiz */ }
    vibrate([200, 100, 200]);
    launchCelebration();
    showToast('🏆 Yeni kupa: ' + unlockedNow.join(', '), 'trophy', 4500);
    if (currentType === 'system') renderAnimals();
  }
}

// ---------------------------------------------------------------------------
// Zaman
// ---------------------------------------------------------------------------
function timeAgo(date) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const units = [
    [31536000, 'yıl'], [2592000, 'ay'], [86400, 'gün'], [3600, 'saat'], [60, 'dakika']
  ];
  for (const [size, label] of units) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${label} önce`;
  }
  return 'Şimdi';
}

// ---------------------------------------------------------------------------
// Listeleme
// ---------------------------------------------------------------------------
function matchesTab(animal) {
  if (currentType === 'adopt') return animal.isAdoptable === true;
  return animal.type === currentType;
}

function getCatCampus(animal) {
  const loc = normalizeText(animal.location);
  if (loc.includes('güney')) return 'guney';
  if (loc.includes('anadolu hisarı') || loc.includes('hisar')) return 'hisar';
  if (loc.includes('uçaksavar')) return 'ucaksavar';
  return 'kuzey';
}

function renderCampusStrip(allCats) {
  const strip = $('campus-strip');
  if (currentType !== 'cat') {
    strip.hidden = true;
    strip.textContent = '';
    return;
  }
  const counts = { kuzey: 0, guney: 0, hisar: 0, ucaksavar: 0 };
  allCats.forEach(c => { counts[getCatCampus(c)]++; });

  strip.hidden = false;
  strip.textContent = '';
  [
    ['kuzey', 'Kuzey'],
    ['guney', 'Güney'],
    ['hisar', 'A. Hisarı'],
    ['ucaksavar', 'Uçaksavar']
  ].forEach(([id, label]) => {
    const btn = el('button', 'campus-pill' + (currentRegion === id ? ' active' : ''));
    btn.type = 'button';
    btn.dataset.campus = id;
    btn.append(el('span', '', label), el('span', 'cp-count', String(counts[id])));
    btn.addEventListener('click', () => {
      currentRegion = currentRegion === id ? 'all' : id;
      renderAnimals();
    });
    strip.appendChild(btn);
  });
}

function getMemorialHearts(id) {
  const map = readJSON(STORAGE_KEYS.memorialHearts, {});
  return Number(map[String(id)]) || 0;
}

function addMemorialHeart(id) {
  const map = readJSON(STORAGE_KEYS.memorialHearts, {});
  const next = (Number(map[String(id)]) || 0) + 1;
  map[String(id)] = next;
  try { localStorage.setItem(STORAGE_KEYS.memorialHearts, JSON.stringify(map)); } catch { /* ignore */ }
  return next;
}

function downloadIcsReminder(filename, summary, description, rrule = 'FREQ=WEEKLY;INTERVAL=1') {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0);
  const end = new Date(start.getTime() + 45 * 60000);
  const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const uid = `kampus-patileri-${Date.now()}@buhay`;
  const esc = s => String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kampus Patileri//BUHAY//TR',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${fmt(now)}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `RRULE:${rrule}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Takvim hatırlatıcısı (.ics) indirildi! 📅', 'success');
}

async function generateVolunteerCard() {
  let savedName = '';
  try { savedName = localStorage.getItem(STORAGE_KEYS.volunteerName) || ''; } catch { /* ignore */ }
  const name = window.prompt('Gönüllü kartında görünecek adınız / takma adınız:', savedName);
  if (name === null) return;
  const cleanName = name.trim().slice(0, 28) || 'BUHAY Gönüllüsü';
  try { localStorage.setItem(STORAGE_KEYS.volunteerName, cleanName); } catch { /* ignore */ }

  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.55, '#1e293b');
  bg.addColorStop(1, '#9a3412');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Dekoratif ışık halesi
  const glow = ctx.createRadialGradient(W / 2, 340, 40, W / 2, 340, 420);
  glow.addColorStop(0, 'rgba(255, 140, 66, 0.34)');
  glow.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Ana cam kart
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(72, 96, W - 144, H - 192, 48);
  ctx.fill();
  ctx.stroke();

  // Resmi BUHAY logosu
  const logoImg = await new Promise(resolve => {
    const im = new Image();
    let done = false;
    const finish = v => { if (done) return; done = true; clearTimeout(t); resolve(v); };
    const t = setTimeout(() => finish(null), 5000);
    im.onload = () => finish(im);
    im.onerror = () => finish(null);
    im.src = './icon-logo.png?v=21.1';
  });
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 290, 124, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2, 290, 116, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, W / 2 - 116, 290 - 116, 232, 232);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fed7aa';
  ctx.font = '700 26px Outfit, system-ui, sans-serif';
  ctx.fillText('BOĞAZİÇİ HAYVAN HAKLARI TOPLULUĞU', W / 2, 476);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 68px Outfit, system-ui, sans-serif';
  ctx.fillText(cleanName, W / 2, 575, W - 200);

  const levelName = currentScore >= 150 ? '👑 Efsane Koruyucu' : (currentScore >= 50 ? '🦸 Kampüs Kahramanı' : (currentScore >= 10 ? '🐾 Pati Dostu' : '🌱 Yeni Gönüllü'));
  ctx.font = '700 34px Outfit, system-ui, sans-serif';
  const lvlW = Math.min(W - 220, ctx.measureText(levelName).width + 80);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.roundRect((W - lvlW) / 2, 616, lvlW, 74, 37);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(levelName, W / 2, 665, lvlW - 36);

  // 3 istatistik kutusu
  const streak = getStreakCount();
  const fedTodayCount = animals.filter(a => isFedToday(a)).length;
  const stats = [
    ['İYİLİK PUANI', String(currentScore)],
    ['GÖNÜLLÜ SERİSİ', streak ? `🔥 ${streak} Gün` : 'Başladı'],
    ['BUGÜN KATKI', `${fedTodayCount} Can`]
  ];
  const bw = 276, bh = 160, gap = 22;
  const startX = (W - (bw * 3 + gap * 2)) / 2;
  stats.forEach(([lbl, val], i) => {
    const bx = startX + i * (bw + gap);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, 754, bw, bh, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '700 22px Outfit, system-ui, sans-serif';
    ctx.fillText(lbl, bx + bw / 2, 808);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px Outfit, system-ui, sans-serif';
    ctx.fillText(val, bx + bw / 2, 878, bw - 28);
  });

  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.font = '500 30px Outfit, system-ui, sans-serif';
  ctx.fillText('“Kampüsteki her can bizimle güvende.”', W / 2, 1028);

  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 26px Outfit, system-ui, sans-serif';
  ctx.fillText('Kampüs Patileri  •  BUHAY  •  @bogazicihayvan', W / 2, 1168);

  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (!blob) return;
  const file = new File([blob], 'buhay-gonullu-karti.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'BUHAY Gönüllü Kartım' });
      return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('BUHAY Gönüllü Kartınız indirildi! 🪪', 'success');
}

function renderFilterBar() {
  const bar = $('filter-bar');
  const toolbar = $('cat-toolbar');
  if (currentType !== 'cat') {
    if (toolbar) toolbar.hidden = true;
    $('campus-strip').hidden = true;
    return;
  }

  if (toolbar) toolbar.hidden = false;
  $('region-select').value = currentRegion;

  const allCats = animals.filter(a => a.type === 'cat');
  renderCampusStrip(allCats);

  // Aktif filtre sayacını Filtrele butonunda göster
  const activeCount = (currentCatFilter !== 'all' ? 1 : 0) + (currentRegion !== 'all' ? 1 : 0) + (currentSort !== 'featured' ? 1 : 0);
  const sortSel = $('sort-select');
  if (sortSel) sortSel.value = currentSort;
  const fBtn = $('open-filters-btn');
  const fLabel = $('filter-btn-label');
  if (fBtn && fLabel) {
    fBtn.classList.toggle('has-filters', activeCount > 0);
    fLabel.textContent = activeCount > 0 ? `Filtrele (${activeCount})` : 'Filtrele';
  }

  const isInactive = a => a.status === 'Sahiplenildi' || a.status === 'Aramızdan Ayrıldı';
  const defs = [
    ['all', 'Tümü', allCats.length, ''],
    ['fav', 'Favorilerim', allCats.filter(a => favoriteIds.has(a.id)).length, 'fa-solid fa-heart'],
    ['fedToday', 'Bugün Beslenenler', allCats.filter(a => isFedToday(a)).length, 'fa-solid fa-bowl-food'],
    ['campus', 'Kampüste', allCats.filter(a => !isInactive(a)).length, 'fa-solid fa-paw'],
    ['sos', 'Kayıp / SOS', allCats.filter(a => a.isSOS).length, 'fa-solid fa-triangle-exclamation'],
    ['inTreatment', 'Tedavide', allCats.filter(a => a.inTreatment).length, 'fa-solid fa-stethoscope'],
    ['vaxMissing', 'Aşısı Eksik', allCats.filter(a => a.vaccineMissing).length, 'fa-solid fa-syringe'],
    ['unneutered', 'Kısır Değil', allCats.filter(a => isUnneutered(a)).length, 'fa-solid fa-scissors'],
    ['treatment', 'Tedavi Kaydı', allCats.filter(a => a.treatmentUrl).length, 'fa-solid fa-file-medical'],
    ['adopted', 'Sahiplenildi', allCats.filter(a => a.status === 'Sahiplenildi').length, 'fa-solid fa-house-circle-check'],
    ['memorial', 'Anısına', allCats.filter(a => a.status === 'Aramızdan Ayrıldı').length, 'fa-solid fa-feather']
  ].filter(([id, , count], idx) => idx === 0 || count > 0 || id === currentCatFilter);

  bar.textContent = '';
  defs.forEach(([id, label, count, ic]) => {
    const btn = el('button', 'filter-chip' + (currentCatFilter === id ? ' active' : ''));
    btn.type = 'button';
    if (ic) btn.append(icon(ic), ' ');
    btn.append(`${label} (${count})`);
    btn.addEventListener('click', () => {
      currentCatFilter = id;
      renderAnimals();
    });
    bar.appendChild(btn);
  });
}

function matchesCatFilter(animal) {
  if (currentType !== 'cat' || currentCatFilter === 'all') return true;
  if (currentCatFilter === 'fav') return favoriteIds.has(animal.id);
  if (currentCatFilter === 'fedToday') return isFedToday(animal);
  if (currentCatFilter === 'campus') return animal.status !== 'Sahiplenildi' && animal.status !== 'Aramızdan Ayrıldı';
  if (currentCatFilter === 'sos') return animal.isSOS === true;
  if (currentCatFilter === 'inTreatment') return animal.inTreatment === true;
  if (currentCatFilter === 'vaxMissing') return animal.vaccineMissing === true;
  if (currentCatFilter === 'unneutered') return isUnneutered(animal);
  if (currentCatFilter === 'treatment') return !!animal.treatmentUrl;
  if (currentCatFilter === 'adopted') return animal.status === 'Sahiplenildi';
  if (currentCatFilter === 'memorial') return animal.status === 'Aramızdan Ayrıldı';
  return true;
}

function renderGameTab(grid) {
  grid.textContent = '';
  const save3d = readJSON('kampus3d_save_v1', {}) || {};
  const albumN = Array.isArray(save3d.album) ? save3d.album.length : 0;
  const best = save3d.bestScore || 0;
  const gameUrl = location.protocol === 'file:' ? 'http://127.0.0.1:4173/?v=81.0' : './oyun-3d/index.html?v=81.0';

  const shell = el('div', 'game-tab-shell');
  const bar = el('div', 'game-tab-bar');

  const meta = el('div', 'game-tab-meta');
  const badge = el('div', 'game-tab-badge');
  badge.append(icon('fa-solid fa-gamepad'));
  const titleBox = el('div', 'game-tab-title');
  titleBox.append(
    el('h2', '', 'Kampüs Patileri 3D • Boğaziçi'),
    el('p', '', 'R: Hava • M: Radyo • C: Kamera • Q: Miyav • P: Fotoğraf • İyilik puanı otomatik senkronize')
  );
  meta.append(badge, titleBox);

  const actions = el('div', 'game-tab-actions');
  const bestChip = el('span', 'game-tab-chip');
  bestChip.id = 'game-best-chip';
  bestChip.append(icon('fa-solid fa-trophy'), ` En İyi: ${best.toLocaleString('tr-TR')}`);
  const albChip = el('span', 'game-tab-chip');
  albChip.id = 'game-album-chip';
  albChip.append(icon('fa-solid fa-paw'), ` Albüm: ${albumN}/12`);

  const stage = el('div', 'game-tab-stage');
  const iframe = document.createElement('iframe');
  iframe.className = 'game-tab-iframe';
  iframe.src = gameUrl;
  iframe.title = 'Kampüs Patileri 3D';
  iframe.setAttribute('allow', 'fullscreen; autoplay');
  iframe.allowFullscreen = true;
  stage.appendChild(iframe);

  const fsBtn = el('button', 'game-tab-btn game-tab-btn-primary');
  fsBtn.type = 'button';
  fsBtn.append(icon('fa-solid fa-expand'), ' Tam Ekran');
  fsBtn.addEventListener('click', () => {
    if (stage.requestFullscreen) {
      stage.requestFullscreen().catch(() => window.open(gameUrl, '_blank', 'noopener'));
    } else {
      window.open(gameUrl, '_blank', 'noopener');
    }
  });

  const openLink = el('a', 'game-tab-btn');
  openLink.href = gameUrl;
  openLink.target = '_blank';
  openLink.rel = 'noopener';
  openLink.append(icon('fa-solid fa-up-right-from-square'), ' Yeni Sekme');

  const saverBtn = el('button', 'game-tab-btn game-tab-saver-btn' + (isBatterySaverEnabled() ? ' active' : ''));
  saverBtn.type = 'button';
  saverBtn.id = 'game-tab-saver-btn';
  const syncSaverBtn = () => {
    const on = isBatterySaverEnabled();
    saverBtn.classList.toggle('active', on);
    saverBtn.textContent = '';
    saverBtn.append(icon(on ? 'fa-solid fa-leaf' : 'fa-solid fa-bolt'), on ? ' Pil Tasarrufu' : ' Yüksek');
    saverBtn.setAttribute('aria-pressed', String(on));
    saverBtn.title = on ? 'Pil Tasarrufu açık (30 FPS, serin çalışma)' : 'Yüksek mod (daha yüksek grafik & şarj kullanımı)';
  };
  syncSaverBtn();
  saverBtn.addEventListener('click', () => {
    const next = !isBatterySaverEnabled();
    setBatterySaverEnabled(next);
    syncSaverBtn();
    vibrate(15);
    showToast(next ? 'Pil Tasarrufu açıldı (30 FPS • Serin mod).' : 'Pil Tasarrufu kapatıldı.', 'success', 2000);
  });

  actions.append(bestChip, albChip, saverBtn, fsBtn, openLink);
  bar.append(meta, actions);
  shell.append(bar, stage);
  grid.appendChild(shell);
}

function createPetOfTheDayCard() {
  const pool = animals.filter(a => a.type === 'cat' && a.image && a.status !== 'Aramızdan Ayrıldı');
  if (!pool.length) return null;
  const now = new Date();
  const daySeed = now.getFullYear() * 1000 + Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const pet = pool[(daySeed + potdOffset) % pool.length];

  const card = el('div', 'potd-card');
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  const img = document.createElement('img');
  img.className = 'potd-img';
  img.src = pet.image;
  img.alt = pet.name;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });

  const body = el('div', 'potd-body');
  const kicker = el('div', 'potd-kicker');
  kicker.append(icon('fa-solid fa-star'), potdOffset ? ' Sürpriz Kampüs Patisi' : ' Günün Kampüs Patisi');
  const potdLoc = el('p');
  potdLoc.append(icon('fa-solid fa-location-dot'), el('span', '', `${pet.location || 'Kampüs'}${pet.notes ? ' • ' + pet.notes : ''}`));
  body.append(kicker, el('h3', '', pet.name), potdLoc);

  const shuffleBtn = el('button', 'potd-shuffle');
  shuffleBtn.type = 'button';
  shuffleBtn.title = 'Sürpriz başka bir pati göster';
  shuffleBtn.setAttribute('aria-label', 'Sürpriz başka bir pati göster');
  shuffleBtn.appendChild(icon('fa-solid fa-dice'));
  shuffleBtn.addEventListener('click', e => {
    e.stopPropagation();
    potdOffset = (potdOffset + Math.floor(Math.random() * (pool.length - 1)) + 1) % pool.length;
    vibrate(20);
    renderAnimals();
  });

  card.append(img, body, shuffleBtn);
  card.addEventListener('click', () => openDetailModal(pet));
  card.addEventListener('keydown', e => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetailModal(pet); }
  });
  return card;
}

function matchesRegion(animal) {
  if (currentType !== 'cat' || currentRegion === 'all') return true;
  if (currentRegion === 'kuzey') return getCatCampus(animal) === 'kuzey';
  const kws = REGION_KEYWORDS[currentRegion];
  if (!kws) return true;
  const loc = normalizeText(animal.location);
  return kws.some(kw => loc.includes(kw));
}

function isFedToday(animal) {
  return !!(animal.lastFed && new Date(animal.lastFed).toDateString() === new Date().toDateString());
}

function hasMedication(animal) {
  if (animal.type === 'station') return false;
  const h = normalizeText(animal.health);
  return animal.id === 203 || h.includes('cosequin') || h.includes('ilaç');
}

function getHaydutMedState() {
  const today = new Date().toDateString();
  const saved = readJSON(STORAGE_KEYS.haydutMed, null);
  if (saved && saved.date === today) return saved;
  return { date: today, given: false, time: '', by: '', rewarded: false };
}

function saveHaydutMedState(state) {
  try { localStorage.setItem(STORAGE_KEYS.haydutMed, JSON.stringify(state)); } catch (e) { /* önemsiz */ }
}

function createVetDisclaimer(customText) {
  const box = el('div', 'vet-disclaimer');
  box.setAttribute('role', 'note');
  box.append(
    icon('fa-solid fa-triangle-exclamation'),
    el('span', '', customText || 'Veteriner Sorumluluk Reddi: Buradaki bilgiler yalnızca genel gönüllü bilgilendirmesi amaçlıdır ve veteriner hekim teşhis veya tedavisinin yerine geçmez. Acil durumlarda mutlaka yetkili bir veteriner hekime başvurun.')
  );
  return box;
}

function createHaydutMedCard() {
  const state = getHaydutMedState();
  const card = el('section', 'med-tracker-card' + (state.given ? ' given' : ''));

  const top = el('div', 'med-tracker-top');
  const title = el('div', 'med-tracker-title');
  title.append(
    icon(state.given ? 'fa-solid fa-circle-check' : 'fa-solid fa-pills'),
    state.given ? " Haydut'un Bugünkü Cosequin İlacı Verildi" : " Haydut İlaç Takibi (Günlük 1 Cosequin)"
  );
  top.appendChild(title);

  const desc = el('p', 'med-tracker-desc', state.given
    ? `Bugün saat ${state.time}${state.by ? ` (${state.by})` : ''} itibarıyla verildi. Aynı gün tekrar vermeyin.`
    : "Depodan 1 adet Cosequin alınır, Çitler'deki havanda ezilip yaş mamayla karıştırılarak sadece Haydut'a verilir."
  );

  const actions = el('div', 'med-tracker-actions');
  const icsBtn = el('button', 'guide-reset-btn');
  icsBtn.type = 'button';
  icsBtn.append(icon('fa-solid fa-calendar-plus'), ' Takvime Ekle');
  icsBtn.addEventListener('click', () => {
    downloadIcsReminder(
      'haydut-cosequin-hatirlatici.ics',
      "Haydut Günlük Cosequin İlacı (BUHAY)",
      "Depodan 1 adet Cosequin alıp Çitler'deki havanda ezerek yaş mamayla Haydut'a verin.",
      'FREQ=DAILY;INTERVAL=1'
    );
  });
  if (state.given) {
    const undoBtn = el('button', 'guide-reset-btn');
    undoBtn.type = 'button';
    undoBtn.append(icon('fa-solid fa-rotate-left'), ' Geri Al');
    undoBtn.addEventListener('click', () => {
      const next = { ...getHaydutMedState(), given: false, time: '', by: '' };
      saveHaydutMedState(next);
      showToast('İlaç işareti geri alındı.');
      renderAnimals();
    });
    actions.appendChild(undoBtn);
  } else {
    const giveBtn = el('button', 'submit-btn btn-amber');
    giveBtn.type = 'button';
    giveBtn.append(icon('fa-solid fa-check'), ' İlacı Verdim (1 Cosequin)');
    giveBtn.addEventListener('click', () => {
      const by = prompt("İlacı veren kişinin adı / takma adı (isteğe bağlı):");
      if (by === null) return;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const prev = getHaydutMedState();
      const next = {
        date: now.toDateString(),
        given: true,
        time: timeStr,
        by: by.trim().slice(0, 30),
        rewarded: true
      };
      saveHaydutMedState(next);
      recordDailyActivity();
      vibrate(60);
      launchCelebration();
      if (!prev.rewarded) {
        updateScore(10);
        showToast("Haydut'un bugünkü ilacı kaydedildi! +10 puan kazandınız. 💊", 'success', 3800);
      } else {
        showToast("Haydut'un bugünkü ilacı kaydedildi. 💊", 'success');
      }
      renderAnimals();
    });
    actions.appendChild(giveBtn);
  }

  card.append(top, desc, actions, createVetDisclaimer('Veteriner hekim talimatı dışında doz değişikliği veya ek ilaç uygulaması yapmayın.'));
  actions.appendChild(icsBtn);
  return card;
}

function sortOrderRank(animal) {
  if (animal.isSOS) return 0;
  if (animal.status === 'Sahiplenildi') return 2;
  if (animal.status === 'Aramızdan Ayrıldı') return 3;
  return 1;
}

function syncSearchClear() {
  const input = $('search-input');
  const clr = $('search-clear');
  if (input && clr) clr.hidden = !input.value;
}

function renderAnimals() {
  syncSearchVisibility();
  syncSearchClear();
  const grid = $('animal-grid');

  if (activeLeafletMap && currentType !== 'guide') {
    activeLeafletMap.remove();
    activeLeafletMap = null;
  }

  renderFilterBar();

  if (currentType === 'system') {
    $('results-meta').hidden = true;
    renderSystem(grid);
    return;
  }

  if (currentType === 'guide') {
    $('results-meta').hidden = true;
    renderGuide(grid);
    return;
  }

  if (currentType === 'buhay') {
    $('results-meta').hidden = true;
    renderBuhay(grid);
    return;
  }

  if (currentType === 'game') {
    $('results-meta').hidden = true;
    renderGameTab(grid);
    return;
  }

  const rawSearch = $('search-input').value.trim();
  const searchText = normalizeText(rawSearch);
  let list = animals.filter(matchesTab).filter(matchesCatFilter).filter(matchesRegion);

  if (searchText) {
    list = list.filter(a =>
      matchesSearch([
        a.name,
        a.location,
        a.notes,
        cleanField(a.gender),
        cleanField(a.health),
        a.status,
        a.stationState,
        ...(Array.isArray(a.traits) ? a.traits : [])
      ], rawSearch)
    );
  }

  // Aktif filtre / arama sonuç sayacı
  const hasActiveFilter = !!searchText || (currentType === 'cat' && (currentCatFilter !== 'all' || currentRegion !== 'all' || currentSort !== 'featured'));
  const metaBar = $('results-meta');
  if (hasActiveFilter) {
    metaBar.hidden = false;
    metaBar.textContent = '';
    metaBar.appendChild(el('span', '', `${list.length} kayıt gösteriliyor`));
    const clearBtn = el('button', 'results-clear-btn');
    clearBtn.type = 'button';
    clearBtn.append(icon('fa-solid fa-xmark'), ' Temizle');
    clearBtn.addEventListener('click', () => {
      $('search-input').value = '';
      syncSearchClear();
      currentCatFilter = 'all';
      currentRegion = 'all';
      currentSort = 'featured';
      renderAnimals();
    });
    metaBar.appendChild(clearBtn);
  } else {
    metaBar.hidden = true;
  }

  // Sıralama
  if (currentType === 'cat' && currentSort === 'az') {
    list.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  } else if (currentType === 'cat' && currentSort === 'unfed') {
    list.sort((a, b) => Number(isFedToday(a)) - Number(isFedToday(b)) || sortOrderRank(a) - sortOrderRank(b));
  } else if (currentType === 'cat' && currentSort === 'seen') {
    list.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0) || sortOrderRank(a) - sortOrderRank(b));
  } else {
    // Acil durumdakiler en üstte, aktif kampüs canları ortada, sahiplenilen/aramızdan ayrılanlar altta
    list.sort((a, b) => sortOrderRank(a) - sortOrderRank(b));
  }
  lastRenderedList = list;

  grid.textContent = '';

  // Köpekler sekmesinde Haydut'un günlük ilaç takip kartını en üstte göster
  if (currentType === 'dog') {
    grid.appendChild(createHaydutMedCard());
  }

  // Kediler sekmesinde arama/filtre yokken Günün Patisi kartını göster
  if (currentType === 'cat' && !searchText && currentCatFilter === 'all' && currentRegion === 'all') {
    const potd = createPetOfTheDayCard();
    if (potd) grid.appendChild(potd);
  }

  // Yuva Arayanlar sekmesinde "Sahiplenmeden Önce" bilgi kartı
  if (currentType === 'adopt' && !searchText) {
    const det = document.createElement('details');
    det.className = 'adopt-checklist-card';
    const sum = document.createElement('summary');
    sum.append(icon('fa-solid fa-hand-holding-heart'), el('span', '', ' Sahiplenmeden Önce — 4 Temel Kural'));
    det.appendChild(sum);
    const body = el('div', 'adopt-check-grid');
    [
      ['fa-solid fa-shield-cat', 'Pencere & Balkon Filesi', 'Ev güvenliği ve düşme riskine karşı tüm açık pencerelerde kedi filesi bulunmalıdır.'],
      ['fa-solid fa-heart', 'Ömürlük Sorumluluk', 'Sahiplendirme geçici değil 15+ yıllık bir aile bağıdır; tatil/taşınma planları önceden düşünülmelidir.'],
      ['fa-solid fa-syringe', 'Aşı & Kısırlaştırma', 'Düzenli iç-dış parazit, karma/kuduz aşıları ve zamanı geldiğinde kısırlaştırma takibi önemlidir.'],
      ['fa-solid fa-file-signature', 'BUHAY Takip Sözleşmesi', 'Sahiplendirme tamamen ücretsizdir; güvenli yuva takibi için BUHAY sözleşmesi ile yapılır.']
    ].forEach(([ic, t, d]) => {
      const item = el('div', 'adopt-check-item');
      item.append(icon(ic), el('div', '', undefined));
      item.lastChild.append(el('strong', '', t), el('p', '', d));
      body.appendChild(item);
    });
    det.appendChild(body);
    grid.appendChild(det);
  }

  if (list.length === 0) {
    const empty = el('div', 'empty-state');
    empty.append(icon('fa-solid fa-paw'));
    empty.append(el('p', '', searchText || hasActiveFilter ? 'Aramanızla veya seçili filtrelerle eşleşen kayıt bulunamadı.' : 'Bu kategoride henüz kayıt yok.'));
    if (hasActiveFilter) {
      const resetBtn = el('button', 'empty-reset-btn', 'Filtreleri Temizle');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        $('search-input').value = '';
        syncSearchClear();
        currentCatFilter = 'all';
        currentRegion = 'all';
        currentSort = 'featured';
        renderAnimals();
      });
      empty.appendChild(resetBtn);
    }
    if (currentType === 'cat') {
      const sug = el('div', 'empty-suggestions');
      ['Piramit', 'Çitler', 'New Hall', 'Güney', 'Tek gözlü'].forEach(term => {
        const ch = el('button', 'empty-chip', term);
        ch.type = 'button';
        ch.addEventListener('click', () => {
          currentCatFilter = 'all';
          currentRegion = 'all';
          $('search-input').value = term;
          syncSearchClear();
          renderAnimals();
        });
        sug.appendChild(ch);
      });
      empty.appendChild(sug);
    }
    grid.appendChild(empty);
    return;
  }

  if (currentType === 'adopt') {
    grid.appendChild(createAdoptBanner());
    list.forEach(animal => grid.appendChild(createAdoptShowcaseCard(animal)));
  } else {
    list.forEach((animal, idx) => grid.appendChild(createCard(animal, idx < 8)));
  }
}

function createAdoptBanner() {
  const box = el('section', 'adopt-banner');
  const h = el('h2');
  h.append(icon('fa-solid fa-hand-holding-heart'), ' Ömürlük Yuva Olmak İster misin?');
  const p = el('p', '', 'Aşağıdaki kampüs canları şu an güvenli ve sevgi dolu bir yuva bekliyor. BUHAY sahiplendirme süreci tamamen ücretsizdir; sahiplendirme sözleşmesi ve takip şartıyla yapılır.');
  const links = el('div', 'adopt-banner-links');

  const ig = el('a', 'doc-link');
  ig.href = 'https://www.instagram.com/bogazicihayvan/';
  ig.target = '_blank';
  ig.rel = 'noopener noreferrer';
  ig.append(icon('fa-brands fa-instagram'), ' @bogazicihayvan');
  links.appendChild(ig);

  if (window.CLUB_WHATSAPP_URL) {
    const wa = el('a', 'doc-link');
    wa.href = safeHref(window.CLUB_WHATSAPP_URL);
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.append(icon('fa-brands fa-whatsapp'), ' Boğaziçi Hayvan Grubu');
    links.appendChild(wa);
  }
  box.append(h, p, links);
  return box;
}

function createAdoptShowcaseCard(animal) {
  const card = el('article', 'adopt-showcase');

  const media = el('div', 'adopt-showcase-media');
  const img = document.createElement('img');
  img.src = animal.image || PLACEHOLDER_IMG;
  img.alt = animal.name;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
  const badges = el('div', 'card-badges');
  badges.appendChild(createBadge('Yuva Arıyor', 'fa-solid fa-hand-holding-heart', 'success'));
  media.append(badges, img);
  media.addEventListener('click', () => openDetailModal(animal));

  const body = el('div', 'adopt-showcase-body');
  const title = el('h3', '', animal.name);
  const loc = el('div', 'adopt-showcase-loc');
  loc.append(icon('fa-solid fa-location-dot'), ' ' + (animal.location || 'Boğaziçi Kampüs'));
  body.append(title, loc);

  const summaryText = [animal.gender !== 'Bilinmiyor' && animal.gender, animal.neutered !== 'Bilinmiyor' && animal.neutered].filter(Boolean).join(' • ');
  const desc = [summaryText, cleanField(animal.notes) || cleanField(animal.health)].filter(Boolean).join(' — ');
  if (desc) body.appendChild(el('p', 'adopt-showcase-note', desc));
  if (animal.contact) {
    const contact = el('div', 'adopt-showcase-contact');
    contact.append(icon('fa-solid fa-phone'), ' ' + animal.contact);
    body.appendChild(contact);
  }

  const actions = el('div', 'adopt-showcase-actions');
  const detailBtn = el('button', 'tonal-btn tonal-teal');
  detailBtn.type = 'button';
  detailBtn.append(icon('fa-solid fa-circle-info'), ' Detayları Gör');
  detailBtn.addEventListener('click', () => openDetailModal(animal));

  const posterBtn = el('button', 'tonal-btn tonal-orange');
  posterBtn.type = 'button';
  posterBtn.append(icon('fa-solid fa-image'), ' Yuva Afişi İndir');
  posterBtn.addEventListener('click', () => generatePoster(animal));

  actions.append(detailBtn, posterBtn);
  body.appendChild(actions);
  card.append(media, body);
  return card;
}

function createBadge(text, iconClass, tone) {
  const badge = el('div', 'badge badge-' + tone);
  badge.append(icon(iconClass), ' ' + text);
  return badge;
}

function createCard(animal, eager = false) {
  const isStation = animal.type === 'station';
  const isMemorial = animal.status === 'Aramızdan Ayrıldı';
  let cardCls = animal.isSOS ? 'cat-card sos-card' : 'cat-card';
  if (isMemorial) cardCls += ' memorial-card';
  if (isStation) {
    const st = animal.stationState || '';
    cardCls += st.includes('Dolu') ? ' station-full' : (st.includes('Boş') ? ' station-empty' : ' station-damaged');
  }
  const card = el('article', cardCls);
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `${animal.name}, ${animal.location || 'konum belirtilmemiş'}`);

  const wrapper = el('div', 'cat-img-wrapper');
  const badges = el('div', 'card-badges');
  const metaTags = [];

  if (isStation) {
    const state = animal.stationState || '';
    const cleanState = state.replace(/\s*[✅🚨⚠️]/g, '').trim();
    const isFull = state.includes('Dolu');
    const isEmpty = state.includes('Boş');
    const tone = isFull ? 'success' : (isEmpty ? 'danger' : 'warning');
    const ic = isFull ? 'fa-solid fa-circle-check' : (isEmpty ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-wrench');
    badges.appendChild(createBadge(cleanState || 'Durum Bilinmiyor', ic, tone));
    if (isFedToday(animal)) metaTags.push(['Bugün Yenilendi', 'fa-solid fa-check', 'tone-fed']);
  } else {
    let overlayCount = 0;
    const addOverlay = (txt, ic, tone) => {
      if (overlayCount < 2) {
        badges.appendChild(createBadge(txt, ic, tone));
        overlayCount++;
      }
    };
    if (animal.status) {
      const statusMap = {
        'Sahiplenildi': ['fa-solid fa-house-circle-check', 'success'],
        'Geçici Yuva': ['fa-solid fa-house-user', 'info'],
        'Aramızdan Ayrıldı': ['fa-solid fa-heart', 'muted']
      };
      const [statusIcon, statusTone] = statusMap[animal.status] || ['fa-solid fa-circle-info', 'info'];
      addOverlay(animal.status, statusIcon, statusTone);
    }
    if (animal.isAdoptable) addOverlay('Yuva Arıyor', 'fa-solid fa-hand-holding-heart', 'success');
    if (isUnneutered(animal)) addOverlay('Kısır Değil', 'fa-solid fa-triangle-exclamation', 'danger');

    if (animal.isSOS) metaTags.push(['Kayıp / Acil', 'fa-solid fa-triangle-exclamation', 'tone-danger list-only-sos']);
    if (hasMedication(animal)) metaTags.push(['İlaçlı', 'fa-solid fa-pills', 'tone-purple']);
    if (animal.inTreatment) metaTags.push(['Tedavide', 'fa-solid fa-stethoscope', 'tone-info']);
    if (animal.vaccineMissing) metaTags.push(['Aşı Eksik', 'fa-solid fa-syringe', 'tone-warning']);
    if (isFedToday(animal)) metaTags.push(['Bugün Beslendi', 'fa-solid fa-check', 'tone-fed']);
  }

  const img = document.createElement('img');
  img.alt = animal.name;
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
  const markLoaded = () => wrapper.classList.add('loaded');
  img.addEventListener('load', markLoaded);
  img.addEventListener('error', () => {
    if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG;
    markLoaded();
  });
  img.src = animal.image || PLACEHOLDER_IMG;
  if (img.complete && img.naturalWidth > 0) markLoaded();

  if (!isStation) {
    const isFav = favoriteIds.has(animal.id);
    const favBtn = el('button', 'fav-btn' + (isFav ? ' active' : ''));
    favBtn.type = 'button';
    favBtn.setAttribute('aria-label', isFav ? 'Favorilerden çıkar' : 'Favorilere ekle');
    favBtn.appendChild(icon(isFav ? 'fa-solid fa-heart' : 'fa-regular fa-heart'));
    favBtn.addEventListener('click', e => {
      e.stopPropagation();
      toggleFavorite(animal.id);
    });
    wrapper.appendChild(favBtn);
  }

  wrapper.append(badges, img);
  if (isFedToday(animal) && !isMemorial) {
    const liveDot = el('span', 'fed-live-dot');
    liveDot.title = isStation ? 'Bugün yenilendi' : 'Bugün beslendi';
    wrapper.appendChild(liveDot);
  }
  if (animal.isSOS && !isStation) {
    const sosBanner = el('div', 'sos-badge');
    sosBanner.append(icon('fa-solid fa-triangle-exclamation'), ' KAYIP / ACİL DURUM');
    wrapper.appendChild(sosBanner);
  }

  const info = el('div', 'cat-info');
  const h3 = el('h3');
  h3.appendChild(el('span', 'card-name', animal.name));
  if (!isStation && (animal.gender === 'Dişi' || animal.gender === 'Erkek')) {
    const gIcon = icon(animal.gender === 'Dişi' ? 'fa-solid fa-venus gender-icon gender-female' : 'fa-solid fa-mars gender-icon gender-male');
    gIcon.title = animal.gender;
    h3.appendChild(gIcon);
  }
  info.appendChild(h3);
  const loc = el('p');
  loc.append(icon('fa-solid fa-location-dot'), el('span', '', animal.location));
  info.appendChild(loc);

  if (metaTags.length) {
    const tagRow = el('div', 'card-meta-tags');
    metaTags.forEach(([txt, ic, toneCls]) => {
      const tag = el('span', 'card-mini-tag ' + toneCls);
      tag.append(icon(ic), ' ' + txt);
      tagRow.appendChild(tag);
    });
    info.appendChild(tagRow);
  }

  if (isStation) {
    const stUpd = el('div', 'station-updated' + (animal.lastFed ? ' fresh' : ''));
    stUpd.append(
      icon('fa-regular fa-clock'),
      animal.lastFed ? ` ${timeAgo(animal.lastFed)} yenilendi` : ' Kontrol bekliyor'
    );
    info.appendChild(stUpd);
  }

  card.append(wrapper, info);
  const open = () => openDetailModal(animal);
  card.addEventListener('click', open);
  card.addEventListener('keydown', e => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  });
  return card;
}

const ONBOARDING_STEPS = [
  {
    kicker: 'ADIM 1 / 3 • CANLARI TANI',
    title: '97 Kedi & 5 Köpek Tek Yerde',
    desc: 'Kuzey, Güney, Anadolu Hisarı ve Uçaksavar canlarını filtrele, "Bu Kedi Hangisi?" ile benzer kedileri yan yana karşılaştır, mama verip görülme notu bırak.'
  },
  {
    kicker: 'ADIM 2 / 3 • BESLEME REHBERİ',
    title: 'Adım Adım Rota & WhatsApp Raporu',
    desc: 'Canlı Boğaziçi hava durumunu gör, durakları haritada takip et, besledikçe işaretle ve tek dokunuşla BUHAY grubuna gün sonu raporu paylaş.'
  },
  {
    kicker: 'ADIM 3 / 3 • BUHAY & ACİL DURUM',
    title: 'Takvim, İlk Yardım & Afiş Stüdyosu',
    desc: '12 aylık BUHAY takviminden duvar kağıdı indir, 15 saniyelik ilk yardım kartlarına ulaş ve yuva arayan canlar için resmi BUHAY armalı Instagram afişi üret!'
  }
];

function renderOnboardingStep() {
  const step = ONBOARDING_STEPS[obStep] || ONBOARDING_STEPS[0];
  $('ob-kicker').textContent = step.kicker;
  if (obStep === 0) {
    const catCount = animals.filter(a => a.type === 'cat').length;
    const dogCount = animals.filter(a => a.type === 'dog').length;
    $('ob-title').textContent = `${catCount} Kedi & ${dogCount} Köpek Tek Yerde`;
  } else {
    $('ob-title').textContent = step.title;
  }
  $('ob-desc').textContent = step.desc;
  const dots = $('ob-dots');
  dots.textContent = '';
  ONBOARDING_STEPS.forEach((_, i) => {
    dots.appendChild(el('span', 'ob-dot' + (i === obStep ? ' active' : '')));
  });
  $('ob-next-btn').textContent = obStep >= ONBOARDING_STEPS.length - 1 ? 'Başlayalım 🐾' : 'İleri';
}

function openOnboarding(step = 0) {
  obStep = step;
  renderOnboardingStep();
  openModal($('onboarding-modal'));
}

function finishOnboarding() {
  try { localStorage.setItem(STORAGE_KEYS.onboarding, '1'); } catch { /* ignore */ }
  closeModal($('onboarding-modal'));
}

function createBuhaySupportCard(showTourBtn = false) {
  const card = el('section', 'panel buhay-support-panel');
  const head = el('div', 'support-head');
  const logo = document.createElement('img');
  logo.src = './icon-logo.png?v=21.1';
  logo.alt = 'BUHAY Logosu';
  logo.className = 'support-logo';
  const titleBox = el('div');
  titleBox.append(
    el('h2', '', 'BUHAY Destek & Gönüllülük'),
    el('p', 'support-sub', 'Boğaziçi Üniversitesi Hayvan Hakları Topluluğu — tamamen gönüllülük ve bağışlarla kampüs canlarının yanında.')
  );
  head.append(logo, titleBox);

  const actions = el('div', 'support-actions');
  const ig = el('a', 'doc-link support-ig');
  ig.href = 'https://www.instagram.com/bogazicihayvan/';
  ig.target = '_blank';
  ig.rel = 'noopener noreferrer';
  ig.append(icon('fa-brands fa-instagram'), ' @bogazicihayvan');
  actions.appendChild(ig);

  if (window.CLUB_WHATSAPP_URL) {
    const wa = el('a', 'doc-link support-wa');
    wa.href = safeHref(window.CLUB_WHATSAPP_URL);
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.append(icon('fa-brands fa-whatsapp'), ' Gönüllü Grubu');
    actions.appendChild(wa);
  }

  const vetBtn = el('button', 'doc-link support-vet');
  vetBtn.type = 'button';
  vetBtn.append(icon('fa-solid fa-kit-medical'), ' Acil & İlk Yardım');
  vetBtn.addEventListener('click', () => {
    currentGuideCampus = 'acil';
    setTab('guide');
  });
  actions.appendChild(vetBtn);

  if (showTourBtn) {
    const tourBtn = el('button', 'doc-link');
    tourBtn.type = 'button';
    tourBtn.append(icon('fa-solid fa-compass'), ' 30 sn Tanıtım Turu');
    tourBtn.addEventListener('click', () => openOnboarding(0));
    actions.appendChild(tourBtn);
  }

  card.append(head, actions);
  return card;
}

function renderSystem(grid) {
  const cats = animals.filter(a => a.type === 'cat').length;
  const dogs = animals.filter(a => a.type === 'dog').length;
  const stations = animals.filter(a => a.type === 'station').length;
  const sosCount = animals.filter(a => a.isSOS).length;
  const adoptCount = animals.filter(a => a.isAdoptable).length;

  const tiles = [
    [cats, 'Kedi', 'linear-gradient(135deg, #ea580c, #fb923c)', 'fa-solid fa-cat'],
    [dogs, 'Köpek', 'linear-gradient(135deg, #2563eb, #60a5fa)', 'fa-solid fa-dog'],
    [stations, 'İstasyon', 'linear-gradient(135deg, #b45309, #f59e0b)', 'fa-solid fa-bowl-food'],
    [sosCount, 'Acil Durum (SOS)', 'linear-gradient(135deg, #b91c1c, #f87171)', 'fa-solid fa-triangle-exclamation'],
    [adoptCount, 'Yuva Arayan', 'linear-gradient(135deg, #047857, #34d399)', 'fa-solid fa-hand-holding-heart'],
    [(window.BUHAY_DATA && window.BUHAY_DATA.sterilizationTotal) || 0, 'BUHAY Kısırlaştırma', 'linear-gradient(135deg, #0f766e, #2dd4bf)', 'fa-solid fa-scissors'],
    [currentScore, 'Toplam Puanınız', 'linear-gradient(135deg, #6d28d9, #a78bfa)', 'fa-solid fa-gem']
  ];

  grid.textContent = '';
  const wrap = el('div', 'system-wrap');

  // Kupalar & Gönüllü Seviyesi
  const trophyPanel = el('section', 'panel');
  const trophyHead = el('div', 'guide-header-row');
  const trophyTitle = el('h2');
  trophyTitle.append(icon('fa-solid fa-trophy'), ' Başarımlar (Kupalar)');
  const levelName = currentScore >= 150 ? '👑 Efsane Koruyucu' : (currentScore >= 50 ? '🦸 Kampüs Kahramanı' : (currentScore >= 10 ? '🐾 Pati Dostu' : '🌱 Yeni Gönüllü'));
  const streakCount = getStreakCount();
  const chipWrap = el('div', 'level-chip-group');
  chipWrap.appendChild(el('span', 'level-chip', levelName));
  if (streakCount >= 1) {
    chipWrap.appendChild(el('span', 'level-chip streak-chip', `🔥 ${streakCount} Günlük Seri`));
  }
  trophyHead.append(trophyTitle, chipWrap);

  const trophyList = el('div', 'trophy-list');
  const hasGuardian = animals.some(a => a.guardian) ? 1 : 0;
  const trophyProgressMap = {
    ilk_merhamet: [Math.min(currentScore, 10), 10],
    kampus_kahramani: [Math.min(currentScore, 50), 50],
    koruyucu_melek: [hasGuardian, 1]
  };
  TROPHIES.forEach(t => {
    const unlocked = unlockedTrophies.includes(t.id);
    const row = el('div', `trophy ${unlocked ? 'unlocked' : ''} ${unlocked ? t.tone : ''}`.trim());
    const text = el('div');
    text.append(el('b', '', t.title), el('small', '', t.desc));
    const [cur, max] = trophyProgressMap[t.id] || [unlocked ? 1 : 0, 1];
    const prog = el('div', 'trophy-prog');
    const bar = el('div', 'trophy-prog-bar');
    const fill = el('div', 'trophy-prog-fill');
    fill.style.width = Math.round((cur / max) * 100) + '%';
    bar.appendChild(fill);
    prog.append(bar, el('span', 'trophy-prog-text', `${cur}/${max}`));
    text.appendChild(prog);
    row.append(icon('fa-solid ' + t.icon), text);
    trophyList.appendChild(row);
  });
  // Gönüllü Rütbe İlerleme Çubuğu
  const rankTiers = [
    { min: 0, next: 10, label: '🌱 Yeni Gönüllü', nextLabel: '🐾 Pati Dostu' },
    { min: 10, next: 50, label: '🐾 Pati Dostu', nextLabel: '🦸 Kampüs Kahramanı' },
    { min: 50, next: 150, label: '🦸 Kampüs Kahramanı', nextLabel: '👑 Efsane Koruyucu' },
    { min: 150, next: 150, label: '👑 Efsane Koruyucu', nextLabel: null }
  ];
  const activeTier = rankTiers.reduce((acc, t) => (currentScore >= t.min ? t : acc), rankTiers[0]);
  const rankCard = el('div', 'rank-prog-card');
  const rankHead = el('div', 'rank-prog-head');
  rankHead.append(
    el('strong', '', `Rütbe İlerlemesi • ${currentScore} Puan`),
    el('span', '', activeTier.nextLabel ? `Sonraki: ${activeTier.nextLabel} (+${Math.max(0, activeTier.next - currentScore)} puan)` : 'En yüksek rütbeye ulaştınız!')
  );
  const rankTrack = el('div', 'rank-prog-track');
  const rankFill = el('div', 'rank-prog-fill');
  const rankPct = activeTier.nextLabel
    ? Math.min(100, Math.max(4, Math.round(((currentScore - activeTier.min) / (activeTier.next - activeTier.min)) * 100)))
    : 100;
  rankFill.style.width = `${rankPct}%`;
  rankTrack.appendChild(rankFill);
  rankCard.append(rankHead, rankTrack);

  trophyPanel.append(trophyHead, rankCard, trophyList);
  const vCardBtn = el('button', 'submit-btn volunteer-card-btn');
  vCardBtn.type = 'button';
  vCardBtn.append(icon('fa-solid fa-id-badge'), ' BUHAY Gönüllü Kartımı Oluştur (PNG)');
  vCardBtn.addEventListener('click', generateVolunteerCard);
  trophyPanel.appendChild(vCardBtn);

  // İstatistikler
  const statPanel = el('section', 'panel');
  const statTitle = el('h2');
  statTitle.append(icon('fa-solid fa-chart-pie'), ' Kampüs İstatistikleri');
  const statGrid = el('div', 'stat-grid');
  tiles.forEach(([value, label, bg, wmIcon]) => {
    const tile = el('div', 'stat-tile');
    tile.style.background = bg;
    tile.append(el('strong', '', String(value)), el('span', '', label), icon(wmIcon + ' stat-wm'));
    statGrid.appendChild(tile);
  });
  statPanel.append(statTitle, statGrid);

  // Sağlık & Sistem İlerleme Çubukları
  const catList = animals.filter(a => a.type === 'cat');
  const neuteredCats = catList.filter(a => !isUnneutered(a) && normalizeText(a.neutered).includes('kısırlaştırıldı')).length;
  const photoCats = catList.filter(a => Boolean(a.image)).length;
  const neuteredPct = cats ? Math.round((neuteredCats / cats) * 100) : 0;
  const photoPct = cats ? Math.round((photoCats / cats) * 100) : 0;
  let storageBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      const v = localStorage.getItem(k) || '';
      storageBytes += (k.length + v.length) * 2;
    }
  } catch { /* ignore */ }
  const storageKB = Math.round(storageBytes / 1024);
  const storagePct = Math.min(100, Math.max(1, Math.round((storageKB / 5120) * 100)));

  const healthBars = el('div', 'health-bars');
  [
    {
      label: 'Kısırlaştırma Oranı (Kediler)',
      value: `${neuteredCats}/${cats} (%${neuteredPct})`,
      pct: neuteredPct,
      tone: 'fill-teal'
    },
    {
      label: 'Fotoğraflı Kedi Kaydı',
      value: `${photoCats}/${cats} (%${photoPct})`,
      pct: photoPct,
      tone: 'fill-success'
    },
    {
      label: 'Cihaz Depolama Kullanımı',
      value: `${storageKB} KB / 5 MB (%${storagePct})`,
      pct: storagePct,
      tone: storagePct >= 70 ? 'fill-warn' : 'fill-success'
    }
  ].forEach(item => {
    const row = el('div', 'hbar-row');
    const head = el('div', 'hbar-head');
    head.append(el('span', '', item.label), el('strong', '', item.value));
    const track = el('div', 'hbar-track');
    const fill = el('div', 'hbar-fill ' + item.tone);
    fill.style.width = item.pct + '%';
    track.appendChild(fill);
    row.append(head, track);
    healthBars.appendChild(row);
  });
  statPanel.appendChild(healthBars);

  // Senkronizasyon
  const syncPanel = el('section', 'panel');
  const syncTitle = el('h2');
  syncTitle.append(icon('fa-solid fa-cloud-arrow-up'), ' Cihaz Senkronizasyonu');
  const syncText = el('p', '', 'Verilerinizi başka bir cihaza taşımak için kodu kopyalayın; yeni cihazda kodu yapıştırıp yükleyin.');
  const textarea = el('textarea', 'sync-textarea');
  textarea.id = 'sync-data-textarea';
  textarea.rows = 4;
  textarea.placeholder = 'Senkronizasyon kodu buraya gelecek...';
  textarea.setAttribute('aria-label', 'Senkronizasyon kodu');
  const actions = el('div', 'sync-actions');
  const exportBtn = el('button', 'submit-btn btn-purple');
  exportBtn.type = 'button';
  exportBtn.append(icon('fa-solid fa-copy'), ' Kodu Kopyala');
  const importBtn = el('button', 'submit-btn btn-red');
  importBtn.type = 'button';
  importBtn.append(icon('fa-solid fa-download'), ' Kodu Yükle');
  actions.append(exportBtn, importBtn);
  syncPanel.append(syncTitle, syncText, textarea, actions);

  // PWA Telefona Kur kartı (henüz standalone kurulu değilse)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  let installPanel = null;
  if (!isStandalone && (deferredInstallPrompt || isIOS)) {
    installPanel = el('section', 'panel pwa-install-card');
    const iTitle = el('h2');
    iTitle.append(icon('fa-solid fa-mobile-screen-button'), ' Uygulamayı Telefona Kur');
    if (deferredInstallPrompt) {
      const iDesc = el('p', '', 'Kampüs Patileri\'ni ana ekranınıza ekleyip gerçek uygulama gibi çevrimdışı da kullanabilirsiniz.');
      const iBtn = el('button', 'submit-btn');
      iBtn.type = 'button';
      iBtn.append(icon('fa-solid fa-download'), ' Ana Ekrana Ekle');
      iBtn.addEventListener('click', triggerPWAInstall);
      installPanel.append(iTitle, iDesc, iBtn);
    } else {
      const iDesc = el('p', '', 'iPhone / iPad\'de Safari alt menüsündeki Paylaş (□↑) simgesine dokunup "Ana Ekrana Ekle" seçeneğini seçin.');
      installPanel.append(iTitle, iDesc);
    }
  }

  // Google Sheets'ten Canlı Güncelle paneli
  const livePanel = el('section', 'panel');
  const liveTitle = el('h2');
  liveTitle.append(icon('fa-solid fa-arrows-rotate'), ' Google Sheets\'ten Canlı Güncelle');
  const lastSync = window.BUHAY_DATA && window.BUHAY_DATA.lastSyncedAt
    ? `Son canlı güncelleme: ${timeAgo(window.BUHAY_DATA.lastSyncedAt)}`
    : 'BUHAY Ecza Dolabı, Tedaviler, Karma Aşı ve Görevler tablolarını doğrudan Google Sheets\'ten yeniler.';
  const liveDesc = el('p', '', lastSync);
  const liveBtn = el('button', 'submit-btn btn-blue');
  liveBtn.type = 'button';
  liveBtn.append(icon('fa-solid fa-cloud-arrow-down'), ' Tablolardan Şimdi Güncelle');
  liveBtn.addEventListener('click', () => syncFromGoogleSheets(liveBtn));
  livePanel.append(liveTitle, liveDesc, liveBtn);

  // BUHAY Kulüp Kaynakları
  const clubLinks = (window.BUHAY_DATA && window.BUHAY_DATA.clubLinks) || [];
  let clubPanel = null;
  if (clubLinks.length) {
    clubPanel = el('section', 'panel');
    const cTitle = el('h2');
    cTitle.append(icon('fa-solid fa-folder-tree'), ' BUHAY Kulüp Kaynakları');
    const cGrid = el('div', 'club-links-grid');
    clubLinks.forEach(item => {
      const a = el('a', 'doc-link');
      a.href = safeHref(item.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.append(icon(item.icon || 'fa-solid fa-link'), ' ' + item.title);
      cGrid.appendChild(a);
    });
    clubPanel.append(cTitle, cGrid);
  }

  // Vurgu Rengi Seçici
  const accentPanel = el('section', 'panel');
  const aTitle = el('h2');
  aTitle.append(icon('fa-solid fa-palette'), ' Tema Vurgu Rengi');
  const aGrid = el('div', 'accent-picker');
  const currentAccent = document.documentElement.getAttribute('data-accent') || 'orange';
  const accentButtons = [];
  [
    ['orange', 'Turuncu Pati', '#ff8c42'],
    ['navy', 'Boğaziçi', '#2563eb'],
    ['forest', 'Orman', '#059669'],
    ['lavender', 'Lavanta', '#7c3aed']
  ].forEach(([id, label, color]) => {
    const isAct = currentAccent === id;
    const btn = el('button', 'accent-swatch' + (isAct ? ' active' : ''));
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isAct));
    const dot = el('span', 'dot');
    dot.style.background = color;
    btn.append(dot, label);
    btn.addEventListener('click', () => {
      applyAccent(id);
      accentButtons.forEach(item => {
        const active = item.id === id;
        item.btn.classList.toggle('active', active);
        item.btn.setAttribute('aria-pressed', String(active));
      });
      showToast(`Tema rengi: ${label}`, 'success', 2000);
    });
    accentButtons.push({ id, btn });
    aGrid.appendChild(btn);
  });
  accentPanel.append(aTitle, aGrid);

  // Cihaz & Oyun Ayarları (Mobil Titreşim + Pil Tasarrufu — tek dengeli panel)
  const devicePanel = el('section', 'panel device-settings-panel');
  const dTitle = el('h2');
  dTitle.append(icon('fa-solid fa-sliders'), ' Cihaz & Oyun Ayarları');

  const buildToggleBlock = (icCls, label, noteText, options, currentVal, onPick) => {
    const blk = el('div', 'device-setting-block');
    const title = el('h3', 'device-setting-title');
    title.append(icon(icCls), ' ' + label);
    blk.appendChild(title);
    if (noteText) blk.appendChild(el('p', 'panel-note', noteText));
    const gridEl = el('div', 'toggle-picker');
    const entries = [];
    options.forEach(([val, txt]) => {
      const isAct = currentVal === val;
      const btn = el('button', 'accent-swatch' + (isAct ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(isAct));
      const dot = el('span', 'dot');
      dot.style.background = isAct ? (val ? '#10b981' : '#64748b') : '#94a3b8';
      btn.append(dot, txt);
      btn.addEventListener('click', () => {
        entries.forEach(item => {
          const act = item.val === val;
          item.btn.classList.toggle('active', act);
          item.btn.setAttribute('aria-pressed', String(act));
          item.dot.style.background = act ? (item.val ? '#10b981' : '#64748b') : '#94a3b8';
        });
        onPick(val);
      });
      entries.push({ btn, dot, val });
      gridEl.appendChild(btn);
    });
    blk.appendChild(gridEl);
    return blk;
  };

  const vibBlock = buildToggleBlock(
    'fa-solid fa-mobile-screen-button',
    'Mobil Titreşim (Haptik)',
    '',
    [[true, 'Açık'], [false, 'Kapalı']],
    isVibrationEnabled(),
    (val) => {
      setVibrationEnabled(val);
      if (val) vibrate(18);
      showToast(val ? 'Mobil titreşim açıldı.' : 'Mobil titreşim kapatıldı.', 'success', 2000);
    }
  );

  const batBlock = buildToggleBlock(
    'fa-solid fa-battery-three-quarters',
    'Pil Tasarrufu (Isınma Önleyici)',
    'Mobilde 30 FPS sınırı, hafif gölgeler ve düz opak çubuklarla ısınma ve şarj tüketimini azaltır.',
    [[true, 'Açık (Önerilen)'], [false, 'Kapalı']],
    isBatterySaverEnabled(),
    (val) => {
      setBatterySaverEnabled(val);
      vibrate(15);
      showToast(val ? 'Pil Tasarrufu açıldı.' : 'Pil Tasarrufu kapatıldı.', 'success', 2000);
    }
  );

  devicePanel.append(dTitle, vibBlock, batBlock);

  // Yasal Bilgilendirme, KVKK, Kullanım Koşulları & Lisanslar
  const legalPanel = el('section', 'panel legal-panel');
  const legalTitle = el('h2');
  legalTitle.append(icon('fa-solid fa-scale-balanced'), ' Yasal Bilgilendirme & KVKK');
  const legalList = el('div', 'legal-list');
  [
    {
      title: 'KVKK Aydınlatma Metni & Gizlilik',
      items: [
        'Bu uygulama, gönüllü adı, favoriler, iyilik puanı, besleme kayıtları ve eklenen fotoğrafları yalnızca kendi cihazınızın tarayıcı hafızasında (localStorage) saklar; merkezi bir sunucuya kişisel veri göndermez.',
        'Harita, hava durumu, QR kod, yazı tipi, ikon ve canlı tablo yenileme özellikleri çalışırken tarayıcınız ilgili 3. parti servislere (Vercel, OpenStreetMap, Open-Meteo, QRServer, Google Fonts, Cloudflare CDN, Unpkg, Google Sheets) standart ağ isteği gönderir.',
        'Cihazınızdaki tüm yerel verileri tarayıcı ayarlarından veya site verilerini temizleyerek dilediğiniz zaman kalıcı olarak silebilirsiniz.'
      ]
    },
    {
      title: 'Kullanım Koşulları & Gönüllü Sorumluluğu',
      items: [
        'Kampüs Patileri, Boğaziçi Üniversitesi resmi kurumsal web sitesi değildir; kampüs hayvanları için gönüllü dayanışma aracı olarak sunulur.',
        'Afiş Stüdyosu, ihbar sihirbazı veya kayıt formu aracılığıyla oluşturulan ve paylaşılan içeriklerin sorumluluğu paylaşımı yapan kullanıcıya aittir.',
        'Fotoğraf ve not eklerken kişilerin açık rızası olmadan yüz, araç plakası, telefon numarası veya özel kişisel veri içeren görseller paylaşılmamalıdır.'
      ]
    },
    {
      title: 'Veteriner / Tıbbi Sorumluluk Reddi',
      items: [
        'Uygulamadaki ilk yardım kartları, besleme rehberleri, ecza dolabı listesi ve ilaç hatırlatmaları yalnızca bilgilendirme amaçlıdır; veteriner hekim muayenesi, teşhisi veya tedavisinin yerine geçmez.',
        'Acil, yaralı veya şüpheli sağlık durumlarında gecikmeden yetkili bir veteriner hekime başvurunuz.'
      ]
    },
    {
      title: 'Açık Kaynak Lisansları & Atıflar',
      items: [
        'Harita verileri: © OpenStreetMap contributors (ODbL).',
        'Harita kütüphanesi: Leaflet (BSD-2-Clause License).',
        'İkon seti: Font Awesome Free (CC BY 4.0 / SIL OFL 1.1).',
        'Yazı tipi: Outfit — Google Fonts (SIL Open Font License 1.1).'
      ]
    }
  ].forEach(sec => {
    const det = document.createElement('details');
    det.className = 'legal-item';
    const sum = document.createElement('summary');
    sum.textContent = sec.title;
    const ul = el('ul', 'legal-ul');
    sec.items.forEach(line => ul.appendChild(el('li', '', line)));
    det.append(sum, ul);
    legalList.appendChild(det);
  });
  legalPanel.append(legalTitle, legalList);

  if (installPanel) wrap.appendChild(installPanel);
  wrap.append(trophyPanel, statPanel, accentPanel, devicePanel, livePanel, createBuhaySupportCard(true));
  if (clubPanel) wrap.appendChild(clubPanel);
  wrap.append(syncPanel, legalPanel);
  grid.appendChild(wrap);

  exportBtn.addEventListener('click', async () => {
    const data = JSON.stringify(animals);
    textarea.value = data;
    const ok = await copyText(data);
    if (ok) {
      showToast('Veriler panoya kopyalandı.', 'success');
    } else {
      textarea.select();
      showToast('Otomatik kopyalama yapılamadı. Metni elle kopyalayın.', 'error');
    }
  });

  importBtn.addEventListener('click', () => {
    const text = textarea.value.trim();
    if (!text) {
      showToast('Lütfen önce kod metnini yapıştırın.', 'error');
      return;
    }
    if (text.length > 4 * 1024 * 1024) {
      showToast('Senkronizasyon verisi çok büyük (en fazla 4 MB).', 'error');
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      showToast('Kod bozuk veya eksik kopyalanmış.', 'error');
      return;
    }
    if (!Array.isArray(parsed)) {
      showToast('Hatalı veri yapısı (liste bekleniyordu).', 'error');
      return;
    }
    const clean = sanitizeList(parsed.slice(0, 500));
    if (clean.length === 0) {
      showToast('Kodda geçerli kayıt bulunamadı.', 'error');
      return;
    }
    if (!confirm(`Dikkat: Cihazınızdaki mevcut liste silinecek ve koddaki ${clean.length} kayıt yüklenecek. Devam edilsin mi?`)) return;

    const backup = animals;
    animals = clean;
    if (saveData()) {
      const validIds = new Set(clean.map(a => a.id));
      let favChanged = false;
      for (const id of [...favoriteIds]) {
        if (!validIds.has(id)) { favoriteIds.delete(id); favChanged = true; }
      }
      if (favChanged) {
        try { localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...favoriteIds])); } catch { /* ignore */ }
      }
      for (const id of [...compareIds]) {
        if (!validIds.has(id)) compareIds.delete(id);
      }
      showToast(`${clean.length} kayıt yüklendi.`, 'success');
      renderAnimals();
    } else {
      animals = backup;
    }
  });
}

// ---------------------------------------------------------------------------
// Besleme Rehberi (Kuzey & Güney)
// ---------------------------------------------------------------------------
function getGuideProgress() {
  const today = new Date().toDateString();
  const saved = readJSON(STORAGE_KEYS.guideProgress, null);
  if (saved && saved.date === today && saved.done && typeof saved.done === 'object') {
    return saved;
  }
  return { date: today, done: {}, rewarded: {} };
}

function saveGuideProgress(state) {
  try {
    localStorage.setItem(STORAGE_KEYS.guideProgress, JSON.stringify(state));
  } catch (e) { /* önemsiz */ }
}

function renderZoomFrame() {
  if (!zoomGallery.length) return;
  const item = zoomGallery[zoomIndex];
  const zImg = $('z-img');
  zImg.onerror = () => { if (zImg.src !== PLACEHOLDER_IMG) zImg.src = PLACEHOLDER_IMG; };
  zImg.src = item.src;
  zImg.alt = item.alt || 'Büyütülmüş fotoğraf';
  const zCap = $('z-caption');
  const capText = item.caption || item.alt || '';
  zCap.textContent = capText;
  zCap.hidden = !capText;

  const multi = zoomGallery.length > 1;
  $('zoom-prev').hidden = !multi;
  $('zoom-next').hidden = !multi;
  const counter = $('z-counter');
  counter.hidden = !multi;
  if (multi) counter.textContent = `${zoomIndex + 1} / ${zoomGallery.length}`;
}

function navigateZoom(delta) {
  if (zoomGallery.length <= 1) return;
  zoomIndex = (zoomIndex + delta + zoomGallery.length) % zoomGallery.length;
  renderZoomFrame();
}

function openImageZoom(src, alt, caption, galleryList, startIndex = 0) {
  if (Array.isArray(galleryList) && galleryList.length > 1) {
    zoomGallery = galleryList.map((entry, i) => (
      typeof entry === 'string'
        ? { src: entry, alt: `${alt || 'Fotoğraf'} (${i + 1})`, caption: caption || alt || '' }
        : {
            src: entry.src,
            alt: entry.alt || `${alt || 'Fotoğraf'} (${i + 1})`,
            caption: entry.caption || entry.alt || caption || ''
          }
    ));
    zoomIndex = Math.max(0, Math.min(startIndex, zoomGallery.length - 1));
  } else {
    zoomGallery = [{ src, alt, caption }];
    zoomIndex = 0;
  }
  renderZoomFrame();
  openModal($('image-zoom-modal'));
}

function findStopAnimals(stop) {
  if (Array.isArray(stop.dogNames) && stop.dogNames.length) {
    const names = new Set(stop.dogNames.map(normalizeText));
    const fNames = new Set(stop.dogNames.map(foldTR));
    return animals.filter(a => a.type === 'dog' && (names.has(normalizeText(a.name)) || fNames.has(foldTR(a.name))));
  }
  if (Array.isArray(stop.catKeywords) && stop.catKeywords.length) {
    return animals.filter(a => {
      if (a.type !== 'cat' || a.status === 'Sahiplenildi' || a.status === 'Aramızdan Ayrıldı') return false;
      const loc = normalizeText(a.location);
      const fLoc = foldTR(a.location);
      return stop.catKeywords.some(kw => loc.includes(normalizeText(kw)) || fLoc.includes(foldTR(kw)));
    });
  }
  return [];
}

function mountGuideMap(container, guide, doneSet) {
  if (activeLeafletMap) {
    activeLeafletMap.remove();
    activeLeafletMap = null;
  }
  if (typeof window.L === 'undefined') {
    container.textContent = '';
    const msg = el('p', 'stop-note', 'Harita yüklenemedi (çevrimdışı olabilirsiniz).');
    msg.style.padding = '1rem';
    container.appendChild(msg);
    return;
  }
  const mapEl = el('div', 'guide-map');
  container.appendChild(mapEl);

  const map = window.L.map(mapEl, { scrollWheelZoom: false }).setView(guide.mapCenter || [41.0865, 29.0445], guide.mapZoom || 16);
  activeLeafletMap = map;

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19
  }).addTo(map);

  const latlngs = [];
  guide.stops.forEach(stop => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return;
    latlngs.push([stop.lat, stop.lng]);
    const isDone = doneSet.has(stop.order);
    const safeOrder = Number.isFinite(Number(stop.order)) ? Number(stop.order) : '';
    const pinIcon = window.L.divIcon({
      className: '',
      html: `<div class="map-pin${isDone ? ' done' : ''}"><span>${isDone ? '✓' : safeOrder}</span></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28]
    });
    const marker = window.L.marker([stop.lat, stop.lng], { icon: pinIcon }).addTo(map);
    const popEl = el('div');
    popEl.appendChild(el('strong', '', `${safeOrder}. ${stop.name || ''}`));
    if (stop.portion) popEl.appendChild(el('div', '', stop.portion));
    if (stop.warning) popEl.appendChild(el('div', '', `⚠️ ${stop.warning}`));
    marker.bindPopup(popEl);
  });

  if (latlngs.length > 1) {
    window.L.polyline(latlngs, { color: '#0d9488', weight: 3, opacity: 0.65, dashArray: '6 6' }).addTo(map);
    map.fitBounds(latlngs, { padding: [26, 26] });
  }
  setTimeout(() => {
    if (activeLeafletMap === map && mapEl.isConnected) map.invalidateSize();
  }, 180);
}

function renderEmergencyVetGuide(wrap) {
  const vet = window.EMERGENCY_VET_GUIDE;
  if (!vet) return;

  // Acil Hatlar & 7/24 Veteriner
  const hotlinePanel = el('section', 'panel');
  const hTitle = el('h2');
  hTitle.append(icon('fa-solid fa-kit-medical'), ' ' + vet.title);
  hotlinePanel.appendChild(hTitle);

  const hotlineGrid = el('div', 'vet-hotline-grid');
  (vet.hotlines || []).forEach(h => {
    const card = el('div', 'vet-hotline-card');
    const cTitle = el('h3');
    cTitle.append(icon(h.icon), ' ' + h.name);
    const callBtn = el('a', 'vet-call-btn');
    callBtn.href = safeHref(h.tel, true);
    callBtn.append(icon('fa-solid fa-phone'), ` Ara: ${h.phone}`);
    card.append(cTitle, el('p', '', h.desc), callBtn);
    hotlineGrid.appendChild(card);
  });
  hotlinePanel.appendChild(hotlineGrid);

  const actionRow = el('div', 'guide-doc-row guide-doc-row-stack');
  if (vet.mapsUrl) {
    const mapsLink = el('a', 'doc-link');
    mapsLink.href = safeHref(vet.mapsUrl);
    mapsLink.target = '_blank';
    mapsLink.rel = 'noopener noreferrer';
    mapsLink.append(icon('fa-solid fa-location-arrow'), ' Yakındaki 7/24 Nöbetçi Veterinerler (Harita)');
    actionRow.appendChild(mapsLink);
  }
  if (window.CLUB_WHATSAPP_URL) {
    const waLink = el('a', 'doc-link');
    waLink.href = safeHref(window.CLUB_WHATSAPP_URL);
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.append(icon('fa-brands fa-whatsapp'), ' Boğaziçi Hayvan WhatsApp Grubu');
    actionRow.appendChild(waLink);
  }
  hotlinePanel.appendChild(actionRow);

  // İlk Yardım Rehberi
  const aidPanel = el('section', 'panel');
  const aidTitle = el('h2');
  aidTitle.append(icon('fa-solid fa-hand-holding-medical'), ' Acil Durum İlk Yardım Rehberi');
  aidPanel.appendChild(aidTitle);

  const aidList = el('div', 'first-aid-list');
  (vet.firstAid || []).forEach(item => {
    const card = el('div', 'first-aid-card');
    const t = el('h3');
    t.append(icon(item.icon), ' ' + item.title);
    const ul = el('ul');
    (item.steps || []).forEach(s => ul.appendChild(el('li', '', s)));
    card.append(t, ul);
    aidList.appendChild(card);
  });
  aidPanel.appendChild(aidList);

  // 15 Saniyelik Kampüs İlk Yardım Kartları (Yap / Kesinlikle Yapma)
  const quickPanel = el('section', 'panel');
  const quickTitle = el('h2');
  quickTitle.append(icon('fa-solid fa-bolt'), ' 15 Saniyelik Hızlı İlk Yardım');
  quickPanel.appendChild(quickTitle);

  const quickAidDefs = [
    {
      title: 'Zehirlenme Şüphesi (Köpürme, Titreme, Kusma)',
      icon: 'fa-solid fa-skull-crossbones',
      doList: ['Hemen kliniği ara ve tahmini süreyi bildir', 'Ağzında görünen katı kalıntı varsa dikkatle al', 'Sakin, sıcak ve karanlık bir taşıma kutusuna koy'],
      dontList: ['Kesinlikle süt, yoğurt veya tuzlu su içirip kusturmaya çalışma', 'Veteriner onayı olmadan insan ilacı verme']
    },
    {
      title: 'Trafik / Yüksekten Düşme Travması',
      icon: 'fa-solid fa-car-burst',
      doList: ['Sert bir karton veya ceketle omurgasını bükmeden destekle', 'Kanama varsa temiz bezle hafif sabit baskı uygula', 'Şok riskine karşı üzerini ince bir örtüyle sıcak tut'],
      dontList: ['Bacaklarını veya boynunu çekiştirme, sarsarak kaldırma', 'Su veya mama vermeye zorlama']
    },
    {
      title: 'Annesiz Yavru Kedi Buldum',
      icon: 'fa-solid fa-baby',
      doList: ['Önce 2-3 saat uzaktan gözlemle; anne yemek aramaya gitmiş olabilir', 'Yavru soğuksa sıcak su torbasını havluya sarıp vücut ısısını yükselt', 'Sadece kedi süt tozu (veteriner/petshop) ile besle'],
      dontList: ['Kesinlikle inek sütü verme (şiddetli ishal yapar)', 'Soğuk/hipotermik yavruyu ısıtmadan besleme']
    },
    {
      title: 'Göz / Üst Solunum Sıkıntısı',
      icon: 'fa-solid fa-eye-dropper',
      doList: ['Ilık serum fizyolojik + temiz gazlı bezle çapakları nazikçe sil', 'İştahını açmak için ılık yaş mama sun ve fotoğrafını BUHAY grubuna at'],
      dontList: ['Çay demi, kolonya veya kortizonlu insan göz damlası sürme', 'Aynı bezle iki gözü birden silme (enfeksiyonu yayar)']
    }
  ];

  const qaList = el('div', 'quick-aid-list');
  quickAidDefs.forEach((qa, i) => {
    const det = document.createElement('details');
    det.className = 'quick-aid-card';
    if (i === 0) det.open = true;
    const sum = document.createElement('summary');
    sum.append(icon(qa.icon), ' ', el('span', '', qa.title));
    det.appendChild(sum);
    const body = el('div', 'qa-body');
    const doBox = el('div', 'qa-col qa-do');
    doBox.appendChild(el('strong', '', '✅ Yapılması Gerekenler'));
    const doUl = el('ul');
    qa.doList.forEach(s => doUl.appendChild(el('li', '', s)));
    doBox.appendChild(doUl);

    const dontBox = el('div', 'qa-col qa-dont');
    dontBox.appendChild(el('strong', '', '⛔ Kesinlikle Yapma'));
    const dontUl = el('ul');
    qa.dontList.forEach(s => dontUl.appendChild(el('li', '', s)));
    dontBox.appendChild(dontUl);

    body.append(doBox, dontBox);
    det.appendChild(body);
    qaList.appendChild(det);
  });
  quickPanel.append(qaList, createVetDisclaimer());

  // 3 Adımlı Hızlı BUHAY İhbar Sihirbazı
  const wizPanel = el('section', 'panel ihbar-panel');
  const wizTitle = el('h2');
  wizTitle.append(icon('fa-solid fa-bullhorn'), ' 3 Adımda Hızlı BUHAY İhbarı');
  const wizSub = el('p', '', 'Yaralı, hasta veya terk edilmiş bir can gördüğünüzde düzenli ihbar metnini 10 saniyede hazırlayıp gruba iletin.');
  const wizGrid = el('div', 'ihbar-grid');

  const locSel = document.createElement('select');
  locSel.setAttribute('aria-label', 'Kampüs seçin');
  ['Kuzey Kampüs', 'Güney Kampüs', 'Anadolu Hisarı', 'Uçaksavar', 'Diğer / Kampüs Çevresi'].forEach(v => {
    const o = document.createElement('option');
    o.value = v; o.textContent = v;
    locSel.appendChild(o);
  });

  const condSel = document.createElement('select');
  condSel.setAttribute('aria-label', 'Durum seçin');
  [
    '🚨 Yaralı / Kanama / Travma (Acil)',
    '🤒 Hasta / Halsiz / Göz-Solunum Sıkıntısı',
    '🍼 Annesiz Yavru Kedi / Köpek',
    '🏷️ Tasmalı / Yeni Terk Edilmiş Can',
    '🔍 Kayıp Can Görüldü'
  ].forEach(v => {
    const o = document.createElement('option');
    o.value = v; o.textContent = v;
    condSel.appendChild(o);
  });

  const noteIn = document.createElement('input');
  noteIn.type = 'text';
  noteIn.maxLength = 140;
  noteIn.placeholder = 'Konum detayı (Örn: Kütüphane önü)';
  noteIn.setAttribute('aria-label', 'Kısa konum ve durum notu');

  const sendWizBtn = el('button', 'submit-btn btn-red');
  sendWizBtn.type = 'button';
  sendWizBtn.append(icon('fa-brands fa-whatsapp'), ' İhbar Metni Oluştur & Gönder');
  sendWizBtn.addEventListener('click', async () => {
    const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const text = [
      `🚨 *BUHAY HIZLI İHBAR* (${nowStr})`,
      `📍 *Kampüs:* ${locSel.value}`,
      `🩺 *Durum:* ${condSel.value}`,
      noteIn.value.trim() ? `📝 *Not:* ${noteIn.value.trim()}` : '',
      '_(Kampüs Patileri uygulamasından oluşturuldu)_'
    ].filter(Boolean).join('\n');
    const copied = await copyText(text);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    showToast(copied ? 'İhbar metni panoya kopyalandı ve WhatsApp açıldı!' : 'WhatsApp ihbar metni hazırlandı!', 'success');
  });

  wizGrid.append(locSel, condSel);
  wizPanel.append(wizTitle, wizSub, wizGrid, noteIn, sendWizBtn);

  // Kampüs Canları Mini Rehberi (Yeni Öğrenciler İçin 5 Kart)
  const miniPanel = el('section', 'panel');
  const miniTitle = el('h2');
  miniTitle.append(icon('fa-solid fa-book-open-reader'), ' Kampüs Canları Mini Rehberi');
  const miniGrid = el('div', 'mini-guide-grid');
  [
    ['fa-solid fa-ear-listen', 'Kulak Çentiği Ne Demek?', 'Sol veya sağ kulağındaki küçük V çentiği, o kedinin kısırlaştırıldığını ve aşılandığını gösterir.'],
    ['fa-solid fa-ban', 'Zararlı Yiyecekler', 'İnek sütü, çikolata, soğan/sarımsak, üzüm, baharatlı/tuzlu yemekler ve pişmiş tavuk kemiği kesinlikle verilmemelidir.'],
    ['fa-solid fa-house-chimney', 'Kedi Evi & Mama Kuralları', 'Mama kaplarını yağmur almayan kenarlara koyun; ıslanmış/ekşimiş mamaları temizleyip su kaplarını tazeleyin.'],
    ['fa-solid fa-paw', 'Yavru Kediye Yaklaşım', 'Anne yemek aramaya gitmiş olabilir; 2-3 saat uzaktan gözlemlemeden yavruyu yuvasından ayırmayın.'],
    ['fa-solid fa-scissors', 'Kısırlaştırma Neden Önemli?', 'Kontrolsüz üremeyi, kavga yaralanmalarını ve ölümcül enfeksiyonları önleyerek kampüs canlarının ömrünü uzatır.']
  ].forEach(([ic, t, d]) => {
    const c = el('div', 'mini-guide-card');
    c.append(icon(ic), el('strong', '', t), el('p', '', d));
    miniGrid.appendChild(c);
  });
  miniPanel.append(miniTitle, miniGrid);

  wrap.append(wizPanel, hotlinePanel, quickPanel, miniPanel, aidPanel);
}

async function mountWeatherBanner(slot) {
  const render = data => {
    if (!data || !slot.isConnected) return;
    const temp = Math.round(data.temp);
    const rainy = data.precip > 0 || [51,53,55,61,63,65,71,73,75,80,81,82,95].includes(data.code);
    const cold = temp <= 8;
    const weatherTone = rainy ? ' weather-rain' : (cold ? ' weather-cold' : ' weather-sunny');
    const box = el('div', 'weather-banner' + weatherTone);
    const ic = rainy ? 'fa-solid fa-cloud-rain' : (cold ? 'fa-solid fa-snowflake' : 'fa-solid fa-sun');
    const txt = el('div');
    const headline = `Boğaziçi Hava Durumu: ${temp}°C` + (rainy ? ' • Yağışlı' : (cold ? ' • Serin' : ' • Açık / Uygun'));
    const tip = rainy
      ? 'Yağışlı hava: Açık alanlarda kedi yoksa mama bırakmayın; Güney Lounge ve Çarşı\'yı kontrol edin.'
      : (cold ? 'Hava serin: Kedi evlerini ve kapalı sığınaklardaki canları kontrol etmeyi unutmayın.' : 'Besleme için hava uygun. Su kaplarını da kontrol etmeyi unutmayın.');
    txt.append(el('strong', '', headline), el('small', '', tip));
    box.append(icon(ic), txt);
    slot.textContent = '';
    slot.appendChild(box);
  };

  if (weatherCache && Date.now() - weatherCache.ts < 20 * 60 * 1000) {
    render(weatherCache);
    return;
  }
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.0865&longitude=29.0445&current=temperature_2m,precipitation,weather_code&timezone=Europe%2FIstanbul', ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return;
    const json = await res.json();
    if (!json.current) return;
    weatherCache = {
      temp: json.current.temperature_2m,
      precip: json.current.precipitation || 0,
      code: json.current.weather_code || 0,
      ts: Date.now()
    };
    render(weatherCache);
  } catch (e) { /* çevrimdışıyken sessizce gizle */ }
  finally {
    if (timer) clearTimeout(timer);
  }
}

function renderGuide(grid) {
  syncSearchVisibility();
  const guides = window.FEEDING_GUIDES || {};
  const isEmergency = currentGuideCampus === 'acil';
  const guide = guides[currentGuideCampus] || guides.kuzey;

  if (activeLeafletMap) {
    activeLeafletMap.remove();
    activeLeafletMap = null;
  }
  grid.textContent = '';

  if (!isEmergency && !guide) {
    const empty = el('div', 'empty-state');
    empty.append(icon('fa-solid fa-route'), el('p', '', 'Besleme rehberi yüklenemedi.'));
    grid.appendChild(empty);
    return;
  }

  const wrap = el('div', 'guide-wrap');

  // Kampüs / rehber geçişi (5 sekme)
  const switcher = el('div', 'guide-switcher');
  switcher.setAttribute('role', 'tablist');
  switcher.setAttribute('aria-label', 'Kampüs ve rehber seçimi');
  ['kuzey', 'guney', 'hisar', 'kopek'].forEach(id => {
    const g = guides[id];
    if (!g) return;
    const btn = el('button', 'guide-tab-btn' + (currentGuideCampus === id ? ' active' : ''));
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(currentGuideCampus === id));
    const tabIcon = id === 'kopek' ? 'fa-solid fa-dog' : 'fa-solid fa-compass';
    btn.append(icon(tabIcon), ` ${g.shortLabel} (${g.stops.length})`);
    btn.addEventListener('click', () => {
      if (currentGuideCampus !== id) {
        currentGuideCampus = id;
        const si = $('search-input');
        if (si && si.value) { si.value = ''; syncSearchClear(); }
        renderAnimals();
      }
    });
    switcher.appendChild(btn);
  });

  const acilBtn = el('button', 'guide-tab-btn guide-tab-emergency' + (isEmergency ? ' active' : ''));
  acilBtn.type = 'button';
  acilBtn.setAttribute('role', 'tab');
  acilBtn.setAttribute('aria-selected', String(isEmergency));
  acilBtn.append(icon('fa-solid fa-kit-medical'), ' Acil & Vet');
  acilBtn.addEventListener('click', () => {
    if (currentGuideCampus !== 'acil') {
      currentGuideCampus = 'acil';
      const si = $('search-input');
      if (si && si.value) { si.value = ''; syncSearchClear(); }
      renderAnimals();
    }
  });
  switcher.appendChild(acilBtn);

  wrap.appendChild(switcher);

  if (isEmergency) {
    renderEmergencyVetGuide(wrap);
    grid.appendChild(wrap);
    return;
  }

  if (guide.id === 'kopek') {
    wrap.appendChild(createHaydutMedCard());
  }

  // Canlı Boğaziçi hava durumu & yağmur uyarısı
  const weatherSlot = el('div');
  wrap.appendChild(weatherSlot);
  mountWeatherBanner(weatherSlot);

  const progress = getGuideProgress();
  const doneSet = new Set(Array.isArray(progress.done[guide.id]) ? progress.done[guide.id] : []);
  const searchText = normalizeText($('search-input').value);

  // Özet ve Kurallar Paneli
  const infoPanel = el('section', 'panel');
  const headRow = el('div', 'guide-header-row');
  const title = el('h2');
  title.append(icon('fa-solid fa-bowl-rice'), ' ' + guide.title);
  headRow.append(title, el('span', 'guide-year', guide.year));
  infoPanel.appendChild(headRow);

  if (guide.featuredImage) {
    const fig = el('figure', 'guide-featured');
    const img = document.createElement('img');
    img.src = guide.featuredImage.src;
    img.alt = guide.featuredImage.caption || guide.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
    img.addEventListener('click', () => openImageZoom(guide.featuredImage.src, guide.featuredImage.caption));
    fig.append(img, el('figcaption', '', guide.featuredImage.caption));
    infoPanel.appendChild(fig);
  }

  const factsGrid = el('div', 'facts-grid');
  (guide.quickFacts || []).forEach(f => {
    const card = el('div', 'fact-card');
    const txt = el('div');
    txt.append(el('small', '', f.label), el('span', '', f.value));
    card.append(icon(f.icon), txt);
    factsGrid.appendChild(card);
  });
  infoPanel.appendChild(factsGrid);

  const details = el('details', 'guide-rules-details');
  const summary = el('summary');
  const sumLeft = el('span');
  sumLeft.append(icon('fa-solid fa-circle-info'), ' Besleme Kuralları & Önemli Notlar');
  const chev = icon('fa-solid fa-chevron-down chevron');
  summary.append(sumLeft, chev);
  details.appendChild(summary);

  const ul = el('ul', 'guide-rules-list');
  (guide.rules || []).forEach(r => ul.appendChild(el('li', '', r)));
  details.appendChild(ul);
  infoPanel.appendChild(details);

  const docRow = el('div', 'guide-doc-row');
  const mapBtn = el('button', 'doc-link');
  mapBtn.type = 'button';
  mapBtn.append(icon('fa-solid fa-map-location-dot'), guideMapVisible ? ' Haritayı Gizle' : ' Haritada Göster');
  mapBtn.addEventListener('click', () => {
    guideMapVisible = !guideMapVisible;
    renderAnimals();
  });
  docRow.appendChild(mapBtn);

  if (guide.docUrl) {
    const docLink = el('a', 'doc-link');
    docLink.href = safeHref(guide.docUrl);
    docLink.target = '_blank';
    docLink.rel = 'noopener noreferrer';
    docLink.append(icon('fa-solid fa-file-lines'), ' Orijinal Belge');
    docRow.appendChild(docLink);
  }

  if (window.CLUB_WHATSAPP_URL) {
    const waLink = el('a', 'doc-link');
    waLink.href = safeHref(window.CLUB_WHATSAPP_URL);
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.append(icon('fa-brands fa-whatsapp'), ' Boğaziçi Hayvan Grubu');
    docRow.appendChild(waLink);
  }
  infoPanel.appendChild(docRow);

  const filteredStops = searchText
    ? guide.stops.filter(s => matchesSearch([s.name, s.portion, s.tag, s.note, s.warning], searchText))
    : guide.stops;

  if (guideMapVisible) {
    const mapBox = el('div', 'guide-map-box');
    infoPanel.appendChild(mapBox);
    const mapGuide = (searchText && filteredStops.length) ? { ...guide, stops: filteredStops } : guide;
    requestAnimationFrame(() => mountGuideMap(mapBox, mapGuide, doneSet));
  }

  // Rota Durakları Paneli
  const routePanel = el('section', 'panel');
  const totalStops = guide.stops.length;
  const doneCount = doneSet.size;
  const pct = totalStops ? Math.round((doneCount / totalStops) * 100) : 0;

  const progHead = el('div', 'guide-progress-head');
  const progLabel = el('span', '', `Bugünkü İlerleme: ${doneCount} / ${totalStops} durak (%${pct})`);
  if (pct === 100 && totalStops > 0) {
    progLabel.append(' ', el('span', 'tour-done-badge', '🎉 Tur Tamamlandı!'));
  }
  progHead.appendChild(progLabel);

  const progActions = el('div', 'guide-prog-actions');
  const shareReportBtn = el('button', 'guide-report-btn');
  shareReportBtn.type = 'button';
  shareReportBtn.append(icon('fa-brands fa-whatsapp'), ' Rapor Paylaş');
  shareReportBtn.addEventListener('click', async () => {
    const missingStops = guide.stops.filter(s => !doneSet.has(s.order)).map(s => s.name);
    const todayStr = new Date().toLocaleDateString('tr-TR');
    const lines = [
      `🐾 *Kampüs Patileri — ${guide.title} Raporu* (${todayStr})`,
      `✅ Tamamlanan: ${doneCount}/${totalStops} durak (%${pct})`,
      missingStops.length
        ? `⏳ Eksik Duraklar: ${missingStops.slice(0, 6).join(', ')}${missingStops.length > 6 ? ` (+${missingStops.length - 6})` : ''}`
        : '🎉 Tüm duraklar tamamlandı!'
    ];
    const reportText = lines.join('\n');
    const waUrl = `https://wa.me/?text=${encodeURIComponent(reportText)}`;
    await copyText(reportText);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast('Besleme raporu hazırlandı! 📋', 'success');
  });
  progActions.appendChild(shareReportBtn);

  const calRemBtn = el('button', 'guide-reset-btn');
  calRemBtn.type = 'button';
  calRemBtn.append(icon('fa-solid fa-calendar-plus'), ' Hatırlatıcı');
  calRemBtn.addEventListener('click', () => {
    downloadIcsReminder(
      `buhay-${guide.id}-besleme.ics`,
      `BUHAY ${guide.shortLabel} Besleme Nöbeti`,
      `${guide.title} (${guide.stops.length} durak) ${guide.id === 'kopek' ? 'gün aşırı' : 'haftalık'} besleme hatırlatıcısı.`,
      guide.id === 'kopek' ? 'FREQ=DAILY;INTERVAL=2' : 'FREQ=WEEKLY;INTERVAL=1'
    );
  });
  progActions.appendChild(calRemBtn);

  if (doneCount > 0) {
    const resetBtn = el('button', 'guide-reset-btn');
    resetBtn.type = 'button';
    resetBtn.append(icon('fa-solid fa-rotate-left'), ' Sıfırla');
    resetBtn.addEventListener('click', () => {
      const state = getGuideProgress();
      state.done[guide.id] = [];
      saveGuideProgress(state);
      renderAnimals();
      showToast('Rota ilerlemesi sıfırlandı.');
    });
    progActions.appendChild(resetBtn);
  }
  progHead.appendChild(progActions);

  const progBar = el('div', 'guide-progress-bar' + (pct === 100 && totalStops > 0 ? ' complete' : ''));
  const progFill = el('div', 'guide-progress-fill');
  progFill.style.width = pct + '%';
  progBar.appendChild(progFill);

  const routeList = el('div', 'route-list');

  if (filteredStops.length === 0) {
    const empty = el('div', 'empty-state');
    empty.append(icon('fa-solid fa-route'), el('p', '', 'Aramanızla eşleşen besleme durağı bulunamadı.'));
    routeList.appendChild(empty);
  } else {
    filteredStops.forEach(stop => {
      const isDone = doneSet.has(stop.order);
      const item = el('div', 'route-stop' + (isDone ? ' done' : ''));
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-pressed', String(isDone));

      const num = el('div', 'stop-num');
      if (isDone) {
        num.appendChild(icon('fa-solid fa-check'));
      } else {
        num.textContent = String(stop.order);
      }

      const body = el('div', 'stop-body');
      const top = el('div', 'stop-top');
      top.appendChild(el('span', 'stop-title', stop.name));
      body.appendChild(top);

      const chips = el('div', 'stop-chips');
      if (stop.portion) {
        const pChip = el('span', 'stop-chip');
        pChip.append(icon('fa-solid fa-utensils'), ' ' + stop.portion);
        chips.appendChild(pChip);
      }
      if (stop.tag) {
        const tChip = el('span', 'stop-chip stop-chip-tag');
        tChip.append(icon('fa-solid fa-clock'), ' ' + stop.tag);
        chips.appendChild(tChip);
      }
      if (chips.childNodes.length) body.appendChild(chips);

      if (stop.note) {
        body.appendChild(el('p', 'stop-note', stop.note));
      }
      if (stop.warning) {
        const warn = el('div', 'stop-warning');
        warn.append(icon('fa-solid fa-triangle-exclamation'), el('span', '', stop.warning));
        body.appendChild(warn);
      }

      // Durak fotoğrafları (dokununca büyüt)
      if (Array.isArray(stop.images) && stop.images.length) {
        const photos = el('div', 'stop-photos');
        stop.images.forEach((src, i) => {
          const thumb = document.createElement('img');
          thumb.className = 'stop-thumb';
          thumb.src = src;
          thumb.alt = `${stop.name} fotoğraf ${i + 1}`;
          thumb.loading = 'lazy';
          thumb.addEventListener('error', () => { if (thumb.src !== PLACEHOLDER_IMG) thumb.src = PLACEHOLDER_IMG; });
          thumb.addEventListener('click', e => {
            e.stopPropagation();
            openImageZoom(src, `${stop.name} — Besleme Noktası`, `${stop.name} — Besleme Noktası`, stop.images, i);
          });
          photos.appendChild(thumb);
        });
        body.appendChild(photos);
      }

      // Bu durakta yaşayan kediler / köpekler
      const nearby = findStopAnimals(stop);
      if (nearby.length) {
        const animalRow = el('div', 'stop-animals');
        nearby.slice(0, 10).forEach(pet => {
          const chip = el('button', 'stop-animal-chip');
          chip.type = 'button';
          chip.append(icon(pet.type === 'dog' ? 'fa-solid fa-dog' : 'fa-solid fa-cat'), ' ' + pet.name);
          chip.addEventListener('click', e => {
            e.stopPropagation();
            openDetailModal(pet);
          });
          animalRow.appendChild(chip);
        });
        body.appendChild(animalRow);
      }

      const toggleDone = () => {
        const state = getGuideProgress();
        const list = new Set(Array.isArray(state.done[guide.id]) ? state.done[guide.id] : []);
        if (list.has(stop.order)) {
          list.delete(stop.order);
        } else {
          list.add(stop.order);
          vibrate(30);
          recordDailyActivity();
        }
        state.done[guide.id] = Array.from(list);

        if (list.size === totalStops && !state.rewarded[guide.id]) {
          state.rewarded[guide.id] = true;
          saveGuideProgress(state);
          updateScore(20);
          launchCelebration();
          showToast(`🎉 ${guide.title} tamamlandı! +20 iyilik puanı kazandınız.`, 'success', 4200);
        } else {
          saveGuideProgress(state);
        }
        renderAnimals();
      };

      item.append(num, body);
      item.addEventListener('click', toggleDone);
      item.addEventListener('keydown', e => {
        if (e.target !== item) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleDone();
        }
      });

      routeList.appendChild(item);
    });
  }

  routePanel.append(progHead, progBar, routeList);
  wrap.append(infoPanel, routePanel);
  grid.appendChild(wrap);
}

// ---------------------------------------------------------------------------
// PWA Kurulum & Google Sheets Canlı Güncelleme
// ---------------------------------------------------------------------------
async function triggerPWAInstall() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  try {
    await deferredInstallPrompt.userChoice;
  } catch (e) { /* önemsiz */ }
  deferredInstallPrompt = null;
  const btn = $('install-btn');
  if (btn) btn.hidden = true;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { field += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows;
}

async function syncFromGoogleSheets(btn) {
  if (btn) {
    btn.disabled = true;
    btn.textContent = '';
    btn.append(icon('fa-solid fa-spinner fa-spin'), ' Güncelleniyor...');
  }
  const sheetUrl = id => `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
  const fetchOpts = ctrl ? { signal: ctrl.signal } : undefined;
  try {
    const [medRes, treatRes, vaxRes, taskRes] = await Promise.all([
      fetch(sheetUrl('1hv0Tjf1yxBQc_Hc3bLiMJMQwz9NoLs86shRvTps3hFU'), fetchOpts),
      fetch(sheetUrl('1A0wCO6exrGO7PkbM7YrULq4m9dQ4Ct5HKCrPpSOJOKU'), fetchOpts),
      fetch(sheetUrl('1-LTM27MLLHsDu5YcQz63hNgaSybCTGUwxur6K6RNK9c'), fetchOpts),
      fetch(sheetUrl('1vCF20Y6FM_e7wFDyZBThhxRSLt9I7R8Pc4yxhS4TzPM'), fetchOpts)
    ]);
    if (!medRes.ok || !treatRes.ok || !vaxRes.ok || !taskRes.ok) throw new Error('HTTP');
    const [medTxt, treatTxt, vaxTxt, taskTxt] = await Promise.all([
      medRes.text(), treatRes.text(), vaxRes.text(), taskRes.text()
    ]);

    const medicines = parseCSV(medTxt).slice(1).filter(r => r[0]).map(r => ({
      name: r[0].charAt(0).toLocaleUpperCase('tr-TR') + r[0].slice(1),
      type: r[1] || '',
      purpose: r[2] || '',
      expiry: r[3] || '',
      opened: r[4] || '',
      location: r[5] || 'İlaç kutusu',
      qty: r[6] || '',
      updated: r[7] || ''
    }));

    const treatments = parseCSV(treatTxt).slice(1).filter(r => r[1] && (r[0] || r[8] || r[9] || r[10])).map(r => {
      const st = r[0] || 'Takipte';
      const stL = normalizeText(st);
      const clinic = normalizeText(r[7]) === 'gitmedi' ? '' : (r[7] || '');
      return {
        name: r[1],
        status: st,
        startDate: r[2] || '',
        endDate: r[3] || '',
        location: r[6] || '',
        clinic,
        diagnosis: r[9] || r[8] || '',
        treatment: r[10] || '',
        active: ['veterinerde', 'nispetiyede', 'animalliada', 'yatış', 'kalış', 'geçici'].some(k => stL.includes(k))
      };
    });

    const vaxRaw = [];
    let cur = null;
    for (const r of parseCSV(vaxTxt).slice(1)) {
      const c0 = r[0] || '', c1 = r[1] || '', c2 = r[2] || '';
      if (!c0 && !c1 && !c2) continue;
      const c0L = normalizeText(c0);
      if (cur && (!c0 || ['2. doz', 'yakalanamadı', 'kayboldu', 'kötü durum', 'sahiplenildi', 'hafta'].some(k => c0L.includes(k)))) {
        if (c0) cur.notes.push(c0);
        if (c1 || c2) cur.doses.push({ date: c1, dose: c2 });
      } else {
        cur = { name: c0, doses: (c1 || c2) ? [{ date: c1, dose: c2 }] : [], notes: [] };
        vaxRaw.push(cur);
      }
    }
    const vaccines = vaxRaw.map(v => {
      const nl = normalizeText(v.name);
      const oneOk = nl.includes('1doz yeterli') || nl.includes('1 doz yeterli');
      let missing = v.notes.some(n => normalizeText(n).includes('yapılmadı'));
      let hasD2 = false;
      const parts = [];
      v.doses.forEach(d => {
        const dl = normalizeText(d.dose);
        if (dl.includes('yapılmadı')) missing = true;
        if (dl.includes('2')) hasD2 = true;
        const p = [d.dose, d.date ? `(${d.date})` : ''].filter(Boolean).join(' ');
        if (p) parts.push(p);
      });
      if (!oneOk && !hasD2 && v.doses.length === 1 && !normalizeText(v.doses[0].date).includes('yapıldı') && !nl.includes('2 doz')) missing = true;
      return {
        name: v.name.replace(/\s*\(.*?\)\s*/g, '').trim(),
        summary: 'Karma: ' + (parts.length ? parts.join(', ') : 'Kayıt var') + (v.notes.length ? ' — ' + v.notes.join('; ') : ''),
        missing
      };
    });

    const tasks = parseCSV(taskTxt).slice(1).map((r, i) => ({
      id: i + 1,
      title: r[3] ? r[3].charAt(0).toLocaleUpperCase('tr-TR') + r[3].slice(1) : '',
      owner: r[4] || '',
      due: r[1] || '',
      note: r[5] || '',
      done: String(r[0] || '').toUpperCase() === 'TRUE'
    })).filter(t => t.title);

    const livePayload = { medicines, treatments, vaccines, tasks, lastSyncedAt: Date.now() };
    window.BUHAY_DATA = { ...(window.BUHAY_DATA || {}), ...livePayload };
    try { localStorage.setItem(STORAGE_KEYS.buhayLive, JSON.stringify(livePayload)); } catch (e) { /* önemsiz */ }

    showToast(`Güncellendi: ${medicines.length} ilaç, ${treatments.length} tedavi, ${vaccines.length} aşı, ${tasks.length} görev.`, 'success', 4200);
    if (currentType === 'system' || currentType === 'buhay') renderAnimals();
  } catch (err) {
    showToast('Tablolar çekilemedi. İnternet bağlantınızı kontrol edin.', 'error', 4000);
  } finally {
    if (timer) clearTimeout(timer);
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.textContent = '';
      btn.append(icon('fa-solid fa-cloud-arrow-down'), ' Tablolardan Şimdi Güncelle');
    }
  }
}

// ---------------------------------------------------------------------------
// Bu Kedi Hangisi? (Hızlı Kedi Tanıma Yardımcısı)
// ---------------------------------------------------------------------------
const IDENTIFY_CLUES = [
  { id: 'eye', label: '👁️ Tek gözlü / kısık göz', kws: ['tek göz', 'kısık', 'göz yapı', 'gözleri'] },
  { id: 'tail', label: '〰️ Kuyruğu yamuk', kws: ['kuyruğu yamuk'] },
  { id: 'tuxedo', label: '🤵 Smokin / siyah-beyaz', kws: ['smokin', 'tuxedo', 'beyaz'] },
  { id: 'orange', label: '🧡 Turuncu / sarman', kws: ['turuncu', 'sarı', 'portakal', 'cheddar', 'kiremit', 'tarçın', 'karamel'] },
  { id: 'chubby', label: '🐱 Tombul / şişman', kws: ['tombul', 'şişman', 'kilo', 'devasa', 'kafa/vücut'] },
  { id: 'fungus', label: '👃 Mantar / burun sorunu', kws: ['mantar', 'burun', 'burnunda'] },
  { id: 'fip', label: '💪 FIP atlatmış', kws: ['fip'] },
  { id: 'noNotch', label: '👂 Kulak çentiği yok', kws: ['çentiği yok'] },
  { id: 'tiny', label: '🐾 Çok minik / yavru', kws: ['minik', 'bacakları kısa', 'yaşı yetmiyor'] },
  { id: 'friendly', label: '💬 Konuşkan / uyuklayan', kws: ['konuşkan', 'uyuklama', 'derse katılır'] },
  { id: 'shy', label: '🫣 Kaçıngan / çekingen', kws: ['kaçıngan', 'sevmez', 'yüz vermez'] }
];

function openIdentifyModal() {
  selectedIdClues.clear();
  compareIds.clear();
  $('id-region').value = 'all';
  const cluesBox = $('id-clues');
  cluesBox.textContent = '';
  IDENTIFY_CLUES.forEach(c => {
    const btn = el('button', 'id-clue-btn', c.label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      if (selectedIdClues.has(c.id)) {
        selectedIdClues.delete(c.id);
        btn.classList.remove('active');
      } else {
        selectedIdClues.add(c.id);
        btn.classList.add('active');
      }
      renderIdentifyResults();
    });
    cluesBox.appendChild(btn);
  });
  renderIdentifyResults();
  openModal($('identify-modal'));
}

function renderIdentifyResults() {
  const resBox = $('id-results');
  resBox.textContent = '';
  const reg = $('id-region').value;
  const activeClues = IDENTIFY_CLUES.filter(c => selectedIdClues.has(c.id));

  let candidates = animals.filter(a => a.type === 'cat' && a.status !== 'Aramızdan Ayrıldı');
  if (reg === 'kuzey') {
    candidates = candidates.filter(a => getCatCampus(a) === 'kuzey');
  } else if (reg !== 'all') {
    const kws = REGION_KEYWORDS[reg] || [];
    candidates = candidates.filter(a => kws.some(kw => normalizeText(a.location).includes(kw)));
  }

  const scored = candidates.map(a => {
    const hay = normalizeText([a.name, a.location, a.notes, a.health, a.neutered, ...(a.traits || [])].join(' '));
    let score = 0;
    const matchedLabels = [];
    activeClues.forEach(c => {
      if (c.kws.some(kw => hay.includes(normalizeText(kw)))) {
        score++;
        matchedLabels.push(c.label);
      }
    });
    return { cat: a, score, matchedLabels };
  }).filter(x => activeClues.length === 0 || x.score > 0);

  scored.sort((a, b) => b.score - a.score);

  if (reg === 'all' && activeClues.length === 0) {
    resBox.appendChild(el('p', 'field-help', 'Eşleşen kedileri görmek için yukarıdan bölge veya en az bir özellik seçin.'));
    return;
  }

  if (!scored.length) {
    resBox.appendChild(el('p', 'field-help', 'Bu kombinasyonla eşleşen kedi bulunamadı; bir özelliği kaldırarak tekrar deneyin.'));
    return;
  }

  // Seçili 2 kediyi yan yana karşılaştırma kutusu
  const compareCats = Array.from(compareIds)
    .map(id => animals.find(a => a.id === id))
    .filter(Boolean);
  if (compareCats.length > 0) {
    const cBox = el('div', 'compare-box');
    const cHead = el('div', 'compare-head');
    cHead.appendChild(el('strong', '', compareCats.length === 2 ? 'Yan Yana Karşılaştırma' : 'Karşılaştırmak için 1 kedi daha seçin'));
    const cClear = el('button', 'compare-clear-btn', 'Temizle');
    cClear.type = 'button';
    cClear.addEventListener('click', () => {
      compareIds.clear();
      renderIdentifyResults();
    });
    cHead.appendChild(cClear);
    cBox.appendChild(cHead);

    const cGrid = el('div', 'compare-grid');
    compareCats.forEach(c => {
      const col = el('div', 'compare-col');
      const ci = document.createElement('img');
      ci.src = c.image || PLACEHOLDER_IMG;
      ci.alt = c.name;
      ci.addEventListener('error', () => { if (ci.src !== PLACEHOLDER_IMG) ci.src = PLACEHOLDER_IMG; });
      col.append(
        ci,
        el('strong', '', c.name),
        el('small', 'compare-loc', c.location || 'Kampüs'),
        el('p', 'compare-meta', [cleanField(c.gender), cleanField(String(c.neutered || '').split('—')[0])].filter(Boolean).join(' • ') || 'Bilgi eklenmedi'),
        el('p', 'compare-note', cleanField(c.notes) || cleanField(c.health) || 'Özel not yok')
      );
      const openBtn = el('button', 'compare-open-btn', 'Profili Aç');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => {
        closeModal($('identify-modal'));
        openDetailModal(c);
      });
      col.appendChild(openBtn);
      cGrid.appendChild(col);
    });
    cBox.appendChild(cGrid);
    resBox.appendChild(cBox);
  }

  scored.slice(0, 12).forEach(({ cat, matchedLabels }) => {
    const rowWrap = el('div', 'id-match-wrap');
    const row = el('button', 'id-match');
    row.type = 'button';
    const img = document.createElement('img');
    img.src = cat.image || PLACEHOLDER_IMG;
    img.alt = cat.name;
    img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
    const body = el('div', 'id-match-body');
    body.append(
      el('strong', '', cat.name),
      el('small', '', `${cat.location || 'Kampüs'}${matchedLabels.length ? ' • ' + matchedLabels.join(', ') : ''}`)
    );
    row.append(img, body, icon('fa-solid fa-chevron-right'));
    row.addEventListener('click', () => {
      closeModal($('identify-modal'));
      openDetailModal(cat);
    });

    const isCmp = compareIds.has(cat.id);
    const cmpBtn = el('button', 'id-cmp-btn' + (isCmp ? ' active' : ''));
    cmpBtn.type = 'button';
    cmpBtn.title = isCmp ? 'Karşılaştırmadan çıkar' : 'Yan yana karşılaştır';
    cmpBtn.setAttribute('aria-label', cmpBtn.title);
    cmpBtn.appendChild(icon(isCmp ? 'fa-solid fa-check' : 'fa-solid fa-code-compare'));
    cmpBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (compareIds.has(cat.id)) {
        compareIds.delete(cat.id);
      } else {
        if (compareIds.size >= 2) {
          const first = compareIds.values().next().value;
          compareIds.delete(first);
        }
        compareIds.add(cat.id);
      }
      renderIdentifyResults();
    });

    rowWrap.append(row, cmpBtn);
    resBox.appendChild(rowWrap);
  });
}

// ---------------------------------------------------------------------------
// BUHAY Modülü (Ecza Dolabı, Tedaviler, Karma Aşı, Gönüllü Görevleri)
// ---------------------------------------------------------------------------
function findCatByName(rawName) {
  const cleaned = String(rawName || '').replace(/\(.*?\)/g, '');
  const key = normalizeText(cleaned);
  const fKey = foldTR(cleaned);
  if (!key && !fKey) return null;
  const aliasMap = {
    selim: 'selim osman',
    feyzo: 'kibar feyzo',
    kiremit: 'kiremit (kiroş)',
    fadik: 'fadik - müzeyyen',
    anne: 'anniş / oturan boğa',
    anniş: 'anniş / oturan boğa',
    annis: 'anniş / oturan boğa',
    fatma: 'fatma / anne'
  };
  const target = aliasMap[key] || aliasMap[fKey] || key;
  const fTarget = foldTR(target);
  return animals.find(a => {
    if (a.type !== 'cat') return false;
    const n = normalizeText(a.name);
    const shortN = normalizeText(a.name.replace(/\(.*?\)/g, ''));
    if (n === target || shortN === target || n.startsWith(target + ' ') || n.startsWith(target + '/')) return true;
    const fn = foldTR(a.name);
    const fShort = foldTR(a.name.replace(/\(.*?\)/g, ''));
    return fn === fTarget || fShort === fTarget || fn.startsWith(fTarget + ' ') || fn.startsWith(fTarget + '/');
  }) || null;
}

function parseTRDate(str) {
  const m = String(str || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

function getExpiryStatus(expiryStr) {
  const dt = parseTRDate(expiryStr);
  if (!dt) return { code: 'unknown', label: expiryStr && expiryStr !== '-' && expiryStr !== '?' ? `SKT: ${expiryStr}` : 'SKT belirtilmedi' };
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((dt.getTime() - todayStart.getTime()) / 86400000);
  if (diffDays < 0) return { code: 'expired', label: `SKT Geçmiş (${expiryStr})` };
  if (diffDays === 0) return { code: 'soon', label: `SKT Bugün (${expiryStr})` };
  if (diffDays <= 60) return { code: 'soon', label: `SKT Yaklaşıyor (${expiryStr})` };
  return { code: 'ok', label: `SKT: ${expiryStr}` };
}

const CAL_MONTH_NAMES = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const CAL_MONTH_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const CAL_MONTH_CAPTIONS = [
  'Kış güneşinde kampüs patileri',
  'Şubat soğuğunda sıcak kedi evleri',
  'Bahar uyanırken Boğaziçi patileri',
  'Nisan çiçekleri arasında kampüs canları',
  'Mayıs çimlerinde uyku keyfi',
  'Yaz başlangıcı — su kaplarını tazeleyelim',
  'Temmuz sıcağında gölge molası',
  'Ağustos güneşinde kampüs dostları',
  'Yeni dönem başlarken patilere merhaba',
  'Ekim yaprakları ve sonbahar yürüyüşü',
  'Kasım rüzgarında sıcak yuvalar',
  'Aralık ayında dayanışma ve paylaşım'
];
const CAL_SPECIAL_DAYS = {
  '2-17': ['🐾 Dünya Kedi Günü'],
  '4-4': ['🌍 Dünya Sokak Hayvanları Günü'],
  '8-8': ['🐱 Uluslararası Kedi Günü'],
  '8-26': ['🐶 Dünya Köpek Günü'],
  '10-4': ['💚 Dünya Hayvanları Koruma Günü'],
  '12-10': ['⚖️ Uluslararası Hayvan Hakları Günü']
};

function getSeasonForMonth(monthIdx) {
  if (monthIdx === 11 || monthIdx <= 1) return { id: 'winter', label: '❄️ Kış', c1: '#0c4a6e', c2: '#0284c7' };
  if (monthIdx >= 2 && monthIdx <= 4) return { id: 'spring', label: '🌸 İlkbahar', c1: '#14532d', c2: '#16a34a' };
  if (monthIdx >= 5 && monthIdx <= 7) return { id: 'summer', label: '☀️ Yaz', c1: '#92400e', c2: '#f59e0b' };
  return { id: 'autumn', label: '🍂 Sonbahar', c1: '#7c2d12', c2: '#ea580c' };
}

async function generateCalendarWallpaper(year, monthIdx) {
  showToast('Takvim duvar kağıdı hazırlanıyor...', '', 2000);
  try {
    const W = 1080, H = 1920;
    const season = getSeasonForMonth(monthIdx);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, season.c1);
    bg.addColorStop(1, season.c2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Kilit ekranı saati için üstte ferah alan bırak, ortada fotoğraf
    const imgSrc = `./images/calendar/month-${String(monthIdx + 1).padStart(2, '0')}.jpg`;
    const photo = await new Promise(resolve => {
      const im = new Image();
      let done = false;
      const finish = v => { if (done) return; done = true; clearTimeout(t); resolve(v); };
      const t = setTimeout(() => finish(null), 5000);
      im.onload = () => finish(im);
      im.onerror = () => finish(null);
      im.src = imgSrc;
    });

    const px = 80, py = 260, pw = W - 160, ph = 820;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 44);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(px, py, pw, ph);
    if (photo) {
      const sc = Math.max(pw / photo.width, ph / photo.height);
      const dw = photo.width * sc, dh = photo.height * sc;
      ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * 0.3, dw, dh);
    }
    ctx.restore();

    // Alt cam takvim kartı
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.roundRect(80, 1125, W - 160, 640, 44);
    ctx.fill();

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 58px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${CAL_MONTH_NAMES[monthIdx].toLocaleUpperCase('tr-TR')} ${year}`, 130, 1215);

    ctx.fillStyle = '#6b7280';
    ctx.font = '600 28px Outfit, system-ui, sans-serif';
    ctx.fillText(CAL_MONTH_CAPTIONS[monthIdx], 130, 1258, W - 260);

    const wdays = ['PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT', 'PAZ'];
    const colW = (W - 260) / 7;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px Outfit, system-ui, sans-serif';
    ctx.fillStyle = season.c2;
    wdays.forEach((w, i) => ctx.fillText(w, 130 + colW * i + colW / 2, 1330));

    const startOffset = (new Date(year, monthIdx, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const totalRows = Math.ceil((startOffset + daysInMonth) / 7);
    const rowStep = totalRows >= 6 ? 56 : 62;
    ctx.font = '600 32px Outfit, system-ui, sans-serif';
    for (let d = 1; d <= daysInMonth; d++) {
      const idx = startOffset + d - 1;
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const cx = 130 + col * colW + colW / 2;
      const cy = 1395 + row * rowStep;
      const isSpecial = !!CAL_SPECIAL_DAYS[`${monthIdx + 1}-${d}`];
      if (isSpecial) {
        ctx.fillStyle = season.c2;
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = '#1f2937';
      }
      ctx.fillText(String(d), cx, cy);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 32px Outfit, system-ui, sans-serif';
    ctx.fillText('🐾 BUHAY  •  Boğaziçi Kampüs Patileri', W / 2, 1845);

    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('blob');
    const file = new File([blob], `buhay-takvim-${monthIdx + 1}-${year}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `BUHAY Takvimi — ${CAL_MONTH_NAMES[monthIdx]} ${year}` });
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Takvim duvar kağıdı indirildi! 📱', 'success');
  } catch (err) {
    showToast('Duvar kağıdı oluşturulamadı.', 'error');
  }
}

function renderBuhayCalendar(panel, data) {
  const monthIdx = calMonth; // 0..11
  const monthNum = monthIdx + 1;
  const season = getSeasonForMonth(monthIdx);
  panel.classList.add('cal-season-wrap');
  panel.dataset.season = season.id;
  const imgSrc = `./images/calendar/month-${String(monthNum).padStart(2, '0')}.jpg`;
  const allMonthImgs = Array.from({ length: 12 }, (_, i) => `./images/calendar/month-${String(i + 1).padStart(2, '0')}.jpg`);

  const today = new Date();
  const isViewingToday = today.getFullYear() === calYear && today.getMonth() === monthIdx && today.getDate() === calSelectedDay;

  // Yaklaşan en yakın özel gün geri sayımı
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let nextSpecial = null;
  Object.entries(CAL_SPECIAL_DAYS).forEach(([k, arr]) => {
    const [mo, da] = k.split('-').map(Number);
    let dt = new Date(today.getFullYear(), mo - 1, da);
    if (dt < todayStart) dt = new Date(today.getFullYear() + 1, mo - 1, da);
    const diff = Math.round((dt - todayStart) / 86400000);
    if (!nextSpecial || diff < nextSpecial.diff) {
      nextSpecial = { diff, label: arr[0], dateStr: `${da} ${CAL_MONTH_NAMES[mo - 1]}` };
    }
  });

  const topBar = el('div', 'cal-top-bar');
  if (nextSpecial) {
    const cd = el('div', 'cal-countdown');
    const daysText = nextSpecial.diff === 0 ? 'Bugün!' : `${nextSpecial.diff} gün kaldı`;
    cd.append(
      icon('fa-solid fa-wand-magic-sparkles'),
      el('span', '', `${nextSpecial.dateStr} • ${nextSpecial.label.replace(/^[^\p{L}\p{N}]+/u, '')}`),
      el('strong', '', daysText)
    );
    topBar.appendChild(cd);
  }
  if (!isViewingToday) {
    const todayBtn = el('button', 'cal-today-btn');
    todayBtn.type = 'button';
    todayBtn.append(icon('fa-solid fa-rotate-left'), ' Bugün');
    todayBtn.addEventListener('click', () => {
      calYear = today.getFullYear();
      calMonth = today.getMonth();
      calSelectedDay = today.getDate();
      renderAnimals();
    });
    topBar.appendChild(todayBtn);
  }
  if (topBar.childElementCount) panel.appendChild(topBar);

  // Hero fotoğraf kartı
  const hero = el('div', 'cal-hero');
  const prevBtn = el('button', 'modal-nav-btn modal-prev');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Önceki ay');
  prevBtn.appendChild(icon('fa-solid fa-chevron-left'));
  prevBtn.addEventListener('click', e => {
    e.stopPropagation();
    calMonth = (calMonth + 11) % 12;
    if (calMonth === 11) calYear--;
    calSelectedDay = 1;
    renderAnimals();
  });

  const nextBtn = el('button', 'modal-nav-btn modal-next');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Sonraki ay');
  nextBtn.appendChild(icon('fa-solid fa-chevron-right'));
  nextBtn.addEventListener('click', e => {
    e.stopPropagation();
    calMonth = (calMonth + 1) % 12;
    if (calMonth === 0) calYear++;
    calSelectedDay = 1;
    renderAnimals();
  });

  const allMonthSlides = CAL_MONTH_NAMES.map((name, i) => ({
    src: allMonthImgs[i],
    alt: `BUHAY Takvimi — ${name}`,
    caption: `${name} — ${CAL_MONTH_CAPTIONS[i]}`
  }));
  const img = document.createElement('img');
  img.src = imgSrc;
  img.alt = `BUHAY Takvimi — ${CAL_MONTH_NAMES[monthIdx]} ${calYear}`;
  img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG; });
  img.addEventListener('click', () => {
    openImageZoom(imgSrc, `BUHAY Takvimi — ${CAL_MONTH_NAMES[monthIdx]}`, `${CAL_MONTH_NAMES[monthIdx]} — ${CAL_MONTH_CAPTIONS[monthIdx]}`, allMonthSlides, monthIdx);
  });

  const overlay = el('div', 'cal-hero-overlay');
  const titleWrap = el('div');
  titleWrap.append(
    el('h3', '', `${CAL_MONTH_NAMES[monthIdx]} ${calYear}`),
    el('small', '', CAL_MONTH_CAPTIONS[monthIdx])
  );
  overlay.append(titleWrap, el('span', 'stop-chip', season.label));
  hero.append(prevBtn, img, nextBtn, overlay);

  // Yatay kaydırma (swipe) ile ay değiştirme
  let calTouchX = 0, calTouchY = 0, calSwipeActive = false;
  hero.addEventListener('touchstart', e => {
    if (!e.touches || e.touches.length !== 1) {
      calSwipeActive = false;
      return;
    }
    calSwipeActive = true;
    calTouchX = e.touches[0].clientX;
    calTouchY = e.touches[0].clientY;
  }, { passive: true });
  hero.addEventListener('touchcancel', () => {
    calSwipeActive = false;
  }, { passive: true });
  hero.addEventListener('touchend', e => {
    if (!calSwipeActive || !e.changedTouches || !e.changedTouches.length) {
      calSwipeActive = false;
      return;
    }
    calSwipeActive = false;
    const dx = e.changedTouches[0].clientX - calTouchX;
    const dy = e.changedTouches[0].clientY - calTouchY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) {
        calMonth = (calMonth + 1) % 12;
        if (calMonth === 0) calYear++;
      } else {
        calMonth = (calMonth + 11) % 12;
        if (calMonth === 11) calYear--;
      }
      calSelectedDay = 1;
      renderAnimals();
    }
  }, { passive: true });

  panel.appendChild(hero);

  // Mini fotoğraflı 12 ay hızlı geçiş şeridi (Story halkası stili)
  const strip = el('div', 'cal-months-strip');
  CAL_MONTH_SHORT.forEach((shortName, idx) => {
    const b = el('button', 'cal-month-pill' + (idx === monthIdx ? ' active' : ''));
    b.type = 'button';
    b.setAttribute('aria-label', `${CAL_MONTH_NAMES[idx]} ayı`);
    const thumb = el('span', 'cal-month-thumb');
    const ti = document.createElement('img');
    ti.src = allMonthImgs[idx];
    ti.alt = '';
    ti.loading = 'lazy';
    ti.addEventListener('error', () => { if (ti.src !== PLACEHOLDER_IMG) ti.src = PLACEHOLDER_IMG; });
    thumb.appendChild(ti);
    b.append(thumb, el('span', 'cal-month-label', shortName));
    b.addEventListener('click', () => {
      calMonth = idx;
      calSelectedDay = 1;
      renderAnimals();
    });
    strip.appendChild(b);
  });
  panel.appendChild(strip);
  requestAnimationFrame(() => {
    const act = strip.querySelector('.cal-month-pill.active');
    if (act && strip.isConnected) {
      strip.scrollLeft = Math.max(0, act.offsetLeft - (strip.clientWidth - act.offsetWidth) / 2);
    }
  });

  // Bu aydaki BUHAY görevlerini tarihlerine göre eşle (DD.MM veya DD.MM.YYYY)
  const calTaskOverrides = readJSON(STORAGE_KEYS.buhayTasks, {});
  const taskEventsByDay = {};
  ((data && Array.isArray(data.tasks) ? data.tasks : [])).forEach(t => {
    const m = String(t.due || '').trim().match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/);
    if (!m) return;
    const d = Number(m[1]), mo = Number(m[2]);
    if (m[3] && Number(m[3]) !== calYear) return;
    if (mo === monthNum && d >= 1 && d <= 31) {
      const isDoneTask = typeof calTaskOverrides[t.id] === 'boolean' ? calTaskOverrides[t.id] : !!t.done;
      taskEventsByDay[d] = taskEventsByDay[d] || [];
      taskEventsByDay[d].push(`${isDoneTask ? '✅' : '📋'} ${t.title}${t.owner ? ` (${t.owner})` : ''}`);
    }
  });

  const weekdays = el('div', 'cal-weekdays');
  ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].forEach((w, idx) => {
    weekdays.appendChild(el('span', idx >= 5 ? 'weekend' : '', w));
  });
  panel.appendChild(weekdays);

  const firstDay = new Date(calYear, monthIdx, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Pazartesi=0
  const daysInMonth = new Date(calYear, monthIdx + 1, 0).getDate();
  const isCurrentMonth = today.getFullYear() === calYear && today.getMonth() === monthIdx;
  if (calSelectedDay > daysInMonth) calSelectedDay = daysInMonth;

  const daysGrid = el('div', 'cal-days');
  for (let i = 0; i < startOffset; i++) {
    daysGrid.appendChild(el('div', 'cal-day empty'));
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${monthNum}-${d}`;
    const hasSpecialDay = !!CAL_SPECIAL_DAYS[key];
    const hasTaskDay = !!(taskEventsByDay[d] && taskEventsByDay[d].length);
    const dayDate = new Date(calYear, monthIdx, d);
    const dow = (dayDate.getDay() + 6) % 7;
    const isWeekend = dow >= 5;
    const dayEpoch = Math.floor(Date.UTC(calYear, monthIdx, d) / 86400000);
    const isDogFeedDay = dayEpoch % 2 === 0;
    const isToday = isCurrentMonth && today.getDate() === d;
    const isSel = calSelectedDay === d;

    const btn = el('button', 'cal-day' + (isWeekend ? ' weekend' : '') + (isToday ? ' today' : '') + (isSel ? ' selected' : ''));
    btn.type = 'button';
    btn.appendChild(el('span', '', String(d)));

    const dots = el('div', 'cal-dots');
    if (hasSpecialDay) dots.appendChild(el('span', 'cal-dot cal-dot-special'));
    if (hasTaskDay) dots.appendChild(el('span', 'cal-dot cal-dot-task'));
    if (isDogFeedDay) dots.appendChild(el('span', 'cal-dot cal-dot-dog'));
    btn.appendChild(dots);

    btn.addEventListener('click', () => {
      calSelectedDay = d;
      renderAnimals();
    });
    daysGrid.appendChild(btn);
  }
  panel.appendChild(daysGrid);

  const legend = el('div', 'cal-legend');
  const l1 = el('span'); l1.append(el('span', 'cal-dot cal-dot-special'), ' Özel Gün');
  const l2 = el('span'); l2.append(el('span', 'cal-dot cal-dot-task'), ' BUHAY Görevi');
  const l3 = el('span'); l3.append(el('span', 'cal-dot cal-dot-dog'), ' Köpek Besleme');
  legend.append(l1, l2, l3);
  panel.appendChild(legend);

  // Dergi yaprağı stilinde seçili günün detayları
  const selKey = `${monthNum}-${calSelectedDay}`;
  const selEvents = [
    ...(CAL_SPECIAL_DAYS[selKey] || []),
    ...(taskEventsByDay[calSelectedDay] || [])
  ];
  const selDate = new Date(calYear, monthIdx, calSelectedDay);
  const selDayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const selEpoch = Math.floor(Date.UTC(calYear, monthIdx, calSelectedDay) / 86400000);
  if (selEpoch % 2 === 0) {
    selEvents.push('🐶 Kuzey Kampüs Köpek Besleme Günü (Haydut, Çiroz, Medet + Cosequin)');
  } else {
    selEvents.push('💊 Haydut günlük 1 adet Cosequin ilacı (sadece ilaç günü)');
  }

  const evBox = el('div', 'cal-events-list');
  const sheet = el('div', 'cal-day-sheet');
  const dateBlock = el('div', 'cal-day-badge');
  dateBlock.append(
    el('strong', '', String(calSelectedDay)),
    el('span', '', CAL_MONTH_SHORT[monthIdx]),
    el('small', '', selDayNames[selDate.getDay()])
  );
  const evContent = el('div', 'cal-day-events');
  evContent.appendChild(el('h4', '', `${calSelectedDay} ${CAL_MONTH_NAMES[monthIdx]} ${calYear}`));
  selEvents.forEach(ev => evContent.appendChild(el('p', 'buhay-detail', ev)));
  sheet.append(dateBlock, evContent);
  evBox.appendChild(sheet);

  // Bu aydaki özel günler özeti
  const monthSpecials = Object.entries(CAL_SPECIAL_DAYS)
    .filter(([k]) => k.startsWith(monthNum + '-'))
    .map(([k, arr]) => `${k.split('-')[1]} ${CAL_MONTH_NAMES[monthIdx]}: ${arr.join(', ')}`);
  if (monthSpecials.length) {
    const spCard = el('div', 'buhay-card buhay-warning');
    spCard.appendChild(el('strong', '', `${CAL_MONTH_NAMES[monthIdx]} Ayı Özel Günleri`));
    monthSpecials.forEach(s => spCard.appendChild(el('p', 'buhay-meta', s)));
    evBox.appendChild(spCard);
  }
  panel.appendChild(evBox);

  const driveRow = el('div', 'guide-doc-row');
  const wpBtn = el('button', 'doc-link cal-wp-cta');
  wpBtn.type = 'button';
  wpBtn.append(icon('fa-solid fa-wand-magic-sparkles'), ' Bu Ayı Duvar Kağıdı Yap (1080×1920)');
  wpBtn.addEventListener('click', () => generateCalendarWallpaper(calYear, monthIdx));

  const driveLink = el('a', 'doc-link');
  driveLink.href = 'https://drive.google.com/drive/folders/13MOXd--7-dDJKsNr4UvUVF7o3-yo0EyJ';
  driveLink.target = '_blank';
  driveLink.rel = 'noopener noreferrer';
  driveLink.append(icon('fa-solid fa-images'), ' Tüm Takvim Fotoğrafları (450+ — Drive)');
  driveRow.append(wpBtn, driveLink);
  panel.appendChild(driveRow);
}

function renderBuhay(grid) {
  syncSearchVisibility();
  const data = window.BUHAY_DATA;
  grid.textContent = '';

  if (!data) {
    const empty = el('div', 'empty-state');
    empty.append(icon('fa-solid fa-suitcase-medical'), el('p', '', 'BUHAY verileri yüklenemedi.'));
    grid.appendChild(empty);
    return;
  }

  const meds = Array.isArray(data.medicines) ? data.medicines : [];
  const treatments = Array.isArray(data.treatments) ? data.treatments : [];
  const vaccines = Array.isArray(data.vaccines) ? data.vaccines : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];

  const searchText = normalizeText($('search-input').value);
  const taskOverrides = readJSON(STORAGE_KEYS.buhayTasks, {});
  const openTasksCount = tasks.filter(t => !(typeof taskOverrides[t.id] === 'boolean' ? taskOverrides[t.id] : t.done)).length;
  const wrap = el('div', 'guide-wrap');

  const switcher = el('div', 'buhay-switcher');
  switcher.setAttribute('role', 'tablist');
  switcher.setAttribute('aria-label', 'BUHAY bölümleri');
  [
    ['calendar', 'Takvim', 'fa-solid fa-calendar-days', 12],
    ['meds', 'Ecza', 'fa-solid fa-pills', meds.length],
    ['treatments', 'Tedavi', 'fa-solid fa-stethoscope', treatments.length],
    ['vaccines', 'Karma Aşı', 'fa-solid fa-syringe', vaccines.length],
    ['tasks', 'Görevler', 'fa-solid fa-list-check', openTasksCount]
  ].forEach(([id, label, ic, count]) => {
    const btn = el('button', 'guide-tab-btn' + (currentBuhayTab === id ? ' active' : ''));
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(currentBuhayTab === id));
    btn.append(icon(ic), ` ${label} (${count})`);
    btn.addEventListener('click', () => {
      if (currentBuhayTab !== id) {
        currentBuhayTab = id;
        const si = $('search-input');
        if (si && si.value) { si.value = ''; syncSearchClear(); }
        renderAnimals();
      }
    });
    switcher.appendChild(btn);
  });
  wrap.appendChild(switcher);

  const panel = el('section', 'panel');

  if (currentBuhayTab === 'calendar') {
    renderBuhayCalendar(panel, data);
  } else if (currentBuhayTab === 'meds') {
    const h = el('h2');
    h.append(icon('fa-solid fa-pills'), ' BUHAY Ecza Dolabı');
    panel.append(h, createVetDisclaimer('Veteriner Sorumluluk Reddi: Ecza dolabındaki ürünler yalnızca veteriner hekim onayıyla uygulanmalıdır. SKT geçmiş ürünleri kesinlikle kullanmayın.'));

    const enriched = meds.map(m => ({ ...m, skt: getExpiryStatus(m.expiry) }));
    const expiredCount = enriched.filter(m => m.skt.code === 'expired').length;
    const soonCount = enriched.filter(m => m.skt.code === 'soon').length;

    const sum = el('div', 'buhay-summary');
    if (expiredCount) sum.appendChild(el('span', 'stop-chip chip-danger', `🚨 ${expiredCount} SKT Geçmiş`));
    if (soonCount) sum.appendChild(el('span', 'stop-chip chip-warning', `⚠️ ${soonCount} SKT Yaklaşıyor`));
    sum.appendChild(el('span', 'stop-chip chip-neutral', `📦 Toplam ${enriched.length} ürün`));
    panel.appendChild(sum);

    // Renkli bölümlü SKT özet çubuğu (Segmented Bar)
    const okCount = Math.max(0, enriched.length - expiredCount - soonCount);
    if (enriched.length) {
      const segBar = el('div', 'skt-seg-bar');
      segBar.title = `Güncel: ${okCount} • Yaklaşan: ${soonCount} • Geçmiş: ${expiredCount}`;
      const sOk = el('span', 'skt-seg seg-ok');
      sOk.style.width = `${(okCount / enriched.length) * 100}%`;
      const sSoon = el('span', 'skt-seg seg-soon');
      sSoon.style.width = `${(soonCount / enriched.length) * 100}%`;
      const sExp = el('span', 'skt-seg seg-exp');
      sExp.style.width = `${(expiredCount / enriched.length) * 100}%`;
      segBar.append(sOk, sSoon, sExp);
      panel.appendChild(segBar);
    }

    let list = searchText
      ? enriched.filter(m => matchesSearch([m.name, m.type, m.purpose, m.location], searchText))
      : enriched;

    const rank = { expired: 0, soon: 1, ok: 2, unknown: 3 };
    list = [...list].sort((a, b) => rank[a.skt.code] - rank[b.skt.code]);

    const box = el('div', 'buhay-list');
    if (!list.length) {
      const empty = el('div', 'empty-state');
      empty.append(icon('fa-solid fa-pills'), el('p', '', 'Aramanızla eşleşen ilaç bulunamadı.'));
      box.appendChild(empty);
    } else {
      list.forEach(m => {
        const cls = m.skt.code === 'expired' ? 'buhay-card buhay-danger' : (m.skt.code === 'soon' ? 'buhay-card buhay-warning' : 'buhay-card');
        const card = el('div', cls);
        const row = el('div', 'med-row');
        const tLow = normalizeText(m.type + ' ' + m.name);
        let mIcon = 'fa-solid fa-kit-medical', mTone = '';
        if (tLow.includes('sprey')) { mIcon = 'fa-solid fa-spray-can-sparkles'; mTone = 'med-teal'; }
        else if (tLow.includes('krem') || tLow.includes('jel') || tLow.includes('macun')) { mIcon = 'fa-solid fa-pump-medical'; mTone = 'med-amber'; }
        else if (tLow.includes('hap') || tLow.includes('kapsül')) { mIcon = 'fa-solid fa-pills'; mTone = 'med-purple'; }
        else if (tLow.includes('damla')) { mIcon = 'fa-solid fa-droplet'; mTone = 'med-blue'; }
        else if (tLow.includes('şurup') || tLow.includes('solüsyon') || tLow.includes('serum') || tLow.includes('baticon')) { mIcon = 'fa-solid fa-prescription-bottle-medical'; mTone = 'med-blue'; }
        const icBox = el('div', ('med-icon ' + mTone).trim());
        icBox.appendChild(icon(mIcon));

        const content = el('div', 'med-content');
        const head = el('div', 'buhay-card-head');
        head.appendChild(el('strong', '', m.name));
        const chipCls = m.skt.code === 'expired' ? 'stop-chip chip-danger' : (m.skt.code === 'soon' ? 'stop-chip chip-warning' : 'stop-chip chip-neutral');
        head.appendChild(el('span', chipCls, m.skt.label));
        content.appendChild(head);

        if (m.purpose) content.appendChild(el('p', 'buhay-detail', m.purpose));
        const metaParts = [m.type, m.qty && `Miktar: ${m.qty}`, m.location && `Konum: ${m.location}`].filter(Boolean);
        if (metaParts.length) content.appendChild(el('p', 'buhay-meta', metaParts.join(' • ')));

        row.append(icBox, content);
        card.appendChild(row);
        box.appendChild(card);
      });
    }
    panel.appendChild(box);
  } else if (currentBuhayTab === 'treatments') {
    const h = el('h2');
    h.append(icon('fa-solid fa-stethoscope'), ' Güncel & Geçmiş Tedaviler');
    panel.appendChild(h);

    let list = searchText
      ? treatments.filter(t => matchesSearch([t.name, t.diagnosis, t.clinic, t.status, t.location], searchText))
      : treatments;
    list = [...list].sort((a, b) => Number(b.active) - Number(a.active));

    const box = el('div', 'buhay-list');
    if (!list.length) {
      const empty = el('div', 'empty-state');
      empty.append(icon('fa-solid fa-stethoscope'), el('p', '', 'Aramanızla eşleşen tedavi kaydı bulunamadı.'));
      box.appendChild(empty);
    } else {
      list.forEach(t => {
        const matchedCat = findCatByName(t.name);
        const card = el('div', 'buhay-card' + (t.active ? ' buhay-active' : '') + (matchedCat ? ' clickable' : ''));
        const head = el('div', 'buhay-card-head');
        head.appendChild(el('strong', '', t.name));
        const rightChips = el('div', 'stop-chips');
        rightChips.appendChild(el('span', 'stop-chip ' + (t.active ? 'chip-warning' : 'chip-neutral'), t.status));
        if (matchedCat) rightChips.appendChild(el('span', 'stop-chip', 'Kartı Aç →'));
        head.appendChild(rightChips);
        card.appendChild(head);

        if (t.diagnosis) card.appendChild(el('p', 'buhay-detail', `Teşhis: ${t.diagnosis}`));
        if (t.treatment) card.appendChild(el('p', 'buhay-meta', `Tedavi: ${t.treatment}`));
        const cleanStart = t.startDate && t.startDate !== '?' && t.startDate !== '-' ? t.startDate.trim() : '';
        const rawEnd = t.endDate && t.endDate !== '?' && t.endDate !== '-' ? t.endDate.trim() : '';
        let dateLabel = cleanStart;
        if (cleanStart && rawEnd && rawEnd !== cleanStart) {
          const ds = parseTRDate(cleanStart);
          const de = parseTRDate(rawEnd);
          if (!ds || !de || de.getTime() >= ds.getTime()) {
            dateLabel = `${cleanStart} → ${rawEnd}`;
          }
        } else if (!cleanStart && rawEnd) {
          dateLabel = rawEnd;
        }
        const meta = [t.clinic && `Klinik: ${t.clinic}`, t.location && `Yer: ${t.location}`, dateLabel].filter(Boolean);
        if (meta.length) card.appendChild(el('p', 'buhay-meta', meta.join(' • ')));
        if (matchedCat) {
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.addEventListener('click', () => openDetailModal(matchedCat));
          card.addEventListener('keydown', e => {
            if (e.target !== card) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDetailModal(matchedCat);
            }
          });
        }
        box.appendChild(card);
      });
    }
    panel.appendChild(box);
  } else if (currentBuhayTab === 'vaccines') {
    const h = el('h2');
    h.append(icon('fa-solid fa-syringe'), ' Karma Aşı Takibi');
    panel.appendChild(h);

    const missingCount = vaccines.filter(v => v.missing).length;
    const sum = el('div', 'buhay-summary');
    sum.appendChild(el('span', 'stop-chip chip-warning', `💉 ${missingCount} Eksik / 2. Doz Bekliyor`));
    sum.appendChild(el('span', 'stop-chip chip-success', `✅ ${vaccines.length - missingCount} Tamamlandı`));
    panel.appendChild(sum);

    let list = searchText
      ? vaccines.filter(v => matchesSearch([v.name, v.summary], searchText))
      : vaccines;
    list = [...list].sort((a, b) => Number(b.missing) - Number(a.missing));

    const box = el('div', 'buhay-list');
    if (!list.length) {
      const empty = el('div', 'empty-state');
      empty.append(icon('fa-solid fa-syringe'), el('p', '', 'Aramanızla eşleşen aşı kaydı bulunamadı.'));
      box.appendChild(empty);
    } else {
      list.forEach(v => {
        const matchedCat = findCatByName(v.name);
        const card = el('div', 'buhay-card' + (v.missing ? ' buhay-warning' : '') + (matchedCat ? ' clickable' : ''));
        const head = el('div', 'buhay-card-head');
        head.appendChild(el('strong', '', v.name));
        const rightChips = el('div', 'stop-chips');
        rightChips.appendChild(el('span', 'stop-chip ' + (v.missing ? 'chip-warning' : 'chip-success'), v.missing ? 'Eksik Doz' : 'Tam'));
        if (matchedCat) rightChips.appendChild(el('span', 'stop-chip', 'Kartı Aç →'));
        head.appendChild(rightChips);
        card.append(head, el('p', 'buhay-meta', v.summary));
        if (matchedCat) {
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.addEventListener('click', () => openDetailModal(matchedCat));
          card.addEventListener('keydown', e => {
            if (e.target !== card) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDetailModal(matchedCat);
            }
          });
        }
        box.appendChild(card);
      });
    }
    panel.appendChild(box);
  } else if (currentBuhayTab === 'tasks') {
    const h = el('h2');
    h.append(icon('fa-solid fa-list-check'), ' BUHAY Gönüllü Görevleri');
    panel.appendChild(h);

    const doneTasksCount = Math.max(0, tasks.length - openTasksCount);
    const taskSum = el('div', 'buhay-summary');
    taskSum.appendChild(el('span', 'stop-chip ' + (openTasksCount ? 'chip-warning' : 'chip-success'), `⏳ ${openTasksCount} Açık Görev`));
    taskSum.appendChild(el('span', 'stop-chip chip-success', `✅ ${doneTasksCount} Tamamlandı`));
    taskSum.appendChild(el('span', 'stop-chip chip-neutral', `📋 Toplam ${tasks.length}`));
    panel.appendChild(taskSum);

    const overrides = readJSON(STORAGE_KEYS.buhayTasks, {});
    let list = tasks.map(t => ({
      ...t,
      done: typeof overrides[t.id] === 'boolean' ? overrides[t.id] : t.done
    }));
    if (searchText) {
      list = list.filter(t => matchesSearch([t.title, t.owner, t.note], searchText));
    }
    list.sort((a, b) => Number(a.done) - Number(b.done));

    const box = el('div', 'route-list');
    if (!list.length) {
      const empty = el('div', 'empty-state');
      empty.append(icon('fa-solid fa-list-check'), el('p', '', 'Aramanızla eşleşen görev bulunamadı.'));
      box.appendChild(empty);
    } else {
      list.forEach(t => {
        const item = el('button', 'route-stop' + (t.done ? ' done' : ''));
        item.type = 'button';
        const num = el('div', 'stop-num');
        if (t.done) num.appendChild(icon('fa-solid fa-check')); else num.appendChild(icon('fa-regular fa-circle'));

        const body = el('div', 'stop-body');
        body.appendChild(el('span', 'stop-title', t.title));
        const chips = el('div', 'stop-chips');
        if (t.owner) chips.appendChild(el('span', 'stop-chip chip-neutral', `👤 ${t.owner}`));
        if (t.due) chips.appendChild(el('span', 'stop-chip stop-chip-tag', `📅 ${t.due}`));
        if (chips.childNodes.length) body.appendChild(chips);
        if (t.note) body.appendChild(el('p', 'stop-note', t.note));

        item.append(num, body);
        item.addEventListener('click', () => {
          const nextOverrides = { ...readJSON(STORAGE_KEYS.buhayTasks, {}), [t.id]: !t.done };
          try { localStorage.setItem(STORAGE_KEYS.buhayTasks, JSON.stringify(nextOverrides)); } catch (e) { /* önemsiz */ }
          vibrate(25);
          renderAnimals();
        });
        box.appendChild(item);
      });
    }
    panel.appendChild(box);
  }

  wrap.append(panel, createBuhaySupportCard(false));
  grid.appendChild(wrap);
}

// ---------------------------------------------------------------------------
// Sekmeler / tema
// ---------------------------------------------------------------------------
function syncViewToggle() {
  const grid = $('animal-grid');
  const btn = $('view-toggle');
  const isCardTab = ['cat', 'dog', 'station'].includes(currentType);
  if (grid) grid.classList.toggle('list-view', isCardTab && currentViewMode === 'list');
  if (btn) {
    btn.hidden = !isCardTab;
    btn.textContent = '';
    btn.appendChild(icon(currentViewMode === 'list' ? 'fa-solid fa-grip' : 'fa-solid fa-list'));
    btn.title = currentViewMode === 'list' ? 'Izgara görünümüne geç' : 'Kompakt liste görünümüne geç';
  }
}

function syncSearchVisibility() {
  const hide = currentType === 'system' || currentType === 'game' ||
    (currentType === 'guide' && currentGuideCampus === 'acil') ||
    (currentType === 'buhay' && currentBuhayTab === 'calendar');
  const sc = $('search-container');
  if (sc) sc.hidden = hide;
}

function setTab(type, opts = {}) {
  const prevType = currentType;
  if (type === 'game' && currentType === 'game' && document.querySelector('.game-tab-iframe')) return;
  if (currentType === 'game' && type !== 'game') {
    postToGameIframe({ type: 'kampus3d:sleep' });
  }
  if (prevType !== type) {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'auto' });
    const sp = $('scroll-progress');
    if (sp) sp.style.transform = 'scaleX(0)';
    const stb = $('scroll-top-btn');
    if (stb) stb.hidden = true;
    const hdr = document.querySelector('.app-header');
    if (hdr) hdr.classList.remove('scrolled');
  }
  if (type !== currentType && !opts.keepSearch) {
    const si = $('search-input');
    if (si && si.value) {
      si.value = '';
      syncSearchClear();
    }
  }
  currentType = type;
  if (type === 'cat' || type === 'dog' || type === 'adopt') lastCanlarTab = type;
  document.documentElement.dataset.tab = type;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    const active = btn.dataset.type === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
    if (active) {
      // Sadece sekme çubuğunu yatay kaydır; sayfanın dikey kaymasına neden olma
      const bar = btn.parentElement;
      bar.scrollLeft = btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2;
    }
  });

  // Mobil alt gezinme çubuğunu senkronize et
  const activeNav = (type === 'cat' || type === 'dog' || type === 'adopt' || type === 'game') ? 'canlar' : type;
  document.querySelectorAll('.bnav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === activeNav);
  });

  const isSystem = type === 'system';
  const isGuide = type === 'guide';
  const isBuhay = type === 'buhay';
  const isGame = type === 'game';
  syncSearchVisibility();
  $('fab-add').hidden = isSystem || isGuide || isBuhay || isGame;
  const catCount = animals.filter(a => a.type === 'cat').length;
  const dogCount = animals.filter(a => a.type === 'dog').length;
  $('search-input').placeholder = isGuide
    ? 'Durak, porsiyon veya not ara...'
    : (isBuhay
      ? 'İlaç, tedavi, aşı veya görev ara...'
      : (type === 'station' ? 'İstasyon adı veya konum ara...' : `${catCount} kedi, ${dogCount} köpek içinde ara...`));
  syncViewToggle();
  renderAnimals();
  const grid = $('animal-grid');
  grid.classList.remove('tab-enter');
  void grid.offsetWidth;
  grid.classList.add('tab-enter');
}

function syncThemeIcon() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const btn = $('theme-toggle');
  btn.textContent = '';
  btn.appendChild(icon(dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon'));
  btn.setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#070b14' : '#f4efe7');
}

function toggleTheme() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const next = dark ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(STORAGE_KEYS.theme, next); } catch (e) { /* önemsiz */ }
  syncThemeIcon();
  const btn = $('theme-toggle');
  btn.classList.remove('theme-spin');
  void btn.offsetWidth;
  btn.classList.add('theme-spin');
}

// ---------------------------------------------------------------------------
// Modallar
// ---------------------------------------------------------------------------
function updateBodyLock() {
  document.body.classList.toggle('modal-open', !!document.querySelector('.modal-overlay:not([hidden])'));
}

function openModal(modal) {
  clearTimeout(modal._closeTimer);
  const active = document.activeElement;
  if (active && active !== document.body && !modal.contains(active)) modal._returnFocus = active;
  const body = modal.querySelector('.modal-body');
  if (body) body.scrollTop = 0;
  modal.hidden = false;
  updateBodyLock();
  requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('active')));
}

function closeModal(modal) {
  modal.classList.remove('active');
  if (modal && modal.id === 'animal-modal') {
    clearTimeout(qrLoadTimer);
    const qrBtn = $('generate-qr-btn');
    if (qrBtn) qrBtn.disabled = false;
    const qrImg = $('m-qr-img');
    if (qrImg) { qrImg.onload = null; qrImg.onerror = null; }
    if (/^#(?:can|id)=/i.test(location.hash)) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* önemsiz */ }
    }
  }
  clearTimeout(modal._closeTimer);
  modal._closeTimer = setTimeout(() => {
    modal.hidden = true;
    if (modal.id === 'onboarding-modal') {
      try { localStorage.setItem(STORAGE_KEYS.onboarding, '1'); } catch { /* ignore */ }
    }
    if (modal.id === 'poster-modal') {
      posterRenderSeq++;
      if (posterPreviewUrl) {
        URL.revokeObjectURL(posterPreviewUrl);
        posterPreviewUrl = '';
        const pImg = $('poster-preview-img');
        if (pImg) pImg.removeAttribute('src');
      }
    }
    updateBodyLock();
    if (!topOpenModal() && modal._returnFocus && modal._returnFocus.isConnected) {
      try { modal._returnFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    modal._returnFocus = null;
  }, 300);
}

function topOpenModal() {
  const order = ['image-zoom-modal', 'onboarding-modal', 'poster-modal', 'filter-modal', 'identify-modal', 'add-modal', 'animal-modal'].map($);
  return order.find(m => m && !m.hidden && m.classList.contains('active'));
}

// ---------------------------------------------------------------------------
// Form yardımcıları
// ---------------------------------------------------------------------------
function updateFormForType() {
  const isStation = $('a-type').value === 'station';
  $('animal-only-fields').hidden = isStation;
  $('station-only-fields').hidden = !isStation;
  const editing = editingAnimalId !== null;
  $('add-modal-title').textContent = isStation
    ? (editing ? 'İstasyonu Güncelle' : 'Yeni İstasyon Ekle')
    : (editing ? 'Bilgileri Güncelle' : 'Yeni Hayvan Ekle');
}

function updateContactVisibility() {
  const adopt = $('a-adopt').checked;
  $('a-contact-container').hidden = !adopt;
  if (!adopt) $('a-contact').value = '';
}

function clearFormErrors() {
  document.querySelectorAll('#add-form .invalid').forEach(i => i.classList.remove('invalid'));
}

function renderFormGalleryThumbs() {
  const wrap = $('a-gallery-thumbs');
  if (!wrap) return;
  wrap.textContent = '';
  editingGallery.forEach((src, idx) => {
    const item = el('div', 'form-gal-item');
    const im = document.createElement('img');
    im.src = src;
    im.alt = `Ek fotoğraf ${idx + 1}`;
    im.addEventListener('error', () => { if (im.src !== PLACEHOLDER_IMG) im.src = PLACEHOLDER_IMG; });
    const rm = el('button', 'form-gal-rm');
    rm.type = 'button';
    rm.setAttribute('aria-label', 'Fotoğrafı kaldır');
    rm.appendChild(icon('fa-solid fa-xmark'));
    rm.addEventListener('click', () => {
      editingGallery.splice(idx, 1);
      renderFormGalleryThumbs();
    });
    item.append(im, rm);
    wrap.appendChild(item);
  });
}

function resetForm() {
  $('add-form').reset();
  clearFormErrors();
  $('selected-file-name').textContent = '';
  editingGallery = [];
  renderFormGalleryThumbs();
  const prev = $('a-photo-preview');
  if (prev) {
    if (prev.dataset.blobUrl) {
      URL.revokeObjectURL(prev.dataset.blobUrl);
      delete prev.dataset.blobUrl;
    }
    prev.hidden = true;
    prev.removeAttribute('src');
  }
}

function openAddForm(animal) {
  resetForm();
  editingAnimalId = animal ? animal.id : null;

  const required = !animal;
  $('a-image-label').textContent = required ? 'Fotoğraf (zorunlu)' : 'Fotoğraf';
  $('a-image-help').textContent = required
    ? 'Galeriden bir fotoğraf seçin veya şimdi çekin.'
    : 'Yeni fotoğraf seçmezseniz mevcut fotoğraf korunur.';
  $('delete-animal-btn').hidden = !animal;

  if (animal) {
    $('a-type').value = animal.type;
    $('a-name').value = animal.name;
    $('a-location').value = animal.location || '';
    if (animal.image) {
      const prev = $('a-photo-preview');
      if (prev) {
        prev.onerror = () => { if (prev.src !== PLACEHOLDER_IMG) prev.src = PLACEHOLDER_IMG; };
        prev.src = animal.image;
        prev.hidden = false;
      }
    }
    editingGallery = Array.isArray(animal.gallery) ? [...animal.gallery] : [];
    renderFormGalleryThumbs();

    if (animal.type === 'station') {
      $('a-station-state').value = animal.stationState || 'Dolu ✅';
    } else {
      $('a-gender').value = ['Dişi', 'Erkek', 'Bilinmiyor'].includes(animal.gender) ? animal.gender : 'Bilinmiyor';
      $('a-age').value = cleanField(animal.age);
      $('a-health').value = cleanField(animal.health);
      $('a-vaccine').value = cleanField(animal.vaccine);
      $('a-neutered').value = ['Kısırlaştırıldı', 'Kısırlaştırılmadı', 'Bilinmiyor'].includes(animal.neutered)
        ? animal.neutered
        : (isUnneutered(animal) ? 'Kısırlaştırılmadı' : (normalizeText(animal.neutered).includes('kısırlaştırıldı') ? 'Kısırlaştırıldı' : 'Bilinmiyor'));
      $('a-notes').value = cleanField(animal.notes);
      $('a-adopt').checked = !!animal.isAdoptable;
      $('a-contact').value = animal.contact || '';
      $('a-sos').checked = !!animal.isSOS;
      document.querySelectorAll('input[name="trait"]').forEach(cb => {
        cb.checked = Array.isArray(animal.traits) && animal.traits.includes(cb.value);
      });
    }
  } else if (currentType === 'dog' || currentType === 'station') {
    // Yeni kayıt, bulunulan sekmenin türüyle başlasın
    $('a-type').value = currentType;
  } else if (currentType === 'adopt') {
    $('a-adopt').checked = true;
  }

  updateFormForType();
  updateContactVisibility();
  openModal($('add-modal'));
}

function readFormData() {
  const type = $('a-type').value;
  const data = {
    type,
    name: $('a-name').value.trim(),
    location: $('a-location').value.trim()
  };
  if (type === 'station') {
    data.stationState = $('a-station-state').value;
  } else {
    data.gender = $('a-gender').value;
    data.age = $('a-age').value.trim();
    data.health = $('a-health').value.trim();
    data.vaccine = $('a-vaccine').value.trim();
    data.neutered = $('a-neutered').value;
    data.notes = $('a-notes').value.trim();
    data.isAdoptable = $('a-adopt').checked;
    data.contact = data.isAdoptable ? $('a-contact').value.trim() : '';
    data.isSOS = $('a-sos').checked;
    data.traits = Array.from(document.querySelectorAll('input[name="trait"]:checked')).map(cb => cb.value);
  }
  return data;
}

function validateForm(data, hasPhoto) {
  clearFormErrors();
  const fail = (inputId, message) => {
    $(inputId).classList.add('invalid');
    $(inputId).focus();
    showToast(message, 'error');
    return false;
  };
  if (!data.name) return fail('a-name', 'Lütfen bir isim girin.');
  if (!hasPhoto) {
    showToast('Lütfen bir fotoğraf seçin.', 'error');
    return false;
  }
  if (!data.location) return fail('a-location', 'Lütfen konum bilgisini girin.');
  if (data.type !== 'station' && data.isAdoptable && !data.contact) {
    return fail('a-contact', 'Sahiplendirme için bir iletişim bilgisi girin.');
  }
  return true;
}

// Seçilen fotoğrafı doğrular, küçültür ve sıkıştırır (güvenlik + localStorage kotası için)
function processImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      reject(new Error('invalid-type'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('too-large'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const MAX_SIDE = 800;
        const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; // saydam PNG'ler JPEG'de siyah çıkmasın
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    img.src = url;
  });
}

function formatImageError(err) {
  const code = err && err.message ? err.message : '';
  if (code === 'invalid-type') return 'Desteklenmeyen dosya türü (JPG, PNG veya WebP seçin).';
  if (code === 'too-large') return 'Fotoğraf boyutu çok büyük (en fazla 12 MB).';
  if (code === 'decode') return 'Fotoğraf okunamadı (bozuk veya desteklenmeyen biçim olabilir).';
  return 'Fotoğraf işlenemedi.';
}

function setSubmitting(isSubmitting) {
  const btn = $('save-btn');
  btn.disabled = isSubmitting;
  btn.textContent = '';
  if (isSubmitting) {
    btn.append(icon('fa-solid fa-spinner fa-spin'), ' Kaydediliyor...');
  } else {
    btn.append(icon('fa-solid fa-floppy-disk'), ' Kaydet');
  }
}

async function handleSubmit(e) {
  e.preventDefault();

  const file = $('a-image-file').files[0] || $('a-camera-file').files[0];
  const existing = editingAnimalId !== null ? animals.find(a => a.id === editingAnimalId) : null;
  const data = readFormData();

  if (!validateForm(data, !!file || !!existing)) return;

  setSubmitting(true);
  try {
    let image = existing ? existing.image : '';
    if (file) {
      try {
        image = await processImage(file);
      } catch (err) {
        const proceed = confirm(`${formatImageError(err)} Varsayılan görselle devam edilsin mi?`);
        if (!proceed) return;
        image = existing ? existing.image : '';
      }
    }

    // Tür değişirse eski türe ait alanlar temizlensin
    const base = existing ? { id: existing.id, lastFed: existing.lastFed } : { id: Date.now() };
    if (existing && existing.type === data.type) {
      if (existing.guardian) base.guardian = existing.guardian;
      if (existing.status) base.status = existing.status;
      if (existing.treatmentUrl) base.treatmentUrl = existing.treatmentUrl;
      if (existing.receiptUrl) base.receiptUrl = existing.receiptUrl;
      if (existing.photoFolderUrl) base.photoFolderUrl = existing.photoFolderUrl;
      if (existing.vaccineMissing) base.vaccineMissing = true;
      if (existing.inTreatment) base.inTreatment = true;
    }
    if (existing && existing.type === data.type && existing.type !== 'station' && existing.neutered) {
      const prevCat = isUnneutered(existing)
        ? 'Kısırlaştırılmadı'
        : (normalizeText(existing.neutered).includes('kısırlaştırıldı') ? 'Kısırlaştırıldı' : 'Bilinmiyor');
      if (data.neutered === prevCat) {
        data.neutered = existing.neutered;
      }
    }
    if (existing && existing.seenLog) base.seenLog = existing.seenLog;
    if (existing && existing.lastSeen) base.lastSeen = existing.lastSeen;
    const updated = sanitizeAnimal({ ...base, ...data, image, gallery: editingGallery }, 0);
    if (updated.lastFed === undefined) delete updated.lastFed;

    const backup = animals;
    animals = existing
      ? animals.map(a => (a.id === existing.id ? updated : a))
      : [...animals, updated];

    if (!saveData()) {
      animals = backup;
      return;
    }

    closeModal($('add-modal'));
    showToast(existing ? 'Bilgiler güncellendi.' : 'Yeni kayıt eklendi.', 'success');

    // Kayıt aktif sekmede görünmüyorsa ilgili sekmeye geç
    if (!matchesTab(updated)) setTab(updated.type); else renderAnimals();
  } finally {
    setSubmitting(false);
  }
}

// ---------------------------------------------------------------------------
// Olay dinleyicileri
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Profesyonel Çift Formatlı + 3 Temalı QR'lı Afiş Stüdyosu (Story 9:16 & Gönderi 4:5)
// ---------------------------------------------------------------------------
function getDefaultPosterBadge(animal) {
  if (animal.isSOS) return '🚨 KAYIP / ACİL DURUM';
  if (animal.isAdoptable) return '🏡 ÖMÜRLÜK YUVA ARIYOR';
  return '🐾 KAMPÜS PATİSİ';
}

async function renderPosterBlob(animal, format = 'story', theme = 'editorial', customBadge = '', customContact = '', cropY = 0.25, photoSrc = '') {
  const isLabel = format === 'label';
  const isSquare = format === 'square';
  const isPost = format === 'post' || isSquare;
  const isLost = theme === 'lost';
  const isCinematic = theme === 'cinematic';
  const isMagazine = theme === 'magazine';
  const isPastel = theme === 'pastel';
  const W = isLabel ? 1240 : 1080;
  const H = isLabel ? 1754 : (isSquare ? 1080 : (isPost ? 1350 : 1920));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const fitFont = (text, maxW, maxPx, minPx, weight = 800, family = 'Outfit, system-ui, sans-serif') => {
    let sz = maxPx;
    while (sz > minPx) {
      ctx.font = `${weight} ${sz}px ${family}`;
      if (ctx.measureText(text).width <= maxW) break;
      sz -= 2;
    }
    return sz;
  };
  const truncateToWidth = (text, maxW) => {
    let s = String(text || '');
    if (ctx.measureText(s).width <= maxW) return s;
    while (s.length > 3 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  };
  const drawWrappedText = (text, x, y, maxW, lineH, maxLines) => {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length || maxLines <= 0) return;
    let line = '';
    let ly = y;
    let lc = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW) {
        if (lc >= maxLines - 1) {
          const rest = [line, ...words.slice(i)].filter(Boolean).join(' ');
          ctx.fillText(truncateToWidth(rest, maxW), x, ly);
          return;
        }
        if (line) {
          ctx.fillText(line, x, ly);
          line = w;
        } else {
          ctx.fillText(truncateToWidth(w, maxW), x, ly);
          line = '';
        }
        ly += lineH;
        lc++;
      } else {
        line = test;
      }
    }
    if (line && lc < maxLines) ctx.fillText(truncateToWidth(line, maxW), x, ly);
  };

  // Kurumsal BUHAY pati arma filigranı (tüm şablonlarda)
  const drawPawWatermark = (cx, cy, r, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.25, r * 0.48, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    [[-0.58, -0.22, -0.35], [-0.22, -0.52, -0.1], [0.22, -0.52, 0.1], [0.58, -0.22, 0.35]].forEach(([dx, dy, rot]) => {
      ctx.beginPath();
      ctx.ellipse(cx + r * dx, cy + r * dy, r * 0.18, r * 0.24, rot, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  // Instagram Story güvenli alan (safe zone): üst kullanıcı çubuğu & alt mesaj alanı
  const safeTop = isPost ? 34 : 136;
  const safeBottom = isPost ? 34 : 126;

  const badgeText = (customBadge || (isLost ? '🚨 KAYIP — GÖRENLER BİLDİRSİN' : getDefaultPosterBadge(animal))).trim().slice(0, 36);
  const contactLabel = (customContact || animal.contact || 'IG: @bogazicihayvan • BUHAY').trim().slice(0, 44);

  // Duruma & temaya göre renk paleti
  const basePalette = (animal.isSOS || isLost)
    ? { c1: '#7f1d1d', c2: '#dc2626', accent: '#dc2626', soft: '#fef2f2', pastelBg1: '#fff1f2', pastelBg2: '#ffe4e6' }
    : (animal.isAdoptable
      ? { c1: '#064e3b', c2: '#059669', accent: '#047857', soft: '#ecfdf5', pastelBg1: '#ecfdf5', pastelBg2: '#d1fae5' }
      : { c1: '#9a3412', c2: '#ea580c', accent: '#c2410c', soft: '#fff7ed', pastelBg1: '#fff7ed', pastelBg2: '#ffedd5' });

  // Fotoğraf, QR kodu ve resmi BUHAY logosunu paralel yükle
  const shareUrl = getAnimalShareUrl(animal);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(shareUrl)}`;
  const loadImg = src => new Promise(resolve => {
    if (!src) { resolve(null); return; }
    const im = new Image();
    im.crossOrigin = 'anonymous';
    let settled = false;
    const isRemote = /^https?:\/\//i.test(src);
    const done = val => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => done(null), isRemote ? 4500 : 8000);
    im.onload = () => done(im);
    im.onerror = () => done(null);
    im.src = src;
  });
  const [photo, qrImg, logoImg] = await Promise.all([
    loadImg(photoSrc || animal.image || PLACEHOLDER_IMG),
    loadImg(qrUrl),
    loadImg('./icon-logo.png?v=21.1')
  ]);

  const drawBuhaySeal = (cx, cy, r) => {
    if (!logoImg) {
      drawPawWatermark(cx, cy, r * 0.72, 'rgba(255,255,255,0.24)');
      return;
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  };

  // Sağlık & kısırlaştırma onay simgeli kısa değerler
  const rawNeuter = String(animal.neutered || 'Bilinmiyor').split('—')[0].trim();
  const neuterOk = !isUnneutered(animal) && normalizeText(rawNeuter).includes('kısırlaştırıldı');
  const shortNeuter = (neuterOk ? '✓ ' : '') + rawNeuter.slice(0, 15);
  const rawHealth = (animal.health && animal.health !== 'Belirtilmedi')
    ? animal.health
    : (animal.vaccine && animal.vaccine !== 'Belirtilmedi' ? animal.vaccine : 'Kontrol edildi');
  const healthOk = /sağlıklı|kontrol|yapıldı|tam|aşı/i.test(rawHealth) && !/eksik|hasta|tedavi|kırık/i.test(rawHealth);
  const shortHealth = (healthOk ? '✓ ' : '') + String(rawHealth).slice(0, 16);

  const pills = [
    ['CİNSİYET', animal.gender || 'Bilinmiyor', false],
    ['KISIRLAŞTIRMA', shortNeuter, neuterOk],
    ['SAĞLIK / AŞI', shortHealth, healthOk]
  ];
  const traits = Array.isArray(animal.traits) ? animal.traits.filter(Boolean).slice(0, 3) : [];
  const defaultStory = isLost
    ? 'Görenlerin konum veya fotoğraf paylaşarak BUHAY ile acilen iletişime geçmesini rica ederiz.'
    : (animal.isAdoptable
      ? 'Sevgi dolu ve güvenli bir yuva arıyor. Detaylı bilgi için QR kodu tarayın veya BUHAY ile iletişime geçin.'
      : 'Boğaziçi kampüsünün sevilen canı. Sağlık ve beslenme geçmişi için QR kodu tarayabilirsiniz.');
  const story = cleanField(animal.notes) || cleanField(animal.health) || defaultStory;
  const footerNote = animal.isAdoptable
    ? 'Ücretsiz sahiplendirme  •  Sözleşme & takip şartıyla  •  Kampüs Patileri'
    : 'Kampüs Patileri  •  BUHAY  •  @bogazicihayvan';

  const drawTraitPillsOnPhoto = (px, py, pw, ph) => {
    // Alt vignette geçişi
    const vig = ctx.createLinearGradient(0, py + ph - 170, 0, py + ph);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(px, py + ph - 170, pw, 170);

    if (!traits.length) return;
    ctx.font = '700 22px Outfit, system-ui, sans-serif';
    let tx = px + 24;
    const ty = py + ph - 66;
    traits.forEach(tr => {
      const lbl = '🐾 ' + tr;
      const tw = ctx.measureText(lbl).width + 34;
      if (tx + tw > px + pw - 20) return;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, 44, 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(lbl, tx + 17, ty + 30);
      tx += tw + 12;
    });
  };

  if (isLabel) {
    // --- BASKIYA HAZIR A4 QR BİLGİ ETİKETİ (Kedi Evi / İstasyon / Pano) ---
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Dış kesim / çerçeve çizgisi
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(48, 48, W - 96, H - 96, 36);
    ctx.stroke();

    // Üst kurumsal şerit
    ctx.fillStyle = '#f2fde8';
    ctx.beginPath();
    ctx.roundRect(76, 76, W - 152, 168, 24);
    ctx.fill();
    drawBuhaySeal(168, 160, 62);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#065f46';
    ctx.font = '800 32px Outfit, system-ui, sans-serif';
    ctx.fillText('BOĞAZİÇİ HAYVAN HAKLARI TOPLULUĞU', 256, 146);
    ctx.fillStyle = '#1c1917';
    ctx.font = '600 26px Outfit, system-ui, sans-serif';
    ctx.fillText('BUHAY Kampüs Canı Bilgi & Takip Etiketi', 256, 192);

    // Fotoğraf + İsim + Konum (koparmalı A4 pano ilanı için dengeli oranlar)
    const px = 84, py = 272, pw = W - 168, ph = 520;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 28);
    ctx.clip();
    ctx.fillStyle = '#f5f5f4';
    ctx.fillRect(px, py, pw, ph);
    if (photo) {
      const sc = Math.max(pw / photo.width, ph / photo.height);
      const dw = photo.width * sc, dh = photo.height * sc;
      ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * cropY, dw, dh);
    }
    ctx.restore();

    ctx.fillStyle = '#1c1917';
    const lblName = String(animal.name || '').trim();
    const lblNameSz = fitFont(lblName, W - 176, 68, 38, 900);
    ctx.font = `900 ${lblNameSz}px Outfit, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(truncateToWidth(lblName, W - 176), 88, py + ph + 86);

    ctx.fillStyle = '#047857';
    ctx.font = '700 32px Outfit, system-ui, sans-serif';
    ctx.fillText(truncateToWidth('📍 ' + (animal.location || 'Boğaziçi Kampüs'), W - 176), 88, py + ph + 132);

    // 3 bilgi satırı
    const boxY = py + ph + 162;
    const boxGap = 20;
    const boxW = (W - 176 - boxGap * 2) / 3;
    pills.forEach(([k, v, ok], i) => {
      const bx = 88 + i * (boxW + boxGap);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, boxY, boxW, 104, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '700 19px Outfit, system-ui, sans-serif';
      ctx.fillText(k, bx + 20, boxY + 38);
      ctx.fillStyle = ok ? '#047857' : '#0f172a';
      ctx.font = '800 26px Outfit, system-ui, sans-serif';
      ctx.fillText(truncateToWidth(v, boxW - 36), bx + 20, boxY + 78);
    });

    // Orta-alt QR + Açıklama
    const qrSize = 236;
    const qrX = W - 88 - qrSize;
    const qrY = boxY + 134;
    if (qrImg) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 50, 20);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      ctx.fillStyle = '#1c1917';
      ctx.font = '800 20px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Profilini okutun', qrX + qrSize / 2, qrY + qrSize + 25);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1c1917';
    ctx.font = '800 30px Outfit, system-ui, sans-serif';
    ctx.fillText(animal.isAdoptable ? 'Bu can ömürlük yuvasını arıyor!' : 'Bu can BUHAY tarafından takip edilmektedir.', 88, qrY + 42);
    ctx.fillStyle = '#44403c';
    ctx.font = '500 24px Outfit, system-ui, sans-serif';
    ctx.fillText('• Sağlık, aşı ve beslenme geçmişini görmek için', 88, qrY + 90);
    ctx.fillText('  sağdaki QR kodu telefon kamerasıyla okutun.', 88, qrY + 124);
    ctx.fillText('• Sahiplenmek veya bilgi almak için iletişime geçin:', 88, qrY + 172);
    ctx.fillStyle = '#047857';
    const lblContactSz = fitFont('📩 ' + contactLabel, qrX - 124, 28, 20, 800);
    ctx.font = `800 ${lblContactSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📩 ' + contactLabel, qrX - 124), 88, qrY + 222);

    // Kampüs panoları için makas çizgili 5 koparmalı iletişim şeridi (✂ Tear-Off Tabs)
    const tearY = 1422;
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(64, tearY);
    ctx.lineTo(W - 64, tearY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(W / 2 - 175, tearY - 18, 350, 34);
    ctx.fillStyle = '#475569';
    ctx.font = '700 20px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✂  KOPARMALI İLETİŞİM ŞERİDİ  ✂', W / 2, tearY + 7);

    const tabCount = 5;
    const tabMargin = 72;
    const tabW = (W - tabMargin * 2) / tabCount;
    const tabTop = tearY + 18;
    const tabH = H - 64 - tabTop;
    for (let i = 0; i < tabCount; i++) {
      const tx = tabMargin + i * tabW;
      if (i > 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(tx, tearY);
        ctx.lineTo(tx, H - 56);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.save();
      ctx.translate(tx + tabW / 2, tabTop + tabH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#065f46';
      ctx.font = '800 21px Outfit, system-ui, sans-serif';
      ctx.fillText(truncateToWidth('🐾 ' + lblName, tabH - 22), 0, -24);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px Outfit, system-ui, sans-serif';
      ctx.fillText(truncateToWidth(contactLabel, tabH - 22), 0, 8);
      ctx.fillStyle = '#64748b';
      ctx.font = '600 16px Outfit, system-ui, sans-serif';
      ctx.fillText('BUHAY • @bogazicihayvan', 0, 36);
      ctx.restore();
    }
    ctx.restore();

    return new Promise(r => canvas.toBlob(r, 'image/png'));
  }

  if (isLost) {
    // --- YÜKSEK KONTRASTLI KAYIP İLANI (SOS) ŞABLONU ---
    ctx.fillStyle = '#18090b';
    ctx.fillRect(0, 0, W, H);
    // Üst kırmızı acil bant
    const topBandH = isSquare ? 136 : (isPost ? 170 : 210);
    const bandG = ctx.createLinearGradient(0, safeTop, W, safeTop + topBandH);
    bandG.addColorStop(0, '#b91c1c');
    bandG.addColorStop(1, '#dc2626');
    ctx.fillStyle = bandG;
    ctx.fillRect(0, safeTop, W, topBandH);
    drawBuhaySeal(W - 92, safeTop + topBandH / 2, isSquare ? 44 : 54);

    ctx.fillStyle = '#fef2f2';
    ctx.textAlign = 'center';
    const lostSubTitle = 'BUHAY ACİL KAYIP İLANI  •  BOĞAZİÇİ KAMPÜS';
    const lostSubSz = fitFont(lostSubTitle, W - 320, isSquare ? 22 : 26, 16, 800);
    ctx.font = `800 ${lostSubSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(lostSubTitle, W - 320), W / 2, safeTop + (isSquare ? 44 : 56));
    ctx.fillStyle = '#ffffff';
    const lostHeadTitle = 'KAYIP! LÜTFEN YARDIM';
    const lostHeadSz = fitFont(lostHeadTitle, W - 320, isSquare ? 48 : (isPost ? 58 : 68), 32, 900);
    ctx.font = `900 ${lostHeadSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(lostHeadTitle, W - 320), W / 2, safeTop + (isSquare ? 106 : (isPost ? 132 : 154)));

    // Büyük beyaz çerçeveli fotoğraf
    const px = 72, py = safeTop + topBandH + (isSquare ? 24 : 34), pw = W - 144, ph = isSquare ? 370 : (isPost ? 540 : 780);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(px - 10, py - 10, pw + 20, ph + 20, 34);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 26);
    ctx.clip();
    if (photo) {
      const sc = Math.max(pw / photo.width, ph / photo.height);
      const dw = photo.width * sc, dh = photo.height * sc;
      ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * cropY, dw, dh);
    }
    drawTraitPillsOnPhoto(px, py, pw, ph);
    ctx.restore();

    // İsim + Son Görüldüğü Yer
    const infoY = py + ph + (isSquare ? 58 : (isPost ? 72 : 88));
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    const lostName = String(animal.name || '').trim();
    const lostNameSz = fitFont(lostName, W - 152, isSquare ? 52 : (isPost ? 62 : 74), 32, 900);
    ctx.font = `900 ${lostNameSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(lostName, W - 152), 76, infoY);

    ctx.fillStyle = '#fca5a5';
    ctx.font = `700 ${isSquare ? 25 : (isPost ? 28 : 34)}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📍 Son görüldüğü yer: ' + (animal.location || 'Boğaziçi Kampüs'), W - 152), 76, infoY + (isSquare ? 38 : (isPost ? 44 : 54)));

    // Hikaye / Tanımlayıcı özellik + QR
    const hasQr = Boolean(qrImg);
    const qrSize = isSquare ? 156 : (isPost ? 168 : 210);
    const qrX = W - 76 - qrSize;
    const textMaxW = hasQr ? (qrX - 104) : (W - 152);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `500 ${isSquare ? 23 : (isPost ? 25 : 30)}px Outfit, system-ui, sans-serif`;
    drawWrappedText(story, 76, infoY + (isSquare ? 78 : (isPost ? 92 : 114)), textMaxW, isSquare ? 31 : (isPost ? 34 : 42), isSquare ? 2 : (isPost ? 2 : 4));

    // Yüksek kontrastlı iletişim bandı
    const cY = H - safeBottom - (isSquare ? 96 : (isPost ? 114 : 132));
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(76, cY, textMaxW, isSquare ? 64 : (isPost ? 72 : 84), 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    const lostCSz = fitFont('📞 ' + contactLabel, textMaxW - 44, isSquare ? 23 : (isPost ? 25 : 29), 16, 800);
    ctx.font = `800 ${lostCSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📞 ' + contactLabel, textMaxW - 44), 100, cY + (isSquare ? 41 : (isPost ? 45 : 53)));

    if (hasQr) {
      const qrBoxY = H - safeBottom - qrSize - (isPost ? 44 : 52);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrBoxY - 10, qrSize + 20, qrSize + 40, 20);
      ctx.fill();
      ctx.drawImage(qrImg, qrX, qrBoxY, qrSize, qrSize);
      ctx.fillStyle = '#991b1b';
      ctx.font = '800 18px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Gördüysen tara', qrX + qrSize / 2, qrBoxY + qrSize + 21);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(254,226,226,0.86)';
    ctx.font = '700 22px Outfit, system-ui, sans-serif';
    ctx.fillText('Lütfen paylaşın • Kampüs Patileri • @bogazicihayvan', W / 2, H - safeBottom + 8);
    return new Promise(r => canvas.toBlob(r, 'image/png'));
  }

  if (isCinematic) {
    // --- SİNEMATİK KOYU ŞABLON (Tam Ekran Fotoğraf + Buzlu Cam Alt Kart) ---
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 0, W, H);
    if (photo) {
      const sc = Math.max(W / photo.width, H / photo.height);
      const dw = photo.width * sc, dh = photo.height * sc;
      ctx.drawImage(photo, (W - dw) / 2, (H - dh) * cropY, dw, dh);
    }
    // Üst ve alt sinematik karartma geçişi
    const topFade = ctx.createLinearGradient(0, 0, 0, safeTop + 210);
    topFade.addColorStop(0, 'rgba(9, 14, 26, 0.85)');
    topFade.addColorStop(1, 'rgba(9, 14, 26, 0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, W, safeTop + 210);

    const botFade = ctx.createLinearGradient(0, H * 0.42, 0, H);
    botFade.addColorStop(0, 'rgba(9, 14, 26, 0)');
    botFade.addColorStop(0.45, 'rgba(9, 14, 26, 0.78)');
    botFade.addColorStop(1, 'rgba(9, 14, 26, 0.96)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);

    // Üst kurumsal başlık (safe zone içinde)
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '700 24px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUHAY  •  BOĞAZİÇİ HAYVAN HAKLARI TOPLULUĞU', W / 2, safeTop + 26);
    drawBuhaySeal(W - 88, safeTop + 76, 46);

    // Durum rozeti (üst ortada parlak hap)
    ctx.font = '800 28px Outfit, system-ui, sans-serif';
    const bw = Math.min(W - 310, ctx.measureText(badgeText).width + 64);
    ctx.fillStyle = basePalette.accent;
    ctx.beginPath();
    ctx.roundRect((W - bw) / 2, safeTop + 52, bw, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(truncateToWidth(badgeText, bw - 40), W / 2, safeTop + 93);

    // Alt cam bilgi paneli
    const panelH = isPost ? 590 : 720;
    const panelTop = H - safeBottom - panelH - 36;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(54, panelTop, W - 108, panelH, 40);
    ctx.fill();
    ctx.stroke();

    // Karakter etiketleri (panelin hemen üstünde)
    if (traits.length) {
      ctx.font = '700 22px Outfit, system-ui, sans-serif';
      let tx = 72;
      const ty = panelTop - 58;
      traits.forEach(tr => {
        const lbl = '🐾 ' + tr;
        const tw = ctx.measureText(lbl).width + 34;
        if (tx + tw > W - 72) return;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, 44, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(lbl, tx + 17, ty + 30);
        tx += tw + 12;
      });
    }

    // İsim & Konum (otomatik boyutlandırma)
    const nameY = panelTop + (isPost ? 84 : 98);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    const cinName = String(animal.name || '').trim();
    const cinNameSz = fitFont(cinName, W - 196, isPost ? 58 : 70, 34, 800);
    ctx.font = `800 ${cinNameSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(cinName, W - 196), 92, nameY);

    ctx.fillStyle = '#fcd34d';
    ctx.font = `600 ${isPost ? 28 : 34}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📍 ' + (animal.location || 'Boğaziçi Kampüs'), W - 196), 92, nameY + (isPost ? 42 : 52));

    // 3'lü cam kutucuklar
    const boxY = nameY + (isPost ? 66 : 86);
    const boxGap = 16;
    const boxW = (W - 184 - boxGap * 2) / 3;
    const boxH = isPost ? 92 : 110;
    pills.forEach(([k, v, ok], i) => {
      const bx = 92 + i * (boxW + boxGap);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.beginPath();
      ctx.roundRect(bx, boxY, boxW, boxH, 20);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.font = '700 18px Outfit, system-ui, sans-serif';
      ctx.fillText(k, bx + 18, boxY + (isPost ? 34 : 40));
      ctx.fillStyle = ok ? '#6ee7b7' : '#ffffff';
      ctx.font = `700 ${isPost ? 23 : 26}px Outfit, system-ui, sans-serif`;
      ctx.fillText(truncateToWidth(v, boxW - 32), bx + 18, boxY + (isPost ? 70 : 82));
    });

    // Hikaye + İletişim + QR
    const hasQr = Boolean(qrImg);
    const qrSize = isPost ? 168 : 202;
    const qrX = W - 92 - qrSize;
    const bottomY = boxY + boxH + (isPost ? 28 : 42);
    const textMaxW = hasQr ? (qrX - 118) : (W - 184);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.font = `500 ${isPost ? 25 : 29}px Outfit, system-ui, sans-serif`;
    drawWrappedText(story, 92, bottomY + 26, textMaxW, isPost ? 34 : 40, isPost ? 3 : 4);

    const contactY = panelTop + panelH - (isPost ? 96 : 114);
    const ctaH = isPost ? 68 : 80;
    const ctaGrad = ctx.createLinearGradient(92, contactY, 92 + textMaxW, contactY);
    ctaGrad.addColorStop(0, basePalette.c1);
    ctaGrad.addColorStop(1, basePalette.c2);
    ctx.fillStyle = ctaGrad;
    ctx.beginPath();
    ctx.roundRect(92, contactY, textMaxW, ctaH, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = `700 ${isPost ? 14 : 16}px Outfit, system-ui, sans-serif`;
    ctx.fillText(animal.isAdoptable ? 'SAHİPLENME & İLETİŞİM' : 'BİLGİ & İLETİŞİM', 112, contactY + (isPost ? 24 : 28));
    ctx.fillStyle = '#ffffff';
    const cinContactSz = fitFont('📩 ' + contactLabel, textMaxW - 36, isPost ? 23 : 26, 17, 800);
    ctx.font = `800 ${cinContactSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📩 ' + contactLabel, textMaxW - 36), 112, contactY + (isPost ? 52 : 60));

    if (hasQr) {
      const qrBoxY = panelTop + panelH - qrSize - (isPost ? 48 : 56);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrBoxY - 10, qrSize + 20, qrSize + 40, 20);
      ctx.fill();
      ctx.drawImage(qrImg, qrX, qrBoxY, qrSize, qrSize);
      ctx.fillStyle = '#334155';
      ctx.font = '700 19px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Profili tara', qrX + qrSize / 2, qrBoxY + qrSize + 21);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 22px Outfit, system-ui, sans-serif';
    ctx.fillText(footerNote, W / 2, H - safeBottom + 4);
    return new Promise(r => canvas.toBlob(r, 'image/png'));
  }

  if (isMagazine) {
    // --- 5. TEMA: DERGİ KAPAĞI (Vogue / Editorial Full-Bleed Magazine Cover) ---
    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(0, 0, W, H);
    if (photo) {
      const sc = Math.max(W / photo.width, H / photo.height);
      const dw = photo.width * sc, dh = photo.height * sc;
      ctx.drawImage(photo, (W - dw) / 2, (H - dh) * cropY, dw, dh);
    }
    // Üst editoryal vinyet & alt derin geçiş
    const mTopG = ctx.createLinearGradient(0, 0, 0, safeTop + 260);
    mTopG.addColorStop(0, 'rgba(12, 10, 9, 0.86)');
    mTopG.addColorStop(0.65, 'rgba(12, 10, 9, 0.42)');
    mTopG.addColorStop(1, 'rgba(12, 10, 9, 0)');
    ctx.fillStyle = mTopG;
    ctx.fillRect(0, 0, W, safeTop + 260);

    const mBotG = ctx.createLinearGradient(0, H * 0.48, 0, H);
    mBotG.addColorStop(0, 'rgba(12, 10, 9, 0)');
    mBotG.addColorStop(0.42, 'rgba(12, 10, 9, 0.72)');
    mBotG.addColorStop(1, 'rgba(12, 10, 9, 0.96)');
    ctx.fillStyle = mBotG;
    ctx.fillRect(0, H * 0.48, W, H * 0.52);

    // İnce dergi iç çerçevesi
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, safeTop, W - 72, H - safeTop - safeBottom);

    // Üst dergi masthead (Vogue / National Geographic stili)
    const mastText = badgeText.replace(/[^\p{L}\p{N}\s•\-–—]/gu, '').trim().toLocaleUpperCase('tr-TR') || 'YUVA ARIYOR';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = '700 20px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOĞAZİÇİ ÜNİVERSİTESİ   •   BUHAY ÖZEL SAYI', W / 2, safeTop + 42);

    const mastSz = fitFont(mastText, W - 160, isSquare ? 78 : (isPost ? 92 : 110), 42, 900, 'Georgia, "Times New Roman", serif');
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${mastSz}px Georgia, "Times New Roman", serif`;
    ctx.fillText(truncateToWidth(mastText, W - 160), W / 2, safeTop + (isSquare ? 124 : (isPost ? 140 : 162)));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(72, safeTop + (isSquare ? 142 : (isPost ? 160 : 184)), W - 144, 1.5);
    drawBuhaySeal(W - 92, safeTop + (isSquare ? 202 : 238), isSquare ? 40 : 48);

    // Alt editoryal içerik alanı (tüm formatlarda QR ile sıfır çakışma)
    const hasQr = Boolean(qrImg);
    const qrSize = isSquare ? 132 : (isPost ? 148 : 178);
    const qrX = W - 72 - qrSize;
    const qrBoxY = H - safeBottom - qrSize - 66;
    const textMaxW = hasQr ? (qrX - 102) : (W - 144);
    const ctaH = isSquare ? 62 : (isPost ? 68 : 78);
    const ctaY = H - safeBottom - ctaH - 36;

    // İsim (büyük editoryal başlık) + Konum
    const specH = isSquare ? 64 : 76;
    const specY = Math.min(
      ctaY - specH - (isSquare ? 112 : (isPost ? 128 : 164)),
      qrBoxY - 26 - specH
    );
    const nameY = specY - (isSquare ? 46 : 56);

    const magName = String(animal.name || '').trim();
    const magNameSz = fitFont(magName, W - 160, isSquare ? 64 : (isPost ? 74 : 88), 38, 900);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${magNameSz}px Georgia, "Times New Roman", serif`;
    ctx.fillText(truncateToWidth(magName, W - 160), 72, nameY);

    const cleanAge = animal.age && !/bilinmiyor|belirtilmedi/i.test(animal.age) ? ` • ${String(animal.age).trim()}` : '';
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 ${isSquare ? 23 : (isPost ? 26 : 30)}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(`📍 ${animal.location || 'Boğaziçi Kampüs'}${cleanAge}`, W - 160), 72, nameY + (isSquare ? 34 : 42));

    // İsviçre ızgarası ince çizgili 3'lü özellik şeridi
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, specY);
    ctx.lineTo(W - 72, specY);
    ctx.moveTo(72, specY + specH);
    ctx.lineTo(W - 72, specY + specH);
    ctx.stroke();

    const colW = (W - 144) / 3;
    pills.forEach(([k, v, ok], i) => {
      const cx = 72 + i * colW;
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, specY + 12);
        ctx.lineTo(cx, specY + specH - 12);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '700 15px Outfit, system-ui, sans-serif';
      ctx.fillText(k, cx + (i > 0 ? 18 : 0), specY + 26);
      ctx.fillStyle = ok ? '#6ee7b7' : '#ffffff';
      ctx.font = `800 ${isSquare ? 21 : 24}px Outfit, system-ui, sans-serif`;
      ctx.fillText(truncateToWidth(v, colW - 24), cx + (i > 0 ? 18 : 0), specY + (isSquare ? 53 : 60));
    });

    // Kısa alıntı hikaye
    ctx.fillStyle = 'rgba(245, 245, 244, 0.9)';
    ctx.font = `500 ${isSquare ? 22 : (isPost ? 24 : 28)}px Outfit, system-ui, sans-serif`;
    drawWrappedText(story, 72, specY + specH + (isSquare ? 34 : 42), textMaxW, isSquare ? 29 : (isPost ? 32 : 38), isSquare ? 2 : (isPost ? 2 : 3));

    // Minimalist yüksek kontrastlı beyaz CTA hapı
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(72, ctaY, textMaxW, ctaH, 16);
    ctx.fill();
    ctx.fillStyle = '#57534e';
    ctx.font = `700 ${isSquare ? 12 : 14}px Outfit, system-ui, sans-serif`;
    ctx.fillText(animal.isAdoptable ? 'SAHİPLENMEK İÇİN İLETİŞİM' : 'BİLGİ & İLETİŞİM', 92, ctaY + (isSquare ? 22 : 26));
    ctx.fillStyle = '#0c0a09';
    const magCSz = fitFont('📩 ' + contactLabel, textMaxW - 36, isSquare ? 21 : (isPost ? 23 : 26), 16, 800);
    ctx.font = `800 ${magCSz}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth('📩 ' + contactLabel, textMaxW - 36), 92, ctaY + (isSquare ? 48 : (isPost ? 53 : 59)));

    if (hasQr) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrBoxY - 10, qrSize + 20, qrSize + 40, 18);
      ctx.fill();
      ctx.drawImage(qrImg, qrX, qrBoxY, qrSize, qrSize);
      ctx.fillStyle = '#1c1917';
      ctx.font = '800 17px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Profili tara', qrX + qrSize / 2, qrBoxY + qrSize + 20);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 19px Outfit, system-ui, sans-serif';
    ctx.fillText(footerNote, W / 2, H - safeBottom - 8);
    return new Promise(r => canvas.toBlob(r, 'image/png'));
  }

  // --- EDİTORYAL KREM & PASTEL ÇERÇEVE ŞABLONLARI (Pro Dergi Baskı Derinliği) ---
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isPastel) {
    bg.addColorStop(0, basePalette.pastelBg1);
    bg.addColorStop(1, basePalette.pastelBg2);
  } else {
    bg.addColorStop(0, basePalette.c1);
    bg.addColorStop(1, basePalette.c2);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ortam radyal ışık halesi
  const ambient = ctx.createRadialGradient(W * 0.5, H * 0.28, 60, W * 0.5, H * 0.28, W * 0.72);
  ambient.addColorStop(0, isPastel ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.16)');
  ambient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, W, H);

  // Üst kurumsal şerit (Instagram Story safe zone içinde)
  ctx.fillStyle = isPastel ? basePalette.accent : 'rgba(255,255,255,0.94)';
  ctx.font = '700 23px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUHAY  •  BOĞAZİÇİ HAYVAN HAKLARI TOPLULUĞU', W / 2, safeTop + 22);

  // Ana kart (yumuşak derinlik gölgesi ile)
  const cardTop = safeTop + 44;
  const cardH = H - cardTop - safeBottom - 36;
  ctx.save();
  ctx.shadowColor = isPastel ? 'rgba(28, 25, 23, 0.12)' : 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = isPastel ? '#ffffff' : '#fffdf9';
  ctx.beginPath();
  ctx.roundRect(54, cardTop, W - 108, cardH, 44);
  ctx.fill();
  ctx.restore();
  if (isPastel) {
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(54, cardTop, W - 108, cardH, 44);
    ctx.stroke();
  }

  // Kapak fotoğrafı (ince derinlik gölgesi + iç çerçeve)
  const px = 88, py = cardTop + 32, pw = W - 176, ph = isSquare ? 372 : (isPost ? 506 : 714);
  ctx.save();
  ctx.shadowColor = 'rgba(28, 25, 23, 0.22)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = basePalette.soft;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 32);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 32);
  ctx.clip();
  ctx.fillStyle = basePalette.soft;
  ctx.fillRect(px, py, pw, ph);
  if (photo) {
    const sc = Math.max(pw / photo.width, ph / photo.height);
    const dw = photo.width * sc, dh = photo.height * sc;
    ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * cropY, dw, dh);
  }
  // Üstten hafif sinematik kontrast geçişi (rozet & mühür okunurluğu için)
  const topScrim = ctx.createLinearGradient(0, py, 0, py + 120);
  topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(px, py, pw, 120);
  // Vignette & karakter etiketleri
  drawTraitPillsOnPhoto(px, py, pw, ph);

  // Üst-sol durum rozeti (metin genişliğine dinamik + yumuşak gölge)
  ctx.font = '800 25px Outfit, system-ui, sans-serif';
  const dynBadgeW = Math.min(pw - 160, ctx.measureText(badgeText).width + 54);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = basePalette.accent;
  ctx.beginPath();
  ctx.roundRect(px + 24, py + 24, dynBadgeW, 56, 28);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(truncateToWidth(badgeText, dynBadgeW - 44), px + 48, py + 61);
  ctx.restore();

  // İnce fotoğraf iç kenar çizgisi
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px + 1, py + 1, pw - 2, ph - 2, 31);
  ctx.stroke();

  // Resmi BUHAY mührü (fotoğrafın sağ üst köşesi)
  drawBuhaySeal(px + pw - 58, py + 58, 42);

  // İnce kart içi pati filigranı (sağ orta)
  drawPawWatermark(W - 140, py + ph + 145, 76, basePalette.accent + '0d');

  // İsim + Sağda Yaş Rozeti + Konum (çakışmasız otomatik boyutlandırma)
  const nameY = py + ph + (isPost ? 66 : 80);
  const cleanAge = animal.age && !/bilinmiyor|belirtilmedi/i.test(animal.age) ? String(animal.age).trim().slice(0, 16) : '';
  let ageReservedW = 0;
  if (cleanAge) {
    ctx.font = `700 ${isPost ? 22 : 25}px Outfit, system-ui, sans-serif`;
    const ageLabel = '🎂 ' + cleanAge;
    const ageW = ctx.measureText(ageLabel).width + 38;
    ageReservedW = ageW + 20;
    const ageX = W - 96 - ageW;
    const ageY = nameY - (isPost ? 42 : 50);
    ctx.fillStyle = basePalette.soft;
    ctx.strokeStyle = basePalette.accent + '44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ageX, ageY, ageW, isPost ? 48 : 56, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = basePalette.accent;
    ctx.textAlign = 'center';
    ctx.fillText(ageLabel, ageX + ageW / 2, ageY + (isPost ? 32 : 37));
    ctx.textAlign = 'left';
  }

  const nameMaxW = W - 192 - ageReservedW;
  const cleanName = String(animal.name || '').trim();
  const edNameSz = fitFont(cleanName, nameMaxW, isPost ? 56 : 68, 34, 800);
  ctx.fillStyle = '#1c1917';
  ctx.font = `800 ${edNameSz}px Outfit, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(truncateToWidth(cleanName, nameMaxW), 96, nameY);

  ctx.fillStyle = basePalette.accent;
  ctx.font = `600 ${isPost ? 27 : 33}px Outfit, system-ui, sans-serif`;
  ctx.fillText(truncateToWidth('📍 ' + (animal.location || 'Boğaziçi Kampüs'), W - 192), 96, nameY + (isPost ? 40 : 50));

  // 3'lü Bilgi Kutucuğu (İnce çerçeveli & ikonlu)
  const boxY = nameY + (isPost ? 62 : 78);
  const boxGap = 18;
  const boxW = (W - 192 - boxGap * 2) / 3;
  const boxH = isPost ? 92 : 108;
  const boxIcons = ['⚥ ', '✂️ ', '🩺 '];
  pills.forEach(([k, v, ok], i) => {
    const bx = 96 + i * (boxW + boxGap);
    ctx.fillStyle = basePalette.soft;
    ctx.strokeStyle = basePalette.accent + '26';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, boxY, boxW, boxH, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = basePalette.accent;
    ctx.font = '700 18px Outfit, system-ui, sans-serif';
    ctx.fillText(boxIcons[i] + k, bx + 18, boxY + (isPost ? 33 : 40));
    ctx.fillStyle = ok ? '#047857' : '#1c1917';
    ctx.font = `700 ${isPost ? 22 : 26}px Outfit, system-ui, sans-serif`;
    ctx.fillText(truncateToWidth(v, boxW - 32), bx + 18, boxY + (isPost ? 69 : 81));
  });

  // İnce editoryal ayırıcı çizgi
  const divY = boxY + boxH + (isPost ? 20 : 28);
  ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.fillRect(96, divY, W - 192, 2);

  // Alt alan: Sol hikaye (vurgu alıntı çizgili) + gradyan iletişim bandı, Sağ yükseltilmiş QR kartı
  const hasQr = Boolean(qrImg);
  const qrSize = isPost ? 172 : 202;
  const qrX = W - 96 - qrSize;
  const bottomY = divY + (isPost ? 14 : 22);
  const textMaxW = hasQr ? (qrX - 142) : (W - 210);

  // Sol vurgu alıntı çizgisi
  const storyTopY = bottomY + 6;
  ctx.fillStyle = basePalette.accent;
  ctx.beginPath();
  ctx.roundRect(96, storyTopY, 6, isPost ? 92 : 148, 3);
  ctx.fill();

  ctx.fillStyle = '#44403c';
  ctx.font = `500 ${isPost ? 24 : 28}px Outfit, system-ui, sans-serif`;
  drawWrappedText(story, 116, storyTopY + 26, textMaxW, isPost ? 33 : 40, isPost ? 3 : 4);

  // Story sahiplendirme afişlerinde güven/süreç şeridi
  const contactY = cardTop + cardH - (isPost ? 96 : 114);
  const contactH = isPost ? 68 : 82;
  const contactW = hasQr ? (qrX - 124) : (W - 192);
  if (!isPost && animal.isAdoptable) {
    ctx.fillStyle = basePalette.accent;
    ctx.font = '700 20px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('✓ BUHAY Takip Destekli   •   ✓ Ömürlük Yuva', 96, contactY - 18);
  }

  // Gradyan 2 satırlı profesyonel İletişim CTA bandı (sol alt)
  ctx.save();
  ctx.shadowColor = basePalette.accent + '48';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 7;
  const ctaG = ctx.createLinearGradient(96, contactY, 96 + contactW, contactY);
  ctaG.addColorStop(0, basePalette.c1);
  ctaG.addColorStop(1, basePalette.c2);
  ctx.fillStyle = ctaG;
  ctx.beginPath();
  ctx.roundRect(96, contactY, contactW, contactH, 22);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(97, contactY + 1, contactW - 2, contactH - 2, 21);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `700 ${isPost ? 14 : 16}px Outfit, system-ui, sans-serif`;
  ctx.fillText(animal.isAdoptable ? 'SAHİPLENMEK İÇİN İLETİŞİM' : 'BİLGİ & İLETİŞİM', 118, contactY + (isPost ? 24 : 29));
  ctx.fillStyle = '#ffffff';
  const edContactSz = fitFont('📩 ' + contactLabel, contactW - 40, isPost ? 23 : 27, 17, 800);
  ctx.font = `800 ${edContactSz}px Outfit, system-ui, sans-serif`;
  ctx.fillText(truncateToWidth('📩 ' + contactLabel, contactW - 40), 118, contactY + (isPost ? 52 : 62));

  // QR Kod kutusu (sağ alt — yükseltilmiş gölgeyle)
  if (hasQr) {
    const qrBoxY = cardTop + cardH - qrSize - (isPost ? 50 : 58);
    ctx.save();
    ctx.shadowColor = 'rgba(28, 25, 23, 0.16)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(qrX - 10, qrBoxY - 10, qrSize + 20, qrSize + 44, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.drawImage(qrImg, qrX, qrBoxY, qrSize, qrSize);
    ctx.fillStyle = '#44403c';
    ctx.font = '700 18px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📱 Profili tara', qrX + qrSize / 2, qrBoxY + qrSize + 23);
  }

  // En alt güven şeridi (safe zone içinde)
  ctx.textAlign = 'center';
  ctx.fillStyle = isPastel ? basePalette.accent : 'rgba(255,255,255,0.92)';
  ctx.font = '600 22px Outfit, system-ui, sans-serif';
  ctx.fillText(footerNote, W / 2, H - safeBottom + 4);

  return new Promise(r => canvas.toBlob(r, 'image/png'));
}

function buildPosterCaption(animal, badge, contact) {
  if (!animal) return '';
  const head = (badge || getDefaultPosterBadge(animal)).trim();
  const lines = [
    `${head}`,
    `🐾 ${animal.name}${animal.location ? ` — ${animal.location}` : ''}`,
    ''
  ];
  const facts = [];
  const capGender = cleanField(animal.gender);
  const capAge = cleanField(animal.age);
  const capNeutered = cleanField(animal.neutered);
  const capVaccine = cleanField(animal.vaccine);
  const capHealth = cleanField(animal.health);
  const capNotes = cleanField(animal.notes);
  if (capGender) facts.push(`Cinsiyet: ${capGender}`);
  if (capAge) facts.push(`Yaş: ${capAge}`);
  if (capNeutered) facts.push(`Kısırlaştırma: ${capNeutered}`);
  if (capVaccine) facts.push(`Aşı: ${capVaccine}`);
  if (capHealth) facts.push(`Sağlık: ${capHealth}`);
  if (facts.length) lines.push(facts.map(f => `• ${f}`).join('\n'));
  if (Array.isArray(animal.traits) && animal.traits.length) {
    lines.push(`• Karakter: ${animal.traits.join(', ')}`);
  }
  if (capNotes) {
    lines.push('', capNotes);
  }
  lines.push(
    '',
    `📩 İletişim: ${(contact || animal.contact || 'IG: @bogazicihayvan • BUHAY').trim()}`,
    `🔗 Profil: ${getAnimalShareUrl(animal)}`,
    '',
    animal.isSOS || posterTheme === 'lost'
      ? '#KayıpKedi #BoğaziçiÜniversitesi #BUHAY #KampüsPatileri #AcilPaylaş'
      : '#SatınAlmaSahiplen #YuvaArıyor #BoğaziçiÜniversitesi #BUHAY #KampüsPatileri'
  );
  return lines.join('\n');
}

async function refreshPosterPreview() {
  if (!posterAnimal) return;
  const seq = ++posterRenderSeq;
  const imgEl = $('poster-preview-img');
  const dlBtn = $('poster-download-btn');
  const shBtn = $('poster-share-btn');
  imgEl.style.opacity = '0.45';
  if (dlBtn) dlBtn.disabled = true;
  if (shBtn) shBtn.disabled = true;
  try {
    const nextBlob = await renderPosterBlob(posterAnimal, posterFormat, posterTheme, posterCustomBadge, posterCustomContact, posterCropY, posterPhotoSrc);
    const modal = $('poster-modal');
    if (seq !== posterRenderSeq || !modal || modal.hidden || !nextBlob) return;
    posterBlob = nextBlob;
    if (posterPreviewUrl) URL.revokeObjectURL(posterPreviewUrl);
    posterPreviewUrl = URL.createObjectURL(posterBlob);
    imgEl.src = posterPreviewUrl;
  } catch (err) {
    if (seq === posterRenderSeq) showToast('Afiş önizlemesi oluşturulamadı.', 'error');
  } finally {
    if (seq === posterRenderSeq) {
      imgEl.style.opacity = '1';
      if (dlBtn) dlBtn.disabled = !posterBlob;
      if (shBtn) shBtn.disabled = !posterBlob;
    }
  }
}

function syncPosterControls() {
  const isLabel = posterFormat === 'label';
  const themeBar = document.querySelector('#poster-modal .poster-theme-bar');
  const badgeIn = $('poster-custom-badge');
  const presets = $('poster-badge-presets');
  const customRow = document.querySelector('#poster-modal .poster-custom-row');
  if (themeBar) themeBar.hidden = isLabel;
  if (badgeIn) badgeIn.hidden = isLabel;
  if (presets) presets.hidden = isLabel;
  if (customRow) customRow.classList.toggle('single-col', isLabel);
}

function generatePoster(animal) {
  if (!animal) return;
  posterAnimal = animal;
  posterBlob = null;
  if (posterPreviewUrl) {
    URL.revokeObjectURL(posterPreviewUrl);
    posterPreviewUrl = '';
  }
  const prevImg = $('poster-preview-img');
  if (prevImg) prevImg.removeAttribute('src');
  const photos = [animal.image, ...(Array.isArray(animal.gallery) ? animal.gallery : [])].filter(Boolean);
  posterPhotoSrc = photos[0] || '';
  posterFormat = 'story';
  posterTheme = animal.isSOS ? 'lost' : 'editorial';
  posterCropY = 0.25;
  posterCustomBadge = getDefaultPosterBadge(animal);
  posterCustomContact = animal.contact || 'IG: @bogazicihayvan • BUHAY';
  const badgeInput = $('poster-custom-badge');
  const contactInput = $('poster-custom-contact');
  if (badgeInput) badgeInput.value = posterCustomBadge;
  if (contactInput) contactInput.value = posterCustomContact;
  document.querySelectorAll('#poster-modal .poster-format-bar .guide-tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.format === 'story');
  });
  document.querySelectorAll('#poster-modal .poster-theme-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.theme === posterTheme);
  });
  document.querySelectorAll('#poster-modal .poster-crop-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.crop === '0.25');
  });
  document.querySelectorAll('#poster-badge-presets .poster-preset-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.badge === posterCustomBadge);
  });

  // Çoklu fotoğraflı canlarda kapak fotoğrafı seçici
  const picker = $('poster-photo-picker');
  if (picker) {
    picker.textContent = '';
    if (photos.length > 1) {
      picker.hidden = false;
      picker.appendChild(el('span', 'poster-crop-label', 'Fotoğraf:'));
      photos.forEach((src, i) => {
        const btn = el('button', 'poster-photo-thumb' + (i === 0 ? ' active' : ''));
        btn.type = 'button';
        btn.setAttribute('aria-label', `Fotoğraf ${i + 1}`);
        const ti = document.createElement('img');
        ti.src = src;
        ti.alt = '';
        btn.appendChild(ti);
        btn.addEventListener('click', () => {
          if (posterPhotoSrc === src) return;
          posterPhotoSrc = src;
          picker.querySelectorAll('.poster-photo-thumb').forEach(t => t.classList.toggle('active', t === btn));
          refreshPosterPreview();
        });
        picker.appendChild(btn);
      });
    } else {
      picker.hidden = true;
    }
  }

  syncPosterControls();
  openModal($('poster-modal'));
  refreshPosterPreview();
}

function navigateDetail(delta) {
  if (!['cat', 'dog', 'adopt', 'station'].includes(currentType)) return;
  if (!currentViewedAnimal || lastRenderedList.length <= 1) return;
  const idx = lastRenderedList.findIndex(a => a.id === currentViewedAnimal.id);
  if (idx === -1) return;
  const nextIdx = (idx + delta + lastRenderedList.length) % lastRenderedList.length;
  openDetailModal(lastRenderedList[nextIdx]);
}

function setupEventListeners() {
  const detailModal = $('animal-modal');
  const addModal = $('add-modal');
  const zoomModal = $('image-zoom-modal');
  const identifyModal = $('identify-modal');
  const posterModal = $('poster-modal');
  const filterModal = $('filter-modal');

  window.addEventListener('hashchange', openAnimalFromUrl);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.type));
  });

  document.querySelectorAll('.bnav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav === 'canlar' ? lastCanlarTab : btn.dataset.nav;
      setTab(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin && location.protocol !== 'file:') return;
    const msg = e.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'kampus3d:score') {
      try {
        const s = Math.max(0, parseInt(localStorage.getItem(STORAGE_KEYS.score) || '0', 10) || 0);
        currentScore = s;
        renderScore(true);
        checkTrophies();
        const save3d = readJSON('kampus3d_save_v1', {}) || {};
        const bestEl = $('game-best-chip');
        if (bestEl) {
          bestEl.textContent = '';
          bestEl.append(icon('fa-solid fa-trophy'), ` En İyi: ${(save3d.bestScore || 0).toLocaleString('tr-TR')}`);
        }
        const albEl = $('game-album-chip');
        if (albEl) {
          const albN = Array.isArray(save3d.album) ? save3d.album.length : 0;
          albEl.textContent = '';
          albEl.append(icon('fa-solid fa-paw'), ` Albüm: ${albN}/12`);
        }
      } catch { /* ignore */ }
    } else if (msg.type === 'kampus3d:settingsSync') {
      applyBatterySaverClass();
      const saverBtn = $('game-tab-saver-btn');
      if (saverBtn) {
        const on = isBatterySaverEnabled();
        saverBtn.classList.toggle('active', on);
        saverBtn.textContent = '';
        saverBtn.append(icon(on ? 'fa-solid fa-leaf' : 'fa-solid fa-bolt'), on ? ' Pil Tasarrufu' : ' Yüksek');
        saverBtn.setAttribute('aria-pressed', String(on));
        saverBtn.title = on ? 'Pil Tasarrufu açık (30 FPS, serin çalışma)' : 'Yüksek mod (daha yüksek grafik & şarj kullanımı)';
      }
      if (currentType === 'system') renderAnimals();
    } else if (msg.type === 'kampus3d:exit') {
      setTab('cat');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  document.addEventListener('visibilitychange', () => {
    postToGameIframe({ type: document.hidden ? 'kampus3d:sleep' : 'kampus3d:wake' });
  });

  $('install-btn').addEventListener('click', triggerPWAInstall);
  $('scroll-top-btn').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  applyBatterySaverClass();
  const scrollTopBtn = $('scroll-top-btn');
  const appHeader = document.querySelector('.app-header');
  const scrollProgress = $('scroll-progress');
  let scrollRaf = 0;
  window.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const y = window.scrollY;
      if (scrollTopBtn) scrollTopBtn.hidden = y < 420;
      if (appHeader) {
        if (y > 48) appHeader.classList.add('scrolled');
        else if (y < 14) appHeader.classList.remove('scrolled');
      }
      if (scrollProgress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        scrollProgress.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`;
      }
    });
  }, { passive: true });
  $('m-fav-btn').addEventListener('click', () => {
    if (currentViewedAnimal) toggleFavorite(currentViewedAnimal.id);
  });
  $('m-location-btn').addEventListener('click', () => {
    if (!currentViewedAnimal || !currentViewedAnimal.location) return;
    const loc = currentViewedAnimal.location.split('-')[0].trim();
    const targetType = currentViewedAnimal.type;
    closeModal(detailModal);
    currentCatFilter = 'all';
    currentRegion = 'all';
    $('search-input').value = loc;
    syncSearchClear();
    setTab(targetType, { keepSearch: true });
    showToast(`"${loc}" konumundaki kayıtlar filtrelendi.`, '', 2400);
  });
  $('modal-prev').addEventListener('click', () => navigateDetail(-1));
  $('modal-next').addEventListener('click', () => navigateDetail(1));
  $('zoom-prev').addEventListener('click', () => navigateZoom(-1));
  $('zoom-next').addEventListener('click', () => navigateZoom(1));
  $('poster-btn').addEventListener('click', () => generatePoster(currentViewedAnimal));
  $('close-poster-modal').addEventListener('click', () => closeModal(posterModal));
  document.querySelectorAll('#poster-modal .poster-format-bar .guide-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      posterFormat = btn.dataset.format;
      document.querySelectorAll('#poster-modal .poster-format-bar .guide-tab-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      syncPosterControls();
      refreshPosterPreview();
    });
  });
  const syncPosterPresetActive = () => {
    const val = (posterCustomBadge || '').trim();
    document.querySelectorAll('#poster-badge-presets .poster-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.badge === val);
    });
  };
  document.querySelectorAll('#poster-modal .poster-theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      posterTheme = btn.dataset.theme;
      if (posterAnimal) {
        const defBadge = getDefaultPosterBadge(posterAnimal);
        const lostBadge = '🚨 KAYIP — GÖRENLER BİLDİRSİN';
        const trimmed = (posterCustomBadge || '').trim();
        if (!trimmed || trimmed === defBadge || trimmed === lostBadge) {
          posterCustomBadge = posterTheme === 'lost' ? lostBadge : defBadge;
          const badgeInput = $('poster-custom-badge');
          if (badgeInput) badgeInput.value = posterCustomBadge;
        }
      }
      syncPosterPresetActive();
      document.querySelectorAll('#poster-modal .poster-theme-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      refreshPosterPreview();
    });
  });
  document.querySelectorAll('#poster-badge-presets .poster-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      posterCustomBadge = btn.dataset.badge || '';
      const badgeIn = $('poster-custom-badge');
      if (badgeIn) badgeIn.value = posterCustomBadge;
      document.querySelectorAll('#poster-badge-presets .poster-preset-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      refreshPosterPreview();
    });
  });
  document.querySelectorAll('#poster-modal .poster-crop-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      posterCropY = parseFloat(btn.dataset.crop) || 0.25;
      document.querySelectorAll('#poster-modal .poster-crop-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      refreshPosterPreview();
    });
  });
  const schedulePosterRefresh = () => {
    clearTimeout(posterDebounceTimer);
    posterDebounceTimer = setTimeout(refreshPosterPreview, 240);
  };
  const posterBadgeInput = $('poster-custom-badge');
  const posterContactInput = $('poster-custom-contact');
  if (posterBadgeInput) {
    posterBadgeInput.addEventListener('input', e => {
      posterCustomBadge = e.target.value;
      syncPosterPresetActive();
      schedulePosterRefresh();
    });
  }
  if (posterContactInput) {
    posterContactInput.addEventListener('input', e => {
      posterCustomContact = e.target.value;
      schedulePosterRefresh();
    });
  }
  $('poster-caption-btn').addEventListener('click', async () => {
    if (!posterAnimal) return;
    const caption = buildPosterCaption(posterAnimal, posterCustomBadge, posterCustomContact);
    const ok = await copyText(caption);
    showToast(ok ? 'Instagram paylaşım metni panoya kopyalandı! 📋' : 'Metin kopyalanamadı.', ok ? 'success' : 'error');
  });
  $('poster-download-btn').addEventListener('click', () => {
    if (!posterBlob || !posterAnimal) return;
    const safeName = foldTR(posterAnimal.name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'pati';
    const a = document.createElement('a');
    a.href = posterPreviewUrl;
    a.download = `kampus-patileri-${safeName}-${posterFormat}.png`;
    a.click();
    showToast('Afiş indirildi! 🖼️', 'success');
  });
  $('poster-share-btn').addEventListener('click', async () => {
    if (!posterBlob || !posterAnimal) return;
    const safeName = foldTR(posterAnimal.name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'pati';
    const file = new File([posterBlob], `kampus-patileri-${safeName}-${posterFormat}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${posterAnimal.name} — Kampüs Patileri` });
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = posterPreviewUrl;
    a.download = file.name;
    a.click();
    showToast('Tarayıcı dosya paylaşımını desteklemiyor; afiş indirildi.', 'success');
  });
  $('seen-btn').addEventListener('click', () => {
    if (!currentViewedAnimal) return;
    const idx = animals.findIndex(a => a.id === currentViewedAnimal.id);
    if (idx === -1) return;
    const note = window.prompt(`${animals[idx].name} için kısa konum / durum notu (isteğe bağlı — boş bırakabilirsiniz):`, '');
    if (note === null) return;
    const cleanNote = String(note).trim().slice(0, 120);
    const now = Date.now();
    const prevLog = Array.isArray(animals[idx].seenLog) ? animals[idx].seenLog : [];
    const prev = animals[idx];
    const nextLog = [{ ts: now, note: cleanNote }, ...prevLog].slice(0, 3);
    animals[idx] = { ...prev, lastSeen: now, seenLog: nextLog };
    if (saveData()) {
      recordDailyActivity();
      showToast(`${animals[idx].name} için görülme kaydedildi! 📍`, 'success');
      renderAnimals();
      openDetailModal(animals[idx]);
    } else {
      animals[idx] = prev;
    }
  });

  // Detay modalında parmakla sola/sağa kaydırarak kedi değiştir
  let touchStartX = 0, touchStartY = 0, detailSwipeActive = false;
  const detailSheet = detailModal.querySelector('.modal-content');
  detailSheet.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) {
      detailSwipeActive = false;
      return;
    }
    detailSwipeActive = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  detailSheet.addEventListener('touchcancel', () => {
    detailSwipeActive = false;
  }, { passive: true });
  detailSheet.addEventListener('touchend', e => {
    if (!detailSwipeActive || !e.changedTouches.length) {
      detailSwipeActive = false;
      return;
    }
    detailSwipeActive = false;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      navigateDetail(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  // Büyütülmüş fotoğrafta (lightbox) parmakla sola/sağa kaydırarak galeri geçişi
  let zoomTouchX = 0, zoomTouchY = 0, zoomSwipeActive = false;
  zoomModal.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) {
      zoomSwipeActive = false;
      return;
    }
    zoomSwipeActive = true;
    zoomTouchX = e.touches[0].clientX;
    zoomTouchY = e.touches[0].clientY;
  }, { passive: true });
  zoomModal.addEventListener('touchcancel', () => {
    zoomSwipeActive = false;
  }, { passive: true });
  zoomModal.addEventListener('touchend', e => {
    if (!zoomSwipeActive || zoomGallery.length <= 1 || !e.changedTouches.length) {
      zoomSwipeActive = false;
      return;
    }
    zoomSwipeActive = false;
    const dx = e.changedTouches[0].clientX - zoomTouchX;
    const dy = e.changedTouches[0].clientY - zoomTouchY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      navigateZoom(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  $('view-toggle').addEventListener('click', () => {
    currentViewMode = currentViewMode === 'list' ? 'grid' : 'list';
    try { localStorage.setItem(STORAGE_KEYS.viewMode, currentViewMode); } catch (e) { /* önemsiz */ }
    syncViewToggle();
  });
  $('identify-btn').addEventListener('click', openIdentifyModal);
  $('open-filters-btn').addEventListener('click', () => openModal(filterModal));
  $('close-filter-modal').addEventListener('click', () => closeModal(filterModal));
  $('filter-apply-btn').addEventListener('click', () => closeModal(filterModal));
  $('filter-reset-btn').addEventListener('click', () => {
    currentCatFilter = 'all';
    currentRegion = 'all';
    currentSort = 'featured';
    $('search-input').value = '';
    syncSearchClear();
    renderAnimals();
  });
  const sortSelEl = $('sort-select');
  if (sortSelEl) {
    sortSelEl.addEventListener('change', e => {
      currentSort = e.target.value;
      renderAnimals();
    });
  }
  $('close-identify-modal').addEventListener('click', () => closeModal(identifyModal));
  $('id-region').addEventListener('change', renderIdentifyResults);

  const searchInput = $('search-input');
  const searchClear = $('search-clear');
  searchInput.addEventListener('input', () => {
    syncSearchClear();
    renderAnimals();
  });
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      syncSearchClear();
      renderAnimals();
      searchInput.focus();
    });
  }
  $('region-select').addEventListener('change', e => {
    currentRegion = e.target.value;
    renderAnimals();
  });
  $('emergency-shortcut').addEventListener('click', () => {
    currentGuideCampus = 'acil';
    setTab('guide');
  });
  $('theme-toggle').addEventListener('click', toggleTheme);
  $('fab-add').addEventListener('click', () => openAddForm(null));

  // İstasyon tek tıkla durum değiştirme
  document.querySelectorAll('#m-station-quick .sq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!currentViewedAnimal || currentViewedAnimal.type !== 'station') return;
      const idx = animals.findIndex(a => a.id === currentViewedAnimal.id);
      if (idx === -1) return;
      const newState = btn.dataset.state;
      const prev = animals[idx];
      animals[idx] = { ...prev, stationState: newState, lastFed: Date.now() };
      if (saveData()) {
        recordDailyActivity();
        showToast(`İstasyon durumu güncellendi: ${newState}`, 'success');
        renderAnimals();
        openDetailModal(animals[idx]);
      } else {
        animals[idx] = prev;
      }
    });
  });

  $('a-type').addEventListener('change', updateFormForType);
  $('a-adopt').addEventListener('change', updateContactVisibility);
  $('add-form').addEventListener('submit', handleSubmit);
  $('add-form').addEventListener('input', e => e.target.classList.remove('invalid'));

  // Seçilen dosya adını göster (galeri/kamera birbirini ezmesin)
  const fileInputs = [$('a-image-file'), $('a-camera-file')];
  fileInputs.forEach(input => {
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (file) {
        fileInputs.filter(other => other !== input).forEach(other => { other.value = ''; });
        $('selected-file-name').textContent = 'Seçilen: ' + file.name;
        const prev = $('a-photo-preview');
        if (prev) {
          if (prev.dataset.blobUrl) URL.revokeObjectURL(prev.dataset.blobUrl);
          const blobUrl = URL.createObjectURL(file);
          prev.dataset.blobUrl = blobUrl;
          prev.src = blobUrl;
          prev.hidden = false;
        }
      } else if (!fileInputs.some(i => i.files && i.files[0])) {
        $('selected-file-name').textContent = '';
        const prev = $('a-photo-preview');
        if (prev) {
          if (prev.dataset.blobUrl) {
            URL.revokeObjectURL(prev.dataset.blobUrl);
            delete prev.dataset.blobUrl;
          }
          const existing = editingAnimalId !== null ? animals.find(a => a.id === editingAnimalId) : null;
          if (existing && existing.image) {
            prev.src = existing.image;
            prev.hidden = false;
          } else {
            prev.hidden = true;
            prev.removeAttribute('src');
          }
        }
      }
    });
  });

  // Kapatma
  $('close-add-modal').addEventListener('click', () => closeModal(addModal));
  $('close-detail-modal').addEventListener('click', () => closeModal(detailModal));
  $('close-zoom-modal').addEventListener('click', () => closeModal(zoomModal));
  [detailModal, addModal, zoomModal, identifyModal, posterModal, filterModal, $('onboarding-modal')].filter(Boolean).forEach(modal => {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal(modal);
    });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const modal = topOpenModal();
      if (modal) closeModal(modal);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const top = topOpenModal();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      if (top === zoomModal) navigateZoom(delta);
      else if (top === detailModal) navigateDetail(delta);
    }
  });

  // Resmi büyüt
  $('m-img').addEventListener('click', () => {
    const a = currentViewedAnimal;
    const cap = a ? `${a.name}${a.location ? ' • ' + a.location : ''}${a.notes ? ' — ' + a.notes : ''}` : '';
    openImageZoom(
      $('m-img').src,
      a ? a.name : 'Fotoğraf',
      cap,
      detailGallery.length > 1 ? detailGallery : [],
      detailGalleryIdx
    );
  });

  // Ek galeri fotoğrafı seçici
  const galFile = $('a-gallery-file');
  if (galFile) {
    galFile.addEventListener('change', async () => {
      const selected = Array.from(galFile.files || []);
      const remaining = Math.max(0, 5 - editingGallery.length);
      if (remaining === 0) {
        showToast('En fazla 5 ek fotoğraf eklenebilir.', 'error');
        galFile.value = '';
        return;
      }
      if (selected.length > remaining) {
        showToast(`En fazla 5 ek fotoğraf eklenebilir; ilk ${remaining} fotoğraf eklendi.`);
      }
      for (const f of selected.slice(0, remaining)) {
        try {
          const dataUrl = await processImage(f);
          editingGallery.push(dataUrl);
        } catch (err) {
          showToast(formatImageError(err), 'error');
        }
      }
      galFile.value = '';
      renderFormGalleryThumbs();
    });
  }

  // İlk açılış tanıtım turu butonları
  const obSkip = $('ob-skip-btn');
  const obNext = $('ob-next-btn');
  if (obSkip) obSkip.addEventListener('click', finishOnboarding);
  if (obNext) {
    obNext.addEventListener('click', () => {
      if (obStep < ONBOARDING_STEPS.length - 1) {
        obStep++;
        renderOnboardingStep();
      } else {
        finishOnboarding();
      }
    });
  }

  // Güncelle
  $('edit-animal-btn').addEventListener('click', () => {
    if (!currentViewedAnimal) return;
    const animal = animals.find(a => a.id === currentViewedAnimal.id);
    if (!animal) return;
    closeModal(detailModal);
    openAddForm(animal);
  });

  // Sil
  $('delete-animal-btn').addEventListener('click', () => {
    if (editingAnimalId === null) return;
    if (!confirm('Bu kaydı kalıcı olarak silmek istediğinize emin misiniz? (Örn: sahiplendirildiyse veya aramızdan ayrıldıysa)')) return;
    const backup = animals;
    const deletedId = editingAnimalId;
    animals = animals.filter(a => a.id !== deletedId);
    if (!saveData()) {
      animals = backup;
      return;
    }
    if (favoriteIds.delete(deletedId)) {
      try { localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...favoriteIds])); } catch { /* ignore */ }
    }
    compareIds.delete(deletedId);
    editingAnimalId = null;
    renderAnimals();
    closeModal(addModal);
    showToast('Kayıt silindi.');
  });

  // Mama / su verildi (veya Anısına Kalp Bırak)
  $('feed-animal-btn').addEventListener('click', () => {
    if (!currentViewedAnimal) return;
    if (currentViewedAnimal.status === 'Aramızdan Ayrıldı') {
      const count = addMemorialHeart(currentViewedAnimal.id);
      vibrate(40);
      showToast(`🕯️ ${currentViewedAnimal.name} anısına kalp bıraktınız (${count}).`, 'success');
      renderAnimals();
      openDetailModal(currentViewedAnimal);
      return;
    }
    const idx = animals.findIndex(a => a.id === currentViewedAnimal.id);
    if (idx === -1) return;

    const previous = animals[idx].lastFed;
    const alreadyToday = previous && new Date(previous).toDateString() === new Date().toDateString();

    animals[idx] = { ...animals[idx], lastFed: Date.now() };
    if (!saveData()) {
      animals[idx] = { ...animals[idx], lastFed: previous };
      return;
    }

    // Puan şişirmeyi önlemek için: aynı canlıdan günde yalnızca bir kez puan
    recordDailyActivity();
    if (alreadyToday) {
      showToast('Kaydedildi. Bu can için bugün zaten puan kazandınız.');
    } else {
      updateScore(FEED_POINTS);
      showToast(`Teşekkürler! +${FEED_POINTS} puan kazandınız.`, 'success');
    }
    renderAnimals();
    openDetailModal(animals[idx]);
  });

  // Koruyucu ol
  $('guardian-btn').addEventListener('click', () => {
    if (!currentViewedAnimal) return;
    const name = prompt('Koruyucu olmak için lütfen isminizi veya takma adınızı girin:');
    if (!name || !name.trim()) return;
    const idx = animals.findIndex(a => a.id === currentViewedAnimal.id);
    if (idx === -1) return;
    const prev = animals[idx];
    animals[idx] = { ...prev, guardian: name.trim().slice(0, 40) };
    if (saveData()) {
      showToast('Teşekkürler! Artık bu canın koruyucusu olarak görünüyorsunuz. 🛡️', 'success');
      renderAnimals();
      openDetailModal(animals[idx]);
    } else {
      animals[idx] = prev;
    }
  });

  // Paylaş
  $('share-btn').addEventListener('click', async () => {
    const a = currentViewedAnimal;
    if (!a) return;
    vibrate(50);

    let text;
    if (a.type === 'station') {
      text = `${a.name} (${a.location}) mama/su istasyonunun durumu: ${a.stationState || 'bilinmiyor'}. Lütfen ilgilenelim!`;
    } else if (a.isSOS) {
      text = `ACİL: ${a.name} (${a.location}) kayıp veya acil durumda. Lütfen yardımcı olalım!`;
    } else if (a.isAdoptable) {
      text = `${a.name} yuva arıyor! (${a.location}). İletişim: ${a.contact || 'belirtilmedi'}`;
    } else {
      text = `Kampüsün can dostu ${a.name} (${a.location}) hakkında bilgi almak için Kampüs Patileri'ne göz atın.`;
    }
    const shareUrl = getAnimalShareUrl(a);
    const payload = { title: `${a.name} — Kampüs Patileri`, text, url: shareUrl };

    const flashShareCheck = () => {
      const btn = $('share-btn');
      if (!btn) return;
      btn.classList.add('share-ok');
      btn.textContent = '';
      btn.appendChild(icon('fa-solid fa-check'));
      setTimeout(() => {
        btn.classList.remove('share-ok');
        btn.textContent = '';
        btn.appendChild(icon('fa-solid fa-share-nodes'));
      }, 1500);
    };

    if (navigator.share) {
      try {
        await navigator.share(payload);
        flashShareCheck();
      } catch (err) {
        if (err.name !== 'AbortError') showToast('Paylaşım başarısız oldu.', 'error');
      }
    } else {
      const ok = await copyText(`${text}\n${shareUrl}`);
      if (ok) flashShareCheck();
      showToast(ok ? 'Canın direkt bağlantısı panoya kopyalandı.' : 'Bu tarayıcı paylaşımı desteklemiyor.', ok ? 'success' : 'error');
    }
  });

  // Sorun / Yaralı bildir (WhatsApp kulüp grubu + hazır şablon)
  $('report-btn').addEventListener('click', async () => {
    const a = currentViewedAnimal;
    if (!a) return;
    const issue = prompt(`${a.name} (${a.location || 'Kampüs'}) ile ilgili gözleminizi kısaca yazın (ör. kuru mama yiyemiyor, gözü iltihaplı, yaralı, mama kabı boş):`);
    if (issue === null) return;
    const noteText = issue.trim() || 'Durum kontrolü / destek gerekiyor.';
    const reportText = `[Kampüs Patileri Bildirimi]\nCanlı/Nokta: ${a.name}\nKonum: ${a.location || 'Belirtilmedi'}\nDurum: ${noteText}`;
    await copyText(reportText);
    showToast('Bildirim metni panoya kopyalandı. WhatsApp grubuna yapıştırabilirsiniz.', 'success', 4500);
    if (window.CLUB_WHATSAPP_URL) {
      const waSafe = safeHref(window.CLUB_WHATSAPP_URL);
      if (waSafe !== '#') window.open(waSafe, '_blank', 'noopener,noreferrer');
    }
  });

  // QR kod
  $('generate-qr-btn').addEventListener('click', () => {
    if (!currentViewedAnimal) return;
    const btn = $('generate-qr-btn');
    const qrBox = $('m-qr-preview');
    const qrImg = $('m-qr-img');
    const qrHelp = $('m-qr-help');
    const data = encodeURIComponent(getAnimalShareUrl(currentViewedAnimal));
    clearTimeout(qrLoadTimer);
    btn.disabled = true;
    const finish = () => {
      clearTimeout(qrLoadTimer);
      btn.disabled = false;
    };
    const fail = () => {
      finish();
      qrImg.onload = null;
      qrImg.onerror = null;
      qrBox.hidden = true;
      qrImg.hidden = true;
      qrHelp.hidden = true;
      showToast('QR kod oluşturulamadı. İnternet bağlantınızı kontrol edin.', 'error');
    };
    qrImg.onload = () => {
      finish();
      qrBox.hidden = false;
      qrImg.hidden = false;
      qrHelp.hidden = false;
    };
    qrImg.onerror = fail;
    qrLoadTimer = setTimeout(fail, 6000);
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&qzone=1&data=${data}`;
  });
}

// ---------------------------------------------------------------------------
// Detay modalı
// ---------------------------------------------------------------------------
let qrLoadTimer = null;

function setText(id, value, fallback = 'Belirtilmedi') {
  const node = $(id);
  const text = value && String(value).trim() ? String(value) : fallback;
  node.textContent = text;
  const low = normalizeText(text);
  node.classList.toggle('is-empty-val', low === 'belirtilmedi' || low === 'bilinmiyor');
}

function openDetailModal(animal) {
  currentViewedAnimal = animal;
  const mBody = $('animal-modal') && $('animal-modal').querySelector('.modal-body');
  if (mBody) mBody.scrollTop = 0;
  const isStation = animal.type === 'station';
  const isMemorial = !isStation && animal.status === 'Aramızdan Ayrıldı';
  $('m-fav-btn').hidden = isStation;
  if (!isStation) syncModalFavBtn(animal.id);
  const canNav = ['cat', 'dog', 'adopt', 'station'].includes(currentType) &&
    lastRenderedList.length > 1 &&
    lastRenderedList.some(a => a.id === animal.id);
  $('modal-prev').hidden = !canNav;
  $('modal-next').hidden = !canNav;
  try {
    const nextHash = `#can=${encodeURIComponent(animal.id)}`;
    if (location.hash !== nextHash) history.replaceState(null, '', location.pathname + location.search + nextHash);
  } catch (e) { /* önemsiz */ }

  const mImg = $('m-img');
  clearTimeout(mImg._fadeTimer);
  mImg.classList.remove('img-fade');
  detailGallery = [animal.image, ...(Array.isArray(animal.gallery) ? animal.gallery : [])].filter(Boolean);
  detailGalleryIdx = 0;
  mImg.onerror = () => { if (mImg.src !== PLACEHOLDER_IMG) mImg.src = PLACEHOLDER_IMG; };
  mImg.src = detailGallery[0] || PLACEHOLDER_IMG;
  mImg.alt = animal.name;

  const galDots = $('m-gallery-dots');
  const galCounter = $('m-gallery-counter');
  if (galDots) {
    if (detailGallery.length > 1) {
      galDots.hidden = false;
      galDots.textContent = '';
      if (galCounter) {
        galCounter.hidden = false;
        galCounter.textContent = `1 / ${detailGallery.length}`;
      }
      detailGallery.forEach((src, i) => {
        const dot = el('button', 'gal-dot' + (i === 0 ? ' active' : ''));
        dot.type = 'button';
        dot.setAttribute('aria-label', `Fotoğraf ${i + 1}`);
        dot.addEventListener('click', e => {
          e.stopPropagation();
          if (detailGalleryIdx === i) return;
          detailGalleryIdx = i;
          clearTimeout(mImg._fadeTimer);
          mImg.classList.add('img-fade');
          mImg._fadeTimer = setTimeout(() => {
            mImg.src = src;
            mImg.classList.remove('img-fade');
          }, 90);
          if (galCounter) galCounter.textContent = `${i + 1} / ${detailGallery.length}`;
          galDots.querySelectorAll('.gal-dot').forEach((d, idx) => d.classList.toggle('active', idx === i));
        });
        galDots.appendChild(dot);
      });
    } else {
      galDots.hidden = true;
      if (galCounter) galCounter.hidden = true;
    }
  }
  $('m-name').textContent = animal.name;
  setText('m-location', animal.location);

  // Koruyucu
  const hasGuardian = !isStation && !!animal.guardian;
  $('m-guardian-badge').hidden = !hasGuardian;
  $('m-guardian-name').textContent = hasGuardian ? animal.guardian : '';
  $('guardian-btn').hidden = isStation || hasGuardian || isMemorial;

  // Karakter etiketleri
  const traits = $('m-traits');
  traits.textContent = '';
  if (!isStation && Array.isArray(animal.traits)) {
    animal.traits.forEach(t => traits.appendChild(el('span', 'trait-capsule', t)));
  }

  // Rozetler
  $('m-sos-badge').hidden = isStation || !animal.isSOS;
  $('m-adopt-badge').hidden = isStation || !animal.isAdoptable;

  const statusBadge = $('m-status-badge');
  if (!isStation && animal.status) {
    const toneClass = animal.status === 'Sahiplenildi'
      ? 'pill-success'
      : (animal.status === 'Aramızdan Ayrıldı' ? 'pill-muted' : 'pill-info');
    statusBadge.className = 'pill ' + toneClass;
    $('m-status-text').textContent = animal.status;
    statusBadge.hidden = false;
  } else {
    statusBadge.hidden = true;
  }

  // Kartlar
  document.querySelectorAll('[data-animal-only]').forEach(card => { card.hidden = isStation; });
  $('m-station-card').hidden = !isStation;
  const stationQuick = $('m-station-quick');
  stationQuick.hidden = !isStation;
  if (isStation) {
    stationQuick.querySelectorAll('.sq-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.state === (animal.stationState || ''));
    });
  }

  const feedBtn = $('feed-animal-btn');
  const lastFedEl = $('m-last-fed');
  feedBtn.textContent = '';
  if (isStation) {
    setText('m-station-state', animal.stationState, 'Bilinmiyor');
    feedBtn.append(icon('fa-solid fa-rotate'), ' Suyu/Mamayı Tazeledim');
    feedBtn.className = 'submit-btn btn-blue';
    $('m-notes-card').hidden = true;
    $('m-links-box').hidden = true;
  } else {
    setText('m-gender', animal.gender, 'Bilinmiyor');
    setText('m-age', animal.age, 'Bilinmiyor');
    setText('m-health', animal.health);
    setText('m-vaccine', animal.vaccine);
    feedBtn.append(icon('fa-solid fa-bone'), ' Bugün Mama Verdim');
    feedBtn.className = 'submit-btn btn-amber';

    const neuteredCard = $('m-neutered-card');
    const unneutered = isUnneutered(animal);
    neuteredCard.classList.toggle('status-danger', unneutered);
    setText('m-neutered', unneutered ? `${animal.neutered} (Dikkat!)` : animal.neutered, 'Bilinmiyor');

    const hasNotes = !!(animal.notes && animal.notes.trim());
    $('m-notes-card').hidden = !hasNotes;
    if (hasNotes) setText('m-notes', animal.notes);

    const linksGrid = $('m-links-grid');
    linksGrid.textContent = '';
    const linkDefs = [
      [animal.treatmentUrl, 'Tedavi Kaydı', 'fa-solid fa-file-medical', 'doc-link-med'],
      [animal.receiptUrl, 'Ekstre Kaydı', 'fa-solid fa-receipt', 'doc-link-receipt'],
      [animal.photoFolderUrl, 'Fotoğraf Klasörü', 'fa-solid fa-images', 'doc-link-photo']
    ].filter(([url]) => !!url);

    $('m-links-box').hidden = linkDefs.length === 0;
    linkDefs.forEach(([url, textLabel, iconCls, toneCls]) => {
      const a = el('a', 'doc-link ' + toneCls);
      a.href = safeHref(url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.append(icon(iconCls), ' ' + textLabel);
      linksGrid.appendChild(a);
    });
  }

  const label = isStation ? 'Son yenilenme' : 'Son beslenme';
  if (isMemorial) {
    const mCount = getMemorialHearts(animal.id);
    lastFedEl.textContent = mCount
      ? `🕯️ ${mCount} gönüllü anısına kalp bıraktı`
      : '🕯️ Boğaziçi kampüsünün unutulmaz canı — Anısına kalp bırakabilirsiniz';
    lastFedEl.classList.remove('fresh');
    feedBtn.textContent = '';
    feedBtn.append(icon('fa-solid fa-heart'), ' Anısına Kalp Bırak 🕯️');
    feedBtn.className = 'submit-btn btn-memorial';
  } else {
    lastFedEl.textContent = `${label}: ${animal.lastFed ? timeAgo(animal.lastFed) : 'Henüz veri yok'}`;
    lastFedEl.classList.toggle('fresh', !!animal.lastFed);
  }

  const lastSeenEl = $('m-last-seen');
  if (!isStation && animal.lastSeen) {
    lastSeenEl.hidden = false;
    lastSeenEl.textContent = `Son görülme: ${timeAgo(animal.lastSeen)}`;
  } else {
    lastSeenEl.hidden = true;
  }

  const seenHistEl = $('m-seen-history');
  if (seenHistEl) {
    const log = !isStation && Array.isArray(animal.seenLog) ? animal.seenLog.slice(0, 3) : [];
    if (log.length) {
      seenHistEl.hidden = false;
      seenHistEl.textContent = '';
      log.forEach(entry => {
        const row = el('div', 'seen-item');
        row.append(
          el('span', 'seen-time', timeAgo(entry.ts)),
          el('span', 'seen-note', entry.note || 'Kampüste görüldü')
        );
        seenHistEl.appendChild(row);
      });
    } else {
      seenHistEl.hidden = true;
    }
  }
  $('seen-btn').hidden = isStation || isMemorial;
  $('poster-btn').hidden = isStation || isMemorial;

  // İletişim
  const showContact = !isStation && animal.isAdoptable;
  $('m-adopt-card').hidden = !showContact;
  if (showContact) setText('m-contact', animal.contact);

  // QR sıfırla
  clearTimeout(qrLoadTimer);
  if ($('generate-qr-btn')) $('generate-qr-btn').disabled = false;
  $('m-qr-preview').hidden = true;
  $('m-qr-img').hidden = true;
  $('m-qr-img').onload = null;
  $('m-qr-img').onerror = null;
  $('m-qr-img').removeAttribute('src');
  $('m-qr-help').hidden = true;

  openModal($('animal-modal'));
}
