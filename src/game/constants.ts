import type {
  BookCatalogItem,
  CharacterId,
  Difficulty,
  GameRoomId,
  GenreId,
  OutdoorNode,
  ReadingSeat,
  ShelfDef,
} from './types.ts';

export const BOARD_WIDTH = 1000;
export const BOARD_HEIGHT = 620;

export const OUTDOOR_WIDTH = 1800;
export const OUTDOOR_HEIGHT = 1120;

export const ENTRANCE_POS = {x: 560, y: 586};
export const MASAK_ENTRANCE_POS = {x: 435, y: 586};

export const COUNTER_INTERACT_POS = {x: 245, y: 468};
export const MASAK_COUNTER_INTERACT_POS = {x: 215, y: 468};
export const DRIVETHRU_INTERACT_POS = {x: 685, y: 466};

export const P1_START_POS = {x: 245, y: 448};
export const P2_START_POS = {x: 325, y: 448};
export const OUTDOOR_P1_START_POS = {x: 840, y: 590};
export const OUTDOOR_P2_START_POS = {x: 920, y: 590};

export const CUSTOMER_QUEUE_SLOTS = [
  {x: 145, y: 486},
  {x: 225, y: 486},
  {x: 305, y: 486},
];

export const MASAK_COUNTER_QUEUE_SLOTS = [
  {x: 138, y: 486},
  {x: 210, y: 486},
  {x: 282, y: 486},
];

export const DRIVETHRU_QUEUE_SLOTS = [
  {x: 685, y: 572},
  {x: 810, y: 572},
  {x: 930, y: 572},
];

export const VEHICLE_COLORS = ['#dc2626', '#2563eb', '#d97706', '#059669', '#7c3aed'];

export const ROOM_PROFILES: Record<
  GameRoomId,
  {
    id: GameRoomId;
    roomNumber: string;
    name: string;
    subtitle: string;
    headline: string;
    description: string;
    accentColor: string;
    showcaseImage: string;
    showcaseSubtitle: string;
  }
> = {
  rumah_buku: {
    id: 'rumah_buku',
    roomNumber: 'Ruang 01',
    name: 'Rumah Buku',
    subtitle: 'Perpustakaan & Toko Buku',
    headline: 'Kelola Perpustakaan dari Pagi hingga Jaga Malam.',
    description:
      'Cari buku pesanan pembeli, rapikan rak berantakan, tegur pembaca berisik, dan cegat pencuri saat malam tiba.',
    accentColor: '#1e3a2f',
    showcaseImage: '/assets/aistudio/Gemini_Generated_Image_ykb7wlykb7wlykb7__1__fe734a2a.jpg',
    showcaseSubtitle: 'Kamera 2.5D dinamis dengan siklus pagi hingga jaga malam.',
  },
  rumah_masak: {
    id: 'rumah_masak',
    roomNumber: 'Ruang 02',
    name: 'Rumah Masak',
    subtitle: 'Restoran & Drive-Thru',
    headline: 'Masak Hidangan Segar & Layani Antrian Drive-Thru.',
    description:
      'Siapkan pesanan dapur untuk kasir dine-in dan antrean mobil Drive-Thru, bersihkan meja kotor, serta jaga kenyamanan tamu tanpa gangguan maling.',
    accentColor: '#9a3412',
    showcaseImage: '/src/assets/images/rumah_masak_showcase_1796311713839.jpg',
    showcaseSubtitle: 'Dapur interaktif 2.5D dengan antrean kasir & jendela Drive-Thru.',
  },
  outdoor: {
    id: 'outdoor',
    roomNumber: 'Ruang 03',
    name: 'Outdoor',
    subtitle: 'Open World Liburan',
    headline: 'Liburan Alam Terbuka: Memancing, Berburu, Memasak & Bushcraft.',
    description:
      'Jelajahi danau pancing, hutan perburuan, api unggun, dan meja bushcraft dengan bebas bersama Rama & Nona setelah lelah bekerja.',
    accentColor: '#2d5a27',
    showcaseImage: '/src/assets/images/outdoor_holiday_showcase_1796313077198.jpg',
    showcaseSubtitle: 'Peta open world luas bernuansa liburan dari pagi cerah hingga api unggun malam.',
  },
};

