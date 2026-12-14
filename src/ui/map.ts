// The world map: a winding path that climbs from the first world (bottom) to the last (top).
// Between every world and the next there are 3 level stones and a boss stone, each a little harder than the one before.
// Positions are in "design units": the map is a centred column 1280 units (100 × --m, see style.css) wide.
import { BOSS_LEVEL, LEVELS_PER_WORLD, SNAKE_COLORS, WORLDS } from '../config';
import { advanceBlock, currentLevel, getStars, isLevelUnlocked, isWorldUnlocked, worldStars } from '../progress';

const W = 1280;
const SEG = 1000;   // height of one world's stretch: world disc + its levels and boss
const TOP = 260;    // room above the last level (under the title bar)
const BOTTOM = 320; // room below the first world (its sign, and the buttons pinned there)

const u = (n: number) => `calc(${(n * 100) / W} * var(--m))`;

const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="3" fill="currentColor"/></svg>';

// Slightly uneven outlines, so the stones look placed by hand rather than stamped.
const STONES = [
  { r: '52% 48% 55% 45% / 47% 55% 45% 53%', t: -6 },
  { r: '46% 54% 44% 56% / 55% 46% 54% 45%', t: 5 },
  { r: '55% 45% 50% 50% / 50% 56% 44% 50%', t: -3 },
  { r: '48% 52% 57% 43% / 53% 47% 53% 47%', t: 7 },
  { r: '53% 47% 46% 54% / 45% 52% 48% 55%', t: -8 },
];

/** The ground a world shows on the map: its own tile, unless it has none of its own yet (mapTile: null). */
const groundOf = (w: (typeof WORLDS)[number]) => (w.mapTile === null ? undefined : (w.mapTile ?? w.play?.tile));

interface Node {
  x: number;
  y: number;
  worldIndex: number;
  level: number; // 0 = the world itself, 1..3 = its levels
}

/** Where everything sits. Worlds are on the centre line; the levels swing out to one side and back. */
function layout(): { nodes: Node[]; height: number } {
  const n = WORLDS.length;
  const height = BOTTOM + (n - 1) * SEG + (SEG * LEVELS_PER_WORLD) / (LEVELS_PER_WORLD + 1.4) + TOP;
  const nodes: Node[] = [];
  WORLDS.forEach((_, i) => {
    const y0 = height - BOTTOM - i * SEG;
    const side = i % 2 === 0 ? 1 : -1;
    nodes.push({ x: W / 2, y: y0, worldIndex: i, level: 0 });
    const xs = [W / 2 + side * 330, W / 2 + side * 20, W / 2 - side * 330, W / 2 - side * 20];
    for (let l = 1; l <= LEVELS_PER_WORLD; l++) {
      nodes.push({ x: xs[l - 1], y: y0 - (l * SEG) / (LEVELS_PER_WORLD + 1.4), worldIndex: i, level: l });
    }
  });
  return { nodes, height };
}

/** A smooth curve through the points (Catmull-Rom turned into cubic Béziers): no corners. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return '';
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/** What to tell a child who taps a closed world (or a level in it): what is missing in the world before. */
function closedWorldMessage(worldIndex: number): string {
  return (worldIndex > 0 && advanceBlock(WORLDS[worldIndex - 1].id)) || 'העולם הזה עוד נעול.';
}

let toastTimer = 0;
function toast(root: HTMLElement, text: string) {
  let t = root.parentElement!.querySelector<HTMLElement>('.map-toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'map-toast';
    root.parentElement!.appendChild(t);
  }
  t.textContent = text;
  t.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t!.classList.remove('show'), Math.max(2200, text.length * 55)); // long messages stay longer
}

