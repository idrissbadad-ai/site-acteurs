# Fiche de test : Touche touche 3D

Version testée : 1.3.0 · Testeur : ________ · Date : ________ · Navigateur : ________

Cette fiche a deux parties.

1. **Tests automatiques (T01 à T58, K01 à K11, R01 à R11, W01 à W03, A01 à A04, S01 à S06, F01 à F05)** : lancés par `npm test`, sur chaque envoi GitHub et pendant la construction sur Render. Rien à remplir à la main.
2. **Tests manuels (M01 à M47)** : à faire dans le navigateur. Remplir la colonne « Résultat » avec `OK`, `KO` ou laisser `À faire`.

**Règle de mise en ligne :** Render ne déploie que si les tests automatiques passent **et** que tous les cas manuels sont à `OK` (vérifié par `npm run verifier-fiche`). Un seul `KO` ou `À faire` bloque le déploiement.

## 1. Tests automatiques

| Id | Ce qui est vérifié |
|----|--------------------|
| T01 | Calcul de distance entre deux points |
| T02 | Normalisation d'une direction (et direction nulle) |
| T03 | Le hasard est reproductible avec la même graine |
| T04 | Un personnage ne peut pas sortir de l'arène |
| T05 | Vitesse et direction de déplacement correctes |
| T06 | La diagonale n'est pas plus rapide que la ligne droite |
| T07 | Sans touche pressée, le personnage reste immobile |
| T08 | ZQSD (AZERTY) / WASD et flèches haut-bas donnent la direction ; flèches gauche-droite font tourner |
| T09 | Le joueur et le bon nombre de bots sont créés dans l'arène |
| T10 | Un seul chat au départ, scores à zéro, chrono plein |
| T11 | Personne ne commence collé à quelqu'un ni dans un obstacle (50 parties testées) |
| T12 | Toucher quelqu'un lui passe le rôle de chat |
| T13 | Pas de passage sans contact |
| T14 | Pas de « retouche » immédiate par le nouveau chat |
| T15 | Après le délai de 1,5 s, le nouveau chat peut toucher |
| T16 | Un bot chat poursuit la cible la plus proche |
| T17 | Un bot qui n'est pas chat fuit le chat |
| T18 | Un bot coincé contre un mur longe le mur au lieu d'y foncer |
| T19 | Un bot chasseur contourne le rocher central et attrape un joueur immobile |
| T20 | Le nouveau chat (bot) reste figé pendant le délai |
| T21 | Le chrono descend et le chat accumule du temps |
| T22 | Fin à 0 s, le gagnant est celui qui a été chat le moins longtemps |
| T23 | Une partie terminée ne bouge plus |
| T24 | Calcul du gagnant |
| T25 | Affichage du chrono en minutes:secondes |
| T26 | 3 parties complètes simulées : personne ne sort de l'arène ni n'entre dans un rocher, le rôle circule |
| T27 | Le saut monte puis retombe, pas de double saut en l'air |
| T28 | Hauteur du saut ≈ 1,5 ; le Sauteur saute plus haut |
| T29 | Un saut fait esquiver le contact |
| T30 | On ne traverse pas un rocher |
| T31 | Une souche bloque au sol, mais on peut sauter dessus et y rester |
| T32 | Un bot chasseur contourne un rocher pour attraper sa cible |
| T33 | Sprint : vitesse ×1,6 pendant 1,5 s, recharge 5 s |
| T34 | Flaque de glu posée sous le fuyard, 2 maximum par joueur |
| T35 | La glu ralentit le chasseur qui marche dedans, puis disparaît |
| T36 | Sauter par-dessus la glu évite le ralentissement ; les fuyards ne la déclenchent pas |
| T37 | Une flaque disparaît après 12 s |
| T38 | Les techniques changent quand on change de rôle |
| T39 | Bond : vitesse ×2,6 pendant 0,35 s |
| T40 | Rugissement : ralentit les fuyards au sol à moins de 6, pas ceux en l'air ni les lointains |
| T41 | Le chasseur figé ne peut lancer aucune technique |
| T42 | Atouts des personnages Rapide, Sauteur, Costaud |
| T43 | Un bot fuyard sprinte et pose de la glu quand le chasseur approche |
| T44 | Un bot chasseur bondit, rugit et saute par-dessus la glu |
| T45 | Espace, Maj et E déclenchent les bonnes actions |
| T46 | Le nouveau chasseur perd son sprint en cours |
| T47 | Vue 1re personne : « avancer » va dans la direction du regard |
| T48 | Pas chassés et recul relatifs au regard |
| T49 | Le corps du joueur suit le regard |
| T50 | On ne peut pas regarder au-delà de la verticale |
| T51 | Radar : devant = en haut, les lointains n'apparaissent pas |
| T52 | Carte agrandie (68 × 68), éléments dans l'arène et sans chevauchement |
| T53 | On est caché dans un buisson (sauf en sautant haut) |
| T54 | Un bot chasseur ne voit pas un joueur caché, sauf de tout près, et fouille les buissons |
| T55 | Un tremplin propulse très haut |
| T56 | Un accélérateur donne un coup de vitesse, une fois toutes les 1,5 s |
| T57 | Glissade : rapide au départ, direction bloquée, recharge 3 s, pas de saut pendant |
| T58 | Partie à plusieurs humains, chacun piloté par sa commande |
| K01 | 3 skins par personnage, dont 1 offert, identifiants uniques |
| K02 | Chaque skin utilise un modèle existant et des couleurs valides |
| K03 | Les fichiers des modèles 3D sont présents et valides |
| K04 | Les modèles ont les animations repos / marche / course |
| K05 | Déblocage : 1 skin par personnage au départ, 2 après 1 victoire, tous après 3 |
| K06 | Un skin verrouillé ou d'un autre personnage est remplacé par le skin de base |
| K07 | Une victoire est comptée et annonce les skins débloqués |
| K08 | Des statistiques sauvegardées abîmées ne cassent rien |
| K09 | Le joueur porte son skin, chaque bot un skin de son personnage |
| K10 | Les bots peuvent porter tous les skins |
| K11 | Chaque modèle est orienté dans le bon sens |
| R01 | Pseudo nettoyé, 2 à 16 caractères, sans balises |
| R02 | Créer un salon donne un code de 4 lettres, le créateur est l'hôte |
| R03 | Rejoindre avec le code (majuscules ou minuscules) |
| R04 | Refus clairs : code inconnu, salon complet, pseudo pris, partie en cours |
| R05 | Seul l'hôte lance la partie et règle les bots |
| R06 | Il faut au moins 2 participants |
| R07 | Les commandes de chaque joueur font bouger son personnage, aucune action perdue |
| R08 | Commandes invalides ignorées ou bornées |
| R09 | Un joueur qui part est remplacé par un bot, l'hôte est transmis, salon vide fermé |
| R10 | Fin de partie : retour au salon, on peut relancer |
| R11 | L'état envoyé est compact et complet |
| W01 | Deux vrais clients WebSocket rejoignent un salon, lancent une partie (hasard fixé) et voient les déplacements de l'autre |
| W02 | Erreurs renvoyées en français |
| W03 | Quand l'hôte se déconnecte, l'autre devient hôte |
| A01 | Musique : tempo rap (80 à 100 BPM), mesures de 16 pas |
| A02 | Grosse caisse sur le 1er temps, caisse claire sur les temps 2 et 4 |
| A03 | Notes et durées justes (swing compris) |
| A04 | Accords et basse en boucle sur 4 mesures |
| S01 | Le serveur affiche la page du jeu |
| S02 | `/healthz` répond « ok » (utilisé par Render) |
| S03 | La logique du jeu et Three.js sont bien servis |
| S04 | Une page inconnue renvoie une erreur 404 |
| S05 | Impossible de lire des fichiers hors des dossiers publics |
| S06 | Les modèles 3D et les modules Three.js complémentaires sont servis |
| F01 | La barrière bloque si un cas manuel est « À faire » |
| F02 | La barrière bloque si un cas manuel est « KO » |
| F03 | La barrière laisse passer quand tous les cas manuels sont « OK » |
| F04 | La vraie fiche contient bien des cas manuels lisibles |
| F05 | Une fiche avec des fins de ligne Windows est lue pareil |

