// Kampüs Besleme Rehberleri (Kuzey, Güney, Anadolu Hisarı, Köpek & İlaç)
window.CLUB_WHATSAPP_URL = 'https://chat.whatsapp.com/L1004OAfj6R42lyJl1sSzZ';
window.DOG_GUIDE_URL = 'https://docs.google.com/document/d/1-tlypJAa7JxlLRxes-ZK4iRYQuwn98E-M06FBEUfB1Q/edit';

window.FEEDING_GUIDES = {
  kuzey: {
    id: 'kuzey',
    shortLabel: 'Kuzey',
    title: 'Kuzey Kedi Besleme Rotası',
    year: '2024',
    docUrl: 'https://docs.google.com/document/d/18wBhvko-yRmAyaIJnqkBqXmcf3hxM6rHE4YmlpPg48U/edit',
    mapCenter: [41.0865, 29.0445],
    mapZoom: 17,
    featuredImage: {
      src: './images/guide/kuzey_01.jpg',
      caption: '1 porsiyonluk kırmızı fincan ölçüsü'
    },
    quickFacts: [
      { icon: 'fa-solid fa-box-open', label: 'Mama Alım Noktası', value: 'Kuzey Çit (KB Binası yanı yeşillik alan)' },
      { icon: 'fa-solid fa-blender', label: 'Karışım Oranı', value: '1.5 kg kuru mama + 8 paket (veya 2 konserve) yaş mama' },
      { icon: 'fa-solid fa-mug-hot', label: '1 Porsiyon', value: '1 avuç / karton bardağın 3/4\'ü / kırmızı fincan' },
      { icon: 'fa-solid fa-bucket', label: 'Taşıma', value: 'Çitlerde bulunan beyaz kova ile besleme yapılabilir' }
    ],
    rules: [
      'Besleme için gereken kuru ve yaş mama Kuzey Çit\'ten (KB Binasının yanındaki yeşillik alan) alınır.',
      'Kuru mama (1.5 kg) ile yaş mamaları (8 paket ya da 2 konserve) besleme öncesi karıştırarak dağıtın.',
      'Besleme esnasında mama koyulacak yerler dışında da kedi gördüğünüzde çağırıp porsiyonluk mama verebilirsiniz.',
      'Dağıtım yaparken kedileri çağırmayı unutmayın; ancak etrafta köpek varsa çağırmayın, onlar da gelip mamaları yiyor.',
      'Yağışlı havalarda açık alanlarda kedi yoksa mama bırakmayın.',
      'Kuru mama yemekte zorlanan (ağzından mamayı atan, mama yerken miyavlayan) kedilere yaş mamalı kısımlardan daha çok verin, kediyi fotoğraflayıp bildirin.',
      'İsrafı azaltmak için çitteki 1 porsiyonluk kırmızı fincan ile dağıtım yapabilirsiniz.'
    ],
    stops: [
      {
        order: 1,
        name: 'Çitler',
        portion: 'Kedi kadar porsiyon',
        warning: 'Yeşil kapakların üstüne mama konmamalı.',
        images: ['./images/guide/kuzey_02.jpg', './images/guide/kuzey_03.jpg'],
        catKeywords: ['çitler', 'stepler'],
        lat: 41.0872, lng: 29.0440
      },
      {
        order: 2,
        name: 'KB - NH Arkası Yol',
        portion: 'Kedi kadar porsiyon',
        warning: 'Mamaları yolun ortasına değil, kenarlara veya oluklara koyun. Toprak üstüne mama bırakmayın.',
        images: ['./images/guide/kuzey_04.jpg', './images/guide/kuzey_05.jpg'],
        catKeywords: ['kb otopark', 'nh arkası', 'new hall arkası', 'kare blok'],
        lat: 41.0876, lng: 29.0444
      },
      {
        order: 3,
        name: 'NH Yokuş Köşesi',
        portion: 'Kedi kadar + 3 porsiyon',
        images: ['./images/guide/kuzey_06.jpg', './images/guide/kuzey_07.jpg', './images/guide/kuzey_08.jpg', './images/guide/kuzey_09.jpg'],
        catKeywords: ['yokuş', 'new hall'],
        lat: 41.0871, lng: 29.0453
      },
      {
        order: 4,
        name: 'Yemekhane Yanı',
        portion: 'Kedi kadar porsiyon',
        images: ['./images/guide/kuzey_10.jpg'],
        catKeywords: ['yemekhane'],
        lat: 41.0867, lng: 29.0450
      },
      {
        order: 5,
        name: 'NH Önü (Kuzey Kafeterya Çevresi)',
        portion: 'Kedi kadar porsiyon',
        catKeywords: ['new hall'],
        lat: 41.0869, lng: 29.0448
      },
      {
        order: 6,
        name: 'B Kapı',
        portion: 'Kedi kadar porsiyon',
        note: 'İnşaat yüzünden kapalı ancak kedileri çağırdığınızda geliyorlar.',
        images: ['./images/guide/kuzey_11.jpg'],
        catKeywords: ['c kapı', 'kuzey giriş'],
        lat: 41.0861, lng: 29.0457
      },
      {
        order: 7,
        name: 'Kuzey Park',
        portion: 'Kedi kadar + 2 porsiyon',
        images: ['./images/guide/kuzey_12.jpg', './images/guide/kuzey_13.jpg', './images/guide/kuzey_14.jpg'],
        catKeywords: ['kuzey park', 'kuzey meydan'],
        lat: 41.0859, lng: 29.0448
      },
      {
        order: 8,
        name: 'Eski Çitler (EF Etrafı, SİNEBU Çevresi)',
        portion: 'Kedi kadar porsiyon',
        images: ['./images/guide/kuzey_15.jpg', './images/guide/kuzey_16.jpg'],
        catKeywords: ['ef', 'ef civarı'],
        lat: 41.0861, lng: 29.0441
      },
      {
        order: 9,
        name: 'Piramit Çevresi',
        portion: 'Kedi kadar porsiyon',
        catKeywords: ['piramit'],
        lat: 41.0856, lng: 29.0444
      },
      {
        order: 10,
        name: 'Kütüphane Çevresi',
        portion: 'Kedi kadar porsiyon',
        images: ['./images/guide/kuzey_17.jpg'],
        catKeywords: ['kütüphane'],
        lat: 41.0858, lng: 29.0437
      },
      {
        order: 11,
        name: 'Kuzey Basamaklar (Kütüphane Karşısı)',
        portion: 'Kedi kadar porsiyon',
        images: ['./images/guide/kuzey_18.jpg', './images/guide/kuzey_19.jpg'],
        catKeywords: ['stepler', 'kütüphane'],
        lat: 41.0863, lng: 29.0439
      }
    ]
  },

  guney: {
    id: 'guney',
    shortLabel: 'Güney',
    title: 'Güney Kedi Besleme Rotası',
    year: '2023',
    docUrl: 'https://docs.google.com/document/d/1zTvYeoxGqkrkuhNOCf1sqGzJEhJibA3HKDjhULbm4Pw/edit',
    mapCenter: [41.0837, 29.0510],
    mapZoom: 16,
    quickFacts: [
      { icon: 'fa-solid fa-box-open', label: 'Mama Alım Noktası', value: 'Kuzey Çit (KB Binası yanı yeşillik alan)' },
      { icon: 'fa-solid fa-blender', label: 'Karışım Oranı', value: '1.5 kg kuru mama + 8 paket (veya 2 konserve) yaş mama' },
      { icon: 'fa-solid fa-mug-hot', label: '1 Porsiyon', value: '1 avuç / standart karton bardağın 3/4\'ü' },
      { icon: 'fa-solid fa-cloud-rain', label: 'Kötü Hava Notu', value: 'Güney Lounge ve Çarşı\'ya sığınan kedileri yağış yoksa dışarı çağırın' }
    ],
    rules: [
      'Besleme için gereken kuru ve yaş mama Kuzey Çit\'ten (KB Binasının yanındaki yeşillik alan) alınır.',
      'Kuru mama (1.5 kg) ile yaş mamaları (8 paket ya da 2 konserve) besleme öncesi karıştırarak dağıtın.',
      'Kediler yer değiştirebildiği veya uyuyor olabileceği için pisi pisi diyerek çağırmak ve karşılaştığınız kedilere porsiyonluk mama vermek temel noktadır.',
      'Etrafta köpek varsa kedileri çağırmayın; köpekler de gelip mamaları yiyebilir.',
      'Havalar kötü olduğunda kediler Güney Lounge veya Çarşı\'ya sığınıyor. Yağış yoksa buralara girip kedileri beslenmeleri için dışarı çağırın.',
      'Yağışlı havalarda açık alanlarda kedi yoksa mama bırakmayın.',
      'Kuru mama yemekte zorlanan (ağzından mamayı atan, mama yerken miyavlayan) kedilere yaş mamalı kısımlardan daha çok verin, kediyi fotoğraflayıp bildirin.',
      'Duraklarda belirtilen porsiyonlar rehberin hazırlandığı dönemi temsil eder; alanda daha fazla veya daha az kedi varsa ona göre mama bırakın.'
    ],
    stops: [
      { order: 1, name: 'Güney Girişi', portion: '3 Porsiyon', images: ['./images/guide/guney_01.jpg'], lat: 41.0846, lng: 29.0493 },
      { order: 2, name: 'Petekler', portion: '4 Porsiyon', images: ['./images/guide/guney_02.jpg'], lat: 41.0842, lng: 29.0498 },
      { order: 3, name: 'Mühendislik', portion: '3 Porsiyon', tag: 'Hafta sonu', images: ['./images/guide/guney_03.jpg'], lat: 41.0844, lng: 29.0504 },
      { order: 4, name: 'Garanti Bankası', portion: '2 Porsiyon', tag: 'Hafta sonu', images: ['./images/guide/guney_04.jpg'], lat: 41.0840, lng: 29.0502 },
      { order: 5, name: 'Güney Çit', portion: 'Mama kabına biraz mama', tag: 'Kedi varsa', images: ['./images/guide/guney_05.jpg'], lat: 41.0837, lng: 29.0500 },
      { order: 6, name: 'TB Önü', portion: '3 Porsiyon', images: ['./images/guide/guney_06.jpg'], lat: 41.0836, lng: 29.0505 },
      {
        order: 7,
        name: 'John Freely',
        portion: '4 Porsiyon',
        tag: 'Hafta sonu',
        note: 'Yazın ve yaz okulu olmayan dönemlerde de kediler açsa mama bırakabilirsiniz.',
        images: ['./images/guide/guney_07.jpg'],
        lat: 41.0834, lng: 29.0510
      },
      {
        order: 8,
        name: 'Güney Meydan',
        portion: '4 Porsiyon',
        note: 'İşletme binası merdivenlerinin yanındaki mama evi.',
        images: ['./images/guide/guney_08.jpg'],
        lat: 41.0833, lng: 29.0515
      },
      { order: 9, name: 'ATM\'ler', portion: '2 Porsiyon', images: ['./images/guide/guney_09.jpg'], lat: 41.0831, lng: 29.0512 },
      {
        order: 10,
        name: 'Erkek Yurdu Mama Evi',
        portion: '4 Porsiyon',
        note: 'Erkek yurdunun arkasındaki bankların yanında bulunan mama evi.',
        images: ['./images/guide/guney_10.jpg'],
        lat: 41.0828, lng: 29.0518
      },
      { order: 11, name: 'Orta Kantin Arkası / MEDİKO', portion: '2 Porsiyon', images: ['./images/guide/guney_11.jpg', './images/guide/guney_12.jpg'], lat: 41.0830, lng: 29.0507 },
      { order: 12, name: 'Kennedy Lodge', portion: '3 Porsiyon', images: ['./images/guide/guney_13.jpg', './images/guide/guney_14.jpg'], lat: 41.0827, lng: 29.0525 },
      { order: 13, name: 'BÜMED', portion: '5 Porsiyon', images: ['./images/guide/guney_15.jpg'], lat: 41.0848, lng: 29.0522 },
      { order: 14, name: 'Aşıklar Bankı', portion: '2 Porsiyon', images: ['./images/guide/guney_16.jpg'], lat: 41.0839, lng: 29.0524 },
      { order: 15, name: 'Sosyoloji - Psikoloji Binası (ve Bahçesi)', portion: '3 Porsiyon', images: ['./images/guide/guney_17.jpg'], lat: 41.0835, lng: 29.0520 },
      { order: 16, name: 'Natuk Birkan', portion: '2 Porsiyon', tag: 'Kedi varsa', images: ['./images/guide/guney_18.jpg'], lat: 41.0841, lng: 29.0516 },
      { order: 17, name: 'Yemekhane', portion: '3 Porsiyon', images: ['./images/guide/guney_19.jpg'], lat: 41.0838, lng: 29.0508 },
      { order: 18, name: 'Hülya Atölyesi', portion: '1 Porsiyon', tag: 'Kedi varsa', images: ['./images/guide/guney_20.jpg'], lat: 41.0836, lng: 29.0509 },
      { order: 19, name: 'Bebek Yolu', portion: '3 Porsiyon', images: ['./images/guide/guney_21.jpg'], lat: 41.0823, lng: 29.0502 },
      {
        order: 20,
        name: 'Mithat Alam',
        portion: '3 Porsiyon',
        tag: 'Kedi varsa',
        note: 'Burayı Petekler\'den hemen sonra da besleyebilirsiniz.',
        images: ['./images/guide/guney_22.jpg'],
        lat: 41.0840, lng: 29.0494
      }
    ]
  },

  hisar: {
    id: 'hisar',
    shortLabel: 'Anadolu Hisarı',
    title: 'Anadolu Hisarı Besleme Rotası',
    year: '2023-2024',
    docUrl: 'https://docs.google.com/document/d/1zwQbIu0OkdmZjgmZgsRIKsgh-yGKO602tItiN-Ujo7w/edit',
    mapCenter: [41.0832, 29.0672],
    mapZoom: 17,
    featuredImage: {
      src: './images/guide/hisar_map.jpg',
      caption: 'Anadolu Hisarı Kampüsü besleme noktaları haritası (büyütmek için dokunun)'
    },
    quickFacts: [
      { icon: 'fa-solid fa-cat', label: 'Sarı Nokta', value: 'Kediler için — YADYOK-1 binası yurt tarafı üstü kapalı alan' },
      { icon: 'fa-solid fa-dog', label: 'Kırmızı Nokta', value: 'Köpekler için — Üstü kapalı besleme noktası' }
    ],
    rules: [
      'Şimdilik iki ana besleme noktası planlanmıştır (zamanla artırılacaktır).',
      'Haritada sarı ile işaretlenen nokta kediler içindir; YADYOK-1 binasının yurt tarafında kalan üstü kapalı alandır.',
      'Haritada kırmızı ile işaretlenen nokta köpekler için kullanılan üstü kapalı besleme noktasıdır.'
    ],
    stops: [
      {
        order: 1,
        name: 'Sarı Nokta — Kediler (YADYOK-1)',
        portion: 'Kedi kadar porsiyon',
        note: 'YADYOK-1 binasının yurt tarafında kalan, üstü kapalı alan.',
        lat: 41.0834, lng: 29.0670
      },
      {
        order: 2,
        name: 'Kırmızı Nokta — Köpekler',
        portion: 'Köpek kadar porsiyon',
        note: 'Köpekler için kullanılan halihazırda üstü kapalı besleme noktası.',
        lat: 41.0829, lng: 29.0675
      }
    ]
  },

  kopek: {
    id: 'kopek',
    shortLabel: 'Köpek & İlaç',
    title: 'Kuzey Köpek Besleme & Haydut İlaç Rehberi',
    year: 'Güncel',
    docUrl: 'https://docs.google.com/document/d/1-tlypJAa7JxlLRxes-ZK4iRYQuwn98E-M06FBEUfB1Q/edit',
    mapCenter: [41.0867, 29.0447],
    mapZoom: 17,
    quickFacts: [
      { icon: 'fa-solid fa-dog', label: 'Düzenli Beslenenler', value: 'Haydut, Çiroz, Medet (+ kampüsteyse Zeytin)' },
      { icon: 'fa-solid fa-calendar-days', label: 'Besleme Sıklığı', value: 'Gün aşırı yapılır' },
      { icon: 'fa-solid fa-pills', label: 'Haydut\'un İlacı', value: '1 adet Cosequin (havanda ezilip sadece Haydut\'a)' },
      { icon: 'fa-solid fa-warehouse', label: 'Malzeme & Mama', value: 'Kuzey Çitler arkası depo + siyah manav sepeti' }
    ],
    rules: [
      'Mama, Kuzey Çitler\'in arkasındaki depoda bulunan çöp kutusundadır. Deponun anahtarı Çitler\'de duruyor.',
      'Köpek ölçüsü varsa köpek başına 1 ölçü, yoksa 2 avuç kuru mama + 1 adet yaş mama poşet içinde karıştırılır.',
      'Haydut, Çiroz ve Medet için 3 köpeklik; Zeytin de kampüs veya çevresindeyse toplam 4 köpeklik mama hazırlanır.',
      'Buzdolabı poşeti, eldiven, havan ve ıslak mendil Çitler\'deki siyah manav sepetinde bulunur.',
      'Besleme alanında veya kaplarda yenmemiş eski mamalar varsa toplayıp çöpe atın.',
      'Mama hazırlarken ve koyarken kedileri uzaklaştırın. Çiroz mama varken kedilere agresifleşebilir; kızıp el çırparak dikkatini dağıtabilirsiniz.',
      'Haydut\'a ilaç verilecek ama o gün besleme yapılmayacaksa: 1 adet Cosequin havanda ezilip depodaki küçük kedi yaş mamalarından biriyle karıştırılarak sadece Haydut\'a verilir.'
    ],
    stops: [
      {
        order: 1,
        name: 'Depodan Mama ve Malzeme Hazırlığı',
        portion: '3–4 köpeklik karışım',
        note: 'Köpek başına 1 ölçü (veya 2 avuç) kuru mama + 1 adet yaş mamayı poşette karıştırın. Malzemeler Çitler\'deki siyah manav sepetinde.',
        lat: 41.0872, lng: 29.0440
      },
      {
        order: 2,
        name: 'Haydut\'un Cosequin İlacını Hazırla',
        portion: '1 adet Cosequin',
        warning: 'İlaç SADECE Haydut\'a verilecek! Havanda ezip az yaş mamayla veya direkt Haydut\'un mamasıyla karıştırın.',
        dogNames: ['Haydut'],
        lat: 41.0869, lng: 29.0446
      },
      {
        order: 3,
        name: 'Köpekleri Besle (Haydut, Çiroz, Medet, Zeytin)',
        portion: 'Eşit porsiyonlar',
        warning: 'Kedileri uzak tutun! Çiroz mama varken kedilere karşı agresifleşebilir; el çırparak dikkatini dağıtın.',
        dogNames: ['Haydut', 'Çiroz', 'Medet', 'Zeytin'],
        lat: 41.0865, lng: 29.0450
      },
      {
        order: 4,
        name: 'Köpekler Bulunamazsa Yedek Bırakma Noktası',
        portion: 'Su kaplarının yanı',
        note: 'Kuzey kapıdaki güvenliklerin olduğu tarafa değil, kapının diğer tarafında su kaplarının olduğu yere bırakın. Eski mamaları çöpe atın.',
        lat: 41.0861, lng: 29.0456
      }
    ]
  }
};

