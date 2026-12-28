// Kampüs Patileri 3D — Oyun verileri (Kampüs Patileri uygulamasındaki gerçek kayıtlarla uyumlu)

export const ROUND_SECONDS = 360;          // Akşam Turu süresi
export const START_HOUR = 17.25;           // Altın saat başlangıç!
export const END_HOUR = 24;                // 24:00
export const MENU_HOUR = 18.45;            // menüde Boğaziçi gün batımı

export const STORAGE = {
  kindness: 'kampus_score',                // Kampüs Patileri iyilik puanı (ortak anahtar)
  theme: 'kampus-theme',
  save: 'kampus3d_save_v1'
};

// Oynanabilir patiler (Kampüs Patileri kayıtlarından)
export const PLAYER_CATS = [
  {
    id: 'cheddar', name: 'Cheddar', loc: 'KB Otopark Besleme Noktası', breed: 'Sarman Tekir',
    photo: 'assets/cats/cheddar.jpg',
    look: { base: '#e8a04e', stripe: '#b8692a', belly: '#f6d7a8', white: 0, eye: '#a3b83a', size: 1 },
    stats: { speed: 1.0, jump: 1.0, bag: 12, magnet: 1.0 },
    perk: 'Dengeli kampüs kaşifi — her işin ustası.'
  },
  {
    id: 'ponpon', name: 'Beyaz Ponpon', loc: 'C Kapı - Çitler', breed: 'Beyaz (Van Lekeli)',
    photo: 'assets/cats/beyaz-ponpon.jpg',
    look: { base: '#4a4a52', stripe: null, belly: '#ffffff', white: 0.88, cap: true, eye: '#7a8c56', size: 0.96 },
    stats: { speed: 0.96, jump: 1.18, bag: 12, magnet: 1.0 },
    perk: 'Tüy gibi hafif: en yükseğe o zıplar.'
  },
  {
    id: 'domino', name: 'Domino', loc: 'Kütüphane - Piramit', breed: 'Siyah-Beyaz',
    photo: 'assets/cats/domino.jpg',
    look: { base: '#1c1c22', stripe: null, belly: '#ffffff', white: 0.62, cap: true, eye: '#9bb56b', size: 1.02 },
    stats: { speed: 1.14, jump: 1.0, bag: 12, magnet: 1.0 },
    perk: 'Kütüphane koridorlarının şimşeği: en hızlı koşan.'
  },
  {
    id: 'mirmircan', name: 'Mırmırcan', loc: 'Kütüphane - Piramit', breed: 'Kahve Tekir',
    photo: 'assets/cats/mirmircan.jpg',
    look: { base: '#8a7356', stripe: '#3b2f22', belly: '#d9c6a6', white: 0.12, eye: '#b9b86a', size: 1 },
    stats: { speed: 0.98, jump: 1.0, bag: 18, magnet: 1.1 },
    perk: 'Geniş heybe: tek seferde 18 mama taşır.'
  },
  {
    id: 'limon', name: 'Limon', loc: 'Kütüphane - Kare Blok', breed: 'Sarman-Beyaz',
    photo: 'assets/cats/limon.jpg',
    look: { base: '#c9905a', stripe: '#a0683a', belly: '#ffffff', white: 0.55, eye: '#6b6a3a', size: 1 },
    stats: { speed: 1.0, jump: 1.04, bag: 12, magnet: 1.9 },
    perk: 'Mama mıknatısı: taneleri uzaktan kendine çeker.'
  }
];

