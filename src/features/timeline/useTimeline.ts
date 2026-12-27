import { useEffect, useCallback } from 'react';
import type { RefObject } from 'react';
import type { Segment } from '@/types/editor';
import { averageSpeed } from '@/lib/curveMath';

// ─── Layout constants (CSS pixels) ──────────────────────────────────────────
export const RULER_H = 24;
export const TRACK_H = 52;
export const WAVE_H = 28;
export const TIMELINE_CSS_H = RULER_H + TRACK_H + WAVE_H;

// ─── Ruler tick intervals in seconds ────────────────────────────────────────
const TICK_INTERVALS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 120, 300];
const MIN_MAJOR_PX = 48; // minimum pixels between major ticks

function pickInterval(duration: number, width: number): { major: number; minor: number } {
  for (const iv of TICK_INTERVALS) {
    if ((iv / duration) * width >= MIN_MAJOR_PX) {
      return { major: iv, minor: iv / 5 };
    }
  }
  const last = TICK_INTERVALS[TICK_INTERVALS.length - 1];
  return { major: last, minor: last / 5 };
}

function tickLabel(t: number, major: number): string {
  if (major >= 60) {
    const m = Math.floor(t / 60);
    const s = Math.round(t % 60);
    return s === 0 ? `${m}m` : `${m}:${String(s).padStart(2, '0')}`;
  }
  if (major >= 1) {
    const m = Math.floor(t / 60);
    const s = Math.round(t % 60);
    if (m > 0) return `${m}:${String(s).padStart(2, '0')}`;
    return `${s}s`;
  }
  return `${t.toFixed(major < 0.1 ? 2 : 1)}s`;
}

// ─── Speed → representative color ────────────────────────────────────────────
function speedColor(speed: number): string {
  if (speed < 0.5) return '#2d8d8d';   // slow  → Clay teal-bright
  if (speed < 0.8) return '#a4d4c5';   // slow-ish → Clay mint
  if (speed <= 1.2) return '#b8a4ed';  // normal   → Clay lavender
  if (speed <= 2.0) return '#e8b94a';  // fast     → Clay ochre
  return '#ff4d8b';                     // very fast → Clay pink
}

// ─── Public types ────────────────────────────────────────────────────────────
export interface TimelineOptions {
  /** Source second at the left edge. 0 unless a long clip is zoomed to its section. */
  start: number;
  /** Seconds shown across the full width. */
  duration: number;
  segments: Segment[];
  playheadTime: number;
  selectedSegmentId: string | null;
  /** Container CSS pixel width — changes trigger a redraw. */
  width: number;
  /** Beat times in seconds (source-video time), drawn as teal lines on the waveform row. */
  beatMarkers?: number[];
  waveform?: Float32Array;
  /** When true the user is Pro — changes quality badge text/colour on slow segments. */
  isPro?: boolean;
  /** When true optical flow is enabled — affects slow-segment badge copy. */
  ofEnabled?: boolean;
}

export interface TimelineHelpers {
  timeToX: (t: number) => number;
  xToTime: (x: number) => number;
  segmentAtX: (x: number) => Segment | null;
  isNearPlayhead: (x: number) => boolean;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useTimeline(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  { start, duration, segments, playheadTime, selectedSegmentId, width, beatMarkers, isPro, ofEnabled, waveform }: TimelineOptions
): TimelineHelpers {

  // Coordinate helpers are pure math — recreate whenever duration/width change.
  const timeToX = useCallback(
    (t: number) => (duration > 0 && width > 0 ? ((t - start) / duration) * width : 0),
    [start, duration, width]
  );

  const xToTime = useCallback(
    (x: number) =>
      duration > 0 && width > 0
        ? start + Math.max(0, Math.min(duration, (x / width) * duration))
        : start,
    [start, duration, width]
  );

  const segmentAtX = useCallback(
    (x: number) => {
      const t = xToTime(x);
      return segments.find((s) => t >= s.startTime && t <= s.endTime) ?? null;
    },
    [segments, xToTime]
  );

  const isNearPlayhead = useCallback(
    (x: number) => Math.abs(x - timeToX(playheadTime)) <= 8,
    [playheadTime, timeToX]
  );

  // ── Canvas draw ─────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || duration <= 0 || width <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    if (W <= 0 || H <= 0) return;

    // Resize backing store only when necessary (avoids thrash on every paint)
    const physW = Math.round(W * dpr);
    const physH = Math.round(H * dpr);
    if (canvas.width !== physW || canvas.height !== physH) {
      canvas.width = physW;
      canvas.height = physH;
    }

    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.scale(dpr, dpr);

    const trackY = RULER_H;
    const waveY = RULER_H + TRACK_H;
    const waveAreaH = H - waveY;

    // ── 1. Clear ────────────────────────────────────────────────────────
    ctx.clearRect(0, 0, W, H);

    // ── 2. Ruler background — Clay surface-soft ────────────────────────
    ctx.fillStyle = '#faf5e8';
    ctx.fillRect(0, 0, W, RULER_H);

    // ── 3. Ruler ticks & labels ─────────────────────────────────────────
    const { major, minor } = pickInterval(duration, W);
    const steps = Math.ceil(duration / minor) + 1;

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';

    for (let i = 0; i <= steps; i++) {
      const t = i * minor;
      if (t > duration + minor * 0.01) break;
      const x = Math.round((t / duration) * W) + 0.5;
      const isMaj = i % 5 === 0;

      ctx.strokeStyle = isMaj ? '#d4cebf' : '#efe9da';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, RULER_H - (isMaj ? 11 : 5));
      ctx.lineTo(x, RULER_H);
      ctx.stroke();

      if (isMaj && x > 14 && x < W - 14) {
        ctx.fillStyle = '#6b6b6b';
        ctx.textAlign = 'center';
        ctx.fillText(tickLabel(t, major), x, 3);
      }
    }

