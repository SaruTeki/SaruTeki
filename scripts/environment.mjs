/**
 * Décor du royaume souterrain (1200 × 1180) : voûte de pierre, racines,
 * lune, faisceaux, ville gothique lointaine, brume, rochers et flore luisante.
 * Tout est déterministe : une même carte donne toujours le même décor.
 */

const W = 1200;
const H = 1180;

/** Petite suite pseudo-aléatoire stable. */
function rand(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Ligne de crête : collines, remparts ou rochers. */
function ridge(y, amplitude, step, fill, seed = 0, phase = 0) {
  let d = `M0 ${y}`;
  for (let x = 0; x <= W; x += step) {
    const h =
      Math.abs(Math.sin(x * 0.0062 + phase)) * amplitude +
      Math.abs(Math.cos(x * 0.017 + phase * 1.7)) * amplitude * 0.45 +
      rand(x * 0.25 + seed) * amplitude * 0.35;
    d += ` L${n(x)} ${n(y - h)}`;
  }
  return `${d} L${W} ${H} L0 ${H} Z`;
}

const n = (value) => Number(value.toFixed(2));

/** Tour gothique : corps, toit pointu, flèche, fenêtres. */
function tower(x, base, top, w, opts = {}) {
  const roof = opts.roof ?? 18;
  const spire = opts.spire ?? 26;
  const tip = top - roof - spire;
  const open = opts.arch
    ? `<path d="M${n(x + w * 0.24)} ${base} V${n(top + 46)} Q${n(x + w / 2)} ${n(top + 20)} ${n(x + w * 0.76)} ${n(top + 46)} V${base} Z" fill="#040a13"/>`
    : "";
  const lights = opts.lights === false
    ? ""
    : `<g fill="#7fd7ff" opacity="0.3">
        <rect x="${n(x + w * 0.28)}" y="${n(top + 16)}" width="2.2" height="6" rx="1"/>
        <rect x="${n(x + w * 0.6)}" y="${n(top + 16)}" width="2.2" height="6" rx="1"/>
        <rect x="${n(x + w * 0.28)}" y="${n(top + 30)}" width="2.2" height="6" rx="1"/>
        <rect x="${n(x + w * 0.6)}" y="${n(top + 30)}" width="2.2" height="6" rx="1"/>
      </g>`;
  return `<g>
      <path d="M${n(x)} ${base} V${n(top)} L${n(x + w / 2)} ${n(top - roof)} L${n(x + w)} ${n(top)} V${base} Z" fill="#081320"/>
      <path d="M${n(x + w / 2 - 1.6)} ${n(top - roof + 2)} L${n(x + w / 2)} ${n(tip)} L${n(x + w / 2 + 1.6)} ${n(top - roof + 2)} Z" fill="#081320"/>
      ${open}${lights}
    </g>`;
}

/** Ville lointaine sous la lune. */
function city() {
  return [
    tower(846, 442, 316, 20, { roof: 12, spire: 22 }),
    tower(872, 442, 286, 30, { roof: 16, spire: 30 }),
    tower(906, 442, 246, 34, { roof: 20, spire: 36 }),
    tower(948, 442, 208, 44, { roof: 26, spire: 46, arch: true }),
    tower(1000, 442, 246, 28, { roof: 16, spire: 32 }),
    tower(1034, 442, 300, 36, { roof: 22, spire: 28 }),
    tower(1078, 442, 258, 30, { roof: 18, spire: 34 }),
    tower(1114, 442, 316, 24, { roof: 14, spire: 26 }),
    tower(1146, 442, 348, 18, { roof: 10, spire: 20, lights: false }),
  ].join("");
}

/** Aqueduc et remparts qui traversent la ville. */
function bridge() {
  const arches = [];
  for (let x = 812; x < W; x += 34) {
    arches.push(
      `<path d="M${x + 5} 436 V408 a12 12 0 0 1 24 0 V436 Z" fill="#040a13" opacity="0.85"/>`,
    );
  }
  const posts = [];
  for (let x = 812; x < W; x += 18) posts.push(`<rect x="${x}" y="356" width="4" height="9" fill="#071120"/>`);
  return `<g>
      <path d="M806 436 H${W} V356 H806 Z" fill="#071120"/>
      ${arches.join("")}
      ${posts.join("")}
    </g>`;
}

/** Voûte de pierre : stalactites suspendues au bord supérieur. */
function ceiling() {
  const spikes = [];
  let x = 6;
  let index = 0;
  while (x < W - 4) {
    const width = 10 + rand(index + 2) * 22;
    const depth = 16 + rand(index + 7) * 78;
    const tip = x + width / 2;
    spikes.push(
      `<path d="M${n(x)} 0 L${n(tip)} ${n(depth)} L${n(x + width)} 0 Z" fill="#050b14"/>`,
    );
    if (index % 3 === 0 && depth > 60) {
      spikes.push(`<circle cx="${n(tip)}" cy="${n(depth - 6)}" r="1.2" fill="#9fdcff" opacity="0.35"/>`);
    }
    x += width + 6 + rand(index + 11) * 26;
    index += 1;
  }
  return `<g>
      <path d="M0 0 H${W} V18 L0 26 Z" fill="#050b14"/>
      ${spikes.join("")}
    </g>`;
}

/** Racines fines qui pendent de la voûte. */
function roots() {
  return Array.from({ length: 7 }, (_, i) => {
    const x = 40 + rand(i + 3) * 1120;
    const length = 40 + rand(i + 9) * 110;
    const sway = (rand(i + 17) - 0.5) * 26;
    return `<path d="M${n(x)} 6 q${n(sway * 0.4)} ${n(length * 0.5)} ${n(sway)} ${n(length)}" fill="none" stroke="#0b1a2a" stroke-width="1.4"/>`;
  }).join("");
}

/** Rochers de premier plan, en bas et sur les bords. */
function foreground() {
  const left = `M0 ${H} V1020 L22 1006 L30 1046 L48 1032 L58 1080 L76 1064 L92 ${H} Z`;
  const right = `M${W} ${H} V1004 L${W - 26} 996 L${W - 36} 1044 L${W - 58} 1030 L${W - 70} 1086 L${W - 92} ${H} Z`;
  const stalagmites = [
    [96, 1146, 30, 62],
    [150, 1160, 22, 44],
    [1090, 1152, 26, 54],
    [1140, 1166, 18, 38],
  ]
    .map(
      ([x, base, w, h]) =>
        `<path d="M${x - w / 2} ${base} L${x} ${base - h} L${x + w / 2} ${base} Z" fill="#050b14"/>`,
    )
    .join("");
  return `<g>
      <path d="${left}" fill="#050b14"/>
      <path d="${right}" fill="#050b14"/>
      ${stalagmites}
    </g>`;
}

/** Champignons luisants et cristaux. */
function flora() {
  const shrooms = [
    [104, 1152, 9, 22],
    [122, 1160, 6, 14],
    [138, 1150, 7, 18],
    [1108, 1156, 8, 20],
    [1126, 1164, 5, 13],
  ];
  const caps = shrooms
    .map(
      ([x, y, r, h]) => `<g>
        <path d="M${x} ${y} V${y - h}" stroke="#8eb6d8" stroke-opacity="0.5" stroke-width="1.2"/>
        <path d="M${x - r} ${y - h} a${r} ${r * 0.72} 0 0 1 ${r * 2} 0 Z" fill="#8fd8ff" fill-opacity="0.42"/>
        <ellipse cx="${x}" cy="${y - h}" rx="${r + 8}" ry="${r + 4}" fill="#8fd8ff" opacity="0.09"/>
      </g>`,
    )
    .join("");
  return `<g>${caps}
      <circle cx="120" cy="1140" r="46" fill="#7fd7ff" opacity="0.05"/>
      <circle cx="1114" cy="1146" r="38" fill="#7fd7ff" opacity="0.045"/>
    </g>`;
}

export function renderEnvironment() {
  return `
    <!-- voûte et racines -->
    ${ceiling()}
    ${roots()}

    <!-- ciel et lune -->
    <circle cx="1002" cy="150" r="168" fill="url(#moon)"/>
    <circle cx="1002" cy="150" r="56" fill="#e8f2ff" opacity="0.9"/>
    <circle cx="1002" cy="150" r="56" fill="#ffffff" opacity="0.16" filter="url(#soft-glow)"/>
    <circle cx="1002" cy="150" r="120" fill="url(#halo)" opacity="0.75"/>

    <!-- lueur derrière la ville -->
    <circle cx="880" cy="438" r="380" fill="url(#halo)" opacity="0.55"/>

    <!-- faisceaux de lune -->
    <g opacity="0.13" fill="#bfe2ff" filter="url(#soft-glow)">
      <path d="M1002 150 L742 486 L836 486 Z"/>
      <path d="M1002 150 L946 500 L1006 500 Z"/>
      <path d="M1002 150 L1078 486 L1140 486 Z"/>
    </g>

    <!-- crêtes lointaines -->
    <path d="${ridge(452, 124, 16, "#0a1728", 1, 0.4)}" fill="#0a1728" opacity="0.9"/>
    <path d="${ridge(470, 86, 14, "#081422", 2, 2.1)}" fill="#081422" opacity="0.95"/>

    <!-- ville gothique -->
    ${bridge()}
    ${city()}

    <!-- remparts et collines proches -->
    <path d="${ridge(508, 54, 20, "#071120", 4, 1.2)}" fill="#071120"/>

    <!-- brume -->
    <g filter="url(#fog)" opacity="0.9">
      <ellipse cx="380" cy="392" rx="360" ry="26" fill="#9fd0ee" opacity="0.1">
        <animateTransform attributeName="transform" type="translate" values="0 0; 34 0; 0 0" dur="29s" repeatCount="indefinite"/>
      </ellipse>
      <ellipse cx="880" cy="436" rx="420" ry="30" fill="#9fd0ee" opacity="0.09">
        <animateTransform attributeName="transform" type="translate" values="0 0; -28 0; 0 0" dur="34s" repeatCount="indefinite"/>
      </ellipse>
      <ellipse cx="200" cy="470" rx="300" ry="24" fill="#9fd0ee" opacity="0.08">
        <animateTransform attributeName="transform" type="translate" values="0 0; 22 0; 0 0" dur="38s" repeatCount="indefinite"/>
      </ellipse>
    </g>

    <!-- vignette -->
    <rect x="0" y="0" width="1200" height="1180" fill="url(#vignette)"/>

    <!-- premier plan -->
    ${foreground()}
    ${flora()}
  `;
}
