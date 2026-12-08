import type {
  BookCatalogItem,
  CharacterId,
  Difficulty,
  GameRoomId,
  GenreId,
  ReadingSeat,
  ShelfDef,
  SportDiscipline,
  SurvivalIngredientId,
  SurvivalMealId,
  WeatherType,
} from './types.ts';

export const BOARD_WIDTH = 1000;
export const BOARD_HEIGHT = 620;

// Infinite procedural Survival chunk dimensions
export const SURVIVAL_CHUNK_SIZE = 560;
export const SURVIVAL_P1_START_POS = {x: 0, y: 40};
export const SURVIVAL_P2_START_POS = {x: 68, y: 40};
export const SURVIVAL_SHELTER_POS = {x: -110, y: -85};
export const SURVIVAL_STOVE_POS = {x: 85, y: -55};
export const SURVIVAL_CAR_START_POS = {x: 155, y: 65};

export function hashSurvivalChunk(cx: number, cy: number): number {
  let h = (cx * 374761393 + cy * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function seededRand(cx: number, cy: number, salt: number): number {
  return hashSurvivalChunk(cx * 31 + salt, cy * 17 - salt * 13);
}

// Sports court bounds inside BOARD_WIDTH x BOARD_HEIGHT
export const SPORTS_COURT = {
  left: 230,
  right: 770,
  top: 78,
  bottom: 542,
  centerX: 500,
  netY: 310,
};

export const SPORTS_PROFILES: Record<
  SportDiscipline,
  {
    id: SportDiscipline;
    name: string;
    subtitle: string;
    netHeight: number;
    gravity: number;
    targetScore: number;
    wallBounce: boolean;
  }
> = {
  badminton: {
    id: 'badminton',
    name: 'Badminton',
    subtitle: 'Lapangan hijau net tinggi & kok cepat',
    netHeight: 38,
    gravity: 245,
    targetScore: 11,
    wallBounce: false,
  },
  padel: {
    id: 'padel',
    name: 'Padel',
    subtitle: 'Lapangan kaca biru dengan pantulan dinding',
    netHeight: 24,
    gravity: 360,
    targetScore: 11,
    wallBounce: true,
  },
};

export const ENTRANCE_POS = {x: 560, y: 586};
export const MASAK_ENTRANCE_POS = {x: 435, y: 586};

export const COUNTER_INTERACT_POS = {x: 245, y: 468};
export const MASAK_COUNTER_INTERACT_POS = {x: 215, y: 468};
export const DRIVETHRU_INTERACT_POS = {x: 685, y: 466};

export const P1_START_POS = {x: 245, y: 448};
export const P2_START_POS = {x: 325, y: 448};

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

export const SURVIVAL_INGREDIENTS_META: Record<
  SurvivalIngredientId,
  {id: SurvivalIngredientId; name: string; short: string; color: string; snackHp: number}
> = {
  beras: {id: 'beras', name: 'Beras & Mie', short: 'Beras', color: '#eab308', snackHp: 8},
  daging: {id: 'daging', name: 'Daging Kaleng', short: 'Daging', color: '#dc2626', snackHp: 12},
  sayur: {id: 'sayur', name: 'Sayur Segar', short: 'Sayur', color: '#16a34a', snackHp: 12},
  air: {id: 'air', name: 'Air Bersih', short: 'Air', color: '#0284c7', snackHp: 14},
  buah: {id: 'buah', name: 'Buah & Beri', short: 'Buah', color: '#ea580c', snackHp: 16},
};

export interface SurvivalMealRecipe {
  id: SurvivalMealId;
  name: string;
  description: string;
  healHp: number;
  color: string;
  cost: Partial<Record<SurvivalIngredientId, number>>;
}

export const SURVIVAL_MEALS: Record<SurvivalMealId, SurvivalMealRecipe> = {
  nasi_goreng: {
    id: 'nasi_goreng',
    name: 'Nasi Goreng Camp',
    description: 'Porsi hangat tinggi energi dari beras & sayur.',
    healHp: 38,
    color: '#d97706',
    cost: {beras: 1, sayur: 1},
  },
  sup_daging: {
    id: 'sup_daging',
    name: 'Sup Daging Hangat',
    description: 'Kaldu daging & sayur untuk memulihkan luka berat.',
    healHp: 56,
    color: '#b91c1c',
    cost: {daging: 1, sayur: 1, air: 1},
  },
  sate_bakar: {
    id: 'sate_bakar',
    name: 'Sate Bakar Survival',
    description: 'Daging panggang cepat di atas bara api.',
    healHp: 42,
    color: '#9a3412',
    cost: {daging: 2},
  },
  jus_segar: {
    id: 'jus_segar',
    name: 'Minuman Segar Alam',
    description: 'Campuran buah hutan & air bersih penambah daya tahan.',
    healHp: 28,
    color: '#0284c7',
    cost: {buah: 1, air: 1},
  },
};

export const SURVIVAL_MEAL_LIST: SurvivalMealRecipe[] = [
  SURVIVAL_MEALS.nasi_goreng,
  SURVIVAL_MEALS.sup_daging,
  SURVIVAL_MEALS.sate_bakar,
  SURVIVAL_MEALS.jus_segar,
];

export const ROOM_ORDER: GameRoomId[] = [
  'rumah_buku',
  'rumah_masak',
  'survival',
  'sports',
];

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
    subtitle: 'Perpustakaan & Kasir',
    headline: 'Kelola Perpustakaan dari Pagi hingga Jaga Malam.',
    description: 'Cari buku pembeli, rapikan rak, tegur pembaca berisik, dan cegat pencuri malam.',
    accentColor: '#1e3a2f',
    showcaseImage: '/assets/aistudio/Gemini_Generated_Image_ykb7wlykb7wlykb7__1__fe734a2a.jpg',
    showcaseSubtitle: 'Simulasi perpustakaan 2.5D pagi hingga malam.',
  },
  rumah_masak: {
    id: 'rumah_masak',
    roomNumber: 'Ruang 02',
    name: 'Rumah Masak',
    subtitle: 'Restoran & Drive-Thru',
    headline: 'Masak Hidangan Segar & Layani Drive-Thru.',
    description: 'Siapkan pesanan dapur untuk kasir dan antrean mobil Drive-Thru secepat mungkin.',
    accentColor: '#9a3412',
    showcaseImage: '/src/assets/images/rumah_masak_showcase_1796311713839.jpg',
    showcaseSubtitle: 'Dapur interaktif dengan layanan dine-in & Drive-Thru.',
  },
  survival: {
    id: 'survival',
    roomNumber: 'Ruang 03',
    name: 'Survival',
    subtitle: 'Map Infinity & Zombie',
    headline: 'Jelajah Peta Tanpa Batas, Masak & Bertahan Hidup.',
    description:
      'Loot bahan makanan di peta tak terbatas, masak di kamp, kendarai mobil, jaga nyawa dengan makan & istirahat.',
    accentColor: '#2d5a27',
    showcaseImage: '/src/assets/images/survival_showcase_1796731581077.jpg',
    showcaseSubtitle: 'Peta infinity dengan looting bahan makanan, masak, kendaraan & zombie.',
  },
  sports: {
    id: 'sports',
    roomNumber: 'Ruang 04',
    name: 'Sports',
    subtitle: 'Badminton & Padel',
    headline: 'Duel Raket Badminton & Lapangan Kaca Padel.',
    description:
      'Bertanding Badminton kok cepat atau Padel dinding kaca memantul secara solo maupun berdua.',
    accentColor: '#0369a1',
    showcaseImage: '/src/assets/images/sports_showcase_1796731580086.jpg',
    showcaseSubtitle: 'Arena 2.5D Badminton net tinggi dan Padel lapangan kaca.',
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
    description: 'Bertopi merah-putih dengan ransel lapangan.',
  },
  nona: {
    id: 'nona',
    name: 'Nona',
    codename: 'Lune',
    displayName: 'Nona (Lune)',
    title: 'Kepala Layanan',
    badgeColor: '#be185d',
    description: 'Berhijab dusty-rose dengan tas selempang.',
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

export const SHELF_MAP: Record<GenreId, ShelfDef> = [
  ...SHELVES,
  ...KITCHEN_STATIONS,
].reduce(
  (acc, shelf) => {
    acc[shelf.id] = shelf;
    return acc;
  },
  {} as Record<GenreId, ShelfDef>,
);

export function getStationsForRoom(room: GameRoomId): ShelfDef[] {
  if (room === 'rumah_masak') return KITCHEN_STATIONS;
  return SHELVES;
}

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
