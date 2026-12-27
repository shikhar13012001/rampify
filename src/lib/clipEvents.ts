import { trackEvent } from './analytics';
import { ClipRejectedError, type ClipRejection } from './videoMetadata';

export type FileKind = 'mp4' | 'mov' | 'webm' | 'other_video' | 'audio' | 'image' | 'other';

/** A closed set, so a file name never leaves the browser. */
export function fileKind(file: Pick<File, 'name' | 'type'>): FileKind {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'mp4' || extension === 'mov' || extension === 'webm') return extension;
  if (file.type.startsWith('audio/') || /^(mp3|wav|m4a|aac|flac|ogg)$/.test(extension)) return 'audio';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/') || /^(avi|mkv|wmv|m4v|3gp|mpg|mpeg)$/.test(extension)) return 'other_video';
  return 'other';
}

/** Records why a file could not be opened. Sizes and lengths are rounded; the name is never sent. */
export function trackClipRejected(file: File, error: unknown, source: 'upload' | 'add_clip' | 'batch'): void {
  const reason: ClipRejection = error instanceof ClipRejectedError ? error.reason : 'unreadable';
  const durationSec = error instanceof ClipRejectedError ? error.durationSec : undefined;
  trackEvent({
    name: 'clip_rejected',
    props: {
      errorCode: reason,
      source,
      fileKind: fileKind(file),
      sizeMB: Math.round((file.size / (1024 * 1024)) * 10) / 10,
      ...(durationSec !== undefined && Number.isFinite(durationSec) ? { durationSec: Math.round(durationSec * 10) / 10 } : {}),
    },
  });
}
