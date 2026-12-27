import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CURVES } from '@/content/curves.mjs';
import { useHydrated } from '@/hooks/useHydrated';
import { getPreferredBillingPeriod, setPreferredBillingPeriod, type BillingPeriod } from '@/lib/billingPreference';
import { fetchFounderSeats, OPTIMISTIC_FOUNDER_SEATS, type FounderSeats } from '@/lib/founderSeats';
import { FOUNDER_PRICE_USD, FREE_EXPORT_RESOLUTION, GUEST_EXPERIMENT, PRO_ANNUAL_USD, PRO_MONTHLY_USD, SIGNED_IN_FREE_LIMIT } from '@/lib/planConfig';
import { useEditorStore } from '@/store/editorStore';

const FREE_RESOLUTION_LABEL = FREE_EXPORT_RESOLUTION === '4k' ? '4K' : '1080p';

function openUpgrade(billingPeriod: BillingPeriod) {
  setPreferredBillingPeriod(billingPeriod);
  useEditorStore.getState().setUpgradeModalOpen(true, 'pricing');
}

/** Plan cards. `full` adds the comparison table (pricing page). */
export function PricingTable({ full = false }: { full?: boolean }) {
  // The founder card appears only once /api/founder-seats confirms a seat is left.
  const [founderSeats, setFounderSeats] = useState<FounderSeats>(OPTIMISTIC_FOUNDER_SEATS);
  useEffect(() => {
    let cancelled = false;
    fetchFounderSeats().then((seats) => { if (!cancelled) setFounderSeats(seats); });
    return () => { cancelled = true; };
  }, []);
  const Heading = full ? 'h2' : 'h3';

  return (
    <>
      <div className="clay-pricing-grid">
        <FreeCard Heading={Heading} />
        <ProCard Heading={Heading} />
        {founderSeats.available && <FounderCard Heading={Heading} seats={founderSeats} />}
      </div>
      {full && <ComparisonTable />}
    </>
  );
}

type HeadingTag = 'h2' | 'h3';

function FreeCard({ Heading }: { Heading: HeadingTag }) {
  return (
    <div className="plan-card">
      <Heading>Free</Heading>
      <Price amount="$0" per="no card needed" />
      <p className="plan-for">For trying a ramp and the occasional edit.</p>
      <Link to="/editor" className="site-btn is-secondary">Start editing</Link>
      <PlanList
        items={[
          ...(GUEST_EXPERIMENT.enabled ? [`First ${FREE_RESOLUTION_LABEL} export without an account`] : []),
          `${SIGNED_IN_FREE_LIMIT} exports a month when you sign in`,
          `${FREE_RESOLUTION_LABEL} MP4, no watermark`,
          `Speed curves and all ${CURVES.length} presets`,
          'Balanced motion blur',
        ]}
      />
    </div>
  );
}

function ProCard({ Heading }: { Heading: HeadingTag }) {
  // The choice is shared with UpgradeModal through sessionStorage. Read it after
  // hydration: the prerendered HTML can't know it.
  const hydrated = useHydrated();
  const [picked, setPicked] = useState<BillingPeriod | null>(null);
  const billingChoice = picked ?? (hydrated ? getPreferredBillingPeriod() : 'monthly');
  const annual = billingChoice === 'annual';

  const monthlyPrice = PRO_MONTHLY_USD;
  const annualTotal = PRO_ANNUAL_USD;
  const annualSaving = monthlyPrice * 12 - annualTotal;

  return (
    <div className="plan-card is-pro">
      <Heading>Pro</Heading>
      <Price amount={`$${annual ? annualTotal : monthlyPrice}`} per={annual ? 'per year' : 'per month'} />
      <div className="plan-toggle" role="group" aria-label="Billing period">
        {(['monthly', 'annual'] as const).map((cycle) => (
          <button
            key={cycle}
            type="button"
            aria-pressed={cycle === 'annual' ? annual : !annual}
            onClick={() => { setPicked(cycle); setPreferredBillingPeriod(cycle); }}
          >
            {cycle === 'monthly' ? 'Monthly' : `Yearly, save $${annualSaving}`}
          </button>
        ))}
      </div>
      <p className="plan-for">For people who post edits every week.</p>
      <button type="button" className="site-btn" onClick={() => openUpgrade(annual ? 'annual' : 'monthly')}>
        {annual ? 'Get Pro yearly' : 'Get Pro monthly'}
      </button>
      <PlanList
        items={[
          'Unlimited exports',
          '4K MP4, no watermark',
          'AI slow motion with RIFE',
          'Speed ramps synced to your music',
          'Auto captions in English',
          'Subtle, Balanced and Cinematic motion blur',
        ]}
      />
    </div>
  );
}

/** One-time Pro. The count comes from api/founder-seats.ts, never from a fixed number here. */
function FounderCard({ Heading, seats }: { Heading: HeadingTag; seats: FounderSeats }) {
  return (
    <div className="plan-card">
      <Heading>Founder</Heading>
      <Price amount={`$${seats.priceUsd || FOUNDER_PRICE_USD}`} per="once" />
      <p className="plan-seats">{seats.remaining} of {seats.total} left</p>
      <p className="plan-for">Pro without a subscription, for the first {seats.total} buyers.</p>
      <button type="button" className="site-btn is-secondary" onClick={() => openUpgrade('founder')}>Claim a founder seat</button>
      <PlanList
        items={[
          'Everything in Pro, with no renewal',
          'Pro features we add later',
          '14-day refund',
        ]}
      />
    </div>
  );
}

function Price({ amount, per }: { amount: string; per: string }) {
  return <p className="plan-price"><span className="clay-display">{amount}</span> {per}</p>;
}

function PlanList({ items }: { items: string[] }) {
  return <ul className="plan-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

const COMPARISON_HEAD = { label: 'What you get', values: ['Free', 'Pro'] };
const COMPARISON_ROWS: { label: ReactNode; values: [string, string] }[] = [
  { label: 'Exports a month', values: [String(SIGNED_IN_FREE_LIMIT), 'Unlimited'] },
  { label: <Link to="/features/4k-export">Largest export</Link>, values: [FREE_RESOLUTION_LABEL, '4K'] },
  { label: 'Watermark', values: ['None', 'None'] },
  { label: <Link to="/features/speed-ramp">Speed curves and presets</Link>, values: ['Yes', 'Yes'] },
  { label: 'Motion blur', values: ['Balanced', 'All three strengths'] },
  { label: <Link to="/features/ai-slow-motion">AI slow motion</Link>, values: ['No', 'Yes'] },
  { label: <Link to="/features/beat-sync">Beat sync</Link>, values: ['Finds the beats', 'Applies them to your clip'] },
  { label: 'Auto captions, English', values: ['No', 'Yes'] },
  { label: 'Length you can edit per clip', values: ['30 s', '30 s'] },
  { label: 'Largest file', values: ['100 MB, 10 min', '100 MB, 10 min'] },
];

function ComparisonTable() {
  return (
    <div className="site-prose clay-body" style={{ marginTop: 56 }}>
      <h2 className="clay-display">Free and Pro compared</h2>
      <div className="site-scroll">
        <table className="site-table">
          <thead>
            <tr>{[COMPARISON_HEAD.label, ...COMPARISON_HEAD.values].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map(({ label, values }, i) => (
              <tr key={i}><th scope="row">{label}</th><td>{values[0]}</td><td>{values[1]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
