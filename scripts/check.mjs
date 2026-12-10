#!/usr/bin/env node
/**
 * Contrôles avant publication : structure du SVG, références url(#…),
 * somme des pourcentages de langages et liens du profil.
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

const pcts = [...svg.matchAll(/>(\d+,\d) %</g)].map((match) => Number(match[1].replace(",", ".")));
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
for (const link of cfg.links) {
  try {
    const res = await fetch(link.url, {
      redirect: "follow",
      headers: { "user-agent": "profile-card-check" },
    });
    if (res.status === 404 || res.status === 410) errors.push(`${link.label} : ${res.status}`);
    else if (res.status >= 400) warnings.push(`${link.label} : ${res.status} (blocage possible)`);
  } catch (error) {
    errors.push(`${link.label} : ${error.message}`);
  }
}

for (const warning of warnings) console.warn(`attention — ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`erreur — ${error}`);
  process.exit(1);
}
console.log(
  `carte valide : ${ids.size} identifiants, ${pcts.length} langages, ${refs.length} images, ${cfg.links.length} liens`,
);
