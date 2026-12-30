'use strict';

const crypto = require('crypto');

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 5;
const SETUP_DURATION_MS = 30_000;
const TURN_DURATION_MS = 15_000;
const DISCONNECT_AUTO_CALL_MS = 3_000;
const DISCONNECT_GRACE_MS = 20_000;
const EMPTY_ROOM_TTL_MS = 5 * 60_000;
const MAX_CHAT_HISTORY = 80;
const MAX_NAME_LEN = 18;
const MAX_CHAT_LEN = 240;

const ALLOWED_AVATARS = new Set([
  'crown-fox',
  'neon-cat',
  'royal-owl',
  'mystic-wolf',
  'cyber-bear',
  'golden-lion',
  'star-panda',
  'velvet-raven',
]);

const ALLOWED_REACTIONS = new Set(['🔥', '😂', '😱', '👏', '👑']);

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// All 12 possible 5-cell winning lines (indices 0..24)
const WINNING_LINES = [
  // Rows
  { id: 'r0', type: 'row', index: 0, cells: [0, 1, 2, 3, 4] },
  { id: 'r1', type: 'row', index: 1, cells: [5, 6, 7, 8, 9] },
  { id: 'r2', type: 'row', index: 2, cells: [10, 11, 12, 13, 14] },
  { id: 'r3', type: 'row', index: 3, cells: [15, 16, 17, 18, 19] },
  { id: 'r4', type: 'row', index: 4, cells: [20, 21, 22, 23, 24] },
  // Columns
  { id: 'c0', type: 'col', index: 0, cells: [0, 5, 10, 15, 20] },
  { id: 'c1', type: 'col', index: 1, cells: [1, 6, 11, 16, 21] },
  { id: 'c2', type: 'col', index: 2, cells: [2, 7, 12, 17, 22] },
  { id: 'c3', type: 'col', index: 3, cells: [3, 8, 13, 18, 23] },
  { id: 'c4', type: 'col', index: 4, cells: [4, 9, 14, 19, 24] },
  // Diagonals
  { id: 'd0', type: 'diag', index: 0, cells: [0, 6, 12, 18, 24] },
  { id: 'd1', type: 'diag', index: 1, cells: [4, 8, 12, 16, 20] },
];

function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LEN);
}

function normalizeName(name) {
  return sanitizeName(name).toLowerCase();
}