// Kampüsteki aç kediler (gerçek isimler, konumlar ve notlar)
export const NPC_CATS = [
  { id: 'bakla', name: 'Bakla', loc: 'Stepler - Kare Blok', gender: 'Dişi', photo: 'assets/cats/bakla.jpg',
    note: 'Krem rengi tüyleriyle Kare Blok\'un tatlı sarı patisi.', pos: [-50, 28],
    look: { base: '#e6b47c', stripe: '#cf9558', belly: '#f7e2c4', white: 0.05, eye: '#d4a02a', size: 0.94 } },
  { id: 'korsan', name: 'Korsan', loc: 'Kare Blok', gender: 'Erkek', photo: 'assets/cats/korsan.jpg',
    note: 'Tek gözlü. Ayrıca Euler diye de biliniyor.', pos: [-53, 6],
    look: { base: '#d9934a', stripe: '#a8622a', belly: '#f3cf9e', white: 0, eye: '#c8c43a', size: 1.12, chub: 1.12, oneEye: true } },
  { id: 'berat', name: 'Berat', loc: 'C Kapı - Çitler', gender: 'Dişi', photo: 'assets/cats/berat.jpg',
    note: 'C kapı güvenlikte uyuklamayı seviyor. (Uykucu)', pos: [-76, 74], sleepy: true,
    look: { base: '#6e7480', stripe: null, belly: '#ffffff', white: 0.55, eye: '#a6c43a', size: 1 } },
  { id: 'kaplan', name: 'Kaplan', loc: 'New Hall Arkası', gender: 'Bilinmiyor', photo: 'assets/cats/kaplan.jpg',
    note: 'Tekir, kuyruğu yamuk.', pos: [32, 87],
    look: { base: '#6f6656', stripe: '#2a2620', belly: '#a9a08c', white: 0.04, eye: '#b6c9a0', size: 1, bentTail: true, tailTip: '#1d1b18' } },
  { id: 'hamsi', name: 'Hamsi', loc: 'Kütüphane - Piramit', gender: 'Dişi', photo: 'assets/cats/hamsi.jpg',
    note: 'Piramit\'in gizemli tekir-tosbağa patisi.', pos: [-29, -21],
    look: { base: '#7a7468', stripe: '#3a3530', belly: '#c9c2b2', white: 0.1, patches: ['#b8743a', '#2b2622'], eye: '#a8a050', size: 0.95 } },
  { id: 'jeni', name: 'Jeni', loc: 'Yemekhane', gender: 'Dişi', photo: 'assets/cats/jeni.jpg',
    note: 'Göz yapısıyla meşhur, yemekhane önünün güzeli.', pos: [-30, 54],
    look: { base: '#9a7b54', stripe: '#3a2c1c', belly: '#e3cfa8', white: 0.08, eye: '#a5a85a', size: 0.98, bigEyes: true } },
  { id: 'kralice', name: 'Kraliçe', loc: 'Stepler - Çitler', gender: 'Dişi', photo: 'assets/cats/kralice.jpg',
    note: 'Steplerin tahtında oturur. Adı üstünde!', pos: [38.6, 15],
    look: { base: '#7d7a72', stripe: '#3a3834', belly: '#ffffff', white: 0.6, eye: '#b6b85a', size: 1, crown: true } },
  { id: 'mercimek', name: 'Mercimek', loc: 'Kuzey Park', gender: 'Dişi', photo: 'assets/cats/mercimek.jpg',
    note: 'FIP atlatan turuncu kahraman.', pos: [19, -17],
    look: { base: '#cf8a4c', stripe: '#a8622e', belly: '#e8b88a', white: 0, eye: '#9a8a3a', size: 1.05, chub: 1.18 } },
  { id: 'gumus', name: 'Gümüş', loc: 'Çitler', gender: 'Dişi', photo: 'assets/cats/gumus.jpg',
    note: 'Çok minik bir boyuta sahip.', pos: [-4, -71],
    look: { base: '#857a68', stripe: '#2e2924', belly: '#d8cdb8', white: 0, eye: '#8aa04a', size: 0.74 } },
  { id: 'kostebek', name: 'Köstebek', loc: 'Stepler - Çitler', gender: 'Dişi', photo: 'assets/cats/kostebek.jpg',
    note: 'Bacakları kısa, tombul ve tek gözü daha kısık. FIP survivor!', pos: [28, 30],
    look: { base: '#7c7262', stripe: '#2f2a24', belly: '#ffffff', white: 0.45, eye: '#8aa050', size: 0.98, chub: 1.2, shortLegs: true, squint: true } },
  { id: 'osman', name: 'Osman', loc: 'Piramit / Otopark', gender: 'Erkek', photo: 'assets/cats/osman.jpg',
    note: 'Çok uzak yerlerde kaybolup kampüse dönmüşlüğü var. Gezgin!', pos: null, onCar: 1,
    look: { base: '#a0784a', stripe: '#5a4028', belly: '#ffffff', white: 0.72, patches: ['#2a2622'], eye: '#c9a86a', size: 1.06, tailTip: '#1f1d1b' } },
  { id: 'humus', name: 'Humus', loc: 'Kuzey Giriş / Manzara', gender: 'Dişi', photo: 'assets/cats/humus.jpg',
    note: 'Yuvarlak kafalı tabby-tuxedo.', pos: [82, 18],
    look: { base: '#8c7558', stripe: '#3a2e22', belly: '#ffffff', white: 0.5, eye: '#3a3020', size: 0.92, roundHead: true, bigEyes: true } }
];

export const DOG = {
  id: 'haydut', name: 'Haydut', loc: 'Kuzey Kampüs', photo: 'assets/cats/haydut.jpg',
  note: 'Mamalara bayılan koca yürekli kampüs köpeği. Günlük Cosequin alıyor.'
};

// Kayıp yavrular (oyuna özel)
export const KITTENS = [
  { id: 'fasulye', name: 'Fasulye', pos: [-80, 70], look: { base: '#2a2a30', stripe: null, belly: '#ffffff', white: 0.4, eye: '#7fb3d5', size: 0.5 } },
  { id: 'minnos', name: 'Minnoş', pos: [52.5, 22], look: { base: '#e3a35c', stripe: '#b8702e', belly: '#fbe3c0', white: 0.2, eye: '#7fb3d5', size: 0.5 } },
  { id: 'pitircik', name: 'Pıtırcık', pos: [-33, -51], look: { base: '#9a9aa2', stripe: '#55555e', belly: '#ffffff', white: 0.3, eye: '#7fb3d5', size: 0.5 } }
];

