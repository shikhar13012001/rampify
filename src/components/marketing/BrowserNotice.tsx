import { useHydrated } from '@/hooks/useHydrated';
import { useCopyLink } from '@/hooks/useCopyLink';
import { SITE_URL } from '@/config/brand.mjs';
import { checkExportCapabilities, describeUnsupportedBrowser } from '@/lib/browserCapabilities';

/** Beside a call to action: tells people whose browser cannot export, before they click. */
export function BrowserNotice() {
  const hydrated = useHydrated();
  const { copied, copyLink } = useCopyLink(`${SITE_URL}/editor`);
  if (!hydrated || checkExportCapabilities().supported) return null;
  return (
    <div className="browser-notice" role="status">
      <p>The editor can't run in this browser. {describeUnsupportedBrowser(navigator.userAgent).advice}</p>
      <button type="button" className="site-btn is-secondary" onClick={copyLink}>{copied ? 'Link copied' : 'Copy editor link'}</button>
    </div>
  );
}
