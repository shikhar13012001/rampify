import { useEffect, useRef, useState } from 'react';
import { DEMO_CLIPS, findDemoClip } from '@/content/demoClips';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { interpolateSpeed } from '@/lib/curveMath';
import type { SpeedCurve } from '@/types/editor';
import { SpeedGraph } from './SpeedGraph';

interface RampPreviewProps {
  /** Clip to start on. */
  clipId?: string;
  /** Draws and plays this curve instead of the clip's own. */
  preset?: { name: string; curve: SpeedCurve };
  /** Show the Punch / Dunk / Kick buttons. */
  pickClip?: boolean;
  /** Set when the poster is the largest thing in the first screen. */
  priority?: boolean;
  onClipChange?: (clipId: string) => void;
}

/**
 * Plays an action clip and changes the video's playbackRate along the curve on
 * every frame. A playback preview, not an exported file. Muted, loops, starts
 * only on screen, and never by itself under reduced motion or data saver.
 */
export function RampPreview({ clipId, preset, pickClip = false, priority = false, onClipChange }: RampPreviewProps) {
  const [clip, setClip] = useState(() => findDemoClip(clipId ?? null));
  const [ramped, setRamped] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const pausedByUser = useRef(false);
  const reduced = usePrefersReducedMotion();
  const curve = preset?.curve ?? clip.curve;

  // The video has no src until it should play, so the page never downloads it early.
  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.src.endsWith(clip.src)) video.src = clip.src;
    void video.play().catch(() => {});
  };

  useEffect(() => {
    const video = videoRef.current;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!video) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { video.pause(); return; }
      if (reduced || saveData || pausedByUser.current) return;
      if (!video.src.endsWith(clip.src)) video.src = clip.src;
      void video.play().catch(() => {});
    }, { threshold: 0.4 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [clip, reduced]);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        const at = Math.min(1, video.currentTime / clip.duration);
        const speed = ramped ? interpolateSpeed(curve, at) : 1;
        if (Math.abs(video.playbackRate - speed) > 0.01) video.playbackRate = speed;
        if (playheadRef.current) playheadRef.current.style.left = `${(at * 100).toFixed(2)}%`;
        if (readoutRef.current) readoutRef.current.textContent = `${speed.toFixed(2)}×`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clip, curve, ramped]);

  const toggle = () => {
    pausedByUser.current = playing;
    if (playing) videoRef.current?.pause();
    else play();
  };

  const choose = (id: string) => {
    pausedByUser.current = false;
    setFailed(false);
    setClip(findDemoClip(id));
    onClipChange?.(id);
    const video = videoRef.current;
    if (!video) return;
    video.src = findDemoClip(id).src;
    void video.play().catch(() => {});
  };

  const slowest = Math.min(...curve.points.map((p) => p.speed));
  const fastest = Math.max(...curve.points.map((p) => p.speed));
  const constant = slowest === fastest && slowest !== 1;

  return (
    <figure className="ramp-preview">
      {pickClip && (
        <div className="ramp-tabs" role="group" aria-label="Demo clip">
          {DEMO_CLIPS.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === clip.id} onClick={() => choose(c.id)}>{c.label}</button>
          ))}
        </div>
      )}
      <div className="ramp-stage">
        <img
          key={clip.poster}
          src={clip.poster}
          alt={clip.alt}
          width={960}
          height={540}
          decoding="async"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
        />
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => { if (videoRef.current?.src) setFailed(true); }}
        />
        <span className="ramp-speed" aria-hidden="true"><span ref={readoutRef}>1.00×</span></span>
        <button type="button" className="ramp-play" onClick={toggle} aria-label={playing ? 'Pause clip' : 'Play clip'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5l11 7-11 7z" />}
          </svg>
        </button>
      </div>
      {failed && <p role="status" className="ramp-caption">This browser could not play the clip. The curve below still shows the ramp.</p>}
      <SpeedGraph
        curve={curve}
        playheadRef={playheadRef}
        label={`${preset?.name ?? clip.label} speed curve, ${constant ? `${slowest}× throughout` : `from ${slowest}× to ${fastest}×`}`}
      />
      <figcaption className="ramp-caption">
        <button type="button" className="ramp-compare" aria-pressed={!ramped} onClick={() => setRamped((on) => !on)}>
          {constant ? (ramped ? 'Play at normal speed' : `Play at ${slowest}×`) : (ramped ? 'Play without the ramp' : 'Play with the ramp')}
        </button>
        <span>
          {slowest !== fastest && (curve.type === 'bezier' ? 'Bezier curve: speed eases in and out. ' : 'Linear curve: speed changes at a fixed rate. ')}
          Live preview, played by your browser.
        </span>
      </figcaption>
    </figure>
  );
}
