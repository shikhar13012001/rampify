import { describe, expect, it } from 'vitest';
import { exportButtonLabel } from './exportLimits';

describe('exportButtonLabel', () => {
  it('tells a new guest about the free export', () => expect(exportButtonLabel('guest', 1, false)).toBe('Export (1 free)'));
  it('never tells a guest they have 0 left', () => expect(exportButtonLabel('guest', 0, false)).toBe('Export'));
  it('counts down for free accounts', () => {
    expect(exportButtonLabel('free', 2, false)).toBe('Export (2 left)');
    expect(exportButtonLabel('free', 0, false)).toBe('Export (0 left)');
  });
  it('shows no count for Pro or while the plan is loading', () => {
    expect(exportButtonLabel('pro', 999, false)).toBe('Export');
    expect(exportButtonLabel('free', 0, true)).toBe('Export');
  });
});
