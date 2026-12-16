import { describe, it, expect } from 'vitest';
import { RoomManager, sanitizeName, normalizeCode, snapshot, LIMITS } from '../src/rooms.js';
import { createRng } from '../src/logic.js';

const mgr = () => new RoomManager({ rng: createRng(5) });

describe('Connexion et salons multijoueur', () => {
  it('R01 pseudo : nettoyé, 2 à 16 caractères, sans balises', () => {
    expect(sanitizeName('  Léa   la  rapide ')).toBe('Léa la rapide');
    expect(sanitizeName('<b>Max</b>')).toBe('bMax/b');
    expect(sanitizeName('x'.repeat(30))).toHaveLength(LIMITS.nameMax);
    expect(() => sanitizeName(' a ')).toThrow(/pseudo/);
    expect(() => sanitizeName(null)).toThrow();
  });
  it('R02 créer un salon donne un code de 4 lettres et fait de toi l\'hôte', () => {
    const m = mgr();
    const { room, player } = m.create('Alice', { profile: 'sauteur', skin: 'grenouille' });
    expect(room.code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(room.hostId).toBe(player.id);
    expect(player.profile).toBe('sauteur');
  });
  it('R03 rejoindre avec le code (majuscules ou minuscules)', () => {
    const m = mgr();
    const { room } = m.create('Alice');
    const { player } = m.join(room.code.toLowerCase(), 'Bob');
    expect(room.players.map((p) => p.name)).toEqual(['Alice', 'Bob']);
    expect(m.roomOf(player.id)).toBe(room);
    expect(normalizeCode(' ab-cd9 ')).toBe('ABCD');
  });
  it('R04 refus clairs : code inconnu, salon complet, pseudo déjà pris, partie en cours', () => {
    const m = mgr();
    const { room, player } = m.create('Alice');
    expect(() => m.join('ZZZZ', 'Bob')).toThrow(/Aucun salon/);
    expect(() => m.join(room.code, 'alice')).toThrow(/déjà pris/);
    for (let i = 2; i <= LIMITS.maxHumans; i++) m.join(room.code, `Joueur${i}`);
    expect(() => m.join(room.code, 'Trop')).toThrow(/complet/);
    const m2 = mgr();
    const r2 = m2.create('Alice');
    m2.start(r2.player.id);
    expect(() => m2.join(r2.room.code, 'Bob')).toThrow(/commencé/);
    expect(player).toBeDefined();
  });
  it('R05 seul l\'hôte lance la partie et règle les bots', () => {
    const m = mgr();
    const { room, player: host } = m.create('Alice');
    const { player: bob } = m.join(room.code, 'Bob');
    expect(() => m.start(bob.id)).toThrow(/hôte/);
    expect(() => m.setBots(bob.id, 2)).toThrow(/hôte/);
    m.setBots(host.id, 99);
    expect(room.bots).toBe(LIMITS.maxTotal - 2);
    m.setBots(host.id, 1);
    m.start(host.id, { seed: 3 });
    expect(room.status).toBe('playing');
    expect(room.game.entities.map((e) => e.name)).toEqual(['Alice', 'Bob', 'Bot 1']);
    expect(room.game.entities.filter((e) => e.human)).toHaveLength(2);
  });
  it('R06 il faut au moins 2 participants', () => {
    const m = mgr();
    const { player } = m.create('Alice');
    m.setBots(player.id, 0);
    expect(() => m.start(player.id)).toThrow(/au moins 2/);
  });
  it('R07 les commandes de chaque joueur font bouger son personnage, et une action n\'est jamais perdue', () => {
    const m = mgr();
    const { room, player: a } = m.create('Alice');
    const { player: b } = m.join(room.code, 'Bob');
    m.setBots(a.id, 0);
    m.start(a.id, { seed: 2 });
    room.game.cooldown = 0;
    const ea = room.game.entities.find((e) => e.id === a.id);
    const eb = room.game.entities.find((e) => e.id === b.id);
    const pa = { ...ea.pos };
    const pb = { ...eb.pos };
    m.input(a.id, { x: 1, z: 0, jump: true });
    m.input(a.id, { x: 1, z: 0 });            // le saut demandé juste avant est gardé
    m.input(b.id, { x: 0, z: 0 });
    m.tick(1 / 30);
    expect(ea.pos.x).toBeGreaterThan(pa.x);
    expect(ea.vy).toBeGreaterThan(0);
    expect(eb.pos).toEqual(pb);
    expect(room.inputs[a.id].jump).toBe(false); // consommé
  });
  it('R08 commandes invalides ignorées ou bornées', () => {
    const m = mgr();
    const { room, player } = m.create('Alice');
    m.start(player.id);
    m.input(player.id, { x: 50, z: 'abc', facing: 'nope' });
    expect(room.inputs[player.id]).toMatchObject({ x: 1, z: 0 });
    expect(room.inputs[player.id].facing).toBeUndefined();
    m.input('inconnu', { x: 1 });
  });
  it('R09 un joueur qui part en cours de partie est remplacé par un bot ; l\'hôte est transmis ; salon vide fermé', () => {
    const m = mgr();
    const { room, player: a } = m.create('Alice');
    const { player: b } = m.join(room.code, 'Bob');
    m.start(a.id);
    m.leave(a.id);
    expect(room.hostId).toBe(b.id);
    const ea = room.game.entities.find((e) => e.id === a.id);
    expect(ea.human).toBe(false);
    m.tick(1 / 30); // le bot prend le relais sans erreur
    expect(m.leave(b.id)).toBeNull();
    expect(m.rooms.size).toBe(0);
  });
  it('R10 fin de partie : retour au salon, on peut relancer', () => {
    const m = mgr();
    const { room, player } = m.create('Alice');
    m.start(player.id, { duration: 0.1 });
    for (let i = 0; i < 10; i++) m.tick(1 / 30);
    expect(room.game.over).toBe(true);
    expect(room.status).toBe('lobby');
    m.start(player.id);
    expect(room.status).toBe('playing');
  });
  it('R11 l\'état envoyé est compact et complet', () => {
    const m = mgr();
    const { room, player } = m.create('Alice', { profile: 'costaud', skin: 'soldat' });
    m.start(player.id);
    const s = snapshot(room.game);
    expect(s.entities[0]).toMatchObject({ id: player.id, name: 'Alice', human: true, profile: 'costaud', skin: 'soldat' });
    for (const k of ['itId', 'timeLeft', 'scores', 'traps', 'over', 'cooldown']) expect(s).toHaveProperty(k);
    expect(JSON.stringify(s).length).toBeLessThan(4000);
    expect(s.entities[0].rand).toBeUndefined();
  });
});
