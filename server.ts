import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocketServer, WebSocket} from 'ws';
import {CHARACTER_PROFILES} from './src/game/constants.ts';
import {LibraryGameEngine} from './src/game/engine.ts';
import type {
  CharacterId,
  ChatMessage,
  Difficulty,
  GameRoomId,
  GenreId,
  PlayerSlotId,
  RoomLobbyState,
  SportDiscipline,
  SurvivalMealId,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface CoOpRoom {
  code: string;
  engine: LibraryGameEngine;
  lobby: RoomLobbyState;
  chatHistory: ChatMessage[];
  clients: Record<PlayerSlotId, WebSocket | null>;
  tickTimer: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
  lastActivityMs: number;
}

interface ClientSession {
  roomCode: string | null;
  playerId: PlayerSlotId | null;
}

const rooms = new Map<string, CoOpRoom>();
const sessions = new WeakMap<WebSocket, ClientSession>();

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(ws: WebSocket | null, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastRoom(room: CoOpRoom, payload: unknown) {
  sendJson(room.clients.p1, payload);
  sendJson(room.clients.p2, payload);
}

function stopRoomLoop(room: CoOpRoom) {
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = null;
  }
}

function startRoomLoop(room: CoOpRoom) {
  stopRoomLoop(room);
  room.lastTickMs = Date.now();
  room.tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = (now - room.lastTickMs) / 1000;
    room.lastTickMs = now;
    const snapBefore = room.engine.getSnapshot();
    if (snapBefore.phase === 'PLAYING') {
      room.engine.tick(dt);
      broadcastRoom(room, {
        type: 'state:sync',
        snapshot: room.engine.getSnapshot(),
      });
    }
  }, 33);
}

function detachClient(ws: WebSocket) {
  const session = sessions.get(ws);
  if (!session || !session.roomCode || !session.playerId) return;
  const room = rooms.get(session.roomCode);
  if (!room) return;

  if (room.clients[session.playerId] === ws) {
    room.clients[session.playerId] = null;
    if (session.playerId === 'p1') room.lobby.p1Connected = false;
    if (session.playerId === 'p2') room.lobby.p2Connected = false;
    room.lastActivityMs = Date.now();
    broadcastRoom(room, {type: 'lobby:update', lobby: room.lobby});

    if (!room.lobby.p1Connected && !room.lobby.p2Connected) {
      stopRoomLoop(room);
      rooms.delete(room.code);
    }
  }
  session.roomCode = null;
  session.playerId = null;
}

