// Cache em memoria para consultas pesadas e pouco volateis (metadados e lookups).
const store = new Map();
const DEFAULT_TTL_MS = 60 * 1000;

export async function cached(key, loader, ttlMs = DEFAULT_TTL_MS) {
  const hit = store.get(key);
  const now = Date.now();
  if (hit && hit.expires > now) return hit.value;
  if (hit && hit.pending) return hit.pending;

  const pending = loader().then((value) => {
    store.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  }).catch((err) => {
    store.delete(key);
    throw err;
  });
  store.set(key, { pending, expires: 0 });
  return pending;
}

export function invalidateCache() {
  store.clear();
}
