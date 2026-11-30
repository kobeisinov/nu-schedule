import type { Day, Meeting } from '../types';

const DAY_CODES: Record<string, Day> = { M: 0, T: 1, W: 2, R: 3, F: 4, S: 5 };
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fmt(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${m.toString().padStart(2, '0')}`;
}

export function parseMeetings(days: string | null, time: string | null, room: string | null = null): Meeting[] {
  if (!days || !time) return [];
  const [a, b] = time.split('-');
  const start = toMin(a);
  const end = toMin(b);
  return [...days].map((c) => {
    const day = DAY_CODES[c];
    if (day === undefined) throw new Error(`Unknown day code "${c}" in "${days}"`);
    return { day, start, end, room };
  });
}

export function overlaps(a: Meeting, b: Meeting): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}

const DAY_LETTERS = 'MTWRFS';

export const isRemote = (room: string | null) => room?.toLowerCase() === 'online';

/** "TR 13:30–14:45", or "MW 14:00–14:50, F 14:00–14:50" when times differ by day. */
export function describe(meetings: Meeting[]): string {
  if (!meetings.length) return 'Online';
  const byTime = new Map<string, { start: number; end: number; days: Set<number> }>();
  for (const m of meetings) {
    const k = `${m.start}-${m.end}`;
    const g = byTime.get(k) ?? { start: m.start, end: m.end, days: new Set<number>() };
    g.days.add(m.day);
    byTime.set(k, g);
  }
  return [...byTime.values()]
    .sort((a, b) => Math.min(...a.days) - Math.min(...b.days))
    .map((g) => `${[...g.days].sort().map((d) => DAY_LETTERS[d]).join('')} ${fmt(g.start)}–${fmt(g.end)}`)
    .join(', ');
}
