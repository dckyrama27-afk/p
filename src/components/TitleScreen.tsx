import {useEffect, useState} from 'react';
import {
  BookOpen,
  Compass,
  DoorOpen,
  Gamepad2,
  QrCode,
  SlidersHorizontal,
  Trophy,
  User,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  CHARACTER_PROFILES,
  DIFFICULTY_CONFIG,
  ROOM_ORDER,
  ROOM_PROFILES,
  SPORTS_PROFILES,
} from '../game/constants';
import type {
  CharacterId,
  Difficulty,
  GameRoomId,
  SportDiscipline,
} from '../game/types';
import {CharacterPreview} from './CharacterPreview';

interface TitleScreenProps {
  selectedRoom: GameRoomId;
  difficulty: Difficulty;
  highScore: number;
  preferredCharacter: CharacterId;
  selectedSport: SportDiscipline;
  onSelectRoom: (r: GameRoomId) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectCharacter: (c: CharacterId) => void;
  onSelectSport: (s: SportDiscipline) => void;
  onStartSolo: () => void;
  onStartLocalCoop: () => void;
  onOpenCoopBarcode: () => void;
  onOpenSettings: () => void;
}

function getRoomIcon(roomId: GameRoomId) {
  if (roomId === 'rumah_masak') return UtensilsCrossed;
  if (roomId === 'survival') return Compass;
  if (roomId === 'sports') return Trophy;
  return BookOpen;
}

