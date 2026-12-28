// Exercise generators for all worlds.
//
// Topics (what the arithmetic is):  add10, add20, add100, times, timesdiv, fractions, decimals
// Kinds  (what the child does):     'eat'  = eat the one right answer
//                                   'sort' = eat only the balls that fit a rule
// Distractors come from common mistakes, not random numbers, and each one is tagged
// so a wrong pick can later tell us *which* misconception the child has.

export type Mistake =
  | 'count-off-by-one'
  | 'wrong-operation'
  | 'digits-joined'
  | 'digits-swapped'
  | 'ten-off'
  | 'group-off'
  | 'fraction-denominator'
  | 'decimal-place'
  | 'parity'
  | 'rule';

export interface Choice {
  value: number;
  correct: boolean;
  mistake?: Mistake;
  /** What is written on the ball when it is not just the number (fractions, decimals). */
  label?: string;
}

/**
 * A picture for Prof. Turtle's hint. Just data: src/ui/visual.ts draws it.
 * dots = ten frame (up to 10), line = number line with hops (up to 20), rods = tens rods and ones cubes (up to 100),
 * array = rows x columns (times), groups = equal groups, one of them marked for "a half/third/quarter of",
 * wholes = whole shapes cut into equal parts, tenths = a bar of ten tenths.
 */
export type Visual =
  | { kind: 'dots' | 'line' | 'rods' | 'tenths'; a: number; b: number; op: '+' | '-' }
  | { kind: 'array'; rows: number; cols: number }
  | { kind: 'groups'; groups: number; per: number; mark: boolean }
  | { kind: 'wholes'; wholes: number; parts: number };

export interface Exercise {
  kind: 'eat' | 'sort';
  needed: number;     // how many correct balls finish the exercise (1 for 'eat', 2 for 'sort')
  text: string;       // "7 + 5 = ?"  or the sorting rule
  rtl: boolean;       // false for sums (written left to right), true for Hebrew sentences
  spoken: string;     // Hebrew, for the speaker button
  hint: string;       // Prof. Turtle's hint after the 2nd mistake
  solution: string;   // read out after the 3rd mistake
  okText: string;     // shown on a correct answer
  praise: string;     // spoken on a correct answer: specific, not just "well done"
  visual?: Visual;    // shown with the hint and the solution
  skill?: string;     // what this practises, for the parent report: a Topic, or 'sort'
  choices: Choice[];
}

export type Topic =
  | 'plus20'     // adding up to 20 (garden)
  | 'addsub20'   // adding and taking away up to 20 (river)
  | 'times'      // multiplication (city)
  | 'fractions'  // fractions (jungle)
  | 'division'   // division (sea)
  | 'mixed'      // everything together (space)
  | 'decimals'   // bonus
  | 'add10' | 'add20' | 'add100' | 'timesdiv'; // older topics, still available
export type SortKind = 'parity' | 'greater' | 'multiples' | 'half';

export interface ExerciseOptions {
  topic: Topic;
  kind: 'eat' | 'sort';
  sort?: SortKind;
  level?: 1 | 2 | 3;  // the level inside the world: some topics ask for harder sums on higher levels
}

// Feminine counting forms, as in "שבע ועוד חמש".
const HE_NUM = [
  'אפס', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר',
  'אחת עשרה', 'שתים עשרה', 'שלוש עשרה', 'ארבע עשרה', 'חמש עשרה', 'שש עשרה', 'שבע עשרה', 'שמונה עשרה', 'תשע עשרה', 'עשרים',
];
const HE_TENS = ['', '', 'עשרים', 'שלושים', 'ארבעים', 'חמישים', 'שישים', 'שבעים', 'שמונים', 'תשעים'];

function heNum(n: number): string {
  if (n <= 20) return HE_NUM[n];
  if (n === 100) return 'מאה';
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o === 0 ? HE_TENS[t] : `${HE_TENS[t]} ו${HE_NUM[o]}`;
}

