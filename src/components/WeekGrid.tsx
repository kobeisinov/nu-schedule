import { forwardRef } from 'react';
import type { Catalog, Meeting, Section } from '../types';
import { DAY_NAMES, fmt } from '../lib/time';

interface Props {
  cat: Catalog;
  sections: Section[];
  ghost: Section[];
  conflicts: Set<string>;
  hueOf: (code: string) => number;
  title: string;
}

const PX_PER_MIN = 1;

interface Block {
  s: Section;
  m: Meeting;
  ghost: boolean;
  lane: number;
  lanes: number;
}

/** Side-by-side lanes for overlapping blocks within one day. */
function layout(items: { s: Section; m: Meeting; ghost: boolean }[]): Block[] {
  const sorted = [...items].sort((a, b) => a.m.start - b.m.start || b.m.end - a.m.end);
  const out: Block[] = [];
  let cluster: Block[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = Math.max(...cluster.map((b) => b.lane)) + 1;
    for (const b of cluster) b.lanes = n;
    out.push(...cluster);
    cluster = [];
  };
  for (const it of sorted) {
    if (cluster.length && it.m.start >= clusterEnd) flush();
    const used = new Set(cluster.filter((b) => b.m.end > it.m.start).map((b) => b.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...it, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, it.m.end);
  }
  if (cluster.length) flush();
  return out;
}

export const WeekGrid = forwardRef<HTMLDivElement, Props>(function WeekGrid(
  { cat, sections, ghost, conflicts, hueOf, title },
  ref,
) {
  const [h0, h1] = cat.hours;
  const height = (h1 - h0) * 60 * PX_PER_MIN;
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const online = sections.filter((s) => s.online);
  const ghostIds = new Set(sections.map((s) => s.id));
  const ghosts = ghost.filter((g) => !ghostIds.has(g.id));

  return (
    <div className="grid-wrap" ref={ref}>
      <div className="export-title">{title}</div>
      <div className="week" style={{ gridTemplateColumns: `var(--gutter) repeat(${cat.days.length}, minmax(0, 1fr))` }}>
        <div />
        {cat.days.map((d) => (
          <div key={d} className="day-head">{DAY_NAMES[d]}</div>
        ))}

        <div className="gutter" style={{ height }}>
          {hours.map((h) => (
            <span key={h} style={{ top: (h - h0) * 60 * PX_PER_MIN }}>{h}:00</span>
          ))}
        </div>

        {cat.days.map((d) => {
          const items = [
            ...sections.flatMap((s) => s.meetings.filter((m) => m.day === d).map((m) => ({ s, m, ghost: false }))),
            ...ghosts.flatMap((s) => s.meetings.filter((m) => m.day === d).map((m) => ({ s, m, ghost: true }))),
          ];
          return (
            <div key={d} className="day-col" style={{ height }}>
              {hours.slice(0, -1).map((h) => (
                <div key={h} className="hour-line" style={{ top: (h - h0) * 60 * PX_PER_MIN }} />
              ))}
              {layout(items).map(({ s, m, ghost, lane, lanes }) => {
                const top = (m.start - h0 * 60) * PX_PER_MIN;
                const h = (m.end - m.start) * PX_PER_MIN;
                const cls = ['block', ghost && 'ghost', !ghost && conflicts.has(s.id) && 'clash']
                  .filter(Boolean)
                  .join(' ');
                return (
                  <div
                    key={`${s.id}-${ghost}`}
                    className={cls}
                    style={{
                      top,
                      height: h,
                      left: `calc(${(lane / lanes) * 100}% + 2px)`,
                      width: `calc(${100 / lanes}% - 4px)`,
                      ['--h' as string]: hueOf(s.course),
                    }}
                    title={`${s.course} ${s.section} · ${s.title}\n${fmt(m.start)}–${fmt(m.end)} · ${s.room ?? ''}\n${s.faculty}`}
                  >
                    <div className="b-code">
                      {s.course} <span className="b-sec">{s.section}</span>
                    </div>
                    {h >= 45 && <div className="b-meta">{fmt(m.start)}–{fmt(m.end)}</div>}
                    {h >= 60 && s.room && <div className="b-meta">{s.room}</div>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {online.length > 0 && (
        <div className="online-row">
          <span className="online-label">Online / distant</span>
          <div className="online-chips">
            {online.map((s) => (
              <span key={s.id} className="chip" style={{ ['--h' as string]: hueOf(s.course) }}>
                <b>{s.course}</b> {s.title} · {s.ects} ECTS
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
