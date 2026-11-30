import { LEVELS, findByParts, resolve, schoolsIn, terms } from '../data';
import type { CatalogMeta } from '../types';

interface Props {
  value: CatalogMeta;
  onChange: (next: CatalogMeta) => void;
  /** "form" = labelled rows (welcome page), "inline" = compact (header). */
  layout?: 'inline' | 'form';
}

export function CatalogPicker({ value, onChange, layout = 'inline' }: Props) {
  const form = layout === 'form';
  const schools = schoolsIn(value.termId);

  const term =
    terms.length > 1 ? (
      <select
        className="select"
        value={value.termId}
        onChange={(e) => onChange(resolve(e.target.value, value.schoolId, value.levelId))}
        aria-label="Term"
      >
        {terms.map((t) => (
          <option key={t.termId} value={t.termId}>{t.term}</option>
        ))}
      </select>
    ) : (
      <span className="static">{value.term}</span>
    );

  const school =
    schools.length > 1 ? (
      <select
        className="select"
        value={value.schoolId}
        onChange={(e) => onChange(resolve(value.termId, e.target.value, value.levelId))}
        aria-label="School"
      >
        {schools.map((s) => (
          <option key={s.id} value={s.id} title={s.name}>
            {form && s.name ? `${s.label} — ${s.name}` : s.label}
          </option>
        ))}
      </select>
    ) : (
      <span className="static" title={value.schoolName}>
        {value.school}
        {form && <span className="static-sub"> — {value.schoolName}</span>}
      </span>
    );

  const level = (
    <div className="levels" role="radiogroup" aria-label="Level">
      {LEVELS.map((l) => {
        const target = findByParts(value.termId, value.schoolId, l.id);
        const on = l.id === value.levelId;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={on ? 'on' : ''}
            disabled={!target}
            title={target ? l.name : `${l.name} — not available yet`}
            onClick={() => target && !on && onChange(target)}
          >
            {l.label}
          </button>
        );
      })}
    </div>
  );

  if (form) {
    return (
      <div className="picker-form">
        <span className="pf-label">Term</span>
        {term}
        <span className="pf-label">School</span>
        {school}
        <span className="pf-label">Level</span>
        {level}
      </div>
    );
  }
  return (
    <div className="picker">
      {term}
      {school}
      {level}
    </div>
  );
}
