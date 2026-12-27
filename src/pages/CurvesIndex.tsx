import { Link } from 'react-router-dom';
import { ClayNav } from '@/components/marketing/ClayNav';
import { Footer } from '@/components/marketing/Footer';
import { SpeedGraph } from '@/components/marketing/SpeedGraph';
import { Breadcrumbs } from '@/components/marketing/SiteLink';
import { Seo } from '@/components/Seo';
import { CURVES } from '@/content/curves.mjs';
import { breadcrumbLd, collectionLd } from '@/content/schema';

const CRUMBS = [{ name: 'Curves', path: '/curves' }];

/** /curves. Every preset the editor ships, drawn from its real points. */
export function CurvesIndex() {
  return (
    <div className="clay-page">
      <Seo
        title={`${CURVES.length} Free Speed Curve Presets for Speed Ramps | Rampcut`}
        description="Speed curve presets for ramps and velocity edits, with every control point listed: bullet time, whip pan, impact and more. Watch each one play and try it."
        path="/curves"
        jsonLd={[breadcrumbLd(CRUMBS), collectionLd('Speed curve presets', '/curves', CURVES.map((c) => ({ name: c.name, path: `/curves/${c.slug}` })))]}
      />
      <ClayNav />
      <main>
        <section className="site-hero is-single">
          <div>
            <Breadcrumbs items={CRUMBS} />
            <h1 className="clay-display">Speed curve presets for speed ramps</h1>
            <p className="clay-body site-lead">
              Curves for speed ramps, velocity edits and slow motion. Pick one to see it play on real footage. Each page lists its points, so you can copy them into any editor with speed keyframes.
              To shape your own, open the <Link to="/features/speed-ramp">speed curve editor</Link>.
            </p>
          </div>
        </section>

        <section className="site-section is-tight">
          <ul className="site-wrap site-grid is-3 curve-list">
            {CURVES.map((curve) => {
              const speeds = curve.points.map((p) => p.speed);
              return (
                <li key={curve.slug} className="site-card">
                  <SpeedGraph
                    curve={curve}
                    height={104}
                    label={`${curve.name} speed curve, from ${Math.min(...speeds)}× to ${Math.max(...speeds)}×`}
                  />
                  <h2><Link to={`/curves/${curve.slug}`}>{curve.name}</Link></h2>
                  <p>{curve.tagline}</p>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
