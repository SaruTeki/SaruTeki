#!/usr/bin/env node
/**
 * Génère la carte de profil GitHub (assets/card.svg), les boutons (assets/pill-*.svg)
 * et un aperçu local (preview.html).
 *
 *   node scripts/generate.mjs --user monpseudo                     # vraies données publiques
 *   GITHUB_TOKEN=xxx node scripts/generate.mjs --user monpseudo    # + données privées (GraphQL)
 *   node scripts/generate.mjs --demo                               # données d'exemple
 */

import fs from "node:fs";
import path from "node:path";

import { renderEnvironment } from "./environment.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CARD_W = 1200;
const CARD_H = 1180;

const SERIF =
  "Palatino, 'Palatino Linotype', 'Book Antiqua', Georgia, 'Times New Roman', serif";
const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

/* Palette : royaume de nuit, lumière de glace, un peu d'or de lanterne. */
const INK = "#e8f2ff";
const INK_SOFT = "#c2d8ef";
const MUTED = "#7f9ab8";
const CYAN = "#7fd7ff";
const GOLD = "#f2d49b";
const LINE = "#2b4a6c";
const PANEL = "#08152a";
const LANGS = ["#e8f2ff", "#8fc6ea", "#5d9fd0", "#3f7db0", "#2c5b85"];

/* ------------------------------- utilitaires ------------------------------ */

const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const n = (value) => Number(value.toFixed(2));

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) args[name] = true;
    else {
      args[name] = next;
      i += 1;
    }
  }
  return args;
}

const dayKey = (date) => date.toISOString().slice(0, 10);

function addDays(date, days) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function frDate(date) {
  return date
    .toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(".", "");
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** 52 semaines de 7 jours (dimanche -> samedi), plus les totaux. */
function buildWeeks(eventDays) {
  const counts = new Map();
  for (const day of eventDays) counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);

  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
  const lastSunday = addDays(today, -today.getUTCDay());

  const weeks = [];
  for (let index = 51; index >= 0; index -= 1) {
    const start = addDays(lastSunday, -index * 7);
    const days = [];
    let total = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const date = dayKey(addDays(start, offset));
      const count = counts.get(date) ?? 0;
      days.push({ date, count });
      total += count;
    }
    weeks.push({ start: dayKey(start), count: total, days });
  }

  const last30 = eventDays
    .filter((day) => day.date > dayKey(addDays(today, -30)))
    .reduce((sum, day) => sum + day.count, 0);
  const total = weeks.reduce((sum, week) => sum + week.count, 0);
  return { weeks, last30, total };
}

function topLanguages(byBytes) {
  const sorted = Object.entries(byBytes)
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, [, bytes]) => sum + bytes, 0) || 1;
  const head = sorted.slice(0, 4).map(([name, bytes]) => ({
    name,
    pct: (bytes / total) * 100,
  }));
  const restBytes = sorted.slice(4).reduce((sum, [, bytes]) => sum + bytes, 0);
  return { head, rest: (restBytes / total) * 100, count: sorted.length };
}

/* ------------------------------ sources de données ------------------------ */

