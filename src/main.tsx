import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, redirect } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import './index.css';
import { catalogs, findMeta } from './data';
import { lastCatalog } from './lib/storage';
import { Fallback, Layout, NotFound, RouteError } from './routes/Layout';
import { Welcome } from './routes/Welcome';

const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    ErrorBoundary: RouteError,
    HydrateFallback: Fallback,
    children: [
      { index: true, Component: Welcome },
      {
        // Bare /schedule → last used (or newest) catalog.
        path: 'schedule',
        loader: () => redirect((findMeta(lastCatalog.get()) ?? catalogs[0]).path),
      },
      { path: 'schedule/:term/:school/:level', lazy: () => import('./routes/SchedulePage') },
      { path: '*', Component: NotFound },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
