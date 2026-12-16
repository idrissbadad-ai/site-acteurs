// Logique pure du jeu « touche touche » (aucune dépendance à Three.js ni au DOM).
// Tout ce qui est ici est testé automatiquement (voir tests/logic.test.js).
import { resolveSkin, pickBotSkin } from './skins.js';

export const CONFIG = Object.freeze({
  arenaHalfSize: 34,      // l'arène va de -34 à +34 sur X et Z
  radius: 0.7,            // rayon d'un personnage
  playerSpeed: 9,         // unités / seconde
  botSpeed: 7,            // vitesse d'un bot qui fuit
  botChaseSpeed: 7.8,     // vitesse d'un bot quand il est chasseur
  tagCooldown: 1.5,       // le nouveau chasseur est figé et ne peut pas toucher pendant ce temps
  duration: 90,           // durée d'une partie en secondes
  wallMargin: 3,          // distance à laquelle un bot commence à éviter les murs
  gravity: 24,            // unités / s²
  jumpSpeed: 8.5,         // vitesse verticale au moment du saut (hauteur max ≈ 1,5)
  tagHeight: 1.0,         // écart de hauteur max pour qu'un contact compte (sauter permet d'esquiver)
  trapRadius: 0.9,        // rayon d'une flaque de glu
  trapLifetime: 12,       // une flaque disparaît après ce temps
  maxTrapsPerOwner: 2,
  padSpeed: 15,           // vitesse verticale donnée par un tremplin (hauteur ≈ 4,7)
  boostDuration: 1.2,     // accélérateur au sol : durée et multiplicateur
  boostMult: 1.6,
  boostPadCooldown: 1.5,  // délai avant de pouvoir reprendre un accélérateur
  slideDuration: 0.7,     // glissade : durée, vitesse au départ (× la vitesse normale) et recharge
  slideStartMult: 1.9,
  slideCd: 3,
  hiddenRevealDistance: 3, // dans un buisson, un bot ne te voit que s'il est à moins de 3
});

// Personnages au choix : chacun a ses atouts.
export const PROFILES = Object.freeze({
  rapide:  { id: 'rapide',  nom: 'Rapide',  description: 'Court 12 % plus vite.', speed: 1.12, jump: 1, slowResist: 1, specialCd: 1 },
  sauteur: { id: 'sauteur', nom: 'Sauteur', description: 'Saute 20 % plus haut, techniques spéciales rechargées 30 % plus vite.', speed: 1, jump: 1.2, slowResist: 1, specialCd: 0.7 },
  costaud: { id: 'costaud', nom: 'Costaud', description: 'Les ralentissements durent deux fois moins longtemps sur lui.', speed: 1, jump: 1, slowResist: 0.5, specialCd: 1 },
});

// Techniques : « move » (touche Maj) et « special » (touche E). Elles changent selon le rôle.
export const ABILITIES = Object.freeze({
  fuyard: {
    move:    { id: 'sprint', nom: 'Sprint', cd: 5, duration: 1.5, mult: 1.6 },
    special: { id: 'glu', nom: 'Flaque de glu', cd: 7, slowMult: 0.45, slowDuration: 2.5 },
  },
  chasseur: {
    move:    { id: 'bond', nom: 'Bond', cd: 4, duration: 0.35, mult: 2.6 },
    special: { id: 'rugissement', nom: 'Rugissement', cd: 8, radius: 6, slowMult: 0.6, slowDuration: 1.5 },
  },
});

