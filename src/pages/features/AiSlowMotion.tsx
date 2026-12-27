import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { FrameStrip } from '@/components/marketing/FrameStrip';
import type { Faq } from '@/content/schema';

const SOURCE_FPS = 24;
const SPEED = 0.25;
const LEVELS = [
  { name: 'Draft', factor: 2, use: 'Slow parts around 0.5×, and quick tests' },
  { name: 'Quality', factor: 4, use: 'Slow parts around 0.25×' },
  { name: 'Ultra', factor: 8, use: 'Slower still, with gentle movement' },
];

const FAQ: Faq[] = [
  { q: 'Is AI slow motion free?', a: 'No, it needs Pro. Free exports slow your footage without generating new frames.' },
  { q: 'How long does it take?', a: 'It depends on your processor, the length of the slow part and the quality you pick. Export one short section on Draft first to see how your computer copes.' },
  { q: 'Why is the first export slower to start?', a: 'Your browser downloads the RIFE model, about 21 MB, the first time. It keeps a copy for later exports.' },
  { q: 'Can I combine it with motion blur or 4K?', a: 'No. An export with AI slow motion runs without motion blur and at up to 1080p.' },
];

export function AiSlowMotionFeature() {
  return (
    <FeaturePageLayout
      path="/features/ai-slow-motion"
      name="AI slow motion"
      title="RIFE Slow Motion for Speed Ramps, in Browser | Rampcut"
      description="Smooth the slow part of a speed ramp with RIFE, which generates in-between frames on your own computer. Clips up to 10 seconds at 720p. Pro feature."
      h1="RIFE slow motion that runs in your browser"
      intro="Slow a 24 or 30 fps clip and RIFE fills the gaps with new frames, so the movement keeps flowing."
      hero={<FrameStrip />}
      primary={{ label: 'Open the demo clip', to: '/editor?demo=1' }}
      secondary={{ label: 'See Pro pricing', to: '/pricing' }}
      note="Pro. Up to 10 seconds of a clip, at 720p or smaller. Runs on your CPU, so longer sections take minutes."
      faq={FAQ}
      curves={['bullet-time', 'impact-drop', 'slow-reveal']}
    >
      <FeatureSection heading="What is RIFE?">
        <p>
          RIFE stands for Real-Time Intermediate Flow Estimation. It is a neural network that estimates how pixels move between two
          video frames, then generates a new frame between them. Slow motion uses those extra frames to fill the gaps that appear
          when you stretch footage.
        </p>
      </FeatureSection>

      <FeatureSection heading="Does RIFE need a GPU here?">
        <p>
          No. Rampcut runs RIFE on your processor through WebAssembly, so it works without a dedicated graphics card. The cost is
          time: export gets slower as you add length, motion and quality. The video and the generated frames stay on your computer.
        </p>
      </FeatureSection>

      <FeatureSection heading="Draft, Quality or Ultra?">
        <div className="site-scroll">
          <table className="site-table">
            <thead><tr><th scope="col">Setting</th><th scope="col">Frames</th><th scope="col">{SOURCE_FPS} fps becomes</th><th scope="col">Use it for</th></tr></thead>
            <tbody>
              {LEVELS.map((l) => <tr key={l.name}><td>{l.name}</td><td>×{l.factor}</td><td>{SOURCE_FPS * l.factor} fps</td><td>{l.use}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>More generated frames mean a longer export and more places for a mistake to show. Start with Draft.</p>
      </FeatureSection>

      <FeatureSection heading={`${SOURCE_FPS} fps at ${SPEED}×, worked through`}>
        <p>
          Slow {SOURCE_FPS} fps footage to {SPEED}× and you see only {SOURCE_FPS * SPEED} different frames a second. Fast movement
          looks like a slideshow. Quality puts three new frames between each filmed pair, which brings the slow part back
          to {SOURCE_FPS * SPEED * 4} frames a second.
        </p>
      </FeatureSection>

      <FeatureSection heading="Where RIFE struggles">
        <ul>
          <li>Movement that jumps far between two frames, such as a swinging fist filmed at 24 fps.</li>
          <li>Objects that pass in front of each other. Edges can smear or double.</li>
          <li>A cut inside the slow section. RIFE tries to blend two unrelated shots, so split the clip at the cut first.</li>
        </ul>
        <p>Filming at 60 or 120 fps beats any generated frame. The <Link to="/features/speed-ramp">speed ramp guide</Link> has the frame-rate table.</p>
      </FeatureSection>

      <FeatureSection heading="Limits">
        <ul>
          <li>Up to 10 seconds of a clip, from a source of 720p or smaller. Trim longer clips in the editor.</li>
          <li>No motion blur and no 4K in the same export.</li>
          <li>About 21 MB to download on first use.</li>
        </ul>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
