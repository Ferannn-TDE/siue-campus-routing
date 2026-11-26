export type PlaybackAction = 'prev' | 'next' | 'toggle' | 'first' | 'last';

/** Keyboard shortcuts for the step player. Returns null for keys it ignores. */
export function keyToAction(key: string): PlaybackAction | null {
  switch (key) {
    case 'ArrowLeft':
      return 'prev';
    case 'ArrowRight':
      return 'next';
    case ' ':
    case 'k':
      return 'toggle';
    case 'Home':
      return 'first';
    case 'End':
      return 'last';
    default:
      return null;
  }
}

/** Shortcuts must not fire while the user is typing in a field. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
}

export function applyAction(action: Exclude<PlaybackAction, 'toggle'>, index: number, total: number): number {
  const last = Math.max(0, total - 1);
  switch (action) {
    case 'prev':
      return Math.max(0, index - 1);
    case 'next':
      return Math.min(last, index + 1);
    case 'first':
      return 0;
    case 'last':
      return last;
  }
}
