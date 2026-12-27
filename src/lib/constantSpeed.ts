import { encodeCurve } from './curveLink';
import type { SpeedCurve } from '@/types/editor';

/** The editor's published speed range. */
export const MIN_CONSTANT_SPEED = 0.1;
export const MAX_CONSTANT_SPEED = 10;

/** One speed for the whole clip. */
export function constantCurve(speed: number): SpeedCurve {
  return { type: 'linear', points: [{ time: 0, speed }, { time: 1, speed }] };
}

/** The speed that makes a clip last `targetSeconds`, or null when the editor cannot reach it. */
export function speedForLength(clipSeconds: number, targetSeconds: number): number | null {
  if (!(clipSeconds > 0) || !(targetSeconds > 0)) return null;
  const speed = Math.round((clipSeconds / targetSeconds) * 1000) / 1000;
  return speed >= MIN_CONSTANT_SPEED && speed <= MAX_CONSTANT_SPEED ? speed : null;
}

export function editorLinkForSpeed(speed: number, demo = false): string {
  return `/editor?${demo ? 'demo=1&' : ''}c=${encodeCurve(constantCurve(speed))}`;
}
