import { Fragment, forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Catalog, Meeting, Section, Selection } from '../types';
import { DAY_NAMES, describe, fmt, isRemote } from '../lib/time';

interface Props {
  cat: Catalog;
  sel: Selection;
  sections: Section[];
  ghost: Section[];
  conflicts: Set<string>;
  hueOf: (code: string) => number;
  title: string;
  onPick: (code: string, kind: string, id: string) => void;
  onRemove: (code: string) => void;
}

const PX_PER_MIN = 1;
const PAD_Y = 6;      // top + bottom padding of a block, px
const LINE = 13.75;   // 11px * 1.25 line-height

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

interface Pop {
  id: string;
  x: number;
  y: number;
}

export const WeekGrid = forwardRef<HTMLDivElement, Props>(function WeekGrid(
  { cat, sel, sections, ghost, conflicts, hueOf, title, onPick, onRemove },
  ref,
) {
  const [pop, setPop] = useState<Pop | null>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const [h0, h1] = cat.hours;
  const height = (h1 - h0) * 60 * PX_PER_MIN;
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const online = sections.filter((s) => s.online);
  const pickedIds = new Set(sections.map((s) => s.id));
  const ghosts = ghost.filter((g) => !pickedIds.has(g.id));

  // Close popover on outside click / Esc, or when its section is no longer picked.
  useEffect(() => {
    if (!pop) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (popRef.current?.contains(t) || t.closest('[data-sec]')) return;
      setPop(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPop(null);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pop]);

  const open = (s: Section, e: React.MouseEvent) => {
    if (pop?.id === s.id) return setPop(null);
    setPop({ id: s.id, x: e.clientX, y: e.clientY });
  };

  const popSec = pop ? cat.sections.get(pop.id) : undefined;
  // Follow the course if the user switches section from inside the popover.
  const shown = popSec && sel[popSec.course] ? cat.sections.get(sel[popSec.course][popSec.kind] ?? '') : undefined;

  return (
    <>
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
                  // Fill in priority order: code → time → title → instructor.
                  const lines = Math.floor((h - PAD_Y) / LINE);
                  const cls = [
                    'block',
                    ghost && 'ghost',
                    !ghost && conflicts.has(s.id) && 'clash',
                    !ghost && pop?.id === s.id && 'active',
                    lanes > 1 && 'narrow',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  const style = {
                    top,
                    height: h,
                    left: `calc(${(lane / lanes) * 100}% + 2px)`,
                    width: `calc(${100 / lanes}% - 4px)`,
                    ['--h' as string]: hueOf(s.course),
                  };
                  const body = (
                    <>
                      <div className="b-code">
                        {s.course} <span className="b-sec">{s.section}</span>
                      </div>
                      {lines >= 2 && (
                        <div className="b-time">
                          <span className="t-full">{fmt(m.start)}–{fmt(m.end)}</span>
                          <span className="t-short">{fmt(m.start)}</span>
                          {isRemote(m.room) && <span className="b-remote">online</span>}
                        </div>
                      )}
                      {lines >= 3 && <div className="b-line b-title">{s.title}</div>}
                      {lines >= 4 && <div className="b-line b-fac">{s.faculty}</div>}
                    </>
                  );
                  return ghost ? (
                    <div key={`${s.id}-g`} className={cls} style={style}>{body}</div>
                  ) : (
                    <button
                      key={s.id}
                      type="button"
                      data-sec={s.id}
                      className={cls}
                      style={style}
                      onClick={(e) => open(s, e)}
                      title={`${s.course} ${s.section} · ${s.title}\n${fmt(m.start)}–${fmt(m.end)}${m.room ? ` · ${m.room}` : ''}\n${s.faculty}`}
                    >
                      {body}
                    </button>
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
                <button
                  key={s.id}
                  type="button"
                  data-sec={s.id}
                  className={`chip ${pop?.id === s.id ? 'active' : ''}`}
                  style={{ ['--h' as string]: hueOf(s.course) }}
                  onClick={(e) => open(s, e)}
                >
                  <b>{s.course}</b> {s.title} · {s.ects} ECTS
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {pop && shown && (
        <Popover
          ref={popRef}
          s={shown}
          x={pop.x}
          y={pop.y}
          options={cat.courses.find((c) => c.code === shown.course)?.components[shown.kind] ?? []}
          clash={conflicts.has(shown.id)}
          onPick={(id) => {
            onPick(shown.course, shown.kind, id);
            setPop({ ...pop, id });
          }}
          onRemove={() => {
            onRemove(shown.course);
            setPop(null);
          }}
        />
      )}
    </>
  );
});

interface PopProps {
  s: Section;
  x: number;
  y: number;
  options: Section[];
  clash: boolean;
  onPick: (id: string) => void;
  onRemove: () => void;
}

const Popover = forwardRef<HTMLDivElement, PopProps>(function Popover({ s, x, y, options, clash, onPick, onRemove }, ref) {
  const W = 300;
  const inner = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(y + 8);
  const left = Math.max(8, Math.min(x + 8, window.innerWidth - W - 8));

  // Keep it on screen once its real height is known.
  useLayoutEffect(() => {
    const h = inner.current?.offsetHeight ?? 0;
    setTop(Math.max(8, Math.min(y + 8, window.innerHeight - h - 8)));
  }, [y, s.id]);

  return (
    <div
      ref={(el) => {
        inner.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      className="pop"
      style={{ left, top, width: W }}
      role="dialog"
    >
      <div className="pop-head">
        <span className="c-code">{s.course}</span>
        <span className="dim">{s.section}</span>
        <span className="pop-cr">{s.ects} ECTS</span>
      </div>
      <div className="pop-title">{s.title}</div>
      <dl className="pop-dl">
        <dt>When</dt>
        <dd>
          {s.online ? (
            'Online / distant'
          ) : (
            <ul className="pop-meet">
              {s.meetings.map((m, i) => (
                <li key={i}>
                  <span>{DAY_NAMES[m.day]} {fmt(m.start)}–{fmt(m.end)}</span>
                  {m.room && <span className={isRemote(m.room) ? 'remote' : 'dim'}>{m.room}</span>}
                </li>
              ))}
            </ul>
          )}
          {clash && <span className="warn">Time clash</span>}
        </dd>
        <dt>Instructor</dt>
        <dd>{s.faculty}</dd>
        <dt>Cap</dt>
        <dd>{s.cap === 0 ? 'TBA' : s.cap}</dd>
        {s.notes.map((n, i) => (
          <Fragment key={i}>
            <dt>Note</dt>
            <dd className="dim">{n}</dd>
          </Fragment>
        ))}
      </dl>
      {options.length > 1 && (
        <div className="pop-opts">
          {options.map((o) => (
            <button key={o.id} className={o.id === s.id ? 'on' : ''} onClick={() => onPick(o.id)}>
              <span className="seg-sec">{o.section}</span>
              <span>{describe(o.meetings)}</span>
            </button>
          ))}
        </div>
      )}
      <button className="pop-remove" onClick={onRemove}>Remove course</button>
    </div>
  );
});
