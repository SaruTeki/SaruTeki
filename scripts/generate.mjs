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

const ROOT = path.resolve(import.meta.dirname, "..");
const CARD_W = 1200;
const CARD_H = 880;
const PAD = 56;

const FONT =
  "Palatino, 'Palatino Linotype', 'Book Antiqua', Georgia, 'Times New Roman', serif";
const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const GRAYS = ["#e8f2ff", "#a9c9ea", "#7aa0c8", "#52759c", "#2f4763"];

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

/** Regroupe un historique jour par jour en 52 semaines (dimanche -> samedi). */
function buildWeeks(eventDays) {
  const counts = new Map();
  for (const day of eventDays) counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);

  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
  const lastSunday = addDays(today, -today.getUTCDay());

  const weeks = [];
  for (let index = 51; index >= 0; index -= 1) {
    const start = addDays(lastSunday, -index * 7);
    let total = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      total += counts.get(dayKey(addDays(start, offset))) ?? 0;
    }
    weeks.push({ start: dayKey(start), count: total });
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
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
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
    /* pas de calendrier : la courbe reste vide */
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
  const weeks = counts.slice(-52).map((count, index) => ({
    start: dayKey(addDays(lastSunday, -(51 - index) * 7)),
    count,
  }));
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

/* --------------------------------- rendu SVG ------------------------------ */

/** Pointillé généré par scripts/halftone.py (fragment SVG), sinon vide. */
function readDots() {
  const file = path.join(ROOT, "assets", "art-dots.svg");
  if (!fs.existsSync(file)) return "";
  return fs.readFileSync(file, "utf8").trim();
}

