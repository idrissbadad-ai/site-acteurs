# Touche touche 3D

Jeu de chat (touche touche) en 3D **à la 1re personne** dans le navigateur, fait avec [Three.js](https://threejs.org/), avec des personnages humains animés et des skins.
Tu joues contre 1 à 5 bots. Le **chasseur** (rouge, avec des oreilles) doit toucher quelqu'un pour lui passer le rôle.
Après un passage, le nouveau chasseur clignote 1,5 s, figé, et ne peut pas retoucher tout de suite.
Quand le chrono (1:30) arrive à zéro, celui qui a été chasseur **le moins longtemps** gagne.

La carte fait 68 × 68. Elle contient des rochers (infranchissables), des souches (on peut sauter dessus), des **buissons** (on s'y cache des bots), des **tremplins** orange (gros saut) et des **accélérateurs** jaunes. Un saut au bon moment fait esquiver un contact ; **C** lance une glissade rapide.

Une musique de fond rap (beat « boom bap » original, fabriqué en direct par le navigateur, voir `src/music.js`) et des bruitages accompagnent la partie ; **M** coupe ou remet la musique.

## Multijoueur

Dans l'onglet **Multijoueur** de l'accueil : choisir un pseudo, **Créer un salon** (un code de 4 lettres s'affiche) ou entrer le code d'un ami et **Rejoindre**. L'hôte choisit le nombre de bots puis lance la partie (jusqu'à 6 joueurs et 8 participants). Le serveur (`server.js`, WebSocket sur `/ws`) fait tourner la partie avec la même logique que le solo et envoie l'état 30 fois par seconde. Pas de compte ni de mot de passe : le pseudo suffit.

Le multijoueur a besoin du serveur Node : il marche avec `npm start` (en local) et sur Render, mais pas dans l'aperçu statique.

| Touche | Fuyard | Chasseur |
|--------|--------|----------|
| Espace | Saut | Saut |
| Maj | Sprint : ×1,6 pendant 1,5 s (recharge 5 s) | Bond : ×2,6 pendant 0,35 s (recharge 4 s) |
| E | Flaque de glu : le chasseur qui marche dedans est ralenti (recharge 7 s) | Rugissement : ralentit les fuyards au sol dans un rayon de 6 (recharge 8 s) |

Personnages : **Rapide** (+12 % de vitesse), **Sauteur** (saute 20 % plus haut, techniques E rechargées 30 % plus vite), **Costaud** (ralentissements deux fois plus courts). Les bots ont un personnage au hasard et utilisent aussi toutes les techniques.

Vue à la 1re personne : la souris fait regarder (clic dans le jeu pour la capturer), ZQSD (AZERTY) / WASD (QWERTY) pour avancer et faire des pas chassés, flèches gauche/droite pour tourner, V pour passer en 3e personne, Échap pour la pause. Un radar en haut à gauche montre le chasseur (rouge). Sur téléphone : joystick, glisser pour regarder, boutons des techniques.

## Personnages et skins

| Personnage | Modèle 3D | Skin offert | Après 1 victoire | Après 3 victoires |
|-----------|-----------|-------------|------------------|-------------------|
| Rapide | Mannequin | Éclair bleu | Néon | Or |
| Sauteur | Mannequin | Grenouille | Corail | Nuit étoilée |
| Costaud | Soldat | Soldat | Désert | Arctique |

Les victoires sont gardées dans le navigateur (localStorage). Les bots portent des skins au hasard parmi ceux de leur personnage.

Les modèles 3D (`public/models/`) viennent des exemples officiels de Three.js (personnages Mixamo, avec animations repos / marche / course). Avant une diffusion publique, vérifier que leurs conditions d'utilisation conviennent, ou les remplacer par vos propres modèles glTF : il suffit de changer `MODELS` dans `src/skins.js`.

## Lancer en local

```bash
npm install
npm start          # puis ouvrir http://localhost:3000
npm test           # tests automatiques (Vitest)
npm run verifier-fiche   # vérifie que la fiche de test manuelle est entièrement à « OK »
```

## Organisation

| Fichier | Rôle |
|---------|------|
| `src/rooms.js` | Salons multijoueur (codes, hôte, commandes, état envoyé). |
| `src/music.js` | Partition du beat rap. `public/audio.js` la joue. |
| `src/skins.js` | Modèles 3D, skins, déblocage par victoires. |
| `public/models/` | Modèles 3D animés (glTF). |
| `src/logic.js` | Toute la logique du jeu (déplacements, saut, obstacles, techniques, personnages, bots, chrono, score). Sans Three.js, donc testable. |
| `public/` | La page web, le rendu 3D (`main.js`) et le style. |
| `server.js` | Petit serveur Node sans dépendance, utilisé en local et sur Render. |
| `tests/` | Tests automatiques : logique (T..), serveur (S..), barrière de déploiement (F..). |
| `FICHE_DE_TEST.md` | La fiche de test : liste des tests automatiques et cas manuels à valider. |
| `scripts/verifier-fiche.js` | Échoue tant qu'un cas manuel de la fiche n'est pas « OK ». |
| `render.yaml` | Configuration de déploiement Render. |
| `.github/workflows/tests.yml` | Lance les tests sur GitHub à chaque envoi. |

## Déploiement sur Render, seulement si la fiche est validée

1. Remplir `FICHE_DE_TEST.md` : passer chaque cas manuel (M01 à M47) à `OK` après l'avoir testé.
2. Envoyer le code sur GitHub. Le workflow « Tests » lance `npm test` puis `npm run verifier-fiche`.
3. Render (Blueprint `render.yaml`) attend que ces vérifications soient vertes (`autoDeployTrigger: checksPass`),
   puis relance les mêmes vérifications pendant la construction. Si l'une échoue, rien n'est mis en ligne et
   l'ancienne version reste en place.
