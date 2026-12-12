/**
 * Dessin de la carte, dans la langue du site : pierre noire, filets d'or,
 * Cinzel pour les titres, Cormorant pour le texte, ornements du site.
 */

import {
  CARD_W, CARD_H, DISPLAY, SERIF, MONO,
  INK, INK_SOFT, MUTED, GOLD, GOLD_BRIGHT, PANEL, LANGS,
  esc, n, dayKey, shortDate, MONTHS,
} from "./lib.mjs";
import { renderEnvironment } from "./environment.mjs";

/* Sceau du site : mêmes tracés que le symbole « saru-sigil » de index.html. */
const SIGIL_MAIN = `<path d="M150 22 246 110 232 288 150 338 68 288 54 110Z" opacity=".5"/>
      <path d="M150 46 224 118 214 276 150 314 86 276 76 118Z" opacity=".22"/>
      <path d="M150 46V314" opacity=".3"/>
      <path d="M150 76A34 34 0 1 0 178 133 27 27 0 1 1 150 76Z" opacity=".92"/>
      <path d="M132 226c-22-14-40-34-48-60-6-20-16-30-34-36 20-8 38 4 48 24 10 20 18 38 44 50" opacity=".7"/>
      <path d="M168 226c22-14 40-34 48-60 6-20 16-30 34-36-20-8-38 4-48 24-10 20-18 38-44 50" opacity=".7"/>
      <path d="M84 166c-10-10-14-22-12-34M216 166c10-10 14-22 12-34" opacity=".45"/>
      <path d="M150 196v16" opacity=".55"/>
      <path d="M150 212l21 24-21 30-21-30Z" opacity=".95"/>
      <path d="M150 222l12 14-12 16-12-16Z" opacity=".45"/>
      <circle cx="150" cy="236" r="2.4" fill="currentColor" stroke="none"/>
      <path d="M112 292h76M120 300h60M138 314h24" opacity=".4"/>
      <path d="M150 324v8" opacity=".4"/>
      <circle cx="150" cy="338" r="2" fill="currentColor" stroke="none" opacity=".7"/>`;
const SIGIL_DOTS = `<path d="M72 196l3 6-3 6-3-6Z"/><path d="M228 196l3 6-3 6-3-6Z"/><path d="M150 150l2.5 5-2.5 5-2.5-5Z"/>`;

/** Sceau centré sur (cx, cy), à la hauteur demandée. */
function sigil(cx, cy, height, color = GOLD_BRIGHT) {
  const s = height / 360;
  return `<g transform="translate(${n(cx - 150 * s)},${n(cy - 180 * s)}) scale(${s})" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${SIGIL_MAIN}</g>
    <g transform="translate(${n(cx - 150 * s)},${n(cy - 180 * s)}) scale(${s})" fill="${color}" opacity=".55">${SIGIL_DOTS}</g>`;
}

/* Ornement du site (index.html, « ornament-top ») : bras, feuille et diamant. */
const ORN_ARM = `<path d="M180 22C164 22 156 14 140 14c-12 0-16 9-8 12 6 2.4 8-5 1-6-6-.8-10 3-14 6"/><path d="M140 14c6-6 14-8 22-5"/><path d="M112 22c-6 6-16 6-22 1"/>`;
const ORN_MID = `<path d="M180 18v-6"/><path d="M180 4l4.6 5.6-4.6 5.6-4.6-5.6Z"/>`;

function ornament(cx, y, scale = 0.7, opacity = 0.55, color = GOLD) {
  return `<g transform="translate(${n(cx - 180 * scale)},${n(y)}) scale(${n(scale)})" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      ${ORN_ARM}${ORN_MID}
      <g transform="translate(360 0) scale(-1 1)">${ORN_ARM}</g>
      <circle cx="180" cy="25" r="1.4" fill="${color}" stroke="none"/>
      <circle cx="152" cy="6.5" r="1.1" fill="${color}" stroke="none" opacity=".7"/>
      <circle cx="208" cy="6.5" r="1.1" fill="${color}" stroke="none" opacity=".7"/>
    </g>`;
}

