/**
 * Données et réglages partagés : palette, typographie, calendrier,
 * récupération GitHub (GraphQL puis REST) et jeu de démonstration.
 *
 * La palette et les fontes reprennent celles du site
 * (saruteki.freebuff.site) : pierre noire, or pâle, ivoire.
 */

export const CARD_W = 1200;
export const CARD_H = 1180;

/* Cinzel pour les titres, Cormorant pour le texte. GitHub ne charge pas de
   fonte distante : les deux piles finissent sur Palatino ou Georgia. */
export const DISPLAY =
  "'Cinzel', 'Trajan Pro', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif";
export const SERIF =
  "'Cormorant Garamond', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, 'Times New Roman', serif";
export const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

/* Palette du site : --ink, --ivory, --gold, --line. */
export const BG = "#040807";
export const BG_DEEP = "#020403";
export const INK = "#eee7d7";
export const INK_SOFT = "#cfc9ba";
export const MUTED = "#8b9287";
export const GOLD = "#d2b47c";
export const GOLD_BRIGHT = "#efddb4";
export const LINE = "rgba(210,180,124,0.34)";
export const LINE_SOFT = "rgba(238,231,215,0.10)";
export const PANEL = "#0a0f0b";

/* Dégradé des langages : de l'or pâle au brun de pierre. */
export const LANGS = ["#efddb4", "#d2b47c", "#a8895c", "#7a6444", "#544630"];

/* ------------------------------- utilitaires ------------------------------ */

export const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const n = (value) => Number(value.toFixed(2));

export function parseArgs(argv) {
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

export const dayKey = (date) => date.toISOString().slice(0, 10);

export function addDays(date, days) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function shortDate(date) {
  return date
    .toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(".", "");
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 52 semaines de 7 jours (dimanche -> samedi), plus les totaux. */
export function buildWeeks(eventDays) {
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

export function topLanguages(byBytes) {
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

export async function json(url, token, accept = "application/vnd.github+json") {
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

export async function viaGraphQL(login, token) {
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

export async function viaREST(login) {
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

export function demoData(cfg) {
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
