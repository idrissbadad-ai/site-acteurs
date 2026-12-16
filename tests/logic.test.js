import { describe, it, expect } from 'vitest';
import {
  CONFIG, PROFILES, ABILITIES, OBSTACLES, createRng, distance, normalize, clampToArena, isTouching, moveEntity,
  botDirection, botActions, createGame, tryTag, getWinner, step, inputFromKeys, actionsFromKeys, formatTime,
  turnFromKeys, toWorldDirection, facingFromYaw, clampPitch, radarPoint,
  BUSHES, PADS, BOOSTS, isHidden, trySlide, checkPads, nearestOther,
  tryJump, updateVertical, groundHeightAt, resolveObstacles, useAbility, abilityFor, speedOf, checkTraps, applySlow,
} from '../src/logic.js';

// Les identifiants T01... renvoient à la fiche de test (FICHE_DE_TEST.md).

const place = (state, id, x, z) => { state.entities.find((e) => e.id === id).pos = { x, z }; };
const get = (state, id) => state.entities.find((e) => e.id === id);

describe('Outils mathématiques', () => {
  it('T01 calcule la distance entre deux points', () => {
    expect(distance({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
  });
  it('T02 normalise un vecteur et gère le vecteur nul', () => {
    const n = normalize({ x: 3, z: 4 });
    expect(n.x).toBeCloseTo(0.6);
    expect(n.z).toBeCloseTo(0.8);
    expect(normalize({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });
  it('T03 le générateur aléatoire est reproductible avec la même graine', () => {
    const a = createRng(42), b = createRng(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
});

describe('Arène et déplacements', () => {
  it('T04 un personnage ne peut pas sortir de l\'arène', () => {
    const limit = CONFIG.arenaHalfSize - CONFIG.radius;
    expect(clampToArena({ x: 999, z: -999 })).toEqual({ x: limit, z: -limit });
    expect(clampToArena({ x: 1, z: 2 })).toEqual({ x: 1, z: 2 });
  });
  it('T05 avance à la bonne vitesse dans la bonne direction', () => {
    const e = { pos: { x: 0, z: 0 }, radius: CONFIG.radius, facing: 0 };
    moveEntity(e, { x: 1, z: 0 }, 10, 0.5);
    expect(e.pos.x).toBeCloseTo(5);
    expect(e.pos.z).toBeCloseTo(0);
  });
  it('T06 la diagonale n\'est pas plus rapide que la ligne droite', () => {
    const e = { pos: { x: 0, z: 0 }, radius: CONFIG.radius, facing: 0 };
    moveEntity(e, { x: 1, z: 1 }, 10, 1);
    expect(Math.hypot(e.pos.x, e.pos.z)).toBeCloseTo(10);
  });
  it('T07 sans touche pressée, le personnage reste immobile', () => {
    const e = { pos: { x: 2, z: 3 }, radius: CONFIG.radius, facing: 1 };
    moveEntity(e, { x: 0, z: 0 }, 10, 1);
    expect(e.pos).toEqual({ x: 2, z: 3 });
    expect(e.facing).toBe(1);
  });
});

describe('Clavier', () => {
  it('T08 ZQSD (AZERTY) / WASD et flèches haut-bas donnent la direction locale ; gauche-droite font tourner', () => {
    // Sur AZERTY, la touche Z a le code physique "KeyW" et Q a "KeyA".
    expect(inputFromKeys(new Set(['KeyW']))).toEqual({ x: 0, z: -1 });
    expect(inputFromKeys(new Set(['ArrowUp']))).toEqual({ x: 0, z: -1 });
    expect(inputFromKeys(new Set(['ArrowDown']))).toEqual({ x: 0, z: 1 });
    expect(inputFromKeys(new Set(['KeyA']))).toEqual({ x: -1, z: 0 });
    expect(inputFromKeys(new Set(['KeyD']))).toEqual({ x: 1, z: 0 });
    expect(inputFromKeys(new Set(['KeyW', 'KeyS']))).toEqual({ x: 0, z: 0 });
    const diag = inputFromKeys(new Set(['KeyW', 'KeyD']));
    expect(Math.hypot(diag.x, diag.z)).toBeCloseTo(1);
    expect(inputFromKeys(new Set(['ArrowLeft']))).toEqual({ x: 0, z: 0 });
    expect(turnFromKeys(new Set(['ArrowLeft']))).toBe(-1);
    expect(turnFromKeys(new Set(['ArrowRight']))).toBe(1);
    expect(turnFromKeys(new Set(['ArrowLeft', 'ArrowRight']))).toBe(0);
  });
});

describe('Création de partie', () => {
  it('T09 crée le joueur et le bon nombre de bots, tous dans l\'arène', () => {
    const g = createGame({ bots: 4, seed: 1 });
    expect(g.entities).toHaveLength(5);
    expect(g.entities.filter((e) => e.isPlayer)).toHaveLength(1);
    for (const e of g.entities) {
      expect(Math.abs(e.pos.x)).toBeLessThan(CONFIG.arenaHalfSize);
      expect(Math.abs(e.pos.z)).toBeLessThan(CONFIG.arenaHalfSize);
    }
  });
  it('T10 il y a exactement un chat au départ, et les scores sont à zéro', () => {
    const g = createGame({ bots: 3, seed: 7 });
    expect(g.entities.map((e) => e.id)).toContain(g.itId);
    expect(Object.values(g.scores).every((s) => s === 0)).toBe(true);
    expect(g.timeLeft).toBe(CONFIG.duration);
    expect(g.over).toBe(false);
  });
  it('T11 personne ne commence collé à quelqu\'un ni dans un obstacle', () => {
    for (let seed = 0; seed < 50; seed++) {
      const g = createGame({ bots: 5, seed });
      for (const a of g.entities) for (const b of g.entities) {
        if (a !== b) expect(isTouching(a, b)).toBe(false);
      }
      for (const e of g.entities) for (const o of OBSTACLES) {
        expect(distance(e.pos, o.pos)).toBeGreaterThan(o.r + e.radius);
      }
    }
  });
});

describe('Passage du rôle de chat', () => {
  it('T12 toucher quelqu\'un lui passe le rôle de chat', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    g.cooldown = 0;
    place(g, 'joueur', 0, 0);
    place(g, 'bot1', 1, 0);
    expect(tryTag(g)).toBe('bot1');
    expect(g.itId).toBe('bot1');
    expect(g.tags).toBe(1);
  });
  it('T13 pas de passage si les personnages ne se touchent pas', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    g.cooldown = 0;
    place(g, 'joueur', 0, 0);
    place(g, 'bot1', 5, 0);
    expect(tryTag(g)).toBeNull();
    expect(g.itId).toBe('joueur');
  });
  it('T14 pas de « retouche » immédiate : le nouveau chat doit attendre', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    g.cooldown = 0;
    place(g, 'joueur', 0, 0);
    place(g, 'bot1', 1, 0);
    tryTag(g);
    expect(g.cooldown).toBe(CONFIG.tagCooldown);
    expect(tryTag(g)).toBeNull();      // le bot ne peut pas retoucher tout de suite
    expect(g.itId).toBe('bot1');
  });
  it('T15 après le délai, le nouveau chat peut toucher à nouveau', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    g.cooldown = 0;
    place(g, 'joueur', 0, 0);
    place(g, 'bot1', 1, 0);
    tryTag(g);
    // On fait passer le temps sans bouger personne
    g.cooldown = 0;
    expect(tryTag(g)).toBe('joueur');
  });
});

describe('Intelligence des bots', () => {
  it('T16 un bot chat se dirige vers la cible la plus proche', () => {
    const g = createGame({ bots: 2, seed: 1, itId: 'bot1' });
    place(g, 'bot1', 0, 0);
    place(g, 'joueur', 5, 0);
    place(g, 'bot2', -10, 0);
    const d = botDirection(g, get(g, 'bot1'));
    expect(d.x).toBeCloseTo(1);
    expect(d.z).toBeCloseTo(0);
  });
  it('T17 un bot qui n\'est pas chat s\'éloigne du chat', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    place(g, 'joueur', 0, 0);
    place(g, 'bot1', 3, 0);
    const d = botDirection(g, get(g, 'bot1'));
    expect(d.x).toBeGreaterThan(0.9);
  });
  it('T18 un bot coincé contre un mur cherche à s\'en écarter', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    const edge = CONFIG.arenaHalfSize - CONFIG.radius;
    place(g, 'joueur', edge - 4, 0);
    place(g, 'bot1', edge, 0);
    const d = botDirection(g, get(g, 'bot1'));
    expect(d.x).toBeLessThan(0.5);       // ne fonce plus droit dans le mur
    expect(Math.abs(d.z)).toBeGreaterThan(0.3); // longe le mur
  });
  it('T19 un bot chat finit par attraper un joueur immobile', () => {
    const g = createGame({ bots: 1, seed: 3, itId: 'bot1' });
    place(g, 'joueur', -8, 0);
    place(g, 'bot1', 10, 10);   // le rocher central est entre les deux : il faut le contourner
    g.rand = () => 1;           // pas de saut aléatoire
    for (let i = 0; i < 60 * 8 && g.itId === 'bot1'; i++) step(g, { x: 0, z: 0 }, 1 / 60);
    expect(g.itId).toBe('joueur');
  });
  it('T20 le nouveau chat (bot) reste figé pendant le délai', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'bot1' });
    g.cooldown = CONFIG.tagCooldown;
    place(g, 'bot1', 0, 0);
    place(g, 'joueur', 6, 0);
    step(g, { x: 0, z: 0 }, 0.5);
    expect(get(g, 'bot1').pos).toEqual({ x: 0, z: 0 });
  });
});

