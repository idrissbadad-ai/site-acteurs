import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { MODELS, SKINS, skinsFor, getSkin, defaultSkin, isUnlocked, resolveSkin, pickBotSkin, recordResult, parseStats } from '../src/skins.js';
import { PROFILES, createGame, createRng } from '../src/logic.js';

describe('Skins', () => {
  it('K01 chaque personnage a 3 skins, dont 1 offert, et les identifiants sont uniques', () => {
    for (const p of Object.keys(PROFILES)) {
      expect(skinsFor(p)).toHaveLength(3);
      expect(skinsFor(p).filter((s) => s.winsNeeded === 0)).toHaveLength(1);
    }
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length);
  });
  it('K02 chaque skin utilise un modèle 3D existant et des couleurs valides', () => {
    const hex = /^#[0-9a-f]{6}$/i;
    for (const s of SKINS) {
      expect(MODELS[s.model], s.id).toBeDefined();
      const colors = s.model === 'mannequin' ? [s.surface, s.joints] : [s.tint];
      if (s.emissive) colors.push(s.emissive);
      for (const c of colors) expect(c, s.id).toMatch(hex);
    }
  });
  it('K03 les fichiers des modèles 3D sont présents et sont de vrais fichiers glTF binaires', () => {
    for (const m of Object.values(MODELS)) {
      const file = new URL(`../public/${m.file}`, import.meta.url);
      expect(existsSync(file), m.file).toBe(true);
      expect(readFileSync(file).subarray(0, 4).toString()).toBe('glTF');
    }
  });
  it('K04 les modèles contiennent les animations repos / marche / course attendues', () => {
    for (const m of Object.values(MODELS)) {
      const buf = readFileSync(new URL(`../public/${m.file}`, import.meta.url));
      const len = buf.readUInt32LE(12);
      const json = JSON.parse(buf.subarray(20, 20 + len).toString());
      const names = json.animations.map((a) => a.name);
      for (const a of Object.values(m.anims)) expect(names, m.file).toContain(a);
    }
  });
  it('K11 chaque modèle précise sa correction d\'orientation (le soldat est retourné)', () => {
    expect(MODELS.mannequin.yawOffset).toBe(0);
    expect(MODELS.soldat.yawOffset).toBeCloseTo(Math.PI);
  });
  it('K05 déblocage : 0 victoire = skin offert seulement ; 1 victoire = 2 skins ; 3 victoires = tous', () => {
    const count = (wins) => SKINS.filter((s) => isUnlocked(s, { wins })).length;
    expect(count(0)).toBe(3);
    expect(count(1)).toBe(6);
    expect(count(2)).toBe(6);
    expect(count(3)).toBe(9);
  });
  it('K06 un skin verrouillé ou d\'un autre personnage est remplacé par le skin de base', () => {
    expect(resolveSkin('rapide', 'or', { wins: 0 }).id).toBe('eclair');
    expect(resolveSkin('rapide', 'or', { wins: 3 }).id).toBe('or');
    expect(resolveSkin('rapide', 'soldat', { wins: 9 }).id).toBe('eclair');
    expect(resolveSkin('costaud', 'inconnu').id).toBe('soldat');
    expect(defaultSkin('sauteur').id).toBe('grenouille');
    expect(getSkin('nope')).toBeNull();
  });
  it('K07 une victoire est comptée et annonce les skins débloqués', () => {
    let r = recordResult({ games: 0, wins: 0 }, true);
    expect(r.stats).toEqual({ games: 1, wins: 1 });
    expect(r.newlyUnlocked.map((s) => s.id).sort()).toEqual(['corail', 'desert', 'neon']);
    r = recordResult(r.stats, false);
    expect(r.stats).toEqual({ games: 2, wins: 1 });
    expect(r.newlyUnlocked).toEqual([]);
    r = recordResult({ games: 5, wins: 2 }, true);
    expect(r.newlyUnlocked.map((s) => s.id).sort()).toEqual(['arctique', 'nuit', 'or']);
  });
  it('K08 des statistiques sauvegardées absentes ou abîmées ne cassent rien', () => {
    expect(parseStats(null)).toEqual({ games: 0, wins: 0 });
    expect(parseStats('pas du json')).toEqual({ games: 0, wins: 0 });
    expect(parseStats('{"games":4,"wins":9}')).toEqual({ games: 4, wins: 4 }); // pas plus de victoires que de parties
    expect(parseStats('{"games":-1,"wins":"3"}')).toEqual({ games: 0, wins: 0 });
    expect(parseStats('{"games":7,"wins":2}')).toEqual({ games: 7, wins: 2 });
  });
  it('K09 dans une partie, le joueur porte son skin et chaque bot un skin de son personnage', () => {
    const g = createGame({ bots: 5, seed: 4, profile: 'costaud', skin: 'desert', stats: { wins: 1 } });
    expect(g.entities[0].skin).toBe('desert');
    for (const e of g.entities) expect(getSkin(e.skin).profile).toBe(e.profile);
    const locked = createGame({ bots: 1, seed: 4, profile: 'costaud', skin: 'arctique', stats: { wins: 0 } });
    expect(locked.entities[0].skin).toBe('soldat');
  });
  it('K10 les bots peuvent porter tous les skins de leur personnage', () => {
    const rng = createRng(9);
    const seen = new Set();
    for (let i = 0; i < 200; i++) seen.add(pickBotSkin('sauteur', rng).id);
    expect([...seen].sort()).toEqual(['corail', 'grenouille', 'nuit']);
  });
});
