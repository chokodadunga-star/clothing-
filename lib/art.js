import { esc, isHex } from './util.js';

/**
 * Placeholder artwork, drawn in code: lengths of cloth hanging side by side with a scalloped hem.
 * It fills every photo slot until the shop owner uploads a real photo.
 */

const hash = (s) => {
  let h = 2166136261;
  for (const c of String(s)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => toHex(toRgb(a).map((v, i) => v + (toRgb(b)[i] - v) * t));
const shade = (hex, t) => (t < 0 ? mix(hex, '#0d0a1c', -t) : mix(hex, '#ffffff', t));
const n1 = (v) => Math.round(v * 10) / 10;

/** One hanging length of cloth. Returns defs and body markup. */
function cloth({ id, seed, hex, x, w, top, bottom, folds }) {
  const r = random(hash(seed));
  const h = bottom - top;
  const flare = 0.05 + r() * 0.06;
  const steps = 18;

  const edges = Array.from({ length: folds + 1 }, (_, i) => {
    const share = i / folds;
    const amp = i === 0 || i === folds ? w * 0.004 : w * (0.006 + r() * 0.012);
    const freq = 0.4 + r() * 0.8;
    const phase = r() * 6.28;
    return (t) => x + share * w + (share - 0.5) * w * flare * t * t + amp * Math.sin(phase + freq * 6.28 * t);
  });

  const at = (edge, k) => `${n1(edge(k / steps))} ${n1(top + (k / steps) * h)}`;
  let defs = '';
  let body = '';

  for (let i = 0; i < folds; i++) {
    const a = edges[i];
    const b = edges[i + 1];
    const deep = 0.3 + r() * 0.16;
    const glow = 0.08 + r() * 0.14;
    defs +=
      `<linearGradient id="${id}f${i}" gradientUnits="userSpaceOnUse" x1="${n1(a(0.55))}" x2="${n1(b(0.55))}" y1="0" y2="0">` +
      `<stop offset="0" stop-color="${shade(hex, -deep)}"/><stop offset=".28" stop-color="${shade(hex, -0.06)}"/>` +
      `<stop offset=".5" stop-color="${shade(hex, glow)}"/><stop offset=".76" stop-color="${shade(hex, -0.1)}"/>` +
      `<stop offset="1" stop-color="${shade(hex, -deep - 0.06)}"/></linearGradient>`;

    const down = Array.from({ length: steps + 1 }, (_, k) => at(a, k));
    const up = Array.from({ length: steps + 1 }, (_, k) => at(b, steps - k));
    const half = (b(1) - a(1)) / 2;
    const hem = `A ${n1(half)} ${n1(half * 0.72)} 0 0 0 ${at(b, steps)}`;
    body += `<path d="M${down.join('L')}${hem}L${up.join('L')}Z" fill="url(#${id}f${i})"/>`;

    // Small woven motif, staggered from fold to fold.
    const motif = w * 0.011;
    for (let k = 0; k < 9; k++) {
      const t = 0.05 + k * 0.094 + (i % 2) * 0.047;
      if (t > 0.82) continue;
      const cx = (a(t) + b(t)) / 2;
      const cy = top + t * h;
      body +=
        `<path transform="translate(${n1(cx)} ${n1(cy)})" fill="${shade(hex, 0.62)}" opacity=".5" ` +
        `d="M0 ${n1(-motif * 1.7)}Q${n1(motif)} 0 0 ${n1(motif * 1.7)}Q${n1(-motif)} 0 0 ${n1(-motif * 1.7)}Z"/>`;
    }
  }

  // Woven border near the hem.
  const band = (t0, t1, fill, opacity) => {
    const left = edges[0];
    const right = edges[folds];
    return `<path d="M${n1(left(t0))} ${n1(top + t0 * h)}L${n1(right(t0))} ${n1(top + t0 * h)}L${n1(right(t1))} ${n1(top + t1 * h)}L${n1(left(t1))} ${n1(top + t1 * h)}Z" fill="${fill}" opacity="${opacity}"/>`;
  };
  const thread = shade(hex, 0.58);
  body += band(0.87, 0.882, thread, 0.75) + band(0.9, 0.955, thread, 0.28) + band(0.972, 0.98, thread, 0.75);
  return { defs, body };
}

const wrap = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
  `<defs>${defs}</defs>${body}</svg>`;

/** A single product photo slot, 3:4. */
export function productArt({ seed, hex, label = '', shot = 1 }) {
  const colour = isHex(hex) ? hex : '#2f22c9';
  const w = 900;
  const h = 1200;
  const close = shot === 3;
  const c = cloth({
    id: 'a',
    seed: `${seed}-${shot}`,
    hex: colour,
    x: close ? -160 : 150 - (shot === 2 ? 30 : 0),
    w: close ? 1220 : 600 + (shot === 2 ? 60 : 0),
    top: close ? -500 : -20,
    bottom: close ? 985 : 985 - (shot === 2 ? 45 : 0),
    folds: close ? 6 : shot === 2 ? 9 : 7,
  });
  const back = shade(colour, 0.88);
  const ink = mix(colour, '#17132b', 0.78);
  const caption = label
    ? `<text x="450" y="1112" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="34" font-weight="600" fill="${ink}">${esc(label)}</text>` +
      `<text x="450" y="1154" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="26" fill="${ink}" opacity=".78">Your photo goes here</text>`
    : '';
  return wrap(w, h, c.defs, `<rect width="${w}" height="${h}" fill="${back}"/>${c.body}${caption}`);
}

/** A row of cloth panels, like a fabric stall. Used for slides, banners and category tiles. */
export function stallArt({ seed, colours, w = 1200, h = 900, drop = 0.9 }) {
  const r = random(hash(seed));
  const list = colours.filter(isHex);
  const picks = list.length ? list : ['#2f22c9', '#ffb21a', '#0d6b4f'];
  const gap = w / picks.length;
  let defs = '';
  let body = `<rect width="${w}" height="${h}" fill="${shade(picks[0], 0.86)}"/>`;
  const order = picks.map((_, i) => i).sort((a, b) => (a % 2) - (b % 2));
  for (const i of order) {
    const front = i % 2 === 1;
    const c = cloth({
      id: `s${i}`,
      seed: `${seed}-${i}`,
      hex: picks[i],
      x: i * gap - gap * 0.12,
      w: gap * 1.24,
      top: -20,
      bottom: h * (drop - r() * 0.14 + (front ? 0 : 0.05)),
      folds: Math.max(4, Math.round(gap / 62)),
    });
    defs += c.defs;
    body += c.body;
  }
  return wrap(w, h, defs, body);
}

/** The rosette mark: a scalloped disc with the shop's initial. Doubles as the favicon. */
export function rosette({ letter = 'T', fill = '#2f22c9', ink = '#ffb21a', size = 64 }) {
  const bumps = 12;
  const c = 32;
  const ring = 25.2;
  const bump = 6.7;
  const dots = Array.from({ length: bumps }, (_, i) => {
    const a = (i / bumps) * Math.PI * 2;
    return `<circle cx="${n1(c + ring * Math.cos(a))}" cy="${n1(c + ring * Math.sin(a))}" r="${bump}"/>`;
  }).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">` +
    `<g fill="${fill}"><circle cx="32" cy="32" r="25.5"/>${dots}</g>` +
    `<text x="32" y="43" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="32" font-weight="800" fill="${ink}">${esc(letter)}</text></svg>`
  );
}