describe('Chronomètre, score et fin de partie', () => {
  it('T21 le chrono diminue et le chat accumule du temps', () => {
    const g = createGame({ bots: 1, seed: 1, itId: 'joueur' });
    place(g, 'bot1', 15, 15);
    step(g, { x: 0, z: 0 }, 1);
    expect(g.timeLeft).toBeCloseTo(CONFIG.duration - 1);
    expect(g.scores.joueur).toBeCloseTo(1);
    expect(g.scores.bot1).toBe(0);
  });
  it('T22 la partie s\'arrête à 0 et désigne celui qui a été chat le moins longtemps', () => {
    const g = createGame({ bots: 2, seed: 1, duration: 3 });
    for (let i = 0; i < 400; i++) step(g, { x: 1, z: 0 }, 1 / 60);
    expect(g.over).toBe(true);
    expect(g.timeLeft).toBe(0);
    const total = Object.values(g.scores).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(3);   // le temps de chat total = la durée de la partie
    const min = Math.min(...Object.values(g.scores));
    expect(g.scores[g.winnerId]).toBe(min);
  });
  it('T23 une partie terminée ne bouge plus', () => {
    const g = createGame({ bots: 1, seed: 1, duration: 1 });
    step(g, { x: 0, z: 0 }, 2);
    const snapshot = JSON.stringify(g.entities);
    step(g, { x: 1, z: 1 }, 1);
    expect(JSON.stringify(g.entities)).toBe(snapshot);
    expect(g.timeLeft).toBe(0);
  });
  it('T24 getWinner renvoie le plus petit score', () => {
    const g = createGame({ bots: 2, seed: 1 });
    g.scores = { joueur: 10, bot1: 4, bot2: 7 };
    expect(getWinner(g)).toBe('bot1');
  });
  it('T25 le chrono s\'affiche en minutes:secondes', () => {
    expect(formatTime(90)).toBe('1:30');
    expect(formatTime(5.2)).toBe('0:06');
    expect(formatTime(-3)).toBe('0:00');
  });
  it('T26 des parties complètes simulées restent cohérentes (arène, obstacles, le rôle circule)', () => {
    const limit = CONFIG.arenaHalfSize - CONFIG.radius + 1e-9;
    for (const seed of [123, 7, 42]) {
      const g = createGame({ bots: 5, seed });
      while (!g.over) {
        const p = g.entities[0];   // le joueur est piloté comme un bot pour la simulation
        step(g, { ...botDirection(g, p), ...botActions(g, p, 1 / 30, g.rand) }, 1 / 30);
        for (const e of g.entities) {
          expect(Math.abs(e.pos.x)).toBeLessThanOrEqual(limit);
          expect(Math.abs(e.pos.z)).toBeLessThanOrEqual(limit);
          for (const o of OBSTACLES) {
            if (o.kind === 'rocher') expect(distance(e.pos, o.pos)).toBeGreaterThan(o.r + e.radius - 0.01);
          }
          expect(e.y).toBeGreaterThanOrEqual(0);
        }
      }
      expect(g.tags).toBeGreaterThan(2);
    }
  });
});

