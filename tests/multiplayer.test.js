import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import WebSocket from 'ws';
import { createServer } from '../server.js';

let server, url;
beforeAll(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, r));
  url = `ws://127.0.0.1:${server.address().port}/ws`;
});
afterAll(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));

// Petit client de test : garde tous les messages reçus et permet d'en attendre un.
function client() {
  const ws = new WebSocket(url);
  const inbox = [];
  const waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(d.toString());
    inbox.push(m);
    for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  const wait = (pred, ms = 3000) => new Promise((resolve, reject) => {
    const found = inbox.find(pred);
    if (found) return resolve(found);
    const w = { pred, resolve };
    waiters.push(w);
    setTimeout(() => reject(new Error('délai dépassé')), ms);
  });
  const open = new Promise((r) => ws.on('open', r));
  return { ws, inbox, wait, open, send: (m) => ws.send(JSON.stringify(m)) };
}

describe('Multijoueur en ligne (WebSocket /ws)', () => {
  it('W01 deux joueurs se connectent au même salon, lancent une partie et reçoivent l\'état en continu', async () => {
    const a = client();
    const b = client();
    await Promise.all([a.open, b.open]);
    a.send({ t: 'create', name: 'Alice', profile: 'rapide' });
    const joinedA = await a.wait((m) => m.t === 'joined');
    expect(joinedA.room.code).toHaveLength(4);
    b.send({ t: 'join', code: joinedA.room.code, name: 'Bob', profile: 'costaud' });
    const joinedB = await b.wait((m) => m.t === 'joined');
    await a.wait((m) => m.t === 'lobby' && m.room.players.length === 2);
    a.send({ t: 'bots', bots: 1 });
    a.send({ t: 'start', seed: 9 }); // partie reproductible : Alice chasse (et commence figée), Bob est libre de bouger
    const started = await b.wait((m) => m.t === 'start');
    expect(started.state.entities.map((e) => e.name)).toEqual(['Alice', 'Bob', 'Bot 1']);
    // Bob avance vers +X : Alice doit voir sa position changer. On réessaie jusqu'à 6 s,
    // pour ne pas dépendre de la vitesse de la machine (Windows, machine chargée…).
    const before = started.state.entities.find((e) => e.id === joinedB.you).pos;
    const bobX = () => {
      const states = a.inbox.filter((m) => m.t === 'state');
      return states.length ? states.at(-1).state.entities.find((e) => e.id === joinedB.you).pos.x : before.x;
    };
    const until = Date.now() + 6000;
    while (Date.now() < until && Math.abs(bobX() - before.x) < 1) {
      b.send({ t: 'input', x: 1, z: 0 });
      await new Promise((r) => setTimeout(r, 30));
    }
    const last = a.inbox.filter((m) => m.t === 'state').at(-1).state;
    const bob = last.entities.find((e) => e.id === joinedB.you);
    expect(a.inbox.filter((m) => m.t === 'state').length).toBeGreaterThan(1); // Alice reçoit bien l'état en continu
    expect(bobX() - before.x, `Bob n'a pas bougé (chasseur : ${last.itId}, délai : ${last.cooldown}, position : ${JSON.stringify(bob.pos)})`).toBeGreaterThan(1);
    a.ws.close(); b.ws.close();
  }, 15000);
  it('W02 erreurs renvoyées en français (code inconnu, message illisible)', async () => {
    const c = client();
    await c.open;
    c.send({ t: 'join', code: 'QQQQ', name: 'Zoé' });
    expect((await c.wait((m) => m.t === 'error')).message).toMatch(/Aucun salon/);
    c.ws.send('pas du json');
    await c.wait((m) => m.t === 'error' && /illisible/.test(m.message));
    c.ws.close();
  });
  it('W03 quand l\'hôte se déconnecte, l\'autre joueur devient hôte', async () => {
    const a = client();
    const b = client();
    await Promise.all([a.open, b.open]);
    a.send({ t: 'create', name: 'Alice' });
    const { room } = await a.wait((m) => m.t === 'joined');
    b.send({ t: 'join', code: room.code, name: 'Bob' });
    const { you } = await b.wait((m) => m.t === 'joined');
    a.ws.close();
    const l = await b.wait((m) => m.t === 'lobby' && m.room.players.length === 1);
    expect(l.room.hostId).toBe(you);
    b.ws.close();
  });
});
