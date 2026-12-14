// "Who is playing?": pick your snake, or add a child. Shown at start when a device has several children.
import { addChild, isActive, labelOf, nameTaken } from '../profile';
import { totalStars } from '../progress';
import { lookOf } from '../skins';
import { MAX_PROFILES, profileIds, setActive, withProfile } from '../store';
import { snakeIcon } from './snakeIcon';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function openWho() {
  const overlay = $('who');
  const grid = $('who-grid');
  const form = $('who-form');
  const input = $<HTMLInputElement>('who-name');
  const msg = $('who-msg');
  const close = () => overlay.classList.remove('show');
  const done = () => {
    close();
    document.dispatchEvent(new Event('profile-changed'));
  };

  const showForm = (on: boolean) => {
    form.style.display = on ? '' : 'none';
    grid.style.display = on ? 'none' : '';
    $('who-title').textContent = on ? 'איך קוראים לך?' : 'מי משחק?';
    overlay.classList.toggle('typing', on); // keeps the box above a tablet's keyboard
    if (on) {
      input.value = '';
      msg.textContent = '';
      input.focus();
    }
  };

  grid.innerHTML = '';
  for (const id of profileIds()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + (isActive(id) ? ' picked' : '');
    const { art, stars } = withProfile(id, () => ({ art: snakeIcon(lookOf()), stars: totalStars() }));
    b.innerHTML = `${art}<span class="item-name"></span><span class="who-stars"><span class="star">★</span>${stars}</span>`;
    b.querySelector('.item-name')!.textContent = labelOf(id); // a typed name is never read as HTML
    b.onclick = () => {
      setActive(id);
      done();
    };
    grid.append(b);
  }
  if (profileIds().length < MAX_PROFILES) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'item who-add';
    add.innerHTML = '<span class="who-plus" aria-hidden="true">+</span><span class="item-name">חדש/ה</span>';
    add.onclick = () => showForm(true);
    grid.append(add);
  }

  const create = () => {
    const name = input.value.trim();
    if (!name) return (msg.textContent = 'כתבו שם כדי להמשיך.');
    if (nameTaken(name)) return (msg.textContent = 'כבר יש שם כזה. אפשר להוסיף אות משם המשפחה.');
    addChild(name);
    done();
  };
  $('who-create').onclick = create;
  $('who-cancel').onclick = () => showForm(false);
  input.onkeydown = (e) => {
    if (e.key === 'Enter') create();
  };
  $('who-close').onclick = close;
  showForm(false);
  overlay.classList.add('show');
}
