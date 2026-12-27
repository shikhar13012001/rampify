import { Link } from 'react-router-dom';
import { SitePage } from '@/components/marketing/SitePage';
import { ButtonLink } from '@/components/marketing/SiteLink';
import { SUPPORT_EMAIL } from '@/config/brand.mjs';

export function About() {
  return (
    <SitePage
      path="/about"
      name="About"
      title="About Rampcut: A Speed Ramp Editor in Your Browser"
      description="Why Rampcut edits video on your computer instead of a server, how it makes money, and the open-source tools it runs on."
      h1="A small editor for one job"
      intro="Rampcut changes how fast a clip plays from one moment to the next."
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose">
          <h2 className="clay-display">Why it exists</h2>
          <p>
            A speed ramp is a small edit. It shouldn't need a large download or an upload to someone else's server, and it
            shouldn't leave a logo on your video. Rampcut opens in a browser tab and does the work on your own computer.
          </p>

          <h2 className="clay-display">How it makes money</h2>
          <p>
            Subscriptions pay for it. There are no ads, and we don't sell your data. The free plan adds no watermark, because a
            marked-up export wouldn't tell you whether the tool is any good. <Link to="/pricing">See what each plan includes</Link>.
          </p>

          <h2 className="clay-display">What it runs on</h2>
          <ul>
            <li>FFmpeg, compiled to WebAssembly, writes the MP4.</li>
            <li>RIFE generates the extra frames for <Link to="/features/ai-slow-motion">AI slow motion</Link>.</li>
            <li>Whisper turns speech into captions.</li>
          </ul>
          <p>
            All three run in your browser. <Link to="/features/privacy">The privacy page</Link> lists what does go over the network.
          </p>

          <h2 className="clay-display">Where it falls short</h2>
          <p>
            You can edit 30 seconds of a clip at most, AI slow motion is slow on most computers, and Safari can't run the export engine. If one of
            those rules it out for you, <a href={`mailto:${SUPPORT_EMAIL}`}>tell us</a>. It helps decide what to fix next.
          </p>
          <div className="site-actions">
            <ButtonLink to="/editor?demo=1">Try the demo clip</ButtonLink>
            <ButtonLink to="/contact" secondary>Contact us</ButtonLink>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
