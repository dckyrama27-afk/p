export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SHIFT_SUMMARY' | 'GAME_OVER';

export type GameRoomId = 'rumah_buku' | 'rumah_masak' | 'outdoor' | 'long_road';

export type GameMode = 'solo' | 'local_coop' | 'online_coop';

export type Difficulty = 'santai' | 'normal' | 'sibuk';

export type CharacterId = 'rama' | 'nona';

export type PlayerSlotId = 'p1' | 'p2';

export type BookGenreId = 'sejarah' | 'sains' | 'sastra' | 'misteri' | 'seni' | 'langka';
export type KitchenStationId = 'grill' | 'wok' | 'oven' | 'bar' | 'salad' | 'kombo';
export type OutdoorStationId = 'danau' | 'hutan' | 'semak' | 'api_unggun' | 'bushcraft' | 'kemah';
export type GenreId = BookGenreId | KitchenStationId | OutdoorStationId;

export type DayPhase = 'PAGI' | 'SIANG' | 'SORE' | 'MALAM';

export type WeatherType = 'CERAH' | 'BERAWAN' | 'HUJAN' | 'KABUT' | 'BADAI';

export type OutdoorMaterialId = 'kayu' | 'batu' | 'besi' | 'herba' | 'tali';

export type WeaponId =
  | 'tangan'
  | 'pentungan_kayu'
  | 'tombak_batu'
  | 'kapak_rimba'
  | 'pedang_besi'
  | 'busur_panah';

export type LongRoadVehicleKind = 'mobil' | 'motor' | 'truck';

export interface BookCatalogItem {
  id: string;
  title: string;
  genre: GenreId;
  price: number;
}

export interface ShelfDef {
  id: GenreId;
  label: string;
  shortLabel: string;
  color: string;
  accentBg: string;
  x: number;
  y: number;
  w: number;
  h: number;
  interactX: number;
  interactY: number;
  orientation: 'horizontal' | 'vertical';
}

export interface ReadingSeat {
  id: string;
  tableId: number;
  x: number;
  y: number;
  facing: 'down' | 'up';
}

export interface Customer {
  id: string;
  name: string;
  avatarColor: string;
  hairColor: string;
  wantedBook: BookCatalogItem;
  patience: number;
  maxPatience: number;
  slotIndex: number;
  x: number;
  y: number;
  channel?: 'counter' | 'drivethru';
  vehicleColor?: string;
  vehicleKind?: 'car' | 'scooter';
  state: 'ENTERING' | 'WAITING' | 'SATISFIED' | 'ANGRY';
}

export type VisitorRole = 'READER' | 'THIEF';

export type VisitorState =
  | 'ENTERING'
  | 'WALKING_TO_SEAT'
  | 'READING'
  | 'NOISY'
  | 'BROWSING_SHELF'
  | 'SUSPICIOUS'
  | 'ESCAPING'
  | 'CAUGHT'
  | 'LEAVING';

export interface Visitor {
  id: string;
  name: string;
  avatarColor: string;
  hairColor: string;
  role: VisitorRole;
  state: VisitorState;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: 'left' | 'right';
  seatId?: string;
  targetShelfId?: GenreId;
  stolenBook?: BookCatalogItem;
  noiseLevel: number;
  noisePhrase?: string;
  stateTimer: number;
}

export interface MessPile {
  id: string;
  x: number;
  y: number;
  locationLabel: string;
  shelfId?: GenreId;
  severity: number;
  age: number;
}

export type OutdoorNodeKind =
  | 'fishing_spot'
  | 'forage_wood'
  | 'forage_stone'
  | 'forage_iron'
  | 'forage_herb'
  | 'campfire'
  | 'bushcraft_bench'
  | 'picnic_table'
  | 'tent_base';

export interface OutdoorNode {
  id: string;
  kind: OutdoorNodeKind;
  label: string;
  x: number;
  y: number;
  interactX: number;
  interactY: number;
  cooldown: number;
  maxCooldown: number;
}

export interface OutdoorWildlife {
  id: string;
  species: 'rabbit' | 'deer' | 'duck';
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: 'left' | 'right';
  state: 'ROAMING' | 'HUNTED';
  timer: number;
}

export interface OutdoorZombie {
  id: string;
  kind: 'walker' | 'runner' | 'brute';
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  facing: 'left' | 'right';
  attackCooldown: number;
  hitFlash: number;
}

export interface OutdoorCarState {
  x: number;
  y: number;
  angle: number;
  speed: number;
  driverId: PlayerSlotId | null;
  color: string;
}

export interface OutdoorCampState {
  campfireLevel: number;
  tentBuilt: boolean;
  dockUpgraded: boolean;
  lanternsLit: boolean;
  baseHp: number;
  baseMaxHp: number;
  fishCaught: number;
  gameHunted: number;
  mealsCooked: number;
  craftsDone: number;
  zombiesDefeated: number;
  wave: number;
  activeQuestLabel: string;
  activeQuestTarget: number;
  activeQuestProgress: number;
  activeQuestKind: 'fish' | 'hunt' | 'cook' | 'craft' | 'picnic' | 'zombie';
}

