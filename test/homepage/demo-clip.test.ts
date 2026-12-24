/**
 * The action clips in src/content/demoClips.ts against the files themselves.
 * Rebuild the files with scripts/build-demo-clips.sh.
 */
import { execFileSync } from 'child_process';
import { existsSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { DEMO_CLIPS, findDemoClip } from '../../src/content/demoClips';
import { CURVES } from '../../src/content/curves.mjs';
import { interpolateSpeed, MAX_SPEED, MIN_SPEED } from '../../src/lib/curveMath';

const publicFile = (path: string) => join(__dirname, '..', '..', 'public', path);

describe.each(DEMO_CLIPS)('demo clip: $id', (clip) => {
  it('has a video and a poster small enough to load on a click', () => {
    expect(statSync(publicFile(clip.src)).size).toBeLessThan(1024 * 1024);
    expect(statSync(publicFile(clip.poster)).size).toBeLessThan(60 * 1024);
  });

  it('has the length, frame rate and size the page says', () => {
    const args = ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', publicFile(clip.src)];
    const info = JSON.parse(execFileSync('ffprobe', args, { encoding: 'utf-8' }));
    const video = info.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
    const [num, den] = video.r_frame_rate.split('/').map(Number);
    expect(Number(info.format.duration)).toBeCloseTo(clip.duration, 1);
    expect(num / den).toBeCloseTo(clip.fps, 0);
    expect(video.width / video.height).toBeCloseTo(16 / 9, 1);
  });

  it('starts and ends at real time and slows down in between', () => {
    const speeds = clip.curve.points.map((p) => p.speed);
    expect([speeds[0], speeds.at(-1)]).toEqual([1, 1]);
    expect(Math.min(...speeds)).toBeLessThanOrEqual(0.4);
  });

  it('is smooth and never runs slower or much faster than its points say', () => {
    const labelled = Math.min(...clip.curve.points.map((p) => p.speed));
    const played = Array.from({ length: 1001 }, (_, i) => interpolateSpeed(clip.curve, i / 1000));
    expect(clip.curve.type).toBe('bezier');
    expect(Math.min(...played)).toBeGreaterThanOrEqual(labelled - 0.001);
    expect(Math.max(...played)).toBeLessThan(1.07);
    // At least 24 filmed frames a second at the slowest moment.
    expect(clip.fps * Math.min(...played)).toBeGreaterThanOrEqual(23.9);
  });
});

it('opens the first clip for ?demo=1 and unknown names', () => {
  expect(findDemoClip('1')).toBe(DEMO_CLIPS[0]);
  expect(findDemoClip('nope')).toBe(DEMO_CLIPS[0]);
  expect(findDemoClip('dunk').id).toBe('dunk');
});

it('gives every preset a real clip, valid points and existing related presets', () => {
  const slugs = CURVES.map((c) => c.slug);
  for (const curve of CURVES) {
    expect(DEMO_CLIPS.map((c) => c.id), curve.slug).toContain(curve.clip);
    expect(existsSync(publicFile(findDemoClip(curve.clip).src))).toBe(true);
    for (const slug of curve.related) expect(slugs, curve.slug).toContain(slug);
    expect([curve.points[0].time, curve.points.at(-1)!.time], curve.slug).toEqual([0, 1]);
    curve.points.forEach((p, i) => {
      if (i) expect(p.time, curve.slug).toBeGreaterThan(curve.points[i - 1].time);
      expect(p.speed, curve.slug).toBeGreaterThanOrEqual(MIN_SPEED);
      expect(p.speed, curve.slug).toBeLessThanOrEqual(MAX_SPEED);
    });
  }
});
