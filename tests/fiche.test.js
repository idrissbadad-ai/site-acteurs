import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { verifierFiche } from '../scripts/verifier-fiche.js';

const fiche = (resultats) => [
  '| Id | Cas | Étapes | Attendu | Résultat |',
  '|----|-----|--------|---------|----------|',
  ...resultats.map((r, i) => `| M0${i + 1} | Cas ${i + 1} | ... | ... | ${r} |`),
  '| P01 | Après déploiement | ... | ... | À faire |',
].join('\n');

describe('Barrière de déploiement (fiche de test)', () => {
  it('F01 bloque si un cas manuel est « À faire »', () => {
    expect(verifierFiche(fiche(['OK', 'À faire'])).nonValides).toHaveLength(1);
  });
  it('F02 bloque si un cas manuel est « KO »', () => {
    expect(verifierFiche(fiche(['KO', 'OK'])).nonValides.map((c) => c.id)).toEqual(['M01']);
  });
  it('F03 laisse passer quand tous les cas manuels sont « OK » (les cas P ne comptent pas)', () => {
    expect(verifierFiche(fiche(['OK', 'ok', 'OK']))).toEqual({ total: 3, nonValides: [] });
  });
  it('F05 une fiche avec des fins de ligne Windows (CRLF) est lue pareil', () => {
    const crlf = fiche(['OK', 'KO']).replace(/\n/g, '\r\n');
    expect(verifierFiche(crlf)).toEqual(verifierFiche(fiche(['OK', 'KO'])));
  });
  it('F04 la vraie fiche contient bien des cas manuels lisibles', () => {
    const { total } = verifierFiche(readFileSync(new URL('../FICHE_DE_TEST.md', import.meta.url), 'utf8'));
    expect(total).toBeGreaterThanOrEqual(10);
  });
});