export const CHARACTER_PROFILES: Record<
  CharacterId,
  {
    id: CharacterId;
    name: string;
    codename: string;
    displayName: string;
    title: string;
    badgeColor: string;
    description: string;
  }
> = {
  rama: {
    id: 'rama',
    name: 'Rama',
    codename: 'Helio',
    displayName: 'Rama (Helio)',
    title: 'Kru Sigap',
    badgeColor: '#9f1239',
    description: 'Bertopi merah-putih dengan ransel lapangan, tangkas melayani setiap ruangan.',
  },
  nona: {
    id: 'nona',
    name: 'Nona',
    codename: 'Lune',
    displayName: 'Nona (Lune)',
    title: 'Kepala Layanan',
    badgeColor: '#be185d',
    description: 'Berhijab dusty-rose dengan tas selempang, teliti mengatur pesanan dan kenyamanan tamu.',
  },
};

export const SHELVES: ShelfDef[] = [
  {
    id: 'sejarah',
    label: 'Rak Sejarah',
    shortLabel: 'Sejarah',
    color: '#b91c1c',
    accentBg: '#fee2e2',
    x: 155,
    y: 48,
    w: 195,
    h: 66,
    interactX: 252,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'sains',
    label: 'Rak Sains',
    shortLabel: 'Sains',
    color: '#1d4ed8',
    accentBg: '#dbeafe',
    x: 405,
    y: 48,
    w: 195,
    h: 66,
    interactX: 502,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'sastra',
    label: 'Rak Sastra',
    shortLabel: 'Sastra',
    color: '#047857',
    accentBg: '#d1fae5',
    x: 655,
    y: 48,
    w: 195,
    h: 66,
    interactX: 752,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'langka',
    label: 'Koleksi Langka',
    shortLabel: 'Langka',
    color: '#a16207',
    accentBg: '#fef3c7',
    x: 42,
    y: 170,
    w: 68,
    h: 190,
    interactX: 136,
    interactY: 265,
    orientation: 'vertical',
  },
  {
    id: 'misteri',
    label: 'Rak Misteri',
    shortLabel: 'Misteri',
    color: '#6d28d9',
    accentBg: '#ede9fe',
    x: 890,
    y: 155,
    w: 68,
    h: 175,
    interactX: 864,
    interactY: 242,
    orientation: 'vertical',
  },
  {
    id: 'seni',
    label: 'Rak Seni & Flora',
    shortLabel: 'Seni & Flora',
    color: '#c2410c',
    accentBg: '#ffedd5',
    x: 890,
    y: 365,
    w: 68,
    h: 175,
    interactX: 864,
    interactY: 452,
    orientation: 'vertical',
  },
];

export const KITCHEN_STATIONS: ShelfDef[] = [
  {
    id: 'grill',
    label: 'Dapur Grill',
    shortLabel: 'Grill',
    color: '#b91c1c',
    accentBg: '#fee2e2',
    x: 155,
    y: 48,
    w: 195,
    h: 66,
    interactX: 252,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'wok',
    label: 'Wajan Nusantara',
    shortLabel: 'Wajan',
    color: '#d97706',
    accentBg: '#fef3c7',
    x: 405,
    y: 48,
    w: 195,
    h: 66,
    interactX: 502,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'oven',
    label: 'Oven & Pastry',
    shortLabel: 'Oven',
    color: '#9a3412',
    accentBg: '#ffedd5',
    x: 655,
    y: 48,
    w: 195,
    h: 66,
    interactX: 752,
    interactY: 136,
    orientation: 'horizontal',
  },
  {
    id: 'kombo',
    label: 'Stasiun Bento',
    shortLabel: 'Kombo',
    color: '#0f766e',
    accentBg: '#ccfbf1',
    x: 42,
    y: 170,
    w: 68,
    h: 190,
    interactX: 136,
    interactY: 265,
    orientation: 'vertical',
  },
  {
    id: 'bar',
    label: 'Bar Minuman',
    shortLabel: 'Minuman',
    color: '#1d4ed8',
    accentBg: '#dbeafe',
    x: 890,
    y: 150,
    w: 68,
    h: 165,
    interactX: 864,
    interactY: 232,
    orientation: 'vertical',
  },
  {
    id: 'salad',
    label: 'Sup & Salad',
    shortLabel: 'Salad',
    color: '#15803d',
    accentBg: '#dcfce7',
    x: 890,
    y: 340,
    w: 68,
    h: 120,
    interactX: 864,
    interactY: 400,
    orientation: 'vertical',
  },
];

