'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { GameManager } = require('./src/gameManager');

const app = express();
const server = http.createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN || '*';
const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ['GET', 'POST'],
  },
  pingInterval: 10_000,
  pingTimeout: 8_000,
});

const gameManager = new GameManager(io);

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: gameManager.rooms.size });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

io.on('connection', (socket) => {
  socket.on('room:check', (payload = {}, ack) => {
    const res = gameManager.checkSession(payload);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('room:create', (payload = {}, ack) => {
    const res = gameManager.createRoom({
      socket,
      playerId: payload.playerId,
      name: payload.name,
      avatar: payload.avatar,
    });
    if (typeof ack === 'function') ack(res);
  });

  socket.on('room:join', (payload = {}, ack) => {
    const res = gameManager.joinRoom({
      socket,
      code: payload.code,
      playerId: payload.playerId,
      name: payload.name,
      avatar: payload.avatar,
    });
    if (typeof ack === 'function') ack(res);
  });

  socket.on('room:leave', (_payload, ack) => {
    const res = gameManager.leaveRoom(socket);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('game:start', (_payload, ack) => {
    const res = gameManager.startGame(socket);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('setup:draft', (payload = {}) => {
    gameManager.updateBoardDraft(socket, payload.board);
  });

  socket.on('setup:ready', (payload = {}, ack) => {
    const res = gameManager.submitReady(socket, payload.board);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('game:call', (payload = {}, ack) => {
    const res = gameManager.callNumber(socket, payload.number);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('game:rematch', (_payload, ack) => {
    const res = gameManager.requestRematch(socket);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('chat:send', (payload = {}, ack) => {
    const res = gameManager.sendChat(socket, payload.text);
    if (typeof ack === 'function') ack(res);
  });

  socket.on('room:reaction', (payload = {}) => {
    gameManager.sendReaction(socket, payload.emoji);
  });

  socket.on('disconnect', () => {
    gameManager.handleDisconnect(socket);
  });
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

server.listen(PORT, HOST, () => {
  console.log(`Neon Royale Bingo running at http://localhost:${PORT}`);
});
