// All the numbers worth tweaking live here.

import type { SortKind, Topic } from './math/exercises';
import type { Accessory } from './objects/Snake';

export const GAME_W = 1280;
export const GAME_H = 800;

export const SNAKE = {
  radius: 20,           // body half-thickness in px
  speed: 320,           // px per second at full speed
  turnRate: 2.4,        // radians per second: turning radius ~ speed/turnRate (~130px)
  slowNearPointer: 200, // closer than this to the finger -> slow down so it can turn in
  minSpeedFactor: 0.4,
  segmentLength: 14,    // px of body per segment
  startSegments: 8,
  minSegments: 4,
  bellyOffset: 6,       // how far the lighter belly peeks out below the body
};

// Boost button: speeds the snake up for a few seconds and costs one segment.
export const BOOST = {
  speedFactor: 1.8,
  durationMs: 2500,
  cooldownMs: 3500,
};

// Background tiles are 1024px; this scales them on screen. Bigger = fewer repeats = a calmer background.
export const TILE_SCALE = 0.75;

export const BALL = {
  radius: 44,
  count: 5,             // pool size: the most balls a level uses (see LEVEL_TUNING)
  minDistFromHead: 170,
  minDistBetween: 130,
};

/** Every world has 3 levels and then a boss (level 4) on the map, between it and the next world. Each is harder than the one before. */
export const LEVELS_PER_WORLD = 4;
export const BOSS_LEVEL = LEVELS_PER_WORLD;
/**
 * Stars needed in a world before the next one opens: 1.5 per level on average, rounded down.
 * So 1 star in every level is never enough: 3 levels need 4 stars, 4 levels (3 + the boss) need 6.
 * The boss must also be beaten.
 */
export const starsToAdvance = (levels: number) => Math.floor(levels * 1.5);
export const STARS_TO_ADVANCE = starsToAdvance(LEVELS_PER_WORLD);

/**
 * What changes from level to level, on top of the world's own settings (topic, size, bots).
 * The arithmetic itself also gets harder inside some topics (see `level` in exercises.ts).
 */
export interface LevelTuning {
  balls: 3 | 4 | 5;     // 1 right answer + distractors
  exercises: number;    // exercises in the round
  sorting: boolean;     // the world's sorting rounds (every third exercise) start from this level
  spread: number;       // multiplies the world's `spread`: how many balls hide outside the screen
  ballDist: number;     // balls appear at least this far from the head (px)
  botCount: number;     // how many of the world's bots join (they come in the order listed)
  botSpeed: number;     // multiplies each bot's speed
  botAccuracy: number;  // added to each bot's accuracy
  botDelay: number;     // multiplies the head start the child gets
}
export const LEVEL_TUNING: [LevelTuning, LevelTuning, LevelTuning, LevelTuning] = [
  // 1: fewer balls, all close by, one slow bot at most, no sorting yet
  { balls: 3, exercises: 6, sorting: false, spread: 0, ballDist: 150, botCount: 1, botSpeed: 0.8, botAccuracy: -0.1, botDelay: 1.3 },
  // 2: the world as designed
  { balls: 4, exercises: 8, sorting: true, spread: 0.6, ballDist: 170, botCount: 9, botSpeed: 1, botAccuracy: 0, botDelay: 1 },
  // 3: more distractors, balls further away, quicker and sharper bots
  { balls: 5, exercises: 10, sorting: true, spread: 1, ballDist: 240, botCount: 9, botSpeed: 1.15, botAccuracy: 0.1, botDelay: 0.8 },
  // 4: the boss. The longest round, every ball far away, all the world's bots and sharper than ever.
  //    The arithmetic stays at level 3 difficulty; the challenge is the chase.
  { balls: 5, exercises: 12, sorting: true, spread: 1, ballDist: 260, botCount: 9, botSpeed: 1.3, botAccuracy: 0.15, botDelay: 0.65 },
];