// Kampüs bölgeleri (minimap ve bölge şeridi)
export const ZONES = [
  { id: 'meydan', name: 'Kuzey Meydan • BUHAY Yuvası', x: 0, z: 0, r: 13 },
  { id: 'kutuphane', name: 'Kütüphane', x: -54, z: -50, r: 22 },
  { id: 'piramit', name: 'Piramit', x: -38, z: -28, r: 11 },
  { id: 'kareblok', name: 'Kare Blok', x: -64, z: 14, r: 20 },
  { id: 'yemekhane', name: 'Yemekhane', x: -40, z: 60, r: 18 },
  { id: 'newhall', name: 'New Hall', x: 18, z: 76, r: 20 },
  { id: 'stepler', name: 'Stepler', x: 42, z: 22, r: 16 },
  { id: 'otopark', name: 'KB Otopark', x: 46, z: -47, r: 20 },
  { id: 'manzara', name: 'Manzara • Boğaz', x: 84, z: 0, r: 14 },
  { id: 'citler', name: 'Çitler', x: -8, z: -73, r: 18 },
  { id: 'ckapi', name: 'C Kapı', x: -78, z: 76, r: 13 },
  { id: 'kuzeypark', name: 'Kuzey Park', x: 17, z: -22, r: 11 },
  { id: 'guney_meydan', name: 'Güney Meydan • Üstün Ergüder', x: 67, z: 61, r: 12 },
  { id: 'saatli', name: 'Saatli Bina • Albert Long Hall', x: 67, z: 45, r: 11 },
  { id: 'hamlin', name: '1. Erkek Yurdu • Hamlin Hall', x: 54, z: 47, r: 10 },
  { id: 'rektorluk', name: 'Rektörlük Binası • Van Millingen', x: 54, z: 74, r: 11 },
  { id: 'basketbol', name: 'Açık Basketbol Sahası • 1896', x: 80, z: 77, r: 11 },
  { id: 'guney_manzara', name: 'Güney Manzara Balkonu • Boğaz', x: 87, z: 64, r: 10 },
  { id: 'etiler_kapi', name: 'Etiler Kapı • Boğaziçi 1863', x: 67, z: 89, r: 10 }
];

export const SANAL_TUR_SCENES = [
  { id: 'guney_meydan', cat: 'Genel Alanlar', name: 'Güney Meydan (Üstün Ergüder Meydanı)', x: 67.0, z: 62.5, camYaw: -0.06, catYaw: Math.PI - 0.06, camPitch: 0.11 },
  { id: 'saatli_bina', cat: 'Hizmet Binaları', name: 'BÜ Kültür Merkezi (Saatli Bina)', x: 69.5, z: 53.5, camYaw: 0.18, catYaw: Math.PI + 0.18, camPitch: 0.10 },
  { id: 'hamlin_hall', cat: 'Hizmet Binaları', name: '1. Erkek Yurdu (Hamlin Hall)', x: 61.5, z: 54.5, camYaw: 1.05, catYaw: -2.09, camPitch: 0.12 },
  { id: 'rektorluk', cat: 'Hizmet Binaları', name: 'Rektörlük Binası (Van Millingen)', x: 54.0, z: 64.5, camYaw: Math.PI + 0.05, catYaw: 0.05, camPitch: 0.12 },
  { id: 'guney_manzara', cat: 'Genel Alanlar', name: 'Güney Manzara Balkonu', x: 86.8, z: 61.0, camYaw: -1.35, catYaw: 1.79, camPitch: 0.20 },
  { id: 'basketbol', cat: 'Genel Alanlar', name: 'Açık Basketbol Sahası (1896)', x: 75.5, z: 67.8, camYaw: 2.68, catYaw: -0.46, camPitch: 0.24 },
  { id: 'etiler_kapi', cat: 'Genel Alanlar', name: 'Etiler Kapı (Boğaziçi 1863)', x: 67.0, z: 82.8, camYaw: Math.PI, catYaw: 0, camPitch: 0.16 },
  { id: 'kuzey_meydan', cat: 'Kuzey Kampüs', name: 'Kuzey Meydan • BUHAY & Piramit', x: 0.0, z: 4.5, camYaw: 0.42, catYaw: Math.PI + 0.42, camPitch: 0.22 }
];

export const YUVA = { x: 0, z: 0, radius: 5.5 };

export const TIPS = [
  'Arka arkaya mama topla: kombo çarpanı x5\'e kadar çıkar!',
  'Haydut peşindeyken yüksek bir yere zıpla — oraya çıkamaz.',
  'Q ile miyavla: kayıp yavrular sana cevap verir.',
  'Kedi nanesi ZOOMIES verir: üçlü zıplama ve süper hız!',
  'Gece olunca kampüs lambaları ve Boğaz köprüsü ışıl ışıl!',
  'Doyurduğun her kedi, gerçek fotoğrafıyla Pati Albümü\'ne eklenir.',
  'Tok kedileri E ile okşayabilirsin, mırlayarak teşekkür ederler.',
  'V tuşuna basıp Boğaziçi 3B Sanal Tur ile Güney Kampüs sahnelerini gez!'
];
