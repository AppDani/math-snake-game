// The home screen: the child's snake swims in the garden, a wardrobe dresses it, one big button plays.
// The snake itself is drawn by TitleScene behind this HTML layer; `onLook` tells it what to wear.
import { SNAKE_COLORS } from '../config';
import { getName } from '../profile';
import { balance, buy, lookOf, saveColor, savedColor, SHOP, wardrobe, wear, type Look, type ShopItem, type Slot } from '../skins';
import { openParents } from './parents';
import { openWho } from './who';
import { profileIds } from '../store';
import { snakeIcon } from './snakeIcon';
import { store } from '../store';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Tab = 'color' | Slot;
let tab: Tab = 'color';
/** A locked item the child is trying on: shown on the big snake, not owned yet. */
let trying: ShopItem | undefined;
let onLook: (look: Look) => void = () => {};
let listening = false;
let asked = false; // "who is playing?" opens by itself once, when the game is first opened

const stars = (n: number) => (n === 1 ? 'כוכב אחד' : `${n} כוכבים`);

function currentLook(): Look {
  const w = wardrobe();
  return lookOf(savedColor(), trying?.slot === 'pattern' ? trying.id : w.pattern, trying?.slot === 'hat' ? trying.id : w.hat);
}

function tile(label: string, art: string, picked: boolean, onClick: () => void, price?: number): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'item' + (picked ? ' picked' : '');
  b.setAttribute('aria-pressed', String(picked));
  b.innerHTML = `${art}<span class="item-name">${label}</span>` + (price ? `<span class="price"><span class="star">★</span>${price}</span>` : '');
  b.onclick = onClick;
  return b;
}

function render() {
  const w = wardrobe();
  const grid = $('item-grid');
  grid.innerHTML = '';
  $('star-balance').textContent = String(balance());
  const name = getName();
  // The greeting doubles as the way to hand the tablet to another child.
  $('hello').textContent = name ? `שלום, ${name}!` : '';
  $('who-label').textContent = name || profileIds().length > 1 ? 'החלפה' : 'מי משחק?';
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));

  const changed = () => {
    render();
    onLook(currentLook());
  };

  if (tab === 'color') {
    for (const [key, c] of Object.entries(SNAKE_COLORS)) {
      const art = `<img src="assets/characters/snake_${key}.webp" alt="">`;
      grid.append(tile(c.name, art, key === savedColor(), () => {
        saveColor(key);
        changed();
      }));
    }
  } else {
    const slot: Slot = tab;
    const base = lookOf(savedColor(), '', '');
    grid.append(tile(slot === 'hat' ? 'בלי כובע' : 'חלק', snakeIcon(base), !w[slot] && !trying, () => {
      trying = undefined;
      wear(slot);
      changed();
    }));
    for (const item of SHOP.filter((i) => i.slot === slot)) {
      const owned = w.owned.includes(item.id);
      const picked = trying ? trying.id === item.id : w[slot] === item.id;
      const art = snakeIcon({ ...base, pattern: item.pattern, accessory: item.accessory, accColor: item.accColor });
      grid.append(tile(item.name, art, picked, () => {
        if (owned) {
          trying = undefined;
          wear(slot, item.id);
        } else trying = item;
        changed();
      }, owned ? undefined : item.price));
    }
  }

  const bar = $('buy-bar');
  bar.innerHTML = '';
  if (!trying) {
    bar.textContent = tab === 'color' ? 'כל הצבעים שלכם.' : 'לחצו על משהו כדי למדוד אותו.';
    return;
  }
  const item = trying;
  const text = document.createElement('span');
  const missing = item.price - balance();
  text.textContent = missing > 0 ? `${item.name} עולה ${stars(item.price)}. חסרים לכם עוד ${missing}.` : `${item.name} מתאים לכם?`;
  bar.append(text);
  if (missing > 0) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'buy-btn';
  b.innerHTML = `קנו ב־<span class="star">★</span>${item.price}`;
  b.onclick = () => {
    if (!buy(item)) return;
    trying = undefined;
    changed();
  };
  bar.append(b);
}

export function showHome(onPlay: (color: string) => void, preview: (look: Look) => void) {
  onLook = preview;
  trying = undefined;
  if (!listening) {
    // The parent area can change the name or wipe the progress while this screen is underneath.
    const refresh = () => {
      trying = undefined;
      $<HTMLInputElement>('calm').checked = store.get('calm') === '1';
      render();
      onLook(currentLook());
    };
    document.addEventListener('profile-changed', refresh);
    document.addEventListener('progress-reset', refresh);
    document.querySelectorAll<HTMLButtonElement>('.tab').forEach((t) => {
      t.onclick = () => {
        tab = t.dataset.tab as Tab;
        refresh(); // leaving a tab takes off whatever was only being tried on
      };
    });
    listening = true;
  }
  const calm = $<HTMLInputElement>('calm');
  calm.checked = store.get('calm') === '1';
  calm.onchange = () => store.set('calm', calm.checked ? '1' : '0');
  $('parents-btn').onclick = () => openParents();
  $('who-btn').onclick = openWho;
  $('play-btn').onclick = () => {
    $('start').classList.remove('show');
    $('stage').classList.remove('home');
    onPlay(savedColor());
  };
  render();
  onLook(currentLook());
  $('stage').classList.add('home');
  $('start').classList.add('show');
  if (!asked && profileIds().length > 1) openWho();
  asked = true;
}
