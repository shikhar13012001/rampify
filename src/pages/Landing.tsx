import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BeatCurve } from '@/components/marketing/BeatCurve';
import { BrowserNotice } from '@/components/marketing/BrowserNotice';
import { ClayNav } from '@/components/marketing/ClayNav';
import { Footer } from '@/components/marketing/Footer';
import { FrameStrip } from '@/components/marketing/FrameStrip';
import { PricingTable } from '@/components/marketing/PricingTable';
import { RampPreview } from '@/components/marketing/RampPreview';
import { ButtonLink } from '@/components/marketing/SiteLink';
import { SpeedGraph } from '@/components/marketing/SpeedGraph';
import { Seo } from '@/components/Seo';
import { CURVES } from '@/content/curves.mjs';
import { DEMO_CLIPS } from '@/content/demoClips';
import { faqLd, siteLd, type Faq } from '@/content/schema';
import { trackEvent } from '@/lib/analytics';
import { SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';
import { heroMoment } from '@/lib/presets';

const FAQ: Faq[] = [
  {
    q: 'Can I speed ramp a video online for free?',
    a: `Yes. Your first 1080p export needs no account. After that, a free account gives you ${SIGNED_IN_FREE_LIMIT} exports a month, with no watermark.`,
  },
  {
    q: 'Which browsers does it work in?',
    a: 'Current versions of Chrome, Edge and Firefox on a computer. Browsers on iPhone and iPad cannot run the export engine yet, and neither can Safari on a Mac.',
  },
  {
    q: 'Does Rampcut upload my video?',
    a: 'No. The editor reads the file from your disk and renders the MP4 on your computer. We record usage events such as "export finished", without the video or its filename.',
  },
  {
    q: 'How long can my clip be?',
    a: 'Files can be up to 10 minutes and 100 MB. When one runs past 30 seconds, you pick the part to edit. MP4, MOV and WebM open, and exports are MP4.',
  },
  {
    q: 'Will my slow motion look choppy?',
    a: 'That depends on how you filmed it. Footage shot at 60 or 120 fps has enough frames to slow down. For 24 or 30 fps footage, Pro can generate extra frames with RIFE for up to 10 seconds of a clip at 720p or smaller.',
  },
  {
    q: 'Can I cancel Pro?',
    a: 'Yes. Choose "Manage subscription" in the account menu and confirm in the customer portal. You keep Pro until the period you paid for ends. First payments are refundable for 14 days.',
  },
];

const MORE = [
  { name: '4K export', path: '/features/4k-export', text: 'Save at 3840×2160 when your source has the detail. Pro.' },
  { name: 'Auto captions', path: '/docs#captions', text: 'Turn English speech into captions, edit the text, and burn it into the video. Pro.' },
  { name: 'Motion blur', path: '/docs#motion-blur', text: 'Soften the fast parts so skipped frames do not flicker. Balanced is free.' },
];

export function Landing() {
  // Remounting on a route change back to "/" is a new view, so once per mount is right.
  useEffect(() => { trackEvent({ name: 'landing_view' }); }, []);
  const [clip, setClip] = useState(DEMO_CLIPS[0].id);

  return (
    <div className="clay-page">
      <Seo
        title="Rampcut: Speed Ramp Video Editor Online, No Upload"
        description="Draw a speed curve on your clip, preview the ramp and export an MP4 in Chrome, Edge or Firefox. Your video stays on your device. No install needed."
        path="/"
        jsonLd={[...siteLd(), faqLd(FAQ)]}
      />
      <ClayNav />
      <main>
        <section className="site-hero">
          <div>
            <h1 className="clay-display">Speed ramp your video online. No upload, ever.</h1>
            <p className="clay-body site-lead">Pick a clip, draw where it slows down and speeds up, then export an MP4.</p>
            <div className="site-actions">
              <ButtonLink to="/editor">Choose your video</ButtonLink>
              <ButtonLink to={`/editor?demo=${clip}`} secondary>Try the demo clip</ButtonLink>
            </div>
            <BrowserNotice />
            <p className="site-note">
              Your first 1080p export needs no account. Free accounts get {SIGNED_IN_FREE_LIMIT} a month.
              Works in Chrome, Edge and Firefox on a computer.
            </p>
          </div>
          <RampPreview pickClip priority onClipChange={setClip} />
        </section>

        <section id="features" className="site-section is-card">
          <div className="site-wrap">
            <h2 className="clay-display site-h2">Three ways to shape the speed</h2>
            <div className="site-grid is-3">
              <div className="site-card">
                <SpeedGraph curve={heroMoment} label="Hero Moment speed curve: slow, fast, slow" />
                <h3><Link to="/features/speed-ramp">Draw a speed curve</Link></h3>
                <p>Add a point and drag it anywhere from 0.1× to 10×. The preview plays the line you drew.</p>
              </div>
              <div className="site-card">
                <BeatCurve switcher={false} />
                <h3><Link to="/features/beat-sync">Put it on the beat</Link></h3>
                <p>Make a velocity edit: add a track, and Rampcut finds the beats and builds a curve that hits them. Finding beats is free; applying them needs Pro.</p>
              </div>
              <div className="site-card">
                <FrameStrip switcher={false} />
                <h3><Link to="/features/ai-slow-motion">Fill in missing frames</Link></h3>
                <p>RIFE, an AI model, generates frames between the ones you filmed, so slow parts stutter less. Pro.</p>
              </div>
            </div>
            <ul className="site-more">
              {MORE.map((m) => <li key={m.name}><Link to={m.path}>{m.name}</Link><span>{m.text}</span></li>)}
            </ul>
          </div>
        </section>

        <section className="site-section">
          <div className="site-wrap">
            <h2 className="clay-display site-h2">From clip to MP4</h2>
            <ol className="site-steps">
              <li><b>Open a clip.</b> MP4, MOV or WebM. Pick up to 30 seconds of it.</li>
              <li><b>Shape the curve.</b> Start from a preset or click the line to add your own points.</li>
              <li><b>Export.</b> The MP4 saves to your computer.</li>
            </ol>
            <img
              className="site-shot"
              src="/demo/editor.webp"
              alt="The Rampcut editor with a boxing clip open, its speed curve below the video, and presets in the sidebar."
              width={1440}
              height={900}
              loading="lazy"
              decoding="async"
            />
          </div>
        </section>

        <section className="site-section is-card">
          <div className="site-wrap">
            <h2 className="clay-display site-h2">Start from a preset</h2>
            <p className="clay-body site-lead">Watch any of these on real footage, copy its points, or open it in the editor.</p>
            <ul className="preset-links">
              {CURVES.map((c) => <li key={c.slug}><Link to={`/curves/${c.slug}`}>{c.name}</Link></li>)}
            </ul>
          </div>
        </section>

        <section className="site-section">
          <div className="site-text clay-body site-prose">
            <h2 className="clay-display">Check the no-upload claim yourself</h2>
            <p>
              Open your browser's developer tools and pick the Network tab. Load a clip, export it, and look at what was sent.
              You will see the editor's own files and small usage events. You will not see your video.
            </p>
            <p><Link to="/features/privacy">Everything Rampcut sends, listed</Link></p>
          </div>
        </section>

        <section className="site-section is-card">
          <div className="site-wrap">
            <h2 className="clay-display site-h2">Pricing</h2>
            <PricingTable />
            <p className="site-note"><Link className="site-link" to="/pricing">Compare Free and Pro line by line</Link></p>
          </div>
        </section>

        <section className="site-section">
          <div className="site-text">
            <h2 className="clay-display site-h2">Questions</h2>
            {FAQ.map(({ q, a }) => (
              <details key={q} className="site-faq">
                <summary>{q}</summary>
                <p className="clay-body">{a}</p>
              </details>
            ))}
            <div className="site-actions">
              <ButtonLink to="/editor">Choose your video</ButtonLink>
              <ButtonLink to="/docs" secondary>Read the docs</ButtonLink>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
