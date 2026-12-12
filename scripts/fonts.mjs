/**
 * Fontes du site intégrées dans le SVG, sous forme de données.
 * GitHub ne charge aucune fonte distante : le fichier porte donc sa fonte.
 * Si les fichiers manquent, la carte retombe sur les fontes du système.
 */

import fs from "node:fs";
import path from "node:path";

const DIR = path.join(import.meta.dirname, "..", "assets", "fonts");

const FACES = [
  { family: "Cinzel", file: "cinzel-normal-400.woff2", style: "normal", weight: "400" },
  { family: "Cormorant Garamond", file: "cormorant-normal-400.woff2", style: "normal", weight: "400" },
  { family: "Cormorant Garamond", file: "cormorant-italic-400.woff2", style: "italic", weight: "400" },
];

let cached = null;

export function fontFaceCss() {
  if (cached !== null) return cached;
  cached = FACES.filter((face) => fs.existsSync(path.join(DIR, face.file)))
    .map((face) => {
      const data = fs.readFileSync(path.join(DIR, face.file)).toString("base64");
      return `@font-face { font-family: "${face.family}"; font-style: ${face.style}; font-weight: ${face.weight}; font-display: block; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
    })
    .join("\n    ");
  return cached;
}

/* Boutons : une copie réduite aux lettres des cinq libellés, pour rester légère.
   Une lettre absente retombe sur la fonte du système. */
const PILL_FILE = "pill-cormorant.woff2";
let pillCached = null;

export function pillFontFaceCss() {
  if (pillCached !== null) return pillCached;
  const file = path.join(DIR, PILL_FILE);
  if (!fs.existsSync(file)) return (pillCached = "");
  const data = fs.readFileSync(file).toString("base64");
  pillCached = `@font-face { font-family: "Cormorant Garamond"; font-style: normal; font-weight: 400; font-display: block; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
  return pillCached;
}
