import type { Segment } from '@/types/editor';

/** Longest section of a source clip that can be edited and exported. */
export const MAX_SECTION_SECONDS = 30;
/** Shortest section the picker offers. */
export const MIN_SECTION_SECONDS = 1;
/**
 * Longest source file accepted. The waveform and captions decode the whole
 * soundtrack into memory, so this bounds memory use, not the edit.
 */
export const MAX_SOURCE_SECONDS = 600;
export const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
/** AI interpolation limit, applied to the kept section. */
export const MAX_AI_SECTION_SECONDS = 10;

/** Containers often report 30.02 s for a "30 second" clip. */
const TOLERANCE = 0.05;

export interface SourceRange {
  start: number;
  end: number;
}

/** True when a section has to be chosen before this clip can be exported. */
export function needsSection(durationSeconds: number): boolean {
  return durationSeconds > MAX_SECTION_SECONDS + TOLERANCE;
}

export function defaultSection(durationSeconds: number): SourceRange {
  return { start: 0, end: needsSection(durationSeconds) ? MAX_SECTION_SECONDS : durationSeconds };
}

/** Moves a requested section inside the source and the length limits. */
export function clampSection(start: number, length: number, durationSeconds: number): SourceRange {
  const longest = Math.min(MAX_SECTION_SECONDS, durationSeconds);
  const shortest = Math.min(MIN_SECTION_SECONDS, longest);
  const safeLength = Math.max(shortest, Math.min(longest, Number.isFinite(length) ? length : longest));
  const safeStart = Math.max(0, Math.min(durationSeconds - safeLength, Number.isFinite(start) ? start : 0));
  return { start: safeStart, end: safeStart + safeLength };
}

/** First to last source second in use. */
export function sectionOf(segments: Segment[]): SourceRange | null {
  if (segments.length === 0) return null;
  return {
    start: Math.min(...segments.map((segment) => segment.startTime)),
    end: Math.max(...segments.map((segment) => segment.endTime)),
  };
}

export function keptSeconds(segments: Segment[]): number {
  return segments.reduce((total, segment) => total + segment.endTime - segment.startTime, 0);
}

export function exceedsSectionLimit(segments: Segment[], limit = MAX_SECTION_SECONDS): boolean {
  return keptSeconds(segments) > limit + TOLERANCE;
}

/**
 * The stretch of source the timeline and player show. A clip within the limit
 * shows whole; a longer one is zoomed to its section, so 30 s of a 5-minute
 * recording is not squeezed into a tenth of the timeline.
 */
export function visibleRange(durationSeconds: number, segments: Segment[]): SourceRange {
  const section = needsSection(durationSeconds) ? sectionOf(segments) : null;
  return section && section.end > section.start ? section : { start: 0, end: durationSeconds };
}