/** 0.3 -> "אפס נקודה שלוש" */
function heDec(x: number): string {
  const tenths = Math.round(x * 10);
  if (tenths % 10 === 0) return heNum(tenths / 10);
  return `${heNum(Math.floor(tenths / 10))} נקודה ${HE_NUM[tenths % 10]}`;
}
const fmtDec = (x: number) => {
  const r = Math.round(x * 100) / 100;
  if (Number.isInteger(r)) return String(r);
  return Math.abs(r * 10 - Math.round(r * 10)) < 1e-9 ? r.toFixed(1) : r.toFixed(2);
};

function rnd(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** The same exercise again (e.g. one the child struggled with), with the balls in a new order. */
export function reshuffle(ex: Exercise): Exercise {
  return { ...ex, choices: shuffle(ex.choices.map((c) => ({ ...c }))) };
}

export function makeExercise(count: number, opts: ExerciseOptions = { topic: 'add10', kind: 'eat' }): Exercise {
  const ex = build(count, opts);
  // 'mixed' calls back in, so the inner topic is already set and stays.
  ex.skill ??= opts.kind === 'sort' ? 'sort' : opts.topic;
  return ex;
}

function build(count: number, opts: ExerciseOptions): Exercise {
  if (opts.kind === 'sort') {
    switch (opts.sort) {
      case 'greater': return makeGreater(count);
      case 'multiples': return makeMultiples(count);
      case 'half': return makeHalf(count);
      default: return makeParity(count, opts.topic === 'add10' ? 10 : 20);
    }
  }
  const level = opts.level ?? 2;
  switch (opts.topic) {
    // Garden: adding only. Up to 10, then up to 20, then up to 20 crossing ten most of the time.
    case 'plus20':
      return level === 1 ? makeAddSub(count, 10, { plusOnly: true }) : makeAddSub(count, 20, { plusOnly: true, cross: level === 2 ? 0.3 : 0.8 });
    // River: adding and taking away. Up to 10, then up to 20, then crossing ten most of the time.
    case 'addsub20':
      return level === 1 ? makeAddSub(count, 10) : makeAddSub(count, 20, { cross: level === 2 ? 0.4 : 0.85 });
    // Jungle: division. Dividing by 2, 5 and 10 first, then by 2 to 5, then by anything up to 10.
    case 'division':
      return makeDivision(count, [[2, 5, 10], [2, 3, 4, 5], [2, 3, 4, 5, 6, 7, 8, 9, 10]][level - 1]);
    // Space: everything together, each at the level's difficulty.
    case 'mixed': {
      const pick = (['addsub20', 'times', 'fractions', 'division'] as const)[rnd(0, 3)];
      return makeExercise(count, { ...opts, topic: pick });
    }
    // Level 1: only adding, up to 5. Then adding and taking away up to 10.
    case 'add10': return level === 1 ? makeAddSub(count, 10, { max: 5, plusOnly: true }) : makeAddSub(count, 10);
    // Crossing ten (8 + 5, 14 - 6) comes up more often on every level.
    case 'add20': return makeAddSub(count, 20, { cross: [0.3, 0.6, 0.85][level - 1] });
    case 'add100': return makeAdd100(count);
    // City: multiplication. The tables of 2 and 10, then 2, 5 and 10, then all the tables.
    case 'times': return makeTimes(count, [[2, 10], [2, 5, 10], [2, 3, 4, 5, 6, 7, 8, 9, 10]][level - 1]);
    // Division appears more often on every level.
    case 'timesdiv': return Math.random() < [0.8, 0.6, 0.45][level - 1] ? makeTimes(count, [2, 3, 4, 5, 6, 7, 8, 9, 10]) : makeDivision(count);
    case 'fractions': return makeFractions(count, level);
    case 'decimals': return makeDecimals(count, level);
  }
}

// ---------- helpers ----------

/** Builds the ball choices: the right one plus distractors from a pool of tagged mistakes. */
function buildChoices(
  count: number,
  answer: number,
  pool: Choice[],
  fill: () => Choice | null,
  label: (v: number) => string | undefined = () => undefined,
): Choice[] {
  const seen = new Set<number>([answer]);
  const uniq = shuffle(pool.filter((c) => !seen.has(c.value) && (seen.add(c.value), true)));
  const out = uniq.slice(0, count - 1);
  for (let i = 0; i < 80 && out.length < count - 1; i++) {
    const c = fill();
    if (c && !seen.has(c.value)) {
      seen.add(c.value);
      out.push(c);
    }
  }
  const right: Choice = { value: answer, correct: true, label: label(answer) };
  return shuffle([right, ...out.map((c) => ({ ...c, label: label(c.value) }))]);
}

// ---------- add / subtract up to 10 or 20 ----------

interface AddSubTune {
  max?: number;        // world 1: a smaller top number (5 on level 1)
  plusOnly?: boolean;  // only adding
  cross?: number;      // up to 20: share of exercises that cross ten
}

function pickOperands(op: '+' | '-', max: 10 | 20, tune: AddSubTune = {}): [number, number] {
  if (max === 10) {
    const top = tune.max ?? 10;
    if (op === '+') {
      const a = rnd(1, top - 1);
      return [a, rnd(1, top - a)];
    }
    const a = rnd(2, top);
    return [a, rnd(1, a - 1)];
  }
  // Up to 20: crossing ten (8 + 5, 14 - 6) is the skill of that world; higher levels ask for it more.
  const wantCross = Math.random() < (tune.cross ?? 0.6);
  let best: [number, number] = [8, 5];
  for (let i = 0; i < 40; i++) {
    const a = op === '+' ? rnd(3, 12) : rnd(11, 18);
    const b = rnd(2, 9);
    if (op === '+' ? a + b > 20 : a - b < 1) continue;
    const cross = op === '+' ? a < 10 && a + b > 10 : a > 10 && a - b < 10;
    best = [a, b];
    if (cross === wantCross) break;
  }
  return best;
}

function makeAddSub(count: number, max: 10 | 20, tune: AddSubTune = {}): Exercise {
  const op: '+' | '-' = tune.plusOnly || Math.random() < 0.6 ? '+' : '-';
  const [a, b] = pickOperands(op, max, tune);
  const answer = op === '+' ? a + b : a - b;
  const ok = (v: number) => v >= 0 && v <= max + 5;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => ok(value) && pool.push({ value, correct: false, mistake });
  add(answer + 1, 'count-off-by-one');
  add(answer - 1, 'count-off-by-one');
  add(op === '+' ? Math.abs(a - b) : a + b, 'wrong-operation');
  if (op === '+' && a < 10 && b < 10) add(Number(`${a}${b}`), 'digits-joined');
  if (max === 20) {
    add(answer + 10, 'ten-off'); // forgot the ten / added it twice
    add(answer - 10, 'ten-off');
  }
  const choices = buildChoices(count, answer, pool, () => ({ value: rnd(0, max), correct: false, mistake: 'count-off-by-one' }));

  const opWord = op === '+' ? 'ועוד' : 'פחות';
  let hint: string;
  if (op === '+') {
    hint = a < 10 && a + b > 10 ? `${a} ועוד ${10 - a} זה 10. נשאר להוסיף עוד ${b - (10 - a)}.` : `התחילו מ-${a} וספרו קדימה ${b} צעדים.`;
  } else {
    hint = a > 10 && a - b < 10 ? `${a} פחות ${a - 10} זה 10. נשאר להוריד עוד ${b - (a - 10)}.` : `התחילו מ-${a} וספרו אחורה ${b} צעדים.`;
  }
  const solution = `${heNum(a)} ${opWord} ${heNum(b)} זה ${heNum(answer)}.`;
  const sym = op === '+' ? '+' : '−';
  return {
    kind: 'eat', needed: 1, rtl: false,
    text: `${a} ${sym} ${b} = ?`,
    spoken: `כמה זה ${heNum(a)} ${opWord} ${heNum(b)}?`,
    hint, solution,
    visual: { kind: max === 10 ? 'dots' : 'line', a, b, op },
    okText: `${a} ${sym} ${b} = ${answer}`,
    praise: `${solution.replace(/\.$/, '')}, יפה!`,
    choices,
  };
}

// ---------- add / subtract up to 100 (tens and ones) ----------

function makeAdd100(count: number): Exercise {
  const op: '+' | '-' = Math.random() < 0.55 ? '+' : '-';
  const r = Math.random();
  const mode: 'tens' | 'plain' | 'carry' = r < 0.3 ? 'tens' : r < 0.65 ? 'plain' : 'carry';
  let a: number, b: number;
  if (mode === 'tens') {
    if (op === '+') {
      a = 10 * rnd(1, 8);
      b = 10 * rnd(1, (100 - a) / 10);
    } else {
      a = 10 * rnd(3, 10);
      b = 10 * rnd(1, a / 10 - 1);
    }
  } else if (mode === 'plain') {
    if (op === '+') {
      a = 10 * rnd(1, 9) + rnd(1, 5);
      b = rnd(1, 9 - (a % 10));
    } else {
      a = 10 * rnd(2, 9) + rnd(3, 9);
      b = rnd(1, a % 10);
    }
  } else if (op === '+') {
    a = 10 * rnd(1, 8) + rnd(4, 9);
    b = rnd(10 - (a % 10), 9);
  } else {
    a = 10 * rnd(2, 9) + rnd(0, 5);
    b = rnd(a % 10 + 1, 9);
  }
  const answer = op === '+' ? a + b : a - b;
  const ones = a % 10;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => value >= 0 && value <= 100 && pool.push({ value, correct: false, mistake });
  add(answer + 1, 'count-off-by-one');
  add(answer - 1, 'count-off-by-one');
  add(answer + 10, 'ten-off');
  add(answer - 10, 'ten-off');
  add(op === '+' ? Math.abs(a - b) : a + b, 'wrong-operation');
  if (answer >= 10 && answer % 11 !== 0) add(Number(String(answer).split('').reverse().join('')), 'digits-swapped');
  const choices = buildChoices(count, answer, pool, () => ({ value: rnd(1, 99), correct: false, mistake: 'count-off-by-one' }));

  const opWord = op === '+' ? 'ועוד' : 'פחות';
  let hint: string;
  if (mode === 'tens') hint = `${a / 10} עשרות ${opWord} ${b / 10} עשרות. כמה עשרות יוצא?`;
  else if (mode === 'plain') hint = `העשרות של ${a} נשארות כמו שהן. חשבו רק את האחדות: ${ones} ${opWord} ${b}.`;
  else if (op === '+') hint = `${a} ועוד ${10 - ones} זה ${a + 10 - ones}. נשאר להוסיף עוד ${b - (10 - ones)}.`;
  else hint = `${a} פחות ${ones} זה ${a - ones}. נשאר להוריד עוד ${b - ones}.`;

  const solution = `${heNum(a)} ${opWord} ${heNum(b)} זה ${heNum(answer)}.`;
  const sym = op === '+' ? '+' : '−';
  return {
    kind: 'eat', needed: 1, rtl: false,
    text: `${a} ${sym} ${b} = ?`,
    spoken: `כמה זה ${heNum(a)} ${opWord} ${heNum(b)}?`,
    hint, solution,
    visual: { kind: 'rods', a, b, op },
    okText: `${a} ${sym} ${b} = ${answer}`,
    praise: `${solution.replace(/\.$/, '')}, יפה!`,
    choices,
  };
}

// ---------- multiplication and division ----------

function makeTimes(count: number, factors: number[]): Exercise {
  const a = factors[rnd(0, factors.length - 1)];
  const b = rnd(2, 10);
  const [x, y] = Math.random() < 0.5 ? [a, b] : [b, a]; // 3 × 5 and 5 × 3 are both practised
  const answer = x * y;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => value > 0 && value <= 100 && pool.push({ value, correct: false, mistake });
  add(answer + x, 'group-off'); // one group too many or too few
  add(answer - x, 'group-off');
  add(answer + y, 'group-off');
  add(x + y, 'wrong-operation'); // added instead of multiplied
  add(answer + 1, 'count-off-by-one');
  add(answer - 1, 'count-off-by-one');
  if (`${x}${y}`.length <= 3) add(Number(`${x}${y}`), 'digits-joined');
  const choices = buildChoices(count, answer, pool, () => ({ value: rnd(2, 100), correct: false, mistake: 'count-off-by-one' }));

  const small = Math.min(x, y);
  const big = Math.max(x, y);
  let hint: string;
  if (x === 10 || y === 10) hint = `כשכופלים ב-10, מוסיפים אפס אחרי המספר השני.`;
  else if (x === 5 || y === 5) hint = `ספרו בחמישיות: 5, 10, 15, 20... ${big === 5 ? small : big} פעמים.`;
  else hint = `${small} קבוצות של ${big}: ${Array(small).fill(big).join(' + ')}.`;
  const solution = `${heNum(x)} כפול ${heNum(y)} זה ${heNum(answer)}.`;
  return {
    kind: 'eat', needed: 1, rtl: false,
    text: `${x} × ${y} = ?`,
    spoken: `כמה זה ${heNum(x)} כפול ${heNum(y)}?`,
    hint, solution,
    // Big products would be a wall of dots: show equal groups instead (7 boxes of 10).
    visual: answer > 36 ? { kind: 'groups', groups: small, per: big, mark: false } : { kind: 'array', rows: x, cols: y },
    okText: `${x} × ${y} = ${answer}`,
    praise: `${solution.replace(/\.$/, '')}, יפה!`,
    choices,
  };
}

function makeDivision(count: number, divisors: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10]): Exercise {
  const b = divisors[rnd(0, divisors.length - 1)];
  const q = rnd(2, 10);
  const a = b * q;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => value >= 0 && value <= 100 && pool.push({ value, correct: false, mistake });
  add(q + 1, 'count-off-by-one');
  add(q - 1, 'count-off-by-one');
  add(a - b, 'wrong-operation');
  add(a + b, 'wrong-operation');
  add(b, 'wrong-operation'); // answered with the divisor
  add(q + 2, 'count-off-by-one');
  const choices = buildChoices(count, q, pool, () => ({ value: rnd(1, 20), correct: false, mistake: 'count-off-by-one' }));

  const solution = `${heNum(a)} חלקי ${heNum(b)} זה ${heNum(q)}, כי ${heNum(b)} כפול ${heNum(q)} זה ${heNum(a)}.`;
  return {
    kind: 'eat', needed: 1, rtl: false,
    text: `${a} ÷ ${b} = ?`,
    spoken: `כמה זה ${heNum(a)} חלקי ${heNum(b)}?`,
    hint: `חילוק הוא ההפוך של כפל. כמה פעמים ${b} נכנס ב-${a}? מה כפול ${b} נותן ${a}?`,
    solution,
    visual: { kind: 'groups', groups: b, per: q, mark: false },
    okText: `${a} ÷ ${b} = ${q}`,
    praise: `${solution.replace(/, כי.*$/, '')}, יפה!`,
    choices,
  };
}

