import {
  AVATAR_COLORS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BOOK_CATALOG,
  CHARACTER_PROFILES,
  COOKING_MESS_SPOTS,
  COUNTER_INTERACT_POS,
  CUSTOMER_QUEUE_SLOTS,
  DIFFICULTY_CONFIG,
  DINER_CALL_PHRASES,
  DRIVETHRU_INTERACT_POS,
  DRIVETHRU_QUEUE_SLOTS,
  ENTRANCE_POS,
  getStationsForRoom,
  HAIR_COLORS,
  MASAK_COUNTER_INTERACT_POS,
  MASAK_COUNTER_QUEUE_SLOTS,
  MASAK_ENTRANCE_POS,
  MENU_CATALOG,
  MESS_SPAWN_SPOTS,
  NOISE_PHRASES,
  P1_START_POS,
  P2_START_POS,
  READING_SEATS,
  seededRand,
  SHELF_MAP,
  SPORTS_COURT,
  SPORTS_PROFILES,
  SURVIVAL_CAR_START_POS,
  SURVIVAL_CHUNK_SIZE,
  SURVIVAL_INGREDIENTS_META,
  SURVIVAL_MEALS,
  SURVIVAL_P1_START_POS,
  SURVIVAL_P2_START_POS,
  SURVIVAL_SHELTER_POS,
  SURVIVAL_STOVE_POS,
  VEHICLE_COLORS,
  VISITOR_NAMES,
  WEATHER_CYCLE,
  WEATHER_LABELS,
} from './constants.ts';
import type {
  CharacterId,
  Customer,
  DayPhase,
  Difficulty,
  DroppedItem,
  FloatingFeedback,
  GameMode,
  GamePhase,
  GameRoomId,
  GameSnapshot,
  GenreId,
  LibrarianState,
  ParticleBurst,
  PlayerSlotId,
  ShiftStats,
  SportDiscipline,
  SportsState,
  SurvivalIngredientId,
  SurvivalLootNode,
  SurvivalMealId,
  SurvivalWorldState,
  SurvivalZombie,
  WeatherType,
} from './types.ts';

function highScoreKey(room: GameRoomId): string {
  if (room === 'rumah_masak') return 'rumah_masak_high_score_v1';
  if (room === 'survival') return 'rumah_survival_high_score_v1';
  if (room === 'sports') return 'rumah_sports_high_score_v1';
  return 'lentera_pustaka_high_score_v1';
}

function emptyStats(): ShiftStats {
  return {
    booksSold: 0,
    booksTidied: 0,
    readersShushed: 0,
    thievesCaught: 0,
    driveThruServed: 0,
    stolenBooksLost: 0,
    angryCustomers: 0,
  };
}

function loadHighScore(room: GameRoomId): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(highScoreKey(room));
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(room: GameRoomId, score: number) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(highScoreKey(room), String(score));
  } catch {
    // Ignore storage errors
  }
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function createLibrarian(
  id: PlayerSlotId,
  characterId: CharacterId,
  pos: {x: number; y: number},
): LibrarianState {
  return {
    id,
    characterId,
    name: CHARACTER_PROFILES[characterId].displayName,
    x: pos.x,
    y: pos.y,
    facing: 'right',
    isMoving: false,
    walkPhase: 0,
    carriedBooks: [],
    activeTask: null,
    speechBubble: null,
    speechTimer: 0,
    hp: 100,
    maxHp: 100,
    attackCooldown: 0,
    attackAnimTimer: 0,
    insideBase: false,
    drivingCar: false,
  };
}

