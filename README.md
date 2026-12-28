# נחשבון · Nachshavon

**A math snake game for children aged 6–9, in Hebrew.** Inspired by slither.io: the child steers a snake through open worlds and eats the ball with the right answer.

### [▶ Play in the browser](https://appdani.github.io/math-snake-game/)

Works on a computer, a tablet and a phone, with nothing to install.

<p>
  <img src="docs/home.jpg" width="32%" alt="Home screen: the child's snake, the wardrobe and the Play button" />
  <img src="docs/map.jpg" width="32%" alt="World map: a winding road with stars on each level" />
  <img src="docs/hint.jpg" width="32%" alt="Gameplay in the city: 5 × 3, with Prof. Turtle's hint and an array of dots" />
</p>

<div dir="rtl">

**בעברית:** נחשבון הוא משחק נחש מתמטי לילדים בני 6–9. הילד מנווט נחש בעולמות פתוחים ואוכל את כדור התשובה הנכונה. המשחק עובר משבעה עולמות, מחיבור עד 20 ועד שברים ועשרוניים. הוא נבנה על עקרונות של עיצוב משחקים לימודיים: המתמטיקה היא חלק מהמשחק, טעות לא מענישה, רמזים עולים בהדרגה, ויש דו״ח להורים.

</div>

---

## The learning design

The game is built on principles from instructional design and game-based learning research. It isn't a quiz wearing a game costume.

- **The math is the game.** Every move is a decision about an answer, so solving the exercise and playing are one action (intrinsic integration, Habgood & Ainsworth).
- **Distractors come from real mistakes.** The wrong balls for 7 + 5 are 11 and 13 (counting slip), 2 (the wrong operation) and 75 (digits joined), not random numbers. Every wrong pick is tagged with the mistake behind it.
- **A mistake is never a penalty.** There's no "game over" and no timer on screen. The snake shakes and loses one segment, and the exercise stays until it's solved.
- **Support grows step by step:**
  1. After one mistake: "Almost! Try again."
  2. After a second mistake on the same exercise, Prof. Turtle gives a hint, with a visual model drawn for the exercise: a ten frame, a number line, base-ten blocks, an array, equal groups, or fraction circles.
  3. After a third mistake, the solution is read out, the right ball glows, and the exercise comes back later in the round.
- **Difficulty adapts inside a level.** Three right answers in a row bring a slightly harder exercise; repeated mistakes bring a slightly easier one, one step at most.
- **Feedback is specific.** "7 plus 5 is 12, well done!", not just "Great job".
- **Assessment without tests.** The game records each answer (skill, choice, mistake type, time), and the parent area turns it into a report: accuracy per topic, the most common mistakes explained in plain words, and the hardest exercises.
- **Calm mode.** Competing snakes can be switched off for children who find the pressure unpleasant.

## Worlds and levels

Each world teaches one topic. It has 3 levels and a boss, and every level is a little harder than the one before: more balls, more of them outside the screen, faster bots, and harder numbers.

| # | World | Topic | Level 1 → Level 3 |
|---|---|---|---|
| 1 | גן הפירות · Fruit Garden | Addition up to 20 | up to 10 → up to 20 → mostly crossing ten (8 + 5) |
| 2 | הנהר · The River | Addition and subtraction | up to 10 → up to 20 → mostly crossing ten (14 − 6) |
| 3 | העיר · The City | Multiplication | tables of 2 and 10 → 2, 5, 10 → all tables |
| 4 | הג׳ונגל · The Jungle | Division | by 2, 5, 10 → by 2–5 → by 2–10 |
| 5 | מתחת לים · Under the Sea | Fractions | half of a number → thirds and quarters → "how many halves in 3?" |
| 6 | החלל · Space | Everything together | a mix of all topics at the level's difficulty |
| ★ | מעבדת העשרוניים · Decimals Lab | Decimals (bonus) | tenths |