async function json(url, token, accept = "application/vnd.github+json") {
  const res = await fetch(url, {
    headers: {
      accept,
      "user-agent": "profile-card-generator",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const hint =
      res.status === 403 || res.status === 429
        ? " (limite de l'API GitHub atteinte : utilise GITHUB_TOKEN ou --demo)"
        : "";
    throw new Error(`${res.status} ${res.statusText} — ${url}${hint}`);
  }
  return res.json();
}

const GRAPHQL = `
query ($login: String!) {
  user(login: $login) {
    login
    name
    bio
    websiteUrl
    all: repositories(ownerAffiliations: OWNER) { totalCount }
    priv: repositories(ownerAffiliations: OWNER, privacy: PRIVATE) { totalCount }
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      nodes {
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

async function viaGraphQL(login, token) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "user-agent": "profile-card-generator",
    },
    body: JSON.stringify({ query: GRAPHQL, variables: { login } }),
  });
  if (!res.ok) throw new Error(`GraphQL ${res.status} ${res.statusText}`);
  const payload = await res.json();
  if (payload.errors) throw new Error(`GraphQL : ${payload.errors[0].message}`);

  const user = payload.data.user;
  const byBytes = {};
  for (const repo of user.repositories.nodes) {
    for (const edge of repo.languages.edges) {
      byBytes[edge.node.name] = (byBytes[edge.node.name] ?? 0) + edge.size;
    }
  }

  const eventDays = user.contributionsCollection.contributionCalendar.weeks.flatMap((week) =>
    week.contributionDays.map((day) => ({ date: day.date, count: day.contributionCount })),
  );
  const { weeks, last30, total } = buildWeeks(eventDays);

  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || "",
    site: user.websiteUrl || "",
    commits: total,
    last30,
    repos: user.all.totalCount,
    privateRepos: user.priv.totalCount,
    weeks,
    languages: topLanguages(byBytes),
  };
}

async function viaREST(login) {
  const user = await json(`https://api.github.com/users/${login}`);
  const repos = await json(
    `https://api.github.com/users/${login}/repos?per_page=100&type=owner&sort=pushed`,
  );

  const byBytes = {};
  for (const repo of repos.slice(0, 20)) {
    try {
      const langs = await json(repo.languages_url);
      for (const [name, bytes] of Object.entries(langs)) {
        byBytes[name] = (byBytes[name] ?? 0) + bytes;
      }
    } catch {
      /* un dépôt inaccessible ne bloque pas la génération */
    }
  }

  let eventDays = [];
  try {
    const calendar = await json(
      `https://github-contributions-api.jogruber.de/v4/${login}?y=last`,
      "",
    );
    eventDays = calendar.contributions.map((day) => ({ date: day.date, count: day.count }));
  } catch {
    /* pas de calendrier : la carte reste lisible */
  }

  const { weeks, last30, total } = buildWeeks(eventDays);

  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || "",
    site: user.blog || "",
    commits: total,
    last30,
    repos: user.public_repos,
    privateRepos: 0,
    weeks,
    languages: topLanguages(byBytes),
  };
}

function demoData(cfg) {
  const counts = [
    0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 0, 3, 0, 1, 0, 0, 1, 0, 2, 0, 0, 0, 2, 1, 0, 0, 4, 0, 1, 0, 0, 0,
    2, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 0, 3, 0, 0, 1, 0, 6, 14, 9, 4,
  ];
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
  const lastSunday = addDays(today, -today.getUTCDay());
  const weeks = [];
  for (let index = 0; index < 52; index += 1) {
    const start = addDays(lastSunday, -(51 - index) * 7);
    const days = [];
    let total = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const base = counts[(index * 7 + offset) % counts.length];
      const count = offset === 0 ? 0 : Math.min(base, 3);
      days.push({ date: dayKey(addDays(start, offset)), count });
      total += count;
    }
    weeks.push({ start: dayKey(start), count: total, days });
  }
  return {
    login: cfg.login === "VOTRE-PSEUDO" ? "votre-pseudo" : cfg.login,
    name: "Ton nom affiché",
    bio: "",
    site: "https://exemple.com",
    commits: weeks.reduce((sum, week) => sum + week.count, 0),
    last30: counts.slice(-5).reduce((sum, count) => sum + count, 0),
    repos: 25,
    privateRepos: 24,
    weeks,
    languages: {
      head: [
        { name: "JavaScript", pct: 44.0 },
        { name: "C#", pct: 28.1 },
        { name: "Python", pct: 12.6 },
        { name: "HTML", pct: 6.9 },
      ],
      rest: 8.4,
      count: 10,
    },
  };
}

/* --------------------------------- art / svg ------------------------------ */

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

const chamferPath = (x, y, w, h, c) =>
  `M${n(x + c)} ${n(y)} H${n(x + w - c)} L${n(x + w)} ${n(y + c)} V${n(y + h - c)} L${n(x + w - c)} ${n(y + h)} H${n(x + c)} L${n(x)} ${n(y + h - c)} V${n(y + c)} Z`;

/** Cadre gravé : coins coupés, filet intérieur, liseré et clous d'angle. */
function frame(box, { cut = 26, rule = 22 } = {}) {
  const { x, y, w, h } = box;
  const studs = [
    [x + cut, y],
    [x + w - cut, y],
    [x + cut, y + h],
    [x + w - cut, y + h],
  ]
    .map(
      ([cx, cy]) =>
        `<path d="M${n(cx)} ${n(cy - 3.2)} l3.2 3.2 l-3.2 3.2 l-3.2 -3.2 z" fill="${CYAN}" fill-opacity="0.5"/>`,
    )
    .join("");
  return `
    <path d="${chamferPath(x, y, w, h, cut)}" fill="url(#panel)" stroke="#31547a" stroke-opacity="0.85"/>
    <path d="${chamferPath(x + 8, y + 8, w - 16, h - 16, cut - 6)}" fill="none" stroke="#2a4a6c" stroke-opacity="0.55"/>
    <path d="M${x + 30} ${y + rule} H${x + w - 30}" stroke="#3d6a92" stroke-opacity="0.45"/>
    <path d="M${x + w / 2} ${n(y + rule - 3.8)} l3.8 3.8 l-3.8 3.8 l-3.8 -3.8 z" fill="${CYAN}" fill-opacity="0.45"/>
    ${studs}`;
}

