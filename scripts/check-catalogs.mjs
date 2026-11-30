// Validates every catalog in src/data/catalogs before build.
// Seasons, levels and schools come from src/data/meta.json (shared with the app).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/data/catalogs/', import.meta.url).pathname;
const META = JSON.parse(readFileSync(new URL('../src/data/meta.json', import.meta.url), 'utf8'));
const SEASONS = META.seasons;
const LEVELS = META.levels.map((l) => l.id);
const SCHOOLS = Object.keys(META.schools);
const TOP_KEYS = ['start', 'end', 'updated', 'sections'];
const ROW_KEYS = ['course', 'section', 'title', 'us', 'ects', 'days', 'time', 'cap', 'faculty', 'room', 'note'];

const errors = [];
const warnings = [];
let files = 0;
let rows = 0;

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

for (const term of readdirSync(ROOT).sort()) {
  const dir = join(ROOT, term);
  if (!statSync(dir).isDirectory()) {
    errors.push(`${term}: files must live in a term folder like 2027-spring/`);
    continue;
  }
  const tm = term.match(/^(\d{4})-([a-z]+)$/);
  if (!tm || !SEASONS.includes(tm[2])) errors.push(`${term}/: folder must be <year>-<${SEASONS.join('|')}>`);

  for (const file of readdirSync(dir).sort()) {
    const where = `${term}/${file}`;
    const fm = file.match(/^([a-z0-9]+)-([a-z]+)\.json$/);
    if (!fm) {
      errors.push(`${where}: file must be <school>-<level>.json, lowercase`);
      continue;
    }
    if (!SCHOOLS.includes(fm[1])) errors.push(`${where}: unknown school "${fm[1]}" — add it to src/data/meta.json`);
    if (!LEVELS.includes(fm[2])) errors.push(`${where}: unknown level "${fm[2]}" (known: ${LEVELS.join(', ')})`);
    files++;

    let data;
    try {
      data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (e) {
      errors.push(`${where}: invalid JSON — ${e.message}`);
      continue;
    }
    const err = (m) => errors.push(`${where}: ${m}`);

    for (const k of Object.keys(data)) if (!TOP_KEYS.includes(k)) err(`unknown field "${k}"`);
    for (const k of ['start', 'end', 'updated']) if (!isDate(data[k])) err(`"${k}" must be YYYY-MM-DD`);
    if (isDate(data.start) && isDate(data.end) && data.start >= data.end) err('"start" must be before "end"');
    if (!Array.isArray(data.sections) || !data.sections.length) {
      err('"sections" must be a non-empty array');
      continue;
    }

    const seen = new Map();
    const byCourse = new Map();
    data.sections.forEach((s, i) => {
      rows++;
      const at = `row ${i + 1} (${s.course ?? '?'} ${s.section ?? '?'})`;
      for (const k of Object.keys(s)) if (!ROW_KEYS.includes(k)) err(`${at}: unknown field "${k}"`);
      if (typeof s.course !== 'string' || !/^[A-Z]{2,6} \d{3}[A-Z]?(-\d+)?$/.test(s.course)) err(`${at}: bad "course", expected like "CSCI 531"`);
      if (typeof s.section !== 'string' || !/^\d+[A-Za-z]*$/.test(s.section)) err(`${at}: bad "section", expected like "1L", "2Lb"`);
      if (typeof s.title !== 'string' || !s.title.trim()) err(`${at}: missing "title"`);
      for (const k of ['us', 'ects', 'cap']) if (typeof s[k] !== 'number' || s[k] < 0) err(`${at}: "${k}" must be a number ≥ 0`);
      if (typeof s.faculty !== 'string') err(`${at}: "faculty" must be a string (use "TBA")`);
      if (s.room !== null && typeof s.room !== 'string') err(`${at}: "room" must be a string or null ("online" if held online)`);
      if (s.note !== undefined && (typeof s.note !== 'string' || !s.note)) err(`${at}: "note" must be a non-empty string`);

      const online = s.days === null && s.time === null;
      if (!online) {
        if (typeof s.days !== 'string' || !/^M?T?W?R?F?S?$/.test(s.days) || !s.days) err(`${at}: "days" must be in order from MTWRFS (e.g. "MWF", "TR") or null`);
        if (typeof s.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(s.time)) err(`${at}: "time" must be "HH:MM-HH:MM" (24h) or null`);
        else if (toMin(s.time.slice(0, 5)) >= toMin(s.time.slice(6))) err(`${at}: time ends before it starts`);
      }

      // Several rows per section are allowed (different days/rooms), but they
      // must not overlap and can't mix "online/distant" with scheduled rows.
      const id = `${s.course}|${s.section}`;
      const prev = seen.get(id);
      if (prev) {
        if (online || prev.online) err(`${at}: online/distant section repeated — one row only`);
        else if (s.cap !== prev.row.cap) warnings.push(`${where}: ${at}: cap differs from earlier row of the same section`);
        if (!online && typeof s.days === 'string' && typeof s.time === 'string') {
          const [a0, a1] = [toMin(s.time.slice(0, 5)), toMin(s.time.slice(6))];
          for (const p of prev.meetings) {
            if ([...s.days].some((d) => p.days.includes(d)) && a0 < p.end && p.start < a1) {
              err(`${at}: overlaps another row of the same section`);
              break;
            }
          }
        }
      }
      const entry = prev ?? { row: s, online, meetings: [] };
      if (!online && typeof s.days === 'string' && typeof s.time === 'string' && s.time.length === 11) {
        entry.meetings.push({ days: s.days, start: toMin(s.time.slice(0, 5)), end: toMin(s.time.slice(6)) });
      }
      seen.set(id, entry);

      const first = byCourse.get(s.course);
      if (!first) byCourse.set(s.course, s);
      else {
        if (first.ects !== s.ects || first.us !== s.us) err(`${at}: credits differ from other sections of ${s.course}`);
        if (first.title !== s.title) warnings.push(`${where}: ${at}: title differs from other sections of ${s.course}`);
      }
    });
  }
}

for (const w of warnings) console.warn(`warn  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error ${e}`);
  console.error(`\n${errors.length} catalog error(s). Fix before building.`);
  process.exit(1);
}
console.log(`catalogs ok: ${files} file(s), ${rows} rows`);
