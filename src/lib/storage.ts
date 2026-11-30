// Single place that touches localStorage, so a server-backed store can replace it later.
const PREFIX = 'nu-schedule:';

export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(PREFIX + key, value);
    } catch {
      /* private mode / quota */
    }
  },
};

export const lastCatalog = {
  get: () => store.get('catalog'),
  set: (id: string) => store.set('catalog', id),
};

/** Number of courses saved for a catalog, without loading the catalog. */
export function savedCount(catalogId: string): number {
  try {
    return Object.keys(JSON.parse(store.get(catalogId) ?? '{}')).length;
  } catch {
    return 0;
  }
}
