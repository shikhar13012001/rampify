import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ClayNav } from '@/components/marketing/ClayNav';
import { Footer } from '@/components/marketing/Footer';
import { Seo } from '@/components/Seo';
import { breadcrumbLd, faqLd, type Faq } from '@/content/schema';
import { findCurve } from '@/content/curves.mjs';
import { BrowserNotice } from './BrowserNotice';
import { Breadcrumbs, ButtonLink } from './SiteLink';

interface FeaturePageLayoutProps {
  path: string;
  title: string;
  description: string;
  /** Breadcrumb name. */
  name: string;
  h1: string;
  /** One sentence that answers the page's question. */
  intro: string;
  /** The page's own demonstration, beside the heading. */
  hero?: ReactNode;
  primary?: { label: string; to: string };
  secondary?: { label: string; to: string };
  /** Limits and price, stated before the click. */
  note?: ReactNode;
  faq: Faq[];
  /** Slugs from curves.mjs that suit this feature. */
  curves?: string[];
  children: ReactNode;
}

export function FeaturePageLayout({
  path, title, description, name, h1, intro, hero, note, faq, curves = [], children,
  primary = { label: 'Try the demo clip', to: '/editor?demo=1' },
  secondary = { label: 'Use my own clip', to: '/editor' },
}: FeaturePageLayoutProps) {
  const crumbs = [{ name: 'Features', path: '/features' }, { name, path }];
  return (
    <div className="clay-page">
      <Seo title={title} description={description} path={path} jsonLd={[breadcrumbLd(crumbs), faqLd(faq)]} />
      <ClayNav />
      <main>
        <section className={hero ? 'site-hero' : 'site-hero is-single'}>
          <div>
            <Breadcrumbs items={crumbs} />
            <h1 className="clay-display">{h1}</h1>
            <p className="clay-body site-lead">{intro}</p>
            <div className="site-actions">
              <ButtonLink to={primary.to}>{primary.label}</ButtonLink>
              <ButtonLink to={secondary.to} secondary>{secondary.label}</ButtonLink>
            </div>
            <BrowserNotice />
            {note && <p className="site-note">{note}</p>}
          </div>
          {hero}
        </section>

        <section style={{ padding: '16px 24px 80px' }}>
          <div className="site-text clay-body site-prose">
            {children}
            <FeatureSection heading="Questions">
              <dl style={{ margin: 0 }}>
                {faq.map(({ q, a }) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
              </dl>
            </FeatureSection>
            {curves.length > 0 && (
              <FeatureSection heading="Curves that suit this">
                <ul>
                  {curves.map((slug) => {
                    const curve = findCurve(slug);
                    return curve && <li key={slug}><Link to={`/curves/${slug}`}>{curve.name} speed ramp</Link>: {curve.tagline}</li>;
                  })}
                </ul>
              </FeatureSection>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function FeatureSection({ heading, id, children }: { heading: string; id?: string; children: ReactNode }) {
  return (
    <div id={id}>
      <h2 className="clay-display">{heading}</h2>
      {children}
    </div>
  );
}
