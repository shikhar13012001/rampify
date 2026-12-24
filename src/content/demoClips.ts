import type { SpeedCurve } from '@/types/editor';

/**
 * The action clips behind the site's previews and the editor's "Try a demo clip".
 * Each file plays at about real speed and keeps every frame of the stock original,
 * so the slow part still has real frames to show. Sources and licence:
 * docs/gsc/DEMO_FOOTAGE.md. Files are built by scripts/build-demo-clips.sh.
 */
export interface DemoClip {
  id: string;
  label: string;
  /** What happens on screen, for people who cannot see the video. */
  alt: string;
  src: string;
  poster: string;
  /** ffprobe values, checked by test/homepage/demo-clip.test.ts. */
  duration: number;
  fps: number;
  curve: SpeedCurve;
}

/**
 * Real time, a smooth dip to `slow`, then real time again. A smoothed curve
 * swings past two equal points in a row, so a flat hold at 0.2× would really
 * run at 0.1×. Shoulders a little above `slow` make `slow` the true minimum.
 */
const ramp = (dropStart: number, slowStart: number, slowEnd: number, riseEnd: number, slow: number): SpeedCurve => {
  const shoulder = Math.round((slow + 0.15) * 100) / 100;
  return {
    type: 'bezier',
    points: [
      { time: 0, speed: 1 },
      { time: dropStart, speed: 1 },
      { time: slowStart, speed: shoulder },
      { time: (slowStart + slowEnd) / 2, speed: slow },
      { time: slowEnd, speed: shoulder },
      { time: riseEnd, speed: 1 },
      { time: 1, speed: 1 },
    ],
  };
};

export const DEMO_CLIPS: DemoClip[] = [
  {
    id: 'punch',
    label: 'Punch',
    alt: 'Two boxers trade punches at normal speed, then a red glove lands on a jaw in slow motion.',
    src: '/demo/punch.mp4',
    poster: '/demo/punch.webp',
    duration: 2.077,
    fps: 120,
    curve: ramp(0.69, 0.715, 0.91, 0.96, 0.2),
  },
  {
    id: 'dunk',
    label: 'Dunk',
    alt: 'A basketball player drives to the hoop at normal speed, then dunks in slow motion.',
    src: '/demo/dunk.mp4',
    poster: '/demo/dunk.webp',
    duration: 2.736,
    fps: 60,
    curve: ramp(0.56, 0.61, 0.75, 0.81, 0.4),
  },
  {
    id: 'kick',
    label: 'Kick',
    alt: 'A martial artist steps in at normal speed, then a high kick extends in slow motion.',
    src: '/demo/kick.mp4',
    poster: '/demo/kick.webp',
    duration: 1.356,
    fps: 96,
    curve: ramp(0.27, 0.33, 0.53, 0.62, 0.25),
  },
];

/** `/editor?demo=1` and any unknown name open the first clip. */
export const findDemoClip = (id: string | null): DemoClip => DEMO_CLIPS.find((c) => c.id === id) ?? DEMO_CLIPS[0];