function renderCard(data, cfg) {
  const labels = cfg.labels;
  const tagline = (cfg.tagline || "THE LOST DEVELOPER").toUpperCase();
  const intro = cfg.intro || data.bio || "Exploring ideas, one project at a time.";
  const focus = cfg.focus || ["Design systems", "Developer tooling", "Game interfaces"];
  const site = (data.site || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);

  /* --- en-tête : emblème + nom --- */
  const emblemCx = 172;
  const emblemCy = 194;
  const tickRing = Array.from({ length: 60 }, (_, index) => {
    const angle = (index / 60) * Math.PI * 2;
    const inner = index % 5 === 0 ? 106 : 111;
    const x1 = emblemCx + Math.cos(angle) * inner;
    const y1 = emblemCy + Math.sin(angle) * inner;
    const x2 = emblemCx + Math.cos(angle) * 118;
    const y2 = emblemCy + Math.sin(angle) * 118;
    return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${CYAN}" stroke-opacity="${index % 5 === 0 ? 0.4 : 0.18}" stroke-width="1"/>`;
  }).join("");
  const emblemStuds = [
    [emblemCx, emblemCy - 118],
    [emblemCx + 118, emblemCy],
    [emblemCx, emblemCy + 118],
    [emblemCx - 118, emblemCy],
  ]
    .map(
      ([cx, cy]) =>
        `<path d="M${n(cx)} ${n(cy - 5)} l5 5 l-5 5 l-5 -5 z" fill="${CYAN}" fill-opacity="0.85"/>`,
    )
    .join("");
  const maskPath = `M0 96
    C-26 94 -42 82 -48 64
    C-53 46 -55 26 -54 8
    C-54 -2 -51 -12 -45 -20
    C-56 -34 -68 -62 -60 -82
    L-57 -90
    C-48 -72 -42 -56 -40 -44
    C-30 -50 -16 -54 0 -54
    C16 -54 30 -50 40 -44
    C42 -56 48 -72 57 -90
    L60 -82
    C68 -62 56 -34 45 -20
    C51 -12 54 -2 54 8
    C55 26 53 46 48 64
    C42 82 26 94 0 96 Z`;
  const maskTransform = `translate(${emblemCx},${emblemCy})`;
  const eyes = [-23, 23]
    .map(
      (x) =>
        `<ellipse cx="${x}" cy="36" rx="12.5" ry="16" transform="rotate(${x < 0 ? -7 : 7} ${x} 36)" fill="#03080f" stroke="#a8dcff" stroke-opacity="0.65" stroke-width="1.2"/>
         <ellipse cx="${x}" cy="40" rx="6" ry="8" fill="#7fd7ff" opacity="0.18"/>`,
    )
    .join("");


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
    <g transform="translate(${n(cx)},${statY + 52})" fill="none" stroke="${CYAN}" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${
      stat.icon === "calendar"
        ? `<rect x="-8" y="-7" width="16" height="15" rx="2"/><path d="M-8 -2h16M-4 -10v5M4 -10v5"/>`
        : stat.icon === "book"
          ? `<path d="M-8 -8h10a4 4 0 0 1 4 4v12h-10a4 4 0 0 1 -4 -4z"/><path d="M-2 -8v14"/>`
          : stat.icon === "code"
            ? `<path d="M-3 -7l-7 7l7 7M3 -7l7 7l-7 7"/>`
            : `<path d="M-8 8v-9M0 8v-15M8 8v-6"/><path d="M-10 8h20"/>`
    }</g>
    <text x="${n(cx)}" y="${statY + 96}" text-anchor="middle" font-family="${SERIF}" font-size="36" font-weight="600" fill="${INK}" letter-spacing="0.5">${esc(new Intl.NumberFormat("fr-FR").format(stat.value))}</text>
    <text x="${n(cx)}" y="${statY + 122}" text-anchor="middle" font-family="${SERIF}" font-size="12" fill="${MUTED}" letter-spacing="1.2">${esc(stat.label.toUpperCase())}</text>`;
    })
    .join("");

  const statRules = [552, 752, 952]
    .map(
      (x) =>
        `<line x1="${x}" y1="${statY + 28}" x2="${x}" y2="${statY + 120}" stroke="${LINE}" stroke-opacity="0.7"/>`,
    )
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
  const heatColors = ["#101f36", "#183a5c", "#245f8d", "#3f9ccb", "#7fd7ff"];

  const cells = data.weeks
    .map((week, weekIndex) =>
      week.days
        .map((day, dayIndex) => {
          const level = levelOf(day.count);
          const x = gridX + weekIndex * (cell + gap);
          const y = gridY + dayIndex * (cell + gap);
          const glow =
            level === 4
              ? `<rect x="${n(x - 1.5)}" y="${n(y - 1.5)}" width="${cell + 3}" height="${cell + 3}" rx="3" fill="${CYAN}" opacity="0.18"/>`
              : "";
          return `${glow}<rect x="${n(x)}" y="${n(y)}" width="${cell}" height="${cell}" rx="2.5" fill="${heatColors[level]}"/>`;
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
      return `<text x="${n(x)}" y="${heat.y + 68}" font-family="${SERIF}" font-size="12" fill="${MUTED}" letter-spacing="0.4">${MONTHS[date.getUTCMonth()]}</text>`;
    })
    .join("");

  const weekdays = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"]
    .map((name, index) =>
      index % 2 === 1
        ? `<text x="${heat.x + 38}" y="${gridY + index * (cell + gap) + 8}" text-anchor="end" font-family="${SERIF}" font-size="11" fill="#6d8bab">${name}</text>`
        : "",
    )
    .join("");

  const heatLegend = `
    <g transform="translate(${heat.x + 48},${heat.y + heat.h - 22})">
      <text x="0" y="8" font-family="${SERIF}" font-size="11" fill="#6d8bab">Moins</text>
      ${heatColors
        .map(
          (color, index) =>
            `<rect x="${34 + index * 16}" y="0" width="10" height="10" rx="2.5" fill="${color}"/>`,
        )
        .join("")}
      <text x="${34 + 5 * 16 + 6}" y="8" font-family="${SERIF}" font-size="11" fill="#6d8bab">Plus</text>
    </g>`;

  /* --- langages --- */
  const langPanel = { x: 352, y: 876, w: 800, h: 176 };
  const segments = [...data.languages.head, { name: labels.other, pct: data.languages.rest }]
    .filter((item) => item.pct > 0)
    .map((item, index) => ({ ...item, color: LANGS[index % LANGS.length] }));
  const barGap = 4;
  const barWidth = langPanel.w - 56;
  const usable = barWidth - barGap * (segments.length - 1);
  let cursor = langPanel.x + 28;
  const langBar = segments
    .map((segment) => {
      const width = Math.max(10, (segment.pct / 100) * usable);
      const rect = `<rect x="${n(cursor)}" y="${langPanel.y + 54}" width="${n(width)}" height="12" rx="6" fill="${segment.color}"/>`;
      cursor += width + barGap;
      return rect;
    })
    .join("");

  const legendItems = segments.map((segment) => ({
    name: segment.name,
    color: segment.color,
    pct: `${segment.pct.toFixed(1).replace(".", ",")} %`,
  }));
  const legendRow = (items, y, startX) => {
    let x = startX;
    return items
      .map((item) => {
        const group = `<circle cx="${n(x + 3)}" cy="${y - 3}" r="3" fill="${item.color}"/>
      <text x="${n(x + 12)}" y="${y}" font-family="${SERIF}" font-size="12.5" fill="${INK_SOFT}">${esc(item.name)}</text>
      <text x="${n(x + 12 + item.name.length * 6.5)}" y="${y}" font-family="${MONO}" font-size="10.5" fill="${MUTED}">${esc(item.pct)}</text>`;
        x += 14 + item.name.length * 6.5 + 50;
        return group;
      })
      .join("");
  };
  const legend = segments.length
    ? `${legendRow(legendItems.slice(0, 3), langPanel.y + 102, langPanel.x + 28)}
    ${legendRow(legendItems.slice(3), langPanel.y + 130, langPanel.x + 28)}`
    : `<text x="${langPanel.x + 28}" y="${langPanel.y + 104}" font-family="${SERIF}" font-size="11.5" fill="${MUTED}">Aucune donnée de langage pour l'instant.</text>`;

  const nameSize = data.login.length > 10 ? 72 : data.login.length > 8 ? 84 : 98;

  /* --- technique --- */
  const techNames = data.languages.head.map((item) => item.name).slice(0, 5);
  const techChips = techNames
    .map((name, index) => {
      const x = 68 + index * 52;
      const mono = ({ TypeScript: "TS", JavaScript: "JS", Python: "PY", HTML: "HT", CSS: "CS", "C#": "C#", "C++": "C++", PowerShell: "PS", Shell: "SH", Java: "JV", Go: "GO", Rust: "RS", PHP: "PHP", Vue: "VU", "Jupyter Notebook": "JN" })[name] || name.slice(0, 2).toUpperCase();
      return `<rect x="${x}" y="580" width="42" height="42" rx="11" fill="${PANEL}" stroke="${LINE}"/>
      <text x="${x + 21}" y="606" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${INK_SOFT}">${esc(mono)}</text>`;
    })
    .join("");

  /* --- poussière --- */
  const rnd = (seed) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const dust = Array.from({ length: 36 }, (_, index) => {
    const x = n(30 + rnd(index + 1) * (CARD_W - 60));
    const y = n(90 + rnd(index + 7) * (CARD_H - 220));
    const radius = n(0.7 + rnd(index + 13) * 1.7);
    const opacity = n(0.16 + rnd(index + 19) * 0.34);
    const rise = n(30 + rnd(index + 23) * 54);
    const duration = n(9 + rnd(index + 29) * 8);
    const delay = n(rnd(index + 31) * 9);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="#d8ecff" opacity="${opacity}" class="dust" style="--o:${opacity};--r:${rise}px;--d:${n(duration * 1.15)}s;--delay:-${delay}s"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Profil de ${esc(data.login)}">
  <style>
    .sweep { transform: translateX(-360px); animation: sweep 7.5s ease-in-out infinite; }
    .breathe { animation: breathe 5.5s ease-in-out infinite; }
    .flicker { animation: flicker 4.2s ease-in-out infinite; }
    .dust { animation: rise var(--d) linear infinite; animation-delay: var(--delay); }
    .fog { animation: drift var(--d) ease-in-out infinite; animation-delay: var(--delay); }
    @keyframes sweep { 0% { transform: translateX(-360px); } 42% { transform: translateX(1020px); } 100% { transform: translateX(1020px); } }
    @keyframes breathe { 0%, 100% { opacity: 0.42; } 50% { opacity: 0.72; } }
    @keyframes flicker { 0%, 100% { opacity: 0.78; } 30% { opacity: 1; } 55% { opacity: 0.84; } 80% { opacity: 1; } }
    @keyframes rise { 0% { transform: translateY(0); opacity: var(--o); } 78% { opacity: var(--o); } 96%, 100% { transform: translateY(calc(var(--r) * -1)); opacity: 0; } }
    @keyframes drift { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(var(--dx)); } }
    @media (prefers-reduced-motion: reduce) { .sweep, .breathe, .flicker, .dust, .fog { animation: none; } }
  </style>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#0a1426"/>
      <stop offset="0.42" stop-color="#081326"/>
      <stop offset="1" stop-color="#050b16"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0" stop-color="#6f9cc8" stop-opacity="0.75"/>
      <stop offset="0.5" stop-color="#24405f"/>
      <stop offset="1" stop-color="#122036"/>
    </linearGradient>
    <linearGradient id="name-fill" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.6" stop-color="#e2eefc"/>
      <stop offset="1" stop-color="#b7d2ee"/>
    </linearGradient>
    <linearGradient id="panel" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#0b1a2f" stop-opacity="0.94"/>
      <stop offset="1" stop-color="#071121" stop-opacity="0.94"/>
    </linearGradient>
    <radialGradient id="moon" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#eef6ff" stop-opacity="0.85"/>
      <stop offset="0.35" stop-color="#cfe2f6" stop-opacity="0.55"/>
      <stop offset="0.7" stop-color="#7fa8cf" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#7fa8cf" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="mask-glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#7fd7ff" stop-opacity="0.16"/>
      <stop offset="0.6" stop-color="#4f9ed6" stop-opacity="0.07"/>
      <stop offset="1" stop-color="#2b5a9c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.42" r="0.78">
      <stop offset="0" stop-color="#04080f" stop-opacity="0"/>
      <stop offset="0.66" stop-color="#04080f" stop-opacity="0"/>
      <stop offset="1" stop-color="#04080f" stop-opacity="0.55"/>
    </radialGradient>
    <radialGradient id="lantern" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#f2d49b" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#f2d49b" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#6fc6ff" stop-opacity="0.28"/>
      <stop offset="0.55" stop-color="#3f7fd6" stop-opacity="0.09"/>
      <stop offset="1" stop-color="#2b5a9c" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
    <filter id="fog" x="-30%" y="-120%" width="160%" height="340%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
    <pattern id="stipple" width="7" height="7" patternUnits="userSpaceOnUse">
      <circle cx="3.5" cy="3.5" r="0.85" fill="#9fd0ee" opacity="0.3"/>
    </pattern>
    <linearGradient id="mask-fill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#10233a"/>
      <stop offset="1" stop-color="#050c16"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.62"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <mask id="name-mask" maskUnits="userSpaceOnUse" x="0" y="90" width="${CARD_W}" height="180">
      <text x="700" y="212" text-anchor="middle" font-family="${SERIF}" font-size="${nameSize}" font-weight="500" letter-spacing="2" fill="#ffffff">${esc(data.login)}</text>
    </mask>
    <clipPath id="card-clip">
      <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="6"/>
    </clipPath>
  </defs>

  <g clip-path="url(#card-clip)">
    <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#bg)"/>

    <!-- décor : royaume souterrain -->
    ${renderEnvironment()}
    <circle cx="700" cy="180" r="330" fill="url(#halo)" opacity="0.4"/>

    <!-- emblème -->
    <circle cx="${emblemCx}" cy="${emblemCy}" r="152" fill="url(#halo)" opacity="0.6" class="breathe"/>
    <circle cx="${emblemCx}" cy="${emblemCy}" r="120" fill="#040c18" opacity="0.9"/>
    <circle cx="${emblemCx}" cy="${emblemCy}" r="96" fill="url(#mask-glow)"/>
    ${tickRing}
    <circle cx="${emblemCx}" cy="${emblemCy}" r="118" fill="none" stroke="#79a9d4" stroke-opacity="0.6"/>
    <circle cx="${emblemCx}" cy="${emblemCy}" r="104" fill="none" stroke="#22405e"/>

    <path d="${maskPath}" transform="${maskTransform}" fill="url(#mask-fill)"/>
    <path d="${maskPath}" transform="${maskTransform}" fill="url(#stipple)"/>
    <path d="${maskPath}" transform="${maskTransform}" fill="none" stroke="#7fd7ff" stroke-opacity="0.45" stroke-width="8" filter="url(#soft-glow)"/>
    <path d="${maskPath}" transform="${maskTransform}" fill="none" stroke="#cfebff" stroke-width="2"/>
    <g transform="${maskTransform}">${eyes}</g>
    ${emblemStuds}

    <!-- nom -->
    <text x="700" y="212" text-anchor="middle" font-family="${SERIF}" font-size="${nameSize}" font-weight="500" fill="${CYAN}" opacity="0.3" filter="url(#soft-glow)" letter-spacing="2">${esc(data.login)}</text>
    <text x="700" y="212" text-anchor="middle" font-family="${SERIF}" font-size="${nameSize}" font-weight="500" fill="url(#name-fill)" letter-spacing="2">${esc(data.login)}</text>
    <g mask="url(#name-mask)">
      <g transform="skewX(-14)"><rect x="0" y="108" width="160" height="156" fill="url(#shine)" class="sweep"/></g>
    </g>
    <path d="M470 250 H640" stroke="#5f8fb8" stroke-opacity="0.45"/>
    <path d="M700 244 l6 6 l-6 6 l-6 -6 z" fill="${CYAN}" fill-opacity="0.7"/>
    <path d="M760 250 H930" stroke="#5f8fb8" stroke-opacity="0.45"/>
    <text x="700" y="286" text-anchor="middle" font-family="${SERIF}" font-size="14" fill="${INK_SOFT}" letter-spacing="6">— ${esc(tagline)} —</text>

    <!-- poussière -->
    ${dust}

    <!-- colonne de gauche -->
    <rect x="48" y="404" width="272" height="36" rx="18" fill="${PANEL}" stroke="${LINE}"/>
    <text x="184" y="427" text-anchor="middle" font-family="${SERIF}" font-size="12.5" fill="${INK_SOFT}" letter-spacing="2.4">${esc(cfg.badgeText || "THE LOST DEVELOPER")}</text>

    <text x="184" y="480" text-anchor="middle" font-family="${SERIF}" font-size="15" font-style="italic" fill="#a8c4e0">${esc(intro)}</text>

    <path d="M92 520 H276" stroke="${LINE}"/>
    <path d="M184 514 l6 6 l-6 6 l-6 -6 z" fill="${CYAN}" fill-opacity="0.55"/>

    <text x="184" y="562" text-anchor="middle" font-family="${SERIF}" font-size="11.5" fill="${MUTED}" letter-spacing="2.2">TECH STACK</text>
    ${techChips}

    <path d="M92 660 H276" stroke="${LINE}"/>
    <text x="184" y="700" text-anchor="middle" font-family="${SERIF}" font-size="11.5" fill="${MUTED}" letter-spacing="2.2">FOCUS</text>
    ${focus
      .map(
        (item, index) =>
          `<text x="184" y="${732 + index * 24}" text-anchor="middle" font-family="${SERIF}" font-size="12" fill="${INK_SOFT}">${esc(item)}</text>`,
      )
      .join("")}

    <path d="M92 818 H276" stroke="${LINE}"/>
    <text x="184" y="858" text-anchor="middle" font-family="${SERIF}" font-size="11.5" fill="${MUTED}" letter-spacing="2.2">PROFILE</text>
    ${site ? `<text x="184" y="888" text-anchor="middle" font-family="${MONO}" font-size="11.5" fill="#93aecb">${esc(site)}</text>` : ""}
    <text x="184" y="912" text-anchor="middle" font-family="${MONO}" font-size="11.5" fill="#6d8bab">${esc(frDate(today))}</text>

    <circle cx="184" cy="1012" r="74" fill="url(#lantern)" class="flicker"/>
    <g transform="translate(184,1018)" stroke="${GOLD}" stroke-opacity="0.75" fill="none" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-7 -30 h14M-7 -30 v5M7 -30 v5"/>
      <path d="M-9 -25 h18 l-2 28 h-14 z"/>
      <path d="M-4 -18 h8 v13 h-8 z" fill="${GOLD}" fill-opacity="0.32" stroke="none"/>
      <path d="M-8 5 h16"/>
    </g>

    <!-- montants de la colonne -->
    <path d="M40 372 V1104" stroke="#24405f" stroke-opacity="0.5"/>
    <path d="M328 372 V1104" stroke="#24405f" stroke-opacity="0.5"/>
    <g fill="${CYAN}" fill-opacity="0.35">
      <path d="M40 366 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M328 366 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M40 1104 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M328 1104 l4 4 l-4 4 l-4 -4 z"/>
    </g>

    <!-- colonne gravée -->
    <path d="M336 468 V1046" stroke="${LINE}" stroke-opacity="0.45"/>
    <g fill="${CYAN}" fill-opacity="0.4">
      <path d="M336 520 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M336 752 l4 4 l-4 4 l-4 -4 z"/>
      <path d="M336 984 l4 4 l-4 4 l-4 -4 z"/>
    </g>

    <!-- panneau statistiques -->
    ${frame(statBox)}
    ${statRules}
    ${stats}

    <!-- panneau contributions -->
    ${frame(heat)}
    <path d="M${heat.x + 28} 652 h6 v-9 h4 v9 h6" fill="none" stroke="${CYAN}" stroke-opacity="0.7" stroke-width="1.3"/>
    <text x="${heat.x + 50}" y="654" font-family="${SERIF}" font-size="12.5" fill="${INK_SOFT}" letter-spacing="2">CONTRIBUTIONS</text>
    <text x="${heat.x + heat.w - 28}" y="654" text-anchor="end" font-family="${SERIF}" font-size="11" fill="${MUTED}">${new Intl.NumberFormat("fr-FR").format(data.commits)} contributions · 12 derniers mois</text>
    ${monthCells}
    ${weekdays}
    ${cells}
    ${heatLegend}

    <!-- panneau langages -->
    ${frame(langPanel)}
    <text x="${langPanel.x + 28}" y="${langPanel.y + 34}" font-family="${SERIF}" font-size="12.5" fill="${INK_SOFT}" letter-spacing="2">${esc(labels.langs.toUpperCase())}</text>
    ${langBar}
    ${legend}
    <text x="${langPanel.x + langPanel.w - 28}" y="${langPanel.y + 34}" text-anchor="end" font-family="${SERIF}" font-size="11" fill="${MUTED}">${data.languages.count} langages</text>

    <!-- bas de carte -->
    <path d="M360 1092 H840" stroke="${LINE}" stroke-opacity="0.8"/>
    <path d="M600 1084 l8 8 l-8 8 l-8 -8 z" fill="${CYAN}" fill-opacity="0.55"/>
  </g>

  <rect x="12.5" y="12.5" width="${CARD_W - 25}" height="${CARD_H - 25}" rx="4" fill="none" stroke="url(#edge)"/>
  <rect x="22.5" y="22.5" width="${CARD_W - 45}" height="${CARD_H - 45}" rx="2" fill="none" stroke="#26425f" stroke-opacity="0.55"/>
  <g fill="none" stroke="#4d7398" stroke-opacity="0.75">
    <path d="M22 108 C22 62 62 22 108 22"/>
    <path d="M${CARD_W - 22} 108 C${CARD_W - 22} 62 ${CARD_W - 62} 22 ${CARD_W - 108} 22"/>
    <path d="M22 ${CARD_H - 108} C22 ${CARD_H - 62} 62 ${CARD_H - 22} 108 ${CARD_H - 22}"/>
    <path d="M${CARD_W - 22} ${CARD_H - 108} C${CARD_W - 22} ${CARD_H - 62} ${CARD_W - 62} ${CARD_H - 22} ${CARD_W - 108} ${CARD_H - 22}"/>
  </g>
  <g fill="${CYAN}" fill-opacity="0.65">
    <circle cx="108" cy="22" r="2"/><circle cx="${CARD_W - 108}" cy="22" r="2"/>
    <circle cx="108" cy="${CARD_H - 22}" r="2"/><circle cx="${CARD_W - 108}" cy="${CARD_H - 22}" r="2"/>
    <circle cx="22" cy="108" r="2"/><circle cx="22" cy="${CARD_H - 108}" r="2"/>
    <circle cx="${CARD_W - 22}" cy="108" r="2"/><circle cx="${CARD_W - 22}" cy="${CARD_H - 108}" r="2"/>
  </g>
</svg>
`;
}

function pillWidth(label) {
  return Math.round(66 + label.length * 7.8 + 40);
}

function renderPill(link) {
  const label = link.label;
  const slug = link.icon || label.toLowerCase();
  const width = pillWidth(label);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="46" viewBox="0 0 ${width} 46" role="img" aria-label="${esc(label)}">
  <defs>
    <linearGradient id="pill-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1e34"/>
      <stop offset="1" stop-color="#08111f"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${width - 1}" height="45" rx="23" fill="url(#pill-bg)" stroke="#2f5175"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="45" rx="23" fill="none" stroke="#7fd7ff" stroke-opacity="0.12"/>
  <g transform="translate(27,23)" fill="none" stroke="#bfe2ff" stroke-opacity="0.85" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${icon(slug)}</g>
  <text x="46" y="28" font-family="${SERIF}" font-size="15" font-weight="500" fill="#e9f3ff" letter-spacing="0.4">${esc(label)}</text>
  <text x="${width - 22}" y="28.5" text-anchor="end" font-family="${SERIF}" font-size="13" fill="#6f93b8">↗</text>
</svg>
`;
}

function renderDivider(width = 260) {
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

function renderPreview(cardSvg, pills) {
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
      .pills svg { display: block; height: 46px; width: auto; }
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

/* ---------------------------------- main --------------------------------- */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "profile.json"), "utf8"));
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || args.token || "";
  const login = args.user || process.env.GITHUB_REPOSITORY_OWNER || cfg.login;

  let data;
  if (args.demo) {
    data = demoData(cfg);
  } else {
    if (!login || login === "VOTRE-PSEUDO") {
      throw new Error(
        'Renseigne "login" dans profile.json, ou lance : node scripts/generate.mjs --user monpseudo',
      );
    }
    if (token) {
      try {
        data = await viaGraphQL(login, token);
      } catch (error) {
        console.warn(`GraphQL indisponible (${error.message}), repli sur l'API publique.`);
        data = await viaREST(login);
      }
    } else {
      data = await viaREST(login);
    }
  }

  if (cfg.site) data.site = cfg.site;
  cfg.labels = {
    commits: "Contributions",
    last30: "30 derniers jours",
    repos: "Dépôts publics",
    langs: "Langages",
    other: "Autres",
    ...(cfg.labels || {}),
  };

  const assets = path.join(ROOT, "assets");
  fs.mkdirSync(assets, { recursive: true });

  const cardPath = args.out || path.join(assets, "card.svg");
  fs.writeFileSync(cardPath, renderCard(data, cfg), "utf8");

  fs.writeFileSync(path.join(assets, "divider.svg"), renderDivider(), "utf8");

  const pills = [];
  for (const link of cfg.links) {
    const slug = link.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const pillSvg = renderPill(link);
    fs.writeFileSync(path.join(assets, `pill-${slug}.svg`), pillSvg, "utf8");
    pills.push({ label: link.label, svg: pillSvg });
  }

  fs.writeFileSync(
    path.join(ROOT, "preview.html"),
    renderPreview(fs.readFileSync(cardPath, "utf8"), pills),
    "utf8",
  );

  console.log(
    `${cardPath} — ${data.login} : ${data.commits} contributions, ${data.last30} sur 30 j, ` +
      `${data.repos} dépôts (${data.privateRepos} privés), ${data.languages.count} langages`,
  );
}

main().catch((error) => {
  console.error(`Erreur : ${error.message}`);
  process.exit(1);
});
