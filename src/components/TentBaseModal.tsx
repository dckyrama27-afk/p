import {DoorOpen, Hammer, Heart, ShieldCheck, Tent, Wrench} from 'lucide-react';
import {WEAPON_CATALOG} from '../game/constants';
import type {LibrarianState, OutdoorWorldState} from '../game/types';

interface TentBaseModalProps {
  open: boolean;
  player: LibrarianState;
  outdoor: OutdoorWorldState;
  onRestInBase: () => void;
  onRepairBase: () => void;
  onOpenCrafting: () => void;
  onExitBase: () => void;
}

export function TentBaseModal({
  open,
  player,
  outdoor,
  onRestInBase,
  onRepairBase,
  onOpenCrafting,
  onExitBase,
}: TentBaseModalProps) {
  if (!open) return null;

  const hpPct = Math.round((player.hp / Math.max(1, player.maxHp)) * 100);
  const basePct = Math.round((outdoor.camp.baseHp / Math.max(1, outdoor.camp.baseMaxHp)) * 100);
  const weapon = WEAPON_CATALOG[player.equippedWeapon] ?? WEAPON_CATALOG.tangan;
  const canRepair =
    outdoor.camp.baseHp < outdoor.camp.baseMaxHp && outdoor.materials.kayu >= 2;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[54] bg-stone-950/65 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-5 space-y-4 my-auto">
        {/* Interior Header */}
        <div className="flex items-center justify-between border-b border-stone-300 pb-3 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1e3a2f] text-amber-300 border-2 border-[#1c120d] flex items-center justify-center shrink-0">
              <Tent className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1c1917] leading-tight">
                Interior Base Tenda
              </h2>
              <p className="text-xs text-stone-600">
                Zona aman berlindung dari serangan Zombie &amp; cuaca buruk.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitBase}
            className="px-3 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <DoorOpen className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>

        {/* Vitals Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white border-2 border-stone-300 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-stone-700">
              <span className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-red-600 fill-red-600" />
                Kesehatan {player.name.split(' ')[0]}
              </span>
              <span className="font-mono tabular-nums text-stone-900">
                {Math.round(player.hp)}/{player.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden border border-stone-300">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{width: `${hpPct}%`}}
              />
            </div>
            <div className="text-[11px] text-stone-600">
              Senjata Aktif: <strong className="text-stone-900">{weapon.name}</strong> (DMG{' '}
              {weapon.damage})
            </div>
          </div>

          <div className="bg-white border-2 border-stone-300 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-stone-700">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                Ketahanan Base Tenda
              </span>
              <span className="font-mono tabular-nums text-stone-900">
                {Math.round(outdoor.camp.baseHp)}/{outdoor.camp.baseMaxHp}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden border border-stone-300">
              <div
                className={`h-full transition-all ${
                  basePct < 35 ? 'bg-red-600' : 'bg-amber-600'
                }`}
                style={{width: `${basePct}%`}}
              />
            </div>
            <div className="text-[11px] text-stone-600">
              Stok Kayu: <strong className="font-mono text-stone-900">{outdoor.materials.kayu}</strong> ·
              Besi: <strong className="font-mono text-stone-900">{outdoor.materials.besi}</strong> ·
              Tali: <strong className="font-mono text-stone-900">{outdoor.materials.tali}</strong>
            </div>
          </div>
        </div>

        {/* Base Stations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={player.hp >= player.maxHp}
            onClick={onRestInBase}
            className="p-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-400 text-white pixel-btn text-left flex items-center gap-3 cursor-pointer"
          >
            <Heart className="w-5 h-5 shrink-0 text-emerald-100" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">
                {player.hp >= player.maxHp ? 'HP Sudah Penuh' : 'Istirahat di Tenda (+45 HP)'}
              </div>
              <div className="text-[11px] text-emerald-100">Pulihkan stamina &amp; luka</div>
            </div>
          </button>

          <button
            type="button"
            disabled={!canRepair}
            onClick={onRepairBase}
            className="p-3 rounded-xl bg-[#92400e] hover:bg-[#78350f] disabled:bg-stone-400 text-white pixel-btn text-left flex items-center gap-3 cursor-pointer"
          >
            <Wrench className="w-5 h-5 shrink-0 text-amber-200" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">
                Perkuat Base (+60 HP)
              </div>
              <div className="text-[11px] text-amber-100">Butuh 2 Kayu Rimba</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenCrafting}
            className="p-3 rounded-xl bg-[#1e3a2f] hover:bg-[#162c24] text-white pixel-btn text-left flex items-center gap-3 cursor-pointer"
          >
            <Hammer className="w-5 h-5 shrink-0 text-amber-300" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">
                Meja Crafting Senjata 3×3
              </div>
              <div className="text-[11px] text-stone-200">Rakit pedang, tombak, kapak, busur</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onExitBase}
            className="p-3 rounded-xl bg-white hover:bg-stone-100 text-stone-900 border-2 border-[#2e1c14] text-left flex items-center gap-3 cursor-pointer"
          >
            <DoorOpen className="w-5 h-5 shrink-0 text-[#1e3a2f]" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">
                Keluar ke Lapangan
              </div>
              <div className="text-[11px] text-stone-600">Lanjut jelajah, mobil, &amp; bertahan</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
