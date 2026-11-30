import { useEffect, useState } from 'react';
import { Link, Outlet, isRouteErrorResponse, useMatch, useNavigate, useNavigation, useRouteError } from 'react-router';
import { findByParts } from '../data';
import { CatalogPicker } from '../components/CatalogPicker';
import { store } from '../lib/storage';

type Theme = 'dark' | 'light';

function Header() {
  const [theme, setTheme] = useState<Theme>(() => (store.get('theme') as Theme) || 'dark');
  const navigate = useNavigate();
  const match = useMatch('/schedule/:term/:school/:level');
  const current = match && findByParts(match.params.term, match.params.school, match.params.level);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    store.set('theme', theme);
  }, [theme]);

  return (
    <header className="top">
      <Link to="/" className="brand">
        nu<span>/</span>schedule
      </Link>
      {current && <CatalogPicker value={current} onChange={(m) => navigate(m.path)} />}
      <div className="spacer" />
      <button className="ghost-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
    </header>
  );
}

export function Layout() {
  const busy = useNavigation().state !== 'idle';
  return (
    <div className="app">
      {busy && <div className="progress" />}
      <Header />
      <Outlet />
    </div>
  );
}

export function Fallback() {
  return (
    <div className="app">
      <div className="progress" />
    </div>
  );
}

export function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="message">
      <h1>{title}</h1>
      {children}
      <Link to="/">← Back to start</Link>
    </main>
  );
}

export function NotFound() {
  return <Message title="Page not found" />;
}

export function RouteError() {
  const err = useRouteError();
  const notFound = isRouteErrorResponse(err) && err.status === 404;
  return (
    <div className="app">
      <header className="top">
        <Link to="/" className="brand">
          nu<span>/</span>schedule
        </Link>
      </header>
      {notFound ? (
        <Message title="This schedule doesn't exist">
          <p>The term, school or level in the link isn't available.</p>
        </Message>
      ) : (
        <Message title="Something went wrong">
          <p>Refresh the page to try again.</p>
        </Message>
      )}
    </div>
  );
}
