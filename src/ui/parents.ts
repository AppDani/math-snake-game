// The parent area: a small adult gate, then the child's name, a report and a reset button.
// Hebrew text lives in HTML strings here so the browser handles right-to-left.
import { LEVELS_PER_WORLD, WORLDS } from '../config';
import { labelOf, nameOf, nameTaken, setName } from '../profile';
import { activeId, deleteProfile, profileIds, withProfile } from '../store';
import { totalStars } from '../progress';
import { getStats, resetProgress } from '../stats';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const SKILL_NAMES: Record<string, string> = {
  plus20: 'חיבור עד 20', add10: 'חיבור וחיסור עד 10', add20: 'חיבור וחיסור עד 20', addsub20: 'חיבור וחיסור עד 20', add100: 'חיבור וחיסור עד 100',
  times: 'כפל', timesdiv: 'כפל וחילוק', division: 'חילוק', fractions: 'שברים', decimals: 'עשרוניים', sort: 'מיון (זוגי, כפולות, גדול וקטן)',
};

/** What each kind of wrong answer tells the parent. */
const MISTAKES: Record<string, { name: string; meaning: string }> = {
  'count-off-by-one': { name: 'פספוס של אחד', meaning: 'התשובה קרובה אבל לא מדויקת: כדאי לספור לאט, עם האצבעות או עם הקווים בישר המספרים.' },
  'wrong-operation': { name: 'פעולה הפוכה', meaning: 'חיבור במקום חיסור או כפל (או להפך). כדאי לקרוא שוב את סימן הפעולה לפני שבוחרים.' },
  'digits-joined': { name: 'הדבקת ספרות', meaning: 'שני המספרים הודבקו למספר אחד (5 ו-3 הפכו ל-53). ייצוג עם קוביות ומוטות עשרות עוזר.' },
  'digits-swapped': { name: 'היפוך ספרות', meaning: 'העשרות והאחדות התחלפו (34 במקום 43). כדאי לחזור על ערך המקום.' },
  'ten-off': { name: 'טעות בעשרת', meaning: 'שכחו להוסיף או להוריד עשר. בעיה נפוצה במעבר עשרת, והאימון הוא "להשלים ל-10 קודם".' },
  'group-off': { name: 'קבוצה אחת יותר או פחות', meaning: 'בכפל נספרה קבוצה אחת יותר או פחות. מערך של שורות ועמודות עוזר לראות את זה.' },
  'fraction-denominator': { name: 'בלבול במכנה', meaning: 'המספר שלמטה בשבר (חצי, שליש, רבע) לא הובן. כדאי לחלק חפצים אמיתיים לחלקים שווים.' },
  'decimal-place': { name: 'מיקום הנקודה העשרונית', meaning: '0.7 הפך ל-7 או ל-0.07. כדאי לחזור על עשיריות כעל עשרה חלקים של שלם.' },
  parity: { name: 'זוגי ואי־זוגי', meaning: 'מספר זוגי מתחלק לזוגות בלי שארית. הוא נגמר ב-0, 2, 4, 6 או 8.' },
  rule: { name: 'כלל המיון', meaning: 'נבחר כדור שלא מתאים לכלל (כפולה, גדול מ-N או שבר ששווה לחצי).' },
};

function gate(onOk: () => void) {
  const a = 12 + Math.floor(Math.random() * 8), b = 3 + Math.floor(Math.random() * 7);
  $('parents-gate-q').textContent = `${a} × ${b} = ?`;
  const input = $<HTMLInputElement>('parents-gate-input');
  const msg = $('parents-gate-msg');
  input.value = '';
  msg.textContent = '';
  // Typing works (digits only), and so does an on-screen number pad: handy on a tablet.
  input.oninput = () => (input.value = input.value.replace(/\D/g, '').slice(0, 3));
  const pad = $('parents-keypad');
  pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map((k) => `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'מחיקה' : k === '✓' ? 'כניסה' : k}">${k}</button>`).join('');
  pad.onclick = (e) => {
    const k = (e.target as HTMLElement).closest('button')?.dataset.k;
    if (k === undefined) return;
    if (k === '✓') return check();
    input.value = k === '⌫' ? input.value.slice(0, -1) : (input.value + k).slice(0, 3);
    input.focus();
  };
  const check = () => {
    if (Number(input.value) === a * b) return onOk();
    msg.textContent = 'לא מדויק, נסו שוב.';
    input.value = '';
    input.focus();
  };
  $('parents-gate-go').onclick = check;
  // Keys count even after a click elsewhere took the focus off the box.
  document.onkeydown = (e) => {
    if (!$('parents').classList.contains('show') || $('parents-gate').style.display === 'none') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault(); // or a focused button would be pressed as well
      return check();
    }
    if (document.activeElement === input) return;
    if (/^[0-9]$/.test(e.key)) input.value = (input.value + e.key).slice(0, 3);
    else if (e.key === 'Backspace') input.value = input.value.slice(0, -1);
    else return;
    input.focus();
    e.preventDefault();
  };
  setTimeout(() => input.focus(), 50);
}

function bar(pct: number) {
  return `<div class="p-bar"><div class="p-fill" style="width:${pct}%"></div></div>`;
}

