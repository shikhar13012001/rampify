import { useEditorStore } from '@/store/editorStore';
import { trackEvent } from '@/lib/analytics';
import { flat, matchingPresetId, STARTER_PRESET_ID } from '@/lib/presets';
import type { Segment } from '@/types/editor';

/** Says why a new clip already has a ramp on it, until the user changes the curve. */
export function StarterNotice({ segment }: { segment: Segment }) {
  const show = useEditorStore((s) => s.starterClipId !== null && s.starterClipId === s.activeClipId);
  const updateSegmentCurve = useEditorStore((s) => s.updateSegmentCurve);
  const dismiss = useEditorStore((s) => s.dismissStarter);
  if (!show || matchingPresetId(segment.curve) !== STARTER_PRESET_ID) return null;

  return (
    <div className="starter-notice" role="status">
      <p>Your clip starts with the Hero Moment ramp. Press play, then drag the line or pick another preset.</p>
      <button
        type="button"
        onClick={() => {
          trackEvent({ name: 'preset_applied', props: { presetId: 'flat', source: 'starter_removed' } });
          updateSegmentCurve(segment.id, flat);
          dismiss();
        }}
      >
        Use normal speed
      </button>
      <button type="button" aria-label="Dismiss" onClick={dismiss}>×</button>
    </div>
  );
}
