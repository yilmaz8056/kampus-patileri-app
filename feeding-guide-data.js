// Kuzey ve Güney Kampüs Kedi Besleme Rehberi verileri
window.FEEDING_GUIDES = {
  kuzey: {
    id: 'kuzey',
    title: 'Kuzey Kedi Besleme Rotası',
    year: '2024',
    docUrl: 'https://docs.google.com/document/d/18wBhvko-yRmAyaIJnqkBqXmcf3hxM6rHE4YmlpPg48U/edit',
    quickFacts: [
      { icon: 'fa-solid fa-box-open', label: 'Mama Alım Noktası', value: 'Kuzey Çit (KB Binası yanı yeşillik alan)' },
      { icon: 'fa-solid fa-blender', label: 'Karışım Oranı', value: '1.5 kg kuru mama + 8 paket (veya 2 konserve) yaş mama' },
      { icon: 'fa-solid fa-mug-hot', label: '1 Porsiyon', value: '1 avuç / karton bardağın 3/4\'ü / kırmızı fincan' },
      { icon: 'fa-solid fa-bucket', label: 'Taşıma', value: 'Çitlerde bulunan beyaz kova ile besleme yapılabilir' }
    ],
    rules: [
      'Besleme için gereken kuru ve yaş mama Kuzey Çit\'ten (KB Binasının yanındaki yeşillik alanda bulunan çit) alınır.',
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
        warning: 'Yeşil kapakların üstüne mama konmamalı.'
      },
      {
        order: 2,
        name: 'KB - NH Arkası Yol',
        portion: 'Kedi kadar porsiyon',
        warning: 'Mamaları yolun ortasına değil, kenarlara veya oluklara koyun. Toprak üstüne mama bırakmayın.'
      },
      {
        order: 3,
        name: 'NH Yokuş Köşesi',
        portion: 'Kedi kadar + 3 porsiyon'
      },
      {
        order: 4,
        name: 'Yemekhane Yanı',
        portion: 'Kedi kadar porsiyon'
      },
      {
        order: 5,
        name: 'NH Önü (Kuzey Kafeterya Çevresi)',
        portion: 'Kedi kadar porsiyon'
      },
      {
        order: 6,
        name: 'B Kapı',
        portion: 'Kedi kadar porsiyon',
        note: 'İnşaat yüzünden kapalı ancak kedileri çağırdığınızda geliyorlar.'
      },
      {
        order: 7,
        name: 'Kuzey Park',
        portion: 'Kedi kadar + 2 porsiyon'
      },
      {
        order: 8,
        name: 'Eski Çitler (EF Etrafı, SİNEBU Çevresi)',
        portion: 'Kedi kadar porsiyon'
      },
      {
        order: 9,
        name: 'Piramit Çevresi',
        portion: 'Kedi kadar porsiyon'
      },
      {
        order: 10,
        name: 'Kütüphane Çevresi',
        portion: 'Kedi kadar porsiyon'
      },
      {
        order: 11,
        name: 'Kuzey Basamaklar (Kütüphane Karşısı)',
        portion: 'Kedi kadar porsiyon'
      }
    ]
  },

  guney: {
    id: 'guney',
    title: 'Güney Kedi Besleme Rotası',
    year: '2023',
    docUrl: 'https://docs.google.com/document/d/1zTvYeoxGqkrkuhNOCf1sqGzJEhJibA3HKDjhULbm4Pw/edit',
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
      { order: 1, name: 'Güney Girişi', portion: '3 Porsiyon' },
      { order: 2, name: 'Petekler', portion: '4 Porsiyon' },
      { order: 3, name: 'Mühendislik', portion: '3 Porsiyon', tag: 'Hafta sonu' },
      { order: 4, name: 'Garanti Bankası', portion: '2 Porsiyon', tag: 'Hafta sonu' },
      { order: 5, name: 'Güney Çit', portion: 'Mama kabına biraz mama', tag: 'Kedi varsa' },
      { order: 6, name: 'TB Önü', portion: '3 Porsiyon' },
      {
        order: 7,
        name: 'John Freely',
        portion: '4 Porsiyon',
        tag: 'Hafta sonu',
        note: 'Yazın ve yaz okulu olmayan dönemlerde de kediler açsa mama bırakabilirsiniz.'
      },
      {
        order: 8,
        name: 'Güney Meydan',
        portion: '4 Porsiyon',
        note: 'İşletme binası merdivenlerinin yanındaki mama evi.'
      },
      { order: 9, name: 'ATM\'ler', portion: '2 Porsiyon' },
      {
        order: 10,
        name: 'Erkek Yurdu Mama Evi',
        portion: '4 Porsiyon',
        note: 'Erkek yurdunun arkasındaki bankların yanında bulunan mama evi.'
      },
      { order: 11, name: 'Orta Kantin Arkası / MEDİKO', portion: '2 Porsiyon' },
      { order: 12, name: 'Kennedy Lodge', portion: '3 Porsiyon' },
      { order: 13, name: 'BÜMED', portion: '5 Porsiyon' },
      { order: 14, name: 'Aşıklar Bankı', portion: '2 Porsiyon' },
      { order: 15, name: 'Sosyoloji - Psikoloji Binası (ve Bahçesi)', portion: '3 Porsiyon' },
      { order: 16, name: 'Natuk Birkan', portion: '2 Porsiyon', tag: 'Kedi varsa' },
      { order: 17, name: 'Yemekhane', portion: '3 Porsiyon' },
      { order: 18, name: 'Hülya Atölyesi', portion: '1 Porsiyon', tag: 'Kedi varsa' },
      { order: 19, name: 'Bebek Yolu', portion: '3 Porsiyon' },
      {
        order: 20,
        name: 'Mithat Alam',
        portion: '3 Porsiyon',
        tag: 'Kedi varsa',
        note: 'Burayı Petekler\'den hemen sonra da besleyebilirsiniz.'
      }
    ]
  }
};