const fresh = (opts = {}) => {
  const g = createGame({ bots: 2, seed: 1, itId: 'bot1', ...opts });
  g.cooldown = 0;
  place(g, 'joueur', -8, 0);
  place(g, 'bot1', 8, 0);
  place(g, 'bot2', 0, 8);
  return g;
};
const fall = (e, s = 2) => { for (let i = 0; i < s * 60; i++) updateVertical(e, 1 / 60); };

describe('Saut', () => {
  it('T27 sauter fait monter puis retomber au sol, sans double saut en l\'air', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    expect(tryJump(p)).toBe(true);
    updateVertical(p, 0.1);
    expect(p.y).toBeGreaterThan(0.5);
    expect(tryJump(p)).toBe(false);
    fall(p);
    expect(p.y).toBe(0);
    expect(p.vy).toBe(0);
    expect(tryJump(p)).toBe(true);
  });
  it('T28 hauteur du saut ≈ 1,5 ; le Sauteur saute plus haut', () => {
    const peak = (profile) => {
      const g = fresh({ profile });
      const p = get(g, 'joueur');
      tryJump(p);
      let max = 0;
      for (let i = 0; i < 120; i++) { updateVertical(p, 1 / 240); max = Math.max(max, p.y); }
      return max;
    };
    expect(peak('rapide')).toBeCloseTo(1.5, 1);
    expect(peak('sauteur')).toBeGreaterThan(peak('rapide') * 1.3);
  });
  it('T29 un saut fait esquiver : pas de contact si l\'écart de hauteur est trop grand', () => {
    const g2 = fresh({ itId: 'joueur' });
    place(g2, 'bot1', -7, 0);
    get(g2, 'bot1').y = 1.2;
    expect(tryTag(g2)).toBeNull();
    get(g2, 'bot1').y = 0.5;
    expect(tryTag(g2)).toBe('bot1');
  });
});

