export type Theme = 'light' | 'dark';
/** `system` means no stored override: follow the OS setting. */
export type ThemePreference = Theme | 'system';

export const THEME_STORAGE_KEY = 'theme';

export function parseStoredPreference(value: string | null | undefined): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(pref: ThemePreference, systemDark: boolean): Theme {
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

/**
 * The toggle flips what is on screen. If the result matches the OS setting the
 * override is dropped, so the app goes back to following the system.
 */
export function togglePreference(pref: ThemePreference, systemDark: boolean): ThemePreference {
  const next: Theme = resolveTheme(pref, systemDark) === 'dark' ? 'light' : 'dark';
  return next === resolveTheme('system', systemDark) ? 'system' : next;
}

/**
 * Runs in <head> before first paint so a dark-mode visitor never sees a white
 * flash. Kept dependency-free because it is inlined as a string.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){}})();`;
