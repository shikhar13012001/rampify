import { PricingTable } from '@/components/marketing/PricingTable';
import { SitePage } from '@/components/marketing/SitePage';
import { SUPPORT_EMAIL } from '@/config/brand.mjs';
import { faqLd, type Faq } from '@/content/schema';
import { FOUNDER_PRICE_USD, FOUNDER_SEATS, PRO_ANNUAL_USD, PRO_MONTHLY_USD, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';

const BILLING_FAQS: Faq[] = [
  {
    q: 'What are the limits on Pro?',
    a: 'You can edit up to 30 seconds of each clip, from files up to 100 MB, the same as on Free. AI slow motion works on up to 10 seconds of a clip at 720p or smaller, and it can\'t be used in the same export as 4K or motion blur.',
  },
  {
    q: 'How do I cancel?',
    a: 'Open the account menu and choose "Manage subscription". That opens the customer portal run by Dodo Payments, where you confirm. You keep Pro until the end of the period you paid for, then move to the free plan.',
  },
  {
    q: 'Can I get a refund?',
    a: `Yes, within 14 days of your first Pro payment. Email ${SUPPORT_EMAIL} and we refund it in full.`,
  },
  {
    q: 'How can I pay?',
    a: 'Dodo Payments handles checkout. It takes major credit and debit cards, Apple Pay and Google Pay in browsers that support them, and UPI in India.',
  },
  {
    q: 'Is yearly the same as monthly?',
    a: `Yes, the features are identical. Yearly costs $${PRO_ANNUAL_USD} up front, which works out at $${PRO_ANNUAL_USD / 12} a month.`,
  },
  {
    q: 'What is a founder seat?',
    a: `A single $${FOUNDER_PRICE_USD} payment for Pro with no renewal, limited to ${FOUNDER_SEATS} buyers. While seats are left, the offer appears on this page with the number remaining.`,
  },
];

export function Pricing() {
  return (
    <SitePage
      path="/pricing"
      name="Pricing"
      title={`Rampcut Pricing: Free, or Pro at $${PRO_MONTHLY_USD} a Month`}
      description={`Export ${SIGNED_IN_FREE_LIMIT} videos a month free at 1080p with no watermark. Pro is $${PRO_MONTHLY_USD} a month or $${PRO_ANNUAL_USD} a year for unlimited 4K exports, AI slow motion, beat sync and captions.`}
      h1={`Free to start, $${PRO_MONTHLY_USD} a month for Pro`}
      intro="Try a full export before you pay or sign in. No plan adds a watermark, and your video stays on your computer on all of them."
      jsonLd={[faqLd(BILLING_FAQS)]}
    >
      <section style={{ padding: '0 24px 64px' }}>
        <div className="site-wrap"><PricingTable full /></div>
      </section>
      <section className="site-section is-card">
        <div className="site-text clay-body site-prose">
          <h2 className="clay-display">Billing questions</h2>
          <dl style={{ margin: 0 }}>
            {BILLING_FAQS.map(({ q, a }) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
          </dl>
        </div>
      </section>
    </SitePage>
  );
}
