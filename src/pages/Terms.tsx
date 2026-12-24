import { SitePage } from '@/components/marketing/SitePage';
import { SUPPORT_EMAIL } from '@/config/brand.mjs';
import { FREE_EXPORT_RESOLUTION, FOUNDER_PRICE_USD, PRO_ANNUAL_USD, PRO_MONTHLY_USD, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';

const SECTIONS = [
  {
    title: '1. Acceptance of terms',
    body: [
      'By using Rampcut, you agree to these terms. If you don\'t agree, don\'t use the service. These terms apply to all visitors, regardless of whether you have a paid subscription.',
    ],
  },
  {
    title: '2. Your account',
    body: [
      'You sign in with Google. You are responsible for keeping your account secure and for all activity that happens under your account.',
      'You must be at least 13 years old to use Rampcut. If you\'re under 18, you need a parent or guardian\'s permission to subscribe.',
      'One account per person. Sharing accounts to avoid subscription fees is not permitted and will result in suspension.',
    ],
  },
  {
    title: '3. Acceptable use',
    body: [
      'You may use Rampcut to edit videos you own or have permission to edit. You may not use it to process content that is illegal in your jurisdiction or that infringes someone else\'s rights.',
      'You may not reverse-engineer, decompile, or attempt to extract the RIFE model or any other proprietary component from the application.',
      'You may not use the API or editor to build a competing product, or to offer Rampcut as a service to third parties without written permission.',
    ],
  },
  {
    title: '4. Subscriptions and billing',
    body: [
      `Rampcut offers a Free plan (${SIGNED_IN_FREE_LIMIT} exports per month, up to ${FREE_EXPORT_RESOLUTION}) and a Pro plan (unlimited exports, 4K, AI slow motion, beat sync, captions). Pro costs $${PRO_MONTHLY_USD} per month or $${PRO_ANNUAL_USD} per year. While founder seats are available, a single payment of $${FOUNDER_PRICE_USD} buys Pro with no renewal.`,
      'Payment is processed by Dodo Payments, our Merchant of Record. We never see or store your card details.',
      'You can cancel at any time from "Manage subscription" in the account menu. Cancellation takes effect at the end of your billing period — you keep Pro access until then.',
      `If you're not satisfied within 14 days of your first Pro payment, contact ${SUPPORT_EMAIL} for a full refund. After 14 days, you can cancel future billing but past payments are non-refundable.`,
      'We may change prices with at least 30 days\' notice. Existing subscribers keep their current price until the next renewal.',
    ],
  },
  {
    title: '5. Your content',
    body: [
      'Your video files are processed locally in your browser and are never uploaded to our servers. You retain all rights to your content.',
      'We do not claim any ownership or license to your videos, your curves, or your exported files.',
      'When you export while signed in, we store the time and a random export ID against your account to enforce the free-plan limit. The privacy policy lists everything else we store.',
    ],
  },
  {
    title: '6. Service availability',
    body: [
      'Rampcut is provided "as is" without guarantee of uptime, availability, or fitness for a particular purpose. We do not guarantee that the editor will work on every browser or device.',
      'We may change, suspend, or discontinue features at any time. If we discontinue a paid feature, we will prorate a refund for the unused portion of your billing period.',
      'Browser support depends on SharedArrayBuffer and WebAssembly, which require specific HTTP headers. Some browsers or corporate networks may block these.',
    ],
  },
  {
    title: '7. Limitation of liability',
    body: [
      'To the maximum extent permitted by law, Rampcut\'s total liability for any claim is limited to the amount you paid us in the 12 months preceding the claim, or $50, whichever is greater.',
      'We are not liable for lost work, corrupted exports, or data loss resulting from browser crashes, network failures, or unsupported video formats. Save your work frequently.',
    ],
  },
  {
    title: '8. Termination',
    body: [
      `You can stop using Rampcut at any time. You can delete your account by emailing ${SUPPORT_EMAIL}.`,
      'We may suspend or terminate your account if you violate these terms, abuse the service, or engage in fraudulent billing.',
    ],
  },
  {
    title: '9. Changes to these terms',
    body: [
      'We may update these terms periodically. If we make material changes, we will notify you by email at least 30 days before they take effect. Continued use after that period constitutes acceptance.',
    ],
  },
];

export function Terms() {
  return (
    <SitePage
      path="/terms"
      name="Terms of service"
      title="Rampcut Terms of Service"
      description="The terms for using Rampcut: your account, acceptable use, subscriptions and refunds, ownership of your videos, and limits on liability."
      h1="Terms of Service"
      intro="Last updated December 24, 2026"
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose is-legal">
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((para) => <p key={para}>{para}</p>)}
            </div>
          ))}
        </div>
      </section>
    </SitePage>
  );
}