## 2. Tests manuels

| Id | Cas de test | Étapes | Résultat attendu | Résultat |
|----|-------------|--------|------------------|----------|
| M01 | Chargement de la page | Ouvrir le site | L'accueil s'affiche (pseudo, personnage, skin, onglets Solo / Multijoueur), sans erreur dans la console | À faire |
| M02 | Lancer une partie solo | Onglet Solo, cliquer Jouer | On voit l'arène à hauteur d'yeux, le chrono démarre à 1:30 | À faire |
| M03 | Vue à la 1re personne | Bouger la souris (cliquer d'abord dans le jeu si besoin) | Le regard suit la souris à gauche, à droite, en haut, en bas ; on ne voit pas son propre corps | À faire |
| M04 | Déplacement ZQSD | Appuyer sur Z, Q, S, D (clavier AZERTY) | On avance dans la direction du regard, recule, fait des pas chassés à gauche et à droite | À faire |
| M05 | Flèches | Utiliser les flèches (et WASD sur QWERTY) | Haut/bas avancent et reculent, gauche/droite font tourner la tête ; la page ne défile pas | À faire |
| M06 | Murs | Foncer vers un muret | Le personnage s'arrête au mur, ne le traverse pas | À faire |
| M07 | Le chasseur est visible | Observer le chasseur | Il a des oreilles de chat rouges, une flèche rouge au-dessus de la tête et un anneau rouge au sol ; le bandeau indique qui chasse | À faire |
| M08 | Toucher quand on est chat | Être chat et toucher un bot | Le bot devient rouge, l'écran flashe, le bandeau change | À faire |
| M09 | Délai après un passage | Juste après un passage, observer le nouveau chat | Il clignote environ 1,5 s et ne peut pas retoucher tout de suite | À faire |
| M10 | Les bots fuient | Être chat et s'approcher d'un bot | Le bot s'éloigne et ne reste pas bloqué dans un coin | À faire |
| M11 | Les bots poursuivent | Laisser un bot être chat | Il se dirige vers le personnage le plus proche | À faire |
| M12 | Scores | Regarder le tableau en haut à droite | Le temps du chat augmente, la liste est triée du plus petit au plus grand | À faire |
| M13 | Pause | Appuyer sur Échap, puis Reprendre | Le jeu solo se fige puis reprend ; « Retour à l'accueil » ramène à l'accueil | À faire |
| M14 | Fin de partie | Attendre la fin du chrono | Écran de fin avec le gagnant, ton classement et ton temps de chat | À faire |
| M15 | Rejouer | Cliquer Rejouer, changer le nombre de bots avant | Nouvelle partie propre avec le bon nombre de bots, chrono à 1:30 | À faire |
| M16 | Saut | Appuyer sur Espace | Le personnage saute et retombe, Espace ne relance pas la partie | À faire |
| M17 | Esquive en sautant | Sauter au moment où le chasseur arrive au contact | Le contact ne compte pas si le saut est assez haut | À faire |
| M18 | Obstacles | Foncer dans un rocher, puis sauter sur une souche | Le rocher bloque ; on peut tenir debout sur la souche et en redescendre | À faire |
| M19 | Sprint (fuyard) | Appuyer sur Maj en étant fuyard | Anneau jaune, accélération courte, compteur de recharge en bas à droite | À faire |
| M20 | Flaque de glu (fuyard) | Appuyer sur E, puis attirer le chasseur dessus | Une flaque verte apparaît ; le chasseur qui marche dedans a un anneau bleu et ralentit ; la flaque disparaît | À faire |
| M21 | Bond (chasseur) | Être chasseur, appuyer sur Maj | Accélération très courte et forte | À faire |
| M22 | Rugissement (chasseur) | Être chasseur près des bots, appuyer sur E | Une onde rouge part du chasseur ; les bots proches au sol ralentissent (anneau bleu) | À faire |
| M23 | Techniques selon le rôle | Regarder le panneau en bas à droite en changeant de rôle | Il affiche « Techniques de fuyard » ou « de chasseur » avec les bons noms | À faire |
| M24 | Choix du personnage | Essayer Rapide, Sauteur, Costaud | La description change à l'écran d'accueil ; le Sauteur saute visiblement plus haut | À faire |
| M25 | Bots malins | Observer une partie | Les bots utilisent sprint, glu, bond, rugissement et ne restent pas coincés contre les rochers | À faire |
| M26 | Radar | Regarder le radar en haut à gauche en tournant | Le chasseur est un point rouge, les autres des points blancs ; ce qui est devant soi est en haut du radar | À faire |
| M27 | Être chasseur | Devenir chasseur | Les bords de l'écran deviennent rouges | À faire |
| M28 | Vue à la 3e personne | Appuyer sur V, puis encore V | On voit son personnage de dos, puis on revient à la 1re personne | À faire |
| M29 | Personnages réalistes animés | Observer les bots | Ce sont des humains en 3D qui restent immobiles, marchent ou courent selon leur vitesse, et regardent dans le sens où ils vont | À faire |
| M30 | Choix du skin | À l'accueil, choisir chaque personnage puis chaque skin débloqué | Le personnage tourne à droite de l'écran avec le bon modèle et les bonnes couleurs | À faire |
| M31 | Skins verrouillés | Avec 0 victoire, regarder la liste des skins | Seul le premier skin de chaque personnage est cliquable ; les autres indiquent « 1 victoire » ou « 3 victoires » | À faire |
| M32 | Déblocage | Gagner une partie | L'écran de fin annonce les skins débloqués, ils deviennent cliquables, le compteur de victoires augmente et reste après rechargement de la page | À faire |
| M33 | Skins des bots | Lancer une partie | Les bots portent des skins variés, affichés dans le tableau des scores | À faire |
| M34 | Pause avec la souris capturée | Pendant la partie, appuyer sur Échap | Le jeu se met en pause et la souris est libérée ; Reprendre la recapture | À faire |
| M35 | Règles allégées | Regarder l'accueil, puis cliquer « Commandes » | Une seule phrase de règles ; « Commandes » ouvre une petite fenêtre avec les touches, OK ou Échap la ferme | À faire |
| M36 | Grande carte | Courir d'un bout à l'autre | La carte est nettement plus grande, les murs bloquent toujours | À faire |
| M37 | Buissons | Entrer dans un buisson | Le buisson devient transparent, le bord de l'écran devient vert, « Caché » s'affiche ; les bots chasseurs ne te poursuivent plus de loin | À faire |
| M38 | Tremplins | Marcher sur un rond orange | On est propulsé très haut et on retombe sans dégât | À faire |
| M39 | Accélérateurs | Passer sur un rond jaune | Coup de vitesse (anneau jaune) | À faire |
| M40 | Glissade | Courir puis appuyer sur C | Le point de vue baisse, on glisse vite tout droit, puis la recharge s'affiche | À faire |
| M41 | Musique rap | Cliquer une fois dans la page | Un beat rap démarre ; M ou le bouton Musique le coupe et le remet ; le choix est gardé au rechargement | À faire |
| M42 | Bruitages | Sauter, glisser, utiliser les techniques, se faire toucher | Chaque action a son petit son | À faire |
| M43 | Connexion multijoueur | Onglet Multijoueur, sans pseudo, cliquer Créer un salon | Message demandant un pseudo | À faire |
| M44 | Créer et rejoindre un salon | Sur le site en ligne : un joueur crée un salon, un 2e (autre navigateur ou appareil) entre le code | Les deux voient la liste des joueurs ; seul l'hôte voit « Lancer la partie » | À faire |
| M45 | Partie multijoueur | L'hôte lance la partie | Les deux joueurs jouent ensemble, chacun voit l'autre bouger avec son pseudo au-dessus de la tête | À faire |
| M46 | Fin et départ en multijoueur | Finir une partie, puis fermer un des navigateurs | Retour au salon avec les résultats ; le joueur parti disparaît de la liste | À faire |
| M47 | Aperçu sans serveur | Dans l'aperçu Claude, essayer le multijoueur | Message clair : le multijoueur fonctionne sur la version en ligne (Render) ou avec npm start | À faire |

## 3. Après la mise en ligne (ne bloque pas le déploiement)

| Id | Cas de test | Étapes | Résultat attendu | Résultat |
|----|-------------|--------|------------------|----------|
| P01 | Version en ligne | Après déploiement, ouvrir l'adresse Render | Le jeu se charge et se joue comme en local (refaire M02 à M08 rapidement) | À faire |

Validation finale : ☐ Tous les cas sont OK · Signature : ________
