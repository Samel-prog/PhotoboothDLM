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
| `/affiche`, `/mur` | QR codes à imprimer, mur photo pour une TV |

## Architecture
- `server.js` : Node.js 18+, **aucune dépendance npm**. État dans `data/etat.json`, photos dans `data/photos`.
- `public/cadre.js` : dessin du tirage, partagé par l'appli invité et l'atelier. Le montage se fait dans le navigateur, pour soulager le mini-PC.
- `public/app.js` : appli invité et borne.
- `print.ps1` : impression Windows sans fenêtre, avec suivi de la file du pilote. Garder ce fichier en ASCII.
- Papier : la P525L n'imprime que des feuilles entières de 10x15, 13x18 ou 15x20 cm (4x6, 5x7, 6x8 pouces). **Pas de bandes photomaton.** L'hôte choisit le format du rouleau (`settings.format`). Le tirage est un JPEG à 300 dpi, debout ou couché.
- Collage de 4 photos sur une feuille, désactivé par défaut (`settings.collage`).

## Direction visuelle
Fond noir, verre dépoli, police Geist, boutons principaux blancs. La couleur vient de la photo (lumière ambiante) et de l'objectif irisé, seule signature. Ne pas ajouter d'autres couleurs d'accent.

## Choix à respecter
- L'accord pour le mur photo est demandé à chaque photo, jamais coché d'avance.
- L'identifiant d'envoi évite un double tirage quand le Wi-Fi coupe.
- Une erreur d'impression met la file en pause et garde la photo.
- Les polices et la bibliothèque de QR codes sont incluses : tout marche sans internet.

## Défis et packs de Noël
- Défis (`settings.dares`, `settings.daresOn`) : tirés au sort côté invité, le défi remplace la ligne du dessous sur le tirage.
- Packs de Noël (traditionnel, kitsch, moderne, années 90) : `Cadre.PACKS`, choisis depuis `/cadres`. Choisir un pack masque les autres cadres sans les supprimer.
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
