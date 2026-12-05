import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, Check, Eraser, Hammer, Shield, Sword, X} from 'lucide-react';
import {
  CRAFTABLE_WEAPONS,
  OUTDOOR_MATERIALS_META,
  WEAPON_CATALOG,
} from '../game/constants';
import type {OutdoorMaterialId, OutdoorWorldState, WeaponId} from '../game/types';

interface OutdoorCraftingModalProps {
  open: boolean;
  outdoor: OutdoorWorldState;
  equippedWeapon: WeaponId;
  onCraftWeapon: (weaponId: WeaponId) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onClose: () => void;
}

const MATERIAL_KEYS: OutdoorMaterialId[] = ['kayu', 'batu', 'besi', 'tali', 'herba'];

function gridsMatch(
  a: Array<OutdoorMaterialId | null>,
  b: Array<OutdoorMaterialId | null>,
): boolean {
  for (let i = 0; i < 9; i++) {
    if ((a[i] ?? null) !== (b[i] ?? null)) return false;
  }
  return true;
}

export function OutdoorCraftingModal({
  open,
  outdoor,
  equippedWeapon,
  onCraftWeapon,
  onEquipWeapon,
  onClose,
}: OutdoorCraftingModalProps) {
  const [selectedRecipeId, setSelectedRecipeId] = useState<WeaponId>('pentungan_kayu');
  const [grid, setGrid] = useState<Array<OutdoorMaterialId | null>>(
    () => [...WEAPON_CATALOG.pentungan_kayu.grid],
  );
  const [activeBrush, setActiveBrush] = useState<OutdoorMaterialId | null>('kayu');

  useEffect(() => {
    if (open) {
      setGrid([...WEAPON_CATALOG[selectedRecipeId].grid]);
    }
  }, [open, selectedRecipeId]);

  const matchedRecipe = useMemo(() => {
    return (
      CRAFTABLE_WEAPONS.find((w) => gridsMatch(w.grid, grid)) ??
      WEAPON_CATALOG[selectedRecipeId]
    );
  }, [grid, selectedRecipeId]);

  if (!open) return null;

  const isExactGridMatch = CRAFTABLE_WEAPONS.some((w) => gridsMatch(w.grid, grid));
  const activeRecipe = isExactGridMatch ? matchedRecipe : WEAPON_CATALOG[selectedRecipeId];
  const unlocked = outdoor.unlockedWeapons.includes(activeRecipe.id);
  const isEquipped = equippedWeapon === activeRecipe.id;
  const costEntries = Object.entries(activeRecipe.cost) as Array<[OutdoorMaterialId, number]>;
  const canAfford = costEntries.every(([mat, amt]) => (outdoor.materials[mat] ?? 0) >= amt);

  const handleSelectRecipe = (id: WeaponId) => {
    setSelectedRecipeId(id);
    setGrid([...WEAPON_CATALOG[id].grid]);
  };

  const handleCellClick = (index: number) => {
    setGrid((prev) => {
      const next = [...prev];
      next[index] = next[index] === activeBrush ? null : activeBrush;
      return next;
    });
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[58] bg-stone-950/65 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#faf5ea] pixel-panel rounded-xl p-3.5 sm:p-5 space-y-3.5 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-300 pb-2.5 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#78350f] text-amber-200 border-2 border-[#1c120d] flex items-center justify-center shrink-0">
              <Hammer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#1c1917] leading-tight">
                Meja Crafting Senjata (3×3)
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-600">
                Susun material ala Minecraft atau pilih resep untuk melawan serangan Zombie.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Crafting"
            className="p-1.5 sm:p-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Material Inventory Bar */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {MATERIAL_KEYS.map((matKey) => {
            const meta = OUTDOOR_MATERIALS_META[matKey];
            const count = outdoor.materials[matKey] ?? 0;
            const brushSelected = activeBrush === matKey;
            return (
              <button
                key={matKey}
                type="button"
                onClick={() => setActiveBrush(matKey)}
                className={`p-1.5 sm:p-2 rounded-lg border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-1 ${
                  brushSelected
                    ? 'bg-amber-50 border-[#1c120d] shadow-xs'
                    : 'bg-white border-stone-300 hover:border-stone-400'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-xs border shrink-0"
                    style={{backgroundColor: meta.color, borderColor: meta.border}}
                  />
                  <span className="text-[11px] sm:text-xs font-bold text-stone-800 truncate">
                    {meta.short}
                  </span>
                </div>
                <span className="font-mono text-xs sm:text-sm font-bold text-stone-900 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Split: Recipe Book (Left) + 3x3 Crafting Table (Right) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
          {/* Left: Recipe Book */}
          <div className="md:col-span-5 bg-white border-2 border-stone-300 rounded-xl p-2.5 space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-stone-200">
              <span className="text-xs font-bold text-stone-700">Daftar Resep Senjata</span>
              <button
                type="button"
                onClick={() => onEquipWeapon('tangan')}
                className={`text-[11px] font-bold px-2 py-0.5 rounded border cursor-pointer ${
                  equippedWeapon === 'tangan'
                    ? 'bg-[#1e3a2f] text-white border-[#1e3a2f]'
                    : 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200'
                }`}
              >
                Tangan
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
              {CRAFTABLE_WEAPONS.map((recipe) => {
                const isUnlocked = outdoor.unlockedWeapons.includes(recipe.id);
                const isSelected = activeRecipe.id === recipe.id;
                const equipped = equippedWeapon === recipe.id;
                const reqEntries = Object.entries(recipe.cost) as Array<[OutdoorMaterialId, number]>;
                const affordable = reqEntries.every(([m, a]) => (outdoor.materials[m] ?? 0) >= a);

                return (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => handleSelectRecipe(recipe.id)}
                    className={`w-full p-2 rounded-lg border-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#f4ecdc] border-[#1c120d]'
                        : 'bg-stone-50 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0 border border-stone-900/40"
                          style={{backgroundColor: recipe.color}}
                        />
                        <span className="font-display text-sm font-bold text-stone-900 truncate">
                          {recipe.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-600 mt-0.5 flex flex-wrap gap-1.5">
                        <span>DMG {recipe.damage}</span>
                        <span>·</span>
                        <span>{recipe.ranged ? 'Jarak Jauh' : `Jarak ${recipe.range}`}</span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {equipped ? (
                        <span className="px-2 py-0.5 rounded bg-[#1e3a2f] text-white text-[10px] font-bold">
                          Dipakai
                        </span>
                      ) : isUnlocked ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-bold">
                          Siap
                        </span>
                      ) : (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                            affordable
                              ? 'bg-amber-100 text-amber-950 border border-amber-300'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {reqEntries
                            .map(([m, a]) => `${a} ${OUTDOOR_MATERIALS_META[m].short}`)
                            .join(' + ')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Interactive 3x3 Minecraft Grid + Output Slot */}
          <div className="md:col-span-7 bg-[#d6c9b4] border-2 border-[#2e1c14] rounded-xl p-3 sm:p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2e1c14]">
                Pola Meja Crafting (Klik kotak untuk susun/hapus blok)
              </span>
              <button
                type="button"
                onClick={() => setGrid(Array(9).fill(null))}
                className="px-2 py-1 rounded bg-[#faf5ea] hover:bg-white border border-stone-500 text-[11px] font-bold text-stone-800 flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                <span>Bersihkan</span>
              </button>
            </div>

            {/* 3x3 Grid -> Output */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 py-1">
              <div className="grid grid-cols-3 gap-1.5 p-2 rounded-lg bg-[#8b7a62] border-2 border-[#3f2c1e] shadow-inner">
                {grid.map((cellMat, idx) => {
                  const meta = cellMat ? OUTDOOR_MATERIALS_META[cellMat] : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleCellClick(idx)}
                      title={meta ? meta.name : 'Kotak Kosong'}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-md bg-[#c6baa4] hover:bg-[#d8cebc] border-2 border-[#5c4938] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform active:scale-95"
                    >
                      {meta ? (
                        <>
                          <span
                            className="w-6 h-6 sm:w-7 sm:h-7 rounded-xs border-2 shadow-xs"
                            style={{backgroundColor: meta.color, borderColor: meta.border}}
                          />
                          <span className="text-[9px] font-bold text-stone-900 leading-none">
                            {meta.short}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-stone-500/70">·</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <ArrowRight className="w-6 h-6 text-[#3f2c1e] rotate-90 sm:rotate-0 shrink-0" />

              {/* Output Slot */}
              <div className="flex-1 w-full sm:w-auto bg-[#faf5ea] border-2 border-[#2e1c14] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg border-2 border-[#1c120d] flex items-center justify-center text-white shrink-0"
                      style={{backgroundColor: activeRecipe.color}}
                    >
                      {activeRecipe.ranged ? (
                        <Shield className="w-5 h-5" />
                      ) : (
                        <Sword className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-stone-900 truncate">
                        {activeRecipe.name}
                      </div>
                      <div className="text-[11px] text-stone-600 font-mono">
                        DMG {activeRecipe.damage} · Dorong {activeRecipe.knockback}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-stone-700 leading-snug">
                  {activeRecipe.description}
                </p>

                {!unlocked && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {costEntries.map(([mat, amt]) => {
                      const have = outdoor.materials[mat] ?? 0;
                      const ok = have >= amt;
                      return (
                        <span
                          key={mat}
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            ok
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : 'bg-red-50 border-red-300 text-red-800'
                          }`}
                        >
                          {OUTDOOR_MATERIALS_META[mat].short}: {have}/{amt}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="pt-1">
                  {isEquipped ? (
                    <div className="w-full py-2 px-3 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>Sedang Dipakai</span>
                    </div>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipWeapon(activeRecipe.id)}
                      className="w-full py-2 px-3 rounded-lg bg-[#1e3a2f] hover:bg-[#162c24] text-white text-xs font-bold pixel-btn cursor-pointer"
                    >
                      Pasang {activeRecipe.name}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onCraftWeapon(activeRecipe.id)}
                      className="w-full py-2 px-3 rounded-lg bg-[#b45309] hover:bg-[#92400e] disabled:bg-stone-400 text-white text-xs font-bold pixel-btn cursor-pointer"
                    >
                      {canAfford ? `Craft & Pasang ${activeRecipe.name}` : 'Material Belum Cukup'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
