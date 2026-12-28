import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { RampPreview } from '@/components/marketing/RampPreview';
import { MAX_SECTION_SECONDS } from '@/lib/clipSection';
import { constantCurve, editorLinkForSpeed, MAX_CONSTANT_SPEED, MIN_CONSTANT_SPEED, speedForLength } from '@/lib/constantSpeed';
import { GUEST_EXPERIMENT, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';
import type { Faq } from '@/content/schema';

const SPEEDS = [0.5, 1.5, 2, 4];
const TABLE_SPEEDS = [0.25, 0.5, 0.75, 1.25, 1.5, 2, 4];
const TABLE_CLIP_SECONDS = 20;

const seconds = (value: number) => String(Math.round(value * 100) / 100);

const FAQ: Faq[] = [
  { q: 'Does the sound change speed too?', a: 'Yes. Sound follows the new speed. "Preserve pitch" keeps voices at their normal pitch. Turn it off and slowed sound goes deep while sped-up sound goes high.' },
  { q: 'Is my video uploaded?', a: 'No. The speed change and the export both run in your browser, on your computer.' },
  { q: 'Is it free?', a: `You get ${GUEST_EXPERIMENT.allowance} export at 1080p without an account. A free account gives you ${SIGNED_IN_FREE_LIMIT} exports a month. No plan adds a watermark.` },
  { q: 'Can I change the speed of a long video?', a: `Partly. You can open a file up to 10 minutes and 100 MB, but you edit and export up to ${MAX_SECTION_SECONDS} seconds of it. You choose which part.` },
  { q: 'Does it work on a phone?', a: 'iPhones and iPads cannot run the export. Use Chrome, Edge or Firefox on a computer.' },
];

interface SpeedPickerProps {
  speed: number | null;
  clip: string;
  target: string;
  onSpeed: (speed: number) => void;
  onClip: (value: string) => void;
  onTarget: (value: string) => void;
}

function SpeedPicker({ speed, clip, target, onSpeed, onClip, onTarget }: SpeedPickerProps) {
  const shown = speed ?? 1;
  const preset = useMemo(() => ({ name: `${shown}×`, curve: constantCurve(shown) }), [shown]);
  return (
    <div>
      <div className="ramp-tabs is-wrap" role="group" aria-label="Speed">
        {SPEEDS.map((s) => <button key={s} type="button" aria-pressed={s === speed} onClick={() => onSpeed(s)}>{s}×</button>)}
      </div>
      <div className="speed-length" role="group" aria-label="Set the speed by length">
        <label>
          Clip length (seconds)
          <input type="number" inputMode="decimal" min={0.1} max={MAX_SECTION_SECONDS} step="any" value={clip} onChange={(e) => onClip(e.target.value)} />
        </label>
        <label>
          New length (seconds)
          <input type="number" inputMode="decimal" min={0.1} step="any" value={target} aria-describedby="speed-length-result" onChange={(e) => onTarget(e.target.value)} />
        </label>
        <p id="speed-length-result" role="status">
          {speed === null
            ? `Enter two lengths that need a speed between ${MIN_CONSTANT_SPEED}× and ${MAX_CONSTANT_SPEED}×.`
            : `Plays at ${speed}×`}
        </p>
      </div>
      <RampPreview clipId="punch" preset={preset} priority />
    </div>
  );
}

export function VideoSpeedChangerFeature() {
  const [speed, setSpeed] = useState<number | null>(2);
  const [clip, setClip] = useState('20');
  const [target, setTarget] = useState('10');

  const pickSpeed = (next: number) => {
    setSpeed(next);
    if (Number(clip) > 0) setTarget(seconds(Number(clip) / next));
  };
  const changeClip = (value: string) => {
    setClip(value);
    // The chosen speed stays; the new length follows it.
    if (speed !== null && Number(value) > 0) setTarget(seconds(Number(value) / speed));
    else setSpeed(speedForLength(Number(value), Number(target)));
  };
  const changeTarget = (value: string) => {
    setTarget(value);
    setSpeed(speedForLength(Number(clip), Number(value)));
  };

  return (
    <FeaturePageLayout
      path="/features/video-speed-changer"
      name="Video speed changer"
      title="Video Speed Changer: Slow Down or Speed Up a Clip | Rampcut"
      description="Slow a video to 0.5×, speed it up to 2×, or type the length you need. Your clip stays on your computer and exports as an MP4 with no watermark."
      h1="Change the speed of a video"
      intro="Pick a speed or type the length you want. Then open the editor, choose your clip and export it."
      hero={<SpeedPicker speed={speed} clip={clip} target={target} onSpeed={pickSpeed} onClip={changeClip} onTarget={changeTarget} />}
      primary={{ label: speed === null ? 'Open the editor' : `Use ${speed}× on my clip`, to: speed === null ? '/editor' : editorLinkForSpeed(speed) }}
      secondary={{ label: 'Try it on the demo clip', to: speed === null ? '/editor?demo=1' : editorLinkForSpeed(speed, true) }}
      note={`First 1080p export free, no account. Edit up to ${MAX_SECTION_SECONDS} seconds of a clip, 100 MB a file.`}
      faq={FAQ}
    >
      <FeatureSection heading="How to speed up or slow down a video">
        <ol>
          <li>Pick a speed above. Below 1× slows the clip down, and above 1× speeds it up.</li>
          <li>Click the button with your speed on it. The editor opens with that speed ready.</li>
          <li>Choose an MP4, MOV or WebM. If it runs past {MAX_SECTION_SECONDS} seconds, pick the part to use.</li>
          <li>Press play to check it, then click Export. The MP4 saves to your computer.</li>
        </ol>
      </FeatureSection>

      <FeatureSection heading="How long will the video be?">
        <p>Divide the clip's length by the speed. A {TABLE_CLIP_SECONDS}-second clip at 2× lasts {TABLE_CLIP_SECONDS / 2} seconds.</p>
        <div className="site-scroll">
          <table className="site-table">
            <thead><tr><th scope="col">Speed</th><th scope="col">A {TABLE_CLIP_SECONDS}-second clip lasts</th></tr></thead>
            <tbody>
              {TABLE_SPEEDS.map((s) => <tr key={s}><td>{s}×</td><td>{seconds(TABLE_CLIP_SECONDS / s)} seconds</td></tr>)}
            </tbody>
          </table>
        </div>
      </FeatureSection>

      <FeatureSection heading="Why does slowed video look choppy?">
        <p>
          Slowing a clip spreads the same frames over more time. A 30 fps clip at 0.5× shows 15 different frames a second, and fast
          movement starts to stutter. Film at 60 fps or higher when you plan to slow down.
        </p>
        <p>
          If you already have the footage, Pro can <Link to="/features/ai-slow-motion">generate the missing frames</Link>.
        </p>
      </FeatureSection>

      <FeatureSection heading="Do you want only part of the clip to change speed?">
        <p>
          One speed changes the whole clip evenly. To slow only the jump, or rush up to the hit, draw
          a <Link to="/features/speed-ramp">speed ramp</Link> or start from a <Link to="/curves">speed curve preset</Link>.
        </p>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
