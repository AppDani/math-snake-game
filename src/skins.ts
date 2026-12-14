// The snake's wardrobe: what can be bought with stars, what the child owns and what it is wearing.
// Buying never takes stars away from the levels (worlds stay open): the shop balance is
// all the stars ever earned, minus the prices of the things already owned.
import { SNAKE_COLORS } from './config';
import type { Accessory, Pattern } from './objects/Snake';
import { totalStars } from './progress';
import { store } from './store';

export type Slot = 'pattern' | 'hat';

export interface ShopItem {
  id: string;
  slot: Slot;
  name: string;
  price: number;
  pattern?: Pattern;
  accessory?: Accessory;
  accColor?: number;
}

/** 77 stars in all, a little under the 84 there are to earn. */
export const SHOP: ShopItem[] = [
  { id: 'stripes', slot: 'pattern', name: 'פסים', price: 4, pattern: 'stripes' },
  { id: 'dots', slot: 'pattern', name: 'נקודות', price: 7, pattern: 'dots' },
  { id: 'rainbow', slot: 'pattern', name: 'קשת', price: 18, pattern: 'rainbow' },
  { id: 'leaves', slot: 'hat', name: 'עלים', price: 5, accessory: 'leaves', accColor: 0x4f7a45 },
  { id: 'captain', slot: 'hat', name: 'כובע קפטן', price: 9, accessory: 'hat', accColor: 0x45577a },
  { id: 'crown', slot: 'hat', name: 'כתר', price: 14, accessory: 'crown', accColor: 0xe9b949 },
  { id: 'helmet', slot: 'hat', name: 'קסדת חלל', price: 20, accessory: 'helmet', accColor: 0x7fa8c4 },
];

export interface Wardrobe {
  owned: string[];
  pattern?: string;
  hat?: string;
}

/** Everything needed to draw the child's snake. */
export interface Look {
  body: number;
  belly: number;
  pattern?: Pattern;
  accessory?: Accessory;
  accColor?: number;
}

const KEY = 'skins';

export function wardrobe(): Wardrobe {
  try {
    const raw = JSON.parse(store.get(KEY) || '{}') as Partial<Wardrobe>;
    return { owned: raw.owned ?? [], pattern: raw.pattern, hat: raw.hat };
  } catch {
    return { owned: [] };
  }
}

const save = (w: Wardrobe) => store.set(KEY, JSON.stringify(w));

export const findItem = (id?: string) => SHOP.find((i) => i.id === id);

/** Stars left to spend. */
export function balance(): number {
  const spent = wardrobe().owned.reduce((n, id) => n + (findItem(id)?.price ?? 0), 0);
  return Math.max(0, totalStars() - spent);
}

/** Buys and puts on. Returns false if there are not enough stars. */
export function buy(item: ShopItem): boolean {
  const w = wardrobe();
  if (!w.owned.includes(item.id)) {
    if (balance() < item.price) return false;
    w.owned.push(item.id);
  }
  w[item.slot] = item.id;
  save(w);
  return true;
}

/** Puts on an owned item, or takes the slot's item off (no id). */
export function wear(slot: Slot, id?: string) {
  const w = wardrobe();
  if (id && !w.owned.includes(id)) return;
  w[slot] = id;
  save(w);
}

export function savedColor(): string {
  const c = store.get('snakeColor') || 'sage';
  return SNAKE_COLORS[c] ? c : 'sage';
}

export const saveColor = (key: string) => store.set('snakeColor', key);

/** The look for a colour plus the given (or worn) pattern and hat. */
export function lookOf(colorKey = savedColor(), pattern = wardrobe().pattern, hat = wardrobe().hat): Look {
  const c = SNAKE_COLORS[colorKey] ?? SNAKE_COLORS.sage;
  const h = findItem(hat);
  return { body: c.body, belly: c.belly, pattern: findItem(pattern)?.pattern, accessory: h?.accessory, accColor: h?.accColor };
}
