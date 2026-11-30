import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  useLoaderData,
  useSearchParams,
  type LoaderFunctionArgs,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';
import { findByParts, loadCatalog } from '../data';
import type { Catalog, Selection } from '../types';
import { MAX_OPTIONS, conflictIds, defaultPick, generate, selectedSections, totals } from '../lib/schedule';
import { decode, encode, load, save } from '../lib/share';
import { lastCatalog } from '../lib/storage';
import { hueFor } from '../lib/colors';
import { CourseList } from '../components/CourseList';
import { WeekGrid } from '../components/WeekGrid';
import { Selected } from '../components/Selected';

// Route module (lazy-loaded): /schedule/:term/:school/:level?s=<section keys>

export async function loader({ params }: LoaderFunctionArgs) {
  const meta = findByParts(params.term, params.school, params.level);
  if (!meta) throw new Response('Not found', { status: 404 });
  lastCatalog.set(meta.id);
  return loadCatalog(meta);
}

// Editing the schedule only changes ?s= — no need to reload the catalog.
export function shouldRevalidate({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  return currentUrl.pathname !== nextUrl.pathname && defaultShouldRevalidate;
}

export function Component() {
  const cat = useLoaderData() as Catalog;
  return <Builder key={cat.id} cat={cat} />;
}

function Builder({ cat }: { cat: Catalog }) {
  const [params, setParams] = useSearchParams();
  // A shared link (?s=…) wins over what's saved on this device.
  const [sel, setSelState] = useState<Selection>(() => decode(cat, params.get('s')) ?? load(cat));
  const [hover, setHover] = useState<string | null>(null);
  const [options, setOptions] = useState<Selection[] | null>(null);
  const [optIdx, setOptIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${cat.program} · ${cat.term} — nu/schedule`;
  }, [cat]);

  // Persist + keep URL shareable.
  useEffect(() => {
    save(cat, sel);
    const s = encode(cat, sel);
    if ((params.get('s') ?? '') === s) return;
    setParams(s ? { s } : {}, { replace: true, preventScrollReset: true });
  }, [cat, sel]); // eslint-disable-line react-hooks/exhaustive-deps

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
    setSelState(next);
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

  const pick = (code: string, kind: string, id: string) => setSel({ ...sel, [code]: { ...sel[code], [kind]: id } });

  const remove = (code: string) => {
    const next = { ...sel };
    delete next[code];
    setSel(next);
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

  return (
    <main className="layout">
      <CourseList cat={cat} selected={new Set(order)} picked={picked} onToggle={toggle} onHover={setHover} />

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
                  {options.length >= MAX_OPTIONS && '+'}
                </span>
                <button onClick={() => applyOption(options, (optIdx + 1) % options.length)} aria-label="Next">›</button>
                <button className="close" onClick={() => setOptions(null)} aria-label="Close">×</button>
              </div>
            ) : options && options.length === 0 ? (
              <span className="warn">No clash-free combination</span>
            ) : (
              <button onClick={runGenerate} disabled={!hasSel}>Find clash-free</button>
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
          title={`${cat.program} · ${cat.term} — ${ects} ECTS`}
          onPick={pick}
          onRemove={remove}
        />

        <Selected cat={cat} sel={sel} conflicts={conflicts} hueOf={hueOf} onPick={pick} onRemove={remove} />

        <footer className="foot">
          Source: Office of the Registrar, {cat.schoolName}, {cat.levelName}, {cat.term}, updated {cat.updated}. Always
          confirm in the registration system.
        </footer>
      </section>

      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
