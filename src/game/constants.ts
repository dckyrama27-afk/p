import type {
  BookCatalogItem,
  CharacterId,
  Difficulty,
  GameRoomId,
  GenreId,
  LongRoadVehicleKind,
  OutdoorMaterialId,
  OutdoorNode,
  ReadingSeat,
  ShelfDef,
  WeaponId,
  WeatherType,
} from './types.ts';

export const BOARD_WIDTH = 1000;
export const BOARD_HEIGHT = 620;

export const OUTDOOR_WIDTH = 2600;
export const OUTDOOR_HEIGHT = 1600;

export const ENTRANCE_POS = {x: 560, y: 586};
export const MASAK_ENTRANCE_POS = {x: 435, y: 586};

export const COUNTER_INTERACT_POS = {x: 245, y: 468};
export const MASAK_COUNTER_INTERACT_POS = {x: 215, y: 468};
export const DRIVETHRU_INTERACT_POS = {x: 685, y: 466};

export const P1_START_POS = {x: 245, y: 448};
export const P2_START_POS = {x: 325, y: 448};
export const OUTDOOR_P1_START_POS = {x: 1180, y: 790};
export const OUTDOOR_P2_START_POS = {x: 1265, y: 790};
export const OUTDOOR_TENT_POS = {x: 1090, y: 615};
export const OUTDOOR_CAR_START_POS = {x: 1365, y: 775};

export const OUTDOOR_ROAD_WAYPOINTS: Array<[number, number]> = [
  [1290, 865],
  [1680, 860],
  [2080, 740],
  [2260, 480],
  [2120, 235],
  [1650, 185],
  [1140, 210],
  [790, 315],
  [650, 560],
  [680, 960],
  [850, 1340],
  [1360, 1410],
  [1920, 1340],
  [2240, 1080],
  [2080, 740],
];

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

export const WEATHER_CYCLE: WeatherType[] = ['CERAH', 'BERAWAN', 'HUJAN', 'KABUT', 'BADAI'];

export const WEATHER_LABELS: Record<WeatherType, string> = {
  CERAH: 'Cerah',
  BERAWAN: 'Berawan',
  HUJAN: 'Hujan',
  KABUT: 'Berkabut',
  BADAI: 'Badai Petir',
};

export const OUTDOOR_MATERIALS_META: Record<
  OutdoorMaterialId,
  {id: OutdoorMaterialId; name: string; short: string; color: string; border: string}
> = {
  kayu: {id: 'kayu', name: 'Kayu Rimba', short: 'Kayu', color: '#92400e', border: '#451a03'},
  batu: {id: 'batu', name: 'Batu Tajam', short: 'Batu', color: '#64748b', border: '#334155'},
  besi: {id: 'besi', name: 'Besi Rongsok', short: 'Besi', color: '#94a3b8', border: '#1e293b'},
  herba: {id: 'herba', name: 'Herba Alam', short: 'Herba', color: '#15803d', border: '#14532d'},
  tali: {id: 'tali', name: 'Serat Tali', short: 'Tali', color: '#d97706', border: '#78350f'},
};

export interface WeaponRecipeDef {
  id: WeaponId;
  name: string;
  description: string;
  damage: number;
  range: number;
  cooldown: number;
  knockback: number;
  ranged?: boolean;
  color: string;
  // 3x3 Minecraft crafting pattern (indices 0..8)
  grid: Array<OutdoorMaterialId | null>;
  cost: Partial<Record<OutdoorMaterialId, number>>;
}

