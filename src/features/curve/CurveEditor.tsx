import { useEffect, useMemo, useRef, useState } from 'react';
import type { SpeedCurve } from '@/types/editor';
import { interpolateSpeed, remapTime } from '@/lib/curveMath';
import { useCurveEditor, PAD_L, PAD_R } from './useCurveEditor';

interface CurveEditorProps {
  curve: SpeedCurve;
  onChange: (curve: SpeedCurve, continuing?: boolean) => void;
  height?: number;
  minSpeed?: number;
  maxSpeed?: number;
  onMinSpeedChange?: (value: number) => void;
  onMaxSpeedChange?: (value: number) => void;
  /** When true, show a dashed overlay on curve regions below 0.5× speed. */
  showSlowMotionHint?: boolean;
  /** Absolute seconds — the selected segment's span in the source video. Used to
   *  convert the curve's normalized [0,1] time into real seconds for the tooltip,
   *  the dual input/output time axis, and the unified scrubber. */
  segmentStartTime?: number;
  segmentEndTime?: number;
  /** Absolute playback time (seconds) from the store. */
  playheadTime?: number;
}

function formatSecondsShort(seconds: number): string {
  if (!Number.isFinite(seconds)) return '--';
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function CurveEditor({
  curve,
  onChange,
  height = 140,
  minSpeed = 0,
  maxSpeed = 4,
  onMinSpeedChange,
  onMaxSpeedChange,
  showSlowMotionHint = false,
  segmentStartTime = 0,
  segmentEndTime = 0,
  playheadTime = 0,
}: CurveEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement | null>(null);
  const [width, setWidth] = useState(240);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const segmentDuration = Math.max(0, segmentEndTime - segmentStartTime);
  const playheadNorm = useMemo(() => {
    if (segmentDuration <= 0) return null;
    if (playheadTime < segmentStartTime || playheadTime > segmentEndTime) return null;
    return (playheadTime - segmentStartTime) / segmentDuration;
  }, [playheadTime, segmentStartTime, segmentEndTime, segmentDuration]);

  // Widen the graph when the curve goes past the chosen range (Whip Pan peaks
  // above 4×), so no point is ever drawn off the edge.
  const speeds = curve.points.map((p) => p.speed);
  const viewMin = Math.min(minSpeed, ...speeds);
  const viewMax = Math.max(maxSpeed, ...speeds);
  const { canvasHandlers, activePoint } = useCurveEditor(canvasRef, { curve, width, height, onChange, minSpeed: viewMin, maxSpeed: viewMax, playheadNorm });

  // Find time ranges where the curve speed is below 0.5×.
  const slowRegions = useMemo<[number, number][]>(() => {
    if (!showSlowMotionHint) return [];
    const N = 200;
    const regions: [number, number][] = [];
    let regionStart: number | null = null;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const speed = interpolateSpeed(curve, t);
      if (speed < 0.5) {
        if (regionStart === null) regionStart = t;
      } else if (regionStart !== null) {
        regions.push([regionStart, t]);
        regionStart = null;
      }
    }
    if (regionStart !== null) regions.push([regionStart, 1]);
    return regions;
  }, [curve, showSlowMotionHint]);

  const plotW = width - PAD_L - PAD_R;

  // Dual time axis: same x-positions as the plot, but the bottom row shows
  // where each input-time tick lands in *output* time — a slow region visibly
  // pushes the output numbers further apart than the (uniform) input ticks.
  const axisTicks = useMemo(() => {
    if (segmentDuration <= 0) return [];
    const FRACTIONS = [0, 0.25, 0.5, 0.75, 1];
    return FRACTIONS.map((f) => ({
      x: PAD_L + f * plotW,
      inputSec: f * segmentDuration,
      outputSec: remapTime(curve, f * segmentDuration, segmentDuration),
    }));
  }, [curve, segmentDuration, plotW]);

  const tooltipTimeSec = activePoint && segmentDuration > 0 ? activePoint.time * segmentDuration : null;

  return (
    <div ref={containerRef} style={{ width: '100%' }}>
      {/* Canvas + overlays (slow-region hint, tooltip, Y-axis speed controls) */}
      <div style={{ position: 'relative' }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Speed curve with ${curve.points.length} points, ${+Math.min(...speeds).toFixed(2)}× to ${+Math.max(...speeds).toFixed(2)}×`}
          style={{ display: 'block', width: '100%', height, borderRadius: 5, cursor: 'crosshair', touchAction: 'none' }}
          {...canvasHandlers}
        />

        {/* Slow-region dashed overlay */}
        {slowRegions.length > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              borderRadius: 5,
              overflow: 'hidden',
            }}
          >
            {slowRegions.map(([t0, t1], i) => {
              const x0 = PAD_L + t0 * plotW;
              const x1 = PAD_L + t1 * plotW;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    top: 4,
                    bottom: 4,
                    left: x0,
                    width: Math.max(x1 - x0, 2),
                    border: '1px dashed rgba(28, 228, 184, 0.45)',
                    borderRadius: 4,
                    background: 'rgba(28, 228, 184, 0.04)',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Keyframe tooltip — exact time + speed at the hovered/dragged point */}
        {activePoint && tooltipTimeSec !== null && (
          <div
            style={{
              position: 'absolute',
              left: activePoint.x,
              top: Math.max(0, activePoint.y - 34),
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
              padding: '4px 8px',
              borderRadius: 6,
              background: '#0a0a0a',
              color: '#fffaf0',
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(10,10,10,0.25)',
              zIndex: 5,
            }}
          >
            {formatSecondsShort(tooltipTimeSec)} · {activePoint.speed.toFixed(2)}x
          </div>
        )}

      </div>

      {/* Dual time axis — Input (uniform) vs Output (stretched/compressed by the curve) */}
      {axisTicks.length > 0 && (
        <div style={{ position: 'relative', height: 26, marginTop: 2 }}>
          {axisTicks.map((tick, i) => (
            <span
              key={`in-${i}`}
              style={{
                position: 'absolute',
                left: tick.x,
                transform: i === 0 ? 'none' : i === axisTicks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
                top: 0,
                fontSize: 10,
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-text-subtle)',
              }}
            >
              {formatSecondsShort(tick.inputSec)}
            </span>
          ))}
          {axisTicks.map((tick, i) => (
            <span
              key={`out-${i}`}
              style={{
                position: 'absolute',
                left: tick.x,
                transform: i === 0 ? 'none' : i === axisTicks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
                top: 13,
                fontSize: 10,
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-clay-teal-bright)',
              }}
            >
              {formatSecondsShort(tick.outputSec)}
            </span>
          ))}
          <span style={{ position: 'absolute', left: 0, top: 0, fontSize: 10, color: 'var(--color-text-subtle)' }}>
            Clip
          </span>
          <span style={{ position: 'absolute', left: 0, top: 13, fontSize: 10, color: 'var(--color-clay-teal-bright)' }}>
            Result
          </span>
        </div>
      )}

      <div className="curve-footer">
        <p>
          Click to add a point, drag to move it, double-click to remove it.
          {slowRegions.length > 0 && ' Shaded parts run below 0.5×: AI frame interpolation (Pro) smooths them.'}
        </p>
        {onMaxSpeedChange && onMinSpeedChange && (
          <div className="curve-range">
            <SpeedStepper value={viewMax} min={Math.max(1, ...speeds)} max={10} onChange={onMaxSpeedChange} label="Graph max" />
            <SpeedStepper value={viewMin} min={0.1} max={Math.min(1, ...speeds)} onChange={onMinSpeedChange} label="Graph min" />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Graph range stepper ────────────────────────────────────────────────────

function SpeedStepper({ value, min, max, onChange, label }: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Math.round(v * 10) / 10)));

  return (
    <div className="curve-stepper" role="group" aria-label={label}>
      <span aria-hidden="true">{label}</span>
      <button type="button" onClick={() => set(value - 0.1)} disabled={value <= min} aria-label={`Lower ${label.toLowerCase()}`}>−</button>
      <input
        type="number"
        value={Number(value.toFixed(1))}
        min={min}
        max={max}
        step={0.1}
        aria-label={label}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) set(n);
        }}
      />
      <button type="button" onClick={() => set(value + 0.1)} disabled={value >= max} aria-label={`Raise ${label.toLowerCase()}`}>+</button>
    </div>
  );
}
