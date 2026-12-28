import Phaser from 'phaser';
import { BALL, COLORS } from '../config';
import type { Choice } from '../math/exercises';
import { view } from '../view';

// A yellow answer ball with a number. Balls are reused (pooled) between exercises.
export class AnswerBall extends Phaser.GameObjects.Container {
  choice!: Choice;
  eaten = false;
  private shadow: Phaser.GameObjects.Arc;
  private ring: Phaser.GameObjects.Arc;
  private fill: Phaser.GameObjects.Arc;
  private label: Phaser.GameObjects.Text;
  private glowTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    const r = BALL.radius;
    this.shadow = scene.add.circle(5, 7, r, COLORS.orbShadow, 0.35);
    this.ring = scene.add.circle(0, 0, r, COLORS.orbRing);
    this.fill = scene.add.circle(0, 0, r - 7, COLORS.orb);
    this.label = scene.add
      .text(0, 2, '', {
        fontFamily: 'Rubik, sans-serif',
        fontSize: `${Math.round(r * 0.9)}px`,
        fontStyle: '800',
        color: '#33304A',
      })
      .setOrigin(0.5);
    this.add([this.shadow, this.ring, this.fill, this.label]);
    this.setDepth(5);
    scene.add.existing(this);
  }

  /** The shadow colour follows the ground the ball lies on (green is wrong on pink frosting). */
  setShadow(color: number) {
    this.shadow.setFillStyle(color, 0.35);
  }

  show(choice: Choice, x: number, y: number) {
    this.choice = choice;
    this.eaten = false;
    const text = choice.label ?? String(choice.value);
    this.label.setText(text);
    // Longer labels (2/4, 0.35) get a smaller font so they stay inside the ball.
    this.label.setFontSize(Math.round(BALL.radius * (text.length >= 4 ? 0.58 : text.length === 3 ? 0.72 : 0.9)));
    this.setPosition(x, y).setScale(0).setAlpha(1).setVisible(true).setActive(true);
    this.ring.setFillStyle(COLORS.orbRing);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 350, ease: 'Back.Out', delay: Phaser.Math.Between(0, 150) });
  }

  /** Right answer: pop and disappear. */
  pop() {
    this.eaten = true;
    this.stopGlow();
    this.ring.setFillStyle(COLORS.ok);
    this.scene.tweens.add({ targets: this, scale: 1.35, alpha: 0, duration: 260, onComplete: () => this.hide() });
  }

  /** Wrong answer: jump aside, stay on the board. */
  bounceAway(fromX: number, fromY: number, bounds: Phaser.Geom.Rectangle) {
    const a = Phaser.Math.Angle.Between(fromX, fromY, this.x, this.y);
    const r = BALL.radius + 16;
    const nx = Phaser.Math.Clamp(this.x + Math.cos(a) * 130, bounds.left + r, bounds.right - r);
    const ny = Phaser.Math.Clamp(this.y + Math.sin(a) * 130, bounds.top + view.safeTop, bounds.bottom - r);
    this.scene.tweens.add({ targets: this, x: nx, y: ny, duration: 380, ease: 'Cubic.Out' });
    this.scene.tweens.add({ targets: this, angle: { from: -12, to: 12 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.setAngle(0) });
  }

  /** Third mistake: the right ball pulses so the child can find it. */
  glow() {
    this.stopGlow();
    this.ring.setFillStyle(COLORS.ok);
    this.glowTween = this.scene.tweens.add({ targets: this, scale: 1.15, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private stopGlow() {
    this.glowTween?.stop();
    this.glowTween = undefined;
    this.setScale(1);
  }

  hide() {
    this.stopGlow();
    this.setVisible(false).setActive(false);
  }
}
