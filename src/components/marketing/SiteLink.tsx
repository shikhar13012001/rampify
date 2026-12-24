import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** The two button styles on the public pages. */
export function ButtonLink({ to, secondary = false, children }: { to: string; secondary?: boolean; children: ReactNode }) {
  return <Link to={to} className={secondary ? 'site-btn is-secondary' : 'site-btn'}>{children}</Link>;
}

/** Visible counterpart of the page's BreadcrumbList. The last item is the current page. */
export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol>
        <li><Link to="/">Home</Link></li>
        {items.map((item, i) => (
          <li key={item.path}>{i === items.length - 1 ? <span aria-current="page">{item.name}</span> : <Link to={item.path}>{item.name}</Link>}</li>
        ))}
      </ol>
    </nav>
  );
}
