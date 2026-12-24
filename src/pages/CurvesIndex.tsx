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
        title={`${CURVES.length} Free Speed Ramp Presets and Curves | Rampcut`}
        description="Speed ramp presets with every control point listed: hero shot, bullet time, whip pan, impact and more. Watch each one play, then open it in the editor."
        path="/curves"
        jsonLd={[breadcrumbLd(CRUMBS), collectionLd('Speed ramp presets', '/curves', CURVES.map((c) => ({ name: c.name, path: `/curves/${c.slug}` })))]}
      />
      <ClayNav />
      <main>
        <section className="site-hero is-single">
          <div>
            <Breadcrumbs items={CRUMBS} />
            <h1 className="clay-display">Speed ramp presets</h1>
            <p className="clay-body site-lead">
              Pick a curve to see it play on real footage. Each page lists its points, so you can copy them into any editor with speed keyframes.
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
