# Rampcut — Claude Code Guide

## Validation sprint (in progress)

Rampcut is mid a four-week validation sprint (activation, acquisition, repeat use,
payment — not further feature expansion). Before starting sprint-related work, read
`docs/validation/WORKING_AGREEMENT.md` (rules of engagement — approval requirements,
test-environment rules) and `docs/validation/STATUS.md` (current findings, priorities,
and next action). Keep STATUS.md updated after every sprint task.

## Stack

- React 19 + TypeScript 6 + Vite 8 + Tailwind CSS v4
- Zustand v5 for global state
- @ffmpeg/ffmpeg (wasm) for video processing, loaded in a Web Worker
- Firebase (client SDK v10, modular) for Auth + Firestore
- Dodo Payments (Merchant of Record) for subscription billing
- Vitest 4 for unit tests

## Path alias

`@/` maps to `./src/` — set in both `vite.config.ts` (resolve.alias) and `tsconfig.app.json` (paths).

## Key conventions

### SpeedPoint.time is NORMALIZED [0, 1]

All `SpeedCurve.points[*].time` values are in the range [0, 1] representing the fraction of a segment's
duration. They are only converted to seconds inside `curveMath.ts` (`buildSegments` multiplies by duration).
Do **not** store absolute seconds in SpeedPoint.time.

### Tailwind v4 config

Tailwind v4 uses a CSS-based config in `src/styles/globals.css` (no `tailwind.config.js`).
Custom design tokens live in the `@theme {}` block and `:root {}`.
Do **not** create a `tailwind.config.js`.

### TypeScript 6 quirks

