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
const CARD_H = 760;
const PAD = 48;

const FONT =
  "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const GRAYS = ["#f4f4f7", "#bcbcc4", "#85858f", "#565660", "#33333c"];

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
  return { weeks, last30 };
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
      totalCommitContributions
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
  const { weeks, last30 } = buildWeeks(eventDays);

  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || "",
    site: user.websiteUrl || "",
    commits: user.contributionsCollection.totalCommitContributions,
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
  let commits = 0;
  try {
    const calendar = await json(
      `https://github-contributions-api.jogruber.de/v4/${login}?y=last`,
      "",
    );
    eventDays = calendar.contributions.map((day) => ({ date: day.date, count: day.count }));
    commits = Object.values(calendar.total).reduce((sum, value) => sum + value, 0);
  } catch {
    /* pas de calendrier : la courbe reste vide */
  }

  const { weeks, last30 } = buildWeeks(eventDays);

  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || "",
    site: user.blog || "",
    commits,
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
  return {
    login: cfg.login === "VOTRE-PSEUDO" ? "votre-pseudo" : cfg.login,
    name: "Ton nom affiché",
    bio: "",
    site: "https://exemple.com",
    commits: 374,
    last30: 123,
    repos: 25,
    privateRepos: 24,
    weeks: counts.slice(-52).map((count, index) => ({
      start: dayKey(addDays(lastSunday, -(51 - index) * 7)),
      count,
    })),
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

const ART_LINES = 24;

function readAscii() {
  const file = path.join(ROOT, "assets", "ascii.txt");
  if (!fs.existsSync(file)) return "";
  return fs
    .readFileSync(file, "utf8")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim().length > 0)
    .slice(0, ART_LINES)
    .join("\n");
}

/** Pointillé généré par scripts/halftone.py (fragment SVG), sinon vide. */
function readDots() {
  const file = path.join(ROOT, "assets", "art-dots.svg");
  if (!fs.existsSync(file)) return "";
  return fs.readFileSync(file, "utf8").trim();
}

function statColumn(value, label, x, flip = false) {
  return `
  <line x1="${n(x)}" y1="346" x2="${n(x + 26)}" y2="346" stroke="#33333e" stroke-width="2" stroke-linecap="round"/>
  <text x="${n(x)}" y="402" font-family="${MONO}" font-size="38" font-weight="600" fill="#f7f7fa" letter-spacing="-1">${esc(value)}</text>
  <text x="${n(x)}" y="430" font-family="${FONT}" font-size="10" font-weight="600" fill="#74747e" letter-spacing="1.9">${esc(label.toUpperCase())}</text>`;
}

