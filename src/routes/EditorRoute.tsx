import { useCallback, useEffect, useRef, useState } from 'react';
import { saveProjectManifest } from '@/lib/projectPersistence';
import { ProjectTools } from '@/components/ProjectTools';
import { TopBar } from '@/components/TopBar';
import { DropZone } from '@/components/DropZone';
import { Sidebar } from '@/components/Sidebar';
import { SidebarDrawer } from '@/components/SidebarDrawer';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { BeatSyncPanel } from '@/features/beatSync/BeatSyncPanel';
import { CaptionsPanel } from '@/features/captions/CaptionsPanel';
import { BatchPanel } from '@/features/batch/BatchPanel';
import { CurveEditor } from '@/features/curve/CurveEditor';
import { PresetStrip } from '@/features/curve/PresetPanel';
import { ExportModal } from '@/features/export/ExportModal';
import { VideoPlayer } from '@/features/preview/VideoPlayer';
import { Timeline } from '@/features/timeline/Timeline';
import { ClipTabs } from '@/features/timeline/ClipTabs';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useEditorStore } from '@/store/editorStore';
import { trackEvent } from '@/lib/analytics';
import { AppScreenHead } from '@/components/Seo';
import { SectionPicker } from '@/features/timeline/SectionPicker';
import { FeedbackPrompt } from '@/components/FeedbackPrompt';
import { StarterNotice } from '@/features/curve/StarterNotice';
import { matchingPresetId } from '@/lib/presets';
import type { Segment } from '@/types/editor';

// How long to wait after the last curve edit in a burst before recording
// curve_changed — dragging a control point fires many state updates per
// second; this collapses a whole drag gesture (or several rapid clicks) into
// one event instead of flooding the funnel with one per intermediate frame.
const CURVE_CHANGE_DEBOUNCE_MS = 800;

/** Moving the section keeps every curve, so it is not a curve edit. */
function sameCurves(a: Segment[] | null, b: Segment[] | null): boolean {
  return !!a && !!b && a.length === b.length && a.every((segment, i) => segment.curve === b[i].curve);
}

// Video preview pane height, in px — user-resizable via the drag handle below it.
const MIN_PLAYER_H = 200;
const MAX_PLAYER_H = 640;
const DEFAULT_PLAYER_H = 360;

