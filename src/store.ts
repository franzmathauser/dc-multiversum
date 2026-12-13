// "Gesehen" state, kept only in this browser (localStorage). No backend.
const KEY = 'dcmv.seen.v1'; // must differ from Marvel Multiversum (same origin)
type Listener = () => void;
const listeners = new Set<Listener>();

function load(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set(); // corrupt or blocked storage: start empty rather than crash
  }
}

let seen = load();

export const isSeen = (id: string) => seen.has(id);
export const seenIds = (): ReadonlySet<string> => seen;

export function toggleSeen(id: string): boolean {
  seen.has(id) ? seen.delete(id) : seen.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* private mode: keep in memory */ }
  listeners.forEach((fn) => fn());
  return seen.has(id);
}

export function onSeenChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// keep tabs in sync
window.addEventListener('storage', (e) => { if (e.key === KEY) { seen = load(); listeners.forEach((fn) => fn()); } });
