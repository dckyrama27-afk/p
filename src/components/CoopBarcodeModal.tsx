import {useEffect, useMemo, useRef, useState} from 'react';
import QRCode from 'qrcode';
import {
  Bike,
  BookOpen,
  Camera,
  Car,
  Check,
  Copy,
  Download,
  Gauge,
  QrCode,
  Trees,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CHARACTER_PROFILES,
  DIFFICULTY_CONFIG,
  LONG_ROAD_VEHICLES,
  ROOM_PROFILES,
} from '../game/constants';
import type {TransportMode} from '../game/multiplayerClient';
import type {
  CharacterId,
  Difficulty,
  GameRoomId,
  LongRoadVehicleKind,
  PlayerSlotId,
  RoomLobbyState,
} from '../game/types';
import {CharacterPreview} from './CharacterPreview';

interface CoopBarcodeModalProps {
  open: boolean;
  lobby: RoomLobbyState | null;
  playerSlot: PlayerSlotId | null;
  wsConnected: boolean;
  transportMode: TransportMode;
  joiningRoomCode: string | null;
  errorMsg: string | null;
  preferredRoom: GameRoomId;
  preferredCharacter: CharacterId;
  preferredDifficulty: Difficulty;
  preferredVehicle: LongRoadVehicleKind;
  onCreateRoom: () => Promise<void> | void;
  onJoinRoom: (code: string) => Promise<void> | void;
  onUpdateLobbyConfig: (cfg: {
    gameRoom?: GameRoomId;
    difficulty?: Difficulty;
    characterId?: CharacterId;
    longRoadVehicle?: LongRoadVehicleKind;
  }) => void;
  onStartCoop: () => void;
  onClose: () => void;
}

