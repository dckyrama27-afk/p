import {useState} from 'react';
import {
  BookOpen,
  Gamepad2,
  QrCode,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
  VolumeX,
} from 'lucide-react';
import {CHARACTER_PROFILES, DIFFICULTY_CONFIG} from '../game/constants';
import type {CharacterId, Difficulty} from '../game/types';
import {CharacterPreview} from './CharacterPreview';

interface TitleScreenProps {
  difficulty: Difficulty;
  highScore: number;
  preferredCharacter: CharacterId;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectCharacter: (c: CharacterId) => void;
  onStartSolo: () => void;
  onStartLocalCoop: () => void;
  onOpenCoopBarcode: () => void;
  onOpenSettings: () => void;
}

const TASKS = [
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
];

export function TitleScreen({
  difficulty,
  highScore,
  preferredCharacter,
  onSelectDifficulty,
  onSelectCharacter,
  onStartSolo,
  onStartLocalCoop,
  onOpenCoopBarcode,
  onOpenSettings,
}: TitleScreenProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#ece2cf] text-[#1c1917] flex flex-col justify-between">
      {/* Top Bar: 3 clean zones */}
      <header className="w-full border-b-2 border-[#2e1c14] bg-[#faf5ea]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-2xl font-bold tracking-tight text-[#1e3a2f] whitespace-nowrap shrink-0">
            Lentera Pustaka
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-700">
            <a href="#mode-bermain" className="hover:text-[#1e3a2f] whitespace-nowrap shrink-0">
              Mode Bermain
            </a>
            <a href="#tugas-pustakawan" className="hover:text-[#1e3a2f] whitespace-nowrap shrink-0">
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
            className="px-4 py-2 text-sm font-bold text-white bg-[#1e3a2f] hover:bg-[#162c24] rounded-lg pixel-btn whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mulai Shift
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-6 py-8 flex-1 flex flex-col justify-center gap-8">
        <section id="mode-bermain" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center gap-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#854d0e]">
                <span>Diorama 2.5D Realis</span>
                <span aria-hidden="true">·</span>
                <span>Siklus Pagi hingga Malam</span>
                <span aria-hidden="true">·</span>
                <span>Solo &amp; Co-op Barcode</span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#1c1917] leading-[1.08]">
                Kelola Perpustakaan dari Pagi hingga Jaga Malam.
              </h1>
              <p className="text-sm sm:text-base text-stone-700 leading-relaxed max-w-xl">
                Bermain sebagai Rama (Helio) atau Nona (Lune), atau berdua lewat undangan QR Barcode.
                Pagi dibuka dengan tenang sebelum keramaian siang dan pencuri di waktu malam.
              </p>
            </div>

            {/* Character & Difficulty Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            {/* 3 Play Mode Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                onClick={onStartSolo}
                className="p-3.5 rounded-xl bg-[#1e3a2f] hover:bg-[#162c24] text-white pixel-btn text-left flex flex-col gap-1 cursor-pointer"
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
                className="p-3.5 rounded-xl bg-[#9a3412] hover:bg-[#7c2d12] text-white pixel-btn text-left flex flex-col gap-1 cursor-pointer"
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

          {/* Right Column: Showcase */}
          <div className="lg:col-span-5">
            <div className="h-full min-h-[300px] rounded-xl overflow-hidden pixel-panel bg-[#2e1c14] relative flex flex-col">
              <div className="relative flex-1 min-h-[240px] overflow-hidden">
                {!imgError ? (
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image_ykb7wlykb7wlykb7__1__fe734a2a.jpg"
                    alt="Karakter Rama (Helio) dan Nona (Lune) bergaya detail realis"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#1e3a2f] to-[#4a2e20] flex items-center justify-center p-6 text-amber-100">
                    <Gamepad2 className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1c120d] via-[#1c120d]/70 to-transparent p-4 text-white">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-amber-300">Duo Pustakawan</p>
                      <p className="font-display text-xl font-bold">
                        Rama (Helio) &amp; Nona (Lune)
                      </p>
                      <p className="text-xs text-stone-200">
                        Kamera 2.5D dinamis dengan siklus pencahayaan pagi hingga malam.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 bg-[#faf5ea]/95 px-2.5 py-1.5 rounded-lg border-2 border-[#1c120d] shrink-0">
                      <CharacterPreview characterId="rama" animate size={42} />
                      <CharacterPreview characterId="nona" animate size={42} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Gameplay Tasks */}
        <section id="tugas-pustakawan" aria-label="Empat Tugas Utama Pustakawan">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TASKS.map((task, idx) => {
              const Icon = task.icon;
              return (
                <div
                  key={task.title}
                  className="bg-[#faf5ea] pixel-panel rounded-xl p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-stone-600 text-xs font-mono font-bold">
                    <span>0{idx + 1}</span>
                    <Icon className="w-4 h-4 text-[#1e3a2f]" aria-hidden="true" />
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
