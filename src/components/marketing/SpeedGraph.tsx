import type { ReactNode, Ref } from 'react';
import type { SpeedCurve } from '@/types/editor';
import { interpolateSpeed } from '@/lib/curveMath';

const GRID = [0.1, 0.25, 0.5, 1, 2, 4, 8];
const SAMPLES = 200;

interface SpeedGraphProps {
  curve: SpeedCurve;
  /** Describes the drawing to people who cannot see it. */
  label: string;
  height?: number;
  playheadRef?: Ref<HTMLDivElement>;
  /** Names under the left and right ends of the time axis. */
  ends?: [string, string];
  children?: ReactNode;
}

/**
 * A speed curve drawn from the same interpolateSpeed() the preview and export
 * use. Labels are HTML, not SVG text, so they stay readable at any width.
 */
export function SpeedGraph({ curve, label, height = 132, playheadRef, ends = ['Start of clip', 'End'], children }: SpeedGraphProps) {
  const speeds = Array.from({ length: SAMPLES + 1 }, (_, i) => interpolateSpeed(curve, i / SAMPLES));
  const low = Math.min(0.5, ...speeds) / 1.3;
  const high = Math.max(2, ...speeds) * 1.2;
  const y = (speed: number) => 100 * (1 - Math.log(speed / low) / Math.log(high / low));
  const path = speeds.map((s, i) => `${i ? 'L' : 'M'}${((i / SAMPLES) * 100).toFixed(2)},${y(s).toFixed(2)}`).join('');
  const grid = GRID.filter((s) => s > low && s < high);

  return (
    <div className="speed-graph" role="img" aria-label={label}>
      <div className="speed-graph-plot" style={{ height }} aria-hidden="true">
        {grid.map((s) => (
          <div key={s} className={s === 1 ? 'speed-graph-line is-real-time' : 'speed-graph-line'} style={{ top: `${y(s).toFixed(2)}%` }}>
            <span>{s}×</span>
          </div>
        ))}
        <div className="speed-graph-area">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={path} vectorEffect="non-scaling-stroke" />
          </svg>
          {children}
          {playheadRef && <div ref={playheadRef} className="speed-graph-playhead" />}
        </div>
      </div>
      <div className="speed-graph-ends" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    </div>
  );
}