window.EMERGENCY_VET_GUIDE = {
  title: 'Acil Durum & Veteriner Rehberi',
  hotlines: [
    {
      name: 'Beşiktaş Belediyesi Veteriner İşleri',
      desc: 'Kampüs çevresi (Bebek / Etiler / Hisarüstü) yaralı ve hasta sokak hayvanları için acil destek.',
      phone: '444 44 55',
      tel: 'tel:4444455',
      icon: 'fa-solid fa-phone-volume'
    },
    {
      name: 'İBB 153 (VetBüs / Acil Ambulans)',
      desc: 'İstanbul geneli 7/24 yaralı sokak hayvanı ihbar ve müdahale hattı.',
      phone: '153',
      tel: 'tel:153',
      icon: 'fa-solid fa-truck-medical'
    }
  ],
  mapsUrl: 'https://www.google.com/maps/search/24+saat+a%C3%A7%C4%B1k+veteriner/@41.085,29.046,15z',
  firstAid: [
    {
      title: 'Trafik Kazası / Yüksekten Düşme',
      icon: 'fa-solid fa-car-burst',
      steps: [
        'Hayvanı sert bir karton/battaniye üzerine kaydırarak hareket ettirin; omurga zedelenmesine karşı belini bükmeyin.',
        'Kanama varsa temiz gazlı bez veya bez parçasıyla nazikçe sabit baskı uygulayın.',
        'Sıcak tutun, su veya yemek vermeye zorlamayın ve hemen kliniğe / 153\'e ulaşın.'
      ]
    },
    {
      title: 'Kuru Mama Yiyememe / Ağız & Diş Sorunu',
      icon: 'fa-solid fa-tooth',
      steps: [
        'Ağzından mamayı düşüren, yerken miyavlayan veya salyası akan kedilere yaş mama verin.',
        'Kedinin fotoğrafını ve tam konumunu çekip Boğaziçi Hayvan WhatsApp grubunda paylaşın.'
      ]
    },
    {
      title: 'Göz İltihabı / Kapanmış Gözler',
      icon: 'fa-solid fa-eye',
      steps: [
        'İnsan göz damlası veya rastgele antibiyotik damlatmayın.',
        'Sadece ılık kaynamış-soğumuş su veya serum fizyolojik ile steril pamuk yardımıyla çapağı nazikçe silip gruba bildirin.'
      ]
    },
    {
      title: 'Zehirlenme Şüphesi (Köpüklü Salya / Nöbet)',
      icon: 'fa-solid fa-skull-crossbones',
      steps: [
        'Kesinlikle kusturmaya çalışmayın ve süt/yoğurt içirmeyin.',
        'Vakit kaybetmeden 7/24 açık en yakın veteriner kliniğine ulaştırın ve gruba acil konum paylaşın.'
      ]
    },
    {
      title: 'Islanmış / Hipotermi Riski (Yavru veya Hasta)',
      icon: 'fa-solid fa-temperature-arrow-down',
      steps: [
        'Kuru havluyla nazikçe kurulayın ve rüzgarsız/kapalı bir kutuya alın.',
        'Vücut ısısı çok düşük yavruya sıcak su torbasını havluya sararak yanına koyun; ısınmadan besleme yapmayın.'
      ]
    }
  ]
};