export interface OutdoorWorldState {
  nodes: OutdoorNode[];
  wildlife: OutdoorWildlife[];
  zombies: OutdoorZombie[];
  car: OutdoorCarState;
  weather: WeatherType;
  weatherTimer: number;
  weatherIntensity: number;
  lightningFlash: number;
  zombieSpawnTimer: number;
  materials: Record<OutdoorMaterialId, number>;
  unlockedWeapons: WeaponId[];
  camp: OutdoorCampState;
}

export interface LongRoadTrafficCar {
  id: string;
  kind: 'sedan' | 'suv' | 'truck' | 'taxi';
  laneOffset: number; // -0.82..0.82
  distanceZ: number; // meters along road
  speedKmh: number;
  color: string;
  passed: boolean;
}

export interface LongRoadState {
  vehicleKind: LongRoadVehicleKind;
  playerX: number; // -1..1 across highway
  steerAngle: number; // visual roll/steer
  distanceMeters: number;
  speedKmh: number;
  maxSpeedKmh: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  trackCurve: number; // current signed curvature
  trackHill: number; // current pitch/hill factor
  biome: 'Depan Rumah' | 'Kota Pesisir' | 'Jalan Hutan' | 'Tol Malam' | 'Jembatan Senja';
  nearMissCount: number;
  weather: WeatherType;
  weatherTimer: number;
  traffic: LongRoadTrafficCar[];
  hitFlash: number;
}

export type LibrarianActionType =
  | 'IDLE'
  | 'SEARCH_SHELF'
  | 'SERVE_CUSTOMER'
  | 'TIDY_MESS'
  | 'SCOLD_READER'
  | 'CATCH_THIEF'
  | 'GREET_VISITOR'
  | 'FISH'
  | 'HUNT'
  | 'FORAGE'
  | 'COOK_CAMPFIRE'
  | 'BUSHCRAFT'
  | 'SHARE_MEAL'
  | 'ENTER_BASE';

export interface LibrarianTask {
  type: Exclude<LibrarianActionType, 'IDLE'>;
  targetId: string;
  targetX: number;
  targetY: number;
  duration: number;
  elapsed: number;
  label: string;
}

export interface LibrarianState {
  id: PlayerSlotId;
  characterId: CharacterId;
  name: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  isMoving: boolean;
  walkPhase: number;
  carriedBooks: BookCatalogItem[];
  activeTask: LibrarianTask | null;
  speechBubble: string | null;
  speechTimer: number;
  hp: number;
  maxHp: number;
  equippedWeapon: WeaponId;
  attackCooldown: number;
  attackAnimTimer: number;
  insideBase: boolean;
  drivingCar: boolean;
}

export interface FloatingFeedback {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'positive' | 'warning' | 'danger' | 'neutral';
  createdAt: number;
}

export interface ParticleBurst {
  id: string;
  x: number;
  y: number;
  kind: 'sale' | 'tidy' | 'shush' | 'catch' | 'pickup' | 'alert';
  createdAt: number;
}

export interface ShiftStats {
  booksSold: number;
  booksTidied: number;
  readersShushed: number;
  thievesCaught: number;
  driveThruServed: number;
  stolenBooksLost: number;
  angryCustomers: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  gameRoom: GameRoomId;
  mode: GameMode;
  difficulty: Difficulty;
  shift: number;
  timeRemaining: number;
  shiftDuration: number;
  dayProgress: number; // 0..1 (0 = 08:00 Pagi, 1 = 22:00 Malam)
  dayPhase: DayPhase;
  clockLabel: string; // e.g. "14:20"
  score: number;
  highScore: number;
  combo: number;
  comboTimer: number;
  reputation: number;
  maxReputation: number;
  quietness: number;
  orderliness: number;
  highlightedShelfId: GenreId | null;
  players: LibrarianState[];
  customers: Customer[];
  visitors: Visitor[];
  messPiles: MessPile[];
  outdoor?: OutdoorWorldState;
  longRoad?: LongRoadState;
  feedbacks: FloatingFeedback[];
  particleBursts: ParticleBurst[];
  stats: ShiftStats;
  totalStats: ShiftStats;
  lastIncident: string | null;
}

export interface RoomLobbyState {
  roomCode: string;
  gameRoom: GameRoomId;
  difficulty: Difficulty;
  longRoadVehicle?: LongRoadVehicleKind;
  p1Connected: boolean;
  p2Connected: boolean;
  p1Character: CharacterId;
  p2Character: CharacterId;
  started: boolean;
}

export interface ChatMessage {
  id: string;
  senderSlot: PlayerSlotId | 'system';
  senderName: string;
  characterId?: CharacterId;
  text: string;
  createdAt: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  highEffects: boolean;
  preferredCharacter: CharacterId;
  preferredVehicle: LongRoadVehicleKind;
  joystickMode: 'auto' | 'always' | 'off';
  autoLandscapeMobile: boolean;
}