describe('Obstacles', () => {
  it('T30 on ne traverse pas un rocher', () => {
    const e = { pos: { x: 1, z: 0 }, y: 0, radius: CONFIG.radius };
    resolveObstacles(e);
    expect(distance(e.pos, { x: 0, z: 0 })).toBeCloseTo(2.2 + CONFIG.radius);
  });
  it('T31 une souche bloque au sol, mais on peut sauter dessus et y rester', () => {
    const e = { pos: { x: 4.2, z: 4.2 }, y: 0, vy: 0, radius: CONFIG.radius, profile: 'rapide' };
    resolveObstacles(e);
    expect(distance(e.pos, { x: 4.2, z: 4.2 })).toBeCloseTo(1.2 + CONFIG.radius);
    const up = { pos: { x: 4.2, z: 4.2 }, y: 1.2, vy: 0.1, radius: CONFIG.radius, profile: 'rapide' };
    resolveObstacles(up);
    expect(up.pos).toEqual({ x: 4.2, z: 4.2 });
    fall(up);
    expect(up.y).toBeCloseTo(0.9);
    expect(groundHeightAt(up.pos)).toBe(0.9);
    expect(groundHeightAt({ x: 9, z: 9 })).toBe(0);
  });
  it('T32 un bot chasseur contourne un rocher pour attraper sa cible', () => {
    const g = createGame({ bots: 1, seed: 3, itId: 'bot1' });
    g.cooldown = 0;
    g.rand = () => 1;
    place(g, 'bot1', -12, 12.9);   // coincé derrière le rocher (-14, 14)
    place(g, 'joueur', -18.5, 16.5);
    for (let i = 0; i < 60 * 4 && g.itId === 'bot1'; i++) step(g, { x: 0, z: 0 }, 1 / 60);
    expect(g.itId).toBe('joueur');
  });
});

