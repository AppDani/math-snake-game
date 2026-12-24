// Pictures for Prof. Turtle's hints: ten frames, number lines, tens rods, arrays, groups, pies, tenths.
// Flat shapes in the game's soft colours, no outlines. Returns SVG markup (see Visual in math/exercises.ts).
import type { Visual } from '../math/exercises';

const A = '#7E9672';   // first quantity (sage)
const B = '#C6847E';   // second quantity (coral)
const OFF = '#E6DCCB'; // empty slot
const INK = '#3A2F33';
const ORB = '#F2C14E';

const svg = (w: number, h: number, body: string) =>
  `<svg class="hint-visual-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true" font-family="inherit" font-weight="700">${body}</svg>`;
const circle = (x: number, y: number, r: number, fill: string, opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 3, opacity = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" opacity="${opacity}"/>`;
const text = (x: number, y: number, s: string, size: number, fill = INK) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle">${s}</text>`;

/** Ten frame: 2 rows of 5. Adding fills the second colour after the first; taking away fades the last dots. */
function dots(a: number, b: number, op: '+' | '-') {
  const cell = 26, pad = 8;
  let body = rect(0, 0, 5 * cell + pad * 2, 2 * cell + pad * 2, '#F1E8D6', 8);
  for (let i = 0; i < 10; i++) {
    const x = pad + (i % 5) * cell + cell / 2, y = pad + Math.floor(i / 5) * cell + cell / 2;
    let fill = OFF, op_ = 1;
    if (op === '+') fill = i < a ? A : i < a + b ? B : OFF;
    else if (i < a - b) fill = A;
    else if (i < a) { fill = B; op_ = 0.35; }
    body += circle(x, y, 10, fill, op_);
  }
  return svg(5 * cell + pad * 2, 2 * cell + pad * 2, body);
}

/** Number line 0..20 with hops. Hops that cross ten stop at 10 first (make-a-ten). */
function line(a: number, b: number, op: '+' | '-') {
  const left = 12, step = 13.5, y = 44, W = 300;
  const X = (n: number) => left + n * step;
  const end = op === '+' ? a + b : a - b;
  const stops = [a];
  if (op === '+' && a < 10 && end > 10) stops.push(10);
  if (op === '-' && a > 10 && end < 10) stops.push(10);
  stops.push(end);
  let body = `<line x1="${X(0)}" y1="${y}" x2="${X(20)}" y2="${y}" stroke="#CDBFA6" stroke-width="3" stroke-linecap="round"/>`;
  // Grid labels every 5, except where they would crowd a label of the hop itself (14 and 15).
  const labelled = new Set([...[0, 5, 10, 15, 20].filter((n) => !stops.some((s) => s !== n && Math.abs(s - n) <= 1)), ...stops]);
  for (let n = 0; n <= 20; n++) {
    body += `<line x1="${X(n)}" y1="${y - (n % 5 === 0 ? 6 : 3.5)}" x2="${X(n)}" y2="${y + (n % 5 === 0 ? 6 : 3.5)}" stroke="#CDBFA6" stroke-width="2"/>`;
    if (labelled.has(n)) body += text(X(n), y + 20, String(n), 11, stops.includes(n) ? INK : '#8B7F70');
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const x1 = X(stops[i]), x2 = X(stops[i + 1]), mid = (x1 + x2) / 2;
    const colour = i === 0 ? A : B;
    body += `<path d="M ${x1} ${y - 4} Q ${mid} ${y - 40} ${x2} ${y - 4}" fill="none" stroke="${colour}" stroke-width="3.5" stroke-linecap="round"/>`;
    const d = Math.abs(stops[i + 1] - stops[i]);
    body += text(mid, y - 24, `${op === '+' ? '+' : '−'}${d}`, 12, colour);
  }
  body += circle(X(a), y, 5.5, INK) + circle(X(end), y, 6.5, ORB);
  return svg(W, 66, body);
}

/** Tens rods (a tall bar of ten) and ones cubes. Returns the shapes and how wide they are. */
function rodsOf(n: number, x0: number, fill: string) {
  const tens = Math.floor(n / 10), ones = n % 10;
  let body = '';
  for (let i = 0; i < tens; i++) {
    const x = x0 + i * 11;
    body += rect(x, 6, 8, 50, fill, 2);
    for (let k = 1; k < 10; k++) body += `<line x1="${x}" y1="${6 + k * 5}" x2="${x + 8}" y2="${6 + k * 5}" stroke="#FFFAF4" stroke-width="1" opacity="0.7"/>`;
  }
  const ox = x0 + tens * 11 + (tens ? 4 : 0);
  for (let i = 0; i < ones; i++) body += rect(ox + Math.floor(i / 5) * 11, 56 - (i % 5 + 1) * 10, 8, 8, fill, 2);
  const w = tens * 11 + (tens && ones ? 4 : 0) + (ones ? (ones > 5 ? 19 : 8) : 0);
  return { body, w: Math.max(w, 8) };
}

function rods(a: number, b: number, op: '+' | '-') {
  const ga = rodsOf(a, 8, A);
  const signX = 8 + ga.w + 16;
  const gb = rodsOf(b, signX + 16, B);
  const total = signX + 16 + gb.w + 8;
  const body = ga.body + text(signX, 38, op === '+' ? '+' : '−', 22) + gb.body;
  return svg(Math.max(total, 110), 62, body);
}

/** rows x columns of dots: "3 rows of 5". */
function array(rows: number, cols: number) {
  const cell = Math.min(22, 280 / cols, 110 / rows);
  const w = cols * cell + 8, h = rows * cell + 8;
  let body = rect(0, 0, w, h, '#F1E8D6', 8);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) body += circle(4 + c * cell + cell / 2, 4 + r * cell + cell / 2, cell * 0.36, r % 2 ? A : '#8EA683');
  return svg(w, h, body);
}

