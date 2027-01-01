# Carte de profil GitHub

Une bannière de profil complète : emblème lumineux, grand nom serif, panneaux
gravés (statistiques, contributions, langages), colonne de gauche et boutons de liens.
Style royaume souterrain : voûte de pierre, ville gothique, brume, lune, flore luisante.

Tout est généré en SVG par des scripts sans dépendance (Node pour la carte,
Python pour l'art optionnel). La carte mesure 1200 × 1180.

## 1. Créer le dépôt spécial

GitHub transforme ta page de profil quand un dépôt s'appelle **exactement** comme ton
pseudo et qu'il est **public**.

1. GitHub → **New repository**
2. Nom : `ton-pseudo` (ex : `octocat/octocat`)
3. Visibilité : **Public**, coche **Add a README file**, puis **Create**

## 2. Copier les fichiers

```
README.md
PROFILE.md        (bio, dépôts épinglés, liens sociaux à coller sur GitHub)
profile.json
assets/            (card.svg, divider.svg, art-head.webp, pill-*.svg)
assets/fonts/      (Cinzel, Cormorant, et la copie réduite des boutons)
scripts/generate.mjs      (commande)
scripts/lib.mjs           (données, palette, GitHub)
scripts/card.mjs          (dessin de la carte)
scripts/assets.mjs        (boutons, séparateur, aperçu)
scripts/environment.mjs   (décor)
scripts/check.mjs         (contrôles avant publication)
scripts/halftone.py       (optionnel, pour un art en pointillé)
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
| `social` | petits liens sous les boutons (Twitch, X) : `label`, `url` |
| `labels` | textes des statistiques (`commits`, `last30`, `repos`, `langs`, `other`) |

`icon` accepte `site`, `discord`, `youtube`, `steam`, `github`.

La pile technique et les langages viennent de **tes vrais dépôts**. Les
statistiques viennent de l'API GitHub : aucune valeur n'est inventée.

## 4. Le décor et l'emblème

Le décor est dans `scripts/environment.mjs` :

| Fonction | Rôle |
| --- | --- |
| `ceiling` / `roots` | voûte de pierre et racines |
| `city` / `bridge` | tours gothiques, remparts et aqueduc |
| `ridge` | crêtes lointaines et collines |
| `foreground` / `flora` | rochers, champignons et lueurs |
| `renderEnvironment` | assemble la scène, lune, faisceaux et brume |

L'emblème est un tracé vectoriel original (`maskPath` dans `generate.mjs`),
rempli d'un motif de points, avec un contour de glace et deux yeux.

`scripts/halftone.py` reste disponible pour produire un art en pointillé à partir
d'une image ; la carte ne l'utilise pas :

```bash
python scripts/halftone.py assets/art-head.webp -o art.svg \
  --edges --blur 1.0 --cols 52 --spacing 7 --max-radius 3.6 --twinkle
```

## 5. Générer la carte en local

```bash
node scripts/generate.mjs --user ton-pseudo                 # données publiques
GITHUB_TOKEN=ghp_xxx node scripts/generate.mjs --user ton-pseudo   # avec données privées
node scripts/generate.mjs --demo                            # aperçu sans réseau
```

Ouvre `preview.html` dans le navigateur.

## 6. Vérifier avant de publier

```bash
node scripts/check.mjs
```

Le script contrôle la structure du SVG, les références `url(#…)`, la somme des
pourcentages, la présence des images du README et les liens du profil. L'Action
l'exécute avant chaque publication. Les liens externes (site, Discord…) sont
seulement signalés en avertissement : un site tiers indisponible ne bloque pas
la publication de la carte.

## 7. Automatiser

`.github/workflows/card.yml` régénère la carte à chaque `push` et huit fois par
jour, toutes les 3 heures (`cron: "17 */3 * * *"`).

Dans le dépôt : **Settings → Actions → General → Workflow permissions**
→ **Read and write permissions** → **Save**.

## Thème

- Couleurs : `INK`, `MUTED`, `CYAN`, `GOLD`, `LINE`, `PANEL`, `LANGS` en tête
  de `scripts/generate.mjs`.
- Typographie : `SERIF` (Palatino, Book Antiqua, Georgia) pour les textes,
  `MONO` pour les données techniques.
- Panneaux : coins coupés, filet intérieur, clous d'angle (`frame`).
- Fond : voûte, lune, ville, brume animée, poussière, vignette.
- Animations : CSS `@keyframes` dans le SVG (balayage du nom, halo, lanterne,
  poussière, brume), désactivées si le système demande moins de mouvement.

## Notes

- La carte est une image : sous 400 px de large, son texte devient trop petit.
  Le bloc texte du README (slogan, pile, liens) porte alors l'information.
- Un sixième lien s'ajoute dans `profile.json`
  (`{ "label": "…", "url": "https://…", "icon": "site" }`), puis relance la
  génération. Pense à refaire la copie réduite de Cormorant si le libellé
  amène de nouvelles lettres.
- GitHub retarde les passages planifiés, de quelques minutes à environ 3 heures.
  Après leur commit, l'image reste en cache jusqu'à 5 minutes : un rechargement
  la montre. Un `push` déclenche l'Action tout de suite.
- Changer l'adresse du site : `site` et le bouton Website dans `profile.json`,
  les trois liens du `README.md`, puis régénérer la carte. Le champ Website du
  profil GitHub (Settings → Public profile) et celui du dépôt (About) se
  règlent à part.
- Avec le `GITHUB_TOKEN` du workflow, la carte compte aussi les dépôts privés.
- Les liens dans une image SVG ne sont pas cliquables sur GitHub : les cinq
  boutons sont des images séparées, entourées de balises `<a>` dans le README.
- GitHub n'affiche pas les polices externes dans les SVG. La carte porte donc
  elle-même Cinzel et Cormorant, encodées en données (`scripts/fonts.mjs`).
  Cela ajoute environ 137 Ko au fichier.
- Les cinq boutons portent une copie réduite de Cormorant, limitée aux lettres
des libellés (`assets/fonts/pill-cormorant.woff2`, 4,9 Ko, soit 7,9 Ko par
  bouton). Une lettre absente retombe sur la fonte du système. Pour un nouveau
  libellé, refais la copie :

  ```bash
  pyftsubset assets/fonts/cormorant-normal-400.woff2 \
    --text="WebsiteDiscordYouTubeSteamGitHub" --flavor=woff2 \
    --layout-features="kern,liga" --output-file=assets/fonts/pill-cormorant.woff2
  ```