describe('Techniques du fuyard', () => {
  it('T33 Sprint : vitesse ×1,6 pendant 1,5 s, puis recharge de 5 s', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    const base = speedOf(g, p);
    expect(abilityFor(g, p, 'move').id).toBe('sprint');
    expect(useAbility(g, p, 'move')).toBe(true);
    expect(speedOf(g, p)).toBeCloseTo(base * 1.6);
    expect(p.cd.move).toBe(5);
    expect(useAbility(g, p, 'move')).toBe(false);
    for (let i = 0; i < 100; i++) step(g, { x: 0, z: 0 }, 1 / 60);
    expect(speedOf(g, p)).toBeCloseTo(base);
  });
  it('T34 Flaque de glu : posée sous le fuyard, 2 au maximum par joueur', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    expect(useAbility(g, p, 'special')).toBe(true);
    expect(g.traps).toHaveLength(1);
    expect(g.traps[0].pos).toEqual(p.pos);
    for (let k = 0; k < 2; k++) { p.cd.special = 0; p.pos = { x: -8 + k * 3 + 3, z: 0 }; useAbility(g, p, 'special'); }
    expect(g.traps.filter((t) => t.owner === 'joueur')).toHaveLength(2);
  });
  it('T35 la glu ralentit le chasseur qui marche dedans, puis disparaît', () => {
    const g = fresh();
    g.traps.push({ id: 99, owner: 'joueur', pos: { x: 8, z: 0 }, ttl: 5 });
    const it = get(g, 'bot1');
    it.profile = 'rapide';
    const base = speedOf(g, it);
    checkTraps(g);
    expect(it.slowTimer).toBeCloseTo(ABILITIES.fuyard.special.slowDuration);
    expect(speedOf(g, it)).toBeCloseTo(base * ABILITIES.fuyard.special.slowMult);
    expect(g.traps).toHaveLength(0);
  });
  it('T36 le chasseur qui saute par-dessus la glu n\'est pas ralenti, les fuyards ne la déclenchent pas', () => {
    const g = fresh();
    g.traps.push({ id: 1, owner: 'joueur', pos: { x: 8, z: 0 }, ttl: 5 }, { id: 2, owner: 'bot1', pos: { x: 0, z: 8 }, ttl: 5 });
    get(g, 'bot1').y = 1;
    checkTraps(g);
    expect(get(g, 'bot1').slowTimer).toBe(0);
    expect(get(g, 'bot2').slowTimer).toBe(0);
    expect(g.traps).toHaveLength(2);
  });
  it('T37 une flaque disparaît après 12 s', () => {
    const g = fresh();
    g.traps.push({ id: 999, owner: 'joueur', pos: { x: -15, z: -18 }, ttl: CONFIG.trapLifetime });
    g.rand = () => 1;
    for (let i = 0; i < 11 * 10; i++) step(g, { x: 0, z: 0 }, 0.1);
    expect(g.traps.find((t) => t.id === 999)).toBeDefined();
    for (let i = 0; i < 2 * 10; i++) step(g, { x: 0, z: 0 }, 0.1);
    expect(g.traps.find((t) => t.id === 999)).toBeUndefined();
  });
});

