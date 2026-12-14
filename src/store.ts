// Saved data, one set per child, so several children can share a tablet. Everything stays on the device.
// The first profile uses the plain key names, so progress saved before profiles existed is simply theirs.
const LIST = 'profiles';
const ACTIVE = 'activeProfile';
const FIRST = 'p1';
/** Everything that belongs to one child. A new kind of saved data must be listed here. */
const PER_CHILD = ['childName', 'levelStars', 'worldStars', 'bestLength', 'stats', 'skins', 'snakeColor', 'calm'];

export const MAX_PROFILES = 40; // a whole class

export function profileIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(LIST) || '[]') as string[];
    return ids.length ? ids : [FIRST];
  } catch {
    return [FIRST];
  }
}

export function activeId(): string {
  const ids = profileIds();
  const id = localStorage.getItem(ACTIVE) ?? '';
  return ids.includes(id) ? id : ids[0];
}

export const setActive = (id: string) => localStorage.setItem(ACTIVE, id);

/** Set while the parent area looks at another child, without changing who is playing. */
let viewing: string | undefined;

export function withProfile<T>(id: string, fn: () => T): T {
  const before = viewing;
  viewing = id;
  try {
    return fn();
  } finally {
    viewing = before;
  }
}

const keyFor = (id: string, key: string) => (id === FIRST ? key : `${id}:${key}`);
const full = (key: string) => keyFor(viewing ?? activeId(), key);

/** localStorage for the child who is playing. */
export const store = {
  get: (key: string) => localStorage.getItem(full(key)),
  set: (key: string, value: string) => localStorage.setItem(full(key), value),
  remove: (key: string) => localStorage.removeItem(full(key)),
};

export function createProfile(): string {
  const id = `p${Date.now().toString(36)}`;
  localStorage.setItem(LIST, JSON.stringify([...profileIds(), id]));
  return id;
}

export function deleteProfile(id: string) {
  const ids = profileIds();
  if (ids.length < 2) return; // there is always someone to play
  for (const k of PER_CHILD) localStorage.removeItem(keyFor(id, k));
  localStorage.setItem(LIST, JSON.stringify(ids.filter((i) => i !== id)));
}
