// TEST QUI ÉCHOUE VOLONTAIREMENT
// But : vérifier que la barrière de déploiement fonctionne. Avec ce fichier dans le dépôt,
// le workflow GitHub « Tests » doit passer au rouge et Render ne doit RIEN déployer.
// Pour revenir à la normale : supprimer ce fichier, puis pousser.
import { describe, it, expect } from 'vitest';

describe('Échec volontaire (test de la barrière Render)', () => {
  it('X01 échoue exprès pour bloquer le déploiement', () => {
    expect('le déploiement doit être bloqué').toBe('ce test ne doit jamais passer');
  });
});
