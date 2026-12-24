// Records every line the game says with ElevenLabs, into public/assets/voice.
//
//   npm run voice -- --dry-run     count the lines and characters, record nothing
//   npm run voice -- --limit=10    record only the first 10 (a cheap first listen)
//   npm run voice                  record everything that is still missing
//
// Settings come from a .env file in the project folder (never committed):
//   ELEVENLABS_API_KEY=...          required
//   ELEVENLABS_VOICE_ID=...         optional
//   ELEVENLABS_MODEL=...            optional (must support Hebrew)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { makeExercise } from '../src/math/exercises.ts';
import { voiceKey } from '../src/ui/voiceKey.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.ELEVENLABS_VOICE_ID || 'PhPWomYAknMwwIN7FAh0'; // a Hebrew storyteller (Tamar / Sarah)
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_v4';
const DIR = 'public/assets/voice';
const MANIFEST = `${DIR}/index.json`;
const dryRun = process.argv.includes('--dry-run');
const limit = Number(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1]) || Infinity;

// The exercises are random, so make very many and keep each different line once.
function collectLines() {
  const lines = new Set(['כמעט! נסו שוב']);
  // Prof. Turtle's facts about the planets.
  for (const [, fact] of readFileSync('src/scenes/GameScene.ts', 'utf8').matchAll(/fact: '([^']+)'/g)) lines.add(fact);
  // Prof. Turtle's welcome in Land of Sweets.
  for (const [, line] of readFileSync('src/scenes/GameScene.ts', 'utf8').matchAll(/WELCOME_DECIMALS = '([^']+)'/g)) lines.add(line);
  const add = (e) => [e.spoken, e.praise, e.solution].forEach((t) => lines.add(t));
  for (let i = 0; i < 60000; i++) {
    const level = 1 + (i % 3);
    for (const topic of ['plus20', 'addsub20', 'times', 'division', 'fractions', 'decimals']) add(makeExercise(4, { topic, kind: 'eat', level }));
    for (const sort of ['parity', 'greater', 'multiples', 'half']) add(makeExercise(4, { topic: 'plus20', kind: 'sort', sort }));
  }
  return [...lines].sort();
}

const lines = collectLines();
const old = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { keys: [] };
// Clips made with another voice or model are recorded again.
const same = old.voice === VOICE && old.model === MODEL;
const done = new Set(same ? old.keys.filter((k) => existsSync(`${DIR}/${k}.mp3`)) : []);
const todo = lines.filter((t) => !done.has(voiceKey(t))).slice(0, limit);
const chars = todo.reduce((n, t) => n + t.length, 0);
console.log(`${lines.length} lines in the game, ${done.size} recorded. To record now: ${todo.length} lines, ${chars} characters.`);
if (dryRun || !todo.length) process.exit(0);
if (!KEY) {
  console.error('Missing ELEVENLABS_API_KEY. Put it in a .env file in the project folder.');
  process.exit(1);
}

const save = () => writeFileSync(MANIFEST, JSON.stringify({ voice: VOICE, model: MODEL, keys: [...done] }));

async function record(text) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_22050_32`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL }),
    });
    if (r.ok) {
      writeFileSync(`${DIR}/${voiceKey(text)}.mp3`, Buffer.from(await r.arrayBuffer()));
      done.add(voiceKey(text));
      return;
    }
    // Too many requests or a passing server fault: wait and try again. Anything else is a real problem.
    if ((r.status === 429 || r.status >= 500) && attempt < 6) await new Promise((res) => setTimeout(res, attempt * 2000));
    else throw new Error(`ElevenLabs answered ${r.status}: ${(await r.text()).slice(0, 400)}`);
  }
}

let next = 0;
let failed = false;
const worker = async () => {
  while (next < todo.length && !failed) {
    try {
      await record(todo[next++]);
    } catch (e) {
      failed = true;
      console.error(e.message);
    }
    if (done.size % 25 === 0) {
      save();
      console.log(`${done.size}/${lines.length}`);
    }
  }
};
await Promise.all([worker(), worker(), worker()]);
save();
console.log(`${done.size} of ${lines.length} lines recorded.${failed ? ' Stopped on an error; run again to continue.' : ''}`);
process.exit(failed ? 1 : 0);
