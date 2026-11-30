import type { Catalog, Course, Day, RawCatalog, Section } from '../types';
import { parseMeetings } from '../lib/time';

// Every JSON in ./catalogs is picked up automatically.
const files = import.meta.glob<RawCatalog>('./catalogs/*.json', { eager: true, import: 'default' });

function build(raw: RawCatalog): Catalog {
  const sections = new Map<string, Section>();
  const byCode = new Map<string, Course>();

  for (const r of raw.sections) {
    const meetings = parseMeetings(r.days, r.time);
    const s: Section = {
      ...r,
      id: `${r.course}|${r.section}`,
      key: `${r.course.replace(/\s+/g, '')}-${r.section}`,
      kind: r.section.replace(/^\d+/, '') || 'L',
      meetings,
      online: meetings.length === 0,
    };
    sections.set(s.id, s);

    let c = byCode.get(r.course);
    if (!c) {
      c = {
        code: r.course,
        subject: r.course.split(' ')[0],
        title: r.title,
        us: r.us,
        ects: r.ects,
        components: {},
        sections: [],
        online: true,
      };
      byCode.set(r.course, c);
    }
    c.sections.push(s);
    (c.components[s.kind] ??= []).push(s);
    if (!s.online) c.online = false;
  }

  const courses = [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  for (const c of courses) {
    for (const list of Object.values(c.components)) {
      list.sort((a, b) => a.section.localeCompare(b.section, undefined, { numeric: true }));
    }
  }

  const all = [...sections.values()].flatMap((s) => s.meetings);
  const hasSat = all.some((m) => m.day === 5);
  const days: Day[] = hasSat ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];
  const lo = all.length ? Math.floor(Math.min(...all.map((m) => m.start)) / 60) : 9;
  const hi = all.length ? Math.ceil(Math.max(...all.map((m) => m.end)) / 60) : 18;

  return {
    id: raw.id,
    term: raw.term,
    school: raw.school,
    schoolName: raw.schoolName,
    level: raw.level,
    start: raw.start,
    end: raw.end,
    updated: raw.updated,
    courses,
    sections,
    subjects: [...new Set(courses.map((c) => c.subject))],
    days,
    hours: [Math.min(lo, 9), Math.max(hi, 18)],
  };
}

export const catalogs: Catalog[] = Object.values(files)
  .map(build)
  .sort((a, b) => b.start.localeCompare(a.start) || a.school.localeCompare(b.school));

export const getCatalog = (id: string | null) => catalogs.find((c) => c.id === id) ?? catalogs[0];
