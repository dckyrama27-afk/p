import {Peer, type DataConnection} from 'peerjs';
import {CHARACTER_PROFILES} from './constants';
import {LibraryGameEngine} from './engine';
import type {
  CharacterId,
  ChatMessage,
  Difficulty,
  GameRoomId,
  GameSnapshot,
  GenreId,
  PlayerSlotId,
  RoomLobbyState,
  SportDiscipline,
  SurvivalMealId,
} from './types';

export type TransportMode = 'websocket' | 'webrtc' | 'broadcast';

export type ServerMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      playerId: PlayerSlotId;
      lobby: RoomLobbyState;
      snapshot: GameSnapshot;
      chatHistory?: ChatMessage[];
      transport: TransportMode;
    }
  | {type: 'lobby:update'; lobby: RoomLobbyState}
  | {type: 'state:sync'; snapshot: GameSnapshot}
  | {type: 'chat:message'; message: ChatMessage}
  | {type: 'room:error'; message: string};

export type PlayerActionPayload =
  | {kind: 'floorClick'; x: number; y: number}
  | {kind: 'shelfClick'; shelfId: GenreId}
  | {kind: 'customerClick'; customerId?: string}
  | {kind: 'messClick'; messId: string}
  | {kind: 'visitorClick'; visitorId: string}
  | {kind: 'droppedItemClick'; droppedId: string}
  | {kind: 'survivalNodeClick'; nodeId: string}
  | {kind: 'dropBook'; bookId: string; itemIdx?: number}
  | {kind: 'discardItem'; bookId: string; itemIdx?: number}
  | {kind: 'keyState'; key: string; isDown: boolean}
  | {kind: 'analogMove'; vx: number; vy: number}
  | {kind: 'interactNearest'}
  | {kind: 'cookMeal'; mealId: SurvivalMealId}
  | {kind: 'eatMeal'; target: SurvivalMealId | 'snack'}
  | {kind: 'toggleBase'; enter?: boolean}
  | {kind: 'restBase'}
  | {kind: 'toggleCar'}
  | {kind: 'setSportDiscipline'; discipline: SportDiscipline};

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'rumah-buku-v1-';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {urls: 'stun:stun.l.google.com:19302'},
    {urls: 'stun:stun1.l.google.com:19302'},
    {urls: 'stun:stun2.l.google.com:19302'},
    {urls: 'stun:stun.cloudflare.com:3478'},
  ],
};

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private onMessageCb: (msg: ServerMessage) => void;
  private onStatusCb: (connected: boolean, transport: TransportMode) => void;
  private pendingQueue: unknown[] = [];
  private wsAvailable: boolean | null = null;

  // Client-hosted P2P (WebRTC via PeerJS) + same-browser BroadcastChannel state
  private peer: Peer | null = null;
  private p2pConn: DataConnection | null = null;
  private bc: BroadcastChannel | null = null;
  private hostRole: PlayerSlotId | null = null;
  private hostLobby: RoomLobbyState | null = null;
  private hostEngine: LibraryGameEngine | null = null;
  private hostChatHistory: ChatMessage[] = [];
  private hostTickTimer: number | null = null;
  private hostLastTick = 0;
  private activeTransport: TransportMode = 'websocket';
  private joinAttemptId = 0;

  constructor(
    onMessage: (msg: ServerMessage) => void,
    onStatus: (connected: boolean, transport: TransportMode) => void,
  ) {
    this.onMessageCb = onMessage;
    this.onStatusCb = onStatus;
  }

  private getWsUrl(): string {
    const custom = (import.meta as unknown as {env?: {VITE_WS_URL?: string}}).env?.VITE_WS_URL;
    if (custom && custom.trim()) return custom.trim();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private tryConnectWs(timeoutMs = 1000): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }
    if (this.wsAvailable === false) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        this.wsAvailable = ok;
        resolve(ok);
      };

      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        const timer = window.setTimeout(() => {
          if (!settled) {
            ws.onopen = null;
            ws.onmessage = null;
            ws.onclose = null;
            ws.onerror = null;
            try {
              ws.close();
            } catch {
              // ignore
            }
            if (this.ws === ws) this.ws = null;
            done(false);
          }
        }, timeoutMs);

        ws.onopen = () => {
          window.clearTimeout(timer);
          this.activeTransport = 'websocket';
          this.onStatusCb(true, 'websocket');
          while (this.pendingQueue.length > 0) {
            const msg = this.pendingQueue.shift();
            ws.send(JSON.stringify(msg));
          }
          done(true);
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(String(event.data)) as ServerMessage;
            if (parsed.type === 'room:joined') {
              this.onMessageCb({...parsed, transport: 'websocket'});
            } else {
              this.onMessageCb(parsed);
            }
          } catch {
            // Ignore malformed packets
          }
        };

        ws.onclose = () => {
          window.clearTimeout(timer);
          if (!settled) {
            if (this.ws === ws) this.ws = null;
            done(false);
          } else if (this.activeTransport === 'websocket') {
            this.onStatusCb(false, 'websocket');
          }
        };

        ws.onerror = () => {
          window.clearTimeout(timer);
          if (!settled) {
            if (this.ws === ws) this.ws = null;
            done(false);
          }
        };
      } catch {
        done(false);
      }
    });
  }

  private cleanupHostedAndP2p() {
    this.joinAttemptId += 1;
    if (this.hostTickTimer !== null) {
      window.clearInterval(this.hostTickTimer);
      this.hostTickTimer = null;
    }
    if (this.p2pConn) {
      try {
        if (this.p2pConn.open) {
          this.p2pConn.send({type: 'p2p:leave', playerId: this.hostRole});
        }
        this.p2pConn.close();
      } catch {
        // ignore
      }
      this.p2pConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    if (this.bc) {
      try {
        this.bc.postMessage({type: 'p2p:leave', playerId: this.hostRole});
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    this.hostRole = null;
    this.hostLobby = null;
    this.hostEngine = null;
    this.hostChatHistory = [];
  }

  public disconnect() {
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({type: 'room:leave'}));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.cleanupHostedAndP2p();
    this.pendingQueue = [];
    this.onStatusCb(false, this.activeTransport);
  }

  private sendWs(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
    }
  }

  private registerHostPeer(code: string, timeoutMs = 4500): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(ok);
      };

      const peer = new Peer(`${PEER_PREFIX}${code}`, {
        config: RTC_CONFIG,
        debug: 0,
      });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (!settled) {
          done(false);
        }
      }, timeoutMs);

      peer.on('open', () => {
        done(true);
      });

      peer.on('connection', (conn) => {
        this.attachHostConnection(conn);
      });

      peer.on('error', (err) => {
        const errType = (err as {type?: string})?.type;
        if (!settled) {
          if (errType === 'unavailable-id' || errType === 'network' || errType === 'server-error') {
            done(false);
          }
        } else if (errType === 'disconnected') {
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        }
      });
    });
  }

  private attachHostConnection(conn: DataConnection) {
    // Replace stale connection if a previous guest dropped
    if (this.p2pConn && this.p2pConn !== conn) {
      try {
        this.p2pConn.close();
      } catch {
        // ignore
      }
    }
    this.p2pConn = conn;

    conn.on('data', (raw) => {
      if (raw && typeof raw === 'object') {
        this.handleHostInboundMsg(raw as Record<string, unknown>, conn);
      }
    });

    conn.on('close', () => {
      if (this.p2pConn === conn) {
        this.p2pConn = null;
        if (this.hostLobby) {
          this.hostLobby.p2Connected = false;
          const copy = {...this.hostLobby};
          this.bc?.postMessage({type: 'lobby:update', lobby: copy});
          this.onMessageCb({type: 'lobby:update', lobby: copy});
        }
      }
    });

    conn.on('error', () => {
      if (this.p2pConn === conn && !conn.open) {
        this.p2pConn = null;
      }
    });
  }

  public async createRoom(
    difficulty: Difficulty,
    characterId: CharacterId,
    gameRoom: GameRoomId = 'rumah_buku',
    sportDiscipline: SportDiscipline = 'badminton',
  ) {
    this.cleanupHostedAndP2p();
    const wsOk = await this.tryConnectWs(1000);
    if (wsOk) {
      this.sendWs({
        type: 'room:create',
        difficulty,
        characterId,
        gameRoom,
        sportDiscipline,
      });
      return;
    }

    // Try registering a cross-device WebRTC room on PeerJS (up to 2 tries on rare ID collision)
    let code = generateRoomCode();
    let p2pReady = await this.registerHostPeer(code, 4500);
    if (!p2pReady) {
      if (this.peer) {
        try {
          this.peer.destroy();
        } catch {
          // ignore
        }
        this.peer = null;
      }
      code = generateRoomCode();
      p2pReady = await this.registerHostPeer(code, 3500);
    }

    const p2Char: CharacterId = characterId === 'rama' ? 'nona' : 'rama';
    const engine = new LibraryGameEngine();
    engine.setGameRoom(gameRoom);
    engine.setDifficulty(difficulty);
    engine.setSportDiscipline(sportDiscipline);

    const lobby: RoomLobbyState = {
      roomCode: code,
      gameRoom,
      difficulty,
      sportDiscipline,
      p1Connected: true,
      p2Connected: false,
      p1Character: characterId,
      p2Character: p2Char,
      started: false,
    };

    this.hostRole = 'p1';
    this.hostEngine = engine;
    this.hostLobby = lobby;
    this.hostChatHistory = [];

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`rumah_buku_room_${code}`);
      this.bc = bc;
      bc.onmessage = (ev) => {
        if (ev.data && typeof ev.data === 'object') {
          this.handleHostInboundMsg(ev.data as Record<string, unknown>);
        }
      };
    }

    const mode: TransportMode = p2pReady ? 'webrtc' : 'broadcast';
    this.activeTransport = mode;
    this.onStatusCb(true, mode);
    this.onMessageCb({
      type: 'room:joined',
      roomCode: code,
      playerId: 'p1',
      lobby: {...lobby},
      snapshot: engine.getSnapshot(),
      chatHistory: [],
      transport: mode,
    });
  }

  public async joinRoom(roomCode: string, characterId: CharacterId) {
    const cleanCode = roomCode.trim().toUpperCase();
    this.cleanupHostedAndP2p();
    const attemptId = ++this.joinAttemptId;

    const wsOk = await this.tryConnectWs(1000);
    if (attemptId !== this.joinAttemptId) return;
    if (wsOk) {
      this.sendWs({type: 'room:join', roomCode: cleanCode, characterId});
      return;
    }

    this.hostRole = 'p2';
    let joined = false;
    let settledError = false;

    const finishSuccess = (msg: ServerMessage, mode: TransportMode) => {
      if (joined || attemptId !== this.joinAttemptId) return;
      joined = true;
      window.clearTimeout(overallTimeout);
      if (msg.type === 'room:joined') {
        this.hostLobby = msg.lobby;
        this.activeTransport = mode;
        this.onStatusCb(true, mode);
        this.onMessageCb({...msg, transport: mode});
      }
    };

    const failJoin = (message: string) => {
      if (joined || settledError || attemptId !== this.joinAttemptId) return;
      settledError = true;
      window.clearTimeout(overallTimeout);
      this.cleanupHostedAndP2p();
      this.onMessageCb({type: 'room:error', message});
    };

    const overallTimeout = window.setTimeout(() => {
      if (!joined && attemptId === this.joinAttemptId) {
        failJoin(
          `Ruangan ${cleanCode} tidak ditemukan atau waktu koneksi habis. Pastikan perangkat Host sedang membuka lobi/permainan.`,
        );
      }
    }, 11000);

    // Same-browser fast path via BroadcastChannel
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`rumah_buku_room_${cleanCode}`);
      this.bc = bc;
      bc.onmessage = (ev) => {
        if (attemptId !== this.joinAttemptId) return;
        const msg = ev.data as ServerMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'room:joined') {
          if (this.peer) {
            try {
              this.peer.destroy();
            } catch {
              // ignore
            }
            this.peer = null;
          }
          this.p2pConn = null;
          finishSuccess(msg, 'broadcast');
        } else if (msg.type === 'lobby:update' || msg.type === 'state:sync' || msg.type === 'chat:message') {
          this.onMessageCb(msg);
        }
      };
      bc.postMessage({type: 'p2p:join', characterId});
    }

    // Cross-device P2P WebRTC path via PeerJS
    const peer = new Peer({
      config: RTC_CONFIG,
      debug: 0,
    });
    this.peer = peer;

    let retriesLeft = 2;
    const targetPeerId = `${PEER_PREFIX}${cleanCode}`;

    const openDataConnection = () => {
      if (joined || attemptId !== this.joinAttemptId || peer.destroyed) return;
      const conn = peer.connect(targetPeerId, {
        reliable: true,
        serialization: 'json',
      });
      this.p2pConn = conn;

      conn.on('open', () => {
        if (attemptId !== this.joinAttemptId) return;
        conn.send({type: 'p2p:join', characterId});
      });

      conn.on('data', (raw) => {
        if (attemptId !== this.joinAttemptId) return;
        const msg = raw as ServerMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'room:joined') {
          if (this.bc) {
            try {
              this.bc.close();
            } catch {
              // ignore
            }
            this.bc = null;
          }
          finishSuccess(msg, 'webrtc');
        } else if (
          msg.type === 'lobby:update' ||
          msg.type === 'state:sync' ||
          msg.type === 'chat:message' ||
          msg.type === 'room:error'
        ) {
          this.onMessageCb(msg);
        }
      });

      conn.on('close', () => {
        if (joined && this.activeTransport === 'webrtc' && attemptId === this.joinAttemptId) {
          this.onStatusCb(false, 'webrtc');
        }
      });
    };

    peer.on('open', () => {
      openDataConnection();
    });

    peer.on('error', (err) => {
      if (attemptId !== this.joinAttemptId || joined) return;
      const errType = (err as {type?: string})?.type;
      if (errType === 'peer-unavailable') {
        if (retriesLeft > 0) {
          retriesLeft -= 1;
          window.setTimeout(openDataConnection, 1100);
        } else {
          failJoin(
            `Ruangan ${cleanCode} tidak ditemukan. Pastikan perangkat Host sudah menampilkan barcode dan masih aktif.`,
          );
        }
      } else if (errType === 'network' || errType === 'server-error') {
        failJoin('Gagal terhubung ke jaringan P2P. Periksa koneksi internet kedua perangkat.');
      }
    });
  }

  private sendToGuest(msg: ServerMessage) {
    const copy = msg;
    if (this.p2pConn && this.p2pConn.open) {
      const dc = (this.p2pConn as unknown as {dataChannel?: RTCDataChannel}).dataChannel;
      if (msg.type !== 'state:sync' || !dc || dc.bufferedAmount < 65536) {
        try {
          this.p2pConn.send(copy);
        } catch {
          // ignore transient send failure
        }
      }
    }
    if (this.bc) {
      try {
        this.bc.postMessage(copy);
      } catch {
        // ignore
      }
    }
  }

  private handleHostInboundMsg(msg: Record<string, unknown>, viaConn?: DataConnection) {
    if (!this.hostEngine || !this.hostLobby) return;
    const type = String(msg?.type || '');

    if (type === 'p2p:join') {
      const reqChar =
        msg.characterId === 'rama' || msg.characterId === 'nona' ? msg.characterId : 'nona';
      this.hostLobby.p2Connected = true;
      this.hostLobby.p2Character =
        reqChar !== this.hostLobby.p1Character
          ? reqChar
          : this.hostLobby.p1Character === 'rama'
            ? 'nona'
            : 'rama';

      const joinedPayload: ServerMessage = {
        type: 'room:joined',
        roomCode: this.hostLobby.roomCode,
        playerId: 'p2',
        lobby: {...this.hostLobby},
        snapshot: this.hostEngine.getSnapshot(),
        chatHistory: [...this.hostChatHistory],
        transport: viaConn ? 'webrtc' : 'broadcast',
      };

      if (viaConn && viaConn.open) {
        viaConn.send(joinedPayload);
      } else {
        this.bc?.postMessage(joinedPayload);
      }

      const lobbyUpdate: ServerMessage = {type: 'lobby:update', lobby: {...this.hostLobby}};
      this.bc?.postMessage(lobbyUpdate);
      this.onMessageCb(lobbyUpdate);
      return;
    }

    if (type === 'p2p:leave') {
      this.hostLobby.p2Connected = false;
      const lobbyUpdate: ServerMessage = {type: 'lobby:update', lobby: {...this.hostLobby}};
      this.bc?.postMessage(lobbyUpdate);
      this.onMessageCb(lobbyUpdate);
      return;
    }

    if (type === 'lobby:config') {
      if (msg.characterId === 'rama' || msg.characterId === 'nona') {
        this.hostLobby.p2Character = msg.characterId;
      }
      if (msg.sportDiscipline === 'badminton' || msg.sportDiscipline === 'padel') {
        this.hostLobby.sportDiscipline = msg.sportDiscipline;
        this.hostEngine.setSportDiscipline(msg.sportDiscipline);
      }
      const lobbyUpdate: ServerMessage = {type: 'lobby:update', lobby: {...this.hostLobby}};
      this.sendToGuest(lobbyUpdate);
      this.onMessageCb(lobbyUpdate);
      return;
    }

    if (type === 'game:start') {
      this.startHostedGame();
      return;
    }
    if (type === 'game:pause') {
      this.hostEngine.togglePause();
      this.syncHostedState();
      return;
    }
    if (type === 'game:nextShift') {
      this.hostEngine.startNextShift();
      this.syncHostedState();
      return;
    }
    if (type === 'game:restart') {
      this.startHostedGame();
      return;
    }
    if (type === 'player:input') {
      const action = msg.action as PlayerActionPayload;
      this.applyLocalEngineInput('p2', action);
      if (action?.kind !== 'analogMove' && action?.kind !== 'keyState') {
        this.syncHostedState();
      }
      return;
    }

    if (type === 'chat:send') {
      this.recordAndBroadcastHostChat('p2', String(msg.text || ''), String(msg.msgId || ''));
    }
  }

  private recordAndBroadcastHostChat(senderSlot: PlayerSlotId, rawText: string, rawMsgId?: string) {
    if (!this.hostLobby || !this.hostEngine) return;
    const cleanText = rawText.trim().slice(0, 140);
    if (!cleanText) return;
    const msgId = rawMsgId || `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (this.hostChatHistory.some((m) => m.id === msgId)) return;

    const charId =
      senderSlot === 'p1' ? this.hostLobby.p1Character : this.hostLobby.p2Character;
    const message: ChatMessage = {
      id: msgId,
      senderSlot,
      senderName: CHARACTER_PROFILES[charId].displayName,
      characterId: charId,
      text: cleanText,
      createdAt: Date.now(),
    };
    this.hostChatHistory.push(message);
    if (this.hostChatHistory.length > 60) {
      this.hostChatHistory.splice(0, this.hostChatHistory.length - 60);
    }
    this.hostEngine.showChatBubble(senderSlot, cleanText);
    const chatEvent: ServerMessage = {type: 'chat:message', message};
    this.sendToGuest(chatEvent);
    this.onMessageCb(chatEvent);
    this.syncHostedState();
  }

  private startHostedGame() {
    if (!this.hostEngine || !this.hostLobby) return;
    this.hostLobby.started = true;
    this.hostEngine.startNewGame({
      gameRoom: this.hostLobby.gameRoom,
      difficulty: this.hostLobby.difficulty,
      mode: 'online_coop',
      p1Character: this.hostLobby.p1Character,
      p2Character: this.hostLobby.p2Character,
      sportDiscipline: this.hostLobby.sportDiscipline ?? 'badminton',
    });
    if (this.hostTickTimer !== null) window.clearInterval(this.hostTickTimer);
    this.hostLastTick = performance.now();
    this.hostTickTimer = window.setInterval(() => {
      if (!this.hostEngine) return;
      const now = performance.now();
      const dt = (now - this.hostLastTick) / 1000;
      this.hostLastTick = now;
      if (this.hostEngine.getSnapshot().phase === 'PLAYING') {
        this.hostEngine.tick(dt);
        this.syncHostedState();
      }
    }, 33);

    const lobbyUpdate: ServerMessage = {type: 'lobby:update', lobby: {...this.hostLobby}};
    this.sendToGuest(lobbyUpdate);
    this.onMessageCb(lobbyUpdate);
    this.syncHostedState();
  }

  private syncHostedState() {
    if (!this.hostEngine) return;
    const syncMsg: ServerMessage = {type: 'state:sync', snapshot: this.hostEngine.getSnapshot()};
    this.sendToGuest(syncMsg);
    this.onMessageCb(syncMsg);
  }

  private sendGuestAction(payload: Record<string, unknown>) {
    if (this.p2pConn && this.p2pConn.open) {
      try {
        this.p2pConn.send(payload);
      } catch {
        // ignore
      }
    }
    if (this.bc) {
      try {
        this.bc.postMessage(payload);
      } catch {
        // ignore
      }
    }
  }

  private applyLocalEngineInput(playerId: PlayerSlotId, action: PlayerActionPayload) {
    if (!this.hostEngine || !action) return;
    if (action.kind === 'floorClick') this.hostEngine.handleFloorClick(playerId, action.x, action.y);
    else if (action.kind === 'shelfClick')
      this.hostEngine.handleShelfClick(playerId, action.shelfId);
    else if (action.kind === 'customerClick')
      this.hostEngine.handleCounterOrCustomerClick(playerId, action.customerId);
    else if (action.kind === 'messClick') this.hostEngine.handleMessClick(playerId, action.messId);
    else if (action.kind === 'visitorClick')
      this.hostEngine.handleVisitorClick(playerId, action.visitorId);
    else if (action.kind === 'droppedItemClick')
      this.hostEngine.handleDroppedItemClick(playerId, action.droppedId);
    else if (action.kind === 'survivalNodeClick')
      this.hostEngine.handleSurvivalNodeClick(playerId, action.nodeId);
    else if (action.kind === 'dropBook')
      this.hostEngine.dropCarriedItem(playerId, action.bookId, action.itemIdx);
    else if (action.kind === 'discardItem')
      this.hostEngine.discardCarriedItem(playerId, action.bookId, action.itemIdx);
    else if (action.kind === 'keyState')
      this.hostEngine.setKeyState(playerId, action.key, action.isDown);
    else if (action.kind === 'analogMove')
      this.hostEngine.setAnalogMove(playerId, action.vx, action.vy);
    else if (action.kind === 'interactNearest')
      this.hostEngine.triggerNearestInteraction(playerId);
    else if (action.kind === 'cookMeal')
      this.hostEngine.cookSurvivalMeal(playerId, action.mealId);
    else if (action.kind === 'eatMeal')
      this.hostEngine.eatSurvivalMeal(playerId, action.target);
    else if (action.kind === 'toggleBase')
      this.hostEngine.toggleEnterBase(playerId, action.enter);
    else if (action.kind === 'restBase')
      this.hostEngine.restInBase(playerId);
    else if (action.kind === 'toggleCar')
      this.hostEngine.toggleSurvivalCar(playerId);
    else if (action.kind === 'setSportDiscipline')
      this.hostEngine.setSportDiscipline(action.discipline);
  }

  public updateLobbyConfig(config: {
    gameRoom?: GameRoomId;
    difficulty?: Difficulty;
    characterId?: CharacterId;
    sportDiscipline?: SportDiscipline;
  }) {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'lobby:config', ...config});
      return;
    }
    if (this.hostRole === 'p1' && this.hostLobby && this.hostEngine) {
      if (config.gameRoom) {
        this.hostLobby.gameRoom = config.gameRoom;
        this.hostEngine.setGameRoom(config.gameRoom);
      }
      if (config.difficulty) {
        this.hostLobby.difficulty = config.difficulty;
        this.hostEngine.setDifficulty(config.difficulty);
      }
      if (config.sportDiscipline) {
        this.hostLobby.sportDiscipline = config.sportDiscipline;
        this.hostEngine.setSportDiscipline(config.sportDiscipline);
      }
      if (config.characterId) {
        this.hostLobby.p1Character = config.characterId;
        this.hostLobby.p2Character = config.characterId === 'rama' ? 'nona' : 'rama';
      }
      const lobbyUpdate: ServerMessage = {type: 'lobby:update', lobby: {...this.hostLobby}};
      this.sendToGuest(lobbyUpdate);
      this.onMessageCb(lobbyUpdate);
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'lobby:config', ...config});
    }
  }

  public startGame() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:start'});
    } else if (this.hostRole === 'p1') {
      this.startHostedGame();
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'game:start'});
    }
  }

  public togglePause() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:pause'});
    } else if (this.hostRole === 'p1' && this.hostEngine) {
      this.hostEngine.togglePause();
      this.syncHostedState();
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'game:pause'});
    }
  }

  public nextShift() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:nextShift'});
    } else if (this.hostRole === 'p1' && this.hostEngine) {
      this.hostEngine.startNextShift();
      this.syncHostedState();
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'game:nextShift'});
    }
  }

  public restartGame() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:restart'});
    } else if (this.hostRole === 'p1') {
      this.startHostedGame();
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'game:restart'});
    }
  }

  public sendInput(action: PlayerActionPayload) {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'player:input', action});
    } else if (this.hostRole === 'p1' && this.hostEngine) {
      this.applyLocalEngineInput('p1', action);
      if (action.kind !== 'analogMove' && action.kind !== 'keyState') {
        this.syncHostedState();
      }
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'player:input', action});
    }
  }

  public sendChat(text: string, msgId?: string) {
    const cleanText = text.trim().slice(0, 140);
    if (!cleanText) return;
    const id = msgId || `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'chat:send', text: cleanText, msgId: id});
    } else if (this.hostRole === 'p1') {
      this.recordAndBroadcastHostChat('p1', cleanText, id);
    } else if (this.hostRole === 'p2') {
      this.sendGuestAction({type: 'chat:send', text: cleanText, msgId: id});
    }
  }
}
