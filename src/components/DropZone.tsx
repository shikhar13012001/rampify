import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorStore } from '@/store/editorStore';
import { loadProjectState,readProjectManifest,restoreManifest } from '@/lib/projectPersistence';
import { ClipRejectedError, readVideoMetadata, isAcceptedVideoFile, getRejectedFileMessage } from '@/lib/videoMetadata';
import { MAX_SECTION_SECONDS, needsSection, visibleRange } from '@/lib/clipSection';
import { trackClipRejected } from '@/lib/clipEvents';
import { checkExportCapabilities } from '@/lib/browserCapabilities';
import { trackEvent } from '@/lib/analytics';
import { PRESETS, STARTER_PRESET_ID } from '@/lib/presets';
import { findDemoClip } from '@/content/demoClips';
import { readPendingCurveFromLocation } from '@/lib/curveLink';
import type { Segment, SpeedCurve, VideoFile } from '@/types/editor';

// Resolves a Curve Library preset id (from a `?p=` link) to its curve —
// module-scope so it has no render dependency and stays stable across
// re-renders. See src/lib/curveLink.ts for the two link shapes this reads.
function resolvePresetCurveById(id: string): SpeedCurve | null {
  const preset = PRESETS.find((p) => p.id === id);
  return preset ? preset.curve : null;
}

function trackOwnClipLoaded(videoFile: VideoFile, isRestoredSession: boolean) {
  trackEvent({
    name: 'clip_loaded',
    props: {
      source: 'own',
      isRestoredSession,
      durationSec: Math.round(videoFile.duration * 10) / 10,
      width: videoFile.width,
      height: videoFile.height,
      sizeMB: videoFile.size != null ? Math.round((videoFile.size / (1024 * 1024)) * 10) / 10 : null,
    },
  });
}

