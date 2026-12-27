import { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import type { RefObject } from 'react';
import type { SpeedCurve, SpeedPoint } from '@/types/editor';
import { interpolateSpeed, MIN_SPEED, MAX_SPEED } from '@/lib/curveMath';

// ─── Layout constants ─────────────────────────────────────────────────────────
// Exported so CurveEditor.tsx can align HTML overlays (tooltip, Y-axis speed
// controls, scrubber connector) pixel-for-pixel with the canvas drawing.
export const PAD_L = 34;
export const PAD_R = 8;
export const PAD_T = 8;
export const PAD_B = 8;
const HIT_R = 10;
const TOUCH_HIT_R = 24;
const DOUBLE_PRESS_MS = 350;
const SAMPLES = 200;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ActivePoint {
  index: number;
  time: number;
  speed: number;
  x: number;
  y: number;
}

export interface CurveEditorOptions {
  curve: SpeedCurve;
  width: number;
  height: number;
  /** `continuing` is true for every update after the first in one drag. */
  onChange: (curve: SpeedCurve, continuing?: boolean) => void;
  minSpeed: number;
  maxSpeed: number;
  /** Normalized [0,1] playhead position within this curve's segment, or null when the
   *  playhead is outside the segment (or there is no active segment). */
  playheadNorm: number | null;
}

interface DragState {
  index: number;
  isEndpoint: boolean;
  /** Already has an undo step, so further moves must not add one. */
  recorded: boolean;
}

// ─── Coordinate utilities ─────────────────────────────────────────────────────

function makeCoords(width: number, height: number, viewMin: number, viewMax: number) {
  const plotW = width - PAD_L - PAD_R;
  const plotH = height - PAD_T - PAD_B;
  const range = viewMax - viewMin;

  const toCanvas = (time: number, speed: number) => ({
    x: PAD_L + time * plotW,
    y: PAD_T + plotH - ((Math.min(speed, viewMax) - viewMin) / range) * plotH,
  });

  const fromCanvas = (cx: number, cy: number) => ({
    time: Math.max(0, Math.min(1, (cx - PAD_L) / plotW)),
    speed: Math.max(MIN_SPEED, Math.min(MAX_SPEED,
      viewMin + (1 - (cy - PAD_T) / plotH) * range
    )),
  });

  return { toCanvas, fromCanvas, plotW, plotH };
}

function computeGridSpeeds(viewMin: number, viewMax: number): number[] {
  const range = viewMax - viewMin;
  const step = range <= 2 ? 0.5 : range <= 6 ? 1 : 2;
  const speeds = new Set<number>();
  speeds.add(1.0);
  for (let s = Math.ceil(viewMin / step) * step; s <= viewMax + 0.001; s += step) {
    const rounded = Math.round(s * 10) / 10;
    if (rounded >= viewMin && rounded <= viewMax) speeds.add(rounded);
  }
  return Array.from(speeds).sort((a, b) => a - b);
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useCurveEditor(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  { curve, width, height, onChange, minSpeed, maxSpeed, playheadNorm }: CurveEditorOptions,
) {
  const dragRef  = useRef<DragState | null>(null);
  const lastPressRef = useRef({ time: 0, x: 0, y: 0 });
  const [hoveredIndex, setHoveredIndex]   = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  const coords = useCallback(
    () => makeCoords(width, height, minSpeed, maxSpeed),
    [width, height, minSpeed, maxSpeed],
  );

  // Nearest point within reach; a finger gets a wider radius than a cursor.
  const hitTest = useCallback((cx: number, cy: number, radius = HIT_R): number | null => {
    const { toCanvas } = coords();
    let best: number | null = null;
    let bestDist = radius;
    for (let i = 0; i < curve.points.length; i++) {
      const { x, y } = toCanvas(curve.points[i].time, curve.points[i].speed);
      const dist = Math.hypot(cx - x, cy - y);
      if (dist <= bestDist) { best = i; bestDist = dist; }
    }
    return best;
  }, [curve.points, coords]);

  // The point currently being interacted with — dragging takes priority over hover.
  // Exposed so the parent component can render an HTML tooltip ("04.2s | 0.8x")
  // positioned at the exact canvas coordinates of the active keyframe.
  const activePoint = useMemo<ActivePoint | null>(() => {
    const index = draggingIndex ?? hoveredIndex;
    if (index === null) return null;
    const pt = curve.points[index];
    if (!pt) return null;
    const { toCanvas } = coords();
    const { x, y } = toCanvas(pt.time, pt.speed);
    return { index, time: pt.time, speed: pt.speed, x, y };
  }, [draggingIndex, hoveredIndex, curve.points, coords]);

  // ── Draw ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr   = window.devicePixelRatio || 1;
    const physW = Math.round(width * dpr);
    const physH = Math.round(height * dpr);
    if (canvas.width !== physW || canvas.height !== physH) {
      canvas.width  = physW;
      canvas.height = physH;
    }

    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const { toCanvas, plotW, plotH } = makeCoords(width, height, minSpeed, maxSpeed);

    // Background — Clay surface-soft cream
    ctx.fillStyle = '#faf5e8';
    ctx.fillRect(0, 0, width, height);

    // Plot border — Clay hairline
    ctx.strokeStyle = '#e5dfd0';
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD_L, PAD_T, plotW, plotH);

    // Grid lines — dynamic based on the visible speed range
    const gridSpeeds = computeGridSpeeds(minSpeed, maxSpeed);
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    for (const s of gridSpeeds) {
      const { y } = toCanvas(0, s);
      const is1x = Math.abs(s - 1) < 0.01;
      ctx.strokeStyle = is1x ? '#d4cebf' : '#efe9da';
      ctx.lineWidth = is1x ? 1.5 : 1;
      ctx.setLineDash(is1x ? [] : [3, 3]);
      ctx.beginPath();
      ctx.moveTo(PAD_L, y);
      ctx.lineTo(PAD_L + plotW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = is1x ? '#4a4a4a' : '#8a8a8a';
      ctx.fillText(`${s}×`, PAD_L - 5, y);
    }

    // Curve fill — gradient "visual weight" tint, strongest right under the
    // curve line and fading toward the baseline so intensity reads at a glance.
    const fillGrad = ctx.createLinearGradient(0, PAD_T, 0, PAD_T + plotH);
    fillGrad.addColorStop(0, 'rgba(45, 141, 141, 0.22)');
    fillGrad.addColorStop(1, 'rgba(45, 141, 141, 0.02)');
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES;
      const s = interpolateSpeed(curve, t);
      const { x, y } = toCanvas(t, s);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const { y: baseY } = toCanvas(0, minSpeed);
    ctx.lineTo(PAD_L + plotW, baseY);
    ctx.lineTo(PAD_L, baseY);
    ctx.closePath();
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Curve line — Clay teal-bright
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES;
      const s = interpolateSpeed(curve, t);
      const { x, y } = toCanvas(t, s);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#2d8d8d';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    ctx.stroke();

    // Unified scrubber needle — vertical line at the current playhead position,
    // only drawn while the playhead is inside this segment.
    if (playheadNorm !== null) {
      const { x } = toCanvas(playheadNorm, 0);
      ctx.beginPath();
      ctx.moveTo(x, PAD_T);
      ctx.lineTo(x, PAD_T + plotH);
      ctx.strokeStyle = 'rgba(255, 77, 139, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Small cap at the top so the line visually "connects" upward toward the frame preview.
      ctx.beginPath();
      ctx.arc(x, PAD_T, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 77, 139, 0.95)';
      ctx.fill();
    }

    // Control points — larger, hollow by default, solid-filled on hover/drag.
    for (let i = 0; i < curve.points.length; i++) {
      const pt = curve.points[i];
      const { x, y } = toCanvas(pt.time, pt.speed);
      const isActive   = hoveredIndex === i || draggingIndex === i;
      const isEndpoint = i === 0 || i === curve.points.length - 1;
      const ringColor  = isEndpoint ? '#b8a4ed' : '#2d8d8d';
      const r = isActive ? 7 : 6;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? ringColor : '#faf5e8';
      ctx.fill();
      ctx.lineWidth = isActive ? 2.5 : 2;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
    }

    ctx.restore();
  }, [canvasRef, curve, width, height, hoveredIndex, draggingIndex, minSpeed, maxSpeed, playheadNorm]);

  // ── Pointer events (mouse, touch and pen) ─────────────────────────────────
  const removePoint = useCallback((index: number) => {
    // The first and last points hold the segment's edges and cannot go.
    if (index === 0 || index === curve.points.length - 1) return;
    onChange({ ...curve, points: curve.points.filter((_, i) => i !== index) });
  }, [curve, onChange]);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const { cx, cy } = localXY(e);
    const hit = hitTest(cx, cy, e.pointerType === 'mouse' ? HIT_R : TOUCH_HIT_R);

    const last = lastPressRef.current;
    const isDouble = e.timeStamp - last.time < DOUBLE_PRESS_MS && Math.hypot(cx - last.x, cy - last.y) < TOUCH_HIT_R;
    lastPressRef.current = { time: isDouble ? 0 : e.timeStamp, x: cx, y: cy };
    if (hit !== null && isDouble) {
      removePoint(hit);
      return;
    }

    // Keeps the drag alive when the pointer leaves the canvas.
    e.currentTarget.setPointerCapture(e.pointerId);
    let index = hit;
    if (index === null) {
      const { fromCanvas } = coords();
      const newPt: SpeedPoint = fromCanvas(cx, cy);
      const points = [...curve.points, newPt].sort((a, b) => a.time - b.time);
      index = points.indexOf(newPt);
      onChange({ ...curve, points });
      dragRef.current = { index, isEndpoint: false, recorded: true };
    } else {
      dragRef.current = { index, isEndpoint: index === 0 || index === curve.points.length - 1, recorded: false };
    }
    setDraggingIndex(index);
  }, [curve, hitTest, coords, onChange, removePoint]);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const { cx, cy } = localXY(e);
    const drag = dragRef.current;
    if (!drag) {
      if (e.pointerType === 'mouse') setHoveredIndex(hitTest(cx, cy));
      return;
    }

    const { time, speed } = coords().fromCanvas(cx, cy);
    const pts = curve.points;
    const newPoints = pts.map((p, i) => {
      if (i !== drag.index) return p;
      if (drag.isEndpoint) return { ...p, speed };

      // Clamp time between neighbors
      const prevT = i > 0 ? pts[i - 1].time + 0.001 : 0;
      const nextT = i < pts.length - 1 ? pts[i + 1].time - 0.001 : 1;
      return { time: Math.max(prevT, Math.min(nextT, time)), speed };
    });
    onChange({ ...curve, points: newPoints }, drag.recorded);
    drag.recorded = true;
    // A drag is not the first half of a double press. Without this, grabbing a
    // point again right after moving it deleted the point.
    lastPressRef.current.time = 0;
  }, [curve, coords, hitTest, onChange]);

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
    setDraggingIndex(null);
  }, []);

  const onPointerLeave = useCallback(() => setHoveredIndex(null), []);

  const onContextMenu = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { cx, cy } = localXY(e);
    const hit = hitTest(cx, cy);
    if (hit !== null) removePoint(hit);
  }, [hitTest, removePoint]);

  return {
    canvasHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onPointerLeave, onContextMenu },
    activePoint,
  };
}

function localXY(e: React.MouseEvent<HTMLCanvasElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  return { cx: e.clientX - rect.left, cy: e.clientY - rect.top };
}
