import { Link, Navigate, useParams } from 'react-router-dom';
import { BrowserNotice } from '@/components/marketing/BrowserNotice';
import { ClayNav } from '@/components/marketing/ClayNav';
import { FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { Footer } from '@/components/marketing/Footer';
import { RampPreview } from '@/components/marketing/RampPreview';
import { Breadcrumbs, ButtonLink } from '@/components/marketing/SiteLink';
import { Seo } from '@/components/Seo';
import { findCurve } from '@/content/curves.mjs';
import { breadcrumbLd, faqLd } from '@/content/schema';

/** /curves/:slug. One preset: watch it, copy its points, open it in the editor. */
export function CurvePage() {
  const { slug } = useParams<{ slug: string }>();
  const curve = slug ? findCurve(slug) : null;
  if (!curve) return <Navigate to="/curves" replace />;

  const path = `/curves/${curve.slug}`;
  const crumbs = [{ name: 'Curves', path: '/curves' }, { name: curve.name, path }];
  const answers = curve.answers ?? [];

  return (
    <div className="clay-page">
      <Seo title={curve.title} description={curve.description} path={path} jsonLd={[breadcrumbLd(crumbs), faqLd([...answers, ...curve.faq])]} />
      <ClayNav />
      <main>
        <section className="site-hero">
          <div>
            <Breadcrumbs items={crumbs} />
            <h1 className="clay-display">{curve.h1}</h1>
            <p className="clay-body site-lead">{curve.tagline}</p>
            <div className="site-actions">
              <ButtonLink to={`/editor?demo=${curve.clip}&p=${curve.presetId}`}>Try it on this clip</ButtonLink>
              <ButtonLink to={`/editor?p=${curve.presetId}`} secondary>Use my own clip</ButtonLink>
            </div>
            <BrowserNotice />
            <p className="site-note">Free preset. Your first export needs no account.</p>
          </div>
          <RampPreview key={curve.slug} clipId={curve.clip} preset={{ name: curve.name, curve }} priority />
        </section>

        <section style={{ padding: '16px 24px 80px' }}>
          <div className="site-text clay-body site-prose">
            {answers.map(({ q, a }) => (
              <FeatureSection key={q} heading={q}><p>{a}</p></FeatureSection>
            ))}

            {curve.steps && (
              <FeatureSection heading={curve.steps.heading}>
                <ol>{curve.steps.items.map((step) => <li key={step}>{step}</li>)}</ol>
              </FeatureSection>
            )}

            <FeatureSection heading="The curve, point by point">
              <p>{curve.shape}</p>
              <div className="site-scroll">
                <table className="site-table">
                  <caption>{curve.points.length} points, {curve.type} curve</caption>
                  <thead><tr><th scope="col">Position in the clip</th><th scope="col">Speed</th></tr></thead>
                  <tbody>
                    {curve.points.map((p) => (
                      <tr key={p.time}><td>{Math.round(p.time * 100)}%</td><td>{p.speed}×</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FeatureSection>

            <FeatureSection heading="Good for">
              <ul>{curve.bestFor.map((b) => <li key={b}>{b}</li>)}</ul>
              <p>{curve.why}</p>
            </FeatureSection>

            <FeatureSection heading="How to film for it">
              <p>{curve.shoot}</p>
            </FeatureSection>

            <FeatureSection heading="Adjust it in the editor">
              <ul>{curve.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </FeatureSection>

            <FeatureSection heading="Questions">
              <dl style={{ margin: 0 }}>
                {curve.faq.map(({ q, a }) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
              </dl>
            </FeatureSection>

            <FeatureSection heading="Related">
              <ul>
                {curve.related.map((other) => {
                  const next = findCurve(other);
                  return next && <li key={other}><Link to={`/curves/${other}`}>{next.name} speed ramp</Link>: {next.tagline}</li>;
                })}
                <li><Link to={curve.feature.path}>{curve.feature.label}</Link></li>
                <li><Link to="/curves">All speed curve presets</Link></li>
              </ul>
            </FeatureSection>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
