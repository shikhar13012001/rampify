import { useState } from 'react';

/** Copies a URL (the current page by default) and reports success for two seconds. */
export function useCopyLink(url?: string) {
  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url ?? window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked. The address bar still has the URL.
    }
  };
  return { copied, copyLink };
}
