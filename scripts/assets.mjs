/**
 * Petites images du README : boutons, séparateur et page d'aperçu.
 */

import { SERIF, GOLD, GOLD_BRIGHT, INK, esc } from "./lib.mjs";
import { pillFontFaceCss } from "./fonts.mjs";

const ICONS = {
  site: `<circle cx="0" cy="0" r="7"/><path d="M-7 0h14M0 -7c3 2 3 12 0 14M0 -7c-3 2 -3 12 0 14"/>`,
  discord: `<path d="M-8 -5h16a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-7l-5 4v-4h-4a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2z"/><circle cx="-3.5" cy="1.5" r="1.2"/><circle cx="3.5" cy="1.5" r="1.2"/>`,
  youtube: `<rect x="-9" y="-6" width="18" height="12" rx="4"/><path d="M-2.5 -3l5 3l-5 3z"/>`,
  steam: `<circle cx="0" cy="0" r="8"/><circle cx="3" cy="-3" r="2.4"/><path d="M-6 4l4 -2"/><circle cx="-4.5" cy="4.6" r="1.6"/>`,
  github: `<circle cx="-4" cy="6" r="2.4"/><circle cx="-4" cy="-6" r="2.4"/><circle cx="5" cy="-2" r="2.4"/><path d="M-4 3.6v-7.2M-2 -4.8c2 -1.2 4 -0.4 5 1"/>`,
};

function icon(slug) {
  return ICONS[slug] ?? ICONS.site;
}

/* Rangée compacte : les cinq boutons tiennent sur une seule ligne dans la
   colonne du README. Icône et libellé sont centrés ensemble, sans flèche. */
const PILL_HEIGHT = 40;
const LABEL_SIZE = 13;
const PAD = 13;
const ICON = 16;
const GAP = 6;

/* Largeurs mesurées dans la fonte à 13 px ; l'estimation sert à un nouveau
   libellé. Elles incluent la petite interlettre du bouton. */
const LABEL_W = { Website: 44, Discord: 42, YouTube: 49, Steam: 33, GitHub: 42 };

function pillWidth(label) {
  const text = LABEL_W[label] ?? Math.round(label.length * 7.6);
  return Math.round(PAD * 2 + ICON + GAP + text);
}

export function renderPill(link) {
  const label = link.label;
  const slug = link.icon || label.toLowerCase();
  const width = pillWidth(label);
  const h = PILL_HEIGHT;
  const mid = h / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}" role="img" aria-label="${esc(label)}">
  <style>${pillFontFaceCss()}</style>
  <defs>
    <linearGradient id="pill-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0c110d"/>
      <stop offset="1" stop-color="#050807"/>
    </linearGradient>
    <linearGradient id="pill-edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${GOLD}" stop-opacity="0.75"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0.28"/>
    </linearGradient>
  </defs>
  <rect x="0.6" y="0.6" width="${width - 1.2}" height="${h - 1.2}" rx="${mid}" fill="url(#pill-bg)" stroke="url(#pill-edge)" stroke-width="1.1"/>
  <g transform="translate(${PAD + ICON / 2 - 1},${mid}) scale(0.92)" fill="none" stroke="${GOLD_BRIGHT}" stroke-opacity="0.85" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${icon(slug)}</g>
  <text x="${PAD + ICON + GAP}" y="${mid + 4.6}" font-family="${SERIF}" font-size="${LABEL_SIZE}" fill="${INK}" letter-spacing="0.2">${esc(label)}</text>
</svg>
`;
}

export function renderDivider(width = 260) {
  const middle = width / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="12" viewBox="0 0 ${width} 12">
  <path d="M18 6 H${middle - 12}" stroke="${GOLD}" stroke-opacity="0.55"/>
  <path d="M${middle + 12} 6 H${width - 18}" stroke="${GOLD}" stroke-opacity="0.55"/>
  <path d="M${middle} 1.5 l4.5 4.5 l-4.5 4.5 l-4.5 -4.5 z" fill="${GOLD_BRIGHT}" fill-opacity="0.8"/>
  <circle cx="18" cy="6" r="1.4" fill="${GOLD}" fill-opacity="0.7"/>
  <circle cx="${width - 18}" cy="6" r="1.4" fill="${GOLD}" fill-opacity="0.7"/>
</svg>
`;
}

export function renderPreview(cardSvg, pills) {
  const inline = cardSvg.replace(/<\?xml[^>]*>/g, "");
  const inlinePills = pills
    .map(({ svg: pillSvg }) => `<span style="display:inline-flex">${pillSvg}</span>`)
    .join("");
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>Aperçu de la carte de profil</title>
    <style>
      :root { color-scheme: dark; }
      body { margin: 0; padding: 40px 24px; background: #010409; font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      .wrap { max-width: 880px; margin: 0 auto; }
      .readme { border: 1px solid #30363d; border-radius: 6px; padding: 32px; }
      .card svg { display: block; width: 100%; height: auto; }
      .pills { display: flex; justify-content: center; gap: 10px; margin-top: 28px; flex-wrap: wrap; }
      .pills svg { display: block; height: 40px; width: auto; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="readme">
        <div class="card">${inline}</div>
        <div class="pills">${inlinePills}</div>
      </div>
    </div>
  </body>
</html>
`;
}