// Obstacles fixes de l'arène. Les rochers (hauts) bloquent toujours ; on peut sauter sur les souches (basses).
export const OBSTACLES = Object.freeze([
  { kind: 'rocher', pos: { x: 0, z: 0 }, r: 2.2, h: 3 },
  { kind: 'rocher', pos: { x: 14, z: 14 }, r: 1.6, h: 3 },
  { kind: 'rocher', pos: { x: -14, z: 14 }, r: 1.6, h: 3 },
  { kind: 'rocher', pos: { x: 14, z: -14 }, r: 1.6, h: 3 },
  { kind: 'rocher', pos: { x: -14, z: -14 }, r: 1.6, h: 3 },
  { kind: 'souche', pos: { x: 4.2, z: 4.2 }, r: 1.2, h: 0.9 },
  { kind: 'souche', pos: { x: -4.2, z: -4.2 }, r: 1.2, h: 0.9 },
  { kind: 'souche', pos: { x: 15, z: 0 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: -15, z: 0 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: 0, z: 15 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: 0, z: -15 }, r: 1.3, h: 0.9 },
  // Agrandissement de la carte
  { kind: 'rocher', pos: { x: 24, z: 8 }, r: 1.8, h: 3 },
  { kind: 'rocher', pos: { x: -24, z: -8 }, r: 1.8, h: 3 },
  { kind: 'rocher', pos: { x: 8, z: -24 }, r: 1.8, h: 3 },
  { kind: 'rocher', pos: { x: -8, z: 24 }, r: 1.8, h: 3 },
  { kind: 'rocher', pos: { x: 28, z: -22 }, r: 2, h: 3 },
  { kind: 'rocher', pos: { x: -28, z: 22 }, r: 2, h: 3 },
  { kind: 'souche', pos: { x: 20, z: 20 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: -20, z: -20 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: 22, z: -14 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: -22, z: 14 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: 10, z: 26 }, r: 1.3, h: 0.9 },
  { kind: 'souche', pos: { x: -10, z: -26 }, r: 1.3, h: 0.9 },
]);

// Buissons : on peut entrer dedans pour se cacher des bots (et de la vue des autres joueurs).
export const BUSHES = Object.freeze([
  { pos: { x: 18, z: 4 }, r: 1.8 }, { pos: { x: -18, z: -4 }, r: 1.8 },
  { pos: { x: 4, z: -18 }, r: 1.8 }, { pos: { x: -4, z: 18 }, r: 1.8 },
  { pos: { x: 26, z: 26 }, r: 2 }, { pos: { x: -26, z: -26 }, r: 2 },
  { pos: { x: 26, z: -28 }, r: 2 }, { pos: { x: -26, z: 28 }, r: 2 },
  { pos: { x: 14, z: -30 }, r: 1.8 }, { pos: { x: -30, z: -12 }, r: 1.8 },
]);

// Tremplins : marcher dessus propulse très haut.
export const PADS = Object.freeze([
  { pos: { x: 17, z: -6 }, r: 1 }, { pos: { x: -17, z: 6 }, r: 1 },
  { pos: { x: 6, z: 17 }, r: 1 }, { pos: { x: -6, z: -17 }, r: 1 },
]);

// Accélérateurs : passer dessus donne un coup de vitesse.
export const BOOSTS = Object.freeze([
  { pos: { x: 0, z: 22 }, r: 1.2 }, { pos: { x: 0, z: -22 }, r: 1.2 },
  { pos: { x: 22, z: 0 }, r: 1.2 }, { pos: { x: -22, z: 0 }, r: 1.2 },
]);

// Générateur pseudo-aléatoire déterministe (mulberry32), pour des parties reproductibles en test.
export function createRng(seed = Date.now()) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function normalize(v) {
  const len = Math.hypot(v.x, v.z);
  if (len === 0) return { x: 0, z: 0 };
  return { x: v.x / len, z: v.z / len };
}

export function clampToArena(pos, radius = CONFIG.radius, half = CONFIG.arenaHalfSize) {
  const limit = half - radius;
  return {
    x: Math.max(-limit, Math.min(limit, pos.x)),
    z: Math.max(-limit, Math.min(limit, pos.z)),
  };
}

// Contact = assez proches au sol ET à peu près à la même hauteur (un saut fait esquiver).
export function isTouching(a, b) {
  const dy = Math.abs((a.y ?? 0) - (b.y ?? 0));
  return distance(a.pos, b.pos) <= a.radius + b.radius && dy < CONFIG.tagHeight;
}

export function roleOf(state, e) {
  return e.id === state.itId ? 'chasseur' : 'fuyard';
}

export function abilityFor(state, e, slot) {
  return ABILITIES[roleOf(state, e)][slot];
}

// Hauteur du sol sous une position (0, ou le dessus d'une souche).
export function groundHeightAt(pos, obstacles = OBSTACLES) {
  let g = 0;
  for (const o of obstacles) {
    if (o.kind === 'souche' && distance(pos, o.pos) < o.r) g = Math.max(g, o.h);
  }
  return g;
}

