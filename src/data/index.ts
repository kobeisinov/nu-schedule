import type { Catalog, CatalogMeta, Course, Day, RawCatalog, Section } from '../types';
import { parseMeetings } from '../lib/time';
import META from './meta.json';

/*
 * Catalog files live at ./catalogs/<year>-<season>/<school>-<level>.json
 *   e.g. ./catalogs/2027-spring/scai-g.json  →  /schedule/2027-spring/scai/g
 * The path is the source of truth for term/school/level, so pickers can be
 * built without loading any file. Each file becomes its own lazy chunk.
 * Seasons, levels and schools are registered in ./meta.json, which
 * scripts/check-catalogs.mjs also reads to validate files before every build.
 */
const loaders = import.meta.glob<RawCatalog>('./catalogs/*/*.json', { import: 'default' });

export interface LevelInfo {
  id: string;
  label: string;
  name: string;
}
export const LEVELS: LevelInfo[] = META.levels;
const SCHOOLS: Record<string, { label: string; name: string }> = META.schools;

function parsePath(file: string): CatalogMeta {
  const m = file.match(/^\.\/catalogs\/(\d{4})-([a-z]+)\/([a-z0-9]+)-([a-z]+)\.json$/);
  if (!m) throw new Error(`Bad catalog path: ${file}`);
  const [, year, season, schoolId, levelId] = m;
  const s = META.seasons.indexOf(season);
  const level = LEVELS.find((l) => l.id === levelId);
  const school = SCHOOLS[schoolId] ?? { label: schoolId.toUpperCase(), name: schoolId.toUpperCase() };
  if (s < 0) throw new Error(`Unknown season "${season}" in ${file}`);
  if (!level) throw new Error(`Unknown level "${levelId}" in ${file}`);
  const termId = `${year}-${season}`;
  return {
    id: `${termId}-${schoolId}-${levelId}`,
    path: `/schedule/${termId}/${schoolId}/${levelId}`,
    termId,
    term: `${season[0].toUpperCase()}${season.slice(1)} ${year}`,
    termOrder: Number(year) * 10 + s,
    schoolId,
    school: school.label,
    schoolName: school.name,
    levelId,
    level: level.label,
    levelName: level.name,
    program: `${school.label} · ${level.label}`,
  };
}

const fileById = new Map<string, string>();
export const catalogs: CatalogMeta[] = Object.keys(loaders)
  .map((file) => {
    const meta = parsePath(file);
    fileById.set(meta.id, file);
    return meta;
  })
  .sort(
    (a, b) =>
      b.termOrder - a.termOrder ||
      a.school.localeCompare(b.school) ||
      LEVELS.findIndex((l) => l.id === a.levelId) - LEVELS.findIndex((l) => l.id === b.levelId),
  );

/** Terms newest first. */
export const terms = [...new Map(catalogs.map((c) => [c.termId, { termId: c.termId, term: c.term }])).values()];

/** Schools that have at least one catalog in the given term. */
export function schoolsIn(termId: string) {
  const ids = [...new Set(catalogs.filter((c) => c.termId === termId).map((c) => c.schoolId))];
  return ids.map((id) => ({ id, label: SCHOOLS[id]?.label ?? id.toUpperCase(), name: SCHOOLS[id]?.name ?? '' }));
}

export const findMeta = (id: string | null | undefined) => catalogs.find((c) => c.id === id);

export const findByParts = (termId?: string, schoolId?: string, levelId?: string) =>
  catalogs.find((c) => c.termId === termId && c.schoolId === schoolId && c.levelId === levelId);

/**
 * Best existing catalog for a (possibly impossible) combination:
 * exact match → same school, any level → any school in the term → newest catalog.
 */
export function resolve(termId: string, schoolId: string, levelId: string): CatalogMeta {
  const inTerm = catalogs.filter((c) => c.termId === termId);
  const pool = inTerm.length ? inTerm : catalogs;
  return (
    pool.find((c) => c.schoolId === schoolId && c.levelId === levelId) ??
    pool.find((c) => c.schoolId === schoolId) ??
    pool.find((c) => c.levelId === levelId) ??
    pool[0]
  );
}

const cache = new Map<string, Promise<Catalog>>();

export function loadCatalog(meta: CatalogMeta): Promise<Catalog> {
  let p = cache.get(meta.id);
  if (!p) {
    p = loaders[fileById.get(meta.id)!]().then((raw) => build(meta, raw));
    p.catch(() => cache.delete(meta.id));
    cache.set(meta.id, p);
  }
  return p;
}

function build(meta: CatalogMeta, raw: RawCatalog): Catalog {
  const sections = new Map<string, Section>();
  const byCode = new Map<string, Course>();

  for (const r of raw.sections) {
    const id = `${r.course}|${r.section}`;
    const meetings = parseMeetings(r.days, r.time, r.room);
    let s = sections.get(id);
    if (s) {
      // Another line of the same section: different days/room.
      s.meetings.push(...meetings);
      if (!s.faculty.split(', ').includes(r.faculty) && r.faculty !== 'TBA') s.faculty += `, ${r.faculty}`;
      if (r.note) s.notes.push(r.note);
    } else {
      s = {
        id,
        key: `${r.course.replace(/\s+/g, '')}-${r.section}`,
        course: r.course,
        section: r.section,
        kind: r.section.replace(/^\d+/, '') || 'L',
        title: r.title,
        us: r.us,
        ects: r.ects,
        cap: r.cap,
        faculty: r.faculty,
        meetings,
        online: false,
        notes: r.note ? [r.note] : [],
      };
      sections.set(id, s);
    }
  }

  for (const s of sections.values()) {
    s.meetings.sort((a, b) => a.day - b.day || a.start - b.start);
    s.online = s.meetings.length === 0;

    let c = byCode.get(s.course);
    if (!c) {
      c = {
        code: s.course,
        subject: s.course.split(' ')[0],
        title: s.title,
        us: s.us,
        ects: s.ects,
        components: {},
        sections: [],
        online: true,
      };
      byCode.set(s.course, c);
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
    ...meta,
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
