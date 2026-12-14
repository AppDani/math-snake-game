// Local progress (MVP): best stars per level, kept in localStorage.
// Each world has LEVELS_PER_WORLD levels. A level opens once the one before it has a star;
// the next world opens once the last level of the world before it has a star.
import { LEVELS_PER_WORLD, STARS_TO_ADVANCE, WORLDS } from './config';
import { store } from './store';

const KEY = 'levelStars';

function load(): Record<string, number> {
  try {
    const raw = store.get(KEY);
    if (raw) return JSON.parse(raw);
    // Older saves kept one result per world: give that result to all of the world's levels.
    const old = JSON.parse(store.get('worldStars') || '{}') as Record<string, number>;
    const all: Record<string, number> = {};
    for (const [w, n] of Object.entries(old)) for (let l = 1; l < LEVELS_PER_WORLD; l++) all[`${w}:${l}`] = n; // the boss is new: it was never beaten
    return all;
  } catch {
    return {};
  }
}

const key = (worldId: string, level: number) => `${worldId}:${level}`;

/** Stars of one level (level counts from 1). */
export function getStars(worldId: string, level: number): number {
  return load()[key(worldId, level)] ?? 0;
}

/** Keeps the best result only: a worse round never takes stars away. */
export function saveStars(worldId: string, level: number, stars: number) {
  const all = load();
  if (stars > (all[key(worldId, level)] ?? 0)) {
    all[key(worldId, level)] = stars;
    store.set(KEY, JSON.stringify(all));
  }
}

export function worldStars(worldId: string): number {
  let n = 0;
  for (let l = 1; l <= LEVELS_PER_WORLD; l++) n += getStars(worldId, l);
  return n;
}

export function totalStars(): number {
  return Object.values(load()).reduce((a, b) => a + b, 0);
}

/** Stars in this level or any later level of the same world, or in any later world: the child has clearly been past it. */
function playedBeyond(worldId: string, level: number): boolean {
  const wi = WORLDS.findIndex((w) => w.id === worldId);
  for (let j = wi; j < WORLDS.length; j++) {
    for (let l = j === wi ? level : 1; l <= LEVELS_PER_WORLD; l++) if (getStars(WORLDS[j].id, l) > 0) return true;
  }
  return false;
}

/**
 * A world opens once the world before it has enough stars and its boss is beaten (see advanceBlock). The first is always open.
 * Progress made before bosses existed still counts: a world the child already played in (or beyond) never closes again.
 */
export function isWorldUnlocked(worldId: string): boolean {
  const i = WORLDS.findIndex((w) => w.id === worldId);
  if (i <= 0) return true;
  return advanceBlock(WORLDS[i - 1].id) === undefined || playedBeyond(worldId, 1);
}

/**
 * Why the world after `worldId` is still closed, as a message for the child, or undefined when it is open.
 * It needs STARS_TO_ADVANCE stars in the world (all its levels, boss included: 1.5 per level) and the boss beaten.
 */
export function advanceBlock(worldId: string): string | undefined {
  const stars = worldStars(worldId);
  if (stars < STARS_TO_ADVANCE) {
    const have = stars === 0 ? 'עוד אין לכם כוכבים' : stars === 1 ? 'יש לכם כוכב אחד' : `יש לכם ${stars} כוכבים`;
    return `כדי לעבור לעולם הבא צריך לפחות ${STARS_TO_ADVANCE} כוכבים בעולם הזה. ${have}. שחקו שוב שלבים כדי לקבל יותר כוכבים!`;
  }
  if (getStars(worldId, LEVELS_PER_WORLD) < 1) return 'כדי לעבור לעולם הבא צריך גם לנצח את הבוס של העולם הזה.';
  return undefined;
}

/** A level opens once the one before it has a star (or the child has already played this level or a later one). */
export function isLevelUnlocked(worldId: string, level: number): boolean {
  if (!isWorldUnlocked(worldId)) return false;
  return level <= 1 || getStars(worldId, level - 1) >= 1 || playedBeyond(worldId, level);
}

/** The next level to play: the first open level without stars in a playable world, else the last open one. */
export function currentLevel(): { worldId: string; level: number } {
  let last = { worldId: WORLDS[0].id, level: 1 };
  for (const w of WORLDS) {
    if (!w.playable) break;
    for (let l = 1; l <= LEVELS_PER_WORLD; l++) {
      if (!isLevelUnlocked(w.id, l)) return last;
      last = { worldId: w.id, level: l };
      if (getStars(w.id, l) === 0 && !playedBeyond(w.id, l)) return last; // a skipped level in an old save is not "next"
    }
  }
  return last;
}
