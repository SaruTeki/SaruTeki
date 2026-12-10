# Carte de profil GitHub

Une carte de statistiques dans le style de la capture : pseudo en gros, art ASCII,
commits, dépôts, courbe de 52 semaines, barre de langages et boutons de liens.

La carte mesure 1200 × 760. L'art ASCII est atténué en haut et en bas par un masque
SVG, et un halo bleu froid se place derrière lui.

Tout est généré en SVG par un script Node. Aucune dépendance à installer.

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
assets/           (card.svg, pill-*.svg, ascii.txt)
scripts/generate.mjs
scripts/ascii.py
.github/workflows/card.yml
```

## 3. Régler le profil

Ouvre `profile.json` :

| Clé | Rôle |
| --- | --- |
| `login` | ton pseudo GitHub |
| `badge` | le petit badge en haut à gauche (`ONLY` sur la capture) |
| `links` | boutons du bas : libellé + URL |
| `labels` | textes des statistiques |

Les fichiers `assets/pill-*.svg` portent le nom du libellé en minuscules.
Si tu changes un libellé, renomme aussi le fichier et la ligne du `README.md`.

## 4. Mettre ton image en pointillé (art de droite)

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg
```

Le script dessine les contours de l'image en points. La carte utilise
`assets/art-dots.svg` si le fichier existe, sinon `assets/ascii.txt`.

| Option | Effet |
| --- | --- |
| `--edges` | suit les contours (au lieu des zones claires) |
| `--blur 1.0` | flou avant la détection des contours |
| `--cols 54` | nombre de points par ligne |
| `--max-radius 3.2` | taille du plus gros point |
| `--min 0.12` | seuil : en dessous, aucun point |
| `--contrast 1.6` | gain de contraste |
| `--crop 0.1,0.05,0.84,0.87` | cadrage : gauche, haut, largeur, hauteur |
| `--preview f.png` | écrit aussi une image de contrôle |

Commande utilisée pour la carte actuelle (image source `assets/art-head.webp`) :

```bash
python scripts/halftone.py assets/art-head.webp -o assets/art-dots.svg \
  --edges --blur 1.0 --cols 54 --spacing 7 --max-radius 3.2 \
  --gamma 0.8 --min 0.12 --contrast 1.6 --crop 0.1,0.05,0.84,0.87
```

## 4 bis. Mettre ton image en art ASCII (autre option)

```bash
python scripts/ascii.py ma-photo.jpg -o assets/ascii.txt
```

Options :

| Option | Effet |
| --- | --- |
| `-w 62` | largeur en caractères |
| `--crop 0.04,0.06,0.92,0.76` | cadrage : gauche, haut, largeur, hauteur (0 à 1) |
| `--gamma 0.44` | inférieur à 1 relève les ombres (utile sur une image sombre) |
| `--levels 1,99` | resserre le contraste |
| `--chars " .:-+x#"` | jeu de caractères, du plus sombre au plus clair |
| `--invert` | inverse les tons (fond clair) |

```bash
python scripts/ascii.py assets/art-source.webp -o assets/ascii.txt \
  -w 62 --crop 0.04,0.06,0.92,0.76 --gamma 0.44 --levels 1,99 --chars " .:-+x#"
```

Sans image, `assets/ascii.txt` contient un motif de remplacement.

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
  et les commits privés. Sans token, seuls les dépôts publics sont comptés.
- Les liens dans une image SVG ne sont pas cliquables sur GitHub : les boutons du bas
  sont donc des images séparées, entourées de balises `<a>` dans le `README.md`.
- GitHub n'affiche pas les polices externes dans les SVG : la carte utilise les polices
  du système. Le rendu peut varier un peu selon l'appareil.
