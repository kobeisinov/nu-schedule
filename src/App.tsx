import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { catalogs, getCatalog } from './data';
import type { Selection } from './types';
import { conflictIds, defaultPick, generate, selectedSections, totals } from './lib/schedule';
import { decode, encode, load, save } from './lib/share';
import { hueFor } from './lib/colors';
import { CourseList } from './components/CourseList';
import { WeekGrid } from './components/WeekGrid';
import { Selected } from './components/Selected';

type Theme = 'dark' | 'light';

function initial() {
  const params = new URLSearchParams(location.search);
  const cat = getCatalog(params.get('t'));
  const fromUrl = decode(cat, params.get('s'));
  return { catId: cat.id, sel: fromUrl ?? load(cat) };
}

export default function App() {
  const [{ catId, sel }, setState] = useState(initial);
  const cat = getCatalog(catId);
  const [hover, setHover] = useState<string | null>(null);
  const [options, setOptions] = useState<Selection[] | null>(null);
  const [optIdx, setOptIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('nu-schedule:theme') as Theme) || 'dark');
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('nu-schedule:theme', theme);
  }, [theme]);

  // Persist + keep URL shareable.
  useEffect(() => {
    save(cat, sel);
    const s = encode(cat, sel);
    const params = new URLSearchParams();
    if (catalogs.length > 1) params.set('t', cat.id);
    if (s) params.set('s', s);
    const qs = params.toString().replace(/%2C/g, ',');
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }, [cat, sel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const order = Object.keys(sel);
  const hueOf = (code: string) => hueFor(code, order);
  const picked = useMemo(() => selectedSections(cat, sel), [cat, sel]);
  const conflicts = useMemo(() => conflictIds(picked), [picked]);
  const { ects, us } = totals(cat, sel);
  const ghost = hover ? cat.courses.find((c) => c.code === hover)?.sections ?? [] : [];

  const setSel = (next: Selection, keepOptions = false) => {
    setState({ catId, sel: next });
    if (!keepOptions) setOptions(null);
  };

  const toggle = (code: string) => {
    const next = { ...sel };
    if (next[code]) delete next[code];
    else {
      const c = cat.courses.find((x) => x.code === code);
      if (!c) return;
      next[code] = defaultPick(c);
    }
    setSel(next);
  };

  const pick = (code: string, kind: string, id: string) =>
    setSel({ ...sel, [code]: { ...sel[code], [kind]: id } });

  const remove = (code: string) => {
    const next = { ...sel };
    delete next[code];
    setSel(next);
  };

  const switchCatalog = (id: string) => {
    const next = getCatalog(id);
    setState({ catId: next.id, sel: load(next) });
    setOptions(null);
  };

  // Keep course order (and so colors) stable while browsing options.
  const applyOption = (opts: Selection[], i: number) => {
    const o = opts[i];
    const next: Selection = {};
    for (const code of order) if (o[code]) next[code] = o[code];
    setSel(next, true);
    setOptIdx(i);
  };

  const runGenerate = () => {
    const opts = generate(cat, order);
    setOptions(opts);
    if (opts.length) applyOption(opts, 0);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setToast('Link copied');
    } catch {
      setToast('Copy failed');
    }
  };

  const exportPng = async () => {
    const node = gridRef.current;
    if (!node) return;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    node.classList.add('exporting');
    try {
      const url = await toPng(node, { backgroundColor: bg, pixelRatio: 2 });
      const a = document.createElement('a');
      a.href = url;
      a.download = `schedule-${cat.id}.png`;
      a.click();
    } catch {
      setToast('Export failed');
    } finally {
      node.classList.remove('exporting');
    }
  };

  const hasSel = order.length > 0;
  const label = `${cat.school} · ${cat.level} · ${cat.term}`;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          nu<span>/</span>schedule
        </div>
        {catalogs.length > 1 ? (
          <select className="cat-select" value={cat.id} onChange={(e) => switchCatalog(e.target.value)}>
            {catalogs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.school} · {c.level} · {c.term}
              </option>
            ))}
          </select>
        ) : (
          <span className="cat-label">{label}</span>
        )}
        <div className="spacer" />
        <button className="ghost-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>

      <main className="layout">
        <CourseList
          cat={cat}
          selected={new Set(order)}
          picked={picked}
          onToggle={toggle}
          onHover={setHover}
        />

        <section className="board">
          <div className="toolbar">
            <div className="stats">
              <span><b>{ects}</b> ECTS</span>
              <span className="dim">{us} US cr</span>
              <span className="dim">{order.length} {order.length === 1 ? 'course' : 'courses'}</span>
              {conflicts.size > 0 && <span className="warn">time clash</span>}
            </div>
            <div className="actions">
              {options && options.length > 0 ? (
                <div className="pager">
                  <button onClick={() => applyOption(options, (optIdx - 1 + options.length) % options.length)} aria-label="Previous">‹</button>
                  <span>
                    {optIdx + 1} / {options.length}
                    {options.length >= 500 && '+'}
                  </span>
                  <button onClick={() => applyOption(options, (optIdx + 1) % options.length)} aria-label="Next">›</button>
                  <button className="close" onClick={() => setOptions(null)} aria-label="Close">×</button>
                </div>
              ) : options && options.length === 0 ? (
                <span className="warn">No clash-free combination</span>
              ) : (
                <button onClick={runGenerate} disabled={order.length < 1}>Find clash-free</button>
              )}
              <button onClick={copyLink} disabled={!hasSel}>Copy link</button>
              <button onClick={exportPng} disabled={!hasSel}>PNG</button>
              <button onClick={() => setSel({})} disabled={!hasSel}>Clear</button>
            </div>
          </div>

          <WeekGrid
            ref={gridRef}
            cat={cat}
            sel={sel}
            sections={picked}
            ghost={ghost}
            conflicts={conflicts}
            hueOf={hueOf}
            title={`${label} — ${ects} ECTS`}
            onPick={pick}
            onRemove={remove}
          />

          <Selected cat={cat} sel={sel} conflicts={conflicts} hueOf={hueOf} onPick={pick} onRemove={remove} />

          <footer className="foot">
            Source: Office of the Registrar, {cat.schoolName}, updated {cat.updated}. Always confirm in Registrar's system.
          </footer>
        </section>
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
