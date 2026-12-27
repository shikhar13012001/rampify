import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { PRO_MONTHLY_USD, PRO_ANNUAL_USD, SIGNED_IN_FREE_LIMIT, FREE_EXPORT_RESOLUTION, GUEST_EXPERIMENT } from '@/lib/planConfig';
import type { Faq } from '@/content/schema';

const FAQ: Faq[] = [
  { q: 'Does a 1080p clip look sharper in 4K?', a: 'No. Exporting at 4K makes the file larger, but it cannot add detail the camera never recorded. Use 4K when your source is 4K.' },
  { q: 'Can I export 4K with AI slow motion?', a: 'Not in the same export, on any plan. Pick one for each export.' },
  { q: 'Which file do I get?', a: 'An MP4 with H.264 video and AAC audio. It plays on phones, computers and social apps.' },
  { q: 'How many exports do I get for free?', a: `${GUEST_EXPERIMENT.allowance} without an account, then ${SIGNED_IN_FREE_LIMIT} a month when you sign in, all at ${FREE_EXPORT_RESOLUTION}. Pro removes the monthly limit and adds 4K.` },
];

export function FourKExportFeature() {
  return (
    <FeaturePageLayout
      path="/features/4k-export"
      name="4K export"
      title="4K Speed Ramp Export in Your Browser | Rampcut"
      description="Export a speed-ramped clip as a 3840×2160 MP4 from Chrome, Edge or Firefox. Your computer does the encoding, so nothing uploads. Pro feature."
      h1="Export your speed ramp in 4K"
      intro="Your own computer encodes the MP4 at up to 3840×2160 and saves it straight to disk."
      primary={{ label: 'Open the editor', to: '/editor' }}
      secondary={{ label: 'See Pro pricing', to: '/pricing' }}
      note={`4K needs Pro: $${PRO_MONTHLY_USD} a month or $${PRO_ANNUAL_USD} a year. ${FREE_EXPORT_RESOLUTION} is free.`}
      faq={FAQ}
    >
      <FeatureSection heading="When is 4K worth it?">
        <p>
          Export in 4K when you filmed in 4K and plan to crop, or when people will watch on a large screen. For Reels, Shorts and
          TikTok, {FREE_EXPORT_RESOLUTION} uploads faster and usually looks the same on a phone.
        </p>
      </FeatureSection>
      <FeatureSection heading="Export at 4K">
        <ol>
          <li>Open your clip and shape the <Link to="/features/speed-ramp">speed ramp</Link>.</li>
          <li>Click Export and choose 4K.</li>
          <li>Keep the tab open while your computer encodes. You can cancel at any point.</li>
          <li>Save the MP4 when it finishes.</li>
        </ol>
      </FeatureSection>
      <FeatureSection heading="Why browser export takes longer">
        <p>
          Rampcut runs FFmpeg inside the browser, on your processor. It cannot use your graphics card's video encoder the way
          desktop software can, and 4K has four times the pixels of {FREE_EXPORT_RESOLUTION}. Close other heavy tabs before a long export.
        </p>
      </FeatureSection>
      <FeatureSection heading="Limits">
        <ul>
          <li>You edit up to 30 seconds of each clip, from files up to 100 MB. A slowed clip can run to 120 seconds.</li>
          <li>4K and <Link to="/features/ai-slow-motion">AI slow motion</Link> can't share an export.</li>
        </ul>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
