import { useMemo, useState } from 'react';
import type { Catalog, Course, Section } from '../types';
import { overlaps } from '../lib/time';

interface Props {
  cat: Catalog;
  selected: Set<string>;
  picked: Section[];
  onToggle: (code: string) => void;
  onHover: (code: string | null) => void;
}

function when(c: Course): string {
  if (c.online) return 'Online';
  const lec = Object.values(c.components)[0];
  if (c.sections.length === 1 || lec.length === 1) {
    const s = lec[0];
    return `${s.days} ${s.time?.replace('-', '–')}`;
  }
  return `${c.sections.length} sections`;
}

/** True when every option for some component clashes with what's already picked. */
function blocked(c: Course, picked: Section[]): boolean {
  const others = picked.filter((p) => p.course !== c.code);
  return Object.values(c.components).some((opts) =>
    opts.every((s) => others.some((p) => p.meetings.some((m) => s.meetings.some((n) => overlaps(m, n))))),
  );
}

export function CourseList({ cat, selected, picked, onToggle, onHover }: Props) {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState<string | null>(null);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cat.courses.filter((c) => {
      if (subject && c.subject !== subject) return false;
      if (!needle) return true;
      const hay = `${c.code} ${c.code.replace(' ', '')} ${c.title} ${c.sections.map((s) => s.faculty).join(' ')}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [cat, q, subject]);

  return (
    <aside className="courses">
      <input
        className="search"
        placeholder="Search code, title, instructor"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        spellCheck={false}
      />
      <div className="subjects">
        <button className={subject === null ? 'on' : ''} onClick={() => setSubject(null)}>All</button>
        {cat.subjects.map((s) => (
          <button key={s} className={subject === s ? 'on' : ''} onClick={() => setSubject(subject === s ? null : s)}>
            {s}
          </button>
        ))}
      </div>
      <ul className="course-list" onMouseLeave={() => onHover(null)}>
        {list.map((c) => {
          const on = selected.has(c.code);
          const clash = !on && blocked(c, picked);
          return (
            <li key={c.code}>
              <button
                className={`course ${on ? 'on' : ''}`}
                onClick={() => onToggle(c.code)}
                onMouseEnter={() => onHover(c.code)}
                onFocus={() => onHover(c.code)}
                onBlur={() => onHover(null)}
              >
                <span className="c-top">
                  <span className="c-code">{c.code}</span>
                  <span className="c-cr">{c.ects} ECTS</span>
                </span>
                <span className="c-title">{c.title}</span>
                <span className="c-meta">
                  {when(c)}
                  {clash && <span className="c-clash"> · clashes</span>}
                </span>
              </button>
            </li>
          );
        })}
        {!list.length && <li className="empty">Nothing matches.</li>}
      </ul>
    </aside>
  );
}
