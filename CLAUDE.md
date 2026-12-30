# Photobooth : contexte du projet

À lire en premier, par un humain ou par Claude. L'installation est décrite dans `LISEZMOI.txt`.

## Le besoin
Un photobooth léger, sans abonnement, avec le moins de gestion possible, utilisable par toutes les générations.
- D'abord des fêtes privées à domicile (20 à 50 invités), à terme location ou vente.
- Imprimante HiTi P525L en USB sur un mini-PC Windows (2020, 8 Go de RAM).
- Interface moderne, pensée pour le téléphone, puis la tablette, puis l'ordinateur.
- Quota de tirages par invité.

## Ce qui existe
| Page | Rôle |
|---|---|
| `/` | Invité : photo ou collage de 4, cadre, couleurs, recadrage, impression, suivi de la file |
| `/borne` | Borne à un bouton, sans quota, pour les invités sans smartphone |
| `/admin` | Hôte : file, réglages, quota, papier, pause, relance |
| `/cadres` | Atelier de cadres : couleurs, polices, décors, images |
| `/livre` | Livre d'or de l'hôte, mis en page pour le PDF |
| `/affiche`, `/mur` | QR codes à imprimer, mur photo pour une TV |

## Architecture
- `server.js` : Node.js 18+, **aucune dépendance npm**. État dans `data/etat.json`, photos dans `data/photos`.
- `public/cadre.js` : dessin du tirage, partagé par l'appli invité et l'atelier. Le montage se fait dans le navigateur, pour soulager le mini-PC.
- `public/app.js` : appli invité et borne.
- `print.ps1` : impression Windows sans fenêtre, avec suivi de la file du pilote. Garder ce fichier en ASCII.
- Papier : la P525L n'imprime que des feuilles entières de 10x15, 13x18 ou 15x20 cm (4x6, 5x7, 6x8 pouces). **Pas de bandes photomaton.** L'hôte choisit le format du rouleau (`settings.format`). Le tirage est un JPEG à 300 dpi, debout ou couché.
- Collage de 4 photos sur une feuille, désactivé par défaut (`settings.collage`).

## Direction visuelle
Fond noir, verre dépoli, police Geist, boutons principaux blancs. La couleur vient de la photo (lumière ambiante) et de l'objectif irisé, seule signature.

Accueil en tuiles (choisi le 30/12/2026) : grande tuile photo, violet = défi, menthe = enfants, rouge = mot. Ces couleurs désignent une fonction et ne servent qu'à l'accueil. Le défi tiré s'affiche dans la tuile photo. Les hauteurs s'adaptent, car les barres du navigateur réduisent l'écran.

## Choix à respecter
- L'accord pour le mur photo est demandé à chaque photo, jamais coché d'avance.
- L'identifiant d'envoi évite un double tirage quand le Wi-Fi coupe.
- Une erreur d'impression met la file en pause et garde la photo.
- Les polices et la bibliothèque de QR codes sont incluses : tout marche sans internet.

- Un bouton « Accueil » sur chaque écran invité, y compris quand un défi est affiché. Le bouton retour du téléphone ramène à l'accueil (`history.pushState`), il ne quitte pas l'appli.

## Rendus photo
- `Cadre.LOOKS` : naturel, noir et blanc, chaleureux, doux, instantané, argentique, ancien. Le grain est calculé sur la photo, le vignettage et les poussières sur le cadre. Ne pas utiliser le nom « Polaroid », c'est une marque.

## Défis et packs de Noël
- Défis (`settings.dares`, `settings.daresOn`) : tirés au sort côté invité, le défi remplace la ligne du dessous sur le tirage.
- Packs de Noël (traditionnel, kitsch, moderne, années 90) : `Cadre.PACKS`, choisis depuis `/cadres`. Choisir un pack masque les autres cadres sans les supprimer.
- Parcours enfant (`settings.kidsOn`, `settings.kids` : `p` 1-3 ans, `m` 4-6, `g` 7-9) : emoji en grand, lecture à voix haute, cadres `Cadre.KIDS` proposés en premier. L'accord pour le mur est alors formulé pour un parent. Défis sans danger : rien à escalader, avaler ou courir.
- Laisser un mot (`settings.wordOn`) : carte imprimée pour quelqu'un, résolution de l'année, livre d'or écrit. Les cartes sont hors quota (3 au plus), jamais sur le mur, floutées côté hôte et gardées (`held`) jusqu'à la distribution si `settings.holdCards`. Absent de la borne.
- Tirage au sort (`settings.friends`) : une ronde, donc chacun écrit et reçoit une carte. L'hôte ne voit que le nombre de tirages, pas qui a tiré qui.
- Livre d'or : page `/livre`, à enregistrer en PDF puis à envoyer à la main. Aucun envoi automatique, l'appli est hors ligne.
- Un nouveau décor ou une nouvelle police s'ajoute dans `cadre.js` **et** dans la liste autorisée de `cleanFrames` (`server.js`).

## État des tests
**Impression confirmée sur la vraie HiTi depuis le mini-PC Windows le 29/12/2026.**
Testé automatiquement dans Chromium sous Linux, avec des photos fictives et une impression simulée.
À confirmer : formats 13x18 et 15x20, démarrage automatique, borne avec webcam, tablettes.

## NE PAS exposer sur internet en l'état
- `/borne` fait confiance à toute requête venant de `127.0.0.1`. Derrière un tunnel, tout internet aurait un accès sans quota.
- Le code hôte n'a que 6 chiffres.
- Les photos ne sont pas effacées automatiquement.

## Prochaines étapes envisagées
1. Version « tunnel » (Cloudflare Tunnel) avec les trois points ci-dessus corrigés et le Wi-Fi local en secours. Le HTTPS débloquera la caméra en direct sur téléphone.
2. Photo vivante : un QR code sur le tirage ouvre une courte vidéo.
3. Location : plusieurs clients, quota solide, règles RGPD.
