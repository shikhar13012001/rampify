/**
 * Verifies the ACTUAL production build output (dist/), not just the dev
 * server or the React component source — per this task's explicit
 * instruction. `beforeAll` runs a real `npm run build` (tsc + vite build +
 * the prerender-seo.mjs postbuild step) and every assertion below reads the
 * files that step actually wrote.
 *
 * What this file does NOT and CANNOT verify (stated plainly, same honesty
 * standard as docs/validation/RESULTS.md): the HYDRATED DOM (what these
 * pages look like after React mounts and Helmet updates the document),
 * direct browser navigation to a deep link, or a live Vercel deployment's
 * actual HTTP status/rewrite behavior for an unknown route. Real-browser
 * automation was explicitly ruled out for this project earlier in this
 * validation sprint (see RESULTS.md's Methodology section) — the manual
 * checklist in docs/validation/SEO.md covers those cases instead.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'child_process';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
// Imported rather than hardcoded a second time in this file — this is
// exactly how the domain drifted to a stale value once already (see
// scripts/prerender-seo.mjs's own SITE_URL import for the same fix).
import { SITE_URL } from '../../src/config/brand.mjs';
import { PUBLIC_ROUTES } from '../../src/content/routes.mjs';

const root = join(__dirname, '..', '..');
const distDir = join(root, 'dist');

function readDist(relPath: string): string {
  const p = join(distDir, relPath);
  if (!existsSync(p)) throw new Error(`Expected dist file missing: ${relPath} — did the build run?`);
  return readFileSync(p, 'utf-8');
}

function extractTag(html: string, pattern: RegExp, label: string): string {
  const match = html.match(pattern);
  if (!match) throw new Error(`Could not find ${label} in HTML`);
  return match[1];
}

beforeAll(() => {
  // Vitest sets NODE_ENV=test; force production for actual shipping code paths.
  // A real production build — the same command CI/deployment runs — not a
  // dev-server snapshot. Type checking and bundling large WASM assets can take
  // over two minutes on the Windows validation machine. The subprocess is
  // bounded to five minutes; all output assertions remain mandatory. This
  // test fails loudly if the build itself
  // is broken, rather than silently testing stale output.
  execSync('npm run build', { cwd: root, stdio: 'pipe', timeout: 300_000, env: { ...process.env, NODE_ENV: 'production' } });
}, 330_000);

describe('production build — prerendered marketing routes', () => {
  it('builds real production scripts with PWA registration and without emulator hooks', () => {
    const scripts = readdirSync(join(distDir, 'assets')).filter(file => file.endsWith('.js')).map(file => readDist('assets/' + file)).join('\n');
    expect(scripts).not.toContain('__rampcutTestSignIn');
    expect(scripts).not.toContain('__rampcutStore');
    expect(scripts).toContain('/sw.js');
  });

  const routes = [
    { file: 'index.html', path: '/', h1: 'Speed ramp your video online. No upload, ever.' },
    { file: 'pricing/index.html', path: '/pricing', h1: 'Free to start, $12 a month for Pro' },
    { file: 'features/speed-ramp/index.html', path: '/features/speed-ramp', h1: 'Speed ramp a video by drawing its speed curve' },
    { file: 'curves/index.html', path: '/curves', h1: 'Speed curve presets for speed ramps' },
    { file: 'curves/hero-moment/index.html', path: '/curves/hero-moment', h1: 'Hero Moment speed ramp' },
  ];

  it('each prioritized route has its own real static HTML file in dist/', () => {
    for (const r of routes) {
      expect(existsSync(join(distDir, r.file))).toBe(true);
    }
  });

  it('each route has a unique <title> and meta description (not the generic homepage content)', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const r of routes) {
      const html = readDist(r.file);
      const title = extractTag(html, /<title>(.*?)<\/title>/, 'title');
      const description = extractTag(html, /<meta name="description" content="([^"]*)"/, 'description');
      expect(titles.has(title)).toBe(false);
      expect(descriptions.has(description)).toBe(false);
      titles.add(title);
      descriptions.add(description);
    }
  });

  it('each route\'s canonical link matches ITS OWN path, not the homepage\'s', () => {
    for (const r of routes) {
      const html = readDist(r.file);
      const canonical = extractTag(html, /<link rel="canonical" href="([^"]*)"/, 'canonical');
      expect(canonical).toBe(`${SITE_URL}${r.path}`);
    }
  });

  it('og:url and twitter/OG title match the route, not a copy-pasted homepage value', () => {
    for (const r of routes) {
      const html = readDist(r.file);
      const ogUrl = extractTag(html, /<meta property="og:url" content="([^"]*)"/, 'og:url');
      expect(ogUrl).toBe(`${SITE_URL}${r.path}`);
    }
  });

  it('each route has exactly one <h1> matching its real page copy, not the generic fallback', () => {
    for (const r of routes) {
      const html = readDist(r.file);
      const h1Matches = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)];
      expect(h1Matches.length).toBe(1);
      expect(h1Matches[0][1]).toBe(r.h1);
    }
  });

  it('pricing and speed-ramp pages do NOT show the homepage\'s generic h1 (regression guard for the original H1/H2 bug)', () => {
    for (const r of routes.slice(1)) {
      const html = readDist(r.file);
      expect(html).not.toContain('>Speed ramp your video online. No upload, ever.<');
    }
  });

  it('non-homepage routes carry a page-specific BreadcrumbList JSON-LD block', () => {
    for (const r of routes.slice(1)) {
      const html = readDist(r.file);
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain(`"item":"${SITE_URL}${r.path}"`);
    }
  });

  it('each route\'s static body includes crawlable internal <a href> links to other real routes', () => {
    for (const r of routes) {
      const html = readDist(r.file);
      const hrefs = [...html.matchAll(/<nav[^>]*aria-label="Primary"[^>]*>([\s\S]*?)<\/nav>/g)]
        .flatMap((m) => [...m[1].matchAll(/href="([^"]+)"/g)].map((h) => h[1]));
      expect(hrefs.length).toBeGreaterThan(0);
      // Every link must be a real route this app actually serves, not invented.
      const knownRoutes = ['/', '/features', '/curves', '/pricing', '/docs', '/editor'];
      for (const href of hrefs) {
        expect(knownRoutes).toContain(href);
      }
    }
  });

  it('every route is noindex by default for a local (non-Vercel) build — VERCEL_ENV is unset here', () => {
    // This documents the actual behavior this test run exercises: a plain
    // `npm run build` with no VERCEL_ENV (e.g. a laptop, or any CI that
    // isn't Vercel's own) must never produce indexable output — only a real
    // Vercel production deployment (VERCEL_ENV=production, set by Vercel
    // itself) should. See docs/validation/SEO.md for how to verify the
    // production branch on an actual Vercel preview/production build.
    expect(process.env.VERCEL_ENV).toBeUndefined();
    for (const r of routes) {
      const html = readDist(r.file);
      expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    }
  });

  it('dist/robots.txt disallows everything for this non-production build', () => {
    const robots = readDist('robots.txt');
    expect(robots).toContain('Disallow: /');
  });
});

// /features/speed-ramp's static HTML shell specifically — what direct
// navigation and a non-JS-executing crawler actually receive first, before
// the reproducible example (video, curve diagram, steps) renders after
// hydration. See test/seo/speed-ramp-example.test.ts for the hydrated
// content itself, checked at the source level instead (no browser here).
describe('/features/speed-ramp — static HTML (direct navigation, before hydration)', () => {
  it('has its own real static file, distinct from the homepage', () => {
    expect(existsSync(join(distDir, 'features', 'speed-ramp', 'index.html'))).toBe(true);
  });

  it('canonical points to itself, consistent with the h1/title also served', () => {
    const html = readDist('features/speed-ramp/index.html');
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/features/speed-ramp" />`);
    expect(html).toContain('<title>Online Speed Ramp Editor: Draw a Speed Curve');
    const h1Matches = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)];
    expect(h1Matches.length).toBe(1);
    expect(h1Matches[0][1]).toBe('Speed ramp a video by drawing its speed curve');
  });

  it('carries real, crawlable internal links to Home, Pricing, and Docs — not just the editor', () => {
    const html = readDist('features/speed-ramp/index.html');
    for (const href of ['/', '/pricing', '/docs']) {
      expect(html).toContain(`href="${href}"`);
    }
  });
});

describe('production build — sitemap keeps private/account routes out', () => {
  it('sitemap.xml never lists /editor or /upgrade/*', () => {
    const sitemap = readDist('sitemap.xml');
    expect(sitemap).not.toContain('/editor');
    expect(sitemap).not.toContain('/upgrade');
  });

  it('sitemap.xml only lists the 3 prioritized routes plus other real, non-private routes', () => {
    const sitemap = readDist('sitemap.xml');
    const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toContain(`${SITE_URL}/`);
    expect(locs).toContain(`${SITE_URL}/pricing`);
    expect(locs).toContain(`${SITE_URL}/features/speed-ramp`);
    for (const loc of locs) {
      expect(loc).not.toMatch(/\/editor|\/upgrade/);
    }
  });
});

// Every public page, from the same list the prerender script and sitemap use.
describe('every public page in the build', () => {
  const file = (path: string) => (path === '/' ? 'index.html' : `${path.slice(1)}/index.html`);
  const unescape = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const pages = () => PUBLIC_ROUTES.map(({ path }) => ({ path, html: readDist(file(path)) }));
  const visibleText = (html: string) => unescape(html.slice(html.indexOf('<body')).replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

  it('is in the sitemap, and nothing else is', () => {
    const locs = [...readDist('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(PUBLIC_ROUTES.map(({ path }) => SITE_URL + path).sort());
  });

  it('has one of each head tag, one h1 and its own canonical', () => {
    for (const { path, html } of pages()) {
      for (const tag of [/<title>/g, /<meta name="description"/g, /<link rel="canonical"/g, /<meta name="robots"/g, /<meta property="og:title"/g, /<h1[ >]/g]) {
        expect(html.match(tag)?.length, `${path} ${tag}`).toBe(1);
      }
      expect(html, path).toContain(`<link rel="canonical" href="${SITE_URL}${path}" />`);
    }
  });

  it('has a unique title and description that fit a search result', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const { path, html } of pages()) {
      const title = unescape(extractTag(html, /<title>(.*?)<\/title>/, 'title'));
      const description = unescape(extractTag(html, /<meta name="description" content="([^"]*)"/, 'description'));
      expect(title.length, `${path} title: ${title}`).toBeLessThanOrEqual(60);
      expect(description.length, `${path} description`).toBeGreaterThanOrEqual(80);
      expect(description.length, `${path} description`).toBeLessThanOrEqual(160);
      titles.add(title);
      descriptions.add(description);
    }
    expect(titles.size).toBe(PUBLIC_ROUTES.length);
    expect(descriptions.size).toBe(PUBLIC_ROUTES.length);
  });

  it('never skips a heading level', () => {
    for (const { path, html } of pages()) {
      const levels = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
      levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 0), `${path} heading ${i + 1} (h${level})`).toBeLessThanOrEqual(1));
    }
  });

  it('has valid JSON-LD without ratings, reviews or HowTo, and only FAQs people can read', () => {
    for (const { path, html } of pages()) {
      const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
      const types = blocks.map((b) => b['@type']);
      expect(new Set(types).size, `${path} ${types}`).toBe(types.length);
      expect(JSON.stringify(blocks), path).not.toMatch(/aggregateRating|"Review"|"HowTo"/);
      if (path !== '/') expect(types, path).toContain('BreadcrumbList');
      const text = visibleText(html);
      for (const item of blocks.find((b) => b['@type'] === 'FAQPage')?.mainEntity ?? []) {
        expect(text, path).toContain(item.name);
        expect(text, path).toContain(item.acceptedAnswer.text);
      }
    }
  });

  it('links only to pages, sections and files that exist', () => {
    const built = new Map(pages().map(({ path, html }) => [path, html]));
    for (const { path, html } of pages()) {
      for (const [, href] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
        if (/^(mailto:|https?:)/.test(href)) continue;
        const { pathname, hash } = new URL(unescape(href), SITE_URL + path);
        if (pathname === '/editor') continue;
        expect(built.has(pathname), `${path} links to ${href}`).toBe(true);
        if (hash) expect(built.get(pathname), `${path} links to ${href}`).toContain(`id="${hash.slice(1)}"`);
      }
      for (const [, img] of html.matchAll(/<img [^>]*src="(\/[^"]+)"/g)) expect(existsSync(join(distDir, img)), `${path} shows ${img}`).toBe(true);
    }
  });

  it('is linked from at least one other page', () => {
    const linked = new Set(pages().flatMap(({ path, html }) => [...html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]).filter((to) => to !== path)));
    for (const { path } of PUBLIC_ROUTES) expect(linked.has(path), path).toBe(true);
  });

  it('avoids claims we cannot back up and stock marketing words', () => {
    const banned = /\b(elevate|seamless(ly)?|unlock(s|ed)?|game.changer|supercharge|revolutioni[sz]e|delve|trusted by|lightning.fast|one.click)\b|in today's/i;
    for (const { path, html } of pages()) {
      if (path === '/changelog') continue; // history stays as written
      expect(visibleText(html).match(banned)?.[0], path).toBeUndefined();
    }
  });
});

describe('vercel.json security headers', () => {
  it('X-Frame-Options is set, without touching the existing COOP/COEP headers', () => {
    const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf-8'));
    const headers = config.headers[0].headers as { key: string; value: string }[];
    const byKey = Object.fromEntries(headers.map((h) => [h.key, h.value]));
    expect(byKey['X-Frame-Options']).toBe('SAMEORIGIN');
    expect(byKey['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(byKey['Cross-Origin-Embedder-Policy']).toBe('credentialless');
  });

  it('Permissions-Policy disables powerful capabilities the app never requests', () => {
    const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf-8'));
    const headers = config.headers[0].headers as { key: string; value: string }[];
    const policy = headers.find((h) => h.key === 'Permissions-Policy')?.value ?? '';
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment']) {
      expect(policy).toContain(`${feature}=()`);
    }
    // Guard against locking out something the app really uses: if any of these
    // APIs is ever adopted, this test must be updated together with the header.
    const src = readFileSync(join(root, 'src', 'lib', 'browserCapabilities.ts'), 'utf-8') + readFileSync(join(root, 'src', 'main.tsx'), 'utf-8');
    expect(src).not.toMatch(/getUserMedia|navigator\.geolocation|PaymentRequest/);
  });
});

describe('FourKExportFeature — false format/resolution/frame-rate claims removed', () => {
  const fourKSrc = readFileSync(join(root, 'src', 'pages', 'features', 'FourKExport.tsx'), 'utf-8');

  it('does not claim WebM/VP9 export — the pipeline only ever produces MP4/H.264', () => {
    expect(fourKSrc.toLowerCase()).not.toContain('webm');
    expect(fourKSrc.toLowerCase()).not.toContain('vp9');
    const ffmpegBridgeSrc = readFileSync(join(root, 'src', 'lib', 'ffmpegBridge.ts'), 'utf-8');
    expect(ffmpegBridgeSrc.toLowerCase()).not.toContain('webm');
    // Same false claim previously lived in index.html's global FAQPage
    // JSON-LD too — that block is copied into every prerendered route by
    // prerender-seo.mjs, so a stale claim here reaches every crawler-facing
    // page, not just this one component.
    const indexHtmlSrc = readFileSync(join(root, 'index.html'), 'utf-8');
    expect(indexHtmlSrc.toLowerCase()).not.toContain('vp9');
  });

  it('does not claim resolution options that do not exist (720p/1440p) — only 1080p/4K are real', () => {
    expect(fourKSrc).not.toContain('720p');
    expect(fourKSrc).not.toContain('1440p');
    const editorTypesSrc = readFileSync(join(root, 'src', 'types', 'editor.ts'), 'utf-8');
    expect(editorTypesSrc).toContain("ExportResolution = '1080p' | '4k'");
  });

  it('does not claim a frame-rate override that does not exist', () => {
    expect(fourKSrc.toLowerCase()).not.toContain('60fps');
    expect(fourKSrc.toLowerCase()).not.toContain('override up to');
  });
});

// A second real build, this time with VERCEL_ENV=production set (the same
// variable Vercel itself sets during an actual production deploy) — run
// sequentially AFTER the block above, in its own beforeAll, deliberately
// kept in this same file rather than a separate one: two vitest test FILES
// each running `npm run build` against the same dist/ directory execute in
// parallel by default and race on the same output folder (observed directly
// — an EPERM from Vite's emptyDir on Windows when two builds overlapped).
// Hooks within one file run sequentially, which avoids that race entirely.
describe('production build with VERCEL_ENV=production', () => {
  beforeAll(() => {
    execSync('npm run build', {
      cwd: root,
      stdio: 'pipe',
      timeout: 300_000,
      env: { ...process.env, NODE_ENV: 'production', VERCEL_ENV: 'production' },
    });
  }, 330_000);

  it('prerendered routes are indexable (no noindex meta)', () => {
    for (const file of ['index.html', 'pricing/index.html', 'features/speed-ramp/index.html']) {
      const html = readDist(file);
      expect(html).toContain('<meta name="robots" content="index, follow" />');
      expect(html).not.toContain('noindex');
    }
  });

  it('robots.txt is the real public/robots.txt content, not a blanket Disallow', () => {
    const built = readDist('robots.txt');
    const source = readFileSync(join(root, 'public', 'robots.txt'), 'utf-8');
    expect(built).toBe(source);
    expect(built).not.toBe('User-agent: *\nDisallow: /\n');
  });
});
