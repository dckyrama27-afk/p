import {
  AVATAR_COLORS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BOOK_CATALOG,
  CHARACTER_PROFILES,
  COOKING_MESS_SPOTS,
  COUNTER_INTERACT_POS,
  createInitialOutdoorNodes,
  CUSTOMER_QUEUE_SLOTS,
  DIFFICULTY_CONFIG,
  DINER_CALL_PHRASES,
  DRIVETHRU_INTERACT_POS,
  DRIVETHRU_QUEUE_SLOTS,
  ENTRANCE_POS,
  getStationsForRoom,
  HAIR_COLORS,
  LONG_ROAD_VEHICLES,
  MASAK_COUNTER_INTERACT_POS,
  MASAK_COUNTER_QUEUE_SLOTS,
  MASAK_ENTRANCE_POS,
  MENU_CATALOG,
  MESS_SPAWN_SPOTS,
  NOISE_PHRASES,
  OUTDOOR_CAR_START_POS,
  OUTDOOR_COOKED_ITEMS,
  OUTDOOR_CRAFT_ITEMS,
  OUTDOOR_FISH_ITEMS,
  OUTDOOR_FORAGE_ITEMS,
  OUTDOOR_HEIGHT,
  OUTDOOR_MEAT_ITEMS,
  OUTDOOR_P1_START_POS,
  OUTDOOR_P2_START_POS,
  OUTDOOR_TENT_POS,
  OUTDOOR_WIDTH,
  P1_START_POS,
  P2_START_POS,
  READING_SEATS,
  SHELF_MAP,
  VEHICLE_COLORS,
  VISITOR_NAMES,
  WEAPON_CATALOG,
  WEATHER_CYCLE,
  WEATHER_LABELS,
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
  LongRoadState,
  LongRoadTrafficCar,
  LongRoadVehicleKind,
  OutdoorCampState,
  OutdoorWildlife,
  OutdoorWorldState,
  OutdoorZombie,
  ParticleBurst,
  PlayerSlotId,
  ShiftStats,
  WeaponId,
  WeatherType,
} from './types.ts';

