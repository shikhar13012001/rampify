import { describe, expect, it } from 'vitest';
import { constantCurve, editorLinkForSpeed, speedForLength } from './constantSpeed';
import { readPendingCurveFromLocation } from './curveLink';
import { averageSpeed } from './curveMath';

describe('constant speed', () => {
  it.each([[20, 10, 2], [10, 20, 0.5], [30, 20, 1.5], [10, 3, 3.333]])('%s s to %s s is %s×', (clip, target, speed) => {
    expect(speedForLength(clip, target)).toBe(speed);
  });

  it.each([[0, 5], [5, 0], [NaN, 5], [5, NaN], [-1, 5], [30, 1], [1, 30]])('refuses %s s to %s s', (clip, target) => {
    expect(speedForLength(clip, target)).toBeNull();
  });

  it.each([0.1, 0.5, 1.5, 3.333, 10])('the editor opens a %s× link at that speed', (speed) => {
    const url = new URL(editorLinkForSpeed(speed, true), 'https://example.com');
    expect(url.searchParams.get('demo')).toBe('1');
    const opened = readPendingCurveFromLocation(url, () => null);
    expect(opened?.curve).toEqual(constantCurve(speed));
    expect(averageSpeed(opened!.curve)).toBeCloseTo(speed, 6);
  });
});
