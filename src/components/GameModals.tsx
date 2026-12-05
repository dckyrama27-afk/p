import {LONG_ROAD_VEHICLES} from '../game/constants';
import type {GameSnapshot} from '../game/types';

interface GameModalsProps {
  snapshot: GameSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onNextShift: () => void;
  onReturnMenu: () => void;
}

export function GameModals({
  snapshot,
  onResume,
  onRestart,
  onNextShift,
  onReturnMenu,
}: GameModalsProps) {
  const isMasak = snapshot.gameRoom === 'rumah_masak';
  const isOutdoor = snapshot.gameRoom === 'outdoor';
  const isLongRoad = snapshot.gameRoom === 'long_road';
  const camp = snapshot.outdoor?.camp;
  const longRoad = snapshot.longRoad;

  if (snapshot.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-40 bg-stone-950/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-md bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-6 space-y-4 my-auto">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#1c1917]">Permainan Dijeda</h2>
            <p className="text-sm text-stone-600">
              {isLongRoad && longRoad
                ? `${LONG_ROAD_VEHICLES[longRoad.vehicleKind].name} · Jarak ${(
                    longRoad.distanceMeters / 1000
                  ).toFixed(2)} km`
                : isOutdoor && camp
                  ? `Hari Survival ${snapshot.shift} · Gelombang ${camp.wave}`
                  : `Shift ${snapshot.shift}`}{' '}
              · Skor{' '}
              <span className="font-mono font-bold">{snapshot.score.toLocaleString('id-ID')}</span>
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1e3a2f] text-white text-sm font-bold pixel-btn cursor-pointer"
            >
              {isLongRoad ? 'Lanjutkan Perjalanan' : 'Lanjutkan Permainan'}
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 px-4 rounded-lg bg-stone-200 text-stone-900 text-sm font-bold pixel-btn cursor-pointer"
            >
              {isLongRoad ? 'Mulai Ulang dari Depan Rumah' : 'Mulai Ulang dari Awal'}
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="w-full py-2.5 px-4 rounded-lg bg-white border-2 border-stone-400 text-stone-800 text-sm font-bold cursor-pointer hover:bg-stone-100"
            >
              Kembali ke Menu Utama
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snapshot.phase === 'SHIFT_SUMMARY') {
    const s = snapshot.stats;
    return (
      <div className="fixed inset-0 z-40 bg-stone-950/65 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-lg bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-6 space-y-4 my-auto">
          <div className="space-y-1">
            <p className="text-xs font-bold text-emerald-800">
              {isOutdoor ? 'Catatan Survival Alam' : 'Laporan Akhir Shift'}
            </p>
            <h2 className="font-display text-3xl font-bold text-[#1c1917]">
              {isOutdoor ? `Hari Survival ${snapshot.shift} Selesai!` : `Shift ${snapshot.shift} Selesai!`}
            </h2>
            <p className="text-sm text-stone-600">
              {isOutdoor
                ? 'Semua senjata, material, & bangunan Base tetap tersimpan untuk hari berikutnya!'
                : isMasak
                  ? 'Dapur tertib dan antrean lancar. Reputasi dipulihkan +1 untuk shift berikutnya.'
                  : 'Perpustakaan aman dan tertib. Reputasi dipulihkan +1 untuk shift berikutnya.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">
                {isOutdoor ? 'Ikan Dipancing' : isMasak ? 'Hidangan Disajikan' : 'Buku Terjual'}
              </div>
              <div className="font-mono font-bold text-xl text-stone-900 tabular-nums">
                {isOutdoor && camp ? camp.fishCaught : s.booksSold}
              </div>
            </div>
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">
                {isOutdoor ? 'Zombie Dikalahkan' : isMasak ? 'Meja Dibersihkan' : 'Buku Dirapikan'}
              </div>
              <div className="font-mono font-bold text-xl text-stone-900 tabular-nums">
                {isOutdoor && camp ? camp.zombiesDefeated : s.booksTidied}
              </div>
            </div>
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">
                {isOutdoor ? 'Masakan Api Unggun' : isMasak ? 'Tamu Dilayani' : 'Pembaca Ditegur'}
              </div>
              <div className="font-mono font-bold text-xl text-stone-900 tabular-nums">
                {isOutdoor && camp ? camp.mealsCooked : s.readersShushed}
              </div>
            </div>
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">
                {isOutdoor ? 'Karya & Senjata' : isMasak ? 'Order Drive-Thru' : 'Pencuri Dicegat'}
              </div>
              <div className="font-mono font-bold text-xl text-stone-900 tabular-nums">
                {isOutdoor && camp
                  ? camp.craftsDone
                  : isMasak
                    ? s.driveThruServed
                    : s.thievesCaught}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-stone-300">
            <div>
              <div className="text-xs text-stone-500">Total Skor</div>
              <div className="font-mono text-2xl font-bold text-[#1e3a2f] tabular-nums">
                {snapshot.score.toLocaleString('id-ID')}
              </div>
            </div>
            <button
              type="button"
              onClick={onNextShift}
              className="px-5 py-2.5 rounded-lg bg-[#1e3a2f] text-white text-sm font-bold pixel-btn cursor-pointer whitespace-nowrap"
            >
              {isOutdoor
                ? `Lanjut Hari ${snapshot.shift + 1}`
                : `Lanjut ke Shift ${snapshot.shift + 1}`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snapshot.phase === 'GAME_OVER') {
    const t = snapshot.totalStats;
    return (
      <div className="fixed inset-0 z-40 bg-stone-950/70 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-lg bg-[#faf5ea] pixel-panel rounded-xl p-4 sm:p-6 space-y-4 my-auto">
          <div className="space-y-1">
            <p className="text-xs font-bold text-red-700">
              {isOutdoor
                ? 'Serangan Zombie Menembus Pertahanan'
                : isMasak
                  ? 'Reputasi Restoran Habis'
                  : 'Reputasi Perpustakaan Habis'}
            </p>
            <h2 className="font-display text-3xl font-bold text-[#1c1917]">
              {isOutdoor ? 'Bertahan Dihentikan' : 'Shift Dihentikan'}
            </h2>
            {snapshot.lastIncident && (
              <p className="text-sm text-stone-700">{snapshot.lastIncident}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">Skor Akhir</div>
              <div className="font-mono font-bold text-lg text-[#1e3a2f] tabular-nums">
                {snapshot.score.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">Rekor</div>
              <div className="font-mono font-bold text-lg text-stone-900 tabular-nums">
                {snapshot.highScore.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="p-3 bg-white border-2 border-stone-300 rounded-lg">
              <div className="text-stone-500 text-xs">{isOutdoor ? 'Gelombang' : 'Shift'}</div>
              <div className="font-mono font-bold text-lg text-stone-900 tabular-nums">
                {isOutdoor && camp ? camp.wave : snapshot.shift}
              </div>
            </div>
          </div>

          {isOutdoor && camp ? (
            <div className="text-xs text-stone-600 flex flex-wrap gap-x-3 gap-y-1">
              <span>Hari Survival: {snapshot.shift}</span>
              <span>·</span>
              <span>Zombie Dikalahkan: {camp.zombiesDefeated}</span>
              <span>·</span>
              <span>Senjata &amp; Craft: {camp.craftsDone}</span>
              <span>·</span>
              <span>Ikan &amp; Buruan: {camp.fishCaught + camp.gameHunted}</span>
            </div>
          ) : (
            <div className="text-xs text-stone-600 flex flex-wrap gap-x-3 gap-y-1">
              <span>{isMasak ? 'Disajikan' : 'Terjual'}: {t.booksSold}</span>
              <span>·</span>
              <span>{isMasak ? 'Meja Bersih' : 'Dirapikan'}: {t.booksTidied}</span>
              <span>·</span>
              <span>{isMasak ? 'Tamu Meja' : 'Ditegur'}: {t.readersShushed}</span>
              <span>·</span>
              <span>
                {isMasak ? `Drive-Thru: ${t.driveThruServed}` : `Pencuri Dicegat: ${t.thievesCaught}`}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onRestart}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#1e3a2f] text-white text-sm font-bold pixel-btn cursor-pointer whitespace-nowrap"
            >
              Main Lagi
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="py-2.5 px-4 rounded-lg bg-white border-2 border-stone-400 text-stone-800 text-sm font-bold cursor-pointer hover:bg-stone-100 whitespace-nowrap"
            >
              Menu Utama
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

