import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { catalogs, findMeta } from '../data';
import { CatalogPicker } from '../components/CatalogPicker';
import { lastCatalog, savedCount } from '../lib/storage';

export function Welcome() {
  const navigate = useNavigate();
  const last = findMeta(lastCatalog.get());
  const [choice, setChoice] = useState(last ?? catalogs[0]);
  const saved = last ? savedCount(last.id) : 0;

  useEffect(() => {
    document.title = 'nu/schedule';
  }, []);

  return (
    <main className="welcome">
      <h1>Plan your semester.</h1>
      <p className="lede">
        Pick courses, see clashes, find a timetable that works, and share it. For Nazarbayev University students.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(choice.path);
        }}
      >
        <CatalogPicker value={choice} onChange={setChoice} layout="form" />
        <button type="submit" className="primary">Open schedule builder →</button>
      </form>

      {last && saved > 0 && (
        <Link to={last.path} className="continue">
          <span className="dim">Continue</span>
          <span>
            {last.program} · {last.term}
          </span>
          <span className="dim">
            {saved} {saved === 1 ? 'course' : 'courses'} →
          </span>
        </Link>
      )}

      <p className="fine">
        Unofficial tool. Course data comes from the Office of the Registrar's published schedules — always confirm in
        the registration system.
      </p>
    </main>
  );
}
