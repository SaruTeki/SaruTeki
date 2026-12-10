/**
 * Petites images du README : boutons, séparateur et page d'aperçu.
 */

import { SERIF, esc } from "./lib.mjs";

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

/* Rangée compacte : les cinq boutons doivent tenir sur une seule ligne
   dans la colonne du README, même sur un écran moyen. */
const PILL_HEIGHT = 38;
const LABEL_SIZE = 13.5;
const CHAR_W = 6.7;

function pillWidth(label) {
  return Math.round(31 + label.length * CHAR_W + 31);
}

export function renderPill(link) {
  const label = link.label;
  const slug = link.icon || label.toLowerCase();
  const width = pillWidth(label);
  const h = PILL_HEIGHT;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}" role="img" aria-label="${esc(label)}">
  <defs>
    <linearGradient id="pill-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1e34"/>
      <stop offset="1" stop-color="#08111f"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${h - 1}" rx="${h / 2}" fill="url(#pill-bg)" stroke="#2f5175"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${h - 1}" rx="${h / 2}" fill="none" stroke="#7fd7ff" stroke-opacity="0.12"/>
  <g transform="translate(20,${h / 2}) scale(0.8)" fill="none" stroke="#bfe2ff" stroke-opacity="0.85" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${icon(slug)}</g>
  <text x="31" y="${h / 2 + 4.9}" font-family="${SERIF}" font-size="${LABEL_SIZE}" font-weight="500" fill="#e9f3ff" letter-spacing="0.3">${esc(label)}</text>
  <text x="${width - 14}" y="${h / 2 + 4.4}" text-anchor="end" font-family="${SERIF}" font-size="11" fill="#6f93b8">↗</text>
</svg>
`;
}

export function renderDivider(width = 260) {
  const middle = width / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="12" viewBox="0 0 ${width} 12">
  <path d="M18 6 H${middle - 12}" stroke="#3d6a92" stroke-opacity="0.75"/>
  <path d="M${middle + 12} 6 H${width - 18}" stroke="#3d6a92" stroke-opacity="0.75"/>
  <path d="M${middle} 1.5 l4.5 4.5 l-4.5 4.5 l-4.5 -4.5 z" fill="#7fd7ff" fill-opacity="0.7"/>
  <circle cx="18" cy="6" r="1.4" fill="#7fd7ff" fill-opacity="0.55"/>
  <circle cx="${width - 18}" cy="6" r="1.4" fill="#7fd7ff" fill-opacity="0.55"/>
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
      .pills svg { display: block; height: 38px; width: auto; }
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
