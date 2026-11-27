import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { DataProvider, useData } from './data';
import { Landing } from './landing';
import { FaqPage, FeaturesPage, HowPage } from './more';
import { Privacy, Support, Terms } from './pages';
import { Link, usePath } from './router';
import { ThemeToggle } from './ThemeToggle';
import { WebApp } from './WebApp';
import './styles.css';
import './dash.css';
import './landing.css';

const NAV: [string, string][] = [
  ['/', 'Home'],
  ['/features', 'Features'],
  ['/how', 'How it works'],
  ['/faq', 'FAQ'],
];

function Site() {
  const path = usePath();
  const { user } = useData();
  // Once the page scrolls, the bar gets a frosted background so it never floats over content.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 8);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  const page =
    path === '/features' ? (
      <FeaturesPage />
    ) : path === '/how' ? (
      <HowPage />
    ) : path === '/faq' ? (
      <FaqPage />
    ) : path === '/privacy' ? (
      <Privacy />
    ) : path === '/terms' ? (
      <Terms />
    ) : path === '/support' ? (
      <Support />
    ) : path.startsWith('/app') ? (
      <WebApp />
    ) : (
      <Landing />
    );
  // Signed in, the web app has its own header (sections, theme, account), so the site bar steps aside.
  const inApp = path.startsWith('/app') && !!user;
  return (
    <>
      {inApp ? null : (
        <header className={`bar ${scrolled ? 'scrolled' : ''}`}>
          <div className="wrap">
            <Link className="brand" to="/">
              <span className="mark" style={{ width: 30, height: 30 }} aria-hidden="true">
                <i />
              </span>
              Daily Ritual
            </Link>
            <nav aria-label="Site">
              {NAV.map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  className={`${(to === '/' ? path === '/' : path.startsWith(to)) ? 'on' : ''} ${to === '/how' ? 'hide-s' : ''}`}>
                  {label}
                </Link>
              ))}
            </nav>
            <ThemeToggle />
            <Link className={`signin-btn ${path.startsWith('/app') ? 'on' : ''}`} to="/app">
              {user ? (user.id === 'demo' ? 'Demo' : 'Your ritual') : 'Sign in'}
            </Link>
          </div>
        </header>
      )}
      <main>{page}</main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProvider>
      <Site />
    </DataProvider>
  </StrictMode>,
);
