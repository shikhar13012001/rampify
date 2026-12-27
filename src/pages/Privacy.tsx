import {useState} from 'react';
import {useHydrated} from '@/hooks/useHydrated';
import {getAnalyticsConsent,setAnalyticsConsent} from '@/lib/analytics';
import { SitePage } from '@/components/marketing/SitePage';
import { SUPPORT_EMAIL } from '@/config/brand.mjs';

/** Checked against api/ and src/. Change this text when the code it describes changes. */
const SECTIONS = [
  {
    title: 'The short version',
    body: [
      'Your video never leaves your device. Editing, AI slow motion, captions and export all run in your browser.',
      'We keep what your account, billing and export limit need, plus usage analytics that you can turn off above. Analytics never include your footage, file names or caption text.',
      'We do not sell your data and we do not show ads.',
    ],
  },
  {
    title: 'What we collect',
    body: [
      'Account: when you sign in with Google, Firebase Authentication receives and stores your email address, name, profile photo link and a user ID. Rampcut\'s own database refers to you by that user ID.',
      'Billing: if you buy Pro, we store your Dodo Payments customer ID, your plan, when it ends, and a record of each payment, refund and subscription change. We never receive your card or UPI details.',
      'Exports: when you export while signed in, we store the time, a random export ID and your total for the month. If you export without an account, your browser does the counting.',
      'Analytics: page views and editor events, such as opening a clip, starting an export or an export failing. Each event carries a random browser ID, a session ID, the page, your browser and device type, and the site or campaign that sent you. Clip events add the length, dimensions, type and size of the file, not its name. We record these for files the editor turns away too.',
      'Analytics about your edit: which part of a long clip you chose (start and length), which preset you picked, which button opened the upgrade window, and your answer if you tap one of our one-question prompts.',
      'Analytics while signed in: events carry your user ID, so they are linked to your account.',
      'Abuse limits: we turn your IP address into a scrambled code to limit how many requests one connection can make. Our database never stores the address itself.',
    ],
  },
  {
    title: 'Turning analytics off',
    body: [
      'Analytics are on unless you turn them off at the top of this page or your browser sends Do Not Track. Your choice is saved in this browser only, so set it again on other devices.',
      'Payment records and export counts are not analytics. They continue when analytics are off, because your plan depends on them.',
    ],
  },
  {
    title: 'What stays on your device',
    body: [
      'Your video and music files, the frames made from them, and the finished MP4.',
      'Your project: curves, cuts, settings, caption text and file names are saved in this browser. Clearing your browser\'s site data removes them.',
      'The AI models, once downloaded, are cached in your browser so later exports start faster.',
    ],
  },
  {
    title: 'Other services involved',
    body: [
      'Google Firebase: sign-in and our database.',
      'Google Analytics and Vercel Analytics: visit and usage statistics, only while analytics are on. Google\'s advertising signals are switched off.',
      'Google Fonts and Google sign-in: your browser loads both from Google on every page, so Google sees your IP address.',
      'Dodo Payments: sells Pro as Merchant of Record and handles payment, tax and receipts. At checkout we send it your user ID and, if Google has verified it, your email address and name.',
      'Vercel: hosts the site and may log requests, including IP addresses.',
      'Hugging Face and jsDelivr: the first time you use captions, your browser downloads the speech model and its runtime from them. They see your IP address. Your audio is not sent.',
    ],
  },
  {
    title: 'How long we keep it',
    body: [
      `Account, billing and export records stay until you ask us to delete them. Email ${SUPPORT_EMAIL} from the address on your account.`,
      'Analytics events and abuse-limit records have no automatic deletion date today.',
      'Dodo Payments keeps its own payment records under its own policy.',
    ],
  },
  {
    title: 'Your rights',
    body: [
      `Email ${SUPPORT_EMAIL} to get a copy of your data, correct it or delete it. There is no self-service button for this yet.`,
      'If you live in the EU, the GDPR gives you these rights, along with the right to object to or restrict how your data is used.',
      'You can cancel Pro from "Manage subscription" in the account menu.',
    ],
  },
  {
    title: 'Changes to this policy',
    body: [
      'If we materially change this policy, we will notify you by email and update the date at the top.',
    ],
  },
];

export function Privacy() {
  const hydrated=useHydrated();
  const [picked,setChoice]=useState<'granted'|'denied'|null>(null);
  const choice=picked??(hydrated?getAnalyticsConsent():'unset');
  const choose=(next:'granted'|'denied')=>{setAnalyticsConsent(next);setChoice(next);window.location.reload();};
  return (
    <SitePage
      path="/privacy"
      name="Privacy policy"
      title="Rampcut Privacy Policy: What We Collect and Keep"
      description="What Rampcut collects when you edit, sign in or pay, how long it is kept, how to turn analytics off, and why your video never leaves your device."
      h1="Privacy Policy"
      intro="Last updated December 27, 2026"
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose is-legal">
          <div id="analytics" className="site-card" style={{ marginBottom: 40 }}>
            <h2>Analytics on this browser</h2>
            <p role="status">{choice==='denied'?'Off. This browser sends no analytics.':choice==='granted'?'On. You allowed analytics.':'On by default, unless your browser sends Do Not Track.'}</p>
            <p>Changing this reloads the page.</p>
            <div className="site-actions" style={{ marginTop: 16 }}>
              <button type="button" className="site-btn is-secondary is-small" aria-pressed={choice==='denied'} onClick={()=>choose('denied')}>Turn analytics off</button>
              <button type="button" className="site-btn is-secondary is-small" aria-pressed={choice==='granted'} onClick={()=>choose('granted')}>Allow analytics</button>
            </div>
          </div>
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((para) => <p key={para}>{para}</p>)}
            </div>
          ))}
          <p>Questions about your data? Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        </div>
      </section>
    </SitePage>
  );
}
