import { describe, expect, it } from 'vitest';
import { DEMO_FROM, DEMO_TO, shouldShowIntro } from './intro';

const all = () => true;
const blank = { from: null, to: null };

describe('shouldShowIntro', () => {
  it('shows on a first visit with no route in the link', () => {
    expect(shouldShowIntro(blank, false, all)).toBe(true);
  });

  it('shows only once per browser', () => {
    expect(shouldShowIntro(blank, true, all)).toBe(false);
  });

  it('stays out of the way of a shared route, even a half-filled one', () => {
    expect(shouldShowIntro({ from: 'peck_hall', to: 'lovejoy_library' }, false, all)).toBe(false);
    expect(shouldShowIntro({ from: 'peck_hall', to: null }, false, all)).toBe(false);
  });

  it('is skipped if the demo buildings are missing from the data', () => {
    expect(shouldShowIntro(blank, false, (id) => id === DEMO_FROM)).toBe(false);
    expect(shouldShowIntro(blank, false, (id) => id === DEMO_TO)).toBe(false);
  });
});
