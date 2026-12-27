import {fingerprintFile} from './projectManifest';
import { MAX_SOURCE_BYTES, MAX_SOURCE_SECONDS } from './clipSection';
import type { VideoFile } from '@/types/editor';

export type ClipRejection = 'file_type' | 'too_large' | 'too_long' | 'unreadable';

/** A clip the editor can't open, with a reason analytics can count. */
export class ClipRejectedError extends Error {
  readonly reason: ClipRejection;
  readonly durationSec?: number;
  constructor(reason: ClipRejection, message: string, durationSec?: number) {
    super(message);
    this.name = 'ClipRejectedError';
    this.reason = reason;
    this.durationSec = durationSec;
  }
}

function describeLength(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function hasValidMetadata(duration: number) {
  return Number.isFinite(duration) && duration > 0;
}

/**
 * Reads duration/width/height out of a video File via a hidden <video> element.
 * Some browsers report 0×0 dimensions until a seek is forced, hence the
 * `currentTime = 1e10` trick (clamped to the real duration, which then fires
 * a 'seeked' event with real dimensions populated).
 */
export async function readVideoMetadata(file: File): Promise<VideoFile> {
  if (file.size > MAX_SOURCE_BYTES) {
    throw new ClipRejectedError('too_large', `This file is ${Math.ceil(file.size / (1024 * 1024))} MB. Rampcut opens files up to 100 MB. Export a shorter or 1080p copy from your phone or video app, then choose that.`);
  }
  const fingerprint=await fingerprintFile(file);
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let done = false;
    let seekTriggered = false;

    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener('loadedmetadata', onMetadata);
      video.removeEventListener('loadeddata', tryFinish);
      video.removeEventListener('canplay', tryFinish);
      video.removeEventListener('durationchange', tryFinish);
      video.removeEventListener('seeked', tryFinish);
      video.removeEventListener('error', onError);
      video.src = '';
    };

    const finish = () => {
      const duration = video.duration;
      const width    = video.videoWidth;
      const height   = video.videoHeight;
      done = true;
      cleanup();
      if (width < 2 || height < 2) {
        URL.revokeObjectURL(url);
        reject(new ClipRejectedError('unreadable', 'No video track could be decoded from this file. Try an H.264 MP4 or a WebM file, or choose a different video.', duration));
        return;
      }
      if (duration > MAX_SOURCE_SECONDS) {
        URL.revokeObjectURL(url);
        reject(new ClipRejectedError('too_long', `This video is ${describeLength(duration)} long. Rampcut opens videos up to ${MAX_SOURCE_SECONDS / 60} minutes. Trim it first, then choose the shorter file.`, duration));
        return;
      }
      resolve({ name: file.name, url, duration, width, height, size: file.size, fingerprint, lastModified:file.lastModified });
    };

    const tryFinish = () => {
      if (done) return;
      if (!hasValidMetadata(video.duration)) return;
      if (video.videoWidth === 0 && video.videoHeight === 0) {
        if (!seekTriggered) {
          seekTriggered = true;
          try { video.currentTime = 1e10; } catch { /* ignore */ }
        }
        return;
      }
      finish();
    };

    const onMetadata = () => {
      tryFinish();
      if (!done && !seekTriggered) {
        seekTriggered = true;
        try {
          video.currentTime = 1e10;
        } catch { /* ignore */ }
      }
    };

    const onError = () => {
      if (done) return;
      done = true;
      cleanup();
      URL.revokeObjectURL(url);
      reject(new ClipRejectedError('unreadable', "This video couldn't be read. The file may be damaged, or it uses a codec this browser can't decode. Try re-exporting it as an H.264 MP4, or choose a different file."));
    };

    const timeout = setTimeout(() => {
      if (done) return;
      if (hasValidMetadata(video.duration)) {
        finish();
        return;
      }
      done = true;
      cleanup();
      URL.revokeObjectURL(url);
      reject(new ClipRejectedError('unreadable', 'No video track could be decoded from this file. Try an H.264 MP4 or a WebM file, or choose a different video.'));
    }, 8000);

    video.addEventListener('loadedmetadata', onMetadata);
    video.addEventListener('loadeddata', tryFinish);
    video.addEventListener('canplay', tryFinish);
    video.addEventListener('durationchange', tryFinish);
    video.addEventListener('seeked', tryFinish);
    video.addEventListener('error', onError);
    video.src = url;
    video.load();
  });
}

const ACCEPTED_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const ACCEPTED_EXT = /\.(mp4|mov|webm)$/i;
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|flac|ogg)$/i;

export function isAcceptedVideoFile(file: File): boolean {
  return ACCEPTED_TYPES.has(file.type) || ACCEPTED_EXT.test(file.name);
}

export function getRejectedFileMessage(file: File): string {
  if (file.type.startsWith('audio/') || AUDIO_EXT.test(file.name)) {
    return `"${file.name}" is an audio file, not a video. Rampcut only accepts MP4, MOV, or WebM video files.`;
  }
  return 'Only MP4, MOV, and WebM video files are supported.';
}