function highScoreKey(room: GameRoomId): string {
  if (room === 'rumah_masak') return 'rumah_masak_high_score_v1';
  if (room === 'outdoor') return 'rumah_outdoor_high_score_v1';
  if (room === 'long_road') return 'rumah_long_road_high_score_v1';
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
    equippedWeapon: 'tangan',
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
  private selectedLongRoadVehicle: LongRoadVehicleKind = 'mobil';
  private longRoadNitroBurstTimer = 0;
  private longRoadTrafficTimer = 1.2;
  private outdoorAutoDayDuration = 96; // seconds per full day loop in Outdoor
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

  private get isOutdoor(): boolean {
    return this.state.gameRoom === 'outdoor';
  }

  private get isLongRoad(): boolean {
    return this.state.gameRoom === 'long_road';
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

  private createOutdoorWildlife(): OutdoorWildlife[] {
    const spots: Array<{species: OutdoorWildlife['species']; name: string; x: number; y: number}> = [
      {species: 'rabbit', name: 'Kelinci Hutan', x: 1620, y: 460},
      {species: 'deer', name: 'Rusa Muda', x: 1940, y: 360},
      {species: 'rabbit', name: 'Kelinci Abu', x: 1880, y: 890},
      {species: 'deer', name: 'Rusa Rimba', x: 2050, y: 1120},
      {species: 'duck', name: 'Bebek Liar', x: 640, y: 520},
      {species: 'rabbit', name: 'Kelinci Cokelat', x: 1480, y: 1250},
      {species: 'deer', name: 'Rusa Utara', x: 1310, y: 260},
      {species: 'duck', name: 'Bebek Danau', x: 690, y: 980},
    ];
    return spots.map((s, idx) => ({
      id: `wild-${idx + 1}`,
      species: s.species,
      name: s.name,
      x: s.x,
      y: s.y,
      targetX: s.x,
      targetY: s.y,
      facing: idx % 2 === 0 ? 'left' : 'right',
      state: 'ROAMING',
      timer: 1 + idx * 0.5,
    }));
  }

  private createOutdoorWorld(prevCamp?: OutdoorCampState): OutdoorWorldState {
    return {
      nodes: createInitialOutdoorNodes(),
      wildlife: this.createOutdoorWildlife(),
      zombies: [],
      car: {
        x: OUTDOOR_CAR_START_POS.x,
        y: OUTDOOR_CAR_START_POS.y,
        angle: 0,
        speed: 0,
        driverId: null,
        color: '#d97706',
      },
      weather: 'CERAH',
      weatherTimer: 32,
      weatherIntensity: 0,
      lightningFlash: 0,
      zombieSpawnTimer: 4.5,
      materials: {
        kayu: 4,
        batu: 2,
        besi: 2,
        herba: 1,
        tali: 2,
      },
      unlockedWeapons: ['tangan'],
      camp: prevCamp
        ? {...prevCamp, tentBuilt: true}
        : {
            campfireLevel: 1,
            tentBuilt: true,
            dockUpgraded: false,
            lanternsLit: false,
            baseHp: 220,
            baseMaxHp: 220,
            fishCaught: 0,
            gameHunted: 0,
            mealsCooked: 0,
            craftsDone: 0,
            zombiesDefeated: 0,
            wave: 1,
            activeQuestLabel: 'Craft Senjata di Meja / Base Tenda',
            activeQuestTarget: 1,
            activeQuestProgress: 0,
            activeQuestKind: 'craft',
          },
    };
  }

  private createLongRoadState(vehicleKind: LongRoadVehicleKind): LongRoadState {
    const spec = LONG_ROAD_VEHICLES[vehicleKind];
    return {
      vehicleKind,
      playerX: 0,
      steerAngle: 0,
      distanceMeters: 0,
      speedKmh: 0,
      maxSpeedKmh: spec.topSpeedKmh,
      nitro: 100,
      nitroActive: false,
      trackCurve: 0,
      trackHill: 0,
      biome: 'Depan Rumah',
      nearMissCount: 0,
      weather: 'CERAH',
      weatherTimer: 34,
      traffic: [],
      hitFlash: 0,
    };
  }

  private createInitialState(
    gameRoom: GameRoomId,
    difficulty: Difficulty,
    mode: GameMode,
    phase: GamePhase,
    p1Char: CharacterId,
    p2Char: CharacterId,
    longRoadVehicle?: LongRoadVehicleKind,
  ): GameSnapshot {
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const p1Pos = gameRoom === 'outdoor' ? OUTDOOR_P1_START_POS : P1_START_POS;
    const p2Pos = gameRoom === 'outdoor' ? OUTDOOR_P2_START_POS : P2_START_POS;
    const players: LibrarianState[] = [createLibrarian('p1', p1Char, p1Pos)];
    if (mode !== 'solo') {
      players.push(createLibrarian('p2', p2Char, p2Pos));
    }
    const {dayPhase, clockLabel} = computeDayTime(0);
    const shiftDuration =
      gameRoom === 'outdoor'
        ? this.outdoorAutoDayDuration
        : gameRoom === 'long_road'
          ? 9999
          : cfg.shiftDuration;

    const vehicle = longRoadVehicle ?? this.selectedLongRoadVehicle;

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
      outdoor: gameRoom === 'outdoor' ? this.createOutdoorWorld() : undefined,
      longRoad: gameRoom === 'long_road' ? this.createLongRoadState(vehicle) : undefined,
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
      outdoor: this.state.outdoor
        ? {
            nodes: this.state.outdoor.nodes.map((n) => ({...n})),
            wildlife: this.state.outdoor.wildlife.map((w) => ({...w})),
            zombies: this.state.outdoor.zombies.map((z) => ({...z})),
            car: {...this.state.outdoor.car},
            weather: this.state.outdoor.weather,
            weatherTimer: this.state.outdoor.weatherTimer,
            weatherIntensity: this.state.outdoor.weatherIntensity,
            lightningFlash: this.state.outdoor.lightningFlash,
            zombieSpawnTimer: this.state.outdoor.zombieSpawnTimer,
            materials: {...this.state.outdoor.materials},
            unlockedWeapons: [...this.state.outdoor.unlockedWeapons],
            camp: {...this.state.outdoor.camp},
          }
        : undefined,
      longRoad: this.state.longRoad
        ? {
            ...this.state.longRoad,
            traffic: this.state.longRoad.traffic.map((t) => ({...t})),
          }
        : undefined,
      feedbacks: [...this.state.feedbacks],
      particleBursts: [...this.state.particleBursts],
      stats: {...this.state.stats},
      totalStats: {...this.state.totalStats},
    };
  }

  public setGameRoom(gameRoom: GameRoomId) {
    this.state.gameRoom = gameRoom;
    this.state.highScore = loadHighScore(gameRoom);
    this.state.outdoor = gameRoom === 'outdoor' ? this.createOutdoorWorld() : undefined;
    this.state.longRoad =
      gameRoom === 'long_road' ? this.createLongRoadState(this.selectedLongRoadVehicle) : undefined;
  }

  public setLongRoadVehicle(vehicle: LongRoadVehicleKind) {
    this.selectedLongRoadVehicle = vehicle;
    if (this.state.longRoad) {
      this.state.longRoad.vehicleKind = vehicle;
      this.state.longRoad.maxSpeedKmh = LONG_ROAD_VEHICLES[vehicle].topSpeedKmh;
    }
  }

  public setDifficulty(difficulty: Difficulty) {
    this.state.difficulty = difficulty;
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const dur = this.isOutdoor
      ? this.outdoorAutoDayDuration
      : this.isLongRoad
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
    longRoadVehicle?: LongRoadVehicleKind;
  }) {
    const room = options?.gameRoom ?? this.state.gameRoom ?? 'rumah_buku';
    const diff = options?.difficulty ?? this.state.difficulty;
    const mode = options?.mode ?? this.state.mode;
    const p1Char = options?.p1Character ?? this.state.players[0]?.characterId ?? 'rama';
    const p2Char = options?.p2Character ?? this.state.players[1]?.characterId ?? 'nona';
    if (options?.longRoadVehicle) {
      this.selectedLongRoadVehicle = options.longRoadVehicle;
    }

    this.state = this.createInitialState(
      room,
      diff,
      mode,
      'PLAYING',
      p1Char,
      p2Char,
      this.selectedLongRoadVehicle,
    );
    this.manualMoveTargets = {p1: null, p2: null};
    this.analogMoveByPlayer = {p1: {vx: 0, vy: 0}, p2: {vx: 0, vy: 0}};
    this.pressedKeysByPlayer = {p1: new Set(), p2: new Set()};
    this.nightAnnounced = false;
    this.longRoadNitroBurstTimer = 0;
    this.longRoadTrafficTimer = 1.4;

    this.customerSpawnTimer = 3.4;
    this.visitorSpawnTimer = 2.6;
    this.messSpawnTimer = 11.5;

    this.state.players[0].speechBubble =
      room === 'outdoor'
        ? 'Waspada Zombie! Craft senjata & jelajah!'
        : room === 'long_road'
          ? 'Start dari depan rumah! Gas penuh!'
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
    if (room === 'outdoor' && this.state.outdoor) {
      this.spawnOutdoorZombie();
      this.spawnOutdoorZombie();
    }
    if (room === 'long_road' && this.state.longRoad) {
      this.spawnLongRoadTraffic(210);
      this.spawnLongRoadTraffic(360);
    }
  }

  public startNextShift() {
    const nextShift = this.state.shift + 1;
    const cfg = DIFFICULTY_CONFIG[this.state.difficulty];
    const duration = this.isOutdoor
      ? this.outdoorAutoDayDuration
      : cfg.shiftDuration + Math.min(25, (nextShift - 1) * 5);
    const p1Char = this.state.players[0]?.characterId ?? 'rama';
    const p2Char = this.state.players[1]?.characterId ?? 'nona';
    const prevCamp = this.state.outdoor?.camp;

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

    const p1Pos = this.isOutdoor ? OUTDOOR_P1_START_POS : P1_START_POS;
    const p2Pos = this.isOutdoor ? OUTDOOR_P2_START_POS : P2_START_POS;
    this.state.players = [createLibrarian('p1', p1Char, p1Pos)];
    if (this.state.mode !== 'solo') {
      this.state.players.push(createLibrarian('p2', p2Char, p2Pos));
    }
    this.state.players[0].speechBubble = this.isOutdoor
      ? `Hari Survival #${nextShift}!`
      : `Shift ${nextShift} dimulai!`;
    this.state.players[0].speechTimer = 2.0;

    if (this.isOutdoor) {
      this.state.outdoor = this.createOutdoorWorld(prevCamp);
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
      this.selectedLongRoadVehicle,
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

  // ---- OUTDOOR WEAPON CRAFTING, VEHICLE, BASE & COMBAT ----

  public craftWeapon(playerId: PlayerSlotId, weaponId: WeaponId): boolean {
    if (!this.isOutdoor || !this.state.outdoor) return false;
    const lib = this.getPlayer(playerId);
    const recipe = WEAPON_CATALOG[weaponId];
    if (!lib || !recipe || weaponId === 'tangan') return false;

    const outdoor = this.state.outdoor;
    if (outdoor.unlockedWeapons.includes(weaponId)) {
      lib.equippedWeapon = weaponId;
      this.setLibrarianSpeech(lib, `Pakai ${recipe.name}`, 1.6);
      return true;
    }

    const entries = Object.entries(recipe.cost) as Array<[keyof typeof outdoor.materials, number]>;
    const hasEnough = entries.every(([mat, amt]) => (outdoor.materials[mat] ?? 0) >= amt);
    if (!hasEnough) {
      this.addFeedback(lib.x, lib.y - 38, 'Bahan Crafting Belum Cukup!', 'warning');
      return false;
    }

    for (const [mat, amt] of entries) {
      outdoor.materials[mat] = Math.max(0, outdoor.materials[mat] - amt);
    }

    outdoor.unlockedWeapons.push(weaponId);
    lib.equippedWeapon = weaponId;
    outdoor.camp.craftsDone += 1;
    this.addScore(220);
    this.advanceOutdoorQuest('craft');
    this.setLibrarianSpeech(lib, `Rakit: ${recipe.name}!`, 2.0);
    this.addFeedback(lib.x, lib.y - 44, `+220 Craft: ${recipe.name}!`, 'positive');
    this.addParticleBurst(lib.x, lib.y, 'tidy');
    return true;
  }

  public equipWeapon(playerId: PlayerSlotId, weaponId: WeaponId) {
    if (!this.isOutdoor || !this.state.outdoor) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    if (weaponId === 'tangan' || this.state.outdoor.unlockedWeapons.includes(weaponId)) {
      lib.equippedWeapon = weaponId;
      this.setLibrarianSpeech(lib, `Senjata: ${WEAPON_CATALOG[weaponId].name}`, 1.4);
    }
  }

  public toggleEnterBase(playerId: PlayerSlotId, enter?: boolean) {
    if (!this.isOutdoor || !this.state.outdoor) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    const wantEnter = enter !== undefined ? enter : !lib.insideBase;
    if (wantEnter) {
      if (lib.drivingCar) {
        this.toggleOutdoorCar(playerId);
      }
      lib.activeTask = null;
      this.manualMoveTargets[lib.id] = null;
      lib.insideBase = true;
      lib.x = OUTDOOR_TENT_POS.x;
      lib.y = OUTDOOR_TENT_POS.y + 42;
      this.setLibrarianSpeech(lib, 'Masuk Base Tenda', 1.4);
    } else {
      lib.insideBase = false;
      lib.x = OUTDOOR_TENT_POS.x;
      lib.y = OUTDOOR_TENT_POS.y + 62;
      this.setLibrarianSpeech(lib, 'Keluar Base', 1.2);
    }
  }

  public restInBase(playerId: PlayerSlotId) {
    if (!this.isOutdoor || !this.state.outdoor) return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    const healed = Math.min(lib.maxHp - lib.hp, 45);
    lib.hp = Math.min(lib.maxHp, lib.hp + 45);
    this.addFeedback(lib.x, lib.y - 34, healed > 0 ? `+${healed} HP Pulih!` : 'HP Penuh!', 'positive');
    this.setLibrarianSpeech(lib, 'Segar kembali!', 1.5);
  }

  public repairBase(playerId: PlayerSlotId) {
    if (!this.isOutdoor || !this.state.outdoor) return;
    const outdoor = this.state.outdoor;
    const lib = this.getPlayer(playerId);
    if (!lib) return;
    if (outdoor.camp.baseHp >= outdoor.camp.baseMaxHp) {
      this.addFeedback(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y - 45, 'Pertahanan Base Penuh!', 'neutral');
      return;
    }
    if (outdoor.materials.kayu < 2) {
      this.addFeedback(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y - 45, 'Butuh 2 Kayu untuk Perbaiki!', 'warning');
      return;
    }
    outdoor.materials.kayu -= 2;
    outdoor.camp.baseHp = Math.min(outdoor.camp.baseMaxHp, outdoor.camp.baseHp + 60);
    this.addScore(110);
    this.addFeedback(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y - 48, '+60 HP Base Diperkuat!', 'positive');
    this.addParticleBurst(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y, 'tidy');
  }

  public toggleOutdoorCar(playerId: PlayerSlotId) {
    if (!this.isOutdoor || !this.state.outdoor) return;
    const outdoor = this.state.outdoor;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    if (lib.drivingCar) {
      lib.drivingCar = false;
      if (outdoor.car.driverId === lib.id) {
        outdoor.car.driverId = null;
        outdoor.car.speed = 0;
      }
      const exitPos = this.clampPlayerPos(outdoor.car.x - 42, outdoor.car.y + 42);
      lib.x = exitPos.x;
      lib.y = exitPos.y;
      this.setLibrarianSpeech(lib, 'Turun dari Mobil', 1.3);
      return;
    }

    if (outdoor.car.driverId !== null) {
      this.setLibrarianSpeech(lib, 'Mobil sedang dikemudikan!', 1.4);
      return;
    }

    if (dist(lib.x, lib.y, outdoor.car.x, outdoor.car.y) > 175) {
      this.setLibrarianSpeech(lib, 'Dekati Mobil dulu!', 1.4);
      return;
    }

    lib.insideBase = false;
    lib.activeTask = null;
    this.manualMoveTargets[lib.id] = null;
    lib.drivingCar = true;
    outdoor.car.driverId = lib.id;
    lib.x = outdoor.car.x;
    lib.y = outdoor.car.y;
    this.setLibrarianSpeech(lib, 'Jalan-jalan naik Mobil!', 1.7);
    this.addFeedback(outdoor.car.x, outdoor.car.y - 44, 'Mengemudi Mobil!', 'positive');
  }

  public attackZombie(playerId: PlayerSlotId, zombieId?: string): boolean {
    if (!this.isOutdoor || !this.state.outdoor) return false;
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase || lib.attackCooldown > 0) return false;

    const outdoor = this.state.outdoor;
    const weapon = WEAPON_CATALOG[lib.equippedWeapon] ?? WEAPON_CATALOG.tangan;

    const target = zombieId
      ? outdoor.zombies.find((z) => z.id === zombieId)
      : outdoor.zombies
          .filter((z) => dist(lib.x, lib.y, z.x, z.y) <= weapon.range)
          .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];

    if (!target) return false;
    const d = dist(lib.x, lib.y, target.x, target.y);
    if (d > weapon.range + 16) return false;

    lib.facing = target.x < lib.x ? 'left' : 'right';
    lib.attackCooldown = weapon.cooldown;
    lib.attackAnimTimer = 0.24;

    this.damageZombie(target, weapon.damage, weapon.knockback, lib.x, lib.y, lib);
    return true;
  }

  private damageZombie(
    z: OutdoorZombie,
    damage: number,
    knockback: number,
    srcX: number,
    srcY: number,
    attacker?: LibrarianState,
  ) {
    if (!this.state.outdoor) return;
    z.hp -= damage;
    z.hitFlash = 0.22;
    const d = Math.max(1, dist(srcX, srcY, z.x, z.y));
    const nx = this.clampPlayerPos(
      z.x + ((z.x - srcX) / d) * knockback,
      z.y + ((z.y - srcY) / d) * knockback,
    );
    z.x = nx.x;
    z.y = nx.y;

    this.addParticleBurst(z.x, z.y - 8, 'catch');
    this.addFeedback(z.x, z.y - 34, `-${damage} HP`, 'warning');

    if (z.hp <= 0) {
      this.state.outdoor.zombies = this.state.outdoor.zombies.filter((item) => item.id !== z.id);
      this.state.outdoor.camp.zombiesDefeated += 1;
      this.bumpCombo();
      const pts = Math.round((z.kind === 'brute' ? 240 : 145) * this.comboBonusMultiplier());
      this.addScore(pts);
      this.advanceOutdoorQuest('zombie');

      // Material drop from defeated zombie
      const roll = Math.random();
      if (roll < 0.45) {
        this.state.outdoor.materials.besi += 1;
        this.addFeedback(z.x, z.y - 44, `+${pts} +1 Besi!`, 'positive');
      } else if (roll < 0.8) {
        this.state.outdoor.materials.tali += 1;
        this.addFeedback(z.x, z.y - 44, `+${pts} +1 Tali!`, 'positive');
      } else {
        this.addFeedback(z.x, z.y - 44, `+${pts} Zombie Kalah!`, 'positive');
      }
      if (attacker) {
        this.setLibrarianSpeech(attacker, 'Kena telak!', 1.2);
      }
    }
  }

  private clampPlayerPos(x: number, y: number): {x: number; y: number} {
    if (this.isOutdoor) {
      let cx = clamp(x, 64, OUTDOOR_WIDTH - 64);
      const cy = clamp(y, 85, OUTDOOR_HEIGHT - 64);
      // Allow standing on wooden pier (x: 345..540, y: 845..915) while keeping out of deep lake
      const onPier = cx >= 345 && cy >= 845 && cy <= 915;
      if (!onPier && cx < 485 && cy > 545 && cy < 1315) {
        cx = 485;
      }
      return {x: cx, y: cy};
    }
    const maxY = this.isMasak && x > 520 ? 485 : 558;
    return {
      x: clamp(x, 122, 878),
      y: clamp(y, 120, maxY),
    };
  }

  public handleFloorClick(playerId: PlayerSlotId, x: number, y: number) {
    if (this.state.phase !== 'PLAYING') return;
    if (this.isLongRoad) {
      this.triggerNearestInteraction(playerId);
      return;
    }
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase) return;
    lib.activeTask = null;
    this.manualMoveTargets[lib.id] = this.clampPlayerPos(x, y);
  }

  public handleShelfClick(playerId: PlayerSlotId, shelfId: GenreId) {
    if (this.state.phase !== 'PLAYING' || this.isLongRoad) return;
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
    if (this.state.phase !== 'PLAYING' || this.isLongRoad || this.isOutdoor) return;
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
    if (this.state.phase !== 'PLAYING' || this.isLongRoad || this.isOutdoor) return;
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
    if (this.state.phase !== 'PLAYING' || this.isLongRoad) return;
    const lib = this.getPlayer(playerId);
    if (!lib || lib.insideBase) return;

    if (this.isOutdoor && this.state.outdoor) {
      if (visitorId === 'outdoor-car') {
        if (dist(lib.x, lib.y, this.state.outdoor.car.x, this.state.outdoor.car.y) < 165) {
          this.toggleOutdoorCar(lib.id);
        } else {
          this.manualMoveTargets[lib.id] = {
            x: this.state.outdoor.car.x,
            y: this.state.outdoor.car.y,
          };
          this.setLibrarianSpeech(lib, 'Menuju Mobil...', 1.2);
        }
        return;
      }

      const zomb = this.state.outdoor.zombies.find((z) => z.id === visitorId);
      if (zomb) {
        if (lib.drivingCar) return;
        const weapon = WEAPON_CATALOG[lib.equippedWeapon] ?? WEAPON_CATALOG.tangan;
        if (dist(lib.x, lib.y, zomb.x, zomb.y) <= weapon.range + 16) {
          this.attackZombie(lib.id, zomb.id);
        } else {
          this.manualMoveTargets[lib.id] = {x: zomb.x, y: zomb.y};
          this.setLibrarianSpeech(lib, 'Serang Zombie!', 1.2);
        }
        return;
      }

      const wild = this.state.outdoor.wildlife.find((w) => w.id === visitorId && w.state === 'ROAMING');
      if (wild) {
        if (lib.drivingCar) return;
        this.manualMoveTargets[lib.id] = null;
        lib.activeTask = {
          type: 'HUNT',
          targetId: wild.id,
          targetX: wild.x,
          targetY: wild.y,
          duration: 0.35,
          elapsed: 0,
          label: `Berburu ${wild.name}`,
        };
        return;
      }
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

  public handleOutdoorNodeClick(playerId: PlayerSlotId, nodeId: string) {
    if (this.state.phase !== 'PLAYING' || !this.isOutdoor || !this.state.outdoor) return;
    const lib = this.getPlayer(playerId);
    const node = this.state.outdoor.nodes.find((n) => n.id === nodeId);
    if (!lib || !node || lib.drivingCar) return;
    this.manualMoveTargets[lib.id] = null;

    if (node.cooldown > 0) {
      this.setLibrarianSpeech(lib, 'Sedang pulih...', 1.2);
      return;
    }

    if (node.kind === 'tent_base') {
      lib.activeTask = {
        type: 'ENTER_BASE',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.2,
        elapsed: 0,
        label: 'Masuk Base Tenda',
      };
      return;
    }

    if (node.kind === 'fishing_spot') {
      const dockFast = this.state.outdoor.camp.dockUpgraded;
      lib.activeTask = {
        type: 'FISH',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: dockFast ? 0.52 : 0.8,
        elapsed: 0,
        label: 'Memancing di Danau',
      };
    } else if (
      node.kind === 'forage_wood' ||
      node.kind === 'forage_stone' ||
      node.kind === 'forage_iron' ||
      node.kind === 'forage_herb'
    ) {
      lib.activeTask = {
        type: 'FORAGE',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.42,
        elapsed: 0,
        label: `Mengambil ${node.label}`,
      };
    } else if (node.kind === 'campfire') {
      lib.activeTask = {
        type: 'COOK_CAMPFIRE',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.65,
        elapsed: 0,
        label: 'Memasak di Api Unggun',
      };
    } else if (node.kind === 'bushcraft_bench') {
      lib.activeTask = {
        type: 'BUSHCRAFT',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.65,
        elapsed: 0,
        label: 'Merakit Bushcraft',
      };
    } else if (node.kind === 'picnic_table') {
      lib.activeTask = {
        type: 'SHARE_MEAL',
        targetId: node.id,
        targetX: node.interactX,
        targetY: node.interactY,
        duration: 0.35,
        elapsed: 0,
        label: 'Menyajikan di Meja Piknik',
      };
    }
  }

  public triggerNearestInteraction(playerId: PlayerSlotId) {
    if (this.state.phase !== 'PLAYING') return;
    const lib = this.getPlayer(playerId);
    if (!lib) return;

    if (this.isLongRoad && this.state.longRoad) {
      if (this.state.longRoad.nitro >= 8) {
        this.longRoadNitroBurstTimer = 1.65;
        this.addFeedback(BOARD_WIDTH / 2, BOARD_HEIGHT * 0.68, 'NITRO BOOST!', 'positive');
      } else {
        this.addFeedback(BOARD_WIDTH / 2, BOARD_HEIGHT * 0.68, 'Nitro Sedang Isi Ulang!', 'warning');
      }
      return;
    }

    if (this.isOutdoor && this.state.outdoor) {
      if (lib.drivingCar) {
        this.toggleOutdoorCar(lib.id);
        return;
      }

      if (lib.insideBase) {
        this.toggleEnterBase(lib.id, false);
        return;
      }

      const weapon = WEAPON_CATALOG[lib.equippedWeapon] ?? WEAPON_CATALOG.tangan;
      const nearZombie = this.state.outdoor.zombies
        .filter((z) => dist(lib.x, lib.y, z.x, z.y) <= weapon.range + 16)
        .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];

      if (nearZombie) {
        this.attackZombie(lib.id, nearZombie.id);
        return;
      }

      // Check car nearby
      if (
        this.state.outdoor.car.driverId === null &&
        dist(lib.x, lib.y, this.state.outdoor.car.x, this.state.outdoor.car.y) < 130
      ) {
        this.toggleOutdoorCar(lib.id);
        return;
      }

      const nearWild = this.state.outdoor.wildlife
        .filter((w) => w.state === 'ROAMING' && dist(lib.x, lib.y, w.x, w.y) < 155)
        .sort((a, b) => dist(lib.x, lib.y, a.x, a.y) - dist(lib.x, lib.y, b.x, b.y))[0];

      const nearNode = this.state.outdoor.nodes
        .filter((n) => n.cooldown <= 0 && dist(lib.x, lib.y, n.interactX, n.interactY) < 155)
        .sort(
          (a, b) =>
            dist(lib.x, lib.y, a.interactX, a.interactY) -
            dist(lib.x, lib.y, b.interactX, b.interactY),
        )[0];

      if (nearNode && nearWild) {
        if (
          dist(lib.x, lib.y, nearNode.interactX, nearNode.interactY) <=
          dist(lib.x, lib.y, nearWild.x, nearWild.y)
        ) {
          this.handleOutdoorNodeClick(lib.id, nearNode.id);
        } else {
          this.handleVisitorClick(lib.id, nearWild.id);
        }
        return;
      }
      if (nearNode) {
        this.handleOutdoorNodeClick(lib.id, nearNode.id);
        return;
      }
      if (nearWild) {
        this.handleVisitorClick(lib.id, nearWild.id);
        return;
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

    // Special continuous open loop for Long Road & Outdoor
    if (this.isLongRoad && this.state.longRoad) {
      this.tickLongRoad(dt);
      return;
    }

    if (this.isOutdoor && this.state.outdoor) {
      this.tickOutdoorSurvival(dt);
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

  private tickOutdoorSurvival(dt: number) {
    const world = this.state.outdoor!;
    // 1. Automatic Continuous Day Cycle (wraps seamlessly into next Hari & Wave)
    this.state.dayProgress += dt / this.outdoorAutoDayDuration;
    if (this.state.dayProgress >= 1) {
      this.state.dayProgress -= 1;
      this.state.shift += 1;
      world.camp.wave += 1;
      this.nightAnnounced = false;
      this.addScore(180);
      this.addFeedback(
        OUTDOOR_TENT_POS.x,
        OUTDOOR_TENT_POS.y - 60,
        `Hari ${this.state.shift} · Wave Zombie ${world.camp.wave}!`,
        'positive',
      );
    }
    this.state.timeRemaining = Math.max(
      0,
      Math.round((1 - this.state.dayProgress) * this.outdoorAutoDayDuration),
    );
    const {dayPhase, clockLabel} = computeDayTime(this.state.dayProgress);
    this.state.dayPhase = dayPhase;
    this.state.clockLabel = clockLabel;

    if (dayPhase === 'MALAM' && !this.nightAnnounced) {
      this.nightAnnounced = true;
      this.addFeedback(
        OUTDOOR_TENT_POS.x,
        OUTDOOR_TENT_POS.y - 52,
        'Malam Tiba! Gelombang Zombie Meningkat!',
        'warning',
      );
    }

    // 2. Automatic Dynamic Weather Cycle
    world.weatherTimer -= dt;
    if (world.weatherTimer <= 0) {
      const idx = WEATHER_CYCLE.indexOf(world.weather);
      const nextWeather: WeatherType = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
      world.weather = nextWeather;
      world.weatherTimer = 28 + Math.random() * 14;
      this.addFeedback(
        this.state.players[0]?.x ?? OUTDOOR_TENT_POS.x,
        (this.state.players[0]?.y ?? OUTDOOR_TENT_POS.y) - 54,
        `Cuaca: ${WEATHER_LABELS[nextWeather]}`,
        nextWeather === 'BADAI' ? 'warning' : 'neutral',
      );
    }
    const targetIntensity =
      world.weather === 'BADAI'
        ? 1
        : world.weather === 'HUJAN'
          ? 0.72
          : world.weather === 'KABUT'
            ? 0.55
            : world.weather === 'BERAWAN'
              ? 0.35
              : 0;
    world.weatherIntensity += (targetIntensity - world.weatherIntensity) * Math.min(1, dt * 1.5);
    if (world.weather === 'BADAI') {
      if (world.lightningFlash > 0) {
        world.lightningFlash = Math.max(0, world.lightningFlash - dt * 2.4);
      } else if (Math.random() < dt * 0.22) {
        world.lightningFlash = 0.9;
      }
    } else {
      world.lightningFlash = 0;
    }

    if (this.state.comboTimer > 0) {
      this.state.comboTimer -= dt;
      if (this.state.comboTimer <= 0) this.state.combo = 1;
    }

    // 3. Update World Nodes, Wildlife & Exploration Car + Players
    this.updateOutdoorWorld(dt);
    for (const lib of this.state.players) {
      this.updateLibrarian(lib, dt);
    }

    // 4. Zombie Spawner & AI (intensifies at Dusk/Malam & Storm)
    const nightMult = dayPhase === 'MALAM' ? 1.6 : dayPhase === 'SORE' ? 1.25 : 0.85;
    const weatherMult = world.weather === 'BADAI' ? 1.25 : 1;
    const maxZombies = Math.min(16, 4 + world.camp.wave * 2);
    world.zombieSpawnTimer -= dt * nightMult * weatherMult;
    if (world.zombieSpawnTimer <= 0) {
      if (world.zombies.length < maxZombies) {
        this.spawnOutdoorZombie();
      }
      const baseInt =
        this.state.difficulty === 'sibuk' ? 5.2 : this.state.difficulty === 'santai' ? 8.5 : 6.8;
      world.zombieSpawnTimer = Math.max(2.6, baseInt - world.camp.wave * 0.35);
    }

    this.updateOutdoorZombies(dt);

    const now = Date.now();
    this.state.feedbacks = this.state.feedbacks.filter((f) => now - f.createdAt < 1150);
    this.state.particleBursts = this.state.particleBursts.filter((p) => now - p.createdAt < 900);

    // 5. Game Over Check (Base destroyed or all players down)
    const allDown = this.state.players.every((p) => p.hp <= 0);
    if (world.camp.baseHp <= 0 || allDown) {
      world.camp.baseHp = Math.max(0, world.camp.baseHp);
      this.state.phase = 'GAME_OVER';
      this.state.lastIncident =
        world.camp.baseHp <= 0
          ? 'Base Tenda jebol diserbu gelombang zombie!'
          : 'Rama & Nona kehabisan tenaga saat bertahan dari zombie!';
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
        saveHighScore(this.state.gameRoom, this.state.highScore);
      }
    }
  }

  private spawnOutdoorZombie() {
    const world = this.state.outdoor;
    if (!world) return;
    // Spawn around outer forest rim away from camp
    const edge = Math.floor(Math.random() * 4);
    let sx = 2400;
    let sy = 800;
    if (edge === 0) {
      sx = 620 + Math.random() * 1750;
      sy = 110;
    } else if (edge === 1) {
      sx = 2480;
      sy = 160 + Math.random() * 1280;
    } else if (edge === 2) {
      sx = 620 + Math.random() * 1750;
      sy = 1490;
    } else {
      sx = 560;
      sy = 180 + Math.random() * 300;
    }

    const roll = Math.random();
    const kind: OutdoorZombie['kind'] =
      roll < 0.22 && world.camp.wave >= 2 ? 'brute' : roll < 0.56 ? 'runner' : 'walker';
    const scale = 1 + (world.camp.wave - 1) * 0.14;
    const hp = Math.round((kind === 'brute' ? 120 : kind === 'runner' ? 42 : 60) * scale);
    const speed = kind === 'runner' ? 118 : kind === 'brute' ? 58 : 78;
    const damage = kind === 'brute' ? 18 : kind === 'runner' ? 9 : 12;
    const name =
      kind === 'brute' ? 'Zombie Kebal' : kind === 'runner' ? 'Zombie Pelari' : 'Zombie Hutan';

    world.zombies.push({
      id: this.nextId('zomb'),
      kind,
      name,
      x: sx,
      y: sy,
      hp,
      maxHp: hp,
      speed,
      damage,
      facing: sx > OUTDOOR_TENT_POS.x ? 'left' : 'right',
      attackCooldown: 0.8,
      hitFlash: 0,
    });
  }

  private updateOutdoorZombies(dt: number) {
    const world = this.state.outdoor;
    if (!world) return;

    for (let i = world.zombies.length - 1; i >= 0; i--) {
      const z = world.zombies[i];
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);

      // Check car ramming!
      if (world.car.driverId && Math.abs(world.car.speed) > 150) {
        if (dist(world.car.x, world.car.y, z.x, z.y) < 54) {
          const driver = this.getPlayer(world.car.driverId);
          this.damageZombie(z, 85, 95, world.car.x, world.car.y, driver);
          world.car.speed *= 0.86;
          continue;
        }
      }

      // Target nearest exposed player or Tent Base
      const exposedPlayers = this.state.players.filter((p) => !p.insideBase && p.hp > 0);
      let targetX = OUTDOOR_TENT_POS.x;
      let targetY = OUTDOOR_TENT_POS.y + 18;
      let targetPlayer: LibrarianState | null = null;
      let bestDist = dist(z.x, z.y, targetX, targetY) + 120; // slight preference for nearby players

      for (const p of exposedPlayers) {
        const d = dist(z.x, z.y, p.x, p.y);
        if (d < bestDist && d < 540) {
          bestDist = d;
          targetX = p.x;
          targetY = p.y;
          targetPlayer = p;
        }
      }

      const d = dist(z.x, z.y, targetX, targetY);
      const reach = targetPlayer ? (targetPlayer.drivingCar ? 48 : 34) : 56;
      if (d > reach) {
        const dx = targetX - z.x;
        const dy = targetY - z.y;
        const next = this.clampPlayerPos(z.x + (dx / d) * z.speed * dt, z.y + (dy / d) * z.speed * dt);
        z.x = next.x;
        z.y = next.y;
        if (dx < -1) z.facing = 'left';
        if (dx > 1) z.facing = 'right';
      } else if (z.attackCooldown <= 0) {
        z.attackCooldown = 1.25;
        if (targetPlayer) {
          const actualDmg = targetPlayer.drivingCar ? Math.ceil(z.damage * 0.25) : z.damage;
          targetPlayer.hp = Math.max(0, targetPlayer.hp - actualDmg);
          this.addFeedback(targetPlayer.x, targetPlayer.y - 38, `-${actualDmg} HP!`, 'danger');
          this.addParticleBurst(targetPlayer.x, targetPlayer.y, 'alert');
        } else {
          world.camp.baseHp = Math.max(0, world.camp.baseHp - z.damage);
          this.addFeedback(
            OUTDOOR_TENT_POS.x,
            OUTDOOR_TENT_POS.y - 45,
            `Base Diserang! -${z.damage}`,
            'danger',
          );
          this.addParticleBurst(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y, 'alert');
        }
      }
    }
  }

  // ---- LONG ROAD (MOST WANTED CHASE POV) SIMULATION ----

  private spawnLongRoadTraffic(distanceAhead: number) {
    const lr = this.state.longRoad;
    if (!lr) return;
    const lanes = [-0.66, -0.22, 0.22, 0.66];
    const lane = randomItem(lanes);
    const kind = randomItem<LongRoadTrafficCar['kind']>(['sedan', 'suv', 'taxi', 'truck']);
    const color =
      kind === 'taxi'
        ? '#facc15'
        : randomItem(['#dc2626', '#2563eb', '#059669', '#e2e8f0', '#7c3aed', '#475569']);
    lr.traffic.push({
      id: this.nextId('trf'),
      kind,
      laneOffset: lane,
      distanceZ: lr.distanceMeters + distanceAhead,
      speedKmh: kind === 'truck' ? 82 : 95 + Math.random() * 35,
      color,
      passed: false,
    });
  }

  private tickLongRoad(dt: number) {
    const lr = this.state.longRoad!;
    const spec = LONG_ROAD_VEHICLES[lr.vehicleKind];
    lr.maxSpeedKmh = spec.topSpeedKmh;
    if (lr.hitFlash > 0) lr.hitFlash = Math.max(0, lr.hitFlash - dt * 2.5);

    // Automatic Day/Night & Weather Cycle along the long highway
    this.state.dayProgress = (this.state.dayProgress + dt / 88) % 1;
    const {dayPhase, clockLabel} = computeDayTime(this.state.dayProgress);
    this.state.dayPhase = dayPhase;
    this.state.clockLabel = clockLabel;

    lr.weatherTimer -= dt;
    if (lr.weatherTimer <= 0) {
      const idx = WEATHER_CYCLE.indexOf(lr.weather);
      lr.weather = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
      lr.weatherTimer = 30 + Math.random() * 12;
    }

    // Gather inputs from P1 (keyboard OR joystick)
    const keys = this.pressedKeysByPlayer.p1;
    const analog = this.analogMoveByPlayer.p1;

    let steer = analog.vx;
    let throttle = 0;
    let brake = 0;

    if (Math.abs(steer) < 0.12) steer = 0;
    if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
    if (keys.has('d') || keys.has('arrowright')) steer += 1;
    steer = clamp(steer, -1, 1);

    if (analog.vy < -0.15) throttle = Math.min(1, Math.abs(analog.vy) * 1.15);
    if (analog.vy > 0.22) brake = Math.min(1, analog.vy * 1.15);
    if (keys.has('w') || keys.has('arrowup')) throttle = 1;
    if (keys.has('s') || keys.has('arrowdown')) brake = 1;

    // Gentle auto-roll on mobile when steering so thumb doesn't stall
    if (throttle === 0 && brake === 0 && Math.abs(steer) > 0.15 && lr.speedKmh < 85) {
      throttle = 0.55;
    }

    if (this.longRoadNitroBurstTimer > 0) {
      this.longRoadNitroBurstTimer = Math.max(0, this.longRoadNitroBurstTimer - dt);
    }
    const wantNitro = (this.longRoadNitroBurstTimer > 0 || keys.has(' ') || keys.has('shift')) && lr.nitro > 1;
    lr.nitroActive = wantNitro && lr.speedKmh > 30;
    if (lr.nitroActive) {
      lr.nitro = Math.max(0, lr.nitro - spec.nitroDrain * dt);
      if (throttle < 0.85) throttle = 0.95;
    } else {
      lr.nitro = Math.min(100, lr.nitro + dt * 5.2);
    }

    const boostTop = lr.nitroActive ? spec.topSpeedKmh * spec.nitroPower : spec.topSpeedKmh;
    const boostAccel = lr.nitroActive ? spec.accel * 1.55 : spec.accel;

    if (throttle > 0) {
      lr.speedKmh = Math.min(boostTop, lr.speedKmh + boostAccel * throttle * dt);
    } else if (brake > 0) {
      lr.speedKmh = Math.max(0, lr.speedKmh - 145 * brake * dt);
    } else {
      // Natural coasting drag
      lr.speedKmh = Math.max(0, lr.speedKmh - 26 * dt);
    }

    // Off-shoulder rumble slowdown
    const onShoulder = Math.abs(lr.playerX) > 0.94;
    if (onShoulder && lr.speedKmh > 95) {
      lr.speedKmh = Math.max(95, lr.speedKmh - 75 * dt);
    }

    const speedMps = (lr.speedKmh / 3.6) * 1.35; // arcade sensation scale
    lr.distanceMeters += speedMps * dt;

    // Automatic Procedural Track Geometry (curves & rolling hills)
    const km = lr.distanceMeters / 1000;
    const targetCurve =
      km < 0.12
        ? 0
        : Math.sin(km * 3.1) * 0.62 + Math.cos(km * 1.35) * 0.38;
    const targetHill =
      km < 0.14
        ? 0
        : Math.sin(km * 2.4) * 0.52 + Math.cos(km * 0.9) * 0.25;
    lr.trackCurve += (targetCurve - lr.trackCurve) * Math.min(1, dt * 2.5);
    lr.trackHill += (targetHill - lr.trackHill) * Math.min(1, dt * 2.5);

    // Steering + centrifugal pull on high-speed curves
    const steerGrip = clamp(lr.speedKmh / 75, 0.25, 1.15);
    const centrifugal = -lr.trackCurve * (lr.speedKmh / 240) * 0.42;
    lr.playerX = clamp(
      lr.playerX + (steer * spec.handling * steerGrip + centrifugal) * dt,
      -1.08,
      1.08,
    );
    lr.steerAngle += (steer - lr.steerAngle) * Math.min(1, dt * 10);

    // Biome progression automatically
    const loopKm = km % 4.4;
    lr.biome =
      km < 0.22
        ? 'Depan Rumah'
        : loopKm < 1.25
          ? 'Jalan Hutan'
          : loopKm < 2.35
            ? 'Kota Pesisir'
            : loopKm < 3.4
              ? 'Jembatan Senja'
              : 'Tol Malam';

    // Score from distance & high speed
    if (lr.speedKmh > 25) {
      const gained = Math.round((speedMps * dt * (lr.nitroActive ? 1.8 : 1.0)) * 0.55);
      if (gained > 0) this.addScore(gained);
    }

    // Update & Spawn Traffic Cars
    this.longRoadTrafficTimer -= dt * (0.65 + lr.speedKmh / 180);
    if (this.longRoadTrafficTimer <= 0 && lr.distanceMeters > 80) {
      if (lr.traffic.length < 7) {
        this.spawnLongRoadTraffic(270 + Math.random() * 90);
      }
      this.longRoadTrafficTimer = 0.85 + Math.random() * 0.8;
    }

    for (let i = lr.traffic.length - 1; i >= 0; i--) {
      const t = lr.traffic[i];
      const tMps = (t.speedKmh / 3.6) * 1.35;
      t.distanceZ += tMps * dt;
      const relZ = t.distanceZ - lr.distanceMeters;

      // Collision check near player chase plane (relZ in -3..9)
      if (relZ > -2 && relZ < 10.5) {
        const dx = Math.abs(t.laneOffset - lr.playerX);
        const hitWidth = lr.vehicleKind === 'motor' ? 0.24 : lr.vehicleKind === 'truck' ? 0.36 : 0.31;
        if (dx < hitWidth) {
          lr.hitFlash = 1;
          lr.speedKmh *= lr.vehicleKind === 'truck' ? 0.76 : 0.52;
          lr.playerX = clamp(
            lr.playerX + (lr.playerX >= t.laneOffset ? 0.28 : -0.28),
            -1.02,
            1.02,
          );
          t.distanceZ -= 18;
          this.state.combo = 1;
          this.addFeedback(BOARD_WIDTH / 2, BOARD_HEIGHT * 0.42, 'Tabrakan! Kecepatan Turun', 'danger');
          this.addParticleBurst(BOARD_WIDTH / 2, BOARD_HEIGHT * 0.65, 'alert');
          continue;
        }
      }

      // Near-miss overtake bonus!
      if (!t.passed && relZ < -2) {
        t.passed = true;
        if (Math.abs(t.laneOffset - lr.playerX) < 0.55 && lr.speedKmh > 120) {
          lr.nearMissCount += 1;
          lr.nitro = Math.min(100, lr.nitro + 12);
          this.bumpCombo();
          const bonus = Math.round(120 * this.comboBonusMultiplier());
          this.addScore(bonus);
          this.addFeedback(
            BOARD_WIDTH / 2,
            BOARD_HEIGHT * 0.35,
            `Salip Tipis! +${bonus} (+Nitro)`,
            'positive',
          );
        }
      }

      if (relZ < -35 || relZ > 480) {
        lr.traffic.splice(i, 1);
      }
    }

    if (this.state.comboTimer > 0) {
      this.state.comboTimer -= dt;
      if (this.state.comboTimer <= 0) this.state.combo = 1;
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

    // Driving Outdoor Exploration Car
    if (this.isOutdoor && lib.drivingCar && this.state.outdoor) {
      const car = this.state.outdoor.car;
      if (kx !== 0 || ky !== 0) {
        const mag = Math.max(1, Math.hypot(kx, ky));
        const nx = kx / mag;
        const ny = ky / mag;
        const targetAng = Math.atan2(ny, nx);
        // Smooth angular interpolation
        let diff = targetAng - car.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.angle += diff * Math.min(1, dt * 8);
        car.speed = Math.min(540, car.speed + 680 * dt);
        const clamped = this.clampPlayerPos(
          car.x + Math.cos(car.angle) * car.speed * dt,
          car.y + Math.sin(car.angle) * car.speed * dt,
        );
        car.x = clamped.x;
        car.y = clamped.y;
        lib.x = car.x;
        lib.y = car.y;
        lib.facing = Math.cos(car.angle) < 0 ? 'left' : 'right';
        lib.isMoving = true;
      } else {
        car.speed = Math.max(0, car.speed - 520 * dt);
        if (car.speed > 5) {
          const clamped = this.clampPlayerPos(
            car.x + Math.cos(car.angle) * car.speed * dt,
            car.y + Math.sin(car.angle) * car.speed * dt,
          );
          car.x = clamped.x;
          car.y = clamped.y;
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
      const speed = this.isOutdoor ? 360 : 335;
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
      if (lib.activeTask.type === 'HUNT' && this.state.outdoor) {
        const wild = this.state.outdoor.wildlife.find((w) => w.id === lib.activeTask?.targetId);
        if (!wild || wild.state !== 'ROAMING') {
          lib.activeTask = null;
          lib.isMoving = false;
          return;
        }
        lib.activeTask.targetX = wild.x;
        lib.activeTask.targetY = wild.y;
      }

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
      const reachThreshold =
        lib.activeTask.type === 'CATCH_THIEF' || lib.activeTask.type === 'HUNT' ? 42 : 30;

      if (d > reachThreshold) {
        const speed =
          lib.activeTask.type === 'CATCH_THIEF' || lib.activeTask.type === 'HUNT' ? 395 : 345;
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
        const speed = this.isOutdoor ? 360 : 335;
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

      case 'ENTER_BASE': {
        this.toggleEnterBase(lib.id, true);
        break;
      }

      case 'FISH': {
        if (!this.state.outdoor) break;
        if (lib.carriedBooks.length >= 4) {
          this.setLibrarianSpeech(lib, 'Tas penuh (maks 4)!', 1.7);
          this.addFeedback(lib.x, lib.y - 36, 'Tas Alam Penuh!', 'warning');
          break;
        }
        const caught = randomItem(OUTDOOR_FISH_ITEMS);
        lib.carriedBooks.push(caught);
        this.state.outdoor.camp.fishCaught += 1;
        this.bumpCombo();
        const pts = Math.round(caught.price * this.comboBonusMultiplier());
        this.addScore(pts);
        this.advanceOutdoorQuest('fish');
        this.setLibrarianSpeech(lib, `Dapat ${caught.title}!`, 1.8);
        this.addFeedback(lib.x, lib.y - 38, `+${pts} ${caught.title}`, 'positive');
        this.addParticleBurst(lib.x - 24, lib.y, 'pickup');
        break;
      }

      case 'HUNT': {
        if (!this.state.outdoor) break;
        const wild = this.state.outdoor.wildlife.find((w) => w.id === task.targetId);
        if (!wild || wild.state !== 'ROAMING') break;
        if (lib.carriedBooks.length >= 4) {
          this.setLibrarianSpeech(lib, 'Tas penuh (maks 4)!', 1.7);
          this.addFeedback(lib.x, lib.y - 36, 'Tas Alam Penuh!', 'warning');
          break;
        }
        wild.state = 'HUNTED';
        wild.timer = 7.5;
        const meat =
          wild.species === 'deer'
            ? OUTDOOR_MEAT_ITEMS[0]
            : wild.species === 'rabbit'
              ? OUTDOOR_MEAT_ITEMS[1]
              : OUTDOOR_MEAT_ITEMS[2];
        lib.carriedBooks.push(meat);
        this.state.outdoor.camp.gameHunted += 1;
        this.bumpCombo();
        const pts = Math.round(meat.price * this.comboBonusMultiplier());
        this.addScore(pts);
        this.advanceOutdoorQuest('hunt');
        this.setLibrarianSpeech(lib, `Berhasil! ${meat.title}`, 1.8);
        this.addFeedback(wild.x, wild.y - 36, `+${pts} ${meat.title}`, 'positive');
        this.addParticleBurst(wild.x, wild.y, 'catch');
        break;
      }

      case 'FORAGE': {
        if (!this.state.outdoor) break;
        const node = this.state.outdoor.nodes.find((n) => n.id === task.targetId);
        if (!node || node.cooldown > 0) break;
        node.cooldown = node.maxCooldown;

        let label = '';
        if (node.kind === 'forage_wood') {
          this.state.outdoor.materials.kayu += 2;
          label = '+2 Kayu Rimba';
        } else if (node.kind === 'forage_stone') {
          this.state.outdoor.materials.batu += 2;
          label = '+2 Batu Tajam';
        } else if (node.kind === 'forage_iron') {
          this.state.outdoor.materials.besi += 2;
          label = '+2 Besi Rongsok';
        } else {
          this.state.outdoor.materials.herba += 1;
          this.state.outdoor.materials.tali += 2;
          label = '+1 Herba & +2 Tali';
          if (lib.hp < lib.maxHp) {
            lib.hp = Math.min(lib.maxHp, lib.hp + 15);
          }
        }

        if (lib.carriedBooks.length < 4 && node.kind !== 'forage_iron') {
          const item =
            node.kind === 'forage_wood'
              ? OUTDOOR_FORAGE_ITEMS.wood
              : node.kind === 'forage_stone'
                ? OUTDOOR_FORAGE_ITEMS.stone
                : OUTDOOR_FORAGE_ITEMS.herb;
          lib.carriedBooks.push(item);
        }

        const pts = 95;
        this.addScore(pts);
        this.setLibrarianSpeech(lib, label, 1.5);
        this.addFeedback(node.x, node.y - 32, `+${pts} ${label}`, 'positive');
        this.addParticleBurst(node.x, node.y, 'pickup');
        break;
      }

      case 'COOK_CAMPFIRE': {
        if (!this.state.outdoor) break;
        const rawIdx = lib.carriedBooks.findIndex(
          (b) => b.genre === 'danau' || b.genre === 'hutan' || b.genre === 'semak',
        );
        let cooked = OUTDOOR_COOKED_ITEMS[3];
        if (rawIdx >= 0) {
          const [raw] = lib.carriedBooks.splice(rawIdx, 1);
          cooked =
            raw.genre === 'danau'
              ? OUTDOOR_COOKED_ITEMS[0]
              : raw.genre === 'hutan'
                ? OUTDOOR_COOKED_ITEMS[1]
                : OUTDOOR_COOKED_ITEMS[2];
        } else if (lib.carriedBooks.length >= 4) {
          this.setLibrarianSpeech(lib, 'Tas penuh! Sajikan di Meja Piknik.', 1.7);
          break;
        }
        lib.carriedBooks.push(cooked);
        this.state.outdoor.camp.mealsCooked += 1;
        // Eating a warm campfire snack restores HP!
        lib.hp = Math.min(lib.maxHp, lib.hp + 25);
        this.bumpCombo();
        const fireMult = this.state.outdoor.camp.campfireLevel >= 2 ? 1.25 : 1;
        const pts = Math.round(cooked.price * fireMult * this.comboBonusMultiplier());
        this.addScore(pts);
        this.advanceOutdoorQuest('cook');
        this.setLibrarianSpeech(lib, `Matang: ${cooked.title} (+25 HP)!`, 1.8);
        this.addFeedback(lib.x, lib.y - 36, `+${pts} ${cooked.title}`, 'positive');
        this.addParticleBurst(1225, 715, 'sale');
        break;
      }

      case 'BUSHCRAFT': {
        if (!this.state.outdoor) break;
        const matIdx = lib.carriedBooks.findIndex((b) => b.genre === 'semak');
        if (matIdx >= 0) lib.carriedBooks.splice(matIdx, 1);
        const camp = this.state.outdoor.camp;
        let craftLabel = 'Peralatan Kemah';
        if (camp.campfireLevel < 2) {
          camp.campfireLevel = 2;
          craftLabel = 'Perapian Batu Lv.2';
        } else if (!camp.dockUpgraded) {
          camp.dockUpgraded = true;
          craftLabel = 'Dermaga Bambu';
        } else if (!camp.lanternsLit) {
          camp.lanternsLit = true;
          craftLabel = 'Lentera Kamp Malam';
        } else if (lib.carriedBooks.length < 4) {
          const item = randomItem(OUTDOOR_CRAFT_ITEMS);
          lib.carriedBooks.push(item);
          craftLabel = item.title;
        }
        camp.craftsDone += 1;
        this.bumpCombo();
        const pts = Math.round((matIdx >= 0 ? 200 : 120) * this.comboBonusMultiplier());
        this.addScore(pts);
        this.advanceOutdoorQuest('craft');
        this.setLibrarianSpeech(lib, `Selesai: ${craftLabel}!`, 2.0);
        this.addFeedback(1395, 620, `+${pts} Craft: ${craftLabel}!`, 'positive');
        this.addParticleBurst(1395, 655, 'tidy');
        break;
      }

      case 'SHARE_MEAL': {
        if (!this.state.outdoor) break;
        const mealIdx = lib.carriedBooks.findIndex((b) => b.genre === 'api_unggun');
        if (mealIdx >= 0) {
          const [meal] = lib.carriedBooks.splice(mealIdx, 1);
          lib.hp = Math.min(lib.maxHp, lib.hp + 35);
          this.bumpCombo();
          const pts = Math.round((meal.price + 40) * this.comboBonusMultiplier());
          this.addScore(pts);
          this.state.stats.booksSold += 1;
          this.state.totalStats.booksSold += 1;
          this.advanceOutdoorQuest('picnic');
          this.setLibrarianSpeech(lib, `Nikmat! +35 HP`, 1.9);
          this.addFeedback(1055, 795, `+${pts} Pesta Piknik (+HP)!`, 'positive');
          this.addParticleBurst(1055, 830, 'sale');
        } else {
          this.setLibrarianSpeech(lib, 'Masak di Api Unggun dulu ya!', 1.8);
          this.addFeedback(1055, 795, 'Bawa Masakan ke Meja Piknik', 'neutral');
        }
        break;
      }
    }
  }

  private advanceOutdoorQuest(kind: OutdoorCampState['activeQuestKind']) {
    const camp = this.state.outdoor?.camp;
    if (!camp || camp.activeQuestKind !== kind) return;
    camp.activeQuestProgress += 1;
    if (camp.activeQuestProgress < camp.activeQuestTarget) return;

    this.addScore(250);
    this.addFeedback(OUTDOOR_TENT_POS.x, OUTDOOR_TENT_POS.y - 30, '+250 Target Alam Tercapai!', 'positive');
    const rotation: Array<{
      kind: OutdoorCampState['activeQuestKind'];
      label: string;
      target: number;
    }> = [
      {kind: 'craft', label: 'Craft Senjata di Meja / Base Tenda', target: 1},
      {kind: 'zombie', label: 'Kalahkan 3 Zombie Penyerang', target: 3},
      {kind: 'fish', label: 'Pancing 2 Ikan di Danau', target: 2},
      {kind: 'hunt', label: 'Berburu 1 Hewan di Hutan', target: 1},
      {kind: 'cook', label: 'Masak 1 Hidangan Api Unggun', target: 1},
      {kind: 'picnic', label: 'Sajikan 1 Hidangan di Piknik', target: 1},
    ];
    const idx = rotation.findIndex((q) => q.kind === kind);
    const next = rotation[(idx + 1) % rotation.length];
    camp.activeQuestKind = next.kind;
    camp.activeQuestLabel = next.label;
    camp.activeQuestTarget = next.target;
    camp.activeQuestProgress = 0;
  }

  private updateOutdoorWorld(dt: number) {
    const world = this.state.outdoor;
    if (!world) return;

    for (const node of world.nodes) {
      if (node.cooldown > 0) {
        node.cooldown = Math.max(0, node.cooldown - dt);
      }
    }

    for (const w of world.wildlife) {
      if (w.state === 'HUNTED') {
        w.timer -= dt;
        if (w.timer <= 0) {
          w.state = 'ROAMING';
          w.x = 1520 + Math.random() * 840;
          w.y = 200 + Math.random() * 1160;
          w.targetX = w.x;
          w.targetY = w.y;
          w.timer = 1.5;
        }
        continue;
      }

      const d = dist(w.x, w.y, w.targetX, w.targetY);
      if (d > 8) {
        const spd = w.species === 'deer' ? 72 : 56;
        const dx = w.targetX - w.x;
        const dy = w.targetY - w.y;
        w.x += (dx / d) * spd * dt;
        w.y += (dy / d) * spd * dt;
        if (dx < -1) w.facing = 'left';
        if (dx > 1) w.facing = 'right';
      } else {
        w.timer -= dt;
        if (w.timer <= 0) {
          w.timer = 2.0 + Math.random() * 2.5;
          if (w.species === 'duck') {
            w.targetX = clamp(620 + Math.random() * 280, 560, 940);
            w.targetY = clamp(420 + Math.random() * 380, 320, 860);
          } else {
            w.targetX = clamp(w.x + (Math.random() * 420 - 210), 1450, 2440);
            w.targetY = clamp(w.y + (Math.random() * 360 - 180), 160, 1440);
          }
        }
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
    const maxW = this.isOutdoor ? OUTDOOR_WIDTH : BOARD_WIDTH;
    const maxH = this.isOutdoor ? OUTDOOR_HEIGHT : BOARD_HEIGHT;
    this.state.feedbacks.push({
      id: this.nextId('fb'),
      x: clamp(x, 85, maxW - 85),
      y: clamp(y, 40, maxH - 40),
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
