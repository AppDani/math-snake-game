// The game's voice. A line with a recorded ElevenLabs clip (public/assets/voice, made by scripts/voice.mjs)
// plays that clip; any other line is read by the browser's own Hebrew voice, if it has one.
// Clips are fetched only when needed, so they don't slow the first load, and the ElevenLabs key never reaches the game.
import { voiceKey } from './voiceKey';

let clips = new Set<string>();
fetch('assets/voice/index.json')
  .then((r) => r.json())
  .then((m: { keys: string[] }) => (clips = new Set(m.keys)))
  .catch(() => {}); // no clips recorded: the browser voice does everything

const player = new Audio();
// Phones only let an element make sound once it has been touched by a tap.
window.addEventListener('pointerdown', () => player.load(), { once: true });

/** A line waiting for the current one to end (only the latest one waits). */
let waiting: string | undefined;
let speaking = false;
/** Counts lines, so a late "ended" from a line that was cut off is ignored. */
let turn = 0;
let giveUp = 0;
let ended = () => {};

/** The line of turn `mine` is over: after a short breath, say the one that waited. */
function finished(mine: number) {
  if (mine !== turn || !speaking) return;
  speaking = false;
  window.clearTimeout(giveUp);
  giveUp = window.setTimeout(() => {
    if (mine === turn && waiting) speak(waiting);
  }, 250);
}
player.addEventListener('ended', () => ended());

function browserVoice(text: string, mine: number) {
  if (!('speechSynthesis' in window)) return finished(mine);
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'he-IL';
  u.rate = 0.9;
  u.onend = u.onerror = () => finished(mine);
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  turn++;
  speaking = false;
  waiting = undefined;
  window.clearTimeout(giveUp);
  player.pause();
  window.speechSynthesis?.cancel();
}

/** Says a line now, cutting off whatever is being said. */
export function speak(text: string) {
  stopSpeaking();
  const mine = turn;
  speaking = true;
  // Some browsers never report the end of a line: don't let that silence the one waiting.
  giveUp = window.setTimeout(() => finished(mine), 15000);
  ended = () => finished(mine);
  const key = voiceKey(text);
  if (!clips.has(key)) return browserVoice(text, mine);
  player.src = `assets/voice/${key}.mp3`;
  // AbortError just means a newer line replaced this one.
  player.play().catch((e: Error) => e.name !== 'AbortError' && browserVoice(text, mine));
}

/** Says a line after the current one ends, for the next question after "well done". */
export function speakNext(text: string) {
  if (speaking) waiting = text;
  else speak(text);
}
