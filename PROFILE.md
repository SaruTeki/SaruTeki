# Champs du profil GitHub

Ces réglages se font sur github.com, pas dans ce dépôt. Copie-colle les textes.

## Bio

Settings → Public profile → **Bio** (160 caractères maximum).

Version courte (111 caractères) :

```
The Lost Developer. I build small, careful tools: Discord plugins, offline transcription, game-like interfaces.
```

Version complète (132 caractères) :

```
The Lost Developer. I build small, careful tools: Discord plugins, offline transcription, game-like interfaces. TypeScript & Python.
```

Version directe (114 caractères) :

```
The Lost Developer — building small, careful tools for Discord, Windows and games. TypeScript, Python, PowerShell.
```

Choisis-en une. La première est la plus proche de ta carte.

## Nom affiché

Settings → Public profile → **Name** : `SaruTeki`. Le même nom que la carte.

## Dépôts épinglés

Profil → **Customize your pins** → coche 2 à 6 dépôts :

1. `SaruLingo` — Discord translation plugin for Equicord and Vencord.
2. `Voxora` — offline voice transcription and translation for Windows and Discord.
3. `SaruTeki` — ce dépôt (la carte de profil).

## Liens sociaux

Settings → Public profile → **Social accounts** :

| Réseau | Adresse |
| --- | --- |
| Discord | `https://discord.com/users/282203638540009482` |
| YouTube | `https://www.youtube.com/channel/UCVpK9dEJY-ofXRN8BEyGGTw` |
| Steam | `https://steamcommunity.com/profiles/76561198437413838` |

## Site web

Le champ **Website** du profil et le bouton « Website » du README attendent la
même adresse. Quand ton site existe :

1. Settings → Public profile → **Website** : colle l'URL.
2. `profile.json` : ajoute en tête de `links`
   `{ "label": "Website", "url": "https://…", "icon": "site" }`.
3. Relance `node scripts/generate.mjs` ou pousse un commit : l'Action régénère
   le bouton et le README doit le réafficher.

## Photo de profil

L'emblème du README reprend ton masque. Garde la même image en photo de profil
pour que la carte et l'avatar se répondent.