- **Open worlds that grow.** The first world is one screen with every answer in view. Later worlds grow up to 4×4 screens, with arrows at the screen's edge pointing to balls out of sight, and a mini-map in the largest worlds.
- **Sorting rounds.** From level 2, every third exercise is a sorting round: eat only the even numbers, the multiples of 5, or the fractions equal to a half.
- **Space has real landmarks.** The eight planets appear in their true order from the sun, and Prof. Turtle shares one fact as the snake passes each.
- **Progress.** Stars are earned per level. A level opens after a star in the one before. The next world opens after beating the world's boss with enough stars, so one star everywhere is never enough to rush ahead.

## Characters

- **Your snake.** Six colours, plus patterns and hats bought with stars in the wardrobe. Buying never locks a world.
- **Prof. Turtle (פרופ׳ צב).** The guide: reads instructions, gives hints, explains solutions.
- **The bots.** They compete for the answers, never for the child:
  - Nahshush (נחשוש) is slow and dreamy.
  - Zriza (זריזה) is very fast but makes mistakes, a reminder that speed alone isn't enough.
  - Daykan (דייקן) is slow but almost always right.
- **A boss in every world.** The Fruit King, the River Captain, the Foreman, the Jungle Queen, the Coral Queen, the Astronaut and the Decimal Professor.

## More features

- **Hebrew narration.** Every exercise and instruction is read aloud in a natural Hebrew voice, pre-recorded with ElevenLabs. Anything without a recording falls back to the browser's Hebrew voice. A speaker button replays the exercise, so children who can't read yet can play.
- **Right-to-left done right.** The interface is RTL, while exercises are written left to right as in school (7 + 5 = ?).
- **Several children on one device.** Each child has their own progress, stars, wardrobe and report.
- **Parent area.** Behind an adult gate (a multiplication question). It holds the report, the child's name and a reset.
- **Privacy.** No accounts, no ads, no in-game purchases, no chat. All data stays on the device (localStorage).

## Tech

- **[Phaser 3](https://phaser.io) + TypeScript + Vite.**
  - The snakes are drawn in code, as smooth curves that follow the path of the head.
  - Each world's background is one seamless 1024×1024 tile, loaded only when the child enters that world.
- **HTML and CSS over the canvas** for all Hebrew text, menus and the parent area. This keeps bidirectional text correct and the interface accessible.
- **Performance targets:** 60 fps on an old school computer, under 5 MB to download, and the first level open in about 3 seconds.
- **Deployment:** GitHub Actions builds the game and publishes it to GitHub Pages on every push to `main`.

### Run it locally

Requires [Node.js](https://nodejs.org) (LTS).

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game locally and reloads on every save |
| `npm run build` | Builds the final version into `dist/` |
| `npm run preview` | Serves the built version for a check |
| `npm run voice` | Records the narration with ElevenLabs (see below) |

### Recording the narration

The script `scripts/voice.mjs` records every sentence of the game once, into `public/assets/voice/`.

1. Put your key in a `.env` file at the project root: `ELEVENLABS_API_KEY=...`. The file is ignored by git, and the key never reaches the code that runs in the browser.
2. Run `npm run voice -- --dry-run` to see what would be recorded, and `--limit=N` to record only the first N sentences.
3. Run `npm run voice` again after changing the wording of any sentence in `src/math/exercises.ts`.

### Project structure

```
src/
  config.ts          every tunable number: worlds, levels, bots, bosses, colours
  math/exercises.ts  exercise generators, distractors and the visual model for each exercise
  objects/           Snake, Bot, AnswerBall
  scenes/            BootScene, TitleScene (home), GameScene (all worlds)
  ui/                HTML layer: hud, map, home, parents, voice, visual hints, profiles
  progress.ts        stars and unlocking
  stats.ts           answer statistics for the parent report
  store.ts           per-child storage
public/assets/       background tiles, characters, narration
scripts/voice.mjs    narration recording
```

## Credits

Game design, learning design and development: **Daniela Rog-Schwartz**, Instructional Technologies (B.A., HIT).

Illustrations generated with Magnific AI in one flat style. Narration voiced with ElevenLabs. Built with the help of Claude.
