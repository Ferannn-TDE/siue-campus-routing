import { describe, expect, it } from 'vitest';
import { parseStoredPreference, resolveTheme, togglePreference } from './theme';

describe('parseStoredPreference', () => {
  it('accepts light and dark, treats anything else as system', () => {
    expect(parseStoredPreference('light')).toBe('light');
    expect(parseStoredPreference('dark')).toBe('dark');
    expect(parseStoredPreference(null)).toBe('system');
    expect(parseStoredPreference('purple')).toBe('system');
  });
});

describe('resolveTheme', () => {
  it('follows the OS when there is no override', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('an override wins over the OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('togglePreference', () => {
  it('overrides the OS on the first toggle', () => {
    expect(togglePreference('system', false)).toBe('dark');
    expect(togglePreference('system', true)).toBe('light');
  });

  it('drops the override when toggling back to the OS setting', () => {
    expect(togglePreference('dark', false)).toBe('system');
    expect(togglePreference('light', true)).toBe('system');
  });
});