export function TitleScreen({
  selectedRoom,
  difficulty,
  highScore,
  preferredCharacter,
  selectedSport,
  onSelectRoom,
  onSelectDifficulty,
  onSelectCharacter,
  onSelectSport,
  onStartSolo,
  onStartLocalCoop,
  onOpenCoopBarcode,
  onOpenSettings,
}: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);
  const activeRoom = ROOM_PROFILES[selectedRoom];

  useEffect(() => {
    setImgError(false);
  }, [selectedRoom]);

  return (
    <div className="min-h-[100dvh] bg-[#ece2cf] text-[#1c1917] flex flex-col justify-between">
      {/* Compact Top Bar */}
      <header className="w-full border-b border-stone-300/80 bg-[#faf5ea]/95 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <DoorOpen className="w-5 h-5" style={{color: activeRoom.accentColor}} />
            <span
              className="font-display text-xl sm:text-2xl font-bold tracking-tight"
              style={{color: activeRoom.accentColor}}
            >
              Rumah Buku
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-stone-700 whitespace-nowrap">
              Rekor: {highScore.toLocaleString('id-ID')}
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-xs font-bold text-stone-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
            <button
              type="button"
              onClick={onStartSolo}
              style={{backgroundColor: activeRoom.accentColor}}
              className="px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-white hover:opacity-95 rounded-lg pixel-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              Main
            </button>
          </div>
        </div>
      </header>

      {/* Streamlined Hub Content */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col justify-center gap-5">
        {/* Room Selector: Symbol & Name Only */}
        <section id="pilih-ruangan" aria-label="Pilih Ruangan Mini Game">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {ROOM_ORDER.map((roomId) => {
              const room = ROOM_PROFILES[roomId];
              const isSelected = selectedRoom === roomId;
              const RoomIcon = getRoomIcon(roomId);
              return (
                <button
                  key={roomId}
                  type="button"
                  onClick={() => onSelectRoom(roomId)}
                  aria-pressed={isSelected}
                  className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center sm:justify-start gap-2.5 ${
                    isSelected
                      ? 'bg-[#faf5ea] border-[#1c120d]/70 shadow-[0_10px_22px_-8px_rgba(28,18,12,0.28)] ring-2 ring-[#1c120d]/15'
                      : 'bg-[#f4ecdc] border-stone-300 hover:bg-[#faf5ea] hover:border-stone-400 shadow-2xs'
                  }`}
                >
                  <div
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shadow-xs flex items-center justify-center text-white shrink-0"
                    style={{backgroundColor: room.accentColor}}
                  >
                    <RoomIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="font-display text-sm sm:text-base font-bold text-[#1c1917] leading-tight truncate">
                    {room.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Hero: Left Controls + Right Showcase */}
        <section
          id="mode-bermain"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col justify-center gap-4">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1c1917] leading-[1.1]">
                {activeRoom.headline}
              </h1>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                {activeRoom.description}
              </p>
            </div>

            {/* Character & Room-Specific Context Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-stone-700">Karakter</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['rama', 'nona'] as CharacterId[]).map((cid) => {
                    const prof = CHARACTER_PROFILES[cid];
                    const active = preferredCharacter === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onSelectCharacter(cid)}
                        className={`p-2 rounded-lg border-2 flex items-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#e3efe8] border-[#1e3a2f]'
                            : 'bg-white border-stone-300 hover:border-stone-400'
                        }`}
                      >
                        <CharacterPreview characterId={cid} animate={active} size={42} />
                        <div className="text-left min-w-0">
                          <div className="font-display text-sm font-bold text-stone-900">
                            {prof.name}
                          </div>
                          <div className="text-[11px] text-stone-600 truncate">
                            ({prof.codename})
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedRoom === 'sports' ? (
                <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 flex flex-col justify-between gap-2">
                  <div className="text-xs font-bold text-stone-700">Cabang Olahraga</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['badminton', 'padel'] as SportDiscipline[]).map((sp) => {
                      const active = selectedSport === sp;
                      const prof = SPORTS_PROFILES[sp];
                      return (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => onSelectSport(sp)}
                          className={`py-2.5 px-3 rounded-lg border-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0369a1] text-white border-[#1c120d]'
                              : 'bg-white text-stone-800 border-stone-300 hover:border-stone-400'
                          }`}
                        >
                          {prof.name}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-stone-600 leading-snug">
                    {SPORTS_PROFILES[selectedSport].subtitle}
                  </p>
                </div>
              ) : (
                <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 flex flex-col justify-between gap-2">
                  <div className="text-xs font-bold text-stone-700">Tempo Permainan</div>
                  <div
                    className="grid grid-cols-3 gap-1.5"
                    role="tablist"
                    aria-label="Pilih Tempo Shift"
                  >
                    {(['santai', 'normal', 'sibuk'] as Difficulty[]).map((key) => {
                      const active = difficulty === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => onSelectDifficulty(key)}
                          className={`py-2 px-2 text-xs font-bold rounded-md border-2 transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#1e3a2f] text-white border-[#1c120d]'
                              : 'bg-white text-stone-700 border-stone-300 hover:border-stone-400'
                          }`}
                        >
                          {DIFFICULTY_CONFIG[key].label.replace('Shift ', '')}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-stone-600 leading-snug">
                    {DIFFICULTY_CONFIG[difficulty].description}
                  </p>
                </div>
              )}
            </div>

            {/* 3 Play Mode Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                onClick={onStartSolo}
                style={{backgroundColor: activeRoom.accentColor}}
                className="p-3.5 rounded-xl hover:opacity-95 text-white pixel-btn text-left flex flex-col gap-1 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <User className="w-5 h-5 text-amber-300" />
                  <span className="font-mono text-[11px] text-amber-200">1 Pemain</span>
                </div>
                <span className="font-display text-lg font-bold leading-tight">Main Sendiri</span>
                <span className="text-xs text-stone-200">Desktop &amp; Mobile Joystick</span>
              </button>

              <button
                type="button"
                onClick={onOpenCoopBarcode}
                className="p-3.5 rounded-xl bg-[#78350f] hover:bg-[#5c280b] text-white pixel-btn text-left flex flex-col gap-1 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <QrCode className="w-5 h-5 text-amber-200" />
                  <span className="font-mono text-[11px] text-amber-200">Online Co-op</span>
                </div>
                <span className="font-display text-lg font-bold leading-tight">
                  Undangan Barcode
                </span>
                <span className="text-xs text-amber-100">Scan QR untuk main berdua</span>
              </button>

              <button
                type="button"
                onClick={onStartLocalCoop}
                className="p-3.5 rounded-xl bg-[#faf5ea] hover:bg-white text-stone-900 pixel-btn text-left flex flex-col gap-1 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <Users className="w-5 h-5 text-[#1e3a2f]" />
                  <span className="font-mono text-[11px] text-stone-600">Lokal Co-op</span>
                </div>
                <span className="font-display text-lg font-bold leading-tight">
                  Berdua 1 Layar
                </span>
                <span className="text-xs text-stone-600">P1: WASD · P2: Panah + Enter</span>
              </button>
            </div>
          </div>

          {/* Right Column: Room Showcase */}
          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] rounded-xl overflow-hidden pixel-panel bg-[#2e1c14] relative flex flex-col">
              <div className="relative flex-1 min-h-[230px] overflow-hidden">
                {!imgError ? (
                  <img
                    src={activeRoom.showcaseImage}
                    alt={`Suasana ${activeRoom.name} bersama Rama (Helio) dan Nona (Lune)`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#1e3a2f] to-[#7c2d12] flex items-center justify-center p-6 text-amber-100">
                    <Gamepad2 className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1c120d] via-[#1c120d]/75 to-transparent p-4 text-white">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-amber-300">
                        {activeRoom.roomNumber} · {activeRoom.name}
                      </p>
                      <p className="font-display text-xl font-bold">
                        Rama (Helio) &amp; Nona (Lune)
                      </p>
                      <p className="text-xs text-stone-200">{activeRoom.showcaseSubtitle}</p>
                    </div>
                    <div className="flex items-center gap-1 bg-[#faf5ea]/95 px-2.5 py-1.5 rounded-lg border-2 border-[#1c120d] shrink-0">
                      <CharacterPreview characterId="rama" animate size={38} />
                      <CharacterPreview characterId="nona" animate size={38} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
