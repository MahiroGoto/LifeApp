// LifeApp — storage on the phone (localStorage, JSON).
import { makeId } from './logic.js';

const K_ENTRIES = 'lifeapp.entries.v1';
const K_LIMITS = 'lifeapp.limits.v1';

/** Read a JSON array; missing or corrupt data reads as [] (and is left untouched). */
function readArray(storage, key) {
  try {
    const v = JSON.parse(storage.getItem(key));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function createStore(storage = globalThis.localStorage) {
  const write = (key, v) => storage.setItem(key, JSON.stringify(v));
  return {
    entries: () => readArray(storage, K_ENTRIES),
    add({ ts, what, amount }) {
      const e = { id: makeId(), ts, what, amount };
      write(K_ENTRIES, [...readArray(storage, K_ENTRIES), e]);
      return e;
    },
    update(id, patch) {
      write(K_ENTRIES, readArray(storage, K_ENTRIES).map((e) => (e.id === id ? { ...e, ...patch, id } : e)));
    },
    remove(id) {
      write(K_ENTRIES, readArray(storage, K_ENTRIES).filter((e) => e.id !== id));
    },
    replaceAll(entries) {
      write(K_ENTRIES, entries);
    },
    limits: () => readArray(storage, K_LIMITS),
    saveLimits(limits) {
      write(K_LIMITS, limits);
    },
  };
}