/** Cadre des panneaux : filet d'or, second filet pâle, coins gravés. */
function frame(box, { cut = 14 } = {}) {
  const { x, y, w, h } = box;
  const corner = (cx, cy, dx, dy) =>
    `<path d="M${n(cx)} ${n(cy + dy * cut)} V${n(cy + dy * 3)} Q${n(cx)} ${n(cy)} ${n(cx + dx * 3)} ${n(cy)} H${n(cx + dx * cut)}" fill="none" stroke="${GOLD}" stroke-opacity="0.5"/>`;
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#panel)" stroke="${GOLD}" stroke-opacity="0.26"/>
    <rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="2" fill="none" stroke="${INK}" stroke-opacity="0.05"/>
    ${corner(x, y, 1, 1)}${corner(x + w, y, -1, 1)}${corner(x, y + h, 1, -1)}${corner(x + w, y + h, -1, -1)}`;
}

export function renderCard(data, cfg) {
  const labels = cfg.labels;
  const tagline = (cfg.tagline || "THE LOST DEVELOPER").toUpperCase();
  const intro = cfg.intro || data.bio || "Exploring ideas, one project at a time.";
  const focus = cfg.focus || ["Design systems", "Developer tooling", "Game interfaces"];
  const site = (data.site || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);

  /* Axes de la carte : la colonne de gauche, puis la colonne des panneaux. */
  const colCx = 188;
  const mainCx = 752;

  /* --- en-tête : sceau + nom --- */
  const emblemCx = colCx;
  const emblemCy = 208;
  const studRing = Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 8) * Math.PI * 2 - Math.PI / 2;
    const x = emblemCx + Math.cos(angle) * 128;
    const y = emblemCy + Math.sin(angle) * 128;
    return `<path d="M${n(x)} ${n(y - 3.6)} l3.6 3.6 l-3.6 3.6 l-3.6 -3.6 z" fill="${GOLD}" fill-opacity="${index % 2 ? 0.4 : 0.8}"/>`;
  }).join("");

  /* --- statistiques --- */
  const statY = 452;
  const statBox = { x: 352, y: statY, w: 800, h: 148 };
  const statCols = [452, 652, 852, 1052];
  const stats = [
    { icon: "github", value: data.commits, label: labels.commits },
    { icon: "calendar", value: data.last30, label: labels.last30 },
    { icon: "book", value: data.repos, label: labels.repos },
    { icon: "code", value: data.languages.count, label: labels.langs },
  ]
    .map((stat, index) => {
      const cx = statCols[index];
      return `
    <g transform="translate(${n(cx)},${statY + 48})" fill="none" stroke="${GOLD}" stroke-opacity="0.75" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${
      stat.icon === "calendar"
        ? `<rect x="-8" y="-7" width="16" height="15" rx="2"/><path d="M-8 -2h16M-4 -10v5M4 -10v5"/>`
        : stat.icon === "book"
          ? `<path d="M-8 -8h10a4 4 0 0 1 4 4v12h-10a4 4 0 0 1 -4 -4z"/><path d="M-2 -8v14"/>`
          : stat.icon === "code"
            ? `<path d="M-3 -7l-7 7l7 7M3 -7l7 7l-7 7"/>`
            : `<path d="M-8 8v-9M0 8v-15M8 8v-6"/><path d="M-10 8h20"/>`
    }</g>
    <text x="${n(cx)}" y="${statY + 96}" text-anchor="middle" font-family="${DISPLAY}" font-size="33" fill="${GOLD_BRIGHT}" letter-spacing="1">${esc(new Intl.NumberFormat("en-US").format(stat.value))}</text>
    <text x="${n(cx)}" y="${statY + 122}" text-anchor="middle" font-family="${DISPLAY}" font-size="10.5" fill="${MUTED}" letter-spacing="2.4">${esc(stat.label.toUpperCase())}</text>`;
    })
    .join("");

  const statRules = [552, 752, 952]
    .map((x) => `<line x1="${x}" y1="${statY + 34}" x2="${x}" y2="${statY + 114}" stroke="${GOLD}" stroke-opacity="0.16"/>`)
    .join("");

  /* --- carte des contributions --- */
  const heat = { x: 352, y: 620, w: 800, h: 236 };
  const cell = 10;
  const gap = 4;
  const gridX = heat.x + 48;
  const gridY = heat.y + 78;
  const maxDay = Math.max(1, ...data.weeks.flatMap((week) => week.days.map((day) => day.count)));
  const levelOf = (count) => {
    if (count <= 0) return 0;
    const ratio = count / maxDay;
    if (ratio <= 0.2) return 1;
    if (ratio <= 0.45) return 2;
    if (ratio <= 0.7) return 3;
    return 4;
  };
  const heatColors = ["#161712", "#3e3423", "#6b5535", "#9d7f4d", GOLD_BRIGHT];

  const cells = data.weeks
    .map((week, weekIndex) =>
      week.days
        .map((day, dayIndex) => {
          const level = levelOf(day.count);
          const x = gridX + weekIndex * (cell + gap);
          const y = gridY + dayIndex * (cell + gap);
          const glow =
            level === 4
              ? `<rect x="${n(x - 2)}" y="${n(y - 2)}" width="${cell + 4}" height="${cell + 4}" rx="3" fill="${GOLD_BRIGHT}" opacity="0.12"/>`
              : "";
          return `${glow}<rect x="${n(x)}" y="${n(y)}" width="${cell}" height="${cell}" rx="1.5" fill="${heatColors[level]}"/>`;
        })
        .join(""),
    )
    .join("");

  const monthCells = data.weeks
    .map((week, index) => {
      if (index === 0) return "";
      const date = new Date(`${week.start}T00:00:00Z`);
      const previous = new Date(`${data.weeks[index - 1].start}T00:00:00Z`);
      if (date.getUTCMonth() === previous.getUTCMonth()) return "";
      const x = gridX + index * (cell + gap);
      return `<text x="${n(x)}" y="${heat.y + 66}" font-family="${SERIF}" font-size="12" fill="${MUTED}" letter-spacing="0.4">${MONTHS[date.getUTCMonth()]}</text>`;
    })
    .join("");

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((name, index) =>
      index % 2 === 1
        ? `<text x="${heat.x + 38}" y="${gridY + index * (cell + gap) + 8}" text-anchor="end" font-family="${SERIF}" font-size="11" fill="#6f7568">${name}</text>`
        : "",
    )
    .join("");

  const heatLegend = `
    <g transform="translate(${heat.x + 48},${heat.y + heat.h - 24})">
      <text x="0" y="8" font-family="${DISPLAY}" font-size="9.5" fill="${MUTED}" letter-spacing="1.6">LESS</text>
      ${heatColors
        .map(
          (color, index) =>
            `<rect x="${34 + index * 16}" y="0" width="10" height="10" rx="1.5" fill="${color}" stroke="${GOLD}" stroke-opacity="0.22" stroke-width="0.8"/>`,
        )
        .join("")}
      <text x="${34 + 5 * 16 + 6}" y="8" font-family="${DISPLAY}" font-size="9.5" fill="${MUTED}" letter-spacing="1.6">MORE</text>
    </g>`;

  /* --- langages --- */
  const langPanel = { x: 352, y: 876, w: 800, h: 156 };
  const segments = [...data.languages.head, { name: labels.other, pct: data.languages.rest }]
    .filter((item) => item.pct > 0)
    .map((item, index) => ({ ...item, color: LANGS[index % LANGS.length] }));
  const barGap = 5;
  const barWidth = langPanel.w - 56;
  const usable = barWidth - barGap * (segments.length - 1);
  let cursor = langPanel.x + 28;
  const langBar = segments
    .map((segment) => {
      const width = Math.max(10, (segment.pct / 100) * usable);
      const rect = `<rect x="${n(cursor)}" y="${langPanel.y + 54}" width="${n(width)}" height="10" rx="5" fill="${segment.color}"/>`;
      cursor += width + barGap;
      return rect;
    })
    .join("");

  /* Largeurs estimées à 13 px : plus fidèles qu'un nombre fixe par lettre. */
  const serifW = (text) =>
    [...text].reduce((sum, ch) => {
      if (/[A-Z]/.test(ch)) return sum + 8.6;
      if (/[iljtf.,:'|!]/.test(ch)) return sum + 3.4;
      if (/[mwMW]/.test(ch)) return sum + 9.8;
      if (/[0-9]/.test(ch)) return sum + 6.6;
      return sum + 6.3;
    }, 0);
    const legendItems = segments.map((segment) => {
    const pct = `${segment.pct.toFixed(1)} %`;
    return {
      name: segment.name,
      color: segment.color,
      pct,
      nameW: serifW(segment.name),
      pctW: serifW(pct),
    };
  });
  /* Légende : un même écart partout. Nom, puis pourcentage à 7 px, puis un
     écart de 34 px avant le bloc suivant. La ligne est centrée dans le panneau. */
  const legendTop = langPanel.y + 104;
  const legendLeft = langPanel.x + 28;
  const legendRight = langPanel.x + langPanel.w - 28;
  const legendGap = 34;
  const legend = (() => {
    if (!legendItems.length) {
      return `<text x="${legendLeft}" y="${legendTop}" font-family="${SERIF}" font-size="12" fill="${MUTED}">No language data yet.</text>`;
    }
    const block = (item) => 13 + item.nameW + 7 + item.pctW;
    const blocks = legendItems.map(block);
    const rowOf = (items, indexes, y) => {
      const total = indexes.reduce((sum, index) => sum + blocks[index], 0) + legendGap * (indexes.length - 1);
      let x = legendLeft + ((legendRight - legendLeft) - total) / 2;
      return indexes
        .map((index) => {
          const item = legendItems[index];
          const svg = `<path d="M${n(x + 3.4)} ${n(y - 10.4)} l3.4 3.4 l-3.4 3.4 l-3.4 -3.4 z" fill="${item.color}"/>
      <text x="${n(x + 13)}" y="${y}" font-family="${SERIF}" font-size="13" fill="${INK}">${esc(item.name)}</text>
      <text x="${n(x + 20 + item.nameW)}" y="${y}" font-family="${SERIF}" font-size="13" fill="${INK_SOFT}">${esc(item.pct)}</text>`;
          x += blocks[index] + legendGap;
          return svg;
        })
        .join("");
    };
    const total = blocks.reduce((sum, width) => sum + width, 0) + legendGap * (legendItems.length - 1);
    if (total <= legendRight - legendLeft) {
      return rowOf(legendItems, legendItems.map((_, index) => index), legendTop);
    }
    const half = Math.ceil(legendItems.length / 2);
    return (
      rowOf(legendItems, legendItems.map((_, index) => index).slice(0, half), legendTop) +
      rowOf(legendItems, legendItems.map((_, index) => index).slice(half), legendTop + 30)
    );
  })();

  const nameSize = data.login.length > 10 ? 60 : data.login.length > 8 ? 72 : 84;

  /* --- technique --- */
  const techNames = data.languages.head.map((item) => item.name).slice(0, 5);
  const chipW = 42;
  const chipGap = 10;
  const chipStart = colCx - ((techNames.length * chipW + (techNames.length - 1) * chipGap) / 2);
  const techChips = techNames
    .map((name, index) => {
      const x = chipStart + index * (chipW + chipGap);
      const mono = ({ TypeScript: "TS", JavaScript: "JS", Python: "PY", HTML: "HT", CSS: "CS", "C#": "C#", "C++": "C++", PowerShell: "PS", Shell: "SH", Java: "JV", Go: "GO", Rust: "RS", PHP: "PHP", Vue: "VU", "Jupyter Notebook": "JN" })[name] || name.slice(0, 2).toUpperCase();
      return `<rect x="${n(x)}" y="520" width="${chipW}" height="${chipW}" rx="2" fill="${PANEL}" stroke="${GOLD}" stroke-opacity="0.34"/>
      <text x="${n(x + chipW / 2)}" y="546" text-anchor="middle" font-family="${MONO}" font-size="11.5" fill="${INK_SOFT}">${esc(mono)}</text>`;
    })
    .join("");

  /* --- braises --- */
  const rnd = (seed) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const embers = Array.from({ length: 26 }, (_, index) => {
    const x = n(30 + rnd(index + 1) * (CARD_W - 60));
    const y = n(120 + rnd(index + 7) * (CARD_H - 260));
    const radius = n(0.7 + rnd(index + 13) * 1.4);
    const opacity = n(0.1 + rnd(index + 19) * 0.3);
    const rise = n(40 + rnd(index + 23) * 80);
    const duration = n(13 + rnd(index + 29) * 10);
    const delay = n(rnd(index + 31) * 10);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${GOLD_BRIGHT}" opacity="${opacity}" class="ember" style="--o:${opacity};--r:${rise}px;--d:${duration}s;--delay:-${delay}s"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Profile card of ${esc(data.login)}">
  <style>
    .breathe { animation: breathe 7s ease-in-out infinite; }
    .ember { animation: rise var(--d) linear infinite; animation-delay: var(--delay); }
    .fog { animation: drift var(--d) ease-in-out infinite; animation-delay: var(--delay); }
    .rain { animation: fall var(--d) linear infinite; animation-delay: var(--delay); }
    @keyframes breathe { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.62; } }
    @keyframes rise { 0% { transform: translateY(0); opacity: var(--o); } 78% { opacity: var(--o); } 96%, 100% { transform: translateY(calc(var(--r) * -1)); opacity: 0; } }
    @keyframes drift { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(var(--dx)); } }
    @keyframes fall { 0% { transform: translateY(calc(var(--fall) * -1)); } 100% { transform: translateY(var(--fall)); } }
    @media (prefers-reduced-motion: reduce) { .breathe, .ember, .fog, .rain { animation: none; } }
  </style>
  <defs>
    <linearGradient id="bg" x1="0.1" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#070a07"/>
      <stop offset="0.45" stop-color="#040807"/>
      <stop offset="1" stop-color="#020403"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="${GOLD}" stop-opacity="0.7"/>
      <stop offset="0.5" stop-color="${GOLD}" stop-opacity="0.24"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0.5"/>
    </linearGradient>
    <linearGradient id="name-fill" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#f6efdd"/>
      <stop offset="0.55" stop-color="#eee7d7"/>
      <stop offset="1" stop-color="${GOLD}"/>
    </linearGradient>
    <linearGradient id="panel" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#0b100c" stop-opacity="0.86"/>
      <stop offset="1" stop-color="#050806" stop-opacity="0.9"/>
    </linearGradient>
    <radialGradient id="lantern" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${GOLD_BRIGHT}" stop-opacity="0.16"/>
      <stop offset="0.55" stop-color="${GOLD}" stop-opacity="0.06"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${GOLD_BRIGHT}" stop-opacity="0.13"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.44" r="0.78">
      <stop offset="0" stop-color="#020403" stop-opacity="0"/>
      <stop offset="0.68" stop-color="#020403" stop-opacity="0"/>
      <stop offset="1" stop-color="#020403" stop-opacity="0.6"/>
    </radialGradient>
    <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="10"/>
    </filter>
    <filter id="soft-fog" x="-30%" y="-120%" width="160%" height="340%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
    <pattern id="grain" width="5" height="5" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.6" r="0.5" fill="${INK}" opacity="0.05"/>
      <circle cx="3.6" cy="3.9" r="0.42" fill="${INK}" opacity="0.04"/>
    </pattern>
    <clipPath id="card-clip">
      <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="4"/>
    </clipPath>
  </defs>

  <g clip-path="url(#card-clip)">
    <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#bg)"/>

    <!-- décor : salle de pierre, pluie, brume -->
    ${renderEnvironment()}

    <!-- sceau -->
    <circle cx="${emblemCx}" cy="${emblemCy}" r="168" fill="url(#halo)" class="breathe"/>
    <circle cx="${emblemCx}" cy="${emblemCy}" r="128" fill="none" stroke="${GOLD}" stroke-opacity="0.3"/>
    <circle cx="${emblemCx}" cy="${emblemCy}" r="112" fill="none" stroke="${GOLD}" stroke-opacity="0.14"/>
    ${studRing}
    ${sigil(emblemCx, emblemCy, 196)}

    <!-- nom -->
    <text x="${mainCx}" y="228" text-anchor="middle" font-family="${DISPLAY}" font-size="${nameSize}" fill="${GOLD}" opacity="0.22" filter="url(#soft-glow)" letter-spacing="2">${esc(data.login)}</text>
    <text x="${mainCx}" y="228" text-anchor="middle" font-family="${DISPLAY}" font-size="${nameSize}" fill="url(#name-fill)" letter-spacing="2">${esc(data.login)}</text>
    ${ornament(mainCx, 250, 0.72, 0.5)}
    <text x="${mainCx}" y="306" text-anchor="middle" font-family="${DISPLAY}" font-size="11.5" fill="${MUTED}" letter-spacing="5">${esc(tagline)}</text>

    <!-- braises -->
    ${embers}

    <!-- colonne de gauche -->
    <path d="M44 372 V1104" stroke="${GOLD}" stroke-opacity="0.16"/>
    <path d="M332 372 V1104" stroke="${GOLD}" stroke-opacity="0.16"/>
    <g fill="${GOLD}" fill-opacity="0.5">
      <path d="M44 366 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M332 366 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M44 1104 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M332 1104 l4 4 l-4 4 l-4 -4 z"/>
    </g>

    <text x="${colCx}" y="424" text-anchor="middle" font-family="${SERIF}" font-size="15.5" font-style="italic" fill="${INK_SOFT}">${esc(intro)}</text>

    ${ornament(colCx, 456, 0.44, 0.4)}

    <text x="${colCx}" y="502" text-anchor="middle" font-family="${DISPLAY}" font-size="10" fill="${MUTED}" letter-spacing="2.6">TECH STACK</text>
    ${techChips}

    ${ornament(colCx, 600, 0.44, 0.4)}

    <text x="${colCx}" y="644" text-anchor="middle" font-family="${DISPLAY}" font-size="10" fill="${MUTED}" letter-spacing="2.6">FOCUS</text>
    ${focus
      .map(
        (item, index) =>
          `<path d="M129 ${680 + index * 26 - 4} l4 4 l-4 4 l-4 -4 z" fill="${GOLD}" fill-opacity="0.6"/>
          <text x="${colCx}" y="${680 + index * 26}" text-anchor="middle" font-family="${SERIF}" font-size="13" fill="${INK_SOFT}">${esc(item)}</text>`,
      )
      .join("")}

    ${ornament(colCx, 772, 0.44, 0.4)}

    <text x="${colCx}" y="816" text-anchor="middle" font-family="${DISPLAY}" font-size="10" fill="${MUTED}" letter-spacing="2.6">PROFILE</text>
    ${site ? `<text x="${colCx}" y="848" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${GOLD_BRIGHT}">${esc(site)}</text>` : ""}
    <text x="${colCx}" y="872" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${MUTED}">${esc(shortDate(today))}</text>

    <circle cx="${colCx}" cy="972" r="62" fill="none" stroke="${GOLD}" stroke-opacity="0.18"/>
    <g transform="translate(${colCx},964) scale(2.1)" stroke="${GOLD_BRIGHT}" stroke-opacity="0.8" fill="none" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="0" cy="-32" r="4" stroke-opacity="0.6"/>
      <path d="M-6 -26 h12"/>
      <path d="M-10 -20 h20 l-3 30 h-14 z"/>
      <path d="M-4 -20 l-1 30M4 -20 l1 30" stroke-opacity="0.3"/>
      <path d="M0 -10c5 5 7 9 7 12a7 7 0 0 1 -14 0c0 -3 2 -7 7 -12z" fill="${GOLD_BRIGHT}" fill-opacity="0.28" stroke="none"/>
      <path d="M-9 10 h18"/>
      <path d="M-6 10 v5 h12 v-5" stroke-opacity="0.5"/>
    </g>

    <!-- panneau statistiques -->
    ${frame(statBox)}
    ${statRules}
    ${stats}

    <!-- panneau contributions -->
    ${frame(heat)}
    <path d="M${heat.x + 30} 658 h2 v-12 h3 v12 h2 v-7 h2 v7" fill="none" stroke="${GOLD}" stroke-opacity="0.8" stroke-width="1.2" stroke-linejoin="round"/>
    <text x="${heat.x + 50}" y="656" font-family="${DISPLAY}" font-size="11" fill="${GOLD_BRIGHT}" letter-spacing="2.6">CONTRIBUTIONS</text>
    <text x="${heat.x + heat.w - 30}" y="656" text-anchor="end" font-family="${SERIF}" font-size="12" fill="${MUTED}">${new Intl.NumberFormat("en-US").format(data.commits)} contributions · last 12 months</text>
    <path d="M${heat.x + 30} 670 H${heat.x + heat.w - 30}" stroke="${GOLD}" stroke-opacity="0.14"/>
    ${monthCells}
    ${weekdays}
    ${cells}
    ${heatLegend}

    <!-- panneau langages -->
    ${frame(langPanel)}
    <text x="${langPanel.x + 30}" y="${langPanel.y + 34}" font-family="${DISPLAY}" font-size="11" fill="${GOLD_BRIGHT}" letter-spacing="2.6">${esc(labels.langs.toUpperCase())}</text>
    <text x="${langPanel.x + langPanel.w - 30}" y="${langPanel.y + 34}" text-anchor="end" font-family="${SERIF}" font-size="12" fill="${MUTED}">${data.languages.count} languages</text>
    <path d="M${langPanel.x + 30} ${langPanel.y + 46} H${langPanel.x + langPanel.w - 30}" stroke="${GOLD}" stroke-opacity="0.14"/>
    ${langBar}
    ${legend}

    <!-- bas de carte -->
    ${ornament(mainCx, 1080, 0.86, 0.42)}

    <!-- grain et vignette -->
    <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#grain)"/>
    <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#vignette)"/>
  </g>

  <rect x="12.5" y="12.5" width="${CARD_W - 25}" height="${CARD_H - 25}" rx="3" fill="none" stroke="url(#edge)"/>
  <rect x="21.5" y="21.5" width="${CARD_W - 43}" height="${CARD_H - 43}" rx="2" fill="none" stroke="${INK}" stroke-opacity="0.06"/>
  <g fill="none" stroke="${GOLD}" stroke-opacity="0.55">
    <path d="M22 104 C22 60 60 22 104 22"/>
    <path d="M${CARD_W - 22} 104 C${CARD_W - 22} 60 ${CARD_W - 60} 22 ${CARD_W - 104} 22"/>
    <path d="M22 ${CARD_H - 104} C22 ${CARD_H - 60} 60 ${CARD_H - 22} 104 ${CARD_H - 22}"/>
    <path d="M${CARD_W - 22} ${CARD_H - 104} C${CARD_W - 22} ${CARD_H - 60} ${CARD_W - 60} ${CARD_H - 22} ${CARD_W - 104} ${CARD_H - 22}"/>
  </g>
  <g fill="${GOLD}" fill-opacity="0.6">
    <circle cx="104" cy="22" r="1.8"/><circle cx="${CARD_W - 104}" cy="22" r="1.8"/>
    <circle cx="104" cy="${CARD_H - 22}" r="1.8"/><circle cx="${CARD_W - 104}" cy="${CARD_H - 22}" r="1.8"/>
    <circle cx="22" cy="104" r="1.8"/><circle cx="22" cy="${CARD_H - 104}" r="1.8"/>
    <circle cx="${CARD_W - 22}" cy="104" r="1.8"/><circle cx="${CARD_W - 22}" cy="${CARD_H - 104}" r="1.8"/>
  </g>
</svg>
`;
}
