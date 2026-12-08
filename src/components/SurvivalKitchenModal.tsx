import {Flame, Heart, Utensils, X} from 'lucide-react';
import {SURVIVAL_INGREDIENTS_META, SURVIVAL_MEAL_LIST} from '../game/constants';
import type {
  LibrarianState,
  SurvivalIngredientId,
  SurvivalMealId,
  SurvivalWorldState,
} from '../game/types';

interface SurvivalKitchenModalProps {
  open: boolean;
  player: LibrarianState;
  survival: SurvivalWorldState;
  onCookMeal: (mealId: SurvivalMealId) => void;
  onEatMeal: (target: SurvivalMealId | 'snack') => void;
  onClose: () => void;
}

const INGREDIENT_ORDER: SurvivalIngredientId[] = ['beras', 'daging', 'sayur', 'air', 'buah'];

export function SurvivalKitchenModal({
  open,
  player,
  survival,
  onCookMeal,
  onEatMeal,
  onClose,
}: SurvivalKitchenModalProps) {
  if (!open) return null;

  const hpPct = Math.round((player.hp / Math.max(1, player.maxHp)) * 100);
  const totalIngredients = INGREDIENT_ORDER.reduce(
    (sum, k) => sum + (survival.ingredients[k] ?? 0),
    0,
  );

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[55] bg-stone-950/65 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-5 space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-stone-300 pb-3 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#9a3412] text-amber-200 border-2 border-[#1c120d] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1c1917] leading-tight">
                Dapur Survival &amp; Konsumsi
              </h2>
              <p className="text-xs text-stone-600">
                Masak bahan loot menjadi makanan lezat, lalu makan untuk memulihkan nyawa (HP).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Dapur"
            className="p-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Player HP Bar & Raw Snack */}
        <div className="bg-white border-2 border-stone-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 space-y-1.5">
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
          </div>

          <button
            type="button"
            disabled={totalIngredients <= 0 || player.hp >= player.maxHp}
            onClick={() => onEatMeal('snack')}
            className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white text-xs font-bold pixel-btn cursor-pointer shrink-0 whitespace-nowrap"
          >
            Makan Bahan Mentah (+HP)
          </button>
        </div>

        {/* Ingredient Bag */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-stone-700">Stok Bahan Makanan (Hasil Loot)</div>
          <div className="grid grid-cols-5 gap-1.5">
            {INGREDIENT_ORDER.map((id) => {
              const meta = SURVIVAL_INGREDIENTS_META[id];
              const qty = survival.ingredients[id] ?? 0;
              return (
                <div
                  key={id}
                  className="bg-white border border-stone-300 rounded-lg p-2 flex flex-col items-center text-center gap-1"
                >
                  <span className="w-3 h-3 rounded-xs" style={{backgroundColor: meta.color}} />
                  <span className="text-[11px] font-semibold text-stone-700 leading-tight">
                    {meta.short}
                  </span>
                  <span className="font-mono font-bold text-sm text-stone-900 tabular-nums">
                    {qty}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cooking Recipes & Cooked Meals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SURVIVAL_MEAL_LIST.map((meal) => {
            const costEntries = Object.entries(meal.cost) as Array<[SurvivalIngredientId, number]>;
            const canCook = costEntries.every(
              ([ing, need]) => (survival.ingredients[ing] ?? 0) >= need,
            );
            const cookedCount = survival.cookedMeals[meal.id] ?? 0;
            const canEat = cookedCount > 0 && player.hp < player.maxHp;

            return (
              <div
                key={meal.id}
                className="bg-white border-2 border-stone-300 rounded-xl p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{backgroundColor: meal.color}}
                      />
                      <h3 className="font-display text-base font-bold text-stone-900 leading-tight">
                        {meal.name}
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded shrink-0">
                      +{meal.healHp} HP
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 leading-snug">{meal.description}</p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {costEntries.map(([ing, need]) => {
                      const have = survival.ingredients[ing] ?? 0;
                      const ok = have >= need;
                      return (
                        <span
                          key={ing}
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            ok
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-red-50 border-red-200 text-red-800'
                          }`}
                        >
                          {SURVIVAL_INGREDIENTS_META[ing].short} {have}/{need}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-stone-200">
                  <button
                    type="button"
                    disabled={!canCook}
                    onClick={() => onCookMeal(meal.id)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#9a3412] hover:bg-[#7c2d12] disabled:bg-stone-300 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Masak</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canEat}
                    onClick={() => onEatMeal(meal.id)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Makan ({cookedCount})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
