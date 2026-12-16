// Vérifie que tous les cas MANUELS de FICHE_DE_TEST.md ont le résultat « OK ».
// Si un seul cas est « À faire » ou « KO », le script échoue et Render ne déploie pas.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function verifierFiche(markdown) {
  const lignes = markdown.split(/\r?\n/).filter((l) => /^\|\s*M\d+\s*\|/.test(l));
  const cas = lignes.map((l) => {
    const cols = l.split('|').map((c) => c.trim()).filter((_, i, a) => i > 0 && i < a.length - 1);
    return { id: cols[0], titre: cols[1], resultat: cols[cols.length - 1] };
  });
  const nonValides = cas.filter((c) => c.resultat.toUpperCase() !== 'OK');
  return { total: cas.length, nonValides };
}

// Lancé directement (npm run verifier-fiche) ? Comparaison de chemins qui marche aussi sous Windows.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { total, nonValides } = verifierFiche(readFileSync(new URL('../FICHE_DE_TEST.md', import.meta.url), 'utf8'));
  if (total === 0) {
    console.error('Aucun cas manuel trouvé dans FICHE_DE_TEST.md.');
    process.exit(1);
  }
  if (nonValides.length) {
    console.error(`Fiche de test NON validée : ${nonValides.length} cas sur ${total} ne sont pas « OK ».`);
    for (const c of nonValides) console.error(`  - ${c.id} ${c.titre} : ${c.resultat}`);
    process.exit(1);
  }
  console.log(`Fiche de test validée : ${total}/${total} cas manuels OK.`);
}
