import { Link } from 'react-router-dom';
import { SitePage } from '@/components/marketing/SitePage';
import { ButtonLink } from '@/components/marketing/SiteLink';
import { FOUNDER_PRICE_USD, FOUNDER_SEATS, GUEST_EXPERIMENT, PRO_ANNUAL_USD, PRO_MONTHLY_USD, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';

const SECTIONS = [
  { id: 'getting-started', title: 'Make your first ramp' },
  { id: 'curve-types', title: 'Linear or Bezier' },
  { id: 'limits', title: 'File limits and browsers' },
  { id: 'motion-blur', title: 'Motion blur' },
  { id: 'ai-slow-motion', title: 'AI slow motion' },
  { id: 'beat-sync', title: 'Beat sync' },
  { id: 'captions', title: 'Captions' },
  { id: 'keyboard-shortcuts', title: 'Keyboard shortcuts' },
  { id: 'billing', title: 'Plans and billing' },
  { id: 'offline', title: 'Install it as an app' },
] as const;

const SHORTCUTS = [
  { keys: 'Space', does: 'Play or pause' },
  { keys: '← →', does: 'Move 1 second' },
  { keys: 'Shift + ← →', does: 'Move 5 seconds' },
  { keys: 'S', does: 'Split the clip at the playhead' },
  { keys: 'Delete', does: 'Delete the selected part, when there is more than one' },
  { keys: 'Ctrl/Cmd + Z', does: 'Undo' },
  { keys: 'Ctrl/Cmd + E', does: 'Export' },
];

/** One h2 per entry in SECTIONS, so the contents list and the page can't disagree. */
function Heading({ id }: { id: (typeof SECTIONS)[number]['id'] }) {
  return <h2 id={id} className="clay-display">{SECTIONS.find((s) => s.id === id)!.title}</h2>;
}

export function Docs() {
  return (
    <SitePage
      path="/docs"
      name="Docs"
      title="How to Use Rampcut: Speed Ramp Editor Docs"
      description="How to make a speed ramp in Rampcut, step by step, plus file limits, motion blur, AI slow motion, beat sync, captions, keyboard shortcuts and billing."
      h1="How to use Rampcut"
      intro="Make a first ramp in three steps, or jump to the part you are stuck on."
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose">
          <nav aria-label="On this page">
            <ul className="docs-contents">
              {SECTIONS.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
            </ul>
          </nav>

          <Heading id="getting-started" />
          <p>You don't need an account. If you have no footage ready, the demo clip works the same way.</p>
          <h3>1. Open a clip</h3>
          <p>In the <Link to="/editor">editor</Link>, drag in an MP4, MOV or WebM, or click to browse. The file stays on your computer.</p>
          <h3>2. Shape the speed</h3>
          <p>
            Pick one of the <Link to="/curves">speed curve presets</Link>, or click the line to add your own points. Drag a point
            down to slow the clip and up to speed it up. Double-click a point to remove it.
          </p>
          <h3>3. Export</h3>
          <p>
            Click Export. Your first {GUEST_EXPERIMENT.resolution} export needs no account; after that, sign in for {SIGNED_IN_FREE_LIMIT} free exports a month.
          </p>
          <div className="site-actions" style={{ marginBottom: 14 }}>
            <ButtonLink to="/editor?demo=1">Try the demo clip</ButtonLink>
            <ButtonLink to="/features/speed-ramp" secondary>See a worked example</ButtonLink>
          </div>

          <Heading id="curve-types" />
          <ul>
            <li>Bezier draws one smooth line through your points, so speed eases in and out.</li>
            <li>Linear joins the points with straight lines, for hard changes like a whip pan.</li>
          </ul>
          <p>
            For a clean hit, put the lowest point on the moment of impact and a slightly faster point on each side. Two equal slow
            points in a row make a Bezier line dip below them. <Link to="/features/speed-ramp">See both drawn from the same points</Link>.
          </p>

          <Heading id="limits" />
          <ul>
            <li>Each file: up to 100 MB and 10 minutes. MP4, MOV or WebM.</li>
            <li>Each clip: you edit up to 30 seconds. When a file is longer, the editor asks which part to use.</li>
            <li>Each export: up to ten clips, 500 MB of source files, and 120 seconds of output per clip.</li>
            <li>Exports are MP4 files with H.264 video.</li>
            <li>Browsers: current Chrome, Edge and Firefox on a computer. Safari, iPhone and iPad cannot run the export engine yet.</li>
          </ul>
          <p>
            Export depends on a browser feature called cross-origin isolation. If your browser or network blocks it, the editor tells
            you before you load a clip.
          </p>

          <Heading id="motion-blur" />
          <p>Motion blur softens fast sections, where the export skips frames. It comes in three strengths:</p>
          <ul>
            <li>Balanced: free with an account.</li>
            <li>Subtle and Cinematic: Pro.</li>
          </ul>
          <p>You can't use motion blur and AI slow motion in the same export yet.</p>

          <Heading id="ai-slow-motion" />
          <p>
            Slowed footage stutters when it runs out of frames. RIFE, an AI model, generates new frames between the ones you filmed.
            It needs Pro, a source of 720p or smaller, and a clip trimmed to 10 seconds or less.
          </p>
          <ul>
            <li>Draft: 1 new frame between each pair, for 2× as many.</li>
            <li>Quality: 3 new frames, for 4× as many.</li>
            <li>Ultra: 7 new frames, for 8× as many.</li>
          </ul>
          <p>
            RIFE runs on your computer's processor, so it is much slower than a normal export. The export window estimates the time
            before you start. <Link to="/features/ai-slow-motion">See what RIFE can and can't fix</Link>.
          </p>

          <Heading id="beat-sync" />
          <p>
            Add a track of up to 120 seconds and Rampcut marks its beats on the timeline for free. With Pro, you can build a speed
            curve from them:
          </p>
          <ul>
            <li>Peak on beat: speed jumps on each beat.</li>
            <li>Slow on beat: speed drops on each beat.</li>
            <li>Custom: you set four speeds, and they repeat.</li>
          </ul>
          <p>
            Detection listens for sudden changes in the sound. It is least reliable on soft tracks and on music that isn't in 4/4, so
            check the markers before you export. <Link to="/features/beat-sync">See the curves beat sync makes</Link>.
          </p>

          <Heading id="captions" />
          <p>
            Pro can turn English speech into captions and burn them into the export. The first time, your browser downloads a speech
            model of about 39 MB. The audio itself is processed on your computer.
          </p>
          <p>Read the text before you export. Names and noisy recordings often need a correction.</p>

          <Heading id="keyboard-shortcuts" />
          <div className="site-scroll">
            <table className="site-table">
              <thead><tr><th scope="col">Press</th><th scope="col">To</th></tr></thead>
              <tbody>{SHORTCUTS.map((s) => <tr key={s.keys}><td><kbd>{s.keys}</kbd></td><td>{s.does}</td></tr>)}</tbody>
            </table>
          </div>
          <p>Shortcuts pause while you type in a field or have a dialog open.</p>

          <Heading id="billing" />
          <ul>
            <li>No account: {GUEST_EXPERIMENT.allowance} export at {GUEST_EXPERIMENT.resolution}, without motion blur.</li>
            <li>Free: {SIGNED_IN_FREE_LIMIT} exports a month at 1080p, with Balanced motion blur.</li>
            <li>Pro: ${PRO_MONTHLY_USD} a month or ${PRO_ANNUAL_USD} a year for unlimited exports and every feature.</li>
            <li>Founder: ${FOUNDER_PRICE_USD} once for Pro with no renewal, while any of the {FOUNDER_SEATS} seats are left.</li>
          </ul>
          <p>
            To cancel, open the account menu and choose "Manage subscription". That opens the customer portal run by Dodo Payments,
            where you confirm. The <Link to="/terms">terms</Link> explain refunds, and <Link to="/pricing">pricing</Link> compares the plans.
          </p>

          <Heading id="offline" />
          <p>
            Chrome and Edge can install Rampcut as an app from the address bar. After your first online visit, the editor opens
            without a connection. Signing in, checking your plan and downloading AI models still need one.
          </p>
        </div>
      </section>
    </SitePage>
  );
}
