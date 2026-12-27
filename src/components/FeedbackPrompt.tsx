import { useEffect, useState } from 'react';
import { useEditorStore, type FeedbackPlace } from '@/store/editorStore';
import { trackEvent } from '@/lib/analytics';
import { FEEDBACK_QUESTIONS, markFeedbackAsked } from '@/lib/feedback';

/** One optional question per visit, in a corner card that never covers the editor. */
export function FeedbackPrompt() {
  const place = useEditorStore((s) => s.feedbackPlace);
  return place ? <FeedbackCard key={place} place={place} /> : null;
}

function FeedbackCard({ place }: { place: FeedbackPlace }) {
  const close = useEditorStore((s) => s.setFeedbackPlace);
  const [answered, setAnswered] = useState(false);
  const { question, answers } = FEEDBACK_QUESTIONS[place];

  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => close(null), 2500);
    return () => clearTimeout(timer);
  }, [answered, close]);

  return (
    <section className="feedback-card" aria-label="Quick question">
      <button type="button" className="feedback-close" aria-label="Dismiss question" onClick={() => { markFeedbackAsked(); close(null); }}>×</button>
      {answered ? (
        <p role="status">Thanks. That helps us decide what to fix next.</p>
      ) : (
        <>
          <p>{question}</p>
          <div className="feedback-answers">
            {answers.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  trackEvent({ name: 'feedback_given', props: { answer: id, source: place } });
                  markFeedbackAsked();
                  setAnswered(true);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