// ---------- fractions ----------

const FRACTION_WORD: Record<number, string> = { 2: 'חצי', 3: 'שליש', 4: 'רבע' };
const FRACTION_PLURAL: Record<number, string> = { 2: 'חצאים', 3: 'שלישים', 4: 'רבעים' };
const FRACTION_SYMBOL: Record<number, string> = { 2: '½', 3: '⅓', 4: '¼' };

/** Sea: halves first, then halves, thirds and quarters of a number, then also "how many halves in 3". */
function makeFractions(count: number, level = 3): Exercise {
  if (level === 1) return makeFractionOf(count, [2]);
  if (level === 2) return makeFractionOf(count, [2, 3, 4]);
  return Math.random() < 0.6 ? makeFractionOf(count) : makeFractionCount(count);
}

/** "What is a half / third / quarter of 8?" The answer is a whole number. */
function makeFractionOf(count: number, dens: number[] = [2, 2, 3, 4]): Exercise {
  const n = dens[rnd(0, dens.length - 1)];
  const q = n === 2 ? rnd(2, 10) : n === 3 ? rnd(2, 6) : rnd(2, 5);
  const whole = n * q;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => value > 0 && value !== q && pool.push({ value, correct: false, mistake });
  add(whole, 'fraction-denominator'); // forgot to divide
  add(whole * 2, 'fraction-denominator'); // multiplied instead
  add(q + 1, 'count-off-by-one');
  add(q - 1, 'count-off-by-one');
  add(whole - n, 'wrong-operation');
  add(n, 'fraction-denominator');
  const choices = buildChoices(count, q, pool, () => ({ value: rnd(1, whole + 2), correct: false, mistake: 'count-off-by-one' }));

  const word = FRACTION_WORD[n];
  const solution = `${word} מ-${heNum(whole)} זה ${heNum(q)}, כי ${heNum(whole)} מתחלק ל-${heNum(n)} חלקים שווים של ${heNum(q)}.`;
  return {
    kind: 'eat', needed: 1, rtl: true,
    text: `כמה זה ${FRACTION_SYMBOL[n]} מ-${whole}?`,
    spoken: `כמה זה ${word} מ-${heNum(whole)}?`,
    hint: `חלקו את ${whole} ל-${n} קבוצות שוות. כמה יש בכל קבוצה?`,
    solution,
    visual: { kind: 'groups', groups: n, per: q, mark: true },
    okText: `${word} מ-${whole} = ${q}`,
    praise: `${word} מ-${heNum(whole)} זה ${heNum(q)}, יפה!`,
    choices,
  };
}

