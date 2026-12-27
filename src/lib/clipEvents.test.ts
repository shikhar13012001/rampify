import { beforeEach, expect, it, vi } from 'vitest';

const trackEvent = vi.hoisted(() => vi.fn());
vi.mock('./analytics', () => ({ trackEvent }));
import { fileKind, trackClipRejected } from './clipEvents';
import { ClipRejectedError } from './videoMetadata';

beforeEach(() => trackEvent.mockClear());

it('reduces a file to one of a fixed set of kinds', () => {
  const kind = (name: string, type = '') => fileKind({ name, type });
  expect(kind('a.MP4')).toBe('mp4');
  expect(kind('a.mov', 'video/quicktime')).toBe('mov');
  expect(kind('song.mp3')).toBe('audio');
  expect(kind('x.mkv')).toBe('other_video');
  expect(kind('p.png', 'image/png')).toBe('image');
  expect(kind('my secret name')).toBe('other');
});

it('records the reason and size of a refused clip without its name', () => {
  const file = new File([new Uint8Array(1024 * 1024)], 'my-private-holiday.mp4');
  trackClipRejected(file, new ClipRejectedError('too_long', 'x', 700.44), 'upload');
  expect(trackEvent).toHaveBeenCalledWith({
    name: 'clip_rejected',
    props: { errorCode: 'too_long', source: 'upload', fileKind: 'mp4', sizeMB: 1, durationSec: 700.4 },
  });
  trackClipRejected(file, new Error('my-private-holiday.mp4 broke'), 'batch');
  expect(trackEvent.mock.calls[1][0].props.errorCode).toBe('unreadable');
  expect(JSON.stringify(trackEvent.mock.calls)).not.toContain('holiday');
});
