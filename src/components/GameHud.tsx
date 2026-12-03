import {Flame, Heart, Moon, Pause, Play, SlidersHorizontal, Sun, Sunset, X} from 'lucide-react';
import {SHELF_MAP} from '../game/constants';
import type {DayPhase, GameSnapshot, GenreId, PlayerSlotId} from '../game/types';

interface GameHudTopProps {
  snapshot: GameSnapshot;
  mySlot: PlayerSlotId;
  roomCode: string | null;
  onOpenSettings: () => void;
  onTogglePause: () => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function DayPhaseBadge({dayPhase, clockLabel}: {dayPhase: DayPhase; clockLabel: string}) {
  const isNight = dayPhase === 'MALAM';
  const Icon = dayPhase === 'MALAM' ? Moon : dayPhase === 'SORE' ? Sunset : Sun;
  const label =
    dayPhase === 'PAGI'
      ? 'Pagi'
      : dayPhase === 'SIANG'
        ? 'Siang'
        : dayPhase === 'SORE'
          ? 'Sore'
          : 'Malam · Waspada Pencuri';

  return (
    <div
      className={`flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
        isNight ? 'text-indigo-900' : dayPhase === 'SORE' ? 'text-amber-800' : 'text-stone-700'
      }`}
    >
      <Icon
        className={`w-4 h-4 ${
          isNight ? 'text-indigo-700' : dayPhase === 'SORE' ? 'text-orange-600' : 'text-amber-600'
        }`}
      />
      <span className="font-mono tabular-nums">{clockLabel}</span>
      <span aria-hidden="true">·</span>
      <span>{label}</span>
    </div>
  );
}

export function GameHudTop({
  snapshot,
  mySlot,
  roomCode,
  onOpenSettings,
  onTogglePause,
}: GameHudTopProps) {
  const quiet = Math.round(snapshot.quietness);
  const order = Math.round(snapshot.orderliness);
  const isPaused = snapshot.phase === 'PAUSED';

  return (
    <header className="w-full bg-[#faf5ea] border-b-2 border-[#2e1c14] shrink-0">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3">
        {/* Zone 1: Brand + Day/Night Clock + Shift Timer */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <span className="font-display text-base sm:text-xl font-bold text-[#1e3a2f] whitespace-nowrap shrink-0">
            Lentera Pustaka
          </span>
          <span aria-hidden="true" className="text-stone-400">
            ·
          </span>
          <DayPhaseBadge dayPhase={snapshot.dayPhase} clockLabel={snapshot.clockLabel} />
          <span aria-hidden="true" className="text-stone-400 hidden lg:inline">
            ·
          </span>
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-stone-700 whitespace-nowrap shrink-0">
            <span className="font-bold">Shift {snapshot.shift}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                snapshot.timeRemaining <= 15 ? 'text-red-700' : 'text-stone-900'
              }`}
            >
              {formatTime(snapshot.timeRemaining)}
            </span>
            {roomCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-xs font-bold text-[#9a3412]">
                  {roomCode} ({mySlot.toUpperCase()})
                </span>
              </>
            )}
          </div>
        </div>

        {/* Zone 2: Numeric Telemetry */}
        <div className="hidden md:flex items-center gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-stone-500 text-xs">Skor</span>
            <span className="font-mono font-bold tabular-nums text-stone-900">
              {snapshot.score.toLocaleString('id-ID')}
            </span>
            {snapshot.combo > 1 && (
              <span className="flex items-center gap-0.5 text-xs font-mono font-bold text-amber-700">
                <Flame className="w-3.5 h-3.5 text-amber-600" />x{snapshot.combo}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="text-stone-500 text-xs hidden xl:inline">Reputasi</span>
            <div
              className="flex items-center gap-0.5"
              aria-label={`Reputasi ${snapshot.reputation} dari ${snapshot.maxReputation}`}
            >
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

          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="text-stone-500 text-xs">Tenang</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                quiet < 60 ? 'text-red-700' : 'text-emerald-800'
              }`}
            >
              {quiet}%
            </span>
          </div>

          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="text-stone-500 text-xs">Rapi</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                order < 60 ? 'text-amber-700' : 'text-emerald-800'
              }`}
            >
              {order}%
            </span>
          </div>
        </div>

        {/* Zone 3: Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-2.5 py-1.5 text-xs font-bold text-stone-800 bg-white hover:bg-stone-100 rounded-md pixel-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Opsi</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="px-3 py-1.5 text-xs font-bold text-white bg-[#1e3a2f] hover:bg-[#162c24] rounded-md pixel-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

interface GameHudBottomProps {
  snapshot: GameSnapshot;
  mySlot: PlayerSlotId;
  onDropBook: (playerId: PlayerSlotId, bookId: string) => void;
  onHighlightCustomerShelf: (shelfId: GenreId, customerId: string) => void;
}

export function GameHudBottom({
  snapshot,
  mySlot,
  onDropBook,
  onHighlightCustomerShelf,
}: GameHudBottomProps) {
  const waiting = snapshot.customers.filter((c) => c.state === 'WAITING');
  const myPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
  const partnerPlayer =
    snapshot.mode !== 'solo'
      ? snapshot.players.find((p) => p.id !== myPlayer?.id)
      : undefined;

  return (
    <footer className="w-full bg-[#faf5ea] border-t-2 border-[#2e1c14] shrink-0">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2.5">
        {/* Player Satchels */}
        <div className="flex flex-wrap items-center gap-2.5">
          {myPlayer && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#1e3a2f] whitespace-nowrap">
                {myPlayer.name} ({myPlayer.carriedBooks.length}/2):
              </span>
              {myPlayer.carriedBooks.length === 0 ? (
                <span className="text-xs text-stone-500">Tangan kosong</span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {myPlayer.carriedBooks.map((book) => {
                    const shelf = SHELF_MAP[book.genre];
                    return (
                      <div
                        key={book.id}
                        className="flex items-center gap-1.5 px-2 py-0.5 bg-white border border-stone-400 rounded text-xs"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{backgroundColor: shelf.color}}
                        />
                        <span className="font-bold text-stone-900 whitespace-nowrap">
                          {book.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDropBook(myPlayer.id, book.id)}
                          aria-label={`Letakkan ${book.title}`}
                          className="text-stone-400 hover:text-red-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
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
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-stone-600 whitespace-nowrap">Kasir:</span>
          {waiting.length === 0 ? (
            <span className="text-xs text-stone-500">Belum ada antrean</span>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              {waiting.map((c) => {
                const shelf = SHELF_MAP[c.wantedBook.genre];
                const ready = snapshot.players.some((p) =>
                  p.carriedBooks.some((b) => b.id === c.wantedBook.id),
                );
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onHighlightCustomerShelf(c.wantedBook.genre, c.id)}
                    className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs cursor-pointer whitespace-nowrap ${
                      ready
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                        : 'bg-white border-stone-400 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{backgroundColor: shelf.color}}
                    />
                    <span>{c.wantedBook.title}</span>
                    <span className="text-stone-400">·</span>
                    <span className="text-stone-600">{shelf.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
