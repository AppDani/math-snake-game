import Phaser from 'phaser';
import { BOTS, type BotKind, type BotStyle } from '../config';
import { Snake } from './Snake';
import type { AnswerBall } from './AnswerBall';

// A bot competes for answer balls. It wanders, and now and then heads for a ball.
// It never chases the child and has no collisions: it only competes for the answers.
export class Bot {
  readonly snake: Snake;
  readonly style: BotStyle;
  /** The ball it is heading for, and the scene time (ms) when it starts going. */
  plan?: { ball: AnswerBall; at: number };
  private wander = new Phaser.Math.Vector2();
  private wanderLeft = 0;

  /** `tune` adjusts the bot for the level: faster or slower, more or less accurate, a shorter or longer head start. */
  constructor(scene: Phaser.Scene, kind: BotKind | BotStyle, x: number, y: number, tune = { speed: 1, accuracy: 0, delay: 1 }) {
    const base = typeof kind === 'string' ? BOTS[kind] : kind;
    this.style = {
      ...base,
      speedScale: base.speedScale * tune.speed,
      accuracy: Phaser.Math.Clamp(base.accuracy + tune.accuracy, 0.2, 0.97),
      delayMs: base.delayMs * tune.delay,
    };
    this.snake = new Snake(scene, x, y, this.style.body, this.style.belly, {
      look: this.style.look,
      segments: this.style.segments,
      speedScale: this.style.speedScale,
      scale: this.style.scale,
      accessory: this.style.accessory,
      accColor: this.style.accColor,
    });
    this.wander.set(x, y);
  }

  update(dt: number, nowMs: number, bounds: Phaser.Geom.Rectangle) {
    const p = this.plan;
    if (p && nowMs >= p.at && p.ball.active && !p.ball.eaten) {
      this.snake.update(p.ball.x, p.ball.y, dt, bounds);
      return;
    }
    this.wanderLeft -= dt;
    const close = Phaser.Math.Distance.Between(this.snake.x, this.snake.y, this.wander.x, this.wander.y) < 60;
    if (this.wanderLeft <= 0 || close) {
      this.wander.set(
        Phaser.Math.Between(bounds.left + 120, bounds.right - 120),
        Phaser.Math.Between(bounds.top + 120, bounds.bottom - 120),
      );
      this.wanderLeft = Phaser.Math.FloatBetween(2.5, 4.5);
    }
    this.snake.update(this.wander.x, this.wander.y, dt, bounds);
  }

  /** True once it has started going for its ball and the ball is in reach. */
  reaches(ball: AnswerBall, radius: number, nowMs: number): boolean {
    if (!this.plan || nowMs < this.plan.at || this.plan.ball !== ball) return false;
    const m = this.snake.mouth();
    return Phaser.Math.Distance.Between(m.x, m.y, ball.x, ball.y) < radius;
  }

  destroy() {
    this.snake.destroy();
  }
}