- Use `RefObject<T | null>` (not `RefObject<T>`) for ref types passed to hooks.
- `"ignoreDeprecations": "6.0"` in `tsconfig.app.json` is required for `baseUrl`.
- Separate `vitest.config.ts` (using `defineConfig` from `vitest/config`) — do NOT merge into `vite.config.ts`.
- Files containing JSX must use `.tsx` extension (Vite's OXC parser rejects JSX in `.ts` files).

### Canvas DPR scaling

All canvas hooks (`useTimeline`, `useCurveEditor`) scale by `window.devicePixelRatio` and render at CSS
pixel dimensions. Always call `ctx.save() / ctx.scale(dpr, dpr) / ctx.restore()`.

### SharedArrayBuffer (ffmpeg.wasm)

Requires COOP + COEP headers. Set in `vite.config.ts` (dev/preview) and `vercel.json` (production).

## Commands

```bash
npm run dev           # start Vite dev server
npm run build         # type-check + bundle
npm run test          # run Vitest once
npm run test:watch
vercel dev            # run frontend + API routes together locally
# Dodo webhook dev: use the Dodo Dashboard's test-mode "Send test event" against
# your `vercel dev` tunnel, or the Dodo CLI if/when one ships an equivalent to
# `stripe listen`. See docs.dodopayments.com/developer-resources/webhooks.
```

## Environment variables

Copy `.env.example` to `.env.local` and fill in the values.

**Server-side only (Vercel API routes / never exposed to browser):**
```
DODO_PAYMENTS_API_KEY          Dashboard → Developer → API Keys (sk_test_… while validating)
DODO_PAYMENTS_WEBHOOK_KEY      Dashboard → Developer → Webhooks → your endpoint → signing secret
DODO_PAYMENTS_ENVIRONMENT      "test_mode" or "live_mode"
DODO_PRO_MONTHLY_PRODUCT_ID    Dodo product id for the $12/month recurring plan
DODO_PRO_ANNUAL_PRODUCT_ID     Dodo product id for the $96/year recurring plan
DODO_WEBHOOK_DEV_BYPASS        Set to 1 ONLY for local `vercel dev` webhook testing.
                               NEVER set in production/preview. When unset, the
                               webhook rejects empty bodies without a valid signature.
ALLOWED_ORIGINS                Comma-separated production origins for Dodo Checkout redirects
FIREBASE_ADMIN_SERVICE_ACCOUNT_KEY  Entire service account JSON as one line
```

All of the above are validated at request time by `api/_env.ts`'s `getServerEnv()`
(Zod schema) — a misconfigured deploy fails with a clear list of what's missing
on the first request, rather than a confusing downstream SDK error.

**Client-side (Vite public, prefixed VITE_):**
```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

## Architecture

```
src/
  types/editor.ts          — shared interfaces (VideoFile, SpeedPoint, SpeedCurve, Segment, EditorProject)
                             + OpticalFlowSettings, BlurSettings
  store/editorStore.ts     — Zustand store: undo history, auth user, isPro, upgradeModalOpen
  lib/
    curveMath.ts           — pure math: interpolation, remapTime, curveToFFmpegFilter
    presets.ts             — 5 built-in speed curves (normalized times)
    ffmpegBridge.ts        — ffmpeg Web Worker lifecycle; processWithBlur(), processWithOpticalFlow()
    exportLimits.ts        — guest (sessionStorage) + signed-in (Firestore) export counting
    firebase.ts            — Firebase client init; getCurrentUserIdToken()
    auth.tsx               — signIn/signOut helpers; UserButton + SignInButton components
    beatMapper.ts          — STFT beat detection + mapBeatsToKeypoints()
    slowMotionPipeline.ts  — optical flow worker wrapper; frame extraction loop
    tensorUtils.ts         — ImageBitmap ↔ ONNX tensor utilities
  components/
    TopBar.tsx             — logo, file name, auth UI (UserButton/SignInButton), export button
    DropZone.tsx           — drag/drop video import
    Sidebar.tsx            — segment list + blur/OF controls + presets
    UpgradeModal.tsx       — two-panel Pro upgrade: feature list + monthly/annual pricing
    ErrorBoundary.tsx      — React error boundary
    KeyboardHints.tsx      — keyboard shortcut overlay
  features/
    preview/VideoPlayer.tsx   — video + transport bar + CSS blur preview hint (free users)
    timeline/Timeline.tsx     — canvas ruler + segment track + waveform + beat markers
    timeline/useTimeline.ts   — canvas drawing hook; slow-segment quality badges
    curve/CurveEditor.tsx     — canvas speed curve editor + slow-region dashed overlay
    curve/useCurveEditor.ts   — canvas drawing + mouse interaction hook
    curve/PresetPanel.tsx     — preset selector buttons
    export/ExportModal.tsx    — multi-phase export UI (blur / OF / standard paths)
    beatSync/BeatSyncPanel.tsx — collapsible beat detection + pattern selector
  workers/
    ffmpegWorker.ts           — @ffmpeg/ffmpeg setpts+atempo + image2 demuxer for OF frames
    opticalFlowWorker.ts      — RIFE ONNX inference; recursive frame interpolation
    beatDetectionWorker.ts    — STFT spectral-flux beat detection (raw PCM input)
  hooks/
    useKeyboardShortcuts.ts   — Space, arrows, S (split), Delete, Ctrl+Z, Ctrl+E
  pages/
    Landing.tsx
    UpgradeSuccess.tsx        — polls /api/check-subscription after Dodo Checkout redirect (30s window)

api/                          — Vercel serverless functions (Node.js runtime)
  _env.ts                     — Zod-validated server env (Dodo + Firebase + ALLOWED_ORIGINS)
  _adminInit.ts               — Firebase Admin + Dodo Payments singletons; shared CORS + env helpers
  create-checkout-session.ts  — POST: creates a Dodo Checkout Session; Pro-guard; metadata.userId
  check-subscription.ts       — GET: returns { isPro, exportsThisMonth, exportsRemaining } (provider-agnostic)
  customer-portal.ts          — POST: creates a Dodo Customer Portal session URL for the signed-in user
  record-export.ts            — POST: idempotent server-side export log (server timestamp); enforces free cap
  webhooks/dodo.ts             — Dodo webhook: Standard Webhooks signature via client.webhooks.unwrap();
                                 idempotent via dodo_events/{webhook-id}; handles payment/subscription events
```

### Export recording (canonical path)

The client never writes to `export_logs` directly. `recordExport(exportId)` in
`src/lib/exportLimits.ts` calls `POST /api/record-export` with a client-generated
`crypto.randomUUID()`. The server writes `exportedAt` with a server-generated
timestamp (unforgeable) and uses the UUID as the doc id, making retries idempotent.
Firestore rules deny all client writes to `export_logs` as defense-in-depth — only
the Admin SDK (which bypasses rules) writes logs. Pro exports are also logged so
usage analytics are complete, but the cap is not applied.

## Phase 2 Workers

### 1. opticalFlowWorker.ts — AI frame interpolation

- **Model**: RIFE (Real-time Intermediate Flow Estimation), ONNX format
- **Cache**: Model weights (~20MB) stored in IndexedDB (`rampcut-models` DB, `models` store) on
  first download to avoid re-fetching on every session
- **Inference**: `ort.InferenceSession` (onnxruntime-web); GPU via WebGL EP where available,
  CPU fallback otherwise
- **Interpolation depth**: controlled by `interpolationCount` (1 = ×2 frames, 2 = ×4, 3 = ×8)
- **Quality presets**: draft=1, quality=2, ultra=3 — exposed in `OpticalFlowQuality` type
- **Memory**: streaming `onFrame` callback in `processSlowSegment` converts each batch of
  `ImageBitmap`s to JPEG immediately, freeing GPU memory before the next batch

### 2. beatDetectionWorker.ts — STFT beat detection

- **Input**: raw mono PCM `Float32Array` + `sampleRate` number (caller decodes via `AudioContext`)
- **Output**: `Float32Array` of onset timestamps in seconds
- **Algorithm**: Hann-windowed STFT → spectral flux (half-wave rectified) → adaptive threshold
  (local mean × 1.5) → peak-picking with 300ms minimum gap
- **Constants**: `WINDOW_SIZE = 1024`, `HOP_SIZE = 512` — exported for tuning
- **Timing resolution**: ≈11.6ms per hop at 44.1kHz; for ±5ms accuracy use `hopSize ≤ 220`

### 3. ffmpegWorker.ts — Video encoding

- Standard path: `setpts` filter + `atempo` audio chain
- Blur path: off-screen canvas renders blur frames, passed as `BlurFrame[]`
- Optical flow path: OF-interpolated frames passed as `FrameFile[]` (JPEG sequence),
  read via ffmpeg's `image2` demuxer at the computed output framerate

## Dodo Payments + Firebase subscription flow

Dodo Payments is Rampcut's Merchant of Record (migrated from Stripe 2026-09-08) —
it handles global tax compliance and natively supports UPI for Indian customers.
It follows the [Standard Webhooks](https://www.standardwebhooks.com/) spec
(`webhook-id` / `webhook-signature` / `webhook-timestamp` headers), verified via
`client.webhooks.unwrap()`.

```
User clicks "Start Pro"
  → UpgradeModal calls POST /api/create-checkout-session (with Firebase ID token)
  → API verifies token, creates a Dodo Checkout Session with metadata: { userId },
    returns { url }
  → Browser redirects to Dodo Checkout

User completes payment on Dodo
  → Dodo fires payment.succeeded / subscription.active to POST /api/webhooks/dodo
  → Webhook verifies signature, reads metadata.userId, writes Firestore
    users/{uid}: { subscriptionTier: 'pro', dodoCustomerId, ... }
  → Browser redirects to /upgrade/success

/upgrade/success page
  → Polls GET /api/check-subscription every 2 seconds (up to 30 seconds)
  → When isPro: true is returned, sets store.isPro = true, redirects to /editor

On next session (onAuthStateChanged in App.tsx)
  → Firebase auth resolves → fetches /api/check-subscription → isPro propagates to store
  → All Pro feature flags (blur, optical flow, beat sync) unlock without reload

User manages/cancels from the account menu
  → UserButton (Pro only) calls POST /api/customer-portal
  → API looks up dodoCustomerId, creates a Dodo Customer Portal session, returns { url }
  → Browser redirects to the portal; subscription.cancelled webhook later downgrades
    the user to 'free' when they cancel there
```

**Webhook async gap**: the user may return from Dodo before the webhook fires.
`UpgradeSuccess.tsx` handles this with the 30-second polling window (unchanged —
this page is provider-agnostic, it only calls Rampcut's own `/api/check-subscription`).

**Event ordering**: Dodo does not guarantee delivery order (`subscription.cancelled` can
arrive before `subscription.active`). This is handled, not a risk: `normalizeBillingEvent`
turns each event into a fact, `applyBillingFact` (`api/_billingLedger.ts`) stores it in a
transaction, and `latestBillingFacts` (`api/_billingState.ts`) picks the winning fact per
subscription by **billing-period revision, then event timestamp, then terminal-status rank** —
never by arrival order. Entitlement is re-derived from all stored facts on every event and
re-evaluated against `paidThrough` on every read. Proven by `test/billing/dodo-lifecycle.test.ts`
(every delivery permutation of active / cancelled / on-hold / renewed / expired, duplicates,
customer-mapping conflicts, sandbox outbox). Not yet exercised against real Dodo deliveries —
do a test-mode checkout → cancel → portal run before enabling live mode.

## Analytics (first-party)

`src/lib/analytics.ts` → `POST /api/track-event` → `analytics_events` (Admin SDK only).
- **Identity**: `trackEvent` attaches the Firebase ID token when signed in; the server
  verifies it and stores `uid` + `authState` (`verified` / `anonymous` / `token_invalid`).
  Never trust a client-sent uid. `notifyAuthState(uid)` (called from `App.tsx`) emits one
  `identity_linked` event per (anonId, uid) and **rotates anonId + session on sign-out /
  account switch** so a shared browser is never merged.
- **Sessions**: per-tab, rotate after 30 min idle (`analyticsContext.ts`).
- **Traffic class** (`customer` | `founder` | `development` | `staging`) is derived client-side
  (hostname, `?rampcut_internal=1` persistent opt-in, `?rampcut_test=1`) and re-derived
  server-side (`deriveServerTraffic`: `VERCEL_ENV`, emulator, `ANALYTICS_INTERNAL_UIDS`).
  `isTestSession = trafficClass !== 'customer'`. Real funnels count `customer` only.
  The Dodo payment mode is deliberately NOT an input — payment sandboxing is flagged on
  `payment_succeeded` events themselves.
- **Export lifecycle** (`exportAttempt.ts`): exactly one terminal event per `exportId`
  (completed / failed / cancelled), including modal-close/page-hide (`reason: 'abandoned'`).
  A retry after a failure gets a new `exportId` plus `retryOfExportId` and `attempt`.
- **Engine start** has a 45 s limit (`ffmpegWorker.ts`): `FFmpeg.load()` never reports errors from its own worker.
- **Failures** (`exportFailure.ts`): one classifier drives both the user message and the
  event (`stage`, `errorCode`, `retryable`). Add a row to its test table for any new failure.
- **Funnel detail**: `clip_rejected`, `clip_trimmed`, `preset_applied` (`source`: starter/panel/strip), `export_opened` /
  `export_closed` (`exportState`), `upgrade_viewed.source`, `feedback_given` (fixed answers, once per visit).
- **Errors**: `globalErrors.ts` reports uncaught errors/rejections as `ui_error`
  (error class only, ≤5 per page load). No third-party monitor is installed.
- New props must be added to BOTH `src/lib/analytics.ts` types and the strict server schema
  in `api/_analyticsEvents.ts`, or the server will reject the event.

## Three environments, kept apart (Phase 1F.1)

| | Local | Preview | Production |
|---|---|---|---|
| Firebase | emulators (`GCLOUD_PROJECT=demo-…`) or `rampify-preview` | `rampify-preview` | `rampify-720b4` |
| Dodo | **test_mode** only | **test_mode** only | live (when approved) |
| Where config lives | `.env.local` (git-ignored) | Vercel **Preview** scope, staged from `.env.preview.values` | Vercel **Production** scope |

- **Enforced in code** (`api/_isolation.ts`): `live_mode` and the production Firebase project's Admin credential are
  refused everywhere except the Vercel production deployment — preview, `vercel dev` and **plain local runs**. The
  production project id is also built in (`KNOWN_PRODUCTION_FIREBASE_PROJECT_IDS`). Emulator runs are unaffected.
- `api/keys/keys.json` is the PRODUCTION Admin key (the local fallback for the API). It is git-ignored and the guard
  stops the API from using it locally; `scripts/export-analytics-events.mjs` still reads it (owner tooling).
- Secrets never go through chat/echo: `scripts/set-preview-value.ts` (hidden prompt) writes `.env.preview.values`
  (git-ignored; `.gitignore` ignores `.env` and `.env.*` except `.env.example`). `scripts/push-preview-env.ts` pushes
  only allowlisted names to the Preview scope, after the preflight rules pass. Check local config with
  `npx tsx scripts/preview-preflight.ts .env.local --target=local`.

## Preview / production safety (Phase 1E)

- **Isolation guards** (`api/_isolation.ts`): a non-production deployment refuses to start with
  `DODO_PAYMENTS_ENVIRONMENT=live_mode` or with the production Firebase project's Admin credential.
  Needs `PRODUCTION_FIREBASE_PROJECT_ID` set to the same value on **every** Vercel environment.
  Scope every other secret per environment — Vercel defaults to "All Environments".
- **Before any preview deploy**: `vercel env pull .env.preview --environment=preview` then
  `npx tsx scripts/preview-preflight.ts .env.preview --target=preview` (prints verdicts, never values).
  It also catches a production-first `ALLOWED_ORIGINS` (checkout falls back to the first entry, so a
  preview test payment would redirect to production).
- **Rate limits** (`api/_rateLimit.ts`): per-user on checkout/portal/record-export/check-subscription,
  per-IP (HMAC key, raw IP never stored) on analytics; fails open; app-level abuse bounds only — add a
  Vercel Firewall rule for volumetric protection. Add Firestore TTL policies on `expiresAt` for
  `rate_limits` and `analytics_limits`.
- **Dodo test-mode**: `docs/rampify/DODO_TEST_MODE_RUNBOOK.md`; `scripts/replay-test-webhooks.ts`
  (dry-run by default; refuses production hosts and live mode).
- **CSP** ships as `Content-Security-Policy-Report-Only`. `test/browser/csp.mjs` enforces the same
  string on the real app. Enforce only after a preview shows no report-only violations through Google
  sign-in, upgrade and captions. Workers take CSP from their own response (FFmpeg WASM compiles in one).
- **Browser support** (verified, Windows headless): Chromium and Firefox export; WebKit/Safari/iOS cannot
  cross-origin isolate and are blocked with an explanation. Source files go up to 10 min / 100 MB; at most 30 s of each is
  edited (`src/lib/clipSection.ts`, `SectionPicker.tsx`). Details in
  `docs/rampify/BROWSER_SUPPORT.md`.
- **Real-browser harness** `node test/browser/run.mjs` (local emulators, ~10 min). Focused stages:
  `--identity-only`, `--media-edge-only`, `--compat-only`, `--csp-only`, `--jobs-only`, `--billing-only`.
  Needs `ffmpeg`/`ffprobe` on PATH, Java (or `RAMPCUT_JAVA`), the Firestore emulator jar
  (`RAMPCUT_FIRESTORE_EMULATOR_JAR`), and Playwright (Firefox/WebKit via the Playwright driver's
  `install firefox webkit`).
- **CI**: `.github/workflows/ci.yml` (created locally, never run on GitHub; commit/push needs approval).
  Tests need a system `ffmpeg`. `test/security/import-case.test.ts` guards Linux case-sensitivity.
- Shell gotcha in this environment: avoid backslash escapes in inline Python; `\\` can be collapsed. Build
  special bytes from codes or write files with the Write tool.

## Windows test note

Run `npx vitest run` / `npm test` from **PowerShell or cmd**. Git Bash's lowercase `/d/...`
working directory makes every test file fail with "Vitest failed to find the current suite".
`npm run verify` runs typecheck + lint + tests (the SEO tests run a real production build).

## Firestore schema

```
users/{uid}
  subscriptionTier: 'free' | 'pro'
  dodoCustomerId:   string
  subscriptionEnd:  Timestamp
  updatedAt:        Timestamp

users/{uid}/export_logs/{logId}
  exportedAt: Timestamp
```

## Marketing pages, metadata and copy (permanent rules)

**Rendering.** `npm run build` renders the real `<App/>` for every public route (`src/entry-prerender.tsx` +
`scripts/prerender-seo.mjs`) and the browser hydrates it. Pages are the only source of their text: never add route HTML
to the script. `/editor` and `/upgrade/*` stay client-rendered from `app.html`.
- First render must match the server. Read `window`, storage or time after `useHydrated()`, not during render.
- Write an H1 as one string. Adjacent text and expressions put `<!-- -->` in the HTML.
- Responsive rules use classes in `globals.css`, never `[style*=...]` selectors.

**Adding a public page.** Add the route to `App.tsx`, `src/content/routes.mjs` and the `vercel.json` rewrites, use
`SitePage` or `FeaturePageLayout`, and link to it from another page. The sitemap is generated; do not add one to `public/`.
Change a route's `updated` date only when its content changes.

**Metadata** (enforced by `test/seo/prerendered-routes.test.ts`): one title (60 characters or fewer), description (80 to
160), canonical and `og:title` per page; one H1; no skipped heading levels; every internal link and image exists.

**Structured data.** Use the helpers in `src/content/schema.ts`. App markup on `/` only; `FAQPage` only from questions
visible on the page. Never add ratings, reviews, `HowTo` or `VideoObject`.

**The code is the source of truth for claims.** Read prices and limits from `planConfig.ts` and `exportPolicy.ts`. Do not
publish discounts, support promises, user counts, benchmarks, competitor claims or roadmap dates that nothing in the
code backs. Privacy text must match `api/` and `src/lib/analytics.ts`: update it in the same change that stores or sends
something new.

**Copy.** Short, concrete, active voice, no em dashes, paragraphs of three lines or fewer on desktop. Banned: elevate,
seamless, unlock, game-changer, supercharge, revolutionize, delve.

**Demo clips.** Sources and licence are in `docs/gsc/DEMO_FOOTAGE.md`; curves are in `src/content/demoClips.ts`. They are
Bezier with one lowest point and a faster shoulder on each side, because two equal points in a row make the smoothed line
overshoot. Footage must show recognisable action at real speed, then slowed.

**Curve timing and sound.** A smooth curve is cut into straight pieces within `BEZIER_TIMING_BUDGET_SECONDS`; sound is divided
separately, because very short pieces give FFmpeg's `atempo` nothing to work with. Every preset must export with sound at 1 s and
30 s (`test/lib/renderOutput.test.ts`). A new clip opens with the Hero Moment preset.

**Average speed** of a segment is `averageSpeed()` in `curveMath.ts`, not the mean of its points.

## Known limitations

1. **Optical flow quality on integrated GPUs**: RIFE inference with WebGL EP on iGPUs
   (Intel Iris, Apple M-series Neural Engine not yet exposed via WebNN) falls back to WASM/CPU,
   which is 4–8× slower. Ultra quality on a 5-second slow segment can exceed 3 minutes on CPU.
   Always show the time estimate before the user clicks Export.

2. **Beat detection on non-4/4 time signatures**: The spectral flux algorithm detects onsets,
   not beats in the musical sense. For 3/4, 5/4, or polyrhythmic content, detected "beats" may
   align with strong transients rather than the musical pulse. `validateBeatPattern` confidence
   will be < 0.8 for these cases — use the `irregular` flag to warn the user.

3. **Beat timing resolution**: With `HOP_SIZE = 512` at 44.1kHz, timing resolution is ≈11.6ms.
   For ±5ms accuracy, pass `hopSize = 220` to `detectBeats`. The worker defaults to 512 for
   performance; reduce for precision-critical use cases.

4. **Firebase Admin cold start**: The service account JSON is parsed on each cold start.
   Under high load, prefer caching the decoded cert. Current approach is fine for typical
   indie-product traffic (< 1000 req/min).

5. **SharedArrayBuffer + Firebase**: Firebase uses `XMLHttpRequest` internally, which is
   fine with COOP/COEP. However, third-party auth providers loaded via popup may behave
   differently under COEP in some browsers. Google Sign-In popup is tested and works.

## Smoke test checklist

```
[ ] Motion blur exports correctly for a 0.2×–4× ramp
    - Load a 10s clip, draw a curve from 0.2× to 4×, enable blur (balanced),
      export — verify blur frames appear on the transition in the output file.

[ ] Optical flow produces smooth slow-mo at 0.25×
    - Add a segment with 0.25× flat curve, enable OF (quality), export —
      verify the output plays back smoothly at 0.25× with no judder.

[ ] Beat sync places keypoints correctly on a 120 BPM track
    - Upload a 120 BPM metronome click track, verify ~60 beats detected
      over 30 seconds, apply "Peak on beat" — verify curve has peaks at
      every detected beat position.

[ ] Dodo test-mode checkout flow completes and isPro flips to true
    - Click Upgrade → complete checkout with a Dodo test-mode payment method
      (test card, or UPI in Dodo's sandbox) → /upgrade/success polls →
      redirects to /editor with Pro badge visible.
[ ] "Manage subscription" opens the Dodo customer portal and cancellation
    downgrades the user to free (subscription.cancelled webhook observed).

[ ] Free user sees correct export limit (3/month)
    - Sign in, do not upgrade, attempt export — verify limit shown in TopBar.
    - After 3 exports, UpgradeModal opens automatically.

[ ] Pro user has no export limit
    - Upgrade account, verify TopBar shows "Export" (no count),
      confirm export_logs are still written to Firestore but gate is not applied.

[ ] All Pro toggles are locked for free users
    - Blur: toggle visible but locked; click opens UpgradeModal.
    - Optical flow: toggle visible but locked; click opens UpgradeModal.
    - Beat sync "Apply to clip": button shows Pro badge; click opens UpgradeModal.

[ ] UpgradeModal opens from every locked feature
    - VideoPlayer "Upgrade" link (when speed ramp present)
    - Sidebar blur toggle (free user)
    - Sidebar optical flow toggle (free user)
    - BeatSyncPanel "Apply to clip" button (free user)
    - TopBar export button after limit reached
```
