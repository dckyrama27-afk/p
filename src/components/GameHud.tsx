import {
  ArrowDownToLine,
  Car,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Flame,
  Heart,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Sunset,
  Swords,
  Tent,
  Trash2,
  Trophy,
  Utensils,
} from 'lucide-react';
import {
  ROOM_PROFILES,
  SHELF_MAP,
  SPORTS_PROFILES,
  SURVIVAL_INGREDIENTS_META,
  SURVIVAL_MEAL_LIST,
  WEATHER_LABELS,
} from '../game/constants';
import type {
  DayPhase,
  GameRoomId,
  GameSnapshot,
  GenreId,
  PlayerSlotId,
  SportDiscipline,
  SurvivalIngredientId,
  SurvivalMealId,
  WeatherType,
} from '../game/types';

interface GameHudTopProps {
  snapshot: GameSnapshot;
  mySlot: PlayerSlotId;
  roomCode: string | null;
  chatOpen: boolean;
  unreadChatCount: number;
  isFullscreen: boolean;
  canFullscreen: boolean;
  onToggleChat: () => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onTogglePause: () => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function WeatherBadge({weather}: {weather: WeatherType}) {
  const Icon =
    weather === 'BADAI'
      ? CloudLightning
      : weather === 'HUJAN'
        ? CloudRain
        : weather === 'KABUT'
          ? CloudFog
          : weather === 'BERAWAN'
            ? CloudSun
            : Sun;
  const color =
    weather === 'BADAI'
      ? 'text-indigo-800'
      : weather === 'HUJAN'
        ? 'text-sky-800'
        : weather === 'KABUT'
          ? 'text-slate-600'
          : 'text-amber-700';

  return (
    <div
      className={`flex items-center gap-1 text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 ${color}`}
    >
      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      <span className="hidden md:inline">{WEATHER_LABELS[weather]}</span>
    </div>
  );
}

function DayPhaseBadge({
  dayPhase,
  clockLabel,
  gameRoom,
}: {
  dayPhase: DayPhase;
  clockLabel: string;
  gameRoom: GameRoomId;
}) {
  const isNight = dayPhase === 'MALAM';
  const Icon = dayPhase === 'MALAM' ? Moon : dayPhase === 'SORE' ? Sunset : Sun;
  const label =
    dayPhase === 'PAGI'
      ? 'Pagi'
      : dayPhase === 'SIANG'
        ? 'Siang'
        : dayPhase === 'SORE'
          ? 'Sore'
          : 'Malam';

  return (
    <div
      className={`flex items-center gap-1 text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 ${
        isNight ? 'text-indigo-900' : dayPhase === 'SORE' ? 'text-amber-800' : 'text-stone-700'
      }`}
    >
      <Icon
        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
          isNight ? 'text-indigo-700' : dayPhase === 'SORE' ? 'text-orange-600' : 'text-amber-600'
        }`}
      />
      <span className="font-mono tabular-nums">{clockLabel}</span>
      <span className="hidden xs:inline sm:inline">· {label}</span>
      {isNight && gameRoom === 'rumah_buku' && (
        <span className="hidden xl:inline text-red-700">· Waspada Pencuri</span>
      )}
      {isNight && gameRoom === 'rumah_masak' && (
        <span className="hidden xl:inline text-amber-800">· Ramai Malam</span>
      )}
    </div>
  );
}

export function GameHudTop({
  snapshot,
  mySlot,
  roomCode,
  chatOpen,
  unreadChatCount,
  isFullscreen,
  canFullscreen,
  onToggleChat,
  onToggleFullscreen,
  onOpenSettings,
  onTogglePause,
}: GameHudTopProps) {
  const quiet = Math.round(snapshot.quietness);
  const order = Math.round(snapshot.orderliness);
  const isPaused = snapshot.phase === 'PAUSED';
  const isSurvival = snapshot.gameRoom === 'survival';
  const isSports = snapshot.gameRoom === 'sports';
  const surv = snapshot.survival;
  const sports = snapshot.sports;
  const myPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];

  return (
    <header className="w-full bg-[#faf5ea]/95 backdrop-blur-xs border-b border-stone-300/90 shrink-0 relative z-50 shadow-2xs">
      <div className="max-w-[1280px] mx-auto px-2 sm:px-5 h-10 sm:h-13 flex items-center justify-between gap-2">
        {/* Zone 1: Brand + Day/Night Clock + Room Context */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span
            className="font-display text-sm sm:text-xl font-bold whitespace-nowrap shrink-0 hidden sm:inline"
            style={{color: ROOM_PROFILES[snapshot.gameRoom].accentColor}}
          >
            {ROOM_PROFILES[snapshot.gameRoom].name}
          </span>
          <span aria-hidden="true" className="text-stone-400 hidden sm:inline">
            ·
          </span>

          {isSports && sports ? (
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-sky-900 whitespace-nowrap shrink-0">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-700" />
              <span>{SPORTS_PROFILES[sports.discipline].name}</span>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <span className="font-mono text-stone-700">Target {sports.targetScore}</span>
            </div>
          ) : (
            <DayPhaseBadge
              dayPhase={snapshot.dayPhase}
              clockLabel={snapshot.clockLabel}
              gameRoom={snapshot.gameRoom}
            />
          )}

          {isSurvival && surv && (
            <>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <WeatherBadge weather={surv.weather} />
            </>
          )}

          {!isSports && (
            <>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <div className="flex items-center gap-1 text-[11px] sm:text-xs text-stone-700 whitespace-nowrap shrink-0">
                {isSurvival && surv ? (
                  <>
                    <span className="font-bold">
                      H{snapshot.shift} · W{surv.wave}
                    </span>
                    <span aria-hidden="true" className="hidden md:inline">
                      ·
                    </span>
                    <span className="hidden md:inline font-mono font-bold tabular-nums text-stone-800">
                      {formatTime(snapshot.timeRemaining)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-bold hidden md:inline">Shift {snapshot.shift}</span>
                    <span className="font-bold md:hidden">S{snapshot.shift}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        snapshot.timeRemaining <= 15 ? 'text-red-700' : 'text-stone-900'
                      }`}
                    >
                      {formatTime(snapshot.timeRemaining)}
                    </span>
                  </>
                )}
                {roomCode && (
                  <span className="hidden lg:inline font-mono text-xs font-bold text-[#9a3412] ml-1">
                    {roomCode} ({mySlot.toUpperCase()})
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Zone 2: Numeric Telemetry */}
        <div className="flex items-center gap-2 sm:gap-3.5 text-[11px] sm:text-sm overflow-x-auto no-scrollbar">
          {!isSports && (
            <div className="flex items-center gap-1 whitespace-nowrap">
              <span className="text-stone-500 text-[10px] sm:text-xs">Skor</span>
              <span className="font-mono font-bold tabular-nums text-stone-900">
                {snapshot.score.toLocaleString('id-ID')}
              </span>
              {snapshot.combo > 1 && (
                <span className="flex items-center gap-0.5 text-[10px] sm:text-xs font-mono font-bold text-amber-700">
                  <Flame className="w-3 h-3 text-amber-600" />x{snapshot.combo}
                </span>
              )}
            </div>
          )}

          {isSports && sports ? (
            <>
              <div className="flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded bg-sky-50 border border-sky-300">
                <span className="text-[10px] sm:text-xs font-bold text-emerald-800">P1</span>
                <span className="font-mono font-black text-sm sm:text-base tabular-nums text-stone-900">
                  {sports.p1Score} - {sports.p2Score}
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-rose-800">
                  {snapshot.mode === 'solo' ? 'AI' : 'P2'}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1 whitespace-nowrap text-xs text-stone-700">
                <span>Reli</span>
                <span className="font-mono font-bold tabular-nums">{sports.rallyCount}</span>
              </div>
            </>
          ) : isSurvival && surv ? (
            <>
              {myPlayer && (
                <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                  <Heart className="w-3.5 h-3.5 fill-red-600 text-red-600" />
                  <span className="font-mono font-bold tabular-nums text-red-800">
                    {Math.round(myPlayer.hp)}/{myPlayer.maxHp}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                <Swords className="w-3.5 h-3.5 text-emerald-800" />
                <span className="hidden sm:inline text-stone-500 text-xs">Zombie</span>
                <span className="font-mono font-bold tabular-nums text-emerald-900">
                  {surv.zombies.length} · {surv.zombiesDefeated} KO
                </span>
              </div>
            </>
          ) : (
            <>
              <div
                className="flex items-center gap-0.5 whitespace-nowrap"
                aria-label={`Reputasi ${snapshot.reputation} dari ${snapshot.maxReputation}`}
              >
                <div className="flex md:hidden items-center gap-0.5 font-mono font-bold text-red-700">
                  <Heart className="w-3.5 h-3.5 fill-red-600 text-red-600" />
                  <span>{snapshot.reputation}</span>
                </div>
                <div className="hidden md:flex items-center gap-0.5">
                  {Array.from({length: snapshot.maxReputation}).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                        i < snapshot.reputation
                          ? 'fill-red-600 text-red-600'
                          : 'fill-stone-200 text-stone-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-1 whitespace-nowrap">
                <span className="text-stone-500 text-xs">Tenang</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    quiet < 60 ? 'text-red-700' : 'text-emerald-800'
                  }`}
                >
                  {quiet}%
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-1 whitespace-nowrap">
                <span className="text-stone-500 text-xs">Rapi</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    order < 60 ? 'text-amber-700' : 'text-emerald-800'
                  }`}
                >
                  {order}%
                </span>
              </div>
            </>
          )}
        </div>

        {/* Zone 3: Chat, Fullscreen, Options & Pause */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleChat}
            aria-label="Buka Live Chat"
            className={`relative px-2 sm:px-2.5 py-1 sm:py-1.5 text-xs font-bold rounded-md pixel-btn flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              chatOpen
                ? 'bg-amber-300 text-[#1c120d]'
                : 'bg-white hover:bg-stone-100 text-stone-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && !chatOpen && (
              <span className="ml-0.5 px-1 min-w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-mono leading-4 text-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>

          {canFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
              className="p-1 sm:p-1.5 text-xs font-bold text-stone-800 bg-white hover:bg-stone-100 rounded-md pixel-btn shrink-0 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Pengaturan"
            className="px-2 sm:px-2.5 py-1 sm:py-1.5 text-xs font-bold text-stone-800 bg-white hover:bg-stone-100 rounded-md pixel-btn flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Opsi</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            aria-label={isPaused ? 'Lanjutkan' : 'Jeda'}
            className="px-2 sm:px-3 py-1 sm:py-1.5 text-xs font-bold text-white bg-[#1e3a2f] hover:bg-[#162c24] rounded-md pixel-btn flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

interface GameHudBottomProps {
  snapshot: GameSnapshot;
  mySlot: PlayerSlotId;
  joystickOnly: boolean;
  onDropBook: (playerId: PlayerSlotId, bookId: string, itemIdx?: number) => void;
  onDiscardItem: (playerId: PlayerSlotId, bookId: string, itemIdx?: number) => void;
  onHighlightCustomerShelf: (shelfId: GenreId, customerId: string) => void;
  onOpenKitchen?: () => void;
  onEatMeal?: (target: SurvivalMealId | 'snack') => void;
  onToggleBase?: () => void;
  onToggleCar?: () => void;
  onChangeSport?: (s: SportDiscipline) => void;
}

const INGREDIENT_ORDER: SurvivalIngredientId[] = ['beras', 'daging', 'sayur', 'air', 'buah'];

export function GameHudBottom({
  snapshot,
  mySlot,
  joystickOnly,
  onDropBook,
  onDiscardItem,
  onHighlightCustomerShelf,
  onOpenKitchen,
  onEatMeal,
  onToggleBase,
  onToggleCar,
  onChangeSport,
}: GameHudBottomProps) {
  const waiting = snapshot.customers.filter((c) => c.state === 'WAITING');
  const myPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
  const partnerPlayer =
    snapshot.mode !== 'solo'
      ? snapshot.players.find((p) => p.id !== myPlayer?.id)
      : undefined;
  const isMasak = snapshot.gameRoom === 'rumah_masak';
  const isSurvival = snapshot.gameRoom === 'survival';
  const isSports = snapshot.gameRoom === 'sports';
  const surv = snapshot.survival;
  const sports = snapshot.sports;
  const maxCarry = 2;

  const bestCookedMeal = surv
    ? SURVIVAL_MEAL_LIST.find((m) => (surv.cookedMeals[m.id] ?? 0) > 0)?.id ?? null
    : null;
  const hasAnyFood = surv
    ? bestCookedMeal !== null ||
      INGREDIENT_ORDER.some((k) => (surv.ingredients[k] ?? 0) > 0)
    : false;
  const totalMeals = surv
    ? SURVIVAL_MEAL_LIST.reduce((sum, m) => sum + (surv.cookedMeals[m.id] ?? 0), 0)
    : 0;

  return (
    <footer className="w-full bg-[#faf5ea]/95 backdrop-blur-xs border-t border-stone-300/90 shrink-0 relative z-30">
      <div className="max-w-[1280px] mx-auto px-2 sm:px-6 h-11 sm:h-auto sm:py-1.5 flex items-center justify-between gap-2.5 overflow-x-auto no-scrollbar">
        {isSports && sports ? (
          <>
            <div className="flex items-center gap-1.5 shrink-0">
              {(['badminton', 'padel'] as SportDiscipline[]).map((sp) => {
                const active = sports.discipline === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onChangeSport?.(sp)}
                    className={`px-2.5 py-1 rounded border text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0369a1] text-white border-[#1c120d]'
                        : 'bg-white text-stone-700 border-stone-300 hover:border-stone-500'
                    }`}
                  >
                    {SPORTS_PROFILES[sp].name}
                  </button>
                );
              })}
              <span className="hidden md:inline text-xs text-stone-600 pl-2 border-l border-stone-300 whitespace-nowrap">
                {SPORTS_PROFILES[sports.discipline].subtitle}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] sm:text-xs text-stone-700 shrink-0 whitespace-nowrap">
              <span>
                {joystickOnly
                  ? 'Joystick gerak & arah pukulan · Tombol Aksi pukul'
                  : 'P1: WASD (gerak/arah) + Spasi · P2: Panah + Enter'}
              </span>
            </div>
          </>
        ) : isSurvival && surv ? (
          <>
            {/* Left: HP + Looted Ingredients */}
            <div className="flex items-center gap-1.5 shrink-0">
              {myPlayer && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-300 text-red-900 text-[11px] sm:text-xs font-bold whitespace-nowrap">
                  <Heart className="w-3 h-3 fill-red-600 text-red-600 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {Math.round(myPlayer.hp)}/{myPlayer.maxHp}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1">
                {INGREDIENT_ORDER.map((ing) => {
                  const meta = SURVIVAL_INGREDIENTS_META[ing];
                  return (
                    <div
                      key={ing}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-stone-300 text-[10px] sm:text-xs whitespace-nowrap"
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{backgroundColor: meta.color}}
                      />
                      <span className="hidden md:inline text-stone-600">{meta.short}</span>
                      <span className="font-mono font-bold text-stone-900">
                        {surv.ingredients[ing] ?? 0}
                      </span>
                    </div>
                  );
                })}
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-[10px] sm:text-xs whitespace-nowrap">
                  <Utensils className="w-3 h-3 text-amber-800" />
                  <span className="font-mono font-bold text-amber-950">{totalMeals}</span>
                </div>
              </div>
            </div>

            {/* Right: Survival Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!hasAnyFood || (myPlayer ? myPlayer.hp >= myPlayer.maxHp : false)}
                onClick={() => onEatMeal?.(bestCookedMeal ?? 'snack')}
                className="px-2 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Utensils className="w-3.5 h-3.5 shrink-0" />
                <span>Makan (+HP)</span>
              </button>
              <button
                type="button"
                onClick={onOpenKitchen}
                className="px-2 py-1 rounded-md bg-[#9a3412] hover:bg-[#7c2d12] text-amber-100 text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>Dapur</span>
              </button>
              <button
                type="button"
                onClick={onToggleBase}
                className="px-2 py-1 rounded-md bg-[#1e3a2f] hover:bg-[#162c24] text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Tent className="w-3.5 h-3.5 shrink-0" />
                <span>{myPlayer?.insideBase ? 'Keluar' : 'Shelter'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleCar}
                className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-bold border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  myPlayer?.drivingCar
                    ? 'bg-amber-400 text-[#1c120d] border-[#1c120d]'
                    : 'bg-white hover:bg-stone-100 text-stone-900 border-stone-400'
                }`}
              >
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>{myPlayer?.drivingCar ? 'Turun' : 'Mobil'}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Player Satchels / Tray with Drop & Buang Options */}
            <div className="flex items-center gap-2 shrink-0">
              {myPlayer && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] sm:text-xs font-bold text-[#1e3a2f] whitespace-nowrap">
                    {myPlayer.name.split(' ')[0]} ({myPlayer.carriedBooks.length}/{maxCarry}):
                  </span>
                  {myPlayer.carriedBooks.length === 0 ? (
                    <span className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">
                      Kosong
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {myPlayer.carriedBooks.map((book, idx) => {
                        const shelf = SHELF_MAP[book.genre];
                        return (
                          <div
                            key={`${book.id}-${idx}`}
                            className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 bg-white border border-stone-400 rounded text-[11px] sm:text-xs"
                          >
                            <span
                              className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs shrink-0"
                              style={{backgroundColor: shelf?.color ?? '#2d5a27'}}
                            />
                            <span className="font-bold text-stone-900 whitespace-nowrap">
                              {book.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDropBook(myPlayer.id, book.id, idx)}
                              title={`Drop ${book.title} ke lantai`}
                              aria-label={`Drop ${book.title}`}
                              className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                            >
                              <ArrowDownToLine className="w-2.5 h-2.5" />
                              <span>Drop</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDiscardItem(myPlayer.id, book.id, idx)}
                              title={`Buang ${book.title}`}
                              aria-label={`Buang ${book.title}`}
                              className="px-1.5 py-0.5 rounded bg-red-100 hover:bg-red-200 border border-red-300 text-red-900 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              <span>Buang</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {partnerPlayer && (
                <div className="hidden lg:flex items-center gap-1.5 text-xs text-stone-600 pl-2 border-l border-stone-300">
                  <span className="font-bold text-sky-900">{partnerPlayer.name}:</span>
                  <span>
                    {partnerPlayer.carriedBooks.length === 0
                      ? 'Kosong'
                      : partnerPlayer.carriedBooks.map((b) => b.title).join(', ')}
                  </span>
                </div>
              )}
            </div>

            {/* Active Customer Queue */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] sm:text-xs font-bold text-stone-600 whitespace-nowrap">
                {isMasak ? 'Order:' : 'Kasir:'}
              </span>
              {waiting.length === 0 ? (
                <span className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">
                  Belum ada antrean
                </span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {waiting.map((c) => {
                    const shelf = SHELF_MAP[c.wantedBook.genre];
                    const ready = snapshot.players.some((p) =>
                      p.carriedBooks.some((b) => b.id === c.wantedBook.id),
                    );
                    const isDt = c.channel === 'drivethru';
                    return joystickOnly ? (
                      <div
                        key={c.id}
                        className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded border text-[11px] sm:text-xs whitespace-nowrap pointer-events-none ${
                          ready
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                            : isDt
                              ? 'bg-amber-50 border-amber-400 text-amber-950'
                              : 'bg-white border-stone-400 text-stone-800'
                        }`}
                      >
                        <span
                          className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs shrink-0"
                          style={{backgroundColor: shelf.color}}
                        />
                        {isDt && (
                          <span className="font-mono font-bold text-[10px] text-amber-800">DT</span>
                        )}
                        <span>{c.wantedBook.title}</span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-600">{shelf.shortLabel}</span>
                      </div>
                    ) : (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onHighlightCustomerShelf(c.wantedBook.genre, c.id)}
                        className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded border text-[11px] sm:text-xs cursor-pointer whitespace-nowrap ${
                          ready
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                            : isDt
                              ? 'bg-amber-50 border-amber-400 text-amber-950 hover:bg-amber-100'
                              : 'bg-white border-stone-400 text-stone-800 hover:bg-stone-100'
                        }`}
                      >
                        <span
                          className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs shrink-0"
                          style={{backgroundColor: shelf.color}}
                        />
                        {isDt && (
                          <span className="font-mono font-bold text-[10px] text-amber-800">DT</span>
                        )}
                        <span>{c.wantedBook.title}</span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-600">{shelf.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </footer>
  );
}
