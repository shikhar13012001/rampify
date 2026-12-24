import { describe, expect, it } from 'vitest';
import { ignoresShortcut } from './useKeyboardShortcuts';

const el = (tagName: string, { focusVisible = false, role = '' } = {}) =>
  ({
    tagName,
    isContentEditable: false,
    getAttribute: (n: string) => (n === 'role' ? role : null),
    matches: (s: string) => s === ':focus-visible' && focusVisible,
  }) as unknown as HTMLElement;

describe('ignoresShortcut', () => {
  it('leaves typing alone', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) expect(ignoresShortcut(el(tag), 'Space', false)).toBe(true);
  });
  it('lets a keyboard user press the control they have focused', () => {
    expect(ignoresShortcut(el('BUTTON', { focusVisible: true }), 'Space', false)).toBe(true);
    expect(ignoresShortcut(el('DIV', { focusVisible: true, role: 'button' }), 'Space', false)).toBe(true);
  });
  it('still plays with Space after a mouse click on a button', () => {
    expect(ignoresShortcut(el('BUTTON'), 'Space', false)).toBe(false);
  });
  it('keeps arrows and letters working while a button has focus', () => {
    expect(ignoresShortcut(el('BUTTON', { focusVisible: true }), 'ArrowLeft', false)).toBe(false);
  });
  it('does nothing behind an open dialog', () => {
    for (const code of ['Space', 'KeyS', 'Delete']) expect(ignoresShortcut(el('BODY'), code, true)).toBe(true);
  });
});
