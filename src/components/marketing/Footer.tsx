import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';

const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Editor', to: '/editor' },
      { label: 'Speed curve presets', to: '/curves' },
      { label: 'Pricing', to: '/pricing' },
      { label: 'Changelog', to: '/changelog' },
      { label: 'Roadmap', to: '/roadmap' },
    ],
  },
  {
    title: 'Features',
    links: [
      { label: 'Speed ramp editor', to: '/features/speed-ramp' },
      { label: 'Video speed changer', to: '/features/video-speed-changer' },
      { label: 'Beat sync', to: '/features/beat-sync' },
      { label: 'AI slow motion', to: '/features/ai-slow-motion' },
      { label: '4K export', to: '/features/4k-export' },
      { label: 'Private editing', to: '/features/privacy' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Docs', to: '/docs' },
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy policy', to: '/privacy' },
      { label: 'Terms of service', to: '/terms' },
    ],
  },
];

export function Footer() {
  return (
    <footer style={{ borderTop: '1px solid var(--color-clay-line)', padding: '48px 20px 32px' }}>
      <div className="site-wrap site-footer-grid">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Logo size={24} />
            <span className="clay-display" style={{ fontSize: 18, fontWeight: 600 }}>rampcut</span>
          </div>
          <p className="clay-body" style={{ margin: 0, fontSize: 14, maxWidth: 280 }}>
            A speed ramp editor that runs in your browser. Your video stays on your device.
          </p>
          <p style={{ margin: '16px 0 0', fontSize: 13, color: 'var(--color-clay-ink-muted)' }}>© 2026 Rampcut</p>
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 600 }}>{col.title}</h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {col.links.map((link) => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