describe('Techniques du chasseur', () => {
  it('T38 les techniques changent avec le rôle', () => {
    const g = fresh({ itId: 'joueur' });
    const p = get(g, 'joueur');
    expect(abilityFor(g, p, 'move').id).toBe('bond');
    expect(abilityFor(g, p, 'special').id).toBe('rugissement');
    g.itId = 'bot1';
    expect(abilityFor(g, p, 'move').id).toBe('sprint');
    expect(abilityFor(g, p, 'special').id).toBe('glu');
  });
  it('T39 Bond : vitesse ×2,6 pendant 0,35 s', () => {
    const g = fresh({ itId: 'joueur' });
    const p = get(g, 'joueur');
    const base = speedOf(g, p);
    useAbility(g, p, 'move');
    expect(speedOf(g, p)).toBeCloseTo(base * 2.6);
    expect(p.boostTimer).toBeCloseTo(0.35);
  });
  it('T40 Rugissement : ralentit les fuyards au sol à moins de 6, pas ceux en l\'air ni les lointains', () => {
    const g = fresh({ itId: 'joueur' });
    place(g, 'bot1', -4, 0);   // à 4 : touché
    place(g, 'bot2', -8, 5);   // à 5 mais en l'air : esquive
    get(g, 'bot2').y = 1;
    useAbility(g, get(g, 'joueur'), 'special');
    expect(get(g, 'bot1').slowTimer).toBeGreaterThan(0);
    expect(get(g, 'bot2').slowTimer).toBe(0);
    const g2 = fresh({ itId: 'joueur' });
    place(g2, 'bot1', 5, 0);   // à 13 : trop loin
    useAbility(g2, get(g2, 'joueur'), 'special');
    expect(get(g2, 'bot1').slowTimer).toBe(0);
  });
  it('T41 le chasseur qui vient d\'être touché (figé) ne peut lancer aucune technique', () => {
    const g = fresh({ itId: 'joueur' });
    g.cooldown = 1;
    expect(useAbility(g, get(g, 'joueur'), 'move')).toBe(false);
    expect(useAbility(g, get(g, 'joueur'), 'special')).toBe(false);
  });
});

describe('Personnages', () => {
  it('T42 Rapide court plus vite, Costaud est ralenti moins longtemps, Sauteur recharge plus vite', () => {
    const r = fresh({ profile: 'rapide' });
    const n = fresh({ profile: 'costaud' });
    expect(speedOf(r, get(r, 'joueur'))).toBeCloseTo(CONFIG.playerSpeed * 1.12);
    expect(speedOf(n, get(n, 'joueur'))).toBeCloseTo(CONFIG.playerSpeed);
    applySlow(get(n, 'joueur'), 0.5, 2);
    expect(get(n, 'joueur').slowTimer).toBeCloseTo(1);
    const s = fresh({ profile: 'sauteur' });
    useAbility(s, get(s, 'joueur'), 'special');
    expect(get(s, 'joueur').cd.special).toBeCloseTo(7 * 0.7);
    expect(Object.keys(PROFILES)).toEqual(['rapide', 'sauteur', 'costaud']);
  });
});

describe('Bots et techniques', () => {
  it('T43 un bot fuyard sprinte et pose de la glu quand le chasseur approche', () => {
    const g = fresh({ itId: 'joueur' });
    place(g, 'bot1', -4, 0);
    const a = botActions(g, get(g, 'bot1'), 1 / 60, () => 1);
    expect(a.move).toBe(true);
    expect(a.special).toBe(true);
  });
  it('T44 un bot chasseur bondit, rugit et saute par-dessus la glu devant lui', () => {
    const g = fresh();
    place(g, 'joueur', 5, 0);  // à 3 du chasseur (8, 0)
    g.traps.push({ id: 1, owner: 'joueur', pos: { x: 6.5, z: 0 }, ttl: 5 });
    const a = botActions(g, get(g, 'bot1'));
    expect(a.move).toBe(true);
    expect(a.special).toBe(true);
    expect(a.jump).toBe(true);
  });
  it('T45 Espace, Maj et E déclenchent saut, technique de déplacement et technique spéciale', () => {
    expect(actionsFromKeys(new Set(['Space']))).toEqual({ jump: true, move: false, special: false, slide: false });
    expect(actionsFromKeys(new Set(['ShiftRight', 'KeyE']))).toEqual({ jump: false, move: true, special: true, slide: false });
    expect(actionsFromKeys(new Set(['KeyC'])).slide).toBe(true);
  });
  it('T46 le nouveau chasseur perd son sprint en cours', () => {
    const g = fresh({ itId: 'joueur' });
    place(g, 'bot1', -7, 0);
    get(g, 'bot1').boostTimer = 1;
    tryTag(g);
    expect(get(g, 'bot1').boostTimer).toBe(0);
  });
});

