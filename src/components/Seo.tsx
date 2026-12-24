import { useEffect } from 'react';
import { SITE_URL } from '@/config/brand.mjs';
import { recordHead } from '@/lib/seoHead';

interface SeoProps {
  title: string;
  description: string;
  /** Route path, e.g. '/pricing'. Appended to SITE_URL for the canonical. */
  path: string;
  jsonLd?: Record<string, unknown>[];
}

function setAttribute(selector: string, attribute: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value);
}

/**
 * The only place a page's head tags come from. At build time the values are
 * recorded for scripts/prerender-seo.mjs. In the browser the tags already in
 * the document are updated in place, so there is never a second canonical,
 * description or JSON-LD block after an in-app navigation.
 */
export function Seo({ title, description, path, jsonLd = [] }: SeoProps) {
  if (import.meta.env.SSR) recordHead({ title, description, path, jsonLd });

  const serialized = JSON.stringify(jsonLd);
  useEffect(() => {
    const url = `${SITE_URL}${path}`;
    document.title = title;
    setAttribute('link[rel="canonical"]', 'href', url);
    setAttribute('meta[name="description"]', 'content', description);
    setAttribute('meta[property="og:url"]', 'content', url);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      setAttribute(selector, 'content', title);
    }
    for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      setAttribute(selector, 'content', description);
    }
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((node) => node.remove());
    for (const block of JSON.parse(serialized) as unknown[]) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(block);
      document.head.append(script);
    }
  }, [title, description, path, serialized]);

  return null;
}
