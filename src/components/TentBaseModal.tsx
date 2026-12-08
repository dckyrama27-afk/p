import {DoorOpen, Flame, Heart, Tent, Utensils} from 'lucide-react';
import {SURVIVAL_INGREDIENTS_META, SURVIVAL_MEAL_LIST} from '../game/constants';
import type {LibrarianState, SurvivalIngredientId, SurvivalWorldState} from '../game/types';

interface TentBaseModalProps {
  open: boolean;
  player: LibrarianState;
  survival: SurvivalWorldState;
  onRestInBase: () => void;
  onOpenKitchen: () => void;
  onExitBase: () => void;
}

const INGREDIENT_KEYS: SurvivalIngredientId[] = ['beras', 'daging', 'sayur', 'air', 'buah'];

export function TentBaseModal({
  open,
  player,
  survival,
  onRestInBase,
  onOpenKitchen,
  onExitBase,
}: TentBaseModalProps) {
  if (!open) return null;

  const hpPct = Math.round((player.hp / Math.max(1, player.maxHp)) * 100);
  const cookedTotal = SURVIVAL_MEAL_LIST.reduce(
    (sum, m) => sum + (survival.cookedMeals[m.id] ?? 0),
    0,
  );
  const rawTotal = INGREDIENT_KEYS.reduce((sum, k) => sum + (survival.ingredients[k] ?? 0), 0);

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
                Shelter Survival
              </h2>
              <p className="text-xs text-stone-600">
                Zona aman untuk beristirahat memulihkan nyawa dan menyiapkan makanan.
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

        {/* Vitals & Provisions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white border-2 border-stone-300 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-stone-700">
              <span className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-red-600 fill-red-600" />
                Nyawa {player.name.split(' ')[0]}
              </span>
              <span className="font-mono tabular-nums text-stone-900">
                {Math.round(player.hp)}/{player.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden border border-stone-300">
              <div
                className={`h-full transition-all ${
                  hpPct > 50 ? 'bg-emerald-600' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-600'
                }`}
                style={{width: `${hpPct}%`}}
              />
            </div>
            <div className="text-[11px] text-stone-600">
              Istirahat di shelter aman dari serangan zombie.
            </div>
          </div>

          <div className="bg-white border-2 border-stone-300 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-stone-700">
              <span className="flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-amber-700" />
                Logistik Makanan
              </span>
              <span className="font-mono tabular-nums text-stone-900">
                {cookedTotal} Matang · {rawTotal} Bahan
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-stone-700">
              {INGREDIENT_KEYS.map((k) => (
                <span key={k} className="font-mono bg-stone-100 px-1.5 py-0.5 rounded">
                  {SURVIVAL_INGREDIENTS_META[k].short}: {survival.ingredients[k] ?? 0}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Shelter Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={player.hp >= player.maxHp}
            onClick={onRestInBase}
            className="p-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-400 text-white pixel-btn text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Heart className="w-5 h-5 shrink-0 text-emerald-100" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">
                {player.hp >= player.maxHp ? 'Nyawa Penuh' : 'Istirahat (+45 HP)'}
              </div>
              <div className="text-[11px] text-emerald-100">Pulihkan nyawa</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenKitchen}
            className="p-3 rounded-xl bg-[#9a3412] hover:bg-[#7c2d12] text-white pixel-btn text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Flame className="w-5 h-5 shrink-0 text-amber-200" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">Dapur &amp; Makan</div>
              <div className="text-[11px] text-amber-100">Masak bahan &amp; isi HP</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onExitBase}
            className="p-3 rounded-xl bg-white hover:bg-stone-100 text-stone-900 border-2 border-[#2e1c14] text-left flex items-center gap-2.5 cursor-pointer"
          >
            <DoorOpen className="w-5 h-5 shrink-0 text-[#1e3a2f]" />
            <div>
              <div className="font-display text-sm font-bold leading-tight">Keluar Shelter</div>
              <div className="text-[11px] text-stone-600">Lanjut jelajah map infinity</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
