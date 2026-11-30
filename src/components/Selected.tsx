import type { Catalog, Selection } from '../types';
import { describe } from '../lib/time';

interface Props {
  cat: Catalog;
  sel: Selection;
  conflicts: Set<string>;
  hueOf: (code: string) => number;
  onPick: (code: string, kind: string, id: string) => void;
  onRemove: (code: string) => void;
}

const KIND_LABEL: Record<string, string> = {
  L: 'Lecture',
  Lb: 'Lab',
  CLb: 'Lab',
  R: 'Recitation',
  S: 'Seminar',
  P: 'Project',
  Th: 'Thesis',
  Int: 'Internship',
};

export function Selected({ cat, sel, conflicts, hueOf, onPick, onRemove }: Props) {
  const codes = Object.keys(sel);
  if (!codes.length) {
    return <p className="hint">Pick courses on the left. Hover one to preview it on the grid.</p>;
  }
  return (
    <ul className="selected">
      {codes.map((code) => {
        const c = cat.courses.find((x) => x.code === code);
        if (!c) return null;
        const kinds = Object.entries(c.components);
        return (
          <li key={code} style={{ ['--h' as string]: hueOf(code) }}>
            <span className="swatch" />
            <div className="sel-main">
              <div className="sel-head">
                <span className="c-code">{code}</span>
                <span className="sel-title">{c.title}</span>
              </div>
              <div className="sel-kinds">
                {kinds.map(([kind, opts]) => (
                  <div key={kind} className="seg-row">
                    {kinds.length > 1 && <span className="seg-label">{KIND_LABEL[kind] ?? kind}</span>}
                    <div className="seg">
                      {opts.map((s) => {
                        const active = sel[code]?.[kind] === s.id;
                        return (
                          <button
                            key={s.id}
                            className={`${active ? 'on' : ''} ${active && conflicts.has(s.id) ? 'clash' : ''}`}
                            onClick={() => onPick(code, kind, s.id)}
                            title={s.faculty}
                          >
                            <span className="seg-sec">{s.section}</span>
                            <span className="seg-time">{describe(s.meetings)}</span>
                            <span className="seg-fac">
                              {s.faculty}
                              {s.cap === 0 && ' · cap TBA'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <span className="sel-cr">{c.ects}</span>
            <button className="x" onClick={() => onRemove(code)} aria-label={`Remove ${code}`}>×</button>
          </li>
        );
      })}
    </ul>
  );
}
