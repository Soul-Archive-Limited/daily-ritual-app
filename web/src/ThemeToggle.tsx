import { useEffect, useState } from 'react';

import { isDark, onThemeChange, setTheme } from './theme';

/** Light or dark, remembered in this browser (follows the system until picked). */
export function useDark() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => onThemeChange(() => setDark(isDark())), []);
  return dark;
}

export function ThemeToggle() {
  const dark = useDark();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button className="btn ghost small theme-toggle" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={label} title={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        )}
      </svg>
    </button>
  );
}

