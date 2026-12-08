export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SHIFT_SUMMARY' | 'GAME_OVER';

export type GameRoomId = 'rumah_buku' | 'rumah_masak' | 'survival' | 'sports';

export type GameMode = 'solo' | 'local_coop' | 'online_coop';

export type Difficulty = 'santai' | 'normal' | 'sibuk';

export type CharacterId = 'rama' | 'nona';

export type PlayerSlotId = 'p1' | 'p2';

export type BookGenreId = 'sejarah' | 'sains' | 'sastra' | 'misteri' | 'seni' | 'langka';
export type KitchenStationId = 'grill' | 'wok' | 'oven' | 'bar' | 'salad' | 'kombo';
export type GenreId = BookGenreId | KitchenStationId;

export type DayPhase = 'PAGI' | 'SIANG' | 'SORE' | 'MALAM';

export type WeatherType = 'CERAH' | 'BERAWAN' | 'HUJAN' | 'KABUT' | 'BADAI';

export type SurvivalIngredientId = 'beras' | 'daging' | 'sayur' | 'air' | 'buah';

export type SurvivalMealId = 'nasi_goreng' | 'sup_daging' | 'sate_bakar' | 'jus_segar';

export type SurvivalLootKind = 'crate' | 'fridge' | 'bush' | 'stove' | 'shelter';

export type SportDiscipline = 'badminton' | 'padel';

export interface BookCatalogItem {
  id: string;
  title: string;
  genre: GenreId;
  price: number;
}

export interface DroppedItem {
  id: string;
  item: BookCatalogItem;
  x: number;
  y: number;
  color: string;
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

export interface SurvivalLootNode {
  id: string;
  chunkKey: string;
  kind: SurvivalLootKind;
  label: string;
  x: number;
  y: number;
  interactX: number;
  interactY: number;
  cooldown: number;
  maxCooldown: number;
}

export interface SurvivalZombie {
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

export interface SurvivalCarState {
  x: number;
  y: number;
  angle: number;
  speed: number;
  driverId: PlayerSlotId | null;
  color: string;
}

export interface SurvivalWorldState {
  nodes: SurvivalLootNode[];
  consumedChunks: Record<string, number>;
  zombies: SurvivalZombie[];
  car: SurvivalCarState;
  weather: WeatherType;
  weatherTimer: number;
  weatherIntensity: number;
  lightningFlash: number;
  zombieSpawnTimer: number;
  ingredients: Record<SurvivalIngredientId, number>;
  cookedMeals: Record<SurvivalMealId, number>;
  wave: number;
  zombiesDefeated: number;
  lootedCount: number;
  mealsCooked: number;
  mealsEaten: number;
}

export interface SportsState {
  discipline: SportDiscipline;
  p1X: number;
  p1Y: number;
  p2X: number;
  p2Y: number;
  p1SwingTimer: number;
  p2SwingTimer: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  bouncesOnSide: number;
  p1Score: number;
  p2Score: number;
  targetScore: number;
  servingSide: 'p1' | 'p2';
  lastHitter: 'p1' | 'p2' | null;
  rallyCount: number;
  wallFlashTimer: number;
  statusBanner: string | null;
  matchWinner: 'p1' | 'p2' | null;
  pointCooldown: number;
}

export type LibrarianActionType =
  | 'IDLE'
  | 'SEARCH_SHELF'
  | 'SERVE_CUSTOMER'
  | 'TIDY_MESS'
  | 'SCOLD_READER'
  | 'CATCH_THIEF'
  | 'GREET_VISITOR'
  | 'PICKUP_DROPPED'
  | 'LOOT_SURVIVAL'
  | 'COOK_SURVIVAL'
  | 'REST_SHELTER';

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
  dayProgress: number; // 0..1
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
  droppedItems: DroppedItem[];
  survival?: SurvivalWorldState;
  sports?: SportsState;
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
  sportDiscipline?: SportDiscipline;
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
  preferredSport: SportDiscipline;
  joystickMode: 'auto' | 'always' | 'off';
  autoLandscapeMobile: boolean;
}
