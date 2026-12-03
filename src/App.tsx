import {useCallback, useEffect, useRef, useState} from 'react';
import {CoopBarcodeModal} from './components/CoopBarcodeModal';
import {GameHudBottom, GameHudTop} from './components/GameHud';
import {GameModals} from './components/GameModals';
import {LibraryCanvas} from './components/LibraryCanvas';
import {LiveChatPanel} from './components/LiveChatPanel';
import {SettingsModal} from './components/SettingsModal';
import {TitleScreen} from './components/TitleScreen';
import {CHARACTER_PROFILES} from './game/constants';
import {LibraryGameEngine} from './game/engine';
import {MultiplayerClient, type ServerMessage, type TransportMode} from './game/multiplayerClient';
import {soundFX} from './game/sound';
import type {
  CharacterId,
  ChatMessage,
  Difficulty,
  GameRoomId,
  GameSettings,
  GameSnapshot,
  GenreId,
  PlayerSlotId,
  RoomLobbyState,
} from './game/types';

export default function App() {
  const localEngineRef = useRef<LibraryGameEngine | null>(null);
  if (!localEngineRef.current) {
    localEngineRef.current = new LibraryGameEngine();
  }

  const snapshotRef = useRef<GameSnapshot>(localEngineRef.current.getSnapshot());
  const [hudSnapshot, setHudSnapshot] = useState<GameSnapshot>(() => snapshotRef.current);

  const [settings, setSettings] = useState<GameSettings>({
    sfxEnabled: true,
    musicEnabled: false,
    highEffects: true,
    preferredCharacter: 'rama',
    joystickMode: 'auto',
    autoLandscapeMobile: true,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Mobile viewport & touch detection for auto-horizontal + joystick
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
    isTouch:
      typeof window !== 'undefined'
        ? window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
        : false,
  }));

  useEffect(() => {
    const update = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        isTouch:
          window.matchMedia('(pointer: coarse)').matches ||
          'ontouchstart' in window ||
          window.innerWidth <= 920,
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const isMobileDevice = viewport.isTouch || Math.min(viewport.w, viewport.h) <= 768;
  const isRotatedPortrait =
    hudSnapshot.phase !== 'TITLE_MENU' &&
    settings.autoLandscapeMobile &&
    isMobileDevice &&
    viewport.h > viewport.w;
  const showJoystick =
    settings.joystickMode === 'always' || (settings.joystickMode === 'auto' && isMobileDevice);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement?.requestFullscreen);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!canFullscreen) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, [canFullscreen]);

  const tryLockLandscape = useCallback(() => {
    if (!isMobileDevice) return;
    try {
      if (canFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
      if (settings.autoLandscapeMobile) {
        const orientation = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        orientation?.lock?.('landscape')?.catch(() => {});
      }
    } catch {
      // Orientation lock / Fullscreen unsupported on this browser; CSS fallback handles layout
    }
  }, [isMobileDevice, canFullscreen, settings.autoLandscapeMobile]);

  // Multiplayer Room & Barcode Invite state
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [lobby, setLobby] = useState<RoomLobbyState | null>(null);
  const [mySlot, setMySlot] = useState<PlayerSlotId>('p1');
  const [wsConnected, setWsConnected] = useState(false);
  const [transportMode, setTransportMode] = useState<TransportMode>('websocket');
  const [joiningRoomCode, setJoiningRoomCode] = useState<string | null>(null);
  const [coopError, setCoopError] = useState<string | null>(null);

  // Live Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  const mpRef = useRef<MultiplayerClient | null>(null);
  const lastPhaseRef = useRef(snapshotRef.current.phase);
  const lastAnalogEmitRef = useRef(0);

  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev.slice(-59), msg];
    });
    if (!chatOpenRef.current) {
      setUnreadChatCount((c) => c + 1);
    }
  }, []);

  const commitSnapshot = useCallback((next: GameSnapshot) => {
    const prevPhase = lastPhaseRef.current;
    snapshotRef.current = next;
    lastPhaseRef.current = next.phase;

    if (prevPhase !== 'SHIFT_SUMMARY' && next.phase === 'SHIFT_SUMMARY') {
      soundFX.playShiftComplete();
    }
    setHudSnapshot(next);
  }, []);

  // Initialize MultiplayerClient & auto-join if URL contains ?room=CODE (from Barcode scan)
  useEffect(() => {
    const handleServerMsg = (msg: ServerMessage) => {
      if (msg.type === 'room:joined') {
        setCoopError(null);
        setJoiningRoomCode(null);
        setLobby(msg.lobby);
        setMySlot(msg.playerId);
        setTransportMode(msg.transport);
        if (msg.chatHistory) {
          setChatMessages(msg.chatHistory);
          setUnreadChatCount(0);
        }
        commitSnapshot(msg.snapshot);
        if (msg.lobby.started) {
          setCoopModalOpen(false);
        } else {
          setCoopModalOpen(true);
        }
      } else if (msg.type === 'lobby:update') {
        setLobby(msg.lobby);
        if (msg.lobby.started) {
          setCoopModalOpen(false);
        }
      } else if (msg.type === 'state:sync') {
        const prevPhase = lastPhaseRef.current;
        snapshotRef.current = msg.snapshot;
        lastPhaseRef.current = msg.snapshot.phase;
        if (prevPhase !== 'SHIFT_SUMMARY' && msg.snapshot.phase === 'SHIFT_SUMMARY') {
          soundFX.playShiftComplete();
        }
        if (prevPhase !== msg.snapshot.phase) {
          setHudSnapshot(msg.snapshot);
        }
      } else if (msg.type === 'chat:message') {
        appendChatMessage(msg.message);
      } else if (msg.type === 'room:error') {
        setJoiningRoomCode(null);
        setCoopError(msg.message);
      }
    };

    const client = new MultiplayerClient(handleServerMsg, (connected, mode) => {
      setWsConnected(connected);
      setTransportMode(mode);
    });
    mpRef.current = client;

    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('room');
    if (roomFromUrl && roomFromUrl.trim().length >= 4) {
      const clean = roomFromUrl.trim().toUpperCase();
      setCoopModalOpen(true);
      setJoiningRoomCode(clean);
      client.joinRoom(clean, 'nona');
      window.history.replaceState({}, '', window.location.pathname);
    }

    return () => {
      client.disconnect();
    };
  }, [appendChatMessage, commitSnapshot]);

  // Local 60fps simulation tick + throttled 8Hz HUD state sync
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const snap = snapshotRef.current;
      if (snap.mode !== 'online_coop') {
        const engine = localEngineRef.current;
        if (engine && engine.getSnapshot().phase === 'PLAYING') {
          engine.tick(dt);
          const next = engine.getSnapshot();
          const prevPhase = lastPhaseRef.current;
          snapshotRef.current = next;
          lastPhaseRef.current = next.phase;

          if (prevPhase !== 'SHIFT_SUMMARY' && next.phase === 'SHIFT_SUMMARY') {
            soundFX.playShiftComplete();
          }

          if (prevPhase !== next.phase || now - lastHudSync >= 120) {
            lastHudSync = now;
            setHudSnapshot(next);
          }
        }
      } else if (snap.phase === 'PLAYING' && now - lastHudSync >= 120) {
        lastHudSync = now;
        setHudSnapshot(snapshotRef.current);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const isTypingInInput = () => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput()) return;
      const snap = snapshotRef.current;
      if (snap.phase !== 'PLAYING' && snap.phase !== 'PAUSED') return;

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (snap.mode === 'online_coop') {
          mpRef.current?.togglePause();
        } else {
          localEngineRef.current?.togglePause();
          commitSnapshot(localEngineRef.current!.getSnapshot());
        }
        return;
      }

      if (snap.phase !== 'PLAYING') return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (snap.mode === 'online_coop') {
        if (e.repeat) return;
        if (e.key === ' ' || e.key.toLowerCase() === 'e') {
          mpRef.current?.sendInput({kind: 'interactNearest'});
        } else {
          mpRef.current?.sendInput({kind: 'keyState', key: e.key, isDown: true});
        }
        return;
      }

      const engine = localEngineRef.current;
      if (!engine) return;

      if (snap.mode === 'local_coop') {
        const lower = e.key.toLowerCase();
        if (['w', 'a', 's', 'd'].includes(lower)) {
          engine.setKeyState('p1', lower, true);
        } else if (lower === ' ' || lower === 'e') {
          if (!e.repeat) engine.triggerNearestInteraction('p1');
        } else if (e.key.startsWith('Arrow')) {
          engine.setKeyState('p2', e.key, true);
        } else if (e.key === 'Enter') {
          if (!e.repeat) engine.triggerNearestInteraction('p2');
        }
      } else {
        if (e.key === ' ' || e.key.toLowerCase() === 'e') {
          if (!e.repeat) engine.triggerNearestInteraction('p1');
        } else {
          engine.setKeyState('p1', e.key, true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingInInput()) return;
      const snap = snapshotRef.current;
      if (snap.mode === 'online_coop') {
        mpRef.current?.sendInput({kind: 'keyState', key: e.key, isDown: false});
        return;
      }
      const engine = localEngineRef.current;
      if (!engine) return;
      if (snap.mode === 'local_coop') {
        engine.setKeyState('p1', e.key, false);
        engine.setKeyState('p2', e.key, false);
      } else {
        engine.setKeyState('p1', e.key, false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [commitSnapshot]);

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = {...prev, ...patch};
      if (patch.sfxEnabled !== undefined) soundFX.setSfxEnabled(patch.sfxEnabled);
      if (patch.musicEnabled !== undefined) soundFX.setMusicEnabled(patch.musicEnabled);
      return next;
    });
  };

  const handleSelectRoom = (r: GameRoomId) => {
    localEngineRef.current?.setGameRoom(r);
    commitSnapshot(localEngineRef.current!.getSnapshot());
  };

  const handleSelectDifficulty = (d: Difficulty) => {
    localEngineRef.current?.setDifficulty(d);
    commitSnapshot(localEngineRef.current!.getSnapshot());
  };

  const handleSelectCharacter = (c: CharacterId) => {
    handleUpdateSettings({preferredCharacter: c});
  };

  const handleStartSolo = () => {
    tryLockLandscape();
    mpRef.current?.disconnect();
    setLobby(null);
    setMySlot('p1');
    const selectedRoom = hudSnapshot.gameRoom;
    setChatMessages([
      {
        id: `sys_${Date.now()}`,
        senderSlot: 'system',
        senderName: 'Sistem',
        text:
          selectedRoom === 'outdoor'
            ? 'Liburan Outdoor dimulai! Memancing, berburu, memasak, dan bushcrafting bebas bersama.'
            : selectedRoom === 'rumah_masak'
              ? 'Shift Rumah Masak dimulai! Cek antrean Kasir & Drive-Thru.'
              : 'Shift Rumah Buku dimulai! Gunakan Live Chat untuk catatan cepat.',
        createdAt: Date.now(),
      },
    ]);
    setUnreadChatCount(0);
    setChatOpen(false);
    localEngineRef.current?.startNewGame({
      gameRoom: selectedRoom,
      difficulty: hudSnapshot.difficulty,
      mode: 'solo',
      p1Character: settings.preferredCharacter,
    });
    commitSnapshot(localEngineRef.current!.getSnapshot());
  };

  const handleStartLocalCoop = () => {
    tryLockLandscape();
    mpRef.current?.disconnect();
    setLobby(null);
    setMySlot('p1');
    const selectedRoom = hudSnapshot.gameRoom;
    setChatMessages([
      {
        id: `sys_${Date.now()}`,
        senderSlot: 'system',
        senderName: 'Sistem',
        text: 'Mode Co-op Lokal aktif! P1 & P2 bisa berkomunikasi lewat Live Chat.',
        createdAt: Date.now(),
      },
    ]);
    setUnreadChatCount(0);
    setChatOpen(false);
    const p1Char = settings.preferredCharacter;
    const p2Char: CharacterId = p1Char === 'rama' ? 'nona' : 'rama';
    localEngineRef.current?.startNewGame({
      gameRoom: selectedRoom,
      difficulty: hudSnapshot.difficulty,
      mode: 'local_coop',
      p1Character: p1Char,
      p2Character: p2Char,
    });
    commitSnapshot(localEngineRef.current!.getSnapshot());
  };

  const handleTogglePause = () => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.togglePause();
    } else {
      localEngineRef.current?.togglePause();
      commitSnapshot(localEngineRef.current!.getSnapshot());
    }
  };

  const handleRestart = () => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.restartGame();
    } else if (snapshotRef.current.mode === 'local_coop') {
      handleStartLocalCoop();
    } else {
      handleStartSolo();
    }
  };

  const handleNextShift = () => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.nextShift();
    } else {
      localEngineRef.current?.startNextShift();
      commitSnapshot(localEngineRef.current!.getSnapshot());
    }
  };

  const handleReturnMenu = () => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.disconnect();
      setLobby(null);
    }
    setMySlot('p1');
    setChatMessages([]);
    setUnreadChatCount(0);
    setChatOpen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    localEngineRef.current?.returnToMenu();
    commitSnapshot(localEngineRef.current!.getSnapshot());
  };

  const handleToggleChat = () => {
    setChatOpen((prev) => {
      const next = !prev;
      if (next) setUnreadChatCount(0);
      return next;
    });
  };

  const handleSendChat = (text: string, asSlot?: PlayerSlotId) => {
    const clean = text.trim().slice(0, 140);
    if (!clean) return;
    const msgId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.sendChat(clean, msgId);
      return;
    }

    const slot = asSlot ?? 'p1';
    const player =
      snapshotRef.current.players.find((p) => p.id === slot) ?? snapshotRef.current.players[0];
    const senderName =
      player?.name ?? CHARACTER_PROFILES[settings.preferredCharacter].displayName;
    localEngineRef.current?.showChatBubble(slot, clean);
    if (localEngineRef.current) {
      const next = localEngineRef.current.getSnapshot();
      snapshotRef.current = next;
      setHudSnapshot(next);
    }
    appendChatMessage({
      id: msgId,
      senderSlot: slot,
      senderName,
      characterId: player?.characterId ?? settings.preferredCharacter,
      text: clean,
      createdAt: Date.now(),
    });
  };

  const dispatchBoardAction = (
    localFn: () => void,
    mpAction: Parameters<MultiplayerClient['sendInput']>[0],
  ) => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.sendInput(mpAction);
    } else {
      localFn();
      const next = localEngineRef.current!.getSnapshot();
      snapshotRef.current = next;
      setHudSnapshot(next);
    }
  };

  const handleFloorClick = (x: number, y: number) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleFloorClick('p1', x, y),
      {kind: 'floorClick', x, y},
    );

  const handleShelfClick = (shelfId: GenreId) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleShelfClick('p1', shelfId),
      {kind: 'shelfClick', shelfId},
    );

  const handleCustomerClick = (customerId?: string) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleCounterOrCustomerClick('p1', customerId),
      {kind: 'customerClick', customerId},
    );

  const handleMessClick = (messId: string) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleMessClick('p1', messId),
      {kind: 'messClick', messId},
    );

  const handleVisitorClick = (visitorId: string) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleVisitorClick('p1', visitorId),
      {kind: 'visitorClick', visitorId},
    );

  const handleOutdoorNodeClick = (nodeId: string) =>
    dispatchBoardAction(
      () => localEngineRef.current?.handleOutdoorNodeClick('p1', nodeId),
      {kind: 'outdoorNodeClick', nodeId},
    );

  const handleDropBook = (playerId: PlayerSlotId, bookId: string) =>
    dispatchBoardAction(
      () => localEngineRef.current?.dropCarriedBook(playerId, bookId),
      {kind: 'dropBook', bookId},
    );

  const handleHighlightCustomerShelf = (shelfId: GenreId, customerId: string) => {
    if (showJoystick) return;
    if (snapshotRef.current.mode === 'online_coop') {
      handleCustomerClick(customerId);
    } else {
      localEngineRef.current?.highlightStation(shelfId);
      handleCustomerClick(customerId);
    }
  };

  const handleAnalogMove = (vx: number, vy: number) => {
    if (snapshotRef.current.mode === 'online_coop') {
      const now = performance.now();
      if ((vx === 0 && vy === 0) || now - lastAnalogEmitRef.current > 45) {
        lastAnalogEmitRef.current = now;
        mpRef.current?.sendInput({kind: 'analogMove', vx, vy});
      }
    } else {
      localEngineRef.current?.setAnalogMove('p1', vx, vy);
    }
  };

  const handleInteractNearest = () => {
    if (snapshotRef.current.mode === 'online_coop') {
      mpRef.current?.sendInput({kind: 'interactNearest'});
    } else {
      localEngineRef.current?.triggerNearestInteraction('p1');
      const next = localEngineRef.current!.getSnapshot();
      snapshotRef.current = next;
      setHudSnapshot(next);
    }
  };

  return (
    <>
      {hudSnapshot.phase === 'TITLE_MENU' ? (
        <TitleScreen
          selectedRoom={hudSnapshot.gameRoom}
          difficulty={hudSnapshot.difficulty}
          highScore={hudSnapshot.highScore}
          preferredCharacter={settings.preferredCharacter}
          onSelectRoom={handleSelectRoom}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectCharacter={handleSelectCharacter}
          onStartSolo={handleStartSolo}
          onStartLocalCoop={handleStartLocalCoop}
          onOpenCoopBarcode={() => {
            setCoopError(null);
            setCoopModalOpen(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <div
          style={
            isRotatedPortrait
              ? {
                  position: 'fixed',
                  top: '50%',
                  left: '50%',
                  width: '100dvh',
                  height: '100dvw',
                  transform: 'translate(-50%, -50%) rotate(90deg)',
                }
              : undefined
          }
          className={`${
            isRotatedPortrait ? '' : 'w-full h-[100dvh] min-h-[100dvh]'
          } relative flex flex-col bg-[#ece2cf] text-[#1c1917] overflow-hidden select-none`}
        >
          <GameHudTop
            snapshot={hudSnapshot}
            mySlot={mySlot}
            roomCode={hudSnapshot.mode === 'online_coop' ? (lobby?.roomCode ?? null) : null}
            chatOpen={chatOpen}
            unreadChatCount={unreadChatCount}
            isFullscreen={isFullscreen}
            canFullscreen={canFullscreen}
            onToggleChat={handleToggleChat}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
            onTogglePause={handleTogglePause}
          />

          <div className="relative flex-1 flex flex-col min-h-0">
            <LibraryCanvas
              snapshotRef={snapshotRef}
              mySlot={mySlot}
              highEffects={settings.highEffects}
              showJoystick={showJoystick}
              isMobileDevice={isMobileDevice}
              isRotatedPortrait={isRotatedPortrait}
              onFloorClick={handleFloorClick}
              onShelfClick={handleShelfClick}
              onCustomerClick={handleCustomerClick}
              onMessClick={handleMessClick}
              onVisitorClick={handleVisitorClick}
              onOutdoorNodeClick={handleOutdoorNodeClick}
              onAnalogMove={handleAnalogMove}
              onInteractNearest={handleInteractNearest}
            />

            <LiveChatPanel
              open={chatOpen}
              gameRoom={hudSnapshot.gameRoom}
              messages={chatMessages}
              mode={hudSnapshot.mode}
              mySlot={mySlot}
              p1Label={hudSnapshot.players[0]?.name.split(' ')[0] ?? 'Rama'}
              p2Label={hudSnapshot.players[1]?.name.split(' ')[0]}
              onToggleOpen={handleToggleChat}
              onSend={handleSendChat}
            />
          </div>

          <GameHudBottom
            snapshot={hudSnapshot}
            mySlot={mySlot}
            joystickOnly={showJoystick}
            onDropBook={handleDropBook}
            onHighlightCustomerShelf={handleHighlightCustomerShelf}
          />

          <GameModals
            snapshot={hudSnapshot}
            onResume={handleTogglePause}
            onRestart={handleRestart}
            onNextShift={handleNextShift}
            onReturnMenu={handleReturnMenu}
          />

          <SettingsModal
            open={settingsOpen}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setSettingsOpen(false)}
          />
        </div>
      )}

      {hudSnapshot.phase === 'TITLE_MENU' && (
        <SettingsModal
          open={settingsOpen}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <CoopBarcodeModal
        open={coopModalOpen}
        lobby={lobby}
        playerSlot={mySlot}
        wsConnected={wsConnected}
        transportMode={transportMode}
        joiningRoomCode={joiningRoomCode}
        errorMsg={coopError}
        preferredRoom={hudSnapshot.gameRoom}
        preferredCharacter={settings.preferredCharacter}
        preferredDifficulty={hudSnapshot.difficulty}
        onCreateRoom={() => {
          setCoopError(null);
          setJoiningRoomCode(null);
          return mpRef.current?.createRoom(
            hudSnapshot.difficulty,
            settings.preferredCharacter,
            hudSnapshot.gameRoom,
          );
        }}
        onJoinRoom={(code) => {
          setCoopError(null);
          setJoiningRoomCode(code.trim().toUpperCase());
          return mpRef.current?.joinRoom(code, settings.preferredCharacter);
        }}
        onUpdateLobbyConfig={(cfg) => mpRef.current?.updateLobbyConfig(cfg)}
        onStartCoop={() => {
          tryLockLandscape();
          mpRef.current?.startGame();
        }}
        onClose={() => {
          setCoopModalOpen(false);
          if ((lobby && !lobby.started) || joiningRoomCode) {
            mpRef.current?.disconnect();
            setLobby(null);
          }
          setJoiningRoomCode(null);
        }}
      />
    </>
  );
}
