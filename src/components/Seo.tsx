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

/** Creates the tag when the page started from app.html, which has none of them. */
function setHeadTag(tag: 'link' | 'meta', key: [name: string, value: string], attribute: string, value: string) {
  let element = document.head.querySelector(`${tag}[${key[0]}="${key[1]}"]`);
  if (!element) {
    element = document.createElement(tag);
    element.setAttribute(...key);
    document.head.append(element);
  }
  element.setAttribute(attribute, value);
}

/** Same rule as the build: only the production site may be indexed. */
function publicRobots(): string {
  return window.location.hostname === new URL(SITE_URL).hostname ? 'index, follow' : 'noindex, nofollow';
}

/** Head tags for app screens (/editor, /upgrade/*). They are not search pages. */
export function AppScreenHead({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
    setHeadTag('meta', ['name', 'robots'], 'content', 'noindex');
    document.head.querySelector('link[rel="canonical"]')?.remove();
  }, [title]);
  return null;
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
    setHeadTag('link', ['rel', 'canonical'], 'href', url);
    setHeadTag('meta', ['name', 'description'], 'content', description);
    setHeadTag('meta', ['name', 'robots'], 'content', publicRobots());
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
