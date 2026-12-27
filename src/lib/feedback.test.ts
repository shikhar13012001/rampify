import { beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => vi.resetModules());

it('asks at most one question per visit, whichever window closes', async () => {
  const { requestFeedback, markFeedbackAsked } = await import('./feedback');
  const { useEditorStore } = await import('@/store/editorStore');
  requestFeedback('export');
  expect(useEditorStore.getState().feedbackPlace).toBe('export');
  requestFeedback('upgrade');
  expect(useEditorStore.getState().feedbackPlace).toBe('export');
  markFeedbackAsked();
  useEditorStore.getState().setFeedbackPlace(null);
  requestFeedback('upgrade');
  expect(useEditorStore.getState().feedbackPlace).toBeNull();
});
