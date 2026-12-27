import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { RampPreview } from '@/components/marketing/RampPreview';
import { SpeedGraph } from '@/components/marketing/SpeedGraph';
import { CURVES } from '@/content/curves.mjs';
import { DEMO_CLIPS } from '@/content/demoClips';
import { heroMoment, bulletTime, montage } from '@/lib/presets';
import { FREE_BLUR_INTENSITY, GUEST_EXPERIMENT, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';
import type { Faq } from '@/content/schema';

const RAMPS = [
  { id: null, name: 'Slow on impact', curve: null },
  { id: 'heroMoment', name: 'Hero Moment', curve: heroMoment },
  { id: 'bulletTime', name: 'Bullet Time', curve: bulletTime },
  { id: 'montage', name: 'Montage', curve: montage },
];

/** The punch ramp drawn both ways from the same points. */
const PUNCH = DEMO_CLIPS[0].curve;
const CURVE_TYPES = [
  { type: 'bezier', name: 'Bezier', use: 'Speed eases in and out. Use it for punches, jumps, dunks and reveals.' },
  { type: 'linear', name: 'Linear', use: 'The change starts and stops at each point, with no easing. Use it for whip pans and hard hits on a beat.' },
] as const;

/** Source frames shown per second of playback once footage is slowed. */
const SOURCE_FPS = [24, 30, 60, 120];
const SLOW_SPEEDS = [0.5, 0.25];

const FAQ: Faq[] = [
  { q: 'Do I need an account?', a: `Not for your first export. You get ${GUEST_EXPERIMENT.allowance} at 1080p without signing in. After that, a free account gives you ${SIGNED_IN_FREE_LIMIT} exports a month.` },
  { q: 'Does it work on an iPhone?', a: 'No. Browsers on iPhone and iPad cannot run the export engine yet. Use Chrome, Edge or Firefox on a computer.' },
  { q: 'Is there a watermark?', a: 'No, on any plan.' },
  { q: 'What happens to the sound?', a: 'It follows the ramp. "Preserve pitch" keeps voices at their normal pitch. Turn it off and slow parts go deep while fast parts go high.' },
];

function SpeedRampHero({ index, onPick }: { index: number; onPick: (index: number) => void }) {
  const ramp = RAMPS[index];
  return (
    <div>
      <div className="ramp-tabs is-wrap" role="group" aria-label="Speed ramp">
        {RAMPS.map((r, i) => <button key={r.name} type="button" aria-pressed={i === index} onClick={() => onPick(i)}>{r.name}</button>)}
      </div>
      <RampPreview clipId="punch" preset={ramp.curve ? { name: ramp.name, curve: ramp.curve } : undefined} priority />
    </div>
  );
}

export function SpeedRampFeature() {
  const [index, setIndex] = useState(0);
  const preset = RAMPS[index].id;
  return (
    <FeaturePageLayout
      path="/features/speed-ramp"
      name="Speed ramp"
      title="Online Speed Ramp Editor: Draw a Speed Curve | Rampcut"
      description="Draw a speed curve from 0.1× to 10× in your browser and export the ramp as an MP4. Start from a preset or the demo clip. First export needs no account."
      h1="Speed ramp a video by drawing its speed curve"
      intro="Drag a point down to slow the clip, up to speed it up. The preview follows the line you draw."
      hero={<SpeedRampHero index={index} onPick={setIndex} />}
      primary={{ label: 'Open this ramp in the editor', to: preset ? `/editor?demo=1&p=${preset}` : '/editor?demo=1' }}
      note="First 1080p export free, no account. Edit up to 30 seconds of a clip, 100 MB a file."
      faq={FAQ}
      curves={['hero-moment', 'bullet-time', 'whip-pan', 'impact-drop']}
    >
      <FeatureSection heading="What is speed ramping?">
        <p>
          Speed ramping changes a clip's playback speed over time instead of setting one speed for the whole shot. You might enter
          at 2×, drop to 0.3× as a jump peaks, then return to normal. A curve controls how quickly each change happens.
        </p>
        <p>To play the whole clip at one speed, use the <Link to="/features/video-speed-changer">video speed changer</Link>.</p>
      </FeatureSection>

      <FeatureSection heading="What is a speed curve?">
        <p>
          A speed curve is a line that sets how fast a clip plays at each moment. Time runs from left to right, and speed runs from
          bottom to top. A flat line keeps one speed, a dip gives you slow motion, and a peak gives you fast motion.
        </p>
        <p>The steepness matters too. A steep drop feels like a hit, and a long slope feels like a glide.</p>
      </FeatureSection>

      <FeatureSection heading="Which online video editor can do speed ramps?">
        <p>
          Rampcut does speed ramps online, in Chrome, Edge and Firefox on a computer. You draw a speed curve between 0.1× and 10×,
          preview it, and export an MP4 without uploading the video. You can also start from one
          of {CURVES.length} <Link to="/curves">speed curve presets</Link>.
        </p>
      </FeatureSection>

      <FeatureSection heading="How to speed ramp a clip">
        <h3>Pick the slow moment</h3>
        <ol>
          <li>Open the <Link to="/editor">editor</Link> and choose an MP4, MOV or WebM. If it runs past 30 seconds, pick the part to edit.</li>
          <li>Scrub to the frame people should notice: the contact, the peak of the jump, the reveal.</li>
        </ol>
        <h3>Shape the change</h3>
        <ol start={3}>
          <li>Click the curve on that frame and drag the point down to 0.3×.</li>
          <li>Add a point on each side at about 0.45×, then one further out on each side at 1×. Choose Bezier to round the line.</li>
        </ol>
        <h3>Export</h3>
        <ol start={5}>
          <li>Play it through, then click Export. The MP4 saves to your computer.</li>
        </ol>
      </FeatureSection>

      <FeatureSection heading="How do you make a velocity edit?">
        <p>
          A velocity edit is a speed ramp timed to music. The clip slows down on a beat, then rushes to the next one. Start with
          the <Link to="/curves/double-tap">Double Tap preset</Link>, which drops to 0.25× twice, and drag each slow part onto a beat.
        </p>
        <p>
          <Link to="/features/beat-sync">Beat sync</Link> can mark the beats in your track for free. Pro builds the curve from them.
        </p>
      </FeatureSection>

      <FeatureSection heading="Linear or Bezier?">
        <p>
          Bezier draws one smooth line through your points. Linear changes speed at a fixed rate from each point to the next. Here is
          the punch ramp from the top of this page, drawn both ways from the same points.
        </p>
        <div className="curve-types">
          {CURVE_TYPES.map(({ type, name, use }) => (
            <div key={type}>
              <h3>{name}</h3>
              <SpeedGraph curve={{ ...PUNCH, type }} label={`Punch ramp as a ${name} curve, from 1× down to 0.2× and back`} />
              <p>{use}</p>
            </div>
          ))}
        </div>
        <p>
          A Bezier line passes through every point but can swing past them. Two slow points in a row at 0.2× dip lower in between.
          To make 0.2× the slowest moment, use a single 0.2× point with a slightly faster point on each side.
        </p>
      </FeatureSection>

      <FeatureSection heading="Hero Moment, point by point">
        <SpeedGraph curve={heroMoment} height={180} label="Hero Moment speed curve: 0.3× at the start, 2.5× at 55% of the clip, 0.4× at the end" />
        <p style={{ marginTop: 16 }}>
          Hero Moment opens at 0.3× and passes real time 40% of the way in. It peaks at 2.5× at the 55% mark, then settles to 0.4×
          for the ending. Put your strongest frame near the end, where the clip plays slowly again.
        </p>
        <div className="site-scroll">
          <table className="site-table">
            <thead><tr><th scope="col">Point in clip</th><th scope="col">Speed</th></tr></thead>
            <tbody>
              {heroMoment.points.map((p) => <tr key={p.time}><td>{Math.round(p.time * 100)}%</td><td>{p.speed}×</td></tr>)}
            </tbody>
          </table>
        </div>
        <p><Link to="/editor?demo=1&p=heroMoment">Open Hero Moment on the demo clip</Link></p>
      </FeatureSection>

      <FeatureSection heading="When slow motion looks poor">
        <p>
          Slowing footage spreads the same frames over more time. Around 24 different frames a second looks like normal video. Below
          about 15, fast movement starts to stutter.
        </p>
        <div className="site-scroll">
          <table className="site-table">
            <thead>
              <tr><th scope="col">You filmed at</th>{SLOW_SPEEDS.map((s) => <th key={s} scope="col">Frames a second at {s}×</th>)}</tr>
            </thead>
            <tbody>
              {SOURCE_FPS.map((fps) => (
                <tr key={fps}><td>{fps} fps</td>{SLOW_SPEEDS.map((s) => <td key={s}>{fps * s}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Film at 60 or 120 fps when you plan to slow down. If you already have 24 or 30 fps footage, Pro can{' '}
          <Link to="/features/ai-slow-motion">generate the missing frames with RIFE</Link>.
        </p>
      </FeatureSection>

      <FeatureSection heading="Limits">
        <ul>
          <li>Files can be up to 100 MB and 10 minutes. You edit up to 30 seconds of each one.</li>
          <li>MP4, MOV and WebM open. Exports are MP4.</li>
          <li>Without an account: {GUEST_EXPERIMENT.allowance} export at 1080p, without motion blur.</li>
          <li>Free account: {SIGNED_IN_FREE_LIMIT} exports a month at 1080p, with {FREE_BLUR_INTENSITY} motion blur.</li>
          <li>Pro: unlimited exports, 4K, every blur setting, beat sync and AI slow motion. 4K and AI slow motion can't be used in the same export.</li>
        </ul>
        <p><Link to="/pricing">Compare Free and Pro</Link></p>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