export const OUTDOOR_STATIONS: ShelfDef[] = [
  {
    id: 'danau',
    label: 'Danau Pancing',
    shortLabel: 'Ikan',
    color: '#0284c7',
    accentBg: '#e0f2fe',
    x: 240,
    y: 740,
    w: 180,
    h: 50,
    interactX: 430,
    interactY: 765,
    orientation: 'horizontal',
  },
  {
    id: 'hutan',
    label: 'Hutan Buruan',
    shortLabel: 'Buruan',
    color: '#b45309',
    accentBg: '#fef3c7',
    x: 1320,
    y: 340,
    w: 160,
    h: 50,
    interactX: 1320,
    interactY: 420,
    orientation: 'horizontal',
  },
  {
    id: 'semak',
    label: 'Bahan Alam',
    shortLabel: 'Alam',
    color: '#15803d',
    accentBg: '#dcfce7',
    x: 720,
    y: 320,
    w: 140,
    h: 50,
    interactX: 780,
    interactY: 380,
    orientation: 'horizontal',
  },
  {
    id: 'api_unggun',
    label: 'Api Unggun',
    shortLabel: 'Masak',
    color: '#dc2626',
    accentBg: '#fee2e2',
    x: 850,
    y: 500,
    w: 90,
    h: 90,
    interactX: 895,
    interactY: 575,
    orientation: 'horizontal',
  },
  {
    id: 'bushcraft',
    label: 'Meja Bushcraft',
    shortLabel: 'Craft',
    color: '#78350f',
    accentBg: '#ffedd5',
    x: 1020,
    y: 470,
    w: 110,
    h: 60,
    interactX: 1055,
    interactY: 548,
    orientation: 'horizontal',
  },
  {
    id: 'kemah',
    label: 'Meja Piknik',
    shortLabel: 'Piknik',
    color: '#0f766e',
    accentBg: '#ccfbf1',
    x: 720,
    y: 620,
    w: 110,
    h: 60,
    interactX: 775,
    interactY: 700,
    orientation: 'horizontal',
  },
];

export const SHELF_MAP: Record<GenreId, ShelfDef> = [
  ...SHELVES,
  ...KITCHEN_STATIONS,
  ...OUTDOOR_STATIONS,
].reduce(
  (acc, shelf) => {
    acc[shelf.id] = shelf;
    return acc;
  },
  {} as Record<GenreId, ShelfDef>,
);

export function getStationsForRoom(room: GameRoomId): ShelfDef[] {
  if (room === 'rumah_masak') return KITCHEN_STATIONS;
  if (room === 'outdoor') return OUTDOOR_STATIONS;
  return SHELVES;
}

export const OUTDOOR_FISH_ITEMS: BookCatalogItem[] = [
  {id: 'o-fish-1', title: 'Ikan Nila Segar', genre: 'danau', price: 120},
  {id: 'o-fish-2', title: 'Salmon Sungai', genre: 'danau', price: 155},
  {id: 'o-fish-3', title: 'Udang Danau', genre: 'danau', price: 110},
];

export const OUTDOOR_MEAT_ITEMS: BookCatalogItem[] = [
  {id: 'o-meat-1', title: 'Daging Rusa', genre: 'hutan', price: 165},
  {id: 'o-meat-2', title: 'Kelinci Hutan', genre: 'hutan', price: 135},
  {id: 'o-meat-3', title: 'Bebek Liar', genre: 'hutan', price: 125},
];

export const OUTDOOR_FORAGE_ITEMS: Record<'wood' | 'stone' | 'herb', BookCatalogItem> = {
  wood: {id: 'o-wood-1', title: 'Kayu Bakar', genre: 'semak', price: 80},
  stone: {id: 'o-stone-1', title: 'Batu Api', genre: 'semak', price: 85},
  herb: {id: 'o-herb-1', title: 'Herba Hutan', genre: 'semak', price: 95},
};

