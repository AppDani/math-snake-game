import Phaser from 'phaser';
import { BALL, BOOST, BOSS_LEVEL, BOSSES, TILE_SCALE, COLORS, GAME_H, GAME_W, LEVEL_TUNING, LEVELS_PER_WORLD, SNAKE, SNAKE_COLORS, WORLDS, type LevelTuning, type World } from '../config';
import { AnswerBall } from '../objects/AnswerBall';
import { Bot } from '../objects/Bot';
import { Snake } from '../objects/Snake';
import { makeExercise, reshuffle, type Exercise, type Mistake } from '../math/exercises';
import * as hud from '../ui/hud';
import { showHome } from '../ui/home';
import { lookOf } from '../skins';
import { boxOf, view } from '../view';
import type { TitleScene } from './TitleScene';
import { advanceBlock, isLevelUnlocked, saveStars } from '../progress';
import { recordExercise, recordMistake, recordRound } from '../stats';
import { store } from '../store';

// One scene plays every world. A world decides its size (one screen, or several with a following
// camera), its exercise range, whether there are sorting rounds, and whether a slow bot competes.
/** Prof. Turtle's welcome in Land of Sweets (level 1). Has no recorded clip yet: the browser voice reads it. */
const WELCOME_DECIMALS = 'ברוכים הבאים לארץ הממתקים! בטבלת שוקולד יש 10 קוביות, וכל קובייה היא 0.1';

export class GameScene extends Phaser.Scene {
  private snake?: Snake;
  private bots: Bot[] = [];
  /** Which of the world's 3 levels is being played (1..3), and how that level is tuned. */
  private levelNo = 1;
  private get tuning(): LevelTuning {
    return LEVEL_TUNING[this.levelNo - 1];
  }
  /** Edge arrows and the minimap, drawn in screen coordinates. */
  private overlay?: Phaser.GameObjects.Graphics;
  /** Space landmarks: planets with a short fact from Prof. Turtle when you pass them. */
  private planetGfx?: Phaser.GameObjects.Graphics;
  private planets: { x: number; y: number; r: number; fact: string; shown: boolean }[] = [];
  private balls: AnswerBall[] = [];
  private world: World = WORLDS[0];
  private bg?: Phaser.GameObjects.TileSprite;
  private bounds = new Phaser.Geom.Rectangle(0, 0, view.w, view.h);
  /** Where the finger/mouse is on the *screen*. The world target follows the camera. */
  private pointer = new Phaser.Math.Vector2(view.w / 2, view.h / 2 + 60);
  private target = new Phaser.Math.Vector2(view.w / 2, view.h / 2);
  private camTarget = new Phaser.Math.Vector2();
  private keys?: Phaser.Types.Input.Keyboard.CursorKeys;
  private exercise?: Exercise;
  private remaining = 1;
  private mistakesThisExercise = 0;
  private done = 0;
  private firstTry = 0;
  private running = false;
  private waiting = false;
  private colorKey = 'sage';
  /** Every answer, for the future parent/teacher report. */
  readonly log: { exercise: string; picked: number; correct: boolean; mistake?: Mistake; ms: number }[] = [];
  private exerciseStart = 0;
  private retryQueue: { ex: Exercise; after: number }[] = [];
  /** How the last exercises went (true = first try), for the quiet adaptive difficulty. */
  private recent: boolean[] = [];
  private struggles: number[] = [];
  private hardest?: { text: string; solution: string; mistakes: number };
  private boostLeft = 0;
  private boostCooldown = 0;

  constructor() {
    super('GameScene');
  }

