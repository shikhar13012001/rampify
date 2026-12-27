import { useEditorStore, type FeedbackPlace } from '@/store/editorStore';

/** Answer ids must match `answer` in api/_analyticsEvents.ts. */
export const FEEDBACK_QUESTIONS: Record<FeedbackPlace, { question: string; answers: { id: string; label: string }[] }> = {
  export: {
    question: 'Not exporting yet? What got in the way?',
    answers: [
      { id: 'clip_limits', label: 'Clip limits' },
      { id: 'simple_slow_motion', label: 'I only want slow motion' },
      { id: 'preview_choppy', label: 'Preview is choppy' },
      { id: 'needs_pro', label: 'I need a Pro feature' },
      { id: 'still_editing', label: 'Still editing' },
    ],
  },
  upgrade: {
    question: 'Not upgrading today? What got in the way?',
    answers: [
      { id: 'price', label: 'Price' },
      { id: 'try_first', label: 'I want to try it first' },
      { id: 'missing_feature', label: 'Missing a feature' },
      { id: 'just_looking', label: 'Just looking' },
    ],
  },
};

const ASKED_KEY = 'rampcut:feedback-asked';
let askedThisLoad = false;

export function markFeedbackAsked(): void {
  askedThisLoad = true;
  try { sessionStorage.setItem(ASKED_KEY, '1'); } catch { /* storage is off: the flag above covers this page load */ }
}

function alreadyAsked(): boolean {
  if (askedThisLoad) return true;
  try { return sessionStorage.getItem(ASKED_KEY) === '1'; } catch { return false; }
}

/** Shows the one-question card, at most once per visit. */
export function requestFeedback(place: FeedbackPlace): void {
  const state = useEditorStore.getState();
  if (state.feedbackPlace || alreadyAsked()) return;
  state.setFeedbackPlace(place);
}