// Cleanup stale rooms periodically
setInterval(() => {
  const cutoff = Date.now() - 1000 * 60 * 30;
  for (const [code, room] of rooms.entries()) {
    if (!room.lobby.p1Connected && !room.lobby.p2Connected && room.lastActivityMs < cutoff) {
      stopRoomLoop(room);
      rooms.delete(code);
    }
  }
}, 60_000);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, rooms: rooms.size});
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({exists: false, error: 'Kode ruangan tidak ditemukan.'});
      return;
    }
    const full = room.lobby.p1Connected && room.lobby.p2Connected;
    res.json({exists: true, full, lobby: room.lobby});
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (ws) => {
    sessions.set(ws, {roomCode: null, playerId: null});

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const session = sessions.get(ws) ?? {roomCode: null, playerId: null};

      if (type === 'room:create') {
        detachClient(ws);
        const code = generateRoomCode();
        const gameRoom = ([
          'rumah_buku',
          'rumah_masak',
          'survival',
          'sports',
        ].includes(String(msg.gameRoom))
          ? msg.gameRoom
          : 'rumah_buku') as GameRoomId;
        const difficulty = (['santai', 'normal', 'sibuk'].includes(String(msg.difficulty))
          ? msg.difficulty
          : 'normal') as Difficulty;
        const sportDiscipline = (msg.sportDiscipline === 'padel'
          ? 'padel'
          : 'badminton') as SportDiscipline;
        const p1Character = (msg.characterId === 'nona' ? 'nona' : 'rama') as CharacterId;
        const p2Character: CharacterId = p1Character === 'rama' ? 'nona' : 'rama';

        const engine = new LibraryGameEngine();
        engine.setGameRoom(gameRoom);
        engine.setDifficulty(difficulty);
        engine.setSportDiscipline(sportDiscipline);

        const room: CoOpRoom = {
          code,
          engine,
          lobby: {
            roomCode: code,
            gameRoom,
            difficulty,
            sportDiscipline,
            p1Connected: true,
            p2Connected: false,
            p1Character,
            p2Character,
            started: false,
          },
          chatHistory: [],
          clients: {p1: ws, p2: null},
          tickTimer: null,
          lastTickMs: Date.now(),
          lastActivityMs: Date.now(),
        };

        rooms.set(code, room);
        sessions.set(ws, {roomCode: code, playerId: 'p1'});
        sendJson(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: 'p1',
          lobby: room.lobby,
          snapshot: room.engine.getSnapshot(),
          chatHistory: room.chatHistory,
        });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {type: 'room:error', message: 'Kode undangan tidak ditemukan atau sudah berakhir.'});
          return;
        }
        detachClient(ws);

        let assignedSlot: PlayerSlotId | null = null;
        if (!room.lobby.p2Connected) {
          assignedSlot = 'p2';
        } else if (!room.lobby.p1Connected) {
          assignedSlot = 'p1';
        }

        if (!assignedSlot) {
          sendJson(ws, {type: 'room:error', message: 'Ruangan sudah penuh (2 pemain).'});
          return;
        }

        const requestedChar =
          msg.characterId === 'rama' || msg.characterId === 'nona'
            ? (msg.characterId as CharacterId)
            : undefined;

        room.clients[assignedSlot] = ws;
        if (assignedSlot === 'p1') {
          room.lobby.p1Connected = true;
          if (requestedChar) room.lobby.p1Character = requestedChar;
        } else {
          room.lobby.p2Connected = true;
          if (requestedChar && requestedChar !== room.lobby.p1Character) {
            room.lobby.p2Character = requestedChar;
          } else {
            room.lobby.p2Character = room.lobby.p1Character === 'rama' ? 'nona' : 'rama';
          }
        }
        room.lastActivityMs = Date.now();
        sessions.set(ws, {roomCode: code, playerId: assignedSlot});

        sendJson(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: assignedSlot,
          lobby: room.lobby,
          snapshot: room.engine.getSnapshot(),
          chatHistory: room.chatHistory,
        });
        broadcastRoom(room, {type: 'lobby:update', lobby: room.lobby});
        return;
      }

      if (type === 'room:leave') {
        detachClient(ws);
        return;
      }

      // Room-scoped actions below
      if (!session.roomCode || !session.playerId) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      room.lastActivityMs = Date.now();
      const playerId = session.playerId;

      if (type === 'lobby:config') {
        if (
          playerId === 'p1' &&
          ['rumah_buku', 'rumah_masak', 'survival', 'sports'].includes(
            String(msg.gameRoom),
          )
        ) {
          room.lobby.gameRoom = msg.gameRoom as GameRoomId;
          room.engine.setGameRoom(room.lobby.gameRoom);
        }
        if (
          playerId === 'p1' &&
          typeof msg.difficulty === 'string' &&
          ['santai', 'normal', 'sibuk'].includes(msg.difficulty)
        ) {
          room.lobby.difficulty = msg.difficulty as Difficulty;
          room.engine.setDifficulty(room.lobby.difficulty);
        }
        if (
          playerId === 'p1' &&
          (msg.sportDiscipline === 'badminton' || msg.sportDiscipline === 'padel')
        ) {
          room.lobby.sportDiscipline = msg.sportDiscipline;
          room.engine.setSportDiscipline(msg.sportDiscipline);
        }
        if (msg.characterId === 'rama' || msg.characterId === 'nona') {
          if (playerId === 'p1') {
            room.lobby.p1Character = msg.characterId;
            if (room.lobby.p2Character === msg.characterId) {
              room.lobby.p2Character = msg.characterId === 'rama' ? 'nona' : 'rama';
            }
          } else {
            room.lobby.p2Character = msg.characterId;
          }
        }
        broadcastRoom(room, {type: 'lobby:update', lobby: room.lobby});
        return;
      }

      if (type === 'game:start') {
        room.lobby.started = true;
        room.engine.startNewGame({
          gameRoom: room.lobby.gameRoom,
          difficulty: room.lobby.difficulty,
          mode: 'online_coop',
          p1Character: room.lobby.p1Character,
          p2Character: room.lobby.p2Character,
          sportDiscipline: room.lobby.sportDiscipline ?? 'badminton',
        });
        startRoomLoop(room);
        broadcastRoom(room, {type: 'lobby:update', lobby: room.lobby});
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
        return;
      }

      if (type === 'game:pause') {
        room.engine.togglePause();
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
        return;
      }

      if (type === 'game:nextShift') {
        room.engine.startNextShift();
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
        return;
      }

      if (type === 'game:restart') {
        room.engine.startNewGame({
          gameRoom: room.lobby.gameRoom,
          difficulty: room.lobby.difficulty,
          mode: 'online_coop',
          p1Character: room.lobby.p1Character,
          p2Character: room.lobby.p2Character,
          sportDiscipline: room.lobby.sportDiscipline ?? 'badminton',
        });
        startRoomLoop(room);
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
        return;
      }

      if (type === 'player:input') {
        const action = msg.action as Record<string, unknown> | undefined;
        if (!action) return;
        const kind = String(action.kind || '');
        if (kind === 'floorClick') {
          room.engine.handleFloorClick(playerId, Number(action.x) || 0, Number(action.y) || 0);
        } else if (kind === 'shelfClick') {
          room.engine.handleShelfClick(playerId, String(action.shelfId) as GenreId);
        } else if (kind === 'customerClick') {
          room.engine.handleCounterOrCustomerClick(
            playerId,
            action.customerId ? String(action.customerId) : undefined,
          );
        } else if (kind === 'messClick') {
          room.engine.handleMessClick(playerId, String(action.messId));
        } else if (kind === 'visitorClick') {
          room.engine.handleVisitorClick(playerId, String(action.visitorId));
        } else if (kind === 'droppedItemClick') {
          room.engine.handleDroppedItemClick(playerId, String(action.droppedId));
        } else if (kind === 'survivalNodeClick') {
          room.engine.handleSurvivalNodeClick(playerId, String(action.nodeId));
        } else if (kind === 'dropBook') {
          room.engine.dropCarriedItem(
            playerId,
            String(action.bookId),
            typeof action.itemIdx === 'number' ? action.itemIdx : undefined,
          );
        } else if (kind === 'discardItem') {
          room.engine.discardCarriedItem(
            playerId,
            String(action.bookId),
            typeof action.itemIdx === 'number' ? action.itemIdx : undefined,
          );
        } else if (kind === 'keyState') {
          room.engine.setKeyState(playerId, String(action.key || ''), Boolean(action.isDown));
        } else if (kind === 'analogMove') {
          room.engine.setAnalogMove(playerId, Number(action.vx) || 0, Number(action.vy) || 0);
        } else if (kind === 'interactNearest') {
          room.engine.triggerNearestInteraction(playerId);
        } else if (kind === 'cookMeal') {
          room.engine.cookSurvivalMeal(playerId, String(action.mealId) as SurvivalMealId);
        } else if (kind === 'eatMeal') {
          room.engine.eatSurvivalMeal(
            playerId,
            action.target === 'snack' ? 'snack' : (String(action.target) as SurvivalMealId),
          );
        } else if (kind === 'toggleBase') {
          room.engine.toggleEnterBase(
            playerId,
            typeof action.enter === 'boolean' ? action.enter : undefined,
          );
        } else if (kind === 'restBase') {
          room.engine.restInBase(playerId);
        } else if (kind === 'toggleCar') {
          room.engine.toggleSurvivalCar(playerId);
        } else if (kind === 'setSportDiscipline') {
          room.engine.setSportDiscipline(
            action.discipline === 'padel' ? 'padel' : 'badminton',
          );
        }
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
        return;
      }

      if (type === 'chat:send') {
        const cleanText = String(msg.text || '').trim().slice(0, 140);
        if (!cleanText) return;
        const msgId = String(msg.msgId || `ws_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        if (room.chatHistory.some((m) => m.id === msgId)) return;

        const charId = playerId === 'p1' ? room.lobby.p1Character : room.lobby.p2Character;
        const chatMsg: ChatMessage = {
          id: msgId,
          senderSlot: playerId,
          senderName: CHARACTER_PROFILES[charId].displayName,
          characterId: charId,
          text: cleanText,
          createdAt: Date.now(),
        };
        room.chatHistory.push(chatMsg);
        if (room.chatHistory.length > 60) {
          room.chatHistory.splice(0, room.chatHistory.length - 60);
        }
        room.engine.showChatBubble(playerId, cleanText);
        broadcastRoom(room, {type: 'chat:message', message: chatMsg});
        broadcastRoom(room, {type: 'state:sync', snapshot: room.engine.getSnapshot()});
      }
    });

    ws.on('close', () => {
      detachClient(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Rumah Buku server listening on http://0.0.0.0:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
