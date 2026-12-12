# Champs du profil GitHub

Ces réglages se font sur github.com, pas dans ce dépôt. Copie-colle les textes.

## Bio

Settings → Public profile → **Bio** (160 caractères maximum).

**Prends cette version** (132 caractères) : elle nomme tes deux projets et tes
deux langages.

```
The Lost Developer. I build small, careful tools: Discord plugins, offline transcription, game-like interfaces. TypeScript & Python.
```

Deux variantes, si tu préfères plus court :

```
The Lost Developer. I build small, careful tools: Discord plugins, offline transcription, game-like interfaces.
```

```
The Lost Developer — building small, careful tools for Discord, Windows and games. TypeScript, Python, PowerShell.
```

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

Settings → Public profile → **Website** :

```
https://saruteki.freebuff.site
```

C'est la même adresse que le bouton « Website » du README et que la ligne
PROFILE de la carte. Le site s'appelle _Saru — The Forgotten Kingdom_.
La procédure complète est dans `SETUP.md`, section « Notes ».

## Présentation du dépôt

Sur la page du dépôt `SaruTeki` → **About** (roue dentée) :

- **Description** : `Profil GitHub de SaruTeki : une carte SVG animée, générée par GitHub Actions.`
- **Website** : `https://saruteki.freebuff.site`
- **Topics** : `profile-readme`, `github-profile`, `svg`, `github-actions`,
  `typescript`, `nodejs`

Ces trois champs peuvent aussi être posés avec l'API, sans passer par la page :

```bash
TOKEN=$(printf 'protocol=https\nhost=github.com\n\n' | git credential fill | sed -n 's/^password=//p')
curl -X PATCH -H "Authorization: Bearer $TOKEN" \
  https://api.github.com/repos/SaruTeki/SaruTeki \
  -d '{"description":"…","homepage":"https://saruteki.freebuff.site"}'
curl -X PUT -H "Authorization: Bearer $TOKEN" \
  https://api.github.com/repos/SaruTeki/SaruTeki/topics \
  -d '{"names":["profile-readme","github-profile","svg","github-actions","typescript","nodejs"]}'
```

## Photo de profil

L'emblème du README reprend ton masque. Garde la même image en photo de profil
pour que la carte et l'avatar se répondent.
