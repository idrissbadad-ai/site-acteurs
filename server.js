// Petit serveur HTTP sans dépendance : sert le jeu (public/), la logique (src/) et Three.js.
// Render fournit le port dans la variable d'environnement PORT.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager, snapshot } from './src/rooms.js';

const root = path.dirname(fileURLToPath(import.meta.url));

const ROUTES = [
  { prefix: '/vendor/three/', dir: path.join(root, 'node_modules', 'three', 'build') },
  { prefix: '/vendor/three-addons/', dir: path.join(root, 'node_modules', 'three', 'examples', 'jsm') },
  { prefix: '/src/', dir: path.join(root, 'src') },
  { prefix: '/', dir: path.join(root, 'public') },
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
};

export function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  for (const { prefix, dir } of ROUTES) {
    if (!clean.startsWith(prefix)) continue;
    let rel = clean.slice(prefix.length);
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(dir, rel));
    if (!file.startsWith(dir + path.sep)) return null; // bloque les « ../ »
    return file;
  }
  return null;
}

// Multijoueur : WebSocket sur /ws. Le serveur fait tourner la partie (même logique que le solo)
// et envoie l'état à tous les joueurs du salon 30 fois par seconde.
export function attachMultiplayer(server, { tickRate = 30 } = {}) {
  const rooms = new RoomManager();
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  const sockets = new Map(); // id joueur -> socket

  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const toRoom = (room, msg) => {
    const data = JSON.stringify(msg);
    for (const p of room.players) { const ws = sockets.get(p.id); if (ws?.readyState === 1) ws.send(data); }
  };
  const lobby = (room) => toRoom(room, { t: 'lobby', room: rooms.lobbyView(room) });

  wss.on('connection', (ws) => {
    let me = null;
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return send(ws, { t: 'error', message: 'Message illisible.' }); }
      try {
        if (msg.t === 'create' && !me) {
          const { room, player } = rooms.create(msg.name, msg);
          me = player.id; sockets.set(me, ws);
          send(ws, { t: 'joined', you: me, room: rooms.lobbyView(room) });
        } else if (msg.t === 'join' && !me) {
          const { room, player } = rooms.join(msg.code, msg.name, msg);
          me = player.id; sockets.set(me, ws);
          send(ws, { t: 'joined', you: me, room: rooms.lobbyView(room) });
          lobby(room);
        } else if (msg.t === 'bots' && me) {
          lobby(rooms.setBots(me, msg.bots));
        } else if (msg.t === 'start' && me) {
          // Pendant les tests automatiques seulement, on peut fixer le hasard pour une partie reproductible
          const seed = process.env.VITEST && Number.isFinite(msg.seed) ? msg.seed : undefined;
          const room = rooms.start(me, seed === undefined ? {} : { seed });
          toRoom(room, { t: 'start', room: rooms.lobbyView(room), state: snapshot(room.game) });
        } else if (msg.t === 'input' && me) {
          rooms.input(me, msg);
        } else if (msg.t === 'leave' && me) {
          const room = rooms.leave(me); sockets.delete(me); me = null;
          if (room) lobby(room);
        }
      } catch (err) {
        send(ws, { t: 'error', message: err.message });
      }
    });
    ws.on('close', () => {
      if (!me) return;
      sockets.delete(me);
      const room = rooms.leave(me);
      if (room) lobby(room);
    });
  });

  const dt = 1 / tickRate;
  const timer = setInterval(() => {
    for (const room of rooms.tick(dt)) {
      toRoom(room, { t: 'state', state: snapshot(room.game) });
      if (room.status === 'lobby') lobby(room); // partie finie : retour au salon
    }
  }, 1000 * dt);
  // Fermer le serveur coupe aussi les connexions multijoueur (sinon il attendrait indéfiniment)
  const closeHttp = server.close.bind(server);
  server.close = (cb) => {
    clearInterval(timer);
    for (const c of wss.clients) c.terminate();
    wss.close();
    return closeHttp(cb);
  };
  return { rooms, wss };
}

export function createServer() {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end('ok');
    }
    const file = resolveFile(req.url);
    if (!file) {
      res.writeHead(403);
      return res.end('Interdit');
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Introuvable');
    }
  });
  attachMultiplayer(server);
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(`Touche touche 3D sur http://localhost:${port}`));
}