function getSavedFileName(): string | null {
  try {
    const raw = localStorage.getItem('rampcut_project_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fileName?: string };
    return parsed.fileName ?? null;
  } catch { return null; }
}

export function DropZone() {
  const setProject = useEditorStore((state) => state.setProject);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Read once, synchronously, at mount via a lazy initializer rather than an
  // effect + setState — a plain localStorage read has no external-system
  // subscription to set up, so react-hooks/set-state-in-effect flags a
  // setState-in-effect for it.
  const [savedFileName] = useState<string | null>(() => getSavedFileName());
  const inputRef = useRef<HTMLInputElement>(null);
  // Computed once, synchronously, at mount — capabilities don't change during
  // a session. Loading/previewing a video doesn't need ffmpeg.wasm (the
  // browser's native <video> decoder handles that), so this is a warning,
  // not a hard block — only export actually requires these.
  const [capabilities] = useState(() => checkExportCapabilities());

  // Curve Links (/editor?c=...) and Curve Library deep links (/editor?p=...)
  // — read once at mount via a lazy initializer, same reasoning as
  // `wantedDemo` below. Applied to the first segment of whatever loads next,
  // demo or own file, per src/lib/curveLink.ts's contract.
  const [pendingCurve] = useState(() =>
    readPendingCurveFromLocation(window.location, resolvePresetCurveById)
  );

  useEffect(() => {
    if (!pendingCurve) return;
    // Strip c/p from the URL immediately so a refresh or re-share doesn't
    // carry a stale query string once the curve has been applied.
    window.history.replaceState(null, '', window.location.pathname);
  }, [pendingCurve]);

  // /editor?demo=1 (or ?demo=dunk) opens a clip from src/content/demoClips.ts
  // with the same curve the site shows next to it.
  const loadDemoClip = useCallback(async (clipId: string | null = null) => {
    const demo = findDemoClip(clipId);
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch(demo.src);
      if (!res.ok) throw new Error('Could not load the demo clip. Try again, or choose your own video.');
      const blob = await res.blob();
      const file = new File([blob], 'rampcut-demo-clip.mp4', { type: 'video/mp4' });
      const videoFile = await readVideoMetadata(file);

      // Deliberately skips the saved-session restore path handleFile()
      // uses above — a demo run should always start from the same known
      // curve, never a leftover session for a file with this same name.
      // A pending curve link/preset (?c=/?p=) takes priority over the
      // built-in demo curve, so a shared link that also uses ?demo=1 still
      // shows the sender's actual curve.
      const segment: Segment = {
        id: `seg_${Date.now()}`,
        startTime: 0,
        endTime: videoFile.duration,
        curve: pendingCurve?.curve ?? demo.curve,
      };
      setProject({ file: videoFile, segments: [segment] });
      useEditorStore.getState().setIsDemoProject(true);

      trackEvent({
        name: 'clip_loaded',
        props: {
          source: 'demo',
          isRestoredSession: false,
          durationSec: Math.round(videoFile.duration * 10) / 10,
          width: videoFile.width,
          height: videoFile.height,
          sizeMB: videoFile.size != null ? Math.round((videoFile.size / (1024 * 1024)) * 10) / 10 : null,
        },
      });
      if (pendingCurve) {
        trackEvent({ name: 'curve_link_opened', props: { source: pendingCurve.source, presetId: pendingCurve.presetId } });
      }
    } catch (err) {
      setProject(null);
      setError(err instanceof Error ? err.message : 'Could not load the demo clip. Try again, or choose your own video.');
    } finally {
      setIsLoading(false);
    }
  }, [setProject, pendingCurve]);

  // Homepage's "Try a demo clip" CTA links to /editor?demo=1. Read once via a
  // lazy useState initializer (survives React StrictMode's double
  // render+effect pass in dev, unlike reading window.location.search inside
  // the effect body itself) so the second effect invocation still knows a
  // demo was requested even after the first invocation's cleanup already
  // stripped the query param.
  const [wantedDemo] = useState(() => new URLSearchParams(window.location.search).get('demo'));

  useEffect(() => {
    if (!wantedDemo) return;
    // Stripped immediately so a refresh, back-navigation, or dropping a
    // real file afterward doesn't re-trigger it.
    window.history.replaceState(null, '', window.location.pathname);
    // Deferred via setTimeout (a real macrotask boundary, not just a
    // Promise microtask) rather than calling loadDemoClip() directly: its
    // first lines call setError/setIsLoading synchronously, which the
    // react-hooks/set-state-in-effect rule flags as a synchronous setState
    // inside an effect body even though it's genuinely an async data load,
    // not a "sync state to a prop" pattern the rule is meant to catch.
    const timer = setTimeout(() => { void loadDemoClip(wantedDemo); }, 0);
    return () => clearTimeout(timer);
  }, [wantedDemo, loadDemoClip]);

  const handleFile = useCallback(
    async (file: File) => {
      if (!isAcceptedVideoFile(file)) {
        const message = getRejectedFileMessage(file);
        trackClipRejected(file, new ClipRejectedError('file_type', message), 'upload');
        setError(message);
        return;
      }

      setError(null);
      setIsLoading(true);

      try {
        const videoFile = await readVideoMetadata(file);
        const manifest=readProjectManifest();
        if(manifest&&videoFile.fingerprint&&manifest.clips.some(c=>c.file.fingerprint===videoFile.fingerprint)){
          const restored=restoreManifest(manifest,videoFile);
          const playheadTime=restored.project?visibleRange(restored.project.file.duration,restored.project.segments).start:0;
          useEditorStore.setState({...restored,isPlaying:false,playheadTime,isDemoProject:false});
          trackOwnClipLoaded(videoFile,true);
          return;
        }
        const saved = loadProjectState(videoFile.name, videoFile.duration);

        if (saved) {
          // Restore segments from the previous session for this file.
          setProject({ file: videoFile, segments: saved.segments });
          // Restore settings that setProject doesn't touch.
          const s = useEditorStore.getState();
          s.setBlurEnabled(saved.blurSettings.enabled);
          s.setBlurIntensity(saved.blurSettings.intensity);
          s.setOpticalFlowEnabled(saved.opticalFlowSettings.enabled);
          s.setOpticalFlowQuality(saved.opticalFlowSettings.quality);
          s.setMinSpeed(saved.minSpeed);
          s.setMaxSpeed(saved.maxSpeed);
          s.setBeatMarkers(saved.beatMarkers);
        } else {
          setProject({ file: videoFile, segments: [] });
        }
        // A real upload always clears the demo flag — matters if the user
        // drops their own file right after having tried the demo clip in
        // the same session without navigating away first.
        useEditorStore.getState().setIsDemoProject(false);

        // clip_loaded — 'own': the drag-drop / file-picker path here and the
        // saved-session restore branch above are both the user's own file.
        // See loadDemoClip() below for the 'demo' counterpart.
        trackOwnClipLoaded(videoFile, !!saved);
        if (!saved && needsSection(videoFile.duration)) useEditorStore.getState().setSectionPickerOpen(true);

        // Apply a pending curve link/preset (?c=/?p=) to the first segment of
        // whatever just loaded — the restored-session segments above included.
        // Read the segment id back from the store rather than assuming one,
        // since both branches above create it differently (restored segments
        // keep their saved ids; a fresh project gets one from
        // makeDefaultSegment in editorStore.ts).
        if (pendingCurve) {
          const firstSegment = useEditorStore.getState().project?.segments[0];
          if (firstSegment) {
            useEditorStore.getState().updateSegmentCurve(firstSegment.id, pendingCurve.curve);
            trackEvent({ name: 'curve_link_opened', props: { source: pendingCurve.source, presetId: pendingCurve.presetId } });
          }
        } else if (!saved) {
          // A new clip opens with a ramp on it: at a flat 1× the first play
          // looks the same as the original video.
          const starter = resolvePresetCurveById(STARTER_PRESET_ID);
          if (starter) {
            useEditorStore.getState().applyStarterCurve(starter);
            trackEvent({ name: 'preset_applied', props: { presetId: STARTER_PRESET_ID, source: 'starter' } });
          }
        }
      } catch (err) {
        trackClipRejected(file, err, 'upload');
        setProject(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not read video metadata or decode this file in the browser. Try a different video.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [setProject, pendingCurve]
  );

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((event: React.DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) {
      setIsDragging(false);
    }
  }, []);

  const onInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) handleFile(file);
      event.target.value = '';
    },
    [handleFile]
  );

  return (
    <div
      className="dropzone"
      role="button"
      tabIndex={isLoading ? -1 : 0}
      aria-label="Choose a video to edit. You can also drop a file here."
      aria-busy={isLoading}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onClick={() => !isLoading && inputRef.current?.click()}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || isLoading) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        cursor: isLoading ? 'wait' : 'pointer',
        borderRadius: 18,
        userSelect: 'none',
        outline: 'none',
        position: 'relative',
        overflow: 'hidden',
        border: `1px solid ${isDragging ? 'rgba(139, 111, 255, 0.5)' : 'var(--color-border)'}`,
        background: isDragging
          ? 'rgba(139, 111, 255, 0.05)'
          : 'var(--color-surface)',
        transition: 'border-color 0.25s, background 0.25s',
        boxShadow: isDragging
          ? 'inset 0 0 80px rgba(139, 111, 255, 0.08)'
          : 'inset 0 1px 0 rgba(255,255,255,0.02)',
      }}
    >
      {/* Subtle grid background */}
      <svg
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: isDragging ? 0.15 : 0.035,
          transition: 'opacity 0.3s',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M 44 0 L 0 0 0 44" fill="none" stroke="rgba(139,111,255,1)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>

      {/* Ambient glow when dragging */}
      {isDragging && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 560,
            height: 560,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(139, 111, 255, 0.14) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
        style={{ display: 'none' }}
        onChange={onInputChange}
      />

      {isLoading ? (
        <LoadingState />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 1 }}>
          {/* Upload icon */}
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 22,
              border: `1.5px dashed ${isDragging ? 'rgba(184, 164, 237, 0.7)' : 'rgba(184, 164, 237, 0.35)'}`,
              background: isDragging ? 'rgba(184, 164, 237, 0.1)' : 'rgba(184, 164, 237, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              marginBottom: 26,
              boxShadow: 'none',
            }}
          >
            <UploadIcon active={isDragging} />
          </div>

          <p
            style={{
              margin: '0 0 8px',
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: '-0.025em',
              color: isDragging ? '#0a0a0a' : '#4a4a4a',
              transition: 'color 0.2s',
            }}
          >
            {isDragging ? 'Drop to load video' : 'Drop your video here'}
          </p>

          <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-muted)', letterSpacing: '0.01em' }}>
            MP4, MOV or WebM up to 100 MB. Longer than {MAX_SECTION_SECONDS} seconds? You pick the part to edit.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 22 }}>
            <button
              type="button"
              className="dropzone-button dropzone-button--primary"
              onClick={(event) => { event.stopPropagation(); inputRef.current?.click(); }}
            >
              Choose a video
            </button>
            <button
              type="button"
              className="dropzone-button"
              onClick={(event) => { event.stopPropagation(); void loadDemoClip(); }}
            >
              Try a demo clip
            </button>
          </div>

          <p style={{ margin: '18px 0 0', fontSize: 12, color: 'var(--color-text-subtle)' }}>
            Your video stays on this device. Nothing is uploaded.
          </p>

          {!capabilities.supported && (
            <div
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                fontSize: 12,
                color: '#e8b94a',
                background: 'rgba(232,185,74,0.08)',
                border: '1px solid rgba(232,185,74,0.25)',
                borderRadius: 9,
                padding: '8px 13px',
                maxWidth: 420,
                textAlign: 'left',
                lineHeight: 1.5,
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>
                This browser is missing {capabilities.missing.join(', ')} — video preview will
                work, but export won't. Try an up-to-date Chrome, Firefox, or Edge.
              </span>
            </div>
          )}

          {pendingCurve && !error && (
            <div
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
                color: '#b8a4ed',
                background: 'rgba(139,111,255,0.08)',
                border: '1px solid rgba(139,111,255,0.25)',
                borderRadius: 9,
                padding: '8px 13px',
                boxShadow: 'none',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <span>
                Your speed curve is ready. Choose a clip, or try the demo, to apply it.
              </span>
            </div>
          )}

          {savedFileName && !error && !pendingCurve && (
            <div
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
                color: '#2d8d8d',
                background: 'rgba(45,141,141,0.08)',
                border: '1px solid rgba(45,141,141,0.2)',
                borderRadius: 9,
                padding: '8px 13px',
                boxShadow: 'none',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span>
                Drop <strong style={{ fontWeight: 700 }}>{savedFileName}</strong> to restore your last session
              </span>
            </div>
          )}

          {error ? (
            <div
              role="alert"
              style={{
                marginTop: 20,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                fontSize: 13,
                color: '#ff4d8b',
                maxWidth: 460,
                textAlign: 'left',
                lineHeight: 1.5,
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid rgba(255, 77, 139, 0.2)',
                background: 'rgba(255, 77, 139, 0.06)',
                boxShadow: 'none',
              }}
            >
              <ErrorIcon />
              <span>{error}</span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function UploadIcon({ active }: { active: boolean }) {
  const color = active ? '#b8a4ed' : 'rgba(184, 164, 237, 0.6)';
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transition: 'stroke 0.2s' }}
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      style={{ flexShrink: 0, marginTop: 1 }}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function LoadingState() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, position: 'relative', zIndex: 1 }}>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 18,
          background: 'rgba(184, 164, 237, 0.08)',
          border: '1px solid rgba(184, 164, 237, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: 'none',
        }}
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 40 40"
          style={{ animation: 'spin 0.85s linear infinite' }}
          aria-label="Loading"
        >
          <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(184,164,237,0.2)" strokeWidth="3.2" />
          <path
            d="M20 4 A16 16 0 0 1 36 20"
            fill="none"
            stroke="#b8a4ed"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div style={{ textAlign: 'center' }}>
        <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 600, color: '#0a0a0a', letterSpacing: '-0.01em' }}>
          Reading video
        </p>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-subtle)' }}>
          Extracting metadata…
        </p>
      </div>
    </div>
  );
}