  create() {
    for (let i = 0; i < BALL.count; i++) this.balls.push(new AnswerBall(this));
    this.balls.forEach((b) => b.hide());
    this.overlay = this.add.graphics().setScrollFactor(0).setDepth(50);

    // Touch and mouse are the same "pointer": the snake heads toward it. Listen on the whole window, not only the
    // canvas: on an upright phone the game is a small strip, and the finger is usually above or below it.
    const point = (e: PointerEvent) => {
      if ((e.target as Element).closest?.('button, input, label, .overlay')) return; // a button press is not steering
      const r = this.game.canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * view.w, ((e.clientY - r.top) / r.height) * view.h);
    };
    window.addEventListener('pointerdown', point);
    window.addEventListener('pointermove', point);
    // A long press must keep steering, not open the browser's menu.
    window.addEventListener('contextmenu', (e) => {
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
    });
    this.keys = this.input.keyboard?.createCursorKeys();
    // The game swallows the arrows and space so the page doesn't react to them; give them back while typing.
    document.addEventListener('focusin', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') this.input.keyboard?.disableGlobalCapture();
    });
    document.addEventListener('focusout', () => this.input.keyboard?.enableGlobalCapture());

    hud.initHud((paused) => (paused ? this.scene.pause() : this.scene.resume()), () => this.tryBoost(), () => this.quitToTitle());
    this.input.keyboard?.on('keydown-SPACE', () => this.tryBoost());
    this.game.events.on('view-changed', () => this.fitView());
    this.showTitle();
  }

  /** Whether the world is bigger than what the screen shows, so the camera follows the snake. */
  private get scrolling() {
    return this.bounds.width > view.w || this.bounds.height > view.h;
  }

  /** Sizes the world. A one-screen world is exactly the screen; a bigger one is never smaller than it. */
  private sizeWorld() {
    const play = this.world.play!;
    this.bounds.setSize(play.w <= GAME_W ? view.w : Math.max(play.w, view.w), play.h <= GAME_H ? view.h : Math.max(play.h, view.h));
    this.bg?.setSize(this.bounds.width, this.bounds.height);
    this.cameras.main.setBounds(0, 0, this.bounds.width, this.bounds.height);
  }

  /** The screen changed shape in the middle of a level: resize the world and bring stranded balls back. */
  private fitView() {
    if (!this.running) return;
    this.sizeWorld();
    this.measureTop();
    if (this.scrolling) return;
    const inside = (b: AnswerBall) => b.x < view.w - BALL.radius && b.y < view.h - BALL.radius;
    const placed = this.balls.filter((b) => b.active && !b.eaten && inside(b)).map((b) => new Phaser.Math.Vector2(b.x, b.y));
    for (const b of this.balls) {
      if (!b.active || b.eaten || inside(b)) continue;
      const p = this.pickSpot(placed);
      placed.push(p);
      b.show(b.choice, p.x, p.y);
    }
  }

  /** How much of the top the exercise bar and progress cover: two rows on an upright phone. */
  private measureTop() {
    view.safeTop = Math.round(Math.max(boxOf('#exercise-bar').bottom, boxOf('#progress').bottom)) + BALL.radius + 14;
  }

  /** Leaves the level from the pause screen and goes back to the start screen. */
  private quitToTitle() {
    this.scene.resume();
    this.running = false;
    this.waiting = false;
    this.balls.forEach((b) => b.hide());
    this.bots.forEach((b) => (b.plan = undefined));
    this.overlay?.clear();
    hud.hideHint();
    hud.stopSpeaking();
    this.showTitle();
  }

  private showTitle() {
    this.scene.launch('TitleScene', { look: lookOf() });
    showHome(
      (color) => {
        this.colorKey = color;
        this.scene.stop('TitleScene');
        this.openMap();
      },
      (look) => (this.scene.get('TitleScene') as TitleScene).setLook(look),
    );
  }

  private openMap() {
    hud.showMap(this.colorKey, (worldId, level) => this.startLevel(worldId, level), () => this.showTitle());
  }

  /** Loads the world's background the first time it is needed (worlds load only when entered). */
  private startLevel(worldId: string, level = 1) {
    this.world = WORLDS.find((w) => w.id === worldId) ?? WORLDS[0];
    this.levelNo = Phaser.Math.Clamp(level, 1, LEVELS_PER_WORLD);
    const key = `tile-${this.world.play!.tile}`;
    if (this.textures.exists(key)) return this.beginLevel();
    this.load.image(key, `assets/tiles/${this.world.play!.tile}_tile.webp`);
    this.load.once('complete', () => this.beginLevel());
    this.load.start();
  }

  private beginLevel() {
    const play = this.world.play!;
    const c = SNAKE_COLORS[this.colorKey] ?? SNAKE_COLORS.sage;

    // World: background, size and camera.
    this.bg?.destroy();
    this.bg = this.add.tileSprite(0, 0, view.w, view.h, `tile-${play.tile}`).setOrigin(0).setTileScale(TILE_SCALE).setDepth(-1);
    this.sizeWorld();
    const { width: ww, height: wh } = this.bounds;
    const cam = this.cameras.main;

    // Snake and (maybe) the bot.
    this.snake?.destroy();
    this.bots.forEach((b) => b.destroy());
    this.bots = [];
    const sx = ww > view.w ? ww / 2 - 300 : Math.min(260, view.w * 0.3);
    const sy = wh / 2 + 60;
    this.snake = new Snake(this, sx, sy, c.body, c.belly);
    this.snake.wear(lookOf(this.colorKey));
    if (store.get('calm') !== '1') {
      // Lower levels bring fewer bots (in the order the world lists them), and each level tunes them.
      const t = this.tuning;
      const tune = { speed: t.botSpeed, accuracy: t.botAccuracy, delay: t.botDelay };
      this.bots = play.bots.slice(0, t.botCount).map((kind, i) => {
        const bx = Phaser.Math.Clamp(sx + 520 + i * 160, 150, ww - 150);
        const by = Phaser.Math.Clamp(sy + (i % 2 ? 300 : -300), 150, wh - 150);
        return new Bot(this, kind, bx, by, tune);
      });
      // The boss level brings the world's boss too: a big snake that races you for the answers.
      const boss = this.levelNo === BOSS_LEVEL ? BOSSES[this.world.id] : undefined;
      if (boss) {
        const bx = Phaser.Math.Clamp(sx + 700, 200, ww - 200);
        const by = Phaser.Math.Clamp(sy - 260, 200, wh - 200);
        this.bots.push(new Bot(this, boss, bx, by, tune));
      }
    }
    this.buildPlanets(play.planets ? ww : 0, wh);
    this.camTarget.set(sx, sy);
    cam.startFollow(this.camTarget, false, 0.08, 0.08);
    cam.centerOn(sx, sy);
    this.pointer.set(view.w / 2, view.h / 2 + 60);

    this.done = 0;
    this.firstTry = 0;
    this.log.length = 0;
    this.retryQueue = [];
    this.recent = [];
    this.struggles = [];
    this.hardest = undefined;
    this.boostLeft = 0;
    this.boostCooldown = 0;
    hud.setBoostState('ready');
    hud.setProgress(0, this.tuning.exercises, this.levelNo);
    const bossName = this.levelNo === BOSS_LEVEL && store.get('calm') !== '1' ? BOSSES[this.world.id]?.name : undefined;
    hud.flash('ok', bossName ? `${bossName} מחכה לכם!` : this.levelNo === BOSS_LEVEL ? `${this.world.name} · הבוס! בהצלחה` : `${this.world.name} · שלב ${this.levelNo}`);
    this.balls.forEach((b) => b.setShadow(play.ballShadow ?? COLORS.orbShadow));
    this.running = true;
    // The bonus world's first level opens with Prof. Turtle: a chocolate bar has 10 squares, each is 0.1.
    // The line is spoken first so the first question (speakNext) waits for it; the hint is shown after
    // nextExercise(), which hides any old hint.
    const welcome = this.world.bonus && this.levelNo === 1 ? WELCOME_DECIMALS : undefined;
    if (welcome) hud.speak(welcome);
    this.nextExercise();
    if (welcome) {
      hud.showHint(welcome, false, 'פרופ׳ צב: ', { kind: 'tenths', a: 1, b: 0, op: '+' });
      this.time.delayedCall(6500, () => this.mistakesThisExercise < 2 && hud.hideHint());
    }
  }

  private nextExercise() {
    if (!this.running) return; // the child left the level while the next exercise was pending
    if (this.done >= this.tuning.exercises) return this.finishLevel();
    const play = this.world.play!;
    // An exercise the child got wrong three times comes back later in the level (spaced repetition).
    const retry = this.retryQueue[0];
    if (retry && this.done - retry.after >= 2) {
      this.retryQueue.shift();
      this.exercise = reshuffle(retry.ex);
    } else {
      // Worlds with sorting mix it in as every third exercise.
      const kind = play.sort && this.tuning.sorting && this.done % 3 === 2 ? 'sort' : 'eat';
      this.exercise = makeExercise(this.tuning.balls, { topic: play.topic, kind, sort: play.sort ?? undefined, level: this.adaptiveLevel() });
    }
    this.remaining = this.exercise.needed;
    this.mistakesThisExercise = 0;
    this.exerciseStart = this.time.now;
    hud.hideHint();
    hud.setExercise(this.exercise.text, this.exercise.spoken, this.exercise.rtl);
    hud.speakNext(this.exercise.spoken); // the praise for the last answer finishes first
    this.measureTop();
    this.placeBalls();
    this.bots.forEach((b) => this.planBot(b, b.style.delayMs));
    this.waiting = false;
  }

  /**
   * The arithmetic level for the next exercise. It follows the level being played, but quietly bends with the child:
   * three first-try answers in a row bring a slightly harder exercise, two hard ones in a row (2+ mistakes each)
   * bring a slightly easier one. Never more than one step away, and the boss never drops below level 3.
   */
  private adaptiveLevel(): 1 | 2 | 3 {
    const base = Math.min(this.levelNo, 3);
    let lv = base;
    if (this.recent.length >= 3 && this.recent.slice(-3).every(Boolean)) lv = base + 1;
    else if (this.struggles.length >= 2 && this.struggles.slice(-2).every((m) => m >= 2)) lv = base - 1;
    if (this.levelNo >= BOSS_LEVEL) lv = Math.max(lv, 3);
    return Phaser.Math.Clamp(lv, 1, 3) as 1 | 2 | 3;
  }

  /** The part of the world the child can see now (the camera view, kept inside the world). */
  private area(): Phaser.Geom.Rectangle {
    const x = Phaser.Math.Clamp((this.snake?.x ?? 0) - view.w / 2, 0, Math.max(0, this.bounds.width - view.w));
    const y = Phaser.Math.Clamp((this.snake?.y ?? 0) - view.h / 2, 0, Math.max(0, this.bounds.height - view.h));
    return new Phaser.Geom.Rectangle(x, y, view.w, view.h);
  }

  /** A free spot on screen: away from the head, from other balls and from the exercise bar and turtle. */
  private pickSpot(placed: Phaser.Math.Vector2[], far = false): Phaser.Math.Vector2 {
    if (far) return this.pickFarSpot(placed);
    const a = this.area();
    const r = BALL.radius;
    // In a scrolling world keep a wider margin: the camera lags a little behind the snake.
    const m = this.scrolling ? 90 : 20;
    const p = new Phaser.Math.Vector2();
    for (let tries = 0; tries < 200; tries++) {
      p.set(Phaser.Math.Between(a.left + r + m, a.right - r - m), Phaser.Math.Between(a.top + view.safeTop, a.bottom - r - 20));
      const inTurtleCorner = p.x > a.right - Math.min(440, view.w * 0.55) && p.y > a.bottom - 300;
      const inBoostCorner = p.x < a.left + 210 && p.y > a.bottom - 210;
      // Higher levels place the balls further from the head (relaxed if there is no room).
      const minDist = tries < 120 ? this.tuning.ballDist : BALL.minDistFromHead;
      const nearHead = this.snake && Phaser.Math.Distance.Between(p.x, p.y, this.snake.x, this.snake.y) < minDist;
      const nearOther = placed.some((q) => q.distance(p) < BALL.minDistBetween);
      if (!inTurtleCorner && !inBoostCorner && !nearHead && !nearOther) break;
    }
    return p.clone();
  }

  /** Somewhere in the world the child can't see right now: they have to look for it (arrows help). */
  private pickFarSpot(placed: Phaser.Math.Vector2[]): Phaser.Math.Vector2 {
    const view = this.area();
    Phaser.Geom.Rectangle.Inflate(view, 60, 60);
    const m = 160;
    const p = new Phaser.Math.Vector2();
    for (let tries = 0; tries < 300; tries++) {
      p.set(Phaser.Math.Between(m, this.bounds.width - m), Phaser.Math.Between(m, this.bounds.height - m));
      const nearHead = this.snake && Phaser.Math.Distance.Between(p.x, p.y, this.snake.x, this.snake.y) < BALL.minDistFromHead;
      if (!view.contains(p.x, p.y) && !nearHead && !placed.some((q) => q.distance(p) < BALL.minDistBetween)) break;
    }
    return p.clone();
  }

  private placeBalls() {
    const placed: Phaser.Math.Vector2[] = [];
    const spread = this.world.play!.spread * this.tuning.spread;
    this.balls.slice(this.exercise!.choices.length).forEach((b) => b.hide()); // levels use 3 to 5 balls
    this.exercise!.choices.forEach((choice, i) => {
      const p = this.pickSpot(placed, this.scrolling && Math.random() < spread);
      placed.push(p);
      this.balls[i].show(choice, p.x, p.y);
    });
  }

  /** The bot picks a ball to go for (right or wrong: bots make mistakes too) after a head start for the child. */
  private planBot(bot: Bot, delayMs: number) {
    bot.plan = undefined;
    if (this.exercise?.kind !== 'eat') return; // in sorting rounds it only wanders
    const live = this.balls.filter((b) => b.active && !b.eaten);
    if (!live.length) return;
    const wantRight = Math.random() < bot.style.accuracy;
    const pool = live.filter((b) => b.choice.correct === wantRight);
    const ball = Phaser.Utils.Array.GetRandom(pool.length ? pool : live);
    bot.plan = { ball, at: this.time.now + delayMs };
  }

  update(_time: number, deltaMs: number) {
    if (!this.running || !this.snake) return;
    const dt = Math.min(deltaMs, 50) / 1000; // cap so a slow frame doesn't teleport the snake
    let steer = 0;
    if (this.keys?.left.isDown) steer = -1;
    if (this.keys?.right.isDown) steer = 1;

    // The finger stays still on screen while the camera moves, so convert to world coordinates every frame.
    const cam = this.cameras.main;
    this.target.set(this.pointer.x + cam.scrollX, this.pointer.y + cam.scrollY);

    this.updateBoost(dt);
    this.snake.update(this.target.x, this.target.y, dt, this.bounds, steer, this.boostLeft > 0);
    this.camTarget.set(this.snake.x, this.snake.y);
    this.bots.forEach((b) => b.update(dt, this.time.now, this.bounds));
    this.checkPlanets();
    this.drawOverlay();

    if (this.waiting) return;
    const m = this.snake.mouth();
    for (const ball of this.balls) {
      if (!ball.active || ball.eaten) continue;
      if (Phaser.Math.Distance.Between(m.x, m.y, ball.x, ball.y) < BALL.radius + SNAKE.radius * 0.4) {
        this.eat(ball);
        return;
      }
    }
    for (const bot of this.bots) {
      if (!bot.plan) continue;
      const hit = this.balls.find((b) => b.active && !b.eaten && bot.reaches(b, BALL.radius + SNAKE.radius * 0.4, this.time.now));
      if (hit) {
        this.botEat(bot, hit);
        break;
      }
    }
  }

  /** A bot reached a ball first. It costs the child nothing: a right ball hops to a new spot, a wrong one bounces away. */
  private botEat(bot: Bot, ball: AnswerBall) {
    const st = bot.style;
    if (ball.choice.correct) {
      const others = this.balls.filter((b) => b !== ball && b.active && !b.eaten).map((b) => new Phaser.Math.Vector2(b.x, b.y));
      const far = this.scrolling && Math.random() < this.world.play!.spread * this.tuning.spread;
      const spot = this.pickSpot(others, far);
      ball.hide();
      ball.show(ball.choice, spot.x, spot.y);
      hud.flash('almost', `${st.name} ${st.fem ? 'הקדימה' : 'הקדים'} אתכם! הכדור קפץ הלאה`);
    } else {
      this.bounceBall(ball, bot.snake.x, bot.snake.y);
      hud.flash('almost', `${st.name} ${st.fem ? 'טעתה' : 'טעה'}!`);
    }
    this.planBot(bot, st.cooldownMs);
  }

  /** A ball in view bounces within the view; a far-away one (hit by a bot) stays where it is, roughly. */
  private bounceBall(ball: AnswerBall, fromX: number, fromY: number) {
    const view = this.area();
    ball.bounceAway(fromX, fromY, view.contains(ball.x, ball.y) ? view : this.bounds);
  }

  // ---- edge arrows and minimap ----

  private drawOverlay() {
    const g = this.overlay;
    if (!g) return;
    g.clear();
    const play = this.world.play!;
    const cam = this.cameras.main;
    const live = this.balls.filter((b) => b.active && !b.eaten);

    if (play.arrows && this.snake) {
      const top = view.safeTop - 55, m = 46;
      const cx = view.w / 2, cy = (top + view.h - m) / 2;
      const hw = view.w / 2 - m, hh = (view.h - m - top) / 2;
      for (const b of live) {
        const sx = b.x - cam.scrollX, sy = b.y - cam.scrollY;
        if (sx > -BALL.radius && sx < view.w + BALL.radius && sy > -BALL.radius && sy < view.h + BALL.radius) continue; // on screen
        const dx = sx - cx, dy = sy - cy;
        const t = Math.min(hw / Math.max(1, Math.abs(dx)), hh / Math.max(1, Math.abs(dy)));
        const px = cx + dx * t, py = cy + dy * t;
        const a = Math.atan2(dy, dx);
        // Smaller the farther the ball is.
        const d = Phaser.Math.Distance.Between(this.snake.x, this.snake.y, b.x, b.y);
        const size = Phaser.Math.Clamp(34 - d / 140, 13, 30);
        const ux = Math.cos(a), uy = Math.sin(a);
        g.fillStyle(COLORS.orb, 0.95);
        g.fillTriangle(
          px + ux * size, py + uy * size,
          px - ux * size * 0.6 - uy * size * 0.85, py - uy * size * 0.6 + ux * size * 0.85,
          px - ux * size * 0.6 + uy * size * 0.85, py - uy * size * 0.6 - ux * size * 0.85,
        );
      }
    }

    if (play.minimap && this.snake) {
      const s = 190 / this.bounds.width;
      const x0 = 24, y0 = view.safeTop - 69;
      g.fillStyle(0xfffaf4, 0.55).fillRoundedRect(x0 - 8, y0 - 8, this.bounds.width * s + 16, this.bounds.height * s + 16, 12);
      g.fillStyle(0x33304a, 0.75).fillRoundedRect(x0 - 3, y0 - 3, this.bounds.width * s + 6, this.bounds.height * s + 6, 8);
      g.fillStyle(0xfffaf4, 0.28).fillRect(x0 + cam.scrollX * s, y0 + cam.scrollY * s, view.w * s, view.h * s);
      g.fillStyle(COLORS.orb, 1);
      for (const b of live) g.fillCircle(x0 + b.x * s, y0 + b.y * s, 3);
      for (const bot of this.bots) g.fillStyle(bot.style.body, 1).fillCircle(x0 + bot.snake.x * s, y0 + bot.snake.y * s, 3.5);
      g.fillStyle(this.snake.bodyColor, 1).fillCircle(x0 + this.snake.x * s, y0 + this.snake.y * s, 4.5);
    }
  }

  // ---- space landmarks ----

  /** The planets, in their real order from the sun. Sizes keep the real order (Jupiter biggest), distances are not to scale. */
  private buildPlanets(worldW: number, worldH: number) {
    this.planetGfx?.destroy();
    this.planetGfx = undefined;
    this.planets = [];
    if (!worldW) return;
    const defs: { r: number; color: number; fact: string; ring?: boolean }[] = [
      { r: 24, color: 0xa8a29e, fact: 'כוכב חמה הוא הכוכב הכי קרוב לשמש, והכי קטן.' },
      { r: 40, color: 0xe3c28a, fact: 'נוגה הוא הכוכב הכי חם. חם אפילו יותר מכוכב חמה!' },
      { r: 42, color: 0x6ea0c8, fact: 'זה כדור הארץ, הבית שלנו. הכוכב היחיד שאנחנו יודעים שיש בו חיים.' },
      { r: 30, color: 0xc9715a, fact: 'עברת את מאדים, הכוכב האדום!' },
      { r: 130, color: 0xd9a877, fact: 'צדק הוא הכוכב הכי גדול. יש עליו סערה ענקית שנמשכת מאות שנים.' },
      { r: 105, color: 0xe2cf9a, fact: 'לשבתאי יש טבעות יפות, עשויות מקרח וסלעים.', ring: true },
      { r: 66, color: 0x8ec9cf, fact: 'אורנוס מסתובב על הצד, כמו כדור שמתגלגל.' },
      { r: 64, color: 0x6e86c9, fact: 'נפטון רחוק וקר, ויש בו רוחות חזקות מאוד.' },
    ];
    const g = this.add.graphics().setDepth(1);
    defs.forEach((d, i) => {
      const x = 520 + (i * (worldW - 1040)) / (defs.length - 1);
      const y = worldH * (i % 2 === 0 ? 0.27 : 0.74) + Math.sin(i * 2.1) * 160;
      if (d.ring) g.lineStyle(14, 0xc9b27a, 0.9).strokeEllipse(x, y, d.r * 3.1, d.r * 0.9);
      g.fillStyle(d.color, 1).fillCircle(x, y, d.r);
      if (d.ring) {
        // Front half of the ring passes in front of the planet.
        g.lineStyle(14, 0xc9b27a, 0.9).beginPath();
        for (let k = 0; k <= 24; k++) {
          const t = (k / 24) * Math.PI;
          const px = x + Math.cos(t) * d.r * 1.55, py = y + Math.sin(t) * d.r * 0.45;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.strokePath();
      }
      this.planets.push({ x, y, r: d.r, fact: d.fact, shown: false });
    });
    this.planetGfx = g;
  }

  private checkPlanets() {
    if (!this.snake) return;
    for (const p of this.planets) {
      if (p.shown || Phaser.Math.Distance.Between(this.snake.x, this.snake.y, p.x, p.y) > p.r + 150) continue;
      p.shown = true;
      hud.showFact(p.fact);
      hud.speak(p.fact);
      this.time.delayedCall(6500, () => this.mistakesThisExercise < 2 && hud.hideHint());
    }
  }

  private tryBoost() {
    if (!this.running || !this.snake || this.boostLeft > 0 || this.boostCooldown > 0) return;
    if (this.snake.segments <= SNAKE.minSegments) return; // never boost the snake down to nothing
    this.snake.shrink();
    this.boostLeft = BOOST.durationMs;
    hud.setBoostState('active');
  }

  private updateBoost(dt: number) {
    if (this.boostLeft > 0) {
      this.boostLeft -= dt * 1000;
      if (this.boostLeft <= 0) {
        this.boostLeft = 0;
        this.boostCooldown = BOOST.cooldownMs;
        hud.setBoostState('cooling');
      }
    } else if (this.boostCooldown > 0) {
      this.boostCooldown -= dt * 1000;
      if (this.boostCooldown <= 0) {
        this.boostCooldown = 0;
        hud.setBoostState('ready');
      }
    }
  }

  private eat(ball: AnswerBall) {
    const ex = this.exercise!;
    this.log.push({
      exercise: ex.text,
      picked: ball.choice.value,
      correct: ball.choice.correct,
      mistake: ball.choice.mistake,
      ms: Math.round(this.time.now - this.exerciseStart),
    });

    if (ball.choice.correct) {
      ball.pop();
      this.snake!.grow();
      this.remaining--;
      hud.flash('ok', ex.okText);
      if (this.remaining > 0) return; // sorting: more right balls to find

      this.waiting = true;
      this.bots.forEach((b) => (b.plan = undefined));
      // Specific praise: say the whole fact, not just "well done".
      if (this.mistakesThisExercise < 3) hud.speak(ex.praise);
      if (this.mistakesThisExercise > 0 && (!this.hardest || this.mistakesThisExercise > this.hardest.mistakes)) {
        this.hardest = { text: ex.text, solution: ex.solution, mistakes: this.mistakesThisExercise };
      }
      if (this.mistakesThisExercise >= 3) this.retryQueue.push({ ex, after: this.done });
      recordExercise(ex.skill ?? 'other', this.mistakesThisExercise, ex.text, ex.solution);
      if (this.mistakesThisExercise === 0) this.firstTry++;
      this.recent.push(this.mistakesThisExercise === 0);
      this.struggles.push(this.mistakesThisExercise);
      this.done++;
      hud.setProgress(this.done, this.tuning.exercises, this.levelNo);
      this.balls.forEach((b) => b.active && !b.eaten && this.tweens.add({ targets: b, scale: 0, duration: 250, onComplete: () => b.hide() }));
      this.time.delayedCall(900, () => this.nextExercise());
      return;
    }

    // Wrong answer: never a penalty screen. Shake, lose one segment, ball jumps aside.
    this.mistakesThisExercise++;
    recordMistake(ball.choice.mistake);
    this.snake!.shake();
    this.snake!.shrink();
    this.bounceBall(ball, this.snake!.x, this.snake!.y);
    hud.flash('almost', 'כמעט! נסו שוב');
    if (this.mistakesThisExercise < 3) hud.speak('כמעט! נסו שוב');
    if (this.mistakesThisExercise === 2) hud.showHint(ex.hint, false, undefined, ex.visual);
    if (this.mistakesThisExercise >= 3) {
      hud.showHint(ex.solution, true, undefined, ex.visual);
      hud.speak(ex.solution);
      this.balls.find((b) => b.active && !b.eaten && b.choice.correct)?.glow();
    }
  }

  private finishLevel() {
    this.running = false;
    this.balls.forEach((b) => b.hide());
    this.bots.forEach((b) => (b.plan = undefined));
    this.overlay?.clear();
    hud.hideHint();
    const acc = Math.round((this.firstTry / this.tuning.exercises) * 100);
    const stars = acc >= 90 ? 3 : acc >= 70 ? 2 : 1;
    console.table(this.log); // the answer log, until there is a parent report

    // Snake length is the round's score, compared only with the child's own best.
    const length = this.snake?.segments ?? 0;
    const prev = Number(store.get('bestLength') || 0);
    const newBest = length > prev;
    if (newBest) store.set('bestLength', String(length));

    saveStars(this.world.id, this.levelNo, stars);
    recordRound();

    // "Next level": the next level of this world, or level 1 of the next world.
    const wi = WORLDS.indexOf(this.world);
    const next =
      this.levelNo < LEVELS_PER_WORLD
        ? { worldId: this.world.id, level: this.levelNo + 1 }
        : WORLDS[wi + 1]?.playable
          ? { worldId: WORLDS[wi + 1].id, level: 1 }
          : undefined;
    const onNext = next && isLevelUnlocked(next.worldId, next.level) ? () => this.startLevel(next.worldId, next.level) : undefined;
    hud.showSummary(
      { gate: this.levelNo === LEVELS_PER_WORLD && WORLDS[wi + 1]?.playable ? advanceBlock(this.world.id) : undefined, stars, accuracy: acc, length, best: Math.max(prev, length), newBest, hard: this.hardest, title: this.levelNo === BOSS_LEVEL && store.get('calm') !== '1' ? `ניצחתם את ${BOSSES[this.world.id]?.name ?? 'הבוס'}!` : undefined },
      () => this.startLevel(this.world.id, this.levelNo),
      () => this.openMap(),
      onNext,
    );
  }
}