/** "How many halves / thirds / quarters are there in 3?" The answer is a whole number: whole x n. */
function makeFractionCount(count: number): Exercise {
  const n = [2, 2, 3, 4, 4][rnd(0, 4)];
  const whole = n === 2 ? rnd(1, 6) : n === 3 ? rnd(1, 4) : rnd(1, 3);
  const answer = whole * n;

  const pool: Choice[] = [];
  const add = (value: number, mistake: Mistake) => value > 0 && value !== answer && pool.push({ value, correct: false, mistake });
  add(whole, 'fraction-denominator');       // answered with the number of wholes
  add(n, 'fraction-denominator');           // answered with the fraction's bottom number
  add(whole + n, 'wrong-operation');        // added instead of multiplied
  add(answer + 1, 'count-off-by-one');
  add(answer - 1, 'count-off-by-one');
  add(answer + n, 'group-off');
  const choices = buildChoices(count, answer, pool, () => ({ value: rnd(1, answer + 4), correct: false, mistake: 'count-off-by-one' }));

  const plural = FRACTION_PLURAL[n];
  const inWhole = whole === 1 ? 'בשלם אחד' : `ב-${whole} שלמים`;
  const solution = `${inWhole} יש ${heNum(answer)} ${plural}, כי ${heNum(whole)} כפול ${heNum(n)} זה ${heNum(answer)}.`;
  return {
    kind: 'eat', needed: 1, rtl: true,
    text: `כמה ${plural} יש ${inWhole}?`,
    spoken: `כמה ${plural} יש ${inWhole}?`,
    hint: `כל שלם מתחלק ל-${n} חלקים שווים. ${whole === 1 ? `כמה ${plural} צריך כדי להשלים שלם?` : `ספרו ${n} חלקים בכל אחד מ-${whole} השלמים.`}`,
    solution,
    visual: { kind: 'wholes', wholes: whole, parts: n },
    okText: `${answer} ${plural}`,
    praise: `${solution.replace(/, כי.*$/, '')}, יפה!`,
    choices,
  };
}

