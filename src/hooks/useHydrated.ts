import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False in the prerendered HTML and during hydration, true straight after.
 * Anything read from the browser (user agent, storage, media queries) must be
 * gated on this, or React's first client render disagrees with the static HTML.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
