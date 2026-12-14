// The HTML layer over the game: exercise bar, progress, Prof. Turtle's hint, start and summary screens.
// Hebrew text lives here (in HTML), so the browser handles right-to-left and mixed numbers correctly.
import { BOSS_LEVEL } from '../config';
import { totalStars } from '../progress';
import { renderMap } from './map';
import { renderVisual } from './visual';
import { speak } from './voice';
import { openParents } from './parents';
import type { Visual } from '../math/exercises';
import { labelOf } from '../profile';
import { activeId, profileIds } from '../store';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let spokenText = '';
export { speak, speakNext, stopSpeaking } from './voice';

export function setExercise(text: string, spoken: string, rtl = false) {
  const ex = $('exercise');
  ex.textContent = text;
  // Sums are written left to right (7 + 5 = ?); a sorting rule is a Hebrew sentence.
  ex.dir = rtl ? 'rtl' : 'ltr';
  ex.classList.toggle('sort', rtl);
  spokenText = spoken;
  const bar = $('exercise-bar');
  bar.classList.remove('pop');
  void bar.offsetWidth; // restart the animation
  bar.classList.add('pop');
}

export function setProgress(done: number, total: number, level: number) {
  const dots = $('progress-dots');
  dots.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const d = document.createElement('span');
    d.className = 'dot' + (i < done ? ' done' : '');
    dots.appendChild(d);
  }
  $('progress-label').textContent = `${level === BOSS_LEVEL ? 'הבוס' : `שלב ${level}`} · תרגיל ${Math.min(done + 1, total)} מתוך ${total}`;
}

export function showFact(text: string) {
  showHint(text, false, 'עובדה: ');
}

export function showHint(text: string, strong = false, title?: string, visual?: Visual) {
  const b = $('hint-bubble');
  b.innerHTML = '';
  const t = document.createElement('span');
  t.className = 'hint-title';
  t.textContent = title ?? (strong ? 'הפתרון: ' : 'רמז: ');
  b.append(t, document.createTextNode(text));
  if (visual) {
    const v = document.createElement('div');
    v.className = 'hint-visual';
    v.innerHTML = renderVisual(visual);
    b.append(v);
  }
  $('turtle').classList.add('show');
}

export function hideHint() {
  $('turtle').classList.remove('show');
}

export function flash(kind: 'ok' | 'almost', text: string) {
  const f = $('flash');
  f.textContent = text;
  f.className = `flash show ${kind}`;
  window.setTimeout(() => (f.className = 'flash'), 900);
}

export interface SummaryInfo {
  stars: number;
  accuracy: number;
  length: number;
  best: number;
  newBest: boolean;
  hard?: { text: string; solution: string };
  gate?: string;  // why the next world is still closed, if this level was the last one before it
  title?: string; // replaces "כל הכבוד!" (e.g. after a boss)
}

/** World map: a path that climbs through the worlds, with 3 levels between each world and the next. */
export function showMap(colorKey: string, onPlay: (worldId: string, level: number) => void, onBack: () => void) {
  const draw = () => {
    $('map-star-count').textContent = String(totalStars());
    $('map-player').textContent = profileIds().length > 1 ? labelOf(activeId()) : '';
    renderMap($('map-scroll'), colorKey, (worldId, level) => {
      $('map').classList.remove('show');
      onPlay(worldId, level);
    });
  };
  draw();
  $('map-parents').onclick = () => {
    const before = activeId();
    openParents(() => {
      if (activeId() === before) return draw();
      // The profile that was playing was deleted: back home, where the next one appears.
      $('map').classList.remove('show');
      onBack();
    });
  };
  $('map-back').onclick = () => {
    $('map').classList.remove('show');
    onBack();
  };
  $('map').classList.add('show');
}

export function showSummary(s: SummaryInfo, onAgain: () => void, onMap: () => void, onNext?: () => void) {
  $('summary-title').textContent = s.title ?? 'כל הכבוד!';
  $('summary-gate').textContent = s.gate ?? '';
  $('summary-gate').classList.toggle('show', !!s.gate);
  $('summary-stars').textContent = '★'.repeat(s.stars) + '☆'.repeat(3 - s.stars);
  $('summary-text').textContent = `ענית נכון על ${s.accuracy}% מהתרגילים בניסיון הראשון.`;
  $('summary-length').textContent = s.newBest
    ? `אורך הנחש: ${s.length}. שיא אישי חדש!`
    : `אורך הנחש: ${s.length}. השיא שלך: ${s.best}.`;
  const hard = $('summary-hard');
  hard.classList.toggle('show', !!s.hard);
  if (s.hard) {
    $('summary-hard-ex').textContent = s.hard.text.replace('?', '');
    $('summary-hard-sol').textContent = s.hard.solution;
  }
  $('summary').classList.add('show');
  $('again-btn').onclick = () => {
    $('summary').classList.remove('show');
    onAgain();
  };
  $('to-map-btn').onclick = () => {
    $('summary').classList.remove('show');
    onMap();
  };
  const next = $('next-btn');
  next.style.display = onNext ? '' : 'none';
  next.onclick = () => {
    $('summary').classList.remove('show');
    onNext?.();
  };
}

/** Boost button look: 'ready', 'active' (speeding up) or 'cooling'. */
export function setBoostState(state: 'ready' | 'active' | 'cooling') {
  const b = $('boost');
  b.classList.toggle('active', state === 'active');
  b.classList.toggle('cooling', state === 'cooling');
}

export function initHud(onPause: (paused: boolean) => void, onBoost: () => void, onHome: () => void) {
  $('boost').addEventListener('pointerdown', (e) => {
    e.stopPropagation(); // don't also steer the snake toward the button
    onBoost();
  });
  $('speaker').onclick = () => speak(spokenText);
  let paused = false;
  const pauseBtn = $('pause');
  pauseBtn.onclick = () => {
    paused = !paused;
    $('paused').classList.toggle('show', paused);
    onPause(paused);
  };
  $('resume-btn').onclick = () => pauseBtn.click();
  $('home-btn').onclick = () => {
    paused = false;
    $('paused').classList.remove('show');
    onHome();
  };
}