export const OUTDOOR_COOKED_ITEMS: BookCatalogItem[] = [
  {id: 'o-meal-fish', title: 'Ikan Bakar Kamp', genre: 'api_unggun', price: 190},
  {id: 'o-meal-meat', title: 'Sate Rimba Hangat', genre: 'api_unggun', price: 210},
  {id: 'o-meal-tea', title: 'Teh Herbal Hutan', genre: 'api_unggun', price: 140},
  {id: 'o-meal-corn', title: 'Jagung Bakar Kamp', genre: 'api_unggun', price: 115},
];

export const OUTDOOR_CRAFT_ITEMS: BookCatalogItem[] = [
  {id: 'o-craft-1', title: 'Joran Bambu', genre: 'bushcraft', price: 180},
  {id: 'o-craft-2', title: 'Obor Ranting', genre: 'bushcraft', price: 160},
];

export function createInitialOutdoorNodes(): OutdoorNode[] {
  return [
    {
      id: 'node-pier-main',
      kind: 'fishing_spot',
      label: 'Dermaga Pancing',
      x: 415,
      y: 775,
      interactX: 438,
      interactY: 775,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-lake-north',
      kind: 'fishing_spot',
      label: 'Tepi Danau Utara',
      x: 470,
      y: 550,
      interactX: 505,
      interactY: 550,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-lake-south',
      kind: 'fishing_spot',
      label: 'Teluk Alang',
      x: 485,
      y: 965,
      interactX: 520,
      interactY: 965,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-campfire',
      kind: 'campfire',
      label: 'Api Unggun & Panci',
      x: 890,
      y: 525,
      interactX: 890,
      interactY: 575,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-bushcraft',
      kind: 'bushcraft_bench',
      label: 'Meja Bushcraft',
      x: 1055,
      y: 495,
      interactX: 1055,
      interactY: 548,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-picnic',
      kind: 'picnic_table',
      label: 'Meja Piknik Kamp',
      x: 745,
      y: 655,
      interactX: 745,
      interactY: 710,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-wood-1',
      kind: 'forage_wood',
      label: 'Tumpukan Kayu',
      x: 730,
      y: 255,
      interactX: 730,
      interactY: 292,
      cooldown: 0,
      maxCooldown: 9,
    },
    {
      id: 'node-wood-2',
      kind: 'forage_wood',
      label: 'Ranting Pinus',
      x: 1185,
      y: 785,
      interactX: 1185,
      interactY: 822,
      cooldown: 0,
      maxCooldown: 9,
    },
    {
      id: 'node-stone-1',
      kind: 'forage_stone',
      label: 'Batu Sungai',
      x: 615,
      y: 865,
      interactX: 615,
      interactY: 902,
      cooldown: 0,
      maxCooldown: 10,
    },
    {
      id: 'node-stone-2',
      kind: 'forage_stone',
      label: 'Batu Tebing',
      x: 1265,
      y: 235,
      interactX: 1265,
      interactY: 272,
      cooldown: 0,
      maxCooldown: 10,
    },
    {
      id: 'node-herb-1',
      kind: 'forage_herb',
      label: 'Semak Herba',
      x: 965,
      y: 295,
      interactX: 965,
      interactY: 332,
      cooldown: 0,
      maxCooldown: 9,
    },
    {
      id: 'node-herb-2',
      kind: 'forage_herb',
      label: 'Bunga & Jamur',
      x: 940,
      y: 855,
      interactX: 940,
      interactY: 892,
      cooldown: 0,
      maxCooldown: 9,
    },
  ];
}

export const OUTDOOR_TREES: Array<{x: number; y: number; scale: number; kind: 'pine' | 'oak'}> = [
  {x: 130, y: 150, scale: 1.15, kind: 'pine'},
  {x: 290, y: 120, scale: 1.0, kind: 'pine'},
  {x: 470, y: 185, scale: 1.1, kind: 'oak'},
  {x: 640, y: 135, scale: 1.2, kind: 'pine'},
  {x: 880, y: 120, scale: 1.05, kind: 'pine'},
  {x: 1080, y: 155, scale: 1.15, kind: 'oak'},
  {x: 1440, y: 130, scale: 1.25, kind: 'pine'},
  {x: 1640, y: 195, scale: 1.1, kind: 'pine'},
  {x: 1690, y: 420, scale: 1.2, kind: 'oak'},
  {x: 1560, y: 635, scale: 1.1, kind: 'pine'},
  {x: 1675, y: 840, scale: 1.25, kind: 'pine'},
  {x: 1465, y: 985, scale: 1.15, kind: 'oak'},
  {x: 1120, y: 1010, scale: 1.1, kind: 'pine'},
  {x: 740, y: 1020, scale: 1.05, kind: 'oak'},
  {x: 185, y: 390, scale: 1.1, kind: 'pine'},
];

