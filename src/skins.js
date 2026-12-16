// Skins : chaque personnage (Rapide, Sauteur, Costaud) a son modèle 3D et 3 skins.
// Le 1er skin est offert ; les autres se débloquent avec les victoires (sauvegardées dans le navigateur).
// Logique pure, testée dans tests/skins.test.js.

export const MODELS = Object.freeze({
  mannequin: { id: 'mannequin', file: 'models/mannequin.glb', yawOffset: 0, anims: { idle: 'idle', walk: 'walk', run: 'run' } },
  soldat: { id: 'soldat', file: 'models/soldat.glb', yawOffset: Math.PI, // ce modèle regarde vers -Z
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run' } },
});

// surface / joints : couleurs des deux matériaux du mannequin.
// tint / emissive : teinte appliquée par-dessus la texture du soldat.
export const SKINS = Object.freeze([
  { id: 'eclair',   nom: 'Éclair bleu',   profile: 'rapide',  model: 'mannequin', winsNeeded: 0, surface: '#2f7de1', joints: '#e8eef5' },
  { id: 'neon',     nom: 'Néon',          profile: 'rapide',  model: 'mannequin', winsNeeded: 1, surface: '#14d6c5', joints: '#ff2bd6', emissive: '#0a3d38' },
  { id: 'or',       nom: 'Or',            profile: 'rapide',  model: 'mannequin', winsNeeded: 3, surface: '#d4a017', joints: '#fff3c4', metal: 0.8 },
  { id: 'grenouille', nom: 'Grenouille',  profile: 'sauteur', model: 'mannequin', winsNeeded: 0, surface: '#5ccf3a', joints: '#1d4d12' },
  { id: 'corail',   nom: 'Corail',        profile: 'sauteur', model: 'mannequin', winsNeeded: 1, surface: '#ff7a59', joints: '#ffe0c2' },
  { id: 'nuit',     nom: 'Nuit étoilée',  profile: 'sauteur', model: 'mannequin', winsNeeded: 3, surface: '#1b1f4b', joints: '#ffd23f', emissive: '#2a2200' },
  { id: 'soldat',   nom: 'Soldat',        profile: 'costaud', model: 'soldat',    winsNeeded: 0, tint: '#ffffff' },
  { id: 'desert',   nom: 'Désert',        profile: 'costaud', model: 'soldat',    winsNeeded: 1, tint: '#d9a95f', emissive: '#2a1a00' },
  { id: 'arctique', nom: 'Arctique',      profile: 'costaud', model: 'soldat',    winsNeeded: 3, tint: '#a9c8ff', emissive: '#4a5f80' },
]);

export function skinsFor(profile) {
  return SKINS.filter((s) => s.profile === profile);
}

export function getSkin(id) {
  return SKINS.find((s) => s.id === id) ?? null;
}

export function defaultSkin(profile) {
  return skinsFor(profile).find((s) => s.winsNeeded === 0);
}

export function isUnlocked(skin, stats = { wins: 0 }) {
  return (stats.wins ?? 0) >= skin.winsNeeded;
}

// Renvoie le skin demandé s'il va avec ce personnage et qu'il est débloqué, sinon le skin de base.
export function resolveSkin(profile, skinId, stats) {
  const s = getSkin(skinId);
  if (s && s.profile === profile && isUnlocked(s, stats)) return s;
  return defaultSkin(profile);
}

// Les bots portent n'importe quel skin de leur personnage (ça donne envie de les débloquer).
export function pickBotSkin(profile, rng = Math.random) {
  const list = skinsFor(profile);
  return list[Math.floor(rng() * list.length)];
}

// Met à jour les statistiques après une partie. Retourne { stats, newlyUnlocked }.
export function recordResult(stats, won) {
  const before = { games: stats?.games ?? 0, wins: stats?.wins ?? 0 };
  const after = { games: before.games + 1, wins: before.wins + (won ? 1 : 0) };
  const newlyUnlocked = SKINS.filter((s) => !isUnlocked(s, before) && isUnlocked(s, after));
  return { stats: after, newlyUnlocked };
}

// Lecture / écriture tolérantes (le stockage peut être absent ou corrompu).
export function parseStats(raw) {
  try {
    const o = JSON.parse(raw);
    const games = Number.isInteger(o?.games) && o.games >= 0 ? o.games : 0;
    const wins = Number.isInteger(o?.wins) && o.wins >= 0 ? Math.min(o.wins, games) : 0;
    return { games, wins };
  } catch {
    return { games: 0, wins: 0 };
  }
}