// Repousse une entité hors des obstacles qu'elle ne survole pas.
export function resolveObstacles(entity, obstacles = OBSTACLES) {
  for (const o of obstacles) {
    const min = o.r + entity.radius;
    const d = distance(entity.pos, o.pos);
    const above = (entity.y ?? 0) >= o.h - 0.05;
    if (d < min && !above) {
      const n = d === 0 ? { x: 1, z: 0 } : normalize({ x: entity.pos.x - o.pos.x, z: entity.pos.z - o.pos.z });
      entity.pos = { x: o.pos.x + n.x * min, z: o.pos.z + n.z * min };
    }
  }
  entity.pos = clampToArena(entity.pos, entity.radius);
  return entity;
}

// Déplace une entité dans la direction donnée (normalisée) pendant dt secondes, sans sortir de l'arène.
export function moveEntity(entity, dir, speed, dt) {
  const d = normalize(dir);
  const next = { x: entity.pos.x + d.x * speed * dt, z: entity.pos.z + d.z * speed * dt };
  entity.pos = clampToArena(next, entity.radius);
  entity.facing = d.x !== 0 || d.z !== 0 ? Math.atan2(d.x, d.z) : entity.facing;
  return entity;
}

export function isOnGround(entity) {
  return entity.vy === 0 && entity.y <= groundHeightAt(entity.pos) + 1e-6;
}

export function tryJump(entity) {
  if (!isOnGround(entity)) return false;
  entity.vy = CONFIG.jumpSpeed * PROFILES[entity.profile].jump;
  return true;
}

// Glissade : rapide au départ puis ralentit, direction bloquée, pas de saut pendant la glissade.
export function trySlide(e, dir) {
  const d = normalize(dir);
  if (e.slideCd > 0 || e.slideTimer > 0 || !isOnGround(e) || (d.x === 0 && d.z === 0)) return false;
  e.slideTimer = CONFIG.slideDuration;
  e.slideCd = CONFIG.slideCd;
  e.slideDir = d;
  return true;
}

// Tremplins et accélérateurs sous les pieds.
export function checkPads(state, e) {
  const grounded = e.vy === 0 && e.y <= 0.05;
  for (const p of PADS) {
    if (grounded && distance(e.pos, p.pos) < p.r) {
      e.vy = CONFIG.padSpeed;
      e.slideTimer = 0;
      state.events.push({ type: 'pad', id: e.id });
    }
  }
  if (e.boostPadCd > 0) return;
  for (const b of BOOSTS) {
    if (e.y <= 0.5 && distance(e.pos, b.pos) < b.r) {
      e.boostTimer = Math.max(e.boostTimer, CONFIG.boostDuration);
      e.boostMult = Math.max(e.boostTimer > CONFIG.boostDuration ? e.boostMult : 1, CONFIG.boostMult);
      e.boostPadCd = CONFIG.boostPadCooldown;
      state.events.push({ type: 'boost', id: e.id });
    }
  }
}

// Gravité + atterrissage (au sol ou sur une souche).
export function updateVertical(entity, dt) {
  const ground = groundHeightAt(entity.pos);
  if (entity.vy === 0 && entity.y <= ground + 1e-6) { entity.y = ground; return entity; }
  entity.vy -= CONFIG.gravity * dt;
  entity.y += entity.vy * dt;
  if (entity.y <= ground) { entity.y = ground; entity.vy = 0; }
  return entity;
}

export function isHuman(e) {
  return Boolean(e.isPlayer || e.human);
}

// Caché = dans un buisson et pas en l'air.
export function isHidden(e) {
  return (e.y ?? 0) < 1.5 && BUSHES.some((b) => distance(e.pos, b.pos) < b.r);
}

export function speedOf(state, e) {
  const isIt = e.id === state.itId;
  let s = isHuman(e) ? CONFIG.playerSpeed : isIt ? CONFIG.botChaseSpeed : CONFIG.botSpeed;
  s *= PROFILES[e.profile].speed;
  if (e.slideTimer > 0) s *= 1 + (CONFIG.slideStartMult - 1) * (e.slideTimer / CONFIG.slideDuration);
  if (e.boostTimer > 0) s *= e.boostMult;
  if (e.slowTimer > 0) s *= e.slowMult;
  return s;
}

