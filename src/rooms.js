// Salons multijoueur : création, connexion avec un code, lancement, commandes des joueurs, état envoyé.
// Aucune dépendance réseau ici (le serveur WebSocket est dans server.js) : tout est testable.
import { createGame, step, PROFILES } from './logic.js';

export const LIMITS = Object.freeze({
  maxHumans: 6,
  maxTotal: 8,      // joueurs + bots
  minTotal: 2,
  codeLength: 4,
  nameMin: 2,
  nameMax: 16,
});

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O (confondus avec 1 et 0)

// Nettoie un pseudo : pas de balises ni de caractères de contrôle, espaces réduits, longueur bornée.
export function sanitizeName(raw) {
  const s = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.nameMax);
  if (s.length < LIMITS.nameMin) throw new Error(`Choisis un pseudo de ${LIMITS.nameMin} à ${LIMITS.nameMax} caractères.`);
  return s;
}

export function normalizeCode(raw) {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, LIMITS.codeLength);
}

function cleanPrefs(prefs = {}) {
  return {
    profile: PROFILES[prefs.profile] ? prefs.profile : 'rapide',
    skin: typeof prefs.skin === 'string' ? prefs.skin.slice(0, 24) : undefined,
    stats: { wins: Math.max(0, Math.min(1000, Number(prefs.wins) || 0)) },
  };
}

// Les actions ponctuelles (saut, techniques) sont gardées jusqu'au prochain pas de simulation.
const ACTIONS = ['jump', 'move', 'special', 'slide'];

