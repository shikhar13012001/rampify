import { trackEvent } from '@/lib/analytics';
import { matchingPresetId, PRESETS, type PresetId } from '@/lib/presets';
import type { SpeedCurve } from '@/types/editor';

interface PresetPanelProps {
  onSelect: (curve: SpeedCurve) => void;
  currentCurve?: SpeedCurve;
}

function trackPreset(presetId: PresetId, source: 'panel' | 'strip') {
  trackEvent({ name: 'preset_applied', props: { presetId, source } });
}

export function PresetPanel({ onSelect, currentCurve }: PresetPanelProps) {
  const interpType = currentCurve?.type ?? 'bezier';
  const activeId = currentCurve ? matchingPresetId(currentCurve) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Interpolation toggle */}
      <div
        style={{
          display: 'flex',
          gap: 3,
          padding: 3,
          borderRadius: 9,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--color-border)',
        }}
      >
        {(['linear', 'bezier'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={interpType === t}
            onClick={() => { if (currentCurve) onSelect({ ...currentCurve, type: t }); }}
            style={{
              flex: 1,
              padding: '5px 0',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              textTransform: 'capitalize',
              border: 'none',
              background: interpType === t
                ? 'rgba(184, 164, 237, 0.45)'
                : 'transparent',
              color: interpType === t ? '#0a0a0a' : 'var(--color-text-muted)',
              transition: 'background 0.15s, color 0.15s',
              letterSpacing: '-0.01em',
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <p style={{ margin: 0, fontSize: 11, lineHeight: 1.4, color: 'var(--color-text-muted)' }}>
        {interpType === 'bezier'
          ? 'One smooth line through your points. Speed eases in and out.'
          : 'Straight lines between your points, for hard speed changes.'}
      </p>

      {/* Preset buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
        {PRESETS.map((preset) => {
          const active = preset.id === activeId;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => { trackPreset(preset.id, 'panel'); onSelect(preset.curve); }}
              style={{
                padding: '6px 8px',
                borderRadius: 7,
                fontSize: 11,
                fontWeight: 500,
                textAlign: 'center',
                cursor: 'pointer',
                border: `1px solid ${active ? '#0a0a0a' : 'var(--color-border)'}`,
                background: active ? 'rgba(184, 164, 237, 0.45)' : 'transparent',
                color: active ? '#0a0a0a' : 'var(--color-text-muted)',
                transition: 'border-color 0.12s, background 0.12s, color 0.12s',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                letterSpacing: '-0.01em',
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Phone version: one swipeable row above the curve, so presets are not
 *  behind the panels menu. Hidden on wider screens (globals.css). */
export function PresetStrip({ onSelect, currentCurve }: PresetPanelProps) {
  const activeId = currentCurve ? matchingPresetId(currentCurve) : null;
  return (
    <div className="editor-preset-strip" role="group" aria-label="Speed presets">
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          aria-pressed={preset.id === activeId}
          onClick={() => { trackPreset(preset.id, 'strip'); onSelect(preset.curve); }}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