function sanitizeAvatar(raw) {
  if (typeof raw === 'string' && ALLOWED_AVATARS.has(raw)) return raw;
  return 'crown-fox';
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

function isValidBoard(board) {
  if (!Array.isArray(board) || board.length !== 25) return false;
  const seen = new Set();
  for (const val of board) {
    if (!Number.isInteger(val) || val < 1 || val > 25 || seen.has(val)) {
      return false;
    }
    seen.add(val);
  }
  return seen.size === 25;
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function createRandomBoard() {
  return shuffleArray(Array.from({ length: 25 }, (_, i) => i + 1));
}

function fillPartialBoard(partial) {
  if (!Array.isArray(partial) || partial.length !== 25) {
    return createRandomBoard();
  }
  const result = new Array(25).fill(null);
  const used = new Set();
  for (let i = 0; i < 25; i++) {
    const v = partial[i];
    if (Number.isInteger(v) && v >= 1 && v <= 25 && !used.has(v)) {
      result[i] = v;
      used.add(v);
    }
  }
  const remaining = [];
  for (let n = 1; n <= 25; n++) {
    if (!used.has(n)) remaining.push(n);
  }
  const shuffledRemaining = shuffleArray(remaining);
  let idx = 0;
  for (let i = 0; i < 25; i++) {
    if (result[i] === null) {
      result[i] = shuffledRemaining[idx++];
    }
  }
  return result;
}

function computeCompletedLines(board, calledSet) {
  if (!Array.isArray(board) || board.length !== 25) return [];
  const completed = [];
  for (const line of WINNING_LINES) {
    let allMarked = true;
    for (const cellIdx of line.cells) {
      if (!calledSet.has(board[cellIdx])) {
        allMarked = false;
        break;
      }
    }
    if (allMarked) completed.push(line);
  }
  return completed;
}

class GameManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map(); // code -> room
    this.socketIndex = new Map(); // socketId -> { code, playerId }
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    // Fallback if somehow saturated
    return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  }

  createRoom({ socket, playerId, name, avatar }) {
    const cleanName = sanitizeName(name);
    if (!cleanName) return { ok: false, error: 'Please enter a display name.' };
    const cleanPlayerId = typeof playerId === 'string' && playerId.trim()
      ? playerId.trim().slice(0, 64)
      : crypto.randomUUID();

    // Detach socket from any previous room mapping without removing them if still connected elsewhere
    this.detachSocketOnly(socket.id);

    const code = this.generateRoomCode();
    const player = this.createPlayerObject({
      id: cleanPlayerId,
      socketId: socket.id,
      name: cleanName,
      avatar: sanitizeAvatar(avatar),
      isHost: true,
    });

    const room = {
      code,
      phase: 'lobby', // lobby | setup | playing | finished
      players: [player],
      calledNumbers: [],
      calledSet: new Set(),
      lastCalled: null, // { number, byPlayerId, byName, auto, seq }
      callSeq: 0,
      turnIndex: 0,
      setupEndsAt: null,
      turnEndsAt: null,
      setupTimer: null,
      turnTimer: null,
      cleanupTimer: null,
      winnerIds: [],
      chat: [],
      roundNumber: 1,
      createdAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketIndex.set(socket.id, { code, playerId: player.id });
    socket.join(code);

    this.pushSystemMessage(room, `${player.name} created the room.`);
    this.broadcastState(room);

    return { ok: true, code, playerId: player.id, state: this.buildStateForPlayer(room, player) };
  }

  checkSession({ code, playerId, name }) {
    const normalized = normalizeCode(code);
    const room = this.rooms.get(normalized);
    if (!room) return { ok: false, exists: false };

    let player = playerId ? room.players.find((p) => p.id === playerId) : null;
    if (!player && name) {
      const targetName = normalizeName(name);
      player = room.players.find(
        (p) => !p.connected && normalizeName(p.name) === targetName
      );
    }

    if (!player) return { ok: false, exists: true };
    return {
      ok: true,
      exists: true,
      code: room.code,
      phase: room.phase,
      playerCount: room.players.length,
      playerName: player.name,
    };
  }

  joinRoom({ socket, code, playerId, name, avatar }) {
    const normalizedCode = normalizeCode(code);
    if (normalizedCode.length !== 5) {
      return { ok: false, error: 'Enter a valid 5-character room code.' };
    }

    const room = this.rooms.get(normalizedCode);
    if (!room) {
      return { ok: false, error: 'Room not found. Double-check the code.' };
    }

    const cleanName = sanitizeName(name);
    const cleanPlayerId = typeof playerId === 'string' && playerId.trim()
      ? playerId.trim().slice(0, 64)
      : crypto.randomUUID();
    const cleanAvatar = sanitizeAvatar(avatar);

    // 1. Try matching existing seat by playerId
    let existing = room.players.find((p) => p.id === cleanPlayerId);

    // 2. Fallback: match a disconnected seat by display name
    if (!existing && cleanName) {
      const targetNorm = normalizeName(cleanName);
      existing = room.players.find(
        (p) => !p.connected && normalizeName(p.name) === targetNorm
      );
    }

    if (existing) {
      return this.restorePlayer(room, existing, socket, cleanName, cleanAvatar);
    }

    // New player joining
    if (!cleanName) {
      return { ok: false, error: 'Please enter a display name.' };
    }

    if (room.phase !== 'lobby') {
      return { ok: false, error: 'This match has already started. Use your original name/device to rejoin.' };
    }

    if (room.players.length >= MAX_PLAYERS) {
      return { ok: false, error: 'This room is full (5/5 players).' };
    }

    this.detachSocketOnly(socket.id);
    this.clearCleanupTimer(room);

    const player = this.createPlayerObject({
      id: cleanPlayerId,
      socketId: socket.id,
      name: cleanName,
      avatar: cleanAvatar,
      isHost: room.players.length === 0,
    });

    room.players.push(player);
    this.socketIndex.set(socket.id, { code: room.code, playerId: player.id });
    socket.join(room.code);

    this.pushSystemMessage(room, `${player.name} joined the room.`);
    this.broadcastState(room);

    return { ok: true, code: room.code, playerId: player.id, rejoined: false, state: this.buildStateForPlayer(room, player) };
  }

  restorePlayer(room, player, socket, cleanName, cleanAvatar) {
    // If another live socket was mapped to this player (e.g. duplicate tab), disconnect old mapping cleanly
    if (player.socketId && player.socketId !== socket.id) {
      const oldSock = this.io.sockets.sockets.get(player.socketId);
      if (oldSock) {
        this.socketIndex.delete(player.socketId);
        oldSock.leave(room.code);
        oldSock.emit('session:replaced', { message: 'You rejoined this match from another window.' });
      }
    }

    this.detachSocketOnly(socket.id);
    this.clearCleanupTimer(room);
    this.clearGraceTimer(player);

    const wasDisconnected = !player.connected;
    player.socketId = socket.id;
    player.connected = true;
    player.reconnecting = false;
    player.graceEndsAt = null;
    player.disconnectedAt = null;

    if (room.phase === 'lobby') {
      if (cleanName) player.name = cleanName;
      if (cleanAvatar) player.avatar = cleanAvatar;
    }

    // Ensure room has a connected host if somehow none
    this.ensureHost(room);

    this.socketIndex.set(socket.id, { code: room.code, playerId: player.id });
    socket.join(room.code);

    // If it's currently this player's turn and they reconnected during short auto-call window, give them fresh 15s
    if (room.phase === 'playing') {
      const active = room.players[room.turnIndex];
      if (active && active.id === player.id && wasDisconnected) {
        this.scheduleTurnTimer(room, TURN_DURATION_MS);
      }
    }

    if (wasDisconnected) {
      this.pushSystemMessage(room, `${player.name} reconnected.`);
    }

    this.broadcastState(room);
    return { ok: true, code: room.code, playerId: player.id, rejoined: true, state: this.buildStateForPlayer(room, player) };
  }

  createPlayerObject({ id, socketId, name, avatar, isHost }) {
    return {
      id,
      socketId,
      name,
      avatar,
      isHost: Boolean(isHost),
      connected: true,
      reconnecting: false,
      disconnectedAt: null,
      graceEndsAt: null,
      graceTimer: null,
      board: new Array(25).fill(null),
      ready: false,
      rematchReady: false,
      completedLines: [],
    };
  }

  getContext(socketId) {
    const meta = this.socketIndex.get(socketId);
    if (!meta) return null;
    const room = this.rooms.get(meta.code);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return { room, player };
  }

  detachSocketOnly(socketId) {
    const meta = this.socketIndex.get(socketId);
    if (!meta) return;
    this.socketIndex.delete(socketId);
    const sock = this.io.sockets.sockets.get(socketId);
    if (sock) sock.leave(meta.code);
  }

  leaveRoom(socket) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: true };
    const { room, player } = ctx;

    this.socketIndex.delete(socket.id);
    socket.leave(room.code);
    this.clearGraceTimer(player);

    const idx = room.players.findIndex((p) => p.id === player.id);
    if (idx === -1) return { ok: true };

    if (room.phase === 'lobby') {
      room.players.splice(idx, 1);
      this.pushSystemMessage(room, `${player.name} left the room.`);
      if (room.players.length === 0) {
        this.destroyRoom(room.code);
        return { ok: true };
      }
      this.ensureHost(room);
      this.broadcastState(room);
      return { ok: true };
    }

    // In active/finished match: remove player cleanly
    const wasTurn = room.phase === 'playing' && room.players[room.turnIndex]?.id === player.id;
    const removedName = player.name;
    room.players.splice(idx, 1);
    this.pushSystemMessage(room, `${removedName} left the match.`);

    if (room.players.length === 0) {
      this.destroyRoom(room.code);
      return { ok: true };
    }

    this.ensureHost(room);

    if (room.phase === 'setup') {
      // If all remaining players are ready and >=2 remain, start
      if (room.players.length < MIN_PLAYERS) {
        this.clearSetupTimer(room);
        this.resetToLobby(room);
        this.pushSystemMessage(room, 'Returned to lobby — waiting for at least 2 players.');
      } else if (room.players.every((p) => p.ready)) {
        this.startPlayingPhase(room);
      }
    } else if (room.phase === 'playing') {
      if (room.players.length < MIN_PLAYERS) {
        this.clearTurnTimer(room);
        room.phase = 'finished';
        room.winnerIds = room.players.map((p) => p.id);
        this.pushSystemMessage(room, `${room.players[0].name} wins — all other players left.`);
      } else {
        if (idx < room.turnIndex) {
          room.turnIndex -= 1;
        }
        if (room.turnIndex >= room.players.length) {
          room.turnIndex = 0;
        }
        if (wasTurn) {
          const active = room.players[room.turnIndex];
          this.scheduleTurnTimer(room, active.connected ? TURN_DURATION_MS : DISCONNECT_AUTO_CALL_MS);
        }
      }
    } else if (room.phase === 'finished') {
      this.maybeStartRematch(room);
    }

    this.checkAllDisconnected(room);
    this.broadcastState(room);
    return { ok: true };
  }

  handleDisconnect(socket) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return;
    const { room, player } = ctx;

    // Ignore stale socket disconnects if player already reconnected on a newer socket
    if (player.socketId !== socket.id) {
      this.socketIndex.delete(socket.id);
      return;
    }

    this.socketIndex.delete(socket.id);
    player.connected = false;
    player.reconnecting = true;
    player.disconnectedAt = Date.now();
    player.graceEndsAt = Date.now() + DISCONNECT_GRACE_MS;

    this.clearGraceTimer(player);
    player.graceTimer = setTimeout(() => {
      this.onGraceExpired(room.code, player.id);
    }, DISCONNECT_GRACE_MS);

    if (room.phase === 'playing') {
      const active = room.players[room.turnIndex];
      if (active && active.id === player.id) {
        const remaining = room.turnEndsAt ? room.turnEndsAt - Date.now() : DISCONNECT_AUTO_CALL_MS;
        if (remaining > DISCONNECT_AUTO_CALL_MS) {
          this.scheduleTurnTimer(room, DISCONNECT_AUTO_CALL_MS);
        }
      }
    }

    this.pushSystemMessage(room, `${player.name} lost connection — reconnecting...`);
    this.checkAllDisconnected(room);
    this.broadcastState(room);
  }

  onGraceExpired(code, playerId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const player = room.players.find((p) => p.id === playerId);
    if (!player || player.connected) return;

    player.graceTimer = null;
    player.reconnecting = false;
    player.graceEndsAt = null;

    if (room.phase === 'lobby') {
      // Remove abandoned lobby seats after grace window
      const idx = room.players.findIndex((p) => p.id === playerId);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        this.pushSystemMessage(room, `${player.name} disconnected and left the lobby.`);
      }
      if (room.players.length === 0) {
        this.destroyRoom(room.code);
        return;
      }
      this.ensureHost(room);
      this.checkAllDisconnected(room);
      this.broadcastState(room);
      return;
    }

    // During setup / playing / finished: keep seat reserved so they can rejoin via Room Code!
    this.ensureHost(room);
    if (room.phase === 'finished') {
      this.maybeStartRematch(room);
    }
    this.checkAllDisconnected(room);
    this.broadcastState(room);
  }

  checkAllDisconnected(room) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected) {
      if (!room.cleanupTimer) {
        const delay = room.phase === 'lobby' ? DISCONNECT_GRACE_MS + 5_000 : EMPTY_ROOM_TTL_MS;
        room.cleanupTimer = setTimeout(() => {
          const current = this.rooms.get(room.code);
          if (current && !current.players.some((p) => p.connected)) {
            this.destroyRoom(room.code);
          }
        }, delay);
      }
    } else {
      this.clearCleanupTimer(room);
    }
  }

  ensureHost(room) {
    if (room.players.length === 0) return;
    const currentHost = room.players.find((p) => p.isHost);
    if (currentHost && currentHost.connected) return;

    // Prefer promoting a connected player if the host disconnected
    const nextConnected = room.players.find((p) => p.connected);
    if (nextConnected) {
      for (const p of room.players) p.isHost = p.id === nextConnected.id;
    } else if (!currentHost) {
      room.players[0].isHost = true;
    }
  }

  startGame(socket) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, error: 'Only the host can start the game.' };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'The game has already started.' };
    }
    if (room.players.length < MIN_PLAYERS) {
      return { ok: false, error: `Need at least ${MIN_PLAYERS} players to start.` };
    }

    this.enterSetupPhase(room);
    return { ok: true };
  }

  enterSetupPhase(room) {
    this.clearSetupTimer(room);
    this.clearTurnTimer(room);

    room.phase = 'setup';
    room.calledNumbers = [];
    room.calledSet = new Set();
    room.lastCalled = null;
    room.winnerIds = [];
    room.turnIndex = 0;
    room.setupEndsAt = Date.now() + SETUP_DURATION_MS;
    room.turnEndsAt = null;

    for (const p of room.players) {
      p.board = new Array(25).fill(null);
      p.ready = false;
      p.rematchReady = false;
      p.completedLines = [];
    }

    room.setupTimer = setTimeout(() => {
      this.onSetupTimeout(room.code);
    }, SETUP_DURATION_MS);

    this.pushSystemMessage(room, `Round ${room.roundNumber}: Arrange your 5×5 board (30s).`);
    this.broadcastState(room);
  }

  resetToLobby(room) {
    this.clearSetupTimer(room);
    this.clearTurnTimer(room);
    room.phase = 'lobby';
    room.calledNumbers = [];
    room.calledSet = new Set();
    room.lastCalled = null;
    room.winnerIds = [];
    room.setupEndsAt = null;
    room.turnEndsAt = null;
    for (const p of room.players) {
      p.board = new Array(25).fill(null);
      p.ready = false;
      p.rematchReady = false;
      p.completedLines = [];
    }
  }

  updateBoardDraft(socket, board) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.phase !== 'setup' || player.ready) return;
    if (!Array.isArray(board) || board.length !== 25) return;

    const sanitized = new Array(25).fill(null);
    const seen = new Set();
    for (let i = 0; i < 25; i++) {
      const v = board[i];
      if (Number.isInteger(v) && v >= 1 && v <= 25 && !seen.has(v)) {
        sanitized[i] = v;
        seen.add(v);
      }
    }
    player.board = sanitized;
  }

  submitReady(socket, board) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.phase !== 'setup') {
      return { ok: false, error: 'Not currently in board setup.' };
    }
    if (player.ready) {
      return { ok: true };
    }
    if (!isValidBoard(board)) {
      return { ok: false, error: 'Place every number from 1 to 25 once before locking in.' };
    }

    player.board = board.slice();
    player.ready = true;
    this.pushSystemMessage(room, `${player.name} is ready!`);

    // Wait for all players (if any disconnected player isn't ready, wait for 30s timer to auto-fill them)
    if (room.players.every((p) => p.ready)) {
      this.startPlayingPhase(room);
    } else {
      this.broadcastState(room);
    }
    return { ok: true };
  }

  onSetupTimeout(code) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'setup') return;
    room.setupTimer = null;

    let autoFilledCount = 0;
    for (const p of room.players) {
      if (!p.ready || !isValidBoard(p.board)) {
        p.board = fillPartialBoard(p.board);
        p.ready = true;
        autoFilledCount += 1;
      }
    }

    if (autoFilledCount > 0) {
      this.pushSystemMessage(room, 'Time up! Unfinished boards were auto-filled.');
    }
    this.startPlayingPhase(room);
  }

  startPlayingPhase(room) {
    this.clearSetupTimer(room);
    room.phase = 'playing';
    room.setupEndsAt = null;
    room.calledNumbers = [];
    room.calledSet = new Set();
    room.lastCalled = null;
    room.winnerIds = [];
    room.turnIndex = 0;

    for (const p of room.players) {
      if (!isValidBoard(p.board)) {
        p.board = fillPartialBoard(p.board);
      }
      p.completedLines = [];
    }

    const first = room.players[room.turnIndex];
    this.pushSystemMessage(room, `Match started! ${first.name} calls first.`);
    this.scheduleTurnTimer(room, first.connected ? TURN_DURATION_MS : DISCONNECT_AUTO_CALL_MS);
    this.broadcastState(room);
  }

  scheduleTurnTimer(room, durationMs) {
    this.clearTurnTimer(room);
    room.turnEndsAt = Date.now() + durationMs;
    const expectedSeq = room.callSeq;
    const expectedTurn = room.turnIndex;

    room.turnTimer = setTimeout(() => {
      const current = this.rooms.get(room.code);
      if (!current || current.phase !== 'playing') return;
      if (current.callSeq !== expectedSeq || current.turnIndex !== expectedTurn) return;
      this.autoCallNumber(current);
    }, durationMs);
  }

  callNumber(socket, number) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.phase !== 'playing') {
      return { ok: false, error: 'The match is not active.' };
    }

    const active = room.players[room.turnIndex];
    if (!active || active.id !== player.id) {
      return { ok: false, error: 'Wait for your turn to call a number.' };
    }

    const num = Number(number);
    if (!Number.isInteger(num) || num < 1 || num > 25) {
      return { ok: false, error: 'Choose a number from 1 to 25.' };
    }
    if (room.calledSet.has(num)) {
      return { ok: false, error: `${num} has already been called.` };
    }

    this.applyCalledNumber(room, active, num, false);
    return { ok: true };
  }

  autoCallNumber(room) {
    const available = [];
    for (let n = 1; n <= 25; n++) {
      if (!room.calledSet.has(n)) available.push(n);
    }
    if (available.length === 0) {
      this.finishWithFallback(room);
      return;
    }
    const chosen = available[crypto.randomInt(0, available.length)];
    const active = room.players[room.turnIndex];
    this.applyCalledNumber(room, active, chosen, true);
  }

  applyCalledNumber(room, activePlayer, number, isAuto) {
    this.clearTurnTimer(room);

    room.calledNumbers.push(number);
    room.calledSet.add(number);
    room.callSeq += 1;
    room.lastCalled = {
      number,
      byPlayerId: activePlayer.id,
      byName: activePlayer.name,
      auto: Boolean(isAuto),
      seq: room.callSeq,
    };

    if (isAuto) {
      this.pushSystemMessage(room, `Auto-called ${number} for ${activePlayer.name}.`);
    }

    // Recalculate all 12 lines across every player's board
    const winners = [];
    for (const p of room.players) {
      p.completedLines = computeCompletedLines(p.board, room.calledSet);
      if (p.completedLines.length >= 5) {
        winners.push(p);
      }
    }

    if (winners.length > 0) {
      room.phase = 'finished';
      room.turnEndsAt = null;
      room.winnerIds = winners.map((w) => w.id);
      for (const p of room.players) p.rematchReady = false;

      if (winners.length === 1) {
        this.pushSystemMessage(room, `BINGO! ${winners[0].name} wins the match!`);
      } else {
        const names = winners.map((w) => w.name).join(' & ');
        this.pushSystemMessage(room, `CO-WINNERS! ${names} hit BINGO together!`);
      }

      this.broadcastState(room);
      return;
    }

    // Guard if all 25 called with no winner (mathematically impossible for 5x5, but safe)
    if (room.calledNumbers.length >= 25) {
      this.finishWithFallback(room);
      return;
    }

    // Sequential turn rotation
    room.turnIndex = (room.turnIndex + 1) % room.players.length;
    const nextPlayer = room.players[room.turnIndex];
    this.scheduleTurnTimer(
      room,
      nextPlayer.connected ? TURN_DURATION_MS : DISCONNECT_AUTO_CALL_MS
    );

    this.broadcastState(room);
  }

  finishWithFallback(room) {
    this.clearTurnTimer(room);
    room.phase = 'finished';
    room.turnEndsAt = null;
    const maxLines = Math.max(...room.players.map((p) => p.completedLines.length));
    room.winnerIds = room.players
      .filter((p) => p.completedLines.length === maxLines)
      .map((p) => p.id);
    for (const p of room.players) p.rematchReady = false;
    this.broadcastState(room);
  }

  requestRematch(socket) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.phase !== 'finished') {
      return { ok: false, error: 'Match is not finished yet.' };
    }

    player.rematchReady = !player.rematchReady;
    this.pushSystemMessage(
      room,
      player.rematchReady
        ? `${player.name} is ready for a rematch.`
        : `${player.name} cancelled rematch ready.`
    );

    if (!this.maybeStartRematch(room)) {
      this.broadcastState(room);
    }
    return { ok: true, rematchReady: player.rematchReady };
  }

  maybeStartRematch(room) {
    if (room.phase !== 'finished') return false;
    const connectedPlayers = room.players.filter((p) => p.connected);
    if (connectedPlayers.length < MIN_PLAYERS) return false;
    const allConnectedReady = connectedPlayers.every((p) => p.rematchReady);
    if (!allConnectedReady) return false;

    // Remove permanently disconnected players when starting a fresh rematch
    const dropped = room.players.filter((p) => !p.connected);
    if (dropped.length > 0) {
      room.players = connectedPlayers;
      for (const d of dropped) {
        this.clearGraceTimer(d);
        this.pushSystemMessage(room, `${d.name} was offline and didn't join the rematch.`);
      }
      this.ensureHost(room);
    }

    room.roundNumber += 1;
    this.enterSetupPhase(room);
    return true;
  }

  sendChat(socket, rawText) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return { ok: false };
    const { room, player } = ctx;

    if (typeof rawText !== 'string') return { ok: false };
    const text = rawText.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LEN);
    if (!text) return { ok: false };

    const message = {
      id: crypto.randomUUID(),
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      text,
      timestamp: Date.now(),
      system: false,
    };

    room.chat.push(message);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.shift();
    }

    this.io.to(room.code).emit('chat:message', message);
    return { ok: true };
  }

  sendReaction(socket, emoji) {
    const ctx = this.getContext(socket.id);
    if (!ctx) return;
    const { room, player } = ctx;

    if (typeof emoji !== 'string' || !ALLOWED_REACTIONS.has(emoji)) return;

    this.io.to(room.code).emit('room:reaction', {
      id: crypto.randomUUID(),
      playerId: player.id,
      name: player.name,
      emoji,
      timestamp: Date.now(),
    });
  }

  pushSystemMessage(room, text) {
    const message = {
      id: crypto.randomUUID(),
      playerId: null,
      name: 'System',
      avatar: null,
      text,
      timestamp: Date.now(),
      system: true,
    };
    room.chat.push(message);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.shift();
    }
    this.io.to(room.code).emit('chat:message', message);
  }

  // Strict privacy: never leak opponents' boards, completedLines, or line counts before 'finished'
  buildStateForPlayer(room, viewer) {
    const activePlayer = room.phase === 'playing' ? room.players[room.turnIndex] : null;
    const players = room.players.map((p) => {
      const publicInfo = {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isHost: p.isHost,
        connected: p.connected,
        reconnecting: p.reconnecting,
        graceEndsAt: p.graceEndsAt,
        ready: room.phase === 'setup' ? p.ready : undefined,
        rematchReady: room.phase === 'finished' ? p.rematchReady : undefined,
      };
      return publicInfo;
    });

    const state = {
      code: room.code,
      phase: room.phase,
      roundNumber: room.roundNumber,
      minPlayers: MIN_PLAYERS,
      maxPlayers: MAX_PLAYERS,
      serverNow: Date.now(),
      setupEndsAt: room.phase === 'setup' ? room.setupEndsAt : null,
      turnEndsAt: room.phase === 'playing' ? room.turnEndsAt : null,
      turnPlayerId: activePlayer ? activePlayer.id : null,
      calledNumbers: room.calledNumbers.slice(),
      lastCalled: room.lastCalled ? { ...room.lastCalled } : null,
      players,
      me: {
        id: viewer.id,
        name: viewer.name,
        avatar: viewer.avatar,
        isHost: viewer.isHost,
        ready: viewer.ready,
        rematchReady: viewer.rematchReady,
        board: viewer.board.slice(),
        completedLines: viewer.completedLines.map((l) => ({
          id: l.id,
          type: l.type,
          index: l.index,
          cells: l.cells.slice(),
        })),
        lineCount: viewer.completedLines.length,
      },
      chat: room.chat.slice(),
    };

    if (room.phase === 'finished') {
      state.winnerIds = room.winnerIds.slice();
      state.finalBoards = room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        board: p.board.slice(),
        completedLines: p.completedLines.map((l) => ({
          id: l.id,
          type: l.type,
          index: l.index,
          cells: l.cells.slice(),
        })),
        lineCount: p.completedLines.length,
        isWinner: room.winnerIds.includes(p.id),
      }));
    }

    return state;
  }

  broadcastState(room) {
    for (const player of room.players) {
      if (player.connected && player.socketId) {
        const sock = this.io.sockets.sockets.get(player.socketId);
        if (sock) {
          sock.emit('room:state', this.buildStateForPlayer(room, player));
        }
      }
    }
  }

  clearSetupTimer(room) {
    if (room.setupTimer) {
      clearTimeout(room.setupTimer);
      room.setupTimer = null;
    }
  }

  clearTurnTimer(room) {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
  }

  clearCleanupTimer(room) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  clearGraceTimer(player) {
    if (player.graceTimer) {
      clearTimeout(player.graceTimer);
      player.graceTimer = null;
    }
  }

  destroyRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    this.clearSetupTimer(room);
    this.clearTurnTimer(room);
    this.clearCleanupTimer(room);
    for (const p of room.players) {
      this.clearGraceTimer(p);
      if (p.socketId) {
        this.socketIndex.delete(p.socketId);
      }
    }
    this.rooms.delete(code);
  }
}

module.exports = { GameManager, MIN_PLAYERS, MAX_PLAYERS, ALLOWED_AVATARS, ALLOWED_REACTIONS };
