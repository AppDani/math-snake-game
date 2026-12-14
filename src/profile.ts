// The child's name, and the list of children who play on this device.
import { activeId, createProfile, profileIds, setActive, store, withProfile } from './store';

const KEY = 'childName';

export const getName = () => store.get(KEY) ?? '';

export function setName(name: string) {
  const n = name.trim().slice(0, 14);
  if (n) store.set(KEY, n);
  else store.remove(KEY);
}

export const nameOf = (id: string) => withProfile(id, getName);

/** How a profile is shown in lists, also before anyone typed a name for it. */
export const labelOf = (id: string) => nameOf(id) || `שחקן ${profileIds().indexOf(id) + 1}`;

/** Whether another profile already has this name (two "נועה" could not tell their snakes apart). */
export const nameTaken = (name: string, except = '') => profileIds().some((id) => id !== except && nameOf(id) === name.trim().slice(0, 14));

/** Adds a child and makes them the player. */
export function addChild(name: string) {
  setActive(createProfile());
  setName(name);
}

export const isActive = (id: string) => id === activeId();
