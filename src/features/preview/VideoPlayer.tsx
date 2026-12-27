import {unlockedAudioPosition} from '@/lib/previewAudio';
import {buildTimeMap,sourceToOutput} from '@/lib/renderPlan';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { interpolateSpeed } from '@/lib/curveMath';
import { ASSUMED_FPS, findTransitionPoints, hasSlowSegments, INTENSITY_NUM } from '@/lib/ffmpegBridge';
import { getBlurIntensity, getTransitionFrameCount } from '@/lib/blurMath';
import { buildCssColorFilter } from '@/lib/videoFilters';
import { planTierFor } from '@/lib/exportLimits';
import { canUseBlurIntensity } from '@/lib/planConfig';
import { useEditorStore } from '@/store/editorStore';
import type { Segment } from '@/types/editor';
import { formatTime } from './formatTime';
import { visibleRange } from '@/lib/clipSection';

function getActiveSegment(segments: Segment[], time: number) {
  return segments.find((s) => time >= s.startTime && time <= s.endTime) ?? null;
}

function getSegmentSpeedAtTime(segment: Segment, time: number) {
  const duration = segment.endTime - segment.startTime;
  if (duration <= 0) return 1;
  return interpolateSpeed(segment.curve, (time - segment.startTime) / duration);
}

/** Returns true when any segment has a speed range wider than the threshold. */
function segmentsHaveSpeedRamp(segments: Segment[], threshold = 0.35): boolean {
  return segments.some((seg) => {
    const speeds = seg.curve.points.map((p) => p.speed);
    return Math.max(...speeds) - Math.min(...speeds) > threshold;
  });
}

