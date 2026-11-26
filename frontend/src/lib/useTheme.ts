'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { THEME_STORAGE_KEY, parseStoredPreference, resolveTheme, togglePreference, type Theme } from './theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function readPreference() {
  try {
    return parseStoredPreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system' as const;
  }
}

function systemDark() {
  return window.matchMedia(DARK_QUERY).matches;
}

/** Re-resolve the theme, write it to <html data-theme>, and notify subscribers. */
function apply() {
  document.documentElement.dataset.theme = resolveTheme(readPreference(), systemDark());
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.matchMedia(DARK_QUERY).addEventListener('change', apply);
    window.addEventListener('storage', apply); // another tab toggled
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.matchMedia(DARK_QUERY).removeEventListener('change', apply);
      window.removeEventListener('storage', apply);
    }
  };
}

const getSnapshot = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const getServerSnapshot = (): Theme => 'light';

/** The theme on screen, plus a toggle that remembers the choice. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback(() => {
    const next = togglePreference(readPreference(), systemDark());
    try {
      if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the toggle still works for this page view.
      document.documentElement.dataset.theme = next === 'system' ? (systemDark() ? 'dark' : 'light') : next;
      listeners.forEach((l) => l());
      return;
    }
    apply();
  }, []);
  return { theme, toggle };
}
