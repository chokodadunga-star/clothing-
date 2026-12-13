import { esc, isHex } from './util.js';

/**
 * Placeholder artwork, drawn in code: flat sketches of each garment, like a tailor's drawing.
 * They fill every photo slot until the shop owner uploads a real photo.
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

/** 0 is black, 1 is white. */
export const brightness = (hex) => {
  const [r, g, b] = toRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const GOLD = '#f2a51c';

/* ---------- Outlines. Only the left half is written down, the right half is its mirror. ---------- */

const W = 900;
const flip = (x) => n1(W - x);

function outline(start, left, hem = '', top = '') {
  const nodes = [start];
  let d = `M${start.join(' ')}`;
  for (const s of left) {
    d += s.length === 2 ? `L${s.join(' ')}` : `C${s.join(' ')}`;
    nodes.push(s.slice(-2));
  }
  d += hem;
  for (let i = left.length - 1; i >= 0; i--) {
    const s = left[i];
    const [x, y] = nodes[i];
    d += s.length === 2 ? `L${flip(x)} ${y}` : `C${flip(s[2])} ${s[3]} ${flip(s[0])} ${s[1]} ${flip(x)} ${y}`;
  }
  return `${d}${top}Z`;
}

/** Draws something on the left and its mirror image on the right. */
const pair = (markup) => `${markup}<g transform="translate(900 0) scale(-1 1)">${markup}</g>`;

const neck = (depth, x = 378, y = 236) => `C${x + 14} ${y + depth} ${flip(x + 14)} ${y + depth} ${x} ${y}`.replace(/^C(\S+ \S+) (\S+ \S+)/, (_, a, b) => `C${b} ${a}`);

/** One sock and its mirror image, side by side. */
const SOCK = [[268, 300], [420, 300], [424, 420, 424, 540, 430, 640], [438, 724, 408, 782, 350, 802], [290, 826, 236, 850, 180, 852], [118, 852, 94, 798, 120, 756], [142, 724, 200, 712, 240, 680], [266, 656, 270, 600, 268, 540]];
const sockPath = (side) => `M${SOCK.map((s, i) => `${i === 0 ? '' : s.length === 2 ? 'L' : 'C'}${s.map((v, j) => (j % 2 ? v : side(v))).join(' ')}`).join('')}Z`;

const SHAPES = {
  socks: () => sockPath((x) => x) + sockPath(flip),
  tee: (back) => outline([378, 236], [[340, 262, 296, 276, 250, 290], [206, 306, 168, 392, 122, 486], [214, 540], [230, 508, 248, 486, 268, 470], [276, 600, 274, 760, 268, 908]], 'Q450 934 632 908', neck(back ? 20 : 66)),
  boxy: (back) => outline([380, 236], [[340, 262, 280, 280, 224, 300], [174, 326, 130, 446, 94, 566], [208, 612], [218, 574, 228, 548, 242, 528], [248, 650, 247, 780, 242, 926]], 'Q450 950 658 926', neck(back ? 20 : 62, 380)),
  long: (back) => outline([378, 236], [[340, 262, 296, 276, 250, 290], [196, 312, 166, 480, 128, 846], [208, 858], [226, 700, 246, 580, 270, 486], [276, 620, 274, 770, 268, 908]], 'Q450 932 632 908', neck(back ? 20 : 62)),
  shirt: () => outline([384, 230], [[344, 256, 300, 272, 252, 288], [198, 310, 164, 480, 122, 850], [206, 864], [226, 700, 246, 580, 270, 490], [276, 620, 272, 760, 264, 876]], 'C300 972 600 972 636 876', neck(58, 384, 230)),
  hood: () => outline([362, 250], [[330, 268, 292, 282, 246, 298], [190, 322, 158, 490, 116, 850], [204, 866], [222, 710, 240, 590, 262, 500], [262, 640, 258, 770, 262, 902]], 'Q450 914 638 902', neck(70, 362, 250)),
  trousers: () => outline([304, 180], [[296, 224, 288, 262, 284, 322], [262, 520, 262, 780, 268, 1010], [412, 1010], [414, 820, 424, 650, 450, 520]]),
  jeans: () => outline([306, 180], [[298, 222, 290, 262, 286, 322], [262, 540, 268, 800, 280, 1010], [410, 1010], [412, 830, 424, 650, 450, 512]]),
  baggy: () => outline([306, 180], [[284, 230, 254, 310, 236, 410], [206, 610, 224, 860, 258, 1004], [402, 1004], [408, 840, 424, 690, 450, 560]]),
  pyjama: () => outline([308, 184], [[290, 232, 274, 292, 264, 362], [244, 560, 242, 800, 244, 1006], [420, 1006], [422, 830, 430, 680, 450, 540]]),
  cargo: () => outline([304, 180], [[292, 232, 278, 284, 270, 352], [244, 560, 250, 800, 262, 1004], [414, 1004], [416, 830, 426, 660, 450, 524]]),
};

/* ---------- Fabrics: patterns laid over the garment ---------- */

function fabric(kind, id, hex, seed) {
  const dark = shade(hex, -0.42);
  const light = shade(hex, brightness(hex) > 0.7 ? -0.16 : 0.5);
  const tile = (w, h, body, turn = '') => `<pattern id="${id}p" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${turn ? `patternTransform="${turn}"` : ''}>${body}</pattern>`;
  const line = (x1, y1, x2, y2, c, sw, o) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${sw}" opacity="${o}"/>`;
  switch (kind) {
    case 'check':
      return tile(84, 84, `<path d="M0 0H36V84H0z" fill="${dark}" opacity=".42"/><path d="M0 0H84V36H0z" fill="${dark}" opacity=".42"/>${line(60, 0, 60, 84, light, 5, 0.55)}${line(0, 60, 84, 60, light, 5, 0.55)}`);
    case 'pin': return tile(24, 24, line(12, 0, 12, 24, light, 2, 0.75));
    case 'cord': return tile(13, 13, `<path d="M0 0H4.500V13H0z" fill="${dark}" opacity=".4"/><path d="M8 0H11V13H8z" fill="${light}" opacity=".18"/>`);
    case 'weave': return tile(11, 11, `<path d="M0 0H5.500V5.500H0zM5.500 5.500H11V11H5.500z" fill="${light}" opacity=".3"/>`);
    case 'mesh': return tile(15, 15, `<circle cx="4" cy="4" r="2" fill="${light}" opacity=".32"/><circle cx="11.500" cy="11.500" r="2" fill="${light}" opacity=".32"/>`);
    case 'denim': return tile(8, 8, line(0, 4, 8, 4, light, 1.6, 0.26), 'rotate(-52)');
    case 'knit': return tile(20, 18, `<path d="M1 3L10 14L19 3" fill="none" stroke="${dark}" stroke-width="3.500" opacity=".3"/>`);
    case 'slub': {
      const r = random(hash(seed));
      return tile(220, 220, Array.from({ length: 46 }, () => {
        const x = n1(r() * 200);
        const y = n1(r() * 200);
        const len = 20 + r() * 70;
        return r() > 0.5 ? line(x, y, n1(x + len), y, r() > 0.5 ? dark : light, 1.8, 0.3) : line(x, y, x, n1(y + len), r() > 0.5 ? dark : light, 1.8, 0.3);
      }).join(''));
    }
    default: return '';
  }
}

/* ---------- One garment ---------- */

const BOTTOMS = new Set(['trousers', 'jeans', 'baggy', 'pyjama', 'cargo']);
const TYPES = new Set(['tee', 'boxy', 'long', 'polo', 'shirt', 'hoodie', 'sweat', 'jacket', 'pack', 'polopack', 'set', 'socks', ...BOTTOMS]);
const FABRICS = new Set(['check', 'pin', 'cord', 'weave', 'mesh', 'denim', 'knit', 'slub', 'satin', 'print', 'crease', 'quilt']);

/** Returns { defs, body } for one garment in a 900 by 1200 box. */
function garment(type, { id, hex, look = '', seed = '', back = false }) {
  const base = { polo: 'tee', sweat: 'long', hoodie: 'hood', jacket: 'hood' }[type] || type;
  const d = SHAPES[base](back);
  const dark = shade(hex, -0.34);
  const deep = shade(hex, -0.52);
  const lift = shade(hex, brightness(hex) > 0.72 ? -0.1 : 0.16);
  const seam = `fill="none" stroke="${dark}" stroke-width="3.500" stroke-linecap="round"`;
  const thread = (o = 0.75) => `fill="none" stroke="${shade(hex, brightness(hex) > 0.6 ? -0.34 : 0.4)}" stroke-width="2.600" stroke-dasharray="9 7" opacity="${o}"`;
  const gold = `fill="none" stroke="${GOLD}" stroke-width="3" stroke-dasharray="10 7"`;
  const button = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${shade(hex, brightness(hex) > 0.6 ? -0.3 : 0.62)}" stroke="${deep}" stroke-width="2"/>`;
  const bottom = BOTTOMS.has(type);

  let defs =
    `<linearGradient id="${id}g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${shade(hex, -0.22)}"/><stop offset=".3" stop-color="${hex}"/>` +
    `<stop offset=".5" stop-color="${lift}"/><stop offset=".7" stop-color="${hex}"/><stop offset="1" stop-color="${shade(hex, -0.24)}"/></linearGradient>` +
    `<clipPath id="${id}c"><path d="${d}"/></clipPath>`;
  let under = '';
  let on = '';

  const cloth = fabric(look, id, hex, seed);
  if (cloth) { defs += cloth; on += `<path d="${d}" fill="url(#${id}p)"/>`; }

  if (type === 'socks') {
    defs += `<pattern id="${id}r" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M5 0V11" stroke="${dark}" stroke-width="3" opacity=".5"/></pattern>`;
    const patch = `fill="${shade(hex, brightness(hex) > 0.6 ? -0.2 : 0.3)}"`;
    on += `<g clip-path="url(#${id}c)">${pair(`<path d="M440 600C372 606 344 690 372 810H450V600Z" ${patch}/><path d="M80 720H190C214 760 210 812 182 870H80Z" ${patch}/><path d="M372 806C344 690 372 606 440 600M190 718C214 760 210 812 182 856" ${seam}/><path d="M260 296H428V372H260Z" fill="${shade(hex, -0.12)}"/><path d="M260 296H428V372H260Z" fill="url(#${id}r)"/><path d="M260 372H428" ${seam}/><path d="M262 392H428" ${thread()}/>`)}</g>`;
  } else if (bottom) {
    // Shadow down the inside of each leg, then a soft light down the front.
    on += `<g clip-path="url(#${id}c)"><path d="M450 500L404 1030H496Z" fill="${deep}" opacity=".26"/>${pair(`<path d="M352 320C340 560 338 800 342 1010" stroke="#fff" stroke-width="34" opacity=".07" fill="none"/>`)}</g>`;
    const elastic = type === 'pyjama' || (type === 'baggy');
    const band = elastic ? 'M302 184H598L606 236H294Z' : 'M304 180H596L604 228H296Z';
    on += `<path d="${band}" fill="${shade(hex, -0.12)}" stroke="${dark}" stroke-width="3"/>`;
    if (elastic) {
      on += `<g opacity=".4">${Array.from({ length: 19 }, (_, i) => `<path d="M${308 + i * 16} 190V230" stroke="${dark}" stroke-width="3"/>`).join('')}</g>`;
      if (!back) on += `<path d="M438 214C426 262 420 300 426 344M462 214C476 256 480 290 472 330" fill="none" stroke="${shade(hex, brightness(hex) > 0.6 ? -0.4 : 0.66)}" stroke-width="6" stroke-linecap="round"/>`;
    } else {
      on += pair(`<path d="M340 172h14v64h-14z" fill="${shade(hex, -0.04)}" stroke="${dark}" stroke-width="2.500"/>`) + (back ? '' : button(450, 204, 9));
    }
    if (back) {
      on += pair(`<path d="M314 320H412V404L363 430L314 404Z" fill="${shade(hex, -0.06)}" stroke="${dark}" stroke-width="3"/>${type === 'jeans' ? `<path d="M322 328H404V400L363 421L322 400Z" ${gold}/>` : `<path d="M322 340H404" ${thread()}/>`}`);
      on += `<path d="M450 232V512" ${seam}/>`;
    } else {
      if (!elastic) on += `<path d="M450 230V500M450 232C482 250 484 330 478 372C474 396 462 404 450 406" ${seam}/>`;
      on += type === 'jeans'
        ? pair(`<path d="M312 232C316 300 346 322 398 322" ${seam}/><path d="M322 236C326 290 352 311 400 311" ${gold}/>`)
        : pair(`<path d="M330 234C320 276 306 310 288 344" ${seam}/><path d="M341 236C331 280 317 314 300 346" ${thread(0.6)}/>`);
      if (type === 'jeans') on += `<path d="M461 238C489 258 491 330 486 372C481 402 466 412 452 414" ${gold}/>${button(450, 204, 10)}`;
    }
    if (type === 'cargo') {
      on += pair(`<path d="M256 566L352 560L356 712L258 716Z" fill="${shade(hex, -0.07)}" stroke="${dark}" stroke-width="3.500"/><path d="M250 556L358 548L360 602L250 608Z" fill="${shade(hex, -0.14)}" stroke="${dark}" stroke-width="3.500"/><path d="M306 612V712" ${thread(0.6)}/>${button(304, 586, 7)}`);
    }
    if (look === 'crease' || look === 'pin') on += pair(`<path d="M352 262C342 520 338 780 340 1008" stroke="${shade(hex, 0.24)}" stroke-width="4" opacity=".7" fill="none"/><path d="M356 262C346 520 342 780 344 1008" stroke="${deep}" stroke-width="3" opacity=".45" fill="none"/>`);
    on += pair(type === 'jeans' ? `<path d="M283 988H408" ${gold}/>` : `<path d="M270 984H411" ${thread()}/>`);
    if (look === 'denim') {
      defs += `<radialGradient id="${id}f"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
      on += `<g clip-path="url(#${id}c)">${pair(`<ellipse cx="346" cy="560" rx="52" ry="210" fill="url(#${id}f)"/>`)}</g>`;
    }
  } else {
    // Soft folds and the line where each sleeve joins.
    on += `<g clip-path="url(#${id}c)" fill="none" stroke-linecap="round">${pair(`<path d="M300 520C338 590 352 690 336 800" stroke="${deep}" stroke-width="18" opacity=".1"/><path d="M372 620C384 700 380 780 366 850" stroke="#fff" stroke-width="14" opacity=".09"/>`)}</g>`;
    on += base === 'boxy' ? pair(`<path d="M224 300C238 380 244 456 242 528" ${seam}/>`) : pair(`<path d="M${base === 'hood' ? '246 298' : '251 290'}C268 356 272 412 ${base === 'hood' ? '262 500' : '269 476'}" ${seam}/>`);

    const longSleeve = ['long', 'shirt', 'hood'].includes(base);
    if (!longSleeve) on += pair(`<path d="${base === 'boxy' ? 'M101 548L214 594' : 'M130 470L222 524'}" ${thread()}/>`);
    const cuff = base === 'hood' ? 'M122 796L211 812L204 866L116 850Z' : base === 'shirt' ? 'M130 786L214 802L206 864L122 850Z' : 'M133 800L214 812L208 858L128 846Z';
    const ribbed = ['hoodie', 'sweat', 'jacket'].includes(type) || look === 'knit';
    if (longSleeve) on += pair(`<path d="${cuff}" fill="${shade(hex, -0.12)}" stroke="${dark}" stroke-width="3"/>${type === 'shirt' ? button(188, 832, 6) : ''}`);
    if (ribbed) {
      const hemBand = base === 'hood' ? 'M261 850H639L638 902Q450 914 262 902Z' : 'M271 862Q450 884 629 862L632 908Q450 932 268 908Z';
      defs += `<pattern id="${id}r" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M5 0V11" stroke="${dark}" stroke-width="3" opacity=".5"/></pattern>`;
      on += `<path d="${hemBand}" fill="${shade(hex, -0.12)}"/><path d="${hemBand}" fill="url(#${id}r)" stroke="${dark}" stroke-width="3"/>`;
    } else if (type !== 'shirt') {
      on += `<path d="${base === 'boxy' ? 'M246 904Q450 928 654 904' : 'M271 886Q450 911 629 886'}" ${thread()}/>`;
    }

    const inside = (x, y, depth) => `<path d="M${x} ${y}C${x + 24} ${y + 22} ${flip(x + 24)} ${y + 22} ${flip(x)} ${y}C${flip(x + 14)} ${y + depth} ${x + 14} ${y + depth} ${x} ${y}Z" fill="${deep}"/><path d="M431 ${y + 19}h38v15h-38z" fill="${GOLD}"/>`;

    if (['tee', 'boxy', 'long', 'sweat'].includes(type)) {
      if (!back) under += inside(base === 'boxy' ? 380 : 378, 236, 64);
      on += back
        ? `<path d="M378 236C392 256 508 256 522 236L534 246C510 276 390 276 366 246Z" fill="${shade(hex, -0.14)}" stroke="${dark}" stroke-width="3"/>`
        : `<path d="M378 236C392 302 508 302 522 236L541 247C522 331 378 331 359 247Z" fill="${shade(hex, -0.14)}" stroke="${dark}" stroke-width="3"/>`;
      if (type === 'sweat' && !back) on += `<path d="M424 312L450 352L476 312" ${thread()}/>`;
    }

    if (type === 'polo') {
      if (!back) under += inside(378, 236, 64);
      on += back
        ? `<path d="M378 236C394 220 506 220 522 236L546 262C506 292 394 292 354 262Z" fill="${shade(hex, -0.12)}" stroke="${dark}" stroke-width="3.500"/>`
        : `<path d="M431 296H469V448L450 458L431 448Z" fill="${shade(hex, -0.08)}" stroke="${dark}" stroke-width="3"/>${[330, 376, 422].map((y) => button(450, y, 7)).join('')}${pair(`<path d="M380 230L356 250C348 270 344 288 344 304L412 356L450 298C418 288 392 264 380 230Z" fill="${shade(hex, -0.13)}" stroke="${dark}" stroke-width="3.500" stroke-linejoin="round"/>`)}`;
    }

    if (type === 'shirt') {
      if (back) {
        on += `<path d="M384 230C402 214 498 214 516 230L540 252C500 282 400 282 360 252Z" fill="${shade(hex, -0.12)}" stroke="${dark}" stroke-width="3.500"/><path d="M262 386Q450 412 638 386M450 400V930" ${seam}/>`;
      } else {
        under += inside(384, 230, 60);
        on += `<path d="M433 300H467V946H433Z" fill="${shade(hex, -0.07)}"/><path d="M433 300V945M467 300V945" ${seam}/><path d="M440 312V940M460 312V940" ${thread(0.45)}/>`;
        on += [348, 436, 524, 612, 700, 788, 876].map((y) => button(450, y, 7.5)).join('');
        on += `<path d="M522 438H612V524L567 552L522 524Z" fill="${shade(hex, -0.05)}" stroke="${dark}" stroke-width="3"/><path d="M522 458H612" ${thread()}/>`;
        on += pair(`<path d="M386 224L360 246C354 268 352 286 354 306L424 366L450 296C420 284 398 260 386 224Z" fill="${shade(hex, -0.1)}" stroke="${dark}" stroke-width="3.500" stroke-linejoin="round"/>`);
      }
    }

    if (type === 'hoodie') {
      under += `<path d="M318 292C270 70 630 70 582 292C560 340 340 340 318 292Z" fill="${shade(hex, -0.06)}" stroke="${dark}" stroke-width="4"/>`;
      if (back) on += `<path d="M330 282C360 420 540 420 570 282C520 250 380 250 330 282Z" fill="${shade(hex, -0.08)}" stroke="${dark}" stroke-width="3.500"/>`;
      else {
        on += `<path d="M362 250C350 130 550 130 538 250C520 330 490 372 450 388C410 372 380 330 362 250Z" fill="${deep}"/>`;
        on += pair(`<path d="M362 250C352 168 400 138 450 138V118C376 116 318 168 330 286C352 344 396 384 438 400L450 384C410 368 376 326 362 250Z" fill="${shade(hex, -0.1)}" stroke="${dark}" stroke-width="3.500"/><path d="M424 392L418 524" stroke="${shade(hex, brightness(hex) > 0.6 ? -0.4 : 0.66)}" stroke-width="7" stroke-linecap="round"/>`);
        on += `<path d="M330 640H570L622 822H278Z" fill="${shade(hex, -0.07)}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>${pair(`<path d="M338 652L292 812" ${thread()}/>`)}`;
      }
    }

    if (type === 'jacket') {
      if (look === 'quilt') on += `<g clip-path="url(#${id}c)">${[378, 456, 534, 612, 690, 768, 840].map((y) => `<path d="M90 ${y + 14}Q450 ${y - 18} 810 ${y + 14}" ${seam} opacity=".8"/><path d="M90 ${y + 24}Q450 ${y - 8} 810 ${y + 24}" stroke="#fff" stroke-width="8" opacity=".1" fill="none"/>`).join('')}</g>`;
      on += `<path d="M352 232C384 206 516 206 548 232L552 304C500 338 400 338 348 304Z" fill="${shade(hex, -0.1)}" stroke="${dark}" stroke-width="3.500"/>`;
      if (!back) {
        on += `<path d="M450 218V908" stroke="${deep}" stroke-width="13"/><path d="M450 226V906" stroke="${GOLD}" stroke-width="5" stroke-dasharray="4 5"/><path d="M444 330h12v30h-12z" fill="${GOLD}"/>`;
        on += pair(`<path d="M318 640L356 776" stroke="${deep}" stroke-width="8" stroke-linecap="round"/><path d="M306 642L345 782" ${thread()}/>`);
      }
    }

    if (look === 'print' && !back) {
      const ink = brightness(hex) > 0.6 ? ['#2f22c9', '#c4471f', GOLD] : [GOLD, '#ece7d8', '#d4623a'];
      const pick = hash(seed) % 3;
      on += pick === 0
        ? `<circle cx="450" cy="520" r="104" fill="${ink[0]}"/>${[548, 572, 600].map((y, i) => `<path d="M330 ${y}H570V${y + 9 + i * 3}H330z" fill="${hex}"/>`).join('')}<path d="M346 646H554V658H346z" fill="${ink[1]}"/>`
        : pick === 1
          ? `<path d="M350 430H440V520H350z" fill="${ink[0]}"/><circle cx="505" cy="475" r="45" fill="${ink[1]}"/><path d="M350 620L395 530L440 620Z" fill="${ink[2]}"/><path d="M460 530H550V552H460zM460 564H550V586H460zM460 598H550V620H460z" fill="${ink[0]}"/>`
          : `<path d="M340 600L420 440L470 530L500 480L560 600Z" fill="${ink[0]}"/><circle cx="524" cy="440" r="28" fill="${ink[1]}"/><path d="M340 616H560V626H340zM366 640H534V650H366z" fill="${ink[2]}"/>`;
    }
    if (look === 'satin') {
      defs += `<linearGradient id="${id}s" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
      on += `<g clip-path="url(#${id}c)" fill="url(#${id}s)">${pair('<path d="M296 380C356 560 312 720 352 930H410C366 740 408 560 352 380Z"/><path d="M196 360C160 520 168 680 138 840H176C204 680 196 520 238 360Z"/>')}</g>`;
    }
    if (look === 'mesh') on += pair(`<path d="M269 474C300 600 302 760 292 905" ${seam}/>`);
  }

  const body =
    `<g><path d="${d}" fill="#0d0a1c" opacity=".1" transform="translate(9 14)"/>${under}` +
    `<path d="${d}" fill="url(#${id}g)"/>${on}<path d="${d}" fill="none" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/></g>`;
  return { defs, body };
}

/** Packs and outfits are several garments arranged together. */
function scene(type, opts) {
  const { id, hex } = opts;
  const at = (g, x, y, k) => ({ defs: g.defs, body: `<g transform="translate(${x} ${y}) scale(${k})">${g.body}</g>` });
  if (type === 'pack' || type === 'polopack') {
    const one = type === 'pack' ? 'tee' : 'polo';
    const others = brightness(hex) > 0.6 ? ['#8fa287', '#8db2d6'] : ['#9a9ca3', '#ecebe8'];
    const parts = [
      at(garment(one, { ...opts, id: `${id}x`, hex: others[0] }), -62, 66, 0.66),
      ...(type === 'pack' ? [at(garment(one, { ...opts, id: `${id}y`, hex: others[1] }), 368, 66, 0.66)] : []),
      at(garment(one, { ...opts, id: `${id}z` }), type === 'pack' ? 108 : 226, 250, 0.76),
    ];
    return { defs: parts.map((p) => p.defs).join(''), body: parts.map((p) => p.body).join('') };
  }
  if (type === 'set') {
    const parts = [at(garment('baggy', { ...opts, id: `${id}x`, hex: shade(hex, -0.12), look: 'slub' }), 322, 190, 0.76), at(garment('shirt', { ...opts, id: `${id}y`, look: 'slub' }), -32, 60, 0.78)];
    return { defs: parts.map((p) => p.defs).join(''), body: parts.map((p) => p.body).join('') };
  }
  return garment(type, opts);
}

/** "shirt.check" becomes a garment and a fabric. Anything unknown becomes a plain T-shirt. */
export const readLook = (value) => {
  const [type, look = ''] = String(value || '').split('.');
  return { type: TYPES.has(type) ? type : 'tee', look: FABRICS.has(look) ? look : '' };
};

const wrap = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;

/** Pale clothes need a darker backdrop to stand out. */
const backdrop = (hex) => (brightness(hex) > 0.6 ? mix('#b5b2ca', hex, 0.14) : shade(hex, 0.87));

/** A single product photo slot, 3 by 4. shot: 1 front, 2 back, 3 close-up, 4 a little further away. */
export function productArt({ seed, hex, label = '', shot = 1, garment: wanted = 'tee' }) {
  const colour = isHex(hex) ? hex : '#25335f';
  const { type, look } = readLook(wanted);
  const g = scene(type, { id: 'a', hex: colour, look, seed, back: shot === 2 });
  const low = BOTTOMS.has(type);
  const view =
    shot === 3
      ? `translate(${low ? -495 : -540} ${low ? -60 : -290}) scale(${low ? 2.1 : 2.2})`
      : shot === 4 ? 'translate(63 60) scale(.86)' : '';
  const back = shot === 4 ? shade(backdrop(colour), -0.1) : backdrop(colour);
  const ink = brightness(back) > 0.5 ? '#17132b' : '#ffffff';
  const caption = label
    ? `<path d="M0 1058H900V1200H0z" fill="${back}"/><text x="450" y="1116" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="34" font-weight="600" fill="${ink}">${esc(label)}</text>` +
      `<text x="450" y="1158" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="26" fill="${ink}" opacity=".8">Your photo goes here</text>`
    : '';
  return wrap(900, 1200, g.defs, `<rect width="900" height="1200" fill="${back}"/><g ${view ? `transform="${view}"` : ''}>${g.body}</g>${caption}`);
}

/** Garments on a clothes rail. Used for slides, banners and tiles. items: [{ type, look, hex }] */
export function rackArt({ seed, items, w = 1200, h = 900, tint = '#2f22c9' }) {
  const list = items.length ? items : [{ type: 'shirt', look: '', hex: '#25335f' }, { type: 'tee', look: '', hex: '#ecebe8' }, { type: 'trousers', look: '', hex: '#4d5059' }];
  const back = shade(isHex(tint) ? tint : '#2f22c9', 0.84);
  const r = random(hash(seed));
  const rail = h * 0.085;
  const k = (h * 0.9) / 1000;
  const gap = w / list.length;
  const wood = mix(back, '#17132b', 0.78);
  let defs = '';
  let body = `<rect width="${w}" height="${h}" fill="${back}"/><path d="M0 ${n1(h * 0.94)}H${w}V${h}H0z" fill="${shade(back, -0.08)}"/>`;
  body += `<rect x="-20" y="${n1(rail - h * 0.008)}" width="${w + 40}" height="${n1(h * 0.016)}" rx="${n1(h * 0.008)}" fill="${wood}"/>`;
  list.forEach((it, i) => {
    const low = BOTTOMS.has(it.type);
    const g = garment(['pack', 'polopack', 'set'].includes(it.type) ? 'tee' : it.type, { id: `r${i}`, hex: it.hex, look: it.look, seed: `${seed}${i}` });
    defs += g.defs;
    const top = low ? 92 : it.type === 'hoodie' ? 60 : 120;
    const x = (i + 0.5) * gap - 450 * k;
    const tilt = n1((r() - 0.5) * 3);
    const socks = it.type === 'socks';
    const hook = `<path d="M450 ${low ? 182 : socks ? 300 : 246}V${top + 46}C450 ${top + 26} 478 ${top + 26} 478 ${top + 2}C478 ${top - 26} 430 ${top - 28} 428 ${top}" fill="none" stroke="${wood}" stroke-width="8" stroke-linecap="round"/>${low ? `<path d="M320 182H580" stroke="${wood}" stroke-width="12" stroke-linecap="round"/>` : ''}${socks ? `<path d="M262 300H638" stroke="${wood}" stroke-width="12" stroke-linecap="round"/>` : ''}`;
    body += `<g transform="translate(${n1(x)} ${n1(rail - (top - 18) * k)}) scale(${n1(k * 100) / 100}) rotate(${tilt} 450 ${top})">${hook}${g.body}</g>`;
  });
  return wrap(w, h, defs, body);
}

/** Its address includes a fingerprint, so a changed mark shows straight away. */
export const markUrl = (name) => `/mark.svg?v=${hash(`button-2${name}`).toString(36)}`;

/** The shop's mark: a jeans button with a stitched ring and the shop's initial. Doubles as the favicon. */
export function buttonMark({ letter = 'T', fill = '#2f22c9', ink = '#ffb21a', size = 64 }) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}"><circle cx="32" cy="32" r="31" fill="${fill}"/>` +
    `<circle cx="32" cy="32" r="25.500" fill="none" stroke="${ink}" stroke-width="2.200" stroke-dasharray="5.300 2.710"/>` +
    `<text x="32" y="42.500" text-anchor="middle" font-family="'Anek Latin',system-ui,sans-serif" font-size="30" font-weight="800" fill="${ink}">${esc(letter)}</text></svg>`
  );
}
