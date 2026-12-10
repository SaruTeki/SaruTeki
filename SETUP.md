# Carte de profil GitHub

Une bannière de profil complète : emblème, grand nom serif, panneaux
(statistiques, contributions, langages), colonne de gauche et boutons de liens.
Style royaume de nuit : indigo, lumière de glace, or de lanterne.

Tout est généré en SVG par des scripts sans dépendance (Node pour la carte,
Python pour l'art). La carte mesure 1200 × 1180.

## 1. Créer le dépôt spécial

GitHub transforme ta page de profil quand un dépôt s'appelle **exactement** comme ton
pseudo et qu'il est **public**.

1. GitHub → **New repository**
2. Nom : `ton-pseudo` (ex : `octocat/octocat`)
3. Visibilité : **Public**, coche **Add a README file**, puis **Create**

## 2. Copier les fichiers

```
README.md
profile.json
assets/            (card.svg, art-dots.svg, art-head.webp, pill-*.svg)
scripts/generate.mjs
scripts/halftone.py
.github/workflows/card.yml
```

`preview.html` et `apercu-carte.png` sont des fichiers locaux, non versionnés.

## 3. Régler le profil

Ouvre `profile.json` :

| Clé | Rôle |
| --- | --- |
| `login` | ton pseudo GitHub (données réelles) |
| `tagline` | sous-titre sous le nom (`THE LOST DEVELOPER`) |
| `badgeText` | texte du cartouche à gauche |
| `intro` | phrase d'introduction, en italique |
| `focus` | 3 centres d'intérêt |
| `site` | adresse affichée dans la colonne de gauche |
| `links` | boutons du bas : `label`, `url`, `icon` |
| `labels` | textes des statistiques |

`icon` accepte `site`, `discord`, `youtube`, `steam`, `github`.

La pile technique et les langages viennent de **tes vrais dépôts**. Les
statistiques viennent de l'API GitHub : aucune valeur n'est inventée.

## 4. Mettre ton image en pointillé (emblème)

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg
```

| Option | Effet |
| --- | --- |
| `--edges` | suit les contours |
| `--blur 1.0` | flou avant les contours |
| `--cols 52` | points par ligne |
| `--spacing 7` | espacement (pixels SVG) |
| `--max-radius 3.6` | taille du plus gros point |
| `--crop 0.11,0.06,0.82,0.86` | cadrage |
| `--twinkle` | scintillement (animation SVG) |

Commande utilisée :

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg \
  --twinkle --edges --blur 1.0 --cols 52 --spacing 7 --max-radius 3.6 \
  --gamma 0.8 --min 0.14 --contrast 1.7 --crop 0.11,0.06,0.82,0.86
```

La carte lit la taille du fragment et place l'emblème seule.

## 5. Générer la carte en local

```bash
node scripts/generate.mjs --user ton-pseudo                 # données publiques
GITHUB_TOKEN=ghp_xxx node scripts/generate.mjs --user ton-pseudo   # avec données privées
node scripts/generate.mjs --demo                            # aperçu sans réseau
```

Ouvre `preview.html` dans le navigateur.

## 6. Automatiser

`.github/workflows/card.yml` régénère la carte à chaque `push` et chaque nuit.

Dans le dépôt : **Settings → Actions → General → Workflow permissions**
→ **Read and write permissions** → **Save**.

## Thème

- Couleurs : `INK`, `MUTED`, `CYAN`, `GOLD`, `LINE`, `PANEL`, `LANGS` en tête
  de `scripts/generate.mjs`.
- Typographie : `SERIF` (Palatino, Book Antiqua, Georgia) pour les textes,
  `MONO` pour les données techniques.
- Fond : ciel dégradé, lune, silhouettes de tours, poussière animée.

## Notes

- Avec le `GITHUB_TOKEN` du workflow, la carte compte aussi les dépôts privés.
- Les liens dans une image SVG ne sont pas cliquables sur GitHub : les cinq
  boutons sont des images séparées, entourées de balises `<a>` dans le README.
- GitHub n'affiche pas les polices externes dans les SVG : la carte utilise les
  polices du système. Le rendu peut varier selon l'appareil.