function renderCard(data, cfg, ascii) {
  const labels = cfg.labels;
  const nameSize = data.login.length > 12 ? 74 : data.login.length > 8 ? 92 : 108;
  const site = (data.site || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);

  /* --- courbe 52 semaines --- */
  const counts = data.weeks.map((week) => week.count);
  const max = Math.max(...counts, 1);
  const plotTop = 514;
  const baseline = 620;
  const step = (CARD_W - PAD * 2) / 52;
  const barW = Math.min(12, step - 7);

  const grid = [0.25, 0.5, 0.75]
    .map(
      (ratio) =>
        `<line x1="${PAD}" y1="${n(baseline - (baseline - plotTop) * ratio)}" x2="${CARD_W - PAD}" y2="${n(baseline - (baseline - plotTop) * ratio)}" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1"/>`,
    )
    .join("");

  const bars = data.weeks
    .map((week, index) => {
      if (week.count <= 0) return "";
      const ratio = week.count / max;
      const height = Math.max(6, Math.round(ratio * (baseline - plotTop)));
      const x = n(PAD + index * step + (step - barW) / 2);
      return `<rect x="${x}" y="${baseline - height}" width="${n(barW)}" height="${height}" rx="${n(barW / 2)}" fill="url(#bar-fill)" opacity="${n(0.5 + 0.5 * ratio)}"/>`;
    })
    .join("");

  const monthRules = data.weeks
    .map((week, index) => {
      if (index === 0) return "";
      const date = new Date(`${week.start}T00:00:00Z`);
      const previous = new Date(`${data.weeks[index - 1].start}T00:00:00Z`);
      if (date.getUTCMonth() === previous.getUTCMonth()) return "";
      return `<line x1="${n(PAD + index * step)}" y1="${plotTop - 6}" x2="${n(PAD + index * step)}" y2="${baseline}" stroke="#ffffff" stroke-opacity="0.05" stroke-width="1"/>`;
    })
    .join("");;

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
      return `<text x="${n(x)}" y="642" text-anchor="${anchor}" font-family="${FONT}" font-size="10.5" fill="#5f5f68" letter-spacing="0.5">${MONTHS[month]}</text>`;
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
      const rect = `<rect x="${n(cursor)}" y="668" width="${n(width)}" height="10" rx="5" fill="${segment.color}"/>`;
      cursor += width + gap;
      return rect;
    })
    .join("");

  let legendCursor = PAD;
  const legend = segments
    .map((segment) => {
      const name = segment.name;
      const pct = `%${segment.pct.toFixed(1).replace(".", ",")}`;
      const width = name.length * 6.6 + 82;
      const group = `
    <rect x="${n(legendCursor)}" y="699" width="9" height="9" rx="2.5" fill="${segment.color}"/>
    <text x="${n(legendCursor + 16)}" y="707.5" font-family="${FONT}" font-size="12" fill="#b9b9c1">${esc(name)}</text>
    <text x="${n(legendCursor + width - 22)}" y="707.5" text-anchor="end" font-family="${MONO}" font-size="11" fill="#6c6c76">${esc(pct)}</text>`;
      legendCursor += width;
      return group;
    })
    .join("");

  /* --- art de droite : pointillé, sinon art ascii --- */
  const artTop = 40;
  const lineHeight = 10.8;
  const dots = readDots();
  const artScale = 0.76;
  const artWidth = 378 * artScale;
  const asciiArt = ascii
    ? `<g mask="url(#art-fade)">${ascii
        .split("\n")
        .map((line, index) => {
          const top = artTop + index * lineHeight;
          return `<text x="1152" y="${n(top)}" text-anchor="end" font-family="${MONO}" font-size="9.2" fill="#e4ebf9" opacity="0.94" xml:space="preserve">${esc(line)}</text>`;
        })
        .join("")}</g>`
    : "";
  const artMarkup = dots
    ? `<g mask="url(#art-fade)" transform="translate(${n(CARD_W - PAD - artWidth)},20) scale(${artScale})">${dots}</g>`
    : asciiArt;

  const colWidth = (CARD_W - PAD * 2) / 4;
  const dividers = [1, 2, 3]
    .map(
      (index) =>
        `<line x1="${n(PAD + colWidth * index - 18)}" y1="356" x2="${n(PAD + colWidth * index - 18)}" y2="432" stroke="#1b1b22" stroke-width="1"/>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Carte de profil de ${esc(data.login)}">
  <defs>
    <linearGradient id="card-bg" x1="0" y1="0" x2="0.65" y2="1">
      <stop offset="0" stop-color="#101015"/>
      <stop offset="0.5" stop-color="#0a0a0e"/>
      <stop offset="1" stop-color="#07070a"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a3a46" stop-opacity="0.9"/>
      <stop offset="0.45" stop-color="#202028"/>
      <stop offset="1" stop-color="#15151b"/>
    </linearGradient>
    <linearGradient id="name-fill" x1="0" y1="0" x2="0.55" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#c9c9d6"/>
    </linearGradient>
    <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#8b8b99"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#9dc2ff" stop-opacity="0.18"/>
      <stop offset="0.55" stop-color="#9dc2ff" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#9dc2ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-2" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.045"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="art-fade-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.03" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.95" stop-color="#fff" stop-opacity="1"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.45"/>
    </linearGradient>
    <mask id="art-fade" maskContentUnits="objectBoundingBox">
      <rect x="0" y="0" width="1" height="1" fill="url(#art-fade-grad)"/>
    </mask>
  </defs>

  <rect x="0.5" y="0.5" width="${CARD_W - 1}" height="${CARD_H - 1}" rx="28" fill="url(#card-bg)" stroke="url(#edge)" stroke-width="1"/>
  <ellipse cx="975" cy="175" rx="300" ry="230" fill="url(#glow)"/>
  <ellipse cx="200" cy="720" rx="420" ry="220" fill="url(#glow-2)"/>

  <!-- badge -->
  <rect x="${PAD}" y="44" width="${n(26 + cfg.badge.length * 8.6)}" height="28" rx="9" fill="#15151c" stroke="#2e2e38"/>
  <circle cx="${PAD + 14}" cy="58" r="2.8" fill="#e9edf7"/>
  <text x="${PAD + 25}" y="62" font-family="${FONT}" font-size="10" font-weight="700" fill="#d3d3dc" letter-spacing="1.8">${esc(cfg.badge)}</text>

  <!-- identité -->
  <text x="${PAD - 5}" y="198" font-family="${FONT}" font-size="${nameSize}" font-weight="800" fill="url(#name-fill)" letter-spacing="-4.4">${esc(data.login)}</text>
  <text x="${PAD}" y="252" font-family="${FONT}" font-size="15" font-weight="500" fill="#d8d8e0">${esc(data.name)}</text>
  ${site ? `<text x="${PAD}" y="284" font-family="${MONO}" font-size="12.5" fill="#77777f">${esc(site)}<tspan fill="#a9b4c6" dx="6">↗</tspan></text>` : ""}

  <!-- art pointillé -->
  ${artMarkup}

  <line x1="${PAD}" y1="316" x2="${CARD_W - PAD}" y2="316" stroke="#1b1b22" stroke-width="1"/>
  ${dividers}
  ${statColumn(new Intl.NumberFormat("fr-FR").format(data.commits), labels.commits, PAD)}
  ${statColumn(new Intl.NumberFormat("fr-FR").format(data.last30), labels.last30, PAD + colWidth)}
  ${statColumn(new Intl.NumberFormat("fr-FR").format(data.repos), `${labels.repos} · ${data.privateRepos} ${labels.private}`, PAD + colWidth * 2)}
  ${statColumn(new Intl.NumberFormat("fr-FR").format(data.languages.count), labels.langs, PAD + colWidth * 3)}

  <line x1="${PAD}" y1="462" x2="${CARD_W - PAD}" y2="462" stroke="#1b1b22" stroke-width="1"/>
  <text x="${PAD}" y="496" font-family="${FONT}" font-size="10" font-weight="600" fill="#6b6b74" letter-spacing="2.1">${esc(labels.weeks.toUpperCase())}</text>
  <text x="${CARD_W - PAD}" y="496" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="#6b6b74">${esc(frDate(today))}</text>

  ${grid}
  ${monthRules}
  <line x1="${PAD}" y1="${baseline}" x2="${CARD_W - PAD}" y2="${baseline}" stroke="#2a2a33" stroke-width="1" stroke-dasharray="3 6"/>
  ${bars}
  ${monthLabels}

  <line x1="${PAD}" y1="664" x2="${CARD_W - PAD}" y2="664" stroke="#1b1b22" stroke-width="1"/>
  ${langBar}
  ${legend}
</svg>
`;
}

function pillWidth(label) {
  return Math.round(56 + label.length * 8.4 + 40);
}

function renderPill(label, width) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="46" viewBox="0 0 ${width} 46" role="img" aria-label="${esc(label)}">
  <rect x="0.5" y="0.5" width="${width - 1}" height="45" rx="23" fill="#0b0b0e" stroke="#27272f"/>
  <circle cx="25" cy="23" r="3.4" fill="#8a8a94"/>
  <text x="42" y="28" font-family="${FONT}" font-size="14" font-weight="600" fill="#eeeef2">${esc(label)}</text>
  <text x="${width - 24}" y="28.5" text-anchor="end" font-family="${FONT}" font-size="13" fill="#8a8a94">↗</text>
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
      .pills { display: flex; justify-content: center; gap: 10px; margin-top: 28px; }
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
  fs.writeFileSync(cardPath, renderCard(data, cfg, readAscii()), "utf8");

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
