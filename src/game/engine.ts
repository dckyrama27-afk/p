import {
  AVATAR_COLORS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BOOK_CATALOG,
  CHARACTER_PROFILES,
  COUNTER_INTERACT_POS,
  CUSTOMER_QUEUE_SLOTS,
  DIFFICULTY_CONFIG,
  ENTRANCE_POS,
  HAIR_COLORS,
  MESS_SPAWN_SPOTS,
  NOISE_PHRASES,
  P1_START_POS,
  P2_START_POS,
  READING_SEATS,
  SHELVES,
  SHELF_MAP,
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
  GameSnapshot,
  GenreId,
  LibrarianState,
  ParticleBurst,
  PlayerSlotId,
  ShiftStats,
} from './types.ts';

const HIGH_SCORE_KEY = 'lentera_pustaka_high_score_v1';

function emptyStats(): ShiftStats {
  return {
    booksSold: 0,
    booksTidied: 0,
    readersShushed: 0,
    thievesCaught: 0,
    stolenBooksLost: 0,
    angryCustomers: 0,
  };
}

function loadHighScore(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(HIGH_SCORE_KEY, String(score));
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
    this.state = this.createInitialState('normal', 'solo', 'TITLE_MENU', 'rama', 'nona');
  }

  private nextId(prefix: string): string {
    this.uidCounter += 1;
    return `${prefix}-${this.uidCounter}`;
  }

  private createInitialState(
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
      mode,
      difficulty,
      shift: 1,
      timeRemaining: cfg.shiftDuration,
      shiftDuration: cfg.shiftDuration,
      dayProgress: 0,
      dayPhase,
      clockLabel,
      score: 0,
      highScore: loadHighScore(),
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

  public setDifficulty(difficulty: Difficulty) {
    this.state.difficulty = difficulty;
    const cfg = DIFFICULTY_CONFIG[difficulty];
    this.state.shiftDuration = cfg.shiftDuration;
    this.state.timeRemaining = cfg.shiftDuration;
  }

  public startNewGame(options?: {
    difficulty?: Difficulty;
    mode?: GameMode;
    p1Character?: CharacterId;
    p2Character?: CharacterId;
  }) {
    const diff = options?.difficulty ?? this.state.difficulty;
    const mode = options?.mode ?? this.state.mode;
    const p1Char = options?.p1Character ?? this.state.players[0]?.characterId ?? 'rama';
    const p2Char = options?.p2Character ?? this.state.players[1]?.characterId ?? 'nona';

    this.state = this.createInitialState(diff, mode, 'PLAYING', p1Char, p2Char);
    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.nightAnnounced = false;

    // Calm, uncrowded opening regardless of difficulty
    this.customerSpawnTimer = 3.8;
    this.visitorSpawnTimer = 2.6;
    this.messSpawnTimer = 11.5;

    this.state.players[0].speechBubble = 'Selamat pagi! Perpustakaan dibuka.';
    this.state.players[0].speechTimer = 2.2;
    this.spawnVisitor('READER');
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
    this.manualMoveTargets[lib.id] = {
      x: clamp(x, 122, 878),
      y: clamp(y, 120, 560),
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
      label: `Mencari di ${shelf.shortLabel}`,
    };
  }

  public handleCounterOrCustomerClick(playerId: PlayerSlotId, customerId?: string) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    this.manualMoveTargets[lib.id] = null;

    const waitingCustomers = this.state.customers.filter((c) => c.state === 'WAITING');
    const targetCustomer = customerId
      ? waitingCustomers.find((c) => c.id === customerId)
      : waitingCustomers[0];

    if (!targetCustomer) {
      this.manualMoveTargets[lib.id] = {...COUNTER_INTERACT_POS};
      return;
    }

    const carriesWanted = lib.carriedBooks.some((b) =>
      waitingCustomers.some((c) => c.wantedBook.id === b.id),
    );

    if (!carriesWanted && targetCustomer) {
      this.state.highlightedShelfId = targetCustomer.wantedBook.genre;
      const shelf = SHELF_MAP[targetCustomer.wantedBook.genre];
      this.setLibrarianSpeech(lib, `Ambil di ${shelf.label}`, 2.1);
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
      targetX: COUNTER_INTERACT_POS.x,
      targetY: COUNTER_INTERACT_POS.y,
      duration: 0.25,
      elapsed: 0,
      label: 'Melayani Pembeli',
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
      label: 'Merapikan Buku',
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
        label: 'Menegur Pembaca Berisik',
      };
      return;
    }

    if (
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
      targetY: clamp(visitor.y + 36, 120, 560),
      duration: 0.14,
      elapsed: 0,
      label: 'Menyapa Pengunjung',
    };
  }

  public triggerNearestInteraction(playerId: PlayerSlotId) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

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

    if (dist(lib.x, lib.y, COUNTER_INTERACT_POS.x, COUNTER_INTERACT_POS.y) < 135) {
      this.handleCounterOrCustomerClick(lib.id);
      return;
    }

    const nearShelf = SHELVES.find((s) => dist(lib.x, lib.y, s.interactX, s.interactY) < 130);
    if (nearShelf) {
      this.handleShelfClick(lib.id, nearShelf.id);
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
        'Malam Tiba! Waspada Pencuri Koleksi!',
        'warning',
      );
      this.addParticleBurst(ENTRANCE_POS.x, ENTRANCE_POS.y - 20, 'alert');
      // Spawn the first night prowler shortly after nightfall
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
      this.spawnCustomer();
      this.customerSpawnTimer = cfg.customerInterval * (0.9 + Math.random() * 0.3);
    }

    this.visitorSpawnTimer -= dt * spawnPace;
    if (this.visitorSpawnTimer <= 0) {
      // Thieves ONLY appear at Night (MALAM)!
      const isThief =
        this.state.dayPhase === 'MALAM' && Math.random() < cfg.nightThiefChance;
      this.spawnVisitor(isThief ? 'THIEF' : 'READER');
      this.visitorSpawnTimer =
        this.state.dayPhase === 'MALAM'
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

    // 4. Update Customers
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
        saveHighScore(this.state.highScore);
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

    // Analog joystick or keyboard input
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
      lib.x = clamp(lib.x + (kx / mag) * speed * dt, 118, 882);
      lib.y = clamp(lib.y + (ky / mag) * speed * dt, 115, 575);
      if (kx < -0.08) lib.facing = 'left';
      if (kx > 0.08) lib.facing = 'right';
      lib.isMoving = true;
      lib.walkPhase += dt * 11;
      return;
    }

    // Active Task tracking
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

    // Manual floor click movement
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
          this.addFeedback(lib.x, lib.y - 34, 'Tas Penuh!', 'warning');
          this.addParticleBurst(lib.x, lib.y, 'alert');
          return;
        }
        const shelfBooks = BOOK_CATALOG.filter((b) => b.genre === shelfId);
        const waitingCustomers = this.state.customers.filter((c) => c.state === 'WAITING');
        const allCarriedIds = new Set(
          this.state.players.flatMap((p) => p.carriedBooks.map((b) => b.id)),
        );
        const neededBook = waitingCustomers
          .map((c) => c.wantedBook)
          .find((wb) => wb.genre === shelfId && !allCarriedIds.has(wb.id));
        const fallbackNeeded = waitingCustomers
          .map((c) => c.wantedBook)
          .find((wb) => wb.genre === shelfId && !lib.carriedBooks.some((cb) => cb.id === wb.id));
        const picked = neededBook ?? fallbackNeeded ?? randomItem(shelfBooks);

        lib.carriedBooks.push(picked);
        if (this.state.highlightedShelfId === shelfId) {
          this.state.highlightedShelfId = null;
        }
        this.setLibrarianSpeech(lib, `Ketemu: ${picked.title}`, 1.7);
        this.addFeedback(lib.x, lib.y - 34, `+ ${picked.title}`, 'neutral');
        this.addParticleBurst(lib.x, lib.y - 10, 'pickup');
        break;
      }

      case 'SERVE_CUSTOMER': {
        let soldAny = false;
        for (const customer of this.state.customers) {
          if (customer.state !== 'WAITING') continue;
          const bookIdx = lib.carriedBooks.findIndex((b) => b.id === customer.wantedBook.id);
          if (bookIdx >= 0) {
            const [soldBook] = lib.carriedBooks.splice(bookIdx, 1);
            customer.state = 'SATISFIED';
            this.bumpCombo();
            const speedBonus = Math.round(customer.patience * 0.5);
            const earned = Math.round((soldBook.price + speedBonus) * this.comboBonusMultiplier());
            this.addScore(earned);
            this.state.stats.booksSold += 1;
            this.state.totalStats.booksSold += 1;
            this.addFeedback(
              customer.x,
              customer.y - 42,
              `+${earned} Terjual!${this.state.combo > 1 ? ` (x${this.state.combo})` : ''}`,
              'positive',
            );
            this.addParticleBurst(customer.x, customer.y - 12, 'sale');
            soldAny = true;
          }
        }
        if (soldAny) {
          this.setLibrarianSpeech(lib, 'Terima kasih!', 1.6);
        } else {
          this.setLibrarianSpeech(lib, 'Belum bawa buku yang cocok.', 1.5);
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
          this.setLibrarianSpeech(lib, 'Sudah rapi kembali!', 1.4);
          this.addFeedback(mess.x, mess.y - 26, `+${pts} Rapi!`, 'positive');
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
          this.setLibrarianSpeech(lib, 'Ssst! Harap tenang!', 1.9);
          this.addFeedback(reader.x, reader.y - 34, `+${pts} Tenang!`, 'positive');
          this.addParticleBurst(reader.x, reader.y - 8, 'shush');
        }
        break;
      }

      case 'CATCH_THIEF': {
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
        this.setLibrarianSpeech(lib, 'Selamat membaca!', 1.2);
        break;
      }
    }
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

    for (const c of this.state.customers) {
      if (c.state === 'ENTERING') {
        const slot = CUSTOMER_QUEUE_SLOTS[c.slotIndex];
        const d = dist(c.x, c.y, slot.x, slot.y);
        if (d > 6) {
          const speed = 155;
          c.x += ((slot.x - c.x) / d) * speed * dt;
          c.y += ((slot.y - c.y) / d) * speed * dt;
        } else {
          c.x = slot.x;
          c.y = slot.y;
          c.state = 'WAITING';
        }
      } else if (c.state === 'WAITING') {
        c.patience -= patienceDrainRate * messPenalty * dt;
        if (c.patience <= 0) {
          c.patience = 0;
          c.state = 'ANGRY';
          this.state.reputation -= 1;
          this.state.combo = 1;
          this.state.comboTimer = 0;
          this.state.stats.angryCustomers += 1;
          this.state.totalStats.angryCustomers += 1;
          this.state.lastIncident = `${c.name} kecewa karena terlalu lama menunggu buku.`;
          this.addFeedback(c.x, c.y - 36, 'Pembeli Kecewa (-1 Reputasi)', 'danger');
          this.addParticleBurst(c.x, c.y, 'alert');
        }
      } else if (c.state === 'SATISFIED' || c.state === 'ANGRY') {
        const d = dist(c.x, c.y, ENTRANCE_POS.x, ENTRANCE_POS.y);
        if (d > 8) {
          const speed = 175;
          c.x += ((ENTRANCE_POS.x - c.x) / d) * speed * dt;
          c.y += ((ENTRANCE_POS.y - c.y) / d) * speed * dt;
        } else {
          c.x = -999;
        }
      }
    }

    this.state.customers = this.state.customers.filter((c) => c.x > -500);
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
            if (v.role === 'THIEF') {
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
              ENTRANCE_POS.x,
              ENTRANCE_POS.y - 44,
              'Buku Dicuri! (-1 Reputasi)',
              'danger',
            );
            this.addParticleBurst(ENTRANCE_POS.x, ENTRANCE_POS.y - 16, 'alert');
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
            v.noisePhrase = randomItem(NOISE_PHRASES);
          } else {
            v.state = 'LEAVING';
            v.targetX = ENTRANCE_POS.x;
            v.targetY = ENTRANCE_POS.y;
          }
        }
      } else if (v.state === 'NOISY') {
        v.noiseLevel += 8.6 * dt;
        if (v.noiseLevel >= 100) {
          this.state.reputation -= 1;
          this.state.combo = 1;
          this.state.comboTimer = 0;
          this.state.lastIncident = `${v.name} terlalu berisik dan mengganggu ruang baca!`;
          this.addFeedback(v.x, v.y - 36, 'Terlalu Berisik! (-1 Reputasi)', 'danger');
          this.addParticleBurst(v.x, v.y, 'alert');
          v.state = 'LEAVING';
          v.noiseLevel = 0;
          v.targetX = ENTRANCE_POS.x;
          v.targetY = ENTRANCE_POS.y;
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

  private spawnCustomer() {
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const activeCount = this.state.customers.filter(
      (c) => c.state === 'ENTERING' || c.state === 'WAITING',
    ).length;
    if (activeCount >= cfg.maxCustomers) return;

    const occupiedSlots = new Set(
      this.state.customers
        .filter((c) => c.state === 'ENTERING' || c.state === 'WAITING')
        .map((c) => c.slotIndex),
    );
    const openSlot = [0, 1, 2].find((idx) => !occupiedSlots.has(idx));
    if (openSlot === undefined) return;

    const wanted = randomItem(BOOK_CATALOG);
    const customer: Customer = {
      id: this.nextId('cust'),
      name: randomItem(VISITOR_NAMES),
      avatarColor: randomItem(AVATAR_COLORS),
      hairColor: randomItem(HAIR_COLORS),
      wantedBook: wanted,
      patience: 100,
      maxPatience: 100,
      slotIndex: openSlot,
      x: ENTRANCE_POS.x - 45,
      y: ENTRANCE_POS.y,
      state: 'ENTERING',
    };
    this.state.customers.push(customer);
  }

  private spawnVisitor(role: 'READER' | 'THIEF') {
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const maxVisitors =
      this.state.mode !== 'solo' ? cfg.maxVisitors + 2 : cfg.maxVisitors;
    if (this.state.visitors.length >= maxVisitors) return;

    if (role === 'READER') {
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
          x: ENTRANCE_POS.x + (Math.random() * 30 - 15),
          y: ENTRANCE_POS.y,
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

    const weightedShelves =
      role === 'THIEF'
        ? [
            SHELF_MAP.langka,
            SHELF_MAP.langka,
            SHELF_MAP.misteri,
            SHELF_MAP.seni,
            SHELF_MAP.sejarah,
            SHELF_MAP.sastra,
          ]
        : SHELVES;
    const shelf = randomItem([...weightedShelves]);

    this.state.visitors.push({
      id: this.nextId('vis'),
      name: randomItem(VISITOR_NAMES),
      avatarColor: role === 'THIEF' ? '#334155' : randomItem(AVATAR_COLORS),
      hairColor: randomItem(HAIR_COLORS),
      role,
      state: 'BROWSING_SHELF',
      x: ENTRANCE_POS.x + 25,
      y: ENTRANCE_POS.y,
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
    const available = MESS_SPAWN_SPOTS.filter(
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
      saveHighScore(this.state.highScore);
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
