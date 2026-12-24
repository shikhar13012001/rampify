/**
 * Build-time renderer, bundled and run by scripts/prerender-seo.mjs. It renders
 * the same <App> the browser does, so the static HTML and the hydrated page
 * come from one source.
 */
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { takeHead, type PageHead } from './lib/seoHead';

export function render(path: string): { html: string; head: PageHead } {
  takeHead();
  const html = renderToString(
    <StrictMode>
      <StaticRouter location={path}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
  const head = takeHead();
  if (!head) throw new Error(`${path} rendered without <Seo>`);
  if (head.path !== path) throw new Error(`${path} rendered the page for ${head.path}`);
  return { html, head };
}
