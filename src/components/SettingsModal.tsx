import {Gamepad2, Music, Smartphone, Sparkles, Volume2, VolumeX, X} from 'lucide-react';
import {CHARACTER_PROFILES} from '../game/constants';
import type {CharacterId, GameSettings} from '../game/types';
import {CharacterPreview} from './CharacterPreview';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  onUpdateSettings,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-stone-950/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-6 space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-stone-300 pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1c1917]">Opsi Permainan</h2>
            <p className="text-xs text-stone-600">
              Atur karakter, audio, joystick mobile, dan orientasi layar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Opsi"
            className="p-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Character Selection */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-stone-700">Karakter Pustakawan Utama</div>
          <div className="grid grid-cols-2 gap-3">
            {(['rama', 'nona'] as CharacterId[]).map((cid) => {
              const prof = CHARACTER_PROFILES[cid];
              const active = settings.preferredCharacter === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => onUpdateSettings({preferredCharacter: cid})}
                  className={`p-3 rounded-lg border-2 text-left flex items-center gap-3 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#e6f2ec] border-[#1e3a2f]'
                      : 'bg-white border-stone-300 hover:border-stone-400'
                  }`}
                >
                  <CharacterPreview characterId={cid} animate={active} size={54} />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-stone-900">
                      {prof.name}
                    </div>
                    <div className="text-xs text-stone-600 truncate">({prof.codename})</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio, Joystick & Display Toggles */}
        <div className="space-y-2">
          <div className="flex items-center justify-between p-2.5 bg-white border border-stone-300 rounded-lg">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5 text-[#1e3a2f]" />
              <div>
                <div className="text-sm font-semibold text-stone-900">Joystick Layar Sentuh</div>
                <div className="text-xs text-stone-500">Kontrol analog di pojok kiri bawah</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {(['auto', 'always', 'off'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({joystickMode: m})}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                    settings.joystickMode === m
                      ? 'bg-[#1e3a2f] text-white'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {m === 'auto' ? 'Otomatis' : m === 'always' ? 'Aktif' : 'Mati'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between p-2.5 bg-white border border-stone-300 rounded-lg">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-[#1e3a2f]" />
              <div>
                <div className="text-sm font-semibold text-stone-900">Auto Horizontal Mobile</div>
                <div className="text-xs text-stone-500">Otomatis putar mendatar saat main di HP</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({autoLandscapeMobile: !settings.autoLandscapeMobile})
              }
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold pixel-btn cursor-pointer ${
                settings.autoLandscapeMobile
                  ? 'bg-[#1e3a2f] text-white'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              {settings.autoLandscapeMobile ? 'Aktif' : 'Mati'}
            </button>
          </div>

          <div className="flex items-center justify-between p-2.5 bg-white border border-stone-300 rounded-lg">
            <div className="flex items-center gap-2.5">
              {settings.sfxEnabled ? (
                <Volume2 className="w-5 h-5 text-[#1e3a2f]" />
              ) : (
                <VolumeX className="w-5 h-5 text-stone-400" />
              )}
              <div>
                <div className="text-sm font-semibold text-stone-900">Efek Suara (SFX)</div>
                <div className="text-xs text-stone-500">Bel kasir, teguran, dan alarm</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({sfxEnabled: !settings.sfxEnabled})}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold pixel-btn cursor-pointer ${
                settings.sfxEnabled
                  ? 'bg-[#1e3a2f] text-white'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              {settings.sfxEnabled ? 'Aktif' : 'Mati'}
            </button>
          </div>

          <div className="flex items-center justify-between p-2.5 bg-white border border-stone-300 rounded-lg">
            <div className="flex items-center gap-2.5">
              <Music
                className={`w-5 h-5 ${settings.musicEnabled ? 'text-[#1e3a2f]' : 'text-stone-400'}`}
              />
              <div>
                <div className="text-sm font-semibold text-stone-900">Musik Latar</div>
                <div className="text-xs text-stone-500">Melodi santai perpustakaan</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({musicEnabled: !settings.musicEnabled})}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold pixel-btn cursor-pointer ${
                settings.musicEnabled
                  ? 'bg-[#1e3a2f] text-white'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              {settings.musicEnabled ? 'Aktif' : 'Mati'}
            </button>
          </div>

          <div className="flex items-center justify-between p-2.5 bg-white border border-stone-300 rounded-lg">
            <div className="flex items-center gap-2.5">
              <Sparkles
                className={`w-5 h-5 ${settings.highEffects ? 'text-amber-600' : 'text-stone-400'}`}
              />
              <div>
                <div className="text-sm font-semibold text-stone-900">Cahaya &amp; Partikel 3D</div>
                <div className="text-xs text-stone-500">Sinar jendela, lampu malam, dan percikan</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({highEffects: !settings.highEffects})}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold pixel-btn cursor-pointer ${
                settings.highEffects
                  ? 'bg-amber-600 text-white'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              {settings.highEffects ? 'Tinggi' : 'Hemat'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-lg bg-[#1e3a2f] text-white text-sm font-bold pixel-btn cursor-pointer"
        >
          Simpan &amp; Tutup
        </button>
      </div>
    </div>
  );
}
