'use client';
import { useEffect, useState } from 'react';

type T = 'light' | 'dark';

/** Light and dark. Follows the system until the visitor picks one, then remembers it. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<T | null>(null);
  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as T) || 'dark');
    const mq = matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      if (localStorage.getItem('di-theme')) return;
      const t: T = mq.matches ? 'light' : 'dark';
      document.documentElement.dataset.theme = t;
      setTheme(t);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const flip = () => {
    const next: T = theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      localStorage.setItem('di-theme', next);
      setTheme(next);
    };
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(apply);
    else apply();
  };
  const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
  return (
    <button type="button" className={`theme-toggle ${className}`} onClick={flip} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 3.75a8.25 8.25 0 0 1 0 16.5z" fill="currentColor" />
      </svg>
    </button>
  );
}
