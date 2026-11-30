import type { Catalog, Course, Section, Selection } from '../types';
import { overlaps } from './time';

export function selectedSections(cat: Catalog, sel: Selection): Section[] {
  return Object.values(sel)
    .flatMap((byKind) => Object.values(byKind))
    .map((id) => cat.sections.get(id))
    .filter((s): s is Section => !!s);
}

/** Section ids that clash with at least one other selected section. */
export function conflictIds(sections: Section[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < sections.length; i++) {
    for (let j = i + 1; j < sections.length; j++) {
      const a = sections[i];
      const b = sections[j];
      if (a.meetings.some((m) => b.meetings.some((n) => overlaps(m, n)))) {
        out.add(a.id);
        out.add(b.id);
      }
    }
  }
  return out;
}

/** Default pick for a newly added course: first section of each kind. */
export function defaultPick(course: Course): Record<string, string> {
  return Object.fromEntries(Object.entries(course.components).map(([k, list]) => [k, list[0].id]));
}

/** How many clash-free options to rank, and how many to return. */
const COLLECT = 20_000;
export const MAX_OPTIONS = 300;

/**
 * Clash-free combinations of sections for the chosen courses, best first:
 * fewest days on campus, then least idle time between classes.
 * Collects up to COLLECT before ranking so "best" is meaningful on large catalogs.
 */
export function generate(cat: Catalog, codes: string[]): Selection[] {
  const slots: { code: string; kind: string; options: Section[] }[] = [];
  for (const code of codes) {
    const c = cat.courses.find((x) => x.code === code);
    if (!c) continue;
    for (const [kind, options] of Object.entries(c.components)) slots.push({ code, kind, options });
  }
  // Fewest options first prunes faster.
  slots.sort((a, b) => a.options.length - b.options.length);

  const results: Section[][] = [];
  const picked: Section[] = [];
  let explored = 0;

  const walk = (i: number) => {
    if (results.length >= COLLECT || ++explored > 500_000) return;
    if (i === slots.length) {
      results.push([...picked]);
      return;
    }
    for (const s of slots[i].options) {
      const clash = picked.some((p) => p.meetings.some((m) => s.meetings.some((n) => overlaps(m, n))));
      if (clash) continue;
      picked.push(s);
      walk(i + 1);
      picked.pop();
    }
  };
  walk(0);

  return results
    .map((secs) => ({ secs, score: score(secs) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_OPTIONS)
    .map(({ secs }) => {
      const sel: Selection = {};
      for (const s of secs) (sel[s.course] ??= {})[s.kind] = s.id;
      return sel;
    });
}

function score(secs: Section[]): number {
  const byDay = new Map<number, { start: number; end: number }[]>();
  for (const s of secs) for (const m of s.meetings) {
    const list = byDay.get(m.day) ?? [];
    list.push(m);
    byDay.set(m.day, list);
  }
  let gaps = 0;
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) gaps += Math.max(0, list[i].start - list[i - 1].end);
  }
  return byDay.size * 10_000 + gaps;
}

export function totals(cat: Catalog, sel: Selection) {
  let ects = 0;
  let us = 0;
  for (const code of Object.keys(sel)) {
    const c = cat.courses.find((x) => x.code === code);
    if (c) {
      ects += c.ects;
      us += c.us;
    }
  }
  return { ects, us };
}