function computeDayTime(progress: number): {dayPhase: DayPhase; clockLabel: string} {
  // 0.0 -> 08:00, 1.0 -> 22:00 (or full 24h style across outdoor/long_road)
  const p = clamp(progress, 0, 1);
  const totalMinutes = Math.round(7 * 60 + p * 17 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = Math.floor((totalMinutes % 60) / 5) * 5;
  const clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  let dayPhase: DayPhase = 'PAGI';
  if (p >= 0.72) dayPhase = 'MALAM';
  else if (p >= 0.52) dayPhase = 'SORE';
  else if (p >= 0.25) dayPhase = 'SIANG';

  return {dayPhase, clockLabel};
}

export class LibraryGameEngine {
  private state: GameSnapshot;
  private uidCounter = 1;
  private customerSpawnTimer = 4.2;
  private visitorSpawnTimer = 3.0;
  private messSpawnTimer = 11.0;
  private nightAnnounced = false;
  private selectedSportDiscipline: SportDiscipline = 'badminton';
  private sportsVel: Record<PlayerSlotId, {vx: number; vy: number}> = {
    p1: {vx: 0, vy: 0},
    p2: {vx: 0, vy: 0},
  };
  private sportsSwingBuffer: Record<PlayerSlotId, number> = {p1: 0, p2: 0};
  private survivalAutoDayDuration = 96; // seconds per full day loop in Survival
  private manualMoveTargets: Record<PlayerSlotId, {x: number; y: number} | null> = {
    p1: null,
    p2: null,
  };
  private analogMoveByPlayer: Record<PlayerSlotId, {vx: number; vy: number}> = {
    p1: {vx: 0, vy: 0},
    p2: {vx: 0, vy: 0},
  };
  private pressedKeysByPlayer: Record<PlayerSlotId, Set<string>> = {
    p1: new Set<string>(),
    p2: new Set<string>(),
  };

  constructor() {
    this.state = this.createInitialState(
      'rumah_buku',
      'normal',
      'solo',
      'TITLE_MENU',
      'rama',
      'nona',
    );
  }

  private get isMasak(): boolean {
    return this.state.gameRoom === 'rumah_masak';
  }

  private get isSurvival(): boolean {
    return this.state.gameRoom === 'survival';
  }

  private get isSports(): boolean {
    return this.state.gameRoom === 'sports';
  }

  private get entrancePos() {
    return this.isMasak ? MASAK_ENTRANCE_POS : ENTRANCE_POS;
  }

  private get counterPos() {
    return this.isMasak ? MASAK_COUNTER_INTERACT_POS : COUNTER_INTERACT_POS;
  }

  private nextId(prefix: string): string {
    this.uidCounter += 1;
    return `${prefix}-${this.uidCounter}`;
  }

  private createSurvivalWorld(): SurvivalWorldState {
    const starterNodes: SurvivalLootNode[] = [
      {
        id: 'surv-camp-shelter',
        chunkKey: '0,0:shelter',
        kind: 'shelter',
        label: 'Shelter Istirahat',
        x: SURVIVAL_SHELTER_POS.x,
        y: SURVIVAL_SHELTER_POS.y,
        interactX: SURVIVAL_SHELTER_POS.x,
        interactY: SURVIVAL_SHELTER_POS.y + 46,
        cooldown: 0,
        maxCooldown: 0,
      },
      {
        id: 'surv-camp-stove',
        chunkKey: '0,0:stove',
        kind: 'stove',
        label: 'Kompor Masak',
        x: SURVIVAL_STOVE_POS.x,
        y: SURVIVAL_STOVE_POS.y,
        interactX: SURVIVAL_STOVE_POS.x,
        interactY: SURVIVAL_STOVE_POS.y + 44,
        cooldown: 0,
        maxCooldown: 0,
      },
      {
        id: 'surv-camp-crate',
        chunkKey: '0,0:crate',
        kind: 'crate',
        label: 'Kotak Ransum',
        x: -175,
        y: 95,
        interactX: -175,
        interactY: 128,
        cooldown: 0,
        maxCooldown: 30,
      },
      {
        id: 'surv-camp-bush',
        chunkKey: '0,0:bush',
        kind: 'bush',
        label: 'Kebun Berri & Sayur',
        x: 215,
        y: -115,
        interactX: 215,
        interactY: -80,
        cooldown: 0,
        maxCooldown: 28,
      },
    ];

    return {
      nodes: starterNodes,
      consumedChunks: {},
      zombies: [],
      car: {
        x: SURVIVAL_CAR_START_POS.x,
        y: SURVIVAL_CAR_START_POS.y,
        angle: 0,
        speed: 0,
        driverId: null,
        color: '#b45309',
      },
      weather: 'CERAH',
      weatherTimer: 32,
      weatherIntensity: 0,
      lightningFlash: 0,
      zombieSpawnTimer: 4.5,
      ingredients: {
        beras: 2,
        daging: 1,
        sayur: 2,
        air: 2,
        buah: 1,
      },
      cookedMeals: {
        nasi_goreng: 1,
        sup_daging: 0,
        sate_bakar: 0,
        jus_segar: 1,
      },
      wave: 1,
      zombiesDefeated: 0,
      lootedCount: 0,
      mealsCooked: 0,
      mealsEaten: 0,
    };
  }

  private createSportsState(discipline: SportDiscipline): SportsState {
    const spec = SPORTS_PROFILES[discipline];
    return {
      discipline,
      p1X: SPORTS_COURT.centerX,
      p1Y: 472,
      p2X: SPORTS_COURT.centerX,
      p2Y: 148,
      p1SwingTimer: 0,
      p2SwingTimer: 0,
      ballX: SPORTS_COURT.centerX,
      ballY: 446,
      ballZ: 30,
      ballVx: 0,
      ballVy: 0,
      ballVz: 0,
      bouncesOnSide: 0,
      p1Score: 0,
      p2Score: 0,
      targetScore: spec.targetScore,
      servingSide: 'p1',
      lastHitter: null,
      rallyCount: 0,
      wallFlashTimer: 0,
      statusBanner: 'Tekan Aksi / Spasi untuk Servis!',
      matchWinner: null,
      pointCooldown: 0.4,
    };
  }

  private createInitialState(
    gameRoom: GameRoomId,
    difficulty: Difficulty,
    mode: GameMode,
    phase: GamePhase,
    p1Char: CharacterId,
    p2Char: CharacterId,
    sportDiscipline?: SportDiscipline,
  ): GameSnapshot {
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const p1Pos =
      gameRoom === 'survival'
        ? SURVIVAL_P1_START_POS
        : gameRoom === 'sports'
          ? {x: SPORTS_COURT.centerX, y: 472}
          : P1_START_POS;
    const p2Pos =
      gameRoom === 'survival'
        ? SURVIVAL_P2_START_POS
        : gameRoom === 'sports'
          ? {x: SPORTS_COURT.centerX, y: 148}
          : P2_START_POS;
    const players: LibrarianState[] = [createLibrarian('p1', p1Char, p1Pos)];
    if (mode !== 'solo') {
      players.push(createLibrarian('p2', p2Char, p2Pos));
    }
    const {dayPhase, clockLabel} = computeDayTime(0);
    const shiftDuration =
      gameRoom === 'survival'
        ? this.survivalAutoDayDuration
        : gameRoom === 'sports'
          ? 9999
          : cfg.shiftDuration;

    const sport = sportDiscipline ?? this.selectedSportDiscipline;

    return {
      phase,
      gameRoom,
      mode,
      difficulty,
      shift: 1,
      timeRemaining: shiftDuration,
      shiftDuration,
      dayProgress: 0,
      dayPhase,
      clockLabel,
      score: 0,
      highScore: loadHighScore(gameRoom),
      combo: 1,
      comboTimer: 0,
      reputation: 5,
      maxReputation: 5,
      quietness: 100,
      orderliness: 100,
      highlightedShelfId: null,
      players,
      customers: [],
      visitors: [],
      messPiles: [],
      droppedItems: [],
      survival: gameRoom === 'survival' ? this.createSurvivalWorld() : undefined,
      sports: gameRoom === 'sports' ? this.createSportsState(sport) : undefined,
      feedbacks: [],
      particleBursts: [],
      stats: emptyStats(),
      totalStats: emptyStats(),
      lastIncident: null,
    };
  }

  public getSnapshot(): GameSnapshot {
    return {
      ...this.state,
      players: this.state.players.map((p) => ({
        ...p,
        carriedBooks: [...p.carriedBooks],
        activeTask: p.activeTask ? {...p.activeTask} : null,
      })),
      customers: this.state.customers.map((c) => ({...c})),
      visitors: this.state.visitors.map((v) => ({...v})),
      messPiles: this.state.messPiles.map((m) => ({...m})),
      droppedItems: this.state.droppedItems.map((d) => ({...d, item: {...d.item}})),
      survival: this.state.survival
        ? {
            nodes: this.state.survival.nodes.map((n) => ({...n})),
            consumedChunks: {...this.state.survival.consumedChunks},
            zombies: this.state.survival.zombies.map((z) => ({...z})),
            car: {...this.state.survival.car},
            weather: this.state.survival.weather,
            weatherTimer: this.state.survival.weatherTimer,
            weatherIntensity: this.state.survival.weatherIntensity,
            lightningFlash: this.state.survival.lightningFlash,
            zombieSpawnTimer: this.state.survival.zombieSpawnTimer,
            ingredients: {...this.state.survival.ingredients},
            cookedMeals: {...this.state.survival.cookedMeals},
            wave: this.state.survival.wave,
            zombiesDefeated: this.state.survival.zombiesDefeated,
            lootedCount: this.state.survival.lootedCount,
            mealsCooked: this.state.survival.mealsCooked,
            mealsEaten: this.state.survival.mealsEaten,
          }
        : undefined,
      sports: this.state.sports ? {...this.state.sports} : undefined,
      feedbacks: [...this.state.feedbacks],
      particleBursts: [...this.state.particleBursts],
      stats: {...this.state.stats},
      totalStats: {...this.state.totalStats},
    };
  }

  public setGameRoom(gameRoom: GameRoomId) {
    this.state.gameRoom = gameRoom;
    this.state.highScore = loadHighScore(gameRoom);
    this.state.survival = gameRoom === 'survival' ? this.createSurvivalWorld() : undefined;
    this.state.sports =
      gameRoom === 'sports' ? this.createSportsState(this.selectedSportDiscipline) : undefined;
  }

  public setSportDiscipline(discipline: SportDiscipline) {
    this.selectedSportDiscipline = discipline;
    if (this.state.gameRoom === 'sports') {
      this.state.sports = this.createSportsState(discipline);
    }
  }

  public setDifficulty(difficulty: Difficulty) {
    this.state.difficulty = difficulty;
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const dur = this.isSurvival
      ? this.survivalAutoDayDuration
      : this.isSports
        ? 9999
        : cfg.shiftDuration;
    this.state.shiftDuration = dur;
    this.state.timeRemaining = dur;
  }

  public startNewGame(options?: {
    gameRoom?: GameRoomId;
    difficulty?: Difficulty;
    mode?: GameMode;
    p1Character?: CharacterId;
    p2Character?: CharacterId;
    sportDiscipline?: SportDiscipline;
  }) {
    const room = options?.gameRoom ?? this.state.gameRoom ?? 'rumah_buku';
    const diff = options?.difficulty ?? this.state.difficulty;
    const mode = options?.mode ?? this.state.mode;
    const p1Char = options?.p1Character ?? this.state.players[0]?.characterId ?? 'rama';
    const p2Char = options?.p2Character ?? this.state.players[1]?.characterId ?? 'nona';
    if (options?.sportDiscipline) {
      this.selectedSportDiscipline = options.sportDiscipline;
    }

    this.state = this.createInitialState(
      room,
      diff,
      mode,
      'PLAYING',
      p1Char,
      p2Char,
      this.selectedSportDiscipline,
    );
    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.sportsVel = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.sportsSwingBuffer = {p1: 0, p2: 0};
    this.nightAnnounced = false;

    this.customerSpawnTimer = 3.4;
    this.visitorSpawnTimer = 2.6;
    this.messSpawnTimer = 11.5;

    this.state.players[0].speechBubble =
      room === 'survival'
        ? 'Loot makanan, masak, & jaga nyawa!'
        : room === 'sports'
          ? `Ayo main ${SPORTS_PROFILES[this.selectedSportDiscipline].name}!`
          : room === 'rumah_masak'
            ? 'Selamat pagi! Dapur & Drive-Thru dibuka.'
            : 'Selamat pagi! Perpustakaan dibuka.';
    this.state.players[0].speechTimer = 2.6;
    if (room === 'rumah_buku' || room === 'rumah_masak') {
      this.spawnVisitor('READER');
    }
    if (room === 'rumah_masak') {
      this.spawnCustomer('drivethru');
    }
    if (room === 'survival' && this.state.survival) {
      this.syncSurvivalChunksAroundPlayers();
      this.spawnSurvivalZombie();
      this.spawnSurvivalZombie();
    }
  }

  public startNextShift() {
    const nextShift = this.state.shift + 1;
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const duration = this.isSurvival
      ? this.survivalAutoDayDuration
      : this.isSports
        ? 9999
        : cfg.shiftDuration + Math.min(25, (nextShift - 1) * 5);
    const p1Char = this.state.players[0]?.characterId ?? 'rama';
    const p2Char = this.state.players[1]?.characterId ?? 'nona';

    this.state.phase = 'PLAYING';
    this.state.shift = nextShift;
    this.state.shiftDuration = duration;
    this.state.timeRemaining = duration;
    this.state.dayProgress = 0;
    const dtInfo = computeDayTime(0);
    this.state.dayPhase = dtInfo.dayPhase;
    this.state.clockLabel = dtInfo.clockLabel;
    this.state.reputation = Math.min(this.state.maxReputation, this.state.reputation + 1);
    this.state.combo = 1;
    this.state.comboTimer = 0;
    this.state.stats = emptyStats();
    this.state.customers = [];
    this.state.visitors = [];
    this.state.messPiles = [];
    this.state.droppedItems = [];
    this.state.feedbacks = [];
    this.state.particleBursts = [];
    this.state.highlightedShelfId = null;
    this.nightAnnounced = false;

    const p1Pos = this.isSurvival
      ? SURVIVAL_P1_START_POS
      : this.isSports
        ? {x: SPORTS_COURT.centerX, y: 472}
        : P1_START_POS;
    const p2Pos = this.isSurvival
      ? SURVIVAL_P2_START_POS
      : this.isSports
        ? {x: SPORTS_COURT.centerX, y: 148}
        : P2_START_POS;
    this.state.players = [createLibrarian('p1', p1Char, p1Pos)];
    if (this.state.mode !== 'solo') {
      this.state.players.push(createLibrarian('p2', p2Char, p2Pos));
    }
    this.state.players[0].speechBubble = this.isSurvival
      ? `Hari Survival #${nextShift}!`
      : this.isSports
        ? 'Babak Baru!'
        : `Shift ${nextShift} dimulai!`;
    this.state.players[0].speechTimer = 2.0;

    if (this.isSports) {
      this.state.sports = this.createSportsState(this.selectedSportDiscipline);
    }

    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.customerSpawnTimer = 3.2;
    this.visitorSpawnTimer = 2.4;
    this.messSpawnTimer = 10.0;
    if (this.state.gameRoom === 'rumah_buku' || this.isMasak) {
      this.spawnVisitor('READER');
    }
    if (this.isMasak) {
      this.spawnCustomer('drivethru');
    }
  }

  public togglePause() {
    if (this.state.phase === 'PLAYING') {
      this.state.phase = 'PAUSED';
    } else if (this.state.phase === 'PAUSED') {
      this.state.phase = 'PLAYING';
    }
  }

  public returnToMenu() {
    const p1Char = this.state.players[0]?.characterId ?? 'rama';
    const p2Char = this.state.players[1]?.characterId ?? 'nona';
    this.state = this.createInitialState(
      this.state.gameRoom,
      this.state.difficulty,
      'solo',
      'TITLE_MENU',
      p1Char,
      p2Char,
    );
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.sportsVel = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.sportsSwingBuffer = {p1: 0, p2: 0};
  }

  private getPlayer(playerId: PlayerSlotId): LibrarianState | undefined {
    return this.state.players.find((p) => p.id === playerId) ?? this.state.players[0];
  }

  public highlightStation(stationId: GenreId | null) {
    this.state.highlightedShelfId = stationId;
  }

  public setKeyState(playerId: PlayerSlotId, key: string, isDown: boolean) {
    const player = this.getPlayer(playerId);
    if (!player) return;
    const normalized = key.toLowerCase();
    const set = this.pressedKeysByPlayer[player.id];
    if (isDown) {
      set.add(normalized);
    } else {
      set.delete(normalized);
    }
  }

  public setAnalogMove(playerId: PlayerSlotId, vx: number, vy: number) {
    const player = this.getPlayer(playerId);
    if (!player) return;
    this.analogMoveByPlayer[player.id] = {
      vx: clamp(vx, -1, 1),
      vy: clamp(vy, -1, 1),
    };
  }

  public clearAllKeys() {
    this.pressedKeysByPlayer.p1.clear();
    this.pressedKeysByPlayer.p2.clear();
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
  }

  public dropCarriedItem(playerId: PlayerSlotId, bookId: string, itemIdx?: number) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const idx =
      itemIdx !== undefined && itemIdx >= 0 && itemIdx < lib.carriedBooks.length
        ? itemIdx
        : lib.carriedBooks.findIndex((b) => b.id === bookId);
    if (idx < 0) return;

    const [removed] = lib.carriedBooks.splice(idx, 1);
    const dropPos = this.clampPlayerPos(
      lib.x + (lib.facing === 'right' ? 22 : -22),
      lib.y + 14,
    );
    const shelf = SHELF_MAP[removed.genre];
    const dropped: DroppedItem = {
      id: this.nextId('drop'),
      item: {...removed},
      x: dropPos.x,
      y: dropPos.y,
      color: shelf?.color ?? '#92400e',
    };
    this.state.droppedItems.push(dropped);
    this.setLibrarianSpeech(lib, `Drop: ${removed.title}`, 1.2);
    this.addFeedback(dropPos.x, dropPos.y - 26, `Drop: ${removed.title}`, 'neutral');
    this.addParticleBurst(dropPos.x, dropPos.y, 'pickup');
  }

  public discardCarriedItem(playerId: PlayerSlotId, bookId: string, itemIdx?: number) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const idx =
      itemIdx !== undefined && itemIdx >= 0 && itemIdx < lib.carriedBooks.length
        ? itemIdx
        : lib.carriedBooks.findIndex((b) => b.id === bookId);
    if (idx < 0) return;

    const [removed] = lib.carriedBooks.splice(idx, 1);
    this.setLibrarianSpeech(lib, `Dibuang: ${removed.title}`, 1.2);
    this.addFeedback(lib.x, lib.y - 36, `Dibuang: ${removed.title}`, 'warning');
    this.addParticleBurst(lib.x, lib.y, 'tidy');
  }

  public dropCarriedBook(playerId: PlayerSlotId, bookId: string) {
    this.dropCarriedItem(playerId, bookId);
  }

  public handleDroppedItemClick(playerId: PlayerSlotId, droppedId: string) {
    if (this.state.phase !== 'PLAYING' || this.isSports) return;
    const lib = this.getPlayer(playerId);
    const dropped = this.state.droppedItems.find((d) => d.id === droppedId);
    if (!lib || !dropped || lib.insideBase || lib.drivingCar) return;
    if (lib.carriedBooks.length >= 2) {
      this.setLibrarianSpeech(lib, 'Tangan penuh (maks 2)!', 1.5);
      this.addFeedback(lib.x, lib.y - 34, 'Drop / Buang dulu!', 'warning');
      return;
    }
    this.manualMoveTargets[lib.id] = null;
    lib.activeTask = {
      type: 'PICKUP_DROPPED',
      targetId: dropped.id,
      targetX: dropped.x,
      targetY: dropped.y,
      duration: 0.16,
      elapsed: 0,
      label: `Mengambil ${dropped.item.title}`,
    };
  }

  // ---- INFINITE SURVIVAL: LOOTING, COOKING, EATING, SHELTER REST, CAR & ZOMBIES ----

  public toggleEnterBase(playerId: PlayerSlotId, enter?: boolean) {
    if (!this.isSurvival || !this.state.survival) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    const wantEnter = enter !== undefined ? enter : !lib.insideBase;
    if (wantEnter) {
      if (lib.drivingCar) {
        this.toggleSurvivalCar(playerId);
      }
      lib.activeTask = null;
      this.manualMoveTargets[lib.id] = null;
      lib.insideBase = true;
      this.setLibrarianSpeech(lib, 'Masuk Shelter Aman', 1.4);
    } else {
      lib.insideBase = false;
      this.setLibrarianSpeech(lib, 'Keluar ke Map Infinity', 1.2);
    }
  }

  public restInBase(playerId: PlayerSlotId) {
    if (!this.isSurvival || !this.state.survival) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const healed = Math.min(lib.maxHp - lib.hp, 45);
    lib.hp = Math.min(lib.maxHp, lib.hp + 45);
    this.addFeedback(lib.x, lib.y - 38, healed > 0 ? `+${healed} HP Istirahat!` : 'Nyawa Penuh!', 'positive');
    this.setLibrarianSpeech(lib, 'Istirahat segar kembali!', 1.6);
  }

  public cookSurvivalMeal(playerId: PlayerSlotId, mealId: SurvivalMealId): boolean {
    if (!this.isSurvival || !this.state.survival) return false;
    const lib = this.getPlayer(playerId);
    const surv = this.state.survival;
    const recipe = SURVIVAL_MEALS[mealId];
    if (!lib || !recipe) return false;

    const entries = Object.entries(recipe.cost) as Array<[SurvivalIngredientId, number]>;
    const canCook = entries.every(([ing, amt]) => (surv.ingredients[ing] ?? 0) >= amt);
    if (!canCook) {
      this.addFeedback(lib.x, lib.y - 36, 'Bahan Makanan Belum Cukup!', 'warning');
      return false;
    }

    for (const [ing, amt] of entries) {
      surv.ingredients[ing] = Math.max(0, surv.ingredients[ing] - amt);
    }
    surv.cookedMeals[mealId] = (surv.cookedMeals[mealId] ?? 0) + 1;
    surv.mealsCooked += 1;
    this.addScore(150);
    this.setLibrarianSpeech(lib, `Masak: ${recipe.name}!`, 1.7);
    this.addFeedback(lib.x, lib.y - 42, `+150 Masak ${recipe.name}`, 'positive');
    this.addParticleBurst(lib.x, lib.y, 'sale');
    return true;
  }

  public eatSurvivalMeal(playerId: PlayerSlotId, mealOrSnack: SurvivalMealId | 'snack'): boolean {
    if (!this.isSurvival || !this.state.survival) return false;
    const lib = this.getPlayer(playerId);
    const surv = this.state.survival;
    if (!lib) return false;

    if (mealOrSnack === 'snack') {
      const snackOrder: SurvivalIngredientId[] = ['buah', 'air', 'sayur', 'daging', 'beras'];
      const picked = snackOrder.find((k) => (surv.ingredients[k] ?? 0) > 0);
      if (!picked) {
        this.addFeedback(lib.x, lib.y - 36, 'Tidak ada stok bahan makanan!', 'warning');
        return false;
      }
      surv.ingredients[picked] -= 1;
      const meta = SURVIVAL_INGREDIENTS_META[picked];
      const healed = Math.min(lib.maxHp - lib.hp, meta.snackHp);
      lib.hp = Math.min(lib.maxHp, lib.hp + meta.snackHp);
      surv.mealsEaten += 1;
      this.addFeedback(
        lib.x,
        lib.y - 38,
        healed > 0 ? `+${healed} HP (${meta.short})` : `Makan ${meta.short}!`,
        'positive',
      );
      this.setLibrarianSpeech(lib, `Makan ${meta.short} +${meta.snackHp} HP`, 1.4);
      return true;
    }

    const recipe = SURVIVAL_MEALS[mealOrSnack];
    if (!recipe || (surv.cookedMeals[mealOrSnack] ?? 0) <= 0) {
      this.addFeedback(lib.x, lib.y - 36, 'Masak menu ini dulu!', 'warning');
      return false;
    }
    surv.cookedMeals[mealOrSnack] -= 1;
    surv.mealsEaten += 1;
    const healed = Math.min(lib.maxHp - lib.hp, recipe.healHp);
    lib.hp = Math.min(lib.maxHp, lib.hp + recipe.healHp);
    this.addScore(65);
    this.addFeedback(
      lib.x,
      lib.y - 40,
      healed > 0 ? `+${healed} HP (${recipe.name})` : `Kenyang: ${recipe.name}`,
      'positive',
    );
    this.setLibrarianSpeech(lib, `Nikmat! +${recipe.healHp} HP`, 1.6);
    this.addParticleBurst(lib.x, lib.y - 10, 'sale');
    return true;
  }

  public toggleSurvivalCar(playerId: PlayerSlotId) {
    if (!this.isSurvival || !this.state.survival) return;
    const surv = this.state.survival;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    if (lib.drivingCar) {
      lib.drivingCar = false;
      if (surv.car.driverId === lib.id) {
        surv.car.driverId = null;
        surv.car.speed = 0;
      }
      lib.x = surv.car.x - 42;
      lib.y = surv.car.y + 42;
      this.setLibrarianSpeech(lib, 'Turun dari Mobil', 1.3);
      return;
    }

    if (surv.car.driverId !== null) {
      this.setLibrarianSpeech(lib, 'Mobil sedang dikemudikan!', 1.4);
      return;
    }

    if (dist(lib.x, lib.y, surv.car.x, surv.car.y) > 210) {
      // Allow quick summon if very far? Keep natural walk/drive check with generous 210px range
      this.setLibrarianSpeech(lib, 'Dekati Mobil dulu!', 1.4);
      return;
    }

    lib.insideBase = false;
    lib.activeTask = null;
    this.manualMoveTargets[lib.id] = null;
    lib.drivingCar = true;
    surv.car.driverId = lib.id;
    lib.x = surv.car.x;
    lib.y = surv.car.y;
    this.setLibrarianSpeech(lib, 'Jelajah Map Infinity!', 1.6);
    this.addFeedback(surv.car.x, surv.car.y - 44, 'Mengemudi Mobil!', 'positive');
  }

  public attackZombie(playerId: PlayerSlotId, zombieId?: string): boolean {
    if (!this.isSurvival || !this.state.survival) return false;
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase || lib.attackCooldown > 0) return false;

    const surv = this.state.survival;
    const range = 94;
    const target = zombieId
      ? surv.zombies.find((z) => z.id === zombieId)
      : surv.zombies
          .filter((z) => dist(lib.x, lib.y, z.x, z.y) <= range)
          .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];

    if (!target) return false;
    const d = dist(lib.x, lib.y, target.x, target.y);
    if (d > range + 16) return false;

    lib.facing = target.x < lib.x ? 'left' : 'right';
    lib.attackCooldown = 0.36;
    lib.attackAnimTimer = 0.24;

    this.damageSurvivalZombie(target, 36, 56, lib.x, lib.y, lib);
    return true;
  }

  private damageSurvivalZombie(
    z: SurvivalZombie,
    damage: number,
    knockback: number,
    srcX: number,
    srcY: number,
    attacker?: LibrarianState,
  ) {
    if (!this.state.survival) return;
    z.hp -= damage;
    z.hitFlash = 0.22;
    const d = Math.max(1, dist(srcX, srcY, z.x, z.y));
    z.x += ((z.x - srcX) / d) * knockback;
    z.y += ((z.y - srcY) / d) * knockback;

    this.addParticleBurst(z.x, z.y - 8, 'catch');
    this.addFeedback(z.x, z.y - 34, `-${damage} HP`, 'warning');

    if (z.hp <= 0) {
      this.state.survival.zombies = this.state.survival.zombies.filter((item) => item.id !== z.id);
      this.state.survival.zombiesDefeated += 1;
      this.bumpCombo();
      const pts = Math.round((z.kind === 'brute' ? 220 : 135) * this.comboBonusMultiplier());
      this.addScore(pts);

      const roll = Math.random();
      if (roll < 0.35) {
        this.state.survival.ingredients.daging += 1;
        this.addFeedback(z.x, z.y - 44, `+${pts} +1 Daging!`, 'positive');
      } else if (roll < 0.68) {
        this.state.survival.ingredients.air += 1;
        this.addFeedback(z.x, z.y - 44, `+${pts} +1 Air!`, 'positive');
      } else {
        this.state.survival.ingredients.beras += 1;
        this.addFeedback(z.x, z.y - 44, `+${pts} +1 Beras!`, 'positive');
      }
      if (attacker) {
        this.setLibrarianSpeech(attacker, 'Zombie Kalah!', 1.1);
      }
    }
  }

  private clampPlayerPos(x: number, y: number): {x: number; y: number} {
    if (this.isSurvival) {
      // Infinite unbounded survival map!
      return {x, y};
    }
    if (this.isSports) {
      return {
        x: clamp(x, SPORTS_COURT.left - 18, SPORTS_COURT.right + 18),
        y: clamp(y, SPORTS_COURT.netY + 22, SPORTS_COURT.bottom + 14),
      };
    }
    const maxY = this.isMasak && x > 520 ? 485 : 558;
    return {
      x: clamp(x, 122, 878),
      y: clamp(y, 120, maxY),
    };
  }

  public handleFloorClick(playerId: PlayerSlotId, x: number, y: number) {
    if (this.state.phase !== 'PLAYING') return;
    if (this.isSports) {
      this.triggerNearestInteraction(playerId);
      return;
    }
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase) return;
    lib.activeTask = null;
    this.manualMoveTargets[lib.id] = this.clampPlayerPos(x, y);
  }

  public handleShelfClick(playerId: PlayerSlotId, shelfId: GenreId) {
    if (this.state.phase !== 'PLAYING' || this.isSurvival || this.isSports) return;
    const lib = this.getPlayer(playerId);
    const shelf = SHELF_MAP[shelfId];
    if (!lib || !shelf || lib.insideBase) return;

    this.manualMoveTargets[lib.id] = null;
    const hasMessNearShelf = this.state.messPiles.some((m) => m.shelfId === shelfId);
    const searchDuration = hasMessNearShelf ? 0.85 : 0.42;

    lib.activeTask = {
      type: 'SEARCH_SHELF',
      targetId: shelfId,
      targetX: shelf.interactX,
      targetY: shelf.interactY,
      duration: searchDuration,
      elapsed: 0,
      label: this.isMasak ? `Menyiapkan ${shelf.shortLabel}` : `Mencari di ${shelf.shortLabel}`,
    };
  }

  public handleCounterOrCustomerClick(playerId: PlayerSlotId, customerId?: string) {
    if (this.state.phase !== 'PLAYING' || this.isSurvival || this.isSports) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    this.manualMoveTargets[lib.id] = null;

    const waitingCustomers = this.state.customers.filter((c) => c.state === 'WAITING');
    const explicitTarget = customerId
      ? waitingCustomers.find((c) => c.id === customerId)
      : undefined;

    const isDriveThruTarget =
      customerId === 'drivethru-window' ||
      explicitTarget?.channel === 'drivethru' ||
      (!explicitTarget &&
        this.isMasak &&
        dist(lib.x, lib.y, DRIVETHRU_INTERACT_POS.x, DRIVETHRU_INTERACT_POS.y) <
          dist(lib.x, lib.y, this.counterPos.x, this.counterPos.y));

    const channelFilter = isDriveThruTarget ? 'drivethru' : 'counter';
    const channelCustomers = this.isMasak
      ? waitingCustomers.filter((c) => (c.channel ?? 'counter') === channelFilter)
      : waitingCustomers;

    const targetCustomer = explicitTarget ?? channelCustomers[0] ?? waitingCustomers[0];
    const servePos = isDriveThruTarget ? DRIVETHRU_INTERACT_POS : this.counterPos;

    if (!targetCustomer) {
      this.manualMoveTargets[lib.id] = {...servePos};
      return;
    }

    const carriesWanted = lib.carriedBooks.some((b) =>
      (channelCustomers.length ? channelCustomers : waitingCustomers).some(
        (c) => c.wantedBook.id === b.id,
      ),
    );

    if (!carriesWanted && targetCustomer) {
      this.state.highlightedShelfId = targetCustomer.wantedBook.genre;
      const shelf = SHELF_MAP[targetCustomer.wantedBook.genre];
      this.setLibrarianSpeech(
        lib,
        this.isMasak ? `Masak di ${shelf.label}` : `Ambil di ${shelf.label}`,
        2.1,
      );
      this.addFeedback(
        targetCustomer.x,
        targetCustomer.y - 42,
        `Butuh: ${targetCustomer.wantedBook.title}`,
        'neutral',
      );
      return;
    }

    lib.activeTask = {
      type: 'SERVE_CUSTOMER',
      targetId: targetCustomer.id,
      targetX: servePos.x,
      targetY: servePos.y,
      duration: 0.25,
      elapsed: 0,
      label: isDriveThruTarget ? 'Menyerahkan Drive-Thru' : 'Melayani Pembeli',
    };
  }

  public handleMessClick(playerId: PlayerSlotId, messId: string) {
    if (this.state.phase !== 'PLAYING' || this.isSurvival || this.isSports) return;
    const lib = this.getPlayer(playerId);
    const mess = this.state.messPiles.find((m) => m.id === messId);
    if (!lib || !mess) return;
    this.manualMoveTargets[lib.id] = null;
    lib.activeTask = {
      type: 'TIDY_MESS',
      targetId: mess.id,
      targetX: mess.x,
      targetY: mess.y,
      duration: 0.45,
      elapsed: 0,
      label: this.isMasak ? 'Membersihkan Meja' : 'Merapikan Buku',
    };
  }

  public handleVisitorClick(playerId: PlayerSlotId, visitorId: string) {
    if (this.state.phase !== 'PLAYING' || this.isSports) return;
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase) return;

    if (this.isSurvival && this.state.survival) {
      if (visitorId === 'survival-car') {
        if (dist(lib.x, lib.y, this.state.survival.car.x, this.state.survival.car.y) < 195) {
          this.toggleSurvivalCar(lib.id);
        } else {
          this.manualMoveTargets[lib.id] = {
            x: this.state.survival.car.x,
            y: this.state.survival.car.y,
          };
          this.setLibrarianSpeech(lib, 'Menuju Mobil...', 1.2);
        }
        return;
      }

      const zomb = this.state.survival.zombies.find((z) => z.id === visitorId);
      if (zomb) {
        if (lib.drivingCar) return;
        if (dist(lib.x, lib.y, zomb.x, zomb.y) <= 108) {
          this.attackZombie(lib.id, zomb.id);
        } else {
          this.manualMoveTargets[lib.id] = {x: zomb.x, y: zomb.y};
          this.setLibrarianSpeech(lib, 'Serang Zombie!', 1.2);
        }
        return;
      }
      return;
    }

    const visitor = this.state.visitors.find((v) => v.id === visitorId);
    if (!visitor) return;

    this.manualMoveTargets[lib.id] = null;

    if (visitor.state === 'NOISY') {
      lib.activeTask = {
        type: 'SCOLD_READER',
        targetId: visitor.id,
        targetX: visitor.x,
        targetY: visitor.y + 38,
        duration: 0.22,
        elapsed: 0,
        label: this.isMasak ? 'Melayani Tamu Meja' : 'Menegur Pembaca Berisik',
      };
      return;
    }

    if (
      !this.isMasak &&
      visitor.role === 'THIEF' &&
      (visitor.state === 'SUSPICIOUS' || visitor.state === 'ESCAPING')
    ) {
      lib.activeTask = {
        type: 'CATCH_THIEF',
        targetId: visitor.id,
        targetX: visitor.x,
        targetY: visitor.y,
        duration: 0.16,
        elapsed: 0,
        label: 'Mencegat Pencuri!',
      };
      return;
    }

    lib.activeTask = {
      type: 'GREET_VISITOR',
      targetId: visitor.id,
      targetX: visitor.x,
      targetY: clamp(visitor.y + 36, 120, 550),
      duration: 0.14,
      elapsed: 0,
      label: this.isMasak ? 'Menyapa Tamu' : 'Menyapa Pengunjung',
    };
  }

  public handleSurvivalNodeClick(playerId: PlayerSlotId, nodeId: string) {
    if (this.state.phase !== 'PLAYING' || !this.isSurvival || !this.state.survival) return;
    const lib = this.getPlayer(playerId);
    const node = this.state.survival.nodes.find((n) => n.id === nodeId);
    if (!lib || !node || lib.drivingCar) return;
    this.manualMoveTargets[lib.id] = null;

    if (node.cooldown > 0) {
      this.setLibrarianSpeech(lib, 'Kosong, cari titik lain...', 1.2);
      return;
    }

    if (node.kind === 'shelter') {
      lib.activeTask = {
        type: 'REST_SHELTER',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.2,
        elapsed: 0,
        label: 'Masuk Shelter Istirahat',
      };
    } else if (node.kind === 'stove') {
      lib.activeTask = {
        type: 'COOK_SURVIVAL',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.52,
        elapsed: 0,
        label: 'Memasak Bahan Makanan',
      };
    } else {
      lib.activeTask = {
        type: 'LOOT_SURVIVAL',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.36,
        elapsed: 0,
        label: `Looting ${node.label}`,
      };
    }
  }

  public triggerNearestInteraction(playerId: PlayerSlotId) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    if (this.isSports && this.state.sports) {
      this.swingSportsRacket(playerId);
      return;
    }

    if (this.isSurvival && this.state.survival) {
      if (lib.drivingCar) {
        this.toggleSurvivalCar(lib.id);
        return;
      }

      if (lib.insideBase) {
        this.toggleEnterBase(lib.id, false);
        return;
      }

      const nearZombie = this.state.survival.zombies
        .filter((z) => dist(lib.x, lib.y, z.x, z.y) <= 108)
        .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];

      if (nearZombie) {
        this.attackZombie(lib.id, nearZombie.id);
        return;
      }

      if (
        this.state.survival.car.driverId === null &&
        dist(lib.x, lib.y, this.state.survival.car.x, this.state.survival.car.y) < 145
      ) {
        this.toggleSurvivalCar(lib.id);
        return;
      }

      const nearNode = this.state.survival.nodes
        .filter((n) => n.cooldown <= 0 && dist(lib.x, lib.y, n.interactX, n.interactY) < 165)
        .sort(
          (a, b) =>
            dist(lib.x, lib.y, a.interactX, a.interactY) -
            dist(lib.x, lib.y, b.interactX, b.interactY),
        )[0];

      if (nearNode) {
        this.handleSurvivalNodeClick(lib.id, nearNode.id);
      }
      return;
    }

    if (!this.isMasak) {
      const escapingThief = this.state.visitors.find(
        (v) =>
          v.role === 'THIEF' &&
          (v.state === 'ESCAPING' || v.state === 'SUSPICIOUS') &&
          dist(lib.x, lib.y, v.x, v.y) < 165,
      );
      if (escapingThief) {
        this.handleVisitorClick(lib.id, escapingThief.id);
        return;
      }
    }

    const noisyReader = this.state.visitors.find(
      (v) => v.state === 'NOISY' && dist(lib.x, lib.y, v.x, v.y) < 155,
    );
    if (noisyReader) {
      this.handleVisitorClick(lib.id, noisyReader.id);
      return;
    }

    const nearMess = this.state.messPiles.find((m) => dist(lib.x, lib.y, m.x, m.y) < 130);
    if (nearMess) {
      this.handleMessClick(lib.id, nearMess.id);
      return;
    }

    if (this.isMasak && dist(lib.x, lib.y, DRIVETHRU_INTERACT_POS.x, DRIVETHRU_INTERACT_POS.y) < 140) {
      const dtCust = this.state.customers.find(
        (c) => c.state === 'WAITING' && c.channel === 'drivethru',
      );
      this.handleCounterOrCustomerClick(lib.id, dtCust?.id);
      return;
    }

    if (dist(lib.x, lib.y, this.counterPos.x, this.counterPos.y) < 135) {
      const counterCust = this.state.customers.find(
        (c) => c.state === 'WAITING' && (c.channel ?? 'counter') === 'counter',
      );
      this.handleCounterOrCustomerClick(lib.id, counterCust?.id);
      return;
    }

    if (lib.carriedBooks.length < 2) {
      const nearDropped = this.state.droppedItems
        .filter((d) => dist(lib.x, lib.y, d.x, d.y) < 105)
        .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];
      if (nearDropped) {
        this.handleDroppedItemClick(lib.id, nearDropped.id);
        return;
      }
    }

    const activeStations = getStationsForRoom(this.state.gameRoom);
    const nearStation = activeStations.find((s) => dist(lib.x, lib.y, s.interactX, s.interactY) < 130);
    if (nearStation) {
      this.handleShelfClick(lib.id, nearStation.id);
    }
  }

  public tick(dtRaw: number) {
    if (this.state.phase !== 'PLAYING') return;
    const dt = Math.min(dtRaw, 0.1);
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];

    if (this.isSurvival && this.state.survival) {
      this.tickSurvival(dt);
      return;
    }

    if (this.isSports && this.state.sports) {
      this.tickSports(dt);
      return;
    }

    // 1. Shift Timer & Day/Night Cycle for Rumah Buku & Rumah Masak
    this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
    const progress = clamp(
      1 - this.state.timeRemaining / Math.max(1, this.state.shiftDuration),
      0,
      1,
    );
    this.state.dayProgress = progress;
    const {dayPhase, clockLabel} = computeDayTime(progress);
    this.state.dayPhase = dayPhase;
    this.state.clockLabel = clockLabel;

    if (dayPhase === 'MALAM' && !this.nightAnnounced) {
      this.nightAnnounced = true;
      this.addFeedback(
        BOARD_WIDTH / 2,
        140,
        this.isMasak
          ? 'Malam Tiba! Jam Ramai Makan Malam & Drive-Thru!'
          : 'Malam Tiba! Waspada Pencuri Koleksi!',
        'warning',
      );
      this.addParticleBurst(this.entrancePos.x, this.entrancePos.y - 20, 'alert');
      this.visitorSpawnTimer = Math.min(this.visitorSpawnTimer, 1.5);
    }

    if (this.state.timeRemaining <= 0) {
      this.finishShift();
      return;
    }

    if (this.state.comboTimer > 0) {
      this.state.comboTimer -= dt;
      if (this.state.comboTimer <= 0) {
        this.state.combo = 1;
      }
    }

    const coopBoost = this.state.mode !== 'solo' ? 1.18 : 1.0;
    const shiftEscalation = 1 + (this.state.shift - 1) * 0.12;
    const gradualWave = 0.55 + progress * 0.58;
    const spawnPace = gradualWave * shiftEscalation * coopBoost;

    this.customerSpawnTimer -= dt * spawnPace;
    if (this.customerSpawnTimer <= 0) {
      if (this.isMasak) {
        const counterWaiting = this.state.customers.filter(
          (c) => (c.channel ?? 'counter') === 'counter' && (c.state === 'WAITING' || c.state === 'ENTERING'),
        ).length;
        const dtWaiting = this.state.customers.filter(
          (c) => c.channel === 'drivethru' && (c.state === 'WAITING' || c.state === 'ENTERING'),
        ).length;
        const channel: 'counter' | 'drivethru' =
          dtWaiting <= counterWaiting ? 'drivethru' : 'counter';
        this.spawnCustomer(channel);
        this.customerSpawnTimer = cfg.customerInterval * (0.76 + Math.random() * 0.25);
      } else {
        this.spawnCustomer('counter');
        this.customerSpawnTimer = cfg.customerInterval * (0.9 + Math.random() * 0.3);
      }
    }

    this.visitorSpawnTimer -= dt * spawnPace;
    if (this.visitorSpawnTimer <= 0) {
      const isThief =
        !this.isMasak &&
        this.state.dayPhase === 'MALAM' &&
        Math.random() < cfg.nightThiefChance;
      this.spawnVisitor(isThief ? 'THIEF' : 'READER');
      this.visitorSpawnTimer =
        !this.isMasak && this.state.dayPhase === 'MALAM'
          ? cfg.visitorInterval * 0.78
          : cfg.visitorInterval * (0.85 + Math.random() * 0.35);
    }

    this.messSpawnTimer -= dt * spawnPace;
    if (this.messSpawnTimer <= 0) {
      this.spawnMessPile();
      this.messSpawnTimer = cfg.messInterval * (0.9 + Math.random() * 0.3);
    }

    for (const lib of this.state.players) {
      this.updateLibrarian(lib, dt);
    }

    this.updateCustomers(dt, cfg.patienceDrain * (1 + (this.state.shift - 1) * 0.1));
    this.updateVisitors(dt, cfg.noiseChance * (0.75 + progress * 0.45));

    for (const mess of this.state.messPiles) {
      mess.age += dt;
    }
    const noisyCount = this.state.visitors.filter((v) => v.state === 'NOISY').length;
    const targetQuiet = clamp(100 - noisyCount * 28, 12, 100);
    this.state.quietness += (targetQuiet - this.state.quietness) * Math.min(1, dt * 3);

    const targetOrder = clamp(100 - this.state.messPiles.length * 16, 10, 100);
    this.state.orderliness += (targetOrder - this.state.orderliness) * Math.min(1, dt * 3);

    const now = Date.now();
    this.state.feedbacks = this.state.feedbacks.filter((f) => now - f.createdAt < 1150);
    this.state.particleBursts = this.state.particleBursts.filter((p) => now - p.createdAt < 900);

    if (this.state.reputation <= 0) {
      this.state.reputation = 0;
      this.state.phase = 'GAME_OVER';
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
        saveHighScore(this.state.gameRoom, this.state.highScore);
      }
      this.addParticleBurst(BOARD_WIDTH / 2, BOARD_HEIGHT / 2, 'alert');
    }
  }

  // ---- INFINITE SURVIVAL SIMULATION ----

  private syncSurvivalChunksAroundPlayers() {
    const surv = this.state.survival;
    if (!surv) return;

    const activeChunkKeys = new Set<string>();
    const existingIds = new Set(surv.nodes.map((n) => n.id));

    for (const p of this.state.players) {
      const pcx = Math.floor(p.x / SURVIVAL_CHUNK_SIZE);
      const pcy = Math.floor(p.y / SURVIVAL_CHUNK_SIZE);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const cx = pcx + dx;
          const cy = pcy + dy;
          const cKey = `${cx},${cy}`;
          activeChunkKeys.add(cKey);
          if (cx === 0 && cy === 0) continue; // starter camp already created

          const isRoadChunk = cx % 4 === 0 || cy % 4 === 0;
          const baseX = cx * SURVIVAL_CHUNK_SIZE;
          const baseY = cy * SURVIVAL_CHUNK_SIZE;

          // Spawn deterministic food loot spot in chunk (skip direct road strip)
          const lootId = `surv-loot-${cx}-${cy}`;
          if (!existingIds.has(lootId) && (surv.consumedChunks[lootId] ?? 0) <= 0) {
            const r1 = seededRand(cx, cy, 1);
            const r2 = seededRand(cx, cy, 2);
            const rKind = seededRand(cx, cy, 3);
            const lx = baseX + (isRoadChunk ? 120 + r1 * 140 : 90 + r1 * 380);
            const ly = baseY + (isRoadChunk ? 130 + r2 * 150 : 90 + r2 * 380);
            const kind =
              rKind < 0.36 ? 'crate' : rKind < 0.68 ? 'bush' : 'fridge';
            const label =
              kind === 'crate'
                ? 'Kotak Ransum'
                : kind === 'fridge'
                  ? 'Pendingin Makanan'
                  : 'Kebun Berri & Sayur';
            surv.nodes.push({
              id: lootId,
              chunkKey: cKey,
              kind,
              label,
              x: lx,
              y: ly,
              interactX: lx,
              interactY: ly + 36,
              cooldown: 0,
              maxCooldown: 30,
            });
            existingIds.add(lootId);
          }

          // Periodic roadside Rest Shelter & Cooking Stove across infinite map
          if (Math.abs(cx % 3) === 1 && Math.abs(cy % 3) === 1) {
            const shelterId = `surv-shelter-${cx}-${cy}`;
            if (!existingIds.has(shelterId)) {
              const sx = baseX + 210;
              const sy = baseY + 210;
              surv.nodes.push({
                id: shelterId,
                chunkKey: cKey,
                kind: 'shelter',
                label: 'Shelter Istirahat',
                x: sx,
                y: sy,
                interactX: sx,
                interactY: sy + 46,
                cooldown: 0,
                maxCooldown: 0,
              });
              existingIds.add(shelterId);
            }
            const stoveId = `surv-stove-${cx}-${cy}`;
            if (!existingIds.has(stoveId)) {
              const fx = baseX + 330;
              const fy = baseY + 235;
              surv.nodes.push({
                id: stoveId,
                chunkKey: cKey,
                kind: 'stove',
                label: 'Kompor Masak',
                x: fx,
                y: fy,
                interactX: fx,
                interactY: fy + 44,
                cooldown: 0,
                maxCooldown: 0,
              });
              existingIds.add(stoveId);
            }
          }
        }
      }
    }

    // Prune distant procedural nodes (> 2100px away from every player) to keep infinity memory light
    surv.nodes = surv.nodes.filter((node) => {
      if (node.id.startsWith('surv-camp-')) return true;
      return this.state.players.some((p) => dist(p.x, p.y, node.x, node.y) < 2100);
    });
  }

  private tickSurvival(dt: number) {
    const surv = this.state.survival!;

    // 1. Automatic Continuous Day Cycle
    this.state.dayProgress += dt / this.survivalAutoDayDuration;
    if (this.state.dayProgress >= 1) {
      this.state.dayProgress -= 1;
      this.state.shift += 1;
      surv.wave += 1;
      this.nightAnnounced = false;
      this.addScore(180);
      const p0 = this.state.players[0];
      if (p0) {
        this.addFeedback(
          p0.x,
          p0.y - 60,
          `Hari ${this.state.shift} · Gelombang ${surv.wave}!`,
          'positive',
        );
      }
    }
    this.state.timeRemaining = Math.max(
      0,
      Math.round((1 - this.state.dayProgress) * this.survivalAutoDayDuration),
    );
    const {dayPhase, clockLabel} = computeDayTime(this.state.dayProgress);
    this.state.dayPhase = dayPhase;
    this.state.clockLabel = clockLabel;

    if (dayPhase === 'MALAM' && !this.nightAnnounced) {
      this.nightAnnounced = true;
      const p0 = this.state.players[0];
      if (p0) {
        this.addFeedback(
          p0.x,
          p0.y - 54,
          'Malam Tiba! Waspada Serangan Zombie!',
          'warning',
        );
      }
    }

    // 2. Dynamic Weather Cycle
    surv.weatherTimer -= dt;
    if (surv.weatherTimer <= 0) {
      const idx = WEATHER_CYCLE.indexOf(surv.weather);
      const nextWeather: WeatherType = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
      surv.weather = nextWeather;
      surv.weatherTimer = 28 + Math.random() * 14;
      const p0 = this.state.players[0];
      if (p0) {
        this.addFeedback(
          p0.x,
          p0.y - 52,
          `Cuaca: ${WEATHER_LABELS[nextWeather]}`,
          nextWeather === 'BADAI' ? 'warning' : 'neutral',
        );
      }
    }
    const targetIntensity =
      surv.weather === 'BADAI'
        ? 1
        : surv.weather === 'HUJAN'
          ? 0.72
          : surv.weather === 'KABUT'
            ? 0.55
            : surv.weather === 'BERAWAN'
              ? 0.35
              : 0;
    surv.weatherIntensity += (targetIntensity - surv.weatherIntensity) * Math.min(1, dt * 1.5);
    if (surv.weather === 'BADAI') {
      if (surv.lightningFlash > 0) {
        surv.lightningFlash = Math.max(0, surv.lightningFlash - dt * 2.4);
      } else if (Math.random() < dt * 0.22) {
        surv.lightningFlash = 0.9;
      }
    } else {
      surv.lightningFlash = 0;
    }

    if (this.state.comboTimer > 0) {
      this.state.comboTimer -= dt;
      if (this.state.comboTimer <= 0) this.state.combo = 1;
    }

    // 3. Cooldowns & Infinite Chunk Sync
    for (const key of Object.keys(surv.consumedChunks)) {
      surv.consumedChunks[key] -= dt;
      if (surv.consumedChunks[key] <= 0) {
        delete surv.consumedChunks[key];
      }
    }
    for (const node of surv.nodes) {
      if (node.cooldown > 0) {
        node.cooldown = Math.max(0, node.cooldown - dt);
      }
    }
    this.syncSurvivalChunksAroundPlayers();

    // 4. Update Players (+ gentle survival stamina drain outside shelter, healed by eating & resting!)
    for (const lib of this.state.players) {
      this.updateLibrarian(lib, dt);
      if (!lib.insideBase && lib.hp > 0) {
        const drainRate = lib.drivingCar ? 0.16 : 0.34;
        lib.hp = Math.max(0, lib.hp - drainRate * dt);
      }
    }

    // 5. Zombie Spawner around players anywhere on the infinite map
    const nightMult = dayPhase === 'MALAM' ? 1.55 : dayPhase === 'SORE' ? 1.2 : 0.85;
    const maxZombies = Math.min(16, 4 + surv.wave * 2);
    surv.zombieSpawnTimer -= dt * nightMult;
    if (surv.zombieSpawnTimer <= 0) {
      if (surv.zombies.length < maxZombies) {
        this.spawnSurvivalZombie();
      }
      const baseInt =
        this.state.difficulty === 'sibuk' ? 5.0 : this.state.difficulty === 'santai' ? 8.2 : 6.4;
      surv.zombieSpawnTimer = Math.max(2.5, baseInt - surv.wave * 0.3);
    }

    this.updateSurvivalZombies(dt);

    const now = Date.now();
    this.state.feedbacks = this.state.feedbacks.filter((f) => now - f.createdAt < 1150);
    this.state.particleBursts = this.state.particleBursts.filter((p) => now - p.createdAt < 900);

    // 6. Game Over Check when all players hit 0 HP
    const allDown = this.state.players.every((p) => p.hp <= 0);
    if (allDown) {
      this.state.phase = 'GAME_OVER';
      this.state.lastIncident =
        'Kehabisan nyawa di dunia Survival! Jangan lupa makan masakan atau istirahat di Shelter.';
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
        saveHighScore(this.state.gameRoom, this.state.highScore);
      }
    }
  }

  private spawnSurvivalZombie() {
    const surv = this.state.survival;
    if (!surv) return;
    const anchor =
      this.state.players.find((p) => p.hp > 0 && !p.insideBase) ?? this.state.players[0];
    if (!anchor) return;

    const angle = Math.random() * Math.PI * 2;
    const radius = 560 + Math.random() * 200;
    const sx = anchor.x + Math.cos(angle) * radius;
    const sy = anchor.y + Math.sin(angle) * radius;

    const roll = Math.random();
    const kind: SurvivalZombie['kind'] =
      roll < 0.22 && surv.wave >= 2 ? 'brute' : roll < 0.56 ? 'runner' : 'walker';
    const scale = 1 + (surv.wave - 1) * 0.14;
    const hp = Math.round((kind === 'brute' ? 115 : kind === 'runner' ? 42 : 60) * scale);
    const speed = kind === 'runner' ? 118 : kind === 'brute' ? 60 : 80;
    const damage = kind === 'brute' ? 18 : kind === 'runner' ? 9 : 12;
    const name =
      kind === 'brute' ? 'Zombie Kebal' : kind === 'runner' ? 'Zombie Pelari' : 'Zombie Pengembara';

    surv.zombies.push({
      id: this.nextId('zomb'),
      kind,
      name,
      x: sx,
      y: sy,
      hp,
      maxHp: hp,
      speed,
      damage,
      facing: sx > anchor.x ? 'left' : 'right',
      attackCooldown: 0.8,
      hitFlash: 0,
    });
  }

  private updateSurvivalZombies(dt: number) {
    const surv = this.state.survival;
    if (!surv) return;

    for (let i = surv.zombies.length - 1; i >= 0; i--) {
      const z = surv.zombies[i];
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);

      // Despawn zombies left super far behind when driving
      if (this.state.players.every((p) => dist(p.x, p.y, z.x, z.y) > 1350)) {
        surv.zombies.splice(i, 1);
        continue;
      }

      // Check vehicle ramming
      if (surv.car.driverId && Math.abs(surv.car.speed) > 140) {
        if (dist(surv.car.x, surv.car.y, z.x, z.y) < 56) {
          const driver = this.getPlayer(surv.car.driverId);
          this.damageSurvivalZombie(z, 85, 95, surv.car.x, surv.car.y, driver);
          surv.car.speed *= 0.86;
          continue;
        }
      }

      const exposedPlayers = this.state.players.filter((p) => !p.insideBase && p.hp > 0);
      if (exposedPlayers.length === 0) continue;

      let targetPlayer = exposedPlayers[0];
      let bestDist = dist(z.x, z.y, targetPlayer.x, targetPlayer.y);
      for (const p of exposedPlayers) {
        const d = dist(z.x, z.y, p.x, p.y);
        if (d < bestDist) {
          bestDist = d;
          targetPlayer = p;
        }
      }

      const reach = targetPlayer.drivingCar ? 48 : 32;
      if (bestDist > reach) {
        const dx = targetPlayer.x - z.x;
        const dy = targetPlayer.y - z.y;
        z.x += (dx / bestDist) * z.speed * dt;
        z.y += (dy / bestDist) * z.speed * dt;
        if (dx < -1) z.facing = 'left';
        if (dx > 1) z.facing = 'right';
      } else if (z.attackCooldown <= 0) {
        z.attackCooldown = 1.2;
        const actualDmg = targetPlayer.drivingCar ? Math.ceil(z.damage * 0.25) : z.damage;
        targetPlayer.hp = Math.max(0, targetPlayer.hp - actualDmg);
        this.addFeedback(targetPlayer.x, targetPlayer.y - 38, `-${actualDmg} HP!`, 'danger');
        this.addParticleBurst(targetPlayer.x, targetPlayer.y, 'alert');
      }
    }
  }

  // ---- SPORTS (BADMINTON & PADEL) SIMULATION ----

  private getPlayerMoveVec(slot: PlayerSlotId): {kx: number; ky: number} {
    const analog = this.analogMoveByPlayer[slot];
    const keys = this.pressedKeysByPlayer[slot];
    let kx = analog.vx;
    let ky = analog.vy;
    const analogMag = Math.hypot(kx, ky);
    if (analogMag < 0.08) {
      kx = 0;
      ky = 0;
      if (this.state.mode === 'local_coop') {
        if (slot === 'p1') {
          if (keys.has('w')) ky -= 1;
          if (keys.has('s')) ky += 1;
          if (keys.has('a')) kx -= 1;
          if (keys.has('d')) kx += 1;
        } else {
          if (keys.has('arrowup')) ky -= 1;
          if (keys.has('arrowdown')) ky += 1;
          if (keys.has('arrowleft')) kx -= 1;
          if (keys.has('arrowright')) kx += 1;
        }
      } else {
        if (keys.has('w') || keys.has('arrowup')) ky -= 1;
        if (keys.has('s') || keys.has('arrowdown')) ky += 1;
        if (keys.has('a') || keys.has('arrowleft')) kx -= 1;
        if (keys.has('d') || keys.has('arrowright')) kx += 1;
      }
      const keyMag = Math.hypot(kx, ky);
      if (keyMag > 1) {
        kx /= keyMag;
        ky /= keyMag;
      }
    } else if (analogMag > 1) {
      kx /= analogMag;
      ky /= analogMag;
    }
    return {kx, ky};
  }

  private tryExecuteSportsSwing(playerId: PlayerSlotId): boolean {
    const sp = this.state.sports;
    if (!sp || sp.matchWinner) return false;

    const isP1 = playerId === 'p1';
    const px = isP1 ? sp.p1X : sp.p2X;
    const py = isP1 ? sp.p1Y : sp.p2Y;

    // 1. Check Serve trigger
    const isWaitingServe = sp.ballVx === 0 && sp.ballVy === 0 && sp.servingSide === playerId;
    if (isWaitingServe && sp.pointCooldown <= 0) {
      this.launchSportsShot(playerId, px, py, true);
      return true;
    }

    // 2. Active ball / shuttlecock hit with generous sweet-spot & subtle magnetic lunge
    const reach = sp.discipline === 'padel' ? 98 : 94;
    const d = dist(px, py, sp.ballX, sp.ballY);
    if (d <= reach && sp.ballZ <= 112 && sp.lastHitter !== playerId) {
      // Gentle magnetic step toward the ball for crisp contact
      if (d > 26) {
        const step = Math.min(10, (d - 24) * 0.35);
        const nx = (sp.ballX - px) / d;
        const ny = (sp.ballY - py) / d;
        if (isP1) {
          sp.p1X = clamp(sp.p1X + nx * step, SPORTS_COURT.left + 8, SPORTS_COURT.right - 8);
          sp.p1Y = clamp(sp.p1Y + ny * step, SPORTS_COURT.netY + 24, SPORTS_COURT.bottom + 14);
        } else {
          sp.p2X = clamp(sp.p2X + nx * step, SPORTS_COURT.left + 8, SPORTS_COURT.right - 8);
          sp.p2Y = clamp(sp.p2Y + ny * step, SPORTS_COURT.top - 14, SPORTS_COURT.netY - 24);
        }
      }
      this.launchSportsShot(playerId, isP1 ? sp.p1X : sp.p2X, isP1 ? sp.p1Y : sp.p2Y, false);
      return true;
    }
    return false;
  }

  private swingSportsRacket(playerId: PlayerSlotId) {
    const sp = this.state.sports;
    if (!sp || sp.matchWinner) return;

    if (playerId === 'p1') {
      sp.p1SwingTimer = 0.24;
    } else {
      sp.p2SwingTimer = 0.24;
    }

    if (this.tryExecuteSportsSwing(playerId)) {
      this.sportsSwingBuffer[playerId] = 0;
    } else {
      // Buffer the swing for 160ms so slightly early taps still connect cleanly!
      this.sportsSwingBuffer[playerId] = 0.16;
    }
  }

  private launchSportsShot(hitter: 'p1' | 'p2', px: number, py: number, isServe: boolean) {
    const sp = this.state.sports;
    if (!sp) return;
    const isP1 = hitter === 'p1';
    const {kx, ky} = this.getPlayerMoveVec(hitter);

    // Smooth directional steering toward opponent half
    const dirY = isP1 ? -1 : 1;
    const forwardDrive = ky * dirY > 0.22;
    const backwardLob = ky * dirY < -0.25;
    const nearNet = isP1 ? py < SPORTS_COURT.netY + 95 : py > SPORTS_COURT.netY - 95;
    const isSmash = !isServe && (nearNet || forwardDrive);

    const aimBias =
      Math.abs(kx) > 0.12
        ? kx * 235
        : (SPORTS_COURT.centerX - px) * 0.42 + (Math.random() * 64 - 32);

    const speedY = isServe
      ? sp.discipline === 'badminton'
        ? 295
        : 268
      : isSmash
        ? sp.discipline === 'badminton'
          ? 415
          : 350
        : backwardLob
          ? sp.discipline === 'badminton'
            ? 275
            : 255
          : sp.discipline === 'badminton'
            ? 330
            : 295;

    sp.ballVx = clamp(aimBias, -245, 245);
    sp.ballVy = dirY * speedY;
    sp.ballVz = isServe
      ? 162
      : isSmash
        ? sp.discipline === 'badminton'
          ? 122
          : 148
        : backwardLob
          ? 245
          : sp.discipline === 'badminton'
            ? 198
            : 215;
    sp.lastHitter = hitter;
    sp.bouncesOnSide = 0;
    sp.rallyCount += 1;
    sp.statusBanner = isSmash ? 'SMASH!' : null;

    this.addScore(15);
    this.addParticleBurst(sp.ballX, sp.ballY, isServe ? 'pickup' : 'sale');
    const lib = this.getPlayer(hitter);
    if (lib && isSmash) {
      this.setLibrarianSpeech(lib, 'Smash!', 0.85);
    }
  }

  private awardSportsPoint(winner: 'p1' | 'p2', reason: string) {
    const sp = this.state.sports;
    if (!sp || sp.matchWinner) return;

    if (winner === 'p1') {
      sp.p1Score += 1;
      this.bumpCombo();
      this.addScore(Math.round(120 * this.comboBonusMultiplier()));
    } else {
      sp.p2Score += 1;
      this.state.combo = 1;
    }

    sp.servingSide = winner;
    sp.lastHitter = null;
    sp.bouncesOnSide = 0;
    sp.rallyCount = 0;
    sp.ballVx = 0;
    sp.ballVy = 0;
    sp.ballVz = 0;
    sp.ballZ = 30;
    sp.pointCooldown = 0.72;
    sp.statusBanner = `${reason} (${sp.p1Score} - ${sp.p2Score})`;
    this.sportsSwingBuffer = {p1: 0, p2: 0};

    const lead = Math.abs(sp.p1Score - sp.p2Score);
    if ((sp.p1Score >= sp.targetScore || sp.p2Score >= sp.targetScore) && lead >= 2) {
      sp.matchWinner = sp.p1Score > sp.p2Score ? 'p1' : 'p2';
      sp.statusBanner =
        sp.matchWinner === 'p1' ? 'P1 Menang Pertandingan!' : 'Lawan Menang Pertandingan!';
      this.state.phase = 'SHIFT_SUMMARY';
      return;
    }

    this.addFeedback(
      SPORTS_COURT.centerX,
      winner === 'p1' ? 420 : 200,
      `Poin ${winner === 'p1' ? 'P1' : 'Lawan'}! ${reason}`,
      winner === 'p1' ? 'positive' : 'warning',
    );
  }

  private tickSports(dt: number) {
    const sp = this.state.sports!;
    const spec = SPORTS_PROFILES[sp.discipline];

    if (sp.p1SwingTimer > 0) sp.p1SwingTimer = Math.max(0, sp.p1SwingTimer - dt);
    if (sp.p2SwingTimer > 0) sp.p2SwingTimer = Math.max(0, sp.p2SwingTimer - dt);
    if (sp.wallFlashTimer > 0) sp.wallFlashTimer = Math.max(0, sp.wallFlashTimer - dt);
    if (sp.pointCooldown > 0) sp.pointCooldown = Math.max(0, sp.pointCooldown - dt);

    // Smooth acceleration + damping for P1
    const maxSpeed = sp.discipline === 'badminton' ? 375 : 355;
    const p1Vec = this.getPlayerMoveVec('p1');
    const p1TargetVx = p1Vec.kx * maxSpeed;
    const p1TargetVy = p1Vec.ky * (maxSpeed * 0.94);
    const accelBlend = Math.min(1, dt * 16);
    this.sportsVel.p1.vx += (p1TargetVx - this.sportsVel.p1.vx) * accelBlend;
    this.sportsVel.p1.vy += (p1TargetVy - this.sportsVel.p1.vy) * accelBlend;
    if (Math.hypot(this.sportsVel.p1.vx, this.sportsVel.p1.vy) < 4 && Math.hypot(p1Vec.kx, p1Vec.ky) < 0.08) {
      this.sportsVel.p1.vx = 0;
      this.sportsVel.p1.vy = 0;
    }
    sp.p1X = clamp(
      sp.p1X + this.sportsVel.p1.vx * dt,
      SPORTS_COURT.left + 8,
      SPORTS_COURT.right - 8,
    );
    sp.p1Y = clamp(
      sp.p1Y + this.sportsVel.p1.vy * dt,
      SPORTS_COURT.netY + 24,
      SPORTS_COURT.bottom + 14,
    );

    const p1Lib = this.state.players[0];
    if (p1Lib) {
      p1Lib.x = sp.p1X;
      p1Lib.y = sp.p1Y;
      const spd = Math.hypot(this.sportsVel.p1.vx, this.sportsVel.p1.vy);
      p1Lib.isMoving = spd > 18;
      if (p1Lib.isMoving) p1Lib.walkPhase += dt * (8 + (spd / maxSpeed) * 6);
      if (this.sportsVel.p1.vx < -14) p1Lib.facing = 'left';
      if (this.sportsVel.p1.vx > 14) p1Lib.facing = 'right';
      if (p1Lib.speechTimer > 0) {
        p1Lib.speechTimer -= dt;
        if (p1Lib.speechTimer <= 0) p1Lib.speechBubble = null;
      }
    }

    // Consume buffered P1 swing if ball enters sweet-spot
    if (this.sportsSwingBuffer.p1 > 0) {
      this.sportsSwingBuffer.p1 = Math.max(0, this.sportsSwingBuffer.p1 - dt);
      if (this.tryExecuteSportsSwing('p1')) {
        this.sportsSwingBuffer.p1 = 0;
      }
    }

    // Move P2 (smooth velocity damping for human co-op OR smooth AI in solo)
    const p2Lib = this.state.players[1];
    if (this.state.mode !== 'solo') {
      const p2Vec = this.getPlayerMoveVec('p2');
      const p2TargetVx = p2Vec.kx * maxSpeed;
      const p2TargetVy = p2Vec.ky * (maxSpeed * 0.94);
      this.sportsVel.p2.vx += (p2TargetVx - this.sportsVel.p2.vx) * accelBlend;
      this.sportsVel.p2.vy += (p2TargetVy - this.sportsVel.p2.vy) * accelBlend;
      if (Math.hypot(this.sportsVel.p2.vx, this.sportsVel.p2.vy) < 4 && Math.hypot(p2Vec.kx, p2Vec.ky) < 0.08) {
        this.sportsVel.p2.vx = 0;
        this.sportsVel.p2.vy = 0;
      }
      sp.p2X = clamp(
        sp.p2X + this.sportsVel.p2.vx * dt,
        SPORTS_COURT.left + 8,
        SPORTS_COURT.right - 8,
      );
      sp.p2Y = clamp(
        sp.p2Y + this.sportsVel.p2.vy * dt,
        SPORTS_COURT.top - 14,
        SPORTS_COURT.netY - 24,
      );
      if (this.sportsSwingBuffer.p2 > 0) {
        this.sportsSwingBuffer.p2 = Math.max(0, this.sportsSwingBuffer.p2 - dt);
        if (this.tryExecuteSportsSwing('p2')) {
          this.sportsSwingBuffer.p2 = 0;
        }
      }
    } else {
      const aiSpeed =
        this.state.difficulty === 'sibuk' ? 320 : this.state.difficulty === 'santai' ? 215 : 272;
      const targetX = sp.ballVy < 0 ? clamp(sp.ballX, SPORTS_COURT.left + 16, SPORTS_COURT.right - 16) : SPORTS_COURT.centerX;
      const targetY =
        sp.ballVy < 0
          ? clamp(sp.ballY - 20, SPORTS_COURT.top + 18, SPORTS_COURT.netY - 32)
          : 145;
      const d = dist(sp.p2X, sp.p2Y, targetX, targetY);
      const wantVx = d > 6 ? ((targetX - sp.p2X) / d) * aiSpeed : 0;
      const wantVy = d > 6 ? ((targetY - sp.p2Y) / d) * aiSpeed : 0;
      this.sportsVel.p2.vx += (wantVx - this.sportsVel.p2.vx) * Math.min(1, dt * 12);
      this.sportsVel.p2.vy += (wantVy - this.sportsVel.p2.vy) * Math.min(1, dt * 12);
      sp.p2X = clamp(sp.p2X + this.sportsVel.p2.vx * dt, SPORTS_COURT.left + 8, SPORTS_COURT.right - 8);
      sp.p2Y = clamp(sp.p2Y + this.sportsVel.p2.vy * dt, SPORTS_COURT.top - 14, SPORTS_COURT.netY - 24);

      if (
        sp.ballVy === 0 &&
        sp.ballVx === 0 &&
        sp.servingSide === 'p2' &&
        sp.pointCooldown <= 0
      ) {
        sp.p2SwingTimer = 0.24;
        this.launchSportsShot('p2', sp.p2X, sp.p2Y, true);
      } else if (
        sp.lastHitter === 'p1' &&
        sp.ballY < SPORTS_COURT.netY - 10 &&
        dist(sp.p2X, sp.p2Y, sp.ballX, sp.ballY) <= 84 &&
        sp.ballZ <= 96 &&
        sp.p2SwingTimer <= 0
      ) {
        sp.p2SwingTimer = 0.24;
        this.launchSportsShot('p2', sp.p2X, sp.p2Y, false);
      }
    }
    if (p2Lib) {
      p2Lib.x = sp.p2X;
      p2Lib.y = sp.p2Y;
      p2Lib.isMoving = Math.hypot(this.sportsVel.p2.vx, this.sportsVel.p2.vy) > 18;
      if (p2Lib.isMoving) p2Lib.walkPhase += dt * 11;
      p2Lib.facing = sp.ballX < sp.p2X ? 'left' : 'right';
    }

    // Waiting for Serve idle positioning
    if (sp.ballVx === 0 && sp.ballVy === 0) {
      sp.ballX = sp.servingSide === 'p1' ? sp.p1X + 14 : sp.p2X - 14;
      sp.ballY = sp.servingSide === 'p1' ? sp.p1Y - 18 : sp.p2Y + 18;
      sp.ballZ = 28 + Math.sin(performance.now() * 0.006) * 4;
      if (sp.pointCooldown <= 0 && sp.servingSide === 'p1') {
        sp.statusBanner = 'Tekan Aksi / Spasi untuk Servis!';
      }
    } else {
      // Active Rally Ball / Shuttlecock Physics
      const prevY = sp.ballY;
      sp.ballX += sp.ballVx * dt;
      sp.ballY += sp.ballVy * dt;
      sp.ballVz -= spec.gravity * dt;
      sp.ballZ += sp.ballVz * dt;

      if (sp.discipline === 'badminton') {
        sp.ballVx *= Math.exp(-0.82 * dt);
        sp.ballVy *= Math.exp(-0.68 * dt);
      } else {
        sp.ballVx *= Math.exp(-0.14 * dt);
        sp.ballVy *= Math.exp(-0.14 * dt);
      }

      // Net crossing fault check
      if (
        (prevY < SPORTS_COURT.netY && sp.ballY >= SPORTS_COURT.netY) ||
        (prevY > SPORTS_COURT.netY && sp.ballY <= SPORTS_COURT.netY)
      ) {
        if (sp.ballZ < spec.netHeight * 0.56) {
          const winner = sp.lastHitter === 'p1' ? 'p2' : 'p1';
          this.awardSportsPoint(winner, 'Tersangkut Net!');
          return;
        }
        sp.bouncesOnSide = 0;
      }

      // Padel glass wall rebounds!
      if (spec.wallBounce) {
        if (sp.ballX <= SPORTS_COURT.left + 8) {
          sp.ballX = SPORTS_COURT.left + 8;
          sp.ballVx = Math.abs(sp.ballVx) * 0.86;
          sp.wallFlashTimer = 0.28;
        } else if (sp.ballX >= SPORTS_COURT.right - 8) {
          sp.ballX = SPORTS_COURT.right - 8;
          sp.ballVx = -Math.abs(sp.ballVx) * 0.86;
          sp.wallFlashTimer = 0.28;
        }
        if (sp.ballY <= SPORTS_COURT.top + 8) {
          sp.ballY = SPORTS_COURT.top + 8;
          sp.ballVy = Math.abs(sp.ballVy) * 0.86;
          sp.wallFlashTimer = 0.28;
        } else if (sp.ballY >= SPORTS_COURT.bottom - 8) {
          sp.ballY = SPORTS_COURT.bottom - 8;
          sp.ballVy = -Math.abs(sp.ballVy) * 0.86;
          sp.wallFlashTimer = 0.28;
        }
      }

      // Floor hit / bounce check
      if (sp.ballZ <= 0) {
        sp.ballZ = 0;
        const inBounds =
          sp.ballX >= SPORTS_COURT.left &&
          sp.ballX <= SPORTS_COURT.right &&
          sp.ballY >= SPORTS_COURT.top &&
          sp.ballY <= SPORTS_COURT.bottom;

        if (!inBounds) {
          const winner = sp.lastHitter === 'p1' ? 'p2' : 'p1';
          this.awardSportsPoint(winner, 'Bola Keluar!');
          return;
        }

        if (sp.discipline === 'badminton') {
          const winner = sp.ballY < SPORTS_COURT.netY ? 'p1' : 'p2';
          this.awardSportsPoint(winner, 'Shuttlecock Masuk!');
          return;
        } else {
          // Padel allows 1 bounce per side before double-bounce fault
          sp.bouncesOnSide += 1;
          if (sp.bouncesOnSide >= 2) {
            const winner = sp.ballY < SPORTS_COURT.netY ? 'p1' : 'p2';
            this.awardSportsPoint(winner, '2x Pantulan!');
            return;
          }
          sp.ballVz = Math.max(125, Math.abs(sp.ballVz) * 0.74);
          this.addParticleBurst(sp.ballX, sp.ballY, 'tidy');
        }
      }
    }

    const now = Date.now();
    this.state.feedbacks = this.state.feedbacks.filter((f) => now - f.createdAt < 1150);
    this.state.particleBursts = this.state.particleBursts.filter((p) => now - p.createdAt < 900);
  }

  private updateLibrarian(lib: LibrarianState, dt: number) {
    if (lib.speechTimer > 0) {
      lib.speechTimer -= dt;
      if (lib.speechTimer <= 0) lib.speechBubble = null;
    }
    if (lib.attackCooldown > 0) {
      lib.attackCooldown = Math.max(0, lib.attackCooldown - dt);
    }
    if (lib.attackAnimTimer > 0) {
      lib.attackAnimTimer = Math.max(0, lib.attackAnimTimer - dt);
    }

    if (lib.insideBase) {
      lib.isMoving = false;
      return;
    }

    const analog = this.analogMoveByPlayer[lib.id];
    const keys = this.pressedKeysByPlayer[lib.id];
    let kx = analog.vx;
    let ky = analog.vy;

    if (Math.hypot(kx, ky) < 0.15) {
      kx = 0;
      ky = 0;
      if (this.state.mode === 'local_coop') {
        if (lib.id === 'p1') {
          if (keys.has('w')) ky -= 1;
          if (keys.has('s')) ky += 1;
          if (keys.has('a')) kx -= 1;
          if (keys.has('d')) kx += 1;
        } else {
          if (keys.has('arrowup')) ky -= 1;
          if (keys.has('arrowdown')) ky += 1;
          if (keys.has('arrowleft')) kx -= 1;
          if (keys.has('arrowright')) kx += 1;
        }
      } else {
        if (keys.has('w') || keys.has('arrowup')) ky -= 1;
        if (keys.has('s') || keys.has('arrowdown')) ky += 1;
        if (keys.has('a') || keys.has('arrowleft')) kx -= 1;
        if (keys.has('d') || keys.has('arrowright')) kx += 1;
      }
    }

    // Driving Survival Exploration Car across the infinite world
    if (this.isSurvival && lib.drivingCar && this.state.survival) {
      const car = this.state.survival.car;
      if (kx !== 0 || ky !== 0) {
        const mag = Math.max(1, Math.hypot(kx, ky));
        const nx = kx / mag;
        const ny = ky / mag;
        const targetAng = Math.atan2(ny, nx);
        let diff = targetAng - car.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.angle += diff * Math.min(1, dt * 8);
        car.speed = Math.min(580, car.speed + 720 * dt);
        car.x += Math.cos(car.angle) * car.speed * dt;
        car.y += Math.sin(car.angle) * car.speed * dt;
        lib.x = car.x;
        lib.y = car.y;
        lib.facing = Math.cos(car.angle) < 0 ? 'left' : 'right';
        lib.isMoving = true;
      } else {
        car.speed = Math.max(0, car.speed - 540 * dt);
        if (car.speed > 5) {
          car.x += Math.cos(car.angle) * car.speed * dt;
          car.y += Math.sin(car.angle) * car.speed * dt;
          lib.x = car.x;
          lib.y = car.y;
        }
        lib.isMoving = false;
      }
      return;
    }

    if (kx !== 0 || ky !== 0) {
      lib.activeTask = null;
      this.manualMoveTargets[lib.id] = null;
      const mag = Math.max(1, Math.hypot(kx, ky));
      const speed = this.isSurvival ? 360 : 335;
      const clamped = this.clampPlayerPos(
        lib.x + (kx / mag) * speed * dt,
        lib.y + (ky / mag) * speed * dt,
      );
      lib.x = clamped.x;
      lib.y = clamped.y;
      if (kx < -0.08) lib.facing = 'left';
      if (kx > 0.08) lib.facing = 'right';
      lib.isMoving = true;
      lib.walkPhase += dt * 11;
      return;
    }

    if (lib.activeTask) {
      if (lib.activeTask.type === 'CATCH_THIEF' || lib.activeTask.type === 'SCOLD_READER') {
        const targetV = this.state.visitors.find((v) => v.id === lib.activeTask?.targetId);
        if (!targetV || targetV.state === 'LEAVING' || targetV.state === 'CAUGHT') {
          lib.activeTask = null;
          lib.isMoving = false;
          return;
        }
        lib.activeTask.targetX = targetV.x;
        lib.activeTask.targetY =
          lib.activeTask.type === 'SCOLD_READER' ? targetV.y + 34 : targetV.y;
      }

      const d = dist(lib.x, lib.y, lib.activeTask.targetX, lib.activeTask.targetY);
      const reachThreshold = lib.activeTask.type === 'CATCH_THIEF' ? 42 : 30;

      if (d > reachThreshold) {
        const speed = lib.activeTask.type === 'CATCH_THIEF' ? 395 : 345;
        const dx = lib.activeTask.targetX - lib.x;
        const dy = lib.activeTask.targetY - lib.y;
        const next = this.clampPlayerPos(lib.x + (dx / d) * speed * dt, lib.y + (dy / d) * speed * dt);
        lib.x = next.x;
        lib.y = next.y;
        if (dx < -2) lib.facing = 'left';
        if (dx > 2) lib.facing = 'right';
        lib.isMoving = true;
        lib.walkPhase += dt * 12;
      } else {
        lib.isMoving = false;
        lib.activeTask.elapsed += dt;
        if (lib.activeTask.elapsed >= lib.activeTask.duration) {
          this.completeLibrarianTask(lib);
        }
      }
      return;
    }

    const target = this.manualMoveTargets[lib.id];
    if (target) {
      const d = dist(lib.x, lib.y, target.x, target.y);
      if (d > 8) {
        const speed = this.isSurvival ? 360 : 335;
        const dx = target.x - lib.x;
        const dy = target.y - lib.y;
        const next = this.clampPlayerPos(lib.x + (dx / d) * speed * dt, lib.y + (dy / d) * speed * dt);
        lib.x = next.x;
        lib.y = next.y;
        if (dx < -2) lib.facing = 'left';
        if (dx > 2) lib.facing = 'right';
        lib.isMoving = true;
        lib.walkPhase += dt * 11;
      } else {
        this.manualMoveTargets[lib.id] = null;
        lib.isMoving = false;
      }
    } else {
      lib.isMoving = false;
    }
  }

  private completeLibrarianTask(lib: LibrarianState) {
    const task = lib.activeTask;
    lib.activeTask = null;
    if (!task) return;

    switch (task.type) {
      case 'SEARCH_SHELF': {
        const shelfId = task.targetId as GenreId;
        if (lib.carriedBooks.length >= 2) {
          this.setLibrarianSpeech(lib, 'Tangan penuh (maks 2)!', 1.8);
          this.addFeedback(lib.x, lib.y - 34, 'Nampan Penuh!', 'warning');
          this.addParticleBurst(lib.x, lib.y, 'alert');
          return;
        }
        const catalogPool = this.isMasak ? MENU_CATALOG : BOOK_CATALOG;
        const shelfItems = catalogPool.filter((b) => b.genre === shelfId);
        if (shelfItems.length === 0) return;

        const waitingCustomers = this.state.customers.filter((c) => c.state === 'WAITING');
        const allCarriedIds = new Set(
          this.state.players.flatMap((p) => p.carriedBooks.map((b) => b.id)),
        );
        const neededItem = waitingCustomers
          .map((c) => c.wantedBook)
          .find((wb) => wb.genre === shelfId && !allCarriedIds.has(wb.id));
        const fallbackNeeded = waitingCustomers
          .map((c) => c.wantedBook)
          .find((wb) => wb.genre === shelfId && !lib.carriedBooks.some((cb) => cb.id === wb.id));
        const picked = neededItem ?? fallbackNeeded ?? randomItem(shelfItems);

        lib.carriedBooks.push(picked);
        if (this.state.highlightedShelfId === shelfId) {
          this.state.highlightedShelfId = null;
        }
        this.setLibrarianSpeech(
          lib,
          this.isMasak ? `Siap: ${picked.title}` : `Ketemu: ${picked.title}`,
          1.7,
        );
        this.addFeedback(lib.x, lib.y - 34, `+ ${picked.title}`, 'neutral');
        this.addParticleBurst(lib.x, lib.y - 10, 'pickup');
        break;
      }

      case 'SERVE_CUSTOMER': {
        let soldAny = false;
        const targetRef = this.state.customers.find((c) => c.id === task.targetId);
        const targetChannel = targetRef?.channel ?? 'counter';

        for (const customer of this.state.customers) {
          if (customer.state !== 'WAITING') continue;
          if (this.isMasak && (customer.channel ?? 'counter') !== targetChannel) continue;

          const itemIdx = lib.carriedBooks.findIndex((b) => b.id === customer.wantedBook.id);
          if (itemIdx >= 0) {
            const [soldItem] = lib.carriedBooks.splice(itemIdx, 1);
            customer.state = 'SATISFIED';
            this.bumpCombo();
            const speedBonus = Math.round(customer.patience * 0.5);
            const dtBonus = customer.channel === 'drivethru' ? 30 : 0;
            const earned = Math.round(
              (soldItem.price + speedBonus + dtBonus) * this.comboBonusMultiplier(),
            );
            this.addScore(earned);
            this.state.stats.booksSold += 1;
            this.state.totalStats.booksSold += 1;
            if (customer.channel === 'drivethru') {
              this.state.stats.driveThruServed += 1;
              this.state.totalStats.driveThruServed += 1;
            }
            const verb = this.isMasak
              ? customer.channel === 'drivethru'
                ? 'Drive-Thru!'
                : 'Disajikan!'
              : 'Terjual!';
            this.addFeedback(
              customer.x,
              customer.y - 42,
              `+${earned} ${verb}${this.state.combo > 1 ? ` (x${this.state.combo})` : ''}`,
              'positive',
            );
            this.addParticleBurst(customer.x, customer.y - 12, 'sale');
            soldAny = true;
          }
        }
        if (soldAny) {
          this.setLibrarianSpeech(
            lib,
            targetChannel === 'drivethru' ? 'Selamat jalan!' : 'Terima kasih!',
            1.6,
          );
          if (this.isMasak && targetChannel === 'drivethru') {
            this.compactDriveThruQueue();
          }
        } else {
          this.setLibrarianSpeech(
            lib,
            this.isMasak ? 'Belum bawa pesanan yang cocok.' : 'Belum bawa buku yang cocok.',
            1.5,
          );
        }
        break;
      }

      case 'TIDY_MESS': {
        const idx = this.state.messPiles.findIndex((m) => m.id === task.targetId);
        if (idx >= 0) {
          const [mess] = this.state.messPiles.splice(idx, 1);
          this.bumpCombo();
          const pts = Math.round(85 * this.comboBonusMultiplier());
          this.addScore(pts);
          this.state.stats.booksTidied += 1;
          this.state.totalStats.booksTidied += 1;
          this.setLibrarianSpeech(lib, this.isMasak ? 'Meja kinclong!' : 'Sudah rapi kembali!', 1.4);
          this.addFeedback(mess.x, mess.y - 26, `+${pts} ${this.isMasak ? 'Bersih!' : 'Rapi!'}`, 'positive');
          this.addParticleBurst(mess.x, mess.y, 'tidy');
        }
        break;
      }

      case 'SCOLD_READER': {
        const reader = this.state.visitors.find((v) => v.id === task.targetId);
        if (reader && reader.state === 'NOISY') {
          reader.state = 'READING';
          reader.noiseLevel = 0;
          reader.noisePhrase = undefined;
          reader.stateTimer = 9 + Math.random() * 6;
          this.bumpCombo();
          const pts = Math.round(110 * this.comboBonusMultiplier());
          this.addScore(pts);
          this.state.stats.readersShushed += 1;
          this.state.totalStats.readersShushed += 1;
          this.setLibrarianSpeech(
            lib,
            this.isMasak ? 'Ini pesanannya ya!' : 'Ssst! Harap tenang!',
            1.9,
          );
          this.addFeedback(
            reader.x,
            reader.y - 34,
            `+${pts} ${this.isMasak ? 'Nyaman!' : 'Tenang!'}`,
            'positive',
          );
          this.addParticleBurst(reader.x, reader.y - 8, 'shush');
        }
        break;
      }

      case 'CATCH_THIEF': {
        if (this.isMasak) break;
        const thief = this.state.visitors.find((v) => v.id === task.targetId);
        if (
          thief &&
          thief.role === 'THIEF' &&
          (thief.state === 'SUSPICIOUS' || thief.state === 'ESCAPING')
        ) {
          const wasEscaping = thief.state === 'ESCAPING';
          thief.state = 'CAUGHT';
          thief.stolenBook = undefined;
          thief.targetX = ENTRANCE_POS.x;
          thief.targetY = ENTRANCE_POS.y;
          this.bumpCombo();
          const basePts = wasEscaping ? 240 : 180;
          const pts = Math.round(basePts * this.comboBonusMultiplier());
          this.addScore(pts);
          this.state.stats.thievesCaught += 1;
          this.state.totalStats.thievesCaught += 1;
          this.setLibrarianSpeech(lib, 'Berhenti! Buku diamankan!', 2.1);
          this.addFeedback(thief.x, thief.y - 38, `+${pts} Pencuri Dicegat!`, 'positive');
          this.addParticleBurst(thief.x, thief.y - 10, 'catch');
        }
        break;
      }

      case 'GREET_VISITOR': {
        this.setLibrarianSpeech(
          lib,
          this.isMasak ? 'Selamat menikmati!' : 'Selamat membaca!',
          1.2,
        );
        break;
      }

      case 'PICKUP_DROPPED': {
        const idx = this.state.droppedItems.findIndex((d) => d.id === task.targetId);
        if (idx >= 0) {
          if (lib.carriedBooks.length >= 2) {
            this.setLibrarianSpeech(lib, 'Tangan penuh (maks 2)!', 1.4);
            break;
          }
          const [picked] = this.state.droppedItems.splice(idx, 1);
          lib.carriedBooks.push(picked.item);
          this.setLibrarianSpeech(lib, `Ambil: ${picked.item.title}`, 1.3);
          this.addFeedback(picked.x, picked.y - 28, `Diambil: ${picked.item.title}`, 'neutral');
          this.addParticleBurst(picked.x, picked.y, 'pickup');
        }
        break;
      }

      case 'REST_SHELTER': {
        this.toggleEnterBase(lib.id, true);
        break;
      }

      case 'LOOT_SURVIVAL': {
        if (!this.state.survival) break;
        const node = this.state.survival.nodes.find((n) => n.id === task.targetId);
        if (!node || node.cooldown > 0) break;
        node.cooldown = node.maxCooldown;
        this.state.survival.consumedChunks[node.id] = node.maxCooldown;
        this.state.survival.lootedCount += 1;

        let lootText = '';
        if (node.kind === 'crate') {
          this.state.survival.ingredients.beras += 2;
          this.state.survival.ingredients.daging += 1;
          lootText = '+2 Beras · +1 Daging';
        } else if (node.kind === 'fridge') {
          this.state.survival.ingredients.daging += 2;
          this.state.survival.ingredients.air += 1;
          this.state.survival.ingredients.sayur += 1;
          lootText = '+2 Daging · +1 Air · +1 Sayur';
        } else {
          this.state.survival.ingredients.buah += 2;
          this.state.survival.ingredients.sayur += 2;
          lootText = '+2 Buah · +2 Sayur';
        }

        this.bumpCombo();
        const pts = Math.round(95 * this.comboBonusMultiplier());
        this.addScore(pts);
        this.setLibrarianSpeech(lib, lootText, 1.5);
        this.addFeedback(node.x, node.y - 34, `+${pts} ${lootText}`, 'positive');
        this.addParticleBurst(node.x, node.y, 'pickup');
        break;
      }

      case 'COOK_SURVIVAL': {
        if (!this.state.survival) break;
        const order: SurvivalMealId[] = ['sup_daging', 'nasi_goreng', 'sate_bakar', 'jus_segar'];
        const cookable = order.find((mid) => {
          const entries = Object.entries(SURVIVAL_MEALS[mid].cost) as Array<
            [SurvivalIngredientId, number]
          >;
          return entries.every(([ing, amt]) => (this.state.survival!.ingredients[ing] ?? 0) >= amt);
        });
        if (cookable) {
          this.cookSurvivalMeal(lib.id, cookable);
        } else {
          this.setLibrarianSpeech(lib, 'Loot bahan makanan dulu!', 1.5);
          this.addFeedback(lib.x, lib.y - 36, 'Bahan masak belum cukup!', 'warning');
        }
        break;
      }
    }
  }

  private compactDriveThruQueue() {
    const waitingDt = this.state.customers
      .filter((c) => c.channel === 'drivethru' && (c.state === 'WAITING' || c.state === 'ENTERING'))
      .sort((a, b) => a.slotIndex - b.slotIndex);
    waitingDt.forEach((c, idx) => {
      if (c.slotIndex !== idx) {
        c.slotIndex = idx;
        c.state = 'ENTERING';
      }
    });
  }

  private bumpCombo() {
    this.state.combo = Math.min(4, this.state.comboTimer > 0 ? this.state.combo + 1 : 1);
    this.state.comboTimer = 6.5;
  }

  private comboBonusMultiplier(): number {
    return 1 + (this.state.combo - 1) * 0.25;
  }

  private updateCustomers(dt: number, patienceDrainRate: number) {
    const messPenalty = 1 + this.state.messPiles.length * 0.08;
    const counterSlots = this.isMasak ? MASAK_COUNTER_QUEUE_SLOTS : CUSTOMER_QUEUE_SLOTS;
    let needDriveThruCompact = false;

    for (const c of this.state.customers) {
      const isDriveThru = c.channel === 'drivethru';
      const slots = isDriveThru ? DRIVETHRU_QUEUE_SLOTS : counterSlots;

      if (c.state === 'ENTERING') {
        const slot = slots[c.slotIndex] ?? slots[0];
        const d = dist(c.x, c.y, slot.x, slot.y);
        if (d > 6) {
          const speed = isDriveThru ? 185 : 155;
          c.x += ((slot.x - c.x) / d) * speed * dt;
          c.y += ((slot.y - c.y) / d) * speed * dt;
        } else {
          c.x = slot.x;
          c.y = slot.y;
          c.state = 'WAITING';
        }
      } else if (c.state === 'WAITING') {
        const dtFactor = isDriveThru ? 0.92 : 1.0;
        c.patience -= patienceDrainRate * messPenalty * dtFactor * dt;
        if (c.patience <= 0) {
          c.patience = 0;
          c.state = 'ANGRY';
          this.state.reputation -= 1;
          this.state.combo = 1;
          this.state.comboTimer = 0;
          this.state.stats.angryCustomers += 1;
          this.state.totalStats.angryCustomers += 1;
          this.state.lastIncident = isDriveThru
            ? `Antrean Drive-Thru (${c.name}) batal karena terlalu lama!`
            : `${c.name} kecewa karena terlalu lama menunggu ${this.isMasak ? 'pesanan' : 'buku'}.`;
          this.addFeedback(
            c.x,
            c.y - 36,
            isDriveThru ? 'Drive-Thru Batal! (-1 Reputasi)' : 'Pembeli Kecewa (-1 Reputasi)',
            'danger',
          );
          this.addParticleBurst(c.x, c.y, 'alert');
          if (isDriveThru) needDriveThruCompact = true;
        }
      } else if (c.state === 'SATISFIED' || c.state === 'ANGRY') {
        const exitTarget = isDriveThru ? {x: 500, y: 615} : this.entrancePos;
        const d = dist(c.x, c.y, exitTarget.x, exitTarget.y);
        if (d > 8) {
          const speed = isDriveThru ? 260 : 175;
          c.x += ((exitTarget.x - c.x) / d) * speed * dt;
          c.y += ((exitTarget.y - c.y) / d) * speed * dt;
        } else {
          c.x = -999;
        }
      }
    }

    this.state.customers = this.state.customers.filter((c) => c.x > -500);
    if (needDriveThruCompact) {
      this.compactDriveThruQueue();
    }
  }

  private updateVisitors(dt: number, noiseChance: number) {
    for (const v of this.state.visitors) {
      if (
        v.state === 'WALKING_TO_SEAT' ||
        v.state === 'BROWSING_SHELF' ||
        v.state === 'ESCAPING' ||
        v.state === 'LEAVING' ||
        v.state === 'CAUGHT'
      ) {
        const speed = v.state === 'ESCAPING' ? 122 : v.state === 'CAUGHT' ? 195 : 112;
        const d = dist(v.x, v.y, v.targetX, v.targetY);
        if (d > 6) {
          const dx = v.targetX - v.x;
          const dy = v.targetY - v.y;
          v.x += (dx / d) * speed * dt;
          v.y += (dy / d) * speed * dt;
          if (dx < -1) v.facing = 'left';
          if (dx > 1) v.facing = 'right';
        } else {
          v.x = v.targetX;
          v.y = v.targetY;
          if (v.state === 'WALKING_TO_SEAT') {
            v.state = 'READING';
            v.stateTimer = 6 + Math.random() * 5;
          } else if (v.state === 'BROWSING_SHELF') {
            if (v.role === 'THIEF' && !this.isMasak) {
              v.state = 'SUSPICIOUS';
              v.stateTimer = 4.0 + Math.random() * 1.4;
            } else {
              v.state = 'READING';
              v.stateTimer = 5 + Math.random() * 4;
            }
          } else if (v.state === 'ESCAPING') {
            this.state.reputation -= 1;
            this.state.combo = 1;
            this.state.comboTimer = 0;
            this.state.stats.stolenBooksLost += 1;
            this.state.totalStats.stolenBooksLost += 1;
            this.state.lastIncident = `Pencuri kabur di malam hari membawa ${v.stolenBook?.title ?? 'buku koleksi'}!`;
            this.addFeedback(
              this.entrancePos.x,
              this.entrancePos.y - 44,
              'Buku Dicuri! (-1 Reputasi)',
              'danger',
            );
            this.addParticleBurst(this.entrancePos.x, this.entrancePos.y - 16, 'alert');
            v.x = -999;
          } else if (v.state === 'LEAVING' || v.state === 'CAUGHT') {
            v.x = -999;
          }
        }
      } else if (v.state === 'READING') {
        v.stateTimer -= dt;
        if (v.stateTimer <= 0) {
          if (v.role === 'READER' && Math.random() < noiseChance) {
            v.state = 'NOISY';
            v.noiseLevel = 12;
            v.noisePhrase = randomItem(this.isMasak ? DINER_CALL_PHRASES : NOISE_PHRASES);
          } else {
            v.state = 'LEAVING';
            v.targetX = this.entrancePos.x;
            v.targetY = this.entrancePos.y;
          }
        }
      } else if (v.state === 'NOISY') {
        v.noiseLevel += 8.6 * dt;
        if (v.noiseLevel >= 100) {
          this.state.reputation -= 1;
          this.state.combo = 1;
          this.state.comboTimer = 0;
          this.state.lastIncident = this.isMasak
            ? `${v.name} kecewa karena panggilannya di meja tidak dilayani!`
            : `${v.name} terlalu berisik dan mengganggu ruang baca!`;
          this.addFeedback(
            v.x,
            v.y - 36,
            this.isMasak ? 'Tamu Komplain! (-1 Reputasi)' : 'Terlalu Berisik! (-1 Reputasi)',
            'danger',
          );
          this.addParticleBurst(v.x, v.y, 'alert');
          v.state = 'LEAVING';
          v.noiseLevel = 0;
          v.targetX = this.entrancePos.x;
          v.targetY = this.entrancePos.y;
        }
      } else if (v.state === 'SUSPICIOUS') {
        v.stateTimer -= dt;
        if (v.stateTimer <= 0) {
          const shelfBooks = BOOK_CATALOG.filter((b) => b.genre === v.targetShelfId);
          v.stolenBook = randomItem(shelfBooks.length ? shelfBooks : BOOK_CATALOG);
          v.state = 'ESCAPING';
          v.targetX = ENTRANCE_POS.x;
          v.targetY = ENTRANCE_POS.y;
          this.addFeedback(v.x, v.y - 38, 'Awas! Pencuri Malam Kabur!', 'warning');
          this.addParticleBurst(v.x, v.y, 'alert');
        }
      }
    }

    this.state.visitors = this.state.visitors.filter((v) => v.x > -500);
  }

  private spawnCustomer(channel: 'counter' | 'drivethru' = 'counter') {
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const effectiveChannel = this.isMasak ? channel : 'counter';
    const maxForChannel = this.isMasak ? Math.min(3, cfg.maxCustomers) : cfg.maxCustomers;

    const activeInChannel = this.state.customers.filter(
      (c) =>
        (c.channel ?? 'counter') === effectiveChannel &&
        (c.state === 'ENTERING' || c.state === 'WAITING'),
    );
    if (activeInChannel.length >= maxForChannel) return;

    const occupiedSlots = new Set(activeInChannel.map((c) => c.slotIndex));
    const openSlot = [0, 1, 2].find((idx) => !occupiedSlots.has(idx));
    if (openSlot === undefined) return;

    const wanted = randomItem(this.isMasak ? MENU_CATALOG : BOOK_CATALOG);
    const isDriveThru = effectiveChannel === 'drivethru';

    const customer: Customer = {
      id: this.nextId(isDriveThru ? 'dt' : 'cust'),
      name: randomItem(VISITOR_NAMES),
      avatarColor: randomItem(AVATAR_COLORS),
      hairColor: randomItem(HAIR_COLORS),
      wantedBook: wanted,
      patience: 100,
      maxPatience: 100,
      slotIndex: openSlot,
      x: isDriveThru ? BOARD_WIDTH + 65 : this.entrancePos.x - 35,
      y: isDriveThru ? DRIVETHRU_QUEUE_SLOTS[0].y : this.entrancePos.y,
      channel: effectiveChannel,
      vehicleColor: isDriveThru ? randomItem(VEHICLE_COLORS) : undefined,
      vehicleKind: isDriveThru ? (Math.random() < 0.72 ? 'car' : 'scooter') : undefined,
      state: 'ENTERING',
    };
    this.state.customers.push(customer);
  }

  private spawnVisitor(role: 'READER' | 'THIEF') {
    const safeRole = this.isMasak ? 'READER' : role;
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const maxVisitors =
      this.state.mode !== 'solo' ? cfg.maxVisitors + 2 : cfg.maxVisitors;
    if (this.state.visitors.length >= maxVisitors) return;

    if (safeRole === 'READER') {
      const takenSeatIds = new Set(this.state.visitors.map((v) => v.seatId).filter(Boolean));
      const freeSeats = READING_SEATS.filter((s) => !takenSeatIds.has(s.id));
      if (freeSeats.length > 0) {
        const seat = randomItem(freeSeats);
        this.state.visitors.push({
          id: this.nextId('vis'),
          name: randomItem(VISITOR_NAMES),
          avatarColor: randomItem(AVATAR_COLORS),
          hairColor: randomItem(HAIR_COLORS),
          role: 'READER',
          state: 'WALKING_TO_SEAT',
          x: this.entrancePos.x + (Math.random() * 26 - 13),
          y: this.entrancePos.y,
          targetX: seat.x,
          targetY: seat.y,
          facing: 'right',
          seatId: seat.id,
          noiseLevel: 0,
          stateTimer: 0,
        });
        return;
      }
    }

    const activeStations = getStationsForRoom(this.state.gameRoom);
    const weightedShelves =
      safeRole === 'THIEF'
        ? [
            SHELF_MAP.langka,
            SHELF_MAP.langka,
            SHELF_MAP.misteri,
            SHELF_MAP.seni,
            SHELF_MAP.sejarah,
            SHELF_MAP.sastra,
          ]
        : activeStations;
    const shelf = randomItem([...weightedShelves]);

    this.state.visitors.push({
      id: this.nextId('vis'),
      name: randomItem(VISITOR_NAMES),
      avatarColor: safeRole === 'THIEF' ? '#334155' : randomItem(AVATAR_COLORS),
      hairColor: randomItem(HAIR_COLORS),
      role: safeRole,
      state: 'BROWSING_SHELF',
      x: this.entrancePos.x + 20,
      y: this.entrancePos.y,
      targetX: shelf.interactX + (Math.random() * 24 - 12),
      targetY: shelf.interactY + (Math.random() * 18 - 9),
      facing: 'left',
      targetShelfId: shelf.id,
      noiseLevel: 0,
      stateTimer: 0,
    });
  }

  private spawnMessPile() {
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    if (this.state.messPiles.length >= cfg.maxMess) return;
    const spots = this.isMasak ? COOKING_MESS_SPOTS : MESS_SPAWN_SPOTS;
    const available = spots.filter(
      (spot) => !this.state.messPiles.some((m) => dist(m.x, m.y, spot.x, spot.y) < 40),
    );
    if (available.length === 0) return;

    const spot = randomItem(available);
    this.state.messPiles.push({
      id: this.nextId('mess'),
      x: spot.x,
      y: spot.y,
      locationLabel: spot.label,
      shelfId: spot.shelfId,
      severity: 1 + Math.floor(Math.random() * 3),
      age: 0,
    });
  }

  private finishShift() {
    this.state.phase = 'SHIFT_SUMMARY';
    const shiftBonus =
      this.state.reputation * 60 + Math.round(this.state.quietness + this.state.orderliness);
    this.addScore(shiftBonus);
    this.addParticleBurst(BOARD_WIDTH / 2, BOARD_HEIGHT / 2, 'sale');
  }

  private addScore(points: number) {
    this.state.score += points;
    if (this.state.score > this.state.highScore) {
      this.state.highScore = this.state.score;
      saveHighScore(this.state.gameRoom, this.state.highScore);
    }
  }

  public showChatBubble(playerId: PlayerSlotId, text: string) {
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const clean = text.trim();
    if (!clean) return;
    const short = clean.length > 26 ? `${clean.slice(0, 25)}…` : clean;
    this.setLibrarianSpeech(lib, short, 3.2);
  }

  private setLibrarianSpeech(lib: LibrarianState, text: string, duration = 1.8) {
    lib.speechBubble = text;
    lib.speechTimer = duration;
  }

  private addFeedback(
    x: number,
    y: number,
    text: string,
    tone: FloatingFeedback['tone'],
  ) {
    this.state.feedbacks.push({
      id: this.nextId('fb'),
      x: this.isSurvival ? x : clamp(x, 85, BOARD_WIDTH - 85),
      y: this.isSurvival ? y : clamp(y, 40, BOARD_HEIGHT - 40),
      text,
      tone,
      createdAt: Date.now(),
    });
  }

  private addParticleBurst(
    x: number,
    y: number,
    kind: ParticleBurst['kind'],
  ) {
    this.state.particleBursts.push({
      id: this.nextId('pb'),
      x,
      y,
      kind,
      createdAt: Date.now(),
    });
  }
}