// ---------- decimals (bonus world) ----------

// Land of Sweets: sums in tenths (a chocolate bar has 10 squares, each is 0.1).
// Level 1: adding, and the answer is at most 1 (0.3 + 0.4). Level 2: adding and taking away, still within 1.
// Level 3 (and the boss): crossing 1 (0.7 + 0.5 = 1.2, 1.3 - 0.6 = 0.7).
function makeDecimals(count: number, level: 1 | 2 | 3 = 2): Exercise {
  const op: '+' | '-' = level === 1 ? '+' : Math.random() < (level === 2 ? 0.6 : 0.55) ? '+' : '-';
  let at: number, bt: number; // in tenths
  if (level === 1) {
    at = rnd(1, 8);
    bt = rnd(1, 10 - at);
  } else if (level === 2) {
    if (op === '+') { at = rnd(1, 8); bt = rnd(1, 10 - at); }
    else { at = rnd(3, 10); bt = rnd(1, at - 1); }
  } else if (op === '+') {
    at = rnd(2, 9);
    bt = rnd(Math.max(1, 11 - at), 9); // the sum is more than 1, at most 1.8
  } else {
    at = rnd(11, 17);
    bt = rnd(at - 9, 9); // the answer is less than 1 and at least 0.1, so the take-away crosses 1
  }
  const a = at / 10, b = bt / 10;
  const ansT = op === '+' ? at + bt : at - bt;
  const answer = ansT / 10;

  const pool: Choice[] = [];
  const add = (v: number, mistake: Mistake) => v > 0 && v < 20 && pool.push({ value: Math.round(v * 100) / 100, correct: false, mistake });
  add((ansT + 1) / 10, 'count-off-by-one');
  add((ansT - 1) / 10, 'count-off-by-one');
  add(op === '+' ? Math.abs(at - bt) / 10 : (at + bt) / 10, 'wrong-operation');
  add(ansT / 100, 'decimal-place'); // 0.07 instead of 0.7
  if (op === '+') add(Number(`0.${at}${bt}`), 'digits-joined'); // 0.34
  add(ansT, 'decimal-place'); // 7 instead of 0.7
  const choices = buildChoices(count, answer, pool, () => ({ value: rnd(1, level === 3 ? 19 : 12) / 10, correct: false, mistake: 'count-off-by-one' }), fmtDec);

  const opWord = op === '+' ? 'ועוד' : 'פחות';
  const sym = op === '+' ? '+' : '−';
  const solution = `${heDec(a)} ${opWord} ${heDec(b)} זה ${heDec(answer)}.`;
  return {
    kind: 'eat', needed: 1, rtl: false,
    text: `${fmtDec(a)} ${sym} ${fmtDec(b)} = ?`,
    spoken: `כמה זה ${heDec(a)} ${opWord} ${heDec(b)}?`,
    hint: `${at} עשיריות ${opWord} ${bt} עשיריות. כמה עשיריות יוצא? כל עשירית היא 0.1${at > 10 || ansT > 10 ? ', ו-10 עשיריות הן שלם אחד' : ''}.`,
    solution,
    visual: { kind: 'tenths', a: at, b: bt, op },
    okText: `${fmtDec(a)} ${sym} ${fmtDec(b)} = ${fmtDec(answer)}`,
    praise: `${solution.replace(/\.$/, '')}, יפה!`,
    choices,
  };
}