export const WEAPON_CATALOG: Record<WeaponId, WeaponRecipeDef> = {
  tangan: {
    id: 'tangan',
    name: 'Tangan Kosong',
    description: 'Serangan jarak dekat standar tanpa senjata.',
    damage: 14,
    range: 72,
    cooldown: 0.38,
    knockback: 26,
    color: '#d6a37a',
    grid: [null, null, null, null, null, null, null, null, null],
    cost: {},
  },
  pentungan_kayu: {
    id: 'pentungan_kayu',
    name: 'Pentungan Kayu',
    description: 'Senjata awal ringan dari susunan 3 blok kayu vertikal.',
    damage: 28,
    range: 84,
    cooldown: 0.36,
    knockback: 42,
    color: '#92400e',
    grid: [null, 'kayu', null, null, 'kayu', null, null, 'kayu', null],
    cost: {kayu: 3},
  },
  tombak_batu: {
    id: 'tombak_batu',
    name: 'Tombak Batu',
    description: 'Jangkauan tusukan panjang untuk menjaga jarak aman dari zombie.',
    damage: 40,
    range: 112,
    cooldown: 0.42,
    knockback: 54,
    color: '#64748b',
    grid: [null, null, 'batu', null, 'kayu', null, 'kayu', null, null],
    cost: {batu: 1, kayu: 2},
  },
  kapak_rimba: {
    id: 'kapak_rimba',
    name: 'Kapak Rimba',
    description: 'Tebasan berat berdaya dorong tinggi untuk membubarkan kerumunan.',
    damage: 56,
    range: 92,
    cooldown: 0.5,
    knockback: 78,
    color: '#b45309',
    grid: ['besi', 'besi', null, 'besi', 'kayu', null, null, 'kayu', null],
    cost: {besi: 3, kayu: 2},
  },
  pedang_besi: {
    id: 'pedang_besi',
    name: 'Pedang Besi',
    description: 'Bilah tempa klasik 2 Besi + 1 Kayu, cepat & mematikan.',
    damage: 72,
    range: 98,
    cooldown: 0.34,
    knockback: 52,
    color: '#e2e8f0',
    grid: [null, 'besi', null, null, 'besi', null, null, 'kayu', null],
    cost: {besi: 2, kayu: 1},
  },
  busur_panah: {
    id: 'busur_panah',
    name: 'Busur Panah',
    description: 'Serangan panah jarak jauh (260px) dari 3 Kayu + 3 Serat Tali.',
    damage: 48,
    range: 260,
    cooldown: 0.44,
    knockback: 38,
    ranged: true,
    color: '#d97706',
    grid: [null, 'kayu', 'tali', 'kayu', null, 'tali', null, 'kayu', 'tali'],
    cost: {kayu: 3, tali: 3},
  },
};

export const CRAFTABLE_WEAPONS: WeaponRecipeDef[] = [
  WEAPON_CATALOG.pentungan_kayu,
  WEAPON_CATALOG.tombak_batu,
  WEAPON_CATALOG.pedang_besi,
  WEAPON_CATALOG.kapak_rimba,
  WEAPON_CATALOG.busur_panah,
];

export interface LongRoadVehicleSpec {
  id: LongRoadVehicleKind;
  name: string;
  subtitle: string;
  topSpeedKmh: number;
  accel: number;
  handling: number;
  nitroPower: number;
  nitroDrain: number;
  accentColor: string;
  bodyColor: string;
}

