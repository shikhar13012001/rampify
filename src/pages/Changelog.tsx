import { SitePage } from '@/components/marketing/SitePage';

const ENTRIES = [
  {
    version: '2.5.0',
    date: 'September 8, 2026',
    title: 'Switched billing to Dodo Payments',
    changes: [
      'Rampcut now bills through Dodo Payments, our Merchant of Record — this adds UPI as a payment method for customers in India, alongside cards, Apple Pay, and Google Pay.',
      'Dodo handles global tax compliance (VAT/GST) on our behalf, so pricing stays simple no matter where you\'re billed from.',
      'Added a "Manage subscription" option in the account menu, backed by the Dodo customer portal.',
    ],
  },
  {
    version: '2.4.0',
    date: 'June 24, 2026',
    title: 'AI frame interpolation now supports ultra quality (×8)',
    changes: [
      'Added ultra quality preset for RIFE interpolation — generates 8× frames for dramatic slow motion.',
      'Model weights now cached in IndexedDB on first load, eliminating the 6MB download on subsequent sessions.',
      'WebGL EP auto-detection improved — falls back to WASM only when GPU is unavailable.',
    ],
  },
  {
    version: '2.3.0',
    date: 'June 10, 2026',
    title: 'Beat sync with auto-detection',
    changes: [
      'STFT spectral flux beat detection runs in a Web Worker — no UI jank during analysis.',
      'Four built-in velocity patterns: peak on beat, dip on beat, ramp up, ramp down.',
      'Confidence scoring warns when beat detection is unreliable (non-4/4 time signatures).',
    ],
  },
  {
    version: '2.2.0',
    date: 'May 28, 2026',
    title: 'Export pipeline overhaul',
    changes: [
      'Export recording moved server-side — export limits are now enforced by the API, not the client.',
      'Idempotent export logging prevents double-counting on retry.',
      'Webhook idempotency via stripe_events collection prevents duplicate Pro grants.',
    ],
  },
  {
    version: '2.1.0',
    date: 'May 15, 2026',
    title: 'Auth and subscription stability',
    changes: [
      'Fixed race condition where Pro status could flash after sign-out.',
      'Google One Tap now uses FedCM — no popup blocked under COEP.',
      'UpgradeSuccess polling window extended to 60s with per-poll timeout.',
    ],
  },
  {
    version: '2.0.0',
    date: 'April 30, 2026',
    title: 'Rampcut 2.0 — the curve-first rewrite',
    changes: [
      'Complete rewrite with curve-based speed editing — no more keyframe stacks.',
      'Added motion blur with balanced, quality, and ultra presets.',
      'New timeline with waveform lane and beat markers.',
      'Local-first architecture — all processing in WebAssembly.',
    ],
  },
];

export function Changelog() {
  return (
    <SitePage
      path="/changelog"
      name="Changelog"
      title="Rampcut Changelog: What Changed in Each Release"
      description="Release notes for the Rampcut speed ramp editor, newest first, with the version number and date of every update."
      h1="What's new in Rampcut"
      intro="Every release, newest first."
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose">
          {ENTRIES.map((entry) => (
            <article key={entry.version} className="clay-log-row">
              <p>{entry.version}<br />{entry.date}</p>
              <div>
                <h2>{entry.title}</h2>
                <ul>{entry.changes.map((change) => <li key={change}>{change}</li>)}</ul>
              </div>
            </article>
          ))}
        </div>
      </section>
    </SitePage>
  );
}
