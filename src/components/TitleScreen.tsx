import {useEffect, useState} from 'react';
import {
  BellRing,
  BookOpen,
  Car,
  Compass,
  DoorOpen,
  Flame,
  Gamepad2,
  Gauge,
  Hammer,
  QrCode,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Tent,
  Trees,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  VolumeX,
  Bike,
} from 'lucide-react';
import {
  CHARACTER_PROFILES,
  DIFFICULTY_CONFIG,
  LONG_ROAD_VEHICLES,
  ROOM_PROFILES,
} from '../game/constants';
import type {CharacterId, Difficulty, GameRoomId, LongRoadVehicleKind} from '../game/types';
import {CharacterPreview} from './CharacterPreview';

interface TitleScreenProps {
  selectedRoom: GameRoomId;
  difficulty: Difficulty;
  highScore: number;
  preferredCharacter: CharacterId;
  selectedVehicle: LongRoadVehicleKind;
  onSelectRoom: (r: GameRoomId) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectCharacter: (c: CharacterId) => void;
  onSelectVehicle: (v: LongRoadVehicleKind) => void;
  onStartSolo: () => void;
  onStartLocalCoop: () => void;
  onOpenCoopBarcode: () => void;
  onOpenSettings: () => void;
}

const TASKS_BY_ROOM: Record<
  GameRoomId,
  Array<{icon: typeof BookOpen; title: string; description: string}>
> = {
  rumah_buku: [
    {
      icon: BookOpen,
      title: 'Cari Buku Pembeli',
      description:
        'Cek judul pesanan di meja kasir, ambil dari rak kategori yang sesuai, lalu serahkan sebelum pembeli bosan.',
    },
    {
      icon: Sparkles,
      title: 'Rapikan Buku Berantakan',
      description:
        'Bersihkan tumpukan buku yang berserakan di lorong dan meja agar pencarian di rak tetap cepat.',
    },
    {
      icon: VolumeX,
      title: 'Tegur Pembaca Berisik',
      description:
        'Awasi meja baca pusat. Segera tegur pengunjung yang ramai atau menelepon sebelum ketenangan turun.',
    },
    {
      icon: ShieldAlert,
      title: 'Cegat Pencuri Malam',
      description:
        'Saat malam tiba, waspadai pencuri yang mengendap di rak dan hentikan sebelum melewati gerbang keamanan.',
    },
  ],
  rumah_masak: [
    {
      icon: UtensilsCrossed,
      title: 'Masak Pesanan Dapur',
      description:
        'Ambil pesanan dari stasiun Grill, Wajan, Oven, Bento, Bar Minuman, atau Salad lalu sajikan di kasir dine-in.',
    },
    {
      icon: Car,
      title: 'Layani Antrian Drive-Thru',
      description:
        'Antarkan hidangan hangat ke loket Drive-Thru sebelum mobil & skuter menunggu terlalu lama (+Bonus Cepat).',
    },
    {
      icon: Sparkles,
      title: 'Bersihkan Meja Kotor',
      description:
        'Rapikan tumpukan piring kotor dan saus tumpah di area makan maupun sekitar stasiun dapur.',
    },
    {
      icon: BellRing,
      title: 'Layani Tamu Dine-In',
      description:
        'Suasana aman tanpa maling! Penuhi panggilan tamu meja makan yang butuh saus, tisu, atau tambahan minum.',
    },
  ],
  outdoor: [
    {
      icon: Car,
      title: 'Map Luas & Mobil Jelajah',
      description:
        'Jelajahi hutan pinus lebat, danau luas, tambang besi, hingga jalan lingkar dengan mobil ekspedisi.',
    },
    {
      icon: Swords,
      title: 'Bertahan Serangan Zombie',
      description:
        'Siang-malam dan cuaca berganti otomatis. Hadapi gelombang zombie yang mengincar kemah dan pemain.',
    },
    {
      icon: Hammer,
      title: 'Crafting Senjata 3×3',
      description:
        'Kumpulkan kayu, batu, besi, dan serat tali lalu rakit pentungan, tombak, kapak, pedang, atau busur.',
    },
    {
      icon: Tent,
      title: 'Base Tenda & Api Unggun',
      description:
        'Masuki tenda sebagai Base untuk memulihkan HP, memperkuat pertahanan, dan memasak hasil buruan.',
    },
  ],
  long_road: [
    {
      icon: Compass,
      title: 'Start Depan Rumah',
      description:
        'Perjalanan dimulai langsung dari pelataran depan rumah sebelum meluncur mulus ke jalan raya terbuka.',
    },
    {
      icon: Car,
      title: 'Mobil, Motor & Truck',
      description:
        'Pilih kendaraan jalan-jalan favoritmu dengan kecepatan puncak, kelincahan selip, dan daya nitro unik.',
    },
    {
      icon: Gauge,
      title: 'POV Luar Ala Most Wanted',
      description:
        'Rasakan kamera kejaran dari belakang kendaraan dengan efek kecepatan tinggi, nitro, dan salip nyaris.',
    },
    {
      icon: Flame,
      title: 'Trek & Cuaca Otomatis',
      description:
        'Lintasan dan tikungan terbentuk otomatis melintasi hutan, pesisir, jembatan senja, hingga tol malam.',
    },
  ],
};

