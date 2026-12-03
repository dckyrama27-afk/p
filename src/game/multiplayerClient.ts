import {LibraryGameEngine} from './engine';
import type {
  CharacterId,
  Difficulty,
  GameSnapshot,
  GenreId,
  PlayerSlotId,
  RoomLobbyState,
} from './types';

export type ServerMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      playerId: PlayerSlotId;
      lobby: RoomLobbyState;
      snapshot: GameSnapshot;
      transport: 'websocket' | 'broadcast';
    }
  | {type: 'lobby:update'; lobby: RoomLobbyState}
  | {type: 'state:sync'; snapshot: GameSnapshot}
  | {type: 'room:error'; message: string};

export type PlayerActionPayload =
  | {kind: 'floorClick'; x: number; y: number}
  | {kind: 'shelfClick'; shelfId: GenreId}
  | {kind: 'customerClick'; customerId?: string}
  | {kind: 'messClick'; messId: string}
  | {kind: 'visitorClick'; visitorId: string}
  | {kind: 'dropBook'; bookId: string}
  | {kind: 'keyState'; key: string; isDown: boolean}
  | {kind: 'analogMove'; vx: number; vy: number}
  | {kind: 'interactNearest'};

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateLocalCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private onMessageCb: (msg: ServerMessage) => void;
  private onStatusCb: (connected: boolean, transport: 'websocket' | 'broadcast') => void;
  private pendingQueue: unknown[] = [];
  private wsAvailable: boolean | null = null;

  // Fallback BroadcastChannel host/guest state (used on static hosts like Vercel where /ws is absent)
  private bc: BroadcastChannel | null = null;
  private bcRole: PlayerSlotId | null = null;
  private bcLobby: RoomLobbyState | null = null;
  private bcEngine: LibraryGameEngine | null = null;
  private bcTickTimer: number | null = null;
  private bcLastTick = 0;

  constructor(
    onMessage: (msg: ServerMessage) => void,
    onStatus: (connected: boolean, transport: 'websocket' | 'broadcast') => void,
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

  private tryConnectWs(timeoutMs = 1200): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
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
            try {
              ws.close();
            } catch {
              // ignore
            }
            this.ws = null;
            done(false);
          }
        }, timeoutMs);

        ws.onopen = () => {
          window.clearTimeout(timer);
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
            this.ws = null;
            done(false);
          } else {
            this.onStatusCb(false, 'websocket');
          }
        };

        ws.onerror = () => {
          window.clearTimeout(timer);
          if (!settled) {
            this.ws = null;
            done(false);
          }
        };
      } catch {
        done(false);
      }
    });
  }

  private cleanupBroadcast() {
    if (this.bcTickTimer !== null) {
      window.clearInterval(this.bcTickTimer);
      this.bcTickTimer = null;
    }
    if (this.bc) {
      try {
        this.bc.postMessage({type: 'bc:leave', playerId: this.bcRole});
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    this.bcRole = null;
    this.bcLobby = null;
    this.bcEngine = null;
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
    this.cleanupBroadcast();
    this.pendingQueue = [];
    this.onStatusCb(false, 'websocket');
  }

  private sendWs(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
    }
  }

  public async createRoom(difficulty: Difficulty, characterId: CharacterId) {
    this.cleanupBroadcast();
    const ok = await this.tryConnectWs(1200);
    if (ok) {
      this.sendWs({type: 'room:create', difficulty, characterId});
      return;
    }

    // Fallback for static deployments (e.g. Vercel): instant local/BroadcastChannel room so QR Barcode always works
    const code = generateLocalCode();
    const p2Char: CharacterId = characterId === 'rama' ? 'nona' : 'rama';
    const engine = new LibraryGameEngine();
    engine.setDifficulty(difficulty);

    const lobby: RoomLobbyState = {
      roomCode: code,
      difficulty,
      p1Connected: true,
      p2Connected: false,
      p1Character: characterId,
      p2Character: p2Char,
      started: false,
    };

    this.bcRole = 'p1';
    this.bcEngine = engine;
    this.bcLobby = lobby;

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`rumah_buku_room_${code}`);
      this.bc = bc;
      bc.onmessage = (ev) => this.handleBroadcastHostMsg(ev.data);
    }

    this.onStatusCb(true, 'broadcast');
    this.onMessageCb({
      type: 'room:joined',
      roomCode: code,
      playerId: 'p1',
      lobby: {...lobby},
      snapshot: engine.getSnapshot(),
      transport: 'broadcast',
    });
  }

  public async joinRoom(roomCode: string, characterId: CharacterId) {
    const cleanCode = roomCode.trim().toUpperCase();
    this.cleanupBroadcast();
    const ok = await this.tryConnectWs(1200);
    if (ok) {
      this.sendWs({type: 'room:join', roomCode: cleanCode, characterId});
      return;
    }

    if (typeof BroadcastChannel === 'undefined') {
      this.onMessageCb({
        type: 'room:error',
        message: 'Server WebSocket tidak tersedia di host ini.',
      });
      return;
    }

    this.bcRole = 'p2';
    const bc = new BroadcastChannel(`rumah_buku_room_${cleanCode}`);
    this.bc = bc;
    let joined = false;

    const timeout = window.setTimeout(() => {
      if (!joined) {
        this.cleanupBroadcast();
        this.onMessageCb({
          type: 'room:error',
          message:
            'Ruangan tidak ditemukan di tab browser ini (hosting statis Vercel tidak menjalankan server WebSocket lintas perangkat).',
        });
      }
    }, 1500);

    bc.onmessage = (ev) => {
      const msg = ev.data as ServerMessage;
      if (msg.type === 'room:joined') {
        joined = true;
        window.clearTimeout(timeout);
        this.bcLobby = msg.lobby;
        this.onStatusCb(true, 'broadcast');
        this.onMessageCb({...msg, transport: 'broadcast'});
      } else if (msg.type === 'lobby:update' || msg.type === 'state:sync') {
        this.onMessageCb(msg);
      }
    };

    bc.postMessage({type: 'bc:join', characterId});
  }

  private handleBroadcastHostMsg(msg: Record<string, unknown>) {
    if (!this.bcEngine || !this.bcLobby || !this.bc) return;
    const type = String(msg?.type || '');

    if (type === 'bc:join') {
      const reqChar = msg.characterId === 'rama' || msg.characterId === 'nona' ? msg.characterId : 'nona';
      this.bcLobby.p2Connected = true;
      this.bcLobby.p2Character =
        reqChar !== this.bcLobby.p1Character
          ? reqChar
          : this.bcLobby.p1Character === 'rama'
            ? 'nona'
            : 'rama';
      this.bc.postMessage({
        type: 'room:joined',
        roomCode: this.bcLobby.roomCode,
        playerId: 'p2',
        lobby: {...this.bcLobby},
        snapshot: this.bcEngine.getSnapshot(),
        transport: 'broadcast',
      });
      this.onMessageCb({type: 'lobby:update', lobby: {...this.bcLobby}});
      return;
    }

    if (type === 'bc:leave') {
      this.bcLobby.p2Connected = false;
      this.onMessageCb({type: 'lobby:update', lobby: {...this.bcLobby}});
      return;
    }

    if (type === 'lobby:config') {
      if (msg.characterId === 'rama' || msg.characterId === 'nona') {
        this.bcLobby.p2Character = msg.characterId;
      }
      this.bc.postMessage({type: 'lobby:update', lobby: {...this.bcLobby}});
      this.onMessageCb({type: 'lobby:update', lobby: {...this.bcLobby}});
      return;
    }

    if (type === 'game:start') {
      this.startBroadcastGame();
      return;
    }
    if (type === 'game:pause') {
      this.bcEngine.togglePause();
      this.syncBroadcastState();
      return;
    }
    if (type === 'game:nextShift') {
      this.bcEngine.startNextShift();
      this.syncBroadcastState();
      return;
    }
    if (type === 'game:restart') {
      this.startBroadcastGame();
      return;
    }
    if (type === 'player:input') {
      this.applyLocalEngineInput('p2', msg.action as PlayerActionPayload);
      this.syncBroadcastState();
    }
  }

  private startBroadcastGame() {
    if (!this.bcEngine || !this.bcLobby) return;
    this.bcLobby.started = true;
    this.bcEngine.startNewGame({
      difficulty: this.bcLobby.difficulty,
      mode: 'online_coop',
      p1Character: this.bcLobby.p1Character,
      p2Character: this.bcLobby.p2Character,
    });
    if (this.bcTickTimer !== null) window.clearInterval(this.bcTickTimer);
    this.bcLastTick = performance.now();
    this.bcTickTimer = window.setInterval(() => {
      if (!this.bcEngine) return;
      const now = performance.now();
      const dt = (now - this.bcLastTick) / 1000;
      this.bcLastTick = now;
      if (this.bcEngine.getSnapshot().phase === 'PLAYING') {
        this.bcEngine.tick(dt);
        this.syncBroadcastState();
      }
    }, 33);
    const lobbyCopy = {...this.bcLobby};
    this.bc?.postMessage({type: 'lobby:update', lobby: lobbyCopy});
    this.onMessageCb({type: 'lobby:update', lobby: lobbyCopy});
    this.syncBroadcastState();
  }

  private syncBroadcastState() {
    if (!this.bcEngine) return;
    const snap = this.bcEngine.getSnapshot();
    this.bc?.postMessage({type: 'state:sync', snapshot: snap});
    this.onMessageCb({type: 'state:sync', snapshot: snap});
  }

  private applyLocalEngineInput(playerId: PlayerSlotId, action: PlayerActionPayload) {
    if (!this.bcEngine || !action) return;
    if (action.kind === 'floorClick') this.bcEngine.handleFloorClick(playerId, action.x, action.y);
    else if (action.kind === 'shelfClick') this.bcEngine.handleShelfClick(playerId, action.shelfId);
    else if (action.kind === 'customerClick')
      this.bcEngine.handleCounterOrCustomerClick(playerId, action.customerId);
    else if (action.kind === 'messClick') this.bcEngine.handleMessClick(playerId, action.messId);
    else if (action.kind === 'visitorClick')
      this.bcEngine.handleVisitorClick(playerId, action.visitorId);
    else if (action.kind === 'dropBook') this.bcEngine.dropCarriedBook(playerId, action.bookId);
    else if (action.kind === 'keyState')
      this.bcEngine.setKeyState(playerId, action.key, action.isDown);
    else if (action.kind === 'analogMove')
      this.bcEngine.setAnalogMove(playerId, action.vx, action.vy);
    else if (action.kind === 'interactNearest')
      this.bcEngine.triggerNearestInteraction(playerId);
  }

  public updateLobbyConfig(config: {difficulty?: Difficulty; characterId?: CharacterId}) {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'lobby:config', ...config});
      return;
    }
    if (this.bcRole === 'p1' && this.bcLobby && this.bcEngine) {
      if (config.difficulty) {
        this.bcLobby.difficulty = config.difficulty;
        this.bcEngine.setDifficulty(config.difficulty);
      }
      if (config.characterId) {
        this.bcLobby.p1Character = config.characterId;
        this.bcLobby.p2Character = config.characterId === 'rama' ? 'nona' : 'rama';
      }
      const copy = {...this.bcLobby};
      this.bc?.postMessage({type: 'lobby:update', lobby: copy});
      this.onMessageCb({type: 'lobby:update', lobby: copy});
    } else if (this.bcRole === 'p2') {
      this.bc?.postMessage({type: 'lobby:config', ...config});
    }
  }

  public startGame() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:start'});
    } else if (this.bcRole === 'p1') {
      this.startBroadcastGame();
    } else {
      this.bc?.postMessage({type: 'game:start'});
    }
  }

  public togglePause() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:pause'});
    } else if (this.bcRole === 'p1' && this.bcEngine) {
      this.bcEngine.togglePause();
      this.syncBroadcastState();
    } else {
      this.bc?.postMessage({type: 'game:pause'});
    }
  }

  public nextShift() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:nextShift'});
    } else if (this.bcRole === 'p1' && this.bcEngine) {
      this.bcEngine.startNextShift();
      this.syncBroadcastState();
    } else {
      this.bc?.postMessage({type: 'game:nextShift'});
    }
  }

  public restartGame() {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'game:restart'});
    } else if (this.bcRole === 'p1') {
      this.startBroadcastGame();
    } else {
      this.bc?.postMessage({type: 'game:restart'});
    }
  }

  public sendInput(action: PlayerActionPayload) {
    if (this.wsAvailable && this.ws) {
      this.sendWs({type: 'player:input', action});
    } else if (this.bcRole === 'p1' && this.bcEngine) {
      this.applyLocalEngineInput('p1', action);
      this.syncBroadcastState();
    } else if (this.bcRole === 'p2') {
      this.bc?.postMessage({type: 'player:input', action});
    }
  }
}