describe('Vue à la 1re personne', () => {
  const close = (a, b) => { expect(a.x).toBeCloseTo(b.x); expect(a.z).toBeCloseTo(b.z); };
  it('T47 « avancer » va dans la direction du regard', () => {
    close(toWorldDirection({ x: 0, z: -1 }, 0), { x: 0, z: -1 });              // regard vers -Z
    close(toWorldDirection({ x: 0, z: -1 }, Math.PI / 2), { x: -1, z: 0 });    // tourné à gauche : vers -X
    close(toWorldDirection({ x: 0, z: -1 }, Math.PI), { x: 0, z: 1 });         // demi-tour
  });
  it('T48 pas chassés et recul relatifs au regard', () => {
    close(toWorldDirection({ x: 1, z: 0 }, 0), { x: 1, z: 0 });
    close(toWorldDirection({ x: 1, z: 0 }, Math.PI / 2), { x: 0, z: -1 });
    close(toWorldDirection({ x: 0, z: 1 }, 0), { x: 0, z: 1 });
    expect(toWorldDirection({ x: 0, z: 0 }, 1.2)).toEqual({ x: 0, z: 0 });
  });
  it('T49 le corps du joueur suit le regard, même immobile', () => {
    const g = fresh();
    step(g, { x: 0, z: 0, facing: facingFromYaw(0.7) }, 1 / 60);
    expect(get(g, 'joueur').facing).toBeCloseTo(0.7 + Math.PI);
    // Le corps (qui regarde vers +Z) est bien tourné dans le sens du déplacement « avancer »
    const d = toWorldDirection({ x: 0, z: -1 }, 0.7);
    const f = facingFromYaw(0.7);
    expect(Math.sin(f)).toBeCloseTo(d.x);
    expect(Math.cos(f)).toBeCloseTo(d.z);
  });
  it('T50 on ne peut pas lever ou baisser la tête au-delà de la verticale', () => {
    expect(clampPitch(3)).toBeLessThan(Math.PI / 2);
    expect(clampPitch(-3)).toBeGreaterThan(-Math.PI / 2);
    expect(clampPitch(0.3)).toBe(0.3);
  });
  it('T51 radar : ce qui est devant apparaît en haut, ce qui est loin n\'apparaît pas', () => {
    const me = { pos: { x: 0, z: 0 } };
    const ahead = radarPoint(me, { pos: { x: 0, z: -5 } }, 0);
    expect(ahead.x).toBeCloseTo(0);
    expect(ahead.y).toBeCloseTo(-5);
    const left = radarPoint(me, { pos: { x: -5, z: 0 } }, Math.PI / 2); // on regarde vers -X
    expect(left.y).toBeCloseTo(-5);
    expect(radarPoint(me, { pos: { x: 40, z: 0 } }, 0)).toBeNull();
  });
});

