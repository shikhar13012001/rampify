import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from '@/components/Logo';

const NAV_LINKS = [
  { label: 'Features', to: '/features' },
  { label: 'Curves', to: '/curves' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Docs', to: '/docs' },
];

export function ClayNav({ ctaLabel = 'Open editor' }: { ctaLabel?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  const links = NAV_LINKS.map(({ label, to }) => (
    <Link
      key={to}
      to={to}
      className="site-nav-link"
      aria-current={pathname === to ? 'page' : pathname.startsWith(`${to}/`) ? 'true' : undefined}
      onClick={() => setMenuOpen(false)}
    >
      {label}
    </Link>
  ));

  return (
    <nav
      aria-label="Primary"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        backgroundColor: 'rgba(255, 250, 240, 0.96)',
        borderBottom: '1px solid var(--color-clay-line)',
      }}
    >
      <div style={{ maxWidth: 1168, margin: '0 auto', padding: '0 20px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Link to="/" aria-label="Rampcut home" style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, textDecoration: 'none' }}>
          <Logo size={24} />
          <span className="clay-display" style={{ fontSize: 17, fontWeight: 600 }}>rampcut</span>
        </Link>

        <div className="site-nav-links">{links}</div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/editor" className="site-btn is-small">{ctaLabel}</Link>
          <button
            type="button"
            className="site-nav-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d={menuOpen ? 'M18 6L6 18M6 6l12 12' : 'M3 7h18M3 12h18M3 17h18'} />
            </svg>
          </button>
        </div>
      </div>
      {menuOpen && <div className="site-nav-drawer">{links}</div>}
    </nav>
  );
}