export default function EditorRoute() {
  const project = useEditorStore((state) => state.project);
  const selectedSegmentId = useEditorStore((state) => state.selectedSegmentId);
  const updateSegmentCurve = useEditorStore((state) => state.updateSegmentCurve);
  const minSpeed = useEditorStore((state) => state.minSpeed);
  const maxSpeed = useEditorStore((state) => state.maxSpeed);
  const setMinSpeed = useEditorStore((state) => state.setMinSpeed);
  const setMaxSpeed = useEditorStore((state) => state.setMaxSpeed);
  const playheadTime = useEditorStore((state) => state.playheadTime);
  const ofEnabled = useEditorStore((state) => state.opticalFlowSettings.enabled);
  const [exportOpen, setExportOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);

  // ── Resizable video preview pane ──────────────────────────────────────────
  const mainRef = useRef<HTMLElement>(null);
  const resizingRef = useRef(false);
  const [playerHeight, setPlayerHeight] = useState(DEFAULT_PLAYER_H);

  const onResizerPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    resizingRef.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!resizingRef.current || !mainRef.current) return;
      const top = mainRef.current.getBoundingClientRect().top;
      const next = e.clientY - top;
      setPlayerHeight(Math.max(MIN_PLAYER_H, Math.min(MAX_PLAYER_H, Math.round(next))));
    };
    const onUp = () => {
      if (!resizingRef.current) return;
      resizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  useKeyboardShortcuts();

  useEffect(() => {
    trackEvent({ name: 'editor_opened' });
  }, []);

  // curve_changed — subscribes directly to the store (rather than a `project`
  // prop/selector dependency) so this only reacts to an actual segments-array
  // replacement, not every unrelated store update (playhead ticking during
  // playback, export progress, etc.) — a naive `useEffect` keyed on `project`
  // would re-fire the debounce timer on those too and the event would nearly
  // never actually send while the video is playing.
  useEffect(() => {
    let prevSegments = useEditorStore.getState().project?.segments ?? null;
    const initialProject = useEditorStore.getState().project;
    let prevFileKey = initialProject ? `${initialProject.file.name}:${initialProject.file.duration}` : null;
    let starterClipId = useEditorStore.getState().starterClipId;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = useEditorStore.subscribe((state) => {
      const segments = state.project?.segments ?? null;
      if (segments === prevSegments) return; // unrelated state change — ignore
      const curvesUnchanged = sameCurves(prevSegments, segments);
      const before = prevSegments;
      prevSegments = segments;

      const fileKey = state.project ? `${state.project.file.name}:${state.project.file.duration}` : null;
      const isNewFile = fileKey !== prevFileKey;
      prevFileKey = fileKey;
      // A new/restored clip replaces `segments` too, but that's clip_loaded's
      // signal, not a curve edit — skip it here.
      if (isNewFile || !segments || curvesUnchanged) return;
      // The starter preset is ours, not the user's: applyStarterCurve() runs
      // right after the clip loads and marks the clip in the same update.
      const starter = state.starterClipId !== starterClipId;
      starterClipId = state.starterClipId;
      if (starter && state.starterClipId) return;

      const changed = segments.find((segment) => !before?.some((old) => old.curve === segment.curve)) ?? segments[0];
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        trackEvent({ name: 'curve_changed', props: {
          segmentCount: segments.length,
          // Null means the user shaped the line by hand.
          presetId: matchingPresetId(changed.curve),
        } });
      }, CURVE_CHANGE_DEBOUNCE_MS);
    });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, []);

  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    const persist=()=>{if(!saveProjectManifest(useEditorStore.getState()))window.dispatchEvent(new Event('rampcut:autosave-failed'));};
    const unsubscribe=useEditorStore.subscribe((state,previous)=>{
      if(!state.project||state.soundtrack===previous.soundtrack&&state.clips===previous.clips&&state.audioSettings===previous.audioSettings&&state.blurSettings===previous.blurSettings&&state.opticalFlowSettings===previous.opticalFlowSettings&&state.cropSettings===previous.cropSettings&&state.colorSettings===previous.colorSettings&&state.captionCues===previous.captionCues&&state.captionSettings===previous.captionSettings&&state.exportResolution===previous.exportResolution&&state.beatMarkers===previous.beatMarkers&&state.activeClipId===previous.activeClipId&&state.history===previous.history)return;
      clearTimeout(timer);timer=setTimeout(persist,300);
    });
    const flush=()=>{clearTimeout(timer);const state=useEditorStore.getState();if(state.project)persist();};
    window.addEventListener('pagehide',flush);
    return()=>{window.removeEventListener('pagehide',flush);clearTimeout(timer);unsubscribe();const state=useEditorStore.getState();if(state.project)persist();};
  },[]);

  useEffect(() => {
    const onExport = () => {
      if (project) setExportOpen(true);
    };
    window.addEventListener('rampcut:export', onExport);
    return () => window.removeEventListener('rampcut:export', onExport);
  }, [project]);

  const selectedSegment =
    project?.segments.find((segment) => segment.id === selectedSegmentId) ??
    project?.segments[0] ??
    null;

  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div
      style={{
        minHeight: '100dvh',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
        fontFamily: 'var(--font-sans)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <AppScreenHead title="Rampcut editor" />
      <h1 className="visually-hidden">Rampcut speed ramp editor</h1>
      <TopBar
        onExportClick={() => setExportOpen(true)}
        onToggleSidebar={() => setSidebarOpen(v => !v)}
        onBatchClick={() => setBatchOpen(true)}
      />

      {project ? (
        <div
          className="editor-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '248px minmax(0, 1fr)',
            height: 'calc(100dvh - var(--toolbar-height))',
            flex: 1,
          }}
        >
          {/* Sidebar — desktop (aside) */}
          <aside
            className="editor-sidebar"
            style={{
              borderRight: '1px solid var(--color-border-subtle)',
              backgroundColor: 'var(--color-panel)',
              overflowY: 'auto',
              padding: 12,
            }}
          >
            <Sidebar />
          </aside>

          {/* Main workspace */}
          <main
            ref={mainRef}
            className="editor-main"
            style={{
              position: 'relative',
              display: 'grid',
              // One row per preview/handle/panel/curve/tabs/timeline.
              // The column may shrink below its content: the phone preset strip scrolls inside it.
              gridTemplateColumns: 'minmax(0, 1fr)',
              gridTemplateRows: `${playerHeight}px 8px max-content max-content minmax(220px, 1fr) max-content 100px`,
              minWidth: 0,
              minHeight: 0,
              overflowX: 'hidden',
              overflowY: 'auto',
            }}
          >
            {/* Video preview */}
            <ErrorBoundary>
              <section style={{ minHeight: 0, backgroundColor: '#0a1a1a' }}>
                <VideoPlayer />
              </section>
            </ErrorBoundary>

            {/* Drag handle — resize the video preview pane (useful when switching
                between 9:16 vertical and 16:9 horizontal footage) */}
            <div
              onPointerDown={onResizerPointerDown}
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize video preview"
              style={{
                height: 8,
                touchAction: 'none',
                cursor: 'row-resize',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--color-panel)',
                borderTop: '1px solid var(--color-border-subtle)',
                borderBottom: '1px solid var(--color-border-subtle)',
              }}
            >
              <div style={{ width: 32, height: 3, borderRadius: 999, background: 'var(--color-border-strong)' }} />
            </div>

            {/* Beat Sync panel */}
            <ErrorBoundary>
              <section
                style={{
                  backgroundColor: 'var(--color-curve-bg)',
                  overflowY: 'auto',
                  maxHeight: 240,
                }}
              >
                <BeatSyncPanel />
              </section>
            </ErrorBoundary>

            {/* Captions panel */}
            <ErrorBoundary>
              <section style={{ backgroundColor: 'var(--color-curve-bg)', overflowY: 'auto', maxHeight: 240 }}>
                <CaptionsPanel />
              </section>
            </ErrorBoundary>

            {/* Curve editor */}
            <ErrorBoundary>
              <section
                style={{
                  borderTop: '1px solid var(--color-border-subtle)',
                  borderBottom: '1px solid var(--color-border-subtle)',
                  backgroundColor: 'var(--color-curve-bg)',
                  padding: '12px 16px 10px',
                }}
              >
                {selectedSegment ? (
                  <>
                  <StarterNotice segment={selectedSegment} />
                  <PresetStrip currentCurve={selectedSegment.curve} onSelect={(curve) => updateSegmentCurve(selectedSegment.id, curve)} />
                  <CurveEditor
                    curve={selectedSegment.curve}
                    onChange={(curve, continuing) => updateSegmentCurve(selectedSegment.id, curve, continuing)}
                    height={148}
                    minSpeed={minSpeed}
                    maxSpeed={maxSpeed}
                    onMinSpeedChange={setMinSpeed}
                    onMaxSpeedChange={setMaxSpeed}
                    showSlowMotionHint={!ofEnabled}
                    segmentStartTime={selectedSegment.startTime}
                    segmentEndTime={selectedSegment.endTime}
                    playheadTime={playheadTime}
                  />
                  </>
                ) : (
                  <CurveEmptyState />
                )}
              </section>
            </ErrorBoundary>

            {/* Clip tabs (multi-clip v1) */}
            <ErrorBoundary>
              <ClipTabs />
            </ErrorBoundary>

            {/* Timeline */}
            <ErrorBoundary>
              <section style={{ minHeight: 0 }}>
                <Timeline />
              </section>
            </ErrorBoundary>

          </main>
        </div>
      ) : (
        <main
          style={{
            flex: 1,
            padding: 'clamp(16px, 4vw, 40px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          <div style={{ width: '100%', maxWidth: 760, height: 'clamp(340px, 56vh, 520px)' }}>
            <DropZone />
          </div>
          <div style={{ width: '100%', maxWidth: 760 }}>
            <ProjectTools compact />
          </div>
        </main>
      )}

      {/* Mobile sidebar drawer */}
      <SidebarDrawer open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {exportOpen && project ? <ExportModal onClose={() => setExportOpen(false)} /> : null}
      {batchOpen ? <BatchPanel onClose={() => setBatchOpen(false)} /> : null}
      <SectionPicker />
      <FeedbackPrompt />
    </div>
  );
}

function CurveEmptyState() {
  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        color: 'var(--color-text-subtle)',
        fontSize: 13,
        letterSpacing: '0.01em',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <path d="M3 12 C6 12 8 20 12 20 C16 20 18 4 21 4" />
      </svg>
      Select a segment to edit its speed curve
    </div>
  );
}