import type { UrlState } from './urlState';

/** The route the first-visit demo races. */
export const DEMO_FROM = 'morris_university_center';
export const DEMO_TO = 'engineering_building';

export const INTRO_SEEN_KEY = 'intro-seen';

/**
 * Show the intro once per browser, and never over a route someone shared:
 * if the link names either end, the visitor came for that route instead.
 */
export function shouldShowIntro(url: Pick<UrlState, 'from' | 'to'>, seen: boolean, isBuilding: (id: string) => boolean) {
  return !seen && !url.from && !url.to && isBuilding(DEMO_FROM) && isBuilding(DEMO_TO);
}

export function readIntroSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return true; // storage blocked: don't risk showing the demo on every visit
  }
}

export function markIntroSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // nothing to do
  }
}