export const BOOK_CATALOG: BookCatalogItem[] = [
  {id: 'b-sejarah-1', title: 'Sejarah Nusantara', genre: 'sejarah', price: 120},
  {id: 'b-sejarah-2', title: 'Jejak Majapahit', genre: 'sejarah', price: 130},
  {id: 'b-sains-1', title: 'Astrofisika Dasar', genre: 'sains', price: 140},
  {id: 'b-sains-2', title: 'Atlas Semesta', genre: 'sains', price: 135},
  {id: 'b-sastra-1', title: 'Sastra Klasik', genre: 'sastra', price: 115},
  {id: 'b-sastra-2', title: 'Antologi Senja', genre: 'sastra', price: 110},
  {id: 'b-misteri-1', title: 'Misteri Tengah Malam', genre: 'misteri', price: 125},
  {id: 'b-misteri-2', title: 'Kasus Jam Tua', genre: 'misteri', price: 130},
  {id: 'b-seni-1', title: 'Botani Tropis', genre: 'seni', price: 125},
  {id: 'b-seni-2', title: 'Sketsa Arsitektur', genre: 'seni', price: 145},
  {id: 'b-langka-1', title: 'Manuskrip Kuno', genre: 'langka', price: 190},
  {id: 'b-langka-2', title: 'Peta Bintang 1700', genre: 'langka', price: 210},
];

export const MENU_CATALOG: BookCatalogItem[] = [
  {id: 'm-grill-1', title: 'Burger Wagyu', genre: 'grill', price: 135},
  {id: 'm-grill-2', title: 'Steak Lada Hitam', genre: 'grill', price: 165},
  {id: 'm-wok-1', title: 'Nasi Goreng Spesial', genre: 'wok', price: 125},
  {id: 'm-wok-2', title: 'Mie Tek-Tek', genre: 'wok', price: 115},
  {id: 'm-oven-1', title: 'Pizza Margherita', genre: 'oven', price: 145},
  {id: 'm-oven-2', title: 'Croissant Hangat', genre: 'oven', price: 110},
  {id: 'm-bar-1', title: 'Es Kopi Susu', genre: 'bar', price: 105},
  {id: 'm-bar-2', title: 'Matcha Latte', genre: 'bar', price: 115},
  {id: 'm-salad-1', title: 'Sup Krim Jamur', genre: 'salad', price: 120},
  {id: 'm-salad-2', title: 'Caesar Salad', genre: 'salad', price: 120},
  {id: 'm-kombo-1', title: 'Bento Spesial', genre: 'kombo', price: 175},
  {id: 'm-kombo-2', title: 'Paket Keluarga', genre: 'kombo', price: 195},
];

export const READING_TABLES = [
  {id: 1, x: 270, y: 245, w: 195, h: 86},
  {id: 2, x: 560, y: 245, w: 195, h: 86},
];

export const READING_SEATS: ReadingSeat[] = [
  {id: 't1-top-l', tableId: 1, x: 318, y: 222, facing: 'down'},
  {id: 't1-top-r', tableId: 1, x: 416, y: 222, facing: 'down'},
  {id: 't1-bot-c', tableId: 1, x: 367, y: 356, facing: 'up'},
  {id: 't2-top-l', tableId: 2, x: 608, y: 222, facing: 'down'},
  {id: 't2-top-r', tableId: 2, x: 706, y: 222, facing: 'down'},
  {id: 't2-bot-c', tableId: 2, x: 657, y: 356, facing: 'up'},
];