export function applySlow(e, mult, duration) {
  e.slowMult = mult;
  e.slowTimer = Math.max(e.slowTimer, duration * PROFILES[e.profile].slowResist);
}

// Lance une technique (slot = 'move' ou 'special'). Retourne true si elle a été lancée.
export function useAbility(state, e, slot) {
  if (state.over || e.cd[slot] > 0) return false;
  const isIt = e.id === state.itId;
  if (isIt && state.cooldown > 0) return false; // le chasseur figé ne peut rien lancer
  const ab = abilityFor(state, e, slot);
  if (slot === 'move') {
    e.boostTimer = ab.duration;
    e.boostMult = ab.mult;
  } else if (ab.id === 'glu') {
    if ((e.y ?? 0) > groundHeightAt(e.pos) + 0.05) return false; // on pose la glu au sol, pas en l'air
    const mine = state.traps.filter((t) => t.owner === e.id);
    if (mine.length >= CONFIG.maxTrapsPerOwner) state.traps.splice(state.traps.indexOf(mine[0]), 1);
    state.traps.push({ id: ++state.nextTrapId, owner: e.id, pos: { ...e.pos }, ttl: CONFIG.trapLifetime });
  } else if (ab.id === 'rugissement') {
    for (const v of state.entities) {
      if (v.id === e.id) continue;
      const grounded = (v.y ?? 0) <= groundHeightAt(v.pos) + 0.3; // sauter au bon moment fait esquiver
      if (grounded && distance(v.pos, e.pos) <= ab.radius) {
        applySlow(v, ab.slowMult, ab.slowDuration);
        state.events.push({ type: 'slowed', id: v.id, by: 'rugissement' });
      }
    }
  }
  e.cd[slot] = ab.cd * (slot === 'special' ? PROFILES[e.profile].specialCd : 1);
  state.events.push({ type: 'ability', id: e.id, ability: ab.id });
  return true;
}

// Le chasseur qui marche dans une flaque de glu est ralenti (en sautant par-dessus, on l'évite).
export function checkTraps(state) {
  const it = state.entities.find((e) => e.id === state.itId);
  for (let i = state.traps.length - 1; i >= 0; i--) {
    const t = state.traps[i];
    const grounded = it.y <= 0.3;
    if (grounded && distance(it.pos, t.pos) <= CONFIG.trapRadius + it.radius) {
      const ab = ABILITIES.fuyard.special;
      applySlow(it, ab.slowMult, ab.slowDuration);
      state.traps.splice(i, 1);
      state.events.push({ type: 'trap', id: it.id, owner: t.owner });
    }
  }
}

// Direction choisie par un bot :
// - s'il est chasseur, il fonce sur la cible la plus proche ;
// - sinon il fuit le chasseur, en s'écartant des murs et en contournant les obstacles.
export function botDirection(state, bot) {
  const it = state.entities.find((e) => e.id === state.itId);
  let dir;
  if (bot.id === state.itId) {
    const target = nearestOther(state, bot) ?? nearestBush(bot);
    if (!target) return { x: 0, z: 0 };
    dir = normalize({ x: target.pos.x - bot.pos.x, z: target.pos.z - bot.pos.z });
  } else {
    dir = normalize({ x: bot.pos.x - it.pos.x, z: bot.pos.z - it.pos.z });
    // Évitement des murs : plus on est près d'un mur, plus on est poussé vers le centre.
    const half = CONFIG.arenaHalfSize;
    const m = CONFIG.wallMargin;
    const push = (coord) => {
      if (coord > half - m) return -(coord - (half - m)) / m;
      if (coord < -half + m) return (-half + m - coord) / m;
      return 0;
    };
    const px = push(bot.pos.x);
    const pz = push(bot.pos.z);
    if (px !== 0 || pz !== 0) {
      // Ajoute une composante tangentielle pour longer le mur plutôt que de foncer vers le chasseur.
      const tangent = { x: -dir.z, z: dir.x };
      dir = normalize({ x: dir.x + px * 2 + tangent.x * 0.5, z: dir.z + pz * 2 + tangent.z * 0.5 });
    }
  }
  return avoidObstacles(bot, dir);
}