function renderReport() {
  const s = getStats();
  const skills = Object.entries(s.skills).sort((a, b) => b[1].exercises - a[1].exercises);
  const answered = skills.reduce((n, [, k]) => n + k.exercises, 0);
  const firstTry = skills.reduce((n, [, k]) => n + k.firstTry, 0);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const maxStars = WORLDS.filter((w) => w.playable).length * LEVELS_PER_WORLD * 3;
  const mistakes = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]);

  const root = $('parents-report');
  if (!answered) {
    root.innerHTML = '<p class="p-empty">עוד אין נתונים. אחרי הסבב הראשון יופיע כאן דו״ח.</p>';
    return;
  }
  root.innerHTML = `
    <div class="p-tiles">
      <div class="p-tile"><b>${s.rounds}</b><span>שלבים הושלמו</span></div>
      <div class="p-tile"><b>${answered}</b><span>תרגילים נפתרו</span></div>
      <div class="p-tile"><b>${pct(firstTry, answered)}%</b><span>נכון בניסיון ראשון</span></div>
      <div class="p-tile"><b>${totalStars()}/${maxStars}</b><span>כוכבים</span></div>
    </div>
    <h3>לפי נושא</h3>
    ${skills.map(([k, v]) => `<div class="p-row"><span class="p-name">${esc(SKILL_NAMES[k] ?? k)}</span>${bar(pct(v.firstTry, v.exercises))}<span class="p-num">${pct(v.firstTry, v.exercises)}% מתוך ${v.exercises}</span></div>`).join('')}
    <h3>סוגי הטעויות</h3>
    ${mistakes.length ? mistakes.slice(0, 5).map(([k, n]) => { const m = MISTAKES[k]; return `<div class="p-mistake"><b>${esc(m?.name ?? k)}</b> <span>(${n})</span><p>${esc(m?.meaning ?? '')}</p></div>`; }).join('') : '<p class="p-empty">עדיין לא נרשמו טעויות.</p>'}
    ${s.hard.length ? `<h3>התרגילים הקשים</h3><div class="p-hard">${s.hard.slice(0, 5).map((h) => `<div dir="ltr"><b>${esc(h.text.replace('?', '').trim())}</b></div>`).join('')}</div>` : ''}`;
}

/** `onClose` runs when the area is closed, so the screen underneath can redraw. */
export function openParents(onClose?: () => void) {
  const overlay = $('parents');
  overlay.classList.add('show');
  $('parents-gate').style.display = '';
  $('parents-main').style.display = 'none';
  $('parents-close').onclick = () => {
    overlay.classList.remove('show');
    onClose?.();
  };
  gate(() => {
    $('parents-gate').style.display = 'none';
    $('parents-main').style.display = '';
    show(activeId());
  });
}

const changed = () => document.dispatchEvent(new Event('profile-changed'));

/** A button that asks to be pressed twice before doing something that can't be undone. */
function twice(button: HTMLElement, label: string, ask: string, action: () => void) {
  button.textContent = label;
  let armed = false;
  let timer = 0;
  button.onclick = () => {
    window.clearTimeout(timer);
    if (!armed) {
      armed = true;
      button.textContent = ask;
      timer = window.setTimeout(() => {
        armed = false;
        button.textContent = label;
      }, 5000);
      return;
    }
    armed = false;
    button.textContent = label;
    action();
  };
}

/** One child's name, report, reset and delete. With several children, chips at the top switch between them. */
function show(id: string) {
  const kids = $('parents-kids');
  kids.innerHTML = '';
  if (profileIds().length > 1) {
    for (const other of profileIds()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = labelOf(other);
      b.setAttribute('aria-pressed', String(other === id));
      b.onclick = () => show(other);
      kids.append(b);
    }
  }

  const name = $<HTMLInputElement>('parents-name');
  const save = $('parents-save');
  const reset = () => {
    save.textContent = 'שמירה';
    save.classList.remove('saved');
  };
  name.value = nameOf(id);
  reset();
  const doSave = () => {
    if (name.value.trim() && nameTaken(name.value, id)) {
      save.textContent = 'השם תפוס';
      return;
    }
    withProfile(id, () => setName(name.value));
    changed();
    show(id);
    save.textContent = 'נשמר ✓';
    save.classList.add('saved');
  };
  name.oninput = reset;
  // Braces matter: a key handler that returns false makes the browser drop the keystroke.
  name.onkeydown = (e) => {
    if (e.key === 'Enter') doSave();
  };
  save.onclick = doSave;
  withProfile(id, renderReport);

  twice($('parents-reset'), 'איפוס התקדמות ונתונים', 'בטוחים? לחצו שוב כדי למחוק את הכוכבים, הקניות והדו״ח', () => {
    withProfile(id, resetProgress);
    changed();
    show(id);
  });
  const del = $('parents-delete');
  del.style.display = profileIds().length > 1 ? '' : 'none';
  twice(del, 'מחיקת הפרופיל', `בטוחים? לחצו שוב כדי למחוק את ${labelOf(id)}`, () => {
    deleteProfile(id);
    changed();
    show(activeId());
  });
}
