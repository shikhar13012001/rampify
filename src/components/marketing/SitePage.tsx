import type { ReactNode } from 'react';
import { Seo } from '@/components/Seo';
import { breadcrumbLd } from '@/content/schema';
import { ClayNav } from './ClayNav';
import { Footer } from './Footer';
import { Breadcrumbs } from './SiteLink';

interface SitePageProps {
  path: string;
  /** Breadcrumb name. */
  name: string;
  title: string;
  description: string;
  h1: string;
  intro: ReactNode;
  jsonLd?: Record<string, unknown>[];
  children: ReactNode;
}

/** Shell for the plain pages: metadata, breadcrumb, heading, one-line intro. */
export function SitePage({ path, name, title, description, h1, intro, jsonLd = [], children }: SitePageProps) {
  const crumbs = [{ name, path }];
  return (
    <div className="clay-page">
      <Seo title={title} description={description} path={path} jsonLd={[breadcrumbLd(crumbs), ...jsonLd]} />
      <ClayNav />
      <main>
        <section className="site-hero is-single" style={{ paddingBottom: 32 }}>
          <div>
            <Breadcrumbs items={crumbs} />
            <h1 className="clay-display">{h1}</h1>
            <p className="clay-body site-lead">{intro}</p>
          </div>
        </section>
        {children}
      </main>
      <Footer />
    </div>
  );
}
