#!/usr/bin/env node
/**
 * Contrôles avant publication : structure du SVG, références url(#…),
 * somme des pourcentages de langages et liens du profil.
 * Les liens externes sont signalés en avertissement : un site tiers
 * indisponible ne doit pas bloquer la carte.
 *
 *   node scripts/check.mjs
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const errors = [];
const warnings = [];

const svg = fs.readFileSync(path.join(ROOT, "assets", "card.svg"), "utf8");
if (!svg.startsWith("<svg")) errors.push("card.svg ne commence pas par <svg>");
if (!svg.trimEnd().endsWith("</svg>")) errors.push("card.svg ne finit pas par </svg>");
for (const tag of ["<rect", "<text", "<defs"]) {
  if (!svg.includes(tag)) errors.push(`card.svg sans ${tag}`);
}

const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) {
  if (!ids.has(match[1])) errors.push(`référence manquante : url(#${match[1]})`);
}

const pcts = [...svg.matchAll(/>(\d+[.,]\d) %</g)].map((match) => Number(match[1].replace(",", ".")));
if (pcts.length) {
  const sum = pcts.reduce((total, value) => total + value, 0);
  if (Math.abs(sum - 100) > 0.3) errors.push(`somme des langages : ${sum.toFixed(1)} %`);
}

const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
const refs = [...new Set([...readme.matchAll(/src="(assets\/[^"]+)"/g)].map((match) => match[1]))];
if (!refs.length) errors.push("README sans image");
for (const ref of refs) {
  const file = path.join(ROOT, ref);
  if (!fs.existsSync(file)) {
    errors.push(`image absente : ${ref}`);
    continue;
  }
  if (!fs.readFileSync(file, "utf8").startsWith("<svg")) errors.push(`${ref} n'est pas un SVG`);
}

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "profile.json"), "utf8"));

/* Les boutons du README suivent links dans profile.json : même liste, même ordre. */
const slug = (label) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const declared = cfg.links.map((link) => slug(link.label));
const shown = refs
  .map((ref) => ref.match(/^assets\/pill-([a-z0-9-]+)\.svg$/))
  .filter(Boolean)
  .map((match) => match[1]);
if (shown.length !== declared.length) {
  errors.push(`README : ${shown.length} boutons pour ${declared.length} liens`);
} else {
  declared.forEach((name, index) => {
    if (shown[index] !== name) errors.push(`README : bouton ${index + 1} = ${shown[index]}, attendu ${name}`);
  });
}

/* Chaque bouton doit aussi mener à l'adresse donnée dans profile.json. */
const anchors = [
  ...readme.matchAll(/<a href="([^"]+)"[^>]*>\s*<img src="assets\/pill-([a-z0-9-]+)\.svg"/g),
].map((match) => ({ href: match[1], name: match[2] }));
if (anchors.length !== cfg.links.length) {
  errors.push(`README : ${anchors.length} liens de bouton pour ${cfg.links.length} liens`);
} else {
  cfg.links.forEach((link, index) => {
    if (anchors[index].href !== link.url) {
      errors.push(`README : ${link.label} mène à ${anchors[index].href}, attendu ${link.url}`);
    }
  });
}

/* La carte elle-même ouvre le site. */
const cardLink = readme.match(/<a href="([^"]+)"[^>]*>\s*<img src="assets\/card\.svg"/);
if (cfg.site) {
  if (!cardLink) errors.push("README : la carte ne mène pas au site");
  else if (cardLink[1] !== cfg.site) errors.push(`README : carte vers ${cardLink[1]}, attendu ${cfg.site}`);
}

/* Petits liens sous les boutons (Twitch, X…). */
for (const link of cfg.social ?? []) {
  if (!readme.includes(`href="${link.url}"`)) errors.push(`README : lien ${link.label} absent ou différent`);
}

for (const link of cfg.links) {
  try {
    const res = await fetch(link.url, {
      redirect: "follow",
      headers: { "user-agent": "profile-card-check" },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 404 || res.status === 410) warnings.push(`${link.label} : ${res.status}`);
    else if (res.status >= 400) warnings.push(`${link.label} : ${res.status} (blocage possible)`);
  } catch (error) {
    warnings.push(`${link.label} : ${error.message}`);
  }
}

for (const warning of warnings) console.warn(`attention — ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`erreur — ${error}`);
  process.exit(1);
}
console.log(
  `carte valide : ${ids.size} identifiants, ${pcts.length} langages, ${refs.length} images, ` +
    `${cfg.links.length} boutons, ${(cfg.social ?? []).length} liens sociaux`,
);
