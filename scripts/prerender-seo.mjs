#!/usr/bin/env node
/**
 * Last step of `npm run build`. Renders every route in src/content/routes.mjs
 * with the real React app (src/entry-prerender.tsx) and writes one static HTML
 * file per route, plus sitemap.xml and robots.txt. The browser then hydrates
 * that HTML (src/main.tsx).
 *
 * Page copy, titles, descriptions and JSON-LD all come from the components.
 * Nothing about a page is written here.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { SITE_URL } from '../src/config/brand.mjs';
import { PUBLIC_ROUTES } from '../src/content/routes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const serverDir = join(root, 'node_modules', '.tmp', 'prerender');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('[prerender] dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

// VERCEL_ENV is 'production' only on the real production deployment. Previews
// and local builds must never be indexed.
const isProduction = process.env.VERCEL_ENV === 'production';
const robots = isProduction ? 'index, follow' : 'noindex, nofollow';

/** Modules the static pages never run, but App.tsx imports. */
const stubs = {
  name: 'prerender-stubs',
  enforce: 'pre',
  resolveId(id) {
    if (id === 'virtual:pwa-register' || id === '@/routes/EditorRoute') return `\0stub:${id}`;
  },
  load(id) {
    if (id === '\0stub:virtual:pwa-register') return 'export const registerSW = () => () => {};';
    if (id === '\0stub:@/routes/EditorRoute') return 'export default function EditorRoute() { return null; }';
  },
};

async function loadRenderer() {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    mode: 'production',
    define: {
      __APP_VERSION__: '"prerender"',
      // Importing the app starts Firebase Auth, which throws without a key.
      // Nothing here signs in, so the pages must build with no Firebase setup.
      'import.meta.env.VITE_FIREBASE_API_KEY': '"prerender"',
    },
    plugins: [stubs, react()],
    resolve: { alias: { '@': join(root, 'src') } },
    ssr: { noExternal: true },
    build: { ssr: join(root, 'src', 'entry-prerender.tsx'), outDir: serverDir, emptyOutDir: true, copyPublicDir: false, minify: false },
  });
  return import(`${pathToFileURL(join(serverDir, 'entry-prerender.js')).href}?t=${Date.now()}`);
}

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function replaceOnce(html, pattern, replacement, label) {
  const count = html.match(new RegExp(pattern, 'g'))?.length ?? 0;
  if (count !== 1) throw new Error(`[prerender] expected one ${label} in index.html, found ${count}`);
  return html.replace(pattern, () => replacement);
}

function page(template, path, { html: body, head }) {
  const url = `${SITE_URL}${path}`;
  const title = escapeHtml(head.title);
  const description = escapeHtml(head.description);
  const meta = (key, value) => [new RegExp(`<meta ${key} content="[^"]*"\\s*/>`), `<meta ${key} content="${value}" />`, key];
  const edits = [
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`, 'title'],
    [/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${url}" />`, 'canonical'],
    meta('name="description"', description),
    meta('name="robots"', robots),
    meta('property="og:url"', url),
    meta('property="og:title"', title),
    meta('property="og:description"', description),
    meta('name="twitter:title"', title),
    meta('name="twitter:description"', description),
    [/<div id="root"><\/div>/, `<div id="root" data-prerendered="${path}">${body}</div>`, 'empty root'],
  ];
  let html = edits.reduce((acc, [pattern, replacement, label]) => replaceOnce(acc, pattern, replacement, label), template);
  // "<" is escaped so no value can close the script element.
  const jsonLd = head.jsonLd.map((block) => `    <script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>\n`).join('');
  html = replaceOnce(html, /<\/head>/, `${jsonLd}  </head>`, '</head>');
  return html;
}

const { render } = await loadRenderer();
const template = readFileSync(join(dist, 'index.html'), 'utf-8');

for (const { path } of PUBLIC_ROUTES) {
  const file = join(dist, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page(template, path, render(path)), 'utf-8');
}
rmSync(serverDir, { recursive: true, force: true });

const urls = PUBLIC_ROUTES.map(({ path, updated }) => `  <url>\n    <loc>${SITE_URL}${path}</loc>\n    <lastmod>${updated}</lastmod>\n  </url>`);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, 'utf-8');

if (!isProduction) writeFileSync(join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n\n# Not the production deployment.\n', 'utf-8');

console.log(`[prerender] ${PUBLIC_ROUTES.length} pages, robots "${robots}"`);
// Firebase's SDK leaves handles open under Node.
process.exit(0);
