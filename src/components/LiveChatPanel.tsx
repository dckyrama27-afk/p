import React, {useEffect, useRef, useState} from 'react';
import {MessageSquare, Send, X} from 'lucide-react';
import type {ChatMessage, GameMode, GameRoomId, PlayerSlotId} from '../game/types';

interface LiveChatPanelProps {
  open: boolean;
  gameRoom: GameRoomId;
  messages: ChatMessage[];
  mode: GameMode;
  mySlot: PlayerSlotId;
  p1Label: string;
  p2Label?: string;
  onToggleOpen: () => void;
  onSend: (text: string, asSlot?: PlayerSlotId) => void;
}

const BUKU_PHRASES = [
  'Tolong kasir!',
  'Ada pencuri!',
  'Meja berisik!',
  'Aku ambil buku',
  'Mantap!',
];

const MASAK_PHRASES = [
  'Tolong kasir!',
  'Cek Drive-Thru!',
  'Meja kotor!',
  'Aku masak dulu',
  'Mantap!',
];

const OUTDOOR_PHRASES = [
  'Waspada Zombie!',
  'Aku craft senjata dulu',
  'Masuk Base Tenda!',
  'Ayo naik mobil!',
  'Masak di api unggun',
];

const LONG_ROAD_PHRASES = [
  'Gas pol!',
  'Awas mobil depan!',
  'Pakai Nitro!',
  'Nyaris kena!',
  'Jalanan keren!',
];

function formatChatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function LiveChatPanel({
  open,
  gameRoom,
  messages,
  mode,
  mySlot,
  p1Label,
  p2Label,
  onToggleOpen,
  onSend,
}: LiveChatPanelProps) {
  const quickPhrases =
    gameRoom === 'long_road'
      ? LONG_ROAD_PHRASES
      : gameRoom === 'outdoor'
        ? OUTDOOR_PHRASES
        : gameRoom === 'rumah_masak'
          ? MASAK_PHRASES
          : BUKU_PHRASES;
  const [draft, setDraft] = useState('');
  const [localSender, setLocalSender] = useState<PlayerSlotId>(mySlot);
  const [recentBannerMsg, setRecentBannerMsg] = useState<ChatMessage | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);

  useEffect(() => {
    setLocalSender(mySlot);
  }, [mySlot]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.id !== lastSeenIdRef.current) {
      lastSeenIdRef.current = latest.id;
      if (!open) {
        setRecentBannerMsg(latest);
        const timer = window.setTimeout(() => {
          setRecentBannerMsg((cur) => (cur?.id === latest.id ? null : cur));
        }, 4200);
        return () => window.clearTimeout(timer);
      }
    }
  }, [messages, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSend(clean, mode === 'local_coop' ? localSender : mySlot);
    setDraft('');
  };

  if (!open) {
    if (!recentBannerMsg) return null;
    const isP2 = recentBannerMsg.senderSlot === 'p2';
    return (
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onToggleOpen}
        className="absolute top-2 left-2 z-30 max-w-[260px] sm:max-w-xs px-2.5 py-1.5 rounded-lg bg-[#faf5ea]/92 hover:bg-[#faf5ea] border-2 border-[#2e1c14] shadow-md text-left flex items-center gap-2 cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 text-[#1e3a2f] shrink-0" />
        <div className="min-w-0 text-[11px] leading-tight truncate">
          <span className={`font-bold ${isP2 ? 'text-sky-900' : 'text-[#1e3a2f]'}`}>
            {recentBannerMsg.senderName}:{' '}
          </span>
          <span className="text-stone-800">{recentBannerMsg.text}</span>
        </div>
      </button>
    );
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      className="absolute top-1.5 right-1.5 bottom-1.5 sm:top-2.5 sm:right-2.5 sm:bottom-2.5 z-[55] w-[min(92vw,310px)] sm:w-80 bg-[#faf5ea]/96 backdrop-blur-xs pixel-panel rounded-xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3 py-2 bg-[#1e3a2f] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="font-display text-sm font-bold truncate">Live Chat Shift</span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/60 text-amber-200 shrink-0">
            {mode === 'online_coop' ? 'Co-op Live' : mode === 'local_coop' ? 'Lokal' : 'Solo'}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Tutup Live Chat"
          className="p-1 rounded hover:bg-white/15 text-stone-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Feed */}
      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2 space-y-1.5 bg-[#f4ede0]/70"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-4 text-xs text-stone-500 gap-1">
            <MessageSquare className="w-5 h-5 text-stone-400" />
            <span>Belum ada pesan. Kirim pesan cepat atau ketik di bawah!</span>
          </div>
        ) : (
          messages.map((m) => {
            const isSystem = m.senderSlot === 'system';
            const isMine =
              mode === 'online_coop'
                ? m.senderSlot === mySlot
                : m.senderSlot === 'p1';
            const isP2 = m.senderSlot === 'p2';

            if (isSystem) {
              return (
                <div
                  key={m.id}
                  className="text-[11px] text-center text-stone-600 bg-stone-200/70 rounded px-2 py-1"
                >
                  {m.text}
                </div>
              );
            }

            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-2.5 py-1.5 border text-xs shadow-2xs ${
                    isMine
                      ? 'bg-[#e3efe8] border-[#1e3a2f]/40 text-stone-900'
                      : isP2
                        ? 'bg-sky-50 border-sky-300 text-stone-900'
                        : 'bg-white border-stone-300 text-stone-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold mb-0.5">
                    <span className={isP2 ? 'text-sky-900' : 'text-[#1e3a2f]'}>
                      {m.senderName}
                    </span>
                    <span className="font-mono text-stone-400 font-normal">
                      {formatChatTime(m.createdAt)}
                    </span>
                  </div>
                  <p className="leading-snug break-words">{m.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Callout Chips */}
      <div className="px-2 py-1.5 border-t border-stone-300 bg-[#faf5ea] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {quickPhrases.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => onSend(phrase, mode === 'local_coop' ? localSender : mySlot)}
            className="px-2 py-1 rounded-md bg-white hover:bg-amber-50 border border-stone-300 text-[11px] font-semibold text-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Local co-op sender switch */}
      {mode === 'local_coop' && p2Label && (
        <div className="px-2.5 pt-1 flex items-center gap-1.5 text-[11px] bg-[#faf5ea] shrink-0">
          <span className="text-stone-500 font-semibold">Sebagai:</span>
          <button
            type="button"
            onClick={() => setLocalSender('p1')}
            className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
              localSender === 'p1'
                ? 'bg-[#1e3a2f] text-white border-[#1e3a2f]'
                : 'bg-white text-stone-700 border-stone-300'
            }`}
          >
            P1 ({p1Label})
          </button>
          <button
            type="button"
            onClick={() => setLocalSender('p2')}
            className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${
              localSender === 'p2'
                ? 'bg-sky-800 text-white border-sky-800'
                : 'bg-white text-stone-700 border-stone-300'
            }`}
          >
            P2 ({p2Label})
          </button>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-2 border-t border-stone-300 bg-[#faf5ea] flex items-center gap-1.5 shrink-0"
      >
        <input
          type="text"
          value={draft}
          maxLength={140}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ketik pesan..."
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border-2 border-stone-300 bg-white text-xs text-stone-900 focus:outline-none focus:border-[#1e3a2f]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Kirim Pesan"
          className="p-2 rounded-lg bg-[#1e3a2f] disabled:bg-stone-400 text-white pixel-btn cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