function SyncQrSvg({value}: {value: string}) {
  const matrix = useMemo(() => {
    if (!value) return null;
    try {
      const qr = QRCode.create(value, {errorCorrectionLevel: 'M'});
      const size = qr.modules.size;
      const rects: Array<{x: number; y: number}> = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (qr.modules.get(r, c)) {
            rects.push({x: c, y: r});
          }
        }
      }
      return {size, rects};
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return (
      <div className="w-44 h-44 bg-stone-100 flex items-center justify-center text-xs text-stone-500 rounded-lg border-2 border-stone-200">
        Menyiapkan Barcode...
      </div>
    );
  }

  const margin = 2;
  const total = matrix.size + margin * 2;

  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR Barcode undangan untuk ${value}`}
      className="w-44 h-44 border-2 border-stone-200 rounded-lg bg-white p-1"
    >
      <rect width={total} height={total} fill="#ffffff" />
      {matrix.rects.map((pt, i) => (
        <rect
          key={i}
          x={pt.x + margin}
          y={pt.y + margin}
          width={1}
          height={1}
          fill="#1c120d"
        />
      ))}
    </svg>
  );
}

function VisualLinearBarcode({code}: {code: string}) {
  const bars: number[] = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    bars.push(2, (ch % 3) + 1, 1, ((ch >> 2) % 3) + 1, 2, ((ch >> 4) % 2) + 1);
  }
  return (
    <div className="flex flex-col items-center gap-1 pt-1">
      <div className="flex items-stretch h-8 gap-[2px] px-3 py-1 bg-white border border-stone-300 rounded">
        {bars.map((w, idx) => (
          <span key={idx} className="bg-stone-900 block" style={{width: `${w * 2}px`}} />
        ))}
      </div>
      <span className="font-mono text-xs font-bold tracking-[0.25em] text-stone-800">{code}</span>
    </div>
  );
}

export function CoopBarcodeModal({
  open,
  lobby,
  playerSlot,
  wsConnected,
  transportMode,
  joiningRoomCode,
  errorMsg,
  preferredRoom,
  preferredCharacter,
  preferredDifficulty,
  preferredVehicle,
  onCreateRoom,
  onJoinRoom,
  onUpdateLobbyConfig,
  onStartCoop,
  onClose,
}: CoopBarcodeModalProps) {
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const inviteUrl = lobby ? `${window.location.origin}/?room=${lobby.roomCode}` : '';

  useEffect(() => {
    if (!open || !scannerOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    }
  }, [open, scannerOpen]);

  useEffect(() => {
    if (joiningRoomCode && !lobby) {
      setTab('join');
      setJoinCode(joiningRoomCode);
    }
  }, [joiningRoomCode, lobby]);

  useEffect(() => {
    if (lobby && playerSlot === 'p2') {
      setTab('host');
    }
    if (lobby) {
      setCreating(false);
    }
  }, [lobby, playerSlot]);

  if (!open) return null;

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadBarcode = () => {
    if (!inviteUrl || !lobby) return;
    try {
      const qr = QRCode.create(inviteUrl, {errorCorrectionLevel: 'M'});
      const size = qr.modules.size;
      const scale = 8;
      const pad = 16;
      const canvas = document.createElement('canvas');
      canvas.width = size * scale + pad * 2;
      canvas.height = size * scale + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#1c120d';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (qr.modules.get(r, c)) {
            ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
          }
        }
      }
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `undangan-rumah-buku-${lobby.roomCode}.png`;
      link.click();
    } catch {
      // Ignore canvas error
    }
  };

  const handleCreateClick = async () => {
    setCreating(true);
    try {
      await onCreateRoom();
    } finally {
      setCreating(false);
    }
  };

  const handleStartCameraScan = async () => {
    setScannerError(null);
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: {formats: string[]}) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{rawValue: string}>>;
        };
      }
    ).BarcodeDetector;

    if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setScannerError(
        'Kamera scan langsung belum didukung di browser ini. Gunakan kamera HP untuk scan QR di layar teman atau ketik kode 6 huruf.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: 'environment'},
      });
      streamRef.current = stream;
      setScannerOpen(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const detector = new DetectorCtor({formats: ['qr_code']});
      const scanTick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const hits = await detector.detect(videoRef.current);
          if (hits.length > 0) {
            const raw = hits[0].rawValue;
            const match = raw.match(/room=([A-Z0-9]{4,8})/i);
            const code = match ? match[1].toUpperCase() : raw.trim().toUpperCase();
            if (code.length >= 4) {
              setScannerOpen(false);
              onJoinRoom(code);
              return;
            }
          }
        } catch {
          // Continue scanning
        }
        if (streamRef.current) {
          requestAnimationFrame(scanTick);
        }
      };
      requestAnimationFrame(scanTick);
    } catch {
      setScannerError('Izin kamera ditolak. Silakan masukkan kode ruangan 6 huruf secara manual.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/65 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#faf5ea] pixel-panel rounded-xl p-6 space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-stone-300 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1e3a2f] text-amber-200 flex items-center justify-center border-2 border-[#1c120d]">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1c1917]">
                Main Berdua · Undangan Barcode
              </h2>
              <p className="text-xs text-stone-600">
                Scan QR Barcode dari perangkat kedua atau bagikan tautan ruangan untuk bekerja sama.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Lobi Co-op"
            className="p-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs when not yet in a room */}
        {!lobby && (
          <div className="inline-flex p-1 bg-stone-200 rounded-lg border border-stone-300">
            <button
              type="button"
              onClick={() => setTab('host')}
              className={`px-4 py-2 text-sm font-bold rounded-md cursor-pointer ${
                tab === 'host' ? 'bg-white text-[#1e3a2f] shadow-sm' : 'text-stone-600'
              }`}
            >
              Buat Undangan Barcode
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`px-4 py-2 text-sm font-bold rounded-md cursor-pointer ${
                tab === 'join' ? 'bg-white text-[#1e3a2f] shadow-sm' : 'text-stone-600'
              }`}
            >
              Gabung / Scan Barcode
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 text-sm font-medium">
            {errorMsg}
          </div>
        )}

        {/* Create Room Prompt */}
        {!lobby && tab === 'host' && (
          <div className="bg-white border-2 border-stone-300 rounded-xl p-6 text-center space-y-4">
            <div className="flex justify-center items-center gap-4">
              <CharacterPreview characterId={preferredCharacter} animate size={64} />
              <div className="text-left">
                <div className="text-xs font-semibold text-stone-500">Host Ruangan (P1)</div>
                <div className="font-display text-xl font-bold text-stone-900">
                  {CHARACTER_PROFILES[preferredCharacter].displayName}
                </div>
                <div className="text-xs text-stone-600">
                  {ROOM_PROFILES[preferredRoom].roomNumber}: {ROOM_PROFILES[preferredRoom].name} ·{' '}
                  {preferredRoom === 'long_road'
                    ? LONG_ROAD_VEHICLES[preferredVehicle].name
                    : DIFFICULTY_CONFIG[preferredDifficulty].label}
                </div>
              </div>
            </div>
            <p className="text-sm text-stone-600 max-w-md mx-auto">
              Buat ruangan untuk mendapatkan QR Barcode dan kode ruangan yang dapat dipindai
              temanmu.
            </p>
            <button
              type="button"
              disabled={creating}
              onClick={handleCreateClick}
              className="px-6 py-3 rounded-lg bg-[#1e3a2f] disabled:bg-stone-500 text-white text-sm font-bold pixel-btn cursor-pointer"
            >
              {creating ? 'Membuat Barcode...' : 'Buat Barcode Undangan Sekarang'}
            </button>
          </div>
        )}

        {/* Join / Scan Tab */}
        {!lobby && tab === 'join' && (
          <div className="bg-white border-2 border-stone-300 rounded-xl p-5 space-y-4">
            {joiningRoomCode && !errorMsg && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm font-semibold flex items-center justify-between gap-3">
                <span>Menghubungkan ke ruangan {joiningRoomCode} lintas perangkat...</span>
                <span className="inline-block w-4 h-4 rounded-full border-2 border-emerald-700 border-t-transparent animate-spin shrink-0" />
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="room-code-input" className="block text-xs font-bold text-stone-700">
                Masukkan Kode Undangan (6 Karakter)
              </label>
              <div className="flex gap-2">
                <input
                  id="room-code-input"
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: RB482K"
                  className="flex-1 px-3.5 py-2.5 rounded-lg border-2 border-stone-300 font-mono text-base font-bold tracking-widest uppercase focus:outline-none focus:border-[#1e3a2f]"
                />
                <button
                  type="button"
                  onClick={() => joinCode.trim() && onJoinRoom(joinCode)}
                  disabled={!joinCode.trim() || Boolean(joiningRoomCode)}
                  className="px-5 py-2.5 rounded-lg bg-[#1e3a2f] disabled:bg-stone-400 text-white text-sm font-bold pixel-btn cursor-pointer whitespace-nowrap"
                >
                  {joiningRoomCode ? 'Menghubungkan...' : 'Gabung'}
                </button>
              </div>
            </div>

            <div className="border-t border-stone-200 pt-4 space-y-3">
              <button
                type="button"
                onClick={scannerOpen ? () => setScannerOpen(false) : handleStartCameraScan}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-100 hover:bg-amber-200 border-2 border-amber-400 text-amber-950 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{scannerOpen ? 'Tutup Kamera Scan' : 'Scan Barcode Pakai Kamera'}</span>
              </button>

              {scannerOpen && (
                <div className="rounded-lg overflow-hidden border-2 border-stone-800 bg-black">
                  <video ref={videoRef} className="w-full max-h-56 object-cover" playsInline muted />
                </div>
              )}

              {scannerError && (
                <p className="text-xs text-stone-600 bg-stone-100 p-2.5 rounded-md border border-stone-300">
                  {scannerError}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Active Room Lobby with Scannable QR Barcode & Live Players */}
        {lobby && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left: Scannable Barcode Invite Card */}
            <div className="md:col-span-5 bg-white border-2 border-[#2e1c14] rounded-xl p-4 flex flex-col items-center gap-3 text-center">
              <div className="text-xs font-bold text-[#1e3a2f]">Scan QR Barcode Undangan</div>

              <SyncQrSvg value={inviteUrl} />

              <VisualLinearBarcode code={lobby.roomCode} />

              <div className="flex items-center gap-2 w-full pt-1">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="flex-1 py-2 px-2.5 rounded-md bg-stone-100 hover:bg-stone-200 border border-stone-300 text-xs font-bold text-stone-800 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBarcode}
                  className="py-2 px-2.5 rounded-md bg-stone-100 hover:bg-stone-200 border border-stone-300 text-xs font-bold text-stone-800 flex items-center justify-center gap-1 cursor-pointer"
                  title="Simpan Gambar Barcode"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
              </div>
            </div>

            {/* Right: Live Player Slots & Controls */}
            <div className="md:col-span-7 space-y-4">
              <div className="bg-white border-2 border-stone-300 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-stone-600">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#1e3a2f]" />
                    Pemain di Ruangan
                  </span>
                  <span
                    className={
                      (transportMode === 'websocket' || transportMode === 'webrtc') && wsConnected
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }
                  >
                    {transportMode === 'websocket' && wsConnected
                      ? 'WebSocket Aktif'
                      : transportMode === 'webrtc' && wsConnected
                        ? 'P2P Lintas Perangkat Aktif'
                        : 'Mode Tab Browser Lokal'}
                  </span>
                </div>

                {transportMode === 'webrtc' && (
                  <p className="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-md px-2.5 py-1.5">
                    Ruangan siap dipindai dari HP atau perangkat lain melalui koneksi P2P langsung.
                  </p>
                )}

                {transportMode === 'broadcast' && (
                  <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-2.5 py-1.5">
                    Jaringan P2P/WebSocket tidak terjangkau saat ini. Undangan aktif untuk tab
                    berbeda di browser yang sama.
                  </p>
                )}

                {/* P1 Slot */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#f4efe6] border border-stone-300">
                  <div className="flex items-center gap-3">
                    <CharacterPreview
                      characterId={lobby.p1Character}
                      animate={lobby.p1Connected}
                      size={46}
                    />
                    <div>
                      <div className="text-xs font-bold text-stone-500">
                        P1 (Host) {playerSlot === 'p1' ? '· Kamu' : ''}
                      </div>
                      <div className="font-display text-base font-bold text-stone-900">
                        {CHARACTER_PROFILES[lobby.p1Character].displayName}
                      </div>
                    </div>
                  </div>
                  {playerSlot === 'p1' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLobbyConfig({
                          characterId: lobby.p1Character === 'rama' ? 'nona' : 'rama',
                        })
                      }
                      className="px-2.5 py-1 rounded bg-white border border-stone-300 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                    >
                      Ganti
                    </button>
                  )}
                </div>

                {/* P2 Slot */}
                <div
                  className={`flex items-center justify-between p-2.5 rounded-lg border ${
                    lobby.p2Connected
                      ? 'bg-emerald-50 border-emerald-400'
                      : 'bg-stone-50 border-dashed border-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CharacterPreview
                      characterId={lobby.p2Character}
                      animate={lobby.p2Connected}
                      size={46}
                    />
                    <div>
                      <div className="text-xs font-bold text-stone-500">
                        P2 (Rekan) {playerSlot === 'p2' ? '· Kamu' : ''}
                      </div>
                      <div className="font-display text-base font-bold text-stone-900">
                        {lobby.p2Connected
                          ? CHARACTER_PROFILES[lobby.p2Character].displayName
                          : 'Menunggu scan barcode...'}
                      </div>
                    </div>
                  </div>
                  {playerSlot === 'p2' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLobbyConfig({
                          characterId: lobby.p2Character === 'rama' ? 'nona' : 'rama',
                        })
                      }
                      className="px-2.5 py-1 rounded bg-white border border-stone-300 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                    >
                      Ganti
                    </button>
                  )}
                </div>

                {/* Room Selector (Host) - Symbol & Name Only */}
                <div className="pt-1 space-y-1.5">
                  <div className="text-xs font-bold text-stone-600">Ruangan Mini Game</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(['rumah_buku', 'rumah_masak', 'outdoor', 'long_road'] as GameRoomId[]).map(
                      (rid) => {
                        const active = lobby.gameRoom === rid;
                        const prof = ROOM_PROFILES[rid];
                        const Icon =
                          rid === 'rumah_masak'
                            ? UtensilsCrossed
                            : rid === 'outdoor'
                              ? Trees
                              : rid === 'long_road'
                                ? Gauge
                                : BookOpen;
                        return (
                          <button
                            key={rid}
                            type="button"
                            disabled={playerSlot !== 'p1'}
                            onClick={() => onUpdateLobbyConfig({gameRoom: rid})}
                            className={`py-1.5 px-2 rounded text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-default ${
                              active
                                ? 'bg-[#1e3a2f] text-white border-[#1e3a2f]'
                                : 'bg-white text-stone-700 border-stone-300'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{prof.name}</span>
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>

                {lobby.gameRoom === 'long_road' && (
                  <div className="pt-1 space-y-1.5">
                    <div className="text-xs font-bold text-stone-600">Kendaraan Long Road</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['mobil', 'motor', 'truck'] as LongRoadVehicleKind[]).map((vk) => {
                        const active = (lobby.longRoadVehicle ?? 'mobil') === vk;
                        const VIcon = vk === 'motor' ? Bike : vk === 'truck' ? Truck : Car;
                        return (
                          <button
                            key={vk}
                            type="button"
                            disabled={playerSlot !== 'p1'}
                            onClick={() => onUpdateLobbyConfig({longRoadVehicle: vk})}
                            className={`py-1.5 px-2 rounded text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer disabled:cursor-default ${
                              active
                                ? 'bg-[#1c1917] text-amber-300 border-[#1c1917]'
                                : 'bg-white text-stone-700 border-stone-300'
                            }`}
                          >
                            <VIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{LONG_ROAD_VEHICLES[vk].name.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Difficulty Selector (Host) */}
                <div className="pt-1 space-y-1.5">
                  <div className="text-xs font-bold text-stone-600">Tempo Shift</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['santai', 'normal', 'sibuk'] as Difficulty[]).map((d) => {
                      const active = lobby.difficulty === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={playerSlot !== 'p1'}
                          onClick={() => onUpdateLobbyConfig({difficulty: d})}
                          className={`py-1.5 px-2 rounded text-xs font-bold border cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-[#1e3a2f] text-white border-[#1e3a2f]'
                              : 'bg-white text-stone-700 border-stone-300'
                          }`}
                        >
                          {DIFFICULTY_CONFIG[d].label.replace('Shift ', '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartCoop}
                className="w-full py-3 px-5 rounded-lg bg-[#1e3a2f] hover:bg-[#162c24] text-white text-base font-bold pixel-btn cursor-pointer"
              >
                {lobby.p2Connected
                  ? 'Mulai Shift Berdua Sekarang'
                  : 'Mulai Sekarang (Rekan Bisa Menyusul)'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
