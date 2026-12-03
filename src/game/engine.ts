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
  SHELF_MAP,
  SHELVES,
  VEHICLE_COLORS,
  VISITOR_NAMES,
} from './constants.ts';
import type {
  CharacterId,
  Customer,
  DayPhase,
  Difficulty,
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
} from './types.ts';

function highScoreKey(room: GameRoomId): string {
  return room === 'rumah_masak'
    ? 'rumah_masak_high_score_v1'
    : 'lentera_pustaka_high_score_v1';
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
  };
}

function computeDayTime(progress: number): {dayPhase: DayPhase; clockLabel: string} {
  // 0.0 -> 08:00, 1.0 -> 22:00 (14 hours across a shift)
  const totalMinutes = Math.round(8 * 60 + clamp(progress, 0, 1) * 14 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = Math.floor((totalMinutes % 60) / 5) * 5;
  const clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  let dayPhase: DayPhase = 'PAGI';
  if (progress >= 0.72) dayPhase = 'MALAM';
  else if (progress >= 0.52) dayPhase = 'SORE';
  else if (progress >= 0.26) dayPhase = 'SIANG';

  return {dayPhase, clockLabel};
}

export class LibraryGameEngine {
  private state: GameSnapshot;
  private uidCounter = 1;
  private customerSpawnTimer = 4.2;
  private visitorSpawnTimer = 3.0;
  private messSpawnTimer = 11.0;
  private nightAnnounced = false;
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

  private createInitialState(
    gameRoom: GameRoomId,
    difficulty: Difficulty,
    mode: GameMode,
    phase: GamePhase,
    p1Char: CharacterId,
    p2Char: CharacterId,
  ): GameSnapshot {
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const players: LibrarianState[] = [createLibrarian('p1', p1Char, P1_START_POS)];
    if (mode !== 'solo') {
      players.push(createLibrarian('p2', p2Char, P2_START_POS));
    }
    const {dayPhase, clockLabel} = computeDayTime(0);

    return {
      phase,
      gameRoom,
      mode,
      difficulty,
      shift: 1,
      timeRemaining: cfg.shiftDuration,
      shiftDuration: cfg.shiftDuration,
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
      feedbacks: [...this.state.feedbacks],
      particleBursts: [...this.state.particleBursts],
      stats: {...this.state.stats},
      totalStats: {...this.state.totalStats},
    };
  }

  public setGameRoom(gameRoom: GameRoomId) {
    this.state.gameRoom = gameRoom;
    this.state.highScore = loadHighScore(gameRoom);
  }

  public setDifficulty(difficulty: Difficulty) {
    this.state.difficulty = difficulty;
    const cfg = DIFFICULTY_CONFIG[difficulty];
    this.state.shiftDuration = cfg.shiftDuration;
    this.state.timeRemaining = cfg.shiftDuration;
  }

  public startNewGame(options?: {
    gameRoom?: GameRoomId;
    difficulty?: Difficulty;
    mode?: GameMode;
    p1Character?: CharacterId;
    p2Character?: CharacterId;
  }) {
    const room = options?.gameRoom ?? this.state.gameRoom ?? 'rumah_buku';
    const diff = options?.difficulty ?? this.state.difficulty;
    const mode = options?.mode ?? this.state.mode;
    const p1Char = options?.p1Character ?? this.state.players[0]?.characterId ?? 'rama';
    const p2Char = options?.p2Character ?? this.state.players[1]?.characterId ?? 'nona';

    this.state = this.createInitialState(room, diff, mode, 'PLAYING', p1Char, p2Char);
    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.nightAnnounced = false;

    // Calm, uncrowded opening regardless of difficulty
    this.customerSpawnTimer = 3.4;
    this.visitorSpawnTimer = 2.6;
    this.messSpawnTimer = 11.5;

    this.state.players[0].speechBubble =
      room === 'rumah_masak'
        ? 'Selamat pagi! Dapur & Drive-Thru dibuka.'
        : 'Selamat pagi! Perpustakaan dibuka.';
    this.state.players[0].speechTimer = 2.2;
    this.spawnVisitor('READER');
    if (room === 'rumah_masak') {
      // Spawn one early vehicle approaching Drive-Thru so players immediately see the lane
      this.spawnCustomer('drivethru');
    }
  }

  public startNextShift() {
    const nextShift = this.state.shift + 1;
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const duration = cfg.shiftDuration + Math.min(25, (nextShift - 1) * 5);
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
    this.state.feedbacks = [];
    this.state.particleBursts = [];
    this.state.highlightedShelfId = null;
    this.nightAnnounced = false;

    this.state.players = [createLibrarian('p1', p1Char, P1_START_POS)];
    if (this.state.mode !== 'solo') {
      this.state.players.push(createLibrarian('p2', p2Char, P2_START_POS));
    }
    this.state.players[0].speechBubble = `Shift ${nextShift} dimulai!`;
    this.state.players[0].speechTimer = 2.0;

    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.customerSpawnTimer = 3.2;
    this.visitorSpawnTimer = 2.4;
    this.messSpawnTimer = 10.0;
    this.spawnVisitor('READER');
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

  public dropCarriedBook(playerId: PlayerSlotId, bookId: string) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const idx = lib.carriedBooks.findIndex((b) => b.id === bookId);
    if (idx >= 0) {
      const [removed] = lib.carriedBooks.splice(idx, 1);
      this.addFeedback(lib.x, lib.y - 36, `Diletakkan: ${removed.title}`, 'neutral');
    }
  }

  public handleFloorClick(playerId: PlayerSlotId, x: number, y: number) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    lib.activeTask = null;
    const maxY = this.isMasak && x > 520 ? 485 : 558;
    this.manualMoveTargets[lib.id] = {
      x: clamp(x, 122, 878),
      y: clamp(y, 120, maxY),
    };
  }

  public handleShelfClick(playerId: PlayerSlotId, shelfId: GenreId) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    const shelf = SHELF_MAP[shelfId];
    if (!lib || !shelf) return;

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
    if (this.state.phase !== 'PLAYING') return;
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
    if (this.state.phase !== 'PLAYING') return;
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
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    const visitor = this.state.visitors.find((v) => v.id === visitorId);
    if (!lib || !visitor) return;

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

  public triggerNearestInteraction(playerId: PlayerSlotId) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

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

    // 1. Shift Timer & Day/Night Cycle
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

    // Gradual pacing ramp: starts calm (0.55x) and builds steadily up to ~1.12x
    const coopBoost = this.state.mode !== 'solo' ? 1.18 : 1.0;
    const shiftEscalation = 1 + (this.state.shift - 1) * 0.12;
    const gradualWave = 0.55 + progress * 0.58;
    const spawnPace = gradualWave * shiftEscalation * coopBoost;

    // 2. Spawners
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
      // Thieves ONLY exist in Rumah Buku at Night (MALAM)! Never in Rumah Masak.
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

    // 3. Update All Active Players
    for (const lib of this.state.players) {
      this.updateLibrarian(lib, dt);
    }

    // 4. Update Customers (Kasir & Drive-Thru)
    this.updateCustomers(dt, cfg.patienceDrain * (1 + (this.state.shift - 1) * 0.1));

    // 5. Update Visitors
    this.updateVisitors(dt, cfg.noiseChance * (0.75 + progress * 0.45));

    // 6. Mess age & Metrics
    for (const mess of this.state.messPiles) {
      mess.age += dt;
    }
    const noisyCount = this.state.visitors.filter((v) => v.state === 'NOISY').length;
    const targetQuiet = clamp(100 - noisyCount * 28, 12, 100);
    this.state.quietness += (targetQuiet - this.state.quietness) * Math.min(1, dt * 3);

    const targetOrder = clamp(100 - this.state.messPiles.length * 16, 10, 100);
    this.state.orderliness += (targetOrder - this.state.orderliness) * Math.min(1, dt * 3);

    // 7. Prune old feedbacks & particle bursts
    const now = Date.now();
    this.state.feedbacks = this.state.feedbacks.filter((f) => now - f.createdAt < 1150);
    this.state.particleBursts = this.state.particleBursts.filter((p) => now - p.createdAt < 900);

    // 8. Check Game Over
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

  private updateLibrarian(lib: LibrarianState, dt: number) {
    if (lib.speechTimer > 0) {
      lib.speechTimer -= dt;
      if (lib.speechTimer <= 0) {
        lib.speechBubble = null;
      }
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

    if (kx !== 0 || ky !== 0) {
      lib.activeTask = null;
      this.manualMoveTargets[lib.id] = null;
      const mag = Math.max(1, Math.hypot(kx, ky));
      const speed = 335;
      const nextX = clamp(lib.x + (kx / mag) * speed * dt, 118, 882);
      const maxY = this.isMasak && nextX > 520 ? 485 : 570;
      lib.x = nextX;
      lib.y = clamp(lib.y + (ky / mag) * speed * dt, 115, maxY);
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
      const reachThreshold = lib.activeTask.type === 'CATCH_THIEF' ? 40 : 25;

      if (d > reachThreshold) {
        const speed = lib.activeTask.type === 'CATCH_THIEF' ? 395 : 335;
        const dx = lib.activeTask.targetX - lib.x;
        const dy = lib.activeTask.targetY - lib.y;
        lib.x += (dx / d) * speed * dt;
        lib.y += (dy / d) * speed * dt;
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
        const speed = 335;
        const dx = target.x - lib.x;
        const dy = target.y - lib.y;
        lib.x += (dx / d) * speed * dt;
        lib.y += (dy / d) * speed * dt;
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
      x: clamp(x, 85, BOARD_WIDTH - 85),
      y: clamp(y, 40, BOARD_HEIGHT - 40),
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