// Cible la plus proche que le bot peut voir (quelqu'un caché dans un buisson n'est vu que de tout près).
export function nearestOther(state, bot) {
  let target = null;
  let best = Infinity;
  for (const e of state.entities) {
    if (e.id === bot.id) continue;
    const d = distance(bot.pos, e.pos);
    if (isHidden(e) && d > CONFIG.hiddenRevealDistance) continue;
    if (d < best) { best = d; target = e; }
  }
  return target;
}

// Sans cible visible, le bot chasseur va fouiller le buisson le plus proche.
function nearestBush(bot) {
  let best = null;
  let bd = Infinity;
  for (const b of BUSHES) {
    const d = distance(bot.pos, b.pos);
    if (d > 1 && d < bd) { bd = d; best = b; }
  }
  return best;
}

// Contourne l'obstacle le plus proche qui barre la route : le bot glisse le long de son bord.
export function avoidObstacles(bot, dir, obstacles = OBSTACLES) {
  if (dir.x === 0 && dir.z === 0) return dir;
  let block = null;
  let bestGap = Infinity;
  for (const o of obstacles) {
    if ((bot.y ?? 0) >= o.h) continue;
    const to = { x: o.pos.x - bot.pos.x, z: o.pos.z - bot.pos.z };
    const gap = Math.hypot(to.x, to.z) - o.r - bot.radius;
    const n = normalize(to);
    const ahead = dir.x * n.x + dir.z * n.z;
    if (gap < 2 && ahead > 0.3 && gap < bestGap) { bestGap = gap; block = { to, n, o }; }
  }
  if (!block) { bot.avoid = null; return dir; }
  const { to, n, o } = block;
  // Contourne par le côté le plus proche, et garde ce côté tant qu'on longe le même obstacle (sinon il hésite).
  let side = bot.avoid?.o === o ? bot.avoid.side : (dir.x * to.z - dir.z * to.x >= 0 ? 1 : -1);
  bot.avoid = { o, side };
  const tangent = { x: -n.z * side, z: n.x * side };
  return normalize({ x: tangent.x + dir.x * 0.2, z: tangent.z + dir.z * 0.2 });
}

// Décisions des bots pour les techniques. rand() permet de rendre les sauts moins prévisibles.
export function botActions(state, bot, dt = 1 / 60, rand = Math.random) {
  const actions = { jump: false, move: false, special: false };
  if (bot.id === state.itId) {
    const target = nearestOther(state, bot);
    if (!target) return actions;
    const d = distance(bot.pos, target.pos);
    if (d < 5 && d > 1.4) actions.move = true;
    if (d < 6 && d > 3 && bot.cd.move > 0) actions.slide = true;
    const near = state.entities.filter((e) => e.id !== bot.id && distance(e.pos, bot.pos) <= ABILITIES.chasseur.special.radius).length;
    if (near >= 2 || d < 3.5) actions.special = true;
    // Saute par-dessus une flaque de glu juste devant
    const dir = normalize({ x: target.pos.x - bot.pos.x, z: target.pos.z - bot.pos.z });
    for (const t of state.traps) {
      const to = { x: t.pos.x - bot.pos.x, z: t.pos.z - bot.pos.z };
      const dt2 = Math.hypot(to.x, to.z);
      const n = normalize(to);
      if (dt2 < 2.4 && dt2 > 0.8 && dir.x * n.x + dir.z * n.z > 0.7) actions.jump = true;
    }
  } else {
    const it = state.entities.find((e) => e.id === state.itId);
    const d = distance(bot.pos, it.pos);
    if (d < 4.5) actions.move = true;
    if (d < 7) actions.special = true;
    if (d < 1.9 && rand() < 6 * dt) actions.jump = true; // esquive de dernière seconde
    else if (d < 3.2 && bot.cd.move > 0 && rand() < 3 * dt) actions.slide = true; // glissade quand le sprint recharge
  }
  return actions;
}

