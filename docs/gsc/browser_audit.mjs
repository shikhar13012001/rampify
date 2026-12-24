/**
 * Search-page audit of the built site (dist/) in real browsers.
 *
 *   node docs/gsc/browser_audit.mjs <outDir> [route ...]
 *
 * Serves dist/ with vercel.json's headers and rewrites, then for each route
 * records: raw HTML vs hydrated DOM metadata, lab LCP/CLS/blocking time under
 * throttling, transfer sizes, overflow, tap targets, contrast and screenshots.
 * Lab numbers are for before/after comparison on one machine, not field data.
 */
import http from 'node:http';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const load = () => {
  for (const id of ['playwright', process.env.RAMPCUT_PLAYWRIGHT_MODULE, '.venv-skyvern/Lib/site-packages/playwright/driver/package']) {
    if (!id) continue;
    try { return require(id === 'playwright' ? id : resolve(id)); } catch { /* try next */ }
  }
  throw new Error('Playwright not found');
};
const pw = load();

const out = resolve(process.argv[2] ?? 'temp/gsc-audit');
const ROUTES = process.argv.length > 3 ? process.argv.slice(3) : [
  '/', '/features/speed-ramp', '/features/beat-sync', '/features/ai-slow-motion',
  '/curves', '/curves/whip-pan', '/curves/heartbeat', '/docs', '/pricing',
];
mkdirSync(join(out, 'shots'), { recursive: true });

// ── Server ────────────────────────────────────────────────────────────────
const dist = resolve('dist');
const vercel = JSON.parse(readFileSync('vercel.json', 'utf-8'));
const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));
const rewrites = vercel.rewrites.map((r) => ({ test: new RegExp(`^${r.source}$`), to: r.destination }));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = [join(dist, path), join(dist, path, 'index.html')].find((f) => f.startsWith(dist) && existsSync(f) && statSync(f).isFile());
  if (!file) { const rule = rewrites.find((r) => r.test.test(path)); if (rule) file = join(dist, rule.to); }
  if (!file) { res.writeHead(404, headers); res.end('Not found'); return; }
  const type = MIME[extname(file)] ?? 'application/octet-stream';
  let body = readFileSync(file);
  const h = { ...headers, 'Content-Type': type, 'Accept-Ranges': 'bytes' };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
  if (range) {
    const start = +range[1], end = range[2] ? +range[2] : body.length - 1;
    res.writeHead(206, { ...h, 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 });
    res.end(body.subarray(start, end + 1)); return;
  }
  if (/text|javascript|json|svg|xml/.test(type)) { body = zlib.gzipSync(body); h['Content-Encoding'] = 'gzip'; }
  res.writeHead(200, { ...h, 'Content-Length': body.length }); res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://localhost:${server.address().port}`;