export function TitleScreen({
  selectedRoom,
  difficulty,
  highScore,
  preferredCharacter,
  selectedVehicle,
  onSelectRoom,
  onSelectDifficulty,
  onSelectCharacter,
  onSelectVehicle,
  onStartSolo,
  onStartLocalCoop,
  onOpenCoopBarcode,
  onOpenSettings,
}: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);
  const activeRoom = ROOM_PROFILES[selectedRoom];
  const tasks = TASKS_BY_ROOM[selectedRoom];

  useEffect(() => {
    setImgError(false);
  }, [selectedRoom]);

  return (
    <div className="min-h-[100dvh] bg-[#ece2cf] text-[#1c1917] flex flex-col justify-between">
      {/* Top Bar: 3 clean zones */}
      <header className="w-full border-b-2 border-[#2e1c14] bg-[#faf5ea]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <DoorOpen className="w-5 h-5" style={{color: activeRoom.accentColor}} />
            <span
              className="font-display text-xl sm:text-2xl font-bold tracking-tight"
              style={{color: activeRoom.accentColor}}
            >
              {activeRoom.name}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-700">
            <a href="#pilih-ruangan" className="hover:text-[#1e3a2f] whitespace-nowrap shrink-0">
              Ruangan Game
            </a>
            <a href="#mode-bermain" className="hover:text-[#1e3a2f] whitespace-nowrap shrink-0">
              Mode Bermain
            </a>
            <a href="#tugas-ruangan" className="hover:text-[#1e3a2f] whitespace-nowrap shrink-0">
              Tugas Utama
            </a>
            <span className="text-stone-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums font-semibold text-stone-900 whitespace-nowrap shrink-0">
              Rekor: {highScore.toLocaleString('id-ID')}
            </span>
          </nav>

          <button
            type="button"
            onClick={onStartSolo}
            style={{backgroundColor: activeRoom.accentColor}}
            className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-white hover:opacity-95 rounded-lg pixel-btn whitespace-nowrap shrink-0 cursor-pointer"
          >
            Masuk {activeRoom.name}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-7 flex-1 flex flex-col justify-center gap-5 sm:gap-6">
        {/* Efficient Room Selector Hub: Symbol & Name Only */}
        <section id="pilih-ruangan" aria-label="Pilih Ruangan Mini Game" className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-bold text-stone-700 uppercase tracking-wider">
              Pilih Ruangan
            </div>
            <span className="font-mono text-xs text-stone-600 sm:hidden">
              Rekor: {highScore.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
            {(['rumah_buku', 'rumah_masak', 'outdoor', 'long_road'] as GameRoomId[]).map((roomId) => {
              const room = ROOM_PROFILES[roomId];
              const isSelected = selectedRoom === roomId;
              const RoomIcon =
                roomId === 'rumah_masak'
                  ? UtensilsCrossed
                  : roomId === 'outdoor'
                    ? Trees
                    : roomId === 'long_road'
                      ? Gauge
                      : BookOpen;
              return (
                <button
                  key={roomId}
                  type="button"
                  onClick={() => onSelectRoom(roomId)}
                  aria-pressed={isSelected}
                  className={`px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl border-2 transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3 ${
                    isSelected
                      ? 'bg-[#faf5ea] border-[#1c120d] shadow-[0_4px_0_#1c120d]'
                      : 'bg-[#f4ecdc] border-stone-400 hover:bg-[#faf5ea] hover:border-stone-600'
                  }`}
                >
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border-2 border-[#1c120d] flex items-center justify-center text-white shrink-0"
                    style={{backgroundColor: room.accentColor}}
                  >
                    <RoomIcon className="w-5 h-5" />
                  </div>
                  <span className="font-display text-sm sm:text-lg font-bold text-[#1c1917] leading-tight text-center sm:text-left truncate">
                    {room.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section
          id="mode-bermain"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col justify-center gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#1c1917] leading-[1.08]">
                {activeRoom.headline}
              </h1>
            </div>

            {/* Character & Difficulty Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-stone-700">Pilih Karakter Anda</div>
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
                        <CharacterPreview characterId={cid} animate={active} size={44} />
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

              <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-700">Tempo Permainan</span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="text-xs font-bold text-[#1e3a2f] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Opsi Menu</span>
                  </button>
                </div>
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
            </div>

            {selectedRoom === 'long_road' && (
              <div className="bg-[#faf5ea] pixel-panel rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-700">
                    Pilih Kendaraan Long Road
                  </span>
                  <span className="text-[11px] font-mono text-stone-600">
                    {LONG_ROAD_VEHICLES[selectedVehicle].subtitle}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['mobil', 'motor', 'truck'] as LongRoadVehicleKind[]).map((vk) => {
                    const spec = LONG_ROAD_VEHICLES[vk];
                    const active = selectedVehicle === vk;
                    const VehicleIcon = vk === 'motor' ? Bike : vk === 'truck' ? Truck : Car;
                    return (
                      <button
                        key={vk}
                        type="button"
                        onClick={() => onSelectVehicle(vk)}
                        className={`p-2.5 rounded-lg border-2 flex items-center justify-center gap-2 cursor-pointer transition-all ${
                          active
                            ? 'bg-[#1c1917] text-amber-300 border-[#1c120d] shadow-xs'
                            : 'bg-white text-stone-800 border-stone-300 hover:border-stone-500'
                        }`}
                      >
                        <VehicleIcon className="w-4 h-4 shrink-0" />
                        <span className="font-display text-sm font-bold">{spec.name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3 Play Mode Actions */}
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
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden pixel-panel bg-[#2e1c14] relative flex flex-col">
              <div className="relative flex-1 min-h-[240px] overflow-hidden">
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
                      <CharacterPreview characterId="rama" animate size={40} />
                      <CharacterPreview characterId="nona" animate size={40} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Gameplay Tasks per Room */}
        <section id="tugas-ruangan" aria-label={`Empat Tugas Utama ${activeRoom.name}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {tasks.map((task, idx) => {
              const Icon = task.icon;
              return (
                <div
                  key={task.title}
                  className="bg-[#faf5ea] pixel-panel rounded-xl p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-stone-600 text-xs font-mono font-bold">
                    <span>0{idx + 1}</span>
                    <Icon
                      className="w-4 h-4"
                      style={{color: activeRoom.accentColor}}
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#1c1917]">{task.title}</h2>
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    {task.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
