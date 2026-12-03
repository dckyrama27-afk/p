import type {CharacterId, Difficulty, GameSnapshot, GenreId, PlayerSlotId, RoomLobbyState} from './types';

export type ServerMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      playerId: PlayerSlotId;
      lobby: RoomLobbyState;
      snapshot: GameSnapshot;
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

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private onMessageCb: (msg: ServerMessage) => void;
  private onStatusCb: (connected: boolean) => void;
  private pendingQueue: unknown[] = [];

  constructor(
    onMessage: (msg: ServerMessage) => void,
    onStatus: (connected: boolean) => void,
  ) {
    this.onMessageCb = onMessage;
    this.onStatusCb = onStatus;
  }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onStatusCb(true);
      while (this.pendingQueue.length > 0) {
        const msg = this.pendingQueue.shift();
        ws.send(JSON.stringify(msg));
      }
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerMessage;
        this.onMessageCb(parsed);
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.onStatusCb(false);
    };

    ws.onerror = () => {
      this.onStatusCb(false);
    };
  }

  public disconnect() {
    if (this.ws) {
      this.send({type: 'room:leave'});
      this.ws.close();
      this.ws = null;
    }
    this.pendingQueue = [];
    this.onStatusCb(false);
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      this.connect();
    }
  }

  public createRoom(difficulty: Difficulty, characterId: CharacterId) {
    this.connect();
    this.send({type: 'room:create', difficulty, characterId});
  }

  public joinRoom(roomCode: string, characterId: CharacterId) {
    this.connect();
    this.send({type: 'room:join', roomCode: roomCode.trim().toUpperCase(), characterId});
  }

  public updateLobbyConfig(config: {difficulty?: Difficulty; characterId?: CharacterId}) {
    this.send({type: 'lobby:config', ...config});
  }

  public startGame() {
    this.send({type: 'game:start'});
  }

  public togglePause() {
    this.send({type: 'game:pause'});
  }

  public nextShift() {
    this.send({type: 'game:nextShift'});
  }

  public restartGame() {
    this.send({type: 'game:restart'});
  }

  public sendInput(action: PlayerActionPayload) {
    this.send({type: 'player:input', action});
  }
}
