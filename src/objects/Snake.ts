import Phaser from 'phaser';
import { BOOST, COLORS, SNAKE } from '../config';

// Slither-style snake.
// The head turns gradually toward a target (limited turn rate) and moves forward.
// The body follows the exact path the head took (a trail of points spaced evenly),
// and is drawn as overlapping circles, which gives a smooth round tube with no corners.
export type Accessory = 'crown' | 'hat' | 'hardhat' | 'leaves' | 'helmet' | 'antenna' | 'donut';
export type Pattern = 'stripes' | 'dots' | 'rainbow';
const RAINBOW = [0xc6847e, 0xccae72, 0x7e9672, 0x728ca2, 0x8a7ea2];

export class Snake {
  x: number;
  y: number;
  angle = 0;
  segments = SNAKE.startSegments;
  /** 1 for the child; bots are slower. */
  speedScale = 1;
  /** Bot looks: half-closed eyes (Nahshush), glasses (Daykan), speed stripes behind (Zriza). */
  private look?: 'sleepy' | 'glasses' | 'speed';
  /** Boss extras: a bigger body and something on the head. */
  private scale = 1;
  private accessory?: Accessory;
  private accColor = 0xe9b949;
  private pattern?: Pattern;

  private trail: Phaser.Math.Vector2[] = [];
  private readonly spacing = 4; // px between stored trail points
  private belly: Phaser.GameObjects.Graphics;
  private body: Phaser.GameObjects.Graphics;
  private face: Phaser.GameObjects.Graphics;
  private shakeTime = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    public bodyColor: number,
    public bellyColor: number,
    opts: { look?: 'sleepy' | 'glasses' | 'speed'; segments?: number; speedScale?: number; scale?: number; accessory?: Accessory; accColor?: number } = {},
  ) {
    this.x = x;
    this.y = y;
    this.look = opts.look;
    this.segments = opts.segments ?? SNAKE.startSegments;
    this.speedScale = opts.speedScale ?? 1;
    this.scale = opts.scale ?? 1;
    this.accessory = opts.accessory;
    if (opts.accColor !== undefined) this.accColor = opts.accColor;
    this.belly = scene.add.graphics().setDepth(10);
    this.body = scene.add.graphics().setDepth(11);
    this.face = scene.add.graphics().setDepth(12);
    // Pre-fill the trail behind the head so the snake starts at full length.
    const need = this.bodyLength() / this.spacing + 2;
    for (let i = 0; i < need; i++) this.trail.push(new Phaser.Math.Vector2(x - i * this.spacing, y));
  }

  bodyLength() {
    return this.segments * SNAKE.segmentLength;
  }

  grow(n = 1) {
    this.segments += n;
  }

  shrink(n = 1) {
    this.segments = Math.max(SNAKE.minSegments, this.segments - n);
  }

  shake(ms = 450) {
    this.shakeTime = ms;
  }

  /** Move toward (tx, ty). `dt` is in seconds. */
  update(tx: number, ty: number, dt: number, bounds: Phaser.Geom.Rectangle, steer = 0, boost = false) {
    // 1. Turn toward the target, by at most turnRate * dt.
    const dist = Phaser.Math.Distance.Between(this.x, this.y, tx, ty);
    if (steer !== 0) {
      this.angle += steer * SNAKE.turnRate * 1.6 * dt; // keyboard: turn left/right
    } else if (dist > this.r) {
      const want = Phaser.Math.Angle.Between(this.x, this.y, tx, ty);
      this.angle = Phaser.Math.Angle.RotateTo(this.angle, want, SNAKE.turnRate * dt);
    }

    // 2. Slow down when the target is close, so wide turns can still reach it.
    const factor = Phaser.Math.Clamp(dist / SNAKE.slowNearPointer, SNAKE.minSpeedFactor, 1);
    const speed = SNAKE.speed * (steer !== 0 ? 1 : factor) * (boost ? BOOST.speedFactor : 1) * this.speedScale;

    // 3. Move forward.
    this.x += Math.cos(this.angle) * speed * dt;
    this.y += Math.sin(this.angle) * speed * dt;

    // 4. Soft walls: bounce back in, never game over.
    const r = this.r;
    if (this.x < bounds.left + r || this.x > bounds.right - r) {
      this.x = Phaser.Math.Clamp(this.x, bounds.left + r, bounds.right - r);
      this.angle = Math.PI - this.angle;
    }
    if (this.y < bounds.top + r || this.y > bounds.bottom - r) {
      this.y = Phaser.Math.Clamp(this.y, bounds.top + r, bounds.bottom - r);
      this.angle = -this.angle;
    }

    // 5. Record the path: add a point every `spacing` px.
    // Step from the newest trail point toward the head. The anchor must move with each new point,
    // otherwise a jump longer than ~16px never converges and the loop runs forever.
    let last = this.trail[0];
    let d = Phaser.Math.Distance.Between(last.x, last.y, this.x, this.y);
    let guard = 0;
    while (d >= this.spacing && guard++ < 400) {
      const t = this.spacing / d;
      last = new Phaser.Math.Vector2(last.x + (this.x - last.x) * t, last.y + (this.y - last.y) * t);
      this.trail.unshift(last);
      d = Phaser.Math.Distance.Between(last.x, last.y, this.x, this.y);
    }
    const keep = Math.ceil(this.bodyLength() / this.spacing) + 2;
    if (this.trail.length > keep) this.trail.length = keep;

    if (this.shakeTime > 0) this.shakeTime -= dt * 1000;
    this.draw();
  }

  /** Body half-thickness: bigger for bosses. */
  private get r() {
    return SNAKE.radius * this.scale;
  }

  private draw() {
    const r = this.r;
    const bellyOffset = SNAKE.bellyOffset * this.scale;
    const sx = this.shakeTime > 0 ? Math.sin(this.shakeTime / 22) * 5 : 0;
    const pts = this.trail;
    const n = Math.min(pts.length, Math.ceil(this.bodyLength() / this.spacing));

    this.belly.clear();
    this.body.clear();
    // Tail to head so the head ends on top. Tail tapers slightly over the last 15%.
    for (let i = n - 1; i >= 0; i -= 2) {
      const p = pts[i];
      const tailT = i / n;
      const rr = tailT > 0.85 ? r * (1 - (tailT - 0.85) * 2.2) : r;
      // Patterns are bands counted from the head, so they travel with the snake.
      const band = Math.floor((i * this.spacing) / (22 * this.scale));
      let fill = this.bodyColor;
      if (this.pattern === 'stripes' && band % 2) fill = this.bellyColor;
      if (this.pattern === 'rainbow') fill = RAINBOW[band % RAINBOW.length];
      this.belly.fillStyle(this.bellyColor, 1);
      this.body.fillStyle(fill, 1);
      this.belly.fillCircle(p.x + sx, p.y + bellyOffset, rr);
      this.body.fillCircle(p.x + sx, p.y, rr);
    }
    if (this.pattern === 'dots') {
      const step = Math.max(1, Math.round((24 * this.scale) / this.spacing));
      this.body.fillStyle(this.bellyColor, 1);
      for (let i = step; i < n * 0.9; i += step) this.body.fillCircle(pts[i].x + sx, pts[i].y, r * 0.3);
    }
    this.belly.fillStyle(this.bellyColor, 1);
    this.body.fillStyle(this.bodyColor, 1);

    // Speed stripes behind the tail (Zriza): short lines pointing away from the body.
    if (this.look === 'speed' && n > 8) {
      const tail = pts[n - 1];
      const prev = pts[Math.max(0, n - 9)];
      const ang = Math.atan2(tail.y - prev.y, tail.x - prev.x);
      this.belly.lineStyle(r * 0.16, this.bodyColor, 0.55);
      for (const off of [-0.55, 0, 0.55]) {
        const ox = tail.x - Math.sin(ang) * off * r + sx;
        const oy = tail.y + Math.cos(ang) * off * r;
        const len = r * (off === 0 ? 2.2 : 1.5);
        this.belly.lineBetween(ox + Math.cos(ang) * r * 0.5, oy + Math.sin(ang) * r * 0.5, ox + Math.cos(ang) * (r * 0.5 + len), oy + Math.sin(ang) * (r * 0.5 + len));
      }
    }

    // Head: slightly wider ellipse, drawn in the head's own rotated frame.
    const hx = this.x + sx;
    const hy = this.y;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const at = (fx: number, fy: number) => ({ x: hx + fx * c - fy * s, y: hy + fx * s + fy * c });

    const ellipse = (g: Phaser.GameObjects.Graphics, oy: number) => {
      const poly: Phaser.Math.Vector2[] = [];
      for (let k = 0; k < 24; k++) {
        const t = (k / 24) * Math.PI * 2;
        const p = at(r * 0.25 + Math.cos(t) * r * 1.3, Math.sin(t) * r * 1.18);
        poly.push(new Phaser.Math.Vector2(p.x, p.y + oy));
      }
      g.fillPoints(poly, true);
    };
    ellipse(this.belly, bellyOffset);
    ellipse(this.body, 0);

    // Face: dot eyes with a highlight, pink cheeks, small smile.
    const f = this.face;
    f.clear();
    for (const side of [1, -1]) {
      const ch = at(r * 0.15, side * r * 0.85);
      f.fillStyle(COLORS.cheek, 0.85).fillCircle(ch.x, ch.y, r * 0.17);
      if (this.look === 'sleepy') {
        // Half-closed eye: a flat sleepy ellipse instead of a round dot.
        const eye: Phaser.Math.Vector2[] = [];
        for (let k = 0; k < 14; k++) {
          const t = (k / 14) * Math.PI * 2;
          const p = at(r * 0.55 + Math.cos(t) * r * 0.1, side * r * 0.5 + Math.sin(t) * r * 0.22);
          eye.push(new Phaser.Math.Vector2(p.x, p.y));
        }
        f.fillStyle(COLORS.ink, 1).fillPoints(eye, true);
        continue;
      }
      const e = at(r * 0.55, side * r * 0.5);
      f.fillStyle(COLORS.ink, 1).fillCircle(e.x, e.y, r * 0.2);
      const h = at(r * 0.62, side * r * 0.5 - r * 0.07);
      f.fillStyle(0xffffff, 1).fillCircle(h.x, h.y, r * 0.07);
    }
    if (this.look === 'glasses') {
      f.lineStyle(r * 0.09, COLORS.ink, 1);
      for (const side of [1, -1]) {
        const e = at(r * 0.55, side * r * 0.5);
        f.strokeCircle(e.x, e.y, r * 0.33);
      }
      const l = at(r * 0.55, -r * 0.17);
      const rr = at(r * 0.55, r * 0.17);
      f.lineBetween(l.x, l.y, rr.x, rr.y);
    }
    const m0 = at(r * 1.05, -r * 0.2);
    const m1 = at(r * 1.22, 0);
    const m2 = at(r * 1.05, r * 0.2);
    f.lineStyle(r * 0.09, COLORS.ink, 1);
    const smile = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(m0.x, m0.y),
      new Phaser.Math.Vector2(m1.x, m1.y),
      new Phaser.Math.Vector2(m2.x, m2.y),
    );
    smile.draw(f, 8);
    this.drawAccessory(f, at, r);
  }

  /** What a boss wears on its head, seen from above. Sits behind the eyes so the face stays visible. */
  private drawAccessory(f: Phaser.GameObjects.Graphics, at: (fx: number, fy: number) => { x: number; y: number }, r: number) {
    const col = this.accColor;
    const poly = (pts: { x: number; y: number }[], fill: number, alpha = 1) =>
      f.fillStyle(fill, alpha).fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
    const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: number, alpha = 1) => {
      const pts: { x: number; y: number }[] = [];
      for (let k = 0; k < 24; k++) {
        const t = (k / 24) * Math.PI * 2;
        pts.push(at(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry));
      }
      poly(pts, fill, alpha);
    };
    switch (this.accessory) {
      case 'crown': {
        // A gold star of points around a ring, with a red jewel.
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const p1 = at(-r * 0.5 + Math.cos(a - 0.4) * r * 0.4, Math.sin(a - 0.4) * r * 0.4);
          const p2 = at(-r * 0.5 + Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
          const p3 = at(-r * 0.5 + Math.cos(a + 0.4) * r * 0.4, Math.sin(a + 0.4) * r * 0.4);
          f.fillStyle(col, 1).fillTriangle(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        }
        ellipse(-r * 0.5, 0, r * 0.45, r * 0.45, col);
        ellipse(-r * 0.5, 0, r * 0.18, r * 0.18, 0xd85a72);
        break;
      }
      case 'hat': // captain's cap: dark crown, pale band, gold button
        ellipse(-r * 0.35, 0, r * 0.8, r * 0.95, col);
        ellipse(-r * 0.05, 0, r * 0.22, r * 0.7, 0xf6efe4);
        ellipse(-r * 0.4, 0, r * 0.16, r * 0.16, 0xe9b949);
        break;
      case 'hardhat': { // orange hard hat with a pale stripe along the head
        ellipse(-r * 0.4, 0, r * 0.85, r * 0.85, col);
        const a = at(-r * 1.15, 0), b = at(r * 0.3, 0);
        f.lineStyle(r * 0.2, 0xfff1d0, 1).lineBetween(a.x, a.y, b.x, b.y);
        break;
      }
      case 'leaves': // three leaves fanned out behind the head
        for (const ang of [-0.8, 0, 0.8]) {
          const pts: { x: number; y: number }[] = [];
          for (let k = 0; k <= 10; k++) {
            const u = k / 10, w = Math.sin(Math.PI * u) * r * 0.32;
            const along = u * r * 1.25;
            pts.push(at(-r * 0.2 - Math.cos(ang) * along + Math.sin(ang) * w, -Math.sin(ang) * along - Math.cos(ang) * w));
          }
          for (let k = 10; k >= 0; k--) {
            const u = k / 10, w = Math.sin(Math.PI * u) * r * 0.32;
            const along = u * r * 1.25;
            pts.push(at(-r * 0.2 - Math.cos(ang) * along - Math.sin(ang) * w, -Math.sin(ang) * along + Math.cos(ang) * w));
          }
          poly(pts, col);
        }
        break;
      case 'helmet': { // a clear space helmet: faint blue glass, a rim and a shine
        ellipse(r * 0.15, 0, r * 1.45, r * 1.35, 0xcfe8f5, 0.35);
        const c = at(r * 0.15, 0);
        f.lineStyle(r * 0.14, col, 1).strokeCircle(c.x, c.y, r * 1.4);
        ellipse(-r * 0.3, -r * 0.8, r * 0.22, r * 0.12, 0xffffff, 0.7);
        break;
      }
      case 'donut': { // a frosted donut worn like a crown: dough ring, frosting (accColor), sprinkles; the head shows through the hole
        const cx = -r * 0.45;
        ellipse(cx, 0, r * 0.8, r * 0.8, 0xe0ae7e);         // dough
        ellipse(cx, 0, r * 0.68, r * 0.68, col);            // frosting
        ellipse(cx, 0, r * 0.3, r * 0.3, 0xe0ae7e);         // inner dough edge
        ellipse(cx, 0, r * 0.22, r * 0.22, this.bodyColor); // the hole
        const sprinkles = [0xfff8ee, 0xa8d6c2, 0xb3d2ea, 0xc9b9e2];
        for (let k = 0; k < 9; k++) {
          const t = (k / 9) * Math.PI * 2 + 0.3, d = r * (k % 2 ? 0.52 : 0.42), q = t + 1.2 + k;
          const a = at(cx + Math.cos(t) * d, Math.sin(t) * d);
          const b = at(cx + Math.cos(t) * d + Math.cos(q) * r * 0.14, Math.sin(t) * d + Math.sin(q) * r * 0.14);
          f.lineStyle(r * 0.08, sprinkles[k % 4], 1).lineBetween(a.x, a.y, b.x, b.y);
        }
        break;
      }
      case 'antenna':
        for (const side of [1, -1]) {
          const a = at(r * 0.25, side * r * 0.35), b = at(r * 1.0, side * r * 1.15);
          f.lineStyle(r * 0.1, col, 1).lineBetween(a.x, a.y, b.x, b.y);
          f.fillStyle(col, 1).fillCircle(b.x, b.y, r * 0.2);
        }
        break;
    }
  }

  /** Point at the front of the mouth, used for eating. */
  mouth() {
    return { x: this.x + Math.cos(this.angle) * this.r, y: this.y + Math.sin(this.angle) * this.r };
  }

  /** Changes colours, pattern and hat. Shows from the next draw. */
  wear(look: { body: number; belly: number; pattern?: Pattern; accessory?: Accessory; accColor?: number }) {
    this.bodyColor = look.body;
    this.bellyColor = look.belly;
    this.pattern = look.pattern;
    this.accessory = look.accessory;
    if (look.accColor !== undefined) this.accColor = look.accColor;
  }

  /** Draws again without moving (for a snake that is standing still). */
  redraw() {
    this.draw();
  }

  destroy() {
    this.belly.destroy();
    this.body.destroy();
    this.face.destroy();
  }
}
