import Phaser from 'phaser';
import { TILE_SCALE } from '../config';
import { Snake } from '../objects/Snake';
import { lookOf, type Look } from '../skins';
import { boxOf, view } from '../view';

// The home screen's backdrop: the garden, with the child's own snake swimming a loop in it.
// It is the same drawing code as in the game, so what the child picks is exactly what they play with.
export class TitleScene extends Phaser.Scene {
  private snake?: Snake;
  private look: Look = lookOf();
  private bounds = new Phaser.Geom.Rectangle();
  private loop = { x: 0, y: 0, rx: 0, ry: 0 };
  private still = false;

  constructor() {
    super('TitleScene');
  }

  init(data: { look?: Look }) {
    this.look = data.look ?? this.look;
    this.snake = undefined;
  }

  create() {
    this.bounds.setTo(0, 0, view.w, view.h);
    this.add.tileSprite(0, 0, view.w, view.h, 'tile-garden').setOrigin(0).setTileScale(TILE_SCALE);

    // The snake gets the space the panels leave free: under the title and beside the wardrobe on a wide
    // screen, between the title and the wardrobe on an upright one.
    const upright = view.h > view.w;
    const title = boxOf('.home-title');
    const wardrobe = boxOf('.wardrobe');
    const free = upright
      ? { left: 0, right: view.w, top: title.bottom, bottom: wardrobe.top }
      : { left: wardrobe.right, right: view.w, top: title.bottom, bottom: boxOf('.home-play').top };
    const scale = Phaser.Math.Clamp((free.bottom - free.top) / 170, 1.3, 2.1);
    this.loop = {
      x: (free.left + free.right) / 2,
      y: (free.top + free.bottom) / 2,
      rx: Phaser.Math.Clamp((free.right - free.left) / 2 - 30 * scale, 90, 215),
      ry: Phaser.Math.Clamp((free.bottom - free.top) / 2 - 28 * scale, 50, 115),
    };

    this.snake = new Snake(this, this.loop.x - this.loop.rx, this.loop.y, this.look.body, this.look.belly, { scale, segments: Math.round(15 * scale), speedScale: 0.55 });
    this.snake.wear(this.look);
    for (let i = 0; i < 240; i++) this.swim(1 / 30); // start already curled into the loop
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const restart = () => this.scene.restart({ look: this.look });
    this.game.events.on('view-changed', restart);
    this.events.once('shutdown', () => this.game.events.off('view-changed', restart));
  }

  /** Try something on. Safe to call before the scene has finished starting. */
  setLook(look: Look) {
    this.look = look;
    this.snake?.wear(look);
    this.snake?.redraw();
  }

  update(_time: number, deltaMs: number) {
    if (!this.still) this.swim(Math.min(deltaMs, 50) / 1000);
  }

  private swim(dt: number) {
    const s = this.snake;
    if (!s) return;
    const L = this.loop;
    // Aim a bit further along the loop than where the head is now.
    const t = Math.atan2((s.y - L.y) / L.ry, (s.x - L.x) / L.rx) + 0.85;
    s.update(L.x + Math.cos(t) * L.rx, L.y + Math.sin(t) * L.ry, dt, this.bounds);
  }
}