// ── Page probes ───────────────────────────────────────────────────────────
const count = (html, re) => (html.match(re) ?? []).length;
const ldTypes = (blocks) => blocks.map((b) => { try { return JSON.parse(b)['@type']; } catch { return 'INVALID JSON'; } });
async function rawInfo(route) {
  const res = await fetch(base + route);
  const html = await res.text();
  const root = /<div id="root">([\s\S]*?)<\/div>\s*(<script|<\/body>)/.exec(html)?.[1] ?? '';
  return {
    status: res.status,
    title: /<title>(.*?)<\/title>/.exec(html)?.[1],
    canonicals: count(html, /rel="canonical"/g),
    descriptions: count(html, /<meta name="description"/g),
    ld: ldTypes([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])),
    h1: [...root.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1]),
    words: root.replace(/<(svg|noscript)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length,
    links: [...new Set([...root.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]))],
  };
}
const domProbe = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const vh = innerHeight;
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = (s) => { const m = s.match(/[\d.]+/g)?.map(Number); return m && (m[3] === undefined || m[3] > 0.95) ? m.slice(0, 3) : null; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c) return c; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)) return null; } return [255, 255, 255]; };
  const contrast = new Map();
  for (const e of document.querySelectorAll('#root *')) {
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (!text || !vis(e) || e.closest('svg')) continue;
    const s = getComputedStyle(e), fg = rgb(s.color), bg = bgOf(e);
    if (!fg || !bg) continue;
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05);
    const px = parseFloat(s.fontSize), large = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) { const k = `${s.color} on rgb(${bg})`; const v = contrast.get(k) ?? { ratio: +ratio.toFixed(2), n: 0, eg: text.slice(0, 50) }; v.n++; contrast.set(k, v); }
  }
  const targets = [...document.querySelectorAll('a[href],button,summary,input')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), inline: getComputedStyle(e).display === 'inline' && !!e.closest('p,li,dd') && !e.closest('footer') }; }).filter((t) => !t.inline);
  const fold = [...document.querySelectorAll('h1,h2,h3,p,a,button,video,canvas,svg[role=img],svg[aria-label],img')].filter((e) => { const r = e.getBoundingClientRect(); return vis(e) && r.top < vh && r.bottom > 0; }).map((e) => `${e.tagName.toLowerCase()}@${Math.round(e.getBoundingClientRect().top)}: ${(e.innerText || e.getAttribute('aria-label') || e.getAttribute('src') || '').trim().replace(/\s+/g, ' ').slice(0, 80)}`);
  return {
    title: document.title,
    canonicals: [...document.querySelectorAll('link[rel=canonical]')].map((l) => l.href),
    descriptions: [...document.querySelectorAll('meta[name=description]')].map((m) => m.content),
    ogTitles: document.querySelectorAll('meta[property="og:title"]').length,
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent)['@type']; } catch { return 'INVALID JSON'; } }),
    h1: [...document.querySelectorAll('h1')].map((h) => h.innerText.replace(/\s+/g, ' ')),
    headings: [...document.querySelectorAll('h2,h3,h4')].map((h) => `${h.tagName}:${h.innerText.replace(/\s+/g, ' ').slice(0, 70)}`),
    words: document.querySelector('#root').innerText.split(/\s+/).filter(Boolean).length,
    links: [...new Set([...document.querySelectorAll('#root a[href]')].map((a) => a.getAttribute('href')))],
    pageHeight: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    smallTargets: targets.filter((t) => t.w < 24 || t.h < 24),
    under44: targets.filter((t) => t.h < 44).length, targets: targets.length,
    contrast: Object.fromEntries(contrast), fold,
    isolated: self.crossOriginIsolated,
  };
};
const vitals = () => {
  window.__v = { lcp: 0, el: '', cls: 0, shifts: [], tbt: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { __v.lcp = e.startTime; __v.el = e.element ? `${e.element.tagName}.${e.element.className} "${(e.element.innerText || e.element.currentSrc || '').slice(0, 50)}"` : '(removed)'; } }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { __v.cls += e.value; __v.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), e.sources.map((s) => s.node?.nodeName + '.' + (s.node?.className ?? '')).slice(0, 3).join(' ')]); } }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __v.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
};
const PROFILES = {
  mobile: { ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, cpu: 4, net: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } },
  desktop: { ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, cpu: 1, net: { latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 10e6 / 8 } },
};
const noAnalytics = (ctx) => ctx.route(/google-analytics\.com|\/api\//, (r) => r.abort());

const result = { base: 'dist', routes: {} };
const chromium = await pw.chromium.launch();
for (const route of ROUTES) {
  const rec = (result.routes[route] = { raw: await rawInfo(route) });
  for (const [name, p] of Object.entries(PROFILES)) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await chromium.newContext({ ...p.ctx, serviceWorkers: 'block' });
      await noAnalytics(ctx);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, ...p.net });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });
      const bytes = {}; const kind = {};
      cdp.on('Network.responseReceived', (e) => { kind[e.requestId] = [e.type, new URL(e.response.url).host.includes('localhost') ? 'own' : new URL(e.response.url).host]; });
      cdp.on('Network.dataReceived', (e) => { const [t, h] = kind[e.requestId] ?? ['Other', '?']; const k = `${t}/${h}`; bytes[k] = (bytes[k] ?? 0) + e.encodedDataLength; });
      const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
      await page.addInitScript(vitals);
      await page.goto(base + route, { waitUntil: 'load', timeout: 90_000 });
      await page.waitForTimeout(3500);
      const v = await page.evaluate(() => ({ ...__v, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime }));
      runs.push({ fcp: Math.round(v.fcp), lcp: Math.round(v.lcp), lcpEl: v.el, cls: +v.cls.toFixed(4), shifts: v.shifts, blocking: Math.round(v.tbt), kb: Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, Math.round(b / 1024)])), errors });
      if (i === 2) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        rec[name] = { dom: await page.evaluate(domProbe) };
        const slug = route === '/' ? 'home' : route.slice(1).replace(/\//g, '-');
        await page.screenshot({ path: join(out, 'shots', `${slug}-${name}.png`) });
        await page.addStyleTag({ content: '.clay-reveal{animation:none!important}' });
        await page.screenshot({ path: join(out, 'shots', `${slug}-${name}-full.png`), fullPage: true });
      }
      await ctx.close();
    }
    runs.sort((a, b) => a.lcp - b.lcp);
    rec[name].perf = runs[1];
    rec[name].lcpRuns = runs.map((r) => r.lcp);
  }
  console.log('done', route);
}

// In-app navigation: do the previous page's tags survive?
{
  const ctx = await chromium.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await noAnalytics(ctx);
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.click('footer a[href="/features/beat-sync"]');
  await page.waitForTimeout(1500);
  const d = await page.evaluate(domProbe);
  result.clientNav = { title: d.title, canonicals: d.canonicals, descriptions: d.descriptions, ld: d.ld };
  await ctx.close();
}
await chromium.close();

// iPhone-class WebKit: what a Safari visitor from Google sees.
try {
  const webkit = await pw.webkit.launch();
  result.webkit = {};
  for (const route of ['/', '/curves/whip-pan', '/pricing']) {
    const ctx = await webkit.newContext({ ...pw.devices['iPhone 13'] });
    await noAnalytics(ctx);
    const page = await ctx.newPage();
    await page.goto(base + route, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(2500);
    result.webkit[route] = await page.evaluate(() => {
      const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      let overlay = top; while (overlay && getComputedStyle(overlay).position !== 'fixed') overlay = overlay.parentElement;
      return { isolated: self.crossOriginIsolated, h1: [...document.querySelectorAll('h1')].map((h) => h.innerText.replace(/\s+/g, ' ')), coveredBy: overlay ? overlay.innerText.replace(/\s+/g, ' ').slice(0, 300) : null };
    });
    await page.screenshot({ path: join(out, 'shots', `webkit-iphone${route === '/' ? '-home' : route.replace(/\//g, '-')}.png`) });
    await ctx.close();
  }
  await webkit.close();
} catch (e) { result.webkit = { error: String(e).slice(0, 200) }; }

server.close();
writeFileSync(join(out, 'metrics.json'), JSON.stringify(result, null, 2));
console.log('wrote', join(out, 'metrics.json'));
