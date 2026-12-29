// Görev & Dinamik Başarım Sistemi (Ana 3 Kampüs Görevi + 5 Bonus Kedi Başarımı)
import { NPC_CATS } from '../config.js';

export class QuestSystem {
  constructor(bus) {
    this.bus = bus;
    this.reset();
    if (bus) {
      bus.on('player:zone', (zoneId) => this.onZone(zoneId));
      bus.on('player:elevated', (bucket) => this.onElevated(bucket));
      bus.on('player:stealthNearDog', () => this.onStealthNearDog());
      bus.on('combo:change', (combo) => this.onCombo(combo));
      bus.on('prop:knock', () => this.onPropKnock());
      bus.on('player:acrobat', () => this.onAcrobat());
      bus.on('pigeon:scatter', () => this.onPigeonScatter());
      bus.on('player:windBoost', () => this._award('windPaw', 'Rüzgar Patisi (rüzgar hızlandırıcı / kaçış)', 200));
      bus.on('player:perfectDodge', () => this._award('windPaw', 'Rüzgar Patisi (mükemmel kaçış!)', 200));
      bus.on('player:fountainDrink', () => this._award('fountain', 'Çeşme Keyfi (Boğaziçi çeşmesinden su iç)', 150));
      bus.on('player:simitCart', () => this._award('simit', 'Boğaziçi Simitçisi (sıcak simit kap)', 180));
      bus.on('event:complete', () => this._award('campusStar', 'Kampüs Yıldızı (mini-olay tamamlandı)', 250));
      bus.on('dog:distract', () => this._award('distractDog', 'Dikkat Dağıtma (Haydut\'u eşyayla şaşırt)', 220));
      bus.on('player:deliver', () => this._award('carryDeliver', 'Sadık Taşıyıcı (ağızda eşya teslim et)', 240));
      bus.on('player:contextualJump', () => this._award('climbParkour', 'Hedefli Akrobat (akıllı parkur sıçraması)', 200));
    }
  }

  reset() {
    this.zones = new Set();
    this.roofs = new Set();
    this.knocks = 0;
    this.acrobatCount = 0;
    this.pigeonCount = 0;
    this.bonusDone = {
      roofs: false,
      stealth: false,
      combo5: false,
      explorer: false,
      mischief: false,
      acrobat: false,
      pigeon: false,
      windPaw: false,
      fountain: false,
      simit: false,
      campusStar: false,
      distractDog: false,
      carryDeliver: false,
      climbParkour: false
    };
  }

  _award(id, label, points = 200) {
    if (this.bonusDone[id]) return;
    this.bonusDone[id] = true;
    if (this.bus) this.bus.emit('quest:bonus', { id, label, points });
  }

  onZone(zoneId) {
    if (!zoneId || this.zones.has(zoneId)) return;
    this.zones.add(zoneId);
    if (this.zones.size >= 5) {
      this._award('explorer', 'Kampüs Kaşifi (5 bölge gezildi)', 200);
    }
  }

  onElevated(bucket) {
    if (!bucket || this.roofs.has(bucket)) return;
    this.roofs.add(bucket);
    if (this.roofs.size >= 3) {
      this._award('roofs', 'Çatı Akrobatı (3 yüksek nokta)', 200);
    }
  }

  onStealthNearDog() {
    this._award('stealth', 'Gölge Pati (Haydut\'un yanından sinsi geçiş)', 200);
  }

  onCombo(combo) {
    if (combo >= 5) {
      this._award('combo5', 'Mama Şampiyonu (x5 kombo)', 200);
    }
  }

  onPropKnock() {
    this.knocks++;
    if (this.knocks >= 3) {
      this._award('mischief', 'Yaramaz Pati (3 bardak/top devrildi)', 200);
    }
  }

  onAcrobat() {
    this.acrobatCount++;
    if (this.acrobatCount >= 3) {
      this._award('acrobat', 'Parkur Ustası (3 duvar/süper sıçrama)', 200);
    }
  }

  onPigeonScatter() {
    this.pigeonCount++;
    if (this.pigeonCount >= 2) {
      this._award('pigeon', 'Kuş Gözlemcisi (2 sürü ürkütüldü)', 150);
    }
  }

  getList(entities) {
    const fed = entities.npcs.filter((n) => n.state !== 'hungry').length;
    const rescued = entities.kittens.filter((k) => k.state === 'rescued').length;
    const following = entities.kittens.filter((k) => k.state === 'following').length;
    const fishGot = entities.fishes.filter((f) => !f.active).length;

    const list = [
      { done: fed >= 5, text: `Aç kedileri doyur (${fed}/${NPC_CATS.length})` },
      { done: rescued >= 3, text: following > 0 ? `Yavruyu BUHAY Yuvası'na götür! (${rescued}/3)` : `Kayıp yavruları kurtar (${rescued}/3)` },
      { done: fishGot >= entities.fishes.length, text: `Altın balıkları bul (${fishGot}/${entities.fishes.length})` }
    ];

    // Bir adet aktif bonus hedefi göster (tamamlandıkça yenisi çıkar)
    if (!this.bonusDone.acrobat) {
      list.push({ bonus: true, done: false, text: `Parkur Ustası: duvar/süper sıçra (${Math.min(3, this.acrobatCount)}/3)` });
    } else if (!this.bonusDone.windPaw) {
      list.push({ bonus: true, done: false, text: 'Rüzgar Patisi: hızlandırıcı veya kaçış yap' });
    } else if (!this.bonusDone.fountain) {
      list.push({ bonus: true, done: false, text: 'Çeşme Keyfi: Boğaziçi çeşmesinden su iç' });
    } else if (!this.bonusDone.simit) {
      list.push({ bonus: true, done: false, text: 'Boğaziçi Simitçisi: sıcak simit kap' });
    } else if (!this.bonusDone.campusStar) {
      list.push({ bonus: true, done: false, text: 'Kampüs Yıldızı: mini-olay tamamla' });
    } else if (!this.bonusDone.distractDog) {
      list.push({ bonus: true, done: false, text: 'Dikkat Dağıtma: Haydut\'u sesle şaşırt' });
    } else if (!this.bonusDone.carryDeliver) {
      list.push({ bonus: true, done: false, text: 'Sadık Taşıyıcı: ağızda eşya teslim et' });
    } else if (!this.bonusDone.climbParkour) {
      list.push({ bonus: true, done: false, text: 'Hedefli Akrobat: akıllı parkur sıçraması yap' });
    } else if (!this.bonusDone.pigeon) {
      list.push({ bonus: true, done: false, text: `Kuş Gözlemcisi: güvercin ürküt (${Math.min(2, this.pigeonCount)}/2)` });
    } else if (!this.bonusDone.mischief) {
      list.push({ bonus: true, done: false, text: `Yaramaz Pati: eşya devir (${Math.min(3, this.knocks)}/3)` });
    } else if (!this.bonusDone.stealth) {
      list.push({ bonus: true, done: false, text: 'Gölge Pati: Ctrl ile Haydut\'u sinsi geç' });
    } else if (!this.bonusDone.roofs) {
      list.push({ bonus: true, done: false, text: `Çatı Akrobatı: yükseğe çık (${Math.min(3, this.roofs.size)}/3)` });
    } else if (!this.bonusDone.explorer) {
      list.push({ bonus: true, done: false, text: `Kampüs Kaşifi: bölge gez (${Math.min(5, this.zones.size)}/5)` });
    }
    return list;
  }
}
