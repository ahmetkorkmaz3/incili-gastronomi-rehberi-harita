/** The restaurants the user went to. Kept in the browser (localStorage), not sent to a server. */
const KEY = 'michelin-tr-2027:visited';

export function loadVisited(store: Pick<Storage, 'getItem'> = localStorage): Set<string> {
  try {
    const ids = JSON.parse(store.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveVisited(ids: Set<string>, store: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    store.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // Private mode or a full store: the marks stay for this visit only.
  }
}

/** Adds the id when it is not in the set, else removes it. Gives true when the id is now in the set. */
export function toggleVisited(ids: Set<string>, id: string): boolean {
  if (ids.delete(id)) return false;
  ids.add(id);
  return true;
}
