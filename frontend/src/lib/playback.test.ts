import { describe, expect, it } from 'vitest';
import { applyAction, isTypingTarget, keyToAction } from './playback';

describe('keyToAction', () => {
  it('maps the documented shortcuts', () => {
    expect(keyToAction('ArrowLeft')).toBe('prev');
    expect(keyToAction('ArrowRight')).toBe('next');
    expect(keyToAction(' ')).toBe('toggle');
    expect(keyToAction('Home')).toBe('first');
    expect(keyToAction('End')).toBe('last');
    expect(keyToAction('a')).toBeNull();
  });
});

describe('applyAction', () => {
  it('clamps to the step range', () => {
    expect(applyAction('prev', 0, 10)).toBe(0);
    expect(applyAction('next', 9, 10)).toBe(9);
    expect(applyAction('next', 3, 10)).toBe(4);
    expect(applyAction('last', 3, 10)).toBe(9);
    expect(applyAction('first', 3, 10)).toBe(0);
    expect(applyAction('last', 0, 0)).toBe(0);
  });
});

describe('isTypingTarget', () => {
  it('detects form fields', () => {
    expect(isTypingTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'BUTTON' } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