/** Equal groups in boxes. With mark, the first group is highlighted ("one third of 12"). */
function groups(n: number, per: number, mark: boolean) {
  const d = 13, gap = 8;
  const cols = per <= 5 ? per : Math.ceil(per / 2);
  const rows = Math.ceil(per / cols);
  const bw = cols * d + 8, bh = rows * d + 8;
  const perRow = Math.max(1, Math.floor((300 + gap) / (bw + gap)));
  const lines = Math.ceil(n / perRow);
  let body = '';
  for (let g = 0; g < n; g++) {
    const inRow = Math.min(perRow, n - Math.floor(g / perRow) * perRow);
    const rowW = inRow * bw + (inRow - 1) * gap;
    const x = (300 - rowW) / 2 + (g % perRow) * (bw + gap);
    const y = Math.floor(g / perRow) * (bh + gap);
    body += rect(x, y, bw, bh, mark && g === 0 ? '#F6D9CB' : '#F1E8D6', 7);
    for (let i = 0; i < per; i++) body += circle(x + 4 + (i % cols) * d + d / 2, y + 4 + Math.floor(i / cols) * d + d / 2, 5, mark && g === 0 ? B : A);
  }
  return svg(300, lines * (bh + gap) - gap, body);
}

/** Whole pies, each cut into equal slices: "how many halves in 3 wholes". */
function wholes(count: number, parts: number) {
  const r = 18, gap = 10, W = 300;
  const total = count * 2 * r + (count - 1) * gap;
  let body = '';
  for (let w = 0; w < count; w++) {
    const cx = (W - total) / 2 + r + w * (2 * r + gap), cy = r + 2;
    for (let p = 0; p < parts; p++) {
      const a1 = -Math.PI / 2 + (p / parts) * Math.PI * 2, a2 = -Math.PI / 2 + ((p + 1) / parts) * Math.PI * 2;
      const pt = (a: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
      body += `<path d="M ${cx} ${cy} L ${pt(a1)} A ${r} ${r} 0 0 1 ${pt(a2)} Z" fill="${p % 2 ? '#8EA683' : A}" stroke="#FFFAF4" stroke-width="1.5" stroke-linejoin="round"/>`;
    }
  }
  return svg(W, 2 * r + 4, body);
}

/** Chocolate bars of ten squares; each square is 0.1. A second bar shows what is past 1 (1.2 = a full bar and 2 squares). */
function tenths(a: number, b: number, op: '+' | '-') {
  const w = 24, g = 3, pad = 4, rowH = 26 + pad * 2, gap = 6;
  const top = op === '+' ? a + b : a;
  const rows = top > 10 ? 2 : 1;
  const EMPTY = '#E3C7AE';
  let body = '';
  for (let r = 0; r < rows; r++) {
    const y0 = r * (rowH + gap);
    body += rect(0, y0, 10 * (w + g) - g + pad * 2, rowH, '#C6A084', 8);
    for (let k = 0; k < 10; k++) {
      const i = r * 10 + k;
      let fill = EMPTY, o = 1;
      if (op === '+') fill = i < a ? A : i < a + b ? B : EMPTY;
      else if (i < a - b) fill = A;
      else if (i < a) { fill = B; o = 0.35; }
      body += rect(pad + k * (w + g), y0 + pad, w, 26, fill, 5, o);
    }
  }
  return svg(10 * (w + g) - g + pad * 2, rows * rowH + (rows - 1) * gap, body);
}

export function renderVisual(v: Visual): string {
  switch (v.kind) {
    case 'dots': return dots(v.a, v.b, v.op);
    case 'line': return line(v.a, v.b, v.op);
    case 'rods': return rods(v.a, v.b, v.op);
    case 'array': return array(v.rows, v.cols);
    case 'groups': return groups(v.groups, v.per, v.mark);
    case 'wholes': return wholes(v.wholes, v.parts);
    case 'tenths': return tenths(v.a, v.b, v.op);
  }
}