    // Label "0" at far left
    ctx.fillStyle = '#6b6b6b';
    ctx.textAlign = 'left';
    ctx.fillText('0', 3, 3);

    // ── 4. Track background — Clay card ────────────────────────────────
    ctx.fillStyle = '#f5f0e0';
    ctx.fillRect(0, trackY, W, TRACK_H);

    // Subtle center guide — Clay line
    ctx.strokeStyle = '#e5dfd0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, trackY + TRACK_H / 2 + 0.5);
    ctx.lineTo(W, trackY + TRACK_H / 2 + 0.5);
    ctx.stroke();

    // ── 5. Segments ─────────────────────────────────────────────────────
    const segPad = 6;
    const segH = TRACK_H - segPad * 2;

    for (const seg of segments) {
      const x1 = ((seg.startTime - start) / duration) * W;
      const x2 = ((seg.endTime - start) / duration) * W;
      const sw = Math.max(x2 - x1, 2);
      const speed = averageSpeed(seg.curve);
      const steady = seg.curve.points.every((p) => p.speed === seg.curve.points[0].speed);
      const col = speedColor(speed);
      const isSelected = seg.id === selectedSegmentId;
      const sy = trackY + segPad;

      // Translucent body
      ctx.fillStyle = col + '28';
      ctx.fillRect(x1, sy, sw, segH);

      // Top accent stripe
      ctx.fillStyle = col + 'CC';
      ctx.fillRect(x1, sy, sw, 3);

      // Border (brighter when selected) — Clay ink on selection
      ctx.strokeStyle = isSelected ? 'rgba(10,10,10,0.7)' : col + '60';
      ctx.lineWidth = isSelected ? 1.5 : 1;
      const inset = ctx.lineWidth / 2;
      ctx.strokeRect(x1 + inset, sy + inset, sw - ctx.lineWidth, segH - ctx.lineWidth);

      // Speed label — only when wide enough to fit
      if (sw > (steady ? 44 : 76)) {
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#0a0a0a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${steady ? '' : 'avg '}${speed.toFixed(2)}×`, x1 + sw / 2, trackY + TRACK_H / 2);
      }

      // Slow-segment quality hint badge (average below 0.5×, segment wide enough)
      if (speed < 0.5 && sw > 68) {
        const smooth  = isPro && ofEnabled;
        const badgeTxt = smooth ? '✦ Smooth' : '△ Choppy';
        const badgeBg  = smooth ? 'rgba(45,141,141,0.9)' : 'rgba(232,185,74,0.9)';
        const badgeFg  = smooth ? '#ffffff' : '#3B2200';

        ctx.font = 'bold 8px "Inter", sans-serif';
        ctx.textBaseline = 'middle';
        const tw  = ctx.measureText(badgeTxt).width;
        const bw  = tw + 8;
        const bh  = 13;
        const bx  = x1 + 5;
        const by  = sy + segH - bh - 3;

        ctx.fillStyle = badgeBg;
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = badgeFg;
        ctx.textAlign = 'left';
        ctx.fillText(badgeTxt, bx + 4, by + bh / 2);
      }
    }

    // ── 6. Decoded audio waveform — Clay canvas ────────────────────
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, waveY, W, waveAreaH);

    const BAR_W = 2;
    const BAR_GAP = 1;
    const stride = BAR_W + BAR_GAP;
    const maxBarPx = waveAreaH - 6;
    const barCount = Math.floor(W / stride);

    for (let i = 0; i < barCount; i++) {
      const bx = i * stride;
      const bh = (waveform?.[Math.min(waveform.length-1,Math.floor(i*waveform.length/barCount))]??0) * maxBarPx;
      const by = waveY + (waveAreaH - bh) / 2;
      ctx.fillStyle = 'rgba(184, 164, 237, 0.35)';
      ctx.fillRect(bx, by, BAR_W, bh);
    }

    // ── 7. Beat markers ─────────────────────────────────────────────────
    // Drawn inside the waveform row, after the waveform bars so they
    // overlay them.  Same useEffect so markers never lag behind a scrub.
    if (beatMarkers && beatMarkers.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 77, 139, 0.7)';
      ctx.lineWidth   = 0.5;
      for (const t of beatMarkers) {
        if (t < start || t > start + duration) continue;
        const bx = Math.round(((t - start) / duration) * W) + 0.5;
        ctx.beginPath();
        ctx.moveTo(bx, waveY);
        ctx.lineTo(bx, H);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ── 8. Playhead — Clay pink ────────────────────────────────────────
    const px = Number.isFinite(playheadTime / duration)
      ? ((playheadTime - start) / duration) * W
      : 0;

    // Soft glow behind the line
    const glow = ctx.createLinearGradient(px - 4, 0, px + 4, 0);
    glow.addColorStop(0, 'transparent');
    glow.addColorStop(0.5, 'rgba(255, 77, 139, 0.22)');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(px - 4, 0, 8, H);

    // Line
    ctx.strokeStyle = '#ff4d8b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, H);
    ctx.stroke();

    // Triangle handle at top of ruler
    ctx.fillStyle = '#ff4d8b';
    ctx.beginPath();
    ctx.moveTo(px - 5, 0);
    ctx.lineTo(px + 5, 0);
    ctx.lineTo(px, 10);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [canvasRef, start, duration, segments, playheadTime, selectedSegmentId, width, beatMarkers, isPro, ofEnabled, waveform]);

  return { timeToX, xToTime, segmentAtX, isNearPlayhead };
}
