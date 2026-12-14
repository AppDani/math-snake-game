// What the parent report is built from. Kept small on purpose: counts per skill and per kind of mistake,
// not a log of every answer. Lives in localStorage only (nothing leaves the device).
import { store } from './store';
const KEY = 'stats';

export interface Stats {
  rounds: number;                                                    // levels finished
  skills: Record<string, { exercises: number; firstTry: number }>;   // by exercise skill (see Exercise.skill)
  mistakes: Record<string, number>;                                  // by Mistake tag
  hard: { text: string; solution: string; mistakes: number }[];      // the exercises that took the most tries
}

const empty = (): Stats => ({ rounds: 0, skills: {}, mistakes: {}, hard: [] });

export function getStats(): Stats {
  try {
    const raw = store.get(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

function save(s: Stats) {
  store.set(KEY, JSON.stringify(s));
}

/** One exercise finished: how many wrong picks it took (0 = first try). */
export function recordExercise(skill: string, mistakes: number, text: string, solution: string) {
  const s = getStats();
  const k = (s.skills[skill] ??= { exercises: 0, firstTry: 0 });
  k.exercises++;
  if (mistakes === 0) k.firstTry++;
  if (mistakes >= 2) {
    const known = s.hard.find((h) => h.text === text);
    if (known) known.mistakes += mistakes;
    else s.hard.push({ text, solution, mistakes });
    s.hard.sort((a, b) => b.mistakes - a.mistakes);
    s.hard.length = Math.min(s.hard.length, 8);
  }
  save(s);
}

export function recordMistake(tag: string | undefined) {
  if (!tag) return;
  const s = getStats();
  s.mistakes[tag] = (s.mistakes[tag] ?? 0) + 1;
  save(s);
}

export function recordRound() {
  const s = getStats();
  s.rounds++;
  save(s);
}

/** Clears progress and statistics (the child's name stays). */
export function resetProgress() {
  for (const k of [KEY, 'levelStars', 'worldStars', 'bestLength', 'skins']) store.remove(k);
}
