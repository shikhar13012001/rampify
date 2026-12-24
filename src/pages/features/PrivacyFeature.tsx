import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import type { Faq } from '@/content/schema';

/** What the site sends, checked against the fetch calls in src/ and the handlers in api/. */
const REQUESTS = [
  { when: 'You open a page', sends: 'Page views and usage events: which page, which feature, whether an export worked. Never file names or footage.' },
  { when: 'You sign in', sends: 'Google sign-in through Firebase. We receive your email address and name, never your password.' },
  { when: 'You export while signed in', sends: 'A random ID, so we can count your monthly exports.' },
  { when: 'You buy or manage Pro', sends: 'You go to Dodo Payments with your email and name filled in. Card details go to them, not to us.' },
  { when: 'You first use AI slow motion or captions', sends: 'Nothing from your video. Your browser downloads a model (about 21 MB or 39 MB) and runs it on your computer.' },
];

const FAQ: Faq[] = [
  { q: 'Can I check that my video stays put?', a: 'Yes. Press F12, open the Network tab, then load a clip and export it. Look for an upload the size of your video. There is none.' },
  { q: 'Can I edit without an account?', a: 'Yes. You can edit, preview and make your first 1080p export without signing in.' },
  { q: 'Do you use analytics?', a: 'Yes. We record our own usage events and also use Vercel Analytics and Google Analytics to count visits. We run no ad pixels, and none of these tools receive your video. You can turn analytics off on the privacy policy page.' },
  { q: 'Where does my project live?', a: 'In this browser, on this computer. Clearing the site data removes it.' },
];

export function PrivacyFeature() {
  return (
    <FeaturePageLayout
      path="/features/privacy"
      name="Private editing"
      title="Edit Video Online Without Uploading It | Rampcut"
      description="Rampcut opens, edits and exports your video on your own computer. See exactly what the site does send, and check it yourself in the browser's Network tab."
      h1="Edit video online without uploading it"
      intro="Rampcut opens, edits and exports your clip on your own computer. The site never receives the video."
      primary={{ label: 'Open the editor', to: '/editor' }}
      secondary={{ label: 'Read the privacy policy', to: '/privacy' }}
      faq={FAQ}
    >
      <FeatureSection heading="What stays on your computer">
        <ul>
          <li>The video you open, and its sound.</li>
          <li>Each frame Rampcut makes, including AI slow motion frames.</li>
          <li>Your speed curves, captions and music track.</li>
          <li>The finished MP4.</li>
        </ul>
      </FeatureSection>
      <FeatureSection heading="What the site does send">
        <div className="site-scroll">
          <table className="site-table">
            <thead><tr><th scope="col">When</th><th scope="col">What goes out</th></tr></thead>
            <tbody>{REQUESTS.map((r) => <tr key={r.when}><td>{r.when}</td><td>{r.sends}</td></tr>)}</tbody>
          </table>
        </div>
        <p>The <Link to="/privacy">privacy policy</Link> covers storage and deletion.</p>
      </FeatureSection>
      <FeatureSection heading="How can a website edit without uploading?">
        <p>
          The page includes FFmpeg, a video tool compiled to run in browsers. Your browser hands it the file from your disk, and it
          writes the result back to your disk. That is also why export speed depends on your computer.
        </p>
      </FeatureSection>
      <FeatureSection heading="Who this suits">
        <p>Unreleased work, client footage under NDA, family videos, and anyone on a slow connection who would rather not wait for an upload.</p>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