/** Taille déclarée par le fragment : la carte s'y adapte pour ne pas déborder. */
function dotsSize(fragment) {
  const match = fragment.match(/<g[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/);
  if (!match) return { width: 378, height: 364 };
  return { width: Number(match[1]), height: Number(match[2]) };
}

function renderCard(data, cfg, dots) {
  const labels = cfg.labels;
  const nameSize = data.login.length > 12 ? 78 : data.login.length > 8 ? 96 : 118;
  const site = (data.site || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);

  /* --- courbe 52 semaines --- */
  const counts = data.weeks.map((week) => week.count);
  const max = Math.max(...counts, 1);
  const plotTop = 596;
  const baseline = 744;
  const step = (CARD_W - PAD * 2) / 52;
  const barW = Math.min(14, step - 6);

  const grid = [0.25, 0.5, 0.75]
    .map(
      (ratio) =>
        `<line x1="${PAD}" y1="${n(baseline - (baseline - plotTop) * ratio)}" x2="${CARD_W - PAD}" y2="${n(baseline - (baseline - plotTop) * ratio)}" stroke="#ffffff" stroke-opacity="0.03" stroke-width="1"/>`,
    )
    .join("");

  const monthRules = data.weeks
    .map((week, index) => {
      if (index === 0) return "";
      const date = new Date(`${week.start}T00:00:00Z`);
      const previous = new Date(`${data.weeks[index - 1].start}T00:00:00Z`);
      if (date.getUTCMonth() === previous.getUTCMonth()) return "";
      return `<line x1="${n(PAD + index * step)}" y1="${plotTop - 6}" x2="${n(PAD + index * step)}" y2="${baseline}" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>`;
    })
    .join("");

  const peak = counts.indexOf(max);

  const bars = data.weeks
    .map((week, index) => {
      if (week.count <= 0) {
        const dotX = n(PAD + index * step + step / 2 - 1.5);
        return `<rect x="${dotX}" y="${baseline - 4}" width="3" height="3" rx="1.5" fill="#1e3149"/>`;
      }
      const ratio = week.count / max;
      const height = Math.max(6, Math.round(ratio * (baseline - plotTop)));
      const x = n(PAD + index * step + (step - barW) / 2);
      const glow = index === peak
        ? `<rect x="${n(x - 3)}" y="${baseline - height - 3}" width="${n(barW + 6)}" height="${height + 3}" rx="${n(barW / 2 + 3)}" fill="#7fd7ff" opacity="0.12"/>`
        : "";
      return `${glow}<rect x="${x}" y="${baseline - height}" width="${n(barW)}" height="${height}" rx="${n(barW / 2)}" fill="url(#bar-fill)" opacity="${n(0.72 + 0.28 * ratio)}"/>`;
    })
    .join("");

  const peakMark =
    max > 0
      ? (() => {
          const px = PAD + peak * step + step / 2;
          const py = plotTop;
          const anchorEnd = px > CARD_W / 2;
          return `<line x1="${n(px)}" y1="${n(py - 12)}" x2="${n(px)}" y2="${plotTop + 10}" stroke="#7fd7ff" stroke-opacity="0.22" stroke-dasharray="2 5"/>
  <circle cx="${n(px)}" cy="${n(py)}" r="3.4" fill="#eaf7ff"/>
  <text x="${n(px + (anchorEnd ? -14 : 14))}" y="${plotTop + 14}" text-anchor="${anchorEnd ? "end" : "start"}" font-family="${MONO}" font-size="10.5" fill="#8fb8d8">pic ${max} / sem.</text>`;
        })()
      : "";

  let lastMonth = -1;
  let lastLabelX = -1000;
  const monthLabels = data.weeks
    .map((week, index) => {
      const date = new Date(`${week.start}T00:00:00Z`);
      const month = date.getUTCMonth();
      if (month === lastMonth) return "";
      lastMonth = month;
      const x = PAD + index * step + barW / 2;
      if (x - lastLabelX < 42 || x > CARD_W - PAD - 18) return "";
      lastLabelX = x;
      const anchor = x < PAD + 18 ? "start" : "middle";
      return `<text x="${n(x)}" y="768" text-anchor="${anchor}" font-family="${FONT}" font-size="10.5" fill="#6f88a6" letter-spacing="0.5">${MONTHS[month]}</text>`;
    })
    .join("");

  /* --- barre de langages --- */
  const segments = [...data.languages.head, { name: labels.other, pct: data.languages.rest }]
    .filter((item) => item.pct > 0)
    .map((item, index) => ({ ...item, color: GRAYS[index % GRAYS.length] }));
  const gap = 6;
  const usable = CARD_W - PAD * 2 - gap * (segments.length - 1);
  let cursor = PAD;
  const langBar = segments
    .map((segment) => {
      const width = Math.max(10, (segment.pct / 100) * usable);
      const rect = `<rect x="${n(cursor)}" y="806" width="${n(width)}" height="10" rx="5" fill="${segment.color}"/>
      <rect x="${n(cursor)}" y="806" width="${n(width)}" height="3" rx="1.5" fill="#ffffff" opacity="0.35"/>`;
      cursor += width + gap;
      return rect;
    })
    .join("");

  let legendCursor = PAD;
  const legend = segments
    .map((segment) => {
      const name = segment.name;
      const pct = `%${segment.pct.toFixed(1).replace(".", ",")}`;
      const width = Math.min(240, name.length * 6.6 + 84);
      const group = `
    <rect x="${n(legendCursor)}" y="838" width="9" height="9" rx="2.5" fill="${segment.color}"/>
    <text x="${n(legendCursor + 16)}" y="846.5" font-family="${FONT}" font-size="12" fill="#c2d8ef">${esc(name)}</text>
    <text x="${n(legendCursor + width - 22)}" y="846.5" text-anchor="end" font-family="${MONO}" font-size="11" fill="#8aa4c2">${esc(pct)}</text>`;
      legendCursor += width;
      return group;
    })
    .join("");

  /* --- tête en pointillé --- */
  const artSize = dotsSize(dots);
  const artBox = { width: 452, height: 396, top: 6 };
  const artScale = Math.min(artBox.width / artSize.width, artBox.height / artSize.height);
  const artLeft = CARD_W - 6 - artSize.width * artScale;
  const artMarkup = dots
    ? `<g mask="url(#art-fade)" transform="translate(${n(artLeft)},${artBox.top}) scale(${n(artScale)})">${dots}</g>`
    : "";

  /* --- colonnes de statistiques --- */
  const colWidth = (CARD_W - PAD * 2) / 4;
  const stats = [
    { value: data.commits, label: labels.commits },
    { value: data.last30, label: labels.last30 },
    { value: data.repos, label: `${labels.repos} · ${data.privateRepos} ${labels.private}` },
    { value: data.languages.count, label: labels.langs },
  ]
    .map((stat, index) => {
      const x = PAD + colWidth * index;
      return `
  <g>
    <line x1="${n(x)}" y1="416" x2="${n(x + 30)}" y2="416" stroke="url(#tick)" stroke-width="2" stroke-linecap="round"/>
    <text x="${n(x)}" y="476" font-family="${FONT}" font-size="48" font-weight="600" fill="#f2f8ff" letter-spacing="0.5">${esc(new Intl.NumberFormat("fr-FR").format(stat.value))}</text>
    <text x="${n(x)}" y="506" font-family="${FONT}" font-size="10" font-weight="600" fill="#8098b8" letter-spacing="1.9">${esc(stat.label.toUpperCase())}</text>
  </g>`;
    })
    .join("");

  const dividers = [1, 2, 3]
    .map(
      (index) =>
        `<line x1="${n(PAD + colWidth * index - 18)}" y1="432" x2="${n(PAD + colWidth * index - 18)}" y2="510" stroke="#1b2a3d" stroke-width="1"/>`,
    )
    .join("");

  /* --- poussière et ornements --- */
  const rnd = (seed) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const dust = Array.from({ length: 16 }, (_, index) => {
    const x = n(rnd(index + 1) * CARD_W);
    const y = n(140 + rnd(index + 7) * (CARD_H - 210));
    const radius = n(0.7 + rnd(index + 13) * 1.3);
    const opacity = n(0.08 + rnd(index + 19) * 0.22);
    const duration = n(6 + rnd(index + 23) * 6);
    const delay = n(rnd(index + 29) * 8);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="#cfe9ff" opacity="${opacity}"><animate attributeName="opacity" values="${opacity};${n(opacity * 2.2)};${opacity}" dur="${duration}s" begin="-${delay}s" repeatCount="indefinite"/></circle>`;
  }).join("");

  const ornaments = `<g fill="none" stroke="#33526f" stroke-opacity="0.7" stroke-width="1">
    <rect x="22" y="22" width="${CARD_W - 44}" height="${CARD_H - 44}" rx="26"/>
    <path d="M40 74 L40 40 L74 40"/>
    <path d="M${CARD_W - 40} 74 L${CARD_W - 40} 40 L${CARD_W - 74} 40"/>
    <path d="M40 ${CARD_H - 74} L40 ${CARD_H - 40} L74 ${CARD_H - 40}"/>
    <path d="M${CARD_W - 40} ${CARD_H - 74} L${CARD_W - 40} ${CARD_H - 40} L${CARD_W - 74} ${CARD_H - 40}"/>
  </g>
  <path d="M600 393 l7 7 l-7 7 l-7 -7 z" fill="#6fb8e8" fill-opacity="0.75"/>
  <path d="M40 33 l7 7 l-7 7 l-7 -7 z" fill="#6fb8e8" fill-opacity="0.55"/>
  <path d="M${CARD_W - 40} 33 l7 7 l-7 7 l-7 -7 z" fill="#6fb8e8" fill-opacity="0.55"/>
  <path d="M40 ${CARD_H - 33} l7 7 l-7 7 l-7 -7 z" fill="#6fb8e8" fill-opacity="0.55"/>
  <path d="M${CARD_W - 40} ${CARD_H - 33} l7 7 l-7 7 l-7 -7 z" fill="#6fb8e8" fill-opacity="0.55"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Carte de profil de ${esc(data.login)}">
  <defs>
    <linearGradient id="card-bg" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#142340"/>
      <stop offset="0.45" stop-color="#0d1a30"/>
      <stop offset="1" stop-color="#070d18"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#5d86b4" stop-opacity="0.8"/>
      <stop offset="0.5" stop-color="#22364f"/>
      <stop offset="1" stop-color="#101a29"/>
    </linearGradient>
    <linearGradient id="name-fill" x1="0" y1="0" x2="0.55" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#b9d4f2"/>
    </linearGradient>
    <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e6f3ff"/>
      <stop offset="1" stop-color="#6d90b8"/>
    </linearGradient>
    <linearGradient id="tick" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7fd7ff"/>
      <stop offset="1" stop-color="#7fd7ff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#6fc6ff" stop-opacity="0.20"/>
      <stop offset="0.5" stop-color="#4d7fd6" stop-opacity="0.07"/>
      <stop offset="1" stop-color="#3a63b0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo-2" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="art-fade-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.85"/>
      <stop offset="0.06" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.9" stop-color="#fff" stop-opacity="1"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.2"/>
    </linearGradient>
    <filter id="name-glow" x="-15%" y="-60%" width="130%" height="220%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
    <mask id="art-fade" maskContentUnits="objectBoundingBox">
      <rect x="0" y="0" width="1" height="1" fill="url(#art-fade-grad)"/>
    </mask>
    <clipPath id="card-clip">
      <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="32"/>
    </clipPath>
  </defs>

  <g clip-path="url(#card-clip)">
    <rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#card-bg)"/>
    <ellipse cx="1000" cy="210" rx="340" ry="290" fill="url(#halo)">
      <animate attributeName="opacity" values="0.8;1;0.8" dur="7s" repeatCount="indefinite"/>
    </ellipse>
    <ellipse cx="900" cy="40" rx="420" ry="190" fill="url(#halo)" opacity="0.5"/>
    <ellipse cx="150" cy="840" rx="460" ry="240" fill="url(#halo-2)"/>
    <ellipse cx="280" cy="200" rx="330" ry="120" fill="url(#halo)" opacity="0.45"/>
    ${dust}
    ${ornaments}

    <!-- tête en pointillé -->
    ${artMarkup}

    <!-- badge + barre du haut -->
    <rect x="${PAD}" y="50" width="${n(30 + cfg.badge.length * 8.6)}" height="28" rx="9" fill="#0e1d31" stroke="#2d4a68"/>
    <circle cx="${PAD + 15}" cy="64" r="3" fill="#f2d49b"/>
    <circle cx="${PAD + 15}" cy="64" r="6.5" fill="#f2d49b" opacity="0.16"/>
    <text x="${PAD + 27}" y="68" font-family="${FONT}" font-size="11" font-weight="600" fill="#d8ebff" letter-spacing="1.8">${esc(cfg.badge)}</text>


    <!-- identité -->
    <text x="${PAD - 4}" y="244" font-family="${FONT}" font-size="${nameSize}" font-weight="600" fill="#5fbcff" opacity="0.32" filter="url(#name-glow)" letter-spacing="${data.login.length > 8 ? -0.5 : 1}">${esc(data.login)}</text>
    <text x="${PAD - 4}" y="244" font-family="${FONT}" font-size="${nameSize}" font-weight="600" fill="url(#name-fill)" letter-spacing="${data.login.length > 8 ? -0.5 : 1}">${esc(data.login)}</text>
    <path d="M${PAD} 274 H${n(PAD + 176)}" stroke="#5f8fb8" stroke-opacity="0.5" stroke-width="1"/>
    <path d="M${n(PAD + 185)} 268 l6 6 l-6 6 l-6 -6 z" fill="#7fd7ff" fill-opacity="0.75"/>
    <text x="${PAD}" y="296" font-family="${FONT}" font-size="16" font-weight="500" fill="#cfe2f8">${esc(data.name)}</text>
    ${site ? `<text x="${PAD}" y="328" font-family="${MONO}" font-size="12.5" fill="#8098b8">${esc(site)}<tspan fill="#bfe2ff" dx="6">↗</tspan></text>` : ""}

    <line x1="${PAD}" y1="400" x2="${CARD_W - PAD}" y2="400" stroke="url(#edge)" stroke-width="1"/>
    ${dividers}
    ${stats}

    <line x1="${PAD}" y1="528" x2="${CARD_W - PAD}" y2="528" stroke="#1b2a3d" stroke-width="1"/>
    <text x="${PAD}" y="566" font-family="${FONT}" font-size="10" font-weight="600" fill="#7d94b2" letter-spacing="2.1">${esc(labels.weeks.toUpperCase())}</text>
    <text x="${CARD_W - PAD}" y="566" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="#7d94b2">${esc(frDate(today))}</text>

    ${grid}
    ${monthRules}
    <line x1="${PAD}" y1="${baseline}" x2="${CARD_W - PAD}" y2="${baseline}" stroke="#2b4058" stroke-width="1" stroke-dasharray="3 6"/>
    ${bars}
    ${peakMark}
    ${monthLabels}

    <line x1="${PAD}" y1="790" x2="${CARD_W - PAD}" y2="790" stroke="#1b2a3d" stroke-width="1"/>
    ${langBar}
    ${legend}
  </g>

  <rect x="0.5" y="0.5" width="${CARD_W - 1}" height="${CARD_H - 1}" rx="32" fill="none" stroke="url(#edge)" stroke-width="1"/>
</svg>
`;
}

function pillWidth(label) {
  return Math.round(58 + label.length * 8.4 + 40);
}

function renderPill(label, width) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="46" viewBox="0 0 ${width} 46" role="img" aria-label="${esc(label)}">
  <defs>
    <linearGradient id="pill-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#102138"/>
      <stop offset="1" stop-color="#081120"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${width - 1}" height="45" rx="23" fill="url(#pill-bg)" stroke="#2d4a68"/>
  <circle cx="25" cy="23" r="6" fill="#7fd7ff" opacity="0.16"/>
  <circle cx="25" cy="23" r="3.2" fill="#bfe2ff"/>
  <text x="42" y="28" font-family="${FONT}" font-size="15" font-weight="600" fill="#e9f3ff" letter-spacing="0.3">${esc(label)}</text>
  <text x="${width - 24}" y="28.5" text-anchor="end" font-family="${FONT}" font-size="13" fill="#7fa0c0">↗</text>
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

  const assets = path.join(ROOT, "assets");
  fs.mkdirSync(assets, { recursive: true });

  const cardPath = args.out || path.join(assets, "card.svg");
  fs.writeFileSync(cardPath, renderCard(data, cfg, readDots()), "utf8");

  const pills = [];
  for (const link of cfg.links) {
    const slug = link.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const pillSvg = renderPill(link.label, pillWidth(link.label));
    fs.writeFileSync(path.join(assets, `pill-${slug}.svg`), pillSvg, "utf8");
    pills.push({ label: link.label, svg: pillSvg });
  }

  fs.writeFileSync(
    path.join(ROOT, "preview.html"),
    renderPreview(fs.readFileSync(cardPath, "utf8"), pills),
    "utf8",
  );

  console.log(
    `${cardPath} — ${data.login} : ${data.commits} commits, ${data.last30} sur 30 j, ` +
      `${data.repos} dépôts (${data.privateRepos} privés), ${data.languages.count} langages`,
  );
}

main().catch((error) => {
  console.error(`Erreur : ${error.message}`);
  process.exit(1);
});
