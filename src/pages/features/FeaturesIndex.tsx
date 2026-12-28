import { Link } from 'react-router-dom';
import { ClayNav } from '@/components/marketing/ClayNav';
import { Footer } from '@/components/marketing/Footer';
import { BrowserNotice } from '@/components/marketing/BrowserNotice';
import { Breadcrumbs, ButtonLink } from '@/components/marketing/SiteLink';
import { Seo } from '@/components/Seo';
import { breadcrumbLd, collectionLd } from '@/content/schema';
import { CURVES } from '@/content/curves.mjs';

const FEATURES = [
  { name: 'Speed ramp', path: '/features/speed-ramp', does: 'Changes speed along a curve you draw, from 0.1× to 10×.', plan: 'Free', limit: '30 s of each clip, 100 MB a file' },
  { name: 'Video speed changer', path: '/features/video-speed-changer', does: 'Plays the whole clip at one speed, or at the speed that fits a length.', plan: 'Free', limit: 'Same as speed ramp' },
  { name: 'Speed curve presets', path: '/curves', does: `Starts you from one of ${CURVES.length} ready-made curves.`, plan: 'Free', limit: 'Same as speed ramp' },
  { name: 'Beat sync', path: '/features/beat-sync', does: 'Speeds up or slows down on the beats in your track.', plan: 'Pro. Finding beats is free', limit: '120 s of audio' },
  { name: 'AI slow motion', path: '/features/ai-slow-motion', does: 'Generates in-between frames so slow parts look smoother.', plan: 'Pro', limit: '720p source, 10 s of a clip' },
  { name: '4K export', path: '/features/4k-export', does: 'Saves the MP4 at 3840×2160.', plan: 'Pro', limit: 'Not with AI slow motion' },
  { name: 'Private editing', path: '/features/privacy', does: 'Edits and exports on your computer. No video upload.', plan: 'Every plan', limit: 'Chrome, Edge or Firefox' },
];
const CRUMBS = [{ name: 'Features', path: '/features' }];

export function FeaturesIndex() {
  return (
    <div className="clay-page">
      <Seo
        title="Speed Ramp Editor Features and Limits | Rampcut"
        description="What Rampcut does to your clip, which plan each feature needs, and where it stops: speed curves, beat sync, RIFE slow motion, 4K export and local editing."
        path="/features"
        jsonLd={[breadcrumbLd(CRUMBS), collectionLd('Rampcut features', '/features', FEATURES)]}
      />
      <ClayNav />
      <main>
        <section className="site-hero is-single" style={{ paddingBottom: 32 }}>
          <div>
            <Breadcrumbs items={CRUMBS} />
            <h1 className="clay-display">What Rampcut does</h1>
            <p className="clay-body site-lead">Seven features, the plan each one needs, and the limit you will meet first.</p>
          </div>
        </section>
        <section style={{ padding: '0 24px 80px' }}>
          <div className="site-wrap clay-body" style={{ maxWidth: 1120 }}>
            <div className="feature-table" role="table" aria-label="Rampcut features">
              <div role="row" className="feature-row is-head">
                {['Feature', 'What it does to your clip', 'Plan', 'Limit'].map((h) => <span key={h} role="columnheader">{h}</span>)}
              </div>
              {FEATURES.map((f) => (
                <div key={f.path} role="row" className="feature-row">
                  <h2 role="rowheader"><Link to={f.path}>{f.name}</Link></h2>
                  <span role="cell">{f.does}</span>
                  <span role="cell" data-label="Plan">{f.plan}</span>
                  <span role="cell" data-label="Limit">{f.limit}</span>
                </div>
              ))}
            </div>
            <div className="site-actions">
              <ButtonLink to="/editor?demo=1">Try the demo clip</ButtonLink>
              <ButtonLink to="/pricing" secondary>Compare Free and Pro</ButtonLink>
            </div>
            <BrowserNotice />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