// World map: positions are px in the 1280x800 map design (top-left of a 180px-wide node).
// `playable` is false until the world's content is built.
export type BotKind = 'nahshush' | 'zriza' | 'daykan';

/** How a playable world behaves. World size is in px; 1280x800 is one screen. */
export interface WorldPlay {
  tile: string;            // texture key; file is assets/tiles/<key>_tile.webp
  w: number;
  h: number;
  topic: Topic;            // the arithmetic of this world
  sort: SortKind | null;   // sorting rounds (every third exercise), or none
  bots: BotKind[];         // bots that compete for the answers (unless calm mode is on)
  spread: number;          // 0..1: share of answer balls placed anywhere in the world, not on screen
  arrows: boolean;         // edge-of-screen arrows toward balls you can't see
  minimap: boolean;        // small map in the corner
  planets?: boolean;       // space landmarks with facts from Prof. Turtle
  ballShadow?: number;     // colour of the answer balls' shadow on this ground (default COLORS.orbShadow)
}

export interface World {
  id: string;
  name: string;
  color: number | string;
  x: number;
  y: number;
  playable: boolean;
  play?: WorldPlay;
  label?: string; // text instead of a number (bonus world)
  bonus?: boolean; // the bonus world: on the map its disc is a gift (ribbon and bow) until it opens
}

// The bots. They only compete for answers: they never chase the child and never collide.
export interface BotStyle {
  name: string;
  fem: boolean;         // for Hebrew verb forms in messages
  body: number;
  belly: number;
  speedScale: number;   // of the child's speed
  accuracy: number;     // chance it heads for the right ball (bots make mistakes too)
  delayMs: number;      // head start the child gets on every exercise
  cooldownMs: number;   // pause after it eats something before it picks a new target
  segments: number;
  look?: 'sleepy' | 'glasses' | 'speed';
  scale?: number;        // bosses are bigger
  accessory?: Accessory; // and wear something on the head
  accColor?: number;
}
export const BOTS: Record<BotKind, BotStyle> = {
  // Curious and funny, wanders at random. Slow.
  nahshush: { name: 'נחשוש', fem: false, body: 0x7e4e66, belly: 0xb08498, speedScale: 0.42, accuracy: 0.5, delayMs: 3500, cooldownMs: 3000, segments: 7, look: 'sleepy' },
  // Very fast but often wrong: speed alone is not enough.
  zriza: { name: 'זריזה', fem: true, body: 0xd85a72, belly: 0xf494a2, speedScale: 0.9, accuracy: 0.4, delayMs: 3000, cooldownMs: 2500, segments: 7, look: 'speed' },
  // Slow but almost always right: thinking wins.
  daykan: { name: 'דייקן', fem: false, body: 0x727e8a, belly: 0xa2aeba, speedScale: 0.5, accuracy: 0.92, delayMs: 3500, cooldownMs: 3000, segments: 7, look: 'glasses' },
};

// The bosses: one per world, only in the boss level. A big snake with its own colours and head gear.
// Like the bots they only compete for answers. They are tuned a little weaker than they look, so they can be beaten.
const boss = (name: string, fem: boolean, body: number, belly: number, accessory: Accessory, accColor: number): BotStyle => ({
  name, fem, body, belly, accessory, accColor, scale: 1.6,
  speedScale: 0.55, accuracy: 0.7, delayMs: 2600, cooldownMs: 2200, segments: 16,
});
export const BOSSES: Record<string, BotStyle> = {
  garden: boss('מלך הפירות', false, 0xb8605a, 0xe0a09a, 'crown', 0xe9b949),
  river: boss('קפטן הנהר', false, 0x4f7fa0, 0x9cc3d6, 'hat', 0x34506b),
  city: boss('מנהל העבודה', false, 0xc98b3e, 0xf0c890, 'hardhat', 0xf2a33a),
  jungle: boss('מלכת הג׳ונגל', true, 0x4e7f5a, 0x9cc49a, 'leaves', 0x7fb069),
  sea: boss('מלכת האלמוגים', true, 0x3f7fa6, 0xf6a6ae, 'leaves', 0xf08a9a),
  space: boss('האסטרונאוט', false, 0x6b5fa0, 0xb4a8d6, 'helmet', 0xe9b949),
  decimals: boss('נסיכת השוקולד', true, 0x7b5a49, 0xbfe3cf, 'donut', 0xe98fa6),
};

