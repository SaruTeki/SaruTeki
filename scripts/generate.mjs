#!/usr/bin/env node
/**
 * Génère la carte de profil GitHub (assets/card.svg), les boutons (assets/pill-*.svg),
 * le séparateur (assets/divider.svg) et un aperçu local (preview.html).
 *
 *   node scripts/generate.mjs --user monpseudo                     # vraies données publiques
 *   GITHUB_TOKEN=xxx node scripts/generate.mjs --user monpseudo    # + données privées (GraphQL)
 *   node scripts/generate.mjs --demo                               # données d'exemple
 */

import fs from "node:fs";
import path from "node:path";

import { parseArgs, viaGraphQL, viaREST, demoData } from "./lib.mjs";
import { renderCard } from "./card.mjs";
import { renderPill, renderDivider, renderPreview } from "./assets.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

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

  const dividerPath = path.join(assets, "divider.svg");
  const divider = renderDivider();
  if (!fs.existsSync(dividerPath) || fs.readFileSync(dividerPath, "utf8") !== divider) {
    fs.writeFileSync(dividerPath, divider, "utf8");
  }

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
