import { Link } from 'react-router-dom';
import { FeaturePageLayout, FeatureSection } from '@/components/marketing/FeaturePageLayout';
import { BeatCurve } from '@/components/marketing/BeatCurve';
import type { Faq } from '@/content/schema';

const TEMPOS = [90, 120, 140];
const TRACK_SECONDS = 30;

const FAQ: Faq[] = [
  { q: 'Does my audio get uploaded?', a: 'No. Your browser decodes the track and finds the beats on your computer.' },
  { q: 'Which audio files can I use?', a: 'Any audio file your browser can play, such as MP3 or WAV, up to 120 seconds and 100 MB.' },
  { q: 'How precise are the beat markers?', a: 'Markers fall on steps of about 12 milliseconds at 44.1 kHz. One frame of 60 fps video lasts about 17 milliseconds.' },
  { q: 'Is beat sync free?', a: 'Detecting beats is free. Applying a pattern to your clip needs Pro.' },
];

export function BeatSyncFeature() {
  return (
    <FeaturePageLayout
      path="/features/beat-sync"
      name="Beat sync"
      title="Beat Sync: Speed Ramps on the Music Beat | Rampcut"
      description="Rampcut finds the beats in your track and shapes a speed ramp around them: fast on the beat, slow on the beat, or your own four-beat pattern. Pro feature."
      h1="Put your speed ramps on the beat"
      intro="Add a track, let Rampcut find the beats, and pick what your clip does on each one."
      hero={<BeatCurve />}
      primary={{ label: 'Try beat detection', to: '/editor?demo=1' }}
      secondary={{ label: 'See Pro pricing', to: '/pricing' }}
      note="Bring your track as an audio file. Detecting beats is free; applying a pattern to your clip needs Pro."
      faq={FAQ}
      curves={['montage', 'heartbeat', 'double-tap']}
    >
      <FeatureSection heading="What does beat sync do?">
        <p>
          Beat sync finds strong hits in an audio track and builds a speed curve around them. Your clip then speeds up or slows down
          in time with the music, which editors call a velocity edit. It changes the speed of footage you already have; it does not
          cut or rearrange clips.
        </p>
      </FeatureSection>

      <FeatureSection heading="Does it cut my clips to the beat?">
        <p>
          No. Rampcut changes playback speed on the beat and leaves your edit points alone. If you want several clips cut to a song
          automatically, you need a beat-based montage tool. Use Rampcut when one continuous shot should pulse with the track.
        </p>
      </FeatureSection>

      <FeatureSection heading="The three patterns">
        <ul>
          <li><strong>Peak on beat</strong> bursts to 3× on each hit and runs at 0.5× between. It suits dance and sport.</li>
          <li><strong>Slow on beat</strong> does the reverse. Each hit lands in slow motion.</li>
          <li><strong>Custom</strong> takes four speeds and repeats them, one per beat.</li>
        </ul>
        <p>Apply a pattern, then drag any point on the curve to adjust it.</p>
      </FeatureSection>

      <FeatureSection heading="Sync a clip in five steps">
        <ol>
          <li>Open a clip in the <Link to="/editor?demo=1">editor</Link>.</li>
          <li>Open the Beat sync panel and add your track.</li>
          <li>Set the part of the song you want with "Music in" and "Music out".</li>
          <li>Check the markers against what you hear, then choose a pattern.</li>
          <li>Click "Apply to clip" and play it back before you export.</li>
        </ol>
      </FeatureSection>

      <FeatureSection heading="How many beats fit in your clip?">
        <div className="site-scroll">
          <table className="site-table">
            <thead><tr><th scope="col">Tempo</th><th scope="col">Time between beats</th><th scope="col">Beats in {TRACK_SECONDS} s</th></tr></thead>
            <tbody>
              {TEMPOS.map((bpm) => (
                <tr key={bpm}><td>{bpm} BPM</td><td>{(60 / bpm).toFixed(2)} s</td><td>{Math.round((TRACK_SECONDS * bpm) / 60)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </FeatureSection>

      <FeatureSection heading="When detection gets it wrong">
        <p>
          Rampcut listens for sudden hits, so it can follow a loud accent instead of the pulse. Expect that in 3/4 or 5/4 time, in
          layered rhythms, and in soft tracks without drums.
        </p>
        <p>The panel shows a confidence score. Below 0.8, compare the markers with the song before you apply a pattern.</p>
      </FeatureSection>

      <FeatureSection heading="How detection works">
        <p>
          Rampcut splits the track into short windows and compares the frequencies in each one with the window before. A jump that
          stands 1.5 times above its surroundings counts as a beat. Two beats must sit at least 0.3 seconds apart.
        </p>
      </FeatureSection>
    </FeaturePageLayout>
  );
}
