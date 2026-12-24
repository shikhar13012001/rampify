import { useState } from 'react';
import { mapBeatsToKeypoints, type BeatPattern } from '@/lib/beatMapper';
import { SpeedGraph } from './SpeedGraph';

const SECONDS = 4;
const BEATS = Array.from({ length: 7 }, (_, i) => (i + 1) * 0.5); // 120 BPM

const PATTERNS: { id: BeatPattern; name: string; says: string }[] = [
  { id: 'peak-on-beat', name: 'Peak on beat', says: 'The clip runs at 0.5× and jumps to 3× on each beat.' },
  { id: 'slow-on-beat', name: 'Slow on beat', says: 'The clip runs at 3× and drops to 0.5× on each beat.' },
  { id: 'custom', name: 'Custom', says: 'You set four speeds. Here they are 2×, 0.5×, 2× and 0.5×, repeating.' },
];

/** The curve beat sync builds, from the same function the editor calls. */
export function BeatCurve({ switcher = true }: { switcher?: boolean }) {
  const [pattern, setPattern] = useState(PATTERNS[0]);
  return (
    <figure className="ramp-preview">
      {switcher && (
        <div className="ramp-tabs" role="group" aria-label="Beat pattern">
          {PATTERNS.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === pattern.id} onClick={() => setPattern(p)}>{p.name}</button>
          ))}
        </div>
      )}
      <SpeedGraph
        curve={mapBeatsToKeypoints(BEATS, SECONDS, pattern.id)}
        height={switcher ? 220 : 132}
        ends={['0 s', `${SECONDS} s at 120 BPM`]}
        label={`${pattern.name} at 120 BPM. ${pattern.says}`}
      >
        {BEATS.map((b) => <div key={b} className="beat-tick" style={{ left: `${(b / SECONDS) * 100}%` }} />)}
      </SpeedGraph>
      <figcaption className="ramp-caption"><span>{pattern.says} Vertical lines mark the beats.</span></figcaption>
    </figure>
  );
}