// humans (multijoueur) : [{ id, name, profile, skin, stats }]. Sans humans : partie solo avec le joueur « joueur ».
export function createGame({ bots = 3, duration = CONFIG.duration, seed = Date.now(), itId, profile = 'rapide', skin, stats, humans } = {}) {
  const rng = createRng(seed);
  const profileIds = Object.keys(PROFILES);
  const entities = [];
  const people = humans ?? [{ id: 'joueur', name: 'Toi', profile, skin, stats, local: true }];
  const total = bots + people.length;
  for (let i = 0; i < total; i++) {
    const h = people[i];
    // Places en anneau autour du rocher central, entre les obstacles, avec un petit décalage aléatoire.
    const angle = (i / total) * Math.PI * 2 + rng() * 0.4;
    const r = 8.5 + rng() * 2;
    const prof = h ? (PROFILES[h.profile] ? h.profile : 'rapide') : profileIds[Math.floor(rng() * profileIds.length)];
    const botNum = i - people.length + 1;
    entities.push({
      id: h ? h.id : `bot${botNum}`,
      name: h ? h.name : `Bot ${botNum}`,
      isPlayer: Boolean(h?.local),
      human: Boolean(h),
      profile: prof,
      skin: (h ? resolveSkin(prof, h.skin, h.stats) : pickBotSkin(prof, rng)).id,
      pos: { x: Math.cos(angle) * r, z: Math.sin(angle) * r },
      y: 0,
      vy: 0,
      radius: CONFIG.radius,
      facing: 0,
      cd: { move: 0, special: 0 },
      boostTimer: 0, boostMult: 1,
      slowTimer: 0, slowMult: 1,
      slideTimer: 0, slideCd: 0, slideDir: { x: 0, z: 0 },
      boostPadCd: 0,
    });
  }
  const startIt = itId ?? entities[Math.floor(rng() * entities.length)].id;
  const scores = Object.fromEntries(entities.map((e) => [e.id, 0]));
  return {
    entities,
    obstacles: OBSTACLES,
    bushes: BUSHES,
    pads: PADS,
    boosts: BOOSTS,
    traps: [],
    nextTrapId: 0,
    itId: startIt,
    timeLeft: duration,
    duration,
    cooldown: CONFIG.tagCooldown, // le premier chasseur compte aussi avant de partir
    scores,                        // secondes passées en tant que chasseur (le plus petit score gagne)
    tags: 0,
    over: false,
    winnerId: null,
    events: [],
    rand: rng,
  };
}

// Essaie de faire passer le rôle de chasseur. Retourne l'id du nouveau chasseur, ou null.
export function tryTag(state) {
  if (state.cooldown > 0 || state.over) return null;
  const it = state.entities.find((e) => e.id === state.itId);
  for (const e of state.entities) {
    if (e.id === it.id) continue;
    if (isTouching(it, e)) {
      state.events.push({ type: 'tag', from: it.id, to: e.id, at: state.duration - state.timeLeft });
      state.itId = e.id;
      state.cooldown = CONFIG.tagCooldown;
      state.tags += 1;
      // Le nouveau chasseur perd ses bonus en cours ; l'ancien repart sans ralentissement.
      e.boostTimer = 0;
      it.slowTimer = 0;
      return e.id;
    }
  }
  return null;
}

export function getWinner(state) {
  let best = null;
  for (const e of state.entities) {
    if (best === null || state.scores[e.id] < state.scores[best]) best = e.id;
  }
  return best;
}

