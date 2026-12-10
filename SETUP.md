# Carte de profil GitHub

Une carte de statistiques dans le style de la capture : pseudo en gros, tête
en pointillé à droite, contributions, dépôts, courbe de 52 semaines, barre de
langages et boutons de liens.

Tout est généré en SVG par des scripts sans dépendance (Node pour la carte,
Python pour l'art). La carte mesure 1200 × 880.

## Thème

La carte suit un thème Hollow Knight : fond indigo, accents cyan, poussière
qui flotte, cadre orné et losanges aux angles, point de badge doré comme une
lanterne. Le nom, les chiffres et les libellés utilisent une police serif
système (Palatino, Book Antiqua, Georgia).

- Seul levier typographique : la constante `FONT` dans `scripts/generate.mjs`.
- Couleurs : les dégradés `card-bg`, `edge`, `name-fill`, `bar-fill`, `tick`
  et `halo`, plus la liste `GRAYS` pour les langages.
- Couleur des points de l'art : `#dcebff` dans `scripts/halftone.py`.

## 1. Créer le dépôt spécial

GitHub transforme ta page de profil quand un dépôt s'appelle **exactement** comme ton
pseudo et qu'il est **public**.

1. GitHub → **New repository**
2. Nom : `ton-pseudo` (ex : `octocat/octocat`)
3. Visibilité : **Public**, coche **Add a README file**, puis **Create**

## 2. Copier les fichiers

Copie dans ce dépôt :

```
README.md
profile.json
assets/            (card.svg, art-dots.svg, art-head.webp, pill-*.svg)
scripts/generate.mjs
scripts/halftone.py
.github/workflows/card.yml
```

`preview.html` et `apercu-carte.png` sont des fichiers locaux : le script les
recrée, ils ne sont pas versionnés.

## 3. Régler le profil

Ouvre `profile.json` :

| Clé | Rôle |
| --- | --- |
| `login` | ton pseudo GitHub |
| `badge` | le petit badge en haut à gauche (`ONLY` sur la capture) |
| `site` | l'adresse affichée sous le nom |
| `links` | boutons du bas : libellé + URL |
| `labels` | textes des statistiques |

`labels.commits` compte les contributions des 52 dernières semaines, comme
la courbe. `labels.last30` compte les 30 derniers jours.

Les fichiers `assets/pill-*.svg` portent le nom du libellé en minuscules.
Si tu changes un libellé, renomme aussi le fichier et la ligne du `README.md`.

## 4. Mettre ton image en pointillé (art de droite)

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg
```

Le script suit les contours de l'image et les dessine en points. La carte
lit `assets/art-dots.svg` et adapte sa taille et sa place toute seule : si
tu changes `--cols` ou `--spacing`, l'art reste dans la carte.

| Option | Effet |
| --- | --- |
| `--edges` | suit les contours (au lieu des zones claires) |
| `--blur 1.0` | flou avant la détection des contours |
| `--cols 52` | nombre de points par ligne |
| `--spacing 7` | espacement des points (pixels SVG) |
| `--max-radius 3.6` | taille du plus gros point |
| `--min 0.14` | seuil : en dessous, aucun point |
| `--contrast 1.7` | gain de contraste |
| `--crop 0.11,0.06,0.82,0.86` | cadrage : gauche, haut, largeur, hauteur |
| `--twinkle` | fait scintiller un point sur trois (animation SVG) |
| `--preview f.png` | écrit aussi une image de contrôle |

Commande utilisée pour la carte actuelle (image source `assets/art-head.webp`) :

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg \
  --twinkle --edges --blur 1.0 --cols 52 --spacing 7 --max-radius 3.6 \
  --gamma 0.8 --min 0.14 --contrast 1.7 --crop 0.11,0.06,0.82,0.86
```

## 5. Générer la carte en local (facultatif)

```bash
node scripts/generate.mjs --user ton-pseudo                 # données publiques
GITHUB_TOKEN=ghp_xxx node scripts/generate.mjs --user ton-pseudo   # avec données privées
node scripts/generate.mjs --demo                            # aperçu sans réseau
```

Ouvre `preview.html` dans le navigateur pour voir le résultat.

## 6. Automatiser la mise à jour

`.github/workflows/card.yml` régénère la carte à chaque `push` et chaque nuit.

Dans le dépôt : **Settings → Actions → General → Workflow permissions**
→ coche **Read and write permissions** → **Save**.

Sans ce réglage, le workflow ne peut pas publier le nouveau `assets/card.svg`.

## Notes

- Avec le `GITHUB_TOKEN` du workflow, la carte compte aussi les **dépôts privés**
  et les contributions privées. Sans token, seuls les dépôts publics sont comptés.
- Les liens dans une image SVG ne sont pas cliquables sur GitHub : les boutons du bas
  sont donc des images séparées, entourées de balises `<a>` dans le `README.md`.
- GitHub n'affiche pas les polices externes dans les SVG : la carte utilise les polices
  du système. Le rendu peut varier un peu selon l'appareil.