export const LONG_ROAD_VEHICLES: Record<LongRoadVehicleKind, LongRoadVehicleSpec> = {
  mobil: {
    id: 'mobil',
    name: 'Mobil Sport',
    subtitle: 'Coupe cepat seimbang · Top 265 km/j',
    topSpeedKmh: 265,
    accel: 68,
    handling: 1.55,
    nitroPower: 1.32,
    nitroDrain: 24,
    accentColor: '#b45309',
    bodyColor: '#d97706',
  },
  motor: {
    id: 'motor',
    name: 'Motor Sport',
    subtitle: 'Akselerasi kilat & lincah selip · Top 250 km/j',
    topSpeedKmh: 250,
    accel: 88,
    handling: 2.05,
    nitroPower: 1.38,
    nitroDrain: 28,
    accentColor: '#be123c',
    bodyColor: '#e11d48',
  },
  truck: {
    id: 'truck',
    name: 'Truck Berat',
    subtitle: 'Tangguh terobos jalan & nitro hemat · Top 220 km/j',
    topSpeedKmh: 220,
    accel: 54,
    handling: 1.28,
    nitroPower: 1.36,
    nitroDrain: 17,
    accentColor: '#1d4ed8',
    bodyColor: '#2563eb',
  },
};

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
    subtitle: 'Survival Alam & Zombie',
    headline: 'Jelajah Alam Luas, Kendarai Mobil & Bertahan dari Zombie.',
    description:
      'Peta alam luas dengan siklus hari & cuaca otomatis, mobil penjelajah, base tenda yang bisa dimasuki, crafting senjata ala Minecraft, dan gelombang serangan zombie.',
    accentColor: '#2d5a27',
    showcaseImage: '/src/assets/images/outdoor_holiday_showcase_1796313077198.jpg',
    showcaseSubtitle: 'Open world luas dengan cuaca dinamis, mobil, crafting senjata & base tenda.',
  },
  long_road: {
    id: 'long_road',
    roomNumber: 'Ruang 04',
    name: 'Long Road',
    subtitle: 'Balapan Jalan Raya POV',
    headline: 'Start dari Depan Rumah Menuju Jalan Raya Tanpa Batas.',
    description:
      'Pilih Mobil, Motor, atau Truck lalu pacu kendaraanmu dari halaman depan rumah dengan kamera kejar ala Most Wanted dan trek otomatis yang terus berubah.',
    accentColor: '#b45309',
    showcaseImage: '/src/assets/images/long_road_showcase_1796449516175.jpg',
    showcaseSubtitle: 'POV kamera luar kendaraan ala Most Wanted dengan trek prosedural otomatis.',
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
    interactX: 465,
    interactY: 880,
    orientation: 'horizontal',
  },
  {
    id: 'hutan',
    label: 'Hutan Buruan',
    shortLabel: 'Buruan',
    color: '#b45309',
    accentBg: '#fef3c7',
    x: 1750,
    y: 420,
    w: 160,
    h: 50,
    interactX: 1750,
    interactY: 460,
    orientation: 'horizontal',
  },
  {
    id: 'semak',
    label: 'Bahan Alam',
    shortLabel: 'Alam',
    color: '#15803d',
    accentBg: '#dcfce7',
    x: 920,
    y: 420,
    w: 140,
    h: 50,
    interactX: 960,
    interactY: 470,
    orientation: 'horizontal',
  },
  {
    id: 'api_unggun',
    label: 'Api Unggun',
    shortLabel: 'Masak',
    color: '#dc2626',
    accentBg: '#fee2e2',
    x: 1185,
    y: 705,
    w: 90,
    h: 90,
    interactX: 1225,
    interactY: 750,
    orientation: 'horizontal',
  },
  {
    id: 'bushcraft',
    label: 'Meja Crafting',
    shortLabel: 'Craft',
    color: '#78350f',
    accentBg: '#ffedd5',
    x: 1365,
    y: 660,
    w: 110,
    h: 60,
    interactX: 1405,
    interactY: 720,
    orientation: 'horizontal',
  },
  {
    id: 'kemah',
    label: 'Meja Piknik',
    shortLabel: 'Piknik',
    color: '#0f766e',
    accentBg: '#ccfbf1',
    x: 1020,
    y: 800,
    w: 110,
    h: 60,
    interactX: 1065,
    interactY: 855,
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

export const OUTDOOR_FORAGE_ITEMS: Record<'wood' | 'stone' | 'iron' | 'herb', BookCatalogItem> = {
  wood: {id: 'o-wood-1', title: 'Kayu Rimba', genre: 'semak', price: 80},
  stone: {id: 'o-stone-1', title: 'Batu Tajam', genre: 'semak', price: 90},
  iron: {id: 'o-iron-1', title: 'Besi Rongsok', genre: 'semak', price: 130},
  herb: {id: 'o-herb-1', title: 'Herba & Tali', genre: 'semak', price: 95},
};

export const OUTDOOR_COOKED_ITEMS: BookCatalogItem[] = [
  {id: 'o-meal-fish', title: 'Ikan Bakar Kamp', genre: 'api_unggun', price: 190},
  {id: 'o-meal-meat', title: 'Sate Rimba Hangat', genre: 'api_unggun', price: 210},
  {id: 'o-meal-tea', title: 'Ramuan Herba (+HP)', genre: 'api_unggun', price: 150},
  {id: 'o-meal-corn', title: 'Jagung Bakar Kamp', genre: 'api_unggun', price: 120},
];

export const OUTDOOR_CRAFT_ITEMS: BookCatalogItem[] = [
  {id: 'o-craft-1', title: 'Joran Bambu', genre: 'bushcraft', price: 180},
  {id: 'o-craft-2', title: 'Obor Ranting', genre: 'bushcraft', price: 160},
];

export function createInitialOutdoorNodes(): OutdoorNode[] {
  return [
    {
      id: 'node-tent-base',
      kind: 'tent_base',
      label: 'Base Tenda (Masuk)',
      x: OUTDOOR_TENT_POS.x,
      y: OUTDOOR_TENT_POS.y,
      interactX: OUTDOOR_TENT_POS.x,
      interactY: OUTDOOR_TENT_POS.y + 52,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-pier-main',
      kind: 'fishing_spot',
      label: 'Dermaga Pancing',
      x: 435,
      y: 880,
      interactX: 465,
      interactY: 880,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-lake-north',
      kind: 'fishing_spot',
      label: 'Teluk Utara',
      x: 500,
      y: 620,
      interactX: 540,
      interactY: 620,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-lake-south',
      kind: 'fishing_spot',
      label: 'Teluk Selatan',
      x: 520,
      y: 1185,
      interactX: 560,
      interactY: 1185,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-campfire',
      kind: 'campfire',
      label: 'Api Unggun & Panci',
      x: 1225,
      y: 715,
      interactX: 1225,
      interactY: 765,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-bushcraft',
      kind: 'bushcraft_bench',
      label: 'Meja Crafting 3x3',
      x: 1395,
      y: 655,
      interactX: 1395,
      interactY: 705,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-picnic',
      kind: 'picnic_table',
      label: 'Meja Piknik Kamp',
      x: 1055,
      y: 830,
      interactX: 1055,
      interactY: 882,
      cooldown: 0,
      maxCooldown: 0,
    },
    {
      id: 'node-wood-1',
      kind: 'forage_wood',
      label: 'Tumpukan Kayu',
      x: 910,
      y: 425,
      interactX: 910,
      interactY: 462,
      cooldown: 0,
      maxCooldown: 8,
    },
    {
      id: 'node-wood-2',
      kind: 'forage_wood',
      label: 'Gelondong Pinus',
      x: 1620,
      y: 1030,
      interactX: 1620,
      interactY: 1068,
      cooldown: 0,
      maxCooldown: 8,
    },
    {
      id: 'node-wood-3',
      kind: 'forage_wood',
      label: 'Kayu Tebang Timur',
      x: 2140,
      y: 590,
      interactX: 2140,
      interactY: 626,
      cooldown: 0,
      maxCooldown: 8,
    },
    {
      id: 'node-stone-1',
      kind: 'forage_stone',
      label: 'Batu Sungai',
      x: 785,
      y: 1070,
      interactX: 785,
      interactY: 1106,
      cooldown: 0,
      maxCooldown: 9,
    },
    {
      id: 'node-stone-2',
      kind: 'forage_stone',
      label: 'Batu Tebing Utara',
      x: 1580,
      y: 315,
      interactX: 1580,
      interactY: 352,
      cooldown: 0,
      maxCooldown: 9,
    },
    {
      id: 'node-iron-1',
      kind: 'forage_iron',
      label: 'Bijih & Besi Tua',
      x: 1840,
      y: 375,
      interactX: 1840,
      interactY: 414,
      cooldown: 0,
      maxCooldown: 10,
    },
    {
      id: 'node-iron-2',
      kind: 'forage_iron',
      label: 'Rongsokan Pos Hutan',
      x: 1920,
      y: 1185,
      interactX: 1920,
      interactY: 1222,
      cooldown: 0,
      maxCooldown: 10,
    },
    {
      id: 'node-iron-3',
      kind: 'forage_iron',
      label: 'Serpihan Logam',
      x: 1470,
      y: 470,
      interactX: 1470,
      interactY: 508,
      cooldown: 0,
      maxCooldown: 10,
    },
    {
      id: 'node-herb-1',
      kind: 'forage_herb',
      label: 'Semak Herba & Tali',
      x: 1280,
      y: 430,
      interactX: 1280,
      interactY: 468,
      cooldown: 0,
      maxCooldown: 8,
    },
    {
      id: 'node-herb-2',
      kind: 'forage_herb',
      label: 'Bunga & Serat Rami',
      x: 1320,
      y: 1120,
      interactX: 1320,
      interactY: 1158,
      cooldown: 0,
      maxCooldown: 8,
    },
    {
      id: 'node-herb-3',
      kind: 'forage_herb',
      label: 'Semak Sulur Rimba',
      x: 2040,
      y: 885,
      interactX: 2040,
      interactY: 922,
      cooldown: 0,
      maxCooldown: 8,
    },
  ];
}

export const OUTDOOR_TREES: Array<{x: number; y: number; scale: number; kind: 'pine' | 'oak'}> = [
  {x: 135, y: 155, scale: 1.25, kind: 'pine'},
  {x: 310, y: 120, scale: 1.1, kind: 'pine'},
  {x: 520, y: 175, scale: 1.2, kind: 'oak'},
  {x: 740, y: 135, scale: 1.25, kind: 'pine'},
  {x: 960, y: 115, scale: 1.15, kind: 'pine'},
  {x: 1320, y: 120, scale: 1.2, kind: 'oak'},
  {x: 1580, y: 110, scale: 1.3, kind: 'pine'},
  {x: 1890, y: 125, scale: 1.2, kind: 'pine'},
  {x: 2230, y: 145, scale: 1.25, kind: 'oak'},
  {x: 2450, y: 210, scale: 1.3, kind: 'pine'},
  {x: 2465, y: 495, scale: 1.2, kind: 'pine'},
  {x: 2390, y: 785, scale: 1.25, kind: 'oak'},
  {x: 2455, y: 1105, scale: 1.2, kind: 'pine'},
  {x: 2375, y: 1410, scale: 1.3, kind: 'pine'},
  {x: 2040, y: 1485, scale: 1.2, kind: 'oak'},
  {x: 1690, y: 1500, scale: 1.25, kind: 'pine'},
  {x: 1290, y: 1510, scale: 1.15, kind: 'oak'},
  {x: 920, y: 1495, scale: 1.25, kind: 'pine'},
  {x: 615, y: 1435, scale: 1.2, kind: 'oak'},
  {x: 195, y: 390, scale: 1.15, kind: 'pine'},
  // Dense inner forest clusters (away from central camp pad & road)
  {x: 685, y: 245, scale: 1.05, kind: 'oak'},
  {x: 990, y: 330, scale: 1.0, kind: 'pine'},
  {x: 1450, y: 335, scale: 1.15, kind: 'pine'},
  {x: 1710, y: 495, scale: 1.1, kind: 'oak'},
  {x: 1850, y: 635, scale: 1.2, kind: 'pine'},
  {x: 1965, y: 425, scale: 1.15, kind: 'pine'},
  {x: 2215, y: 690, scale: 1.05, kind: 'oak'},
  {x: 1810, y: 985, scale: 1.15, kind: 'pine'},
  {x: 1495, y: 1170, scale: 1.1, kind: 'oak'},
  {x: 1120, y: 1165, scale: 1.15, kind: 'pine'},
  {x: 880, y: 1090, scale: 1.05, kind: 'pine'},
  {x: 1620, y: 745, scale: 1.05, kind: 'oak'},
  {x: 2150, y: 1210, scale: 1.2, kind: 'pine'},
  {x: 1730, y: 1295, scale: 1.1, kind: 'pine'},
  {x: 785, y: 745, scale: 1.05, kind: 'oak'},
  {x: 590, y: 410, scale: 1.1, kind: 'pine'},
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
