import type { Catalog, Selection } from '../types';

export function encode(cat: Catalog, sel: Selection): string {
  const keys = Object.values(sel)
    .flatMap((k) => Object.values(k))
    .map((id) => cat.sections.get(id)?.key)
    .filter(Boolean);
  return keys.join(',');
}

export function decode(cat: Catalog, raw: string | null): Selection | null {
  if (!raw) return null;
  const byKey = new Map([...cat.sections.values()].map((s) => [s.key.toLowerCase(), s]));
  const sel: Selection = {};
  for (const k of raw.split(',')) {
    const s = byKey.get(k.trim().toLowerCase());
    if (s) (sel[s.course] ??= {})[s.kind] = s.id;
  }
  return sel;
}

const storeKey = (id: string) => `nu-schedule:${id}`;

export function load(cat: Catalog): Selection {
  try {
    const raw = localStorage.getItem(storeKey(cat.id));
    if (!raw) return {};
    const sel = JSON.parse(raw) as Selection;
    // Drop anything that no longer exists in the catalog.
    for (const [code, kinds] of Object.entries(sel)) {
      for (const [k, id] of Object.entries(kinds)) if (!cat.sections.has(id)) delete kinds[k];
      if (!Object.keys(kinds).length) delete sel[code];
    }
    return sel;
  } catch {
    return {};
  }
}

export function save(cat: Catalog, sel: Selection) {
  try {
    localStorage.setItem(storeKey(cat.id), JSON.stringify(sel));
  } catch {
    /* private mode etc. */
  }
}
