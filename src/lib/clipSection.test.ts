import { describe, expect, it } from 'vitest';
import type { Segment } from '@/types/editor';
import { clampSection, defaultSection, exceedsSectionLimit, keptSeconds, needsSection, sectionOf, visibleRange } from './clipSection';

const seg = (startTime: number, endTime: number): Segment => ({
  id: `${startTime}`, startTime, endTime, curve: { type: 'linear', points: [{ time: 0, speed: 1 }, { time: 1, speed: 1 }] },
});

describe('choosing part of a long clip', () => {
  it('asks only when the clip runs past 30 seconds, allowing container rounding', () => {
    expect(needsSection(30)).toBe(false);
    expect(needsSection(30.04)).toBe(false);
    expect(needsSection(30.5)).toBe(true);
    expect(defaultSection(12)).toEqual({ start: 0, end: 12 });
    expect(defaultSection(95)).toEqual({ start: 0, end: 30 });
  });

  it('keeps a requested section inside the source and the limits', () => {
    expect(clampSection(80, 30, 95)).toEqual({ start: 65, end: 95 });
    expect(clampSection(-5, 10, 95)).toEqual({ start: 0, end: 10 });
    expect(clampSection(10, 45, 95)).toEqual({ start: 10, end: 40 });
    expect(clampSection(10, 0, 95)).toEqual({ start: 10, end: 11 });
    expect(clampSection(NaN, NaN, 95)).toEqual({ start: 0, end: 30 });
  });

  it('counts kept seconds, not the gap left by a deleted middle part', () => {
    const segments = [seg(10, 14), seg(30, 40)];
    expect(sectionOf(segments)).toEqual({ start: 10, end: 40 });
    expect(keptSeconds(segments)).toBe(14);
    expect(exceedsSectionLimit(segments)).toBe(false);
    expect(exceedsSectionLimit(segments, 10)).toBe(true);
    expect(sectionOf([])).toBeNull();
  });

  it('zooms the timeline to the section for long clips only', () => {
    expect(visibleRange(20, [seg(5, 10)])).toEqual({ start: 0, end: 20 });
    expect(visibleRange(95, [seg(60, 80)])).toEqual({ start: 60, end: 80 });
    expect(visibleRange(95, [])).toEqual({ start: 0, end: 95 });
  });
});