describe('Grande carte et nouveaux éléments', () => {
  it('T52 la carte est plus grande (68 × 68) et les éléments sont dans l\'arène, sans se chevaucher', () => {
    expect(CONFIG.arenaHalfSize).toBe(34);
    const all = [...OBSTACLES, ...BUSHES, ...PADS, ...BOOSTS];
    for (const a of all) {
      expect(Math.abs(a.pos.x) + a.r).toBeLessThan(CONFIG.arenaHalfSize);
      expect(Math.abs(a.pos.z) + a.r).toBeLessThan(CONFIG.arenaHalfSize);
      for (const b of all) if (a !== b) expect(distance(a.pos, b.pos)).toBeGreaterThan(a.r + b.r);
    }
  });
  it('T53 dans un buisson on est caché (sauf en sautant haut)', () => {
    const b = BUSHES[0];
    expect(isHidden({ pos: { ...b.pos }, y: 0 })).toBe(true);
    expect(isHidden({ pos: { ...b.pos }, y: 2 })).toBe(false);
    expect(isHidden({ pos: { x: b.pos.x + b.r + 1, z: b.pos.z }, y: 0 })).toBe(false);
  });
  it('T54 un bot chasseur ne voit pas un joueur caché, sauf de tout près, et va fouiller les buissons', () => {
    const g = fresh();
    const b = BUSHES[0];
    place(g, 'joueur', b.pos.x, b.pos.z);
    place(g, 'bot2', -30, -30);
    place(g, 'bot1', b.pos.x - 8, b.pos.z);
    expect(nearestOther(g, get(g, 'bot1')).id).toBe('bot2');
    place(g, 'bot2', b.pos.x, b.pos.z + 0.5); // caché aussi
    const d = botDirection(g, get(g, 'bot1'));
    expect(d.x).toBeGreaterThan(0.5);          // il se dirige vers le buisson
    place(g, 'bot1', b.pos.x - 2.5, b.pos.z);
    expect(nearestOther(g, get(g, 'bot1'))).not.toBeNull(); // de tout près, on est vu
  });
  it('T55 un tremplin propulse très haut', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    p.pos = { ...PADS[0].pos };
    checkPads(g, p);
    expect(p.vy).toBe(CONFIG.padSpeed);
    let max = 0;
    for (let i = 0; i < 120; i++) { updateVertical(p, 1 / 60); max = Math.max(max, p.y); }
    expect(max).toBeGreaterThan(4);
    expect(g.events.some((e) => e.type === 'pad')).toBe(true);
  });
  it('T56 un accélérateur donne un coup de vitesse, une fois toutes les 1,5 s', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    const base = speedOf(g, p);
    p.pos = { ...BOOSTS[0].pos };
    checkPads(g, p);
    expect(speedOf(g, p)).toBeCloseTo(base * CONFIG.boostMult);
    p.boostTimer = 0;
    checkPads(g, p);
    expect(p.boostTimer).toBe(0); // pas tout de suite
  });
  it('T57 glissade : plus rapide au départ, direction bloquée, recharge de 3 s, pas de saut pendant', () => {
    const g = fresh();
    const p = get(g, 'joueur');
    const base = speedOf(g, p);
    expect(trySlide(p, { x: 0, z: 0 })).toBe(false);       // il faut bouger
    expect(trySlide(p, { x: 1, z: 0 })).toBe(true);
    expect(speedOf(g, p)).toBeCloseTo(base * CONFIG.slideStartMult);
    expect(trySlide(p, { x: 1, z: 0 })).toBe(false);
    const x0 = p.pos.x;
    step(g, { x: 0, z: 1, jump: true }, 0.1);               // on tourne et on saute : ignorés pendant la glissade
    expect(p.pos.x).toBeGreaterThan(x0);
    expect(p.vy).toBe(0);
    for (let i = 0; i < 10; i++) step(g, { x: 0, z: 0 }, 0.1);
    expect(p.slideTimer).toBe(0);
    expect(p.slideCd).toBeGreaterThan(0);
    expect(speedOf(g, p)).toBeCloseTo(base);
  });
  it('T58 partie multijoueur : plusieurs humains, chacun piloté par sa commande', () => {
    const g = createGame({ bots: 1, seed: 2, humans: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob', profile: 'costaud' }] });
    expect(g.entities.map((e) => e.id)).toEqual(['p1', 'p2', 'bot1']);
    expect(g.entities[1].profile).toBe('costaud');
    g.cooldown = 0;
    const p1 = { ...g.entities[0].pos };
    const p2 = { ...g.entities[1].pos };
    step(g, { byId: { p1: { x: 1, z: 0 } } }, 0.1);
    expect(g.entities[0].pos.x).toBeGreaterThan(p1.x);
    expect(g.entities[1].pos).toEqual(p2);
    expect(speedOf(g, g.entities[1])).toBe(CONFIG.playerSpeed);
  });
});