// ---------- sorting rules ----------

function sortExercise(p: {
  word: string; hint: string; solution: string; okText: string; praise: string;
  matches: Choice[]; others: Choice[]; count: number;
}): Exercise {
  const needed = 2;
  const choices = shuffle([...p.matches.slice(0, needed), ...p.others.slice(0, p.count - needed)]);
  return {
    kind: 'sort', needed, rtl: true,
    text: p.word, spoken: p.word,
    hint: p.hint, solution: p.solution, okText: p.okText, praise: p.praise,
    choices,
  };
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const right = (v: number, label?: string): Choice => ({ value: v, correct: true, label });
const wrong = (v: number, mistake: Mistake, label?: string): Choice => ({ value: v, correct: false, mistake, label });

function makeParity(count: number, max: number): Exercise {
  const even = Math.random() < 0.5;
  const all = range(1, max);
  const matches = shuffle(all.filter((n) => (n % 2 === 0) === even)).map((v) => right(v));
  const others = shuffle(all.filter((n) => (n % 2 === 0) !== even)).map((v) => wrong(v, 'parity'));
  const word = even ? 'זוגיים' : 'אי־זוגיים';
  return sortExercise({
    word: `אכלו רק מספרים ${word}`,
    hint: even
      ? 'מספר זוגי אפשר לחלק לזוגות בלי שאריות. הוא מסתיים ב-0, 2, 4, 6 או 8.'
      : 'במספר אי־זוגי נשאר אחד בלי זוג. הוא מסתיים ב-1, 3, 5, 7 או 9.',
    solution: even ? 'מספרים זוגיים מסתיימים ב-אפס, שתיים, ארבע, שש או שמונה.' : 'מספרים אי־זוגיים מסתיימים באחת, שלוש, חמש, שבע או תשע.',
    okText: even ? 'זוגי!' : 'אי־זוגי!',
    praise: even ? 'יפה! זה מספר זוגי' : 'יפה! זה מספר אי־זוגי',
    matches, others, count,
  });
}

function makeGreater(count: number): Exercise {
  const bigger = Math.random() < 0.5;
  const n = 10 * rnd(2, 8);
  const above = range(10, 99).filter((v) => v >= n + 4);
  const below = range(10, 99).filter((v) => v <= n - 4);
  const matches = shuffle(bigger ? above : below).map((v) => right(v));
  const others = shuffle(bigger ? below : above).map((v) => wrong(v, 'rule'));
  const word = bigger ? 'גדולים' : 'קטנים';
  return sortExercise({
    word: `אכלו רק מספרים ${word} מ-${n}`,
    hint: 'השוו קודם את העשרות. יותר עשרות אומר מספר גדול יותר.',
    solution: bigger ? `מספר גדול מ-${heNum(n)} צריך להיות יותר מ-${heNum(n)}, למשל ${heNum(n + 5)}.` : `מספר קטן מ-${heNum(n)} צריך להיות פחות מ-${heNum(n)}, למשל ${heNum(n - 5)}.`,
    okText: bigger ? 'גדול יותר!' : 'קטן יותר!',
    praise: bigger ? `יפה! זה מספר גדול מ-${heNum(n)}` : `יפה! זה מספר קטן מ-${heNum(n)}`,
    matches, others, count,
  });
}

function makeMultiples(count: number): Exercise {
  const k = [2, 3, 4, 5, 6, 7, 8, 9, 10][rnd(0, 8)];
  const multiples = range(2, 10).map((m) => k * m);
  const matches = shuffle(multiples).map((v) => right(v));
  // Near misses (one off a multiple) so the child really checks the rule.
  const near = shuffle([...new Set(multiples.flatMap((m) => [m - 1, m + 1]).filter((v) => v > 0 && v <= 100 && v % k !== 0))]);
  const others = near.map((v) => wrong(v, 'rule'));
  return sortExercise({
    word: `אכלו רק כפולות של ${k}`,
    hint: `כפולות של ${k} הן המספרים בלוח הכפל של ${k}: ${k}, ${2 * k}, ${3 * k}, ${4 * k}...`,
    solution: `כפולות של ${heNum(k)} הן ${heNum(k)}, ${heNum(2 * k)}, ${heNum(3 * k)}, ${heNum(4 * k)}, וכך הלאה.`,
    okText: 'כפולה!',
    praise: `יפה! זו כפולה של ${heNum(k)}`,
    matches, others, count,
  });
}

function makeHalf(count: number): Exercise {
  const halves = shuffle(['½', '2/4', '3/6', '4/8', '5/10']).map((l) => right(0.5, l));
  const notHalves = shuffle([
    ['⅓', 1 / 3], ['¼', 0.25], ['¾', 0.75], ['⅔', 2 / 3], ['2/6', 1 / 3], ['1/5', 0.2], ['3/4', 0.75], ['1/6', 1 / 6],
  ] as [string, number][]).map(([l, v]) => wrong(v, 'rule', l));
  return sortExercise({
    word: 'אכלו רק שברים ששווים לחצי',
    hint: 'חצי הוא חלק אחד מתוך שניים. 2/4 גם הוא חצי, כי 2 הוא חצי מ-4.',
    solution: 'חצי מתקבל כשהמספר למעלה הוא חצי מהמספר שלמטה: אחד משניים, שניים מארבעה, שלושה משישה.',
    okText: 'שווה לחצי!',
    praise: 'יפה! המספר למעלה הוא חצי מהמספר שלמטה',
    matches: halves, others: notHalves, count,
  });
}
