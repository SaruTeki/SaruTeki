/**
 * Décor de la carte (1200 × 1180), dans la langue du site : pierre noire,
 * voûte en filets d'or, pluie fine, brume, grain et lumière de lanterne.
 * Tout est déterministe : une même carte donne toujours le même décor.
 */

const W = 1200;
const H = 1180;

const GOLD = "#d2b47c";
const IVORY = "#eee7d7";

/** Petite suite pseudo-aléatoire stable. */
function rand(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const n = (value) => Number(value.toFixed(2));

/** Voûte : trois arcs de pierre, en filets d'or très pâles. */
function vault() {
  return [0, 1, 2]
    .map((ring) => {
      const half = 560 - ring * 46;
      const top = 150 + ring * 34;
      const apex = 34 + ring * 30;
      const base = 470 + ring * 8;
      return `<path d="M${n(600 - half)} ${n(base)} V${n(top)} Q600 ${n(apex)} ${n(600 + half)} ${n(top)} V${n(base)}" fill="none" stroke="${GOLD}" stroke-opacity="${n(0.12 - ring * 0.03)}" stroke-width="1"/>`;
    })
    .join("");
}

/** Fûts de pierre : deux fine colonnes qui encadrent la carte. */
function columns() {
  const one = (x, top, bottom) => `<g stroke="${GOLD}" stroke-width="1" fill="none" stroke-opacity="0.14">
      <path d="M${x} ${top} V${bottom}"/>
      <path d="M${x - 7} ${top + 8} H${x + 7}"/>
      <path d="M${x - 7} ${bottom - 8} H${x + 7}"/>
      <path d="M${x - 7} ${top + 8} v-6 h14 v6" stroke-opacity="0.1"/>
    </g>`;
  return one(74, 402, 1058) + one(1126, 402, 1058);
}

/** Sol de pierre : une ligne de dalles, sous les panneaux. */
function floor() {
  const joints = [];
  for (let x = 60; x < W; x += 64) {
    joints.push(`<path d="M${x} 1146 l8 6" stroke="${GOLD}" stroke-opacity="0.08"/>`);
  }
  return `<g>
      <path d="M0 1146 H${W}" stroke="${GOLD}" stroke-opacity="0.1"/>
      ${joints.join("")}
    </g>`;
}

/** Pluie fine : de longs traits pâles, animés vers le bas. */
function rain() {
  const drops = Array.from({ length: 54 }, (_, index) => {
    const x = n(rand(index + 1) * W);
    const y = n(-40 + rand(index + 9) * (H + 40));
    const length = n(28 + rand(index + 17) * 78);
    const opacity = n(0.04 + rand(index + 23) * 0.05);
    const duration = n(6 + rand(index + 29) * 6);
    const delay = n(rand(index + 31) * 8);
    return `<path d="M${x} ${y} v${length}" stroke="${IVORY}" stroke-opacity="${opacity}" stroke-width="1" class="rain" style="--d:${duration}s;--delay:-${delay}s;--fall:${H}px"/>`;
  });
  return `<g>${drops.join("")}</g>`;
}

/** Brume basse, deux nappes qui dérivent lentement. */
function mist() {
  return `<g filter="url(#soft-fog)">
      <ellipse cx="330" cy="560" rx="380" ry="40" fill="${IVORY}" opacity="0.05" class="fog" style="--dx:60px;--d:26s;--delay:-9s"/>
      <ellipse cx="880" cy="900" rx="420" ry="46" fill="${IVORY}" opacity="0.045" class="fog" style="--dx:-54px;--d:31s;--delay:-12s"/>
      <ellipse cx="600" cy="1120" rx="520" ry="60" fill="${IVORY}" opacity="0.04" class="fog" style="--dx:40px;--d:34s;--delay:-6s"/>
    </g>`;
}

export function renderEnvironment() {
  return `
    <!-- voûte et fûts -->
    ${vault()}
    ${columns()}
    ${floor()}

    <!-- lumière de lanterne -->
    <circle cx="184" cy="1006" r="250" fill="url(#lantern)" opacity="0.7"/>

    ${mist()}
    ${rain()}
  `;
}