export const MESS_SPAWN_SPOTS = [
  {x: 365, y: 288, label: 'Meja Baca Barat'},
  {x: 655, y: 288, label: 'Meja Baca Timur'},
  {x: 245, y: 152, label: 'Lorong Rak Sejarah', shelfId: 'sejarah' as GenreId},
  {x: 500, y: 152, label: 'Lorong Rak Sains', shelfId: 'sains' as GenreId},
  {x: 750, y: 152, label: 'Lorong Rak Sastra', shelfId: 'sastra' as GenreId},
  {x: 832, y: 245, label: 'Sudut Rak Misteri', shelfId: 'misteri' as GenreId},
  {x: 832, y: 455, label: 'Sudut Rak Seni', shelfId: 'seni' as GenreId},
  {x: 162, y: 268, label: 'Lorong Koleksi Langka', shelfId: 'langka' as GenreId},
];

export const COOKING_MESS_SPOTS = [
  {x: 365, y: 288, label: 'Meja Makan Barat'},
  {x: 655, y: 288, label: 'Meja Makan Timur'},
  {x: 245, y: 152, label: 'Area Dapur Grill', shelfId: 'grill' as GenreId},
  {x: 500, y: 152, label: 'Area Wajan', shelfId: 'wok' as GenreId},
  {x: 750, y: 152, label: 'Area Oven & Pastry', shelfId: 'oven' as GenreId},
  {x: 832, y: 235, label: 'Area Bar Minuman', shelfId: 'bar' as GenreId},
  {x: 832, y: 400, label: 'Area Salad & Sup', shelfId: 'salad' as GenreId},
  {x: 162, y: 268, label: 'Area Stasiun Kombo', shelfId: 'kombo' as GenreId},
];

export const VISITOR_NAMES = [
  'Bima',
  'Sari',
  'Bagas',
  'Putri',
  'Dimas',
  'Tari',
  'Fajar',
  'Laras',
  'Gita',
  'Hendra',
  'Maya',
  'Yoga',
];

export const AVATAR_COLORS = [
  '#2563eb',
  '#0d9488',
  '#d97706',
  '#7c3aed',
  '#be123c',
  '#0369a1',
  '#4d7c0f',
];

export const HAIR_COLORS = ['#1c1917', '#451a03', '#78350f', '#27272a'];

export const NOISE_PHRASES = [
  'Haha! Lucu banget!',
  'Halo? Iya kedengeran!',
  'Lihat video ini deh!',
  'Eh, pinjem pulpen dong!',
  'Asik banget lagunya!',
];

export const DINER_CALL_PHRASES = [
  'Permisi, sausnya dong!',
  'Minta tisu & sendok ya!',
  'Pesanan meja sini mana?',
  'Bisa tambah es batu?',
  'Tolong lap meja sebelah!',
];

export interface DifficultyConfig {
  label: string;
  description: string;
  shiftDuration: number;
  customerInterval: number;
  maxCustomers: number;
  patienceDrain: number;
  visitorInterval: number;
  maxVisitors: number;
  nightThiefChance: number;
  noiseChance: number;
  messInterval: number;
  maxMess: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  santai: {
    label: 'Shift Santai',
    description: 'Pembukaan pagi tenang dengan ritme santai hingga malam.',
    shiftDuration: 100,
    customerInterval: 13.5,
    maxCustomers: 2,
    patienceDrain: 1.25,
    visitorInterval: 10.5,
    maxVisitors: 4,
    nightThiefChance: 0.45,
    noiseChance: 0.25,
    messInterval: 16.5,
    maxMess: 3,
  },
  normal: {
    label: 'Shift Normal',
    description: 'Pagi tenang hingga jam ramai terukur dari siang sampai malam.',
    shiftDuration: 105,
    customerInterval: 11.0,
    maxCustomers: 3,
    patienceDrain: 1.7,
    visitorInterval: 8.4,
    maxVisitors: 5,
    nightThiefChance: 0.58,
    noiseChance: 0.34,
    messInterval: 13.0,
    maxMess: 4,
  },
  sibuk: {
    label: 'Shift Sibuk',
    description: 'Tantangan bertahap menuju jam sibuk penuh dengan antrean cepat.',
    shiftDuration: 110,
    customerInterval: 9.0,
    maxCustomers: 3,
    patienceDrain: 2.15,
    visitorInterval: 6.8,
    maxVisitors: 6,
    nightThiefChance: 0.68,
    noiseChance: 0.42,
    messInterval: 10.5,
    maxMess: 5,
  },
};
