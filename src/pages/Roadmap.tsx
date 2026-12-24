import { Link } from 'react-router-dom';
import { SitePage } from '@/components/marketing/SitePage';

const ROADMAP = [
  {
    phase: 'Planned',
    items: [
      { title: 'More speed curves', description: 'A larger preset library.' },
      { title: 'Remappable shortcuts', description: 'Match the keys you already use in Premiere Pro, DaVinci Resolve or Final Cut Pro.' },
      { title: '8K export', description: 'Larger exports for paid plans, on computers that can encode them.' },
    ],
  },
  {
    phase: 'Looking into',
    items: [
      { title: 'WebGPU', description: 'Run RIFE on the graphics card to shorten AI slow motion exports.' },
      { title: 'Crossfades', description: 'Blend one clip into the next on the timeline.' },
    ],
  },
];

export function Roadmap() {
  return (
    <SitePage
      path="/roadmap"
      name="Roadmap"
      title="Rampcut Roadmap: What We Plan to Build Next"
      description="Features planned or being considered for the Rampcut speed ramp editor, including more speed curves, remappable shortcuts, 8K export and crossfades."
      h1="What we plan to build"
      intro={<>Plans, not promises: order and scope can change. Need one of these sooner? <Link className="site-link" to="/contact">Tell us</Link>.</>}
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose">
          {ROADMAP.map((group) => (
            <div key={group.phase}>
              <h2 className="clay-display">{group.phase}</h2>
              <dl style={{ margin: 0 }}>
                {group.items.map((item) => <div key={item.title}><dt>{item.title}</dt><dd>{item.description}</dd></div>)}
              </dl>
            </div>
          ))}
        </div>
      </section>
    </SitePage>
  );
}