const SCREEN = { w: GAME_W, h: GAME_H };
export const WORLDS: World[] = [
  { id: 'garden', name: 'גן הפירות', color: '#6F9A4E', x: 990, y: 544, playable: true,
    play: { tile: 'garden', w: SCREEN.w, h: SCREEN.h, topic: 'plus20', sort: null, bots: [], spread: 0, arrows: false, minimap: false } },
  { id: 'river', name: 'הנהר', color: '#4F8FB8', x: 770, y: 406, playable: true,
    play: { tile: 'river', w: SCREEN.w * 2, h: SCREEN.h * 2, topic: 'addsub20', sort: 'parity', bots: ['nahshush'], spread: 0, arrows: false, minimap: false } },
  { id: 'city', name: 'העיר', color: '#C98B5E', x: 530, y: 534, playable: true,
    play: { tile: 'city', w: SCREEN.w * 2, h: SCREEN.h * 2, topic: 'times', sort: 'multiples', bots: ['zriza'], spread: 0.3, arrows: true, minimap: false } },
  { id: 'jungle', name: 'הג׳ונגל', color: '#4E8F6A', x: 310, y: 394, playable: true,
    play: { tile: 'jungle', w: SCREEN.w * 3, h: SCREEN.h * 3, topic: 'division', sort: 'multiples', bots: ['nahshush', 'zriza'], spread: 0.4, arrows: true, minimap: false } },
  { id: 'sea', name: 'מתחת לים', color: '#3F7FA6', x: 500, y: 234, playable: true,
    play: { tile: 'sea', w: SCREEN.w * 3, h: SCREEN.h * 3, topic: 'fractions', sort: 'half', bots: ['nahshush', 'zriza', 'daykan'], spread: 1, arrows: true, minimap: true } },
  { id: 'space', name: 'החלל', color: '#6B5FA0', x: 760, y: 154, playable: true,
    play: { tile: 'space', w: SCREEN.w * 4, h: SCREEN.h * 4, topic: 'mixed', sort: 'greater', bots: ['zriza', 'daykan', 'nahshush'], spread: 0.6, arrows: true, minimap: true, planets: true } },
  { id: 'decimals', name: 'ארץ הממתקים', color: '#A85A7A', x: 1010, y: 244, playable: true, label: '0.5', bonus: true,
    play: { tile: 'candy', w: SCREEN.w * 2, h: SCREEN.h * 2, topic: 'decimals', sort: null, bots: ['daykan', 'zriza'], spread: 0.3, arrows: true, minimap: false, ballShadow: 0x8c5f63 } },
];

// Snake colours: [body, belly]
export const SNAKE_COLORS: Record<string, { body: number; belly: number; name: string }> = {
  sage: { body: 0x7e9672, belly: 0xb0bc94, name: 'מרווה' },
  teal: { body: 0x6e968a, belly: 0x8abaa2, name: 'טורקיז' },
  sky: { body: 0x728ca2, belly: 0x96c6c6, name: 'שמיים' },
  lavender: { body: 0x8a7ea2, belly: 0xa8a8cc, name: 'לבנדר' },
  coral: { body: 0xc6847e, belly: 0xf6a6ae, name: 'אלמוג' },
  sun: { body: 0xccae72, belly: 0xf0c890, name: 'שמש' },
};

export const COLORS = {
  ink: 0x3a2f33,
  cheek: 0xee9a9a,
  orb: 0xf2c14e,
  orbRing: 0xd99a2b,
  orbShadow: 0x4e7a35,
  ok: 0x4f8a3e,
};