export function VideoPlayer() {
  const project         = useEditorStore((s) => s.project);
  const isPlaying       = useEditorStore((s) => s.isPlaying);
  const playheadTime    = useEditorStore((s) => s.playheadTime);
  const user            = useEditorStore((s) => s.user);
  const isPro           = useEditorStore((s) => s.isPro);
  const tier            = planTierFor(!!user, isPro);
  const setPlaying      = useEditorStore((s) => s.setPlaying);
  const setPlayheadTime = useEditorStore((s) => s.setPlayheadTime);
  const openUpgrade     = useEditorStore((s) => s.setUpgradeModalOpen);

  const sourceAudioRef=useRef<HTMLAudioElement>(null);
  const lastAudioSeekRef=useRef(0);
  const clockRef=useRef(0);
  const musicRef=useRef<HTMLAudioElement>(null);
  const soundtrack=useEditorStore(s=>s.soundtrack);
  const clips=useEditorStore(s=>s.clips);
  const activeClipId=useEditorStore(s=>s.activeClipId);
  const videoRef      = useRef<HTMLVideoElement>(null);
  const rafRef        = useRef<number>(0);
  const fromVideoRef  = useRef(false);
  const lastSpeedRef  = useRef(1);

  // ── Playback rate sync ────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !project) return;
    const segment = getActiveSegment(project.segments, playheadTime);
    const speed   = segment ? getSegmentSpeedAtTime(segment, playheadTime) : 1;
    const clamped = Math.max(0.0625, Math.min(16, speed));
    if (clamped !== lastSpeedRef.current) {
      lastSpeedRef.current = clamped;
      video.playbackRate = clamped;
    }
  }, [project, playheadTime]);

  // ── Play/pause sync ───────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      if(project){
        // Past the last kept second: play again from the first one, as a finished clip does.
        const next=project.segments.find(s=>video.currentTime<s.endTime-.02)??project.segments[0];
        if(next&&(video.currentTime<next.startTime||video.currentTime>=next.endTime-.02))video.currentTime=next.startTime;
      }
      video.play().catch(() => setPlaying(false));
    }
    else video.pause();
  }, [isPlaying, setPlaying, project]);

  // Keep variable-speed preview and its audio clock updated on each paint.
  useEffect(()=>{
    if(!isPlaying||!project)return;
    const tick=()=>{const video=videoRef.current;if(!video)return;
      const next=project.segments.find(s=>video.currentTime<s.endTime);
      if(!next){video.pause();setPlaying(false);return;}
      if(video.currentTime<next.startTime)video.currentTime=next.startTime;
      video.playbackRate=Math.max(.0625,Math.min(16,getSegmentSpeedAtTime(next,video.currentTime)));
      fromVideoRef.current=true;setPlayheadTime(video.currentTime);clockRef.current=requestAnimationFrame(tick);
    };clockRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(clockRef.current);
  },[isPlaying,project,setPlaying,setPlayheadTime]);

  // ── Mirror video.currentTime → store ─────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTimeUpdate = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        fromVideoRef.current = true;
        const next=project?.segments.find(s=>video.currentTime<s.endTime);
        if(isPlaying&&project){if(!next){video.pause();setPlaying(false);}else if(video.currentTime<next.startTime)video.currentTime=next.startTime;}
        setPlayheadTime(video.currentTime);
      });
    };
    const onEnded = () => setPlaying(false);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('ended', onEnded);
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('ended', onEnded);
      cancelAnimationFrame(rafRef.current);
    };
  }, [setPlayheadTime, setPlaying, project, isPlaying]);

  // ── Seek on external playhead changes ────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (fromVideoRef.current) { fromVideoRef.current = false; return; }
    video.currentTime = playheadTime;
  }, [playheadTime]);

  // A new source starts at 0 even when the playhead value didn't change, as
  // when switching between two clips whose sections start at the same second.
  const sourceUrl = project?.file.url;
  useEffect(() => {
    if (videoRef.current && sourceUrl) videoRef.current.currentTime = useEditorStore.getState().playheadTime;
  }, [sourceUrl]);

  useEffect(()=>{
    const music=musicRef.current,video=videoRef.current;if(!music||!video||!soundtrack||!activeClipId)return;
    const map=buildTimeMap(clips),output=sourceToOutput(map,activeClipId,playheadTime);
    const position=(output??0)-soundtrack.offset+soundtrack.trimStart;
    const headroom=Math.max(1,soundtrack.gain+soundtrack.sourceGain);
    video.volume=soundtrack.sourceGain/headroom;music.volume=soundtrack.gain/headroom;
    if(Math.abs(music.currentTime-position)>.12)music.currentTime=Math.max(0,Math.min(soundtrack.duration,position));
    if(isPlaying&&output!==null&&position>=soundtrack.trimStart&&position<soundtrack.trimEnd)void music.play().catch(()=>{});else music.pause();
  },[soundtrack,playheadTime,isPlaying,activeClipId,clips]);
  useEffect(()=>{if(!soundtrack&&videoRef.current)videoRef.current.volume=1;},[soundtrack]);

  const togglePlay = useCallback(() => setPlaying(!isPlaying), [isPlaying, setPlaying]);

  const blurSettings = useEditorStore((s) => s.blurSettings);
  const audioSettings = useEditorStore(s => s.audioSettings);
  useEffect(() => { if(videoRef.current) videoRef.current.preservesPitch=audioSettings.preservePitch; }, [audioSettings.preservePitch]);

  useEffect(()=>{
    const audio=sourceAudioRef.current;if(!audio||!project||audioSettings.lockToSpeed!==false)return;
    const state=unlockedAudioPosition({id:'preview',...project},playheadTime);
    audio.playbackRate=1;audio.volume=soundtrack?soundtrack.sourceGain/Math.max(1,soundtrack.gain+soundtrack.sourceGain):1;
    const segment=getActiveSegment(project.segments,playheadTime);
    audio.muted=!!audioSettings.muteDuringRamp&&!!segment&&Math.abs(getSegmentSpeedAtTime(segment,playheadTime)-1)>.01;
    // Unlocked audio is its own 1x clock, so it only needs rough alignment with the picture. Seeking on
    // every small drift restarts buffering of the file, which made the first plays stutter or stay silent.
    // Seek only for a real jump (a new section) or a sustained drift, never while a seek is in flight.
    const drift=Math.abs(audio.currentTime-state.time),now=performance.now();
    if(state.audible&&!audio.seeking&&(drift>.5||(isPlaying?drift>.25&&now-lastAudioSeekRef.current>500:drift>.05))){audio.currentTime=state.time;lastAudioSeekRef.current=now;}
    // Start only once enough is buffered; the effect re-runs every frame, so it starts as soon as it can.
    if(isPlaying&&state.audible){if(audio.paused&&audio.readyState>=3)void audio.play().catch(()=>{});}else audio.pause();
  },[project,playheadTime,isPlaying,audioSettings,soundtrack]);

  const activeSegment = project
    ? getActiveSegment(project.segments, playheadTime)
    : null;
  const rawSpeed = activeSegment ? getSegmentSpeedAtTime(activeSegment, playheadTime) : 1;
  const clamped  = Math.max(0.0625, Math.min(16, rawSpeed));
  const speedWarn = clamped !== rawSpeed;

  // Times shown to the user count from the start of the kept section.
  const range = project ? visibleRange(project.file.duration, project.segments) : { start: 0, end: 0 };
  const duration = range.end - range.start;
  const shownTime = Math.max(0, Math.min(duration, playheadTime - range.start));

  // ── Motion blur preview ──────────────────────────────────────────────────
  // Anyone whose tier can actually export the CURRENTLY SELECTED intensity
  // (Pro: any intensity; Free: Balanced only; Guest: none) sees intensity-scaled
  // blur that matches what export will produce. Everyone else still sees a
  // fixed teaser once they've explicitly toggled blur on, so they know what
  // they'd get by switching to Balanced or upgrading — it's never automatic
  // just because a ramp exists.
  const blurWillExport = canUseBlurIntensity(blurSettings.intensity, tier);
  const INTENSITY_MULT: Record<string, number> = { subtle: 0.6, balanced: 1.2, cinematic: 2.2 };

  // The real export (ffmpegBridge.ts's processWithBlur) only blurs a short
  // window around actual speed-TRANSITION points (found by findTransitionPoints)
  // — never the full duration of a flat sped-up region. This previously drove
  // blurPx off `rawSpeed` deviating from 1×, so a clip held flat at e.g. 3×
  // showed blur continuously for its whole length — including static UI
  // elements baked into the footage — which never happens in the real export.
  // Reusing the same transition list, window size, and intensity math here
  // (rather than a different, continuous timing model) makes the preview's
  // WHEN and HOW MUCH match the export; a CSS filter still can't replicate the
  // export's per-pixel "skip static regions" gating, so static content will
  // still look softer here than in the final render.
  const transitions = useMemo(
    () => (project ? findTransitionPoints(project.segments) : []),
    [project],
  );

  const transitionBlur = (() => {
    if (!blurSettings.enabled) return null;
    const intensityNum = INTENSITY_NUM[blurSettings.intensity] ?? 0.66;
    for (const tp of transitions) {
      const effectiveDelta = tp.speedDelta * intensityNum;
      const n = getTransitionFrameCount(effectiveDelta);
      const halfDur = n / (2 * ASSUMED_FPS);
      const tStart = Math.max(0, tp.inputTime - halfDur);
      const tEnd = tp.inputTime + halfDur;
      if (playheadTime < tStart || playheadTime > tEnd) continue;
      // 1 at the transition's centre, fading to 0 at the window edges —
      // mirrors the real blend's exponentially-decreasing per-frame weights.
      const proximity = 1 - Math.abs(playheadTime - tp.inputTime) / halfDur;
      return { proximity, intensity: getBlurIntensity(tp.speedFrom, tp.speedTo) * intensityNum };
    }
    return null;
  })();

  const blurPx = useMemo(() => {
    if (!project || !transitionBlur) return 0;
    const { proximity, intensity } = transitionBlur;
    if (blurWillExport) {
      const mult = INTENSITY_MULT[blurSettings.intensity] ?? 1.2;
      return Math.min(8, intensity * proximity * 6 * mult);
    }
    if (segmentsHaveSpeedRamp(project.segments)) {
      return Math.min(4, intensity * proximity * 4);
    }
    return 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, blurWillExport, blurSettings.intensity, transitionBlur]);

  // Bottom hint strip: shown when previewing a feature that won't actually
  // apply at this tier/setting (blur at an intensity this tier can't export,
  // or AI frame interpolation for anyone but Pro).
  const ofSettings = useEditorStore((s) => s.opticalFlowSettings);
  const hasSpeedRamp = useMemo(
    () => !blurWillExport && blurSettings.enabled && !!project && segmentsHaveSpeedRamp(project.segments),
    [blurWillExport, blurSettings.enabled, project],
  );
  const previewingOF = useMemo(
    () => !isPro && ofSettings.enabled && !!project && hasSlowSegments(project.segments),
    [isPro, ofSettings.enabled, project],
  );

  // Crop guide: shows what export will actually keep, mirroring the same
  // centered crop-to-fill math as videoFilters.ts's buildCropFilter (ffmpeg's
  // crop filter centers by default: x=(in_w-out_w)/2, y=(in_h-out_h)/2) — so
  // this overlay is a faithful preview, not a rough approximation. Without
  // this, enabling crop exported blind: the user had no idea what was about
  // to be cut off until after downloading the file.
  // Color grading preview — was previously wired into export only
  // (ffmpegBridge.ts/videoFilters.ts's buildColorFilter), never shown here,
  // so toggling a preset had no visible effect until export. buildCssColorFilter
  // is a CSS-filter approximation of the same preset (not pixel-identical —
  // CSS has no equivalent to ffmpeg's arbitrary tone curves — but a real,
  // visible preview instead of none), same honesty pattern as blur's CSS
  // blur() approximation below.
  const colorSettings = useEditorStore((s) => s.colorSettings);
  const cssColorFilter = colorSettings.enabled ? buildCssColorFilter(colorSettings.preset) : null;

  const cropSettings = useEditorStore((s) => s.cropSettings);
  const cropGuide = useMemo(() => {
    if (!cropSettings.enabled || cropSettings.preset === 'original' || !project) return null;
    const [arW, arH] = cropSettings.preset.split(':').map(Number);
    const sourceAR = project.file.width / project.file.height;
    const targetAR = arW / arH;
    const widthFrac  = sourceAR > targetAR ? targetAR / sourceAR : 1;
    const heightFrac = sourceAR > targetAR ? 1 : sourceAR / targetAR;
    return {
      leftPct: ((1 - widthFrac) / 2) * 100,
      topPct: ((1 - heightFrac) / 2) * 100,
      widthPct: widthFrac * 100,
      heightPct: heightFrac * 100,
    };
  }, [cropSettings.enabled, cropSettings.preset, project]);

  if (!project) return null;

  const progress = Number.isFinite(duration) && duration > 0 ? shownTime / duration : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', backgroundColor: '#000' }}>
      {soundtrack?.url&&<audio ref={musicRef} src={soundtrack.url} preload="metadata"/>}
      {project?.file.url&&audioSettings.lockToSpeed===false&&<audio ref={sourceAudioRef} src={project.file.url} preload="auto"/>}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* Sized to the video's own intrinsic aspect ratio via CSS aspect-ratio,
            so the crop guide below (an absolutely-positioned sibling) can align
            to the video's actual rendered box without a JS layout measurement. */}
        <div
          style={{
            position: 'relative',
            maxWidth: '100%',
            maxHeight: '100%',
            aspectRatio: `${project.file.width} / ${project.file.height}`,
          }}
        >
          <video
            ref={videoRef}
            muted={audioSettings.lockToSpeed===false||!!audioSettings.muteDuringRamp && Math.abs(rawSpeed-1)>.01}
            src={project.file.url}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              // CSS blur simulates the motion blur the user gets on Pro export;
              // cssColorFilter simulates the selected color-grading preset.
              // CSS's `filter` property takes a single space-separated function
              // list, so both must be combined into one string, not set twice.
              filter: [
                blurPx > 0.15 ? `blur(${blurPx.toFixed(1)}px)` : null,
                cssColorFilter,
              ].filter(Boolean).join(' ') || undefined,
              transition: 'filter 0.08s linear',
            }}
            onClick={togglePlay}
          />

          {cropGuide && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${cropGuide.leftPct}%`,
                top: `${cropGuide.topPct}%`,
                width: `${cropGuide.widthPct}%`,
                height: `${cropGuide.heightPct}%`,
                boxSizing: 'border-box',
                border: '2px dashed rgba(255,255,255,0.85)',
                boxShadow: '0 0 0 2000px rgba(0,0,0,0.45)',
                pointerEvents: 'none',
              }}
            />
          )}
        </div>

        {/* Play button overlay */}
        {!isPlaying && (
          <button
            onClick={togglePlay}
            aria-label="Play"
            style={{
              position: 'absolute', inset: 0, margin: 'auto',
              width: 62, height: 62, borderRadius: '50%',
              backgroundColor: 'rgba(7, 8, 15, 0.62)',
              border: '1px solid rgba(139, 111, 255, 0.25)',
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              boxShadow: '0 0 32px rgba(139, 111, 255, 0.15), inset 0 1px 0 rgba(255,255,255,0.06)',
              transition: 'transform 0.15s, box-shadow 0.15s',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.05)';
              (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 40px rgba(139, 111, 255, 0.25), inset 0 1px 0 rgba(255,255,255,0.08)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)';
              (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 32px rgba(139, 111, 255, 0.15), inset 0 1px 0 rgba(255,255,255,0.06)';
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="white" aria-hidden="true" style={{ marginLeft: 2 }}>
              <polygon points="5,3 19,12 5,21" />
            </svg>
          </button>
        )}

        {/* Speed + warning badges — top-left */}
        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
          <Badge>{clamped.toFixed(2)}x</Badge>
          {speedWarn && <Badge tone="warning">preview clamped</Badge>}
        </div>

        {/* Time badge — bottom-right */}
        <div style={{ position: 'absolute', right: 12, bottom: 12 }}>
          <Badge>{formatTime(shownTime)} / {formatTime(duration)}</Badge>
        </div>

        {/* Bottom hint strip */}
        {(hasSpeedRamp || previewingOF || (blurWillExport && blurSettings.enabled && segmentsHaveSpeedRamp(project.segments))) && (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              padding: '6px 14px',
              background: 'linear-gradient(0deg, rgba(0,0,0,0.72) 0%, transparent 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {blurWillExport && blurSettings.enabled ? (
              <span style={{ fontSize: 11, color: 'rgba(28,228,184,0.85)', fontWeight: 500 }}>
                Motion blur preview — timing matches export; static areas render sharper in the final video
              </span>
            ) : (
              <>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', fontWeight: 500 }}>
                  {hasSpeedRamp
                    ? (tier === 'guest'
                        ? 'Preview only — sign in to export with motion blur'
                        : 'Preview only — switch to Balanced, or upgrade for this intensity')
                    : (tier === 'guest'
                        ? 'AI smoothing preview — sign in and upgrade to export it'
                        : 'AI smoothing preview — export with Pro for real frame interpolation')}
                </span>
                <button
                  type="button"
                  onClick={() => openUpgrade(true, 'preview')}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#b8a4ed',
                    background: 'rgba(184,164,237,0.18)',
                    border: '1px solid rgba(184,164,237,0.35)',
                    borderRadius: 5,
                    padding: '2px 8px',
                    cursor: 'pointer',
                    letterSpacing: '0.01em',
                  }}
                >
                  {tier === 'guest' ? 'Sign in' : 'Upgrade'}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <TransportBar
        isPlaying={isPlaying}
        playheadTime={playheadTime}
        shownTime={shownTime}
        duration={duration}
        progress={progress}
        onTogglePlay={togglePlay}
        onSeek={(time) => setPlayheadTime(range.start + time)}
      />
    </div>
  );
}

// ─── TransportBar ─────────────────────────────────────────────────────────────

interface TransportBarProps {
  isPlaying: boolean;
  /** Source seconds, used to split. */
  playheadTime: number;
  /** Seconds since the start of the section, used for display. */
  shownTime: number;
  duration: number;
  progress: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
}

function TransportBar({ isPlaying, playheadTime, shownTime, duration, progress, onTogglePlay, onSeek }: TransportBarProps) {
  const splitSegment = useEditorStore((s) => s.splitSegment);
  const project      = useEditorStore((s) => s.project);

  const canSplit = project?.segments.some(
    (s) => playheadTime > s.startTime + 0.05 && playheadTime < s.endTime - 0.05,
  ) ?? false;

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ratio = Number(e.target.value);
    if (Number.isFinite(duration) && duration > 0) onSeek(ratio * duration);
  };

  const handleSplit = () => {
    if (!project) return;
    const seg = project.segments.find(
      (s) => playheadTime > s.startTime + 0.05 && playheadTime < s.endTime - 0.05,
    );
    if (seg) splitSegment(seg.id, playheadTime);
  };

  return (
    <div style={{ height: 46, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', backgroundColor: 'var(--color-surface)', borderTop: '1px solid var(--color-border-subtle)' }}>
      <button
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        style={{
          width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
          background: 'rgba(139, 111, 255, 0.1)',
          border: '1px solid rgba(139, 111, 255, 0.3)',
          cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--color-text)',
          transition: 'background 0.15s, border-color 0.15s',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(139, 111, 255, 0.16)';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(139, 111, 255, 0.45)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(139, 111, 255, 0.1)';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(139, 111, 255, 0.3)';
        }}
      >
        {isPlaying ? (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="5" y="3" width="4" height="18" /><rect x="15" y="3" width="4" height="18" />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="5,3 19,12 5,21" />
          </svg>
        )}
      </button>

      <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)', flexShrink: 0, minWidth: 92, fontWeight: 500 }}>
        {formatTime(shownTime)} / {formatTime(duration)}
      </span>

      <div style={{ flex: 1, position: 'relative', height: 20, display: 'flex', alignItems: 'center' }}>
        <div style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: '100%', height: 3, backgroundColor: 'var(--color-border-strong)', borderRadius: 2 }} />
        <div style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: `${progress * 100}%`, height: 3, backgroundColor: 'var(--color-primary)', borderRadius: 2, pointerEvents: 'none', boxShadow: '0 0 8px rgba(139, 111, 255, 0.3)' }} />
        <input
          type="range" min={0} max={1} step={0.0001}
          value={Number.isFinite(progress) ? progress : 0}
          onChange={handleScrub}
          className="editor-scrub"
          aria-label="Playback position"
          aria-valuetext={`${formatTime(shownTime)} of ${formatTime(duration)}`}
          style={{ position: 'absolute', inset: 0, width: '100%', opacity: 0, cursor: 'pointer', height: '100%' }}
        />
      </div>

      <button
        onClick={handleSplit}
        disabled={!canSplit}
        title="Split segment at playhead (S)"
        style={{
          flexShrink: 0, padding: '5px 11px', borderRadius: 7,
          background: canSplit ? 'rgba(139, 111, 255, 0.12)' : 'transparent',
          border: `1px solid ${canSplit ? 'rgba(139, 111, 255, 0.4)' : 'var(--color-border)'}`,
          color: canSplit ? '#b8a4ed' : 'var(--color-text-disabled)',
          fontSize: 12, fontWeight: 600,
          cursor: canSplit ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', gap: 5,
          transition: 'background 0.15s, border-color 0.15s, color 0.15s',
          letterSpacing: '-0.01em',
        }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <line x1="12" y1="2" x2="12" y2="22" /><path d="M2 12h4M18 12h4" />
        </svg>
        Split
      </button>
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────

function Badge({ children, tone = 'default' }: { children: React.ReactNode; tone?: 'default' | 'warning' }) {
  return (
    <div style={{
      backgroundColor: tone === 'warning' ? 'rgba(249,115,22,0.85)' : 'rgba(139, 111, 255, 0.85)',
      color: '#fff', fontSize: 11, fontWeight: 700,
      fontFamily: 'var(--font-mono)', padding: '3px 9px', borderRadius: 999,
      letterSpacing: '0.01em',
      boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
      backdropFilter: 'blur(4px)',
      WebkitBackdropFilter: 'blur(4px)',
    }}>
      {children}
    </div>
  );
}