export class RoomManager {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.rooms = new Map();    // code -> salon
    this.players = new Map();  // id joueur -> code du salon
    this.nextId = 1;
  }

  newCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < LIMITS.codeLength; i++) c += CODE_LETTERS[Math.floor(this.rng() * CODE_LETTERS.length)];
      if (!this.rooms.has(c)) return c;
    }
    throw new Error('Trop de salons ouverts, réessaie plus tard.');
  }

  addPlayer(room, name, prefs) {
    const p = { id: `p${this.nextId++}`, name: sanitizeName(name), ...cleanPrefs(prefs) };
    room.players.push(p);
    this.players.set(p.id, room.code);
    return p;
  }

  create(name, prefs) {
    sanitizeName(name); // vérifie avant de créer le salon
    const code = this.newCode();
    const room = { code, hostId: null, players: [], bots: 3, game: null, inputs: {}, status: 'lobby' };
    this.rooms.set(code, room);
    const player = this.addPlayer(room, name, prefs);
    room.hostId = player.id;
    return { room, player };
  }

  join(rawCode, name, prefs) {
    const code = normalizeCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) throw new Error(`Aucun salon avec le code ${code || '(vide)'}.`);
    if (room.status === 'playing') throw new Error('La partie de ce salon a déjà commencé. Attends la fin.');
    if (room.players.length >= LIMITS.maxHumans) throw new Error('Ce salon est complet.');
    const clean = sanitizeName(name);
    if (room.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) throw new Error('Ce pseudo est déjà pris dans ce salon.');
    const player = this.addPlayer(room, clean, prefs);
    return { room, player };
  }

  roomOf(playerId) {
    return this.rooms.get(this.players.get(playerId)) ?? null;
  }

  // Un joueur part : il est remplacé par un bot si la partie est en cours. Renvoie le salon (ou null s'il est fermé).
  leave(playerId) {
    const room = this.roomOf(playerId);
    this.players.delete(playerId);
    if (!room) return null;
    room.players = room.players.filter((p) => p.id !== playerId);
    delete room.inputs[playerId];
    if (room.game) {
      const e = room.game.entities.find((x) => x.id === playerId);
      if (e) { e.human = false; e.name = `${e.name} (bot)`; }
    }
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return null;
    }
    if (room.hostId === playerId) room.hostId = room.players[0].id;
    return room;
  }

  setBots(playerId, bots) {
    const room = this.roomOf(playerId);
    if (!room || room.hostId !== playerId) throw new Error('Seul l\'hôte peut changer le nombre de bots.');
    room.bots = Math.max(0, Math.min(LIMITS.maxTotal - room.players.length, Math.floor(Number(bots) || 0)));
    return room;
  }

  start(playerId, { seed = Date.now(), duration } = {}) {
    const room = this.roomOf(playerId);
    if (!room) throw new Error('Tu n\'es dans aucun salon.');
    if (room.hostId !== playerId) throw new Error('Seul l\'hôte peut lancer la partie.');
    if (room.status === 'playing') throw new Error('La partie est déjà lancée.');
    const bots = Math.max(0, Math.min(room.bots, LIMITS.maxTotal - room.players.length));
    if (room.players.length + bots < LIMITS.minTotal) throw new Error('Il faut au moins 2 participants (ajoute un bot ou attends un ami).');
    room.game = createGame({
      bots,
      seed,
      duration,
      humans: room.players.map((p) => ({ id: p.id, name: p.name, profile: p.profile, skin: p.skin, stats: p.stats })),
    });
    room.inputs = {};
    room.status = 'playing';
    return room;
  }

  input(playerId, raw = {}) {
    const room = this.roomOf(playerId);
    if (!room || room.status !== 'playing') return;
    const prev = room.inputs[playerId] ?? {};
    const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
    const next = { x: num(raw.x, 1), z: num(raw.z, 1) };
    if (Number.isFinite(raw.facing)) next.facing = raw.facing;
    for (const a of ACTIONS) next[a] = Boolean(prev[a] || raw[a]); // une action n'est jamais perdue entre deux pas
    room.inputs[playerId] = next;
  }

  // Avance toutes les parties. Renvoie la liste des salons dont l'état a changé.
  tick(dt) {
    const changed = [];
    for (const room of this.rooms.values()) {
      if (room.status !== 'playing') continue;
      step(room.game, { byId: room.inputs }, dt);
      for (const inp of Object.values(room.inputs)) for (const a of ACTIONS) inp[a] = false;
      if (room.game.over) room.status = 'lobby'; // on revient au salon, prêt à relancer
      changed.push(room);
    }
    return changed;
  }

  lobbyView(room) {
    return {
      code: room.code,
      hostId: room.hostId,
      bots: room.bots,
      status: room.status,
      players: room.players.map((p) => ({ id: p.id, name: p.name, profile: p.profile, skin: p.skin })),
    };
  }
}

const r2 = (n) => Math.round(n * 100) / 100;

// État compact envoyé aux joueurs (≈ 20 à 30 fois par seconde).
export function snapshot(game) {
  return {
    itId: game.itId,
    timeLeft: r2(game.timeLeft),
    duration: game.duration,
    cooldown: r2(game.cooldown),
    scores: Object.fromEntries(Object.entries(game.scores).map(([k, v]) => [k, r2(v)])),
    tags: game.tags,
    over: game.over,
    winnerId: game.winnerId,
    traps: game.traps.map((t) => ({ id: t.id, owner: t.owner, pos: { x: r2(t.pos.x), z: r2(t.pos.z) } })),
    events: game.events,
    entities: game.entities.map((e) => ({
      id: e.id, name: e.name, human: e.human, profile: e.profile, skin: e.skin,
      pos: { x: r2(e.pos.x), z: r2(e.pos.z) }, y: r2(e.y), vy: r2(e.vy), facing: r2(e.facing), radius: e.radius,
      cd: { move: r2(e.cd.move), special: r2(e.cd.special) },
      boostTimer: r2(e.boostTimer), slowTimer: r2(e.slowTimer), slideTimer: r2(e.slideTimer), slideCd: r2(e.slideCd),
      slideDir: { x: r2(e.slideDir.x), z: r2(e.slideDir.z) },
    })),
  };
}
