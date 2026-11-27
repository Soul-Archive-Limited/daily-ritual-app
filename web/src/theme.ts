// Light, dark, or follow the system (the default). Saved in this browser only.
export type Theme = 'light' | 'dark';

const media = () => matchMedia('(prefers-color-scheme: dark)');

export function pickedTheme(): Theme | null {
  try {
    const t = localStorage.getItem('theme');
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}

/** The theme on screen now. */
export const isDark = () => (pickedTheme() ?? (media().matches ? 'dark' : 'light')) === 'dark';

export function setTheme(t: Theme | null) {
  try {
    if (t) localStorage.setItem('theme', t);
    else localStorage.removeItem('theme');
  } catch {}
  const root = document.documentElement;
  if (t) root.setAttribute('data-theme', t);
  else root.removeAttribute('data-theme');
  // The browser bar follows too.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    if (t) {
      m.setAttribute('content', t === 'dark' ? '#0E0E12' : '#F1F1F4');
      m.removeAttribute('media');
    }
  });
  window.dispatchEvent(new Event('themechange'));
}

/** Re-render when the theme changes (picked here, or the system's when nothing is picked). */
export function onThemeChange(fn: () => void) {
  const m = media();
  m.addEventListener('change', fn);
  window.addEventListener('themechange', fn);
  return () => {
    m.removeEventListener('change', fn);
    window.removeEventListener('themechange', fn);
  };
}