// Avance la partie de dt secondes.
// input = { x, z, jump, move, special, slide, facing } : commandes du joueur solo,
// ou { byId: { idJoueur: {...}, ... } } en multijoueur (une commande par joueur humain).
export function step(state, input = { x: 0, z: 0 }, dt = 1 / 60) {
  if (state.over) return state;
  dt = Math.min(dt, Math.max(0, state.timeLeft)); // ne compte pas au-delà de la fin
  state.events = [];
  state.timeLeft -= dt;
  state.scores[state.itId] += dt;
  state.cooldown = Math.max(0, state.cooldown - dt);

  for (const e of state.entities) {
    e.cd.move = Math.max(0, e.cd.move - dt);
    e.cd.special = Math.max(0, e.cd.special - dt);
    e.boostTimer = Math.max(0, e.boostTimer - dt);
    e.slowTimer = Math.max(0, e.slowTimer - dt);
    e.slideTimer = Math.max(0, e.slideTimer - dt);
    e.slideCd = Math.max(0, e.slideCd - dt);
    e.boostPadCd = Math.max(0, e.boostPadCd - dt);

    const human = isHuman(e);
    const inp = human ? (input.byId ? input.byId[e.id] ?? {} : input) : null;
    const actions = human ? inp : botActions(state, e, dt, state.rand ?? Math.random);
    let dir = human ? { x: inp.x ?? 0, z: inp.z ?? 0 } : botDirection(state, e);
    if (human && typeof inp.facing === 'number') e.facing = inp.facing; // en vue 1re personne, le corps suit le regard
    const frozen = e.id === state.itId && state.cooldown > 0; // le nouveau chasseur compte jusqu'à 1,5 s

    if (!frozen) {
      if (actions.move) useAbility(state, e, 'move');
      if (actions.special) useAbility(state, e, 'special');
      if (actions.slide && trySlide(e, dir)) state.events.push({ type: 'slide', id: e.id });
      if (e.slideTimer > 0) dir = e.slideDir;
      else if (actions.jump && tryJump(e)) state.events.push({ type: 'jump', id: e.id });
      const keepFacing = human && typeof inp.facing === 'number';
      const f = e.facing;
      moveEntity(e, dir, speedOf(state, e), dt);
      if (keepFacing) e.facing = f;
      resolveObstacles(e);
    }
    updateVertical(e, dt);
    checkPads(state, e);
  }

  for (const t of state.traps) t.ttl -= dt;
  state.traps = state.traps.filter((t) => t.ttl > 0);
  checkTraps(state);
  tryTag(state);

  if (state.timeLeft <= 1e-9) {
    state.timeLeft = 0;
    state.over = true;
    state.winnerId = getWinner(state);
    state.events.push({ type: 'end', winnerId: state.winnerId });
  }
  return state;
}

// Transforme les touches pressées en direction LOCALE (par rapport au regard) :
// z = -1 avancer, z = +1 reculer, x = -1 pas chassé à gauche, x = +1 à droite.
// ZQSD (AZERTY) = WASD (QWERTY) car on lit la position physique des touches.
export function inputFromKeys(keys) {
  const has = (...codes) => codes.some((c) => keys.has(c));
  let x = 0;
  let z = 0;
  if (has('KeyW', 'ArrowUp')) z -= 1;      // KeyW = touche Z sur clavier AZERTY
  if (has('KeyS', 'ArrowDown')) z += 1;
  if (has('KeyA')) x -= 1;                 // KeyA = touche Q sur clavier AZERTY
  if (has('KeyD')) x += 1;
  return normalize({ x, z });
}

// Flèches gauche / droite : tourner la tête (pour jouer sans souris). -1 = gauche, +1 = droite.
export function turnFromKeys(keys) {
  return (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
}

// Convertit une direction locale en direction dans l'arène, selon l'angle du regard (yaw, en radians).
// yaw = 0 : on regarde vers -Z. yaw augmente quand on tourne vers la gauche (convention Three.js).
export function toWorldDirection(local, yaw) {
  const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  return normalize({ x: right.x * local.x - fwd.x * local.z, z: right.z * local.x - fwd.z * local.z });
}

// Angle d'orientation du corps (modèle qui regarde vers +Z) quand on regarde avec l'angle yaw.
export function facingFromYaw(yaw) {
  return yaw + Math.PI;
}

// Pitch (regarder en haut / en bas) limité pour ne pas se retourner.
export function clampPitch(pitch) {
  const max = Math.PI / 2 - 0.15;
  return Math.max(-max, Math.min(max, pitch));
}

// Radar : position d'une entité relative au joueur, tournée pour que « devant » soit en haut.
// Renvoie {x, y} en unités d'arène (y négatif = devant), ou null si hors de portée.
export function radarPoint(player, other, yaw, range = 25) {
  const dx = other.pos.x - player.pos.x;
  const dz = other.pos.z - player.pos.z;
  if (Math.hypot(dx, dz) > range) return null;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: dx * c - dz * s, y: dx * s + dz * c };
}

// Touches des techniques : Espace = saut, Maj = technique de déplacement, E = technique spéciale.
export function actionsFromKeys(pressed) {
  return {
    jump: pressed.has('Space'),
    move: pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
    special: pressed.has('KeyE'),
    slide: pressed.has('KeyC'),
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
