/**
 * Hand-off between <Seo> and the build-time renderer. During prerendering
 * <Seo> records the page's head data here; src/entry-prerender.tsx collects it
 * and scripts/prerender-seo.mjs writes it into the static HTML. In the browser
 * nothing is recorded: <Seo> updates the document directly.
 */
export interface PageHead {
  title: string;
  description: string;
  path: string;
  jsonLd: Record<string, unknown>[];
}

let recorded: PageHead | null = null;

export function recordHead(head: PageHead): void {
  recorded = head;
}

export function takeHead(): PageHead | null {
  const head = recorded;
  recorded = null;
  return head;
}