export function renderMap(root: HTMLElement, colorKey: string, onPlay: (worldId: string, level: number) => void) {
  const { nodes, height } = layout();
  const cur = currentLevel();
  const curIndex = nodes.findIndex((n) => WORLDS[n.worldIndex].id === cur.worldId && n.level === cur.level);

  root.innerHTML = '';
  const canvas = document.createElement('div');
  canvas.className = 'map-canvas';
  canvas.style.height = u(height);
  root.appendChild(canvas);

  // Background: one long picture. Every world's ground sits under its stretch of road and melts into the
  // next world over BLEND units. Each band is fully opaque and only its bottom edge fades in over the band
  // below it, so the two never show through each other (no stripes or seams where worlds meet).
  const BLEND = 280;
  WORLDS.forEach((w, i) => {
    const tile = groundOf(w);
    const band = document.createElement('div');
    band.className = 'map-band';
    const boundary = height - BOTTOM - i * SEG + 200; // where this world's stretch begins (its lower edge)
    const top = i === WORLDS.length - 1 ? 0 : boundary - SEG - BLEND / 2;
    const bottom = i === 0 ? height : boundary + BLEND / 2;
    band.style.top = u(top);
    band.style.height = u(bottom - top);
    band.style.zIndex = String(i);
    // Line the tiles up with the page, not with the band, so the pattern runs on without a jump.
    band.style.backgroundPosition = `0 ${u(-top)}`;
    if (i > 0) {
      const fade = `linear-gradient(to top, transparent, #000 ${((BLEND / (bottom - top)) * 100).toFixed(1)}%)`;
      band.style.maskImage = fade;
      band.style.webkitMaskImage = fade;
    }
    if (tile) band.style.backgroundImage = `url(assets/tiles/${tile}_tile.webp)`;
    else band.style.backgroundColor = '#EAE2F1'; // the bonus world has no ground tile yet
    if (!isWorldUnlocked(w.id)) band.classList.add('dim');
    canvas.appendChild(band);
  });
  // A soft wash over the whole picture keeps the ground quiet behind the road and the stones.
  const wash = document.createElement('div');
  wash.className = 'map-wash';
  canvas.appendChild(wash);

  // The road, and the part already walked in the colour of the child's snake (its light belly colour).
  // Half way between the snake's belly colour and the road, so it tints the road without shouting.
  const belly = (SNAKE_COLORS[colorKey] ?? SNAKE_COLORS.sage).belly;
  const road = 0xf6e8d4;
  const mix = (sh: number) => Math.round((((belly >> sh) & 255) + ((road >> sh) & 255)) / 2);
  const walkedColor = `rgb(${mix(16)}, ${mix(8)}, ${mix(0)})`;
  const pts = nodes.map((n) => ({ x: n.x, y: n.y }));
  const walked = smoothPath(pts.slice(0, Math.max(curIndex, 0) + 1));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${height}`);
  svg.setAttribute('class', 'map-road');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <path d="${smoothPath(pts)}" class="road-edge"/>
    <path d="${smoothPath(pts)}" class="road"/>
    ${curIndex > 0 ? `<path d="${walked}" class="road-walked" style="stroke:${walkedColor}"/>` : ''}
    <path d="${smoothPath(pts)}" class="road-dots"/>`;
  canvas.appendChild(svg);

  nodes.forEach((n, idx) => {
    const w = WORLDS[n.worldIndex];
    const el = document.createElement('button');
    el.style.left = u(n.x);
    el.style.top = u(n.y);
    el.style.setProperty('--wc', String(w.color));

    if (n.level === 0) {
      // World: a round window onto the world's ground, its number, name and stars collected.
      const open = isWorldUnlocked(w.id);
      el.className = 'wnode' + (open ? '' : ' locked') + (w.playable ? '' : ' soon');
      const tile = groundOf(w);
      const disc = tile ? `style="background-image:url(assets/tiles/${tile}_tile.webp)"` : 'style="background-color:#D9CCE6"';
      const max = LEVELS_PER_WORLD * 3;
      el.innerHTML = `
        <div class="wdisc" ${disc}>${open ? '' : `<span class="wlock">${LOCK}</span>`}</div>
        <div class="wnum">${w.label ?? n.worldIndex + 1}</div>
        <div class="wsign"><div class="wname">${w.name}</div><div class="wpost"></div></div>
        ${open && w.playable ? `<div class="wcount"><span>★</span> ${worldStars(w.id)}/${max}</div>` : ''}
        ${open && !w.playable ? '<div class="wcount">בקרוב</div>' : ''}`;
      el.setAttribute('aria-label', `${w.name}${open ? '' : ', נעול'}`);
      el.onclick = () => {
        if (!open) return toast(root, closedWorldMessage(n.worldIndex));
        if (!w.playable) return toast(root, `${w.name} עוד בבנייה. בקרוב!`);
        const first = Array.from({ length: LEVELS_PER_WORLD }, (_, i) => i + 1).find((l) => isLevelUnlocked(w.id, l) && getStars(w.id, l) === 0) ?? 1;
        onPlay(w.id, first);
      };
    } else {
      // Level stone.
      const open = w.playable && isLevelUnlocked(w.id, n.level);
      const stars = getStars(w.id, n.level);
      const isCur = idx === curIndex;
      const state = !w.playable ? 'soon' : !open ? 'locked' : stars > 0 ? 'done' : 'open';
      el.className = `lnode ${state}${isCur ? ' current' : ''}${n.level === BOSS_LEVEL ? ' boss' : ''}`;
      const isBoss = n.level === BOSS_LEVEL;
      const face = state === 'locked' ? LOCK : isBoss ? 'בוס' : String(n.level);
      const starRow =
        state === 'done'
          ? `<div class="lstars">${[1, 2, 3].map((k) => `<span class="${k <= stars ? 'on' : ''}">★</span>`).join('')}</div>`
          : '';
      const shape = STONES[(n.worldIndex * LEVELS_PER_WORLD + n.level) % STONES.length];
      el.innerHTML = `<div class="lstone" style="border-radius:${shape.r};--tilt:${shape.t}deg"><span>${face}</span></div>${starRow}`;
      el.setAttribute('aria-label', `${w.name}, ${n.level === BOSS_LEVEL ? 'הבוס' : `שלב ${n.level}`}${state === 'locked' ? ', נעול' : ''}${stars ? `, ${stars} כוכבים` : ''}`);
      el.onclick = () => {
        if (state === 'soon') return toast(root, `${w.name} עוד בבנייה. בקרוב!`);
        if (state === 'locked') return toast(root, isWorldUnlocked(w.id) ? 'השלב נפתח אחרי כוכב אחד לפחות בשלב הקודם.' : closedWorldMessage(n.worldIndex));
        onPlay(w.id, n.level);
      };

      // The child's own snake waits beside the level to play next.
      if (isCur) {
        const img = document.createElement('img');
        img.className = 'map-avatar';
        img.src = `assets/characters/snake_${colorKey}.webp`;
        img.alt = '';
        img.style.left = u(n.x + (n.x > W / 2 ? -190 : 190));
        img.style.top = u(n.y - 10);
        canvas.appendChild(img);
      }
    }
    canvas.appendChild(el);
  });

  // Start with the current level in view.
  requestAnimationFrame(() => {
    const scale = canvas.clientWidth / W;
    const target = nodes[Math.max(curIndex, 0)];
    root.scrollTop = target.y * scale - root.clientHeight * 0.55;
  });
}
