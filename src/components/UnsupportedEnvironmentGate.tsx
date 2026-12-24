import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useHydrated } from '@/hooks/useHydrated';
import { checkExportCapabilities, describeUnsupportedBrowser, detectInAppBrowser } from '@/lib/browserCapabilities';
import { useCopyLink } from '@/hooks/useCopyLink';

const DISMISS_KEY = 'rampcut_inapp_banner_dismissed';

function readDismissed(): boolean {
  try { return sessionStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
}

/**
 * Rendered once at the app root (see App.tsx).
 *
 * 1. Browsers that cannot run the export engine get a full-screen block, but
 *    only where the engine is needed: the editor and the upgrade pages. Every
 *    other page is readable anywhere, and says so next to its call to action
 *    (BrowserNotice).
 * 2. In-app browsers that pass the check get a dismissible suggestion.
 */
export function UnsupportedEnvironmentGate() {
  const hydrated = useHydrated();
  const { pathname } = useLocation();
  if (!hydrated) return null;

  const capabilities = checkExportCapabilities();
  if (capabilities.supported) return <InAppBanner />;
  const needsEngine = pathname === '/editor' || pathname.startsWith('/upgrade/');
  return needsEngine ? <BlockScreen missing={capabilities.missing} /> : null;
}

function BlockScreen({ missing }: { missing: string[] }) {
  const { copied, copyLink } = useCopyLink();
  const inAppName = detectInAppBrowser();
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 32,
        textAlign: 'center',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', margin: 0, maxWidth: 420 }}>
        This browser can't run Rampcut yet
      </h1>
      <p style={{ fontSize: 15, color: 'var(--color-text-muted)', maxWidth: 420, margin: 0, lineHeight: 1.5 }}>
        {inAppName && `You're viewing this inside ${inAppName}. `}
        Rampcut processes video on your device, which needs browser features that this one
        doesn't provide. {describeUnsupportedBrowser(navigator.userAgent).advice}
      </p>
      <button
        type="button"
        onClick={copyLink}
        style={{
          minHeight: 44,
          padding: '10px 22px',
          borderRadius: 999,
          border: 'none',
          backgroundColor: 'var(--color-primary)',
          color: 'var(--color-bg)',
          fontSize: 15,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {copied ? 'Link copied' : 'Copy link'}
      </button>
      <a href="/" style={{ color: 'inherit', fontSize: 14, padding: 12 }}>Back to the Rampcut site</a>
      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', maxWidth: 380, margin: 0 }}>
        Missing: {missing.join(', ')}
      </p>
    </div>
  );
}

function InAppBanner() {
  const inAppName = detectInAppBrowser();
  const [dismissed, setDismissed] = useState(readDismissed);
  const { copied, copyLink } = useCopyLink();
  if (!inAppName || dismissed) return null;
  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: '8px 14px',
        backgroundColor: 'var(--color-warning)',
        color: '#1a1200',
        fontSize: 13,
        fontWeight: 500,
        textAlign: 'center',
        flexWrap: 'wrap',
      }}
    >
      <span>You're in {inAppName}'s built-in browser. Exports are more reliable in Chrome, Edge or Firefox.</span>
      <button
        type="button"
        onClick={copyLink}
        style={{
          minHeight: 32,
          padding: '3px 12px',
          borderRadius: 6,
          border: '1px solid rgba(0,0,0,0.25)',
          background: 'rgba(255,255,255,0.4)',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked: it returns next visit */ }
        }}
        aria-label="Dismiss"
        style={{ minWidth: 32, minHeight: 32, borderRadius: 6, border: 'none', background: 'transparent', fontSize: 14, cursor: 'pointer' }}
      >
        ✕
      </button>
    </div>
  );
}
