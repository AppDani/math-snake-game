// The part of the game the screen shows, in game units. It takes the shape of the browser's visible area
// (under the address bar), so the game fills every screen with no dark bars. The amount of world in view
// stays about the same (that of 1280×800), so balls and snakes keep a readable size on an upright phone too.
import { GAME_H, GAME_W } from './config';

const AREA = GAME_W * GAME_H;

/** `safeTop`: how far down balls must stay to be clear of the bars on top (measured in the game). */
export const view = { w: GAME_W, h: GAME_H, safeTop: 185 };

/** Reads the stage's size. Returns true when the view changed. */
export function measureView(): boolean {
  const stage = document.getElementById('stage')!;
  const aspect = Math.min(3, Math.max(0.35, stage.clientWidth / Math.max(1, stage.clientHeight)));
  const w = Math.round(Math.sqrt(AREA * aspect));
  const h = Math.round(Math.sqrt(AREA / aspect));
  if (w === view.w && h === view.h) return false;
  view.w = w;
  view.h = h;
  return true;
}

/** An HTML element's box in game units, for keeping balls and the title snake clear of the panels on top. */
export function boxOf(selector: string) {
  const stage = document.getElementById('stage')!.getBoundingClientRect();
  const r = document.querySelector(selector)!.getBoundingClientRect();
  const k = view.w / Math.max(1, stage.width);
  return { left: (r.left - stage.left) * k, right: (r.right - stage.left) * k, top: (r.top - stage.top) * k, bottom: (r.bottom - stage.top) * k };
}
