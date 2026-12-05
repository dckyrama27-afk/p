import {
  Bike,
  Car,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Flame,
  Gauge,
  Hammer,
  Heart,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Pause,
  Play,
  Shield,
  SlidersHorizontal,
  Sun,
  Sunset,
  Swords,
  Tent,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import {
  LONG_ROAD_VEHICLES,
  OUTDOOR_MATERIALS_META,
  ROOM_PROFILES,
  SHELF_MAP,
  WEAPON_CATALOG,
  WEATHER_LABELS,
} from '../game/constants';
import type {
  DayPhase,
  GameRoomId,
  GameSnapshot,
  GenreId,
  LongRoadVehicleKind,
  OutdoorMaterialId,
  PlayerSlotId,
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
    <div className={`flex items-center gap-1 text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 ${color}`}>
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
  const isOutdoor = snapshot.gameRoom === 'outdoor';
  const isLongRoad = snapshot.gameRoom === 'long_road';
  const camp = snapshot.outdoor?.camp;
  const longRoad = snapshot.longRoad;
  const myPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];

  return (
    <header className="w-full bg-[#faf5ea] border-b-2 border-[#2e1c14] shrink-0 relative z-50">
      <div className="max-w-[1280px] mx-auto px-2 sm:px-5 h-10 sm:h-13 flex items-center justify-between gap-2">
        {/* Zone 1: Brand + Day/Night Clock + Cycle Info */}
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
          <DayPhaseBadge
            dayPhase={snapshot.dayPhase}
            clockLabel={snapshot.clockLabel}
            gameRoom={snapshot.gameRoom}
          />
          {(isOutdoor && snapshot.outdoor) && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <WeatherBadge weather={snapshot.outdoor.weather} />
            </>
          )}
          {(isLongRoad && longRoad) && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <WeatherBadge weather={longRoad.weather} />
            </>
          )}
          <span aria-hidden="true" className="text-stone-400">
            ·
          </span>
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-stone-700 whitespace-nowrap shrink-0">
            {isLongRoad && longRoad ? (
              <>
                <span className="font-bold text-stone-900">{longRoad.biome}</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono font-bold text-amber-800">
                  {LONG_ROAD_VEHICLES[longRoad.vehicleKind].name.split(' ')[0]}
                </span>
              </>
            ) : isOutdoor && camp ? (
              <>
                <span className="font-bold">
                  H{snapshot.shift} · W{camp.wave}
                </span>
                <span aria-hidden="true" className="hidden md:inline">·</span>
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
        </div>

        {/* Zone 2: Numeric Telemetry */}
        <div className="flex items-center gap-2 sm:gap-3.5 text-[11px] sm:text-sm overflow-x-auto no-scrollbar">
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

          {isLongRoad && longRoad ? (
            <>
              <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                <Gauge className="w-3.5 h-3.5 text-amber-700" />
                <span className="font-mono font-bold tabular-nums text-stone-900">
                  {Math.round(longRoad.speedKmh)} km/j
                </span>
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                <span className="text-stone-500 text-[10px] sm:text-xs">Jarak</span>
                <span className="font-mono font-bold tabular-nums text-emerald-800">
                  {(longRoad.distanceMeters / 1000).toFixed(2)} km
                </span>
              </div>
            </>
          ) : isOutdoor && camp ? (
            <>
              {myPlayer && (
                <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                  <Heart className="w-3.5 h-3.5 fill-red-600 text-red-600" />
                  <span className="font-mono font-bold tabular-nums text-red-800">
                    {Math.round(myPlayer.hp)}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                <Shield className="w-3.5 h-3.5 text-amber-700" />
                <span className="hidden sm:inline text-stone-500 text-xs">Base</span>
                <span className="font-mono font-bold tabular-nums text-amber-900">
                  {Math.round(camp.baseHp)}
                </span>
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap text-xs">
                <Swords className="w-3.5 h-3.5 text-emerald-800" />
                <span className="font-mono font-bold tabular-nums text-emerald-900">
                  {camp.zombiesDefeated}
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
  onDropBook: (playerId: PlayerSlotId, bookId: string) => void;
  onHighlightCustomerShelf: (shelfId: GenreId, customerId: string) => void;
  onOpenCraft?: () => void;
  onToggleBase?: () => void;
  onToggleCar?: () => void;
  onChangeVehicle?: (v: LongRoadVehicleKind) => void;
}

const MATERIAL_ORDER: OutdoorMaterialId[] = ['kayu', 'batu', 'besi', 'tali', 'herba'];

export function GameHudBottom({
  snapshot,
  mySlot,
  joystickOnly,
  onDropBook,
  onHighlightCustomerShelf,
  onOpenCraft,
  onToggleBase,
  onToggleCar,
  onChangeVehicle,
}: GameHudBottomProps) {
  const waiting = snapshot.customers.filter((c) => c.state === 'WAITING');
  const myPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
  const partnerPlayer =
    snapshot.mode !== 'solo'
      ? snapshot.players.find((p) => p.id !== myPlayer?.id)
      : undefined;
  const isMasak = snapshot.gameRoom === 'rumah_masak';
  const isOutdoor = snapshot.gameRoom === 'outdoor';
  const isLongRoad = snapshot.gameRoom === 'long_road';
  const outdoor = snapshot.outdoor;
  const longRoad = snapshot.longRoad;
  const maxCarry = isOutdoor ? 4 : 2;

  return (
    <footer className="w-full bg-[#faf5ea] border-t-2 border-[#2e1c14] shrink-0 relative z-30">
      <div className="max-w-[1280px] mx-auto px-2 sm:px-6 h-10 sm:h-auto sm:py-1.5 flex items-center justify-between gap-2.5 overflow-x-auto no-scrollbar">
        {isLongRoad && longRoad ? (
          <>
            {/* Left: Vehicle Picker + Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {(['mobil', 'motor', 'truck'] as LongRoadVehicleKind[]).map((vk) => {
                const active = longRoad.vehicleKind === vk;
                const VIcon = vk === 'motor' ? Bike : vk === 'truck' ? Truck : Car;
                return (
                  <button
                    key={vk}
                    type="button"
                    onClick={() => onChangeVehicle?.(vk)}
                    className={`px-2 py-0.5 rounded border text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1c1917] text-amber-300 border-[#1c1917]'
                        : 'bg-white text-stone-700 border-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <VIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{LONG_ROAD_VEHICLES[vk].name.split(' ')[0]}</span>
                  </button>
                );
              })}
              {!joystickOnly && (
                <span className="hidden lg:inline text-xs text-stone-600 pl-2 border-l border-stone-300 whitespace-nowrap">
                  W/↑ Gas · S/↓ Rem · A/D Belok · Spasi Nitro
                </span>
              )}
            </div>

            {/* Right: Nitro & Near Miss */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-sky-600 fill-sky-500" />
                <span className="text-[11px] font-bold text-stone-700">Nitro</span>
                <div className="w-20 sm:w-28 h-2.5 rounded-full bg-stone-200 border border-stone-400 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      longRoad.nitroActive ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                    style={{width: `${Math.round(longRoad.nitro)}%`}}
                  />
                </div>
              </div>
              <div className="text-[11px] sm:text-xs font-mono font-bold text-emerald-800 whitespace-nowrap">
                Salip: {longRoad.nearMissCount}
              </div>
            </div>
          </>
        ) : isOutdoor && outdoor ? (
          <>
            {/* Left: Materials & Equipped Weapon */}
            <div className="flex items-center gap-1.5 shrink-0">
              {myPlayer && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1e3a2f] text-amber-200 text-[11px] sm:text-xs font-bold whitespace-nowrap">
                  <Swords className="w-3 h-3 shrink-0" />
                  <span>{WEAPON_CATALOG[myPlayer.equippedWeapon]?.name ?? 'Tangan'}</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                {MATERIAL_ORDER.map((mat) => {
                  const meta = OUTDOOR_MATERIALS_META[mat];
                  return (
                    <div
                      key={mat}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-stone-300 text-[10px] sm:text-xs whitespace-nowrap"
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{backgroundColor: meta.color}}
                      />
                      <span className="hidden md:inline text-stone-600">{meta.short}</span>
                      <span className="font-mono font-bold text-stone-900">
                        {outdoor.materials[mat] ?? 0}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Outdoor Actions (Craft 3x3, Base Tenda, Naik/Turun Mobil) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenCraft}
                className="px-2 py-1 rounded-md bg-[#78350f] hover:bg-[#5c280b] text-amber-100 text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Hammer className="w-3.5 h-3.5 shrink-0" />
                <span>Craft 3×3</span>
              </button>
              <button
                type="button"
                onClick={onToggleBase}
                className="px-2 py-1 rounded-md bg-[#1e3a2f] hover:bg-[#162c24] text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Tent className="w-3.5 h-3.5 shrink-0" />
                <span>{myPlayer?.insideBase ? 'Keluar Base' : 'Base Tenda'}</span>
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
                <span>{myPlayer?.drivingCar ? 'Turun Mobil' : 'Naik Mobil'}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Player Satchels / Tray */}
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
                    <div className="flex items-center gap-1">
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
                            {!joystickOnly && (
                              <button
                                type="button"
                                onClick={() => onDropBook(myPlayer.id, book.id)}
                                aria-label={`Letakkan ${book.title}`}
                                className="text-stone-400 hover:text-red-700 cursor-pointer"
                              >
                                <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </button>
                            )}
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

