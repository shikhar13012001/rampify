import { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '@/store/editorStore';
import { trackEvent } from '@/lib/analytics';
import { clampSection, MAX_SECTION_SECONDS, MIN_SECTION_SECONDS, sectionOf } from '@/lib/clipSection';
import { formatTime } from '@/features/preview/formatTime';
import type { EditorProject } from '@/types/editor';

/**
 * Shown when a clip is longer than the editor's 30-second limit. The clip is
 * already open with its first 30 seconds, so closing this never loses anything.
 */
export function SectionPicker() {
  const project = useEditorStore((s) => s.project);
  const open = useEditorStore((s) => s.sectionPickerOpen);
  if (!open || !project?.file.url) return null;
  return <SectionDialog key={project.file.url} project={project} />;
}

function SectionDialog({ project }: { project: EditorProject }) {
  const { url, duration, name } = project.file;
  const setSection = useEditorStore((s) => s.setSection);
  const setOpen = useEditorStore((s) => s.setSectionPickerOpen);
  const [range, setRange] = useState(() => {
    const current = sectionOf(project.segments);
    return current ? clampSection(current.start, current.end - current.start, duration) : clampSection(0, MAX_SECTION_SECONDS, duration);
  });
  const [playing, setPlaying] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const length = range.end - range.start;
  const longest = Math.min(MAX_SECTION_SECONDS, duration);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const showFrame = (time: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = time;
  };

  const changeStart = (start: number) => {
    const next = clampSection(start, length, duration);
    setRange(next);
    showFrame(next.start);
  };

  const changeLength = (seconds: number) => {
    const next = clampSection(range.start, seconds, duration);
    setRange(next);
    // Show the frame the section will end on, since that is what is moving.
    showFrame(Math.max(next.start, next.end - 0.05));
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    video.currentTime = range.start;
    void video.play().catch(() => {});
  };

  const stopAtEnd = () => {
    const video = videoRef.current;
    if (!video || video.paused || video.currentTime < range.end) return;
    video.pause();
    video.currentTime = range.start;
  };

  const confirm = () => {
    setSection(range.start, length);
    trackEvent({
      name: 'clip_trimmed',
      props: { durationSec: Math.round(duration * 10) / 10, keptSec: Math.round(length * 10) / 10, startSec: Math.round(range.start * 10) / 10 },
    });
    setOpen(false);
  };

  return (
    <dialog
      ref={dialogRef}
      className="section-picker"
      aria-modal="true"
      aria-labelledby="section-picker-title"
      onCancel={(event) => { event.preventDefault(); setOpen(false); }}
    >
      <h2 id="section-picker-title">Choose up to {MAX_SECTION_SECONDS} seconds</h2>
      <p className="section-picker-lead">
        {name} is {formatTime(duration)} long. Pick the part you want to ramp. You can change it later.
      </p>

      <video
        ref={videoRef}
        src={url}
        playsInline
        preload="auto"
        onLoadedMetadata={() => showFrame(range.start)}
        onTimeUpdate={stopAtEnd}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />

      <div className="section-picker-bar" aria-hidden="true">
        <span style={{ left: `${(range.start / duration) * 100}%`, width: `${(length / duration) * 100}%` }} />
      </div>

      <label>
        <span>Start</span>
        <input
          type="range"
          min={0}
          max={Math.max(0, duration - length)}
          step={0.1}
          value={range.start}
          onChange={(event) => changeStart(Number(event.target.value))}
          aria-valuetext={formatTime(range.start)}
        />
        <output>{formatTime(range.start)}</output>
      </label>
      <label>
        <span>Length</span>
        <input
          type="range"
          min={MIN_SECTION_SECONDS}
          max={longest}
          step={0.1}
          value={length}
          onChange={(event) => changeLength(Number(event.target.value))}
          aria-valuetext={`${length.toFixed(1)} seconds`}
        />
        <output>{length.toFixed(1)} s</output>
      </label>

      <p className="section-picker-summary" role="status">
        Using {formatTime(range.start)} to {formatTime(range.end)}
      </p>

      <div className="section-picker-actions">
        <button type="button" onClick={togglePlay}>{playing ? 'Pause' : 'Play section'}</button>
        <button type="button" onClick={() => setOpen(false)}>Cancel</button>
        <button type="button" className="is-primary" onClick={confirm}>Use this section</button>
      </div>
    </dialog>
  );
}
