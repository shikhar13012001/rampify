/**
 * Every public page: what gets prerendered and what goes in the sitemap.
 *
 * `updated` is the date the page's visible content last changed, and becomes
 * its sitemap lastmod. Change it when you edit the page's copy, and only then:
 * Google ignores lastmod on sites where it moves without the content moving.
 *
 * Titles, descriptions and structured data live with each page component,
 * passed to <Seo>. Adding a page: a <Route> in App.tsx, a line here, and a
 * rewrite in vercel.json.
 */
import { CURVES } from './curves.mjs';

/** @type {{ path: string, updated: string }[]} */
export const PUBLIC_ROUTES = [
  { path: '/', updated: '2026-12-27' },
  { path: '/pricing', updated: '2026-12-27' },
  { path: '/features', updated: '2026-12-28' },
  { path: '/features/speed-ramp', updated: '2026-12-28' },
  { path: '/features/video-speed-changer', updated: '2026-12-28' },
  { path: '/features/beat-sync', updated: '2026-12-27' },
  { path: '/features/ai-slow-motion', updated: '2026-12-27' },
  { path: '/features/4k-export', updated: '2026-12-27' },
  { path: '/features/privacy', updated: '2026-12-24' },
  { path: '/curves', updated: '2026-12-27' },
  ...CURVES.map((curve) => ({ path: `/curves/${curve.slug}`, updated: curve.updated ?? '2026-12-24' })),
  { path: '/docs', updated: '2026-12-27' },
  { path: '/changelog', updated: '2026-12-24' },
  { path: '/roadmap', updated: '2026-12-24' },
  { path: '/about', updated: '2026-12-27' },
  { path: '/contact', updated: '2026-12-24' },
  { path: '/privacy', updated: '2026-12-27' },
  { path: '/terms', updated: '2026-09-27' },
];
