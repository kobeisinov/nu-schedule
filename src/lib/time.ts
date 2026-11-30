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

export function parseMeetings(days: string | null, time: string | null): Meeting[] {
  if (!days || !time) return [];
  const [a, b] = time.split('-');
  const start = toMin(a);
  const end = toMin(b);
  return [...days].map((c) => {
    const day = DAY_CODES[c];
    if (day === undefined) throw new Error(`Unknown day code "${c}" in "${days}"`);
    return { day, start, end };
  });
}

export function overlaps(a: Meeting, b: Meeting): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}
