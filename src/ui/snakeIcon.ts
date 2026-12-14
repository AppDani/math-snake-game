// A small flat SVG snake seen from above, for the wardrobe tiles: it shows a pattern or a hat.
import type { Look } from '../skins';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const BODY = 'M10 40 C 24 22, 38 22, 50 34 S 70 44, 76 32';
const RAINBOW = ['#c6847e', '#ccae72', '#7e9672', '#728ca2', '#8a7ea2'];

function pattern(look: Look): string {
  const stroke = (color: string, width: number, dash: string, offset = 0, cap = 'butt') =>
    `<path d="${BODY}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-dashoffset="${offset}" stroke-linecap="${cap}" fill="none"/>`;
  if (look.pattern === 'stripes') return stroke(hex(look.belly), 15, '6 8', -4);
  if (look.pattern === 'dots') return stroke(hex(look.belly), 7, '0.1 12', -5, 'round');
  if (look.pattern === 'rainbow') return RAINBOW.map((c, k) => stroke(c, 15, '8 32', -k * 8)).join('');
  return '';
}

function hat(look: Look): string {
  const c = hex(look.accColor ?? 0xe9b949);
  switch (look.accessory) {
    case 'crown': {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2, r = k % 2 ? 4.5 : 10;
        return `${(73 + Math.cos(a) * r).toFixed(1)},${(31 + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="${c}"/><circle cx="73" cy="31" r="2.2" fill="#d85a72"/>`;
    }
    case 'hat':
      return `<ellipse cx="74" cy="31" rx="9" ry="11" fill="${c}"/><ellipse cx="78" cy="31" rx="2.5" ry="8" fill="#f6efe4"/><circle cx="73" cy="31" r="2" fill="#e9b949"/>`;
    case 'leaves':
      return [-38, 0, 38].map((a) => `<ellipse cx="68" cy="31" rx="9" ry="3.8" fill="${c}" transform="rotate(${a} 78 31)"/>`).join('');
    case 'helmet':
      return `<circle cx="80" cy="31" r="17" fill="#cfe8f5" fill-opacity="0.4" stroke="${c}" stroke-width="2.4"/><ellipse cx="73" cy="20" rx="4" ry="2" fill="#fff"/>`;
    default:
      return '';
  }
}

export function snakeIcon(look: Look): string {
  const body = hex(look.body), belly = hex(look.belly);
  const eye = (y: number) => `<circle cx="84" cy="${y}" r="2.4" fill="#3a2f33"/><circle cx="84.8" cy="${y - 0.8}" r="0.8" fill="#fff"/>`;
  return `<svg viewBox="0 0 100 60" aria-hidden="true">
    <path d="${BODY}" stroke="${belly}" stroke-width="15" stroke-linecap="round" fill="none" transform="translate(0 4)"/>
    <ellipse cx="79" cy="35" rx="13" ry="12" fill="${belly}"/>
    <path d="${BODY}" stroke="${body}" stroke-width="15" stroke-linecap="round" fill="none"/>
    ${pattern(look)}
    <ellipse cx="79" cy="31" rx="13" ry="12" fill="${body}"/>
    <circle cx="80" cy="22" r="2.2" fill="#ee9a9a"/><circle cx="80" cy="40" r="2.2" fill="#ee9a9a"/>
    ${hat(look)}
    ${eye(26)}${eye(36)}
    <path d="M89 28.5 Q 92 31 89 33.5" stroke="#3a2f33" stroke-width="1.3" stroke-linecap="round" fill="none"/>
  </svg>`;
}
